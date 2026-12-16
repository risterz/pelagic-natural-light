// Expedition photographs are scored at shutter time, against the same posed
// geometry, camera and terrain as the PNG. Nothing here adjusts the lens,
// flies the diver, advances animation, or changes the naturalist's journal.
import {echoClarity} from './outer-echo.js';
import {assessBehaviorPhoto, BEHAVIOR_MISSIONS} from './dive-wildlife.js';
export {BEHAVIOR_MISSIONS};

export const PHOTO_MISSIONS = Object.freeze([
  {
    id: 'crown-hydra', subject: 'Crown Hydra', title: 'Five gazes',
    route: 'south', sector: 'west',
    description: 'Fit all five heads in one portrait.',
    hint: 'Keep all ten eyes inside the frame. Try Wide lens on a narrow screen.'
  },
  {
    id: 'riftback', subject: 'Riftback', title: 'A living ridge',
    route: 'eastsoutheast', sector: 'east',
    description: 'Catch the snout, eye and raised back in profile.',
    hint: 'Wait for the flank to turn across the ridge. Leave space ahead of the snout.'
  },
  {
    id: 'vault-ray', subject: 'Vault Ray', title: 'Beneath the wings',
    route: 'west', sector: 'west',
    description: 'Photograph the pale underside as the ray banks.',
    hint: 'Lamp off. Drift sideways for 2 seconds without boosting, then stop and watch for the gills.'
  }
].map(Object.freeze));

const clamp = x => Math.max(0, Math.min(1, x));
// Keep the original giant catalogue stable for callers that iterate the rim.
const assignments = Object.freeze([...PHOTO_MISSIONS, ...BEHAVIOR_MISSIONS]);
const missionFor = id => assignments.find(m => m.id === id);

// Sample vertices on the moving surface instead of using the huge bounding
// volumes (most of a leviathan can be outside the picture). Eye indices are
// provided by each rig. Find the nearest vertex to other anatomical points
// in the posed local mesh: the two levels of detail use different topology.
function landmarks(B, camera, mesh, clearSight) {
  const V = B.Vector3, vertices = mesh.getVerticesData('position');
  const world = mesh.computeWorldMatrix(true);
  const localEye = V.TransformCoordinates(camera.position, world.clone().invert());
  const view = camera.getViewMatrix(true);
  const h = Math.tan(camera.fov / 2), w = h * camera.aspect;
  function vertex(i) {
    const p = V.TransformCoordinates(V.FromArray(vertices, 3 * i), world);
    const v = V.TransformCoordinates(p, view);
    const depth = -v.z, x = v.x / (depth * w), y = v.y / (depth * h);
    const inFrame = depth > camera.minZ && depth < camera.maxZ &&
      Math.abs(x) < .98 && Math.abs(y) < .98;
    const visible = inFrame && clearSight(camera.position, p);
    return {x, y, depth, inFrame, visible};
  }
  function surface(x, y, z) {
    let index = 0, nearest = Infinity;
    for (let j = 0; j < vertices.length; j += 3) {
      const d = (vertices[j] - x) ** 2 + (vertices[j+1] - y) ** 2 + (vertices[j+2] - z) ** 2;
      if (d < nearest) { nearest = d; index = j / 3; }
    }
    return vertex(index);
  }
  const eyes = mesh.metadata.eyes.map(e => vertex(e.pupil));
  return {eyes, localEye, surface, h, w};
}

