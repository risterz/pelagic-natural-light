/**
 * Pelagic · Echinoderms. Metres, +Y out of the bed, +Z along a feeding track.
 * The animal, its field-camera target and its scan point share a single
 * terrain-aligned frame. Both renderers consume the same posed vertex data.
 */
import {sculpture,tissueMaterial} from './expansion-wildlife.js';

const {sin,cos,PI,max,min,abs,sqrt,floor,pow,hypot}=Math, TAU=2*PI;
const sat=n=>min(1,max(0,n));
const records=[
  {id:'blue-sea-star',name:'Blue sea star',scientific:'Linckia laevigata',region:'reef',
   radius:.215,closeUp:[.32,.48,0],
   habitatHint:'Look straight down the sandy lane between the reef terraces.',
   description:'Look for the pale sieve plate just off centre. The rounded blue arms lift at their tips as tiny tube feet underneath move the star.',
   icon:'M26 16Q25 9 29 3Q33 0 33 6L34 16Q39 17 47 13Q56 10 52 16Q47 21 37 23Q41 27 45 35Q46 40 41 38L30 28Q25 34 21 36Q13 42 14 36Q15 32 23 23L10 21Q3 20 7 16Q10 14 26 16Z'},
  {id:'long-spined-urchin',name:'Long-spined urchin',scientific:'Diadema setosum',region:'wreck',
   radius:.315,closeUp:[.49,.48,.023],
   habitatHint:'Descend to the seabed on the approach to the wreck.',
   description:'Peer between the moving spines. Five pale spots surround an orange ring on the dark shell, a useful way to tell this urchin apart.',
   icon:'M28 13L30 0L32 13L40 3L36 15L50 8L39 18L58 17L40 22L55 27L38 25L50 37L35 28L38 40L31 30L28 42L26 29L17 39L22 27L7 34L20 23L1 23L19 20L5 11L22 16L15 4L26 14L24 3ZM27 21a3 3 0 1 0 6 0a3 3 0 1 0 -6 0Z'},
  {id:'red-sea-cucumber',name:'Giant red sea cucumber',scientific:'Apostichopus californicus',region:'open',
   radius:.29,closeUp:[.53,.33,0],
   habitatHint:'Drop to the sandy shelf east of Open Blue, about 48 m down.',
   description:'The pale spikes are soft projections of the skin. Watch a wave of contractions move down the red body as the feeding tentacles probe the sand.',
   icon:'M3 24Q3 16 10 14L13 8L16 13L21 6L23 12L29 8L32 13L39 10L40 15L46 12L47 16Q54 17 57 23L53 23L58 27L51 27L54 31Q49 34 36 31L24 29Q5 33 3 24Z'},
  {id:'basket-star',name:'Basket star',scientific:'Gorgonocephalus eucnemis',region:'caverns',
   radius:.36,closeUp:[.51,.65,.035],
   habitatHint:'Follow the floor just outside the mouth of Glass Caverns.',
   description:'Trace a single arm out from the disc. It splits again and again, ending in curls that unfurl in the current to catch passing food.',
   icon:'M28 18Q20 13 20 7L14 9Q13 3 18 6L22 2L22 7Q25 13 28 14L29 7L27 4L31 5L34 2L32 8L32 16L41 10L45 4L44 10Q54 4 54 10L50 9L44 13L50 16L42 15L35 20L45 22L55 17L51 22L58 24L51 25L54 31L47 25L36 24L42 33L49 36L43 36L41 41L40 35L35 32L31 26L25 35L26 41L23 38L17 39L22 34L24 27L14 34L7 32L15 30L15 25L18 29L25 22L13 21L5 27L8 22L3 18L11 19L7 13L15 18Z'}
];

// [east, north, scale, yaw]. The lead of each set stays in the journal's
// named area in Lite mode. Additional patches are real, scannable instances.
const patches=[
  [[-47.5,55.25,1,.36],[-46.75,57.5,.68,1.4]],
  [[30.5,-4,1,-.2],[32,-2.5,.73,1.1],[31.75,-5.5,.56,.4]],
  [[-66.75,-63.75,1,-.16],[-234.75,40.5,.93,.55],[-77.25,-72,.82,2.5],[-68.25,-62.5,.69,1.9]],
  [[205,-201,1,.32],[76.75,-112,.88,-.3],[82,-262,.82,1.7],[203.5,-202,.61,2.2]]
];
const clearance=[.023,.052,.049,.036];
const palette=[
  [9,12,26],[255,202,107],[255,245,211],[41,45,80],
  [32,85,193],[63,138,231],[138,226,240],[255,100,27],
  [93,26,32],[193,56,36],[247,152,81],[244,204,142],
  [234,210,179],[211,108,59],[126,53,28],[245,234,202]
];

