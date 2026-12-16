/**
 * Feeders in the last band of open water. The three shoal types have different
 * silhouettes even at a distance: a silver shoal, a hanging curtain of combs,
 * or a loose flight of squid. No screen-space markers or unlit sprites.
 */
import {sculpture} from './expansion-wildlife.js';
import {roundHeightAt} from './round-terrain.js';
import {DIVE_CIRCLE} from './dive-bounds.js';
import {getDiveCondition} from './dive-conditions.js';
import {waterGLSL,bindWater} from './water.js';

const {cos,sin,min,max,sqrt,hypot,PI,atan2}=Math,TAU=PI*2;
const sat=x=>max(0,min(1,x));
const smooth=t=>sat(t)**2*(3-2*sat(t));
const LANTERN=0,COMB=1,SQUID=2;

// Firefly squid exchange two soft pulses on the *simulation* clock. Pausing
// or opening the shutter holds precisely the same phase as the drawn tissue.
export function squidFlash(t,conditionId='clear'){
  if(conditionId!=='blackwater'||!Number.isFinite(t))return 0;
  const beat=(t%12+12)%12;
  return max(smooth((.97-Math.abs(beat-2.2))/.49),
             smooth((.85-Math.abs(beat-4.32))/.43));
}
const fish=[
  {id:'trail-lantern',name:'Lanternfish',radius:.49,shape:lanternfish},
  {id:'trail-comb',name:'Comb jelly',radius:1.13,shape:combJelly},
  {id:'trail-squid',name:'Firefly squid',radius:.73,shape:squid}
];
const hue=[
  [[32,212,208],[92,248,225],[173,255,241],[44,158,202]],
  [[134,118,244],[212,159,250],[98,212,251],[126,141,233]],
  [[232,108,46],[254,174,83],[252,225,151],[74,189,203]]
];
const paint=[[5,9,18],[34,64,83],[220,233,242],[242,191,113],
             [99,128,177],[184,199,230],[167,81,49],[242,161,94]];
const skin=(u,n)=>[.012+.976*u,.33-.317*n];
const fin=(u,v)=>[.02+.96*u,.685+.134*v];
const tint=i=>()=>[(i+.5)/8,.89];
const glow=i=>()=>[(i+.5)/4,.97];

// The UV strip at v >= .94 is reserved for luminous organs in BOTH renderers.
// A fine broken nacre band keeps the blue and silver flanks legible by lamp.
function pigment(type) {
  const width=256,height=128,data=new Uint8ClampedArray(width*height*4);
  let seed=18392;
  for(let j=0,k=0;j<height;j++)for(let i=0;i<width;i++,k+=4){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const u=i/width,v=j/85,noise=(seed/4294967296-.5)*15;
    let r,g,b;
    if(j>=120&&type===COMB){
      // A comb is not a flat neon stripe: hundreds of moving hairs catch
      // the light in fine iridescent bars along each meridian.
      const violet=.5+.5*sin(14*u+2.7*sin(4*u));
      const cilia=.48+.43*cos(PI*32*u)**4+.06*cos(PI*7*u);
      r=(48+139*violet)*cilia;g=(195-98*violet)*cilia;b=250*cilia;
    }else if(j>=120)[r,g,b]=hue[type][i>>6];
    else if(j>=108)[r,g,b]=paint[i>>5];
    else if(j>=85){
      const rays=12*cos(u*127+.13*j)+noise+1.75*(j-85);
      if(type===SQUID){r=192+rays;g=92+rays;b=61+rays;}
      else {r=65+rays;g=139+rays;b=167+rays;}
    } else if(type===LANTERN){
      const flank=56*Math.exp(-((v-.506-.036*cos(9*u))**2)*370);
      const scale=8*cos(.83*i+PI*((j>>2)%2))*cos(.77*j)+noise+flank;
      r=30+119*v+scale;g=66+143*v+scale;b=90+122*v+scale;
    } else if(type===COMB){
      const rib=13*sin(6*u+19*v)+24*cos(11*u+17*v)+.4*noise
        +15*sat(cos(32*v+8*u))**12+6*sin(70*u+27*v);
      r=91+rib;g=105+65*v+rib;b=168+51*v+rib;
    } else {
      const marks=sat((cos(i*.29+sin(j*.42))*cos(.51*j+sin(i*.27))-.42)*4);
      const amber=noise+8*cos(12*u+23*v)-66*marks;
      r=183+65*v+amber;g=66+113*v+amber;b=46+99*v+amber;
    }
    data[k]=r;data[k+1]=g;data[k+2]=b;data[k+3]=255;
  }
  return {width,height,data};
}

