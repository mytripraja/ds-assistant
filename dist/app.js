const $=s=>document.querySelector(s),esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;'),money=n=>'₹'+n.toLocaleString('en-IN',{maximumFractionDigits:2})
let data=[],page=cloudMode?'Chat':'Today',company='Dad',day='',month='',period='',reply=''
const tabs=[...(cloudMode?['Connections']:[]),'Today','Chat','Inbox','Transfer','Vehicle','Routines','Domains','Tasks','Notes','Billing','Expenses','Rent','Payments','Accounts','Drafts','Solar','Planner','Setup'],companies=['Dad','Uncle','Friend 1','Friend 2']
function save(){if(locked)return;data=data.filter(x=>!x.expires||x.expires>Date.now());persist();render();syncMeals()}
function go(p){DSRuntime.cancelReview();if(p!=='Chat'&&typeof disableMode==='function'&&voiceMode.on)disableMode();if(page==='Billing')clearBillFiles();if(p!=='Rent')endRentReport();stopAudio();page=p;syncRoute();if(cloudMode&&['Chat','Tasks','Notes','Planner','Transfer','Connections','Reports'].includes(p))metric('usage',p==='Transfer'?'Devices':p);reply='';render();window.scrollTo?.(0,0);document.querySelector?.('nav .on')?.scrollIntoView?.({block:'nearest',inline:'nearest'})}
function add(x){
 if(cloudMode&&!chatDraft&&['Domain','Rent','Request'].includes(x.kind))return reviewWork({Domain:'Domains',Rent:'Rent',Request:'Billing'}[x.kind],x)
 if(['Task','Event','Memo','Note'].includes(x.kind)&&typeof chatDraft!=='undefined'&&chatDraft){chatDraft.record={...x,id:crypto.randomUUID()};return}if(x.kind==='Note')x.expires=Date.now()+86400000;data.unshift({...x,id:crypto.randomUUID()});save()}
