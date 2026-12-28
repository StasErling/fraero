import {frontPool} from './splashes.js'
import * as T from 'three'
import {mood,weatherSky} from './climate.js'

const {PI,sin,cos}=Math
const tau=2*PI
const pearl=0xfffdf3,lagoon=0x00abdb,blue=0x0078ad,ice=0x9eeaff

// Each inflatable is one indexed mesh, including its welds and valve.
// The fourth vertex colour channel controls the transparency of the vinyl.
function mould(){
  const positions=[],colors=[],indices=[]
  const tint=new T.Color()
  function sweep(count,rows,point,closed=false,dx=0,dz=0){
    const rings=[]
    for(let j=0;j<rows;j++){
      const row=[]
      rings.push(row)
      for(let i=0;i<count;i++){
        const [r,y,hex,alpha=1,shade=1,angle=i*tau/count]=point(i,j)
        row.push(positions.length/3)
        positions.push(dx+r*sin(angle),y,dz+r*cos(angle))
        tint.setHex(hex).multiplyScalar(shade)
        colors.push(tint.r,tint.g,tint.b,alpha)
        if(r===0)break // Share one vertex at a pole.
      }
    }
    for(let j=0;j<(closed?rows:rows-1);j++){
      const a=rings[j],b=rings[(j+1)%rows]
      for(let i=0;i<count;i++){
        const n=(i+1)%count
        if(a.length>1)indices.push(a[i],a[n],b[i]??b[0])
        if(b.length>1)indices.push(a[n]??a[0],b[n],b[i])
      }
    }
  }
  function valve(x,y,z){
    // Bonded flange, clear neck and a recessed, pearl-coloured stopper.
    const profile=[
      [.046,-.009,blue],[.046,.001,ice,.83],[.039,.004,ice,.7],
      [.026,.005,blue],[.022,.008,lagoon],[.021,.025,ice,.8],
      [.025,.027,pearl],[.024,.033,pearl],[.017,.035,pearl],[.015,.034,lagoon],[0,.034,lagoon]
    ]
    sweep(22,profile.length,(_,j)=>{
      const [r,h,c,a]=profile[j]
      return [r,y+h,c,a]
    },false,x,z)
  }
  function finish(){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
    g.setAttribute('color',new T.Float32BufferAttribute(colors,4))
    g.setIndex(indices)
    g.computeVertexNormals()
    return g
  }
  return {sweep,valve,finish}
}

export function swimRing(){
  const {sweep,valve,finish}=mould()
  // Four printed stripes with a narrow pinstripe following each one.
  const print=[0,.052,.11,.17,.205,.211,.242,.248,.278,.284,.33,.38,.43,.48,.53,.58,.63,.68,.73,.78,.83,.88,.93,.994]
  // Cross section from the outer welded lip to the inside of the tube.
  const section=[
    [.773,0],[.771,.005],[.753,.007],[.747,.014],[.745,.046],[.725,.093],
    [.694,.132],[.648,.165],[.594,.186],[.54,.192],[.486,.186],[.431,.165],
    [.386,.132],[.355,.093],[.335,.046],[.333,.014],[.326,.007],[.31,.005],[.307,0]
  ]
  const half=section.length-1
  sweep(4*print.length,half*2,(i,j)=>{
    const k=j>half?2*half-j:j
    const [r,h]=section[k]
    const u=print[i%print.length]
    const angle=(Math.floor(i/print.length)+u)*PI/2+(r-.54)*.35
    const white=u<=.205||(u>=.248&&u<=.278)
    const lip=k<=2||k>=half-2
    const crease=.003*cos(56*angle+sin(11*angle))*Math.exp(-h*22)
    const color=white?pearl:lip?ice:j>half?blue:lagoon
    return [r+crease,j>half?-h:h,color,white?.97:lip?.72:.58,
      (j>half?.68:1)*(k===3||k===half-3?.62:1),angle]
  },true)
  valve(.54*sin(.77),.192,.54*cos(.77))
  return finish()
}

export function beachBall(){
  const {sweep,valve,finish}=mould()
  const panels=[0xff800a,pearl,0xa9e016,pearl,0x04a8fa,pearl]
  const edge=[0,.009,.021,.055,.12,.205,.3,.4,.5,.6,.7,.795,.88,.945,.979,.991]
  const radius=.384,capAngle=.224
  const cap=radius*cos(capAngle)
  const patch=[[0,.006,pearl],[.064,.002,pearl],[.076,0,pearl],[.079,-.002,ice],
    [.083,.001,pearl],[radius*sin(capAngle),0,pearl]]
  const rows=26
  // Draw the panels slightly inward at the welds, then round the shoulders
  // into two small circular patches where the six panels meet.
  sweep(panels.length*edge.length,rows+2*patch.length-1,(i,row)=>{
    const panel=Math.floor(i/edge.length),u=edge[i%edge.length]
    const a=(panel+u)*tau/panels.length
    const j=row-patch.length+1
    if(j<=0||j>=rows){
      const [r,h,c]=patch[patch.length-1-(j<=0?-j:j-rows)]
      return [r,(j<=0?-1:1)*(cap+h),c,1,1,a]
    }
    const v=(j/rows-.5)*(PI-2*capAngle)
    const seam=Math.min(u,1-u)
    const pinch=.005*cos(PI*u)**8+.003*Math.max(0,1-seam/.025)
    const r=radius-pinch*sin(j*PI/rows)
    return [r*cos(v),r*sin(v),seam===0?0xc1ebf2:panels[panel],
      panel%2?.97:.90,seam===0?.58:seam<.02?.84:1,a]
  })
  valve(0,cap+.006,0)
  return finish()
}

