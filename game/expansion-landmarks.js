/**
 * Western forests and the two deep sites of Pelagic.
 *
 * The same metre-space mesh streams feed Babylon and the CPU rasterizer.
 * Stone reuses the shelf's triplanar substrate. Kelp, calcite and suspended
 * precipitate use the shared optical field, including the diver's lamp.
 */
import { Batch, col, generator, scale, add, sub, cross, unit, move, tint,
         nodule, makeObstacles, noise, fronds } from './terrain.js';
import { waterGLSL, bindWater } from './water.js';
import { habitatBendGLSL, currentAt } from './realism-habitats.js';

const {sin,cos,abs,sqrt,max,min,floor,hypot,PI} = Math;
const tau=2*PI, mix=(a,b,t)=>a+(b-a)*t, clamp=t=>min(1,max(0,t));
const pick=(rnd,choices)=>choices[floor(rnd(0,choices.length))];

// Each crystal has cloudy inclusions and distinct tip and shaft gradients,
// so the faces stay legible in the opaque CPU path as well as in WebGL.
const mineralShader = `
  vec3 ray=normalize(point-wEye);
  vec3 n=normalize(face);
  if(dot(n,ray)>0.) n=-n;
  float facing=max(0.,-dot(ray,n));
  float sheen=pow(1.-facing,3.);
  float grain=sin(17.*point.y+3.*point.x-7.*point.z);
  float band=smoothstep(.79,.98,grain)*.085;
  float glint=pow(max(0.,dot(n,normalize(wSun-ray))),36.);
  vec3 calcite=sqrt(max(tone.rgb,vec3(0.)));
  vec3 fill=vec3(.45,.79,.82)*(.038+.082*sheen+.15*glint+band*.38);
  vec3 c=waterShadeGlow(calcite+band,n,point,.14,tone.a,fill);
  gl_FragColor=vec4(c,.72+.23*sheen+.035*grain);
`;
const kelpShader=`
  vec3 ray=normalize(point-wEye);
  vec3 n=normalize(face);
  if(dot(n,ray)>0.) n=-n;
  float trans=max(0.,-dot(n,wSun));
  float rib=1.-smoothstep(.0,.14,abs(detail.x-1.));
  float ridge=sin(67.*point.y+14.*point.z+11.*point.x);
  vec3 blade=sqrt(max(tone.rgb,vec3(0.)))*(.94+.16*rib+.042*ridge);
  vec3 light=blade*vec3(1.12,.94,.55)*(.07+.21*trans);
  gl_FragColor=vec4(waterShadeGlow(blade,n,point,.64,tone.a,light),1.);
`;
const cloudShader=`
  float age=detail.z;
  vec2 uv=detail.xy;
  float soft=1.-smoothstep(.1,1.,dot(uv,uv));
  vec2 curl=point.xz*.33+uv*.72+vec2(0.,-wFrame.x*.063);
  float swirls=texture2D(wFilm,curl*.43).b;
  swirls+=.52*texture2D(wFilm,curl*1.38).b;
  float dust=smoothstep(.15,1.19,swirls);
  vec3 delta=point-wEye;
  float d=max(.01,length(delta));
  float tau=d*wFog.w;
  vec3 lit=vec3(.43,.45,.4)*wBeam(delta/d,d)*wLampGate(point)/(.94+.002*d*d);
  vec3 tint=sqrt(max(tone.rgb,vec3(0.)))*(.7+.34*dust);
  float alpha=soft*(.09+.32*dust)*(1.-age)*smoothstep(.3,3.,d)*exp(-tau*tau);
  gl_FragColor=vec4(tint+lit,alpha);
`;

function pelagicMaterial(B,scene,name,fragment,alpha=false,bend=false) {
  const varyings='\nvarying vec3 point;\nvarying vec3 face;\nvarying vec3 detail;\nvarying vec4 tone;\n';
  const sway=bend?'if (marine.y>.003) p.xz+=marine.y*habitatBend(p,wFrame.x);':'';
  const vertexSource='precision highp float;'+varyings+`
    attribute vec3 position;
    attribute vec3 normal;
    attribute vec3 marine;
    attribute vec4 color;
    uniform mat4 worldViewProjection;
    uniform vec4 wFrame;
    ${bend?habitatBendGLSL:''}
    void main(){
      vec3 p=position;
      `+sway+`
      point=p; face=normal; tone=color; detail=marine;
      gl_Position=worldViewProjection*vec4(p,1.);
    }`;
  const fragmentSource='precision highp float;'+varyings+waterGLSL+'\nvoid main(){'+fragment+'}';
  const material=new B.ShaderMaterial(name,scene,{vertexSource,fragmentSource},{
    attributes:['position','normal','color','marine'],uniforms:['worldViewProjection'],needAlphaBlending:alpha
  });
  material.backFaceCulling=false;
  if(alpha) {
    material.disableDepthWrite=true;
    material.alphaMode=B.Engine.ALPHA_COMBINE;
  }
  return bindWater(B,scene,material);
}

