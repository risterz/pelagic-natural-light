// The skull is the pivot; the backbone's heading follows it with a delay.
// All motion is in world metres. Turning the camera cannot move the animal.
import {smoothEcho} from './outer-echo.js';

const {sin,cos,abs,max,min,atan2,exp}=Math;
const clip=(lo,hi,v)=>max(lo,min(hi,v));
const angle=a=>atan2(sin(a),cos(a));
const SCALE=3, NECK=-3.5, LENGTH=61, STEPS=96;
export const APPROACH=Object.freeze({eyeDepth:49,aimDepth:49.2,aimRadius:698});

function steer(s,target,dt,k,speed,accel){
  const want=clip(-speed,speed,k*(target-s.p));
  s.v+=clip(-accel*dt,accel*dt,want-s.v);
  s.p+=s.v*dt;
}

// Transport a round cross section down an inextensible 183 m spine. The
// rear of the body finishes a turn seconds after the skull. Even at its
// widest swing, every segment continues out to sea instead of curling back
// towards the survey. The same stations are used for clearance and skinning.
export function glassjawSpine(chain,t,bearing=0,lag=0){
  let x=0,y=0,z=NECK;
  for(let i=0;i<=STEPS;i++){
    const u=i/STEPS;
    const wave=(.50+.19*u)*sin(u*10.4-t*.48)*min(1,u*4.6);
    const turn=lag*(1-exp(-3.5*u));
    const theta=clip(bearing-1.55,bearing+1.55,wave+turn);
    const dip=.135*sin(7.4*u-.31*t)*min(1,u*3.8);
    const h=sin(theta),k=cos(theta),q=cos(dip);
    if(i){x+=LENGTH/STEPS*h*q;y+=LENGTH/STEPS*sin(dip);z-=LENGTH/STEPS*k*q;}
    const j=i*6;
    chain[j]=x;chain[j+1]=y;chain[j+2]=z;chain[j+3]=k;chain[j+4]=h;chain[j+5]=q;
  }
  return chain;
}

