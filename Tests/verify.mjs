import {generate,planIsland,solve,bit,localSolve,availableLots,changeBuilding,LOW,HIGH,AIR} from '../Src/wfc.mjs'
import {stage} from '../Src/stage.mjs'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
const assets=JSON.parse(fs.readFileSync('Models/catalog.json','utf8'))
const kit=new Set(assets.map(x=>x.name))
const digest=x=>createHash('sha256').update(x).digest('hex')
const range=Number(process.argv[2]||128)
const report={tests:[],count:0,checks:0,connected:0,errors:[],stairs:new Set(),islands:new Set(),retries:0,backtracks:0,milliseconds:[]}
function replay(p){
 const predicted=p.masks.slice()
 for(const [i,b,a] of p.rootChanges){assert.equal(predicted[i],b);predicted[i]=a}
 assert.deepEqual(predicted,p.root)
 for(const log of p.events){
    for(const [i,b,a] of log.changes){assert.equal(predicted[i],b);predicted[i]=a}
 }
 for(let i=0;i<p.tiles.length;i++)assert.equal(predicted[i],bit(p.tiles[i]))
}
function testCase(opts,heavy){
 let t=performance.now()
 const p=generate(opts)
 const dt=performance.now()-t
 report.milliseconds.push(dt)
 report.checks+=p.check.arcs
 assert.equal(p.check.roads,p.check.reachable)
 assert.equal(p.check.steps,opts.small?2:4)
 assert.equal(p.houses.length,opts.small?2:opts.density)
 const path=p.path.map(i=>[p.cells[i].x,p.cells[i].z,p.cells[i].y])
 report.stairs.add(JSON.stringify(path));report.islands.add(digest(p.tiles))
 for(let i=0;i<p.tiles.length;i++){
   const t=p.tiles[i]
   if(t>=LOW&&t<HIGH){assert.equal(p.tiles[p.graph.neighbors[i][4]],t+4)}
   if(t>=HIGH){assert.equal(p.tiles[p.graph.neighbors[i][5]],t-4)}
 }
 for(let a of p.houses){
    const c=p.get(...a.entry)
    assert.ok(c.walk&&c.house<0)
    const doorX=a.cx+(a.name==='Market'?1.66/4:0)
    assert.ok(Math.hypot(doorX-c.x,a.cz-c.z)<1.65)
 }
 replay(p)
 for(const [i,links] of p.architecture.links.entries())for(const j of links)assert.notEqual(p.houses[i+2].name,p.houses[j+2].name)
 const repeat=generate(opts,{log:false})
 assert.deepEqual(p.houses,repeat.houses)
 assert.deepEqual(p.tiles,repeat.tiles)
 if(heavy){
    const s=stage(p)
    for(let it of s.items){
       assert(kit.has(it.name),'Missing '+it.name)
       assert([it.x,it.y,it.z,it.yaw,it.scale].every(Number.isFinite))
    }
    for(let a of s.surfaces){assert.equal(a.p.length,3*a.c.length);assert(a.p.every(Number.isFinite))}
    assert.equal(s.items.filter(it=>it.name==='Lighthouse').length,1)
    const lot=availableLots(p)[0]
    if(lot){
        const built=changeBuilding(p,{kind:'place',x:lot.x,z:lot.z,name:'Cottage'})
        assert.equal(built.houses.length,p.houses.length+1)
        assert.equal(built.check.buildings,p.houses.length+1)
        assert.ok(!availableLots(p,new Set(lot.cells)).some(b=>b.x===lot.x&&b.z===lot.z))
    }
    const center=p.cells.find(c=>c.ground&&!c.fixed&&!c.beach&&!c.walk)
    if(center){
       let next=localSolve(p,center.i,0,{[center.i]:center.tile===3?4:3},new Set(),2)
       for(let i=0;i<p.cells.length;i++)if(i!==center.i)assert.equal(next.cells[i].tile,p.cells[i].tile)
       const locked=localSolve(next,center.i,1,{},new Set([center.i]),3)
       assert.equal(locked.cells[center.i].tile,next.cells[center.i].tile)
    }
 }
 report.retries+=p.attempt;report.backtracks+=p.backtracks
 report.connected++
 if(heavy)report.tests.push({seed:p.seed,small:p.small,checksum:digest(p.tiles),steps:p.events.length,route:p.check,retry:p.attempt,ms:+dt.toFixed(3)})
}
for(let i=0;i<range;i++)for(let small of [false,true]){
 const opts={seed:i<3?[1864,1047,2439][i]:Math.imul(390467,i)%100000000,small,density:4+i%6,green:[.2,1,2,1.4][i%4],coast:[.3,1.55,1,.73][i%4],size:[.87,.94,1.1,1,.98][i%5]}
 report.count++
 try{testCase(opts,i<12||i%17===0)}catch(e){report.errors.push({opts,error:e.stack});if(report.errors.length<5)console.log(opts,e.stack)}
}
for(const s of ['islands','stairs'])report[s]=report[s].size
let times=report.milliseconds.sort((a,b)=>a-b)
report.milliseconds={median:+times[times.length>>1].toFixed(2),p95:+times[Math.floor(times.length*.95)].toFixed(2),max:+times.at(-1).toFixed(2)}
const broken=planIsland({seed:1864}),start=broken.get(...broken.entry)
broken.masks[broken.graph.index(start.x,start.z,start.e)]=bit(AIR)
assert.throws(()=>solve(broken),/固定条件不相容/)
report.rejectedBrokenRoute=true
fs.writeFileSync('Tests/generation.json',JSON.stringify(report,null,2))
console.log({...report,tests:report.tests.length,errors:report.errors.length})
if(report.errors.length)process.exitCode=1
