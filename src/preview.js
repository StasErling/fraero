import {addShot,download} from './shots.js'
import {climates,climateLabel} from './climate.js'
import {vistaEnabled} from './vista.js'

// Small, self-contained illustrations for the offline build.
function landscape(id){
  const [sky,air,hill,grass]={
    day:['#0089e6','#9bf5ff','#13a652','#9de020'],
    rain:['#274976','#b3cbd7','#217164','#489676'],
    clear:['#03a9c5','#d0fffa','#1aa869','#b6ec3a'],
    sunset:['#eb667f','#ffca62','#a45a6c','#642f59'],
    night:['#0b185a','#4d78c8','#254589','#0c3365'],
    dawn:['#7a83d9','#ffc2ac','#8375ac','#695a9c']
  }[id]
  const sunY={day:17,clear:20,sunset:36,dawn:32}[id]
  const clouds='<path d="M24 25a6 6 0 0 1 7-6 10 10 0 0 1 19 1 5 5 0 0 1 5 9H25z" fill="#ffffffcb"/>'
  const icon={
    day:clouds,
    rain:clouds+'<path d="M29 32l-3 6m12-6-3 6m12-6-3 6M66 9l-3 6m13 8-3 6m18-22-3 6" fill="none" stroke="#e1feff" stroke-width="1.6"/>',
    clear:'<path d="M13 46a35 35 0 0 1 70 0" fill="none" stroke="#fffaab" opacity=".8" stroke-width="4"/>'+clouds,
    night:'<path d="M74 8a11 11 0 1 0 10 15A12 12 0 0 1 74 8" fill="#fffbcf"/><path d="M32 13h2m17 14h2m39-17h2M20 31h2" stroke="white" stroke-width="2"/>',
    sunset:'<path d="M10 28h38m27-10h32" stroke="#ffe0a6" stroke-width="2"/>',
    dawn:'<path d="M8 23h21m25-8h57M62 29h30" stroke="#ffe5df" stroke-width="2"/>'
  }[id]
  return `<svg viewBox="0 0 110 52" aria-hidden="true">
    <linearGradient id="${id}" x2="0" y2="1"><stop stop-color="${sky}"/><stop offset=".86" stop-color="${air}"/></linearGradient>
    <rect width="110" height="52" fill="url(#${id})"/>
    ${sunY?`<circle cx="68" cy="${sunY}" r="16" fill="#fff6c247"/><circle cx="68" cy="${sunY}" r="10" fill="#fffbea"/>`:''}
    ${icon}
    <path d="M0 49Q68 25 110 37V52H0Z" fill="${hill}"/>
    <path d="M0 34Q38 31 98 52H0Z" fill="${grass}"/>
  </svg>`
}

