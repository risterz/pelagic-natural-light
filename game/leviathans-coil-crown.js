/**
 * Mirrorcoil & Crown Hydra. Local metres, +Z toward the observer. Each animal
 * has one animated, depth-tested surface shared by the lens, WebGL and CPU.
 * Eyes aim in the moving parent head's frame, not in screen space.
 */
import {sculpture} from './expansion-wildlife.js';
import {bindWater,waterGLSL} from './water.js';

const {min,max,abs,hypot,cos,sin,sqrt,pow,exp,PI,atan2}=Math, TAU=2*PI;
const clamp=(v,l=0,h=1)=>max(l,min(h,v));
const ink=i=>[(i+.5)/8,.875], glint=i=>[(i+.5)/8,.96875];
const skin=(u,v)=>[.015+.97*clamp(u),.014+.496*clamp(v)];
const foil=(u,v)=>[.015+.97*clamp(u),.527+.27*clamp(v)];
const enamel=(u,v)=>skin(u,.5-.48*cos(TAU*v));
const solid=i=>()=>ink(i), lamp=i=>()=>glint(i);
const optics={Mirrorcoil:[.68,.72,.18],'Crown Hydra':[.71,.50,.44]};

// Seeded, coherent stains. Noise affects the spacing and meander of the
// growth lines and vessels as well as the colour across each scale.
function tideField() {
  const field=new Float32Array(128*128);
  let seed=1597;
  for(let i=0;i<field.length;i++){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    field[i]=seed/2147483648-1;
  }
  return (x,y)=>{
    const a=Math.floor(x),b=Math.floor(y);
    let u=x-a,v=y-b;
    u=u*u*(3-2*u);v=v*v*(3-2*v);
    const i=a&127,j=(a+1)&127,k=(b&127)<<7,m=((b+1)&127)<<7;
    return (field[k+i]*(1-u)+field[k+j]*u)*(1-v)+(field[m+i]*(1-u)+field[m+j]*u)*v;
  };
}

// One continuous atlas per animal. The shell and hide occupy the first
// chart, chromatophores / fins the second. The eye has its own polar chart
// inside the emissive strip, sampled by the actual rotating corneal cap.
function pigments(coil) {
  const width=1024,height=512,data=new Uint8ClampedArray(width*height*4);
  const tones=coil?[
    [4,7,14],[31,13,26],[74,45,56],[110,94,92],
    [158,117,94],[183,176,157],[43,30,51],[80,58,64],
    [43,23,12],[114,64,28],[196,146,86],[199,233,228],
    [22,44,50],[35,85,100],[74,141,156],[147,217,226]
  ]:[
    [4,6,12],[31,12,22],[65,31,41],[63,53,62],
    [122,83,71],[175,142,112],[97,38,35],[114,47,41],
    [45,17,13],[95,43,27],[189,108,45],[218,238,229],
    [47,20,19],[81,36,24],[129,67,38],[172,114,63]
  ];
  const field=tideField();
  for(let j=0,k=0;j<height;j++)for(let i=0;i<width;i++,k+=4) {
    const grit=field(i*1.17,j*1.13);
    let r,g,b;
    if(j>=416) {
      [r,g,b]=tones[(i>>7)+(j>=480?8:0)];
      if(j>=480&&i<384) {
        const angle=(i-3)/377*TAU,h=clamp((j-482)/27);
        const arc=angle+.041*sin(4*angle+h*2.5)+.023*grit;
        const fibre=.68*field(arc*19,h*2.7)+.32*field(arc*42,h*5.4);
        const root=clamp((h-.17)*5);
        const limbus=clamp((1-h)*5.9);
        const ring=exp(-((h-.54+.058*fibre)**2)*145);
        const shade=.83-.24*sin(angle); // upper lid shades the iris
        const w=(.058+root*limbus*(.66+.38*fibre+.08*grit+.25*ring))*shade;
        r=(coil?238:225)*w;g=(coil?158:91)*w+10*ring;b=(coil?82:38)*w+14*ring;
      } else {
        const grain=grit*(j>=480?4:10);
        r+=grain;g+=grain;b+=grain;
      }
    } else {
      const u=i/width,v=j/266;
      const bloom=field(u*10,v*4),mottle=field(u*34+1.1*bloom,v*12+bloom);
      const pores=field(i*.24+1.2*mottle,j*.22);
      const grain=25*bloom+17*mottle+12*pores+7*grit;
      if(j>=266) {
        const y=(j-266)/148;
        if(coil){
          const band=sin(54*u+1.7*mottle+2.4*bloom+5*y);
          const fleck=clamp((pores+.37*mottle-.25)*3);
          const sucker=clamp((y-.69)*4.5);
          const n=grain+18*band+38*fleck+38*sucker;
          r=99+n;g=59+.85*n+6*fleck;b=65+.83*n+12*sucker;
        } else {
          const ray=u*8.8+.15*sin(y*6+2*bloom)+.048*mottle;
          const vein=pow(max(0,cos(TAU*ray*3+4*bloom)),10);
          const branch=pow(max(0,sin(TAU*(ray*5+y*1.8)+2.8*mottle)),8);
          const silk=cos(TAU*ray*10+pores);
          const n=grain+16*silk+33*vein+18*branch+44*y;
          r=91+n+26*y;g=32+.77*n+12*y;b=39+.81*n+20*y;
        }
      } else if(coil) {
        // Uneven chalk seams, nacre bands and chipped, dark scallops.
        const growth=u*46+.23*sin(5*v+7*u)+.11*mottle+.035*pores;
        const line=cos(TAU*growth),fine=cos(TAU*growth*4.27+1.1*bloom);
        const band=pow(.5+.5*line,8),pearl=clamp(.32+1.2*bloom+.65*mottle);
        const wear=clamp((mottle+.75*pores-.43)*2);
        const inked=clamp((.5+.5*line+v*.55+.36*bloom-.96)*4);
        const n=grain+9*fine+45*band+46*pearl+29*wear-66*inked;
        const fringe=cos(22*v+18*u+4.5*bloom+2*mottle);
        r=130+n+20*fringe;g=106+.94*n-16*fringe;b=104+.91*n+17*pearl+19*sin(12*u+9*v+3*mottle);
      } else {
        // Staggered scale beds: overlapping crescents with shadow under
        // each rim. Local shear breaks up the regularity of the rows.
        const a=u*39+.46*bloom+.19*mottle;
        const row=Math.floor(a),x=a-row;
        const b0=v*14+.5*(row&1)+.37*mottle+.28*bloom;
        const y=b0-Math.floor(b0)-.5;
        const rim=x-.92+1.68*y*y+.06*pores;
        const ridge=clamp(1-abs(rim)*11),shadow=clamp(1-abs(rim-.114)*8);
        const scuff=clamp(.4+field(row,b0-y)+.47*pores);
        const n=grain+scuff*26+(29+scuff*28)*ridge-31*shadow+23*v;
        r=58+n;g=42+.88*n;b=48+.91*n;
      }
    }
    data[k]=r;data[k+1]=g;data[k+2]=b;data[k+3]=255;
  }
  return {width,height,data};
}

