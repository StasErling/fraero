import {flyBelow} from './below.js'
import {touchPool} from './splashes.js'
import {listen} from './stereo.js'
import {compact} from './compact.js'
import {glassHit,tapSound} from './guide.js'
import * as T from 'three'
import { scene, buildWorld } from './world.js'
import { elevation } from './paths.js'
import { daylight, water, time, fillLight, rainOnDome } from './light.js'
import { climate } from './climate.js'
import { previewPanel } from './preview.js'
import { domeHeight, domeRadius } from './site.js'
import { illumination } from './sunlight.js'
import { connectTerminal } from './terminal.js'
import { bubblePops } from './bubbles.js'

const help=document.getElementById('help')
const bubbleAim=document.getElementById('bubbleAim')
const renderer=new T.WebGLRenderer({antialias:false,powerPreference:'high-performance'})
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.VSMShadowMap
renderer.shadowMap.autoUpdate=false
renderer.shadowMap.needsUpdate=true
const canvas=renderer.domElement
document.body.appendChild(canvas)
const camera=new T.PerspectiveCamera(67,1,.045,360)
camera.rotation.order='YXZ'
camera.layers.enable(1)
let scale=1
function resize(){
  camera.aspect=innerWidth/innerHeight
  camera.updateProjectionMatrix()
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5,Math.sqrt(2300000/(innerWidth*innerHeight)))*scale)
  renderer.setSize(innerWidth,innerHeight)
}
resize()
addEventListener('resize',resize)
const sun=daylight(scene)
const cycle=climate(sun,fillLight,scene.fog)
const updateRain=rainOnDome(scene)
water(scene,camera,sun)
const pops=bubblePops(camera,time)
const animateWorld=buildWorld(camera,pops)
const brightness={value:1}
const {renderView,visibleAt}=illumination(renderer,scene,camera,sun,brightness)

const keys=new Set()
const center=new T.Vector2(),cursor=new T.Vector2()
let hovering=false
function track(e){
  if(document.pointerLockElement===canvas)return center
  const rect=canvas.getBoundingClientRect()
  hovering=true
  return cursor.set(2*(e.clientX-rect.left)/rect.width-1,1-2*(e.clientY-rect.top)/rect.height)
}
const pos=new T.Vector3(-4.75,0,27.7)
let yaw=-.36,pitch=.045,drag=false
let flying=false,savedYaw,savedPitch
let stride=0
function clearMovement(){
  bubbleAim.classList.remove('near')
  keys.clear()
  stride=0
  drag=false
}
function setFlight(active){
  if(active===flying)return
  clearMovement()
  flying=active
  if(active){
    savedYaw=yaw
    savedPitch=pitch
    camera.position.copy(pos)
    camera.position.y+=1.64
  }else{
    yaw=savedYaw
    pitch=savedPitch
  }
}
const preview=previewPanel(cycle,setFlight,canvas,clearMovement,camera,brightness)
const device=compact(scene,camera)
const pc=connectTerminal(canvas,camera,()=>{
  clearMovement()
  help.style.opacity=0
})
function reset(){
  clearMovement()
  hovering=false
  help.style.opacity=preview.open||flying||pc.open?0:1
}
addEventListener('keydown',e=>{
  if(pc.open){
    pc.key(e)
    return
  }
  if(preview.key(e)){
    if(preview.open)device.prompt(false)
    return
  }
  if(e.code==='KeyC'&&!e.ctrlKey&&!e.metaKey&&!e.altKey){
    if(!e.repeat)device.shoot(preview)
    return
  }
  if(e.code==='KeyE'&&!e.repeat&&!flying&&device.take())return
  if(e.code==='KeyE'&&!e.repeat&&!flying&&pc.enter()){
    device.prompt(false)
    e.preventDefault()
    return
  }
  if(!e.repeat)keys.add(e.code)
  if(e.code.startsWith('Key'))help.style.opacity=0
})
addEventListener('keyup',e=>keys.delete(e.code))
addEventListener('blur',reset)
document.addEventListener('visibilitychange',()=>{if(document.hidden)clearMovement()})
document.addEventListener('pointerlockchange',()=>{
  if(document.pointerLockElement)help.style.opacity=0
  else reset()
})
canvas.addEventListener('pointermove',track)
canvas.addEventListener('pointerleave',()=>hovering=false)
canvas.addEventListener('pointerdown',e=>{
  if(pc.open||preview.open||!e.isPrimary||e.button!==0)return
  const pointer=track(e)
  if(pops.aim(pointer))pops.pop(pointer,visibleAt)
  else{
    const hit=glassHit(camera,pointer)
    if(hit)visibleAt(hit.clone().project(camera)).then(visible=>{
      if(visible&&!pc.open&&!preview.open&&animateWorld.tap(hit))tapSound()
    })
    else touchPool(camera,pointer,animateWorld.drift,visibleAt,()=>!pc.open&&!preview.open,time)
  }
  drag=true
  if(!document.pointerLockElement)canvas.requestPointerLock?.()?.catch(()=>{})
})
addEventListener('pointerup',()=>drag=false)
addEventListener('mousemove',e=>{
  if(pc.open||preview.open||(!document.pointerLockElement&&!drag))return
  yaw-=e.movementX*.002
  pitch=T.MathUtils.clamp(pitch-e.movementY*.002,-1.47,1.47)
})

