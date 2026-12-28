import {entries,opening} from './below.js'
import {waterY,impacts,active,splashGLSL,expire} from './splashes.js'
import * as T from 'three'
import { Reflector } from 'three/addons/objects/Reflector.js'
import { floorRadius, domeRadius, domeHeight } from './site.js'
import { mood, weatherSky } from './climate.js'
import { ripples, waterLightGLSL, shade, sunDirection } from './optics.js'

export const time = { value: 0 }
const noise = new T.DataTexture(crypto.getRandomValues(new Uint8Array(256*256)),256,256,T.RedFormat)
noise.wrapS = noise.wrapT = T.RepeatWrapping
noise.magFilter = noise.minFilter = T.LinearFilter
noise.needsUpdate = true

const skyGLSL = `
uniform vec3 skySun, skyHorizon, skyHigh, skyTop, skyDisc;
uniform vec4 mood;
vec3 daylight(vec3 d) {
  vec3 sky = mix(skyHorizon,skyHigh,smoothstep(-.05,.6,d.y));
  sky = mix(sky,skyTop,smoothstep(.55,1.,d.y));
  float l = max(0.,dot(d,skySun));
  return sky + skyDisc*(pow(l,20.)*.145+pow(l,260.)*1.35+pow(l,2000.)*4.);
}
`
export const fillLight = new T.HemisphereLight(0xe1f0ff,0xb6dded,1.14)
export function daylight(scene) {
  scene.background = new T.Color(0xc9f6ff)
  scene.fog = new T.FogExp2(0xcdeefa, .008)
  const sky = new T.Mesh(new T.SphereGeometry(290,48,32), new T.ShaderMaterial({
    side:T.BackSide, depthWrite:false,
    uniforms:{...weatherSky,clock:time,grain:{value:noise}},
    vertexShader:`
      varying vec3 ray;
      void main(){
        ray = position - cameraPosition;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }`,
    fragmentShader:skyGLSL+`
      uniform float clock,wet;
      uniform vec3 skyCloud;
      uniform sampler2D grain;
      varying vec3 ray;
      void main(){
        vec3 d=normalize(ray);
        vec2 p=d.xz/(max(d.y,.02)+.08)*.012+vec2(clock*.00024,0.);
        float cloud=0.;
        float strength=.54;
        for(int i=0;i<6;i++){
          cloud += texture2D(grain,p).r*strength;
          strength*=.49;
          p=mat2(1.7,-1.2,1.2,1.7)*p;
        }
        float opacity=smoothstep(.525,.69,cloud+.21*mood.z)*smoothstep(.03,.25,d.y);
        float s=max(0.,dot(d,skySun));
        vec3 c=daylight(d);
        if(mood.w>0.){
          // Keep the stars fixed in world space while clouds pass in front.
          vec2 uv=d.xz/(1.+max(d.y,0.))*390.;
          float star=texture2D(grain,(floor(uv)+.5)/256.).r;
          float point=1.-smoothstep(.025,.31,length(fract(uv)-.5));
          c+=mood.w*smoothstep(.04,.31,d.y)*smoothstep(.978,1.,star)*point*1.55;
          float m=max(0.,dot(d,normalize(vec3(.36,.54,-.84))));
          c+=mood.w*vec3(.63,.86,1.)*(pow(m,28.)*.14+pow(m,260.)*.35+smoothstep(.9983,.99858,m)*3.);
          opacity*=1.-.73*mood.w;
        }
        float storm=mix(.92+cloud*.3,.19+1.4*cloud*cloud,mood.z);
        c=mix(c,skyCloud*storm,opacity*.95);
        // A slow glow behind the distant cloud bank, with no full-screen flash.
        float glow=pow(max(0.,cos(clock*.273+sin(clock*.35))),24.);
        c+=mood.z*glow*vec3(.18,.22,.33)*pow(max(0.,dot(d,normalize(vec3(.64,.42,-.8)))),9.)*cloud;
        // A faint bow over the hills opposite the sun while the dome dries.
        if(wet>0. && mood.x>0.){
          vec3 centre=normalize(vec3(-skySun.x,-.19,-skySun.z));
          float band=(dot(d,centre)-.743)*34.;
          vec3 spread=vec3(-.65,.0,.65)-band;
          vec3 colour=max(vec3(0.),1.-spread*spread);
          c+=wet*mood.x*smoothstep(.04,.21,d.y)*colour*vec3(.74,.52,.52);
        }
        c+=skyDisc*(pow(s,95.)*.64+pow(s,700.)*3.+smoothstep(.99964,.99983,s)*12.);
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`
  }))
  sky.renderOrder=10
  scene.add(sky)
  const light = new T.DirectionalLight(0xfff0ce, 3.25)
  light.position.copy(sunDirection).multiplyScalar(92)
  light.castShadow=true
  Object.assign(light.shadow.camera,{left:-domeRadius,right:domeRadius,top:domeRadius,bottom:-domeRadius,near:1,far:166})
  light.shadow.mapSize.set(2048,2048)
  light.shadow.normalBias=.035
  light.shadow.bias=-.00015
  light.shadow.radius=3.25
  light.shadow.blurSamples=8
  scene.add(light,fillLight)
  return light
}

