import fs from 'node:fs'
import {launch} from './capture.mjs'
import path from 'node:path'
import {pathToFileURL} from 'node:url'
const {browser,page}=await launch(932,582)
try{
 let data=[]
 for(let [name,time,alt,angle,small] of [['整岛',0,.51,.261,false],['灯塔山坡',0,.52,.439,true],['黄昏',1,.48,-.308,false],['夜航',2,.49,.293,false]]){
  const src=await page.evaluate(({time,angle,alt,small})=>{
   window.freezeView=true;let a=bayView
   a.load(generate({seed:small?1865:1864,small}));a.orbit(angle,alt,1.04);a.setLight(time);a.render(2.8);return a.el.toDataURL('image/jpeg',.91)
  },{time,angle,alt,small})
  data.push({name,src})
 }
 let extra='div#viewFrame{position:relative;height:500px;overflow:hidden;border-radius:var(--radius,12px);transform:translateZ(0);isolation:isolate}#ui .mast,#ui #guide,#ui .corner,#ui #showSave{display:none}#ui .north{left:12px;right:12px;top:11px;justify-content:space-between}#ui .east{right:12px}#ui .south{bottom:10px}#ui .panel{top:67px;max-height:338px}#ui .modes{padding:4px}#ui .modes button{font-size:12px;min-height:34px;padding:0 9px}#fallback{overflow:hidden}#fallback img{display:block;width:100%;border-radius:var(--radius,12px)}#fallback .views{display:flex;gap:5px;justify-content:center;padding-top:8px;color:var(--foreground,#173e52)}#fallback button{font-size:13px;padding:0 8px}#fallback p{font-size:12px;text-align:center;color:var(--foreground,#173e52)}@media(max-width:640px){#ui .modes button{padding:4px 6px;font-size:11px}#ui #editor{height:42%;bottom:72px}#ui .east{top:60px}#ui .east button{min-height:26px}}'
 const fall='<div id="fallback" hidden><img id="shot" alt="灯塔湾实机镜头"><div class="views">'+data.map(({name},i)=>'<button type="button" data-v="'+i+'">'+name+'</button>').join('')+'</div><p>当前为实机截图。打开离线版可以旋转、回放和编辑。</p></div>'
 let s=fs.readFileSync('LighthouseBay.html','utf8').replace('overflow:hidden;height:100%;width:100%;background:#127ca0;','width:100%;').replace('</style>',extra+'</style>').replace('<body>','<body><div id="viewFrame">')
 s=s.replace('<script>','</div>'+fall+'<script>window.offlineGallery=function(){const frames='+JSON.stringify(data)+';document.getElementById("viewFrame").hidden=true;document.getElementById("fallback").hidden=false;const btns=Array.from(document.querySelectorAll("[data-v]"));btns.forEach((b,i)=>b.onclick=()=>{document.getElementById("shot").src=frames[i].src;for(let x of btns)x.classList.toggle("active",x===b)});btns[0].click()}; if(document.createElement("canvas").getContext("webgl2")){').replace('</script>','}else window.offlineGallery();setTimeout(()=>{if(!window.ready)window.offlineGallery()},6000);</script>')
 const output=path.resolve('Tests/work/Inline.html')
 fs.writeFileSync(output,s)
 await page.setViewportSize({width:728,height:500})
 await page.goto(pathToFileURL(output).href)
 await page.waitForFunction(()=>window.ready||!document.getElementById('fallback').hidden)
 console.log('inline viewport',await page.evaluate(()=>[window.ready,document.body.scrollHeight,document.body.scrollWidth]))
 await page.screenshot({path:'Tests/work/Inline.png'})
}finally{await browser.close()}
