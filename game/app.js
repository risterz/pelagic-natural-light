/*
 * PELAGIC  /  Natural Light
 * A continuous metre-scale dive in Babylon.js. The same right-handed camera,
 * route planner, scene nodes and journal drive hardware and software modes.
 */
import {buildRoundLandmarks, RING_SITES} from './round-landmarks.js';
import {inDiveBounds} from './dive-bounds.js';
import {buildDeepTrails, TRAILHEADS} from './deep-trails.js';
import {buildKrakenEncounter, BOUNDARY_APPROACHES} from './kraken-encounter.js';
import {buildSurveyStation} from './survey-station.js';
import {assessPhoto, createExpeditionLog, thumbnail} from './expedition.js';
import {DIVE_CONDITIONS, getDiveCondition, nextSurprise} from './dive-conditions.js';
import {createDiveNotebook} from './dive-notebook.js';
import {wildlifeObservation} from './dive-wildlife.js';

const B = globalThis.BABYLON;
if (!B) {
  entryError('The local 3D engine did not load. Check the connection and try again.');
  throw new Error('The Babylon.js runtime must load before app.js');
}
const { Vector3: V3, Quaternion: Q, Matrix } = B;
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
const toDegrees = n => n * 180 / Math.PI;
const toRadians = n => n * Math.PI / 180;
const levels = ['lite', 'high', 'ultra'];
const journalKey = 'pelagic.natural-light.v1';

export const LANDMARKS = Object.freeze({
  reef:   { name: 'Sunlit Reef', eye: [-48, -7, 64], focus: [-48, -15, 33] },
  wreck:  { name: 'The Wreck', eye: [25, -23, 1], focus: [35, -29, -30] },
  open:   { name: 'Open Blue', eye: [-75, -20, -65], focus: [-85, -26, -88] },
  trench: { name: 'The Trench', eye: [68, -64, -104], focus: [75, -72, -118] },
  hold:   { name: 'Cargo Hold', eye: [38.77, -33, -28.67], focus: [26.52, -33, -33] },
  kelp:   { name: 'Kelp Cathedral', eye: [-226, -21, 44], focus: [-247, -27, 35] },
  caverns:{ name: 'Glass Caverns', eye: [200, -51, -196], focus: [226, -55, -209] },
  smokers:{ name: 'Smoker Fields', eye: [83, -88, -253], focus: [98, -105, -278] },
  ...RING_SITES
});

const tourSites = ['reef', 'kelp', 'seagrass', 'open', 'wreck', 'hold',
  'trench', 'smokers', 'ridge', 'caverns', 'atoll', 'dunes'];

export function locate(position) {
  if (!inDiveBounds(position.x, position.z, 10)) {
    return {waypoint: null, location: 'Survey Boundary'};
  }
  const x = position.x - 35, z = position.z + 30;
  if (position.y < -29.5 && position.y > -37.6 &&
      Math.abs(x * Math.cos(.34) + z * Math.sin(.34)) < 18 &&
      Math.abs(z * Math.cos(.34) - x * Math.sin(.34)) < 4.5) {
    return {waypoint: 'hold', location: LANDMARKS.hold.name};
  }
  let min = Infinity, closest = null;
  for (const [id, landmark] of Object.entries(LANDMARKS)) {
    if (id === 'hold') continue;
    const [x, , z] = landmark.focus;
    const distance = Math.hypot(position.x - x, position.z - z);
    if (distance < min) { min = distance; closest = id; }
  }
  if (min < 64) return { waypoint: closest, location: LANDMARKS[closest].name };
  return { waypoint: null, location: position.y < -55 ? 'Outer Deep' : 'Outer Shelf' };
}

// Storage can be disabled by a browser or an embedded preview. An old or
// malformed record must never prevent exploring, even in a private window.
export function fieldLog(storage, specimens, fallbackQuality = 'high') {
  const valid = new Set(specimens.map(item => item.id));
  let raw = {};
  try {
    raw = JSON.parse(storage?.getItem(journalKey) || '{}') || {};
  } catch { /* Invalid or blocked storage: keep an in-memory record. */ }
  const observations = new Set(
    Array.isArray(raw.observations) ? raw.observations.filter(id => valid.has(id)) : []
  );
  return {
    observations,
    quality: levels.includes(raw.quality) ? raw.quality : fallbackQuality,
    save() {
      if (!storage) return false;
      try {
        storage.setItem(journalKey, JSON.stringify({
          observations: [...observations], quality: this.quality
        }));
        return true;
      } catch { return false; }
    }
  };
}

// Intersect the finite ray segment against real hull, arch and rock volumes.
// Use a short endpoint margin so a grazing fin can still be logged.
const axes = ['x', 'y', 'z'];
export function clearSight(from, to, environment, margin = .2) {
  const distance = V3.Distance(from, to);
  if (distance <= margin) return true;
  boxes: for (const box of environment.obstacles || []) {
    let near = 0, far = 1 - margin / distance;
    for (const axis of axes) {
      const delta = to[axis] - from[axis];
      if (Math.abs(delta) < 1e-8) {
        if (from[axis] < box.min[axis] || from[axis] > box.max[axis]) continue boxes;
      } else {
        const a = (box.min[axis] - from[axis]) / delta;
        const b = (box.max[axis] - from[axis]) / delta;
        near = Math.max(near, Math.min(a, b));
        far = Math.min(far, Math.max(a, b));
        if (near > far) continue boxes;
      }
    }
    return false;
  }
  // A shell may be only a few centimetres from the floor or a bulkhead.
  // Trace the last part of that short ray too, not just the open water.
  const close = margin < .2;
  for (let t = close ? .18 : 1; t < distance - (close ? margin : .5); t += close ? .18 : 1.5) {
    const fraction = t / distance;
    const x = from.x + (to.x - from.x) * fraction;
    const z = from.z + (to.z - from.z) * fraction;
    if (from.y + (to.y - from.y) * fraction < environment.heightAt(x, z)) return false;
  }
  return true;
}

function origin(node) {
  if (!node.parent) return node.position;
  node.computeWorldMatrix(true);
  return node.getAbsolutePosition();
}
const projected = new V3(), viewProjection = new Matrix();
export function scanVisible(camera, specimens, environment, options = {}) {
  const { x = 0, y = 0, tap = false, previous = null, fog = 0 } = options;
  // The tracked shell often covers shoals behind it. Only a centred scan
  // may favour the subject, and it must still pass every visibility check.
  const preferred = !tap && x === 0 && y === 0 ? options.preferred : null;
  const halfHeight = Math.tan(camera.fov / 2);
  const maxVisibility = fog > 0 ? 1.55 / fog : Infinity;
  let best = null, bestScore = Infinity;
  camera.getViewMatrix(true).multiplyToRef(camera.getProjectionMatrix(), viewProjection);
  for (const item of specimens) {
    if (!item.object.isEnabled()) continue;
    if (item.benthic && item.meshes && !item.meshes.some(m => m.isEnabled() && m.isVisible && m.visibility > 0)) continue;
    const group = item.points?.length > 0;
    const points = group ? item.points : [origin(item.object)];
    const body = group && !item.closeUp ? Math.min(.65, item.radius || .3) : (item.radius || .7);
    const scanRange = item.benthic ? Math.min(maxVisibility, 12, 6 + body * 18) :
      Math.min(maxVisibility, 52, 26 + body * 7);
    for (const point of points) {
      const distance = V3.Distance(camera.position, point);
      if (distance < .08 || distance > scanRange) continue;
      V3.TransformCoordinatesToRef(point, viewProjection, projected);
      if (Math.abs(projected.x) > 1 || Math.abs(projected.y) > 1 || Math.abs(projected.z) > 1) continue;
      const miss = Math.hypot((projected.x - x) * camera.aspect, projected.y - y);
      const angularRadius = body / (distance * halfHeight);
      if (item.benthic && angularRadius < .018) continue;
      const tolerance = (tap ? .09 : item.benthic ? .115 : .22) + clamp(angularRadius, .025, .65) * .82;
      const score = preferred === item.id ? 0 :
        (miss / tolerance + distance * .003) * (previous === item.id ? .85 : 1);
      if (miss > tolerance || score >= bestScore) continue;
      if (!clearSight(camera.position, point, environment, item.benthic ? .025 : .2)) continue;
      best = { id: item.id, name: item.name, distance };
      bestScore = score;
    }
  }
  return best;
}