// The main island stores the aboral skin. The lower strip holds separately
// mapped tapering papillae, variegated spines and articulated arm segments.
function atlasFor(type) {
  const width=256,height=256,data=new Uint8ClampedArray(width*height*4);
  let seed=17713+type;
  for(let y=0,k=0;y<height;y++)for(let x=0;x<width;x++,k+=4) {
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const grain=(seed/4294967296-.5)*28;
    const u=x/width,v=y/191;
    let r,g,b;
    if(y>=240) {
      [r,g,b]=palette[x>>4];
    } else if(y>=192) {
      const t=(y-192)/48;
      if(type===1) {
        const glint=pow(max(0,cos(42*u+1.3*sin(7*t))),8);
        const band=pow(max(0,sin(55*u)),6)*sat(2.5*t-1.32);
        const a=158*band+13*glint+14*u+grain*.33;
        r=19+a;g=15+a;b=39+a+16*t;
      } else if(type===2) {
        const tip=sat((u-.48+sin(27*t)*.046)*2.9),shade=8*sin(51*t)+grain;
        r=173+83*tip+shade;g=56+163*tip+shade;b=38+109*tip+shade;
      } else {
        const joint=pow(.5+.5*cos(48*u+sin(t*14)*.32),5);
        const val=grain*.6+9*sin(61*t)-58*joint;
        r=251+val;g=155+59*t+val;b=87+67*t+val;
      }
    } else {
      const cell=sin(.39*x+sin(.44*y))+cos(.24*y+cos(.49*x));
      const veins=cos(.064*x+sin(.106*y)*2)*cos(.094*y+sin(.052*x)*3);
      const grains=sin(1.68*x+1.37*cos(y*2.91))*cos(1.85*y+1.03*sin(2.97*x));
      if(type===0) {
        const pore=pow(sat((cell+.25*grains)*.56),5);
        const a=grain*.85+grains*21+15*veins-51*pore;
        r=36+a*.58;g=101+a+8*cell;b=211+a;
      } else if(type===1) {
        const a=grain*.52+grains*8+9*veins;
        r=16+a;g=19+a;b=46+a;
      } else if(type===2) {
        const pleat=13*cos(162*u+.7*sin(22*v)+veins);
        const spots=pow(sat(.52*cell+.4*veins),4);
        const a=grain+8*grains+27*veins+pleat-62*spots;
        r=174+a;g=54+.56*a;b=33+.4*a;
      } else {
        const a=grain+10*grains+14*cell+27*veins;
        r=223+a;g=143+a;b=77+a;
      }
    }
    data[k]=r;data[k+1]=g;data[k+2]=b;data[k+3]=255;
  }
  return {width,height,data};
}
const skin=(u,v)=>[.015+.97*u,.017+.709*v];
const strip=(u,v)=>[.015+.97*u,.765+.15*v];
const radial=(a,r,y,side=0)=>[sin(a)*r+cos(a)*side,y,cos(a)*r-sin(a)*side];

function blueStar() {
  const {point,sweep,egg,finish}=sculpture();
  const disk=(u,v,p)=>skin(.5+p[0]*2.24,.5+p[2]*2.24);
  egg([0,.001,0],[.044,.022,.044],disk,0,0,12,24,.74);
  // Offset madreporite; it is not a central eye.
  egg([.013,.021,-.009],[.004,.0014,.0046],11,0,0,5,9);
  for(let i=0;i<5;i++) {
    const a=TAU*i/5+.058*sin(4.2*i);
    const L=.183+.011*sin(2.41*i),bend=.025*cos(i*3.3)-.006;
    function limb(u,theta) {
      const round=sqrt(max(.00001,1-pow(u,10)));
      const r=(.032-.014*u-.003*sin(PI*u))*round;
      const h=(.020-.005*u)*round;
      const y=-.004+.004*u+.002*u*u+h*cos(theta)+.010*pow(u,5);
      const side=bend*u*u+.004*sin(5*u+i)*u-r*sin(theta);
      return radial(a,.018+L*u,y,side);
    }
    sweep(22,16,(u,v)=>{
      const theta=v*TAU,up=cos(theta),p=limb(u,theta);
      p[1]+=.00078*sin(48*u+i*3+cos(5*theta))*max(0,up);
      point(p,disk(u,v,p),i+1,u*u,.67+.31*up,.72);
    });
    for(let j=1;j<=12;j++) {
      const u=(j+.4)/14;
      for(const side of [-1,1]) {
        const p=limb(u,side*(.51+.27*sin(j*4.3+i)));
        egg(p,[.0017,.001,.002],j%4===0?5:4,i+1,u*u,3,5,.75);
      }
    }
  }
  return finish();
}

