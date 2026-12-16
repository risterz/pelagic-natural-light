/**
 * Pelagic • Natural Light / fauna
 * The original film animals carry their joint masks, pigment and tangent
 * atlases, 256-ray contact occlusion and tissue roughness in local GLBs.
 * Skinning evaluates in object space once per pose on both rendering paths.
 */
import {waterGLSL,bindWater} from './water.js';
const {sin,cos,sqrt,PI,min,max,abs,atan2,hypot}=Math;
const TAU=PI*2;
const clamp=(x,a,b)=>max(a,min(b,x));

const catalog = [
  ['hawksbill', 'Hawksbill turtle', 'Eretmochelys imbricata', 'reef', 1.19,
    'Look for the curved beak and overlapping shell plates. Hawksbills reach into narrow reef crevices to feed on sponges.'],
  ['manta', 'Oceanic manta', 'Mobula birostris', 'wreck', 3.35,
    'The two curled fins beside the mouth unroll as this ray feeds, guiding plankton-rich water toward its gills.'],
  ['whale-shark', 'Whale shark', 'Rhincodon typus', 'open', 5.9,
    'The largest fish in the ocean filters tiny prey. Each individual carries a distinctive pattern of spots behind its gills.'],
  ['butterflyfish', 'Threadfin butterflyfish', 'Chaetodon auriga', 'reef', .32,
    'A dark band conceals the eye. At the other end of the fish, a long dorsal filament trails above the yellow tail.'],
  ['anthias', 'Lyretail anthias', 'Pseudanthias squamipinnis', 'reef', .23,
    'These orange reef fish gather above coral heads to pick plankton from the current, then dart back into cover.'],
  ['fusilier', 'Yellowback fusilier', 'Caesio xanthonota', 'wreck', .4,
    'Look for the yellow streak running from the back into the forked tail. A school can change direction in a single rippling wave.'],
  ['lanternfish', 'Lanternfish', 'Myctophidae', 'trench', .24,
    'Rows of light organs line the flanks. Many lanternfish rise toward the surface after dark and return to deeper water by day.'],
  ['moon-jelly', 'Moon jelly', 'Aurelia aurita', 'trench', .57,
    'Four horseshoe-shaped organs show through the translucent bell. Short tentacles around its rim gather tiny prey.']
];

function heroPose(B,i,t,object) {
  let p, x,y,z,vx,vy,vz,roll;
  if (i === 0) {
    p = .136*t - .29;
    x = -48+6.65*sin(p);
    y = -9.55+.69*sin(.23*t+.57)+.075*sin(t*1.58-.96);
    z = 48.64+4.82*cos(p)+.83*sin(2*p);
    vx = .906*cos(p); vy = .16*cos(.23*t+.57); vz = -.656*sin(p)+.226*cos(2*p);
    roll = .074*sin(t*1.58+.1)+.092*cos(p);
  } else if (i === 1) {
    p = .21*t + .24;
    x = 32.1+7.33*sin(p);
    y = -23.42+1.31*sin(.26*t-.33)+.15*cos(1.97*t+.8);
    z = -16.25+3.44*cos(p)+.26*(x-35);
    vx = 1.54*cos(p); vy = .34*cos(.26*t-.33); vz = -.72*sin(p)+.26*vx;
    roll = .15*sin(t*.57-.28)+.19*cos(p)+.08;
  } else {
    p = .114*t-.12;
    x = -85+14.85*sin(p);
    y = -24.6+2.65*sin(.16*t-.3);
    z = -86.5+6.47*cos(p)-3.67*sin(p);
    vx = 1.69*cos(p); vy = .424*cos(.16*t-.3); vz = -.74*sin(p)-.42*cos(p);
    roll = .067*cos(p)+.045*sin(t*1.07);
  }
  object.position.set(x,y,z);
  B.Quaternion.RotationYawPitchRollToRef(atan2(vx,vz),-atan2(vy,hypot(vx,vz)),roll,object.rotationQuaternion);
}

