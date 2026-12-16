/**
 * Pelagic · Small worlds
 *
 * Four hand-modelled invertebrates, in metres. The scanner, camera, GPU
 * instances and software photographs all use the same attachment points.
 * Living surfaces bend around the fixed feet, crate and calcareous tubes.
 */
import {sculpture, tissueMaterial} from './expansion-wildlife.js';
import {behaviorMesh, createWatch, ease, pinVertices} from './dive-wildlife.js';

const {sin, cos, PI, min, max, abs, atan2, hypot, pow, floor, sqrt} = Math;
const turn=2*PI, sides=[-1,1], sat=t=>max(0,min(1,t));
const mix=(a,b,t)=>a+(b-a)*t;
const line=(a,b,t)=>a.map((v,i)=>mix(v,b[i],t));
const records=[
  {
    id:'spanish-dancer',name:'Spanish dancer',scientific:'Hexabranchus sanguineus',
    region:'caverns',radius:.207,closeUp:[.43,.31,.01],
    habitatHint:'Look down along the pale floor outside the first cavern arch.',
    description:'Find the two ridged feelers at the head of this sea slug. Six little gill plumes rise from its back, behind the rippling folds of its scarlet mantle.',
    icon:'M3 24Q1 19 9 16L6 9Q9 7 14 15L17 13L16 6Q19 5 22 13Q29 8 36 14Q41 19 47 14Q56 10 57 20Q58 30 49 29Q43 27 39 31Q34 36 26 31Q21 27 15 31Q6 35 3 24ZM29 18L35 21L37 16L39 21L45 20L41 24L44 27L38 25L34 29L35 24Z'
  },{
    id:'banded-cleaner-shrimp',name:'Banded cleaner shrimp',scientific:'Stenopus hispidus',
    region:'hold',radius:.122,closeUp:[.22,.221,.024],viewYaw:2.85,
    habitatHint:'Sweep the lamp over the crate lids farther inside the hold.',
    description:'This shrimp waves its white antennae to advertise a cleaning station. The oversized striped claws are on its third pair of legs.',
    icon:'M22 18Q8 0 1 8Q10 -2 25 15L27 14Q19 0 8 2Q22 -1 29 14Q45 9 50 23L54 30L59 28L57 37L49 33Q39 37 35 31Q42 34 47 28L44 24L38 23L40 31L34 24L29 34L32 24L26 24L20 32L23 24L18 25L9 35L3 33L2 26L7 29L9 24L12 29L18 21ZM23 18a2 2 0 1 0 4 0a2 2 0 1 0-4 0'
  },{
    id:'dahlia-anemone',name:'Dahlia anemone',scientific:'Urticina felina',
    region:'trench',radius:.11,closeUp:[.2,.254,.018],
    habitatHint:'Look left and down on the rocky shoulders of the trench.',
    description:'Follow the red spokes toward the mouth in the centre. The striped “petals” are short stinging tentacles, and the column below can collect grains of shell.',
    icon:'M4 8Q9 4 20 19Q11 5 15 4Q19 2 24 15Q19 3 24 2Q28 1 29 16Q32 0 36 3Q39 4 35 15Q43 2 46 6Q49 8 40 18Q55 5 57 10Q59 13 46 22L39 25Q35 31 45 37Q32 42 16 37Q24 31 20 25L13 22Q1 18 2 14L15 18Q2 11 4 8ZM20 20Q30 25 40 20Q29 17 20 20Z'
  },{
    id:'coiled-tubeworm',name:'Red tube worm',scientific:'Serpula vermicularis',
    region:'smokers',radius:.086,closeUp:[.174,.121,.011],
    habitatHint:'Check the cooler edge of the flat ledge beside the squat lobsters.',
    description:'Each white tube shelters a separate worm. The red fans sift food from the current. Look beside each fan for a small, grooved plug that can seal the tube.',
    icon:'M5 12L1 3L9 9L9 3L13 8L17 1L18 9L25 4L18 15L14 17C7 31 27 21 24 38L19 38C23 26 4 33 11 17ZM25 16L23 8L30 12L31 5L35 13L42 7L37 17L33 20Q28 26 35 37L29 38Q24 28 30 20ZM42 18L37 12L46 15L46 8L50 15L58 11L55 19L49 23Q42 29 52 38L45 38Q37 30 46 22Z'
  }
];

