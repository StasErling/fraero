import * as T from 'three'

// One atlas for the entire garden. Paint once at load time, including the
// fine leaflets, ribs and translucent margins that are too small to model.
export const columns=4, rows=2
export function atlas(){
  let seed=812
  const rnd=()=>((seed=Math.imul(seed,48271)>>>0)/4294967296)
  const c=document.createElement('canvas')
  c.width=columns*512
  c.height=rows*512
  const g=c.getContext('2d')
  const {sin,cos,PI}=Math
  function tile(id,paint){
    g.save()
    g.translate(id%columns*512+6,Math.floor(id/columns)*512+6)
    g.scale(500/512,500/512)
    g.beginPath()
    g.rect(0,0,512,512)
    g.clip()
    paint()
    g.restore()
  }
  function ink(color,w){
    g.strokeStyle=color
    g.lineWidth=w
    g.stroke()
  }
  function vein(x,y,cx,cy,tx,ty,w,col){
    g.beginPath()
    g.moveTo(x,y)
    g.quadraticCurveTo(cx,cy,tx,ty)
    ink(col,w)
  }
  function gradient(x,y,tx,ty,stops){
    const fill=g.createLinearGradient(x,y,tx,ty)
    for(const [t,col] of stops)fill.addColorStop(t,col)
    return fill
  }
  const hsl=(h,l,s=62)=>'hsl('+h+','+s+'%,'+l+'%)'
  // Paired laminae with a curved midrib, used at several different scales.
  function blade(x,y,dx,dy,w,bend,h,l,striped=false){
    const d=Math.hypot(dx,dy)
    g.save()
    g.translate(x,y)
    g.rotate(Math.atan2(dy,dx))
    for(const s of [-1,1]){
      g.beginPath()
      g.moveTo(0,0)
      g.quadraticCurveTo(d*.5,bend,d,0)
      g.bezierCurveTo(d*.58,bend*.67+s*w*.78,d*.12,bend*.55+s*w*1.6,0,0)
      const mid=l+4*s
      g.fillStyle=gradient(0,0,d,0,[[0,hsl(h+12,mid-10)],[.41,hsl(h,mid)],[.78,hsl(h-6,mid+4)],[1,hsl(h-15,mid+12)]])
      g.fill()
      if(striped){
        g.save()
        g.clip()
        ink('#e4f595b0',w*.27)
        g.restore()
      }
    }
    vein(0,0,d*.5,bend,d,0,Math.max(1,w*.078),'#e1f09a90')
    g.restore()
  }

  function broad(heart,split){
    const base=heart?397:451, size=base-8
    vein(256,512,249,440,256,base-6,11,'#548c32')
    vein(254,512,247,440,254,base-6,3,'#b8cb5b')
    for(const s of [-1,1]){
      g.save()
      g.translate(256,base)
      g.scale(s,1)
      g.beginPath()
      g.moveTo(0,0)
      if(heart){
        g.bezierCurveTo(95,197,269,39,213,-136)
        g.bezierCurveTo(169,-266,68,-258,0,-size)
      }else{
        g.bezierCurveTo(96,-10,242,-66,211,-219)
        g.bezierCurveTo(191,-344,70,-358,0,-size)
      }
      g.closePath()
      const h=heart?134:split?103:116,L=heart?31:39
      g.fillStyle=gradient(0,0,215,-245,[[0,hsl(h+15,L-10)],[.27,hsl(h,L-3+s*3)],
        [.43,hsl(h,L+5+s*4)],[.57,hsl(h-3,L+s*3)],[.85,hsl(h-13,L+8+s*5)],[1,hsl(h-20,L+16)]])
      g.fill()
      g.clip()
      ink('#d0f180bb',6)
      const n=heart?8:split?23:14
      for(let j=0;j<n;j++){
        const t=(j+rnd()*.32)/n,y=-size*t
        const reach=heart&&j<2?132-j*143:-54-96*t
        const cy=y+reach*.75
        vein(0,y+3,119,cy+9,245,y+reach,heart?12:6,'#004f3465')
        vein(0,y,119,cy,245,y+reach,heart?4:2.4,heart?'#c5ef92b4':'#d7f29376')
        for(let k=1;k<=8;k++){
          const a=y-size/n*k/9
          vein(0,a,119,a+reach*.75+sin(k*9)*3,245,a+reach,1.1,k%2?'#eeffb523':'#124e3122')
        }
        if((split&&rnd()<.59)||(!split&&rnd()<.07)){
          g.save()
          g.globalCompositeOperation='destination-out'
          g.beginPath()
          const x=split?33+rnd()*109:186
          g.moveTo(x,y+reach*x/213)
          g.quadraticCurveTo(197,y+reach,254,y+reach-29)
          g.lineTo(257,y+reach+3)
          g.fill()
          g.restore()
        }
      }
      g.restore()
    }
    g.beginPath()
    g.moveTo(250,base)
    g.lineTo(256,6)
    g.lineTo(262,base)
    g.fillStyle=heart?'#cbe79a':'#b8db6d'
    g.fill()
  }
  tile(0,()=>broad(false,false))
  tile(1,()=>{
    for(const s of [-1,1]){
      for(let i=0;i<32;i++){
        const t=(i+rnd()*.46)/32
        const spread=(.82+.18*rnd())*Math.pow(sin(PI*(t*.92+.04)),.66)
        const lift=Math.min(56+55*rnd()+29*t,451-412*t)
        blade(256,464-412*t,s*244*spread,-lift,6+rnd()*5,-s*(10+rnd()*48)*spread,
          99+rnd()*21,32+9*t+rnd()*12)
      }
    }
    g.fillStyle=gradient(0,508,0,7,[[0,'#637429'],[.46,'#b8ca5c'],[1,'#d7e892']])
    g.beginPath()
    g.moveTo(248,512)
    g.lineTo(256,7)
    g.lineTo(264,512)
    g.fill()
    blade(256,80,-7,-75,8,7,88,49)
  })
  tile(2,()=>{
    for(const s of [-1,1])for(let i=0;i<17;i++){
      const t=(i+rnd()*.34)/17
      const spread=sin(PI*(.29+.695*t))**.81
      const d=(194+rnd()*51)*spread
      blade(256,440-t*400,s*d,-(24+59*spread),spread*(15+rnd()*8),s*(16+rnd()*28)*spread,
        92+rnd()*19,32+15*t+rnd()*8)
    }
    vein(256,512,256,179,256,17,5,'#abc959')
    blade(256,62,-4,-57,10,6,89,51)
  })
  // A single pothos leaf. The root is at the centre of the bottom edge.
  tile(3,()=>{
    vein(256,512,254,469,256,387,12,'#8baa39')
    for(const dir of [-1,1]){
      g.save()
      g.translate(256,388)
      g.scale(dir,1)
      g.beginPath()
      g.moveTo(0,0)
      g.bezierCurveTo(51,131,232,89,222,-78)
      g.bezierCurveTo(214,-222,41,-269,0,-383)
      g.closePath()
      g.fillStyle=gradient(0,10,175,-235,[[0,'#2c7831'],[.27,dir>0?'#64b621':'#469829'],
        [.58,dir>0?'#93c72d':'#62b729'],[1,'#b7d952']])
      g.fill()
      g.clip()
      ink('#d4ef6a',6)
      for(let i=0;i<8;i++){
        const t=i/8,y=-i*41
        const reach=i===0?78:i===1?10:-49-68*t
        vein(0,y+3,98,reach+y+17,226,reach+y-48,9,'#0c561854')
        vein(0,y,98,reach+y+10,226,reach+y-48,4.2,'#dbed7b98')
      }
      g.restore()
    }
    vein(256,393,258,245,256,10,6,'#d7ea79')
  })
  tile(4,()=>broad(true,false))
  tile(5,()=>{
    // Peace lily spathes, each cupping a small yellow spadix.
    for(const [x,y,a] of [[121,249,-.49],[276,171,.32],[392,292,.7]]){
      vein(256,512,x+16,y+78,x,y,6,'#76a532')
      g.save()
      g.translate(x,y)
      g.rotate(a)
      g.beginPath()
      g.moveTo(0,3)
      g.bezierCurveTo(-92,-35,-16,-98,-8,-147)
      g.bezierCurveTo(42,-99,92,-4,0,3)
      g.fillStyle=gradient(-40,0,46,-45,[[0,'#badba4'],[.28,'#fffef2'],[.5,'#fcfff8'],[.62,'#deeabf'],[1,'#fffefe']])
      g.fill()
      g.lineCap='round'
      vein(1,-12,4,-35,-5,-69,11,'#d9aa36')
      vein(0,-12,2,-35,-6,-69,7,'#ffec83')
      g.restore()
    }
  })
  tile(6,()=>{
    for(let i=0;i<9;i++){
      const t=i/8
      blade(256,512,(t-.5)*454,-(242+226*sin(t*PI)+rnd()*39),
        18+18*rnd(),(t-.5)*310,84+rnd()*17,43+rnd()*10,true)
    }
  })
  tile(7,()=>broad(false,true))
  // Soft, irregular mottling breaks up the large glossy leaves up close.
  g.globalCompositeOperation='source-atop'
  for(const id of [0,3,4,7]){
    tile(id,()=>{
      for(let i=0;i<4700;i++){
        const x=512*rnd(),y=512*rnd()
        const r=.4+7*rnd()**5
        g.fillStyle=rnd()>.5?'#06451d14':'#def47718'
        g.beginPath()
        g.ellipse(x,y,r*1.6,r*.67,(x>256?-1:1)*.52,0,PI*2)
        g.fill()
      }
    })
  }
  const tex=new T.CanvasTexture(c)
  tex.colorSpace=T.SRGBColorSpace
  tex.anisotropy=2
  return tex
}
