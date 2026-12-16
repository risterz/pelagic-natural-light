/**
 * The Drowned Reach | bathymetry, benthic garden, limestone gates and wreck
 * Units are metres; the waterline is y = 0. All meshes are generated once,
 * baked in world space, then batched in sectors for inexpensive culling.
 */
import {waterGLSL,bindWater} from './water.js';
import {substrate} from './assets/terrain/substrate.js';
import {habitatBendGLSL} from './realism-habitats.js';

const TAU = Math.PI * 2, {abs, min, max, floor, sin, cos, exp, sqrt, hypot} = Math;
const clamp = (n,l=0,h=1) => max(l,min(h,n));
const mix = (a,b,t) => a+(b-a)*t;
function smooth(l,h,v) { const t=clamp((v-l)/(h-l)); return t*t*(3-2*t); }
const bell = (x,z) => exp(-(x*x+z*z));
function hash(x,z) {
  let h = Math.imul(374761393,x) + Math.imul(668265263,z);
  h = Math.imul(h^(h>>>13),1274126177);
  return ((h^(h>>>16))>>>0)/4294967296;
}
function noise(x,z,wrap=0) {
  const u=floor(x),v=floor(z),a=smooth(0,1,x-u),b=smooth(0,1,z-v);
  const x0=wrap?u%wrap:u,x1=wrap?(u+1)%wrap:u+1;
  const z0=wrap?v%wrap:v,z1=wrap?(v+1)%wrap:v+1;
  return mix(mix(hash(x0,z0),hash(x1,z0),a),mix(hash(x0,z1),hash(x1,z1),a),b);
}
function generator(seed) {
  return function rnd(low=0,high=1) {
    seed = (Math.imul(seed,1664525) + 1013904223)>>>0;
    return low+(high-low)*(seed/4294967296);
  };
}
const reef = (x,z) => bell((x+48)/49,(z-35)/54);
const channel = z => -48+3*sin((z-36)*.13);
const canyon = z => 75+7*sin((z+118)*.059)+.12*(z+118);
const vesselRange = (x,z) => hypot((x-35)*.943+(z+30)*.333,((z+30)*.943-(x-35)*.333)*1.85);

// Relief visible to the navigator as well as to the renderer.
export function heightAt(x,z) {
  const garden = reef(x,z);
  const roughness = (noise(x*.024,z*.024)-.5)*6 + (noise(x*.064,z*.064)-.5)*2.8;
  const rim = abs(x-canyon(z))+(noise(x*.082,z*.054)-.5)*7;
  const pit = smooth(-46,-102,z) * (.51*smooth(44,22,rim)+.49*smooth(28,15,rim));
  const ridge = garden * (4.4*bell((x-channel(z)-11)/7,(z-43)/22)
    + 4.8*bell((x-channel(z)+13)/7,(z-39)/20)
    + 3.6*bell((x+45)/13,(z-7)/9));
  const coast = 3.6*bell((x-80)/40,(z-60)/50)+4.8*bell((x+141)/26,(z+30)/35);
  const h = -39 + .152*z + 14.7*garden + ridge + roughness + coast - pit*35
    + .32*sin(x*.37+cos(z*.18))*sin(z*.56) + .7*(noise(x*.27,z*.27)-.5);
  // A shallow scour around the keel keeps the hold and propeller clear.
  const bed = -37.24 + .14*sin(x*.43)+.11*cos(z*.94)+.14*noise(x,z);
  return clamp(mix(bed,h,smooth(19,37,vesselRange(x,z))),-105,-8.3);
}

