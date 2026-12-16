/**
 * The four outer stations. All geometry lives in the same world coordinates
 * as the old shelf, including the current field, scan rays and lamp. The
 * stations have no perimeter meshes. Approach from any side or swim through.
 */
import {Batch, generator, col, move, scale, tint, nodule, makeObstacles} from './terrain.js';
import {currentAt} from './realism-habitats.js';

const {PI, sin, cos, floor, min, max, abs, hypot, sqrt} = Math;
const turn = PI*2;
const choose = (rnd,list) => list[floor(rnd(0,list.length))];
const station = (name,eye,focus) => Object.freeze({
  name, eye:Object.freeze(eye), focus:Object.freeze(focus)
});
export const RING_SITES = Object.freeze({
  seagrass:station('Shimmergrass Banks',[-460,-17,90],[-470,-20.5,90]),
  atoll:station('Outer Atoll',[490,-14,-30],[500,-17,-30]),
  dunes:station('Sandwave Flats',[80,-29,455],[80,-32.65,465]),
  ridge:station('Midnight Ridge',[0,-89,-537],[0,-93,-547])
});

// Along and across the local approach. Each local origin is at the nursery,
// not the camera. The first four metres around it are free of hard scenery.
function frame(site,heightAt) {
  const {eye,focus} = site;
  const dx=focus[0]-eye[0], dz=focus[2]-eye[2], r=hypot(dx,dz);
  return (s,u,lift=0) => {
    const x=focus[0]+(s*dx-u*dz)/r, z=focus[2]+(s*dz+u*dx)/r;
    return [x,heightAt(x,z)+lift,z];
  };
}

// Bounds are derived from the actual rings, not the distance to a station.
// Vertical slices let a diver swim up beside a taper or over a short terrace.
function enclose(batch,offset,end,box) {
  const p=batch.p;
  let a=Infinity,b=Infinity,c=Infinity,d=-Infinity,e=-Infinity,f=-Infinity;
  for(let k=offset;k<end;k+=3) {
    a=min(a,p[k]); b=min(b,p[k+1]); c=min(c,p[k+2]);
    d=max(d,p[k]); e=max(e,p[k+1]); f=max(f,p[k+2]);
  }
  box([(a+d)*.5,(b+e)*.5,(c+f)*.5],(d-a)*.5,(e-b)*.5,(f-c)*.5);
}

function pebble(b,p,r,rnd,box,deep=false) {
  const start=b.p.length;
  const ink=deep?choose(rnd,[0x455969,0x42565d,0x253f53]):
    choose(rnd,[0x797753,0xa48d68,0x536e57,0x8e8b68,0xc8b58b]);
  nodule(b,p,r,r*rnd(.37,.65),r*rnd(.61,1.19),col(ink),rnd,r>1?9:6);
  if(r>1.37) enclose(b,start,b.p.length,box);
}

// SHIMMERGRASS BANKS. Long grass bends from the roots and twists around its
// centre rib. Wide older blades droop; the smaller vertical shoots catch
// silver highlights. The bend weight is shared by the GPU and CPU currents.
function shoots(b,base,size,rnd,near) {
  const grass=col(choose(rnd,[0x74a943,0x9bab40,0x54844b,0x609d66,0xa3b64d,0x5e9951]));
  const pale=col(0xe3eab1);
  const count=near?6:5, slices=near?4:3;
  const angle=rnd(0,turn);
  for(let j=0;j<count;j++) {
    const a=j*2.4+angle, length=size*rnd(.53,1.24), spread=rnd(.11,.56);
    const curl=rnd(-.52,.62), wide=rnd(.023,.059)*sqrt(size);
    const ink=scale(grass,rnd(.79,1.08));
    let prev;
    for(let k=0;k<=slices;k++) {
      const f=k/slices, bend=a+curl*f*f;
      const d=.085+length*spread*f*f, h=length*f*(1-.62*spread*f*f);
      const q=move(base,d*cos(bend)+.09*f*f,h,d*sin(bend)+.1*f*f);
      const roll=a+f*(1.22+curl)+.16*sin(5*f+a);
      const w=wide*(1-.88*f**6), u=w*sin(roll), v=w*cos(roll);
      const flow=length*.24*f*f;
      const shade=scale(tint(ink,pale,.23*f**5),.21+.84*sqrt(f));
      const i=b.point(move(q,-u,0,v),shade,1,flow);
      b.point(move(q,u,0,-v),scale(shade,1.22),1,flow);
      if(k)b.quad(prev,i,i+1,prev+1);
      prev=i;
    }
  }
}

