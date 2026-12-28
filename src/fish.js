import {guidePoint,tapSchool,scatter} from './guide.js'
import * as T from 'three'
import { tower } from './paths.js'
import { time } from './light.js'
import { portholes } from './site.js'

const {PI,cos,sin}=Math
const tau=2*PI
// The snout points along local X. Each elliptical section gives the fish a
// full flank, a narrow caudal peduncle and a rounded cross section head-on.
function anatomy(){
  const p=[],part=[],idx=[]
  function vertex(x,y,z,id){
    p.push(x,y,z)
    part.push(id)
    return part.length-1
  }
  const rings=[
    [-.345,.028,.017,0],[-.278,.041,.025,0],[-.181,.097,.052,.006],
    [-.071,.146,.086,.013],[.057,.172,.1,.018],[.157,.159,.095,.014],
    [.239,.13,.076,.009],[.318,.081,.05,.003],[.374,.033,.026,-.008],[.395,.005,.005,-.014]
  ]
  const sides=10
  for(const [j,[x,h,w,y]] of rings.entries()){
    for(let i=0;i<sides;i++){
      const a=i*tau/sides
      const k=vertex(x,y+cos(a)*h,w*sin(a),0)
      if(!j)continue
      const n=j*sides+(i+1)%sides
      idx.push(k-sides,n-sides,k,n-sides,n,k)
    }
  }
  const last=sides*(rings.length-1)
  for(let i=1;i<sides-1;i++)idx.push(0,i+1,i,last,last+i,last+i+1)
  // Separate swept fins and a forked tail with curved lobes.
  function fin(id,points){
    const base=part.length
    for(const q of points)vertex(...q,id)
    for(let i=2;i<points.length;i++)idx.push(base,base+i-1,base+i)
  }
  fin(1,[[-.31,0,0],[-.334,.031,0],[-.45,.126,.012],[-.594,.178,.018],
    [-.53,.083,.01],[-.484,0,0],[-.53,-.075,.01],[-.589,-.155,.018],
    [-.45,-.11,.012],[-.334,-.027,0]])
  fin(2,[[.064,.153,0],[-.023,.253,.006],[-.121,.227,.009],
    [-.181,.182,.014],[-.264,.098,.006],[-.193,.104,0],[-.079,.096,0]])
  fin(2,[[.042,-.13,0],[-.078,-.19,0],[-.209,-.171,.01],[-.259,-.114,.01],[-.13,-.057,0]])
  for(const sign of [-1,1]){
    fin(3,[[.138,-.008,sign*.08],[.079,.006,sign*.12],[-.105,-.051,sign*.185],
      [-.071,-.1,sign*.173],[.038,-.092,sign*.119],[.106,-.044,sign*.079]])
    // Slightly convex iris, pupil and catchlight, visible from both sides.
    const eye=vertex(.259,.038,.089*sign,4)
    for(let i=0;i<12;i++){
      const a=i*tau/12
      const k=vertex(.257+.038*cos(a),.038+.038*sin(a),sign*(.065-.012*cos(a)-.006*sin(a)),4)
      idx.push(eye,k,eye+1+(i+1)%12)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setAttribute('part',new T.Float32BufferAttribute(part,1))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

// Walk a closed racetrack in unrolled tank coordinates. Equal arc length on
// the bends keeps the shoal moving nose-first, with no reset at either end.
const half=5.36,bend=.19,lap=4*half+tau*bend
export function swimPoint(f,t,out){
  if(f.style===3)return guidePoint(f,t,out)
  if(f.port){
    const {x,y,z,yaw,r}=f.port
    const a=t*f.speed+f.start
    const u=f.span*r*cos(a),depth=-.358+.146*sin(a)
    return out.set(x+u*cos(yaw)+depth*sin(yaw),y+f.y+.056*sin(t*.72+f.phase),
      z-u*sin(yaw)+depth*cos(yaw))
  }
  const w=t*f.speed+f.start
  let a,r
  if(!f.round){
    const s=w%lap
    const turn=PI*bend
    let x,offset
    if(s<2*half){
      x=s-half
      offset=-bend
    }else if(s<2*half+turn){
      const theta=(s-2*half)/bend
      x=half+bend*sin(theta)
      offset=-bend*cos(theta)
    }else if(s<4*half+turn){
      x=3*half+turn-s
      offset=bend
    }else{
      const theta=(s-4*half-turn)/bend
      x=-half-bend*sin(theta)
      offset=bend*cos(theta)
    }
    a=1.83+x/12.69
    // Narrow the lanes before each turn so even an extended tail clears glass.
    const open=1-T.MathUtils.smoothstep(Math.abs(x),half-1.6,half)
    r=12.69+offset*(1+.4*open)+.042*open*sin(w*1.3+f.phase)
  }else{
    a=w
    r=f.radius+.27*sin(a*2+f.phase)+.095*cos(t*.64+f.phase)
  }
  // A shared current bends the lines of fish into loose, rising shoals.
  const current=f.round?.35*sin(a*2.0+t*.27):.289*sin(w*tau*2/lap+t*.19)+.125*sin(w*tau/lap-t*.23)
  const drift=.115*sin(t*.71+f.phase)+.06*cos(t*1.06+f.start)
  const y=f.y+current+drift
  out.set((f.round?tower.x:0)+r*cos(a),y,(f.round?tower.z:0)+r*sin(a))
  return f.escape?scatter(f,t,out):out
}

export function shoals(){
  const fish=[]
  function school(round,count,y,speed,size,radius,style){
    for(let i=0;i<count;i++){
      const phase=tau*((i*.618034+.631*y)%1)
      const step=i+.41*sin(4*PI*i/count)+.081*cos(phase)
      const start=(round?tau:lap)*((step/count+y*.56)%1)
      fish.push({round,y,speed,radius,phase,start,length:size*(.71+.29*cos(phase)**2),
        style:i%4===0?(style+1)%3:i%5===2?(style+2)%3:style})
    }
  }
  school(false,12,1.53,.49,.77,0,0)
  school(false,16,2.25,.65,.55,0,1)
  school(false,13,3.02,.54,.76,0,2)
  for(let i=0;i<7;i++)school(true,9+i%3,1.48+i*1.73,(i%2?-.25:.218)+.009*i,
    i%2?.63:.81,i%3===0?1.64:2.075,(i+1)%3)
  fish.push({round:false,style:3,phase:2.6,length:.64})
  return fish
}

// Part markers keep the head rigid while the wave travels to the tail.
const vertexShader=`
  uniform float clock;
  attribute float part;
  attribute vec3 traits;
  varying vec3 local,P,N;
  varying float kind,id,water;
  void main(){
    local=position;
    id=part;
    kind=traits.x;
    water=traits.z;
    vec3 p=position;
    float phase=clock*(6.4+1.6*cos(traits.y))+traits.y;
    float aft=max(0.,.135-p.x);
    float wave=phase+5.4*p.x;
    float stroke=.227*aft*aft;
    p.z+=stroke*sin(wave);
    vec3 n=normal;
    n.x+=n.z*(.454*aft*sin(wave)-stroke*5.4*cos(wave));
    if(part==3.){
      p.y+=max(0.,.123-p.x)*.156*sin(phase*1.23);
    }
    vec4 world=instanceMatrix*vec4(p,1.);
    P=world.xyz;
    N=normalize(mat3(instanceMatrix)*n);
    gl_Position=projectionMatrix*viewMatrix*world;
  }`
const fragmentShader=`
  uniform float clock;
  varying vec3 local,P,N;
  varying float kind,id,water;
  void main(){
    vec3 eye=normalize(cameraPosition-P);
    vec3 n=normalize(N);
    if(dot(eye,n)<0.)n=-n;
    float x=local.x,y=local.y;
    vec3 ink=vec3(.004,.045,.105);
    vec3 pearl=vec3(.84,.99,.96);
    vec3 gold=vec3(1.,.57,.026);
    vec3 blue=vec3(.017,.47,.94);
    vec3 aqua=vec3(.022,.82,.59);
    float v=smoothstep(-.142,.149,y);
    vec3 c=mix(pearl,blue,v);
    float stripe=smoothstep(.43,.64,cos(34.*x+3.1*y+2.7*x*x));
    if(kind<.5){
      c=mix(c,ink,smoothstep(.07,.17,y)*.86);
      c=mix(c,gold,1.-smoothstep(.009,.021,abs(y-.035*sin(8.*x))));
    }else if(kind<1.5){
      c=mix(vec3(1.,.94,.54),gold,smoothstep(-.13,.067,y));
      c=mix(c,vec3(.92,.165,.015),v*stripe*.85);
    }else{
      c=mix(pearl,aqua,v);
      c=mix(c,ink,.88*stripe*smoothstep(-.136,-.029,y)*(1.-smoothstep(.18,.23,x)));
    }
    float gill=abs(x-.155-2.4*y*y);
    c*=1.-.4*(1.-smoothstep(.002,.011,gill))*(1.-smoothstep(.063,.114,abs(y)));
    if(id>.5){
      c=kind<.5?gold:kind<1.5?vec3(1.,.34,.014):vec3(.018,.58,.64);
      c=mix(c,pearl,.18+.18*cos(atan(y,x+.31)*32.));
      if(id>1.5)c*=.72;
    }
    if(kind>2.5){
      float sheen=dot(n,eye)*4.7+7.*y+2.*x+.32*sin(clock*1.8+P.x);
      vec3 opal=.80+.46*cos(sheen+vec3(.1,2.2,4.2));
      c=mix(opal,pearl,.28);
      if(id>.5)c*=.68+.29*cos(atan(y,x+.31)*31.);
      c+=vec3(.41,.32,.15)*(1.-smoothstep(.003,.016,abs(y-.029*sin(9.*x))));
    }
    if(id>3.5){
      vec2 q=(local.xy-vec2(.258,.038))/.038;
      c=mix(gold,ink,smoothstep(.78,.97,length(q)));
      c=mix(vec3(.001,.008,.023),c,smoothstep(.51,.68,length(q)));
      c+=1.36*(1.-smoothstep(.085,.225,length(q-vec2(.21,.26))));
    }
    if(id<.5&&x<.138){
      vec2 scales=local.xy*vec2(23.,31.);
      scales.y+=floor(scales.x)*.5;
      float ridge=length(fract(scales)-.5);
      c*=1.+.117*smoothstep(.22,.48,ridge)*(1.-smoothstep(.06,.17,abs(y)));
    }
    float flash=pow(max(0.,dot(n,normalize(eye+vec3(-.32,.82,.31)))),24.);
    float ripple=sin(P.x*5.+P.z*4.2+clock+sin(P.y*10.-clock));
    c*=.80+.45*n.y+.13*ripple;
    c+=vec3(.53,.71,.83)*(id>3.5?.22:1.)*flash;
    c+=vec3(.098,.23,.26)*pow(1.-clamp(dot(n,eye),0.,1.),3.);
    // Length of the eye ray in water, from this fragment to the front glass.
    float path=.39;
    if(water<1.5){
      vec2 d=P.xz-mix(vec2(0.),vec2(${tower.x.toFixed(2)},${tower.z.toFixed(2)}),water);
      float r=mix(13.23,2.96,water);
      float b=dot(d,eye.xz),a=max(.00001,dot(eye.xz,eye.xz));
      path=(sqrt(max(0.,b*b+a*(r*r-dot(d,d))))-b)/a*mix(1.8,1.,water);
    }
    c=mix(vec3(.009,.225,.43),c,exp(-vec3(.52,.265,.165)*path));
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
  }`

export function addFish(scene){
  const all=shoals()
  const material=new T.ShaderMaterial({uniforms:{clock:time},side:T.DoubleSide,vertexShader,fragmentShader})
  const base=anatomy()
  function group(fish,region,bounds){
    const g=base.clone()
    g.setAttribute('traits',new T.InstancedBufferAttribute(new Float32Array(
      fish.flatMap(f=>[f.style,f.phase,region])),3))
    const mesh=new T.InstancedMesh(g,material,fish.length)
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.boundingSphere=bounds
    if(region===2)mesh.layers.set(1)
    scene.add(mesh)
    return {mesh,fish}
  }
  const little=portholes.flatMap((port,id)=>Array.from({length:6},(_,i)=>({
    port,phase:i*2.7+id,start:i*2.2+id,speed:(i%2?-.62:.49)+i*.033,
    y:(i-2.5)*.177,span:.53-.036*Math.abs(i-2),length:i===2?.37:.217,style:(i+id)%3
  })))
  const bounds=new T.Sphere().setFromPoints(portholes.map(p=>new T.Vector3(p.x,p.y,p.z)))
  bounds.radius+=1.5
  const groups=[
    group(all.filter(f=>!f.round),0,new T.Sphere(new T.Vector3(-3.2,2.2,11.5),6.3)),
    group(all.filter(f=>f.round),1,new T.Sphere(new T.Vector3(tower.x,6.6,tower.z),7.1)),
    group(little,2,bounds)
  ]
  const pos=new T.Vector3(),forward=new T.Vector3(),right=new T.Vector3(),up=new T.Vector3()
  const vertical=new T.Vector3(0,1,0),m=new T.Matrix4(),scale=new T.Vector3()
  function animate(){
    const t=time.value
    for(const {mesh,fish} of groups){
      for(const [i,f] of fish.entries()){
        if(f.escape&&t-f.escape.start>=3)f.escape=null
        swimPoint(f,t,pos)
        swimPoint(f,t+.025,forward).sub(pos).normalize()
        right.crossVectors(forward,vertical).normalize()
        up.crossVectors(right,forward)
        const s=f.length
        // The middle of the nose-to-tail span is behind the model origin.
        pos.addScaledVector(forward,.1*s)
        m.makeBasis(forward,up,right).scale(scale.set(s,s*(f.style===2?1.18:.91),s)).setPosition(pos)
        mesh.setMatrixAt(i,m)
      }
      mesh.instanceMatrix.needsUpdate=true
    }
  }
  animate.tap=point=>tapSchool(groups[0].fish,point,time.value,swimPoint)
  return animate
}
