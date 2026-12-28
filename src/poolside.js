import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import goggles from '../models/SwimGoggles.glb' with {type:'bytes'}
import { mood } from './climate.js'

const pi=Math.PI,tau=2*pi
const V=(x,y,z)=>new T.Vector3(x,y,z)
const pearl=0xfffdf1, lagoon=0x05bcbf

// Keep the little fittings in the same draw as the rest of each prop.
function tint(g,hex,alpha=1,shade=()=>1){
  const p=g.attributes.position
  const color=new T.Color(hex),data=new T.BufferAttribute(new Float32Array(p.count*4),4)
  for(let i=0;i<p.count;i++){
    const k=shade(p.getX(i),p.getY(i),p.getZ(i),i)
    data.setXYZW(i,k*color.r,k*color.g,k*color.b,alpha)
  }
  g.setAttribute('color',data)
  g.deleteAttribute('uv')
  if(!g.index)g.setIndex(Array.from({length:p.count},(_,i)=>i))
  return g
}

function batch(name,parts,roughness,transparent=false){
  const material=new T.MeshStandardMaterial({vertexColors:true,roughness,transparent,depthWrite:!transparent})
  const geometry=mergeGeometries(parts)
  geometry.normalizeNormals()
  const mesh=new T.Mesh(geometry,material)
  mesh.name=name
  mesh.receiveShadow=!transparent
  return mesh
}

function turned(profile,hex,alpha,shade,sides=36){
  const points=profile.map(([r,y])=>new T.Vector2(r,y))
  return tint(new T.LatheGeometry(points,sides),hex,alpha,shade)
}

// A slice with an open radial slit over the lip and individual citrus segments.
function lime(parts){
  const start=-pi/2+.19,span=tau-.38
  function slice(g,hex){
    parts.push(tint(g.rotateY(pi/2).translate(0,.248,-.066),hex))
  }
  const rind=new T.Shape()
  rind.absarc(0,0,.052,start,start+span,false)
  rind.lineTo(0,0)
  rind.closePath()
  slice(new T.ExtrudeGeometry(rind,{depth:.012,bevelEnabled:false,curveSegments:18}).translate(0,0,-.006),0x6bb416)
  for(const s of [-1,1]){
    const face=(g,y)=>g.translate(0,0,y).rotateY(s<0?pi:0)
    slice(face(new T.CircleGeometry(.048,36,start,span),.0062),0xefffb2)
    for(let i=0;i<9;i++){
      const a=start+i*span/9+.027
      slice(face(new T.RingGeometry(.006,.044,5,1,a,span/9-.054),.0066),i%2?0xa9e731:0xc2f554)
    }
  }
}

export function lemonade(){
  const solid=[],clear=[]
  // Glazed coaster, heavy foot, curved glass and the meniscus inside it.
  solid.push(tint(new T.CylinderGeometry(.08,.082,.007,36).translate(0,.0035,0),pearl))
  solid.push(turned([[.082,0],[.09,.004],[.091,.009],[.088,.012],[.082,.012],[.079,.007]],pearl))
  solid.push(turned([[.087,.0121],[.082,.0121]],lagoon))
  clear.push(turned([[.029,.007],[.044,.007],[.049,.011],[.05,.021],[.068,.232],
    [.067,.235],[.065,.235],[.064,.232],[.046,.029],[.042,.022],[.029,.022]],0xbef6ff,.13))
  clear.push(tint(new T.CircleGeometry(.029,36).rotateX(pi/2).translate(0,.0073,0),0xbef6ff,.13))
  solid.push(turned([[.028,.022],[.042,.022],[.045,.027],[.059,.19],[.058,.194],[.055,.191],[.009,.191]],
    0xffb400,1,(x,y)=>1.14+3.3*y))
  solid.push(tint(new T.CircleGeometry(.01,16).rotateX(-pi/2).translate(0,.191,0),0xffdb29))
  for(const [x,z,a] of [[-.028,-.013,.42],[.016,-.022,-.31],[.027,.023,.24]]){
    const cube=new RoundedBoxGeometry(.034,.035,.033,1,.006)
    clear.push(tint(cube.rotateY(a).rotateZ(a*.6).translate(x,.19,z),0xa2e1f1,.78))
  }
  for(let i=0;i<34;i++){
    const a=2.4*i,h=.049+(i*19%34)*.004,r=.047+.085*(h-.02)
    const bubble=new T.IcosahedronGeometry(.0011+.00055*(i%3))
    solid.push(tint(bubble.translate(r*Math.cos(a),h,r*Math.sin(a)),0xfff4a8))
  }
  const straw=new T.CatmullRomCurve3([V(-.02,.188,.024),V(-.026,.255,.029),
    V(-.026,.294,.033),V(-.018,.309,.035),V(.059,.343,.039)])
  const tube=new T.TubeGeometry(straw,52,.0065,10)
  const uv=tube.attributes.uv
  tint(tube,pearl)
  const c=new T.Color(lagoon)
  for(let i=0;i<uv.count;i++){
    if((uv.getX(i)*6+uv.getY(i))%1<.48)tube.attributes.color.setXYZ(i,c.r,c.g,c.b)
  }
  const tip=new T.CircleGeometry(.0053,10)
  tip.lookAt(straw.getTangentAt(1))
  solid.push(tube,tint(tip.translate(.059,.343,.039),0x075667))
  lime(solid)
  const model=new T.Group()
  model.name='Lemonade'
  model.add(batch('Fresh lime',solid,.34),batch('Glass and ice',clear,.12,true))
  return model
}


