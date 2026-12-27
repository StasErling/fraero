import * as T from 'three'
import { time } from './light.js'
import { tower } from './paths.js'
import { ripples, waterLightGLSL } from './optics.js'

// The bowed case has an opaque back. The round case is viewed from every
// side, so only its far wall and the undersurface of its lid are drawn.
export function aquariumMaterial(round){
  return new T.ShaderMaterial({
    side:round?T.BackSide:T.FrontSide,
    uniforms:{clock:time,ripples:{value:ripples},height:{value:round?13.02:3.58},base:{value:round?0:.39}},
    vertexShader:`
      varying vec3 P;
      void main(){
        P=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,
    fragmentShader:waterLightGLSL+`
      varying vec3 P;
      uniform float height,base;
      void main(){
        float y=clamp((P.y-base)/height,0.,1.);
        vec2 p=P.xz+vec2(.24,-.15)*P.y;
        vec3 r=rippleField(p);
        float beam=sin(p.x*3.1+1.23*p.y+.4*clock+r.y)*.5+.5;
        float scatter=.27+.73*y;
        vec3 c=mix(vec3(.002,.032,.106),vec3(.003,.352,.583),y);
        c=mix(c,vec3(.026,.786,.805),y*y*y);
        c+=vec3(.018,.19,.21)*(r.x*.62+pow(beam,6.)*.53)*scatter;
        c+=vec3(.12,.28,.25)*smoothstep(.59,1.42,r.x)*pow(y,4.);
        c*=.67+.33*smoothstep(0.,.09,min(y,1.-y));
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }
    `
  })
}

const {cos,sin,PI}=Math
const tau=2*PI
// Ribbons, rounded stones and a rippled sand bed share one static mesh per
// tank. Only the free ends of the seagrass move.
export function seabed(scene,round){
  let seed=round?118:778
  const rnd=()=>((seed=Math.imul(seed,48271)>>>0)/4294967296)
  const positions=[],colors=[],weight=[],indices=[]
  const origin=round?tower:{x:0,z:0}
  const low=round?.14:.427
  function vertex(x,y,z,c,w=0){
    positions.push(origin.x+x,y,origin.z+z)
    colors.push(c.r,c.g,c.b)
    weight.push(w)
    return weight.length-1
  }
  function quad(a,b,c,d){indices.push(a,b,c,a,c,d)}
  const sand=new T.Color(0xa6e6ce)
  const segments=round?70:84
  for(let i=0;i<=segments;i++){
    const t=round?tau*i/segments:1.28+1.1*i/segments
    for(let j=0;j<=6;j++){
      const r=round?2.945*j/6:12.122+j*.183
      const h=low+.026*sin(26*t+r*4)+.011*rnd()
      const k=vertex(r*cos(t),h,r*sin(t),sand.clone().multiplyScalar(.69+rnd()*.29))
      if(i&&j)quad(k-8,k-1,k,k-7)
    }
  }
  function pebble(x,z,s){
    const c=new T.Color([0x437882,0x437075,0x66a49b,0x85c7b5,0xa2d7bf][Math.floor(rnd()*5)])
    const h=s*(.47+rnd()*.84),start=weight.length
    for(let j=0;j<4;j++){
      const a=j*PI/6
      for(let i=0;i<8;i++){
        const b=tau*i/8,r=s*cos(a)*(.85+.21*rnd())
        const k=vertex(x+r*cos(b),low-.028+h*sin(a),z+r*sin(b)*.78,
          c.clone().multiplyScalar(.24+.78*sin(a)))
        const n=start+8*j+(i+1)%8
        if(j)quad(k-8,k,n,n-8)
      }
    }
  }
  function grass(x,z,s){
    for(let i=0;i<8;i++){
      const a=tau*rnd(),h=s*(.46+.54*rnd()),w=.018+rnd()*.032
      const shade=new T.Color(i%3?0x4bdd82:0xacdf47)
      for(let j=0;j<=5;j++){
        const t=j/5,r=.16*t+.07*sin(5*t+i)*t
        for(const side of [-1,1]){
          const u=w*side*(1-t**4)
          const k=vertex(x+cos(a)*r-sin(a)*u,low-.054+h*t,z+sin(a)*r+cos(a)*u,
            shade.clone().multiplyScalar((.12+.94*t)*(1+side*.24)),.05*t*t)
          if(j&&side>0)quad(k-3,k-1,k,k-2)
        }
      }
    }
  }
  for(let i=0;i<(round?48:68);i++){
    const t=round?tau*rnd():1.32+rnd()*1.02
    const r=round?2.44*rnd():12.45+.46*rnd()
    const size=.087+.202*rnd()**2
    pebble(r*cos(t),r*sin(t),size)
    if(i%3===0)grass(r*cos(t),r*sin(t),.34+.31*rnd())
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geo.setAttribute('weight',new T.Float32BufferAttribute(weight,1))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  const mat=new T.ShaderMaterial({
    side:T.DoubleSide,vertexColors:true,
    uniforms:{clock:time,ripples:{value:ripples}},
    vertexShader:`
      uniform float clock;
      attribute float weight;
      varying vec3 P,C;
      void main(){
        P=position;
        P.xz+=weight*vec2(sin(clock*1.6+P.z*4.),cos(clock+P.x*3.));
        C=color*(.48+.38*abs(dot(normal,normalize(vec3(-.6,.8,.56)))));
        gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
      }`,
    fragmentShader:waterLightGLSL+`
      varying vec3 P,C;
      void main(){
        float caustic=rippleField(P.xz*1.85+P.y*.18).x;
        vec3 c=vec3(.008,.066,.12)+C*vec3(.57,.85,.96)*(.71+caustic);
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`
  })
  const mesh=new T.Mesh(geo,mat)
  // The foot of the case hides the gravel from the floor reflection.
  mesh.layers.set(1)
  scene.add(mesh)
}