function file(name,s,type='text/plain'){if(typeof Phone!=='undefined')return Phone.saveFile(name,s);let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([s],{type}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)}
async function calendar(t,d,repeat='',time){
if(!await DSRuntime.review('Export a calendar event? Your calendar provider may sync its contents.'))return
let stamp=time?'T'+time.replace(':','')+'00':null;stamp=stamp?d.replaceAll('-','')+stamp:d.replaceAll('-','')+(repeat.includes('BYHOUR=21')?'T210000':repeat.includes('BYHOUR=7')?'T070000':'T090000')
file('daybook.ics',['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Daybook//EN','BEGIN:VEVENT','UID:'+crypto.randomUUID()+'@daybook','DTSTAMP:'+new Date().toISOString().replace(/[-:]/g,'').split('.')[0]+'Z','DTSTART:'+stamp,repeat,'SUMMARY:'+t.replace(/[\r\n,;\\]/g,' '),'BEGIN:VALARM','TRIGGER:PT0M','ACTION:DISPLAY','DESCRIPTION:Daybook reminder','END:VALARM',...(!repeat||repeat.includes('INTERVAL')?['BEGIN:VALARM','TRIGGER:-P1D','ACTION:DISPLAY','DESCRIPTION:Due tomorrow','END:VALARM']:[]),'END:VEVENT','END:VCALENDAR',''].filter((s,i)=>s||i>13).join('\r\n'),'text/calendar')}
async function change(id,del){
 const x=data.find(x=>x.id===id)
 if(!x)return
 if(del){
  if(!await DSRuntime.review('Delete this entry?'))return
  data=data.filter(y=>y!==x)
 }else x.done=!x.done
 save()
 if(x.leadId&&await queue!==false)window.crmReminderChanged?.(x.leadId)
}
const button=(label,action)=>cloudMode&&/^(Dictate|Guided voice|Speak offline)/.test(label)?'':'<button type="button" onclick="'+action+'">'+label+'</button>'
function rows(list){return list.map(x=>'<div class=row><div><b>'+esc(x.title)+'</b><br><small>'+esc([x.section,x.date||x.workMonth,x.time,x.company,x.method,x.kind,x.amount?money(+x.amount):'',x.done?'Done':''].filter(Boolean).join(' · '))+'</small></div>'+(x.kind==='Note'?(x.audio?button('Play',"play('"+x.id+"')"):''):x.kind==='Expense'||x.kind==='Price'?'':button(x.done?'Undo':x.kind==='Rent'?'Paid':'Done',"change('"+x.id+"')"))+(['Task','Bill','Insurance','Important','Rent'].includes(x.kind)?button('Calendar',"eventDate('"+x.id+"')"):'')+(cloudMode&&['Task','Rent','Request','Domain'].includes(x.kind)?button('Edit reminder',"editWork('"+x.id+"')"):'')+button('×',"change('"+x.id+"',true)")+'</div>').join('')||'<p>No entries yet.</p>'}
function eventDate(id){let x=data.find(y=>y.id===id);calendar(x.title,x.date,x.kind==='Recurring'&&+x.date.slice(-2)<=28?'RRULE:FREQ=MONTHLY;INTERVAL='+Number(x.interval):'',x.time)}
const total=l=>l.reduce((a,x)=>a+Math.round(x.amount*100),0)/100
function form(kind,hint,amount=false){return '<form class=card data-kind="'+kind+'"><input required name=title placeholder="'+hint+'">'+(amount?'<input name=amount required type=number step=.01 min=.01 placeholder="Amount ₹">':'')+(kind==='Expense'?'<select name=method><option>UPI</option><option>Cash</option><option>Card</option><option>Other</option></select>':'')+'<input aria-label="Date" type=date name=date required value="'+day+'"><button class=on>Add '+kind.toLowerCase()+'</button></form>'}
function taskRows(){return rows(data.filter(x=>['Task','Important','Bill','Insurance','Request','Domain','Rent'].includes(x.kind)).sort((a,b)=>a.date.localeCompare(b.date)))}
function render(){if(locked)return;if(talk)endTalk();if(listener?.wakeText||listener?.clip)stopAudio();
let now=new Date();day=new Date(+now-now.getTimezoneOffset()*60000).toISOString().slice(0,10);month=day.slice(0,7);period ||= day
$('#date').textContent=now.toLocaleDateString('en-IN',{weekday:'short',day:'numeric',month:'long'})
$('nav').innerHTML=navBar()
let tasks=data.filter(x=>['Task','Request','Rent','Bill','Insurance','Important','Domain'].includes(x.kind)&&!x.done).sort((a,b)=>a.date.localeCompare(b.date)),expenses=data.filter(x=>x.kind==='Expense'),spent=total(expenses.filter(x=>x.date===day)),bills=data.filter(x=>x.company===company),list=expenses.filter(x=>x.date===period),rent=data.filter(x=>x.kind==='Rent')
let html='<h1>'+(page==='Transfer'?'Devices':page)+'</h1>'
if(page==='Today')html='<h1>Good '+(now.getHours()<12?'morning':now.getHours()<17?'afternoon':'evening')+'</h1><section class=hero><h2>Ask DS</h2><form data-kind="Ask"><input name=title required placeholder="Remind me to call Ravi tomorrow"><button type=button onclick="voice()">◉ Listen</button><button>Ask DS</button></form><p id=reply>'+esc(reply||'Try “spent 250 on lunch”, “price of cement” or “my day”.')+'</p></section><div class=grid>'+[['Open tasks',tasks.length],['Spent today',money(spent)],['Rent due',money(total(rent.filter(x=>!x.done)))]].map(([k,v])=>'<div class=card><small>'+k+'</small><strong>'+v+'</strong></div>').join('')+'</div><h2>Monthly checklist · '+month+'</h2>'+['Send last month’s bills to Dad’s auditor by the 9th','Review Uncle’s GST records and confirm filing deadline'].map((t,i)=>'<div class=row><div>'+t+'</div>'+button(data.some(x=>x.key===month+i)?'✓ Done':'Mark done','check('+i+')')+'</div>').join('')+'<h2>Up next</h2>'+rows(tasks)
if(page==='Today')html=html.replace('<h2>Monthly','<h2>Due through today · '+tasks.filter(x=>x.date&&x.date<=day).length+'</h2>'+rows(tasks.filter(x=>x.date&&x.date<=day))+'<h2>Monthly').replace('Up next','Upcoming').replace(/<h2>Upcoming<\/h2>[\s\S]*$/,'<h2>Upcoming</h2>'+rows(tasks.filter(x=>x.date>day)))
if(page==='Today')html+='<h2>Web search</h2><div class=row><input id=query autocomplete=off placeholder="Public information only">'+button('Review search','searchWeb()')+'</div>'
if(page==='Notes')html+='<p>Temporary notes expire after 24 hours. DS removes expired notes when open and unlocked.</p>'+form('Note','Quick note')+'<button id=record onclick="memo()">Record a voice memo</button>'+rows(data.filter(x=>x.kind==='Note'))
if(cloudMode&&page==='Notes')html+='<h2>Planner notepad</h2>'+rows(group('Memo'))
if(page==='Tasks')html+='<p>Choose a date and optional time. Enable alerts under Routines.</p>'+form('Task','What needs doing?').replace('<button','<label>Alert time<input type=time name=time value=09:00></label><button').replace('<input required','<select name=kind><option>Task</option><option>Important</option><option>Bill</option><option>Insurance</option></select><input required')+'<div id=taskRows>'+taskRows()+'</div>'
if(page==='Billing')html+='<select onchange="clearBillFiles();company=this.value;render()">'+companies.map(c=>'<option '+(company===c?'selected':'')+'>'+c+'</option>').join('')+'</select>'+billPanel()+'<h2>Billing requests</h2>'+form('Request','Paste WhatsApp message or order')+rows(bills.filter(x=>x.kind==='Request'))+'<h2>Price history</h2>'+form('Price','Item and unit',true)+'<input placeholder="Find item" oninput="prices(this.value)"><section id=prices></section><h2>Auditor handoff</h2><p>Select invoice PDFs from Vyapar. Review each file before sharing.</p><input type=file multiple accept="application/pdf" onchange="prepare(this.files)"><section id=files></section>'
if(page==='Expenses')html+=reviewCard()+form('Expense','Expense description',true)+'<h2>Daily report</h2><input type=date value="'+period+'" onchange="if(this.value){period=this.value;render()}"><div class=card><strong>'+money(total(list))+'</strong>'+['UPI','Cash','Card','Other'].map(m=>m+' '+money(total(list.filter(x=>x.method===m)))).join(' · ')+'</div>'+rows(list)+button('Download daily report','report()')
if(page==='Rent')html+='<a href="https://rent.deepusiva.com" target="_blank" rel="noopener noreferrer">Open Rental Manager ↗</a>' +rentBridge()+'<p>Manual reminders</p>'+form('Rent','Tenant and rental period',true)+rows(rent)
if(page==='Setup')html+='<h2>Morning briefing</h2><p>Import a daily 7 am prompt. Open DS and ask “my day” to review due work.</p>'+button('Add morning reminder',"calendar('Open DS for your daily review',day,'RRULE:FREQ=DAILY;BYHOUR=7')")+'<h2>Connections</h2><p>CRM and call assistant are disconnected. No background access.</p>'+'<h2>Reminders</h2><p>Import each downloaded event into your calendar and enable alerts. Monthly events start on the 5th at 9 am local time.</p>'+button('Monthly auditor review',"calendar('Prepare bills for Dad’s auditor',month+'-05','RRULE:FREQ=MONTHLY')")+button('Monthly GST review',"calendar('Review Uncle’s GST',month+'-05','RRULE:FREQ=MONTHLY')")+button('Daily spending review',"calendar('Review expenses',day,'RRULE:FREQ=DAILY;BYHOUR=21')")+'<h2>Install</h2><p>Use Install app in Chrome or Edge, or Share → Add to Home Screen in Safari.</p><h2>Privacy</h2><p>Local commands only. On-device speech only. Tap Listen and say Hey DS, Hi DS or Hello DS while Today stays open. Encrypted sync is optional in Devices. No automatic messages, calls, payments or GST filing. Backups require your vault passphrase. Temporary notes are excluded.</p>'+button('Back up records',"backup()")+'<p>Restore a Daybook backup</p><input type=file accept=".json" onchange="restore(this.files[0])">'
if(page==='Today'){
if(!cloudMode)html=html.replace('<form data-kind="Ask">','<select aria-label="Offline speech" onchange="stopAudio();localStorage.lang=this.value"><option value="en-US">English / Tanglish</option><option value="ta-IN" '+(localStorage.lang==='ta-IN'?'selected':'')+'>தமிழ்</option></select><form style="margin-top:10px" data-kind="Ask">')
let duePayments=schedule().filter(x=>x.date<=new Date(Date.parse(day)+7*86400000).toISOString().slice(0,10))
if(duePayments.length)html=html.replace('</section>','</section><h2>Payments due through next week</h2>'+duePayments.map(scheduledRow).join(''))
}
if(page==='Today')html=html.replace('</section>',()=>'</section>'+dailySummary())
if(page==='Setup')html+=mobileControls()
if(!cloudMode&&page==='Today'&&globalThis.LanguageModel)html+='<p>For local writing help, start a command with “ask offline”. Requires an installed browser language model.</p>'
if(page==='Today'&&typeof Phone!=='undefined')html=html.replace('</section>',()=>'</section>'+phonePanel())
let panel={Connections:()=>connections(),Chat:chatPage,Inbox:inbox,Transfer:()=>cloudPanel()+transfer(),Vehicle:vehiclePage,Domains:domains,Routines:routines,Payments:finance,Accounts:accounts,Drafts:drafts,Solar:solar,Planner:()=> (cloudMode?socialPlanner():"")+toolsPage()}[page]
if(cloudMode&&sectionsWithTasks.includes(page))html+=button('New '+page+' reminder',"reviewWork('"+page+"')")
if(panel)html+=panel()
const work=group('Task').filter(x=>x.section===page)
if(work.length)html+='<h2>'+esc(page)+' work</h2>'+rows(work)
if(cloudMode&&page==='Today')html=html.replace(/<section class=hero>[\s\S]*?<\/section>/,'<section class="card quickDesk">'+button('Ask DS', "go('Chat')")+button('New task',"go('Tasks')")+button('Connections',"go('Connections')")+'</section>')
if(cloudMode&&page==='Inbox')html='<h1>Inbox</h1>'+button('Manage connections',"go('Connections')")+'<details><summary>Import from browser or paste a message</summary>'+desktopInbox()+'</details>'
if(page==='Today')html=html.replace('</section>',()=>'</section>'+'<div class=overview>'+priorityPanel()+spendingWeek()+'</div>').replace('<h2>Upcoming</h2>',button('Reminder schedule',"go('Routines')")+'<h2>Upcoming</h2>')
if(cloudMode&&typeof businessPanel==='function')html+=businessPanel(page)
$('main').innerHTML=sharedPanel()+decorate(html);if(page==='Chat'&&$('#history'))$('#history').scrollTop=$('#history').scrollHeight;if(page==='Billing')prices('');if(!cloudMode)addVoiceControls();if(page==='Routines'&&typeof Phone!=='undefined'&&Phone.reminderPlan)phoneSchedule()
}
function check(i){let key=month+i;if(data.some(x=>x.key===key)){data=data.filter(x=>x.key!==key);save()}else add({key})}
function matches(s){return data.filter(x=>x.kind==='Price'&&x.company===company&&x.title.toLowerCase().includes(s.toLowerCase())).sort((a,b)=>b.date.localeCompare(a.date))}
function prices(s){$('#prices').innerHTML=rows(matches(s))}
function report(){file(period+'.txt',period+'\n'+$('.card strong').parentElement.innerText+'\n'+data.filter(x=>x.kind==='Expense'&&x.date===period).map(x=>[x.title,x.method,money(+x.amount)].join(' · ')).join('\n'))}
function prepare(files){
let box=$('#files');box.replaceChildren()
for(let f of files){
let p=document.createElement('p'),a=document.createElement('a'),b=document.createElement('button')
a.href=URL.createObjectURL(f);a.target='_blank';a.rel='noopener';a.textContent=f.name+' ';p.append(a,b);box.append(p)
b.textContent='Approve & share';b.onclick=async()=>{if(!navigator.canShare?.({files:[f]})){alert('File sharing unavailable. Attach the reviewed PDF manually.');return}
try{await navigator.share({files:[f]});b.textContent='Shared to app · verify delivery'}catch{b.textContent='Retry share'}}
}}
async function restore(f){if(!f||locked)return;try{let a=await readBackup(f);if(!Array.isArray(a)||a.some(x=>typeof x.id!=='string'||x.audio||x.expires)||!a.every(x=>/^[a-f0-9-]{36}$/.test(x.id)&&(typeof x.key==='string'||(typeof x.title==='string'&&typeof x.date==='string'&&(!x.amount||Number.isFinite(+x.amount))))))throw Error();if(await DSRuntime.review('Replace all local records with this backup?')){data=[...a,...data.filter(x=>x.expires)];save()}}catch{alert('Could not restore backup')}}
function ask(s){
const handled=personalAction(s)
if(handled){reply=handled;render();return}
if(!cloudMode&&/^ask offline /i.test(s)&&globalThis.LanguageModel){
 reply='Thinking on device…';render();localReply(s.slice(12));return
}
if(clockCommand(s)||beginVehicle(s))return
s=s.replace(/^(இன்றைய வேலை|இன்று என்ன வேலை|innaiku enna velai|inniku enna velai)$/i,'my day').replace(/^(நாளை|naalai|naalaiku) (.+)$/i,'remind me to $2 tomorrow')

let m=s.match(/^spent ₹?([0-9]+(?:\.\d{1,2})?) (?:on )?(.+)/i),t=s.match(/^remind me to (.+)/i),p=s.match(/^price of (.+)/i)
if(m&&+m[1]>0&&Number.isFinite(+m[1])){reply='Expense saved under Other.';add({kind:'Expense',date:day,method:'Other',amount:m[1],title:m[2]})}
else if(t){let d=new Date(day+'T12:00Z');if(/ tomorrow$/i.test(s))d.setUTCDate(d.getUTCDate()+1);let date=d.toISOString().slice(0,10);reply='Task added for '+date+'. Use Calendar for a 9 am alert.';add({kind:'Task',title:t[1].replace(/ tomorrow$/i,''),date})}
else if(p){let x=matches(p[1])[0];reply=company+' · '+(x?x.title+' '+money(+x.amount)+' on '+x.date:'No price found. Choose a company in Billing.')}
else if(/^my day/i.test(s))reply=$('.grid').innerText+'\n'+data.filter(x=>x.date&&x.date<=day&&!x.done&&['Task','Request','Rent','Bill','Insurance','Important','Loan','Recurring','Event'].includes(x.kind)).map(x=>x.title).join(', ')
else if(typeof Phone!=='undefined'||typeof window!=='undefined'){go('Chat');$('#chatInput').value=s;askBrain();return}
else reply='Nothing saved. Try “remind me to buy paper tomorrow” or “spent 50 on tea”.'
render()}
document.addEventListener('submit',e=>{e.preventDefault();if(e.target.id==='unlock'||locked)return;if(e.target.dataset.desk)return submitDesk(e.target);let f=e.target,kind=f.dataset.kind,x=Object.fromEntries(new FormData(f));x.title=x.title.trim();if(!x.title||locked)return;if(kind==='Ask')return ask(x.title);if(kind==='Task'&&['Task','Important','Bill','Insurance'].includes(x.kind))kind=x.kind;if(['Price','Request'].includes(kind))x.company=company;if(kind==='Expense')period=x.date;add({...x,kind})})
gate()
if(!portableDS&&typeof Phone==='undefined'&&'serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>console.warn('Offline shell unavailable'))

function activeRoute(){
 const name=location.hash.slice(1).toLowerCase()
 if(name==='rent-link')return 'Rent'
 if(name==='devices')return 'Transfer'
 return [...tabs,...Object.values(sections).flat()].find(p=>p.toLowerCase()===name)||'Chat'
}
function syncRoute(){
 if(!cloudMode||locked||typeof history==='undefined'||(page==='Rent'&&location.hash==='#rent-link'))return
 const hash='#'+(page==='Transfer'?'devices':page.toLowerCase())
 if(location.hash!==hash)history.replaceState(null,'',hash)
}
if(cloudMode)window.addEventListener('hashchange',()=>{
 if(!locked&&activeRoute()!==page)go(activeRoute())
})
