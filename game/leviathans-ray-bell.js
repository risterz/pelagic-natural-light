/**
 * Two residents of the outer slopes. The rig and every surface sample are
 * in metres. Deform the actual geometry so scans, software photos and the
 * lit scene all see the same swimming stroke and the same line of sight.
 */
import {sculpture} from './expansion-wildlife.js';
import {waterGLSL, bindWater} from './water.js';

const {PI,sin,cos,abs,min,max,pow,sqrt,hypot,atan2}=Math, TAU=2*PI;
const sat=x=>min(1,max(0,x));
const ink=i=>[(i+.5)/8,.857];
const glow=i=>[(i+.5)/8,.96875];
const hide=(u,v)=>[.006+.988*sat(u),.006+.751*sat(v)];
const membrane=(u,v)=>[.008+.984*sat(u),.79+.034*sat(v)];
const tissue=(u,v)=>[.008+.984*sat(u),.89+.034*sat(v)];
const vein=(u,v)=>[.508+.34*sat(u),.945+.05*sat(v)];
const iris=(u,v)=>[.007+.479*sat(u),.945+.05*sat(v)];
const dark=()=>ink(0);
const mantle=(u,v)=>hide(u,.42+.39*cos(v*TAU));
const optics={ray:[.70,.46,.28],bell:[.59,.32,.77]};

// All relief is local to the moving mesh, including the fine marbling.
// Build separate, padded islands for skin, connective fibres, cartilage,
// the anisotropic iris and the sparse, low-energy luminous structures.
function pigments(bell) {
  const width=1024,height=512,rows=396,data=new Uint8ClampedArray(4*width*height);
  const swatches=bell?[
    [3,7,15],[11,20,37],[24,38,61],[42,65,83],[68,94,125],[87,126,146],[127,153,169],[159,177,189],
    null,null,null,null,[34,55,74],[47,89,101],[68,91,122],[123,173,177]
  ]:[
    [3,4,7],[10,13,18],[20,32,43],[35,49,56],[52,69,76],[75,90,92],[107,123,122],[159,151,125],
    null,null,null,null,[24,39,50],[32,53,67],[45,67,73],[212,224,208]
  ];
  let seed=bell?87:9282;
  const next=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/2147483648)-1;
  // Smooth layers with unequal sample spacing avoid regular grids, even
  // in macro shots of the bill or along a nearly horizontal leading edge.
  const tone=new Float32Array(rows*width);
  function layer(sx,sy,amp){
    const nx=Math.ceil(width/sx)+1,ny=Math.ceil(rows/sy)+1;
    const grid=Float32Array.from({length:nx*ny},next);
    for(let y=0,k=0;y<rows;y++){
      const py=y/sy,iy=py|0,v=py-iy,t=v*v*(3-2*v);
      for(let x=0;x<width;x++,k++){
        const px=x/sx,ix=px|0,h=px-ix,s=h*h*(3-2*h),i=ix+iy*nx;
        tone[k]+=amp*((1-t)*((1-s)*grid[i]+s*grid[i+1])+t*((1-s)*grid[i+nx]+s*grid[i+nx+1]));
      }
    }
  }
  layer(89,51,.79);layer(41,27,.57);layer(19,11,.41);layer(8,6,.29);layer(3.8,2.7,.21);
  const meridian=Float32Array.from({length:width},(_,x)=>Math.asin(2*sat((x/width-.006)/.988)-1));
  for(let y=0,k=0;y<height;y++)for(let x=0;x<width;x++,k+=4){
    const u=x/width,t=y/height,v=sat((t-.006)/.751),grain=next();
    let r,g,b;
    if(y<rows){
      const n=tone[k>>2];
      if(bell) {
        const a=meridian[x],q=sat((v-.025)/.95);
        // A lattice just below the gel: the primary canals follow the
        // sculpted ridges; smaller capillaries branch into the dark bays.
        const mer=22*a+1.42*sin(q*4.99)+.55*sin(5*a);
        const col=.5+.5*cos(mer+.15*n),curl=mer*4+2.4*sin(q*8+mer)+n*.64;
        const rib=max(0,1-abs(sin(curl)) * 3.2);
        const web=max(0,1-abs(sin(curl*3.1+5*q+2.2*n))*5.6);
        const bead=sat(2.4*(n-.83))*(.5+.5*grain);
        const hem=sat((q-.81)*5.1),e=19*n+5*grain+16*web+27*rib+33*bead;
        const gel=52*col+34*col**6+34*hem+8*sin(q*14+1.4*n);
        r=39+e*.85+gel*.81+19*hem;g=65+e+gel+8*hem;b=92+e+gel*.91+18*(1-col);
      } else {
        // Countershading, broken pale scapular rosettes, a patchwork of
        // melanophores, and finer speckling over their borders.
        const flow=2.7*u+4.4*v+.19*sin(11*u)+.23*n;
        const scar=sat(1-abs(sin(flow*3.7+n*.25))*24)*sat(n+.43);
        const pale=sat((n-.61)*4.4),halo=sat(1-abs(n-.7)*8);
        const belly=sat(3.54*(v-.47+.081*n+.042*sin(12*u)));
        const patina=17*n+11*grain+25*pale+17*halo+16*scar;
        r=37+.87*patina+93*belly;g=55+patina+92*belly;b=65+.94*patina+73*belly;
      }
    } else if(t<.835||t>=.878&&t<.935){
      const upper=t<.835,f=sat((t-(upper?.79:.89))/.034);
      const fibre=sin(93*u+.8*sin(331*u)+f*4);
      const ripple=12*fibre+5*sin(573*u-3*f)+6*grain;
      const shade=sin(PI*f)*(.73+.23*cos(u*13));
      if(bell) {
        const vein=shade*(upper?68:63)+ripple;
        r=(upper?61:111)+vein;g=(upper?101:94)+vein;b=(upper?123:111)+vein;
      } else {
        const fold=shade*34+ripple*.68;
        r=(upper?51:57)+fold;g=(upper?64:36)+fold;b=(upper?66:34)+fold;
      }
    } else if(t>=.935&&u<.5){
      const a=TAU*(u-.007)/.479,d=sat((t-.945)/.05);
      const spoke=sin(a*91+2*d+.81*sin(32*a))+sin(a*39+.84*d);
      const f=sat(.013+.87*sin(PI*d)+spoke*.16+grain*.09-.31*sin(a+.84));
      r=bell?8+29*f:9+113*f;g=bell?12+62*f:6+61*f;b=bell?17+74*f:4+28*f;
    } else if(bell&&t>=.935&&u<.862){
      const d=sat((t-.945)/.05),a=(u-.508)/.34;
      const pulse=sat(.36+.19*sin(17*a+.9*sin(33*a))+.17*sin(5*a+1.6)+.21*sin(PI*d)+grain*.097);
      r=8+41*pulse;g=24+91*pulse;b=34+92*pulse;
    } else [r,g,b]=swatches[(x>>7)+(t>=.935?8:0)];
    data[k]=r;data[k+1]=g;data[k+2]=b;data[k+3]=255;
  }
  return {width,height,data};
}

