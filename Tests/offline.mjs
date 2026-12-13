import {chromium} from 'playwright-core'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'

const root=resolve(process.argv[2]||'.')
const local=name=>pathToFileURL(resolve(root,name)).href
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe',
 args:['--enable-webgl','--ignore-gpu-blocklist','--disable-background-networking','--enable-precise-memory-info']})
try{
 const page=await browser.newPage({offline:true,viewport:{width:1600,height:1000}})
 const errors=[],network=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('request',r=>{if(/^https?:/.test(r.url()))network.push(r.url())})
 await page.goto(local('LighthouseBay.html'))
 await page.waitForFunction(()=>window.ready===true)
 const report=await page.evaluate(async()=>{
    const t=performance.now(),canvas=document.querySelector('#bay'),gl=canvas.getContext('webgl2')
    const debug=gl.getExtension('WEBGL_debug_renderer_info')
    const device=debug?gl.getParameter(debug.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)
    const samples=[]
    let prev=t
    for(let i=0;i<140;i++){
       const time=await new Promise(requestAnimationFrame)
       if(i>=20)samples.push(time-prev)
       prev=time
    }
    samples.sort((a,b)=>a-b)
    const memory=performance.memory?.usedJSHeapSize
    return {device,viewport:[innerWidth,innerHeight],pixelRatio:devicePixelRatio,
       offlineReadyObservedMs:Math.round(t),sampledFrames:samples.length,medianMs:+samples[60].toFixed(2),
       p95Ms:+samples[113].toFixed(2),usedJSHeapMiB:memory?+(memory/1048576).toFixed(1):null,
       scene:document.getElementById('basic').textContent}
 })
 assert.match(report.scene,/7 座建筑/)
 await page.click('#route')
 assert.equal(await page.getAttribute('#route','aria-pressed'),'true')
 await page.click('#solver')
 await page.click('#advance')
 assert.match(await page.textContent('#clock'),/^1 \/ \d+/)
 await page.click('#scene')
 await page.fill('#seed','7387')
 await page.press('#seed','Enter')
 await page.click('#scene')
 assert.equal(await page.inputValue('#seed'),'7387')
 await page.goto(local('Artbook.html'))
 await page.waitForFunction(()=>document.querySelector('#film').readyState>=1)
 const gallery=await page.evaluate(async()=>{
   let pictures=0,shots=0,files=new Set()
   for(const [sel,id] of [['[data-i]','painting'],['[data-f]','capture']]){
      for(const b of document.querySelectorAll(sel)){
         b.click()
         const img=document.getElementById(id)
         await img.decode()
         if(img.naturalWidth<960||img.naturalHeight<600)throw Error('Bad image '+img.src)
         files.add(img.src)
         if(id==='painting')pictures++
         else shots++
      }
   }
   const film=document.getElementById('film')
   return {pictures,shots,unique:files.size,video:[film.videoWidth,film.videoHeight,Math.round(film.duration)]}
 })
 assert.deepEqual(gallery,{pictures:6,shots:14,unique:20,video:[1600,960,25]})
 assert.deepEqual(errors,[]);assert.deepEqual(network,[])
 const output={browser:browser.version(),...report,gallery,network,errors}
 if(!process.argv[2])writeFileSync('Tests/offline-results.json',JSON.stringify(output,null,2))
 console.log(output)
}finally{await browser.close()}
