/**
 * Pelagic · Outer reaches
 * Three original, metre-scale articulated models. Position, normal, pigment
 * and world transforms are shared by Babylon and the software renderer.
 */
import {bindWater, waterGLSL} from './water.js';
const {sin,cos,PI,hypot,abs,min,max,sqrt,pow}=Math, TAU=2*PI;
const sat=x=>min(1,max(0,x));
const lerp=(a,b,t)=>a+(b-a)*t;
const mix=(a,b,t)=>a.map((v,i)=>lerp(v,b[i],t));
const add=(a,b,s=1)=>a.map((v,i)=>v+s*b[i]);
const unit=v=>v.map(c=>c/(hypot(...v)||1));
const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a];
const catalog=[
  ['kelpfish','Giant kelpfish','Heterostichus rostratus','kelp',.35,
    'Watch the long dorsal fin ripple. A thin, blade-shaped body and mottled colours help this fish disappear among the kelp.'],
  ['reef-octopus','Day octopus','Octopus cyanea','caverns',.75,
    'Look for the horizontal pupils above the web of arms. Unlike many octopuses, this one hunts across the reef in daylight.'],
  ['vent-squat-lobster','Vent squat lobster','Munidopsis lauensis','smokers',.23,
    'Look between the long claws for a pointed snout. These pale crustaceans tuck their segmented tails beneath them on the rocks near deep-sea vents.']
];

// Each chart has a continuous dorsal/ventral skin, a fin or underside strip
// and a narrow palette for structures too small for the main UV islands.
const paint=[
  [21,17,22],[244,216,126],[255,255,242],[85,50,29],[185,127,53],[236,190,78],
  [242,221,179],[217,148,108],[131,47,32],[235,201,145],[211,189,150],[98,122,101],
  [255,226,181],[220,110,65],[161,70,42],[246,241,211]
];
const ink=i=>[(i+.5)/paint.length,.96875];
function makeAtlas(species) {
  const width=512,height=256,data=new Uint8ClampedArray(width*height*4);
  let seed=294052+species;
  function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
  for(let y=0,k=0;y<height;y++)for(let x=0;x<width;x++,k+=4) {
    const u=(x+.5)/width,v=y/175,d=v-.5;
    const grain=(rand()-.5)*23;
    let r,g,b;
    if(y>=240) {
      [r,g,b]=paint[x>>5];
    } else if(y>=176) {
      const v=(y-176)/64;
      if(species===0) {
        const ray=cos(198*u+2*v+sin(13*u)*1.5);
        const strength=25*ray+13*pow(max(0,ray),6)+grain;
        r=169+42*v+strength;g=127+52*v+strength;b=49+39*v+strength;
      } else if(species===1) {
        const band=cos(119*u+.5*sin(21*u))*9+grain+v*35;
        r=202+band;g=127+band;b=88+band;
      } else {
        const seam=pow(abs(cos(PI*u)),10)*103;
        r=249-seam*.24+grain;g=230-seam+grain;b=200-seam+grain;
      }
    } else if(species===0) {
      const wave=.5*sin(13*u+7*d)+.28*cos(30*u-11*d)+.22*cos(110*u+21*d+3*sin(26*u));
      const stripe=sin(46*u+cos(d*8)+wave*3.1+2*d);
      const lateral=1-sat(abs(d+.03+.055*sin(5*u)+wave*.03)*47);
      const scale=cos((x+(y>>3)%2*3)*.91+1.2*sin(y*.74))*.5+.5*cos(y*.74);
      const spot=pow(max(0,sin(121*u+3.2*wave)*cos(67*v+9*wave)),4);
      const tone=grain+34*wave+23*stripe+48*lateral-37*spot+10*scale;
      const belly=sat(v*1.4-.5);
      r=154+68*v+tone;g=121+72*v+tone;b=46+88*belly+tone*.8;
    } else if(species===1) {
      const lobe=sin(26*u+3*cos(15*v))+cos(40*v+6*sin(14*u));
      const cells=.45*sin(x*.14+sin(y*.19)*2)+.55*cos(y*.29+sin(x*.12)*3);
      const dots=pow(max(0,cos(x*.55+1.1*sin(y*.75))*sin(y*.57+1.8*cells)),4);
      const patch=sat((cells+.4*lobe-.65)*3);
      const tone=grain+19*lobe+18*cells+82*dots;
      r=182+27*patch+tone;g=78+78*patch+tone;b=48+83*patch+.87*tone;
    } else {
      const vein=sin(u*36+4*cos(v*7))*.53+.47*cos(39*v+3*sin(u*17));
      const edge=pow(abs(2*d),4);
      const tone=grain+19*vein+6*sin(x*.95+y*.26);
      r=236+tone;g=218+tone-58*edge;b=192+tone-75*edge;
    }
    data[k]=r;data[k+1]=g;data[k+2]=b;data[k+3]=255;
  }
  return {width,height,data};
}

