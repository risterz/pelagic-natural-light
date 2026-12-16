/**
 * Pelagic · software viewport for devices where no GPU context can be acquired.
 *
 * This is a raster backend for the live Babylon scene, not a panoramic image
 * or alternate game. The rendering contract intentionally uses plain arrays:
 * Babylon meshes provide the currently animated vertex and instance streams;
 * the substrate maps are the same metre-scaled materials used in the shaders.
 * The camera supplies its actual view matrix in right-handed metres.
 */
import {habitatBend} from './realism-habitats.js';
import {animalShadeAt} from './realism-light.js';
import {ECHO_CHANNELS} from './outer-echo.js';
const {min,max,abs,sin,cos,exp,sqrt,floor,ceil,tan}=Math;
const sat=v=>v<0?0:v>1?1:v;
const smooth=v=>v*v*(3-2*v);
const wrap=(v,n)=>v-n*floor(v/n);
const byte=n=>n<0?0:n>=255?255:n|0;
const pack=(r,g,b)=>0xff000000|byte(r)|(byte(g)<<8)|(byte(b)<<16);
const SUN_X=-.419224, SUN_Y=.878374, SUN_Z=-.229575;
const SLOPE_X=SUN_X/SUN_Y,SLOPE_Z=SUN_Z/SUN_Y;
const LAMP_EDGE=cos(22*Math.PI/180), LAMP_FALLOFF=1/(cos(9.24*Math.PI/180)-LAMP_EDGE);
const NEAR=.052, STRIDE=10, TAU=2*Math.PI;
const wetLobe=(cosine,rough)=>{
  const a=.19+.64*rough*rough,a2=a*a;
  const k=a2/max(.001,1+(a2-1)*cosine*cosine);
  return k*k*(1-.68*rough);
};
const lumaAt=(t,i)=>(t[i]*.28+t[i+1]*.72);
const echoes = new Set(ECHO_CHANNELS.map(c=>c.id));
// With a clear line down an outer valley, the far arm / tail can be
// hundreds of metres behind the eyes. Don't pin its haze at 128 m.
const OPTICAL_STEPS=4096;
const IDENT=new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);
const RANGES={lite:[537,291,135000],high:[860,520,366000],ultra:[1440,900,1050000]};

function newCanvas(w,h) {
  const c=typeof document!=='undefined'?document.createElement('canvas'):new OffscreenCanvas(w,h);
  c.width=w;c.height=h;
  return c;
}
function context(c) {
  const g=c.getContext('2d',{alpha:false,willReadFrequently:true});
  if(!g)throw new Error('Pelagic requires an unclaimed 2D canvas in compatibility mode.');
  return g;
}

// Refract a dense periodic bundle of rays through a wave field. Folds in the
// projected map concentrate energy into a web of filaments on the ocean floor.
// A second, much broader octave controls the passing shadows between the rays.
function lightField() {
  const flux=new Float32Array(65536), wave=new Float32Array(65536);
  const folds=new Uint8Array(65536), patch=new Uint8Array(65536);
  for(let y=0;y<256;y++)for(let x=0;x<256;x++) {
    const a=x*TAU/256,b=y*TAU/256;
    const swell=sin(3*a+2*b+sin(2*b))+.53*cos(4*b+2*a)+.32*sin(6*a-3*b+.74*cos(4*a));
    const ripple=.34*sin(7*a+4*b+.7*cos(2*a-6*b))+.2*cos(9*b-2*a+.62*sin(4*b))+.13*cos(8*a-8*b);
    wave[x+y*256]=swell+ripple;
    patch[x+y*256]=byte(128+49*swell+38*ripple+17*cos(13*b-10*a+1.21*swell));
  }
  for(let y=0;y<256;y++)for(let x=0;x<256;x++) {
    const i=x+y*256;
    const du=(wave[((x+1)&255)+y*256]-wave[((x-1)&255)+y*256])*22;
    const dv=(wave[(i+256)&65535]-wave[(i-256)&65535])*22;
    const u=x+du,v=y+dv, a=floor(u),b=floor(v),fx=u-a,fy=v-b;
    const j=(a&255)+((b&255)<<8),k=((a+1)&255)+((b&255)<<8);
    flux[j]+=(1-fx)*(1-fy);flux[k]+=fx*(1-fy);
    flux[(j+256)&65535]+=(1-fx)*fy;flux[(k+256)&65535]+=fx*fy;
  }
  for(let y=0;y<256;y++)for(let x=0;x<256;x++) {
    let sum=0;
    for(let v=-1;v<=1;v++)for(let u=-1;u<=1;u++)
      sum+=flux[((x+u)&255)+(((y+v)&255)<<8)]*(u?1:2)*(v?1:2);
    folds[x+y*256]=byte(sum*3.75);
  }
  return {folds,patch};
}

// Sample the same periodic wave film used in wCaustic. Coordinates below
// are in texels (not normalized UVs). Filter the two narrow ray bundles
// across the wrap seam to prevent hard edges during a slow camera pan.
function fluxAt(field,x,y) {
  x-=.5;y-=.5;
  const a=floor(x),b=floor(y),u=x-a,v=y-b;
  const i=(a&255)+((b&255)<<8),j=((a+1)&255)+((b&255)<<8);
  return ((field[i]*(1-u)+field[j]*u)*(1-v)
    +(field[(i+256)&65535]*(1-u)+field[(j+256)&65535]*u)*v)/255;
}

function readAtlas(canvas) {
  if(!canvas||!canvas.width||!canvas.height)return null;
  const {width,height}=canvas;
  const data=ArrayBuffer.isView(canvas.data)?canvas.data:canvas.getContext('2d').getImageData(0,0,width,height).data;
  return {width,height,data};
}
// Adjacent foliage tips sample one cell of the same velocity/phase
// field as the GPU. Every vertex retains its individual bend weight.
function groupFronds(pos,mar) {
  let lookup;
  const groups=new Map(), centres=[];
  for(let j=0,i=0;j<pos.length;j+=3,i++) {
    if(mar[j+1]<=.003)continue;
    lookup ||= new Uint32Array(pos.length/3);
    const x=Math.round(pos[j]*1.25),y=Math.round(pos[j+1]*2),z=Math.round(pos[j+2]*1.25);
    const cell=x+2048*y+1048576*z;
    let id=groups.get(cell);
    if(id===undefined) {
      id=centres.length;
      groups.set(cell,id);
      centres.push(x*.8,y*.5,z*.8);
    }
    lookup[i]=id;
  }
  return lookup?{lookup,centres:new Float32Array(centres),offsets:new Float32Array(centres.length),t:NaN}:null;
}

