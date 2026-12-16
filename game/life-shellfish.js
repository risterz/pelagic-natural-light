/**
 * Pelagic · Filter feeders.
 * One hand-shaped shell pair per species. The attachment is the local XZ
 * plane; on the wreck this frame stands upright against a plate or a crate.
 * The same streams drive the water shader, software lens and photo exports.
 */
import {sculpture, tissueMaterial} from './expansion-wildlife.js';
import {behaviorMesh, createWatch, ease, pinVertices} from './dive-wildlife.js';

const {cos,sin,PI,abs,hypot,sqrt,min,max}=Math, TAU=PI*2;
const sat=x=>min(1,max(0,x));
const mix=(a,b,t)=>a+(b-a)*t;
const records=[
  {
    id:'giant-clam',name:'Fluted giant clam',scientific:'Tridacna squamosa',
    region:'reef',radius:.235,closeUp:[.53,.405,.016],
    habitatHint:'Look for a blue ruffle on the low terraces flanking the reef channel.',
    description:'Five broad folds rise from each valve. The spotted blue mantle spreads beyond the edges of the shell, then pulls in when disturbed.',
    icon:'M5 18Q3 7 13 13Q14 5 23 11Q30 2 37 11Q46 5 47 13Q57 7 55 18L49 29L39 36L21 36L11 29ZM9 16Q8 22 16 18Q22 25 26 18Q31 25 36 18Q42 25 45 17Q53 22 51 15Q46 18 43 13Q39 18 35 14Q29 18 24 13Q20 18 15 14Z'
  },{
    id:'pearl-oyster',name:'Black-lip pearl oyster',scientific:'Pinctada margaritifera',
    region:'wreck',radius:.133,closeUp:[.275,-.241,0],viewYaw:-.34,
    habitatHint:'Check the outside of the wreck, just below the rail beside the torn plating.',
    description:'Look for a dark lip framing the gleam of mother-of-pearl. Fine threads called byssus anchor this oyster to a hard surface.',
    icon:'M10 6L45 5L52 10L45 14L51 22L48 25L49 31L41 33L37 38L27 36L19 39L16 34L10 32L12 29L7 23L12 20L9 16L16 11ZM15 21Q28 34 46 20Q32 38 15 21ZM18 16Q30 23 41 14Q31 26 18 16Z'
  },{
    id:'commercial-scallop',name:'Commercial scallop',scientific:'Pecten fumatus',
    region:'kelp',radius:.083,closeUp:[.224,.19,0],
    habitatHint:'Search the sand below the outer kelp aisle for coral-pink fans.',
    description:'Count the ribs that fan out from the hinge. At the shell margin, tiny eyes sit among the touch-sensitive tentacles.',
    icon:'M5 17Q4 11 11 11Q12 5 18 8Q22 1 27 5Q30 0 34 5Q40 1 43 8Q50 5 50 12Q58 12 55 19L39 31L45 37H15L21 31ZM12 15L25 30L16 15ZM21 11L28 29L24 10ZM29 8L30 30L32 8ZM37 10L33 29L40 11ZM45 14L36 30L49 16Z'
  },{
    id:'green-mussel',name:'Asian green mussel',scientific:'Perna viridis',
    region:'hold',radius:.074,closeUp:[.235,.063,0],viewYaw:PI*.5-.34,
    habitatHint:'Inspect the wooden cargo below the hatch on the starboard side.',
    description:'Find the green stripe where the two dark valves meet. The narrow end of the shell points toward the anchoring threads.',
    icon:'M28 36Q15 29 8 16C-1-1 21 0 23 11L31 33Q43-3 52 9Q62 21 35 37Q31 41 28 36ZM13 10Q10 17 24 30Q12 14 13 10ZM52 14Q52 24 37 33Q48 22 52 14Z'
  },{
    id:'cockscomb-oyster',name:'Cockscomb oyster',scientific:'Lopha cristagalli',
    region:'reef',radius:.094,closeUp:[.241,.154,.004],
    habitatHint:'Follow the west reef terrace past the giant clam to a cluster of zigzag lips.',
    description:'The lower valve is cemented to the reef. Watch how the sharp folds of the upper valve meet matching notches in the one below.',
    icon:'M6 21L10 11L19 14L24 5L31 11L38 4L42 13L51 10L56 22L51 31L42 29L37 38L30 33L23 38L19 29L10 31ZM8 21L15 17L20 25L25 14L31 23L37 13L42 25L48 18L53 21L47 23L42 29L36 20L31 28L25 21L20 29L15 23Z'
  }
];

