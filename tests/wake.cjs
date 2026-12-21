const vm=require('node:vm'),assert=require('node:assert/strict'),fs=require('node:fs')
const source=fs.readFileSync('dist/laptop.js','utf8')
let now=1000,reviewed=0,tones=0
const field={value:''},banner={replaceChildren(...nodes){this.nodes=nodes}}
const context=vm.createContext({
 locked:false,page:'Chat',chatBusy:false,window:{},listener:null,
 Date:{now:()=>now},setTimeout:()=>1,clearTimeout(){},stopAudio(){},resetIdle(){},
 document:{createElement:()=>({setAttribute(){}})},
 $:s=>s==='#micStatus'?banner:field,stripGreeting:s=>s,
 reviewDictation(){reviewed++},
 EnglishSpeech:class{
  start(){
   this.ctx={createOscillator:()=>({frequency:{},connect:()=>({connect(){}}),start(){tones++},stop(){}}),
    createGain:()=>({gain:{exponentialRampToValueAtTime(){}}})}
   this.setupBanner()
  }
  abort(){this.onend()}
 }
})
vm.runInContext(source.slice(source.indexOf('function wakeCommand'),source.indexOf('function phraseKey')),context)
context.listenForDS()
const mic=context.listener
mic.level(.03)
assert(banner.nodes[1].value>0)
mic.wakeText('background speech')
assert.equal(tones,0)
mic.wakeText('hey d s',true)
mic.wakeText('a these')
assert.equal(tones,1)
assert.equal(reviewed,0)
now+=2000
mic.wakeText('my day')
assert.equal(field.value,'my day')
assert.equal(reviewed,1)
assert.equal(context.listener,null)
field.value=''
context.listenForDS()
banner.nodes[2].onclick()
context.listener.wakeText('stop listening')
assert.equal(context.listener,null)
assert.equal(reviewed,1)
console.log('Wake tone, secondary recognition, draft review and cancellation passed')