function seagrass({heightAt,install,box,meadow}) {
  const ground=frame(RING_SITES.seagrass,heightAt), rnd=generator(73481);
  const stone=new Batch('Shimmergrass Banks / limestone outcrops');
  for(const side of [-1,1]) {
    const blades=new Batch('Shimmergrass Banks / eelgrass '+side);
    const fringes=new Batch('Shimmergrass Banks / meadow margin '+side);
    // Multiple banks wind around the pale sand lane. The near shoots
    // leave the animal at the centre visible even at full tidal excursion.
    for(let i=0;i<62;i++) {
      const near=i<32, s=near?rnd(-9,13):rnd(-24,26);
      const u=side*((near?rnd(2.6,9.91):rnd(9,22))+.79*sin(.63*s));
      const h=rnd(1.35,3.42)*(.89+.17*cos(s*.7));
      meadow.push(ground(s,u));
      for(let j=0;j<(near?8:4);j++) {
        const v=s+rnd(-1.42,1.42),w=u+rnd(-.91,.91);
        const size=h*rnd(.59,1.16)*(abs(w)<4.5?.42:1);
        shoots(near?blades:fringes,ground(v,w,-.08),size,rnd,near);
      }
      if(i%3===0)pebble(stone,ground(s,u,-.14),rnd(.34,1.29),rnd,box);
    }
    for(let i=0;i<6;i++) {
      const s=rnd(5,28),u=side*rnd(9.6,24),r=rnd(1.6,4.1);
      pebble(stone,ground(s,u,-.25),r,rnd,box);
      for(let j=0;j<6;j++) {
        const a=rnd(0,turn);
        pebble(stone,ground(s+cos(a)*r,u+sin(a)*r,-.15),r*rnd(.18,.56),rnd,box);
      }
    }
    install(blades,.74,true);
    install(fringes,.54,true);
  }
  const bank=new Batch('Shimmergrass Banks / crossing shoal');
  for(let i=0;i<120;i++) {
    const s=i<92?rnd(4.5,18):rnd(-19,-12);
    if(i%3===0)meadow.push(ground(s,rnd(-5,5)));
    shoots(bank,ground(s,rnd(-5,5),-.07),rnd(.97,2.58),rnd,false);
  }
  for(let i=0;i<47;i++) {
    const s=rnd(-11,12),u=rnd(-4,4);
    pebble(stone,ground(s,u,-.045),rnd(.1,.36),rnd,box);
    if(i%2)shoots(bank,ground(s+.2,u,-.06),rnd(.37,.93),rnd,false);
  }
  install(bank,.59,true);
  install(stone);
}

// ATOLL AND RIDGE. Layered rock, with either broad carbonate terraces or
// near-vertical joints. The buried skirt conforms to each sample of the bed.
function massif(b,p,w,d,h,rnd,ctx,deep) {
  const phase=rnd(0,turn), n=deep?11:15;
  const base=col(deep?0x213044:0x4a5d56), top=col(deep?0x5f7684:0xc0ab7b);
  const count=deep?9:8, lean=rnd(-.21,.22), shift=rnd(-.17,.19);
  const heights=[], ribs=[], rows=[];
  for(let j=0;j<n;j++) {
    const a=j*turn/n+phase;
    ribs.push((1+.1*sin(3*a+phase)+.072*cos(5*a)+rnd(-.07,.07)));
    heights.push(rnd(-.17,.17));
  }
  const apex=move(p,w*lean,h,d*shift);
  for(let i=0;i<=count;i++) {
    const f=i/count;
    const radius=deep?(1-.31*f+.068*sin(f*19+phase)):(1-.52*f+.147*cos(f*15+phase));
    const vein=i%3===0?.77:1;
    const k=b.p.length/3;
    for(let j=0;j<n;j++) {
      const a=j*turn/n+phase+.086*sin(4*f+phase);
      const r=radius*ribs[j]*rnd(.89,1.13);
      const x=p[0]+w*(lean*f+r*cos(a)), z=p[2]+d*(shift*f+r*sin(a));
      const y=i===0?min(p[1],ctx.heightAt(x,z))-.58:
        p[1]+h*f+min(.8,h*.11)*(heights[j]+.36*sin(2*a+f*3.9)+rnd(-.12,.12));
      const ink=tint(base,top,.16+.57*f+.17*cos(f*19+phase+a*.05));
      b.point([x,y,z],scale(ink,vein*rnd(.72,1.22)));
    }
    if(i)b.lathe(rows[i-1],k,n);
    rows.push(k);
  }
  const center=b.point(apex,top),last=rows[count];
  for(let j=0;j<n;j++)b.i.push(center,last+(j+1)%n,last+j);
  const step=deep?3:count/2;
  for(let i=0;i<count;i+=step) {
    enclose(b,3*rows[i],i+step===count?b.p.length:3*(rows[i+step]+n),ctx.box);
  }
  return apex;
}