export function bearingHint(camera, specimens, observations) {
  const allSeen = observations.size === specimens.length;
  let best = Infinity, point = new V3();
  for (const item of specimens) {
    if (!allSeen && observations.has(item.id)) continue;
    const points = item.points?.length ? item.points : [origin(item.object)];
    for (const candidate of points) {
      const d = V3.Distance(candidate, camera.position);
      if (d < best) { point.copyFrom(candidate); best = d; }
    }
  }
  if (!Number.isFinite(best)) return 'Keep a creature in the centre of the view.';
  const v = point.subtract(camera.position);
  const bearing = (Math.round(toDegrees(Math.atan2(v.x, -v.z))) + 360) % 360;
  const prefix = allSeen ? 'Nearest signal' : 'Unlogged signal';
  return prefix + ' · ' + String(bearing).padStart(3,'0') + '° · ' +
         Math.round(best) + ' m away · ' + Math.round(Math.abs(point.y)) + ' m deep';
}

export function photoSize(aspect, longest = 2048) {
  return aspect >= 1
    ? [longest, Math.max(1, Math.round(longest / aspect))]
    : [Math.max(1, Math.round(longest * aspect)), longest];
}

export function buildFlashlight(water, software) {
  let enabled = false;
  return {
    get enabled() { return enabled; },
    setEnabled(value) {
      enabled = Boolean(value);
      // Both optics paths use the current camera, including on the photo frame.
      water.setFlashlight(enabled);
      software?.setFlashlight(enabled);
    }
  };
}

function clearBoom(position, environment, closeUp = false) {
  // At macro distances keep the lens above the ledge, with at least the
  // same seabed and solid-body clearance as free swimming (1.35 / .38 m).
  let bed = environment.heightAt(position.x, position.z) + (closeUp ? 1.4 : 1.65);
  for (const b of environment.obstacles || []) {
    if (position.x < b.min.x - .7 || position.x > b.max.x + .7 ||
        position.z < b.min.z - .7 || position.z > b.max.z + .7) continue;
    if (position.y > b.min.y - .7) bed = Math.max(bed, b.max.y + (closeUp ? .49 : .85));
  }
  position.y = clamp(position.y, bed, -.95);
  return position;
}

function lookAt(eye, aim, result, pan = 0, tilt = 0) {
  const x = aim.x - eye.x, y = aim.y - eye.y, z = aim.z - eye.z;
  Q.RotationYawPitchRollToRef(Math.atan2(-x, -z) + pan,
    Math.atan2(y, Math.hypot(x, z)) + tilt, 0, result);
}

// A broadside tracking shot, not a still: tilt leaves room for the title
// and follows the actual animated animal. The focal plane stays unchanged.
const fore = new V3(), flank = new V3(), subject = new V3(), forward = new V3(0,0,1);
export function frameIntro(camera, turtle, environment, centre = 0) {
  subject.copyFrom(origin(turtle));
  forward.rotateByQuaternionToRef(turtle.rotationQuaternion, fore);
  fore.y = 0; fore.normalize();
  flank.set(-fore.z, 0, fore.x);
  const portrait = clamp((1.35 - camera.aspect) / .68, 0, 1);
  const h = Math.tan(camera.fov / 2);
  const distance = clamp(2.03 / (2 * h * camera.aspect * (.338 + .235 * portrait)), 3.28, 8.6) * (1 + .14 * centre);
  camera.position.copyFrom(subject);
  flank.scaleAndAddToRef(.89 * distance, camera.position);
  fore.scaleAndAddToRef(.46 * distance, camera.position);
  camera.position.y += .245 * distance;
  clearBoom(camera.position, environment);
  lookAt(camera.position, subject, camera.rotationQuaternion,
    (1 - centre) * Math.atan((.318 - .30 * portrait) * h * camera.aspect),
   -(1 - centre) * Math.atan((.15 + .20 * portrait) * h));
}

const shotScale = {
  hawksbill: 3.75, manta: 9.75, 'whale-shark': 13.55, butterflyfish: 2.65,
  anthias: 2.6, fusilier: 3.65, lanternfish: 2.6, 'moon-jelly': 3.1
};

// Horizontal distance, height above the pivot and focus offset in metres.
// Orbit about the landmark's approach bearing so the small benthic animals
// remain silhouetted against their habitat instead of facing away from us.
const closeUps = {
  kelpfish: [.96, .09, 0],
  'reef-octopus': [2.16, .09, -.16],
  'vent-squat-lobster': [.68, .49, 0]
};

// An optical close-up changes the lens, never the scale of the animal.
// Preserve the shorter frame dimension through portrait rotation, adaptive
// resolution changes and the separate full-resolution photo pass.
const normalFov = aspect => toRadians(56 + 18 * clamp(1 - aspect, 0, 1));
function fitLens(camera) {
  const standard = normalFov(camera.aspect);
  if (camera.macroSlope != null) {
    camera.fov = Math.min(standard, 2 * Math.atan(camera.macroSlope / Math.min(1, camera.aspect)));
  } else if (camera.wideLens) {
    // A phone held upright can still include all five heads. Widen the
    // actual viewport, not just the exported frame or the scoring frustum.
    const slope = Math.max(1.22 * Math.tan(standard / 2), .945 / camera.aspect);
    camera.fov = 2 * Math.atan(Math.min(3, slope));
  } else camera.fov = standard;
}

export function setWideLens(camera, enabled) {
  camera.wideLens = Boolean(enabled);
  fitLens(camera);
  camera.getProjectionMatrix(true);
}

