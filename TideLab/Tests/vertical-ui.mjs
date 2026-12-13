import {launch} from './capture.mjs'
import {copyFileSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const {page,browser,errors}=await launch(1280,820)
const tests=[]
const pass=title=>{console.log('PASS',title);tests.push(title)}
const state=()=>page.evaluate(()=>saveData())
const press=k=>page.locator('#'+k).click({timeout:4500})
const wait=()=>page.waitForFunction(()=>!bayView.motion&&!bayView.lift,null,{timeout:3600})
const floors=id=>page.evaluate(id=>bayView.plan.buildings.get(id)?.floors,id)
const file=name=>JSON.parse(readFileSync('Examples/'+name+'.json','utf8'))
// Pick a real, visible triangle for a target, including at touch resolutions.
async function locate(id,part='roof',p=page){
 const result=await p.evaluate(({id,part})=>{
    const v=bayView,b=v.plan.buildings.get(id)
    const item=b.parts.find(a=>a.part===part)
    const high=part==='roof'?b.eave+(b.peak-b.eave)*.58:b.y+1.1
    for(const dy of [0,-.4,.45,-.9,.9,1.4])for(const dx of [0,.7,-.7,1.15,-1.15,1.58,-1.58]){
       const xy=v.point(item.x+dx,high+dy,item.z+(part==='base'?1.95:0)).map(Math.round)
       const h=v.growHit(...xy)
       if(h?.buildingKey===id&&h.part===part&&document.elementFromPoint(...xy)?.id==='bay')return xy
    }
 },{id,part})
 assert(result,'Cannot pick '+part+' on '+id)
 return result
}
const snap=tag=>page.screenshot({path:'Tests/work/vert-'+tag+'.png'})
const first='bay:-5,5',second='bay:-7,5',core='core:7,9'
try{
 await page.context().setOffline(true)
 await page.reload();await page.waitForFunction(()=>window.ready)
 const initial=await state(),xy=await locate(core)
 await page.evaluate(()=>{window.cached=[bayView.land,bayView.u.occlusionMap.value,bayView.plan.buildings.get('core:9,3').parts]})
 await page.mouse.move(...xy);await page.waitForTimeout(150)
 await snap('preview')
 await page.mouse.click(...xy,{clickCount:3,delay:37});await wait()
 assert.equal(await floors(core),4)
 assert(await page.evaluate(()=>cached[0]===bayView.land&&cached[1]===bayView.u.occlusionMap.value&&cached[2]===bayView.plan.buildings.get('core:9,3').parts))
 assert.equal(await page.evaluate(()=>playLab.back.length),2)
 assert.deepEqual((await state()).tiles,initial.tiles)
 assert.deepEqual((await state()).edits,initial.edits)
 assert.equal(await page.evaluate(()=>bayView.plan.buildings.get('core:7,9').parts.filter(a=>a.part==='roof').length),1)
 pass('Three rapid roof taps stop at four floors, reuse terrain and leave other houses intact')
 await page.keyboard.press('z');assert.equal(await floors(core),3)
 await page.keyboard.press('y');assert.equal(await floors(core),4)
 await page.mouse.click(...await locate(core,'base'));await wait()
 assert.equal(await floors(core),4);assert.equal((await state()).edits.length,1)
 await press('stackTool');await press('terraceTool');await page.mouse.click(...await locate(core))
 assert.equal((await state()).vertical.lots[core].terrace,4)
 await press('downTool')
 for(let i=0;i<4;i++){await page.mouse.click(...await locate(core));await wait()}
 assert.equal(await floors(core),1);assert.equal((await state()).vertical.lots[core].terrace,0)
 await press('portUndo');assert.equal(await floors(core),2)
 await press('portRedo');assert.equal(await floors(core),1)
 pass('Remodel preserves height, terrace is removed with its floor, minimum floor and history work')
 await page.evaluate(data=>loadData(data),file('Seafront'))
 assert.equal(await floors(first),2)
 await page.evaluate(data=>loadData(data),initial)
 await page.mouse.click(...await page.evaluate(()=>{const a=playLab.points()[0];return bayView.point(a.mouth[0],.24,a.mouth[1])}));await wait()
 assert.equal(await floors(first),1)
 await page.mouse.click(...await locate(first));await wait()
 assert.equal(await floors(first),2)
 await page.keyboard.press('5')
 await page.mouse.click(...await locate(first,'base'));await wait()
 assert.equal(await floors(first),3)
 await page.keyboard.press('7');await page.mouse.click(...await locate(first))
 assert.equal((await state()).vertical.lots[first].terrace,3)
 await page.keyboard.press('8');await page.mouse.click(...await locate(first));await wait()
 assert((await state()).vertical.lots[first].raised)
 await page.mouse.click(...await locate(first));await wait()
 assert.equal((await state()).vertical.lots[first].raised,false)
 pass('Legacy bay height, a fresh one-floor house, explicit tools and raised stairs')
 await page.evaluate(data=>{loadData(data);bayView.orbit(.48,.38,2.2,[-22,4.6,24]);bayView.render(bayView.elapsed)},file('CliffWalk'))
 const original=await state()
 await page.keyboard.press('9')
 await page.mouse.click(...await locate(first))
 await page.mouse.click(...await locate(second))
 assert.equal((await state()).vertical.links.length,0)
 await page.mouse.click(...await locate(first))
 await snap('link')
 await page.mouse.click(...await page.evaluate(()=>{const b=bayView.plan.buildings.get('bay:-7,5');return bayView.point(b.x,b.peak+.55,b.z)}))
 assert.deepEqual((await state()).vertical,original.vertical)
 await page.keyboard.press('6')
 for(let i=1;i<original.vertical.lots[second].floors;i++){await page.mouse.click(...await locate(second));await wait()}
 assert.equal((await state()).vertical.links.length,0)
 for(let i=1;i<original.vertical.lots[second].floors;i++)await press('portUndo')
 assert.deepEqual(await state(),original)
 pass('Link and unlink real second floors, restore connections on undo')
 const bad=structuredClone(original);bad.vertical.lots[first].floors=22
 assert(await page.evaluate(data=>{try{loadData(data);return false}catch{return true}},bad))
 assert.deepEqual(await state(),original)
 await page.evaluate(data=>loadData(data),original)
 assert.deepEqual(await state(),original)
 await page.evaluate(()=>{viewMode('build');renderStep(.58);renderStep(1);viewMode('solver');renderStep(.67);viewMode('grow')})
 assert.deepEqual(await state(),original)
 const exported=await page.evaluate(async()=>{
    const bytes=await bayView.exportGLB(),v=new DataView(bytes)
    const doc=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,20,v.getUint32(12,true))))
    return doc.nodes.filter(n=>n.extras?.building).map(n=>n.extras)
 })
 assert.equal(exported.filter(n=>n.part==='roof'&&n.building===first).length,1)
 assert.equal(exported.filter(n=>n.part==='storey'&&n.building===first).length,2)
 assert(exported.some(n=>n.part==='bridge'))
 assert(exported.some(n=>n.part==='garden'))
 assert(exported.some(n=>n.part==='foundation'))
 pass('Invalid saves leave the scene intact, replay and JSON/GLB retain all stacked parts')
 // A detached and renamed entry cannot depend on the original directory.
 const detached=resolve('Tests/work/standalone/单独打开 立体街区.html')
 mkdirSync(resolve('Tests/work/standalone'),{recursive:true})
 copyFileSync('Examples/CliffWalk.html',detached)
 const direct=pathToFileURL(detached).href
 await page.goto(direct)
 await page.waitForFunction(()=>window.ready)
 assert.equal(page.url(),direct,'Standalone HTML must not redirect')
 assert(await page.locator('#stackBar').isVisible())
 await page.screenshot({path:'Tests/work/vert-direct.png'})
 // Normal play hides the test hooks, so verify by saving the edited preset.
 await page.mouse.click(615,337)
 await press('showSave')
 const [download]=await Promise.all([page.waitForEvent('download'),press('json')])
 const restored=JSON.parse(readFileSync(await download.path(),'utf8'))
 assert.equal(restored.vertical.links.length,1)
 assert(Object.entries(restored.vertical.lots).some(([key,b])=>b.floors!==original.vertical.lots[key].floors))
 pass('A detached and renamed offline example opens without redirection and exports edits')
 const context=await browser.newContext({viewport:{width:390,height:812},isMobile:true,hasTouch:true,offline:true})
 const mobile=await context.newPage()
 mobile.on('pageerror',e=>errors.push(e.message))
 await mobile.goto(pathToFileURL(resolve('TideLab.html')).href+'?test=1')
 await mobile.waitForFunction(()=>window.ready)
 await mobile.locator('#stackTool').tap()
 await mobile.touchscreen.tap(...await locate(core,'roof',mobile))
 await mobile.waitForFunction(()=>!bayView.lift)
 assert.equal(await mobile.evaluate(()=>bayView.plan.buildings.get('core:7,9').floors),3)
 await mobile.locator('#downTool').tap()
 await mobile.touchscreen.tap(...await locate(core,'roof',mobile))
 await mobile.waitForFunction(()=>!bayView.lift)
 assert.equal(await mobile.evaluate(()=>bayView.plan.buildings.get('core:7,9').floors),2)
 await mobile.screenshot({path:'Tests/work/vert-phone.png'})
 for(const [width,height] of [[320,696],[360,800],[390,812],[640,360],[720,405],[768,1024]]){
   await mobile.setViewportSize({width,height})
   for(const k of ['#stackBar','.portbar']){
      const box=await mobile.locator(k).boundingBox()
      assert(box.x>=0&&box.x+box.width<=width+1&&box.y>=0&&box.y+box.height<=height,k+' at '+width+'px '+JSON.stringify(box))
   }
 }
 await context.close()
 pass('Touchscreen add/remove and visible controls in six portrait and landscape sizes')
 assert.deepEqual(errors,[])
 writeFileSync('Tests/vertical-ui-results.json',JSON.stringify({tests,errors},null,2)+'\n')
}finally{await browser.close()}
