/**
 * Pelagic free-swim camera. World units are metres. -Z is north.
 * Motion uses simulation time, not wall time; pausing cannot accumulate drift.
 */
import {DIVE_CIRCLE, inDiveBounds} from './dive-bounds.js';
export {DIVE_BOUNDS, DIVE_CIRCLE, inDiveBounds} from './dive-bounds.js';

const {Vector2, Vector3, Quaternion} = globalThis.BABYLON;
const north = new Vector3(0, 0, -1);

const HOME = [-48, -7, 64], REEF = [-48, -15, 33];
const {x: cx, z: cz, radius} = DIVE_CIRCLE;
const TOP = -0.9, BOTTOM_GAP = 1.35, BODY_RADIUS = 0.38;
const MAX_GLIDE_SPEED = 155, CROSSING_RAMP = .24;
const TILT = Math.PI * 0.485;
const {sin, cos, atan2, hypot, abs, min, max} = Math;
const clamp = (x,a,b) => min(max(x,a),b);
const lerp = (a,b,t) => a + (b - a) * t;
const vector = a => a instanceof Vector3 ? a.clone() : Vector3.FromArray(a);
const shortest = a => atan2(sin(a), cos(a));
const smooth = u => u * u * (3 - 2 * u);

// Project in the horizontal plane, never one chart axis at a time. Keeping a
// sub-micrometre inset avoids rounding a projected point back outside the disc.
function limitRadius(point) {
  if (inDiveBounds(point.x, point.z)) return false;
  const dx = point.x - cx, dz = point.z - cz;
  const scale = (radius - 1e-9) / hypot(dx, dz);
  point.x = cx + dx * scale;
  point.z = cz + dz * scale;
  return true;
}
// A short, eased acceleration followed by a constant cruise. On the longest
// crossings this cuts peak speed without making the whole journey drag.
function cruise(u, ramp) {
  const v = min(u, 1 - u);
  if (v >= ramp) return (u - .5 * ramp) / (1 - ramp);
  const t = v / ramp, k = ramp * t * t * t * (1 - .5 * t) / (1 - ramp);
  return u < .5 ? k : 1 - k;
}
const MOVE_KEYS = new Set([
  'ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD',
  'Space', 'KeyC', 'ControlLeft', 'ControlRight', 'ShiftLeft', 'ShiftRight',
  'KeyI', 'KeyK', 'KeyU', 'KeyO', 'KeyZ'
]);

