const assert=require('assert'),localStorage={removeItem(k){delete this[k]}},elements={},document={querySelector:s=>elements[s]??={},addEventListener(){}},window={},alert=s=>{throw Error(s)},confirm=()=>true,prompt=()=>'example-passphrase'
const fs=require('node:fs')
const source=['runtime','cloud','design','vault','desk','vehicle','phone','laptop','connect','actions','app'].map(x=>fs.readFileSync('dist/'+x+'.js','utf8')).join('\n')
eval(source+'\nDSRuntime={...DSRuntime,review:async()=>true};\n'+fs.readFileSync('tests/scenarios.txt','utf8'))