const C = new Map();
function col(hex,s=1) {
  if(!C.has(hex)) {
    const l=x=> x<=.04045?x/12.92:((x+.055)/1.055)**2.4;
    C.set(hex,[l(((hex>>16)&255)/255),l(((hex>>8)&255)/255),l((hex&255)/255)]);
  }
  const a=C.get(hex); return s===1?a:[a[0]*s,a[1]*s,a[2]*s];
}
const scale = (a,s) => [a[0]*s,a[1]*s,a[2]*s];
const tint = (a,b,f) => [mix(a[0],b[0],f),mix(a[1],b[1],f),mix(a[2],b[2],f)];
const add = (a,b) => [a[0]+b[0],a[1]+b[1],a[2]+b[2]];
const sub = (a,b) => [a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const move = (a,x,y,z) => [a[0]+x,a[1]+y,a[2]+z];
function unit(a) { return scale(a,1/(hypot(...a)||1)); }
function cross(a,b) { return [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]; }

// One packed vertex payload per material. X: substrate (sand through metal);
// Y: current response of foliage; Z: bioluminescence.
class Batch {
  constructor(name) { this.name=name; this.p=[]; this.c=[]; this.a=[]; this.i=[]; }
  point(p,c,m=0,w=0,e=0) {
    this.p.push(p[0],p[1],p[2]); this.c.push(c[0],c[1],c[2]);
    this.a.push(m,w,e); return this.p.length/3-1;
  }
  quad(a,b,c,d) { this.i.push(a,b,d,b,c,d); }
  face(a,b,c,d,color,m=0,e=0) {
    const n=this.point(a,color,m,0,e);
    this.point(b,color,m,0,e);this.point(c,color,m,0,e);this.point(d,color,m,0,e);
    this.quad(n,n+1,n+2,n+3);
  }
  link(i,j,n) {
    for(let k=0;k<n;k++){const next=(k+1)%n; this.quad(i+k,i+next,j+next,j+k);}
  }
  // Cylinders use a right-handed tangent basis; lathed shells advance in
  // ascending y around the x/z plane, so their winding is the opposite.
  lathe(i,j,n) {
    for(let k=0;k<n;k++){const next=(k+1)%n; this.quad(i+k,j+k,j+next,i+next);}
  }
  tube(a,b,r0,r1,c0,c1=c0,n=6,m=0,e=0) {
    const d=unit(sub(b,a)), u=unit(cross(d,abs(d[1])<.87?[0,1,0]:[0,0,1])), v=cross(d,u);
    const i=this.p.length/3;
    for(let s=0;s<=1;s++) {
      const r=s?r1:r0, p=s?b:a, c=s?c1:c0;
      for(let j=0;j<n;j++){
        const t=j*TAU/n, h=r*cos(t), k=r*sin(t);
        this.point(move(p,h*u[0]+k*v[0],h*u[1]+k*v[1],h*u[2]+k*v[2]),c,m,0,e);
      }
    }
    this.link(i,i+n,n);
  }
  cap(center,normal,r,c,n=10,m=0,e=0) {
    const u=unit(cross(normal,abs(normal[1])<.87?[0,1,0]:[0,0,1])), v=cross(normal,u);
    const i=this.point(center,c,m,0,e);
    for(let j=0;j<n;j++){
      const t=j*TAU/n;
      this.point(add(center,add(scale(u,r*cos(t)),scale(v,r*sin(t)))),c,m,0,e);
      this.i.push(i,i+1+j,i+1+(j+1)%n);
    }
  }
  block(p,x,y,z,c,m=0) {
    const a=sub(p,add(x,add(y,z))), b=add(a,scale(x,2)), d=add(a,scale(y,2)), f=add(b,scale(y,2));
    const t=scale(z,2),a2=add(a,t),b2=add(b,t),d2=add(d,t),f2=add(f,t);
    this.face(a,d,f,b,c,m);this.face(a2,b2,f2,d2,c,m);
    this.face(a,a2,d2,d,scale(c,.85),m);this.face(b,f,f2,b2,scale(c,.85),m);
    this.face(d,d2,f2,f,c,m);this.face(a,b,b2,a2,scale(c,.65),m);
  }
  mesh(B, scene, material, atlas) {
    const mesh=new B.Mesh(this.name,scene);
    const p=new Float32Array(this.p), m=new Float32Array(this.a);
    const c=new Float32Array(p.length/3*4);
    const normals=new Float32Array(p.length);
    const indices=p.length/3>65535?new Uint32Array(this.i):new Uint16Array(this.i);
    B.VertexData.ComputeNormals(p,indices,normals,{useRightHandedSystem:true});
    for(let i=0,j=0;i<p.length;i+=3,j+=4) {
      c[j]=this.c[i];c[j+1]=this.c[i+1];c[j+2]=this.c[i+2];c[j+3]=1;
      if(normals[i]===0 && normals[i+1]===0 && normals[i+2]===0)normals[i+1]=1;
    }
    this.p=this.c=this.i=this.a=null;
    mesh.setVerticesData('position',p,false,3);
    mesh.setVerticesData('normal',normals,false,3);
    mesh.setVerticesData('marine',m,false,3);
    mesh.setIndices(indices);
    // The fourth colour component carries baked solar visibility, not opacity.
    // The GPU buffer is uploaded once, after both depth lattices are evaluated.
    mesh.hasVertexAlpha=false;
    mesh.metadata={kind:'terrain', natural:atlas};
    mesh.material=material;
    mesh.isPickable=false;
    return {mesh,p,c,normals,indices};
  }
}

const vertexSource=`
precision highp float;
attribute vec3 position;
attribute vec3 normal;
attribute vec4 color;
attribute vec3 marine;
uniform mat4 worldViewProjection;
uniform float benthicTime;
varying vec3 vBentNorm;
varying vec3 vBentPoint;
varying vec4 vBentTint;
varying vec3 vBentType;
${habitatBendGLSL}
void main() {
  vec3 p=position;
  if (marine.y>.003) p.xz+=marine.y*habitatBend(p,benthicTime);
  vBentNorm=normal;
  vBentPoint=p;
  vBentTint=color;
  vBentType=marine;
  gl_Position=worldViewProjection*vec4(p,1.);
}
`;

function fragmentSource() {
  return `
precision highp float;
varying vec3 vBentNorm;
varying vec3 vBentPoint;
varying vec4 vBentTint;
varying vec3 vBentType;
uniform float benthicTime;
uniform sampler2D stoneField;
uniform sampler2D sandField;
uniform sampler2D oxideField;
uniform sampler2D polypField;
uniform float benthicLite;
${waterGLSL}

// Rock, coral and sediment use actual metre-scale surface gradients, combined
// in world space and projected onto the mesh tangent plane. Vertical faces get
// a vertical texture coordinate rather than a smear of the ground texture.
vec4 benthicMap(sampler2D mapTex,vec3 p,vec3 w,out vec3 slope) {
  vec4 xy=texture2D(mapTex,p.xy);
  vec4 zy=texture2D(mapTex,p.zy);
  vec4 xz=texture2D(mapTex,p.xz);
  vec2 d0=xy.xy*2.-1., d1=zy.xy*2.-1., d2=xz.xy*2.-1.;
  slope=vec3(d0,0.)*w.z+vec3(0.,d1.yx)*w.x+vec3(d2.x,0.,d2.y)*w.y;
  return xy*w.z+zy*w.x+xz*w.y;
}
void main() {
  vec3 p=vBentPoint;
  vec3 toEye=wEye-p;
  float dist=length(toEye);
  vec3 n=vBentNorm*inversesqrt(max(.0001,dot(vBentNorm,vBentNorm)));
  if(dot(n,toEye)<0.) n=-n;
  vec3 w=n*n; w*=w;
  w/=max(.0001,w.x+w.y+w.z);
  vec3 slope=vec3(0.), fine=vec3(0.);
  vec3 albedo=sqrt(max(vBentTint.rgb,vec3(0.)));
  float ao=vBentTint.a;
  float kind=vBentType.x;
  float rough=.82;
  float closer=(1.-smoothstep(12.,35.,dist))*(1.-benthicLite*.75);
  if(kind<.5) {
    vec4 stone=benthicMap(stoneField,p*.23,w,slope);
    vec4 grit=benthicMap(stoneField,p*1.19+vec3(.34,.29,.45),w,fine);
    float tone=stone.z-.5;
    float lichen=smoothstep(.57,.91,stone.w+.33*(grit.w-.49));
    float joint=sin(6.9*p.y+5.9*stone.w+2.2*stone.z);
    float exposure=smoothstep(-53.,-14.,p.y);
    vec3 algae=mix(vec3(.105,.157,.175),vec3(.302,.366,.203),exposure);
    vec3 rock=mix(albedo,algae,.59*lichen);
    vec3 crust=mix(vec3(.302,.196,.154),vec3(.566,.382,.315),grit.w);
    float cover=smoothstep(.52,.78,stone.z-.21*stone.w+.28*grit.z);
    rock=mix(rock,crust,.84*cover*exposure);
    rock*=.99+1.04*tone+.92*(grit.z-.5)*closer-.105*smoothstep(.48,1.,joint);
    slope+=fine*.94*closer;
    float sand=smoothstep(.12,.87,-kind+.52*(stone.w-.5));
    if (sand>.001) {
      vec2 uv=p.xz+vec2(.135,.362)*p.y;
      vec4 sandTex=texture2D(sandField,uv*.31);
      vec4 grains=texture2D(sandField,uv*1.83+vec2(.27,.48));
      vec3 dune=vec3(sandTex.x, .5, sandTex.y)*2.-1.;
      dune+=(vec3(grains.x,.5,grains.y)*2.-1.)*.26*closer;
      vec3 shell=albedo*(1.+.15*tone+.42*(sandTex.z-.5)+.22*(grains.z-.5)*closer);
      shell=mix(shell,vec3(.41,.32,.195),.18*lichen*(1.-sand*.79));
      rock=mix(rock,shell,sand);
      slope=mix(slope,.69*dune,sand);
    }
    albedo=rock;
    rough=.82+.115*stone.w-.085*lichen;
    ao*=1.-.27*(1.-sand)*smoothstep(.67,.95,1.-stone.z);
  } else if (kind>1.5 && kind<2.5) {
    vec4 plate=benthicMap(oxideField,p*.42,w,slope);
    vec4 scale=benthicMap(oxideField,p*1.91+vec3(.29,.13,.17),w,fine);
    float oxide=smoothstep(.43,.91,plate.w+.35*(scale.w-.5));
    vec3 rust=mix(vec3(.242,.137,.106),vec3(.559,.312,.147),scale.z);
    float patina=smoothstep(.32,.83,plate.z+.34*scale.z-.26*plate.w);
    vec3 base=mix(albedo,rust,.69*oxide);
    base=mix(base,vec3(.173,.263,.212),patina*.39);
    albedo=base*(1.06+.65*(plate.z-.5)+.48*(scale.z-.5)*closer);
    slope+=fine*.84*closer;
    rough=.55+oxide*.35+.06*scale.w;
    ao*=1.-.28*smoothstep(.62,.87,1.-plate.z);
  } else {
    vec4 polyps=benthicMap(polypField,p*1.4,w,slope);
    vec4 tissue=benthicMap(stoneField,p*.57,w,fine);
    albedo*=1.+.59*(polyps.z-.53)*closer+.30*(tissue.z-.5);
    if(kind>2.5) {
      float ridge=sin(47.*(tissue.w+.07*polyps.w+.11*p.y));
      albedo*=.78+.27*smoothstep(-.66,.74,ridge);
      slope+=.65*fine*ridge;
    } else if(vBentType.y>.002) {
      slope*=.23;
      albedo*=.92+.12*tissue.w;
    }
    rough=.72+.14*(polyps.w-.5);
    slope*=.76*closer;
  }
  n=normalize(n+slope-n*dot(n,slope));
  float pulse=.87+.13*sin(1.37*benthicTime+p.x*.83+p.y*.68);
  vec3 glow=albedo*pulse*vBentType.z*(vBentType.z>.36 ? .72 : .22);
  gl_FragColor=vec4(waterShadeGlow(clamp(albedo,.0,1.),n,p,rough,ao,glow),1.);
}
`;
}

function benthicMaterial(B,scene,atlas) {
  const material=new B.ShaderMaterial('Pelagic / carbonate, sediment, living tissue & oxide',scene,
    {vertexSource,fragmentSource:fragmentSource()},
    {attributes:['position','normal','color','marine'],
     uniforms:['worldViewProjection','benthicTime','benthicLite'],
     samplers:['stoneField','sandField','polypField','oxideField']});
  material.backFaceCulling=false;
  material.setFloat('benthicTime',0);
  material.setFloat('benthicLite',0);
  if(!scene.metadata?.software)for(const [key,map] of [['stoneField',atlas.data],['sandField',atlas.sand],['polypField',atlas.coral],['oxideField',atlas.rust]]){
    const tex=B.RawTexture.CreateRGBATexture(map,atlas.width,atlas.height,scene,true,false,B.Texture.TRILINEAR_SAMPLINGMODE);
    tex.name='Pelagic / '+key;
    tex.gammaSpace=false;
    tex.wrapU=tex.wrapV=B.Texture.WRAP_ADDRESSMODE;
    tex.anisotropicFilteringLevel=4;
    material.setTexture(key,tex);
  }
  bindWater(B,scene,material);
  return material;
}

function seabed(batch,x0,z0,size) {
  const N=28, step=size/N;
  for(let i=0;i<=N;i++) for(let j=0;j<=N;j++) {
    const x=x0+j*step,z=z0+i*step,y=heightAt(x,z);
    const slope=abs(heightAt(x+1,z)-y)+abs(heightAt(x,z+1)-y);
    const n=noise(.091*x,.091*z), m=noise(.22*x,.22*z);
    const rocky=clamp(slope*.75-.19+(n-.49)*.8);
    const deep=smooth(-30,-81,y);
    const sand=tint(col(0xd6c399),col(0x42696b),deep);
    const shale=tint(col(0x577c67),col(0x183c53),deep);
    let c=scale(tint(sand,shale,rocky),(.74+.22*m+.28*n));
    const dx=x-35,dz=z+30;
    const keel=bell((.943*dx+.333*dz)/19,(.943*dz-.333*dx)/5.4);
    const arch=bell((x+63)/11,(z-27)/2.7);
    c=scale(c,1.-.78*keel-.38*arch);
    const k=batch.point([x,y,z],c,rocky-1);
    if(i && j)batch.quad(k-N-2,k-1,k,k-N-1);
  }
}

const limestone=[0x698378,0x617772,0x747969,0x9d9574,0x536d64];
const basalt=[0x1e4c53,0x24465a,0x33586c,0x30485e,0x294551];
const coralPalette=[0xce765a,0xbc8461,0xe2a563,0xb95642,0x9d5065,0xe0b890,0x769d85,0xd9816c];
const pick=(rnd,a)=>a[floor(rnd(0,a.length))];

function nodule(b,p,w,h,d,c,rnd,n=9,organic=false,e=0) {
  const phase=rnd(0,TAU), lean=rnd(-.16,.16),shift=rnd(-.16,.16);
  const rings=organic?[[-.8,.48],[-.28,.95],[.28,1],[.73,.72],[.95,.36],[1,.02]]:
    [[-.98,.39],[-.45,.94],[.31,1],[.78,.76],[1,.34]];
  let prev=-1;
  for(let j=0;j<rings.length;j++) {
    const [y,r]=rings[j], base=b.p.length/3;
    for(let k=0;k<n;k++){
      const a=k*TAU/n+phase+j*.116;
      const shelf=sin(a*3+phase)*.097+cos(a*5-phase+y*.72)*.057+.058*sin(y*7.6+phase);
      const v=r*(1+shelf+(organic?0:rnd(-.081,.081)));
      const pt=move(p,w*(cos(a)*v+lean*y),h*(y+sin(a+phase)*.095+(organic?0:rnd(-.078,.078))),d*(sin(a)*v+shift*y));
      const shade=(.73+.29*y)*rnd(.87,1.13);
      const ink=organic?c:tint(c,col(p[1]<-43?0x3b666b:0x819252),max(0,y)*.42);
      b.point(pt,scale(ink,shade),organic?3:0,0,e);
    }
    if(prev>=0)b.lathe(prev,base,n);
    prev=base;
  }
  for(let k=1;k<n-1;k++)b.i.push(prev,prev+k+1,prev+k);
  const first=prev-n*(rings.length-1);
  for(let k=1;k<n-1;k++)b.i.push(first,first+k,first+k+1);
}

function vaseCluster(b,p,r,rnd,deep=false) {
  const count=3+floor(rnd(0,4));
  const body=col(deep?0x225b77:pick(rnd,[0xc07d34,0xa5687e,0x874c65,0xd5784e,0x59867d]));
  const lip=deep?col(0x59fafb):tint(body,col(0xf5ddb6),.62);
  for(let j=0;j<count;j++) {
    const a=TAU*j/count, h=r*rnd(.42,1.3), radius=r*rnd(.092,.173), rx=r*rnd(.09,.5);
    const base=move(p,rx*cos(a),-r*.07,rx*sin(a));
    let prev=-1;
    for(const [y,w,c] of [[-.22,.89,scale(body,.32)],[.40,.78,scale(body,.82)],[.76,1.01,body],[.96,1.03,body],[1.,1.,lip],[1.,.74,lip],[.67,.6,scale(body,.085)]]) {
      const start=b.p.length/3,n=9;
      for(let k=0;k<n;k++){
        const angle=k*TAU/n, bend=y*h*(.33+.08*y);
        const wall=radius*w*(1+.07*sin(3*angle+a)+.037*cos(5*angle+y));
        b.point(move(base,bend*cos(a)+wall*cos(angle),h*y+sin(angle*2+a)*y*radius*.19,bend*sin(a)+wall*sin(angle)),c,1,0,deep&&c===lip?.79:.021);
      }
      if(prev>=0)b.lathe(prev,start,n);
      prev=start;
    }
    for(let k=1;k<8;k++)b.i.push(prev,prev+k+1,prev+k);
  }
}

// The scalloped lighter margins are the new growth on a plating coral.
function plates(b,p,r,rnd) {
  const c=col(pick(rnd,[0xc86848,0xcd8a48,0xbe765d,0x9d5148,0x5eac92,0xb88763]));
  const N=23, tiers=2+floor(rnd(0,3)), angle=rnd(0,TAU);
  const edge=tint(c,col(0xffefc8),.79);
  for(let j=0;j<tiers;j++) {
    const w=r*(1-j*.185), shift=j*.29*r;
    const mid=move(p,cos(angle+j*.51)*shift,.17*r+j*.163*r,sin(angle+j*.51)*shift);
    const phase=rnd(0,TAU), tip=rnd(-.23,.23);
    let prev=-1;
    for(const [rad,height,ink] of [[.09,-.37,scale(c,.32)],[.76,.04,scale(c,.65)],[1,.118,edge],[.93,.14,c],[.54,.06,scale(c,1.06)],[.025,-.02,scale(c,.82)]]) {
      const first=b.p.length/3;
      for(let k=0;k<N;k++){
        const a=k*TAU/N+phase;
        const u=rad*(1+.13*sin(3*a+phase)+.11*cos(a*2+phase)+.066*sin(5*a)+.037*sin(9*a+phase*.4));
        b.point(move(mid,w*u*cos(a),w*(height+u*(.035*sin(5*a+phase)+tip*cos(a))),w*u*sin(a)),ink,1,0,.04);
      }
      if(prev>=0)b.lathe(prev,first,N);
      prev=first;
    }
  }
}

function antlers(b,p,s,rnd,fan=false,deep=false) {
  const base=col(deep?0x26688e:pick(rnd,coralPalette)),tip=deep?col(0x5cf3e5):tint(base,col(0xfff3d2),.57);
  const yaw=fan?rnd(-.64,.64):rnd(0,TAU);
  const x=cos(yaw),z=sin(yaw),n=fan?7:5;
  const root=move(p,0,-s*.13,0),center=move(p,0,s*.22,0);
  b.tube(root,center,.098*s,.072*s,scale(base,.49),base,6,1,.04);
  for(let i=0;i<n;i++){
    const f=i/(n-1)*2-1, a=TAU*i/n;
    const u=fan?x*f:cos(a),v=fan?z*f:sin(a);
    const h=rnd(.49,.93)-(fan?.24*f*f:0),reach=rnd(.32,.62);
    const start=move(center,reach*s*u,.32*s*h,reach*s*v);
    const end=move(start,.23*s*u,h*.55*s,.24*s*v);
    const w=s*rnd(.028,.048)*(fan?.61:1);
    b.tube(center,start,w*1.45,w,base,base,5,1,.05);
    b.tube(start,end,w,w*.44,base,tip,5,1,deep?.55:.07);
    const count=fan?4:3;
    for(let j=0;j<count;j++) {
      const f=(j+.55)/count;
      const off=(j%2===0?-1:1)*rnd(.08,.22), from=tint(start,end,f);
      const out=move(from,(fan?x*off:off*v)*s,s*rnd(.09,.19),(fan?z*off:-u*off)*s);
      const cap=move(out,.025*s*u,s*rnd(.07,.19),.025*s*v);
      b.tube(from,out,w*.61,w*.49,base,base,4,1,.045);
      b.tube(out,cap,w*.52,.003*s,base,tip,4,1,deep?1.4:.13);
    }
  }
}

function fronds(b,p,s,rnd,tall=false) {
  const n=tall?6:9;
  const blade=col(pick(rnd,tall?[0x6c945e,0x629662,0x34755a,0x91a343]:[0x4f945f,0x76ac63,0x3b8266,0x468868]));
  for(let i=0;i<n;i++){
    const a=TAU*i/n+rnd(-.21,.21),u=cos(a),v=sin(a);
    const len=s*rnd(.47,1.22),spread=len*rnd(.14,.63),width=s*(tall?.036:.067), N=tall?8:4;
    let prev=-1;
    for(let j=0;j<=N;j++){
      const f=j/N, h=spread*(f*.74+f*f*.56)+sin(f*7+a)*s*.059;
      const q=move(p,u*h,len*(f-.075*f*f)-s*.07,v*h);
      const roll=a+f*2.75+.39*cos(4.7*f+a), w=.73*width*(.03+.97*sin(Math.PI*f*.99))*(tall?(.89+.21*cos(j*2.35+a)):1);
      const ink=scale(blade,.37+f*.79), current=len*f*f*.17;
      const k=b.point(move(q,-sin(roll)*w,0,cos(roll)*w),ink,1,current);
      b.point(move(q,sin(roll)*w,0,-cos(roll)*w),scale(ink,1.08),1,current);
      if(prev>=0)b.quad(prev,k,k+1,prev+1);
      prev=k;
    }
  }
}

function colony(b,p,s,rnd,type) {
  if(type===0) plates(b,p,s,rnd);
  else if(type===1) vaseCluster(b,p,s,rnd);
  else if(type===2) antlers(b,p,s,rnd);
  else if(type===3) antlers(b,p,s*1.25,rnd,true);
  else if(type===4) nodule(b,p,s*.81,s*.76,s*.77,col(pick(rnd,[0x68b49b,0xbf9c56,0xd8bd6e,0xac7855,0x7faf7c])),rnd,13,true,.031);
  else fronds(b,p,s*1.4,rnd,true);
}

function makeObstacles(B) {
  const list=[];
  function box(p,w,h,d) {
    list.push({min:new B.Vector3(p[0]-w,p[1]-h,p[2]-d),max:new B.Vector3(p[0]+w,p[1]+h,p[2]+d)});
  }
  return {list,box};
}

function scatterSector(b,detail,x0,z0,size,rnd,collide) {
  const xmid=x0+size*.5,zmid=z0+size*.5;
  const center=reef(xmid,zmid), density=.48+center*.86+noise(xmid*.073,zmid*.059)*.56;
  const count=floor(10*density);
  for(let i=0;i<count;i++) {
    const x=x0+rnd(0,size), z=z0+rnd(0,size), y=heightAt(x,z);
    if(vesselRange(x,z)<24 || (reef(x,z)>.46 && abs(channel(z)-x)<6))continue;
    const cold=y<-46;
    const w=rnd(.95,3.55), h=min(-y-4,w*rnd(.29,.89)),d=w*rnd(.66,1.34);
    nodule(b,[x,y-.25,z],w,h,d,col(pick(rnd,cold?basalt:limestone)),rnd,8);
    if(h>1.25)collide([x,y+.25*h,z],w*.68,h*.62,d*.68);
    for(let k=0;k<3;k++){
      const a=rnd(0,TAU), rx=x+cos(a)*w,rz=z+sin(a)*d,s=rnd(.15,.51)*w;
      nodule(b,[rx,heightAt(rx,rz)-.15,rz],s,s*.63,s*.87,col(pick(rnd,cold?basalt:limestone)),rnd,6);
    }
    const top=[x,y-.31+.84*h,z];
    if(cold) {
      if(rnd()<.37) vaseCluster(detail,top,rnd(.54,1.3),rnd,true);
    } else if(rnd()<.44+reef(x,z)) {
      colony(detail,top,rnd(.61,1.59),rnd,floor(rnd(0,6)));
      if(rnd()<.6)fronds(detail,[x+w*.8,heightAt(x+w*.8,z),z],rnd(.75,1.65),rnd);
    }
  }
  // Shoals of short eel grass leave the pale sand channels open.
  for(let i=0;i<floor(8*density);i++) {
    const x=x0+rnd(0,size), z=z0+rnd(0,size),y=heightAt(x,z);
    if(y<-47 || vesselRange(x,z)<21)continue;
    const kelp=y<-19 && rnd()<.23;
    const length=kelp?rnd(2.7,5.4):rnd(.52,1.19);
    const clumps=kelp?4:2;
    for(let j=0;j<clumps;j++){
      const u=x+rnd(-.9,.9), v=z+rnd(-.9,.9);
      fronds(detail,[u,heightAt(u,v)-.11,v],length*rnd(.53,1.16),rnd,kelp);
    }
  }
}


// Small, sessile reef structures break up the long faces of the terraces.
function encrust(b,detail,p,w,h,rnd) {
  const yaw=rnd(-.7,.7),n=6;
  for(let j=0;j<n;j++){
    const a=yaw+j*TAU/n,y=rnd(.23,.68);
    const r=w*(1-.25*y);
    const pos=move(p,r*cos(a),h*y,r*.83*sin(a));
    const size=rnd(.56,1.07);
    if(j%3===0)plates(b,pos,size*1.19,rnd);
    else if(j%3===1)vaseCluster(detail,pos,size,rnd);
    else fronds(b,pos,size*1.64,rnd,true);
  }
  // Offset a fan and a colony from the high point, biased toward the camera.
  antlers(b,move(p,-w*.35,h*.77,w*.35),rnd(1.1,1.77),rnd,true);
  vaseCluster(b,move(p,w*.33,.79*h,w*.29),rnd(.78,1.44),rnd);
}

function tidePools(b) {
  const rnd=generator(176402);
  const sandDollar=col(0xe5844d), ridge=col(0xf3bc74), rim=col(0xe7d7b5);
  for(const [x,z,r] of [[-47,51,.57],[-51,47,.32],[-46,45,.45],[-49,38,.66],[-52,36,.43],[-46,25,.43]]){
    const angle=rnd(0,TAU);
    const p=[x,heightAt(x,z)+.048,z];
    const center=b.point(move(p,0,.17*r,0),ridge,1,0,.12);
    for(let k=0;k<10;k++){
      const a=angle+TAU*k/10,l=k%2?.43*r:r;
      const u=x+l*cos(a),v=z+l*sin(a),y=heightAt(u,v)+.072;
      b.point([u,y,v],k%2?sandDollar:ridge,1,0,.07);
      b.i.push(center,center+1+(k+1)%10,center+1+k);
      if(k%2===0)b.tube(move(p,0,.14*r,0),[u,y,v],r*.094,.015,ridge,sandDollar,4,1,.14);
    }
  }
  // Tridacna-inspired shell fans, pleated lips and a bright mantle.
  for(const [x,z,r] of [[-52,51,.99],[-42,46,1.18],[-53,31,1.02],[-42,54,.76],[-48,19,1.21]]){
    const p=[x,heightAt(x,z)-.12,z],phase=rnd(0,TAU);
    let prev=-1;
    for(const [radius,y,c] of [[.34,0,col(0x574943)],[.77,.35,col(0xad8e68)],[1,.65,rim],[.92,.71,col(0x22c9c6)],[.66,.62,col(0x155883)],[.12,.58,col(0x17315c)]]){
      const start=b.p.length/3;
      for(let k=0;k<48;k++) {
        const a=k*TAU/48,flute=.81*sin(8*a+phase)+.17*sin(15*a),u=radius*r*(1+.08*flute);
        b.point(move(p,u*cos(a),r*(y+.16*flute*y),u*.66*sin(a)),scale(c,1.+.27*flute),1,0,y>.67?.12:.011);
      }
      if(prev>=0)b.lathe(prev,start,48);
      prev=start;
    }
    for(let i=1;i<47;i++)b.i.push(prev,prev+i+1,prev+i);
  }
}

// Low irregular mounds of encrusting coral. Rings follow a local frame taken
// from a barycentric point on the rock: even small clusters sit on the slope.
function scab(b,p,n,r,s,c,rnd,m=1) {
  const u=unit(cross(n,abs(n[1])<.93?[0,1,0]:[0,0,1])),v=cross(n,u);
  const k0=b.p.length/3;
  const phase=rnd(0,TAU),w=rnd(.63,1.21),seg=7;
  for(let j=0;j<2;j++)for(let i=0;i<seg;i++){
    const a=TAU*i/seg+phase,rad=r*(j?.84:1)*(1+.13*cos(3*a+phase)+.11*sin(5*a));
    const point=add(p,add(scale(u,cos(a)*rad),scale(v,w*sin(a)*rad)));
    const high=j?s*(.60+.13*cos(2*a)):-.36*s;
    b.point(add(point,scale(n,high)),scale(c,j?.96:.48),m);
  }
  b.link(k0,k0+seg,seg);
  const top=b.point(add(p,scale(n,s)),scale(c,1.13),m);
  for(let j=0;j<seg;j++)b.i.push(k0+seg+j,k0+seg+(j+1)%seg,top);
}

function gorgonian(b,p,r,rnd) {
  const yaw=rnd(-1.12,1.12),axis=[cos(yaw),0,sin(yaw)],trans=[-sin(yaw),0,cos(yaw)];
  const c=col(pick(rnd,[0xb14d2c,0xba6944,0xcc8347,0xc67256,0xd89354,0x914041]));
  const tip=tint(c,col(0xf1ca8d),.27);
  function fan(q,t,span,width,degree) {
    const a=t+rnd(-.22,.22);
    const dest=add(add(q,scale(axis,sin(a)*span)),scale(trans,span*rnd(-.23,.23)));
    dest[1]+=cos(a)*span;
    b.tube(q,dest,width,width*(degree?.66:.14),c,degree?c:tip,4,1,.01);
    if(degree) {
      const branch=span*rnd(.54,.93);
      fan(dest,a*.82+rnd(.19,.68),branch,width*.68,degree-1);
      fan(dest,a*.82-rnd(.19,.63),span*rnd(.63,.88),width*.71,degree-1);
    }
  }
  const stem=move(p,0,r*.20,0);
  b.tube(move(p,0,-r*.13,0),stem,.059*r,.025*r,scale(c,.57),c,5,1);
  for(let i=-1;i<=1;i++)fan(stem,i*.94,r*rnd(.27,.44),.024*r,4);
}

function outcrop(b,detail,p,w,h,d,c,seed) {
  const rnd=generator(seed),phase=rnd(0,TAU);
  const rings=[[-1,.54],[-.44,.84],[-.05,1.02],[.13,.97],[.34,.92],[.48,.89],[.57,.98],[.69,.85],[.82,.72],[.875,.61],[.95,.49],[1,.26],[.97,.04]];
  const seg=w>2.4?21:15;
  const start=b.p.length/3;
  const drape=rnd(-.22,.22),lean=rnd(-.22,.22);
  let base=start;
  for(let j=0;j<rings.length;j++){
    const [y,r]=rings[j];
    for(let i=0;i<seg;i++){
      const t=TAU*i/seg+phase+.068*j;
      const lobe=.137*sin(3*t+phase)+.074*cos(5*t+phase*3)+.068*sin(7*t+y*1.6);
      const rad=r*(1+lobe+.049*cos(14*y+phase)+rnd(-.06,.06));
      const level=y+cos(2*t+phase)*r*.066+.033*r*sin(7*t+2*phase)+rnd(-.034,.034);
      const q=move(p,w*(rad*cos(t)+drape*level),h*level,d*(rad*sin(t)+lean*level));
      const shelf=.71+.17*y+.17*sin(7.3*y+phase)+.12*rnd();
      const rust=noise(q[0]*.59,q[2]*.72);
      const hue=tint(c,col(rust>.6?0xb59668:0x76733b),.62*rust);
      b.point(q,scale(hue,shelf),0);
    }
    if(j>0)b.lathe(base,base+seg,seg);
    if(j>0)base+=seg;
  }
  for(let k=1;k<seg-1;k++){
    b.i.push(base,base+k+1,base+k);
    b.i.push(start,start+k,start+k+1);
  }
  const get=(j,i)=>{const a=3*(start+seg*j+i%seg);return [b.p[a],b.p[a+1],b.p[a+2]];};
  const samples=Math.round(w*4.8);
  const petal=col(pick(rnd,[0x825657,0xb17958,0xb59b68,0x756b49,0x977261,0xa89b77,0x885746]));
  for(let k=0;k<samples;k++) {
    const j=floor(rnd(3,11)),i=floor(rnd(0,seg)),u=get(j,i),v=get(j+1,i),l=get(j,i+1);
    const q=tint(tint(u,v,rnd(.02,.87)),l,rnd(.02,.84));
    const n=unit(cross(sub(v,u),sub(l,u)));
    const r=rnd(.11,.29)*min(w,2.9);
    const coat=tint(petal,col(pick(rnd,limestone)),rnd(.09,.75));
    scab(detail,q,n,r,r*rnd(.32,.86),coat,rnd,0);
    if(k%4===1) {
      const a=move(q,.04,.01,.01),cluster=col(pick(rnd,[0xc7ba83,0xc28e4c,0xc77d6c,0x8a5961,0xac9982]));
      for(let m=0;m<4;m++){
        const p=tint(a,m%2?u:v,rnd(.04,.31));
        const radius=r*rnd(.22,.53);
        scab(detail,p,n,radius,radius*rnd(.64,1.41),cluster,rnd,1);
      }
    }
    if(k===0&&w>2.2)gorgonian(detail,q,rnd(.9,1.67),rnd);
    else if(k%6===4&&n[1]>.08)fronds(detail,q,rnd(.36,.95),rnd);
  }
}

function seaMeadow(b) {
  const rnd=generator(17841);
  for(let j=0;j<74;j++) {
    const z=rnd(21,65),x=channel(z)+rnd(2.8,8.9)*(j%2?1:-1);
    const c=col(pick(rnd,[0x546735,0x466735,0x727b4a,0x427149,0x7d854f]));
    const len=rnd(.24,1.12);
    for(let i=0;i<39;i++){
      const t=rnd(0,TAU),offset=rnd(.06,1.54);
      const u=x+cos(t)*offset,v=z+sin(t)*offset;
      const base=[u,heightAt(u,v)-.12,v],h=len*rnd(.43,1.23),spread=rnd(.04,.48)*h;
      const blade=scale(c,rnd(.7,1.28));
      let prev;
      for(let q=0;q<=3;q++){
        const f=q/3,tilt=f*f*spread;
        const p=move(base,cos(t)*tilt+f*h*.15,f*h,sin(t)*tilt);
        const width=h*.047*(q===3?.03:1.-.16*f);
        const a=b.point(move(p,width*sin(t),0,-width*cos(t)),scale(blade,.21+f),1,.24*f*f*h);
        b.point(move(p,-width*sin(t),0,width*cos(t)),scale(blade,.36+f),1,.24*f*f*h);
        if(q)b.quad(prev,a,a+1,prev+1);
        prev=a;
      }
    }
  }
}

function garden(b,detail,collide,rnd) {
  const garnish=generator(465468);
  tidePools(b);
  seaMeadow(detail);
  // Terraced bommies border a navigable stripe of white sand. Individual
  // colonies grow on the rock surface, rather than floating over the floor.
  const formations=[
    [-57,52,3.75,4.95],[-39,50,4.35,4.35],[-62,44,5.8,4.5],[-35,39,5,4.9],
    [-56,36,3,2.3],[-38,31,3.5,2.1],[-43,24,3.2,2.9],[-55,21,3.1,2.7],
    [-66,56,5.4,2.3],[-34,58,3.3,2.5],[-55,61,2.6,1.55],[-36,18,4.7,4.1],
    [-45,10,5,4.4],[-69,14,3.8,4.2],[-72,36,4.7,3.4],[-28,47,5,4.8],
    [-28,26,4.1,4.4],[-58,9,4.5,4.3],[-72,49,4.3,2.7],[-61,70,3.8,2.6]
  ];
  for(let i=0;i<formations.length;i++){
    const [x,z,w,h]=formations[i],y=heightAt(x,z);
    const c=col(pick(rnd,limestone));
    outcrop(b,detail,[x,y-.38,z],w,h,w*.83,c,4611+i*223);
    // Keep the original colony layout independent of the new surface samples.
    for(let skip=0;skip<197;skip++)rnd();
    collide([x,y+h*.25,z],w*.68,h*.59,w*.59);
    if(i<15)encrust(b,detail,[x,y-.38,z],w,h,garnish);
    const large=[x,y+h*.91-.37,z];
    colony(b,large,rnd(1.41,2.19),rnd,[3,2,0,3,4,1][i%6]);
    for(let j=0;j<7;j++) {
      const a=TAU*(j+.11*i)/7, dx=cos(a),dz=sin(a),r=rnd(.68,1.03);
      const px=x+w*r*dx,pz=z+w*.83*r*dz, py=heightAt(px,pz);
      const radius=w*rnd(.33,.61),rise=h*rnd(.23,.77);
      nodule(b,[px,py-.32,pz],radius,rise,radius*.87,scale(c,rnd(.72,1.03)),rnd,9);
      if(rise>1.57)collide([px,py+rise*.25,pz],radius*.64,rise*.62,radius*.56);
      const ledge=[px,py+rise*.84-.33,pz];
      const size=clamp(radius*rnd(.55,1.05),.7,2.04);
      colony(j%2?detail:b,ledge,size,rnd,(j+i*3)%6);
      if(j%3===0){
        const u=px+radius*dx,v=pz+radius*dz;
        fronds(detail,[u,heightAt(u,v)-.14,v],rnd(1.3,2.65),rnd,true);
      }
      if(j%2===1){
        const u=x+w*.65*dx,v=z+w*.58*dz;
        colony(detail,[u,y+h*.65-.4,v],size*.73,rnd,(i+j)%5);
      }
    }
  }
  for(let i=0;i<190;i++){
    const z=rnd(17,69),x=channel(z)+rnd(-17,17);
    const p=[x,heightAt(x,z)-.045,z],w=rnd(.075,.48);
    nodule(detail,p,w,.52*w,.81*w,col(pick(rnd,limestone)),rnd,5);
    if(i%4===0 && abs(x-channel(z))>3)fronds(detail,p,rnd(.49,1.06),rnd);
  }
}

function limestoneGate(b,detail,collide,rnd) {
  const center=-63,z=27;
  for(let s=-1;s<=1;s+=2) {
    const x=center+s*7.5,y=heightAt(x,z);
    const h=-10.4-y;
    for(let j=0;j<5;j++) {
      const v=j*.25, p=[x-s*v*v*1.4,y+.91*v*h,z+sin(v*5)];
      const r=3.7-v*1.2;
      outcrop(b,detail,p,r,h*.245,r*.89,col(pick(rnd,limestone)),1189+107*s+j*23);
      collide(p,r*.77,h*.167,r*.70);
      if(j>0){
        const q=move(p,s*r*.54,.19*h,r*.42);
        colony(detail,q,rnd(1.04,1.78),rnd,floor(rnd(0,5)));
      }
    }
  }
  for(let j=-3;j<=3;j++) {
    const p=[center+j*1.87,-8.43-.24*j*j,z-.66+sin(j*1.35)*.38];
    const t=rnd(1.4,2.1);
    outcrop(b,detail,p,2.54,t,2.69,col(pick(rnd,limestone)),4307+96*j);
    collide(p,1.62,t*.87,1.76);
    colony(b,move(p,0,.81*t,.23),rnd(1,1.64),rnd,abs(j)%4);
    if(j!==0)fronds(detail,move(p,0,t*.2,2.27),rnd(1.2,2),rnd);
  }
}

// Cold seep stacks have fluted walls and a broken, mineral-lined mouth.
// Irregular sulphide ridges replace smooth cylindrical shafts.
function smoker(b,base,cap,r0,r1,seed,active) {
  const rnd=generator(seed);
  const phase=rnd(0,TAU),rings=active?13:7,seg=active?17:11;
  const pale=col(0x43727c),slate=col(0x294658),dark=col(0x091b23);
  const offset=rnd(.014,.15);
  let prev;
  const rim=[];
  for(let j=0;j<=rings;j++){
    const f=j/rings;
    const q=tint(base,cap,f);
    q[0]+=offset*r0*sin(f*9.43+phase);
    q[2]+=offset*r0*sin(f*7.19+phase)*.76;
    const w=mix(r0,r1,sqrt(f))*(1+sin(f*18.7+phase)*.067+cos(f*8.11-phase)*.054);
    const start=b.p.length/3;
    for(let k=0;k<seg;k++){
      const a=k*TAU/seg;
      const width=w*(1+.094*sin(a*5+phase+f)+.073*sin(a*3+2*phase+f*.54)+rnd(-.094,.085));
      const d=rnd(-.16,.17)*w;
      const p=move(q,cos(a)*width,d+sin(3*a+phase+f)*w*.094,sin(a)*width);
      const salt=smooth(.37,.96,f)*.53+rnd(0,.31);
      const c=scale(tint(slate,pale,salt),rnd(.74,1.17));
      b.point(p,c,0,0,active?.036:.0);
      if(j===rings)rim.push([p,c]);
    }
    if(j>0)b.lathe(prev,start,seg);
    prev=start;
  }
  for(const [fr,drop,c] of [[.91,-.026,pale],[.61,.043,slate],[.46,-.37,dark],[.03,-.54,dark]]) {
    const start=b.p.length/3;
    for(const [u] of rim){
      const p=move(tint(cap,u,fr),0,drop*r1,0);
      b.point(p,c,0,0,active&&fr>.9?.079:0);
    }
    b.lathe(prev,start,seg);
    prev=start;
  }
  for(let k=1;k<seg-1;k++)b.i.push(prev,prev+k+1,prev+k);
  if(!active)return;
  // Each vent supports a few separate gardens rather than a complete ring.
  const bugs=[0xc7c3a7,0xb2bdac,0x95c2aa,0x9aaeb0];
  for(let k=0;k<3;k++){
    const u=rim[floor(rnd(0,seg))][0],radius=rnd(.075,.18)*r1;
    const rot=unit(sub(u,cap));
    const base=tint(u,cap,.11);
    const body=col(pick(rnd,bugs)),lip=col(pick(rnd,[0x56c8c7,0x65cfd1,0x60c4ad,0x74baba]));
    const count=4+floor(rnd(0,6));
    for(let j=0;j<count;j++){
      const a=j*TAU/count,span=rnd(.09,.72)*r1;
      const root=move(base,radius*cos(a),-r1*.17,radius*sin(a));
      const reach=radius*rnd(.76,2.1);
      const dir=add([cos(a),0,sin(a)],scale(rot,.58));
      const p=move(add(root,scale(dir,reach*.49)),0,span*.63,0);
      const tip=move(add(root,scale(dir,reach)),0,span,0);
      const tuft=move(add(tip,scale(dir,.047*r1)),0,rnd(.053,.17)*r1,0);
      b.tube(root,p,.046*r1,.032*r1,slate,body,5,1,.053);
      b.tube(p,tip,.032*r1,.022*r1,body,lip,5,1,.16);
      b.tube(tip,tuft,.027*r1,.004*r1,lip,tint(lip,pale,.21),5,1,rnd(.35,.89));
    }
  }
  for(let i=0;i<4;i++) {
    const a=i*TAU/4+phase;
    const n=[cos(a),0,sin(a)];
    const p=add(tint(base,cap,rnd(.69,.94)),scale(n,r1*1.08));
    const c=col(0x416b68);
    for(let j=0;j<4;j++) {
      const pos=move(p,rnd(-.17,.17)*r1,rnd(-.44,.39)*r1,rnd(-.18,.18)*r1);
      const r=rnd(.12,.35)*r1;
      scab(b,pos,n,r,r*.51,c,rnd,0);
    }
  }
}

function basaltChimneys(b,detail,collide,rnd) {
  // Rift-wall buttresses and tilted columns, with fields of cold-water
  // fans and cobalt tube sponges along the fracture lines.
  const slate=col(0x29465b);
  for(let s=-1;s<=1;s+=2) for(let i=0;i<28;i++){
    const z=-70-4.25*i, x=canyon(z)+s*rnd(18,25),y=heightAt(x,z);
    const w=rnd(1.55,4.15), h=rnd(3.5,10.5);
    const p=[x,y-.28,z];
    smoker(b,move(p,0,-h,0),move(p,s*.37,h,0),1.14*w,.78*w,11735+i*55+s*94,false);
    collide(move(p,0,h*.21,0),w*.78,h*.72,w*.78);
    if(i%2===0)vaseCluster(detail,move(p,.21*s,h-.12,0),rnd(.86,1.45),rnd,true);
  }
  const towers=[[61,-118,22],[87,-110,19],[64,-128,17],[83,-126,23],[72,-135,13],[85,-101,14],
    [79,-119,8],[69,-111,7],[75,-122,4],[89,-141,14],[63,-90,8],[79,-147,18]];
  for(let i=0;i<towers.length;i++){
    const [x,z,h]=towers[i],y=heightAt(x,z);
    const r=h*.137;
    for(let k=0;k<4;k++){
      const a=k*TAU/3+.14*i,q=k?r*rnd(.77,1.23):0;
      const ground=[x+cos(a)*q,y-.53,z+sin(a)*q],w=k?r*.69:r;
      const len=k?rnd(.42,.84)*h:h,top=move(ground,w*.21,len,w*.28);
      smoker(b,move(ground,0,-w*1.66,0),top,1.41*w,.55*w,94238+i*383+k*673,k===0||k===3);
      collide(move(ground,0,len*.5,0),w*.66,len*.5,w*.66);
      for(let j=0;j<4;j++){
        const q=j*.172+.27;
        const p=tint(ground,top,q);
        nodule(b,p,w*(1.17-q*.45),w*.39,w*(1.23-q*.57),col(0x325368),rnd,8);
        if(k===0 || j===2) {
          const shelf=move(p,w*.45,w*.15,w*(.78-q*.35));
          if(j%2)antlers(detail,shelf,rnd(.86,1.58),rnd,true,true);
          else vaseCluster(detail,shelf,rnd(.54,1.34),rnd,true);
        }
      }
    }
    for(let k=0;k<9;k++){
      const a=rnd(0,TAU),l=r*rnd(1.6,3.25);
      const u=x+l*cos(a),v=z+l*sin(a),p=[u,heightAt(u,v)-.14,v];
      nodule(b,p,r*.71,r*.49,r*.68,slate,rnd,7);
      if(k%2===0)vaseCluster(detail,move(p,0,r*.37,0),rnd(.75,1.68),rnd,true);
    }
  }
}

function wreck(b,detail,collide,rnd) {
  const c=cos(.34),s=sin(.34);
  const X=[c,0,s],Y=[0,1,0],Z=[-s,0,c];
  const W=(x,y,z)=>[35+x*c-z*s,y-37,-30+x*s+z*c];
  const hull=col(0x7f4830),rust=col(0xa35531),umber=col(0x472e24), dark=col(0x17282c);
  const iron=col(0x42534f), copper=col(0xb58d50), bone=col(0xd5c7a5), brass=col(0xc29753);
  const mint=col(0x5c8980), wood=col(0x805e3f), tar=col(0x302921), black=col(0x0a1920);
  const sides=[-1,1];
  function box(x,y,z,w,h,d,color,batch=b) {
    batch.block(W(x,y,z),scale(X,w*.5),[0,h*.5,0],scale(Z,d*.5),color,2);
  }
  function block(x,y,z,w,h,d) {
    // Splitting long rotated walls keeps the hull and hatches swimmable.
    const nx=Math.ceil(w/2.1),nz=Math.ceil(d/2.1);
    for(let i=0;i<nx;i++) for(let j=0;j<nz;j++){
      const u=w/nx,v=d/nz;
      collide(W(x-w/2+u*(i+.5),y,z-d/2+v*(j+.5)),.5*(u*c+v*s),h/2,.5*(u*s+v*c));
    }
  }
  function rod(A,B,r,color,batch=b) { batch.tube(W(...A),W(...B),r,r,color,color,6,2); }
  function rope(A,B,sag,r=.035) {
    let prev=A;
    for(let k=1;k<=10;k++) {
      const f=k*.1,p=tint(A,B,f);
      p[1]-=4*sag*f*(1-f);
      rod(prev,p,r,umber,detail);prev=p;
    }
  }
  function bollard(x,y,z) {
    box(x,y+.06,z,.74,.12,.56,umber,detail);
    rod([x,y,z],[x,y+.55,z],.148,rust,detail);
    box(x,y+.5,z,.65,.12,.32,iron,detail);
  }
  function drum(x,y,z,r=.49,h=1.39,batch=detail) {
    const p=W(x,y,z),q=W(x,y+h,z);
    batch.tube(p,q,r,r,hull,rust,12,2);batch.cap(q,Y,r,iron,12,2);
    for(const a of [.08,.54,.92])batch.tube(move(p,0,a*h-.04,0),move(p,0,a*h+.04,0),r+.025,r+.025,umber,umber,12,2);
  }

  // Hull stations: the frames flare as they rise out of the silt. A breach
  // in the starboard plates leads through the hold to the open hatch.
  const stations=[-20.7,-19.2,-17.6,-15.2,-13,-11,-9,-7,-5,-3,-1,1,3,5,7,9,11,13,15,17,19,20.4,21.8];
  function beam(x) {
    return 5.28*(1-.75*Math.pow(max(0,(-x-14)/7),2))*(1-.967*Math.pow(max(0,(x-7)/15),2.1));
  }
  function rise(x) { return .012*max(0,x-12)**2+.011*max(0,-x-14)**2; }
  const levels=[[-.44,.47],[1.49,.71],[3.21,.86],[5.66,.98],[6.48,.99],[6.86,1],[8,1]];
  const point=(x,j,sign)=>[x,levels[j][0]+rise(x)*j/6,sign*beam(x)*levels[j][1]];
  for(let k=1;k<stations.length;k++) {
    const a=stations[k-1],v=stations[k],mid=(a+v)/2,d=v-a;
    const breach=a>=1&&v<=7;
    for(const sign of sides) {
      for(let j=0;j<levels.length-1;j++){
        if(sign===1&&breach&&j>0&&j<5)continue;
        const c0=[0x523523,0x85412d,0x8e412b,0x943f2a,0xdfb273,0x466e67][j];
        const color=col(c0,rnd(.67,1.16));
        b.face(W(...point(a,j,sign)),W(...point(v,j,sign)),W(...point(v,j+1,sign)),W(...point(a,j+1,sign)),color,2);
      }
      const upperA=point(a,6,sign),upperB=point(v,6,sign);
      rod(upperA,upperB,.106,umber);
      if(!(sign===1&&breach)) {
        block(mid,4+rise(mid)*.5,sign*beam(mid)*.90,d,7.4,.38);
        const end=point(a,6,sign);
        let prev=point(a,0,sign);
        for(let j=1;j<=6;j++){
          const next=point(a,j,sign);
          rod(prev,next,.098,umber,detail);prev=next;
        }
        if(k%2===0 && a>=-15 && a<16) {
          const center=W(a+.75,7.35+rise(a+.75),sign*(beam(a+.75)+.031));
          b.cap(center,scale(Z,sign),.307,copper,14,2);
          b.cap(add(center,scale(Z,sign*.019)),scale(Z,sign),.23,black,14,2);
        }
        if(k%3!==0) {
          const t=move(end,rnd(-.17,.11),.85,rnd(-.08,.08));
          rod(end,t,.044,rust,detail);
          rope(t,move(upperB,0,.82,0),.065,.035);
        }
      } else {
        block(mid,.75,sign*beam(mid)*.63,d,1.37,.35);
        block(mid,7.36,sign*beam(mid),d,1.12,.38);
        const edge=point(a,5,sign);
        rod(edge,move(edge,rnd(-.4,.6),rnd(-1.25,-.19),rnd(-.92,.4)),.116,rust);
      }
      // The hold is open from the deck and through the torn hull plating.
      const opening=breach?2.55:0;
      const deckColor=scale(wood,rnd(.74,1.08));
      b.face(W(a,8+rise(a),sign*opening),W(v,8+rise(v),sign*opening),W(...upperB),W(...upperA),deckColor,2);
      const width=beam(mid)-opening;
      if(width>.08)block(mid,7.94+rise(mid),sign*(opening+width*.5),d,.18,width);
      if(!breach){
        for(let j=0;j<4;j++){
          const z=(j+.6)*sign*beam(mid)/4.35;
          rod([a,8.015+rise(a),z],[v,8.015+rise(v),z],.016,umber,detail);
        }
      }
    }
  }
  for(const x of [-20.7,21.8]) {
    for(let j=0;j<6;j++)b.face(W(...point(x,j,-1)),W(...point(x,j,1)),W(...point(x,j+1,1)),W(...point(x,j+1,-1)),hull,2);
    block(x,4,0,.32,8,2*beam(x));
  }
  box(0,1.03,0,35,.21,7.2,tar);block(0,1.03,0,35,.21,7.2);
  for(const x of [-15,-9,-3,1,7,13]) {
    for(const sign of sides)rod([x,1.2,sign*2.9],[x,7.93,sign*(beam(x)-.46)],.17,hull);
    box(x,7.52,0,.26,.47,beam(x)*1.94,umber);
  }
  for(const x of [-15,-9,-3,7,13]) for(const sign of sides){
    // Crates, crossed slats and barrel hoops in the dim hold.
    box(x+1.3,1.83,sign*1.95,1.51,1.37,1.4,wood,detail);
    for(const d of sides)rod([x+.6,1.83-.66*d,sign*1.22],[x+2.,1.83+.66*d,sign*1.22],.056,copper,detail);
    drum(x,1.14,sign*2.67,.46,1.44);
  }
  for(const sign of sides) {
    box(4,8.17,sign*2.59,6.23,.36,.28,iron);
    box(4+sign*3,8.17,0,.29,.36,5.39,iron);
  }
  for(let j=0;j<8;j++)rod([6.77,1.48+j*.84,-.62],[6.77,1.48+j*.84,.62],.067,rust,detail);
  for(const z of [-.62,.62])rod([6.77,1.26,z],[6.77,8.49,z],.062,copper,detail);

  // Two-storey pilothouse with long window strips, bridge wings and funnel.
  box(-8.25,9.41,0,10.08,2.82,6.98,mint);
  block(-8.25,9.4,0,10.1,2.8,7.0);
  box(-8.24,10.89,0,10.66,.22,7.87,umber);
  box(-6.41,11.59,0,6.22,1.21,6.4,bone);
  box(-6.41,12.66,0,6.02,1.14,6.12,dark);
  box(-6.41,13.37,0,6.83,.28,7.38,mint);
  block(-6.41,12.18,0,6.34,2.6,6.48);
  for(const sign of sides) {
    for(let j=0;j<=5;j++)box(-9.43+j*1.205,12.66,sign*3.11,.142,1.28,.25,bone);
    for(let j=0;j<5;j++){
      const x=-12.37+1.77*j;
      const center=W(x,9.64,sign*3.52);
      b.cap(center,scale(Z,sign),.397,copper,16,2);
      b.cap(add(center,scale(Z,sign*.017)),scale(Z,sign),.29,black,16,2);
    }
    box(-4.18,9.19,sign*3.51,1.16,2.34,.12,umber);
    box(-4.18,9.11,sign*3.59,.86,2.13,.075,iron);
    for(let j=0;j<6;j++){
      const x=-13.18+j*1.96;
      rod([x,10.88,sign*3.85],[x,11.78,sign*3.85],.046,iron,detail);
    }
    rod([-13.18,11.78,sign*3.85],[-3.3,11.78,sign*3.85],.048,iron,detail);
    for(let j=0;j<6;j++)box(-6.41+sign*3.07,12.65,-3.02+1.21*j,.22,1.32,.131,bone);
    for(const x of [-17.3,-14.8,-2.25,9.2,14.1])bollard(x,8+rise(x),sign*(beam(x)-.63));
  }
  for(let j=0;j<8;j++)box(-14.98+.224*j,8.22+j*.342,1.95,.33,.15,1.36,iron,detail);
  for(const z of [1.3,2.58]){
    rod([-15.16,8.11,z],[-13.27,10.84,z],.094,rust,detail);
    rod([-15.16,9.03,z],[-13.27,11.76,z],.052,rust,detail);
  }
  for(const [lo,hi,paint] of [[10.84,11.49,umber],[11.49,14.04,rust],[14.04,14.71,bone],[14.71,15.97,dark]]){
    b.tube(W(-11.18-.11*(lo-11),lo,0),W(-11.18-.11*(hi-11),hi,0),1.16,1.15,paint,paint,18,2);
  }
  b.cap(W(-11.73,15.97,0),Y,1.16,black,18);
  block(-11.4,13.38,0,1.96,5.1,1.96);
  for(const [x,h,tilt] of [[10.1,23.75,.057],[-16.5,17.58,-.31]]){
    const top=x+(h-8)*tilt;
    b.tube(W(x,8,0),W(top,h,0),.29,.102,rust,copper,9,2);
    rod([top-.17,h-2.1,-3.28],[top-.17,h-2.1,3.28],.083,umber);
    rod([top-.59,h-6.65,-4.19],[top-.59,h-6.65,4.19],.125,iron);
    for(const sign of sides){
      rope([top,h,0],[x,8,sign*(beam(x)-.16)],.4,.044);
      rope([top,h,0],[top-.17,h-2.1,3.28*sign],.17,.033);
      rope([top-.17,h-2.1,3.28*sign],[top-.59,h-6.65,4.19*sign],.36,.031);
    }
    block(x+.3,8+(h-8)*.5,0,.39,h-8,.39);
  }
  rope([11,23.75,0],[20.4,8.89,0],.98,.062);
  rope([11,23.75,0],[-6.41,13.46,0],1.2,.052);
  rope([-19.46,17.58,0],[-8.14,13.52,0],.57);
  rod([10.17,9.37,0],[2.28,15.8,0],.137,rust);
  rope([11,21.63,0],[2.28,15.8,0],.62,.055);
  rope([2.28,15.8,0],[2.5,10.13,.33],.12,.05);
  for(const sign of sides){
    rod([-8.45,13.5,sign*2.8],[-8.45,15.63,sign*2.8],.065,iron);
    b.cap(W(-8.26,15.55,sign*2.8),X,.28,bone,10,2);
    for(const x of [-1.68,-.32,8.22])drum(x,8.07,sign*3.81);
  }
  // Four pitched bronze blades with a separate hub and a broken rudder.
  const hub=W(-21.95,2.95,0);
  rod([-20.37,2.95,0],[-22.39,2.95,0],.42,umber);
  b.cap(W(-22.4,2.95,0),scale(X,-1),.424,copper,12,2);
  for(let j=0;j<4;j++){
    const a=j*TAU/4+.37;
    const blade=(r,u,v)=>add(add(hub,scale(X,v)),add(scale(Y,r*cos(a)-u*sin(a)),scale(Z,r*sin(a)+u*cos(a))));
    b.face(blade(.28,-.18,-.09),blade(.34,.22,.06),blade(1.46,.62,.24),blade(1.52,-.47,-.26),brass,2);
    b.face(blade(1.52,-.47,-.26),blade(1.46,.62,.24),blade(2.24,.53,.22),blade(2.11,-.21,-.09),copper,2);
  }
  box(-23.12,3.81,-.34,.67,4.84,.24,rust);

  // A hanging chain made of alternating oval links is still fixed to the bow.
  let prevLink=W(17.01,7.75,beam(17.01));
  for(let k=0;k<28;k++){
    const f=(k+1)/28;
    const link=W(17.01+1.45*f,7.75-7.77*f,beam(17.01)+3.4*f*f);
    const mid=tint(prevLink,link,.5),up=unit(sub(link,prevLink));
    const across=unit(cross(up,k%2?Z:X));
    let previous=add(mid,scale(across,.119));
    for(let j=1;j<=8;j++){
      const a=TAU*j/8,pt=add(mid,add(scale(across,.119*cos(a)),scale(up,.229*sin(a))));
      detail.tube(previous,pt,.037,.037,umber,rust,4,2);
      previous=pt;
    }
    prevLink=link;
  }
  // Torn seams roll back on both sides of the break. There is still a three
  // metre channel at the centre line so one can swim in without clipping.
  const stain=generator(113079);
  for(const sign of sides) {
    const x=4+3*sign;
    for(let j=0;j<11;j++){
      const y=1.49+j*.486,z=beam(x)*(.71+.29*smooth(1.49,6.86,y));
      const nextZ=beam(x)*(.71+.29*smooth(1.49,6.86,y+.49));
      const t=(.52+.43*sin(1.2*j+sign))*stain(.04,.93),bend=stain(-.57,.81);
      const a=W(x+sign*.16,y,z),u=W(x+sign*.16,y+.49,nextZ);
      const v=W(x-sign*t,y+stain(.21,.64),nextZ+bend);
      const k=W(x-sign*t*.57,y+stain(-.16,.21),z+bend*.56);
      b.face(a,u,v,k,scale(rust,stain(.47,1.27)),2);
      detail.tube(v,k,.039,.054,umber,rust,5,2);
    }
    for(let i=0;i<15;i++){
      const x=1+.4*i,y=sign>0?6.86:1.49,z=sign>0?5.28:3.75;
      const v=W(x+.1,y-sign*stain(.01,.69)*(.56+.49*sin(i*1.1+sign)),z+stain(-.42,.69));
      const k=W(x+.33,y-sign*stain(-.02,.39)*(.56+.49*cos(i*.65)),z+stain(-.38,.47));
      b.face(W(x,y+.13*sign,z),W(x+.41,y+.13*sign,z),k,v,scale(hull,stain(.62,1.10)),2);
    }
  }
  // Surviving shell plates have clip angles, rivet rows and scallops of
  // calcareous growth; a few of the clips have failed with the siding.
  for(let k=1;k<stations.length;k++){
    const x=stations[k-1],x1=stations[k];
    for(const sign of sides) {
      if(sign===1&&x>=1&&x1<=7)continue;
      for(const j of [1,2,3,4]) {
        if(stain()<.21)continue;
        let a=point(x,j,sign),g=point(x1,j,sign);
        a[2]+=.035*sign;g[2]+=.035*sign;
        rod(a,g,.033,j===3?rust:umber,detail);
        if(sign<0||j===1)continue;
        for(let i=0;i<5;i++) {
          const q=tint(a,g,(i+.18)/5);
          const loc=W(q[0],q[1]+.086,q[2]+.018);
          detail.cap(loc,Z,.04,copper,6,2);
        }
      }
      if(sign===1 || k%2===0) {
        const a=point(x,5,sign),g=point(x1,5,sign);
        const stage=stain(.05,.85);
        for(let j=0;j<10;j++){
          const q=tint(a,g,clamp(stage+stain(-.20,.20)));
          const loc=W(q[0],q[1]+stain(-.09,.39),q[2]-.009*sign);
          const r=stain(.037,.138);
          scab(detail,loc,scale(Z,sign),r,r*stain(.54,1.6),col(pick(stain,[0x989274,0xa2885e,0x81745e,0x70644f,0x8b7067])),stain);
        }
        if(k%3===1){
          const q=tint(a,g,stage);
          gorgonian(detail,W(q[0],q[1],q[2]+.15*sign),stain(.53,1.18),stain);
        }
      }
    }
  }
  // Frayed work lines, detached conduit, and a perforated winch.
  rope([-18.5,8.41,4.09],[-14.12,8.44,5.14],3.12,.054);
  rope([-12.4,10.86,3.81],[-2.2,8.7,5.13],2.75,.046);
  rope([7.2,8.14,5.23],[13.8,8.71,4.19],3.34,.047);
  rope([13.8,8.71,4.19],[19.5,1.04,6.03],2.72,.061);
  for(const x of [12.9,15.6]) {
    box(x,8.24,0,1.88,.31,2.73,umber,detail);
    rod([x,8.81,-1.2],[x,8.81,1.2],.42,iron,detail);
    for(const z of [-1.2,-.48,.48,1.2]){
      rod([x,8.81,z-.07],[x,8.81,z+.07],.61,rust,detail);
      detail.cap(W(x,8.81,z+.073),Z,.61,hull,14,2);
      detail.cap(W(x,8.81,z+.076),Z,.23,umber,12,2);
    }
  }
  // Staggered cargo and a fallen spar. Keep the centre of the hold navigable.
  for(const sign of sides) {
    for(const x of [-15,-9,-3,7,13]){
      const px=x+1.3,pz=sign*1.95;
      for(const q of [-.67,.67]) {
        box(px+q,1.83,pz,.09,1.41,1.46,umber,detail);
        box(px,1.83,pz+q,1.54,1.42,.077,wood,detail);
        box(px,1.83+q,pz,1.61,.10,1.56,copper,detail);
      }
      for(let j=0;j<5;j++) {
        box(px+.774,1.28+j*.26,pz,.041,.034,1.36,tar,detail);
      }
      rod([px+.786,1.21,pz-.62],[px+.786,2.44,pz+.62],.073,copper,detail);
      if(stain()>.55 && sign*x!==-3)drum(px,2.56,pz,.40,stain(.65,1.22));
    }
    rope([-14.,7.32,sign*2.63],[-9,7.43,sign*2.52],2.36,.043);
    rope([-9.,7.42,sign*2.55],[-3,7.31,sign*2.58],1.25,.034);
    for(let j=0;j<28;j++){
      const x=stain(-16.8,15.57),z=sign*stain(1.02,3.26),a=stain(0,TAU);
      detail.block(W(x,1.17+stain(.01,.052),z),[cos(a)*.62,.01,sin(a)*.62],[0,.042,0],[-sin(a)*.097,0,cos(a)*.097],scale(wood,stain(.43,1.13)),2);
    }
  }
  for(const x of [-15,-9,-3,7,13]) {
    for(const sign of sides){
      rod([x,6.37,sign*(beam(x)-.72)],[x,7.56,sign*(beam(x)-2.04)],.117,iron,detail);
      for(let j=0;j<7;j++){
        const y=2.32+j*.68;
        rod([x,y,sign*(2.75+.28*(y-1))],[x+.22,y,sign*(2.75+.28*(y-1))],.049,copper,detail);
      }
    }
  }
  for(let i=0;i<21;i++){
    const x=stain(-18,18),sign=pick(stain,sides),z=sign*stain(5.4,8.32),q=W(x,0,z);
    const y=heightAt(q[0],q[2]);
    const r=stain(.25,.84);
    nodule(detail,[q[0],y-.15,q[2]],r,.57*r,r*.84,scale(iron,1.16),stain,8);
    if(i%3===0)fronds(detail,[q[0],y,q[2]],stain(.72,1.54),stain);
    if(i%3===1)vaseCluster(detail,[q[0],y+.24*r,q[2]],stain(.29,.74),stain);
  }

  // Growth follows mooring points and the upper edges of corroded plates.
  for(let i=0;i<35;i++){
    const x=rnd(-19.6,17.61),sign=i%2?-1:1;
    if(x>1&&x<7&&sign===1)continue;
    const p=W(x,8+rise(x)-.06,sign*(beam(x)-.17));
    colony(detail,p,rnd(.48,1.17),rnd,i%6);
  }
  for(const x of [-8.46,-5.44,-3.98])vaseCluster(detail,W(x,13.5,2.87),.75,rnd);
  for(let i=0;i<48;i++){
    const x=rnd(-22,23),z=pick(rnd,sides)*rnd(6,13),p=W(x,0,z);
    const y=heightAt(p[0],p[2])+37;
    if(i%7===0)drum(x,y-.13,z,.47,1.32);
    else if(i%4===0) {
      const a=rnd(0,TAU);
      detail.block(W(x,y+.06,z),[cos(a)*1.41,0,sin(a)*1.41],[0,.096,0],[-sin(a)*.26,0,cos(a)*.26],wood,2);
    } else {
      const q=W(x,y-.11,z);
      nodule(detail,q,.67,.49,.59,iron,rnd,7);
      if(i%3===1)fronds(detail,move(q,0,.2,0),rnd(.56,1.47),rnd);
    }
  }
}


// Rasterise hard geometry from the actual underwater sun. A second, higher
// density zenith pass picks up contact shade, undercuts and the cargo hold.
// Both are baked into one alpha attribute, never an extra frame-time pass.
function bakeContactShade(sectors,dx,dz,N,texels,strength) {
  const depth=new Float32Array(N*N).fill(-140);
  const U=new Float32Array(128000), V=new Float32Array(128000);
  for(const {p:P,indices:I,range} of sectors) {
    if(range<.89)continue;
    const n=P.length/3;
    const xx=n<=U.length?U:new Float32Array(n), zz=n<=V.length?V:new Float32Array(n);
    for(let j=0;j<n;j++){
      xx[j]=(P[j*3]+P[j*3+1]*dx)*texels+N*.5;
      zz[j]=(P[j*3+2]+P[j*3+1]*dz)*texels+N*.5;
    }
    for(let j=0;j<I.length;j+=3) {
      const a=I[j],b=I[j+1],c=I[j+2],ax=xx[a],ay=zz[a],bx=xx[b],by=zz[b],cx=xx[c],cy=zz[c];
      const den=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy);
      if(abs(den)<.026)continue;
      const x0=max(0,Math.ceil(min(ax,bx,cx))), x1=min(N-1,floor(max(ax,bx,cx)));
      const z0=max(0,Math.ceil(min(ay,by,cy))), z1=min(N-1,floor(max(ay,by,cy)));
      for(let y=z0;y<=z1;y++)for(let x=x0;x<=x1;x++) {
        const p=((by-cy)*(x-cx)+(cx-bx)*(y-cy))/den;
        const q=((cy-ay)*(x-cx)+(ax-cx)*(y-cy))/den;
        if(p<0 || q<0 || p+q>1)continue;
        const id=y*N+x,h=p*P[3*a+1]+q*P[3*b+1]+(1-p-q)*P[3*c+1];
        if(h>depth[id])depth[id]=h;
      }
    }
  }
  for(const {p:P,c:C,normals} of sectors) {
    for(let j=0,k=3;j<P.length;j+=3,k+=4){
      const h=P[j+1];
      const x=Math.round((P[j]+h*dx)*texels+N*.5);
      const y=Math.round((P[j+2]+h*dz)*texels+N*.5);
      if(x<1||x>=N-1||y<1||y>=N-1)continue;
      const id=y*N+x;
      const shadow=(2*smooth(.12,.74,depth[id]-h)+smooth(.18,1.03,depth[id-1]-h)+
        smooth(.18,1.03,depth[id+1]-h)+smooth(.18,1.03,depth[id+N]-h)+smooth(.18,1.03,depth[id-N]-h))/6;
      C[k]*=1-strength*shadow*(.87+.13*abs(normals[j+1]));
    }
  }
}

