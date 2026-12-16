// Animals, not waypoints. Each water mass has one survey, shared by the
// chart, the live shoals and the diver's next-bearing readout.
import {DIVE_CIRCLE} from './dive-bounds.js';
import {getDiveCondition} from './dive-conditions.js';
import {roundHeightAt} from './round-terrain.js';
import {BOUNDARY_APPROACHES} from './kraken-encounter.js';
import {buildTrailSwimmers,squidFlash} from './trail-swimmers.js';
import {buildTrailSeafloor} from './trail-seafloor.js';

const {hypot,sin,cos,max,min,round,atan2,PI} = Math;
const clamp = (x,lo,hi) => min(hi,max(lo,x));
const distance = (a,b) => hypot(a.x-b.x, a.y-b.y, a.z-b.z);
const bearing = (dx,dz) => String((round(atan2(dx,-dz)*180/PI)+360)%360).padStart(3,'0')+'°';

// The swim lines use the same outer sighting positions as direct glides,
// with shallower finishes to carry the diver over each ridge and into view.
// Each route pairs a different leading shoal with a colony on the seabed.
function trail(route, name, eye, finishDepth, shoal, colony, greeting, lastHint, side=0, shelf=false) {
  const [x,,z] = BOUNDARY_APPROACHES[route].eye;
  const {x:cx,z:cz}=DIVE_CIRCLE;
  const r=hypot(x-cx,z-cz);
  const focus = [x-(z-cz)*side/r,-finishDepth,z+(x-cx)*side/r];
  const length = hypot(focus[0]-eye[0], focus[2]-eye[2]);
  const dx = (focus[0]-eye[0])/length, dz = (focus[2]-eye[2])/length;
  const slope = (focus[1]-eye[1])/length;
  return Object.freeze({route,name,eye:Object.freeze(eye),focus:Object.freeze(focus),
    dx,dz,slope,length,shoal,colony,shelf,greeting,lastHint});
}

function ledge(route, name, radius, depth, finishDepth, shoal, colony, greeting, lastHint,
               startSide=0, endSide=0) {
  const [x,,z]=BOUNDARY_APPROACHES[route].eye;
  const {x:cx,z:cz}=DIVE_CIRCLE;
  const r=hypot(x-cx,z-cz), dx=(x-cx)/r, dz=(z-cz)/r;
  const eye=[cx+dx*radius-dz*startSide,-depth,cz+dz*radius+dx*startSide];
  return trail(route,name,eye,finishDepth,shoal,colony,greeting,lastHint,endSide,true);
}

export const TRAILHEADS = Object.freeze({
  northwest:trail('northwest','Violet Drift',[-192,-56,-232],54,'comb','star',
    'Swim northwest with the comb jellies', 'Look up to the northwest. The reef is breathing.'),
  north:trail('north','Lantern Run',[0,-77,-533],62,'lantern','worm',
    'Follow the lanternfish north over the ridge', 'Look up over the ridge. Something is watching.'),
  northeast:trail('northeast','Amber Current',[201,-51.5,-216],49,'squid','sponge',
    'Follow the firefly squid northeast', 'Look northeast. A pale shape is turning.'),
  eastnortheast:ledge('eastnortheast','Starwake',493,46,52,'lantern','star',
    'Swim east-northeast with the lanternfish', 'Look east-northeast, beyond the last lanternfish.'),
  eastsoutheast:ledge('eastsoutheast','Pearl Veil',518,17,25,'comb','sponge',
    'Follow the comb jellies east-southeast', 'Look east-southeast through the veil.'),
  // The middle of this shelf rises to 16 m. Skirt the shoal on the south
  // side and aim back into the channel, rather than driving into the rock.
  southeast:ledge('southeast','Cinder Pass',520,16,24,'squid','worm',
    'Follow the firefly squid around the shoal', 'Keep looking past the shoal to the southeast.',64,18),
  south:ledge('south','Lilac Rise',518,14,27,'comb','worm',
    'Swim south with the comb jellies', 'Look south, just over the crest.'),
  southwest:ledge('southwest','Silver Shoal',518,18,29,'lantern','sponge',
    'Follow the lanternfish southwest', 'Look southwest, past the last silver flash.'),
  west:ledge('west','Firefly Cut',518,29,31,'squid','star',
    'Follow the firefly squid west', 'Watch the gap in the western ridge.')
});