// Sweeps use transported frames so whiskers, webbing and limb details all
// follow the same centre lines. The last two floats bind a pose group and
// its continuous weight; the shader never substitutes an animated sprite.
export function sculpture(){
  const xyz=[],uv=[],surface=[],links=[],indices=[];
  function point(p,st,pose=0,weight=0,ao=1,rough=.46) {
    xyz.push(...p);uv.push(...st);surface.push(ao,rough);links.push(pose,weight);
    return xyz.length/3-1;
  }
  function quad(a,b,c,d) {indices.push(a,b,c,a,c,d);}
  function sweep(n,m,fn,wrap=true) {
    const start=xyz.length/3,w=wrap?m:m+1;
    for(let i=0;i<=n;i++)for(let j=0;j<w;j++) {
      fn(i/n,j/m,i,j);
      if(!i||(!wrap&&j===m))continue;
      const a=start+(i-1)*w+j,b=a+(j===w-1?1-w:1);
      quad(a,b,b+w,a+w);
    }
  }
  function egg(center,r,chart,pose=0,weight=0,n=9,m=16,rough=.46) {
    sweep(n,m,(u,v)=>{
      const s=sin(PI*u),a=TAU*v,p=[center[0]+r[0]*s*sin(a),center[1]+r[1]*s*cos(a),center[2]+r[2]*cos(PI*u)];
      point(p,typeof chart==='function'?chart(u,v,p):ink(chart),pose,weight,.88+.12*cos(a)*s,rough);
    });
  }
  function tube(path,radius,chart,n=8,m=7,pose=0,weight=u=>u,ref=[0,1,0]) {
    let radial=ref,along,across,center,size;
    sweep(n,m,(u,v,i,j)=>{
      if(!j) {
        center=path(u);size=radius(u);
        along=unit(add(path(min(1,u+.002)),path(max(0,u-.002)),-1));
        across=cross(along,radial);
        if(hypot(...across)<.00001)across=cross(along,[1,0,0]);
        across=unit(across);radial=unit(cross(across,along));
      }
      const a=TAU*v;
      const p=add(add(center,radial,size*cos(a)),across,size*sin(a));
      point(p,typeof chart==='function'?chart(u,v,p):ink(chart),pose,weight(u),.86+.14*cos(a));
    });
  }
  const finish=()=>({
    pos:new Float32Array(xyz),uv:new Float32Array(uv),skin:new Float32Array(surface),
    links:new Float32Array(links),idx:new Uint16Array(indices)
  });
  return {point,sweep,egg,tube,finish};
}

