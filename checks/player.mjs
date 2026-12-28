import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import {field} from '../src/stereo.js'
import {speakers} from '../src/site.js'

import {noise} from './noise.mjs'
const s=speakers[3],p={x:s.x,y:1.64,z:s.z-2}
const near=field(p,-Math.PI/2),far=field({x:0,y:1.64,z:-20},0)
assert(near.level>far.level*20&&near.pan>.4&&field(p,Math.PI/2).pan<-.4)
let last=near
for(let i=1;i<600;i++){
  const current=field({...p,z:p.z-i*.1},i*.01-Math.PI/2)
  assert(Math.abs(current.level-last.level)<.03&&Math.abs(current.pan-last.pan)<.07)
  last=current
}
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
  const page=await browser.newPage({viewport:{width:1180,height:700}})
  page.setDefaultTimeout(60000)
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.addInitScript(()=>{
    window.sources=[]
    const make=AudioContext.prototype.createMediaElementSource
    AudioContext.prototype.createMediaElementSource=function(a){
      sources.push(a)
      return make.call(this,a)
    }
    const create=AudioContext.prototype.createGain
    AudioContext.prototype.createGain=function(){
      const gain=create.call(this)
      window.meter=this.createAnalyser()
      gain.connect(meter)
      window.output=gain
      return gain
    }
    const revoke=URL.revokeObjectURL
    window.revoked=[]
    URL.revokeObjectURL=url=>{revoked.push(url);revoke.call(URL,url)}
  })
  const press=k=>page.keyboard.press(k)
  const click=q=>page.click(q)
  const open=async()=>{await click('#terminal #orb');await click('#apps [data-app=player]')}
  const choose=async(q,files)=>{
    const [picker]=await Promise.all([page.waitForEvent('filechooser'),click(q)])
    await picker.setFiles(files)
  }
  await page.goto(process.env.FRAERO_URL||pathToFileURL('Fraero.html').href)
  await page.mouse.click(580,310)
  await page.waitForFunction(()=>document.pointerLockElement)
  await page.evaluate(()=>window.dispatchEvent(new MouseEvent('mousemove',{movementX:-448,movementY:55})))
  await page.keyboard.down('KeyW')
  await page.waitForSelector('#interact:visible')
  await page.keyboard.up('KeyW')
  await press('KeyE')
  await page.waitForFunction(()=>!document.pointerLockElement)
  await open()
  assert(await page.isDisabled('.round'))
  await choose('[data-file]',[noise('Шум 01.wav'),noise('Шум 02.wav')])
  assert.equal(await page.locator('.playlist>div').count(),2)
  assert.equal(await page.evaluate(()=>sources.length),0)
  await click('.round')
  await page.waitForFunction(()=>sources[0]?.currentTime>.3)
  assert(await page.evaluate(()=>{
    const data=new Float32Array(meter.fftSize)
    meter.getFloatTimeDomainData(data)
    return data.some(x=>x!==0)
  }))
  await click('.round')
  assert(await page.evaluate(()=>sources[0].paused))
  const slide=(q,value)=>page.locator(q).evaluate((el,v)=>{
    el.value=v
    el.dispatchEvent(new Event('input'))
  },value)
  await slide('.timeline input',14)
  assert.equal(await page.evaluate(()=>sources[0].currentTime),14)
  await click('[title="Следующая запись"]')
  assert.match(await page.textContent('.tuner strong'),/02/)
  await click('[title="Предыдущая запись"]')
  await slide('.buttons input',25)
  await click('#volume')
  assert.equal(await page.inputValue('#pop input'),'25')
  await slide('#pop input',64)
  assert.equal(await page.inputValue('.buttons input'),'64')
  await click('.round')
  await page.waitForFunction(()=>!sources[0].paused&&sources[0].currentTime>.1)
  if(process.env.PLAYER_SHOT)await page.screenshot({path:process.env.PLAYER_SHOT})
  const before=await page.evaluate(()=>sources[0].currentTime)
  await click('[data-window=player] [title="Закрыть"]')
  await press('Escape')
  await page.waitForSelector('#terminal',{state:'hidden'})
  await page.waitForFunction(t=>!sources[0].paused&&sources[0].currentTime>t+.4,before)
  await press('KeyE')
  await open()
  assert.equal(await page.getAttribute('.round','title'),'Пауза')
  assert.equal(await page.evaluate(()=>sources.length),1)
  await slide('.timeline input',59.8)
  await page.waitForFunction(()=>document.querySelector('#terminal').shadowRoot.querySelector('.tuner strong').textContent.includes('02'))
  await click('.playlist>div:first-child button:last-child')
  assert.equal(await page.evaluate(()=>revoked.length),1)
  await choose('[data-file]',[{name:'broken.wav',mimeType:'audio/wav',buffer:Buffer.from('invalid')}])
  await page.waitForFunction(()=>/формат|прочитать/i.test(document.querySelector('#terminal').shadowRoot.querySelector('.tuner span').textContent))
  await click('[data-clear]')
  assert.equal(await page.evaluate(()=>revoked.length),3)
  assert(await page.isDisabled('.round'))
  assert.deepEqual(errors,[])
  console.log('Vista local files, controls, single source, continuous playback, cleanup and error handling OK',near,far)
}finally{await browser.close()}
