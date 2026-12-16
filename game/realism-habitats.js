/**
 * Shared, world-space water masses. All distances are metres. The tide runs
 * on the simulation clock; menus, photographs and paused dives don't advance it.
 */
import { bindWater, waterGLSL } from './water.js';
const {min,max,abs,sin,cos,sqrt,floor,exp} = Math;
const clamp = n => min(1,max(0,n));
const smooth = (a,b,n) => {const u=clamp((n-a)/(b-a));return u*u*(3-2*u);};
const hc=cos(.34),hs=sin(.34);

// The cargo hold is nested *inside* the wreck. Water entering from the open
// hatch mixes over a few metres rather than changing at a waypoint boundary.
function shelterAt(x,y,z) {
  if(y>=-27 || y<=-39 || abs(x-35)>23 || abs(z+30)>14) return 0;
  const dx=x-35, dz=z+30, u=dx*hc+dz*hs, v=dz*hc-dx*hs;
  return (1-smooth(14.5,20.6,abs(u)))*(1-smooth(3.5,6.2,abs(v)))
      *smooth(27,31.5,-y)*(1-smooth(36.4,39,-y));
}

// The long swell advects plankton and schools. A second, crosswise surge
// moves through fronds at a shorter period. The hull shelters the water
// beneath the deck and the rift channels the current along its own axis.
export function currentAt(x,y,z,t=0,out={}) {
  const h=shelterAt(x,y,z), west=smooth(138,243,-x);
  const deep=smooth(28,96,-y), north=smooth(51,246,-z);
  const a=.009*x+.013*z+.016*y+.081*t;
  const b=.041*x-.029*z+.011*y-.273*t;
  const scale=(1-.73*h)*(1-.31*deep);
  out.currentX=scale*(.118-.052*north-.088*west+.062*cos(a)+.029*sin(b));
  out.currentZ=scale*(-.064+.135*north+.197*west+.047*sin(a)+.029*cos(b));
  return out;
}

// Matching JS/GLSL displacement per unit marine.y. Zero-weight roots stay
// physically anchored; the motion passes toward individual blade tips.
export function habitatBend(x,y,z,t,out={}) {
  currentAt(x,y,z,t,out);
  const phase=.18*x+.15*z+.34*y-.86*t;
  const flex=3.65+1.32*sin(phase)+.49*cos(phase*1.84);
  const twist=.78*cos(phase*.77);
  out.x=out.currentX*flex-out.currentZ*twist;
  out.z=out.currentZ*flex+out.currentX*twist;
  return out;
}

export const habitatBendGLSL = /* glsl */`
uniform vec2 wClimate;
vec2 habitatBend(vec3 p, float t) {
  float west=smoothstep(138.,243.,-p.x);
  float deep=smoothstep(28.,96.,-p.y);
  float north=smoothstep(51.,246.,-p.z);
  vec2 d=p.xz-vec2(35.,-30.);
  vec2 hull=abs(mat2(.94275467,-.33348709,.33348709,.94275467)*d);
  float h=(1.-smoothstep(14.5,20.6,hull.x))*(1.-smoothstep(3.5,6.2,hull.y))
         *smoothstep(27.,31.5,-p.y)*(1.-smoothstep(36.4,39.,-p.y));
  float a=.009*p.x+.013*p.z+.016*p.y+.081*t;
  float b=.041*p.x-.029*p.z+.011*p.y-.273*t;
  vec2 current=vec2(.118-.052*north-.088*west+.062*cos(a)+.029*sin(b),
                    -.064+.135*north+.197*west+.047*sin(a)+.029*cos(b));
  current*=(1.-.73*h)*(1.-.31*deep);
  float phase=.18*p.x+.15*p.z+.34*p.y-.86*t;
  float flex=3.65+1.32*sin(phase)+.49*cos(phase*1.84);
  float twist=.78*cos(phase*.77);
  return (current*flex+vec2(-current.y,current.x)*twist)*(1.+wClimate.y);
}
`;