// The arch, shelves, and stacks are divided into neighbouring solids rather
// than blocking a rectangular volume over swimmable water. Positions are taken
// from the displaced mesh, not an idealised centreline.
function boxesFor(box) {
  return function surround(batch,ranges) {
    const p=batch.p;
    let ax=Infinity,ay=Infinity,az=Infinity,bx=-Infinity,by=-Infinity,bz=-Infinity;
    for(const [first,end] of ranges)for(let j=first;j<end;j+=3) {
      ax=min(ax,p[j]);ay=min(ay,p[j+1]);az=min(az,p[j+2]);
      bx=max(bx,p[j]);by=max(by,p[j+1]);bz=max(bz,p[j+2]);
    }
    box([(ax+bx)/2,(ay+by)/2,(az+bz)/2],(bx-ax)/2,(by-ay)/2,(bz-az)/2);
  };
}

// KELP CATHEDRAL -----------------------------------------------------------
// Each plant has its own attachment point, curved stipes, gas bladders and
// alternating serrated blades. Marine.y transmits the current up the stipe.
function blade(batch,root,theta,length,wide,baseFlow,ink,rnd,simple) {
  const phase=rnd(0,tau), curl=rnd(-1.2,1.5), droop=rnd(.35,1.05);
  const N=simple?5:8;
  let prev=-1;
  for(let i=0;i<=N;i++) {
    const f=i/N, angle=theta+curl*f*.59+sin(phase+6*f)*.1;
    const distance=length*f*(.91-.16*f);
    const y=length*(f*(.81-droop*f*.57)+.067*(sin(5*f+phase)-sin(phase)));
    const q=move(root,cos(angle)*distance,y,sin(angle)*distance);
    const twist=theta+PI/2+.72*sin(f*6+phase), roll=.71*sin(phase-6*f);
    const w=wide*(.035+sin(PI*f)**.7)*(.96+.19*sin(19*f+phase));
    const a=cos(twist)*cos(roll)*w, b=sin(roll)*w, c=sin(twist)*cos(roll)*w;
    const shade=scale(ink,.62+.54*f+.1*sin(phase+f*8));
    const flow=baseFlow+.44*f*f;
    const k=batch.point(move(q,-a,-b,-c),shade,.68,flow);
    if(!simple)batch.point(move(q,0,.33*w,0),scale(shade,1.31),1,flow);
    batch.point(move(q,a,b,c),scale(shade,.78),1.32,flow);
    if(i) {
      batch.quad(prev,k,k+1,prev+1);
      if(!simple)batch.quad(prev+1,k+1,k+2,prev+2);
    }
    prev=k;
  }
}

function stipe(b,base,length,yaw,lean,rnd,simple) {
  const phase=rnd(0,tau), width=rnd(.044,.081), N=max(6,floor(length/(simple?1.42:.95)));
  const count=simple?4:5, turn=rnd(1.9,2.9);
  const ink=col(pick(rnd,[0x9a9c3d,0x7d9832,0x7a8723,0xa79531,0x638139,0xb89d3e]));
  const stem=tint(ink,col(0x685621),.36);
  const curving=f=>move(base,
    cos(yaw)*lean*f + f*(.59*sin(9*f+phase)+1.04*sin(4*f+phase)),
    length*(f-.06*f**7),
    sin(yaw)*lean*f + f*(.84*cos(8*f+phase)+.51*cos(4*f)));
  let prev;
  for(let i=0;i<=N;i++) {
    const f=i/N,p=curving(f), current=.82*f;
    const start=b.p.length/3;
    const rad=width*(1.16-.54*f)*(1+.16*sin(i*3));
    const shade=scale(stem,.37+.83*sqrt(f));
    for(let j=0;j<count;j++) {
      const a=tau*j/count;
      b.point(move(p,rad*cos(a),0,rad*sin(a)),shade,1,current);
    }
    if(i)b.lathe(prev,start,count);
    prev=start;
    if(i<2 || rnd()<.1)continue;
    const angle=yaw+turn*i+.26*sin(phase+f*7);
    const len=rnd(1.05,2.87)*(.68+.36*sin(PI*f)+.12*f);
    const light=scale(ink,rnd(.74,1.37)*(.53+.56*sqrt(f)));
    const float=move(p,.16*cos(angle),.15,.16*sin(angle));
    if(!simple) {
      const seed=b.p.length/3;
      const center=tint(p,float,.55);
      b.point(p,stem,1,current);
      b.point(float,light,1,current);
      for(let j=0;j<4;j++) {
        const a=PI*j/2;
        b.point(move(center,.076*cos(a),0,.076*sin(a)),scale(light,1.39),1,current);
        const j0=seed+2+j,j1=seed+2+(j+1)%4;
        b.i.push(seed,j0,j1,seed+1,j1,j0);
      }
    }
    blade(b,simple?p:float,angle,len,rnd(.134,.255),current,light,rnd,simple);
    if(!simple&&rnd()<.31)blade(b,p,angle+2.81,len*.78,.165,current,scale(light,.78),rnd,true);
  }
}

