/**
 * Diver pressure, station-keeping and predator avoidance.
 *
 * Each animal keeps its authored home track. A brief, deterministic departure
 * is added before the transformation is uploaded. The scene, software frame,
 * snapshots and scanner therefore follow one and the same body, not a proxy.
 * No timer advances independently of the dive clock.
 */
const {min,max,hypot,sin,cos,atan2,PI}=Math;
const sat=n=>min(1,max(0,n));
const ease=n=>{const t=sat(n);return t*t*(3-2*t);};
const tile=(x,z)=>Math.floor(x/8)+128*Math.floor(z/8);
const C=cos(.34),S=sin(.34);
const threshold=2.9; // the quiet approach (1.65 m/s) never startles a shoal

// Alert radius (m), maximum displacement (m), attack and return times (s),
// downward preference, and sensitivity to current. These describe motion,
// not scan range. Large, slow animals give way much less than shoaling fish.
const profile={
  'butterflyfish':[4.6,1.44,.32,1.95,.19,.75],
  'anthias':[5.3,1.88,.26,2.46,.41,.94],
  'fusilier':[6.3,2.85,.39,2.20,.16,.72],
  'lanternfish':[5.6,2.04,.31,2.22,.03,.78],
  'kelpfish':[4.3,1.25,.38,2.41,.09,.89],
  'reef-octopus':[3.3,.48,.36,3.20,.07,.08],
  'moorish-idol':[4.4,1.34,.32,2.43,.15,.81],
  'bluespotted-ray':[4.7,1.77,.59,2.80,-.16,.08],
  'humphead-wrasse':[5.1,1.82,.62,2.91,.11,.35],
  'red-lionfish':[3.8,.76,.46,2.22,.19,.74],
  'giant-trevally':[6.4,2.96,.46,2.22,.01,.25],
  'banded-sea-krait':[4.6,1.02,.44,2.62,.11,.14],
  'spinner-dolphin':[5.8,1.87,.66,2.69,-.17,.09],
  'sailfish':[7,3.20,.64,2.54,.07,.08],
  'scalloped-hammerhead':[5.9,1.78,.70,3.24,.14,.08],
  'ocean-sunfish':[5.2,.88,.88,3.10,.05,.28],
  'yellowfin-tuna':[7.8,3.32,.55,2.50,.03,.25],
  'giant-oarfish':[5.2,.85,.89,3.1,.11,.22],
  'flashlightfish':[5.8,1.95,.26,2.17,.17,.87],
  'john-dory':[4.9,1.15,.44,2.61,.13,.75],
  'bigfin-squid':[5.6,2.52,.35,2.46,-.18,.47],
  'longfin-batfish':[5.4,1.72,.51,2.87,.10,.69],
  'crescent-bigeye':[6.8,2.91,.43,3.02,.27,.82],
  'weedy-seadragon':[3.1,.43,.46,3.1,.03,.94],
  'short-tail-stingray':[4.7,1.72,.68,2.87,-.03,.08],
  'chambered-nautilus':[2.84,.30,.85,3.7,.07,.36],
  'whitetip-reef-shark':[5.1,1.36,.67,2.72,.04,.08]
};

