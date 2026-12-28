import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {filters,farms,stations,covers} from './below.js'

const pearl=0xf2f9ff,silver=0x9cafbe,graphite=0x263e50,blue=0x0073cd,
  stone=0xd8e7ed,green=0x83ce0a,orange=0xff6909,ice=0x84f6ff,metal=2,lamp=3
const water=0,backwash=1,power=2,irrigation=3,air=4
const v=p=>new T.Vector3(...p)
const tau=2*Math.PI

// Bend only at corners. Arc length is the longitudinal texture coordinate,
// so the current travels at the same speed on straight runs and elbows.
function pipe(parts,lines,points,r,channel){
  const path=new T.CurvePath(),knots=points.map(v)
  const straight=end=>path.add(new T.LineCurve3(start,end))
  let start=knots[0]
  for(let i=1;i<knots.length-1;i++){
    const p=knots[i],q=knots[i+1],a=p.distanceTo(start),b=p.distanceTo(q)
    const radius=Math.min(.57,r*2.7,a*.48,b*.48)
    const enter=p.clone().lerp(start,radius/a),exit=p.clone().lerp(q,radius/b)
    straight(enter)
    path.add(new T.QuadraticBezierCurve3(enter,p,exit))
    start=exit
  }
  straight(knots.at(-1))
  const length=path.getLength()
  const g=new T.TubeGeometry(path,points.length===2?1:Math.ceil(length/.18),r,12,false)
  const uv=g.attributes.uv
  for(let i=0;i<uv.count;i++)uv.setX(i,uv.getX(i)*length)
  g.setAttribute('channel',new T.Float32BufferAttribute(new Float32Array(uv.count).fill(channel),1))
  lines.push(g)
  // Two-piece compression couplings stop short of each bend.
  for(let i=1;i<knots.length;i++){
    const a=knots[i-1],b=knots[i],distance=a.distanceTo(b)
    if(distance<1.6)continue
    const n=Math.ceil(distance/3.8)
    const axis=b.clone().sub(a).normalize()
    for(let j=0;j<=n;j++){
      const p=a.clone().lerp(b,(.76+(distance-1.52)*j/n)/distance)
      const part=(len,width,c,type)=>parts.beam(p.clone().addScaledVector(axis,-len*r).toArray(),
        p.clone().addScaledVector(axis,len*r).toArray(),r*width,c,type)
      part(.58,1.18,pearl,0)
      part(.26,1.24,silver,metal)
    }
  }
}

const vertexShader=`
  attribute float channel;
  varying float line;
  varying vec2 st;
  varying vec3 p,n;
  void main(){
    p=position; n=normal; st=uv; line=channel;
    gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
  }`
function currents(time,mood){
  return new T.ShaderMaterial({
    uniforms:{clock:time,mood},vertexShader,
    fragmentShader:`
    uniform vec4 mood;
    uniform float clock;
    varying float line;
    varying vec2 st;
    varying vec3 p,n;
    void main(){
      vec3 eye=normalize(cameraPosition-p);
      float rim=pow(1.-abs(dot(n,eye)),2.);
      float stripe=pow(abs(dot(n,normalize(vec3(.4,.8,.44)))),14.);
      float phase=st.x-clock*(line==2.?2.8:1.04);
      float pulse=pow(max(0.,cos(phase*1.57)),8.);
      vec3 c;
      if(line<1.5){
        c=line<.5?vec3(.005,.46,.88):vec3(.006,.14,.49);
        float wave=sin(st.y*37.7+sin(phase*2.)*1.8);
        c*=.64+.16*wave+.2*n.y;
        vec2 drops=fract(vec2(phase*1.8,st.y*9.))-.5;
        float bead=1.-smoothstep(.06,.17,length(drops));
        c+=vec3(.36,.93,1.)*(.44*rim+.25*pulse+bead*.94);
      }else if(line<2.5){
        float band=smoothstep(.86,.95,cos(st.y*25.13));
        c=vec3(.16,.049,.015)+vec3(1.,.23,.005)*(.65+band*.55);
        c+=vec3(2.,1.24,.47)*pulse*(.82+.42*mood.w);
      }else{
        float flow=pow(max(0.,cos(phase*5.)),6.);
        c=line<3.5?vec3(.25,.68,.007):vec3(.36,.59,.56);
        c+=vec3(.64,1.,.48)*(.42*flow+rim*.33);
      }
      gl_FragColor=vec4(c+.46*stripe+.12*rim,1.);
      #include <colorspace_fragment>
    }`
  })
}