// Each fish has a shared UV chart. Distinct scale rows, eyes, gills, fin rays
// and lateral lines are generated here rather than fetched from a CDN.
function fishSkin(id) {
  const canvas = document.createElement('canvas');
  canvas.width=768;canvas.height=384;
  const c=canvas.getContext('2d'), W=canvas.width,H=canvas.height;
  const butterfly=id==='butterflyfish', dark=id==='lanternfish', amber=id==='anthias';
  const gradient=c.createLinearGradient(0,0,0,H);
  const colors = butterfly ? ['#eea42a','#fdf2cf','#dcdbc9'] :
    dark ? ['#13142b','#366380','#88babb'] :
    amber ? ['#ad3738','#f87a2b','#f9d29a'] : ['#266e8e','#76c0d2','#c4d2d8'];
  colors.forEach((color,i)=>gradient.addColorStop(.5*i,color));
  c.fillStyle=gradient;c.fillRect(0,0,W,H);
  function dot(x,y,r,color) {
    c.beginPath();c.arc(x,y,r,0,TAU);c.fillStyle=color;c.fill();
  }
  function line(path,color,w) {
    c.beginPath();c.moveTo(path[0],path[1]);
    if(path.length===8)c.bezierCurveTo(...path.slice(2));
    else for(let i=2;i<path.length;i+=2)c.lineTo(path[i],path[i+1]);
    c.strokeStyle=color;c.lineWidth=w;c.stroke();
  }
  if(butterfly) {
    for(let i=0;i<6;i++){
      line([103+48*i,0,214+48*i,165],'#2a3d45de',8);
      line([214+48*i,165,96+48*i,383],'#394d55e0',8);
    }
    line([70,-15,87,89,126,240,171,385],'#0d2835',49);
    c.fillStyle='#ffb900'; c.beginPath();c.moveTo(331,0);c.bezierCurveTo(495,74,449,261,694,384);c.lineTo(W,H);c.lineTo(W,0);c.fill();
    line([341,0,495,74,449,261,694,384],'#fff2ad',9);
    dot(466,101,32,'#eaaa35');dot(466,101,28,'#14222b');
    line([690,0,659,175,671,260,715,H],'#fffbe2',12);
  } else if(amber){
    line([99,150,164,167,221,222,267,231],'#b42d71',8);
    line([99,159,172,181,218,226,267,236],'#e8abbb',5);
    line([160,94,303,51,477,61,604,159],'#ffe28b99',6);
  } else if(dark) {
    for(let i=0;i<11;i++){
      const x=165+36*i,y=276-abs(i-4)*12;
      dot(x,y,15,'#49aabc63');dot(x,y,7.5,'#d8fcee');
    }
    line([196,188,326,154,438,174,612,188],'#5cadac',4);
  } else {
    c.fillStyle='#ffd02c'; c.beginPath(); c.moveTo(91,0); c.lineTo(W,0);c.lineTo(W,H);
    c.bezierCurveTo(583,184,639,183,455,142);c.lineTo(118,68);c.fill();
    line([118,68,455,142,637,179,752,H],'#fff4bc',5);
    line([189,184,311,158,481,190,592,188],'#31779d',6);
    line([234,207,330,184,495,207,566,199],'#d9e7d4',9);
  }
  // Curved, staggered scale edges pick up narrow light streaks. Each atlas
  // uses a repeatable pigment field so a return visit looks the same.
  let seed=31944;
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  for(let j=-1;j<32;j++)for(let i=0;i<35;i++){
    const x=177+i*12.8+(j%2)*6.4,y=j*12+8*sin(i*.14)+random()*1.6;
    c.lineWidth=1.05;
    c.beginPath();c.arc(x,y,8.3,-1.04,1.04);
    c.strokeStyle=j%3?'#06203335':'#4f351d2f';c.stroke();
    c.beginPath();c.arc(x-1,y-1,8.4,-1.02,.8);
    c.strokeStyle=random()>.68?'#fffdd962':'#ffffdb28';c.stroke();
  }
  for(let i=0;i<27;i++)line([585,184,790,i*15],'#fffea450',1.5);
  for(let i=0;i<32;i++){
    const x=220+i*9.5;
    line([x,82,x+24,33,x+29,19,x+38,0],'#fff6e159',1.25);
    line([x,302,x+24,337,x+32,355,x+39,384],'#fff6e149',1.25);
  }
  // Operculum, nares, lip and a faceted iris rather than a flat painted eye.
  line([143,106,207,140,199,228,145,259],'#0d273774',4.2);
  line([152,108,212,128,211,233,151,268],'#edd89cb1',3.8);
  line([163,130,205,174,183,221,160,231],'#13232d45',2.2);
  line([0,184,13,186,24,197,54,200],'#192631',4.3);
  line([3,189,20,192,24,201,52,204],'#ffe7d489',3);
  dot(48,169,3.8,'#241d1bb0');dot(54,167,1.6,'#ffe3c6b6');
  const ey=dark?153:144,r=dark?35:butterfly?22:amber?26:25;
  const squash=butterfly?.83:amber?1.06:dark?1.12:1.29;
  c.save();c.translate(105,ey);c.scale(1,squash);
  dot(0,0,r+5,'#142532');
  dot(0,0,r+1,dark?'#65cece':butterfly?'#a38760':'#e1bc80');
  for(let i=0;i<111;i++){
    const a=i/111*TAU, k=r*(.59+.27*random());
    line([k*cos(a),k*sin(a),r*cos(a),r*sin(a)],i%3?'#633c2288':'#ffeac085',1.2);
  }
  dot(-.9,0,r*.72,'#061419');
  dot(-r*.21,-r*.38,r*.18,'#c3e4daaa');
  dot(-r*.23,-r*.44,r*.086,'#f0ffff');
  c.restore();
  const textureData=c.getImageData(0,0,W,H), pixels=textureData.data;
  const mottling=Float32Array.from({length:128*64},()=>random()-.5);
  for(let y=0;y<H;y++)for(let x=0;x<W;x++) {
    const i=(x+W*y)*4;
    const faint=mottling[(x>>3)+(y>>3)*128]*.073;
    const grain=(random()-.5)*.151+faint;
    const c0=clamp(1.10-.27*Math.abs(y/192-1)+grain,.57,1.22);
    pixels[i]*=c0;pixels[i+1]*=c0;pixels[i+2]*=c0;
  }
  c.putImageData(textureData,0,0);
  return canvas;
}