export function buildDirector(camera, nav, specimens, environment) {
  const byId = new Map(specimens.map(s => [s.id, s]));
  const order = tourSites.flatMap(site => [site, ...specimens.filter(s => s.region === site).map(s => s.id)]);
  let tour = false, follow = null, shot = null, step = 0, elapsed = 0, opening = null;
  let watch = null;
  const aim = new V3(), eye = new V3(), rot = Q.Identity();
  const eyeMark = new V3(), correction = new V3(), alternative = new V3();
  const detailFor = id => byId.get(id)?.closeUp || closeUps[id];

  // Keep the same flank for the entire shot. The eye landmark comes from
  // the hawksbill GLB in local metres. The tiny independent head movements
  // stay in the picture instead of getting transferred to the camera.
  function watchFrame() {
    const turtle = follow.object;
    subject.copyFrom(origin(turtle));
    forward.rotateByQuaternionToRef(turtle.rotationQuaternion, fore);
    fore.y = 0; fore.normalize();
    flank.set(-fore.z, 0, fore.x);
    if (!watch.side) {
      camera.position.subtractToRef(subject, correction);
      watch.side = V3.Dot(correction, flank) < 0 ? -1 : 1;
      watch.mark.set(-.214 * watch.side, .08, 1.365).multiplyInPlace(turtle.scaling);
    }
    watch.mark.rotateByQuaternionToRef(turtle.rotationQuaternion, eyeMark);
    eyeMark.addInPlace(subject);
    // Allow for the complete downstroke and widen out on narrow screens.
    // The horizon stays level even as the turtle banks.
    const width = Math.tan(camera.fov * .5) * camera.aspect;
    const range = clamp(1.45 / width, 2.52, 10);
    const arc = .43 + (watch.reduced ? 0 : .094 * Math.sin(.16 * elapsed));
    eye.copyFrom(subject);
    flank.scaleAndAddToRef(watch.side * Math.cos(arc) * range, eye);
    fore.scaleAndAddToRef(Math.sin(arc) * range, eye);
    eye.y = eyeMark.y + .065;
    aim.copyFrom(subject);
    fore.scaleAndAddToRef(.16, aim);
    aim.y -= .26 / range;
    clearBoom(eye, environment);
    while (eye.y < -.95 && (!clearSight(eye, eyeMark, environment) ||
                            !clearSight(eye, subject, environment))) {
      eye.y = Math.min(-.95, eye.y + .35);
    }
  }

  function trackTurtle(dt) {
    elapsed += dt;
    watchFrame();
    lookAt(eye, aim, rot);
    if (nav.getState().flying) {
      // The navigator plans a safe route to a fixed point, including the
      // cargo hatch. Blend in the animal's displacement only on the final
      // approach, so it is already in frame when the glide hands off.
      const u = clamp(elapsed / watch.duration, 0, 1);
      const v = clamp(1 - V3.Distance(camera.position, watch.start) / 15, 0, 1);
      const blend = u*u*(3-2*u) * v*v*(3-2*v);
      if (blend > 0) {
        eye.subtractToRef(watch.start, correction);
        correction.scaleInPlace(blend).addInPlace(camera.position);
        clearBoom(correction, environment);
        if (clearSight(camera.position, correction, environment)) camera.position.copyFrom(correction);
        Q.SlerpToRef(camera.rotationQuaternion, rot, blend, camera.rotationQuaternion);
      }
      return;
    }
    camera.position.copyFrom(eye);
    camera.rotationQuaternion.copyFrom(rot);
    nav.sync();
  }

  function lensClear(p) {
    if (p.y > -.95 || p.y < environment.heightAt(p.x, p.z) + 1.36) return false;
    return !(environment.obstacles || []).some(({min: lo, max: hi}) =>
      p.x > lo.x - .40 && p.x < hi.x + .40 && p.y > lo.y - .40 &&
      p.y < hi.y + .40 && p.z > lo.z - .40 && p.z < hi.z + .40);
  }

  let halfSpan = 0;
  function frameSeafloor(item, detail, bearing, time) {
    const [range, lift, focus] = detail;
    aim.y += focus;
    // Leave room for claws and antennae, and preserve the intended close-up
    // span even when the diver cannot physically fit at the nominal height.
    halfSpan = Math.max(1.55 * item.radius, .5 * Math.hypot(range, lift));
    const reach = halfSpan / (Math.tan(normalFov(camera.aspect) / 2) * Math.min(1, camera.aspect));
    const bedLift = environment.heightAt(aim.x, aim.z) + 1.4 - aim.y;
    let rise = Math.max(lift, bedLift);
    for (const {min,max} of environment.obstacles || []) {
      if (aim.x < min.x || aim.x > max.x || aim.z < min.z || aim.z > max.z) continue;
      // Animals on a crate or outcrop can sit closer to the top face than
      // the diver's own collision radius. This is a support, not a ceiling.
      if (max.y <= aim.y) rise = Math.max(rise, max.y + .46 - aim.y);
    }
    const rangeXZ = Math.max(.58, range, Math.min(1.65, rise * 1.1),
      Math.sqrt(Math.max(0, reach * reach - rise * rise)));
    const yaw = (item.viewYaw ?? bearing) + .23 * Math.sin(.24 * time);
    // Try the outward face first for wall-mounted shellfish. Never hoist
    // the lens through a deck or grotto roof to resolve a blocked angle.
    for (const scale of [1, .73, 1.34]) {
      for (const turn of [0, .44, -.44, .9, -.9, 1.54, -1.54, 2.28, -2.28, Math.PI]) {
        const x = aim.x + Math.sin(yaw + turn) * rangeXZ * scale;
        const z = aim.z + Math.cos(yaw + turn) * rangeXZ * scale;
        alternative.set(x, Math.max(aim.y + rise, environment.heightAt(x,z) + 1.4), z);
        if (!lensClear(alternative) || !clearSight(alternative, aim, environment, .025)) continue;
        eye.copyFrom(alternative);
        return;
      }
    }
    eye.copyFrom(camera.position);
  }

  function resetLens() {
    if (camera.macroSlope == null) return;
    camera.macroSlope = null;
    fitLens(camera);
  }

  function frame(id, time) {
    const landmark = LANDMARKS[id];
    if (landmark) {
      eye.fromArray(landmark.eye); aim.fromArray(landmark.focus);
      if (id === 'hold') return;
      if (Object.hasOwn(RING_SITES, id)) {
        // The four rim approaches face different compass points. Drift
        // down their clear sight lines rather than always flying north.
        V3.LerpToRef(eye, aim, .017 * time, eye);
      } else {
        eye.x += 2.45 * Math.sin(.22 * time);
        eye.z -= .45 * time; eye.y += .5 * Math.sin(.33 * time);
      }
    } else {
      const item = byId.get(id);
      aim.copyFrom(origin(item.object));
      // Follow a schooling animal instead of an empty centre of mass.
      if (item.points?.length) aim.copyFrom(item.points[0]);
      const region = LANDMARKS[item.region];
      const offset = region ? Math.atan2(region.eye[0]-region.focus[0],
                                        region.eye[2]-region.focus[2]) : 0;
      const detail = detailFor(id);
      if (item.benthic) return frameSeafloor(item, detail, offset, time);
      // The extended arms span more than a metre sideways. On phones,
      // frame for the actual lens width instead of a fixed portrait zoom.
      const aspect = id === 'reef-octopus' || (item.closeUp && item.radius > .8)
        ? clamp(.66 / (camera.aspect * Math.tan(camera.fov / 2)), 1, 3.5)
        : clamp(1 / camera.aspect, 1, 1.85);
      let yaw = offset + (detail ? .37 * Math.sin(.28 * time) : .64 * Math.sin(.18 * time - .5));
      if (id === 'zebra-shark') {
        // Keep the long caudal blade in profile as the shark turns.
        forward.rotateByQuaternionToRef(item.object.rotationQuaternion, fore);
        yaw = Math.atan2(fore.x, fore.z) + Math.PI / 2 + .22 * Math.sin(.24 * time);
      }
      const distance = (detail ? detail[0] : shotScale[id] || 4) * aspect;
      const height = detail ? detail[1] * aspect : distance * (.16 + .09 * Math.sin(.23 * time));
      eye.set(Math.sin(yaw) * distance, height, Math.cos(yaw) * distance).addInPlace(aim);
      if (detail) aim.y += detail[2];
      if (item.closeUp) {
        // A camera on a ship's middle deck or inside a grotto cannot be
        // raised through its roof. Find another broadside at subject depth.
        const sheltered = item.region === 'hold' || item.region === 'caverns';
        for (const scale of [1, .82, .66, .5]) {
          for (const turn of [0, .56, -.56, 1.13, -1.13, 1.75, -1.75, Math.PI]) {
            alternative.set(aim.x + Math.sin(yaw + turn) * distance * scale,
              aim.y + height * scale - detail[2], aim.z + Math.cos(yaw + turn) * distance * scale);
            if (!sheltered) clearBoom(alternative, environment, true);
            if (!lensClear(alternative) || !clearSight(alternative, aim, environment)) continue;
            eye.copyFrom(alternative);
            return;
          }
        }
        if (sheltered) return; // navigator will choose the nearest free face on arrival
      }
    }
    clearBoom(eye, environment, !!detailFor(id));
  }

  function cutTo(id) {
    resetLens();
    shot = id; elapsed = 0;
    frame(id, 0);
    const duration = clamp(1.25 + V3.Distance(eye, camera.position) * .021, 1.3, 4.5);
    nav.goTo(eye, aim, {duration});
  }
  function release(cancelFlight = true) {
    resetLens();
    tour = false; follow = null; shot = null; elapsed = 0; opening = null; watch = null;
    if (cancelFlight) nav.sync();
  }
  function select(id) {
    release();
    if (id && Object.hasOwn(LANDMARKS, id)) cutTo(id);
    else if (byId.has(id)) { follow = byId.get(id); cutTo(id); }
  }

  function canFollowEcho() {
    return !tour && !follow && !opening && !watch && !nav.isFlying &&
      camera.position.y <= -45 && locate(camera.position).waypoint === 'ridge';
  }

  function startTrail(id) {
    if (!Object.hasOwn(TRAILHEADS,id)) return;
    release();
    const {eye,focus}=TRAILHEADS[id];
    // Aim down the route but leave the actual swim to the player.
    nav.goTo(eye,focus);
  }
  function followBoundaryEcho(id) {
    if (!Object.hasOwn(BOUNDARY_APPROACHES, id)) return;
    const target = BOUNDARY_APPROACHES[id];
    release();
    // Keep the usual collision-aware path, motion preferences and manual
    // steering. Only the aim is outside the circle, never the observer.
    let focus = target.focus;
    if (id === 'north' && camera.aspect < .86) {
      // A narrow lens would otherwise see only the bridge between the
      // gigantic eyes. Compose toward one iris, without altering the FOV.
      focus = [...focus];
      focus[0] += 8.5*clamp((.86-camera.aspect)/.4, 0, 1);
    }
    nav.goTo(target.eye, focus, {duration:7.4});
  }

  return {
    release, select, startTrail, followBoundaryEcho,
    get echoAvailable() { return canFollowEcho(); },
    followEcho() {
      if (canFollowEcho()) followBoundaryEcho('north');
    },
    enter(turtle, reduceMotion = false) {
      release();
      if (reduceMotion) {
        lookAt(camera.position, origin(turtle), camera.rotationQuaternion);
        nav.sync();
      } else opening = turtle;
    },
    get tour() { return tour; },
    get watch() { return !!watch; },
    get freeSwim() { return !tour && !follow && !opening && !watch; },
    get tracking() { return follow?.name || null; },
    get shot() { return shot; },
    setWatch(enabled, reduceMotion = false) {
      if (Boolean(enabled) === Boolean(watch)) return;
      release();
      if (!enabled || !byId.has('hawksbill')) return;
      shot = 'hawksbill';
      follow = byId.get(shot);
      watch = {side: 0, mark: new V3(), reduced: reduceMotion};
      watchFrame();
      watch.start = eye.clone();
      watch.duration = clamp(1.55 + .025 * V3.Distance(camera.position, eye), 1.55, 4.8);
      nav.goTo(eye, aim, {duration: watch.duration, instant: reduceMotion});
    },
    setTour(enabled) {
      release();
      if (!enabled) return;
      tour = true;
      step = Math.max(0, order.indexOf(locate(camera.position).waypoint));
      cutTo(order[step]);
    },
    update(dt) {
      if (watch) { trackTurtle(dt); return; }
      // A short camera lead grants an immediate, in-focus turtle scan. As with
      // the tour, any movement or waypoint cancels the shot on the same tick.
      if (opening) {
        elapsed += dt;
        const u = Math.min(1, elapsed / .85);
        frameIntro(camera, opening, environment, u*u*(3-2*u));
        nav.sync();
        if (elapsed >= 3.6) opening = null;
        return;
      }
      if (!shot) return;
      const item = byId.get(shot);
      const flying = nav.getState().flying;
      const nearby = item?.closeUp && V3.DistanceSquared(camera.position, item.points?.[0] || origin(item.object)) <
        (item.radius + .18) ** 2;
      if (flying && !nearby) return;
      if (!tour && !follow) { shot = null; return; }
      elapsed += dt;
      if (tour && elapsed > (LANDMARKS[shot] ? 5.6 : 8.4)) {
        step = (step + 1) % order.length;
        cutTo(order[step]); return;
      }
      frame(shot, elapsed);
      if (item?.closeUp) {
        // A moving subject may cross the fixed approach point during a
        // long glide. Finish on the live orbit before drawing inside it.
        if (nearby && lensClear(eye) && clearSight(eye, aim, environment) &&
            clearSight(camera.position, eye, environment)) {
          nav.goTo(eye, aim, {instant:true});
          return;
        }
        if (flying) return;
        V3.LerpToRef(camera.position, eye, 1 - Math.exp(-3.7 * dt), alternative);
        if (lensClear(alternative) && clearSight(alternative, aim, environment) &&
            clearSight(camera.position, alternative, environment)) camera.position.copyFrom(alternative);
        else if (lensClear(eye) && clearSight(eye, aim, environment) &&
            clearSight(camera.position, eye, environment)) camera.position.copyFrom(eye);
      } else {
        V3.LerpToRef(camera.position, eye, 1 - Math.exp(-3.7 * dt), camera.position);
        clearBoom(camera.position, environment, !!detailFor(shot));
      }
      lookAt(camera.position, aim, rot);
      if (item?.benthic) {
        const full = Math.tan(normalFov(camera.aspect) / 2) * Math.min(1, camera.aspect);
        const target = clamp(halfSpan / Math.max(.08, V3.Distance(camera.position, aim)), .04, full);
        const previous = camera.macroSlope ?? full;
        camera.macroSlope = target + (previous - target) * Math.exp(-5.6 * dt);
        fitLens(camera);
      }
      const rate = item?.benthic ? 12 : 6;
      Q.SlerpToRef(camera.rotationQuaternion, rot, 1 - Math.exp(-rate * dt), camera.rotationQuaternion);
      nav.sync();
    }
  };
}

