/**
 * Pelagic · Shade dwellers
 * Six original articulated models of animals that use shelter in three
 * different ways. All local coordinates are metres, with +Z at the nose.
 * One UV chart, posed vertex stream and instanced draw per species are
 * shared by both renderers; no per-animal materials or external assets.
 */
import {bindWater, waterGLSL} from './water.js';

const {sin,cos,atan2,PI,abs,max,min,sqrt,hypot,sign,pow}=Math, TAU=2*PI;
const clamp=n=>max(0,min(1,n));
const mix=(a,b,u)=>a+(b-a)*u;
const lerp=(a,b,u)=>a.map((v,i)=>mix(v,b[i],u));
const add=(a,b,u=1)=>a.map((v,i)=>v+b[i]*u);
const unit=a=>{const k=1/(hypot(...a)||1);return a.map(v=>v*k);};
const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a];
const sides=[-1,1];
const records=[
  {
    id:'longfin-batfish',name:'Longfin batfish',scientific:'Platax teira',
    region:'hold',radius:.31,closeUp:[1.15,.11,0],
    habitatHint:'Look through the hatch for tall silver fins.',
    description:'Watch the dark band that crosses the eye. The high dorsal fin and its partner below the belly give a young batfish its striking height.',
    icon:'M6 23Q10 17 17 14L24 4Q28 0 35 2Q29 9 38 16L43 20L54 15L53 27L42 24L36 27Q30 32 34 40Q28 40 21 32L18 38L16 29Q10 28 6 23ZM14 20a1.6 1.6 0 1 0 3.2 0a1.6 1.6 0 1 0-3.2 0'
  },{
    id:'crescent-bigeye',name:'Crescent-tail bigeye',scientific:'Priacanthus hamrur',
    region:'hold',radius:.22,closeUp:[.68,.07,0],
    habitatHint:'Sweep your light over the red school farther inside the hold.',
    description:'Look for the golden rims around those enormous eyes. A crescent-shaped notch cuts into the tail between its two long tips.',
    icon:'M3 19Q10 12 20 12L22 8L24 10L26 8L28 10L30 9L40 14L39 17L46 19L57 12Q51 21 57 30L46 23L40 25L39 30L29 33L25 30L18 35L16 30Q8 29 3 19ZM9 19a4 4 0 1 0 8 0a4 4 0 1 0-8 0'
  },{
    id:'weedy-seadragon',name:'Weedy seadragon',scientific:'Phyllopteryx taeniolatus',
    region:'kelp',radius:.235,closeUp:[.68,.045,0],
    habitatHint:'Look for a thin snout among the first kelp blades.',
    description:'The leafy lobes are camouflage, not paddles. A small rippling fin on the back drives this fish past the kelp.',
    icon:'M2 18L10 11L8 5L14 9Q20 7 21 18L24 20L24 12L28 15L27 21L33 21L35 15L38 11L38 18L35 22L40 23Q48 20 52 16L50 12L54 9L54 15L59 11Q55 20 44 23L47 29L41 24Q36 27 32 28L28 36L24 37L29 28L22 27Q15 24 17 16Q15 9 11 15L5 20Z'
  },{
    id:'short-tail-stingray',name:'Short-tail stingray',scientific:'Bathytoshia brevicaudata',
    region:'kelp',radius:1.07,closeUp:[2.68,1.27,0],
    habitatHint:'Look below the seadragons, toward the open kelp aisle.',
    description:'A wave of muscle runs along the edge of the disc. Follow the pale spots beside the head to distinguish this ray from an oceanic manta.',
    icon:'M3 21Q12 5 20 3C27 2 34 11 36 19L46 21Q53 23 58 19Q54 25 46 23L36 22Q30 36 21 39Q12 37 3 21ZM12 16a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0-3 0M12 25a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0-3 0'
  },{
    id:'chambered-nautilus',name:'Chambered nautilus',scientific:'Nautilus pompilius',
    region:'caverns',radius:.18,closeUp:[.63,.045,0],
    habitatHint:'Search the near side of the cavern mouth for a striped spiral.',
    description:'Only the outermost chamber holds the animal. Inside the coiled shell, gas and liquid in earlier chambers help it keep its balance in the water.',
    icon:'M25 30Q19 28 15 34L6 36L14 31L18 27Q10 29 3 27L14 26L17 24L7 21L14 21L20 22Q15 16 10 15L18 15L24 19C25-1 52-2 55 17C58 35 39 42 25 30ZM29 19Q35 5 46 14Q54 23 42 28Q33 29 33 21Q34 15 41 18Q36 17 36 23Q41 29 46 22Q49 12 37 13Z'
  },{
    id:'whitetip-reef-shark',name:'Whitetip reef shark',scientific:'Triaenodon obesus',
    region:'caverns',radius:.93,closeUp:[2.38,.34,0],
    habitatHint:'Follow the floor into the long passage under the arch.',
    description:'Look for the white tips on the first dorsal fin and upper tail. This shark can pump water over its gills while resting in a cave.',
    icon:'M1 21Q4 16 21 16Q26 10 31 9L30 16L38 18L43 14L42 19L49 20Q53 13 59 11L53 22L56 29L49 23L44 24L43 26L40 24L36 24L35 27L31 25L21 26L25 34L14 26Q4 25 1 21Z'
  }
];