// A colony of overlapping, wavy foliose corals. Each tier starts on the
// growing spine of the previous tier and rolls back to a pale growing rim.
function lettuce(b,p,size,rnd,box,side=false) {
  const ink=col(choose(rnd,[0xd18a55,0xd58060,0xe7bf71,0xe3a366,0xc45d57,0x9e6275,0x5dbea2]));
  const margin=tint(ink,col(0xffedcb),.7);
  const n=side?12:18, a=rnd(0,turn), lean=rnd(-.24,.26);
  const tiers=side?1+floor(rnd(0,2)):1+floor(rnd(0,3)),start=b.p.length;
  for(let k=0;k<tiers;k++) {
    const phase=a+k*.96, r=size*(1-k*.147);
    const q=move(p,cos(phase)*.18*k*size,.2*k*size,sin(phase)*.18*k*size);
    let prev;
    for(const [rad,h,shade] of [[.16,-.25,scale(ink,.4)],[.84,.08,scale(ink,.72)],
      [1,.187,margin],[.94,.205,ink],[.67,.13,scale(ink,1.11)],[.03,.08,scale(ink,.78)]]) {
      const row=b.p.length/3;
      for(let j=0;j<n;j++) {
        const t=turn*j/n+phase;
        const d=r*rad*(1+.13*cos(4*t+phase)+.09*cos(7*t)+.065*sin(2*t-phase));
        const y=h*r+d*(.037*sin(5*t+phase)+.034*cos(9*t)+lean*sin(t));
        b.point(move(q,d*cos(t),y,.87*d*sin(t)),shade,1,0,.009);
      }
      if(prev!==undefined)b.lathe(prev,row,n);
      prev=row;
    }
    for(let j=1;j<n-1;j++)b.i.push(prev,prev+j+1,prev+j);
  }
  if(size>1.03)enclose(b,start,b.p.length,box);
}

// Branching interleaved fans. Small luminous pinnae distinguish the deep
// whips from the warm orange and pink gorgonians of the reef passes.
// Tapered three-sided tips keep these tiny branchlets solid from all
// directions, not just when the camera faces the spread of the fan.
function pinna(b,q,t,w,ink,tip,deep) {
  const v=b.p.length/3;
  for(let k=0;k<3;k++) {
    const a=k*turn/3;
    b.point(move(q,w*cos(a),0,w*sin(a)),ink,1,0,deep?.049:.005);
  }
  const head=b.point(t,tip,1,0,deep?1.09:.009);
  for(let k=0;k<3;k++)b.i.push(v+k,head,v+(k+1)%3);
}
function fan(b,p,h,yaw,rnd,deep) {
  const stem=col(deep?0x385988:choose(rnd,[0xca462f,0xd46248,0xcd5c78,0xc87936]));
  const tip=col(deep?choose(rnd,[0x52ece0,0x53b6ff,0x8ed7ed]):0xffd599);
  const origin=move(p,0,-.11*h,0);
  const v=(x,y,z)=>move(origin,h*(x*cos(yaw)+z*sin(yaw)),y*h,h*(x*sin(yaw)-z*cos(yaw)));
  const fork=v(0,.31,0);
  b.tube(origin,fork,.051*h,.033*h,scale(stem,.48),stem,6,1);
  for(let i=-3;i<=3;i++) {
    const f=i/3, bend=rnd(-.085,.09), high=1.18-.35*f*f+rnd(-.082,.08);
    const elbow=v(.47*f,.56-.12*f*f,bend*.63);
    const end=v(.68*f,high,bend);
    const light=tint(stem,tip,.4);
    b.tube(fork,elbow,h*.027,h*.018,stem,stem,5,1,.008);
    b.tube(elbow,end,h*.019,h*.006,stem,light,5,1,deep?.12:.009);
    for(let k=0;k<5;k++) {
      const q=tint(elbow,end,.16+.18*k),sign=k%2?-1:1;
      const shift=rnd(.066,.121)*h*sign;
      const t=move(q,shift*cos(yaw),h*rnd(.087,.194),shift*sin(yaw));
      pinna(b,q,t,.017*h,light,tip,deep);
    }
  }
}