function cathedral({heightAt,install,kelp}) {
  const rnd=generator(708123),ratios=1/hypot(21,9);
  // Axis passes through the arrival camera and the fish nursery. Uneven
  // spacing keeps the channel open without making two parallel rows.
  const site=(t,u)=>[-226+(-21*t-9*u)*ratios,44+(-9*t+21*u)*ratios];
  for(let strip=0;strip<5;strip++)for(const sign of [-1,1]) {
    const b=new Batch('Kelp Cathedral / stipes '+strip+':'+sign);
    const near=new Batch('Kelp Cathedral / tendrils '+strip+':'+sign);
    const roots=new Batch('Kelp Cathedral / holdfasts '+strip+':'+sign);
    for(let i=0;i<8;i++) {
      const t=-13+strip*15+rnd(0,15);
      const u=sign*(i===0?rnd(5.8,7.3):i<3?rnd(7.5,14):rnd(14.3,36));
      const [x,z]=site(t,u),bed=heightAt(x,z);
      const p=[x,bed-.08,z],h=rnd(.44,.91);
      nodule(roots,p,rnd(.91,1.65),h,rnd(.77,1.38),col(0x67735b),rnd,8);
      const base=move(p,0,h*.71,0);
      const length=min(-base[1]-1.6,rnd(18.1,36.5));
      const heading=rnd(0,tau);
      stipe(b,base,length,heading,rnd(1.05,3.42),rnd,i>=3);
      if(i<4||rnd()<.53)stipe(near,base,length*rnd(.48,.97),heading+2.82,rnd(1.1,3.1),rnd,true);
      for(let j=0;j<6;j++) {
        const theta=tau*j/6+rnd(-.23,.27);
        const end=move(p,cos(theta)*1.25,-.09,sin(theta)*1.02);
        const q=move(tint(base,end,.41),0,.12,0);
        roots.tube(base,q,.09,.063,col(0x786029),col(0x584f2a),4,1);
        roots.tube(q,end,.063,.025,col(0x584f2a),col(0x484321),4,1);
        const r=move(end,cos(theta)*rnd(.2,1.82),0,sin(theta)*rnd(.2,1.82));
        r[1]=heightAt(r[0],r[2])-.06;
        if(j%2===0)fronds(roots,r,rnd(.68,2.15),rnd,true);
        else nodule(roots,r,.53,rnd(.13,.51),.41,col(0x545e40),rnd,6);
      }
    }
    install(b,1,kelp,true);
    install(near,.62,kelp,true);
    install(roots,.77);
  }
}

// GLASS CAVERNS ------------------------------------------------------------
// The central axis is (+2,0,-1) through (226,-55,-209). The continuous
// inner vault, upper rock surface, and both broken portal rims share vertices.
// The passage below them is open at both ends, not a hollow painted on stone.
const cavern=(s,h,u)=>[226+(2*s+u)/sqrt(5),h,-209+(2*u-s)/sqrt(5)];

