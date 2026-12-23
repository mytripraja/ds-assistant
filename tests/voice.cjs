const fs=require('node:fs'),assert=require('node:assert/strict')
let heard=false,scheduled
const localStorage={removeItem(k){delete this[k]},mealAlerts:'on'},elements={},document={querySelector:s=>elements[s]??={},addEventListener(){}},window={},alert=s=>{throw Error(s)},confirm=()=>true
global.Phone={pending:()=>'',hear:()=>{heard=true},cancel(){},mealSchedule:s=>{scheduled=JSON.parse(s)},microphone:()=>true,notifications:()=>true,speakText(){}}
const source=['cloud','design','vault','desk','vehicle','phone','laptop','connect','actions','app'].map(x=>fs.readFileSync('dist/'+x+'.js','utf8')).join('\n')
eval(source+'\n'+`;(async()=>{
assert.equal(cleanVoiceGreeting('Hey DS, a Wario. Can you hear me?'),'Hey DS, how are you? Can you hear me?')
for(const phrase of ['Hey DS, a Wario game','Hey DS, how are you?','A Wario. Can you hear me?'])assert.equal(cleanVoiceGreeting(phrase),phrase)
const e={preventDefault(){},target:[{value:'test-only-password'},{value:'test-only-password'}]}
e.target.querySelector=()=>({})
await $('#unlock').onsubmit(e)
go('Chat')
for(const command of ['I buy an dinner','one hundred and eighty rupees UPI']){
 heard=false
 Object.assign($('#chatInput'),{value:'',id:'chatInput',tagName:'TEXTAREA',style:{},isConnected:true,dispatchEvent(){}})
 await dictate('chatInput')
 assert(heard)
 window.dsHeard(command)
 await queue
}
assert.equal(group('Expense').length,1)
assert.equal(group('Expense')[0].amount,'180')
assert.equal(group('Expense')[0].method,'UPI')
assert.equal(scheduled[2].done,true)
assert.equal(scheduled[2].minutes,1200)
go('Today')
nativeVoice()
window.dsHeard('I bought lunch for two hundred rupees')
assert.equal(group('Expense')[0].amount,'200')
assert.equal(scheduled[1].done,true)
await queue
for(const input of ['hi what can you do','what are the thing you can manage','What can you manage?']){
 assert.match(personalAction(input),/tasks, notes and expenses/)
}
assert.match(personalAction('Add a task to call the supplier tomorrow'),/Task saved/)
assert.match(personalAction('Show my tasks for tomorrow'),/call the supplier/)
assert.match(personalAction('Note: Order packing boxes'),/Notepad/)
assert.match(personalAction('Show my notes'),/Order packing boxes/)
assert.match(personalAction('Review spending'),/recorded expenses/)
await queue
go('Chat')
let attempts=0
global.confirm=()=>true
api=async(path,method,body)=>{
 if(path==='status')return {ai:true}
 assert.equal(body.provider,'Gemini')
 assert.match(body.message,/English only/)
 if(++attempts===1)throw Object.assign(Error('Gemini service error (503). Retry later.'),{status:502})
 return {answer:'Recovered'}
}
await sendCloud('Explain rain','Gemini')
assert.equal(attempts,2)
assert.equal(turns.at(-1).content,'Recovered')
console.log('Voice bridge and reminders passed');process.exit()
})().catch(e=>{console.error(e);process.exit(1)})`)