export function assessPhoto({B, camera, encounter, clearSight, flashlight = false, speed = 0,
                             specimens, macroSight = clearSight}) {
  if (specimens) {
    const closeUp = assessBehaviorPhoto({B, camera, specimens, clearSight:macroSight, speed});
    if (closeUp) return closeUp;
  }
  const id = encounter?.id, mission = PHOTO_MISSIONS.find(m => m.id === id);
  if (!mission || !encounter.root?.isEnabled()) return null;
  const mesh = encounter.root.getChildMeshes().find(m =>
    m.isEnabled() && m.isVisible && m.visibility > 0 && m.metadata?.id === id && m.metadata.eyes?.length);
  if (!mesh) return null;

  const miss = hint => ({id, score: 0, passed: false, hint});
  const blocked = 'Rock in the way. Swim closer to the rim or rise a little.';
  const wide = 'Try Wide lens or centre the animal.';
  if (speed > 2.5) return miss('Slow down and steady the camera.');
  if (encounter.behavior?.retreat > .05) return miss('Let it return. Keep the lamp off and hold still.');

  // A loaded mesh still projects just above the optical sill, even when
  // the shelf is completely veiled in the water shader.
  const {x, y, z} = camera.position;
  if (echoClarity(x, y, z) < .22) return miss('Move closer and deeper, past the haze.');
  const {eyes, localEye, surface, h, w} = landmarks(B, camera, mesh, clearSight);
  let points, pose;
  if (id === 'crown-hydra') {
    // One left/right pair per articulated skull. Allow enough breathing
    // room around the pupils for the neighbouring cheek and jaw.
    let heads = 0;
    for (let i = 0; i < 10; i += 2) {
      const framed = p => p?.visible &&
        (1 - Math.abs(p.x)) * p.depth * w > 2.6 &&
        (1 - Math.abs(p.y)) * p.depth * h > 6;
      if (framed(eyes[i]) && framed(eyes[i+1])) heads++;
    }
    if (heads !== 5) {
      if (eyes.some(p => p.inFrame && !p.visible)) return miss(blocked);
      return miss(heads + '/5 heads in frame. ' + wide);
    }
    // Reward separation of the five independently moving faces, not just
    // centring one of them under the viewfinder.
    const faces = [0,2,4,6,8].map(i => (eyes[i].x + eyes[i+1].x) / 2).sort((a,b) => a-b);
    const gaps = faces.slice(1).map((f,i) => f - faces[i]);
    if (Math.min(...gaps) * w < .095) return miss('Wait for the five heads to fan apart.');
    pose = Math.min(...gaps) / Math.max(...gaps);
    points = eyes;
  } else if (id === 'riftback') {
    // The skull runs from z=-10 to z=34. Measure the observer's bearing
    // about its midpoint, not the root (at the shoulder) or camera yaw.
    // Turning the lens alone cannot turn a head-on view into a profile.
    const side = Math.sign(localEye.x);
    const flank = Math.abs(localEye.x) / Math.hypot(localEye.x, localEye.z - 12);
    if (!(flank > .745)) return miss('Wait for a side view or swim left along the ridge.');
    const eye = eyes[mesh.metadata.eyes.findIndex(e => e.side === side)];
    const nose = surface(0, -1, 33.9), crest = surface(side * 6, 16, -33);
    points = [nose, eye, crest];
    if (!points.every(p => p?.inFrame)) return miss('Fit the snout and crest. ' + wide);
    const span = Math.abs(nose.x - crest.x) * w;
    if (span < .47 || span < 1.3 * Math.abs(nose.y - crest.y) * h ||
        (nose.x - eye.x) * (eye.x - crest.x) <= 0)
      return miss('Show the long profile, from snout to raised back.');
    pose = clamp((flank - .7) / .21);
  } else {
    if (flashlight) return miss('Switch the lamp off and drift alongside the ray.');
    const reaction = encounter.behavior;
    if (reaction?.state === 'startled') return miss('Give the ray time to return.');
    if (!(reaction?.bank >= .55))
      return miss(reaction?.state === 'exposed' ? 'Hold still. Wait for the wings to lift.' :
        'Drift sideways for 2 seconds without boosting, then stop.');
    if (localEye.y > -6) return miss('Swim a little deeper and look up under the wings.');
    const gills = [surface(-9,-5.7,-7), surface(9,-5.7,-7)];
    points = [...eyes, ...gills, surface(0,-4,15.5)];
    if (!points.every(p => p.inFrame)) return miss('Include the eyes and gill slits. ' + wide);
    pose = reaction.bank;
  }
  if (!points.every(p => p.visible)) return miss(blocked);

  // Compare apparent size with a common wide composition so tall phones
  // and ultrawide monitors get the same marks for the same physical view.
  const xs = points.map(p => p.x), ys = points.map(p => p.y);
  const left = Math.min(...xs), right = Math.max(...xs);
  const top = Math.max(...ys), bottom = Math.min(...ys);
  const span = (right - left) * w;
  const target = id === 'crown-hydra' ? 1.45 : id === 'riftback' ? .96 : .84;
  if (span < .45 * target) return miss('Move closer so more detail fills the frame.');
  const centring = clamp(1 - Math.hypot((left + right) * w, (top + bottom) * h - .12));
  const scale = clamp(1 - Math.abs(span / target - 1));
  const still = clamp(1 - speed / 2.5);
  const score = Math.round(45 + 20*centring + 15*scale + 15*pose + 5*still);
  return {id, score, passed: true, hint: mission.title};
}