// Recessed iris relief over a dark oblate globe. Only the moving patch is
// transformed, in ellipsoid space about an individual optical pivot.
function eye(g,eyes,center,radii,side,lite,bell=false){
  const {sweep,egg,point}=g;
  const [cx,cy,cz]=center,[rx,ry,rz]=radii;
  egg(center,radii,dark,0,0,lite?9:15,lite?16:30,.17);
  const eye={center,radii,side,first:0,last:0,pupil:0};
  function lens(x,y,d,st){
    const z=sqrt(max(.001,1-x*x-y*y))+d;
    return point([cx+rx*x,cy+ry*y,cz+rz*z],st,0,0,1,.14);
  }
  const count=lite?24:56;
  // The amber/silver tapetum is an annulus, not an emitting eyeball.
  // The dilated pupil and the outer limbus are separate pieces. Both
  // follow the optical pivot without sampling a bright atlas border.
  const aperture=(a,t)=>{
    const x=cos(a),y=sin(a),w=bell?.32:.54,h=bell?.53:.29;
    return [x*(w*(1-t)+.73*t),y*(h*(1-t)+.68*t)*(1+.045*cos(a*2))];
  };
  sweep(lite?4:7,count,(u,v,i,j)=>{
    const [x,y]=aperture(-TAU*v,u);
    const id=lens(x,y,.012+.018*(1-u*u),iris(v,u));
    if(!i&&!j)eye.first=id;
  },false);
  sweep(4,count,(u,v,i,j)=>{
    const [x,y]=aperture(-TAU*v,0);
    const id=lens(x*1.012*u,y*1.012*u,.033+.019*(1-u),ink(0));
    if(!i&&!j)eye.pupil=id;
  });
  for(const [x,y,r] of [[-.25,.174,.092],[-.051,.228,.04]])sweep(3,9,(u,v)=>{
    eye.last=lens(x+u*r*1.47*cos(TAU*v),y+u*r*.64*sin(-TAU*v),.065,glow(7));
  });

  eyes.push(eye);
}

function aimEyes(model,out,target){
  const {base,eyes}=model;
  for(const {center:[cx,cy,cz],radii:[rx,ry,rz],first,last} of eyes) {
    const dx=(target[0]-cx)/rx,dy=(target[1]-cy)/ry,dz=max(.01,target[2]-cz)/rz;
    const yaw=max(-.71,min(.71,atan2(dx,dz))),pitch=max(-.48,min(.48,atan2(dy,hypot(dx,dz))));
    const c=cos(yaw),s=sin(yaw),h=cos(pitch),k=sin(pitch);
    for(let i=3*first;i<=3*last;i+=3) {
      const x=(base.pos[i]-cx)/rx,y=(base.pos[i+1]-cy)/ry,z=(base.pos[i+2]-cz)/rz;
      const q=h*z-k*y;
      out[i]=cx+rx*(c*x+s*q);
      out[i+1]=cy+ry*(h*y+k*z);
      out[i+2]=cz+rz*(c*q-s*x);
    }
  }
}