// The lower atlas strip is a palette for structures with non-planar UVs.
const palette=[
  [13,17,27],[253,245,220],[249,191,69],[115,64,43],
  [228,95,51],[231,158,86],[255,221,166],[112,44,30],
  [161,169,152],[73,85,90],[225,234,221],[108,104,73],
  [179,132,37],[130,45,34],[174,105,95],[49,62,77]
];
const ink=i=>[(i+.5)/16,.9375];
const flank=(u,v)=>[.008+.984*clamp(u),.012+.594*clamp(v)];
const fin=(u,v)=>[.008+.984*clamp(u),.642+.214*clamp(v)];

function pigment(type) {
  const data=new Uint8ClampedArray(256*256*4);
  let seed=3017+type;
  for(let y=0,k=0;y<256;y++)for(let x=0;x<256;x++,k+=4) {
    const u=x/255,v=y/158;
    const grit=((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296-.5)*21;
    let r,g,b,light=grit;
    if(y>=224) {
      [r,g,b]=palette[x>>4];light*=.33;
    } else if(y>=160) {
      const h=(y-160)/64;
      const vein=cos(u*143+2*h)+.37*cos(u*315-3*h);
      light+=13*vein;
      if(type===0) {
        const edge=clamp((h-.69)*8),ray=clamp((u-.26)*11);
        r=42+157*ray+30*h;g=39+137*ray+22*h;b=34+106*ray;
        light-=edge*136*ray;
      } else if(type===1) {
        r=222+28*h;g=53+78*h;b=48+64*h;
      } else if(type===2) {
        r=172+47*h;g=82+72*h;b=39+17*h;
        light+=12*cos(u*41+sin(h*7));
      } else if(type===3) {
        r=221;g=227;b=222;light*=.35;
      } else if(type===4) {
        const spots=clamp((sin(u*48+3*h)*cos(h*23+2*u)-.48)*4);
        r=154+77*spots;g=76+100*spots;b=52+65*spots;
      } else {
        const tip=clamp((h-.71)*24);
        r=119+123*tip;g=128+117*tip;b=135+106*tip;
        light*=.4;
      }
    } else if(type<2) {
      // Staggered fine scale crescents with a continuous reflective lateral line.
      const row=(y>>3)&1;
      const grain=cos(.82*x+PI*row+.95*cos(y*.78));
      light+=6*grain+5*cos(.78*y)+14*pow(clamp(cos(53*(v-.42+.086*sin(3*u)))),12);
      if(type===0){
        const w=u+.041*(v-.5)+.018*sin(5.2*v);
        const mask=max(clamp(38*(.071-abs(w-.16))),clamp(43*(.096-abs(w-.406))),
          clamp(36*(.059-hypot((u-.564)*.86,(v-.746)*.65))));
        r=206+34*v-175*mask;g=216+24*v-178*mask;b=215+6*v-165*mask;
        light-=26*(1-v);
      }else{
        const edge=clamp((v-.44)*2.1);
        const bars=pow(clamp(cos(30*u+2*v)),2)*(1-edge);
        r=206+45*v-34*bars;g=47+120*edge-19*bars;b=45+94*edge-13*bars;
        light+=17*pow(max(0,cos(29*v+2*sin(3*u))),15);
      }
    } else if(type===2) {
      // Yellow beadwork and short lilac bars across the neck.
      const cells=cos(173*u+1.2*sin(14*v))*cos(27*v+1.75*sin(31*u));
      const fleck=clamp(5.7*(cells-.51));
      const stripe=clamp(5*(sin(128*u+v*3)-.47))*clamp(40*(.48-u))*clamp(48*(u-.16));
      r=178+47*v+41*fleck-105*stripe;g=73+50*v+131*fleck+16*stripe;b=42+22*v+72*fleck+97*stripe;
    } else if(type===3) {
      // Paired shoulder spots and a fine dapple over a pearl-grey disc.
      const s=abs(u-.5),q=sin(18*u+14*v)+cos(27*v-22*u)+cos(63*u+2*sin(51*v));
      const row=clamp(9*(.1-v)+1)*clamp(7*(v-.09))+
        clamp(12*(.56-v))*clamp(11*(v-.12));
      const bead=clamp(130*(.011-abs(s-(.052+.23*v+.013*sin(44*v)))))*
        clamp((cos(135*v+6*s)-.12)*6)*clamp(row);
      r=77+25*v+117*bead;g=83+28*v+114*bead;b=88+25*v+105*bead;
      light+=q*6.5;
    } else if(type===4) {
      // Pigment bands follow the expanding shell aperture, not a flat decal.
      const stripe=cos(176*u+4.3*v+.48*sin(24*v+34*u)+.98*cos(72*u));
      const band=clamp((stripe+.38+sin(u*53)*.15)*6)*clamp(5.8*(.87-v+.11*cos(35*u)));
      r=249-68*band;g=236-160*band;b=201-159*band;
      light+=4*cos(444*u+v*17);
    } else {
      const pale=clamp(12*(v-.596-.028*sin(u*7)));
      const freckles=pow(max(0,cos(77*u+sin(40*v))*cos(43*v+sin(33*u))),9);
      r=121+105*pale;g=132+94*pale;b=139+75*pale;
      light-=47*freckles;
    }
    data[k]=r+light;data[k+1]=g+light;data[k+2]=b+light;data[k+3]=255;
  }
  return {data,width:256,height:256};
}

// Parametric rings for bodies, independent rays for fins and parallel-
// transported section frames for curved necks, tentacles and the stingray tail.
function workshop() {
  const pos=[],uv=[],skin=[],joints=[],idx=[];
  function point(p,st,group=0,w=0,rough=.43) {
    pos.push(...p);
    uv.push(...(typeof st==='number'?ink(st):st));
    skin.push(.94,rough);
    joints.push(group,w);
  }
  function grid(n,m,wrap,fn,invert=false) {
    const start=pos.length/3, width=m+(wrap?0:1);
    for(let i=0;i<=n;i++)for(let j=0;j<width;j++){
      fn(i/n,j/m,i,j);
      if(!i||j===m)continue;
      const a=start+(i-1)*width+j,b=a+(j===width-1?1-width:1);
      if(invert)idx.push(a,a+width,b,b,a+width,b+width);
      else idx.push(a,b,a+width,b,b+width,a+width);
    }
  }
  function oval(c,r,chart,n=6,m=10,rough=.38) {
    grid(n,m,true,(u,v)=>{
      const a=TAU*v,d=sin(PI*u);
      const p=add(c,[r[0]*d*sin(a),r[1]*d*cos(a),r[2]*cos(PI*u)]);
      point(p,typeof chart==='function'?chart(u,v,p):chart,0,0,rough);
    });
  }
  function cord(path,radius,chart,n=10,m=5,group=0) {
    let center,dir=[0,1,0],side,size;
    grid(n,m,true,(u,v,i,j)=>{
      if(!j) {
        center=path(u);size=radius(u);
        const f=unit(add(path(min(1,u+.002)),path(max(0,u-.002)),-1));
        side=cross(f,dir);
        if(hypot(...side)<.0001)side=cross(f,[1,0,0]);
        side=unit(side);dir=unit(cross(side,f));
      }
      const c=cos(v*TAU),s=sin(v*TAU);
      const p=add(add(center,dir,size*c),side,size*s);
      point(p,typeof chart==='function'?chart(u,v,p):chart,group,u);
    });
  }
  function eye(x,y,z,r,tone=2,aspect=1) {
    for(const s of sides) {
      oval([x*s,y,z],[r*.62,r,r*aspect],0,6,10,.3);
      oval([(x+.22*r)*s,y,z],[r*.48,r*.88,r*.88*aspect],tone,6,10,.23);
      oval([(x+.43*r)*s,y+.015*r,z+.059*r],[r*.45,r*.64,r*.64*aspect],0,6,10,.12);
      oval([(x+.82*r)*s,y+.23*r,z+.24*r],[r*.11,r*.125,r*.125],1,4,6,.08);
    }
  }
  // Smooth through hand-set transverse stations; each ring can have a
  // different width, height and centre line. All features share this curve.
  function body(stations,n=32,m=16) {
    const section=u=>{
      const q=clamp(u)*(stations.length-1),i=q|0,t=q-i;
      return stations[i].map((b,j)=>{
        const a=stations[max(0,i-1)][j],c=stations[min(stations.length-1,i+1)][j];
        const d=stations[min(stations.length-1,i+2)][j];
        return b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*b-a-3*c+d)));
      });
    };
    let ring;
    grid(n,m,true,(u,v,i,j)=>{
      if(!j)ring=section(u);
      const [z,y,w,h]=ring,c=cos(TAU*v);
      point([w*sin(TAU*v),y+h*c,z],flank(u,.5-.49*c));
    });
    return section;
  }
  const finish=()=>({
    pos:Float32Array.from(pos),uv:Float32Array.from(uv),skin:Float32Array.from(skin),
    joints:Float32Array.from(joints),idx:Uint16Array.from(idx)
  });
  return {point,grid,oval,cord,eye,body,finish};
}

