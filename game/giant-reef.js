// A fixed animal straddling the high point of the northwest basalt saddle.
// Its front claws stay outside r674; the last ridge between it and a diver
// remains visible beneath its mouth. No scale change during the approach.
import {smoothEcho} from './outer-echo.js';

const SIZE = 2.7;
const ROOT_DEPTH = 86.5;
const STANDOFF = 69;
export const APPROACH = Object.freeze({eyeDepth:80, aimDepth:52, aimRadius:710});

export function createMotion({site, circle, heightAt, root}) {
  const r = circle.radius + STANDOFF;
  const x = circle.x + r*site.x, z = circle.z + r*site.z;
  root.position.set(x, -ROOT_DEPTH, z);
  root.rotation.set(0, -site.angle, 0);
  root.scaling.setAll(SIZE);

  // In this yaw, local +X is the tangent and local +Z faces the circle.
  // Both the sample coordinates and the returned elevation must be scaled.
  // Keep the callback stable so each detail level can reuse its foot survey.
  const state = {
    wake:0,
    groundAt(u, v) {
      if (!heightAt) return 0;
      const wx = x + SIZE*(-site.z*u - site.x*v);
      const wz = z + SIZE*( site.x*u - site.z*v);
      return (heightAt(wx,wz) + ROOT_DEPTH)/SIZE;
    }
  };
  // Proximity is measured from the inhalant opening, not the centre of
  // the enormous carapace. The diver has to swim close and stay deep.
  const inletX = x - 11.8*SIZE*site.x, inletZ = z - 11.8*SIZE*site.z;
  const inletY = -ROOT_DEPTH + 11*SIZE;
  return function update(p, t, dt, entering, tide) {
    if (entering) state.wake = 0;
    const distance = Math.hypot(inletX-p.x, inletY-p.y, inletZ-p.z);
    const target = (1-smoothEcho(53, 74, distance))*smoothEcho(29, 54, -p.y);
    // The creature is anchored. In a cross-current its gill hoods
    // unfold on the sheltered side first. A dark-water animal holds its
    // ground longer and peers through the small outer eyes before rising.
    state.tide=tide;
    const rise=4.6+1.3*(tide?.current??0)+2.2*(tide?.blackwater??0);
    state.wake += Math.min(dt/rise, Math.max(-dt/7.5, target-state.wake));
    return state;
  };
}
