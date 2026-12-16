/**
 * The circular expedition continues the visible seabed of the eight original
 * sites. Their playable rectangle sat inside a larger, already rendered apron:
 * that apron stays intact. New ground starts exactly at its last vertex row.
 */
import {DIVE_CIRCLE, inDiveBounds} from './dive-bounds.js';
import {expansionHeightAt} from './expansion-terrain.js';
import {ECHO_CHANNELS} from './outer-echo.js';
import {Batch, col, generator, noise, scale, tint, nodule} from './terrain.js';

const {abs, sin, cos, floor, ceil, round, exp, hypot, min, max, sqrt} = Math;
const TAU = 2*Math.PI;
const clamp = (n,a=0,b=1) => min(b,max(a,n));
const mix = (a,b,t) => a+t*(b-a);
function smooth(a,b,n) {
  const t=clamp((n-a)/(b-a));
  return t*t*(3-2*t);
}
const dome = (x,z=0) => exp(-x*x-z*z);
const apron = (x,z) => max(abs(x),abs(z+40))-420;

// Each protected landing eases back into the surrounding relief. The dunes
// keep a low-amplitude wave through their landing, aligned with local shells.
const sites = [
  [-470,90,-22], [500,-30,-20], [80,465,-34], [0,-547,-96]
];
// Outside the chart, folded basalt frames each cut through the shelf.
// The two asymmetric shoulders have metre-scale sponge and fan colonies
// on their crests. A slim saddle keeps the middle of each passage open.
const shoulders = {
  'kraken':     [[-12.5,663,-66,9], [13.5,663,-69,10]],
  'false-reef': [[-14,663,-78,10], [12,662,-76,8.5]],
  'glassjaw':   [[-13,663,-52,9], [13,663,-48,10]],
  'vault-ray':  [[-11,663,-40,7], [15,665,-47,10]],
  'bone-lantern':[[-14,662,-43,9], [12,664,-38,8]],
  'crown-hydra':[[-15,663,-36,8], [15,663,-37,8]],
  'bellwraith': [[-14,663,-31,8], [13,664,-30,9]],
  'riftback':   [[-13,664,-30,9], [12,662,-26,7]],
  'mirrorcoil': [[-15,663,-51,10], [12,663,-56,8]]
};
function channels(x,z,h,grain,broad) {
  const dx=x-DIVE_CIRCLE.x, dz=z-DIVE_CIRCLE.z;
  const rr=dx*dx+dz*dz;
  if (rr<654*654) return h;
  // A steep shelf break around the southern arc. Begin beyond a full
  // grid diagonal past the swim limit: no playable triangle is edited,
  // nor the existing floor under the three northern silhouettes.
  const radius=sqrt(rr);
  const fall=smooth(654,671,radius)*smooth(-.556,-.492,dz/radius);
  if (fall) h=mix(h,min(h,-117+9*broad+3*grain),fall);
  // Continue the northern fault as a deep scour behind its sill. Keep the
  // full arm fan in open water, even as the mantle tracks a passing diver.
  if (dz< -654 && abs(dx)<244) {
    const scour=smooth(654,672,-dz)*(1-smooth(210,244,abs(dx)));
    h=mix(h,min(h,-117+7*broad+2*grain),scour);
  }
  for (const c of ECHO_CHANNELS) {
    const r=dx*c.x+dz*c.z, side=-dx*c.z+dz*c.x;
    if (r<655 || r>669 || abs(side)>30) continue;
    for (const [t,reach,crest,width] of shoulders[c.id]) {
      const u=(side-t-.18*(r-reach))/width, v=(r-reach)/6.8;
      const q=hypot(u,v);
      const rise=1-smooth(.27,1,q);
      h=mix(h,max(h,crest+1.8*grain+1.6*cos(1.4*side)+.4*sin(3*r)),rise);
    }
  }
  return h;
}

