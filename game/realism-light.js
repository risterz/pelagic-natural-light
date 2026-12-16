// Sun-space visibility for Pelagic. World coordinates are right-handed metres.
const SUN_X = -.419224 / .878374, SUN_Z = -.229575 / .878374;
const N = 512;
const { min, max, floor, abs, sqrt, sin, cos, hypot } = Math;
const clamp01 = x => min(1, max(0, x));
const smooth = x => (x = clamp01(x), x*x*(3 - 2*x));

// Each channel is a separate orthographic chart facing the refracted sun.
// Heights increase toward the sun. Zero means unobstructed sky, not a floor.
const charts = [
  {x:-10, z:-59, w:60, h:42, low:-43, span:46, match:/^The wreck \/ cargo hold/},
  {x:160, z:-260, w:86, h:74, low:-79, span:48, match:/^Glass Caverns \/ (vaulted reef|fractured face)/},
  {x:-93, z:1, w:44, h:46, low:-37, span:40, match:/^Sunlit Reef \/ limestone gate/},
  {x:2, z:-352, w:98, h:96, low:-128, span:72, match:/^Smoker Fields \/ black sulphide spires/}
];

// Project the actual triangles, not the expanded navigation boxes. The open
// cargo hatch, breach, tunnel mouths and spaces between plates stay open.
function raster(mesh, channel, map) {
  const chart = charts[channel], pos = mesh.getVerticesData('position'), ix = mesh.getIndices();
  if (!pos || !ix) return;
  const uvh = new Float32Array(pos.length);
  for (let j=0; j<pos.length; j+=3) {
    uvh[j] = (pos[j] - pos[j+1]*SUN_X - chart.x) * (N/chart.w) - .5;
    uvh[j+1] = (pos[j+2] - pos[j+1]*SUN_Z - chart.z) * (N/chart.h) - .5;
    uvh[j+2] = 1 + 254*clamp01((pos[j+1] - chart.low) / chart.span);
  }
  for (let i=0; i<ix.length; i+=3) {
    const a=3*ix[i], b=3*ix[i+1], c=3*ix[i+2];
    const ax=uvh[a], ay=uvh[a+1], bx=uvh[b], by=uvh[b+1], cx=uvh[c], cy=uvh[c+1];
    const x0=max(0,Math.ceil(min(ax,bx,cx))), x1=min(N-1,floor(max(ax,bx,cx)));
    const y0=max(0,Math.ceil(min(ay,by,cy))), y1=min(N-1,floor(max(ay,by,cy)));
    if (x0>x1 || y0>y1) continue;
    const det=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy);
    if (abs(det)<1e-6) continue;
    const ux=(by-cy)/det, uy=(cx-bx)/det, vx=(cy-ay)/det, vy=(ax-cx)/det;
    const dz1=uvh[a+2]-uvh[c+2], dz2=uvh[b+2]-uvh[c+2];
    let u0=ux*(x0-cx)+uy*(y0-cy), v0=vx*(x0-cx)+vy*(y0-cy);
    for(let y=y0; y<=y1; ++y, u0+=uy, v0+=vy) {
      for(let x=x0, k=4*(y*N+x0)+channel, u=u0, v=v0; x<=x1; ++x,k+=4,u+=ux,v+=vx) {
        if (u<-.0001 || v<-.0001 || u+v>1.0001) continue;
        const h=(uvh[c+2]+u*dz1+v*dz2+.5)|0;
        if(h>map[k]) map[k]=h;
      }
    }
  }
}

// The four channels occupy overlapping texture coordinates but disjoint
// projected world regions. Two altitude strata can share one sun ray.
function chartAt(x,z) {
  if (z < -180) return x>140 ? 1 : 3;
  return x < -28 ? 2 : 0;
}

export function animalShadeAt(shadow, x, y, z) {
  const h=shadow.y-y;
  if (h<=.08 || h>=18) return 1;
  const dx=x-shadow.x+h*SUN_X, dz=z-shadow.z+h*SUN_Z;
  const penumbra=.07+.085*h;
  const u=(dx*shadow.fz-dz*shadow.fx)/(shadow.width+penumbra);
  const v=(dx*shadow.fx+dz*shadow.fz)/(shadow.length+penumbra);
  const r=u*u+v*v;
  if(r>=1) return 1;
  return 1-shadow.opacity*(1-smooth((r-.04)/.96))*(1-smooth(h/18))/(1+.14*h);
}