function urchin() {
  const {egg,tube,finish}=sculpture();
  egg([0,0,0],[.063,.052,.063],(u,v,p)=>skin(.5+7*p[0],.5+7*p[2]),0,0,16,28,.74);
  for(let i=0;i<5;i++) {
    const a=TAU*i/5;
    egg(radial(a,.033,.044),[.005,.003,.005],2,0,0,5,9);
    for(const side of [-1,1])for(let j=0;j<10;j++) {
      const phi=.28+j*.102;
      const p=radial(a+side*(.37-.07*sin(j*.5)),.063*sin(phi),.052*cos(phi));
      egg(p,[.0017,.0016,.0017],6,0,0,3,5);
    }
  }
  egg([0,.054,0],[.011,.012,.011],0,0,0,7,13);
  tube(u=>radial(TAU*u,.0088,.062),()=>.0023,7,18,7);
  // Staggered sockets leave the apical ring and the five light patches
  // uncovered. Shorter downward spines rest immediately above the sand.
  for(let i=0;i<153;i++) {
    const a=i*2.399963,dy=.922-1.56*(i+.5)/153,dr=sqrt(1-dy*dy);
    if(dy>.69&&cos(5*a)>.76)continue;
    const y=.049*dy,r=.061*dr;
    const reach=.116+.073*sin(i*7.1)+.053*pow(dr,4);
    const length=dy<0?min(reach,(-.048-y)/dy):reach;
    const size=.0024+.00145*(.5+.5*cos(1.79*i));
    const shade=i%13===2?.94:.17+.28*sin(i*.33);
    tube(u=>radial(a,r+u*length*dr,y+u*length*dy,.003*u*u*cos(i)),
      u=>size*(1-.96*pow(u,1.28)),u=>strip(u,max(0,shade)),4,4,i+1,u=>u*length);
  }
  return finish();
}

function cucumber() {
  const {point,sweep,tube,egg,finish}=sculpture();
  function wall(u,a) {
    const taper=sqrt(max(.0001,1-pow(abs(u*2-1),5)));
    const swell=1+.033*cos(31*u)+.018*sin(11*a+48*u);
    const x=.022*sin(4.3*u)-.003-.060*sin(a)*taper*swell;
    const y=.002+.003*cos(5*u)+(.054+.002*sin(5*a))*cos(a)*taper*swell;
    return [x,max(-.047,y),.477*(u-.5)];
  }
  // Unwrapped seam at the belly, away from the visible dorsum.
  sweep(38,26,(u,v)=>{
    const a=TAU*(v-.5);
    point(wall(u,a),skin(u,v),0,0,.75+.24*cos(a),.6);
  },false);
  // Irregular rows of soft, broad-based papillae, not rigid thorns.
  for(let i=-3;i<=3;i++)for(let j=0;j<10;j++) {
    const k=i*17+j*5,u=.045+.091*j+.023*(i&1)+.012*sin(k*1.39);
    const a=.52*i+.08*cos(k*1.77),p=wall(u,a),f=.69+.31*cos(k*5.8);
    const h=.019+.018*f,r=.010+.007*f;
    const s=-sin(a),c=cos(a);
    const path=t=>[p[0]+s*(t*h-.007),p[1]+c*(t*h-.007),p[2]-.010*t*t];
    tube(path,t=>r*(.08+.92*pow(1-t,1.6)),(t,v)=>strip(t,v),5,7);
  }
  for(const side of [-1,1])for(let j=1;j<24;j++) {
    const u=.02+.04*j,p=wall(u,side*2.37);
    egg([p[0],-.041,p[2]],[.005,.009,.006],11,0,0,4,5);
  }
  const mouth=wall(1,0);
  for(let j=0;j<15;j++) {
    const a=j*TAU/15,s=sin(a),c=cos(a),l=.030+.008*cos(3*j);
    tube(u=>[mouth[0]+s*(.011+u*l),mouth[1]-.009+c*(.009+.008*u)-.019*u*u,
      mouth[2]-.006+u*l],u=>.0032+.0019*cos(1.8*PI*u),j%3===1?11:10,5,5,j+1);
  }
  return finish();
}

