import * as T from 'three'
import {domeRadius,domeHeight} from './site.js'
import {sunDirection} from './optics.js'
import {mood,weatherSky} from './climate.js'

// Concentrate sunlight in soft openings through the cloud layer. Painting them
// in the sun's orthographic projection fixes each bundle of rays in the room.
function openings(sun){
  const canvas=document.createElement('canvas')
  const resolution=1024
  canvas.width=canvas.height=resolution
  const ctx=canvas.getContext('2d')
  ctx.fillRect(0,0,resolution,resolution)
  ctx.globalCompositeOperation='lighter'
  sun.updateMatrixWorld()
  sun.target.updateMatrixWorld()
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.updateMatrices(sun)
  let state=4312
  const random=()=>((state=Math.imul(state,16807)>>>0)/4294967296)
  function patch(x,y,z,r,aspect,strength,shaft=false){
    const p=new T.Vector3(x,y,z).applyMatrix4(sun.shadow.matrix)
    ctx.save()
    ctx.translate(p.x*resolution,p.y*resolution)
    ctx.rotate(random()*Math.PI)
    const radius=r*resolution/(domeRadius*2)
    ctx.scale(radius,radius*aspect)
    const g=ctx.createRadialGradient(0,0,0,0,0,1)
    const colour=shaft?'0,255,0':'255,0,0'
    g.addColorStop(0,'rgb('+colour+')')
    g.addColorStop(.34,'rgba('+colour+',.82)')
    g.addColorStop(1,'rgba('+colour+',0)')
    ctx.globalAlpha=strength
    ctx.fillStyle=g
    ctx.fillRect(-1,-1,2,2)
    ctx.restore()
  }
  for(let i=0;i<165;i++){
    const x=random()*116-58,z=random()*116-58
    patch(x,random()*14,z,.8+random()*2.5,1.55,.39+.56*random())
  }
  // The gaps between the galleries form small groups of brighter slits.
  for(const [x,y,z] of [[-4.6,0,20],[-2.15,0,22],[4.72,0,21.4],
    [5,4,0],[-10,1,16],[2,9,-12],[14,6,9],[-19,6,2],[-7,1,-26]]){
    patch(x,y,z,.49,1.15,1,true)
    patch(x+.85,y,z-.38,.28,1.45,1,true)
    patch(x-.7,y,z+.21,.24,1.33,.85,true)
  }
  const t=new T.CanvasTexture(canvas)
  t.flipY=false
  t.generateMipmaps=false
  t.minFilter=T.LinearFilter
  return t
}

// Project the sky disc once per vertex of the fullscreen triangle. Measure
// the uncovered part of the disc on the GPU. The sky has depth 1, opaque
// roofs and leaves occlude it, and transparent glass lets it shine through.
const sunProbe=`
  uniform mat4 worldFromView;
  uniform vec3 skySun;
  uniform vec2 projectionScale;
  uniform sampler2D depthMap;
  uniform vec4 mood;
  uniform float effect;
  varying vec2 uv0;
  varying vec4 lens;
  void main(){
    uv0=position.xy*.5+.5;
    gl_Position=vec4(position.xy,0.,1.);
    vec3 dir=skySun*mat3(worldFromView);
    lens=vec4(0.);
    if(dir.z>=-.05 || effect<=.001)return;
    vec2 centre=dir.xy/(-2.*dir.z*projectionScale)+.5;
    vec2 radius=.014/(-dir.z*projectionScale);
    if(any(greaterThan(abs(centre-.5),vec2(.5)+radius*4.)))return;
    vec2 v=vec2(1.,0.);
    vec2 visible=vec2(0.);
    const int taps=64;
    for(int i=0;i<taps;i++){
      vec2 offset=radius*v*sqrt((float(i)+.5)/float(taps));
      vec2 uv=centre+offset;
      if(all(lessThan(abs(uv-.5),vec2(.5)))){
        visible.x+=step(.99999,textureLod(depthMap,uv,0.).r);
      }
      // The disc can be hidden behind a narrow rib while the bright sky
      // beside it still scatters light over the silhouette.
      uv=centre+offset*4.;
      if(all(lessThan(abs(uv-.5),vec2(.5)))){
        visible.y+=step(.99999,textureLod(depthMap,uv,0.).r);
      }
      v=mat2(-.73737,.67549,-.67549,-.73737)*v;
    }
    lens=vec4(centre-.5,visible*mood.x/float(taps));
  }`