// A single curved sheet outside the ribs. Opaque roofs and platforms occlude
// it normally. Both the falling streaks and beads stay attached to the dome,
// never to the viewer's camera or to the indoor rails.
export function rainOnDome(scene){
  const shell=new T.SphereGeometry(domeRadius+.3,128,40,0,Math.PI*2,0,Math.PI/2)
  shell.scale(1,(domeHeight+.3)/(domeRadius+.3),1)
  const shower=new T.Mesh(shell,new T.ShaderMaterial({
    side:T.BackSide,transparent:true,depthWrite:false,
    uniforms:{clock:time,grain:{value:noise},wet:weatherSky.wet,mood},
    vertexShader:`
      varying vec2 surface;
      void main(){
        surface=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform float clock,wet;
      uniform vec4 mood;
      uniform sampler2D grain;
      varying vec2 surface;
      float streaks(vec2 uv,float speed){
        uv.x+=uv.y*.64;
        // Offset every lane independently to avoid synchronized horizontal rows.
        uv.y+=clock*speed+texture2D(grain,vec2((floor(uv.x)+.5)/256.,.61)).r*8.;
        float seed=texture2D(grain,(floor(uv)+.5)/256.).r;
        vec2 p=fract(uv)-vec2(.24+.52*seed,.5);
        float width=clamp(fwidth(uv.x)*.56,.022,.23);
        return (1.-smoothstep(.0,width,abs(p.x)))*(1.-smoothstep(.0,.13+.18*seed,abs(p.y)))
          *smoothstep(.28,.92,seed)*min(.65,.069/width);
      }
      void main(){
        vec2 uv=surface;
        float rain=streaks(uv*vec2(512.,31.),5.)+.72*streaks(uv*vec2(768.,46.),9.);
        vec2 cell=uv*vec2(420.,46.);
        float lane=floor(cell.x);
        float seed=texture2D(grain,vec2((lane+.5)/256.,.5)).r;
        cell.y+=seed*13.+(clock+.41*sin(seed*19.+clock))*(.17+.28*seed);
        float r=texture2D(grain,(floor(cell)+.5)/256.).r;
        vec2 p=fract(cell)-vec2(.19+.62*r,.14+.21*seed);
        p.y*=1.83;
        p.x+=.04*sin(uv.y*98.+seed*21.);
        float size=.02+.065*r*r;
        float bead=1.-smoothstep(.55,1.15,length(p)/size);
        float trail=(1.-smoothstep(.0,size*.53,abs(p.x)))*smoothstep(.0,.16,p.y)*(1.-smoothstep(.16,.27+seed*.8,p.y));
        float water=(bead+.29*trail)*smoothstep(.26,.9,r);
        vec3 col=mix(vec3(.66,.84,1.),vec3(.08,.2,.29),bead*smoothstep(-size,size,p.y));
        float alpha=(.63*mood.z*rain+wet*.59*water)*(1.-smoothstep(.71,.99,uv.y));
        gl_FragColor=vec4(col,min(.76,alpha));
        #include <colorspace_fragment>
      }`
  }))
  shower.layers.set(1)
  shower.renderOrder=-2
  shower.visible=false
  scene.add(shower)
  return ()=>{shower.visible=weatherSky.wet.value>.002}
}