function holdFish(bat) {
  const {body,grid,point,eye,cord,finish}=workshop();
  const profile=body(bat?[
    [.21,-.027,.002,.006],[.182,.009,.024,.078],[.141,.029,.039,.119],
    [.089,.030,.045,.154],[.034,.017,.046,.160],[-.018,.006,.040,.133],
    [-.064,.001,.029,.091],[-.103,.002,.019,.047],[-.126,.002,.011,.027],
    [-.135,.002,.003,.019]
  ]:[
    [.184,.018,.002,.004],[.158,.012,.026,.034],[.127,.008,.034,.055],
    [.086,.002,.040,.065],[.046,.003,.042,.070],[.007,.004,.039,.063],
    [-.035,.006,.032,.053],[-.075,.004,.019,.035],[-.111,.002,.011,.017],
    [-.121,.002,.003,.010]
  ]);
  if(bat)eye(.025,-.001,.17,.016,2);
  else eye(.032,.023,.129,.024,5,1.04);
  for(const s of sides) {
    // Separate dorsals and anal fins; pronounced recurved tips on the batfish.
    grid(28,5,false,(u,v,i)=>{
      const t=mix(s>0?.216:bat?.348:.485,.919,u),[z,y,,h]=profile(t);
      const arch=pow(max(0,sin(PI*u)),bat?.66:.49);
      const height=bat?(.077+.112*(1-u))*arch:(.026+.018*u)*arch;
      const edge=height*(1-(i%2)*.064);
      point([.002*v*sin(u*7),y+s*(.91*h+edge*v),z-v*(bat?.106:.044)*arch],
        fin(u,v),1,v);
    },s<0);
    grid(8,5,false,(u,v)=>{
      const chord=sin(u*PI)*.46+.54;
      const w=bat?.041:.037;
      point([s*w*(.82+.87*v*chord),-.018+.026*(u-.5)-(.041-.029*u)*v,
        (bat?.098:.075)-v*chord*(bat?.113:.071)],bat?2:fin(u,v),2,v);
    });
    if(bat)grid(5,4,false,(u,v)=>{
      point([s*(.013+.02*v),-.081-.115*v,.109-.027*u*(1-v)-.061*v],15,1,v);
    });
    cord(u=>[s*(bat?.025:.021)*u,(bat?-.027:.016)-.023*u,(bat?.210:.184)-.039*u],
      u=>.0021*(1-.4*u),bat?0:7,6,4);
    cord(u=>{
      const [z,y,w,h]=profile((bat?.294:.3)+.053*sin(PI*u));
      return [s*w*(.97*sin(.51+u*2.13)+.04),y+.91*h*cos(.51+u*2.13),z];
    },()=>bat?.0018:.0013,bat?9:7,13,4);
  }
  grid(24,6,false,(u,v)=>{
    const a=2*u-1;
    const span=bat?.101-.018*a*a:.047+.048*pow(abs(a),2.38);
    point([0,.002+a*(bat?.021+.045*v:.013+.059*v),(bat?-.117:-.108)-v*span],
      fin(.36+u*.61,v),1,v);
  });
  return finish();
}

