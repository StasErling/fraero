import { Vector3 } from 'three'
import { poolTerminal } from './site.js'
import { vistaEnabled } from './vista.js'
import { createDesktop } from './terminal/desktop.js'

// Interact with the physical screen from its front, never through the stand.
export function connectTerminal(canvas,camera,clearInput){
  const {x,z,yaw}=poolTerminal
  const normal=new Vector3(Math.sin(yaw),0,Math.cos(yaw))
  const center=new Vector3(x,1.45,z).addScaledVector(normal,.25)
  const toScreen=new Vector3(),forward=new Vector3()
  const hint=document.createElement('div')
  hint.id='interact'
  hint.innerHTML='<kbd>E</kbd> Воспользоваться компьютером'
  hint.hidden=true
  document.body.append(hint)
  let ui,open=false,resume=false
  function nearby(){
    if(!vistaEnabled.value)return false
    toScreen.subVectors(center,camera.position)
    if(toScreen.lengthSq()>2.35**2||toScreen.dot(normal)>-.18)return false
    camera.getWorldDirection(forward)
    return toScreen.normalize().dot(forward)>.72
  }
  function exit(){
    if(!open)return
    ui.hide()
    open=false
    clearInput()
    if(resume)canvas.requestPointerLock?.()?.catch(()=>{document.getElementById('help').style.opacity=1})
  }
  return {
    get open(){return open},
    prompt(available){
      const hide=open||!available||!nearby()
      if(hint.hidden!==hide)hint.hidden=hide
      if(!hide)document.getElementById('help').style.opacity=0
    },
    enter(){
      if(open||!nearby())return false
      ui??=createDesktop(exit)
      resume=document.pointerLockElement===canvas
      open=true
      clearInput()
      hint.hidden=true
      if(resume)document.exitPointerLock()
      ui.show()
      return true
    },
    key(event){
      if(event.key==='Escape'){
        event.preventDefault()
        if(!event.repeat&&!ui.dismiss())exit()
      }
    }
  }
}
