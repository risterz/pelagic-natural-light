/**
 * Pelagic / The Trench and Smoker Fields.
 * Four articulated species of the outer shelf. The living light belongs
 * only to the small organ below each flashlightfish eye. Elsewhere the
 * silvers, stripes and warm fins depend on the sun or the diver's lamp.
 */
import {sculpture, tissueMaterial} from './expansion-wildlife.js';
import {waterGLSL,bindWater} from './water.js';

const {sin,cos,sqrt,max,min,abs,PI,pow,hypot,sign}=Math;
const TAU=2*PI;
const sat=x=>max(0,min(1,x));
const mix=(a,b,t)=>a+(b-a)*t;
const items=[
  {id:'giant-oarfish',name:'Giant oarfish',scientific:'Regalecus glesne',
   region:'trench',radius:2.08,closeUp:[4.62,.17,.035],
   habitatHint:'Look left across the mouth of the trench for a long silver ribbon.',
   description:'Watch the red fin ripple from head to tail while the long silver body stays almost straight. Two slender pelvic rays trail beneath its chin.',
   icon:'M2 16L6 13L10 3L9 12L17 4L13 12L23 8L16 14Q27 13 35 21T58 27Q48 37 33 28Q20 18 11 21Q14 29 24 35Q11 31 8 22L3 21ZM6 16a1.3 1.3 0 1 0 2.6 0a1.3 1.3 0 1 0 -2.6 0Z'},
  {id:'flashlightfish',name:'Splitfin flashlightfish',scientific:'Anomalops katoptron',
   region:'trench',radius:.16,closeUp:[.69,.052,0],
   habitatHint:'On the right side of the descent, look for blinking blue-green dots.',
   description:'The pale patch beneath each eye houses luminous bacteria. The fish can rotate it out of sight, sending blink signals through its school.',
   icon:'M1 21Q6 13 18 12L27 6L26 13L30 13L35 9L43 16L47 18L59 10L55 21L59 32L47 24L39 26L34 32L29 29L22 34L18 29Q6 29 1 21ZM9 17a3.1 3.1 0 1 0 6.2 0a3.1 3.1 0 1 0 -6.2 0ZM7 22Q12 21 17 23Q12 28 7 22Z'},
  {id:'john-dory',name:'John Dory',scientific:'Zeus faber',
   region:'smokers',radius:.36,closeUp:[1.08,.11,.024],
   habitatHint:'Search the cooler water to the right of the lobster ledge.',
   description:'Find the black thumbprint ringed in gold on each side. A John Dory can approach prey edge-on, then extend its jaws in a sudden lunge.',
   icon:'M2 21L10 14L17 11L17 1L20 10L25 2L24 10L32 2L29 10L39 4L34 12Q43 11 48 19L58 15L58 29L48 25Q43 32 37 33Q30 38 24 32L14 41L17 31L8 27ZM10 17a2.1 2.1 0 1 0 4.2 0a2.1 2.1 0 1 0 -4.2 0ZM22 21a5 5 0 1 0 10 0a5 5 0 1 0 -10 0Z'},
  {id:'bigfin-squid',name:'Bigfin reef squid',scientific:'Sepioteuthis lessoniana',
   region:'smokers',radius:.39,closeUp:[1.06,.20,0],
   habitatHint:'Look above the left rim of the vent field for a hovering group.',
   description:'The fins run almost the whole length of the mantle. Watch them undulate while the squid hovers, then look for its two longer feeding tentacles among the eight arms.',
   icon:'M58 20Q47 3 27 8Q20 10 24 16Q19 13 15 18Q9 16 3 8Q3 15 13 20L0 19L12 22Q7 25 2 23Q3 28 14 24Q11 30 3 31Q12 34 17 26Q20 29 24 26Q20 35 34 34Q52 33 58 20ZM16 21a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0 -5 0ZM28 13Q43 10 52 20Q42 13 28 15Z'}
];