function fishGeometry(B,id) {
  const butterfly=id==='butterflyfish', amber=id==='anthias', dark=id==='lanternfish';
  const h=butterfly?.287:amber?.181:dark?.169:.146, width=butterfly?.086:amber?.087:.09;
  const positions=[],uvs=[],stroke=[],indices=[];
  const point=(x,y,z,u,v,w=0)=>{
    positions.push(x,y,z);uvs.push(u,v);stroke.push(w?1:0,w);return positions.length/3-1;
  };
  const quad=(a,b,c,d)=>indices.push(a,b,d,b,c,d);
  const sections=[0,.055,.13,.22,.33,.45,.58,.68,.75,.79];
  const shape=butterfly?[.036,.19,.55,.89,1,.98,.77,.51,.29,.18]:
    [.041,.37,.74,.93,1,.85,.61,.37,.25,.19];
  const sides=16;
  sections.forEach((u,i)=>{
    const a=shape[i];
    for(let j=0;j<sides;j++){
      const theta=TAU*j/sides;
      const y=h*(a*cos(theta)+(butterfly?.102:.054)*sin(PI*u/.78));
      const k=point(width*a*sin(theta),y,.5-u,u,.5-y/(2.16*h));
      if(i) {
        const next=j===sides-1?k-j:k+1;
        quad(k-sides,k,next,next-sides);
      }
    }
  });
  for(let i=1;i<sides-1;i++){
    indices.push(0,i,i+1);
    const p=sides*(sections.length-1);indices.push(p,p+i+1,p+i);
  }
  // The ring sweep runs from bow to tail. Reverse the closed body only so
  // its outward normals collect surface light on the back, not the belly.
  for(let i=0;i<indices.length;i+=3){
    const swap=indices[i];indices[i]=indices[i+2];indices[i+2]=swap;
  }
  function fin(path) {
    const ids=path.map(([u,v,x=0,w=0])=>point(x,v*h,.5-u,u,clamp(.5-v*.46,.02,.98),w));
    for(let i=2;i<ids.length;i++)indices.push(ids[0],ids[i-1],ids[i]);
  }
  for(const d of [-1,1]){
    fin([[.74,0],[.74,.19*d],[.881,.64*d],[.995,(butterfly?.61:amber?1.31:1.35)*d],
      [butterfly?.998:.949,.43*d],[butterfly?.993:.891,.16*d],[butterfly?.986:.869,0]]);
    if(butterfly) {
      fin([[.45,.69*d],[.27,.84*d],[.34,1.04*d],[.45,1.105*d],[.58,.996*d],
        [.676,.80*d],[.723,.57*d],[.68,.21*d]]);
    }else if(d>0) {
      fin([[.43,.74],[.258,.86],[.319,1.37],[.455,1.05],[.568,.83],[.712,.39],[.685,.24]]);
    }else{
      fin([[.485,-.67],[.445,-.78],[.493,-1.00],[.574,-.81],[.695,-.38],[.676,-.25]]);
    }
    fin([[.266,-.05,d*width],[.304,.13,d*width],[.450,-.18,d*.167,1],[.476,-.34,d*.178,1],
      [.351,-.30,d*.153,.64],[.278,-.19,d*width]]);
  }
  if(butterfly) {
    fin([[.443,.89],[.472,1.075],[.554,1.178],[.677,1.222],[.553,1.128]]);
    fin([[.552,1.126],[.554,1.178],[.677,1.222],[.82,1.208],[.677,1.186]]);
  }
  const geometry=baseGeometry(B,positions,stroke,indices);
  geometry.uvs=new Float32Array(uvs);
  geometry.canvas=fishSkin(id);
  return geometry;
}

function jellyGeometry(B) {
  const positions=[],colors=[],indices=[],flex=[];
  function add(x,y,z,c,alpha,arm=0) {
    positions.push(x,y,z);colors.push(...c);flex.push(alpha,arm);
    return positions.length/3-1;
  }
  function quad(a,b,c,d){indices.push(a,b,d,b,c,d);}
  const sides=48, rings=12;
  for(let i=0;i<=rings;i++){
    const u=i/rings, phi=u*1.73;
    for(let k=0;k<sides;k++){
      const a=k/sides*TAU, lobe=cos(8*a);
      const r=(.491+.009*lobe)*max(.006,sin(phi));
      const edge=u>.89?1:0;
      const y=.281*cos(phi)+.015*lobe*u*u;
      const c=edge?[.30,.83,1.12]:[.30+.32*u,.46+.31*u,.96];
      const j=add(r*cos(a),y,r*sin(a),c,.12+.46*edge+.21*abs(cos(8*a))**12);
      const b=k===sides-1?j-k:j+1;
      if(i)quad(j-sides,b-sides,b,j);
    }
  }
  // Each scallop carries a set of narrow trailing tentacles.
  for(let k=0;k<32;k++){
    const a=TAU*k/32, len=.105+.122*(.5+.5*sin(131*k));
    for(let i=0;i<=5;i++){
      const u=i/5, r=.49+.014*sin(u*TAU+k)-.044*u;
      const w=.0056*(1-.76*u),y=-.037-u*len;
      for(let side=-1;side<=1;side+=2){
        const j=add(r*cos(a)+side*w*sin(a),y,r*sin(a)-side*w*cos(a),[.37,.86,1.13],.68-u*.41,u);
        if(i && side===1)quad(j-3,j-2,j,j-1);
      }
    }
  }
  for(let k=0;k<4;k++){
    const a=k*PI*.5;
    // Ring-shaped reproductive organs viewed through the gelatinous bell.
    for(let i=0;i<=20;i++){
      const f=TAU*i/20*.89+.345;
      for(let side=-1;side<=1;side+=2){
        const x=.137+(.076+side*.013)*cos(f),z=(.087+side*.013)*sin(f);
        const y=.238-.47*(x*x+z*z);
        const j=add(x*cos(a)+z*sin(a),y,z*cos(a)-x*sin(a),[1.05,.50,1.05],.91);
        if(i && side===1)quad(j-3,j-2,j,j-1);
      }
    }
    // Four longer, ribbon-like feeding arms.
    for(let i=0;i<=20;i++){
      const u=i/20,r=.097+.088*u+.026*sin(16*u+k);
      const w=(.041+.019*sin(39*u))*(1-.75*u);
      const f=a+u*1.76, y=.092-u*(.63+.107*sin(k*2));
      for(let side=-1;side<=1;side+=2){
        const j=add(r*cos(f)+side*w*sin(f),y,r*sin(f)-side*w*cos(f),[.65,.65,1.05],.68-.34*u,u);
        if(i && side===1)quad(j-3,j-2,j,j-1);
      }
    }
  }
  const geometry=baseGeometry(B,positions,flex,indices);
  geometry.colors=new Float32Array(flex.length*2);
  for(let i=0;i<flex.length/2;i++){
    geometry.colors.set([colors[3*i],colors[3*i+1],colors[3*i+2],flex[2*i]],4*i);
  }
  return geometry;
}

