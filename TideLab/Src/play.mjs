import {emptyLevels,layout,world} from './levels.mjs'
import {levelAction,levelHints,levelTools,drawLevel,linkTargets,chime} from './level-ui.mjs'
import {harbour,proposal,center,group,word,key,dirs,validate} from './harbour.mjs'
import {availableLots,changeBuilding,localSolve,homes,LAWN,FLOWER,CYPRESS,PINE,bit} from './wfc.mjs'
import {position,E} from './stage.mjs'
const $=id=>document.getElementById(id)
const use=(id,fn)=>$(id).addEventListener('click',fn)
const toggle=(id,a)=>{$(id).classList.toggle('active',a);$(id).setAttribute('aria-pressed',String(a))}
const hint='点海面建街屋  ·  点屋顶加层  ·  点外墙换型'
const fromAction=a=>[(a.x+(a.kind==='pier'?.5:1))*4,(a.z+(a.kind==='pier'?.5:1))*4]
function siteCenter(b){return [(b.x+1)*4,(b.z+1)*4]}
function actionLocation(a){return {...a,mouth:fromAction(a)}}
function plotAt(v,x,z){
  return v.port.tiles.get(key(Math.floor(x/4),Math.floor(z/4)))
}
export function builder(v,hooks){
 let tool='home',hover=null,points=[],cursor=null,frame=0,lastMove=0,cycle=0,timer=0,auto=false
 const back=[],ahead=[],sound=chime($('soundTool'))
 let linkStart=null,lastTap=null
 const {mode,tell,track,restore,editCore,setSpin,textStats}=hooks
 const getState=()=>({core:track(),moves:v.moves||[]})
 const prev=()=>{back.push(getState());if(back.length>90)back.shift();ahead.length=0}
 const buttonState=()=>{
    $('portUndo').disabled=!back.length;$('portRedo').disabled=!ahead.length
    for(let k of Object.keys(word))toggle(k+'Tool',k===tool)
    const stack=levelTools.includes(tool)
    toggle('stackTool',stack);$('stackBar').hidden=!stack
    for(const k of levelTools)toggle(k+'Tool',k===tool)
    toggle('compare',v.tide.enabled)
    $('compare').querySelector('span').textContent=v.tide.enabled?'新海水':'原海水'
    $('compare').title=v.tide.enabled?'正在使用新海水，点击查看原版':'正在使用原海水，点击查看新版'
    $('sample').querySelector('span').textContent=auto?'停止':'看示例'
    toggle('sample',auto)
    const msg=linkStart?(linkTargets(v,linkStart).length>1?'点绿色圆标连接二楼  ·  再点起点取消':'附近没有等高的二楼  ·  再点起点取消'):levelHints[tool]||
       (tool==='pier'?'点水面选终点，自动铺设相连的栈桥':tool==='home'?hint:'点水面扩建，点海上地块更换用途')
    $('tinyTip').textContent=auto?'正在示范接桥、加盖和退台花园':msg
    textStats()
 }
 function recommend(){
    hover=null;cursor=null;points=[]
    if(!v.port||v.mode!=='grow'||levelTools.includes(tool))return
    const raw=v.data.small?[[-13,12],[14,12],[1,19],[-17,1],[19,-6],[-9,22],[9,24]]:[[-16,24],[21,22],[-31,6],[32,0],[-4,29],[-26,24],[32,19],[16,34]]
    for(let [x,z] of raw){
       if(points.length>=3)break
       let a=proposal(v.port,x,z,tool)
       if(!a)continue
       const p=actionLocation(a)
       if(points.some(b=>Math.hypot(p.mouth[0]-b.mouth[0],p.mouth[1]-b.mouth[1])<8.5))continue
       points.push(p)
    }
 }
 function stop(){
    clearTimeout(timer);timer=0
    if(auto){auto=false;buttonState()}
 }
 function pickTool(k){
    linkStart=null;lastTap=null;tool=k;cycle=0;buttonState();recommend()
 }
 function checkState(state){
    layout(world(state.core.data,state.moves),state.core.vertical)
 }
 function historyStep(from,to){
    stop()
    if(!from.length)return
    linkStart=null;lastTap=null
    let state=from.at(-1);checkState(state);from.pop()
    to.push(getState())
    v.moves=state.moves;restore(state.core)
    buttonState();recommend()
 }
 function commit(a){
    if(!a)return false
    if(a.skip){tell(a.skip,1800);if(a.boat)v.tide.ripple(a.x,a.z,.96);return false}
    if('choose' in a){
       linkStart=a.choose;hover=null;buttonState();return true
    }
    if(a.next){
       const old=getState()
       try{v.restack(a.next,a.id,a.op)}catch(e){tell(e.message);return false}
       back.push(old);if(back.length>90)back.shift();ahead.length=0
       const b=v.plan.buildings.get(a.id)
       linkStart=null
       if(!auto){
          sound(a.op,b.floors)
          tell(a.desc+(a.op==='up'&&b.floors===4?'  ·  已封顶':''),1360)
       }
       buttonState();recommend();return true
    }
    if(a.core){
       try{
          const {next,action,cells}=a.core();prev();editCore(next,action)
          v.popBuild(0,cells);v.tide.ripple(a.x,a.z,.88)
       }catch(e){tell('这里要保留通路，试试附近的空地或海面。',1850);return false}
    }else{
       const move={x:a.x,z:a.z,kind:a.kind}
       if(a.replace)move.replace=true
       let list=[...(v.moves||[]),move]
       try{validate(harbour(v.data,list))}catch(e){tell(e.message);return false}
       prev();v.moves=list;v.load(v.data,false,true)
       v.popBuild(list.length)
       const [x,z]=fromAction(move);v.tide.ripple(x,z,a.kind==='pier'?.87:1.29)
       if(a.path?.length>1){const b=a.path[Math.floor(a.path.length/2)];v.tide.ripple(...center(...b),.54)}
    }
    cycle++;buttonState();recommend()
    return true
 }
 function getAction(x,y){
    const r=v.el.getBoundingClientRect(),px=x-r.left,py=y-r.top
    const hit=v.growHit(x,y)
    const b=v.plan.buildings.get(hit?.buildingKey)
    if(levelTools.includes(tool)){
       if(tool==='link'&&linkStart&&!v.clean){
          const marker=linkTargets(v,linkStart).find(t=>Math.hypot(px-t.x,py-t.y)<16)
          if(marker)return levelAction(v,marker.b,'link',linkStart)
       }
       if(tool==='link'&&hit?.part==='bridge')return levelAction(v,b,'link',hit.to)
       if(!b)return {skip:hit?.id>=0?'请点可改造的民居，主路和地标会保留原位':'请选择街屋或海上集市'}
       return levelAction(v,b,tool,linkStart)
    }
    if(tool==='home'&&b&&(hit.part==='roof'||lastTap&&lastTap.id===b.id&&
       performance.now()-lastTap.time<545&&Math.hypot(lastTap.x-x,lastTap.y-y)<10))return levelAction(v,b,'up')
    if(!v.clean&&!auto&&!b)for(const a of points){
       const [sx,sy]=v.point(a.mouth[0],.24,a.mouth[1])
       if(Math.hypot(sx-px,sy-py)<(v.w<570?21:18))return a
    }
    if(!hit)return null
    const {x:wx,z:wz,id}=hit
    const block=(msg)=>({...hit,skip:msg})
    if(hit.part==='bridge')return block('选「楼层」中的连廊工具即可拆桥')
    if(hit.boat)return block('已保留渔船泊位，点旁边的海面搭建。')
    if(id!==undefined&&id<=-2&&id>-10000){
       const site=v.port.sites[-id-2]
       if(site&&tool!=='pier')return {x:site.x,z:site.z,kind:tool,replace:true,cells:site.cells,mouth:siteCenter(site),path:[]}
    }
    if(Number.isInteger(id)&&id>=0){
       const c=v.data.cells[id],p=v.data,h=p.houses[c.house]
       if(!c?.ground)return null
       const pt={...hit,cell:c}
       if(h&&homes.includes(h.name)&&tool==='home'){
          return {...pt,desc:'更换房型',core:()=>{
            const name=homes[(homes.indexOf(h.name)+1)%3]
            const action={kind:'remodel',id:h.id,name,locks:[...v.locked]}
            return {next:changeBuilding(p,action,v.locked),action,cells:[p.get(h.x,h.z).i]}
          }}
       }
       if(v.locked.has(id))return block('此处已锁定，可在局部编辑中解锁。')
       if(tool==='pier'){
          const a=proposal(v.port,wx,wz,'pier')
          if(a)return actionLocation(a)
       }
       if(c.fixed||c.walk)return block('主路和地标保持原位，点水面即可继续扩建。')
       if(tool==='home'){
          const lot=availableLots(p,v.locked).find(l=>l.cells.includes(c.i))
          if(lot)return {...pt,cellsCore:lot.cells,desc:'加盖街屋',core:()=>{
             const action={kind:'place',x:lot.x,z:lot.z,name:homes[(c.i+cycle)%3],locks:[...v.locked]}
             return {next:changeBuilding(p,action,v.locked),action,cells:lot.cells}
          }}
       }
       if(c.beach||tool==='market'||tool==='pier')return block('请在海面选一处空地。')
       return {...pt,desc:'换一组花木',core:()=>{
          for(let t of [FLOWER,PINE,CYPRESS,LAWN].sort((a,b)=>((a-c.tile+4)%4||4)-((b-c.tile+4)%4||4))){
             if(t===c.tile)continue
             const action={center:c.i,radius:0,changes:{[c.i]:t},locks:[...v.locked],salt:cycle+91}
             try{return {next:localSolve(p,c.i,0,action.changes,v.locked,action.salt),action,cells:[c.i]}}catch{}
          }
          throw Error('No valid choices')
       }}
    }
    const a=proposal(v.port,wx,wz,tool)
    if(a)return actionLocation(a)
    return block(Math.abs(wx)>70||Math.abs(wz)>70?'已到试验海域边界，请向岛内搭建。':'这里空间不足，试试旁边的水面。')
 }
 function sample(){
    if(auto){stop();return}
    if(v.mode!=='grow')mode('grow')
    document.querySelectorAll('.panel').forEach(el=>el.hidden=true)
    setSpin(false);v.home()
    auto=true;buttonState()
    const xs=v.data.small?[[-13,12,'home'],[-18,1,'garden'],[11,15,'market'],[15,23,'pier']]:[[-15,23,'home'],[-25,19,'garden'],[19,21,'market'],[26,28,'pier']]
    let idx=0,example=null,step=0
    const tick=()=>{
       if(!auto)return
       if(idx===1&&example&&step<3){
          const op=['up','up','terrace'][step++],b=v.plan.buildings.get(example)
          if(b){pickTool(op);commit(levelAction(v,b,op))}
          timer=setTimeout(tick,815);return
       }
       if(idx===xs.length){stop();pickTool('home');return}
       let [x,z,k]=xs[idx++]
       pickTool(k)
       const a=proposal(v.port,x,z,k)||points[0]
       if(a){commit(a);if(idx===1)example='bay:'+key(a.x,a.z);if(idx===xs.length&&v.data.small){v.camera.zoom=.666;v.camera.updateProjectionMatrix()}}
       else tell('附近的空地已经建满，试试侧面的海域。')
       timer=setTimeout(tick,1100)
    }
    tick()
 }
 for(const k of Object.keys(word))use(k+'Tool',()=>{stop();pickTool(k)})
 use('portUndo',()=>historyStep(back,ahead))
 use('portRedo',()=>historyStep(ahead,back))
 use('leaveGrow',()=>mode('scene'))
 use('grow',()=>mode('grow'))
 use('compare',()=>{v.tide.switch(!v.tide.enabled);buttonState()})
 use('sample',sample)
 window.addEventListener('keydown',e=>{
    if(e.target.matches('input,textarea,select')||v.mode!=='grow'||e.altKey)return
    const k=e.key.toLowerCase()
    if(k==='y'||k==='z'&&e.shiftKey){e.preventDefault();historyStep(ahead,back)}
    else if(k==='z'){e.preventDefault();historyStep(back,ahead)}
    else if(!e.ctrlKey&&!e.metaKey&&k>='5'&&k<='9'){stop();pickTool(levelTools[+k-5])}
    else if(!e.ctrlKey&&!e.metaKey&&k>='1'&&k<='4'){stop();pickTool(['home','garden','market','pier'][+k-1])}
 })
 use('stackTool',()=>{stop();pickTool(levelTools.includes(tool)?'home':'up')})
 for(const k of levelTools)use(k+'Tool',()=>{stop();pickTool(k)})
 const fingers=new Set()
 let start=null
 v.el.addEventListener('pointerdown',e=>{
   fingers.add(e.pointerId);hover=null;cursor=null
   if(v.mode!=='grow')return
   stop()
   start=fingers.size===1&&e.button===0?{x:e.clientX,y:e.clientY}:null
 })
 v.el.addEventListener('pointermove',e=>{
   if(v.mode!=='grow')return
   if(start&&Math.hypot(e.clientX-start.x,e.clientY-start.y)>5)start=null
   if(e.buttons||fingers.size>0||e.pointerType==='touch'||auto||v.clean){hover=null;cursor=null;return}
   cursor=[e.clientX,e.clientY];lastMove=performance.now()
   if(!frame)frame=requestAnimationFrame(()=>{
      frame=0
      if(cursor&&v.mode==='grow'){hover=getAction(...cursor);v.el.style.cursor=hover&&!hover.skip?'pointer':'grab'}
   })
 })
 v.el.addEventListener('pointerup',e=>{
    fingers.delete(e.pointerId)
    if(v.mode==='grow'&&start&&Math.hypot(start.x-e.clientX,start.y-e.clientY)<6){
       const a=getAction(e.clientX,e.clientY),done=commit(a)
       lastTap=a?.op==='up'&&(done||a.skip)?{id:a.b.id,time:performance.now(),x:e.clientX,y:e.clientY}:null
    }else lastTap=null
    start=null
 })
 v.el.addEventListener('pointercancel',e=>{fingers.delete(e.pointerId);start=null})
 const clear=()=>{hover=null;cursor=null;v.el.style.cursor=''}
 v.el.addEventListener('pointerleave',clear);v.el.addEventListener('wheel',clear)
 v.drawGrow=(ctx,t)=>{
    if(auto)return
    if(hover&&performance.now()-lastMove>6500)clear()
    const point=(x,z,h=.23)=>v.point(x,h,z)
    function rect(x,z,w,h,fill,stroke,width){
       ctx.beginPath()
       for(let [a,b] of [[x,z],[x+w,z],[x+w,z+w],[x,z+w]])ctx.lineTo(...point(a,b,h))
       ctx.closePath();ctx.fillStyle=fill;ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.fill();ctx.stroke()
    }
    ctx.save();ctx.lineJoin='round';ctx.lineCap='round'
    if(hover?.b||linkStart){
       drawLevel(ctx,v,hover,linkStart)
    }else if(hover&&!hover.skip){
       let a=hover,tx,ty,caption
       if(a.cell){
          for(const i of a.cellsCore||[a.cell.i]){
             const c=v.data.cells[i],[x,z]=position(v.data,c.x,c.z)
             rect(x-2,z-2,4,E(c.y)+.15,'#fff9cc43','#fff4bd',1.6)
          }
          ;[tx,ty]=v.cellPoint(a.cell,1.5);caption=a.desc
       }else{
          for(let [x,z] of a.path||[])rect(x*4+.6,z*4+.6,2.8,.27,'#ffe6a477','#fff8d7',1.3)
          const size=a.kind==='pier'?4:8
          rect(a.x*4,a.z*4,size,a.replace?1.26:.36,'#7ff8d044','#fffcda',2.2)
          ;[tx,ty]=point(...a.mouth,a.replace?4:.42)
          caption=(a.replace?'改造为':'+ ')+word[a.kind]+(a.path?.length&&a.kind!=='pier'?'  ·  栈桥 '+a.path.length+' 格':'')
          if(a.replace&&a.kind==='home'&&plotAt(v,...a.mouth)?.site?.kind==='home')caption='更换房型'
       }
       ctx.font='600 12px "Microsoft YaHei UI",sans-serif';ctx.textAlign='center';ctx.textBaseline='middle'
       const tw=ctx.measureText(caption).width+22,xx=Math.max(tw/2+4,Math.min(v.w-tw/2-4,tx)),yy=Math.max(20,ty-36)
       ctx.beginPath();ctx.roundRect(xx-tw/2,yy-13,tw,26,13);ctx.fillStyle='#10384af0';ctx.fill()
       ctx.fillStyle='#fffce9';ctx.fillText(caption,xx,yy)
    }else if(!v.autoOrbit&&v.port.steps<5){
       for(const a of points){
          const [x,y]=point(...a.mouth,.24),r=v.w<530?11:13
          if(x<22||y<74||x>v.w-49||y>v.h-(v.h<580?86:120))continue
          ctx.beginPath();ctx.arc(x,y,r+3+1.4*Math.sin(t*2.3),0,Math.PI*2);ctx.strokeStyle='#ffffff88';ctx.lineWidth=1.3;ctx.stroke()
          ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle='#126a6ad9';ctx.fill();ctx.lineWidth=1.6;ctx.strokeStyle='#fffdeb';ctx.stroke()
          ctx.beginPath();ctx.moveTo(x-5,y);ctx.lineTo(x+5,y);ctx.moveTo(x,y-5);ctx.lineTo(x,y+5);ctx.lineWidth=2;ctx.stroke()
       }
    }
    ctx.restore()
 }
 function reset(){stop();back.length=ahead.length=0;cycle=0;tool='home';linkStart=lastTap=null;v.moves=[];v.vertical=emptyLevels();clear()}
 function enter(name){
    linkStart=lastTap=null;clear()
    if(name!=='grow')stop()
    $('growTools').hidden=name!=='grow';$('classic').hidden=name==='grow'
    if(name==='grow'){buttonState();recommend()}
 }
 return {enter,reset,select:pickTool,refresh:buttonState,clearEdits:()=>{back.length=ahead.length=0},stop,
    debug:{points:()=>points,action:getAction,apply:commit,select:pickTool,sample,back,ahead,tool:()=>tool}}
}
