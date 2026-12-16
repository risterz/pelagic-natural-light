// Nine channels lead to animals in fixed parts of the outer ocean.
// Position, scale and movement are in world metres; a swimmer encounters
// the same creature and physical landmarks as a diver arriving by chart.
import {DIVE_CIRCLE} from './dive-bounds.js';
import {createKraken} from './kraken.js';
import {createFalseReef} from './false-reef.js';
import {createGlassjaw} from './glassjaw.js';
import {createShelfMotion, reactToDiver} from './leviathan-routes.js';
import {createEncounterBehavior} from './encounter-behavior.js';
import {createVaultRay, createBellwraith} from './leviathans-ray-bell.js';
import {createBoneLantern, createRiftback} from './leviathans-lantern-rift.js';
import {createMirrorcoil, createCrownHydra} from './leviathans-coil-crown.js';
import {ECHO_CHANNELS, SHELF_CHANNELS, smoothEcho, echoClarity} from './outer-echo.js';
import {APPROACH as reefShot, createMotion as reefMotion} from './giant-reef.js';
import {APPROACH as jawShot, createMotion as jawMotion} from './giant-glassjaw.js';

const {x: cx, z: cz, radius} = DIVE_CIRCLE;
const SCALE = 6.05, REACH = radius + 51;
const clamp = (a, b, v) => Math.max(a, Math.min(b, v));
const shortest = a => Math.atan2(Math.sin(a), Math.cos(a));
const factories = {
  kraken: [createKraken, krakenMotion],
  'false-reef': [createFalseReef, reefMotion],
  glassjaw: [createGlassjaw, jawMotion],
  'vault-ray': [createVaultRay, createShelfMotion],
  'bone-lantern': [createBoneLantern, createShelfMotion],
  bellwraith: [createBellwraith, createShelfMotion],
  riftback: [createRiftback, createShelfMotion],
  mirrorcoil: [createMirrorcoil, createShelfMotion],
  'crown-hydra': [createCrownHydra, createShelfMotion]
};
const messages = {
  'kraken':'Unidentified echo · beyond the survey boundary',
  'false-reef':'Hollow echo · the reef is breathing',
  'glassjaw':'Pale echo · a long shadow turns toward you',
  'vault-ray':'Vault Ray · the wings blot out the light',
  'bone-lantern':'Bone Lantern · the light hangs over its jaws',
  'crown-hydra':'Crown Hydra · the heads turn in sequence',
  'bellwraith':'Bellwraith · a pulse runs through the veil',
  'riftback':'Riftback · a living ridge passes overhead',
  'mirrorcoil':'Mirrorcoil · a loop closes in the dark'
};
// Field records are made only after an actual sighting. The first line
// describes a measured pose; the second helps frame the next encounter.
const fieldMarks = {
  kraken:['Kraken','Frame the mantle above the basalt shoulders.',
    'Look to the right of the northern sill for the lower pass.',
    'Look left and up for the outline of the mantle.'],
  'false-reef':['False Reef','Watch the central pair of eyes first.',
    'Watch one bank of gills unfurl ahead of the other.',
    'Watch the outer eyes before the central lids lift.'],
  glassjaw:['Glassjaw','The head rides higher than in Drift Current. Watch the escorts split before it turns.',
    'The head crosses lower in Drift Current. Look down between the spires.',
    'The skull rides higher in Blackwater. Look up from the channel.'],
  'vault-ray':['Vault Ray','In clear water, drift slowly with the lamp off to bring the gills into view.',
    'The ray crosses low on the right. Drift alongside without the lamp.',
    'Hold still beneath the ray. It banks on its own in Blackwater.'],
  'bone-lantern':['Bone Lantern','Hold the lure in the frame and wait for the jaw.',
    'Look low and left for the first glint of the lure.',
    'Start on the right of the sill, a little above the usual lane.'],
  'crown-hydra':['Crown Hydra','Frame the full fan of eyes with the wide lens.',
    'The heads rise from the right. Let the crown settle before shooting.',
    'Look to the left as the crown tilts into the light.'],
  bellwraith:['Bellwraith','Watch the lower veil lag behind the bell.',
    'The bell sweeps high on the left. Leave room for the veil.',
    'Look low on the right for a pulse through the veil.'],
  riftback:['Riftback','Leave space ahead of the long snout.',
    'Follow the lower pass, then wait for the back to turn in profile.',
    'Look left of the ridge for a higher crossing.'],
  mirrorcoil:['Mirrorcoil','Frame the eye inside the curve of the shell.',
    'Wait below the right side of the arch for the eye to turn.',
    'Look up to the left as the shell rolls into view.']
};
function approach(key, {eyeDepth, aimDepth, aimRadius, eyeRadius=radius-1, aimSide=0}) {
  const c = ECHO_CHANNELS.find(c => c.key === key);
  const at = (r, d, side=0) => Object.freeze([cx + c.x*r - c.z*side, -d, cz + c.z*r + c.x*side]);
  return Object.freeze({eye:at(eyeRadius,eyeDepth), focus:at(aimRadius,aimDepth,aimSide)});
}
export const BOUNDARY_APPROACHES = Object.freeze({
  north: approach('north', {eyeDepth:71, aimDepth:48, aimRadius:REACH}),
  northwest: approach('northwest', reefShot),
  northeast: approach('northeast', jawShot),
  ...Object.fromEntries(SHELF_CHANNELS.map(c => [c.key, approach(c.key, c)]))
});

