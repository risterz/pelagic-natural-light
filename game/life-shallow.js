/**
 * Sunlit Reef & The Wreck · field residents
 * All six are modelled in metres, nose along +Z. The same poses and
 * pigment charts are rendered with the water shader and software camera.
 */
import {sculpture, tissueMaterial} from './expansion-wildlife.js';
const {PI, sin, cos, atan2, abs, max, min, sqrt, hypot, pow, floor} = Math;
const TAU=2*PI;
const sat=x=>min(1,max(0,x));
const mix=(a,b,u)=>a+(b-a)*u;
const sCurve=x=>{const u=sat(x);return u*u*(3-2*u);};
const rows=[
  ['moorish-idol','Moorish idol','Zanclus cornutus','reef',.18,[.67,.047,.021],
    'Above the coral heads on the reef’s western edge.',
    'Watch the white banner curve back over the tail as a pair turns. A tiny projecting snout reaches into the reef.',
    'M5 24L11 22Q16 13 23 11C25 2 36 2 54 7Q31 4 30 11Q37 12 43 23L52 16Q49 23 52 31L43 26Q25 42 17 31L10 26L5 26ZM16 21a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0-3 0M21 15Q23 22 22 32L27 34Q30 22 26 13ZM32 15Q36 23 32 32L38 28Q40 22 36 17Z'],
  ['bluespotted-ray','Bluespotted ribbontail ray','Taeniura lymma','reef',.61,[1.54,.78,-.06],
    'Low over the sand between coral outcrops.',
    'A wave runs down each edge of the spotted disc. The eyes and breathing openings sit on top, well clear of the sand below.',
    'M3 20Q7 8 17 6Q30 4 35 16L36 19Q51 24 57 12Q55 26 36 22Q30 37 16 35Q7 33 3 20ZM12 17a2 2 0 1 0 4 0a2 2 0 1 0-4 0M18 11a1.3 1.3 0 1 0 2.6 0a1.3 1.3 0 1 0-2.6 0M21 23a2 2 0 1 0 4 0a2 2 0 1 0-4 0M14 27a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0-3 0M26 16a1.6 1.6 0 1 0 3.2 0a1.6 1.6 0 1 0-3.2 0'],
  ['humphead-wrasse','Humphead wrasse','Cheilinus undulatus','reef',.85,[2.54,.15,0],
    'Above the inner reef channel.',
    'Look for the steep forehead and a maze of fine lines around the eye. Broad pectoral fins steer this large wrasse around coral heads.',
    'M3 24Q4 22 5 22Q6 8 15 8L22 10Q32 8 46 18Q57 9 57 20Q57 31 46 25Q26 36 12 30Q7 29 4 28L7 26L3 26ZM10 18a1.6 1.6 0 1 0 3.2 0a1.6 1.6 0 1 0-3.2 0M21 20Q24 25 31 25Q27 20 21 20Z'],
  ['red-lionfish','Red lionfish','Pterois volitans','wreck',.29,[.82,.073,0],
    'Hovering outside the ship’s hull.',
    'The striped fins open like fans. Watch how the long rays spread apart as the fish holds position near the wreck.',
    'M4 23L9 19L7 12L13 16L19 5L20 14L27 4L26 13L35 5L32 15L42 10L37 18L45 20L56 14L54 22L56 30L44 25L42 31L34 26L41 37L29 28L30 38L23 29L18 36L16 27L11 31L10 27L5 27ZM11 21a1.6 1.6 0 1 0 3.2 0a1.6 1.6 0 1 0-3.2 0'],
  ['giant-trevally','Giant trevally','Caranx ignobilis','wreck',.72,[2.35,.13,0],
    'Patrolling the clear water in front of the wreck.',
    'A steep forehead gives way to silver flanks and a deeply forked tail. A sudden burst of tail strokes carries it past the hull.',
    'M3 23Q9 10 22 13L35 7L32 14Q43 20 48 20L57 9L53 21L57 33L47 23L37 26L36 32L30 28Q13 35 3 23ZM11 20a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0-3 0M18 21Q24 26 35 20Q27 22 18 21Z'],
  ['banded-sea-krait','Banded sea krait','Laticauda colubrina','wreck',.72,[1.64,.18,0],
    'Alongside the wreck and rising towards the surface.',
    'Follow the dark rings to the flattened paddle at the tip of its tail. This air-breathing reptile leaves the water to lay its eggs.',
    'M4 24C12 5 22 8 30 21S44 34 50 21Q52 13 57 13Q57 19 53 23C44 41 35 35 26 23S15 14 10 25Q4 32 4 24ZM10 16L13 18L15 16L12 13ZM20 13L18 16L21 18L23 15ZM25 21L28 18L30 21L27 24ZM29 27L32 24L35 27L32 30ZM37 30L39 34L42 34L40 30ZM45 28L47 30L49 27L47 26Z']
];