function curve(path,u) {
  const n=path.length-1,q=clamp(u)*n,i=min(n-1,q|0),t=q-i;
  const a=path[max(0,i-1)],b=path[i],c=path[i+1],d=path[min(n,i+2)];
  return b.map((p,k)=>p+.5*t*(c[k]-a[k]+t*(2*a[k]-5*p+4*c[k]-d[k]+t*(3*(p-c[k])+d[k]-a[k]))));
}

// A short displacement table lets individual plates, hairs and lights ride
// exactly the same animation as an arm or neck without per-vertex trig.
function rig(lite) {
  const parts=sculpture(),bones=[null],eyes=[];
  function joint(start,move,parent=0) {return bones.push({start,move,parent})-1;}
  function flex(motion,parent=0) {
    const n=lite?24:48,d=new Float32Array(3*(n+1));
    const id=joint(s=>{
      for(let i=0;i<=n;i++)motion(i/n,s,d,3*i);
    },(p,k,w)=>{
      const u=clamp(w)*n,j=min(n-1,u|0),v=u-j,a=3*j;
      p[k]+=d[a]+(d[a+3]-d[a])*v;
      p[k+1]+=d[a+1]+(d[a+4]-d[a+1])*v;
      p[k+2]+=d[a+2]+(d[a+5]-d[a+2])*v;
    },parent);
    return {id,end:d.subarray(3*n)};
  }
  function turn(origin,angles,parent=0) {
    const [ox,oy,oz]=origin;
    let ca,sa,cb,sb,cc,sc,dx,dy,dz;
    const id=joint(s=>{
      const [yaw,pitch,roll=0,drift]=angles(s);
      ca=cos(yaw);sa=sin(yaw);cb=cos(pitch);sb=sin(pitch);cc=cos(roll);sc=sin(roll);
      dx=ox+(drift?.[0]||0);dy=oy+(drift?.[1]||0);dz=oz+(drift?.[2]||0);
    },(p,k)=>{
      const x=p[k]-ox,y=p[k+1]-oy,z=p[k+2]-oz;
      const X=x*cc-y*sc,Y=x*sc+y*cc,Z=z*cb-Y*sb;
      p[k]=dx+X*ca+Z*sa;p[k+1]=dy+Y*cb+z*sb;p[k+2]=dz+Z*ca-X*sa;
    },parent);
    // Inverse transform puts the player's actual position in this joint's
    // bind frame, even while an articulated parent rolls and looks around.
    function local(s) {
      const x=s.x-dx,y=s.y-dy,z=s.z-dz;
      const X=x*ca-z*sa,Z=z*ca+x*sa,Y=y*cb-Z*sb;
      return [ox+X*cc+Y*sc,oy+Y*cc-X*sc,oz+Z*cb+y*sb];
    }
    return {id,local};
  }
  function finish() {
    const base=parts.finish();
    if(base.pos.length/3>=65536)throw Error('Boundary animal exceeds 16-bit mesh capacity');
    function pose(s,p) {
      for(let i=1;i<bones.length;i++)bones[i].start(s);
      p.set(base.pos);
      for(let j=0,k=0;j<base.links.length;j+=2,k+=3){
        const w=base.links[j+1];
        let b=base.links[j];
        while(b){const a=bones[b];a.move(p,k,w);b=a.parent;}
      }
    }
    return {base,pose,eyes};
  }
  return {...parts,lite,eyes,turn,flex,joint,finish};
}

// The iris is a cap on a true spherical eye. Swivelling the cap carries its
// pupil, concentric striations and specular flecks across the globe.
function eye(rig,head,center,r,side,coil=false) {
  const {lite,turn,egg,point,sweep,eyes}=rig,[x,y,z]=center;
  const look=turn(center,s=>{
    const [px,py,pz]=head.local(s);
    return [clamp(atan2(px-x,max(1,pz-z))*1.12,-.61,.61),
      clamp(atan2(py-y,max(1,hypot(px-x,pz-z)))*1.12,-.47,.47)];
  },head.id).id;
  const rec={center,side,pupil:-1};eyes.push(rec);
  const n=coil?(lite?26:56):(lite?14:24);
  egg(center,[r,r,r],solid(0),head.id,0,lite?7:12,n,.08);
  function cap(a,b,lift,uv){
    return point([x+r*a,y+r*b,z+r*(sqrt(max(.005,1-a*a-b*b))+lift)],uv,look,0,1,.08);
  }
  // A limbal ring under the cornea; the seam sits at the outer canthus.
  // Angle and radius are independent texture coordinates. No bands made
  // of solid-coloured concentric polygons when photographed up close.
  sweep(lite?6:9,n,(u,v)=>{
    const a=TAU*v,h=.841*u,X=h*cos(a);
    const Y=h*sin(a)*(coil?.82:.57)+X*side*.18+(coil?.079*X*X:0);
    cap(X,Y,.017,[.003+v*.368,.943+.051*u]);
  },false);
  sweep(3,n,(u,v,i,j)=>{
    const a=TAU*v,X=u*cos(a)*(coil?.58:.147);
    const Y=u*sin(a)*(coil?.184:.445)+X*side*.18+(coil?.31*X*X:0);
    const index=cap(X,Y,.034,ink(0));
    if(!i&&!j)rec.pupil=index;
  });
  for(const [cx,cy,w,h] of [[-.195,.16,.087,.059],[-.319,.123,.032,.021]]){
    sweep(2,7,(u,v)=>cap(cx+w*u*cos(TAU*v),cy+h*u*sin(TAU*v),.054,glint(3)));
  }
  // Scleral rim runs back into the skin. An asymmetric raised upper fold
  // occludes a little of the iris as it swivels past the stationary lid.
  for(const sign of [-1,1]){
    const rim=(u,d)=>{
      const X=.981*cos(PI*u),s=sin(PI*u);
      const Y=sign*(coil?(sign===1?.53:.57):.395)*s+side*.18*X+.047*X*X;
      const Z=sqrt(max(.03,1-X*X-Y*Y));
      return [x+r*X*(1+d),y+r*(Y+d*sign*s),z+r*(Z+.059-d*.71)];
    };
    sweep(lite?10:18,4,(u,v)=>{
      const d=(.43+.06*sin(8*u+side))*v;
      point(rim(u,d),coil?foil(.15+.54*u,.43+.41*v):skin(.27+.4*u,.75-.39*v),
        head.id,0,.48+.52*v,.26+.19*v);
    },false);
    rig.tube(u=>rim(u,.012),u=>r*(.016+(sign===1?.076:.045)*sin(PI*u)),
      solid(sign===1?2:4),lite?9:16,lite?4:6,head.id);
  }
}

