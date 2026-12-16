// Two visitors to the outer shelf. The origin is the jaw hinge (Lantern)
// or collar (Riftback); a local unit is a metre. All skin, teeth, lamps and
// moving irises share a single surface per animal for both rendering paths.
import {sculpture} from './expansion-wildlife.js';
import {waterGLSL,bindWater} from './water.js';

const {PI,sin,cos,pow,sqrt,abs,min,max,exp,hypot,atan2,floor}=Math,TAU=2*PI;
const clamp=(x,a=0,b=1)=>max(a,min(b,x)),lerp=(a,b,t)=>a+(b-a)*t;
const arc=u=>max(0,sin(PI*u)),unit=()=>1;
// The throat uses frontal coordinates: no long texture seams
// or pinwheel singularity in the throat when the flashlight looks inside.
const throat=(x,y)=>[.5+.185*clamp(x,-1,1),.734+.043*clamp(y,-1,1)];
const skin=(u,v)=>[.015+.97*clamp(u),.012+.426*clamp(v)];
const ridge=(u,v)=>[.015+.97*clamp(u),.462+.195*clamp(v)];
const gum=(u,v)=>[.015+.258*clamp(u),.687+.09*clamp(v)];
const enamel=(u,v)=>[.02+.96*clamp(u),.804+.052*clamp(v)];
const flat=i=>[(i+.5)/8,.903],band=i=>()=>flat(i);
const ember=k=>[.014+.47*clamp(k),.971],lit=i=>[.533+.063*(i-1),.971];
const chart=(u,v)=>ridge(u,.5+.48*cos(TAU*v));
const fold=(u,v)=>skin(u,.5-.48*cos(TAU*v));
const pointAt=(a,b,t)=>a.map((x,k)=>lerp(x,b[k],t));
const smooth=x=>x*x*(3-2*x);
const hash=n=>{
  n=Math.imul(n^(n>>>16),0x7feb352d);
  n=Math.imul(n^(n>>>15),0x846ca68b);
  return ((n^(n>>>16))>>>0)/4294967296;
};
function cloud(x,y){
  const i=floor(x),j=floor(y),a=i+1249*j,s=smooth(x-i),t=smooth(y-j);
  return lerp(lerp(hash(a),hash(a+1),s),lerp(hash(a+1249),hash(a+1250),s),t)-.5;
}

// Pigment is attached to the animated mesh, including mottling in the
// translucent membrane, growth bands in the horn and wet tooth sockets.
// Local slopes in the very same chart feed the water's relief response.
function pigment(lantern){
  const width=512,height=512,data=new Uint8ClampedArray(width*height*4);
  const colors=[[1,3,6],[7,11,17],[16,24,31],[30,42,50],[55,69,75],[104,119,119],
    [167,169,147],[223,210,186]];
  for(let j=0,i=0;j<height;j++)for(let x=0;x<width;x++,i+=4){
    let r,g,b;
    const u=x/width,v=j/height;
    if(v>.936){
      // A continuous light ramp, not a set of luminous painted rings.
      if(u<.5){
        const f=clamp((u-.014)/.47);
        r=69+191*sqrt(f);g=24+174*f**1.37;b=12+100*f**2.6;
      }else{
        const f=clamp((u-.52)/.424);
        r=lantern?21+161*f:14+138*f;g=lantern?13+119*f:23+154*f;b=lantern?9+73*f:27+137*f;
      }
    }else if(v>.872)[r,g,b]=colors[x>>6];
    else{
      const dust=hash(j*width+x)-.5;
      const blot=cloud(x*.03+53,j*.04),grain=cloud(x*.157,j*.13);
      const a=x+8*blot+1.86*grain,bend=j+9*cloud(x*.018,j*.027)+2.7*grain;
      const p=cloud(a*.041,bend*.051),q=cloud(a*.193,bend*.244);
      if(v<.45){
        const h=v/.45,slide=cloud(a*.018+13,bend*.057);
        const flank=exp(-215*(h-.54-.089*slide)**2);
        const pores=clamp(5.3*(q-.22)),pit=clamp(6.5*(-q-.223));
        const vein=exp(-29*abs(cloud(a*.08,bend*.038)+.2*grain));
        const folds=sin(.36*a+.118*bend+4*slide)+.71*cos(.107*a-.21*bend+3*q);
        const value=47+44*h*h+29*blot+44*p+26*grain+11*folds+18*pores-26*pit+21*dust+27*flank;
        r=value*(lantern?.81:.76)+(lantern?35*vein:4);
        g=value+10-(lantern?13:18)*vein;
        b=.91*value+(lantern?19:8)-12*vein;
      }else if(v<.671){
        const scute=clamp((v-.45)/.22);
        const seam=sin(a*.221+1.33*sin(.06*bend)+.053*bend+1.82*blot);
        const crevice=exp(-21*abs(seam+.19*q))*(.6+.8*grain);
        const scales=clamp(2.85*(q+.38*blot-.11));
        const wear=sin(.71*bend+.19*a+3.6*grain);
        const scratch=exp(-7.5*abs(wear+.11))*(.58+q);
        const value=65+scute*75+54*blot+36*grain+31*q+16*dust+7*wear-73*crevice+34*scratch+22*scales;
        r=.88*value+18*p;
        g=value+7;b=.89*value+13-(lantern?0:22*scute);
      }else if(v<.79){
        const f=clamp((v-.671)/.119);
        const furrow=pow(.5+.5*cos(.58*a+1.53*p+.074*bend),3);
        const value=(.26+.74*f)*(57+53*f+32*furrow+37*blot+18*grain+18*dust);
        r=value*1.23;g=value*.69+3;b=value*.74+5;
        if(lantern&&u>.30&&u<.70){
          const dx=(u-.5)/.185,dy=(v-.734)/.043;
          const radius=hypot(dx+.091*p,dy+.19*q+.073*sin(8*dx));
          const arch=.9+.22*cos(22*radius+3*grain)+.08*sin(45*radius+12*blot);
          const wet=clamp((radius-.27)*1.31)*arch;
          const shine=exp(-11*(dx*dx+(dy-.81)**2));
          r=6+wet*(91+42*p+17*grain)+58*shine;
          g=3+wet*(48+21*blot+6*grain)+9*shine;
          b=7+wet*(47+24*blot+8*grain);
        }
      }else{
        const f=clamp((v-.79)/.082);
        const root=1-exp(-11*u), edge=clamp((u-.66)*3);
        const striae=sin(j*1.7+u*6+2*blot)+.64*cos(j*.61-a*.014);
        const value=73+root*(121+48*f+22*blot+12*grain+8*dust+11*striae)-28*edge;
        r=value*(1.07-.21*edge);g=value*.95+16*edge;b=value*(.61+.23*root)+35*edge;
      }
    }
    data[i]=r;data[i+1]=g;data[i+2]=b;data[i+3]=255;
  }
  return {width,height,data};
}

