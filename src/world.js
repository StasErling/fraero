import {entries,opening,covers} from './below.js'
import {sublevel} from './sublevel.js'
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { seating, fabrics } from './furniture.js'
import { poolside } from './poolside.js'
import { addDetails } from './details.js'
import { reefWall, portholes, speakers } from './site.js'
import { glass, tile, time } from './light.js'
import { lamps, mood } from './climate.js'
import { enamel,chrome,glints } from './optics.js'
import { nursery } from './leaves.js'
import { fitTrees } from './clearance.js'
import { aquariumMaterial, seabed } from './aquarium.js'
import { addFish } from './fish.js'
import { poolToys, clearOfFloats } from './inflatables.js'
import { decks, paths, tower, spring, middle, upper, obstacles, barrier,
  outer, halo, orchard, tideTower, terrace, crown } from './paths.js'
import { floorRadius, railRadius, domeHeight, domeRadius, basins, roofHeight } from './site.js'

export const scene = new T.Scene()
const pi=Math.PI, tau=2*pi, sin=Math.sin, cos=Math.cos
const v=(x,y,z)=>new T.Vector3(x,y,z)
let seed=112
function rand(){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0
  return seed/4294967296
}

const paint=(color,specular=0x516875)=>new T.MeshPhongMaterial({color,specular,shininess:48})
const white=enamel(paint(0xf6faff,0x839bb0),time), lime=paint(0xa6e927), silver=chrome(paint(0x91b3c2,0xffffff))
const highlights=[]
const blue=paint(0x18b6e4), mint=paint(0x43d2c0), grass=paint(0x385724,0x111803)
grass.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec2 lawn;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    lawn=uv*2.-1.;
  `)
  shader.fragmentShader='varying vec2 lawn;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    float r=length(lawn);
    float moss=sin(lawn.x*53.+sin(lawn.y*49.))*sin(lawn.y*68.-sin(lawn.x*64.));
    diffuseColor.rgb*=(.55+.53*smoothstep(.15,.82,r))*(.85+.22*moss);
  `)
}
const light=new T.MeshBasicMaterial()
light.color=lamps
const pane=glass(0x30c7ed,.21), aqua=glass(0x00bdea,.56), soap=glass(0x84ebff,.12,true)
const batches=new Map()
const fineBatches=new Map()
const zone=(x,z)=>Math.floor(x/28)+10*Math.floor(z/28)
function add(geo,mat,x=0,y=0,z=0,fine=false){
  geo.translate(x,y,z)
  const target=fine?fineBatches:batches
  if(!target.has(mat)) target.set(mat,[])
  target.get(mat).push(geo)
}
function finish(source=batches){
  for(const [mat,parts] of source){
    // Keep a small material batch intact. Split the dense architecture so the
    // main view and the pool reflection can reject distant sections separately.
    const groups=new Map()
    for(const g of parts){
      let key=0
      if(parts.length>100||mat===upholstery){
        if(!g.boundingBox)g.computeBoundingBox()
        const centre=g.boundingBox.getCenter(new T.Vector3())
        key=source===batches?zone(centre.x,centre.z):zone(centre.x*.5,centre.z*.5)
      }
      if(!groups.has(key))groups.set(key,[])
      // Preserve the shared vertices of the curved sections.
      if(!g.index){
        const n=g.attributes.position.count
        const index=new Uint32Array(n)
        for(let i=0;i<n;i++)index[i]=i
        g.setIndex(new T.BufferAttribute(index,1))
      }
      groups.get(key).push(g)
    }
    for(const group of groups.values()){
      const mesh=new T.Mesh(mergeGeometries(group),mat)
      mesh.castShadow=source===batches && !mat.transparent && mat!==light && mat!==hills && mat!==meadow
      mesh.receiveShadow=!mat.transparent && mat!==light && mat!==hills && mat!==meadow
      if(source===fineBatches || mat===pane)mesh.layers.set(1)
      scene.add(mesh)
    }
  }
  source.clear()
}
function cylinder(x,y,z,r,h,mat,top=r,segments=32){
  add(new T.CylinderGeometry(top,r,h,segments),mat,x,y,z,r<.095)
}
function tube(points,r,mat,sides=7){
  const path=new T.CatmullRomCurve3(points)
  const count=points.length-1
  const fine=r<.08 || mat===light
  const steps=fine && count>16 ? Math.ceil(count*.68) : count
  add(new T.TubeGeometry(path,steps,r,fine?Math.min(sides,5):sides),mat,0,0,0,fine)
}
function arc(x,y,z,r,a,b,width,mat,rz=r){
  const steps=Math.max(2,Math.ceil(Math.abs(b-a)*Math.max(5+r,7)))
  const points=Array.from({length:steps+1},(_,i)=>{
    const t=a+(b-a)*i/steps
    return v(x+r*cos(t),y,z+rz*sin(t))
  })
  tube(points,width,mat)
}
function wall(x,y,z,r,h,a,b,mat,rz=r){
  const geo=new T.CylinderGeometry(r,r,h,Math.ceil((b-a)*Math.max(r+5,10)),1,true,pi/2-b,b-a)
  add(geo.scale(1,1,rz/r),mat,x,y,z)
}
function rail(x,y,z,r,a,b){
  wall(x,y+.55,z,r,1.08,a,b,pane)
  arc(x,y+1.1,z,r,a,b,.052,silver)
  arc(x,y+.06,z,r,a,b,.065,white)
  for(let i=0,n=Math.ceil((b-a)*r/3.5);i<=n;i++){
    const t=a+i*(b-a)/n
    cylinder(x+r*cos(t),y+.54,z+r*sin(t),.028,1.08,silver,.028,6)
    if(i%3===1)highlights.push(v(x+r*cos(t),y+1.12,z+r*sin(t)))
  }
}
function slab(shape,y,depth,mat){
  const geo=new T.ExtrudeGeometry(shape,{depth,bevelEnabled:false,curveSegments:64})
  add(geo.rotateX(-pi/2),mat,0,y-depth,0)
}
function balcony(r1,r2,a,b,y){
  const shape=new T.Shape()
  shape.absarc(0,0,r2,-a,-b,true)
  shape.absarc(0,0,r1,-b,-a,false)
  shape.closePath()
  slab(shape,y,.63,white)
  for(const r of [r1,r2]){
    rail(0,y,0,r,a,b)
    arc(0,y-.48,0,r,a,b,.16,white)
    arc(0,y-.26,0,r,a,b,.054,light)
    arc(0,y-.63,0,r,a,b,.034,mint)
  }
  for(const t of [a,b]){
    const end=(r,h)=>v(r*cos(t),y+h,r*sin(t))
    panels([[end(r1,.02),end(r2,.02),end(r2,1.08),end(r1,1.08)]],pane)
    tube([end(r1,1.1),end(r2,1.1)],.052,silver)
    tube([end(r1,.06),end(r2,.06)],.065,white)
  }
}

const plants=nursery(time,zone)
const {shrub}=plants
const trees=[]
function palm(x,y,z,h,base){
  trees.push({x,y,z,h,base,lean:(rand()-.5)*Math.min(1.3,h*.24)})
}

