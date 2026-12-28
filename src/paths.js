import {underground} from './below.js'
import { CatmullRomCurve3, Vector3 } from 'three'
import { walkRadius, basins } from './site.js'

const { PI, sin, cos, atan2, asin } = Math
const tau=2*PI
export const middle=4.8, upper=10.24
export const terrace=16, crown=22.4
export const tower={ x:15, z:16.8, radius:4.6 }
export const spring={x:-8,z:-26.5,rx:5.35,rz:3.85}
export const decks=[]
export const paths=[]
export const obstacles=[]
const barriers=new Map()
const cellKey=(x,z)=>Math.floor(x/3)+100*Math.floor(z/3)
function indexBounds(grid,item,x0,x1,z0,z1){
  for(let x=Math.floor(x0/3);x<=Math.floor(x1/3);x++){
    for(let z=Math.floor(z0/3);z<=Math.floor(z1/3);z++){
      const key=x+100*z
      if(!grid.has(key))grid.set(key,[])
      grid.get(key).push(item)
    }
  }
}

function deck(x,z,y,r){
  const node={x,z,y,r,openings:[],edges:[]}
  decks.push(node)
  return node
}
const west=deck(-12,7,middle,3.55)
const east=deck(14,-2,middle,3.9)
const reef=deck(6.6,12,middle,3.4)
const fork=deck(-15,-7,middle,3.85)
const cove=deck(-3,-17.8,middle,4.55)
export const orchard=deck(-22,6,upper,4.25)
const globe=deck(-4,1,upper,4.8)
const summit=deck(10,-16,upper,4.5)
const alcove=deck(-16,-23,8,3.8)
const lookout=deck(-2,-29.4,upper,3.55)

// A pair of stacked landings at opposite ends of each half-turn.
export const tideTower={x:40,z:0}
const inlet=deck(40,-7,0,3.25)
const pier=deck(40,7,middle,3.35)
const tide=deck(40,-7,upper,3.35)
const cape=deck(40,7,terrace,3.35)
const beacon=deck(40,-7,crown,3.85)
const northEast=deck(27,-25,terrace,5.6)
const north=deck(5,-40,terrace,6.35)
const northWest=deck(-22,-39,upper,5)
const falls=deck(-37,-26,middle,4.35)
const jetty=deck(-35,23,middle,4.6)
const island=deck(-43,5,upper,5.6)
const cliff=deck(-35,-13,terrace,5)
const southWest=deck(-29,24,terrace,5.65)
const south=deck(-7,39,terrace,6.5)
const southEast=deck(24,30,terrace,5.25)
export const halo=deck(-6,-4,crown,12)
halo.inner=7.65
export const outer={inlet,pier,tide,cape,beacon,northEast,north,northWest,falls,jetty,
  island,cliff,southWest,south,southEast}

function ground(x,z,y=0){return {x,z,y,r:0}}

// Each path meets a circular landing on a chord. The same cut defines the
// opening in its balustrade and the endpoints of both bridge rails.
function doorway(node,point,width){
  const a=atan2(point[1]-node.z,point[0]-node.x)
  const half=node.r ? asin(width/(2*node.r)) : 0
  if(node.r) node.openings.push({a,half})
  const d=node.r*cos(half)
  return {x:node.x+d*cos(a),z:node.z+d*sin(a),a}
}

function section(x,z,y,angle,width){
  const dx=-sin(angle), dz=cos(angle)
  return {x,z,y,at:(offset,h=0)=>new Vector3(x+dx*offset,y+h,z+dz*offset),
    left:new Vector3(x-dx*width/2,y,z-dz*width/2),
    right:new Vector3(x+dx*width/2,y,z+dz*width/2)}
}

function connect(name,from,to,width,via,style='walk'){
  const start=doorway(from,via[0],width)
  const end=doorway(to,via.at(-1),width)
  const spline=new CatmullRomCurve3([
    new Vector3(start.x,0,start.z),
    ...via.map(([x,z])=>new Vector3(x,0,z)),
    new Vector3(end.x,0,end.z)
  ])
  const stairs=from.y!==to.y && style!=='ramp'
  const count=stairs?Math.round(Math.abs(to.y-from.y)/.16):Math.ceil(spline.getLength()/.6)
  const rows=[]
  for(let i=0;i<=count;i++){
    const t=i/count
    const p=spline.getPointAt(t)
    // Measure the direction over several treads so the inner railing cannot
    // fold back on itself at a sharp turn close to a doorway.
    const span=2.5/count
    const dir=spline.getPointAt(Math.min(1,t+span)).sub(spline.getPointAt(Math.max(0,t-span)))
    let angle=atan2(dir.z,dir.x)
    if(i===0)angle=start.a
    if(i===count)angle=end.a+PI
    rows.push(section(p.x,p.z,from.y+(to.y-from.y)*t,angle,width))
  }
  paths.push({name,width,rows,stairs,style})
}

