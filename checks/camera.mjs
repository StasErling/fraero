import {chromium} from 'playwright-core'
import {build} from 'esbuild'
import {readFile,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'

const script=await readFile('src/main.js','utf8')
const bundle=await build({stdin:{resolveDir:process.cwd()+'/src',contents:
  script.replaceAll('requestAnimationFrame(frame)','')+`
  import {shots} from './shots.js'
  function view(y,x){
    yaw=y
    pitch=x
    frame(0)
    return canvas.toDataURL().split(',')[1]
  }
  function walk(x,z){
    yaw=Math.atan2(pos.x-x,pos.z-z)
    keys.add('KeyW')
    const distance=Math.hypot(x-pos.x,z-pos.z)
    const steps=Math.ceil(distance/.16)
    for(let i=0;i<steps;i++)input(distance/steps/4.25)
    keys.clear()
    return pos.toArray()
  }
  Object.assign(window,{walk,view,shots,setFlight,keys})
`},bundle:true,write:false})
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
  const page=await browser.newPage({viewport:{width:960,height:600}})
  page.on('pageerror',console.error)
  const html=await readFile('src/index.html','utf8')
  await page.setContent(html.replace('/* scene */',()=>bundle.outputFiles[0].text))
  const press=k=>page.keyboard.press(k)
  async function view(name,yaw,pitch){
    const png=await page.evaluate(([y,x])=>view(y,x),[yaw,pitch])
    if(process.env.CAMERA_SHOTS)await writeFile('/tmp/'+name+'.png',Buffer.from(png,'base64'))
  }
  const route=[[11,28],[11,19],[8,16],[4,15.8],[3,14.6],[4.8,13],[4.7,10.5],[3,10.98]]
  async function follow(points){
    const pos=await page.evaluate(path=>path.map(([x,z])=>walk(x,z)).at(-1),points)
    const [x,z]=points.at(-1)
    assert(Math.hypot(pos[0]-x,pos[2]-z)<.12,JSON.stringify(pos))
  }
  await press('c')
  await follow(route)
  await view('shelf',2.04,-.29)
  assert(await page.isVisible('#compact'))
  assert.equal(await page.evaluate(()=>shots.length),0)
  await page.evaluate(()=>{setFlight(true);view(2.04,-.29)})
  assert(!await page.isVisible('#compact'))
  await page.evaluate(()=>{setFlight(false);view(2.04,-.29)})
  await press('e')
  await press('c')
  await view('exposure',1.57,0)
  await page.waitForFunction(()=>shots.length===1)
  await follow([...route.slice(0,-1).reverse(),[-4.75,27.7],[-5.78,26.6]])
  await view('desk',.87,-.11)
  assert(await page.isVisible('#interact'))
  await press('c')
  await view('deskShot',.87,-.11)
  await page.waitForFunction(()=>shots.length===2)
  assert(await page.evaluate(()=>{
    const message=document.querySelector('#compact').getBoundingClientRect()
    const prompt=document.querySelector('#interact').getBoundingClientRect()
    return message.height>0&&message.bottom<prompt.top
  }))
  await page.keyboard.down('Shift')
  await press('e')
  await page.keyboard.up('Shift')
  await page.keyboard.press('ShiftRight')
  assert.equal(await page.evaluate(()=>keys.size),0)
  await page.click('#quick [data-app=pictures]')
  assert.equal(await page.locator('.files img').count(),4)
  await page.click('.files [data-app=shots]')
  await page.click('.files [data-app=photo][data-pic="4"]')
  await page.locator('.viewer').evaluate(img=>img.decode())
  const url=await page.evaluate(()=>shots[0].url)
  assert.equal(await page.locator('.viewer').getAttribute('src'),url)
  await page.click('[data-do=wall]')
  assert((await page.locator('#screen').evaluate(el=>el.style.backgroundImage)).includes(url))
  const [file]=await Promise.all([page.waitForEvent('download'),page.click('[data-do=export]')])
  assert.equal(file.suggestedFilename(),'DSC_0001.png')
  const bytes=await readFile(await file.path())
  assert.equal(bytes.toString('ascii',1,4),'PNG')
  assert(bytes.length>50000)
  await press('c')
  assert.equal(await page.evaluate(()=>shots.length),2)
  if(process.env.CAMERA_SHOTS){
    await page.screenshot({path:'/tmp/viewer.png'})
    await page.click('#minAll')
    await page.screenshot({path:'/tmp/wall.png'})
  }
  console.log('Camera pickup, exposure, Vista album, wallpaper and PNG OK',bytes.length)
}finally{await browser.close()}