// Charts: ridged outer valve, mantle/nacre, and a strip of small pigments.
const enamel=(u,v)=>[.008+.984*sat(u),.007+.551*sat(v)];
const flesh=(u,v)=>[.008+.984*sat(u),.575+.349*sat(v)];
const ink=i=>[(i+.5)/16,.96875];
const colors=[
  [13,19,28],[251,243,204],[115,75,47],[49,43,37],[213,157,91],[196,238,218],
  [88,223,231],[26,81,136],[251,163,85],[246,209,139],[24,34,60],[145,82,88],
  [144,185,89],[250,224,185],[58,84,63],[37,130,107]
];
function pigment(type) {
  const width=256,height=256,data=new Uint8ClampedArray(width*height*4);
  let seed=8517+type;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  for(let y=0,k=0;y<height;y++)for(let x=0;x<width;x++,k+=4) {
    const u=(x+.5)/width,v=y/144;
    const cloud=sin(17*u+7*v+sin(26*v))*.55+.28*cos(53*u-38*v)+.17*sin(81*v+77*u);
    const bands=cos(132*v+3*cloud)+.46*cos(360*v+2*cloud);
    let r,g,b,d=(rand()-.5)*16;
    if(y>=240) {
      [r,g,b]=colors[x>>4];
    } else if(y>=144) {
      const h=(y-144)/96;
      if(type===0) {
        // Bright ocelli and dark meandering canals cross the raised lips.
        const a=TAU*(u*14.6+.23*sin(11*h)+.22*cloud);
        const c=TAU*(h*3.8+.36*cos(31*u)+.12*cloud);
        const cell=cos(a)+sin(c);
        const ring=sat(1-abs(cell-1.15)*3.5),spot=sat((cell-1.43)*4);
        const streak=sat(.52+.54*sin(c+a*.24)+.4*cloud);
        r=16+27*streak+102*ring+152*spot;
        g=58+101*streak+97*ring+68*spot;
        b=106+115*streak+54*ring-18*spot;
        d+=16*cloud+11*cos(u*341+c*2)+(h>.96?32:0);
      } else if(type===1){
        r=213+25*cos(11*u+9*h);g=221+24*sin(16*u+12*h);b=223+26*cos(18*u+8*h);
        d+=6*bands;
      } else {
        d+=17*cos(u*119*PI+cloud)+17*h;
        if(type===2){r=209;g=98;b=38;}
        else if(type===3){r=129;g=158;b=106;}
        else {r=152;g=87;b=57;}
      }
    } else if(type===0) {
      const ridge=cos(5*TAU*u);
      d+=24*ridge+15*bands+20*cloud+12*cos(163*u);
      r=184+41*v;g=146+52*v;b=106+54*v;
    } else if(type===1) {
      const ray=sat((cos(97*u+cloud)+.38*cos(199*u)-.49)*2);
      const rim=sat((v-.89)*13);
      d+=21*bands+31*cloud+ray*94+25*sat((.1-v)*10)-36*rim;
      r=73+24*v;g=77+18*v;b=71+10*v;
    } else if(type===2) {
      const rib=cos(15*TAU*u),fleck=sat((cos(190*u+cloud)+cos(32*v+cloud)-1.35)*3);
      d+=25*ridgeShade(rib)+6*bands+19*cloud+19*fleck;
      r=218+26*v;g=85+36*v+54*fleck;b=53+26*v+48*fleck;
      if(v>.94)d+=31;
    } else if(type===3) {
      const edge=sat((v-.69)*3.7),brass=sat(1-v*2.4);
      d+=9*bands+10*cloud+13*cos(u*20+4*v);
      r=38+113*brass+26*edge;g=55+54*brass+122*edge;b=64+47*edge;
      if(v>.944)d+=37;
    } else {
      const lip=abs(sin(6*TAU*u+.85*sin(13*u))),vein=sat((.31-lip)*4);
      d+=17*bands+27*cloud+48*vein+23*sin(12*TAU*u);
      r=155+44*v;g=98+49*v;b=105+32*v;
      if(v>.95)d+=48;
    }
    data[k]=r+d;data[k+1]=g+d;data[k+2]=b+d;data[k+3]=255;
  }
  return {width,height,data};
}
const ridgeShade=n=>n+.35*max(0,n)**5;

