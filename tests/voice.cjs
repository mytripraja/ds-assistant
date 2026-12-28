const fs=require('node:fs'),assert=require('node:assert/strict')
let heard=false,scheduled
const localStorage={removeItem(k){delete this[k]},mealAlerts:'on'},elements={},document={querySelector:s=>elements[s]??={},addEventListener(){}},window={},confirm=()=>true
let alert=s=>{throw Error(s)}
global.Phone={pending:()=>'',hear:()=>{heard=true},cancel(){},mealSchedule:s=>{scheduled=JSON.parse(s)},microphone:()=>true,notifications:()=>true,speakText(){}}
const source=['runtime','cloud','design','vault','desk','vehicle','phone','laptop','connect','actions','app'].map(x=>fs.readFileSync('dist/'+x+'.js','utf8')).join('\n')
eval(source+'\nDSRuntime={...DSRuntime,review:async()=>true};\n'+`;(async()=>{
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
async function typeChat(value){
 Object.assign($('#chatInput'),{value,dataset:{}})
 await askBrain()
 return turns.at(-1).content
}
assert.match(await typeChat('tomorow i want to go to panchate office'),/What time should I/)
assert.match(await typeChat('tomorrow i want to go to panchate office'),/What time should I/)
assert.match(await typeChat('what is my tomorow task'),/go to panchate office/)
assert.match(await typeChat('I need to call John tomorrow at 3 pm'),/15:00/)
const taskCount=group('Task').length
for(const query of ['tomorrow I want to go to school?', 'I will call John tomorrow if possible','I want to know the weather tomorrow'])scheduleRequest(query)
assert.equal(group('Task').length,taskCount)
const visit='in tomorrow task add i want to visit panchaite office'
assert.match(await typeChat(visit),/What time should I/)
assert.match(await typeChat(visit),/What time should I/)
const tomorrow=offsetDate(day,1)
data=[];locked=true
await $('#unlock').onsubmit(e)
await queue
go('Tasks')
assert.match($('main').innerHTML,/visit panchaite office/)
assert.equal(group('Task').filter(t=>t.title==='visit panchaite office'&&t.date===tomorrow).length,1)
go('Chat')
assert.match(await typeChat('what is my tomorrow task'),/go to panchate office/)
assert.match(await typeChat('hi what is my tomorrow plan'),/visit panchaite office/)
assert.match(await typeChat("What's my plan for tomorrow?"),/visit panchaite office/)
assert.doesNotMatch(await typeChat("Show my plan for today"),/visit panchaite office/)
assert.match(await typeChat('Move my tasks to Friday'),/No task changed/)
assert.match(await typeChat('“What is my tomorrow task?”'),/Tomorrow you plan to visit panchaite office/)
assert.match(await typeChat('10'),/AM or PM/)
assert.match(await typeChat('10 am'),/10:00/)
assert.equal(group('Task').find(x=>x.title==='visit panchaite office').time,'10:00')
const previousStorage=localStorage.ds
localStorage.ds='other tab'
const oldAlert=alert
alert=()=>{}
assert.match(await typeChat('Tomorrow add a task to check storage'),/Save failed/)
assert(!group('Task').some(x=>x.title==='check storage'))
alert=oldAlert
localStorage.ds=previousStorage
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
