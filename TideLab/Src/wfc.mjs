/* Lighthouse Bay • 3D tiled WFC. x/z = ground coordinates, y = half-storey.
   A column is encoded from the seabed up. Two paired voxels represent a stair:
   the foot has an incoming low port, the head has the opposite high port. */
export const D=[[0,-1,0],[1,0,0],[0,1,0],[-1,0,0],[0,0,1],[0,0,-1]], OPP=[2,3,0,1,5,4]
export const AIR=0,SEA=1,CORE=2,LAWN=3,FLOWER=4,PINE=5,CYPRESS=6,ROCK=7,LOW=23,HIGH=27;
export const bit=i=>1<<i, one=m=>m>0&&!(m&(m-1)), idOf=m=>31-Math.clz32(m)
export const list=m=>{const r=[];while(m){let a=m&-m;r.push(idOf(a));m^=a}return r}
export const pop=m=>{let n=0;while(m){n++;m&=m-1}return n}
export function random(seed){let v=seed|0;return ()=>{v=v+0x6D2B79F5|0;let t=Math.imul(v^v>>>15,1|v);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296}}
export function noise(seed,x,z,k=0){
  let a=(Math.imul(x+149,1103515245)^Math.imul(z+317,1597334677)^Math.imul(seed,1664525)^Math.imul(k+19,747796405))|0
  a=Math.imul(a^(a>>>16),0x45d9f3b);a=Math.imul(a^(a>>>16),0x45d9f3b)
  return ((a^a>>>16)>>>0)/4294967296
}
const dir=(p,q)=>D.findIndex(([x,z])=>p[0]+x===q[0]&&p[1]+z===q[1])
const names=['空气','海面','岩体','草地','花丛','伞松','柏树','礁岩']
const types=Array.from({length:31},(_,t)=>t)
export const ports=t=>t<8?0:t<LOW?t-7:t<HIGH?1<<((t-LOW+2)%4):1<<(t-HIGH)
export const isRoad=t=>t>=8&&t<LOW
export function label(t){
  if(t<8)return names[t]
  if(t>=LOW)return ['北','东','南','西'][(t-LOW)%4]+'向石阶'+(t<HIGH?'下端':'上端')
  let m=ports(t)
  return ['','路端',m===5||m===10?'直路':'转角','三岔路','十字路'][pop(m)]
}
function above(a,b){
  if(a===CORE)return b>=CORE&&b<HIGH
  if(a>=LOW&&a<HIGH)return b===a+4
  return b===AIR
}
export function accepts(a,b,d){
  if(d>3)return d===4?above(a,b):above(b,a)
  if(!!(ports(a)&bit(d))!==!!(ports(b)&bit(OPP[d])))return false
  if(a===PINE&&b===PINE)return false
  if(a===CYPRESS&&b===CYPRESS)return false
  if(a===ROCK&&b===ROCK)return false
  // keep branches and low flora off the inner side of high tree clusters
  return true
}
export const compat=types.map(a=>D.map((_,d)=>types.reduce((m,b)=>accepts(a,b,d)?m|bit(b):m,0)))
export const moduleTable=types.map(t=>({id:t,name:label(t),sockets:ports(t),neighbors:compat[t].map(list)}))
const allPaths=types.reduce((m,t)=>isRoad(t)?m|bit(t):m,0)
const allTurf=248
const memo=new Map()
function lattice(n,h){
 const key=n+'-'+h
 if(memo.has(key))return memo.get(key)
 const size=n*n*h,index=(x,z,y)=>x+z*n+y*n*n,coord=i=>[i%n,Math.floor(i/n)%n,Math.floor(i/n/n)]
 const neighbors=Array.from({length:size},(_,i)=>{
    const [x,z,y]=coord(i);return D.map(([dx,dz,dy])=>x+dx<0||x+dx>=n||z+dz<0||z+dz>=n||y+dy<0||y+dy>=h?-1:index(x+dx,z+dz,y+dy))
 })
 const r={n,h,size,index,coord,neighbors};memo.set(key,r);return r
}