// Vary the distance, depth and side of each shoal without requiring a slalom.
// The final gap opens onto the animal, not another school across its face.
const stations = [];
const main = {};
function plot(t, index, x, y, z, progress, offshoot) {
  const {route,dx,dz,shoal,colony} = t;
  const bed = roundHeightAt(x,z);
  const s = Object.freeze({route,index,x,y:min(-4,max(bed+(t.shelf?5:9),y)),z,dx,dz,bed,progress,offshoot,shoal,colony});
  stations.push(s);
  return s;
}
for (const t of Object.values(TRAILHEADS)) {
  const {eye,dx,dz,length,slope,route} = t;
  // Let the last shelf group peel away 14 m before the ledge. This keeps
  // small schools in sight until the much larger silhouette comes into view.
  const span = length-(t.shelf?22:27);
  const steps = t.shelf ? Math.ceil(span/22) : round(span/22);
  const line = main[route] = [];
  for (let i=0;i<=steps;i++) {
    const p = i/steps, d = 8+p*span + (i && i<steps ? 1.65*sin(1.53*i) : 0);
    const side = 1.53*sin(1.93*i) + .55*sin(.64*i);
    line.push(plot(t,i,eye[0]+d*dx-side*dz,eye[1]+d*slope+.65*sin(i*1.27),
      eye[2]+d*dz+side*dx,p,false));
  }
}

// Wider foraging pockets halfway up a bank, beneath an eddy or over a
// channel shoulder. Some pairs approach the player from the opposite side
// of the current; they are not part of the dotted route on the chart.
for (const t of Object.values(TRAILHEADS)) {
  const {dx,dz,route} = t;
  const line = main[route];
  let index = line.length;
  for (let i=1;i<line.length-1;i++) {
    // The first shoulder is solid limestone at Glass Caverns; place
    // its school in the pool on the far side of that arch.
    if (route==='northeast' && i===1) {
      plot(t,index++,259,-51,-223,0,true);
      continue;
    }
    const s = line[i], side = (i%2 ? 1 : -1)*(33+7*sin(2.62*i));
    const along = 5*cos(i*1.12);
    const x = s.x+dx*along-dz*side, z = s.z+dz*along+dx*side;
    const y = i%3===1 ? roundHeightAt(x,z)+13 : s.y+10*cos(i*1.43);
    plot(t,index++,x,y,z,0,true);
  }
  // Natural approaches from Kelp Cathedral, the smokers and Glass Caverns,
  // plus deeper animals under the northeast shelf's suspended squid trail.
  const feeders = {
    northwest:[
      [-226,-27,  5],[-221,-30,-23],[-216,-32,-52],[-214,-37,-82],
      [-209,-41,-115],[-211,-45,-146],[-203,-49,-176],[-199,-52,-204],
      [-130,-54,-258],[-175,-57,-333],[-202,-60,-400],[-267,-71,-471],
      [-299,-65,-550],[-403,-59,-305],[-462,-69,-356],[-487,-76,-413]
    ],
    north:[
      [76,-81,-278],[64,-79,-303],[57,-74,-329],[48,-76,-354],
      [38,-78,-382],[33,-80,-411],[28,-81,-438],[14,-78,-464],
      [6,-78,-492],[-3,-77,-517],[-1,-86,-550],[-76,-70,-479],
      [-112,-73,-566],[-72,-80,-620],[78,-74,-552],[89,-67,-623]
    ],
    northeast:[
      [195,-52,-207],[250,-69,-265],[299,-70,-316],[343,-78,-374],
      [386,-85,-417],[425,-83,-473],[137,-60,-275],[174,-64,-338],
      [201,-63,-400],[260,-65,-473],[301,-64,-550],[378,-60,-265],
      [415,-62,-324],[467,-62,-371],[487,-61,-409]
    ]
  };
  for (const [x,y,z] of feeders[route] || []) plot(t,index++,x,y,z,0,true);
}
export const TRAIL_STATIONS = Object.freeze(stations);

