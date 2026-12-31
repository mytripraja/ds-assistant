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
function deskBasics(input){
 const q=input.toLowerCase().replace(/^(?:hi|hey|hello)[ ,.!]+/,'').replace(/[?.!]+$/,'').trim()
 if(/^(?:help|what (?:all )?can (?:you|ds) (?:do|manage|handle|help with)(?: for me)?|what (?:are (?:all )?the )?things? (?:you can|can you) (?:do|manage|handle)|what are your (?:features|capabilities)|how can you help(?: me)?)$/.test(q)){
  return [
   'I can manage tasks, notes and expenses here in DS, even when cloud chat is down.',
   'Try “Add a task to call the supplier tomorrow”, then “Show my tasks”.',
   'Say “Note: Order packing boxes” or “Show my notes”.',
   'Try “Daily report” for spending or “My day” for deadlines and routines.',
   'Open Connections to check linked accounts. I can’t send payments or change ad campaigns from chat.'
  ].join('\n')
 }
 if(/^(?:plan my day|what is on my schedule today|show my day)$/.test(q))return briefing()
 if(/^(?:review spending|show (?:my )?(?:spending|expenses) today|how much did i spend)$/.test(q))return dailyReview()
 const list=q.match(/^(?:(?:show(?: me)?|list|what are|read)(?: all)? )?(?:my )?(?:pending |open )?(tasks|notes)(?: for (today|tomorrow))?$/)
 if(list){
  const tasks=list[1]==='tasks'
  const date=list[2]==='tomorrow'?offsetDate(day,1):day
  const items=(tasks?linkedTasks():[...group('Memo'),...group('Note')]).filter(x=>(!tasks||!x.done)&&(!list[2]||x.date===date))
  if(tasks)items.sort((a,b)=>((a.date||'')+(a.time||'99')).localeCompare((b.date||'')+(b.time||'99')))
  else items.sort((a,b)=>(b.date||'').localeCompare(a.date||''))
  const label=tasks?'Open tasks':'Notes'
  return [label+' ('+items.length+')',...items.slice(0,10).map(x=>[x.date,x.time,x.title].filter(Boolean).join(' · ')),items.length>10?'Open '+(tasks?'Tasks':'Planner → Notepad or Notes')+' for the full list.':''].filter(Boolean).join('\n')
 }
}
// Resolve schedule questions against the unlocked desk, never a model's memory.
function normalizePlanDate(input){
 return input.replace(/\b(?:tom{1,2}or{1,2}ow|tmrw|tmr|tmw|tomoro|tomorroe|tommorow|tommorrow|tomoroww)\b/gi,'tomorrow')
}
function scheduleRequest(input){
 const normalized=normalizePlanDate(input).replace(/\s+/g,' ').trim()
 const s=normalized.replace(/^(?:hi|hey|hello)[, !]+/i,'').replace(/^(?:please |can you |could you )/i,'').replace(/[.!?]+$/,'').trim()
 const query=s.toLowerCase().replace(/['’]s\b/g,'').replace(/^what (?:is|are) /,'what ')
 const plan=query.match(/^(?:(?:what|whats|show|tell|list|read)(?: me)? )?(?:my |the )?(?:(today|tomorrow) (?:plan|schedule|tasks?|plans|agenda)|(?:plans?|schedule|agenda|tasks?|day)(?: for)? (today|tomorrow))$/)
 if(plan)return briefing((plan[1]||plan[2])==='tomorrow')
 if(/^(?:what|which|when|show|tell|list|read|do i have|anything|give me)\b/.test(query)&&
    /\b(?:my tasks?|my plans?|my schedule|my agenda|today|tomorrow)\b/.test(query)&&
    /\b(?:tasks?|plans?|schedule|agenda|to do|due|planned|scheduled|appointments?)\b/.test(query)&&
    !/\b(?:yesterday|week|month|next|last|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/.test(query)){
  if(!/\b(today|tomorrow)\b/.test(query))return deskBasics('show my tasks')
  return briefing(/\btomorrow\b/.test(query))
 }
 const front=s.match(/^(?:(?:in|for|on) )?(today|tomorrow)(?:['’]s)?[, ]+(?:tasks? (?:add|create)|(?:add|create)(?: a)? task)(?: to)?[: ,]+(.+)$/i)
 const after=s.match(/^(?:add|create)(?: a)? task (?:for |on )?(today|tomorrow)[: ,]+(.+)$/i)
 const tail=s.match(/^add (.+?) to (?:my )?(today|tomorrow)(?:['’]s)? task(?: list|s)?$/i)
 // A dated first-person commitment can be a task without the word "add".
 const intention=s.match(/^(?:(today|tomorrow)[, ]+)?(?:i (?:want to|need to|plan to|have to|will|must|am going to)|i['’](?:ll|m going to)) (.+)$/i)
 let dateWord,details
 if(front||after||tail){
  dateWord=(front||after)?.[1]||tail[2]
  details=((front||after)?.[2]||tail[1]).replace(/^i (?:want|need|have) to /i,'').trim()
 }else if(intention&&!input.includes('?')){
  const trailing=intention[2].match(/^(.+?)\s+(today|tomorrow)( at .+)?$/i)
  dateWord=intention[1]||trailing?.[2]
  if(!dateWord)return
  details=intention[1]?intention[2]:trailing[1]+(trailing[3]||'')
  if(!/^(?:go to|visit|call|meet|submit|collect|pick up|drop off|send|finish|attend|check|review|book|renew|prepare|complete|bring|take|deliver|contact|travel to|return|file|order) .+/i.test(details))return
  if(/\b(?:if|unless|maybe|instead|whether)\b/i.test(details))return
 }else return
 const {time}=readWhen(details)
 const title=(time?details.replace(/(?:^| )(?:at )?\d{1,2}(?:[:.]\d{2})?\s*[ap]\.?m$/i,''):details).trim()
 if(!title||/\b(today|tomorrow|yesterday|next week)\b|\d{4}-\d\d-\d\d/i.test(details))return 'Please give one date and a task name. Nothing saved.'
 const date=/tomorrow/i.test(dateWord)?offsetDate(day,1):day
 const label='“'+title+'” for '+date+(time?' at '+time:'')
 if(group('Task').some(x=>!x.done&&x.date===date&&(x.time||'')===time&&x.title.toLowerCase()===title.toLowerCase()))return 'Already in Tasks · '+label
 add({kind:'Task',title,date,time})
 return 'Saved in Tasks · '+label
}
function personalAction(s){
 s=stripGreeting(s).replace(/^please[, ]+/i,'')
 const basic=scheduleRequest(s)||deskBasics(s)
 if(basic)return basic
 s=s.replace(/^(?:add|create) (?:a )?task(?: to|:)?\s+(.+)/i,'remind me to $1')
    .replace(/^(?:add|save|create) (?:a )?note[: ]+(.+)/i,'note $1')
 const timed=s.match(/^(?:naalaiku|naalaikku|naalai|நாளை) (kaalai|kalai|காலை|maalai|malai|மாலை) (\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve) (?:manikku|maniku|மணிக்கு) (.+?) (?:remind pannu|நினைவூட்டு)[.!]?$/i)
 if(timed){
  const when=timed[2]+(/^(kaalai|kalai|காலை)$/i.test(timed[1])?' am':' pm')
  if(!readWhen(when).time||/^12$|^twelve$/i.test(timed[2]))return 'Please specify a time with AM or PM.'
  s='remind me to '+timed[3]+' tomorrow at '+when
 }
 s=s.replace(/^remind me (today|tomorrow) at (.+? [ap]\.?\s*m\.?) to (.+)$/i,'remind me to $3 $1 at $2')
 if(/\b(?:paid|spent|bought|dinner|lunch|breakfast)\b/i.test(s))s=s.replace(/\b(?:you|u) (?:pee|p) (?:eye|i)$/i,'UPI')
 const result=moneyCommand(s)||deskCommand(s)||localAssistant(s)
 if(result)return result
 s=s.replace(/^(?:naalaiku|naalai|நாளை) (.+?) (?:remind pannu|நினைவூட்டு)$/i,'remind me to $1 tomorrow')
    .replace(/^(?:குறிப்பு|note pannu)[: ]+/i,'note ')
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
 if(typeof Phone!=='undefined'&&Phone.reminderPlan&&!locked)phoneSchedule()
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
function pauseMeals(){localStorage.mealAlerts='off';syncMeals();alert(localStorage.workAlerts==='yes'?'Work reminders still cover scheduled routines. Pause those in Routines to silence all.':'Meal alerts paused.')}
function routeSpeech(s){
 const answer=personalAction(s)
 if(!answer)return false
 reply=answer;render();speak(answer);return true
}

// These commands stay in the vault even when cloud chat is selected.
function stripGreeting(s){
 return s.trim().replace(/^(?:hey|hi|hello|ஹே|ஹாய்|ஹலோ)[ ,]+(?:d[. ]*s\b|dee (?:ess|es)\b|the (?:ess|es)\b|டி *எஸ்)[, .!?]*/i,'').trim()
}
function briefing(tomorrow=false){
 const target=tomorrow?offsetDate(day,1):day
 const due=data.filter(x=>x.kind==='Routine'?forToday(x,target)&&x.completed!==target:['Task','Request','Rent','Bill','Insurance','Important','Loan','Recurring','Event','Domain'].includes(x.kind)&&!x.done&&x.date&&(tomorrow?x.date===target:x.date<=target)&&x.completed!==target)
 const dueOn=x=>x.kind==='Routine'?target:x.date
 due.sort((a,b)=>(dueOn(a)+(a.time||'99')).localeCompare(dueOn(b)+(b.time||'99')))
 const items=due.slice(0,10).map(x=>(dueOn(x)<target?'Overdue '+x.date+' · ':'')+(x.time?x.time+' · ':'')+x.title)
 const spend=money(total(group('Expense').filter(x=>x.date===day)))
 return [(tomorrow?'Tomorrow':'Today')+' · '+due.length+' due',...items,due.length>10?'Plus '+(due.length-10)+' more.':'',tomorrow?'':'Spent today · '+spend].filter(Boolean).join('\n')
}
function localAssistant(text){
 const s=text.trim().replace(/[.?!]+$/,'')
 if(/^(?:(?:hello|hi|hey|vanakkam|வணக்கம்|ஹலோ)(?:[, ]+(?:ds|d s))?[, ]*)?(?:how (?:are|r) (?:you|u)(?: today)?|eppadi (?:irukka|irukkinga|irukeenga)|எப்படி இருக்கீங்க|எப்படி இருக்கிறீர்கள்)$/i.test(s))return 'I’m doing well, thanks! How can I help?'
 if(/^(?:hello|hi|hey|vanakkam|வணக்கம்|ஹலோ)$/i.test(s))return 'Hello! I’m listening. Try “my day” or “today’s expenses”.'
 if(/^(?:what (?:are my tasks|do i need to do) today|tell me about my day|show my tasks for today|innaikku enna velai|இன்னைக்கு என்ன வேலை)$/i.test(s))return briefing()
 if(/^(?:how much have i spent today|innaikku evlo selavu|இன்னைக்கு எவ்வளவு செலவு)$/i.test(s))return money(total(group('Expense').filter(x=>x.date===day)))+' spent today.'
 if(!s)return 'I’m here. How can I help?'
 if(/^(?:my day|morning briefing|daily briefing|good morning|today.s tasks|what.s due today|what do i have today|இன்றைய வேலை|இன்று என்ன வேலை|இன்றைய பணிகள்|காலை வணக்கம்|inn?ai?ku enna velai|inniku enna velai)$/i.test(s))return briefing()
 if(/^(?:tomorrow.s tasks|what.s due tomorrow|my day tomorrow|naalaiku enna velai|நாளை என்ன வேலை)$/i.test(s))return briefing(true)
 if(/^(?:inn?iku evlo selavu|innaiku evlo selavu|இன்று எவ்வளவு செலவு)$/i.test(s))return money(total(group('Expense').filter(x=>x.date===day)))+' spent today.'
 const car=group('Vehicle')[0]
 if(/^(?:(?:what is|what.s|tell me|show) )?(?:my |en |என் )?(?:car|vehicle|கார்) (?:number|registration number|எண்)(?: enna| என்ன)?$/i.test(s))return car?.plate?'Your saved vehicle number is '+car.plate+'.':'No saved number. Try “Remember my car number is TN 01 AB 1234”.'
 const plate=s.match(/^(?:remember (?:that )?)?(?:my |en |என் )?(?:car|vehicle|கார்) (?:number|registration number|எண்)(?: is)?[: ]+(.+)$/i)
 if(plate){
  const value=plate[1].replace(/[ .-]/g,'').toUpperCase()
  if(!/^[A-Z]{2}\d{1,2}[A-Z]{1,3}\d{3,4}$/.test(value))return 'Please type the registration, for example TN 01 AB 1234.'
  if(car?.plate&&car.plate!==value)return 'A different vehicle is already saved. Review the change in Vehicle.'
  if(!car)add({kind:'Vehicle',plate:value,title:value,date:day})
  else if(!car.plate){car.plate=value;car.title=value;save()}
  return 'Saved '+value+' for future service complaints. Review it in Vehicle.'
 }
 const sender=s.match(/^(?:remember (?:that )?)?my personal (?:email|gmail)(?: address)? is (.+)$/i)
 if(sender){
  const value=sender[1].replace(/ at /gi,'@').replace(/ dot /gi,'.').replace(/\s/g,'')
  if(!emailOK(value))return 'Please type the full sender email address.'
  if(car?.sender&&car.sender!==value)return 'Review the existing sender in Vehicle before changing it.'
  if(car){car.sender=value;save()}
  else add({kind:'Vehicle',title:'Service profile',sender:value,date:day})
  return 'Saved the sender for vehicle complaints. Nothing was sent.'
 }
 if(/^(what is|what.s|recall|tell me) my personal (email|gmail)( address)?$/i.test(s))return car?.sender||'No saved vehicle sender yet.'
 const fact=s.match(/^remember (?:that )?my (.{1,50}?) is (.{1,160})$/i)
 const lookup=s.match(/^(?:what is|what.s|recall|tell me) my (.{1,50})$/i)
 if(fact||lookup){
  const name=(fact||lookup)[1].trim().toLowerCase()
  const old=group('Memo').find(x=>x.memory===name)
  if(lookup&&old)return old.title
  if(lookup&&/^(?:personal gmail|personal email|service email|showroom|name|wifi|address|usual|preferred)/i.test(name))return 'No saved '+name+'. Say “Remember my '+name+' is …”.'

  if(fact){
   if(/\b(password|otp|cvv|pin|passphrase|secret|api key|card number)\b/i.test(s))return 'Please keep credentials out of DS memory.'
   const title=name+' · '+fact[2]
   if(old){old.title=title;old.date=day;save()}
   else add({kind:'Memo',memory:name,title,date:day})
   return 'Remembered '+name+'. Review or delete it in Planner → Notepad.'
  }
 }
 const price=s.match(/^(?:(?:what (?:was|is) (?:the )?)?(?:last |old )?(?:price|rate) of (.+?)|(.+?) (?:pazhaya rate enna|old rate enna|விலை என்ன))(?: for (dad|uncle|friend [12]))?\??$/i)
 if(price){
  const firm=companies.find(c=>c.toLowerCase()===price[3]?.toLowerCase())||company
  const term=(price[1]||price[2]).trim().toLowerCase()
  const found=group('Price').filter(x=>x.company===firm&&x.title.toLowerCase().includes(term)).sort((a,b)=>b.date.localeCompare(a.date))
  const items=[...new Set(found.map(x=>x.title.toLowerCase()))]
  if(!items.length)return firm+' · No saved price. Check Billing.'
  if(items.length>1&&!items.includes(term))return firm+' · Which item and unit? '+items.slice(0,5).join(', ')
  const item=found.find(x=>x.title.toLowerCase()===term)||found[0]
  return firm+' · '+item.title+' '+money(+item.amount)+' on '+item.date
 }
 const review=s.match(/^(?:invoice report|gst summary|billing report)(?: for (dad|uncle|friend [12]))?(?: (this month|last month))?$/i)
 if(review)return invoiceSummary(companies.find(c=>c.toLowerCase()===review[1]?.toLowerCase())||company,review[2]?.toLowerCase()==='this month'?month:offsetDate(month+'-01',-1).slice(0,7))
 const quick=s.match(/^(?:temporary note|temp note|தற்காலிக குறிப்பு)[: ]+(.+)/i)
 if(quick){add({kind:'Note',title:quick[1],date:day});return 'Temporary note saved on this device for 24 hours.'}
 const relative=s.replace(/^remind me in ([a-z -]+?) (minutes?|hours?) to /i,(all,n,u)=>n.split(/[ -]/).every(w=>unitWords.includes(w)||tensWords.includes(w))?'remind me in '+amountWords(n)+' '+u+' to ':all)
 const later=relative.match(/^remind me in (\d{1,4}) (minutes?|hours?) to (.+)$/i)
 if(later){
  if(!+later[1])return 'Choose a future time.'
  const at=new Date(Date.now()+60000*Number(later[1])*(/^hour/i.test(later[2])?60:1))
  const local=new Date(+at-at.getTimezoneOffset()*60000).toISOString()
  const date=local.slice(0,10),time=local.slice(11,16)
  add({kind:'Task',title:later[3],date,time})
  return 'Task saved for '+date+' at '+time+'. Use Calendar for an alert outside DS.'
 }
 return null
}

function reminderSettings(){
 if(typeof Phone!=='undefined'||!('Notification' in window))return ''
 return '<details class="card"><summary>Browser reminders · '+(localStorage.dsAlerts==='yes'&&Notification.permission==='granted'?'On':'Off')+'</summary><p>At 8 am, at 9 pm for the evening review, and when timed tasks, bills or routines are due, DS can show a private notification. Keep DS open and unlocked. Use Calendar when DS is closed. Background tabs may be delayed.</p>'+button(localStorage.dsAlerts==='yes'?'Turn off alerts':'Enable alerts','toggleAlerts()')+button('Test alert','testReminder()')+'</details>'
}
async function notifyDesk(text,tag){
 const reg=await navigator.serviceWorker?.getRegistration()
 if(locked||Notification.permission!=='granted')return false
 if(reg?.active)await reg.showNotification('DS Assistant',{body:text,tag,icon:'/icon192.png'})
 else new Notification('DS Assistant',{body:text,tag})
 return true
}
async function testReminder(){
 if(Notification.permission!=='granted')return alert('Enable alerts first. If blocked, allow notifications in site settings.')
 try{await notifyDesk('Your private reminders are ready.','ds-test')}catch{alert('Check browser and system notification settings.')}
}
async function toggleAlerts(){
 if(localStorage.dsAlerts==='yes'){localStorage.dsAlerts='no';render();return}
 if(await Notification.requestPermission()!=='granted')return alert('Notifications are off. Allow them in site settings to enable reminders.')
 if(locked)return
 localStorage.dsAlerts='yes';render();testReminder()
}
function dueAlerts(date,time){
 return reminderPlan(date).filter(x=>occurs(x,date)&&x.time===time)
}
let alertBusy=false
async function checkAlerts(){
 if(locked||alertBusy||localStorage.dsAlerts!=='yes'||window.Notification?.permission!=='granted')return
 const now=new Date(),time=now.toTimeString().slice(0,5),stamp=day+'T'+time
 if(localStorage.dsLastAlert===stamp||localStorage.dsPush==='yes'&&pushTimesAt(stamp))return
 const n=dueAlerts(day,time).length
 if(!n)return
 alertBusy=true
 try{
  if(await notifyDesk(time==='21:00'?'Your evening review is ready. Open DS for reports and reminders.':time==='08:00'?'Your morning briefing is ready. Open DS.':'Reminder due. Open Routines for details.','ds-'+stamp))localStorage.dsLastAlert=stamp
 }catch{}finally{alertBusy=false}
}

function spokenNumber(value){
 const names='zero one two three four five six seven eight nine'.split(' ')
 const digits=value.toLowerCase().replace(/^plus /,'+').replace(/\b(zero|one|two|three|four|five|six|seven|eight|nine|oh)\b/g,w=>w==='oh'?'0':names.indexOf(w)).replace(/[ ()-]/g,'')
 return /^\+?\d{7,15}$/.test(digits)?digits:value
}
function deskCommand(s){
 if(/^(?:my reminders|today.s reminders|reminders today|show my reminders|இன்றைய நினைவூட்டல்கள்)[.?!]?$/i.test(s))return reminderPlan().filter(x=>occurs(x,day)).sort((a,b)=>a.time.localeCompare(b.time)).map(x=>x.time+' · '+x.title).join('\n')

 if(/^(?:rent report|rental report|rent status|show rent payments|rent evlo vandhuchu)$/i.test(s)){
  const x=group('RentExport')[0]
  return x?'Imported '+x.date+' · '+rentReport(JSON.parse(x.body)):'Open Rent to import your Rental Manager CSV.'
 }
 if(/^(?:read my notes|show my notes|my notes|en notes|என் குறிப்புகள்)$/i.test(s))return group('Memo').slice(0,5).map(x=>x.title).join('\n')||'No saved notepad entries.'
 const memo=s.match(/^(?:write in notepad|save (?:a )?note|notepad|note eduthu vai|குறித்து வை)[: ]+(.+)$/i)
 if(memo){add({kind:'Memo',title:memo[1],date:day});return 'Saved in Planner → Notepad. Choose Save text file to open in Notepad.'}
 const msg=s.match(/^(?:(?:draft|send|write) (?:an? )?)?(what(?:s|’s|'s) ?app|e-?mail|mail)(?: message)?(?: to)? (.+?) (?:saying|message|that|sollu) (.+)$/i)
 if(msg){
  const channel=/^w/i.test(msg[1])?'WhatsApp':'Email'
  const title=channel==='Email'?msg[2].replace(/ at /gi,'@').replace(/ dot /gi,'.'):spokenNumber(msg[2])
  add({kind:'Draft',channel,title,body:msg[3],date:day})
  return 'Saved a '+channel+' draft for '+title+'. Choose a sender in Drafts and review. Nothing sent.'
 }
 if(/^(?:send |write |draft )?(?:whats ?app|email|mail)\b/i.test(s))return 'Try “WhatsApp to phone number saying I will call later” or “Email to name@example.com saying Please send the invoice”.'
 const call=s.match(/^(?:call(?: back)?|dial|phone|கால் பண்ணு) (.+)$/i)
 if(call){
  const number=spokenNumber(call[1])
  if(!/^\+?\d{7,15}$/.test(number))return 'Please provide the phone number. Try “call” followed by the digits.'
  add({kind:'Callback',number,title:'Call '+number,date:day})
  return 'Call ready in Planner. Check the number before opening the dialer.'
 }
 if(/^(?:(?:set|create) (?:an? )?)?(?:alarm|அலாரம்)\b|^wake me (?:up )?at |^அலாரம் /i.test(s)){
  const {time,date}=readWhen(s)
  if(!time||/\b(?:every|daily|repeat|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i.test(s))return 'For a one-time alarm, say “set an alarm at seven am”. Set repeats in Clock.'
  const target=date||(time<=new Date().toTimeString().slice(0,5)?offsetDate(day,1):day)
  add({kind:'Alarm',date:target,time,title:'DS alarm'})
  return 'Prepared '+target+' at '+time+'. Open Planner to finish in Clock or import the calendar file. No alarm is active yet.'
 }
 const event=s.match(/^(?:schedule|create event|add event) (.+?) (today|tomorrow) at (.+)$/i)
 if(event){
  const {date,time}=readWhen(event[2]+' at '+event[3])
  if(!time)return 'Please include AM or PM.'
  add({kind:'Event',title:event[1],date,time})
  return 'Event saved in Planner for '+date+' at '+time+'. Choose Calendar to export.'
 }
 return null
}

function dailyReview(date=day){
 const spending=group('Expense').filter(x=>x.date===date)
 const bank=group('Transaction').filter(x=>x.date===date)
 const sumFor=direction=>total(bank.filter(x=>x.direction===direction))
 const methods=[...new Set(spending.map(x=>x.method||'Other'))]
 const lines=[date+' · '+spending.length+' recorded expenses · '+money(total(spending))]
 for(const method of methods)lines.push(method+' · '+money(total(spending.filter(x=>(x.method||'Other')===method))))
 lines.push('Bank entries separately · Debit '+money(sumFor('Debit'))+' · Credit '+money(sumFor('Credit')))
 lines.push('Open billing requests · '+group('Request').filter(x=>!x.done).length)
 return lines.join('\n')
}
function upcomingReview(){
 const end=offsetDate(day,7)
 const list=data.filter(x=>['Loan','Recurring','Bill','Domain','Insurance'].includes(x.kind)&&!x.done&&x.date&&x.date<=end).sort((a,b)=>a.date.localeCompare(b.date))
 return ['Overdue and due through '+end+' · '+list.length,...list.map(x=>(x.date<day?'Overdue · ':'')+x.date+' · '+x.title+(x.amount?' · '+money(+x.amount):''))].join('\n')
}
function loanReview(){
 const loans=group('Loan').filter(x=>!x.done)
 return ['Active loans · '+loans.length+' · Outstanding '+money(loans.reduce((n,x)=>n+Number(x.balance),0))+' · Monthly EMIs '+money(total(loans)),...loans.map(x=>{
  const plan=projection(+x.balance,+x.rate,+x.amount)
  return x.title+' · '+money(+x.balance)+' remaining · Next EMI '+x.date+' · '+(plan?'Estimated '+plan.count+' payments left':'Review rate and EMI')
 })].join('\n')
}
function monthlyReview(){
 return ['Dad’s bills to auditor by the 9th','Uncle’s GST review · confirm the filing deadline'].map((t,i)=>t+' · '+(data.some(x=>x.key===month+i)?'Marked done':'Pending')).join('\n')
}
function moneyCommand(s){
 const q=s.replace(/[.?!]+$/,'')
 if(/^(?:daily report|evening report|today.s report|daily expenses report|innaiku report|இன்றைய அறிக்கை)$/i.test(q))return dailyReview()
 if(/^(?:loan status|my loans|loan report|loan balance|emi report|என் கடன்கள்)$/i.test(q))return loanReview()
 if(/^(?:upcoming payments|bills due|what bills are due|payments due|next seven days|entha bill katta vendum|வரும் கட்டணங்கள்)$/i.test(q))return upcomingReview()
 if(/^(?:gst status|gst report|auditor checklist|monthly checklist)$/i.test(q))return monthlyReview()
 return null
}
function reviewCard(){
 return '<section class=card><h2>Evening review</h2><p style="white-space:pre-line">'+esc(dailyReview())+'</p><p>Bank entries may overlap with expenses. Only saved records are counted.</p><details><summary>Payments and renewals · Next 7 days</summary><p style="white-space:pre-line">'+esc(upcomingReview())+'</p></details><p>Ask DS for “daily report”, “loan status”, “upcoming payments” or “GST status”.</p>'+button('9 pm calendar reminder',"calendar('Open DS for evening review',day,'RRULE:FREQ=DAILY','21:00')")+'</section>'
}

function reminderPlan(today=day,phone=false){
 const entries=[]
 const put=(id,title,date,time,cycle='Once',kind='Reminder')=>{
  if(!/^\d{4}-\d\d-\d\d$/.test(date)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(time))return
  entries.push({id,title,date,time,cycle,kind})
 }
 put('morning','Morning briefing',today,'08:00','Daily')
 put('evening','Evening expense review',today,'21:00','Daily')
 for(const [id,title,d,index] of [['auditor','Prepare last month’s invoices for Dad’s auditor','05',0],['gst','Check Uncle’s GST records and filing deadline','05',1],['auditor-last','Verify delivery to Dad’s auditor before the 10th','09',0]]){
  const first=today.slice(0,7)+'-'+d
  const checked=data.some(x=>x.key===today.slice(0,7)+index)
  put(id,title,checked?nextDate(first,1):first,'09:00','Monthly')
 }
 for(const x of data){
  if(x.done||!x.date)continue
  if(x.kind==='Routine'){
   if(phone&&localStorage.mealAlerts==='on'&&x.cycle==='Daily'&&/^(breakfast|lunch|dinner)$/i.test(x.title))continue
   const first=x.completed===today&&forToday(x,today)?offsetDate(today,x.cycle==='Daily'?1:7):x.date
   put(x.id,x.title,first,x.time,x.cycle,'Routine')
   continue
  }
  if(x.kind==='Task'&&!x.time)continue
  const renewal=(x.section==='Domains'&&x.exactDate===x.date)||x.kind==='Domain'||x.kind==='Insurance'||(x.kind==='Recurring'&&x.category==='Insurance')
  const bill=['Bill','Loan','Recurring','Rent'].includes(x.kind)
  if(!renewal&&!bill&&!['Request','Task','Event','Important'].includes(x.kind))continue
  const days=renewal?[30,7,1,0]:bill?[7,1,0]:[0]
  for(const n of days){
   if(n&&offsetDate(x.date,-n)<today)continue
   put(x.id+'-'+n,(n?'Due in '+n+' day'+(n===1?'':'s')+' · ':'')+x.title,offsetDate(x.date,-n),n?'09:00':x.time||'09:00')
  }
 }
 return entries
}
function occurs(x,date){
 if(date<x.date)return false
 return x.cycle==='Daily'||(x.cycle==='Weekly'&&forToday(x,date))||(x.cycle==='Monthly'&&date.slice(-2)===x.date.slice(-2))||date===x.date
}
function phoneSchedule(){
 const on=localStorage.workAlerts==='yes'
 const codes={Daily:'D',Weekly:'W',Monthly:'M',Once:'O'}
 const times=on?[...new Set(reminderPlan(day,true).filter(x=>x.cycle!=='Once'||x.date>=day).map(x=>x.date+'T'+x.time+codes[x.cycle]))]:[]
 const next=Number(Phone.reminderPlan(JSON.stringify(times)))
 const el=$('#phoneNext')
 if(el)el.textContent=next<0?'Schedule failed. Try again.':!on?'Work reminders off':!Phone.remindersAllowed()?'Notifications blocked. Allow notifications in Android settings.':next?'Next scheduled alert · '+new Date(next).toLocaleString():'No upcoming alert.'
}
function togglePhoneSchedule(){
 if(localStorage.workAlerts==='yes')localStorage.workAlerts='no'
 else{
  localStorage.workAlerts='yes'
  if(!Phone.remindersAllowed())Phone.askReminders()
 }
 render();phoneSchedule()
}
function reminderPanel(){
 const native=typeof Phone!=='undefined'&&Phone.reminderPlan
 const rows=reminderPlan()
 const dates=Array.from({length:8},(_,i)=>offsetDate(day,i))
 const controls=native?'<p id=phoneNext role=status></p>'+button(localStorage.workAlerts==='yes'?'Pause work reminders':'Enable work reminders','togglePhoneSchedule()')+button('Test notification','Phone.remindersAllowed()?Phone.reminderTest():Phone.askReminders()')+'<p>Android stores schedule times outside the vault. Alerts are private and can be delayed. Existing meal alerts have a separate switch.</p>':reminderSettings()
 return (cloudMode?pushPanel():'')+'<section class=card><h2>Reminder schedule</h2>'+controls+'<p>Briefing at 8 am and spending review at 9 pm. Auditor reviews on the 5th and 9th. GST review on the 5th. Bills and EMIs get 7-day and 1-day warnings. Insurance and domains also get a 30-day warning. Untimed items default to 9 am.</p>'+
 button('Export upcoming reminders','exportReminders()')+'<p>Import into your calendar for alerts when the browser is closed. Replace old imports after changes.</p>'+
 dates.map(d=>'<details '+(d===day?'open':'')+'><summary>'+(d===day?'Today':d)+'</summary>'+rows.filter(x=>occurs(x,d)).sort((a,b)=>a.time.localeCompare(b.time)).map(x=>'<p>'+x.time+' · '+esc(x.title)+'</p>').join('')+'</details>').join('')+'</section>'
}
function exportReminders(){
 calendarPack(reminderPlan().filter(x=>x.cycle!=='Once'||x.date>=day))
}

function taskSentence(x){
 const when=x.date===day?'Today':x.date===offsetDate(day,1)?'Tomorrow':'On '+x.date
 return when+(x.time?' at '+x.time:'')+' you plan to '+x.title.replace(/[.!?…””"]+$/,'')+'.'
}
function taskConversation(input){
 const pending=turns.at(-2)?.pendingTask
 const task=pending&&linkedTasks().find(x=>x.id===pending&&!x.done&&!x.time)
 if(task){
  if(/^(skip|no time|all day|later)[.!]?$/i.test(input))return {answer:'I’ll leave it on your list without a reminder.'}
  const match=input.match(/^(?:(?:please |at |for |set (?:it )?(?:for |at )?|remind me at )*)(\d{1,2})(?:[:.](\d\d))?\s*([ap]\.?m\.?)?[.!]?$/i)
  if(match){
   const time=match[3]?readWhen(input).time:match[2]&&+match[1]<24&&+match[2]<60?match[1].padStart(2,'0')+':'+match[2]:''
   if(!time||new Date(task.date+'T'+time)<=new Date())return {answer:'Which upcoming time should I use? Please include AM or PM.',task}
   if(chatDraft){chatDraft.record={...task,time};chatDraft.original=task;return {answer:'Review time'}}
   task.time=time
   save()
   return {task,updated:true}
  }
 }
 const q=normalizePlanDate(input).toLowerCase()
 if(/\b(tasks?|plans?|schedule|agenda|planned|to.do list)\b/.test(q)&&/\b(tomorrow|today)\b/.test(q)&&/^(?:(?:hi|hey|hello)(?: ds)?[, ]+)?(?:what|show|tell|list|read|do i have|can you show|which)\b/.test(q)&&!/\b(add|change|move|remove|delete|create|cancel|reschedule|yesterday|next week)\b/.test(q)){
  const tomorrow=q.includes('tomorrow'),date=tomorrow?offsetDate(day,1):day
  const entries=linkedTasks().filter(x=>!x.done&&x.date===date).sort((a,b)=>(a.time||'99').localeCompare(b.time||'99'))
  const extra=/\b(tasks?|to.do list)\b/.test(q)?[]:briefing(tomorrow).split('\n').slice(1).filter(line=>!entries.some(x=>line.endsWith(x.title)))
  return {answer:[...entries.map(taskSentence),...extra].join('\n')||'You have no open tasks for '+(tomorrow?'tomorrow':'today')+'.',task:entries.find(x=>!x.time)||entries[0]}
 }
 return {}
}

// Shared work records appear in Tasks and in the corresponding section.
const workSections=[
 ['Domains',/\b(?:domain(?:s)?|go\s*dad+y)\b/i,'domain name, such as example.com'],
 ['Vehicle',/\b(?:car|vehicle|bike|scooter|truck|motorcycle|van)\b/i,'vehicle name or registration number'],
 ['Rent',/\brent(?:al)?\b/i,'property or tenant'],
 ['Solar',/\bsolar\b/i,'plant or site'],
 ['Billing',/\b(?:billing|invoice|gst)\b/i,'customer or invoice'],
 ['Accounts',/\b(?:audit|accounting|tax return)\b/i,'account or filing'],
 ['Expenses',/\b(?:expenses?|reimbursement)\b/i,'expense'],
 ['Payments',/\b(?:emi|loan|insurance|subscription|payment|bill)\b/i,'bill or policy'],
 ['Planner',/\b(?:appointment|meeting|event)\b/i,'event or person'],
 ['Routines',/\broutine\b/i,'routine']
]
const workMonths='January February March April May June July August September October November December'.split(' ')
function workDate(input,base={}){
 const s=input.toLowerCase().replace(/\b\d{1,2}(?::\d\d)?\s*[ap]\.?m\.?/g,'')
 const iso=s.match(/\b(20\d\d)-(\d\d)-(\d\d)\b/)
 const numeric=s.match(/\b(\d{1,2})[/-](\d{1,2})(?:[/-](20\d\d))?\b/)
 const rel=readWhen(normalizePlanDate(s)).date
 if(rel&&!iso)return {date:rel,month:rel.slice(0,7)}
 const word=s.match(/\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\b/)
 const m=iso?+iso[2]:numeric?+numeric[2]:word?workMonths.findIndex(v=>v.toLowerCase().startsWith(word[1].slice(0,3)))+1:Number(base.month?.slice(5))
 if(!m||m>12)return iso||numeric?{invalid:true}:{}
 const number=word?(s.slice(word.index+word[0].length).match(/^[ ,.-]*(\d{1,2})(?:st|nd|rd|th)?\b/)||s.slice(0,word.index).match(/\b(\d{1,2})(?:st|nd|rd|th)?(?: of)?\s*$/)):s.match(/^(?:on |the |date is )*(\d{1,2})(?:st|nd|rd|th)?[.!]?$/)
 const d=iso?.[3]||numeric?.[1]||number?.[1]
 const year=iso?.[1]||numeric?.[3]||s.match(/\b(20\d\d)\b/)?.[1]||(base.month&&m===+base.month.slice(5)?base.month.slice(0,4):'')
 let y=Number(year||day.slice(0,4))
 const suffix='-'+String(m).padStart(2,'0')
 if(!year&&y+suffix<day.slice(0,7))y++
 const month=y+suffix
 if(!d)return {month}
 const date=month+'-'+d.padStart(2,'0')
 const parsed=new Date(date+'T12:00Z')
 return isNaN(+parsed)||parsed.toISOString().slice(0,10)!==date?{invalid:true}:{date,month}
}
function workLabel(date){
 return new Date(date+'T12:00').toLocaleDateString('en-US',{month:'long',day:'numeric',year:'numeric'})
}
function workChat(input){
 const lookup=input.match(/^(?:(?:hi|hey)\s+)?(?:show|list|what(?:'s| are| is)?|tell me|when is)\b/i)
 if(lookup){
  const target=workSections.find(([,pattern])=>pattern.test(input))
  if(!target||!(/\b(?:my|work|tasks?|reminders?)\b/i.test(input)))return null
  const entries=linkedTasks().filter(x=>x.section===target[0]&&!x.done)
  return {answer:entries.length?entries.map(x=>x.title+' — '+(x.exactDate?workLabel(x.exactDate):'exact date unknown for '+x.workMonth)+(x.date?' · Reminder '+workLabel(x.date)+(x.time?' at '+x.time:' (time needed)'):' · No reminder yet')).join('\n'):'I couldn’t find open tasks in '+target[0]+'.'}
 }
 const prior=turns.at(-2)?.work||(/^(?:[a-z0-9-]+(?:\.[a-z0-9-]+)+|\d{1,2}(?:st|nd|rd|th)?|i don.?t know|not sure)$/i.test(input)?turns.slice(0,-1).reverse().find(t=>t.work||t.action||t.savedTask||t.content?.startsWith('I’ve stopped'))?.work:null)
 const section=workSections.find(([,re])=>re.test(input))
 const action=input.match(/\b(?:renew(?:al|s|ing)?|expir(?:e|es|y|ation)|servic(?:e|ing)|repair|maintenance|insurance|pollution|inspection|due|deadline|follow[- ]?up|remind|schedule)\b/i)
 const start=section&&action&&!/\b(?:don't|do not|cancel|remove|delete|skip)\b/i.test(input)&&!/^(?:what is a |how (?:do|can)|why |explain|don't |do not )/i.test(input)
 if(!prior&&!start)return null
 if(prior&&/^(?:stop|cancel|forget it|never mind|nevermind)$/i.test(input))return {answer:'I’ve stopped this follow-up. Existing records are unchanged.'}
 if(prior&&!start&&/^(?:show |list |what |add a task|note:|remind me to |i spent )/i.test(input))return null
 const w=prior&&(!start||section[0]===prior.section)?{...prior}:{section:section[0],subject:input,action:action[0]}
 const ask=answer=>({answer,work:w})
 const domain=w.section==='Domains'
 const noDate=/\b(?:don.?t know|do ?not know|dont know|not sure|unknown|only know|no idea|no exact|only the month)\b/i.test(input)
 const yes=/^(?:ok(?:ay)?|yes|sure|fine|i want it|please do|that.s fine|yes please)[.!]?$/i.test(input)
 const name=input.match(/\b(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}\b/i)?.[0]
 if(domain&&name)w.name=name.toLowerCase()
 if(!domain&&!w.name&&prior&&!yes&&!noDate&&!start&&!workDate(input,w).date){
  w.name=input.replace(/^(?:it is|it's|my \w+ is|the name is) /i,'').trim()
 }
 if(!domain&&!w.name&&w.section==='Vehicle')w.name=input.match(/\b[A-Z]{2}[- ]?\d{1,2}[- ]?[A-Z]{1,3}[- ]?\d{4}\b/i)?.[0]
 const parsed=workDate(input,w)
 if(parsed.invalid)return ask('That date isn’t valid. Which date should I use?')
 if(parsed.month&&!w.proposed)w.month=parsed.month
 if(parsed.date&&!w.proposed)w.exact=parsed.date
 if(noDate)w.unsure=true
 const month=w.month&&workMonths[Number(w.month.slice(5))-1]+' '+w.month.slice(0,4)
 if(!w.name)return ask('What’s the '+workSections.find(x=>x[0]===w.section)[2]+' for '+(month?'the '+month+' ':'this ')+(domain?'renewal':w.action)+'?')
 if(!w.month)return ask('When is '+w.name+' due? A month is enough if you don’t know the date.')
 if(!w.exact&&!w.unsure&&!w.proposed)return ask('What’s the exact date in '+month+' for '+w.name+'? If you only know the month, say “I don’t know”.')
 const list=group('Task')
 const workKey=[w.section,w.name.toLowerCase(),w.month,domain?'renewal':w.action.toLowerCase()].join('|')
 const existing=list.find(x=>x.workKey===workKey&&!x.done)
 const reminder=w.proposed?(yes?w.proposed:parsed.date):w.exact
 if(w.proposed&&!reminder)return ask('Should I remind you on '+workLabel(w.proposed)+'? Say yes or give another date.')
 if(reminder&&reminder<day)return ask('That date has passed. Which upcoming date should I use?')
 if(existing&&existing.date&&!w.proposed)return {answer:'You already have “'+existing.title+'” in '+w.section+' and Tasks for '+existing.date+'.',task:existing}
 const provider=/go\s*dad+y/i.test(w.subject)?'GoDaddy':''
 const title=domain?'Renew '+w.name+(provider?' at '+provider:''):w.name+' · '+w.subject
 const record={kind:'Task',id:existing?.id||crypto.randomUUID(),section:w.section,workKey,title,workMonth:w.month,exactDate:w.exact||'',provider,date:reminder||'',time:readWhen(input).time||readWhen(w.subject).time||''}
 if(chatDraft){
  record.date=reminder||(w.month+'-01'<day?day:w.month+'-01')
  chatDraft.record=record
  chatDraft.original=existing
  return {answer:'Review work'}
 }
 if(!reminder)record.time=''
 if(existing)data=data.map(x=>x===existing?record:x)
 else data.unshift(record)
 save()
 const context={task:record,restore:existing}
 if(!reminder){
  w.proposed=w.month+'-01'<day?day:w.month+'-01'
  return {...context,...ask('I saved '+w.name+' in '+w.section+' and Tasks for '+month+'. The exact date is still unknown. Should I remind you on '+workLabel(w.proposed)+', or would you prefer another date?')}
 }
 return {...context,answer:'I saved “'+title+'” in '+w.section+' and Tasks. '+(w.exact?'Due ':'Reminder only, exact date unknown · ')+workLabel(reminder)+(record.time?' at '+record.time:'')+'.'}
}

function pushTimesAt(stamp){
 return reminderPlan().some(x=>!['morning','evening','auditor','gst','auditor-last'].includes(x.id)&&occurs(x,stamp.slice(0,10))&&x.time===stamp.slice(11))
}

function linkedTasks(){
 return data.filter(x=>['Task','Domain','Rent','Request','Important','Bill','Insurance'].includes(x.kind))
}
