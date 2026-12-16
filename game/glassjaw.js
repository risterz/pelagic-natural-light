// G L A S S J A W  •  a deep-channel stalker. Metres, looking down +Z.
// The same articulated, textured surface is submitted to both renderers.
import {tissueNoise} from './kraken.js';
import {sculpture} from './expansion-wildlife.js';
import {waterGLSL,bindWater} from './water.js';
import {glassjawSpine} from './giant-glassjaw.js';

const {sin,cos,PI,sqrt,min,max,abs,exp,pow,hypot,atan2}=Math,TAU=2*PI;
const sat=x=>min(1,max(0,x)), mix=(a,b,k)=>a+(b-a)*k;
const tint=n=>[(n+.5)/8,.865],light=n=>[(n+.5)/8,.97];
const flank=(u,v)=>[.018+.963*sat(u),.007+.213*sat(v)];
const face=(u,v)=>[.017+.965*sat(u),.237+.54*sat(v)];
const bone=(_,v,p)=>face(.5+p[0]*.046+.007*p[2],.484+p[1]*.081-.044*p[2]);
const membrane=(u,v)=>[.014+.961*u,(406+26*v)/512];
const ivory=(u,v)=>[.018+.96*u,(454+21*v)/512];
const fixed=i=>()=>tint(i);

// The skin fades from iron blue to pearl along the lateral line. On the
// shield around the face the hard ridges are etched with dark worm tracks.
function scales() {
  const width=1024,height=512,data=new Uint8ClampedArray(width*height*4);
  const strip=[[3,6,10],[12,18,26],[26,37,45],[43,54,61],[73,89,98],[126,142,144],
    [186,195,178],[247,238,208],[9,16,21],[53,121,113],[132,203,171],[156,193,177],
    [29,61,76],[38,79,95],[72,125,128],[117,142,136]];
  const noise=tissueNoise(12032);
  for(let j=0,k=0;j<height;j++)for(let i=0;i<width;i++,k+=4){
    let r,g,b;
    const grit=noise(.86*i,.89*j)-.5,u=i/width;
    if(j>=480 && i<384){
      const a=(i-2)*TAU/380,v=(j-481)/29;
      const thread=noise(i*.25+.36*sin(39*a+v*3),v*3);
      const m=(.54+.58*thread-.28*sin(a)+.22*grit)*sat((1-v)*3.7)*sat(v*11);
      r=8+81*m;g=12+142*m;b=15+124*m;
    }else if(j>=452&&j<480){
      // The roots are iron stained; a worn edge shades into pearl.
      const v=(j-452)/28,q=noise(i*.026,j*.69);
      const fibre=sin(29*v+u*2+.2*q),band=sin(u*154+q);
      const m=79+133*sat(u*3)+21*q+8*fibre+3*band+16*grit-34*u**6;
      r=m+18*(1-u);g=m-27*(1-u);b=m-25+16*u;
    }else if(j>=434) [r,g,b]=strip[(i>>7)+(j>=480?8:0)];
    else if(j>=404){
      const v=(j-404)/30,h=noise(u*7,v*6);
      const stria=pow(max(0,cos(v*34+.76*sin(u*15)+h)),5);
      const fenestra=noise(47*u+h,v*13);
      const w=33+34*h+38*stria+39*fenestra+22*grit+31*u;
      r=w*.66;g=w*.93;b=w+16;
    }else{
      const x=i*.5,y=j*.5;
      const broad=noise(x*.031,y*.052),warp=noise(.066*x+2*broad,.079*y);
      const pit=noise(.39*x+warp,.37*y+broad),nodule=sat((pit-.66)*5);
      if(j<117){
        // Staggered curved scale margins follow the lateral canal.
        const v=j/117,fy=y*.225+.34*warp,cell=Math.floor(fy);
        const s=x*.123+.49*(cell&1)+.13*broad,edge=s-Math.floor(s);
        const dist=abs(fy-cell-.72+.41*(2*edge-1)**2);
        const lip=sat(1-dist*12),shadow=sat(1-abs(dist-.129)*9);
        const line=exp(-((v-.58-.012*sin(u*18))**2)*2200);
        const m=22+85*v*v+31*broad+13*warp+35*line+37*lip-27*shadow+23*nodule+18*grit;
        r=m*.77;g=m+10;b=m+21;
      }else{
        const knot=noise(x*.103+warp,y*.23+1.5*broad);
        const veins=sat(1-22*abs(knot-.37));
        const lichen=sat(6*(.46*pit+.54*warp-.62));
        const cavity=sat((.34-pit)*5);
        const growth=sin(54*u+2*warp+4*broad+y*.19);
        const w=59+48*broad+46*warp+38*knot+12*growth+21*grit-46*veins+53*lichen-51*cavity;
        r=.89*w+18*lichen;g=w;b=w*.96+12-24*lichen;
      }
    }
    data[k]=r;data[k+1]=g;data[k+2]=b;data[k+3]=255;
  }
  return {width,height,data};
}

