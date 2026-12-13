import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {gzipSync} from 'node:zlib'
import {build} from 'esbuild'
const base=path.dirname(fileURLToPath(import.meta.url))
process.chdir(base)
const read=f=>fs.readFileSync(f,'utf8')
const glb=gzipSync(fs.readFileSync('Models/BayKit.glb'),{level:8}).toString('base64')
const res=await build({entryPoints:['Src/app.mjs'],bundle:true,write:false,target:'es2022',format:'iife',legalComments:'inline',minify:true,define:{__KIT__:JSON.stringify(glb)}})
const template=read('Src/shell.html'),css=read('Src/style.css')
const out=template.replace('/*style*/',()=>css).replace('/*application*/',()=>res.outputFiles[0].text.replace(/<\/script/gi,'<\\/script'))
const credits='<!--\n'+read('node_modules/three/LICENSE')+'\n'+read('FFLATE-LICENSE.txt')+'\n-->\n'
fs.writeFileSync('LighthouseBay.html',out.replace('</html>',credits+'</html>'))
fs.copyFileSync('node_modules/three/LICENSE','THREE-LICENSE.txt')
console.log('LighthouseBay.html',Buffer.byteLength(out),'bytes')
