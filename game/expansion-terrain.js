/**
 * The outer reaches: a connected seafloor around the original dive sites.
 * The shelf continues a full optical range beyond every chart edge. Metres,
 * right-handed; +Z is the shallow southern bank. No texture duplication:
 * these patches and the original floor use the same material and atlas.
 */
import {
  heightAt as innerHeight, Batch, generator, noise, col, scale, tint, nodule,
  makeObstacles, fronds
} from './terrain.js';

const {sin, cos, abs, floor, min, max, hypot, exp} = Math;
const clamp = (n, lo=0, hi=1) => min(hi, max(lo, n));
const mix = (a, b, f) => a + (b-a)*f;
const smooth = (a,b,f) => {const t=clamp((f-a)/(b-a)); return t*t*(3-2*t);};
const hill = (x,z) => exp(-(x*x + z*z));
const distance = (x,z) => hypot(max(abs(x)-180,0), max(abs(z)-180,0));
const TAU = 2*Math.PI;

// South: a scalloped lagoon lip cut by tidal passes. North: the old canyon
// bends under the new hydrothermal basin instead of ending at the old limit.
function relief(x,z) {
  const d=distance(x,z);
  if (d===0) return innerHeight(x,z);
  const broad=noise(x*.018,z*.019)-.5;
  const grain=noise(.064*x,.067*z)-.5;
  const rubble=noise(.125*x,.123*z)-.5;
  const low=sin(.078*x + 2.1*sin(.045*z));
  const high=cos(.097*z - 1.4*cos(.039*x));
  const rough=10.5*broad+3.3*grain+1.2*rubble+.62*low*high;
  const bank=211+8*sin(.038*x)+4*cos(.073*x)+broad*6;
  const pass=1-.86*hill((x-31)/18,0)-.92*hill((x+151)/16,0)-.70*hill((x-236)/15,0);
  let y=-40+.139*min(z,152)-.075*max(0,z-158)+rough;
  y+=11.3*hill((z-bank)/12,0)*pass-5.8*hill((z-bank-18)/12,0);
  // West coast: sand-filled reef spurs and inclined fault terraces.
  const western=smooth(-155,-218,x);
  const spur=x+249+10*sin(z*.044)+5*high+4*broad;
  y+=western*(9*hill((spur+29)/10,0)+6.5*hill((spur-35)/12,0)
    -7.7*hill((spur-3)/20,(z+72)/72)+2.9*high);
  y+=17*hill((x+261)/28,(z+214)/43)-11*hill((x+196)/40,(z+258)/52)
    +16*hill((x+116)/30,(z+283)/44)+12*hill((x+21)/31,(z+224)/20);
  // East coast: parallel ledges cross the cavern approach.
  const ridge=x-260+11*sin(.039*z)-7*low;
  y+=smooth(167,230,x)*(10*hill((ridge-5)/14,0)-7*hill((ridge+26)/16,0)
    +3.4*sin(.052*z+1.65*low));
  y+=14*hill((x-220)/46,(z+117)/20)-8*hill((x-280)/46,(z+247)/42);
  const rift=70+28*smooth(-178,-275,z)-18*smooth(-280,-328,z)+4*sin((z+278)*.061);
  const flank=abs(x-rift+grain*7);
  const trench=smooth(-145,-188,z);
  y-=trench*(13.5*smooth(63,30,flank)+22.3*smooth(41,13,flank));
  y+=trench*8.6*hill((flank-61)/13,0);
  // Protected viewing lanes. The cavern is aligned with its through passage;
  // its glide path and the bases of the vent stacks rest on gentle floors.
  const kelp=hypot((x+244)/39,(z-38)/32);
  const glass=hypot(((x-228)-.5*(z+210))/42,((z+210)+.5*(x-228))/26);
  const vents=hypot((x-98)/32,(z+278)/31);
  const fine=1.4*grain+.32*low+.30*high+.39*rubble;
  y=mix(y,-37+.036*(z-38)+fine,smooth(1.87,.68,kelp));
  y=mix(y,-64.4+fine,smooth(1.78,.88,glass));
  y=mix(y,-113.3+fine*1.25,smooth(1.60,.90,vents));
  const target=clamp(y,-124,-6.4);
  return d>=37 ? target : mix(innerHeight(x,z),target,smooth(0,37,d));
}

