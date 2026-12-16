/**
 * Pelagic • open currents
 * Five swims, five body plans. Each atlas, rest mesh and set of posed
 * positions is shared by the surface shader and the software renderer.
 */
import {sculpture, tissueMaterial} from './expansion-wildlife.js';

const {PI, atan2, sin, cos, min, max, hypot, abs, sqrt, floor}=Math, TAU=PI*2;
const clamp=x=>min(1,max(0,x)), mix=(a,b,t)=>a+(b-a)*t;
const smooth=x=>{const t=clamp(x);return t*t*(3-2*t);};
const DOLPHIN=0, SAIL=1, HAMMER=2, MOLA=3, TUNA=4;
const catalog=[
  ['spinner-dolphin','Spinner dolphin','Stenella longirostris',1.17,[3.08,.42,0],
   'Look up in Open Blue. A small pod cuts across the light above the whale shark.',
   'Watch the flukes drive up and down, not side to side. A long dark beak and three bands of colour distinguish this spinner.',
   'M3 23L9 20Q13 13 25 13Q27 8 35 6Q32 10 33 14Q44 17 49 24Q53 21 59 21L54 26L56 32Q48 31 47 27Q35 20 27 23L32 30Q24 30 20 24L10 24L3 25ZM14 19a1.3 1.3 0 1 0 2.6 0a1.3 1.3 0 1 0-2.6 0'],
  ['sailfish','Indo-Pacific sailfish','Istiophorus platypterus',1.48,[3.66,.42,.16],
   'Sweep left of the whale shark at mid-depth. Look for a tall, spotted blue fin.',
   'The long pointed bill and sail are unmistakable. Watch the fin rise and fold against the back as the fish wheels around.',
   'M0 23L15 21L20 19Q18 8 24 5Q35 8 43 20L48 22L57 14L53 23L57 32L48 25L42 25L45 28L37 26L28 26L22 31L24 26L15 24ZM19 22a1 1 0 1 0 2 0a1 1 0 1 0-2 0'],
  ['scalloped-hammerhead','Scalloped hammerhead','Sphyrna lewini',1.64,[4.10,.76,0],
   'Descend just beyond the whale shark. Watch the shadow pass below you.',
   'Follow the scallops along the leading edge of the head. The eyes are set all the way out at the tips, far apart on either side.',
   'M8 7Q13 4 16 7L14 15L21 15L35 8L31 16L47 19L58 14L53 21L58 29L47 23L31 26L35 34L21 27L14 27L16 35Q13 38 8 35L8 29L6 26L7 21L6 16L8 13Z'],
  ['ocean-sunfish','Ocean sunfish','Mola mola',1.33,[3.42,.25,0],
   'Search the west side of Open Blue for a tall, slow-moving silver disc.',
   'This fish steers with a scalloped rudder instead of a conventional tail. The tall fins above and below the body sweep together to move it forward.',
   'M11 21Q14 10 29 10L38 2L38 12Q48 16 45 21Q48 27 38 30L37 40L29 32Q15 32 11 21ZM18 19a2 2 0 1 0 4 0a2 2 0 1 0-4 0'],
  ['yellowfin-tuna','Yellowfin tuna','Thunnus albacares',.78,[2.22,.25,0],
   'Look for glints of gold in the schools crossing the approaches to Open Blue.',
   'A row of yellow finlets runs toward the narrow tail stock. Watch for two much longer, sickle-shaped fins pointing back toward the tail.',
   'M4 21Q12 14 24 14L23 8L32 15L44 9L38 17L48 20L57 12L54 21L57 30L48 22L38 25L44 33L32 27Q12 28 4 21ZM14 19a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0-3 0']
];

