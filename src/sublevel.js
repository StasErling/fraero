import {utilities} from './utilities.js'
import * as T from 'three'
import {equipment,entries,opening,stairs,halls,links,decks,columns,braces,upper,lower} from './below.js'

const white=0xf0f6ff,stone=0xbbcbd8,slate=0x47596d,steel=0x91a7b9
const colors=[0x0054ed,0x72c900,0xff6100]
const luminous=[0x8cdcff,0xeaffbc,0xffe5ae]
const plain=0,floor=1,metal=2,lamp=3,wall=4,vault=5
// Project static shadows once. A single lookup covers all the layered
// walkways, stair flights and columns, including soft contact at the feet.
function shadows(){
  const c=document.createElement('canvas')
  c.width=c.height=1536
  const g=c.getContext('2d'),scale=c.width/100
  g.fillStyle='#fff'
  g.fillRect(0,0,c.width,c.height)
  g.translate(c.width/2,c.height/2)
  g.scale(scale,scale)
  function shade(x,z,w,d,blur,alpha){
    g.shadowColor='#000'
    g.shadowBlur=blur*scale
    g.fillStyle='rgba(0,0,0,'+alpha+')'
    g.fillRect(x,z,w,d)
  }
  for(const [a,b,c,d] of decks)shade(a+.62,c+.94,b-a,d-c,1.46,.36)
  for(const s of stairs.slice(2)){
    const x=s.x+s.dir*s.length
    shade(Math.min(x,s.x),s.z-s.width/2,s.length,s.width,.72,.25)
  }
  for(const {x,z} of [...columns,...braces]){
    shade(x-.95,z-.87,2.37,3.4,.86,.34)
    shade(x-.91,z-.91,1.82,1.82,.55,.68)
  }
  for(const {x,z,r,w=r,d=r} of equipment){
    shade(x-w,z-d,2*w,2*d,1.25,.44)
    shade(x-w+.09,z-d+.09,2*w-.18,2*d-.18,.49,.61)
  }
  for(const [a,b,c,d] of halls){
    for(const x of [a,b])shade(x-.07,c,.14,d-c,.76,.98)
    for(const z of [c,d])shade(a,z-.07,b-a,.14,.76,.98)
  }
  // Store the shadow of the parapets in green, preserving lower light in red.
  g.globalCompositeOperation='multiply'
  g.shadowColor='rgba(255,0,0,.7)'
  g.shadowBlur=.31*scale
  g.fillStyle='rgba(255,0,0,.46)'
  for(const [a,b,c,d] of decks){
    g.fillRect(a,c,b-a,.08)
    g.fillRect(a,c,.08,d-c)
  }
  for(const [a,b,c,d] of halls){
    for(const x of [a,b])g.fillRect(x-.13,c,.26,d-c)
    for(const z of [c,d])g.fillRect(a,z-.13,b-a,.26)
  }
  const map=new T.CanvasTexture(c)
  map.flipY=false
  return map
}