function pressureGlass(time){
  return new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{clock:time},
    vertexShader:`
      varying vec3 p,n;
      varying vec2 st;
      void main(){
        p=position; n=normal; st=uv;
        gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform float clock;
      varying vec3 p,n;
      varying vec2 st;
      float bubbles(vec2 uv,float speed){
        float lane=floor(uv.x);
        uv.y-=clock*speed*(.84+.16*sin(lane*13.));
        uv.y+=sin(lane*32.)*16.;
        vec2 q=fract(uv)-.5;
        q.x+=.12*sin(uv.y+clock*1.3);
        float size=.045+.095*fract(sin(dot(floor(uv),vec2(14.2,45.1)))*711.);
        float d=length(q)/size;
        return (.36+.48*max(q.y/size,0.))*(1.-smoothstep(.05,.46,abs(d-.8)));
      }
      void main(){
        vec3 eye=normalize(cameraPosition-p);
        vec3 reflection=reflect(-eye,n);
        float edge=pow(1.-abs(dot(n,eye)),1.9);
        float t=clock*.65,a=st.x*6.28318;
        float surface=st.y-.925+.005*sin(6.*a+t)+.003*cos(a*13.-t);
        float full=1.-smoothstep(-.003,.003,surface);
        float ripple=sin(a*14.+sin(p.y*3.+t)*1.3)+sin(p.y*5.+sin(a*9.-t)*2.-t);
        float caustic=pow(1.-abs(ripple)*.48,7.);
        float window=pow(.5+.5*cos(atan(reflection.x,reflection.z)*6.),12.);
        float shine=.39*window+.5*edge+.14*pow(.5+.5*cos(reflection.y*32.),12.);
        float foam=bubbles(st*vec2(23.,15.),1.18)+bubbles(st*vec2(42.,26.),1.54);
        float glint=foam*full+exp(-abs(surface)*260.);
        vec3 c=vec3(.002,.14,.56)+vec3(0.,.24,.34)*st.y;
        c+=vec3(.35,.9,1.)*(.24*caustic+edge)*full+vec3(shine+1.4*glint);
        gl_FragColor=vec4(c,min(.95,.12+full*.55+.35*shine+glint));
        #include <colorspace_fragment>
      }`
  })
}

function purifier(parts,glass,lines,{x,z,side}){
  const {beam,solid,box}=parts
  const band=(y,h,r,col,type=0)=>solid(new T.CylinderGeometry(r,r,h,56).translate(x,y,z),col,type)
  band(-12.72,.56,2.26,graphite)
  band(-12.12,.69,2.19,pearl)
  band(-11.78,.17,2.23,blue)
  band(-3.48,.67,2.16,pearl)
  band(-3.1,.14,1.84,silver,metal)
  for(const y of [-11.58,-7.61,-4.06]){
    band(y,.17,2.14,silver,metal)
    band(y+.115,.062,2.13,ice,lamp)
  }
  // An annular water jacket around a fluted ceramic cartridge.
  glass.push(new T.CylinderGeometry(2.07,2.07,8,64,1,true).translate(x,-7.75,z))
  band(-7.75,8,.74,blue)
  for(let i=0;i<16;i++){
    const a=i*tau/16,u=x+.77*Math.cos(a),w=z+.77*Math.sin(a)
    beam([u,-11.72,w],[u,-3.76,w],.104,i%4?pearl:ice,i%4?0:lamp)
    if(i%4===2){
      const X=x+2.06*Math.cos(a),Z=z+2.06*Math.sin(a)
      beam([X,-11.8,Z],[X,-3.72,Z],.082,pearl,0)
    }
  }
  for(let i=0;i<13;i++)band(-11.38+i*.6,.08,1.06,ice,i%3?0:lamp)
  for(let i=0;i<21;i++){
    const y=-11.28+i*.345
    box(x,y,z+2.079,i%5?.107:.29,.031,.034,pearl)
  }
  const u=x+side*2.54
  beam([x,-11.84,z],[u,-11.84,z],.41,blue,0)
  beam([u,-13,z],[u,-12.2,z],.95,graphite,0)
  beam([u,-12.53,z],[u,-10.65,z],.66,pearl,0)
  for(let i=0;i<7;i++)beam([u,-11.31+i*.107,z],[u,-11.25+i*.107,z],.74,blue,0)
  for(const [a,b,r,c,kind] of [[-.66,.71,.83,blue,0],[.69,.86,.75,silver,metal],[.86,.89,.61,graphite,0],[.89,.91,.52,ice,lamp]]){
    beam([u,-11.86,z+a],[u,-11.86,z+b],r,c,kind)
  }
  for(let i=0;i<8;i++){
    const a=tau*i/8
    beam([u,-11.86,z+.93],[u+.44*Math.cos(a),-11.86+.44*Math.sin(a),z+.93],.046,graphite,0)
  }
  beam([u,-11.86,z+.93],[u,-11.86,z+1.01],.17,pearl,0)
  const port=x+.87*side
  pipe(parts,lines,[[u,-10.69,z],[u,-2.97,z],[port,-2.97,z],[port,-3.32,z]],.235,water)
  beam([port,-3.21,z],[port,-3.02,z],.31,graphite,0)
}

