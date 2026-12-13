import {launch} from './capture.mjs'
import fs from 'node:fs'
const {browser,page,errors}=await launch(1600,1000)
const cases=[
 ['01-Harbour','Harbour',.28,.513,1.026,0],
 ['02-Hillside','Hillside',.508,.505,1.077,0],
 ['03-North','Harbour',3.45,.516,1.01,0],
 ['04-Dusk','Harbour',-.357,.468,1.107,1],
 ['05-Night','Harbour',.255,.493,1.032,2],
 ['06-Inlet','Inlet',.447,.631,1.037,0],
 ['07-Pines','Pines',-.362,.623,1.025,0],
 ['08-Sunrise','Sunrise',.187,.52,1.015,1],
 ['09-Market','Harbour',-.58,.35,2.31,0,[5.8,4,15.4]],
 ['10-Tower','Harbour',.482,.411,2.229,0,[-13.4,12.7,-12.7]]
]
try{
 await page.evaluate(()=>{window.freezeView=true;document.getElementById('ui').hidden=true})
 for(let [name,ex,az,alt,zoom,light,target] of cases){
    const data=JSON.parse(fs.readFileSync('Examples/'+ex+'.json'))
    const png=await page.evaluate(({data,az,alt,zoom,light,target})=>{
        loadData(data);const v=bayView;v.clean=true;v.orbit(az,alt,zoom,target);v.setLight(light);v.render(light===2?2.4:7.66)
        return v.el.toDataURL('image/png').split(',')[1]
    },{data,az,alt,zoom,light,target})
    fs.writeFileSync('Gallery/'+name+'.png',Buffer.from(png,'base64'))
 }
 await page.evaluate(()=>{
   document.getElementById('ui').hidden=false
   bayView.clean=false;bayView.home();viewMode('scene');bayView.render(3.56)
 })
 await page.screenshot({path:'Gallery/11-Interface.png'})
 await page.evaluate(()=>{viewMode('solver');renderStep(.64)})
 await page.screenshot({path:'Gallery/12-Solver.png'})
 await page.evaluate(()=>{viewMode('scene');document.getElementById('route').click();document.getElementById('notice').hidden=true;bayView.render(3.26)})
 await page.screenshot({path:'Gallery/13-Route.png'})
 await page.evaluate(()=>{viewMode('edit');document.getElementById('otherLot').click();bayView.render(4)})
 await page.screenshot({path:'Gallery/14-Editor.png'})
 if(errors.length)throw Error(errors.join(' | '))
}finally{await browser.close()}
