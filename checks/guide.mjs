import {chromium} from 'playwright-core'
import {build} from 'esbuild'
import {readFile,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'

const script=await readFile('src/main.js','utf8')
const bundle=await build({stdin:{resolveDir:process.cwd()+'/src',contents:
  script.replaceAll('requestAnimationFrame(frame)','')+`
  const tank=scene.children.find(m=>m.geometry?.attributes.traits?.getZ(0)===0)
  const matrix=new T.Matrix4()
  const fish=()=>{
    tank.getMatrixAt(tank.count-1,matrix)
    return new T.Vector3().setFromMatrixPosition(matrix).toArray()
  }
  const draw=(t,angle=yaw)=>{
    yaw=angle
    time.value=t
    frame(0)
    if(window.capture)window.png=canvas.toDataURL().split(',')[1]
    return fish()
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
  const face=(angle)=>{yaw=Math.PI/2-angle;pitch=0;draw(4)}
  const original=animateWorld.tap
  animateWorld.tap=p=>window.tapped=original(p)
  function school(t){
    time.value=t
    animateWorld()
    return Array.from(tank.instanceMatrix.array)
  }
  Object.assign(window,{walk,face,draw,fish,school,shot:()=>window.png})
`},bundle:true,write:false})
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
  const page=await browser.newPage({viewport:{width:800,height:460}})
  page.on('pageerror',console.error)
  const html=await readFile('src/index.html','utf8')
  await page.setContent(html.replace('/* scene */',()=>bundle.outputFiles[0].text))
  const capture=async name=>{
    if(process.env.GUIDE_SHOTS)await writeFile('/tmp/'+name+'.png',Buffer.from(await page.evaluate(()=>shot()),'base64'))
  }
  await page.evaluate(c=>{window.capture=c;draw(0)},!!process.env.GUIDE_SHOTS)
  await capture('start')
  const route=await page.evaluate(()=>[walk(11,28),walk(11,19),walk(8,16),walk(4,15.8),walk(3,14.6),walk(-1,14.7),walk(-4,14.1)])
  assert(Math.abs(route.at(-1)[0]+4)<.05&&Math.abs(route.at(-1)[2]-14.1)<.05)
  const baseline=await page.evaluate(()=>[school(4.5),school(8)])
  await page.evaluate(()=>face(1.85))
  await capture('glass')
  await page.mouse.click(400,230)
  await page.waitForFunction(()=>window.tapped)
  const actual=await page.evaluate(()=>[school(4.5),school(8)])
  let reacted=0
  for(let i=0;i<actual[0].length-16;i+=16){
    if(actual[0][i+13]!==baseline[0][i+13])reacted++
    assert.deepEqual(actual[1].slice(i,i+16),baseline[1].slice(i,i+16))
  }
  assert(reacted>0&&reacted<20)
  const near=await page.evaluate(()=>draw(9))
  assert(Math.abs(near[0]+3.5)<.4&&Math.abs(near[1]-1.64)<.2)
  await capture('fish9')
  const mid=await page.evaluate(()=>{walk(-1,14.7);return draw(12,-.4)})
  assert(mid[0]>near[0]&&mid[0]<1)
  await capture('fish12')
  const edge=await page.evaluate(()=>{walk(3,14.6);return draw(16,.35)})
  assert(edge[0]>2&&edge[2]<12.7)
  await capture('fish16')
  const end=await page.evaluate(()=>{
    walk(4.8,13)
    walk(4.7,10.5)
    const goal=walk(1,11)
    draw(18,Math.PI/2)
    return goal
  })
  assert(Math.hypot(end[0]-1,end[2]-11)<.05)
  await capture('passage')
  console.log({reacted,near,mid,edge,end})
}finally{await browser.close()}
