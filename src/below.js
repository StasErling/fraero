// Plan dimensions are in the same coordinates as the tiled surface.
// Each stair runs east or west. Its first end is always the higher landing.
export const upper=-6,lower=-13
export const stairs=[
  {x:13,z:24.5,dir:1,top:0,bottom:upper,width:4,length:12,zone:0},
  {x:-29,z:27.5,dir:1,top:0,bottom:upper,width:4,length:12,zone:1},
  {x:15,z:8,dir:1,top:upper,bottom:lower,width:3.4,length:14,zone:0},
  {x:39,z:-6,dir:-1,top:upper,bottom:lower,width:3.4,length:14,zone:0},
  {x:9,z:-29,dir:-1,top:upper,bottom:lower,width:3.6,length:14,zone:2},
  {x:13,z:-29,dir:1,top:upper,bottom:lower,width:3.6,length:14,zone:2}
]
export const entries=stairs.slice(0,2)
export const opening=8
export const halls=[
  [11,43,-15,17],[-21,7,-15,17],[-13,35,-39,-19]
]
export const links=[[7,11,-1,3],[-9,-5,-19,-15],[25,29,-19,-15]]
export const landings=entries.map(s=>[s.x+12,s.x+16,17,s.z+2])
export const decks=[]
for(const [a,b,c,d] of halls){
  decks.push([a,b,c,c+4],[a,b,d-4,d],[a,a+4,c+4,d-4],[b-4,b,c+4,d-4])
}
// Broad crossings remain clear of the supports. Split the green crossing
// at its junction to avoid coplanar faces on the deck.
decks.push([15,39,-1,3],[-17,3,-1,3],[-9,-5,-11,-1],[-9,-5,3,13],[9,13,-35,-23])
const upperPlan=[...decks,...landings,...links],lowerPlan=[...halls,...links]
export const columns=[]
for(const x of [-14,0])for(const z of [-8,-3.6,5.6,10])
  columns.push({x,z,r:1.05,round:z===-3.6||z===5.6})
export const braces=[]
for(const side of [-1,1])for(const z of [-9.4,-3,5,11.2])
  braces.push({x:27+side*6,z,side})

const inside=(plan,x,z)=>plan.some(r=>x>=r[0]&&x<=r[1]&&z>=r[2]&&z<=r[3])
const radius=.29
// Surface collision is independent of the rooms beneath the pools. Return
// undefined for the original navigation to handle, null for a solid barrier.
export function underground(x,z,y){
  if(y>.23)return
  if(y>=-.22){
    for(const s of entries){
      const u=x-s.x,v=Math.abs(z-s.z)
      if(u<0||u>opening+.36||v>2.36)continue
      if(v>1.65||u>opening)return null
      if(u*.5> -y+.22)return null
      return -u*.5
    }
    return
  }
  for(const s of stairs){
    const u=(x-s.x)*s.dir,v=Math.abs(z-s.z)
    if(u<0||u>s.length||v>s.width/2+radius)continue
    const h=s.top-u*.5
    if(Math.abs(h-y)<.22){
      if(v>s.width/2-radius)return null
      return h
    }
    if(y<h&&h-y<2.45)return null
  }
  const high=Math.abs(y-upper)<.22
  if(!high&&Math.abs(y-lower)>=.22)return null
  const plan=high?upperPlan:lowerPlan
  // Keep a foot radius at parapets, except where a stair joins the deck.
  for(const [dx,dz] of offsets){
    const px=x+dx,pz=z+dz
    if(inside(plan,px,pz))continue
    if(!stairs.some(s=>{
      if(Math.abs(pz-s.z)>s.width/2)return false
      const u=(px-s.x)*s.dir
      return u>=0&&u<=s.length&&
        ((s.top===(high?upper:lower)&&u<.35)||(s.bottom===(high?upper:lower)&&u>s.length-.35))
    }))return null
  }
  for(const p of equipment){
    const dx=Math.abs(x-p.x),dz=Math.abs(z-p.z)
    if(p.r?dx*dx+dz*dz<(p.r+radius)**2:dx<p.w+radius&&dz<p.d+radius)return null
  }
  if(!high){
    for(const p of columns){
      const dx=Math.abs(x-p.x),dz=Math.abs(z-p.z)
      if((p.round?Math.hypot(dx,dz):Math.max(dx,dz))<p.r+radius)return null
    }
    for(const p of braces){
      const u=(x-p.x)*p.side
      if(u> -1.12&&u<1.98&&Math.abs(z-p.z)<1.02)return null
    }
  }
  return high?upper:lower
}
const offsets=[[0,0],[radius,0],[-radius,0],[0,radius],[0,-radius],
  [.21,.21],[.21,-.21],[-.21,.21],[-.21,-.21]]

// Flight still passes through structures. Constrain only the outer envelope
// so that the camera cannot see the back of the shells from empty space.
const flightPlan=[...lowerPlan,...landings,...entries.map(s=>[s.x,s.x+12,s.z-2,s.z+2])]
export function flyBelow(p,delta){
  const canMove=(x,z)=>offsets.every(([dx,dz])=>inside(flightPlan,x+dx,z+dz))
  if(canMove(p.x+delta.x,p.z))p.x+=delta.x
  if(canMove(p.x,p.z+delta.z))p.z+=delta.z
  let ground=p.z>17?upper:lower,ceiling=-1.35
  for(const s of entries){
    if(Math.abs(p.z-s.z)>2||p.x<s.x||p.x>s.x+12)continue
    const u=p.x-s.x
    ground=-u*.5
    if(u<opening)ceiling=1.64
  }
  p.y=Math.min(ceiling,Math.max(ground+.24,p.y+delta.y))
}

// Shared foundations and surface inspection covers. Cabinet width and depth
// include the end caps and the pipework within the player's reach.
export const filters=[{x:18,z:-6,side:1},{x:36,z:8,side:-1}]
export const farms=[],stations=[]
for(const x of [-14,0])for(const z of [-5.8,7.8])farms.push({x,z,side:x===0?-1:1})
for(const x of [1,21])for(const z of [-33,-25])stations.push({x,z})
export const equipment=[
  ...filters.map(({x,z})=>({x,z,r:2.26})),
  ...filters.map(({x,z,side})=>({x:x+2.54*side,z,r:1.21})),
  ...farms.map(({x,z})=>({x,z,w:2.06,d:.95})),
  ...stations.map(({x,z})=>({x,z,w:2.24,d:1.14}))
]
// Water joins the tank at (23,-6) to the east pool. Air and power run
// between the existing planted beds at the northern and western terraces.
export const covers=[
  [25.55,30.54,-8.1,-7.06],
  [-17.96,-14.26,13.48,14.52],
  [16.24,19.72,-23.52,-22.48]
]