// Broad, folded leaves. A single coloured mesh covers the four grow racks.
function foliage(){
  const p=[],tint=[],index=[],sway=[]
  let seed=142
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  function rosette(x,y,z,size){
    for(let i=0;i<13;i++){
      const a=i*2.4+rand()*.45,dx=Math.sin(a),dz=Math.cos(a)
      const spread=size*(.32+.46*rand()),w=size*(.105+.094*rand())
      const h=size*(1.16-spread/size*.62+rand()*.28)
      const col=new T.Color([0x89d419,0x32aa32,0xc0e23a,0x0b963e,0x48c73e][Math.floor(rand()*5)])
      for(let j=0;j<=4;j++){
        const t=j/4,r=spread*t*t,b=w*Math.sin(Math.PI*t)**.75
        for(let k=-1;k<=1;k++){
          const n=p.length/3,level=.32+t*.84+(k===0?.34:.0)
          p.push(x+r*dx+k*b*dz,y+h*(1.63*t-.82*t*t)-Math.abs(k)*b*.39,z+r*dz-k*b*dx)
          tint.push(col.r*level,col.g*level,col.b*level)
          sway.push(t*t)
          if(j&&k>-1)index.push(n-4,n-3,n,n-4,n,n-1)
        }
      }
    }
  }
  function finish(time){
    const g=new T.BufferGeometry()
    g.setIndex(index)
    g.setAttribute('position',new T.Float32BufferAttribute(p,3))
    g.setAttribute('color',new T.Float32BufferAttribute(tint,3))
    g.setAttribute('flex',new T.Float32BufferAttribute(sway,1))
    return new T.Mesh(g,new T.ShaderMaterial({
      vertexColors:true,side:T.DoubleSide,uniforms:{clock:time},
      vertexShader:`
        uniform float clock;
        attribute float flex;
        varying vec3 c;
        void main(){
          vec3 q=position;
          q.x+=flex*.034*sin(clock*1.35+q.x*.9+q.z*3.);
          q.z+=flex*.016*sin(clock*1.05+q.y*2.);
          c=color;
          gl_Position=projectionMatrix*viewMatrix*vec4(q,1.);
        }`,
      fragmentShader:`
        varying vec3 c;
        void main(){
          gl_FragColor=vec4(c,1.);
          #include <colorspace_fragment>
        }`
    }))
  }
  return {rosette,finish}
}