function sculptRay(lite) {
  const g=sculpture(),{point,sweep,tube,egg}=g,eyes=[];
  // A single frontal projection spans the brow, lids and cephalic folds.
  // The bedding continues around the back so turning the light doesn't
  // reveal a polar seam running down the centre of the face.
  const body=(u,v,p)=>hide(.5+.0204*p[0]+.025*sin(.24*p[2]),.54-.052*p[1]+.023*cos(.58*p[2]));
  const leading=(u,v,p)=>membrane(.5+p[0]*.021,.5+.46*cos(v*TAU));
  const oral=(u,v)=>tissue(u,.5+.45*cos(TAU*v));
  sweep(lite?26:48,lite?40:78,(u,v)=>{
    const a=v*TAU,r=pow(sin(PI*u),.44)*(1.51-1.14*u);
    const x=20.3*r*sin(a),f=abs(sin(a)),c=cos(a);
    const y=(7.3+.65*c)*r*c+.84-1.24*u+1.54*r*f*f-.71*r*cos(5*a)*max(0,c);
    const z=14.07-48*pow(u,1.64)-.83*r*f**3+.16*r*sin(12*a+u*8);
    const p=[x,y,z];point(p,body(u,v,p),0,0,.85+.12*c,.41);
  });
  for(const s of [-1,1]) {
    const wing=(u,v)=>{
      const ang=v*TAU,across=.5-.5*cos(ang),elbow=max(0,u-.54);
      const lead=10.7-15.4*u-64*elbow*elbow;
      const chord=(42-12*u)*pow(max(0,1-u),.45);
      const edge=pow(across,5)*(.48+.85*u)*cos(56*u+1.45*sin(u*17));
      const x=s*(9+102*u),z=lead-chord*across+edge;
      const rib=sin(94*u-4.3*across+1.2*sin(19*u));
      const ripple=(rib*.17+.13*max(0,rib)**3)*sin(ang)*(1-u)*(.27+.73*across);
      const y=1.3-1.9*u+2.9*sin(u*PI)+sin(ang)*(5.1-2.3*u)*pow(1-u,.44)-2.35*across+ripple;
      return [x,y,z];
    };
    sweep(lite?48:94,lite?16:28,(u,v)=>{
      // Mirroring reverses winding. Swap the circumferential parameter
      // as well so both undersides receive the same directional light.
      if(s>0)v=1-v;
      const p=wing(u,v);
      point(p,hide(.5+s*(.036+.452*u**.72),.49-.45*sin(v*TAU)+s*.023),1,u,.96-.16*u,.33);
    });
    // Segmented cartilage is buried in the leading membrane, not
    // drawn over it. Fold ridges taper asymmetrically into the edge.
    for(let k=0;k<(lite?6:12);k++){
      const a=.063+.026*cos(k*7.2),b=.17+.12*cos(k*.73);
      const reach=.06+.76*(k+.19*cos(6.71*k))/(lite?5:11);
      const arc=(u,v)=>wing(reach*(.62+.38*u)+.0031*(v-.5),1-a-b*u+.017*cos(k+3*u));
      sweep(lite?7:14,3,(u,v)=>{
        const p=arc(u,s>0?1-v:v),fold=sin(PI*u)*sin(PI*v);
        p[1]-=.16*fold;
        point(p,hide(.5+s*(.036+.452*reach**.72),.63+.26*sin(u*PI)),1,u,.76+.16*fold,.41);
      },false);
    }
    // Broken lateral-line pores sit in the skin, not luminous beads.
    for(let k=0;k<(lite?12:26);k++){
      const u=.101+.71*pow(k/(lite?11:25),1.48),p=wing(u,.976+.011*cos(4.32*k));
      const r=(.22-.13*u)*(.72+.28*sin(k*2.34));
      egg(p,[r*1.46,r*.72,r*.6],()=>ink(k%5?5:4),1,u,4,6);
    }
    // Cephalic lobes roll from a broad fleshy inlet into two swept,
    // tapered sails. The inner edge has a visibly paler lining.
    const scoop=(u,v)=>{
      const a=TAU*v-.46-1.56*u,r=pow(1-u,1.16),h=sin(PI*u);
      const x=s*(12.21+9.76*u+3.47*h+(3.91+.72*h)*r*cos(a));
      const y=.23+14.23*u-1.97*h+(4.19+.68*h)*r*sin(a);
      const z=9.21+5.95*h-9.65*u*u+3.26*r*cos(a-.49);
      return [x,y,z];
    };
    sweep(lite?19:36,lite?14:26,(u,v)=>{
      if(s>0)v=1-v;
      const p=scoop(u,v);
      point(p,body(u,v,p),2,u,.76+.23*cos(TAU*v-1.9*u),.37);
    });
    for(let j=0;j<3;j++)tube(u=>{
      const [x,y,z]=scoop(u*.97,.012+.095*j+.018*sin(5*u+j));return [x,y,z+.008];
    },u=>.015+(.135-.025*j)*(1-u),j===0?leading:()=>ink(5),lite?13:27,6,2);
    // Six real gill clefts under the disc with a tangent fold above each.
    for(let j=0;j<6;j++){
      const edge=u=>[s*(6.4+6.7*u+.35*j),-5.36-.16*j+2.38*u*u,-.5-3.14*j+.98*sin(u*PI)];
      tube(edge,u=>.17+.68*sin(PI*u),dark,11,7,3);
      tube(u=>{const [x,y,z]=edge(u);return [x,y-.39,z-.58];},
        u=>.08+.31*sin(PI*u),leading,10,6,3);
    }
    // The orbital cup is buried in a separate brow and flows into the
    // leading margin. Lids are built around the reduced corneal radius.
    const cx=13.33,cy=2.18;
    egg([s*13.18,1.33,10.01],[5.13,3.65,4.33],body,0,0,lite?13:20,lite?20:34,.36);
    egg([s*cx,cy,13.2],[2.63,1.87,1.31],()=>ink(2),0,0,9,20,.47);
    eye(g,eyes,[s*cx,cy,13.65],[1.91,1.30,1.57],s,lite);
    for(let j=0;j<5;j++){
      const lower=j<2,h=lower?-1.14-.36*j:1.04+.43*(j-2);
      const orbit=u=>[s*(cx+(2.32+.35*j)*cos(PI*u)),cy+h*sin(PI*u)+.31*cos(PI*u),
        14.62-(lower?j:j-2)*.48-.65*cos(PI*u)**2];
      tube(orbit,u=>.096+(.33+.11*(j===2))*sin(PI*u),j===3?leading:body,lite?12:23,7);
    }
    // Pressure-sensitive nares and fine dermal folds at the rostrum.
    egg([s*7.48,1.95,13.62],[.71,.26,.42],dark,0,0,6,16);
    for(let k=0;k<3;k++)tube(u=>[s*(7.6+u*(6.85+k*.96)),2.33+k*.51+sin(u*PI)*(.96+.53*k),
        13.62+1.06*sin(PI*u)-3.9*u*u-.67*k],
      u=>.055+.57*(1-u)**1.09,body,lite?9:19,7);
    for(let j=0;j<(lite?6:12);j++) {
      const x=1.7+.69*j,p=[s*x,2.56+.58*sin(x*.61),13.25-.013*x*x];
      const r=.14+.06*cos(j*1.7);egg(p,[r*.85,r,r],()=>ink(2),0,0,4,6);
    }
  }
  // The mouth is a soft, muscular cleft, not a painted oval. Recessed
  // palate, scalloped lateral creases and uneven filter lamellae all move
  // with the lower jaw. These are filter plates rather than pointed teeth.
  const lip=(x,upper)=>{
    const q=pow(max(0,1-x*x),.65),wrinkle=.078*sin(x*19)+.034*sin(41*x);
    return [x*11.75,-1.42+q*(upper?1.63:-2.14)-.53*x*x+wrinkle,15.55-1.43*x*x+.28*cos(x*5.3)];
  };
  sweep(lite?36:68,12,(u,v)=>{
    const x=2*u-1,[a,y,z]=lip(x,false),top=lip(x,true)[1];
    v=1-v;
    point([a,y+(top-y)*v,z-.68*sin(PI*v)+.08*cos(x*19)],ink(v>.68?0:1),3,1-v,.34,.62);
  },false);
  for(const upper of [true,false]){
    for(let j=0;j<3;j++)tube(u=>{
      const [x,y,z]=lip(2*u-1,upper),thick=sin(PI*u)**.45;
      return [x*(1+.045*j),y+(upper?1:-1)*(.37+.44*j)*thick,z-(j-.64)**2*.41];
    },u=>.076+(.28+.28*(j===1))*sin(PI*u)**.63,
    j===0?oral:j===1?body:leading,lite?26:50,8,3,()=>upper?0:1);
  }
  const plates=lite?32:66;
  for(let i=0;i<plates;i++){
    const f=.951*(2*i/(plates-1)-1),[x,y,z]=lip(f,false);
    const len=sqrt(1-f*f)*(.95+.19*cos(i*5.1)+.16*sin(2.37*i));
    tube(u=>[x*(1-.031*u),y+len*u,z+.06-.33*u],
      u=>.051+.113*(1-u),()=>ink(i%5===0?5:4),4,5,3,()=>1);
  }

  // A whipping, barbed tail extends far behind the disk.
  const tail=u=>[6*u*sin(u*6),-1.2+3.5*u*cos(4*u),-23.8-61.2*u];
  tube(tail,u=>.05+4.14*pow(1-u,2.45),mantle,lite?24:44,lite?8:13,4);
  for(const s of [-1,1])sweep(16,4,(u,v)=>{
    const t=.04+.41*u,[x,y,z]=tail(t),fluke=v*sin(PI*u)**.7;
    point([x+s*(.5+4.2*fluke),y+10*fluke,z-14*fluke],hide(u,.21+.7*v),4,t);
  },false);
  const base=g.finish();
  function pose(t,out) {
    const {pos,links}=base;
    const beat=t*.605,breathe=.45+.36*sin(t*.71)+.085*sin(t*1.42+.85);
    for(let i=0,j=0;i<pos.length;i+=3,j+=2){
      let x=pos[i],y=pos[i+1],z=pos[i+2];
      const u=links[j+1];
      switch(links[j]) {
        case 1: {
          // Bend at the shoulder and wrist, with an out-of-phase tip.
          const f=sat((abs(x)-12)/99),q=max(0,(f-.48)/.52),chord=sat((10-z)*.024);
          const wave=beat+.96-.73*chord-.82*f+.16*Math.sign(x);
          const stroke=sin(wave);
          y+=12.6*f*stroke+6.3*q*sin(wave-1.47)+.85*chord*f*cos(2*wave);
          x*=1-.023*f*f*stroke*stroke;
          z+=2.2*f*f*cos(wave);
          break;
        }
        case 2: {
          // The distal roll lags behind the muscular base.
          const roll=.49*t-1.25*u+.17*Math.sign(x);
          y+=u*u*.97*sin(roll);
          x*=1+.036*u*sin(roll+.7);
          z+=.73*u*u*cos(roll);
          break;
        }
        case 3: y-=breathe*u;break;
        case 4: x+=16*u*u*sin(.65*t-6*u);y+=4.6*u*sin(.46*t-4*u);break;
      }
      out[i]=x;out[i+1]=y;out[i+2]=z;
    }
  }
  return {base,eyes,pose};
}