// A dorsal chart, a band of fine surface detail, and sixteen tiny islands
// for structures such as eyes, shell grains and the edges of the claws.
const colors=[
  [8,12,22],[255,248,226],[255,179,61],[155,34,43],
  [255,63,32],[246,137,65],[245,216,175],[88,36,51],
  [232,241,251],[236,78,87],[107,70,90],[130,120,78],
  [253,191,145],[88,61,43],[149,187,143],[191,60,26]
];
const ink=i=>[(i+.5)/16,.96875];
const solid=i=>()=>ink(i);
const dorsal=(u,v)=>[.005+.99*sat(u),.004+.616*sat(v)];
const trim=(u,v)=>[.006+.988*sat(u),.633+.294*sat(v)];
function atlas(type) {
  const width=512,height=256,data=new Uint8ClampedArray(width*height*4);
  let seed=14321+type;
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  for(let y=0,k=0;y<height;y++)for(let x=0;x<width;x++,k+=4){
    const u=(x+.5)/width,v=y<160?(y+.5)/160:(y-160+.5)/80;
    const sx=(u-.5)*2,sz=(v-.5)*2;
    let r,g,b,grain=(random()-.5)*22;
    if(y>=240) {
      [r,g,b]=colors[floor(x/32)];grain*=.15;
    } else if(type===0 && y<160) {
      const d=hypot(sx,sz),a=atan2(sx,sz);
      const reticulation=sin(y*.23+cos(x*.12)*2)*cos(x*.16+sin(y*.32));
      const marbling=.5+.33*reticulation+.17*sin(17*d+a*6);
      const flecks=sat((cos(x*.55+3*sin(y*.47))*cos(y*.91+2*sin(x*.21))-.74)*8);
      const border=sat((d+.016*cos(13*a)+.009*sin(23*a)-.805)*92)
                  *sat((.888+.009*cos(14*a)-d)*86);
      const white=max(border,.87*flecks);
      r=181+81*marbling+62*white;g=18+77*marbling+186*white;
      b=24+20*reticulation+181*white;
    } else if(type===0) {
      const fringe=sat((u-.68)*6),ribs=pow(.5+.5*cos(60*u),4);
      r=177+61*u+26*ribs;g=21+128*fringe+54*ribs;b=20+89*fringe+34*ribs;
    } else if(type===1) {
      const w=cos((y<160?7:5)*PI*u+.12*cos(2*PI*v));
      const red=sat((w+.08)*13),purple=sat((.20-abs(w+.08))*11);
      r=246-40*red-104*purple;g=239-209*red-15*purple;
      b=216-190*red+53*purple;
      grain+=8*cos(v*turn*5);
    } else if(type===2 && y<160) {
      const d=hypot(sx,sz),a=atan2(sx,sz);
      const spoke=sat((cos(20*a+.4*sin(15*d))-.63)*5);
      const line=spoke*sat((d-.14)*8),fibre=sin(60*a+5*d)+sin(70*d+sin(19*a));
      r=212-81*d+96*line;g=182-41*d-124*line;b=66+41*d-75*line;
      grain+=9*fibre;
    } else if(type===2) {
      const band=sat((.135-abs(u-.52+.024*cos(turn*v)))*40);
      const ring=sat((.053-abs(u-.27))*65);
      const tip=sat((u-.82)*6);
      r=237-91*band-77*ring;g=155-119*band-116*ring+83*tip+39*u;
      b=68-31*band-15*ring+169*tip+35*u;grain+=14*sin(36*v+u*6);
    } else if(y<160) {
      const stripes=sat((cos(6*PI*u+.47*cos(turn*v))-.43)*7);
      const tip=sat((u-.85)*9),rib=pow(.5+.5*cos(16*turn*v),5);
      r=201+40*u+26*stripes;g=22+110*stripes+107*tip+42*rib;
      b=49+51*stripes+95*tip+24*rib;
    } else {
      const ridges=sin(12*PI*v+.27*cos(23*u))+sin(36*PI*u);
      r=220+31*u;g=176+34*u;b=161+39*u;grain+=14*ridges;
    }
    data[k]=r+grain;data[k+1]=g+grain;data[k+2]=b+grain;data[k+3]=255;
  }
  return {width,height,data};
}