function sculpt(lite) {
  const {point,sweep,egg,tube,finish}=sculpture();
  const span=61,steps=lite?52:94;
  const eyes=[],pilots=[];
  const neck=u=>3.95*pow(1-sat(u),.72)*(.92+.10*cos(PI*u))+.045;
  const spine=u=>-3.5-span*u;
  // Normalised arc length drives every marking, fin and throat crease.
  sweep(steps,lite?16:32,(u,v)=>{
    const a=TAU*v,r=neck(u)*(1+.025*cos(a*6)*sin(PI*u)+.017*sin(57*u));
    point([r*sin(a)*.94,r*cos(a)*1.07,spine(u)],flank(u,.5-.49*cos(a)));
  });
  for(const side of [-1,1]){
    // Paired sails with narrow translucent-looking margins and spiny edges.
    sweep(steps,lite?4:7,(u,v,i)=>{
      const f=.02+.978*u;
      const fan=pow(sin(PI*u),.55);
      const height=fan*(side>0?2.8+.53*cos(11*u)+.34*cos(i*PI):.94+.66*u);
      point([.34*v*v*sin(f*26),side*(neck(f)*1.04+v*height),spine(f)-v*fan*1.15],
        flank(f,side>0?.13+.34*v:.3+.27*v),0,0,.76+.17*v,.65);
    },false);
    for(let i=0;i<20;i++){
      const u=.06+.045*i,r=neck(u),z=spine(u);
      const m=(i%3===1?.30:.14)*(.54+.46*(1-u));
      egg([side*.935*r,.31*r,z],[m,.83*m,1.53*m],()=>light(i%3===1?6:4),0,0,4,lite?5:7);
    }
    for(let i=0;i<8;i++) {
      const u=.065+.072*i;
      tube(t=>{
        const v=u+.018*t,r=neck(v),a=.56+1.36*t;
        return [side*r*.939*sin(a),1.072*r*cos(a),spine(v)-.9*sin(t*PI)];
      },t=>.019+.064*sin(t*PI),fixed(4),lite?7:12,4);
    }
  }

  // The shield and jaw share a measured plan section. The ascending arch
  // never closes over the mouth; its shadowed concavity is real geometry.
  const section=[[-6.9,3.30,-.7,3.74,-1.5,-3.12],[-4.5,4.35,-.48,4.53,-1.18,-4.06],
    [-1.9,4.77,-.61,4.74,-1.02,-4.22],[.9,4.51,-.42,4.14,-1.28,-3.71],
    [3.15,3.78,-.04,3.46,-1.58,-3.13],[5.2,3.21,.19,2.68,-1.67,-2.86],
    [6.95,2.45,.28,2.06,-1.6,-2.75],[7.91,1.27,.38,1.51,-1.55,-2.5],
    [8.19,.035,.59,.64,-1.94,-1.98]];
  function shape(z) {
    let i=1;while(i<section.length-1&&section[i][0]<z)i++;
    const a=section[i-1],b=section[i],t=sat((z-a[0])/(b[0]-a[0]));
    return a.map((v,k)=>mix(v,b[k],t));
  }
  // Project front-on as well as along the skull. A planar XZ UV alone
  // collapses to vertical streaks at the tip of an approaching nose.
  const boneUV=(x,y,z,lower)=>face(.5+.043*x+.009*z,
    lower?.7+.16*y+.027*z:.454+.105*y-.046*z);
  for(const lower of [0,1]){
    const n=lite?28:44,wide=lite?14:24;
    sweep(n,wide,(u,v)=>{
      const z=mix(-6.9,8.19,u),[,w,s,h,j,b]=shape(z),a=PI*(v-.5);
      const x=w*sin(a)*(lower?.944:1),dy=pow(max(0,cos(a)),.77);
      const y=lower?mix(j,b,dy):mix(s,h,dy)+.16*dy*cos(6*a+1.7*u);
      const pore=.042*sin(19*a+z*3.47)*cos(6*a-z*3.11)*dy;
      point([x,y+pore,z],boneUV(x,y,z,lower),lower,1,.78+.19*dy,.32);
    },false);
    sweep(n,wide,(u,v)=>{
      const z=mix(-6.9,8.19,u),[,w,s,,j]=shape(z);
      const d=(v-.5)*2,depth=(1-d*d)*min(1,w*.9);
      point([d*w*(lower?.945:1),(lower?j-.41*depth:s+.57*depth),z],
        tint(abs(d)>.92?3:1),lower,1,.4,.75);
    },false);
    for(const side of [-1,1]){
      tube(u=>{
        const z=-2.2+10.39*u,[,w,s,,j]=shape(z);
        return [side*w*(lower?.934:.986),lower?j-.057:s+.048,z];
      },u=>.15+.145*sin(PI*u)+.034*sin(58*u+side), (u,v)=>membrane(u*.93,v),lite?26:46,9,lower,()=>1);
    }
  }
  // A dark throat behind the moving needle rows, with flexible side folds.
  egg([0,-.7,-2.03],[4.01,3.24,2.26],fixed(0),0,0,12,22,.87);
  for(const side of [-1,1]){
    sweep(14,6,(u,v)=>{
      const z=-3.5+5.5*u,[,w,s,,j]=shape(z);
      point([side*w*(.835+.115*(1-u)-.17*sin(PI*v)*u),mix(s,j,v),z-2.4*u*sin(PI*v)],
        tint(u>.83?3:2),1,v,.55,.53);
    },false);
    // Offset, recurved dentition. Each tooth has a dark gum collar, a
    // stained root and its own angle of wear, not a regular mirrored comb.
    for(const lower of [0,1]){
      const sign=lower?1:-1,count=lite?13:17;
      for(let k=0;k<count;k++){
        const seed=k*13.79+lower*5.4+side*1.51;
        const a=(k+.41+.21*lower+.14*sin(seed))/count;
        const z=-.12+8.27*sin(a*PI*.5),[,w,s,,j]=shape(z);
        const q=sin(seed*5.93),fang=(k===count-5||k===count-2);
        const length=(.59+.72*a+.28*q+(fang?.98:0))*(lower?.79:1);
        const base=side*w*(lower?.874:.947),root=(lower?j-.09:s+.095);
        const radius=(fang?.185:.108+.034*q)*(1-.13*lower);
        const lean=.09+.064*sin(seed*8.51);
        const dental=u=>[base-side*(lean*u+.152*u*u)+.092*sin(seed)*sin(PI*u),
          root+sign*length*u,z+.17*sin(PI*u)-(.27+.12*q)*u*u];
        egg(dental(.044),[radius*1.49,radius*1.6,radius*1.38],
          (u,v)=>membrane(.48*u,v),lower,1,5,lite?6:9,.27);
        tube(dental,u=>radius*pow(1-u,.84)*(1+.083*cos(7*u+seed))+.005,
          (u,v)=>ivory(u,.5+.47*cos(v*TAU)),lite?6:9,lite?6:9,lower,()=>1,[0,0,1]);
      }
    }
    // Fleshy, fluted inner pharynx. Upper and lower folds follow their own
    // hinge and fall into a preserved dark central recess.
    for(const lower of [0,1]){
      for(let h=0;h<(lite?3:5);h++){
        const sideSign=lower?-1:1;
        tube(u=>[side*(3.11-.23*h)*cos(1.56*u),-.78+sideSign*(.66+.118*h)*sin(1.56*u),
          .14+.286*h+.14*sin(9*u+h)],u=>.087+.092*sin(PI*u),
          (u,v)=>tint(1.45+.38*cos(v*TAU)+.13*h),lite?8:13,6,lower,()=>1);
      }
    }
    // Long sensory combs on either side of the neck flare like a widow's veil.
    for(let blade=0;blade<6;blade++){
      const b=blade/5;
      function frill(u,a) {
        const spread=5.8+2.5*sin(a*PI)+.35*sin(21*a+.41*side),drop=4.8-10*a+.28*sin(19*a+side);
        const ripple=(.18*sin(14*u+21*a+side)+.093*cos(13*u-34*a))*u*u;
        return [side*(4.02+u*spread+.75*sin(PI*u)),1.32-2.45*a+drop*u+1.87*sin(PI*u)*(1-a),
          -1.5-3.2*a-u*(7.4+1.8*cos(PI*a))+1.15*sin(u*PI)+ripple];
      }
      tube(u=>frill(u,b),u=>.029+.268*pow(1-u,1.45),(u,v)=>ivory(.21+.36*u,.5+.44*cos(v*TAU)),
        lite?7:12,lite?5:7,2,u=>u*u);
      if(blade<5) sweep(lite?10:19,lite?7:13,(u,v)=>{
        const edge=pow(sin(v*PI),.71),q=u*(1-edge*(.192+.047*cos(v*21+blade+side)));
        const p=frill(q,b+v/5);
        p[2]-=(.94+.24*sin(21*v+3*q))*sin(PI*v)*q;
        point(p,membrane(.1*b+.87*q,v),2,q*q,.68+.25*u,.31);
      },false);
      if(blade<5)for(let i=0;i<(lite?1:3);i++){
        const v=(i+1)/(lite?2:4),edge=pow(sin(v*PI),.71);
        tube(u=>{
          const q=u*(1-edge*(.192+.047*cos(v*21+blade+side))),p=frill(q,b+v/5);
          p[2]-=(.94+.24*sin(21*v+3*q))*sin(PI*v)*q;
          return p;
        },u=>.014+.039*(1-u),u=>ivory(.13+.25*u,.54),lite?9:16,4,2,
          u=>(u*(1-edge*(.192+.047*cos(v*21+blade+side))))**2);
      }
      const x=side*(4.62-.18*b);
      tube(u=>[x+side*.06*sin(PI*u),2.62-5.04*u,-.42-.76*blade-.58*sin(PI*u)],
        u=>.04+.26*sin(PI*u),fixed(blade%2?3:5),12,6);
    }
    // A long pair of split barbels drifts behind the moving mandible.
    for(let i=0;i<2;i++){
      const p=u=>[side*(1.44+i+u*4.55+1.6*sin(PI*u)), -2.63-(5.4-i)*sin(PI*.71*u),5.66-1.87*i-13.5*u*u];
      tube(p,u=>.027+.18*pow(1-u,1.75),fixed(i?4:5),lite?14:24,5,3,u=>u);
    }
    // Follow the actual vault of the head, so the crest and nostrils
    // stay planted in the shield in a near, oblique view of the skull.
    const crown=(z,f)=>{
      const [,w,s,h]=shape(z),a=Math.asin(f);
      return [side*w*f,mix(s,h,pow(cos(a),.77))+.16*cos(6*a+1.7*(z+6.9)/15.09),z];
    };
    for(let i=0;i<3;i++){
      tube(u=>{
        const p=crown(6.6-i*.61-u*(11.8-.34*i),.39+.21*i+.12*sin(u*PI)+.067*u);
        p[1]+=.28*sin(PI*u);
        return p;
      },u=>.016+(.392-.056*i)*pow(sin(u*PI),.74),bone,lite?16:29,8);
    }
    const pit=crown(7.31,.57);
    egg(pit,[.236,.111,.313],fixed(1),0,0,6,10,.54);
    // Scattered mineral rosettes and pitting echo the rocks at the rim.
    for(let i=0;i<(lite?17:39);i++){
      const z=.38+6.65*((i*.633+.21)%1);
      const p=crown(z,.09+.77*((i*.387+.53)%1));
      const r=.042+.09*((i*.754)%1);
      egg(p,[r,.62*r,1.68*r],fixed(i%3===1?4:6),0,0,4,6,.56);
    }
    // Deep socket with a lenticular eye. Only the pupil, iris and pin glint
    // swivel; the heavy cranial ring remains absolutely fixed to the mask.
    const origin=[3.51*side,1.87,3.93];
    const plane=(x,y,z)=>[origin[0]+side*(.724*x+.69*z),origin[1]+y+.336*x,origin[2]-.69*x+.724*z];
    sweep(lite?8:12,lite?18:28,(u,v)=>{
      const a=TAU*v;
      point(plane(1.83*cos(a)*u,.945*sin(a)*u,.35-.36*u*u),tint(u>.79?3:0),0,0,.7,.29);
    });
    tube(u=>plane(1.83*cos(TAU*u),.944*sin(TAU*u),.79*max(0,sin(TAU*u))**2),
      u=>.123+.292*max(0,sin(TAU*u)),bone,lite?20:34,7);
    const globe=plane(.01,.01,.18);
    egg(globe,[.934,.91,.94],fixed(0),0,0,lite?9:14,lite?16:26,.09);
    const eye={center:globe,first:-1,last:-1,pupil:-1,side};
    eyes.push(eye);
    const cap=(x,y,lift,uv)=>{
      const i=point([globe[0]+x,globe[1]+y,globe[2]+sqrt(max(.01,.94*.94-x*x-y*y))+lift],uv,0,0,1,.12);
      if(eye.first===-1)eye.first=i;
      eye.last=i;return i;
    };
    for(const sideY of [-1,1]) {
      tube(u=>plane(1.35*cos(PI*u),sideY*(.076+.556*sin(PI*u)),.36+.645*sin(PI*u)),
        u=>.044+.086*sin(PI*u),bone,lite?15:26,8);
    }
    // A sliver of cold light around a narrow slit, not a white searchlight.
    const rings=[[.381,.29,1],[.313,.224,.76],[.236,.18,.57],[.149,.156,.34],[.037,.127,.039]];
    sweep(rings.length-1,lite?18:32,(_,v,i)=>{
      const [rx,ry,r]=rings[i],a=TAU*v;
      cap(rx*cos(a),ry*sin(a)+side*.22*rx*cos(a),.014+.004*i,[(2+380*v)/1024,(481.5+29*r)/512]);
    },false);
    sweep(4,lite?18:32,(u,v,i,j)=>{
      const a=TAU*v,id=cap(.052*u*cos(a),.144*u*sin(a),.041,tint(0));
      if(!i&&!j)eye.pupil=id;
    });
    sweep(3,9,(u,v)=>cap(-.099+.024*u*cos(v*TAU),.085+.014*u*sin(v*TAU),.052,light(3)));
  }
  // Metre-scale escorts swim in the bow wave. Their forked tails,
  // independent swimming paths and bright flanks provide a moving ruler
  // next to the 28 m skull. Keeping them in the skin batch costs no draw.
  for(let i=0;i<8;i++){
    const pilot={first:-1,last:-1,side:i<5?1:-1,phase:i*2.11};
    const size=.79+.28*(.5+.5*cos(1.73*i));
    function mark(x,y,z,uv){
      const j=point([x*size,y*size,z*size],uv);
      if(pilot.first<0)pilot.first=j;
      pilot.last=j;
    }
    sweep(10,8,(u,v,j)=>{
      const r=pow(sin(PI*u),.76)*(1.10-.36*u),a=TAU*v;
      const dye=j===3||j===5||j===7?3:cos(a)>.54?4:7;
      mark(.058*r*sin(a),.085*r*cos(a),.251-.47*u,tint(dye));
    });
    for(const s of [-1,1]){
      sweep(3,2,(u,v)=>mark(0,s*(.009+.102*u),-.15-.157*u-.076*v*(1-u),tint(6)),false);
    }
    pilots.push(pilot);
  }
  const base=finish();
  const stations=96, rest=new Float32Array((stations+1)*6);
  function pose(t,out,direction,range,spine,flare,scatter) {
    const {pos,links}=base;
    const chain=spine || glassjawSpine(rest,t);
    const bite=.5+.5*cos(.56*t+.61*sin(.49*t));
    const gap=.125+.289*pow(bite,2.3)+.054*sat(1.35-range/23);
    const fold=.69*sin(.52*t),a=cos(gap),b=sin(gap);
    for(let i=0,j=0;i<pilots[0].first*3;i+=3,j+=2){
      let x=pos[i],y=pos[i+1],z=pos[i+2];
      const group=links[j],v=links[j+1];
      if(group===1||group===3){
        const k=group===3?1-v:v;
        const hy=y+1.15,hz=z+2.3;
        y+=k*(hy*(a-1)-b*hz);
        z+=k*(hz*(a-1)+b*hy);
        if(group===3){
          x+=v*1.35*sin(.79*t-z*.33);
          y+=v*1.54*cos(.56*t-z*.31);
        }
      } else if(group===2) {
        // Swing the long frill rays on their hinges, rather than enlarging
        // the mesh. A trace of the turn travels out to the flexible margin.
        const side=x<0?-1:1,u=sqrt(v),f=.83*flare*(.74+.26*u)*min(1,3*u);
        const h=sin(f),c=cos(f),dx=abs(x)-4.02,dz=z+3.1;
        x=side*(4.02+c*dx-h*dz+v*fold);
        z=-3.1+h*dx+c*dz;
        y+=v*(1.03*cos(.77*t+.29*y)+.179*sin(.84*t+.36*z+.18*x));
      }
      if(z<-3.5){
        const u=sat((-z-3.5)/span)*stations,m=min(stations-1,u|0)*6,f=u-m/6;
        const s=mix(chain[m+3],chain[m+9],f),h=mix(chain[m+4],chain[m+10],f);
        const X=mix(chain[m],chain[m+6],f)+s*x;
        const Y=mix(chain[m+1],chain[m+7],f)+y*mix(chain[m+5],chain[m+11],f);
        const Z=mix(chain[m+2],chain[m+8],f)+h*x;
        x=X;y=Y;z=Z;
      }
      out[i]=x;out[i+1]=y;out[i+2]=z;
    }
    for(const pilot of pilots){
      const phase=pilot.phase,u=.66*t+.27*phase;
      // The fish nearest the snout bolt first, then the rest peel away.
      // Give each pilot its own escape vector and faster tail beat. The
      // displacement is in local metres, in the same draw as the head.
      const dart=sat((scatter-.23*abs(sin(phase)))*1.25);
      const x=pilot.side*(5.86+.57*sin(u)+.20*sin(.33*t+phase)+dart*(2.2+cos(phase)));
      const y=.27+3.12*(.5+.5*cos(phase*1.49))+.42*sin(.91*t+phase)+dart*(1.4+1.25*sin(phase));
      const z=2.63+1.55*cos(u)+.55*sin(.55*t+phase)+dart*(2.4+.83*cos(phase));
      const a=atan2(pilot.side*(.57*cos(u)+1.2*dart),-1.55*sin(u)+1.5*dart),h=sin(a),k=cos(a);
      for(let i=pilot.first*3;i<=pilot.last*3;i+=3){
        const v=pos[i+2],s=pos[i]+(.046+.043*dart)*sat(-4*v)*sin(t*11+phase+v*7.4+3.4*dart);
        out[i]=x+k*s+h*v;out[i+1]=y+pos[i+1];out[i+2]=z+k*v-h*s;
      }
    }
    for(const eye of eyes){
      const [cx,cy,cz]=eye.center;
      const yaw=max(-.94,min(.94,atan2(direction.x*range-cx,max(.01,direction.z*range-cz))))*.92+.122*eye.side;
      const pitch=max(-.56,min(.56,atan2(direction.y*range-cy,max(1,direction.z*range-cz))));
      const h=sin(yaw),k=cos(yaw),q=cos(pitch),p=sin(pitch);
      for(let i=eye.first*3;i<=eye.last*3;i+=3){
        const x=pos[i]-cx,y=pos[i+1]-cy,z=pos[i+2]-cz;
        out[i]=cx+k*x-h*p*y+h*q*z;
        out[i+1]=cy+q*y+p*z;
        out[i+2]=cz-h*x-k*p*y+k*q*z;
      }
    }
  }
  return {base,pose,eyes};
}

