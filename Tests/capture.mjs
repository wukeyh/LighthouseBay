import {chromium} from 'playwright-core'
import path from 'node:path'
import {mkdirSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
const flags=['--enable-webgl','--ignore-gpu-blocklist','--disable-background-timer-throttling','--disable-extensions','--disable-background-networking','--disable-sync','--no-first-run']
if(process.env.CPU)flags.push('--use-angle=swiftshader','--enable-unsafe-swiftshader')
export async function launch(width=1440,height=920,scale=1){
 mkdirSync('Tests/work',{recursive:true})
 const browser=await chromium.launch({executablePath:process.env.CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:flags})
 const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:scale})
 const errors=[]
 page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error(m.text().slice(0,2200))}else if(m.type()==='warning'&&!m.text().includes('ReadPixels'))console.log(m.text().slice(0,700))})
 page.on('pageerror',e=>{errors.push(e.message);console.log('page error',e.message)})
 try{
 await page.goto(pathToFileURL(path.resolve('LighthouseBay.html')).href+'?test=1',{waitUntil:'load'})
 await page.waitForFunction(()=>window.ready,null,{timeout:24000})
 console.log(await page.evaluate(()=>{let r=bayView.renderer,gl=r.getContext(),db=gl.getExtension('WEBGL_debug_renderer_info');return [db?gl.getParameter(db.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),r.info.render.triangles,r.info.render.calls]}))
 }catch(e){await browser.close();throw e}
 return {browser,page,errors}
}
if(process.argv[1]&&path.resolve(process.argv[1])===path.resolve('Tests/capture.mjs')){
 const opt=JSON.parse(process.env.SHOT_OPTIONS||process.argv[2]||'{}')
 const {browser,page,errors}=await launch(opt.w||1440,opt.h||910,opt.ratio||1)
 try{
 await page.evaluate(opt=>{
   let v=window.bayView
   if(opt.seed!==undefined||opt.small)v.load(generate({seed:opt.seed??1864,small:!!opt.small,density:opt.density??6}))
   if(opt.angle!==undefined)v.orbit(opt.angle,opt.alt??.527,opt.zoom||1,opt.target)
   if(opt.day)v.setLight(opt.day)
   if(opt.clean){v.clean=true;document.getElementById('ui').hidden=true}
   if(opt.gray)v.setGray(true)
   if(opt.route)v.setRoute(true)
   v.render(opt.time??3.8)
 },opt)
 await page.screenshot({path:opt.file||'Tests/current.png'})
 if(errors.length)process.exitCode=1
 }finally {await browser.close()}
}