export function createStage(canvas, forceSoftware = false) {
  const size = {
    renderWidth: Math.max(1, Math.round(canvas.clientWidth || 1280)),
    renderHeight: Math.max(1, Math.round(canvas.clientHeight || 720)),
    textureSize: 1024, deterministicLockstep: false, lockstepMaxSteps: 4
  };
  const options = {
    alpha: false, antialias: true, stencil: false, depth: true,
    preserveDrawingBuffer: false, failIfMajorPerformanceCaveat: false,
    audioEngine: false, adaptToDeviceRatio: false, powerPreference: 'high-performance'
  };
  let gl;
  if (!forceSoftware) {
    for (const attributes of [options, {antialias:false, alpha:false}]) {
      try { gl = canvas.getContext('webgl2', attributes); }
      catch (error) { console.info('WebGL 2 context unavailable.', error.message); }
      if (gl) break;
    }
  }
  const software = !gl;
  const engine = software ? new B.NullEngine(size) : new B.Engine(gl, true, options);
  const scene = new B.Scene(engine);
  scene.metadata = {software};
  scene.useRightHandedSystem = true;
  scene.skipPointerMovePicking = true;
  scene.skipPointerDownPicking = true;
  scene.skipPointerUpPicking = true;
  scene.fogDensity = .025;
  const camera = new B.FreeCamera('Dive lens', V3.FromArray(LANDMARKS.reef.eye), scene);
  scene.activeCamera = camera;
  camera.inputs.clear();
  camera.rotationQuaternion = Q.Identity();
  camera.setTarget(V3.FromArray(LANDMARKS.reef.focus));
  camera.minZ = .075;
  camera.maxZ = 310;
  camera.fovMode = B.Camera.FOVMODE_VERTICAL_FIXED;
  let shaderError;
  engine.onEffectErrorObservable.add(details => {
    shaderError = new Error(details.errors || 'Graphics shader compilation failed');
  });

  // NullEngine retains its options object; setSize alone doesn't change its
  // projection. Resizing must update the actual Babylon camera in both modes.
  function fit(width, height, scale = 1) {
    size.renderWidth = Math.max(1, Math.round(width * scale));
    size.renderHeight = Math.max(1, Math.round(height * scale));
    if (!software) engine.setSize(size.renderWidth, size.renderHeight);
    camera.aspect = size.renderWidth / size.renderHeight;
    fitLens(camera);
    camera.getProjectionMatrix(true);
  }
  fit(size.renderWidth, size.renderHeight);
  function draw(cpu, time) {
    if (software) {
      scene.setTransformMatrix(camera.getViewMatrix(true), camera.getProjectionMatrix());
      cpu.render(time);
    } else {
      scene.render();
      if (shaderError) throw shaderError;
    }
  }
  async function warmup() {
    if (software) return;
    let timer;
    const deadline = new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error('GPU warm-up timed out')), 16000);
    });
    try {
      draw(null, 0);
      await Promise.race([scene.whenReadyAsync(), deadline]);
      if (shaderError) throw shaderError;
    } finally { clearTimeout(timer); }
  }
  function dispose() {
    scene.dispose(); engine.dispose();
  }
  return {engine, scene, camera, software, fit, draw, warmup, dispose};
}