// An atlas has a dorsal-to-ventral flank, a strip of fin rays and swatches
// for tiny anatomical features. A seeded pattern keeps individual markings
// stable as a specimen turns, including in torchlight and exported photos.
const palette=[
  [14,17,24],[245,242,218],[255,246,153],[172,94,54],
  [54,137,133],[57,218,238],[30,54,101],[250,182,43],
  [187,63,37],[218,159,103],[101,49,48],[152,122,75],
  [133,164,169],[41,57,64],[109,190,178],[255,255,255]
];
const chip=i=>[(i+.5)/16,.96875];
const coat=(u,v)=>[.008+.984*u,.016+.643*v];
const fan=(u,v)=>[.017+.966*u,.707+.207*v];
function chart(type){
  const width=type===5?512:256,height=128,data=new Uint8ClampedArray(width*height*4);
  let seed=1729+type*181;
  const rng=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  for(let y=0,k=0;y<height;y++) for(let x=0;x<width;x++,k+=4){
    const u=x/(width-1),v=y/86,noise=16*(rng()-.5);
    const scale=5*cos(x*1.25+1.7*sin(y*1.2))+3*cos(y*1.33+1.4*u);
    let r,g,b,grain=noise+scale;
    if(y>=120){
      [r,g,b]=palette[floor(u*15.999)];grain=0;
    } else if (y>=87) {
      const h=(y-87)/33,ray=cos(22*TAU*u+.57*sin(7*u)+1.2*h);
      grain+=ray*15+21*h;
      if(type===0){
        const edge=h>.77; r=edge?236:255;g=edge?233:187;b=edge?204:9;
      } else if(type===2){
        const mark=14*cos(62*h+2*ray);
        r=46+mark+(h>.83?157:0);g=156+mark;b=125+mark;
      } else if(type===3){
        const bar=sin(25*h+2.1*sin(8*u)+u*2);
        const freckle=cos(45*u)*sin(23*h+.46*cos(22*u))>.62;
        [r,g,b]=freckle?[49,22,19]:bar>.24?[147,42,28]:[243,191,137];
      } else {r=65+65*h;g=89+64*h;b=88+42*h;}
    } else if(type===0) {
      const t=u+.060*cos(5*v)+.059*v;
      [r,g,b]=t<.13?(v>.53?palette[1]:palette[7]):t<.36||t>.70&&t<.895?
        [23,24,32]:t>.5||v<.21?[255,198,28]:[252,250,223];
    } else if(type===1){
      const ripple=11*sin(24*u+cos(53*v))+8*sin(39*v+sin(42*u));
      r=173+ripple;g=137+ripple;b=77+ripple;
    } else if(type===2){
      const wave=sin(32*u+4*sin(10*v))+cos(22*v+2*cos(16*u));
      const streak=cos(106*v+6*wave+3*cos(28*u));
      const maze=u<.39?streak:cos(141*u+3*sin(13*v)+wave);
      const gilt=sCurve((maze-.1)*2),light=sat(1.25*v);
      r=37+62*gilt+27*light;g=137+47*light+46*maze;b=147-57*gilt+33*light;
      if(u<.36&&u>.13&&abs(v-(.22+.38*u))<.015){r=19;g=50;b=54;}
    } else if(type===3){
      const curve=u+.11*sin((v-.37)*3.4+u*3.8)+.013*sin(17*v+u*24);
      const bar=cos(curve*TAU*7.12);
      [r,g,b]=bar>.82||bar<-.56?[255,223,178]:bar>.48?[77,27,26]:[187,62,35];
      grain+=12*cos(81*v+4*sin(54*u));
    } else if(type===4){
      const light=71+157*sCurve(1.32*v);
      r=light-9;g=light+18;b=light+22;
      const flank=.35+.15*sCurve((u-.22)*4);
      if(abs(v-flank)<.011){r+=38;g+=37;b+=30;}
      if(v<.52&&rng()>.987){r-=54;g-=42;b-=46;}
    } else {
      const band=cos(TAU*(u*32.5+.024*sin(45*u)+.025*sin(10*v)));
      [r,g,b]=band>.07?[16,19,25]:[122+109*v,156+78*v,184+56*v];
    }
    data[k]=r+grain;data[k+1]=g+grain;data[k+2]=b+grain;data[k+3]=255;
  }
  if(type===1){
    // Each spot has its own ink rim. Use Poisson rejection to avoid a grid.
    const dots=[];
    for(let n=0;n<560&&dots.length<83;n++){
      const x=7+241*rng(),y=4+78*rng(),r=1.2+3.6*rng()**2;
      if(dots.some(d=>hypot((x-d.x)*.36,y-d.y)<r+d.r+1))continue;
      dots.push({x,y,r});
      for(let j=max(0,floor(y-r-1));j<=min(86,y+r+1);j++)
        for(let i=max(0,floor(x-r*3-2));i<=min(255,x+r*3+2);i++){
          const d=hypot((i-x)*.36,j-y)/r;
          if(d>1.12)continue;
          const k=4*(j*width+i),shine=1-d;
          data[k]=32;data[k+1]=d>.87?63:149+shine*59;data[k+2]=d>.87?139:253;
        }
    }
  }
  return {width,height,data};
}