/* Second layer of the tiled model. A 2 × 2 plot is a single supertile.
   Near neighbours discourage repeating an entire facade. Keep at most two
   incoming constraints per lot so that three variants always admit a colouring. */
export const homes=['Villa','Casa','Cottage'],homeLabel=['山墙白屋','阳台屋','坡顶平房']
function facadeWave(houses,seed){
  const rng=random(seed^0x54a29c0),log=[],h=houses.filter(o=>o.id>1)
  const links=h.map(()=>[]),domains=h.map(()=>7)
  const preferences=[[1.4,1.5,.52],[1.1,1.6,.76],[.64,.8,1.5],[1.38,1.24,.3],[1.15,.72,1.24],[.6,.69,1.75]]
  for(let a=0;a<h.length;a++){
    const near=[]
    for(let b=0;b<a;b++){
        let d=Math.hypot(h[a].cx-h[b].cx,h[a].cz-h[b].cz,(h[a].e-h[b].e)*.51)
        if(d<5.18)near.push([b,d])
    }
    for(let [b] of near.sort((a,b)=>a[1]-b[1]).slice(0,2)){links[a].push(b);links[b].push(a)}
  }
  const result={log,links,initial:domains.slice()}
  function search(){
    let j=-1,min=Infinity
    for(let i=0;i<h.length;i++)if(!one(domains[i])){
      const w=preferences[i%preferences.length],choices=list(domains[i])
      const sum=choices.reduce((s,t)=>s+w[t],0)
      const entropy=Math.log(sum)-choices.reduce((s,t)=>s+w[t]*Math.log(w[t]),0)/sum
      if(entropy<min){min=entropy;j=i}
    }
    if(j===-1)return true
    const before=domains.slice(),w=preferences[j%preferences.length],vals=list(domains[j])
    while(vals.length){
       let r=rng()*vals.reduce((s,t)=>s+w[t],0)
       const ix=vals.findIndex(t=>(r-=w[t])<0),chosen=vals.splice(ix<0?vals.length-1:ix,1)[0]
       const queue=[j],affected=[]
       domains[j]=bit(chosen)
       let invalid=false
       for(let i=0;i<queue.length&&!invalid;i++){
          const a=queue[i]
          for(const b of links[a])if(domains[b]&domains[a]){
             affected.push([b,domains[b],domains[b]&~domains[a]])
             domains[b]&=~domains[a]
             if(!domains[b]){invalid=true;break}
             if(one(domains[b]))queue.push(b)
          }
       }
       log.push({kind:'facade',lot:j,chosen,mask:before[j],entropy:min,after:domains.slice(),affected,changes:[],failed:invalid})
       if(!invalid&&search())return true
       for(let i=0;i<domains.length;i++)domains[i]=before[i]
       log.push({kind:'facadeRestore',lot:j,affected:[],after:domains.slice(),changes:[]})
    }
    return false
  }
  if(!search())throw Error('没有可用的住宅组合')
  for(let i=0;i<h.length;i++)h[i].name=homes[idOf(domains[i])]
  result.solution=domains.slice()
  return result
}

