/**
 * False Reef · an ambush animal living under a load of mineral accretion.
 * The face is hidden behind overlapping valves until the branchial fans
 * dilate. The limb tips are fitted to the real bathymetry, in local metres.
 */
import {tissueNoise} from './kraken.js';
import {sculpture} from './expansion-wildlife.js';
import {waterGLSL,bindWater} from './water.js';
const {PI,sin,cos,pow,abs,max,min,sqrt,hypot}=Math, TAU=2*PI;
const sat=x=>min(1,max(0,x));
const smooth=(a,b,x)=>{const u=sat((x-a)/(b-a));return u*u*(3-2*u);};
const dye=i=>[(i+.5)/8,.859375];
const cold=i=>[(i+.5)/8,.97265625];
const crust=(u,v,p)=>[.52+.415*sin(.137*p[0]+.092*p[2]+.34*u),.392+.33*sin(.183*p[1]-.064*p[2]+.079*p[0])];
const enamel=(u,v)=>[.027+.948*u,(466+9*cos(TAU*v))/512];
const mix=(a,b,u)=>a+(b-a)*u;
const signedPower=(x,k)=>Math.sign(x)*pow(abs(x),k);

// Folded strata, branching seams and lichen islands. The last row of the
// palette is the only active phosphor, shared by both rasterizers.
function patina() {
  const width=1024,height=512,data=new Uint8ClampedArray(width*height*4);
  const chips=[[3,5,9],[16,20,26],[40,41,42],[68,63,57],
    [96,89,73],[132,119,88],[166,153,121],[187,179,150],
    [16,69,70],[21,83,78],[44,131,111],[90,180,146],
    [176,245,223],[16,56,51],[21,85,72],[40,114,102]];
  const noise=tissueNoise(100213);
  for(let j=0,k=0;j<height;j++)for(let i=0;i<width;i++,k+=4) {
    const x=i*.5,y=j*.5,u=i/width;
    let r,g,b;
    if(j>=480 && i<512) {
      const a=(i-3)*TAU/504, v=(j-481)/29;
      const grain=noise(i*.68,j*.39),fibre=noise(i*.24+1.4*sin(5*a+v),3*v);
      const rim=pow(max(0,cos(8*a+3*fibre)),5)*.17;
      const tone=(.34+.27*grain+.43*fibre+rim-.24*sin(a))*smooth(.13,.34,v)*(1-smooth(.52,.99,v));
      const ring=.51*max(0,1-abs(v-.29-.07*fibre)*12);
      r=3+37*tone+72*ring;g=7+103*tone+64*ring;b=9+88*tone+36*ring;
    } else if(j>=452&&j<480){
      const v=(j-452)/28,stain=noise(x*.046,y*.85),grain=noise(.83*i,.92*j);
      const flutes=sin(29*v+3*stain+u*2);
      const crack=sat(1-11*abs(noise(x*.071+.8*stain,j*.23)-.39));
      const t=58+133*smooth(.05,.74,u)+35*stain+13*flutes+26*grain-33*crack;
      r=t+7;g=t-16*(1-u);b=t-27+8*u;
    } else if(j>=404)[r,g,b]=chips[(i>>7)+(j>=480?8:0)];
    else {
      // Broad oxide, capillary cracks and scar-red mineral blooms. Pale
      // grains collect along fracture edges rather than uniform speckle.
      const deep=noise(x*.023,y*.036),fold=noise(x*.052+deep,y*.092);
      const chips=noise(x*.142+1.61*fold,y*.17+deep);
      const grit=noise(.847*i,.874*j);
      const pit=noise(.38*x+fold,.39*y+chips);
      const crystal=sat(4.6*(pit+.22*grit-.731));
      const holes=sat(5.1*(.27-pit));
      const flow=.112*y+.021*x+1.87*fold+.79*chips+4.7*deep;
      const layer=13*sin(flow)+6*sin(flow*3.7+2*fold);
      const basalt=abs(noise(.041*x+chips*.26,.061*y+fold*.71)-.41);
      const fracture=50*sat(1-27*basalt)-23*sat(1-21*abs(basalt-.074));
      const oxide=smooth(.41,.67,.62*deep+.26*chips+.28*pit);
      const a=29+51*deep+32*fold+25*chips+28*grit+51*crystal-39*holes-fracture+layer;
      r=a+27*oxide;g=a+7;b=.95*a+13-28*oxide;
    }
    data[k]=r;data[k+1]=g;data[k+2]=b;data[k+3]=255;
  }
  return {width,height,data};
}

