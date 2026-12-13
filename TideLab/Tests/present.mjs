import {launch} from './capture.mjs'
import fs from 'node:fs'
import path from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const {page,browser,errors}=await launch(920,575)
const url=p=>pathToFileURL(path.resolve(p)).href
try{
  await page.context().setOffline(true)
  const samples=[]
  for(let name of ['Harbour','Seafront','LittlePort']){
     const data=JSON.parse(fs.readFileSync('Examples/'+name+'.json','utf8'))
     const jpg=await page.evaluate(data=>{
        window.freezeView=true;loadData(data)
        const v=bayView;v.orbit(.259,.505,v.data.small?.68:1.01,v.data.small?[0,4.4,4.25]:[0,5.03,5.99])
        v.render(3.45);return v.el.toDataURL('image/jpeg',.89)
     },data)
     samples.push(jpg)
  }
  await page.goto(url('Examples.html'))
  await page.waitForFunction(()=>document.querySelector('video').readyState>=1)
  assert.equal(await page.evaluate(()=>Math.round(document.querySelector('video').duration)),16)
  await page.locator('#slider').fill('52')
  assert.equal(await page.evaluate(()=>document.getElementById('frame').style.getPropertyValue('--split')),'52%')
  await page.screenshot({path:'Tests/work/comparison.png',fullPage:true})
  for(let i=1;i<10;i++){
     await page.locator('#tabs button').nth(i).click()
     if(i===1){
        await page.waitForFunction(()=>document.querySelector('video').currentTime>.07)
        for(const time of [1,3,6.44,10.14,15]){
           await page.evaluate(t=>new Promise(r=>{const v=document.querySelector('video');v.pause();v.onseeked=r;v.currentTime=t}),time)
           await page.locator('video').screenshot({path:'Tests/work/motion-'+time+'.png'})
        }
     }else await page.evaluate(()=>document.querySelector('#still').decode())
  }
  await page.locator('header a.main').click()
  await page.waitForFunction(()=>window.ready)
  assert.equal(await page.locator('#growTools').isVisible(),true)
  const style='div#viewFrame{position:relative;height:510px;overflow:hidden;border-radius:var(--radius,14px);transform:translateZ(0);isolation:isolate}#ui #guide,#ui .corner,#ui #showSave,#ui .mast{display:none}#ui .north{left:10px;right:10px;top:10px;justify-content:space-between}#ui .north .seedBox{order:-1}#ui .tidePair{margin-left:auto}#ui .east{right:10px}#ui .south{bottom:10px}#ui .panel{top:64px;max-height:337px}#ui .modes{padding:4px}#ui .modes button{font-size:12px;min-height:33px;padding:0 9px}#fallback img{display:block;width:100%;border-radius:var(--radius,11px)}#fallback div{display:flex;gap:6px;justify-content:center;margin-top:10px}#fallback button{color:var(--foreground,#134050)}#fallback button.active{color:white}#fallback p{text-align:center;font-size:12px;color:var(--foreground,#305668)}@media(max-width:640px){#ui .north{gap:4px}#ui .modes button{font-size:11px;padding:3px 6px}#ui .tidePair{margin:0}#ui .east{top:50%}#ui .east button{min-height:25px}#ui #editor{top:auto;bottom:64px;height:44%}}'
  const fallback='<div id="fallback" hidden><img id="capture" alt="灯塔湾三维实机"><div><button data-n="0">扩建前</button><button data-n="1">扩建后</button><button data-n="2">小岛开局</button></div><p>当前显示实机截图。用桌面浏览器打开试玩版可自由搭建。</p></div>'
  let html=fs.readFileSync('TideLab.html','utf8')
  html=html.replace('overflow:hidden;height:100%;width:100%;background:#127ca0;','width:100%;').replace('</style>',style+'</style>').replace('<body>','<body><div id="viewFrame">')
  html=html.replace('<script>',()=>'</div>'+fallback+'<script>window.showCaptures=()=>{let images='+JSON.stringify(samples)+';document.getElementById("viewFrame").hidden=true;document.getElementById("fallback").hidden=false;const btns=Array.from(document.querySelectorAll("[data-n]"));btns.forEach((b,i)=>b.onclick=()=>{document.getElementById("capture").src=images[i];btns.forEach(x=>x.classList.toggle("active",b===x))});btns[1].click()};if(document.createElement("canvas").getContext("webgl2")){').replace('</script>','}else showCaptures();setTimeout(()=>{if(!window.ready)showCaptures()},8500);</script>')
  fs.writeFileSync('Tests/work/Inline.html',html)
  await page.setViewportSize({width:728,height:510})
  await page.goto(url('Tests/work/Inline.html'))
  await page.waitForFunction(()=>window.ready===true)
  await page.screenshot({path:'Tests/work/inline-view.png'})
  await page.click('#sample');await page.waitForFunction(()=>document.getElementById('portUndo').disabled===false)
  await page.click('#sample');await page.click('#portUndo')
  await page.click('#compare');assert.equal(await page.locator('#compare').innerText(),'原海水')
  console.log(await page.evaluate(()=>[innerWidth,document.body.scrollHeight,document.body.scrollWidth]))
  await page.evaluate(()=>window.showCaptures());await page.click('[data-n="2"]')
  await page.evaluate(()=>document.getElementById('capture').decode())
  assert.deepEqual(errors,[])
  console.log('OK: comparison, video, 10 views, 3 saves, inline edition, WebGL fallback')
}finally{await browser.close()}
