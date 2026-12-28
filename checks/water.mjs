import assert from 'node:assert/strict'
import {readFile,writeFile} from 'node:fs/promises'
import {build} from 'esbuild'
import {chromium} from 'playwright-core'

// Use the walking camera and actual pointer handler. Freeze the world between
// clicks so a slow renderer cannot advance the wave before it is measured.
const source=await readFile('src/main.js','utf8')
const bundle=await build({stdin:{resolveDir:process.cwd()+'/src',contents:
  source.replaceAll('requestAnimationFrame(frame)','')+`
  import {active,impacts,waterY,expire} from './splashes.js'
  const drift=animateWorld.drift
  function draw(t){
    time.value=t
    frame(0)
    if(window.capture)window.png=canvas.toDataURL().split(',')[1]
    return {waves:active.value,ball:drift.bounds.center.toArray(),calls:renderer.info.render.calls}
  }
  function face(x,y,z){
    const d=new T.Vector3(x,y,z).sub(camera.position)
    yaw=Math.atan2(-d.x,-d.z)
    pitch=Math.atan2(d.y,Math.hypot(d.x,d.z))
    draw(time.value)
    return !pops.aim(center)
  }
  function stress(){
    let max=0
    for(let i=0;i<3200;i++){
      if(i%5===0){
        const a=Math.floor(i/200)*.89
        drift.push({x:Math.cos(a),z:Math.sin(a)})
      }
      time.value+=.05
      drift()
      const {x,z}=drift.bounds.center
      max=Math.max(max,Math.hypot(x/6.75,(z-21)/5.4))
      for(const lx of [3.05,3.77]){
        const lz=21+5.4*Math.sqrt(1-(lx/6.75)**2)-.55
        if(Math.hypot(x-lx,z-lz)<.46)throw Error('Hit ladder')
      }
    }
    return max
  }
  async function capacity(){
    for(let i=0;i<12;i++)await touchPool(camera,center,drift,()=>true,()=>true,time)
    const peak=active.value
    expire(time.value+3)
    return [peak,active.value]
  }
  function enterVista(){
    yaw=.87
    pitch=-.11
    keys.add('KeyW')
    for(let i=0;i<7;i++)input(.05)
    keys.clear()
  }
  Object.assign(window,{draw,face,active,impacts,stress,drift,waterY,canvas,enterVista,capacity})
`},bundle:true,write:false})
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
  const page=await browser.newPage({viewport:{width:900,height:560}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(/GL_INVALID|WebGLProgram|WebGLRenderer: Error/.test(m.text()))errors.push(m.text())})
  const html=await readFile('src/index.html','utf8')
  await page.setContent(html.replace('/* scene */',()=>bundle.outputFiles[0].text),{timeout:90000})
  const capture=async name=>{
    if(process.env.WATER_SHOTS)await writeFile('/tmp/water-'+name+'.png',Buffer.from(await page.evaluate(()=>window.png),'base64'))
  }
  await page.evaluate(v=>window.capture=v,!!process.env.WATER_SHOTS)
  const draw=t=>page.evaluate(t=>draw(t),t)
  const click=async()=>{await page.mouse.down();await page.mouse.up()}
  await draw(2)
  await capture('start')
  assert.deepEqual(errors,[])
  assert(await page.evaluate(()=>face(-1.95,waterY,23.85)))
  await capture('before')
  await page.mouse.click(450,280)
  await page.waitForFunction(()=>active.value===1)
  const wave=await draw(2.68)
  await capture('crest')

  assert.equal(wave.waves,1)
  const faded=await draw(5)
  assert.equal(faded.waves,0)
  assert.equal(wave.calls,faded.calls)
  await capture('fade')
  assert(await page.evaluate(()=>face(...drift.bounds.center.toArray())))
  const before=await draw(5)
  await click()
  await page.waitForFunction(()=>active.value===1)
  const after=await draw(5.65)
  await capture('push')
  const later=await draw(6.3)
  const dist=(a,b)=>Math.hypot(a.ball[0]-b.ball[0],a.ball[2]-b.ball[2])
  assert(dist(after,before)>.7&&dist(later,after)<dist(after,before)*.7)
  await page.keyboard.press('p')
  await page.evaluate(()=>canvas.dispatchEvent(new PointerEvent('pointerdown',{button:0,isPrimary:true})))
  await page.waitForTimeout(200)
  assert.equal(await page.evaluate(()=>active.value),1)
  await page.keyboard.press('Escape')
  await page.waitForFunction(()=>!document.querySelector('dialog').open)
  assert.deepEqual(await page.evaluate(()=>capacity()),[5,0])
  await page.evaluate(()=>enterVista())
  await page.keyboard.press('e')
  assert(await page.isVisible('#terminal'))
  await page.evaluate(()=>canvas.dispatchEvent(new PointerEvent('pointerdown',{button:0,isPrimary:true})))
  await page.waitForTimeout(200)
  assert.equal(await page.evaluate(()=>active.value),0)
  const bound=await page.evaluate(()=>stress())
  assert(bound<.83)
  assert.deepEqual(errors,[])
  console.log('Water click, fade, ball push, drag, rim, ladder, capacity, console and Vista OK',before,after,later,bound)
}finally{await browser.close()}
