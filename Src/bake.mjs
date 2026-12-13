import fs from 'node:fs'
import {generate,moduleTable} from './wfc.mjs'
import {stage} from './stage.mjs'
fs.writeFileSync('Models/Rules.json',JSON.stringify({
 axes:['N(-z)','E(+x)','S(+z)','W(-x)','Up(+y)','Down(-y)'],
 units:'metres',step:[4,2,4],doorWidth:2,
 note:'A bit in sockets means there is an open road port at the corresponding side. Neighbors is a six-element list of allowed adjacent tile ids. Paired stair ids 23..26 and 27..30 share XZ and differ in elevation by 2m.',
 modules:moduleTable
},null,2))
fs.mkdirSync('Examples',{recursive:true})
fs.mkdirSync('Tests/work',{recursive:true})
for(let [name,seed,small,density] of [['Harbour',1864,false,7],['Hillside',1865,true,7],['Sunrise',1047,false,8],['Inlet',2438,false,6],['Pines',7387,false,5]]){
   const options={seed,small,density,size:1,coast:1,green:1}
   if(name==='Pines'){options.green=1.72;options.size=1.05}
   if(name==='Inlet'){options.size=.9;options.coast=1.48}
   const p=generate(options)
   const display={format:'LighthouseBay-1',options,edits:[],locks:[],light:name==='Sunrise'?1:0,tiles:Array.from(p.tiles),buildings:p.houses,route:p.path,checks:p.check}
   fs.writeFileSync('Examples/'+name+'.json',JSON.stringify(display,null,1))
   if(name==='Harbour'||name==='Hillside'){
     const data=stage(p)
     fs.writeFileSync('Tests/work/'+name+'.json',JSON.stringify({...data,options,checks:p.check}))
   }
   console.log(name,seed,p.check.buildings,p.check.reachable)
}
