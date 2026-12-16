// The same water mass drives the forecast, water, wildlife and chart. No
// real-world clock: divers may revisit a condition or change it at any time.
export const DIVE_CONDITIONS = Object.freeze({
  clear: Object.freeze({
    id:'clear', name:'Clear Water',
    forecast:'Calm water and long sightlines. Shoals follow a direct line to the rim.',
    clue:'Look beyond the last shoal for a giant in profile.',
    fog:1, light:1, flow:1, glow:1
  }),
  current: Object.freeze({
    id:'current', name:'Drift Current',
    forecast:'Strong flow carries the feeding line into side channels on the right.',
    clue:'After the third shoal on Amber Current, scan right for the next group.',
    fog:1.09, light:.91, flow:2.25, glow:1.08
  }),
  blackwater: Object.freeze({
    id:'blackwater', name:'Blackwater',
    forecast:'Short sightlines. Luminous shoals drift left of their usual paths.',
    clue:'Follow Amber Current with the lamp off. The squid flash twice together.',
    fog:1.29, light:.45, flow:.68, glow:1.45
  })
});

export function getDiveCondition(id='clear') {
  return typeof id === 'string' && Object.hasOwn(DIVE_CONDITIONS,id)
    ? DIVE_CONDITIONS[id] : DIVE_CONDITIONS.clear;
}

// Pick without replacement, including when a saved condition is unrecognised.
export function nextSurprise(currentId,random=Math.random) {
  const current=getDiveCondition(currentId).id;
  const alternatives=Object.keys(DIVE_CONDITIONS).filter(id=>id!==current);
  return alternatives[random() < .5 ? 0 : 1];
}
