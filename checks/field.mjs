import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import {build} from 'esbuild'
import {noise} from './noise.mjs'
import {speakers} from '../src/site.js'

const bundle=await build({entryPoints:['src/stereo.js'],globalName:'deck',bundle:true,write:false})
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
  const page=await browser.newPage()
  await page.setContent('<input type=file><button>Play</button>')
  await page.addScriptTag({content:bundle.outputFiles[0].text})
  await page.setInputFiles('input',noise('noise.wav'))
  await page.evaluate(s=>{
    const create=AudioContext.prototype.createGain
    AudioContext.prototype.createGain=function(){
      const gain=create.call(this)
      const split=this.createChannelSplitter(2)
      gain.connect(split)
      window.meters=[0,1].map(i=>{
        const meter=this.createAnalyser()
        split.connect(meter,i)
        return meter
      })
      return gain
    }
    const position={x:s.x,y:1.64,z:s.z-2}
    window.move=(yaw,far=false)=>deck.listen({position:far?{x:0,y:1.64,z:-20}:position,rotation:{y:yaw}})
    move(-Math.PI/2)
    deck.append(document.querySelector('input').files)
    document.querySelector('button').onclick=deck.play
  },speakers[3])
  await page.click('button')
  await page.waitForFunction(()=>deck.media.currentTime>.5)
  const read=()=>page.evaluate(()=>meters.map(m=>{
    const data=new Float32Array(m.fftSize)
    m.getFloatTimeDomainData(data)
    return Math.sqrt(data.reduce((sum,x)=>sum+x*x,0)/data.length)
  }))
  const right=await read()
  await page.evaluate(()=>move(Math.PI/2))
  await page.waitForTimeout(600)
  const left=await read()
  await page.evaluate(()=>move(0,true))
  await page.waitForTimeout(700)
  const far=await read()
  console.log({right,left,far})
  assert(right[1]>right[0]*1.5&&left[0]>left[1]*1.5)
  assert(far[0]>0&&far[1]>0&&Math.max(...far)<left[0]/15)
}finally{await browser.close()}
