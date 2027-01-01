function nextDate(date,n,anchor){
 const [y,m,d]=date.split('-').map(Number)
 return new Date(Date.UTC(y,m-1+n,Math.min(anchor||d,new Date(Date.UTC(y,m+n,0)).getUTCDate()))).toISOString().slice(0,10)
}
function projection(p,apr,emi){
 const i=apr/1200
 if(emi<=p*i)return null
 const count=i?Math.ceil(-Math.log1p(-i*p/emi)/Math.log1p(i)-1e-10):Math.ceil(p/emi)
 const balance=Math.max(0,p*(1+i)-emi)
 return {count,balance:Math.round(balance*100)/100,interest:p*i}
}
const group=k=>data.filter(x=>x.kind===k)
const record=id=>data.find(x=>x.id===id)
const opts=values=>values.map(v=>'<option>'+esc(v)+'</option>').join('')
const field=(name,label,type='text',extra='')=>'<label>'+label+'<input required name="'+name+'" type="'+type+'" '+extra+'></label>'
const amt=(name,label,min='.01')=>field(name,label,'number','min="'+min+'" step=".01" max="99999999999"')
const due=label=>field('date',label,'date','value="'+day+'"')
const formBox=(kind,content,label)=>'<form class="card desk" data-desk="'+kind+'">'+content+'<button class=on>'+label+'</button></form>'
const act=(label,fn,x)=>button(label,fn+"('"+x.id+"')")
function removeEntry(id){change(id,true)}
function item(x,info,actions=''){
 return '<div class=row><div><b>'+esc(x.title)+'</b><br><small>'+esc(info)+'</small></div>'+actions+act('Delete','removeEntry',x)+'</div>'
}
async function paid(id){
 const x=record(id),loan=x.kind==='Loan',plan=loan&&projection(+x.balance,+x.rate,+x.amount)
 if(loan&&!plan)return alert('Check EMI and interest rate.')
 const amount=loan?Math.min(+x.amount,+x.balance+plan.interest):+x.amount
 if(!await DSRuntime.review('Record '+money(amount)+' paid for '+x.title+' on this device? Verify against your statement. No transfer will occur.'))return
 data.unshift({kind:'Payment',title:x.title,date:day,amount,forDate:x.date,id:crypto.randomUUID()})
 if(loan)x.balance=plan.balance
 x.anchor ||= Number(x.date.slice(-2))
 x.date=nextDate(x.date,+(x.interval||1),x.anchor)
 x.done=loan&&x.balance<=0
 save()
}
function schedule(){
 return data.filter(x=>['Loan','Recurring'].includes(x.kind)&&!x.done).sort((a,b)=>a.date.localeCompare(b.date))
}
function scheduledRow(x){
 const loan=x.kind==='Loan',p=loan&&projection(+x.balance,+x.rate,+x.amount)
 const info=(x.date<day?'Overdue · ':'')+x.date+' · '+money(+x.amount)+(loan?' EMI · '+money(+x.balance)+' remaining · '+x.rate+'% · '+(p?p.count+' payments left':'EMI too low'):' · '+x.category+' every '+x.interval+' month(s)')
 return item(x,info,act('Calendar','eventDate',x)+act('Record paid','paid',x))
}
function finance(){
 const loans=group('Loan')
 return '<div class=card><h2>Payments and renewals</h2><p style="white-space:pre-line">'+esc(upcomingReview())+'</p></div><div class=card>Estimated loan balance<strong>'+money(loans.reduce((s,x)=>s+Number(x.balance),0))+'</strong>'+loans.filter(x=>!x.done).length+' active loans · '+group('Recurring').length+' recurring bills</div>'+
 '<h2>Payment schedule</h2>'+schedule().map(scheduledRow).join('')+
 '<h2>Add loan</h2><p>Estimate based on fixed monthly reducing balance and constant EMI. Fees, rate changes and prepayments are excluded.</p>'+
 formBox('Loan',field('title','Loan nickname')+amt('balance','Principal outstanding ₹')+amt('rate','Annual rate %','0')+amt('amount','EMI ₹')+due('Next EMI'),'Save loan')+
 '<h2>Insurance and utilities</h2>'+formBox('Recurring','<select name=category>'+opts(['Insurance','Postpaid','Wi-Fi','Electricity','Other'])+'</select>'+field('title','Provider or nickname')+amt('amount','Expected bill ₹')+due('Next deadline')+'<label>Months between bills<select name=interval>'+opts([1,2,3,6,12])+'</select></label>','Save schedule')+
 '<h2>Payment history</h2>'+group('Payment').map(x=>item(x,x.date+' · '+money(x.amount)+' · due '+x.forDate)).join('')+'<small>Deleting a history entry does not reverse the schedule.</small>'
}
function accounts(){
 let list=group('Account')
 return button('Add 3 WhatsApp and 19 email labels',"presets('Account')")+'<p>Local labels only. Use nicknames. Never enter passwords, OTPs or full bank numbers.</p>'+formBox('Account','<select name=channel>'+opts(['Bank','Email','WhatsApp'])+'</select>'+field('title','Account nickname'),'Add account')+
 ['Bank','Email','WhatsApp'].map(k=>'<h2>'+k+' · '+list.filter(x=>x.channel===k).length+'</h2>'+list.filter(x=>x.channel===k).map(x=>item(x,k==='Bank'?'Net recorded transactions '+money(group('Transaction').filter(t=>t.account===x.id).reduce((a,t)=>a+Number(t.amount)*(t.direction==='Credit'?1:-1),0)):'Manual handoff',act('Rename','revise',x))).join('')).join('')+
 '<h2>Bank transactions</h2><p>Paste a redacted transaction alert to prefill the amount and direction. Check the date and account before saving.</p><textarea id=alertText autocomplete=off placeholder="INR 450 debited"></textarea>'+button('Read locally','parseAlert()')+formBox('Transaction',accountSelect(['Bank'])+field('title','Description')+due('Date')+amt('amount','Amount ₹')+'<select name=direction>'+opts(['Debit','Credit'])+'</select>','Log transaction')+
 group('Transaction').map(x=>item(x,(record(x.account)?.title||'Choose a sender')+' · '+x.date+' · '+x.direction+' '+money(+x.amount))).join('')
}
function accountSelect(kinds){return '<select name=account required><option value="">Choose account</option>'+group('Account').filter(x=>kinds.includes(x.channel)).map(x=>'<option value="'+x.id+'">'+esc(x.channel+' · '+x.title)+'</option>').join('')+'</select>'}
function drafts(){
 return '<p>Add account labels in Accounts. To reply, open the original conversation after copying the approved text. Verify the sender and recipient in the destination app.</p>'+
 formBox('Draft',accountSelect(['Email','WhatsApp'])+field('title','Recipient or conversation')+'<textarea name=body required placeholder="Message or reply"></textarea>','Save for review')+
 group('Draft').map(x=>item(x,(record(x.account)?.title||'Removed account')+' · '+x.body,senderPicker(x)+act('Review','review',x))).join('')
}
async function review(id){
 let x=record(id),a=record(x.account)
 if(!a||a.kind!=='Account'||(x.channel&&x.channel!==a.channel))return alert('Add a matching label in Accounts and choose it in Drafts.')
 const link=messageLink(a.channel,x.title,x.body)
 if(cloudMode&&link)return startBusiness({kind:'handoff',to:x.title,sender:a.title,type:a.channel,text:x.body})
 const notice=link.startsWith('https:')?'WhatsApp will receive this number and text via wa.me. The URL may appear in browser history. Check the WhatsApp account.':link?'Check your sender in the mail app.':'Copy to clipboard and paste in the correct conversation.'
 if(!await DSRuntime.review('From '+a.title+' via '+a.channel+'\nTo '+x.title+'\n\n'+x.body+'\n\n'+notice+' Approve handoff? You must still press Send.'))return
 if(link)location.href=link
 else try{await navigator.clipboard.writeText(x.body);alert('Copied. Paste into the correct chat or reply and check it before sending.')}catch{alert('Clipboard unavailable. No message sent.')}
}
function solar(){
 let readings=group('Solar').sort((a,b)=>b.date.localeCompare(a.date))
 let sum=xs=>xs.reduce((n,x)=>n+Number(x.kwh),0).toFixed(2)
 let today=readings.filter(x=>x.date===day)
 return '<h2>Daily solar report</h2><div class=card>Today<strong>'+(today.length?sum(today)+' kWh':'No reading')+'</strong>Month to date · '+sum(readings.filter(x=>x.date.startsWith(month)&&x.date<=day))+' kWh</div><p>Enter daily generation from iSolarCloud for each plant. Live monitoring is disconnected.</p>'+formBox('Solar',field('title','Plant')+due('Generation date')+amt('kwh','Daily kWh','0'),'Save reading')+readings.map(x=>item(x,x.date+' · '+x.kwh+' kWh')).join('')
}
function toolsPage(){
 return planningTools()+handoffs()+'<h2>Event or function</h2>'+formBox('Event',field('title','Event name')+due('Date')+field('time','Local time','time'),'Save event')+group('Event').map(x=>item(x,x.date+' · '+x.time,act('Calendar','eventDate',x))).join('')+
 '<h2>Notepad</h2>'+formBox('Memo','<textarea required name=title placeholder="Keep a permanent note"></textarea>','Save note')+group('Memo').map(x=>item(x,x.date,act('Save text file','noteFile',x))).join('')
}
function submitDesk(f){
 let x={date:day,...Object.fromEntries(new FormData(f)),kind:f.dataset.desk}
 x.title=x.title.trim()
 if(!x.title)return
 if(['TripBudget','ComparePlans','SavingPlan'].includes(x.kind))return calculatePlan(f,x)
 if(x.kind==='Invoice'){
  x.company=company
  if(!x.date.startsWith(ledgerMonth()+'-'))return alert('Choose a date in the selected invoice month.')
  if(group('Invoice').some(y=>invoiceKey(y)===invoiceKey(x)))return alert('This invoice is already in the selected month.')
 }
 if(x.kind==='Domain'){
 x.title=x.title.trim().toLowerCase()
 if(!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(x.title)||!x.provider.trim())return alert('Enter a domain without https:// and a provider.')
 if(group('Domain').some(y=>y.title===x.title))return alert('Already tracked. Use Change expiry.')
}
if(x.kind==='Loan'&&!projection(+x.balance,+x.rate,+x.amount))return alert('EMI must exceed monthly interest.')
 if(x.kind==='Solar'&&group('Solar').some(t=>t.date===x.date&&t.title===x.title))return alert('Already recorded for that plant and day.')
 if(x.kind==='Account'&&group('Account').some(t=>t.channel===x.channel&&t.title===x.title))return alert('Choose a unique nickname.')
 add(x)
}
function parseAlert(){
 const s=$('#alertText').value
 const m=s.match(/(?:rs\.?|inr|₹)\s*([0-9,]+(?:\.\d{1,2})?)/i)
 const debit=/\b(debited|spent|withdrawn)\b/i.test(s),credit=/\bcredited\b/i.test(s)
 if(!m||debit===credit||/\b(otp|pin|password)\b/i.test(s))return alert('No unambiguous transaction found. Enter the transaction manually.')
 let f=$('[data-desk="Transaction"]')
 f.elements.amount.value=Number(m[1].replaceAll(',',''))
 f.elements.direction.value=credit?'Credit':'Debit'
 $('#alertText').value=''
 f.elements.title.focus()
}