export function planIsland(options={}){
 const seed=options.seed??1864,small=options.small||false,n=small?6:16,h=small?4:6,rng=random(seed)
 const graph=lattice(n,h),{index}=graph
 const cells=Array.from({length:n*n},(_,i)=>({i,x:i%n,z:Math.floor(i/n),e:-1,ground:false,route:0,stair:-1,house:-1,plaza:false,beach:false}))
 const get=(x,z)=>x<0||z<0||x>=n||z>=n?null:cells[x+z*n]
 const lock=(c,y)=>{if(!c||y<0||y>h-2||c.fixed&&c.e!==y)throw Error('地块标高冲突 '+JSON.stringify(c)+' → '+y);c.fixed=true;c.ground=true;c.e=y;return c}
 const houses=[]
 const building=(name,x,z,e,dx,dz,turn,entry,essential=true)=>{
   const id=houses.length
   for(let u=x;u<x+2;u++)for(let v=z;v<z+2;v++){
      const a=lock(get(u,v),e)
      if(a.house>=0||a.route||a.stair>=0)throw Error('建筑重叠')
      a.house=id
   }
   houses.push({id,name,x,z,e,cx:x+.5+dx,cz:z+.5+dz,turn,entry,essential})
 }
 const road=(arr)=>{
   for(let j=0;j<arr.length;j++){
    const [x,z,e,up=-1]=arr[j],a=lock(get(x,z),e)
    if(a.house>=0)throw Error('道路穿过建筑')
    if(up>=0){a.stair=up;continue}
    for(let k of [j-1,j+1])if(arr[k]){
      let d=dir(arr[j],arr[k]);if(d<0)throw Error('路段中断')
      a.route|=bit(d)
    }
   }
 }
 const across=(p,q,z,e)=>Array.from({length:Math.abs(q-p)+1},(_,i)=>[p+i*Math.sign(q-p),z,e])
 const tower=small?[1,2]:[4,5],entry=small?[3,5]:[9,12]
 const turn=small?1+seed%3:5+seed%3,bend=seed%2===0?7:8
 const variation=options.variation??0
 const level=(options.density??7)-1
 if(small){
    building('Lighthouse',0,0,2,.29,.13,0,tower)
    building('Cottage',4,2,0,-.28,.14,0,[4,4])
    road([...across(3,turn,5,0),[turn,4,0,0],[turn,3,1,0],...across(turn,1,2,2)])
    road([[3,5,0],[4,5,0],[4,4,0]])
    for(let c of cells){
      if(c.fixed)continue
      if(c.z===5&&c.x!==3||c.x===5&&c.z<=1||c.x===0&&c.z>3)continue
      c.ground=true;c.e=c.z<=2?2:c.z===3?1:0
    }
    lock(get(2,1),2).decor='Aleppo'
 } else {
    building('Lighthouse',3,3,4,.28,.11,0,tower)
    road([...across(9,turn,11,0),[turn,10,0,0],[turn,9,1,0],
      ...(bend===7?[[turn,8,2,0]]:[]),...across(turn,4,bend,bend===7?3:2),
      ...(bend===8?[[4,7,2,0]]:[]),[4,6,3,0],[4,5,4]])
    road([[9,12,0],...across(9,12,11,0),[12,10,0,0],[12,9,1,0],...across(12,8,8,2),[8,7,2,0],[8,6,3],[8,5,3],[9,5,3]])
    road([[8,6,3],[7,6,3]])
    road([[12,8,2],[12,7,2]])

    building('Market',9,9,0,.005,.105,0,[10,11])
    building('Casa',6,4,3,.21,.083,0,[7,6])
    building('Villa',10,6,2,.25,.1,0,[11,8])
    if(level>=4)building('Cottage',9,3,3,-.23,.085,0,[9,5],false)
    if(level>=5){
      const useLeft=(turn===7||seed%5===3),anchor=useLeft?turn-2:turn+1
      if(useLeft)road([[turn,11,0],[turn-1,11,0]])
      building('Casa',anchor,9,0,useLeft?.23:-.23,.115,0,[useLeft?turn-1:turn+1,11],false)
    }
    if(level>=6)building('Cottage',13,7,2,-.1,.23,-1,[12,8],false)
    if(level>=7)building('Cottage',12,5,2,-.25,.05,0,[12,7],false)
    if(level>=8){
      road([[9,5,3],[10,5,3],[11,5,3]])
      building('Cottage',11,3,3,-.23,.1,0,[11,5],false)
    }
    for(let x=7;x<=11;x++)for(let z=11;z<=12;z++){const c=get(x,z);if(c.stair<0&&c.house===-1){lock(c,0);c.plaza=true}}
    lock(get(7,12),0).decor='SquareTree'
    lock(get(5,3),4).decor='Aleppo'
    lock(get(3,5),4).decor='Fence'
    let theta=rng()*6.28,ratio=options.size??1,rough=options.coast??1
    for(let c of cells){
      if(c.fixed)continue
      const {x,z}=c
      const dx=(x-7.28)/7.12,dz=(z-7.22)/6.47,az=Math.atan2(dz,dx)
      let r=Math.hypot(dx,dz)+rough*(.074*Math.sin(az*5+theta)+.049*Math.cos(az*8-theta)+(noise(seed,x,z)-.5)*.096)
      if(z>9&&x<7)r+=Math.max(0,1-Math.abs(x-4.79)/3.55)*(z-9)*.19
      if(r>ratio||z>=13&&x>=6&&x<=12||x===0&&z>10)continue
      let mound=4.44-.32*Math.hypot(x-3,z-4)-.36*Math.max(0,z-6)
      let ridge=3.44-.28*Math.hypot(x-10,z-4)-.31*Math.max(0,z-6)
      let val=Math.max(mound,ridge)+(noise(seed,x,z,4)-.5)*.7
      if(z>=10&&x>=5&&x<=13)val=0
      if(z===12||z>12)val=0
      if(x<=5&&z>=10)val-=.7
      if(x<=5&&z<=5&&x>=2&&z>=2)val=4
      if(x===4&&z===7&&bend===7)val=3
      c.ground=true;c.e=Math.max(0,Math.min(4,Math.round(val)))
      if(r>ratio-.1)c.e=Math.max(0,c.e-1)
      if(z>=10&&x>=2&&x<=6){c.e=0;c.beach=true}
    }
    // Remove detached land. The entire fixed plan is connected via foundations and paths.
    const first=get(...entry),visited=new Set([first]),q=[first]
    for(let c of q)for(let [dx,dz] of D.slice(0,4)){let p=get(c.x+dx,c.z+dz);if(p?.ground&&!visited.has(p)){visited.add(p);q.push(p)}}
    for(let c of cells)if(c.ground&&!visited.has(c)){if(c.fixed)throw Error('固定地块孤立');c.ground=false;c.e=-1}
 }
 const architecture=facadeWave(houses,seed+variation)
 for(const lot of options.plots||[]){
    const {x,z,e,turn,dx,dz,entry,name}=lot
    building(name,x,z,e,dx,dz,turn,entry,false)
    for(let a of [get(x,z),get(x+1,z),get(x,z+1),get(x+1,z+1)]){
      if(a.route||a.stair>=0||a.decor||a.beach)throw Error('地基范围内有受保护物件')
    }
 }
 for(let a of houses)if(a.id&&options.styles?.[a.id]){
    a.name=options.styles[a.id]
    if(!small&&a.turn===0&&a.id===1)a.cx=a.x+.72
 }
 for(let c of cells){
    c.near=D.slice(0,4).map(([dx,dz])=>get(c.x+dx,c.z+dz)?.i??-1)
    if(c.house>=0||c.plaza||c.stair>=0||c.route||c.decor)c.fixed=true
    if(c.ground&&c.near.some(j=>j<0||!cells[j].ground))c.coast=true
    if(c.ground&&!c.fixed&&!c.beach&&c.e>0&&!small&&noise(seed,c.x,c.z,41)<.35)c.flex=true
 }
 const masks=new Int32Array(graph.size)
 for(const c of cells){
    let {x,z,e}=c
    let allowed=allTurf
    if(c.beach||c.house>=0||c.decor||c.plaza)allowed=bit(LAWN)
    if(z>9&&x>1&&x<13&&!c.fixed)allowed&=~(bit(PINE)|bit(CYPRESS))
    if(c.route){
       allowed=0
       for(let k=1;k<=15;k++)if((k&c.route)===c.route)allowed|=bit(7+k)
    }
    if(!c.route&&!c.fixed&&!c.beach&&!c.flex&&c.near.some(j=>j>=0&&cells[j].route&&cells[j].e===e)){
        // A little lane may branch from a main street and join a nearby landing.
        let branches=0;for(let d=0;d<4;d++)if(cells[c.near[d]]?.route&&cells[c.near[d]].e===e)branches|=bit(d)
        for(let k=1;k<16;k++)if((k&branches)&&!(k&~branches)&&pop(k)>=2)allowed|=bit(7+k)
    }
    if(c.plaza&&!c.route&&!c.decor)allowed=bit(LAWN)|allPaths
    for(let y=0;y<h;y++){
       let m=bit(AIR)
       if(!c.ground)m=y===0?bit(SEA):bit(AIR)
       else if(c.stair>=0&&y===e+1)m=bit(HIGH+c.stair)
       else if(y<e)m=bit(CORE)
       else if(y===e)m=c.stair>=0?bit(LOW+c.stair):allowed
       if(c.flex&&y===e-1)m|=allowed
       if(c.flex&&y===e)m|=bit(AIR)
       for(let d=0;d<4;d++)if(c.near[d]<0)m&=compat[AIR][OPP[d]]
       masks[index(x,z,y)]=m
    }
 }
 return {seed,small,entry,tower,turn,bend,cells,houses,get,graph,masks,options,architecture}
}

