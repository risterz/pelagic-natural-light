import {DIVE_CIRCLE} from './dive-bounds.js';

const {x: cx, z: cz} = DIVE_CIRCLE;
// Each shoal has its own sill height: a diver on the sand banks can't be
// expected to descend to the depth of the old northern rift. The optical
// gate is above the arrival depth on both the swim and the chart approach.
export const SHELF_CHANNELS = Object.freeze([
  {key:'west', id:'vault-ray', degrees:270, depth:36, gate:22,
    eyeDepth:40, aimDepth:36, aimRadius:688},
  {key:'southwest', id:'bone-lantern', degrees:230, depth:41, gate:19,
    eyeDepth:38, aimDepth:38, aimRadius:698},
  {key:'south', id:'crown-hydra', degrees:190, depth:43, gate:14,
    eyeDepth:31, aimDepth:43, aimRadius:709},
  {key:'southeast', id:'bellwraith', degrees:150, depth:41, gate:14,
    eyeDepth:27, aimDepth:41, aimRadius:705},
  {key:'eastsoutheast', id:'riftback', degrees:110, depth:34, gate:14,
    eyeDepth:25, aimDepth:32, aimRadius:700},
  {key:'eastnortheast', id:'mirrorcoil', degrees:75, depth:45, gate:22,
    eyeDepth:52, aimDepth:45, aimRadius:710}
].map(c => Object.freeze({...c, angle:c.degrees*Math.PI/180})));

export const ECHO_CHANNELS = Object.freeze([
  {key:'north', id:'kraken', angle: 0, depth: 51},
  {key:'northwest', id:'false-reef', angle: -Math.PI / 4, depth: 86.5},
  {key:'northeast', id:'glassjaw', angle: Math.PI / 4, depth: 47.5},
  ...SHELF_CHANNELS
].map(c => Object.freeze({...c, x: Math.sin(c.angle), z: -Math.cos(c.angle)})));
export const smoothEcho = (a, b, v) => {
  const u = Math.min(1, Math.max(0, (v-a)/(b-a)));
  return u*u*(3-2*u);
};

// Each outer valley opens onto clearer deep water. Blend it into the same
// optical field that lights the rock, drifting particles and animal rather
// than rendering an object that ignores the ocean's usual fog.
export function echoClarity(x, y, z, optics) {
  if (optics) optics.shelfWindow=0;
  const dx = x-cx, dz = z-cz;
  if (y >= -14 || dx*dx + dz*dz < 535*535) return 0;
  let clarity = 0;
  for (const c of ECHO_CHANNELS) {
    const along = dx*c.x + dz*c.z;
    const side = Math.abs(dx*(-c.z)+dz*c.x);
    if (along<=535 || side>=149 || (!c.gate && dz > -295)) continue;
    const depth = c.gate ? smoothEcho(c.gate,c.gate+7,-y) : smoothEcho(25,57,-y);
    const aperture=smoothEcho(535,606,along)*(1-smoothEcho(82,149,side))*depth;
    if (optics && c.gate) optics.shelfWindow=Math.max(optics.shelfWindow,aperture);
    clarity = Math.max(clarity, aperture);
  }
  return clarity;
}
