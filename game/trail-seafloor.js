/**
 * Twilight feeding ledges. The animals own no navigation or journal state.
 * Each root samples its triangle separately, even in a multi-animal colony.
 * The same animated meshes and UV islands feed both rendering paths.
 */
import {sculpture} from './expansion-wildlife.js';
import {inDiveBounds} from './dive-bounds.js';
import {trailMaterial} from './trail-swimmers.js';

const {sin,cos,PI,abs,max,min,hypot}=Math,TAU=2*PI;
const species=[
  {kind:'star',name:'Sapphire feather star',height:.46,radius:1.27},
  {kind:'worm',name:'Jade fan worms',height:.68,radius:1.24},
  {kind:'sponge',name:'Amber glass sponges',height:.56,radius:1.18}
];
const colour=[[100,158,242],[69,206,182],[237,183,99]];
const chart=(id,u,v)=>[.013+.974*u,.30*id+.012+.27*v];
const light=id=>[.58+.17*id,.97];
const lip=[.27,.914],shadow=[.72,.914];
function pigment(){
  // Blue ringed cirri, jade feather striations and a diagonal lattice of
  // amber spicules. Only a few small organs sample the emissive strip.
  const width=256,height=256,data=new Uint8ClampedArray(width*height*4);
  let seed=1623;
  for(let j=0,k=0;j<height;j++)for(let i=0;i<width;i++,k+=4){
    const u=i/width,v=j/height;
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const grain=(seed/4294967296-.5)*26;
    let rgb,gain=1;
    if(v>.934)rgb=colour[u<.665?0:u<.835?1:2];
    else if(v>.892)rgb=u<.5?[248,207,144]:[33,23,47];
    else if(v<.3){
      const band=cos(61*u+sin(6*v));
      rgb=[116+42*band,126+71*u,211+29*u];gain=.76+.18*band+.17*cos(v*59);
    }else if(v<.6){
      const line=cos(v*106+sin(28*u));
      rgb=[60+90*u,103+126*u,136+51*u];gain=.8+.14*line+.18*cos(35*u+v*8);
    }else{
      const a=cos(77*u+104*v),b=cos(77*u-104*v);
      gain=.53+.24*max(a,b)+.36*(max(a,b)>.78)+.11*cos(v*120);
      rgb=[178+72*u,130+85*u,92+70*u];
    }
    for(let l=0;l<3;l++)data[k+l]=rgb[l]*gain+grain;
    data[k+3]=255;
  }
  return {width,height,data};
}