// The feeding line bows across the local channel, never the chart axes.
// Keep both the first welcome and the last sighting fixed. At Amber Current
// the first three groups also mark a real fork, independent of the tide.
// Plot equal run along the chord so the diver can always see the next group;
// sample the real bottom again rather than carrying an old depth over a ridge.
const surveys = new Map([['clear',{stations:TRAIL_STATIONS,main}]]);
function shiftedLine(t,id) {
  const line=main[t.route], start=t.route==='northeast'?2:0, end=line.length-1;
  const anchor=line[start], tail=line[end];
  const {dx,dz}=t, dark=id==='blackwater';
  const amplitude=(end-start)*(dark?-2.04:2.29);
  const result=line.map((s,i)=>{
    if(i<=start || i===end) return s;
    const u=(i-start)/(end-start);
    const swell=sin(PI*u);
    // On Lantern Run a basalt tower reaches to 69 m on the right. Hold
    // the swimmers and their trailing companions west of it, then turn.
    const shoulder=!dark && t.route==='north' ? (i===1?.1:i===2?.68:1) : 1;
    const side=amplitude*swell*(1+(dark?.15:-.08)*sin(2*PI*u))*shoulder;
    const x=anchor.x+(tail.x-anchor.x)*u-dz*side;
    const z=anchor.z+(tail.z-anchor.z)*u+dx*side;
    const bed=roundHeightAt(x,z);
    const depth=s.y+(dark?2.35:-1.65)*swell;
    const y=min(-4,max(bed+(t.shelf?5:9),depth));
    return {...s,x,y,z,bed};
  });
  for(let i=start+1;i<end;i++){
    // The body of the school runs along the changing tangent rather than
    // sliding sideways as though it had just been translated on the chart.
    const before=result[i-1],after=result[i+1];
    const run=after.x-before.x, rise=after.z-before.z, len=hypot(run,rise);
    result[i].dx=run/len; result[i].dz=rise/len;
    Object.freeze(result[i]);
  }
  return result;
}

function surveyFor(id) {
  id=getDiveCondition(id).id;
  if(!surveys.has(id)){
    const lines={};
    for(const t of Object.values(TRAILHEADS)) lines[t.route]=shiftedLine(t,id);
    const points=stations.map(s=>s.offshoot?s:lines[s.route][s.index]);
    // A few small foraging pockets remain along the old channel. They are
    // not marked as a second trail; a scan there points back to the moving
    // front. This also keeps a straight swim in a narrow lens inhabited.
    for(const s of stations){
      if(s.offshoot || distance(s,lines[s.route][s.index])<3) continue;
      const shoal=s.shoal==='comb'?(id==='current'?'squid':'lantern'):'comb';
      points.push(Object.freeze({...s,index:s.index+1000,shoal,offshoot:true,forager:true}));
    }
    surveys.set(id,{stations:Object.freeze(points),main:lines});
  }
  return surveys.get(id);
}

export function trailStations(conditionId='clear') {
  return surveyFor(conditionId).stations;
}

const heads = Object.values(TRAILHEADS);
function along(t,p) {
  return (p.x-t.eye[0])*t.dx + (p.z-t.eye[2])*t.dz;
}
function corridor(p,lines) {
  for (const t of heads) {
    const d=along(t,p);
    if (d < -7 || d > t.length+1.2) continue;
    const side=(p.z-t.eye[2])*t.dx - (p.x-t.eye[0])*t.dz;
    if (hypot(side,p.y-t.eye[1]-t.slope*d)<16) return t;
    if(lines===main) continue;
    const line=lines[t.route];
    for(let i=1;i<line.length;i++) {
      const a=line[i-1], b=line[i];
      const u=clamp((d-along(t,a))/(along(t,b)-along(t,a)),0,1);
      if(hypot(p.x-a.x-(b.x-a.x)*u,p.y-a.y-(b.y-a.y)*u,p.z-a.z-(b.z-a.z)*u)<16) return t;
    }
  }
  return null;
}