function entryError(text) {
  const gate = document.createElement('main');
  gate.style.cssText = 'position:fixed;inset:0;display:grid;place-content:center;text-align:center;gap:18px;padding:30px;color:#eefcff;background:#05212c;font:16px/1.6 system-ui;z-index:9999';
  gate.setAttribute('role','alert');
  const name = document.createElement('strong');
  name.textContent = 'PELAGIC  /  NATURAL LIGHT';
  name.style.letterSpacing = '.16em';
  const explanation = document.createElement('div'); explanation.textContent = text;
  const retry = document.createElement('button');
  retry.style.cssText = 'justify-self:center;padding:12px 20px;cursor:pointer;color:#042921;background:#87e5c5;border-radius:99px;border:0';
  retry.textContent = 'Try again'; retry.onclick = () => location.reload();
  gate.append(name, explanation, retry);
  document.body.append(gate);
}

// Hardware and software render the same continuous scene. Expose exactly
// the same composition to the offline checks as to the browser entry point.
export async function buildWorld(scene) {
  const [{buildTerrain}, {buildWildlife}, {buildExpansionTerrain},
         {buildExpansionLandmarks}, {buildExpansionWildlife}, {buildShallowWildlife},
         {buildOpenWildlife}, {buildDeepWildlife}, {buildShelterWildlife},
         {buildCrabWildlife}, {buildShellfishWildlife}, {buildEchinodermWildlife}, {buildMacroWildlife},
         {buildHabitats}, {buildWildlifeReactions}, {buildRoundTerrain}, {buildRingWildlife}] = await Promise.all([
    import('./terrain.js'), import('./wildlife.js'), import('./expansion-terrain.js'),
    import('./expansion-landmarks.js'), import('./expansion-wildlife.js'),
    import('./life-shallow.js'), import('./life-open.js'), import('./life-deep.js'), import('./life-shelter.js'),
    import('./life-crabs.js'), import('./life-shellfish.js'), import('./life-echinoderms.js'), import('./life-macro.js'),
    import('./realism-habitats.js'), import('./realism-wildlife.js'),
    import('./round-terrain.js'), import('./life-ring.js')
  ]);
  const residents = buildWildlife(B, scene);
  const reef = buildTerrain(B, scene, {outerShelf: false});
  const shelf = buildExpansionTerrain(B, scene, reef);
  const rim = buildRoundTerrain(B, scene, shelf);
  const terrain = [reef, shelf, rim];
  const encounter = buildKrakenEncounter(B, scene, rim.heightAt);
  scene.metadata.diveCondition = getDiveCondition();
  // One elevation function and a single set of collision volumes for the
  // route planner, close-ups, scan occlusion, steering and the contour map.
  const environment = {
    encounter,
    get conditionId() { return scene.metadata.diveCondition.id; },
    setCondition(id) {
      if (typeof id !== 'string' || !Object.hasOwn(DIVE_CONDITIONS,id) ||
          id === environment.conditionId) return false;
      // The chart, camera, station and collision geometry stay put. Only
      // wildlife and the water that surrounds it follow the new forecast.
      scene.metadata.diveCondition = getDiveCondition(id);
      environment.trails.setCondition(id);
      return true;
    },
    heightAt: rim.heightAt,
    canSee: (from, to) => clearSight(from, to, environment),
    obstacles: terrain.flatMap(layer => layer.obstacles),
    meshes: terrain.flatMap(layer => layer.meshes),
    update(t, dt, camera, context) {
      for (const layer of terrain) layer.update(t, dt, camera);
      encounter.update(t, dt, camera, {...context,condition:environment.conditionId});
      environment.trails.update(t, dt, camera);
    },
    setQuality(mode) {
      for (const layer of terrain) layer.setQuality(mode);
      environment.habitats?.setQuality?.(mode);
      environment.trails.setQuality(mode);
      encounter.setQuality(mode);
    },
    dispose() {
      // The reef owns the shared rock material; release it last.
      encounter.dispose();
      environment.trails.dispose();
      environment.habitats?.dispose?.();
      for (let i = terrain.length - 1; i >= 0; --i) terrain[i].dispose();
    }
  };
  // The flooded station is a physical part of the shelf. Register its
  // hatch and walls before the route planner, shoals and lighting index it.
  for (const build of [buildExpansionLandmarks, buildRoundLandmarks, buildSurveyStation]) {
    const landmarks = build(B, scene, environment);
    if (build === buildSurveyStation) environment.station = landmarks;
    terrain.push(landmarks);
    environment.obstacles.push(...landmarks.obstacles);
    environment.meshes.push(...landmarks.meshes);
  }
  environment.trails = buildDeepTrails(B, scene, environment, clearSight);
  environment.habitats = buildHabitats(scene, environment);
  const reactions = buildWildlifeReactions(B, environment);
  const groups = [residents, ...[
    buildExpansionWildlife, buildShallowWildlife, buildOpenWildlife,
    buildDeepWildlife, buildShelterWildlife,
    buildCrabWildlife, buildShellfishWildlife, buildEchinodermWildlife, buildMacroWildlife,
    buildRingWildlife
  ].map(build => build(B, scene, environment))];
  const animals = {
    specimens: groups.flatMap(group => group.specimens),
    ready: Promise.all(groups.map(group => group.ready)),
    update(t, dt, camera, context) {
      reactions.update(t, dt, camera, context);
      for (const group of groups) group.update(t, dt, camera, reactions);
    },
    setQuality(mode) {
      for (const group of groups) group.setQuality(mode);
    }
  };
  return {environment, animals};
}

