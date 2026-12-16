/**
 * Pelagic / hydrophone.
 * All sounds are synthesized locally. No samples, microphone, session storage
 * or audio context are touched until the visitor explicitly enables sound.
 * Buffers have independent lengths, so a moving mix doesn't repeat in lockstep.
 */
const TAU = 2 * Math.PI;
const rate = 16000;
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
const {abs, exp, sin, cos, sqrt, hypot} = Math;

// Same order as habitatAt(). A point in each site, not the diver's arrival
// position. A turn of the head moves the nearby feature across the stereo field.
const stations = [
  [-43,-15,35], [35,-30,-29], [-92,-22,-91], [78,-77,-125],
  [28,-33,-33], [-239,-28,39], [221,-56,-213], [99,-96,-272]
];
const balance = [.31,.29,.22,.23,.28,.25,.27,.27];
const width = [.48,.65,.35,.40,.62,.51,.64,.72];

function fallback(position) {
  // The water renderer also runs in isolation, before buildWorld has installed
  // its habitat field. A quiet open-water / deep-water blend covers that case.
  const deep = clamp((-position.y-28)/48,0,1);
  return [0,0,1-deep,deep,0,0,0,0];
}

export function sampleSoundscape(position, facing, habitatState) {
  const {x,y,z} = position;
  const weights = habitatState?.weights?.length === 8 ? habitatState.weights : fallback(position);
  const enclosure = clamp(weights[4],0,1);
  const deep = clamp((-y-2)/86,0,1);
  const speed = Math.min(1,hypot(habitatState?.currentX || 0, habitatState?.currentZ || 0) * 3);
  const fx = facing?.x || 0, fz = facing?.z ?? -1;
  const horizontal = Math.max(.24,hypot(fx,fz));
  const levels = [], pans = [];
  let sum = 0;
  for (let i=0;i<8;i++) sum += Math.max(0,weights[i]);
  for (let i=0;i<8;i++) {
    const [sx,sy,sz] = stations[i];
    const dx=sx-x, dz=sz-z;
    const range = hypot(dx,sy-y,dz);
    const local = 1/(1+(range/48)**2);
    const direction = ((-fz*dx+fx*dz)/horizontal) / sqrt(range*range+9);
    pans.push(width[i] * direction * (.24+.76*local));
    // The outside mix disappears naturally behind the steel deck. Keep some
    // current audible in transit, without a whistle or a creak following us
    // indefinitely beyond the feature that produced it.
    const attenuation = (.31+.69*local) * (i===4 ? 1 : 1-.86*enclosure);
    levels.push(balance[i]*attenuation*clamp(weights[i],0,1)/Math.max(1,sum));
  }
  // Depth and the overhead deck muffle the stereo field, but the local hull
  // still resonates directly into the water next to the listener.
  return {levels,pans,
    cutoff: (708-486*deep)*(1-.56*enclosure),
    ocean: (.24+.06*speed)*(1-.59*enclosure)*(1-.18*deep)
  };
}

function noiseGenerator(seed) {
  let state=seed>>>0;
  return () => {
    state = (Math.imul(state,1664525)+1013904223)>>>0;
    return state/4294967296;
  };
}

// Equal-power lap for all noise beds. Each discrete envelope starts and
// finishes at zero; events are mixed into a circular buffer, not truncated
// at its last sample. Peak limits hold even when reverberations overlap.
function normalise(channel,target) {
  let avg=0, peak=0, power=0;
  for(let i=0;i<channel.length;i++) avg+=channel[i];
  avg/=channel.length;
  for(let i=0;i<channel.length;i++){
    const n=channel[i]-avg;
    channel[i]=n;
    peak=Math.max(peak,abs(n));
    power+=n*n;
  }
  const scale=Math.min(.80/Math.max(peak,.00001),target/sqrt(Math.max(1e-12,power/channel.length)));
  for(let i=0;i<channel.length;i++)channel[i]*=scale;
}

