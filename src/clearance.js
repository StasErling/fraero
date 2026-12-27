import { Box3, Triangle } from 'three'
import { roofHeight } from './site.js'

// Test each planting once, while beams, rails and slabs still have independent
// bounds. The conservative envelope includes leaf width, fold and wind travel.
export function fitTrees(trees,groups){
  const volumes=[]
  for(const group of groups){
    for(const parts of group.values()){
      for(const geo of parts){
        geo.computeBoundingBox()
        volumes.push(geo)
      }
    }
  }
  const triangle=new Triangle()
  function hit(box,geo){
    if(!box.intersectsBox(geo.boundingBox))return false
    const p=geo.attributes.position,idx=geo.index?.array
    for(let i=0,n=idx?idx.length:p.count;i<n;i+=3){
      triangle.a.fromBufferAttribute(p,idx?idx[i]:i)
      triangle.b.fromBufferAttribute(p,idx?idx[i+1]:i+1)
      triangle.c.fromBufferAttribute(p,idx?idx[i+2]:i+2)
      if(box.intersectsTriangle(triangle))return true
    }
    return false
  }
  const stem=new Box3(),leaves=new Box3()
  for(const tree of trees){
    const {x,y,z,lean}=tree
    const d=tree.h*.65+Math.abs(lean)+.35
    leaves.min.set(x-d,y+.13,z-d)
    leaves.max.set(x+d,y+tree.h*1.36+.32,z+d)
    const nearby=volumes.filter(g=>leaves.intersectsBox(g.boundingBox))
    let h=tree.h
    for(;h>=2.15;h-=.15){
      const offset=lean*h/tree.h
      const radius=.64*h+.23,high=y+1.35*h+.26
      stem.min.set(x+Math.min(0,offset)-.31,y+.13,z-.31)
      stem.max.set(x+Math.max(0,offset)+.31,y+h,z+.31)
      leaves.min.set(x+offset-radius,y+.58*h-.13,z-radius)
      leaves.max.set(x+offset+radius,high,z+radius)
      const roof=roofHeight(Math.abs(x+offset)+radius,Math.abs(z)+radius)
      if(high<roof && !nearby.some(g=>hit(leaves,g)||hit(stem,g))){
        tree.lean=offset
        break
      }
    }
    tree.h=h>=2.15?h:0
  }
}