// Local preview controls only. Never evaluate input or persist it in storage.
export function previewPanel(cycle,setFlight,canvas,clearInput,camera,brightness){
  const panel=document.querySelector('dialog')
  const byId=id=>document.getElementById(id)
  const input=byId('command'),notice=byId('notice')
  const auto=byId('auto'),fly=byId('fly')
  let enabled=false,flying=false,resume=false,last=''
  function slider(id,resetId,unit,apply){
    const field=byId(id),output=field.nextElementSibling
    field.oninput=()=>{
      output.value=field.value+unit
      apply(field.valueAsNumber)
    }
    byId(resetId).onclick=()=>{field.value=field.defaultValue;field.oninput()}
  }
  slider('fov','resetFov','°',n=>{camera.fov=n;camera.updateProjectionMatrix()})
  slider('brightness','resetBrightness','%',n=>{brightness.value=(n/100)**2})

  // Capture the finished WebGL buffer before the browser discards it.
  // No DOM overlays, permanent preserveDrawingBuffer or extra render pass.
  let pending=false,photo=null,busy=false
  function shutter(done){
    if(!busy&&!photo&&!panel.open)photo=done
  }
  const snap=byId('snap')
  snap.onclick=()=>{
    if(!enabled||snap.disabled)return
    pending=snap.disabled=true
  }
  function afterRender(){
    if(!pending&&!photo)return
    const save=pending,done=photo
    photo=null
    if(done)busy=true
    pending=false
    canvas.toBlob(blob=>{
      if(done){
        busy=false
        if(blob)addShot(blob)
        done(!!blob)
      }
      if(!save)return
      snap.disabled=false
      if(!blob){notice.textContent='Не удалось сохранить кадр';return}
      const url=URL.createObjectURL(blob)
      download(url,'Fraero-'+new Date().toISOString().replace(/[:.]/g,'-')+'.png')
      setTimeout(()=>URL.revokeObjectURL(url),30000)
      notice.textContent='Снимок готов · '+canvas.width+' × '+canvas.height
    },'image/png')
  }
  const cards=climates.map((id,i)=>{
    const button=document.createElement('button')
    button.innerHTML=landscape(id)+'<kbd>'+(i+1)+'</kbd>'+(i?climateLabel(id):'Лето')
    button.onclick=()=>choose(id)
    byId('presets').append(button)
    return button
  })
  function refresh(){
    const state=[cycle.target,cycle.auto,flying,enabled].join()
    if(last===state)return
    last=state
    byId('controls').hidden=!enabled
    byId('heading').textContent=enabled?'Просмотр мира':'Консоль'
    auto.setAttribute('aria-pressed',cycle.auto)
    fly.setAttribute('aria-pressed',flying)
    cards.forEach((card,i)=>card.setAttribute('aria-pressed',climates[i]===cycle.target))
    byId('guide').textContent=flying
      ?'WASD — полёт · Пробел — вверх · Shift — вниз · E — быстрее · F — вернуться к прогулке'
      :'1–6 — выбрать и удерживать состояние · 0 — вернуть цикл · F — свободный полёт'
  }
  function close(){
    panel.close()
    clearInput()
    if(resume)canvas.requestPointerLock?.()?.catch(()=>{})
  }
  function open(){
    clearInput()
    resume=document.pointerLockElement===canvas
    if(resume)document.exitPointerLock()
    input.value=notice.textContent=''
    refresh()
    panel.showModal()
    input.focus()
  }
  function choose(action){
    if(!enabled)return
    if(action==='fly'||action==='walk'){
      flying=action==='fly'
      setFlight(flying)
    }else cycle.select(action)
    notice.textContent=''
    refresh()
  }
  const toggle=()=>choose(flying?'walk':'fly')
  auto.onclick=()=>choose('auto')
  fly.onclick=toggle
  byId('close').onclick=close
  panel.oncancel=e=>{e.preventDefault();close()}
  panel.querySelector('form').onsubmit=e=>{
    e.preventDefault()
    const cmd=input.value.trim().toLowerCase().replace(/^[/\.]/,'')
    input.value=notice.textContent=''
    if(!cmd)return close()
    if(cmd==='vista'||cmd==='мшыеф'){
      vistaEnabled.value=!vistaEnabled.value
      notice.textContent=vistaEnabled.value?'Терминал у бассейна · Vista':'Терминал у бассейна · Погода'
    }else if(cmd==='aero'||cmd==='фукщ'){
      enabled=true
      refresh()
    }else if(!enabled){
      notice.textContent='Неизвестная команда'
    }else if(cmd==='off'){
      choose('walk')
      choose('auto')
      enabled=false
      close()
    }else if(['auto','fly','walk',...climates].includes(cmd)){
      choose(cmd)
    }else{
      notice.textContent='day · rain · clear · sunset · night · dawn · auto · fly · walk · vista · off'
    }
    if(panel.open)input.focus()
  }
  function key(e){
    if(e.ctrlKey||e.altKey||e.metaKey||e.isComposing)return panel.open
    if(e.code==='KeyP'&&(!panel.open||!input.value)){
      e.preventDefault()
      if(!e.repeat)(panel.open?close:open)()
      return true
    }
    // Let shortcuts work alongside the buttons, but never inside a command.
    if(!enabled||(panel.open&&input.value))return panel.open
    if(e.code==='F8'){
      if(!e.repeat)snap.click()
    }else if(e.code==='KeyF'){
      if(!e.repeat)toggle()
    }else if(/^Digit[0-6]$/.test(e.code)){
      if(!e.repeat)choose(climates[Number(e.code[5])-1]??'auto')
    }else return panel.open
    e.preventDefault()
    return true
  }
  return {key,refresh,shutter,afterRender,get open(){return panel.open}}
}