// The longitudinal stations measure top, bottom and half-width in body
// lengths. Independent upper and lower curves preserve the brow, mouth,
// and asymmetric pectoral girdle all the way to the caudal peduncle.
const shapes={
  0:[.238,.5,.81,
    [.008,.015,.075,.18,.26,.298,.292,.266,.201,.131,.07,.038,.032],
    [-.034,-.052,-.095,-.188,-.245,-.269,-.266,-.242,-.201,-.119,-.07,-.036,-.028],
    [.006,.013,.024,.047,.062,.065,.061,.05,.035,.022,.017,.012,.009]],
  2:[1.49,.5,.825,
    [-.007,.077,.183,.215,.203,.187,.170,.153,.128,.102,.077,.058,.048],
    [-.073,-.119,-.141,-.155,-.163,-.167,-.156,-.143,-.116,-.087,-.059,-.045,-.043],
    [.031,.069,.096,.108,.113,.104,.094,.08,.069,.053,.039,.026,.023]],
  3:[.395,.5,.806,
    [.012,.067,.12,.139,.14,.126,.113,.089,.062,.048,.035,.028,.027],
    [-.025,-.086,-.109,-.127,-.136,-.123,-.107,-.092,-.074,-.052,-.032,-.027,-.024],
    [.016,.052,.075,.092,.10,.088,.067,.052,.041,.03,.02,.014,.011]],
  4:[1.31,.5,.792,
    [.007,.102,.149,.173,.177,.167,.15,.127,.092,.063,.039,.021,.012],
    [-.02,-.072,-.114,-.139,-.147,-.148,-.143,-.124,-.098,-.063,-.036,-.018,-.012],
    [.009,.039,.06,.07,.077,.075,.064,.052,.038,.03,.018,.01,.008]]
};
function sample(a,u){
  const x=sat(u)*(a.length-1),i=floor(x);
  return mix(a[i],a[min(i+1,a.length-1)],x-i);
}
function eye(egg,side,x,y,z,r,iris){
  const at=(h,v=0,w=0)=>[side*(x+h*r),y+v*r,z+w*r];
  const ball=(p,rx,ry,rz,color)=>egg(p,[r*rx,r*ry,r*rz],()=>chip(color),0,0,6,10,.1);
  ball(at(0),.64,1.03,1.03,0);
  ball(at(.25),.52,.91,.91,iris);
  ball(at(.5,0,.075),.39,.59,.59,0);
  ball(at(.855,.235,.27),.107,.15,.15,15);
}
function fish(type){
  const {point,sweep,egg,tube,finish}=sculpture();
  const [L,head,trunk,back,belly,girth]=shapes[type];
  const idol=type===0,wrasse=type===2,lion=type===3,jack=type===4;
  const z=u=>L*(head-trunk*u);
  const at=(u,v,side)=>{
    const h=sample(back,u),b=sample(belly,u);
    return [side*L*sample(girth,u)*sqrt(max(0,1-(2*v-1)**2)),L*mix(h,b,v),z(u)];
  };
  sweep(36,20,(u,v)=>{
    const h=cos(TAU*v),q=(1-h)*.5;
    const [x,y,k]=at(u,q,Math.sign(sin(TAU*v)));
    point([x,y,k],coat(u,q),0,0,.904+.096*h,jack?.24:.4);
  });
  // Narrow caudal root opens to one of four tail shapes. Each membrane
  // carries converging fin rays, rather than stripes on the body texture.
  sweep(24,6,(u,v)=>{
    const y=2*u-1,a=abs(y);
    const height=idol?.135:lion?.106:wrasse?.127:.205;
    const root=back[back.length-1];
    const extent=jack?.056+.152*a**1.45:
      wrasse?.185-.035*a*a:lion?.205-.048*a*a:.179+.025*a*a;
    const tip=idol?(v>.86?1:0):null;
    point([.003*L*v*sin(5*u),L*y*mix(root,height,v),z(.975)-extent*v*L],
      tip===null?fan(u,v):chip(tip),1,v);
  },false);
  for(const side of [-1,1]){
    const u=idol?.257:lion?.20:wrasse?.202:.164;
    const [x,y,k]=at(u,wrasse?.405:lion?.165:.286,1);
    const r=L*(idol?.035:wrasse?.018:lion?.043:.027);
    eye(egg,side,x,y,k,r,wrasse?7:lion?3:2);
    // Gill opening, short jaw seam and fleshy lips.
    tube(t=>at(.326+.056*sin(PI*t),.20+.68*t,side),t=>L*(.0011+.0014*sin(PI*t)),
      ()=>chip(wrasse?6:lion?10:13),10,4);
    tube(t=>at(t*(jack?.174:.113),.42+.23*t,side),t=>L*(.0035-.002*t),()=>chip(0),8,4);
    if(wrasse){
      for(const sign of [-1,1]) {
        tube(t=>[side*.048*L*t,L*(-.043+.022*sign-.023*t*t),L*(.492-.069*t*t)],
          t=>L*(.018-.007*t),()=>chip(sign>0?4:14),8,7);
      }
    }
    if(lion){
      // Paired orbital tentacles and a fringe along the lower jaw.
      tube(t=>[side*(x+.018*t),y+r*.6+.057*t,k+.012*sin(4*t)],
        t=>.0064*(1-t)+.0002,t=>fan(.69,.12+.85*t),8,6,3,t=>t);
      for(let j=0;j<3;j++)tube(t=>[side*L*(.032+.013*j+.021*t),-L*(.042+.029*j+.057*t),
        z(.038+.048*j)-L*.031*t],t=>.0025*(1-t)+.0002,()=>chip(8),4,4);
      // Fifteen independent pectoral rays with a web that ends well
      // before their tips. Bases are locked to the body during fanning.
      const ray=(q,v)=>{
        const a=.05+q*1.79,reach=.34+.114*sin(q*PI);
        const [x,y,k]=at(.343+.096*q,.32+.48*q,side);
        return [x+side*L*v*(.33+.073*sin(q*PI)-.11*q),
          y+L*v*(.105-.297*sin(a)+.086*q*q),
          k-L*v*reach*cos(a)];
      };
      sweep(28,6,(u,v,i)=>{
        const reach=v*(.605+.12*(i%2===0?1:0));
        point(ray(u,reach),fan(u,reach),2,reach,.83+.17*reach);
      },false);
      for(let i=0;i<15;i++){
        const reach=.89+.11*sin(9.71*i);
        tube(t=>ray(i/14,t*reach),t=>L*(.0061-.0045*t),
          t=>fan((i+.2)/15,t),9,4,2,t=>t*reach);
      }
    } else {
      // Trevally carry long sickle-shaped pectorals; the much broader
      // wrasse paddles fold back against the flanks between beats.
      sweep(14,5,(u,v)=>{
        const a=u*PI,h=sin(a),base=at(.365+.037*u,.46+.176*u,side);
        const reach=(jack?.30:idol?.164:.173)*(.55+.45*h);
        const rise=jack?.077*v*v-.056*v:.044*v;
        point([base[0]+side*L*(.002+v*(jack?.046:.124)*(.71+.29*h)),
          base[1]+L*(rise+(.5-u)*(jack?.004:.085)*v),
          base[2]-L*reach*v],fan(u,v),2,v,.80+.20*v);
      },false);
      // Pelvic pair, swept to the rear.
      sweep(7,3,(u,v)=>{
        const p=at(.35+.098*u,.973,side);
        point([p[0]+side*.02*L*v,p[1]-L*(.024+.046*(1-u))*v,
          p[2]-.086*L*v],fan(u,v),1,v);
      },false);
    }
  }
  // Dorsal and anal fins. Lionfish have a high free-spined foredorsal;
  // the Moorish idol has a long, gently bending white streamer instead.
  for(const side of [1,-1]){
    const start=side===1?(lion?.64:wrasse?.29:jack?.51:.26):.51;
    sweep(34,5,(u,v,i)=>{
      const a=mix(start,.983,u),edge=sample(side===1?back:belly,a);
      const peak=jack?.122:wrasse?.072:lion?.073:.128;
      const h=peak*(jack?(.2+.8*Math.exp(-13*u)):sqrt(sin(PI*u))*.6+.4*(1-u));
      const height=h*(i%2===0?1:.91)*sCurve(u*13);
      const uv=idol?(a<.36?chip(0):a>.69?chip(0):fan(u,v)):fan(u,v);
      point([L*v*.002*sin(16*u),L*(.91*edge+side*height*v),z(a)-L*(jack?.127:.076)*v],
        uv,1,v);
    },false);
  }
  if(idol){
    sweep(30,4,(u,v)=>{
      const width=(1-u)**1.6;
      point([.007*u*sin(5*u),L*(.251+.206*(1-Math.exp(-7*u))-.148*u*u+.067*width*v),
        z(.295)-L*(.94*u**1.44+.143*v*width)],chip(1),3,u);
    },false);
  } else if(lion){
    const spine=(q,t)=>[.0017*sin(9*q)*t,L*(sample(back,.22+.47*q)*.95+(.25-.13*q+.063*sin(PI*q*1.4))*t),
      z(.22+.47*q)-L*(.066+.13*q)*t];
    for(let i=0;i<13;i++)tube(t=>spine(i/12,t),t=>L*(.0078-.007*t),
      t=>fan(.03+i*.075,t),10,5,3);
    sweep(24,5,(u,v,i)=>{
      const reach=v*(i%2?.49:.76);
      point(spine(u,reach),fan(u,reach),3,reach);
    },false);
  } else if(jack){
    sweep(14,3,(u,v,i)=>{
      const a=.318+.19*u;
      point([0,L*(.944*sample(back,a)+(.071-.044*u)*v*(i%2?.79:1)),z(a)-.053*L*v],
        fan(u,v),1,v);
    },false);
    // The rigid, raised scutes catch the sun along the caudal peduncle.
    for(const side of [-1,1]) for(let i=0;i<17;i++){
      const u=.642+.0195*i;
      sweep(2,2,(a,b)=>{
        const p=at(u+a*.021,.5+(b-.5)*.27,side);
        p[0]+=side*L*.0035*a;
        point(p,chip(12));
      },false);
    }
  }
  return finish();
}