// Five broad ribs run from the hinge to the overhanging mantle. The two
// siphons are separate anatomical structures, not holes painted in a texture.
function flutedClam() {
  const {point,sweep,egg,tube,finish}=sculpture();
  const wave=u=>cos(TAU*u*5+.21*sin(TAU*u*2));
  const end=u=>max(0,sin(PI*u))**.54;
  function edge(u,h,side) {
    const rib=wave(u),w=end(u);
    return [(.438*u-.219)*(.50+.50*h**.76),
      -.121+h*(.19+(.022*rib+.031)*w+.009*sin(TAU*u)),
      side*w*(.021+.093*sin(h*1.76)+.024*h*ridgeShade(rib))];
  }
  for(const side of [-1,1]) {
    sweep(18,62,(h,f)=>{
      const u=side===1?f:1-f,rib=wave(u),p=edge(u,h,side);
      p[2]+=side*.0023*end(u)*sin(h*6*TAU+.7*rib);
      point(p,enamel(u,h),1,h*h,.30+.68*h+.11*rib,.76);
    },false);
    // Thin flanges characteristic of the species grow from each shell rib.
    for(let j=1;j<5;j++) {
      const h=.135+j*.157;
      sweep(3,59,(v,f)=>{
        const u=side===1?f:1-f,q=edge(u,h+.048*v,side);
        const flare=(.02+.98*max(0,.5+.5*wave(u))**1.7)*end(u);
        q[2]+=side*mix(-.003,.024*flare,v);
        q[1]+=.009*v*flare;
        point(q,enamel(u,.12+.81*v),1,h*h,.65+.35*v,.71);
      },false);
    }
    sweep(12,68,(v,f)=>{
      const u=side===1?1-f:f,w=end(u),p=edge(u,1,side);
      p[0]*=1+.04*v;
      p[1]=mix(.097+.007*sin(7*u),p[1]+.011,v**1.34)+
        w*(.011*sin(PI*v)+.003*v*v*sin(41*PI*u));
      p[2]*=1.17*v;
      point(p,flesh(u,v),2,.14+.86*v,.8+.20*sin(PI*v),.2);
    },false);
    sweep(3,68,(v,f)=>{
      const u=side===1?f:1-f,w=end(u),p=edge(u,1,side);
      p[0]*=1+.04*v;p[2]*=1+.17*v;
      p[1]+=.011*v+.003*v*w*sin(41*PI*u)-.006*sin(PI*v);
      point(p,flesh(u,1-.15*v),2,.8+.2*v,.65+.2*v,.25);
    },false);
    for(let j=0;j<27;j++){
      const u=(j+1)/28,p=edge(u,1,side);
      p[0]*=1.034;p[1]+=.013+.003*end(u)*sin(41*PI*u);p[2]*=1.155;
      egg(p,[.0026,.0021,.0024],()=>ink(j%4?6:9),2,1,3,5,.17);
    }
  }
  for(const right of [false,true]){
    const x=right?.093:-.081,rx=right?.016:.035,rz=right?.014:.012;
    const y=right?.114:.117,raise=right?.023:.007;
    const rim=a=>[x+rx*cos(a),y+raise+.002*cos(5*a),rz*sin(a)];
    sweep(5,26,(u,v)=>{
      const [xx,yy,zz]=rim(-TAU*v),s=1.55-.55*u;
      point([x+(xx-x)*s,mix(.095,yy,u),zz*s],flesh(v,.22+.6*u),2,.24,.74+.2*u,.22);
    });
    sweep(3,26,(u,v)=>{
      const [xx,yy,zz]=rim(TAU*v);
      point([mix(xx,x,u),yy-.009*u,zz*(1-u)],ink(u===0?7:0),2,.24,.73,.38);
    });
    if(!right)for(let j=0;j<18;j++){
      const [xx,yy,zz]=rim(TAU*j/18);
      tube(t=>[mix(xx,x,.14*t),yy+.003*t,zz*(1-.5*t)],t=>.0016-.0012*t,()=>ink(5),2,4,2,()=>.24);
    }
  }
  return finish();
}