export function buildNavigator(camera, canvas, {heightAt, obstacles = [], onMove} = {}) {
  const doc = canvas.ownerDocument, win = doc.defaultView;
  const pad = doc.querySelector('[data-swim-pad]');
  const thumb = pad?.querySelector('[data-swim-thumb]');
  const buttons = Array.from(doc.querySelectorAll('[data-swim]'));
  const held = new Set(), presses = new Map();
  const input = new Vector2();
  const velocity = new Vector3(), desired = new Vector3();
  const previous = new Vector3(), direction = new Vector3();
  const p = camera.position;
  const terrain = (x, z) => min(TOP, heightAt(x, z) + BOTTOM_GAP);
  const padding = Vector3.One().scale(BODY_RADIUS);
  const boxes = obstacles.map(b => ({min: b.min.subtract(padding), max: b.max.add(padding)}));
  // Index the static hull pieces and reef rocks in 12 m horizontal tiles.
  // A long waypoint scout can make thousands of queries on a mobile device.
  const tile = n => Math.floor(n / 12);
  // Pack two signed tile indices independently, including the scenery apron.
  const keyFor = (i, j) => (i & 0xffff) | (j << 16);
  const cells = new Map(), empty = [];
  for (const box of boxes) {
    for (let i = tile(box.min.x - .31); i <= tile(box.max.x + .31); ++i) {
      for (let j = tile(box.min.z - .31); j <= tile(box.max.z + .31); ++j) {
        const id = keyFor(i, j);
        if (!cells.has(id)) cells.set(id, []);
        cells.get(id).push(box);
      }
    }
  }
  let yaw = 0, pitch = 0, targetYaw = 0, targetPitch = 0, speed = 0;
  let enabled = true, flight = null, drag = null, padId = null, suppressClick = false;
  const listeners = [];
  function listen(target, event, handler, options) {
    target.addEventListener(event, handler, options);
    listeners.push(() => target.removeEventListener(event, handler, options));
  }

  // Never place the camera inside an expanded hull, arch or deck volume.
  function solid(x, y, z, guard = 0) {
    const nearby = cells.get(keyFor(tile(x), tile(z))) || empty;
    for (const {min: lo, max: hi} of nearby) {
      if (x > lo.x - guard && x < hi.x + guard && y > lo.y - guard &&
          y < hi.y + guard && z > lo.z - guard && z < hi.z + guard) return true;
    }
    return false;
  }

  function safePoint(pos) {
    limitRadius(pos);
    const {x, z} = pos;
    const y = clamp(pos.y, terrain(x, z), TOP);
    if (!solid(x, y, z)) return pos.set(x, y, z);
    // Look for the closest free face, including a way out of overlapping ribs.
    let best = Infinity;
    const consider = (a, b, c) => {
      const d = (x-a)**2 + (y-b)**2 + (z-c)**2;
      if (d >= best || !inDiveBounds(a, c) || b > TOP ||
          b < terrain(a, c) || solid(a, b, c)) return;
      best = d;
      pos.set(a, b, c);
    };
    consider(x, TOP, z);
    for (const {min: lo, max: hi} of boxes) {
      consider(lo.x - 0.02, y, z); consider(hi.x + 0.02, y, z);
      consider(x, lo.y - 0.02, z); consider(x, hi.y + 0.02, z);
      consider(x, y, lo.z - 0.02); consider(x, y, hi.z + 0.02);
    }
    return Number.isFinite(best) ? pos : pos.fromArray(HOME);
  }

  // A short diagonal can still cut across the very corner of a rock even if
  // both ends are clear. The start tile includes a .31 m overlap, wider than
  // a single horizontal boost step, so its obstacles cover the entire sweep.
  const axes = ['x', 'y', 'z'], candidate = new Vector3();
  function swimStep(x, z) {
    candidate.set(x, p.y, z);
    const atRim = limitRadius(candidate);
    candidate.y = max(p.y, terrain(candidate.x, candidate.z));
    boxes: for (const {min: lo, max: hi} of cells.get(keyFor(tile(p.x), tile(p.z))) || empty) {
      let enter = 0, leave = 1;
      for (const axis of axes) {
        const d = candidate[axis] - p[axis];
        if (!d) {
          if (p[axis] <= lo[axis] || p[axis] >= hi[axis]) continue boxes;
        } else {
          const a = (lo[axis] - p[axis]) / d, b = (hi[axis] - p[axis]) / d;
          enter = max(enter, min(a,b));
          leave = min(leave, max(a,b));
          if (enter >= leave) continue boxes;
        }
      }
      return false;
    }
    p.copyFrom(candidate);
    if (atRim) {
      // Remove only outward momentum. A glancing approach follows the
      // circumference and reversing direction takes effect immediately.
      const dx = p.x - cx, dz = p.z - cz;
      const outward = max(0, dx * velocity.x + dz * velocity.z) / (radius * radius);
      velocity.x -= dx * outward;
      velocity.z -= dz * outward;
    }
    return true;
  }

  // Try the continuous 2D step first. Only a solid collision needs the
  // separate axis trials that let the diver slide alongside a wall.
  function swim(dt) {
    const n = max(1, Math.ceil(velocity.length() * dt / 0.28));
    const step = dt / n;
    for (let i = 0; i < n; ++i) {
      const x = p.x + velocity.x * step, z = p.z + velocity.z * step;
      if (!swimStep(x, z)) {
        if (!swimStep(x, p.z)) velocity.x = 0;
        if (!swimStep(p.x, z)) velocity.z = 0;
      }
      const y = clamp(p.y + velocity.y * step, terrain(p.x, p.z), TOP);
      if (!solid(p.x, y, p.z)) p.y = y;
      else velocity.y = 0;
    }
  }

  // For a long crossing, a fixed-height arch can either skim the surface
  // for hundreds of metres or miss a steep lip near one end. Instead, draw
  // a taut line over the actual terrain and obstacle tops in this section.
  function crossShelf(start, end) {
    const dx = end.x - start.x, dz = end.z - start.z, span = hypot(dx, dz);
    if (span < .1) return null;
    const count = Math.ceil(span / .25), step = span / count;
    const heights = new Float64Array(count + 1), ridges = [];
    for (let i = 0; i <= count; i++) {
      const u = i / count, x = start.x + dx * u, z = start.z + dz * u;
      const margin = min(3.5, min(i, count - i) * step * .24);
      // Add half a station beyond the scout radius so a tall rock between
      // two samples raises the trajectory before, not after, its near face.
      const guard = i && i < count ? .15 + .5 * step : 0;
      let bed = terrain(x, z);
      for (const {min: lo, max: hi} of cells.get(keyFor(tile(x), tile(z))) || empty) {
        if (x > lo.x - guard && x < hi.x + guard && z > lo.z - guard && z < hi.z + guard)
          bed = max(bed, hi.y);
      }
      // Don't cross the roof if the diver is still inside a passage.
      if (bed > TOP || (!i && bed > start.y + 1e-6) ||
          (i === count && bed > end.y + 1e-6)) return null;
      heights[i] = !i ? start.y : i === count ? end.y : min(TOP, bed + margin);
      while (ridges.length > 1) {
        const a = ridges.at(-2), b = ridges.at(-1);
        if ((heights[b] - heights[a]) * (i - b) > (heights[i] - heights[b]) * (b - a)) break;
        ridges.pop();
      }
      ridges.push(i);
    }

    // Round each change of grade within the reserved clearance. Re-sample
    // by 3D arc length so the camera never speeds up on a steep descent.
    const distance = new Float64Array(count + 1);
    let edge = 1;
    for (let i = 1; i <= count; i++) {
      const a = ridges[edge - 1], b = ridges[edge];
      const slope = (heights[b] - heights[a]) / (b - a);
      if (i < b) heights[i] = heights[a] + slope * (i - a);
      if (i === b && b < count) edge++;
    }
    for (let j = 1; j < ridges.length - 1; j++) {
      const a = ridges[j - 1], b = ridges[j], c = ridges[j + 1];
      const bend = (heights[b] - heights[b-1]) - (heights[b+1] - heights[b]);
      const margin = min(3.5, min(b, count - b) * step * .24);
      const radius = Math.floor(min(14 / step, (b - a) * .49, (c - b) * .49, 1.65 * margin / bend));
      for (let k = 1 - radius; k < radius; k++)
        heights[b + k] -= bend * (radius - abs(k)) ** 2 / (4 * radius);
    }
    for (let i = 1; i <= count; i++)
      distance[i] = distance[i-1] + hypot(step, heights[i] - heights[i-1]);
    const length = distance[count];
    function point(out, u) {
      const d = u * length;
      let lo = 0, hi = count;
      while (hi - lo > 1) {
        const mid = (lo + hi) >> 1;
        if (distance[mid] < d) lo = mid;
        else hi = mid;
      }
      const t = (d - distance[lo]) / (distance[hi] - distance[lo]);
      Vector3.LerpToRef(start, end, (lo + t) / count, out);
      out.y = lerp(heights[lo], heights[hi], t);
    }
    // A near-vertical climb beside a wall still needs a clear approach.
    return scout(point, length);
  }

  const probe = new Vector3();
  function scout(point, length) {
    const samples = Math.ceil(length / .25);
    for (let i = 1; i < samples; ++i) {
      point(probe, i / samples);
      const {x, y, z} = probe;
      // A manually parked diver may already be flush against a wall.
      // Keep the full body radius there; ease in the extra scouting margin.
      const guard = clamp((min(i, samples - i) - 6) * .035, 0, .15);
      if (!inDiveBounds(x, z) || y < terrain(x, z) || solid(x, y, z, guard)) return null;
    }
    return {point, length};
  }

  // This line can be arbitrarily close to a vertical face. Checking the
  // actual intervals avoids both tunnelling through a deck and rejecting a
  // valid ascent because of extra horizontal sampling margins.
  function vertical(start, end) {
    const {x,z} = start;
    for (const {min: lo, max: hi} of cells.get(keyFor(tile(x),tile(z))) || empty) {
      if (x > lo.x && x < hi.x && z > lo.z && z < hi.z &&
          max(start.y, end.y) > lo.y && min(start.y, end.y) < hi.y) return null;
    }
    return {point: (out,u) => Vector3.LerpToRef(start,end,u,out), length: abs(start.y - end.y)};
  }

  function segment(start, end) {
    const dx = end.x - start.x, dz = end.z - start.z;
    if (!dx && !dz) return vertical(start, end);
    const len = hypot(dx, dz), dist = Vector3.Distance(start, end);
    function arc(lift, side) {
      return scout((out, u) => {
        const envelope = sin(Math.PI * u);
        Vector3.LerpToRef(start, end, u, out);
        out.x += dz / len * envelope * side;
        out.z -= dx / len * envelope * side;
        out.y = min(TOP, out.y + envelope * lift);
      }, hypot(len, abs(end.y - start.y) + Math.PI * lift, Math.PI * side));
    }
    // Always prefer direct travel; use small lateral banks around masts.
    const straight = scout((out, u) => Vector3.LerpToRef(start, end, u, out), dist);
    if (straight) return straight;
    if (len < 100) {
      const local = arc(4, 0) || arc(4, -6) || arc(4, 6);
      if (local) return local;
    }
    return crossShelf(start, end) || arc(12, -18) || arc(12, 18) || arc(32, 0) || arc(92, 0);
  }

  function covered({x, y, z}) {
    return cells.get(keyFor(tile(x), tile(z)))?.some(({min: lo, max: hi}) =>
      x > lo.x && x < hi.x && z > lo.z && z < hi.z && y <= lo.y);
  }

  // Leave enclosed spaces via real openings. These points are only used for
  // transit; manual swimming, including the breach in the hull, stays free.
  function passage(point, other) {
    const x = point.x - 35, z = point.z + 30;
    if (point.y < -29.5 && abs(x * cos(.34) + z * sin(.34)) < 18 &&
        abs(z * cos(.34) - x * sin(.34)) < 4.4) {
      return [new Vector3(38.77, -33, -28.67), new Vector3(38.77, -24, -28.67)];
    }
    const u = ((point.x - 226) - .5 * (point.z + 209)) / 1.25;
    if (u > -20 && u < 26 && abs(point.z + 209 + .5 * u) < 6 && covered(point)) {
      const centre = t => new Vector3(226 + t, -55, -209 - .5 * t);
      const west = centre(-21), east = centre(27);
      const cost = mouth => Vector3.Distance(point, mouth) + Vector3.Distance(mouth, other);
      return [centre(u), cost(west) <= cost(east) ? west : east];
    }
    if (abs(point.x + 63) < 5 && abs(point.z - 26) < 5 && covered(point)) {
      return [new Vector3(-63, -13, other.z < 26 ? 21 : 32)];
    }
    return [];
  }

  // A camera parked tight against a ledge may have no clear diagonal
  // departure. Find a short, unobstructed rise or lateral step first.
  function shoulder(p) {
    for (const r of [0, 2, 5, 9]) {
      for (let i = 0; i < (r ? 8 : 1); i++) {
        const x = p.x + r * cos(i * Math.PI / 4), z = p.z + r * sin(i * Math.PI / 4);
        if (!inDiveBounds(x,z)) continue;
        const y = min(TOP, max(terrain(x,z) + .5, p.y + (r ? 0 : 8)));
        const q = new Vector3(x,y,z);
        if (solid(x,y,z,.15) || covered(q)) continue;
        if (!r ? vertical(p,q) :
            scout((out, u) => Vector3.LerpToRef(p,q,u,out), Vector3.Distance(p,q))) return q;
      }
    }
    return p;
  }

  function route(start, end) {
    const out = passage(start, end), into = passage(end, start);
    if (out.length && into.length && Vector3.Distance(start, end) < 45) {
      const path = segment(start, end);
      if (path) return path;
    }
    const points = [start, ...out, ...into.reverse(), end];
    const legs = [];
    let total = 0;
    function append(a, b, adjust) {
      if (Vector3.Distance(a, b) < .001) return true;
      const path = segment(a, b);
      if (!path) {
        if (!adjust) return false;
        const left = shoulder(a), right = shoulder(b);
        return append(a, left, false) && append(left, right, false) && append(right, b, false);
      }
      // Give the hatch and cave mouths screen time even on a 1 km trip.
      const weight = path.length + min(22, 6 * Math.sqrt(path.length));
      legs.push({...path, weight});
      total += weight;
      return true;
    }
    for (let i = 1; i < points.length; ++i) {
      if (!append(points[i-1], points[i], true)) return segment(start, end);
    }
    if (legs.length === 1) return legs[0];
    // Bound the path derivative before applying the global ease. A short
    // hatch leg eases at both ends; an open-water leg has a constant cruise.
    const ramp = .09;
    let length = 0;
    for (const leg of legs) {
      const peak = leg.length > 60 ? 1 / (1 - ramp) : 1.5;
      length = max(length, total * peak * leg.length / leg.weight);
    }
    function pointAt(position, u) {
      let at = u * total;
      for (const {point, weight, length} of legs) {
        if (at <= weight) {
          const v = at / weight;
          point(position, length > 60 ? cruise(v, ramp) : smooth(v));
          return;
        }
        at -= weight;
      }
      position.copyFrom(end);
    }
    return {point: pointAt, length};
  }

  function readPose() {
    camera.getViewMatrix(true);
    camera.getDirectionToRef(north, direction);
    yaw = targetYaw = atan2(-direction.x, -direction.z);
    pitch = targetPitch = clamp(Math.asin(clamp(direction.y, -1, 1)), -TILT, TILT);
  }
  function applyPose() {
    Quaternion.RotationYawPitchRollToRef(yaw, pitch, 0, camera.rotationQuaternion);
  }
  function sync() {
    flight = null;
    speed = 0;
    velocity.setAll(0);
    safePoint(p);
    readPose();
  }
  function manual() {
    if (flight) sync();
    onMove?.();
  }
  function goTo(position, lookAt, {instant = false, duration} = {}) {
    clearInput();
    sync();
    const end = safePoint(vector(position));
    vector(lookAt).subtractToRef(end, direction);
    const azimuth = hypot(direction.x, direction.z) < 1e-6 ? yaw : atan2(-direction.x, -direction.z);
    const elevation = direction.lengthSquared() < 1e-8 ? pitch :
      clamp(atan2(direction.y, hypot(direction.x, direction.z)), -TILT, TILT);
    const cut = instant || duration <= 0 || win.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const path = cut ? null : route(p.clone(), end);
    if (!path) {
      p.copyFrom(end);
      yaw = targetYaw = azimuth;
      pitch = targetPitch = elevation;
      applyPose();
      return;
    }
    const distance = Vector3.Distance(p, end), crossing = distance > 150;
    const requested = duration ?? clamp(.75 + Math.sqrt(distance) * .19, 1.1, 5.4);
    // Do not compress a whole diameter into the old short-hop duration.
    // Both ease curves accelerate, so bound their peak, not just the average.
    const peak = crossing ? 1 / (1 - CROSSING_RAMP) : 1.5;
    flight = {
      path: path.point, end, elapsed: 0, yaw, pitch, turn: shortest(azimuth - yaw), elevation,
      crossing, duration: max(requested, path.length * peak / MAX_GLIDE_SPEED)
    };
  }
  function glide(dt) {
    const f = flight;
    const u = min(1, (f.elapsed += dt) / f.duration);
    const k = smooth(u);
    f.path(p, f.crossing ? cruise(u, CROSSING_RAMP) : k);
    safePoint(p);
    yaw = targetYaw = f.yaw + f.turn * k;
    pitch = targetPitch = lerp(f.pitch, f.elevation, k);
    if (u === 1) { p.copyFrom(f.end); flight = null; }
  }

  function resetPad() {
    if (padId != null && pad?.hasPointerCapture(padId)) pad.releasePointerCapture(padId);
    padId = null;
    input.set(0, 0);
    if (thumb) thumb.style.transform = 'translate3d(0,0,0)';
  }
  function releaseButton(id) {
    const button = presses.get(id);
    if (!button) return;
    presses.delete(id);
    if (typeof id === 'number' && button.hasPointerCapture(id)) button.releasePointerCapture(id);
    if (![...presses.values()].includes(button)) button.setAttribute('aria-pressed', 'false');
  }
  function stopDrag() {
    if (drag && canvas.hasPointerCapture(drag.id)) canvas.releasePointerCapture(drag.id);
    drag = null;
    canvas.classList.remove('is-dragging');
  }
  function clearInput() {
    held.clear();
    resetPad();
    stopDrag();
    for (const id of presses.keys()) releaseButton(id);
    velocity.setAll(0);
    speed = 0;
    targetYaw = yaw;
    targetPitch = pitch;
  }
  function setEnabled(value) {
    if (enabled === !!value) return;
    enabled = !!value;
    clearInput();
    if (!enabled && doc.pointerLockElement === canvas) doc.exitPointerLock();
    if (enabled && !flight) sync();
  }

  // A sandboxed embed may not grant pointer lock. The same controls always
  // work with ordinary dragging, and lock is requested only on an explicit L.
  function toggleLock() {
    if (doc.pointerLockElement === canvas) { doc.exitPointerLock(); return; }
    if (!enabled || !canvas.requestPointerLock) return;
    try {
      canvas.requestPointerLock()?.catch(() => canvas.focus({preventScroll: true}));
    } catch (error) {
      if (error.name !== 'SecurityError' && error.name !== 'NotAllowedError') throw error;
      canvas.focus({preventScroll: true});
    }
  }
  function look(dx, dy, isTouch) {
    const gain = (isTouch ? 2.5 : 2.15) / max(320, min(1050, canvas.clientHeight));
    targetYaw -= dx * gain;
    targetPitch = clamp(targetPitch - dy * gain, -TILT, TILT);
  }
  const oldTouchAction = canvas.style.touchAction;
  const oldTabindex = canvas.getAttribute('tabindex');
  canvas.style.touchAction = 'none';
  if (oldTabindex == null) canvas.tabIndex = 0;
  listen(canvas, 'pointerdown', e => {
    if (!enabled || e.button !== 0 || drag || doc.pointerLockElement === canvas) return;
    suppressClick = false;
    canvas.focus({preventScroll: true});
    canvas.setPointerCapture(e.pointerId);
    drag = {id:e.pointerId, x:e.clientX, y:e.clientY, active:false};
  });
  listen(canvas, 'pointermove', e => {
    if (!enabled || drag?.id !== e.pointerId) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.active) {
      if (dx*dx + dy*dy <= 16) return;
      drag.active = suppressClick = true;
      canvas.classList.add('is-dragging');
      manual();
    }
    drag.x = e.clientX;
    drag.y = e.clientY;
    look(dx, dy, e.pointerType === 'touch');
  });
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    listen(canvas, name, e => { if (e.pointerId === drag?.id) stopDrag(); });
  }
  listen(canvas, 'click', e => {
    if (!suppressClick || !e.detail) return;
    suppressClick = false;
    e.stopImmediatePropagation();
  }, true);
  listen(doc, 'pointerlockchange', () => {
    stopDrag();
    if (doc.pointerLockElement === canvas) {
      if (!enabled) { doc.exitPointerLock(); return; }
      suppressClick = false;
      manual();
    }
  });
  listen(doc, 'mousemove', e => {
    if (enabled && doc.pointerLockElement === canvas && (e.movementX || e.movementY)) {
      manual();
      look(e.movementX, e.movementY, false);
    }
  });

  // Independent pointer IDs allow simultaneous swimming, looking and rising.
  if (pad) {
    function steer(e) {
      const r = pad.getBoundingClientRect();
      const radius = max(1, (min(r.width, r.height) - (thumb?.offsetWidth || 0)) * 0.5);
      input.set(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2);
      const span = input.length();
      if (span > radius) input.scaleInPlace(radius / span);
      if (thumb) thumb.style.transform = 'translate3d(' + input.x + 'px,' + input.y + 'px,0)';
      const s = input.length() / radius;
      if (s > 0) input.scaleInPlace(max(0, (s - 0.08) / 0.92) / (s * radius));
    }
    listen(pad, 'pointerdown', e => {
      if (!enabled || e.button !== 0 || padId != null) return;
      e.preventDefault();
      pad.setPointerCapture(e.pointerId);
      padId = e.pointerId;
      manual();
      steer(e);
    });
    listen(pad, 'pointermove', e => { if (e.pointerId === padId) steer(e); });
    for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      listen(pad, name, e => { if (e.pointerId === padId) resetPad(); });
    }
  }
  for (const button of buttons) {
    function press(id) {
      presses.set(id, button);
      button.setAttribute('aria-pressed', 'true');
      manual();
    }
    listen(button, 'pointerdown', e => {
      if (!enabled || e.button !== 0) return;
      e.preventDefault();
      button.setPointerCapture(e.pointerId);
      press(e.pointerId);
    });
    for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      listen(button, name, e => releaseButton(e.pointerId));
    }
    listen(button, 'keydown', e => {
      if (!enabled || !['Space', 'Enter'].includes(e.code)) return;
      e.preventDefault();
      if (!e.repeat) press(e.code);
    });
    listen(button, 'blur', () => { releaseButton('Space'); releaseButton('Enter'); });
  }
  listen(win, 'keydown', e => {
    if (!enabled || e.defaultPrevented || e.isComposing || e.altKey || e.metaKey) return;
    // Never steal native control activation, text editing, tabbing or shortcuts.
    const inWorld = e.target === canvas || e.target === doc.body || e.target === doc.documentElement;
    const onHud = e.target?.matches?.('button[data-action]') && !e.target.closest('dialog');
    if (!inWorld && !(onHud && MOVE_KEYS.has(e.code) && e.code !== 'Space')) return;
    if (e.ctrlKey && e.code !== 'ControlLeft' && e.code !== 'ControlRight') return;
    if (e.code === 'KeyL') { if (!e.repeat) toggleLock(); return; }
    if (e.code === 'Escape') { clearInput(); return; }
    if (!MOVE_KEYS.has(e.code)) return;
    if (!e.code.startsWith('Control') && !e.code.startsWith('Shift')) e.preventDefault();
    if (e.repeat || held.has(e.code)) return;
    held.add(e.code);
    if (!e.code.startsWith('Shift') && e.code !== 'KeyZ') manual();
  });
  listen(win, 'keyup', e => { held.delete(e.code); releaseButton(e.code); });
  listen(win, 'blur', clearInput);
  listen(doc, 'focusin', e => {
    if (e.target !== canvas && e.target !== doc.body) held.clear();
  });
  listen(doc, 'visibilitychange', () => { if (doc.hidden) clearInput(); });

  function heldAction(action) {
    for (const button of presses.values()) if (button.dataset.swim === action) return true;
    return false;
  }
  function key(a, b) { return Number(held.has(a) || held.has(b)); }
  function update(t, dt) {
    if (!enabled || !Number.isFinite(dt) || dt <= 0) return;
    dt = min(dt, 0.15);
    previous.copyFrom(p);
    if (flight) glide(dt);
    else {
      targetYaw += (key('KeyU') - key('KeyO')) * dt * 1.6;
      targetPitch = clamp(targetPitch + (key('KeyI') - key('KeyK')) * dt * 1.25, -TILT, TILT);
      const turn = 1 - Math.exp(-21 * dt);
      yaw = lerp(yaw, targetYaw, turn);
      pitch = lerp(pitch, targetPitch, turn);
      const right = key('KeyD', 'ArrowRight') - key('KeyA', 'ArrowLeft') + input.x;
      const forward = key('KeyW', 'ArrowUp') - key('KeyS', 'ArrowDown') - input.y;
      const rise = Number(held.has('Space') || heldAction('up')) -
        Number(held.has('KeyC') || key('ControlLeft', 'ControlRight') || heldAction('down'));
      const boost = key('ShiftLeft', 'ShiftRight') || heldAction('boost');
      const cruiseSpeed = held.has('KeyZ') ? 1.65 : boost ? 19 : 7.2;
      const f = forward * cos(pitch);
      desired.set(right * cos(yaw) - f * sin(yaw), forward * sin(pitch) + rise,
        -right * sin(yaw) - f * cos(yaw));
      desired.scaleInPlace(cruiseSpeed / max(1, desired.length()));
      Vector3.LerpToRef(velocity, desired, 1 - Math.exp(-7.7 * dt), velocity);
      if (velocity.lengthSquared() > 0.0001) swim(dt);
      else velocity.setAll(0);
    }
    applyPose();
    speed = Vector3.Distance(previous, p) / dt;
  }
  function getState() {
    return {
      enabled, moving: !!flight || speed > 0.02, flying: !!flight,
      dragging: !!drag?.active, locked: doc.pointerLockElement === canvas,
      position: p.clone(), depth: max(0, -p.y), speed, yaw, pitch,
      heading: ((-(yaw * 180 / Math.PI) % 360) + 360) % 360
    };
  }
  function dispose() {
    setEnabled(false);
    for (const remove of listeners) remove();
    canvas.style.touchAction = oldTouchAction;
    if (oldTabindex == null) canvas.removeAttribute('tabindex');
  }
  function reset(options) { goTo(HOME, REEF, options); }
  reset({instant: true});
  return {update, goTo, setEnabled, reset, getState, sync, toggleLock, dispose,
    get isFlying() { return !!flight; }, get swimSpeed() { return speed; }};
}