function geode(b,p,normal,length,rnd,surround) {
  const v=unit(normal), u=unit(cross(v,abs(v[1])>.81?[0,0,1]:[0,1,0])), w=cross(v,u);
  const origin=b.p.length,n=floor(rnd(6,12));
  const color=col(pick(rnd,[0x8ccabd,0xbce6d9,0xc4dcb5,0x96ccce,0xa4c6d2]));
  const clear=col(0xe9fff4),dark=col(0x335569);
  for(let i=0;i<n;i++) {
    const a=tau*i/n+rnd(-.27,.27), az=add(scale(u,cos(a)),scale(w,sin(a)));
    const q=i===0?0:rnd(.31,1);
    const axis=unit(add(v,scale(az,q*.86)));
    const base=add(p,scale(az,q*length*.195));
    const len=length*(i===0?1:rnd(.36,.9));
    const r=len*rnd(.088,.16),facet=rnd(0,tau);
    const tangent=unit(cross(axis,u)), bitangent=cross(axis,tangent);
    const apex=add(add(base,scale(axis,len)),scale(tangent,rnd(-.37,.37)*r));
    const row=[];
    for(let j=0;j<6;j++) {
      const t=j*tau/6+facet;
      const radius=add(scale(tangent,r*cos(t)),scale(bitangent,r*.91*sin(t)));
      row.push([add(add(base,scale(axis,-.16*len)),scale(radius,.7)),
                add(add(base,scale(axis,len*rnd(.72,.86))),radius)]);
    }
    for(let j=0;j<6;j++) {
      const [a0,a1]=row[j],[b0,b1]=row[(j+1)%6];
      const cf=scale(color,rnd(.44,1.1)), tip=tint(cf,clear,rnd(.32,.91));
      const k=b.point(a0,dark,1);
      b.point(b0,tint(cf,dark,.7),1);
      b.point(b1,cf,1,0,.009);
      b.point(a1,tint(cf,clear,.12),1,0,.009);
      b.quad(k,k+1,k+2,k+3);
      b.point(a1,tip,1,0,.009);
      b.point(b1,tip,1,0,.009);
      b.point(apex,clear,1,0,.009);
      b.i.push(k+4,k+5,k+6);
    }
  }
  surround(b,[[origin,b.p.length]]);
}