function baseGeometry(B,points,mask,triangles) {
  const positions=new Float32Array(points),normals=new Float32Array(points.length);
  const indices=new Uint16Array(triangles);
  B.VertexData.ComputeNormals(positions,indices,normals,{useRightHandedSystem:true});
  return {positions,normals,stroke:new Float32Array(mask),indices};
}

// [catalog index, headcount, center XYZ, travel radii XZ, angular speed,
// formation spread, adult length / bell width, phase, current heading].
const grounds=[
  [3,15,-48.5,-11.6,49.5,4.6,2.4,.35,1.05,.49,-.52,.06],
  [3,13,-37.6,-10.8,31.2,4.1,3.1,.31,1.15,.47,.81,.12],
  [4,43,-52.5,-10.7,43.2,5.1,2.8,.31,1.93,.33,-.36,-.08],
  [4,31,-43.7,-12.7,28.5,5.5,3.4,.34,1.42,.36,.73,.27],
  [4,25,-26.4,-14.7,11,5.6,3.1,.31,1.41,.37,-.9,.1],
  [5,54,34,-27,-17.1,9.3,3.6,.24,1.98,.69,-.83,.26],
  [5,33,-84,-28.5,-86,11,5.6,.22,2.49,.67,.08,-.30],
  [5,29,-14,-18,-47,9.6,4.4,.20,2.2,.65,.1,.13],
  [5,22,-67,-16,-19,7.2,5.2,.22,1.85,.69,1.32,-.57],
  [6,49,74,-72,-116,5.6,3.7,.29,1.71,.40,.09,-.17],
  [6,37,72.5,-67.7,-134,4.0,2.8,.24,1.36,.38,1.49,.39],
  [7,15,74,-69.5,-116,3.1,2.7,.103,3.4,1.01,.1,.26],
  [7,8,68,-61,-93,3.4,2.5,.091,2.9,.84,-.9,.16]
];

