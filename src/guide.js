import {Raycaster,MathUtils} from 'three'

const {sin,cos,hypot,atan2}=Math
const {smoothstep,lerp,clamp}=MathUtils
const rim=13.23
// Intersect only the near face of the curved display, once per click.
export function glassHit(camera,pointer){
  const pick=new Raycaster()
  pick.setFromCamera(pointer,camera)
  const {origin:o,direction:d}=pick.ray
  const c=o.x**2+o.z**2-rim**2,b=o.x*d.x+o.z*d.z
  if(c<=0||b>=0)return
  const distance=c/(-b+Math.sqrt(b*b-c*(d.x*d.x+d.z*d.z)))
  if(!(distance<=2.25))return
  const p=pick.ray.at(distance,o.clone())
  const a=atan2(p.z,p.x)
  if(a<1.29||a>2.37||p.y<.5||p.y>3.9)return
  return p
}

let audio
export function tapSound(){
  try{
    audio??=new AudioContext()
    if(audio.state==='suspended')audio.resume().catch(()=>{})
    const now=audio.currentTime
    for(const [hz,level,decay] of [[410,.048,.042],[1260,.02,.094],[2230,.009,.061]]){
      const tone=audio.createOscillator(),gain=audio.createGain()
      tone.frequency.value=hz
      gain.gain.setValueAtTime(0,now)
      gain.gain.linearRampToValueAtTime(level,now+.002)
      gain.gain.exponentialRampToValueAtTime(.00001,now+decay)
      tone.connect(gain).connect(audio.destination)
      tone.start(now)
      tone.stop(now+decay)
    }
  }catch{ /* Audio may be disabled. */ }
}

// Interpolate in angle, height and depth. A chord across the tank would
// cut through its opaque back. The right-hand post stands at 1.355 radians.
const edge=1.39
export function guidePoint(f,t,out){
  let a=1.83+.396*sin(.16*t),y=2.28+.39*sin(.51*t),r=12.68+.07*cos(.16*t)
  const trip=f.trip
  if(trip){
    const u=t-trip.start
    const arrive=smoothstep(u,0,trip.inward)
    const v=u-trip.inward-2.1
    const leave=smoothstep(v,0,trip.outward)
    const fade=smoothstep(v-trip.outward,1.3,9)
    const near=trip.a+.017*sin(1.8*u)
    a=lerp(lerp(lerp(trip.from,near,arrive),edge,leave),a,fade)
    y=lerp(lerp(lerp(trip.y,trip.target,arrive),1.28,leave)
      +.16*sin(leave*3*Math.PI)+.052*sin(3*u)*arrive,y,fade)
    r=lerp(lerp(trip.r,12.76,arrive)-.13*leave,r,fade)
  }
  return out.set(r*cos(a),y,r*sin(a))
}

export function tapSchool(fish,point,t,sample){
  const guide=fish.find(f=>f.style===3)
  const p=point.clone(),old=guide.trip
  if(old&&t-old.start<.55)return false
  const a=clamp(atan2(point.z,point.x),1.45,2.25)
  if(!old||t-old.start>old.inward+old.outward+3.4){
    guidePoint(guide,t,p)
    const from=atan2(p.z,p.x)
    guide.trip={start:t,from,r:hypot(p.x,p.z),y:p.y,a,target:clamp(point.y,1.32,3.12),
      inward:1.25+7*Math.abs(a-from),outward:1.6+9*(a-edge)}
  }
  for(const f of fish){
    if(f===guide||(f.escape&&t-f.escape.start<3))continue
    sample(f,t,p)
    const d=p.distanceTo(point)
    if(d>1.95)continue
    const sign=f.y<1.8?1:f.y>2.7?-1:Math.sign(p.y-point.y)||1
    f.escape={start:t,amount:sign*(.55-.12*d)}
  }
  return true
}

export function scatter(f,t,p){
  const u=t-f.escape.start
  if(u>=3)return p
  const k=smoothstep(u,0,.48)*(1-smoothstep(u,.48,3))
  p.y+=f.escape.amount*k
  return p
}