function dancer(){
  const {egg,tube,sweep,point,finish}=sculpture();
  // A broad foot with a genuinely flat underside, then the folded mantle.
  sweep(10,40,(u,v)=>{
    const a=turn*v,w=u<.1?.001:.96+.04*sin(u*PI*2);
    point([.056*w*sin(a),-.035+.045*u,.158*w*cos(a)],
      trim(.82-.72*u,v),0,0,.56+.3*u);
  });
  sweep(26,110,(u,v)=>{
    const a=turn*v,r=min(1,u*26/24),fold=max(0,u*26-24)*.5;
    const tip=pow(r,3.1),edge=tip*(.65-.35*cos(a));
    const frill=sin(9*a+2.7*r)+.37*sin(15*a-2.4*r);
    const w=r*(1+.076*tip*cos(7*a+.1)+.024*edge*sin(17*a))-.057*fold;
    const y=.035-.031*r*r+.0024*tip+.0152*edge*frill+.016*fold;
    const x=.106*w*sin(a)*(1+.07*cos(a))+.008*w*sin(2.7*cos(a));
    const z=.196*w*cos(a)+.004*edge*sin(10*a);
    const uv=dorsal(.5+.465*(r-.014*fold)*sin(a),.5+.465*(r-.014*fold)*cos(a));
    point([x,y,z],uv,1,tip,.82+.15*r,.33);
  });
  // The six groups of multi-pinnate gills rise separately from the dorsum.
  for(let i=0;i<6;i++){
    const a=turn*i/6,s=sin(a),c=cos(a),base=.021+.004*c;
    const stalk=(u,w=0)=>[s*(.023+.027*u)+c*w,base+.046*u+.004*sin(u*PI),
                          -.091+c*(.025+.025*u)-s*w];
    tube(stalk,u=>.0043*(1-.87*u),trim,9,6,2);
    for(const sign of sides)for(let j=0;j<6;j++){
      const q=.14+j*.125,span=sign*(.012-.008*q);
      tube(u=>stalk(q+.21*u,span*(u+.15*sin(u*PI))),
        u=>.0029*(1-.88*u),trim,3,4,2,u=>q+.21*u);
    }
  }
  for(const s of sides){
    egg([s*.030,.017,.107],[.013,.009,.013],solid(15),0,0,6,10);
    tube(u=>[s*(.030+.005*u),.018+.047*u,.107+.003*u-.013*u*u],
      u=>.0057+.003*sin(PI*u)-.0015*cos(20*PI*u)-.005*sat((u-.89)*10),
      trim,30,9,3);
    egg([s*.035,.065,.097],[.0045,.003,.0045],solid(1),3,1,4,8);
    egg([s*.027,-.011,.150],[.029,.014,.026],solid(5),0,0,6,11);
  }
  return finish();
}