function shape(x,z) {
  const edge=apron(x,z);
  if (edge<=0) return expansionHeightAt(x,z);
  const broad=noise(.017*x,.014*z)-.5, shelves=noise(.043*x,.054*z)-.5;
  const grain=noise(.129*x,.128*z)-.5;
  const west=smooth(-210,-429,x), east=smooth(273,440,x);
  const north=smooth(-260,-480,z), south=smooth(227,421,z);
  const dune=sin((z-465)*.36+(x-80)*.11+.35*sin((x-80)*.085));
  const depth=smooth(173,-532,z);
  let h=-29-73*depth+11.8*broad+4.6*shelves+1.3*grain;
  // Scalloped limestone ledges, separated by deeper seagrass channels.
  if (west) {
    const bed=x+14*sin(z*.036)+5.8*sin(.073*z)+13*broad;
    const ledges=cos(bed*.096+.86*sin(.033*z));
    h+=west*(6.5*ledges+3.7*max(0,ledges)**3+3.3*sin(.051*z)+
      8.2*dome((x+472)/76,(z-90)/130)-12*dome((x+585)/30,(z-13)/100));
  }
  // A sunken ring with two tidal notches and a bowl of light coral sand.
  if (east) {
    const dx=x-500, dz=z+30;
    const rim=hypot(dx*.92,dz*1.04)+6*broad+3*shelves+2*sin(dz*.11);
    const gap=1-.87*dome((dx+.52*dz)/12)-.44*dome((dx-.92*dz)/9);
    h+=east*(20*dome(rim/79)+14*gap*dome((rim-49)/12)-
      7.9*dome((rim-99)/20)+4.8*cos(.059*x+1.64*sin(.036*z)));
  }
  // Parallel sand waves over a broad southern bank, with braided gutters.
  if (south) {
    const channel=z-505+20*sin(x*.024)+7*sin(x*.058);
    h+=south*(-4.2+1.8*dune+5.6*sin(z*.062+x*.013+2*broad)-
      8.6*dome(channel/13)+5*dome((channel+32)/16));
  }
  // Basalt spine, cross faults and scoured troughs north of the old rift.
  if (north) {
    const fault=x+19*sin((z+547)*.028)+8*sin((z+547)*.066)+10*broad;
    h+=north*(14.2*dome(fault/25)-13.4*dome((abs(fault)-45)/17)+
      9.3*cos(.051*x+.94*sin(z*.034))+.9*grain+5.7*sin(.064*z+.027*x));
  }
  for (const [cx,cz,y] of sites) {
    const r2=(x-cx)**2+(z-cz)**2;
    if (r2>=40*40) continue;
    const r=sqrt(r2);
    const detail=(.64*shelves+.28*grain)*smooth(1,10,r);
    const local=y+detail+(cz===465?dune*(.51+.26*smooth(1,10,r)):0);
    h=mix(local,h,smooth(13,40,r));
  }
  h=clamp(channels(x,z,h,grain,broad),-124,-7.8);
  // Continue the legacy function for the first row, so the old normal and
  // the new gradient agree at the join rather than forming a straight lip.
  return edge<36?mix(expansionHeightAt(x,z),h,smooth(2,36,edge)):h;
}

// Match the original grid on both edges, including the doubled sample rate
// across the middle 360 m. All tiles address a single set of float heights.
const world = i => i>126?180+(i-126)*20/7:i< -126?-180+(i+126)*20/7:i*10/7;
const cell = x => x>180?126+(x-180)*.35:x< -180?-126+(x+180)*.35:x*.7;
const span=2*ceil(cell(DIVE_CIRCLE.radius+240))+1, offset=(span-1)/2;
const cache=new Float32Array(span*span);
const key=(i,j)=>i+offset+(j+offset)*span;
function sample(i,j) {
  if (abs(i)>offset || abs(j)>offset) return shape(world(i),world(j));
  const k=key(i,j);
  if (!cache[k]) cache[k]=shape(world(i),world(j));
  return cache[k];
}

export function roundHeightAt(x,z) {
  if (apron(x,z)<=0) return expansionHeightAt(x,z);
  const a=cell(x), b=cell(z), i=floor(a), j=floor(b), u=a-i, v=b-j;
  // Match the very same diagonal as the triangle indices in floorTile().
  const right=sample(i+1,j), down=sample(i,j+1);
  return u+v<=1 ? (1-u-v)*sample(i,j)+u*right+v*down
    : (u+v-1)*sample(i+1,j+1)+(1-v)*right+(1-u)*down;
}