function model(id,fine){
  const {egg,tube,point,sweep,finish}=sculpture();
  const roots=[],holdfasts=[];
  // Follow the actual facets under the colony with an irregular skirt of
  // encrusting tissue. A single rotated plane would cut across sharp ridges.
  function holdfast(g,r){
    const [x,z]=roots[g];
    sweep(3,fine?14:8,(u,v)=>{
      const a=TAU*v,d=r*(.48+.58*u)*(.97+.12*cos(5*a+g)+.06*sin(3*a));
      const y=.112*(1-u*u)-.029+.019*sin(4*a)*sin(PI*u);
      const i=point([x+d*cos(a),y,z+d*sin(a)],chart(id,.072+.08*u,.22+.64*v),g,0,.33+.47*u,.78);
      holdfasts.push(i);
    });
  }
  const ink=(u,v)=>chart(id,u,v);
  const bead=(p,r,g,w)=>egg(p,[r,r*.84,r],()=>light(id),g,w,3,5,.24);
  if(id===0){
    // Ten articulated, pinnate rays curl back over the calyx. The tips
    // lift off the bed independently while the grasping cirri stay put.
    roots.push([0,0]);
    holdfast(0,.31);
    egg([0,.096,0],[.18,.18,.18],ink,0,0,6,10);
    for(let i=0;i<10;i++){
      const a=i*TAU/10,s=sin(a),c=cos(a),g=roots.length;
      roots.push([0,0]);
      const spine=u=>{
        const d=.063+(.84+.08*sin(7*a))*sin(1.93*u);
        const h=.19+(.48+.17*cos(3*a))*u+.14*sin(5*u)+.25*u**6;
        return [c*d-s*.13*u*u,h,s*d+c*.13*u*u];
      };
      tube(spine,u=>.045-.037*u,ink,fine?12:7,fine?6:4,g);
      const n=fine?12:6;
      for(let j=1;j<=n;j++)for(const side of [-1,1]){
        const u=.085+.85*j/n,length=side*(.065+.095*sin(PI*u));
        const [x,y,z]=spine(u),h=.049+.07*u;
        sweep(2,1,(v,w)=>{
          const bend=v*length,fwd=.076*v+(.5-w)*(.044-.041*v);
          point([x-s*bend+c*fwd,y+h*v+(w-.5)*.026*(1-v),z+c*bend+s*fwd],
            ink(.18+.81*v,.24+.53*w),g,u,.8+.2*v);
        },false);
      }
      bead(spine(1),.034,g,1);
      if(fine)tube(u=>[c*.23*u,.112-.17*u+.06*sin(PI*u),s*.23*u],u=>.025-.018*u,ink,4,4,0,()=>0);
    }
  }else if(id===1){
    // Group of ringed worm tubes with staggered crowns of feeding radioles.
    for(const [x,z,h,lean] of [[0,0,.97,.04],[-.42,.23,.54,-.13],[.36,.29,.69,.11],[.22,-.39,.48,.13]]){
      const g=roots.length;roots.push([x,z]);
      holdfast(g,.184);
      const base=u=>[x+lean*u*u,h*u-.15,z-.036*sin(PI*u)];
      tube(base,u=>(.095-.023*u)*(1+.082*cos(37*u)),ink,fine?16:7,fine?10:6,g,()=>0);
      const [cx,cy,cz]=base(1),n=fine?17:10;
      egg([cx,cy,cz],[.09,.04,.09],()=>lip,g,0,4,9);
      for(let j=0;j<n;j++){
        const a=TAU*j/n+g;
        const fan=(u,w)=>{
          const v=a+.41*u+.5*(w-.5)*(1-.8*u*u);
          const r=.022+(.23+.08*h)*(1-(1-u)**1.6);
          return [cx+cos(v)*r,cy+(.44+.12*h+.055*sin(a*3))*u+.057*sin(PI*u),cz+sin(v)*r];
        };
        sweep(fine?9:5,2,(u,v,i)=>{
          const p=fan(u,.5+(v-.5)*(i%2?.58:1));
          p[1]+=.019*sin(PI*v)*u;
          point(p,ink(u,v),g,u,.64+.36*u,.36);
        },false);
        if(j%3===0)bead(fan(1,.5),.025,g,1);
      }
    }
  }else{
    // Woven porcelain vases, hollow all the way down to a shaded throat.
    // Their soft guard filaments flex in the current, not the rigid wall.
    for(const [x,z,h,w] of [[0,.1,1.19,.255],[.42,-.1,.8,.19],[-.44,.25,.6,.155],[-.23,-.39,.46,.137]]){
      const g=roots.length;roots.push([x,z]);
      holdfast(g,w*1.21);
      const profile=[[-.16,.4],[0,.51],[.19,.7],[.41,.97],[.63,1],[.84,.83],[.96,.83],[1,.96],[.99,.75],[.8,.61],[.65,.02]];
      const shell=(u,f,v)=>{
        const a=v*TAU,d=w*f*(1+.058*sin(a*5+u*4)+.05*cos(3*a));
        return [x+.32*x*u*u+d*cos(a),u*h+.021*u*sin(a*3+g),z+.26*z*u+d*sin(a)];
      };
      sweep(profile.length-1,fine?19:10,(_,v,i)=>{
        const [u,f]=profile[i];
        point(shell(u,f,v),i>8?shadow:i===7?lip:ink(max(0,u),v),g,0,i<9?.9:.37,.46);
      },false);
      const n=fine?10:6;
      for(let j=0;j<n;j++){
        const v=j/n,a=v*TAU;
        const [X,Y,Z]=shell(.98,.86,v);
        const tuft=u=>[X+(.09*cos(a)+.048)*u,.14*h*u+.061*sin(2.5*u)+Y,Z+.087*sin(a)*u];
        tube(tuft,u=>.012-.008*u,ink,3,4,g);
        if(j%2===0)bead(tuft(1),.029,g,1);
      }
    }
  }
  return {...finish(),roots,holdfasts};
}