// Dorsal/ventral profiles [Z, half breadth, half height, centre Y].
// Local north is +Z, with the nose and tail roughly balanced about zero.
const sections=[
  [[1.109,.002,.003,-.037],[1.085,.017,.017,-.037],[.88,.043,.034,-.041],
   [.838,.070,.053,-.031],[.79,.110,.098,-.006],[.714,.129,.132,0],
   [.54,.148,.163,.006],[.32,.159,.176,.008],[.12,.145,.157,.014],[-.14,.119,.128,.016],
   [-.36,.09,.103,.009],[-.67,.046,.066,.004],[-.864,.029,.038,0],[-.966,.004,.002,0]],
  [[1.407,.001,.001,.027],[1.33,.006,.006,.022],[.89,.015,.016,.004],[.782,.028,.030,0],
   [.669,.051,.051,.002],[.50,.069,.094,.005],[.30,.077,.131,.009],[.09,.067,.128,.008],
   [-.26,.060,.097,.003],[-.62,.045,.059,0],[-.84,.022,.032,0],[-1.05,.014,.017,0],[-1.12,.002,.002,0]],
  [[1.484,.009,.011,0],[1.42,.141,.068,.001],[1.29,.147,.109,.004],[1.065,.143,.135,.008],
   [.81,.178,.166,.022],[.57,.195,.183,.022],[.31,.186,.187,.015],[.046,.166,.151,.018],
   [-.276,.121,.123,.023],[-.673,.064,.085,.017],[-.935,.033,.051,.025],[-1.17,.007,.008,.122]],
  [[.90,.01,.015,-.052],[.858,.065,.102,-.068],[.764,.112,.257,-.033],
   [.656,.145,.357,-.012],[.458,.181,.446,-.004],[.216,.199,.49,.004],
   [-.022,.194,.51,.006],[-.27,.165,.487,.002],[-.47,.117,.403,.006],
   [-.59,.074,.317,.008],[-.685,.035,.206,0],[-.736,.002,.004,0]],
  [[.70,.001,.003,-.006],[.649,.042,.043,-.001],[.57,.080,.079,.014],
   [.421,.12,.129,.015],[.28,.131,.160,.012],[.085,.119,.154,.015],[-.108,.089,.116,.011],
   [-.27,.058,.079,.004],[-.415,.029,.034,0],[-.51,.019,.022,.002],[-.551,.009,.003,0]]
];
function section(type,z){
  const list=sections[type];
  let i=0;
  while(i<list.length-2 && list[i+1][0]>z)i++;
  const a=list[i], b=list[i+1], f=clamp((a[0]-z)/(a[0]-b[0]));
  return [mix(a[1],b[1],f),mix(a[2],b[2],f),mix(a[3],b[3],f)];
}

// Colour atlas: main skin, fin chart and eight pieces of fine anatomy.
const tones=[[11,19,23],[235,204,126],[244,255,254],[43,63,82],
             [239,188,29],[151,192,200],[138,158,160],[24,42,66]];
const shade=i=>[(i+.5)/8,.96875];
function pigment(type){
  const width=512,height=256,data=new Uint8ClampedArray(width*height*4);
  const back=[[36,54,73],[16,45,98],[75,96,103],[69,84,94],[19,43,91]][type];
  const side=[[132,155,172],[74,151,183],[135,153,154],[154,171,166],[97,165,186]][type];
  const belly=[[227,218,205],[222,225,212],[225,226,216],[204,210,196],[233,227,213]][type];
  let state=3823+type;
  const rand=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296)-.5;
  for(let y=0,k=0;y<height;y++)for(let x=0;x<width;x++,k+=4){
    const u=x/511,v=y/175;
    let r,g,b;
    if(y>=240){
      [r,g,b]=tones[x>>6];
    }else if(y>=176){
      const w=(y-176)/64;
      if(type===SAIL){
        const rib=sin(220*u+5*w);
        const spot=cos(89*u+1.5*sin(12*w))*sin(21*w+4*sin(17*u));
        const glow=9*rib+10*w-30*smooth((spot-.42)*5)+5*rand();
        r=31+glow;g=86+glow*1.37;b=163+glow*2.7;
      }else{
        const light=14*(1-w)+10*sin(92*u-1.5*w)+12*rand();
        const base=type===TUNA?[244,182,22]:back;
        r=base[0]+light;g=base[1]+light;b=base[2]+light;
      }
    }else{
      const dolphin=type===DOLPHIN, mola=type===MOLA;
      const t=dolphin?smooth((v-.20-.13*u-.065*cos(5*u))*29):smooth(v*2.06);
      const w=dolphin?smooth((v-.7+.08*u-.024*cos(8*u))*24):smooth((v-.42)*2.8);
      const tone=i=>mix(mix(back[i],side[i],t),belly[i],w);
      r=tone(0);g=tone(1);b=tone(2);
      let variation=rand()*(dolphin?5:15);
      if(dolphin){
        // The beak and the narrow eye-to-flipper band stay dark.
        const stripe=abs(v-(.50+u*.76));
        const mask=max(smooth((.157-u)*75),smooth((.055-stripe)*55)*smooth((.332-u)*40));
        r=mix(r,25,mask);g=mix(g,40,mask);b=mix(b,55,mask);
      }else if(mola){
        variation+=16*sin(23*u+3*sin(12*v))*sin(33*v+4*sin(18*u))
          +14*cos(63*u+5*cos(31*v))*cos(77*v+3*sin(59*u));
        variation+=29*smooth((sin(112*u+5*sin(43*v))*cos(59*v+3*sin(35*u))-.76)*8);
        variation-=19*smooth((u-.82)*25);
      }else if(type===TUNA||type===SAIL){
        const along=smooth((u-.235)*17)*smooth((.91-u)*15);
        const bar=smooth((cos((type===SAIL?155:117)*u+3*v+2*sin(19*u))-.72)*6);
        const cells=smooth((cos(107*v)-.06)*1.4);
        variation+=(type===SAIL?-46:23)*bar*cells*along;
        variation+=along*(4*cos(194*v)+3*cos(350*u+sin(195*v)));
        if(type===TUNA){
          const gold=smooth((.037-abs(v-.48-.045*cos(5*u)))*71)*along;
          r=mix(r,249,gold);g=mix(g,211,gold);b=mix(b,97,gold);
        }
      }
      r+=variation;g+=variation;b+=variation;
    }
    data[k]=r;data[k+1]=g;data[k+2]=b;data[k+3]=255;
  }
  return {width,height,data};
}

