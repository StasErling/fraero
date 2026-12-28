import * as T from 'three'
import aurora from './terminal/aurora.js'
import album from './terminal/album.js'

// Local preview switch. No system access or persistent settings.
export const vistaEnabled={value:true}
// Share the chosen background with the physical display. Its texture only
// needs repainting when the image finishes loading or the clock advances.
export const vistaWallpaper=new Image()

// A 4:3 desktop painted at native resolution. Leave the weather gadget to
// the terminal shader so the scene still has one draw per display.
export function desktop(){
  const canvas=document.createElement('canvas')
  canvas.width=768;canvas.height=576
  const g=canvas.getContext('2d')
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  const tau=Math.PI*2
  function gradient(y,h,...colors){
    const fill=g.createLinearGradient(0,y,0,y+h)
    colors.forEach((c,i)=>fill.addColorStop(i/(colors.length-1),c))
    return fill
  }
  function box(x,y,w,h,r,c,outline){
    g.beginPath();g.roundRect(x,y,w,h,r)
    g.fillStyle=c;g.fill()
    if(outline){g.strokeStyle=outline;g.stroke()}
  }
  function disc(x,y,r,c){
    g.beginPath();g.arc(x,y,r,0,tau)
    g.fillStyle=c;g.fill()
  }
  function text(s,x,y,size,color='#fff'){
    g.font=size+'px "Segoe UI",sans-serif'
    g.fillStyle=color;g.textAlign='center'
    g.fillText(s,x,y)
  }
  function shadow(blur){
    g.shadowColor='#002036cc';g.shadowBlur=blur;g.shadowOffsetY=blur?2:0
  }
  function flag(x,y,width){
    g.save()
    g.translate(x,y)
    g.scale(width/100,width/100)
    g.transform(1,.08,-.21,1,0,0)
    for(const [i,colors] of [['#fff5b4','#ec410e','#bf2908'],['#edff91','#8bd717','#529706'],
      ['#b2f6ff','#00a1ff','#005cc6'],['#fff59d','#ffc513','#f18608']].entries()){
      g.save();g.translate((i%2)*52-50,i<2?-43:2)
      const curve=i%2?'M0 5 Q26 16 48 0 V40 Q26 56 0 45 Z':'M0 10 Q22 -6 48 4 V44 Q22 34 0 50 Z'
      g.fillStyle=gradient(0,48,...colors);g.fill(new Path2D(curve))
      g.restore()
    }
    g.restore()
  }

  function computer(x,y,k){
    g.save();g.translate(x,y);g.scale(k,k)
    box(-6,11,12,10,1,'#bdc9cb')
    box(-16,18,32,4,2,'#f8feff')
    box(-23,-19,46,34,3,'#18273a','#dde6ff')
    box(-20,-16,40,27,1,gradient(-16,27,'#0e478c','#1dc3ed','#7cd74e'))
    g.restore()
  }
  const picture=new Image()
  function paint(image){
    if(image){
      // Center-crop widescreen photographs to the monitor's 4:3 aspect.
      const scale=Math.max(canvas.width/image.naturalWidth,canvas.height/image.naturalHeight)
      const w=image.naturalWidth*scale,h=image.naturalHeight*scale
      g.drawImage(image,(canvas.width-w)/2,(canvas.height-h)/2,w,h)
    }else box(0,0,768,576,0,gradient(0,576,'#004962','#019c95','#98cb55'))
    shadow(3)
    computer(54,48,1)
    text('Компьютер',54,91,14)
    box(37,118,34,36,6,gradient(118,36,'#9ccedd','#f7ffff','#abd5ec'),'#fff')
    box(35,116,38,7,3,'#e1faff','#fff')
    text('♻',54,147,23,'#158e4c')
    text('Корзина',54,174,14)
    shadow(0)
    // Windows Sidebar, clock bezel and glass weather frame.
    box(611,0,157,539,0,gradient(0,539,'#00112475','#0421433a','#0d254972'),'#cefcff5a')
    text('+   ‹   ›',700,22,18)
    for(const y of [167,289])box(620,y,142,107,7,'#102b44bf','#ebffffcd')
    if(picture.naturalWidth)g.drawImage(picture,100,0,600,450,623,170,136,101)
    // Smoked taskbar and quick launch icons.
    box(0,536,768,40,0,gradient(536,40,'#526273','#303949','#0b172b','#172641'),'#cce8f9')
    box(0,537,768,16,0,'#e4faff20')
    shadow(4)
    disc(39,552,22,'#acddff')
    disc(39,552,21,gradient(531,42,'#71d2ff','#0474c1','#063569','#1ee6ff'))
    shadow(0);flag(39,551,24)
    computer(86,555,.49)
    box(114,546,22,16,2,gradient(546,16,'#ffecaa','#f1a424'),'#ffe8a6')
    box(116,550,22,13,2,gradient(550,13,'#fff8cd','#ffc53f'))
    disc(162,555,11,'#81defe');disc(162,555,9,'#fe8c18')
    g.fillStyle='white';g.fill(new Path2D('M159 549 L168 555 L159 561Z'))
    text('RU',594,561,14)
    computer(627,554,.39)
    g.fillStyle='#f7fcff';g.fill(new Path2D('M649 552 h4 l6 -5 v16 l-6 -5 h-4 Z'))
    for(const r of [5,8]){
      g.beginPath();g.arc(659,555,r,-1,1);g.strokeStyle='#efffff';g.stroke()
    }
    minute=-1
    update()
  }
  // Only redraw the clock and tray on a minute boundary, while visible.
  let minute=-1
  function update(){
    const now=Math.floor(Date.now()/60000)
    if(now===minute)return
    minute=now
    const date=new Date(now*60000),h=date.getHours(),m=date.getMinutes()
    disc(690,93,61,'#132634')
    disc(690,93,60,gradient(33,120,'#514f54','#272320','#413b36'))
    disc(690,93,56,'#243348')
    disc(690,93,53,gradient(40,106,'#efe9d8','#fffdf4','#eee7d7'))
    g.save();g.translate(690,93)
    for(let i=0;i<60;i++){
      g.rotate(tau/60)
      g.fillStyle=i%5?'#85939c':'#283646'
      g.fillRect(i%5?-.6:-1.6,-50,i%5?1.2:3.2,i%5?3:7)
    }
    for(let i=1;i<=12;i++)text(i,40*Math.sin(i*tau/12),-40*Math.cos(i*tau/12)+5,14,'#16191d')
    for(const [a,w,len] of [[(h+m/60)/12,5,29],[m/60,3,41]]){
      g.save();g.rotate(a*tau);box(-w/2,-len,w,len+6,2,'#142234');g.restore()
    }
    disc(0,0,4,'#db6710')
    g.restore()
    box(678,541,68,29,4,gradient(541,29,'#37465c','#132137'))
    text(String(h).padStart(2,'0')+':'+String(m).padStart(2,'0'),712,561,16)
    map.needsUpdate=true
  }
  paint()
  const image=vistaWallpaper
  image.onload=()=>paint(image)
  picture.onload=()=>{if(image.naturalWidth)paint(image)}
  picture.src=album[0]
  image.src=aurora
  return {map,update}
}