// Use the diver's physical world, including walls that might otherwise let
// a diver *above* the wreck startle the fish *inside* its sealed cargo bay.
function collisionField(environment){
  const cells=new Map();
  const index=(lo,hi)=>{
    for(let ix=Math.floor((lo.x-8)/8);ix<=Math.floor((hi.x+8)/8);ix++)
      for(let iz=Math.floor((lo.z-8)/8);iz<=Math.floor((hi.z+8)/8);iz++){
        const key=ix+128*iz;
        let boxes=cells.get(key);
        if(!boxes){boxes=[];cells.set(key,boxes);}
        boxes.push({lo,hi});
      }
  };
  for(const box of environment?.obstacles||[])index(box.min,box.max);
  // Wooden boxes and steel drums in the hold are decorative to a diver,
  // but solid at fish scale. Keep an actual space behind their corners.
  for(const localX of [-15,-9,-3,7,13])for(const side of [-1,1]){
    const x=35+(localX+1.3)*C-side*1.95*S;
    const z=-30+(localX+1.3)*S+side*1.95*C;
    index({x:x-1.01,y:-35.86,z:z-.99},{x:x+1.01,y:-34.42,z:z+.99});
    const a=35+localX*C-side*2.67*S,b=-30+localX*S+side*2.67*C;
    index({x:a-.48,y:-35.86,z:b-.48},{x:a+.48,y:-34.39,z:b+.48});
    // Narrower drum silhouette at the top of a cargo stack.
    index({x:x-.44,y:-34.42,z:z-.44},{x:x+.44,y:-33.22,z:z+.44});
  }
  const height=environment?.heightAt;
  // Maximum fraction of a straight sweep not intersecting a padded solid.
  return function clear(p,dx,dy,dz,r=0){
    let limit=1;
    const boxes=cells.get(tile(p.x,p.z));
    if(boxes)for(const {lo,hi} of boxes){
      const x0=lo.x-r,x1=hi.x+r,y0=lo.y-r,y1=hi.y+r,z0=lo.z-r,z1=hi.z+r;
      if(max(p.x,p.x+dx)<x0||min(p.x,p.x+dx)>x1||
         max(p.y,p.y+dy)<y0||min(p.y,p.y+dy)>y1||
         max(p.z,p.z+dz)<z0||min(p.z,p.z+dz)>z1)continue;
      let a=0,b=limit;
      if(dx!==0){const u=(x0-p.x)/dx,v=(x1-p.x)/dx;a=max(a,min(u,v));b=min(b,max(u,v));}
      if(a>b)continue;
      if(dy!==0){const u=(y0-p.y)/dy,v=(y1-p.y)/dy;a=max(a,min(u,v));b=min(b,max(u,v));}
      if(a>b)continue;
      if(dz!==0){const u=(z0-p.z)/dz,v=(z1-p.z)/dz;a=max(a,min(u,v));b=min(b,max(u,v));}
      if(a<=b){
        if(a<.012)return 0;
        limit=min(limit,a-.012);
      }
    }
    const n=max(1,Math.ceil(hypot(dx,dy,dz)*limit/(r ? .32 : .76)));
    for(let i=1;i<=n;i++){
      const u=i/n*limit,x=p.x+dx*u,y=p.y+dy*u,z=p.z+dz*u;
      if(x< -310+r||x>310-r||z< -320+r||z>245-r||y>-.15-r||
         (height&&y<height(x,z)+r+.04))return limit*(i-1)/n;
    }
    return limit;
  };
}

// Local refuge coordinates are along and across the ship's keel. Bigeyes
// seek the lee of real cargo. Batfish fold toward the sloping frames above.
function holdRefuge(p,id,index,dx,dz,seed){
  const x=(p.x-35)*C+(p.z+30)*S,z=-(p.x-35)*S+(p.z+30)*C;
  const side=Math.abs(z)>.37?Math.sign(z):(index%2?1:-1);
  const forward=dx*C+dz*S>0?1:-1;
  let tx=x+forward*1.14;
  if(id==='crescent-bigeye'){
    let best=Infinity;
    for(const column of [-13.7,-7.7,-1.7,8.3,14.3])for(const edge of [-1,1]){
      const target=column+edge*(1.54+.21*sin(seed));
      const score=Math.abs(target-x)+(forward*(target-x)<0?1.6:0);
      if(score<best){tx=target;best=score;}
    }
  }
  const tz=side*((id==='crescent-bigeye'?2.35:2.62)+.23*cos(seed));
  const ty=id==='crescent-bigeye'?-34.56+.31*sin(seed+.52):-31.58+.31*sin(seed);
  return {x:(tx-x)*C-(tz-z)*S,y:ty-p.y,z:(tx-x)*S+(tz-z)*C};
}