function shrimp(){
  const {egg,tube,sweep,point,finish}=sculpture();
  // The curved tail consists of six overlapping plates and five separate
  // swimming blades. Veins and ribs on the fan converge at the last plate.
  const band=(u,v)=>trim(u,.5+.49*cos(turn*v));
  const body=(u,v)=>dorsal(u,.5+.49*cos(turn*v));
  const tail=q=>[0,.005-.020*q*q,-.005-.040*q+.007*q*q];
  egg([0,.002,.009],[.011,.011,.022],body,0,0,16,16,.26);
  for(let i=0;i<6;i++) {
    const u=i/6,w=.010-.0045*u;
    const p=tail(u);
    egg(p,[w,w,.008],(v,f)=>trim(.09+.19*v+.2*(i%2),.5+.49*cos(turn*f)),0,0,7,11,.29);
    for(const s of sides)tube(t=>[s*w*(.3+.38*t),p[1]-.004-.010*t,p[2]-.004*t],
      t=>.0016*(1-.92*t),solid(6),3,4,4);
  }
  for(let i=-2;i<=2;i++)sweep(7,5,(u,v)=>{
    const w=(2*v-1)*.0048*sin(PI*u),a=i*.43;
    const x=.019*u*sin(a)+w*cos(a),z=.019*u*cos(a)-w*sin(a);
    point([x,-.013-.009*u-.0017*sin(PI*v),-.035-z],band(.04+.37*u,v),0,0,.87,.31);
  },false);
  // A serrated rostrum between the eyes.
  tube(u=>[0,.008+.006*u,.020+.025*u],u=>.003*(1-.98*u),solid(1),8,6);
  for(let i=0;i<5;i++)tube(u=>[0,.009+.001*i+.004*u,.022+.0037*i+.002*u],
    u=>.001*(1-u),solid(4),2,4);
  for(const s of sides) {
    const pos=(x,y,z)=>[s*x,y,z];
    const limb=(a,b,r0,r1,chart,group=0,m=0,n=1)=>
      tube(u=>line(a,b,u),u=>mix(r0,r1,u),chart,4,6,group,u=>mix(m,n,u));
    const eye=pos(.008,.010,.027);
    limb(pos(.005,.004,.021),eye,.003,.002,solid(12));
    egg(eye,[.0037,.0036,.0041],solid(0),0,0,7,10,.09);
    egg(pos(.009,.0121,.0295),[.0011,.0011,.0011],solid(8),0,0,4,6);
    // Two pairs of antennae; the longer filaments bow outward. The much
    // shorter antennules probe below them, rather than all sharing a hinge.
    for(let j=0;j<2;j++)tube(u=>pos(.006+(.024+.071*j)*u+.009*sin(u*PI),
      .005+.057*sin(PI*.66*u)-.038*j*u,.024+(.112-.047*j)*u),
      u=>.00119-.00079*u,solid(8),18,5,1+j);
    tube(u=>pos(.006+.016*u,.003+.003*sin(PI*u),.027+.044*u),u=>.00089-.00068*u,solid(6),9,5,4);
    // Walking legs, and the two finer pairs of feeding pincers.
    for(let j=0;j<2;j++) {
      const knee=pos(.029+.007*j,-.003+.006*j,-.003-.014*j);
      const ankle=pos(.042+.005*j,-.019,-.002-.022*j);
      limb(pos(.004,-.004,.001-.009*j),knee,.0018,.0016,solid(8));
      limb(knee,ankle,.0016,.0012,solid(8));
      limb(ankle,pos(.044+.004*j,-.028,-.006-.024*j),.0012,.00046,solid(1));
      const fold=pos(.016+.004*j,-.009,.021-.004*j),tip=pos(.012+.009*j,-.017,.041+.003*j);
      limb(pos(.006,-.004,.015-.007*j),fold,.0014,.0011,solid(6),4,0,.42);
      limb(fold,tip,.0011,.0013,solid(1),4,.42,1);
      for(const a of sides)limb(tip,pos(.012+.009*j+.002*a,-.021,.047+.003*j),.00086,.00015,solid(4),4,1,1);
    }
    const elbow=pos(.036,.010,.006),wrist=pos(.044,.001,.038),palm=pos(.040,.006,.051);
    limb(pos(.005,-.002,.003),elbow,.003,.0038,band,3,0,.43);
    limb(elbow,wrist,.0037,.0045,band,3,.43,.83);
    limb(wrist,palm,.0048,.0059,solid(1),3,.83,1);
    egg(palm,[.0064,.0068,.011],band,3,1,9,11,.22);
    for(let j=0;j<7;j++){
      const f=j/7,q=line(elbow,wrist,f);
      limb(q,[q[0]+s*.0075,q[1]+.002,q[2]+.003],.0014,.00021,
        solid(j%2?4:1),3,.43+.4*f,.43+.4*f);
    }
    limb(pos(.044,.007,.053),pos(.038,.01,.075),.0034,.00072,band,3,1,1);
    limb(pos(.036,.004,.055),pos(.031,.007,.072),.0031,.00058,solid(1),5);
  }
  return finish();
}

function anemone(){
  const {egg,tube,sweep,point,finish}=sculpture();
  // A contracted base flares into a continuous, radially striped oral disc.
  const column=(u,a)=>(.066-.011*sin(PI*u)+.014*u*u)*(1+.025*cos(11*a)+.031*sin(7*a+.7));
  sweep(13,60,(u,v)=>{
    const a=turn*v,w=column(u,a);
    const green=.45+.24*sin(5*a+7*u)+.25*cos(8*a-4*u);
    point([w*sin(a),-.044+.063*u,w*cos(a)],
      dorsal(.5+.46*green*sin(a+.2*u),.5+.46*green*cos(a+.2*u)),0,0,.59+.31*u,.56);
  });
  for(let j=0;j<44;j++){
    const a=2.39996*j,u=.08+.79*((j*19)%43)/43,w=column(u,a);
    const p=[w*sin(a),-.044+.063*u,w*cos(a)];
    egg(p,[.004,.0035,.004],solid([6,11,14,3,12][j%5]),0,0,3,5,.71);
  }
  sweep(12,80,(u,v)=>{
    const a=turn*v,w=.081*u*(1+.025*cos(11*a)+.031*sin(7*a+.7));
    const h=.011+.008*u+.0015*u*sin(10*a)*(1-u);
    point([w*sin(a),h,w*cos(a)],dorsal(.5+.48*u*sin(a),.5+.48*u*cos(a)),0,0,.94,.31);
  });
  egg([0,.013,0],[.015,.004,.009],solid(5),0,0,6,15);
  egg([0,.016,0],[.011,.002,.002],solid(7),0,0,6,13);
  for(let ring=0;ring<3;ring++){
    const n=10*(ring+1);
    for(let i=0;i<n;i++){
      const a=turn*(i+.27*ring+.083*sin(11*i+ring))/n,s=sin(a),c=cos(a),r=.036+.017*ring;
      const reach=.012+.0068*ring+.006*sin(23*a);
      const h=.039-.006*ring+.009*sin(11*a+.4)+.003*cos(8*a);
      tube(u=>{
        const w=r+reach*u+.0035*sin(u*PI),curve=.0065*u*u*cos(7*a);
        return [w*s+c*curve,.013+h*u+.0045*sin(PI*u),w*c-s*curve];
      },u=>(.0081-.00055*ring)*(1-.24*u-.73*pow(u,9)),
        (u,v)=>trim(.987*u+.068*sin(a*9),v),9,6,1+ring);
    }
  }
  return finish();
}

