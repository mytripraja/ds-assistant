const assert=require('node:assert/strict')
const fs=require('node:fs')
const cloudMode=false,googleOK=true,cloudAI=true,provider='Gemini',page='Chat',locked=false,chatBusy=false
let threadId='one',listener=null,turns=[],starts=0,stops=0,done
const window={},document={hidden:false,querySelector:()=>null,querySelectorAll:()=>[]}
const $=()=>({value:'',dataset:{phase:'ready'}})
const DSRuntime={review:async()=>true}
function render(){}
function startHandsFree(){listener={tapNow(){starts++},abort(){listener=null}}}
function askBrain(){return true}
eval(fs.readFileSync('dist/voice4.js','utf8')+`
;(async()=>{
 await startContinuous()
 nextVoiceTurn();nextVoiceTurn()
 assert.equal(starts,1)
 submitSpoken('First topic')
 assert.equal(voiceQuestion('First topic',provider),'First topic')
 sayDS=(text,callback)=>{done=callback}
 turns.push({role:'assistant',source:provider,content:'My answer'})
 voiceReply()
 nextVoiceTurn()
 assert.equal(starts,1)
 done()
 assert(voiceMode.session.next>Date.now())
 voiceMode.session.next=1
 voiceMode.ticket={}
 nextVoiceTurn()
 assert.equal(starts,1)
 voiceMode.ticket=null
 nextVoiceTurn()
 assert.equal(starts,2)
 assert.match(voiceQuestion('Why?',provider),/First topic/)
 assert.equal(voiceQuestion('Why?','Groq'),'Why?')
 threadId='two'
 assert.equal(voiceQuestion('Why?',provider),'Why?')
 threadId='one'
 voiceMode.session.until=0
 assert(!conversationLive())
 disableMode()
 await startContinuous()
 submitSpoken('End conversation.')
 assert.equal(voiceMode.on,false)
 assert.equal(listener,null)
 console.log('Continuous voice session checks passed')
})().catch(e=>{console.error(e);process.exitCode=1})
`)
