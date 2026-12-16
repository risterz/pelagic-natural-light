/**
 * Pelagic · Sand tracks
 * Four brachyurans built from carapace, mouthparts, a pair of chelipeds
 * and four pairs of legs. Metres, +Y up and +Z rostral. One textured mesh
 * per species with exactly the same deformation stream on both renderers.
 */
import {sculpture,tissueMaterial} from './expansion-wildlife.js';
import {behaviorMesh, createWatch, ease, pinVertices} from './dive-wildlife.js';
const {sin,cos,PI,hypot,abs,min,max,floor,atan,round,sqrt}=Math;
const TAU=2*PI, sides=[-1,1], clamp=x=>min(1,max(0,x));
const mix=(a,b,f)=>a+(b-a)*f;
const interp=(a,b,f)=>a.map((v,i)=>mix(v,b[i],f));
const catalog=[
  {
    id:'spotted-reef-crab',name:'Spotted reef crab',scientific:'Carpilius maculatus',
    region:'reef',radius:.205,closeUp:[.42,.34,0],
    habitatHint:'Look down into the sandy channel just below the reef entry.',
    description:'Find the dark, round spots against the ivory shell. The heavy claws have black tips; one is usually a little larger than the other.',
    icon:'M18 17Q21 10 29 12Q38 10 42 17L49 15Q44 8 51 4L52 9L57 7Q60 17 45 20L56 24L59 30L53 26L43 24L53 31L54 37L49 32L42 29L43 39L37 31Q30 35 23 31L17 39L18 29L11 32L6 37L7 31L17 24L7 26L1 30L4 24L15 20Q0 17 3 7L8 9L9 4Q16 8 11 15ZM24 21a3 3 0 1 0 .01 0M34 21a3 3 0 1 0 .01 0'
  },{
    id:'blue-swimmer-crab',name:'Blue swimmer crab',scientific:'Portunus pelagicus',
    region:'wreck',radius:.27,closeUp:[.57,.43,0],
    habitatHint:'Sweep the sand short of the wreck for cobalt-blue legs.',
    description:'Look behind the walking legs. The last pair end in flat paddles. The male’s blue shell carries a fine network of pale markings between two long lateral spines.',
    icon:'M17 16L9 8L7 1L4 6L1 3L3 11L12 18L1 22L12 24L4 30L15 27L9 35L20 29Q12 37 16 39Q23 42 25 32L35 32Q37 42 44 39Q48 37 40 29L51 35L45 27L56 30L48 24L59 22L48 18L57 11L59 3L56 6L53 1L51 8L43 16Q30 9 17 16Z'
  },{
    id:'giant-spider-crab',name:'Giant spider crab',scientific:'Leptomithrax gaimardii',
    region:'kelp',radius:.385,closeUp:[.77,.62,0],
    habitatHint:'Look for a shaggy shell on stilts below the first kelp stands.',
    description:'Long jointed legs hold a pear-shaped shell above the sand. Algae and small encrusting animals soften its outline, especially between the spines.',
    icon:'M26 15L24 5L30 11L36 5L34 15L46 4L53 3L44 10L38 18L52 11L60 19L52 15L39 22L55 21L59 34L52 25L39 27L48 34L46 40L43 35L35 31Q30 35 25 31L17 35L14 40L12 34L21 27L8 25L1 34L5 21L21 22L8 15L0 19L8 11L22 18L16 10L7 3L14 4Z'
  },{
    id:'shamefaced-crab',name:'Shame-faced crab',scientific:'Calappa calappa',
    region:'caverns',radius:.16,closeUp:[.34,.295,0],
    habitatHint:'Check the pale sand outside the cavern entrance.',
    description:'When disturbed, this box crab folds its broad, scalloped claws across the front of its face. The eyes stay just above the shield.',
    icon:'M16 20L11 11L16 7L21 10L24 5L29 10L31 10L36 5L39 10L44 7L49 11L44 20L55 16L58 21L47 22L57 29L47 26L52 35L43 30Q30 39 17 30L8 35L13 26L3 29L13 22L2 21L5 16ZM29 13L30 28L31 13Z'
  }
];