function original(type){
  const {point,sweep,egg,tube,finish}=sculpture();
  const [bow]=sections[type][0], [stern]=sections[type].at(-1);
  const uv=(z,h)=>[.004+.992*clamp((bow-z)/(bow-stern)),.341-.329*h];
  // One ring per measured station, plus a second ring at each midpoint.
  const stations=sections[type], count=stations.length-1;
  sweep(count*2,18,(u,v,i)=>{
    const j=i>>1, z=i%2?mix(stations[j][0],stations[j+1][0],.5):stations[j][0];
    const [w,h,a]=section(type,z),y=cos(v*TAU);
    point([w*sin(v*TAU),a+h*y,z],uv(z,y),0,0,.92+.08*y,type===TUNA?.27:.43);
  });
  const chart=(u,v)=>[.025+.95*u,.709+.193*v];
  // Blade loft follows two curved edges. A lenticular cross section gives
  // narrow leading edges, instead of flat fins disappearing end-on.
  function blade(theRows,side=1,kind=0,col=null){
    const rows=typeof theRows==='function'?theRows:null;
    sweep(rows?12:theRows.length-1,8,(u,v,i)=>{
      const [x,y,front,aft,gauge]=rows?rows(u):theRows[i];
      const f=(1-cos(TAU*v))/2, thickness=sin(TAU*v)*gauge;
      point([side*(x+(x===0?thickness:0)),y+(x===0?0:thickness),mix(front,aft,f)],
        col==null?chart(f,u):shade(col),kind,u,.83+.17*u,.41);
    });
  }
  function eye(x,y,z,r){
    for(const s of [-1,1]){
      const bead=(e,w,h,c,b=0,d=0)=>egg([s*(x+r*e),y+r*b,z+r*d],[r*w,r*h,r*h],()=>shade(c),0,0,5,8,.18);
      bead(0,.48,1.12,0);bead(.18,.38,.91,type===DOLPHIN?3:1);
      bead(.37,.27,.66,0);bead(.58,.12,.18,2,.27,.18);
    }
  }
  function line(fn,r,c,n=8){
    tube(fn,u=>r*(.33+.67*sin(u*PI)),()=>shade(c),n,4);
  }
  // Trace marks along the curved cheek, not through the interior.
  function cheek(z0,z1,y0,y1,bend,r,c){
    for(const s of [-1,1])line(u=>{
      const z=mix(z0,z1,u)-bend*sin(u*PI),[w,h,a]=section(type,z);
      const y=mix(y0,y1,u);
      return [s*(w*sqrt(max(.001,1-y*y))+.0005),a+y*h,z];
    },r,c);
  }
  if(type===DOLPHIN){
    eye(.127,-.006,.708,.016);
    cheek(1.1,.744,-.19,-.53,-.011,.0035,0);
    egg([0,.172,.49],[.024,.005,.012],()=>shade(0),0,0,4,8);
    blade([[0,.126,.238,-.146,.032],[0,.184,.151,-.033,.022],[0,.26,.073,-.046,.012],
           [0,.328,-.014,-.078,.006],[0,.353,-.091,-.099,.001]]);
    for(const s of [-1,1]){
      blade([[.103,-.047,.563,.319,.033],[.18,-.102,.494,.32,.023],
             [.26,-.154,.376,.264,.016],[.307,-.194,.253,.212,.01],[.312,-.21,.17,.166,.001]],s,1);
      // Horizontal, crescent-shaped flukes with a deep central notch.
      blade([[.001,0,-.742,-.934,.021],[.034,0,-.756,-.972,.026],[.11,.006,-.80,-.97,.016],
             [.223,.014,-.885,-1,.013],[.294,.013,-.984,-1.045,.009],[.343,-.002,-1.101,-1.104,.001]],s);
    }
  }else if(type===SAIL){
    eye(.060,.013,.562,.026);
    cheek(.82,.517,-.36,-.57,0,.002,0);
    cheek(.42,.429,.62,-.75,.074,.004,3);
    // Individually scalloped rays fan back, then furl with a travelling wave.
    sweep(76,6,(u,v,i)=>{
      const z=mix(.464,-.656,u),[,h,a]=section(type,z);
      const sail=(.075+.408*(1-u**2.65)+.039*sin(PI*1.67*u))*(i%2?.948:1);
      const edge=.10+.90*smooth(u*15);
      point([.014*v*sin(u*6.2),a+h*.85+v*sail*edge,z-.155*v*(1-.3*u)],
        chart(u,v),2,v,.85+.15*v,.36);
    },false);
    blade([[0,.024,-.686,-.842,.01],[0,.108,-.792,-.847,.003],[0,.121,-.859,-.866,.001]]);
    blade([[0,-.027,-.619,-.818,.015],[0,-.089,-.72,-.802,.005],[0,-.112,-.844,-.849,.001]]);
    for(const s of [-1,1]){
      blade([[.047,-.015,.401,.246,.017],[.153,-.044,.254,.151,.011],
             [.234,-.065,.072,.017,.009],[.286,-.061,-.106,-.112,.002]],s,1);
      line(u=>[s*(.027+.043*sin(PI*u)), -.103-.15*u-.035*sin(PI*u),.277-.723*u],.008,3,13);
    }
  }else if(type===HAMMER){
    // A crescent cephalofoil with a median indentation and two shallower
    // scallops, flaring into thickened outer tips where the eyes sit.
    sweep(36,12,(u,v)=>{
      const x=2*u-1,b=abs(x),a=TAU*v,t=cos(a),q=sin(a);
      const lobe=.043*Math.exp(-((x/.091)**2))+.023*Math.exp(-(((b-.54)/.104)**2));
      const front=1.522-.206*x*x-lobe, rear=1.187-.082*x*x-.022*cos(TAU*x);
      const z=mix(rear,front,.5+.5*t), h=.064-.031*b+.014*b**7;
      const cap=1-smooth((b-.95)*20);
      point([.463*x,.018*b+h*q*cap,z],uv(1.19+.14*t,q),0,0,.92+.08*q,.44);
    });
    eye(.442,.02,1.249,.024);
    for(const s of [-1,1]){
      line(u=>[.138*s*u,-.086+.043*u*u,1.364-.098*u*u],.007,0);
      for(let i=0;i<5;i++){
        const z=.927-.056*i;
        line(u=>{
          const h=.28-.89*u, l=z-.019*sin(PI*u), [w,d,y]=section(type,l);
          return [s*(w*sqrt(1-h*h)+.0015),y+h*d,l];
        },.0048,3);
      }
      blade([[.133,-.043,.763,.299,.041],[.224,-.068,.675,.363,.027],[.405,-.114,.462,.244,.018],
             [.548,-.155,.26,.149,.009],[.618,-.201,.083,.077,.001]],s,1);
      blade([[.068,-.053,-.23,-.47,.018],[.141,-.085,-.34,-.462,.012],[.179,-.087,-.53,-.538,.002]],s);
    }
    blade([[0,.157,.645,.023,.037],[0,.264,.54,.191,.023],[0,.4,.434,.226,.015],
           [0,.52,.328,.212,.009],[0,.580,.193,.187,.002]]);
    blade([[0,.057,-.514,-.791,.018],[0,.129,-.607,-.721,.01],[0,.162,-.753,-.762,.002]]);
    blade([[0,-.036,-.535,-.826,.016],[0,-.114,-.645,-.746,.009],[0,-.142,-.758,-.764,.001]]);
    blade([[0,-.015,-.88,-1.16,.037],[0,.08,-1.018,-1.17,.032],[0,.249,-1.17,-1.339,.021],
      [0,.373,-1.318,-1.45,.012],[0,.402,-1.363,-1.432,.008],[0,.442,-1.436,-1.522,.008],
      [0,.49,-1.562,-1.569,.001]]);
    blade([[0,.05,-.954,-1.183,.028],[0,-.057,-1.041,-1.18,.02],
           [0,-.158,-1.10,-1.206,.009],[0,-.261,-1.241,-1.248,.002]]);
  }else if(type===MOLA){
    eye(.138,.119,.615,.048);
    egg([0,-.065,.869],[.052,.041,.034],()=>shade(6),0,0,5,9);
    egg([0,-.065,.893],[.034,.018,.013],()=>shade(0),0,0,5,7);
    cheek(.277,.292,.17,-.074,.016,.011,3);
    sweep(40,5,(u,v,i)=>{
      const y=(2*u-1)*.382;
      const z=-.457-v*(.425-.060*(2*u-1)**2+(i%4===0?0:.019))+.065*abs(2*u-1);
      point([.012*sin(7*u)*v,y,z],chart(u,v),3,v,.83+.17*v);
    },false);
    for(const s of [-1,1]){
      blade([[0,.337*s,.060,-.79,.065],[0,.518*s,-.061,-.635,.052],[0,.826*s,-.235,-.549,.032],
        [0,1.055*s,-.35,-.56,.017],[0,1.193*s,-.473,-.598,.008],[0,1.216*s,-.558,-.566,.002]],1,4);
      blade([[.166,.016,.19,.101,.025],[.24,.037,.15,.009,.047],
             [.371,.065,.022,-.058,.032],[.397,.076,-.041,-.069,.003]],s,1);
    }
  }else{
    eye(.098,.032,.499,.029);
    cheek(.69,.503,-.065,-.351,.008,.003,0);
    cheek(.431,.39,.68,-.72,.068,.005,3);
    blade([[0,.13,.36,.046,.012],[0,.217,.29,.18,.006],[0,.292,.195,.19,.001]],1,0,3);
    for(const s of [-1,1]){
      blade([[.116,.012,.376,.207,.014],[.19,-.013,.257,.121,.011],
        [.259,-.037,.08,.012,.006],[.279,-.047,-.073,-.075,.001]],s,1,3);
      // Sickle-shaped second dorsal/anal and the paired rows of finlets.
      blade([[0,.084*s,.052,-.177,.018],[0,.16*s,-.049,-.165,.011],
             [0,.224*s,-.17,-.214,.006],[0,.281*s,-.321,-.324,.001]]);
      for(let j=0;j<8;++j){
        const z=-.166-j*.041,[,h,a]=section(type,z);
        blade([[0,a+h*.86*s,z,z-.039,.005],[0,a+(h+.024)*s,z-.028,z-.043,.002],
               [0,a+(h+.032)*s,z-.056,z-.059,.0005]],1,0,4);
      }
    }
  }
  if(type===SAIL||type===TUNA){
    const k=type===SAIL?2:1;
    for(const side of [-1,1])blade([[0,0,-.473*k,-.56*k,.019*k],
      [0,.065*k*side,-.52*k,-.58*k,.015*k],[0,.141*k*side,-.571*k,-.612*k,.009*k],
      [0,.201*k*side,-.637*k,-.66*k,.005*k],[0,.252*k*side,-.696*k,-.70*k,.001*k]],1,0,3);
  }
  return finish();
}