// Centre, horizontal and vertical scales, relative extinction, water colour,
// suspended-particle strength. The eight indices match the map shortcuts.
export const habitatIds=Object.freeze(['reef','wreck','open','trench','hold','kelp','caverns','smokers']);
const cells = [
  [-48, -14, 40, 67, 69, 29, .94, 1.02,1.08,1.01, .84],
  [35, -29,-23, 54, 47, 23, 1.11,1.13,1.03,.89, 1.16],
  [-82,-23,-85, 99,101, 40, .86, .84,.97,1.08, .63],
  [74,-70,-118, 63, 82, 35, 1.08,.95,.88,1.07, 1.27],
  [35, -33,-30,  0,  0,  0, 1.33,1.39,.83,.71, 1.66],
  [-244,-25,38, 64, 67, 27, 1.21,1.37,1.15,.75,1.30],
  [224,-54,-208, 65, 54, 29, .99,.99,1.08,1.06, .95],
  [97,-100,-276, 63, 70, 35, 1.24,1.28,1.12,.87,1.69]
];
export function habitatAt(x,y,z,t=0,out={}) {
  const w=out.weights ||= new Float32Array(8);
  const color=out.tint ||= [1,1,1];
  const hold=shelterAt(x,y,z);
  let total=0;
  // A light open-ocean background prevents a remote reef's plume from
  // filling empty corners. In the deep outer water the trench takes over.
  const deep=smooth(40,89,-y);
  for(let i=0;i<8;i++) {
    if(i===4)continue;
    const c=cells[i];
    const dx=(x-c[0])/c[3], dz=(z-c[2])/c[4], dy=(y-c[1])/c[5];
    const edge=i===2?.073*(1-deep):i===3?.073*deep:0;
    const mass=exp(-1.54*(dx*dx+dz*dz+dy*dy))+edge;
    w[i]=mass;total+=mass;
  }
  let best=0,r=0,g=0,b=0,turbidity=0,particles=0;
  for(let i=0;i<8;i++) {
    const m=w[i]=i===4 ? hold : w[i]*(1-hold)/total;
    const c=cells[i];
    turbidity+=m*c[6];r+=m*c[7];g+=m*c[8];b+=m*c[9];particles+=m*c[10];
    if(m>w[best])best=i;
  }
  out.region=habitatIds[best];
  color[0]=r;color[1]=g;color[2]=b;
  out.turbidity=turbidity;out.particles=particles;
  return currentAt(x,y,z,t,out);
}

// One bounded GPU stream. Each world-anchored quad is tested by the actual
// depth buffer, so a cloud left behind never appears through a deck or rock.
const CAP=112;
function siltStream(B,scene) {
  const mesh=new B.Mesh('Silt / fin wash',scene);
  const p=new Float32Array(12*CAP),uv=new Float32Array(8*CAP);
  const cloud=new Float32Array(8*CAP),idx=new Uint16Array(6*CAP);
  for(let i=0;i<CAP;i++){
    const a=i*4;
    uv.set([-1,-1,1,-1,1,1,-1,1],i*8);
    idx.set([a,a+1,a+2,a,a+2,a+3],i*6);
  }
  const vertexSource=/* glsl */`
    precision highp float;
    attribute vec3 position;
    attribute vec2 uv, dust;
    uniform mat4 view, projection;
    varying vec2 vCoord;
    varying vec3 vGrainPoint;
    varying float vAlpha;
    void main(){
      vec4 eye=view*vec4(position,1.);
      eye.xy+=dust.x*uv;
      gl_Position=projection*eye;
      vGrainPoint=position+vec3(uv*dust.x,0.)*mat3(view);
      vCoord=uv;
      vAlpha=dust.y;
    }
  `;
  const fragmentSource=/* glsl */`
    precision highp float;
    varying vec2 vCoord;
    varying vec3 vGrainPoint;
    varying float vAlpha;
    ${waterGLSL}
    void main(){
      vec3 delta=vGrainPoint-wEye;
      float d=max(length(delta),.001);
      vec3 ray=delta/d;
      float r=dot(vCoord,vCoord);
      float radial=(1.-smoothstep(.02,1.,r));
      // The irregular leading edge is sampled in world space. All rolling
      // views therefore see the same eddy, not a camera-fixed texture.
      vec2 flow=vGrainPoint.xz*.4+vec2(.021,-.031)*vGrainPoint.y;
      float eddy=texture2D(wFilm,flow+wFrame.x*vec2(.012,-.007)).b;
      float lamp=wBeam(ray,d)*wLampGate(vGrainPoint)/(1.+d*d*.017);
      float veil=vAlpha*radial*(.57+.78*eddy)*(1.-smoothstep(5.,15.,d))
                 *smoothstep(.14,.87,d);
      vec3 colour=mix(wHaze(ray),vec3(.46,.46,.36),.19+.68*wFrame.w);
      colour+=vec3(.53,.44,.26)*lamp;
      gl_FragColor=vec4(colour,veil*(.76+lamp*.5));
    }
  `;
  const mat=new B.ShaderMaterial('Silt / lamp scatter',scene,{vertexSource,fragmentSource},{
    attributes:['position','uv','dust'],uniforms:['view','projection'],needAlphaBlending:true});
  mat.disableDepthWrite=true;
  mat.backFaceCulling=false;
  mat.alphaMode=B.Engine.ALPHA_COMBINE;
  mesh.material=bindWater(B,scene,mat);
  mesh.setVerticesData('position',p,true,3);
  mesh.setVerticesData('uv',uv,false,2);
  mesh.setVerticesData('dust',cloud,true,2);
  mesh.setIndices(idx);
  mesh.alwaysSelectAsActiveMesh=true;
  mesh.isPickable=false;
  mesh.isVisible=false;
  mesh.metadata={pelagicWater:true,finSediment:true};
  return {
    update(motes) {
      mesh.isVisible=!!motes.length;
      if (!motes.length) return;
      let i=0,j=0;
      for (const v of motes) {
        for(let a=0;a<4;a++) {
          p[i++]=v.x;p[i++]=v.y;p[i++]=v.z;
          cloud[j++]=v.radius;cloud[j++]=v.alpha;
        }
      }
      mesh.updateVerticesData('position',p,false,false);
      mesh.updateVerticesData('dust',cloud,false,false);
      mesh.subMeshes[0].indexCount=6*motes.length;
    },
    dispose() {mesh.dispose();mat.dispose(false,false);}
  };
}