function worms(){
  const {sweep,point,tube,finish}=sculpture();
  // Three separate calcified tubes form one scannable patch. Each carries
  // two semicircles of radioles and a small funnel-shaped operculum.
  for(let i=0;i<3;i++){
    const [ox,oz,h,phase]=[[0,.015,.052,.23],[-.043,-.021,.041,2.2],[.046,-.016,.047,4.2]][i];
    const stalk=u=>{
      const r=.016*(1-u)*(1-u),a=phase+5.7*u;
      return [ox+r*sin(a),-.039+h*(.29*u+.71*u*u),oz+r*cos(a)];
    };
    tube(stalk,u=>.0064+.00049*cos(15*PI*u)+.001*sat((u-.92)*13),
      trim,26,10);
    const y=h-.039;
    tube(u=>[ox,y-.004+.004*u,oz],u=>.0049-.0001*u,solid(7),2,9);
    // Overlap the feet of the rays to form two fans. Each ray has a
    // rounded central rib and sawtooth vanes, not a billboard or flat card.
    for(const s of sides)for(let j=0;j<11;j++){
      const a=phase+s*PI*(.08+.84*j/10),sa=sin(a),ca=cos(a);
      const reach=.028+.002*cos(a*4+i),rise=.030+.004*sin(a*2+i);
      sweep(12,3,(u,v,k)=>{
        const r=.0018+reach*u*u,width=(.0012+.0039*u)*(k%2?.57:1)*(1-.92*pow(u,9));
        const f=width*(2*v-1),rib=.00135*sin(v*PI);
        const p=[ox+sa*(r-rib)+ca*f,y-.001+rise*u+.003*sin(u*PI)+rib,
                 oz+ca*(r-rib)-sa*f];
        point(p,dorsal(.04+.91*u,v),1+i,u,.72+.27*u,.36);
      },false);
    }
    const x=ox+.009*cos(phase),z=oz-.009*sin(phase);
    tube(u=>[mix(ox,x,u),y+u*.025,mix(oz,z,u)],()=>.00155,solid(6),5,5,1+i,u=>u*.7);
    sweep(5,16,(u,v,k,j)=>{
      const a=turn*v,r=.002+.004*sin(u*2.36);
      point([x+r*sin(a),y+.025+.007*u-.001*(j%2),z+r*cos(a)],
        j%2?ink(1):ink(4),1+i,.7,.96,.31);
    });
  }
  return finish();
}