// A stroke is evaluated once for each phase of the school and shared
// by the entire batch. The flexible fins have their own envelope.
function pose(type,t,base,p){
  const {pos,links}=base;
  const freq=[4.65,5.4,3.51,2.32,7.93][type], period=freq*t+.32*sin(.87*t);
  const length=[2.2,2.8,3.1,1.76,1.4][type];
  const fold=.5+.5*cos(.94*t);
  for(let i=0,j=0;i<pos.length;i+=3,j+=2){
    let x=pos[i],y=pos[i+1],z=pos[i+2];
    const group=links[j],w=links[j+1];
    const f=clamp(.46-z/length),a=period-5.02*f;
    if(type===MOLA){
      if(group===4){
        const beat=sin(period-1.35*w+.61*z);
        x+=w*beat*.34;
        y*=1-.054*w*beat*beat;
      }
      if(group===3)x+=.095*w*sin(.54*period+1.27*y);
    }else{
      const bend=length*f*f*(.098*sin(a)+.009*sin(.38*t));
      if(type===DOLPHIN){
        y+=bend+.014*cos(period+z);
        z+=.033*f*f*sin(a)**2;
      }else{
        x+=bend;
        z+=.013*f*f*sin(a)**2;
        if(group===2){
          x+=w*.035*sin(2.7*t+z*6);
          y-=(max(0,y-.095))*w*.48*fold;
          z-=.23*w*fold;
        }
      }
    }
    if(group===1)y+=.041*w*sin(period*.51+1.7*x);
    p[i]=x;p[i+1]=y;p[i+2]=z;
  }
}