function mirrorcoil(lite) {
  const R=rig(lite),{point,sweep,tube,egg,turn,flex}=R;
  // A true whorl: each new chamber nestles against the smaller previous
  // turn. At the opening the last suture rolls back into a heavy lip.
  const spiral=TAU*2.54;
  function shell(q,a,lift=0) {
    const k=q-.37,r=23*exp(-.214*q),b=.69*r;
    const ribs=pow(.5+.5*cos(39*q+1.4*sin(a)+.68*sin(q*4.1)),3);
    const wear=.011*sin(29*q+13*a)*cos(5*q-28*a);
    const width=b*(1+.04*ribs+.037*cos(3*a)+.04*cos(9*a)+wear)+.11;
    const radial=r+(width+lift)*cos(a);
    return [-8+radial*cos(k),-2.2+radial*sin(k),
      -1.6+(width*.76+1.54+lift)*sin(a)];
  }
  const whorl=(q,a)=>skin((exp(-.16*q)-.0778)/.9222,.5+.49*cos(a));
  sweep(lite?122:238,lite?24:48,(u,v)=>{
    const q=(1-u)*spiral,a=TAU*v;
    point(shell(q,a),whorl(q,a),0,0,.75+.21*cos(a),.24+.12*sin(11*q+4*a));
  });
  // Fluted lips lap the surface from the umbilicus outwards. The thick
  // side catches light, the worn trailing margin falls back below shell.
  for(let i=0;i<(lite?34:54);i++){
    const q=.055+i*(lite?.251:.1612)+.022*sin(1.46*i)+.019*cos(.85*i);
    const edge=exp(-.214*q);
    const seam=(u,v)=>{
      const a=PI*(.02+.93*u);
      const k=q-.106*sin(PI*u)+.029*cos(3*a+i*.47)+.011*sin(11*a+.61*i);
      const w=.077+.022*sin(a*5+i*.76);
      const s=k+w*(v-.41);
      const chip=.7+.24*sin(17*a+i*7)+.16*cos(8*a-i*2);
      const lift=edge*(1.35*chip*sqrt(max(0,sin(u*PI)))*sin(PI*pow(v,.73))-.16);
      return [shell(s,a,lift),whorl(s,a)];
    };
    sweep(lite?12:22,lite?4:6,(u,v)=>{
      const [p,uv]=seam(u,v);
      point(p,uv,0,0,.56+.44*sin(PI*v),.42+.16*cos(PI*v));
    },false);
    if(i%3===1||i>33)continue;
    const a=.42+.14*sin(7*i),p=shell(q,a),k=q-.37;
    const tip=edge*(1.76+1.15*sin(3.45*i));
    tube(u=>[p[0]+tip*u*(cos(k)-.92*u*sin(k)),
      p[1]+tip*u*(sin(k)+.92*u*cos(k)),p[2]+tip*u*.93],
      u=>edge*(1.37*pow(1-u,1.25)+.065),enamel,6,lite?5:8);
  }
  // Broken nacre, not a backlit wire. The pearl organ runs below the lip;
  // translucent nodes become visible where age has worn through the crest.
  tube(u=>shell(spiral*u,1.12+.087*sin(16*u),.078+.18*sin(69*u)),
    u=>.086+.17*exp(-4*u),lamp(4),lite?142:250,lite?4:5);
  for(let i=0;i<56;i++) {
    const q=.33+.139*i+.046*sin(i*1.2),e=exp(-.214*q),h=(.49+.24*sin(i*2.42))*e+.07;
    const p=shell(q,1.38+.21*sin(3.4*q)+.061*cos(i*2.7),h*.31);
    egg(p,[h*1.25,h*.97,h*.76],lamp(i%7===0?6:5),0,0,lite?3:4,lite?5:7,.24);
  }
  // Minute fixed colonies on the oldest, most exposed part of the whorl.
  for(let i=0;i<(lite?16:38);i++){
    const q=.63+(i%7)*.71+.047*cos(i*1.79),a=1.65+.42*sin(2.61*i)+.08*sin(i);
    const p=shell(q,a),r=.19+.23*exp(-.22*q)*(1+cos(1.1*i));
    sweep(3,lite?5:8,(u,v,j)=>{
      const b=TAU*v,h=r*[1.34,.82,.52,.18][j]*(1+.18*cos(4*b+i));
      point([p[0]+h*cos(b),p[1]+h*sin(b),p[2]+r*[-.45,.71,1.02,.15][j]],
        ink(j===3?1:5),0,0,j===3?.31:.91,.64);
    });
  }
  const mouth=shell(0,0),hub=shell(0,PI);
  sweep(lite?6:10,lite?24:40,(u,v)=>{
    const p=shell(0,TAU*v),t=u*.5;
    point([p[0]+(hub[0]+mouth[0]-2*p[0])*t,p[1]+(hub[1]+mouth[1]-2*p[1])*t+u*1.6,
      p[2]+(-1.6-p[2])*u],ink(1),0,0,.66,.42);
  });
  for(let i=0;i<3;i++)tube(u=>shell(.02+i*.047,u*TAU,.1),()=>i?.41:.96,
    (u,v)=>skin(.81+.08*u,.46+.13*sin(TAU*v)),lite?32:56,lite?5:8);

  // Four feelers on each side, with differently timed muscular waves.
  const bodyThread=(u,v)=>foil(u,.36+.18*cos(TAU*v));
  const arms=[
    [[7,-10,2],[-7,-16,2],[-23,-14,0],[-34,-2,-3],[-40,13,-6],[-52,21,-7],[-64,18,-6],[-70,9,-1],[-81,8,4]],
    [[9,-10,1],[-8,-16,1],[-26,-12,2],[-39,0,6],[-49,6,7],[-59,4,8],[-65,-5,8],[-72,-6,7]],
    [[8,-12,5],[-6,-18,5],[-26,-20,6],[-42,-15,7],[-54,-14,6],[-59,-19,2],[-55,-22,1]],
    [[9,-12,7],[-5,-15,7],[-21,-16,8],[-34,-9,9],[-41,-11,10],[-40,-16,10]],
    [[10,-12,3],[24,-10,1],[37,2,0],[43,17,-3],[51,22,-7],[64,18,-7],[70,9,-4],[81,4,1]],
    [[10,-11,5],[28,-11,4],[39,-3,6],[51,7,8],[59,7,9],[64,2,8],[62,-4,6]],
    [[10,-14,3],[24,-18,1],[39,-15,3],[52,-8,5],[65,-12,8],[70,-18,8],[67,-20,6]],
    [[8,-12,6],[20,-19,7],[33,-22,8],[43,-20,8],[48,-15,9],[45,-11,9],[41,-13,7]]
  ];
  arms.forEach((path,i)=>{
    const side=i<4?-1:1,j=i%4,phase=1.68*i;
    const {id}=flex((u,s,d,k)=>{
      const a=s.t*(.43+.028*j)-u*(5.9+1.45*j)+phase;
      const reach=u*(1-s.wake);
      d[k]=side*(u*2.05*sin(a)-reach*7);
      d[k+1]=(j<2?3.3:1.56)*u*cos(a)-reach*(j<2?6:-2.4);
      d[k+2]=u*(3.2*sin(a*.79+.44)+1.3*s.gx)-2.2*reach;
    });
    const axis=u=>curve(path,u),plates=[27,20,18,14][j];
    const radius=u=>(j===0?3.56:j===3?1.8:2.69)*pow(max(0,1-u),.74)+.04;
    const flesh=u=>radius(u)*(.986+.058*sin(u*TAU*plates+.67)+.053*cos(2.6*PI*u+i));
    tube(axis,flesh,(u,v)=>foil(.036+.81*u+.036*j,.5+.49*cos(TAU*v)),
      plates*(lite?2:4),lite?8:12,id,u=>u,[0,0,1]);
    // Cups are annular folds with dark recessed centres, not spheres.
    // The two rows lean inward as they taper toward the exploring tips.
    for(let h=2;h<plates-1;h++) {
      const u=(h+.27+.114*sin(1.4*h+i))/plates,p=axis(u),r=flesh(u),barb=j<2?1:-1;
      const size=(.326+.034*cos(h*2))*r+.042;
      const lean=(h%2?1:-1)*.27*r;
      sweep(4,lite?6:10,(w,v,l)=>{
        const a=TAU*v,k=size*[1.19,1,.74,.45,.08][l];
        point([p[0]+k*cos(a),p[1]+lean+k*.79*sin(a),p[2]+r*[.76,1.06,1.13,1.064,.974][l]],
          ink([2,4,5,3,2][l]),id,u,[.52,.88,1,.62,.24][l],.31);
      });
      if((h+2*j)%4===0)egg([p[0],p[1]+barb*.64*r,p[2]+.82*r],[size*.39,size*.26,size*.33],
        lamp(i%2?5:4),id,u,3,lite?4:6);
      if((lite||j>1)&&h%2)continue;
      const curl=.64+.4*sin(i+2.74*h);
      tube(w=>[p[0]+w*side*r*(.41+.66*w),p[1]+r*barb*(.53+1.22*w*curl),
        p[2]+r*(.39+.44*sin(PI*w))],w=>.36*r*(1-w)**1.2+.03,
        (w,v)=>foil(u+.03*w,.54+.24*sin(TAU*v)),4,lite?4:6,id,()=>u);
    }
    if(j===0||j===2) {
      // The delicate sensory thread leaves the final arm joint and hangs
      // below it under drag, instead of ending all eight chains alike.
      tube(u=>{
        const p=axis(u),r=radius(u);
        return [p[0],p[1]-.91*r-(j===0?4.6:1.8)*u*u,p[2]+r*.34];
      },u=>.12+.13*(1-u),bodyThread,lite?24:42,5,id);
    }
  });

  const head=turn([8,-9,5],s=>[.14*s.gx,.11*s.gy,.053*sin(.36*s.t),
    [.46*cos(.42*s.t),.54*sin(.64*s.t)-1+s.wake,.41*cos(.53*s.t)]]);
  const body=(u,v)=>foil(.19+.24*u,.53+.17*cos(TAU*v));
  egg([8.3,-10.5,4.3],[12,8.3,7.95],body,head.id,0,lite?12:20,lite?24:40,.31);
  // Inner hood folds wrap a single, forward-set eye.
  for(let i=0;i<4;i++)tube(u=>{
    const a=(.04+u*1.13)*PI;
    return [8.1+(7.9+i*.79)*cos(a),-8.4+(5.1+i*.78)*sin(a),9.72-i*.94+.44*sin(a*4)];
  },u=>.48+.62*sin(u*PI),body,lite?18:29,lite?6:9,head.id);
  const orbit=[8,-8.8,9.48];
  eye(R,head,orbit,5.42,0,true);
  for(const side of [-1,1]){
    tube(u=>[8+5.55*cos(PI*u),-8.75+side*(3.8+.61*side)*sin(PI*u),11.17+2.11*sin(PI*u)],
      u=>.33+.70*sin(PI*u),body,lite?16:28,8,head.id);
    for(let i=0;i<6;i++){
      const a=(.17+i*.107)*PI;
      const h=.16+.16*sin(i*.61);
      egg([8+side*6.1*cos(a),-10.3-4.88*sin(a),11.36+.32*sin(3*a)],
        [h,h,h],lamp(5),head.id,0,4,6);
    }
    for(let j=0;j<4;j++) {
      const f=flex((u,s,d,k)=>{
        const a=s.t*.75-4*u+j+side;
        d[k]=1.65*u*cos(a);d[k+1]=1.4*u*sin(a);d[k+2]=1.2*u*cos(a*.8);
      },head.id);
      tube(u=>[8+side*(2.1+.98*j+u*(9.4+3.5*j)),
        -14.1-(4.8+1.35*j)*sin(PI*u)-u*(3.6-1.9*j),
        8.42+2.78*u+.54*j],u=>.08+.91*pow(1-u,1.42),body,lite?13:18,6,f.id);
    }
  }
  return R.finish();
}

