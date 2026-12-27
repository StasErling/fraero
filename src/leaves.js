import * as T from 'three'
import { atlas, columns, rows } from './botany.js'
import { sunDirection } from './optics.js'

const {cos,sin,PI}=Math
export function nursery(time,zone){
  let seed=728
  const rnd=()=>((seed=Math.imul(seed,16807)>>>0)/4294967296)
  const patches=new Map()
  const ivy={positions:[],colors:[],uv:[],motion:[],indices:[]}
  const short=[],branches=[]
  function patch(x,z){
    const key=zone(x,z)
    if(!patches.has(key))patches.set(key,{positions:[],colors:[],uv:[],motion:[],indices:[]})
    return patches.get(key)
  }
  // Fold a frond along its spine and curl its edges. A whole crown can
  // share a single draw with the underplanting and nearby hanging gardens.
  function sheet(id,x,y,z,angle,length,rise,fall,width,steps,tint){
    const {positions,colors,uv,motion,indices}=patch(x,z)
    const dx=cos(angle),dz=sin(angle),palm=id===1
    const cols=id===5||id===6||steps<=2?2:3
    const twist=(rnd()-.5)*(palm?.59:1.04),bend=(rnd()-.5)*width*.95
    const hue=rnd()-.5
    for(let i=0;i<=steps;i++){
      const u=i/steps,arch=sin(u*PI)
      const reach=length*u
      const curl=cols===2?0:palm?.17+.47*u:.12+.33*arch
      const value=tint*(.38+.91*u+.14*arch)
      for(let j=0;j<cols;j++){
        const s=j/(cols-1),w=width*(s*2-1)
        const offset=w+bend*arch
        const fold=Math.abs(w)*curl-twist*w*u
        const index=positions.length/3
        positions.push(x+dx*reach-dz*offset,y+rise*u-fall*u*u-fold,z+dz*reach+dx*offset)
        colors.push(value*(.85+.22*u+.42*hue),value,value*(1.34-.38*u-hue*.52))
        uv.push(((id%columns)+.007+s*.986)/columns,1-(Math.floor(id/columns)+.007+(1-u)*.986)/rows)
        motion.push(u*u*Math.min(.078,(Math.abs(rise)+length+fall)*.018))
        if(i>0&&j>0)indices.push(index-cols-1,index-cols,index,index-cols-1,index,index-1)
      }
    }
  }
  function shrub(x,y,z,s,count=9,facing){
    const rot=rnd()*PI*2
    const kind=rnd(),broad=kind<.32?4:kind<.56?7:0
    const fern=kind>.79
    for(let i=0;i<count;i++){
      const t=(i+rnd()*.78)/count,spin=rot+i*2.4+rnd()*.42
      const angle=facing===undefined?spin:facing+1.32*sin(spin)
      const id=fern||i===0?2:broad
      const d=s*(.87+.22*rnd())
      const w=id===4?.31:id===2?.2:id===7?.227:.177
      sheet(id,x,y,z,angle,d*(.86-.48*t),d*(1.04+.56*t+.21*rnd()),d*(.98-.48*t),
        d*w*(.83+rnd()*.33),count<=4||id===2&&s<.65?2:3,.71+.36*t+rnd()*.42)
    }
    for(let i=0;i<2;i++){
      const grass=kind<.22
      sheet(grass?6:2,x,y,z,facing===undefined?rot+1.55+i*2.85:facing+(i?1.13:-1.13),s*.54,s*(.88+rnd()*.33),s*.61,
        s*(grass?(facing===undefined?.47:.32):.19),2,.85+.4*rnd())
    }
    if(count>=6&&s>.42&&rnd()<.17)sheet(5,x,y,z,rot,s*.22,s*1.12,0,s*.32,2,1.21)
  }
  function border(x,z,y,r,t){
    const s=Math.min(.59,r*.42)
    const kind=sin(t*3+x)>.53?6:2
    sheet(kind,x+.8*r*cos(t),y,z+.8*r*sin(t),t+.22,s,s*.86,s*.94,s*.58,2,.97)
  }
  function crown(x,y,z,h){
    const rot=rnd()*PI*2
    for(let i=0;i<21;i++){
      const f=i/21
      sheet(1,x,y,z,rot+i*2.4+rnd()*.29,h*(.404+.21*sin(PI*f)-rnd()*.044),
        h*(.258+.59*f+.048*rnd()),h*(.556+.035*rnd()),
        h*(.104+rnd()*.024),7,.87+.38*f+rnd()*.24)
    }
  }
  function cascade(x,y,z,angle,size,byGlass=false){
    const dx=cos(angle),dz=sin(angle)
    const height=.37+rnd()*.21+size*.13
    // Root the upright foliage in the soil, leaving the lip for the ivy.
    const setback=byGlass?.09:0
    shrub(x-dx*setback,y,z-dz*setback,byGlass?Math.min(height,.61):height,4,byGlass?angle:undefined)
    const {positions,colors,uv,motion,indices}=ivy
    const first=indices.length,coarse=short.length
    // Local coordinates point out of the sill and along its edge. Each leaf
    // shares its attachment point and wind displacement with a node of the stem.
    function point(out,across,h,u,v,value,sway,warm){
      positions.push(x+dx*out-dz*across,y+h,z+dz*out+dx*across)
      uv.push((3.007+.986*u)/columns,1-(.993-.986*v)/rows)
      motion.push(sway)
      colors.push(value*warm,value,value*(2.1-warm))
    }
    const count=size>1.3?3:2
    for(let i=0;i<count;i++){
      const side=i===0?0:i===1?1:-1
      const phase=rnd()*PI*2,spread=.14+.095*rnd()
      const length=size*(i===0?1:.4+.41*rnd())
      const n=Math.max(3,Math.ceil(length/.175))
      const warm=.38+rnd()*.68,tint=.56+rnd()*.52
      let prev
      for(let j=-2;j<=n;j++){
        const u=Math.max(j,0)/n
        const depth=.29+.06*side+.056*sin(phase+u*5)
        const out=j===-2?-.08:j===-1?.085:depth
        const h=j===-2?0:j===-1?.192:.057-u*length
        const across=spread*side*(.66+.48*u)+.055*cos(phase+u*6)
        const sway=.032*u*u,r=.011-.006*u
        const row=positions.length/3
        for(let k=0;k<3;k++){
          const a=k*2*PI/3
          point(out+r*cos(a),across+r*sin(a),h,.5,.5,.58,sway,1.08)
          if(prev!==undefined){
            const next=(k+1)%3
            indices.push(prev+k,row+k,row+next,prev+k,row+next,prev+next)
          }
        }
        if(prev!==undefined)short.push(prev+1,row+1,row+2,prev+1,row+2,prev+2)
        prev=row
        if(j<0)continue
        const sign=(j+i)%2?1:-1
        const a=sign*(.48+rnd()*.83)
        const lean=.34+rnd()*.67
        const tilt=(rnd()-.5)*1.44
        const len=(.235+.118*rnd())*(1-.39*u)
        const light=tint*(.7+rnd()*.41)
        for(let k=0;k<3;k++){
          const t=k*.5
          const run=len*t*(lean-.28*t)
          for(let q=-1;q<=1;q++){
            const w=q*.47*len
            const fold=Math.abs(w)*.46+tilt*w
            const offset=run-fold*.67
            point(out+cos(a)*offset-sin(a)*w,across+sin(a)*offset+cos(a)*w,
              h-len*t*(.46+.47*t)-fold*.6,(q+1)/2,t,light*(.66+.6*t-.13*Math.abs(q)),sway+t*.007,warm)
            const p=positions.length/3-1
            if(k&&q>-1)indices.push(p-4,p-3,p,p-4,p,p-1)
            if(k===2&&q===1)short.push(p-8,p-6,p,p-8,p,p-2)
          }
        }
      }
    }
    branches.push({center:new T.Vector3(x,y-size*.5,z),radius:.96+size*.5,first,coarse,
      end:indices.length,limit:short.length,detail:0})
  }
  function build(scene){
    const mat=new T.MeshLambertMaterial({map:atlas(),vertexColors:true,side:T.DoubleSide,alphaTest:.32})
    mat.onBeforeCompile=shader=>{
      shader.uniforms.clock=time
      shader.uniforms.leafSun={value:sunDirection}
      shader.vertexShader='uniform float clock; attribute float sway;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        transformed.xz+=sway*vec2(sin(clock*1.33+position.z*.82+position.x*.4),.63*sin(clock*1.13+position.x*.68));
      `)
      shader.fragmentShader='uniform vec3 leafSun;\n'+shader.fragmentShader.replace('#include <normal_fragment_begin>',`
        #include <normal_fragment_begin>
        normal=normalize(normal+.47*viewMatrix[1].xyz);
      `).replace('#include <opaque_fragment>',`
        vec3 sun=mat3(viewMatrix)*leafSun;
        vec3 eye=normalize(vViewPosition);
        float sheen=max(0.,dot(normal,normalize(eye+sun)));
        float transmitted=max(0.,-dot(sun,normal));
        outgoingLight+=diffuseColor.rgb*(vec3(.49,.45,.17)*transmitted+.12);
        outgoingLight+=vec3(.45,.58,.52)*pow(sheen,22.)*reflectedLight.directDiffuse.g;
        #include <opaque_fragment>
      `)
    }
    function foliage({positions,colors,uv,motion,indices}){
      const g=new T.BufferGeometry()
      g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
      g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
      g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
      g.setAttribute('sway',new T.Float32BufferAttribute(motion,1))
      g.setIndex(indices)
      g.computeVertexNormals()
      return new T.Mesh(g,mat)
    }
    for(const patch of patches.values()){
      const mesh=foliage(patch)
      mesh.receiveShadow=mesh.castShadow=true
      scene.add(mesh)
    }
    patches.clear()
    // Keep every individual leaf at distance but use just its four corners.
    // Pack the visible indices into a single draw only when the selection changes.
    const mesh=foliage(ivy),g=mesh.geometry
    const fine=g.index.array,coarse=new Uint32Array(short)
    // The geometry now owns compact, typed copies of the construction arrays.
    for(const channel of Object.values(ivy))channel.length=0
    short.length=0
    const active=new T.BufferAttribute(new Uint32Array(fine.length),1).setUsage(T.DynamicDrawUsage)
    mesh.layers.set(1)
    mesh.frustumCulled=false
    mesh.receiveShadow=true
    scene.add(mesh)
    const frustum=new T.Frustum(),matrix=new T.Matrix4()
    return camera=>{
      frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
      let dirty=g.index!==active
      for(const b of branches){
        const d2=camera.position.distanceToSquared(b.center)
        const detail=!frustum.intersectsSphere(b)?0:d2<(b.detail===2?144:100)?2:1
        if(detail!==b.detail)dirty=true
        b.detail=detail
      }
      if(!dirty)return
      let n=0
      for(const b of branches){
        if(!b.detail)continue
        const src=b.detail===2?fine.subarray(b.first,b.end):coarse.subarray(b.coarse,b.limit)
        active.array.set(src,n)
        n+=src.length
      }
      if(g.index!==active)g.setIndex(active)
      g.setDrawRange(0,n)
      if(!n)return
      active.clearUpdateRanges()
      active.addUpdateRange(0,n)
      active.needsUpdate=true
    }
  }
  return {crown,shrub,border,cascade,build}
}