// The core uses 28 intervals per 40 m. Keep every one of its edge vertices,
// then use twice the spacing on outward axes. All sectors share one lattice;
// there are neither skirts hiding cracks nor T-junctions at the transition.
const world = k => k>126 ? 180+(k-126)*20/7 : k< -126 ? -180+(k+126)*20/7 : k*10/7;
const cell = v => v>180 ? 126+(v-180)*.35 : v< -180 ? -126+(v+180)*.35 : v*.7;
const stride=423;
const samples=new Float32Array(stride*423);
function elevation(i,j) {
  if (i< -211||i>211||j< -225||j>197) return relief(world(i),world(j));
  const k=i+211+(j+225)*stride;
  if (!samples[k]) samples[k]=relief(world(i),world(j));
  return samples[k];
}

// Query the exact triangle beneath the diver, not a second approximation of
// the noise field. Preserve the original analytical floor inside the old map.
export function expansionHeightAt(x,z) {
  const excess=max(abs(x),abs(z))-180;
  if (excess<=0) return innerHeight(x,z);
  const a=cell(x), b=cell(z), i=floor(a), j=floor(b), u=a-i, v=b-j;
  const right=elevation(i+1,j), lower=elevation(i,j+1);
  const h=u+v<=1 ? (1-u-v)*elevation(i,j)+u*right+v*lower
    : (u+v-1)*elevation(i+1,j+1)+(1-v)*right+(1-u)*lower;
  // On the very edge reconcile the small difference between the original
  // continuous function and its sampled mesh without a camera jolt.
  return excess<1.3 ? mix(innerHeight(x,z),h,smooth(0,1.3,excess)) : h;
}

function seamData(terrain) {
  const edge=new Map(), replaced=[];
  for (const mesh of terrain.meshes) {
    const tile=/^Continental shelf \/ (-?\d+):(-?\d+)$/.exec(mesh.name);
    if (!tile) continue;
    const ring=max(abs(+tile[1]),abs(+tile[2]));
    // A caller using the original no-options builder may have its old empty
    // horizon apron. Disable that apron so the two beds cannot z-fight.
    if (ring>4) {
      if (mesh.isEnabled()) {mesh.setEnabled(false); replaced.push(mesh);}
      continue;
    }
    if (ring!==4) continue;
    const p=mesh.getVerticesData('position'), c=mesh.getVerticesData('color');
    const n=mesh.getVerticesData('normal'), m=mesh.getVerticesData('marine');
    for (let k=0; k<29*29; k++) {
      const x=p[k*3], z=p[k*3+2];
      if (max(abs(x),abs(z))!==180) continue;
      const key=Math.round(x*.7)+1024*Math.round(z*.7);
      edge.set(key,{y:p[k*3+1],c:c.slice(k*4,k*4+4),n:n.slice(k*3,k*3+3),m:m[k*3]});
    }
  }
  return {edge,replaced};
}

function sediment(x,y,z,slope) {
  const sandWave=noise(x*.074,z*.063), grit=noise(x*.174,z*.181);
  const depth=smooth(-25,-90,y);
  const mineral=smooth(-188,-253,z)*smooth(143,68,abs(x-90));
  const quartz=smooth(156,224,x)*smooth(-85,-191,z);
  const forest=smooth(-175,-220,x)*smooth(97,46,abs(z-30));
  const stony=clamp(1.28*slope-.19+(sandWave-.45)*.92+mineral*.29+forest*.16);
  let sand=tint(col(0xe1ce9d),col(0x547b79),depth);
  let stone=tint(col(0x668166),col(0x2b4d60),depth);
  if (forest) {
    sand=tint(sand,col(0xc0a76e),forest);
    stone=tint(stone,col(0x657053),forest);
  }
  if (mineral) {
    sand=tint(sand,tint(col(0x385669),col(0xa17b4e),smooth(.48,.81,grit)),mineral);
    stone=tint(stone,col(0x283748),mineral);
  }
  if (quartz) {
    sand=tint(sand,col(0xa3c0b0),quartz);
    stone=tint(stone,col(0x537688),quartz);
  }
  return [scale(tint(sand,stone,stony),.67+.29*grit+.29*sandWave),stony-1];
}