function vinyl(){
  const material=new T.MeshStandardMaterial({vertexColors:true,transparent:true,roughness:.27})
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{mood,skySun:weatherSky.skySun})
    shader.fragmentShader='uniform vec4 mood; uniform vec3 skySun;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 eye=normalize(vViewPosition);
      vec3 r=inverseTransformDirection(reflect(-eye,normal),viewMatrix);
      float rim=pow(1.-clamp(dot(eye,normal),0.,1.),3.);
      float sunSpot=pow(max(0.,dot(r,skySun)),155.)*mood.x;
      float strip=1.-smoothstep(.012,.065,abs(r.y-.56));
      float sky=smoothstep(.04,.77,r.y);
      float shine=(.084*sky+.41*strip+.3*rim)*(1.-.36*mood.w-.21*mood.z);
      // Coloured light transmitted through the far wall of the inflated vinyl.
      float pigment=1.-smoothstep(.90,.97,diffuseColor.a);
      outgoingLight+=diffuseColor.rgb*(.065+.38*pigment)*(.32+.68*mood.x);
      outgoingLight+=diffuseColor.rgb*vec3(.11,.14,.18)*mood.y;
      outgoingLight+=vec3(.78,.93,1.)*shine+vec3(1.,.96,.81)*sunSpot*2.;
      outgoingLight+=vec3(.0,.046,.066)*max(0.,-r.y);
      diffuseColor.a=mix(diffuseColor.a,1.,min(1.,rim+shine+sunSpot));
      #include <opaque_fragment>
    `)
  }
  return material
}

// Leave the ring by the south deck and the ball within sight of the entrance.
const ring={x:-13.1,z:39.1,clearance:1.04}
const ball={x:-3.35,z:24.05,clearance:.64}

// Keep the rising bubbles away from the resting position of each float.
export function clearOfFloats(x,z,r){
  return Math.hypot(x-ring.x,z-ring.z)>ring.clearance+r &&
    Math.hypot(x-ball.x,z-ball.z)>ball.clearance+r
}

// Only shade the small patch of water under each float. This moves with
// the float independently of the static shadow map and is not mirrored.
function contact(clock,radius,width){
  const size=2*(radius+width+.33)
  const patch=new T.Mesh(new T.PlaneGeometry(size,size).rotateX(-PI/2),new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{clock,radius:{value:radius},width:{value:width},mood},
    vertexShader:`
      varying vec2 p;
      void main(){
        p=position.xz;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 p;
      uniform float radius,width,clock;
      uniform vec4 mood;
      void main(){
        float wave=sin(p.x*21.+clock*2.)*cos(p.y*14.-clock);
        float d=abs(length(p)-radius)-width+.008*wave;
        float shadow=1.-smoothstep(-.085,.27,d);
        float ripple=(1.-smoothstep(.0,.018,abs(d-.034)))*(.33+.32*wave);
        vec3 c=mix(vec3(.002,.09,.16),vec3(.69,1.,1.)*(1.-.52*mood.w),ripple);
        gl_FragColor=vec4(c,.78*shadow+.3*ripple);
        #include <colorspace_fragment>
      }`
  }))
  patch.layers.set(1)
  return patch
}

export function poolToys(scene,clock){
  const material=vinyl()
  const tube=new T.Mesh(swimRing(),material)
  const sphere=new T.Mesh(beachBall(),material)
  const underTube=contact(clock,.54,.16),underBall=contact(clock,0,.25)
  tube.name='Swim ring'
  sphere.name='Beach ball'
  tube.receiveShadow=sphere.receiveShadow=true
  tube.renderOrder=sphere.renderOrder=1
  scene.add(tube,sphere,underTube,underBall)
  const center=new T.Vector2(ball.x,ball.z),velocity=new T.Vector2()
  // Keep freeboard for the valve, passive drift and the ladder at the south lip.
  const rx=frontPool.rx*.79,rz=frontPool.rz*.79
  const normal=new T.Vector2(),spin=new T.Vector2()
  let previous=clock.value
  function update(){
    const t=clock.value
    const dt=Math.max(0,t-previous)
    previous=t
    const decay=Math.exp(-1.15*dt)
    const travel=(1-decay)/1.15
    center.addScaledVector(velocity,travel)
    spin.addScaledVector(velocity,travel*1.25)
    velocity.multiplyScalar(decay)
    const x=center.x-frontPool.x,z=center.y-frontPool.z
    const radial=Math.hypot(x/rx,z/rz)
    if(radial>1){
      center.set(frontPool.x+x/radial,frontPool.z+z/radial)
      normal.set(x/(rx*rx),z/(rz*rz)).normalize()
      velocity.addScaledVector(normal,-1.35*Math.max(0,normal.dot(velocity)))
    }
    tube.position.set(ring.x+.103*sin(.41*t),.013+.009*sin(1.86*t),ring.z+.085*cos(.49*t))
    tube.rotation.set(.024*cos(1.7*t),-.35+.14*sin(.31*t),.017*sin(1.28*t))
    sphere.position.set(center.x+.11*cos(.57*t),.194+.012*cos(2.1*t),center.y+.082*sin(.52*t))
    sphere.rotation.set(.90+spin.y+.056*sin(1.34*t),-1.12+.12*cos(.32*t),.03-spin.x+.07*sin(1.65*t),'YXZ')
    underTube.position.set(tube.position.x,-.116,tube.position.z)
    underBall.position.set(sphere.position.x,-.116,sphere.position.z)
  }
  update.bounds=new T.Sphere(sphere.position,.384)
  update.push=direction=>{
    const speed=2.15/Math.max(.18,Math.hypot(direction.x,direction.z))
    velocity.x+=direction.x*speed
    velocity.y+=direction.z*speed
    velocity.clampLength(0,2.65)
  }
  update()
  return update
}
