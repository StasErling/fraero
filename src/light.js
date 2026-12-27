import * as T from 'three'
import { Reflector } from 'three/addons/objects/Reflector.js'
import { floorRadius, domeRadius } from './site.js'
import { ripples, waterLightGLSL, shade, sunDirection } from './optics.js'

export const time = { value: 0 }
const noise = new T.DataTexture(crypto.getRandomValues(new Uint8Array(256*256)),256,256,T.RedFormat)
noise.wrapS = noise.wrapT = T.RepeatWrapping
noise.magFilter = noise.minFilter = T.LinearFilter
noise.needsUpdate = true

const skyGLSL = `
uniform vec3 sun;
vec3 daylight(vec3 d) {
  vec3 sky = mix(vec3(.84,.98,1.),vec3(.024,.39,.99),smoothstep(-.05,.6,d.y));
  sky = mix(sky,vec3(.015,.22,.85),smoothstep(.55,1.,d.y));
  float l = max(0.,dot(d,sun));
  return sky + vec3(1.,.91,.73)*(pow(l,20.)*.145+pow(l,260.)*1.35+pow(l,2000.)*4.);
}
`
export function daylight(scene) {
  scene.background = new T.Color(0xc9f6ff)
  scene.fog = new T.FogExp2(0xcdeefa, .008)
  const sky = new T.Mesh(new T.SphereGeometry(290,48,32), new T.ShaderMaterial({
    side:T.BackSide, depthWrite:false,
    uniforms:{sun:{value:sunDirection}, clock:time, grain:{value:noise}},
    vertexShader:`
      varying vec3 ray;
      void main(){
        ray = position - cameraPosition;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }`,
    fragmentShader:skyGLSL+`
      uniform float clock;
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
        float opacity=smoothstep(.525,.69,cloud)*smoothstep(.03,.25,d.y);
        float s=max(0.,dot(d,sun));
        vec3 c=mix(daylight(d),vec3(.96,1.,1.)*(.92+cloud*.3),opacity*.95);
        c+=vec3(1.,.92,.74)*(pow(s,95.)*.64+pow(s,700.)*3.+smoothstep(.99964,.99983,s)*12.);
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
  scene.add(light,new T.HemisphereLight(0xe1f0ff,0xb6dded,1.14))
  return light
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
    uniforms:{ tDiffuse:{value:null},textureMatrix:{value:null},color:{value:null},clock:time,ripples:{value:null},sun:{value:sunDirection} },
    vertexShader:`
      uniform mat4 textureMatrix;
      varying vec4 projected;
      varying vec3 point;
      void main(){
        point = (modelMatrix*vec4(position,1.)).xyz;
        projected=textureMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:waterLightGLSL+mirrorUV+`
      uniform sampler2D tDiffuse;
      uniform vec3 sun;
      uniform sampler2D shadowField;
      uniform mat4 lightTransform;
      varying vec3 point;
      varying vec4 projected;
      void main(){
        vec2 p=point.xz;
        vec3 eye=normalize(cameraPosition-point);
        vec3 waves=rippleField(p*1.72);
        vec2 bump=waves.gb;
        vec3 probe=(lightTransform*vec4(point,1.)).xyz;
        vec4 moments=texture2D(shadowField,probe.xy+bump*.00057);
        vec2 distribution=moments.rb+moments.ga/255.;
        float lit=smoothstep(-.003,.003,distribution.x-probe.z+distribution.y*.26);
        vec3 normal=normalize(vec3(bump.x*.17,1.,bump.y*.2));
        float fresnel=pow(1.-clamp(dot(eye,normal),0.,1.),3.);
        vec2 uv=mirrorUV(projected)+bump*vec2(.025,.055);
        vec3 reflection=texture2D(tDiffuse,uv).rgb;
        vec2 bottom=p-eye.xz*.78+bump*.24;
        vec2 tile=abs(fract(bottom*2.)-.5);
        float grout=smoothstep(.47,.5,max(tile.x,tile.y));
        float caustic=rippleField(bottom*1.07).r;
        float depth=smoothstep(0.,6.,10.-length(p));
        vec3 pool=mix(vec3(.008,.44,.62),vec3(.002,.23,.43),depth);
        pool+=lit*vec3(.061,.48,.29);
        pool+=(.1*grout+caustic*(.27+.64*lit))*vec3(.62,1.,.97)*(1.-depth*.7);
        vec3 c=mix(pool,reflection,.22+.62*fresnel);
        c+=pow(clamp(waves.r*.69,0.,1.),4.)*(.46+lit*1.5);
        c+=pow(max(0.,dot(reflect(-eye,normal),sun)),290.)*4.*lit;
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`
  }
})
mirror.rotation.x=-Math.PI/2
mirror.position.y=-.12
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
Object.assign(mirror.material.uniforms,reprojection)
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
  Object.assign(shader.uniforms,reprojection,{reflected:uniforms.tDiffuse,projector:uniforms.textureMatrix,clock:time,grain:{value:noise},shade:{value:shade}})
  shader.vertexShader='varying vec3 floorPoint;\n'+shader.vertexShader.replace('#include <project_vertex>',`
    #include <project_vertex>
    floorPoint=(modelMatrix*vec4(transformed,1.)).xyz;
  `)
  shader.fragmentShader=mirrorUV+`
    varying vec3 floorPoint;
    uniform mat4 projector;
    uniform sampler2D reflected,grain,shade;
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
    float shimmer=texture2D(grain,p*.014+clock*.002).r;
    outgoingLight+=vec3(.02,.21,.23)*shimmer*(1.-smoothstep(0.,2.,edge));
    #include <opaque_fragment>
  `)
}

export function glass(tint,opacity,bubble=false,bandStrength=.22) {
  return new T.ShaderMaterial({
    uniforms:{tint:{value:new T.Color(tint)},density:{value:opacity},sun:{value:sunDirection},soap:{value:bubble?1:0}},
    side:bubble?T.FrontSide:T.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true,
    vertexShader:`
      varying vec3 N,P;
      void main(){
        N=mat3(modelMatrix)*normal;
        vec4 local=vec4(position,1.);
        #ifdef USE_INSTANCING
          local=instanceMatrix*local;
        #endif
        P=(modelMatrix*local).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
      }`,
    fragmentShader:skyGLSL+`
      varying vec3 N,P;
      uniform vec3 tint;
      uniform float density,soap;
      void main(){
        vec3 eye=normalize(cameraPosition-P);
        vec3 n=normalize(N);
        float rim=1.-abs(dot(eye,n));
        vec3 r=reflect(-eye,n);
        float shine=pow(max(0.,dot(r,sun)),24.)+pow(max(0.,dot(r,normalize(vec3(.4,.8,.2)))),65.);
        float band=smoothstep(.96,1.,sin(r.y*15.))*${bandStrength.toFixed(3)};
        vec3 c=mix(tint,daylight(r),.22+.35*rim);
        c+=soap*(.16+.16*cos(vec3(1.,3.,5.)+rim*14.));
        float f=pow(rim,2.5);
        c+=vec3(shine*1.6+f*.68+band);
        gl_FragColor=vec4(c,min(.98,density+f*.67+shine+band*.56));
        #include <colorspace_fragment>
      }`
  })
}