// The upper valve swings from the hinge (negative Z); the lower stays
// attached. A separate, inset band of soft tissue bridges the open lips.
const shells=[
  null,
  {hinge:-.098,width:.089,length:.199,gape:.024,depth:.034,ribs:84,base:.037},
  {hinge:-.066,width:.074,length:.139,gape:.020,depth:.016,ribs:90,base:.015},
  {hinge:-.064,width:.026,length:.132,gape:.006,depth:.020,ribs:42,base:.022},
  {hinge:-.071,width:.065,length:.151,gape:.021,depth:.032,ribs:84,base:.034}
];
function pairedValves(type) {
  const {point,sweep,tube,egg,finish}=sculpture();
  const {hinge,width,length,gape,depth,ribs,base}=shells[type];
  const scallop=type===2,pearl=type===1,mussel=type===3;
  function outline(u) {
    const a=(u-.5)*TAU,s=sin(a),c=cos(a);
    if(pearl){
      // Asymmetric ear, overlapping growth lips and ragged scaly perimeter.
      const flake=.04*sin(11*a)+.027*cos(18*a)+.019*cos(33*a);
      const ear=Math.exp(-((a+2.39)**2)*23);
      return [width*(-s*(1+.14*c+flake)+.31*ear+.09*(1+c)),
        hinge+length*(.5+.5*c)*(1+flake)-.023*ear,.003*sin(9*a+.5*cos(4*a))];
    }
    if(scallop){
      const t=sat((u-.06)/.88),b=(t-.5)*4.58,side=min(1,u/.06,(1-u)/.06);
      const rib=-cos(TAU*15*t);
      return [-width*sin(b)*side*(1+.028*rib),hinge+length*(.516+.484*cos(b))*
        side*(1+.017*rib),.0017*rib];
    }
    if(mussel){
      // A wedge-shaped umbo, straight ventral side and swollen back.
      return [width*(-s*(.90+.35*c)+.24*s*s),hinge+length*(.5+.5*c),.0007*s];
    }
    const pleat=sin(6*a+.85*sin(2*a));
    const tooth=2/PI*Math.asin(pleat);
    const waviness=.07*sin(5*a+.31)+.04*sin(9*a)+.027*cos(23*a);
    return [width*(-s*(.91+.26*c+waviness)+.24*c*s*s),
      hinge+length*(.5+.5*c)*(1+waviness),.017*tooth];
  }
  function valve(u,v,upper) {
    const [x,z,fold]=outline(u),h=sat((z-hinge)/length);
    const lobe=sqrt(h)*sin(PI*v)**.78;
    const natural=fold*v**1.4*min(1,h*3);
    const rise=upper?gape*h*v+depth*lobe*(scallop?.23:mussel?.97:.79):-depth*lobe;
    return [v*x,-.004+natural+rise,mix(hinge,z,v)];
  }
  for(const upper of [false,true]) {
    sweep(14,ribs,(v,f)=>{
      const u=upper?f:1-f,p=valve(u,v,upper);
      const textureU=scallop?sat((u-.06)/.88):u;
      point(p,enamel(textureU,v),upper?3:0,1,upper?.84+.15*v:.58+.18*v,
        mussel?.20:scallop?.45:.67);
    },false);
    // The thin free edge exposes nacre, then folds back under the shell.
    sweep(3,ribs,(v,f)=>{
      const u=upper?f:1-f,p=valve(u,1,upper);
      p[0]*=1-.046*v;p[2]=mix(p[2],hinge,.046*v);p[1]+=(upper?-1:1)*v*gape*(pearl?.20:.115);
      const uv=pearl?flesh(u,v):ink(mussel?12:13);
      point(p,uv,upper?3:0,1,.94,.17);
    },false);
  }
  sweep(5,ribs,(v,u)=>{
    const lo=valve(u,1,false),hi=valve(u,1,true),q=.961-.036*sin(PI*v);
    const p=[lo[0]*q,mix(lo[1],hi[1],v),mix(hinge,lo[2],q)];
    point(p,pearl?ink(v>.72?10:3):flesh(u,v),3,v,.33+.53*abs(2*v-1),.32);
  },false);

  if(pearl||mussel) {
    // Byssal threads spread into a fan of plaques on the actual substrate.
    const endZ=hinge*.53;
    for(let i=0;i<11;i++) {
      const a=TAU*i/11,b=width*(.63+.14*cos(3*a));
      tube(v=>[v*b*cos(a),mix(-.009,-base-.001,v),endZ+.23*length*v*sin(a)],
        v=>(mussel?.0008:.0012)*(v>.95?1.6:1),()=>ink(i%2?2:3),3,4);
    }
  }
  if(pearl) {
    // Scaly growth shelves, with the front edges breaking into uneven flakes.
    for(let i=0;i<5;i++) {
      const h=.33+i*.137;
      sweep(3,84,(v,u)=>{
        const f=.5+.37*cos(103*u+4*i)+.19*sin(35*u)+.25*cos(175*u+i);
        const q=h+.035*sin(37*u+1.2*i)+(.018+.047*f)*v;
        const p=valve(u,q,true);
        p[1]+=(-.001+(.0025+.005*f)*v)*sin(PI*u);
        point(p,enamel(u,.10+.72*v),3,1,.59+.41*v,.67);
      },false);
    }
    tube(v=>[mix(-.059,.057,v),-.004,hinge+.010],v=>.002+.005*sin(PI*v),
      ()=>ink(2),9,7);
  } else if(scallop) {
    for(const side of [-1,1]) {
      sweep(5,10,(v,u)=>{
        point([side*(.008+.033*u)*(1-.25*v),-.002+.002*sin(PI*u),
          hinge+.003+.031*v*(1-.28*u)],enamel(.33+.065*u,.15+.45*v),3,.48,.89,.58);
      },false);
    }
    for(let i=0;i<47;i++){
      const u=.124+.752*i/46,p=valve(u,1,false),a=4.15*(u-.5);
      const l=i%2?.007+.004*cos(i*4):.004;
      const tentacle=v=>[p[0]-(l*v-.003)*sin(a),p[1]+.004+.003*v,
        p[2]+(l*v-.003)*cos(a)];
      tube(tentacle,v=>.0013-.0009*v,()=>ink(i%2?8:9),3,4,3,()=>.38);
      if(i%2===0){
        const e=tentacle(1);
        egg(e,[.00165,.00165,.00165],()=>ink(7),3,.38,4,6,.14);
        egg([e[0],e[1]+.001,e[2]+.00043],[.0011,.0011,.0011],()=>ink(6),3,.38,3,5,.12);
      }
    }
  } else if(mussel) {
    // The green periostracum curls around the edge of both valves.
    for(const upper of [false,true]) {
      tube(t=>valve(.11+.78*t,1,upper),t=>.00025+.00084*sin(PI*t),()=>ink(12),
        32,5,upper?3:0,()=>1);
    }
  } else {
    // The attached valve is deep, with a broad cemented foot rather than
    // threads. Short lamellae radiate out along the upper comb.
    egg([0,-base+.007,-.008],[.029,.01,.035],()=>ink(2),0,0,6,14,.8);
    for(let i=0;i<3;i++)sweep(3,68,(v,u)=>{
      const p=valve(u,.42+i*.17+v*.048+.022*sin(32*u),true);
      p[1]+=(.005*v-.001)*sin(PI*u);
      point(p,enamel(u,.39+.605*v),3,1,.68+.3*v,.72);
    },false);
  }
  return finish();
}