// Each chart is a body UV island, a fin strip, and a 16-colour palette
// used by the eye, gill, filament and arm submeshes in the shared sculptor.
const palette=[
  [6,14,23],[224,178,92],[255,255,244],[54,62,69],
  [159,61,45],[245,82,55],[255,187,117],[252,221,166],
  [127,160,174],[194,224,235],[88,51,34],[249,230,169],
  [108,188,187],[156,90,65],[53,84,108],[128,255,246]
];
const tissue=(u,d)=>[.004+.992*u,(.5-.486*d)*.6875];
const fin=(u,v)=>[.012+.976*u,.698+.226*v];
function pigment(type){
  const width=type===0?1024:512,height=256,data=new Uint8ClampedArray(width*height*4);
  let seed=1684+type;
  for(let j=0,k=0;j<height;j++)for(let i=0;i<width;i++,k+=4){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const u=(i+.5)/width,v=(j+.5)/176,d=v-.5;
    const grain=(seed/4294967296-.5)*20;
    let r,g,b;
    if(j>=240){
      [r,g,b]=palette[Math.floor(u*16)];
    }else if(j>=176){
      const f=(j-176)/64;
      const rays=cos((type===0?1090:157)*u+sin(u*19)+f*2),rib=grain+rays*15+23*pow(max(0,rays),5);
      if(type===0){r=231+rib;g=60+f*58+rib;b=38+f*40+rib;}
      if(type===1){const edge=sat((f-.68)*5);r=40+162*edge+rib;g=68+175*edge+rib;b=81+161*edge+rib;}
      if(type===2){r=115+102*f+rib;g=96+97*f+rib;b=61+75*f+rib;}
      if(type===3){const irid=21*cos(f*18+u*4);r=142+rib+irid;g=176+rib+37*f;b=181+rib-irid+42*f;}
    }else if(type===0){
      // Mirror-bright flanks with irregular vertical bars and longitudinal ridges.
      const bar=sat((sin(112*u+1.7*sin(26*u)+.6*cos(v*8))-.76)*5);
      const spots=sat((cos(219*u+sin(17*v)+2*sin(u*53))*sin(v*19+2*sin(45*u))-.78)*8);
      const ribs=sin(v*55+sin(36*u)*.45);
      const shine=grain+10*ribs+21*(1-abs(d*2))-44*bar*(1-v)-106*spots*sat((.75-v)*4);
      r=170+54*v+shine;g=191+38*v+shine;b=196+35*v+shine;
    }else if(type===1){
      const row=(j>>3)%2,scales=6*cos(.58*i+row*PI)*cos(.72*j);
      const lateral=42*sat(1-abs(d+.031*sin(u*5))*48);
      const light=grain+scales+lateral+26*v;
      r=25+light;g=41+light;b=57+light;
    }else if(type===2){
      // A single dark ocellus lies inside two concentric golden rings.
      const radius=hypot((u-.492)*.495,(v-.504)*.302);
      const wave=sin(45*v+4*sin(11*u+2*v)+.5*sin(68*u+2*v));
      const scale=grain+18*wave+7*cos(199*u)*cos(v*101)+29*sin(2.2*v);
      r=168+scale+24*v;g=143+scale+47*v;b=73+scale+94*v;
      if(radius<.057){r=121+grain;g=86+grain;b=37+grain;}
      if(radius<.050){r=251+grain;g=227+grain;b=149+grain;}
      if(radius<.039){r=14+grain;g=24+grain;b=33+grain;}
    }else{
      const cell=cos(i*.48+sin(.12*j))*sin(j*.51+cos(i*.23));
      const mottle=cos(12*u+4*sin(17*v))+sin(41*u+8*v+cos(v*18));
      const spot=sat((cell+.08*mottle-.55)*3.1),cloud=grain+19*mottle;
      const silver=sat(1-abs(v-.60-.034*sin(u*6))*11)*66;
      r=190+cloud-62*spot+28*v;g=127+cloud-72*spot+79*v+silver;b=97+cloud-44*spot+112*v+silver;
    }
    data[k]=r;data[k+1]=g;data[k+2]=b;data[k+3]=255;
  }
  return {width,height,data};
}