function plantTrees(){
  fitTrees(trees,[batches,fineBatches])
  const bark=paint(0xbc9a72,0x23170a)
  bark.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 fibre;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      fibre=vec3(uv.x,position.y,uv.y);
    `)
    shader.fragmentShader='varying vec3 fibre;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float a=fibre.x*6.2831853;
      float y=fibre.y*6.8+.21*sin(a*2.+fibre.y*2.)+.057*sin(a*7.+fibre.y);
      float grain=sin(a*39.+sin(a*18.+y*.67)+sin(a*9.-y*.44));
      float ring=fract(y+.025*grain);
      float edge=smoothstep(.65,.94,ring)-smoothstep(.94,1.,ring);
      float band=.64+.46*smoothstep(.01,.29,ring)+.15*edge-.26*smoothstep(.94,1.,ring);
      diffuseColor.rgb*=mix(vec3(1.),vec3(.39,.8,.42),smoothstep(.83,1.,fibre.z));
      diffuseColor.rgb*=band*(.68+.39*smoothstep(0.,.26,fibre.z))+.087*grain+.078*sin(a*13.+y);
    `)
  }
  for(const {x,y,z,h,lean,base} of trees){
    if(base)base.top=y+h+.54
    if(!h){
      shrub(x,y,z,1.08,14)
      continue
    }
    const r=Math.min(.29,.089+h*.034)
    const trunk=new T.CylinderGeometry(.63*r,r,h,12,12)
    const pos=trunk.attributes.position
    for(let i=0;i<pos.count;i++){
      const t=pos.getY(i)/h+.5
      const thickness=.89+.15*(1-t)**8+.16*t**11+.024*sin(t*24)
      pos.setX(i,pos.getX(i)*thickness+lean*t*t)
      pos.setZ(i,pos.getZ(i)*thickness)
    }
    trunk.computeVertexNormals()
    add(trunk,bark,x,y+h/2,z)
    plants.crown(x+lean,y+h,z,h)
  }
  trees.length=0
}
function planter(x,z,r,h=0,y=0,aroundColumn=false){
  const base={x,z,r,base:y,top:y+1.1}
  obstacles.push(base)
  cylinder(x,y+.27,z,r*.87,.54,white,r)
  arc(x,y+.51,z,r,0,tau,.062,white)
  arc(x,y+.427,z,r*.981,0,tau,.019,silver)
  arc(x,y+.081,z,r*.893,0,tau,.024,mint)
  cylinder(x,y+.55,z,r*.96,.05,grass)
  if(h)palm(x,y+.56,z,h,base)
  else if(!aroundColumn)shrub(x,y+.57,z,Math.min(1.48,r*.85),10)
  const n=Math.ceil(6+r*3)
  for(let i=0;i<n;i++){
    const t=i*tau/n
    const ring=aroundColumn?.78:.65
    const scale=Math.min(1.05,r*(.47+rand()*.32))
    shrub(x+cos(t)*r*ring,y+.56,z+sin(t)*r*ring,scale,6)
    plants.border(x,z,y+.57,r,t+pi/n)
    if(r>1.3&&i%3===0)shrub(x+cos(t)*r*.3,y+.56,z+sin(t)*r*.3,Math.min(1.56,scale*1.52),7)
  }
}