function eye(s,side,x,y,z,r,iris){
  s.egg([side*x,y,z],[r*.72,r,r*1.02],tint(iris),0,0,5,8,.21);
  s.egg([side*(x+.4*r),y,z],[r*.46,r*.77,r*.74],tint(0),0,0,5,8,.1);
  s.egg([side*(x+.81*r),y+.24*r,z+.21*r],[.09*r,.15*r,.15*r],tint(2),0,0,3,5,.1);
}

// +Z leads; the forked tail, keel, silvery iris and suborbital light are
// separate geometry, so the flash is hidden correctly on the far flank.
function lanternfish(){
  const s=sculpture(),{point,sweep,egg}=s;
  const width=[.004,.051,.071,.073,.069,.062,.053,.042,.032,.022,.014,.01];
  const height=[.006,.071,.106,.117,.112,.099,.084,.066,.049,.032,.021,.017];
  const z=i=>.37-.055*i;
  sweep(11,10,(u,v,i)=>{
    const a=TAU*v;
    point([width[i]*sin(a),height[i]*cos(a),z(i)],skin(u,cos(a)),0,0,.88+.12*cos(a),.29);
  });
  sweep(8,2,(u,v)=>{
    const h=2*u-1;
    point([.006*v*sin(6*u),h*(.016+.101*v),-.226-v*(.092+.097*h*h)],fin(u,v));
  },false);
  for(const side of [-1,1]){
    // Offset the anal and dorsal fins along the back.
    sweep(4,2,(u,v)=>{
      const t=(side>0?4:6)+u*3;
      point([0,side*(.078-.037*u+(side<0?-.022:0)+.078*v*sin(PI*u)),
        z(t)-.073*v*sin(PI*u)],fin(u,v));
    },false);
    sweep(4,1,(u,v)=>{
      point([side*(.065+.071*v*sin(PI*u)),-.015-.058*u,.2-.102*v*sin(PI*u)],fin(u,v));
    },false);
    eye(s,side,.051,.026,.263,.045,2);
    egg([side*.058,-.033,.256],[.011,.018,.036],glow(2),0,0,3,6);
    for(let i=3;i<11;i++){
      const r=.018-.001*(i-3);
      egg([side*width[i]*.9,-height[i]*.446,z(i)],[.009,r*.78,r],glow(i%2),0,0,3,5);
    }
  }
  return s.finish();
}

function combJelly(){
  const {point,sweep,tube,finish}=sculpture();
  const width=u=>.236*(.93-.12*u)*sin(PI*u)**.57;
  const y=u=>.505-.807*u;
  sweep(16,24,(u,v)=>{
    const a=TAU*v,r=width(u)*(.921+.061*cos(8*a));
    point([r*sin(a),y(u),r*cos(a)],skin(u,.87*cos(4*a)),0,0,.96,.18);
  });
  // Paired rows of fused cilia run over eight ribs. Their staggered colours
  // and regular gaps read as moving iridescence as the animal rocks.
  for(let k=0;k<8;k++){
    const a=k*PI/4;
    sweep(20,2,(u,v,i)=>{
      const q=.045+.899*u,angle=a+.088*sin(PI*q*2)+.202*(v-.5);
      const wave=.014*sin(PI*v)+.003*cos(i*PI);
      const r=width(q)+wave;
      point([r*sin(angle),y(q),r*cos(angle)],[.014+.885*u+.012*k,.972],0,0,1,.17);
    },false);
  }
  for(const side of [-1,1]){
    // Oral lobes flare below the bell, framing the two flowing tentilla.
    sweep(8,5,(u,v)=>{
      const a=(v-.5)*1.74,h=.079+.12*sin(2.54*u)+.023*sin(7*u+side);
      point([side*h*cos(a),-.144-.226*u*(1-.24*cos(5*v)),h*sin(a)],
        skin(.72+.26*u,.72*cos(8*v)),0,0,.92,.2);
    },false);
    tube(u=>[side*(.112+.067*sin(8*u)+.082*u),-.19-.797*u,.076*sin(9*u+side)*u],
      u=>.016*(1-.78*u),tint(5),17,5,1);
    for(let j=1;j<7;j++){
      const q=j/8,x=side*(.112+.067*sin(8*q)+.082*q),z=.076*sin(9*q+side)*q;
      tube(u=>[x+side*(.107-.007*j)*u,-.19-.797*q-.104*u*u,z+u*.036],
        u=>.008*(1-.88*u),glow((j+1)%4),3,3,1,()=>q);
    }
  }
  return finish();
}

