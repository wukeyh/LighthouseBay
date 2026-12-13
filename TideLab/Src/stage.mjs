/* Geometry shared by the live viewer, the Blender assembly and the exporter. */
import {noise,random,D,ports,CYPRESS,PINE,ROCK,FLOWER,bit,OPP} from './wfc.mjs'
export const LEVEL=2,CELL=4,FLOOR=.96
export const E=e=>FLOOR+LEVEL*e
const TAU=2*Math.PI,clamp=(v,a,b)=>Math.min(b,Math.max(a,v))
export function position(p,x,z){return [(x-(p.graph.n-1)/2)*CELL,(z-(p.graph.n-1)/2)*CELL]}
const walkSet={1:['End',2],2:['End',3],3:['Corner',0],4:['End',0],5:['Straight',0],6:['Corner',1],7:['Tee',1],8:['End',1],9:['Corner',3],10:['Straight',1],11:['Tee',0],12:['Corner',2],13:['Tee',3],14:['Tee',2],15:['Cross',0]}
const cliffCols=[0xe4cba5,0xe7ceac,0xe7d6bc,0xb6acaa,0xb9b6bd,0xc8bdb6,0xd3bfa8,0xcfbeb5,0xe9d6b7,0xddd1bd,0xf1d9b7,0xc4b6b3]
const grassCols=[0x9dc759,0xafd257,0xa7cb4e,0x92bf50,0xb2d75b,0xa1c947]
function mix(a,b,t){
  let c=0
  for(let q of [0,8,16])c|=Math.round(((a>>q)&255)*(1-t)+((b>>q)&255)*t)<<q
  return c
}
export function stage(p){
 const {cells,get,houses,seed,small,graph,entry,tower}=p,n=graph.n
 const items=[],surfaces=[],reefs=[],shade=[],route=[]
 const P=(x,z)=>position(p,x,z),R=(x,z,k)=>noise(seed,x,z,k)
 const cellColor=[]
 for(let c of cells)cellColor.push(c.plaza?0xe1ccac:c.beach?0xffdc91:grassCols[Math.floor(R(c.x,c.z,200)*grassCols.length)])
 const gridPoint=(u,v)=>{
   const xu=u/4,zv=v/4
   let wx=(xu-n/2)*CELL,wz=(zv-n/2)*CELL
   const hash1=R(u+1,v+1,80),hash2=R(u+1,v+1,81)
   let dx=0,dz=0,dist=0,protectedEdge=false
   if(u%4===0||v%4===0){
      let land=0,avgX=0,avgZ=0,over=false
      for(let du of [-.01,.01])for(let dv of [-.01,.01]){
         let a=get(Math.floor(xu+du),Math.floor(zv+dv))
         if(a?.ground){
            land++;avgX+=Math.sign(du);avgZ+=Math.sign(dv)
            if(a.plaza||a.house>=0||a.stair>=0||a.walk)protectedEdge=true
            if(a.beach)over=true
         }
      }
      if(land<4&&land){
        dx=avgX*(land===1?.38:land===3?.29:0)
        dz=avgZ*(land===1?.38:land===3?.29:0)
        dist=over?.6:.52
      }else dist=.23
   }else dist=.33
   if(protectedEdge){dist=0;dx=0;dz=0}
   return [wx+dx+(hash1-.5)*dist,wz+dz+(hash2-.5)*dist]
 }
 function point(c,i,k){
    let u=c.x*4+i,v=c.z*4+k,[x,z]=gridPoint(u,v)
    let beach=true,wet=false
    for(let du of [-.01,.01])for(let dv of [-.01,.01]){
       let a=get(Math.floor((u+du)/4),Math.floor((v+dv)/4))
       if(!a?.ground)wet=true
       if(a?.ground&&!a.beach)beach=false
    }
    let y=E(c.y)
    if(c.beach&&beach)y-=wet?1.14:clamp(.4+(k-1)*.123+.08*(R(u,v,36)-.5),.22,.89)
    return [x,y,z]
 }
 function coastColor(c,i,k){
    if(c.plaza)return 0xe6cda7
    if(c.beach)return mix(0xffe5a6,0xffda8c,R(c.x*4+i,c.z*4+k,101))
    if(c.house>=0)return 0xbbcc69
    let v=R(c.x*4+i,c.z*4+k,101)
    return mix(cellColor[c.i],v<.48?0xe1eb74:0x7ebd50,Math.abs(.5-v)*.36)
 }
 for(let c of cells){
    if(!c.ground)continue
    const [X,Z]=P(c.x,c.z),Y=E(c.y),rnd=random(seed+1013*c.i+1),range=(a,b)=>a+(b-a)*rnd()
    const pick=a=>a[Math.floor(rnd()*a.length)],surf={p:[],c:[],i:c.i}
    const add=(name,x,y,z,yaw=0,s=1,category=2,stretch=null)=>{
       const it={name,x:X+x,y:Y+y,z:Z+z,yaw,scale:s,category,cell:c.i}
       if(stretch)it.stretch=stretch
       items.push(it);return it
    }
    const tri=(a,b,d,h)=>{
       surf.p.push(...a,...b,...d)
       if(Array.isArray(h))surf.c.push(...h)
       else surf.c.push(h,h,h)
    }
    const quad=(a,b,d,e,h,l=h)=>{tri(a,b,d,h);tri(a,d,e,l)}
    const top=Array.from({length:5},(_,i)=>Array.from({length:5},(_,k)=>point(c,i,k)))
    for(let i=0;i<4;i++)for(let k=0;k<4;k++){
       const a=top[i][k],b=top[i][k+1],d=top[i+1][k+1],f=top[i+1][k]
       const v=[coastColor(c,i,k),coastColor(c,i,k+1),coastColor(c,i+1,k+1),coastColor(c,i+1,k)]
       quad(a,b,d,f,[v[0],v[1],v[2]],[v[0],v[2],v[3]])
    }
    const edge=(d,t)=>d===0?top[t][0]:d===1?top[4][t]:d===2?top[4-t][4]:top[0][4-t]
    for(let d=0;d<4;d++){
      const next=cells[c.near[d]],floor=next?.ground?E(next.y):-.82
      if(floor>=Y)continue
      const [dx,dz]=D[d],drop=Y-floor,wall=c.plaza||next?.walk||((c.house>=0||c.walk)&&next?.ground&&drop<=2.05)
      const quay=c.plaza&&!next?.ground
      const delta=wall?.052:.48
      if(quay)add('Quay',dx*2,.015,dz*2,(2-d)*Math.PI/2,1,0)
      const hasStep=next?.stair===OPP[d]
      const segment=(j)=>{
        const [x,h,z]=edge(d,j),ee=j===0||j===4
        const hx=(ee?0:range(.18,.91))*delta
        const l=ee?0:range(-.288,.292)
        const mid=[x+dx*hx+dz*l,h-drop*range(.36,.68),z+dz*hx-dx*l]
        let low=floor-.027
        if(next?.beach)low=-.57
        return [[x,h,z],[x+dx*.016,h-(wall?.09:range(.09,.235)),z+dz*.016],mid,[x,low,z]]
      }
      const line=Array.from({length:5},(_,j)=>segment(j))
      const col=()=>wall?pick([0xd5bf9e,0xe9d3b2,0xd4c3ae,0xe6cfae]):pick(cliffCols)
      for(let j=0;j<4;j++){
        let [a,b,f,g]=line[j],[a1,b1,f1,g1]=line[j+1]
        if(!next?.ground)reefs.push([a[0],a[2],1,c.beach?1:0])
        quad(a,a1,b1,b,c.beach?0xf5cd85:wall?0xd0bc9f:0x7fab3e)
        quad(b,b1,f1,f,col(),col());quad(f,f1,g1,g,col(),col())
      }
      if(wall&&next?.ground&&!hasStep&&!quay&&drop>=1.9){
         for(let j=0;j<Math.round(drop/2);j++)add('Quay',2.043*dx,-2*j,2.043*dz,(2-d)*Math.PI/2,1,0,[1,1.08,.68])
      }
      if(wall&&next?.ground&&c.stair<0&&next?.stair<0&&!c.plaza&&rnd()<.38){
          const tx=1.31*(rnd()>.5?1:-1),xx=dx*1.945+dz*tx,zz=dz*1.945-dx*tx
          if(c.house<0)add('Bougainvillea',xx,-.46,zz,range(0,TAU),.526)
      }
      if(!wall&&!c.beach&&c.stair<0){
        let tang=range(-.76,.76),r=range(.77,1.86)
        add('Cliff',1.988*dx,-.047,1.988*dz,(2-d)*Math.PI/2,1,0,[1,(drop-.06)/2.15,range(.54,1.1)])
        if(!next?.walk&&!hasStep&&(!next?.ground||next.house<0&&!next?.plaza)){
           let x=dx*2.62+dz*tang,z=dz*2.62-dx*tang,v=next?.ground?floor:-.173
           add('Rock'+Math.floor(rnd()*3),x,v-Y,z,range(0,TAU),r,0,[1,Math.min(1.45,drop*.48),1])
           if(!next?.ground)reefs.push([X+x,Z+z,r*.93,0])
        }
        if(rnd()<.5)add('Bush',dx*1.69+dz*tang,-.08,dz*1.69-dx*tang,rnd()*TAU,range(.47,.99))
      }
    }
    surfaces.push(surf)
    if(!c.walk&&!c.plaza&&!c.beach&&c.house<0)add('MeadowFlowers',0,.009,0,Math.floor(R(c.x,c.z,3)*4)*Math.PI/2,1)
    if(c.house>=0){
      const a=houses[c.house],t=a.name==='Lighthouse'
      if(c.x===a.x&&c.z===a.z){
          const dx=(a.cx-c.x)*4,dz=(a.cz-c.z)*4
          add(a.name,dx,.018,dz,a.turn*Math.PI/2,1,1)
          const door=a.name==='Market'?1.66:0
          const [hx,hz]=[X+dx,Z+dz]
          let angle=a.turn*Math.PI/2
          const gateX=dx+door*Math.cos(angle)+Math.sin(angle)*3.724
          const gateZ=dz-door*Math.sin(angle)+Math.cos(angle)*3.724
          add('Straight',gateX,.009,gateZ,angle,.872,0,[1,1,1.033])
          shade.push([hx,hz,Y,t?2.76:3.8])
          if(t){
             add('Bush',dx-2.46,0,dz+.96,.75,.847)
             add('Daisies',dx-2.61,.02,dz+1.74,.24,.91)
             add('Urn',dx+1.76,.01,dz+1.87,.24,1.27)
          }
      }
    }else if(c.stair>=0){
      add('Steps',0,0,0,-c.stair*Math.PI/2,1,0)
      for(let s of [-1,1]){
         add('Bush',1.682*s,0,.82,rnd()*TAU,.424)
         add('Daisies',1.61*s,.018,1.21,Math.PI*.5,.61)
      }
    }else if(c.plaza){
       add('Square',0,.006,0,0,1,0)
       if(c.decor==='SquareTree'){
          add('Well',0,.018,0,.72,1,1)
          add('Olive',0,.44,0,.86,.91)
          add('Bench',1.812,.056,.16,Math.PI*.5,.957)
       }
       if(c.x===11&&c.z===12){
          add('Barrel',1.387,.03,-.731,.42,.94)
          add('Crate',.795,.023,.388,.09,.83)
          add('Lantern',1.49,.031,1.44,0,1)
       }
    }else if(c.walk){
       const [name,q]=walkSet[c.walk]
       add(name,0,.001,0,-q*Math.PI/2,1,0)
       if(rnd()<.67)add('Daisies',1.44,.015,1.32,rnd()*TAU,.724)
       if(rnd()<.156&&!small)add('Lantern',-1.46,.04,-1.47,0,.92)
    }else if(c.beach){
       if(rnd()<.44)add('Rock0',-.1,-.89,.632,.47,.472,0)
    }else if(c.decor==='Fence'){
       add('Fence',-.1,-.02,1.69,.02,1)
       add('Daisies',.27,.024,1.32,.23,1.197)
    }else{
       let x=range(-.63,.63),z=range(-.601,.601),a=rnd()*TAU,scale=range(.76,1.175)
       let decor=c.decor||(c.tile===CYPRESS?'Cypress':c.tile===PINE?'Aleppo':c.tile===ROCK?'Rock'+Math.floor(rnd()*3):c.tile===FLOWER?pick(['Bush','Bush','Bougainvillea']):null)
       if(decor){
          if(decor==='Aleppo'){
             scale=c.decor?1.03:scale*.855
             if(c.z>6&&c.x<=5&&c.x>=3&&!small)scale*=.63
          }
          if(decor==='Cypress'&&c.z>7)scale*=.78
          add(decor,x,0,z,a,scale)
          shade.push([X+x,Z+z,Y,scale*(decor==='Aleppo'?1.838:.88)])
          if(decor==='Cypress'&&rnd()<.62)add('Cypress',x-1.04,0,z+.38,a,.64*scale)
          if(decor==='Aleppo'||decor==='Cypress')add('Bush',x+.29,0,z+.134,a,.69)
       }
       if(rnd()<.83)add(rnd()>.2?'Daisies':'Poppies',range(-1.2,1.2),.014,range(-1.3,1.3),rnd()*TAU,range(.714,1.32))
       if(rnd()<.44)add('Bush',range(-1.31,1.23),0,range(-1.14,1.31),rnd()*TAU,range(.39,.806))
    }
 }

 const front=get(...entry),[X,Z]=P(...entry)
 const sub=(name,x,y,z,yaw=0,s=1,category=1,cell=front.i)=>items.push({name,x:X+x,y,z:Z+z,yaw,scale:s,category,cell})
 if(!small){
   for(let j=0;j<2;j++)sub('Pier',0,FLOOR+.035,4+4*j)
   sub('PierCap',0,FLOOR+.035,10)
   sub('Crate',-1.77,FLOOR+.029,1.12,.125,.87,2)
   sub('Crate',-2.46,FLOOR+.03,1.306,.13,.639,2)
   sub('Barrel',1.766,FLOOR+.029,1.189,.21,1.03,2)
   sub('Boat',-4.16,.058,7.86,-.391,1.223,3)
   sub('Boat',4.227,.107,8.294,.515,1.1,3)
   // nudge shoals away from both hulls and the pier
   for(let j=0;j<24;j++){
     let a=j*.62+seed*.6,theta=.293*Math.sin(a)
     let x=30*Math.cos(a)+theta*2.8,z=24.65*Math.sin(a)+1+Math.sin(a*6)*2.6
     if(z>Z-2&&Math.abs(x-X)<10)continue
     if(get(Math.round(x/4+7.5),Math.round(z/4+7.5))?.ground)continue
     let s=.4+.86*R(j,j,16)
     sub('Rock'+j%3,x-X,-.349,z-Z,a,s,0)
     reefs.push([x,z,s,0])
   }
   for(let j=0;j<6;j++){
     let x=-10-j*2.35,z=23.15+Math.sin(j*1.2)*1.4
     let s=.54+1.04*R(j,44,20)
     sub('Rock'+j%3,x-X,-.54,z-Z,j,s,0)
     reefs.push([x,z,s,.5])
   }
   route.push([X,FLOOR+.185,Z+9.7],[X,FLOOR+.185,Z+2])
 }
 for(let i of p.path){
    let c=cells[i],[x,z]=P(c.x,c.z),y=E(c.y)+.164
    if(c.stair<0)route.push([x,y,z])
    else{
       let [dx,dz]=D[c.stair]
       route.push([x-2*dx,y+.165,z-2*dz],[x+dx*2,y+2.09,z+dz*2])
    }
 }
 const a=houses[0],[hx,hz]=P(a.cx,a.cz)
 route.push([hx,E(a.e)+.198,hz+2.93])
 return {items,surfaces,reefs,shade,route,small,seed,n}
}