// A separate pupil, iris, sclera and wet meniscus give a directional eye.
function eyes({egg},x,y,z,r,iris=1,facets=10){
  for(const side of [-1,1]){
    for(const [off,ry,rz,colour,shine] of [[0,1.12,1.12,3,.34],[.17,1,1,iris,.25],[.38,.73,.75,0,.10]]){
      egg([side*(x+off*r),y,z],[.53*r,ry*r,rz*r],colour,0,0,facets-3,facets,shine);
    }
    egg([side*(x+.835*r),y+.32*r,z+.24*r],[.083*r,.14*r,.13*r],2,0,0,4,5,.08);
  }
}
function profile(samples,u){
  const p=sat(u)*(samples.length-1),k=p|0;
  return mix(samples[k],samples[min(k+1,samples.length-1)],p-k);
}
function oarfish(){
  const s=sculpture(),{sweep,point,tube}=s;
  const z=u=>1.86-3.72*u;
  const brow=u=>sqrt(1-(1-sat(15*u))**2);
  const h=u=>.176*(.09+.91*brow(u))*(1-.91*u**1.36);
  const w=u=>.070*(.13+.87*brow(u))*(1-.96*u**.78);
  const y=u=>.028*sin(PI*u*1.4)+.044*(1-brow(u));
  sweep(94,16,(u,v)=>{
    const a=TAU*v;
    point([w(u)*sin(a),y(u)+h(u)*cos(a),z(u)],tissue(u,cos(a)),0,0,.91+.09*cos(a),.19);
  });
  // A travelling wave runs along the fin, not the whole spine. The red
  // leading rays and two longer pelvic paddles flex at independent rates.
  sweep(224,5,(u,v,i)=>{
    const f=.03+.969*u;
    const crest=(.103+.022*(i%2))*(1-.79*u)*min(1,u*110);
    point([0,y(f)+h(f)*.92+v*crest,z(f)-v*.024],fin(u,v),1,v,.85+.15*v);
  },false);
  for(let j=0;j<10;j++){
    const f=.033+.0064*j,len=.64-.027*j+.068*sin(j*3.6);
    tube(u=>[.018*sin(u*5+j)*u,y(f)+h(f)*.91+len*(u-.34*u*u),
      z(f)-(.42+.052*j)*u*u-.03*u],u=>.010*(1-.6*u)+.009*pow(max(0,sin(PI*(u-.77)/.23)),3),
      j%2?5:6,16,5,2);
  }
  for(const d of [-1,1]){
    tube(u=>[d*(.026+.126*u+.026*sin(u*4)),.015-.215*u-.42*sin(PI*u*.83),
      1.56-.98*u*u],u=>.009-.005*u+.025*pow(sat((u-.77)*4),2)*sin(PI*u),5,22,6,3);
    tube(u=>[d*(.052+.103*u),-.039-.17*u,1.60-.29*u],
      u=>.024*(1-u)+.004,9,7,6,3);
    tube(u=>[d*(.032+.032*sin(PI*u)),.157-.298*u,1.55-.04*sin(PI*u)],()=>.007,14,11,5);
    tube(u=>[d*(.001+.051*sqrt(u)),.041-.057*u,1.863-.123*u],()=>.008,3,8,5);
    tube(u=>[d*(.002+.052*sqrt(u)),.028-.059*u,1.861-.121*u],u=>.011-.004*u,9,8,5);
    tube(u=>[d*(.031+.033*sin(PI*u)),.143-.281*u,1.538-.047*sin(PI*u)],()=>.006,9,10,5);
  }
  eyes(s,.052,.057,1.702,.049,9,15);
  return s.finish();
}