// Keep the smallest details local to a few metres of the camera. Partition
// large deposits on triangle centroids; shared normals have already been
// computed before splitting any connected rock or blade.
function splitPatch(B,scene,material,atlas,patch,onPart) {
  const {mesh,p,c,normals,indices}=patch;
  const m=mesh.getVerticesData('marine');
  const groups=new Map();
  const extent=mesh.name.startsWith('Rift')?26:18;
  for(let j=0;j<indices.length;j+=3) {
    const a=3*indices[j],b=3*indices[j+1],d=3*indices[j+2];
    const x=floor((p[a]+p[b]+p[d])/(3*extent));
    const z=floor((p[a+2]+p[b+2]+p[d+2])/(3*extent));
    const id=x+z*96;
    let bucket=groups.get(id);
    if(!bucket){bucket=[];groups.set(id,bucket);}
    bucket.push(indices[j],indices[j+1],indices[j+2]);
  }
  const indexMap=new Int32Array(c.length/4).fill(-1);
  let ordinal=0;
  for(const origin of groups.values()) {
    const originals=[];
    for(let i=0;i<origin.length;i++) {
      const src=origin[i];
      if(indexMap[src]===-1) {indexMap[src]=originals.length;originals.push(src);}
      origin[i]=indexMap[src];
    }
    const n=originals.length;
    const np=new Float32Array(n*3),nn=new Float32Array(n*3),na=new Float32Array(n*3),nc=new Float32Array(n*4);
    for(let i=0;i<n;i++) {
      const src=originals[i];
      indexMap[src]=-1;
      for(let k=0;k<3;k++){
        np[i*3+k]=p[src*3+k]; nn[i*3+k]=normals[src*3+k];
        na[i*3+k]=m[src*3+k]; nc[i*4+k]=c[src*4+k];
      }
      nc[i*4+3]=1;
    }
    const ni=n>65535?new Uint32Array(origin):new Uint16Array(origin);
    const obj=new B.Mesh(mesh.name+' / '+(++ordinal),scene);
    obj.setVerticesData('position',np,false,3);
    obj.setVerticesData('normal',nn,false,3);
    obj.setVerticesData('marine',na,false,3);
    obj.setIndices(ni);
    obj.metadata={kind:'terrain',natural:atlas};
    obj.material=material;obj.isPickable=false;obj.hasVertexAlpha=false;
    onPart({mesh:obj,p:np,normals:nn,indices:ni,c:nc});
  }
  mesh.dispose();
}
// Expansion geometry shares the same packed vertex streams, colours and shader.
export { Batch, col, generator, scale, add, sub, cross, unit, move, tint, nodule,
  makeObstacles, noise, fronds, vaseCluster };