// One relief mesh, with binding weights for the different timings of the
// defensive plates. The limbs can brace without moving their contact patch.
function form(lite) {
  const {point,sweep,tube,egg,finish}=sculpture();
  const bones=[];
  const group=(kind,extra={})=>bones.push({kind,...extra})-1;
  const shell=group('shell'),lower=group('jaw'),crown=group('crown');
  const n=lite?6:10,m=lite?10:16;
  const ink=id=>()=>dye(id);
  function rock(center,axes,tilt,part=shell,levels=n,sides=m,key=0,finish=crust) {
    const [x,y,z]=center,[rx,ry,rz]=axes,a=cos(tilt),b=sin(tilt);
    const surface=(u,v)=>{
      const s=sin(PI*u),c=cos(PI*u),t=TAU*v;
      const cut=1+.071*sin(t*4+key+u*5)*s+.06*cos(t*3-7*u+key)*s+.07*sin(14*u+key)
        +.026*cos(t*8+key*4-11*u)*s;
      const X=rx*cut*signedPower(s*sin(t),.83),Y=ry*cut*signedPower(s*cos(t),.78);
      const Z=rz*signedPower(c,.79)*(cut+.037*cos(t*7+key)*s);
      return [x+a*X-b*Y,y+b*X+a*Y,z+Z];
    };
    sweep(levels,sides,(u,v)=>{
      const p=surface(u,v);
      // UVs follow each valve instead of projecting through the entire
      // carapace; a steep, vertical front retains its granular chitin.
      const X=(p[0]-x)/rx,Y=(p[1]-y)/ry,Z=(p[2]-z)/rz;
      const coat=finish===crust?[.5+.29*X-.091*Z+.041*sin(key),.39+.198*Y+.049*Z+.037*cos(key)]:finish(u,v,p);
      const recess=.5+.5*cos(7*TAU*v+key)*sin(17*u);
      point(p,coat,part,0,.78+.13*sin(PI*u)*cos(TAU*v)+.083*recess,.54+.25*recess);
    });
    return surface;
  }
  // Small cone colonies embedded in the front plates. Their independent
  // lips give a familiar scale to a jaw spanning over forty metres.
  function chimney([x,y,z],radius,part,seed) {
    const rows=[[1.25,-.94,2],[1.07,.15,3],[.79,.84,5],[.51,.89,6],[.38,.61,3],[0,.33,0]];
    sweep(rows.length-1,lite?5:8,(_,v,j)=>{
      const [w,h,c]=rows[j],angle=v*TAU;
      const r=w*radius*(1+.12*sin(angle*3+seed));
      point([x+r*cos(angle),y+r*sin(angle)-.21*h*radius,z+h*radius],dye(c),part,0,.77,.91);
    });
  }
  function spine(a,b,c,thick,material=crust,part=shell,len=lite?5:8,rad=lite?5:7) {
    tube(u=>a.map((x,k)=>x*(1-u)*(1-u)+2*b[k]*u*(1-u)+c[k]*u*u),
      u=>thick*(.017+.983*pow(1-u,.84))*(1+.071*sin(14*u+b[0])),
      material===crust?(u,v)=>[.1+.778*u,.391+.254*cos(TAU*v)+.029*sin(7*u)]:material,len,rad,part);
  }
  // A low cluster of ledges in the sleeping pose. The mantle rises and
  // frontal ledges hinge apart as the animal starts to draw water in.
  rock([0,12.35,-1.25],[14.6,8.8,9.1],.01,shell,n*2,m*2,4);
  rock([-.86,19,-3.55],[10.35,5.63,7.3],.07,crown,n+2,m+2,1.4);
  rock([.35,8.7,4.5],[9.65,4.6,5.52],-.024,shell,n,m,1.75,ink(1));
  rock([0,11.4,6.9],[9.85,5.65,3.57],0,shell,n+1,m+2,2.4,ink(0));
  const jaw=rock([0,6.4,7.7],[8.9,2.5,4.18],-.011,lower,n+1,m+4,1);
  for(let i=0;i<(lite?10:23);i++) {
    const scale=.085+.22*pow(.5+.5*sin(5.14*i),2);
    const u=.162+.111*cos(i*3.08+sin(i*12));
    const v=.47+.23*sin(i*1.87);
    chimney(jaw(u,v),scale,lower,i);
    if(i%3===0)chimney(jaw(u+.013,v-.029),scale*.65,lower,i+1);
  }
  // Uneven folds and a comb of short inward-facing cilia recede behind
  // the longer teeth. The throat constricts slowly with each breath.
  const throat=group('throat');
  for(const side of [-1,1]){
    const line=u=>[11.9*(u-.5),10.59+side*(.48+1.48*sin(PI*u)+.13*sin(9*PI*u+side)
      +.08*cos(16*PI*u)),10.54+.15*sin(12*PI*u)+.18*cos(7*PI*u+side)];
    tube(line,u=>.32+.07*sin(28*PI*u),ink(2),lite?25:36,lite?5:7,throat);
    const count=lite?14:24;
    for(let j=0;j<count;j++){
      const u=(j+.5)/count,p=line(u),h=.39+.23*cos(3.8*j+side)+.33*sin(PI*u);
      spine(p,[p[0]*.93,p[1]-.46*h*side,10.98],
        [p[0]*.85+.09*sin(j),p[1]-h*side,10.67],.113,ink(j%3?2:3),throat,4,4);
    }
  }
  for(const side of [-1,1]) {
    const shoulder=group('shoulder',{side});
    for(let j=0;j<4;j++) {
      const x=5.65+3.08*j,y=20.3-1.25*j,z=3.23-j*.77;
      const b=j<2?crown:shoulder;
      rock([side*x,y,z],[6.02-.34*j,3.6-.15*j,6.8-.44*j],side*(-.26-.086*j),b,n+1,m+3,side*j+2);
      spine([side*x,y+1,z-1.5],[side*(x+1.1),y+4,z-2.2],[side*(x+4.6),y+5.7-1.2*sin(j*3+side),z-3.3],
        1.45-.1*j,crust,b);
      rock([side*(x+1.9),y+1.42,z+.72],[2.38,1.61,2.53],side*(-.4),b,n,m,j+5);
    }
    for(let j=0;j<6;j++) {
      const x=side*(1.3+1.35*j), y=22-abs(x)*.16, z=-2.85+1.56*cos(j+side);
      const b=side===1?1:0;
      const length=3.03+2.74*abs(sin(j*1.3+b))+.51*sin(j*3.23+side);
      spine([x,y,z],[x+side*.6,y+length*.42,z+1],[x+side*2.6,y+length,z-.5],1.41,crust,crown);
      if(j%2===0)spine([x+side*.65,y+length*.43,z+.25],[x-side*.4,y+length*.65,z+.16],
        [x-side*.86,y+length*.8,z+.8],.42,crust,crown,4,5);
    }
    // Four arches per side, made of mineral plates over the joints.
    for(let j=0;j<4;j++){
      const x=13.4+j*.55,y=11.25+1.3*j,z=5.8-4.34*j;
      const X=[18.6,22.7,25.3,22][j],Y=[12.5,16.5,19.7,17][j],Z=[9,6,.1,-6.5][j];
      // The foremost legs curve back below the jaw. Looking up from
      // the saddle, you can follow them all the way into the rock.
      const tip=[7.1,23.4,29.45,26.4][j],footZ=[8.4,10.4,3.8,-8.1][j];
      const limb=group('limb',{j,side,X,Y,Z});
      const root=[side*x,y,z],knee=[side*X,Y,Z];
      const path=u=>[side*(X+(tip-X)*u+(j ? .78 : -2.3)*sin(PI*u)),
        Y*pow(1-u,.85),mix(Z,footZ,u)];
      tube(u=>[side*(mix(x,X,u)+.22*sin(PI*u)),mix(y,Y,u)+1.15*sin(PI*u),mix(z,Z,u)],
        u=>2.02+.36*sin(PI*u)+.16*cos(16*u),crust,n,lite?6:10,limb,()=>.18);
      rock(root,[3.05,2.86,2.2],.15*side,limb,n,m,side+j);
      rock(knee,[2.54,2.37,2.17],.24*side,limb,n,m,j+1.84);
      tube(path,u=>.16+1.96*pow(1-u,.66)+.23*sin(PI*u)*cos(19*u),crust,
        lite?11:17,lite?7:11,limb,u=>u);
      for(let l=0;l<3;l++) {
        const u=.13+.205*l,p=path(u);
        spine(p,[p[0]+side*1.25,p[1]+1,p[2]+.45],
          [p[0]+side*(3.05-l*.34),p[1]+2.65-.54*l,p[2]+1.13],
          .9-.1*l,crust,limb,lite?4:6,5);
      }
    }
    // Retracting mouth guards and a dark filter basket lined with chitin.
    const tusk=group('tusk',{side});
    const guard=rock([side*8.66,11.05,9.24],[3.56,5.61,4.17],-.35*side,tusk,n+2,m+3,1.2);
    for(let i=0;i<(lite?5:12);i++){
      const u=.129+.088*cos(i*45.96);
      const v=.31+.21*sin(i*5.37+.7*side);
      chimney(guard(u,side*v),.09+.19*pow(cos(i*2.74),2),tusk,i);
    }
    spine([side*8.4,12.24,11.4],[side*11.35,5.85,15.81],[side*4.25,4.83,16.34],2.17,crust,tusk,13,lite?7:11);
    spine([side*8.86,8.78,13.05],[side*7.1,7.42,14.1],[side*6.55,5.73,15.51],.74,ink(4),tusk);
    for(let j=0;j<5;j++) {
      const x=side*(.58+j*1.18+.13*sin(3.8*j+side)),f=abs(x)/6;
      const h=1.95+.91*sin(j*2.44+side)+.42*cos(5.73*j+.31*side);
      const X=x+.43*side;
      const lean=.24*sin(j*2.65+side),w=.3+.09*cos(3.1*j+.63*side);
      spine([X,13.17,10.15],[X+.33*side,13.05,10.76],
        [X+.11*side,11.85+.41*sin(j*4.6),11.02],.154,enamel,shell,lite?4:7,6);
      const top=[x,13.89+.27*f,10.41],bottom=[x+.24*side,7.17,10.38];
      egg(top,[w*1.7,.47,.56],ink(3),shell,0,5,8,.33);
      egg(bottom,[w*1.6,.52,.65],ink(3),lower,0,5,8,.31);
      spine(top,[x+lean,13.04-.32*h,11.79],[x*.83-lean,12.63-h,10.93+.16*j],
        w*1.17,enamel,shell,lite?6:10,lite?6:9);
      spine(bottom,[x+.25*side,8.29,11.91],[x*.94+.26*cos(j*4.7),8.14+.72*h,11.01],
        w,enamel,lower,lite?6:10,lite?6:9);
    }
    for(let j=0;j<6;j++) {
      const fan=group('gill',{side,j});
      const x=side*(10.8+.97*j),y=15.2-.54*j,z=9.8-.83*j;
      const ray=u=>[x+side*(1.27*sin(u*PI)-1.22*u),y-7*u,z+.69*sin(PI*u)];
      tube(ray,u=>.15+.57*sin(PI*u),crust,9,lite?5:8,fan);
      tube(u=>{const p=ray(u);return [p[0]+side*.5,p[1]-.15,p[2]+.16];},
        u=>.044+.23*pow(sin(PI*u),.55),()=>cold(j%2?6:7),10,6,fan);
    }
    // The lower shelf hides the feed baskets until the carapace lifts.
    rock([side*4.63,15.15,8.73],[6.62,2.93,2.74],side*.12,shell,n,m+3,2);
    rock([side*5.98,17.88,9.16],[7.33,1.92,3.04],side*.17,crown,n,m+4,3.3);
    const brow=rock([side*6.3,18.26,11.46],[5.5,.89,1.22],side*.16,crown,n,m,side);
    // Crumbling ledges and burrowed pockets above the eyes cast a broken
    // contour against the water. Keep every colony fixed to its own plate.
    for(let k=0;k<(lite?11:24);k++){
      // Attach to a real sampled vertex, even on the coarser Lite grid.
      const u=(1+k%(lite?2:3))/n,v=Math.round(((k*.6180339)%1-.5)*m*.67)/m;
      const radius=.081+.223*(.5+.5*cos(k*2.4+side));
      chimney(brow(u,v),radius,crown,k);
    }
    // Six slit eyes, each swivelling about its own centre. The iris
    // fibres contract behind each hood as the animal wakes.
    for(let j=0;j<3;j++) {
      const x=side*(2.56+2.23*j),y=15.22+.32*j+.21*j*j,z=11.91-.09*j;
      const r=[1.22,.87,.53][j], eye=group('eye',{x,y,z,j,side,r});
      egg([x,y,z-.56*r],[1.21*r,1.07*r,.93*r],ink(0),shell,0,n,m+3,.28);
      for(const lip of [-1,1]){
        const rim=u=>{
          const h=cos(PI*u),k=sin(PI*u);
          return [x+1.17*r*h,y+r*(lip*.73*k+.146*side*h+.043*cos(12*u+j)),z+r*(.026+.35*k)];
        };
        tube(rim,u=>r*(.053+.158*sin(PI*u)),(u,v)=>[.09+.75*u,.39+.12*cos(v*TAU)+.089*j],
          lite?12:20,7,eye,()=>0);
      }
      const rings=[[0,0,.59,0],[.15,.41,.58,.1],[.23,.56,.55,.18],
        [.35,.63,.52,.29],[.55,.73,.46,.48],[.83,.81,.36,.71],[.99,.81,.21,.9],[1.08,.83,.03,1]];
      sweep(rings.length-1,lite?19:34,(_,v,l)=>{
        const [rx,ry,dz,radial]=rings[l],a=TAU*v;
        const uv=[(3+504*v)/1024,(481.5+29*radial)/512];
        point([x+.908*rx*r*cos(a),y+.879*ry*r*sin(a),z+dz*r],uv,eye,1-smooth(.15,.64,radial),.92,.25);
      },false);
      egg([x-.182*r,y+.279*r,z+.58*r],[.045*r,.054*r,.036*r],()=>cold(4),eye,0,4,6,.1);
    }
    // Rock encrustations: little fused chimneys with indented, calcified lips.
    for(let i=0;i<(lite?9:21);i++){
      const x=side*(1.6+14.7*abs(sin(i*22+side))),z=3.5+2.6*sin(30*i+1.7*side);
      const y=21.1-abs(x)*.207+1.2*cos(i*1.94),r=.27+.56*abs(cos(i*3.118));
      const wall=[[1.37,0,2],[1.06,.82,4],[.8,1.66,3],[.65,1.87,5],[.46,1.73,4],[.47,.94,0],[0,.91,0]];
      sweep(wall.length-1,lite?6:8,(_,v,l)=>{
        const [a,b,j]=wall[l],theta=TAU*v;
        point([x+r*(a*cos(theta)+.26*b),y+r*b,z+r*a*sin(theta)],dye(j),crown,0,.77,.88);
      });
    }
  }
  return {bones,base:finish()};
}