function kelpfish(){
  const {point,sweep,egg,tube,finish}=sculpture();
  // Profile from pointed lips through the long, compressed trunk to the
  // narrow caudal peduncle. Each pair measures half-height and half-width.
  const back=[.004,.023,.044,.053,.056,.055,.053,.05,.047,.042,.036,.03,.024,.016,.012];
  const width=[.003,.012,.022,.028,.03,.029,.027,.024,.021,.018,.016,.014,.011,.008,.006];
  const profile=(a,u)=>{const s=sat(u)*(a.length-1),i=s|0;return lerp(a[i],a[min(a.length-1,i+1)],s-i);};
  const axis=u=>.007*cos(4.5*u)-.003*sin(9*u);
  const z=u=>.305-.508*u;
  sweep(42,20,(u,v)=>{
    const a=TAU*v;
    point([profile(width,u)*sin(a),axis(u)+profile(back,u)*cos(a),z(u)],
      [.006+.988*u,.340-.329*cos(a)],0,0,.9+.1*cos(a));
  });
  // The dorsal and anal fins carry many individually scalloped rays.
  for(const side of [1,-1])sweep(side===1?62:38,5,(u,v,i)=>{
    const t=lerp(side===1?.122:.414,.98,u),root=profile(back,t);
    const spike=(i%2?.83:1)*(.68+.31*sin(PI*u))*pow(sin(PI*u),.32);
    const h=(side===1?.030:.021)*spike*(1+.21*sin(11.4*u));
    point([v*.003*sin(10*u),axis(t)+side*(root*.89+v*h),z(t)-.032*v],
      [.02+.96*u,.709+.19*v],1,v,.72+.28*v);
  },false);
  sweep(22,6,(u,v)=>{
    const h=2*u-1,span=.077+.034*pow(abs(h),1.7);
    point([.003*v*sin(u*6),axis(.98)+h*(.011+.042*v),-.192-v*span],
      [.028+.94*u,.72+.19*v],1,v);
  },false);
  for(const side of [-1,1]) {
    sweep(14,5,(u,v)=>{
      const reach=.61+.39*sin(PI*u);
      point([side*(.028+.050*v*reach),.001+.018*(u-.5)-v*(.053-.060*u),.193-.082*v*reach],
        [.13+.45*u,.715+.19*v],2,v,.84+.16*v);
    },false);
    tube(u=>[side*(.0007+.012*u),.004-.007*u,z(.076*u)],u=>.0015*(1-.54*u),0,7,4);
    tube(u=>[side*(.022+.009*sin(PI*u)),.037-.065*u,.215-.025*sin(PI*u)],()=>.0014,3,10,4);
    const eye=[side*.019,.021,.245];
    egg(eye,[.009,.0125,.0127],3);
    egg(add(eye,[side*.004,0,0]),[.007,.011,.011],1);
    egg(add(eye,[side*.007,0,.001]),[.006,.0078,.0078],0,0,0,8,12,.14);
    egg(add(eye,[side*.012,.003,.002]),[.0015,.002,.002],2,0,0,4,6);
  }
  return finish();
}

