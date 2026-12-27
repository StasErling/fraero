import * as T from 'three'
import { scene, buildWorld } from './world.js'
import { elevation } from './paths.js'
import { daylight, water, time } from './light.js'
import { illumination } from './sunlight.js'

const help=document.getElementById('help')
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
water(scene,camera,sun)
const animateBubbles=buildWorld(camera)
const renderView=illumination(renderer,scene,camera,sun)

const keys=new Set()
const pos=new T.Vector3(-4.75,0,27.7)
let yaw=-.36,pitch=.045,drag=false
function reset(){
  keys.clear()
  drag=false
  help.style.opacity=1
}
addEventListener('keydown',e=>{
  keys.add(e.code)
  if(e.code.startsWith('Key'))help.style.opacity=0
})
addEventListener('keyup',e=>keys.delete(e.code))
addEventListener('blur',reset)
document.addEventListener('pointerlockchange',()=>{
  if(document.pointerLockElement)help.style.opacity=0
  else reset()
})
canvas.addEventListener('pointerdown',()=>{
  drag=true
  canvas.requestPointerLock?.()?.catch(()=>{})
})
addEventListener('pointerup',()=>drag=false)
addEventListener('mousemove',e=>{
  if(!document.pointerLockElement&&!drag)return
  yaw-=e.movementX*.002
  pitch=T.MathUtils.clamp(pitch-e.movementY*.002,-1.47,1.47)
})

function move(x,z){
  const y=elevation(x,z,pos.y)
  if(y===null)return false
  pos.set(x,y,z)
  return true
}
function input(dt){
  const pressed=(a,b)=>Number(keys.has(a)||keys.has(b))
  const forward=pressed('KeyW','ArrowUp')-pressed('KeyS','ArrowDown')
  const right=pressed('KeyD','ArrowRight')-pressed('KeyA','ArrowLeft')
  const speed=dt*4.25/Math.max(1,Math.hypot(forward,right))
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
  camera.rotation.set(pitch,yaw,0)
}

let previous=performance.now(),frames=0,elapsed=0
function frame(now){
  const delta=(now-previous)/1000
  previous=now
  const dt=Math.min(.05,delta)
  time.value+=dt
  input(dt)
  animateBubbles()
  renderView()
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