// A lamp ray is measured in the ship's own axes. The visible metal itself
// receives light; fragments and backscatter beyond the steel do not.
const C=cos(.34), S=sin(.34);
export function lampVisibility(eye,x,y,z) {
  if (eye.x < -56 || eye.x > 126 || eye.z < -112 || eye.z > 52) return 1;
  const ex=(eye.x-35)*C+(eye.z+30)*S, ez=(eye.z+30)*C-(eye.x-35)*S;
  const dx=(x-eye.x)*C+(z-eye.z)*S, dz=(z-eye.z)*C-(x-eye.x)*S, dy=y-eye.y;
  if (abs(dy)>.0001) {
    const t=(-29-eye.y)/dy;
    if(t>0 && t<1 && abs((1-t)*dy)>.12) {
      const u=ex+t*dx, v=abs(ez+t*dz);
      if (u>=-14 && u<=12 && v<5.28 && !(u>1 && u<7 && v<2.55)) return 0;
    }
  }
  if(abs(dz)>.0001) for(let side=-1; side<=1; side+=2) {
    const t=(5.23*side-ez)/dz;
    if(t<=0 || t>=1 || abs((1-t)*dz)<.17) continue;
    const u=ex+t*dx, h=eye.y+37+t*dy;
    if(u< -14 || u>7 || h<.3 || h>8) continue;
    if (side<0 || u<1 || u>7 || h<1.49 || h>6.86) return 0;
  }
  return 1;
}

const bodies = [
  ['hawksbill', .63, .9, .88],
  ['manta', 2.95, 1.48, .90],
  ['bluespotted-ray', .33, .41, .72],
  ['short-tail-stingray', .88, .79, .82],
  ['whale-shark', 1.37, 5.1, .89],
  ['whitetip-reef-shark', .25, .87, .67]
];

export function createOptics(film) {
  const map=new Uint8Array(4*N*N), shadows=[];
  let eye={x:0,y:0,z:0};
  function shadeAt(x,y,z) {
    const sx=x-y*SUN_X, sz=z-y*SUN_Z, channel=chartAt(sx,sz), chart=charts[channel];
    const u=(sx-chart.x)/chart.w, v=(sz-chart.z)/chart.h;
    if(u<0 || u>=1 || v<0 || v>=1) return 1;
    const code=map[4*(floor(v*N)*N+floor(u*N))+channel];
    if(!code) return 1;
    const h=chart.low + (code-1)*chart.span/254 - y;
    return 1-.985*smooth((h-.18)/.31);
  }
  function setWorld(environment,animals) {
    map.fill(0);
    for (const mesh of environment?.meshes || []) {
      const channel=charts.findIndex(chart=>chart.match.test(mesh.name));
      if (channel!==-1) raster(mesh,channel,map);
    }
    shadows.length=0;
    for(const [id,width,length,opacity] of bodies) {
      const spec=animals?.specimens?.find(s=>s.id===id);
      if(spec) shadows.push({id,spec,x:0,y:0,z:0,fx:0,fz:1,width,length,opacity});
    }
  }
  function update(t,camera) {
    eye=camera.position;
    for (const a of shadows) {
      const node=a.spec.object, pos=a.spec.points?.[0] || node.position, q=node.rotationQuaternion;
      a.x=pos.x; a.y=pos.y; a.z=pos.z;
      if (q) {
        const fx=2*(q.x*q.z+q.w*q.y), fz=1-2*(q.x*q.x+q.y*q.y);
        const inv=1/(sqrt(fx*fx+fz*fz)||1);
        a.fx=fx*inv; a.fz=fz*inv;
      }
      if (a.id==='hawksbill') a.width=.61+.08*sin(1.58*t+.38*sin(.71*t)+1.35);
      if (a.id==='manta') a.width=2.98-.30*sin(1.97*t+.18*sin(.58*t))**2;
    }
  }
  const torchAt=(x,y,z)=>lampVisibility(eye,x,y,z);
  return {map, size:N, film, shadows, shadeAt, torchAt, setWorld, update};
}
