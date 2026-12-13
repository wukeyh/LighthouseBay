import {launch} from './capture.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
const {page,browser,errors}=await launch(1320,835)
const tests=[]
const pass=name=>{tests.push(name);console.log('✓ '+name)}
const value=expr=>page.evaluate(expr)
const click=s=>page.locator('#'+s).click({timeout:4500})
const screenshot=path=>page.screenshot({path:'Tests/'+path+'.png'})
async function download(name,file){
 const [d]=await Promise.all([page.waitForEvent('download',{timeout:24000}),click(name)])
 await d.saveAs(file);assert.equal(await d.failure(),null);return file
}
try{
 const check=await value(()=>({seed:bayView.data.seed,buildings:bayView.data.houses.length,kit:bayView.kit.size}))
 assert.deepEqual(check,{seed:1864,buildings:7,kit:59})
 pass('offline first paint and 59 Blender meshes')
 let original=await value(()=>bayView.camera.position.toArray())
 await page.mouse.move(810,430);await page.mouse.down();await page.mouse.move(647,429,{steps:7});await page.mouse.up()
 assert.notDeepEqual(original,await value(()=>bayView.camera.position.toArray()))
 await click('home');await click('zoomin');assert((await value(()=>bayView.camera.zoom))>1)
 await click('zoomout');pass('orbit and zoom')
 await click('route');assert(await value(()=>bayView.ribbon.visible));await click('route')
 await click('solver');await click('advance')
 assert.equal(await value(()=>bayView.solverStep),1)
 await page.locator('#seek').fill('13');await screenshot('solver')
 await click('play');await page.waitForFunction(()=>bayView.solverStep>=14);await click('play')
 await value(()=>renderStep(1))
 assert(await value(()=>bayView.solverFrame.every((m,i)=>m===(1<<bayView.data.tiles[i]))))
 pass('route, real solver event scrub and replay')
 await click('build');await page.waitForFunction(()=>bayView.fraction>.017);await click('play')
 await page.locator('#seek').fill('626')
 assert((await value(()=>bayView.fraction))===.626);await click('scene')
 assert((await value(()=>bayView.fraction))===1)
 pass('assembly timeline, pause, resume to finished scene')
 await click('edit');await click('otherLot');await screenshot('editor')
 assert(await value(()=>!!bayView.lot))
 await page.locator('[data-home="Cottage"]').click()
 assert.equal(await value(()=>bayView.data.houses.length),8)
 await page.locator('[data-home="Casa"]').click()
 assert.equal(await value(()=>bayView.data.houses.at(-1).name),'Casa')
 await click('undo');assert.equal(await value(()=>bayView.data.houses.at(-1).name),'Cottage')
 pass('place, remodel and undo a 2×2 building')
 let spot=await value(()=>{
   let v=bayView
   for(let c of v.data.cells){
      if(!c.ground||c.fixed||c.beach||c.walk||c.decor)continue
      let [x,y]=v.cellPoint(c,.18)
      if(x>340&&y>150&&y<630&&v.pick(x,y)===c.i)return {x,y,i:c.i}
   }
 })
 assert.ok(spot)
 await page.mouse.click(spot.x,spot.y)
 assert.equal(await value(()=>bayView.selected),spot.i)
 let name=await value(()=>bayView.data.cells[bayView.selected].tile===4?3:4)
 await page.locator('[data-paint="'+name+'"]').click()
 assert.equal(await value(()=>bayView.data.cells[bayView.selected].tile),name)
 await click('pin');assert(await value(()=>bayView.locked.has(bayView.selected)))
 await click('reroll');assert.equal(await value(()=>bayView.data.cells[bayView.selected].tile),name)
 pass('ray selection, paint, pin and local recollapse')
 await click('scene')
 const before=await value(()=>saveData())
 await click('showSave');await download('json','Tests/work/Edited.json')
 let saved=JSON.parse(fs.readFileSync('Tests/work/Edited.json','utf-8'))
 assert.deepEqual(saved,before)
 await click('shuffle');assert.notEqual(await value(()=>bayView.data.seed),1864)
 await click('scene');await click('showSave')
 await page.locator('#file').setInputFiles('Tests/work/Edited.json')
 await page.waitForFunction(()=>bayView.data.houses.length===8 && bayView.data.seed===1864,null,{timeout:6000})
 assert.deepEqual(await value(()=>saveData()),before)
 pass('saved JSON round-trip after changing seed')
 await page.locator('#seed').fill('1864');await page.locator('#seed').press('Enter')
 await click('scene');await click('showSave')
 await download('png','Tests/work/Harbour.png')
 assert.equal(fs.readFileSync('Tests/work/Harbour.png').readUInt32BE(0),0x89504e47)
 for(let isSmall of [false,true]){
    if(isSmall){
      await page.keyboard.press('Escape');await click('showSettings');await click('slope');await click('apply');await click('scene')
      await page.locator('#seed').fill('1865');await page.locator('#seed').press('Enter')
      await click('scene');await click('showSave')
    }
    const name=isSmall?'Hillside':'Harbour',file='Models/'+name+'.glb'
    await download('glb',file)
    const glb=fs.readFileSync(file)
    assert.equal(glb.toString('ascii',0,4),'glTF');assert.equal(glb.readUInt32LE(8),glb.length)
    let doc=JSON.parse(glb.toString('utf8',20,20+glb.readUInt32LE(12)))
    assert(doc.nodes.some(x=>x.name.startsWith('Lighthouse_')))
    assert(doc.nodes.length>100);pass(name+' GLB valid ('+doc.nodes.length+' nodes)')
 }
 await page.keyboard.press('Escape');await click('showSettings');await click('full');await page.locator('#density').fill('9')
 await page.locator('#size').fill('91');await page.locator('#green').fill('165')
 await click('apply');await click('scene')
 assert.equal(await value(()=>bayView.data.houses.length),9)
 await click('light');assert.equal(await value(()=>bayView.light),1)
 await click('light');assert.equal(await value(()=>bayView.light),2)
 await click('light');await click('showSettings');await page.locator('#gray').check()
 assert(await value(()=>bayView.gray));await page.locator('#gray').uncheck()
 pass('size, density, vegetation, three lighting conditions, greybox')
 await page.keyboard.press('Escape')
 for(let f of fs.readdirSync('Examples').filter(f=>f.endsWith('.json'))){
    let data=JSON.parse(fs.readFileSync('Examples/'+f));await page.evaluate(data=>loadData(data),data)
    assert.deepEqual(await value(()=>saveData().tiles),data.tiles)
 }
 pass('five packaged example saves')
 await page.setViewportSize({width:390,height:812});await page.waitForFunction(()=>bayView.w===390)
 await screenshot('mobile')
 await click('edit');await click('otherLot');await screenshot('mobile-editor')
 const box=await page.locator('#editor').boundingBox()
 assert(box.x>=0&&box.x+box.width<=391)
 await click('scene');pass('mobile layout fits 390px')
 let perf=await value(async()=>{
   const ms=[]
   let start=performance.now()
   for(let i=0;i<65;i++){
      const now=await new Promise(requestAnimationFrame);if(i>=10)ms.push(now-start);start=now
   }
   ms.sort((a,b)=>a-b)
   return {width:bayView.w,height:bayView.h,medianMS:ms[27],p95MS:ms[52],calls:bayView.renderer.info.render.calls}
 })
 console.log(perf)
 assert.equal(errors.length,0)
 fs.writeFileSync('Tests/browser-results.json',JSON.stringify({tests,performance:perf,errors},null,2))
}finally{await browser.close()}
