import {MAX_FLOORS,HEIGHT,changeLevels,crossSection,passage} from './levels.mjs'
import {ico} from './ui.mjs'
export const levelTools=['up','down','terrace','raise','link']
export const levelHints={
 up:'点街屋加一层  ·  最高四层',
 down:'点街屋减一层  ·  保留底层和入口',
 terrace:'点两层以上的街屋，展开或收回露台',
 raise:'点海上街屋或集市，升降两米石台',
 link:'先点一栋两层以上的海上街屋'
}

export function levelAction(v,b,op,other){
 const id=b.id,n=b.floors
 let desc,span
 if(op==='link'&&!other){
    if(!b.bay||n<2||b.terrace===2)return {skip:'请选择二楼没有露台的海上楼房',b}
    return {choose:id,b,desc:'选为连廊起点',op}
 }
 if(op==='link'&&id===other)return {choose:null,b,desc:'取消起点',op}
 try{
    const next=changeLevels(v.world,v.plan,v.vertical,id,op,other)
    if(op==='link'){
       span=passage(v.world,b,v.plan.buildings.get(other))
       desc=next.links.length>v.vertical.links.length?'架设二楼连廊':'拆除二楼连廊'
    }else{
       desc=op==='up'?'加盖  ·  '+n+' → '+(n+1)+' 层':op==='down'?'减层  ·  '+n+' → '+(n-1)+' 层':
          op==='terrace'?b.terrace?'收回露台':'展开 '+n+' 楼露台':b.raised?'放低台地':'抬高台地  ·  2 米'
       if(next.links.length<v.vertical.links.length)desc+='  ·  同时拆除连廊'
    }
    return {b,op,desc,span,next,id}
 }catch(e){return {b,op,skip:e.message}}
}