// The orbital skin rolls over the eyeball before it fans out into the
// cheek; the cornea is uncovered only inside its almond-shaped aperture.
function addEye(s,eyes,side,center,r,lite,lantern){
  const {egg,sweep,point}=s;
  egg(center,[r,r,r],band(0),0,0,lite?10:15,lite?18:26,.09);
  const yaw=lantern?.14:1.24,c=cos(yaw),d=sin(yaw);
  sweep(lite?6:10,lite?24:46,(u,v)=>{
    const a=TAU*v,h=sin(a),j=cos(a),span=1+.92*u;
    const x=.88*j*span,y=(h*(h>0?.405:.57)+.122*side*j)*span+.25*u*h;
    const roll=sin(PI*min(1,2.2*u));
    const z=sqrt(max(.04,1-.71*j*j-.21*h*h))+.095+.14*roll-.89*u*u+.12*u*h-.12*u*j*side;
    const shade=.44+.23*roll+.33*u;
    point([center[0]+r*(c*x+side*d*z),center[1]+r*y,center[2]+r*(c*z-side*d*x)],
      ridge(.49+.39*j+.083*u,.18+.21*h+.33*roll+.19*arc(u)),0,0,shade,.33+.17*u);
  });
  const eye={side,center,pupil:0,first:-1,last:0};
  const cap=(x,y,h,uv)=>{
    const id=point([center[0]+x*r,center[1]+y*r,center[2]+(sqrt(max(0,1-x*x-y*y))+h)*r],uv,0,0,.9,.09);
    if(eye.first<0)eye.first=id;
    eye.last=id;
    return id;
  };
  // Radial fibroblasts around a large, dark pupil. The upper third of
  // the iris falls under the brow; only the lower crescent catches light.
  const w=lantern?.283:.102,k=lantern?.246:.309;
  sweep(lite?5:8,lite?28:54,(u,v,i,j)=>{
    const a=TAU*v,h=sin(a),b=cos(a);
    const fibre=.19*hash(j+234)+.13*cos(19*a)+.08*sin(7*a+.8*u);
    const scatter=(.65-.41*h+.09*b)*(.15+.56*arc(u)+fibre)+.043*cos(11*u);
    const x=lerp(w,.508,u)*b,y=lerp(k,.413,u)*h;
    cap(x,y+.097*side*x,.021+.018*(1-u),[.525+.40*clamp(scatter),.971]);
  });
  sweep(3,lite?16:32,(u,v,i,j)=>{
    const x=w*u*cos(TAU*v),y=k*u*sin(TAU*v);
    const id=cap(1.012*x,1.018*y+side*.097*x,.041+.009*(1-u),flat(i===2?1:0));
    if(!i&&!j)eye.pupil=id;
  });
  for(const [x,y,radius] of [[-.161,.131,.079],[-.042,.151,.027]])sweep(2,10,(u,v)=>
    cap(x+radius*u*cos(TAU*v),y+.68*radius*u*sin(TAU*v),.071,lit(7)));
  eyes.push(eye);
}

function watch(eyes,pos,out,dir,distance,lantern){
  for(const {side,center,first,last} of eyes){
    const [x,y,z]=center;
    const dx=dir.x*distance-x,dy=dir.y*distance-y,dz=dir.z*distance-z;
    const az=atan2(dx,dz),el=atan2(dy,max(.05,hypot(dx,dz)));
    const yaw=lantern?clamp(az,-1,1)*.81+.16*side:side*clamp(.22+side*az*.89,.43,2.35);
    const pitch=clamp(el,-.63,.63);
    const a=sin(yaw),b=cos(yaw),h=sin(pitch),k=cos(pitch);
    for(let i=first*3;i<=last*3;i+=3){
      const u=pos[i]-x,v=pos[i+1]-y,w=pos[i+2]-z;
      out[i]=x+b*u+a*(k*w-h*v);
      out[i+1]=y+k*v+h*w;
      out[i+2]=z-a*u+b*(k*w-h*v);
    }
  }
}