export function buildWildlifeReactions(B,environment){
  const clear=collisionField(environment);
  const turns=new WeakMap();
  const facing=B.Quaternion.Identity(),flow={},predators=[],neighbors=[];
  const stats={bursts:0,active:0,refuges:0,predatorSplits:0};
  let eye=null,clock=0,pressure=0,enabled=false,epoch=0,context,live=false;
  function update(t,dt,camera,options){
    const on=Boolean(options?.freeSwim && camera?.position);
    live=on&&dt>0;
    neighbors.length=0;predators.length=0;stats.active=0;
    if(!on&&dt===0&&enabled&&t===clock&&options){
      pressure=0;return;
    }
    if(on!==enabled||t<clock)epoch++;
    clock=t;eye=camera?.position;context=options;enabled=on;
    const speed=options?.speed;
    pressure=live&&Number.isFinite(speed)&&speed<=20
       ?sat((speed-threshold)/(17-threshold)):0;
  }

  function alarm(spec,p,i,info,source,drive,predator,now){
    const id=spec.id,seed=i*2.3999632+id.length*.743;
    const dx=p.x-source.x,dz=p.z-source.z,dy=p.y-source.y;
    if(clear(p,-dx,-dy,-dz)<1)return;
    const lateral=sin(seed*1.61)>0?1:-1;
    const turn=lateral*(predator?1.04+.26*cos(seed):.40+.27*cos(seed));
    const distance=hypot(dx,dz);
    const tx=distance<.03?sin(seed):dx/distance,tz=distance<.03?cos(seed):dz/distance;
    const deep=id==='bigfin-squid' ? -.48 : -info[4];
    const shelter=spec.region==='hold';
    let x=tx*cos(turn)-tz*sin(turn),z=tz*cos(turn)+tx*sin(turn);
    let y=.28*dy/max(.35,distance)+deep+.21*sin(seed+.94);
    const length=info[1]*(.71+.29*drive)*(.91+.09*sin(seed+2));
    if(shelter){
      const cover=holdRefuge(p,id,i,dx,dz,seed);
      x=cover.x;y=cover.y;z=cover.z;
    }
    const f=min(shelter?1:Infinity,length/max(.01,hypot(x,y,z)));
    x*=f;y*=f;z*=f;
    const margin=max(.09,spec.radius);
    let best=0,vx=0,vy=0,vz=0;
    // Try a lateral escape if the direct retreat leads into a reef wall.
    for(const angle of [0,lateral*.75,-lateral*.75,lateral*1.52,-lateral*1.52]){
      const ax=x*cos(angle)-z*sin(angle),az=z*cos(angle)+x*sin(angle);
      const ay=angle===0?y:.32*y;
      const f=clear(p,ax,ay,az,margin);
      if(f>best){
        vx=ax*f;vy=ay*f;vz=az*f;best=f;
        if(best>.91)break;
      }
    }
    if(hypot(vx,vy,vz)<.065)return;
    const onset=now+.028*(1+cos(seed))+.012*min(5,distance);
    const dart=info[2]*(.88+.14*cos(seed));
    const linger=(shelter ? 1.11 : predator ? .26 : .51)*(.87+.17*sin(seed));
    const returnTime=info[3]*(.91+.12*cos(seed*1.58));
    const end=dart+linger+returnTime;
    const state={epoch,onset,dart,linger,returnTime,end,vx,vy,vz,margin,
      last:p.clone(),orient:B.Quaternion.Identity(),stamp:-Infinity,
      until:onset+end+.79+.27*cos(seed),lateral};
    turns.set(p,state);
    stats.bursts++;
    if(shelter)stats.refuges++;
    if(predator)stats.predatorSplits++;
    return state;
  }

  function adjust(spec,p,rot,i){
    if(!enabled)return;
    const dx=p.x-eye.x,dy=p.y-eye.y,dz=p.z-eye.z;
    const d2=dx*dx+dy*dy+dz*dz;
    if(d2>36*36)return;
    const info=profile[spec.id];
    if(!info)return;
    const id=spec.id;
    if(id==='scalloped-hammerhead')predators.push(p);
    const flowAt=context.habitats?.currentAt || context.habitats?.habitatAt;
    if(d2<20*20 && (flowAt || context.current)){
      const f=flowAt?flowAt(p.x,p.y,p.z,clock,flow):null;
      const x=f?.currentX??context.current?.x??0,z=f?.currentZ??context.current?.z??0;
      const drift=hypot(x,z);
      if(drift>.001){
        // Only the cross-current component yaws the body. Interpolating
        // to the absolute upstream heading would flip at a following sea.
        const fx=2*(rot.w*rot.y+rot.x*rot.z),fz=1-2*(rot.x*rot.x+rot.y*rot.y);
        const lean=(1-ease((d2-144)/256))*info[5]*min(.33,1.64*drift);
        const h=.5*lean*(z*fx-x*fz)/drift;
        facing.set(0,sin(h),0,cos(h));
        facing.multiplyToRef(rot,rot);
      }
    }
    let state=turns.get(p);
    if(state?.epoch!==epoch)state=null;
    if(!state||clock>=state.until){
      if(pressure>.001 && d2<(info[0]*(.35+.65*pressure))**2){
        state=alarm(spec,p,i,info,eye,pressure,false,clock);
      }
      // The hammerhead group updates before the yellowfin group. Only
      // actual local encounters trigger a break, never a timed cutscene.
      if(live&&id==='yellowfin-tuna'&&(!state||clock>=state.until)){
        for(const shark of predators){
          const d=B.Vector3.DistanceSquared(shark,p);
          if(d<6.25**2){
            state=alarm(spec,p,i,info,shark,1,true,clock);
            if(state)break;
          }
        }
      }
    }
    const shelter=spec.region==='hold';
    if(shelter)neighbors.push(p);
    if(!state)return;
    const age=clock-state.onset;
    if(age<=0||age>=state.end)return;
    const {vx,vy,vz,margin,dart,linger,returnTime,last,orient}=state;
    const elapsed=clock-state.stamp;
    if(elapsed===0){
      p.copyFrom(last);rot.copyFrom(orient);stats.active++;return;
    }
    const retreat=ease(age/dart),recover=ease((age-dart-linger)/returnTime);
    let scale=retreat*(1-recover);
    // Home tracks keep moving while a fish turns. Re-sweep every step
    // between its newly evaluated track and the departing position.
    scale*=clear(p,vx*scale,vy*scale,vz*scale,margin);
    let ax=vx*scale,ay=vy*scale,az=vz*scale;
    if(shelter){
      // Neighbours choose staggered slots, not a single shared hiding point.
      for(const n of neighbors){
        if(n===p)break;
        const x=p.x+ax-n.x,y=p.y+ay-n.y,z=p.z+az-n.z;
        const d=hypot(x,y,z),spacing=1.62*margin;
        if(d>0 && d<spacing){
          const push=(spacing-d)/d*min(1,4*scale);
          ax+=x*push;ay+=y*push;az+=z*push;
        }
      }
    }
    // A moving home track can uncover a cargo edge in a single frame.
    // Follow that opening at swimming speed and sweep the actual segment.
    if(elapsed<.22){
      ax+=p.x-last.x;ay+=p.y-last.y;az+=p.z-last.z;
      const step=min(1,elapsed*(age<dart?2+1.64*info[1]/dart:5.1)/max(.001,hypot(ax,ay,az)));
      ax*=step;ay*=step;az*=step;
      p.copyFrom(last);
    }
    const room=clear(p,ax,ay,az,margin);
    p.x+=ax*room;p.y+=ay*room;p.z+=az*room;
    if(room<1){
      // Slide up a crate or around a post instead of pinning the fish on
      // the near face as its home track rounds the other side.
      ax*=1-room;ay*=1-room;az*=1-room;
      if(ay)p.y+=ay*clear(p,0,ay,0,margin);
      if(ax)p.x+=ax*clear(p,ax,0,0,margin);
      if(az)p.z+=az*clear(p,0,0,az,margin);
    }
    const returning=age>dart+linger;
    const sign=(returning?-1:1)*(id==='bigfin-squid'?-1:1);
    const bank=state.lateral*.29*scale*(returning?-1:1);
    const weight=returning ? .64*sin(PI*recover):.93*ease(3.4*age/dart)*
       (1-ease((age-dart*.72)/(dart*.28+linger)));
    B.Quaternion.RotationYawPitchRollToRef(atan2(sign*vx,sign*vz),
      -atan2(sign*vy,max(.23,hypot(vx,vz))),bank,facing);
    B.Quaternion.SlerpToRef(rot,facing,weight,rot);
    if(elapsed<.22){
      const angle=2*Math.acos(min(1,Math.abs(B.Quaternion.Dot(orient,rot))));
      const limit=elapsed*(returning?8:16);
      if(angle>limit)B.Quaternion.SlerpToRef(orient,rot,limit/angle,rot);
    }
    last.copyFrom(p);orient.copyFrom(rot);state.stamp=clock;
    stats.active++;
  }
  return {update,adjust,stats,get enabled(){return enabled;},get managed(){return !!context;}};
}