// Reconstruct a view ray from the depth buffer. March only as far as the
// nearest surface or the shell. The sun's static shadow map already contains
// the ribs, palms, overhangs and stairs, including those outside the view.
const lighting=`
  uniform sampler2D frame,depthMap,sunMap,openings;
  uniform mat4 worldFromView,sunFromWorld;
  uniform vec3 sunlight;
  uniform vec4 mood;
  uniform float effect;
  uniform vec2 projectionScale,clipRange,pixel;
  varying vec2 uv0;
  varying vec4 lens;

  // Soft, defocused reflections along the line from the sun through the
  // optical centre. Use screen heights so they stay round on wide monitors.
  float ghost(vec2 p,float radius){
    float d=dot(p,p)/(radius*radius);
    return (1.-smoothstep(.22,1.3,d))*(.68+.54*min(d,1.));
  }
  vec3 flare(){
    if(lens.z+lens.w<=0.)return vec3(0.);
    vec2 aspect=vec2(projectionScale.x/projectionScale.y,1.);
    vec2 p=(uv0-.5)*aspect;
    vec2 axis=lens.xy*aspect;
    vec2 delta=p-axis;
    float d=dot(delta,delta);
    vec3 halo=vec3(1.,.95,.84)*(1.08*exp(-d*35.)+.24*exp(-d*6.8));
    vec3 streak=vec3(.62,.85,1.)*.36*exp(-abs(delta.y)*92.-abs(delta.x)*4.8);
    vec3 ghosts=vec3(.48,.235,.058)*ghost(p-axis*.43,.057);
    ghosts+=vec3(.062,.164,.384)*ghost(p-axis*.07,.106);
    ghosts+=vec3(.113,.25,.046)*ghost(p+axis*.24,.043);
    ghosts+=vec3(.24,.07,.092)*ghost(p+axis*.81,.095);
    return halo*lens.w+lens.z*(streak+ghosts*smoothstep(.04,.32,length(axis)));
  }

  float shafts(){
    float depth=texture2D(depthMap,uv0).r;
    float z=clipRange.x/(1.-depth*(1.-clipRange.x/clipRange.y));
    vec3 origin=worldFromView[3].xyz;
    vec3 ray=mat3(worldFromView)*vec3((uv0*2.-1.)*projectionScale,-1.);
    float reach=z*length(ray);
    ray=normalize(ray);
    vec3 radii=vec3(${domeRadius.toFixed(1)},${domeHeight.toFixed(1)},${domeRadius.toFixed(1)});
    vec3 o=origin/radii,d=ray/radii;
    float b=dot(o,d),a=dot(d,d);
    float exitDistance=(sqrt(max(0.,b*b+a*(1.-dot(o,o))))-b)/a;
    reach=min(reach,min(exitDistance,68.));
    float facing=max(0.,dot(ray,sunlight));
    float phase=.25+.49*pow(facing,3.)+.23*pow(facing,30.);
    const int steps=40;
    float stride=reach/float(steps);
    vec3 stepUV=mat3(sunFromWorld)*ray*stride;
    float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
    vec3 p=(sunFromWorld*vec4(origin,1.)).xyz+stepUV*jitter;
    float light=0.;
    for(int i=0;i<steps;i++){
      vec2 packedDepth=texture2D(sunMap,p.xy).rg;
      float nearest=packedDepth.r+packedDepth.g/255.;
      float lit=smoothstep(-.0014,.0014,nearest-p.z);
      vec2 beam=texture2D(openings,p.xy).rg;
      float scatter=.055+dot(beam*beam,vec2(4.,89.));
      light+=lit*scatter/(1.+float(i)*stride*.071);
      p+=stepUV;
    }
    float energy=light*stride*mix(.041,.052,effect)*phase;
    return energy/(1.+1.16*energy);
  }

  vec3 bright(vec2 offset){
    vec3 c=texture2D(frame,uv0+pixel*offset).rgb;
    float l=dot(c,vec3(.23,.66,.11));
    return min(c,vec3(3.))*smoothstep(.83-.06*effect,1.57-.02*effect,l);
  }
  void main(){
    vec3 glow=bright(vec2(1.,1.))+bright(vec2(-1.,1.))
             +bright(vec2(1.,-1.))+bright(vec2(-1.,-1.));
    if(worldFromView[3].y<0.){
      gl_FragColor=vec4(glow*.1,0.);
      return;
    }
    float rays=mood.x>.001?shafts()*mood.x:0.;
    gl_FragColor=vec4(glow*.1+flare(),rays);
  }`

