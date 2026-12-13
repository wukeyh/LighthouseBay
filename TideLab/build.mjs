import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {gzipSync} from 'node:zlib'
import {build} from 'esbuild'
const base=path.dirname(fileURLToPath(import.meta.url))
process.chdir(base)
const read=f=>fs.readFileSync(f,'utf8')
const glb=gzipSync(fs.readFileSync('Models/BayKit.glb'),{level:8}).toString('base64')
const stacks=gzipSync(fs.readFileSync('Models/StackKit.glb'),{level:8}).toString('base64')
const res=await build({absWorkingDir:base,entryPoints:['Src/app.mjs'],bundle:true,write:false,target:'es2022',format:'iife',legalComments:'inline',minify:true,define:{__KIT__:JSON.stringify(glb),__STACK_KIT__:JSON.stringify(stacks),__CLIFF_WALK__:read('Examples/CliffWalk.json')}})
const template=read('Src/shell.html'),css=read('Src/style.css')+'\n'+read('Src/play.css')
const out=template.replace('/*style*/',()=>css).replace('/*application*/',()=>res.outputFiles[0].text.replace(/<\/script/gi,'<\\/script'))
const credits='<!--\n'+read('THREE-LICENSE.txt')+'\n'+read('FFLATE-LICENSE.txt')+'\n-->\n'
// A file preview or ZIP viewer may extract only the clicked HTML file.
const standalone=out.replace('</html>',credits+'</html>').replaceAll('\r\n','\n')
for(const [file,html] of [
   ['TideLab.html',standalone],
   ['Examples/CliffWalk.html',standalone.replace('<body>','<body data-demo="cliffwalk">')
      .replace('<title>灯塔湾 · 自由搭建</title>','<title>灯塔湾 · 立体街区</title>')]
]){
   fs.writeFileSync(file,html)
   console.log(file,Buffer.byteLength(html),'bytes')
}