function squid(){
  const s=sculpture(),{point,sweep,tube,egg}=s;
  // A pointed mantle leads the jet; paired fins travel down its edges.
  const r=u=>.012+.1*sin(PI*.72*u)**.73;
  sweep(16,12,(u,v)=>{
    const a=v*TAU;
    point([r(u)*sin(a),r(u)*cos(a)*.83,.51-.554*u],skin(u,cos(a)),0,0,.89+.1*cos(a),.28);
  });
  egg([0,0,-.113],[.102,.086,.12],(u,v)=>skin(.45+.45*u,.77*cos(TAU*v)),0,0,6,10);
  for(const side of [-1,1]){
    sweep(11,4,(u,v)=>{
      const q=.076+.766*u,h=sin(PI*u)**.72;
      point([side*(.82*r(q)+.161*v*h),.014*v*sin(9*u),.51-.554*q-.056*v*h],fin(u,v),2,v);
    },false);
    eye(s,side,.082,.008,-.119,.055,3);
    egg([side*.099,-.048,-.129],[.024,.014,.041],glow(3),0,0,3,6);
    for(let i=1;i<=6;i++){
      const q=.125*i;
      egg([side*r(q)*.91,-r(q)*.34,.51-.554*q],[.014,.014,.021],glow(i%2),0,0,3,5);
    }
    // Lateral photophores are sheathed inside the mantle between pulses.
    // When the entire shoal signals, a pair of luminous bands flare out
    // against the flanks. Real geometry shares the usual depth/occlusion
    // path in the GPU, software preview and the full-resolution camera.
    sweep(18,3,(u,v)=>{
      const q=.074+.843*u, angle=(v-.5)*1.16-.27;
      const radius=r(q)*1.036;
      point([side*radius*cos(angle),.83*radius*sin(angle),.51-.554*q],
        [.53+.16*v,.97],3,u);
    },false);
  }
  // Eight arms and two longer, flared feeding clubs.
  for(let i=0;i<10;i++){
    const a=i<8?i*PI/4:i===8?1.86:-1.86,club=i>=8;
    const length=club?.447:.216+.052*sin(i*3.5);
    const path=u=>[(.056+u*(club?.118:.041)+.025*sin(8*u+a)*u)*sin(a),
      (.051+.026*u)*cos(a)-.056*u*u+.031*u*sin(5*u+i),-.177-length*u];
    tube(path,u=>club?.012+.013*sat((u-.78)*5):.021*(1-.87*u),tint(i%2?7:6),7,5,1);
    if(club)egg(path(1),[.024,.022,.041],glow(2),1,1,3,5);
  }
  return s.finish();
}

function articulate(type,t,base,pos,flash) {
  for(let j=0,k=0;j<pos.length;j+=3,k+=2){
    let x=base.pos[j],y=base.pos[j+1],z=base.pos[j+2];
    const group=base.links[k],w=base.links[k+1];
    if(type===LANTERN){
      const bend=sat((.23-z)*1.56);
      x+=.112*bend*bend*sin(6.3*t+7*z);
    }else if(type===COMB){
      const phase=1.7*t+3*y;
      if(group===1){
        x+=w*(.096*cos(phase)+.039*sin(7*y+1.1*t));
        z+=w*.096*sin(phase);
      }else{
        const pulse=1+.034*sin(phase);
        x*=pulse;z*=pulse;
      }
    }else if(group===1){
      x+=.081*w*w*sin(2.51*t+8*z);
      y+=.056*w*w*cos(3.13*t+7*z);
    }else if(group===2)y+=.059*w*sin(4.7*t+11*z);
    else if(group===3){
      const bloom=flash>0?smooth((flash*.96+.22*sin(PI*w)-.26)*1.75):0;
      const size=.67+.37*bloom;
      x*=size;y*=size;
    }
    pos[j]=x;pos[j+1]=y;pos[j+2]=z;
  }
}