function animate(type,t,base,out,clap=0){
  const {pos,links}=base,phase=t*(.61+.074*type)+type*1.79;
  const pulse=sin(phase)*.66+.34*sin(phase*2.32);
  const close=max(0,cos(phase*.62))**23;
  const hinge=shells[type]?.hinge;
  const angle=type===2&&clap!==0?clap:type===3?.009*pulse-.019*close:.018*pulse-.051*close;
  const c=cos(angle),s=sin(angle);
  for(let i=0,j=0;i<pos.length;i+=3,j+=2){
    const joint=links[j],w=links[j+1],x=pos[i],y=pos[i+1],z=pos[i+2];
    if(joint===1||joint===2) {
      const draw=w*(.017*pulse-.085*close);
      out[i+2]=z*(1+draw);
      out[i+1]=y+draw*.039+(joint===2?w*(.0025*sin(phase*2+28*x)-.006*close):0);
    } else if(joint===3) {
      // Rotate around a real hinge, interpolating the intervening gill tissue.
      out[i+1]=y+w*((y+.004)*(c-1)+(z-hinge)*s);
      out[i+2]=z+w*((z-hinge)*(c-1)-(y+.004)*s);
    }
  }
}

// A short jet-driven arc above the sand. The lead scallop turns as it
// swims; the secondary residents stay seated. Only the lift above the
// bed counts, not the opening of a valve while feeding.
function swimmingScallop(B,scene,terrain,spec,mesh,nodes,base) {
  const watch=createWatch('scallop'), rest=nodes[0].clone(), q=spec.object.rotationQuaternion.clone();
  const pins=pinVertices(base.pos,[
    [-.074,.008,.003],[.074,.008,.003],[0,.016,.072],[0,0,-.063],[0,.011,0]
  ]);
  const turn=B.Quaternion.Identity(), matrix=B.Matrix.Identity(), size=B.Vector3.One();
  // A small bed of shell grit. Ripples of ejected sand trace the take-off
  // even when the close-up lens follows the scallop rather than the floor.
  const grain=sculpture();
  for(let i=0;i<115;i++) {
    const a=i*2.39996,r=.038+.114*((i*43)%117)/117;
    const s=.00074+.0021*((i*29)%71)/71;
    const uv=ink([1,2,4,9,13][i%5]);
    grain.egg([sin(a)*r,-.0146,cos(a)*r],[s*1.5,s*.68,s],()=>uv,i+1,(i*73%113)/113,3,5,.84);
  }
  const grit=grain.finish(), fan=behaviorMesh(B,scene,'scallop-grit',grit,mesh.metadata.canvas);
  fan.mesh.position.copyFrom(rest);
  fan.mesh.rotationQuaternion=q.clone();
  let wasMoving=false;
  return (t,eye)=>{
    const d=eye?B.Vector3.Distance(eye,rest):Infinity;
    const b=watch(t,d,terrain.conditionId);
    const a=b.age, drift=b.condition==='current', dark=b.condition==='blackwater';
    const duration=drift?5.6:dark?3.9:4.5;
    const u=sat(a/duration), pulse=TAU*(drift?8:5)*u;
    const thrust=sin(pulse-.5*sin(pulse)), arc=sin(PI*u)**2;
    const lift=(drift?.207:dark?.112:.145)*arc*(.95+.05*thrust);
    b.active=lift>.046;
    b.pose=arc*(.82+.18*thrust);
    b.restY=rest.y;
    b.pins=pins;
    spec.behavior=b;
    fan.mesh.setEnabled(d<6);
    if(d<6){
      for(let i=0,j=0;i<grit.pos.length;i+=3,j+=2){
        const index=grit.links[j]-1,w=grit.links[j+1],angle=index*2.39996;
        const phase=sat((a-.58*w)/2.61), smoke=sin(PI*phase);
        const tail=index%4===0 ? 0 : smoke*(.39+.61*w);
        fan.pos[i]=grit.pos[i]+tail*(.032*sin(angle)+(drift?.093:.028));
        fan.pos[i+1]=grit.pos[i+1]+tail*(.081+.018*cos(angle));
        fan.pos[i+2]=grit.pos[i+2]+tail*.072*cos(angle);
      }
      fan.draw();
    }
    const moving=u>0 && u<1;
    if(!moving && !wasMoving)return 0;
    wasMoving=moving;
    const sweep=drift?.155:dark?.054:.084;
    const p=nodes[0];
    p.set(rest.x+sweep*arc,rest.y+lift,rest.z+arc*(.034+.044*cos(PI*u)));
    B.Quaternion.RotationYawPitchRollToRef(.64*arc,arc*(.34*cos(PI*u)+.082*thrust),
      arc*(.22*sin(TAU*u)+.09),turn);
    q.multiplyToRef(turn,spec.object.rotationQuaternion);
    spec.object.position.copyFrom(p);
    B.Matrix.ComposeToRef(size,spec.object.rotationQuaternion,p,matrix);
    matrix.copyToArray(mesh.metadata.matrices,0);
    mesh.thinInstanceBufferUpdated('matrix');
    return (.031+.147*thrust)*ease(arc*4);
  };
}