function atoll(ctx) {
  const {heightAt,install,box}=ctx,ground=frame(RING_SITES.atoll,heightAt);
  const rim=new Batch('Outer Atoll / broken carbonate rim');
  const crowns=new Batch('Outer Atoll / rose montipora');
  const fans=new Batch('Outer Atoll / sea fans and coral heads');
  const rnd=generator(63625), coral=generator(36191);
  // Two cuts through the ring lead out onto the surrounding shelf. The
  // shallower, lower knolls sit inside the lagoon; no enclosing wall.
  const outcrops=[
    [-2,-7.9,2.33,2.6],[-.35,8.3,2.65,3.4],[5.6,-9.9,2.8,5.1],
    [7.2,6.2,2.7,1.5],[8.8,-3.2,2.53,2.07],[-5.6,6.4,1.64,1.12],
    [-4.2,-5.9,1.11,1.16],[13.6,2.4,2.72,4.23],[2,14,3.27,6.24]
  ];
  for(let j=0;j<24;j++) {
    const a=j*turn/24+.11, r=rnd(16.1,24.3);
    if(abs(sin(a))<.28||j===17)continue;
    outcrops.push([r*cos(a),r*sin(a),rnd(2.4,4.59),rnd(4.5,14.7)]);
  }
  for(const [s,u,w,h] of outcrops) {
    const p=ground(s,u), size=w*rnd(.53,.86);
    const top=massif(rim,p,w,w*.88,min(h,-p[1]-4.1),rnd,ctx,false);
    lettuce(crowns,top,size,rnd,box);
    const side=move(top,0,.11*size,0);
    fan(fans,side,size*rnd(.58,1.11),1.57+rnd(-.79,.79),rnd,false);

    // Side colonies grow towards the lagoon on the sun-facing strata;
    // they break up the vertical rock profile without narrowing the pass.
    if(h>4.6) {
      const layers=h>9?3:2;
      for(let k=0;k<layers;k++) {
        const f=.23+.51*k/layers;
        const a=Math.atan2(-u,-s)+coral(-.69,.69);
        const point=tint(p,top,f);
        const bud=move(point,.72*w*cos(a),0,.61*w*sin(a));
        const rad=w*coral(.28,.54);
        if(hypot(bud[0]-500,bud[2]+30)<6+rad)continue;
        lettuce(crowns,bud,rad,coral,box,true);
        if(k===0)fan(fans,bud,.92*rad,1.5+coral(-.84,.84),coral,false);
      }
    }
    // Small irregular coral heads on the talus beside each buttress.
    for(let k=0;k<5;k++) {
      const a=rnd(0,turn),r=rnd(.81,1.52)*w;
      const along=s+cos(a)*r, across=u+sin(a)*r;
      if(hypot(along,across)<5 || along<0&&abs(across)<3.3)continue;
      const q=ground(along,across,-.1);
      const l=rnd(.32,1.12);
      const color=col(choose(rnd,[0xd0b976,0xab8159,0x6ea588,0xb6724b,0x7c9965]));
      nodule(fans,q,l,.74*l,l*.86,color,rnd,8,true,.006);
      if(k===0)fan(fans,move(q,0,.52*l,0),1.48*l,rnd(0,turn),rnd,false);
    }
  }
  for(let i=0;i<96;i++) {
    const a=rnd(0,turn),r=rnd(4.6,18.5);
    pebble(rim,ground(r*cos(a),r*sin(a),-.07),rnd(.16,.72),rnd,box);
  }
  install(rim); install(crowns,.9); install(fans,.65);
}