function bakeFloor(pos,norm,color,marine) {
  const n=pos.length/3, out=new Uint8Array(n*4);
  for(let i=0,j=0,k=0;i<n;i++,j+=3,k+=4) {
    const ndl=norm[j]*SUN_X+norm[j+1]*SUN_Y+norm[j+2]*SUN_Z;
    const ambient=.36+.105*(norm[j+1]+1);
    const direct=.56*max(0,ndl);
    const glow=sqrt(max(0,marine[j+2]));
    const ao=sqrt(sat(color[k+3]));
    const e=(ambient+direct)*ao;
    out[k]=byte(sqrt(max(0,color[k]))*(e*.99+glow*.86)*255);
    out[k+1]=byte(sqrt(max(0,color[k+1]))*(e*1.04+glow*1.16)*255);
    out[k+2]=byte(sqrt(max(0,color[k+2]))*(e*1.05+glow*1.41)*255);
    // Five material families, plus a bit for bioluminescent life.
    out[k+3]=max(1,min(5,Math.round(marine[j])+2))|(glow>.1?8:0);
  }
  return out;
}

// A rounded radial source with a diffuse halo. Used only for particles and
// living light; all reef, school and bell silhouettes come from actual faces.
function halo() {
  const c=newCanvas(48,48),g=c.getContext('2d'),img=g.createImageData(48,48);
  for(let y=0;y<48;y++)for(let x=0;x<48;x++){
    const k=(y*48+x)*4,r=((x-23.5)**2+(y-23.5)**2)/576;
    img.data[k]=107;img.data[k+1]=218;img.data[k+2]=255;
    img.data[k+3]=byte(255*exp(-5*r)*sat(1-r));
  }
  g.putImageData(img,0,0);
  return c;
}

