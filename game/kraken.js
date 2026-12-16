/**
 * The animal beyond the soundings. Local units are metres, with the eyes
 * facing +Z. One solid surface stream carries both the relief of the arms
 * and the small organs on them; no sprites or camera-facing geometry.
 */
import {sculpture} from './expansion-wildlife.js';
import {waterGLSL,bindWater} from './water.js';
const {sin,cos,PI,sqrt,min,max,abs,pow,hypot,atan2}=Math, TAU=PI*2;
const clamp=v=>min(1,max(0,v));
const ink=i=>[(i+.5)/8,.875];
const light=i=>[(i+.5)/8,.96875];
const skin=(u,v)=>[.02+.96*clamp(u),.012+.602*clamp(v)];

// Seeded reflected pigment coordinates, common to the three original giants.
// Texture work happens once in rest space; the pattern travels with each skin.
export function tissueNoise(seed) {
  const grid=new Float32Array(65536);
  for(let i=0;i<grid.length;i++){
    seed=(Math.imul(1664525,seed)+1013904223)>>>0;
    grid[i]=seed/4294967296;
  }
  return (x,y)=>{
    const a=Math.floor(x),b=Math.floor(y);
    let u=x-a,v=y-b;u*=u*(3-2*u);v*=v*(3-2*v);
    const i=a&255,j=(a+1)&255,m=(b&255)<<8,n=((b+1)&255)<<8;
    const p=grid[m+i]+u*(grid[m+j]-grid[m+i]);
    return p+v*(grid[n+i]+u*(grid[n+j]-grid[n+i])-p);
  };
}

// Chromatophore islands sit above cloudy purple muscle, separated by thin
// bands of reflective pale leucophores. Vary cell spacing and wall width.
function chromatophores() {
  const width=1024,height=512,data=new Uint8ClampedArray(width*height*4);
  const swatches=[
    [3,6,11],[11,17,24],[43,35,47],[99,76,72],
    [166,136,120],[56,46,52],[46,50,61],[78,84,96],
    [42,22,11],[168,79,21],[221,143,63],[139,163,155],
    [16,54,65],[30,89,97],[57,121,124],[86,127,141]
  ];
  const noise=tissueNoise(3823);
  for(let j=0,k=0;j<height;j++) for(let i=0;i<width;i++,k+=4) {
    let r,g,b;
    if(j>=480 && i<384) {
      // A polar iris: radial stromal strands, limbal shadow, moist lower rim.
      const a=(i-1.5)*TAU/380,v=(j-481)/29;
      const q=noise(.17*i,v*2),f=noise(.69*i+2.3*q,v*3);
      const vessel=clamp(1-16*abs(noise(.058*i+q,v*2)-.46));
      const corona=clamp(1-7*abs(v-.17-.06*q));
      const tone=(.21+.63*q+.42*f-.4*vessel-.21*sin(a)+.24*corona)
        *clamp((1-v)*3.9)*clamp(v*13);
      r=6+123*tone;g=11+87*tone;b=13+41*tone+14*f;
    } else if(j>=416) {
      [r,g,b]=swatches[(i>>7)+(j>=480?8:0)];
    } else {
      const x=i*.5,y=j*.5;
      const cloud=noise(.019*x,.032*y),fold=noise(.046*x+cloud*2,.068*y);
      const grain=noise(1.57*x,1.63*y);
      const cell=noise(.36*x+1.3*fold,.39*y+cloud);
      const islands=clamp(4.6*(fold-.28)+.86*(cell-.51));
      const speck=clamp((cell+.27*grain-.78)*5.5);
      const pores=clamp((.26-cell)*6);
      const scar=clamp(1-13*abs(noise(x*.081+fold*2,y*.149+cloud)-.36));
      let m=33+40*cloud+15*(grain-.5)+10*(cell-.5)+37*speck-16*pores+23*scar-19*islands;
      if(j>=320){
        const q=(j-320)/96;
        const fibre=q*138+6*noise(.012*x,8*q)+4*cloud;
        const ridge=clamp(1-4*abs(sin(fibre*.55)));
        m+=9*sin(fibre)+28*ridge+33*(1-abs(2*q-1));
      }
      r=1.08*m+22*islands;g=.92*m+8*fold;b=.96*m+14+14*cloud;
    }
    data[k]=r;data[k+1]=g;data[k+2]=b;data[k+3]=255;
  }
  return {width,height,data};
}