function ray(){
  const {point,sweep,egg,tube,finish}=sculpture();
  // A curved disc, cambered above and pale beneath. The spots use planar
  // UVs so their circles remain round right out to the undulating margin.
  for(const side of [1,-1])sweep(31,24,(u,v)=>{
    const a=side*(2*v-1),s=sin(PI*u),h=sqrt(max(0,1-a*a));
    const w=.194*pow(s,.60)*(1.08-.147*u);
    const x=a*w,z=.235-.433*u;
    const dome=pow(h,4.3)*pow(s,.56)*(.057-.034*u);
    const y=side*(.0012+.012*s*h+(side>0?dome:.009*h*s))+.007*cos(7*u)*h;
    point([x,y,z],side>0?coat(.5+2.26*x,u):chip(1),1,abs(x)/.2,side>0?.99:.76);
  },false);
  for(const side of [-1,1]){
    const eyePos=[side*.042,.041,.124];
    egg(eyePos,[.025,.027,.032],()=>chip(11),0,0,8,12);
    egg([side*.045,.059,.125],[.017,.015,.018],()=>chip(7),0,0,8,12,.2);
    egg([side*.047,.070,.127],[.015,.005,.006],()=>chip(0),0,0,6,10,.11);
    egg([side*.050,.074,.13],[.002,.002,.002],()=>chip(15),0,0,4,6);
    egg([side*.049,.049,.084],[.025,.009,.021],()=>chip(10),0,0,6,10);
    egg([side*.049,.053,.084],[.021,.008,.017],()=>chip(0),0,0,6,10);
    for(let i=0;i<5;i++)tube(t=>[side*(.039+.034*t),-.021+.012*t,.101-.021*i+.006*sin(PI*t)],
      t=>.0015*sin(PI*t),()=>chip(10),6,4);
    sweep(8,4,(u,v)=>{
      point([side*(.014+.044*u+.018*v),-.012-.004*v,-.143-(.032+.049*sin(PI*u))*v],
        chip(11),0,0);
    },false);
  }
  const tail=u=>.026*(1-u)**1.3+.003;
  sweep(38,20,(u,v)=>{
    const x=tail(u)*sin(TAU*v),h=cos(TAU*v);
    const color=h<-.4?1:abs(h-.21)<.34?5:11;
    point([x,.005+tail(u)*h,-.117-.566*u],chip(color),2,u);
  });
  sweep(23,3,(u,v)=>{
    const f=.36+.64*u;
    point([0,-tail(f)*.6-.022*v*sin(PI*u),-.117-.566*f],chip(1),2,f);
  },false);
  return finish();
}