function offsetDate(date,n){
 return new Date(Date.parse(date)+n*86400000).toISOString().slice(0,10)
}
function routineDefaults(start){
 const sunday=offsetDate(start,(7-new Date(start).getUTCDay())%7)
 return [['Breakfast','08:00'],['Lunch','13:00'],['Dinner','20:00'],['Wash clothes','10:00','Weekly']].map(([title,time,cycle='Daily'])=>({
  kind:'Routine',id:crypto.randomUUID(),title,time,cycle,date:cycle==='Daily'?start:sunday
 }))
}
async function presets(type){
 const entries=type==='Routine'?routineDefaults(day):[
  ...['WhatsApp','WhatsApp Clone','WhatsApp Business'].map(title=>({title,channel:'WhatsApp'})),
  ...['Titan 1','Titan 2','Zoho 1','Zoho 2',...Array.from({length:15},(_,i)=>'Mailbox '+(i+1))].map(title=>({title,channel:'Email'}))
 ].map(x=>({...x,kind:'Account',id:crypto.randomUUID(),date:day}))
 const fresh=entries.filter(x=>!group(type).some(y=>y.title===x.title&&y.channel===x.channel))
 if(!fresh.length)return alert('These labels are already present.')
 if(await DSRuntime.review('Add '+fresh.length+' local entries? Review existing labels to avoid duplicates.')){data.push(...fresh);save()}
}
function revise(id){
 const x=record(id)
 if(x.kind==='Domain'){
  if(cloudMode)return editWork(id)
  const d=prompt('Next confirmed expiry date (YYYY-MM-DD)',x.date)
  if(!d)return
  if(!/^\d{4}-\d\d-\d\d$/.test(d)||!Number.isFinite(Date.parse(d))||offsetDate(d,0)!==d)return alert('Invalid date')
  x.date=d
 }else if(x.kind==='Routine'){
  const t=prompt('Local time (HH:MM)',x.time)
  if(!t)return
  if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(t))return alert('Invalid time')
  x.time=t
 }else{
  const name=prompt('Account nickname',x.title)?.trim()
  if(!name)return
  if(group('Account').some(y=>y.channel===x.channel&&y.id!==id&&y.title===name))return alert('Name already in use')
  x.title=name
 }
 save()
}
function forToday(x,date){
 return x.date<=date&&(x.cycle==='Daily'||new Date(x.date).getUTCDay()===new Date(date).getUTCDay())
}
function finishRoutine(id){
 let x=record(id)
 x.completed=x.completed===day?'':day
 save()
}
async function calendarPack(entries){
 if(!entries.length)return alert('Add entries first.')
 if(!await DSRuntime.review('Export these reminders? Calendar providers may sync titles and dates. Remove old imports before importing changes.'))return
 const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//DS//Reminders//EN']
 for(const x of entries){
  const domain=x.kind==='Domain'
  const alarms=domain?[30,7,1,0]:[0]
  const stamp=x.date.replaceAll('-','')+'T'+(domain?'0900':x.time.replace(':',''))+'00'
  const title=(domain?'Renew ':'')+x.title.replace(/[\r\n,;\\]/g,' ')
  lines.push('BEGIN:VEVENT','UID:'+x.id+'@ds.local','DTSTAMP:'+new Date().toISOString().replace(/[-:]/g,'').split('.')[0]+'Z','DTSTART:'+stamp,'DURATION:PT15M','SUMMARY:'+title)
  if(['Daily','Weekly','Monthly'].includes(x.cycle))lines.push('RRULE:FREQ='+x.cycle.toUpperCase())
  for(const days of alarms)lines.push('BEGIN:VALARM','TRIGGER:'+(days?'-P'+days+'D':'PT0M'),'ACTION:DISPLAY','DESCRIPTION:DS reminder','END:VALARM')
  lines.push('END:VEVENT')
 }
 file('DS-reminders.ics',lines.concat('END:VCALENDAR','').join('\r\n'),'text/calendar')
}
function domainRow(x){
 let days=(Date.parse(x.date)-Date.parse(day))/86400000
 return item(x,[x.provider,x.date,days<0?'Check expiry':days===0?'Due today':days+' days left'].join(' · '),act('Change expiry','revise',x))
}
function dailySummary(){
 const due=group('Domain').filter(x=>x.date<=offsetDate(day,30)).sort((a,b)=>a.date.localeCompare(b.date))
 const chores=group('Routine').filter(x=>forToday(x,day)).sort((a,b)=>a.time.localeCompare(b.time))
 return (chores.length?'<h2>Today’s routines</h2>'+chores.map(x=>'<div class=row><div>'+esc(x.time+' · '+x.title)+'</div>'+act(x.completed===day?'✓ Done · Undo':'Done','finishRoutine',x)+'</div>').join(''):'')+(due.length?'<h2>Domain renewals within 30 days or overdue</h2>'+due.map(domainRow).join(''):'')
}
function domains(){
 const all=group('Domain').sort((a,b)=>a.date.localeCompare(b.date))
 return '<p>'+all.length+' of 14 domains recorded. Enter the confirmed expiry date from your provider. Alerts are set for 30, 7 and 1 day before expiry and on the day at 9 am.</p>'+
 formBox('Domain',field('title','Domain name')+field('provider','Registrar or service','text','list="services"')+'<datalist id=services>'+opts(['Spaceship','GoDaddy','Zoho','Google','Squarespace'])+'</datalist>'+due('Expiry'),'Save domain')+
 button('Export all renewal alerts',"calendarPack(group('Domain'))")+'<p>Import into Calendar and verify alerts. After renewal, change the expiry here and replace the imported event.</p>'+all.map(domainRow).join('')
}
function routines(){
 return reminderPanel()+'<p>Start with breakfast 8 am, lunch 1 pm, dinner 8 pm and Sunday laundry at 10 am. Times are editable.</p>'+button('Add meals and laundry',"presets('Routine')")+
 formBox('Routine',field('title','Routine')+due('First day')+field('time','Time','time')+'<select name=cycle>'+opts(['Daily','Weekly'])+'</select>','Add routine')+
 button('Export all routines',"calendarPack(group('Routine'))")+'<p>Import the file into your calendar for alerts while DS is closed. Mark each routine done on Today.</p>'+
 group('Routine').map(x=>item(x,x.cycle+' from '+x.date+' · '+x.time,act('Edit time','revise',x))).join('')
}