function flashlight(){
  const s=sculpture(),{sweep,point,egg}=s;
  const shape=[.09,.64,.91,1,.98,.94,.85,.76,.58,.37,.23,.20];
  const z=u=>.142-.226*u,h=u=>.0375*profile(shape,u);
  sweep(13,10,(u,v)=>{
    const a=TAU*v;
    point([.48*h(u)*sin(a),h(u)*cos(a),z(u)],tissue(u,cos(a)),0,0,.95,.34);
  });
  for(const [start,end,side,span] of [[.26,.48,1,.024],[.54,.91,1,.019],[.56,.9,-1,.015]]){
    sweep(8,3,(u,v)=>{
      const f=mix(start,end,u);
      point([0,side*(h(f)*.82+span*v*sqrt(sin(PI*u))*(1.25-.5*u)),z(f)-.027*v],
        fin(u,v),1,v);
    },false);
  }
  for(const d of [-1,1]){
    sweep(6,4,(u,v)=>{
      point([0,d*u*(.007+.03*v),-.082-v*(.028+.032*u*u)],fin(u,v),1,v);
    },false);
    sweep(5,2,(u,v)=>{
      point([d*(.014+.018*v),.01-.02*u-.012*v,.07-.058*v*(.6+.4*sin(PI*u))],fin(u,v),2,v);
    },false);
    // An actual subocular light organ rolls beneath the cheek to blink.
    egg([d*.0154,-.011,.105],[.0065,.0068,.018],15,3,1,5,9,.22);
  }
  eyes(s,.0138,.008,.104,.0128,12,8);
  return s.finish();
}

function johnDory(){
  const s=sculpture(),{sweep,point,tube}=s;
  const shape=[.045,.32,.57,.76,.93,1,.99,.99,.97,.9,.77,.6,.34,.17,.15];
  const z=u=>.297-.494*u,h=u=>.148*profile(shape,u),y=u=>.037*(1-sat(u*4.4));
  sweep(36,22,(u,v)=>{
    const a=TAU*v;
    point([.294*h(u)*sin(a),y(u)+h(u)*cos(a),z(u)],tissue(u,(y(u)+h(u)*cos(a))/.155),0,0,.91+.09*cos(a),.27);
  });
  for(let i=0;i<10;i++){
    const f=.243+.033*i,length=.132-.009*i+.02*sin(2.46*i);
    tube(u=>[.002*sin(i+u*5),h(f)*.90+length*(1.52*u-.55*u*u),z(f)-u*u*(.056+.009*i)],
      u=>.0045*(1-u)+.00055,i%3===0?3:11,11,5,2);
  }
  for(const d of [-1,1]){
    sweep(37,4,(u,v,i)=>{
      const f=mix(d>0?.49:.38,.925,u);
      const span=(.035+.008*(i%2))*(sin(PI*u)**.38);
      point([0,d*(.91*h(f)+v*span),z(f)-.043*v],fin(u,v),1,v);
    },false);
    sweep(12,5,(u,v)=>{
      point([0,d*u*(.021+.039*v),-.192-v*(.095-.01*u*u+.003*sin(u*28))],fin(u,v),1,v);
    },false);
    sweep(12,5,(u,v)=>{
      point([d*(.036+.067*v),-.006-.025*u-.065*v*u,.124-.108*v*(.55+.45*sin(PI*u))],fin(u,v),3,v);
    },false);
    tube(u=>[d*(.015+.031*u),-.084-.119*u,.134-.143*u*u],u=>.008*(1-u)+.001,3,11,5,2);
    tube(u=>[d*(.016+.025*sin(PI*u)),.089-.202*u,.155-.043*sin(PI*u)],()=>.0028,10,14,5);
    tube(u=>[d*(.001+.031*u),.043-.089*u,.298-.097*u],u=>.0046-.003*u,3,9,5);
  }
  eyes(s,.028,.061,.177,.023,11,13);
  return s.finish();
}

