import {chromium} from 'playwright-core'
import {build} from 'esbuild'
import {readFile,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'

const source=await readFile('src/main.js','utf8')
const bundle=await build({stdin:{resolveDir:process.cwd()+'/src',contents:
  source.replaceAll('requestAnimationFrame(frame)','')+`
  function walk(x,z,run){
    yaw=Math.atan2(pos.x-x,pos.z-z)
    keys.add('KeyW')
    if(run)keys.add('ShiftLeft')
    for(let i=0;i<500;i++){
      const d=Math.hypot(pos.x-x,pos.z-z)
      if(d<.00001)break
      input(Math.min(.05,d/(run?7.2:4.25)))
    }
    clearMovement()
    return pos.toArray()
  }
  function view(y,p){
    yaw=y; pitch=p;frame(0)
    return canvas.toDataURL().split(',')[1]
  }
  window.fly=()=>{
    const old=pos.clone()
    setFlight(true)
    keys.add('ShiftLeft')
    input(.05)
    const h=camera.position.y
    setFlight(false);input(.05)
    return Math.abs(h-old.y-1.24)<.001&&Math.abs(camera.position.y-old.y-1.64)<.001&&old.equals(pos)
  }
  Object.assign(window,{walk,view,elevation})
`},bundle:true,write:false})
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
  const shots=process.env.BELOW_SHOTS
  const page=await browser.newPage({viewport:shots?{width:1440,height:900}:{width:600,height:375}})
  const errors=[]
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error(m.text())}})
  const html=await readFile('src/index.html','utf8')
  await page.setContent(html.replace('/* scene */',()=>bundle.outputFiles[0].text))
  await page.keyboard.press('w')
  const route=[]
  async function go(...points){
    const result=await page.evaluate(ps=>ps.map(([x,z])=>walk(x,z,false)),points)
    points.forEach(([x,z,y=-6],i)=>{
      assert(Math.hypot(result[i][0]-x,result[i][2]-z,result[i][1]-y)<.01,JSON.stringify({target:[x,y,z],actual:result[i]}))
      route.push([x,z,y])
    })
  }
  async function shot(name,y,p){
    if(!shots&&name!=='entrance'&&name!=='blue')return
    const png=await page.evaluate(([y,p])=>view(y,p),[y,p])
    if(shots)await writeFile(shots+'/'+name+'.png',Buffer.from(png,'base64'))
    console.log(name)
  }
  // Follow the existing ground-level paths to the service windows. Run
  // back over each route before heading into the stairwell.
  async function visit(name,y,p,points){
    const path=[[-5,28],...points]
    await go(...path.map(([x,z])=>[x,z,0]))
    await shot(name,y,p)
    const home=await page.evaluate(ps=>ps.toReversed().map(([x,z])=>walk(x,z,true)).at(-1),path)
    assert(Math.hypot(home[0]+5,home[1],home[2]-28)<.01,JSON.stringify(home))
    route.length=0
  }
  await visit('bed',1.57,-.38,[[-10.5,24.5],[-10.5,22],[-9.5,18.5],[-12,14.5],[-14,14]])
  await visit('climate',0,-.52,[[9.5,26],[9.5,21.5],[8.5,15],[12.5,5.5],[12.5,-3.5],[14,-13.5],[16.5,-20],[18,-21]])
  await visit('bank',3.08,-.42,[[12.5,25.5],[13,22],[21,17],[21,11.5],[22.5,1.5],[25.5,-.5],[28,-.5],[28,-11.35]])
  await go([-4.75,27.7,0],[11,28,0],[11,24.5,0])
  await shot('entrance',-1.57,-.26)
  await go([19,24.5,-3])
  await shot('steps',-1.57,-.25)
  await go([27,24.5],[27,15])
  await shot('blue',.06,-.19)
  assert(await page.evaluate(()=>fly()))
  await go([13,15])
  await shot('atrium',-.76,-.156)
  await go([13,8],[31,8,-13])
  await shot('blue-floor',.62,.31)
  await go([31,1,-13],[13,1,-13])
  await shot('blue-wide',-1.92,.28)
  await go([24,1,-13],[24,-4.65,-13])
  await shot('pump',1.25,.456)
  await go([24,1,-13],[-7,1,-13])
  await shot('green-floor',-.78,.26)
  await go([-7,-4,-13])
  await shot('sprouts',-1.34,.265)
  await go([-7,-9,-13])
  await shot('columns',-2.78,.19)
  await go([-7,-21,-13])
  await shot('orange-hall',-1.12,.22)
  await go([-7,-29,-13])
  await shot('orange-floor',-1.57,.25)
  await go([11,-29])
  await shot('orange',-1.08,-.15)
  await go([29,-29,-13])
  await shot('distribution',1.23,.29)
  await go([29,-21,-13],[27,-21,-13],[27,-11,-13],[23,-11,-13],[23,-6,-13],[41,-6])
  await shot('side',2.12,-.16)
  await go([41,1],[28,1])
  await shot('filter',.97,-.21)
  await shot('return',-2.25,-.21)
  await go([13,1])
  await shot('blue-bridge',-1.49,-.08)
  await go([13,-13],[27,-13],[27,-21],[11,-21],[11,-37])
  await shot('orange-bridge',2.34,-.14)
  await go([11,-21],[-7,-21])
  await shot('gallery',-1.165,-.17)
  await go([-7,-13])
  await shot('green-cross',-3.08,-.18)
  await go([-7,-8])
  await shot('nursery',-1.99,-.21)
  await go([-7,1])
  await shot('green',.73,-.11)
  await go([13,1],[-19,1],[-19,15],[-15,15])
  await shot('green-deck',-.47,-.19)
  await go([-15,27.5],[-30,27.5,0])
  await shot('green-exit',-1.57,-.3)
  const reverse=route.toReversed().slice(1)
  const result=await page.evaluate(ps=>ps.map(([x,z])=>walk(x,z,true)),reverse)
  reverse.forEach(([x,z,y],i)=>assert(Math.hypot(result[i][0]-x,result[i][2]-z,result[i][1]-y)<.01,JSON.stringify({target:[x,y,z],actual:result[i]})))
  assert(await page.evaluate(()=>fly()))
  assert(await page.evaluate(()=>[[18,24,0],[19,11,-6],[27,1,-6.7],[-14,10,-13],[21,5,-13],[27,18,-13],[26,8,-13],[9,4,-13]].every(([x,z,y])=>elevation(x,z,y)===null)))
  assert.equal(await page.evaluate(()=>elevation(18,8,-13)),-13)
  assert.deepEqual(errors,[])
  console.log('Walk, run, both portals and all stairs, barriers and flight return OK')
}finally{await browser.close()}
