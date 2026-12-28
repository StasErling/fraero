import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

// Bake the enamel shelf and the little brushed-metal compact separately so
// taking it removes the complete camera, including its strap, in one step.
export function compact(scene,camera){
  const parts=[]
  function add(g,color,x,y,z){
    g=g.index?g.toNonIndexed():g
    g.deleteAttribute('uv')
    g.translate(x,y,z)
    const c=new T.Color(color),colors=new Float32Array(g.attributes.position.count*3)
    for(let i=0;i<colors.length;i+=3)c.toArray(colors,i)
    g.setAttribute('color',new T.BufferAttribute(colors,3))
    parts.push(g)
  }
  function box(x,y,z,w,h,d,r,c){
    add(new RoundedBoxGeometry(w,h,d,2,r),c,x,y,z)
  }
  function bake(){
    const mesh=new T.Mesh(mergeGeometries(parts),new T.MeshPhongMaterial({
      vertexColors:true,specular:0x667788,shininess:44
    }))
    parts.length=0
    mesh.position.set(1.65,1.13,11.66)
    mesh.rotation.y=Math.PI+Math.atan2(1.65,11.66)
    mesh.layers.set(1)
    scene.add(mesh)
    return mesh
  }
  box(0,-.033,-.032,.76,.066,.39,.028,0xedfcff)
  box(0,-.054,-.032,.756,.012,.39,.005,0x43d6d2)
  box(0,-.11,-.258,.52,.19,.31,.035,0xbfdde5)
  bake()
  const silver=0xc5d2da,ink=0x192936
  box(0,.064,0,.212,.127,.056,.016,silver)
  box(0,.064,-.014,.213,.124,.006,.003,0x71858f)
  box(.084,.064,.026,.036,.121,.018,.008,0xe3e8e9)
  box(.055,.101,.03,.045,.016,.005,.002,ink)
  box(.055,.101,.033,.041,.012,.002,.001,0xfff3cc)
  box(.065,.131,0,.037,.009,.022,.004,ink)
  box(.065,.135,0,.033,.006,.019,.003,silver)
  for(const [r,z,color] of [[.053,.029,ink],[.05,.033,0xf6fbff],[.046,.038,0x8496a1],
    [.042,.043,ink],[.037,.048,silver],[.034,.051,ink],[.023,.054,0x166480],[.017,.056,0x0b183e]]){
    add(new T.CylinderGeometry(r,r,.006,40).rotateX(Math.PI/2),color,-.029,.059,z)
  }
  add(new T.SphereGeometry(.005,10,6),0xa7faff,-.022,.067,.059)
  add(new T.SphereGeometry(.004,10,6),0x8ffc39,.018,.105,.029)
  const loop=new T.CatmullRomCurve3([[.1,.09,0],[.14,.01,.01],[.239,.004,.027],
    [.27,.004,.074],[.204,.004,.09],[.132,.013,.029],[.101,.086,0]].map(p=>new T.Vector3(...p)))
  add(new T.TubeGeometry(loop,36,.003,6,false),0x207982,0,0,0)
  const body=bake()
  body.rotation.y-=.94
  const target=body.position.clone()
  target.y+=.065
  const delta=new T.Vector3(),forward=new T.Vector3()
  const hint=document.createElement('div')
  hint.id='compact'
  hint.hidden=true
  document.body.append(hint)
  let timer
  function message(text,ms){
    clearTimeout(timer)
    hint.textContent=text
    hint.hidden=false
    timer=setTimeout(()=>hint.hidden=true,ms)
  }
  function close(){
    delta.subVectors(target,camera.position)
    return delta.lengthSq()<1.9**2&&Math.hypot(camera.position.x,camera.position.z)<12
      &&camera.getWorldDirection(forward).dot(delta.normalize())>.77
  }
  return {
    prompt(enabled,flying=false){
      if(!enabled){hint.hidden=true;return}
      if(!body.visible)return
      const show=!flying&&close()
      if(show&&hint.hidden)hint.innerHTML='<kbd>E</kbd> Взять фотоаппарат'
      hint.hidden=!show
    },
    take(){
      if(!body.visible||!close())return false
      body.visible=false
      message('C — снять кадр  ·  В Vista откройте «Изображения» → «Мои снимки»',5500)
      return true
    },
    shoot(preview){
      if(body.visible)return
      preview.shutter(ok=>message(ok?'Кадр сохранён  ·  Мои снимки':'Не удалось снять кадр',1450))
    }
  }
}