// [x, z, size, bearing]. The first is the journal portrait. Smaller
// individuals inhabit separate sand pockets away from the landing points.
const homes=[
  [[-46.38,59.75,1,-.14],[-47.47,39,.91,.87],[-82.5,71.75,.84,2.18],[-92.33,80.5,.98,-1.4]],
  [[19.5,-7.5,1,-.11],[32.75,-4.5,.91,2.2],[71.86,-28.25,.92,-1.74],[-89,-44.75,.83,.5]],
  [[-237.44,49.25,1,1.28],[-251,22,.86,-.75],[-249.5,27,.93,2.8],[-258,28,.88,.7]],
  [[208.25,-200.25,1,-1.23],[209.96,-195.25,.89,2.5],[246.5,-217.75,.98,-.4],[203,-149,.87,-2.1]]
];
// Half width, depth and height of the shell, height of centre above bed.
const forms=[
  [.102,.079,.046,.067],[.097,.058,.029,.052],
  [.087,.105,.057,.141],[.089,.075,.051,.061]
];
// Ground, raised edge, dark pigment, chelae, joints, foot, fouling.
const palette=[
  [[249,202,157],[255,245,213],[80,21,32],[232,111,65],[202,77,46],[41,22,36],[176,48,31]],
  [[28,123,173],[208,239,225],[13,46,97],[36,145,226],[70,219,232],[215,80,88],[29,90,167]],
  [[184,92,40],[239,189,106],[95,43,26],[206,90,36],[145,65,24],[251,206,139],[79,106,48]],
  [[243,192,128],[255,237,187],[146,56,35],[240,137,72],[222,95,54],[124,58,33],[208,75,37]]
];
const mark=(u,v)=>[.018+.964*clamp(u),.012+.6*clamp(v)];
const band=(u,v)=>[.018+.964*u,.665+.17*v];
const ink=i=>()=>[(i+.5)/10,.941];
function pigment(kind){
  const width=256,height=256,data=new Uint8ClampedArray(width*height*4);
  const colors=[...palette[kind],[15,19,25],[255,176,53],[255,254,233]];
  const spots=[[0,-.57,.122],[0,.32,.114],[0,.76,.08],
    [.34,-.27,.157],[.65,-.43,.105],[.53,.31,.141],[.796,.063,.11]];
  let seed=133+kind;
  for(let j=0,k=0;j<height;j++)for(let i=0;i<width;i++,k+=4){
    const u=i/255,v=j/255;
    const x=abs((u-.5)/.482),z=(v-.312)/.30;
    let col=colors[0],light=0;
    if(v>.876)col=colors[min(9,floor(u*10))];
    else if(v>.637){
      const seam=abs(u-.5),a=(v-.665)/.17;
      col=interp(colors[3],colors[1],.37+.28*cos(a*TAU)+.2*sin(18*u));
      if(seam>.39)col=colors[4];
      if(seam>.455)col=colors[2];
      if(kind===1&&sin(35*u+6*sin(13*a))>.61)col=colors[1];
    }else{
      const r=hypot(x,z),w=sin(18*x+6*z)+cos(13*z-11*x)+.53*sin(50*x*z);
      if(kind===0){
        col=interp(colors[0],colors[1],.4+.12*w);
        for(const [a,b,s] of spots){
          const d=hypot(x-a,z-b)/s;
          if(d<1.2){col=interp(colors[2],colors[6],clamp(d*d*d));if(d>1)col=colors[1];}
        }
      }else if(kind===1){
        const a=8.1*x+.61*sin(9*z),b=5.2*z+.45*sin(15*x);
        const d=hypot(a-round(a),b-round(b));
        col=interp(colors[2],colors[0],clamp(.81+.13*w-.36*r));
        if(d<.11+.06*sin(a+b)||abs(w)<.083||r>.963)col=colors[1];
      }else if(kind===2){
        col=interp(colors[0],colors[6],clamp(.47+.36*w+.26*sin(28*z)));
        if(cos(27*x-8*z)+sin(32*z-6*x)>1.64)col=colors[1];
      }else{
        const ribs=sin(32*x+6*z*z+1.1*sin(13*z));
        col=interp(colors[1],colors[3],.23+.16*w+.19*ribs);
        if(ribs>.68&&sin(15*z+3*x)>.04||r>.9&&sin(37*x+22*z)>.21)col=colors[6];
      }
      light=6*w-12*r*r;
    }
    seed=(Math.imul(1664525,seed)+1013904223)>>>0;
    light+=(seed/4294967296-.5)*(v>.876?6:27);
    for(let c=0;c<3;c++)data[k+c]=col[c]+light;
    data[k+3]=255;
  }
  return {width,height,data};
}