function calcWeights(o) {
  const green=o.green??1,roads=o.lanes??1
  return types.map(t=>t<8?[1,1,1.12,4.3,3.7*green,1.14*green,2.08*green,1.36][t]:
    isRoad(t)?[0,1.4,2.1,1.24,1.02][pop(ports(t))]*roads:.96)
}
export function solve(plan,{rngSeed=plan.seed,maxBack=600,log=true}={}){
 const {masks,graph}=plan,{size,neighbors}=graph
 const w=calcWeights(plan.options),rnd=random(rngSeed),state=masks.slice()
 const entropyCache=new Map(),unionCache=new Map(),stack=[],trail=[],events=[]
 const entropy=(mask)=>{
    if(entropyCache.has(mask))return entropyCache.get(mask)
    let s=0,v=0
    for(let t of list(mask)){s+=w[t];v+=w[t]*Math.log(w[t])}
    const h=Math.log(s)-v/s
    entropyCache.set(mask,h);return h
 }
 function compatible(m,d){
    let key=m*6+d
    if(unionCache.has(key))return unionCache.get(key)
    let r=0
    while(m){let bit=m&-m;r|=compat[idOf(bit)][d];m^=bit}
    unionCache.set(key,r);return r
 }
 let backtracks=0,failure=-1
 function update(i,mask,src,d){
    trail.push([i,state[i],mask,src,d])
    state[i]=mask
    if(!mask)failure=i
 }
 function spread(q){
   for(let p=0;p<q.length;p++){
     let i=q[p]
     for(let d=0;d<6;d++){
       const j=neighbors[i][d]
       if(j<0)continue
       const m=state[j]&compatible(state[i],d)
       if(m!==state[j]){
          update(j,m,i,d)
          if(m===0)return false
          q.push(j)
       }
     }
   }
   return true
 }
 if(!spread(Array.from({length:size},(_,i)=>i)))throw Error('固定条件不相容 '+graph.coord(failure))
 let root=state.slice(),initialPruned=trail.length
 let rootChanges=log?trail.slice():[];trail.length=0
 while(true){
    let k=-1,best=Infinity
    for(let i=0;i<size;i++)if(!one(state[i])){
       let score=entropy(state[i])+1e-7*rnd()
       if(score<best){k=i;best=score}
    }
    if(k<0)break
    stack.push({index:k,mask:state[k],remaining:state[k],start:trail.length})
    for(;;){
       let f=stack.at(-1)
       if(!f)throw Error('已穷尽可行组合')
       if(!f.remaining){stack.pop();continue}
       let vals=list(f.remaining),r=rnd()*vals.reduce((s,t)=>s+w[t],0)
       let chosen=vals.find(t=>(r-=w[t])<0)??vals.at(-1)
       f.remaining&=~bit(chosen)
       update(f.index,bit(chosen),-1,-1)
       const ok=spread([f.index])
       if(log)events.push({kind:'select',cell:f.index,chosen,mask:f.mask,entropy:entropy(f.mask),changes:trail.slice(f.start),failed:!ok})
       if(ok)break
       if(++backtracks>maxBack)throw Error('达到回溯上限 '+graph.coord(failure))
       while(stack.length&&!stack.at(-1).remaining)stack.pop()
       if(!stack.length)throw Error('固定条件下无解')
       const back=stack.at(-1).start,changes=[]
       for(let j=trail.length-1;j>=back;j--){
          let [i,m,after,source,d]=trail[j]
          if(log)changes.push([i,after,m,source,d])
          state[i]=m
       }
       trail.length=back
       if(log)events.push({kind:'restore',cell:failure,changes})
    }
 }
 const tiles=Uint8Array.from(state,idOf)
 return {tiles,backtracks,events,root,rootChanges,initialPruned,weights:w}
}
export function verify(p){
 const {cells,graph,tiles,get,entry,tower,houses}=p,{coord,neighbors,index}=graph
 const fail=s=>{throw Error('Seed '+p.seed+' '+s)}
 let arcs=0
 for(let i=0;i<tiles.length;i++){
   let a=tiles[i]
   if((p.masks[i]&bit(a))===0)fail('违反初始条件 '+coord(i))
   for(let d=0;d<6;d++){
      const j=neighbors[i][d]
      if(j<0){if(d<4&&ports(a)&bit(d))fail('道路越界');continue}
      if(!accepts(a,tiles[j],d))fail('不兼容 '+coord(i)+' 与 '+coord(j))
      arcs++
   }
 }
 for(let c of cells){
    let top=-1,solid=true
    for(let y=0;y<graph.h;y++){
      let i=index(c.x,c.z,y),t=tiles[i]
      if(t!==AIR&&t!==SEA&&t!==CORE&&t<HIGH){if(!solid||top>=0)fail('支撑不连续');top=y;c.tile=t;c.voxel=i}
      if(t!==CORE)solid=false
    }
    if(c.ground!==(top>=0)||c.fixed&&c.e!==top)fail('地面高度错误')
    c.y=top;c.walk=c.ground?ports(c.tile):0
    if(c.stair>=0)c.walk|=bit(c.stair)
    if(c.route&&(c.walk&c.route)!==c.route)fail('缺少道路接口')
    if(c.house>=0&&(c.walk||c.y!==houses[c.house].e))fail('占地不平整')
 }
 const s=get(...entry),g=get(...tower)
 const prev=new Map([[s.i,-1]]),q=[s]
 for(let c of q)for(let d=0;d<4;d++)if(c.walk&bit(d)){
    let j=c.near[d],b=cells[j]
    if(!b||!(b.walk&bit(OPP[d]))||c.y+Number(c.stair===d)!==b.y+Number(b.stair===OPP[d]))fail('通行高度不匹配')
    if(!prev.has(j)){prev.set(j,c.i);q.push(b)}
 }
 if(!prev.has(g.i))fail('塔门不可达')
 for(const h of houses){
    const a=get(...h.entry)
    if(!prev.has(a.i)||a.stair>=0||a.y!==h.e||a.house>=0)fail('入口不可达 '+h.name)
 }
 const path=[]
 for(let i=g.i;i!==-1;i=prev.get(i))path.unshift(i)
 const seenRoad=cells.filter(c=>c.walk).length
 p.path=path
 p.check={arcs,reachable:prev.size,roads:seenRoad,buildings:houses.length,steps:path.filter(i=>cells[i].stair>=0).length,routeLength:(path.length-1)*4}
 if(prev.size<seenRoad)fail('孤立支路')
 return p
}
export function generate(options={},override={}){
 const p=planIsland(options)
 // All optional plaza paths lead to the planned street. Retry only a detached pair.
 for(let attempt=0;attempt<20;attempt++){
   let sol=solve(p,{rngSeed:(p.seed+(options.variation||0)*1229+attempt*4567)>>>0,...override})
   if(override.log!==false){
      for(let a of p.architecture.log){
         const h=p.houses[2+a.lot]
         sol.events.push({...a,cell:p.graph.index(h.x,h.z,h.e+1)})
         if(a.kind==='facadeRestore')sol.backtracks++
      }
   }
   try {return verify(Object.assign(p,sol,{attempt}))}catch(e){if(!e.message.includes('孤立支路')||attempt===19)throw e}
 }
}
export function availableLots(scene,locks=new Set()){
  const lots=[],get=scene.get
  if(scene.small)return lots
  for(let c of scene.cells){
     const {x,z}=c,cells=[c,get(x+1,z),get(x,z+1),get(x+1,z+1)]
     if(cells.some(o=>!o?.ground||o.fixed||o.walk||o.beach||locks.has(o.i)))continue
     const sides=[[x,z+2,0],[x+1,z+2,0],[x+2,z,1],[x+2,z+1,1],[x,z-1,2],[x+1,z-1,2],[x-1,z,-1],[x-1,z+1,-1]]
     let best=null,bestCost=Infinity
     for(let [u,v,turn] of sides){
        let a=get(u,v)
        if(!a?.walk||a.stair>=0||cells.some(o=>Math.abs(o.y-a.y)>1))continue
        let cost=cells.reduce((s,o)=>s+Math.abs(o.y-a.y),0)
        if(cost>=bestCost)continue
        bestCost=cost
        let dx=Math.abs(turn)===1?Math.sign(turn)*.101:Math.sign(u-x-.5)*.252
        let dz=Math.abs(turn)===1?Math.sign(v-z-.5)*.252:(turn===2?-.101:.101)
        best={x,z,turn,dx,dz,e:a.y,entry:[u,v],cells:cells.map(o=>o.i)}
     }
     if(best)lots.push(best)
  }
  return lots
}
export function changeBuilding(scene,act,locks=new Set()){
  if(!['Villa','Casa','Cottage'].includes(act.name))throw Error('未知建筑')
  const opt={...scene.options}
  let affected=[]
  if(act.kind==='place'){
    const lot=availableLots(scene,locks).find(b=>b.x===act.x&&b.z===act.z)
    if(!lot)throw Error('未找到合适的空地')
    affected=lot.cells
    opt.plots=[...(opt.plots||[]),{...lot,name:act.name}]
  }else if(act.kind==='remodel'){
    const a=scene.houses[act.id]
    if(!a||!homes.includes(a.name)||!Number.isInteger(act.id))throw Error('灯塔与主要商店保留原位')
    opt.styles={...opt.styles,[act.id]:act.name}
  }else throw Error('未知建筑指令')
  const p=planIsland(opt)
  for(let i=0;i<p.graph.size;i++){
     if(!affected.includes(i%p.cells.length))p.masks[i]=bit(scene.tiles[i])
  }
  const changed=verify(Object.assign(p,solve(p),{attempt:0}))
  // A facade edit never changes the voxel grid. Preserve only the genuine
  // earlier grid events so a player can still inspect how the streets formed.
  if(act.kind==='remodel'&&scene.events.length&&scene.tiles.every((t,i)=>t===changed.tiles[i])){
     changed.events=scene.events.filter(e=>!e.kind.startsWith('facade'))
     changed.root=scene.root;changed.rootChanges=scene.rootChanges;changed.masks=scene.masks
     changed.backtracks=changed.events.filter(e=>e.kind==='restore').length
     changed.gridReplay=true
  }
  return changed
}
export function localSolve(scene,center,radius,changes={},locks=new Set(),salt=1){
 let p=planIsland(scene.options)
 if(!Number.isInteger(center)||!p.cells[center])throw Error('未选择有效的岛屿格')
 let selected=p.cells[center],g=p.graph
 for(const c of p.cells){
    const old=scene.cells[c.i]
    let lock=locks.has(c.i)||!c.ground||c.fixed||Math.max(Math.abs(c.x-selected.x),Math.abs(c.z-selected.z))>radius
    for(let y=0;y<g.h;y++){
       let i=g.index(c.x,c.z,y)
       if(lock)p.masks[i]=bit(scene.tiles[i])
       else if(changes[c.i]!=null){
         if(old.walk)throw Error('这里有通行接口')
         if(y===old.y&&!(p.masks[i]&bit(changes[c.i])))throw Error('该位置不支持此部件')
         p.masks[i]=y<old.y?bit(CORE):y>old.y?bit(AIR):bit(changes[c.i])
       }
    }
 }
 return verify(Object.assign(p,solve(p,{rngSeed:(p.seed^Math.imul(76543,salt))>>>0}),{attempt:0}))
}