function krait(){
  const {point,sweep,egg,finish}=sculpture();
  // The tail becomes laterally compressed and taller at the paddle.
  sweep(110,12,(u,v)=>{
    const a=TAU*v,r=.017+.009*sin(PI*u)-.006*u;
    const fin=sCurve((u-.785)*8),tip=sqrt(sat((1-u)*13));
    const x=r*sin(a)*(1-.63*fin)*tip;
    const y=(r+.024*fin)*cos(a)*tip;
    point([x,y,.637-1.27*u],coat(u,.5-.49*cos(a)),0,u,.9+.1*cos(a),.38);
  });
  egg([0,0,.641],[.022,.018,.033],(u,v)=>chip(cos(TAU*v)<-.10?7:0),0,0,12,18);
  for(const side of [-1,1]){
    eye(egg,side,.018,.006,.649,.0046,7);
    egg([side*.006,.009,.667],[.0014,.0014,.0022],()=>chip(0),0,0,4,6);
  }
  return finish();
}

// Integrate unit tangent vectors down the krait. Unlike a simple sideways
// offset, the resulting swimming wave cannot stretch its black rings apart.
function snakeMotion(base,out,t){
  const {pos}=base;
  let x=0,y=0,z=.637,dx=0,dy=0,dz=1;
  for(let i=0;i<=110;i++){
    const u=i/110;
    const a=.88*sin(4.37*t-u*TAU*1.58)*sCurve(u*4.2);
    dx=sin(a);dy=.081*sin(2*t-9*u)*sCurve(u*4);dz=sqrt(1-dx*dx-dy*dy);
    x+=dx*(1.27/110);y+=dy*(1.27/110);
    if(i)z-=dz*(1.27/110);
    for(let j=0;j<12;j++){
      const k=3*(12*i+j);
      out[k]=x+pos[k]*dz;out[k+1]=y+pos[k+1];out[k+2]=z+pos[k]*dx;
    }
  }
  // Centre the front and back limits of the swimmer on its tracking pivot.
  for(let i=0;i<out.length;i+=3)out[i+2]-=z*.5+.3185;
}