// Pose channels: 1–8 walking legs, 10/11 chelipeds, 20/21 mobile
// fingers, 30/31 eye stalks, 40/41 antennules, 50/51 swimming paddles.
function model(kind){
  const {point,sweep,tube,egg,finish}=sculpture();
  const [rx,rz,ry,clearance]=forms[kind];
  const swimmer=kind===1, spider=kind===2, box=kind===3;
  const oval=(p,r,c,g=0,w=0,n=5,m=9,rough=.42)=>
    egg(p,r,typeof c==='function'?c:ink(c),g,w,n,m,rough);
  function rod(a,b,ra,rb,c,g=0,w=0,end=w,bow=0,n=4,m=7){
    tube(t=>{
      const p=interp(a,b,t);p[1]+=bow*sin(t*PI);return p;
    },t=>mix(ra,rb,t)*(.84+.22*sin(t*PI)),
    typeof c==='function'?c:ink(c),n,m,g,t=>mix(w,end,t));
  }
  // The shell is a continuous, flattened vault. Spider crabs taper at
  // the rostrum; swimming crabs have a swept, serrated leading edge.
  function dome(u,a){
    const r=sin(u*PI),z=r*cos(a),x=-r*sin(a),y=cos(u*PI);
    const plan=spider?1-.55*z:swimmer?1+.22*z:box?1-.17*z:1+.085*z;
    const lobes=spider?.055*cos(10*a):box?.035*cos(12*a):.014*cos(8*a);
    const rim=1+lobes*r*r+.032*Math.pow(r,24);
    const relief=sin(x*9+z*z)*cos(z*10)*.035-(spider?.06:.032)*cos(8*x)*sin(7*z);
    return [x*rx*plan*rim,ry*(y>0?y*(1+relief):y*.71),z*rz*rim];
  }
  sweep(16,40,(u,v)=>{
    const p=dome(u,v*TAU);
    point(p,u<=.51?mark(.5+.455*p[0]/rx,.5+.47*p[2]/rz):ink(0)(),0,0,
      .70+.27*cos(PI*u),spider?.69:.33);
  });
  // The underside stays narrow enough to expose the coxae of all eight legs.
  oval([0,-ry*.51,-rz*.1],[rx*.73,ry*.41,rz*.75],1);
  for(let i=0;i<4;i++)oval([0,-ry*(.5+.055*i),rz*(.64-.26*i)],
    [rx*(.17+.034*i),ry*.21,rz*.127],i%2?4:0);
  for(const [side,s] of sides.entries()){
    const p=(x,y,z)=>[s*x,y,z];
    // The top edge, not an extra flat decal, catches the grazing light.
    const margin=u=>dome(.5,-s*mix(.39,2.84,u));
    tube(margin,()=>swimmer?.0017:.0024,ink(1),22,5);
    if(swimmer){
      for(let i=0;i<9;i++){
        const a=.55+.118*i,base=dome(.49,-s*a);
        const tip=p(abs(base[0])+(i===8?.043:.008),base[1]+.003,
          base[2]+(i===8?-.003:.006));
        rod(base,tip,i===8?.012:.006,.0003,i===8?band:1);
      }
    }
    if(spider){
      rod(p(.011,.009,.084),p(.026,.026,.145),.013,.0006,band);
      for(let j=0;j<18;j++){
        const a=-(.2+j*2.4)*s,u=.155+.3*((j*7)%19)/19;
        const base=dome(u,a),len=.01+.013*(1+sin(22*j))*.5;
        const tip=[base[0]*1.18,base[1]+len,base[2]*1.14];
        rod(base,tip,.0078,.0006,j%4?3:1,0,0,0,0,3,5);
        if(j%3===0){
          oval(base,[.014,.009,.012],6,0,0,4,7);
          // Little branching tufts and calcified points break up the outline.
          for(let q=-1;q<2;q++){
            const end=[base[0]+.015*q,base[1]+.026+.008*sin(q+j),base[2]-.012];
            rod(base,end,.0029,.0011,q?6:4,0,0,0,.005,3,5);
          }
        }
      }
    }
    if(box){
      for(let i=0;i<7;i++){
        const at=dome(.46,-s*(1.42+.198*i));
        rod(at,[at[0]*1.13,at[1]+.005,at[2]*1.21],.011,.0011,i%2?1:3);
      }
    }
    // Eyestalks, dark corneal lenses, a warm rim and paired fine feelers.
    const eyeSpan=swimmer?.054:spider?.037:.032;
    const eyey=box?.044:swimmer?.019:.031;
    const ez=rz*(spider?.8:.9),g=30+side;
    const eye=p(eyeSpan,eyey,ez);
    rod(p(eyeSpan*.82,.003,ez*.78),eye,.011,.007,band,g,0,1);
    oval(eye,[.009,.0095,.009],8,g,1);
    oval(p(eyeSpan,eyey+.002,ez+.003),[.008,.0085,.0082],7,g,1,7,11,.09);
    oval(p(eyeSpan+.002,eyey+.0066,ez+.009),[.0018,.0018,.0013],9,g,1,4,6);
    oval(p(.008,-ry*.15,rz*.966),[.008,.014,.006],4);
    for(let j=0;j<2;j++){
      const len=swimmer?.075:box?.018:spider?.059:.035;
      const base=p(.01,.006,rz*.91);
      const tip=p(.015+len*(.28+j*.56),.018+len*(.26+j*.37),rz+len*(1-.42*j));
      rod(base,tip,.00165,.00028,j?4:1,40+side,0,1,.008,6,4);
    }

    // The walking legs spread forwards, outwards and backwards. Each
    // merus, carpus, propodus and dactyl has its own taper and joint.
    for(let j=0;j<4;j++){
      const paddle=swimmer&&j===3,g=paddle?50+side:1+4*side+j;
      const d=spider?[.37,.38,.36,.33][j]:box?.142:swimmer?.236:.198;
      const a=[.34,-.072,-.54,-1.01][j];
      const hip=p(rx*(.64-.047*j),-ry*.26,rz*(.36-.276*j));
      const knee=p(d*(.68+.05*cos(a))*cos(a),spider?.078:box?-.016:.012,
        d*.78*sin(a)-.011);
      const heel=p(d*.91*cos(a),-clearance*(paddle?.35:.63),d*.875*sin(a)-.003);
      const toe=p(d*cos(a),-clearance-.0012,d*sin(a));
      const mid=interp(knee,heel,.33);
      mid[0]+=s*(spider?.018:.007);mid[1]+=.006;
      const w=spider?.011:box?.0066:.0088;
      rod(hip,knee,w*1.28,w,band,g,0,.36,.006);
      oval(knee,[w*1.03,w*1.12,w*1.03],4,g,.36);
      rod(knee,mid,w*1.14,w*.83,band,g,.36,.62,.003);
      rod(mid,heel,w*.86,w*.56,band,g,.62,.89,-.002);
      if(paddle){
        // A blade flattened parallel to the substrate, not a ninth leg.
        sweep(10,10,(u,v)=>{
          const r=sin(PI*u),ang=TAU*v;
          point(p(abs(heel[0])-.032*u+.023*r*sin(ang),
            heel[1]+.013*u+.004*r*cos(ang),heel[2]-.078*u),
          band(u,v),g,.89+.11*u,.94,.28);
        });
      }else{
        rod(heel,toe,w*.67,.0006,5,g,.89,1,-.003);
        if(spider){
          const tip=knee.slice();tip[1]+=.023;tip[0]+=.008*s;
          rod(knee,tip,w*.49,.0003,1,g,.36,.36);
          const tuft=interp(hip,knee,.67);
          oval(tuft,[.015,.009,.014],6,g,.241,4,6);
        }
      }
    }

    // Paired chelipeds: an articulated fixed finger and an independently
    // closing upper finger. In Calappa the broad palms form the face shield.
    const hand=10+side,finger=20+side;
    const arm=p(rx*.58,-ry*.24,rz*.43);
    const elbow=spider?p(.19,.014,.134):swimmer?p(.199,.008,.096):
      box?p(.081,-.012,.061):p(.137,.001,.083);
    const palm=spider?p(.138,-.018,.24):swimmer?p(.157,.014,.17):
      box?p(.048,.003,.088):p(.097,.003,.125);
    const size=box?1:spider?.71:swimmer?.67:side?.87:1.09;
    const z=palm[2],y=palm[1],x=abs(palm[0]);
    rod(arm,elbow,.017*size,.019*size,band,hand,0,.48,.004);
    oval(elbow,[.018*size,.017*size,.021*size],4,hand,.48);
    rod(elbow,palm,.018*size,.023*size,band,hand,.48,1,.006);
    if(box){
      oval(palm,[.042,.034,.018],(u,v,q)=>mark(.5+.49*q[0]/rx,(q[1]+.028)*14),
        hand,1,9,16);
      for(let j=0;j<6;j++){
        const px=.015+.012*j;
        const top=.038-.004*j+.006*cos(1.15*j);
        rod(p(px,-.013,z+.008),p(px,top,z+.001),.0088,.001, j%2?1:3,hand,1,1,.006);
      }
      rod(p(.031,-.008,z),p(.003,-.015,z+.012),.014,.0011,5,hand,1,1,-.005);
      rod(p(.028,.009,z),p(.003,-.005,z+.012),.012,.0021,3,finger,0,1,.005);
    }else{
      const handUV=(u,v,q)=>band(.14+.72*clamp(.5+(abs(q[0])-x)/(.083*size)),v);
      oval(palm,[.041*size,.032*size,.027*size],handUV,hand,1,8,13);
      for(let j=0;j<4;j++){
        const bump=p(x+size*(j-1.5)*.014,y+size*(.031-.002*(j-1.5)**2),z);
        oval(bump,[.004*size,.004*size,.004*size],j%2?1:4,hand,1,4,6);
      }
      const reach=swimmer?.106:spider?.076:.063;
      const jaw=(u,top)=>p(x-size*(.022+reach*u),y+size*(top?
        .012+.012*sin(u*PI)-.013*u:-.013-.006*sin(PI*u)+.009*u),
        z+size*(.002+.023*u+.007*sin(PI*u)));
      for(const top of [0,1]){
        const g=top?finger:hand;
        tube(u=>jaw(u,top),u=>size*(.013-.0118*u),u=>ink(u<.34?3:5)(),
          10,8,g,u=>top?u:1);
        for(let j=1;j<4;j++){
          const f=j*.20,base=jaw(f,top),tip=base.slice();
          tip[1]+=(top?-1:1)*size*(.018-.01*f);
          rod(base,tip,.0053*size,.0005,5,g,top?f:1);
        }
      }
    }
  }
  return finish();
}