// Each arm has a unique resting curl and foreshortening, including the two
// high, long-reaching arms at the back. The viewer can swim underneath them.
const arcs=[
  [[-2.3,-.8,-.6],[-4.3,-.55,-1.2],[-6.6,.8,-2.3],[-8.3,3.9,-2.4],
   [-11.1,5.1,-1],[-13.7,4.7,1.4],[-16.5,5.6,3],[-17.3,7.6,2.8],
   [-16.2,8.4,2.4],[-15.5,7.5,2.2]],
  [[-2.65,-1.4,.43],[-5.2,-2.1,.55],[-7.5,-1.35,1.9],[-10.4,.7,3.6],
   [-13.5,.08,4.2],[-15.2,-2.2,3.8],[-17,-3.5,2.7],[-18.7,-2.8,1.7],[-19,-1,1]],
  [[-1.86,-1.9,1.42],[-3.1,-3.8,2.25],[-5.3,-5.2,4.1],[-8,-5.5,4.7],
   [-10.3,-4.2,5.7],[-10.1,-2.4,6.5],[-8.9,-2.5,6.85],[-8.6,-3.25,7.2]],
  [[-.56,-2.06,1.47],[-.97,-4.48,2.67],[-2.67,-6.55,4.38],[-5.67,-8.1,4.2],
   [-8.56,-7.85,3.4],[-10.31,-6.55,2.4],[-12.25,-6.52,1.2],[-13.3,-7.7,.32]],
  [[.65,-2.1,1.53],[1.04,-4,2.33],[2.65,-5.38,3.92],[4.55,-5.84,5.54],
   [5.14,-7.17,6.46],[4.15,-8.45,6.55],[2.55,-8.25,6.13],[1.83,-7.46,6.07]],
  [[1.82,-1.9,1.56],[3.17,-3.1,2.57],[5.3,-3.4,3.79],[7,-4.79,4.72],
   [9.6,-7.34,4.99],[12.26,-7.51,4.32],[13.84,-5.8,3.6],[13.42,-4.5,3.14],
   [12.32,-4.46,3.42],[12.15,-5.15,3.85]],
  [[2.69,-1.49,.69],[4.83,-1.33,.24],[6.82,-.55,1.1],[8.85,-.51,1.61],
   [11,-1.88,2.75],[14.55,-2.46,3.65],[17.56,-1.1,3],[18.75,1.57,1.25],[18.04,3.2,.78],
   [16.21,3.7,1.04]],
  [[2.07,-.72,-.64],[4.45,.26,-1.26],[6.36,1.36,-1.33],[8.85,2.07,-1.93],
   [11.15,3.89,-.69],[11.86,6.83,1.53],[10.34,8.67,2.23],[8.42,8.39,2.95],
   [8.02,6.93,3.57],[9.29,6.19,4.44],[9.69,6.91,4.94]]
];
function curve(points,u) {
  const last=points.length-1,q=clamp(u)*last,i=min(last-1,q|0),t=q-i;
  const a=points[max(0,i-1)],b=points[i],c=points[i+1],d=points[min(last,i+2)];
  return b.map((v,k)=>v+.5*t*(c[k]-a[k]+t*(2*a[k]-5*v+4*c[k]-d[k]+t*(3*(v-c[k])+d[k]-a[k]))));
}