function squid(){
  const s=sculpture(),{sweep,point,tube,egg}=s;
  const z=u=>.062-.369*u;
  const mantle=u=>.084*(.79+.28*sin(PI*u))*sqrt(max(.001,1-u**3.6));
  sweep(24,19,(u,v)=>{
    const a=TAU*v,h=mantle(u);
    point([h*sin(a),.872*h*cos(a),z(u)],tissue(u,cos(a)),1,u,.94+.06*cos(a),.28);
  });
  // The broad paired fins fringe nearly the full length of the mantle.
  for(const d of [-1,1]){
    sweep(42,6,(u,v)=>{
      const high=sin(PI*u)**.62;
      const reach=mantle(u)*.75+.10*v*high;
      point([d*reach,.006*sin(7*u)*v,z(u)-.012*v*high],fin(u,v),2,v,.9+.10*v,.31);
    },false);
  }
  egg([0,.002,.083],[.069,.056,.072],(u,v)=>tissue(.26+.2*u,.81*sin(PI*u)*cos(TAU*v)),0,0,12,17,.33);
  eyes(s,.060,.006,.100,.032,12,13);
  tube(u=>[0,-.05-.019*u,.09-.069*u],u=>.018-.006*u,7,6,8);
  // Eight tapered arms; paired longer tentacles terminate in broad clubs.
  for(let i=0;i<10;i++){
    const arm=i<8,a=arm?i*PI/4:i===8?-.93:.93;
    const x=sin(a),y=cos(a),len=arm?.14+.042*sin(i*3.35):.245;
    tube(u=>[(.034+.034*u-.012*sin(PI*u)+.016*sin(7*u+a)*u)*x,
      (.029+.009*u)*y-.037*u*u+.017*sin(4*u+i)*u,.119+len*u],
      u=>arm?.014*(1-.9*u):.006+.007*sat((u-.65)*5)*sin(PI*(u-.65)/.35),
      (u,v)=>cos(TAU*v)<-.65?[.72,.967]:tissue(.19+.63*u,.62*cos(TAU*v)),10,6,3);
  }
  return s.finish();
}

// Only the subocular patch has an emissive response. Its occlusion is real
// geometry shared with CPU rendering, not a sprite pasted over the scene.
function lightOrganMaterial(B,scene,atlas){
  const vertexSource=`
    precision highp float;
    attribute vec3 position,normal;
    attribute vec2 uv,dermis;
    uniform mat4 viewProjection;
    #include<instancesDeclaration>
    varying vec3 vP,vN;
    varying vec2 vUV,vSkin;
    void main(){
      #include<instancesVertex>
      vec4 p=finalWorld*vec4(position,1.);
      vP=p.xyz;vN=mat3(finalWorld)*normal;
      vUV=uv;vSkin=dermis;
      gl_Position=viewProjection*p;
    }`;
  const fragmentSource=`
    precision highp float;
    varying vec3 vP,vN;
    varying vec2 vUV,vSkin;
    uniform sampler2D pigment;
    ${waterGLSL}
    void main(){
      vec3 n=vN*inversesqrt(max(dot(vN,vN),1.e-12));
      if(dot(wEye-vP,n)<0.)n=-n;
      vec3 tissue=texture2D(pigment,vUV).rgb;
      vec3 light=vec3(.105,.71,.62)*step(.94,vUV.y)*step(.94,vUV.x);
      gl_FragColor=vec4(waterShadeGlow(tissue,n,vP,vSkin.y,vSkin.x,light),1.);
    }`;
  const mat=new B.ShaderMaterial('Anomalops / living light',scene,{vertexSource,fragmentSource},{
    attributes:['position','normal','uv','dermis'],uniforms:['world','viewProjection'],samplers:['pigment']
  });
  const skin=B.RawTexture.CreateRGBATexture(new Uint8Array(atlas.data.buffer),atlas.width,atlas.height,
    scene,true,false,B.Texture.TRILINEAR_SAMPLINGMODE);
  skin.wrapU=skin.wrapV=B.Texture.CLAMP_ADDRESSMODE;
  mat.setTexture('pigment',skin);
  mat.backFaceCulling=false;
  return bindWater(B,scene,mat);
}