function collectSeam(prior) {
  const seam=new Map();
  for (const mesh of prior.meshes) {
    if (!mesh.name.startsWith('Outer shelf / ')) continue;
    const box=mesh.getBoundingInfo().boundingBox;
    if (apron(box.minimumWorld.x,box.minimumWorld.z)<0 &&
        apron(box.maximumWorld.x,box.maximumWorld.z)<0) continue;
    const p=mesh.getVerticesData('position'), c=mesh.getVerticesData('color');
    const m=mesh.getVerticesData('marine'), n=mesh.getVerticesData('normal');
    for (let k=0;k<p.length;k+=3) {
      const x=p[k], z=p[k+2];
      if (apron(x,z)!==0) continue;
      const id=key(round(cell(x)),round(cell(z))), t=4*(k/3);
      seam.set(id,{y:p[k+1],n:n.subarray(k,k+3),m:m[k],c:c.subarray(t,t+4)});
    }
  }
  return seam;
}

function floorTile(B,scene,i,j,x,z,size,seam,shade) {
  const left=round(cell(x)), top=round(cell(z));
  const width=round(cell(x+size))-left+1, height=round(cell(z+size))-top+1;
  const n=width*height;
  const pos=new Float32Array(n*3), norm=new Float32Array(n*3);
  const color=new Float32Array(n*4), marine=new Float32Array(n*3);
  const indices=new Uint16Array((width-1)*(height-1)*6);
  let cursor=0;
  for (let row=0;row<height;row++) for (let colNo=0;colNo<width;colNo++) {
    const a=left+colNo, b=top+row, u=world(a), v=world(b), id=key(a,b);
    const k=colNo+width*row, p=k*3, c=k*4;
    pos[p]=u; pos[p+2]=v;
    const edge=seam.get(id);
    if (edge) {
      pos[p+1]=edge.y; norm.set(edge.n,p); color.set(edge.c,c); marine[p]=edge.m;
    } else {
      const y=sample(a,b), l=sample(a-1,b), r=sample(a+1,b);
      const t=sample(a,b-1), d=sample(a,b+1);
      const gx=(l-r)/(world(a+1)-world(a-1)), gz=(t-d)/(world(b+1)-world(b-1));
      const slope=sqrt(gx*gx+gz*gz), inv=1/sqrt(1+slope*slope);
      pos[p+1]=y; norm[p]=gx*inv; norm[p+1]=inv; norm[p+2]=gz*inv;
      const chalk=noise(u*.059,v*.054), grit=noise(u*.18,v*.161);
      const cold=smooth(-29,-91,y), gold=smooth(271,436,v);
      const stone=clamp((slope-.16)*1.42+.83*(chalk-.46)+.19*cold-.16*gold);
      const pale=tint(col(0xe1ce9d),col(0xdbdac3),smooth(345,481,u));
      const sand=tint(tint(pale,col(0xd7ba82),gold),col(0x526d7c),cold);
      const warm=tint(col(0x678578),col(0x72815b),smooth(-323,-476,u));
      const rock=tint(warm,col(0x263b51),cold);
      const tone=.67+.29*grit+.29*chalk;
      for (let s=0;s<3;s++) color[c+s]=tone*mix(sand[s],rock[s],stone);
      const cavity=smooth(.14,2.4,(l+r+t+d)*.25-y);
      color[c+3]=(1-.31*cavity)*(1-(shade.get(id)||0));
      marine[p]=stone-1;
    }
    if (row && colNo) {
      indices[cursor++]=k-width-1; indices[cursor++]=k-1; indices[cursor++]=k-width;
      indices[cursor++]=k-1; indices[cursor++]=k; indices[cursor++]=k-width;
    }
  }
  const mesh=new B.Mesh('Pelagic shelf / '+i+':'+j,scene);
  mesh.setVerticesData('position',pos,false,3);
  mesh.setVerticesData('normal',norm,false,3);
  mesh.setVerticesData('color',color,false,4);
  mesh.setVerticesData('marine',marine,false,3);
  mesh.setIndices(indices);
  mesh.hasVertexAlpha=false;
  mesh.isPickable=false;
  return mesh;
}