function nursery(parts,lines,leaves,{x,z,side}){
  const {box,beam}=parts
  box(x,-12.62,z,4.08,.76,1.8,green)
  box(x,-12.88,z,4.12,.24,1.85,graphite)
  box(x,-3.69,z,4.08,.32,1.82,pearl)
  for(const s of [-1,1]){
    const a=x+s*1.87
    for(const k of [-1,1])beam([a,-12.4,z+k*.78],[a,-3.6,z+k*.78],.09,pearl,0)
    pipe(parts,lines,[[a,-3.64,z+.48],[a,-12.35,z+.48]],.087,irrigation)
    for(let j=0;j<5;j++){
      const y=-12.18+j*1.72
      box(a,y+.96,z,.045,1.42,.09,ice,lamp)
    }
  }
  for(let j=0;j<5;j++){
    const y=-12.18+j*1.72
    box(x,y,z,4,.27,1.8,pearl)
    box(x,y-.04,z,4.02,.08,1.81,green)
    box(x,y+.135,z,3.54,.034,1.47,graphite)
    for(const k of [-1,1]){
      box(x,y+1.49,z+k*.44,3.82,.066,.15,0xf2ffd6,lamp)
      for(let i=-2;i<=2;i++)
        leaves.rosette(x+i*.65,y+.17,z+k*.4,.88+.137*Math.cos(i*5+j*3+k))
    }
    beam([x-1.87,y+1.4,z+.48],[x+1.87,y+1.4,z+.48],.049,silver)
    for(const offset of [-1.34,0,1.34])
      pipe(parts,lines,[[x+offset,y+1.38,z+.48],[x+offset,y+.45,z+.48]],.019,water)
  }
  const u=x+side*1.87
  pipe(parts,lines,[[u,-3.26,1],[u,-3.26,z+.48],[u,-3.64,z+.48]],.116,irrigation)
}

function station(parts,lines,{x,z}){
  const {box,beam}=parts
  box(x,-12.78,z,4.48,.44,2.28,graphite)
  box(x,-12.41,z,4.36,.32,2.21,pearl)
  box(x,-8.07,z,3.84,8.52,1.72,graphite)
  for(const s of [-1,1]){
    // Porcelain end housings and the recessed bus bars between them.
    const u=x+s*1.81
    box(u,-8.1,z,.77,8.38,1.95,pearl)
    for(let j=0;j<9;j++)
      box(u+s*.39,-11.8+.128*j,z,.045,.064,1.29,graphite)
    for(const side of [-1,1]){
      const b=z+side*.96
      beam([u+s*.22,-12.29,b-side*.11],[u+s*.22,-3.89,b-side*.11],.19,pearl,0)
      box(u,-8.12,b,.36,7.88,.18,orange)
      box(u,-8.12,b+side*.1,.074,7.18,.06,0xffcf65,lamp)

    }
    box(x,-8.06,z+s*.881,2.82,.27,.15,pearl)
    for(let j=0;j<2;j++){
      const y=-12.18+j*4.22
      for(const offset of [-.87,0,.87]){
        const a=x+offset
        beam([a,y+.1,z+s*.68],[a,y+3.89,z+s*.68],.31,orange,0)
        for(let i=0;i<11;i++){
          const h=y+.27+i*.32
          beam([a,h,z+s*.68],[a,h+.185,z+s*.68],.378,i%5===0?pearl:0xff9745,0)
        }
      }
    }
    pipe(parts,lines,[[x,-12.32,z+s*1.074],[x,-3.61,z+s*1.074]],.064,power)
  }
  box(x,-3.76,z,4.39,.45,2.22,pearl)
  box(x,-3.47,z,4,.18,1.91,orange)
  for(const s of [-1,1]){
    const a=x+s*1.12
    beam([a,-3.42,z],[a,-3.14,z],.41,graphite,0)
    beam([a,-3.14,z],[a,-3.05,z],.34,silver)
    pipe(parts,lines,[[a,-3.06,z],[a,-2.39,z],[x,-2.39,z]],.154,power)
  }
}