// Top surfaces sampled from the rendered terrace faces in terrain.js, not
// the much lower continuous sand height. Gradients use the same triangles.
// Wreck coordinates are relative to the ship's own axes and wall faces.
function stations(type,terrain) {
  const C=cos(.34),S=sin(.34);
  const ship=(x,y,z,scale,roll,yaw)=>({
    at:[35+x*C-z*S,y-37,-30+x*S+z*C],normal:[sin(yaw),0,cos(yaw)],scale,roll
  });
  const bed=(x,y,z,dx,dz,scale,roll)=>({at:[x,y,z],normal:[-dx,1,-dz],scale,roll});
  switch(type) {
    case 0:return [
      bed(-54,-12.845142,50.6,-.012278,.001366,1,.16),
      bed(-41.1,-12.20014,51.2,.098329,.046065,.81,-.48)
    ];
    case 1:return [
      ship(-1.53,7.57,5.28,1,-.35,-.34),
      ship(-1.72,7.47,5.28,.75,.58,-.34),
      ship(-1.35,7.68,5.28,.67,1.03,-.34)
    ];
    case 2:return [
      [-234.30,44,1,1.03],[-234.32,44.2,.71,2.49],[-234.48,43.91,.79,.28]
    ].map(([x,z,scale,roll])=>{
      const y=terrain.heightAt(x,z),d=.024;
      return bed(x,y,z,(terrain.heightAt(x+d,z)-y)/d,(terrain.heightAt(x,z+d)-y)/d,scale,roll);
    });
    case 3:return [
      [2.174,1.665,1,2.70],[2.218,1.596,.78,3.50],[2.151,1.734,.93,2.96],
      [2.217,1.816,.68,-2.47],[1.93,1.61,.86,2.23],[1.93,1.71,.72,-2.96]
    ].map(([y,z,scale,roll])=>ship(-.945,y,z,scale,roll,PI*.5-.34));
    case 4:return [
      bed(-57,-14.073609,44.3,.030194,.016721,1,.19),
      bed(-56.84,-14.067775,44.36,.030194,.016721,.72,-.8),
      bed(-57.11,-14.080966,44.18,.023725,.052016,.68,1.36)
    ];
  }
}