function glassCaverns({heightAt,install,crystal,surround}) {
  const rnd=generator(794234);
  const rock=new Batch('Glass Caverns / vaulted reef');
  const quartz=new Batch('Glass Caverns / calcite blades');
  const ore=new Batch('Glass Caverns / fractured face');
  const pale=col(0xb3b59e), slaty=col(0x46636c), sand=col(0xb1a983);
  const n=42, stations=33, seq=n+1;
  const profiles=[];
  for(let i=0;i<=stations;i++) {
    const t=i/stations,s=mix(-15.1,21.4,t);
    const outer=i===0||i===stations;
    const width=6.5+1.54*sin(PI*t)**2+.42*sin(.52*s);
    const height=10.05+2.14*sin(PI*t)**2+.32*cos(s*.42);
    const shift=.71*sin(s*.23);
    const profile=[];
    for(let side=0;side<2;side++) {
      profile.push(rock.p.length/3);
      for(let j=0;j<=n;j++) {
        const a=PI*clamp((j-7)/28)-PI/2;
        const edge=max(0,7-j,j-35)/7;
        const b=s*.35+3.8*a;
        const fluting=.24*cos(s*1.5+j*.46)+.39*cos(j*.77+s*.26)+rnd(-.28,.28);
        const r=width+side*(5.2+.41*sin(b)+.73*cos(j*.28-s*.41))+fluting;
        const u=shift+(r+edge*edge*(side?3.1:-.87))*sin(a);
        const y=-54.82+cos(a)*(height+side*(5.2+.89*sin(s*.47)+.62*sin(3*a)))+
          fluting+.33*cos(b)-edge*12.9;
        const along=s+(outer?.64*sin(j*.51)+.39*sin(j*.27)+rnd(-.34,.34):rnd(-.26,.26));
        const p=cavern(along,y,u),exposure=side?.98:outer?.88:.43+.09*cos(b);
        const seam=clamp(.43+.16*cos(y*3.4+.82*sin(s))+.38*noise(u*.41+s*.26,y*.22));
        rock.point(p,scale(tint(slaty,pale,seam),exposure*rnd(.74,1.21)));
        const k=rock.p.length/3-1;
        if(i&&j) {
          const l=profiles[i-1][side]+j;
          if(side)rock.quad(k-1,l-1,l,k);
          else rock.quad(l-1,k-1,k,l);
        }
      }
    }
    profiles.push(profile);
  }
  // Broken, scalloped annular rims. Never cap the tunnel opening itself.
  for(const i of [0,stations]) {
    const [inside,outside]=profiles[i], sign=i?1:-1;
    let previous=inside;
    for(let rim=1;rim<=5;rim++) {
      const k=rim===5?outside:rock.p.length/3;
      for(let j=0;j<=n;j++) {
        if(rim<5) {
          const t=rim/5, base=(inside+j)*3,top=(outside+j)*3;
          const p=tint(rock.p.slice(base,base+3),rock.p.slice(top,top+3),t);
          const extrude=sign*sin(PI*t)*(.52+.44*sin(j*.55)+rnd(.11,.66));
          const stone=tint(pale,slaty,noise(p[0]*.35,p[1]*.56));
          rock.point(move(p,extrude*.894,rnd(-.23,.23),-extrude*.447),scale(stone,rnd(.68,1.29)));
        }
        if(j) {
          if(i)rock.quad(k+j-1,k+j,previous+j,previous+j-1);
          else rock.quad(previous+j-1,previous+j,k+j,k+j-1);
        }
      }
      previous=k;
    }
  }
  // Group adjacent pairs of ribs. The collision envelope follows the curved
  // roof all the way through, so the viewer may swim under either arch.
  for(let i=0;i<stations;i+=3)for(let j=0;j<n;) {
    const lip=i===0||i+3===stations;
    const step=lip&&j>=12&&j<30?1:3;
    const ranges=[];
    for(let r=i;r<=i+3;r++)for(const start of profiles[r])
      ranges.push([3*(start+j),3*(start+j+step+1)]);
    if(lip) {
      const base=(stations+1)*seq*2+(i?4*seq:0);
      for(let q=0;q<4;q++)ranges.push([3*(base+q*seq+j),3*(base+q*seq+j+step+1)]);
    }
    surround(rock,ranges);
    j+=step;
  }
  // Mineral seams break through both ceilings and the two sidewalls.
  for(let i=0;i<=stations;i+=2) {
    const ring=profiles[i][0], nearMouth=i<4||i>29;
    for(const j of [floor(rnd(2,10)),floor(rnd(32,40)),floor(rnd(16,27))]) {
      const off=3*(ring+j);
      const p=rock.p.slice(off,off+3);
      const normal=j<12?[.31,.41,.82]:j>30?[-.53,.27,-.91]:[.04,-1,.23];
      geode(quartz,p,normal,rnd(.66,nearMouth?2.42:1.72),rnd,surround);
    }
  }
  for(const sign of [-1,1]) {
    // Shoulder shelves brace the arch against the seabed; the sheltered
    // region immediately in front of the aperture stays open for the octopus.
    for(let j=0;j<23;j++) {
      const s=rnd(-18,24), u=sign*rnd(12.2,18.5);
      const p=cavern(s,0,u),h=rnd(1.7,6.4);
      p[1]=heightAt(p[0],p[2])+h*.14;
      const start=ore.p.length;
      nodule(ore,p,rnd(1.45,3.8),h,rnd(1.46,3.83),tint(slaty,sand,rnd(.12,.73)),rnd,10);
      surround(ore,[[start,ore.p.length]]);
    }
    for(let j=0;j<14;j++) {
      const s=rnd(-19.5,24),u=sign*rnd(5.35,7.45);
      const p=cavern(s,0,u); p[1]=heightAt(p[0],p[2])-.14;
      geode(quartz,p,[-.22*sign,1,-.34*sign],rnd(1,3.8),rnd,surround);
    }
    for(let j=0;j<8;j++) {
      const s=j<4?-16.35:22.65,u=sign*(7.38+rnd(-.5,1.72));
      const p=cavern(s,-62+j%4*3.22,u);
      const start=ore.p.length;
      nodule(ore,p,rnd(1.62,2.26),2.13,rnd(1.49,2.18),tint(pale,slaty,rnd(.11,.8)),rnd,11);
      surround(ore,[[start,ore.p.length]]);
      const normal=unit([j<4?-.62:.62,.84,-sign*.43]);
      geode(quartz,add(p,scale(normal,1.29)),normal,rnd(1.41,2.84),rnd,surround);
    }
  }
  install(rock);
  install(ore);
  install(quartz,1,crystal);
}

