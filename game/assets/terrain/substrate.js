/**
 * Repeating, analytical material fields for Pelagic. A texture coordinate
 * represents metres of matter, not a rectangular decal. All four channels are
 * data: signed tangent slopes, diffuse variation, and a material-specific mask.
 * The exact same samples are passed to the software renderer and WebGL.
 */
const N = 512, SIZE = N*N, MASK = N-1, TAU = Math.PI*2;
const {sin,cos,abs,floor,sqrt,min,max,exp} = Math;
const saturate = value => min(1,max(0,value));
const smooth = t => t*t*(3-2*t);
const ramp = (l,h,t) => smooth(saturate((t-l)/(h-l)));
function seedSource(s) {
  return () => {
    s = (Math.imul(s,1664525)+1013904223) >>> 0;
    return s / 4294967296;
  };
}

// Interpolate in the closed periodic domain, so the slopes also join.
function field(rnd,w,h=w) {
  const salt=Float32Array.from({length:w*h},() => rnd()-.5);
  const data=new Float32Array(SIZE);
  for(let y=0;y<N;y++) {
    const v=y*h/N, ya=floor(v), yy=smooth(v-ya), yb=(ya+1)%h;
    for(let x=0;x<N;x++) {
      const u=x*w/N, xa=floor(u), xx=smooth(u-xa), xb=(xa+1)%w;
      const a=salt[ya*w+xa], b=salt[yb*w+xa];
      data[y*N+x]=(a+(salt[ya*w+xb]-a)*xx)*(1-yy)+(b+(salt[yb*w+xb]-b)*xx)*yy;
    }
  }
  return data;
}

function pack(height, shade, mask, scale) {
  const data=new Uint8Array(SIZE*4);
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){
    const i=y*N+x,j=i*4;
    const sx=height[y*N+((x-1)&MASK)]-height[y*N+((x+1)&MASK)];
    const sy=height[((y-1)&MASK)*N+x]-height[((y+1)&MASK)*N+x];
    data[j]=255*saturate(.502+scale*sx);
    data[j+1]=255*saturate(.502+scale*sy);
    data[j+2]=255*saturate(shade[i]);
    data[j+3]=255*saturate(mask[i]);
  }
  return data;
}

let shared;
export function substrate() {
  if(shared)return shared;
  const rnd=seedSource(0x6ba97c45);
  const h=new Float32Array(SIZE), b=new Float32Array(SIZE), a=new Float32Array(SIZE);
  const n4=field(rnd,4),n8=field(rnd,8),n16=field(rnd,16),n32=field(rnd,32);
  const n64=field(rnd,64),n128=field(rnd,128),n256=field(rnd,256);
  const fleck=field(rnd,78,12), streak=field(rnd,135,9);

  // Weathering in limestone follows hairline fissures across several beds.
  for(let i=0;i<SIZE;i++) {
    const strata=n4[i]*.61+n8[i]*.44+n16[i]*.33+n32[i]*.17+n64[i]*.09;
    const fracture=exp(-81*abs(strata+.08*n128[i]+.02*n256[i]));
    const surface=n8[i]*.46+n16[i]*.31+n32[i]*.31+n64[i]*.23+n128[i]*.18+n256[i]*.12;
    const pit=ramp(.21,.37,n128[i]+.34*n32[i]+.28*n256[i]);
    const grit=rnd()-.5;
    h[i]=strata+surface*.72-fracture*.126-pit*.21+grit*.061;
    b[i]=.52+surface*.68+grit*.13-.26*fracture-.20*pit;
    a[i]=.54+strata*.82-.13*fracture+surface*.35;
  }
  const data=pack(h,b,a,1.17);

  // Asymmetric ripples: compact shadow on the lee face; long stoss face.
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){
    const i=y*N+x,u=x/N,v=y/N;
    const drift=.44*sin(TAU*(2*u+v)+.9*n4[i])+.36*cos(TAU*(u-2*v))+.39*n4[i]+.13*n8[i];
    const wave=(v*11+drift)*TAU;
    const crest=sin(wave-.55*cos(wave));
    const wind=sin(wave*2+.74*n16[i])*.12;
    const speck=rnd()-.5;
    const grit=speck*.12+n256[i]*.093+n128[i]*.07;
    const shell=ramp(.335,.39,n128[i]+.22*n256[i]);
    h[i]=.27*crest+.105*wind+.39*grit+.084*shell+.057*n64[i];
    b[i]=.51+.096*crest+wind*.22+n8[i]*.07+n16[i]*.09+n64[i]*.1+grit*1.61+shell*.18;
    a[i]=.47+.43*crest+.2*grit+.13*n32[i];
  }
  const sand=pack(h,b,a,1.81);

  // Reef framework: radial septa, pale corallite lip and recessed mouth.
  const cells=27, sx=new Float32Array(cells*cells), sy=sx.slice();
  for(let i=0;i<sx.length;i++) { sx[i]=.22+.56*rnd(); sy[i]=.25+.50*rnd(); }
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){
    const i=y*N+x, u=x/N*cells+.3*n8[i]+.14*n32[i],v=y/N*cells+.23*n16[i]+.18*n8[i];
    let best=99,dx=0,dy=0;
    for(let k=floor(v)-1;k<=floor(v)+1;k++)for(let j=floor(u)-1;j<=floor(u)+1;j++){
      const ix=((k+cells)%cells)*cells+((j+cells)%cells);
      const ax=u-j-sx[ix],ay=v-k-sy[ix],d=ax*ax+ay*ay;
      if(d<best){ best=d;dx=ax;dy=ay; }
    }
    const d=sqrt(best),septa=sin(Math.atan2(dy,dx)*11);
    const lip=exp(-76*(d-.279)**2), mouth=exp(-96*best), grit=rnd()-.5;
    h[i]=.24*lip-.17*mouth+.038*septa*lip+n32[i]*.28+n128[i]*.17+.053*grit;
    b[i]=.49+.165*lip+.092*septa*lip-.35*mouth+.09*grit+.19*n32[i]+.22*n128[i];
    a[i]=.43+.20*septa*lip+.35*lip-.29*mouth+n16[i]*.39+n64[i]*.22;
  }
  const coral=pack(h,b,a,.95);

  // Enamel breaks into iron oxide islands; runnels accumulate below them.
  for(let i=0;i<SIZE;i++){
    const grit=rnd()-.5;
    const coat=.58*n8[i]+.41*n16[i]+.34*n32[i]+.42*fleck[i]+.22*n64[i]+.12*n128[i]+.066*grit;
    const chip=ramp(-.088,.014,coat);
    const bleed=ramp(.06,.46,streak[i]+n16[i]*.35);
    const oxide=ramp(.02,.16,coat+.21*n128[i]+.12*n256[i]);
    const edge=exp(-35*abs(coat+.015));
    h[i]=.05*grit-.18*chip+.04*edge+n32[i]*.13+n128[i]*.13+n256[i]*.1*chip;
    b[i]=.62+fleck[i]*.16+n16[i]*.15+n64[i]*.16-.21*chip-.16*bleed-.27*edge+.16*grit+n256[i]*.16;
    a[i]=.19+.20*bleed+.29*chip+.34*oxide+n32[i]*.21+n128[i]*.12;
  }
  const rust=pack(h,b,a,1.0);
  shared={width:N,height:N,data,sand,coral,rust};
  return shared;
}