// A low, embedded cap follows the slope instead of floating at the uphill
// edge. All hard scatter is below the 1.35 m seabed clearance. The taller
// silhouettes are soft blades, with only their tips responding to current.
function cap(b,x,z,w,h,color,rnd,shade) {
  const phase=rnd(0,TAU), n=7, d=w*rnd(.61,.94);
  const centre=roundHeightAt(x,z);
  let previous;
  for (const [r,y,tone] of [[1,-.22,.46],[.86,.42,.81],[.47,.87,1]]) {
    const base=b.p.length/3;
    for (let k=0;k<n;k++) {
      const a=phase+k*TAU/n, width=r*rnd(.89,1.12);
      const u=x+cos(a)*w*width, v=z+sin(a)*d*width;
      const height=roundHeightAt(u,v)+h*y*(1+.1*sin(a*3));
      b.point([u,height,v],scale(color,tone*rnd(.86,1.07)),0);
    }
    if (previous!==undefined) b.lathe(previous,base,n);
    previous=base;
  }
  const peak=b.point([x,centre+h,z],color,0);
  for (let k=0;k<n;k++) b.i.push(peak,previous+(k+1)%n,previous+k);
  const r=w+.86;
  for (let i=ceil(cell(x-r));i<=floor(cell(x+r));i++)
    for (let j=ceil(cell(z-r));j<=floor(cell(z+r));j++) {
      const strength=.53*(1-smooth(.02,1,((world(i)-x)**2+(world(j)-z)**2)/(r*r)));
      const id=key(i,j);
      if (strength>(shade.get(id)||0)) shade.set(id,strength);
    }
}

// Rooted eelgrass rosettes: asymmetric leaves arch into sunlit tips.
function shoots(b,x,z,rnd) {
  const length=rnd(.61,1.94), turn=rnd(0,TAU);
  const main=tint(col(0x387957),col(0x93a04f),rnd());
  const base=scale(main,.31), tip=tint(main,col(0xe0c376),.38);
  for (let k=0;k<13;k++) {
    const a=turn+k*2.39996, dx=cos(a), dz=sin(a);
    const spread=k%3===0?1.25:.36, u=x+dx*spread, v=z+dz*spread;
    const y=roundHeightAt(u,v)-.06, h=length*rnd(.39,1.18), w=.056*h;
    const mx=u+.22*dx*h, mz=v+.22*dz*h;
    const start=b.point([u+w*dz,y,v-w*dx],base,1);
    b.point([u-w*dz,y,v+w*dx],base,1);
    b.point([mx-w*dz,y+.64*h,mz+w*dx],main,1,h*.053);
    b.point([mx+w*dz,y+.64*h,mz-w*dx],main,1,h*.053);
    b.point([u+(.51*dx+.18)*h,y+h,v+.48*h*dz],tip,1,h*.18);
    b.quad(start,start+1,start+2,start+3);
    b.i.push(start+3,start+2,start+4);
  }
}

// Colonies shift from ochre tube sponges to luminous glassy mouths beneath
// the photic shelf. Each opening has a rim and a recessed interior.
function sponges(b,x,z,rnd,cold) {
  const phase=rnd(0,TAU), size=rnd(.37,.94);
  const body=cold?col(0x255475):tint(col(0xc8853d),col(0x9e535e),rnd());
  const rim=cold?col(0x5de3dc):col(0xf1c891);
  for (let k=0;k<4;k++) {
    const a=phase+k*TAU/4, dx=cos(a), dz=sin(a), radius=rnd(.12,.42);
    const u=x+dx*radius, v=z+dz*radius, y=roundHeightAt(u,v), h=size*rnd(.46,1.08);
    let previous;
    for (const [r,t,ink,glow] of [[.13,-.21,scale(body,.34),0],[.2,.94,body,0],
        [.18,1,rim,cold?.43:.02],[.125,.98,rim,cold?.31:0],[.09,.67,scale(body,.11),0]]) {
      const ring=b.p.length/3;
      for (let j=0;j<5;j++) {
        const theta=phase+j*TAU/5;
        b.point([u+h*(dx*t*.29+r*cos(theta)),y+t*h,v+h*(dz*t*.29+r*sin(theta))],ink,1,0,glow);
      }
      if (previous!==undefined) b.lathe(previous,ring,5);
      previous=ring;
    }
    for (let j=1;j<4;j++) b.i.push(previous,previous+j+1,previous+j);
  }
}

