import {solve,bit,D,noise,ports,OPP} from './wfc.mjs'
import {position,FLOOR} from './stage.mjs'
export const dirs=D.slice(0,4),key=(x,z)=>x+','+z
export const center=(x,z)=>[x*4+2,z*4+2]
const inRange=(x,z)=>Math.min(x,z)>=-18&&Math.max(x,z)<18
export const group=(x,z)=>[[x,z],[x+1,z],[x,z+1],[x+1,z+1]]
const homes=['Cottage','Villa','Casa']
export const word={home:'街屋',garden:'花园',pier:'栈桥',market:'集市'}
const stamp=p=>Math.imul(p.x+73,6293)^Math.imul(p.z+92,11743)
function deckGrid(){
 const index=(x,z,y)=>x+4*z+16*y
 const coord=i=>[i%4,(i>>2)%4,i>>4]
 const neighbors=Array.from({length:32},(_,i)=>{
     let [x,z,y]=coord(i)
     return D.map(([dx,dz,dy])=>(x+dx<0||x+dx>3||z+dz<0||z+dz>3||y+dy<0||y+dy>1)?-1:index(x+dx,z+dz,y+dy))
 })
 return {n:4,h:2,size:32,index,coord,neighbors}
}
const graph=deckGrid()
// The four inner cells are the new quadrants. The outside ring is fixed by
// previously accepted neighbours. This is the same six-axis WFC as the island.
function detail(p,plot,tiles){
 const masks=new Int32Array(32).fill(bit(0)),{x,z,kind}=plot
 for(let i=0;i<16;i++){
   const u=i%4-1,v=(i>>2)-1,old=tiles.get(key(x+u,z+v))
   let m=bit(1)
   if(old?.site)m=bit(old.site.flora[x+u-old.site.x+2*(z+v-old.site.z)])
   if(u>=0&&v>=0&&u<2&&v<2){
      m=kind==='garden'?bit(4)|bit(5)|bit(6)|bit(7):bit(3)|bit(4)|bit(6)
      if(kind==='garden'&&u+2*v===plot.variant%4)m=bit(5)|bit(6)|bit(4)
      if(kind==='market')m=bit(3)|bit(4)
   }
   masks[i]=m
 }
 const out=solve({graph,masks,seed:p.seed^stamp(plot)^Math.imul(151,plot.variant),options:{green:1.55}})
 plot.flora=[5,6,9,10].map(i=>out.tiles[i])
 plot.choices=out.events.length
}
function baseIsland(p){
 const tiles=new Map(),gates=new Set(),docks=new Map()
 for(const c of p.cells)if(c.ground){
    const x=c.x-p.graph.n/2,z=c.z-p.graph.n/2,k=key(x,z)
    const gate=c.y===0&&c.stair<0&&(c.walk||c.plaza)&&!c.decor
    tiles.set(k,{x,z,core:c.i,gate})
    if(gate)gates.add(k)
 }
 if(!p.small){
   for(let z of [5,6]){
      const k=key(1,z);tiles.set(k,{x:1,z,gate:true,original:true});gates.add(k)
   }
   for(let x of [0,2])for(let z of [5,6,7])tiles.set(key(x,z),{x,z,boat:true})
 }
 return {tiles,gates,docks,sites:[],seed:p.seed,small:p.small,steps:0}
}
function free(s,x,z){return inRange(x,z)&&!s.tiles.has(key(x,z))}
function target(s,x,z,kind){
 const size=kind==='pier'?1:2
 const cells=size===1?[[x,z]]:group(x,z)
 if(cells.some(([u,v])=>!free(s,u,v)))return null
 // Breadth-first search starts on the four sides of the proposed lot.
 // The first occupied open road, walkway or built lot is the nearest link.
 const visited=new Set(cells.map(([u,v])=>key(u,v))),q=[]
 for(let d of [2,1,3,0]){
    let [dx,dz]=dirs[d]
    for(let i=0;i<size;i++){
       let u=dx?x+Number(dx>0)*(size-1):x+i
       let v=dz?z+Number(dz>0)*(size-1):z+i
       q.push({x:u+dx,z:v+dz,dir:d,exit:[u,v],prev:null})
    }
 }
 for(let i=0;i<q.length;i++){
    const n=q[i],k=key(n.x,n.z)
    if(!inRange(n.x,n.z)||visited.has(k))continue
    visited.add(k)
    if(s.gates.has(k)){
       let path=[]
       for(let a=n.prev;a;a=a.prev)path.push([a.x,a.z])
       if(size===1)path.push([x,z])
       return {x,z,kind,path,dir:n.dir,exit:n.exit,link:[n.x,n.z],cells}
    }
    if(s.tiles.has(k))continue
    for(let step of [0,1,3,2]){
       const [dx,dz]=dirs[(n.dir+step)%4]
       if(visited.has(key(n.x+dx,n.z+dz)))continue
       q.push({x:n.x+dx,z:n.z+dz,dir:n.dir,exit:n.exit,prev:n})
    }
 }
 return null
}
export function proposal(s,wx,wz,kind){
 const small=kind==='pier',xx=wx/4-(small?.5:1),zz=wz/4-(small?.5:1),x=Math.round(xx),z=Math.round(zz)
 if(!inRange(x,z))return null
 const options=[]
 for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){
   const r=Math.hypot(x+i-xx,z+j-zz)
   if(r<=1.63)options.push([x+i,z+j,r])
 }
 options.sort((a,b)=>a[2]-b[2])
 for(let [u,v] of options){const a=target(s,u,v,kind);if(a)return a}
 return null
}
function add(p,s,m){
 if(!Number.isInteger(m.x)||!Number.isInteger(m.z)||!inRange(m.x,m.z)||!Object.hasOwn(word,m.kind))throw Error('无效的海湾坐标')
 const k=key(m.x,m.z)
 if(m.replace){
    const old=s.tiles.get(k)?.site
    if(!old||m.kind==='pier'||old.x!==m.x||old.z!==m.z)throw Error('这里没有可改造的地块')
    old.variant=(old.variant+1)%12;old.kind=m.kind;old.last=s.steps+1
    const occupied=group(old.x,old.z).map(([x,z])=>key(x,z))
    for(const t of occupied)s.tiles.delete(t)
    detail(p,old,s.tiles)
    for(const t of occupied)s.tiles.set(t,{site:old,gate:true})
 }else{
    const a=target(s,m.x,m.z,m.kind)
    if(!a)throw Error('这处水面已被占用，或没有通向主岛的栈桥路线')
    if(m.kind!=='pier'){
       let variant=Math.floor(3*noise(p.seed,m.x,m.z,72))
       const close=s.sites.filter(o=>o.kind==='home'&&Math.hypot(o.x-a.x,o.z-a.z)<3.1)
       for(let j=0;j<2&&close.some(o=>o.variant%3===variant);j++)variant=(variant+1)%3
       const b={...a,id:s.sites.length,variant,last:s.steps+1}
       detail(p,b,s.tiles)
       s.sites.push(b)
       for(const [x,z] of a.cells){const t=key(x,z);s.tiles.set(t,{site:b,gate:true});s.gates.add(t)}
    }
    for(const [x,z] of a.path){
       const t=key(x,z),dock={x,z,gate:true,dock:true,last:s.steps+1}
       s.tiles.set(t,dock);s.docks.set(t,dock);s.gates.add(t)
    }
 }
 s.steps++
}
export function harbour(p,actions=[]){
 if(!Array.isArray(actions)||actions.length>1200)throw Error('海湾存档不完整')
 const s=baseIsland(p)
 for(const a of actions)add(p,s,a)
 return s
}
export function validate(s){
 const q=[],seen=new Set()
 for(const k of s.gates){const a=s.tiles.get(k);if(a.core!==undefined||a.original){seen.add(k);q.push([a.x,a.z])}}
 for(const [x,z] of q)for(const [dx,dz] of dirs){
   const k=key(x+dx,z+dz)
   if(s.gates.has(k)&&!seen.has(k)){seen.add(k);q.push([x+dx,z+dz])}
 }
 if(seen.size!==s.gates.size)throw Error('栈桥没有接上主岛')
 for(let a of s.sites)for(const [x,z] of a.cells)if(s.tiles.get(key(x,z))?.site!==a)throw Error('地块重叠')
 return {sites:s.sites.length,docks:s.docks.size,connected:seen.size}
}
export function siteName(b){return b.kind==='home'?homes[b.variant%3]:b.kind==='market'?'Market':'Garden'}
export function appendHarbour(shape,p,s){
 if(!s||!s.steps)return
 const {items,surfaces,reefs,shade}=shape
 // Clear only offshore rocks that now fall under a foundation or a new bridge.
 const occupied=(x,z)=>{let t=s.tiles.get(key(Math.floor(x/4),Math.floor(z/4)));return !!(t?.site||t?.dock)}
 shape.items=items.filter(a=>!(a.name.startsWith('Rock')&&a.y<.01&&occupied(a.x,a.z)))
 shape.reefs=reefs.filter(([x,z])=>!occupied(x,z))
 const base=p.get(...p.entry).i,Y=FLOOR+.056
 let id=0,batch=0
 const put=(name,x,y,z,yaw=0,scale=1,category=2,stretch=null)=>{
    const it={name,x,y,z,yaw,scale,category,cell:base,port:id,stamp:batch}
    if(stretch)it.stretch=stretch
    shape.items.push(it)
 }
 const edge=(x,z,dx,dz)=>s.tiles.get(key(x+dx,z+dz))
 for(let site of s.sites){
    const {x,z,kind,variant,dir}=site
    const X=(x+1)*4,Z=(z+1)*4,yaw=(2-dir)*Math.PI/2
    id=-2-site.id;batch=site.last
    const garden=kind==='garden',market=kind==='market'
    const surf={i:id,p:[],c:[],stamp:batch}
    const tri=(a,b,c,u,v=u,w=u)=>{surf.p.push(...a,...b,...c);surf.c.push(u,v,w)}
    const c0=garden?0xb0d85a:0xead2ad,c1=garden?0x96c14b:0xefd9b5
    const verts=[[-4,-4],[-4,4],[4,4],[4,-4]].map(([dx,dz])=>[X+dx,Y,Z+dz])
    tri(verts[0],verts[1],verts[2],c0,c1,c0);tri(verts[0],verts[2],verts[3],c0,c0,c1)
    for(let j=0;j<4;j++){
       let [a,b]=[verts[j],verts[(j+1)%4]],c=[b[0],-.82,b[2]],d=[a[0],-.82,a[2]]
       tri(a,b,c,0xc1afa0);tri(c,d,a,0xb2a49a)
    }
    surfaces.push(surf)
    for(let j=0;j<4;j++){
       const [cx,cz]=site.cells[j],[u,v]=center(cx,cz)
       const sx=Math.sign(u-X),sz=Math.sign(v-Z)
       put(garden?'MeadowFlowers':'Square',u,Y+.007,v,0,1,garden?2:0)
       for(let d=0;d<4;d++){
          const [dx,dz]=dirs[d],b=edge(cx,cz,dx,dz)
          if(b?.site||b?.original||b?.core!==undefined)continue
          const ex=u+2*dx,ez=v+2*dz,a=(2-d)*Math.PI/2
          put('Quay',ex,Y+.024,ez,a,1,0)
          if(b?.dock)continue
          for(let m=-2;m<=2;m++)shape.reefs.push([ex+dz*m,ez+dx*m,.47,.05])
          if(garden||((d+j+variant)%4===0)){
             put('Rock'+((d+j)%3),ex+.56*dx,-.339,ez+.56*dz,j*.62,.714,0)
             shape.reefs.push([ex+.56*dx,ez+.56*dz,.81,0])
          }
          if((j+d+variant)%3===1)put('Fence',ex-.21*dx,Y+.03,ez-.21*dz,a,.94)
          else if((j+variant)%3===0)put('Bougainvillea',ex-.24*dx,Y-.22,ez-.24*dz,a,.51)
       }
       const plant=site.flora[j],tx=X+sx*(garden?2.51:3.29),tz=Z+sz*(garden?2.44:3.22)
       if(garden){
         const name=plant===5?'Aleppo':plant===6?'Cypress':plant===7?'Rock0':(j===variant%4?'Aleppo':'Bush')
         put(name,tx,Y+.01,tz,variant*.71+j,.73+noise(p.seed,cx,cz)*.36,1)
         put('Bush',tx-sx*.51,Y,tz-sz*.51,j,.68)
         put(j%2?'Daisies':'Poppies',tx-sx*.92,Y+.02,tz,j,1.26)
         shade.push([tx,tz,Y,1.42])
       }else{
         const name=(j===(variant+1)%4)?'Lantern':plant===6?'Cypress':plant===4?'Urn':'Bush'
         put(name,tx,Y+.036,tz,j,name==='Cypress'?.692:name==='Bush'?.59:.9)
       }
    }
    if(garden){
       put('Well',X,Y+.014,Z,.5,.93,1);put('Olive',X,Y+.416,Z,variant,.864,1)
       put('Bench',X+1.66,Y+.064,Z,Math.PI/2,.89)
       put('Lantern',X-1.34,Y+.02,Z+1.72,0,.817)
    }else{
       const [dx,dz]=dirs[dir],x0=X-dx*.238,z0=Z-dz*.238
       put(siteName(site),x0,Y+.04,z0,yaw,market?.776:.816,1)
       put(market?'BasketStand':'Urn',X+dx*2.972-dz*1.84,Y+.03,Z+dz*2.972+dx*1.84,yaw,market?.696:.868)
       if(market)put('Crate',X+dx*3.13+dz*1.96,Y+.069,Z+dz*3.13-dx*1.96,yaw,.81)
       shade.push([X,Z,Y,3.4])
    }
 }
 for(const [k,b] of s.docks){
    const {x,z}=b,[X,Z]=center(x,z)
    id=-10000-(x+18)-(z+18)*36;batch=b.last
    const join=dirs.map(([dx,dz])=>s.gates.has(key(x+dx,z+dz)))
    const ns=join[0]||join[2],ew=join[1]||join[3]
    if(ns&&ew){
       put('Square',X,Y+.039,Z,0,1,0)
       for(let d=0;d<4;d++){
          const [dx,dz]=dirs[d]
          put('Quay',X+dx*1.929,Y+.039,Z+dz*1.929,(2-d)*Math.PI/2,1,0)
          if(!join[d]){
             for(let c=-2;c<=2;c++)shape.reefs.push([X+dx*2+dz*c,Z+dz*2+dx*c,.6,0])
             if((x+z+d)%2===0)put('Fence',X+dx*1.72,Y+.065,Z+dz*1.72,(2-d)*Math.PI/2,.83)
          }
       }
       put('Lantern',X-1.651,Y+.082,Z-1.637,0,.787)
    }else{
       put('Pier',X,FLOOR+.033,Z,ew?Math.PI/2:0,1,1)
       for(let d=0;d<4;d++)if(!join[d]&&!!(d%2)===ew){
          const [dx,dz]=dirs[d]
          put('PierCap',X+dx*1.91,FLOOR+.033,Z+dz*1.91,(2-d)*Math.PI/2,1,1)
       }
    }
 }
 return shape
}
