// Small glossy, shaded vector icons stay sharp on both the taskbar and desktop.
const gradients={
  monitor:['#e1faff','#929aa2','#4a5260','#d3d9dd'],screen:['#1b5bca','#282596','#256ede','#81f1ff'],
  yellow:['#fff7b1','#ffdc5d','#efac1c'],blue:['#d8feff','#00bdef','#095498','#00bef3'],
  red:['#ffef9f','#ff6d17','#e31d00'],green:['#eeff9d','#aedd09','#559914'],
  paper:['#fff','#f9faff','#95c9ed'],orange:['#ffeab1','#ff9e1d','#da5100'],
  glass:['#c7ffff','#e8f4ff','#87a6ba','#ecffff'],edge:['#f8ffff','#68849b','#deffff'],
  jewel:['#429bec','#003871','#05275c','#00c9ff']
}
const gradientDefs=Object.entries(gradients).map(([id,colors])=>
  '<linearGradient id="vi-'+id+'" x1="25%" x2="60%" y2="100%">'+colors.map((c,i)=>
    '<stop offset="'+i/(colors.length-1)+'" stop-color="'+c+'"/>').join('')+'</linearGradient>').join('')
const rect=(x,y,w,h,r,c,s='none')=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="url(#vi-'+c+')" stroke="'+s+'"/>'
const wheel=(r,id)=>'<circle cx="24" cy="24" r="'+r+'" fill="url(#vi-'+id+')"/>'
const flag='<g transform="translate(6 6) skewX(-12) rotate(12 17 18)"><path fill="url(#vi-red)" d="M5 6Q14 0 23 3V19Q14 16 5 22Z"/><path fill="url(#vi-green)" d="M25 3Q36 6 43 0V16Q36 22 25 19Z"/><path fill="url(#vi-blue)" d="M5 24Q14 18 23 21V37Q14 34 5 40Z"/><path fill="url(#vi-yellow)" d="M25 21Q36 24 43 18V34Q36 40 25 37Z"/></g>'
const folder='<path d="M3 9L17 6L23 10L45 8V38L3 43Z" fill="url(#vi-yellow)" stroke="#ae730e"/>'+rect(6,13,35,22,1,'paper')+'<path d="M3 16L45 14L41 40L3 43Z" fill="url(#vi-yellow)" stroke="#cd9737"/><path d="M4 17L44 15" stroke="#fffde1" stroke-width="2"/>'
const globe=wheel(21,'blue')+'<path d="M4 23H44M9 10Q24 17 39 10M9 37Q24 30 39 37M24 3V45M24 3C10 10 10 38 24 45C38 38 38 10 24 3" fill="none" stroke="#ecfeff" stroke-width="1.5"/>'
const pc='<path d="M21 32L18 41L32 44L42 39L32 36V32" fill="url(#vi-monitor)" stroke="#535c66"/><g transform="matrix(1 .1 0 1 0 -2)">'+rect(9,6,37,29,1,'monitor','#363d47')+rect(12,9,31,22,0,'screen','#161d47')+'<path d="M12 9H43V15L13 28" fill="#ffffff38"/><path d="M35 32h5" stroke="#63ff8f"/></g><path d="M2 14L7 12L17 14V38L10 41L2 38Z" stroke="#586b7a" fill="url(#vi-glass)"/><path d="M10 15L17 14V38L10 41Z" fill="#55606d"/><path d="M3 17l6 1m-6 2l6 1" stroke="#313941"/><circle cx="6" cy="32" r="1.3" fill="#00ceff"/>'
const picture=rect(2,7,44,34,2,'paper','#636d83')+rect(5,10,38,27,0,'blue')+'<circle cx="34" cy="17" r="5" fill="#fff37c"/><path d="M5 27Q16 18 32 37H5Z" fill="#2c7234"/><path d="M9 37Q29 19 43 24V37Z" fill="url(#vi-green)"/>'
const small=s=>'<g transform="translate(15 14) scale(.71)">'+s+'</g>'
const icons={
  player:wheel(22,'edge')+wheel(20,'blue')+'<path fill="#fff" d="M18 11L37 24L18 37Z"/><ellipse cx="24" cy="13" rx="16" ry="8" fill="white" opacity=".35"/>',
  flag,folder,computer:pc,network:globe+small(pc),pictures:folder+small(picture),photo:picture,
  start:wheel(23,'edge')+wheel(21.8,'jewel')+'<ellipse cx="24" cy="13" rx="16" ry="9" fill="#fff" opacity=".29"/><g transform="translate(4 2) scale(.76)">'+flag+'</g>',
  browser:'<text x="3" y="41" font-size="54" font-family="Arial" font-weight="bold" font-style="italic" fill="url(#vi-blue)" stroke="#005ea0">e</text><path d="M38 27C65 -15 12 4 3 35L8 30C15 9 58 -8 38 27" fill="#f3b200" stroke="#ffe978"/>',
  bin:'<path d="M6 9L10 40Q24 48 38 40L42 9Z" fill="url(#vi-glass)" stroke="#6995a8"/><ellipse cx="24" cy="9" rx="18" ry="5.6" fill="#7fa7b6" stroke="#edffff" stroke-width="2"/><ellipse cx="24" cy="11" rx="15" ry="3" fill="url(#vi-glass)"/><path d="M12 16L14 38" stroke="#fff" stroke-width="2"/><text x="12" y="37" font-size="25" fill="#39953e">♻</text>',
  notes:'<g transform="rotate(-10 24 24)">'+rect(7,6,34,38,2,'blue','#005076')+rect(8,7,32,34,2,'paper','#6e9aab')+'<path d="M12 15h24m-24 5h24m-24 5h24m-24 5h24m-24 5h14" stroke="#8ab7d1"/><path stroke="#124665" stroke-width="3" stroke-dasharray="2 2" d="M10 7h28"/></g>',
  calc:rect(6,3,36,42,3,'monitor','#2b4965')+rect(9,6,30,10,1,'paper','#516b7f')+Array.from({length:16},(_,i)=>rect(9+i%4*7.9,19+Math.floor(i/4)*6.2,6,5,.9,i===3?'red':i%4===3?'blue':'paper','#667489')).join(''),
  paint:'<path d="M4 30C-5 10 22 -2 39 10Q54 27 34 27Q18 22 25 36C25 49 9 41 4 30" fill="url(#vi-yellow)" stroke="#966025"/>'+['#399de6','#e31a0b','#32a830','#e98517'].map((c,i)=>'<circle fill="'+c+'" cx="'+[10,15,24,34][i]+'" cy="'+[26,15,10,15][i]+'" r="4"/>').join('')+'<path d="M19 38L41 5Q46 -1 46 7L24 40" fill="url(#vi-red)" stroke="#854315"/><path d="M25 36Q21 48 9 43Q16 40 18 34" fill="url(#vi-blue)"/>',
  disk:'<path d="M3 30L11 10L37 10L45 30V39H3Z" fill="url(#vi-glass)" stroke="#4e6671"/>'+rect(3,30,42,10,2,'monitor','#324451')+'<path d="M7 35H29" stroke="#263b4d" stroke-width="2"/><circle cx="38" cy="35" r="1.6" fill="#88fe31"/>',
  settings:pc+small(wheel(20,'edge')+wheel(13,'jewel')+wheel(8,'glass')),
  welcome:wheel(22,'blue')+wheel(19,'jewel')+'<g transform="translate(4 2) scale(.76)">'+flag+'</g>',
  help:wheel(22,'blue')+'<text x="12" y="37" font-size="36" fill="#fff" font-weight="bold">?</text>',
  desktop:rect(3,6,42,34,1,'blue','#324454')+rect(21,3,25,24,1,'paper','#447493')+rect(22,5,23,4,0,'blue'),
  user:rect(1,1,46,46,5,'edge','#384956')+rect(4,4,40,40,3,'blue')+'<path d="M5 39Q8 31 16 30Q24 34 32 30Q40 31 43 39V43H5Z" fill="url(#vi-orange)"/><ellipse cx="24" cy="20" rx="10" ry="12" fill="url(#vi-orange)"/>'
}
export const symbols='<svg width="0" height="0" style="position:absolute"><defs>'+gradientDefs+Object.entries(icons).map(([k,v])=>'<symbol id="vi-icon-'+k+'" viewBox="0 0 48 48">'+v+'</symbol>').join('')+'</defs></svg>'
export const icon=(name,size=24)=>'<svg class="vi-icon" width="'+size+'" height="'+size+'" aria-hidden="true"><use href="#vi-icon-'+name+'"/></svg>'