// Rental Manager exports are snapshots. Never infer a debt from a missing row.
function parseRentCSV(text){
 const lines=text.replace(/^\uFEFF/,'').trim().split(/\r?\n/)
 const header=lines.shift()
 const full=header==='Month,House,Tenant Name,Rent Amount,Status,Payment Date,Mode,Application Number'
 if(!full&&header!=='House ID,Tenant ID,Month,Amount,Status,Date')throw Error()
 if(!lines.length||lines.length>3000)throw Error()
 const seen=new Map()
 for(const line of lines){
  const cells=[]
  let rest=line+','
  while(rest){
   const m=rest.match(/^(?:"((?:[^"]|"")*)"|([^",]*)),/)
   if(!m)throw Error()
   cells.push((m[1]??m[2]).replaceAll('""','"').trim())
   rest=rest.slice(m[0].length)
  }
  if(cells.length!==(full?8:6))throw Error()
  const house=cells[full?1:0],period=cells[full?0:2],amount=cells[3],status=cells[4].toLowerCase()
  if(!house||house.length>100||!period||period.length>32||!/^\d{1,9}(?:\.\d{1,2})?$/.test(amount)||!/^[-a-z_ ]{1,40}$/.test(status))throw Error()
  const key=JSON.stringify([house,period,full?cells[7]:cells[5]])
  const value={house,period,amount:+amount,status}
  if(seen.has(key)&&JSON.stringify(value)!==JSON.stringify(seen.get(key)))throw Error()
  seen.set(key,value)
 }
 return [...seen.values()]
}
function rentReport(rows){
 const approved=rows.filter(x=>x.status==='approved')
 return rows.length+' payments · Approved '+money(total(approved))+' · Awaiting approval '+money(total(rows.filter(x=>x.status==='waiting_approval')))+' · Other statuses '+rows.filter(x=>!['approved','waiting_approval'].includes(x.status)).length
}
function rentBridge(){
 const x=group('RentExport')[0]
 const rows=x?JSON.parse(x.body):[]
 return rmApiCard()+(window.opener&&typeof location!=='undefined'&&location.hash==='#rent-link'?liveRentCard():'')+'<section class=card><h2>Saved CSV report</h2><p>Export rent payments from Data Backup or Google Sheets Export. Import a fresh CSV to replace the last report. Manual rent reminders stay separate.</p><input type=file accept=".csv,text/csv" onchange="loadRent(this)">'+(x?'<h3>Imported '+esc(x.date)+'</h3>'+esc(rentReport(rows))+'<details><summary>Payment history</summary>'+rows.map(r=>'<p>'+esc([r.period,r.house,r.status,money(r.amount)].join(' · '))+'</p>').join('')+'</details>'+act('Remove report','removeEntry',x):'')+'</section>'
}
async function loadRent(input){
 const f=input.files[0]
 if(!f||locked)return
 try{
  if(f.size>1000000)throw Error()
  const rows=parseRentCSV(await f.text())
  if(locked||!input.isConnected||!await DSRuntime.review(rentReport(rows)+'\nReplace the DS report with these house IDs, periods, amounts and statuses? Encrypted sync applies if enabled.'))return
  const old=group('RentExport')[0]
  if(old){old.body=JSON.stringify(rows);old.date=day;save()}
  else add({kind:'RentExport',title:'Rental Manager',body:JSON.stringify(rows),date:day})
 }catch{alert('Use a valid Rental Manager payments CSV with up to 3,000 rows. Check conflicting entries.')}
 finally{input.value=''}
}
function noteFile(id){file('DS-note.txt',record(id).title)}
async function openDial(id){
 const x=record(id)
 if(!x||!/^\+?\d{7,15}$/.test(x.number)||!await DSRuntime.review('Open dialer for '+x.number+'? You place the call.'))return
 if(typeof Phone!=='undefined')Phone.dial(x.number)
 else location.href='tel:'+x.number
}
async function openAlarm(id){
 const x=record(id)
 if(typeof Phone!=='undefined'&&await DSRuntime.review('Open Clock for the next occurrence of '+x.time+'? Check the repeat settings.'))Phone.alarm(...x.time.split(':').map(Number))
}
function handoffs(){
 return '<h2>Calls and alarms</h2><p>Review before dialing. DS cannot answer incoming calls. Calendar files require import. Android Clock requires DS Phone or the DS Android app.</p>'+
 group('Callback').map(x=>item(x,x.date,act('Open dialer','openDial',x))).join('')+
 group('Alarm').map(x=>item(x,x.date+' · '+x.time,act('Calendar','eventDate',x)+(typeof Phone!=='undefined'?act('Open Clock','openAlarm',x):typeof phoneAlarmLink==='function'?phoneAlarmLink(x):''))).join('')
}
function messageLink(channel,to,body){
 if(channel==='Email'&&/^[\w.+-]+@[\w.-]+\.[a-z]+$/i.test(to))return 'mailto:'+to+'?body='+encodeURIComponent(body)
 if(channel==='WhatsApp'&&/^\+?[1-9]\d{9,14}$/.test(to)){
  const digits=to.replace(/^\+/,'')
  if(!to.startsWith('+')&&digits.length!==10)return ''
  return 'https://wa.me/'+(digits.length===10&&!to.startsWith('+')?'91':'')+digits+'?text='+encodeURIComponent(body)
 }
 return ''
}
function assignSender(id,value){
 const x=record(id),a=record(value)
 if(x&&a?.kind==='Account'&&a.channel===x.channel){x.account=value;save()}
}
function senderPicker(x){
 if(!['Email','WhatsApp'].includes(x.channel))return ''
 return '<label>'+x.channel+' sender label<select onchange="assignSender(\''+x.id+'\',this.value)"><option value="">Select account</option>'+group('Account').filter(a=>a.channel===x.channel).map(a=>'<option value="'+a.id+'" '+(x.account===a.id?'selected':'')+'>'+esc(a.title)+'</option>').join('')+'</select></label>'
}