// Weights are zero at each stationary root. No deformation is integrated
// over time, so a pause, photograph and resume hold the same pose.
function bend(type,t,base,out,cleaning=0) {
  const {pos,links}=base;
  for(let j=0,k=0;j<pos.length;j+=3,k+=2) {
    const group=links[k],w=links[k+1];
    if(!group)continue;
    let x=pos[j],y=pos[j+1],z=pos[j+2];
    if(type===0) {
      if(group===1) {
        const a=1.74*t-31*z+7*x;
        y+=w*(.008*sin(a)+.0038*sin(1.71*a+1.4));
        x+=x*w*.054*cos(a);
      } else {
        const a=(group===2?1.79:1.04)*t+17*x+21*z;
        x+=w*.004*sin(a);z+=w*.0031*cos(a);
      }
    } else if(type===1) {
      const s=x<0?-1:1,a=2.27*t+1.6*s;
      if(group<=2) {
        x+=w*w*.015*sin(a*.73-1.7*w+group);
        y+=w*w*.016*cos(a-1.4*w+group);
        z+=w*w*.006*sin(1.15*t+group);
        x+=s*cleaning*(group===1?.038:.016)*w*w;
      } else if(group===4) {
        x+=w*.0017*sin(4*a+240*z);
        z+=w*.0022*cos(2*a-120*z);
      } else {
        const arm=group===5?1:w;
        x+=arm*.0046*s*cos(.71*a);
        z+=arm*.0034*sin(.82*a);
        y+=arm*.0067*sin(a);
        if(group===5)x+=s*w*.0037*sin(1.7*a);
        // Raise the two pincers in alternating little picks, pivoting
        // from the shoulder instead of extending their tips like a rod.
        const reach=cleaning*arm, pick=.5+.5*sin(t*11.3+1.57*s);
        y+=reach*(.034+.007*pick-.0067*sin(a));
        x-=reach*s*.004;
        z+=reach*(.0026*pick-.0034*sin(.82*a));
        if(group===5)x+=s*w*reach*.003*(1-pick);
      }
    } else if(type===2) {
      const a=1.64*t+52*x-22*z+group*.42;
      const wave=w*w*(.0048*sin(a)+.0023*cos(1.5*a));
      x+=wave;z+=w*w*.003*sin(a*.86);
      y+=w*.0034*cos(a-.7*w);
    } else {
      const a=t*1.52+group*2.4;
      const tuck=pow(.5+.5*cos(.63*t+group*1.4),18);
      x+=w*w*(.0027*sin(a)+.0012*cos(5.4*t+85*z));
      z+=w*w*.0023*cos(a+.36);
      y+=w*(.0014*sin(a+32*x)-.0095*tuck);
    }
    out[j]=x;out[j+1]=y;out[j+2]=z;
  }
}

// A small silver visitor, modelled around its lateral line, nose at -X.
// The ventral edge is also used for the photograph's claw contact test.
function silverVisitor() {
  const {sweep,point,egg,tube,finish}=sculpture();
  const chip=i=>()=>[(i+.5)/8,.938];
  const h=u=>.026*pow(max(0,sin(PI*u)),.72)*(1.17-.43*u)+.004*u;
  const x=u=>-.076+.132*u;
  sweep(34,20,(u,v)=>{
    const a=turn*v,r=h(u),flank=cos(a);
    point([x(u),r*flank+.004*(u-.4),.53*r*sin(a)],
      [.02+.96*u,.40-.38*flank],0,0,.81+.13*flank,.21);
  });
  // Forked amber tail, glassy fin rays and paired gill membranes.
  sweep(20,6,(u,v)=>{
    const f=2*u-1, x=.051+v*(.018+.024*abs(f)**1.35);
    point([x,.002+f*(.004+.021*v),.0011*sin(12*u)*v],chip(u<.14||u>.86?4:6)(),1,v,.93,.27);
  },false);
  for(const side of sides) {
    sweep(22,5,(u,v,i)=>{
      const k=.27+.60*u, ray=pow(max(0,sin(PI*u)),.58);
      point([x(k)+.011*v,side*(h(k)*.91+v*ray*(i%2?.009:.013))+.004*(k-.4),0],
        chip(i%2?5:6)(),1,v,.81,.34);
    },false);
    sweep(13,4,(u,v)=>{
      const k=.30+.22*u;
      point([x(k)+.022*v,-.004-v*.009*(1-u),side*(.012+.013*v*sin(PI*u))],
        chip(5)(),2,v,.76,.32);
    },false);
    tube(u=>[-.037+.005*sin(PI*u),.018-.037*u,side*(.008+.0068*sin(PI*u))],
      u=>.00065+.0005*sin(PI*u),chip(7),10,5);
    const eye=[-.054,.006,side*.0103];
    egg(eye,[.0078,.0074,.0038],chip(3),0,0,7,12,.15);
    egg([-.055,.006,side*.012],[.0058,.0058,.003],chip(0),0,0,7,12,.08);
    egg([-.057,.008,side*.0149],[.0015,.0015,.0007],chip(2),0,0,4,7,.04);
    tube(u=>[-.076+.008*u,-.001-.003*u,side*.006*u],()=>.00084,chip(7),4,5);
  }
  const width=256,height=128,data=new Uint8ClampedArray(width*height*4);
  const palette=[[16,20,29],[230,238,213],[255,255,249],[255,198,70],
    [251,173,51],[111,161,171],[241,216,141],[49,70,84]];
  for(let j=0;j<height;j++)for(let i=0;i<width;i++){
    const k=(width*j+i)*4,u=i/width,v=j/102;
    const seam=pow(max(0,cos(1.04*i+1.3*cos(j*1.18))),4);
    const scale=21*seam+11*cos(j*1.18)+6*sin(.91*i+.73*j);
    const stripe=125*sat((.082-abs(v-.42+.056*sin(3*u)))*42);
    const back=sat(.15+v*1.04);
    const pigment=j>=104?palette[i>>5]:
      [65+157*back+scale-stripe,123+112*back+scale-stripe*.89,139+88*back+scale-stripe*.69];
    data[k]=pigment[0]; data[k+1]=pigment[1]; data[k+2]=pigment[2]; data[k+3]=255;
  }
  return {base:finish(),canvas:{width,height,data}};
}