function floorPatch(b,i,j,edge,shade) {
  const i0=Math.round(cell(i*40-20)), j0=Math.round(cell(j*40-20));
  const width=abs(i)<5?28:14, length=abs(j)<5?28:14;
  const normals=new Float32Array(3*(width+1)*(length+1));
  const light=new Float32Array((width+1)*(length+1));
  for (let row=0;row<=length;row++) for (let col=0;col<=width;col++) {
    const u=i0+col, v=j0+row, x=world(u), z=world(v), key=u+1024*v;
    const rim=edge.get(key);
    let k;
    if (rim) {
      // Match all of color, cached illumination, layer, normal and position.
      k=b.point([x,rim.y,z],rim.c,rim.m);
      normals.set(rim.n,3*k); light[k]=rim.c[3];
    } else {
      const y=elevation(u,v), a=elevation(u-1,v), c=elevation(u+1,v);
      const d=elevation(u,v-1), f=elevation(u,v+1);
      const sx=(a-c)/(world(u+1)-world(u-1)), sz=(d-f)/(world(v+1)-world(v-1));
      const inv=1/Math.sqrt(1+sx*sx+sz*sz);
      const [tint,kind]=sediment(x,y,z,hypot(sx,sz));
      k=b.point([x,y,z],tint,kind);
      normals[3*k]=sx*inv; normals[3*k+1]=inv; normals[3*k+2]=sz*inv;
      const hollow=smooth(.14,2.4,(a+c+d+f)*.25-y);
      light[k]=(1-.29*hollow)*(1-(shade.get(key)||0));
    }
    if (row && col) b.quad(k-width-2,k-1,k,k-width-1);
  }
  return {normals,light};
}

// Baked contact visibility, sampled on the same lattice as the floor. Storing
// by world sample rather than by tile keeps shadows continuous at cell edges.
function groundShade(shade,x,z,w,d,h) {
  const px=x+.32*h, pz=z+.18*h, sx=w*1.28+.95, sz=d*1.28+.95;
  for (let u=floor(cell(px-sx));u<=cell(px+sx);u++)
    for (let v=floor(cell(pz-sz));v<=cell(pz+sz);v++) {
      const a=(world(u)-px)/sx, b=(world(v)-pz)/sz;
      const strength=.63*(1-smooth(.06,1,a*a+b*b)), key=u+1024*v;
      if (strength>(shade.get(key)||0)) shade.set(key,strength);
    }
}

// Small fans of sea pens follow the warmer seams around the trench. A fan
// is a bent stalk with paired, tapering pinnules and a luminous leading edge.
function seaPens(b,x,y,z,size,rnd,deep) {
  const stem=col(deep?0x615250:0xa04f32);
  const tissue=col(deep?0x478d91:0xdd8050), tips=col(deep?0x72e4df:0xffcb7b);
  const phase=rnd(0,TAU);
  for (let i=0;i<3;i++) {
    const a=phase+i*2.07, h=size*rnd(.58,1.26);
    const dx=cos(a), dz=sin(a), lean=rnd(.12,.36);
    const point=(t,s=0)=>[x+h*(dx*(t*lean+.13)-dz*s),y+h*t,z+h*(dz*(t*lean+.13)+dx*s)];
    b.tube(point(-.24),point(1),h*.042,h*.014,stem,tissue,4,1,.01);
    for (let j=0;j<6;j++) {
      const t=.25+.115*j, spread=.09+.1*sin(.58*j);
      for (const side of [-1,1]) {
        const k=b.point(point(t),stem,1);
        b.point(point(t+.08),tissue,1);
        b.point(point(t+.21,side*spread*.86),tips,1,0,deep?.56:.08);
        b.point(point(t+.11,side*spread),tissue,1,0,deep?.22:.04);
        b.quad(k,k+1,k+2,k+3);
      }
    }
  }
}

