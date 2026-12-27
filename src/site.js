export const floorRadius=58
export const domeRadius=63
export const domeHeight=49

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