// A rental session is held only in memory in the tab opened by Rental Manager.
const rentalOrigin='https://rent.deepusiva.com'
let rentSession=null
function reportRows(raw){
 if(!Array.isArray(raw)||raw.length>5000)throw Error()
 return raw.map(x=>{
  if(typeof x?.period!=='string'||!x.period.trim()||x.period.length>32||!Number.isFinite(x.amount)||x.amount<0||x.amount>1e9||typeof x.status!=='string'||!/^[-a-z_ ]{1,40}$/i.test(x.status))throw Error()
  return {period:x.period,amount:x.amount,status:x.status.toLowerCase()}
 })
}
function liveRentCard(){
 if(typeof Phone!=='undefined')return ''
 if(!edgeHost||location.hash!=='#rent-link'||!window.opener)return '<section class=card><h2>Connect Rental Manager</h2><p>Open Rental Manager, then close this DS tab. In the owner dashboard select More → Data Backup → Connect DS Assistant. Unlock the new DS tab to view your report.</p><a target="_blank" rel="noopener noreferrer" href="https://rent.deepusiva.com/owner/more?tool=dataBackup">Open Rental Manager settings ↗</a></section>'
 return '<section class=card><h2>Rental Manager · Read only</h2><p>Payment totals stay in this tab. Refreshes every two minutes while visible, until you leave Rent, lock DS or disconnect. The CSV report below stays separate.</p><div id=liveRent>'+liveRentContent()+'</div></section>'
}
function liveRentContent(){
 if(!rentSession)return button('Start report','startRentReport()')
 const {rows,status}=rentSession
 const periods=[...new Set(rows.map(x=>x.period))].sort().reverse()
 return '<p role=status>'+esc(status)+'</p>'+button('Refresh','pullRent()')+button('Stop report','endRentReport()')+
  (rows.length?'<h3>All periods</h3><p>'+esc(rentReport(rows))+'</p>'+periods.map(p=>'<div class=row><b>'+esc(p)+'</b>'+esc(rentReport(rows.filter(r=>r.period===p)))+'</div>').join(''):'')
}
function paintRent(){
 const el=$('#liveRent')
 if(!locked&&el)el.innerHTML=liveRentContent()
}
function endRentReport(){
 rmApiReset()
 if(!rentSession)return
 clearInterval(rentSession.interval)
 clearTimeout(rentSession.timeout)
 window.removeEventListener('message',receiveRent)
 rentSession=null
 paintRent()
}
function receiveRent(e){
 const link=rentSession
 if(!link||locked||page!=='Rent'||e.source!==link.source||e.origin!==rentalOrigin)return
 if(e.data?.type==='ds-rent-end')return endRentReport()
 if(!link.waiting||!['ds-rent-report','ds-rent-error'].includes(e.data?.type))return
 clearTimeout(link.timeout)
 link.waiting=false
 try{
  if(e.data.type!=='ds-rent-report')throw Error()
  link.rows=reportRows(e.data.rows)
  link.status=link.rows.length?'Updated '+new Date().toLocaleTimeString():'No recorded rent payments for this property.'
 }catch{link.rows=[];link.status='Could not read a complete report. Check Rental Manager or import a CSV.'}
 paintRent()
}
function pullRent(){
 const link=rentSession
 if(!link||locked||page!=='Rent'||link.source.closed||Date.now()>=link.expires)return endRentReport()
 if(document.hidden||link.waiting||Date.now()<link.next)return
 link.next=Date.now()+11000
 link.waiting=true
 link.status='Reading payments…'
 paintRent()
 link.timeout=setTimeout(()=>{
  if(link!==rentSession)return
  link.waiting=false;link.rows=[];link.status='No response. Reconnect from Data Backup in Rental Manager.';paintRent()
 },30000)
 link.source.postMessage({type:'ds-rent-read'},rentalOrigin)
}
function startRentReport(){
 if(locked||page!=='Rent'||!edgeHost||!window.opener||location.hash!=='#rent-link'||rentSession)return
 rentSession={source:window.opener,rows:[],expires:Date.now()+900000,next:0,interval:setInterval(pullRent,120000)}
 window.addEventListener('message',receiveRent)
 pullRent()
}