export function buildSoftware(B,scene,camera,canvas) {
  const display=context(canvas), worldCache=new WeakMap(), texCache=new WeakMap();
  const glow=halo(),bend={x:0,z:0};
  let film,folds,patch,sunField,habitat;
  // Broad phase: one bit per animal in each one-metre sun-space cell.
  // The modulo hash only admits extra candidates; the exact test below
  // still uses absolute positions. No full per-pixel walk of all animals.
  const casters=new Uint8Array(128*128);
  const surface=[],schools=[],jellies=[],bells=[];
  const m=new Float32Array(16),previous=new Float32Array(16), clip=new Float32Array(STRIDE*4);
  const fog=new Float32Array(OPTICAL_STEPS),redLoss=new Float32Array(OPTICAL_STEPS),greenLoss=new Float32Array(OPTICAL_STEPS);
  const snow=new Float32Array(2000*5);
  const downLight=new Float32Array(2048);
  for(let i=0;i<downLight.length;i++)downLight[i]=exp(-max(0,i*.0625-6)*.027);
  let seed=5711049;
  for(let i=0;i<snow.length;i++){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    snow[i]=seed/4294967296;
  }
  let sky,skyBuffer,skyWidth=0,skyHeight=0;
  let ctx=display, width=0,height=0,halfX=0,halfY=0,scale=1,time=0;
  let view,world,eyeX,eyeY,eyeZ,sunlight,density,range,seaR,seaG,seaB;
  let depth=new Float32Array(0), ink=new Uint32Array(0), tags=new Uint8Array(0);
  let vertices=new Float32Array(0),mask=new Uint8Array(0),maps=null;
  let frame=0,triangles=0,tested=0,quality='high',flashlight=false,detailed=true,disposed=false;
  let fullSample=false,sunTiles=new Float32Array(0);
  let cached=null,priorFov=0,priorSig=0,previousTime=0,resScale=1,avgTime=50;
  const initialWidth=canvas.width,initialHeight=canvas.height;

  function indexSunlight() {
    sunField=scene.metadata?.optics;
    habitat=scene.metadata?.habitats?.state;
    const raw=sunField?.film;
    if(raw!==film||!folds) {
      film=raw;
      if(film) {
        folds=new Uint8Array(65536);patch=new Uint8Array(65536);
        for(let i=0;i<65536;i++) {
          folds[i]=film[4*i+3];
          patch[i]=film[4*i+2];
        }
      } else ({folds,patch}=lightField());
    }
    casters.fill(0);
    const shadows=sunField?.shadows;
    if(!shadows)return;
    for(let i=0;i<min(8,shadows.length);i++) {
      const a=shadows[i],x=a.x-a.y*SLOPE_X,z=a.z-a.y*SLOPE_Z;
      const reach=max(a.width,a.length)+1.61;
      for(let v=floor(z-reach);v<=z+reach;v++)
        for(let u=floor(x-reach);u<=x+reach;u++)casters[(u&127)+((v&127)<<7)]|=1<<i;
    }
  }

  function optics() {
    indexSunlight();
    const d=max(.2,-eyeY),surface=sat((23-d)/16),abyss=sat((d-23)/49);
    sunlight=exp(-max(0,d-6)*.027)*(1-.58*(sunField?.overcast??0))*(sunField?.illumination??1);
    seaR=6+2*surface-3*abyss;seaG=64+31*surface-46*abyss;seaB=93+32*surface-56*abyss;
    density=.026-.003*surface+.005*abyss;
    if(sunField&&scene.fogDensity>0&&scene.fogColor) {
      // The water controller already blended the eight local water masses.
      density=scene.fogDensity;
      seaR=scene.fogColor.r*255;seaG=scene.fogColor.g*255;seaB=scene.fogColor.b*255;
    }
    range=2.15/density;
    for(let i=0;i<OPTICAL_STEPS;i++) {
      const dist=i*.0625;
      fog[i]=exp(-((dist*density)**2));
      const path=dist*(habitat?.turbidity??1);
      redLoss[i]=exp(-path*.028);greenLoss[i]=exp(-path*.004);
    }
  }

  // Short quadrature along each view ray approximates in-scattering. Sampling
  // along the sun's axis makes the shafts converge as the camera looks up;
  // looking down, soft gaps in those same shafts read as passing shadows.
  function waterColumn() {
    const target=min(width,detailed?336:204);
    const h=max(1,floor(target*height/width));
    if(skyWidth!==target||h!==skyHeight) {
      skyWidth=target;skyHeight=h;
      sky=context(newCanvas(skyWidth,skyHeight));
      skyBuffer=sky.createImageData(skyWidth,skyHeight);
    }
    const rgba=new Uint32Array(skyBuffer.data.buffer),s=world;
    const depth=max(.25,-eyeY),focusX=halfX/scale, focusY=halfY/scale;
    const verticalDensity=sunField?.verticalDensity??density;
    const exposure=.30+.70*(sunField?.shadeAt?.(eyeX,eyeY,eyeZ)??1);
    const startX=eyeX-eyeY*SUN_X/SUN_Y+time*.12, startZ=eyeZ-eyeY*SUN_Z/SUN_Y-time*.07;
    const offX=255*256+startX*6, offZ=255*256+startZ*6;
    for(let y=0,k=0;y<skyHeight;y++) {
      const v=(1-(2*y+1)/skyHeight)*focusY;
      const dx=v*s[4]-s[8],dy=v*s[5]-s[9],dz=v*s[6]-s[10];
      for(let x=0;x<skyWidth;x++,k++) {
        const u=((2*x+1)/skyWidth-1)*focusX,inv=1/sqrt(1+u*u+v*v);
        const rx=(dx+u*s[0])*inv,ry=(dy+u*s[1])*inv,rz=(dz+u*s[2])*inv;
        const cosSun=max(0,rx*SUN_X+ry*SUN_Y+rz*SUN_Z);
        const l2=cosSun*cosSun,l4=l2*l2,l8=l4*l4,l16=l8*l8;
        let haze=0, shine=0, glint=0;
        if(sunlight>.12) {
          const sx=(rx-ry*SUN_X/SUN_Y)*6,sz=(rz-ry*SUN_Z/SUN_Y)*6;
          let sum=0;
          for(let q=5;q<=29;q+=4) {
            const j=((offX+sx*q)&255)+(((offZ+sz*q)&255)<<8);
            sum+=patch[j]+folds[j]*.21;
          }
          haze=max(-.095,(sum*.00102-1.01))*(.20+.27*max(0,ry+.34)+.15*l4);
        }
        if(ry>.05) {
          const path=depth/ry, transmission=exp(-path*verticalDensity);
          const wx=eyeX+rx*path, wz=eyeZ+rz*path;
          const a=(((wx*12+time*4)&255)+(((wz*40+time*10)&255)<<8));
          const b=(((wz*15-time*8)&255)+(((wx*19+time*6)&255)<<8));
          const ridge=(patch[a]+patch[b]-256)*.00085;
          const ripple=(folds[a]+folds[b])*.00146-.16;
          const wave=ry+ridge+ripple*.31;
          const skyView=smooth(sat((wave-.604)*9));
          shine=transmission*(.08+.34*skyView+(.34+skyView)*(.5*ridge+.52*ripple));
          glint=transmission*(max(0,wave-.53)*(.17+l16)+2.2*max(0,1-60*(1-cosSun)+.95*ripple));
        }
        const glow=sunlight*(.25*l4+.32*l16+.33*max(0,ry+.09)+haze)*exposure+shine;
        const tint=1+.50*ry;
        rgba[k]=pack(seaR*tint+glow*73+glint*176,seaG*tint+glow*139+glint*162,seaB*tint+glow*128+glint*136);
      }
    }
    sky.putImageData(skyBuffer,0,0);
    ctx.drawImage(sky.canvas,0,0,width,height);
  }

  function prepare(mesh) {
    const meta=mesh.metadata;
    let asset=worldCache.get(mesh);
    if(!asset) {
      const floor=meta.kind==='terrain';
      const pos=mesh.getVerticesData('position'),norm=mesh.getVerticesData('normal');
      const idx=mesh.getIndices(),color=mesh.getVerticesData('color');
      if(!pos||!norm||!idx)return null;
      const mar=floor?mesh.getVerticesData('marine'):null;
      if(floor&&(!mar||!color))return null;
      const baked=floor?bakeFloor(pos,norm,color,mar):color;
      const uv=floor?null:mesh.getVerticesData('uv');
      asset={floor,pos,norm,idx,mar,uv,baked,tex:null,kind:meta.id,skin:meta.skin,source:null,
        echo:echoes.has(meta.id),
        monster:meta.monsterOptics?.length===3?meta.monsterOptics:null,
        trail:typeof meta.id==='string'&&meta.id.startsWith('trail-'),
        sway:floor?groupFronds(pos,mar):null};
      worldCache.set(mesh,asset);
    }
    if(!asset.floor) {
      // Read the current stream; updates may replace, not just edit, buffers.
      asset.pos=mesh.getVerticesData('position');
      asset.norm=mesh.getVerticesData('normal');
      if(meta.canvas&&asset.source!==meta.canvas) {
        if(!texCache.has(meta.canvas))texCache.set(meta.canvas,readAtlas(meta.canvas));
        asset.tex=texCache.get(meta.canvas);asset.source=meta.canvas;
      }
    } else if(meta.natural)maps=meta.natural;
    return asset;
  }

  function visible(x,y,z,r) {
    const d=-(view[2]*x+view[6]*y+view[10]*z+view[14]);
    if(d+r<NEAR||d-r>range)return false;
    const sx=abs(view[0]*x+view[4]*y+view[8]*z+view[12]);
    const sy=abs(view[1]*x+view[5]*y+view[9]*z+view[13]);
    return sx<=d*halfX/scale+r*sqrt(1+(halfX/scale)**2)&&sy<=d*halfY/scale+r*sqrt(1+(halfY/scale)**2);
  }

  function collect() {
    surface.length=schools.length=jellies.length=bells.length=0;
    // A paused change of conditions can affect the sway even at the same
    // camera pose and clock. Never reuse the old kelp silhouettes then.
    let signature=703+Math.round(100*((sunField?.bend??1)-1));
    for(const mesh of scene.meshes) {
      const a=mesh.metadata;
      if(!a||!mesh.isEnabled()||mesh.isVisible===false||mesh.visibility===0)continue;
      if(a.kind==='terrain') {
        const bounds=mesh.getBoundingInfo().boundingSphere,c=bounds.centerWorld;
        if(!visible(c.x,c.y,c.z,bounds.radiusWorld+.5))continue;
        surface.push(mesh);
        signature=(Math.imul(signature,31)+mesh.uniqueId)|0;
        // Refresh moving kelp and vent precipitate in a stationary view
        // only when their sector actually intersects the visible frustum.
        if(a.tidal)signature=(Math.imul(signature,31)+floor(time*9))|0;
      } else if(a.wildlife) {
        (a.id==='moon-jelly'?jellies:schools).push(mesh);
      }
    }
    return signature;
  }

  function modelView(w,base) {
    for(let i=0;i<16;i+=4) {
      const x=w[base+i],y=w[base+i+1],z=w[base+i+2];
      m[i]=view[0]*x+view[4]*y+view[8]*z;
      m[i+1]=view[1]*x+view[5]*y+view[9]*z;
      m[i+2]=view[2]*x+view[6]*y+view[10]*z;
    }
    m[12]+=view[12];m[13]+=view[13];m[14]+=view[14];
  }

  // Each projected vertex stores XY, 1/Z, RGB or a material-light response,
  // U/Z and V/Z, true eye depth for homogeneous near-plane clipping,
  // and an opt-in animal's directional wet response to the dive lamp.
  function project(asset,w,base) {
    const {pos,norm,baked,uv,tex,floor}=asset;
    const count=pos.length/3;
    if(mask.length<count){
      mask=new Uint8Array(count);
      vertices=new Float32Array(count*STRIDE);
    }
    const p=vertices;
    modelView(w,base);
    const inv=1/sqrt(w[base]**2+w[base+1]**2+w[base+2]**2);
    const lx=(w[base]*SUN_X+w[base+1]*SUN_Y+w[base+2]*SUN_Z)*inv;
    const ly=(w[base+4]*SUN_X+w[base+5]*SUN_Y+w[base+6]*SUN_Z)*inv;
    const lz=(w[base+8]*SUN_X+w[base+9]*SUN_Y+w[base+10]*SUN_Z)*inv;
    const eyeSun=max(.001,2+2*(lx*m[2]+ly*m[6]+lz*m[10])*inv);
    const invHalf=1/sqrt(eyeSun);
    const wet=asset.monster;
    const sunCamX=view[0]*SUN_X+view[4]*SUN_Y+view[8]*SUN_Z;
    const sunCamY=view[1]*SUN_X+view[5]*SUN_Y+view[9]*SUN_Z;
    const sunCamZ=view[2]*SUN_X+view[6]*SUN_Y+view[10]*SUN_Z;
    const sway=asset.sway;
    const flex=sunField?.bend??1;
    if(sway&&(sway.t!==time||sway.flex!==flex)) {
      const {centres,offsets}=sway;
      for(let j=0;j<centres.length;j+=3){
        habitatBend(centres[j],centres[j+1],centres[j+2],time,bend);
        offsets[j]=bend.x*flex;offsets[j+1]=bend.z*flex;
      }
      sway.t=time;sway.flex=flex;
    }
    for(let i=0,j=0,k=0,c=0;i<count;i++,j+=3,k+=STRIDE,c+=4) {
      let x=pos[j],y=pos[j+1],z=pos[j+2];
      if(sway&&asset.mar[j+1]>.003) {
        const n=sway.lookup[i],weight=asset.mar[j+1];
        x+=weight*sway.offsets[n];z+=weight*sway.offsets[n+1];
      }
      const d=-(m[2]*x+m[6]*y+m[10]*z+m[14]),iz=1/max(NEAR,d);
      const cx=m[0]*x+m[4]*y+m[8]*z+m[12],cy=m[1]*x+m[5]*y+m[9]*z+m[13];
      const px=halfX+cx*scale*iz,py=halfY-cy*scale*iz;
      mask[i]=(px<0?1:px>=width?2:0)|(py<0?4:py>=height?8:0)|(d<NEAR?16:d>range?32:0);
      p[k]=px;p[k+1]=py;p[k+2]=iz;p[k+8]=d;
      if(floor) {
        p[k+3]=baked[c];p[k+4]=baked[c+1];p[k+5]=baked[c+2];
        p[k+6]=baked[c+3];p[k+7]=0;
      } else {
        const nx=norm[j],ny=norm[j+1],nz=norm[j+2];
        const nView=(nx*m[2]+ny*m[6]+nz*m[10])*inv;
        const rim=sat(1-abs(nView)),edge=rim*rim;
        if(tex&&uv) {
          const dot=nx*lx+ny*ly+nz*lz;
          const spec=sat((nView+dot)*invHalf);
          const s2=spec*spec,s4=s2*s2,s8=s4*s4;
          const caudal=asset.kind==='lanternfish'?.12:0;
          const ao=asset.skin?.[2*i]??1,rough=asset.skin?.[2*i+1]??.44;
          if(wet){
            // For a giant close to the lens, the view vector has to
            // change over the skin, not just point down the optical axis.
            const nX=(nx*m[0]+ny*m[4]+nz*m[8])*inv,nY=(nx*m[1]+ny*m[5]+nz*m[9])*inv;
            const invD=1/sqrt(max(.001,cx*cx+cy*cy+d*d));
            const nv=sat((nView*d-nX*cx-nY*cy)*invD);
            const sv=(sunCamZ*d-sunCamX*cx-sunCamY*cy)*invD;
            const nh=sat((nv+dot)/sqrt(max(.005,2+2*sv)));
            const rim=1-nv,rim3=rim*rim*rim,mu=max(0,dot);
            const coat=wet[0]*(.26+.74*ao);
            const membrane=wet[2]*smooth(sat((rough-.17)/.20))*ao*ao;
            const forward=smooth(sat((.10-sv)/.96));
            const through=membrane*max(0,-dot)*forward*(.19+.81*rim3);
            p[k+3]=(.548+.59*mu+.066*abs(dot)+.15*rim3+.21*through)*(.4+.6*ao);
            p[k+4]=61*coat*wetLobe(nh,rough)*mu+18*rim3;
            p[k+5]=rim3*9+23*through;
            p[k+9]=121*coat*wetLobe(nv,rough)*nv + 15*membrane*rim*nv;
          } else {
            p[k+3]=(.55+.59*max(0,dot)+.065*abs(dot)+.17*edge+caudal)*(.4+.6*ao);
            p[k+4]=54*(1-rough)*s8*s8+25*edge*edge;
            p[k+5]=edge*13;
          }
          p[k+6]=uv[i*2]*iz;p[k+7]=uv[i*2+1]*iz;
        } else {
          p[k+3]=(baked?baked[c]*238:155)+edge*55;
          p[k+4]=(baked?baked[c+1]*243:195)+edge*58;
          p[k+5]=(baked?baked[c+2]*253:228)+edge*90;
          p[k+6]=min(.94,.08+(baked?baked[c+3]*.71:.5)+.54*edge)*iz;p[k+7]=0;
        }
      }
    }
  }

  function clipped(asset,a,b,c) {
    const p=vertices;
    let n=0,prev=c;
    for(let i=0;i<3;i++) {
      const next=i===0?a:i===1?b:c,z0=p[prev+8],z1=p[next+8];
      if((z0<NEAR)!==(z1<NEAR)) {
        const t=(NEAR-z0)/(z1-z0),k=n++*STRIDE;
        const l=(1-t)/p[prev+2]/NEAR, r=t/p[next+2]/NEAR;
        clip[k]=halfX+(p[prev]-halfX)*l+(p[next]-halfX)*r;
        clip[k+1]=halfY+(p[prev+1]-halfY)*l+(p[next+1]-halfY)*r;
        clip[k+2]=1/NEAR;
        for(let j=3;j<=5;j++)clip[k+j]=p[prev+j]*(1-t)+p[next+j]*t;
        if(asset.monster)clip[k+9]=p[prev+9]*(1-t)+p[next+9]*t;
        clip[k+6]=asset.floor?p[a+6]:p[prev+6]*l+p[next+6]*r;
        clip[k+7]=p[prev+7]*l+p[next+7]*r;
        clip[k+8]=NEAR;
      }
      if(z1>=NEAR){
        const k=n++*STRIDE;
        for(let j=0;j<STRIDE;j++)clip[k+j]=p[next+j];
      }
      prev=next;
    }
    if(n>=3)triangle(asset,clip,0,STRIDE,STRIDE*2);
    if(n===4)triangle(asset,clip,0,STRIDE*2,STRIDE*3);
  }

  function triangle(asset,p,a,b,c) {
    const ax=p[a],ay=p[a+1],bx=p[b],by=p[b+1],cx=p[c],cy=p[c+1];
    const area=(bx-ax)*(cy-ay)-(by-ay)*(cx-ax);
    if(abs(area)<(asset.floor?(detailed?.17:.38):.062))return;
    const x0=max(0,ceil(min(ax,bx,cx)-.5)), x1=min(width-1,floor(max(ax,bx,cx)-.5));
    if(x0>x1)return;
    const y0=max(0,ceil(min(ay,by,cy)-.5)),y1=min(height-1,floor(max(ay,by,cy)-.5));
    if(y0>y1)return;
    triangles++;
    const ux=(by-cy)/area,uy=(cx-bx)/area,vx=(cy-ay)/area,vy=(ax-cx)/area;
    // Bit 4 marks the twilight creatures; bit 3 marks living light. Its fine
    // photophores and irises use the same atlas strip as the GPU material.
    const echo=asset.echo, wet=asset.monster;
    const z0=p[a+2],z1=p[b+2],z2=p[c+2],tag=asset.floor?p[a+6]:(echo?22:6)|(wet?32:0);
    let u0=(x0+.5-cx)*ux+(y0+.5-cy)*uy, v0=(x0+.5-cx)*vx+(y0+.5-cy)*vy;
    const tex=asset.tex,tw=tex?tex.width:0,th=tex?tex.height:0,t=tex?tex.data:null;
    const lantern=asset.kind==='lanternfish', organ=asset.kind==='flashlightfish', jelly=asset.kind==='moon-jelly';
    // Estimate the projected texture gradient at this triangle's centre.
    // Pigment is still sampled perspective-correctly at every fragment,
    // but a sub-triangle colour detail needn't redo the quotient rule.
    let sunU=0,sunV=0;
    if(wet&&tex) {
      const sum=max(.001,z0+z1+z2),d=3/sum;
      if(d<115) {
        const au=(p[a+6]+p[b+6]+p[c+6])/sum,av=(p[a+7]+p[b+7]+p[c+7])/sum;
        const zx=(z0-z2)*ux+(z1-z2)*vx,zy=(z0-z2)*uy+(z1-z2)*vy;
        const aU=p[a+6]-p[c+6],bU=p[b+6]-p[c+6],aV=p[a+7]-p[c+7],bV=p[b+7]-p[c+7];
        const dudx=(aU*ux+bU*vx-au*zx)*tw*d,dudy=(aU*uy+bU*vy-au*zy)*tw*d;
        const dvdx=(aV*ux+bV*vx-av*zx)*th*d,dvdy=(aV*uy+bV*vy-av*zy)*th*d;
        const footprint=max(abs(dudx)+abs(dvdx),abs(dudy)+abs(dvdy));
        const relief=.021*wet[1]*sat((4.1-footprint)*.26)*sat((115-d)/87);
        const sunPX=view[0]*SUN_X+view[4]*SUN_Y+view[8]*SUN_Z;
        const sunPY=view[1]*SUN_X+view[5]*SUN_Y+view[9]*SUN_Z;
        sunU=relief*(dudx*sunPX-dudy*sunPY);
        sunV=relief*(dvdx*sunPX-dvdy*sunPY);
      }
    }
    const relief=sunU!==0||sunV!==0;
    for(let sy=y0;sy<=y1;sy++,u0+=uy,v0+=vy) {
      let u=u0,v=v0;
      for(let sx=x0,k=sy*width+x0;sx<=x1;sx++,u+=ux,v+=vx,k++){
        if(u<-.00001||v<-.00001||u+v>1.00001)continue;
        const w=1-u-v, iz=u*z0+v*z1+w*z2;
        if(iz<=depth[k])continue;
        const x=p[a+3]*u+p[b+3]*v+p[c+3]*w;
        const y=p[a+4]*u+p[b+4]*v+p[c+4]*w;
        const z=p[a+5]*u+p[b+5]*v+p[c+5]*w;
        let r=x,g=y,bv=z,kind=tag,coat=0;
        if(tex) {
          const tx=min(tw-1,max(0,(p[a+6]*u+p[b+6]*v+p[c+6]*w)*tw/iz-.5));
          const ty=min(th-1,max(0,(p[a+7]*u+p[b+7]*v+p[c+7]*w)*th/iz-.5));
          const xi=tx|0, yi=ty|0,i=(yi*tw+xi)*4;
          let tr=t[i],tg=t[i+1],tb=t[i+2];
          if(detailed&&xi+1<tw&&yi+1<th) {
            const j=i+tw*4, dx=tx-xi,dy=ty-yi, wt=(1-dx)*(1-dy),rt=dx*(1-dy),wb=(1-dx)*dy,rb=dx*dy;
            tr=tr*wt+t[i+4]*rt+t[j]*wb+t[j+4]*rb;
            tg=tg*wt+t[i+5]*rt+t[j+1]*wb+t[j+5]*rb;
            tb=tb*wt+t[i+6]*rt+t[j+2]*wb+t[j+6]*rb;
          }
          let detail=1;
          if(wet) {
            coat=p[a+9]*u+p[b+9]*v+p[c+9]*w;
            if(relief&&xi>0&&xi<tw-1&&yi>0&&yi<.934*th) {
              const du=lumaAt(t,i+4)-lumaAt(t,i-4),dv=lumaAt(t,i+tw*4)-lumaAt(t,i-tw*4);
              const tilt=du*sunU+dv*sunV;
              // Pigment detail perturbs both responses, not the exposure of
              // the water or the entire creature.
              const groove=tilt/(1+5.3*abs(tilt));
              detail+=groove;
              coat*=1+.64*groove;
            }
          }
          r=tr*x*detail+y*.71;g=tg*x*1.025*detail+y+z*.62;bv=tb*x*1.06*detail+y+z;
          if(lantern&&tr>155&&tg>195){kind=14;g+=50;bv+=70;}
          if(organ&&tx+.5>=.94*tw&&ty+.5>=.94*th){kind=14;r+=10;g+=76;bv+=68;}
          // Trail organisms use real atlas organs in normal water, not
          // the depth-gated exposure reserved for the distant giants.
          if(asset.trail&&ty+.5>=.94*th){
            const wy=eyeY+((world[5]*(halfY-sy-.5)+world[1]*(sx+.5-halfX))/scale-world[9])/iz;
            const wx=eyeX+((world[4]*(halfY-sy-.5)+world[0]*(sx+.5-halfX))/scale-world[8])/iz;
            const pulse=tx+.5<.5*tw ? .74 : .74+.15*sin(2.2*time+11*wy+.9*wx);
            kind=14;r+=tr*pulse;g+=tg*pulse;bv+=tb*pulse;
          }
          if(echo&&ty+.5>=.94*th){
            const wy=eyeY+((world[5]*(halfY-sy-.5)+world[1]*(sx+.5-halfX))/scale-world[9])/iz;
            const pulse=tx+.5<.5*tw ? .65 : .55+.085*sin(time*1.1+wy*2.15);
            kind=tag|8;
            const emitted=pulse*(wet?.73:1);
            r+=tr*emitted;g+=tg*emitted;bv+=tb*emitted;
          }
        } else if(jelly) {
          const alpha=(p[a+6]*u+p[b+6]*v+p[c+6]*w)/iz;
          const prev=ink[k],mix=alpha*fog[min(OPTICAL_STEPS-1,(16/iz)|0)];
          r=x*mix+(prev&255)*(1-mix);
          g=y*mix+((prev>>8)&255)*(1-mix);
          bv=z*mix+((prev>>16)&255)*(1-mix);
        }
        depth[k]=iz;
        // Ink's high byte is otherwise unused before waterLight. A
        // quantized wet response keeps the same z-buffer and memory size.
        const colour=pack(r,g,bv);
        ink[k]=wet?(colour&0x00ffffff)|(byte(coat)<<24):colour;
        tags[k]=kind;
      }
    }
  }

  function raster(asset) {
    const idx=asset.idx;
    tested+=idx.length/3;
    for(let i=0;i<idx.length;i+=3) {
      const i0=idx[i],i1=idx[i+1],i2=idx[i+2];
      if(mask[i0]&mask[i1]&mask[i2])continue;
      const a=i0*STRIDE,b=i1*STRIDE,c=i2*STRIDE;
      if((mask[i0]|mask[i1]|mask[i2])&16)clipped(asset,a,b,c);
      else triangle(asset,vertices,a,b,c);
    }
  }

  function draw(mesh) {
    const asset=prepare(mesh);
    if(!asset)return;
    if(asset.floor){project(asset,IDENT,0);raster(asset);return;}
    const meta=mesh.metadata,inst=meta.matrices;
    const w=inst||mesh.computeWorldMatrix(true).m;
    const count=inst?meta.count:1;
    const jelly=asset.kind==='moon-jelly';
    for(let i=0;i<count;i++) {
      const base=i*16;
      if(inst&&!visible(w[base+12],w[base+13],w[base+14],meta.radius ?? (jelly?2:1.15)))continue;
      const r=meta.radius||0;
      const worldRadius=r&&asset.echo?r*max(
        Math.hypot(w[0],w[1],w[2]),Math.hypot(w[4],w[5],w[6]),Math.hypot(w[8],w[9],w[10])):r;
      if(!inst&&!visible(w[12],w[13],w[14],max(10,worldRadius)))continue;
      project(asset,w,base);
      if(jelly&&m[14]<-.1) {
        const d=-m[14];
        bells.push([halfX+m[12]*scale/d,halfY-m[13]*scale/d,d]);
      }
      raster(asset);
    }
  }

  // Deferred metre-scaled materials: don't sample hidden corals or the back
  // of a wreck. Skylight occlusion is baked in the terrain vertex colors;
  // two pairs of depth taps add the smaller contact shadows at intersections.
  function substrate() {
    if(!maps)return;
    const tiles=[null,maps.sand,maps.data,maps.coral,maps.rust,maps.coral];
    const rate=[0,.31,.23,1.4,.42,.82],n=maps.width,mask=n-1;
    const s=world,dx=s[0]/scale,dy=s[1]/scale,dz=s[2]/scale;
    for(let y=0,k=0;y<height;y++) {
      const v=(halfY-y-.5)/scale;
      let rx=(.5-halfX)*dx+v*s[4]-s[8],ry=(.5-halfX)*dy+v*s[5]-s[9],rz=(.5-halfX)*dz+v*s[6]-s[10];
      for(let x=0;x<width;x++,k++,rx+=dx,ry+=dy,rz+=dz) {
        const iz=depth[k];if(iz<.018)continue;
        const family=tags[k]&7, tile=tiles[family];
        if(!tile)continue;
        const z=1/iz,wx=eyeX+rx*z,wy=eyeY+ry*z,wz=eyeZ+rz*z;
        const mul=rate[family]*n;
        const u=(mask&floor((wx+(family===1?0:.714*wy))*mul));
        const t=(mask&floor((wz+(family===1?0:-.91*wy))*mul));
        const i=(u+t*n)*4;
        const patch=(tile[i+3]-127.5)/255;
        const bump=(.58*(tile[i]-127.5)+.77*(tile[i+1]-127.5))*.0027;
        const albedo=(tile[i+2]-127.5)*.00395;
        const detail=sat(1.36-z*(family===3?.066:.026));
        let occlusion=0;
        if(detailed&&x>3&&x<width-4&&y>3&&y<height-4) {
          const sx=(depth[k-3]+depth[k+3]-2*iz)*z*z;
          const sy=(depth[k-width*3]+depth[k+width*3]-2*iz)*z*z;
          occlusion=max(0,sx<.88?sx:0)+max(0,sy<.88?sy:0);
        }
        const factor=(1.02+detail*(albedo+bump))*(1-.20*sat(occlusion*2.8));
        const color=ink[k],warm=(family===4?.53:family===1?.065:.15)*detail*patch;
        ink[k]=pack((color&255)*(factor+warm),((color>>8)&255)*(factor-.28*warm),((color>>16)&255)*(factor-.79*warm));
      }
    }
  }

  // Eye-space path length, per-channel extinction, world-space caustics
  // and a depth-tested diver lamp. The lamp and the diver share an origin:
  // no occluded fragment or distant background can receive a direct hit.
  function waterLight(pixels) {
    const s=world,dx=s[0]/scale,dy=s[1]/scale,dz=s[2]/scale;
    const reflection=sunField?.exposure??1;
    // The shelf shoals lie above the old rift. Use the optical window
    // there, retaining the original deeper exposure on the northern routes.
    const twilight=sunField?.shelfWindow||smooth(sat((-eyeY-22)/30));
    const flow=time*5.13,driftU=time*(.0081*256),driftV=time*(-.0057*256);
    const shadeAt=sunField?.shadeAt,torchAt=sunField?.torchAt,shadows=sunField?.shadows;
    const inner=LAMP_EDGE,fall=LAMP_FALLOFF,beamRange=65+22*(sunField?.clarity??0);
    // Share irradiance across coherent two-by-two patches. Reject depth
    // and material edges. Lamps and absorption are evaluated per pixel;
    // photos and Ultra also resolve sunlight at every pixel.
    const slots=sunTiles;
    for(let y=0,k=0;y<height;y++) {
      if(!fullSample&&!(y&1))slots.fill(0);
      const v=(halfY-y-.5)/scale;
      let rx=(.5-halfX)*dx+v*s[4]-s[8],ry=(.5-halfX)*dy+v*s[5]-s[9],rz=(.5-halfX)*dz+v*s[6]-s[10];
      for(let x=0;x<width;x++,k++,rx+=dx,ry+=dy,rz+=dz) {
        const iz=depth[k];
        if(!iz&&!flashlight)continue;
        const u=(x+.5-halfX)/scale, ray=sqrt(1+u*u+v*v);
        const back=pixels[k],ar=back&255,ag=(back>>8)&255,ab=(back>>16)&255;
        let r=ar,g=ag,b=ab;
        const z=iz?1/iz:200,dist=z*ray;
        let lamp=0,scatter=0;
        if(flashlight&&1/ray>inner) {
          const cone=smooth(sat((1/ray-inner)*fall)),q=dist/beamRange;
          scatter=cone*(1-.32*sunlight)*min(10.5,dist*.58);
          if(q<1) {
            const l=x?iz-depth[k-1]:0,h=x+1<width?depth[k+1]-iz:0;
            const t=y?iz-depth[k-width]:0,j=y+1<height?depth[k+width]-iz:0;
            const nx=(abs(l)<abs(h)?l:h)*scale*z,ny=(abs(t)<abs(j)?t:j)*scale*z;
            const nz=1-u*nx+v*ny, incidence=1/(ray*sqrt(nx*nx+ny*ny+nz*nz));
            const fade=1-q*q*q*q;
            lamp=cone*fade*fade*(.35+.65*incidence)*2.5/(1+2.41*q*q);
          }
        }
        if(iz) {
          const col=ink[k],type=tags[k],life=(type&8)!==0;
          const id=min(OPTICAL_STEPS-1,(dist*16)|0),trans=fog[id]*((type&16)?twilight:1),fogAmt=1-trans;
          const wy=eyeY+ry*z,wx=eyeX+rx*z,wz=eyeZ+rz*z;
          if(lamp>0&&torchAt)lamp*=torchAt(wx,wy,wz);
          let irradiance=1,sun=1;
          if(!life) {
            sun=downLight[min(2047,max(0,(-wy*16)|0))];
            const n=(x>>1)*3;
            if(!fullSample&&slots[n]===type&&abs(slots[n+1]-z)<min(.14,z*.018)) {
              irradiance=slots[n+2];
            } else {
              const sx=wx-wy*SLOPE_X,sz=wz-wy*SLOPE_Z;
              let exposure=shadeAt?shadeAt(wx,wy,wz):1;
              // Cast onto terrain, deck, corals and grasses, not onto the
              // caster itself. The penumbra broadens as the gap increases.
              if((type&7)!==6&&exposure>.02) {
                let mask=casters[(floor(sx)&127)+((floor(sz)&127)<<7)];
                while(mask) {
                  const bit=31-Math.clz32(mask&-mask);
                  exposure*=animalShadeAt(shadows[bit],wx,wy,wz);
                  mask&=mask-1;
                }
              }
              let line=0;
              if(wy>-51&&dist<57&&exposure>.02) {
                if(film) {
                  const u=sx*(256*.065),v=sz*(256*.074);
                  const j=((floor(u*.48+driftU)&255)+((floor(v*.48+driftV)&255)<<8))*4;
                  const swell=film[j+2]/255-.5;
                  const du=(film[j]/255-.5)*(.031*256)+swell*(.048*256);
                  const dv=(film[j+1]/255-.5)*(.031*256)+swell*(.048*256);
                  const p=fluxAt(folds,u+du-driftU*.7,v+dv-driftV*.7);
                  const q=fluxAt(folds,.88*u-.54*v-du+driftV*.93,.54*u+.88*v-dv+driftU*.93);
                  line=(.75*p+.56*q+.46*p*q-.42)*(.64+.44*swell);
                } else {
                  const a=sx*26,b=sz*26;
                  const p=folds[((a+flow)&255)+(((b+flow*.82)&255)<<8)];
                  const q=folds[((b*.79-flow*.81)&255)+(((a*.97+flow*.53)&255)<<8)];
                  const shade=patch[((a*.18+flow*.22)&255)+(((b*.18+flow*.25)&255)<<8)];
                  line=max(-.14,(p+.68*q-93)*.00218+(shade-127)*.00122);
                }
                line*=smooth(sat((51+wy)/36))*smooth(sat((57-dist)/38));
              }
              // Indirect light survives even underneath the steel deck.
              irradiance=(.55+.45*sun)*(.4+.6*exposure*(1+line))*reflection;
              if(!fullSample){slots[n]=type;slots[n+1]=z;slots[n+2]=irradiance;}
            }
          }
          const cr=col&255,cg=(col>>8)&255,cb=(col>>16)&255;
          let rr=cr*irradiance*(life?1:redLoss[id]*(.62+.38*sun));
          let gg=cg*irradiance*(life?1:greenLoss[id]);
          let bb=cb*irradiance*(life?1:1.035);
          if(lamp>0) {
            const coat=(type&32)?col>>>24:0;
            const dr=(cr+5+coat*1.1)*lamp*redLoss[id];
            const dg=(cg+5+coat)*lamp*.94*greenLoss[id],db=(cb+5+coat*.92)*lamp*.82;
            rr+=(255-rr)*dr/(255+dr);
            gg+=(255-gg)*dg/(255+dg);
            bb+=(255-bb)*db/(255+db);
          }
          r=ar*fogAmt+trans*rr;g=ag*fogAmt+trans*gg;b=ab*fogAmt+trans*bb;
        }
        pixels[k]=pack(r+scatter*.65,g+scatter*.93,b+scatter);
      }
    }
  }

  // A soft, depth-tested disc. Both the visibility of each grain and
  // the flashlight reaching it are checked in world space. Blending into
  // the existing frame keeps silt behind hull plates and passing fish.
  function mote(pixels,x,y,z,radius,alpha,silt) {
    const d=-(view[2]*x+view[6]*y+view[10]*z+view[14]);
    if(d<(silt?.14:.45)||d>15)return;
    const iz=1/d,u=(view[0]*x+view[4]*y+view[8]*z+view[12])*iz;
    const v=(view[1]*x+view[5]*y+view[9]*z+view[13])*iz;
    const px=halfX+u*scale,py=halfY-v*scale;
    const size=min((silt?.235:.009)*height,max(.89,scale*radius*iz));
    if(px< -size||px>width+size||py< -size||py>height+size)return;
    const cosAngle=1/sqrt(1+u*u+v*v),dist=d/cosAngle;
    if(dist>=15)return;
    const beam=flashlight&&cosAngle>LAMP_EDGE?
      smooth(sat((cosAngle-LAMP_EDGE)*LAMP_FALLOFF))*(sunField?.torchAt?.(x,y,z)??1)/(1+.017*dist*dist):0;
    let r=153,g=212,b=229;
    if(silt) {
      const eddy=patch[(floor((.4*x+.021*y+time*.012)*256)&255)+((floor((.4*z-.031*y-time*.007)*256)&255)<<8)];
      const light=.19+.68*sunlight*(sunField?.shadeAt?.(x,y,z)??1);
      r=seaR+(117-seaR)*light+135*beam;
      g=seaG+(117-seaG)*light+112*beam;
      b=seaB+(92-seaB)*light+66*beam;
      alpha*=(.57+.78*eddy/255)*smooth(sat((15-dist)/10))*smooth(sat((dist-.14)/.73))*(.76+beam*.5);
    } else {
      alpha*=smooth(sat((dist-.45)/.8))*(1-dist/15)*(.61+.39*sunlight+1.48*beam);
    }
    if(alpha<.003)return;
    const x0=max(0,ceil(px-size-.5)),x1=min(width-1,floor(px+size-.5));
    const y0=max(0,ceil(py-size-.5)),y1=min(height-1,floor(py+size-.5));
    const inv=1/(size*size),edge=d/max(.04,radius);
    for(let sy=y0;sy<=y1;sy++) {
      const y2=(sy+.5-py)*(sy+.5-py)*inv;
      for(let sx=x0,k=sy*width+x0;sx<=x1;sx++,k++) {
        if(depth[k]>=iz)continue;
        const rr=(sx+.5-px)*(sx+.5-px)*inv+y2;
        if(rr>=1)continue;
        const a=alpha*smooth(1-rr)*min(1,(1-depth[k]*d)*edge);
        const col=pixels[k],w=silt?1-a:1;
        pixels[k]=pack((col&255)*w+a*r,((col>>8)&255)*w+a*g,((col>>16)&255)*w+a*b);
      }
    }
  }

  function particles(pixels) {
    if(habitat?.silt)for(const p of habitat.silt) {
      if(p.alpha>0)mote(pixels,p.x,p.y,p.z,p.radius,p.alpha,true);
    }
    const lim=min(snow.length/5,(detailed?1100:480)*(habitat?.particles??1));
    const driftX=habitat?.driftX??time*.058,driftZ=habitat?.driftZ??0;
    for(let i=0,k=0;i<lim;i++,k+=5) {
      const phase=.13*time+snow[k+3]*TAU;
      const x=wrap(snow[k]*31+driftX+.08*cos(phase)-eyeX,31)-15.5+eyeX;
      const y=wrap(snow[k+1]*31-time*(.023+.036*snow[k+4])-eyeY,31)-15.5+eyeY;
      const z=wrap(snow[k+2]*31+driftZ+.11*sin(phase)-eyeZ,31)-15.5+eyeZ;
      const alpha=(.17+.43*snow[k+3])*min(1,lim-i);
      mote(pixels,x,y,z,.008+.019*snow[k+4],alpha,false);
    }
  }

  function matter() {
    ctx.save();ctx.globalCompositeOperation='lighter';
    for(const [x,y,d] of bells) {
      if(x<0||x>=width||y<0||y>=height||depth[(y|0)*width+(x|0)]>1/max(.03,d-.9))continue;
      const size=min(width*.65,scale*3.3/d);
      ctx.globalAlpha=.23*fog[min(OPTICAL_STEPS-1,(d*16)|0)];
      ctx.drawImage(glow,x-size*.5,y-size*.5,size,size);
    }
    ctx.globalCompositeOperation='source-over';ctx.globalAlpha=1;
    const radius=sqrt(halfX**2+halfY**2);
    const lens=ctx.createRadialGradient(halfX,halfY,radius*.4,halfX,halfY,radius);
    lens.addColorStop(0,'rgba(1,11,19,0)');lens.addColorStop(1,'rgba(0,8,18,.20)');
    ctx.fillStyle=lens;ctx.fillRect(0,0,width,height);ctx.restore();
  }

  function paint(g,w,h,t,capture) {
    if(disposed)throw new Error('The Pelagic software viewport is disposed.');
    time=t;ctx=g;detailed=capture||quality!=='lite';fullSample=capture||quality==='ultra';
    if(g.canvas.width!==w||g.canvas.height!==h){g.canvas.width=w;g.canvas.height=h;}
    if(w!==width||h!==height) {
      width=w;height=h;halfX=w*.5;halfY=h*.5;
      depth=new Float32Array(w*h);ink=new Uint32Array(w*h);tags=new Uint8Array(w*h);
      sunTiles=new Float32Array(ceil(w/2)*3);
      cached=null;
    }
    view=camera.getViewMatrix(true).m;world=camera.getWorldMatrix().m;
    eyeX=world[12];eyeY=world[13];eyeZ=world[14];
    scale=(camera.fovMode===B.Camera.FOVMODE_HORIZONTAL_FIXED?halfX:halfY)/tan(camera.fov*.5);
    optics();
    waterColumn();
    const image=ctx.getImageData(0,0,width,height);
    const pixels=new Uint32Array(image.data.buffer);
    triangles=tested=0;
    const sig=collect();
    let still=frame>0&&scale===priorFov&&sig===priorSig;
    for(let i=0;i<16;i++)if(previous[i]!==view[i]){still=false;break;}
    if(!still)cached=null;
    priorFov=scale;priorSig=sig;previous.set(view);
    if(cached) {
      depth.set(cached.depth);ink.set(cached.ink);tags.set(cached.tags);
      triangles=cached.triangles;tested=cached.tested;
    } else {
      depth.fill(0);
      for(const mesh of surface)draw(mesh);
      substrate();
      if(still&&!capture)cached={depth:depth.slice(),ink:ink.slice(),tags:tags.slice(),triangles,tested};
    }
    for(const mesh of schools)draw(mesh);
    waterLight(pixels);
    if(jellies.length) {
      const raw=ink;ink=pixels;
      for(const mesh of jellies)draw(mesh);
      ink=raw;
    }
    particles(pixels);
    ctx.putImageData(image,0,0);
    matter();frame++;previousTime=t;
  }

  function render(t=previousTime) {
    const start=performance.now();
    const w=max(1,canvas.clientWidth||initialWidth||960),h=max(1,canvas.clientHeight||initialHeight||540);
    const [rw,rh,budget]=RANGES[quality],dpr=min(2,globalThis.devicePixelRatio||1);
    // Keep the same pixel budget on portrait screens without reducing the
    // narrow axis to half resolution simply because the phone is vertical.
    const factor=min(dpr,rw/max(w,h),rh/min(w,h),sqrt(budget/(w*h)))*resScale;
    paint(display,max(1,Math.round(w*factor)),max(1,Math.round(h*factor)),t,false);
    avgTime=avgTime*.86+(performance.now()-start)*.14;
    if(quality!=='ultra'&&frame%18===0) {
      if(avgTime>104&&resScale>.68)resScale=max(.68,resScale-.12);
      else if(avgTime<43&&resScale<1)resScale=min(1,resScale+.08);
    }
  }

  return {
    render,
    setFlashlight(on){flashlight=!!on;},
    setQuality(mode) {
      quality=mode==='ultra'?'ultra':mode==='lite'||mode==='low'?'lite':'high';
      cached=null;resScale=1;
    },
    capture(w=2048,h=1080,t=previousTime) {
      w=floor(w);h=floor(h);
      if(!(w>0&&h>0&&w<=8192&&h<=8192&&w*h<=16777216))throw new RangeError('Invalid photo size.');
      const out=newCanvas(w,h);
      paint(context(out),w,h,t,true);
      cached=null;
      return out;
    },
    get stats() {
      return {frame,width,height,triangles,tested,quality,flashlight,ms:Math.round(avgTime),cached:!!cached};
    },
    dispose() {
      disposed=true;cached=sky=skyBuffer=maps=null;
      depth=ink=tags=mask=vertices=sunTiles=null;
      film=folds=patch=sunField=habitat=null;
      surface.length=schools.length=jellies.length=bells.length=0;
    }
  };
}