function flex(type,t,base,p){
  const {pos,links}=base;
  const cover=sat(2.4*cos(5.4*t+.44*sin(1.91*t))-.46);
  const pulse=pow(.5+.5*sin(2.66*t),5);
  const snap=pow(.5+.5*sin(t*1.06),23);
  for(let j=0,k=0;j<pos.length;j+=3,k+=2){
    let x=pos[j],y=pos[j+1],z=pos[j+2];
    const joint=links[k],w=links[k+1];
    if(type===0){
      const f=sat((1.86-z)/3.72);
      x+=.095*f*f*sin(1.6*t+2.34*z);
      y+=.057*f*sin(t*.92+1.9*z);
      if(joint===1){
        x+=.057*w*sin(t*8.1+z*9.7);
        y-=.016*w*cos(t*8.1+z*9.7);
      }else if(joint===2){
        x+=.061*w*w*sin(3.1*t+z*4);
        y+=.036*w*sin(2.3*t+z*4);
      }else if(joint===3){
        x+=.092*w*w*sin(t*2.33+z*2.39);
        y+=.038*w*w*cos(t*2.11+z*3);
      }
    }else if(type===1){
      const f=sat((.075-z)*4.64);
      x+=.027*f*f*sin(t*10.35+z*22);
      if(joint===2)x+=sign(x)*w*.006*sin(t*8+z*17);
      if(joint===3)x*=1-.89*cover;
    }else if(type===2){
      const f=sat((.137-z)*2.37);
      x+=.038*f*f*sin(5.4*t+z*10);
      if(joint===1)x+=.009*w*sin(6.1*t+z*19);
      if(joint===2)x+=.015*w*w*sin(3.8*t+z*21);
      if(joint===3){x+=sign(x)*w*.016*sin(t*4.9);y+=.021*w*cos(t*4.9);}
      if(z>.206)z+=.037*snap*sat((z-.206)*11);
    }else{
      if(joint===1){
        x*=1-.12*pulse*w;y*=1-.11*pulse*w;
      }else if(joint===2){
        y+=.039*w*sin(7.7*t+z*31);
        x*=1-.053*pulse;
      }else if(joint===3){
        x+=w*w*(.013*sin(3*t+14*z)+.45*x*sin(t*2.13+z*10));
        y+=.019*w*w*sin(t*2.9+17*z+7*x);
        z+=.026*w*pulse;
      }
    }
    p[j]=x;p[j+1]=y;p[j+2]=z;
  }
}

// Independent shoals intersect the northbound channel at different depths.
// [x, y, z, count, bearing, scale]. A real location is never removed by
// choosing Lite: that mode thins local shoals, not the encounter map.
const grounds=[
  [[70.15,-67.56,-113.5,1,1.12,1],[73,-82,-193,1,-1.48,.79]],
  [[71.5,-65.45,-108.2,17,-2.06,1],[65,-69.1,-142,13,.62,.83],
   [72.8,-73.2,-168,12,-1.92,.97],[80.8,-80.35,-217,16,1.35,.87],
   [75.6,-84.1,-243,11,-2.18,.84],[109,-76.91,-306,13,2.12,.92],
   [-37,-53.4,-254,12,-.62,.96],[141,-51.65,-172,10,1.78,.91],
   [-196,-63.1,-262,14,.98,.86],[267,-60.8,-293,11,-1.24,1]],
  [[86.1,-90.75,-256.12,1,-2.05,1],[70.2,-98.8,-268,1,.68,.86],
   [92,-105,-303,1,2,.82],[103,-86.1,-228,1,2.32,.87],
   [74,-77.2,-151,1,-.75,.97],[62,-81.8,-180,1,1.7,.89],
   [44,-67.1,-204,1,.93,.96],[123,-63.8,-207,1,-1.3,.83],
   [154,-64.4,-273,1,.52,.99],[202,-68,-290,1,2.1,.92],
   [286,-65,-246,1,-1.15,.87],[-237,-59,-271,1,-1.4,.94],
   [-112,-55,-212,1,2,.92],[-54,-63,-295,1,1.65,.88]],
  [[84.2,-89.55,-256.89,5,1.04,1],[80.5,-83.2,-234,3,2.65,.96],
   [103,-72.8,-210,4,1.21,.92],[69.12,-72.5,-187,3,-1.3,.87],
   [121,-89.64,-283,4,-1.08,.82],[184,-58,-240,3,-.5,.96],
   [257,-58.9,-272,4,.78,.78],[-1,-59.5,-248,3,-1.29,.81],
   [-164,-54.66,-283,5,.28,.9],[-282,-49.7,-212,3,2,.83]]
];

