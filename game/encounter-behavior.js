// Diver-driven behaviour runs on simulation time, not wall time. An approach
// is measured motion in free swim: a chart glide, a camera orbit, or leaving
// the torch on while holding a composition is never a threat.
import {smoothEcho, echoClarity} from './outer-echo.js';

export function createEncounterBehavior() {
  const view = {state:'calm', bank:0, retreat:0};
  let trust, seen, hold, wash, bank, escape, sampleIn, sample, wasRushing;
  function reset() {
    trust = seen = hold = wash = bank = sampleIn = sample = 0;
    escape = -1;
    wasRushing = false;
    view.state = 'calm';
    view.bank = view.retreat = 0;
  }
  reset();

  function update(site, dt, p, input, seesBody) {
    if (!dt) return view;
    const ray = site.id === 'vault-ray';
    const speed = input?.speed;
    const swimming = input?.freeSwim && input.swimming && Number.isFinite(speed) && speed > .05;
    const rush = swimming && input.flashlight && speed > 10;
    // A boosted swim decelerates through the quiet speed range. Ignore
    // that short wake rather than rewarding a charge followed by coasting.
    wash = swimming && speed > 7.4 ? .85 : Math.max(0,wash-dt);
    const gentle = ray && swimming && !input.flashlight && !wash;
    // Test real moving skin under the lamp, not the origin of a 200 m
    // animal. A clear valley also extends the range in the water shader.
    // One ray per sample, alternating the centre and the inner penumbra
    // on misses. The centre is always tested first when the lamp comes on.
    if (rush !== wasRushing) sample = sampleIn = 0;
    wasRushing = rush;
    sampleIn -= dt;
    if (escape < 0 && (rush || gentle) && sampleIn <= 0) {
      const range = rush ? 65 + 22*echoClarity(p.x,p.y,p.z) : 82;
      const visible = seesBody(sample, range);
      sample = visible ? 0 : (sample+1)%5;
      sampleIn = visible ? .24 : .095;
      if (visible && rush) {
        escape = 0;
        seen = hold = trust = 0;
      } else if (visible) {
        // Analogue/touch drift and a quiet keyboard approach both count.
        seen = .32;
      } else seen = 0;
    }
    if (escape >= 0) {
      // The ray breaks away into deep water. The other giants recoil for
      // a shorter interval. Finish a full recovery before another startle.
      const out = ray ? 10.2 : 3.8, wait = ray ? 4.8 : 2.8, back = ray ? 13.5 : 5.8;
      escape += dt;
      view.retreat = smoothEcho(0, out, escape) * (1-smoothEcho(out+wait,out+wait+back,escape));
      view.state = escape < out+wait ? 'startled' : 'recovering';
      if (escape >= out+wait+back) {
        escape = -1;
        view.state = 'calm';
        sampleIn = sample = 0;
      }
    } else if (ray) {
      // Keep a distinct, generous shutter window after the swimmer stops.
      // A new approach during the window extends it without snapping back.
      const slow = input?.quiet || speed <= 2.35;
      trust = gentle && seen > 0 ? Math.min(1,trust+dt*(slow?2.5:.82)) : Math.max(0,trust-1.8*dt);
      if (trust >= 1) hold = 12;
      seen = Math.max(0, seen-dt);
      hold = Math.max(0, hold-dt);
    }
    const show = hold > 0;
    bank = Math.max(0, Math.min(1, bank + (show ? dt/3.2 : -dt/(escape<0?4.2:2.7))));
    view.bank = smoothEcho(0,1,bank);
    if (escape < 0) view.state = show ? 'exposed' : bank > 0 ? 'recovering' : 'calm';
    return view;
  }
  return {view, reset, update};
}