function basketStar() {
  const {egg,tube,finish}=sculpture();
  egg([0,-.009,0],[.047,.027,.047],(u,v,p)=>skin(.5+p[0]*9,.5+p[2]*9),0,0,11,25,.69);
  // Five trunks, four successive forks and eighty independently curled
  // ends. Parent and daughter tubes meet with identical animation weights.
  function branch(arm,key,level,start,angle,turn) {
    const terminal=level===4;
    const phase=key*2.315+arm*1.447;
    const L=[.058,.062,.057,.064,.087][level]*(1+.13*sin(phase));
    const r=[.017,.011,.007,.0047,.0029][level];
    const dy=level===0 ? -.011+.006*sin(phase) :
      (level===1 ? .027+.018*cos(phase) : .028+.019*sin(phase));
    const bend=terminal?turn*(3.6+1.45*cos(phase)):turn*.44+.29*sin(phase);
    function path(t) {
      const arc=bend*t;
      const len=abs(arc)<1e-6?L*t:2*L*sin(.5*arc)/bend;
      const a=angle+.5*arc;
      const y=start[1]+dy*t+(.008+.005*cos(phase))*sin(PI*t);
      return [start[0]+len*sin(a),y,start[2]+len*cos(a)];
    }
    tube(path,t=>r*(1-t*(terminal?.935:.31))*(1+.089*cos(TAU*4*t)),
      (t,v)=>strip(t,.4+.3*cos(phase)+.24*v),terminal?10:8,level<2?7:5,arm+1,t=>(t+level)/5);
    if(terminal)return;
    const p=path(1);
    for(const side of [-1,1]) {
      const next=angle+.52*bend+side*(.37+.048*level+.103*sin(phase))+.071*cos(key);
      branch(arm,key*2+(side===1?1:0),level+1,p,next,side);
    }
  }
  for(let i=0;i<5;i++) {
    const a=TAU*i/5+.055*sin(i*3.15);
    for(const side of [-1,1])
      tube(t=>radial(a,.009+.039*t,.015-.013*t*t,.008*side),t=>.005+.002*cos(t*10),11,7,5);
    branch(i,1,0,radial(a,.029,.002),a,i%2?1:-1);
  }
  return finish();
}

function pose(type,t,base,p) {
  const {pos:q,links}=base;
  for(let j=0,k=0;j<q.length;j+=3,k+=2) {
    const x=q[j],y=q[j+1],z=q[j+2],id=links[k],w=links[k+1];
    let dx=0,dy=0,dz=0;
    if(type===0) {
      const phase=.52*t+id*2.5-w;
      const twist=.006*w*sin(phase),a=(id-1)*TAU/5;
      dx=cos(a)*twist;dz=-sin(a)*twist;
      dy=.011*w*w*(.5+.5*cos(.88*phase));
    } else if(type===1) {
      const lean=.064*w*sin(1.15*t+id*2.33);
      dx=lean*cos(id*2.399963);dz=-lean*sin(id*2.399963);
      dy=.042*w*cos(.83*t+id*1.38)*sat((y+.045)*24);
    } else if(type===2) {
      const a=t*1.18-z*24;
      dx=.036*x*cos(a)+.0035*sin(7*z+t*.56)+w*.006*sin(t*1.94+id);
      dy=.041*(y+.049)*cos(a)+w*.0032*cos(t*1.6+id);
      dz=.0038*sin(a)+w*.0028*sin(t*1.3+id);
    } else {
      const a=t*.84+7*x+11*z;
      dx=w*(.012*sin(a)+w*.007*cos(19*z-t*.69));
      dz=w*(.009*cos(a*.8)+w*.012*sin(14*x-t*.91));
      dy=w*(.014*sin(t*.96+id*2.4+z*13)+w*.007*sin(19*x+t));
    }
    p[j]=x+dx;p[j+1]=y+dy;p[j+2]=z+dz;
  }
}

// Inner shelf tiles approximate the analytic height function at 28x28
// quads per 40 m. Interpolate their *drawn* triangles like the outer shelf
// does, so even soft tube feet do not hang above or sink into the sand.
function bed(h,x,z) {
  if(max(abs(x),abs(z))>180)return h(x,z);
  const step=40/28,a=floor(x/step)*step,b=floor(z/step)*step;
  const u=(x-a)/step,v=(z-b)/step;
  return u+v<1 ? (1-u-v)*h(a,b)+u*h(a+step,b)+v*h(a,b+step)
    : (u+v-1)*h(a+step,b+step)+(1-v)*h(a+step,b)+(1-u)*h(a,b+step);
}