// HUD geometry is projected from the actual local model dimensions. Keeping
// the ghost out of the scene avoids false ray hits, reflections or PNG exports.
export function linkTargets(v,origin){
 const first=v.plan.buildings.get(origin),targets=[]
 if(first)for(const b of v.plan.buildings.values()){
    if(b!==first)try{passage(v.world,first,b)}catch{continue}
    const p=crossSection(b,b.floors),[x,y]=v.point(p.x,b.peak+.55,p.z)
    targets.push({b,x,y,first:b===first})
 }
 return targets
}
export function drawLevel(ctx,v,a,origin){
 const project=(x,y,z)=>v.point(x,y,z)
 const path=(points,fill,stroke,width=1.6)=>{
    ctx.beginPath()
    for(const p of points)ctx.lineTo(...project(...p))
    ctx.closePath();ctx.fillStyle=fill;ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.fill();ctx.stroke()
 }
 const roofPoint=b=>{const p=crossSection(b,b.floors);return project(p.x,b.peak+.55,p.z)}
 if(origin){
    for(const {x,y,first} of linkTargets(v,origin)){
       ctx.beginPath();ctx.arc(x,y,8,0,Math.PI*2)
       ctx.fillStyle=first?'#ffc562':'#1b8f83';ctx.fill()
       ctx.strokeStyle='#fffce8';ctx.lineWidth=2;ctx.stroke()
    }
 }
 if(!a?.b)return
 const {b,op,span}=a,[cx,cy]=roofPoint(b)
 let ty=cy
 const sub=op==='down'||op==='raise'&&b.raised||op==='link'&&a.next?.links.length<v.vertical.links.length
 const line=sub?'#ffcd99':'#bcffec',ink=sub?'#ff9f5557':'#53f6cf50'
 if(span){
    const dx=Math.cos(span.yaw)*.78,dz=-Math.sin(span.yaw)*.78,h=span.y+.1
    path([[span.l.x+dx,h,span.l.z+dz],[span.r.x+dx,h,span.r.z+dz],[span.r.x-dx,h,span.r.z-dz],[span.l.x-dx,h,span.l.z-dz]],ink,line,2.1)
 }else if(!a.skip){
    const cap=crossSection(b,b.floors),sn=Math.sin(b.yaw),cs=Math.cos(b.yaw),s=b.scale
    const at=(x,y,z)=>[cap.x+s*(cs*x+sn*z),y,cap.z+s*(cs*z-sn*x)]
    const ring=y=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>at(i*cap.w/2,y,j*cap.d/2))
    const high=op==='up'?b.eave+HEIGHT*s:op==='raise'?b.y+(b.raised?0:2):b.eave
    const low=op==='down'?b.eave-HEIGHT*s:op==='raise'?b.y-(b.raised?2:0):b.eave
    const bottom=ring(low),top=ring(high)
    if(op==='terrace'){
       const h=b.y+(.30+((b.terrace||b.floors)-1)*HEIGHT)*s
       path([at(-b.w/2,h,b.d/2+cap.inset/2),at(b.w/2,h,b.d/2+cap.inset/2),
             at(b.w/2,h,b.d/2-1.78+cap.inset/2),at(-b.w/2,h,b.d/2-1.78+cap.inset/2)],ink,line,2.2)
    }else if(op==='up'||op==='down'||op==='raise'){
       for(let i=0;i<4;i++){let j=(i+1)%4;path([bottom[i],bottom[j],top[j],top[i]],ink,line,1.1)}
       path(top,ink,line,1.85)
       if(op==='up'){
          const ridge=high+b.peak-b.eave,along=b.name==='Villa'||b.name==='Market'
          const p=along?at(0,ridge,-cap.d/2):at(-cap.w/2,ridge,0)
          const q=along?at(0,ridge,cap.d/2):at(cap.w/2,ridge,0)
          ctx.setLineDash([4,3]);path([p,q,top[2],top[along?1:3]],'#ffefb349','#fff6cc')
          path([p,q,top[along?3:1],top[0]],'#fff9db36','#fff6cc');ctx.setLineDash([])
          ty=Math.min(project(...p)[1],project(...q)[1])
       }
    }
 }
 const label=a.skip||a.desc
 ctx.font='600 12px "Microsoft YaHei UI",sans-serif';ctx.textAlign='center';ctx.textBaseline='middle'
 const w=Math.min(v.w-12,ctx.measureText(label).width+23)
 const x=Math.max(w/2+5,Math.min(v.w-w/2-5,cx)),y=Math.max(23,ty-23)
 ctx.fillStyle=a.skip?'#833f2ced':sub?'#8f482ceb':'#10384af0'
 ctx.beginPath();ctx.roundRect(x-w/2,y-13,w,26,13);ctx.fill()
 ctx.fillStyle='#fffeef';ctx.fillText(label,x,y,w-10)
}

export function chime(button){
 let audio,enabled=true
 button.onclick=()=>{
    enabled=!enabled
    button.innerHTML=ico(enabled?'sound':'silent')
    button.title=enabled?'关闭搭建音效':'开启搭建音效'
    button.setAttribute('aria-label',button.title)
    button.setAttribute('aria-pressed',String(enabled))
 }
 return (op,floors)=>{
    if(!enabled||!window.AudioContext||!navigator.userActivation?.hasBeenActive)return
    try{
       audio??=new AudioContext()
       if(audio.state==='suspended')audio.resume().catch(()=>{})
       const base=[0,293.66,349.23,440,523.25][Math.min(MAX_FLOORS,floors)]
       for(const [i,ratio] of (op==='down'?[1.25,1]:[1,1.5]).entries()){
          const o=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime+.066*i
          o.type='sine';o.frequency.setValueAtTime(base*ratio,t)
          g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.042,t+.009)
          g.gain.exponentialRampToValueAtTime(.0001,t+.225)
          o.connect(g);g.connect(audio.destination);o.start(t);o.stop(t+.24)
       }
    }catch{enabled=false}
 }
}