// Delicate branched fans fill exposed shoulders between the low colonies.
// The branching ribs share their stem vertices, so a gust cannot pull the
// tips loose. Only the cold-water tips carry a glimmer.
function seaFans(b,x,z,rnd,cold) {
  const phase=rnd(0,TAU), size=rnd(1.06,2.17);
  const centre=cold?col(0x425677):tint(col(0xca652e),col(0xb54f54),rnd());
  const foot=scale(centre,.28), crest=cold?col(0x67d0d1):col(0xffc774);
  for (let s=0;s<3;s++) {
    const a=phase+s*TAU/3, dx=cos(a), dz=sin(a), h=size*rnd(.64,1.19);
    const u=x+.27*dx, v=z+.27*dz, y=roundHeightAt(u,v)-.09;
    const lean=rnd(.16,.42);
    let prev;
    for (let j=0;j<=4;j++) {
      const f=j*.25, width=h*(.027-.02*f), sway=.127*h*f*f;
      const px=u+dx*lean*h*f*f, pz=v+dz*lean*h*f*f, py=y+f*h;
      const ink=j===4?crest:tint(foot,centre,f);
      const k=b.point([px-width*dz,py,pz+width*dx],ink,1,sway);
      b.point([px+width*dz,py,pz-width*dx],ink,1,sway);
      if (j) b.quad(prev,prev+1,k+1,k);
      prev=k;
      if (!j || j===4) continue;
      for (const side of [-1,1]) {
        const spread=side*h*(.16+.13*sin(f*Math.PI))*rnd(.72,1.18);
        const mx=px+.63*spread*dz, mz=pz-.63*spread*dx;
        const m=b.point([mx,py+.046*h,mz],centre,1,sway+.02*h);
        b.point([mx+.02*h*dx,py+.096*h,mz+.02*h*dz],ink,1,sway+.02*h);
        b.point([px+spread*dz,py+.227*h,pz-spread*dx],crest,1,sway+.06*h,cold?.43:.015);
        b.i.push(k+(side>0?1:0),m,m+1,m+1,m,m+2);
      }
    }
  }
}

function scatterTile(b,i,j,x,z,size,shade) {
  const rnd=generator(0xb75b+Math.imul(i,3939749)+Math.imul(j,19349663));
  // Deliberately use a separate seed here: adding a new outcrop must not
  // change a single existing colony, including across a sector boundary.
  for (const c of ECHO_CHANNELS) for (const [side,r] of shoulders[c.id]) {
    const u=DIVE_CIRCLE.x+r*c.x-side*c.z,v=DIVE_CIRCLE.z+r*c.z+side*c.x;
    if (u<x || u>=x+size || v<z || v>=z+size) continue;
    const random=generator(Math.floor(603*u+47*v));
    for (let k=0;k<45;k++) {
      const cross=-Math.sign(side)*random(.6,5.3), fore=random(-3.3,2.2);
      const a=u-cross*c.z+fore*c.x, d=v+cross*c.x+fore*c.z;
      const w=random(.44,1.45), h=roundHeightAt(a,d);
      nodule(b,[a,h-.24,d],w,w*random(.45,1.13),w*.81,
        tint(col(0x1e3448),col(0x3f6071),random()),random);
    }
    for (let k=0;k<12;k++) {
      const a=u+random(-2.4,2.4), d=v+random(-1.8,1.8);
      if (k%2) seaFans(b,a,d,random,true);
      else sponges(b,a,d,random,true);
    }
  }
  // Stratify the deposits so even routes that miss every marked site have
  // nearby cover. Existing colonies and each authored landing own their area.
  for (let p=0;p<12;p++) {
    if (rnd()<.13) continue;
    const u=x+size*((p%4)+rnd(.05,.95))/4;
    const v=z+size*(floor(p/4)+rnd(.05,.95))/3;
    if (!inDiveBounds(u,v,-44) || (abs(u)<351 && v>=-364 && v<=285)) continue;
    if (sites.some(([sx,sz])=>(u-sx)**2+(v-sz)**2<39*39)) continue;
    const y=roundHeightAt(u,v), cold=y< -48, w=rnd(.52,2.41);
    const cover=noise(.029*u,.034*v), angle=rnd(0,TAU);
    const dx=cos(angle), dz=sin(angle);
    const color=cold?tint(col(0x233248),col(0x406780),rnd()):
      tint(col(0x647f70),col(0xa39770),rnd());
    cap(b,u,v,w,min(.98,w*.61),color,rnd,shade);
    if (cover>.47) {
      const r=w*rnd(.29,.61);
      cap(b,u+dx*w*1.26,v+dz*w*1.26,r,r*.52,scale(color,.87),rnd,shade);
    }
    const tx=u-dx*(w+.65), tz=v-dz*(w+.65);
    if (!cold && (cover>.5 || (u< -365 && cover>.27))) {
      if (u>390 && cover<.79) seaFans(b,tx,tz,rnd,false);
      else shoots(b,tx,tz,rnd);
    }
    else if (rnd()<(cold?.68:.54)) sponges(b,tx,tz,rnd,cold);
    else seaFans(b,tx,tz,rnd,cold);
  }
}

