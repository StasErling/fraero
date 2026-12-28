import {player} from './player.js'
import {shots,download} from '../shots.js'
import { icon } from './icons.js'
import wallpaper from './aurora.js'
import album from './album.js'
import { drawForecast } from '../weatherPanel.js'

export const apps={
  player:['Проигрыватель','player',555,404],
  browser:['Internet Explorer','browser'],welcome:['Центр начальной настройки','welcome'],
  computer:['Компьютер','computer'],disk:['Локальный диск (C:)','disk'],
  user:['Гость','user'],docs:['Документы','folder'],pictures:['Изображения','pictures'],
  shots:['Мои снимки','pictures'],bin:['Корзина','bin'],network:['Сеть','network'],settings:['Панель управления','settings'],
  notes:['Блокнот','notes',491,345],calc:['Калькулятор','calc',275,291],
  paint:['Paint','paint',598,434],photo:['Фотоальбом Windows','photo',611,430],
  help:['Справка и поддержка','help',457,305],weather:['Погода','network',358,320],
  calendar:['Дата и время','settings',306,249]
}
export const title=id=>apps[id][0]
export const glyph=(id,size)=>icon(apps[id][1],size)
export const photos=[...album,wallpaper]
const photoNames=['Бассейн','Закат','Аквариум','Aurora']
const photoUrl=i=>photos[i]??shots[i-photos.length]?.url
const photoName=i=>i<photos.length?photoNames[i]+'.jpg':shots[i-photos.length].name
const folders={computer:['disk'],disk:['user','docs','pictures'],user:['docs','pictures','notes'],
  docs:['notes','help'],pictures:['shots',...photos.map((_,i)=>'image-'+i)],
  get shots(){return shots.map((_,i)=>'image-'+(i+photos.length)).reverse()},bin:[],network:['browser']}
const cmd=(id,label)=>'<button class="cmd" data-do="'+id+'">'+label+'</button>'
const push=(id,label)=>'<button class="push" data-do="'+id+'">'+label+'</button>'
const row=id=>'<button class="row" data-app="'+id+'">'+glyph(id,18)+title(id)+'</button>'

function explorer(root,initial,api){
  const history=[initial]
  let index=0
  root.innerHTML='<div class="address"><button class="arrow" title="Назад">←</button><button class="arrow" title="Вперёд">→</button><div class="crumb"></div><input type="search" placeholder="Поиск" aria-label="Поиск в папке"></div>'+
    '<div class="tools">'+cmd('sort','Упорядочить ▾')+cmd('layout','Виды ▾')+cmd('panel','Панель управления')+'</div>'+
    '<div class="explorer"><aside class="tree"><strong>Избранные ссылки</strong>'+['user','docs','pictures','computer','network','bin'].map(row).join('')+'</aside><div class="files"></div></div><div class="details"></div>'
  const $=s=>root.querySelector(s),back=$('[title="Назад"]'),forward=$('[title="Вперёд"]')
  const search=$('input')
  let list=false,sorted=false
  function redraw(){
    const id=history[index]
    back.disabled=index===0
    forward.disabled=index===history.length-1
    api.rename(title(id))
    $('.crumb').innerHTML=glyph(id,16)+'　›　'+(id==='computer'?'':cmd('home','Компьютер')+' › ')+title(id)
    const name=key=>key.startsWith('image-')?photoName(Number(key.slice(6))):title(key)
    const items=folders[id].filter(key=>name(key).toLowerCase().includes(search.value.trim().toLowerCase()))
    if(sorted)items.sort((a,b)=>name(a).localeCompare(name(b),'ru'))
    const contents=items.map(key=>{
      const photo=key.startsWith('image-'),image=photo?Number(key.slice(6)):0
      const info=key==='disk'?'<div class="meter"><div></div></div><small>54,4 ГБ свободно из 80 ГБ</small>':''
      const pic=photo?'<img alt="" src="'+photoUrl(image)+'">':glyph(key,list?22:43)
      return '<button class="'+(list?'row':'choice')+'" data-app="'+(photo?'photo':key)+'" data-pic="'+image+'">'+pic+'<span>'+name(key)+info+'</span></button>'
    }).join('')
    $('.files').innerHTML='<div class="section">'+(id==='computer'?'Жесткие диски':title(id))+' ('+items.length+')</div>'+
      (contents||(search.value?'Нет результатов поиска':'Папка пуста.'))
    $('.details').innerHTML=glyph(id,38)+'<span>'+title(id)+'<br>Элементов в папке · '+items.length+(id==='shots'?' · Последние 8 кадров до перезагрузки':'')+'</span>'
  }
  function visit(key){
    history.splice(++index,history.length,key)
    search.value=''
    redraw()
  }
  back.onclick=()=>{index--;search.value='';redraw()}
  forward.onclick=()=>{index++;search.value='';redraw()}
  root.refreshShots=()=>{if(history[index]==='shots')redraw()}
  search.oninput=redraw
  redraw()
  root.onclick=e=>{
    const b=e.target.closest('button')
    if(!b)return
    const {app,do:action,pic}=b.dataset
    if(app){
      e.stopPropagation()
      if(folders[app])visit(app)
      else api.launch(app,Number(pic)||0)
    }
    if(action==='sort'){sorted=!sorted;redraw()}
    if(action==='layout'){list=!list;redraw()}
    if(action==='home')visit('computer')
    if(action==='panel')api.launch('settings')
  }
}