connect('pool',ground(-11.25,19.5),west,3.35,[[-13.65,15.8],[-13.55,12.1]])
connect('reef',west,reef,3.7,[[-7.6,10.2],[-2.8,12.45],[2.25,12.9]])
connect('grove',west,fork,3.2,[[-15.15,2.4],[-16,-2]])
connect('river',fork,east,4.25,[[-9.5,-4.75],[-3,-3.3],[4,-2.1],[8.6,-1.7]],'river')
connect('shade',fork,cove,2.85,[[-12.6,-11.9],[-9,-15.65]])
connect('orchids',cove,east,3.15,[[3.3,-17.4],[8,-13.1],[11.8,-7.65]])
connect('east',east,reef,3.35,[[14.2,3.5],[12.35,8.2]])
connect('bay',ground(27.1,6.9),east,3.25,[[24.6,2.15],[21,-.5]])
connect('cascade',fork,orchard,3.1,[[-20.3,-5.7],[-23.1,-3.3],[-23.25,1.15]])
connect('canopy',orchard,globe,3.65,[[-16.4,6.2],[-10,3.35]])
connect('sky',globe,summit,2.9,[[-.6,-4.35],[2.8,-11.8]])
connect('ridge',east,summit,2.95,[[17.8,-6.55],[18.6,-11.85],[15.6,-15.15]])
connect('hidden',cove,alcove,2.6,[[-8.75,-20.4],[-11.55,-21]])
connect('atrium',alcove,lookout,2.85,[[-12.75,-27.55],[-9.55,-29.67],[-6.85,-29.93]],'ramp')
connect('gallery',lookout,summit,3.1,[[3.25,-28.1],[8.95,-25.5],[10.61,-22.05]],'tunnel')

// The eastern stair winds continuously from the lagoon to the top crossing.
connect('inlet',ground(28.7,-6.8),inlet,3.3,[[32,-7.3],[35.4,-7.1]],'low')
connect('breakwater',inlet,ground(37,-23),2.65,[[40,-12],[39,-17.5]],'low')
for(const [i,from] of [inlet,pier,tide,cape].entries()){
  const side=i%2===0?1:-1
  const turn=[[4.55,-6],[6.55,-3.15],[7.25,0],[6.55,3.15],[4.55,6]]
  connect('tide-'+i,from,[pier,tide,cape,beacon][i],3.05,
    turn.map(([x,z])=>[tideTower.x+x*side,tideTower.z+z*side]))
}
connect('beach',pier,ground(28,21),3.7,[[38.8,12.25],[35.3,18.1],[31.6,20.25]])
connect('headland',tide,northEast,3.3,[[39.3,-12.1],[36.7,-19.2],[33.5,-22.6]])
connect('reef-stair',summit,northEast,3.45,[[15.65,-20.4],[19.9,-23.9]])
connect('estuary',northEast,north,5.65,[[22.75,-31.25],[17,-36.6],[13,-38.5]],'river')
connect('north-bank',north,northWest,4.15,[[-3.4,-44.3],[-10.6,-46.25],[-17.2,-44.3]],'ramp')
connect('wintergarden',lookout,northWest,3.8,[[-3.35,-35.4],[-10,-37],[-15,-35]],'tunnel')

// Two routes cross the western water at different heights.
connect('ledge',northWest,falls,3.65,[[-28.45,-37.6],[-33.35,-34],[-35.8,-31.3]])
connect('shore',falls,ground(-50,-13.6),3.25,[[-42.5,-25.4],[-47.9,-20.45]])
connect('canal',falls,jetty,4.9,[[-35.8,-19],[-35.5,-10],[-37.35,1],[-36.95,9],[-35,16]],'river')
connect('landing',jetty,ground(-20,34),3.5,[[-30.4,28.3],[-26.5,31.9],[-22.4,33.2]])
connect('island',jetty,island,3.4,[[-40.8,20.15],[-43.5,15.25],[-43.35,11.9]])
connect('waterfall',island,cliff,3.45,[[-44,-2.8],[-41.8,-8.25],[-40.5,-10.65]])
connect('treetops',cliff,southWest,5.3,[[-34,-5.7],[-36.4,5.6],[-35.5,12.45],[-34,18]])
connect('garden-stair',orchard,southWest,3.35,[[-23,12.15],[-26,16.3],[-27,17.65]])

// Leave the southern sky open above the original pool.
connect('strand',southWest,south,5.75,[[-24,29.8],[-18.6,35.6],[-15.1,37.35]])
connect('sunwalk',south,southEast,4.7,[[1.7,40.5],[11,39.7],[18.75,35.3]])
connect('sunrise',southEast,cape,4.4,[[30.25,26.8],[36.8,19.75],[39.8,12.5]])

connect('high-east',beacon,halo,3.75,[[37.5,-13.6],[29,-15],[14,-9.6],[8.8,-7.5]])
connect('high-north',north,halo,4.4,[[4,-31.3],[1.2,-24.3],[-2.35,-18.7]])
connect('high-west',southWest,halo,3.8,[[-21.8,20.65],[-16.8,14.3],[-14.45,8.35]])

connect('spire',globe,ground(tower.x,tower.z-tower.radius,upper),3,
  [[1.45,3.25],[6.7,9.3],[11.3,11.9],[13.7,12.2]])