export function buildRoundTerrain(B,scene,prior) {
  const source=prior.meshes.find(mesh=>mesh.metadata?.natural);
  const material=source.material, natural=source.metadata.natural;
  const group=new B.TransformNode('Pelagic ring / seabed',scene);
  const seam=collectSeam(prior), shade=new Map(), sectors=[];
  const size=60, limit=ceil((DIVE_CIRCLE.radius+110)/size);
  let lite=false;
  function install(mesh,range) {
    mesh.metadata={kind:'terrain',natural};
    mesh.material=material;
    mesh.parent=group;
    mesh.computeWorldMatrix(true);
    mesh.freezeWorldMatrix();
    mesh.isVisible=false;
    const box=mesh.getBoundingInfo().boundingBox;
    sectors.push({mesh,range,lo:box.minimumWorld,hi:box.maximumWorld});
  }
  // Plan the ocean out to a full visibility radius past the navigation rim,
  // not to the corners of its bounding box. Both old and new tiles are
  // aligned at x = ±420, z = -460 and 380 without overlapping triangles.
  const floor=[];
  for (let j=-limit;j<limit;j++) for (let i=-limit;i<limit;i++) {
    const x=i*size, z=j*size-40;
    const nearX=clamp(DIVE_CIRCLE.x,x,x+size), nearZ=clamp(DIVE_CIRCLE.z,z,z+size);
    if (!inDiveBounds(nearX,nearZ,-110)) continue;
    if (apron(x+size/2,z+size/2)>0) floor.push([i,j,x,z]);
    if (!inDiveBounds(nearX,nearZ,-44) || (x>=-350 && x+size<=350 && z>=-363 && z+size<=284)) continue;
    const b=new Batch('Pelagic colonies / '+i+':'+j);
    scatterTile(b,i,j,x,z,size,shade);
    if (!b.i.length) continue;
    const {mesh,c}=b.mesh(B,scene,material,natural);
    mesh.setVerticesData('color',c,false,4);
    install(mesh,.68);
  }
  for (const [i,j,x,z] of floor) install(floorTile(B,scene,i,j,x,z,size,seam,shade),1);

  function update(t,dt,camera) {
    if (!camera) return;
    const p=camera.position;
    const radius=clamp(2.14/(scene.fogMode?scene.fogDensity:.025),55,106);
    for (const {mesh,lo,hi,range} of sectors) {
      const reach=radius*range*(lite?(range<1?.73:.87):1)+1.2;
      const dx=max(lo.x-p.x,0,p.x-hi.x), dy=max(lo.y-p.y,0,p.y-hi.y), dz=max(lo.z-p.z,0,p.z-hi.z);
      mesh.isVisible=dx*dx+dy*dy+dz*dz<reach*reach;
    }
  }
  function setQuality(mode) { lite=mode==='lite'||mode==='low'; }
  function dispose() { group.dispose(false,false); }
  return {heightAt:roundHeightAt,obstacles:[],meshes:sectors.map(s=>s.mesh),update,setQuality,dispose,group};
}