export function trailMaterial(B,scene,kind,atlas){
  const vertexSource=`
    precision highp float;
    attribute vec3 position,normal;
    attribute vec2 uv,dermis;
    uniform mat4 viewProjection;
    #include<instancesDeclaration>
    varying vec3 vP,vN;
    varying vec2 vUV,vSkin;
    void main(){
      #include<instancesVertex>
      vec4 p=finalWorld*vec4(position,1.);
      vP=p.xyz;vN=mat3(finalWorld)*normal;
      vUV=uv;vSkin=dermis;
      gl_Position=viewProjection*p;
    }`;
  const fragmentSource=`
    precision highp float;
    varying vec3 vP,vN;
    varying vec2 vUV,vSkin;
    uniform sampler2D pigment;
    ${waterGLSL}
    void main(){
      vec3 n=vN*inversesqrt(max(dot(vN,vN),1.e-12));
      if(dot(wEye-vP,n)<0.)n=-n;
      vec3 tissue=texture2D(pigment,vUV).rgb;
      float pulse=.74+.15*step(.5,vUV.x)*sin(2.2*wFrame.x+vP.y*11.+vP.x*.9);
      vec3 light=tissue*step(.94,vUV.y)*pulse;
      gl_FragColor=vec4(waterShadeGlow(tissue,n,vP,vSkin.y,vSkin.x,light),1.);
    }`;
  const mat=new B.ShaderMaterial(kind.name+' / living light',scene,{vertexSource,fragmentSource},{
    attributes:['position','normal','uv','dermis'],uniforms:['world','viewProjection'],samplers:['pigment']
  });
  const tex=B.RawTexture.CreateRGBATexture(new Uint8Array(atlas.data.buffer),atlas.width,atlas.height,
    scene,true,false,B.Texture.TRILINEAR_SAMPLINGMODE);
  tex.wrapU=tex.wrapV=B.Texture.CLAMP_ADDRESSMODE;
  mat.setTexture('pigment',tex);
  mat.backFaceCulling=false;
  bindWater(B,scene,mat);
  return {mat,tex};
}

// One mutable vertex stream and one compact set of visible matrices per
// species. The common computer/Canvas path reads these exact positions.
function batch(B,scene,type,capacity){
  const kind=fish[type],base=kind.shape(),atlas=pigment(type);
  const pos=base.pos.slice(),normals=new Float32Array(pos.length);
  let matrices=new Float32Array(16*max(1,capacity));
  const strip=atlas.width*120*4, original=atlas.data.slice(strip);
  const mesh=new B.Mesh(kind.name+' · twilight current',scene);
  mesh.setVerticesData('position',pos,true);
  mesh.setVerticesData('normal',normals,true);
  mesh.setVerticesData('uv',base.uv);
  mesh.setVerticesData('dermis',base.skin,false,2);
  mesh.setIndices(base.idx);
  mesh.isPickable=false;
  mesh.alwaysSelectAsActiveMesh=true;
  mesh.doNotSyncBoundingInfo=true;
  mesh.thinInstanceSetBuffer('matrix',matrices,16,false);
  mesh.metadata={wildlife:true,id:kind.id,skin:base.skin,canvas:atlas,matrices,count:0,radius:kind.radius*1.35};
  let gpu=null;
  if(!scene.metadata?.software&&!(scene.getEngine() instanceof B.NullEngine)){
    gpu=trailMaterial(B,scene,kind,atlas);
    mesh.material=gpu.mat;
  }
  mesh.setEnabled(false);
  let stamp=-Infinity;
  function configure(n,glow){
    // A changed tide reuses the same three mesh/material pairs. Grow the
    // instance buffers on demand; a smaller survey just draws fewer copies.
    if(n*16>matrices.length){
      matrices=new Float32Array(n*16);
      mesh.thinInstanceSetBuffer('matrix',matrices,16,false);
      mesh.metadata.matrices=matrices;
    }
    mesh.metadata.count=0;
    mesh.thinInstanceCount=0;
    mesh.setEnabled(false);
    stamp=-Infinity;
    // Only the photophore strip changes. Preserve skin pigment, markings
    // and the original strip so switching conditions never compounds a tint.
    for(let i=0;i<original.length;i+=4){
      for(let j=0;j<3;j++)atlas.data[strip+i+j]=original[i+j]*glow;
    }
    gpu?.tex.update(new Uint8Array(atlas.data.buffer));
  }
  function flush(t,lite,flash){
    const count=mesh.metadata.count;
    mesh.setEnabled(count>0);
    mesh.thinInstanceCount=count;
    if(!count)return;
    mesh.thinInstanceBufferUpdated('matrix');
    const interval=type===SQUID&&flash>0?0:this.nearest>28?.1:this.nearest>14?.05:lite?.034:0;
    if(t===stamp||(t>stamp&&t-stamp<interval))return;
    stamp=t;
    articulate(type,t,base,pos,flash);
    B.VertexData.ComputeNormals(pos,base.idx,normals,{useRightHandedSystem:true});
    mesh.updateVerticesData('position',pos,false,false);
    mesh.updateVerticesData('normal',normals,false,false);
  }
  function dispose(){
    mesh.dispose();
    gpu?.mat.dispose();
    gpu?.tex.dispose();
  }
  return {mesh,flush,configure,dispose,nearest:Infinity};
}

