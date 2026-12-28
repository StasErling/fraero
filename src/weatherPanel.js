import * as T from 'three'
import { climates, climateLabel, weatherDisplay, mood } from './climate.js'
import { time } from './light.js'
import { desktop, vistaEnabled } from './vista.js'

// Temperatures are part of the simulated weather under the dome.
const skies={
  day:[27,'#005ccb','#34d8ff','#d5fff9'],
  rain:[18,'#0e245b','#487fab','#bbdded'],
  clear:[23,'#0567b2','#1dc3cc','#fffecc'],
  sunset:[24,'#3253b5','#ee8994','#ffdc7f'],
  night:[19,'#051752','#164490','#2593c2'],
  dawn:[20,'#514cbe','#ff97aa','#ffeda3']
}

function paint(ctx,id){
  const [degree,top,mid,bottom]=skies[id]
  function fill(style){ctx.fillStyle=style;ctx.fill()}
  function disc(x,y,r,style){
    ctx.beginPath()
    ctx.arc(x,y,r,0,Math.PI*2)
    fill(style)
  }
  function gradient(y,h,...colors){
    const g=ctx.createLinearGradient(0,y,0,y+h)
    colors.forEach((c,i)=>g.addColorStop(i/(colors.length-1),c))
    return g
  }
  ctx.fillStyle=gradient(0,320,top,mid,bottom)
  ctx.fillRect(0,0,512,384)
  if(id==='night'){
    for(let i=1;i<34;i++)disc(i*139%497,32+i*43%219,i%3*.7+.4,'#ffffffe0')
  }
  // An enamel sun, moon and stacked clouds in the same palette as the sky.
  const rain=id==='rain',night=id==='night',cloud=rain||id==='clear'
  const x=cloud?372:398,y=cloud?127:153
  if(!rain){
    const glow=ctx.createRadialGradient(x,y,28,x,y,109)
    glow.addColorStop(0,night?'#9dfbff94':'#fff895ed')
    glow.addColorStop(1,'#ffffff00')
    disc(x,y,109,glow)
    disc(x,y,53,night?'#f4fcff':gradient(y-53,108,'#fffef1','#ffef54','#ffa812'))
    if(night){
      disc(x+18,y-13,45,'#194187')
      disc(x+48,y+4,4,'white')
    }
  }
  if(cloud){
    const shade=gradient(127,74,'#ffffff','#f6ffff','#8fcbef')
    for(const [cx,cy,r] of [[359,172,26],[395,156,40],[431,171,29],[393,178,22]])disc(cx,cy,r,shade)
    if(rain)for(let i=0;i<5;i++){
      ctx.strokeStyle='#c2fbff';ctx.lineWidth=6;ctx.lineCap='round'
      ctx.beginPath();ctx.moveTo(359+20*i,211);ctx.lineTo(351+20*i,230);ctx.stroke()
    }
  }
  ctx.beginPath();ctx.moveTo(0,267);ctx.bezierCurveTo(176,216,233,355,512,221)
  ctx.lineTo(512,384);ctx.lineTo(0,384)
  fill(gradient(240,118,night||rain?'#4c93aa':'#bcf351','#008995'))
  ctx.beginPath();ctx.moveTo(0,245);ctx.bezierCurveTo(191,366,383,225,512,279)
  ctx.lineTo(512,384);ctx.lineTo(0,384)
  fill(gradient(262,123,'#a8feff','#039fd6','#044a9c'))
  ctx.beginPath();ctx.moveTo(0,257);ctx.quadraticCurveTo(250,360,512,261)
  ctx.lineTo(512,384);ctx.lineTo(0,384);fill('#0036784f')
  ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(512,0);ctx.lineTo(512,53)
  ctx.quadraticCurveTo(358,122,0,90);fill('#efffff20')
  ctx.fillStyle='#fff'
  ctx.font='600 25px Segoe UI, sans-serif'
  ctx.fillText('F R A E R O',39,52)
  for(let i=0;i<4;i++)ctx.fillRect(429+i*10,50-i*5-6,6,i*5+6)
  ctx.shadowColor='#003575bd';ctx.shadowBlur=6;ctx.shadowOffsetY=3
  ctx.font='500 108px Segoe UI, sans-serif'
  ctx.fillText(degree+'°',34,177)
  ctx.font='500 34px Segoe UI, sans-serif'
  ctx.fillText(climateLabel(id),41,226)
  ctx.font='600 21px Segoe UI, sans-serif'
  ctx.fillText('Под куполом',40,348)
  ctx.fillText('°C',447,348)
}