// Nearly all the time the feet are planted. While feeding, alternating
// diagonal sets briefly re-seat; an approaching lens draws the claws in.
function pose(kind,t,base,positions,alert,emerge=0){
  const {pos,links}=base;
  const phase=t*(kind===2?.72:1)+kind*1.63;
  const active=max(emerge,max(0,sin(.74*phase))**3);
  const breath=.0013*sin(2.17*phase);
  const lateral=.008*sin(.83*phase)*active;
  const flex=[0],lift=[0];
  for(let i=1;i<=8;i++){
    const a=3.44*phase+PI*((i-1+floor((i-1)/4))%2);
    const step=max(0,sin(a))**2*active;
    flex[i]=step*.013*cos(a);
    lift[i]=step*.012;
  }
  for(let k=0,j=0;k<pos.length;k+=3,j+=2){
    const g=links[j],w=links[j+1];
    const stand=emerge*.013;
    let x=pos[k]+lateral,y=pos[k+1]+breath+stand,z=pos[k+2];
    if(g&&g<9){
      x+=w*(flex[g]-lateral);
      y+=w*(lift[g]-breath-stand);
      z+=w*lift[g]*(g%2?.4:-.4);
    }else if(g>=10&&g<30){
      const side=g%2?1:-1,finger=g>=20,u=finger?1:w;
      const l=phase*1.61+side*1.79;
      const groom=.5+.5*sin(l+1.1*sin(.87*phase+side));
      const h=kind===3?.32:1;
      x-=u*side*h*(.009*alert+.008*groom);
      y+=u*h*(.017*alert+.013*groom-.005);
      z-=u*h*(.015*alert+.009*groom);
      // The shield splits as Calappa digs its way out. Keep the elbow
      // seated while the outer fingers scrape sand clear of the eyes.
      x+=emerge*side*u*(.026+.005*sin(3*l));
      y+=emerge*u*(.008+.006*cos(3*l));
      z+=emerge*u*.009;
      if(finger){
        y+=w*h*(.005+.011*groom+.004*sin(5*l));
        z+=w*.003*groom;
      }
    }else if(g>=30&&g<40){
      y+=w*(.0012*sin(2.5*phase+g)-.004*alert+.008*emerge);
      x+=w*.0013*cos(1.4*phase+.3*g);
    }else if(g>=40&&g<50){
      x+=w*w*.008*sin(7*phase+2*g);
      y+=w*.005*sin(5*phase+2*g);
    }else if(g>=50){
      x+=w*.015*sin(1.57*phase+2*g);
      y+=w*w*(.012+.012*cos(2.64*phase+g));
    }
    positions[k]=x;positions[k+1]=y;positions[k+2]=z;
  }
}