function fillBed(channel,seed,warmth,colour,period) {
  const random=noiseGenerator(seed);
  const lap=Math.floor(rate*.18);
  const n=channel.length;
  let a=0,b=0,c=0;
  // This envelope moves slowly. Advance its unit phasor rather than
  // evaluating two transcendental functions on every single sample.
  const w=TAU*period/n, stepX=cos(w),stepY=sin(w);
  const a2=cos(.6),b2=sin(.6);
  let x=1,y=0;
  for(let i=0;i<n+lap;i++){
    const hiss=(random()-.5)*2;
    a+=warmth*(hiss-a);
    b+=.015*(a-b);
    c+=.004*(b-c);
    const surge=.81+.12*y+.07*(2*x*y*a2+(x*x-y*y)*b2);
    const signal=((a-b)*colour + (b-c)*1.1) * surge;
    const nextX=x*stepX-y*stepY;
    y=x*stepY+y*stepX;x=nextX;
    if(i<n) channel[i]=signal;
    else {
      const j=i-n;
      const angle=j*(Math.PI*.5)/lap;
      channel[j]=signal*cos(angle)+channel[j]*sin(angle);
    }
  }
}

// A band-limited resonance with soft attack, exponential decay and pitch
// motion. Per-source vibrato gives steel stress a different shape from air.
function ring(channel, at, length, f0, f1, level, decay, bend=0, attack=.004) {
  const start=Math.round(at*rate), size=Math.ceil(length*rate);
  let phase=0;
  const slope=(f1-f0)/size, step=TAU/rate, fall=exp(-decay/size), rise=exp(-1/(attack*rate));
  let env=1, pre=1;
  for(let i=0;i<size;i++) {
    const grit=bend ? bend*(sin(i*.0017)+.4*sin(i*.032)) : 0;
    phase+=step*(f0+i*slope+grit);
    const edge=Math.min(1,(size-1-i)/(rate*.012));
    channel[(start+i)%channel.length]+=level*env*(1-pre)*edge*sin(phase);
    pre*=rise; env*=fall;
  }
}

function sweep(channel, random, at, length, level, colour, flutter) {
  const start=Math.round(at*rate), size=Math.ceil(length*rate);
  let a=0,b=0;
  const c1=cos(Math.PI/size),s1=sin(Math.PI/size);
  const c2=cos(TAU*flutter/rate),s2=sin(TAU*flutter/rate);
  let x1=1,y1=0,x2=1,y2=0;
  for(let i=0;i<size;i++) {
    const n=2*random()-1;
    a+=colour*(n-a);
    b+=colour*.18*(a-b);
    channel[(start+i)%channel.length]+=level*y1*y1*(a-b)*(.76+.24*y2);
    const next1=x1*c1-y1*s1, next2=x2*c2-y2*s2;
    y1=x1*s1+y1*c1;y2=x2*s2+y2*c2;x1=next1;x2=next2;
  }
}