function sculpt(low) {
  const {point,sweep,egg,tube,finish}=sculpture();
  const steps=low?32:56, rings=low?10:18;
  const bones=[],chains=[],eyes=[];
  // Lifted, ridged mantle with a slight lean. Broad, scalloped lateral
  // fins scull at a different frequency to the muscular mantle pulse.
  const mantle=u=>[.6*u*u, .48+7.24*u,-.49-6.63*u];
  const girth=u=>sqrt(max(.00001,1-(u*1.72-.72)**2))*(4.35-1.2*u);
  sweep(low?17:32,low?24:52,(u,v)=>{
    const [x,y,z]=mantle(u),a=TAU*v;
    const r=girth(u)*(1+.039*cos(a*9+u*3)+.013*sin(17*a+u*25));
    point([x+sin(a)*r,y+cos(a)*r*.49,z+cos(a)*r*.57],
      skin(u,.5-.49*cos(a)),-1,u,.75+.25*u,.4);
  });
  const hood=(u,v,p)=>skin(.5+p[0]*.104-.019*p[2],.57-p[1]*.122-.019*p[2]);
  egg([0,-.11,0],[3.34,3.13,2.66],hood,0,0,low?12:20,low?22:36);
  for(const side of [-1,1]) {
    sweep(low?17:28,low?4:8,(u,v)=>{
      const [x,y,z]=mantle(u);
      const reach=v*pow(sin(PI*u),.64);
      point([x+side*(.68*girth(u)+reach*(2.36+.17*cos(31*u))),
        y+reach*(1.51*u-1.2),z+reach*(-1.13+.52*sin(16*u))],
        skin(.02+.96*u,.22+.66*v),-2,side*reach,.68+.29*v,.52);
    },false);

    // The socket, lids and shell stay still. The iris, pupil and their
    // glints are relief on an independently swivelled ellipsoid, so the same
    // pupil actually moves in the mesh drawn on GPU, CPU and in photos.
    const center=[2.38*side,.55,1.55];
    egg(center,[1.48,1.38,1.35],hood,0,0,low?8:13,low?14:24);
    const globe=[2.518*side,.59,2.012],radii=[1.17,.93,1.19];
    egg(globe,radii,()=>ink(1),0,0,low?10:16,low?18:32,.18);
    const nodes={side,center:globe,radii,first:-1,pupil:-1,last:-1};
    eyes.push(nodes);
    function cornea(x,y,lift,col,rough) {
      const z=sqrt(max(.001,1-x*x-y*y))+lift;
      const id=point([globe[0]+x*radii[0],globe[1]+y*radii[1],globe[2]+z*radii[2]],col,0,0,1,rough);
      if(nodes.first<0)nodes.first=id;
      nodes.last=id;
      return id;
    }
    const iris=[[.545,.013,1],[.485,.019,.90],[.376,.019,.68],
      [.289,.019,.45],[.181,.019,.24],[.087,.019,.08],[0,.019,0]];
    sweep(iris.length-1,low?27:50,(u,v,i)=>{
      const [r,lift,band]=iris[i],a=TAU*v,q=r*(1+.022*sin(7*a)+.018*cos(5*a));
      cornea(q*cos(a),q*.752*sin(a),lift,[(2+380*v)/1024,(481.5+29*band)/512],.14);
    },false);
    sweep(low?4:7,low?24:40,(u,v,i,j)=>{
      const a=TAU*v,x=.366*u*cos(a),y=.129*u*sin(a)*(1-.71*abs(x))+.033*x*x;
      const index=cornea(x,y,.028+.006*(1-u),ink(0),.055);
      if(!i&&!j)nodes.pupil=index;
    });
    for(const [x,y,rx,ry,color] of [[-.156,.101,.038,.018,3],[-.208,.082,.014,.012,7]]){
      sweep(4,8,(u,v)=>{
        const a=TAU*v;
        cornea(x+u*rx*cos(a),y+u*ry*sin(a),.033+.01*(1-u),light(color),.06);
      });
    }
    // The dark inner wetline lies just over the eyeball. The outer pleats
    // are continuous with the brow rather than bright rings around the iris.
    function foldPoint(u,a) {
      const h=sin(a),c=cos(a);
      const radius=1+.027*sin(5*a+u)+.02*sin(11*a+2.5*u)+.014*sin(19*a);
      const x=(.947+.796*u)*c*radius,y=(.485+.911*u)*h*radius+.152*c-.065;
      const fold=.069*sin(21*u+1.4*h+sin(4*a))+.04*sin(39*u+3*c);
      const z=sqrt(max(.01,1-(.916*c)**2-(.401*h)**2))*(1-u)+.32
        +.22*sin(PI*u)+fold-.44*u-.31*c*u;
      return [globe[0]+side*x,globe[1]+y,globe[2]+z];
    }
    sweep(low?9:15,low?30:52,(u,v)=>{
      const p=foldPoint(u,TAU*v),h=sin(v*TAU);
      point(p,hood(u,v,p),-3,max(0,h)*(1-u),.43+.52*sqrt(u),.32+.18*u);
    });
    for(const lid of [-1,1]){
      const arc=u=>{
        const c=cos(PI*u),h=lid*sin(PI*u);
        return [globe[0]+side*.949*c,globe[1]+.494*h+.149*c-.059,
          globe[2]+sqrt(max(.01,1-(.916*c)**2-(.401*h)**2))+.29];
      };
      tube(arc,u=>.023+.037*sin(PI*u),()=>ink(1),low?15:29,6,-3,u=>max(0,lid*sin(PI*u)));
    }
    for(let j=0;j<(low?12:28);j++){
      const t=(j*.618)%1,a=PI*(.13+.72*t),q=.039+.112*(.5+.5*sin(29*j+side));
      const p=foldPoint(.45+.17*cos(45*j),a);
      egg(p,[q,q*.84,q*1.17],hood,-3,.55*sin(a),4,6,.39);
    }
    for(let j=0;j<7;j++) {
      const u=j/7,a=.78-u*.57,[x,y,z]=mantle(.27+.57*u),r=girth(.27+.57*u);
      const size=(.074+.098*sin(PI*u))*(j%2?.68:1);
      egg([x+side*sin(a)*r,y+cos(a)*r*.51,z+cos(a)*r*.58],
        [size,size,size],()=>light(j%2?4:5),-1,.27+.57*u,4,6);
    }
    // Soft papillae lift the outline behind each brow. Long facial folds
    // emerge from under the lids, tapering into the ventral arm crown.
    for(let j=0;j<4;j++) {
      const x=2.84-.29*j;
      tube(u=>[side*(x+u*(.86-.15*j)+.16*sin(PI*u)),1.12+.24*j+u*(1.57+.4*sin(1.75*j)),
        1.14-.31*j-u*u*1.31],u=>.048+.63*pow(1-u,1.32),hood,8,7);
    }
    for(let j=0;j<3;j++) tube(u=>[side*(1.77+.3*j+.85*u-1.05*sin(PI*u)),.61-3.65*u,
      1.53-.26*j+1.22*sin(PI*u)+.61*u],u=>.09+.24*sin(PI*u),hood,low?8:13,low?5:8);
  }

  // Build an orthogonal frame at every station. Cup rims and the recessed
  // centres live in the same station as the arm, even in a tight tip curl.
  for(let k=0;k<arcs.length;k++) {
    const arc=arcs[k],chain=[];
    for(let i=0;i<=steps;i++) {
      const u=i/steps,p=curve(arc,u),a=curve(arc,u-.001),b=curve(arc,u+.001);
      const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2];
      const h=hypot(dx,dy),len=hypot(h,dz);
      const side=[dy/h,-dx/h,0],front=[-dx*dz/(h*len),-dy*dz/(h*len),h/len];
      const r=(k===0||k===7?1.31:1.14)*(.023+.977*pow(1-u,1.025))*(1+.049*sin(14*u+2.1*k));
      const joint={p,r,u,index:bones.length+1,side,front};
      bones.push(joint);chain.push(joint);
    }
    chains.push(chain);
    function at({p,r,side,front},x,z) {
      return [p[0]+r*(x*side[0]+z*front[0]),p[1]+r*(x*side[1]+z*front[1]),p[2]+r*z*front[2]];
    }
    const roll=u=>.69*sin(6*u+1.6*k)+.27*sin(9*u-.8*k);
    sweep(steps,rings,(u,v,i)=>{
      const j=chain[i],a=TAU*(v-.5)+roll(u);
      const r=1+.027*sin(4*a+14*u)+.021*cos(7*a+u*13+k);
      point(at(j,r*sin(a),r*cos(a)),[.024+.951*u,.633+.168*v],
        j.index,0,.72+.26*min(1,u*4),.33);
    },false);
    for(let i=low?5:7;i<steps*.84;i+=low?3:4) {
      const j=chain[i],u=i/steps,a=roll(u);
      const q=at(j,sin(a+.98),cos(a+.98)),r=.134*j.r;
      egg(q,[r,r,r],()=>light(i%3?4:5),j.index,0,3,5);
    }
    const count=low?9:15;
    for(let row=0;row<count;row++) for(const col of [-1,1]) {
      const desired=.11+.74*(1-pow(1-(row+.21*col)/count,1.45));
      const j=chain[Math.round(steps*desired)],a=roll(j.u)+col*.385;
      const {p,r,side,front,index}=j,h=sin(a),c=cos(a);
      const rx=side[0]*h+front[0]*c,ry=side[1]*h+front[1]*c,rz=front[2]*c;
      const sx=side[0]*c-front[0]*h,sy=side[1]*c-front[1]*h,sz=-front[2]*h;
      const tx=ry*sz-rz*sy,ty=rz*sx-rx*sz,tz=rx*sy-ry*sx;
      const disc=low?[[.29,.9,2],[.28,1.124,3],[.198,1.16,4],[.135,1.101,3],[0,1.02,1]]:
        [[.311,.91,2],[.257,1.047,3],[.283,1.142,4],[.218,1.194,4],
          [.155,1.157,3],[.133,1.061,2],[.081,1.032,1],[0,1.029,0]];
      const size=.95+.086*sin(73*row+17*k+col);
      sweep(disc.length-1,low?7:12,(_,v,l)=>{
        const [radial,dye,color]=disc[l],angle=TAU*v;
        const edge=sin(3*angle+row+k)+.63*cos(5*angle+row*.7);
        const w=size*radial*(1+.055*edge),x=cos(angle)*w,y=sin(angle)*w*1.14;
        const h=dye+.059*edge*radial;
        point([p[0]+r*(rx*h+sx*x+tx*y),p[1]+r*(ry*h+sy*x+ty*y),p[2]+r*(rz*h+sz*x+tz*y)],
          ink(color),index,0,l===disc.length-1?.28:.79+.14*cos(angle+2*row),.24);
      });
    }
  }
  // A scalloped skirt between adjacent arms. Each edge is bound to the
  // corresponding shaft; the centre recedes as the arms fan apart.
  for(let k=0;k<7;k++) {
    const a=chains[k],b=chains[k+1],n=Math.round(steps*.22);
    sweep(n,low?4:8,(u,v,i)=>{
      const one=a[i],two=b[i];
      const p=one.p.map((val,l)=>val+(two.p[l]-val)*v);
      const arc=sin(v*PI);
      p[0]*=1-.11*arc*u;p[1]+=.52*arc*u;p[2]-=.64*arc;
      point(p,skin((k+v)/7,u),one.index,v,.64+.34*u,.61);
    },false);
  }
  const base=finish(),joints=new Float32Array((bones.length+1)*5);
  const stride=steps+1;
  // Accumulate small incremental turns along each chain instead of stretching
  // a strip of geometry sideways. Phase travels from the base to the tip.
  function pose(t,out) {
    for(let k=0;k<chains.length;k++) {
      const chain=chains[k],phase=1.73*k+t*(.39+.038*(k%3));
      let x=chain[0].p[0],y=chain[0].p[1];
      for(let i=0;i<=steps;i++) {
        const {p,index,u}=chain[i],j=5*index;
        const turn=u*(.132*sin(phase-6.33*u)+.52*u*u*sin(phase*1.42-9.3*u));
        const c=cos(turn),s=sin(turn);
        if(i) {
          const prev=chain[i-1].p,dx=p[0]-prev[0],dy=p[1]-prev[1];
          x+=c*dx-s*dy;y+=s*dx+c*dy;
        }
        joints[j]=c;joints[j+1]=s;
        joints[j+2]=x-c*p[0]+s*p[1];joints[j+3]=y-s*p[0]-c*p[1];
        joints[j+4]=1.21*u*sin(phase*.79-4.9*u);
      }
    }
    const pulse=sin(.87*t+.25*sin(.64*t));
    const {links,pos}=base;
    for(let i=0,j=0;i<pos.length;i+=3,j+=2) {
      const x=pos[i],y=pos[i+1],z=pos[i+2],group=links[j],v=links[j+1];
      let X=x,Y=y,Z=z;
      if(group>0) {
        const a=group*5;
        X=joints[a]*x-joints[a+1]*y+joints[a+2];
        Y=joints[a+1]*x+joints[a]*y+joints[a+3];
        Z=z+joints[a+4];
        if(v) {
          const b=a+stride*5;
          X+=v*(joints[b]*x-joints[b+1]*y+joints[b+2]-X);
          Y+=v*(joints[b+1]*x+joints[b]*y+joints[b+3]-Y);
          Z+=v*(z+joints[b+4]-Z);
        }
      } else if(group===-1) {
        X*=1+.051*v*pulse;Y+=v*.3*pulse;Z+=v*v*.35*pulse;
      } else if(group===-3) {
        Y-=v*(.048+.04*sin(.85*t+.24*x)+.068*pow(max(0,cos(.53*t+.33)),16));
      } else if(group===-2) {
        Y+=.67*v*sin(1.13*t+y*.95);Z+=.83*v*cos(1.13*t+y*.95);
      }
      // The colossal animal lives in a horizontal channel. As its arms
      // reach out they sweep aft into deeper water; tight outer curls
      // flatten gradually along the waterline. Preserve the full socket
      // and pupil geometry between the folds, not a stretched eye sprite.
      if(Y>2.8) Y=2.8+(Y-2.8)/(1+.34*(Y-2.8));
      if(Y< -4) Y=-4+(Y+4)/(1-.25*(Y+4));
      if(Z>3.36) Z=3.36+(Z-3.36)/(1+2.15*(Z-3.36));
      if(Z< -3) Z=-3+(Z+3)/(1-.4*(Z+3));
      const sweepBack=max(0,abs(X)-3.8);
      Z-=.024*sweepBack*sweepBack;
      out[i]=X;out[i+1]=Y;out[i+2]=Z;
    }
  }
  function poseEyes(out,dx,dy,dz,range) {
    const pos=base.pos;
    for(const eye of eyes) {
      const {side,center:[cx,cy,cz],radii:[rx,ry,rz],first,last}=eye;
      // Solve each optical axis from its own origin. A forward look at a
      // close diver converges; an oblique look slides across both sclerae.
      const x=(dx*range-cx)/rx,y=(dy*range-cy)/ry,z=max(.24,dz*range-cz)/rz;
      const neutral=range===0;
      const yaw=neutral?.162*side:max(-.69,min(.69,atan2(x,z)));
      const pitch=neutral?0:max(-.48,min(.48,atan2(y,hypot(x,z))));
      const h=sin(yaw),k=cos(yaw),p=sin(pitch),q=cos(pitch);
      for(let i=first*3,end=last*3;i<=end;i+=3) {
        const a=(pos[i]-cx)/rx,b=(pos[i+1]-cy)/ry,c=(pos[i+2]-cz)/rz;
        out[i]=cx+rx*(k*a-h*p*b+h*q*c);
        out[i+1]=cy+ry*(q*b+p*c);
        out[i+2]=cz+rz*(-h*a-k*p*b+k*q*c);
      }
    }
  }
  return {base,pose,poseEyes,eyes:eyes.map(({side,center,pupil})=>({side,center,pupil}))};
}

