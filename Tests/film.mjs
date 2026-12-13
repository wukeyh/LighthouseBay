import {launch} from './capture.mjs'
import fs from 'node:fs'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import ffmpeg from '@ffmpeg-installer/ffmpeg'
const sample=process.argv.includes('--samples')
const width=sample?800:1600,height=sample?480:960,fps=30,length=25,frames=fps*length
const {browser,page,errors}=await launch(width,height)
try{
 await page.evaluate(()=>{
   window.freezeView=true
   const v=window.bayView
   v.clean=true;document.getElementById('ui').hidden=true
   window.filmFrame=(t)=>{
      const ease=(a,b)=>{let w=Math.min(1,Math.max(0,(t-a)/(b-a)));return w*w*(3-2*w)}
      // The same solved geometry is used throughout. An establishing view, a
      // construction pass, a complete orbit and a gentle change of sunlight.
      let angle=.285,alt=.502,zoom=1.013,target=[-.25,7.02,.9],reveal=1
      if(t<3){
         angle=-.278+.343*ease(-.65,3.4)
         alt=.487+.057*ease(-.2,3.5)
         zoom=.949+.097*ease(-.51,3.5)
      }else{
         const orbit=ease(3.3,22.92)
         angle=-.55+orbit*6.97
         alt=.58+.307*ease(4.74,11.5)-.395*ease(12.7,19.7)
         zoom=1.037-.115*ease(4,10.4)+.119*ease(13.67,21.6)
         target=[0,7.33-3.92*ease(6.2,10.64)+3.71*ease(13.3,19.72),.9]
         reveal=Math.min(1,.022+(t-3)/5.914)
      }
      const evening=ease(14.05,17.75)-ease(18.5,21.81),night=ease(18.48,21.92)
      v.u.sunset.value=evening;v.u.night.value=night
      if(t>=14&&t<22.1){
        v.u.sunVec.value.set(-.54-.37*evening+.22*night,.864-.434*evening-.024*night,.403-.183*evening-.821*night).normalize()
        v.sun.position.copy(v.u.sunVec.value).multiplyScalar(116)
        v.renderer.shadowMap.needsUpdate=true
      }
      v.orbit(angle,alt,zoom,target)
      if(reveal<1||v.fraction!==1)v.applyReveal(reveal)
      v.render(t+1.183,1/30)
      return v.el.toDataURL('image/jpeg',.973).split(',')[1]
   }
 })
 if(sample){
    for(let t of [0,3.85,5.52,7.03,8.717,11.6,14.7,17.6,19,22.6,24]){
       const data=await page.evaluate(t=>filmFrame(t),t)
       fs.writeFileSync('Tests/work/story-'+t+'.jpg',Buffer.from(data,'base64'))
    }
 }else{
   const child=spawn(ffmpeg.path,['-hide_banner','-loglevel','error','-y','-f','image2pipe','-framerate',String(fps),'-c:v','mjpeg','-i','pipe:0','-an','-c:v','libx264','-preset','fast','-crf','16','-pix_fmt','yuv420p','-movflags','+faststart','-metadata','title=Lighthouse Bay | Built from 3D modules','Gallery/LighthouseBay.mp4'],{windowsHide:true,stdio:['pipe','ignore','inherit']})
   const done=once(child,'exit')
   for(let i=0;i<frames;i++){
      const data=await page.evaluate(t=>filmFrame(t),i/fps)
      if(!child.stdin.write(Buffer.from(data,'base64')))await once(child.stdin,'drain')
      if(i%120===0)console.log('Frame',i,'of',frames)
   }
   child.stdin.end()
   const [code]=await done;if(code!==0)throw Error('Encoder status '+code)
 }
 if(errors.length)throw Error('Browser warnings '+errors.join(' / '))
}finally{await browser.close()}
