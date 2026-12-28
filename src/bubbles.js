import {Raycaster,Vector3} from 'three'

// Original UI sound: a tiny film snap, a quickly rising water resonance and
// glassy overtones. Bake once, including the short stereo reflections.
function makePop(context){
  const rate=32000,tau=2*Math.PI
  const buffer=context.createBuffer(2,rate*.64,rate)
  const left=buffer.getChannelData(0),right=buffer.getChannelData(1)
  for(let i=0;i<left.length;i++){
    const t=i/rate
    const snap=(Math.random()-.5)*.11*Math.exp(-t*270)
    const phase=tau*(935*t-10.6*(1-Math.exp(-60*t)))
    const drop=Math.sin(phase)*.4*Math.exp(-t*57)
    const glass=.136*Math.sin(tau*659*t)+.09*Math.sin(tau*993*t)
      +.046*Math.sin(tau*1658*t)*Math.exp(-t*6)+.049*Math.sin(tau*1317*t)*Math.sin(t*23)
    const dry=(snap+drop)*Math.min(1,t*900)+glass*(1-Math.exp(-t*29))*Math.exp(-t*6.7)*(1-(t/.64)**4)
    left[i]=dry+.19*(right[i-1193]||0)+.14*(left[i-2153]||0)+.1*(right[i-3111]||0)
    right[i]=dry+.19*(left[i-1481]||0)+.14*(right[i-1997]||0)+.1*(left[i-3157]||0)
  }
  return buffer
}

let context,sound
function unlock(){
  // Browsers require activation in the input handler, before the depth read.
  if(!window.AudioContext)return
  try{
    context??=new AudioContext({latencyHint:'interactive'})
    if(context.state==='suspended')context.resume().catch(()=>{})
    sound??=makePop(context)
  }catch{ /* The visual pop still works with audio disabled. */ }
}
function play(radius){
  if(!sound||context.state==='closed')return
  const source=context.createBufferSource()
  source.buffer=sound
  source.playbackRate.value=.78+.58*Math.exp(-radius*5)+Math.random()*.045
  source.connect(context.destination)
  source.start()
}

const sprays=8,beads=12
export function bubblePops(camera,time){
  const targets=[],focus={value:-1},bursts=[]
  const pick=new Raycaster(),point=new Vector3()
  // The target list is culled by cluster. Check individual centres so a
  // bubble behind the player cannot keep the aiming dot on screen.
  function nearby(range){
    for(const b of targets){
      if(b.hiddenUntil===b.nextRise||camera.position.distanceToSquared(b.sphere.center)>range*range)continue
      point.copy(b.sphere.center).project(camera)
      if(Math.abs(point.x)<=1&&Math.abs(point.y)<=1&&Math.abs(point.z)<=1)return true
    }
    return false
  }
  function aim(pointer){
    focus.value=-1
    if(!pointer)return
    pick.setFromCamera(pointer,camera)
    let best=null,near=Infinity
    for(const b of targets){
      if(b.hiddenUntil===b.nextRise||b.sphere.containsPoint(camera.position))continue
      if(!pick.ray.intersectSphere(b.sphere,point))continue
      const d=camera.position.distanceToSquared(point)
      if(d<near){
        near=d
        best=b
      }
    }
    if(best)focus.value=best.slot
    return best
  }
  async function pop(pointer,visibleAt){
    const b=aim(pointer)
    if(!b||b.pending)return
    const hit=pick.ray.intersectSphere(b.sphere,point).project(camera)
    if(hit.z< -1||hit.z>1)return
    const rise=b.nextRise
    b.pending=true
    try{
      const visible=visibleAt(hit)
      unlock()
      if(!await visible||rise!==b.nextRise)return
      b.hiddenUntil=rise
      if(bursts.length===sprays)bursts.shift()
      bursts.push({start:time.value,center:b.sphere.center.clone(),r:b.sphere.radius})
      play(b.sphere.radius)
    }finally{b.pending=false}
  }
  // The droplets share the soap draw call. They are never themselves pickable.
  function spray(mesh,m){
    while(bursts.length&&time.value-bursts[0].start>=.32)bursts.shift()
    for(const {start,center,r} of bursts){
      const u=(time.value-start)/.32
      const spread=r*(.84+1.12*u*(2-u))
      for(let j=0;j<beads;j++){
        const y=(j+.5)*2/beads-1,radial=spread*Math.sqrt(1-y*y)
        const angle=j*2.4+start*7
        const size=(.009+.095*r)*(1-u)*(1+.25*Math.sin(j*3.7))
        m.makeScale(size,size,size).setPosition(center.x+radial*Math.cos(angle),
          center.y+spread*y-.23*u*u,center.z+radial*Math.sin(angle))
        mesh.setMatrixAt(mesh.count++,m)
      }
    }
  }
  return {targets,focus,nearby,aim,pop,spray,capacity:sprays*beads}
}
