import {build} from 'esbuild'
await build({entryPoints:['apps/web/src/index.mjs'],outfile:'dist/runtime.js',bundle:true,format:'iife',globalName:'DSRuntime',target:'es2022',legalComments:'none'})
