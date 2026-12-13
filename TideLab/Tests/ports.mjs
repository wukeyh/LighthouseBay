import assert from 'node:assert/strict'
import fs from 'node:fs'
import {generate,random} from '../Src/wfc.mjs'
import {harbour,proposal,validate,appendHarbour,group,key} from '../Src/harbour.mjs'
import {stage} from '../Src/stage.mjs'
const result={scenes:0,placements:0,remodels:0,validated:0,replays:0,maxConnected:0,errors:[]}
const catalog=new Set(JSON.parse(fs.readFileSync('Models/catalog.json')).map(o=>o.name))
for(let i=0;i<48;i++)for(let small of [true,false]){
   const seed=1864+i*2367,p=generate({seed,small,density:4+i%6}),rng=random(seed)
   try{
      const before=p.tiles.slice(),list=[]
      let s=harbour(p)
      for(let j=0;j<16;j++){
        const kind=['home','garden','market','home','pier'][j%5]
        let action
        if(j%6===4&&s.sites.length){
           const a=s.sites[Math.floor(rng()*s.sites.length)]
           action={kind:j===4?'home':'garden',x:a.x,z:a.z,replace:true}
           result.remodels++
        }else{
           for(let t=0;t<15&&!action;t++){
              const angle=rng()*Math.PI*2,r=(small?15:25)+rng()*30
              const a=proposal(s,r*Math.cos(angle),r*Math.sin(angle),kind)
              if(a)action={kind,x:a.x,z:a.z}
           }
           assert(action);result.placements++
        }
        list.push(action)
        const next=harbour(p,list)
        const summary=validate(next)
        result.maxConnected=Math.max(result.maxConnected,summary.connected)
        result.validated++
        for(const [k,o] of s.tiles){
           let a=next.tiles.get(k)
           if(o.site){
              assert.equal(a.site.id,o.site.id)
              if(!action.replace||o.site.x!==action.x||o.site.z!==action.z)assert.deepEqual(a.site.flora,o.site.flora)
           }else assert.deepEqual(a,o)
        }
        assert.deepEqual(p.tiles,before)
        s=next
      }
      const replay=harbour(p,JSON.parse(JSON.stringify(list)))
      assert.deepEqual(replay.sites,s.sites);assert.deepEqual(replay.docks,s.docks)
      result.replays++
      const shape=stage(p);appendHarbour(shape,p,s)
      assert(shape.items.every(item=>catalog.has(item.name)&&[item.x,item.y,item.z,item.scale,item.yaw].every(Number.isFinite)))
      assert(shape.surfaces.every(a=>a.p.length===a.c.length*3&&a.p.every(Number.isFinite)))
      assert.throws(()=>harbour(p,[{kind:'home',x:-120,z:1}]))
      result.scenes++
   }catch(e){result.errors.push({seed,small,message:e.stack});console.error(result.errors[0]);break}
}
fs.writeFileSync('Tests/ports-results.json',JSON.stringify(result,null,2))
console.log(result)
assert.equal(result.errors.length,0)