// The jaw shares continuous weights with the mouth's inside and throat;
// teeth have a solid root, an inward hook and a second row in shadow.
function lanternBody(lite){
  const s=sculpture(),{sweep,tube,egg,point}=s,eyes=[];
  const jaw=a=>clamp((.06-cos(a))*2.6);
  function lip(a){
    const d=cos(a),h=sin(a),r=1+.029*sin(7*a)+.011*sin(13*a)+.021*sin(3*a);
    return [17.9*h*(1-.23*d)*r,-2.3+10.45*d+1.35*d*d+.32*sin(6*a)+.21*sin(11*a),
      9.2-5.9*h*h+1.18*d+.42*cos(9*a)+.27*sin(4*a)];
  }
  // The throat pleats converge in depth, not as a black cap behind the
  // teeth. Scalloped ridges become progressively finer inside the gullet.
  const palate=(u,a)=>{
    const p=lip(a),k=1-u;
    const corrugation=cos(17*a+u*4.7)+.49*sin(8*a-2*u);
    const r=k*(1-.117*sin(4*PI*u+.19*corrugation*arc(u))**2-.042*corrugation*arc(u));
    const constrict=1-.37*arc(u)*arc(u);
    return [p[0]*r+1.2*u,lerp(-3.76,p[1],r*constrict),lerp(-13,p[2],k**1.68)+.63*k*arc(u)*corrugation];
  };
  sweep(lite?16:30,lite?48:104,(u,v)=>{
    const a=v*TAU,k=1-u,p=palate(u,a);
    point(p,throat(p[0]/18,(p[1]+2)/11),1,jaw(a)*k,.096+k*k*.72,.63);
  });
  // Paired palatal folds fade into the cheek. The socket at the rear of
  // the throat has zero slope at its centre to avoid a radial specular pin.
  for(const side of [-1,1])for(let j=0;j<3;j++){
    const angle=u=>side*(.47+.2*j+1.97*u);
    const retreat=u=>.135+.086*j+.048*sin(6*u+1.61*j);
    tube(u=>{const p=palate(retreat(u),angle(u));p[2]+=.11*arc(u);return p;},
      u=>.057+(.29-.051*j)*arc(u), (u,v)=>gum(u,.23+.26*arc(v)-.063*j),
      lite?13:27,5,1,u=>jaw(angle(u))*(1-retreat(u)));
  }
  const head=(u,a)=>{
    const p=lip(a),d=cos(a),h=sin(a),roll=.54*sin(4*a+10*u)+.4*sin(13*a-11*u);
    const fan=arc(u)*(.53*sin(19*u+1.42*d)+roll);
    return [lerp(p[0],24.1*h,u)+(3.31*arc(u)+fan)*h,
      lerp(p[1],1.5+18*d,u)+(5.37*arc(u)+fan)*d,
      lerp(p[2],-21,u)+4.32*arc(u)+fan];
  };
  sweep(lite?19:34,lite?44:88,(u,v)=>{
    const a=TAU*(v-.5);
    const p=head(u,a);
    point(p,skin(v,.09+.82*u),1,jaw(a)*clamp(1-1.65*u),.91,.46);
  },false);
  // Soft pleats at the boundary of the gum and outer heterogeneous dermis.
  for(let row=0;row<3;row++)sweep(lite?58:110,lite?6:10,(u,v)=>{
    const a=TAU*(u-.5),p=lip(a),h=sin(a),d=cos(a),k=TAU*v;
    const tension=.22*sin(13*a)+.21*cos(21*a)+.095*sin(38*a);
    const w=(row===0?1.36:row===1?.85:.5)*(1+tension),r=w*cos(k)+(row===0?0:row===1?1.61:-1.05);
    const st=row===2?gum(u,.64+.33*sin(k)):ridge(u,.45+.33*cos(k)+.16*sin(k)+.18*tension);
    point([p[0]+h*r,p[1]+d*r,p[2]+w*sin(k)+(row===0?0:row===1?-.82:.09)],
      st,1,jaw(a),.84+.14*sin(k),row===2?.19:.32);
  });
  for(const lower of [false,true]){
    const n=lower?25:23,sg=lower?1:-1;
    for(let i=0;i<n;i++){
      const key=257*Number(lower)+31*i,t=hash(key+13),q=hash(key+9),l=hash(key+8);
      const a=sg*.5*PI+PI*(i+.25+.5*t)/n;
      const p=lip(a),d=cos(a),h=sin(a),scale=.54+.46*abs(d);
      const fang=q>.85||i===(n>>1)+sg*2;
      const length=scale*((fang?6.29:2.93)+2.92*q+.97*t)*(l<.11?.52:1);
      const width=scale*((fang?.56:.33)+.25*l);
      const inward=-h*(.23+.41*abs(h))+.23*(t-.5),sway=(hash(key+17)-.5)*4.6;
      const tooth=(u,back)=>{
        const run=length*(back?.55+.35*l:1)*(u+.09*arc(u));
        const cross=inward*run+sway*u*u-.89*h*back;
        return [p[0]+cross,p[1]+sg*((.68+.32*abs(d))*run+1.06*back-.52),
          p[2]-.07+(1.04+.82*t)*arc(u)-u*u*(2.31+2.7*q)-1.61*back];
      };
      const profile=u=>.013+width*(1+.19*exp(-93*(u-.15)**2))*pow(1-u,.74+.34*l);
      tube(u=>tooth(u,0),profile,(u,v)=>enamel(u,.5+.43*cos(TAU*v+.61*u)+.18*(q-.5)),
        lite?5:9,lite?6:9,1,()=>jaw(a),[0,0,1]);
      const socket=tooth(.081,0);
      egg(socket,[1.57*width,1.67*width,1.57*width],
        (u,v)=>gum(.12+.72*t+.1*sin(TAU*v),.39+.48*arc(u)),1,jaw(a),lite?4:6,lite?5:8,.28);
      if(!lite||l>.4)tube(u=>tooth(u,1),u=>.018+(.2+.25*l)*(1-u)**.9,
        (u,v)=>enamel(.71*u,.28+.22*sin(TAU*v)),lite?3:5,5,1,()=>jaw(a),[0,0,1]);
    }
  }
  // A folded mantle, thinning into a long, languid taper.
  const width=u=>.7+23.4*pow(1-u,1.82);
  const height=u=>1.1+16.9*pow(1-u,1.64);
  const trunk=(u,a)=>{
    const fold=.55*arc(u)*sin(43*u+3*cos(a))+.63*sin(13*a+7*u)*arc(u);
    return [(width(u)+fold)*sin(a),1.5+(height(u)+fold)*cos(a),-21-121*u];
  };
  sweep(lite?42:80,lite?18:32,(u,v)=>point(trunk(u,TAU*v),fold(u,v)));
  for(const side of [-1,1]){
    // Spined gill fans. Low notches between the bony rays expose the
    // distant water when the membranes collapse on the recovery stroke.
    const vane=(u,v)=>[side*(19.3-7*v+u*(24.5+9.1*arc(v)+1.73*sin(23*v+side))+4*arc(u)),
      11-17*v+u*(9-16*v)+4.9*arc(u)*(1-2*v),-17-21*v-u*(5.2+31*v)];
    for(let j=0;j<7;j++){
      tube(u=>vane(u,j/6),u=>.083+1.09*(1-u)**1.25,chart,lite?7:14,lite?4:7,3,u=>u*u);
      if(j===6)continue;
      sweep(lite?6:12,lite?4:7,(u,v)=>{
        const a=u*(1-(.19+.16*hash(11*j+side))*arc(v)*u),p=vane(a,(j+v)/6);
        p[2]-=(1.7+.71*sin(16*u+v*2.75))*arc(v)*a;
        point(p,skin(a,.22+.38*abs(2*v-1)),3,a*a,.77,.67);
      },false);
    }
    for(let i=0;i<5;i++)tube(u=>trunk(.021+.042*i+.029*arc(u),side*(.55+1.91*u)),
      u=>.11+.79*arc(u),band(i%2?3:4),lite?9:17,6);
    for(let i=0;i<5;i++){
      const a=side*(.79+.28*i);
      tube(u=>{
        const p=head(.17+.63*u,a+.08*arc(u));
        p[0]+=side*(.57*arc(u)+u*u*6);p[1]+=(3.1-i)*u*u*1.7;p[2]+=3*u;
        return p;
      },u=>.035+1.48*arc(.79*u+.17)*(1-u)**.48,chart,lite?10:18,lite?5:8,1,u=>jaw(a)*clamp(.72-u));
    }
    // High-set orange eyes recessed under a knuckle of worn bone.
    const eye=[side*13.3,10.87,4.17];
    egg([13.35*side,10.53,1.94],[6.41,5.73,4.42],fold,0,0,lite?9:16,lite?14:26);
    egg([13.23*side,10.79,3.88],[3.11,2.61,2.16],band(1),0,0,9,lite?13:22);
    // A vaulted orbit with a tapering supraocular spine. Bury the root
    // in the forehead so the frontal view never sees a sliced tube.
    const brow=u=>[side*(5.84+14.29*u),9.41+4.11*u+2.02*arc(u)+5.35*u**5,
      2.46+4.17*arc(u)-10.8*u**4];
    tube(brow,u=>.03+(2.29+.12*cos(17*u))*arc(u)**.72*(1.28-u),chart,lite?14:23,lite?7:11);
    for(let rank=0;rank<3;rank++){
      const crest=u=>{
        const p=brow(u*.81+.075);
        p[0]+=side*(rank-1.37)*(.83+1.67*u);
        p[1]+=(.54+.58*rank)*arc(u)+u**3*(4.88-.58*rank);
        p[2]-=u*u*(9.9-2*rank);
        return p;
      };
      tube(crest,u=>.04+1.45*arc(u)**.74,rank===1?chart:fold,lite?9:15,lite?5:7);
    }
    for(let rank=0;rank<2;rank++){
      tube(u=>[side*(9.53+7.61*u),10.34+1.15*u+1.24*arc(u)+.72*rank,
        3.42+(3.31-.31*rank)*arc(u)-.96*u],
        u=>.09+(.34+.28*rank)*arc(u),rank?chart:band(3),lite?10:18,6);
    }
    tube(u=>[side*(9+8*u),10.18-2.33*arc(u)+.83*u,4.41+1.13*arc(u)-u*u],
      u=>.16+1.26*arc(u),chart,lite?12:21,7);
    addEye(s,eyes,side,eye,2.72,lite,true);
    for(let j=0;j<5;j++){
      const drop=.39+.72*hash(j+side);
      const q=u=>head(.03+.57*u,side*(.33+.21*j+.085*sin(u*7+1.61*j)));
      tube(u=>{const p=q(u);p[2]+=.51*arc(u);return p;},
        u=>.07+drop*arc(u)**.74,chart,lite?9:17,6);
    }
    for(let i=0;i<(lite?8:20);i++){
      const u=(i*.5687+.17)%1,p=head(.21+.68*u,side*(.68+1.17*((i*.47)%1)));
      const w=.37+.44*cos(i*4.2)**2;
      egg(p,[w,.93*w,1.5*w],i%3?fold:chart,0,0,4,6);
    }
    // Whiskers fall out of the trailing cheek folds on either side.
    for(let i=0;i<3;i++)tube(u=>[side*(20.1-i+4*arc(u)+9*u),-6-i-u*(9.1+i),-.7-i*2-35*u*u],
      u=>.073+.56*(1-u)**1.35,chart,lite?12:20,5,4,u=>u);
    sweep(lite?18:34,lite?4:7,(u,v,i)=>{
      const a=.17+.83*u,span=arc(u)**.56;
      point([0,1.5+side*(.86*height(a)+v*span*(7+1.4*cos(i*PI))),-21-121*a-3*v],skin(u,.2+.5*v),4,v);
    },false);
    sweep(lite?10:18,lite?4:8,(u,v)=>point([0,1.5+side*(.83+14*u)*(1-.41*v),-138-13*u-5*v],
      skin(u,.36+.26*v),4,u),false);
  }
  // A jointless fishing rod. The final eight metres hang down; tendrils
  // and individual shell ribs are all carried by the glowing bell.
  const stem=u=>[1.24*sin(u*PI),16.3+11.9*arc(u)-9*u**4,-6+26.5*sin(u*PI*.5)];
  tube(stem,u=>.21+1.14*(1-u)**2,chart,lite?20:36,8,2,u=>u*u);
  const bulb=stem(1);
  // Pear-shaped gland under a pigmented vascular hood. Each rib stops
  // short of the tip, so the warm interior remains visible in motion.
  const gland=(u,a)=>{
    const r=arc(u)**.79*(1.25-.25*cos(PI*u))*(1+.062*cos(7*a+1.2*u));
    return [bulb[0]+r*cos(a)+.22*u,bulb[1]+1.75*cos(PI*u),bulb[2]+r*sin(a)];
  };
  sweep(lite?13:22,lite?21:35,(u,v)=>{
    const a=TAU*v,vein=sin(7*a+1.2*u)+.36*sin(3*a-4*u)+.18*sin(11*a);
    const f=.045+.91*exp(-10.5*(u-.63)**2)+.074*vein+.046*cos(19*u+2*a);
    point(gland(u,a),ember(f),2,1,.76+.18*arc(u),.24);
  });
  for(let i=0;i<7;i++){
    const a=i*TAU/7,k=hash(i+22);
    tube(u=>gland(u*(.39+.43*k),a-.16*u),u=>.021+(.086+.04*k)*(1-u),
      (u,v)=>ridge(.21+.43*u,.2+.27*arc(v)),lite?7:13,5,2,unit);
    if(i%2===0)tube(u=>[bulb[0]+.22+.53*cos(a+u*3)*u,bulb[1]-1.5-(1.45+1.22*k)*u,
      bulb[2]+.31*sin(a+5*u)],u=>.019+.079*(1-u),u=>ember(.43*(1-u)),8,4,2,unit);
  }
  const fishes=shoal(s);
  return {base:s.finish(),eyes,fishes};
}

