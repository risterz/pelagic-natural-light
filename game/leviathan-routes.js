// Locomotion for the six shelf-break animals. Origins, speeds and companion
// schools are in world metres. None of these transforms reads camera heading,
// aspect ratio or FOV: turning around must leave the animal where it was.
import {smoothEcho} from './outer-echo.js';

const {min,max,sin,cos,atan2,exp}=Math;
const limit=(v,m)=>min(m,max(-m,v));
const axis=()=>({p:0,v:0});
function track(a,target,dt,first,speed,accel) {
  if(first){a.p=target;a.v=0;return;}
  const demand=limit((target-a.p)*1.32,speed);
  a.v+=limit(demand-a.v,dt*accel);
  a.p+=dt*a.v;
}

// side = metres along the tangent. range = distance from the survey rim.
// The six strokes are deliberately out of phase with both the current and
// each other. Retreat reverses the approach gradually, not the swim cycle.
const strokes={
  'vault-ray'(o,t,away,wake) {
    const bank=sin(.214*t), lift=sin(.41*t+.7);
    o.side=-13*away+3.4*bank;
    o.range=48+13*away+1.7*sin(.26*t);
    o.heave=1.6*lift-5*away;
    o.yaw=.064*cos(.214*t)+.044*away;
    o.roll=.057*bank-.013*away;
    o.pitch=.025*cos(.41*t+.7)-.018*wake;
  },
  'bone-lantern'(o,t,away,wake) {
    // Stop to display the lure, then draw the lower jaw into the light.
    const breath=sin(.32*t), nod=sin(.51*t+1.4);
    o.side=3.5*away+1.2*sin(.166*t);
    o.range=52+27*away+1.55*breath;
    o.heave=-5.6*away+.75*nod;
    o.yaw=.017*breath-.09*away;
    o.roll=.017*cos(.19*t);
    o.pitch=.017*nod-.008*wake;
  },
  'crown-hydra'(o,t,away,wake) {
    // A half turn unwinds before the better lit central neck straightens.
    const step=sin(.27*t), swell=sin(.45*t);
    o.side=9*away+1.65*step;
    o.range=59+10*away+1.4*cos(.27*t);
    o.heave=-13*away+.95*swell;
    o.yaw=-.125*away+.061*step;
    o.roll=.022*cos(.27*t);
    o.pitch=.021*(swell-wake);
  },
  'bellwraith'(o,t,away) {
    // A bell contraction gives a short rise followed by a longer drift.
    const p=.91*t, pulse=sin(p)-.34*sin(2*p);
    o.side=3.1*sin(.21*t)-5*away;
    o.range=65+12*away+1.45*cos(p);
    o.heave=-19*away+1.33*pulse;
    o.yaw=.047*sin(.29*t+.5);
    o.roll=.045*cos(.21*t);
    o.pitch=.018*cos(p);
  },
  'riftback'(o,t,away,wake) {
    // The face passes at an oblique angle. Offset its shoulder so the
    // leading eye stays in view and the entire tail streams out to sea.
    const roll=sin(.245*t), drift=sin(.159*t);
    o.side=-12.5-11*away+2.7*drift;
    o.range=61+9*away+1.5*roll;
    o.heave=2.8*away-1.3*drift;
    o.yaw=1.16-.24*wake+.05*roll;
    o.roll=.026*roll;
    o.pitch=.007*cos(.245*t)+.006*wake;
  },
  mirrorcoil(o,t,away,wake) {
    // The head holds station inside a gently precessing coil.
    const a=.34*t, b=.21*t;
    o.side=2.3*cos(a)+11*away;
    o.range=60+19*away+2.25*cos(b);
    o.heave=1.7*sin(a)-5*away;
    o.yaw=.074*sin(b)-.07*away;
    o.roll=.033*sin(a+.5)+.01*wake;
    o.pitch=.016*cos(a);
  }
};

// Lateral and vertical displacement of the first pass, in metres.
// Each route then curves into its own holding lane as the animal takes
// notice. Angles and follow limits are still solved against the real diver.
// The ray's upward blackwater roll is applied after this pass, on the same
// anatomical axes as its quiet-approach display.
const lanes={
  //              Drift: entry → hold      Blackwater: entry → hold
  'vault-ray':   [ 19,-6,  8,-4,             -9, 2, -3, 0],
  'bone-lantern':[-17,-8,-10,-5,             10, 5,  7, 3],
  'crown-hydra': [ 14,-7,  3,-2,            -16, 6, -2, 2],
  bellwraith:    [-16, 8, -9, 4,             15,-9,  9,-6],
  riftback:      [ 10,-5,  3,-2,             -9, 3, -2, 2],
  mirrorcoil:    [ 15,-4, 10,-3,            -15, 6, -8, 4]
};