// Shallow shoots grow together in current-swept beds. Lower on the shelf
// the same sand pockets host short, coloured clusters of cup sponges.
function meadow(b,i,j) {
  const rnd=generator(63071+Math.imul(i,81947)+Math.imul(j,65213));
  for (let n=0;n<14;n++) {
    const x=i*40+rnd(-20,20), z=j*40+rnd(-20,20);
    if (abs(x)>348 || z< -356 || z>280 || distance(x,z)<3.2) continue;
    const y=expansionHeightAt(x,z);
    const cover=noise(.033*x,.041*z)+.19*noise(.071*x,.08*z);
    if (y< -48) {
      if (cover<.46||rnd()>.57) continue;
      const size=rnd(.34,1.20), base=col(0x284b55), lip=col(rnd()<.48?0x44bfbb:0x6fafd8);
      const count=3+floor(rnd(0,4));
      for (let k=0;k<count;k++) {
        const a=k*TAU/count, u=x+size*.27*cos(a),v=z+size*.27*sin(a);
        const ground=expansionHeightAt(u,v), h=size*rnd(.36,1.03), r=size*rnd(.09,.16);
        const start=[u,ground-.13,v],tip=[u+h*.31*cos(a),ground+h,v+h*.31*sin(a)];
        const mouth=[tip[0],tip[1]+r*.18,tip[2]];
        b.tube(start,tip,r*.63,r,base,scale(lip,.44),5,1);
        b.tube(tip,mouth,r,r*1.02,lip,lip,5,1,.31);
        b.cap(mouth,[0,1,0],r*.77,scale(base,.25),5,1);
      }
      continue;
    }
    if (cover<.45) continue;
    const plant=col(rnd()<.42?0x558354:0x739947), sun=col(0xaaa454);
    const h=rnd(.47,1.62)*(.55+cover), heading=rnd(-.56,.56);
    for (let k=0;k<5;k++) {
      const u=x+rnd(-1.85,1.85), v=z+rnd(-.8,.8), ground=expansionHeightAt(u,v);
      for (let leaf=0;leaf<5;leaf++) {
        const a=leaf*TAU/5+heading, len=h*rnd(.46,1.12), w=rnd(.03,.069)*len;
        const dx=cos(a),dz=sin(a), s=len*rnd(.21,.51);
        const lower=b.point([u+w*dz,ground-.13,v-w*dx],scale(plant,.32),1);
        b.point([u-w*dz,ground-.13,v+w*dx],scale(plant,.43),1);
        const midX=u+s*.41*dx, midZ=v+s*.41*dz, midY=ground+len*.54;
        b.point([midX-w*dz,midY,midZ+w*dx],plant,1,len*.054);
        b.point([midX+w*dz,midY,midZ-w*dx],plant,1,len*.054);
        b.point([u+s*dx+len*.27,ground+len,v+s*dz+heading*.26*len],sun,1,len*.16);
        b.quad(lower,lower+1,lower+2,lower+3);
        b.i.push(lower+3,lower+2,lower+4);
      }
    }
  }
}

const darkRock=[0x284559,0x395266,0x343537,0x3e5154];
const lightRock=[0x827759,0x81846a,0x617e73,0x8e926d];
const paleRock=[0x708b8c,0x84a5a1,0x647b87,0x49878c];
function scatter(b,detail,i,j,shade,box) {
  const rnd=generator(92461+Math.imul(i,73856093)+Math.imul(j,19349663));
  const count=3+floor(5*noise(.036*i*40,.043*j*40));
  for (let n=0;n<count;n++) {
    const x=i*40+rnd(-18,18),z=j*40+rnd(-18,18);
    if (abs(x)>351 || z< -363 || z>284 || distance(x,z)<5) continue;
    const y=expansionHeightAt(x,z), cold=y< -48;
    const cavern=x>162 && z< -139;
    const palette=cavern?paleRock:cold?darkRock:lightRock;
    // Keep the reserved through-swims unobstructed. Only pebbles and
    // low-growth life reach into those regions; the landmark owns the skyline.
    const reserved=hypot(x+244,z-38)<46 || hypot(x-226,z+209)<40 || hypot(x-98,z+278)<36;
    const w=reserved ? rnd(.35,.83) : rnd(.78,3.58);
    const d=w*rnd(.68,1.27), h=min(w*rnd(.38,.95),-y-4);
    const cx=expansionHeightAt(x+w,z)-expansionHeightAt(x-w,z);
    const cz=expansionHeightAt(x,z+d)-expansionHeightAt(x,z-d);
    if (abs(cx)+abs(cz)>2.1*h) continue;
    const rock=col(palette[floor(rnd(0,palette.length))],rnd(.82,1.19));
    const start=b.p.length;
    nodule(b,[x,y-.14*h,z],w,h,d,rock,rnd,w>2?8:6);
    // Derive conservative collision volumes from the final jagged silhouette.
    // The low scree can always be crossed within the diver's floor clearance.
    let x0=x,x1=x,y0=y,y1=y,z0=z,z1=z,clearance=0;
    for (let k=start;k<b.p.length;k+=3) {
      const a=b.p[k],q=b.p[k+1],c=b.p[k+2];
      x0=min(x0,a);x1=max(x1,a);y0=min(y0,q);y1=max(y1,q);z0=min(z0,c);z1=max(z1,c);
      clearance=max(clearance,q-expansionHeightAt(a,c));
    }
    if (clearance>1.08) box([(x0+x1)/2,(y0+y1)/2,(z0+z1)/2],(x1-x0)/2,(y1-y0)/2,(z1-z0)/2);
    groundShade(shade,x,z,w,d,h);
    // Talus and sessile colonies are separate near-field draws.
    for (let k=0;k<2;k++) {
      const angle=rnd(0,TAU), u=x+cos(angle)*w*1.19, v=z+sin(angle)*d*1.19;
      const s=min(.68,rnd(.16,.48)*w);
      nodule(detail,[u,expansionHeightAt(u,v)-s*.17,v],s,s*.63,s*.84,scale(rock,rnd(.72,1.31)),rnd,5);
    }
    const u=x+w*1.36, v=z+d*.32, foot=expansionHeightAt(u,v);
    if (!cold && rnd()<.76) {
      const long=y< -20 && !reserved && rnd()<.32;
      fronds(detail,[u,foot-.12,v],long?rnd(2,4.9):rnd(.63,1.66),rnd,long);
    } else if (rnd()<(cold?.45:.61)) {
      seaPens(detail,u,foot,v,rnd(.68,1.55),rnd,cold);
    }
  }
}