// Acceleration-limited steering, so a wall slide or glance back from the
// diver can't swing a hundred metres of animal around in one frame.
function steer(s, target, dt, k, maxSpeed, maxAccel) {
  const demand = clamp(-maxSpeed, maxSpeed, k*(target-s.p));
  s.v += clamp(-maxAccel*dt, maxAccel*dt, demand-s.v);
  s.p += s.v*dt;
}

export function buildKrakenEncounter(B, scene, heightAt) {
  // Keep dormant rigs out of both renderers. Swapping channels reuses
  // their existing geometry and preserves the active quality preference.
  const residents = new Map();
  let model = null, low = false, site = null;
  let move, wake = 0, scatter = 0, nightBank = 0;
  const tide = {id:'clear', current:0, blackwater:0, age:0, adapting:false};
  const logSamples=[0,1,-1];
  const inverse = new B.Matrix(), sight = new B.Vector3();
  function corridor(p) {
    if (!p || p.y >= -14) return null;
    const dx = p.x-cx, dz = p.z-cz;
    if (dx*dx + dz*dz < 545**2) return null;
    for (const c of ECHO_CHANNELS) {
      if (p.y >= -(c.gate ?? 22) || (!c.gate && dz > -296)) continue;
      const d = c === site ? 1 : 0;
      if (dx*c.x + dz*c.z < 555 - 10*d) continue;
      const extent = c.id==='glassjaw' ? 158 : 117;
      if (Math.abs(-dx*c.z + dz*c.x) < extent + 15*d) return c;
    }
    return null;
  }

  const reaction = createEncounterBehavior();
  let behavior = reaction.view;
  // A centre sample and four samples 12° off axis, safely inside the
  // torch's 22° cone. They don't depend on the viewport or photo zoom.
  const beam = [[0,0],[.213,0],[-.213,0],[0,.213],[0,-.213]];
  function seesBody(observer, input, sample, length) {
    if (!observer?.getDirection) return false;
    const [x,y] = beam[sample];
    const to = cast(observer, x, y, length);
    return unobstructed(observer.position,to,input.clearSight);
  }
  function unobstructed(p,to,clearSight) {
    if (!to) return false;
    if (clearSight) return clearSight(p,to);
    // A standalone encounter may only have access to the height field.
    if (heightAt) {
      const d = B.Vector3.Distance(p,to);
      for (let t=1; t<d-.2; t+=1) {
        const f=t/d;
        if (p.y+(to.y-p.y)*f < heightAt(p.x+(to.x-p.x)*f,p.z+(to.z-p.z)*f)) return false;
      }
    }
    return true;
  }
  function cast(camera, x, y, length) {
    if (!site || !model.root.isEnabled()) return null;
    if (camera.position.y > -(site.gate ? site.gate+2 : 35)) return null;
    const dir = new B.Vector3(x, y, -1).normalize();
    // Don't let a triangle on the hidden far side of a folded arm
    // determine occlusion; test against the closest visible surface.
    const ray = new B.Ray(camera.position, camera.getDirection(dir), length);
    let nearest = null;
    for (const mesh of model.root.getChildMeshes()) {
      if (!mesh.isEnabled() || !mesh.isVisible || mesh.visibility <= 0) continue;
      mesh.computeWorldMatrix(true);
      const hit = ray.intersectsMesh(mesh, false);
      if (hit.hit && hit.distance<=length && (!nearest || hit.distance < nearest.distance)) nearest = hit;
    }
    return nearest?.pickedPoint ?? null;
  }

  // Query at field-log cadence, not once per draw. Never unlock a note
  // merely for choosing a route, flying through a valley or turning away.
  function giantObservation(camera, clearSight) {
    if (!site || !camera?.getDirection || !model.root.isEnabled() ||
        behavior.retreat>.04 || tide.age<3.4) return null;
    const {id}=site, {x,y,z}=camera.position;
    if (echoClarity(x,y,z)<.30 || (id==='false-reef' && wake<.61) ||
        (id==='vault-ray' && tide.id==='blackwater' && behavior.bank<.58)) return null;
    // Limit samples to visible flesh inside the central part of this
    // viewport. At 1.33 optical depths less than 18% of contrast survives.
    const range=Math.min(107,1.33/(scene.fogDensity || .012));
    const h=Math.tan(camera.fov/2);
    if (!(h>0)) return null;
    camera.getViewMatrix?.(true);
    let hit;
    for (const sign of logSamples) {
      const to=cast(camera,0,.33*h*sign,range);
      if (unobstructed(camera.position,to,clearSight)) { hit=to; break; }
    }
    if (!hit) return null;
    const record=fieldMarks[id];
    const condition=tide.id;
    const depth=Math.round(-model.root.position.y);
    const note=id==='false-reef' ? (condition==='current'?'The gill fans opened unevenly in the flow.':
      condition==='blackwater'?'The outer eyes opened first in the dark.':'The middle eyes opened as the shell lifted.') :
      id==='glassjaw' ? 'The skull crossed at '+depth+' m.' :
      id==='vault-ray' && behavior.bank>.58 ? 'It rolled to show its gills at '+depth+' m.' :
      'The body passed at '+depth+' m.';
    return {id,name:record[0],condition,note,comparison:record[condition==='current'?2:condition==='blackwater'?3:1]};
  }

  function update(t, dt, camera, context) {
    const p = camera?.position;
    const next = corridor(p);
    const entering = site !== next;
    if (entering) {
      reaction.reset();
      behavior=reaction.view;
      nightBank=scatter=0;
      model?.root.setEnabled(false);
      site = next;
      wake = 0;
      if (site) {
        if (!residents.has(site.id)) {
          const [build, motion] = factories[site.id];
          const rig = build(B, scene, {low});
          const swim = motion({site, circle:DIVE_CIRCLE, heightAt, root:rig.root});
          residents.set(site.id, {rig, swim});
        }
        ({rig:model, swim:move} = residents.get(site.id));
        model.setQuality(low ? 'lite' : 'high');
        model.root.setEnabled(true);
      }
    }
    if (!site) return;
    dt = clamp(0, .15, dt);
    const {root} = model;
    // A forecast can change under the diver without a jump in the
    // animated surface. Blend into the new lane on the simulation clock.
    const id=context?.condition;
    const selected=id==='current'||id==='blackwater'?id:'clear';
    if(entering || tide.id!==selected) {
      tide.age=0;
      tide.adapting=!entering;
    }
    tide.id=selected;
    tide.age+=dt;
    const weight=entering?1:1-Math.exp(-1.3*dt);
    tide.current+=((selected==='current'?1:0)-tide.current)*weight;
    tide.blackwater+=((selected==='blackwater'?1:0)-tide.blackwater)*weight;
    // Probe the last fully posed surface before overwriting that pose.
    behavior = entering ? reaction.view : reaction.update(site,dt,p,context,
      (sample,length) => seesBody(camera, context, sample, length));
    const base = move(p,t,dt,entering,tide);
    if (site.id==='vault-ray' && (tide.blackwater || nightBank)) {
      // A ray feeding in the dark slowly rolls its white belly into the
      // last light. A quiet swim can extend the same pose. A lit rush
      // must still interrupt it and send the animal out into the haze.
      const startled=behavior.state==='startled'||behavior.retreat>.04;
      const show=startled?0:tide.blackwater*(.8+.2*smoothEcho(0,.85,base.wake))*
        (.78+.18*Math.cos(.26*(tide.age-6)));
      // Already partway through a turn when its pale underside first
      // comes through the murk. In-place changes always ease into it.
      nightBank=entering ? show : nightBank+clamp(-dt/2.7,dt/3.2,show-nightBank);
      if (nightBank>behavior.bank) {
        behavior={...behavior,bank:nightBank};
        if (!startled && nightBank>=.55) behavior.state='exposed';
      }
    }
    const state = reactToDiver(site,DIVE_CIRCLE,root,base,behavior);
    scatter = state?.scatter ?? 0;
    wake = state?.wake ?? 0;
    // A glance away does not move the diver. Express the actual observer
    // position in local space so the eyes can lead the heavier body.
    root.computeWorldMatrix(true).invertToRef(inverse);
    B.Vector3.TransformCoordinatesToRef(p, inverse, sight);
    const distance = sight.length();
    if (distance > .01) sight.scaleInPlace(1/distance);
    model.update(t, sight, distance, state);
  }

  return {
    update, giantObservation,
    get id() { return site?.id ?? null; },
    get currentId() { return site?.id ?? null; },
    get behavior() { return behavior; },
    get scatter() { return scatter; },
    get wake() { return wake; },
    get scanMessage() { return messages[site?.id]; },
    get root() { return model?.root ?? null; },
    setQuality(mode) {
      low = mode === 'lite';
      if (site) model.setQuality(mode);
    },
    // Scans continue to hit only physical skin within the survey range.
    hit(camera, x, y) {
      if (!site) return null;
      const h = Math.tan(camera.fov / 2);
      return cast(camera, x*h*camera.aspect, y*h, 138);
    },
    dispose() {
      for (const {rig} of residents.values()) rig.dispose();
      residents.clear();
      reaction.reset();
      site = model = move = null;
    }
  };
}


