// A flooded, positively buoyant listening station, held off the bottom by
// four tension legs. The third shoal in Amber Current is the only fork.
// No destination, invisible pickup, cutscene, custom shader or fast travel.
import {Batch, col, generator, makeObstacles, scale} from './terrain.js';
import {buildTrailSwimmers} from './trail-swimmers.js';

const {PI,sin,cos,hypot,abs,min,max}=Math, TAU=2*PI;
const X=281,Y=-51,Z=-255;
const at=(x,y,z)=>[X+x,Y+y,Z+z];
const fork='Blue lanternfish are breaking east · 090° · 51 m deep';
export const STATION_RECORD=Object.freeze({
  id:'station-07',
  title:'Station 07 · Last transmission',
  text:'The hydrophone went quiet. Then every squid turned back at once.\n\nAt the Northeast Echo, sink to 68 m. Face 045° and look up between the two rock spires. Wait for the pale ridge to turn.\n\nI’d logged each tooth as a separate rock.'
});

// A reading requires being in the flooded room, on the screen side of
// the terminal. Proximity through the roof or rear wall never counts.
function probe(p) {
  const x=p.x-X, y=abs(p.y-Y), z=abs(p.z-Z);
  const inside=x>.16 && x<9.84 && y<2.5 && z<4.18;
  const canRead=inside && x>=4.1 && x<8 && y<1.9 && z<2.5;
  let hint='';
  if (inside) hint=canRead?'Station 07 · Recover the last transmission':'Station 07 · Swim toward the green scope';
  else if (hypot(x+45,y,z)<10) hint=fork;
  else if (x>-40 && x<-14 && z<9 && y<8) hint='Two faint flashes · follow the lanternfish east at 51 m';
  else if (x>=-14 && x<1 && z<8 && y<7) hint='Swim through the lit hatch · 51 m deep';
  else if (hypot(x-5,y,z)<14) hint='An open hatch on the west face · 51 m deep';
  return {inside,canRead,hint};
}

const ink=col(0x13282e),steel=col(0x495960),rib=col(0x849597),chalk=col(0xd6d4af),
  rust=col(0xac5432),paint=col(0xc88b39),teal=col(0x398e88),lamp=col(0x68eee4),
  brass=col(0xe19e50),mint=col(0x56c994),graph=col(0x15443d);
const sides=[-1,1];