function makeLocalTrack(ctx,index) {
  const seconds=[10.83,15.23,19.43,17.57,13.91,12.61,16.13,11.79][index];
  const buffer=ctx.createBuffer(1,Math.round(rate*seconds),rate);
  const c=buffer.getChannelData(0),random=noiseGenerator(0x234db9+421*index);
  const at=()=>random()*seconds;
  if(index===0) {
    // Reef: tiny shrimp snaps, clustered rather than metronomic. The second
    // narrow pulse is a short return from nearby coral, not a full echo.
    fillBed(c,0x1afe,.22,.12,3);
    for(let n=0;n<78;n++){
      const start=at(), count=1+Math.floor(random()*4);
      for(let j=0;j<count;j++) {
        const t=start+j*(.024+random()*.09), volume=.055+.14*random();
        const f=760+random()*1510;
        ring(c,t,.027,f,f*.61,volume,8,0,.00028);
        ring(c,t+.013,.036,f*.81,f*.64,volume*.27,6,0,.00065);
      }
    }
  } else if(index===1 || index===4) {
    // Steel: widely spaced flexing in the open wreck; closer, shorter
    // irregular rivet and bulkhead knocks once we pass inside the hull.
    const inside=index===4;
    fillBed(c,inside?0xa5cf:0xd0ff,.045,.125,2);
    for(let n=0;n<(inside?5:4);n++) {
      const t=at(), f=(inside?107:70)+random()*43, len=1.2+random()*.9;
      ring(c,t,len,f,f*.77,.18,2.4,1.8,.11);
      ring(c,t+.053,len*.75,f*1.94,f*1.63,.105,2.9,3.5,.06);
      ring(c,t+.114,len*.65,f*3.32,f*3.05,inside?.081:.041,3.8,7,.08);
      sweep(c,random,t+.04,len*.7,.19,.105,14+random()*14);
    }
    for(let n=0;n<(inside?13:4);n++) {
      const t=at(), f=165+random()*75;
      ring(c,t,.24,f,f*.92,.16,6);
      ring(c,t+.002,.37,f*2.6,f*2.53,.071,4.7);
      if(inside)ring(c,t+.067,.25,f*1.42,f*1.42,.055,4.7);
    }
  } else if(index===2) {
    // Open water: quiet wash, a distant pair of rising and falling calls.
    fillBed(c,0x85bae,.12,.19,3);
    for(let n=0;n<3;n++) {
      const t=1.8+n*6.2+random()*2, base=585+random()*190;
      ring(c,t,.37,base,base*1.72,.101,1.4,12,.069);
      ring(c,t+.34,.41,base*1.87,base*1.14,.057,2.6,15,.032);
    }
  } else if(index===3) {
    // Trench: diffuse low pressure surges and far-off damped rumbles.
    fillBed(c,0x1ba3,.021,.22,2);
    for(let n=0;n<8;n++){
      const t=at();
      sweep(c,random,t,2.1,.54,.028,1.8);
      ring(c,t+.21,1.23,70+random()*32,54,.113,3.9,2,.046);
    }
  } else if(index===5) {
    // Kelp: long frond washes with shorter frayed edges passing over them.
    fillBed(c,0x8735,.068,.32,2);
    for(let n=0;n<16;n++) {
      const t=at(), dur=.43+.99*random();
      sweep(c,random,t,dur,.42,.172,3+random()*8);
      sweep(c,random,t+.11,dur*.65,.12,.61,13+random()*19);
    }
  } else if(index===6) {
    // Caverns: mineral taps and air-pocket pops reflect off two faces.
    fillBed(c,0x9aa5,.044,.12,2);
    for(let n=0;n<12;n++) {
      const t=at(), f=334+random()*507;
      for (const [delay,amp] of [[0,.24],[.037,.13],[.081,.091],[.137,.049],[.212,.024]]) {
        ring(c,t+delay,.43,f,f*.991,amp,5.3);
        ring(c,t+delay+.006,.27,f*1.523,f*1.49,amp*.38,5.7);
      }
    }
  } else {
    // Chimney field: continuous irregular steam hiss with small gas releases.
    fillBed(c,0x7b962,.35,.46,4);
    for(let n=0;n<14;n++){
      const t=at();
      sweep(c,random,t,.6+random()*.96,.38,.32,5.1);
      for(let j=0;j<6;j++){
        const hz=170+random()*470;
        ring(c,t+j*.067+random()*.04,.134,hz,hz*1.53,.23,5.7);
      }
    }
  }
  normalise(c,.115);
  return buffer;
}

