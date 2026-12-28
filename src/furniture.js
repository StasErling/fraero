import * as T from 'three'

// Cross sections of the moulded shells and upholstery. The same profile can
// face upwards for the seat, or tilt back slightly for the lumbar cushion.
const pearl=0xfafdfb,seal=0x193e51,edge=0x426577
export const fabrics={
  lime:[0xb6df43,0x53851d,0xeaffb0],
  lagoon:[0x27c6d6,0x087a92,0xb7faff],
  ocean:[0x439bdc,0x245792,0xc0ecff],
  mint:[0x39dab2,0x107470,0xb5ffdf]
}

export function seating({add,cylinder,arc,obstacles,white,silver,mint,shrub}){
  const material=new T.MeshPhongMaterial({vertexColors:true,specular:0x51616a,shininess:39})
  material.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      float rim=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
      outgoingLight+=vec3(.11,.18,.2)*pow(rim,3.);
      #include <opaque_fragment>
    `)
  }
  function seat(x,z,angle,style,level=0){
    const [main,dark,welt]=style
    const positions=[],indices=[],colors=[],uv=[]
    const point=new T.Vector3(),colour=new T.Color()
    const corners=6,sides=corners*4
    function panel(cx,cy,cz,w,d,r,profile,tilt=0,slope=0){
      const offset=positions.length/3
      for(let j=0;j<profile.length;j++){
        const [inset,h,hex,shade=1]=profile[j]
        const halfW=w/2-inset,halfD=d/2-inset
        const radius=Math.min(halfW,halfD,Math.max(.008,r-inset))
        colour.setHex(hex).multiplyScalar(shade)
        for(let i=0;i<sides;i++){
          const corner=Math.floor(i/corners),phi=(corner+i%corners/(corners-1))*Math.PI*.5
          const u=(corner===0||corner===3?1:-1)*(halfW-radius)+radius*Math.cos(phi)
          const v=(corner<2?1:-1)*(halfD-radius)+radius*Math.sin(phi)
          const height=h-slope*v
          point.set(cx+u,cy+height*Math.cos(tilt)-v*Math.sin(tilt),
            cz+height*Math.sin(tilt)+v*Math.cos(tilt))
          positions.push(point.x,point.y,point.z)
          const seam=Math.max(0,(tilt?v:-v)/d*2)
          const ambient=1-seam*.49-.13*Math.abs(u)/w
          colors.push(colour.r*ambient,colour.g*ambient,colour.b*ambient)
          uv.push(i/sides,j/profile.length)
          if(j){
            const a=offset+(j-1)*sides+i,b=offset+(j-1)*sides+(i+1)%sides
            indices.push(a,a+sides,b,b,a+sides,b+sides)
          }
        }
      }
      const top=offset+(profile.length-1)*sides
      for(let i=1;i<sides-1;i++){
        indices.push(offset,offset+i,offset+i+1,top,top+i+1,top+i)
      }
    }
    const shell=[
      [.112,-.098,edge],[.073,-.095,pearl,.72],[.029,-.071,pearl],
      [.005,-.033,pearl],[0,.014,pearl],[.012,.052,pearl],
      [.041,.081,pearl],[.062,.09,pearl],[.071,.09,edge],[.08,.087,seal]
    ]
    const cushion=[
      [.061,-.09,seal],[.022,-.073,dark],[.004,-.043,dark],[0,-.013,main,.81],
      [.001,.022,main],[.006,.035,dark],[.006,.044,welt],[.01,.053,welt],
      [.014,.056,main],[.044,.081,main],[.088,.095,main,1.08],[.154,.1,main]
    ]
    // Floating shell on a swivel base, with a shadow gap under the cushion.
    panel(0,.29,0,1.39,1.28,.335,shell)
    panel(0,.399,.04,1.09,1.11,.26,[[.06,-.05,seal],[0,0,seal],[.03,.024,dark]])
    panel(0,.487,.09,1.045,1.035,.243,cushion)
    const tilt=Math.PI/2-.155
    panel(0,.796,-.517,1.365,.988,.288,shell,tilt)
    panel(0,.851,-.395,1.137,.798,.227,cushion,tilt)
    // Recessed coloured grip on the rear of the backrest.
    panel(0,1.03,-.647,.68,.102,.051,[
      [.017,-.022,main],[.012,-.023,welt],[.007,-.022,dark],[0,-.013,seal],[0,.013,pearl]
    ],tilt)
    for(const sign of [-1,1]){
      const arm=sign*.59
      panel(arm,.535,-.015,.227,1.074,.112,[
        [.074,-.228,edge],[.035,-.206,pearl,.7],[.008,-.15,pearl],
        [0,.064,pearl],[.01,.112,pearl],[.033,.136,pearl],[.045,.139,seal]
      ],0,.095)
      panel(arm,.694,-.012,.187,.987,.09,[
        [.03,-.034,seal],[0,-.016,dark],[.001,.008,main],[.012,.021,main],[.052,.033,main]
      ],0,.095)
    }
    const g=new T.BufferGeometry()
    for(const [name,data,size] of [['position',positions,3],['color',colors,3],['uv',uv,2]]){
      g.setAttribute(name,new T.Float32BufferAttribute(data,size))
    }
    g.setIndex(indices)
    g.computeVertexNormals()
    add(g.rotateY(angle),material,x,level,z)
    inset(x,level+.018,z,.478,.056,seal,.482)
    cylinder(x,level+.075,z,.48,.066,silver,.417)
    inset(x,level+.156,z,.417,.108,0x899eaa,.24)
    arc(x,level+.118,z,.396,0,2*Math.PI,.017,mint)
    obstacles.push({x,z,r:.78,base:level,top:level+1.31,contact:true})
  }

  // The small fittings pack into the upholstery batch, including both tables.
  function inset(x,y,z,r,h,hex,top=r){
    const geo=new T.CylinderGeometry(top,r,h,32)
    const color=new T.Color(hex)
    const data=new T.BufferAttribute(new Float32Array(geo.attributes.position.count*3),3)
    for(let i=0;i<data.count;i++)data.setXYZ(i,color.r,color.g,color.b)
    geo.setAttribute('color',data)
    add(geo,material,x,y,z)
  }
  function table(x,z){
    inset(x,.018,z,.32,.042,seal,.34)
    cylinder(x,.075,z,.337,.078,silver,.225)
    cylinder(x,.278,z,.114,.346,white,.07)
    inset(x,.457,z,.107,.095,seal,.495)
    cylinder(x,.519,z,.515,.053,white,.532)
    arc(x,.542,z,.526,0,2*Math.PI,.018,silver)
    inset(x,.548,z,.482,.017,0x268b9d)
    arc(x,.558,z,.46,0,2*Math.PI,.007,mint)
    cylinder(x,.645,z,.106,.18,white,.144)
    arc(x,.723,z,.139,0,2*Math.PI,.011,mint)
    inset(x,.74,z,.132,.013,seal)
    shrub(x,.74,z,.242,8)
    obstacles.push({x,z,r:.54,top:1.04})
  }
  return {seat,table,material}
}