// Shoals differ in both size and spacing. A small neighbouring species
// sometimes crosses the next gap rather than repeating a row of copies.
function community(B,station,capacity){
  const type=station.shoal==='lantern'?LANTERN:station.shoal==='comb'?COMB:SQUID;
  const {x,z,index,offshoot,progress=0}=station;
  const phase=(.317*x+.133*z+2.38*index);
  const side=cos(phase)<0?-1:1;
  const nervous=smooth((progress-.82)/.18);
  const density=(offshoot?.53:1)*(1-.45*nervous);
  const count=max(2,Math.round(([10,4,6][type]+sin(phase)*1.4)*density));
  const members=[];
  function add(species,i,n,companion){
    const kind=fish[species],j=i+(companion?19:0);
    const f=phase+2.399963*j;
    const spread=sqrt(i/n);
    const anchor=!i&&!companion;
    const scale=anchor?1.17:.87+.19*sin(3.18*f)+.08*cos(2.3*f);
    const cross=cos(2.4*j)*spread*(species===COMB?3.81:3.34);
    const forward=sin(2.4*j)*spread*3.74;
    const vertical=spread*(species===COMB?2.11:1.42)*sin(1.29*j+phase*.31);
    const position=new B.Vector3();
    const contact={id:kind.id,name:kind.name,station,position,x:0,y:0,z:0,radius:kind.radius*scale};
    // Keep the greeter inside the initial reticle, even in portrait.
    const greeter=anchor&&!index;
    const reach=greeter?.235:anchor && station.forager?.55:1.32+.48*sin(1.726*f);
    members.push({contact,species,scale,reach,f,greeter,escape:0,
      lite:i<Math.ceil(n*.54),along:forward+(companion?9.2:0),
      cross:cross+(companion?-side*(index?2.4:5.1):0),vertical:vertical+(companion?.7:0),
      turn:cross>0?1:cross<0?-1:side,lag:i*.17+sin(f)*.23});
    ++capacity[species];
  }
  for(let i=0;i<count;i++)add(type,i,count,false);
  if(!offshoot&&progress<.82){
    const visitor=(type+(sin(phase*2)>.05?1:2))%3;
    const extra=visitor===LANTERN?3:visitor===SQUID?2:1;
    for(let i=0;i<extra;i++)add(visitor,i,extra,true);
  }
  return {station,phase,side,nervous,members};
}