function dayOctopus() {
  const {point,sweep,egg,tube,finish}=sculpture();
  // The front of the head is mapped across its full breadth to avoid a
  // pinched pole between the eyes. The mantle keeps its longitudinal UVs.
  const tissue=(u,v,p)=>[sat(.5+2.11*p[0]+p[2]*.17),.31+.27*sin(7.08*p[1]+p[2])];
  // Soft pear-shaped mantle, flared head, raised brow folds and two
  // horizontal pupil slits. A small angled funnel projects below one eye.
  sweep(24,38,(u,v)=>{
    const a=TAU*v,s=sin(PI*u),q=cos(PI*u);
    const r=s*(.165-.023*q+.004*sin(21*a)*sin(29*u)+.009*cos(10*u));
    const p=[r*sin(a),.127-.095*q+1.09*r*cos(a),-.123+.277*q];
    point(p,[.013+.974*u,.342-.33*cos(a)*s],1,sat(.37-.63*q),.88+.12*cos(a),.55);
  });
  egg([0,.039,.111],[.163,.146,.135],tissue,0,0,16,28);
  for(const side of [-1,1]) {
    egg([.117*side,.114,.145],[.082,.078,.078],tissue,0,0,12,20);
    egg([.143*side,.129,.184],[.050,.04,.041],3);
    egg([.147*side,.13,.189],[.046,.036,.039],5,0,0,10,18,.23);
    egg([.157*side,.131,.209],[.035,.009,.022],0,0,0,8,16,.1);
    egg([.162*side,.14,.226],[.005,.004,.004],2,0,0,4,7);
    tube(u=>[side*(.118+.051*sin(PI*u)),.14+.035*sin(PI*u),.233-.099*u],
      u=>.012+.012*sin(PI*u),tissue,12,7);
    for(let i=0;i<3;i++) {
      const x=.091+.025*i;
      tube(u=>[side*(x+.014*u),.169+.024*(1+i%2)*u,.14-.026*i+.021*u],
        u=>.022*(1-u)+.001,tissue,5,7);
    }
  }
  tube(u=>[-.091-.061*u,-.032-.029*u,.055+.114*u],
    u=>.038-.019*u,7,10,10);
  egg([-.151,-.061,.168],[.015,.016,.011],3,0,0,5,10);
  // Each individual arm has its own arc, reach, curl and travelling wave.
  // Pairwise, a continuous skin membrane joins the first third of each arm.
  function arm(i,u) {
    const angle=(i+.4)*TAU/8;
    const side=sin(i*4.13),flex=cos(i*1.93);
    const roll=pow(sat((u-.50)*2),1.7)*(2.35+side*.88);
    const spread=.078+u*(.405+.132*flex)+sin(roll)*.074;
    const a=angle+.16*sin(5.45*u+i)*u+.145*side+sin(roll)*.24*flex;
    return [sin(a)*spread,.017-.655*u+.17*side*u+.191*(1-cos(roll)),
      .087+cos(a)*spread+.144*u*u];
  }
  const radius=u=>.064*pow(1-u,.86)+.0024;
  for(let i=0;i<8;i++) {
    const a=(i+.4)*TAU/8,dir=[sin(a),0,cos(a)];
    const path=u=>arm(i,u);
    tube(path,radius,(u,v)=>cos(TAU*v)<-.52?[.02+.94*u,.76+.12*abs(sin(TAU*v))]:
      [.012+.97*u,.34+.30*sin(TAU*v)],26,10,2,u=>u,dir);
    // Suckers are small open funnels, seated on the same joint as the arm.
    for(let j=0;j<9;j++)for(const side of [-1,1]) {
      const u=.30+.067*j+.012*side,c=path(u),r=radius(u);
      const tangent=unit(add(path(u+.002),path(u-.002),-1));
      const across=unit(cross(tangent,dir)),bottom=unit(cross(tangent,across));
      const axis=unit(add(bottom,across,side*.4));
      const edge=unit(cross(axis,tangent));
      const at=add(c,axis,r*.88);
      sweep(3,7,(v,w,k)=>{
        const h=[0,.34,.36,.13][k]*r,size=[.28,.388,.22,.18][k]*r;
        point(add(add(add(at,axis,h),tangent,size*sin(w*TAU)),edge,size*cos(w*TAU)),
          ink([7,6,12,8][k]),2,u,k===3?.55:.94);
      });
    }
    sweep(7,6,(u,v)=>{
      const f=u*(.39-.096*sin(v*PI));
      const p=mix(arm(i,f),arm((i+1)%8,f),v);
      const bow=.046*(1-u*.82);
      point([p[0]+sin(a+v*PI/4)*bow,p[1]+bow*.44,p[2]+cos(a+v*PI/4)*bow],
        [.08+.8*u,.16+.42*v],2,f,.75+.22*u);
    },false);
  }
  return finish();
}