function seadragon() {
  const {body,grid,point,eye,cord,oval,finish}=workshop();
  // The lower jaw, rising nape, plated belly and serpentine tail share a
  // single, asymmetric S-profile rather than the fusiform reef-fish hull.
  const profile=body([
    [.219,.022,.005,.006],[.192,.039,.005,.006],[.167,.056,.007,.008],
    [.151,.065,.015,.015],[.132,.070,.017,.018],[.113,.057,.013,.021],
    [.101,.026,.011,.026],[.086,.002,.012,.022],[.059,-.012,.017,.024],
    [.025,-.016,.021,.031],[-.015,-.013,.019,.032],[-.055,-.007,.014,.021],
    [-.081,-.001,.011,.014],[-.111,.013,.008,.011],[-.138,.025,.005,.007],
    [-.169,.031,.004,.005],[-.201,.044,.002,.003],[-.222,.067,.0006,.001]
  ],68,14);
  oval([0,.021,.220],[.007,.007,.004],7);
  eye(.011,.071,.148,.007,2);
  // Swaying kelp-like lobes on the brow, back, stomach and tail. The fold
  // along each midrib prevents a paper-thin silhouette when viewed head on.
  const leaves=[
    [.208,1,.049,.021,.011],[.244,1,.038,-.019,.013],[.389,1,.046,.017,.014],
    [.516,1,.050,-.034,.013],[.598,-1,.042,.031,.018],[.46,-1,.036,-.025,.014],
    [.739,1,.052,.031,.013],[.779,-1,.041,-.004,.012],[.899,1,.036,-.019,.012],
    [.953,-1,.028,.018,.009]
  ];
  for(const [t,s,len,lateral,width] of leaves) {
    const [z,y,,r]=profile(t);
    const path=u=>[lateral*u,y+s*(r*.69+len*u),z-len*(u*.66+.09*sin(6.1*u))];
    grid(11,4,false,(u,v)=>{
      const p=path(u),w=width*(.05+pow(max(0,sin(PI*u)),.84)*(.18+1.3*u));
      p[2]+=w*(2*v-1);p[0]+=w*(.43*sin(PI*v)+.36*(v-.5));
      point(p,fin(.09+.82*v,.95*u),1,u);
    });
  }
  grid(20,4,false,(u,v)=>{
    const [z,y,,h]=profile(.579+.148*u);
    point([0,y+.84*h+.024*v*sin(PI*u),z-.019*v],fin(u,.8*v),2,v);
  });
  for(const s of sides) {
    cord(u=>[s*(.018*u+.012),.066+.008*u,.127-.038*u],u=>.004*(1-.94*u),12,6,5);
    grid(9,4,false,(u,v)=>{
      point([s*(.009+.015*v*sin(PI*u)),.041+.015*(u-.5),.114-.027*v],6,2,v);
    });
  }
  return finish();
}