function attach(B,scene,terrain,spec,type) {
  const base=type===0?flutedClam():pairedValves(type);
  const homes=stations(type,terrain),height=shells[type]?.base??.117;
  const positions=base.pos.slice(),normals=new Float32Array(positions.length);
  const atlas=pigment(type),mesh=new B.Mesh(spec.name+' · living valves',scene);
  const matrices=new Float32Array(homes.length*16);
  const V=B.Vector3;
  const nodes=homes.map(({at,normal,scale,roll},i)=>{
    const n=V.FromArray(normal).normalize(),p=V.FromArray(at).add(n.scale(height*scale));
    const right=V.Cross(n,n.y===0?new V(0,-1,0):new V(0,0,1)).normalize();
    const front=V.Cross(right,n);
    const frame=B.Quaternion.RotationQuaternionFromAxis(right,n,front);
    const turn=B.Quaternion.RotationYawPitchRoll(roll,0,0);
    const q=frame.multiply(turn),size=new V(scale,scale,scale);
    B.Matrix.Compose(size,q,p).copyToArray(matrices,16*i);
    if(i===0){spec.object.position.copyFrom(p);spec.object.rotationQuaternion=q;}
    return p;
  });
  mesh.setVerticesData('position',positions,true);
  mesh.setVerticesData('normal',normals,true);
  mesh.setVerticesData('uv',base.uv);
  mesh.setVerticesData('dermis',base.skin,false,2);
  mesh.setIndices(base.idx);
  mesh.thinInstanceSetBuffer('matrix',type===2?matrices.subarray(0,16):matrices,16,type!==2);
  mesh.isPickable=false;
  mesh.alwaysSelectAsActiveMesh=true;
  mesh.doNotSyncBoundingInfo=true;
  mesh.metadata={wildlife:true,id:spec.id,skin:base.skin,matrices,count:nodes.length,canvas:atlas};
  if(!scene.metadata?.software && !(scene.getEngine() instanceof B.NullEngine))
    mesh.material=tissueMaterial(B,scene,spec.id,atlas);
  spec.meshes.push(mesh);
  const swim=type===2?swimmingScallop(B,scene,terrain,spec,mesh,nodes,base):null;
  // Do not animate the whole colony in lockstep with the swimmer: the
  // smaller fans should stay on the bed and continue filter-feeding.
  const seated=swim?behaviorMesh(B,scene,spec.id,base,atlas):null;
  if(seated) {
    const background=matrices.subarray(16);
    seated.mesh.thinInstanceSetBuffer('matrix',background,16,true);
    seated.mesh.metadata.matrices=background;
    spec.meshes.push(seated.mesh);
  }
  let stamp=-Infinity;
  function quality(lite) {
    const count=lite?Math.ceil(nodes.length*.65):nodes.length;
    mesh.thinInstanceCount=mesh.metadata.count=swim?1:count;
    if(seated)seated.mesh.thinInstanceCount=seated.mesh.metadata.count=count-1;
    spec.points=nodes.slice(0,count);
  }
  function update(t,eye,lite){
    const clap=swim?.(t,eye)??0;
    let d=eye?Infinity:0;
    if(eye)for(const p of spec.points)d=min(d,V.Distance(p,eye));
    const visible=d<(lite?32:39);
    mesh.setEnabled(visible);
    seated?.mesh.setEnabled(visible);
    const interval=d>8?.19:d>3?.09:lite?.04:.022;
    if(!visible||t===stamp||(t>stamp&&t-stamp<interval))return;
    stamp=t;
    animate(type,t,base,positions,clap);
    if(seated){animate(type,t+.78,base,seated.pos);seated.draw();}
    B.VertexData.ComputeNormals(positions,base.idx,normals,{useRightHandedSystem:true});
    mesh.updateVerticesData('position',positions,false,false);
    mesh.updateVerticesData('normal',normals,false,false);
  }
  return {quality,update};
}

export function buildShellfishWildlife(B,scene,terrain) {
  const specimens=records.map(info=>({
    ...info,benthic:true,object:new B.TransformNode(info.name,scene),meshes:[],points:[]
  }));
  const beds=specimens.map((s,i)=>attach(B,scene,terrain,s,i));
  let lite=false,time=0,view=null;
  function update(t,dt,camera) {
    time=t;view=camera;
    for(const bed of beds)bed.update(t,camera?.position,lite);
  }
  function setQuality(mode) {
    lite=mode==='lite';
    for(const bed of beds)bed.quality(lite);
    update(time,0,view);
  }
  setQuality('high');
  return {specimens,ready:Promise.resolve(),update,setQuality};
}