// SMOKER FIELDS ------------------------------------------------------------
// Fluted sulphide chimneys with hollow throats, younger offshoots, ragged
// sulphur lips and thinner worm colonies at the cool margins of the flow.
function chimney(b,base,tip,r0,r1,rnd,surround) {
  const pale=col(0xdfc892),rust=col(0xac7247),black=col(0x172028);
  const slate=col(0x647378),salt=col(0xe5d6bc);
  const phase=rnd(0,tau), n=15, height=tip[1]-base[1];
  const N=max(6,3*floor(height/3));
  const slices=[];
  let last;
  for(let i=0;i<=N;i++) {
    const f=i/N, p=tint(base,tip,f),k=b.p.length/3;
    const radius=mix(r0,r1,f**.67)*(1+.118*sin(phase+f*23)+.081*cos(i*.88));
    const cx=radius*.14*sin(f*8+phase),cz=radius*.14*cos(f*13+phase);
    for(let j=0;j<n;j++) {
      const a=tau*j/n+phase;
      const lobe=.103*sin(a*4+f)+.139*cos(7*a-f*1.3)+rnd(-.049,.082);
      const r=radius*(1+lobe);
      const q=move(p,cx+r*cos(a),radius*(.067*cos(3*a)+rnd(-.08,.08)),cz+r*sin(a));
      const deposit=clamp(.41+.34*sin(7*a)+.19*cos(24*f)+.76*max(0,4*f-3));
      const rind=tint(tint(slate,rust,rnd(.1,.53)),pale,deposit**2*.83);
      b.point(q,scale(rind,rnd(.58,1.13)*(.79+.21*sin(a*5+f*2))));
    }
    if(i)b.lathe(last,k,n);
    slices.push(k);
    last=k;
  }
  for(const [r,drop,ink] of [[.91,.055,salt],[.64,-.02,rust],[.55,-.27,slate],[.03,-.78,black]]) {
    const k=b.p.length/3;
    for(let j=0;j<n;j++) {
      const l=3*(slices[N]+j);
      const p=tint(tip,b.p.slice(l,l+3),r);
      b.point(move(p,0,r1*drop,0),ink,0,0,r>.8?.009:0);
    }
    b.lathe(last,k,n); last=k;
  }
  for(let i=1;i<n-1;i++)b.i.push(last,last+i+1,last+i);
  for(let i=0;i<N;i+=3) {
    const end=i+3===N?b.p.length:3*(slices[i+3]+n);
    surround(b,[[3*slices[i],end]]);
  }
}

function wormBed(b,p,size,rnd,n=19) {
  for(let i=0;i<n;i++) {
    const a=i*2.4+sin(i*.71)*.54, radius=sqrt(i/n)*size*.98;
    const x=cos(a),z=sin(a),h=size*rnd(.65,1.59)*(1.1-i/n*.34);
    const w=size*rnd(.039,.082),r=radius*.32+h*.061;
    const base=move(p,radius*x,-.14*size,radius*z);
    const body=col(pick(rnd,[0xded8ba,0xd5b592,0xc6b7a1,0xf0debf]));
    const gill=col(pick(rnd,[0xdb3f2a,0xc82c20,0xfe7041,0xf03d1d]));
    const lip=col(0xf2ebd9),rimAngle=rnd(.1,tau);
    let last;
    for(const [f,rad,ink,flow] of [[0,.96,scale(body,.25),0],[.29,.77,scale(body,.68),0],
      [.84,.92,body,0],[.88,1.18,lip,0],[.92,.77,scale(gill,.61),.004],
      [1.04,1.35,gill,.013],[1.13,.19,tint(gill,lip,.31),.031]]) {
      const q=move(base,r*x*f*f,f*h,r*z*f*f);
      const k=b.p.length/3;
      for(let j=0;j<6;j++) {
        const a=tau*j/6+rimAngle;
        const flare=f>1?.73+.43*(j%2):1;
        b.point(move(q,rad*w*cos(a),f>1?w*.61*sin(a):0,rad*w*sin(a)*flare),
                scale(ink,j%2?.78:1),1,flow,f>.88?.008:0);
      }
      if(f)b.lathe(last,k,6);
      last=k;
    }
  }
}

function terrace(b,worms,heightAt,rnd,surround) {
  // The shallow ledge is a real observation shelf for the squat lobsters.
  // Its top remains horizontal and clear over the route of the animals.
  const top=[89,-95.7,-263];
  const rock=col(0x83684a),brine=col(0x575048);
  const n=24;
  chimney(b,[89,heightAt(89,-263)-1,-263],[89,-96.2,-263],2.55,1.08,rnd,surround);
  const first=b.p.length;
  let last;
  for(const [h,r,ink] of [[-2,.49,rock],[-.73,1.04,rock],[-.16,1.13,brine],[0,1,brine]]) {
    const k=b.p.length/3;
    for(let j=0;j<n;j++) {
      const a=tau*j/n,s=r*(1+.07*sin(5*a)+rnd(-.05,.06));
      b.point(move(top,2.17*s*cos(a),h,1.71*s*sin(a)),scale(ink,rnd(.71,1.06)));
    }
    if(last!==undefined)b.lathe(last,k,n);
    last=k;
  }
  const c=b.point(top,scale(brine,1.11));
  for(let j=0;j<n;j++)b.i.push(c,last+(j+1)%n,last+j);
  surround(b,[[first,b.p.length]]);
  for(const side of [-1,1]) {
    wormBed(worms,move(top,1.86*side,-.41,-.11*side),.36,rnd,16);
    wormBed(worms,move(top,.38*side,-.57,side*1.66),.48,rnd,19);
  }
}