function sculptBell(lite){
  const g=sculpture(),{sweep,point,tube,egg}=g,eyes=[];
  const vessel=(u,v)=>vein(u,.5+.48*cos(TAU*v));
  const canal=(u,v)=>membrane(u,.5+.46*cos(TAU*v));
  const filament=(u,v)=>tissue(u,.5+.45*cos(TAU*v));
  // The ribbed exumbrella, returned rim and inner velum are distinct
  // continuous membranes. The distal lobes compress later in each pulse.
  function dome(u,a) {
    const arc=1.77*u,r=sin(arc),flute=cos(22*a+1.42*sin(arc*2.82)+.55*sin(5*a));
    const lace=cos(44*a+1.9*sin(arc*2.1)+2.2*sin(3*a));
    const w=r*(1+.014*r*flute+.008*r*lace-.07*pow(u,10));
    const x=80.7*w*sin(a),z=-1.5+15.6*w*cos(a)+.68*flute*r
      -4.4*pow(max(0,cos(a)),49)*pow(u,4)+.21*r*lace;
    const y=.98+16.73*cos(arc)+pow(u,3)*(1.96*flute+.57*lace+1.07*sin(5*a+1.1)+1.83*pow(max(0,cos(a)),63));
    return [x,y,z];
  }
  sweep(lite?21:34,lite?152:260,(u,v)=>{
    const a=-v*TAU,bulge=.5+.49*cos(22*a+1.42*sin(u*4.99)+.55*sin(5*a));
    point(dome(u,a),hide(.5+.5*sin(a),.025+.95*u),1,u,.69+.29*bulge,.33+.065*bulge);
  },false);
  // This is an actual foreshortened second layer, so the overhang and
  // individual bays remain visible from below and on a lateral pass.
  sweep(lite?4:8,lite?152:260,(u,v)=>{
    const a=-v*TAU,[x,y,z]=dome(1,a),f=cos(44*a+2.76*u+sin(a*7));
    const fall=u*(2.98+.71*f+1.28*sin(a*13)+.67*sin(a*31));
    const p=[x*(1-.058*u),y-fall,z+u*(.55*f-2.3*cos(a))];
    point(p,membrane(.5+.5*sin(a),.02+.96*u),1,1,.45+.43*u,.36);
  },false);
  tube(u=>dome(1,u*TAU),u=>.31+.12*cos(22*u*TAU),vessel,lite?152:260,6,1,()=>1);
  for(let k=0;k<22;k++){
    const meridian=(u,b=0)=>{
      const a=(TAU*k-1.42*sin(u*4.99)-.55*sin(5*TAU*k/22))/22+b,p=dome(u,a);
      p[2]+=.038*cos(a);p[1]+=.06*(1-u);return p;
    };
    tube(u=>meridian(u),u=>.05+(.19+.098*sin(k*3.21+11*u))*sin(u*PI),vessel,lite?12:24,5,1);
    if(!lite||k%2===0)for(const s of [-1,1]){
      const stem=.33+.13*cos(k*1.84);
      tube(u=>meridian(stem+(1-stem)*u,s*(.093+.018*sin(3*k))*pow(u,1.61)),
        u=>.04+.112*(1-u),canal,14,4,1,u=>stem+(1-stem)*u);
    }
    for(let j=0;j<3;j++){
      const u=.68+.11*j+.063*cos(k*5+j),r=.13+.096*sin(k*2+j);
      egg(meridian(u),[1.59*r,r,r],()=>glow((k+j)%5?5:6),1,u,4,6,.24);
    }
  }
  // The subumbrella contracts into a ribbed manubrium instead of a
  // single opaque lamp. Its gastric lobes fold around the central stalk.
  sweep(lite?14:22,lite?32:54,(u,v)=>{
    const a=-TAU*v,bulge=cos(9*a+.32*sin(u*12)),w=sin(PI*u)**.61;
    const p=[sin(a)*w*(16-5*u+1.12*bulge),5.07-15.06*u+.58*w*sin(a*5),
      7.1+w*(6.19+.61*bulge)*cos(a)];
    point(p,hide(.5+.43*sin(a),.21+.72*u),0,0,.76+.15*bulge,.41);
  });
  const stalk=(u,a)=>{
    const w=sin(PI*u)**.67*(1+.115*sin(21*u)+.06*cos(8*a+5*u));
    const r=w*(4.28-.91*u);
    return [sin(a)*r+.42*u*sin(9*u),1.05-16.73*u,13.7+r*cos(a)+.77*sin(8*u)];
  };
  sweep(lite?17:31,lite?24:46,(u,v)=>{
    const a=-v*TAU;
    point(stalk(u,a),vein(.83*u+.12*sin(6*a+4*u)+.055,.5+.46*sin(8*a+5*u)),2,u,.72+.26*sin(PI*u),.36);
  });
  for(const s of [-1,1]){
    // Two small photoreceptors sit low in hooded sensory clubs. Their
    // tracking corneas are shaded independently of the surrounding gel.
    const cx=10.25;
    const club=(u,v)=>{
      const a=TAU*v-.48*u,r=sin(PI*u)**.65;
      return [s*(cx+2.46*(.49-u)+3.13*r*cos(a)),1.19-9.61*u+.41*sin(a)*r,
        10.6+3.52*r*sin(a)+1.32*u];
    };
    sweep(lite?12:19,lite?16:26,(u,v)=>{
      const p=club(u,s<0?1-v:v);point(p,hide(.5+.07*s*(p[0]-s*cx),u),0,0,.76+.18*cos(14*v+u),.35);
    });
    eye(g,eyes,[s*cx,-3.58,13.75],[1.52,1.47,1.61],s,lite,true);
    for(let j=0;j<4;j++){
      const frame=u=>[s*(cx+(1.91+.46*j)*cos(PI*u)),
        -3.66+(j===0?-1.55:1.03+j*.49)*sin(PI*u)+.43*cos(PI*u),14.75-.43*j-.79*cos(PI*u)**2];
      tube(frame,u=>.12+.27*sin(PI*u),j===0?filament:canal,lite?11:18,6);
    }
    for(let j=0;j<4;j++){
      const line=u=>stalk(u,s*((j+.38)*.49+.19*sin(9*u+j)));
      tube(line,u=>.05+.19*sin(PI*u),j===1?vessel:filament,lite?14:26,5,2);
      for(let n=0;n<(lite?4:8);n++){
        const u=.19+.61*(n+.26*sin(3.2*j+n*1.7))/(lite?3:7),r=.16+.103*cos(3*j+5*n);
        egg(line(u),[r,1.53*r,r],()=>glow((j+n)%3?5:6),2,u,4,6,.27);
      }
    }
  }

  // Long oral curtains fold aft into open water. The shorter fishing
  // threads inherit the same stroke at their roots, then lag as they drift.
  for(let k=0;k<43;k++){
    const a=TAU*(k+.43)/43,[x,y,z]=dome(1,a);
    const major=k%4===0&&abs(x)>12, length=major?26.7+2.3*cos(k):11.2+9.2*(.5+.5*sin(k*24.1));
    const reach=major?38+9*cos(k*4.91):8+16*(.5+.5*cos(k*9.13));
    const path=u=>[x*(1-.145*u*u)+(major?5:2.9)*u*sin(8.2*u+k),
      y-length*(u-.13*u**3)+1.5*u*sin(k*3+u*7),
      z-reach*u*u+u*2.85*cos(k+u*6)];
    const girth=u=>.036+(major?1.67:.42+.21*sin(3*k))*pow(1-u,1.1);
    tube(path,girth,major?mantle:k%3?canal:filament,lite?12:20,major?8:5,3);
    if(major) {
      for(const s of [-1,1])sweep(lite?18:32,4,(u,v)=>{
        const [a,b,c]=path(u),curl=13*u+2.42*v+k;
        const r=s*(girth(u)*.73+4.4*v*pow(1-u,.57)*(.72+.28*sin(42*u+4*v)));
        point([a+r*cos(curl),b+.54*r*sin(curl),c+r*sin(curl)],membrane(u,v),3,u,.75+.22*v,.32);
      },false);
    } else if(!lite||k%2===0) {
      for(let m=0;m<3;m++){
        const u=.45+.15*m,p=path(u);
        egg(p,[.22,.47,.22],()=>glow(m===1?6:4),3,u,4,6);
      }
    }
  }
  for(const s of [-1,1])for(let j=0;j<4;j++) {
    const x=s*(.94+j*2.18),l=18.4+2.9*sin(5*j+.36*s);
    const trail=u=>[x+s*(7.6+5.1*j)*u+2.85*u*sin(11.8*u+j),
      -5.75-l*sin(u*1.63)+1.5*cos(u*9+j),12.6-(16+7*sin(j*2.8))*u*u+u*3.2*sin(u*7)];
    tube(trail,u=>.033+.49*(1-u)**1.65,j%2?filament:vessel,lite?16:27,6,3);
    // Pleated oral ribbons and thinner, independently curled cnidocil
    // threads share the stroke, with slightly different attachment depths.
    sweep(lite?17:33,lite?3:6,(u,v)=>{
      const [a,b,c]=trail(u),curl=j*3.2+v*3.41+16*u+.45*s;
      const r=(.19+2.24*v)*(1+.42*sin(25*u+v*6.3))*(1-u)**.48;
      point([a+s*r*cos(curl),b+.39*r*sin(curl),c+r*sin(curl)],
        j%2?membrane(u,v):tissue(u,v),3,u,.78+.21*v,.37);
    },false);
    if(!lite||j%2===0)for(let k=0;k<3;k++){
      tube(u=>{
        const [a,b,c]=trail(u),w=sin(PI*u)**.74;
        return [a+s*w*(1.66+k+2.29*sin(17*u+j+3*k)),b+.9*w*sin(11*u+k),c+.74*w*sin(19*u+k)];
      },u=>.024+.116*(1-u),k===1||k===2&&j===1?vessel:canal,lite?15:26,4,3);
    }
  }
  // A fine trailing fringe hangs from the near face of the membrane.
  // These shorter radial canals terminate in irregular strings of pearls.
  for(let k=0;k<27;k++){
    const angle=(k-13)*.068+.011*sin(k*7.3),[x,y,z]=dome(1,angle);
    if(abs(x)<14)continue;
    const reach=13.4+9.2*cos(7.8*k),length=18.3+5.2*cos(k*3.6);
    const path=u=>[x+u*(.16*x+4.1*cos(u*7+k*.32)),y-length*u+1.1*u*sin(k*.8+u*8),
      z-reach*u*u+1.28*u*cos(6*u+k)];
    tube(path,u=>.045+(.46+.23*cos(2.31*k))*pow(1-u,1.5),k%3===0?vessel:filament,lite?11:22,5,3);
    if(!lite||k%2===0)for(let n=0;n<4;n++){
      const u=.21+.083*n+.11*cos(k+.4*n),r=.31-.051*n+.073*sin(2*k);
      egg(path(u),[r,1.54*r,.71*r],()=>glow(n===0?6:5),3,u,4,6);
    }
  }

  const base=g.finish();
  function pose(t,out) {
    const {pos,links}=base;
    // A broad slow bell contraction propagates down the curtain with a
    // phase lag. The central lamp changes volume, never switches on or off.
    const beat=t*.68,wave=sin(beat),pulse=.11*sin(beat-.57)+.037*sin(beat*2-.18);
    for(let i=0,j=0;i<pos.length;i+=3,j+=2) {
      let x=pos[i],y=pos[i+1],z=pos[i+2];
      const u=links[j+1];
      if(links[j]===1) {
        const flex=sin(beat-.83*u+.003*x),lift=1.94*wave*(1-u);
        x*=1-.019*flex*u;
        y+=lift-u*1.43*flex+.58*u*cos(beat+.112*x);
        z+=.043*flex*(z+1.5)*u;
      } else if(links[j]===2) {
        x*=1+pulse;
        y-=pulse*7*u;
        z+=(z-14.12)*pulse;
      } else if(links[j]===3) {
        const flex=sin(beat-.83-3.5*u+.003*x);
        // Drag catches the loose midsection of a pleat before its tip.
        const drift=.41*sin(PI*u)*sin(.91*t-13*u+.25*x+.097*z);
        x+=drift;z+=.56*drift;
        x=x*(1-.019*flex)+u*(3.9*sin(beat-5*u+.097*x)+1.49*cos(.43*t-.07*z));
        y-=1.43*flex-.58*cos(beat+.112*x)+1.31*u*sin(beat+5*u+.04*z);
        z+=.043*flex*(z+1.5)*(1-u)+4.23*u*sin(.42*t-6*u+.056*x);
      }
      out[i]=x;out[i+1]=y;out[i+2]=z;
    }
  }
  return {base,eyes,pose};
}