// Riftback is built around an asymmetric swimming tail. Its crest consists
// of overlapping, chipped shield plates, not a row of repeated cones.
function riftBody(lite){
  const s=sculpture(),{sweep,tube,egg,point}=s,eyes=[];
  const sections=[
    [-10,12.8,10,-3.2,-3.36,-8.9],[-2,13.2,10.4,-2.92,-3.4,-8.34],
    [5,12.1,9.4,-2.47,-3.62,-8.06],[11,10,7.88,-2.19,-3.54,-7.5],
    [16,7.41,4.34,-2.19,-3.69,-7.11],[22,5.86,3.04,-1.94,-3.36,-6.64],
    [28,5.15,2.95,-1.86,-2.98,-5.96],[31,4.82,3.47,-1.53,-2.71,-5.51],
    [33,3.58,2.48,-1.47,-2.39,-4.41],[33.95,.05,-.77,-.92,-2.94,-3.06]
  ];
  function sample(z){
    let i=1;
    while(i<sections.length-1&&sections[i][0]<z)i++;
    const a=sections[i-1],b=sections[i];
    const t=clamp((z-a[0])/(b[0]-a[0])),e=sections[max(0,i-2)],f=sections[min(i+1,sections.length-1)];
    const p=pointAt(a,b,smooth(t));
    for(let k=1;k<p.length;k++)p[k]+=t*(1-t)*(b[0]-a[0])*
      ((1-t)*(b[k]-e[k])/(b[0]-e[0])-t*(f[k]-a[k])/(f[0]-a[0]));
    const flex=arc(clamp((z-1)/32.95));
    p[3]+=(.41*cos(.58*z)+.19*sin(1.38*z))*flex;
    p[4]+=(.29*cos(.58*z)+.19*sin(1.18*z))*flex;
    return p;
  }
  function skull(z,v,lower=false){
    const [,w,top,lip,chin,bottom]=sample(z),a=PI*(v-.5),h=pow(max(0,cos(a)),.61);
    const x=(w+.26*arc(v)*sin(.58*z+2*a))*sin(a)*(lower?.939:1);
    const tendon=(.38*sin(9*a+.18*z)+.22*sin(17*a-.097*z))*h;
    return [x,lower?lerp(chin,bottom,h)+.48*tendon:lerp(lip,top,h)+.47*cos(5*a+.25*z)*h+tendon,z];
  }
  const neck=(u,a)=>{
    const amp=1+.125*arc(clamp(u*2.4));
    const w=.89+12.19*(1-u)**1.36*amp,h=1.32+8.17*(1-u)**1.1*amp;
    const fibres=arc(u)*(.38*sin(9*a+7*u)+.21*cos(22*a+13*u));
    const muscle=.43*sin(48*u+3.5*cos(a))*(1-u)**2;
    return [(w+fibres+muscle)*sin(a),.58+cos(a)*(h+fibres)+.86*sin(5*u),-8-147*u];
  };
  sweep(lite?48:100,lite?18:36,(u,v)=>point(neck(u,v*TAU),fold(u,v)));
  for(const lower of [0,1]){
    const n=lite?26:55,m=lite?15:27;
    sweep(n,m,(u,v)=>{
      const z=lerp(-10,33.95,u),p=skull(z,v,lower);
      const j=lower?.53+.41*abs(2*v-1):.12+.67*abs(2*v-1);
      point(p,skin(u,j),lower,1,.84+.14*arc(v));
    },false);
    sweep(n,m,(u,v)=>{
      const z=lerp(-10,33.95,u),[,w,,lip,chin]=sample(z),d=2*v-1;
      point([d*w*(lower?.939:1),(lower?chin:lip)+(lower?-1:1)*.33*(1-d*d),z],
        flat(abs(d)>.85?2:0),lower,1,.56,.8);
    },false);
  }
  egg([0,-2.8,3],[10.27,3.1,7.34],band(0),0,0,8,12);
  for(const side of [-1,1]){
    // The dark oral membrane is stretched between both jaw hinges;
    // the lips scallop around tooth sockets instead of cutting across them.
    sweep(lite?12:24,lite?4:7,(u,v)=>{
      const z=lerp(2,22-1.94*arc(v),u),[,w,,lip,chin]=sample(z);
      point([side*w*(.77-.23*u-.09*arc(v)),lerp(lip+.16,chin-.26,v),z],
        gum(u,.044+.22*abs(2*v-1)),1,v,.47-.26*u,.32);
    },false);
    for(const lower of [0,1]){
      const sg=lower?1:-1;
      const rim=z=>{
        const [,w,,lip,chin]=sample(z);
        return [side*(w*(lower?.938:1.009)+.078*sin(z*1.2)),lower?chin-.19:lip+.17,z];
      };
      const jawSkin=(u,v)=>ridge(.15+.81*u,.49+.38*sin(TAU*v+1.01*u));
      tube(u=>rim(lerp(1,33.92,u)),u=>.176+(.375+.089*cos(28*u))*arc(u),jawSkin,lite?24:48,7,lower,unit);
      tube(u=>{const p=rim(3+30.6*u);p[0]-=side*.34;p[1]+=sg*.33;return p;},
        u=>.15+.34*arc(u),(u,v)=>gum(u,.54+.32*cos(TAU*v)),lite?21:40,6,lower,unit);
      const n=20;
      for(let i=0;i<n;i++){
        const key=31*i+87*lower+side*151,t=hash(key+41),k=hash(key+57),w=hash(key+31);
        const z=5.9+27.11*(i+.18+.32*t+.41*lower)/n;
        const p=rim(z),large=i===5+lower||i===12-lower||i===n-3;
        const length=(lower?.82:1)*(1.07+1.18*k+.41*w+(large?1.82:0))*(t<.088?.51:1);
        const width=(large?.535:.296)+.145*w;
        const line=u=>[p[0]+side*(-.2+(.47+.14*k)*arc(u)-.15*u),
          p[1]+sg*(length*u+.07),z-(.26+.97*w)*u*u+.23*(k-.5)*u];
        tube(line,u=>.02+width*(1-u)**(.68+.26*t)*(1+.11*sin(6*u)),
          (u,v)=>enamel(u,.5+.41*cos(TAU*v)),lite?4:6,lite?5:7,lower,unit,[0,0,1]);
        // Short sockets embedded inside the rolled gingival edge.
        if(!lite||large)egg(line(.085),[width*1.21,width*1.34,width*1.31],
          (u,v)=>gum(.2+.61*t+.14*sin(TAU*v),.41+.45*arc(u)),lower,1,4,5,.31);
      }
    }
    // Opposed incisor fans follow the blunt rostral curve around to the
    // front, where the lateral teeth would otherwise end abruptly.
    for(const lower of [0,1]){
      for(let j=0;j<3;j++){
        const z=33.1+.8*(j+.38*lower)/3,k=hash(7*j+3*side+17*lower);
        const [,w,,lip,chin]=sample(z),sign=lower?1:-1;
        const x=side*w*(lower?.91:.98);
        tube(u=>[x*(1-.11*u), (lower?chin-.13:lip+.19)+sign*(.82+.75*k)*u,
            z+.31*arc(u)-.36*u*u],
          u=>.018+(.24+.081*k)*(1-u)**.73,(u,v)=>enamel(u,.3+.3*cos(TAU*v)),
          lite?4:6,lite?5:7,lower,unit,[0,0,1]);
      }
    }
    // Broken rows of dermal ossicles and the flexure under each eye.
    for(let j=0;j<2;j++){
      const begin=side<0?.1:0;
      const path=u=>skull(6.4+25*u,.5+side*(.376+.058*j+.026*sin(7*u+begin)));
      tube(path,u=>.06+(.37+.15*sin(25*u+j))*arc(u),
        (u,v)=>ridge(u,.35+.19*j+.26*sin(TAU*v)),lite?15:27,6);
      for(let i=0;i<(lite?5:11);i++){
        const k=hash(131*i+3*j+side);
        const p=path((i+.22+.35*k)/(lite?5:11)),w=.19+.32*k;
        p[0]+=.09*side;
        egg(p,[.68*w,.95*w,1.53*w],chart,0,0,4,5,.48);
      }
    }
    // Thin overlapping maxillary plates, irregularly worn, sit on the
    // curved snout between the nasal ridge and the rolled gingival edge.
    for(let i=0;i<11;i++){
      const start=14.24+i*1.36,wear=hash(281+13*i+side),lift=.19+.25*wear;
      const span=1.84+.33*wear;
      sweep(lite?3:5,lite?4:7,(u,v)=>{
        const z=start+span*(u-.23*arc(v))+.17*sin(v*5+i);
        const q=.436+.053*v-.013*arc(u);
        const p=skull(z,.5+side*q);
        const bulge=lift*arc(v)**.65*arc(u)**.57;
        p[0]+=side*(bulge-.03);p[1]+=.14*bulge;
        point(p,ridge(.07+.45*wear+.4*u,.14+.48*arc(v)+.25*arc(u)),0,0,.71+.23*arc(u),.36);
      },false);
    }
    // Three parallel scute ridges start above the nostrils, split over
    // the ocular shelf and continue down the cheek into the nuchal spurs.
    for(let lane=0;lane<3;lane++){
      const q=u=>skull(29.68-.79*lane-u*(38.31-.79*lane),.5+side*(.075+lane*.1+.093*arc(u)));
      tube(u=>{const p=q(u);p[1]+=.42*arc(u);return p;},
        u=>.11+(lane===2?1.22:.59)*arc(u)**.73,chart,lite?19:38,7);
      for(let i=0;i<6;i++){
        const u=.04+.164*i;
        const p=q(u),w=.56+.14*i;
        egg(p,[w,.74*w,1.16*w],chart,0,0,4,6);
      }
    }
    const nostril=skull(29.37,.5+.199*side);
    egg(nostril,[1.41,.66,1.91],chart,0,0,7,12);
    egg([nostril[0]+side*.32,nostril[1]+.41,nostril[2]+.29],[.87,.28,1.13],band(1),0,0,7,11,.2);
    egg([side*10.7,3.22,9.1],[2.47,3.38,5.25],fold,0,0,lite?8:13,lite?13:21);
    egg([side*11.95,3.02,10.08],[1.64,1.86,2.89],band(1),0,0,8,15);
    for(const sign of [-1,1]){
      tube(u=>[side*(10.2+2.28*arc(u)+3.13*u),
        3.21+sign*(.89+1.38*arc(u))+.91*u,14.58-10.94*u],
        u=>.28+(sign>0?1.53:.83)*arc(u)*(.96+.11*cos(15*u)),chart,lite?10:16,7);
    }
    addEye(s,eyes,side,[side*12.71,3.29,10.38],1.94,lite,false);
    for(let i=0;i<4;i++){
      const p=[side*(10.42+1.17*i),7.31-i*2.25,5.7-.65*i];
      tube(u=>[p[0]+side*((5.4-.8*i)*u+1.8*arc(u)),p[1]+u*(8.18-2*i)+1.42*arc(u),p[2]-u*(10.6+2.63*hash(i+41)+1.21*i)],
        u=>.045+(2.18+.25*arc(i/4))*pow(1-u,.68)*clamp(u*6.4)**.51*(1+.091*sin(19*u+5*i)),chart,lite?11:22,9);
      egg([p[0]-side*.76,p[1]-.65,p[2]-.5],[2.05,1.94,2.63],fold,0,0,lite?6:9,lite?8:12);
    }
    for(let i=0;i<5;i++){
      const f=i*.022;
      tube(u=>{
        const p=neck(.006+f+.017*arc(u),side*(.77+1.47*u));p[0]+=side*.18;
        return p;
      },u=>.064+.41*arc(u),band(2),lite?7:13,5);
    }
    // Fore and hind paddles fold on independent hinges; their trailing
    // edges curl under, lifting the wrist and then the tip.
    for(const rear of [0,1]){
      const reach=rear?20.5:28.1,rootX=rear?5.02:10.4,z0=rear?-77:-18;
      const pad=(u,a)=>{
        const fan=pow(arc(u),.64),chord=(rear?6.3:9.8)*fan;
        return [side*(rootX+reach*u+.97*arc(u)*cos(a)),(rear?-3:-4.2)-3.2*u+1.73*arc(u)+2.23*fan*sin(a),
          z0-(rear?21:23)*u*u+chord*cos(a)];
      };
      sweep(lite?18:32,lite?10:18,(u,v)=>{
        point(pad(u,v*TAU),skin(u,.52-.38*sin(v*TAU)),rear?6:3,u);
      });
      for(let j=0;j<4;j++)tube(u=>pad(u,.28+.51*j),
        u=>.04+.39*arc(u),j===0?chart:band(4),lite?11:21,5,rear?6:3,u=>u);
    }
    // Carapace shingles. Their broad, fluted faces include a distinct
    // central keel and a thin seam of dim plankton in the recessed edge.
    for(let i=0;i<17;i++){
      const t=i/17,f=.884*t,k=1-.69*t;
      for(let lane=0;lane<2;lane++){
        const seed=593*i+23*lane+837*side,tint=hash(seed+91),cut=hash(seed+21);
        const start=.009+f+.019*lane+.006*(tint-.5),a=lane?.799:.037;
        const high=(lane?2.32+1.58*tint:7.13+4.04*tint)*k;
        const plate=(u,v)=>{
          const crestX=.34+.21*cut+.07*sin(u*3.21+i);
          const ragged=.9+.08*sin(17*v+i*3.9)+.06*sin(8*v+seed);
          const chipped=1-.28*exp(-235*(v-.13-.75*tint)**2);
          const length=(.062+.009*cut)*(1+u*u*(ragged*chipped-.92));
          const p=neck(start+u*length,side*(a+.8*v+.037*sin(u*6+seed)));
          const crest=arc(v)**.64*(.52+.48*u);
          const keel=exp(-44*(v-crestX)**2),rise=arc(u*.82)**.61;
          const flutes=.13*sin(27*v+4.36*u+seed)+.09*cos(21*v-7*u);
          p[0]+=side*k*(.18+rise*(lane?3.33:1.62)*crest+.35*keel+flutes);
          p[1]+=(high*crest*(.83+.18*keel+.42*flutes)+.69*k)*rise-.49+u*u*high*.23;
          p[2]-=u*u*(lane?3:7)*k*crest*chipped;
          return p;
        };
        const nu=lite?5:9,nv=lite?5:9;
        sweep(nu,nv,(u,v)=>point(plate(u,v),ridge(.27*cut+.7*u,.12+.17*tint+.65*arc(v)),
          0,0,.59+.36*arc(v),.54-.13*u),false);
        sweep(2,nv,(u,v)=>{
          const p=pointAt(plate(1,v),neck(start+.064,side*(a+.77*v)),u);
          point(p,skin(.62+.24*v,.12+.52*(1-u)),0,0,.61,.59);
        },false);
        if(!lite||!lane)tube(u=>plate(u,.34+.21*cut+.07*sin(u*3.21+i)),
          u=>.043+(.23+.28*tint)*arc(u)*k,chart,8,4);
        if(!lite&&i<10){
          const p=plate(.62+.22*cut,.18+.22*tint),w=k*(.38+.38*cut);
          egg(p,[w,w*.85,w*1.31],chart,0,0,4,6);
        }
        if(lane){
          const lamp=u=>{const p=plate(.74-.36*u,.72);p[0]+=.12*side;return p;};
          tube(lamp,u=>.05+.19*arc(u)*k,()=>lit(i%4?4:6),5,4);
        }
      }
    }
    // Unequal lobes in the upright, sickle-shaped tail.
    const tail=(u,a)=>{
      const l=side>0?19:15.6,span=arc(u)**.6;
      return [sin(a)*(1.26*span+.24*(1-u)),1.43+side*(l*u+1.17*span*cos(a)),
        -141-34.4*u-5.54*arc(u)+cos(a)*span*8];
    };
    sweep(lite?14:26,lite?8:12,(u,v)=>point(tail(u,v*TAU),skin(u,.18+.54*v),4,u));
    tube(u=>tail(u,0),u=>.03+.51*arc(u),chart,lite?9:21,5,4,u=>u);
    // Clustered oysters cemented to the older plates of the cheek.
    for(let i=0;i<(lite?8:21);i++){
      const u=.19+.21*(i%4)+.12*cos(4.1*i),radius=.16+.19*(.5+.5*sin(2*i));
      const p=skull(14+u*16,.5+side*(.321+.095*sin(3*i)));
      egg(p,[radius,radius*1.76,radius*.89],i%3?fold:chart,0,0,4,6);
    }
  }
  const fishes=shoal(s);
  return {base:s.finish(),eyes,fishes};
}