// Reuse a compact pool of grains and soft clusters. Only nearby impediments
// are tested; even inside the hull a stirring fin uses just a few box tests.
function makeBottomGuard(obstacles) {
  const cells=new Map();
  const key=(x,z)=>x+z*256;
  for(const b of obstacles) {
    const lo=b.min, hi=b.max;
    for(let a=floor((lo.x-.1)/5);a<=floor((hi.x+.1)/5);a++) {
      for(let c=floor((lo.z-.1)/5);c<=floor((hi.z+.1)/5);c++) {
        const k=key(a,c);
        let cell=cells.get(k);
        if(!cell)cells.set(k,cell=[]);
        cell.push(b);
      }
    }
  }
  return function blocked(x,y,z,top=y) {
    const boxes=cells.get(key(floor(x/5),floor(z/5)));
    if (!boxes)return false;
    for (const b of boxes) {
      if(x>b.min.x-.06 && x<b.max.x+.06 && z>b.min.z-.06 &&
         z<b.max.z+.06 && y<b.max.y+.05 && top>b.min.y-.05) return true;
    }
    return false;
  };
}
export function buildHabitats(scene,environment,B=globalThis.BABYLON) {
  const state=habitatAt(-48,-7,64,0,{driftX:0,driftZ:0,silt:[]});
  const active=state.silt, pool=Array.from({length:CAP},()=>({}));
  const guard=makeBottomGuard(environment.obstacles || []);
  const bed=environment.heightAt;
  const stream=(!scene.metadata?.software && B && scene.getEngine)
    ?siltStream(B,scene):null;
  let seed=0x81d24e16, spacing=0, lite=false, lastTime=null;
  let px=0,pz=0,prev=false,disposed=false;
  function rand() {
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296;
  }
  const flow={};
  // Scale the measured local current, not the simulation clock. This keeps
  // both GPU and software plankton, suspended silt and swimming reactions
  // in a shared moving water mass while the swimmer remains in control.
  function localFlow(sample) {
    const factor=scene.metadata?.diveCondition?.flow ?? 1;
    sample.currentX*=factor;
    sample.currentZ*=factor;
    return sample;
  }
  function sampleFlow(x,y,z,t,out) {
    return localFlow(currentAt(x,y,z,t,out));
  }
  function disturb(p,dt,speed) {
    const height=p.y-bed(p.x,p.z);
    if(height>3.5 || height<.1 || speed<1.35) {spacing=0;return;}
    const strength=(1-smooth(1.8,3.5,height))*smooth(1.35,6.25,speed);
    if(strength<.015)return;
    const dx=prev?p.x-px:0,dz=prev?p.z-pz:0;
    const length=sqrt(dx*dx+dz*dz);
    // Exclude jump cuts even when a host has not marked them as glides.
    if(length>max(2.35,dt*23+.6)) {spacing=0;return;}
    spacing-=dt;
    if(spacing>0)return;
    spacing=.14+.11*(1-strength);
    const xdir=length>.001?dx/length:0,zdir=length>.001?dz/length:0;
    const count=lite?5:8;
    const side=rand()<.5?1:-1;
    for(let i=0;i<count&&pool.length&&active.length<(lite?60:CAP);i++){
      const lateral=.33*side+.71*(rand()-.5);
      // Near a fast-moving fin the pressure pulse arrives a little in
      // front of the kick. The plume remains at its origin when you turn.
      const back=.2+rand()*.5;
      const x=p.x-xdir*back+zdir*lateral+(rand()-.5)*.34;
      const z=p.z-zdir*back-xdir*lateral+(rand()-.5)*.34;
      const y=bed(x,z)+.13;
      if(y>p.y-.12||p.y-y>3.65||guard(x,y,z,p.y))continue;
      const mote=pool.pop(),fine=i%4===3;
      mote.x=x;mote.y=y;mote.z=z;
      mote.age=0;mote.life=2.35+rand()*2.08;
      mote.dx=-xdir*.45+(rand()-.5)*.84;
      mote.dz=-zdir*.45+(rand()-.5)*.84;
      mote.dy=.44+rand()*.57;
      mote.opacity=(fine?.56:.15)*strength*(.69+.42*rand());
      mote.size=fine?.018+rand()*.036:.17+rand()*.23;
      mote.alpha=0;mote.radius=mote.size*.49;
      active.push(mote);
    }
  }
  function update(t,dt,camera,motion) {
    const p=camera?.position;
    if(!p || disposed)return state;
    localFlow(habitatAt(p.x,p.y,p.z,t,state));
    const elapsed=max(0,dt||0);
    const step=lastTime===null?elapsed:min(elapsed,max(0,t-lastTime));
    if(lastTime!==null && t<lastTime) {
      while(active.length)pool.push(active.pop());
      prev=false;spacing=0;
      state.driftX=0;state.driftZ=0;
    }
    lastTime=t;
    state.driftX+=state.currentX*step;
    state.driftZ+=state.currentZ*step;
    if(step>0 && step<.3 && motion?.swimming && motion.speed>1.35 && state.weights[4]<.25)
      disturb(p,step,motion.speed);
    else if(step>0)spacing=0;
    if(step>0) for(let i=active.length-1;i>=0;i--) {
      const v=active[i];
      const age=v.age+=step, ratio=age/v.life;
      const impulse=exp(-age*1.74),lift=v.dy*exp(-age*.92)-.046;
      sampleFlow(v.x,v.y,v.z,t,flow);
      const x=v.x+step*(flow.currentX+v.dx*impulse);
      const z=v.z+step*(flow.currentZ+v.dz*impulse);
      const y=v.y+step*lift;
      if(ratio>=1 || guard(x,y,z)) {
        pool.push(v);active.splice(i,1);
      } else {
        v.x=x;v.z=z;v.y=max(y,bed(x,z)+.055);
        v.radius=v.size*(.56+1.33*sqrt(age));
        v.alpha=v.opacity*smooth(0,.18,age)*(1-smooth(.06,1,ratio));
      }
    }
    stream?.update(active);
    prev=true;px=p.x;pz=p.z;
    return state;
  }
  function setQuality(mode) {
    lite=mode==='lite'||mode==='low';
    if(lite&&active.length>60)while(active.length>60)pool.push(active.pop());
    stream?.update(active);
  }
  function dispose() {
    if(disposed)return;
    stream?.dispose();
    if(scene.metadata?.habitats===controller)delete scene.metadata.habitats;
    active.length=pool.length=0;
    disposed=true;
  }
  const controller={state,habitatAt,currentAt:sampleFlow,update,setQuality,dispose};
  (scene.metadata ||= {}).habitats=controller;
  return controller;
}