// Individually placed migration lanes. First entry of each row is the
// permanent camera subject at Open Blue. Further schools cross the map
// between landmarks, at the actual depths of the swimming channels.
const lanes=[
  [
    [-79,-13,-81],[-88,-13,49],[-151,-16,44],[-126,-18,10],[-20,-13,13],
    [-162,-20,-4],[-66,-14,-30],[6,-14,-17],[45,-15,-31],[91,-22,-75]
  ],[
    [-97,-23,-80],[-125,-15,46],[-202,-21,42],[-148,-24,16],[-80,-22,-3],
    [-147,-23,-26],[-106,-29,-34],[-50,-28,-83],[72,-32,-56],[-20,-33,-83],
    [103,-34,-96],[28,-33,-124],[85,-38,-149],[156,-42,-155],[173,-42,-178]
  ],[
    [-85,-35,-90],[-182,-24,25],[-30,-17,0],[-130,-31,-22],[-95,-33,-42],
    [-136,-40,-57],[-42,-36,-71],[38,-36,-73],[14,-43,-91],[58,-57,-109],
    [-44,-37,-116],[131,-40,-118],[101,-60,-132],[-19,-47,-143],[59,-60,-153],
    [133,-47,-162],[68,-66,-176],[33,-66,-194],[77,-80,-221],[150,-55,-231]
  ],[
    [-103,-18,-88],[-177,-19,43],[-93,-19,10],[-56,-18,4],[4,-24,-26],[-63,-34,-49],
    [1,-35,-61],[-117,-42,-75],[-1,-41,-95],[-82,-47,-108],[38,-40,-113],
    [-53,-54,-134],[137,-41,-138],[42,-59,-155],[159,-48,-175],[73,-73,-198],
    [36,-71,-215],[119,-74,-246]
  ],[
    [-71,-23,-85],[-177,-29,8],[-5,-21,-4],[23,-18,-19],[33,-27,-51],[-76,-20,-56],
    [-29,-39,-65],[97,-35,-82],[44,-43,-96],[68,-43,-129],[75,-70,-136],
    [112,-45,-151],[4,-58,-168],[183,-53,-214],[66,-78,-210]
  ]
];