export function createShelfMotion({site,circle,root}) {
  const stroke=strokes[site.id], flank=site.id==='riftback';
  const lane=lanes[site.id];
  const lateral=axis(), radial=axis(), vertical=axis();
  const pose={}, state={near:0,wake:0};
  let turn=0, pitch=0, roll=0;
  return function swim(p,t,dt,entering,tide) {
    const dx=p.x-circle.x, dz=p.z-circle.z;
    const along=dx*site.x+dz*site.z, side=-dx*site.z+dz*site.x;
    state.near=smoothEcho(555,640,along);
    const attention=smoothEcho(568,632,along)*smoothEcho(site.gate,site.gate+7,-p.y);
    if(entering) state.wake=0;
    state.wake+=max(-dt/6,min(dt/4,attention-state.wake));
    const away=1-.69*state.near-.31*state.wake;
    stroke(pose,t,away,state.wake);
    if(tide && (tide.current || tide.blackwater)) {
      const w=smoothEcho(.12,1,state.wake),u=1-w;
      pose.side+=tide.current*(u*lane[0]+w*lane[2])+tide.blackwater*(u*lane[4]+w*lane[6]);
      pose.heave+=tide.current*(u*lane[1]+w*lane[3])+tide.blackwater*(u*lane[5]+w*lane[7]);
    }
    const follow=limit(.96*side,91);
    const trim=limit(.25*(p.y+site.eyeDepth),2.2);
    track(lateral,follow+pose.side,dt,entering,9.5,5.6);
    track(radial,circle.radius+pose.range,dt,entering,9.1,6.1);
    track(vertical,-site.depth+pose.heave+trim,dt,entering,4.2,4.6);
    // Take a circular path rather than cutting a chord through the player
    // space. Cap each bank and yaw so the wing tips stay past the sill.
    const a=site.angle+lateral.p/circle.radius, s=sin(a), c=cos(a);
    const r=max(circle.radius+(flank?59:46),radial.p);
    const y=min(-site.depth+(flank?5:4.6),vertical.p);
    const h=r-dx*s+dz*c;
    const target=pose.yaw+limit(.68*atan2(dx*c+dz*s,h),flank?.067:.1);
    const tilt=pose.pitch-limit(.23*atan2(p.y-y,h),flank?.009:.022);
    const damp=entering?1:1-exp(-1.4*dt);
    turn+=(flank?max(.81,min(1.26,target))-turn:limit(target,.139)-turn)*damp;
    pitch+=(limit(tilt,flank?.023:.046)-pitch)*damp;
    roll+=(pose.roll-roll)*damp;
    root.position.set(circle.x+s*r,y,circle.z-c*r);
    root.rotation.set(pitch,-a+turn,roll);
    return state;
  };
}

// Overlay a physical pose on the normal, continually tracking trajectory.
// Each base motion rewrites its absolute transform every frame. No offsets
// accumulate and the animal is never rescaled to fake the change in range.
export function reactToDiver(site,circle,root,state,{bank,retreat:q}) {
  if (!bank && !q) return state;
  if (site.id==='false-reef') {
    // An anchored colony folds its hoods, eyes and claws instead of sliding
    // across the rocks. Leave the motion controller's own wake untouched.
    return {...state,wake:state.wake*(1-q)};
  }
  const p=root.position, a=root.rotation;
  const dx=p.x-circle.x,dz=p.z-circle.z,r=Math.hypot(dx,dz);
  const s=dx/r,c=-dz/r;
  let out=0,side=0;
  switch(site.id) {
    case 'vault-ray': {
      // Present the gill slits and the pale linings under the leading edges.
      // A 222 m wingspan limits roll near the surface; lift the nose into
      // the turn rather than banking a wing through the waterline.
      out=-min(9,r-circle.radius-40)*bank + 202*q;
      side=4*bank+102*q;
      p.y+=(min(-30,p.y+5.8)-p.y)*bank-20*q;
      a.x+=(-.253-a.x)*bank+.24*sin(Math.PI*q);
      a.z+=(.162-a.z)*bank-.115*sin(Math.PI*q);
      // Open the turn only after the near wing has room to swing around
      // outside the sill. Reverse the arc slowly during the return glide.
      a.y+=2.55*smoothEcho(.18,.98,q);
      break;
    }
    case 'kraken':      out=30*q; side=-13*q; a.y-=.073*q; break;
    case 'glassjaw':    out=24*q; side=9*q; state={...state,flare:state.flare*(1-q)}; break;
    case 'bone-lantern':out=19*q; a.x+=.079*q; break;
    case 'crown-hydra': out=22*q; a.y-=.127*q; break;
    case 'bellwraith':  out=16*q; p.y-=12*q; break;
    case 'riftback':    out=26*q; a.y-=.19*q; break;
    case 'mirrorcoil':  out=23*q; a.z-=.061*q; a.y+=.09*q; break;
  }
  p.x+=s*out+c*side;
  p.z+=-c*out+s*side;
  return state;
}