let billingMonth=''
const billFiles=new Map()
function clearBillFiles(){
 for(const entry of billFiles.values())URL.revokeObjectURL(entry.url)
 billFiles.clear()
}
function ledgerMonth(){return billingMonth||offsetDate(month+'-01',-1).slice(0,7)}
function invoiceList(firm,period){
 return group('Invoice').filter(x=>x.company===firm&&x.date.startsWith(period+'-')).sort((a,b)=>a.date.localeCompare(b.date))
}
function invoiceSummary(firm,period){
 const entries=invoiceList(firm,period)
 const sum=k=>money(entries.reduce((n,x)=>n+Math.round(Number(x[k])*100),0)/100)
 return firm+' · '+period+' · '+entries.length+' invoices · Taxable '+sum('taxable')+' · CGST '+sum('cgst')+' · SGST '+sum('sgst')+' · IGST '+sum('igst')+' · '+entries.filter(x=>!x.done).length+' pending'
}
function billPanel(){
 const period=ledgerMonth(),entries=invoiceList(company,period)
 return '<section class=card><h2>'+esc(company)+' · Invoice review</h2><label>Invoice month<input type=month value="'+period+'" onchange="if(this.value){clearBillFiles();billingMonth=this.value;render()}"></label><p>'+esc(invoiceSummary(company,period))+'</p><p>Totals cover the sales invoices you entered. Check your original records, credits and adjustments before filing. No return is submitted.</p>'+
 '<details><summary>Add a sales invoice</summary>'+formBox('Invoice',field('title','Invoice number')+field('date','Invoice date','date','value="'+period+'-01"')+amt('taxable','Taxable value ₹','0')+['cgst','sgst','igst'].map(k=>field(k,k.toUpperCase()+' ₹','number','min="0" max="999999999" step=".01" value="0"')).join(''),'Save invoice')+'</details>'+
 '<details><summary>Import a Vyapar export or CSV</summary><p>Save your spreadsheet as UTF-8 CSV. Use the exact headings in one of these templates. Dates use YYYY-MM-DD or DD/MM/YYYY. Each invoice must occupy one row. Prices can cover multiple months.</p>'+button('Price template',"file('prices.csv','Date,Item,Unit,Rate\\n','text/csv')")+button('Invoice template',"file('invoices.csv','Date,Invoice,Taxable,CGST,SGST,IGST\\n','text/csv')")+'<input type=file accept=".csv,text/csv" onchange="importBills(this)"></details>'+
 (entries.length?button('Export review CSV','exportBills()')+'<p>Attach a PDF to review and share it individually. Files stay in this view and clear when you leave or reload. Only invoice details and checklist status are saved.</p>':'')+
 entries.map(x=>'<section class=card><b>'+esc(x.title)+'</b> · '+esc(x.date)+' · '+money(+x.taxable)+' taxable<p>CGST '+money(+x.cgst)+' · SGST '+money(+x.sgst)+' · IGST '+money(+x.igst)+'</p>'+(typeof Phone!=='undefined'&&Phone.chooseInvoice?button('Select PDF to share','Phone.chooseInvoice()'):'<label>Invoice PDF<input type=file accept="application/pdf" onchange="attachBill(this,\''+x.id+'\')"></label><div id="pdf-'+x.id+'">'+billControls(x)+'</div>')+act(x.done?'Reopen':company==='Dad'?'Confirm sent to auditor':'Mark reviewed','confirmBill',x)+act('Delete','removeEntry',x)+'</section>').join('')+'</section>'
}
function billControls(x){
 const entry=billFiles.get(x.id)
 return entry?'<a href="'+entry.url+'" target="_blank" rel="noopener noreferrer">Review '+esc(entry.file.name)+'</a> '+act('Approve and share PDF','shareBill',x):''
}
async function attachBill(input,id){
 const file=input.files[0],prior=billFiles.get(id)
 if(prior){URL.revokeObjectURL(prior.url);billFiles.delete(id)}
 const box=$('#pdf-'+id)
 box.textContent=''
 if(!file)return
 if(!file.name.toLowerCase().endsWith('.pdf')||await file.slice(0,5).text()!=='%PDF-')return alert('Select a PDF invoice.')
 if(!input.isConnected||input.files[0]!==file||locked)return
 billFiles.set(id,{file,url:URL.createObjectURL(file)})
 box.innerHTML=billControls(record(id))
}
async function shareBill(id){
 const x=record(id),file=billFiles.get(id)?.file
 if(!file||locked||x.company!==company)return
 if(!navigator.canShare?.({files:[file]}))return alert('Attach the reviewed PDF manually in your mail or messaging app. Verify the recipient before sending.')
 if(!await DSRuntime.review(company+' · '+x.title+' · '+file.name+'\nOpen sharing? Verify the file and recipient before sending.'))return
 try{await navigator.share({files:[file]})}catch(e){if(e.name!=='AbortError')alert('Could not share. Attach the PDF manually.')}
}
async function confirmBill(id){
 const x=record(id)
 if(x.done||await DSRuntime.review(company+' · '+x.title+(company==='Dad'?' — have you verified that the auditor received this invoice?':' — finished checking this invoice? This does not file GST.'))){
  x.done=!x.done
  save()
 }
}
function invoiceKey(x){return JSON.stringify([x.company,x.title.trim().toLowerCase(),x.date.slice(0,7)])}
function parseBilling(text,firm,period){
 const lines=text.replace(/^\uFEFF/,'').trim().split(/\r?\n/)
 const header=lines.shift().toLowerCase().replace(/"/g,'').split(',').map(s=>s.trim()).join(',')
 const price=header==='date,item,unit,rate'
 if(!price&&header!=='date,invoice,taxable,cgst,sgst,igst')throw Error('Check the column headings against a template.')
 if(!lines.length||lines.length>1000)throw Error('Choose between 1 and 1,000 rows.')
 const result=[],known=new Map()
 const key=x=>price?JSON.stringify([x.company,x.title.toLowerCase(),x.date,+x.amount]):invoiceKey(x)
 for(const x of group(price?'Price':'Invoice'))known.set(key(x),x)
 const taxes=['taxable','cgst','sgst','igst']
 for(const [i,line] of lines.entries()){
  const invalid=()=>{throw Error('Check row '+(i+2)+'. Verify dates, selected month, unique invoices and non-negative amounts.')}
  let rest=line+','
  const cells=[]
  while(rest){
   const m=rest.match(/^(?:"((?:[^"]|"")*)"|([^",]*)),/)
   if(!m)invalid()
   cells.push((m[1]??m[2]).replaceAll('""','"').trim())
   rest=rest.slice(m[0].length)
  }
  const [raw,name,unit]=cells
  const date=raw.replace(/^(\d{2})[\/-](\d{2})[\/-](\d{4})$/,'$3-$2-$1')
  if(cells.length!==(price?4:6)||!name||name.length>150||!/^\d{4}-\d\d-\d\d$/.test(date)||!Number.isFinite(Date.parse(date))||offsetDate(date,0)!==date||(!price&&!date.startsWith(period+'-')))invalid()
  const amount=v=>{
   if(!/^\d{1,9}(?:\.\d{1,2})?$/.test(v))invalid()
   return v
  }
  const x={date,company:firm,kind:price?'Price':'Invoice',title:name}
  if(price){if(unit.length>40)invalid();x.title=(name+' '+unit).trim();x.amount=amount(cells[3])}
  else taxes.forEach((k,j)=>x[k]=amount(cells[j+2]))
  const prior=known.get(key(x))
  if(prior){
   if(!price&&(prior.date!==date||taxes.some(k=>+prior[k]!==+x[k])||result.includes(prior)))invalid()
   continue
  }
  known.set(key(x),x);result.push(x)
 }
 return result
}
async function importBills(input){
 const f=input.files[0],firm=company,period=ledgerMonth()
 if(!f)return
 try{
  if(f.size>1000000)throw Error('Choose a CSV under 1 MB.')
  const rows=parseBilling(await f.text(),firm,period)
  if(locked||!input.isConnected||company!==firm||ledgerMonth()!==period)return
  if(!rows.length)return alert('All rows are already saved.')
  if(!await DSRuntime.review('Save '+rows.length+' new '+rows[0].kind+' records for '+firm+'? Encrypted sync applies if enabled.\n'+rows.slice(0,4).map(x=>x.date+' · '+x.title+' · '+money(+(x.amount??x.taxable))).join('\n')))return
  data.unshift(...rows.map(x=>({...x,id:crypto.randomUUID()})));save()
 }catch(e){alert(e.message)}
 finally{input.value=''}
}
async function exportBills(){
 if(!await DSRuntime.review('Export an unencrypted review file for '+company+'? Keep it private.'))return
 const quote=s=>'"'+String(s).replace(/^[\s]*[=+@-]/,"'$&").replaceAll('"','""')+'"'
 const lines=invoiceList(company,ledgerMonth()).map(x=>[x.date,x.title,x.taxable,x.cgst,x.sgst,x.igst,x.done?'Checked':'Pending'].map(quote).join(','))
 file(company+'-'+ledgerMonth()+'-review.csv',['Date,Invoice,Taxable,CGST,SGST,IGST,Review',...lines].join('\r\n'),'text/csv')
}