function tracks(B,type,terrain,radius,phases){
  const tracks=[];
  for(const [cx,cy,cz,count,yaw,scale] of grounds[type]){
    const space=type===3?1.13:.64;
    for(let j=0;j<count;j++){
      const lead=j===0,phase=tracks.length%phases;
      const wave=j*2.3999632,spread=lead?0:space*(.84+.41*sqrt(j));
      const side=spread*cos(wave),drop=.83*spread*sin(wave);
      const behind=lead?0:space*(1+.25*j+.28*cos(wave));
      const x=cx+side*sin(yaw)+behind*.48,z=cz+side*cos(yaw)-behind*.88;
      const s=scale*(lead?1:.82+.155*sin(j*1.73));
      // Lift only the affected track, ahead of time, so that a ridge or
      // vent can never make a moving animal bounce through the terrain.
      const reach=radius*s+[1.64,.98,.78,.90][type];
      let floor=-Infinity;
      if(terrain?.heightAt){
        for(const dx of [-reach,0,reach])for(const dz of [-reach,0,reach]){
          floor=max(floor,terrain.heightAt(x+dx,z+dz)+1.6);
        }
      }
      for(const box of terrain?.obstacles||[]){
        if(box.min.x>x+reach||box.max.x<x-reach||box.min.z>z+reach||box.max.z<z-reach)continue;
        floor=max(floor,box.max.y+.32);
      }
      tracks.push({x,y:max(cy+drop,floor+reach),z,yaw,s,phase,
        rand:tracks.length*3.874,at:new B.Vector3(),lite:lead||j%2===0});
    }
  }
  return tracks;
}

function move(type,t,m,rot,B){
  const {x,y,z,yaw,rand,at}=m;
  let heading=yaw,bank=0,pitch=0;
  if(type===0){
    const a=.28*t+rand,f=sin(a);
    at.set(x+1.06*f,y+.61*sin(.31*t+rand)+.16*f,z+.53*f+.22*cos(.28*t));
    pitch=-.44-.32*sin(t*.192+rand);
    heading+=.17*sin(t*.237+rand);
    bank=.06*sin(.47*t);
  }else if(type===1){
    const a=.77*t+rand*.049,b=.95*t+rand;
    const cruise=.37*sin(a)+.24*sin(b);
    at.set(x+cruise*sin(yaw)+.13*cos(b),y+.23*sin(b)+.15*sin(1.24*a),
      z+cruise*cos(yaw)+.18*cos(a));
    heading+=.44*cos(a)+.18*sin(b);
    pitch=.21*sin(b);
    bank=.16*cos(1.62*a)+.09*sin(b);
  }else if(type===2){
    const a=.69*t+rand,flinch=pow(.5+.5*sin(1.06*t),15);
    const cruise=.31*sin(a)+.112*flinch;
    at.set(x+cruise*sin(yaw)+.094*sin(.5*a),y+.112*sin(.77*t+rand),z+cruise*cos(yaw));
    bank=.069*sin(a);pitch=.13*cos(a*1.61)-.07;
    heading+=.32*sin(.42*t+rand);
  }else{
    const a=.62*t+rand*.016,b=.85*t+rand;
    const jet=pow(.5+.5*sin((t+.67*m.phase)*2.66),5);
    const cruise=.27*sin(a)+.19*cos(b)-.103*jet;
    at.set(x+cruise*sin(yaw),y+.183*sin(b)+.073*jet,z+cruise*cos(yaw)+.092*cos(a));
    pitch=.088*cos(b)+.061*jet;
    bank=.114*cos(a);
    heading+=.185*cos(a)+.18*sin(b);
  }
  B.Quaternion.RotationYawPitchRollToRef(heading,pitch,bank,rot);
}

