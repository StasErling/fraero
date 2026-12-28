export default `:host{position:fixed;inset:0;display:block;z-index:1000;font:12px "Segoe UI",Tahoma,sans-serif;color:#111;user-select:none;isolation:isolate;background:#004455;overflow:hidden}
:host([hidden]),[hidden]{display:none!important}
*{box-sizing:border-box}
button,input,textarea{font:inherit;color:inherit}
button{border:0;background:none;text-align:left;padding:0;cursor:default}
button:disabled{opacity:.42}
button:focus-visible{outline:1px dotted currentColor;outline-offset:-3px}
svg{flex:none;vertical-align:middle;overflow:visible}
.vi-icon{filter:drop-shadow(0 1px 1px #0004);pointer-events:none}
#screen{position:absolute;inset:0;outline:none;overflow:clip;background-position:center;background-size:100% 100%}
#work{position:absolute;inset:0 0 30px}
#shortcuts{position:absolute;top:7px;left:1px;display:grid;gap:12px}
#shortcuts button{color:white;width:86px;text-align:center;padding:4px 1px;line-height:19px;text-shadow:0 1px 3px #000,1px 1px 2px #000;border:1px solid transparent;border-radius:3px}
#shortcuts button:hover,#shortcuts button:focus{border-color:#bdeaff8c;background:linear-gradient(#fff4,#94d4ff33);box-shadow:inset 0 0 0 1px #fff3}
#shortcuts svg{display:block;margin:auto auto 4px;filter:drop-shadow(0 2px 3px #00142777)}
#gadgets{position:absolute;right:0;top:0;bottom:0;width:150px;background:linear-gradient(90deg,transparent,#06253435 60%,#0015245a);display:flex;align-items:center;flex-direction:column;gap:15px}
#gadgets>div{align-self:flex-end;margin:6px 6px -9px;height:20px;display:flex;background:linear-gradient(#42515b99,#061b26d6);border-radius:11px;border:1px solid #fff4;color:white;font-size:15px}
#gadgets>div button{width:24px;text-align:center;line-height:15px}
#gadgets>div button:hover{color:#8ce4ff}
#gadgets>button{filter:drop-shadow(1px 3px 4px #0007)}
#dial{border-radius:50%}
#forecast,#slide{display:block;border:2px solid #162937;outline:1px solid #ffffff69;border-radius:4px;width:132px;height:99px;background:#043056;object-fit:cover}
#exitHint{pointer-events:none;position:absolute;top:18px;left:50%;transform:translateX(-50%);background:#092335bd;color:white;border:1px solid #fff6;padding:6px 16px;border-radius:16px;animation:hint 3.8s forwards;z-index:300}
@keyframes hint{0%,75%{opacity:1}100%{opacity:0}}
#bar{position:absolute;bottom:0;left:0;right:0;height:30px;z-index:200;display:flex;align-items:center;gap:1px;padding:0 6px 0 55px;color:#fff;box-shadow:0 -1px 2px #000b,inset 0 1px #ffffff80,inset 0 -1px #080f1c;background:linear-gradient(#5f6b6ed6,#383f45ea 47%,#080d10ec 51%,#0d1620f0);backdrop-filter:blur(10px)}
#bar:has(#orb[aria-expanded=true]){z-index:202}
#orb{position:absolute;bottom:0;left:5px;width:44px;height:44px;border-radius:50%;transition:filter .15s}
#orb:hover,#orb[aria-expanded=true]{filter:brightness(1.25) drop-shadow(0 0 6px #16cfff)}
#quick,#tasks,#tray{display:flex;align-items:center;gap:2px;height:100%}
#quick{padding-right:7px;margin-right:4px}
#quick button,#tray button{height:25px;border:1px solid transparent;border-radius:3px;padding:2px;white-space:nowrap}
#quick button:hover,#tray button:hover{border-color:#ffffff55;background:#ffffff25}
#tasks{flex:1;min-width:0;overflow:hidden}
#tasks button{height:25px;flex:0 1 159px;min-width:29px;display:flex;gap:5px;align-items:center;padding:1px 6px;border:1px solid #13181dad;box-shadow:inset 0 0 0 1px #fff4;border-radius:3px;background:linear-gradient(#ffffff28,#ffffff09 48%,#0002 50%,#ffffff18)}
#tasks span{overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
#tasks button.active,#tasks button:hover{background:linear-gradient(#ffffff52,#ffffff20 45%,#011e3480 50%,#7bd3ff88);box-shadow:inset 0 0 3px #c5efff88}
#tray{background:linear-gradient(90deg,#ffffff1e,transparent);border-left:1px solid #fff2;padding-left:9px;gap:6px}
#tray time{margin:0 8px}
#start,.popup{position:absolute;bottom:30px;z-index:201;color:#fff;border:1px solid #111c25;border-radius:7px;box-shadow:inset 0 0 1px 1px #ffffff87,0 5px 20px #0008;backdrop-filter:blur(15px);background:linear-gradient(138deg,#ffffff12 13%,transparent 14% 40%,#fff1 48%,transparent 49%),linear-gradient(#4b5661e6,#17212be8 42%,#080e13ef)}
#start{left:0;display:grid;grid-template-columns:minmax(0,254px) minmax(0,159px);width:min(429px,100%);height:min(486px,100% - 35px);padding:7px 7px 4px;border-bottom-left-radius:0;border-bottom-right-radius:0;animation:reveal .12s}
@keyframes reveal{from{opacity:0;transform:translateY(4px)}}
#programs{border:1px solid #0009;border-radius:5px;background:white;color:#101010;display:flex;flex-direction:column;overflow:hidden;box-shadow:inset 0 0 0 1px #dce5ed}
#apps{flex:1;overflow:auto;padding:3px}
#apps button,#places button,#all{display:flex;align-items:center;gap:8px;width:100%;border:1px solid transparent;border-radius:3px;padding:3px 5px;min-height:32px}
#apps button:hover,#all:hover,.row:hover,.choice:hover,.options button:hover,.cmd:hover{background:linear-gradient(#f4fbff,#d8efff);border-color:#a6d9fc;box-shadow:inset 0 0 1px 1px #fff}
#apps strong{display:block}
#apps small{display:block;font-size:11px;color:#666}
hr{margin:4px 6px;border:0;border-top:1px solid #bfc8cd85}
#all{border-top-color:#cdd5d9;min-height:28px;padding-left:10px}
#query{height:37px;display:flex;align-items:center;padding:6px;background:linear-gradient(#f7f8f8,#dde5ea)}
input[type=search]{height:23px;background:white;border:1px solid #8698aa;box-shadow:inset 1px 1px 2px #3453;padding:2px 5px;min-width:0;flex:1;outline:none}
input[type=search]:focus{border-color:#3a9ace}
input::placeholder{font-style:italic}
#places{position:relative;padding:39px 4px 4px 8px;display:flex;flex-direction:column;min-height:0}
#places>svg{position:absolute;top:-35px;left:50%;transform:translateX(-50%);filter:drop-shadow(1px 2px 3px #0009)}
#places section{overflow:auto;flex:1}
#places button{min-height:30px;padding:5px 8px;text-shadow:0 1px 3px black}
#places button:hover{border-color:#fff8;background:linear-gradient(#fff4,#fff2 46%,#0001 50%,#b4e5ff55)}
#places footer{display:flex;justify-content:center;gap:1px;padding-top:5px}
#places footer button{font-size:16px;justify-content:center;width:47px;min-height:24px;height:24px;background:linear-gradient(#fff4,#fff1 46%,#0003 50%,#fff2);border:1px solid #7d8b94}
#places footer .power{color:#ffcb54}
#places footer .power:hover{background:linear-gradient(#edb560,#c44312)}
#places footer button:last-child{width:25px;font-size:12px}
#layers{position:absolute;inset:0;pointer-events:none;isolation:isolate}
.win{pointer-events:auto;position:absolute;display:flex;flex-direction:column;min-width:220px;min-height:140px;padding:0 6px 6px;border-radius:8px;border:1px solid #2d4556d9;box-shadow:inset 0 0 0 1px #fff9,0 3px 12px #0007;backdrop-filter:blur(9px);background:linear-gradient(115deg,#c7ddea9c,#effaff70 17%,#fff6 18%,#accbe148 41%,#fff5 42%,#98aac652 55%,#c2dfe19c),linear-gradient(#d7ebfbbb,#7e9bae99 140px,#abcdde8a);animation:reveal .14s}
.win.active{background:linear-gradient(119deg,#cceaff50 7%,#fff6 8%,#fff3 17%,#568fa518 18%,#cde9ff33 34%,#fffffe50 35%,#fff2 44%,transparent 46% 68%,#fff4 76%,transparent 77%),linear-gradient(#a1d6e5bb,#64a3c570 90px,#87b6d790);border-color:#15283a;box-shadow:0 5px 22px #0009,inset 0 0 0 1px #f4ffffdb}
.win.max{inset:0!important;width:100%!important;height:100%!important;border-radius:0;border:0;background:#111c26;box-shadow:none;padding:0 2px 2px}
.titlebar{height:29px;flex:none;display:flex;align-items:center;gap:6px;touch-action:none;cursor:default}
.titlebar span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;flex:1;text-shadow:0 0 3px white,0 0 5px white,0 0 9px white,0 0 12px white}
.max .titlebar{color:white;padding-left:6px}
.max .titlebar span{text-shadow:none}
.caption{align-self:flex-start;display:flex;margin-top:-1px;box-shadow:0 1px 1px #fff9;border-radius:0 0 5px 5px}
.caption button{display:grid;place-items:center;width:27px;height:20px;color:white;font:bold 14px Arial;line-height:16px;text-shadow:0 1px 2px #000,0 0 2px #000;border:1px solid #263948b8;border-right:0;box-shadow:inset 0 0 0 1px #fff5;background:linear-gradient(#fff6,#fff2 45%,#24466355 51%,#beefff30)}
.caption button:first-child{border-radius:0 0 0 5px}
.caption button:last-child{width:46px;border-radius:0 0 5px;border-right:1px solid #263948b8;font-size:18px}
.active .caption button:last-child{background:linear-gradient(#f7bfad,#d87055 46%,#a82f0d 50%,#d64726)}
.caption button:hover{background:linear-gradient(#bcf7ff,#6abff0 45%,#046ab8 50%,#29eaff);box-shadow:0 0 10px #26cdff,inset 0 0 2px #fff}
.caption button:last-child:hover{background:linear-gradient(#ffd7b1,#ff7c59 45%,#c12700 50%,#ff6519);box-shadow:0 0 12px #ff4315}
.inside{display:flex;flex-direction:column;flex:1;overflow:hidden;border:1px solid #42576c;box-shadow:0 0 0 1px #fff8;background:white}
.grip{position:absolute;bottom:0;right:0;cursor:nwse-resize;width:15px;height:15px;touch-action:none}
.max .grip{display:none}
.popup{bottom:34px;right:6px;padding:7px}

.menuline,.tools,.address,.actions{display:flex;align-items:center;gap:3px;padding:3px 6px;flex:none;background:linear-gradient(white,#e4e9f2 48%,#d1dae9 50%,#e0e6f4);border-bottom:1px solid #aebacc}
.cmd{padding:2px 6px;border:1px solid transparent;border-radius:3px;white-space:nowrap}
.menuline{padding:1px 3px}
.notes{width:100%;height:100%;font:15px Consolas,monospace;line-height:1.34;resize:none;padding:4px;outline:none;border:none}
.status{background:#edf1f5;border-top:1px solid #c9cdd5;font-size:11px;padding:4px 8px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.address{background:linear-gradient(#f7fbff,#e6edf2);padding:4px 7px}
.address input{max-width:29%}
.address button.arrow{border-radius:50%;border:1px solid #235187;background:linear-gradient(#bfe5ff,#307ccd 45%,#0052a9 52%,#66d3ff);box-shadow:0 0 0 1px white,inset 0 0 2px white;color:white;width:24px;height:24px;text-align:center;font:bold 17px Arial;text-shadow:0 1px 2px #114b83}
.crumb{background:white;border:1px solid #8296b2;flex:1;overflow:hidden;white-space:nowrap;padding:1px 4px;line-height:19px}
.tools{color:white;background:linear-gradient(#6689a4,#37617c 44%,#143f5d 51%,#245e7b);border-bottom:1px solid #152f4c;min-height:31px}
.tools button:hover{color:#082e49}
.explorer{display:flex;flex:1;min-height:0}
.tree{width:153px;flex:none;padding:5px;border-right:1px solid #b0bfce;background:linear-gradient(110deg,#f9fdff,#e6eef7);overflow:auto}
.tree strong{display:block;color:#365472;padding:6px 2px}
.row{display:flex;align-items:center;padding:4px;gap:6px;border-radius:3px;border:1px solid transparent;width:100%}
.files{flex:1;overflow:auto;align-content:start;padding:9px;min-width:0}
.section{font-size:14px;color:#194985;display:flex;align-items:center;gap:7px;margin:6px 2px}
.section:after{content:'';flex:1;height:1px;background:#d3ddeb}
.choice{padding:5px;display:inline-flex;gap:7px;align-items:center;width:195px;max-width:100%;border:1px solid transparent;border-radius:4px;vertical-align:top}
.choice small{display:block;color:#637286}
.choice img{width:68px;height:46px;object-fit:cover;border:2px solid white;box-shadow:0 1px 3px #0008}
.row img{width:30px;height:22px;object-fit:cover;flex:none}
.meter{height:13px;width:110px;margin:3px 0;border:1px solid #98a1ac;border-radius:2px;background:linear-gradient(#aaa,#f5f5f5)}
.meter div{height:100%;width:32%;background:linear-gradient(#14beff,#9ce9ff 49%,#009ad6 50%,#09cfff)}
.details{display:flex;align-items:center;background:linear-gradient(90deg,#d9e8fc,#fff);border-top:1px solid #aac2d8;height:57px;gap:12px;padding:6px 13px;color:#254362}
.content{padding:16px;flex:1;overflow:auto;line-height:1.5}
.content h2{color:#174a91;font-size:17px;font-weight:400;margin:2px 0 12px}
.banner{display:flex;align-items:center;padding:18px;gap:14px;font-size:22px;font-weight:300;color:white;text-shadow:0 1px 3px #0008;background-size:cover;background-position:center}
.push,.keys button{border:1px solid #718398;border-radius:3px;box-shadow:inset 0 0 0 1px #fff;padding:4px 13px;background:linear-gradient(#fff,#e6e9ed 47%,#c9d1da 50%,#e7ebf0);text-align:center}
.push:hover,.keys button:hover{background:linear-gradient(#fafeff,#d6f2ff 47%,#8dd9fa 50%,#c7efff);border-color:#1284c9}
.keys{display:grid;grid-template-columns:repeat(4,1fr);grid-template-rows:repeat(5,1fr);flex:1;gap:5px;padding:9px;background:#e6ebf2}
.keys button{font:15px Arial;color:#163387;padding:3px;min-height:16px}
.keys button:nth-child(4n){color:#a41419}
.result{font:23px Consolas,monospace;text-align:right;background:linear-gradient(#dceaf8,#fff);border:1px solid #8494a2;padding:8px;overflow:hidden}
.paintbar{display:flex;flex-wrap:wrap;gap:4px;padding:5px 7px;align-items:center;background:#ece9d8}
.paintbar button.swatch{width:20px;height:20px;border:2px inset white}
.paintbar button[aria-pressed=true]{outline:1px solid #111}
.drawing{flex:1;background:#818890;padding:5px;min-height:0}
.drawing canvas{width:100%;height:100%;cursor:crosshair;touch-action:none;background:white}
.viewer{flex:1;min-height:0;width:100%;object-fit:contain;background:#121b26}
.actions{justify-content:center;flex-wrap:wrap;gap:9px;padding:6px}
@media(max-height:560px){#places button{min-height:24px;padding:3px}#apps button{padding:1px 5px}#slide{display:none}}
@media(max-width:600px){.tree,#quick,#tray>span{display:none}.address input{width:64px}.details{height:36px}.choice{width:170px}.tools{overflow:auto}#places button{padding-left:3px}#start{grid-template-columns:60% 40%}#tray{gap:1px}}

.stereo{height:100%;display:flex;flex-direction:column;background:#06172d;color:#dbf6ff;overflow:auto}
.tuner{padding:13px 17px;color:#aeefff;background:radial-gradient(ellipse 70% 130% at 90% 140%,#96ed52,transparent 68%),radial-gradient(ellipse 75% 100% at 64% 105%,#00bde9,transparent),linear-gradient(170deg,#225788,#042454 55%,#095f90);border-bottom:1px solid #6dd5f7;text-shadow:0 1px 2px #023156}
.tuner div{font:10px Tahoma;color:#8cd9ff}
.tuner strong,.playlist button:first-child{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.tuner strong{font:20px "Segoe UI",sans-serif;color:white;margin:4px 0}
.playlist{flex:1;min-height:54px;overflow:auto;padding:9px;color:#a5c4d8}
.playlist>div{display:flex;align-items:center;border:1px solid transparent;border-radius:4px}
.playlist>div:hover{background:#123657}
.playlist .current{background:linear-gradient(#2876a6,#0e446c);color:white;border-color:#52bcf0}
.playlist button{padding:6px 10px}
.playlist button:first-child{flex:1;min-width:0}
.playlist button:last-child{font-size:16px;padding:3px 9px}
.transport{background:linear-gradient(#304f70,#10293f 52%,#011728 53%,#13547f);border-top:1px solid #68bbdf;padding:4px 12px 8px}
.timeline,.buttons,.buttons label{display:flex;align-items:center;justify-content:center;gap:9px}
.timeline{font-variant-numeric:tabular-nums}
.timeline input{flex:1;min-width:40px}
.stereo input{accent-color:#4dcffe}
.buttons label input{width:86px}
.buttons button{background:linear-gradient(#6e9bc0,#183f64 49%,#092340 50%,#2279b4);border-radius:20px;border:1px solid #85badd;padding:6px 10px;box-shadow:0 2px 4px #001429}
.buttons .round{width:43px;height:43px;font-size:19px;text-align:center;border:2px solid white;background:radial-gradient(ellipse at 50% 5%,#dffcff,transparent 50%),linear-gradient(#2fbbff,#014ca8 55%,#00beff)}
.buttons button:hover{filter:brightness(1.25)}
`