function stingray() {
  const {point,grid,cord,oval,finish}=workshop();
  for(const s of sides)grid(36,32,false,(u,v)=>{
    const w=2*v-1,z=.710-1.133*u;
    const radius=.754*pow(max(0,sin(PI*u)),.78)*(1-.23*abs(cos(PI*u))+.15*u);
    const x=w*radius;
    const edge=pow(max(0,1-w*w),.56)*sqrt(max(0,sin(PI*u)));
    const crown=.093*Math.exp(-x*x*17-(z-.17)**2*3.2);
    const h=(.026+(s>0?crown:.044))*edge;
    const tip=.033*w*w*sin(5*u)-.019*u;
    point([x,s*h+tip,z],s>0?flank(.5+x*.6,u):fin(u,v));
  },s<0);
  for(const s of sides) {
    oval([s*.101,.083,.329],[.057,.058,.078],9,8,10);
    oval([s*.108,.116,.335],[.035,.031,.044],11);
    oval([s*.109,.134,.341],[.028,.015,.029],0,6,10,.13);
    oval([s*.127,.134,.347],[.005,.006,.005],1,4,6);
    oval([s*.113,.104,.239],[.041,.014,.060],9);
    oval([s*.113,.110,.246],[.029,.012,.047],0);
    for(let j=0;j<5;j++)cord(u=>[s*(.074+.113*u),-.066+.016*u,.319-.052*j+.011*sin(PI*u)],
      u=>.0037*sin(u*PI),9,7,4);
    grid(8,4,false,(u,v)=>{point([s*(.023+.17*u),-.031,-.362-.083*v*sin(PI*u)],9);});
  }
  cord(u=>[0,-.016-.019*sin(u*4),-.29-.764*u],
    u=>.073*(1-u)**2+.0046,(u,v)=>flank(.52+.02*sin(TAU*v),.71+u*.245),27,10,1);
  cord(u=>[0,.026+.033*u,-.508-.24*u],u=>.009*(1-.93*u),8,8,5,2);
  return finish();
}

function nautilus() {
  const {point,grid,cord,oval,eye,finish}=workshop();
  // An involute whorl, expanding with each turn. Its bands curve inward
  // toward the umbilicus. Soft tissues project from the last chamber.
  grid(104,26,true,(u,v)=>{
    const a=(1-u)*TAU*2-.33, r=.072*Math.exp(2.16*(u-1));
    const c=cos(TAU*v),w=r*(1+.882*c);
    point([.84*r*sin(TAU*v),.024-w*cos(a),-.038-w*sin(a)],
      flank(u,.5-.486*c),0,0,.32);
  });
  const mantle=(u,v)=>fin(u,.075+.8*(.5+.5*cos(v*TAU)));
  oval([0,-.036,.029],[.054,.057,.062],mantle,11,18);
  oval([0,.004,.052],[.053,.027,.054],mantle,10,16);
  eye(.044,-.025,.057,.015,6);
  for(const s of sides){
    cord(u=>[s*(.052-.009*u),-.015+.017*sin(PI*u),.045+.046*u],
      u=>.004+.004*sin(PI*u),6,10,6);
    cord(u=>[s*.035,-.056-.046*u,.053+.045*u],
      u=>.013-.008*u,14,6,6);
  }
  // Several tiers of fine, tapered cirri. Differing reach and phase keep
  // the mass alive without moving the shell itself like a jellyfish.
  for(let j=0;j<38;j++){
    const a=j*2.39996,k=j%3,spread=.021+.009*k;
    const len=.059+.039*(.5+.5*cos(j*5.43));
    cord(u=>{
      const ring=spread*(1+.80*u+.14*sin(u*6+j));
      const t=a+.15*sin(6*u+a)+.31*u;
      return [ring*sin(t),-.046+ring*cos(t)-.018*u*u,.059+len*u+.009*sin(u*4)];
    },u=>(.0048+.0007*k)*(1-.92*u),j%4?6:5,9,5,j+1);
  }
  return finish();
}

