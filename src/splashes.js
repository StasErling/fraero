import * as T from 'three'
import {basins} from './site.js'
import {spring} from './paths.js'

export const waterY=-.12
export const frontPool={x:0,z:21,rx:6.75,rz:5.4}
const pools=[frontPool,{x:0,z:0,rx:10,rz:10},spring,...basins]
const plane=new T.Plane(new T.Vector3(0,1,0),-waterY)
const capacity=5,lifetime=2.8
export const impacts={value:Array.from({length:capacity},()=>new T.Vector4())}
export const active={value:0}

export function expire(t){
  const list=impacts.value
  while(active.value&&t-list[0].z>=lifetime){
    list.push(list.shift())
    active.value--
  }
}
function splash(x,z,t,strength){
  expire(t)
  const list=impacts.value
  if(active.value===capacity)list.push(list.shift())
  else active.value++
  list[active.value-1].set(x,z,t,strength)
}

// The packet spreads and disperses. Its signed slope bends both the reflected
// dome and the pool bottom, while the crests focus a little extra light.
export const splashGLSL=`
  uniform vec4 impacts[${capacity}];
  uniform int activeWaves;
  vec3 disturbance(vec2 p){
    vec3 wave=vec3(0.);
    for(int i=0;i<${capacity};i++){
      if(i>=activeWaves)break;
      vec4 hit=impacts[i];
      vec2 delta=p-hit.xy;
      float age=clock-hit.z;
      float d=length(delta),r=d-1.22*age;
      float width=.30+.21*age;
      if(abs(r)>width*1.7)continue;
      float phase=r*19.-age*2.8-3.*r*r;
      float envelope=hit.w*exp(-1.6*r*r/(width*width))/(1.+.65*d)
        *smoothstep(0.,.075,age)*(1.-smoothstep(1.25,${lifetime},age));
      wave.xy+=delta/max(.08,d)*sin(phase)*envelope;
      wave.z+=cos(phase)*envelope;
    }
    return clamp(wave,vec3(-1.),vec3(1.));
  }`

// Only a single analytic sphere and plane are tested, and only on a click.
// Sample just in front of the hit to tolerate raster and vinyl seam offsets.
export async function touchPool(camera,pointer,drift,visibleAt,allowed,clock){
  const pick=new T.Raycaster()
  pick.setFromCamera(pointer,camera)
  const ray=pick.ray
  if(ray.origin.y<=waterY)return
  const point=new T.Vector3()
  const ball=ray.intersectSphere(drift.bounds,point)&&point.y>=waterY
  if(!ball){
    if(!ray.intersectPlane(plane,point))return
    if(!pools.some(p=>((point.x-p.x)/p.rx)**2+((point.z-p.z)/p.rz)**2<1))return
  }
  const distance=point.distanceTo(ray.origin)
  if(distance>14||distance<.1)return
  const probe=ray.at(distance-(ball?.035:.018),new T.Vector3()).project(camera)
  if(!await visibleAt(probe)||!allowed())return
  if(ball){
    drift.push(ray.direction)
    const {x,z}=drift.bounds.center
    splash(x,z,clock.value,.78)
  }else splash(point.x,point.z,clock.value,1)
}
