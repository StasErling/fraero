import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {build} from 'esbuild'
import {chromium} from 'playwright-core'

// Keep the clock and camera probes out of the shipped page.
const script=await readFile('src/main.js','utf8')
const bundle=await build({stdin:{resolveDir:process.cwd()+'/src',contents:script+`
  import {mood} from './climate.js'
  import {vistaEnabled} from './vista.js'
  window.probe=()=>({
    position:camera.position.toArray(), angles:[yaw,pitch], flying,
    climate:cycle.target, auto:cycle.auto, light:mood.value.toArray(), vista:vistaEnabled.value
  })
  window.advance=seconds=>{
    for(let i=0;i<seconds*4;i++)cycle.tick(.25)
    return probe()
  }
`},bundle:true,write:false})
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
  const page=await browser.newPage({viewport:{width:960,height:580}})
  page.setDefaultTimeout(7000)
  const errors=[]
  page.on('pageerror',e=>{errors.push(String(e));console.error(e)})
  page.on('console',m=>{if(/GL_INVALID|WebGLProgram|WebGLRenderer: Error/.test(m.text()))errors.push(m.text())})
  const html=await readFile('src/index.html','utf8')
  await page.setContent(html.replace('/* scene */',()=>bundle.outputFiles[0].text),{timeout:45000})
  const read=()=>page.evaluate(()=>probe())
  const advance=seconds=>page.evaluate(n=>window.advance(n),seconds)
  const press=key=>page.keyboard.press(key)
  const command=async cmd=>{
    await page.keyboard.type(cmd)
    await press('Enter')
  }
  await page.waitForFunction(()=>probe().position[1]>1)
  const start=await read()
  assert(start.auto&&!start.flying&&start.climate==='day')
  await press('KeyF')
  await press('Digit2')
  assert.deepEqual(await read(),start)
  await page.mouse.click(460,266)
  await page.waitForFunction(()=>document.pointerLockElement)
  await press('KeyP')
  await page.waitForFunction(()=>!document.pointerLockElement&&document.activeElement.id==='command')
  assert.equal(start.vista,true)
  await command('/vista')
  assert.deepEqual(await read(),{...start,vista:false})
  assert.equal(await page.isVisible('#controls'),false)
  await command('/vista')
  assert.deepEqual(await read(),start)
  await command('/fly')
  assert.equal(await page.isVisible('#controls'),false)
  await command('/aero')
  await page.waitForSelector('#controls')
  assert.deepEqual((await read()).position,start.position)
  await page.click('#fly')
  await page.click('#presets button:nth-child(2)')
  assert((await read()).flying)
  assert.equal((await read()).climate,'rain')
  await press('KeyP')
  await page.waitForFunction(()=>document.pointerLockElement&&!document.querySelector('dialog').open)
  await page.keyboard.down('Space')
  await page.waitForFunction(()=>probe().position[1]>7)
  await page.keyboard.up('Space')
  await page.keyboard.down('Shift')
  await page.waitForFunction(()=>probe().position[1]<5)
  await page.keyboard.up('Shift')
  await page.keyboard.down('KeyE')
  await page.keyboard.down('KeyW')
  await page.waitForFunction(()=>probe().position[2]<13)
  await page.keyboard.up('KeyW')
  await page.keyboard.up('KeyE')
  await press('KeyF')
  await page.waitForFunction(()=>!probe().flying&&probe().position[1]===1.64)
  assert.deepEqual((await read()).position,start.position)
  assert.deepEqual((await read()).angles,start.angles)
  const ids=['day','rain','clear','sunset','night','dawn']
  for(const [index,id] of ids.entries()){
    await press('Digit'+(index+1))
    const state=await advance(4)
    assert(!state.auto&&state.climate===id)
    assert.deepEqual(await advance(190),state)
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))))
  }
  await press('Digit1')
  await advance(3)
  await press('Digit0')
  const sequence=await page.evaluate(()=>{
    const result=['day']
    let before=probe()
    for(let t=0;t<1060;t++){
      const state=advance(1)
      if(state.climate!==before.climate)result.push(state.climate)
      if(state.light.some((x,i)=>!Number.isFinite(x)||Math.abs(x-before.light[i])>.04))throw Error('Lighting jumped')
      before=state
    }
    return result
  })
  assert.deepEqual(sequence,[...ids,'day'])
  await press('KeyP')
  await command('/fly')
  await command('/night')
  assert((await read()).flying)
  await command('/off')
  await press('KeyF')
  const end=await read()
  assert(end.auto&&!end.flying)
  assert.deepEqual(errors,[])
  console.log('Preview OK',sequence.join(' > '),'/ pointer lock, keyboard, flight, return, exit')
}finally{
  await browser.close()
}