function materialFor(B,scene,atlas) {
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
      if(dot(wEye-vP,n)<0.)n=-n;
      vec3 dye=texture2D(pigment,vUV).rgb;
      float pulse=.55+.085*sin(wFrame.x*1.1+vP.y*2.15);
      float glow=step(.94,vUV.y)*mix(.65,pulse,step(.5,vUV.x));
      vec3 body=waterShadeMonster(dye,n,vP,vSkin.y,vSkin.x,glow*dye,vec3(.71,.55,.32));
      float visibility=smoothstep(22.,52.,-wEye.y);
      if(visibility<1.){
        vec3 ray=vP-wEye;float d=max(.001,length(ray));ray/=d;
        body=mix(wHaze(ray)+wVolume(ray,d),body,visibility);
      }
      gl_FragColor=vec4(body,1.);
    }`;
  const material=new B.ShaderMaterial('Glassjaw / vitreous tissue',scene,{vertexSource,fragmentSource},{
    attributes:['position','normal','uv','dermis'],uniforms:['world','viewProjection'],samplers:['pigment']
  });
  const texture=B.RawTexture.CreateRGBATexture(new Uint8Array(atlas.data.buffer),atlas.width,atlas.height,
    scene,true,false,B.Texture.TRILINEAR_SAMPLINGMODE);
  texture.wrapU=texture.wrapV=B.Texture.CLAMP_ADDRESSMODE;
  material.setTexture('pigment',texture);material.backFaceCulling=false;
  bindWater(B,scene,material);
  return {material,texture};
}

export function createGlassjaw(B,scene,{low=false}={}) {
  const root=new B.TransformNode('Glassjaw / blind current',scene);
  const atlas=scales(),profiles=new Map(), sight=new B.Vector3(0,0,1);
  const gpu=scene.metadata?.software || scene.getEngine() instanceof B.NullEngine ? null : materialFor(B,scene,atlas);
  let current,spine,flare=0,scatter=0,clock=0,range=35,disposed=false;
  function create(lite){
    const {base,pose,eyes}=sculpt(lite);
    const mesh=new B.Mesh('Glassjaw / '+(lite?'light':'full'),scene);mesh.parent=root;
    const pos=base.pos.slice(),norm=new Float32Array(pos.length);
    mesh.setVerticesData('position',pos,true);
    mesh.setVerticesData('normal',norm,true);
    mesh.setVerticesData('uv',base.uv);
    mesh.setVerticesData('dermis',base.skin,false,2);
    mesh.setIndices(base.idx);
    mesh.metadata={wildlife:true,monsterOptics:[.71,.55,.32],id:'glassjaw',skin:base.skin,canvas:atlas,radius:69,eyes};
    mesh.isPickable=false;
    mesh.setBoundingInfo(new B.BoundingInfo(new B.Vector3(-58,-14,-66),new B.Vector3(58,14,10)));
    if(gpu)mesh.material=gpu.material;
    let stamp=-Infinity;
    function animate(t,force=false){
      if(!force&&t>stamp&&t-stamp<(lite?1/25:1/50))return;
      stamp=t;
      pose(t,pos,sight,range,spine,flare,scatter);
      B.VertexData.ComputeNormals(pos,base.idx,norm,{useRightHandedSystem:true});
      mesh.updateVerticesData('position',pos,false,false);
      mesh.updateVerticesData('normal',norm,false,false);
    }
    return {mesh,animate};
  }
  function setQuality(mode){
    if(disposed)return;
    const lite=mode==='lite'||mode==='low';
    if(!profiles.has(lite))profiles.set(lite,create(lite));
    const next=profiles.get(lite);
    if(current===next)return;
    current?.mesh.setEnabled(false);
    current=next;current.mesh.setEnabled(true);current.animate(clock,true);
  }
  function update(t,playerLocalDirection,playerLocalDistance=35,motion){
    spine=motion?.spine;flare=motion?.flare??0;scatter=motion?.scatter??0;
    if(disposed)return;
    if(playerLocalDirection&&Number.isFinite(playerLocalDirection.lengthSquared?.())&&playerLocalDirection.lengthSquared()>1.e-8)
      sight.copyFrom(playerLocalDirection).normalize();
    else if(playerLocalDirection&&Number.isFinite(playerLocalDirection.x+playerLocalDirection.y+playerLocalDirection.z))
      sight.set(playerLocalDirection.x,playerLocalDirection.y,playerLocalDirection.z).normalize();
    else sight.set(0,0,1);
    range=Number.isFinite(playerLocalDistance)&&playerLocalDistance>0?playerLocalDistance:35;
    clock=t;current.animate(t);
  }
  function dispose(){
    if(disposed)return;disposed=true;root.dispose();gpu?.material.dispose(false,false);
    gpu?.texture.dispose();profiles.clear();
  }
  setQuality(low?'lite':'high');
  return {root,setQuality,update,dispose};
}