// Fill the off-chart swims with stable, irregular territories. A diver
// who doubles back finds the same family in the same patch of current.
// Deeper basins carry a second stratum well below the surface runners.
function territories(terrain){
  const lists=lanes.map(points=>points.slice());
  const exclude=[[-48,45,39],[35,-22,34],[-85,-83,34],[73,-116,24],[-246,35,33],[227,-209,39],[98,-278,34]];
  let seed=734852;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const occupied=lanes.flat();
  function place(x,y,z,types){
    if(exclude.some(([cx,cz,d])=>(x-cx)**2+(z-cz)**2<d*d))return;
    if(occupied.some(([cx,cy,cz])=>(x-cx)**2+(z-cz)**2+(y-cy)**2<24**2))return;
    const n=floor(types.length*rand());
    lists[types[n]].push([x,y,z]);
  }
  for(let iz=0;iz<=13;iz++)for(let ix=0;ix<=14;ix++){
    const x=ix===0?-299:ix===14?299:-299+ix*(598/14)+(iz%2?8:-8)+10*(rand()-.5);
    const z=iz===0?-309:iz===13?234:-309+iz*(543/13)+14*(rand()-.5);
    const bed=terrain?.heightAt?.(x,z)??-45;
    const shallow=max(bed*.45,-7-11*rand());
    place(x,shallow,z, z>80?[DOLPHIN,SAIL,TUNA,TUNA]:[DOLPHIN,TUNA,MOLA,SAIL]);
    if(bed<-38)place(x+2,bed+8+5*rand(),z+3,[HAMMER,MOLA,TUNA,HAMMER]);
    if(bed<-75)place(x-2,bed*.5,z-2,[TUNA,SAIL,MOLA]);
  }

  // Cross-current ribbons below the canyon lip, over the cavern roof,
  // and at the far end of the trench. These are real coordinates, not
  // spawns tied to a waypoint, camera or elapsed time.
  lists[DOLPHIN].push([216,-10,-208],[-249,-15,79]);
  lists[SAIL].push([244,-18,-227],[109,-39,-164]);
  lists[HAMMER].push([86,-91,-222],[158,-56,-173],[259,-54,-234]);
  lists[MOLA].push([74,-106,-307],[100,-65,-135],[78,-79,-161]);
  lists[TUNA].push([83,-83,-188],[171,-55,-180],[70,-38,-145],[250,-37,-238]);
  // A shallower yellowfin lane intersects the hammerhead patrol in Open Blue.
  lists[TUNA].push([-84,-31.1,-90]);
  return lists;
}