function settle(B,stations,heightAt,obstacles){
  const contacts=[];
  for(const station of stations){
    const {route,index,dx,dz,offshoot=false}=station;
    const id=station.colony==='star'?0:station.colony==='worm'?1:2;
    const speciesInfo=species[id];
    let seed=(Math.round(station.x*241)+Math.round(station.z*163)+937*index)>>>0;
    const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    const obstaclesHere=obstacles.filter(({min:a,max:b})=>station.x>a.x-15&&station.x<b.x+15&&
      station.z>a.z-15&&station.z<b.z+15);
    const side=rand()<.5?-1:1,n=offshoot||rand()<.55?1:2;
    for(let k=0;k<n;k++){
      const scale=(k?.67:offshoot?.88:1.14)+.42*rand();
      const radius=scale*speciesInfo.radius;
      let pick=null,best=Infinity;
      // Look for a ledge rather than cutting into a wall or occupying a
      // landmark. Keep every tip inside the dive circle, including at turns.
      for(let i=0;i<32;i++){
        if(i===16&&pick)break;
        const flank=i<16?(k?-side:side)*(.8+rand()*(i<8?2.7:5.8)):9.4*sin(i*PI/8);
        const along=i<16?(rand()-.5)*(i<8?5:11):9.4*cos(i*PI/8);
        const x=station.x+along*dx-flank*dz,z=station.z+along*dz+flank*dx;
        if(!inDiveBounds(x,z,radius+.2))continue;
        const y=heightAt(x,z);
        if(!Number.isFinite(y)||y>-4)continue;
        if(obstaclesHere.some(({min:a,max:b})=>b.y>y-.2&&a.y<y+2*radius&&
            x>a.x-radius&&x<b.x+radius&&z>a.z-radius&&z<b.z+radius))continue;
        if(contacts.some(p=>(p.x-x)**2+(p.z-z)**2<(.82*(radius+p.radius))**2))continue;
        const q=.84*scale;
        const rough=max(abs(heightAt(x+q,z)-y),abs(heightAt(x-q,z)-y),
          abs(heightAt(x,z+q)-y),abs(heightAt(x,z-q)-y));
        const score=rough+.032*hypot(flank,along)-.057*(y-station.bed);
        if(score<best){best=score;pick={x,y,z};}
      }
      if(!pick)continue;
      const {x,y,z}=pick;
      const point=new B.Vector3(x,y+speciesInfo.height*scale,z);
      contacts.push({station,route,index,offshoot,type:id,id:'trail-seafloor',kind:speciesInfo.kind,name:speciesInfo.name,
        x,y,z,scale,radius,yaw:rand()*TAU,phase:rand()*TAU,
        point,position:point,distance:Infinity,active:false});
    }
  }
  return contacts;
}