function interior(){
  return new T.ShaderMaterial({
    uniforms:{shade:{value:shadows()}},
    vertexShader:`
      attribute vec3 tint;
      attribute float finish;
      varying vec3 p,n,base;
      varying float kind;
      void main(){
        p=position; n=normal; base=tint; kind=finish;
        gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform sampler2D shade;
      varying vec3 p,n,base;
      varying float kind;
      float joint(vec2 uv){
        vec2 width=max(fwidth(uv),vec2(.0001));
        vec2 d=abs(fract(uv+.5)-.5);
        vec2 line=(1.-smoothstep(vec2(.001),.005+width*.52,d))*min(vec2(1.),.016/width);
        return max(line.x,line.y);
      }
      void main(){
        vec3 v=normalize(cameraPosition-p);
        float height=p.y+13.;
        vec3 accent=p.z< -17.?vec3(1.,.34,.045):p.x<9.?vec3(.42,.91,.155):vec3(.045,.30,1.);
        vec3 sky=mix(vec3(1.),accent,.35);
        vec3 sun=normalize(vec3(-.41,.82,-.34));
        float diffuse=max(0.,dot(n,sun));
        vec3 light=vec3(.39,.44,.54)+.63*diffuse;
        light*=.78+.26*smoothstep(0.,10.,height);
        light+=sky*(.14+.18*n.y)+accent*.13;
        float across=abs(n.x)>.7?p.z:p.x;
        float pool=pow(.5+.5*cos(across*1.571),3.);
        float bounce=exp(-min(abs(height-4.8),abs(height-11.8))*.77);
        vec3 c=base*light;
        if(kind<.5){
          c*=.9+.11*smoothstep(0.,.5,height);
          c+=base*(.16*pool+.34*accent)*bounce;
        }else if(kind<1.5){
          vec2 ao=texture2D(shade,p.xz*.01+.5).rg;
          float occlusion=height<.2?ao.r:ao.g;
          float grazing=pow(1.-abs(n.y),2.);
          float fresnel=pow(1.-max(0.,dot(v,n)),3.);
          float strip=pow(.5+.5*cos((p.x-v.x*3.)*1.571),6.);
          c=base*(.18+.67*occlusion)*light;
          c*=.83+.17*pool+.08*grazing;
          c+=sky*(.11+strip*.37)*fresnel;
          c*=1.-.24*joint(p.xz/1.45);
        }else if(kind<2.5){
          vec3 r=reflect(-v,n);
          float shine=pow(1.-abs(r.y-.29)*.67,12.);
          c=base*(.18+.8*smoothstep(.0,.14,r.y)+shine*2.1)+sky*.07;
        }else if(kind<3.5){
          c=base*2.45;
        }else if(kind<4.5){
          float edge=mod(height,7.);
          float ao=.53+.47*smoothstep(0.,.88,edge);
          c*=ao*(.77+.28*bounce+pool*.42*bounce);
          c+=accent*base*.44*smoothstep(9.,12.,height);
          c*=1.-.135*joint(vec2(across*.5,height/1.4));
        }else{
          float band=cos((p.x-27.)*1.571);
          c=base*(.83+.34*band)+vec3(.006,.05,.35)*pow(.5+.5*band,4.);
        }
        c*=.86;
        c=mix(c,vec3(.51,.64,.82),min(.23,.000106*dot(p-cameraPosition,p-cameraPosition)));
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`
  })
}

