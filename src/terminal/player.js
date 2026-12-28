import * as deck from '../stereo.js'

const clock=t=>Number.isFinite(t)?Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0'):'–:––'
export function player(root){
  root.innerHTML=`<div class="stereo">
    <div class="tools"><button class="cmd" data-file>Открыть файлы…</button>
      <button class="cmd" data-add>Добавить…</button><button class="cmd" data-clear>Очистить</button>
      <input type="file" multiple accept="audio/*" hidden>
    </div>
    <div class="tuner"><div>F R A E R O　 •　 S T E R E O</div>
      <strong></strong><span role="status"></span></div>
    <div class="playlist"></div>
    <div class="transport">
      <div class="timeline"><output></output><input type="range" aria-label="Позиция" step="0.1" min="0"><output></output></div>
      <div class="buttons"><button title="Предыдущая запись">◀︎◀︎</button>
      <button class="round"></button><button title="Следующая запись">▶︎▶︎</button>
      <label>Звук <input type="range" min="0" max="100" aria-label="Громкость плеера"></label></div>
    </div>
  </div>`
  const $=q=>root.querySelector(q)
  const picker=$('[type=file]'),list=$('.playlist'),seek=$('.timeline input'),level=$('label input')
  const [prev,toggle,next]=root.querySelectorAll('.buttons button')
  const [elapsed,duration]=root.querySelectorAll('output')
  let replace=false
  function choose(reset){
    replace=reset
    picker.value=''
    picker.click()
  }
  $('[data-file]').onclick=()=>choose(true)
  $('[data-add]').onclick=()=>choose(false)
  $('[data-clear]').onclick=deck.clear
  picker.onchange=()=>{
    if(!picker.files.length)return
    if(replace)deck.clear()
    deck.append(picker.files)
    picker.value=''
  }
  prev.onclick=()=>deck.select(deck.index-1)
  next.onclick=()=>deck.select(deck.index+1)
  toggle.onclick=deck.toggle
  seek.oninput=()=>{if(deck.media&&Number.isFinite(deck.media.duration))deck.media.currentTime=+seek.value}
  level.oninput=()=>deck.setVolume(+level.value)
  function volume(){level.value=deck.volume}
  function update(){
    const a=deck.media,paused=!a||a.paused
    toggle.title=paused?'Воспроизвести':'Пауза'
    toggle.textContent=paused?'▶':'Ⅱ'
    elapsed.textContent=clock(a?.currentTime||0)
    duration.textContent=clock(a?.duration)
    seek.disabled=!Number.isFinite(a?.duration)
    seek.max=seek.disabled?0:a.duration
    seek.value=a?.currentTime||0
    $('[role=status]').textContent=deck.problem||(!a?'Выберите аудиофайлы на своём устройстве':
      a.ended?'Конец списка':paused?'Пауза':a.readyState<3?'Загрузка…':'Воспроизведение')
  }
  function redraw(){
    const {queue,index}=deck
    $('strong').textContent=queue[index]?.name??'Проигрыватель'
    toggle.disabled=$('[data-clear]').disabled=!queue.length
    prev.disabled=next.disabled=queue.length<2
    list.replaceChildren()
    if(!queue.length)list.textContent='Список пуст. Файлы не загружаются в сеть. Список хранится до перезагрузки страницы.'
    queue.forEach(({name},i)=>{
      const row=document.createElement('div')
      const track=document.createElement('button'),remove=document.createElement('button')
      track.textContent=String(i+1).padStart(2,'0')+'　'+name
      track.title=name
      track.onclick=()=>deck.select(i,true)
      remove.textContent='×'
      remove.title='Убрать из списка'
      remove.onclick=()=>deck.remove(i)
      row.classList.toggle('current',i===index)
      row.append(track,remove)
      list.append(row)
    })
    list.querySelector('.current')?.scrollIntoView({block:'nearest'})
  }
  const controller=new AbortController()
  for(const [type,fn] of Object.entries({queue:redraw,update,volume})){
    deck.events.addEventListener(type,fn,{signal:controller.signal})
    fn()
  }
  root.dispose=()=>controller.abort()
}