function reefShark(){
  const {body,grid,point,oval,eye,cord,finish}=workshop();
  body([
    [.84,-.006,.012,.009],[.803,.000,.068,.035],[.736,.007,.087,.052],
    [.64,.008,.096,.074],[.527,.005,.104,.096],[.392,.002,.107,.107],
    [.23,0,.101,.106],[.047,-.002,.094,.10],[-.153,-.005,.073,.081],
    [-.339,-.001,.055,.061],[-.472,.001,.038,.044],[-.594,.009,.028,.032],
    [-.680,.027,.012,.018],[-.714,.065,.001,.001]
  ],52,20);
  eye(.084,.028,.71,.016,8,1.55);
  for(const s of sides){
    oval([s*.051,-.018,.799],[.012,.009,.016],15);
    cord(u=>[s*(.054+.004*sin(PI*u)),-.018-.017*u,.802-.003*u],u=>.006-.004*u,8,4,5);
    cord(u=>[s*.085*u,-.048-.006*sin(PI*u),.736-.121*u*u],
      u=>.004*(1-.79*u),0,13,5);
    for(let j=0;j<5;j++)cord(u=>[s*(.097+.008*sin(PI*u)-.001*j),.04-.094*u,
      .539-.026*j+.012*sin(u*PI)],u=>.0035*sin(PI*u),15,8,4);
    // Curved pectoral, pelvic and smaller anal fins.
    grid(13,9,false,(u,v)=>{
      const fold=pow(v,1.3),chord=.205*(1-.93*v);
      const z=.434-.337*fold-chord*u;
      point([s*(.072+.307*v),-.053-.068*v+.012*sin(u*PI),z],flank(.31+.32*u,.48+.29*v));
    },s<0);
    grid(8,5,false,(u,v)=>{
      point([s*(.029+.095*v),-.049-.038*v,-.151-.122*v-.118*u*(1-.8*v)],8);
    });
  }
  for(const [z,h,length,spread,white] of [
    [.263,.187,.251,.180,true],[-.321,.106,.144,.108,false],[-.361,-.077,.105,.094,false]
  ])grid(13,10,false,(u,v)=>{
    const chord=length*(1-.91*v)*(1-.17*sin(PI*v));
    const y=sign(h)*(z>0?.078:.041)+h*v;
    point([.014*sin(PI*u)*(1-v),y,z-chord*u-spread*(.24*v+.76*v*v)],
      fin(u,v*(white?1:.54)));
  });
  for(const s of sides)grid(15,12,false,(u,v)=>{
    const upper=s>0,span=upper?.325:.132,chord=upper?.183:.126;
    const notch=upper?.024*pow(max(0,1-abs(v-.78)*13),2):0;
    point([0,.008+s*v*(upper?.27:.137),-.54-span*v-u*(chord*(1-.97*v)-notch)],
      fin(u,v*(upper?1:.52)));
  },s<0);
  return finish();
}

function bend(type,t,{pos,joints},out) {
  for(let k=0,j=0;k<pos.length;k+=3,j+=2){
    let x=pos[k],y=pos[k+1],z=pos[k+2];
    const group=joints[j],w=joints[j+1];
    if(type<2) {
      const f=type===0?4.15*t+.24*sin(.53*t):8.16*t+.55*sin(1.69*t);
      const a=clamp((.132-z)*2.98),swing=type===0?.036:.048;
      x+=swing*a*a*sin(f-2.62*a);
      if(group===1)x+=.006*w*sin(f+17*z+5*y);
      if(group===2)x+=sign(x)*w*.014*sin(f*1.3+sign(x));
    } else if(type===2) {
      const d=clamp((.066-z)*3.45);
      x+=d*d*.027*sin(1.87*t-3*d);
      y+=d*.008*cos(1.64*t-2*d);
      if(group===1){
        x+=.009*w*w*sin(2.05*t+34*z-2*w);
        z+=.006*w*cos(1.83*t+19*z+4*w);
      }
      if(group===2)x+=w*.006*sin(24.3*t+227*z);
    } else if(type===3) {
      const a=clamp((abs(x)-.112)*1.55),phase=3.16*t+5.47*z-.67*a;
      y+=a*a*.165*sin(phase);
      x*=1-.073*a*sin(phase)**2;
      const tail=clamp((-.313-z)*1.36);
      x+=.105*tail*tail*sin(1.88*t-3.12*tail);
      y+=.052*tail*sin(1.31*t-2.67*tail);
    } else if(type===4 && group) {
      const a=1.74*t+2.39*group-2.27*w;
      const reach=.011*w*w;
      x+=reach*cos(a);y+=reach*sin(a*1.42);
      z+=.0042*w*sin(3.15*t+group*.79);
    } else if(type===5) {
      const u=clamp((.74-z)*.622),a=3.77*t+.21*sin(.86*t)-4.87*u;
      x+=(.014*u+.217*u*u*u)*sin(a);
      z+=.036*u*u*u*sin(a)**2;
    }
    out[k]=x;out[k+1]=y;out[k+2]=z;
  }
}