// Positions and normals are advanced in one pass so a flipper never shades
// like its rest pose. All source meshes face local +Z.
function animate(id,t,base,positions,nor,phase) {
  const {normals:n,stroke:r}=base;
  positions.set(base.positions); nor.set(n);
  const smooth=(a,b,v)=>{const k=clamp((v-a)/(b-a),0,1);return k*k*(3-2*k);};
  if(id==='hawksbill'){
    const f=1.58*t+.38*sin(t*.71)+1.35;
    const headYaw=.105*sin(f*.47)-.014, headPitch=.018+.069*cos(f*.64);
    for(let i=0,j=0;j<positions.length;i++,j+=3){
      const part=r[2*i];
      if(part<1.5)continue;
      let x=positions[j],y=positions[j+1],z=positions[j+2];
      const s=r[2*i+1],d=Math.sign(x);
      if(part>9.5&&part<10.5){
        const h=f-.32*s-.57*s*s+.055*d;
        const center=.668+.164*sin(PI*s)-.621*s**1.7;
        const bend=(.55*sin(h)-.055*s)*(.91+.09*s)*d;
        const sweep=(.235*cos(h+.03)+.09+.065*s)*d;
        const twist=(.36*cos(h-.41)+.14)*smooth(0,.63,s);
        let a=cos(twist),b=sin(twist),v=z-center,w=y+.054+.05*s;
        z=center+a*v-b*w;
        y=-.054-.05*s+b*v+a*w;
        nor[j+2]=a*n[j+2]-b*n[j+1];nor[j+1]=b*n[j+2]+a*n[j+1];
        a=cos(bend);b=sin(bend);v=x-.324*d;w=y+.054;
        x=.324*d+a*v-b*w;
        y=-.054+b*v+a*w;
        nor[j]=a*n[j]-b*nor[j+1];nor[j+1]=b*n[j]+a*nor[j+1];
        a=cos(sweep);b=sin(sweep);v=z-.668;w=x-.324*d;
        z=.668+a*v-b*w;
        x=.324*d+b*v+a*w;
        v=nor[j+2];nor[j+2]=a*v-b*nor[j];nor[j]=b*v+a*nor[j];
      }else if(part>10.5){
        y+=.062*sin(f-.8+.55*x)*s;
        x+=.035*cos(f*.68)*s*s;
      }else if(z>.8){
        const weight=smooth(.82,1.07,z);
        const yaw=headYaw*weight,pitch=headPitch*weight;
        const dz=z-.83,forward=dz*cos(yaw)-x*sin(yaw);
        x=dz*sin(yaw)+x*cos(yaw);
        z=.83+forward*cos(pitch)-y*sin(pitch);
        y=forward*sin(pitch)+y*cos(pitch);
        const nz=n[j+2]*cos(yaw)-n[j]*sin(yaw);
        nor[j]=n[j+2]*sin(yaw)+n[j]*cos(yaw);
        nor[j+1]=nz*sin(pitch)+n[j+1]*cos(pitch);
        nor[j+2]=nz*cos(pitch)-n[j+1]*sin(pitch);
      }
      positions[j]=x;positions[j+1]=y;positions[j+2]=z;
    }
  }else if(id==='manta'){
    const f=t*1.97+.18*sin(t*.58);
    for(let i=0,j=0;j<positions.length;i++,j+=3){
      const x=abs(positions[j]),z=positions[j+2],part=r[2*i];
      if(part<.5){
        const d=clamp((x-.45)/2.55,0,1),p=f+.35-1.43*d+.42*z,a=sin(p);
        const tip=smooth(1.48,3,x),w=1.08*d**1.51;
        positions[j+1]+=w*a+.28*tip*sin(p-1.32);
        const slope=(.64*sqrt(d)*a-.56*w*cos(p)+.21*tip*sin(p-1.32))*Math.sign(positions[j]);
        const tilt=.42*w*cos(p), inv=1/sqrt(1+slope*slope), invZ=1/sqrt(1+tilt*tilt);
        const ny=(n[j]*slope+n[j+1])*inv;
        nor[j]=(n[j]-slope*n[j+1])*inv;
        nor[j+1]=(n[j+2]*tilt+ny)*invZ;nor[j+2]=(n[j+2]-tilt*ny)*invZ;
        positions[j]*=1-.116*smooth(.17,1,(x-.3)/2.7)*a*a;
      }else if(z< -1.16){
        const k=clamp((-z-1.16)/2.36,0,1);
        positions[j]+=.19*k*sin(1.45*t-3.2*k);
        positions[j+1]+=.10*k*cos(1.68*t-5*k);
      }else if(part>1.5&&part<2.5){
        positions[j+1]+=.029*sin(f-4.8*r[2*i+1])*smooth(1,1.42,z);
      }
    }
  }else if(id==='whale-shark'){
    const f=2.16*t+.11*sin(.81*t);
    for(let j=0;j<positions.length;j+=3){
      const along=4.55-positions[j+2],d=clamp(along*.1,0,1.05),p=f-.54*along;
      const amp=.062+.93*d*d*d,s=sin(p),swing=amp*s;
      const slope=.275*d*d*s-.54*amp*cos(p),x=positions[j]/sqrt(1+slope*slope);
      positions[j+2]+=x*slope+.14*d*d*d*d;
      positions[j]=x+swing;
      const inv=1/sqrt(1+slope*slope);
      nor[j]=(n[j]-slope*n[j+2])*inv;nor[j+2]=(slope*n[j]+n[j+2])*inv;
      positions[j+1]+=.053*sin(1.7*t-.42*along)+smooth(.94,2.46,abs(x))*.158*sin(f-.38*along);
    }
  }else if(id==='moon-jelly'){
    const f=2.12*t+phase;
    for(let i=0,j=0;j<positions.length;i++,j+=3){
      const y=positions[j+1],pulse=(.5+.5*sin(f+y*2.8))**3,w=r[2*i+1];
      positions[j]*=1-.185*pulse;nor[j+1]*=1-.185*pulse;
      positions[j+2]*=1-.185*pulse;
      positions[j+1]+=.048*sin(f-.84)+.045*pulse+.10*pulse*y;
      positions[j]+=w*(.105*sin(f*.63+4*y)+.043);
      positions[j+2]+=w*.063*cos(f*.73+6.6*y);
    }
  }else{
    const f=t*8.5+phase+.32*sin(t*1.7+phase);
    for(let i=0,j=0;j<positions.length;i++,j+=3){
      const z=positions[j+2],k=clamp(.32-z,0,1),p=f+1.9*z;
      positions[j]+=.205*k*k*sin(p);
      const a=.37*k*sin(p);
      nor[j]=n[j]-n[j+2]*a;nor[j+2]=n[j+2]+n[j]*a;
      if(r[2*i]>.5)positions[j]+=.055*Math.sign(positions[j])*r[2*i+1]*sin(p*1.26);
    }
  }

}