// On frames between reflection renders, move each sample by its parallax.
// A point on the mirror plane stays fixed. A distant reflection moves by
// the whole camera displacement. The reflector uses an oblique clip plane,
// so inverse depth depends on both screen coordinates as well as depth.
const mirrorUV=`
  uniform sampler2D mirrorDepth;
  uniform vec4 mirrorDelta,depthRow;
  vec2 mirrorUV(vec4 q){
    vec2 uv=q.xy/q.w;
    if(any(notEqual(mirrorDelta.xyw,vec3(0.)))){
      // Refine once at the displaced UV, particularly at silhouette edges.
      for(int i=0;i<2;i++){
        float z=texture2D(mirrorDepth,uv).r;
        float invZ=max(0.,dot(depthRow,vec4(uv,z,1.)));
        float parallax=clamp((1.-q.w*invZ)/(1.-mirrorDelta.w*invZ),0.,1.);
        vec4 corrected=q-mirrorDelta*parallax;
        uv=corrected.xy/corrected.w;
      }
    }
    return uv;
  }`

// One reflection pass supplies both the pool surface and polished floor.
const mirror = new Reflector(new T.CircleGeometry(floorRadius,200),{
  textureWidth:768, textureHeight:512, multisample:0,
  shader:{
    uniforms:{ tDiffuse:{value:null},textureMatrix:{value:null},color:{value:null},clock:time,ripples:{value:null} },
    vertexShader:`
      uniform mat4 textureMatrix;
      varying vec4 projected;
      varying vec3 point;
      void main(){
        point = (modelMatrix*vec4(position,1.)).xyz;
        projected=textureMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:waterLightGLSL+splashGLSL+mirrorUV+`
      uniform sampler2D tDiffuse;
      uniform vec3 skySun;
      uniform vec4 mood;
      uniform sampler2D shadowField;
      uniform mat4 lightTransform;
      varying vec3 point;
      varying vec4 projected;
      void main(){
        vec2 p=point.xz;
        ${entries.map(({x,z})=>`if(abs(p.x-(${(x+opening/2).toFixed(1)}))<${(opening/2).toFixed(1)}&&abs(p.y-${z})<2.)discard;`).join('\n')}
        vec3 eye=normalize(cameraPosition-point);
        vec3 waves=rippleField(p*1.72);
        vec3 packet=disturbance(p);
        vec2 bump=waves.gb+packet.xy*.78;
        vec3 probe=(lightTransform*vec4(point,1.)).xyz;
        vec4 moments=texture2D(shadowField,probe.xy+bump*.00057);
        vec2 distribution=moments.rb+moments.ga/255.;
        float lit=smoothstep(-.003,.003,distribution.x-probe.z+distribution.y*.26)*mood.x;
        // See through the surface from above. Keep the strong mirror and
        // long ripples at grazing angles, where the dome fills the view.
        float grazing=1.-smoothstep(.12,.53,eye.y);
        vec3 normal=normalize(vec3(bump.x*.17,1.,bump.y*.2));
        float facing=mix(eye.y,dot(eye,normal),.46+.54*grazing);
        float fresnel=pow(1.-clamp(facing,0.,1.),3.);
        vec2 uv=mirrorUV(projected);
        vec2 margin=min(uv,1.-uv);
        vec2 warp=bump*vec2(.025,.055)*(.44+.56*grazing);
        uv+=warp*smoothstep(vec2(0.),vec2(.035,.075),margin);
        vec3 reflection=texture2D(tDiffuse,uv).rgb;
        reflection=mix(min(reflection,vec3(1.45)),reflection,grazing);
        // The narrow pool-bed seams need a footprint even when a ripple
        // compresses several centimetres of floor into a single pixel.
        vec2 bottom=p-eye.xz*.78+bump*.14;
        vec2 tile=abs(fract(bottom*2.)-.5);
        vec2 blur=min(.5*fwidth(bottom*2.),vec2(.12));
        vec2 seam=smoothstep(.465-blur,.5+blur,tile)*(.035/(.035+blur));
        float grout=max(seam.x,seam.y);
        float caustic=rippleField(bottom*1.07).r;
        // Two moving ripple crests can coincide within a single pixel.
        // Roll off that peak instead of flashing a saturated white speck.
        caustic/=1.+.54*caustic;
        float depth=smoothstep(0.,6.,10.-length(p));
        vec3 pool=mix(vec3(.008,.44,.62),vec3(.002,.23,.43),depth);
        pool+=lit*vec3(.061,.48,.29);
        pool+=(.075*grout+caustic*(.27+.64*lit))*vec3(.4+.22*lit,1.,.97)*(1.-depth*.7);
        pool=mix(pool,pool*vec3(.35,.52,.86)+vec3(.0,.09,.13)*caustic,mood.w+.35*mood.z);
        float reflectance=mix(.035+.052*mood.x,.2,grazing)+(.39+.25*grazing)*fresnel;
        vec3 c=mix(pool,reflection,reflectance);
        c*=1.+.34*clamp(packet.z,-.9,1.);
        c+=vec3(.42,.63,.68)*pow(max(0.,packet.z),2.)*(.18+.82*lit);
        float crest=waves.r/(1.+waves.r);
        c+=crest*crest*vec3(.52+.48*lit,.95,1.)*(.105+lit*.92);
        c+=pow(max(0.,dot(reflect(-eye,normal),skySun)),290.)*4.*lit;
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`
  }
})
mirror.rotation.x=-Math.PI/2
mirror.position.y=waterY
mirror.renderOrder=1
mirror.material.uniforms.clock=time
mirror.material.uniforms.ripples.value=ripples
const target=mirror.getRenderTarget()
target.depthTexture=new T.DepthTexture(target.width,target.height)
const reprojection={
  mirrorDepth:{value:target.depthTexture},
  mirrorDelta:{value:new T.Vector4(0,0,0,0)},
  depthRow:{value:new T.Vector4()}
}
Object.assign(mirror.material.uniforms,reprojection,{impacts,activeWaves:active,mood,skySun:weatherSky.skySun})
export function water(scene, camera, sun) {
  mirror.material.uniforms.lightTransform={value:sun.shadow.matrix}
  mirror.material.uniforms.shadowField={value:null}
  const update = mirror.onBeforeRender
  let last=-1
  const oldCamera=new T.Matrix4()
  const orientation=new T.Quaternion(),origin=new T.Vector3()
  const inverse=new T.Matrix4()
  const delta=reprojection.mirrorDelta.value
  mirror.onBeforeRender=function(renderer,scene,view){
    if (view!==camera) return
    expire(time.value)
    mirror.material.uniforms.shadowField.value=sun.shadow.map.texture
    // Keep the previous world-space projection for small steps only.
    const interval=oldCamera.equals(view.matrixWorld)?.095:.033
    delta.set(0,0,0,0)
    if(time.value-last<interval && Math.abs(orientation.dot(view.quaternion))>.9998
      && origin.distanceToSquared(view.position)<.045){
      if(!origin.equals(view.position)){
        // Reflect the vertical displacement, then rotate into the plane's
        // local coordinates before applying the cached texture projector.
        const p=view.position
        delta.set(p.x-origin.x,origin.z-p.z,origin.y-p.y,0)
          .applyMatrix4(mirror.material.uniforms.textureMatrix.value)
      }
      return
    }
    last=time.value
    orientation.copy(view.quaternion)
    origin.copy(view.position)
    oldCamera.copy(view.matrixWorld)
    update.call(this,renderer,scene,view)
    const m=inverse.copy(mirror.camera.projectionMatrix).invert().elements
    // Fold the [0,1] to [-1,1] remapping into the last row of the inverse.
    reprojection.depthRow.value.set(2*m[3],2*m[7],2*m[11],m[15]-m[3]-m[7]-m[11])
  }
  scene.add(mirror)
}

export const tile = new T.MeshPhongMaterial({color:0xe6f5f8,shininess:55,specular:0x97bfd2})
tile.onBeforeCompile=shader=>{
  const uniforms=mirror.material.uniforms
  Object.assign(shader.uniforms,reprojection,{reflected:uniforms.tDiffuse,projector:uniforms.textureMatrix,clock:time,ripples:{value:ripples},shade:{value:shade}})
  shader.vertexShader='varying vec3 floorPoint;\n'+shader.vertexShader.replace('#include <project_vertex>',`
    #include <project_vertex>
    floorPoint=(modelMatrix*vec4(transformed,1.)).xyz;
  `)
  shader.fragmentShader=mirrorUV+`
    varying vec3 floorPoint;
    uniform mat4 projector;
    uniform sampler2D reflected,ripples,shade;
    uniform float clock;
  `+shader.fragmentShader.replace('#include <opaque_fragment>',`
    vec2 p=floorPoint.xz;
    vec2 line=abs(fract(p*.88)-.5)/max(fwidth(p*.88),vec2(.001));
    float seam=1.-smoothstep(.0,.85,min(line.x,line.y));
    outgoingLight*=(1.-seam*.135)*(1.-.33*texture2D(shade,p/${(2*floorRadius).toFixed(1)}+.5).r);
    if(cameraPosition.y>0.){
      vec4 q=projector*vec4(p.x,-p.y,0.,1.);
      vec2 uv=mirrorUV(q);
      vec3 sheen=texture2D(reflected,uv).rgb*.4;
      sheen+=texture2D(reflected,uv+vec2(.001,.003)).rgb*.3;
      sheen+=texture2D(reflected,uv-vec2(.001,.003)).rgb*.3;
      outgoingLight=mix(outgoingLight,sheen,.07+.21*pow(1.-normalize(cameraPosition-floorPoint).y,3.));
    }
    float edge=min(length(p)-10.,length((p-vec2(0.,21.))*vec2(.8,1.))-5.4);
    vec2 swell=texture2D(ripples,p*.073+clock*vec2(.005,.002)).gb;
    float shimmer=.36+.14*(swell.x+swell.y);
    outgoingLight+=vec3(.02,.21,.23)*shimmer*(1.-smoothstep(0.,2.,edge));
    #include <opaque_fragment>
  `)
}

export function glass(tint,opacity,bubble=false,bandStrength=.22) {
  return new T.ShaderMaterial({
    defines:bubble?{SOAP_FILM:1}:{},
    uniforms:{...weatherSky,tint:{value:new T.Color(tint)},density:{value:opacity},soap:{value:bubble?1:0},focus:{value:-1}},
    side:bubble?T.FrontSide:T.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true,
    vertexShader:`
      varying vec3 N,P;
      #ifdef SOAP_FILM
        uniform int focus;
        varying float selected;
      #endif
      void main(){
        N=mat3(modelMatrix)*normal;
        vec4 local=vec4(position,1.);
        #ifdef USE_INSTANCING
          local=instanceMatrix*local;
        #endif
        #ifdef SOAP_FILM
          selected=float(gl_InstanceID==focus);
        #endif
        P=(modelMatrix*local).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
      }`,
    fragmentShader:skyGLSL+`
      varying vec3 N,P;
      #ifdef SOAP_FILM
        varying float selected;
      #endif
      uniform vec3 tint;
      uniform float density,soap;
      void main(){
        vec3 eye=normalize(cameraPosition-P);
        vec3 n=normalize(N);
        float rim=1.-abs(dot(eye,n));
        vec3 r=reflect(-eye,n);
        float shine=pow(max(0.,dot(r,skySun)),24.)*mood.x+pow(max(0.,dot(r,normalize(vec3(.4,.8,.2)))),65.);
        float band=smoothstep(.96,1.,sin(r.y*15.))*${bandStrength.toFixed(3)};
        vec3 c=mix(tint*(1.-.58*mood.w-.26*mood.z),daylight(r),.22+.35*rim);
        c+=soap*(.16+.16*cos(vec3(1.,3.,5.)+rim*14.));
        float f=pow(rim,2.5);
        #ifdef SOAP_FILM
          // A pearl edge on the soap film instead of a permanent crosshair.
          f+=selected*.55*smoothstep(.35,.76,rim);
        #endif
        c+=vec3(shine*1.6+f*.68+band)*(1.-.47*mood.w-.15*mood.z);
        gl_FragColor=vec4(c,min(.98,density+f*.67+shine+band*.56));
        #include <colorspace_fragment>
      }`
  })
}
