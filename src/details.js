import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mood } from './climate.js'
import { obstacles, middle, upper, terrace, halo } from './paths.js'
import { weatherPanel } from './weatherPanel.js'
import { aquariumMaterial } from './aquarium.js'
import { portholes, poolTerminal } from './site.js'
import { ripples } from './optics.js'

const {PI,sin,cos}=Math,tau=2*PI
const white=0xfafffb, aqua=0x16cdd1, ink=0x123c58, metal=0x9dbdc9, lime=0xb6ed37, led=0x95fff8
const V=(x,y,z)=>new T.Vector3(x,y,z)
const box=(w,h,d,r)=>new RoundedBoxGeometry(w,h,d,2,r)
const oval=(x,y,z,n=20)=>new T.SphereGeometry(1,n,n/2).scale(x,y,z)
const band=(r,t,n=36)=>new T.TorusGeometry(r,t,6,n)
const rim=(r,t,n)=>band(r,t,n).rotateX(PI/2)
const lathe=(rows,n=32)=>new T.LatheGeometry(rows.map(p=>new T.Vector2(...p)),n)
const pipe=(pts,r)=>new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p=>V(...p))),pts.length+2,r,4)

function finish(glass){
  const mat=new T.MeshPhongMaterial({vertexColors:true,transparent:glass,depthWrite:!glass,
    specular:glass?0xeeeeff:0x516573,shininess:glass?85:48,side:glass?T.DoubleSide:T.FrontSide})
  mat.forceSinglePass=true
  mat.onBeforeCompile=shader=>{
    shader.uniforms.mood=mood
    shader.uniforms.grainMap={value:ripples}
    shader.fragmentShader='uniform vec4 mood; uniform sampler2D grainMap;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 eye=normalize(vViewPosition);
      vec3 r=inverseTransformDirection(reflect(-eye,normal),viewMatrix);
      float rim=pow(1.-clamp(dot(eye,normal),0.,1.),3.);
      float light=.48+.52*mood.x;
      #ifdef OPAQUE
        // The unused opacity of solid parts stores lamp strength or a
        // negative marker for the garden surfaces.
        float finish=diffuseColor.a;
        outgoingLight+=diffuseColor.rgb*(.18*light+max(0.,finish)*1.65);
        outgoingLight+=vec3(.11,.18,.2)*light*rim;
        if(finish<-.5){
          vec3 pos=cameraPosition-inverseTransformDirection(normalize(vViewPosition),viewMatrix)*length(vViewPosition);
          float nearView=1.-smoothstep(2.,6.,length(vViewPosition));
          if(finish>-1.5){
            // Reuse two static noise channels, with mipmaps for distant shots.
            vec2 q=pos.xz+pos.y*vec2(-.73,.54);
            vec2 grain=texture2D(grainMap,q*5.36).gb-.5;
            vec2 tufts=texture2D(grainMap,q*.97+grain*.015).gb-.5;
            outgoingLight*=.98+nearView*dot(grain*.47+tufts*.23,vec2(1.));
          }else{
            float vein=-finish-2.;
            float rib=sin(pos.y*163.-vein*6.);
            outgoingLight*=1.+nearView*(.102*rib+.52*(1.-smoothstep(.0,.08,vein)));
          }
        }
      #else
        float stripe=1.-smoothstep(.006,.056,abs(r.y-.59));
        float glint=(.62*stripe+.83*rim+.12*smoothstep(-.4,.74,r.y))*light;
        glint+=.33*light*(1.-smoothstep(.0,.026,abs(r.y-.48)));
        if(!gl_FrontFacing)glint*=.56;
        outgoingLight+=vec3(.83,.96,1.)*glint;
        diffuseColor.a=min(.97,diffuseColor.a+glint);
      #endif
      #include <opaque_fragment>
    `)
  }
  return mat
}

// Bake the parts of each small area in world space. Keep the fine geometry
// separate so distant windows never pay for mesh grilles, leaves or pebbles.
function cluster(name,scene,materials,ranges){
  const parts={shell:[],glass:[],close:[],screen:[],tank:[]}
  function at(x,y,z,yaw=0){
    function add(g,color,dx=0,dy=0,dz=0,type='shell',light=0){
      const p=g.attributes.position
      if(type!=='screen'&&type!=='tank'){
        g.deleteAttribute('uv')
        const c=new T.Color(color)
        const tint=new T.BufferAttribute(new Float32Array(p.count*4),4)
        for(let i=0;i<p.count;i++)tint.setXYZW(i,c.r,c.g,c.b,light)
        g.setAttribute('color',tint)
      }
      if(!g.index)g.setIndex(Array.from({length:p.count},(_,i)=>i))
      g.translate(dx,dy,dz).rotateY(yaw).translate(x,y,z)
      parts[type].push(g)
      return g
    }
    return add
  }
  function build(distance=34,placements=null,glassDistance=18){
    // Close details share the same index buffer after the main silhouette.
    // Switch the draw range without allocating an extra draw or a new mesh.
    const bodyCount=parts.shell.reduce((n,g)=>n+g.index.count,0)
    parts.shell.push(...parts.close)
    parts.close.length=0
    for(const [type,group] of Object.entries(parts)){
      if(!group.length)continue
      const base=mergeGeometries(group)
      for(const [x,y,z,angle,display] of placements??[[0,0,0,0]]){
        const geo=placements?base.clone().rotateY(angle).translate(x,y,z):base
        const mesh=new T.Mesh(geo,type==='screen'&&display?display:materials[type])
        mesh.name=name+' / '+type
        mesh.receiveShadow=type==='shell'
        mesh.layers.set(1)
        geo.computeBoundingSphere()
        geo.computeBoundingBox()
        const {center,radius}=geo.boundingSphere
        const limit=type==='glass'?Math.min(glassDistance,distance):distance
        const near=type==='shell'?(8+radius)**2:0
        ranges.push({mesh,center,limit:(limit+radius)**2,near,bodyCount})
        scene.add(mesh)
      }
    }
  }
  return {at,build}
}

function terminal(add){
  add(lathe([[.36,0],[.4,.025],[.4,.057],[.35,.098],[.23,.13],[.15,.22],
    [.117,.43],[.128,.67],[.2,.89],[.28,1.04]],32).scale(1,1,.86),white)
  add(rim(.397,.013).scale(1,1,.86),metal,0,.026)
  add(rim(.36,.012).scale(1,1,.86),led,0,.092,0,'shell',.75)
  add(rim(.118,.012).scale(1,1,.86),aqua,0,.47)
  // Recessed weather panel and a tiny cluster of status lights below it.
  const tilt=-.14
  function panel(g,c,y,z,type,light){
    add(g.rotateX(tilt),c,0,1.37+y*cos(tilt)-z*sin(tilt),y*sin(tilt)+z*cos(tilt),type,light)
  }
  panel(box(1.13,1.018,.43,.196),white,0,0)
  panel(box(1.14,.984,.21,.103),aqua,0,-.045)
  panel(box(1.035,.836,.106,.052),metal,.042,.193)
  panel(box(1.014,.811,.106,.052),ink,.042,.203)
  const shape=new T.Shape()
  const w=.469,h=.352,r=.064
  for(let i=0;i<4;i++){
    shape.absarc((i===0||i===3?1:-1)*(w-r),i<2?h-r:r-h,r,i*PI/2,(i+1)*PI/2,false)
  }
  shape.closePath()
  const face=new T.ShapeGeometry(shape,6)
  const uv=face.attributes.uv
  for(let i=0;i<uv.count;i++)uv.setXY(i,.5+uv.getX(i)/(w*2),.5+uv.getY(i)/(h*2))
  panel(face,white,.042,.257,'screen')
  panel(box(.217,.034,.025,.012),ink,-.407,.202)
  for(let i=0;i<3;i++)panel(oval(.011,.009,.006,8).translate((i-1)*.052,0,0),[aqua,led,lime][i],-.406,.217,'close',.9)
  for(let i=-4;i<=4;i++)panel(oval(.008,.066,.007,8).translate(i*.035,0,0),ink,-.18,-.213,'close')
  panel(oval(.073,.073,.015,16),aqua,.09,-.214)
  panel(oval(.035,.035,.01,12),led,.09,-.229,'close',.8)
}

function chair(add,color,ceiling){
  const y=1.31,R=1.09,angle=Math.acos(.48/R),lip=R*sin(angle)
  const shell=new T.SphereGeometry(R,44,23,0,tau,angle,PI-angle).rotateX(PI/2)
  add(shell,0x71daf7,0,y,0,'glass',.19)
  add(band(lip,.041,56),white,0,y,.48)
  add(band(lip,.014,56),aqua,0,y,.519)
  add(band(lip+.023,.011,56),metal,0,y,.508,'close')
  add(lathe([[.035,.224],[.283,.266],[.47,.343],[.65,.45],[.754,.57],
    [.757,.61],[.728,.632],[.68,.632],[.625,.565],[.53,.511],[.05,.47]]),white,0,0,.014)
  add(rim(.75,.016,44),metal,0,.575,.014)
  add(oval(.709,.176,.676,28),color,0,.652,.037)
  add(rim(.706,.012,44).scale(1,1,.95),white,0,.678,.037,'close')
  add(oval(.698,.578,.236,26).rotateX(-.32),color,0,1.091,-.554)
  add(band(.694,.012,44).scale(1,.826,1).rotateX(-.32),white,0,1.091,-.554,'close')
  add(oval(.504,.192,.192,24).rotateX(-.13),white,0,.883,-.263)
  for(const u of [-.22,0,.22])add(oval(.031,.029,.016,10),ink,u,1.25,-.393-.024*Math.abs(u/.22),'close')
  for(const s of [-1,1]){
    add(oval(.066,.037,.038,12),metal,s*lip,y,.48,'close')
    add(oval(.018,.012,.009,8),led,s*lip,y,.52,'close',1)
  }
  // Keep the seat at the same height under both the balcony and the low skylight.
  add(lathe([[.04,2.31],[.128,2.34],[.138,2.39],[.073,2.45],[.034,2.49]],20),metal)
  const end=ceiling-.09
  add(new T.CylinderGeometry(.022,.022,end-2.48,10),ink,0,(end+2.48)/2)
  add(new T.CylinderGeometry(.19,.084,.11,24),white,0,ceiling-.05)
  add(rim(.135,.017),aqua,0,ceiling-.064)
  for(const h of [2.51,ceiling-.153])add(new T.CylinderGeometry(.041,.041,.105,12),metal,0,h)
}

function speaker(add,green){
  // Recess the housing and match its rim to each support.
  add(oval(.175,.175,.094,28),green?0xa2df37:white)
  add(oval(.143,.143,.042,28),green?0x6da829:0x9cbcc8,0,0,.065)
  add(band(.15,.009,36),green?0x8fc938:metal,0,0,.057)
  add(band(.138,.0034,48),0xb9d3be,0,0,.076,'close')
  add(band(.127,.002,40),0x37591e,0,0,.084,'close')
  // Counter-rotating rows of ports over the slightly convex diaphragm.
  for(let i=0;i<6;i++){
    const r=.052+.0132*i,count=22+6*i
    for(let j=0;j<count;j++){
      const a=tau*(j+.45*(i%2))/count+i*.12
      const z=.065+.042*Math.sqrt(1-(r/.143)**2)
      const port=new T.CircleGeometry(.00435,6)
      port.rotateY(.29*r/.143).rotateZ(a)
      add(port,green?0x1d471b:ink,r*cos(a),r*sin(a),z+.001,'close')
    }
  }
  // Ocean-blue enamel badge, with a five-bar sound wave behind the lens.
  add(band(.038,.004,26),metal,0,0,.107,'close')
  add(oval(.037,.037,.008,20),0x006a83,0,0,.107,'close')
  for(let i=-2;i<=2;i++){
    const h=[.009,.021,.036,.017,.007][i+2]
    add(oval(.0026,h/2,.0014,8),i===2?lime:0xbffffb,i*.009,0,.115,'close',.52)
  }
  add(oval(.035,.035,.01,18),0x85eefa,0,0,.108,'glass',.14)
}

// Fold each leaf along its midrib. Opposed triangles keep both faces lit
// without making every opaque surface in the scene double-sided.
function blade(add,base,tip,width,bow,color,detail=false){
  const pos=[],idx=[],n=detail?3:7
  for(let i=0;i<=n;i++){
    const t=i/n,s=Math.sin(PI*t),a=base.clone().lerp(tip,t).addScaledVector(bow,s)
    for(const k of [-1,0,1]){
      const p=a.clone().addScaledVector(width,k*(.045+s**.74))
      p.y-=(Math.abs(k)*.23)*width.length()*s
      pos.push(p.x,p.y,p.z)
    }
    if(!i)continue
    for(const j of [3*i-3,3*i-2])idx.push(j,j+3,j+1,j+1,j+3,j+4)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  const back=geo.clone()
  back.index.array.reverse()
  back.computeVertexNormals()
  const g=add(mergeGeometries([geo,back]),color,0,0,0,detail?'close':'shell')
  const c=g.attributes.color
  for(let i=0;i<c.count;i++){
    const t=Math.floor(i/3)%(n+1)/n
    const f=(.34+.85*t)*(i%3===1?1.32:1)
    c.setXYZW(i,c.getX(i)*f,c.getY(i)*f,c.getZ(i)*f,detail?0:i%3===1?-2:-3)
  }
}

function fern(add,x,y,z,size,phase){
  for(let i=0;i<7;i++){
    const a=phase+i*2.4,r=size*(.55+.05*i),h=size*(1-.09*i)
    const along=V(cos(a),0,sin(a)),side=V(-sin(a),0,cos(a))
    const pt=t=>V(x,y+t*h+size*.28*sin(t*PI),z).addScaledVector(along,t*t*r)
    const points=[0,.25,.5,.75,1].map(t=>pt(t).toArray())
    add(pipe(points,.009*size),0x6dad21,0,0,0,'close')
    for(let j=1;j<=7;j++){
      const t=.13+.105*j,w=(.055+.121*sin(PI*t))*size
      for(const sign of [-1,1]){
        const end=pt(t+.066).addScaledVector(side,w*sign)
        end.y+=size*.03
        const axis=pt(t+.08).sub(pt(t)).normalize().multiplyScalar(size*.039)
        blade(add,pt(t),end,axis,V(0,size*.037,0),i%2?0x4ab628:0x9bd926,true)
      }
    }
  }
}

function garden(add,globe){
  const r=globe?.523:.96,y=globe?.917:.29
  if(globe){
    add(lathe([[.373,0],[.399,.047],[.38,.094],[.261,.15],[.153,.29],[.135,.49],
      [.19,.61],[.375,.73],[.52,.845],[.539,.909],[.51,.94]]),white)
    add(rim(.386,.015),aqua,0,.066)
    add(rim(.536,.017),metal,0,.896)
    add(new T.SphereGeometry(.64,32,19,0,tau,0,Math.acos(-.37/.64)),0x90f4ff,0,y+.37,0,'glass',.089)
  }else{
    add(lathe([[.74,0],[.84,.041],[.959,.197],[.98,.25],[.965,.298],[.924,.307]]),white)
    add(rim(.938,.017),aqua,0,.162)
  }
  add(rim(r,.012),led,0,y+.009,0,'shell',.75)
  add(oval(r,.088,r,24),0x497e20,0,y,0)
  for(let i=0;i<10;i++){
    const a=i*2.4,d=r*(.19+.44*(i%4)/3)
    const g=oval(r*.34,r*(.11+.027*(i%3)),r*.33,12)
    const p=g.attributes.position
    for(let k=0;k<p.count;k++)p.setY(k,p.getY(k)+r*.012*sin(75*p.getX(k)+13*p.getZ(k)))
    g.computeVertexNormals()
    add(g,[0x73bc11,0x94d21a,0x4da917][i%3],d*cos(a),y+.047,d*sin(a),'shell',-1)
  }
  for(let i=0;i<28;i++){
    const a=i*tau/28+.038*sin(i*5.7),d=r*(.78+.062*sin(i*7)),s=r*(.079+.026*cos(i*11))
    const g=oval(s*1.12,s*.71,s*.89,10).rotateY(5*i)
    add(g,i%4?0xfffce9:0xc2e0dc,d*cos(a),y+.048,d*sin(a),'close')
  }
  const root=V(-.065,y+.101,-.025)
  for(let i=0;i<11;i++){
    const a=i*2.4,d=(globe?.425:.62)*(.23+.071*i)
    const tip=V(root.x+d*cos(a),y+(globe?.81:1.04)-i*(globe?.053:.063),root.z+d*sin(a))
    const w=globe?.086:.118
    blade(add,root,tip,V(-w*sin(a),0,w*cos(a)),V(-.06*cos(a),.13,-.06*sin(a)),
      [0x57c520,0x21914b,0x82ce10,0x11854a][i%4])
  }
  if(globe)fern(add,.144,y+.085,.089,.29,.88)
  else{
    fern(add,.36,y+.105,.15,.57,.6)
    fern(add,-.29,y+.12,.36,.48,1.3)
    fern(add,-.38,y+.12,-.33,.525,.83)
  }
}

function roundReef(add,r){
  // The actual water cavity runs from the caustic back plate to the bowed lens.
  add(new T.CircleGeometry(r,56),white,0,0,-.766,'tank')
  add(lathe([[r,-.14],[r+.076,-.131],[r+.128,-.046],[r+.123,.012],
    [r+.063,.067],[r+.014,.067],[r-.049,.039],[r-.055,-.033],[r-.037,-.079],
    [r-.041,-.099]],56).rotateX(PI/2),white)
  add(lathe([[r-.043,-.063],[r-.032,-.768]],56).rotateX(PI/2),white,0,0,0,'tank')
  add(band(r+.093,.018,56),metal,0,0,.048,'close')
  add(band(r-.013,.013,56),led,0,0,.057,'shell',1)
  add(band(r-.045,.016,56),aqua,0,0,.019,'close')
  const lens=new T.SphereGeometry(r-.036,48,9,0,tau,0,PI/2).scale(1,.119,1).rotateX(PI/2)
  add(lens,0x6ef4ff,0,0,.016,'glass',.076)
  for(let i=0;i<8;i++){
    const a=PI/8+i*PI/4,d=r+.053
    add(oval(.026,.026,.008,10),metal,d*cos(a),d*sin(a),.068,'close')
    add(oval(.014,.004,.004,8).rotateZ(a),ink,d*cos(a),d*sin(a),.075,'close')
  }
  for(let i=0;i<28;i++){
    const a=-2.37+i*.059,s=.081+.021*cos(i*8.19),d=r-.039-s*.55
    add(oval(s*1.16,s,s*1.86,10),[0xbdd9be,0x489ea7,0x3e879e][i%3],
      d*cos(a),d*sin(a),-.23-.25*(i%2),'close')
  }
  for(const s of [-1,1])for(let i=0;i<11;i++){
    const u=s*(.43+.021*i)*r
    const base=V(u,-Math.sqrt((r-.022)**2-u*u),-.533+.046*(i%5))
    const tip=base.clone().add(V(.134*sin(8*i),.15+.52*(i/10),.093))
    blade(add,base,tip,V(.046,0,0),V(.052*cos(i*9),.012,.07),i%2?0x4ab926:0x11ac97)
  }
}

export function addDetails(scene,camera){
  const shell=finish(false),glass=finish(true),{screen,poolScreen}=weatherPanel()
  const ranges=[],materials={shell,glass,screen}
  const area=name=>cluster(name,scene,materials,ranges)
  const tank=aquariumMaterial(false)
  tank.uniforms.base.value=.58
  tank.uniforms.height.value=2.04
  const reef=cluster('Round reef',scene,{...materials,tank},ranges)
  for(const {x,y,z,yaw,r} of portholes)roundReef(reef.at(x,y,z,yaw),r)
  // The liner must remain in the wall even in long views across the atrium.
  reef.build(Infinity)
  // Generate the hundreds of individual leaflets once per planting style.
  function repeat(name,make,poses,r,h){
    const group=area(name)
    make(group.at(0,0,0))
    for(const [x,y,z] of poses)obstacles.push({x,z,r,base:y,top:y+h,contact:true})
    group.build(34,poses)
  }
  const {x,z,yaw}=poolTerminal
  repeat('Weather',terminal,[
    [x,0,z,yaw,poolScreen],[-3,middle,-20.3,0],[-45.9,upper,5,PI/2],
    [26.42,terrace,32.37,-2.35],[halo.x+7.82,halo.y,halo.z-7.45,-.81]
  ],.56,1.89)
  for(const [x,z,yaw,color,ceiling] of [
    [-14.8,-25.04,1.86,lime,3.6],[-27.3,-5.85,-1.83,aqua,6.7-.63]
  ]){
    const lounge=area('Bubble lounge')
    chair(lounge.at(x,0,z,yaw),color,ceiling)
    lounge.build()
    obstacles.push({x,z,r:1.11,top:2.56})
  }
  // The colonnade, the west garden and the east junction all use tapered piers.
  const south=1.16+3/6,west=(2.66+3.75)/2
  for(const [x,z,y,yaw,offset,green] of [
    [32*cos(south),32*sin(south),2.82,-south-PI/2,.36,true],
    [27.55*cos(west),27.55*sin(west),2.35,PI,.58,false],
    [14,-2,2.35,1.1,.96,false]
  ]){
    const sound=area('Speaker')
    speaker(sound.at(x+offset*sin(yaw),y,z+offset*cos(yaw),yaw),green)
    sound.build(20,null,5)
  }
  repeat('Terrarium',add=>garden(add,true),[
    [-23.8,0,5.8,2.4],[-37.9,middle,24.5,.38],
    [-1.12,upper,-30.59,1.7],[12,upper,-14.17,2.7],
    [-31.55,terrace,-12.58,-1.18],[8.36,terrace,-41.83,-.75]
  ],.64,1.94)
  repeat('Moss garden',add=>garden(add,false),[
    [-16.1,0,4.6,1.27],[25.9,0,-1.78,2.56],
    [-24.35,upper,-41.1,0],[27,terrace,-21.5,1.3],[-7.05,terrace,35.49,-1.7]
  ],.98,1.26)
  const frustum=new T.Frustum(),matrix=new T.Matrix4()
  return ()=>{
    frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    for(const {mesh,center,limit,near,bodyCount} of ranges){
      const d=camera.position.distanceToSquared(center)
      mesh.visible=d<limit&&frustum.intersectsBox(mesh.geometry.boundingBox)
      if(mesh.visible&&near)mesh.geometry.setDrawRange(0,d<near?mesh.geometry.index.count:bodyCount)
    }
  }
}
