// Real, repeatable observations. The same clock drives each rig and its
// decisive moment; a shutter press never advances or re-rolls an event.
import {tissueMaterial} from './expansion-wildlife.js';

export const BEHAVIOR_MISSIONS = Object.freeze([
  {
    id:'scallop', subject:'Commercial scallop', title:'Off the sand',
    approach:'commercial-scallop', condition:'current',
    description:'Photograph the pink fan swimming above the kelp bed.',
    hint:'Best in Drift Current. Hold the close-up and shoot as the valves clap and lift clear of the sand.'
  },{
    id:'cleaner', subject:'Banded cleaner shrimp', title:'A patient visitor',
    approach:'banded-cleaner-shrimp', condition:'clear',
    description:'Frame the shrimp cleaning a visiting fish on the crate.',
    hint:'Best in Clear Water. Light the cargo hold and wait for the silver visitor to stop at the striped claws.'
  },{
    id:'crab', subject:'Shame-faced crab', title:'Breaking cover',
    approach:'shamefaced-crab', condition:'blackwater',
    description:'Capture the crab stepping out of its sandy hollow.',
    hint:'Best in Blackwater. Watch for stirring sand and shoot when the shield opens, before the crab settles.'
  }
].map(Object.freeze));

const clamp = x => Math.max(0,Math.min(1,x));
export const ease = x => {const u=clamp(x); return u*u*(3-2*u);};
const notes = {
  scallop:{
    clear:'The scallop makes a short hop between the kelp blades, then rests on the sand.',
    current:'The scallop lifts highest in the current. Watch for fast claps as it rides above the bed.',
    blackwater:'In the dark, the scallop stays low and waits longer between short swims.'
  },
  cleaner:{
    clear:'In clear water a silver fish lingers over the crate. The shrimp picks at its belly.',
    current:'The silver fish has to beat its tail against the flow. It leaves the shrimp sooner.',
    blackwater:'In the dark the visitor waits farther from the crate before coming in to be cleaned.'
  },
  crab:{
    clear:'The crab takes its time opening its claws, then stays close to the hollow.',
    current:'In the current the crab steps sideways from the sheltered edge of its hollow.',
    blackwater:'In the dark the crab steps farther into the open, leaving its claws spread longer.'
  }
};

// Start in response to a nearby diver. A distant camera does not wake the
// whole reef, and switching quality or taking a photo at t never skips ahead.
export function createWatch(id) {
  const best = BEHAVIOR_MISSIONS.find(m=>m.id===id).condition;
  let started=null, previous=null;
  return (t, eyeDistance, conditionId) => {
    const condition=conditionId==='current'||conditionId==='blackwater'?conditionId:'clear';
    if (condition!==previous || t<started || eyeDistance>7) started=null;
    previous=condition;
    if (started===null && eyeDistance<4.5) started=t;
    const favored=condition===best, cycle=favored?11.8:condition==='blackwater'?18.3:16.5;
    const elapsed=started===null?0:(t-started)%cycle;
    const age=elapsed-(favored?1.9:condition==='blackwater'?3.85:3.2);
    return {id,condition,age,favored,active:false,pose:0};
  };
}

// Read landmarks on the posed mesh, not the rest skeleton. Thin instance
// zero is the journal's lead individual, also used by the Approach lens.
function projected(B,camera,mesh,vertices,clearSight) {
  if (!mesh?.isEnabled() || !mesh.isVisible || !(mesh.visibility>0)) return null;
  const m=mesh.metadata, data=mesh.getVerticesData('position');
  if (m?.matrices && !(m.count>0)) return null;
  const world=m?.matrices?B.Matrix.FromArray(m.matrices):mesh.computeWorldMatrix(true);
  const view=camera.getViewMatrix(true), h=Math.tan(camera.fov/2), w=h*camera.aspect;
  const points=[];
  for(const i of vertices) {
    const p=B.Vector3.TransformCoordinates(B.Vector3.FromArray(data,3*i),world);
    const v=B.Vector3.TransformCoordinates(p,view), depth=-v.z;
    if (!(depth>camera.minZ && depth<camera.maxZ)) return null;
    const x=v.x/(depth*w), y=v.y/(depth*h);
    if (!(Math.abs(x)<.985 && Math.abs(y)<.985)) return null;
    if (!clearSight(camera.position,p)) return null;
    points.push({x,y,p});
  }
  return points;
}