// Bake world-space vertices per section. No per-post draw calls or lights.
function batch(scene,material){
  const positions=[],normals=[],tints=[],finishes=[],indices=[]
  const unit=new T.BoxGeometry(),tube=new T.CylinderGeometry(1,1,1,12)
  const mat=new T.Matrix4(),rot=new T.Quaternion(),up=new T.Vector3(0,1,0)
  const v=new T.Vector3(),color=new T.Color()
  function add(geometry,col,type){
    const offset=positions.length/3
    color.setHex(col)
    const {position,normal}=geometry.attributes
    for(let i=0;i<position.count;i++){
      v.fromBufferAttribute(position,i).applyMatrix4(mat)
      positions.push(v.x,v.y,v.z)
      v.fromBufferAttribute(normal,i).applyQuaternion(rot)
      normals.push(v.x,v.y,v.z)
      tints.push(color.r,color.g,color.b)
      finishes.push(type)
    }
    for(const i of geometry.index.array)indices.push(offset+i)
  }
  function box(x,y,z,w,h,d,col=white,type=plain){
    rot.identity()
    mat.makeScale(w,h,d).setPosition(x,y,z)
    add(unit,col,type)
  }
  function beam(a,b,r,col=steel,type=metal,depth=0){
    v.set(b[0]-a[0],b[1]-a[1],b[2]-a[2])
    const len=v.length()
    rot.setFromUnitVectors(up,v.normalize())
    mat.makeRotationFromQuaternion(rot).scale(v.set(r,len,depth||r))
    mat.setPosition((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2)
    add(depth?unit:tube,col,type)
  }
  function rail(x,z,X,Z,y=upper,Y=y){
    for(const h of [.24,.59,1.06])
      beam([x,y+h,z],[X,Y+h,Z],h===1.06?.047:.018)
    const count=Math.ceil(Math.hypot(X-x,Z-z)/1.85)
    for(let i=0;i<=count;i++){
      const t=i/count,a=x+t*(X-x),b=z+t*(Z-z),c=y+t*(Y-y)
      beam([a,c-.08,b],[a,c+1.05,b],.036)
      beam([a,c-.06,b],[a,c+.08,b],.075,slate)
    }
  }
  function finish(){
    const g=new T.BufferGeometry()
    for(const [name,list,count] of [['position',positions,3],['normal',normals,3],['tint',tints,3],['finish',finishes,1]])
      g.setAttribute(name,new T.Float32BufferAttribute(list,count))
    g.setIndex(indices)
    const mesh=new T.Mesh(g,material)
    mesh.layers.set(2)
    scene.add(mesh)
    return mesh
  }
  function solid(g,col,type=plain){
    mat.identity()
    rot.identity()
    add(g,col,type)
  }
  return {box,beam,rail,solid,finish}
}
function spans(a,b,holes,make){
  for(const [start,end] of holes){
    if(start>a)make(a,start)
    a=end
  }
  if(b>a)make(a,b)
}

function flight({box,beam,rail},s){
  const {x,z,dir,top,width,length,zone}=s
  const X=x+dir*length
  const steps=length*3
  for(let i=0;i<steps;i++){
    const a=x+dir*i/3,h=top-(i+.5)/6
    box(a+dir/6,h-.175,z,1/3,.35,width,stone)
    box(a+dir*.30,h+.004,z,.055,.012,width-.14,i%3===0?white:slate)
  }
  beam([x,top-.36,z],[X,s.bottom-.36,z],.2,stone,plain,width-.08)
  for(const side of [-1,1]){
    const b=z+side*(width*.5-.085)
    beam([x,top-.15,b],[X,s.bottom-.15,b],.51,white,plain,.17)
    beam([x,top+.06,b],[X,s.bottom+.06,b],.047,colors[zone],plain,.185)
    rail(x,b,X,b,top,s.bottom)
  }
}

function entrance(parts,s){
  const {box,rail}=parts,{x,z,zone}=s,color=colors[zone]
  flight(parts,s)
  // The roof starts beyond the open stairwell, four metres down the slope.
  box(x+12,-.335,z,8,.63,4,stone)
  box(x+14,-.335,(z+15)/2,4,.63,z-19,stone)
  box(x+14,upper-.22,(z+19)/2,4,.44,z-15,stone,floor)
  box(x+opening+.12,-.34,z,.24,.68,4,white)
  for(const sign of [-1,1]){
    const b=z+sign*2,w=sign===1?16:12
    box(x+w/2,-3,b+sign*.11,w,6,.22,white,wall)
    box(x+4,.095,b,8,.19,.25,white)
    box(x+4,.187,b,8,.03,.18,color)
    rail(x,b,x+opening,b,0)
    box(x+(sign===1?12:10),-3.1,b-sign*.02,sign===1?8:4,.09,.04,color)
    box(x+10,-.69,z+sign*1.48,4,.09,.115,white,lamp)
    const end=sign===1?z+2:z-2
    const a=x+14+sign*2
    box(a+sign*.11,-3,(17+end)/2,.22,6,end-17,white,wall)
    box(a-sign*.03,-4.97,(17+end)/2,.06,.29,end-17,color)
    box(a-sign*.03,-3.1,(17+end)/2,.06,.09,end-17,color)
    box(a-sign*.56,-.69,(17+end)/2,.13,.12,end-17,white,lamp)
  }
  box(x+opening,.09,z,.25,.18,4,white)
  box(x+opening,.187,z,.18,.03,4,color)
  rail(x+opening,z-2,x+opening,z+2,0)
  box(x+14,-4.97,z+1.97,4,.29,.06,color)
}

function envelope({box},zone){
  const [a,b,c,d]=halls[zone],color=colors[zone],glow=luminous[zone]
  box((a+b)/2,lower-.2,(c+d)/2,b-a,.4,d-c,stone,floor)
  // Every opening is a through connection. Only the stair lobbies have
  // solid walls below their portals.
  function side(vertical,coord,sign,holes=[],lobby=false){
    const from=vertical?c:a,to=vertical?d:b
    function segment(start,end,cap=false){
      function strip(y,h,offset,depth,col,type){
        const mid=(end+start)/2,len=end-start,k=coord+sign*offset
        if(vertical)box(k,y,mid,depth,h,len,col,type)
        else box(mid,y,k,len,h,depth,col,type)
      }
      strip(cap?-9.5:-7,cap?7:12,-.125,.25,white,wall)
      for(const y of cap?[lower]:[lower,upper]){
        strip(y+.145,.29,.018,.038,slate)
        strip(y+.39,.13,.028,.055,color)
        strip(y+3.72,.28,.025,.05,color)
        strip(y+4.1,.055,.025,.051,color)
        strip(y+4.58,.13,.125,.26,slate)
        strip(y+4.56,.076,.263,.04,glow,lamp)
      }
      if(!cap)strip(-1.12,.24,.27,.55,color)
    }
    spans(from,to,holes,segment)
    if(lobby)for(const [start,end] of holes)segment(start,end,true)
  }
  side(true,a,1,zone===0?[[-1,3]]:[])
  side(true,b,-1,zone===1?[[-1,3]]:[])
  side(false,c,1,zone===2?[]:zone===0?[[25,29]]:[[-9,-5]])
  side(false,d,-1,zone===2?[[-9,-5],[25,29]]:zone===0?[[25,29]]:[[-17,-13]],zone!==2)
  box((a+b)/2,-.82,(c+d)/2,b-a,.36,d-c,zone===0?0x0044e9:zone===1?0x62727e:0xff8628,zone===0?vault:plain)
  for(let x=a+2;x<b;x+=4){
    box(x,-1.105,(c+d)/2,.27,.21,d-c,zone===0?0x203e89:stone)
    box(x,-1.228,(c+d)/2,.085,.052,d-c-.55,glow,lamp)
  }
  for(let z=c+4;z<d;z+=4){
    box((a+b)/2,-1.05,z,b-a,.1,.11,zone===0?0x00227c:slate)
  }
}

function passage({box},i){
  const [a,b,c,d]=links[i],x=(a+b)/2,z=(c+d)/2
  box(x,-.8,z,4,.4,4,white)
  for(const side of [-1,1]){
    const color=colors[i===0?(side===1?0:1):2]
    function strip(y,h,offset,width,col,type){
      const k=side*(2-offset)
      if(i===0)box(x,y,z+k,4,h,width,col,type)
      else box(x+k,y,z,width,h,4,col,type)
    }
    strip(-7,12,-.11,.22,white,wall)
    for(const y of [upper,lower]){
      strip(y+.18,.36,.025,.05,slate)
      strip(y+1,.3,.024,.05,color)
      strip(y+2.94,.09,.025,.05,color)
      strip(y+3.38,.08,.044,.09,white,lamp)
      strip(y===upper?-1.09:-6.63,.08,.8,.13,white,lamp)
    }
  }
  for(const y of [upper,lower])box(x,y-.27,z,4,.54,4,stone,floor)
}

function balconies(parts){
  const {rail,box}=parts
  for(const [a,b,c,d] of decks){
    const x=(a+b)/2,z=(c+d)/2,w=b-a,h=d-c
    const zone=z< -17?2:x<9?1:0
    box(x,-6.24,z,w,.40,h,white)
    box(x,-6.024,z,w,.048,h,0xd5e1e8,floor)
    box(x,-6.4,z,w+.024,.14,h+.024,colors[zone])
    box(x,-6.52,z,w,.1,h,slate)
    box(x,-6.6,z,w-.14,.066,h-.14,stone)
    for(const s of [-1,1]){
      if(w>=h)box(x,-6.65,z+s*(h/2-.28),w-.25,.06,.118,white,lamp)
      else box(x+s*(w/2-.28),-6.65,z,.118,.06,h-.25,white,lamp)
    }
  }
  const alongZ=(x,a,b,holes=[])=>spans(a,b,holes,(c,d)=>rail(x,c,x,d))
  const alongX=(z,a,b,holes=[])=>spans(a,b,holes,(c,d)=>rail(c,z,d,z))
  alongZ(15,-11,13,[[-1,3],[6.3,9.7]])
  alongZ(39,-11,13,[[-7.7,-4.3],[-1,3]])
  for(const z of [-11,13]){
    alongX(z,15,39)
    alongX(z,-17,3,[[-9,-5]])
  }
  for(const x of [-17,-9,-5,3])alongZ(x,-11,13,[[-1,3]])
  for(const z of [-1,3]){
    alongX(z,15,39)
    alongX(z,-17,3,[[-9,-5]])
  }
  for(const z of [-35,-23])alongX(z,-9,31,[[9,13]])
  for(const x of [-9,31])alongZ(x,-35,-23)
  for(const x of [9,13])alongZ(x,-35,-23,[[-30.8,-27.2]])
  for(const s of stairs.slice(2))flight(parts,s)
}

function structure({box,beam}){
  for(const {x,z,side} of braces){
    const X=x+side*4.5
    box(x,-12.63,z,1.62,.74,1.39,colors[0])
    beam([x,-13,z],[X,-1.3,z],1.37,white,plain,1.2)
    for(const face of [-1,1]){
      const Z=z+.612*face
      beam([x,-12.93,Z],[X,-1.24,Z],.55,colors[0],plain,.032)
      beam([x,-12.93,Z+face*.023],[X,-1.24,Z+face*.023],.083,luminous[0],lamp,.024)
    }
    box(X,-1.55,z,2.25,1.05,1.24,white)
    box(X+side*2.75,-1.49,z,5.5,.66,1.21,white)
    box(X+side*3,-1.85,z,4.9,.09,.28,white,lamp)
  }
  for(const {x,z,r,round} of columns){
    function band(bottom,top,width,col,type=plain){
      if(round)beam([x,bottom,z],[x,top,z],width,col,type)
      else box(x,(top+bottom)/2,z,width*2,top-bottom,width*2,col,type)
    }
    band(-13,-12.7,r,slate)
    band(-12.7,-9.68,r,colors[1])
    band(-9.68,-9.57,r,0xc4ff56,lamp)
    band(-9.57,-1.8,r-.06,white)
    band(-6.53,-6.38,r,steel,metal)
    band(-2.43,-2.18,r,slate)
    band(-2.18,-1.97,r,luminous[1],lamp)
    band(-1.97,-1.2,1.45,white)
  }
  for(const x of [-14,0]){
    box(x,-1.48,1,2.78,.62,32,white)
    for(const side of [-1,1])box(x+side*1.28,-1.81,1,.105,.097,31.6,white,lamp)
  }
  for(const z of [-38.88,-19.12]){
    for(const x of [-11,-3,5,17,23,31]){
      box(x,-7,z,.98,12,.24,colors[2])
      box(x,-7,z,.32,12,.27,slate)
      box(x,-7,z,.13,11.8,.31,white,lamp)
    }
  }
  for(const x of [-11,-3,5,17,23,31]){
    box(x,-1.54,-29,.86,.87,20,white)
    box(x,-2,-29,.2,.09,19.6,luminous[2],lamp)
  }
}

function numeral(scene,zone,x,y,z,angle,height){
  const c=document.createElement('canvas')
  c.width=768;c.height=512
  const ctx=c.getContext('2d')
  ctx.font='bold 630px Arial, sans-serif'
  ctx.textAlign='center'
  ctx.fillStyle='#'+colors[zone].toString(16).padStart(6,'0')
  ctx.fillText('0'+(zone+1),384,474)
  const map=new T.CanvasTexture(c)
  map.colorSpace=T.SRGBColorSpace
  const mat=new T.MeshBasicMaterial({map,alphaTest:.44,fog:false})
  const g=new T.PlaneGeometry(height*1.5,height).rotateY(angle).translate(x,y,z)
  const mesh=new T.Mesh(g,mat)
  mesh.layers.set(2)
  scene.add(mesh)
  return mesh
}

export function sublevel(scene,camera,time,mood){
  const material=interior()
  const access=batch(scene,material)
  for(const s of entries)entrance(access,s)
  access.finish()
  const rooms=batch(scene,material)
  halls.forEach((_,i)=>envelope(rooms,i))
  links.forEach((_,i)=>passage(rooms,i))
  balconies(rooms)
  structure(rooms)
  const surface=batch(scene,material)
  const services=utilities(rooms,surface,scene,time,mood)
  surface.finish().layers.set(1)
  const inside=[
    ...services,rooms.finish(),
    numeral(scene,0,33,-4,-14.93,0,2.9),
    numeral(scene,0,11.07,-10.96,-6,Math.PI/2,3),
    numeral(scene,1,-13,-4,-14.93,0,2.9),
    numeral(scene,1,-20.93,-10.96,1,Math.PI/2,3),
    numeral(scene,2,11,-4,-38.93,0,2.9),
    numeral(scene,2,34.93,-10.96,-29,-Math.PI/2,3)
  ]
  camera.layers.enable(2)
  return ()=>{
    const p=camera.position
    const deep=p.y<0&&p.z<17
    if(deep){camera.layers.disable(0);camera.layers.disable(1)}
    else{camera.layers.enable(0);camera.layers.enable(1)}
    for(const m of inside)m.visible=p.y<0
  }
}
