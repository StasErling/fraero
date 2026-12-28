import {events,volume,setVolume} from '../stereo.js'
import {changes,setBackground} from '../shots.js'
import skin from './skin.js'
import { symbols, icon } from './icons.js'
import { apps, glyph, title, photos, startApp } from './apps.js'
import { drawForecast } from '../weatherPanel.js'
import { vistaWallpaper } from '../vista.js'
import aurora from './aurora.js'

const shortcut=(id,size=48)=>'<button data-app="'+id+'" title="'+title(id)+'">'+glyph(id,size)+title(id)+'</button>'
const launchIcon=id=>'<button data-app="'+id+'" title="'+title(id)+'">'+glyph(id,17)+'</button>'
const code=id=>'<button data-app="'+id+'">'+title(id)+'</button>'
const pinned=['browser','player','welcome','photo','paint','calc','notes','weather','settings']
const places=['user','docs','pictures','computer','network','settings','calendar','help']

export function createDesktop(leave){
  const host=document.createElement('div')
  host.id='terminal'
  host.hidden=true
  document.body.append(host)
  const root=host.attachShadow({mode:'open'})
  root.innerHTML='<style>'+skin+'</style>'+symbols+
    '<div id="screen" tabindex="-1" aria-label="Рабочий стол Windows Vista"><div id="work">'+
    '<div id="shortcuts">'+['computer','bin'].map(id=>shortcut(id)).join('')+'</div>'+
    '<aside id="gadgets"><div><button title="Гаджеты" data-app="settings">+</button><button title="Предыдущий снимок" id="prev">‹</button><button title="Следующий снимок" id="next">›</button></div>'+
    '<button data-app="calendar" title="Дата и время"><canvas id="dial" width="252" height="252" style="width:126px;height:126px"></canvas></button>'+
    '<button data-app="photo" title="Показ слайдов"><img id="slide" alt="Фотоальбом"></button>'+
    '<button data-app="weather" title="Погода"><canvas id="forecast" width="512" height="384"></canvas></button></aside>'+
    '<div id="layers"></div></div>'+
    '<nav id="bar"><button id="orb" title="Пуск" aria-label="Пуск" aria-expanded="false">'+icon('start',43)+'</button>'+
    '<div id="quick"><button id="minAll" title="Свернуть все окна">'+icon('desktop',17)+'</button>'+launchIcon('browser')+launchIcon('pictures')+'</div>'+
    '<div id="tasks"></div><div id="tray"><span>RU</span>'+launchIcon('network')+
    '<button id="volume" title="Громкость" aria-label="Громкость"></button><button data-app="calendar"><time></time></button></div></nav>'+
    '<section id="start" hidden><div id="programs"><div id="apps"></div><button id="all"></button>'+
    '<div id="query"><input type="search" placeholder="Начать поиск" aria-label="Начать поиск"></div></div>'+
    '<aside id="places">'+glyph('user',65)+'<section>'+places.map((id,i)=>([3,5,7].includes(i)?'<hr>':'')+code(id)).join('')+
    '</section><footer><button class="power" title="Вернуться к прогулке" data-exit>⏻</button><button title="Свернуть окна" id="lock">▣</button><button id="powerMore" title="Выход">▶</button></footer></aside></section>'+
    '<div class="popup" id="pop" hidden></div></div>'
  const $=s=>root.querySelector(s)
  const screen=$('#screen'),work=$('#work'),orb=$('#orb'),start=$('#start')
  const search=$('#query input'),appList=$('#apps'),popup=$('#pop')
  const windows=new Map()
  let z=0,all=false,slide=0,active,interval
  const api={launch,note:'',wall(src){
    setBackground(src)
    screen.style.backgroundImage='url("'+src+'")'
    screen.style.backgroundSize=src===aurora?'':'cover'
    if(vistaWallpaper.src!==src)vistaWallpaper.src=src
  }}
  changes.addEventListener('change',()=>{
    for(const w of windows.values())w.el.querySelector('.inside').refreshShots?.()
  })
  api.wall(aurora)
  function programs(){
    const filter=search.value.toLowerCase().trim()
    const ids=all||filter?Object.keys(apps).sort((a,b)=>title(a).localeCompare(title(b),'ru')):pinned
    appList.innerHTML=ids.filter(id=>(title(id)+' '+id).toLowerCase().includes(filter)).map((id,i)=>{
      const label=id==='browser'&&!all?'<span><strong>Интернет</strong><small>Internet Explorer</small></span>':title(id)
      return (i===1&&!all&&!filter?'<hr>':'')+'<button data-app="'+id+'">'+glyph(id,all?19:31)+label+'</button>'
    }).join('')||'<p>Ничего не найдено</p>'
    $('#all').textContent=all?'◀　Назад':'▶　Все программы'
  }
  function dismiss(){
    const open=!start.hidden||!popup.hidden
    start.hidden=popup.hidden=true
    orb.setAttribute('aria-expanded','false')
    if(open)screen.focus()
    return open
  }
  function toggleStart(){
    if(!start.hidden)return dismiss()
    dismiss();start.hidden=false;all=false
    orb.setAttribute('aria-expanded','true')
    search.value='';programs();search.focus()
  }
  orb.onclick=toggleStart
  search.oninput=programs
  search.onkeydown=e=>{if(e.key==='Enter')appList.querySelector('button')?.click()}
  $('#all').onclick=()=>{all=!all;search.value='';programs();search.focus()}
  $('#powerMore').onclick=()=>{
    dismiss();popup.style.cssText='left:237px;right:auto'
    popup.innerHTML='<button data-exit style="padding:6px">Вернуться к прогулке　 Esc</button>'
    popup.hidden=false
  }
  const vol=$('#volume')
  function volumeIcon(){
    vol.innerHTML='<svg width="20" height="18" viewBox="0 0 20 18"><path fill="white" d="M1 7H5L10 3V15L5 11H1Z"/><path fill="none" stroke="white" d="'+
      (volume?'M12 6Q15 9 12 12M14 4Q19 9 14 14':'M12 6L18 12M12 12L18 6')+'"/></svg>'
  }
  events.addEventListener('volume',()=>{
    volumeIcon()
    const slider=$('#pop input')
    if(slider){
      slider.value=volume
      $('#pop output').value=volume
    }
  })
  volumeIcon()
  vol.onclick=()=>{
    const visible=!popup.hidden
    dismiss()
    if(visible)return
    popup.style.cssText=''
    popup.innerHTML='<label>Динамики у бассейна<br><input type="range" min="0" max="100" value="'+volume+'"><output>'+volume+'</output></label>'
    popup.hidden=false
    $('#pop input').oninput=e=>setVolume(+e.target.value)
  }
  root.addEventListener('pointerdown',e=>{
    if(!e.target.closest('#start,#orb,.popup,#volume'))dismiss()
  })
  function minimizeAll(){
    dismiss()
    const minimize=[...windows.values()].some(w=>!w.el.hidden)
    for(const w of windows.values())w.el.hidden=minimize
    focusTop()
  }
  $('#minAll').onclick=$('#lock').onclick=minimizeAll
  root.addEventListener('click',e=>{
    if(e.target.closest('[data-exit]'))return leave()
    const b=e.target.closest('[data-app]')
    if(!b||b.closest('#shortcuts'))return
    launch(b.dataset.app,b.closest('#gadgets')?slide:0)
  })
  $('#shortcuts').ondblclick=e=>{
    const button=e.target.closest('button')
    if(button)launch(button.dataset.app)
  }
  $('#shortcuts').onkeydown=e=>{if(e.key==='Enter')launch(e.target.dataset.app)}
  function focus(w){
    if(active){
      active.el.classList.remove('active')
      active.task.classList.remove('active')
    }
    active=w
    if(!w)return
    w.el.hidden=false
    w.el.classList.add('active')
    w.task.classList.add('active')
    w.el.style.zIndex=++z
    if(!w.el.contains(root.activeElement))w.el.focus({preventScroll:true})
  }
  function focusTop(){
    const visible=[...windows.values()].filter(w=>!w.el.hidden)
    focus(visible.sort((a,b)=>b.el.style.zIndex-a.el.style.zIndex)[0])
  }
  const clamp=(n,lo,hi)=>Math.min(Math.max(n,lo),Math.max(lo,hi))
  function fit(w){
    if(w.el.classList.contains('max')||w.el.hidden)return
    const width=Math.min(w.el.offsetWidth,work.clientWidth)
    const height=Math.min(w.el.offsetHeight,work.clientHeight)
    Object.assign(w.el.style,{width:width+'px',height:height+'px',
      left:clamp(w.el.offsetLeft,0,work.clientWidth-width)+'px',top:clamp(w.el.offsetTop,0,work.clientHeight-height)+'px'})
  }
  function show(w){
    focus(w);fit(w)
    w.el.querySelector('textarea')?.focus()
  }
  function launch(id,pic=0){
    dismiss()
    if(!apps[id])return
    if(windows.has(id)){
      const w=windows.get(id)
      show(w)
      w.el.querySelector('.inside').select?.(pic)
      return
    }
    const el=document.createElement('section'),task=document.createElement('button')
    const offset=windows.size%5
    const width=Math.min(apps[id][2]||659,work.clientWidth),height=Math.min(apps[id][3]||414,work.clientHeight)
    el.className='win';el.tabIndex=-1;el.dataset.window=id
    Object.assign(el.style,{left:Math.max(0,(work.clientWidth-width)*.37+offset*31)+'px',
      top:Math.max(0,(work.clientHeight-height)*.32+offset*26)+'px',width:width+'px',height:height+'px',outline:'none'})
    el.innerHTML='<div class="titlebar">'+glyph(id,16)+'<span></span><div class="caption"><button title="Свернуть">−</button><button title="Развернуть">□</button><button title="Закрыть">×</button></div></div><div class="inside"></div><div class="grip"></div>'
    task.innerHTML=glyph(id,17)+'<span></span>'
    $('#layers').append(el);$('#tasks').append(task)
    const w={el,task}
    windows.set(id,w)
    const bar=el.querySelector('.titlebar'),[min,max,close]=bar.querySelectorAll('button')
    function rename(s){
      bar.querySelector('span').textContent=task.querySelector('span').textContent=task.title=s
    }
    rename(title(id))
    min.onclick=()=>{el.hidden=true;focusTop()}
    close.onclick=()=>{el.querySelector('.inside').dispose?.();windows.delete(id);el.remove();task.remove();focusTop()}
    max.onclick=()=>{
      const large=el.classList.toggle('max')
      max.title=large?'Восстановить':'Развернуть'
      max.textContent=large?'❐':'□'
      fit(w)
    }
    task.onclick=()=>active===w&&!el.hidden?min.click():show(w)
    bar.ondblclick=e=>{if(!e.target.closest('button'))max.click()}
    el.onpointerdown=e=>{
      focus(w)
      const resize=e.target.classList.contains('grip')
      if(e.button!==0||el.classList.contains('max')||e.target.closest('button')||(!resize&&!bar.contains(e.target)))return
      e.preventDefault()
      const x=e.clientX,y=e.clientY,left=el.offsetLeft,top=el.offsetTop,width=el.offsetWidth,height=el.offsetHeight
      const grip=resize?e.target:bar
      grip.setPointerCapture(e.pointerId)
      grip.onpointermove=p=>{
        if(resize){
          el.style.width=clamp(width+p.clientX-x,240,work.clientWidth-left)+'px'
          el.style.height=clamp(height+p.clientY-y,156,work.clientHeight-top)+'px'
        }else{
          el.style.left=clamp(left+p.clientX-x,0,work.clientWidth-width)+'px'
          el.style.top=clamp(top+p.clientY-y,0,work.clientHeight-height)+'px'
        }
      }
      grip.onlostpointercapture=()=>{grip.onpointermove=null}
    }
    show(w)
    startApp(id,el.querySelector('.inside'),{launch,rename,wall:api.wall,
      get note(){return api.note},set note(s){api.note=s}},pic)
  }
  function layout(){if(!host.hidden)windows.forEach(fit)}
  window.addEventListener('resize',layout)
  function photo(n){slide=(n+photos.length)%photos.length;$('#slide').src=photos[slide]}
  $('#prev').onclick=()=>photo(slide-1)
  $('#next').onclick=()=>photo(slide+1)
  const dial=$('#dial').getContext('2d')
  function tick(){
    const now=new Date(),h=now.getHours(),m=now.getMinutes(),s=now.getSeconds()
    if(s%15===0)photo(slide+1)
    $('time').textContent=now.toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'})
    $('time').title=now.toLocaleDateString('ru-RU',{dateStyle:'long'})
    dial.setTransform(2,0,0,2,126,126)
    function circle(r,color){dial.fillStyle=color;dial.beginPath();dial.arc(0,0,r,0,2*Math.PI);dial.fill()}
    const g=dial.createLinearGradient(0,-62,0,62)
    g.addColorStop(0,'#545259');g.addColorStop(.4,'#10100f');g.addColorStop(1,'#443933')
    circle(62,g);circle(56,'#15171a');circle(54,'#fcf9eb')
    dial.save()
    for(let i=0;i<60;i++){
      dial.rotate(Math.PI/30);dial.fillStyle='#322822'
      dial.fillRect(-.65,-53,1.3,i%5?2:4)
    }
    dial.restore()
    dial.fillStyle='#24201a'
    dial.font='bold 14px Georgia';dial.textAlign='center';dial.textBaseline='middle'
    for(let i=1;i<=12;i++)dial.fillText(i,42*Math.sin(i*Math.PI/6),-42*Math.cos(i*Math.PI/6)+.5)
    for(const [a,w,len,col] of [[(h+m/60)/12,4,30,'#171819'],[m/60,2.4,44,'#161719'],[s/60,.8,46,'#a6321c']]){
      dial.save();dial.rotate(a*Math.PI*2);dial.fillStyle=col;dial.fillRect(-w/2,-len,w,len+7);dial.restore()
    }
    circle(3,'#16181a')
  }
  return {
    dismiss,
    show(){
      host.hidden=false;screen.focus()
      drawForecast($('#forecast'))
      const forecast=windows.get('weather')?.el.querySelector('canvas')
      if(forecast)drawForecast(forecast)
      photo(slide);tick();layout()
      interval=setInterval(tick,1000)
      const hint=document.createElement('div')
      hint.id='exitHint';hint.textContent='Esc — вернуться к прогулке'
      hint.onanimationend=()=>hint.remove()
      screen.append(hint)
    },
    hide(){
      dismiss()
      $('#exitHint')?.remove()
      clearInterval(interval)
      host.hidden=true
    }
  }
}