function materialFor(B,scene,atlas,name,traits){
  const vertexSource=`
    precision highp float;
    attribute vec3 position,normal;
    attribute vec2 uv,dermis;
    uniform mat4 world,viewProjection;
    varying vec3 vP,vN;
    varying vec2 vUV,vSkin;
    void main(){
      vec4 p=world*vec4(position,1.);
      gl_Position=viewProjection*p;
      vP=p.xyz; vN=mat3(world)*normal;
      vUV=uv; vSkin=dermis;
    }`;
  const fragmentSource=`
    precision highp float;
    varying vec3 vP,vN;
    varying vec2 vUV,vSkin;
    uniform sampler2D pigment;
    ${waterGLSL}
    void main(){
      vec3 n=vN*inversesqrt(max(dot(vN,vN),1.e-12));
      vec3 delta=vP-wEye;
      float d=max(.001,length(delta));
      vec3 ray=delta/d;
      if(dot(ray,n)>0.)n=-n;
      vec3 paint=texture2D(pigment,vUV).rgb;
      float pulse=.55+.085*sin(wFrame.x*1.1+vP.y*2.15);
      float light=step(.94,vUV.y)*mix(.65,pulse,step(.5,vUV.x));
      vec3 body=waterShadeMonster(paint,n,vP,vSkin.y,vSkin.x,paint*light,vec3(${traits.join(',')}));
      gl_FragColor=vec4(mix(wHaze(ray)+wVolume(ray,d),body,wFlow.w),1.);
    }`;
  const texture=B.RawTexture.CreateRGBATexture(new Uint8Array(atlas.data.buffer),atlas.width,
    atlas.height,scene,true,false,B.Texture.TRILINEAR_SAMPLINGMODE);
  texture.wrapU=texture.wrapV=B.Texture.CLAMP_ADDRESSMODE;
  const material=new B.ShaderMaterial(name+' / dermis',scene,{vertexSource,fragmentSource},{
    attributes:['position','normal','uv','dermis'],uniforms:['world','viewProjection'],samplers:['pigment']
  });
  material.setTexture('pigment',texture);
  material.backFaceCulling=false;
  bindWater(B,scene,material);
  return {texture,material};
}