// Keep the feet on the shelf rather than moving the animal through the
// floor. Its hiding place is a separate, low bank of loose grains which
// slides away from the shell as the crab shuffles out of its hollow.
function makeHollow(B,scene,terrain,spec,mesh,nodes,base) {
  const {sweep,point,egg,finish}=sculpture(), watch=createWatch('crab');
  const home=nodes[0].clone(), q=spec.object.rotationQuaternion, yaw=homes[3][0][3];
  const pins=pinVertices(base.pos,[
    [-.032,.048,.076],[.032,.048,.076],[-.071,.01,.094],[.071,.01,.094],[0,.05,0]
  ]);
  const width=128,height=128,data=new Uint8ClampedArray(width*height*4);
  let seed=92;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  for(let j=0;j<height;j++)for(let i=0;i<width;i++){
    const k=(j*width+i)*4, fleck=(rand()-.5)*61+11*cos(i*.29+j*.16)+6*sin(j*.26);
    data[k]=187+fleck; data[k+1]=216+fleck; data[k+2]=211+fleck; data[k+3]=255;
  }
  sweep(17,68,(u,v)=>{
    const a=v*TAU,r=u*(1+.083*sin(7*a)+.06*cos(13*a));
    const x=.24*r*sin(a),z=.19*r*cos(a)-.035;
    const bank=.087*(1-ease((r-.26)/.63))*(.94+.079*cos(5*a)+.05*sin(9*a));
    const lip=.013*sin(PI*u)**2*(1+.48*cos(8*a))+(.008-.019*u**4);
    point([x,-.065+lip+.003*(rand()-.5),z],[.5+1.68*x,.55+1.76*z],1,bank,
      .78+.21*ease(u*1.34),.9);
  });
  for(let i=0;i<76;i++) {
    const side=i%2?1:-1, r=.0009+rand()*.0016;
    egg([side*(.059+.067*rand()),-.056,.027+.051*rand()],[r,r*.69,r],
        ()=>[rand(),rand()],2+i,rand(),3,5,.84);
  }
  const bed=finish(), bank=behaviorMesh(B,scene,'calappa-hollow',bed,{width,height,data});
  bank.mesh.position.copyFrom(home);
  bank.mesh.rotationQuaternion=q.clone();
  const matrix=B.Matrix.Identity(), size=B.Vector3.One();
  let prev=null,drawn=false;
  return (t,eye)=>{
    const distance=eye?B.Vector3.Distance(eye,home):Infinity;
    const b=watch(t,distance,terrain.conditionId), age=b.age;
    const span=b.favored?4.4:3.1;
    const out=ease(age/span)*(1-ease((age-span-1.4)/2.7));
    const emerge=ease(age/.95)*(1-ease((age-span+.3)/1.1));
    b.active=emerge>.53 && age<span+.1;
    b.pins=pins;
    b.pose=emerge;
    spec.behavior=b;
    bank.mesh.setEnabled(distance<14);
    if(distance>=14)drawn=false;
    if(distance<14 && (!drawn || out!==prev || emerge>0)) {
      for(let j=0,k=0;j<bed.pos.length;j+=3,k+=2) {
        const group=bed.links[k],w=bed.links[k+1];
        if(group===1){
          bank.pos[j+1]=bed.pos[j+1]+w*(1-ease(out*2.1));
        } else {
          const u=clamp((age-w*span*.62)/1.31), hop=sin(PI*u);
          bank.pos[j]=bed.pos[j]+(group%2?1:-1)*(.065*u+.013*hop)*emerge;
          bank.pos[j+1]=bed.pos[j+1]+(.071+.081*w)*hop+.039*(1-u)*(1-out);
          bank.pos[j+2]=bed.pos[j+2]+.064*u*emerge;
        }
      }
      bank.draw();
      drawn=true;
    }
    const side=b.condition==='current'?-.149:b.favored?.178:.124;
    if(out>0 || prev!==0){
      const p=nodes[0];
      p.x=home.x+out*(side*cos(yaw)+.063*sin(yaw));
      p.z=home.z+out*(.063*cos(yaw)-side*sin(yaw));
      p.y=substrate(terrain.heightAt,p.x,p.z)+forms[3][3];
      spec.object.position.copyFrom(p);
      B.Matrix.ComposeToRef(size,q,p,matrix);
      matrix.copyToArray(mesh.metadata.matrices);
      mesh.thinInstanceBufferUpdated('matrix');
    }
    prev=out;
    return emerge;
  };
}

