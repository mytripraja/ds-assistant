import fs from 'node:fs'
import path from 'node:path'
const out=process.argv[2]
if(!out||!path.isAbsolute(out)||!out.startsWith('/workspace/'))throw Error('Provide a new workspace output directory')
fs.mkdirSync(out+'/dist/server',{recursive:true})
fs.mkdirSync(out+'/dist/.openai',{recursive:true})
fs.cpSync('dist',out+'/dist/client',{recursive:true})
for(const dir of ['','dist/'])fs.cpSync('.openai',out+'/'+dir+'.openai',{recursive:true})
const embedded={}
for(const f of fs.readdirSync('dist')){
 if(!/\.(html|js|css|webmanifest)$/.test(f)||f==='speech-worker.js')continue
 embedded['/'+f]=[f.endsWith('.html')?'text/html;charset=utf-8':f.endsWith('.css')?'text/css':f.endsWith('.js')?'text/javascript':'application/manifest+json',fs.readFileSync('dist/'+f,'utf8')]
}
fs.writeFileSync(out+'/dist/server/index.js','const embedded='+JSON.stringify(embedded)+';\n'+fs.readFileSync('cloud/worker.mjs','utf8'))
