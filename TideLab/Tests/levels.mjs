import assert from 'node:assert/strict'
import fs from 'node:fs'
import {generate,changeBuilding,homes} from '../Src/wfc.mjs'
import {proposal,harbour} from '../Src/harbour.mjs'
import {world,assemble,changeLevels,layout,carryLevels,emptyLevels,HEIGHT,MAX_FLOORS} from '../Src/levels.mjs'

const report={scenes:0,buildings:0,changes:0,bridges:0,oldPlans:0,rejected:0}
const names=new Set(['catalog','stack-catalog'].flatMap(file=>JSON.parse(fs.readFileSync('Models/'+file+'.json')).map(a=>a.name)))
const invalid=fn=>{assert.throws(fn);report.rejected++}
const approx=(a,b)=>assert.ok(Math.abs(a-b)<.00001,a+' != '+b)
function inspect(b){
   const parts=k=>b.parts.filter(a=>a.part===k)
   assert.equal(parts('base').length,1)
   assert.equal(parts('storey').length,b.floors-1)
   assert.equal(parts('roof').length,1)
   assert.equal(parts('garden').length,Number(!!b.terrace))
   assert.equal(parts('foundation').length,b.raised?2:0)
   approx(parts('base')[0].y,b.y)
   approx(parts('roof')[0].y,b.y+(.30+b.floors*HEIGHT)*b.scale)
   for(const a of parts('storey'))approx(a.y,b.y+(.30+(a.floor-1)*HEIGHT)*b.scale)
   for(const a of b.parts){
      assert(names.has(a.name),a.name)
      assert([a.x,a.y,a.z,a.yaw,a.scale,...a.stretch||[]].every(Number.isFinite))
      assert(a.floor<=b.floors)
   }
   assert(b.wall.every(f=>f.every(t=>[1,2,4,8,16].includes(t))&&f.filter(t=>t===8).length<=1))
}
for(let i=0;i<32;i++)for(const small of [true,false]){
 const p=generate({seed:1864+487*i,density:4+i%6,small})
 const q=proposal(harbour(p),-30,31,'home')
 const actions=[{kind:'home',x:q.x,z:q.z}]
 const w=world(p,actions),before=p.tiles.slice(),path=p.path.slice()
 let state=carryLevels(w,new Map([...layout(w).buildings].filter(([,b])=>!b.bay)),emptyLevels()),plan=assemble(w,state)
 const change=(id,op)=>{
    const next=changeLevels(w,plan,state,id,op)
    const prior=plan.buildings.get(id),newPlan=assemble(w,next,plan),b=newPlan.buildings.get(id)
    if(op==='up')assert.deepEqual(b.wall.slice(0,-1),prior.wall)
    const far=[...plan.buildings.values()].filter(o=>Math.abs(o.ax-b.ax)>3||Math.abs(o.az-b.az)>3)
    for(const o of far)assert.equal(plan.cache.get(o.id),newPlan.cache.get(o.id))
    assert.deepEqual(newPlan.items,assemble(w,JSON.parse(JSON.stringify(next))).items)
    inspect(b);state=next;plan=newPlan;report.changes++
 }
 for(const [id,b] of plan.buildings){
    if(b.bay)assert.equal(b.floors,1)
    inspect(b)
    while(plan.buildings.get(id).floors<MAX_FLOORS)change(id,'up')
    invalid(()=>change(id,'up'))
    change(id,'terrace')
    if(b.bay){change(id,'raise');change(id,'raise')}else invalid(()=>change(id,'raise'))
    change(id,'down')
    assert.equal(plan.buildings.get(id).terrace,0)
    change(id,'terrace');change(id,'up')
    assert.equal(plan.buildings.get(id).terrace,3)
    while(plan.buildings.get(id).floors>1)change(id,'down')
    invalid(()=>change(id,'down'));invalid(()=>change(id,'terrace'))
    report.buildings++
 }
 const house=p.houses.find(a=>homes.includes(a.name))
 const changed=changeBuilding(p,{kind:'remodel',id:house.id,name:homes.find(n=>n!==house.name)})
 const newer=world(changed,actions)
 const kept=assemble(newer,carryLevels(newer,plan.buildings,state))
 assert.equal(kept.buildings.get('core:'+house.x+','+house.z).floors,1)
 assert.deepEqual(p.tiles,before);assert.deepEqual(p.path,path)
 report.scenes++
}
for(const name of ['LittlePort','Seafront','CliffWalk']){
 const s=JSON.parse(fs.readFileSync('Examples/'+name+'.json')),w=world(generate(s.options),s.bay)
 const plan=assemble(w,s.vertical||emptyLevels())
 for(const b of plan.buildings.values()){
    inspect(b)
    if(!s.vertical)assert.equal(b.floors,b.name==='Cottage'?1:2)
 }
 if(!s.vertical){report.oldPlans++;continue}
 const [first,second]=s.vertical.links[0]
 assert.equal(plan.walks.length,1)
 const bridge=plan.walks[0]
 for(const id of [first,second])assert.equal(plan.buildings.get(id).doors.size,1)
 approx(bridge.y,plan.buildings.get(first).second+.055)
 const remove=changeLevels(w,plan,s.vertical,second,'link',first)
 assert.equal(remove.links.length,0)
 const relink=changeLevels(w,assemble(w,remove),remove,first,'link',second)
 assert.deepEqual(relink.links,s.vertical.links)
 const raised=changeLevels(w,plan,relink,second,'raise')
 assert.equal(raised.links.length,0)
 invalid(()=>changeLevels(w,assemble(w,raised),raised,first,'link',second))
 let state=relink
 while(state.lots[second].floors>1)state=changeLevels(w,assemble(w,state),state,second,'down')
 assert.equal(state.links.length,0)
 invalid(()=>changeLevels(w,assemble(w,state),state,first,'link',second))
 for(const floors of [-1,0,5,1.25,'2',null])invalid(()=>layout(w,{lots:{[first]:{floors,terrace:0,raised:false}},links:[]}))
 invalid(()=>layout(w,{lots:{unknown:{floors:1,terrace:0,raised:false}},links:[]}))
 invalid(()=>layout(w,{lots:s.vertical.lots,links:[[first,second],[second,first]]}))
 invalid(()=>layout(w,{lots:s.vertical.lots,links:[[first,'core:7,9']]}))
 invalid(()=>layout(w,{lots:s.vertical.lots,links:[[first,first]]}))
 report.bridges++
}
fs.writeFileSync('Tests/levels-results.json',JSON.stringify(report,null,2)+'\n')
console.log(report)
