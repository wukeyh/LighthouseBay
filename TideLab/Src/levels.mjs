// Building height is independent of the 31 terrain states. Coordinates in this
// module are world metres except for lot addresses and model-local offsets.
import {stage,E} from './stage.mjs'
import {harbour,appendHarbour,validate,key} from './harbour.mjs'
import {noise,homes} from './wfc.mjs'

export const HEIGHT=2.71,MAX_FLOORS=4
const dims={Cottage:[5.65,4.54],Casa:[6.08,4.87],Villa:[5.7,4.94],Market:[6.41,4.7]}
const quarter=Math.PI/2
export const emptyLevels=()=>({lots:{},links:[]})
const original=b=>({floors:b.name==='Cottage'?1:2,terrace:0,raised:false})
const direction=yaw=>[Math.round(Math.sin(yaw)),Math.round(Math.cos(yaw))]
const floorY=(b,f)=>b.y+(f===1?0:.30+(f-1)*HEIGHT)*b.scale
const roofY=b=>b.y+(.3+b.floors*HEIGHT)*b.scale
export function world(p,moves=[]){
 const port=harbour(p,moves);validate(port)
 const shape=stage(p);appendHarbour(shape,p,port)
 const bases=new Map(),fixed=[]
 for(const item of shape.items){
    const bay=item.port!=null
    if(!homes.includes(item.name)&&!(bay&&item.name==='Market')){fixed.push(item);continue}
    const site=bay?port.sites[-item.port-2]:p.houses[p.cells[item.cell].house]
    const id=(bay?'bay:':'core:')+key(site.x,site.z)
    const ax=site.x-(bay?0:p.graph.n/2),az=site.z-(bay?0:p.graph.n/2)
    const [w,d]=dims[item.name]
    bases.set(id,{...item,bay,id,w,d,ax,az,lotX:4*(ax+1),lotZ:4*(az+1)})
 }
 return {p,port,shape,bases,fixed}
}
function describe(b,props){
 const a={...b,...props,y:b.y+(props.raised?2:0),doors:new Map()}
 a.eave=roofY(a)
 a.peak=a.eave+((a.name==='Casa'||a.name==='Cottage'?a.d*.38:a.w*.283)+.33)*a.scale
 a.second=floorY(a,2)
 return a
}
function verifyLot(base,val){
 if(!base||!val||!Number.isInteger(val.floors)||val.floors<1||val.floors>MAX_FLOORS||
    !Number.isInteger(val.terrace)||(val.terrace!==0&&(val.terrace<2||val.terrace>val.floors))||
    typeof val.raised!=='boolean'||(val.raised&&!base.bay))throw Error('楼层、露台或地基记录无效')
 return {floors:val.floors,terrace:val.terrace,raised:val.raised}
}
const pairId=(a,b)=>a<b?[a,b]:[b,a]
const same=(a,b)=>a[0]===b[0]&&a[1]===b[1]
export function passage(w,a,b){
 if(!a?.bay||!b?.bay||a===b)throw Error('请选择两栋不同的海上建筑')
 if(a.floors<2||b.floors<2)throw Error('连廊需要两栋至少两层的建筑')
 if(a.terrace===2||b.terrace===2)throw Error('二层露台占用了连廊入口')
 if(Math.abs(a.second-b.second)>.025)throw Error('二楼高度不同，请先调整台地或房型')
 const dx=b.ax-a.ax,dz=b.az-a.az,span=Math.abs(dx||dz)
 if((dx&&dz)||![2,3].includes(span))throw Error('请选择同排相邻或相隔一格的街屋')
 const u=Math.sign(dx),v=Math.sign(dz)
 if(span===3){
   for(let i=0;i<2;i++){
      const x=u?Math.min(a.ax,b.ax)+2:a.ax+i,z=v?Math.min(a.az,b.az)+2:a.az+i
      const t=w.port.tiles.get(key(x,z))
      if(t&&!t.dock)throw Error('连廊下方需要留出水面或栈桥')
   }
 }
 function end(h,s){
    const face=(Math.round((Math.atan2(u*s,v*s)-h.yaw)/quarter)+8)%4
    const half=h.scale*(face%2?h.w:h.d)/2
    return {face,x:u?h.x+s*u*half:h.lotX,z:v?h.z+s*v*half:h.lotZ}
 }
 const l=end(a,1),r=end(b,-1)
 return {a:a.id,b:b.id,l,r,x:(l.x+r.x)/2,z:(l.z+r.z)/2,y:(a.second+b.second)/2+.055,
    yaw:Math.atan2(u,v),length:Math.hypot(l.x-r.x,l.z-r.z)+.08}
}
export function layout(w,levels=emptyLevels()){
 const {lots,links}=levels
 if(!lots||typeof lots!=='object'||Array.isArray(lots)||!Array.isArray(links)||links.length>w.bases.size*2)throw Error('建筑方案格式不正确')
 const buildings=new Map(),walks=[]
 for(const id of Object.keys(lots))verifyLot(w.bases.get(id),lots[id])
 for(const [id,b] of w.bases)buildings.set(id,describe(b,Object.hasOwn(lots,id)?verifyLot(b,lots[id]):original(b)))
 for(const pair of links){
    if(!Array.isArray(pair)||pair.length!==2||pair.some(id=>typeof id!=='string'))throw Error('连廊端点无效')
    const a=buildings.get(pair[0]),b=buildings.get(pair[1]),span=passage(w,a,b)
    if(a.doors.has(span.l.face)||b.doors.has(span.r.face))throw Error('连廊入口重复')
    a.doors.set(span.l.face,span.l);b.doors.set(span.r.face,span.r);walks.push(span)
 }
 return {buildings,walks}
}
// Called only on live edits. For imported v1 files an absent override means
// "use the old model height", even if the model is a two-storey villa.
export function carryLevels(w,old,levels){
 const lots={}
 for(const [id,b] of w.bases){
    const prev=old.get(id)
    if(prev&&prev.name===b.name&&levels.lots[id])lots[id]=levels.lots[id]
    else if(prev&&prev.name!==b.name){
       lots[id]={floors:prev.floors,terrace:prev.terrace,raised:prev.raised}
    }else if(!prev&&b.name!=='Market')lots[id]={floors:1,terrace:0,raised:false}
 }
 return prune(w,{lots,links:levels.links})
}
function prune(w,{lots,links}){
 const {buildings}=layout(w,{lots,links:[]})
 return {lots,links:links.filter(([i,j])=>{
   try{passage(w,buildings.get(i),buildings.get(j));return true}catch{return false}
 })}
}
export function changeLevels(w,plan,levels,id,op,other){
 const b=plan.buildings.get(id)
 if(!b)throw Error('请选择可以改造的街屋')
 let {floors,terrace,raised}=b
 if(op==='link'){
    const pair=pairId(id,other)
    const removing=levels.links.some(e=>same(e,pair))
    if(!removing)passage(w,b,plan.buildings.get(other))
    const links=removing?levels.links.filter(e=>!same(e,pair)):[...levels.links,pair]
    const next={lots:levels.lots,links};layout(w,next)
    return next
 }
 if(op==='up'){
    if(floors>=MAX_FLOORS)throw Error('已到四层上限，可以换一栋街屋搭建')
    floors++
 }else if(op==='down'){
    if(floors===1)throw Error('已是底层，保留入口和地基')
    floors--;if(terrace>floors)terrace=0
 }else if(op==='terrace'){
    if(floors<2)throw Error('先加盖二楼，再布置露台')
    if(!terrace&&floors===2&&b.doors.size)throw Error('已有二楼连廊，请在三楼搭建露台')
    terrace=terrace?0:floors
 }else if(op==='raise'){
    if(!b.bay)throw Error('台地仅用于海上街屋和集市')
    raised=!raised
 }else throw Error('未知的搭建操作')
 const lots={...levels.lots,[id]:{floors,terrace,raised}}
 return prune(w,{lots,links:levels.links})
}