const storageKey = 'pelagic.expedition.v1';
const maxImage = 128 * 1024; // encoded characters per shot; no full PNGs
function validImage(value) {
  return typeof value === 'string' && value.length <= maxImage &&
    /^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(value);
}
function validScore(photo) {
  return missionFor(photo?.id) && Number.isInteger(photo.score) && photo.score > 0 && photo.score <= 100;
}
const validTime = n => Number.isSafeInteger(n) && n > 0 && n <= 8640000000000000;
function surveyEntry(r, foundAt) {
  if (!r || typeof r.id !== 'string' || !/^[a-z0-9-]{1,48}$/.test(r.id) ||
      typeof r.title !== 'string' || !r.title.trim() || r.title.length > 160 ||
      typeof r.text !== 'string' || !r.text.trim() || r.text.length > 3000) return null;
  return {id: r.id, title: r.title, text: r.text, foundAt};
}

// A blocked origin or full quota must not prevent a photograph, journal
// scan, or clue discovery. Keep the same album in memory in that case.
export function createExpeditionLog(storage) {
  const photos = new Map();
  let survey = null, persistent = !!storage;
  function better(next, prev) {
    if (!prev) return true;
    if (prev.thumbnail && !next.thumbnail) return false;
    return next.score > prev.score || (next.score === prev.score && !prev.thumbnail && !!next.thumbnail);
  }
  function read() {
    if (!storage) return;
    let raw;
    try { raw = storage.getItem(storageKey); } catch { persistent = false; return; }
    if (!raw || raw.length > assignments.length * maxImage + 24000) return;
    let data;
    try { data = JSON.parse(raw); } catch { return; }
    if (Array.isArray(data?.photos)) {
      for (const p of data.photos.slice(0, assignments.length)) {
        if (!validScore(p) || !validTime(p.takenAt) || (p.thumbnail !== null && !validImage(p.thumbnail))) continue;
        if (better(p, photos.get(p.id)))
          photos.set(p.id, {id:p.id, score:p.score, thumbnail:p.thumbnail, takenAt:p.takenAt});
      }
    }
    if (!survey && validTime(data?.survey?.foundAt))
      survey = surveyEntry(data.survey, data.survey.foundAt);
  }
  function save() {
    if (!storage) return;
    try {
      storage.setItem(storageKey, JSON.stringify({photos: [...photos.values()], survey}));
      persistent = true;
    } catch { persistent = false; }
  }
  read();
  return {
    snapshot() {
      const missions = assignments.map(m => ({
        ...m, best: photos.has(m.id) ? {...photos.get(m.id)} : null
      }));
      return {missions, survey: survey && {...survey}, persistent};
    },
    record(result, {thumbnail} = {}) {
      if (!result?.passed || !validScore(result) || (thumbnail !== null && !validImage(thumbnail))) return false;
      // Another open tab may have earned a better score during encoding.
      read();
      const shot = {id:result.id, score:result.score, thumbnail, takenAt:Date.now()};
      if (!better(shot, photos.get(shot.id))) return false;
      photos.set(shot.id, shot);
      save();
      return true;
    },
    discover(record) {
      read();
      if (survey) return false;
      survey = surveyEntry(record, Date.now());
      if (!survey) return false;
      save();
      return true;
    }
  };
}

// Draw synchronously for live canvas input: the render target can be reused
// as soon as the shutter handler returns. A captured Blob is also accepted.
export async function thumbnail(source) {
  const image = source instanceof Blob ? await createImageBitmap(source) : source;
  try {
    const canvas = document.createElement('canvas');
    const scale = Math.min(1, 480 / Math.max(image.width, image.height));
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    const ctx = canvas.getContext('2d', {alpha:false});
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    for (const quality of [.88, .7, .48]) {
      const data = canvas.toDataURL('image/jpeg', quality);
      if (validImage(data)) return data;
    }
    throw new Error('Could not encode expedition image');
  } finally {
    if (image !== source) image.close?.();
  }
}