const blur=`
  varying vec2 uv0;
  uniform sampler2D source;
  uniform vec2 spread;
  void main(){
    vec2 d=spread;
    vec4 c=texture2D(source,uv0)*.25;
    c+=.125*(texture2D(source,uv0+d)+texture2D(source,uv0-d)
            +texture2D(source,uv0+vec2(-d.x,d.y))+texture2D(source,uv0+vec2(d.x,-d.y)));
    c+=.0625*(texture2D(source,uv0+vec2(d.x*1.6,0.))+texture2D(source,uv0-vec2(d.x*1.6,0.))
             +texture2D(source,uv0+vec2(0.,d.y*1.6))+texture2D(source,uv0-vec2(0.,d.y*1.6)));
    gl_FragColor=c;
  }`

const combine=`
  uniform sampler2D frame,localGlow,wideGlow;
  uniform vec3 skyDisc;
  uniform float effect,brightness;
  uniform vec2 pixel;
  varying vec2 uv0;
  // Filter subpixel edges in the same pass that composites the lighting.
  vec3 resolve(){
    vec3 c=texture2D(frame,uv0).rgb;
    vec2 d=pixel*.52;
    vec3 a=texture2D(frame,uv0+d).rgb;
    vec3 b=texture2D(frame,uv0-d).rgb;
    vec3 e=texture2D(frame,uv0+vec2(d.x,-d.y)).rgb;
    vec3 f=texture2D(frame,uv0+vec2(-d.x,d.y)).rgb;
    vec3 luma=vec3(.25,.6,.15);
    float k1=abs(dot(a-b,luma)),k2=abs(dot(e-f,luma));
    float diagonal=(k1+.045)/(k1+k2+.09);
    vec3 filtered=mix(a+b,e+f,diagonal)*.5;
    float contrast=k1+k2+abs(dot(filtered-c,luma));
    return mix(c,filtered,.68*smoothstep(.04,.25,contrast));
  }
  void main(){
    vec3 c=resolve();
    vec4 small=texture2D(localGlow,uv0);
    vec4 wide=texture2D(wideGlow,uv0);
    float light=mix(small.a,wide.a,.08+.07*effect);
    vec3 haze=skyDisc/max(.001,skyDisc.r);
    c=c*(1.-.29*light)+haze*light;
    // Grade linear light before lens spill. Bias the gain towards luminance
    // to deepen the foliage without clipping individual colour channels.
    vec3 luma=vec3(dot(c,vec3(.21,.72,.07)));
    vec3 level=mix(luma,c,.42);
    vec3 gain=.15+.59*smoothstep(.0,.365,level)+.39*smoothstep(.235,.89,level);
    c=max(vec3(0.),mix(luma,c,1.+.045*effect));
    c*=mix(vec3(1.),gain,effect);
    c+=small.rgb*(.33+.01*effect)+wide.rgb*(.34+.16*effect);
    c*=brightness;
    float knee=mix(.69,.88,effect);
    vec3 high=max(c-knee,vec3(0.));
    c=min(c,vec3(knee))+(1.-knee)*high/(high+1.-knee);
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
  }`

function screenPass(fragmentShader,values,vertexShader){
  const uniforms={}
  for(const [key,value] of Object.entries(values))uniforms[key]={value}
  return new T.ShaderMaterial({
    uniforms,depthTest:false,depthWrite:false,fragmentShader,
    vertexShader:vertexShader??`
      varying vec2 uv0;
      void main(){
        uv0=position.xy*.5+.5;
        gl_Position=vec4(position.xy,0.,1.);
      }`
  })
}