function calculator(root){
  const keys=['←','CE','C','÷','7','8','9','×','4','5','6','−','1','2','3','+','±','0',',','=']
  root.innerHTML='<output class="result"></output><div class="keys">'+keys.map(k=>'<button>'+k+'</button>').join('')+'</div>'
  const result=root.querySelector('output')
  let input='0',prev=0,op='',reset=false
  function key(k){
    if(k==='C'||input==='Ошибка'){input='0';op='';prev=0;reset=false}
    else if(k==='CE')input='0'
    else if(k==='←')input=input.slice(0,-1).replace(/^-$|^$/,'0')
    else if(k==='±')input=String(-Number(input))
    else if(k===','){
      if(reset)input='0'
      if(!input.includes('.'))input+='.'
      reset=false
    }else if(/^[0-9]$/.test(k)){
      if(input==='0'||reset)input=''
      if(input.length<14)input+=k
      reset=false
    }else if(['÷','×','−','+','='].includes(k)){
      const n=Number(input)
      if(op&&!reset){
        const x={'+':prev+n,'−':prev-n,'×':prev*n,'÷':prev/n}[op]
        input=Number.isFinite(x)?String(Number(x.toPrecision(12))):'Ошибка'
      }
      prev=Number(input);op=k==='='?'':k;reset=true
    }
    result.textContent=input.replace('.',',')
  }
  key('C')
  root.onclick=e=>{if(e.target.matches('button'))key(e.target.textContent)}
  root.parentElement.onkeydown=e=>{
    const k=({Enter:'=',Backspace:'←','/':'÷','*':'×','-':'−','.':','})[e.key]||e.key
    if(keys.includes(k)){e.preventDefault();key(k)}
  }
}

function paint(root){
  const colors=['#101010','#fff','#878787','#e53421','#ff7e00','#ffcf00','#7bbe0e','#008040','#0492dc','#1c418b','#793e93','#fc8fc1']
  root.innerHTML='<div class="paintbar">'+colors.map(c=>'<button class="swatch" style="background:'+c+'" aria-label="'+c+'"></button>').join('')+
    cmd('undo','Отменить')+cmd('clear','Очистить')+'</div><div class="drawing"><canvas width="810" height="510"></canvas></div>'
  const canvas=root.querySelector('canvas'),g=canvas.getContext('2d',{willReadFrequently:true})
  const swatches=[...root.querySelectorAll('.swatch')]
  let undo,draw=false
  swatches.forEach(b=>b.onclick=()=>{
    for(const s of swatches)s.setAttribute('aria-pressed',String(s===b))
    g.strokeStyle=b.style.background
  })
  swatches[0].click()
  function point(e){
    const r=canvas.getBoundingClientRect()
    return [(e.clientX-r.left)*canvas.width/r.width,(e.clientY-r.top)*canvas.height/r.height]
  }
  canvas.onpointerdown=e=>{
    canvas.setPointerCapture(e.pointerId);draw=true
    undo=g.getImageData(0,0,canvas.width,canvas.height)
    g.lineWidth=5;g.lineCap=g.lineJoin='round'
    g.beginPath();g.moveTo(...point(e));g.lineTo(...point(e));g.stroke()
  }
  canvas.onpointermove=e=>{if(draw){g.lineTo(...point(e));g.stroke()}}
  canvas.onlostpointercapture=()=>{draw=false}
  root.querySelector('[data-do=clear]').onclick=()=>{
    undo=g.getImageData(0,0,canvas.width,canvas.height)
    g.clearRect(0,0,canvas.width,canvas.height)
  }
  root.querySelector('[data-do=undo]').onclick=()=>{if(undo)g.putImageData(undo,0,0)}
}