// The original reef uses an analytical height for swimming, but the visible
// bottom uses a pair of triangles at each 40/28 m cell. Match the feet to
// those exact faces, including the shared diagonal. Outside that area the
// extended shelf already interpolates its visible triangles in heightAt.
function substrate(heightAt,x,z){
  if(max(abs(x),abs(z))>=180)return heightAt(x,z);
  const h=40/28,i=floor(x/h),j=floor(z/h),u=x/h-i,v=z/h-j;
  const right=heightAt((i+1)*h,j*h),lower=heightAt(i*h,(j+1)*h);
  return u+v<=1?(1-u-v)*heightAt(i*h,j*h)+u*right+v*lower:
    (u+v-1)*heightAt((i+1)*h,(j+1)*h)+(1-v)*right+(1-u)*lower;
}

function colony(B,scene,terrain,spec,kind){
  const data=model(kind),atlas=pigment(kind);
  const pos=data.pos.slice(),norm=new Float32Array(pos.length);
  const mesh=new B.Mesh(spec.name+' · sand tracks',scene);
  const sites=homes[kind],count=sites.length;
  const matrices=new Float32Array(16*count);
  const nodes=sites.map(([x,z,scale,yaw],i)=>{
    const h=(a,b)=>substrate(terrain.heightAt,a,b);
    const d=spec.radius*.72*scale;
    const dx=d*sin(yaw),dz=d*cos(yaw);
    const pitch=-atan((h(x+dx,z+dz)-h(x-dx,z-dz))/(2*d));
    const roll=atan((h(x+dz,z-dx)-h(x-dz,z+dx))/(2*d));
    const q=B.Quaternion.RotationYawPitchRoll(yaw,pitch,roll);
    const centre=new B.Vector3(x,h(x,z)+scale*forms[kind][3],z);
    B.Matrix.Compose(B.Vector3.One().scale(scale),q,centre).copyToArray(matrices,16*i);
    if(!i){
      spec.object.position.copyFrom(centre);
      spec.object.rotationQuaternion=q;
    }
    return centre;
  });
  mesh.setVerticesData('position',pos,true);
  mesh.setVerticesData('normal',norm,true);
  mesh.setVerticesData('uv',data.uv);
  mesh.setVerticesData('dermis',data.skin,false,2);
  mesh.setIndices(data.idx);
  mesh.isPickable=false;
  mesh.alwaysSelectAsActiveMesh=true;
  mesh.doNotSyncBoundingInfo=true;
  mesh.thinInstanceSetBuffer('matrix',matrices,16,false);
  mesh.metadata={wildlife:true,id:spec.id,skin:data.skin,matrices,count,canvas:atlas};
  if(!scene.metadata?.software&&!(scene.getEngine() instanceof B.NullEngine))
    mesh.material=tissueMaterial(B,scene,spec.id,atlas);
  spec.meshes.push(mesh);
  const emerge=kind===3?makeHollow(B,scene,terrain,spec,mesh,nodes,data):null;
  let stamp=-Infinity,alert=0;
  function quality(lite){
    const active=lite?3:count;
    spec.points=nodes.slice(0,active);
    mesh.thinInstanceCount=mesh.metadata.count=active;
  }
  function update(t,eye,lite,react){
    const opening=emerge?.(t,eye)??0;
    let dist=eye?Infinity:0;
    if(eye)for(const node of spec.points)dist=min(dist,B.Vector3.Distance(eye,node));
    const visible=dist<(lite?32:45);
    mesh.setEnabled(visible);
    if(!visible)return;
    const interval=dist>12?.15:dist>6?.065:lite?.032:0;
    if(t===stamp||(t>stamp&&t-stamp<interval))return;
    const target=eye&&react?clamp((4-dist)/2):0;
    alert+=clamp(4*abs(t-stamp))*(target-alert);
    stamp=t;
    pose(kind,t,data,pos,alert,opening);
    B.VertexData.ComputeNormals(pos,data.idx,norm,{useRightHandedSystem:true});
    mesh.updateVerticesData('position',pos,false,false);
    mesh.updateVerticesData('normal',norm,false,false);
  }
  return {quality,update};
}

export function buildCrabWildlife(B,scene,terrain){
  const specimens=catalog.map(spec=>({
    ...spec,benthic:true,object:new B.TransformNode(spec.name,scene),meshes:[],points:[]
  }));
  const groups=specimens.map((s,i)=>colony(B,scene,terrain,s,i));
  let lite=false,clock=0,cam=null;
  function update(t,dt,camera,reactions){
    clock=t;cam=camera;
    for(const group of groups)group.update(t,camera?.position,lite,reactions?.enabled!==false);
  }
  function setQuality(mode){
    lite=mode==='lite'||mode==='low';
    for(const group of groups)group.quality(lite);
    update(clock,0,cam);
  }
  setQuality('high');
  return {specimens,update,setQuality,ready:Promise.resolve()};
}
