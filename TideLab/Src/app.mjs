import {BayView,loadCatalog} from './view.mjs'
import {generate,localSolve,availableLots,changeBuilding,homeLabel,list,pop,label} from './wfc.mjs'
import {markup,ico} from './ui.mjs'
import {builder} from './play.mjs'
import {world,layout,emptyLevels} from './levels.mjs'
const $=s=>document.getElementById(s)
const all=s=>Array.from(document.querySelectorAll(s))
const on=(s,f)=>$(s).addEventListener('click',f)
const active=(button,t)=>{button.classList.toggle('active',!!t);button.setAttribute('aria-pressed',String(!!t))}
const clamp=(n,min,max)=>Math.min(max,Math.max(min,n))
const numeric=(val,fallback,min,max)=>Number.isFinite(Number(val))?clamp(+val,min,max):fallback
const preview=new URL(location.href).searchParams
const test=preview.has('test')
function save(data,name,type){
 const a=document.createElement('a'),url=URL.createObjectURL(new Blob([data],{type}))
 a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),8000)
}
async function run(){
 const start=performance.now(),kit=await loadCatalog()
 const v=new BayView($('bay'),$('hud'),kit)
 const ui=$('ui');ui.innerHTML=markup()
 let options={seed:1864,small:false,size:1,coast:1,density:7,green:1}
 let play=null
 let tipTimer=0,small=false,playing=false,progress=1,rate=1,history=[],edits=[],clean=false
 let buildTime=0,playSpeed=1,prev=performance.now(),elapsed=1.65,stepSpan=0
 function tell(msg,timeout=2600){
    clearTimeout(tipTimer);$('notice').textContent=msg;$('notice').hidden=false
    tipTimer=setTimeout(()=>$('notice').hidden=true,timeout)
 }
 function hidePanels(){for(let n of all('.panel'))n.hidden=true}
 function showPanel(id){
    const was=$(id).hidden
    hidePanels()
    if(was)$(id).hidden=false
    if(id==='config')sync()
    if(id==='instructions')stats()
 }
 function stats(){
    const p=v.data
    $('basic').textContent=(p.small?'灯塔山坡':'海岛小镇')+'   ·   '+p.houses.length+' 座建筑   ·   '+(v.port?.steps?('扩建 '+v.port.sites.length+' 块   ·   栈桥 '+v.port.docks.size+' 格'):p.check.steps+' 段石阶')
    $('stats').textContent=p.graph.n+' × '+p.graph.n+' × '+p.graph.h+' 格，'+p.events.filter(e=>e.kind==='select').length+' 次选择，'+p.backtracks+' 次回溯。'+p.check.buildings+' 座建筑入口可达。当前求解用时 '+buildTime.toFixed(1)+' ms。'
 }
 function setLight(d){
   v.setLight(d);$('light').innerHTML=ico(['sun','sunset','moon'][d])
   $('light').title='时段 · '+['晴昼','黄昏','夜晚'][d];$('light').setAttribute('aria-label',$('light').title)
   for(let b of all('[data-light]'))active(b,Number(b.dataset.light)===d)
 }
 function stateSmall(a){
   small=!!a;$('fullOptions').hidden=small;active($('slope'),small);active($('full'),!small)
 }
 function seedInput(){
   if(!/^\d{1,9}$/.test($('seed').value.trim())){tell('请输入 0 到 999999999 之间的种子');$('seed').value=options.seed;return options.seed}
   return Number($('seed').value)
 }
 const sliders=['density','size','coast','green']
 function readOut(){for(let key of sliders)$(key+'Out').textContent=$(key).value+(key==='density'?' 座':'%')}
 function sync(){
   stateSmall(options.small);$('seed').value=options.seed
   for(let key of sliders)$(key).value=Math.round(options[key]*(key==='density'?1:100))
   readOut()
 }
 function saveData(){
    return {format:'LighthouseBay-1',options,edits,bay:v.moves||[],vertical:v.vertical,tides:v.tide.enabled,locks:[...v.locked],light:v.light,
      tiles:Array.from(v.data.tiles),buildings:v.data.houses,route:v.data.path,checks:v.data.check}
 }
 function loadData(data){
   const loadStart=performance.now()
   if(data.format!=='LighthouseBay-1'||!data.options||!Array.isArray(data.edits)||data.edits.length>2000)throw Error('请选择灯塔湾导出的 JSON 方案')
   const o=data.options
   let opt={seed:Math.trunc(numeric(o.seed,1864,0,999999999)),small:!!o.small,
      size:numeric(o.size,1,.87,1.1),coast:numeric(o.coast,1,.3,1.55),green:numeric(o.green,1,.2,2),density:Math.round(numeric(o.density,7,4,9))}
   let p=generate(opt)
   for(const act of data.edits){
     if(act.kind){p=changeBuilding(p,act,new Set(act.locks));continue}
     if(![0,1].includes(act.radius)||!Number.isInteger(act.salt)||!Array.isArray(act.locks))throw Error('编辑记录格式不正确')
     p=localSolve(p,act.center,act.radius,act.changes,new Set(act.locks),act.salt)
   }
   if(!data.tiles||p.tiles.length!==data.tiles.length||p.tiles.some((t,j)=>t!==data.tiles[j]))throw Error('版本不兼容，原方案保留')
   const steps=data.bay??[],w=world(p,steps),levels=data.vertical??emptyLevels()
   layout(w,levels) // Validate all lot addresses and both ends of every bridge before replacing the scene.
   const locks=new Set(data.locks||[]);play.reset();v.moves=steps;v.vertical=levels;v.tide.switch(data.tides!==false)
   options=opt;edits=data.edits;history=[];v.locked=locks
   buildTime=performance.now()-loadStart;v.load(p,true,false,w);sync();setLight(Math.trunc(numeric(data.light,0,0,2)));mode('grow');v.home();stats();tell('方案已载入，主岛道路与栈桥已接通')
 }
 function fresh(o,reveal=true,reset=true){
    const ms=performance.now()
    try{
       const p=generate(o)
       buildTime=performance.now()-ms
       play?.reset();options={...o}
       v.load(p,reset);v.lot=null;v.locked.clear();history=[];edits=[];v.setRoute(false);active($('route'),false)
       stats();sync();mode(reveal?'build':'grow',reveal);if(!reveal)v.home()
       if(reveal){playSpeed=2.7;autoBack=true}
    }catch(e){console.error(e);tell('生成未完成，保留原场景。'+e.message);sync()}
 }
 let autoBack=false
 function setPlaying(on){
   playing=on;$('play').innerHTML=ico(playing?'pause':'play')
 }
 function updateTime(){
   const p=v.data,isSolve=v.mode==='solver',total=p.events.length
   if(isSolve){
      const k=clamp(Math.round(progress*total),0,total)
      if(v.solverStep!==k||!v.solverFrame)v.setSolver(k)
      $('seek').max=total||1;$('seek').value=k;$('clock').textContent=k+' / '+total
      let e=p.events[k-1]
      if(!e){
        $('what').textContent=p.gridReplay?'主岛网格回放 · 保留手动房型':'主岛网格 · 约束初始化'
        $('reason').textContent=p.gridReplay?'此处重放换房型前的网格求解。新房型和海上街区保持不变。':'先固定海岸、地标和主路。蓝格数字是可用拼块数。'
      }else if(e.kind==='facade'||e.kind==='facadeRestore'){
        const h=p.houses[e.lot+2]
        $('what').textContent=e.kind==='facadeRestore'?'住宅组合回溯':'住宅 '+(e.lot+1)+'　'+pop(e.mask)+' 选 1　'+homeLabel[e.chosen]
        $('reason').textContent=e.kind==='facadeRestore'?'恢复相邻空地的住宅候选。':k===total?'完成，'+p.houses.length+' 座建筑可达。此处指向地块 '+h.x+' · '+h.z+'。':'以 2 × 2 格为一个建筑地块，'+e.affected.length+' 处邻近地块排除重复房型。'
      }else if(e.kind==='restore'){
        $('what').textContent='发生矛盾，回溯到上个选择'
        $('reason').textContent='恢复了 '+e.changes.length+' 项候选集合。'
      }else{
        let a=p.graph.coord(e.cell),count=e.changes.length-1
        $('what').textContent='格 '+a.join(' · ')+'　'+pop(e.mask)+' 选 1　'+label(e.chosen)
        const changes=e.changes.slice(1)
        let why=''
        if(changes.length){
          let [i,before,after,from,d]=changes[0],poss=list(before&~after)
          why=['北','东','南','西','上','下'][d]+'邻格排除'+label(poss[0])+'等，'+pop(before)+' → '+pop(after)+' 种'
          if(d>=4)why='按上下支撑关系，'+(d===4?'上':'下')+'方候选 '+pop(before)+' → '+pop(after)
        }else why='相邻格的候选均与本次选择兼容'
        $('reason').textContent=k===total?'求解完成，'+p.check.reachable+' 格道路连通，'+p.check.buildings+' 处入口可达。':'熵 '+e.entropy.toFixed(2)+'　'+why+'。'
      }
   }else{
      $('seek').max=1000;$('seek').value=Math.round(progress*1000)
      $('clock').textContent=Math.round(progress*100)+'%'
      $('what').textContent=progress<.445?'铺设岩岸和道路':progress<.6?'砌起底层和灯塔':progress<.79?'逐层加盖街屋与红瓦屋顶':progress<.93?'补上花丛与树木':progress>=1?'搭建完成':p.small?'整理山坡':'渔船进港'
      $('reason').textContent='按场景部件分层展示。切换到 WFC 求解可查看真实算法顺序。'
      v.applyReveal(progress)
   }
   if(progress>=1)setPlaying(false)
 }
 function setSpin(t){v.autoOrbit=t;active($('spin'),t)}
 function mode(name,autoplay=false){
    const prevMode=v.mode
    v.finishMotion()
    hidePanels();clearTimeout(tipTimer);$('notice').hidden=true;setPlaying(false);autoBack=false;progress=1;playSpeed=1;v.mode=name
    v.resize();document.body.className=name+(clean?' clean':'')
    for(let key of ['scene','build','solver','edit','grow'])active($(key),name===key)
    play?.enter(name)
    if(name==='grow'&&prevMode==='build')v.home()
    if(v.solverFrame||v.fraction!==1){v.solverFrame=null;v.applyReveal(1,true)}
    $('reel').hidden=!['build','solver'].includes(name)
    if(name!=='scene'){v.setRoute(false);active($('route'),false)}
    if(name==='build'||name==='solver'){
       progress=0
       if(name==='solver'){v.setSolver(0);setSpin(false)
          if(v.data.events.length===0){tell('本次修改仅替换建筑，网格已确定。重新生成可查看完整求解。');autoplay=false}
       }
       updateTime();setPlaying(autoplay);stepSpan=0
    }else if(name==='edit'){
       setSpin(false);$('editor').hidden=false;editorStatus()
    }
 }
 function editorStatus(){
    const c=v.data.cells[v.selected],lock=c&&v.locked.has(c.i),valid=c?.ground&&!c.fixed&&!c.walk
    $('location').textContent=!c?'点选浅色网格，替换植被或重算邻域。':c.fixed||c.walk?'已选中结构或通行格，可重算周围地块。':('位置 '+c.x+' · '+c.z+'　'+label(c.tile)+(lock?'　已锁定':'　海拔 '+EText(c.y)))
    for(let b of all('[data-paint]')){
      const t=Number(b.dataset.paint)
      b.disabled=!valid||lock||c.beach||(c.z>9&&c.x>1&&c.x<13&&(t===5||t===6))
      active(b,valid&&c.tile===t)
    }
    const house=v.data.houses[c?.house],canChange=house&&house.id>1
    const lots=availableLots(v.data,v.locked)
    v.lot=lots.find(l=>l.cells[0]===c?.i)||lots.find(l=>l.cells.includes(c?.i))||null
    $('lotBox').hidden=v.data.small
    $('otherLot').disabled=!lots.length
    $('lotCount').textContent=canChange?'替换民居':v.lot?'可建造 · 2 × 2':'空地 '+lots.length+' 处'
    for(let b of all('[data-home]')){
       b.disabled=!(v.lot||canChange)||house?.name===b.dataset.home
       active(b,house?.name===b.dataset.home)
    }
    if(v.lot)$('location').textContent='空地 '+v.lot.x+' · '+v.lot.z+'　临路，可放入整栋房屋。'
    if(canChange)$('location').textContent='已选民居，替换后保留门前道路。'
    $('pin').disabled=!valid;$('pin').innerHTML=ico('lock')+(lock?'解锁':'锁定')
    $('reroll').disabled=!c;$('undo').disabled=!history.length
 }
 const EText=y=>(.96+2*y).toFixed(2)+' m'
 function performEdit(t){
    const c=v.selected;if(c===-1)return
    const act={center:c,radius:t==null?1:0,changes:t==null?{}:{[c]:t},locks:[...v.locked],salt:edits.length+95}
    try{
       let start=performance.now(),p
       for(let i=0;i<7;i++){
           act.salt++;p=localSolve(v.data,c,act.radius,act.changes,v.locked,act.salt)
           if(p.tiles.some((x,i)=>x!==v.data.tiles[i]))break
       }
       if(!p.tiles.some((x,i)=>x!==v.data.tiles[i])){tell('当前范围没有可替换的组合');return}
       buildTime=performance.now()-start
       play?.clearEdits();history.push({data:v.data,vertical:v.vertical});if(history.length>32)history.shift();edits.push(act)
       v.load(p,false,true);v.selected=c;editorStatus();stats();tell('局部已更新，入口可达')
    }catch(e){tell('与相邻模块不兼容，已保留原布局')}
 }

 for(let b of all('.close'))b.onclick=()=>{if(b.closest('#editor'))mode('scene');else hidePanels()}
 for(let key of ['scene','edit','build','solver'])on(key,()=>mode(key,key==='build'))
 for(let k of sliders)$(k).oninput=readOut
 on('showSettings',()=>{if(v.mode==='edit')mode('scene');showPanel('config')})
 on('showSave',()=>{if(v.mode==='edit')mode('scene');showPanel('save')})
 on('guide',()=>{if(v.mode==='edit')mode('scene');showPanel('instructions')})
 on('slope',()=>stateSmall(true));on('full',()=>stateSmall(false))
 on('apply',()=>fresh({seed:seedInput(),small,size:Number($('size').value)/100,coast:Number($('coast').value)/100,green:Number($('green').value)/100,density:Number($('density').value)}))
 $('gray').onchange=()=>v.setGray($('gray').checked)
 $('seed').onkeydown=e=>{if(e.key==='Enter'){e.target.blur();fresh({...options,seed:seedInput()})}}
 on('shuffle',()=>fresh({...options,seed:Math.floor(1000+Math.random()*998999)}))
 on('light',()=>setLight((v.light+1)%3))
 for(let b of all('[data-light]'))b.onclick=()=>setLight(Number(b.dataset.light))
 on('spin',()=>setSpin(!v.autoOrbit))
 on('home',()=>{setSpin(false);v.home()})
 function zoom(scale){v.camera.zoom=clamp(v.camera.zoom*scale,.57,5.6);v.camera.updateProjectionMatrix()}
 on('zoomin',()=>zoom(1.23));on('zoomout',()=>zoom(1/1.23))
 on('route',()=>{
    if(v.mode!=='scene')mode('scene')
    v.setRoute(!v.routeOn);active($('route'),v.routeOn)
    if(v.routeOn)tell('主路可达　·　'+v.data.check.steps+' 段石阶　·　'+v.data.houses.length+' 座建筑全部接通',2400)
 })
 function manual(){autoBack=false;playSpeed=1}
 function togglePlay(){manual();if(progress>=1){progress=0;updateTime()}setPlaying(!playing)}
 on('play',togglePlay)
 $('seek').oninput=e=>{manual();setPlaying(false);progress=Number(e.target.value)/Number(e.target.max);updateTime()}
 on('advance',()=>{
    manual();setPlaying(false)
    progress=clamp(progress>=1?0:progress+(v.mode==='build'?.035:1/Math.max(1,v.data.events.length)),0,1)
    updateTime()
 })
 on('speed',()=>{manual();rate=rate===1?2:rate===2?4:rate===4?.5:1;$('speed').textContent=rate+'×'})
 on('otherLot',()=>{
    const lots=availableLots(v.data,v.locked)
    if(!lots.length)return
    let last=lots.findIndex(l=>l.cells[0]===v.selected)
    v.selected=lots[(last+1)%lots.length].cells[0];editorStatus()
 })
 for(let b of all('[data-home]'))b.onclick=()=>{
    const c=v.data.cells[v.selected]
    if(!c)return
    const act={name:b.dataset.home,locks:[...v.locked]}
    if(v.lot)Object.assign(act,{kind:'place',x:v.lot.x,z:v.lot.z})
    else Object.assign(act,{kind:'remodel',id:c.house})
    try{
       const t=performance.now(),next=changeBuilding(v.data,act,v.locked)
       buildTime=performance.now()-t
       play?.clearEdits();history.push({data:v.data,vertical:v.vertical});if(history.length>32)history.shift();edits.push(act)
       v.load(next,false,true);v.selected=c.i;editorStatus();stats();tell('建筑已更新，新入口接通了主路')
    }catch(e){tell(e.message)}
 }
 on('pin',()=>{
    const i=v.selected
    if(v.locked.has(i))v.locked.delete(i);else v.locked.add(i)
    editorStatus()
 })
 for(const b of all('[data-paint]'))b.onclick=()=>performEdit(Number(b.dataset.paint))
 on('reroll',()=>performEdit(null))
 on('undo',()=>{if(!history.length)return;let s=v.selected,prev=history.pop();v.vertical=prev.vertical;v.load(prev.data,false);edits.pop();v.selected=s;editorStatus();stats()})
 let down=null
 $('bay').addEventListener('pointerdown',e=>{
    if(v.mode!=='edit')hidePanels()
    if(v.autoOrbit)setSpin(false)
    down=[e.clientX,e.clientY]
 })
 $('bay').addEventListener('pointerup',e=>{
    if(v.mode!=='edit'||!down||Math.hypot(e.clientX-down[0],e.clientY-down[1])>5)return
    const i=v.pick(e.clientX,e.clientY);v.selected=i<0?-1:i;editorStatus();if(i< -1)tell('切换到自由搭建可改造海上街区。')
 })
 const filename=()=> 'TideLab-'+(options.small?'Hill-':'')+options.seed
 on('skyline',()=>{
    const url=new URL(location.href);url.searchParams.set('demo','cliffwalk')
    window.open(url.href,'_blank','noopener')
 })
 on('json',()=>save(JSON.stringify(saveData(),null,2),filename()+'.json','application/json'))
 on('import',()=>$('file').click())
 $('file').onchange=async e=>{
    const file=e.target.files[0];if(!file)return
    try{
       if(file.size>2000000)throw Error('方案文件过大')
       loadData(JSON.parse(await file.text()))
    }catch(ex){tell('无法读取方案。'+ex.message)}
    e.target.value=''
 }
 on('png',()=>{v.finishMotion();v.render(elapsed);$('bay').toBlob(b=>{if(b)save(b,filename()+'.png','image/png')})})
 on('glb',async()=>{
    $('glb').disabled=true
    try{save(await v.exportGLB(),filename()+'.glb','model/gltf-binary');tell('静态 GLB 已导出')}
    catch(e){tell('导出失败。'+e.message);console.error(e)}
    finally{$('glb').disabled=false}
 })
 function toggleUI(show){
   clean=show===undefined?!clean:!show;v.clean=clean;$('exitClean').hidden=!clean;document.body.classList.toggle('clean',clean)
 }
 on('exitClean',()=>toggleUI(true))
 window.addEventListener('keydown',e=>{
    if(e.target.matches('input,select,textarea')||e.altKey||e.ctrlKey||e.metaKey)return
    const k=e.key.toLowerCase()
    if(k==='h')toggleUI()
    if(k==='r'){setSpin(false);v.home()}
    if(k==='escape'){toggleUI(true);play?.stop();mode(v.mode==='grow'?'grow':'scene')}
    if(k===' '&&!$('reel').hidden&&e.target.tagName!=='BUTTON'){e.preventDefault();togglePlay()}
 })
 window.addEventListener('resize',()=>v.resize())
 function frame(ts){
    if(test&&window.freezeView){prev=ts;requestAnimationFrame(frame);return}
    const dt=clamp((ts-prev)/1000,0,.081);prev=ts;elapsed+=dt
    if(playing){
       if(v.mode==='build')progress=Math.min(1,progress+dt*playSpeed*rate/8.4)
       else{
          stepSpan+=dt*rate
          if(stepSpan>=.219){progress=Math.min(1,(v.solverStep+1)/Math.max(1,v.data.events.length));stepSpan=0}
       }
       updateTime()
       if(progress>=1&&autoBack)mode('grow')
    }
    v.render(elapsed,dt);requestAnimationFrame(frame)
 }
 play=builder(v,{mode,tell,setSpin,textStats:stats,
    track:()=>({data:v.data,vertical:v.vertical,edits:edits.slice(),locks:[...v.locked]}),
    restore:s=>{v.vertical=s.vertical;edits=s.edits.slice();v.locked=new Set(s.locks);history=[];v.load(s.data,false);stats()},
    editCore:(next,act)=>{edits.push(act);history=[];v.load(next,false,true);stats()}
 })
 const seed=preview.get('seed')
 if(seed&&/^\d{1,9}$/.test(seed))options.seed=Number(seed)
 if(preview.get('hill')==='1')options.small=true
 if((preview.get('demo')??document.body.dataset.demo)==='cliffwalk'){
    loadData(__CLIFF_WALK__)
    v.orbit(.48,.397,v.w<650?2.08:1.97,[-22.5,4.5,24.6])
    play.select('up')
    tell('试试点一栋街屋，向上加盖一层',2800)
 }else{fresh(options,false);setLight(0)}
 if(preview.get('old')==='1'){v.tide.switch(false);play.refresh()}
 v.render(1.65)
 $('loading').hidden=true
 if(test)Object.assign(window,{bayView:v,playLab:play.debug,generate,saveData,loadData,viewMode:mode,setLight,renderStep:k=>{progress=k;setPlaying(false);updateTime();v.render(2)}})
 window.ready=true
 requestAnimationFrame(frame)
}
run().catch(e=>{console.error(e.stack);$('loading').textContent='启动失败。请启用浏览器硬件加速与 WebGL 2。'+e.message})