// Find a handful of real vertex indices once at build time. Both renderers
// use these same positions, including flexed pincers and the moving hinge.
export function pinVertices(positions,local) {
  return local.map(([x,y,z])=>{
    let nearest=Infinity,index=0;
    for (let i=0;i<positions.length;i+=3) {
      const d=(x-positions[i])**2+(y-positions[i+1])**2+(z-positions[i+2])**2;
      if (d<nearest) {nearest=d; index=i/3;}
    }
    return index;
  });
}

// A visiting fish and a loose sand lip are part of the encounter, not new
// journal records. Each is a normal deforming mesh in the world renderer.
export function behaviorMesh(B,scene,id,base,canvas) {
  const mesh=new B.Mesh(id,scene), pos=base.pos.slice(), norm=new Float32Array(pos.length);
  mesh.setVerticesData('position',pos,true);
  mesh.setVerticesData('normal',norm,true);
  mesh.setVerticesData('uv',base.uv);
  mesh.setVerticesData('dermis',base.skin,false,2);
  mesh.setIndices(base.idx);
  mesh.metadata={wildlife:true,id,skin:base.skin,canvas};
  mesh.isPickable=false;
  mesh.alwaysSelectAsActiveMesh=true;
  mesh.doNotSyncBoundingInfo=true;
  mesh.setEnabled(false);
  if(!scene.metadata?.software && !(scene.getEngine() instanceof B.NullEngine))
    mesh.material=tissueMaterial(B,scene,id,canvas);
  function draw() {
    B.VertexData.ComputeNormals(pos,base.idx,norm,{useRightHandedSystem:true});
    mesh.updateVerticesData('position',pos,false,false);
    mesh.updateVerticesData('normal',norm,false,false);
  }
  return {mesh,pos,draw};
}

function checkBehavior({B,camera,specimens,clearSight,speed=0},observe=false) {
  for (const animal of specimens) {
    const b=animal.behavior;
    if (!b || (observe && !b.active) || !animal.object.isEnabled() ||
        B.Vector3.DistanceSquared(camera.position,animal.points[0])>16) continue;
    const mission=BEHAVIOR_MISSIONS.find(a=>a.id===b.id && a.approach===animal.id);
    if (!mission || !b.pins) continue;
    const missed=hint=>({id:b.id,passed:false,score:0,hint});
    const points=projected(B,camera,animal.meshes[0],b.pins,clearSight);
    if (!points) continue;
    if (!(speed<=2.5)) return missed('Slow down and steady the camera.');
    if (!b.active) return missed(mission.hint);
    if (b.id==='cleaner') {
      const fish=projected(B,camera,b.visitor,b.fishPins,clearSight);
      if (!fish) return missed('Keep the silver fish and the shrimp in the same frame.');
      // The first two pins are live claw tips and the first two fish
      // anchors sample the ventral edge of its flank.
      if (!points.slice(0,2).some(p=>fish.slice(0,2).some(q=>B.Vector3.DistanceSquared(p.p,q.p)<.00049)))
        return missed('Wait for the claws to reach the fish.');
      points.push(...fish);
    }
    if (b.id==='scallop' && !(animal.points[0].y-b.restY>.042))
      return missed('Wait for the shell to clear the sand.');
    const xs=points.map(p=>p.x), ys=points.map(p=>p.y);
    const left=Math.min(...xs),right=Math.max(...xs),bottom=Math.min(...ys),top=Math.max(...ys);
    const size=Math.max((right-left)*camera.aspect, top-bottom)/Math.min(1,camera.aspect);
    if (!(size>(observe ? .14 : .29))) return missed('Move closer or choose Approach for the close-up lens.');
    const centre=clamp(1-Math.hypot((left+right)/2,(top+bottom)/2));
    const fill=clamp(1-Math.abs(size-1.05)/1.05);
    const score=Math.round(40+20*centre+15*fill+20*clamp(b.pose)+5*clamp(1-speed/2.5));
    return {id:b.id,passed:true,score,hint:mission.title,condition:b.condition};
  }
  return null;
}

export function assessBehaviorPhoto(options) {
  return checkBehavior(options);
}

export function wildlifeObservation(options) {
  const photo=checkBehavior(options,true);
  if (!photo?.passed) return null;
  const {id,condition}=photo;
  const task=BEHAVIOR_MISSIONS.find(m=>m.id===id);
  return {id,name:task.subject,condition,note:notes[id][condition]};
}