connect('lagoon',ground(-9.45,5.25),ground(4.6,-9.65),2.15,
  [[-5.65,2.3],[.85,.85],[3.25,-2.35],[3.6,-6.8]],'low')

const spiral=[]
for(let i=0;i<=64;i++){
  const a=tau*i/64
  spiral.push(section(tower.x+tower.radius*sin(a),tower.z-tower.radius*cos(a),
    upper*(1-i/64),a,3))
}
paths.push({name:'helix',rows:spiral,width:3,stairs:true,style:'helix'})

export function barrier(a,b,r=.04){
  const dx=b.x-a.x,dz=b.z-a.z
  const length2=dx*dx+dz*dz
  if(length2<1e-8)return
  const padding=r+.26
  indexBounds(barriers,{a,dx,dz,dy:b.y-a.y,length2,r},
    Math.min(a.x,b.x)-padding,Math.max(a.x,b.x)+padding,
    Math.min(a.z,b.z)-padding,Math.max(a.z,b.z)+padding)
}

for(const node of decks){
  const {openings,x,y,z,r}=node
  if(node.inner){
    obstacles.push({x,z,r:node.inner,base:y,top:y+1})
  }
  openings.sort((a,b)=>a.a-b.a)
  for(let i=0;i<openings.length;i++){
    const start=openings[i].a+openings[i].half
    const next=openings[(i+1)%openings.length]
    const end=next.a-next.half+(i===openings.length-1?tau:0)
    node.edges.push([start,end])
    const steps=Math.ceil((end-start)*r/.5)
    let point=new Vector3(x+r*cos(start),y,z+r*sin(start))
    for(let k=1;k<=steps;k++){
      const a=start+(end-start)*k/steps
      const nextPoint=new Vector3(x+r*cos(a),y,z+r*sin(a))
      barrier(point,nextPoint)
      point=nextPoint
    }
  }
}

// Index only walkable faces. A single column can contain several floors.
const cells=new Map()
function face(a,b,c,stairs){
  const ux=b.x-a.x,uz=b.z-a.z,vx=c.x-a.x,vz=c.z-a.z
  const determinant=ux*vz-uz*vx
  const triangle={stairs,heightAt(x,z){
    const u=((x-a.x)*vz-(z-a.z)*vx)/determinant
    const v=((z-a.z)*ux-(x-a.x)*uz)/determinant
    if(u<-.00001||v<-.00001||u+v>1.00001)return null
    return a.y+u*(b.y-a.y)+v*(c.y-a.y)
  }}
  indexBounds(cells,triangle,Math.min(a.x,b.x,c.x),Math.max(a.x,b.x,c.x),
    Math.min(a.z,b.z,c.z),Math.max(a.z,b.z,c.z))
}
for(const {rows,style,width,stairs} of paths){
  const offset=style==='river'?width/2-1.42:width/2
  if(style==='river'){
    for(const row of [rows[0],rows.at(-1)])barrier(row.at(offset),row.right)
  }
  for(let i=1;i<rows.length;i++){
    const a=rows[i-1],b=rows[i]
    const rightA=a.at(offset),rightB=b.at(offset)
    face(a.left,rightA,rightB,stairs)
    face(a.left,rightB,b.left,stairs)
    barrier(a.left,b.left)
    barrier(rightA,rightB)
  }
}

export function elevation(x,z,current){
  if(x*x+z*z>walkRadius**2)return null
  const level=underground(x,z,current)
  if(level!==undefined)return level
  let y=null
  if(current<.23 && x*x+z*z>10.33**2 && Math.hypot(x/7.09,(z-21)/5.76)>1
    && Math.hypot((x-spring.x)/(spring.rx+.34),(z-spring.z)/(spring.rz+.34))>1
    && !basins.some(p=>((x-p.x)/(p.rx+.34))**2+((z-p.z)/(p.rz+.34))**2<=1))y=0
  for(const node of decks){
    if(Math.abs(node.y-current)<.22 && (node.x-x)**2+(node.z-z)**2<=node.r**2)y=node.y
  }
  const key=cellKey(x,z)
  const faces=cells.get(key)
  if(faces){
    for(const triangle of faces){
      const h=triangle.heightAt(x,z)
      if(h===null)continue
      const delta=h-current
      if(Math.abs(delta)<.22)y=h
      else if(delta>0 && delta<2.38 && triangle.stairs)return null
    }
  }
  if(y===null || Math.abs(y-current)>.22)return null
  for(const p of obstacles){
    if(y<(p.base??0)-1.75 || y>=(p.top??2.3))continue
    if((p.x-x)**2+(p.z-z)**2<(p.r+.29)**2)return null
  }
  for(const {a,dx,dz,dy,length2,r} of barriers.get(key)??[]){
    const t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/length2))
    const gap=a.y+t*dy-y
    if(gap< -1.05 || gap>2.32)continue
    if((x-a.x-t*dx)**2+(z-a.z-t*dz)**2<(.26+r)**2)return null
  }
  return y
}