// SANDWAVE FLATS. Cross-bedded shell drifts follow the lee side of the
// east-west sand waves. The larger fossil whorls are open at the last turn;
// a dark inner lip returns into the shell instead of a flat painted end.
function whorl(b,p,size,angle,incline,rnd,box) {
  const start=b.p.length;
  const pale=col(0xf3ddb5), amber=col(choose(rnd,[0xa66045,0x9d6349,0xb98660,0xab7e67]));
  const c=cos(angle),s=sin(angle),cl=cos(incline),sl=sin(incline);
  const v=(x,y,z)=>move(p,size*(c*x+s*(y*cl-z*sl)),size*(y*sl+z*cl),size*(s*x-c*(y*cl-z*sl)));
  const n=size>.64?10:6, rows=size>.64?96:36;
  const span=2.22*turn;
  let previous;
  for(let k=0;k<=rows+3;k++) {
    const phase=min(k,rows)*span/rows;
    const t=phase-span+.56;
    const d=.65*Math.exp((phase-span)*.18);
    const rib=cos(18*t), band=cos(12*t);
    const hue=tint(amber,pale,.58+.31*band+.11*rib);
    const end=k-rows;
    const a=t-max(0,end-1)*.162;
    const r=d*(.554+.033*rib)*(end>0?[1,1.04,.82,.59][end]:1);
    const row=b.p.length/3;
    for(let j=0;j<n;j++) {
      const phi=turn*j/n, reach=d+r*cos(phi);
      const tone=end<0?hue:end<=1?pale:scale(amber,end===2?.49:.073);
      b.point(v(reach*cos(a),reach*sin(a),r*.86*sin(phi)),
        scale(tone,1.19+.29*cos(phi)+.1*cos(phi*3)),1,0,.009);
    }
    if(k)b.lathe(previous,row,n);
    previous=row;
  }
  for(let k=1;k<n-1;k++)b.i.push(previous,previous+k,previous+k+1);
  if(size>.99)enclose(b,start,b.p.length,box);
}

function scallop(b,p,size,angle,rnd) {
  const ink=col(choose(rnd,[0xd99470,0xb8725d,0xd9bd86,0xeee2c6,0x9b706e,0xbc8878]));
  const ridge=tint(ink,col(0xf9ead4),.63);
  const c=cos(angle),s=sin(angle);
  const tilt=rnd(-.12,.52);
  const ribs=8, n=ribs*2;
  for(let k=0;k<=3;k++) {
    const f=[.04,.59,.97,1][k];
    for(let j=0;j<=n;j++) {
      const theta=(j/n-.5)*2.18;
      const fluted=j%2===0;
      const r=f*(.96+.05*cos(2*theta)+(fluted?.031:0));
      const x=size*r*sin(theta),z=size*r*cos(theta);
      const h=size*(.27*sin(f*PI)+r*tilt+.065*(fluted?1:0)*sqrt(f));
      const tint0=fluted||k===2?ridge:ink;
      const i=b.point(move(p,x*c+z*s,h,x*s-z*c),scale(tint0,k===3?.61:.89+.27*f),1,0,.009);
      if(j&&k)b.quad(i-n-2,i-n-1,i,i-1);
    }
  }
}