function smokerFields({heightAt,install,surround}) {
  const rnd=generator(481187);
  const b=new Batch('Smoker Fields / black sulphide spires');
  const worms=new Batch('Smoker Fields / vestimentiferan beds');
  const apron=new Batch('Smoker Fields / hydrothermal apron');
  const sources=[];
  terrace(b,worms,heightAt,rnd,surround);
  // Forward and transverse coordinates, height and root radius. The centre
  // remains lower so there is a clear reading of the next layer of stacks.
  const towers=[[18.7,-6.3,21.7,2.3],[17.8,7.9,15.6,2.1],[26,3.6,13,2],
    [31,-3.2,17,2.3],[24,-13,11.6,2.36],[32,15,23,2.6],[29,-20,19,2.73],
    [42,2,22.2,2.4],[39,-12,25.4,2.8],[39,21,17.8,2.2],[16,17,9.8,1.6],
    [13,-14,8.3,1.9],[25,20,6.4,1.35],[46,13,12,1.94]];
  const slope=1/hypot(15,25);
  for(let i=0;i<towers.length;i++) {
    const [s,u,h,w]=towers[i];
    const x=83+(15*s+25*u)*slope,z=-253+(-25*s+15*u)*slope,y=heightAt(x,z);
    const phase=rnd(0,tau);
    for(let j=0;j<4;j++) {
      const a=phase+j*tau/3,r=j?w*rnd(.69,1.08):0;
      const spire=[x+r*cos(a),y-1.2,z+r*sin(a)];
      const top=move(spire,r*cos(a)*.31,h*(j?rnd(.41,.85):1),r*sin(a)*.37);
      const taper=w*(j?.62:1);
      chimney(b,spire,top,taper*1.33,taper*rnd(.28,.48),rnd,surround);
      if(!j || i<5&&j===2)sources.push({top,radius:taper*.31,h:rnd(8.1,14.5)});
      if(j) {
        const q=move(tint(spire,top,rnd(.36,.79)),.53*taper*cos(a),0,.58*taper*sin(a));
        const start=apron.p.length;
        nodule(apron,q,taper*.73,taper*.43,taper*.71,col(0x99907a),rnd,9);
        surround(apron,[[start,apron.p.length]]);
        if(i<7||j===1)wormBed(worms,move(q,.21*cos(a),taper*.28,.21*sin(a)),.72,rnd);
      }
    }
    for(let j=0;j<14;j++) {
      const a=rnd(0,tau),r=w*rnd(1.24,2.48);
      const p=[x+r*cos(a),0,z+r*sin(a)];
      p[1]=heightAt(p[0],p[2])-.09;
      const span=rnd(.53,1.32),h=span*rnd(.26,.76);
      nodule(apron,p,span,h,span*.93,col(pick(rnd,[0x45434a,0x5e695e,0x918570,0x535758])),rnd,7);
      if(j%4===0)wormBed(worms,move(p,0,h*.63,0),span*.73,rnd,12);
    }
  }
  install(b);
  install(apron,.84);
  install(worms,.7);
  return sources;
}

