// Observed patterns are separate from both the 53-species journal and the
// best-shot album. A forecast is a plan, never evidence of an encounter.
import {DIVE_CONDITIONS} from './dive-conditions.js';

const key = 'pelagic.dive-notebook.v1';
const limit = 80;
const validCondition = id => typeof id === 'string' && Object.hasOwn(DIVE_CONDITIONS,id);
const validId = id => typeof id === 'string' && /^[a-z0-9][a-z0-9._:-]{0,71}$/i.test(id);
const label = (s,n) => typeof s === 'string' && s.length <= n && !/[<>\u0000-\u001f]/.test(s) ? s.trim() : '';
function localStorageOrNull() {
  try { return globalThis.localStorage || null; } catch { return null; }
}
function compare(entry) {
  if (entry.notes.length < 2) return '';
  const seen = new Set(entry.notes.map(n=>n.condition));
  const dark=seen.has('blackwater'), drift=seen.has('current');
  if (entry.id.startsWith('trail-')) {
    const turn=entry.id==='trail-northeast' ? 'After the third shoal, ' : 'From the first shoal, ';
    if (dark && drift) return turn+'scan right in Drift Current and left in Blackwater.';
    return turn+'follow the straight Clear Water bearing, then scan '+(dark ? 'left in Blackwater.' : 'right in Drift Current.');
  }
  if (entry.id==='scallop') return drift
    ? 'For a shot above the kelp, aim higher in Drift Current than in '+(dark?'Blackwater.':'Clear Water.')
    : 'Keep the sand in frame in Blackwater. The next hop takes longer than in Clear Water.';
  if (entry.id==='cleaner') return seen.has('clear')
    ? 'In Clear Water the visitor stays for a longer clean. Try framing both animals over the crate.'
    : 'Leave space for the approach in Blackwater. In Drift Current, shoot as soon as the fish arrives.';
  if (entry.id==='crab') return dark
    ? 'In Blackwater, leave room in front of the hollow for the crab to spread its claws.'
    : 'Frame the hollow in Clear Water. Leave room to one side in Drift Current.';
  if (entry.comparison) return entry.comparison;
  const [a,b] = entry.notes;
  return DIVE_CONDITIONS[a.condition].name + ': ' + a.note + ' ' +
         DIVE_CONDITIONS[b.condition].name + ': ' + b.note;
}

export function createDiveNotebook(storage = localStorageOrNull()) {
  const entries = new Map();
  let condition='clear', persistent=Boolean(storage);
  function read(restoreCondition=false) {
    if (!storage) return;
    let raw;
    try { raw=storage.getItem(key); } catch { persistent=false; return; }
    if (typeof raw !== 'string' || !raw || raw.length > 256*1024) return;
    let data;
    try { data=JSON.parse(raw); } catch { return; }
    if (restoreCondition && validCondition(data?.condition)) condition=data.condition;
    if (!Array.isArray(data?.entries)) return;
    for (const value of data.entries.slice(0,limit)) {
      const name=label(value?.name,100);
      if (!validId(value?.id) || !name || !Array.isArray(value.notes)) continue;
      const entry=entries.get(value.id) || {id:value.id,name,notes:[],comparison:''};
      for (const n of value.notes.slice(0,3)) {
        const note=label(n?.note,320);
        if (!note || !validCondition(n.condition) || entry.notes.some(x=>x.condition===n.condition)) continue;
        entry.notes.push({condition:n.condition,note});
      }
      if (!entry.notes.length) continue;
      if (entry.notes.length>1 && !entry.comparison) entry.comparison=label(value.comparison,500);
      if (entries.size<limit || entries.has(entry.id)) entries.set(entry.id,entry);
    }
  }
  function save() {
    if (!storage) return;
    try {
      storage.setItem(key, JSON.stringify({condition,entries:[...entries.values()]}));
      persistent=true;
    } catch { persistent=false; }
  }
  read(true);
  return {
    snapshot() {
      return {condition,persistent,entries:[...entries.values()].reverse().map(e=>({
        id:e.id,name:e.name,notes:e.notes.map(n=>({...n})),comparison:compare(e)
      }))};
    },
    setCondition(id) {
      if (!validCondition(id) || id===condition) return false;
      read(); // Merge other tabs' observations without changing this dive.
      condition=id; save(); return true;
    },
    has(id) { return !!entries.get(id)?.notes.some(n=>n.condition===condition); },
    observe(sighting) {
      const name=label(sighting?.name,100), note=label(sighting?.note,320);
      if (!name || !note || !validId(sighting?.id) || sighting.condition!==condition) return false;
      const id=sighting.id;
      if (entries.get(id)?.notes.some(n=>n.condition===condition)) return false;
      read();
      const entry=entries.get(id) || {id,name,notes:[],comparison:''};
      if (entry.notes.some(n=>n.condition===condition)) return false;
      entry.notes.push({condition,note});
      if (entry.notes.length>1) entry.comparison=label(sighting.comparison,500) || entry.comparison;
      entries.delete(id);
      if (entries.size>=limit) entries.delete(entries.keys().next().value);
      entries.set(id,entry);
      save();
      return true;
    }
  };
}
