// Run against the same procedural meshes and navigation used by the offline build.
import {chromium} from 'playwright-core'
import {build} from 'esbuild'

const bundle=await build({stdin:{resolveDir:process.cwd(),contents:`
  import {OrthographicCamera,Matrix4,Vector3} from 'three'
  import {stairs,lower,upper,columns,braces,equipment,covers} from './src/below.js'
  import {scene,buildWorld} from './src/world.js'
  import {time} from './src/light.js'
  import {domeRadius,walkRadius,portholes} from './src/site.js'
  import {checkGlass} from './checks/glass.js'
  import {paths,decks,obstacles,elevation,halo,tower} from './src/paths.js'
  // The first pass sees the complete close-up mesh. From this camera the
  // second pass sees all the distant leaf silhouettes, including their tips.
  const camera=new OrthographicCamera(-80,80,80,-80,.1,220)
  camera.position.z=100
  const advance=buildWorld(camera)
  window.level={columns,braces,equipment,covers,stairs,lower,upper,scene,paths,decks,obstacles,elevation,halo,tower,advance,time,Matrix4,Vector3,checkGlass,domeRadius,walkRadius,portholes}
`},bundle:true,write:false})
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
  const page=await browser.newPage()
  await page.addScriptTag({content:bundle.outputFiles[0].text})
  const result=await page.evaluate(inspect)
  console.log(result.summary)
  for(const [name,{count,examples}] of Object.entries(result.issues)){
    console.error(name,count,examples.join(' / '))
    process.exitCode=1
  }
}finally{await browser.close()}