function colony(B,scene,terrain,spec,type){
  const phases=[1,3,1,2][type],atlas=pigment(type);
  const base=[oarfish,flashlight,johnDory,squid][type]();
  const members=tracks(B,type,terrain,spec.radius,phases);
  const software=scene.metadata?.software||scene.getEngine() instanceof B.NullEngine;
  const material=software?null:type===1?lightOrganMaterial(B,scene,atlas):tissueMaterial(B,scene,spec.id,atlas);
  const draws=Array.from({length:phases},(_,i)=>{
    const capacity=members.filter(m=>m.phase===i).length;
    const matrices=new Float32Array(16*capacity),p=base.pos.slice(),n=new Float32Array(p.length);
    const mesh=new B.Mesh(spec.name+' / current '+(i+1),scene);
    mesh.setVerticesData('position',p,true);
    mesh.setVerticesData('normal',n,true);
    mesh.setVerticesData('uv',base.uv);
    mesh.setVerticesData('dermis',base.skin,false,2);
    mesh.setIndices(base.idx);
    mesh.thinInstanceSetBuffer('matrix',matrices,16,false);
    mesh.isPickable=false;
    mesh.alwaysSelectAsActiveMesh=true;
    mesh.doNotSyncBoundingInfo=true;
    mesh.metadata={id:spec.id,wildlife:true,skin:base.skin,canvas:atlas,matrices,
      count:capacity,radius:spec.radius+.1};
    if(material)mesh.material=material;
    spec.meshes.push(mesh);
    return {mesh,matrices,p,n,stamp:-Infinity,count:0};
  });
  const rot=B.Quaternion.Identity(),size=new B.Vector3(),matrix=new B.Matrix();
  let active=members;
  function quality(lite){
    active=lite?members.filter(m=>m.lite):members;
    spec.points=active.map(m=>m.at);
  }
  function update(t,eye,lite,reactions){
    // Keep real-world tracks alive for the compass and journal, but send
    // only the local part of each phase to the GPU and software rasterizer.
    const limit=lite?47*47:70*70;
    let distance=Infinity;
    for(const d of draws)d.count=0;
    for(const m of active){
      move(type,t,m,rot,B);
      if(reactions?.enabled)reactions.adjust(spec,m.at,rot,m.rand);
      if(m===active[0]){
        spec.object.position.copyFrom(m.at);
        spec.object.rotationQuaternion.copyFrom(rot);
      }
      const d2=eye?B.Vector3.DistanceSquared(m.at,eye):0;
      if(d2>limit)continue;
      distance=min(distance,d2);
      const d=draws[m.phase];
      size.setAll(m.s);
      B.Matrix.ComposeToRef(size,rot,m.at,matrix);
      matrix.copyToArray(d.matrices,16*d.count++);
    }
    distance=sqrt(distance);
    const interval=distance>25?.105:distance>9?.06:lite?.034:0;
    for(let i=0;i<phases;i++){
      const d=draws[i];
      d.mesh.setEnabled(d.count>0);
      d.mesh.thinInstanceCount=d.mesh.metadata.count=d.count;
      if(!d.count)continue;
      d.mesh.thinInstanceBufferUpdated('matrix');
      if(t===d.stamp||(t>d.stamp&&t-d.stamp<interval))continue;
      d.stamp=t;
      flex(type,t+i*(type===1?.379:.67),base,d.p);
      B.VertexData.ComputeNormals(d.p,base.idx,d.n,{useRightHandedSystem:true});
      d.mesh.updateVerticesData('position',d.p,false,false);
      d.mesh.updateVerticesData('normal',d.n,false,false);
    }
  }
  return {update,quality};
}

export function buildDeepWildlife(B,scene,terrain){
  const specimens=items.map(row=>{
    const object=new B.TransformNode(row.name,scene);
    object.rotationQuaternion=B.Quaternion.Identity();
    return {...row,object,points:[],meshes:[]};
  });
  const colonies=specimens.map((item,i)=>colony(B,scene,terrain,item,i));
  let clock=0,lite=false,cam=null;
  function update(t,dt,camera,reactions){
    clock=t;cam=camera;
    for(const c of colonies)c.update(t,camera?.position,lite,reactions);
  }
  function setQuality(mode){
    lite=mode==='lite';
    for(const c of colonies)c.quality(lite);
    update(clock,0,cam);
  }
  setQuality('high');
  return {specimens,ready:Promise.resolve(),update,setQuality};
}