function dunes({heightAt,install,box}) {
  const ground=frame(RING_SITES.dunes,heightAt), rnd=generator(64215);
  const spirals=new Batch('Sandwave Flats / buried ammonites');
  const shells=new Batch('Sandwave Flats / ridged valves');
  const grit=new Batch('Sandwave Flats / shell hash');
  const drifts=[[-3.65,-5.11,1.12],[-1.2,6.8,1.47],[5.9,-7.4,1.45],[10,2.7,2.17],
    [14.1,-10,1.71],[-11.8,-9,1.26],[-15,7,1.39],[17,16,1.66],[3.8,13,2.26]];
  for(let i=0;i<drifts.length;i++) {
    const [s,u,r]=drifts[i];
    const a=rnd(-.74,.74)+(i%2?0:PI);
    whorl(spirals,ground(s,u,.17*r),r,a,rnd(.8,1.48),rnd,box);
    for(let j=0;j<6;j++) {
      const angle=rnd(0,turn), reach=r*rnd(.77,1.32);
      const p=ground(s+reach*cos(angle),u+reach*sin(angle),-.033);
      if(j===0)whorl(spirals,p,r*.29,a-.77,.34,rnd,box);
      else pebble(grit,p,r*rnd(.16,.49),rnd,box);
    }
  }
  // The lee deposits curl around each ripple, rather than mirroring an
  // arbitrary grid. Shell hinges penetrate the sampled bed by a few cm.
  for(let row=-1;row<=1;row++) {
    for(let k=0;k<19;k++) {
      const u=rnd(-21,21);
      const s=(row*turn-1.18+u*.11+.35*sin(u*.085))/.36;
      for(let j=0;j<5;j++) {
        const t=s+rnd(-1.89,1.89), v=u+rnd(-1.26,1.26);
        const r=rnd(.21,.72);
        if(j<3)scallop(shells,ground(t,v,-.031),r,rnd(0,turn),rnd);
        else pebble(grit,ground(t,v,-.035),r*.32,rnd,box);
      }
    }
  }
  install(spirals); install(shells,.51); install(grit,.46);
}

// MIDNIGHT RIDGE. Thin basalts at the fault alternate with smaller vents
// at their feet. Each pale mineral throat remains visibly open at the top.
function vent(b,p,r,h,rnd,box) {
  const start=b.p.length, n=11;
  const dark=col(0x1b2731), ochre=col(0x987056), salt=col(0xe8dec3);
  const top=move(p,r*rnd(-.42,.42),h,r*rnd(-.36,.36));
  let previous;
  for(const [f,w,ink] of [[0,1.15,dark],[.33,.82,ochre],[.67,.66,dark],[.87,.62,ochre],
    [.98,.51,salt],[1,.37,salt],[.94,.27,ochre],[.72,.19,scale(dark,.21)]]) {
    const p0=tint(p,top,f);
    const row=b.p.length/3;
    for(let k=0;k<n;k++) {
      const a=turn*k/n;
      const d=w*r*(1+.14*cos(3*a+f)+.078*sin(5*a)+rnd(-.069,.069));
      const q=move(p0,d*cos(a),w*r*(.12*cos(a*4)+rnd(-.06,.06)),d*sin(a));
      b.point(q,scale(ink,rnd(.58,1.23)),ink===salt?1:0);
    }
    if(previous!==undefined)b.lathe(previous,row,n);
    previous=row;
  }
  for(let k=1;k<n-1;k++)b.i.push(previous,previous+k+1,previous+k);
  enclose(b,start,b.p.length,box);
  return top;
}