const vertexSource=/* glsl */`
precision highp float;
attribute vec3 position, normal;
attribute vec2 dermis, uv;
uniform mat4 viewProjection;
#include<instancesDeclaration>
varying vec3 point, norm;
varying vec2 chart, surface;
void main() {
  #include<instancesVertex>
  vec4 p=finalWorld*vec4(position,1.);
  point=p.xyz;norm=mat3(finalWorld)*normal;chart=uv;surface=dermis;
  gl_Position=viewProjection*p;
}`;
const fragmentSource=/* glsl */`
precision highp float;
varying vec3 point, norm;
varying vec2 chart, surface;
uniform sampler2D pigment;
${waterGLSL}
void main() {
  vec3 n=norm*inversesqrt(max(dot(norm,norm),1.e-12));
  if(dot(n,wEye-point)<0.)n=-n;
  vec3 c=texture2D(pigment,chart).rgb;
  gl_FragColor=vec4(waterShade(c,n,point,surface.y,surface.x),1.);
}`;
function tissue(B,scene,id,atlas) {
  const mat=new B.ShaderMaterial(id+' / reef tissue',scene,{vertexSource,fragmentSource},{
    attributes:['position','normal','uv','dermis'],uniforms:['world','viewProjection'],samplers:['pigment']
  });
  const texture=B.RawTexture.CreateRGBATexture(new Uint8Array(atlas.data.buffer),atlas.width,atlas.height,
    scene,true,false,B.Texture.TRILINEAR_SAMPLINGMODE);
  texture.wrapU=texture.wrapV=B.Texture.CLAMP_ADDRESSMODE;
  texture.anisotropicFilteringLevel=4;
  mat.backFaceCulling=false;mat.setTexture('pigment',texture);
  return bindWater(B,scene,mat);
}

// Station coordinates: forward and lateral from each camera, then world
// height and size. A second population inhabits the far end of each passage.
const beds=[
  [[4.6,.02,-32.99,1],[5.6,1.1,-32.15,.79],[6.75,-.92,-33.4,.88],
   [11.1,.17,-31.58,.91],[15.8,-1.17,-33.07,.99],[17.3,.6,-32.25,.88],
   [5.8,-1.63,-31.87,.75],[8.5,1.48,-31.98,.82],[-4.5,-1.28,-31.96,.74]],
  Array.from({length:19},(_,i)=>{
    if(!i)return [7.55,-1.28,-32.35,1];
    const cluster=i%3;
    const [u,v,h]=[[.1,-.43,.27],[.24,.4,-.15],[-.59,.29,.49],[-.54,-.35,-.57],
      [1.07,-.32,-.09],[1,.28,.62]][Math.floor((i-1)/3)];
    return [[9.19,13.57,-6.28][cluster]+u,[-1.31,1.25,.36][cluster]+v,
      [-32.24,-32.47,-32.62][cluster]+h,.70+.23*cos(.5*i)**2];
  }),
  [[3.51,-.96,-21.53,1],[6.12,2.19,-23.03,.91],[10.1,-2.72,-22.81,.93],
   [18.7,3.14,-25.8,.94],[25.6,-3.9,-27.45,.83],[36.1,3.2,-24.22,.86],
   [47.5,-2.9,-29.7,.98],[52.9,3.8,-28.27,.97]],
  [[14.77,0,-28.17,1],[39.45,0,-31.25,.86]],
  [[4.33,1.24,-51.61,1],[9.91,-2.24,-54.87,.88],[18.7,1.83,-55.13,.91],
   [29.7,-2.61,-54.11,.8],[39.96,1.47,-55.47,.96],[49.15,-1.55,-56.3,.84]],
  [[19.62,.08,-57.9,1],[42.16,0,-58.87,.89]]
];
const lanes={
  hold:[38.77,-28.67,-cos(.34),-sin(.34)],
  kelp:[-226,44,-21/hypot(21,9),-9/hypot(21,9)],
  caverns:[200,-196,2/sqrt(5),-1/sqrt(5)]
};