function cleaningStation(B,scene,terrain,spec,shrimp) {
  const watch=createWatch('cleaner'), {base,canvas}=silverVisitor();
  const fish=behaviorMesh(B,scene,'silver-client',base,canvas);
  const home=spec.points[0], q=spec.object.rotationQuaternion, local=new B.Vector3();
  const pins=pinVertices(shrimp.pos,[
    [-.038,.010,.075],[.038,.010,.075],[0,.005,.011],[0,-.014,-.046]
  ]);
  const fishPins=pinVertices(base.pos,[
    [-.035,-.025,0],[.034,-.018,0],[-.056,.007,-.014],[.083,.019,0]
  ]);
  const heading=B.Quaternion.Identity();
  fish.mesh.rotationQuaternion=q.clone();
  return (t,eye)=>{
    const d=eye?B.Vector3.Distance(eye,home):Infinity;
    const b=watch(t,d,terrain.conditionId), a=b.age, drift=b.condition==='current';
    const length=b.favored?4.9:drift?3.3:3.8;
    // Outside the picking interval the fish loops back around the crate.
    // Ease to a halt so that its movement and the claws agree at contact.
    const approach=ease((a+1.9)/2.1);
    const release=ease((a-length)/2.1);
    const sweeping=ease((a-length-2.1)/2.75);
    const contact=approach-release;
    const pick=ease((a+.2)/.88)*(1-ease((a-length+.42)/.70));
    b.pins=pins; b.visitor=fish.mesh; b.fishPins=fishPins;
    b.pose=pick;
    b.active=pick>.82 && contact>.975;
    spec.behavior=b;
    fish.mesh.setEnabled(d<11);
    if(d>=11)return 0;
    const orbit=PI*sweeping, turnBack=PI*ease((a-length-1.3)/1.35)+PI*ease((a-length-4.35)/1.35);
    const offset=b.condition==='blackwater'?.85:.62;
    local.set(offset*(1-approach-release*cos(orbit))+.003*sin(1.5*t),
      .070+.002*cos(2.9*t)+.121*(1-contact)+.08*sin(orbit),
      .075+.002*sin(1.8*t)+.115*(1-contact)+.48*sin(orbit));
    local.rotateByQuaternionToRef(q,fish.mesh.position);
    fish.mesh.position.addInPlace(home);
    B.Quaternion.RotationYawPitchRollToRef(turnBack+.043*sin(t*1.4),.05*sin(t*1.3),
      -.074*contact+.038*cos(t*1.48),heading);
    q.multiplyToRef(heading,fish.mesh.rotationQuaternion);
    const beat=t*(drift?19.4:13.8), amp=.013*(1-.74*contact)+(drift?.004:0);
    for(let j=0,k=0;j<base.pos.length;j+=3,k+=2){
      const x=base.pos[j], wave=sat((x+.02)/.107)**2;
      const tissue=base.links[k],w=base.links[k+1];
      const fins=tissue===2?w*.005*cos(beat*.77+120*x):0;
      fish.pos[j+2]=base.pos[j+2]+amp*wave*sin(beat-29*x)+fins;
    }
    fish.draw();
    return pick;
  };
}