let weatherAtlas
export function drawForecast(canvas){
  const w=weatherDisplay.value
  const i=w.z<.5?w.x:w.y
  canvas.getContext('2d').drawImage(weatherAtlas,512*(i%3),384*Math.floor(i/3),512,384,0,0,canvas.width,canvas.height)
}

export function weatherPanel(){
  // Six static illustrations, one texture upload for every screen combined.
  const atlas=document.createElement('canvas')
  weatherAtlas=atlas
  atlas.width=1536;atlas.height=768
  const ctx=atlas.getContext('2d')
  climates.forEach((id,i)=>{
    ctx.save()
    ctx.translate(512*(i%3),384*Math.floor(i/3))
    ctx.beginPath();ctx.rect(0,0,512,384);ctx.clip()
    paint(ctx,id)
    ctx.restore()
  })
  const map=new T.CanvasTexture(atlas)
  map.colorSpace=T.SRGBColorSpace
  const vista=desktop()
  const options={
    vertexShader:`
      varying vec2 st;
      void main(){
        st=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 st;
      uniform sampler2D atlas;
      uniform sampler2D wallpaper;
      uniform bool showDesktop;
      uniform vec3 weather;
      uniform vec4 mood;
      uniform float clock;
      vec3 panel(float i,vec2 uv){
        vec2 tile=vec2(mod(i,3.),1.-floor(i/3.));
        return texture2D(atlas,(tile+uv*.98+.01)/vec2(3.,2.)).rgb;
      }
      void main(){
        // The small Sidebar gadget reuses the live weather illustration.
        vec2 uv=st;
        if(showDesktop){
          vec2 pixel=vec2(st.x,1.-st.y)*vec2(768.,576.);
          uv=(pixel-vec2(623.,292.))/vec2(136.,101.);
          uv.y=1.-uv.y;
          if(any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.)))){
            gl_FragColor=vec4(texture2D(wallpaper,st).rgb*(.69+.38*mood.x),1.);
            #include <colorspace_fragment>
            return;
          }
        }
        // A passing wave replaces the forecast. A full crossfade would
        // superimpose the two labels during the minute-long weather changes.
        float waterline=1.12*smoothstep(.43,.57,weather.z)-.06+.018*sin(uv.x*8.-clock);
        float fade=smoothstep(uv.y-.018,uv.y+.018,waterline);
        vec3 c=mix(panel(weather.x,uv),panel(weather.y,uv),fade);
        for(int i=0;i<9;i++){
          float k=float(i);
          float t=fract(clock*(.050+.002*k)+.385*k);
          vec2 pos=vec2(.06+fract(k*.39)*.9+.023*sin(t*9.+k),t*1.28-.14);
          float size=.028+.066*fract(k*.62);
          vec2 p=(uv-pos)*vec2(1.333,1.)/size;
          float d=length(p);
          float edge=1.-smoothstep(.0,.081,abs(d-.94));
          float gloss=1.-smoothstep(.04,.25,length(p-vec2(-.39,.51)));
          c+=vec3(.62,.95,1.)*(edge*.41+gloss*.71+.055*(1.-smoothstep(.64,1.,d)));
        }
        gl_FragColor=vec4(c*(.66+.48*mood.x),1.);
        #include <colorspace_fragment>
      }`
  }
  const uniforms={atlas:{value:map},wallpaper:{value:vista.map},clock:time,weather:weatherDisplay,mood}
  const screen=new T.ShaderMaterial({...options,uniforms:{...uniforms,showDesktop:{value:false}}})
  const poolScreen=new T.ShaderMaterial({...options,uniforms:{...uniforms,showDesktop:vistaEnabled}})
  poolScreen.onBeforeRender=()=>{if(vistaEnabled.value)vista.update()}
  return {screen,poolScreen}
}