export function poolTowels(){
  const parts=[]
  for(const i of [0,1]){
    const fold=new RoundedBoxGeometry(.61-i*.012,.047,.459-i*.009,2,.023)
    tint(fold,i?0x0dcacc:0x05acbd,1,(x,y,z)=>.68+.32*Math.min(1,(y+.023)*36))
    parts.push(fold.rotateY(i*.037).translate(0,.0235+i*.046,i*.004))
  }
  const model=new T.Group()
  model.name='Pool towels'
  model.add(batch('Cotton',parts,.95))
  return model
}


// Warm bounce from the floor under the canopy, and reflections of the
// skylights on curved glass. Only the game uses the dynamic weather lighting.
function poolLight(shader){
  shader.uniforms.mood=mood
  shader.fragmentShader='uniform vec4 mood;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
    outgoingLight+=diffuseColor.rgb*(.06+.33*mood.x+.08*mood.y);
    #ifdef OPAQUE
      float fuzz=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
      outgoingLight+=diffuseColor.rgb*fuzz*.17;
    #else
      vec3 eye=normalize(vViewPosition);
      vec3 r=inverseTransformDirection(reflect(-eye,normal),viewMatrix);
      float rim=pow(1.-clamp(dot(eye,normal),0.,1.),3.);
      float strip=1.-smoothstep(.006,.057,abs(r.y-.55));
      float gleam=(rim*.85+strip+.12*smoothstep(-.4,.4,r.y))*(.29+.71*mood.x);
      outgoingLight+=vec3(.75,.95,1.)*gleam;
      diffuseColor.a=mix(diffuseColor.a,1.,min(1.,gleam));
    #endif
    #include <opaque_fragment>
  `)
}

function cottonLight(shader){
  poolLight(shader)
  shader.vertexShader='attribute vec3 cloth; varying vec3 local;\n'+shader.vertexShader.replace(
    '#include <begin_vertex>','#include <begin_vertex>\nlocal=cloth;')
  shader.fragmentShader='varying vec3 local;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
    // Fine loops of cotton fade out before they become subpixel.
    vec3 thread=local*1420.;
    float loop=sin(thread.x+sin(thread.z))*sin(thread.z+thread.y)+.65*cos(thread.x*1.6-thread.y);
    outgoingLight*=1.+.105*loop*(1.-smoothstep(1.1,4.,length(fwidth(thread))));
    float hem=abs(abs(local.x)-.252);
    outgoingLight+=vec3(.23,.32,.28)*(1.-smoothstep(.003,.006,hem))*(.33+.67*mood.x);
    #include <opaque_fragment>
  `)
}

// Centimetre-sized contact shadows are smaller than a texel of the dome's
// shadow map. Feather the footprints on the flat cushion and tabletop.
function contact(width,depth,radius){
  const g=new T.PlaneGeometry(width,depth,14,12).rotateX(-pi/2)
  tint(g,0x001623)
  const {color,position}=g.attributes
  for(let i=0;i<position.count;i++){
    const dx=Math.abs(position.getX(i))-width/2+radius
    const dz=Math.abs(position.getZ(i))-depth/2+radius
    const d=Math.hypot(Math.max(0,dx),Math.max(0,dz))
    color.setW(i,.69*(1-T.MathUtils.smoothstep(d,.24*radius,radius)))
  }
  return g
}

export function poolside(scene,seatX,seatZ,angle,tableX,tableZ){
  const towels=poolTowels(),glass=lemonade()
  const fabric=towels.children[0]
  fabric.geometry.setAttribute('cloth',fabric.geometry.attributes.position.clone())
  fabric.material.onBeforeCompile=cottonLight
  for(const mesh of glass.children)mesh.material.onBeforeCompile=poolLight
  // Keep the banks independent. Never draw the tiny fittings in the
  // reflection or from the other side of a lagoon.
  const shade=new T.MeshBasicMaterial({transparent:true,vertexColors:true,depthWrite:false})
  function place(model,x,y,z,yaw,shadow){
    const lod=new T.LOD()
    lod.position.set(x,y,z)
    lod.rotation.y=yaw
    const footprint=new T.Mesh(shadow,shade)
    footprint.position.y=.001
    model.add(footprint)
    lod.addLevel(model,0)
    lod.addLevel(new T.Group(),18,.1)
    lod.traverse(o=>{o.layers.set(1);o.receiveShadow=!!o.material&&!o.material.transparent})
    scene.add(lod)
  }
  const x=seatX+.1*Math.sin(angle),z=seatZ+.1*Math.cos(angle)
  place(glass,tableX+.316,.5565,tableZ-.07,0,contact(.256,.256,.128))
  place(towels,x,.587,z,angle+.09,contact(.706,.558,.107))
  // The goggles sit on the upper fold. Bundle the local GLB for file:// play.
  const data=goggles.buffer.slice(goggles.byteOffset,goggles.byteOffset+goggles.byteLength)
  new GLTFLoader().parse(data,'',({scene:pair})=>{
    pair.position.set(.033,.093,.027)
    pair.rotation.y=-.29
    pair.traverse(o=>{
      o.layers.set(1)
      if(o.isMesh){
        o.material.onBeforeCompile=poolLight
        o.receiveShadow=!o.material.transparent
      }
    })
    towels.add(pair)
  })
}
