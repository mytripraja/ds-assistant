// Local actions are driven only by user input. Generated text never enters this router.
let pendingPurchase=null,lastAction=null
const meals=[
 ['Dinner',/\bdinner\b|இரவு உணவு|டின்னர்|night saapadu/i],
 ['Lunch',/\blunch\b|மதிய உணவு|லஞ்ச்/i],
 ['Breakfast',/\bbreakfast\b|காலை உணவு|பிரேக்ஃபாஸ்ட்/i]
]
const unitWords='zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ')
const tensWords='- - twenty thirty forty fifty sixty seventy eighty ninety'.split(' ')
function amountWords(text){
 let n=0,total=0,found=false
 for(const w of text.toLowerCase().split(/[ -]+/)){
  if(unitWords.includes(w))n+=unitWords.indexOf(w)
  else if(tensWords.includes(w))n=(n>0&&n<10?n*100:n)+10*tensWords.indexOf(w)
  else if(w==='hundred'&&n)n*=100
  else if(w==='thousand'&&n){total+=1000*n;n=0}
  else if(w==='and'&&found)continue
  else if(found)break
  else continue
  found=true
 }
 return total+n
}
function paymentMethod(s){
 return /\b(upi|gpay|phonepe|paytm)\b/i.test(s)?'UPI':/\bcash\b/i.test(s)?'Cash':/\bcard\b/i.test(s)?'Card':'Other'
}
function mealAction(s){
 const clean=s.trim().replace(/[.!]+$/,'').replace(/^(?:hey|hi|hello) d\.? ?s[, ]+/i,'')
 if(/^cancel$/i.test(clean)&&pendingPurchase){pendingPurchase=null;return 'Price request cancelled. No expense added.'}
 if(/^undo(?: last(?: action)?)?$/i.test(clean)&&lastAction){
  const a=lastAction
  data=data.filter(x=>!a.ids.includes(x.id))
  if(a.routine){const x=record(a.routine);if(x)x.completed=a.before||''}
  pendingPurchase=lastAction=null;save();return 'Undone.'
 }
 if(pendingPurchase?.date!==day)pendingPurchase=null
 if(/\?|\b(?:not|never|didn.t|don.t|should|would|will|want|tomorrow|yesterday|if|plan|could|might|how|what|when|remind|need|going to)\b/i.test(clean))return null
 const meal=meals.find(([,rx])=>rx.test(clean))?.[0]
 const buy=/^(?:(?:today )?i(?: have| just)? )?(?:buy|bought|ordered|paid|spent|purchased|had to pay)\b/i.test(clean)||/(?:வாங்கினேன்|vanginen|vaanginen|selavu)/i.test(clean)
 const ate=/^(?:i(?: have| just)? )?(?:ate|had|finished|eaten|completed)\b/i.test(clean)||/(?:சாப்பிட்டேன்|sapten|saapten|சாப்டேன்|\bdone$)/i.test(clean)
 const follow=pendingPurchase&&!buy&&!ate&&/^(?:it was |it cost |the price is |₹|rs|inr|[0-9]|one |two |three |four |five |six |seven |eight |nine |ten |twenty |thirty |forty |fifty |sixty |seventy |eighty |ninety )/i.test(clean)
 if(!follow&&!buy&&!(meal&&ate))return null
 if(meals.filter(([,rx])=>rx.test(clean)).length>1)return 'Please tell me about one meal at a time.'
 const nums=clean.replace(/(\d),(?=\d)/g,'$1').match(/\d+(?:\.\d+)?/g)||[]
 if(nums.length>1||/-\s*\d/.test(clean)||nums.some(a=>/\.\d{3}/.test(a)))return 'I could not identify one price. Please give a single positive amount.'
 let amount=nums.length?Number(nums[0]):amountWords(clean)
 if(!follow&&buy&&/\b(?:buy|bought|ordered|purchased) (?:one|two|three|four|five|six|seven|eight|nine|\d+) [a-z]/i.test(clean)&&!/(?:rupees|₹|\brs\b|\binr\b)/i.test(clean))amount=0
 if(!Number.isFinite(amount)||amount>99999999||(!amount&&nums.length&&Number(nums[0])===0))return 'Enter a positive amount in rupees.'
 let method=paymentMethod(clean)
 const title=follow?pendingPurchase.title:meal||clean.replace(/^(?:today )?(?:i(?: have| just)? )?(?:buy|bought|ordered|paid|spent|purchased)\s*/i,'').replace(/(?:₹|rs\.?|inr)?\s*[\d,.]+/ig,'').replace(/\b(?:on|for|via|by|upi|cash|card|rupees|inr|gpay|phonepe|paytm)\b/ig,'').trim()
 if(!title||title.length>120)return 'Please include the item and amount, for example “I bought tea for ₹20”.'
 if(follow&&method==='Other')method=pendingPurchase.method
 if(follow&&!amount)return 'What was the price in rupees?'
 const paid=!!(follow||buy||amount&&/₹|\brs\b|rupees|\bfor\b|ரூபாய்/i.test(clean))
 if(paid&&amount&&lastAction?.signature===JSON.stringify([day,title,amount])&&Date.now()-lastAction.time<60000)return 'That expense was just recorded. I skipped the repeat.'
 let a={ids:[],time:Date.now()},result=[]
 if(meal&&!follow){
  let r=group('Routine').find(x=>x.title.toLowerCase()===meal.toLowerCase()&&forToday(x,day))
  if(!r){r=routineDefaults(day).find(x=>x.title===meal);data.unshift(r);a.ids.push(r.id)}
  else{a.routine=r.id;a.before=r.completed}
  r.completed=day
  result.push(meal+' marked done for today.')
 }
 if(paid&&amount){
  const x={kind:'Expense',date:day,title,method,amount:String(amount),id:crypto.randomUUID()}
  data.unshift(x);a.ids.push(x.id);a.signature=JSON.stringify([day,title,amount])
  result.push(money(amount)+' added to Expenses for '+title+' · '+method+'.')
  pendingPurchase=null
 }else if(paid){
  pendingPurchase={date:day,title,method}
  result.push('How much did you pay for '+title+'? Reply with the amount, for example “₹180 UPI”.')
 }
 if(a.ids.length||a.routine){lastAction=a;save()}
 return result.join(' ')
}
function personalAction(s){
 const note=s.match(/^(?:take a note|note|remember that)[: ]+(.+)/i)
 if(note){add({kind:'Memo',title:note[1],date:day});return 'Saved in Planner → Notepad.'}
 const task=s.match(/^remind me to (.+)/i)
 if(task){
  const w=readWhen(s),date=w.date||day
  add({kind:'Task',title:task[1],date,time:w.time||''})
  return 'Task saved for '+date+' '+(w.time||'')+'. Use Calendar for a reminder outside DS.'
 }
 if(/^(?:what did i spend today|today.s expenses|how much did i spend today)\??$/i.test(s))return 'Today’s expenses total '+money(total(group('Expense').filter(x=>x.date===day)))+'.'
 return mealAction(s)
}
function mobileControls(){
 if(typeof Phone==='undefined'||!Phone.microphone)return ''
 return '<div class=card><b>Voice and local alerts</b><p id=permissions>'+permissionLabel()+'</p>'+
 button('Request access','Phone.permissionsNow()')+button('Test notification','Phone.testAlert()')+button('App settings','Phone.appInfo()')+
 '<p>Daily meal alerts follow your Routines. Android may delay alerts. Open DS after restarting your phone.</p>'+
 button('Add daily meal alerts','enableMeals()')+button('Pause meal alerts','pauseMeals()')+'</div>'
}
function permissionLabel(){return 'Microphone '+(Phone.microphone()?'allowed':'off')+' · Notifications '+(Phone.notifications()?'allowed':'off')}
if(typeof Phone!=='undefined')window.permissionStatus=()=>{
 if($('#permissions'))$('#permissions').textContent=permissionLabel()
 if(!locked)syncMeals()
}
function syncMeals(){
 if(typeof Phone==='undefined'||!Phone.mealSchedule||locked)return
 const list=['Breakfast','Lunch','Dinner'].map(name=>{
  if(localStorage.mealAlerts!=='on')return null
  const r=group('Routine').find(x=>x.cycle==='Daily'&&x.date<=day&&x.title.toLowerCase()===name.toLowerCase())
  if(!r)return null
  const [h,m]=r.time.split(':').map(Number)
  return {minutes:h*60+m,done:r.completed===day}
 })
 Phone.mealSchedule(JSON.stringify(list))
}
function enableMeals(){
 for(const r of routineDefaults(day).slice(0,3)){
  if(!group('Routine').some(x=>x.title.toLowerCase()===r.title.toLowerCase()&&x.cycle==='Daily'))data.push(r)
 }
 localStorage.mealAlerts='on'
 save()
 if(!Phone.notifications())Phone.permissionsNow()
 else alert('Meal alerts enabled. Adjust times in Routines.')
}
function pauseMeals(){localStorage.mealAlerts='off';syncMeals();alert('Meal alerts paused.')}
function routeSpeech(s){
 const answer=personalAction(s)
 if(!answer)return false
 reply=answer;render();speak(answer);return true
}
