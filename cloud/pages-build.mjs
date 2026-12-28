import './prepare.mjs'
import {cp,writeFile} from 'node:fs/promises'
await cp('.web','.pages',{recursive:true})
import {build} from 'esbuild'
await build({entryPoints:['cloud/pages.mjs'],bundle:true,format:'esm',outfile:'.pages/_worker.js'})
await writeFile('.pages/_routes.json',JSON.stringify({version:1,include:['/api/*'],exclude:[]}))