const ribStep=tau/44
function dome(){
  const shell=paint(0xcbe4ef)
  for(let i=0;i<44;i++){
    const a=i*ribStep
    const points=[]
    for(let j=0;j<=32;j++){
      const t=1.5*j/32
      points.push(v(domeRadius*cos(t)*cos(a),domeHeight*sin(t),domeRadius*cos(t)*sin(a)))
    }
    tube(points,i%4===0?.19:.084,shell)
  }
  for(const t of [.18,.43,.69,.93,1.16,1.36,1.5]){
    arc(0,domeHeight*sin(t),0,domeRadius*cos(t),0,tau,.085,shell)
  }
  wall(0,4.4,0,floorRadius,8.8,0,tau,glass(0x89e6ff,.06,false,.055))
  // Seat the glass and the ribs in one sill. Overlap the tile and the
  // outside ground so chords with different segment counts leave no cracks.
  const sill=[
    [domeRadius+.25,-.28],[domeRadius+.25,.04],[domeRadius+.2,.1],
    [floorRadius-.05,.1],[floorRadius-.1,.05],[floorRadius-.1,-.08]
  ]
  add(new T.LatheGeometry(sill.map(([r,y])=>new T.Vector2(r,y)),264),shell)
  // A continuous slope beneath the separate hills, visible through the glass.
  const lawn=[[180,-4],[94,-1.7],[73,-.38],[domeRadius,-.12]]
  add(new T.LatheGeometry(lawn.map(([r,y])=>new T.Vector2(r,y)),176),meadow)
  for(let i=0;i<34;i++){
    const a=tau*i/34,r=domeRadius+44+rand()*29
    const hill=new T.SphereGeometry(1,40,11,0,tau,0,pi*.5)
    add(hill.scale(36+rand()*12,13+rand()*19,43),i%2?hills:meadow,r*cos(a),-7,r*sin(a))
  }
  finish()
}
const hills=paint(0x88d421,0x0),meadow=paint(0x63bf26,0x0)
for(const material of [hills,meadow]){
  material.onBeforeCompile=shader=>{
    shader.uniforms.mood=mood
    shader.vertexShader='varying vec3 meadowPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      meadowPoint=position;
    `)
    shader.fragmentShader='uniform vec4 mood; varying vec3 meadowPoint;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec2 p=meadowPoint.xz;
      float sunlight=.5+.5*sin(p.x*.2+sin(p.y*.35))*cos(p.y*.28);
      float height=smoothstep(-3.,17.,meadowPoint.y);
      outgoingLight*=mix(vec3(.38,.57,.65),vec3(1.13,1.1,.78),height)*(.8+.24*sunlight);
      outgoingLight+=vec3(.18,.16,.017)*height*height*mood.x;
      outgoingLight*=1.-.52*mood.z-.56*mood.w;
      #include <opaque_fragment>
    `)
  }
}
function floor(){
  const path=new T.Shape()
  path.absarc(0,0,floorRadius,0,tau)
  const pool=new T.Path(),lagoon=new T.Path()
  pool.absellipse(0,-21,6.75,5.4,0,tau,true)
  lagoon.absarc(0,0,10,0,tau,true)
  const pool3=new T.Path()
  pool3.absellipse(spring.x,-spring.z,spring.rx,spring.rz,0,tau,true)
  path.holes.push(pool,lagoon,pool3)
  const openings=entries.map(({x,z})=>[x,x+opening,z-2,z+2])
  for(const [a,b,c,d] of [...openings,...covers]){
    const cut=new T.Path()
    cut.moveTo(a,-c)
    cut.lineTo(b,-c)
    cut.lineTo(b,-d)
    cut.lineTo(a,-d)
    cut.closePath()
    path.holes.push(cut)
  }
  for(const {x,z,rx,rz} of basins){
    const bay=new T.Path()
    bay.absellipse(x,-z,rx,rz,0,tau,true)
    path.holes.push(bay)
    arc(x,0,z,rx,0,tau,.14,white,rz)
    arc(x,.015,z,rx+.22,0,tau,.044,mint,rz+.22)
  }
  arc(spring.x,0,spring.z,spring.rx,0,tau,.125,white,spring.rz)
  arc(spring.x,.025,spring.z,spring.rx+.17,0,tau,.045,mint,spring.rz+.17)
  const ground=new T.Mesh(new T.ShapeGeometry(path,100).rotateX(-pi/2),tile)
  ground.renderOrder=2
  ground.layers.set(1)
  ground.receiveShadow=true
  scene.add(ground)
  // Sample both lips on the same closed ellipse. The thinner accent used
  // fewer segments and left intermittent slivers of tile between the tubes.
  for(const [offset,height,width,material] of [[0,0,.115,white],[.139,.026,.036,lime]]){
    const points=Array.from({length:64},(_,i)=>{
      const a=i*tau/64
      return v((6.75+offset)*cos(a),height,21+(5.4+offset)*sin(a))
    })
    add(new T.TubeGeometry(new T.CatmullRomCurve3(points,true),160,width,10,true),material,0,0,0,material===lime)
  }
  arc(0,0,0,10,0,tau,.16,white)
  arc(0,.01,0,10.22,0,tau,.045,blue)
  rail(0,0,0,railRadius,0,tau)
  for(const x of [3.05,3.77]){
    const z=21+5.4*Math.sqrt(1-(x/6.75)**2)
    tube([v(x,-.45,z-.55),v(x,.48,z-.55),v(x,.71,z-.42),v(x,.79,z),
      v(x,.69,z+.38),v(x,.04,z+.55)],.041,silver,12)
    cylinder(x,.023,z+.55,.097,.046,silver)
    obstacles.push({x,z:z+.55,r:.1,top:.84})
    highlights.push(v(x,.79,z))
  }
  for(const [x,z,r,h] of [[-8.62,23.5,1.46,3.8],[7.98,22.94,1.23,2.67],
    [6.8,14.25,.84,0],[0,33,1.6,6]]){
    planter(x,z,r,h)
  }
  // Keep the banks between the bridge piers clear of the bearing columns.
  for(const [x,z,r,h] of [
    [-16,24,1.67,6],[-24,19.5,1.58,4.2],[-29,11.8,1.52,4.1],[-28,7.15,1.46,4],
    [-25,-4,1.54,4.1],[-28.3,-9.6,1.7,4.5],[-25.5,-18.7,1.75,6.6],
    [-20,-24.4,1.45,3.8],[22,-23.8,1.92,5.3],[29,-16,1.78,4.7]
  ])planter(x,z,r,h)
}
const {seat,table,material:upholstery}=seating({add,cylinder,arc,obstacles,white,silver,mint,shrub})
function lounge(){
  // Two quiet banks, with an unobstructed walk through the colonnade.
  const southTable=[-12.72,35.63],eastSeat=[48.2,16.98,-1.92]
  seat(-14.21,35.12,.31,fabrics.lime)
  seat(-11.74,34.48,-.38,fabrics.lagoon)
  table(...southTable)
  seat(...eastSeat,fabrics.ocean)
  seat(49.76,15.23,-1.41,fabrics.mint)
  table(48.08,15.27)
  poolside(scene,...eastSeat,...southTable)
  // The slab overhangs the whole collar at each end of the colonnade.
  const start=speakers[0].a-.04,end=speakers.at(-1).a+.04
  balcony(23,35,start,end,5.6)
  // Soft green lacquer with some fill from the pool below the shade.
  const support=paint(0x9edd34)
  support.onBeforeCompile=shader=>{
    shader.uniforms.mood=mood
    shader.fragmentShader='uniform vec4 mood;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      float edge=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
      outgoingLight-=.32*reflectedLight.directDiffuse;
      outgoingLight+=(diffuseColor.rgb*.22+vec3(.04,.115,.14)*edge*edge)*(.17+.83*mood.x);
      #include <opaque_fragment>
    `)
  }
  for(const [i,s] of speakers.entries()){
    const {a}=s,x=32*cos(a),z=32*sin(a)
    // Recessed grille, polished bezel and narrow enamel slats.
    const disc=(r,offset,depth,mat)=>add(new T.CylinderGeometry(r,r,depth,28)
      .rotateZ(pi/2).rotateY(-a),mat,s.x-offset*cos(a),s.y,s.z-offset*sin(a),true)
    disc(.186,-.024,.106,white)
    disc(.166,.033,.017,silver)
    disc(.148,.042,.009,blue)
    for(let j=-5;j<=5;j++){
      const h=j*.024,w=2*Math.sqrt(.144**2-h*h)
      add(new T.BoxGeometry(.012,.011,w).rotateY(-a),white,s.x-.052*cos(a),s.y+h,s.z-.052*sin(a),true)
    }
    cylinder(x,2.34,z,.33,4.68,support,.47)
    planter(x,z,i%2?1.06:.93,0,0,true)
    const collar=new T.LatheGeometry([[.461,4.62],[.502,4.65],[.509,4.72],
      [.534,4.79],[.598,4.85],[.728,4.91],[.746,4.98]].map(p=>new T.Vector2(...p)),32)
    add(collar,white,x,0,z)
    arc(x,4.646,z,.49,0,tau,.024,silver)
    arc(x,4.594,z,.467,0,tau,.024,light)
    tube([v(x,4.91,z),v(23.05*cos(a),4.91,23.05*sin(a))],.11,lime)
  }
  // Return the underside trim across both ends, including the strip lights.
  for(const a of [start,end]){
    const across=(r,y)=>v(r*cos(a),y,r*sin(a))
    tube([across(23,4.97),across(35,4.97)],.061,mint)
    tube([across(23,5.12),across(35,5.12)],.085,white)
  }
  for(const r of [24,27,30,34])arc(0,4.94,0,r,start,end,.049,light)
}
const stream=paint(0x00d9eb,0xffffff)
stream.onBeforeCompile=shader=>{
  shader.uniforms.clock=time
  shader.vertexShader='varying vec2 streamPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    streamPoint=position.xz;
  `)
  shader.fragmentShader='varying vec2 streamPoint; uniform float clock;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
    float t=streamPoint.x*3.+clock*1.6;
    float w=sin(t+sin(streamPoint.y*14.-clock))+cos(streamPoint.y*18.+sin(t*.7));
    outgoingLight+=vec3(.52,.67,.7)*smoothstep(1.3,1.95,w);
    #include <opaque_fragment>
  `)
}

// Loft the decks, stairs and glass from the same cross sections used for walking.
function panels(quads,mat){
  const vertices=[]
  for(const [a,b,c,d] of quads){
    for(const p of [a,b,c,a,c,d])vertices.push(p.x,p.y,p.z)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(vertices.length/3*2),2))
  geo.computeVertexNormals()
  add(geo,mat)
}

function band(rows,left,right,top,bottom,mat,stairs=false){
  const faces=[]
  for(let i=1;i<rows.length;i++){
    const a=rows[i-1],b=rows[i]
    const height=stairs?Math.max(a.y,b.y):0
    const aTop=stairs?height-a.y:top,bTop=stairs?height-b.y:top
    const al=a.at(left,aTop),ar=a.at(right,aTop),bl=b.at(left,bTop),br=b.at(right,bTop)
    const ul=a.at(left,bottom),ur=a.at(right,bottom),vl=b.at(left,bottom),vr=b.at(right,bottom)
    faces.push([al,ar,br,bl],[ul,vl,vr,ur],[al,bl,vl,ul],[ar,ur,vr,br])
    if(stairs||i===1)faces.push([al,ul,ur,ar])
    if(stairs||i===rows.length-1)faces.push([bl,br,vr,vl])
  }
  panels(faces,mat)
}

function handrail(rows,offset,accent,low){
  const height=low?.83:1.07
  const side=offset>0?1:-1
  const panes=[]
  for(let i=1;i<rows.length;i++){
    const a=rows[i-1],b=rows[i]
    panes.push([a.at(offset),b.at(offset),b.at(offset,height),a.at(offset,height)])
  }
  panels(panes,pane)
  const edge=(y,r,mat)=>tube(rows.map(row=>row.at(offset,y)),r,mat)
  edge(height,.048,silver)
  edge(.045,.065,white)
  edge(-.18,.15,white)
  edge(-.085,.087,accent)
  tube(rows.map(row=>row.at(offset+side*.135,-.19)),.034,light)
  const spans=Math.ceil((rows.length-1)/7)
  for(let j=0;j<=spans;j++){
    const i=Math.round(j*(rows.length-1)/spans)
    const p=rows[i].at(offset)
    cylinder(p.x,p.y+height/2,p.z,.026,height,silver,.026,6)
    if(j%3===1)highlights.push(rows[i].at(offset,height+.02))
    if((j===0||j===spans)&&p.y===0){
      cylinder(p.x,.057,p.z,.087,.114,silver,.07,12)
      add(new T.SphereGeometry(.052,10,6),silver,p.x,height,p.z,true)
    }
  }
}

function promenade(path){
  const {rows,style,width,stairs}=path
  const left=-width/2,right=style==='river'?width/2-1.42:width/2
  const accent=stairs?lime:mint
  band(rows,left,right,-.012,style==='low'?-.13:-.39,white,stairs)
  handrail(rows,left,accent,style==='low')
  handrail(rows,right,accent,style==='low')
  const gardenSide=bridgeBeds.get(path.name)
  if(gardenSide){
    const edge=width*.5
    const strip=rows.slice(2,-2)
    const a=gardenSide*edge,b=gardenSide*(edge+.47)
    band(strip,Math.min(a,b),Math.max(a,b),.21,-.19,white)
    tube(strip.map(row=>row.at(b,.19)),.062,mint)
    for(let i=1;i<strip.length-1;i++){
      const p=strip[i].at(b-gardenSide*.055,.2)
      const dir=p.clone().sub(strip[i].at(a,.22))
      // Short trailers above the west balcony leave room for its handrail.
      const drop=path.name==='treetops'&&Math.hypot(p.x,p.z)<33.3?.42:1.65
      plants.cascade(p.x,p.y,p.z,Math.atan2(dir.z,dir.x),.48+rand()**2*drop,true)
    }
  }
  if(style==='tunnel')skyTunnel(rows,width/2)
  if(stairs){
    for(let i=1;i<rows.length;i++){
      const a=rows[i-1],b=rows[i]
      const lower=a.y<b.y?a:b
      const h=Math.abs(a.y-b.y)-.044
      tube([lower.at(left+.14,h),lower.at(right-.14,h)],.014,light,4)
    }
  }
  if(style==='river'){
    band(rows,right,width/2,-.04,-.76,aqua)
    band(rows,right,width/2,-.015,-.06,stream)
    tube(rows.map(row=>row.at(width/2,-.05)),.085,white)
    tube(rows.map(row=>row.at(width/2,-.72)),.07,light)
    // Close the end of the water channel where the path narrows at a landing.
    for(const row of [rows[0],rows.at(-1)]){
      panels([[row.at(right),row.right,row.at(width/2,1.08),row.at(right,1.08)]],pane)
      tube([row.at(right,1.07),row.at(width/2,1.1)],.05,silver)
      tube([row.at(right,.05),row.at(width/2,.06)],.069,white)
    }
  }
}

// Never plant in the river channel or in a landing's approach.
const bridgeBeds=new Map([['reef',1],['canopy',-1],['orchids',1],['river',-1],
  ['strand',-1],['estuary',-1],['high-west',1],['treetops',-1],['sunrise',-1],['spire',-1]])

function skyTunnel(rows,r){
  const windows=[]
  const arches=rows.map(row=>{
    const points=[row.at(-r,1.05)]
    for(let i=0;i<=18;i++){
      const t=pi*i/18
      points.push(row.at(-r*cos(t),1.63+r*sin(t)))
    }
    points.push(row.at(r,1.05))
    return points
  })
  for(let i=0;i<arches.length;i++){
    const before=arches[i-1],now=arches[i]
    if(i%5===0 || i===arches.length-1)tube(now,.097,i%10===0?lime:white)
    if(!before)continue
    for(let j=1;j<now.length;j++)windows.push([before[j-1],before[j],now[j],now[j-1]])
  }
  panels(windows,pane)
  for(const j of [4,16])tube(arches.map(a=>a[j]),.047,light)
}

function landing(node){
  const {x,y,z,r,edges}=node
  if(node.inner){
    const ring=new T.Shape()
    ring.absarc(x,-z,r,0,tau)
    const opening=new T.Path()
    opening.absarc(x,-z,node.inner,0,tau,true)
    ring.holes.push(opening)
    slab(ring,y-.01,.81,white)
    rail(x,y,z,node.inner,0,tau)
    arc(x,y-.4,z,node.inner,0,tau,.12,mint)
    arc(x,y-.72,z,node.inner,0,tau,.07,light)
  }else{
    cylinder(x,y-.33,z,r,.64,white,r,72)
    cylinder(x,y-.82,z,r*.68,.4,white,r*.98,64)
  }
  for(const [a,b] of edges){
    if(!glazedDecks.has(node))rail(x,y,z,r,a,b)
    arc(x,y-.43,z,r,a,b,.155,white)
    arc(x,y-.24,z,r,a,b,.052,light)
    arc(x,y-.63,z,r-.04,a,b,.045,mint)
  }
  // The high central room hangs clear of the lagoon crossing below.
  if(y===middle || node===orchard){
    cylinder(x,(y-1)/2,z,.79,y-1,white,1.14)
    cylinder(x,y-1.36,z,1.14,.76,white,r*.68)
    arc(x,y-1.67,z,1.23,0,tau,.059,light)
    obstacles.push({x,z,r:1.14,top:y-.24})
  }else if(y===upper && z>-20){
    cylinder(x,y-1.024,z,r*.43,.02,blue)
    arc(x,y-1.03,z,r*.44,0,tau,.053,light)
    arc(x,y-1.017,z,r*.63,0,tau,.036,light)
    add(new T.SphereGeometry(r*.38,28,12).scale(1,.27,1),aqua,x,y-1.04,z)
  }
}

const glazedDecks=new Set([decks[6],decks[7],outer.north,outer.island])
// Land the hanger on a crosspiece spanning the neighbouring dome ribs.
function roofAnchor(x,z){
  const y=roofHeight(x,z),r=Math.hypot(x,z)
  const a=Math.floor(Math.atan2(z,x)/ribStep)*ribStep
  arc(0,y,0,r,a,a+ribStep,.083,silver)
  add(new T.SphereGeometry(.144,10,6),white,x,y,z)
  return v(x,y,z)
}
function observatory(node){
  const {x,y,z,r,edges}=node
  const radius=r+.1
  const shell=new T.SphereGeometry(radius,52,24,0,tau,0,Math.acos(1.48/radius))
  add(shell,pane,x,y+1.52,z)
  const cap=Math.sqrt(radius*radius-1.48**2)
  for(const [a,b] of edges){
    // Join the cylinder to the exact latitude where the cap begins.
    wall(x,y+1.17,z,r,2.34,a,b,pane)
    add(new T.CylinderGeometry(cap,r,.66,Math.ceil((b-a)*(r+5)),1,true,pi/2-b,b-a),pane,x,y+2.67,z)
    arc(x,y+1.1,z,r,a,b,.052,silver)
    arc(x,y+.06,z,r,a,b,.065,white)
    for(const t of [a,b]){
      tube([v(x+r*cos(t),y,z+r*sin(t)),v(x+r*cos(t),y+2.35,z+r*sin(t)),
        v(x+cap*cos(t),y+3,z+cap*sin(t))],.092,white)
    }
  }
  arc(x,y+3,z,cap,0,tau,.13,white)
  arc(x,y+2.91,z,cap,0,tau,.044,light)
  arc(x,y+1.52+radius*.93,z,radius*.367,0,tau,.105,white)
  for(let i=0;i<10;i++){
    const a=i*tau/10
    const rib=[]
    for(let j=0;j<=12;j++){
      const t=Math.asin(1.48/radius)+(Math.asin(.93)-Math.asin(1.48/radius))*j/12
      rib.push(v(x+cos(t)*radius*cos(a),y+1.52+radius*sin(t),z+cos(t)*radius*sin(a)))
    }
    tube(rib,.037,white)
  }
  // The central room hangs from the underside of the gallery. Elsewhere,
  // anchor the cables above the rim, clear of the next walking level.
  for(const t of node===decks[6]?[.04,1.37,2.68]:node===outer.island?[1.58,3.16,4.7]:[.5,2.4,4.7]){
    const a=v(x+cos(t)*cap,y+3,z+sin(t)*cap)
    const b=a.clone()
    if(node===decks[6]){
      const direction=Math.atan2(a.z-halo.z,a.x-halo.x)
      const radius=T.MathUtils.clamp(Math.hypot(a.x-halo.x,a.z-halo.z),halo.inner+.65,halo.r-.65)
      b.set(halo.x+radius*cos(direction),halo.y-.78,halo.z+radius*sin(direction))
      cylinder(b.x,b.y-.07,b.z,.15,.15,white,.21,16)
    }else{
      b.copy(roofAnchor(b.x,b.z))
    }
    tube([a,b],.043,silver)
    add(new T.SphereGeometry(.116,10,6),silver,a.x,a.y,a.z,true)
  }
}

function hangingGarden(x,y,z,r,start,end,count,inward=false,drop=2.3,minDrop=.23,byGlass=false){
  const n=Math.max(count,Math.ceil(r*(end-start)/.63))
  for(let i=0;i<n;i++){
    const t=start+(end-start)*(i+.25+.5*rand())/n
    const radius=r+(inward?.042:-.054)
    plants.cascade(x+radius*cos(t),y-.025,z+radius*sin(t),t+(inward?pi:0),
      drop*(minDrop+rand()**2*(1-minDrop)),byGlass)
  }
}

// Keep the railing continuous. The trough hangs on the open side of the
// glass, with roots just inside its lip and the trailing stems beyond it.
function railingBed(x,y,z,r,start,end,count,inward,drop){
  const sign=inward?-1:1,lip=r+sign*.54
  const edge=new T.Shape()
  edge.absarc(0,0,Math.max(r,lip),-start,-end,true)
  edge.absarc(0,0,Math.min(r,lip),-end,-start,false)
  edge.closePath()
  const tray=new T.ExtrudeGeometry(edge,{depth:.23,bevelEnabled:false,curveSegments:26})
  add(tray.rotateX(-pi/2),white,x,y-.23,z)
  const soil=new T.RingGeometry(Math.min(r,lip)+.065,Math.max(r,lip)-.04,52,1,-end,end-start)
  add(soil.rotateX(-pi/2),grass,x,y+.006,z)
  arc(x,y,z,lip,start,end,.052,white)
  hangingGarden(x,y,z,lip,start,end,count,inward,drop,.23,true)
}

// Recesses between the exits leave the centre of each landing open.
function loggia(node,start,end,colour,drop=2.22){
  const {x,y,z,r}=node
  const inset=r-.49
  const ledge=new T.Shape()
  ledge.absarc(0,0,r,-start,-end,true)
  ledge.absarc(0,0,r-1.02,-end,-start,false)
  ledge.closePath()
  const geometry=new T.ExtrudeGeometry(ledge,{depth:.45,bevelEnabled:false,curveSegments:26})
  add(geometry.rotateX(-pi/2),white,x,y,z)
  arc(x,y+.45,z,inset,start,end,.11,colour)
  for(let i=0;i<=12;i++){
    const t=start+(end-start)*i/12
    obstacles.push({x:x+inset*cos(t),z:z+inset*sin(t),r:.5,base:y,top:y+.6})
  }
  arc(x,y+.29,z,r,start,end,.16,white)
  railingBed(x,y+.45,z,r,start,end,12,false,drop)
}

function crossings(){
  paths.forEach(promenade)
  decks.forEach(landing)
  const [west,east,reef,fork,cove,,globe,summit,alcove,lookout]=decks
  glazedDecks.forEach(observatory)
  loggia(west,2.55,3.54,lime)
  loggia(reef,.26,1.83,mint)
  loggia(fork,3.68,4.55,lime)
  loggia(cove,3.98,5.63,blue,.88)
  loggia(orchard,2.42,3.72,lime)
  loggia(summit,3.13,4.21,mint)
  loggia(alcove,2.82,4.65,lime)
  loggia(lookout,.98,2.62,mint)
  seat(-17.54,-21.32,2.24,fabrics.ocean,alcove.y)
  seat(-16,-20.53,2.84,fabrics.lime,alcove.y)
  planter(lookout.x+1.66,lookout.z-2.14,.55,0,lookout.y)
  for(const node of [alcove,lookout]){
    const {x,y,z}=node
    cylinder(x,(y-1)/2,z,.49,y-1,white,1.16)
    obstacles.push({x,z,r:.9,top:y-.5})
  }
  loggia(globe,.98,2.02,blue)
  arc(east.x,middle+.008,east.z,2.5,0,tau,.028,mint)
  // High canopy above the pocket balcony behind the northern bend.
  cylinder(cove.x,middle+3.45,cove.z,4.9,.45,white,4.42,60)
  arc(cove.x,middle+3.22,cove.z,4.58,0,tau,.055,light)
  for(const t of [4.1,5.56]){
    const x=cove.x+3.93*cos(t),z=cove.z+3.93*sin(t)
    cylinder(x,middle+1.62,z,.12,3.24,lime,.23)
  }
}

function screen(x,z,r,a,b,width,h,mat,recess=false,windows=[]){
  const inner=r-width/2,outer=r+width/2
  function section(r1,r2,y,depth,from=a,to=b){
    const shape=new T.Shape()
    shape.absarc(0,0,r2,-from,-to,true)
    shape.absarc(0,0,r1,-to,-from,false)
    shape.closePath()
    const geo=new T.ExtrudeGeometry(shape,{depth,bevelEnabled:false,curveSegments:48})
    add(geo.rotateX(-pi/2),mat,x,y,z)
  }
  if(windows.length){
    // Leave the inner skin intact. Each pair of curved strips meets the
    // round opening exactly in the plane of the corresponding glass rim.
    section(inner,inner+.095,0,h)
    section(inner+.095,outer,0,.2)
    section(inner+.095,outer,h-.16,.16)
    let start=a
    for(const port of windows){
      const half=Math.asin(port.r/outer)
      section(outer-.088,outer,.2,h-.36,start,port.angle-half)
      start=port.angle+half
      for(const sign of [-1,1]){
        const face=new T.PlaneGeometry(1,1,32,1)
        const p=face.attributes.position
        for(let i=0;i<33;i++){
          const angle=pi*i/32,u=-port.r*cos(angle)
          const depth=Math.sqrt(outer*outer-u*u)-outer
          const edge=port.y+sign*port.r*sin(angle)
          p.setXYZ(i,u,sign>0?h-.16:edge,depth)
          p.setXYZ(i+33,u,sign>0?edge:.2,depth)
        }
        face.computeVertexNormals()
        add(face.rotateY(port.yaw),mat,port.x,0,port.z)
      }
    }
    section(outer-.088,outer,.2,h-.36,start,b)
  }else if(recess){
    section(inner,inner+.066,0,h)
    section(inner+.066,outer+.115,0,.39)
    section(inner+.066,outer+.115,3.966,h-3.966)
  }else section(inner,outer,0,h)
  const steps=Math.ceil(r*(b-a)/.45)
  let p=v(x+r*cos(a),0,z+r*sin(a))
  for(let i=1;i<=steps;i++){
    const t=a+(b-a)*i/steps
    const q=v(x+r*cos(t),0,z+r*sin(t))
    barrier(p,q,width/2)
    p=q
  }
  for(const radius of [r-width/2,r+width/2]){
    arc(x,.21,z,radius,a,b,.16,white)
    arc(x,h-.16,z,radius,a,b,.12,light)
    arc(x,h,z,radius,a,b,.15,white)
  }
  for(const t of [a,b])cylinder(x+r*cos(t),h/2,z+r*sin(t),width*.56,h,white)
}

function reefRooms(){
  const tankGlass=glass(0x33cfee,.085,false,.043)
  tankGlass.side=T.FrontSide
  // The convex side faces the first pool. The concave side hides a second path.
  const a=1.28,b=2.38
  screen(0,0,12.58,a,b,1.05,4.35,white,true)
  wall(0,2.18,0,12.157,3.6,a,b,aquariumMaterial(false))
  wall(0,2.18,0,13.23,3.6,a,b,tankGlass)
  seabed(scene,false)
  for(const t of [a,b]){
    const end=(r,y)=>v(r*cos(t),y,r*sin(t))
    panels([[end(12.1,.37),end(13.24,.37),end(13.24,4),end(12.1,4)]],pane)
    cylinder(13.2*cos(t),2.18,13.2*sin(t),.082,3.63,white)
  }
  arc(0,.37,0,13.18,a,b,.095,mint)
  arc(0,4,0,13.14,a,b,.062,light)
  const bed=new T.Shape()
  bed.absarc(0,0,14,-a,-b,true)
  bed.absarc(0,0,13.06,-b,-a,false)
  bed.closePath()
  slab(bed,.33,.33,white)
  arc(0,.32,0,14,a,b,.073,white)
  arc(0,.15,0,14,a,b,.028,mint)
  for(let i=0;i<32;i++){
    const t=a+.02+(b-a-.04)*i/31
    const r=13.68
    // Keep roots in the bed and fan the blades away from the aquarium.
    const height=.34+.32*rand()+.17*cos(5*pi*i/31)
    shrub(r*cos(t),.32,r*sin(t),height,8,t)
    obstacles.push({x:r*cos(t),z:r*sin(t),r:.34,top:.9})
  }
  for(const t of [a+.075,b-.08]){
    cylinder(13.36*cos(t),2.1,13.36*sin(t),.12,3.8,white)
  }

  const {x,z}=tower
  // The water stops inside the collars and the inner edge of the spiral.
  cylinder(x,6.51,z,2.817,13.02,aquariumMaterial(true),2.817,72)
  wall(x,6.51,z,2.96,13.02,0,tau,tankGlass)
  seabed(scene,true)
  obstacles.push({x,z,r:3,top:13.12})
  for(const y of [.23,4.61,9.43,12.93]){
    arc(x,y,z,2.97,0,tau,.125,white)
    arc(x,y+.135,z,2.97,0,tau,.047,light)
  }
  cylinder(x,13.14,z,3.16,.22,white)
  // Keep the taller vines on the side where the spiral is already descending.
  hangingGarden(x,13.25,z,3.15,-.88,4.52,21)
  hangingGarden(x,13.25,z,3.15,4.52,tau-.88,5,false,.75)
  palm(x,13.23,z,4.35)
}

function quietGarden(){
  // A second pocket of water is only visible after rounding the northern wall.
  const {x,z}=spring
  screen(x,z,6.2,.26,2.14,.91,3.57,white)
  wall(x,2.14,z,6.71,2.68,.37,2.03,aqua)
  for(const t of [.4,.46,1.91,1.97]){
    cylinder(x+6.78*cos(t),1.89,z+6.78*sin(t),.074,3.4,lime)
  }
  for(const t of [3.35,5.06]){
    const px=x+7.7*cos(t),pz=z+6.2*sin(t)
    planter(px,pz,1.15)
  }
  seat(-11.8,-31.55,.47,fabrics.mint)
  seat(-9.85,-32,.04,fabrics.ocean)
  // Open oculus aligned with the pool below.
  const canopy=new T.Shape()
  canopy.absellipse(0,0,8.35,6.6,0,tau)
  const skylight=new T.Path()
  skylight.absellipse(0,0,4.7,3.57,0,tau,true)
  canopy.holes.push(skylight)
  const rim=new T.ExtrudeGeometry(canopy,{depth:.47,bevelEnabled:false,curveSegments:50})
  add(rim.rotateX(-pi/2),white,x,3.6,z)
  arc(x,3.74,z,4.72,0,tau,.079,light,3.59)
  arc(x,3.75,z,8.32,0,tau,.12,mint,6.58)
  // The cove landing overlaps the middle of the canopy. Plant its open ends.
  for(let i=0;i<18;i++){
    const t=i<7?.24+i*.055:1.76+(i-7)*.055
    plants.cascade(x+8.3*cos(t),4.05,z+6.55*sin(t),t,.58+rand()*1.08)
  }
  for(const t of [3.7,4.64]){
    const px=x+7*cos(t),pz=z+5.73*sin(t)
    cylinder(px,1.8,pz,.17,3.6,white,.24)
    obstacles.push({x:px,z:pz,r:.22})
  }
}

function conduits(){
  // Water travels through parallel glass tubes, then disappears into planted shafts.
  const routes=[
    [[-27,0,9],[-27,6.7,9],[-26,7.68,8],[-19.5,7.68,6.1],[-13,7.68,3.1],[-10,7.68,-1.8],[-8.8,6.72,-3.08],[-8.8,4.65,-3.08]],
    [[25,0,-12],[25,4,-12],[24,4.9,-12],[19,4.9,-13],[12.2,4.9,-17.35],[9,4.9,-21.5],[8,3.65,-22.6],[8,0,-22.6]],
    [[-21,0,-13],[-21,2.7,-13],[-19.6,3.47,-13],[-14.6,3.47,-15.1],[-10,3.47,-18],[-8.8,2.6,-18.45],[-8.8,0,-18.45]]
  ]
  for(const route of routes){
    for(const offset of [0,.8]){
      const feed=route===routes[0]
      const line=new T.CatmullRomCurve3(route.map(([x,y,z],i)=>{
        if(feed&&i>=5)return v(x+offset*1.35,y,z+offset*.32)
        return v(x+offset*.25,y,z+offset)
      }))
      const points=line.getSpacedPoints(52)
      tube(points,.31,pane,12)
      tube(points,.224,aqua,10)
      for(let i=2;i<51;i+=5){
        const ring=new T.TorusGeometry(.307,.045,5,16)
        ring.applyQuaternion(new T.Quaternion().setFromUnitVectors(v(0,0,1),line.getTangentAt(i/52)))
        const p=points[i]
        add(ring,white,p.x,p.y,p.z)
      }
      for(const p of [points[0],points.at(-1)]){
        const base=p.y<.01?0:middle
        if(!base)obstacles.push({x:p.x,z:p.z,r:.37})
        cylinder(p.x,base+.075,p.z,.393,.15,white,.362,20)
        arc(p.x,base+.145,p.z,.343,0,tau,.027,silver)
      }
      if(feed){
        const join=route[1]
        for(const y of [6.07,6.7])arc(join[0]+offset*.25,y,join[2]+offset,.35,0,tau,.075,white)
      }
    }
  }
}

// Tank geometry and bubble emitters share the same dimensions.
const tanks=[[23,-6,2.4,6.65,48,.23],[18,-18,1.8,8.2,46,.2],[-21,-17,2,4.92,39,.2]]
function gardens(){
  quietGarden()
  reefRooms()
  conduits()
  // Split-level skirts have unequal spans so the skyline changes on each bank.
  for(const [a,b,r,y,base] of [[2.66,3.75,25,6.7,0],[2.94,3.32,27,13.9,6.7],
    [-.62,.19,25,9.1,0],[-.41,.48,27,15.7,9.1]]){
    balcony(r,r+5.4,a,b,y)
    for(let i=0;i<=4;i++){
      const t=a+.065+(b-a-.13)*i/4
      const x=(r+2.55)*cos(t),z=(r+2.55)*sin(t)
      const tall=i%2===0 && !(i===0 && a===2.66) && !(i===2 && y===15.7)
      const gap=(r+2.55)*sin((b-a-.13)/8)
      planter(x,z,Math.min(1.25,gap-.1),tall?4.7:0,y)
      if(i%2===0){
        const start=base===9.1 && t>.19?0:base
        const length=y-.61-start
        cylinder(x,start+length/2,z,.46,length,white,.91)
        obstacles.push({x,z,r:.78,base:start,top:y-.5})
      }
    }
    if(y===6.7){
      // Leave the rising outside handrail of the cascade stair clear.
      railingBed(0,y+.06,0,r,a+.04,3.18,10,true,2.3)
      railingBed(0,y+.06,0,r,3.44,b-.04,7,true,2.3)
    }else railingBed(0,y+.06,0,r,a+.04,b-.04,20,true,2.3)
  }

  // Sheltered seating behind a curved garden wall on the west bank.
  screen(reefWall.x,reefWall.z,reefWall.r-.5,-.87,1.75,1,3.68,white,false,portholes)
  arc(-24,3.31,5,6.15,-.87,1.75,.034,mint)
  arc(-24,3.68,5,6.27,-.87,1.75,.049,silver)
  hangingGarden(-24,3.74,5,6.19,-.8,1.7,24,false,1.57,.48)
  seat(-25,7,2.3,fabrics.lime)
  seat(-23,8,2.97,fabrics.lagoon)
  for(const [x,z,r,h] of [[-19.7,-1.5,1.69,5.25],[-19.8,14,1.45,7],
    [-20,18,1.87,9],[-10.8,-11.6,1.2,0],[.5,-13.1,1.45,0],
    [16,-12,1.76,3.5],[10.75,5.3,1.3,2.4],[23.25,13,1.75,6.1],
    [13.95,-23,1.87,6.8],[5,-26,1.93,5],[21,20,1.44,4.2]]){
    planter(x,z,r,h)
  }
  // An offset cluster of columns makes a second approach to the ridge.
  for(const [x,z,r,h] of tanks){
    cylinder(x,h/2,z,r,h,aqua)
    obstacles.push({x,z,r,top:h})
    for(const y of [.23,h-.14]){
      arc(x,y,z,r,0,tau,.16,white)
      arc(x,y+.16,z,r,0,tau,.052,light)
    }
    cylinder(x,h+.07,z,r+.33,.23,white)
    hangingGarden(x,h+.19,z,r+.33,0,tau,17)
  }
}

function waterTower(){
  const {x,z}=tideTower
  const h=crown+3.6
  cylinder(x,h/2,z,2.52,h,aqua,2.52,56)
  wall(x,h/2,z,3,h,0,tau,pane)
  for(const y of [.06,middle,upper,terrace,crown,h]){
    arc(x,y,z,3,0,tau,.135,white)
    arc(x,y+.14,z,3,0,tau,.05,light)
  }
  cylinder(x,h+.44,z,3.2,.82,white,5.25)
  arc(x,h+.86,z,5.21,0,tau,.16,lime)
  cylinder(x,h+1,z,5.22,.25,white)
  hangingGarden(x,h+1.1,z,5.18,0,tau,22)
  palm(x,h+1.1,z,4.4)
}

function highGallery(){
  const {x,y,z,inner,r}=halo
  for(const radius of [inner+.48,r-.45]){
    arc(x,y-.82,z,radius,0,tau,.11,white)
    arc(x,y-.91,z,radius,0,tau,.047,light)
  }
  // Suspend from the dome so the sightline through the centre stays clear.
  for(const a of [-.73,.63,1.52,2.68,3.5,4.28]){
    const foot=v(x+r*cos(a),y-.4,z+r*sin(a))
    for(const direction of [-1,1]){
      const topX=foot.x*1.35+direction*2.6*sin(a)
      const topZ=foot.z*1.35-direction*2.6*cos(a)
      tube([foot,roofAnchor(topX,topZ)],.061,white)
    }
  }
  for(const [a,b] of [[.28,1.41],[2.66,3.63],[4,4.48]])loggia(halo,a,b,mint)
}

function splitPier(node){
  const {x,y,z,r}=node
  cylinder(x,(y-.96)/2,z,1.18,y-.96,white,.78)
  obstacles.push({x,z,r:1.2,top:y-.5})
  for(let i=0;i<4;i++){
    const dx=r*.72*cos(i*pi/2),dz=r*.72*sin(i*pi/2)
    tube([v(x,y*.49,z),v(x+dx*.22,y*.73,z+dz*.22),
      v(x+dx*.48,y-2.18,z+dz*.48),v(x+dx,y-.53,z+dz)],.4,white,10)
  }
  arc(x,y-1.03,z,r*.55,0,tau,.072,light)
}

function outerGardens(){
  const {northEast,north,northWest,cliff,southWest,south,southEast,island}=outer
  waterTower()
  highGallery()
  for(const node of [northEast,north,northWest,southWest,south,southEast,island])splitPier(node)
  loggia(northEast,-1.47,-.15,lime)
  loggia(northWest,1.28,2.18,blue)
  loggia(north,-2.14,-.68,mint)
  loggia(cliff,3.4,5.45,mint)
  loggia(southWest,1.7,3.16,lime)
  loggia(southEast,3.25,4.93,blue)
  loggia(south,.75,2.58,mint)
  // Tuck seats to the sides of the through routes, facing the view.
  seat(3.63,-43.68,-2.8,fabrics.mint,north.y)
  seat(5.73,-43.8,2.94,fabrics.ocean,north.y)
  seat(42.04,-6.47,1.94,fabrics.lagoon,crown)
  seat(-9.24,35.14,.49,fabrics.lime,south.y)
  // The western terrace spans the long channel without a support in the walkway.
  for(const z of [-14.45,-11.55]){
    const pts=[]
    for(let i=0;i<=24;i++){
      const t=pi*i/24
      pts.push(v(-35+8.8*cos(t),14.7*sin(t),z))
    }
    tube(pts,.56,white,12)
    tube(pts.map(p=>v(p.x,p.y-.5,p.z)),.09,mint)
    for(const p of [pts[0],pts.at(-1)])obstacles.push({x:p.x,z:p.z,r:.57,top:2.5})
  }
  // Stagger the outer planting to frame views between the four lagoons.
  for(const [x,z,r,h] of [
    [-34,-39,2,4.5],[-44.8,-18,1.25,4.5],[-52,4,1.7,10],[-46,26,2.4,8],
    [-31,35,2.9,10],[-18,30.4,2,6],[1,51.8,1.5,8],[18,49,1.85,9],
    [27,32,1.7,8],[33,27,2.45,9],[46,23.3,2.4,11],[52,-6,1.65,7],
    [46,-25,2.45,10],[28,-34,2,9],[13,-34,1.8,7],[-4,-52,1.6,8],
    [-22,-33,1.6,6],[-28,-24,1.35,6.6]
  ])planter(x,z,r,h)
}

export function buildWorld(camera,pops){
  dome()
  floor()
  lounge()
  crossings()
  gardens()
  outerGardens()
  plantTrees()
  finish()
  finish(fineBatches)
  const updateVines=plants.build(scene)
  const updateDetails=addDetails(scene,camera)
  glints(scene,highlights,time)
  contactShadows()
  const animateBubbles=bubbles(camera,pops),animateFish=addFish(scene)
  const drift=poolToys(scene,time)
  const showLevels=sublevel(scene,camera,time,mood)
  function animate(){
    showLevels()
    drift()
    animateFish()
    animateBubbles()
    updateDetails()
    updateVines(camera)
  }
  animate.tap=animateFish.tap
  animate.drift=drift
  return animate
}

function contactShadows(){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=128
  const ctx=canvas.getContext('2d')
  const fade=ctx.createRadialGradient(64,64,0,64,64,64)
  fade.addColorStop(0,'#08344aab')
  fade.addColorStop(.52,'#11324294')
  fade.addColorStop(.72,'#17506b3d')
  fade.addColorStop(1,'#23718700')
  ctx.fillStyle=fade
  ctx.fillRect(0,0,128,128)
  const mat=new T.MeshBasicMaterial({map:new T.CanvasTexture(canvas),transparent:true,depthWrite:false})
  const groundObjects=obstacles.filter(p=>!p.base||p.contact)
  const spots=new T.InstancedMesh(new T.PlaneGeometry(1,1).rotateX(-pi/2),mat,groundObjects.length)
  groundObjects.forEach(({x,z,r,base=0},i)=>{
    const d=r*(base?2.85:3.35)
    spots.setMatrixAt(i,new T.Matrix4().makeScale(d,1,d).setPosition(x,base+.013,z))
  })
  spots.renderOrder=-1
  spots.layers.set(1)
  scene.add(spots)
}

function bubbles(camera,pops){
  const drops=[]
  const clusters=[]
  function group(x,z,r,base,span,n,size,openAir=true){
    const start=drops.length
    for(let i=0;i<n;i++){
      const a=rand()*tau,d=rand()*r
      const drop={x:x+d*cos(a),z:z+d*sin(a),base,span,r:size*(.12+rand()**3),
        offset:rand(),speed:.038+rand()*.075}
      if(openAir&&pops)drop.sphere=new T.Sphere()
      if(clearOfFloats(drop.x,drop.z,drop.r+.21))drops.push(drop)
    }
    clusters.push({start,end:drops.length,bounds:new T.Sphere(v(x,base+span*.5,z),Math.hypot(r,span*.5)+size*1.12+.22)})
  }
  group(0,21,4.9,-.35,6.2,53,.38)
  // Fade under the overhanging crescent, keep the full height in open air.
  for(const b of drops)if(Math.hypot(b.x,b.z)>22.2)b.span=4.85
  // Fade below the channel floor, clear of the lower walkway's glass rail.
  const river=paths.find(path=>path.style==='river')
  const lagoon=paths.find(path=>path.name==='lagoon')
  for(let i=8;i<river.rows.length-6;i+=3){
    const p=river.rows[i].at(1.42)
    if(Math.hypot(p.x,p.z)>=9.7)continue
    const gap=Math.min(...lagoon.rows.map(row=>Math.hypot(row.x-p.x,row.z-p.z)))-lagoon.width/2
    if(gap>.78)group(p.x,p.z,Math.min(.7,gap-.68),-.18,4.14,13,.27)
  }
  group(-8,-26.5,2.78,-.3,6.7,36,.48)
  // Reserve width for the moving centre, the sphere and the trim at the rim.
  for(const [x,z,r,h,n,size] of tanks)group(x,z,r-.43-1.12*size,0,h-.19,n,size,false)
  group(-5.3,6.12,1.32,-.12,8.35,34,.68)
  group(7.7,3,1.4,-.12,8.65,28,.56)
  group(tideTower.x,tideTower.z,2.02,0,crown+3.5,105,.28,false)
  group(-40,-7,3.72,0,3.54,28,.67)
  group(0,43,5.7,0,15,31,.49)
  for(const a of [1.435,1.77,2.19]){
    group(12.64*cos(a),12.64*sin(a),.068,.49,3.43,14,.054,false)
  }
  for(const a of [0,2.7,4.3]){
    group(tower.x+1.23*cos(a),tower.z+1.23*sin(a),.19,.24,12.65,26,.082,false)
  }
  const mesh=new T.InstancedMesh(new T.SphereGeometry(1,10,7),soap,drops.length+(pops?.capacity??0))
  if(pops)soap.uniforms.focus=pops.focus
  // Keep the small translucent particles out of the half-resolution reflection.
  mesh.layers.set(1)
  mesh.frustumCulled=false
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  const m=new T.Matrix4()
  const frustum=new T.Frustum()
  scene.add(mesh)
  mesh.renderOrder=3
  return ()=>{
    camera.updateMatrixWorld()
    frustum.setFromProjectionMatrix(m.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    mesh.count=0
    if(pops)pops.targets.length=0
    for(const {start,end,bounds} of clusters){
      if(!frustum.intersectsSphere(bounds))continue
      for(let i=start;i<end;i++){
        const b=drops[i],phase=b.offset+time.value*b.speed,t=phase%1
        // Instance slots change as clusters enter the frustum. Hide the
        // original drop for the rest of this rise, never the slot itself.
        if(phase<b.hiddenUntil)continue
        const r=b.r*Math.min(1,t*12,(1-t)*9)
        m.makeScale(r,r,r).setPosition(b.x+.16*sin(11*t+i),b.base+b.span*t,b.z+.13*cos(13*t+i))
        if(b.sphere&&r>.01){
          b.sphere.center.setFromMatrixPosition(m)
          b.sphere.radius=r
          b.slot=mesh.count
          b.nextRise=Math.floor(phase)+1
          pops.targets.push(b)
        }
        mesh.setMatrixAt(mesh.count++,m)
      }
    }
    pops?.spray(mesh,m)
    mesh.instanceMatrix.needsUpdate=true
  }
}