function pigmentMaterial(B,scene,atlas) {
  const vertexSource=`
    precision highp float;
    attribute vec3 position,normal;
    attribute vec2 uv,dermis;
    uniform mat4 world,viewProjection;
    varying vec3 vP,vN;
    varying vec2 vUV,vSkin;
    void main() {
      vec4 p=world*vec4(position,1.);
      gl_Position=viewProjection*p;
      vP=p.xyz;vN=mat3(world)*normal;
      vUV=uv;vSkin=dermis;
    }`;
  const fragmentSource=`
    precision highp float;
    varying vec3 vP,vN;
    varying vec2 vUV,vSkin;
    uniform sampler2D pigment;
    ${waterGLSL}
    void main() {
      vec3 n=vN*inversesqrt(max(dot(vN,vN),1.e-12));
      if(dot(wEye-vP,n)<0.)n=-n;
      vec3 albedo=texture2D(pigment,vUV).rgb;
      float pulse=.55+.085*sin(wFrame.x*1.1+vP.y*2.15);
      float livingLight=step(.94,vUV.y)*mix(.65,pulse,step(.5,vUV.x));
      vec3 tissue=waterShadeMonster(albedo,n,vP,vSkin.y,vSkin.x,albedo*livingLight,vec3(.74,.48,.42));
      float reveal=smoothstep(22.,52.,-wEye.y);
      if(reveal<1.) {
        vec3 delta=vP-wEye;
        float d=max(.001,length(delta));
        vec3 ray=delta/d;
        tissue=mix(wHaze(ray)+wVolume(ray,d),tissue,reveal);
      }
      gl_FragColor=vec4(tissue,1.);
    }`;
  const material=new B.ShaderMaterial('Kraken / chromatophores',scene,{vertexSource,fragmentSource},{
    attributes:['position','normal','uv','dermis'],uniforms:['world','viewProjection'],samplers:['pigment']
  });
  const texture=B.RawTexture.CreateRGBATexture(new Uint8Array(atlas.data.buffer),atlas.width,atlas.height,
    scene,true,false,B.Texture.TRILINEAR_SAMPLINGMODE);
  texture.wrapU=texture.wrapV=B.Texture.CLAMP_ADDRESSMODE;
  material.setTexture('pigment',texture);
  material.backFaceCulling=false;
  bindWater(B,scene,material);
  return {texture,material};
}

