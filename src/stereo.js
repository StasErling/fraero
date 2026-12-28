import {speakers} from './site.js'

// Sum the power of the cabinets, not duplicate streams. The first moment
// of that distribution gives the apparent direction along the listener's ears.
export function field(position,yaw){
  const rightX=Math.cos(yaw),rightZ=-Math.sin(yaw)
  let power=0,lateral=0
  for(const s of speakers){
    const x=s.x-position.x,y=s.y-position.y,z=s.z-position.z
    const d2=x*x+y*y+z*z
    const w=1/(1+d2/22)**2
    power+=w
    lateral+=w*(x*rightX+z*rightZ)/Math.sqrt(d2+.25)
  }
  return {level:Math.tanh(Math.sqrt(power)),pan:.94*lateral/power}
}

export const queue=[]
export const events=new EventTarget()
export let index=-1,volume=48,media=null,problem=''
let context,gain,balance,request=0
let level=0,pan=0
const notify=()=>events.dispatchEvent(new Event('update'))
const changed=()=>events.dispatchEvent(new Event('queue'))
function adjust(){
  if(!gain)return
  const t=context.currentTime
  gain.gain.setTargetAtTime(level*volume/100,t,.085)
  balance.pan.setTargetAtTime(pan,t,.085)
}
let listener
export function listen(camera){
  listener=camera
  if(!gain)return
  const next=field(camera.position,camera.rotation.y)
  if(Math.abs(next.level-level)<.0001&&Math.abs(next.pan-pan)<.001)return
  level=next.level
  pan=next.pan
  adjust()
}
export function setVolume(n){
  volume=Math.max(0,Math.min(100,n))
  adjust()
  events.dispatchEvent(new Event('volume'))
}
function load(i){
  request++
  problem=''
  index=i
  if(!media){
    const audio=media=new Audio()
    audio.preload='metadata'
    for(const type of ['timeupdate','durationchange','playing','pause','seeking','seeked','waiting'])
      audio.addEventListener(type,notify)
    audio.onerror=()=>{
      if(audio!==media||!audio.error)return
      problem='Не удалось прочитать файл. Выберите другой формат или запись.'
      notify()
    }
    audio.onended=()=>{
      if(audio!==media)return
      if(index+1<queue.length)select(index+1,true)
      else notify()
    }
  }
  media.pause()
  media.src=queue[i].url
  changed()
  notify()
}
export async function play(){
  if(!media)return
  if(media.error)load(index)
  const turn=++request
  problem=''
  try{
    if(!window.AudioContext||!AudioContext.prototype.createStereoPanner){
      problem='Для воспроизведения нужен браузер с поддержкой Web Audio.'
      notify()
      return
    }
    if(!context){
      context=new AudioContext()
      balance=context.createStereoPanner()
      gain=context.createGain()
      gain.gain.value=0
      context.createMediaElementSource(media).connect(balance).connect(gain).connect(context.destination)
      if(listener)listen(listener)
      adjust()
    }
    await Promise.all([context.resume(),media.play()])
    if(turn===request)notify()
  }catch(e){
    if(turn!==request)return
    media.pause()
    problem=e.name==='NotSupportedError'?'Формат не поддерживается. Выберите другую запись.':'Звук недоступен. Нажмите «Воспроизвести» ещё раз.'
    notify()
  }
}
export function toggle(){
  if(!media)return
  if(media.paused)return play()
  request++
  media.pause()
}
export function select(i,start=!media?.paused){
  if(!queue.length)return
  load((i+queue.length)%queue.length)
  if(start)play()
}
export function append(files){
  for(const file of files)queue.push({name:file.name,url:URL.createObjectURL(file)})
  if(index<0&&queue.length)load(0)
  else changed()
}
export function clear(){
  request++
  if(media){
    const old=media
    media=null
    old.pause()
    old.removeAttribute('src')
    old.load()
  }
  context?.close().catch(()=>{})
  context=gain=balance=null
  for(const item of queue)URL.revokeObjectURL(item.url)
  queue.length=0
  index=-1
  problem=''
  changed()
  notify()
}
export function remove(i){
  if(queue.length===1)return clear()
  const [item]=queue.splice(i,1)
  if(i===index)select(Math.min(i,queue.length-1))
  else{
    if(i<index)index--
    changed()
    notify()
  }
  URL.revokeObjectURL(item.url)
}