// A small shoal flies with the titans. Its metre-long bodies and beating
// tails give a moving measure of the jaw and armour without another draw.
function shoal(s){
  const {point,sweep}=s,schools=[];
  for(let i=0;i<9;i++){
    const side=i%2?-1:1,phase=i*2.37,size=.86+.52*cos(i*5.12)**2;
    const fish={side,phase,first:-1,last:0};
    const mark=(x,y,z,uv)=>{
      const n=point([size*x,size*y,size*z],uv);
      if(fish.first<0)fish.first=n;
      fish.last=n;
    };
    sweep(8,7,(u,v,j)=>{
      const r=(1.11-.38*u)*arc(u)**.74,a=TAU*v,d=cos(a);
      mark(.105*r*sin(a),.144*r*d,.48-.85*u,j===2&&d>.2?flat(1):d>.7?flat(3):j===4?lit(7):flat(6));
    });
    for(const sign of [-1,1])sweep(3,2,(u,v)=>mark(0,sign*(.02+.174*u),-.27-.21*u-.14*v*(1-u),flat(5)),false);
    schools.push(fish);
  }
  return schools;
}
function escort(fishes,lantern,src,dst,t,wake,lureX,lureY){
  for(const {side,phase,first,last} of fishes){
    const clock=.59*t+phase,offset=cos(phase*1.46);
    const x=lantern?lureX+side*(2.71+.81*offset+3.41*wake+1.65*sin(clock)):
      side*(16.61+2.71*offset+1.35*cos(clock));
    const y=lantern?lureY+1.83*offset+1.34*sin(.67*clock)-1.81*wake:
      4.39+2.87*offset+1.31*sin(.71*clock);
    const z=lantern?18.13+2.2*cos(clock)+1.14*offset:9.3+7.48*offset+5.21*sin(clock);
    const yaw=lantern?atan2(1.65*side*cos(clock),-2.2*sin(clock)):atan2(-1.35*side*sin(clock),5.21*cos(clock));
    const c=cos(yaw),h=sin(yaw);
    for(let i=3*first;i<=3*last;i+=3){
      const dz=src[i+2],dx=src[i]+.08*clamp(-2.12*dz)*sin(t*9.5+phase+dz*7.3);
      dst[i]=x+c*dx+h*dz;dst[i+1]=y+src[i+1];dst[i+2]=z+c*dz-h*dx;
    }
  }
}