function crownHydra(lite){
  const R=rig(lite),{sweep,point,egg,tube,turn,flex}=R;
  // Wide, submerged saddle from which the five branchial columns arise.
  const mantle=flex((u,s,d,k)=>{
    d[k]=.45*u*cos(.37*s.t);d[k+1]=u*.75*sin(.7*s.t);
    d[k+2]=.52*u*cos(.65*s.t);
  });
  egg([0,-19,-2.5],[29.5,6.84,10.8],enamel,mantle.id,1,lite?12:20,lite?28:52);
  for(let i=0;i<9;i++){
    const h=(i-4)/4;
    tube(u=>[20*h*(1+.31*u),-15.3-(8.5+1.25*cos(i))*u,
      5.1+2.95*sin(PI*u)-5.34*h*h-1.93*u],u=>.15+1.04*sin(PI*u),enamel,
      lite?9:16,lite?6:10,mantle.id,()=>1);
  }
  for(const side of [-1,1]){
    const {id}=flex((u,s,d,k)=>{
      const a=.42*s.t-u*6.9+side*1.2;
      d[k]=side*u*(2.3*sin(a)-4.2*(1-s.wake));
      d[k+1]=3.32*u*cos(a)+3.4*u*(s.wake-1);
      d[k+2]=u*(3.1*sin(.78*a)+s.gx);
    });
    const rail=u=>{
      const p=curve([[13,-18,-3],[29,-17,-1],[43,-14,1],[54,-5,-.5],
        [60,7,-3],[68,15,-6],[76,12,-7],[80.6,4,-5]],u);
      p[0]*=side;return p;
    };
    const radius=u=>5.24*pow(1-u,1.01)+.12;
    tube(rail,radius,enamel,lite?30:53,lite?8:13,id);
    // Negative-scalloped pectoral membrane between successively longer
    // bony rays. They tilt and stream aft instead of billboarding.
    const flap=(u,v)=>{
      const p=rail(u);
      const opening=Math.pow(max(0,sin(u*PI)),.84);
      const h=opening*v*(14.9-3.6*abs(sin(PI*u*16)))*(.48+.52*clamp((u-.27)*5));
      return [p[0]+side*h*.61,p[1]-h,p[2]+h*.24-1.21*v*sin(35*u)];
    };
    sweep(lite?48:96,lite?3:6,(u,v)=>{
      point(flap(u,v),foil(u,.13+.84*v),id,u,.69+.25*v,.51);
    },false);
    for(let i=1;i<16;i++){
      const t=i/16;
      tube(v=>flap(t,v*1.21),v=>(.84-.43*t)*(1-v)+.032,solid(i%3?3:4),
        6,lite?4:7,id,()=>t);
      const p=rail(t),r=radius(t),h=sin(PI*t);
      tube(v=>[p[0]+side*h*v*4.8,p[1]+r*.45+h*v*7,p[2]+v*h*1.25],
        v=>r*.48*(1-v)**1.47+.02,enamel,5,lite?4:7,id,()=>t);
      egg([p[0],p[1],p[2]+r],[.55*h,.53*h,.49*h],lamp(i%3?4:5),id,t,4,6);
    }
  }

  const crowns=[
    {head:[0,8.9,4.1],scale:1.16,path:[[0,-20,1],[-2,-13,1.6],[1,-6,2],[0,.8,2.3]]},
    {head:[-20,3.2,2],scale:.97,path:[[-7,-21,-2],[-12,-14,-.6],[-19,-10,-1],[-22,-3,.9]]},
    {head:[22.3,5,1.2],scale:.94,path:[[5,-20,-2],[12,-12,-1],[17,-7,-2],[21,-2,-.9]]},
    {head:[-39.6,-.6,-2],scale:.83,path:[[-14,-19,-5],[-26,-14,-5],[-34,-13,-4],[-39,-7,-3]]},
    {head:[41.4,-2,-1.5],scale:.76,path:[[15,-19,-5],[26,-13,-6],[36,-12,-4],[41,-8,-2]]}
  ];
  crowns.forEach(({head,scale:r,path},i)=>{
    const [x,y,z]=head,phase=i*2.46,side=Math.sign(x);
    const neck=flex((u,s,d,k)=>{
      const f=s.t*(.39+.023*i)-4.88*u+phase;
      const raise=clamp(s.wake*1.35-i*.075);
      d[k]=u*(2.18*sin(f)+1.31*s.gx+side*1.6*(raise-1));
      d[k+1]=u*(1.14*cos(f*.81)+.82*s.gy+4.7*(raise-1));
      d[k+2]=u*(1.56*sin(f*.67)+.81*cos(phase+s.t*.38)+2.7*(raise-1));
    });
    const route=[...path,head],line=u=>curve(route,u);
    const width=u=>r*(3.63+2.82*(1-u)**2+.18*sin(34*u+phase)+.79*u**7);
    const hide=(u,v)=>skin(.10+.087*i+.43*u,.51-.33*cos(TAU*v));
    const plate=(u,v)=>skin(.08+.13*i+.16*u,.61+.073*cos(TAU*v));
    tube(line,width,hide,lite?24:42,lite?10:16,neck.id);
    // Tendons lie under scalloped ventral scutes. The leading edge of each
    // plate lifts while its broad root sinks below the neighbouring one.
    for(const sign of [-1,1]){
      tube(u=>{const p=line(u),b=width(u),w=.72+.085*cos(17*u+phase);
        return [p[0]+sign*w*b,p[1],p[2]+.57*b];},
        u=>r*(.18+.33*pow(sin(PI*u),2)),plate,lite?14:25,lite?4:6,neck.id);
    }
    for(let j=1;j<=8;j++){
      const u=j*.097+.009*cos(2*j+phase),p=line(u),b=width(u);
      sweep(lite?8:12,5,(s,v)=>{
        const a=PI*s,curve=sin(a),t=(v-.37)*r;
        const flare=.88+.18*v-.17*v**4+.072*sin(3*a+j)*v;
        point([p[0]+b*flare*cos(a),p[1]+2.37*t-r*(1.14-.39*cos(j+phase))*curve+.24*r*cos(a*4+j),
          p[2]+b*(.13+flare*.97*curve)+.16*r*sin(PI*v)],
          skin(.10+.084*j+.09*s,.24+.036*j+.19*v),neck.id,u,.52+.46*v,.39);
      },false);
    }
    // A pleated cowl grows from the central neck to the undersides of
    // the gill fans. It folds with the bending spine as the head rises.
    if(i===0)for(const hand of [-1,1]){
      const cowl=(u,v)=>{
        const w=.19+.81*u,p=line(w),span=pow(u,.67)*(8.9+.84*sin(17*u));
        const pleat=sin(6*TAU*u+.31*cos(5*u));
        return [p[0]+hand*(1.87*r+span*v),p[1]+(u-.64)*v*3.1,
          p[2]-2.08-5.92*v+pleat*v+.48*cos(2.8*PI*v+u*4)];
      };
      sweep(lite?18:30,lite?5:9,(u,v)=>{
        point(cowl(u,v),foil(.18+.59*u,.09+.71*v),neck.id,.19+.81*u,.43+.33*v,.42);
      },false);
      for(let j=2;j<7;j++){
        const u=j/6;
        tube(v=>cowl(u,v),v=>r*(.051+.26*(1-v)),plate,lite?5:8,4,neck.id,()=>.19+.81*u);
      }
    }
    // Roll, gaze and breathing rates differ. The outer heads first peer
    // across each other, then converge as the swimmer nears the rim.
    const skull=turn(head,s=>{
      const xz=max(1,s.z-z),scan=(1-.38*s.wake)*sin(phase+s.t*(.34+.04*i));
      return [clamp(.71*atan2(s.x-x,xz)+.24*scan,-.76,.76),
        clamp(.66*atan2(s.y-y,hypot(s.x-x,xz))+.066*cos(s.t*.65+phase),-.41,.41),
        -.12*side+.135*sin(s.t*(.26+.017*i)+phase),neck.end];
    });
    const aim=skull.id;
    const at=(a,b,c)=>[x+r*a,y+r*b,z+r*c];
    const radii=(a,b,c)=>[r*a,r*b,r*c];
    const facets=lite?12:20;
    // Long bent skull and paired cheeks enclasp the vertical mouth.
    sweep(lite?14:24,facets,(u,v)=>{
      const a=TAU*v,h=sqrt(max(0,1-(2*u-1)**2));
      const jaw=h*(6.3-2.5*u)*(1+.1*cos(a*4));
      point(at(jaw*cos(a),-2.3*u*u+.6+sin(a)*h*(5.2-1.3*u),-5+9.6*u),
        skin(.04+.24*u+.105*i,.5-.21*sin(a)),aim,0,.85+.15*sin(a),.47);
    });
    // The mouth is a concave wet funnel. The papillae and recurved teeth
    // disappear into its side folds rather than ending on a flat black oval.
    // The throat, lip, teeth and palate share a contracting muscle.
    // Different rates and resting widths keep the crowns from calling
    // in unison. The eyes stay bound to the skull, not the jaw.
    const gape=[1,.84,.91,.77,.87][i];
    const restGape=[.69,.37,.55,.41,.53][i];
    let widthScale,heightScale;
    const gapeRig=R.joint(s=>{
      const cycle=s.t*(.61+.054*i)+phase+.55*sin(s.t*.39+phase);
      const fill=pow(.5+.5*sin(cycle),1.65);
      widthScale=restGape+(1-restGape)*fill;
      heightScale=.66+.34*widthScale;
    },(p,k)=>{
      p[k]=x+(p[k]-x)*widthScale;
      p[k+1]=y+(p[k+1]-y)*heightScale;
    },aim);
    sweep(lite?6:10,lite?14:24,(u,v)=>{
      const a=TAU*v,edge=pow(u,.55);
      const h=2.03*gape*edge*(1-.28*sin(a)+.061*sin(9*a+phase));
      const k=4.63+.58*u+.14*sin(a*13+phase)*u+.17*cos(16*u)*u;
      point(at(h*cos(a),-2.24+edge*2.96*sin(a),k),ink(u<.36?0:u<.68?1:6),
        gapeRig,0,.22+.74*u,.25);
    });
    // Velvety ridges at the back of the mouth and a folded lower palate.
    for(let j=0;j<4;j++)tube(u=>at(gape*(1.04+.18*j)*cos(PI*u),
      -2.17-.45*j-.52*sin(PI*u),4.91+.093*j+.042*sin(17*u+phase)),
      u=>r*(.03+.13*sin(PI*u)),solid(j<2?2:7),lite?6:10,4,gapeRig);
    for(const hand of [-1,1]){
      const orbit=at(2.31*hand,.69,3.23);
      eye(R,skull,orbit,1.67*r,hand);
      tube(u=>at(hand*(.59+5.17*u),1.06+(1.66+.29*cos(phase))*sin(u*2.61)+.7*u,
        4.28-4.18*u*u),u=>r*(.16+.91*sin(PI*u)),plate,lite?10:15,lite?5:8,aim);
      tube(u=>at(hand*(.65+4.07*u),.02-.81*sin(PI*u)+.86*u,4.22-2.1*u*u),
        u=>r*(.13+.39*sin(PI*u)),plate,lite?8:13,6,aim);
      const lip=flex((u,s,d,k)=>{
        const pulse=sin((.82+.062*i)*s.t+phase-.4*u);
        d[k]=r*hand*.24*pulse*sin(PI*u);
        d[k+1]=-r*u*.19*pulse;d[k+2]=r*.09*pulse;
      },gapeRig);
      tube(u=>at(hand*gape*(.72+1.91*sin(PI*u)-.21*u),.18-5.75*u,
        4.46+.45*sin(PI*u)-.39*u),u=>r*(.28+.52*sin(PI*u)),plate,
        lite?10:16,lite?6:8,lip.id);
      for(let j=0;j<7;j++){
        const h=(j+.75)/8,l=sin(PI*h),t=.75+.26*sin(2.71*j+phase+hand);
        tube(u=>at(hand*gape*(.67+1.56*l-.19*h-u*(.57+.73*l)*t),
          .17-5.68*h-u*(.59+.33*l)*t,5.07+.40*l+.24*sin(u*PI)),
          u=>r*(.24*pow(1-u,1.31)+.016),solid(5),4,lite?4:6,lip.id,()=>h);
      }
      const barbel=flex((u,s,d,k)=>{
        const f=s.t*.61-4*u+phase+hand;
        d[k]=r*u*1.2*sin(f);d[k+1]=r*u*.76*cos(f);d[k+2]=r*u*.63*cos(f*.7);
      },aim);
      tube(u=>at(hand*(2+3.1*u+2.22*sin(PI*u)),-2.3-8.26*u,2.84+1.63*u),
        u=>r*(.07+.77*pow(1-u,1.84)),plate,lite?12:19,5,barbel.id);
      // The three nested covers breathe on a different period for each
      // throat. The wet lamellae underneath are only exposed on exhalation.
      for(let slit=0;slit<3;slit++){
        const gill=flex((u,s,d,k)=>{
          const f=s.t*(.92+.084*i)+phase+hand*.21-.37*slit;
          const h=pow(.5+.5*cos(f+.43*sin(f)),1.72)*u*r;
          d[k]=hand*.77*h;d[k+1]=-.36*h;d[k+2]=.73*h;
        },aim);
        const branch=(u,v)=>{
          const h=sin(PI*u),m=slit*.72+v*.89;
          return at(hand*(2.91+1.21*h+.66*m),-3.41+5.42*u-.31*m,
            2.37+.57*h-.81*m+.32*v*v+.21*sin(17*u)*v);
        };
        sweep(lite?7:11,4,(u,v)=>{
          const w=sin(PI*u);
          point(branch(u,v),skin(.28+.061*u+.14*slit,.53+.097*v),
            gill.id,w*v,.38+.56*v,.38);
        },false);
        tube(u=>branch(u,.82),u=>r*(.056+.16*sin(PI*u)),solid(7),
          lite?6:9,4,aim);
      }
      const fan=flex((u,s,d,k)=>{
        const f=s.t*(.95+i*.043)+hand*.39+phase;
        d[k]=hand*r*u*(.58*sin(f)-2*(1-s.wake));
        d[k+1]=r*u*.61*cos(f);
        d[k+2]=r*u*(1.08*sin(f)+.8*(s.wake-1));
      },aim);
      // The five fans have different tattered lobes and stream at
      // different angles. Raised vascular branches underlie the sheet.
      const span=[1.01,.91,1.05,.97,.88][i];
      const vane=(u,v)=>{
        const crest=1.24*pow(max(0,sin(PI*u)),.5);
        const scallop=(.16+.065*cos(24*u+phase+hand))*abs(sin(8*PI*u));
        const m=v*(.81+.27*crest-scallop+.09*sin(13*u+phase+.5*hand));
        return at(hand*(2.7+m*span*(4.25+3.36*sin(PI*u))+.22*sin(25*u)*v),
          -3.2+6.2*u+m*(13.6*u-6.8)+v*.98*sin(8*u+phase),
          -1.2-m*(1.8+1.36*sin(8*PI*u)+.7*cos(phase+hand))+.17*sin(32*PI*u)*v);
      };
      sweep(lite?24:48,lite?3:6,(u,v)=>{
        point(vane(u,v),foil(.04+.91*u,v),fan.id,v,.68+.28*v,.47-.21*v);
      },false);
      for(let j=0;j<=8;j++){
        const t=j/8;
        tube(u=>vane(t,u*(1.03+.086*sin(7*j+phase))),
          u=>r*(.42*pow(1-u,1.27)+.031),plate,lite?4:7,lite?4:6,fan.id);
        if(j%2)continue;
        if(j<8){
          for(let n=0;n<(lite?1:2);n++){
            const flow=u=>.36+.14*n+.43*u;
            tube(u=>{
              const p=vane(t+.083*u**1.4,flow(u));p[2]+=.047*r;return p;
            },u=>r*(.11*(1-u)+.022),solid(n===0?4:6),5,4,fan.id,flow);
          }
        }
        const o=vane(t,.82),h=r*(.14+.108*sin(PI*t));
        egg(o,[h,h,h],lamp(5+j%3),fan.id,.82,3,5);
      }
      // The upper crest comprises long curved hollow spines and narrow
      // inner membranes. Tips stream behind the heads as they turn.
      const arc=(j,u)=>{
        const prong=phase+j*1.43+hand*.33;
        const span=[1,.68,.89,.59,.74][i];
        return at(hand*(1.12+j*1.3+u*(1.9+2.25*j+1.38*sin(prong))+2*sin(PI*u)),
          2.1+span*u*(11.7-1.6*j+1.07*cos(prong)),-.24-u*u*(4.6+j)+.62*sin(u*PI));
      };
      for(let j=0;j<3;j++){
        const plume=u=>arc(j,u);
        if(j<2){
          sweep(lite?6:10,4,(u,v)=>{
            const w=u*(.84-.32*sin(v*PI)+.055*sin(6*v+phase));
            const a=arc(j,w),b=arc(j+1,w);
            const p=a.map((x,k)=>x+(b[k]-x)*v);
            p[2]-=.42*r*sin(PI*v);
            point(p,foil(.09+.27*j+.19*v,.22+.71*u),fan.id,w,.54+.39*u,.46);
          },false);
        }
        tube(plume,u=>r*(.046+1.46*(1-u)**1.36),plate,lite?9:15,lite?6:9,fan.id);
        tube(u=>{
          const p=plume(u),h=r*(1-u)**1.36;
          return [p[0]-.57*hand*h,p[1]+.17*h,p[2]+1.37*h];
        },u=>r*(.039+.13*(1-u)),lamp(j===0?5:4),lite?8:12,4,fan.id);
      }
    }
    // Single frontal keel with a row of three thermal pits.
    tube(u=>at(0,1.1+6.7*u,3.89-6.52*u*u),
      u=>r*(.14+1.38*(1-u)),plate,lite?8:12,lite?5:8,aim);
    for(let j=0;j<3;j++){
      const h=.31-.049*j;
      egg(at(0,1.62+.95*j,5.1-.36*j-.124*j*j),radii(h,h,h),lamp(6-j),
        aim,0,4,6);
    }
  });
  return R.finish();
}

