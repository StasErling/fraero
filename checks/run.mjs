import {chromium} from 'playwright-core'
import {build} from 'esbuild'
import {readFile,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'

// Step the actual keyboard and collision code at the maximum game timestep.
const source=await readFile('src/main.js','utf8')
const bundle=await build({stdin:{resolveDir:process.cwd()+'/src',contents:
  source.replaceAll('requestAnimationFrame(frame)','')+`
  import {paths} from './paths.js'
  import {walkRadius} from './site.js'
  yaw=-Math.PI/2
  window.step=(dt=.05)=>{
    const x=pos.x,z=pos.z
    input(dt)
    return Math.hypot(pos.x-x,pos.z-z)/dt
  }
  window.runTo=(x,z)=>{
    yaw=Math.atan2(pos.x-x,pos.z-z)
    for(let i=0;i<400;i++){
      const d=Math.hypot(x-pos.x,z-pos.z)
      if(d<.001)break
      if(step(Math.min(.05,d/7.2))<.001)break
    }
    return pos.toArray()
  }
  window.shot=()=>{
    pitch=-.08
    frame(0)
    return canvas.toDataURL().split(',')[1]
  }
  window.radius=walkRadius
  window.routesCheck=()=>{
    const blocked=[]
    for(const path of paths){
      const points=path.rows.map(r=>r.at(path.style==='river'?-.71:0))
      for(const route of [points,points.toReversed()]){
        pos.copy(route[0])
        for(const point of route.slice(1)){
          runTo(point.x,point.z)
          if(pos.distanceTo(point)>.22){
            blocked.push([path.name,pos.toArray(),point.toArray()])
            break
          }
        }
      }
    }
    pos.set(0,0,27.7)
    runTo(0,20)
    return {blocked,count:paths.length,poolEdge:pos.z}
  }
`},bundle:true,write:false})
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
  const page=await browser.newPage({viewport:{width:840,height:500}})
  const html=await readFile('src/index.html','utf8')
  await page.setContent(html.replace('/* scene */',()=>bundle.outputFiles[0].text),{timeout:90000})
  const kb=page.keyboard
  const steps=n=>page.evaluate(n=>Array.from({length:n},()=>step()),n)
  await kb.down('w')
  assert(Math.abs((await steps(1))[0]-4.25)<.001)
  await kb.down('ShiftLeft')
  const up=await steps(8)
  assert(up.every((v,i)=>v<=7.201&&(!i||v>=up[i-1]-.001))&&up.at(-1)>7.19)
  await kb.up('ShiftLeft')
  const down=await steps(6)
  assert(down.every((v,i)=>v>=4.249&&(!i||v<=down[i-1]+.001))&&down.at(-1)<4.251)
  await kb.down('ShiftRight')
  await kb.down('d')
  assert(Math.abs((await steps(7)).at(-1)-7.2)<.001)
  await page.evaluate(()=>dispatchEvent(new Event('blur')))
  await kb.down('w')
  assert.equal((await steps(1))[0],0)
  for(const k of ['w','d','ShiftRight'])await kb.up(k)
  await kb.down('ShiftLeft')
  await kb.press('p')
  await kb.down('w')
  assert.equal((await steps(1))[0],0)
  await kb.up('w')
  await kb.up('ShiftLeft')
  await kb.press('Escape')
  await page.waitForFunction(()=>!document.querySelector('dialog').open)
  await kb.down('w')
  assert(Math.abs((await steps(1))[0]-4.25)<.001)
  await kb.down('ShiftRight')
  for(const [x,z] of [[4,28],[4,34],[23,34],[23,56]]){
    const pos=await page.evaluate(([x,z])=>runTo(x,z),[x,z])
    console.log(pos)
    assert(Math.hypot(pos[0]-x,pos[2]-z)<.01)
  }
  const [x,y,z]=await page.evaluate(()=>runTo(23,70))
  const limit=await page.evaluate(()=>radius)
  assert(y===0&&Math.hypot(x,z)<=limit&&Math.hypot(x,z)>limit-.1)
  if(process.env.RUN_SHOT)await writeFile(process.env.RUN_SHOT,Buffer.from(await page.evaluate(()=>shot()),'base64'))
  const routes=await page.evaluate(()=>routesCheck())
  assert.deepEqual(routes.blocked,[])
  assert(routes.poolEdge>=26.76&&routes.poolEdge<26.83)
  console.log(routes)
  console.log('Shift, acceleration, release, blur, console and ground rim OK',up,down,[x,y,z])
}finally{await browser.close()}