export function createMotion({site,circle,heightAt,root}){
  const lane={p:0,v:0},range={p:0,v:0},depth={p:0,v:0};
  const {x:cx,z:cz,radius}=circle;
  const spine=new Float32Array(6*(STEPS+1)),forecast=new Float32Array(spine.length);
  const state={spine,flare:0,scatter:0};
  let time=0,yaw=0,trail=0,pitch=0,roll=0;

  function minimumHeight(x,z,heading,tilt,bank,chain){
    if(!heightAt)return -56;
    // Babylon composes bank, pitch, then heading. Ring probes include the
    // underslung barbels and the full spread of the paired seven-storey sails.
    const c=cos(heading),s=sin(heading),ct=cos(tilt),st=sin(tilt),cr=cos(bank),sr=sin(bank);
    let limit=-58;
    function check(u,v,w){
      const a=cr*u-sr*v,b=sr*u+cr*v,d=st*b+ct*w;
      const y=ct*b-st*w;
      const wx=x+c*a+s*d,wz=z-s*a+c*d;
      // The box encloses even fully spread fans. Its empty corners can
      // cross the inward ridge when the real rays are folded against the
      // neck. Do not lift the whole animal over rocks it cannot reach.
      if((wx-cx)**2+(wz-cz)**2<(radius+21)**2)return;
      limit=max(limit,heightAt(wx,wz)+2.8-y);
    }
    for(let i=-20;i<=20;i+=10){
      for(let j=-20;j<=20;j+=10)check(i,-29,j);
    }
    for(let i=0;i<=STEPS;i+=4){
      const j=i*6;
      const half=13*(1-i/STEPS)**.70+1;
      for(let sign=-1;sign<=1;sign++){
        const cross=sign*half;
        check(SCALE*chain[j]+cross*chain[j+3],SCALE*chain[j+1]-half-4,SCALE*chain[j+2]+cross*chain[j+4]);
      }
    }
    for(const sign of [-1,1]){
      for(let i=24;i<=48;i+=8){
        check(sign*i,-23,-29);
        check(sign*i,-23,-8);
      }
    }
    // Keep headroom below the surface under every predicted posture.
    return min(-39,limit);
  }

  return function update(p,t,dt,entering,tide){
    const dx=p.x-cx,dz=p.z-cz;
    const side=-dx*site.z+dz*site.x;
    const near=smoothEcho(552,639,dx*site.x+dz*site.z);
    if(entering)time=0;
    time=clip(0,7,time+dt*(near>.73?1:-.65));
    const turn=near*smoothEcho(1.1,6.2,time);
    // The eight pilots split just before the skull comes round. Holding
    // position doesn't keep retriggering it: retreat to reset the crossing.
    state.scatter=smoothEcho(.17,1.48,time)*(1-smoothEcho(2.1,5.3,time));
    // First the flanks cross the light. The skull swings around, then
    // approaches under its own momentum, never a scale or camera change.
    const glide=-20-6*smoothEcho(0,2.4,time);
    const seek=clip(-81,81,.94*side+glide*(1-turn)+1.7*sin(t*.29));
    const reach=radius+47.4+18.6*(1-turn)+.7*sin(t*.23);
    // In a fast current Glassjaw takes the lower lane. Both choices go
    // through the same look-ahead floor probes, including the trailing fins.
    const shift=tide ? 3.6*tide.blackwater-8.6*tide.current : 0;
    const vertical=min(-39,-site.depth+clip(-5,6,.46*(p.y+49))+1.1*sin(t*.32)+shift);
    if(entering){
      root.scaling.setAll(SCALE);
      lane.p=seek;lane.v=0;
      range.p=reach;range.v=0;
      depth.p=vertical;depth.v=0;
      yaw=trail=-site.angle-lane.p/range.p-1.365;
      pitch=roll=0;
    }
    if(dt){
      steer(lane,seek,dt,1.6,10,6.5);
      steer(range,reach,dt,1.9,5.6,4.2);
    }
    const a=site.angle+lane.p/range.p;
    const aim=angle(atan2(p.x-cx-sin(a)*range.p,p.z-cz+cos(a)*range.p)+a);
    const cant=-1.365+1.18*turn+.064*sin(.4*t);
    const target=-a+clip(-1.39,.93,cant+aim*turn);
    const tilt=clip(-.048,.055,(depth.p-p.y)*.009);
    const bank=clip(-.09,.09,.056*sin(.37*t)-.006*lane.v);
    if(dt){
      yaw+=clip(-.35,.35,angle(target-yaw)*2.05)*dt;
      trail+=angle(yaw-trail)*(1-exp(-.57*dt));
      pitch+=(tilt-pitch)*(1-exp(-1.45*dt));
      roll+=(bank-roll)*(1-exp(-1.2*dt));
    }
    const bearing=angle(a+yaw);
    // Leave a rock-lined buffer for a fully extended frill even when
    // the animal turns broadside to follow a swimmer along the rim.
    const r=max(range.p,radius+22+40*abs(sin(bearing))-18*cos(bearing));
    const x=cx+sin(a)*r,z=cz-cos(a)*r;
    // Fold the paired gill fans when turning along the rim, open them
    // only with enough open water on both sides of the skull.
    state.flare=smoothEcho(.12,.91,turn)*(1-smoothEcho(.34,.78,abs(bearing)));
    glassjawSpine(spine,t,bearing,angle(yaw-trail));
    const floor=minimumHeight(x,z,yaw,pitch,roll,spine);
    if(entering)depth.p=max(depth.p,floor);
    if(dt){
      const look=1.4,b=a+look*lane.v/r,rr=r+look*range.v;
      const heading=yaw+clip(-.35,.35,angle(target-yaw)/look)*look;
      glassjawSpine(forecast,t+look,angle(b+heading),angle(heading-trail)*.72);
      const ahead=minimumHeight(cx+sin(b)*rr,cz-cos(b)*rr,heading,tilt,bank,forecast);
      steer(depth,max(vertical,floor+1,ahead+1),dt,1.4,3.9,3.1);
      if(depth.p<floor){depth.p=floor;depth.v=max(0,depth.v);}
    }
    root.position.set(x,depth.p,z);
    root.rotation.set(pitch,yaw,roll);
    return state;
  };
}