// The rest pose is the full silhouette folded into itself. A fixed upper
// shell lifts off the lower jaw; spread is staggered outwards from the eyes.
function bindPose({bones,base}) {
  const {pos,links}=base;
  const foot=new Float32Array(pos.length/3);
  let floorSource=null;
  function brace(groundAt){
    for(let j=0,i=0;i<pos.length;j++,i+=3) {
      const bone=bones[links[2*j]];
      // The immobile underside of the sleeping mantle now settles over
      // a ridge several metres higher than the rear pair of legs.
      const limit=bone.kind==='shell'?9:bone.kind==='limb'?bone.Y*.79:-Infinity;
      if(pos[i+1]>=limit)continue;
      const clearance=groundAt?groundAt(pos[i],pos[i+2]):0;
      foot[j]=Number.isFinite(clearance)?clearance:0;
    }
  }
  return (out,t,wx,wy,wz,wake,groundAt,tide)=>{
    if(groundAt!==floorSource){brace(groundAt);floorSource=groundAt;}
    const air=smooth(.09,.91,wake);
    const breath=air*(sin(t*.62)*.23+.12*sin(t*1.19))+.04*sin(t*.27);
    const lift=(air-1)*4.35+breath;
    const flow=tide?.current??0,night=tide?.blackwater??0;
    // An in-place change in light makes the already-awake colony shield
    // its eyes, then reopen them in the new order. Its feet never slide.
    const blink=tide?.adapting?smooth(0,.72,tide.age)*(1-smooth(.9,2.86,tide.age)):0;
    for(const b of bones) {
      b.dx=0;b.dy=lift;b.dz=0;
      switch(b.kind) {
        case 'shell':break;
        case 'throat':b.draw=.81+air*(.12+.11*sin(t*.74-.52));break;
        case 'crown':b.dy+=1.47*(air-1)+.2*breath;b.dz=1.08*(1-air);break;
        case 'jaw':b.dy+=4.77*(1-smooth(.39,.89,wake))+.22*air*sin(t*.79+2);b.dz=(1-air)*2.41;break;
        case 'tusk':
          b.dx=b.side*((smooth(.23,.89,wake)-1)*4.66+air*.31*sin(t*.71+b.side*.6));
          b.dy+=3.14*(1-air)+.23*air*sin(t*.79+b.side*.2);
          b.dz=-(1-air)*.95;break;
        case 'shoulder':b.dx=b.side*(air-1)*1.97;b.dy+=(air-1)*1.2;break;
        case 'limb':
          b.dy=lift-.75*(1-air)*sin(.58*b.j);
          b.dx=(air-1)*b.side*(1.68+.36*b.j);break;
        case 'gill':{
          const spread=smooth(.26+.063*b.j,.63+.06*b.j,wake-.225*flow*b.side*air-.4*blink);
          b.dx=b.side*(spread-1)*(2.25+.63*b.j);
          b.dy+=.4*sin(.65*t+.42*b.j)*spread;
          b.dz=spread*(.5+.54*sin(1.24*t-.76*b.j))-3.8*(1-spread);break;
        }
        case 'eye':{
          const lid=wake*(1-blink)-.22*flow*b.side*air+night*(.149*b.j-.213);
          b.open=smooth(.12+.085*b.j,.38+.10*b.j,lid)*(1-.065*pow(max(0,cos(.61*t+b.side*.21-b.j*.41)),19));
          // Turn the entire curved iris around the socket, rather than
          // sliding a flat pupil over a fixed dark centre at a steep angle.
          const dx=wx-b.x,dz=max(.01,wz-b.z+.56*b.r);
          const yaw=min(.78,max(-.78,Math.atan2(dx,dz)));
          const pitch=min(.54,max(-.86,Math.atan2(wy-b.y-lift,hypot(dx,dz))));
          b.cy=cos(yaw);b.sy=sin(yaw);b.cp=cos(pitch);b.sp=sin(pitch);
          b.dilate=.24-.32*air+.12*sin(.46*t+.2*b.j)+air*(.22*night-.08*flow);break;
        }
      }
    }
    for(let i=0,j=0;i<pos.length;i+=3,j++) {
      const b=bones[links[j*2]],x=pos[i],y=pos[i+1],z=pos[i+2];
      if(b.kind==='eye') {
        const pivot=b.z-.56*b.r;
        const xx=(x-b.x)*(1+links[j*2+1]*b.dilate);
        const yy=y-b.y+.14*b.side*xx,zz=z-pivot+.08*b.r;
        const forward=b.cp*zz-b.sp*yy;
        out[i]=b.x+b.cy*xx+b.sy*forward;
        out[i+1]=b.y+lift+(b.cp*yy+b.sp*zz)*b.open;
        out[i+2]=pivot+b.cy*forward-b.sy*xx-(1-b.open)*1.7;
      } else if(b.kind==='throat') {
        out[i]=x;
        out[i+1]=10.59+lift+(y-10.59)*b.draw;
        out[i+2]=z;
      } else if(b.kind==='limb') {
        const move=smooth(.27,.92,y/b.Y);
        const contact=1-smooth(.001,.79,y/b.Y);
        out[i]=x+b.dx*move;
        out[i+1]=max(.018+foot[j],y+b.dy*move+contact*foot[j]);
        out[i+2]=z;
      } else {
        out[i]=x+b.dx;
        // Compression fades out as the mantle heaves clear. Only the
        // underside is fitted; the articulated jaw and eyes remain rigid.
        const vy=y+b.dy;
        if(b.kind==='shell'&&y<9&&groundAt) {
          const limit=foot[j]+.045;
          out[i+1]=limit+max(0,vy-limit)*smooth(0,.85,vy-limit);
        } else out[i+1]=vy;
        out[i+2]=z+b.dz;
      }
    }
  };
}