function ridge(ctx) {
  const {heightAt,install,box}=ctx,ground=frame(RING_SITES.ridge,heightAt);
  const rnd=generator(41139);
  const fault=new Batch('Midnight Ridge / fault blocks');
  const gardens=new Batch('Midnight Ridge / blue gorgonians');
  const field=new Batch('Midnight Ridge / pale sulphide mouths');
  const vents=[];
  for(const side of [-1,1]) {
    for(let i=0;i<14;i++) {
      const s=-18+3.53*i, u=side*(12.3+2.33*sin(s*.38)+rnd(-1.4,2.9));
      const p=ground(s,u), w=rnd(1.8,4.1);
      const h=rnd(9.23,23.5);
      const top=massif(fault,p,w,w*.83,h,rnd,ctx,true);
      if(i%2)fan(gardens,top,rnd(1.17,2.33),rnd(-.63,.63),rnd,true);
      const tread=ground(s,.69*u);
      if(hypot(tread[0],tread[2]+547)<7.9)continue;
      const ledge=massif(fault,tread,w*.76,w*.68,h*rnd(.12,.48),rnd,ctx,true);
      fan(gardens,ledge,rnd(.95,2.84),rnd(-.72,.47),rnd,true);
    }
    for(let k=0;k<28;k++) {
      const s=rnd(-12,22),u=side*rnd(5.72,11);
      const p=ground(s,u,-.08),r=rnd(.39,1.21);
      pebble(fault,p,r,rnd,box,true);
      if(k%2===0)fan(gardens,move(p,0,.22*r,0),r*1.59,rnd(-.7,.86),rnd,true);
    }
  }
  for(const [s,u,r,h] of [[-1.2,-6.3,1.28,4.15],[1.3,6.77,1.07,3.12],
    [7.76,-1.44,.85,2.48],[12.13,4.12,1.53,4.65],[18.2,-3.98,1.32,5.69],
    [-12.82,5.11,.94,2.84],[-15.85,-5.1,1.12,3.78],[24,.94,1.53,3.83]]) {
    const p=ground(s,u,-.45);
    const q=vent(field,p,r,h,rnd,box);
    vents.push({p:q,r,lift:h*1.86,phase:rnd(0,turn),flow:{}});
    for(let j=0;j<4;j++) {
      const a=turn*j/4,base=ground(s+r*cos(a),u+r*sin(a),-.24);
      const tip=vent(field,base,r*.46,h*rnd(.32,.69),rnd,box);
      if(j%2===1)fan(gardens,move(tip,0,-.31*r,0),r*.82,a+.41,rnd,true);
    }
  }
  install(fault); install(gardens,.71); install(field);
  return plumes(vents,install,rnd);
}

// Rising mineral flakes are actual 3D triangles, including in the software
// renderer and photo mode. Roots stay put and older particles drift away.
function plumes(vents,install,rnd) {
  const b=new Batch('Midnight Ridge / mineral floc');
  const count=98, seeds=[];
  for(const {p,r,lift} of vents)for(let i=0;i<count;i++) {
    const age=i/count, phase=rnd(0,turn), size=rnd(.015,.072)*r;
    seeds.push({age,phase,size,rate:rnd(.095,.18),spread:rnd(.17,1)});
    const q=move(p,age*r*cos(phase),age*lift,age*r*sin(phase));
    const c=scale(col(0xcededb),rnd(.28,.91));
    const first=b.point(move(q,-size,0,0),c,1);
    b.point(move(q,size,0,0),c,1);
    b.point(move(q,0,size*1.33,0),c,1);
    b.point(move(q,0,-size,.86*size),c,1);
    b.i.push(first,first+1,first+2,first+1,first,first+3,first+3,first+2,first+1,
      first+2,first+3,first);
  }
  const patch=install(b,.64,true),{mesh,p}=patch;
  mesh.setVerticesData('position',p,true,3);
  return function rise(t) {
    if(!mesh.isVisible)return;
    let j=0,k=0;
    for(const source of vents) {
      const {p:[x,y,z],r,lift,flow}=source;
      currentAt(x,y+lift*.5,z,t,flow);
      for(let i=0;i<count;i++) {
        const seed=seeds[j++];
        const a=(seed.age+t*seed.rate)%1, angle=seed.phase+3*a;
        const spread=r*seed.spread*(.18+1.04*a),d=seed.size*(1-a*a);
        const wave=source.phase+a*7-t*.71;
        const px=x+cos(angle)*spread+flow.currentX*a*a*8+.3*r*sin(wave)*a;
        const py=y+lift*a;
        const pz=z+sin(angle)*spread+flow.currentZ*a*a*8+.28*r*cos(wave)*a;
        p[k++]=px-d; p[k++]=py; p[k++]=pz;
        p[k++]=px+d; p[k++]=py; p[k++]=pz;
        p[k++]=px; p[k++]=py+d*1.33; p[k++]=pz;
        p[k++]=px; p[k++]=py-d; p[k++]=pz+.86*d;
      }
    }
    mesh.updateVerticesData('position',p);
  };
}