// A scan of the living trail gives the next bearing, not another entry in
// the diver's 53-species log. Aim at the *next* light, never one just passed.
function cue(t,p,lines) {
  const d=along(t,p);
  const next=lines[t.route].find(s => along(t,s)>d+5);
  if (!next) return t.lastHint;
  const direction=bearing(next.x-p.x,next.z-p.z);
  return t.name+' · '+direction+' · '+round(distance(p,next))+' m away · '+round(-next.y)+' m deep';
}

export function buildDeepTrails(B,scene,environment,clearSight) {
  const {heightAt,obstacles}=environment;
  let condition='clear', survey=surveyFor(condition), time=0;
  const swimmers=buildTrailSwimmers(B,scene,TRAIL_STATIONS);
  // The benthic colonies stay anchored to the same rocks season to season.
  const seafloor=buildTrailSeafloor(B,scene,TRAIL_STATIONS,{heightAt,obstacles});
  const layers=[swimmers,seafloor];
  const projection = new B.Matrix(), screen = new B.Vector3();
  // Use the actual moving positions and only rendered ledges. An ordinary
  // journal species always has first refusal on the same reticle in app.js.
  function target(camera,x=0,y=0,tap=false) {
    const p = camera.position;
    // A shoal can be in any quadrant, including shallow southern shelves.
    if (!swimmers.contacts.length && !seafloor.contacts.some(c=>c.active)) return null;
    const slope = Math.tan(camera.fov/2);
    const range = min(32, 1.34/max(.001,scene.fogDensity || 0));
    camera.getViewMatrix(true).multiplyToRef(camera.getProjectionMatrix(),projection);
    let best=null, score=Infinity;
    for (const layer of layers) for (const c of layer.contacts) {
      if (c.active===false) continue;
      const point = c.position;
      const d = distance(point,p);
      if (d<.1 || d>range || (layer===seafloor && d>20)) continue;
      B.Vector3.TransformCoordinatesToRef(point,projection,screen);
      if (Math.abs(screen.x)>1 || Math.abs(screen.y)>1 || screen.z<0 || screen.z>1) continue;
      const miss = hypot((screen.x-x)*camera.aspect,screen.y-y);
      const tolerance = (tap?.065:.14) + clamp(c.radius/(d*slope),.02,.55)*.61;
      const rank = miss/tolerance + d*.020;
      if (miss>tolerance || rank>=score || !clearSight(p,point,environment,.04)) continue;
      score=rank;
      const route = c.station.route;
      best={id:c.id,name:c.name,distance:d,trail:route,stationIndex:c.station.index,
        active:c.id==='trail-squid' && squidFlash(time,condition)>=.5};
    }
    return best;
  }
  return {
    swimmers,seafloor,target,
    get stations() { return survey.stations; },
    get condition() { return condition; },
    setCondition(id) {
      const next=getDiveCondition(id).id;
      if(next===condition) return;
      condition=next;
      survey=surveyFor(condition);
      swimmers.setStations(survey.stations,condition);
    },
    location(p) { return corridor(p,survey.main)?.name; },
    hint(p,route) {
      const t=route ? TRAILHEADS[route] : corridor(p,survey.main);
      return t ? cue(t,p,survey.main) : null;
    },
    update(t,dt,camera) {
      time=t;
      swimmers.update(t,dt,camera,environment.encounter?.scatter || 0);
      seafloor.update(t,dt,camera);
    },
    setQuality(mode) { for (const layer of layers) layer.setQuality(mode); },
    dispose() { for (const layer of layers) layer.dispose(); }
  };
}