export function createKraken(B,scene,{low=false}={}) {
  const root=new B.TransformNode('Kraken / the outer current',scene);
  const atlas=chromatophores(),profiles=new Map();
  const gpu=scene.metadata?.software||scene.getEngine() instanceof B.NullEngine?null:pigmentMaterial(B,scene,atlas);
  let active,clock=0,disposed=false,lookX=0,lookY=0,lookZ=1,lookRange=0;
  function profile(lite) {
    const {base,pose,poseEyes,eyes}=sculpt(lite);
    const positions=base.pos.slice(),normals=new Float32Array(positions.length);
    const mesh=new B.Mesh('Kraken / '+(lite?'light':'full'),scene);
    mesh.parent=root;mesh.isPickable=false;
    mesh.setVerticesData('position',positions,true);
    mesh.setVerticesData('normal',normals,true);
    mesh.setVerticesData('uv',base.uv);
    mesh.setVerticesData('dermis',base.skin,false,2);
    mesh.setIndices(base.idx);
    mesh.metadata={wildlife:true,monsterOptics:[.74,.48,.42],id:'kraken',skin:base.skin,canvas:atlas,radius:24,eyes};
    if(gpu)mesh.material=gpu.material;
    mesh.setBoundingInfo(new B.BoundingInfo(new B.Vector3(-23,-8,-14),new B.Vector3(23,7,6)));
    let stamp=-Infinity,previous=-Infinity,px=Infinity,py=Infinity,pz=Infinity,range=-1;
    function animate(t,force=false) {
      const sway=force || (t!==stamp && (t<stamp || t-stamp>=(lite?1/25:1/50)));
      // Share the arm update cadence, except when a new eye target is
      // submitted for the very same frame (camera snap, photo or LOD swap).
      const gaze=t===previous && (abs(lookX-px)+abs(lookY-py)+abs(lookZ-pz)>.0002 || abs(lookRange-range)>.01);
      previous=t;
      if(!sway&&!gaze)return;
      if(sway){stamp=t;pose(t,positions);}
      px=lookX;py=lookY;pz=lookZ;range=lookRange;
      poseEyes(positions,px,py,pz,range);
      B.VertexData.ComputeNormals(positions,base.idx,normals,{useRightHandedSystem:true});
      mesh.updateVerticesData('position',positions,false,false);
      mesh.updateVerticesData('normal',normals,false,false);
    }
    return {mesh,animate};
  }
  function setQuality(mode) {
    if(disposed)return;
    const lite=mode==='lite'||mode==='low';
    if(!profiles.has(lite))profiles.set(lite,profile(lite));
    const next=profiles.get(lite);
    if(next===active)return;
    active?.mesh.setEnabled(false);
    active=next;
    active.mesh.setEnabled(true);
    active.animate(clock,true);
  }
  function update(t,playerLocalDirection,playerLocalDistance=20) {
    if(disposed)return;
    const d=playerLocalDirection,n=d?hypot(d.x,d.y,d.z):0;
    if(n>1.e-8 && Number.isFinite(n) && Number.isFinite(playerLocalDistance) && playerLocalDistance>0) {
      lookX=d.x/n;lookY=d.y/n;lookZ=d.z/n;lookRange=playerLocalDistance;
    } else {
      lookX=lookY=0;lookZ=1;lookRange=0;
    }
    clock=t;active.animate(t);
  }
  function dispose() {
    if(disposed)return;
    disposed=true;
    root.dispose();
    gpu?.material.dispose(false,false);
    gpu?.texture.dispose();
    profiles.clear();
  }
  setQuality(low?'lite':'high');
  return {root,update,setQuality,dispose};
}