export function buildTrailSeafloor(B,scene,stations,{heightAt,obstacles=[]}){
  const contacts=settle(B,stations,heightAt,obstacles),atlas=pigment();
  const gpu=scene.metadata?.software||scene.getEngine() instanceof B.NullEngine?null:
    trailMaterial(B,scene,{name:'Twilight ledges'},atlas);
  const meshes=[],slots=[],models=[],near=[];
  let lite=false,time=0,view=null,disposed=false;
  // Streaming pools share immutable topology. Distant colonies have fewer
  // pinnae and no fine cirri; only the nearest individuals pay for detail.
  function reserve(id,fine){
    const key=2*id+Number(fine),base=models[key]??=model(id,fine);
    const {pos,roots,links,idx,holdfasts}=base;
    const verts=pos.slice(),normals=new Float32Array(pos.length);
    const mesh=new B.Mesh(species[id].name+' / feeding ledge',scene);
    mesh.setVerticesData('position',verts,true);
    mesh.setVerticesData('normal',normals,true);
    mesh.setVerticesData('uv',base.uv);
    mesh.setVerticesData('dermis',base.skin,false,2);
    mesh.setIndices(idx);
    mesh.setBoundingInfo(new B.BoundingInfo(new B.Vector3(-1.3,-.75,-1.3),new B.Vector3(1.3,2.1,1.3)));
    mesh.metadata={wildlife:true,id:'trail-seafloor',kind:species[id].kind,skin:base.skin,canvas:atlas};
    mesh.isPickable=false;
    if(gpu)mesh.material=gpu.mat;
    mesh.setEnabled(false);
    meshes.push(mesh);
    const bed=new Float32Array(roots.length),flow=new Float32Array(roots.length*3);
    const offsets=new Float32Array(holdfasts.length);
    let stamp=-Infinity;
    const slot={mesh,id,fine,bound:null,used:false,pose};
    slots.push(slot);
    function pose(c,t){
      slot.used=true;
      if(slot.bound!==c){
        slot.bound=c;
        const {x,y,z,scale,yaw}=c;
        mesh.position.set(x,y,z);
        mesh.rotation.y=yaw;
        mesh.scaling.setAll(scale);
        mesh.metadata.radius=c.radius;
        mesh.metadata.contact=c;
        const C=scale*cos(yaw),S=scale*sin(yaw);
        for(let j=0;j<roots.length;j++){
          const [u,v]=roots[j];
          bed[j]=(heightAt(x+C*u+S*v,z+C*v-S*u)-y)/scale;
        }
        for(let j=0;j<holdfasts.length;j++){
          const i=holdfasts[j],u=pos[3*i],v=pos[3*i+2];
          offsets[j]=(heightAt(x+C*u+S*v,z+C*v-S*u)-y)/scale-bed[links[2*i]];
        }
        stamp=-Infinity;
      }
      if(!mesh.isEnabled())mesh.setEnabled(true);
      const step=c.distance>26?.24:c.distance>12?.12:c.distance>6?.059:lite?.04:0;
      if(t===stamp||(t>stamp&&t-stamp<step))return;
      stamp=t;
      const current=t*.91+c.phase;
      for(let j=0;j<roots.length;j++){
        const a=current+1.32*j;
        flow[3*j]=.066*sin(current)+.036*sin(a*1.58);
        flow[3*j+1]=id===0?.093*cos(a):.021*sin(a*1.9);
        flow[3*j+2]=.058*cos(current*.86)+.027*sin(a);
      }
      // A diver in touching distance makes the feeding crowns fold inward.
      const fold=id===1?.67*max(0,min(1,(3-c.distance)/1.8)):0;
      for(let i=0,j=0;i<pos.length;i+=3,j+=2){
        const g=links[j],w=links[j+1],a=3*g;
        let x=pos[i],y=pos[i+1],z=pos[i+2];
        if(fold&&w){
          x-=w*fold*(x-roots[g][0]);
          z-=w*fold*(z-roots[g][1]);
          y-=w*fold*.46;
        }
        verts[i]=x+flow[a]*w;
        verts[i+1]=y+bed[g]+flow[a+1]*w;
        verts[i+2]=z+flow[a+2]*w;
      }
      for(let j=0;j<holdfasts.length;j++)verts[3*holdfasts[j]+1]+=offsets[j];
      B.VertexData.ComputeNormals(verts,idx,normals,{useRightHandedSystem:true});
      mesh.updateVerticesData('position',verts,false,false);
      mesh.updateVerticesData('normal',normals,false,false);
    }
    return slot;
  }
  function update(t,dt,camera){
    if(disposed)return;
    time=t;view=camera;
    near.length=0;
    const range=lite?35:48;
    const eye=camera?.position??camera??scene.activeCamera?.position;
    for(const c of contacts){
      c.active=false;
      if(!eye)continue;
      const d=B.Vector3.DistanceSquared(c.point,eye);
      if(d>range*range)continue;
      c.distance=Math.sqrt(d);
      near.push(c);
    }
    near.sort((a,b)=>a.distance-b.distance);
    for(const slot of slots)slot.used=false;
    const cap=min(near.length,lite?5:10);
    for(let i=0;i<cap;i++){
      const c=near[i],fine=c.distance<(lite?5:14);
      const prev=slots.find(s=>s.bound===c&&s.fine===fine);
      const slot=prev||slots.find(s=>!s.used&&s.fine===fine&&s.id===c.type)||reserve(c.type,fine);
      c.active=true;
      slot.pose(c,t);
    }
    for(const s of slots)if(!s.used&&s.mesh.isEnabled())s.mesh.setEnabled(false);
  }
  function setQuality(mode){lite=mode==='lite'||mode==='low';update(time,0,view);}
  function dispose(){
    if(disposed)return;
    disposed=true;
    for(const mesh of meshes)mesh.dispose();
    if(gpu){gpu.mat.dispose();gpu.tex.dispose();}
  }
  return {update,setQuality,dispose,contacts,meshes};
}