// Integrate a travelling heading instead of shearing the end of the body.
// The back, scales, paddles and tail all sample the same moving vertebrae.
const STATIONS=96;
function articulate(chain,lantern,clock){
  let x=0,z=lantern?-21:-8;
  const length=lantern?136:168;
  for(let i=0;i<=STATIONS;i++){
    const k=i*6,u=i/STATIONS;
    const wave=clamp(u*3.2)*(.18+.36*u)*sin(8.3*u-(lantern?.38:.47)*clock);
    const dip=clamp(u*2.5)*(lantern?1.21:.82)*sin(7.1*u-.37*clock);
    const h=sin(wave),c=cos(wave);
    if(i){x+=length/STATIONS*h;z-=length/STATIONS*c;}
    chain[k]=x;chain[k+1]=dip;chain[k+2]=z;chain[k+3]=c;chain[k+4]=h;
    chain[k+5]=u*.19*sin(5.8*u-.61*clock);
  }
}

function rig(lantern,lite){
  const {base,eyes,fishes}=lantern?lanternBody(lite):riftBody(lite);
  const {pos,links}=base,chain=new Float32Array((STATIONS+1)*6);
  function pose(out,t,dir,range,wake){
    articulate(chain,lantern,t);
    const bite=.5+.5*cos(t*.43+.73*sin(.28*t));
    const angle=lantern?.033+wake*(.136+.232*bite):.014+wake*(.027+.089*bite);
    const ca=cos(angle),sa=sin(angle),hingeY=lantern?-1.8:-3.09,hingeZ=lantern?-7:1;
    const lureX=3.17*sin(.47*t)+.86*sin(1.09*t),lureDy=1.16*cos(.55*t)+.21*sin(1.6*t);
    const fin=sin(.62*t),roll=sin(.38*t+1.35);
    const start=lantern?-21:-8,step=STATIONS/(lantern?136:168);
    for(let i=0,j=0;i<3*fishes[0].first;i+=3,j+=2){
      let x=pos[i],y=pos[i+1],z=pos[i+2];
      const group=links[j],v=links[j+1],side=x<0?-1:1;
      if(group===1){
        const dy=y-hingeY,dz=z-hingeZ;
        y+=v*(dy*(ca-1)-dz*sa);z+=v*(dz*(ca-1)+dy*sa);
      }else if(group===2){
        x+=v*lureX;y+=v*lureDy;z+=v*1.37*sin(.31*t);
      }else if(group===3||group===6){
        if(lantern){
          x+=v*1.42*roll*side;y+=v*(3.21*fin+.41*side);z+=v*4.19*roll;
        }else{
          const a=(group===6?.31:.255)*sin(.48*t+(group===6?2.3:0)+.27*side-v*.98);
          const radius=group===6?20.5:28.1;
          x+=v*radius*side*(cos(a)-1);y+=v*radius*sin(a);z+=v*v*1.83*fin;
        }
      }else if(group===4){
        x+=v*(lantern?1.64:2.65)*sin(.71*t+.18*z);
        y+=.73*v*cos(.52*t+.19*z);
      }
      if(z<start){
        const q=clamp((start-z)*step,0,STATIONS),idx=min(STATIONS-1,floor(q)),a=q-idx,k=idx*6;
        const c=lerp(chain[k+3],chain[k+9],a),h=lerp(chain[k+4],chain[k+10],a);
        const bank=lerp(chain[k+5],chain[k+11],a),bc=cos(bank),bs=sin(bank),u=bc*x-bs*y;
        y=bs*x+bc*y+lerp(chain[k+1],chain[k+7],a);
        x=lerp(chain[k],chain[k+6],a)+c*u;
        z=lerp(chain[k+2],chain[k+8],a)+h*u;
      }
      out[i]=x;out[i+1]=y;out[i+2]=z;
    }
    watch(eyes,pos,out,dir,range,lantern);
    escort(fishes,lantern,pos,out,t,wake,lureX,7.3+lureDy);
  }
  return {base,eyes,pose};
}