export function buildExpansionTerrain(B,scene,baseTerrain) {
  const source=baseTerrain.meshes.find(mesh=>mesh.metadata?.natural);
  const material=source.material, atlas=source.metadata.natural;
  const {edge,replaced}=seamData(baseTerrain);
  const group=new B.TransformNode('Outer reaches / connected shelf',scene);
  const {list:obstacles,box}=makeObstacles(B);
  const sectors=[], shade=new Map();
  let lite=false;
  function install(batch,range,surface) {
    if (!batch.i.length) return;
    const {mesh,c,normals}=batch.mesh(B,scene,material,atlas);
    if (surface) {
      normals.set(surface.normals);
      mesh.setVerticesData('normal',normals,false,3);
      for (let i=0;i<surface.light.length;i++) c[4*i+3]=surface.light[i];
    }
    mesh.setVerticesData('color',c,false,4);
    mesh.parent=group;
    mesh.computeWorldMatrix(true);
    mesh.freezeWorldMatrix();
    mesh.isVisible=false;
    const bounds=mesh.getBoundingInfo().boundingBox;
    sectors.push({mesh,range,lo:bounds.minimumWorld,hi:bounds.maximumWorld});
  }

  // First collect all contact footprints; then light the floor, including
  // vertices belonging to two adjacent patches. No per-frame geometry writes.
  for (let j=-9;j<=7;j++) for (let i=-9;i<=9;i++) {
    if (max(abs(i),abs(j))<=4) continue;
    const b=new Batch('Outer outcrops / '+i+':'+j);
    const detail=new Batch('Outer colonies / '+i+':'+j);
    scatter(b,detail,i,j,shade,box);
    meadow(detail,i,j);
    install(b,.83); install(detail,.53);
  }
  for (let j=-11;j<=9;j++) for (let i=-10;i<=10;i++) {
    if (max(abs(i),abs(j))<=4) continue;
    const b=new Batch('Outer shelf / '+i+':'+j);
    install(b,1,floorPatch(b,i,j,edge,shade));
  }

  function update(t,dt,camera) {
    if (!camera) return;
    const p=camera.position;
    const radius=clamp(2.14/(scene.fogMode?scene.fogDensity:.025),55,106);
    for (const {mesh,lo,hi,range} of sectors) {
      const reach=radius*range*(lite?(range<1?.73:.87):1)+1.2;
      const dx=max(lo.x-p.x,0,p.x-hi.x),dy=max(lo.y-p.y,0,p.y-hi.y),dz=max(lo.z-p.z,0,p.z-hi.z);
      mesh.isVisible=dx*dx+dy*dy+dz*dz<reach*reach;
    }
  }
  function setQuality(mode) { lite=mode==='lite'||mode==='low'; }
  function dispose() {
    group.dispose(false,false);
    for (const mesh of replaced) if (!mesh.isDisposed()) mesh.setEnabled(true);
  }
  return {heightAt:expansionHeightAt,obstacles,update,setQuality,dispose,group,meshes:sectors.map(s=>s.mesh)};
}