// A broad penumbra is baked into the same floor vertices as the old
// landmarks. Receiver coordinates, including duplicates along tile edges,
// are independent of mesh order. Only new stations' own beds are shaded.
function contactShade(meshes,obstacles,meadow) {
  const stations=Object.values(RING_SITES).map(({focus:[x,,z]})=>{
    const forms=[];
    for(const {min:lo,max:hi} of obstacles) {
      const cx=(lo.x+hi.x)*.5, cz=(lo.z+hi.z)*.5;
      if(hypot(cx-x,cz-z)>33)continue;
      const w=(hi.x-lo.x)*.59+.87, d=(hi.z-lo.z)*.59+.87;
      forms.push({cx,cz,w,d,y:hi.y});
    }
    return {x,z,forms};
  });
  for(const mesh of meshes) {
    if(!mesh.name.startsWith('Pelagic shelf / '))continue;
    const {minimumWorld:lo,maximumWorld:hi}=mesh.getBoundingInfo().boundingBox;
    for(const {x,z,forms} of stations) {
      if(hi.x<x-36||lo.x>x+36||hi.z<z-36||lo.z>z+36)continue;
      const p=mesh.getVerticesData('position'), c=mesh.getVerticesData('color').slice();
      for(let i=0,k=3;i<p.length;i+=3,k+=4) {
        const u=p[i], h=p[i+1], v=p[i+2], distance=hypot(u-x,v-z);
        if(distance>36)continue;
        let shade=0;
        for(const {cx,cz,w,d,y} of forms) {
          const dx=u-cx,dz=v-cz, gap=y-h;
          if(gap<=0)continue;
          const t=max(0,min(gap,dx*1.61+dz*.88));
          const du=(dx-.477*t)/w,dv=(dz-.261*t)/d;
          const q=max(0,1-.69*(du*du+dv*dv));
          shade=max(shade,q*q*(.76-.015*min(20,t)));
        }
        if(x<0)for(const [mx,,mz] of meadow) {
          const r=(u-mx)**2+(v-mz)**2;
          if(r<11)shade=max(shade,.55*(1-r/11));
        }
        c[k]*=1-shade*min(1,(36-distance)*.25);
      }
      mesh.setVerticesData('color',c,false,4);
    }
  }
}

export function buildRoundLandmarks(B,scene,environment) {
  const {list:obstacles,box}=makeObstacles(B);
  const group=new B.TransformNode('Outer waters / living stations',scene);
  const shelf=environment.meshes?.[0]||scene.meshes.find(m=>m.metadata?.natural);
  const parts=[];
  function install(batch,range=1,tidal=false) {
    const patch=batch.mesh(B,scene,shelf.material,shelf.metadata.natural);
    const {mesh,c}=patch;
    mesh.setVerticesData('color',c,false,4);
    mesh.metadata.tidal=tidal;
    mesh.parent=group;
    mesh.computeWorldMatrix(true);
    mesh.freezeWorldMatrix();
    const bounds=mesh.getBoundingInfo().boundingBox;
    parts.push({mesh,range,lo:bounds.minimumWorld,hi:bounds.maximumWorld});
    return patch;
  }
  const ctx={heightAt:environment.heightAt,box,install,meadow:[]};
  seagrass(ctx);
  atoll(ctx);
  dunes(ctx);
  const rise=ridge(ctx);
  contactShade(environment.meshes || [],obstacles,ctx.meadow);
  let lite=false;
  function setQuality(mode) {
    lite=mode==='lite'||mode==='low';
  }
  function update(t,dt,camera) {
    if(camera?.position) {
      const p=camera.position;
      const radius=min(106,max(55,2.14/(scene.fogMode?scene.fogDensity:.025)));
      for(const {mesh,lo,hi,range} of parts) {
        const dx=max(lo.x-p.x,p.x-hi.x,0),dy=max(lo.y-p.y,p.y-hi.y,0),dz=max(lo.z-p.z,p.z-hi.z,0);
        const reach=radius*range*(lite?(range<1?.74:.9):1)+2;
        mesh.isVisible=dx*dx+dy*dy+dz*dz<reach*reach;
      }
    }
    rise(t);
  }
  return {meshes:parts.map(p=>p.mesh),obstacles,update,setQuality,
    dispose(){group.dispose(false,false);}};
}
