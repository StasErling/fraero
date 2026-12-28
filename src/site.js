export const domeRadius=63
export const domeHeight=49
// Just left of the opening view, on the way to the pool stairs.
export const poolTerminal={x:-7.28,z:25.38,yaw:.91}
// The lower glazing sits just inside the ribs. The deck, rail and walking
// limit all follow its footprint, with room for the camera behind the rail.
export const floorRadius=domeRadius-.45
export const railRadius=floorRadius-.2
export const walkRadius=railRadius-.35

// Coordinates shared by the wall cut-outs, glass, fish and clearance tests.
export const reefWall={x:-24,z:5,r:6.15}
export const portholes=[{angle:0,y:1.57,r:.92},{angle:1.04,y:1.65,r:1.06}].map(p=>({
  ...p,x:reefWall.x+reefWall.r*Math.cos(p.angle),z:reefWall.z+reefWall.r*Math.sin(p.angle),
  yaw:Math.PI/2-p.angle
}))

// Pool outlines are shared by the tile cutouts, coping and walking boundaries.
export const basins=[
  {x:40,z:0,rx:9.6,rz:21.75},
  {x:-40,z:1,rx:9.45,rz:19.5},
  {x:4,z:-44,rx:17,rz:6.7},
  {x:-1,z:43,rx:22,rz:7}
]

export function roofHeight(x,z){
  return domeHeight*Math.sqrt(1-(x*x+z*z)/domeRadius**2)
}

// Pool-facing grilles on the seven green columns.
export const speakers=Array.from({length:7},(_,i)=>{
  const a=1.16+i/6
  return {a,x:31.56*Math.cos(a),y:2.46,z:31.56*Math.sin(a)}
})