// Decode the project-specific GLB layout without discarding the _STROKE
// and _SKIN attributes. Software and WebGL receive the same top-down atlas.
async function loadAnimal(id,software) {
  const url=new URL('./assets/wildlife/'+id+'.glb',import.meta.url);
  const response=await fetch(url.href);
  if(response.ok===false)throw new Error(id+' GLB: HTTP '+response.status);
  const data=await response.arrayBuffer(),view=new DataView(data);
  const u32=i=>view.getUint32(i,true);
  if(u32(0)!==0x46546c67 || u32(4)!==2 || u32(8)!==data.byteLength || u32(16)!==0x4e4f534a)
    throw new Error(id+': malformed GLB envelope');
  const start=28+u32(12);
  if(u32(start-4)!==0x004e4942 || start+u32(start-8)!==data.byteLength)
    throw new Error(id+': truncated GLB geometry');
  const gltf=JSON.parse(new TextDecoder().decode(new Uint8Array(data,20,u32(12))));
  const primitive=gltf.meshes[0].primitives[0],attr=primitive.attributes;
  function accessor(key,n) {
    const a=gltf.accessors[key],v=gltf.bufferViews[a.bufferView];
    const C={5121:Uint8Array,5123:Uint16Array,5126:Float32Array}[a.componentType];
    if(!C || v.byteStride || n*a.count*C.BYTES_PER_ELEMENT!==v.byteLength)
      throw new Error(id+': unsupported skin buffer layout');
    const array=new C(data,start+(v.byteOffset||0)+(a.byteOffset||0),a.count*n);
    if(!a.normalized)return array;
    return Float32Array.from(array,x=>x/(a.componentType===5121?255:65535));
  }
  async function atlas(i) {
    const src=gltf.images[i],v=gltf.bufferViews[src.bufferView];
    const bytes=new Uint8Array(data,start+(v.byteOffset||0),v.byteLength);
    const blob=new Blob([bytes],{type:src.mimeType});
    let image;
    if(typeof createImageBitmap==='function'){
      image=await createImageBitmap(blob);
    }else{
      image=new Image();
      const url=URL.createObjectURL(blob);
      try{
        await new Promise((resolve,reject)=>{
          image.onload=resolve;
          image.onerror=()=>reject(new Error('Invalid '+id+' atlas'));
          image.src=typeof Buffer!=='undefined' && typeof process!=='undefined' ? Buffer.from(bytes) : url;
        });
      }finally{URL.revokeObjectURL(url);}
    }
    const c=document.createElement('canvas');c.width=image.width;c.height=image.height;
    c.getContext('2d').drawImage(image,0,0);
    image.close?.();
    return c;
  }
  const [canvas,relief]=await Promise.all([atlas(0),software?null:atlas(1)]);
  return {canvas,relief,positions:accessor(attr.POSITION,3),normals:accessor(attr.NORMAL,3),
    uvs:accessor(attr.TEXCOORD_0,2),stroke:accessor(attr._STROKE,2),skin:accessor(attr._SKIN,2),
    indices:accessor(primitive.indices,1)};
}

const vertexSource=/* glsl */`
precision highp float;
attribute vec3 position;
attribute vec3 normal;
uniform mat4 viewProjection;
#include<instancesDeclaration>
varying vec3 vWorld,vNormal;
#ifdef BELL
attribute vec4 color;
varying vec4 vColor;
#else
attribute vec2 uv;
varying vec2 vUV;
#endif
#ifdef HIDE
attribute vec2 dermis;
varying vec2 vSkin;
#endif
#ifdef SHOAL
varying float vTone;
#endif
void main() {
  #include<instancesVertex>
  vec4 p=finalWorld*vec4(position,1.);
  vWorld=p.xyz;
  vNormal=mat3(finalWorld)*normal;
  #ifdef BELL
  vColor=color;
  #else
  vUV=uv;
  #endif
  #ifdef HIDE
  vSkin=dermis;
  #endif
  #ifdef SHOAL
  vTone=clamp(.91+.15*length(finalWorld[0].xyz),.91,1.07);
  #endif
  gl_Position=viewProjection*p;
}
`;

const fragmentSource=/* glsl */`
#if defined(GL_OES_standard_derivatives) && __VERSION__ < 300
#extension GL_OES_standard_derivatives : enable
#endif
precision highp float;
varying vec3 vWorld,vNormal;
#ifdef BELL
varying vec4 vColor;
#else
uniform sampler2D pigment;
varying vec2 vUV;
#endif
#ifdef SHOAL
varying float vTone;
#endif
#ifdef HIDE
uniform sampler2D relief;
varying vec2 vSkin;
#endif
${waterGLSL}
#ifdef HIDE
// A cotangent frame keeps the fine shell and skin relief attached to the
// live surface, including across the mirrored charts on the fins.
vec3 engraved(vec3 n) {
  #if __VERSION__ >= 300 || defined(GL_OES_standard_derivatives)
  vec3 a=dFdx(vWorld),b=dFdy(vWorld);
  vec2 u=dFdx(vUV),v=dFdy(vUV);
  vec3 ta=cross(b,n),tb=cross(n,a);
  vec3 T=ta*u.x+tb*v.x,B=ta*u.y+tb*v.y;
  vec3 q=texture2D(relief,vUV).xyz*2.-1.;
  float scale=inversesqrt(max(1.e-15,max(dot(T,T),dot(B,B))));
  float fade=1.-smoothstep(8.,27.,length(vWorld-wEye));
  return normalize(n*max(.3,q.z)+fade*.94*scale*(q.x*T+q.y*B));
  #else
  return n;
  #endif
}
#endif
void main() {
  vec3 eye=normalize(wEye-vWorld);
  vec3 n=vNormal*inversesqrt(max(dot(vNormal,vNormal),1.e-12));
  if(dot(n,eye)<0.) n=-n;
  #ifdef BELL
  float rim=1.-clamp(dot(eye,n),.0,1.);
  float alpha=clamp(.85*vColor.a+.34*rim*rim,.08,.96);
  vec3 membrane=vColor.rgb*(.49+.21*rim);
  vec3 emission=vColor.rgb*(.24+.43*alpha);
  gl_FragColor=vec4(waterShadeGlow(membrane,n,vWorld,.32,1.,emission),alpha);
  #else
  vec3 base=texture2D(pigment,vUV).rgb;
  #ifdef HIDE
  n=engraved(n);
  gl_FragColor=vec4(waterShade(base,n,vWorld,vSkin.y,vSkin.x),1.);
  #else
  float edge=1.-min(1.,dot(n,eye));
  base=base*vTone+vec3(.018,.046,.057)*edge*edge;
  #ifdef PHOTOPHORES
  float organ=smoothstep(.58,.77,base.r)*smoothstep(.72,.87,base.g);
  vec3 glow=vec3(.40,.79,.87)*organ+.045*base;
  gl_FragColor=vec4(waterShadeGlow(base,n,vWorld,.42,.92,glow),1.);
  #else
  gl_FragColor=vec4(waterShade(base,n,vWorld,.41,.94),1.);
  #endif
  #endif
  #endif
}
`;

