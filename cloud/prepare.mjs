import './runtime-build.mjs'
import {cp,writeFile,readFile} from 'node:fs/promises'
import {build} from 'esbuild'
await cp('dist','.web',{recursive:true})
await build({entryPoints:['cloud/login.mjs'],outfile:'.web/login.js',bundle:true,minify:true})
await build({entryPoints:['cloud/owner.mjs'],outfile:'.web/owner.js',format:'esm',bundle:true,minify:true})
await writeFile('.web/login.html',`<!doctype html><html lang=en><meta name=viewport content="width=device-width,initial-scale=1"><title>DS · Owner login</title><link rel=stylesheet href="/style.css"><body class=ownerLogin><main><small>DS ASSISTANT</small><h1>Connect your desk</h1><p>Sign in for cloud chat and sync. Unlock your local vault again after returning. Standard sign-in lasts up to one hour.</p><label><input type=checkbox id=trust> Keep me signed in on this private device until I sign out or Google requires verification. My vault still locks.</label><br><button disabled>Continue with Google</button> <a href="/">Back to DS</a><p><a href="/about">About DS</a> · <a href="/privacy">Privacy policy</a></p></main><script src="/login.js"></script></html>`)
await writeFile('.web/_headers','/*\n  X-Frame-Options: DENY\n  Referrer-Policy: no-referrer\n  X-Content-Type-Options: nosniff\n/calendar-refresh*\n  ! X-Frame-Options\n  Content-Security-Policy: frame-ancestors \'self\'\n')
await cp('speech-assets','.web/voice-v1',{recursive:true})

// Keep local inference in the source and standalone builds only.
const shell=await readFile('dist/index.html','utf8')
await writeFile('.web/index.html',shell.replace("default-src 'self';","default-src 'self'; frame-src 'self' https://deepusiva-business.pages.dev;").replace(/<script src=(?:vosk|engine)\.js><\/script>/g,''))
await import('./public.mjs')

// Refresh cached connection controls whenever their source changes.
import {createHash} from 'node:crypto'
const scripts=['style.css','runtime.js','phone.js','desk.js','vehicle.js','design.js','services.js','business.js','laptop.js','actions.js','cloud.js','connect.js','voice4.js','vault.js','app.js']
const hash=createHash('sha256')
for(const script of scripts)hash.update(await readFile('.web/'+script))
const revision=hash.digest('hex').slice(0,16)
for(const name of scripts)await cp('.web/'+name,'.web/'+revision+'-'+name)
for(const file of ['.web/index.html','.web/sw.js']){
 const source=await readFile(file,'utf8')
 await writeFile(file,scripts.reduce((html,name)=>html.replace(name,revision+'-'+name),source).replace(/ds-shell-v(\d+)/,'ds-shell-v$1-'+revision))
}

for(const file of ['ort.wasm.min.mjs','ort-wasm-simd-threaded.mjs','ort-wasm-simd-threaded.wasm'])
 await cp('node_modules/onnxruntime-web/dist/'+file,'.web/silero/'+file)
await cp('node_modules/@ricky0123/vad-web/dist/silero_vad_v5.onnx','.web/silero/silero_vad_v5.onnx')
for(const name of ['silero','onnx'])await cp('cloud/'+name+'-LICENSE.txt','.web/silero/'+name+'-LICENSE.txt')
await import('./ocr-build.mjs')
await cp('apps/business/files','.web/files',{recursive:true})