function move(x,z){
  const y=elevation(x,z,pos.y)
  if(y===null)return false
  pos.set(x,y,z)
  return true
}
const travel=new T.Vector3()
function input(dt){
  const pressed=(a,b)=>Number(keys.has(a)||keys.has(b))
  const forward=pressed('KeyW','ArrowUp')-pressed('KeyS','ArrowDown')
  const right=pressed('KeyD','ArrowRight')-pressed('KeyA','ArrowLeft')
  camera.rotation.set(pitch,yaw,0)
  if(flying){
    const p=camera.position
    travel.set(right,0,-forward).applyQuaternion(camera.quaternion)
    travel.y+=Number(keys.has('Space'))-pressed('ShiftLeft','ShiftRight')
    travel.normalize().multiplyScalar(dt*(keys.has('KeyE')?25:8))
    if(pos.y< -1.64)return flyBelow(p,travel)
    p.add(travel)
    // Ghost through the architecture, but stay inside the rendered world.
    p.y=Math.max(.24,p.y)
    const radius=Math.hypot(p.x/domeRadius,p.y/domeHeight,p.z/domeRadius)
    if(radius>.99)p.multiplyScalar(.99/radius)
    return
  }
  // Ease only the pace. Releasing the direction keys still stops immediately.
  const moving=forward||right
  const running=pressed('ShiftLeft','ShiftRight')
  stride=moving?T.MathUtils.clamp(stride+dt*(running?3.2:-4),0,1):0
  const pace=T.MathUtils.lerp(4.25,7.2,T.MathUtils.smoothstep(stride,0,1))
  const speed=dt*pace/Math.max(1,Math.hypot(forward,right))
  const dx=(right*Math.cos(yaw)-forward*Math.sin(yaw))*speed
  const dz=(-forward*Math.cos(yaw)-right*Math.sin(yaw))*speed
  // Keep each step smaller than the rise of one tread on a tight inside turn.
  const steps=Math.ceil(Math.hypot(dx,dz)/.065)
  for(let i=0;i<steps;i++){
    if(!move(pos.x+dx/steps,pos.z+dz/steps)){
      move(pos.x+dx/steps,pos.z)
      move(pos.x,pos.z+dz/steps)
    }
  }
  camera.position.copy(pos)
  camera.position.y+=1.64
}

let previous,frames=0,elapsed=0
function frame(now){
  // The first RAF timestamp can predate the end of scene construction.
  const delta=(now-(previous??now))/1000
  previous=now
  if(pc.open){
    requestAnimationFrame(frame)
    return
  }
  const dt=Math.min(.05,delta)
  time.value+=dt
  if(!document.hidden)cycle.tick(Math.min(delta,.25))
  updateRain()
  if(preview.open)preview.refresh()
  input(dt)
  listen(camera)
  pc.prompt(!flying&&!preview.open)
  device.prompt(!preview.open,flying)
  animateWorld()
  const pointer=document.pointerLockElement===canvas?center:hovering?cursor:null
  pops.aim(preview.open?null:pointer)
  // Leave a metre of slack so drifting bubbles don't flicker at the boundary.
  const near=pointer===center&&!preview.open&&camera.position.y>0&&
    pops.nearby(bubbleAim.classList.contains('near')?8:7)
  bubbleAim.classList.toggle('near',near)
  renderView()
  preview.afterRender()
  if(delta<.25 && !document.hidden){
    elapsed+=delta
    frames++
    if(elapsed>3){
      const fps=frames/elapsed
      const next=fps<38?Math.max(.65,scale-.15):fps>57?Math.min(1,scale+.05):scale
      if(next!==scale){
        scale=next
        resize()
      }
      frames=elapsed=0
    }
  }
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