function makeMaterial(B,scene,id,canvas,relief) {
  if(scene.metadata?.software || scene.getEngine() instanceof B.NullEngine) return null;
  const bell=id==='moon-jelly';
  const attributes=['position','normal',bell?'color':'uv'];
  const defines=[bell?'#define BELL':relief?'#define HIDE':'#define SHOAL'];
  if(relief)attributes.push('dermis');
  if(id==='lanternfish')defines.push('#define PHOTOPHORES');
  const material=new B.ShaderMaterial(id+' / tissue',scene,{vertexSource,fragmentSource},{
    attributes,defines,uniforms:['world','viewProjection'],needAlphaBlending:bell,
    samplers:bell?[]:relief?['pigment','relief']:['pigment']
  });
  material.backFaceCulling=false;
  if(bell)material.disableDepthWrite=true;
  function attach(name,source) {
    const engine=scene.getEngine();
    const maxSize=engine.getCaps().maxTextureSize;
    const factor=min(1,maxSize/max(source.width,source.height));
    let width=Math.floor(factor*source.width),height=Math.floor(factor*source.height);
    if(engine.needPOTTextures) {
      width=Math.min(maxSize,2**Math.round(Math.log2(width)));
      height=Math.min(maxSize,2**Math.round(Math.log2(height)));
    }
    if(source.width!==width || source.height!==height){
      const target=document.createElement('canvas');target.width=width;target.height=height;
      target.getContext('2d').drawImage(source,0,0,width,height);source=target;
    }
    const tex=new B.DynamicTexture(id+' / '+name,source,scene,true,B.Texture.TRILINEAR_SAMPLINGMODE);
    tex.anisotropicFilteringLevel=4;
    tex.update(false,false);
    material.setTexture(name,tex);
  }
  if(canvas)attach('pigment',canvas);
  if(relief)attach('relief',relief);
  return bindWater(B,scene,material);
}

function dynamicMesh(B,scene,spec,base,material,matrices=null,phase=0) {
  const mesh=new B.Mesh(spec.name+(matrices?' · shoal':''),scene);
  const positions=base.positions.slice(),normals=base.normals.slice();
  mesh.setVerticesData('position',positions,true);
  mesh.setVerticesData('normal',normals,true);
  if(base.uvs)mesh.setVerticesData('uv',base.uvs);
  if(base.skin)mesh.setVerticesData('dermis',base.skin,false,2);
  if(base.colors)mesh.setVerticesData('color',base.colors,false,4);
  mesh.setIndices(base.indices);
  if(material)mesh.material=material;
  mesh.isPickable=false;
  // Formation envelopes rather than fixed rest-pose bounds control culling.
  mesh.alwaysSelectAsActiveMesh=true;
  mesh.doNotSyncBoundingInfo=true;
  if(matrices)mesh.thinInstanceSetBuffer('matrix',matrices,16,false);
  else mesh.parent=spec.object;
  mesh.metadata={
    wildlife:true,id:spec.id,canvas:base.canvas||null,skin:base.skin||null,
    matrices,count:matrices?matrices.length/16:1
  };
  spec.meshes.push(mesh);
  let stamp=NaN;
  function deform(t,interval=0) {
    if(stamp===t || (t>stamp&&t-stamp<interval))return;
    stamp=t;
    animate(spec.id,t,base,positions,normals,phase);
    mesh.updateVerticesData('position',positions,false,false);
    mesh.updateVerticesData('normal',normals,false,false);
  }
  return {mesh,deform};
}