function mains(parts,lines){
  const {box,beam}=parts
  const run=(points,r=.14,kind=power)=>pipe(parts,lines,points,r,kind)
  // Two independent feeds pass above the orange balcony, with branches
  // through the existing north portals to the pumps and the air handlers.
  for(const x of [1,21])run([[x,-2.39,-33],[x,-2.39,-25]],.18)
  run([[1,-2.39,-25],[-6.3,-2.39,-25],[-6.3,-2.39,-23.4],[-6.3,-1.72,-23.4],[-6.3,-1.72,1],[-6.3,-1.12,1]])
  run([[21,-2.39,-25],[26.15,-2.39,-25],[26.15,-2.39,-12],[26.15,-1.76,-12],[26.15,-1.76,-4.35],[20.54,-1.76,-4.35],
    [20.54,-1.76,-5.38],[20.54,-10.85,-5.38]],.115)
  run([[26.15,-1.76,-4.35],[33.46,-1.76,-4.35],[33.46,-1.76,8.56],[33.46,-10.85,8.56]],.115)
  run([[19.88,-2.39,-25],[18,-2.39,-25],[18,-2.39,-23],[18,-.18,-23]])
  for(const x of [1,21]){
    run([[x,-2.39,-33],[x,-2.39,-36],[x+2,-2.39,-36],[x+2,-1.15,-36]],.105)
    // Taps run into the existing long ceiling luminaires.
    for(const z of [-33,-25])box(x,-2.4,z,.58,.48,.56,graphite)
  }
  // Supply rises into the viewing strip under the pool apron. The return
  // passes through the southern vessel and back to the north pump.
  const bank=(covers[0][2]+covers[0][3])/2
  run([[17.3,-3.2,-6],[17.3,-2.42,-6],[27.2,-2.42,-6],[27.2,-2.42,bank],[27.2,-.18,bank]],.225,water)
  run([[28.75,-.18,bank],[28.75,-3.19,bank],[30.3,-3.19,bank],[30.3,-3.19,8],
    [33.46,-3.19,8]],.206,backwash)
  run([[36.7,-3.21,8],[36.7,-2.63,8],[36.7,-2.63,6.83],[31.55,-2.63,6.83],
    [31.55,-2.63,1.85],[24,-2.63,1.85],[24,-2.63,-6],[24,-2.42,-6]],.174,water)
  // A separate service branch waters the nursery across the east-west link.
  run([[22.4,-2.42,-6],[22.4,-2.42,1],[22.4,-3.26,1],[-12.13,-3.26,1]],.148,irrigation)
  for(const x of [-12.13,-1.87,22.4])beam([x,-3.5,1],[x,-3.04,1],.25,green,0)
  // Brackets hang from the soffit, above all upper-level head clearances.
  for(const [x,z,h] of [[24,-6,-2.42],[24,1.85,-2.63],[30.3,-4,-3.19],[30.3,5,-3.19],
    [26.15,-17,-2.39],[-6.3,-17,-1.72],[33.46,3,-1.76],[31.55,4,-2.63],
    ...[-10,-4,2,8,14,20].map(x=>[x,1,-3.26])]){
    beam([x,h,z],[x,-1,z],.045,silver)
    box(x,h,z,.35,.37,.31,graphite)
    box(x,-1.13,z,.44,.28,.44,pearl)
  }
  for(const [x,z,r] of [[27.2,bank,.36],[28.75,bank,.36],[18,-23,.29],[-16.26,14,.4]]){
    beam([x,-1.35,z],[x,-.97,z],r,pearl,0)
    beam([x,-1.37,z],[x,-1.31,z],r*.95,silver)
  }
  // Folded sheet-metal air trunks share an axis with the ventilation grille
  // beneath the planting. The thin green strip follows the airflow.
  function duct(x,z,X,Z){
    const along=x===X,w=along?.84:Math.abs(X-x)+.84,d=along?Math.abs(Z-z)+.84:.84
    const a=(x+X)/2,b=(z+Z)/2
    box(a,-2.39,b,w,.6,d,stone)
    box(a,-2.69,b,along?.32:w,.038,along?d:.32,graphite)
    run([[x,-2.71,z],[X,-2.71,Z]],.065,air)
    const n=Math.ceil(Math.hypot(X-x,Z-z)/2.8)
    for(let i=0;i<=n;i++){
      const u=x+(X-x)*i/n,v=z+(Z-z)*i/n
      box(u,-2.34,v,along?.91:.094,.72,along?.094:.91,silver,metal)
      if(i%2===0)box(u,-1.56,v,.12,1.08,.12,graphite)
    }
  }
  duct(-7.72,-21.6,-7.72,14)
  duct(-7.72,14,-16.26,14)
  duct(-7.72,-21.6,18.96,-21.6)
  box(-16.26,-1.25,14,.76,2.4,.74,pearl)
  box(18.96,-1.36,-21.6,.76,2.08,.74,pearl)
  box(18.96,-.46,-22.3,.74,.56,2.1,pearl)
  run([[-12.13,-3.26,1],[-15.72,-3.26,1],[-15.72,-3.26,14],[-15.72,-.16,14]],.123,irrigation)
  for(const z of [-5.8,7.8]){
    duct(-12.6,z,-2.38,z)
    for(const x of [-12.6,-2.38]){
      box(x,-3.05,z,.94,.75,.88,pearl)
      box(x,-3.36,z,1.12,.33,1.08,green)
      for(let j=0;j<5;j++)box(x,-2.91-.081*j,z+.446,.71,.044,.026,graphite)
    }
  }
  for(const [x,z] of [[-7.72,-12.1],[-7.72,1],[-7.72,11.7]]){
    box(x,-2.43,z,1.25,.78,1.38,pearl)
    for(let s of [-1,1]){
      const a=x+s*.634
      box(a,-2.43,z,.04,.62,1.12,graphite)
      for(let j=0;j<6;j++)box(a+s*.03,-2.66+j*.09,z,.065,.044,1.11,green)
    }
  }
}

