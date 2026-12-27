import * as T from 'three'
import {basins,floorRadius} from './site.js'
import {mood} from './climate.js'
import {spring,paths,decks} from './paths.js'

// The same sun drives the shadows, the air, the water and every highlight.
export const sunDirection=new T.Vector3().setFromSphericalCoords(
  1,T.MathUtils.degToRad(90-41),T.MathUtils.degToRad(180+37))

// A tileable light field. Red stores the ridges of the ripples, GB the slopes.
// Only two texture reads are needed to animate their interference.
function makeRipples(){
  const size=384, period=9, data=new Uint8Array(size*size*4)
  const {sin,cos,PI}=Math
  for(let i=0;i<size*size;i++){
    const u=i%size/size*2*PI,v=Math.floor(i/size)/size*2*PI
    const a=sin(3*u+2*v)+.45*sin(5*v-6*u)+.18*cos(9*u+7*v)
    const b=cos(3*v-2*u)+.48*cos(5*u+6*v)+.19*sin(9*v-7*u)
    const x=u*period/(2*PI)+.26*a, y=v*period/(2*PI)+.26*b
    let best=3,next=3
    for(let j=Math.floor(y)-1;j<=Math.floor(y)+1;j++){
      for(let k=Math.floor(x)-1;k<=Math.floor(x)+1;k++){
        const key=(j+period)%period*period+(k+period)%period
        const dx=k+.5+.39*sin(key*92.8)-x
        const dy=j+.5+.39*cos(key*73.9)-y
        const d=dx*dx+dy*dy
        next=Math.min(next,Math.max(d,best))
        best=Math.min(best,d)
      }
    }
    const distance=Math.sqrt(next)-Math.sqrt(best)
    data[4*i]=Math.min(255,195*Math.exp(-distance*34)+60*Math.exp(-distance*6))
    data[4*i+1]=128+a*69
    data[4*i+2]=128+b*69
    data[4*i+3]=255
  }
  const texture=new T.DataTexture(data,size,size)
  texture.wrapS=texture.wrapT=T.RepeatWrapping
  texture.generateMipmaps=true
  texture.minFilter=T.LinearMipmapLinearFilter
  texture.magFilter=T.LinearFilter
  texture.needsUpdate=true
  return texture
}

export const ripples=makeRipples()
export const waterLightGLSL=`
  uniform sampler2D ripples;
  uniform float clock;
  vec3 rippleField(vec2 p){
    vec2 shift=vec2(.014,.007)*clock;
    vec3 a=texture2D(ripples,p*.134+shift).rgb;
    vec3 b=texture2D(ripples,p.yx*vec2(.168,-.19)-shift*.68+.046*a.gb).rgb;
    return vec3(a.r*b.r*2.7+.36*(a.r+b.r),a.gb+b.bg-1.);
  }`

// Precompute soft bounce regions and contact shade once in floor coordinates.
function field(draw){
  const c=document.createElement('canvas')
  c.width=c.height=768
  const ctx=c.getContext('2d')
  ctx.fillRect(0,0,c.width,c.height)
  ctx.translate(c.width/2,c.height/2)
  ctx.scale(c.width/(2*floorRadius),c.height/(2*floorRadius))
  function spot(x,z,rx,rz,strength){
    ctx.save()
    ctx.translate(x,z)
    ctx.scale(rx,rz)
    const falloff=ctx.createRadialGradient(0,0,0,0,0,1)
    falloff.addColorStop(0,'rgba(255,255,255,'+strength+')')
    falloff.addColorStop(.5,'rgba(255,255,255,'+strength*.72+')')
    falloff.addColorStop(1,'rgba(255,255,255,0)')
    ctx.fillStyle=falloff
    ctx.fillRect(-1,-1,2,2)
    ctx.restore()
  }
  draw(spot)
  const texture=new T.CanvasTexture(c)
  texture.flipY=false
  return texture
}
export const bounce=field(spot=>{
  for(const p of [...basins,spring,{x:0,z:0,rx:10,rz:10},{x:0,z:21,rx:6.75,rz:5.4}]){
    spot(p.x,p.z,p.rx+5.5,p.rz+5.5,1)
  }
  spot(0,13,13,5,.65)
})
export const shade=field(spot=>{
  for(const {rows,width,style} of paths){
    if(style==='low')continue
    for(let i=0;i<rows.length;i+=3){
      const {x,y,z}=rows[i]
      const r=width*.6+y*.29+1
      spot(x,z,r,r,.21/(1+y*.22))
    }
  }
  for(const {x,y,z,r,inner} of decks){
    if(!inner)spot(x,z,r+y*.38,r+y*.38,.7/(1+y*.1))
  }
  for(let t=1.16;t<2.17;t+=.1)spot(29*Math.cos(t),29*Math.sin(t),8,8,.28)
})