function squatLobster() {
  const {egg,tube,sweep,point,finish}=sculpture();
  const shell=(u,v)=>[.013+.974*u,.34-.32*cos(TAU*v)*sin(PI*u)];
  const band=(u,v)=>[.012+.975*u,.722+.18*(.5+.5*cos(TAU*v))];
  const limb=(p,q,a,b,group=0,start=0,span=1)=>
    tube(u=>mix(p,q,u),u=>lerp(a,b,u)*(1+.12*sin(PI*u)),band,6,7,group,u=>start+span*u);
  egg([0,0,.003],[.058,.038,.076],shell,0,0,15,22);
  // The abdomen folds under the body, unlike the straight tail of a lobster.
  for(let j=0;j<5;j++) {
    const a=.25+j*.42;
    egg([0,-.015+.023*cos(a),-.048-.053*sin(a)],
      [.050-.003*j,.022,.018],band,0,0,7,14);
  }
  for(const side of [-1,1]) {
    const p=(x,y,z)=>[side*x,y,z];
    const eye=p(.024,.023,.069);
    limb(p(.017,.014,.054),eye,.008,.009);
    egg(eye,[.010,.008,.009],10,0,0,7,10);
    egg(p(.026,.026,.074),[.005,.004,.005],3,0,0,6,9,.18);
    egg(p(.026,.028,.078),[.002,.002,.002],2,0,0,4,6);
    // Subtle grooves where the branchial plates meet the carapace.
    for(let k=0;k<2;k++)tube(u=>{
      const x=.006+.037*u,z=.034-k*.052-.016*sin(u*PI)+.014*u;
      return p(x,.0379*sqrt(max(.001,1-(x/.058)**2-((z-.003)/.076)**2)),z);
    },u=>.0013*sin(PI*u),10,10,4);
    limb(p(.018,.025,.071),p(.014,.037,.09),.005,.0003);
    for(let j=0;j<5;j++){
      const z=.037-j*.017;
      const x=.048+.008*sin(PI*j/5);
      limb(p(x,.011,z),p(x+.013,.016,z+.019),.006,.0004);
    }
    // Three pairs of jointed walking legs and a reduced tucked fifth pair.
    for(let j=0;j<3;j++){
      const z=.025-.036*j;
      const a=p(.041,-.006,z),b=p(.112-.009*j,.041-j*.009,z+.052-.045*j);
      const c=p(.153-.008*j,-.031,z+.055-.054*j),d=p(.166-.008*j,-.083,z+.031-.055*j);
      const foot=p(.157-.009*j,-.09,z+.017-.055*j);
      limb(a,b,.01,.008);
      limb(b,c,.008,.006);
      limb(c,d,.006,.0036);
      limb(d,foot,.004,.0003);
      egg(b,[.008,.008,.008],6,0,0,5,7);
    }
    limb(p(.034,-.009,-.065),p(.070,-.003,-.103),.006,.003);
    // Claws pivot from their shoulder. Tiny inward-facing teeth travel with
    // the pincers, while the longer second antenna sweeps independently.
    const base=p(.035,-.005,.039),elbow=p(.087,.014,.086);
    const wrist=p(.089,.002,.157),palm=p(.079,.004,.182),tip=p(.067,.007,.219);
    limb(base,elbow,.014,.011,1,0,.4);
    limb(elbow,wrist,.011,.012,1,.4,.46);
    limb(wrist,palm,.013,.015,1,.86,.14);
    egg(palm,[.017,.014,.022],band,1,1,8,12);
    limb(p(.086,.005,.189),tip,.008,.003,1,1,0);
    limb(p(.07,.004,.18),p(.053,.006,.214),.007,.002,2,0,1);
    for(let j=0;j<4;j++) {
      const f=j/4;
      limb(p(.079-.013*f,.005,.193+.021*f),p(.073-.013*f,.005,.196+.021*f),.002,.0005,1,1,0);
    }
    for(let j=0;j<2;j++)tube(u=>p(.022+.024*j+u*(.019+.082*j)+.03*sin(u*PI),
      .012+.062*sin(PI*.88*u),.068+(.092+.103*j)*u),u=>.0023-.00195*u,12,16,5,3);
  }
  sweep(8,9,(u,v)=>{
    point([.014*(1-u)*sin(TAU*v),.021+.006*cos(TAU*v)*(1-u)+.006*u,.047+.06*u],
      ink(6),0,0);
  });
  return finish();
}

const vertexSource=/* glsl */`
precision highp float;
attribute vec3 position,normal;
attribute vec2 uv,dermis;
uniform mat4 viewProjection;
#include<instancesDeclaration>
varying vec3 vP,vN;
varying vec2 vUV,vSkin;
void main() {
  #include<instancesVertex>
  vec4 p=finalWorld*vec4(position,1.);
  vP=p.xyz;vN=mat3(finalWorld)*normal;
  vUV=uv;vSkin=dermis;
  gl_Position=viewProjection*p;
}`;
const fragmentSource=/* glsl */`
precision highp float;
varying vec3 vP,vN;
varying vec2 vUV,vSkin;
uniform sampler2D pigment;
${waterGLSL}
void main() {
  vec3 n=vN*inversesqrt(max(dot(vN,vN),1.e-12));
  if(dot(wEye-vP,n)<0.)n=-n;
  vec3 tissue=texture2D(pigment,vUV).rgb;
  gl_FragColor=vec4(waterShade(tissue,n,vP,vSkin.y,vSkin.x),1.);
}`;
export function tissueMaterial(B,scene,id,atlas) {
  const mat=new B.ShaderMaterial(id+' / live tissue',scene,{vertexSource,fragmentSource},{
    attributes:['position','normal','uv','dermis'],uniforms:['world','viewProjection'],samplers:['pigment']
  });
  const skin=B.RawTexture.CreateRGBATexture(new Uint8Array(atlas.data.buffer),atlas.width,atlas.height,
    scene,true,false,B.Texture.TRILINEAR_SAMPLINGMODE);
  skin.wrapU=skin.wrapV=B.Texture.CLAMP_ADDRESSMODE;
  skin.anisotropicFilteringLevel=4;
  mat.setTexture('pigment',skin);
  mat.backFaceCulling=false;
  return bindWater(B,scene,mat);
}