export function illumination(renderer,scene,camera,sun,brightness={value:1}){
  const size=new T.Vector2(),pixel=new T.Vector2(),projectionScale=new T.Vector2()
  const frame=new T.WebGLRenderTarget(1,1,{
    type:renderer.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType,
    depthTexture:new T.DepthTexture(1,1)
  })
  const lowRes=()=>new T.WebGLRenderTarget(1,1,{depthBuffer:false})
  const field=lowRes(),local=lowRes(),wide=lowRes()
  const sample=screenPass(lighting,{
    frame:frame.texture,depthMap:frame.depthTexture,sunMap:null,openings:openings(sun),
    worldFromView:camera.matrixWorld,sunFromWorld:sun.shadow.matrix,sunlight:sunDirection,
    clipRange:new T.Vector2(camera.near,camera.far),projectionScale,pixel
  },sunProbe)
  const nearBlur=screenPass(blur,{source:field.texture,spread:new T.Vector2()})
  const farBlur=screenPass(blur,{source:local.texture,spread:new T.Vector2()})
  const finish=screenPass(combine,{frame:frame.texture,localGlow:local.texture,wideGlow:wide.texture,pixel})
  sample.uniforms.mood=mood
  sample.uniforms.skySun=weatherSky.skySun
  const effect={value:1}
  sample.uniforms.effect=finish.uniforms.effect=effect
  finish.uniforms.skyDisc=weatherSky.skyDisc
  finish.uniforms.brightness=brightness
  const triangle=new T.BufferGeometry()
  triangle.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3))
  const screen=new T.Mesh(triangle,sample)
  screen.frustumCulled=false
  const screenCamera=new T.OrthographicCamera()
  function draw(material,target){
    screen.material=material
    renderer.setRenderTarget(target)
    renderer.render(screen,screenCamera)
  }
  renderer.info.autoReset=false
  // Test a click against the depth of the displayed frame. A single async
  // pixel avoids raycasting the architecture or rendering the world twice.
  const pixelTarget=new T.WebGLRenderTarget(1,1,{depthBuffer:false})
  const probe=screenPass(`
    uniform sampler2D depthMap;
    uniform vec3 hit;
    void main(){
      gl_FragColor=vec4(step(hit.z,texture2D(depthMap,hit.xy).x));
    }`,{depthMap:frame.depthTexture,hit:new T.Vector3()})
  async function visibleAt(ndc){
    if(frame.width===1)return false
    probe.uniforms.hit.value.copy(ndc).multiplyScalar(.5).addScalar(.5)
    draw(probe,pixelTarget)
    renderer.setRenderTarget(null)
    const result=new Uint8Array(4)
    await renderer.readRenderTargetPixelsAsync(pixelTarget,0,0,1,1,result)
    return result[0]>0
  }
  function renderView(){
    renderer.getDrawingBufferSize(size)
    if(size.x!==frame.width||size.y!==frame.height){
      frame.setSize(size.x,size.y)
      pixel.set(1/size.x,1/size.y)
      const w=Math.min(344,Math.ceil(size.x/4)),h=Math.round(w*size.y/size.x)
      field.setSize(w,h)
      local.setSize(w,h)
      wide.setSize(Math.ceil(w/4),Math.ceil(h/4))
    }
    // At night or in heavy rain retain the original fill and lamp bloom.
    effect.value=T.MathUtils.lerp(.35,Math.min(1,mood.value.x),T.MathUtils.smoothstep(camera.position.y,-1,1))
    const near=1.05+.2*effect.value,far=3.6+.9*effect.value
    nearBlur.uniforms.spread.value.set(near/field.width,near/field.height)
    farBlur.uniforms.spread.value.set(far/field.width,far/field.height)
    renderer.info.reset()
    renderer.setRenderTarget(frame)
    renderer.render(scene,camera)
    projectionScale.set(1/camera.projectionMatrix.elements[0],1/camera.projectionMatrix.elements[5])
    sample.uniforms.sunMap.value=sun.shadow.map?.texture??null
    draw(sample,field)
    draw(nearBlur,local)
    draw(farBlur,wide)
    draw(finish,null)
  }
  return {renderView,visibleAt}
}