function makeResident(B,scene,low,bell) {
  const name=bell?'Bellwraith':'Vault Ray',id=bell?'bellwraith':'vault-ray';
  const root=new B.TransformNode(name,scene),atlas=pigments(bell),traits=bell?optics.bell:optics.ray;
  const gpu=scene.metadata?.software||scene.getEngine() instanceof B.NullEngine?null:materialFor(B,scene,atlas,name,traits);
  const profiles=new Map(),target=[0,0,60];
  let active,disposed=false,clock=0;
  function build(lite) {
    const model=bell?sculptBell(lite):sculptRay(lite),{base,eyes}=model;
    const positions=base.pos.slice(),normals=new Float32Array(positions.length);
    const mesh=new B.Mesh(name+(lite?' / lite':' / full'),scene);
    mesh.parent=root;mesh.isPickable=false;
    mesh.setVerticesData('position',positions,true);
    mesh.setVerticesData('normal',normals,true);
    mesh.setVerticesData('uv',base.uv);
    mesh.setVerticesData('dermis',base.skin,false,2);
    mesh.setIndices(base.idx);
    mesh.metadata={id,wildlife:true,monsterOptics:traits,skin:base.skin,canvas:atlas,radius:bell?109:121,
      eyes:eyes.map(({center,pupil,side})=>({center,pupil,side}))};
    if(gpu)mesh.material=gpu.material;
    mesh.setBoundingInfo(new B.BoundingInfo(
      B.Vector3.FromArray(bell?[-84,-36,-70]:[-112,-19,-86]),
      B.Vector3.FromArray(bell?[84,21,21]:[112,19,19])));
    let stamp=-Infinity,x=Infinity,y=Infinity,z=Infinity;
    function animate(force=false){
      const move=force||clock<stamp||clock-stamp>=(lite?1/28:1/55);
      if(!move&&abs(target[0]-x)+abs(target[1]-y)+abs(target[2]-z)<.001)return;
      if(move){stamp=clock;model.pose(clock,positions);}
      x=target[0];y=target[1];z=target[2];
      aimEyes(model,positions,target);
      B.VertexData.ComputeNormals(positions,base.idx,normals,{useRightHandedSystem:true});
      mesh.updateVerticesData('position',positions,false,false);
      mesh.updateVerticesData('normal',normals,false,false);
    }
    return {mesh,animate};
  }
  function setQuality(mode){
    if(disposed)return;
    const lite=mode==='lite'||mode==='low';
    if(!profiles.has(lite))profiles.set(lite,build(lite));
    const next=profiles.get(lite);
    if(next===active)return;
    active?.mesh.setEnabled(false);
    active=next;
    active.mesh.setEnabled(true);
    active.animate(true);
  }
  function update(t,d,distance=60){
    if(disposed)return;
    const len=d?hypot(d.x,d.y,d.z):0;
    if(len>1.e-8&&Number.isFinite(len)&&Number.isFinite(distance)&&distance>0) {
      target[0]=d.x/len*distance;target[1]=d.y/len*distance;target[2]=d.z/len*distance;
    } else {
      target[0]=target[1]=0;target[2]=60;
    }
    clock=t;active.animate();
  }
  function dispose(){
    if(disposed)return;
    disposed=true;root.dispose();
    gpu?.material.dispose(false,false);gpu?.texture.dispose();profiles.clear();
  }
  setQuality(low?'lite':'high');
  return {root,update,setQuality,dispose};
}

export function createVaultRay(B,scene,{low=false}={}) {
  return makeResident(B,scene,low,false);
}
export function createBellwraith(B,scene,{low=false}={}) {
  return makeResident(B,scene,low,true);
}
