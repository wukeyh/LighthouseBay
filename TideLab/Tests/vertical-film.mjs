// Offline capture of the live geometry, animated by the normal builder actions.
import {launch} from './capture.mjs'
import fs from 'node:fs'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import ffmpeg from '@ffmpeg-installer/ffmpeg'
const {page,browser,errors}=await launch(1280,800)
try{
 const preset=JSON.parse(fs.readFileSync('Examples/CliffWalk.json','utf8'))
 await page.evaluate(data=>{
   const right='bay:-5,5',middle='bay:-7,5',left='bay:-9,5'
   const target=JSON.stringify(data.vertical)
   data.vertical.lots[right]={floors:1,terrace:0,raised:false}
   data.vertical.lots[middle].floors=1
   data.vertical.lots[left].raised=false
   data.vertical.links=[]
   window.freezeView=true;loadData(data)
   const v=bayView
   v.clean=true;document.querySelector('#ui').hidden=true
   const card=document.createElement('canvas');card.width=1280;card.height=800
   const ctx=card.getContext('2d')
   const changes=[[1,right,'up'],[2.25,right,'up'],[3.65,right,'terrace'],[5,middle,'up'],
                  [6.28,middle,'link'],[7.12,right,'link'],[8.51,left,'raise']]
   let next=0,pulse
   const smooth=(a,b,x)=>{let k=Math.min(1,Math.max(0,(x-a)/(b-a)));return k*k*(3-2*k)}
   function focus(id){
      const b=v.plan.buildings.get(id),cap=b.parts.find(a=>a.part==='roof')
      return [cap.x,b.eave+(b.peak-b.eave)*.59,cap.z]
   }
   window.makeFrame=t=>{
      const progress=smooth(.2,11.75,t),dusk=smooth(9.7,11.7,t),move=smooth(3.66,9.35,t)
      v.orbit(.232+.454*progress,.423-.062*move,2.66-.57*move,[-19.54-4.78*move,4.73+.28*move,24])
      v.camera.updateMatrixWorld()
      v.elapsed=3.2+t
      while(next<changes.length&&t>=changes[next][0]){
         const [time,id,op]=changes[next++],at=focus(id)
         if(playLab.tool()!==op)playLab.select(op)
         const a=playLab.action(...v.point(...at))
         if(a?.b?.id!==id||!playLab.apply(a))throw Error('Action failed at '+time+' s')
         pulse={time,at}
      }
      v.u.sunset.value=dusk
      v.u.sunVec.value.set(-.54-.37*dusk,.864-.434*dusk,.403-.183*dusk).normalize()
      v.sun.position.copy(v.u.sunVec.value).multiplyScalar(116)
      if(dusk>0)v.renderer.shadowMap.needsUpdate=true
      v.render(3.2+t,1/30)
      ctx.drawImage(v.el,0,0)
      let mark=pulse
      if(next<changes.length&&changes[next][0]-t<.44)mark={time:changes[next][0],at:focus(changes[next][1])}
      if(mark&&t-mark.time<.35){
         const dt=t-mark.time,[x,y]=v.point(...mark.at)
         ctx.save();ctx.strokeStyle='#fffce9';ctx.fillStyle='#fffaf0'
         ctx.shadowColor='#042d47';ctx.shadowBlur=6;ctx.globalAlpha=dt>0?1-dt/.35:smooth(-.44,-.24,dt)
         ctx.lineWidth=2.8;ctx.beginPath();ctx.arc(x,y,dt<0?13:13+67*dt,0,2*Math.PI);ctx.stroke()
         if(dt<0){ctx.beginPath();ctx.arc(x,y,4,0,2*Math.PI);ctx.fill()}
         ctx.restore()
      }
      const label=t<3.21?'点屋顶，逐层加盖':t<4.53?'让出顶层空间，布置露台':t<5.85?'给隔壁街屋加一层':t<8.05?'连起两栋街屋的二楼':t<9.82?'抬高地基，接上石阶':'灯塔湾  ·  海上街区'
      ctx.font='600 21px "Microsoft YaHei UI",sans-serif';ctx.textBaseline='middle'
      ctx.fillStyle='#0e374bdc';ctx.beginPath();ctx.roundRect(34,32,ctx.measureText(label).width+44,49,23);ctx.fill()
      ctx.fillStyle='#fffbea';ctx.fillText(label,56,56)
      if(t>10&&JSON.stringify(v.vertical)!==target)throw Error('Final layout differs from playable street')
      return card.toDataURL('image/jpeg',.956).split(',')[1]
   }
 },preset)
 const ff=spawn(ffmpeg.path,['-loglevel','error','-y','-f','image2pipe','-framerate','30','-c:v','mjpeg','-i','pipe:0','-an','-c:v','libx264','-crf','18','-preset','fast','-pix_fmt','yuv420p','-movflags','+faststart','Gallery/Vertical.mp4'],{stdio:['pipe','ignore','inherit'],windowsHide:true})
 const result=once(ff,'exit')
 try{
    for(let i=0;i<360;i++){
       const raw=await page.evaluate(t=>makeFrame(t),i/30)
       const bytes=Buffer.from(raw,'base64')
       if(!ff.stdin.write(bytes))await once(ff.stdin,'drain')
       if([0,35,116,215,268,355].includes(i))fs.writeFileSync('Tests/work/vertical-frame-'+i+'.jpg',bytes)
    }
 }finally{ff.stdin.end();if((await result)[0]!==0)throw Error('Encoding failed')}
 const png=await page.evaluate(()=>{
    const v=bayView;v.orbit(.531,.397,2.36,[-23.26,4.76,24.15]);v.setLight(0);v.render(14.26)
    return v.el.toDataURL('image/png').split(',')[1]
 })
 fs.writeFileSync('Gallery/Vertical.png',Buffer.from(png,'base64'))
 if(errors.length)throw Error(errors.join('\n'))
 console.log('Captured 360 frames and the final playable layout.')
}finally{await browser.close()}