// A four-sided wave per floor. Resolve lower floors first, so adding the next
// one cannot reroll the details on an existing floor. A plain window is always
// an allowed fallback on a clear wall. Packed terrain voxels remain untouched.
const BLANK=1,WINDOW=2,BOX=4,BALCONY=8,DOOR=16
function surroundings(w,b,buildings){
 const faces=[]
 for(let face=0;face<4;face++){
    const [dx,dz]=direction(b.yaw+quarter*face)
    let obstruction=-Infinity,sea=false,street=false,near=false
    const across=new Set()
    for(let i=0;i<2;i++){
       const x=b.ax+(dx?dx>0?2:-1:i),z=b.az+(dz?dz>0?2:-1:i)
       const t=w.port.tiles.get(key(x,z))
       if(!t||t.boat){sea=true;continue}
       if(t.site)across.add('bay:'+key(t.site.x,t.site.z))
       if(t.core!=null){
          const c=w.p.cells[t.core],h=w.p.houses[c.house]
          if(h)across.add('core:'+key(h.x,h.z))
          if(h?.name==='Market'||h?.name==='Lighthouse')obstruction=Math.max(obstruction,E(c.y)+5.72)
          obstruction=Math.max(obstruction,E(c.y))
          if(c.walk||c.plaza)street=true
       }else if(t.dock||t.original)street=true
    }
    for(const id of across){
       const n=buildings.get(id);if(!n)continue
       const r=(face%2?b.w:b.d)*b.scale/2
       const other=(Math.abs((n.yaw-b.yaw)/quarter+face)%2>.5?n.w:n.d)*n.scale/2
       const gap=Math.abs((b.x-n.x)*dx+(b.z-n.z)*dz)-r-other
       if(gap<3.75)near=true
       if(gap<2.45)obstruction=Math.max(obstruction,n.eave)
    }
    faces.push({obstruction,near,sea,street})
 }
 return faces
}
function collapse(b,faces,seed){
 const wall=[]
 for(let f=1;f<=b.floors;f++){
    const low=floorY(b,f),masks=faces.map(({obstruction,near},face)=>{
       if(f===1&&face===0)return DOOR
       if((f===2&&b.doors.has(face))||(f===b.terrace&&face===0))return DOOR
       if(obstruction>low+1.16*b.scale)return BLANK
       let m=WINDOW|BOX
       if(f>1&&!near&&!(face%2&&b.terrace&&f>=b.terrace))m|=BALCONY
       if(f>1&&wall[f-2][face]===BALCONY)m&=~BALCONY
       if(f>1&&wall[f-2][face]===BOX)m&=~BOX
       return m
    })
    while(true){
       let best=Infinity,j=-1,options,total
       for(let i=0;i<4;i++){
          const mask=masks[i];if(!(mask&(mask-1)))continue
          const {sea,street}=faces[i]
          const candidates=[[WINDOW,i===0?2.2:5],[BOX,street?4:2.5],[BALCONY,i===0&&b.name==='Casa'?15:sea?7:i===0?4:1]]
             .filter(([v])=>mask&v)
          const sum=candidates.reduce((s,[,v])=>s+v,0)
          const entropy=Math.log(sum)-candidates.reduce((s,[,v])=>s+v*Math.log(v),0)/sum
          if(entropy<best){j=i;best=entropy;options=candidates;total=sum}
       }
       if(j<0)break
       let r=noise(seed,b.ax,b.az,109+f*17+j)*total
       masks[j]=options.find(([,v])=>(r-=v)<0)?.[0]??WINDOW
       if(masks[j]===BALCONY){
          for(let k=0;k<4;k++)if(k!==j)masks[k]&=~BALCONY
       }
    }
    wall.push(masks)
 }
 return wall
}