function planningTools(){
 const count=(name,label,max)=>field(name,label,'number','min="1" max="'+max+'" step="1"')
 const panel=(kind,title,fields)=>'<details class=card><summary>'+title+'</summary>'+formBox(kind,fields,'Calculate')+'<div role=status></div></details>'
 return panel('TripBudget','Plan a trip',field('title','Destination')+due('Departure')+count('days','Days',365)+count('people','Travellers',100)+amt('budget','Total budget ₹')+amt('fixed','Group transport and stay ₹','0'))+
 panel('ComparePlans','Compare two offers',field('title','Product or service')+count('months','Months',600)+['A','B'].map(k=>amt('initial'+k,k+' · upfront ₹','0')+amt('monthly'+k,k+' · monthly ₹','0')).join(''))+
 panel('SavingPlan','Plan a savings goal',field('title','Goal')+amt('target','Target ₹')+amt('saved','Already saved ₹','0')+count('months','Months remaining',600))
}
function calculatePlan(f,x){
 const out=f.nextElementSibling
 let report
 if(x.kind==='TripBudget'){
  const left=x.budget-x.fixed
  report=x.date+' to '+offsetDate(x.date,+x.days-1)+' · '+x.people+' travellers · '+money(+x.budget)+' budget. '+(left<0?'Over budget by '+money(-left):money(left)+' remaining, about '+money(left/x.people/x.days)+' per person per day.')
 }else if(x.kind==='ComparePlans'){
  const a=+x.initialA+x.months*x.monthlyA,b=+x.initialB+x.months*x.monthlyB
  report=x.months+' months · A '+money(a)+' · B '+money(b)+'. '+(Math.abs(a-b)<.005?'Equal cost.':(a<b?'A':'B')+' saves '+money(Math.abs(a-b))+'.')
 }else{
  const left=Math.max(0,x.target-x.saved)
  report=money(+x.saved)+' saved of '+money(+x.target)+'. '+(left?money(Math.ceil(left/x.months))+' per month for '+x.months+' months, excluding interest.':'Goal reached.')
 }
 const note=x.title+' · '+report
 out.textContent=note+' '
 const saveButton=document.createElement('button')
 saveButton.textContent='Save to Notepad'
 saveButton.onclick=()=>{if(!locked&&out.isConnected)add({kind:'Memo',title:note,date:day})}
 out.append(saveButton)
 f.oninput=()=>out.replaceChildren()
}