function waterSkin(B,scene,id,atlas,optics){
  const vertexSource=`
    precision highp float;
    attribute vec3 position,normal;
    attribute vec2 uv,dermis;
    uniform mat4 world,viewProjection;
    varying vec3 vP,vN;
    varying vec2 vUV,vSkin;
    void main(){
      vec4 p=world*vec4(position,1.);
      vP=p.xyz; vN=mat3(world)*normal;
      vUV=uv; vSkin=dermis;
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
      vec3 ray=vP-wEye;
      float d=max(.001,length(ray));ray/=d;
      if(dot(ray,n)>0.)n=-n;
      vec3 dye=texture2D(pigment,vUV).rgb;
      float pulse=.55+.085*sin(wFrame.x*1.1+vP.y*2.15);
      float lamp=step(.94,vUV.y)*mix(.65,pulse,step(.5,vUV.x));
      vec3 glow=dye*lamp;
      // The hanging esca is the first shape to pierce the dark. Its
      // amber centre still attenuates through the local water column.
      ${id==='bone-lantern'?'if(vUV.x<.5)glow*=vec3(1.66,1.02,.87);':''}
      vec3 body=waterShadeMonster(dye,n,vP,vSkin.y,vSkin.x,glow,vec3(${optics.join(",")}));
      if(wFlow.w<1.)body=mix(wHaze(ray)+wVolume(ray,d),body,wFlow.w);
      gl_FragColor=vec4(body,1.);
    }`;
  const material=new B.ShaderMaterial(id+' / abyss',scene,{vertexSource,fragmentSource},{
    attributes:['position','normal','uv','dermis'],uniforms:['world','viewProjection'],samplers:['pigment']
  });
  const texture=B.RawTexture.CreateRGBATexture(new Uint8Array(atlas.data.buffer),atlas.width,atlas.height,
    scene,true,false,B.Texture.TRILINEAR_SAMPLINGMODE);
  texture.wrapU=texture.wrapV=B.Texture.CLAMP_ADDRESSMODE;
  material.setTexture('pigment',texture);material.backFaceCulling=false;
  bindWater(B,scene,material);
  return {material,texture};
}