// Drive all three effects from the same measured swimmer movement. A glide
// can briefly travel much faster than a diver; it must not scare schools or
// raise sediment on its last frame, nor should orbiting the wildlife camera.
export function advanceDive({camera, nav, director, environment, animals, water, lamp, flashlight = lamp},
                            t, dt, {started = true, paused = false} = {}) {
  if (paused) dt = 0;
  const flyingBefore = started && nav.isFlying;
  if (started && !paused) nav.update(t, dt);
  const freeSwim = started && !paused && !flyingBefore && !nav.isFlying && director.freeSwim;
  const speed = freeSwim && dt > 0 ? nav.swimSpeed : 0;
  const swimming = freeSwim && speed > .05;
  const habitats = environment.habitats;
  habitats.update(t, dt, camera, {speed, swimming});
  const current = {x: habitats.state.currentX, z: habitats.state.currentZ};
  animals.update(t, dt, camera, {freeSwim, speed, current, habitats});
  const {x,y,z} = camera.position;
  if (!started) frameIntro(camera, animals.specimens[0].object, environment);
  else if (!paused) director.update(dt);
  // Keep optical/audio state at the rendered viewpoint on instantaneous
  // reduced-motion cuts. Do not emit or advance silt a second time.
  const p = camera.position;
  if (Math.abs(p.x-x) + Math.abs(p.y-y) + Math.abs(p.z-z) > 1.25)
    habitats.update(t, 0, camera, {speed:0,swimming:false});
  water.update(t, dt, camera);
  environment.update(t, dt, camera, {
    freeSwim, speed, swimming, quiet: freeSwim && speed <= 1.8,
    flashlight: Boolean(flashlight?.enabled), clearSight: environment.canSee
  });
}

// A trail observation must come from a living, visible shoal, never the
// contour map, a hint bearing, the nearby rock or an arrival coordinate.
function trailObservation(target,condition) {
  const trail=TRAILHEADS[target?.trail];
  if (!trail || target.id !== 'trail-'+trail.shoal) return null;
  const name=trail.name, id='trail-'+trail.route;
  const group=target.id==='trail-comb' ? 'Comb jellies' : target.name;
  const dark=condition==='blackwater', drift=condition==='current';
  const note = dark
    ? group+' glow along a path that curves left. '+(target.active ?
      'The squid are flashing together.' : 'Look for the next group before passing this one.')
    : drift ? group+' gather to the right of the usual line. Scan ahead for a fresh bearing.'
    : group+' form a direct line toward the rim.';
  return {id,name,condition,note};
}