function inspect(){
  const {scene,paths,decks,obstacles,elevation,halo,domeRadius,walkRadius}=window.level
  const issues={}
  function report(name,x,y,z){
    const item=issues[name]??={count:0,examples:[],sites:[]}
    item.count++
    if(item.examples.length<15&&!item.sites.some(p=>Math.hypot(p[0]-x,p[1]-y,p[2]-z)<2)){
      item.sites.push([x,y,z])
      item.examples.push([x,y,z].map(n=>n.toFixed(2)).join(','))
    }
  }
  function traverse(name,route){
    let [x,y,z]=route[0]
    for(const [tx,ty,tz] of route.slice(1)){
      const n=Math.max(1,Math.ceil(Math.hypot(tx-x,tz-z)/.05))
      for(let j=1;j<=n;j++){
        const px=x+(tx-x)*j/n,pz=z+(tz-z)*j/n
        const next=elevation(px,pz,y)
        if(next===null)return report(name+' blocked',px,y,pz)
        y=next
      }
      if(Math.abs(y-ty)>.22)return report(name+' changed level',tx,y,tz)
      x=tx
      z=tz
    }
  }
  function door(p){
    const node=decks.find(d=>Math.hypot(d.x-p.x,d.z-p.z)<d.r+.01&&d.y===p.y)
    if(node===halo)return [halo.x+(p.x-halo.x)*.83,p.y,halo.z+(p.z-halo.z)*.83]
    return node?[node.x,p.y,node.z]:[p.x,p.y,p.z]
  }
  for(const {name,style,rows,width} of paths){
    const route=rows.map(b=>b.at(style==='river'?-.71:0).toArray())
    route.unshift(door(rows[0]))
    route.push(door(rows.at(-1)))
    traverse(name,route)
    traverse(name+' reverse',route.toReversed())
    if(style==='river')for(const row of rows){
      const p=row.at(width/2-.71)
      if(elevation(p.x,p.z,p.y)!==null)report(name+' walkable water',p.x,p.y,p.z)
    }
    for(let i=1;i<rows.length;i++){
      const a=rows[i-1],b=rows[i]
      for(const side of ['left','right']){
        const dx=b[side].x-a[side].x,dz=b[side].z-a[side].z
        for(const q of [a,b])if(dx*(q.right.z-q.left.z)-dz*(q.right.x-q.left.x)<=0)
          report(name+' folded step',q.x,q.y,q.z)
      }
    }
  }
  traverse('ring',Array.from({length:220},(_,i)=>[halo.x+9.4*Math.cos(i*.03),halo.y,halo.z+9.4*Math.sin(i*.03)]))
  traverse('tower join',[[16.5,0,12.2],...paths.find(p=>p.name==='helix').rows.toReversed().map(r=>r.at(0).toArray()),...paths.find(p=>p.name==='spire').rows.toReversed().map(r=>r.at(0).toArray())])
  for(const node of decks)if(node.edges.some(([a,b])=>a>b))report('overlapping doors',node.x,node.y,node.z)
  // Neighbouring proxies along a single curved flower bed overlap by design.
  for(const [i,p] of obstacles.entries()){
    for(let j=0;j<i;j++){
      const b=obstacles[j]
      if((p.r===.5||p.r===.34)&&b.r===p.r)continue
      if((b.top??2.3)<=(p.base??0)||(p.top??2.3)<=(b.base??0))continue
      if(Math.hypot(p.x-b.x,p.z-b.z)<(p.r+b.r)*.99)
        report('overlapping bases',p.x,p.base??0,p.z)
    }
  }

  // Intersect every triangle with a vertical lattice. Several walkable levels
  // can occupy one column. Check surfaces up to head height on each one.
  const scale=5,limit=Math.ceil((domeRadius+2)*scale),stride=2*limit+3
  const key=(i,j)=>(i+limit+1)+(j+limit+1)*stride
  const columns=new Array(stride*stride)
  let samples=0
  function sample(i,j,level){
    const y=elevation(i/scale,j/scale,level)
    if(y===null)return
    const list=columns[key(i,j)]??=[]
    if(list.some(p=>Math.abs(p.y-y)<.2))return
    list.push({y,floor:false})
    samples++
  }
  for(let i=-limit;i<=limit;i++)for(let j=-limit;j<=limit;j++)sample(i,j,0)
  for(const {x,y,z,r} of decks){
    for(let i=Math.ceil((x-r)*scale);i<=(x+r)*scale;i++)
      for(let j=Math.ceil((z-r)*scale);j<=(z+r)*scale;j++)sample(i,j,y)
  }
  for(const {rows,width} of paths){
    for(const [index,b] of rows.entries()){
      if(!index)continue
      const a=rows[index-1],n=Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)*scale*1.6)
      for(let k=0;k<=n;k++)for(let t=-width/2;t<width/2;t+=.125){
        const p=a.at(t).lerp(b.at(t),k/n)
        sample(Math.round(p.x*scale),Math.round(p.z*scale),p.y)
      }
    }
  }
  // Validate both underground levels and individual stair treads against
  // the same opaque triangles and head clearance as the surface paths.
  const {stairs,upper,lower}=window.level
  for(let i=-30*scale;i<=44*scale;i++)for(let j=-40*scale;j<=29*scale;j++){
    sample(i,j,upper)
    sample(i,j,lower)
  }
  for(const s of stairs){
    for(let k=0;k<=s.length*scale;k++){
      for(let j=Math.ceil((s.z-s.width/2)*scale);j<=(s.z+s.width/2)*scale;j++)
        sample(s.x*scale+s.dir*k,j,s.top-k/scale*.5)
    }
  }
  // Test ground entrances independently of the continuous route on each bridge.
  const ground=new Uint8Array(columns.length)
  const start=key(Math.round(-4.75*scale),Math.round(27.7*scale))
  const queue=[start]
  ground[start]=1
  for(let i=0;i<queue.length;i++){
    const k=queue[i]
    for(const n of [k-1,k+1,k-stride,k+stride]){
      if(ground[n]||!columns[n]?.some(p=>p.y===0))continue
      ground[n]=1
      queue.push(n)
    }
  }
  for(const {name,rows} of paths){
    for(const p of [rows[0],rows.at(-1)]){
      if(p.y!==0)continue
      const k=key(Math.round(p.x*scale),Math.round(p.z*scale))
      if(![k,k-1,k+1,k-stride,k+stride].some(n=>ground[n]))report(name+' unreachable',p.x,0,p.z)
    }
  }
  // Never count the sill or lawn as walkable, but require an opaque surface
  // below the sightline between the last step and the grass beyond the glass.
  let rimSamples=0
  for(let i=-limit;i<=limit;i++)for(let j=-limit;j<=limit;j++){
    const r=Math.hypot(i/scale,j/scale)
    if(r<=walkRadius+.00001||r>domeRadius+2)continue
    if(columns[key(i,j)])report('walkable beyond rail',i/scale,0,j/scale)
    columns[key(i,j)]=[{y:0,rim:true,floor:false}]
    rimSamples++
  }
  // Verify pipe vertices against the sloped concrete ribs and both shapes
  // of pillar. The clearance lattice below also tests the player's headroom.
  const network=new Set()
  for(const {x,z} of window.level.equipment){
    if(elevation(x,z,lower)!==null)report('walkable machine',x,lower,z)
  }
  for(const [a,b,c,d] of window.level.covers){
    for(let x=a+.12;x<b;x+=.2)for(let z=c+.1;z<d;z+=.2){
      if(elevation(x,z,0)!==0)report('inaccessible service cover',x,0,z)
    }
  }
  let meshes=0
  for(const mesh of scene.children){
    if(!mesh.isMesh||mesh.isInstancedMesh)continue
    meshes++
    const {attributes,index}=mesh.geometry
    const pos=attributes.position.array
    if(attributes.channel){
      for(let i=0;i<pos.length;i+=3){
        const x=pos[i],y=pos[i+1],z=pos[i+2]
        if(y> -1)continue
        network.add(attributes.channel.getX(i/3))
        for(const p of window.level.columns){
          const dx=Math.abs(x-p.x),dz=Math.abs(z-p.z)
          if((p.round?Math.hypot(dx,dz):Math.max(dx,dz))<p.r)
            report('pipe in pillar',x,y,z)
        }
        for(const p of window.level.braces){
          const u=p.x+p.side*4.5*(y-lower)/11.7
          if(Math.abs(x-u)<.73&&Math.abs(z-p.z)<.62)report('pipe in brace',x,y,z)
        }
      }
    }
    const mat=mesh.material
    const foliage=!!attributes.sway
    const label=foliage?'leaves':mat.color?.getHexString()||'glass'
    for(const attr of Object.values(attributes)){
      if(!attr.array.every(Number.isFinite))report('invalid '+attr.name,0,0,0)
    }
    const idx=index?.array
    for(let k=0;k<(idx?.length??pos.length/3);k+=3){
      const a=3*(idx?idx[k]:k),b=3*(idx?idx[k+1]:k+1),c=3*(idx?idx[k+2]:k+2)
      const ax=pos[a],az=pos[a+2],bx=pos[b],bz=pos[b+2],cx=pos[c],cz=pos[c+2]
      const ay=pos[a+1],by=pos[b+1],cy=pos[c+1]
      if(Math.max(ay,by,cy)<lower-.22||Math.min(ay,by,cy)>25)continue
      const det=(bx-ax)*(cz-az)-(bz-az)*(cx-ax)
      if(Math.abs(det)<1e-10)continue
      const x0=Math.max(-limit,Math.ceil(Math.min(ax,bx,cx)*scale)),x1=Math.min(limit,Math.floor(Math.max(ax,bx,cx)*scale))
      const z0=Math.max(-limit,Math.ceil(Math.min(az,bz,cz)*scale)),z1=Math.min(limit,Math.floor(Math.max(az,bz,cz)*scale))
      for(let i=x0;i<=x1;i++)for(let j=z0;j<=z1;j++){
        const list=columns[key(i,j)]
        if(!list)continue
        const x=i/scale,z=j/scale
        const u=((x-ax)*(cz-az)-(z-az)*(cx-ax))/det
        const v=((z-az)*(bx-ax)-(x-ax)*(bz-az))/det
        if(u<-.00001||v<-.00001||u+v>1.00001)continue
        const h=ay+(by-ay)*u+(cy-ay)*v
        for(const p of list){
          const dy=h-p.y
          if(!mat.transparent&&!foliage&&Math.abs(dy)<.2)p.floor=true
          if(!p.rim&&dy>(foliage?1.44:.25)&&dy<1.92)report('clearance '+label+' @ '+p.y.toFixed(1),x,h,z)
        }
      }
    }
  }
  for(let i=-limit;i<=limit;i++)for(let j=-limit;j<=limit;j++){
    for(const p of columns[key(i,j)]??[])if(!p.floor)report(p.rim?'gap at dome':'missing floor',i/scale,p.y,j/scale)
  }
  const glassTriangles=window.level.checkGlass(scene,report,window.level.advance)
  // Sample longer than the slowest lap. At each pose allow for both extrema
  // of the shader's tail sweep, including the tight turns at the end panels.
  const {advance,time,tower,Matrix4,Vector3}=window.level
  const schools=scene.children.filter(m=>m.geometry?.attributes.traits)
  const matrix=new Matrix4(),point=new Vector3()
  let fish=0
  for(const mesh of schools)fish+=mesh.count
  const regions=new Set(schools.filter(m=>m.count).map(m=>m.geometry.attributes.traits.getZ(0)))
  if(regions.size!==3||!fish)report('missing school',0,0,0)
  for(let step=0;step<240;step++){
    time.value=step*.25
    advance()
    for(const mesh of schools){
      const {position,traits}=mesh.geometry.attributes
      for(let i=0;i<mesh.count;i++){
        mesh.getMatrixAt(i,matrix)
        const round=traits.getZ(i)
        for(let j=0;j<position.count;j++){
          const stroke=.227*Math.max(0,.135-position.getX(j))**2
          for(let sign=-1;sign<=1;sign+=2){
            point.fromBufferAttribute(position,j)
            point.z+=sign*stroke
            point.applyMatrix4(matrix)
            const {x,y,z}=point
            if(round===2){
              const inside=window.level.portholes.some(p=>{
                const u=(x-p.x)*Math.cos(p.yaw)-(z-p.z)*Math.sin(p.yaw)
                const d=(x-p.x)*Math.sin(p.yaw)+(z-p.z)*Math.cos(p.yaw)
                return d>-.766&&d<0&&Math.hypot(u,y-p.y)<p.r-.055
              })
              if(!inside)report('fish outside porthole',x,y,z)
              continue
            }
            const r=round?Math.hypot(x-tower.x,z-tower.z):Math.hypot(x,z)
            const a=Math.atan2(z,x)
            const inside=round?r<2.814&&y>.19&&y<13:r>12.16&&r<13.22&&y>.47&&y<3.96&&a>1.33&&a<2.33
            if(!inside)report('fish outside tank',x,y,z)
          }
        }
      }
    }
  }
  if(network.size!==5)report('missing supply line',0,0,0)
  return {summary:{meshes,channels:network.size,obstacles:obstacles.length,paths:paths.length,decks:decks.length,samples,rimSamples,fish,glassTriangles},issues}
}