function waterMaterial(B,scene,atlas,name) {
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
      vP=p.xyz;vN=mat3(world)*normal;
      vUV=uv;vSkin=dermis;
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
      vec3 pigmentColor=texture2D(pigment,vUV).rgb;
      float pulse=.55+.085*sin(wFrame.x*1.1+vP.y*2.15);
      float glow=step(.94,vUV.y)*mix(.65,pulse,step(.5,vUV.x));
      vec3 body=waterShadeMonster(pigmentColor,n,vP,vSkin.y,vSkin.x,pigmentColor*glow,vec3(${optics[name].join(",")}));
      gl_FragColor=vec4(mix(wHaze(ray)+wVolume(ray,d),body,wFlow.w),1.);
    }`;
  const material=new B.ShaderMaterial(name+' / nacre',scene,{vertexSource,fragmentSource},{
    attributes:['position','normal','uv','dermis'],uniforms:['world','viewProjection'],samplers:['pigment']
  });
  const texture=B.RawTexture.CreateRGBATexture(new Uint8Array(atlas.data.buffer),atlas.width,
    atlas.height,scene,true,false,B.Texture.TRILINEAR_SAMPLINGMODE);
  texture.wrapU=texture.wrapV=B.Texture.CLAMP_ADDRESSMODE;
  material.setTexture('pigment',texture);
  material.backFaceCulling=false;
  bindWater(B,scene,material);
  return {texture,material};
}

function resident(B,scene,low,coil) {
  const name=coil?'Mirrorcoil':'Crown Hydra',id=coil?'mirrorcoil':'crown-hydra';
  const root=new B.TransformNode(name,scene),atlas=pigments(coil);
  const gpu=scene.metadata?.software||scene.getEngine() instanceof B.NullEngine?null:waterMaterial(B,scene,atlas,name);
  const profiles=new Map(),s={x:0,y:0,z:60,gx:0,gy:0,t:0,wake:1};
  let active,disposed=false;
  function build(lite){
    const {base,pose,eyes}=coil?mirrorcoil(lite):crownHydra(lite);
    const positions=base.pos.slice(),normals=new Float32Array(positions.length);
    const mesh=new B.Mesh(name+(lite?' / lite':' / full'),scene);
    mesh.parent=root;mesh.isPickable=false;
    mesh.setVerticesData('position',positions,true);
    mesh.setVerticesData('normal',normals,true);
    mesh.setVerticesData('uv',base.uv);
    mesh.setVerticesData('dermis',base.skin,false,2);
    mesh.setIndices(base.idx);
    mesh.metadata={id,wildlife:true,skin:base.skin,canvas:atlas,radius:92,eyes,monsterOptics:optics[name]};
    if(gpu)mesh.material=gpu.material;
    mesh.setBoundingInfo(new B.BoundingInfo(new B.Vector3(-85,-27,-20),new B.Vector3(85,32,20)));
    let stamp=-Infinity,x=Infinity,y=Infinity,z=Infinity,wake=-1;
    function animate(force=false) {
      if(!force&&s.t>=stamp&&s.t-stamp<(lite?1/28:1/55)&&
        abs(x-s.x)+abs(y-s.y)+abs(z-s.z)<.01&&abs(wake-s.wake)<.002)return;
      stamp=s.t;x=s.x;y=s.y;z=s.z;wake=s.wake;
      pose(s,positions);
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
    active?.mesh.setEnabled(false);active=next;
    active.mesh.setEnabled(true);active.animate(true);
  }
  function update(t,d,range=60,state={}){
    if(disposed)return;
    const n=d?hypot(d.x,d.y,d.z):0;
    if(n>1.e-8&&Number.isFinite(n)&&Number.isFinite(range)&&range>0) {
      s.gx=d.x/n;s.gy=d.y/n;
      s.x=range*s.gx;s.y=range*s.gy;s.z=range*d.z/n;
    } else {s.x=s.y=s.gx=s.gy=0;s.z=60;}
    s.t=t;s.wake=clamp(state?.wake??1);active.animate();
  }
  function dispose(){
    if(disposed)return;
    disposed=true;root.dispose();
    gpu?.material.dispose(false,false);gpu?.texture.dispose();profiles.clear();
  }
  setQuality(low?'lite':'high');
  return {root,update,setQuality,dispose};
}

export function createMirrorcoil(B,scene,{low=false}={}) {
  return resident(B,scene,low,true);
}
export function createCrownHydra(B,scene,{low=false}={}) {
  return resident(B,scene,low,false);
}
