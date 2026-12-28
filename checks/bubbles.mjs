import assert from 'node:assert/strict'
import {readFile,writeFile} from 'node:fs/promises'
import {build} from 'esbuild'
import {chromium} from 'playwright-core'

// Step the real scene manually so the bubble under a click cannot drift
// between Playwright events, even on a software renderer.
const script=await readFile('src/main.js','utf8')
const bundle=await build({stdin:{resolveDir:process.cwd()+'/src',contents:
  script.replaceAll('requestAnimationFrame(frame)','')+`
  const sounds=[]
  const start=AudioBufferSourceNode.prototype.start
  AudioBufferSourceNode.prototype.start=function(...args){
    const data=this.buffer.getChannelData(0)
    sounds.push({pitch:this.playbackRate.value,peak:Math.max(...data),context:this.context.state})
    return start.apply(this,args)
  }
  const draw=seconds=>{
    time.value=seconds
    frame(0)
    return {calls:renderer.info.render.calls,count:pops.targets.length}
  }
  const shot=()=>canvas.toDataURL('image/png').split(',')[1]
  function choose(){
    const sorted=pops.targets.slice().sort((a,b)=>b.sphere.radius-a.sphere.radius)
    for(const b of sorted){
      const p=b.sphere.center.clone().project(camera)
      if(Math.abs(p.x)>.8||Math.abs(p.y)>.75||p.z>1||b.z<17)continue
      if(pops.aim(p)!==b)continue
      window.target=b
      return [(p.x+1)*innerWidth/2,(1-p.y)*innerHeight/2]
    }
    throw Error('No visible target at pool')
  }
  function face(){
    const d=target.sphere.center.clone().sub(camera.position)
    yaw=Math.atan2(-d.x,-d.z)
    pitch=Math.atan2(d.y,Math.hypot(d.x,d.z))
    draw(time.value)
    return pops.aim(center)===target
  }
  const wall=new T.Mesh(new T.BoxGeometry(1,1,.1),new T.MeshBasicMaterial())
  function cover(on){
    wall.position.lerpVectors(camera.position,target.sphere.center,.5)
    if(on)scene.add(wall)
    else scene.remove(wall)
    draw(time.value)
  }
  const look=(angle,z)=>{
    yaw=angle
    pitch=.045
    pos.z=z
    draw(4.5)
  }
  Object.assign(window,{draw,shot,choose,face,cover,pops,sounds,look})
`},bundle:true,write:false})
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
  const page=await browser.newPage({viewport:{width:1080,height:640}})
  page.setDefaultTimeout(15000)
  const errors=[]
  page.on('pageerror',e=>errors.push(String(e)))
  page.on('console',m=>{if(/GL_INVALID|WebGLProgram|WebGLRenderer: Error/.test(m.text()))errors.push(m.text())})
  const html=await readFile('src/index.html','utf8')
  await page.setContent(html.replace('/* scene */',()=>bundle.outputFiles[0].text),{timeout:60000})
  const capture=async name=>{
    if(process.env.POP_SHOTS)await writeFile('.check/pop-'+name+'.png',Buffer.from(await page.evaluate(()=>shot()),'base64'))
  }
  await page.evaluate(()=>draw(4.5)) // initial shadows and water reflection
  const [x,y]=await page.evaluate(()=>choose())
  await page.mouse.move(x,y)
  const first=await page.evaluate(()=>draw(4.5))
  const dot=page.locator('#bubbleAim.near')
  assert.equal(await dot.count(),0,'Free cursor already indicates aim')
  await capture('aim')
  assert(await page.evaluate(async()=>{
    const empty={x:-.95,y:-.95}
    if(pops.aim(empty))return false
    await pops.pop(empty,()=>{throw Error('Depth read on a miss')})
    return sounds.length===0
  }))
  await page.mouse.click(x,y,{button:'right'})
  assert.equal(await page.evaluate(()=>sounds.length),0)
  await page.mouse.click(x,y)
  await page.waitForFunction(()=>document.pointerLockElement&&sounds.length===1)
  const after=await page.evaluate(()=>draw(4.5))
  await page.waitForFunction(()=>getComputedStyle(document.getElementById('bubbleAim')).opacity>.9)
  const rect=await dot.boundingBox()
  assert.equal(rect.x+rect.width/2,540)
  assert.equal(rect.y+rect.height/2,320)
  if(process.env.POP_SHOTS)await page.screenshot({path:'.check/pop-dot.png'})
  assert.equal(after.count,first.count-1)
  assert.equal(after.calls,first.calls)
  await page.evaluate(()=>draw(4.58))
  await capture('spray')
  assert(await page.evaluate(()=>!pops.targets.includes(target)))
  await page.evaluate(()=>choose())
  assert(await page.evaluate(()=>face()))
  await page.evaluate(()=>cover(true))
  // Keep the locked mouse still. A move here would turn the camera.
  await page.mouse.down()
  await page.mouse.up()
  await page.waitForFunction(()=>!target.pending)
  assert.equal(await page.evaluate(()=>sounds.length),1,'Popped through a wall')
  await page.evaluate(()=>cover(false))
  assert(await page.evaluate(()=>pops.focus.value===target.slot))
  await page.mouse.down()
  await page.mouse.up()
  await page.waitForFunction(()=>sounds.length===2)
  const result=await page.evaluate(()=>{
    draw(4.6)
    if(pops.targets.includes(target))throw Error('Still visible after pop')
    draw((target.nextRise-target.offset+.35)/target.speed)
    return {returned:pops.targets.includes(target),sounds}
  })
  assert(result.returned)
  await page.evaluate(()=>look(Math.PI,27.7))
  assert.equal(await dot.count(),0,'Looking away')
  await page.evaluate(()=>look(-.36,34))
  assert.equal(await dot.count(),0,'Too far from the pool')
  await page.evaluate(()=>look(-.36,27.7))
  assert.equal(await dot.count(),1,'Approaching the pool')
  await page.keyboard.press('p')
  assert.equal(await dot.count(),0,'Console open')
  assert(result.sounds.every(s=>s.peak>.1&&s.peak<1&&s.pitch>.7&&s.pitch<1.5))
  assert.deepEqual(errors,[])
  console.log('Bubble clicks, occlusion, audio, respawn OK',first,result)
}finally{await browser.close()}