export function crossSection(b,f){
 const inset=b.terrace&&f>=b.terrace?1.78:0
 const [dx,dz]=direction(b.yaw)
 return {x:b.x-dx*inset*b.scale/2,z:b.z-dz*inset*b.scale/2,
    w:b.w,d:b.d-inset,y:floorY(b,f),inset}
}
function pieces(b,faces,seed){
 const wall=collapse(b,faces,seed),items=[],s=b.scale
 function add(name,part,f,x,y,z,yaw=b.yaw,scale=s,stretch){
    const it={name,part,floor:f,buildingKey:b.id,cell:b.cell,port:b.port,stamp:b.stamp,
      x,y,z,yaw,scale,category:1}
    if(stretch)it.stretch=stretch
    items.push(it)
    return it
 }
 const [ex,ez]=direction(b.yaw)
 if(b.raised){
    add('StonePlinth','foundation',0,b.x,b.y-2,b.z,b.yaw,1)
    const shift=b.name==='Market'?b.w*.259*s:0
    if(shift)add('StallDeck','landing',0,b.x+ex*2.786-ez*.96,b.y,b.z+ez*2.786+ex*.96,b.yaw,1)
    add('QuayStair','foundation',0,b.x+ex*3.235+ez*shift,b.y-2,b.z+ez*3.235-ex*shift,b.yaw,1,[.94,1,.925])
 }
 for(let f=1;f<=b.floors;f++){
    const {x,y,z,d,w}=crossSection(b,f)
    add(b.name+(f===1?'Foot':'Storey'),f===1?'base':'storey',f,x,y,z,b.yaw,s,[1,1,d/b.d])
    if(f===b.terrace){
       add('SkyGarden','garden',f,b.x+ex*b.d*s/2,y,b.z+ez*b.d*s/2,b.yaw,s,[b.w/5.8,1,1])
    }
    for(let side=0;side<4;side++){
       const type=wall[f-1][side]
       if(type===BLANK||f===1&&side===0)continue
       const yaw=b.yaw+quarter*side,[dx,dz]=direction(yaw)
       const length=side%2?d:w,depth=side%2?w:d
       const cx=x+dx*depth*s/2,cz=z+dz*depth*s/2
       if(type===DOOR){
          const p=f===2?b.doors.get(side):null
          add('UpperDoor','opening',f,p?.x??cx,y+(p ? .055 : .12)*s,p?.z??cz,yaw)
          continue
       }
       const count=length<3.9?1:2,sz=side===0?1.04:side===2?.92:.86
       const selected=noise(seed,b.ax,b.az,f*8+side)>.5?1:0
       for(let k=0;k<count;k++){
          const u=count===1?0:(k-.5)*length*.492*s
          const xx=cx+dz*u,zz=cz-dx*u,wy=y+(f===1?1.55:1.31)*s
          if(type===BALCONY&&k===selected){
             add('UpperDoor','opening',f,xx,y+.12*s,zz,yaw,s*.94)
             add('SeaBalcony','balcony',f,xx,y+.144*s,zz,yaw)
          }else{
             add('Window','window',f,xx,wy,zz,yaw,s*sz)
             if(type===BOX&&(k===selected||count===1))add('SillFlowers','flowers',f,xx,wy,zz,yaw,s*sz)
          }
       }
    }
 }
 const cap=crossSection(b,b.floors)
 add(b.name+'Cap','roof',b.floors,cap.x,b.eave,cap.z,b.yaw,s,[1,1,cap.d/b.d])
 return {items,wall}
}

export function assemble(w,levels,previous=null){
 const plan=layout(w,levels),changed=new Set(),items=[],cache=new Map()
 for(const b of plan.buildings.values()){
    const faces=surroundings(w,b,plan.buildings)
    const signature=JSON.stringify([b.name,b.floors,b.terrace,b.y,faces,[...b.doors]])
    let record=previous?.cache.get(b.id)
    if(record?.signature!==signature){
       record={signature,...pieces(b,faces,w.p.seed)}
       changed.add(b.id)
    }
    cache.set(b.id,record)
    b.wall=record.wall;b.parts=record.items
    items.push(...record.items)
 }
 for(const walk of plan.walks){
    const a=plan.buildings.get(walk.a)
    items.push({name:'SkyWalk',part:'bridge',buildingKey:a.id,to:walk.b,floor:2,cell:a.cell,port:a.port,
       category:1,x:walk.x,y:walk.y,z:walk.z,yaw:walk.yaw,scale:1,stretch:[1,1,walk.length/4]})
 }
 return {...plan,cache,changed,items}
}
