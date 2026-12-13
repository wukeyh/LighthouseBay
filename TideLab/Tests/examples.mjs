import fs from 'node:fs'
import {launch} from './capture.mjs'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import ffmpeg from '@ffmpeg-installer/ffmpeg'
const film=process.argv.includes('--film')
const {page,browser,errors}=await launch(film?1280:1440,film?800:900)
const plans=[{kind:'home',x:-5,z:5},{kind:'garden',x:-7,z:4},{kind:'market',x:4,z:4},{kind:'pier',x:6,z:6}]
try{
 await page.evaluate(plans=>{
   window.freezeView=true
   const v=bayView
   v.clean=true;document.getElementById('ui').hidden=true
   window.addPlot=i=>playLab.apply(plans[i])
   const out=document.createElement('canvas');out.width=1280;out.height=800
   const ctx=out.getContext('2d')
   let stage=0
   window.frameAt=t=>{
      const smooth=(a,b)=>{let f=Math.min(1,Math.max(0,(t-a)/(b-a)));return f*f*(3-2*f)}
      const seaTime=3.3+t
      const rub=t<2.2?false:true
      if(v.tide.enabled!==rub)v.tide.switch(rub)
      const far=smooth(3.72,5.67),swing=smooth(11.3,15.76),dusk=smooth(12.7,15.44)
      v.orbit(-.392+.571*far-.552*swing,.367+.145*far-.068*swing,2.42-1.447*far+.012*swing,[4.92*(1-far),2.5+2.64*far+.28*swing,18.7-13.01*far+.63*swing])
      const times=[6,7.7,9.4,11.1]
      v.elapsed=seaTime
      while(stage<4&&t>=times[stage]){addPlot(stage);stage++}
      if(dusk>0){
         v.u.sunset.value=dusk;v.u.sunVec.value.set(-.54-.37*dusk,.864-.434*dusk,.403-.183*dusk).normalize()
         v.sun.position.copy(v.u.sunVec.value).multiplyScalar(116);v.renderer.shadowMap.needsUpdate=true
      }
      v.render(seaTime,1/30)
      ctx.drawImage(v.el,0,0,1280,800)
      const index=Math.max(0,times.filter(s=>s<t+.58).length-1)
      if(t>5.39&&t<11.8){
         let pl=plans[index],f=pl.kind==='pier'?.5:1
         const loc=v.point(4*(pl.x+f),.28,4*(pl.z+f)),dif=t-times[index]
         if(dif>-.58&&dif<.44){
           ctx.save()
           ctx.globalAlpha=Math.max(0,Math.min(1,(dif+.58)*5,(.44-dif)*3))
           ctx.strokeStyle='#fffce6';ctx.lineWidth=3;ctx.shadowColor='#074a55';ctx.shadowBlur=7
           ctx.beginPath();ctx.arc(loc[0],loc[1],dif<0?14-dif*7:14+dif*94,0,Math.PI*2);ctx.stroke()
           if(dif<0){ctx.fillStyle='#ffffff';ctx.beginPath();ctx.arc(loc[0],loc[1],5,0,Math.PI*2);ctx.fill()}
           ctx.restore()
         }
      }
      const label=t<2.2?'原海水':t<5.39?'新海水  ·  岸浪与倒影':t<12.19?['01   点海面，接出街屋','02   沿街种一座花园','03   对岸加一间集市','04   继续铺设栈桥'][index]:'黄昏  ·  扩建后的港湾'
      ctx.font='600 20px "Microsoft YaHei UI", sans-serif';ctx.textBaseline='middle';ctx.textAlign='left'
      ctx.fillStyle='rgba(9,47,61,.85)';ctx.beginPath();ctx.roundRect(31,29,ctx.measureText(label).width+38,46,23);ctx.fill()
      ctx.fillStyle='#fffdf2';ctx.fillText(label,50,52)
      return out.toDataURL('image/jpeg',.95).split(',')[1]
   }
 },plans)
 if(film){
   const child=spawn(ffmpeg.path,['-loglevel','error','-y','-f','image2pipe','-framerate','30','-c:v','mjpeg','-i','pipe:0','-an','-c:v','libx264','-crf','19','-preset','fast','-pix_fmt','yuv420p','-movflags','+faststart','Gallery/TideLab.mp4'],{windowsHide:true,stdio:['pipe','ignore','inherit']})
   const result=once(child,'exit')
   try{for(let i=0;i<480;i++){
      const jpg=await page.evaluate(t=>frameAt(t),i/30)
      if(!child.stdin.write(Buffer.from(jpg,'base64')))await once(child.stdin,'drain')
      if(i%100===0)console.log('frame',i)
   }}finally{child.stdin.end()}
   if((await result)[0]!==0)throw Error('Could not encode')
 }else{
   const capture=async(name,cam,light,time=3.41,old=false)=>{
      const png=await page.evaluate(({cam,light,time,old})=>{
         const v=bayView;v.tide.switch(!old);v.orbit(...cam);v.setLight(light);v.render(time)
         return v.el.toDataURL('image/png').split(',')[1]
      },{cam,light,time,old})
      fs.writeFileSync('Gallery/'+name+'.png',Buffer.from(png,'base64'))
   }
   const front=[.216,.54,1.032,[0,4.81,5.7]],harbor=[-.37,.38,2.3,[5.4,1.97,19.24]]
   await capture('01-Original',harbor,0,3.41,true)
   await capture('02-Reflections',harbor,0)
   await capture('03-Island',front,0)
   for(let j=0;j<4;j++){
       await page.evaluate(j=>addPlot(j),j)
       await capture(['04-House','05-Garden','06-Market','07-Pier'][j],front,0,4.55+j*1.52)
   }
   fs.writeFileSync('Examples/Seafront.json',JSON.stringify(await page.evaluate(()=>saveData()),null,2))
   await capture('08-Evening',[-.3,.46,1.105,[0,4.83,7.5]],1,14.26)
   await capture('09-Night',[.265,.497,1.03,[0,5.53,4.26]],2,15.63)
   await page.evaluate(()=>{loadData({...saveData(),bay:[],vertical:{lots:{},links:[]},options:{...saveData().options,small:true,seed:1865},tiles:Array.from(generate({small:true,seed:1865}).tiles)});const v=bayView;v.clean=true;document.getElementById('ui').hidden=true;v.elapsed=12})
   for(let a of [{kind:'home',x:-4,z:2},{kind:'garden',x:-6,z:-1},{kind:'market',x:2,z:3},{kind:'pier',x:3,z:5}])await page.evaluate(a=>{playLab.apply(a);bayView.render(bayView.elapsed+1.4)},a)
   await capture('10-Cove',[-.349,.55,.726,[-.1,4.7,5.73]],0,22.7)
   fs.writeFileSync('Examples/LittlePort.json',JSON.stringify(await page.evaluate(()=>saveData()),null,2))
 }
 if(errors.length)throw Error(errors.join('\n'))
}finally{await browser.close()}