function settle(B,h,type,[x,z,scale,yaw]) {
  const sx=(bed(h,x+.30,z)-bed(h,x-.30,z))/.60;
  const sz=(bed(h,x,z+.30)-bed(h,x,z-.30))/.60;
  const up=new B.Vector3(-sx,1,-sz).normalize();
  const fwd=new B.Vector3(sin(yaw),sx*sin(yaw)+sz*cos(yaw),cos(yaw)).normalize();
  const side=B.Vector3.Cross(up,fwd);
  const axes=new B.Matrix();
  B.Matrix.FromXYZAxesToRef(side,up,fwd,axes);
  const rotation=B.Quaternion.FromRotationMatrix(axes);
  const y=bed(h,x,z)+scale*clearance[type]/up.y;
  const origin=new B.Vector3(x,y,z);
  return {origin,point:origin.clone(),fwd,rotation,size:new B.Vector3(scale,scale,scale)};
}

function colony(B,scene,terrain,spec,type) {
  const base=[blueStar,urchin,cucumber,basketStar][type]();
  const atlas=atlasFor(type),positions=base.pos.slice(),normals=new Float32Array(positions.length);
  const sites=patches[type].map(p=>settle(B,terrain.heightAt,type,p));
  const mesh=new B.Mesh(spec.name+' / seafloor',scene),matrices=new Float32Array(sites.length*16);
  mesh.setVerticesData('position',positions,true);
  mesh.setVerticesData('normal',normals,true);
  mesh.setVerticesData('uv',base.uv);
  mesh.setVerticesData('dermis',base.skin,false,2);
  mesh.setIndices(base.idx);
  mesh.alwaysSelectAsActiveMesh=true;
  mesh.isPickable=false;
  mesh.doNotSyncBoundingInfo=true;
  mesh.thinInstanceSetBuffer('matrix',matrices,16,false);
  mesh.metadata={wildlife:true,id:spec.id,skin:base.skin,canvas:atlas,matrices,count:sites.length,radius:spec.radius};
  if(!scene.metadata?.software && !(scene.getEngine() instanceof B.NullEngine))
    mesh.material=tissueMaterial(B,scene,spec.id,atlas);
  spec.meshes.push(mesh);
  const matrix=new B.Matrix();
  let active=sites.length,stamp=-Infinity;
  function quality(lite) {
    active=lite?Math.ceil(sites.length*.7):sites.length;
    spec.points=sites.slice(0,active).map(s=>s.point);
    mesh.metadata.count=mesh.thinInstanceCount=active;
  }
  function update(t,eye,lite) {
    let d=Infinity;
    for(let i=0;i<active;i++) {
      const {origin,point,fwd,rotation,size}=sites[i];
      const crawl=type===0?.024*sin(.061*t+2*i):type===2?.037*sin(.083*t+3*i):0;
      fwd.scaleToRef(crawl,point);point.addInPlace(origin);
      B.Matrix.ComposeToRef(size,rotation,point,matrix);
      matrix.copyToArray(matrices,i*16);
      if(!i) {
        spec.object.position.copyFrom(point);
        spec.object.rotationQuaternion.copyFrom(rotation);
      }
      d=min(d,eye?B.Vector3.DistanceSquared(point,eye):0);
    }
    mesh.setEnabled(d<(lite?24*24:34*34));
    if(!mesh.isEnabled())return;
    mesh.thinInstanceBufferUpdated('matrix');
    const step=d>144?.17:d>25?.08:lite?.035:0;
    if(t===stamp||(t>stamp&&t-stamp<step))return;
    stamp=t;
    pose(type,t,base,positions);
    B.VertexData.ComputeNormals(positions,base.idx,normals,{useRightHandedSystem:true});
    mesh.updateVerticesData('position',positions,false,false);
    mesh.updateVerticesData('normal',normals,false,false);
  }
  return {quality,update};
}

export function buildEchinodermWildlife(B,scene,terrain) {
  const specimens=records.map(info=>{
    const object=new B.TransformNode(info.name,scene);
    object.rotationQuaternion=B.Quaternion.Identity();
    return {...info,benthic:true,object,meshes:[],points:[]};
  });
  const groups=specimens.map((spec,type)=>colony(B,scene,terrain,spec,type));
  let lite=false,time=0,view=null;
  function update(t,dt,camera) {
    time=t;view=camera;
    for(const group of groups)group.update(t,camera?.position,lite);
  }
  function setQuality(mode) {
    lite=mode==='lite';
    for(const group of groups)group.quality(lite);
    update(time,0,view);
  }
  setQuality('high');
  return {specimens,ready:Promise.resolve(),update,setQuality};
}