// Surveyed contacts on the rendered triangles, not the coarse collision
// boxes. [x,z,scale,bearing,base height,local slope x,local slope z].
// The outer floor uses the same interpolated triangle as heightAt().
const beds=[
  [[211,-198,1,.08,null,-.02999,.00872],[223,-209,.81,1.92,null,.08866,.02554],
   [240,-216,.97,2.39,null,.00748,.06596],[217,-202,.64,-1.83,null,-.05825,.06195]],
  [[28.391,-34.406,1,.52,-34.45],[43.475,-29.07,.92,-.87,-34.45],
   [27.09,-30.73,.84,2.2,-34.45],[42.175,-25.394,.91,2.88,-34.45]],
  [[58,-106.75,1,1.17,-73.21207,.017,-.188],[67,-91,.94,2.56,-64.10637,-.114,-.055],
   [58.25,-106.75,.71,-.33,-73.20782,.017,-.188],[56.75,-107.5,.96,1.88,-73.17634,.118,-.143],
   [66.75,-90.5,.8,.22,-64.10537,-.114,-.055],[57.75,-106.75,.85,2.54,-73.21632,.017,-.188]],
  [[90.45,-263.16,1,2.43,-95.7],[87.5,-262.08,.91,.4,-95.7],[89.2,-264.35,.93,-2.43,-95.7],
   [90.23,-262,.82,-1.75,-95.7],[87.4,-263.52,.74,-.23,-95.7],[89.8,-264.2,.91,.56,-95.7]]
];
const heights=[.034,.028,.043,.040];
function inhabit(B,scene,terrain,type) {
  const info=records[type],object=new B.TransformNode(info.name,scene);
  const base=[dancer,shrimp,anemone,worms][type](),canvas=atlas(type);
  const p=base.pos.slice(),n=new Float32Array(p.length);
  const mesh=new B.Mesh(info.name+' · small worlds',scene);
  const matrices=new Float32Array(16*beds[type].length);
  const points=beds[type].map(([x,z,scale,yaw,bed,dx=0,dz=0],i)=>{
    const grade=hypot(dx,dz);
    const q=B.Quaternion.RotationYawPitchRoll(yaw,0,0);
    const rot=grade?B.Quaternion.RotationAxis(new B.Vector3(-dz,0,dx).normalize(),atan2(grade,1)).multiply(q):q;
    const y=(bed??terrain.heightAt(x,z))+heights[type]*scale*sqrt(1+grade*grade);
    const at=new B.Vector3(x,y,z);
    B.Matrix.Compose(new B.Vector3(scale,scale,scale),rot,at).copyToArray(matrices,16*i);
    if(!i){object.position.copyFrom(at);object.rotationQuaternion=rot;}
    return at;
  });
  const spec={...info,benthic:true,object,meshes:[mesh],points};
  mesh.setVerticesData('position',p,true);
  mesh.setVerticesData('normal',n,true);
  mesh.setVerticesData('uv',base.uv);
  mesh.setVerticesData('dermis',base.skin,false,2);
  mesh.setIndices(base.idx);
  mesh.isPickable=false;mesh.alwaysSelectAsActiveMesh=true;mesh.doNotSyncBoundingInfo=true;
  mesh.thinInstanceSetBuffer('matrix',matrices,16,true);
  mesh.metadata={wildlife:true,id:info.id,matrices,count:points.length,skin:base.skin,canvas,radius:info.radius};
  if(!scene.metadata?.software && !(scene.getEngine() instanceof B.NullEngine))
    mesh.material=tissueMaterial(B,scene,info.id,canvas);
  const cleaning=type===1?cleaningStation(B,scene,terrain,spec,base):null;
  let stamp=-Infinity;
  function quality(lite) {
    const active=lite?Math.ceil(.6*points.length):points.length;
    spec.points=points.slice(0,active);
    mesh.thinInstanceCount=mesh.metadata.count=active;
  }
  function update(t,eye,lite) {
    const pick=cleaning?.(t,eye)??0;
    let nearest=Infinity;
    for(const at of spec.points)nearest=min(nearest,eye?B.Vector3.Distance(eye,at):0);
    const near=nearest<(lite?32:39);
    mesh.setEnabled(near);
    const interval=nearest>10?.14:nearest>3?.07:lite?.033:0;
    if(!near || t===stamp || (t>stamp && t-stamp<interval))return;
    stamp=t;
    bend(type,t,base,p,pick);
    B.VertexData.ComputeNormals(p,base.idx,n,{useRightHandedSystem:true});
    mesh.updateVerticesData('position',p,false,false);
    mesh.updateVerticesData('normal',n,false,false);
  }
  return {spec,quality,update};
}

export function buildMacroWildlife(B,scene,terrain) {
  const groups=records.map((_,i)=>inhabit(B,scene,terrain,i));
  const specimens=groups.map(g=>g.spec);
  let lite=false,clock=0,view=null;
  function update(t,dt,camera) {
    clock=t;view=camera;
    for(const group of groups)group.update(t,camera?.position,lite);
  }
  function setQuality(mode) {
    lite=mode==='lite'||mode==='low';
    for(const group of groups)group.quality(lite);
    update(clock,0,view);
  }
  setQuality('high');
  return {specimens,ready:Promise.resolve(),update,setQuality};
}