function deform(type,t,base,p) {
  const {pos,links}=base;
  const kick=sin(2.25*t),jet=pow(.5+.5*kick,3);
  for(let j=0,k=0;j<p.length;j+=3,k+=2) {
    let x=pos[j],y=pos[j+1],z=pos[j+2];
    const group=links[k],w=links[k+1];
    if(type===0) {
      const a=6.1*t+6*z+.22*sin(1.31*t);
      const bend=sat((.211-z)*1.96);
      x+=.056*bend*bend*sin(a);
      if(group===1)x+=.004*w*sin(1.17*a);
      if(group===2)x+=Math.sign(x)*.015*w*cos(1.07*a);
    } else if(type===1) {
      if(group===1) {
        x*=1+w*(.037-.118*jet);
        z+=w*(.033*jet-.013);
        y+=w*.011*kick;
      } else if(group===2) {
        const a=2.02*t-4*w+2.3*x-1.8*z;
        const flex=.109*w*sin(a)+w*.15*jet;
        x+=flex*x+w*w*.041*cos(a*.72);
        z+=flex*(z-.08)+w*.071*sin(a*.81);
        y+=w*w*(.062*cos(a+.1)+.034*sin(3.2*t+7*x));
      }
    } else if(group>0) {
      const side=Math.sign(x),a=side*1.15+2.12*t;
      if(group===3) {
        x+=side*w*(.034*cos(a-w)+.019*sin(t*3.83+.58*z));
        y+=w*.038*sin(a-1.7*w);
      } else {
        const f=group===1?w:1;
        x+=f*side*.013*sin(a);
        y+=f*.012*cos(a*.67);
        z+=f*.009*cos(a);
        if(group===2)x+=side*w*.008*(.5+.5*sin(t*3.24+side));
      }
    }
    p[j]=x;p[j+1]=y;p[j+2]=z;
  }
}

// [x, y, z, scale, yaw]. The lead of each group sits near the arrival
// sightline. Further animals reward following the channel past the marker.
const habitats=[
  [
    [-232,-22.71,41.43,1,-.405],[-236,-23,38,.89,2.9],[-237,-23.8,41.5,.76,-.52],
    [-246,-26.2,35,.96,1.43],[-252,-27.4,32,.72,2.54],[-259,-28.1,28,.84,-.18],
    [-234.5,-20.9,42.2,.84,2.24],[-240,-25.2,35.6,.73,.82],[-245,-23.9,39.5,.87,1.97],
    [-253,-24.1,29.4,.71,-.73],[-263,-26,31.2,.95,.18],[-236,-18.7,44,.72,1.92]
  ],
  [[208,-52.23,-200,1,-.83],[228,-55.7,-210,.78,1.05]],
  [
    [89,-95.61,-263,1,-.54],[88.34,-95.6352,-262.62,.72,.95],
    [89.71,-95.6226,-263.41,.86,1.31],[89.63,-95.637,-262.60,.70,-1.16],
    [88.17,-95.6325,-263.47,.75,-.27],[89.08,-95.6433,-263.52,.63,2.24]
  ]
];