// Flush glazed channels at the surface. The metal bed is above the shared
// reflection plane, so the water renderer cannot leak through the floor.
function inspection(parts,lines,panes){
  const {box}=parts
  for(const [i,[a,b,c,d]] of covers.entries()){
    const x=(a+b)/2,z=(c+d)/2,w=b-a,depth=d-c
    const col=[blue,green,orange][i]
    box(x,-.088,z,w,.036,depth,graphite)
    for(const s of [-1,1]){
      box(x,-.03,z+s*depth*.5,w+.08,.086,.099,silver,metal)
      box(x,-.032,z+s*.4,w,.071,.047,col)
      box(x+s*w/2,-.038,z,.1,.11,depth,pearl)
    }
    for(let j=1;j<4;j++)box(a+w*j/4,-.014,z,.038,.047,.98,silver,metal)
    // Paired inspection caps over supply and return, or flush fan grilles
    // and light fittings at the two garden junctions.
    if(i===0){
      for(const [u,color] of [[27.2,ice],[28.75,blue]]){
        parts.beam([u,-.071,z],[u,.012,z],.325,silver)
        parts.beam([u,.012,z],[u,.016,z],.266,graphite,0)
        parts.beam([u,.016,z],[u,.019,z],.201,color,lamp)
        parts.beam([u,.019,z],[u,.023,z],.158,blue,0)
        for(let k=-2;k<=2;k++)box(u+.044*k,.024,z,.016,.009,.19,pearl)
      }
    }else{
      const u=i===1?-16.26:18.96
      box(u,-.005,z,.79,.043,.94,graphite)
      for(let k=-5;k<=5;k++)box(u+.065*k,.018,z,.033,.016,.81,silver,metal)
      for(const side of [-1,1]){
        box(x+side*(w/2-.2),.012,z,.21,.03,.87,graphite)
        box(x+side*(w/2-.2),.03,z,.13,.013,.78,i===1?0xc2ff8b:0xffcb76,lamp)
      }
    }
    for(let j=0;j<3;j++){
      const type=[[water,power,backwash],[air,irrigation,air],[power,air,power]][i][j]
      const b0=[a,-.034,z+(j-1)*.243],b1=[b,-.034,b0[2]]
      pipe(parts,lines,j===2?[b1,b0]:[b0,b1],.034,type)
    }
    panes.push(new T.PlaneGeometry(w,depth).rotateX(-Math.PI/2).translate(x,.006,z))
  }
}

export function utilities(rooms,surface,scene,time,mood){
  const leaves=foliage(),lines=[],upper=[],glass=[],panes=[]
  for(const p of filters)purifier(rooms,glass,lines,p)
  for(const p of farms)nursery(rooms,lines,leaves,p)
  for(const p of stations)station(rooms,lines,p)
  mains(rooms,lines)
  inspection(surface,upper,panes)
  const flow=currents(time,mood)
  const mesh=(list,material)=>new T.Mesh(mergeGeometries(list),material)
  const inside=[mesh(lines,flow),mesh(glass,pressureGlass(time)),leaves.finish(time)]
  for(const obj of inside){obj.layers.set(2);scene.add(obj)}
  const cover=mesh(panes,new T.MeshBasicMaterial({color:0xb6ebff,transparent:true,opacity:.18,depthWrite:false}))
  for(const obj of [mesh(upper,flow),cover]){obj.layers.set(1);scene.add(obj)}
  return inside
}