// Rental Manager v1: owner-configured API connection. Only explicit user
// controls invoke financial actions; no assistant prompts can call these.
let rmApiState={connection:null,propertyId:'',month:'',report:null,message:'',busy:false,request:null}
function rmApiReset(){rmApiState={connection:null,propertyId:'',month:'',report:null,message:'',busy:false,request:null}}
function rmMonth(){
 const parts=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit'}).formatToParts(new Date())
 return ['year','month'].map(k=>parts.find(p=>p.type===k).value).join('-')
}
function rmDate(){
 const parts=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date())
 return ['year','month','day'].map(k=>parts.find(p=>p.type===k).value).join('-')
}
function rmApiCard(){
 if(typeof Phone!=='undefined'||!edgeHost)return ''
 return '<section class=card><h2>Rental Manager API</h2><p>Use a separately issued key with apartment and payment permissions. This connection does not require another Rental Manager tab.</p><div id=rmApi>'+rmApiContent()+'</div><a target="_blank" rel="noopener noreferrer" href="https://rent.deepusiva.com/owner/more?tool=apiAccess">Manage permissions in Rental Manager ↗</a></section>'
}
function rmApiContent(){
 const s=rmApiState,c=s.connection,r=s.report
 let html='<p role=status>'+esc(s.message||'Check connection or add an API key.')+'</p>'
 if(s.busy)return html+'<p>Working…</p>'
 html+=button('Check connection','rmApiCheck()')
 html+='<details '+(!c?.connected?'open':'')+'><summary>'+ (c?.connected?'Replace API key':'Connect API key')+'</summary><label>Rental Manager API key<input id=rmApiToken type=password autocomplete=off placeholder="Paste the generated key" /></label>'+button('Connect securely','rmApiConnect()')+'<small>The key is encrypted on the server and is never saved in your browser vault.</small></details>'
 if(!c?.connected)return html
 html+='<p>Connected · '+esc(c.expiresAt?new Date(c.expiresAt).toLocaleString():'Permanent until revoked')+'</p><p>'+esc(c.scopes.join(' · '))+'</p>'+button('Disconnect','rmApiDisconnect()')
 html+='<label>Apartment<select id=rmApiProperty onchange="rmApiSelection()">'+c.propertyIds.map(p=>'<option value="'+esc(p)+'" '+(p===s.propertyId?'selected':'')+'>'+esc(p)+'</option>').join('')+'</select></label><label>Rent month<input id=rmApiMonth type=month value="'+esc(s.month||rmMonth())+'" max="'+rmMonth()+'" onchange="rmApiSelection()"></label>'
 if(c.scopes.includes('rent:read'))html+=button('Load monthly rent','rmApiReport()')
 else html+='<p>Enable rent:read on this key to view balances.</p>'
 if(!r)return html
 const entries=r.payments||[],balances=r.balances||[]
 const rows=entries.map(p=>({period:p.month,amount:Number(p.amount),status:p.status}))
 html+='<h3>'+esc(r.month)+' · '+esc(rentReport(rows))+'</h3><div class=grid>'+balances.map(b=>'<div class=row><b>'+esc(b.door||b.houseId)+'</b><span>'+esc(b.status)+'</span><span>Rent '+esc(money(b.expected))+' · Outstanding '+esc(money(b.outstanding))+'</span></div>').join('')+'</div>'
 if(c.scopes.includes('rent:submit')&&balances.some(b=>b.canSubmit)){
  html+='<details><summary>Record cash rent</summary><label>House<select id=rmApiHouse onchange="rmApiAmount()">'+balances.filter(b=>b.canSubmit).map(b=>'<option value="'+esc(b.houseId)+'">'+esc(b.door||b.houseId)+' · '+esc(money(b.outstanding))+'</option>').join('')+'</select></label><label>Amount received<input id=rmApiAmount type=number min=0.01 step=0.01 value="'+balances.find(b=>b.canSubmit).outstanding+'"></label><label>Payment date<input id=rmApiDate type=date max="'+rmDate()+'" value="'+rmDate()+'"></label><label>Received by<input id=rmApiReceiver maxlength=80></label>'+button('Submit for approval','rmApiSubmit()')+'</details>'
 }
 if((c.scopes.includes('rent:approve')||c.scopes.includes('rent:reject'))&&entries.some(p=>p.status==='waiting_approval')){
  html+='<details><summary>Review pending rent</summary><label>Payment<select id=rmApiPending>'+entries.filter(p=>p.status==='waiting_approval').map(p=>'<option value="'+esc(p.paymentId)+'">'+esc([balances.find(b=>b.houseId===p.houseId)?.door||p.houseId,money(p.amount),p.reference||p.paymentId].join(' · '))+'</option>').join('')+'</select></label>'
  if(c.scopes.includes('rent:approve'))html+='<label>Neighbor collector (if required)<input id=rmApiCollector maxlength=200></label>'+button('Approve selected payment',"rmApiDecision('rent.approve')")
  if(c.scopes.includes('rent:reject'))html+='<label>Rejection reason<input id=rmApiReason maxlength=1000></label>'+button('Reject selected payment',"rmApiDecision('rent.reject')")
  html+='</details>'
 }
 return html
}
function rmApiPaint(){const node=$('#rmApi');if(!locked&&page==='Rent'&&node)node.innerHTML=rmApiContent()}
function rmApiSelection(){
 const s=rmApiState;s.propertyId=$('#rmApiProperty')?.value||s.propertyId;s.month=$('#rmApiMonth')?.value||s.month||rmMonth();s.report=null;s.request=null;rmApiPaint()
}
function rmApiAmount(){
 const h=rmApiState.report?.balances.find(b=>b.houseId===$('#rmApiHouse')?.value)
 if(h&&$('#rmApiAmount'))$('#rmApiAmount').value=h.outstanding
}
async function rmApiAction(body,onSuccess){
 const s=rmApiState
 if(locked||page!=='Rent'||!edgeHost||s.busy)return
 s.busy=true;s.message='Connecting to Rental Manager…';rmApiPaint()
 try{const response=await api('rental-manager','POST',body);if(s!==rmApiState||locked||page!=='Rent')return;onSuccess(response,s)}
 catch(e){if(s===rmApiState&&!locked&&page==='Rent')s.message=String(e.message||'Rental API request failed.').slice(0,200)}
 finally{if(s===rmApiState){s.busy=false;rmApiPaint()}}
}
function rmApiApplyConnection(r,s){
 s.connection=r;s.report=null;s.request=null;s.propertyId=r.propertyIds?.includes(s.propertyId)?s.propertyId:r.propertyIds?.[0]||'';s.month=s.month||rmMonth()
 s.message=r.configured===false?'The server credential store is not configured.':r.connected?'API key connected. Select an apartment and month.':'No API key connected.'
}
function rmApiCheck(){return rmApiAction({action:'status'},rmApiApplyConnection)}
async function rmApiConnect(){
 const field=$('#rmApiToken');const token=field?.value.trim()
 if(!token){rmApiState.message='Paste a Rental Manager API key.';rmApiPaint();return}
 field.value=''
 return rmApiAction({action:'connect',token},rmApiApplyConnection)
}
async function rmApiDisconnect(){
 const s=rmApiState
 if(!await DSRuntime.review('Remove this saved connection? Revoke the key in Rental Manager if it must stop working everywhere.'))return
 if(s!==rmApiState||locked||page!=='Rent')return
 return rmApiAction({action:'disconnect'},rmApiApplyConnection)
}
function rmApiReport(){
 const s=rmApiState
 return rmApiAction({action:'rent.list',propertyId:s.propertyId,month:s.month||rmMonth()},(r,state)=>{state.report=r;state.message='Updated '+new Date().toLocaleTimeString()})
}
async function rmApiSubmit(){
 const s=rmApiState,h=s.report?.balances.find(b=>b.houseId===$('#rmApiHouse')?.value)
 const amount=Number($('#rmApiAmount')?.value),dateSent=$('#rmApiDate')?.value,receiver=$('#rmApiReceiver')?.value.trim()
 if(!h||!Number.isFinite(amount)||amount<=0||amount>h.outstanding||!dateSent||!receiver){s.message='Enter the received amount, date and receiver.';rmApiPaint();return}
 const input={action:'rent.submit',propertyId:s.propertyId,houseId:h.houseId,tenancyKey:h.tenancyKey,month:s.month,amount,dateSent,receiver}
 const signature=JSON.stringify(input)
 if(!s.request||s.request.signature!==signature)s.request={signature,id:crypto.randomUUID()}
 if(!await DSRuntime.review('Submit '+money(amount)+' cash rent for '+(h.door||h.houseId)+' in '+s.month+'? It will wait for approval.'))return
 if(s!==rmApiState||locked||page!=='Rent'||s.request?.signature!==signature)return
 return rmApiAction({...input,requestId:s.request.id},(r,state)=>{state.request=null;state.report=null;state.message='Rent entry '+r.reference+' · '+r.status+'. Reload monthly rent.'})
}
async function rmApiDecision(action){
 const s=rmApiState,p=s.report?.payments.find(p=>p.paymentId===$('#rmApiPending')?.value)
 if(!p)return
 const reason=$('#rmApiReason')?.value.trim()||'',neighborCollectedBy=$('#rmApiCollector')?.value.trim()||''
 if(action==='rent.reject'&&!reason){s.message='Enter a rejection reason.';rmApiPaint();return}
 if(!await DSRuntime.review((action==='rent.approve'?'Approve':'Reject')+' '+money(p.amount)+' for '+p.month+' ('+(p.reference||p.paymentId)+')? This updates Rental Manager'+(action==='rent.approve'?' and creates accounting entries.':'.')))return
 if(s!==rmApiState||locked||page!=='Rent'||!s.report?.payments.some(x=>x.paymentId===p.paymentId&&x.status==='waiting_approval'))return
 return rmApiAction({action,propertyId:s.propertyId,paymentId:p.paymentId,reason,neighborCollectedBy},(r,state)=>{state.report=null;state.message='Payment '+r.status+'. Reload monthly rent.'})
}
