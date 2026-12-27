import { Box3, Triangle, Vector3 } from 'three'

// Check the actual panels, including chords of curved rails and sloping bridges.
// Leaf triangles include even the transparent margins. Expand them horizontally
// by the full range of the two wind terms in the foliage vertex shader.
export function checkGlass(scene,report,advance){
  const grid=new Map()
  const key=(x,y,z)=>x+128*(y+128*z)
  function cells(box,visit){
    for(let i=Math.floor(box.min.x/2);i<=Math.floor(box.max.x/2);i++)
      for(let j=Math.floor(box.min.y/2);j<=Math.floor(box.max.y/2);j++)
        for(let k=Math.floor(box.min.z/2);k<=Math.floor(box.max.z/2);k++)
          visit(key(i,j,k))
  }
  const face=new Triangle(),bounds=new Box3()
  function triangles(mesh,visit){
    const {index,attributes:{position,sway}}=mesh.geometry
    const ix=index?.array
    const length=Math.min(mesh.geometry.drawRange.count,ix?.length??position.count)
    for(let i=0;i<length;i+=3){
      const a=ix?ix[i]:i,b=ix?ix[i+1]:i+1,c=ix?ix[i+2]:i+2
      face.a.fromBufferAttribute(position,a)
      face.b.fromBufferAttribute(position,b)
      face.c.fromBufferAttribute(position,c)
      bounds.makeEmpty().expandByPoint(face.a).expandByPoint(face.b).expandByPoint(face.c)
      visit(sway?Math.max(sway.getX(a),sway.getX(b),sway.getX(c)):0)
    }
  }
  const edges=t=>[t.b.clone().sub(t.a),t.c.clone().sub(t.b),t.a.clone().sub(t.c)]
  let panels=0
  for(const mesh of scene.children){
    if(!mesh.isMesh||mesh.isInstancedMesh||!mesh.material.uniforms?.density)continue
    triangles(mesh,()=>{
      const pane={tri:face.clone(),box:bounds.clone(),normal:face.getNormal(new Vector3()),edges:edges(face)}
      cells(bounds,k=>{
        if(!grid.has(k))grid.set(k,[])
        grid.get(k).push(pane)
      })
      panels++
    })
  }
  if(!panels)throw Error('Missing glass geometry')
  // Separating axes for two triangles: both normals and all edge products.
  const axis=new Vector3(),normal=new Vector3(),point=new Vector3(),pad=new Vector3()
  function separate(n,t){
    const a=face.a.dot(n),b=face.b.dot(n),c=face.c.dot(n)
    const x=t.a.dot(n),y=t.b.dot(n),z=t.c.dot(n)
    const margin=Math.abs(n.x)*pad.x+Math.abs(n.z)*pad.z
    return Math.max(a,b,c)+margin<Math.min(x,y,z)||Math.max(x,y,z)+margin<Math.min(a,b,c)
  }
  const sides=[new Vector3(),new Vector3(),new Vector3()]
  const check=k=>{
    for(const pane of grid.get(k)??[]){
      if(!bounds.intersectsBox(pane.box)||separate(pane.normal,pane.tri))continue
      if(separate(face.getNormal(normal),pane.tri))continue
      sides[0].subVectors(face.b,face.a)
      sides[1].subVectors(face.c,face.b)
      sides[2].subVectors(face.a,face.c)
      if(sides.some(a=>pane.edges.some(b=>separate(axis.crossVectors(a,b),pane.tri))))continue
      face.getMidpoint(point)
      report('foliage at glass',point.x,point.y,point.z)
    }
  }
  function foliage(mesh){
    triangles(mesh,sway=>{
      pad.set(sway+.003,0,.63*sway+.003)
      bounds.expandByVector(pad)
      cells(bounds,check)
    })
  }
  const plants=scene.children.filter(m=>m.geometry?.attributes.sway)
  for(const mesh of plants)foliage(mesh)
  advance()
  for(const mesh of plants)if(Number.isFinite(mesh.geometry.drawRange.count))foliage(mesh)
  return panels
}