export function startApp(id,root,api,pic){
  if(id==='player')return player(root)
  if(folders[id])return explorer(root,id,api)
  if(id==='calc')return calculator(root)
  if(id==='paint')return paint(root)
  if(id==='notes'){
    root.innerHTML='<div class="menuline">'+cmd('new','Создать')+cmd('date','Время и дата')+cmd('all','Выделить всё')+cmd('wrap','Перенос по словам')+'</div><textarea class="notes" spellcheck="false" aria-label="Блокнот"></textarea><div class="status">Черновик хранится до обновления страницы</div>'
    const edit=root.querySelector('textarea')
    edit.value=api.note
    edit.oninput=()=>{api.note=edit.value}
    root.onclick=e=>{
      switch(e.target.dataset.do){
        case 'date':edit.setRangeText(new Date().toLocaleString('ru-RU'),edit.selectionStart,edit.selectionEnd,'end');edit.oninput();break
        case 'all':edit.select();break
        case 'new':edit.value=api.note='';break
        case 'wrap':edit.wrap=edit.wrap==='off'?'soft':'off';break
      }
      edit.focus()
    }
    edit.focus()
    return
  }
  if(id==='photo'){
    root.innerHTML='<img class="viewer" alt="Изображение"><div class="actions">'+push('prev','◀')+push('wall','Фоновый рисунок рабочего стола')+push('export','Сохранить PNG')+push('next','▶')+'</div>'
    root.select=n=>{
      const count=photos.length+shots.length
      pic=(n+count)%count
      root.querySelector('[data-do=export]').hidden=pic<photos.length
      root.querySelector('img').src=photoUrl(pic)
      api.rename(photoName(pic)+' — '+title(id))
    }
    root.onclick=e=>{
      if(e.target.dataset.do==='prev')root.select(pic-1)
      if(e.target.dataset.do==='next')root.select(pic+1)
      if(e.target.dataset.do==='wall')api.wall(photoUrl(pic))
      if(e.target.dataset.do==='export'&&pic>=photos.length)download(photoUrl(pic),photoName(pic))
    }
    root.refreshShots=()=>{
      if(pic<photos.length)return
      const url=root.querySelector('img').src
      const index=shots.findIndex(p=>p.url===url)
      root.select(photos.length+(index<0?shots.length-1:index))
    }
    root.select(pic)
    return
  }
  if(id==='weather'){
    const c=document.createElement('canvas')
    c.width=512;c.height=384;c.style.cssText='width:100%;height:100%;object-fit:contain;background:#004478'
    drawForecast(c);root.append(c)
    return
  }
  if(id==='calendar'){
    const now=new Date()
    root.innerHTML='<div class="content" style="text-align:center"><h2>'+now.toLocaleDateString('ru-RU',{month:'long',year:'numeric'})+'</h2><div style="font-size:60px;color:#c04814">'+now.getDate()+'</div>'+now.toLocaleDateString('ru-RU',{weekday:'long'})+'</div>'
    return
  }
  const header='<div class="banner" style="background-image:url('+wallpaper+')">'+icon('flag',46)+' Windows Vista</div>'
  if(id==='settings'){
    root.innerHTML='<div class="content"><h2>Оформление и персонализация</h2>'+row('pictures')+
      '<p>Откройте фотографию в альбоме, чтобы установить её на рабочий стол.</p>'+push('restore','Вернуть обои Aurora')+'<hr>'+row('calendar')+row('weather')+row('help')+'</div>'
    root.querySelector('[data-do=restore]').onclick=()=>api.wall(wallpaper)
  }else if(id==='help'){
    root.innerHTML='<div class="content"><h2>Работа с компьютером</h2>Дважды щёлкните значок на рабочем столе или выберите программу в меню «Пуск».<p>Потяните за заголовок, чтобы передвинуть окно. Двойной щелчок разворачивает его. Размер меняется за нижний правый угол.</p><p>Чтобы вернуться к бассейну, нажмите Esc. Рабочий стол и черновик сохранятся до перезагрузки игры.</p></div>'
  }else{
    const browser=id==='browser'
    root.innerHTML=(browser?'<div class="address"><div class="crumb"> '+glyph('browser',16)+'　fraero://home</div></div>':'')+header+
      '<div class="content"><h2>'+(browser?'Fraero · Под куполом':'Начало работы с Windows')+'</h2>'+
      (browser?'<p>От бассейна пройдите влево за пальмы. В изогнутой стене спрятаны два круглых аквариума.</p>'+row('weather')+row('pictures')+row('help'):
      row('computer')+row('settings')+row('photo')+row('help'))+'</div>'
  }
}