function pose(type,base,out,t){
  if(type===5){out.set(base.pos);snakeMotion(base,out,t);return;}
  const {pos,links}=base;
  const length=type===1?1:shapes[type][0];
  const freq=[7.4,2.7,3.0,4,4.35][type];
  const beat=freq*t+(type===4?1.55*sin(t*1.33):.34*sin(t*1.42));
  for(let i=0,k=0;i<out.length;i+=3,k+=2){
    let x=pos[i],y=pos[i+1],z=pos[i+2];
    const group=links[k],f=links[k+1];
    if(type===1){
      if(group===1)y+=.052*f*f*sin(beat+15.4*z)+.011*f*cos(beat*.6);
      if(group===2){
        x+=.083*f*f*sin(beat*.59-4.7*f);
        y+=.026*f*f*cos(beat*.62-3.7*f);
      }
    } else {
      const local=z/length,bend=sat((.33-local)*1.26);
      const a=beat+4.18*local;
      x+=length*(type===3?.034:.097)*bend*bend*sin(a);
      if(group===1)x+=length*.006*f*sin(a*1.31);
      if(group===2){
        const s=Math.sign(x);
        const wave=sin(beat*.85-.61*f+s*.19);
        x+=s*length*f*(type===3?.071:.043)*wave;
        z+=length*f*.031*wave;
        y+=length*f*.022*cos(beat*.85-.61*f);
      }
      if(group===3){
        x+=length*f*(type===0?.082:.009)*sin(beat*.53-f*4.25);
        y+=length*f*.024*cos(beat*.52-f*3.36);
      }
    }
    out[i]=x;out[i+1]=y;out[i+2]=z;
  }
}

