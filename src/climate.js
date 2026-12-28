import {Color,Vector3,Vector4,MathUtils} from 'three'

// Colours are blended in linear light. The static shadow projection stays put
// while the sky disc, direct light, pool reflections and lamps change together.
const rgb=(hex,power=1)=>new Color(hex).multiplyScalar(power)
const states={
  day:{
    label:'Бесконечное лето',hold:150,fade:60,
    horizon:new Color(.84,.98,1),high:new Color(.024,.39,.99),top:new Color(.015,.22,.85),
    cloud:new Color(.96,1,1),disc:new Color(1,.91,.73),altitude:41,
    direct:rgb(0xfff0ce,3.25),sky:rgb(0xe1f0ff,1.14),ground:rgb(0xb6dded,1.14),
    fog:rgb(0xcdeefa),density:.008,lamp:rgb(0xfff9eb,2.6),
    light:1,warm:0,rain:0,wet:0,night:0
  },
  rain:{
    label:'Ливень',hold:88,fade:55,
    horizon:rgb(0x9caec2),high:rgb(0x3c536c),top:rgb(0x243b59),
    cloud:rgb(0x798fa6),disc:rgb(0xffe6c6,0),altitude:35,
    direct:rgb(0xa6c8ee,.13),sky:rgb(0xbad6ff,.7),ground:rgb(0xffc399,.78),
    fog:rgb(0x8faac2),density:.014,lamp:rgb(0xffb762,2.6),
    light:0,warm:.89,rain:1,wet:1,night:0
  },
  clear:{
    label:'После дождя',hold:100,fade:70,
    horizon:rgb(0xe0fffa),high:rgb(0x43c1ec),top:rgb(0x2785dd),
    cloud:rgb(0xfff9eb),disc:rgb(0xffefb5,1.15),altitude:36,
    direct:rgb(0xfff1c5,2.94),sky:rgb(0xcbf9ff,1.34),ground:rgb(0x98ecd9,1.16),
    fog:rgb(0xc1f7f6),density:.011,lamp:rgb(0xffeed9,2.45),
    light:1.13,warm:.08,rain:0,wet:.72,night:0
  },
  sunset:{
    label:'Золотой час',hold:105,fade:75,
    horizon:rgb(0xffb369),high:rgb(0xf38991),top:rgb(0x726ab7),
    cloud:rgb(0xffbc8e),disc:rgb(0xff9f49,1.22),altitude:12,
    direct:rgb(0xffa151,2.65),sky:rgb(0xffc4c6,.89),ground:rgb(0xe1a5b7,.83),
    fog:rgb(0xffc090),density:.0105,lamp:rgb(0xffd790,2.65),
    light:.74,warm:.56,rain:0,wet:0,night:0
  },
  night:{
    label:'Ночь',hold:105,fade:80,
    horizon:rgb(0x304679),high:rgb(0x0e1e4f),top:rgb(0x080f31),
    cloud:rgb(0x233d68),disc:rgb(0xffc692,0),altitude:0,
    direct:rgb(0x81b0ff,.34),sky:rgb(0x92b5ff,.32),ground:rgb(0x729cf3,.31),
    fog:rgb(0x243968),density:.012,lamp:rgb(0xffc788,2.25),
    light:0,warm:1,rain:0,wet:0,night:1
  },
  dawn:{
    label:'Рассвет',hold:82,fade:85,
    horizon:rgb(0xffc5b7),high:rgb(0x99a9f3),top:rgb(0x576cc1),
    cloud:rgb(0xffdeee),disc:rgb(0xffbf94,.9),altitude:16,
    direct:rgb(0xffc3af,1.78),sky:rgb(0xc3d6ff,.92),ground:rgb(0xffc7cf,.73),
    fog:rgb(0xf0cedc),density:.013,lamp:rgb(0xffdfb5,2.25),
    light:.54,warm:.38,rain:0,wet:0,night:0
  }
}

export const climates=Object.keys(states)
// Previous and next panel in the weather atlas, followed by fade progress.
export const weatherDisplay={value:new Vector3()}
export const climateLabel=id=>states[id].label
// x sunlight, y warm interior lighting, z downpour, w moonlight.
export const mood={value:new Vector4(1,0,0,0)}
export const lamps=states.day.lamp.clone()
export const weatherSky={mood,skySun:{value:new Vector3()},wet:{value:0}}
for(const name of ['horizon','high','top','cloud','disc']){
  weatherSky['sky'+name[0].toUpperCase()+name.slice(1)]={value:states.day[name].clone()}
}
const fields=Object.keys(states.day).filter(k=>!['label','hold','fade'].includes(k))
function blend(result,from,to,t){
  for(const k of fields){
    if(from[k].isColor)result[k].lerpColors(from[k],to[k],t)
    else result[k]=MathUtils.lerp(from[k],to[k],t)
  }
}
function snapshot(source){
  return Object.fromEntries(fields.map(k=>[k,source[k].clone?.()??source[k]]))
}

export function climate(sun,fill,fog){
  let target='day',auto=true,elapsed=0,duration=0
  const current=snapshot(states.day)
  let start
  function apply(){
    const c=current
    for(const k of ['Horizon','High','Top','Cloud','Disc']){
      weatherSky['sky'+k].value.copy(c[k.toLowerCase()])
    }
    weatherSky.skySun.value.setFromSphericalCoords(1,MathUtils.degToRad(90-c.altitude),MathUtils.degToRad(217))
    mood.value.set(c.light,c.warm,c.rain,c.night)
    weatherSky.wet.value=c.wet
    lamps.copy(c.lamp)
    sun.color.copy(c.direct)
    fill.color.copy(c.sky)
    fill.groundColor.copy(c.ground)
    fog.color.copy(c.fog)
    fog.density=c.density
  }
  sun.intensity=fill.intensity=1
  apply()
  function begin(id,seconds){
    // Sample the actual in-between light, even when changing previews rapidly.
    const panel=weatherDisplay.value
    panel.set(panel.z<.5?panel.x:panel.y,climates.indexOf(id),0)
    start=snapshot(current)
    target=id
    elapsed=0
    duration=seconds
  }
  function select(id){
    if(id==='auto'){
      auto=true
    }else if(climates.includes(id)){
      auto=false
      begin(id,2.4)
    }
  }
  function tick(dt){
    if(!auto && elapsed>=duration)return
    const wasFading=elapsed<duration
    elapsed+=dt
    if(wasFading){
      weatherDisplay.value.z=MathUtils.smoothstep(elapsed,0,duration)
      blend(current,start,states[target],weatherDisplay.value.z)
      apply()
    }
    if(auto && elapsed>=duration+states[target].hold){
      const next=climates[(climates.indexOf(target)+1)%climates.length]
      begin(next,states[next].fade)
    }
  }
  return {select,tick,get target(){return target},get auto(){return auto}}
}