export async function boot() {
  let canvas = document.querySelector('#world');
  if (!canvas) throw new Error('Missing world canvas.');
  if (!canvas.hasAttribute('tabindex')) canvas.tabIndex = 0;
  const { bindUI } = await import('./ui.js');
  let stage, camera, scene, cpu, environment, animals, water, nav, director, journal, turtle, flashlight;
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let ready = false, started = false, paused = false, interrupted = false, failed = false;
  let needsDraw = true, soundOn = false, clock = 0, lostAt = 0;
  let resolution = 1, currentTarget = null, storageNotice = false;
  let dragging = null, previousTime = 0, lastGauge = -Infinity;
  let samples = 0, windowDuration = 0;
  let pendingTrail = null, expedition, notebook, lastSurveyHint = '';
  let nextObservation = 0, changedAt = null;
  let noticeVersion = 0, nextHintAt = 0;
  const ui = bindUI({
    onStart() {
      if (!ready || failed) return;
      started = true; paused = false;
      nav.setEnabled(true);
      // Pan into the live title subject for an immediate scan opportunity.
      director.enter(turtle, reduceMotion.matches);
      previousTime = 0; syncHud();
      focusCanvas();
    },
    onPause(value) {
      paused = Boolean(value);
      nav?.setEnabled(started && !paused && !interrupted);
      if (!paused && started) focusCanvas();
      previousTime = 0;
    },
    onScan: () => { scan(); focusCanvas(); },
    onPhoto: () => { photograph(); focusCanvas(); },
    onCondition(requested) {
      if (!ready || failed || interrupted) return;
      const id=requested==='surprise' ? nextSurprise(environment.conditionId) : requested;
      if (!environment.setCondition(id)) return;
      notebook.setCondition(id);
      ui.setNotebook(notebook.snapshot());
      currentTarget=null;
      changedAt=camera.position.clone();
      // A choice also works on the title screen with motion disabled. One
      // zero-length tick reposes the visible schools before a scan or photo.
      advanceDive({camera,nav,director,environment,animals,water,flashlight},clock,0,
        {started,paused:true});
      needsDraw=true;
      if (started) {
        const preset=getDiveCondition(id);
        notify(preset.name+' · '+preset.clue);
        syncHud();
        focusCanvas();
      }
    },
    onWideLens(enabled) {
      if (!ready || !started || interrupted || failed) return;
      setWideLens(camera, enabled);
      needsDraw = true;
    },
    onSurveyLog() {
      if (!ready || !started || paused || interrupted || failed ||
          !director.freeSwim || nav.isFlying || !environment.station.nearby(camera)) return;
      // A second visit reopens the original record, including its first date.
      expedition.discover(environment.station.record);
      ui.setExpedition(expedition.snapshot());
      ui.openExpedition({survey:true});
    },
    onFlashlight() {
      if (!ready || !started || paused || interrupted || failed) return;
      flashlight.setEnabled(!flashlight.enabled);
      needsDraw = true;
      focusCanvas(); syncHud();
    },
    onWaypoint(id) {
      if (!ready) return;
      director.select(id);
      focusCanvas(); syncHud();
    },
    onTrail(id) {
      if (!ready || !started || paused || interrupted || failed || !Object.hasOwn(TRAILHEADS,id)) return;
      pendingTrail = TRAILHEADS[id];
      director.startTrail(id);
      focusCanvas(); syncHud();
    },
    onBoundaryEcho(id) {
      if (!ready || !started || paused || interrupted || failed) return;
      director.followBoundaryEcho(id);
      focusCanvas(); syncHud();
    },
    onEcho() {
      if (!ready || !started || paused || interrupted || failed) return;
      director.followEcho();
      focusCanvas(); syncHud();
    },
    onSound(enabled) {
      focusCanvas();
      if (!ready || !water.setAudio) return Promise.resolve(false);
      return water.setAudio(enabled).then(async result => {
        soundOn = Boolean(enabled && result);
        if (soundOn && document.hidden) await water.setAudio(false);
        return soundOn;
      }).catch(error => {
        console.warn('Underwater sound could not start.', error);
        soundOn = false; return false;
      });
    },
    onQuality(level) {
      if (!ready || !levels.includes(level)) return;
      journal.quality = level;
      applyQuality(); persist(); syncHud();
    },
    onReset() {
      if (!ready) return;
      director.release(); nav.reset(); focusCanvas(); syncHud();
    },
    onTour(enabled) {
      if (!ready) return;
      director.setTour(Boolean(enabled)); focusCanvas(); syncHud();
    },
    onWatch() {
      if (!ready || !started || paused || interrupted || failed) return;
      director.setWatch(true, reduceMotion.matches);
      focusCanvas(); syncHud();
    },
    onReturn() {
      if (!ready || !director.watch) return;
      director.setWatch(false);
      focusCanvas(); syncHud();
    }
  });

  function focusCanvas() {
    requestAnimationFrame(() => {
      if (started && !paused) canvas.focus({preventScroll:true});
    });
  }
  function fatal(message, error) {
    if (failed) return;
    failed = true;
    nav?.setEnabled(false);
    water?.dispose?.();
    if (error) console.error(error);
    if (ui.setError) ui.setError(message);
    else entryError(message);
  }
  function notify(message) {
    noticeVersion++;
    nextHintAt = performance.now() + 3500;
    ui.notify(message);
  }
  function persist() {
    if (journal.save() || storageNotice) return;
    storageNotice = true;
    notify('Storage unavailable. Entries will last for this visit.');
  }

  function resize() {
    if (!stage || !journal) return;
    const width = Math.max(1, canvas.clientWidth || window.innerWidth);
    const height = Math.max(1, canvas.clientHeight || window.innerHeight);
    const q = journal.quality;
    const limit = q === 'ultra' ? 5_120_000 : q === 'high' ? 2_650_000 : 820_000;
    const density = (window.devicePixelRatio || 1) * (q === 'ultra' ? 1.35 : 1);
    const ratio = Math.min(density, q === 'lite' ? 1.25 : 2.5,
                           Math.sqrt(limit / (width * height))) * resolution;
    stage.fit(width, height, stage.software ? 1 : ratio);
    needsDraw = true;
  }
  function applyQuality() {
    resolution = 1; samples = windowDuration = 0;
    const q = journal.quality;
    water.setQuality(q);
    cpu?.setQuality(q);
    environment.setQuality(q === 'lite' ? 'lite' : 'high');
    animals.setQuality(q === 'lite' ? 'lite' : 'high');
    resize();
  }
  function adapt(seconds) {
    if (stage.software || journal.quality === 'ultra') return;
    windowDuration += seconds; samples++;
    if (windowDuration < 1.5 || samples < 6) return;
    const fps = samples / windowDuration;
    const high = journal.quality === 'high';
    const previous = resolution;
    if (fps < (high ? 33 : 21)) resolution = Math.max(high ? .62 : .56, resolution * .84);
    else if (fps > (high ? 55 : 29)) resolution = Math.min(1, resolution + .045);
    samples = windowDuration = 0;
    if (Math.abs(previous - resolution) > .001) resize();
  }

  function readTarget(x, y, tap = false) {
    return scanVisible(camera, animals.specimens, environment, {
      x, y, tap, previous: tap ? null : currentTarget?.id, fog: scene.fogDensity,
      preferred: (director.tracking || director.tour) && !nav.getState().flying ? director.shot : null
    }) || environment.trails.target(camera,x,y,tap);
  }
  const macroSight = (from,to) => clearSight(from,to,environment,.015);
  function recordObservation(found) {
    if (nav.isFlying || director.tour || !started || paused || interrupted) return '';
    const encounter=environment.encounter;
    let sighting=trailObservation(found,environment.conditionId);
    if (!sighting && encounter.id && !notebook.has(encounter.id))
      sighting=encounter.giantObservation(camera,environment.canSee);
    if (!sighting)
      sighting=wildlifeObservation({B,camera,specimens:animals.specimens,clearSight:macroSight});
    if (!sighting || !notebook.observe(sighting)) return '';
    const data=notebook.snapshot();
    ui.setNotebook(data);
    const first=data.entries[0];
    return (first.comparison ? 'Pattern found' : 'Field note')+' · N / Field notebook';
  }
  function scan(x = 0, y = 0, tap = false) {
    if (!ready || !started || paused || interrupted) return;
    const found = readTarget(x, y, tap);
    const learned=recordObservation(found);
    const message = text => notify(learned ? text+' · '+learned : text);
    if (!found || found.trail) {
      // Aiming at a real journal animal still scans it. Otherwise let the
      // stray lanternfish lead off the main squid trail at the fork.
      const survey = environment.station.probe(camera.position);
      if (survey.hint && (!tap || found?.trail)) {
        message(survey.hint);
        lastSurveyHint = survey.hint;
        return;
      }
    }
    if (found?.trail) {
      message(environment.trails.hint(camera.position,found.trail));
      return;
    }
    if (!found) {
      const echo = environment.encounter.hit(camera, x, y);
      if (echo && clearSight(camera.position, echo, environment)) {
        message(environment.encounter.scanMessage);
        return;
      }
      if (learned) notify(learned);
      else if (!tap) notify(environment.trails.hint(camera.position) ||
        bearingHint(camera, animals.specimens, journal.observations));
      return;
    }
    const seen = journal.observations;
    if (seen.has(found.id)) {
      message(found.name + ' · already in your journal');
      return;
    }
    seen.add(found.id);
    ui.setDiscovered([...seen]);
    message(found.name + (seen.size === animals.specimens.length
      ? ' · Field journal complete!' : ' · Logged ' + seen.size + '/' + animals.specimens.length));
    persist();
    syncHud();
  }
  function syncHud() {
    if (!ready || !nav) return;
    const state = nav.getState();
    const zone = locate(camera.position);
    if (!zone.waypoint && zone.location !== 'Survey Boundary') {
      zone.location = environment.trails.location(camera.position) || zone.location;
    }
    if (pendingTrail && !state.flying) {
      // A player can cancel a glide at any time. Only announce a real arrival.
      if (director.freeSwim && V3.Distance(camera.position,V3.FromArray(pendingTrail.eye)) < 2)
        notify(pendingTrail.greeting);
      pendingTrail = null;
    }
    const survey = environment.station.probe(camera.position);
    const manual = started && director.freeSwim && !state.flying;
    const surveyAvailable = manual && survey.canRead && environment.station.nearby(camera);
    if (survey.inside) zone.location = 'Station 07';
    // One quiet cue per stretch of the side route. Never interrupt an
    // intentional scan, shutter result or chart glide with a proximity tip.
    if (!manual || !survey.hint) lastSurveyHint = '';
    else if (!paused && !surveyAvailable && survey.hint !== lastSurveyHint &&
             performance.now() >= nextHintAt) {
      lastSurveyHint = survey.hint;
      notify(survey.hint);
    }
    currentTarget = readTarget(0, 0);
    // Wait for a new approach or an explicit scan/shutter after changing
    // conditions. A menu choice alone never counts as a second visit.
    if (changedAt && V3.DistanceSquared(changedAt,camera.position)>9) changedAt=null;
    if (started && !paused && !state.flying && !changedAt && clock>=nextObservation &&
        !director.tour && !director.watch && nav.swimSpeed<=2.5) {
      nextObservation=clock+.85;
      const learned=recordObservation(currentTarget);
      if (learned && performance.now()>=nextHintAt) notify(learned);
    }
    ui.update({
      ...zone, position: camera.position, heading: state.heading, depth: -camera.position.y,
      target: currentTarget, tour: director.tour, tracking: director.tracking, watch: director.watch,
      echoAvailable: director.echoAvailable, surveyAvailable, wideLens: Boolean(camera.wideLens),
      waypoint: Object.hasOwn(LANDMARKS, director.shot) ? director.shot : zone.waypoint,
      quality: journal.quality, flashlight: flashlight.enabled
    });
    lastGauge = clock;
  }

  // The PNG is already on its way. Grade the exact rendered pose and copy
  // the frame *before* the first await; the next tick may reuse the canvas.
  // An older result can improve the album, but never replace newer feedback.
  async function filePhotograph(image, receipt) {
    const ticket = ++noticeVersion;
    function report(message) {
      if (ticket === noticeVersion && !failed && !interrupted && !paused) notify(message);
    }
    try {
      const result = assessPhoto({
        B, camera, encounter: environment.encounter, clearSight: environment.canSee,
        specimens: animals.specimens, macroSight,
        // A fast chart glide cannot scare a giant, but it still blurs a shot.
        flashlight: flashlight.enabled, speed: nav.swimSpeed
      });
      const learned=recordObservation(readTarget(0,0));
      if (!result) return report(learned ? receipt+' · '+learned : receipt);
      if (!result.passed) return report('Photo ready · ' + result.hint);

      const mission = expedition.snapshot().missions.find(m => m.id === result.id);
      const previous = mission.best;
      const scored = mission.subject + ' · ' + result.score + '/100';
      if (previous?.thumbnail && previous.score >= result.score)
        return report(scored + ' · Best ' + previous.score + ' kept');

      let preview = null;
      try { preview = await thumbnail(image); }
      catch (error) { console.warn('Could not create an album preview.', error); }
      const improved = expedition.record(result, {thumbnail: preview});
      const album = expedition.snapshot();
      ui.setExpedition(album);
      if (!preview) return report(scored + ' · PNG ready, preview unavailable');
      if (!improved) return report(scored + ' · Best shot kept');
      const award = previous ? 'New best' : 'Mission complete';
      report(award + ' · ' + scored + (album.persistent ? ' · G for album' : ' · This visit only'));
    } catch (error) {
      console.warn('Could not file expedition photo.', error);
      report('PNG ready · Album unavailable for this shot');
    }
  }

  // Render a fresh full-resolution frame before reading back the buffer.
  // UI is HTML above the canvas, so the photo contains only the actual dive.
  function photograph() {
    if (!ready || !started || paused || interrupted || failed) return;
    const [width, height] = photoSize(camera.aspect);
    try {
      stage.fit(width, height);
      // A reduced-motion cut can change sites between animation ticks.
      // Refresh the visible patches and animal poses before readback.
      const habitats = environment.habitats;
      habitats.update(clock, 0, camera, {speed:0,swimming:false});
      animals.update(clock, 0, camera, {freeSwim:director.freeSwim && !nav.isFlying, speed:0, habitats});
      water.update(clock, 0, camera);
      environment.update(clock, 0, camera);
      let image = canvas;
      if (cpu) image = cpu.capture(width, height, clock);
      else stage.draw(null, clock);
      const link = document.createElement('a');
      link.download = 'Pelagic-' + (locate(camera.position).waypoint || 'ocean') + '-' +
                      new Date().toISOString().replace(/[:.]/g, '-') + '.png';
      link.href = image.toDataURL('image/png');
      if (!link.href.startsWith('data:image/png')) throw new Error('PNG encoding failed');
      document.body.append(link);
      link.click(); link.remove();
      void filePhotograph(image, 'Photo ready · ' + width + ' × ' + height + ' PNG');
    } catch (error) {
      console.error('Photo export failed.', error);
      notify('Cannot export this frame. Try Lite quality and take it again.');
    } finally {
      resize();
      water.update(clock, 0, camera);
      needsDraw = true;
    }
  }


  async function load(softwareOnly) {
    stage = createStage(canvas, softwareOnly);
    ({camera, scene} = stage);
    document.body.classList.toggle('software', stage.software);
    const [{buildWater}, {buildNavigator}, renderer] = await Promise.all([
      import('./water.js'), import('./navigation.js'), stage.software ? import('./software.js') : null
    ]);
    const lowPower = matchMedia('(pointer: coarse)').matches ||
                     (navigator.deviceMemory && navigator.deviceMemory <= 3);
    let storage = null;
    try { storage = window.localStorage; } catch { /* Restricted browser. */ }
    water = buildWater(B, scene, camera, stage.engine);
    ({environment, animals} = await buildWorld(scene));
    water.setWorld(environment, animals, environment.habitats);
    journal = fieldLog(storage, animals.specimens, lowPower ? 'lite' : 'high');
    expedition = createExpeditionLog(storage);
    notebook = createDiveNotebook(storage);
    environment.setCondition(notebook.snapshot().condition);
    nav = buildNavigator(camera, canvas, {
      heightAt: environment.heightAt, obstacles: environment.obstacles || [],
      onMove: () => director?.release(false)
    });
    nav.setEnabled(false);
    director = buildDirector(camera, nav, animals.specimens, environment);
    await animals.ready;
    cpu = renderer?.buildSoftware(B, scene, camera, canvas);
    flashlight = buildFlashlight(water, cpu);
    flashlight.setEnabled(false);
    applyQuality();
    turtle = animals.specimens.find(s => s.id === 'hawksbill').object;
    animals.update(0, 0, camera);
    frameIntro(camera, turtle, environment);
    environment.habitats.update(0, 0, camera, {speed:0,swimming:false});
    water.update(0, 0, camera); environment.update(0, 0, camera);
    await stage.warmup();
    stage.draw(cpu, 0);
  }

  try {
    const forceSoftware = new URLSearchParams(location.search).get('renderer') === 'software';
    try { await load(forceSoftware); }
    catch (firstError) {
      if (forceSoftware || stage?.software) throw firstError;
      console.warn('The graphics device could not start. Retrying in software 3D.', firstError);
      nav?.dispose(); cpu?.dispose?.(); water?.dispose?.(); stage?.dispose();
      // WebGL and 2D must not share a context-bound canvas.
      const fresh = canvas.cloneNode(false);
      canvas.replaceWith(fresh); canvas = fresh;
      await load(true);
    }
    // Configure once, after any graphics fallback has settled on a scene.
    ui.configure({landmarks: LANDMARKS, heightAt: environment.heightAt, specimens: animals.specimens});
    ui.setSpecimens(animals.specimens);
    ui.setDiscovered([...journal.observations]);
    ui.setExpedition(expedition.snapshot());
    ui.setNotebook(notebook.snapshot());
    ready = true;
    syncHud();
    ui.setReady();
  } catch (error) {
    fatal('The dive could not finish loading. Reload to retrieve the local models and scene files.', error);
    return;
  }

  canvas.addEventListener('pointerdown', event => {
    dragging = event.isPrimary && event.button === 0
      ? { id: event.pointerId, x: event.clientX, y: event.clientY, at: event.timeStamp } : null;
  });
  canvas.addEventListener('pointermove', event => {
    if (dragging && Math.hypot(event.clientX-dragging.x, event.clientY-dragging.y) > 4) dragging = null;
  });
  canvas.addEventListener('pointercancel', () => { dragging = null; });
  canvas.addEventListener('pointerup', event => {
    const press = dragging; dragging = null;
    if (!press || press.id !== event.pointerId || event.timeStamp - press.at > 550) return;
    if (nav.getState().locked) { scan(0, 0, true); return; }
    const rect = canvas.getBoundingClientRect();
    scan((event.clientX - rect.left) * 2 / rect.width - 1,
         1 - (event.clientY - rect.top) * 2 / rect.height, true);
  });

  stage.engine.onContextLostObservable.add(() => {
    interrupted = true; nav.setEnabled(false);
    notify('Graphics interrupted. Restoring the dive…');
    lostAt = window.setTimeout(() => {
      if (interrupted) fatal('The graphics context was lost. Reload to resume with your saved journal.');
    }, 14000);
  });
  stage.engine.onContextRestoredObservable.add(() => {
    clearTimeout(lostAt);
    interrupted = false; previousTime = 0;
    nav.setEnabled(started && !paused); applyQuality();
    notify('Dive restored');
  });
  window.addEventListener('resize', resize);
  if ('ResizeObserver' in window) new ResizeObserver(resize).observe(canvas);
  document.addEventListener('visibilitychange', () => {
    previousTime = 0;
    if (soundOn) Promise.resolve(water.setAudio(!document.hidden)).catch(err => console.warn('Audio state', err));
  });

  function animate(now) {
    if (failed) return;
    try {
      if (!document.hidden && !interrupted && ((!paused && (started || !reduceMotion.matches)) || needsDraw)) {
        const seconds = previousTime ? (now - previousTime) / 1000 : 0;
        const minStep = stage.software ? .03 : journal.quality === 'lite' ? .022 : .014;
        if (seconds >= minStep || !previousTime || needsDraw) {
          previousTime = now;
          const dt = paused ? 0 : Math.min(seconds, .15) * (started ? 1 : .42);
          if (seconds && !paused) adapt(seconds);
          clock += dt;
          advanceDive({camera,nav,director,environment,animals,water,flashlight}, clock, dt, {started,paused});
          stage.draw(cpu, clock);
          if (needsDraw || clock - lastGauge >= .065) syncHud();
          needsDraw = false;
        }
      }
    } catch (error) {
      fatal('The dive was interrupted. Reload to recover your saved observations.', error);
      return;
    }
    requestAnimationFrame(animate);
  }
  requestAnimationFrame(animate);
}

if (typeof document !== 'undefined' && document.querySelector('#world')) {
  boot().catch(error => {
    console.error('Pelagic startup failed.', error);
    entryError('The scene modules could not start. Open the hosted site or serve the complete dist folder over HTTP.');
  });
}