function makeField(ctx) {
  const master=ctx.createGain(), sources=[], controls=[];
  master.gain.value=0;
  master.connect(ctx.destination);
  function play(buffer, output) {
    const source=ctx.createBufferSource();
    source.buffer=buffer;
    source.loop=true;
    source.connect(output);
    source.start();
    sources.push(source);
  }
  const base=ctx.createGain();
  base.gain.value=0;
  const low=ctx.createBiquadFilter();
  low.type='lowpass'; low.Q.value=.58; low.frequency.value=520;
  low.connect(base);base.connect(master);
  const bed=ctx.createBuffer(2,Math.round(rate*8.691),rate);
  for(let side=0;side<2;side++){
    const channel=bed.getChannelData(side);
    fillBed(channel,0xacf241+side*523,.129,.39,2+side);
    normalise(channel,.135);
  }
  play(bed,low);
  for(let i=0;i<8;i++){
    const gain=ctx.createGain(), pan=ctx.createStereoPanner?.();
    gain.gain.value=0;
    if(pan){gain.connect(pan);pan.connect(master);}
    else gain.connect(master);
    const track=makeLocalTrack(ctx,i);
    play(track,gain);
    controls.push({gain:gain.gain, pan:pan?.pan});
  }

  // Throttle automation, not synthesis. setTargetAtTime interpolates the
  // last few centimetres of motion even when a slow device drops a frame.
  let previous=null;
  function mix(position, facing, state, snap=false) {
    const now=ctx.currentTime;
    const scene=sampleSoundscape(position,facing,state);
    function target(param,next,prev,tau,tolerance){
      if(!param || (!snap && abs(next-prev)<tolerance))return prev;
      param.setTargetAtTime(next,now,tau);
      return next;
    }
    if(!previous) previous={levels:Array(8).fill(0),pans:Array(8).fill(0),cutoff:520,ocean:0};
    previous.cutoff=target(low.frequency,scene.cutoff,previous.cutoff,.22,3);
    previous.ocean=target(base.gain,scene.ocean,previous.ocean,.18,.0006);
    for(let i=0;i<8;i++){
      const voice=controls[i];
      previous.levels[i]=target(voice.gain,scene.levels[i],previous.levels[i],.18,.00035);
      if(scene.levels[i]>.0006)
        previous.pans[i]=target(voice.pan,scene.pans[i],previous.pans[i],.13,.006);
    }
  }
  function fade(enabled){
    const now=ctx.currentTime;
    if(master.gain.cancelAndHoldAtTime)master.gain.cancelAndHoldAtTime(now);
    else master.gain.cancelScheduledValues(now);
    master.gain.setTargetAtTime(enabled ? .85 : 0,now,enabled ? .18 : .035);
  }
  function close(){
    for(const node of sources){node.stop();node.disconnect();}
    master.disconnect();
  }
  return {mix,fade,close};
}

/** Compatible with buildWater's original opt-in audio interface. */
export function createWaterAudio() {
  let ctx=null, field=null, disposed=false, enabled=false, timer=null, serial=0;
  let position={x:0,y:-7,z:0}, camera=null, state=null, nextUpdate=0;
  function refresh(force) {
    if(!field || !enabled)return;
    if(!force && ctx.currentTime<nextUpdate)return;
    nextUpdate=ctx.currentTime+.045;
    const facing=camera?.getForwardRay?.()?.direction;
    field.mix(position,facing,state,force);
  }
  function shutdown() {
    field?.close();field=null;
    if(ctx && ctx.state!=='closed')Promise.resolve(ctx.close()).catch(()=>{});
    ctx=null;
  }
  return {
    async setAudio(on){
      if(disposed)return false;
      const epoch=++serial;
      enabled=!!on;
      clearTimeout(timer);
      if(!enabled){
        if(ctx){
          field?.fade(false);
          timer=setTimeout(()=>{
            if(!enabled && ctx?.state==='running')Promise.resolve(ctx.suspend()).catch(()=>{});
          },300);
        }
        return false;
      }
      const Context=globalThis.AudioContext || globalThis.webkitAudioContext;
      if(!Context){enabled=false;return false;}
      try{
        // Resume synchronously in the user activation. Do not synthesize
        // or schedule anything if the browser denies audio permission.
        if(!ctx || ctx.state==='closed'){ctx=new Context();field=null;}
        await ctx.resume();
        if(disposed || epoch!==serial || !enabled){
          if(!enabled && !field && ctx?.state==='running')await ctx.suspend();
          return false;
        }
        if(ctx.state!=='running'){enabled=false;shutdown();return false;}
        if(!field)field=makeField(ctx);
        refresh(true);
        field.fade(true);
        return true;
      }catch(error){
        if(epoch===serial){enabled=false;shutdown();}
        throw error;
      }
    },
    update(t,dt,depth,cam,habitats){
      if(disposed)return;
      camera=cam;
      position=cam?.position || {x:0,y:-depth,z:0};
      state=habitats;
      refresh(false);
    },
    dispose(){
      if(disposed)return;
      disposed=true;enabled=false;++serial;
      clearTimeout(timer);
      shutdown();
    }
  };
}