function buildColony(B,scene,type,spec,terrain) {
  const habitat=habitats[type],base=[kelpfish,dayOctopus,squatLobster][type]();
  const atlas=makeAtlas(type),positions=base.pos.slice(),normals=new Float32Array(positions.length);
  const matrices=new Float32Array(16*habitat.length),mesh=new B.Mesh(spec.name+' · outer reaches',scene);
  const nodes=habitat.map(()=>new B.Vector3());
  mesh.setVerticesData('position',positions,true);
  mesh.setVerticesData('normal',normals,true);
  mesh.setVerticesData('uv',base.uv);
  mesh.setVerticesData('dermis',base.skin,false,2);
  mesh.setIndices(base.idx);
  mesh.isPickable=false;
  mesh.alwaysSelectAsActiveMesh=true;
  mesh.doNotSyncBoundingInfo=true;
  mesh.thinInstanceSetBuffer('matrix',matrices,16,false);
  mesh.metadata={wildlife:true,id:spec.id,skin:base.skin,matrices,count:habitat.length,canvas:atlas};
  if(!scene.metadata?.software && !(scene.getEngine() instanceof B.NullEngine))
    mesh.material=tissueMaterial(B,scene,spec.id,atlas);
  spec.meshes.push(mesh);
  const rot=B.Quaternion.Identity(),size=new B.Vector3(),matrix=new B.Matrix();
  let stamp=-Infinity,active=habitat.length;
  function quality(lite) {
    active=lite?Math.ceil(.5*habitat.length):habitat.length;
    spec.points=nodes.slice(0,active);
    mesh.thinInstanceCount=mesh.metadata.count=active;
  }
  function update(t,eye,lite,reactions) {
    let distance=Infinity;
    for(let i=0;i<active;i++) {
      const [x,y,z,s,yaw]=habitat[i],at=nodes[i],f=i*4.31;
      let pitch=0,bank=0,heading=yaw;
      if(type===0) {
        const a=.58*t+f,swim=(i===0?.46:.98)*sin(a);
        at.set(x+sin(yaw)*swim+.14*sin(.43*t+f),y+.17*sin(a*.87),z+cos(yaw)*swim);
        pitch=.13*sin(.88*t+f)-.06;
        bank=.11*sin(.65*t+f);
        heading+=.24*sin(.88*t+f);
      } else if(type===1) {
        at.set(x+.32*sin(.45*t+f),y+.174*sin(.81*t+f)+.045*sin(2.25*t),
          z+.23*sin(.54*t+f));
        pitch=.07*sin(.72*t+f)-.055;
        bank=.10*cos(.52*t+f);
        heading+=.38*sin(.49*t+f);
      } else {
        // The colony rests on the basalt shelf with a top at -95.70 m.
        // Keep the feet planted while claws, antennae and pincers move.
        at.set(x,y,z);
      }
      if(terrain?.heightAt)at.y=max(at.y,terrain.heightAt(at.x,at.z)+spec.radius+.24);
      B.Quaternion.RotationYawPitchRollToRef(heading,pitch,bank,rot);
      if(reactions?.enabled)reactions.adjust(spec,at,rot,i);
      if(i===0) {
        spec.object.position.copyFrom(at);
        spec.object.rotationQuaternion.copyFrom(rot);
      }
      size.setAll(s);
      B.Matrix.ComposeToRef(size,rot,at,matrix);
      matrix.copyToArray(matrices,16*i);
      distance=min(distance,eye?B.Vector3.Distance(at,eye):0);
    }
    const near=distance<(lite?48:74);
    mesh.setEnabled(near);
    if(!near)return;
    mesh.thinInstanceBufferUpdated('matrix');
    const interval=distance>20?.10:distance>8?.05:lite?.035:0;
    if(stamp===t||(t>stamp&&t-stamp<interval))return;
    stamp=t;
    deform(type,t,base,positions);
    B.VertexData.ComputeNormals(positions,base.idx,normals,{useRightHandedSystem:true});
    mesh.updateVerticesData('position',positions,false,false);
    mesh.updateVerticesData('normal',normals,false,false);
  }
  return {quality,update};
}

export function buildExpansionWildlife(B,scene,terrain) {
  const specimens=catalog.map(([id,name,scientific,region,radius,description])=>{
    const object=new B.TransformNode(name,scene);
    object.rotationQuaternion=B.Quaternion.Identity();
    return {id,name,scientific,region,radius,description,object,meshes:[],points:[]};
  });
  const colonies=specimens.map((s,i)=>buildColony(B,scene,i,s,terrain));
  let lite=false,clock=0,cam=null;
  function update(t,dt,camera,reactions) {
    clock=t;cam=camera;
    for(const colony of colonies)colony.update(t,camera?.position,lite,reactions);
  }
  function setQuality(mode) {
    lite=mode==='lite';
    for(const colony of colonies)colony.quality(lite);
    update(clock,0,cam);
  }
  setQuality('high');
  return {specimens,update,setQuality,ready:Promise.resolve()};
}