export const floorUV=`(p.xz/${(2*floorRadius).toFixed(1)}+.5)`

// Glazed enamel picks up cool skylight, warm highlights and local pool caustics.
export function enamel(material,time){
  material.onBeforeCompile=shader=>{
    shader.uniforms.mood=mood
    Object.assign(shader.uniforms,{ripples:{value:ripples},bounce:{value:bounce},clock:time,sunDir:{value:sunDirection}})
    shader.vertexShader='varying vec3 enamelPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      enamelPoint=position;
    `)
    shader.fragmentShader=waterLightGLSL+`
      uniform sampler2D bounce;
      uniform vec3 sunDir;
      uniform vec4 mood;
      varying vec3 enamelPoint;
    `+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 p=enamelPoint;
      vec3 n=inverseTransformDirection(normal,viewMatrix);
      vec3 eye=normalize(cameraPosition-p);
      vec3 reflected=reflect(-eye,n);
      float rim=pow(1.-clamp(dot(n,eye),0.,1.),3.);
      float gloss=pow(max(0.,dot(reflected,sunDir)),32.);
      float sky=reflected.y*.5+.5;
      float skylight=1.-.76*mood.w-.48*mood.z;
      outgoingLight+=vec3(.12,.2,.26)*rim*skylight+vec3(1.,.92,.66)*.48*gloss*mood.x;
      outgoingLight+=vec3(.077,.095,.135)*sky*sky*skylight;
      outgoingLight+=vec3(.21,.18,.11)*smoothstep(.88,.995,sky)*mood.x;
      outgoingLight+=vec3(.19,.084,.03)*mood.y*(.19+.81*max(0.,-n.y));
      vec2 grid=abs(fract(p.xz*.6)-.5)/max(fwidth(p.xz*.6),vec2(.001));
      float joint=1.-smoothstep(.0,.85,min(grid.x,grid.y));
      outgoingLight*=1.-.12*joint*smoothstep(.988,1.,n.y)*smoothstep(2.5,4.,p.y);
      if(n.y<.3 && p.y<19.){
        float w=texture2D(bounce,${floorUV}).r*(1.-smoothstep(5.,19.,p.y));
        vec2 plane=p.xz+vec2(.37,.79)*p.y;
        float caustic=rippleField(plane*.84).r;
        outgoingLight+=w*vec3(.055,.185,.217)*(.52+caustic*2.1);
      }
      outgoingLight*=.73+.27*smoothstep(-.05,.42,p.y);
      #include <opaque_fragment>
    `)
  }
  return material
}

// A simple sky reflection with a dark horizon and a line of white roof lights.
export function chrome(material){
  material.onBeforeCompile=shader=>{
    shader.uniforms.sunDir={value:sunDirection}
    shader.uniforms.mood=mood
    shader.fragmentShader='uniform vec4 mood; uniform vec3 sunDir;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 r=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
      float sky=smoothstep(-.07,.08,r.y);
      vec3 tint=mix(vec3(.16,.33,.41),vec3(.56,.82,.96),sky);
      float stripe=1.-smoothstep(.02,.12,abs(r.y-.43));
      float sun=pow(max(0.,dot(r,sunDir)),24.);
      outgoingLight=outgoingLight*.37+tint*(.47+.31*abs(r.y))*(1.-.63*mood.w-.31*mood.z)+stripe*.93+sun*1.6*mood.x;
      #include <opaque_fragment>
    `)
  }
  return material
}

// Small, depth-tested highlights attached to specific pieces of metal and glass.
export function glints(scene,sites,time){
  const geo=new T.BufferGeometry().setFromPoints(sites)
  const mat=new T.ShaderMaterial({
    uniforms:{clock:time,mood},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      uniform float clock;
      uniform vec4 mood;
      varying float glint;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        float phase=dot(position,vec3(15.7,8.6,4.52));
        float strength=.5+.5*sin(phase+clock*.91+dot(normalize(p.xyz),vec3(5.,6.,3.)));
        glint=pow(strength,4.)*(1.-smoothstep(20.,51.,-p.z))*(.12+.88*mood.x);
        gl_PointSize=clamp(800./max(1.,-p.z),12.,94.)*(.52+.48*glint);
        p.xyz-=normalize(p.xyz)*.092;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying float glint;
      void main(){
        vec2 p=gl_PointCoord*2.-1.;
        p=mat2(.98,.19,-.19,.98)*p;
        float d=length(p);
        float rays=exp(-abs(p.x*p.y)*290.)*pow(max(0.,1.-d),3.);
        float halo=exp(-d*d*9.)*.29+exp(-d*d*130.)*.96;
        gl_FragColor=vec4(vec3(1.,.98,.83),glint*(rays+halo));
      }`
  })
  const lights=new T.Points(geo,mat)
  lights.layers.set(1)
  lights.renderOrder=4
  scene.add(lights)
}
