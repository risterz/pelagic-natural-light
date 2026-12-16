// Pelagic • the light field is shared by the seabed, all swimming species and
// the apparent surface. No environment maps or remote assets are required.
import {createOptics} from './realism-light.js';
import {echoClarity} from './outer-echo.js';
import {createWaterAudio} from './realism-sound.js';
export {createWaterAudio};
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const lerp = (a, b, t) => a + (b - a) * t;
function smoothstep(x, a, b) {
  const k = clamp((x - a) / (b - a), 0, 1);
  return k * k * (3 - 2 * k);
}
function sequence(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

// Project a continuous, periodic wave field through a plane of water.
// RG: surface slope, B: swell, A: flux density. Nine sub-rays per texel
// are splatted into the receiving plane to form narrow, branching caustics.
let waveData;
function makeWaveData() {
  if(waveData) return waveData;
  const n = 256, random = sequence(0xa2f9c7);
  const height = new Float32Array(n*n);
  const field = new Float32Array(n*n);
  const rays = new Float32Array(n*n);
  const table = Float32Array.from({length: n}, (_, i) => Math.sin(2*Math.PI*i/n));
  let amplitude = .77;
  for (const k of [2, 4, 7, 12, 21, 32, 53]) {
    for (let j=0; j<7; ++j) {
      const angle = (j + random()) * Math.PI / 7;
      const len = k * (.8 + random() * .37);
      const fx = Math.round(Math.cos(angle) * len);
      const fy = Math.round(Math.sin(angle) * len);
      const p = Math.floor(random()*n);
      const a = amplitude * (.55 + random()*.45);
      for(let y=0; y<n; ++y) {
        const d = p + fy*y;
        for (let x=0; x<n; ++x) {
          const v = table[(d + x*fx) & 255] * a;
          height[n*y+x] += v;
          if(k<=12) field[n*y+x] += v;
        }
      }
    }
    amplitude *= .52;
  }
  const index = (x,y) => (x & 255) + ((y & 255) << 8);
  const sx = new Float32Array(n*n), sz = new Float32Array(n*n);
  const packed = new Uint8Array(n*n*4);
  const byte = a => clamp(127.5 + a, 0, 255);
  for(let y=0; y<n; ++y) {
    for(let x=0; x<n; ++x) {
      const i = index(x,y), l = index(x-1,y), r = index(x+1,y);
      const d = index(x,y-1), u = index(x,y+1);
      sx[i] = 58 * (field[r]-field[l]);
      sz[i] = 58 * (field[u]-field[d]);
      packed[i*4] = byte(285 * (height[r]-height[l]));
      packed[i*4+1] = byte(285 * (height[u]-height[d]));
      packed[i*4+2] = byte(height[i] * 47);
    }
  }
  for(let i=0; i<n*3; ++i) {
    const v = i/3, y = v|0, b = v-y;
    for(let j=0; j<n*3; ++j) {
      const u = j/3, x = u|0, a = u-x;
      const p = index(x,y), q = index(x+1,y), r = index(x,y+1), s = index(x+1,y+1);
      const rx = u + lerp(lerp(sx[p],sx[q],a),lerp(sx[r],sx[s],a),b);
      const rz = v + lerp(lerp(sz[p],sz[q],a),lerp(sz[r],sz[s],a),b);
      const dx = Math.floor(rx), dz = Math.floor(rz);
      const tx = rx-dx, tz = rz-dz;
      rays[index(dx, dz)] += (1-tx)*(1-tz);
      rays[index(dx+1, dz)] += tx*(1-tz);
      rays[index(dx, dz+1)] += (1-tx)*tz;
      rays[index(dx+1, dz+1)] += tx*tz;
    }
  }
  for (let i=0; i<rays.length; ++i) packed[4*i+3] = Math.min(255,rays[i]*9);
  return waveData=packed;
}
function makeWaveField(B,scene) {
  const tex = B.RawTexture.CreateRGBATexture(makeWaveData(),256,256,scene,true,false,B.Texture.TRILINEAR_SAMPLINGMODE);
  tex.wrapU = tex.wrapV = B.Texture.WRAP_ADDRESSMODE;
  tex.anisotropicFilteringLevel = 4;
  tex.gammaSpace = false;
  tex.name = 'Refraction • wave slopes, displacement, flux';
  return tex;
}

// Clip the near field of the on-axis light in the wreck's own frame.
// All opaque fragments, including the curved bow and cave geometry, also
// clip the beam at exactly their visible depth in wVolume().
const hullGate = /* glsl */`
float wLampGate(vec3 p) {
  if (wEye.x < -56. || wEye.x > 126. || wEye.z < -112. || wEye.z > 52.) return 1.;
  mat2 ship=mat2(.94275467,-.33348709,.33348709,.94275467);
  vec2 e=ship*(wEye.xz-vec2(35.,-30.));
  vec2 d=ship*(p.xz-wEye.xz);
  float dy=p.y-wEye.y;
  if (abs(dy)>.0001) {
    float t=(-29.-wEye.y)/dy;
    if (t>0. && t<1. && abs((1.-t)*dy)>.12) {
      vec2 hit=e+t*d;
      if (hit.x>=-14. && hit.x<=12. && abs(hit.y)<5.28 &&
           !(hit.x>1. && hit.x<7. && abs(hit.y)<2.55)) return 0.;
    }
  }
  if(abs(d.y)>.0001) for (int k=0; k<2; ++k) {
    float side=k==0 ? -1. : 1.;
    float t=(5.23*side-e.y)/d.y;
    if(t<=0. || t>=1. || abs((1.-t)*d.y)<.17) continue;
    float u=e.x+t*d.x,h=wEye.y+37.+t*dy;
    if(u< -14. || u>7. || h<.3 || h>8.) continue;
    if (side<0. || u<1. || u>7. || h<1.49 || h>6.86) return 0.;
  }
  return 1.;
}
`;

// Statically projected sunlight plus six animated penumbras. No offscreen
// framebuffer or depth-texture extension is required by the mobile path.
const shadowField = /* glsl */`
uniform sampler2D wRoof;
uniform vec4 wActor0,wActor1,wActor2,wActor3,wActor4,wActor5;
uniform vec4 wSpread0,wSpread1,wSpread2,wSpread3,wSpread4,wSpread5;
uniform float wReceive;
float wDepthTap(vec2 uv, vec4 channel, float y, vec2 rangeY) {
  float code=dot(texture2D(wRoof,uv),channel)*255.;
  float blocker=rangeY.x+(code-1.)*rangeY.y/254.;
  return step(.5,code)*smoothstep(.18,.49,blocker-y);
}
float wSunGate(vec3 p) {
  vec2 s=p.xz-p.y*(wSun.xz/wSun.y);
  vec2 uv, rangeY; vec4 channel;
  if(s.y< -180.) {
    if(s.x>140.) {
      uv=(s-vec2(160.,-260.))/vec2(86.,74.);
      channel=vec4(0.,1.,0.,0.);rangeY=vec2(-79.,48.);
    } else {
      uv=(s-vec2(2.,-352.))/vec2(98.,96.);
      channel=vec4(0.,0.,0.,1.);rangeY=vec2(-128.,72.);
    }
  } else if(s.x< -28.) {
    uv=(s-vec2(-93.,1.))/vec2(44.,46.);
    channel=vec4(0.,0.,1.,0.);rangeY=vec2(-37.,40.);
  } else {
    uv=(s-vec2(-10.,-59.))/vec2(60.,42.);
    channel=vec4(1.,0.,0.,0.);rangeY=vec2(-43.,46.);
  }
  if(any(lessThan(uv,vec2(0.)))||any(greaterThanEqual(uv,vec2(1.))))return 1.;
  if(wFrame.y<.5) return 1.-.985*wDepthTap(uv,channel,p.y,rangeY);
  // Percentage-closer filtering softens only the shadow boundary; filtering
  // the stored height instead would reintroduce light below thin decking.
  vec2 pixel=uv*512.-.5;
  vec2 f=fract(pixel);
  vec2 xy=(floor(pixel)+.5)/512.;
  vec2 e=vec2(1./512.,0.);
  float top=mix(wDepthTap(xy,channel,p.y,rangeY),wDepthTap(xy+e,channel,p.y,rangeY),f.x);
  float bottom=mix(wDepthTap(xy+e.yx,channel,p.y,rangeY),wDepthTap(xy+e.xx,channel,p.y,rangeY),f.x);
  return 1.-.985*mix(top,bottom,f.y);
}
float wShadow(vec3 p,vec4 caster,vec4 axis) {
  float h=caster.y-p.y;
  if(caster.w<=0. || h<=.08 || h>=18.) return 1.;
  vec2 d=p.xz-caster.xz+h*(wSun.xz/wSun.y);
  vec2 q=vec2(dot(d,vec2(axis.y,-axis.x)),dot(d,axis.xy))/(axis.zw+.07+.085*h);
  float cover=1.-smoothstep(.04,1.,dot(q,q));
  return 1.-caster.w*cover*(1.-smoothstep(0.,18.,h))/(1.+.14*h);
}
float wAnimalShade(vec3 p) {
  if(wReceive<.5) return 1.;
  return wShadow(p,wActor0,wSpread0)*wShadow(p,wActor1,wSpread1)
       * wShadow(p,wActor2,wSpread2)*wShadow(p,wActor3,wSpread3)
       * wShadow(p,wActor4,wSpread4)*wShadow(p,wActor5,wSpread5);
}
`;

const opticalField = /* glsl */`
uniform sampler2D wFilm;
uniform vec3 wEye;
uniform vec4 wFrame, wFog, wTorch, wFlow;
uniform vec2 wClimate;
const vec3 wSun = vec3(-0.419224, 0.878374, -0.229575);
${hullGate}
float wGrain() {
  return fract(52.982 * fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))) - .5;
}
float wBeam(vec3 ray, float dist) {
  float facing = dot(ray, wTorch.xyz);
  float lobe = smoothstep(.927184, .989, facing);
  return wTorch.w * lobe * (.71 + .29 * smoothstep(.98,1.,facing))
       * (1. - smoothstep(41.+12.*wFlow.w,65.+22.*wFlow.w,dist));
}
vec3 wHaze(vec3 ray) {
  float sky = smoothstep(-.16,.94,ray.y);
  float sun = max(0.,dot(ray,wSun));
  vec3 hue = wFog.rgb * (1. + min(0.,ray.y) * .61);
  hue += sky * wFog.rgb * vec3(.9,.49,.32);
  hue += wFrame.w * vec3(.068,.138,.127) * pow(sun,4.);
  return hue;
}
// Light shafts are sampled *along* the viewing ray, clipped by the visible
// fragment and by the waterline. No billboards intersect passing animals.
vec3 wVolume(vec3 ray, float span) {
  float d = min(span, min(54., max(.01,-wEye.y) / max(.00001,ray.y)));
  float sun = max(0.,dot(ray,wSun));
  float scatter = (1. - exp(-.055*d)) * wFrame.w;
  vec3 along = vec3(0.);
  if (wFrame.y > .5) {
    vec2 origin = wEye.xz - wEye.y * (wSun.xz/wSun.y);
    vec2 stepDir = ray.xz - ray.y * (wSun.xz/wSun.y);
    vec2 drift = vec2(.0031,-.0014) * wFrame.x;
    float sum = 0.;
    for(int i=0; i<5; ++i) {
      float s = (float(i)+.5) * .2;
      vec2 p = (origin + stepDir * d * s*s) * vec2(.018,.022);
      float fold = texture2D(wFilm,p+drift).b;
      sum += smoothstep(.47,.91,fold) * (1.12-.24*s);
    }
    along = vec3(.51,.92,1.) * sum * scatter * (.011+.018*sun*sun);
    // A narrow forward-scattering lobe follows the sun's projected direction.
    // The emitter pattern advects with the swell, not with screen coordinates.
    vec2 fan = stepDir * inversesqrt(.0015+dot(stepDir,stepDir));
    vec2 emitter = origin*.014 + drift*1.75;
    float beam = smoothstep(.34,.91,texture2D(wFilm,fan*1.29+emitter).b);
    float glint = texture2D(wFilm,fan*3.88-.52*emitter).b;
    float striae = beam * (.24 + .83*glint) * smoothstep(-.94,-.13,ray.y);
    along += vec3(.53,.87,.94) * striae * scatter * (.117+.176*sun*sun);
  }
  float bloom = wBeam(ray,0.) * (1.-exp(-.087*span));
  return along + vec3(.032,.047,.044) * bloom;
}
`;

export const waterGLSL = opticalField + shadowField + /* glsl */`
float wCaustic(vec3 p) {
  vec2 uv = (p.xz - p.y * (wSun.xz/wSun.y)) * vec2(.065,.074);
  vec2 drift = wFrame.x * vec2(.0081,-.0057);
  vec3 swell = texture2D(wFilm,uv * .48 + drift).rgb - .5;
  vec2 disturb = swell.rg * .031 + swell.bb * .048;
  float a = texture2D(wFilm,uv + disturb - drift*.7).a;
  float b = texture2D(wFilm,mat2(.88,.54,-.54,.88)*uv - disturb + drift.yx*.93).a;
  return (.75*a+.56*b+.46*a*b-.42) * (.64+.44*swell.b);
}
// Energy stays inside the directional lobe. Rough tissue spreads the
// reflection and lowers its peak; a wet iris or lip gets a local glint.
float wSkinLobe(float cosine, float roughness) {
  float a = .19 + .64 * roughness * roughness;
  float a2 = a*a;
  float q = max(.001, 1. + (a2-1.)*cosine*cosine);
  float peak = a2/q;
  return peak*peak * (1.-.68*roughness);
}
vec3 wShadeMaterial(vec3 albedoSRGB, vec3 normalWorld, vec3 posWorld,
                    float roughness, float occlusion, vec3 emissionSRGB, vec3 optics) {
  vec3 delta = posWorld - wEye;
  float dist = max(.001,length(delta));
  vec3 ray = delta/dist;
  vec3 n = normalWorld * inversesqrt(max(.000001,dot(normalWorld,normalWorld)));
  float depth = max(.0,-posWorld.y);
  float ao = clamp(occlusion,.0,1.);
  float rough = clamp(roughness,.0,1.);
  float mu = max(0.,dot(n,wSun));
  float nv = max(0.,-dot(ray,n));
  float cone = wBeam(ray,dist) / (1. + mix(.0023,.0013,wFlow.w)*dist*dist);
  if(cone>.0001) cone*=wLampGate(posWorld);
  float shelter=wSunGate(posWorld);
  float sunVisibility=shelter*wAnimalShade(posWorld);
  float energy = exp(-depth * .018);
  float caustic = wCaustic(posWorld) * (1. - smoothstep(15.,51.,depth))
                 * (1. - smoothstep(19.,57.,dist));
  vec3 ambient = mix(vec3(.225,.34,.41), vec3(.48,.58,.66), n.y * .5 + .5);
  ambient *= (.18+.82*energy) * (.26+.74*ao) * mix(.52,1.,shelter);
  vec3 sunColor = vec3(.98,.99,1.) * exp(-depth * vec3(.035,.016,.014));
  float sunlight = (.025 + .71*mu) * (.49+.51*ao) * (1.+caustic);
  vec3 direct = sunColor * sunlight * sunVisibility;
  vec3 tissue = max(vec3(0.),albedoSRGB);
  vec3 halfVec = wSun-ray;
  halfVec *= inversesqrt(max(.00001,dot(halfVec,halfVec)));
  float ns = max(0.,dot(n,halfVec));
  float rim = 1.-nv;
  float fresnel = rim*rim*rim;
  float spec = pow(ns, mix(120.,9.,rough)) * (.31-.26*rough) * mu;
  vec3 sheen = (.17-.105*rough)*fresnel*ambient + spec*sunColor * (1.+caustic) * sunVisibility;
  // Recover subtle hull detail on the continental shelf without lifting the
  // black point in the trench or bleaching the shallower coral colonies.
  float shelfExposure = 1. + .195*smoothstep(14.,26.,depth)*(1.-smoothstep(43.,63.,depth));
  // Dim reflected daylight, not the diver's beam or bioluminescence.
  vec3 color = (tissue * (ambient+direct) + sheen) * shelfExposure * (1.-wClimate.x);
  vec3 back = vec3(1.,.96,.905)*cone*(.38+.62*nv) * (.68+.32*ao);
  // The warm path is local and cannot recover red lost over a long swim.
  vec3 lampSpectrum=vec3(1.34,1.17,1.08)*exp(-dist*vec3(.036,.009,.004));
  color += (tissue * lampSpectrum + .02 + pow(nv,30.) * (.16-.13*rough)) * back;
  if (optics.x > .001 || optics.z > .001) {
    // A film of water has a lower Fresnel reflectance underwater than in
    // air. Keep the lobe mostly neutral and out of cavities and shadows.
    float wet = optics.x * (.26+.74*ao);
    float lampLobe = wSkinLobe(nv,rough) * nv;
    float sunLobe = wSkinLobe(ns,rough) * mu;
    color += wet * (.37 * lampLobe * lampSpectrum * cone
      + .38 * sunLobe * sunColor * (1.+caustic) * sunVisibility);
    // One broad forward lobe fakes subsurface travel in thin tissue. It
    // needs a light behind it and is absent from deep creases and eyes.
    float thin = optics.z * smoothstep(.17,.37,rough) * ao*ao;
    float grazing = .19+.81*fresnel;
    float rear = max(0.,-dot(n,wSun)) * smoothstep(-.10,.86,dot(ray,wSun));
    vec3 through = mix(tissue,vec3(.67,.79,.80),.28);
    color += through * sunColor * (thin * .33 * rear * grazing * sunVisibility);
    color += through * lampSpectrum * (thin * .055 * cone * nv * rim);
  }
  color += max(emissionSRGB,vec3(0.));
  color *= exp(-dist * vec3(.021,.0054,.0028));
  // Gentle shoulder keeps shell highlights and nearby torch-lit skin detailed.
  vec3 over = max(color - vec3(.74),vec3(0.));
  color = min(color,vec3(.74)) + over / (1. + 3.85*over);
  float optical = wFog.w * dist;
  float trans = exp(-optical * optical);
  color = mix(wHaze(ray), color, trans);
  return color + wVolume(ray,dist) + wGrain() / 255.;
}
vec3 waterShadeGlow(vec3 albedoSRGB, vec3 normalWorld, vec3 posWorld,
                    float roughness, float occlusion, vec3 emissionSRGB) {
  return wShadeMaterial(albedoSRGB,normalWorld,posWorld,roughness,occlusion,emissionSRGB,vec3(0.));
}
vec3 waterShadeMonster(vec3 albedoSRGB, vec3 normalWorld, vec3 posWorld,
                       float roughness, float occlusion, vec3 emissionSRGB, vec3 optics) {
  vec3 n=normalWorld*inversesqrt(max(.000001,dot(normalWorld,normalWorld)));
  // The browser uses WebGL2; a GLES2 shader probe can still compile the
  // same source and exercise the directional response without derivatives.
#if __VERSION__ >= 300
  vec3 px=dFdx(posWorld),py=dFdy(posWorld);
  vec3 gx=cross(py,n),gy=cross(n,px);
  float det=dot(px,gx);
  float h=dot(albedoSRGB,vec3(.25,.61,.14));
  vec3 slope=(gx*dFdx(h)+gy*dFdy(h))*sign(det)/max(abs(det),.000001);
  // Molt lines, pores and membrane ribs break the lobe only locally.
  // Bound albumin/colour edges and fade unresolvable details with range.
  float lod=1.-smoothstep(24.,115.,length(posWorld-wEye));
  float mask=lod*optics.y*(1.-smoothstep(.025,.21,max(max(emissionSRGB.r,emissionSRGB.g),emissionSRGB.b)));
  vec3 bump=slope * ((.19+.1*roughness)*mask);
  n-=bump/(1.+3.8*length(bump));
#endif
  return wShadeMaterial(albedoSRGB,n,posWorld,roughness,occlusion,emissionSRGB,optics);
}
vec3 waterShade(vec3 albedoSRGB, vec3 normalWorld, vec3 posWorld,
                float roughness, float occlusion) {
  return waterShadeGlow(albedoSRGB,normalWorld,posWorld,roughness,occlusion,vec3(0.));
}
`;

const fields = new WeakMap();
function getField(B,scene) {
  let s = fields.get(scene);
  if (!s) {
    const optics=createOptics(makeWaveData());
    const gpu=!scene.metadata?.software;
    const roof=gpu ? B.RawTexture.CreateRGBATexture(optics.map,optics.size,optics.size,
      scene,false,false,B.Texture.NEAREST_SAMPLINGMODE) : null;
    if(roof) {
      roof.wrapU=roof.wrapV=B.Texture.CLAMP_ADDRESSMODE;
      roof.gammaSpace=false;
      roof.name='Sun visibility • deck, cave, arch and chimneys';
    }
    s = {
      optics,roof,flow:new B.Vector4(0,0,1,0),climate:new B.Vector2(0,0),
      actors:Array.from({length:6},()=>new B.Vector4(0,0,0,0)),
      spread:Array.from({length:6},()=>new B.Vector4(0,1,1,1)),
      eye:new B.Vector3(0,-7,0),
      fog:new B.Vector4(.03,.38,.49,.023),
      frame:new B.Vector4(0,1,720,1),
      torch:new B.Vector4(0,0,-1,0),
      texture:scene.metadata?.software ? null : makeWaveField(B,scene)
    };
    fields.set(scene,s);
  }
  return s;
}

// Babylon's ShaderMaterial tracks the vector references and adds their names
// to the shader interface. Updating one field drives every bound mesh.
export function bindWater(B,scene,material) {
  const s = getField(B,scene);
  material.setVector3('wEye',s.eye);
  material.setVector4('wFog',s.fog);
  material.setVector4('wFrame',s.frame);
  material.setVector4('wTorch',s.torch);
  material.setVector4('wFlow',s.flow);
  material.setVector2('wClimate',s.climate);
  // Only benthic receivers get moving silhouettes; don't shade an animal
  // with its own body proxy as it rolls away from the light.
  material.setFloat('wReceive',material.options?.attributes?.includes('marine') ? 1 : 0);
  for(let i=0;i<s.actors.length;++i) {
    material.setVector4('wActor'+i,s.actors[i]);
    material.setVector4('wSpread'+i,s.spread[i]);
  }
  if(s.texture) material.setTexture('wFilm',s.texture);
  if(s.roof) material.setTexture('wRoof',s.roof);
  return material;
}

function waterMesh(B,scene,name,attributes,uniforms,vertexSource,fragmentSource,data,transparent) {
  const mesh = new B.Mesh(name,scene);
  const mat = new B.ShaderMaterial(name,scene,{vertexSource,fragmentSource},{
    attributes, uniforms, needAlphaBlending:transparent
  });
  mat.backFaceCulling = false;
  mat.disableDepthWrite = true;
  if(transparent) mat.alphaMode = B.Engine.ALPHA_ADD;
  mat.fogEnabled = false;
  bindWater(B,scene,mat);
  data.applyToMesh(mesh,false);
  mesh.material = mat;
  mesh.alwaysSelectAsActiveMesh = true;
  mesh.isPickable = false;
  mesh.metadata = {pelagicWater:true};
  return mesh;
}

function makeSurface(B,scene) {
  const data = new B.VertexData();
  data.positions = [-1,-1,0, 3,-1,0, -1,3,0];
  data.indices = [0,1,2];
  return waterMesh(B,scene,'Refracted sky • Snell window',['position'],['view','projection'],
    /* glsl */`
      precision highp float;
      attribute vec3 position;
      uniform mat4 view, projection;
      varying vec3 vSight;
      void main() {
        vec3 eye = vec3(position.x/projection[0][0],position.y/projection[1][1],-1.);
        vSight = eye * mat3(view);
        gl_Position = vec4(position.xy,.99999994,1.);
      }
    `,
    /* glsl */`
      precision highp float;
      varying vec3 vSight;
      ${opticalField}
      void main() {
        vec3 ray = normalize(vSight);
        float depth = max(.05,-wEye.y);
        float dist = depth / max(.0001,ray.y);
        vec3 water = wHaze(ray);
        if(ray.y>.003) {
          vec2 p = wEye.xz + ray.xz * dist;
          vec2 drift = vec2(.0081,-.0057)*wFrame.x;
          vec3 swell = texture2D(wFilm,p*vec2(.035,.059)+drift).rgb - .5;
          p += ray.xz * (.21*swell.b)/max(.10,ray.y);
          vec2 q = mat2(.81,-.58,.58,.81)*p;
          vec3 chop = texture2D(wFilm,q*vec2(.127,.18)-drift.yx*2.4).rgb - .5;
          vec2 slope = swell.rg*vec2(.51,.63) + chop.rg*vec2(.24,.32);
          if(wFrame.y > .5) {
            vec2 ripples = texture2D(wFilm,p*vec2(.43,.68)+chop.gb*.035+drift*3.9).rg;
            slope += .105 * (ripples - .5);
          }
          vec3 n = normalize(vec3(slope.x,1.,slope.y));
          float c = max(0.,dot(n,ray));
          // A water:air refractive index ratio of 1.333 cuts off transmission
          // at a ~48.6 degree angle to the local wave normal.
          float pass = smoothstep(.628,.704,c);
          vec3 raySun = normalize(ray + vec3(slope.x,.0,slope.y)*.61);
          float sun = max(.0,dot(raySun,wSun));
          float soft = pow(sun,13.);
          float sparkle = .76*pow(sun,242.) + 1.07*pow(sun,970.);
          float wave = .61*chop.b+.39*swell.b;
          vec3 reflection = vec3(.016,.205,.271) * (1. + wave*.85 + c*.51);
          reflection += vec3(.035,.082,.091) * smoothstep(.5,.89,c);
          vec3 sky = vec3(.17,.674,.754) + soft * vec3(.53,.216,.169);
          sky *= .98 + .29*wave;
          vec3 surface = mix(reflection,sky,pass) + vec3(.99,.94,.80) * sparkle * (.21+.64*pass);
          float trans = smoothstep(.006,.17,ray.y) * exp(-.029*dist);
          water = mix(water,surface,trans);
        }
        water += wVolume(ray,118.);
        vec3 high = max(water - .84,vec3(.0));
        water = min(water,vec3(.84)) + high/(1.+high*6.18);
        gl_FragColor = vec4(water + wGrain()/255.,1.);
      }
    `,data,false);
}

function makePlankton(B,scene) {
  // Identical vertices within each quad share one trajectory. The vertex
  // shader wraps their world positions only after opacity has fallen to zero.
  const count = 5200, random = sequence(0xabcdef47);
  const data = new B.VertexData();
  data.positions = new Float32Array(count*12);
  data.uvs = new Float32Array(count*8);
  data.colors = new Float32Array(count*16);
  data.indices = new Uint16Array(count*6);
  for(let i=0; i<count; ++i) {
    const k=4*i;
    const x=random()*40,y=random()*40,z=random()*40;
    const a=random(),b=random(),c=random(),d=random();
    for(let j=0; j<4; ++j) {
      data.positions.set([x,y,z],(k+j)*3);
      data.colors.set([a,b,c,d],(k+j)*4);
    }
    data.uvs.set([-1,-1,1,-1,1,1,-1,1],i*8);
    data.indices.set([k,k+1,k+2,k,k+2,k+3],i*6);
  }
  const mesh = waterMesh(B,scene,'Marine snow • suspended plankton',['position','uv','color'],['view','projection'],
    /* glsl */`
      precision highp float;
      attribute vec3 position;
      attribute vec2 uv;
      attribute vec4 color;
      uniform mat4 view, projection;
      uniform vec3 wEye;
      uniform vec4 wFrame, wTorch, wFlow;
      ${hullGate}
      varying vec2 vCoord;
      varying vec4 vGlow;
      void main() {
        float phase = color.x*6.283185;
        float t = wFrame.x;
        vec3 drift = vec3(wFlow.x+.21*sin(t*.21+phase),(.046*color.y-.029)*t+.16*cos(t*.38+phase),wFlow.y+.17*cos(.17*t+phase));
        vec3 offset = mod(position+drift-wEye+20.,40.) - 20.;
        vec3 p = wEye + offset;
        vec4 eye = view * vec4(p,1.);
        vec4 clip = projection * eye;
        float d = max(.01,length(offset));
        float size = .006 + .024 * color.z*color.z*color.z;
        float spread = max(size,.96*max(.01,-eye.z)/(projection[1][1]*wFrame.z));
        clip.xy += vec2(projection[0][0],projection[1][1]) * uv * min(spread,.006*max(1.,-eye.z));
        float fade = smoothstep(.37,2.2,d)*(1.-smoothstep(8.1,19.8,d))*(1.-smoothstep(-.37,.0,p.y));
        float beam = wTorch.w*smoothstep(.927,.989,dot(wTorch.xyz,offset/d));
        if(beam>.001) beam*=wLampGate(p)/(1.+.016*d*d);
        float blink = .74+.26*sin(t*.73+phase);
        float strength = (.093+.265*color.w)*blink*fade*wFlow.z*(.21+.79*wFrame.w+1.48*beam);
        vec3 albedo = mix(vec3(.25,.73,.92),vec3(.87,.99,.91),color.y);
        vGlow = vec4(albedo,strength);
        vCoord = uv;
        gl_Position = clip;
      }
    `,
    /* glsl */`
      precision highp float;
      varying vec2 vCoord;
      varying vec4 vGlow;
      void main() {
        float q = dot(vCoord,vCoord);
        gl_FragColor = vec4(vGlow.rgb,vGlow.a*(1.-smoothstep(.0,.97,q)));
      }
    `,data,true);
  mesh.alphaIndex = 100;
  return mesh;
}

export function buildWater(B,scene,camera,engine) {
  const original = {fogMode:scene.fogMode, fogColor:scene.fogColor, fogDensity:scene.fogDensity, clearColor:scene.clearColor};
  const s = getField(B,scene);
  const audio = createWaterAudio();
  const optics=s.optics;
  scene.metadata ||= {};
  scene.metadata.optics=optics;
  let habitats=null;
  function setWorld(environment,animals,controller=environment?.habitats) {
    habitats=controller;
    optics.setWorld(environment,animals);
    s.roof?.update(optics.map);
    update(s.frame.x,0,camera);
  }
  const software = !!scene.metadata?.software;
  let disposed = false;
  const horizon = new B.Color3();
  const clear = new B.Color4(0,0,0,1);
  scene.fogColor = horizon;
  scene.clearColor = clear;
  scene.fogMode = B.Scene.FOGMODE_EXP2;
  const scatter = new B.HemisphericLight('Seabed bounce',new B.Vector3(0,1,0),scene);
  scatter.specular = new B.Color3(.08,.12,.14);
  const sun = new B.DirectionalLight('Refracted sun',new B.Vector3(.42,-.88,.23).normalize(),scene);
  sun.specular = new B.Color3(.48,.62,.71);
  const front = new B.Vector3(0,0,scene.useRightHandedSystem?-1:1);
  const torch = new B.SpotLight('Diver lamp',camera.position.clone(),front.clone(),44*Math.PI/180,3,scene);
  torch.innerAngle = 19*Math.PI/180;
  torch.range = 65;
  torch.diffuse = new B.Color3(1.,.93,.84);
  torch.specular = new B.Color3(.48,.45,.41);
  torch.intensity = 0;
  const surface = software ? null : makeSurface(B,scene);
  const snow = software ? null : makePlankton(B,scene);
  const meshes = software ? [] : [surface,snow];

  function setQuality(mode) {
    const value = String(mode).toLowerCase();
    const lite = value==='lite' || value==='low' || mode===false;
    s.frame.y = lite ? 0 : value==='ultra' ? 2 : 1;
    if(snow) snow.subMeshes[0].indexCount = 6 * (lite ? 1600 : value==='ultra' ? 5200 : 3800);
  }

  function setFlashlight(on) {
    s.torch.w = on ? 1 : 0;
    torch.intensity = on ? 2.4 : 0;
  }

  function update(t,dt,cam=camera) {
    if(disposed) return;
    const depth = clamp(-cam.position.y,0,125);
    const shallow = smoothstep(depth,.5,8.);
    const shelf = smoothstep(depth,7.,31.);
    const deep = smoothstep(depth,27.,77.);
    const abyss = smoothstep(depth,68.,110.);
    const window = echoClarity(cam.position.x, cam.position.y, cam.position.z, optics);
    // A bank of plankton above the shallower shelf cuts the sun shafts.
    // Keep the cool lateral light behind the animal and its moving fins.
    optics.overcast=optics.shelfWindow*(1-smoothstep(depth,22,52));
    const condition = scene.metadata.diveCondition;
    // One optical state feeds both the GLSL field and the software frame.
    // Outer valleys retain a little lateral light for the giant silhouettes.
    const illumination = condition?.light ?? 1;
    const loss = 1-illumination;
    const bend = .4*((condition?.flow ?? 1)-1);
    optics.illumination=illumination;
    optics.exposure=1-.75*loss*(1-.34*window);
    optics.bend=1+bend;
    s.climate.set(1-optics.exposure,bend);
    const day = Math.exp(-.022*depth)*(1-.58*optics.overcast)*illumination;
    let r = (10 - 2*shallow - 2.5*shelf - 2.4*deep - .6*abyss) / 255;
    let g = (112 - 17*shallow - 42*shelf - 34*deep - 9*abyss) / 255;
    let b = (139 - 14*shallow - 43*shelf - 43*deep - 16*abyss) / 255;
    let density = .022 + .001*shallow + .004*shelf + .004*deep + .004*abyss;
    const local=habitats?.state || scene.metadata?.habitats?.state;
    if(local?.tint) {
      r*=local.tint[0];g*=local.tint[1];b*=local.tint[2];
      density*=local.turbidity ?? 1;
    }
    density *= 1+((condition?.fog ?? 1)-1)*(1-.65*window);
    optics.verticalDensity = density;
    optics.clarity = window;
    density *= 1 - .63*window;
    // Cool backlight in the valleys lets a large dark form read at a
    // distance; no artificial spotlight follows it across the water.
    g += .062*window-.064*optics.overcast;
    b += .094*window-.048*optics.overcast;
    r *= 1-.85*loss;
    g *= 1-1.20*loss;
    b *= 1-.87*loss;
    s.flow.set(local?.driftX ?? .046*t,local?.driftZ ?? -.021*t,local?.particles ?? 1,window);
    optics.update(t,cam);
    const p=cam.position;
    const sunAtEye=optics.shadeAt(p.x,p.y,p.z);
    for(let i=0;i<6;i++) {
      const a=optics.shadows[i];
      if(!a || (a.x-p.x)**2+(a.z-p.z)**2>95*95) {s.actors[i].w=0;continue;}
      s.actors[i].set(a.x,a.y,a.z,a.opacity);
      s.spread[i].set(a.fx,a.fz,a.width,a.length);
    }
    horizon.set(r,g,b);
    clear.set(r,g,b,1);
    scene.fogDensity = density;
    s.eye.copyFrom(cam.position);
    s.frame.x = t;
    s.frame.z = engine.getRenderHeight();
    s.frame.w = day*(.09+.91*sunAtEye);
    s.fog.set(r,g,b,density);
    torch.position.copyFrom(cam.position);
    cam.getDirectionToRef(front,torch.direction);
    torch.direction.normalize();
    s.torch.set(torch.direction.x,torch.direction.y,torch.direction.z,s.torch.w);
    scatter.intensity = .18 + .49*day;
    scatter.diffuse.set(.72-.28*deep,.90-.08*deep,1.);
    scatter.groundColor.set(.25-.08*deep,.46-.10*deep,.58);
    sun.intensity = .82 * day * sunAtEye;
    sun.diffuse.set(.98-.32*shelf-.19*deep,.99-.13*deep,1.);
    audio.update(t,dt,depth,cam,local);
  }
  function dispose() {
    if(disposed) return;
    disposed = true;
    audio.dispose();
    for(const mesh of meshes) {
      const mat = mesh.material;
      mesh.dispose(false,false);
      mat.dispose(false,false);
    }
    s.texture?.dispose();
    s.roof?.dispose();
    if(scene.metadata?.optics===optics) delete scene.metadata.optics;
    scatter.dispose();
    torch.dispose();
    sun.dispose();
    fields.delete(scene);
    if(scene.fogColor===horizon) Object.assign(scene,original);
  }
  setQuality('high');
  update(0,0,camera);
  return {update,setWorld,setQuality,setFlashlight,setAudio:audio.setAudio,dispose};
}