// All surfaces share the actual shelf's triplanar oxide, sediment and
// polyp maps. The same positions, UV-free material tags and light values
// go through the software z-buffer, including the scope and the beacon.
function fabricate(B,scene,environment) {
  const shell=new Batch('Station 07 / pressure hull');
  const kit=new Batch('Station 07 / signal room');
  const wear=new Batch('Station 07 / encrustation');
  const flash=new Batch('Station 07 / relay');
  const sweep=new Batch('Station 07 / sonar trace');
  const {list:obstacles,box}=makeObstacles(B);
  const rnd=generator(710140), floor=(x,z)=>environment.heightAt(X+x,Z+z)-Y;
  const slab=(b,x,y,z,w,h,d,c,solid=false)=>{
    b.block(at(x,y,z),[w/2,0,0],[0,h/2,0],[0,0,d/2],c,2);
    if(solid)box(at(x,y,z),w/2,h/2,d/2);
  };
  const plate=(...a)=>slab(shell,...a,true);
  const tube=(b,a,d,r,c,e=0,n=7)=>b.tube(at(...a),at(...d),r,r,c,c,n,2,e);
  const line=(b,ps,r,c,e=0,n=6)=>{
    for(let i=1;i<ps.length;i++)tube(b,ps[i-1],ps[i],r,c,e,n);
  };
  const rim=(b,x,y,z,r,w,c,e=0,n=20)=>{
    let old;
    for(let i=0;i<=n;i++){
      const a=TAU*i/n,q=[x,y+sin(a)*r,z+cos(a)*r];
      if(i)tube(b,old,q,w,c,e,5);
      old=q;
    }
  };
  const disc=(b,x,y,z,r,c,e=0,n=20)=>b.cap(at(x,y,z),[-1,0,0],r,c,n,2,e);
  // A physical paint stencil, resolved even on software and in a photo.
  function number(b,x,y,z,s,c){
    const marks=['1110111','1010001','1010010','1010010','1110010'];
    for(let j=0;j<5;j++)for(let i=0;i<7;i++)if(marks[j][i]==='1')
      slab(b,x,y+(2-j)*s,z+(i-3)*s,.012,s*.998,s*.998,c);
  }

  // The floor and roof span the entire cabin. Four actual pieces form
  // the open west bulkhead; no collision volume spans the opening.
  for(const s of sides){
    plate(5,s*2.67,0,10,.34,9,steel);
    plate(.15,0,s*3.45,.3,5,2.1,chalk);
    plate(.15,s*2.32,0,.3,.36,4.8,chalk);
    plate(5,0,s*4.34,9.94,5,.32,steel);
    slab(shell,5,s*2.81,0,10.2,.16,9.28,scale(steel,.68));
    for(let j=0;j<5;j++){
      const x=1+2*j;
      slab(shell,x,.45,s*4.52,1.96,2.68,.095,j===1||j===4?paint:chalk);
      slab(shell,x,-1.67,s*4.52,1.96,1.47,.095,rust);
      slab(kit,x,-.02,s*4.15,1.96,4.93,.08,j%2?steel:scale(rib,.63));
      slab(kit,x,-2.48,s*1.95,1.94,.08,3.79,scale(rib,rnd(.58,.91)));
    }
    // Floating tanks, welded end caps and six reinforcing straps.
    tube(shell,[.44,3.37,s*3.02],[9.55,3.37,s*3.02],.69,rib,0,16);
    for(const x of [.06,9.94]){
      const start=x<5?.44:9.55;
      shell.tube(at(start,3.37,s*3.02),at(x,3.37,s*3.02),.69,.4,rib,paint,16,2);
      shell.cap(at(x,3.37,s*3.02),[x<5?-1:1,0,0],.405,paint,16,2);
    }
    box(at(5,3.38,s*3.02),4.93,.69,.69);
    for(let j=0;j<=5;j++){
      const x=.55+j*1.78;
      tube(shell,[x-.07,3.37,s*3.02],[x+.07,3.37,s*3.02],.735,steel,0,12);
      slab(shell,x,0,s*4.59,.1,5.39,.22,steel);
    }
    for(const x of [.51,9.49]){
      const z=s*3.91,h=floor(x,z);
      tube(shell,[x,h,z],[x,-2.75,z],.115,steel);
      box(at(x,(h-2.75)/2,z),.13,(-2.75-h)/2,.13);
      plate(x,h+.21,z,2.4,1.46,2.4,col(0x717372));
      for(const k of [h+1,-3.35]){
        tube(shell,[x,k-.42,z],[x,k+.42,z],.31,paint);
        box(at(x,k,z),.31,.42,.31);
      }
    }
  }
  plate(9.85,0,0,.3,5,8.36,rib);
  plate(-1.63,-2.33,0,3.38,.22,5.1,rib);
  for(let i=0;i<14;i++)slab(kit,-.14-i*.235,-2.202,0,.084,.045,4.97,steel);

  // Blunt chamfered naval hatch with a compressible seal, split light
  // guides, handholds, wheel and black/yellow anti-slip threshold.
  function opening(x,s,r,c,e=0){
    const ps=[[1.63,-2.29],[2.1,-1.82],[2.1,1.82],[1.63,2.29],
      [-1.63,2.29],[-2.1,1.82],[-2.1,-1.82],[-1.63,-2.29],[1.63,-2.29]];
    line(shell,ps.map(([y,z])=>[x,y*s,z*s]),r,c,e,8);
  }
  opening(-.04,1.065,.21,steel);
  opening(-.235,1.06,.119,paint);
  opening(-.21,.982,.075,ink);
  opening(.31,1.04,.14,rib);
  for(const s of sides){
    box(at(.03,0,2.47*s),.36,2.25,.25);
    box(at(.03,2.29*s,0),.36,.25,2.25);
    for(const sign of sides){
      tube(shell,[-.292,1.1*sign,s*2.275],[-.292,1.56*sign,s*2.275],.062,lamp,.59);
      tube(shell,[-.292,2.087*sign,s*.89],[-.292,2.087*sign,s*1.69],.056,brass,.74);
    }
    line(shell,[[0,.89,s*2.9],[-.37,.75,s*2.9],[-.37,-.75,s*2.9],[0,-.89,s*2.9]],.055,brass);
    for(let j=0;j<3;j++){
      const x=-.42-j*1.33;
      tube(shell,[x,-2.28,s*2.38],[x,-1.34,s*2.38],.047,rib);
      box(at(x,-1.81,s*2.38),.065,.49,.065);
    }
    tube(shell,[-3.09,-1.34,s*2.38],[-.03,-1.34,s*2.38],.058,paint);
    box(at(-1.56,-1.34,s*2.38),1.53,.058,.058);
    slab(shell,-.02,-1.7,s*3.48,.05,.65,1.99,rust);
    for(let j=0;j<4;j++){
      const z=s*(2.77+.46*j);
      shell.face(at(-.049,-2,z-.15),at(-.049,-1.4,z+.04),at(-.049,-1.4,z+.22),at(-.049,-2,z+.03),ink,2);
    }
  }
  slab(shell,-.035,.47,3.62,.08,1.47,1.59,steel);
  number(shell,-.084,.47,3.62,.178,chalk);
  disc(shell,-.056,.39,-3.62,.76,steel);
  rim(shell,-.155,.39,-3.62,.583,.079,rust);
  for(let j=0;j<6;j++){
    const a=TAU*j/6;
    tube(shell,[-.152,.39,-3.62],[-.152,.39+sin(a)*.58,-3.62+cos(a)*.58],.039,paint);
  }
  disc(shell,-.203,.39,-3.62,.134,brass);

  // The roof's hydrophone array leans to one side. Its relay still emits
  // pairs of weak flashes; the same pattern repeats on the detached float.
  const locator=(x,y,z,r)=>{
    tube(shell,[x,y-r,z],[x,y+r,z],r*.84,teal);
    tube(flash,[x,y-r,z],[x,y+r,z],r,lamp,1.12,10);
    for(const s of sides){
      tube(shell,[x,y+s*.94*r,z],[x,y+s*1.27*r,z],1.14*r,ink);
      shell.cap(at(x,y+s*1.27*r,z),[0,s,0],1.14*r,steel,9,2);
    }
  };
  plate(.55,3.12,0,.94,.68,1.29,paint);
  tube(shell,[.55,3.44,0],[.55,4.83,0],.135,rib);
  locator(.55,4.86,0,.29);
  box(at(.55,4.33,0),.29,.91,.29);
  for(let i=0;i<4;i++){
    const z=-1.9+.27*i;
    tube(kit,[7.5,2.81,z],[7.5,4.9-.31*i,z+.54],.054,rib);
  }
  box(at(7.5,3.94,-1.28),.075,1.05,.69);
  const floatX=-17.2,floatZ=3.64,base=floor(floatX,floatZ);
  tube(shell,[floatX,base,floatZ],[floatX,-.86,floatZ],.043,steel);
  box(at(floatX,(base-.86)*.5,floatZ),.05,(-.86-base)*.5,.05);
  tube(shell,[floatX,-1.21,floatZ],[floatX,-.49,floatZ],.31,paint);
  locator(floatX,-.29,floatZ,.183);
  box(at(floatX,-.63,floatZ),.32,.62,.32);

  // Two bent pressure frames and runs of seawater return pipe. Their
  // interior edges stay outside the main route through the central aisle.
  for(const s of sides){
    for(const x of [.95,3.08,5.57,8.84]){
      line(kit,[[x,-2.44,4*s],[x,1.53,4*s],[x,2.29,3.22*s],[x,2.29,0]],.138,ink,0,8);
      for(let j=0;j<5;j++)disc(wear,x-.105,-1.95+j*.8,3.955*s,.064,brass,0,6);
    }
    for(let j=0;j<3;j++){
      const z=(2.02+j*.34)*s;
      tube(kit,[.37,2.02,z],[9.65,2.02,z],.14,[rust,rib,teal][j]);
      for(const x of [2,5,8])tube(wear,[x-.055,2.02,z],[x+.055,2.02,z],.161,brass);
    }
    for(const x of [1.65,4.68,7.35]){
      slab(kit,x,2.32,s*1.15,1.48,.22,.48,steel);
      tube(kit,[x-.61,2.18,s*1.15],[x+.61,2.18,s*1.15],.059,brass,x===4.68&&s===-1?0:.48);
      for(let j=-3;j<=3;j++)tube(wear,[x+j*.17,2.095,s*1.15-.15],[x+j*.17,2.095,s*1.15+.15],.014,ink);
    }
    for(let j=0;j<26;j++)slab(kit,.54+.254*j,-2.372,.66*s,.145,.04,.92,steel);
    for(let j=0;j<5;j++){
      const x=.51+j*1.67;
      tube(kit,[x,-2.371,s*1.34],[x+1.38,-2.371,s*1.34],.034,paint,j%2?.22:0);
    }
    const z=s*3.49;
    plate(6.46,-.93,z,4.98,2.92,1.05,steel);
    for(let i=0;i<4;i++){
      const x=4.63+i*1.18;
      slab(kit,x,-.95,s*2.93,1.1,2.67,.075,i===2?teal:rib);
      for(let j=0;j<6;j++)slab(kit,x,-.6+.101*j,s*2.87,.88,.041,.049,ink);
      slab(kit,x,-1.51,s*2.795,.49,.065,.17,paint);
    }
  }

  // Hydrophone console, tape transport and polar display. The swept
  // phosphor line is a real triangular mesh, never a HUD element.
  plate(8.94,-.42,0,1.66,4,5.34,steel);
  plate(7.39,-.36,0,1.48,.56,5.17,ink);
  slab(kit,7.42,-.076,0,1.49,.053,5.08,rib);
  slab(kit,8.04,.69,0,.18,1.72,1.98,paint);
  const scopeY=.745;
  disc(kit,7.93,scopeY,0,.823,ink,0,36);
  disc(kit,7.912,scopeY,0,.746,graph,.18,36);
  rim(kit,7.905,scopeY,0,.783,.061,steel,0,28);
  for(const r of [.201,.412,.62]){
    rim(kit,7.889,scopeY,0,r,.009,mint,.33,28);
  }
  for(let j=0;j<32;j++){
    const a=TAU*j/32,h=sin(a),k=cos(a);
    tube(kit,[7.874,scopeY+h*(j%8?.67:0),k*(j%8?.67:0)],
      [7.874,scopeY+h*.725,k*.725],j%8?.009:.013,mint,.31,5);
  }
  for(const [y,z,r] of [[.09,.24,.021],[-.31,-.22,.025],[.42,-.38,.037],[.39,-.32,.014]])
    disc(kit,7.836,scopeY+y,z,r,lamp,1.03,8);
  sweep.face(at(7.85,scopeY,0),at(7.85,scopeY+.694,-.013),
    at(7.85,scopeY+.694,.011),at(7.85,scopeY,.009),mint,1,.94);
  for(const s of sides){
    slab(kit,8.04,.7,1.88*s,.21,1.65,1.41,ink);
    for(let i=0;i<2;i++){
      const z=s*(1.53+i*.66);
      disc(kit,7.908,1.11,z,.271,rib);
      disc(kit,7.892,1.11,z,.229,chalk);
      if(s<0){
        for(let j=0;j<3;j++){
          const a=TAU*j/3+i;
          disc(kit,7.878,1.11+.14*sin(a),z+.14*cos(a),.07,ink,0,9);
        }
        disc(kit,7.87,1.11,z,.056,brass,0,8);
      }else{
        for(let j=0;j<7;j++){
          const a=j*PI/6;
          tube(wear,[7.871,1.11+.149*sin(a),z+.149*cos(a)],[7.871,1.11+.199*sin(a),z+.199*cos(a)],.008,ink);
        }
        tube(kit,[7.868,1.065,z],[7.868,1.235,z+(i?.064:-.085)],.016,rust);
      }
      for(let j=0;j<4;j++)slab(kit,7.915,.32+.111*j,z,.065,.048,.51,steel);
      tube(kit,[7.91,.11,z],[7.74,.11,z],.082,steel);
      disc(kit,7.734,.11,z,.08,i===0?rust:paint);
    }
    for(let j=0;j<9;j++){
      const z=s*(.41+j*.224);
      slab(kit,7.49,-.022,z,.58,.062,.136,ink);
      slab(kit,7.49+rnd(-.19,.19),.036,z,.093,.079,.135,j%3?chalk:rust);
      if(j>=3)tube(kit,[7.875,.68,z],[7.875,.76,z],.026,j%2?mint:brass,j%4?.36:0);
    }
    slab(kit,7.46,-1.55,s*1.72,1.38,1.8,.44,steel);
    box(at(7.46,-1.55,s*1.72),.69,.9,.22);
    for(const z of [1.04,1.14,2.65])line(kit,
      [[8.26,1.52,s*z],[8.41,1.95,s*z],[8.07,2.21,s*z],[6.95,2.29,s*z]],.038,ink);
  }

  // A missing inspection cover exposes a snagged loom. A copper guard
  // keeps the lens out of the projecting switches even during a boost.
  tube(kit,[6.71,.066,-2.49],[6.71,.066,2.49],.049,paint);
  for(const z of [-2.43,-.95,.95,2.43])tube(kit,[6.71,-.07,z],[6.71,.07,z],.036,steel);
  box(at(6.71,.066,0),.049,.049,2.49);
  box(at(7.92,.68,0),.151,.922,2.59);
  slab(kit,8.06,-1.49,0,.105,1.46,2.88,ink);
  for(let k=0;k<8;k++){
    const z=-1.23+.366*k;
    slab(kit,7.975,-1.23,z,.081,.8,.265,k%4?steel:teal);
    slab(kit,7.91,-1.46,z,.082,.12,.139,k%3?rust:paint);
    const nodes=[];
    for(let j=0;j<=12;j++){
      const u=j/12;
      nodes.push([7.86-.47*sin(PI*u),-1.55-(.38+.22*sin(4*k))*sin(PI*u),
        z+.28*u+.089*cos(7*u+2*k)]);
    }
    line(kit,nodes,.028,k%2?brass:teal);
  }
  // The buckled tray hangs to port, exposing discoloured steel beneath.
  kit.block(at(7.46,-1.48,-1.13),[.027,0,0],[0,.53,.167],[0,-.092,.293],rust,2);
  for(let j=0;j<5;j++)tube(kit,[7.418,-1.57+.108*j,-1.4],[7.418,-1.74+.108*j,-.92],.025,ink);
  for(const s of sides){
    for(let j=0;j<3;j++){
      const z=s*(.74+.665*j);
      slab(kit,6.638,-.367,z,.034,.34,.554,steel);
      for(let i=0;i<4;i++){
        const t=z-.18+i*.12;
        tube(kit,[6.595,-.45,t],[6.595,-.266,t],.026,(i+j)%3?rib:brass,(i+j)%3?0:.19);
      }
    }
  }

  // Hydroid fans and small colonies of limpets on exposed corners;
  // taper the branches toward their pale tips and sag the torn umbilical.
  for(const s of sides){
    for(let j=0;j<18;j++){
      const z=s*rnd(2.8,4.35),h=rnd(.12,.47),x=rnd(-.11,.42);
      for(let k=-2;k<=2;k++){
        const a=at(x,2.82,z),p=at(x-.087,2.82+.55*h,z+k*.053);
        wear.tube(a,p,.018,.013,teal,teal,5,1);
        wear.tube(p,at(x-.13,2.82+h*rnd(.68,1.22),z+k*.098),.014,.005,teal,chalk,5,1);
      }
    }
    for(let i=0;i<13;i++){
      const y0=rnd(-2.2,2.44),z0=s*rnd(3.06,4.36);
      for(let j=0;j<9;j++){
        const y=y0+rnd(-.17,.16),z=z0+rnd(-.17,.16),r=rnd(.017,.061);
        if(y>-.55 && y<1.36)continue;
        wear.tube(at(0,y,z),at(-r*1.5,y,z),r,r*.56,rib,chalk,6,1);
        disc(wear,-r*1.43,y,z,r*.43,ink,0,6);
      }
    }
    for(let i=0;i<7;i++){
      const ps=[],z=s*(3.03+i*.138);
      for(let j=0;j<=14;j++){
        const u=j/14;
        ps.push([.51+3.69*u,2.34-(.45+.145*i)*sin(PI*u),z+.105*sin(9*u+i)]);
      }
      line(kit,ps,.027,i===1?rust:ink);
    }
  }

  const source=environment.meshes[0], parts=[];
  function install(batch,range) {
    const {mesh,c,p}=batch.mesh(B,scene,source.material,source.metadata.natural);
    for(let i=0,j=3;i<p.length;i+=3,j+=4) {
      const x=p[i]-X,y=p[i+1]-Y,z=abs(p[i+2]-Z);
      if(x>.24 && x<9.82 && y<2.54 && y>-2.54 && z<4.22)
        c[j]=.77-.26*min(1,(x-.24)/3)-.12*min(1,z/4);
    }
    mesh.setVerticesData('color',c,false,4);
    mesh.computeWorldMatrix(true);
    mesh.freezeWorldMatrix();
    mesh.isVisible=false;
    const {minimumWorld:lo,maximumWorld:hi}=mesh.getBoundingInfo().boundingBox;
    parts.push({mesh,lo,hi,range});
    return {mesh,p};
  }
  install(shell,89);
  install(kit,39);
  install(wear,19);
  const relay=install(flash,89).mesh;
  const needle=install(sweep,14);
  needle.mesh.metadata.tidal=true;
  needle.mesh.setVerticesData('position',needle.p,true,3);
  // The sweep rotates through all four quadrants, including the volume
  // behind its starting radius. Keep the whole glass in its culling box.
  needle.mesh.setBoundingInfo(new B.BoundingInfo(
    B.Vector3.FromArray(at(7.84,scopeY-.72,-.72)),B.Vector3.FromArray(at(7.86,scopeY+.72,.72))));
  const baseLine=needle.p.slice();

  function update(t,camera,lite){
    const p=camera.position;
    for(const {mesh,lo,hi,range} of parts){
      const dx=max(0,lo.x-p.x,p.x-hi.x),dy=max(0,lo.y-p.y,p.y-hi.y),dz=max(0,lo.z-p.z,p.z-hi.z);
      const reach=lite?range*.73:range;
      mesh.isVisible=dx*dx+dy*dy+dz*dz<reach*reach;
    }
    const beat=t%4.65;
    relay.isVisible=relay.isVisible && (beat<.43 || (beat>.83 && beat<1.21));
    if(needle.mesh.isVisible) {
      const a=t*1.48,h=sin(a),k=cos(a);
      for(let i=0;i<baseLine.length;i+=3){
        const y=baseLine[i+1]-Y-scopeY,z=baseLine[i+2]-Z;
        needle.p[i+1]=Y+scopeY+y*k-z*h;
        needle.p[i+2]=Z+y*h+z*k;
      }
      needle.mesh.updateVerticesData('position',needle.p,false,false);
    }
  }
  return {obstacles,meshes:parts.map(p=>p.mesh),update};
}

export function buildSurveyStation(B,scene,environment) {
  const hull=fabricate(B,scene,environment);
  const branch=[[-36,.18,-.08],[-24,-.32,.74],[-11.6,.12,-.48]].map(([u,v,w],index)=>({
    route:'northeast',index,shoal:'lantern',offshoot:true,dx:1,dz:0,
    x:X+u,y:Y+v,z:Z+w,bed:environment.heightAt(X+u,Z+w)
  }));
  const swimmers=buildTrailSwimmers(B,scene,branch);
  let lite=false;
  return {
    meshes:hull.meshes,obstacles:hull.obstacles,swimmers,
    record:STATION_RECORD,trailHint:fork,probe,nearby:camera=>probe(camera.position).canRead,
    update(t,dt,camera){
      if(!camera?.position)return;
      hull.update(t,camera,lite);
      swimmers.update(t,dt,camera);
    },
    setQuality(mode){
      lite=mode==='lite'||mode==='low';
      swimmers.setQuality(lite?'lite':mode);
    },
    dispose(){
      swimmers.dispose();
      for(const mesh of hull.meshes)mesh.dispose(false,false);
    }
  };
}
