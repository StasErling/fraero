// Only the last eight PNGs and (if different) the current wallpaper stay alive.
export const shots=[]
export const changes=new EventTarget()
let serial=0,background
function release(url){
  if(url?.startsWith('blob:')&&url!==background&&!shots.some(p=>p.url===url))URL.revokeObjectURL(url)
}
export function setBackground(url){
  const old=background
  background=url
  release(old)
}
export function addShot(blob){
  shots.push({url:URL.createObjectURL(blob),name:'DSC_'+String(++serial).padStart(4,'0')+'.png'})
  if(shots.length>8)release(shots.shift().url)
  changes.dispatchEvent(new Event('change'))
}
export function download(url,name){
  const link=document.createElement('a')
  link.href=url
  link.download=name
  link.click()
}
