import './prepare.mjs'
import {cp,copyFile,writeFile} from 'node:fs/promises'
await cp('.web','.pages',{recursive:true})
await copyFile('cloud/pages.mjs','.pages/_worker.js')
await writeFile('.pages/_routes.json',JSON.stringify({version:1,include:['/api/*'],exclude:[]}))