// School positions are in world space, never relative to the camera.
// [centre x,y,z, radial x,z, phase, scale]. The first entries remain
// present in the light setting, including neighbours for paired species.
const sites=[
  [
    [-50.27,-9.47,56.62,.82,.49,.11,1],[-50.66,-9.67,56.95,.79,.46,-.29,.89],
    [-42.29,-11.11,52.31,1.15,.62,1.46,.88],[-42.46,-11.27,51.96,1.2,.63,1.12,.97],
    [-54,-12.13,41.35,1.35,.83,4.25,1],[-53.6,-11.92,41.56,1.30,.78,3.87,.86],
    [-58.8,-12.4,57.89,.92,.69,3.75,.93],[-59.02,-12.35,57.54,.97,.64,3.31,.95],
    [-38.6,-10.8,43.38,.92,.62,2.2,1],[-38.2,-10.6,43.11,.93,.63,1.92,.90],
    [-26.25,-12.5,31.41,1.25,.71,.51,.93],[-26.61,-12.2,31.69,1.25,.71,.38,.94]
  ],
  [[-46.33,0,41.2,1.12,2.82,.33,1],[-48.94,0,55.3,1.12,2.4,1.43,.84],
   [-50.2,0,30,.91,1.86,3.14,.89],[-82.51,0,56,1.9,2.15,.12,.72]],
  [[-47.34,-13.19,48.27,2.68,1.94,-.54,1],[-45.86,-11.23,35.34,3.58,2.47,1.86,.81],
   [-65.4,-9.49,38.17,3.7,2.82,2.12,.92],[-28.87,-13.5,16.8,2.94,2.45,4.33,.72]],
  [[30.95,-28.91,-21.78,.58,.32,.5,1],[38.3,-30.76,-19.83,.46,.47,2.81,.84],
   [20.10,-27.26,-25.26,.54,.51,1.72,.94],[48.76,-29.71,-17.31,.47,.34,.91,.9],
   [25.24,-32.03,-42.99,.49,.44,2.24,.89],[11.16,-30.54,-36.71,.53,.42,5.22,.87]],
  [
    [27.6,-21.91,-8.71,4.56,2.31,.17,1],[25.3,-22.45,-9.47,4.65,2.46,-.28,.88],
    [28.75,-20.99,-10.35,4.63,2.26,.33,.94],[56.62,-25.19,-10.5,6.7,4.85,3.74,.92],
    [57.2,-25.7,-9.68,6.9,4.74,3.44,.81],[14.2,-22.65,-17.47,5.21,3.28,2.98,.92],
    [12.83,-23,-18.04,5.16,3.02,2.55,.82],[9.73,-22.67,-17.89,5.49,3.45,1.94,.90]
  ],
  [[32.24,-25.3,-10.8,2.84,1.72,.28,1],[50.6,-26.63,-11.35,3.56,2.18,4.48,.81]]
];