export function buildTrailSwimmers(B,scene,stations){
  const capacity=[0,0,0];
  let groups=stations.map(station=>community(B,station,capacity));
  const batches=capacity.map((n,type)=>batch(B,scene,type,n));
  const meshes=batches.map(b=>b.mesh),contacts=[];
  const rot=B.Quaternion.Identity(),size=new B.Vector3(),matrix=new B.Matrix();
  let lite=false,condition=getDiveCondition();
  function setStations(points,id){
    condition=getDiveCondition(id);
    capacity.fill(0);
    groups=points.map(station=>community(B,station,capacity));
    contacts.length=0;
    for(let i=0;i<batches.length;i++)batches[i].configure(capacity[i],condition.glow);
  }
  function update(t,dt,camera,scatter=0){
    const eye=camera?.position??camera??scene.activeCamera?.position;
    const range=lite?49:71;
    const step=min(.15,max(0,dt??1/60));
    contacts.length=0;
    for(const b of batches){b.mesh.metadata.count=0;b.nearest=Infinity;}
    for(const group of groups){
      const {station:s,phase,side,nervous,members}=group;
      if(!eye||hypot(eye.x-s.x,eye.y-s.y,eye.z-s.z)>range+17){
        for(const m of members)m.escape=0;
        continue;
      }
      const {dx,dz}=s;
      const heading=atan2(dx,dz);
      // The last two Amber groups feel the same oncoming pressure wave as
      // Glassjaw's escorts. They split to either side and fold back toward
      // the diver, then rejoin once it has passed. No camera-facing trick.
      const part=s.route==='northeast' && !s.offshoot && s.progress>.9 ? sat(scatter) : 0;
      for(const m of members){
        if(lite&&!m.lite)continue;
        const {contact:c,species:type,f,lag,reach}=m;
        const drifter=type===COMB;
        const a=phase+t*(drifter?.26:type===LANTERN?.56:.42)+lag;
        const jet=type===SQUID?sin(2.66*t+lag):0;
        const flight=part*(drifter?.29:1);
        const cross=m.cross+reach*cos(a)*side+flight*m.turn*(6.4+1.55*sin(f));
        const along=m.along+reach*1.36*sin(a)+.23*jet-flight*(2.75+cos(f));
        const x=s.x+dx*along+dz*cross,z=s.z+dz*along-dx*cross;
        let y=s.y+m.vertical+(.38*sin(a+f)+.19*cos(t*.87+f))*(m.greeter?.29:1);
        const near=hypot(x-eye.x,y-eye.y,z-eye.z);
        if(near>range){m.escape=0;continue;}
        // When approached, the front of the shoal peels away up-current.
        // Measure from its resting orbit, not the displaced fish, so the
        // response never chatters as a swimmer is crossing the threshold.
        const alarm=smooth((5.8+2*nervous-near)*.24);
        const flinch=nervous*smooth((sin(1.58*t+phase+lag)-.49)*2.1);
        const target=max(alarm,.72*flinch)*(drifter?.27:1);
        m.escape+=(target-m.escape)*(1-Math.exp(-step*(target>m.escape?4.2:1.13)));
        const escape=m.escape,divert=m.turn*escape*(1.22+.61*cos(f));
        const dart=escape*(3.3+sin(f));
        let px=x+dx*dart+dz*divert,pz=z+dz*dart-dx*divert;
        y+=escape*.84*sin(f*2.01)+flight*1.74*cos(2.3*f);
        const rx=px-DIVE_CIRCLE.x,rz=pz-DIVE_CIRCLE.z;
        const radius=hypot(rx,rz),limit=DIVE_CIRCLE.radius-c.radius-.3;
        if(radius>limit){
          px=DIVE_CIRCLE.x+rx*limit/radius;
          pz=DIVE_CIRCLE.z+rz*limit/radius;
        }
        y=min(-1.6,max(y,roundHeightAt(px,pz)+c.radius+1.85));
        const at=c.position;
        at.set(px,y,pz);
        c.x=px;c.y=y;c.z=pz;
        contacts.push(c);
        const orbit=1-.74*escape;
        const turn=drifter?f+.33*t:atan2(-side*sin(a)*orbit+(.69*escape+3.1*flight)*m.turn,
          1.36*cos(a)*orbit+1.68*escape-1.72*flight);
        const pitch=drifter?.17*sin(a):-.16*cos(a+f)-.08*jet;
        const roll=drifter?.22*cos(a):.11*sin(a-f)+.17*divert;
        B.Quaternion.RotationYawPitchRollToRef(heading+turn+.054*sin(5*t+f),pitch,roll,rot);
        size.setAll(m.scale);
        B.Matrix.ComposeToRef(size,rot,at,matrix);
        const b=batches[type],meta=b.mesh.metadata;
        matrix.copyToArray(meta.matrices,16*meta.count++);
        b.nearest=min(b.nearest,near);
      }
    }
    const flash=squidFlash(t,condition.id);
    for(const b of batches)b.flush(t,lite,flash);
  }
  function setQuality(mode){lite=mode==='lite';}
  function dispose(){for(const b of batches)b.dispose();contacts.length=0;}
  return {update,setStations,setQuality,dispose,contacts,meshes};
}