function inhabit(B,scene,terrain,spec,type) {
  const base=[()=>holdFish(true),()=>holdFish(false),seadragon,stingray,nautilus,reefShark][type]();
  const atlas=pigment(type),p=base.pos.slice(),n=new Float32Array(p.length);
  const stations=beds[type],nodes=stations.map(()=>new B.Vector3());
  const [x0,z0,fx,fz]=lanes[spec.region],bearing=atan2(fx,fz);
  const matrices=new Float32Array(16*stations.length);
  const mesh=new B.Mesh(spec.name+' · shaded water',scene);
  mesh.setVerticesData('position',p,true);mesh.setVerticesData('normal',n,true);
  mesh.setVerticesData('dermis',base.skin,false,2);mesh.setVerticesData('uv',base.uv);
  mesh.setIndices(base.idx);
  mesh.isPickable=false;mesh.alwaysSelectAsActiveMesh=true;mesh.doNotSyncBoundingInfo=true;
  mesh.thinInstanceSetBuffer('matrix',matrices,16,false);
  mesh.metadata={wildlife:true,id:spec.id,matrices,count:stations.length,skin:base.skin,canvas:atlas};
  if(!scene.metadata?.software && !(scene.getEngine() instanceof B.NullEngine))
    mesh.material=tissue(B,scene,spec.id,atlas);
  spec.meshes.push(mesh);
  const size=new B.Vector3(),rot=B.Quaternion.Identity(),matrix=new B.Matrix();
  let active=stations.length,stamp=-Infinity;
  function quality(lite) {
    active=lite?Math.ceil(stations.length*.58):stations.length;
    mesh.thinInstanceCount=mesh.metadata.count=active;
    spec.points=nodes.slice(0,active);
  }
  function update(t,eye,lite,reactions) {
    let nearest=Infinity;
    for(let i=0;i<active;i++){
      const at=nodes[i],seed=i*2.39996;
      let [along,across,y,scale]=stations[i];
      let roll=0,pitch=0,yaw=bearing+PI*.5*(i%2?1:-1);
      if(type===0) {
        const a=.634*t+seed;
        along+=.28*sin(.57*a);
        across+=(i?.43:.21)*sin(a);
        y+=.115*cos(.83*a);
        yaw+=.32*cos(.76*a);roll=.12*sin(.85*a);pitch=.057*cos(a);
      } else if(type===1) {
        // The school shares one turn, but neighbouring fish dart in a
        // ripple. A bounded personal offset keeps their bodies separate.
        const a=.91*t+(i%3)*2.56,dart=pow(.5+.5*cos(a),7);
        along+=.33*sin(.84*a)+.28*dart+.077*cos(seed+1.13*t);
        across+=.265*sin(a)+.067*cos(seed+a*1.68);
        y+=.129*cos(a*1.07)-.107*dart+.053*sin(seed+.63*t);
        yaw=bearing+(i%3===1?1:-1)*PI*.5+.42*sin(.93*a)+.47*dart+.137*cos(seed+a);
        roll=.09*sin(.81*a);pitch=.124*cos(a);
      } else if(type===2) {
        const a=.71*t+seed;
        along+=.21*sin(.52*a);across+=.18*cos(a);
        y+=.099*sin(.89*a);roll=.155*cos(.69*a);
        yaw+=.288*sin(.72*a);pitch=-.034+.09*cos(.83*a);
      } else if(type===4) {
        const a=.65*t+seed,pulse=pow(.5+.5*cos(3.71*a),3);
        along+=.158*sin(.75*a);across+=.193*cos(a)+.033*pulse;
        y+=.122*sin(a)+.024*pulse;
        yaw+=.322*sin(.67*a);pitch=-.039+.092*cos(.71*a);
        roll=.079*cos(.85*a);
      } else {
        // The long axis points along the corridor. Wider turns at the ends
        // keep the ray's disc and the shark's tail clear of the passage walls.
        const ray=type===3;
        const speed=ray?.154:.172,dir=i?-1:1;
        const a=t*speed+seed+.36,rx=ray?5.52:6.86,rz=ray?2.51:2.07;
        along+=rx*sin(a);across+=dir*rz*cos(a);
        y+=(ray?.87:.69)*sin(a*1.49+seed);
        yaw=bearing+atan2(-dir*rz*sin(a),rx*cos(a));
        roll=(ray?.149:.179)*cos(a*.93+seed);pitch=-.105*cos(a*1.49+seed);
      }
      at.set(x0+fx*along+fz*across,y,z0+fz*along-fx*across);
      if(terrain?.heightAt)at.y=max(at.y,terrain.heightAt(at.x,at.z)+spec.radius+.45);
      B.Quaternion.RotationYawPitchRollToRef(yaw,pitch,roll,rot);
      if(reactions?.enabled)reactions.adjust(spec,at,rot,i);
      if(i===0) {
        spec.object.position.copyFrom(at);
        spec.object.rotationQuaternion.copyFrom(rot);
      }
      size.setAll(scale);B.Matrix.ComposeToRef(size,rot,at,matrix);
      matrix.copyToArray(matrices,i*16);
      nearest=min(nearest,eye?B.Vector3.Distance(eye,at):0);
    }
    const near=nearest<(lite?44:65);
    mesh.setEnabled(near);
    if(!near)return;
    mesh.thinInstanceBufferUpdated('matrix');
    const interval=nearest>22?.1:nearest>9?.05:lite?.031:0;
    if(t===stamp || (t>stamp&&t-stamp<interval))return;
    stamp=t;
    bend(type,t,base,p);
    B.VertexData.ComputeNormals(p,base.idx,n,{useRightHandedSystem:true});
    mesh.updateVerticesData('position',p,false,false);
    mesh.updateVerticesData('normal',n,false,false);
  }
  return {quality,update};
}

export function buildShelterWildlife(B,scene,terrain) {
  const specimens=records.map(info=>{
    const object=new B.TransformNode(info.name,scene);
    object.rotationQuaternion=B.Quaternion.Identity();
    return {...info,object,meshes:[],points:[]};
  });
  const residents=specimens.map((spec,i)=>inhabit(B,scene,terrain,spec,i));
  let lite=false,clock=0,view=null;
  function update(t,dt,camera,reactions) {
    clock=t;view=camera;
    for(const group of residents)group.update(t,camera?.position,lite,reactions);
  }
  function setQuality(mode) {
    lite=mode==='lite';
    for(const group of residents)group.quality(lite);
    update(clock,0,view);
  }
  setQuality('high');
  return {specimens,ready:Promise.resolve(),update,setQuality};
}