function create(B,scene,low,lantern){
  const id=lantern?'bone-lantern':'riftback',root=new B.TransformNode(id+' / shelf',scene);
  const atlas=pigment(lantern),profiles=new Map(),direction=new B.Vector3(0,0,1);
  const optics=lantern?[.74,.57,.33]:[.65,.59,.42];
  const gpu=scene.metadata?.software||scene.getEngine() instanceof B.NullEngine?null:waterSkin(B,scene,id,atlas,optics);
  let active,clock=0,distance=65,wake=0,disposed=false;
  function profile(lite){
    const {base,eyes,pose}=rig(lantern,lite);
    const mesh=new B.Mesh(id+(lite?' / lite':' / full'),scene);
    const pos=base.pos.slice(),normals=new Float32Array(pos.length);
    mesh.parent=root;mesh.isPickable=false;
    mesh.setVerticesData('position',pos,true);
    mesh.setVerticesData('normal',normals,true);
    mesh.setVerticesData('uv',base.uv);
    mesh.setVerticesData('dermis',base.skin,false,2);
    mesh.setIndices(base.idx);
    mesh.metadata={wildlife:true,id,skin:base.skin,canvas:atlas,monsterOptics:optics,radius:lantern?168:183,eyes};
    const lo=lantern?[-55,-23,-158]:[-44,-19,-178],hi=lantern?[55,31,24]:[44,25,35];
    mesh.setBoundingInfo(new B.BoundingInfo(B.Vector3.FromArray(lo),B.Vector3.FromArray(hi)));
    if(gpu)mesh.material=gpu.material;
    let stamp=-Infinity;
    function animate(force=false){
      if(!force&&clock>stamp&&clock-stamp<(lite?1/28:1/56))return;
      stamp=clock;
      pose(pos,clock,direction,distance,wake);
      B.VertexData.ComputeNormals(pos,base.idx,normals,{useRightHandedSystem:true});
      mesh.updateVerticesData('position',pos,false,false);
      mesh.updateVerticesData('normal',normals,false,false);
    }
    return {mesh,animate};
  }
  function setQuality(mode){
    if(disposed)return;
    const lite=mode==='lite'||mode==='low';
    if(!profiles.has(lite))profiles.set(lite,profile(lite));
    const next=profiles.get(lite);
    if(active===next)return;
    active?.mesh.setEnabled(false);
    active=next;active.mesh.setEnabled(true);active.animate(true);
  }
  function update(t,playerLocalDirection,playerLocalDistance,options){
    if(disposed)return;
    const d=playerLocalDirection;
    if(d&&Number.isFinite(d.x+d.y+d.z)&&d.x*d.x+d.y*d.y+d.z*d.z>1.e-8)direction.set(d.x,d.y,d.z).normalize();
    else direction.set(0,0,1);
    distance=Number.isFinite(playerLocalDistance)&&playerLocalDistance>0?playerLocalDistance:65;
    wake=Number.isFinite(options?.wake)?clamp(options.wake):1;
    clock=Number.isFinite(t)?t:0;
    active.animate();
  }
  function dispose(){
    if(disposed)return;
    disposed=true;root.dispose();
    gpu?.material.dispose(false,false);gpu?.texture.dispose();profiles.clear();
  }
  setQuality(low?'lite':'high');
  return {root,update,setQuality,dispose};
}

export function createBoneLantern(B,scene,{low=false}={}){return create(B,scene,low,true);}
export function createRiftback(B,scene,{low=false}={}){return create(B,scene,low,false);}