// Reject solid intersections once, when a school is laid out. Each
// horizontal orbit is inside this circle including formation offsets.
function reserve(terrain,x,y,z,r,radius,vertical){
  let lower=-Infinity;
  if(terrain?.heightAt){
    for(let a=-r;a<=r;a+=1.7)for(let b=-r;b<=r;b+=1.7){
      if(a*a+b*b>r*r)continue;
      lower=max(lower,terrain.heightAt(x+a,z+b));
    }
  }
  for(const {min:lo,max:hi} of terrain?.obstacles||[]){
    const a=max(0,x-hi.x,lo.x-x),b=max(0,z-hi.z,lo.z-z);
    if(a*a+b*b<r*r)lower=max(lower,hi.y);
  }
  return min(-radius-vertical-.39,max(y,lower+radius+vertical+1.17));
}

function swimmers(B,scene,terrain,spec,type,centres){
  const base=original(type), atlas=pigment(type);
  const material=scene.metadata?.software||scene.getEngine() instanceof B.NullEngine
    ?null:tissueMaterial(B,scene,spec.id,atlas);
  const movingPod=type===DOLPHIN||type===TUNA;
  const phases=movingPod?2:1;
  const members=[];
  const speed=[2.14,2.33,1.26,.53,1.91][type];
  const amp=[1.14,.64,.65,.41,.51][type];
  for(let k=0;k<centres.length;k++){
    const [x,depth,z]=centres[k], phase=(k+1)*2.39996+type*1.31;
    const count=type===TUNA?5+k%4:type===DOLPHIN?2+k%2:1;
    // Curved paths within the mapped water column; even remote animals
    // continue their orbit while the camera is elsewhere.
    const span=type===MOLA?4.1:6.45;
    const r=min(span*(1+.18*sin(phase)),min(310-abs(x),z+320,245-z)-3.15);
    const q=r*(.62+.11*smooth(cos(phase)));
    const aspect=phase*.79,c=cos(aspect),s=sin(aspect);
    const y=reserve(terrain,x,depth,z,r+spec.radius+(movingPod?2.7:.25),spec.radius,amp+(movingPod?.81:0));
    const rate=(.88+.12*cos(phase))*speed/r*(k%2?-1:1);
    for(let j=0;j<count;j++){
      const lateral=(j%2?1:-1)*Math.ceil(j/2)*(type===DOLPHIN?1.07:.41);
      const lag=j===0?0:-Math.sign(rate)*Math.ceil(j/2)*(type===DOLPHIN?.64:.39);
      members.push({
        at:new B.Vector3(), x,y,z,c,s, rate, phase:phase+lag, r:r+lateral,q:q+lateral,
        dy:j?sin(phase+2.61*j)*.66:0, scale:j?.73+.18*sin(j*2.8+phase):k?.91+.07*cos(phase):1,
        bank:j*1.01+phase, bucket:j%phases, lite:j<Math.ceil(count*.55)
      });
    }
  }
  const batches=Array.from({length:phases},(_,phase)=>{
    const matrices=new Float32Array(members.filter(m=>m.bucket===phase).length*16);
    const mesh=new B.Mesh(spec.name+' · currents '+(phase+1),scene);
    const positions=base.pos.slice(),normals=new Float32Array(positions.length);
    mesh.setVerticesData('position',positions,true);
    mesh.setVerticesData('normal',normals,true);
    mesh.setVerticesData('uv',base.uv);
    mesh.setVerticesData('dermis',base.skin,false,2);
    mesh.setIndices(base.idx);
    if(material)mesh.material=material;
    mesh.isPickable=false;
    mesh.alwaysSelectAsActiveMesh=true;
    mesh.doNotSyncBoundingInfo=true;
    mesh.thinInstanceSetBuffer('matrix',matrices,16,false);
    mesh.metadata={wildlife:true,id:spec.id,canvas:atlas,skin:base.skin,radius:spec.radius,matrices,count:0};
    spec.meshes.push(mesh);
    return {mesh,matrices,positions,normals,stamp:-Infinity,count:0,phase};
  });
  const rot=B.Quaternion.Identity(),size=new B.Vector3(),matrix=new B.Matrix();
  let active=members;
  function quality(lite){
    active=lite?members.filter(m=>m.lite):members;
    spec.points=active.map(m=>m.at);
  }
  function update(t,eye,lite,reactions){
    let nearest=Infinity;
    const limit=lite?48*48:70*70;
    for(const b of batches)b.count=0;
    for(let i=0;i<active.length;i++){
      const m=active[i], a=m.phase+t*m.rate, h=sin(a),k=cos(a);
      const v=m.bank+t*(type===DOLPHIN?.81:.44);
      const x=m.x+m.c*m.r*h-m.s*m.q*k, z=m.z+m.s*m.r*h+m.c*m.q*k;
      m.at.set(x,m.y+m.dy+amp*sin(v),z);
      const d2=eye?B.Vector3.DistanceSquared(m.at,eye):0;
      if(i>0&&d2>limit)continue;
      const dx=m.rate*(m.c*m.r*k+m.s*m.q*h),dz=m.rate*(m.s*m.r*k-m.c*m.q*h);
      const dy=(type===DOLPHIN?.81:.44)*amp*cos(v);
      const bank=(.115+.074*sin(2*a))*Math.sign(m.rate)+.058*sin(v*1.7);
      B.Quaternion.RotationYawPitchRollToRef(atan2(dx,dz),-atan2(dy,hypot(dx,dz)),bank,rot);
      if(reactions?.enabled)reactions.adjust(spec,m.at,rot,m.bank);
      if(i===0){
        spec.object.position.copyFrom(m.at);
        spec.object.rotationQuaternion.copyFrom(rot);
      }
      if(d2>limit)continue;
      nearest=min(nearest,d2);
      const batch=batches[m.bucket];
      size.setAll(m.scale);
      B.Matrix.ComposeToRef(size,rot,m.at,matrix);
      matrix.copyToArray(batch.matrices,batch.count++*16);
    }
    for(const b of batches){
      const {mesh,positions,normals,count}=b;
      mesh.setEnabled(count>0);
      mesh.thinInstanceCount=mesh.metadata.count=count;
      if(!count)continue;
      mesh.thinInstanceBufferUpdated('matrix');
      const interval=nearest>26**2?.092:nearest>13**2?.051:lite?.036:0;
      if(b.stamp===t||(t>b.stamp&&t-b.stamp<interval))continue;
      b.stamp=t;
      pose(type,t+.46*b.phase,base,positions);
      B.VertexData.ComputeNormals(positions,base.idx,normals,{useRightHandedSystem:true});
      mesh.updateVerticesData('position',positions,false,false);
      mesh.updateVerticesData('normal',normals,false,false);
    }
  }
  return {quality,update};
}

export function buildOpenWildlife(B,scene,terrain){
  const specimens=catalog.map(([id,name,scientific,radius,closeUp,habitatHint,description,icon])=>{
    const object=new B.TransformNode(name,scene);
    object.rotationQuaternion=B.Quaternion.Identity();
    return {id,name,scientific,radius,closeUp,habitatHint,description,icon,
      region:'open',object,meshes:[],points:[]};
  });
  const places=territories(terrain);
  const schools=specimens.map((item,i)=>swimmers(B,scene,terrain,item,i,places[i]));
  let lite=false,clock=0,eye;
  function update(t,dt,camera,reactions){
    clock=t;eye=camera?.position;
    for(const school of schools)school.update(t,eye,lite,reactions);
  }
  function setQuality(mode){
    lite=mode==='lite';
    for(const school of schools){
      school.quality(lite);
      school.update(clock,eye,lite);
    }
  }
  setQuality('high');
  return {specimens,update,setQuality,ready:Promise.resolve()};
}