// The mantle banks through a deep scour beyond the northern sill. The
// camera and the creature never share a transform: the animal anticipates
// the diver's position, then takes several seconds to close the distance.
function krakenMotion({site, root}) {
  const lane = {p:0,v:0}, range = {p:REACH,v:0}, depth = {p:-site.depth,v:0};
  let yaw, pitch, roll;
  root.scaling.setAll(SCALE);
  return function pursue(p, t, dt, entering, tide) {
    const dx = p.x-cx, dz = p.z-cz;
    const near = smoothEcho(555, 642, dx*site.x + dz*site.z);
    const u = .21*t;
    const side = -dx*site.z + dz*site.x;
    const drift = tide.current - tide.blackwater;
    const seek = clamp(-83, 83, .94*side + 1.3*Math.sin(u) + 12*(1-near) + 12*drift);
    const reach = REACH + 15*(1-near) + 1.4*Math.sin(.48*u);
    const vertical = -site.depth + clamp(-5, 5, .36*(p.y+71)) + 1.0*Math.sin(.73*u) - 4.2*drift;
    const cant = .27*(1-near) + .052 + .066*Math.sin(.87*u);
    if (entering) {
      lane.p = seek; lane.v = 0;
      range.p = reach; range.v = 0;
      depth.p = vertical; depth.v = 0;
      yaw = -site.angle - lane.p/REACH + cant;
      pitch = roll = 0;
    }
    if (dt) {
      steer(lane, seek, dt, 1.27, 9.4, 5.2);
      steer(range, reach, dt, 1.36, 7.8, 5.1);
      steer(depth, vertical, dt, 1.45, 4.2, 4.8);
    }
    const a = site.angle + lane.p/REACH;
    const x = cx + Math.sin(a)*range.p, z = cz - Math.cos(a)*range.p;
    const length = Math.hypot(x-p.x, z-p.z);
    const aimYaw = Math.atan2(p.x-x, p.z-z);
    const aimPitch = clamp(-.07,.245,-.63*Math.atan2(p.y-depth.p, length));
    const newRoll = clamp(-.044,.044,-.0048*lane.v + .023*Math.sin(.83*u));
    // At full reach the arms curve out to sea. Reserve wider turns for
    // open water, where the outer tips have room to trail behind the head.
    const limit = .144 + .013*clamp(0,17,range.p-REACH);
    const desiredYaw = -a + clamp(-limit,limit,shortest(aimYaw + cant + a));
    if (dt) {
      yaw += clamp(-.37,.37,shortest(desiredYaw-yaw)*1.55)*dt;
      pitch += (aimPitch-pitch)*(1-Math.exp(-1.8*dt));
      roll += (newRoll-roll)*(1-Math.exp(-2.3*dt));
    }
    root.position.set(x, depth.p, z);
    root.rotation.set(pitch, yaw, roll);
  };
}