function pigment(B,scene,atlas) {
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
      vP=p.xyz; vN=mat3(world)*normal; vUV=uv;vSkin=dermis;
    }`;
  const fragmentSource=`
    precision highp float;
    varying vec3 vP,vN;
    varying vec2 vUV,vSkin;
    uniform sampler2D pigment;
    ${waterGLSL}
    void main(){
      vec3 n=vN*inversesqrt(max(1.e-12,dot(vN,vN)));
      if(dot(wEye-vP,n)<0.)n=-n;
      vec3 coat=texture2D(pigment,vUV).rgb;
      float pulse=.55+.085*sin(wFrame.x*1.1+vP.y*2.15);
      float flash=step(.94,vUV.y)*mix(.65,pulse,step(.5,vUV.x));
      vec3 color=waterShadeMonster(coat,n,vP,vSkin.y,vSkin.x,coat*flash,vec3(.46,.77,.16));
      vec3 d=vP-wEye;
      float dist=max(.001,length(d));
      vec3 dir=d/dist;
      gl_FragColor=vec4(mix(wHaze(dir)+wVolume(dir,dist),color,smoothstep(22.,52.,-wEye.y)),1.);
    }`;
  const material=new B.ShaderMaterial('False Reef / carapace',scene,{vertexSource,fragmentSource},{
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

export function createFalseReef(B,scene,{low=false}={}) {
  const root=new B.TransformNode('False Reef / the drowned gate',scene);
  const atlas=patina(),profiles=new Map();
  const gpu=scene.metadata?.software||scene.getEngine() instanceof B.NullEngine?null:pigment(B,scene,atlas);
  let active,disposed=false,clock=0,wx=0,wy=13,wz=38,wake=0,bed=null,tide;
  function profile(lite) {
    const data=form(lite),{base}=data,pose=bindPose(data);
    const positions=base.pos.slice(),normals=new Float32Array(positions.length);
    const mesh=new B.Mesh('False Reef / '+(lite?'light':'full'),scene);
    mesh.parent=root;mesh.isPickable=false;
    mesh.setVerticesData('position',positions,true);
    mesh.setVerticesData('normal',normals,true);
    mesh.setVerticesData('uv',base.uv);
    mesh.setVerticesData('dermis',base.skin,false,2);
    mesh.setIndices(base.idx);
    mesh.metadata={wildlife:true,monsterOptics:[.46,.77,.16],id:'false-reef',skin:base.skin,canvas:atlas,radius:45};
    if(gpu)mesh.material=gpu.material;
    mesh.setBoundingInfo(new B.BoundingInfo(new B.Vector3(-32,-30,-15),new B.Vector3(32,32,18)));
    let stamp=-Infinity,lastWake=-1,px,py,pz,lastGround;
    function animate(force=false) {
      if(!force && lastGround===bed && wake===lastWake &&
        ((clock===stamp && px===wx && py===wy && pz===wz)||
        (clock>stamp&&clock-stamp<(lite?1/24:1/48))))return;
      stamp=clock;lastWake=wake;px=wx;py=wy;pz=wz;lastGround=bed;
      pose(positions,clock,wx,wy,wz,wake,bed,tide);
      B.VertexData.ComputeNormals(positions,base.idx,normals,{useRightHandedSystem:true});
      mesh.updateVerticesData('position',positions,false,false);
      mesh.updateVerticesData('normal',normals,false,false);
    }
    return {mesh,animate};
  }
  function setQuality(mode){
    if(disposed)return;
    const lite=mode==='lite'||mode==='low';
    if(!profiles.has(lite))profiles.set(lite,profile(lite));
    const next=profiles.get(lite);
    if(next===active)return;
    active?.mesh.setEnabled(false);
    active=next;active.mesh.setEnabled(true);active.animate(true);
  }
  function update(t,playerLocalDirection,playerLocalDistance=40,{wake:state=0,groundAt,tide:water}={}) {
    if(disposed)return;
    const d=playerLocalDirection;
    const n=d?hypot(d.x,d.y,d.z):0;
    if(n>.0001 && Number.isFinite(n) && playerLocalDistance>0 && Number.isFinite(playerLocalDistance)){
      const length=playerLocalDistance/n;
      wx=d.x*length;wy=d.y*length;wz=d.z*length;
    }else {wx=0;wy=13;wz=38;}
    clock=t;
    wake=sat(state);
    bed=groundAt||null;
    tide=water;
    active.animate();
  }
  function dispose() {
    if(disposed)return;
    disposed=true;root.dispose();
    gpu?.material.dispose(false,false);
    gpu?.texture.dispose();profiles.clear();
  }
  setQuality(low?'lite':'high');
  return {root,update,setQuality,dispose};
}