// Phase groups allow a current to ripple through a shoal without submitting
// a draw per fish. Every group shares the pigment chart and reference mesh.
function school(B,scene,row,spec,base,rand) {
  const [type,count,cx,cy,cz,rx,rz,speed,spread,length,offset,heading]=row;
  const jelly=type===7,buckets=jelly?4:3;
  const center=new B.Vector3(cx,cy,cz),radius=max(rx,rz)+spread*2.8+length*1.5+1.8;
  const s=sin(heading),c=cos(heading),members=[];
  const rotation=B.Quaternion.Identity(),scale=new B.Vector3(),matrix=new B.Matrix();
  const groups=[];
  for(let k=0;k<buckets;k++){
    const matrices=new Float32Array(16*Math.ceil((count-k)/buckets));
    groups.push(dynamicMesh(B,scene,spec,base,base.material,matrices,offset+TAU*k/buckets));
  }
  for(let i=0;i<count;i++) {
    const phi=rand()*TAU,sx=(rand()+rand()-1)*spread;
    members.push({
      at:new B.Vector3(),phi,sx,
      length:length*(i===0?1.1:.68+rand()*.58),
      lag:i===0?0:(rand()+rand()-1)*(jelly?2.9:1.30),
      sy:(rand()+rand()-1)*spread*(jelly?1.47:1),sz:(rand()+rand()-1)*spread*1.5
    });
  }
  let active=count;
  function quality(lite) {
    active=lite?Math.ceil(count*.59):count;
    for(let i=0;i<active;i++)spec.points.push(members[i].at);
    for(let k=0;k<buckets;k++) {
      const mesh=groups[k].mesh;
      mesh.metadata.count=Math.ceil((active-k)/buckets);
      mesh.thinInstanceCount=mesh.metadata.count;
    }
  }
  function update(t,eye,lite,reactions) {
    const dist=eye?B.Vector3.Distance(center,eye):0,near=dist<radius+(lite?60:84);
    for(const {mesh} of groups)mesh.setEnabled(near);
    for(let i=0;i<active;i++) {
      const m=members[i],phase=t*speed+offset+m.lag;
      const wave=sin(1.27*t+m.phi),chop=cos(.88*t+m.phi);
      const dx=rx*sin(phase)+m.sx+.30*wave,dz=rz*cos(phase)+m.sz+.33*chop;
      const x=cx+c*dx-s*dz,z=cz+c*dz+s*dx;
      const y=cy+m.sy+sin(.63*t+1.96*phase)*.56+.22*chop;
      m.at.set(x,y,z);
      if(jelly){
        const f=t*2.12+offset+TAU*(i%buckets)/buckets;
        m.at.y+=.62*cos(.37*t+m.phi)-.097*cos(f);
        if(!near)continue;
        B.Quaternion.RotationYawPitchRollToRef(m.phi+.12*t,.18*wave,.16*chop,rotation);
      } else {
        if(!near)continue;
        const ux=speed*rx*cos(phase)+.38*cos(1.27*t+m.phi);
        const uz=-speed*rz*sin(phase)-.29*sin(.88*t+m.phi);
        let vx=c*ux-s*uz,vz=c*uz+s*ux;
        let vy=(.63+1.96*speed)*.56*cos(.63*t+1.96*phase)-.19*sin(.88*t+m.phi);
        // Preserve the legacy standalone update when no diver context is supplied.
        if(eye && !reactions?.managed) {
          const dist=B.Vector3.Distance(m.at,eye);
          if(dist<2.85){
            const away=(2.85-dist)**2*.148/max(.15,dist);
            const ax=away*(x-eye.x),az=away*(z-eye.z),ay=away*(y-eye.y);
            m.at.x+=ax;m.at.z+=az;m.at.y+=ay;
            vx+=ax;vz+=az;vy+=ay;
          }
        }
        B.Quaternion.RotationYawPitchRollToRef(atan2(vx,vz),-atan2(vy,hypot(vx,vz)),.105*wave+.074*cos(phase),rotation);
        if(reactions?.enabled)reactions.adjust(spec,m.at,rotation,i);
      }
      scale.setAll(m.length);
      B.Matrix.ComposeToRef(scale,rotation,m.at,matrix);
      matrix.copyToArray(groups[i%buckets].mesh.metadata.matrices,16*Math.floor(i/buckets));
    }
    if(near)for(const {mesh,deform} of groups) {
      mesh.thinInstanceBufferUpdated('matrix');
      deform(t,dist>radius+23?.09:lite?.043:0);
    }
  }
  return {update,quality};
}

export function buildWildlife(B,scene) {
  const specimens=catalog.map(([id,name,scientific,region,radius,description],index)=>{
    const object=new B.TransformNode(name,scene);
    const spec={id,name,scientific,region,radius,description,object,meshes:[]};
    if(index>2)spec.points=[];
    else {
      object.rotationQuaternion=B.Quaternion.Identity();
      object.scaling.setAll([.765,1.10,1.116][index]);
    }
    return spec;
  });
  const heroes=specimens.slice(0,3);
  const software=scene.metadata?.software || scene.getEngine() instanceof B.NullEngine;
  let seed=642301,clock=0,cam=null,lite=false;
  function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
  const loading=heroes.map(async spec=>{
    const base=await loadAnimal(spec.id,software);
    const mat=makeMaterial(B,scene,spec.id,base.canvas,base.relief);
    spec.rig=dynamicMesh(B,scene,spec,base,mat);
  });
  const styles=specimens.map(({id},i)=>{
    if(i<3)return null;
    const base=i===7?jellyGeometry(B):fishGeometry(B,id);
    base.material=makeMaterial(B,scene,id,base.canvas,null);
    return base;
  });
  const shoals=grounds.map(row=>school(B,scene,row,specimens[row[0]],styles[row[0]],random));
  function update(t,dt,camera,reactions) {
    clock=t;cam=camera;
    const eye=camera?.position;
    for(let i=0;i<heroes.length;i++){
      const {object,rig}=heroes[i];
      heroPose(B,i,t,object);
      if(!rig)continue;
      const distance=eye?B.Vector3.Distance(eye,object.position):0;
      const near=distance<(lite?72:93);
      rig.mesh.setEnabled(near);
      if(near)rig.deform(t,distance>42?.1:distance>25?.055:lite?.028:0);
    }
    for(const pod of shoals)pod.update(t,eye,lite,reactions);
    for(const spec of specimens)if(spec.points)spec.object.position.copyFrom(spec.points[0]);
  }
  function setQuality(mode) {
    lite=mode==='lite';
    for(const s of specimens)if(s.points)s.points.length=0;
    for(const pod of shoals)pod.quality(lite);
    update(clock,0,cam);
  }
  setQuality('high');
  const ready=Promise.all(loading).then(()=>update(clock,0,cam));
  return {specimens,ready,update,setQuality};
}