function resident(B,scene,env,spec,type){
  const path=sites[type],model=type===1?ray():type===5?krait():fish(type);
  const atlas=chart(type);
  const streams=model.pos.slice(),normals=new Float32Array(streams.length);
  const mesh=new B.Mesh(spec.name+' · shallows',scene);
  mesh.setVerticesData('position',streams,true);
  mesh.setVerticesData('normal',normals,true);
  mesh.setVerticesData('uv',model.uv);
  mesh.setVerticesData('dermis',model.skin,false,2);
  mesh.setIndices(model.idx);
  mesh.isPickable=false;
  mesh.alwaysSelectAsActiveMesh=true;
  mesh.doNotSyncBoundingInfo=true;
  const matrices=new Float32Array(16*path.length);
  mesh.thinInstanceSetBuffer('matrix',matrices,16,false);
  mesh.metadata={wildlife:true,id:spec.id,canvas:atlas,skin:model.skin,matrices,count:path.length};
  if(!scene.metadata?.software && !(scene.getEngine() instanceof B.NullEngine))
    mesh.material=tissueMaterial(B,scene,spec.id,atlas);
  spec.meshes.push(mesh);
  const matrix=new B.Matrix(),rotation=B.Quaternion.Identity(),size=new B.Vector3();
  const targets=path.map(()=>new B.Vector3());
  const speed=[.51,.22,.253,.328,.327,.235][type];
  const excursion=[.15,.175,.39,.19,.49,.31][type];
  const heightRate=[1.36,.78,.49,.81,.57,.89][type];
  let active=path.length,stamp=-Infinity;

  function quality(lite) {
    active=lite ? Math.ceil(path.length*.59) : path.length;
    spec.points=targets.slice(0,active);
    mesh.thinInstanceCount=mesh.metadata.count=active;
  }

  function update(t,eye,lite,reactions){
    let nearest=Infinity;
    for(let i=0;i<active;i++){
      const [cx,cy,cz,rx,rz,phase,scale]=path[i];
      // A trevally accelerates for short runs and coasts between them.
      const pulse=type===4?.17*sin(1.33*t):0;
      const rate=speed+(type===4?.2261*cos(1.33*t):0);
      const a=speed*t+phase+pulse,w=heightRate*t+phase*1.6;
      const pos=targets[i];
      pos.set(cx+rx*sin(a),cy+excursion*sin(w),cz+rz*cos(a));
      const vx=rx*rate*cos(a),vz=-rz*rate*sin(a);
      let vy=heightRate*excursion*cos(w);
      let yaw=atan2(vx,vz),roll=.105*cos(1.7*a+phase);
      if(type===1) {
        const bed=env.heightAt(pos.x,pos.z);
        pos.y=bed+.87+.16*sin(w)+.18*cos(a);
        vy*=.31;
        roll*=.47;
      } else if(type===3) {
        // Position holding and swivelling near the corroded shell plates.
        yaw=1.24+phase*.65+.59*sin(a);
        vy*=.4;
      } else if(type===5) {
        // Staggered breathing arcs: the second snake stays near the
        // hull while the first ascends and returns to its hunting depth.
        const cycle=.038*t+3.12*i-.76;
        const u=.5-.5*cos(cycle),travel=-1.28-cy;
        pos.y+=travel*u**6;
        vy+=travel*6*u**5*.019*sin(cycle);
      }
      const pitch=-atan2(vy,hypot(vx,vz)+.025);
      B.Quaternion.RotationYawPitchRollToRef(yaw,pitch,roll,rotation);
      if(reactions?.enabled)reactions.adjust(spec,pos,rotation,i);
      if(i===0){
        spec.object.position.copyFrom(pos);
        spec.object.rotationQuaternion.copyFrom(rotation);
      }
      size.setAll(scale);
      B.Matrix.ComposeToRef(size,rotation,pos,matrix);
      matrix.copyToArray(matrices,16*i);
      nearest=min(nearest,eye?B.Vector3.Distance(eye,pos):0);
    }
    const on=nearest<(lite?44:63);
    mesh.setEnabled(on);
    if(!on)return;
    mesh.thinInstanceBufferUpdated('matrix');
    const delay=nearest>24?.11:nearest>10?.061:lite?.036:.016;
    if(t>=stamp&&t-stamp<delay)return;
    stamp=t;
    pose(type,model,streams,t);
    B.VertexData.ComputeNormals(streams,model.idx,normals,{useRightHandedSystem:true});
    mesh.updateVerticesData('position',streams,false,false);
    mesh.updateVerticesData('normal',normals,false,false);
  }
  return {quality,update};
}

export function buildShallowWildlife(B,scene,terrain){
  const specimens=rows.map(([id,name,scientific,region,radius,closeUp,habitatHint,description,icon])=>{
    const object=new B.TransformNode(name,scene);
    object.rotationQuaternion=B.Quaternion.Identity();
    return {id,name,scientific,region,radius,closeUp,habitatHint,description,icon,object,meshes:[],points:[]};
  });
  const pods=specimens.map((spec,index)=>resident(B,scene,terrain,spec,index));
  let lite=false,clock=0,cam=null;
  function update(t,dt,camera,reactions){
    clock=t;cam=camera;
    for(const pod of pods)pod.update(t,camera?.position,lite,reactions);
  }
  function setQuality(mode){
    lite=mode==='lite';
    for(const pod of pods)pod.quality(lite);
    update(clock,0,cam);
  }
  setQuality('high');
  return {specimens,update,setQuality,ready:Promise.resolve()};
}