export function buildTerrain(B,scene,{outerShelf=true}={}) {
  const group=new B.TransformNode('The Drowned Reach / shelf and reef',scene);
  const atlas=substrate();
  const material=benthicMaterial(B,scene,atlas);
  const {list:obstacles,box}=makeObstacles(B), sectors=[];
  function install(batch,range=1,highOnly=false,split=false) {
    if(!batch.i.length)return;
    const patch=batch.mesh(B,scene,material,atlas);
    const addPatch=part=>{
      const mesh=part.mesh;
      mesh.parent=group;
      mesh.computeWorldMatrix(true);
      mesh.freezeWorldMatrix();
      const bounds=mesh.getBoundingInfo().boundingBox;
      sectors.push({...part,lo:bounds.minimumWorld,hi:bounds.maximumWorld,range,highOnly});
    };
    if(split)splitPatch(B,scene,material,atlas,patch,addPatch);
    else addPatch(patch);
  }
  const size=40, limit=outerShelf?5:4;
  for(let i=-limit;i<=limit;i++) for(let j=-limit;j<=limit;j++){
    const x0=(i-.5)*size,z0=(j-.5)*size;
    const b=new Batch('Continental shelf / '+i+':'+j);
    seabed(b,x0,z0,size);
    if(abs(i)<=4 && abs(j)<=4){
      const detail=new Batch('Benthic life / '+i+':'+j);
      scatterSector(b,detail,x0,z0,size,generator(711899+i*419+j*7307),box);
      install(detail,.54);
    }
    install(b);
  }
  const features=[
    ['Sunlit Reef / coral terraces',garden,36480],
    ['Sunlit Reef / limestone gate',limestoneGate,28375],
    ['The wreck / cargo hold and bridge',wreck,122908],
    ['Rift / smoker field',basaltChimneys,798032]
  ];
  for(const [name,build,seed] of features){
    const b=new Batch(name),detail=new Batch(name+' / colonies');
    build(b,detail,box,generator(seed));
    const split=build===garden||build===basaltChimneys;
    install(b,1,false,split);
    install(detail,build===wreck?.83:.62,split,split);
  }
  bakeContactShade(sectors,.42/.88,.23/.88,1280,2.9,.44);
  bakeContactShade(sectors,0,0,1280,4.8,.35);
  for(const s of sectors) {
    s.mesh.setVerticesData('color',s.c,false,4);
    s.p=s.indices=s.c=s.normals=null;
  }
  let lite=false;
  function setQuality(mode) {
    lite=mode==='lite'||mode==='low';
    material.setFloat('benthicLite',lite?1:0);
  }
  function update(t,dt,camera) {
    material.setFloat('benthicTime',t);
    if(!camera)return;
    const p=camera.position;
    const radius=clamp(2.14/(scene.fogMode?scene.fogDensity:.025),55,106);
    for(const {mesh,lo,hi,range,highOnly} of sectors) {
      const reach=radius*range*(lite?(range<1?.73:.87):1)+1.2;
      const dx=max(lo.x-p.x,0,p.x-hi.x),dy=max(lo.y-p.y,0,p.y-hi.y),dz=max(lo.z-p.z,0,p.z-hi.z);
      mesh.isVisible=!(lite&&highOnly)&&dx*dx+dy*dy+dz*dz<reach*reach;
    }
  }
  function dispose() {
    group.dispose(false,false);
    for (const name of ['stoneField','sandField','polypField','oxideField']) {
      const tex=material.getActiveTextures().find(t=>t.name==='Pelagic / '+name);
      if(tex)tex.dispose();
    }
    material.dispose(false,false);
  }
  return {heightAt,obstacles,update,setQuality,dispose,group,meshes:sectors.map(s=>s.mesh)};
}