// Advect new precipitate from each open throat. All particles have a real
// position and depth. The GPU draws soft, turbulent billows. On the CPU
// opaque fine floc replaces the alpha gradient to avoid covering the reef.
function precipitate(sources,ctx) {
  const {install,software,cloud}=ctx;
  const b=new Batch('Smoker Fields / drifting mineral plumes');
  const rnd=generator(7863947), count=software?536:28, motes=[];
  for(let i=0;i<sources.length;i++) {
    const {top,radius,h}=sources[i];
    const phase=rnd(0,tau);
    for(let j=0;j<count;j++) {
      const ink=i%4===1||i===0||i===2?col(0x9da79e):col(0x313b43);
      const shade=scale(ink,rnd(.44,1.65));
      const k=b.p.length/3;
      const f=j/count;
      const p=move(top,f*f*3.3,f*h,0);
      for(let q=0;q<4;q++) {
        const dx=q===0||q===3?-1:1,dy=q<2?-1:1;
        b.point(move(p,dx*.14,dy*.14,0),shade,software?1:dx,software?0:dy,0);
      }
      b.quad(k,k+1,k+2,k+3);
      const angle=rnd(0,tau);
      motes.push({top,radius,h,phase,offset:f,angle,spread:rnd(.09,.9),size:rnd(.46,1.1),
                  c:cos(angle),s:sin(angle)});
    }
  }
  const {mesh,p}=install(b,1,cloud,true);
  const marine=mesh.getVerticesData('marine');
  mesh.setVerticesData('position',p,true,3);
  if(!software)mesh.setVerticesData('marine',marine,true,3);
  mesh.alphaIndex=11;
  const flow={};
  return function rise(t,camera) {
    if(!mesh.isVisible)return;
    const w=camera?.getWorldMatrix?.().m;
    const rx=w?w[0]:1,ry=w?w[1]:0,rz=w?w[2]:0;
    const ux=w?w[4]:0,uy=w?w[5]:1,uz=w?w[6]:0;
    let k=0,source=null;
    for(const {top,radius,h,phase,offset,angle,spread,size,c,s} of motes) {
      // The hot material rises quickly. Its entrained flecks then trail
      // downstream; each chimney samples the same current as nearby fish.
      if(source!==top) {
        source=top;
        currentAt(top[0],top[1]+.5*h,top[2],t,flow);
      }
      const t0=offset+t*(.16+.019*size), age=t0-floor(t0),lift=age*h;
      const swirl=phase+.72*lift-t*1.1;
      const cone=radius*(.49+3.1*age);
      const d=cone*spread*(software?.68+.16*sin(2.2*swirl):.52);
      const x=top[0]+d*cos(angle+age*2)+.25*cone*sin(swirl)+flow.currentX*age*age*12.6;
      const y=top[1]+lift;
      const z=top[2]+d*sin(angle+age*2)+.21*cone*cos(1.14*swirl)+flow.currentZ*age*age*12.6;
      const r=size*(software?(.05+.073*radius)*(1-age)**.67:(.78*radius+age*1.98));
      for(let j=0;j<4;j++,k+=3) {
        // Small tapered flakes roll independently instead of revealing the
        // square corners of a sprite when the lamp crosses the current.
        const dx=software?r*(j===0?c:j===1?-.81*s:j===2?-c:.59*s):(j===0||j===3?-r:r);
        const dy=software?r*(j===0?s:j===1?.81*c:j===2?-s:-.59*c)*1.38:(j<2?-r:r);
        p[k]=x+dx*rx+dy*ux;
        p[k+1]=y+dx*ry+dy*uy;
        p[k+2]=z+dx*rz+dy*uz;
        if(!software)marine[k+2]=age;
      }
    }
    mesh.updateVerticesData('position',p);
    if(!software)mesh.updateVerticesData('marine',marine);
  };
}

export function buildExpansionLandmarks(B,scene,terrain) {
  const {list:obstacles,box}=makeObstacles(B);
  const patches=[],group=new B.TransformNode('Outer shelf / coast and rift',scene);
  const shelf=terrain.meshes?.[0]||scene.meshes.find(m=>m.metadata?.natural);
  const material=shelf?.material,atlas=shelf?.metadata?.natural,software=!!scene.metadata?.software;
  const kelp=pelagicMaterial(B,scene,'Kelp / backlit olive',kelpShader,false,true);
  const crystal=pelagicMaterial(B,scene,'Calcite / microfractures',mineralShader,true);
  const cloud=pelagicMaterial(B,scene,'Smokers / precipitate',cloudShader,true);
  function install(batch,range=1,surface=material,tidal=false) {
    const patch=batch.mesh(B,scene,surface,atlas),{mesh,c}=patch;
    mesh.setVerticesData('color',c,false,4);
    mesh.metadata.tidal=tidal;
    mesh.parent=group;
    mesh.computeWorldMatrix(true);
    mesh.freezeWorldMatrix();
    const bounds=mesh.getBoundingInfo().boundingBox;
    patches.push({mesh,range,lo:bounds.minimumWorld,hi:bounds.maximumWorld});
    return patch;
  }
  const ctx={heightAt:terrain.heightAt,software,kelp,crystal,cloud,install,surround:boxesFor(box)};
  cathedral(ctx);
  glassCaverns(ctx);
  const rise=precipitate(smokerFields(ctx),ctx);
  let lite=false;
  function setQuality(mode) { lite=mode==='lite'||mode==='low'; }
  function update(t,dt,camera) {
    if(camera?.position) {
      const p=camera.position, radius=min(106,max(55,2.14/(scene.fogMode?scene.fogDensity:.025)));
      for(const {mesh,lo,hi,range} of patches) {
        const reach=radius*range*(lite?(range<1?.76:.9):1)+2;
        const dx=max(0,lo.x-p.x,p.x-hi.x),dy=max(0,lo.y-p.y,p.y-hi.y),dz=max(0,lo.z-p.z,p.z-hi.z);
        mesh.isVisible=dx*dx+dy*dy+dz*dz<reach*reach;
      }
    }
    rise(t,camera);
  }
  function dispose() {
    group.dispose(false,false);
    for(const mat of [kelp,crystal,cloud])mat.dispose(false,false);
  }
  return {obstacles,meshes:patches.map(p=>p.mesh),setQuality,update,dispose};
}

