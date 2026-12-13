import {launch} from './capture.mjs'
import fs from 'node:fs'
const {browser,page,errors}=await launch(1160,748)
try{
 const take=async(name)=>{await page.screenshot({path:'Tests/work/'+name+'.png'})}
 await take('main')
 await page.click('#sample')
 await page.waitForTimeout(4950)
 console.log(await page.evaluate(()=>[bayView.moves,playLab.back.length,bayView.port.sites.map(b=>[b.variant,b.dir,b.flora]),bayView.port.docks.size]))
 await take('sample')
 await page.evaluate(()=>{bayView.orbit(-.412,.44,1.37,[0,2.26,17.24]);bayView.clean=true;document.getElementById('ui').hidden=true})
 await page.waitForTimeout(300);await take('zoom')
 await page.evaluate(()=>{bayView.orbit(.447,.54,.89,[0,4,4.3]);bayView.setLight(1)})
 await page.waitForTimeout(320);await take('dusk')
 await page.evaluate(()=>{bayView.setLight(0);bayView.clean=false;document.getElementById('ui').hidden=false;bayView.home()})
 for(const [width,height] of [[728,510],[390,812],[340,675]]){
   await page.setViewportSize({width,height});await page.waitForTimeout(210);await take('s'+width)
 }
 console.log(errors)
}finally{await browser.close()}
