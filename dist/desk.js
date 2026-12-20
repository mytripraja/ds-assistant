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
function paid(id){
 const x=record(id),loan=x.kind==='Loan',plan=loan&&projection(+x.balance,+x.rate,+x.amount)
 if(loan&&!plan)return alert('Check EMI and interest rate.')
 const amount=loan?Math.min(+x.amount,+x.balance+plan.interest):+x.amount
 if(!confirm('Record '+money(amount)+' paid for '+x.title+' on this device? Verify against your statement. No transfer will occur.'))return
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
 return '<div class=card>Estimated loan balance<strong>'+money(loans.reduce((s,x)=>s+Number(x.balance),0))+'</strong>'+loans.filter(x=>!x.done).length+' active loans · '+group('Recurring').length+' recurring bills</div>'+
 '<h2>Payment schedule</h2>'+schedule().map(scheduledRow).join('')+
 '<h2>Add loan</h2><p>Estimate based on fixed monthly reducing balance and constant EMI. Fees, rate changes and prepayments are excluded.</p>'+
 formBox('Loan',field('title','Loan nickname')+amt('balance','Principal outstanding ₹')+amt('rate','Annual rate %','0')+amt('amount','EMI ₹')+due('Next EMI'),'Save loan')+
 '<h2>Insurance and utilities</h2>'+formBox('Recurring','<select name=category>'+opts(['Insurance','Postpaid','Wi-Fi','Electricity','Other'])+'</select>'+field('title','Provider or nickname')+amt('amount','Expected bill ₹')+due('Next deadline')+'<label>Months between bills<select name=interval>'+opts([1,2,3,6,12])+'</select></label>','Save schedule')+
 '<h2>Payment history</h2>'+group('Payment').map(x=>item(x,x.date+' · '+money(x.amount)+' · due '+x.forDate)).join('')+'<small>Deleting a history entry does not reverse the schedule.</small>'
}
function accounts(){
 let list=group('Account')
 return '<p>Local labels only. Use nicknames. Never enter passwords, OTPs or full bank numbers.</p>'+formBox('Account','<select name=channel>'+opts(['Bank','Email','WhatsApp'])+'</select>'+field('title','Account nickname'),'Add account')+
 ['Bank','Email','WhatsApp'].map(k=>'<h2>'+k+' · '+list.filter(x=>x.channel===k).length+'</h2>'+list.filter(x=>x.channel===k).map(x=>item(x,k==='Bank'?'Net recorded transactions '+money(group('Transaction').filter(t=>t.account===x.id).reduce((a,t)=>a+Number(t.amount)*(t.direction==='Credit'?1:-1),0)):'Manual handoff')).join('')).join('')+
 '<h2>Bank transactions</h2><p>Paste a redacted transaction alert to prefill the amount and direction. Check the date and account before saving.</p><textarea id=alertText autocomplete=off placeholder="INR 450 debited"></textarea>'+button('Read locally','parseAlert()')+formBox('Transaction',accountSelect(['Bank'])+field('title','Description')+due('Date')+amt('amount','Amount ₹')+'<select name=direction>'+opts(['Debit','Credit'])+'</select>','Log transaction')+
 group('Transaction').map(x=>item(x,(record(x.account)?.title||'Removed account')+' · '+x.date+' · '+x.direction+' '+money(+x.amount))).join('')
}
function accountSelect(kinds){return '<select name=account required><option value="">Choose account</option>'+group('Account').filter(x=>kinds.includes(x.channel)).map(x=>'<option value="'+x.id+'">'+esc(x.channel+' · '+x.title)+'</option>').join('')+'</select>'}
function drafts(){
 return '<p>Add account labels in Accounts. To reply, open the original conversation after copying the approved text. Verify the sender and recipient in the destination app.</p>'+
 formBox('Draft',accountSelect(['Email','WhatsApp'])+field('title','Recipient or conversation')+'<textarea name=body required placeholder="Message or reply"></textarea>','Save for review')+
 group('Draft').map(x=>item(x,(record(x.account)?.title||'Removed account')+' · '+x.body,act('Review','review',x))).join('')
}
async function review(id){
 let x=record(id),a=record(x.account)
 if(!a)return alert('Account missing')
 if(!confirm('From '+a.title+' via '+a.channel+'\nTo '+x.title+'\n\n'+x.body+'\n\nApprove handoff? The destination app or clipboard can access this text. You must still press Send.'))return
 if(a.channel==='Email'&&/^[\w.+-]+@[\w.-]+\.[a-z]+$/i.test(x.title))location.href='mailto:'+x.title+'?body='+encodeURIComponent(x.body)
 else try{await navigator.clipboard.writeText(x.body);alert('Copied. Paste into the correct chat or reply and check it before sending.')}catch{alert('Clipboard unavailable. No message sent.')}
}
function solar(){
 let readings=group('Solar').sort((a,b)=>b.date.localeCompare(a.date))
 let sum=xs=>xs.reduce((n,x)=>n+Number(x.kwh),0).toFixed(2)
 let today=readings.filter(x=>x.date===day)
 return '<h2>Daily solar report</h2><div class=card>Today<strong>'+(today.length?sum(today)+' kWh':'No reading')+'</strong>Month to date · '+sum(readings.filter(x=>x.date.startsWith(month)&&x.date<=day))+' kWh</div><p>Enter daily generation from iSolarCloud for each plant. Live monitoring is disconnected.</p>'+formBox('Solar',field('title','Plant')+due('Generation date')+amt('kwh','Daily kWh','0'),'Save reading')+readings.map(x=>item(x,x.date+' · '+x.kwh+' kWh')).join('')
}
function toolsPage(){
 return '<h2>Event or function</h2>'+formBox('Event',field('title','Event name')+due('Date')+field('time','Local time','time'),'Save event')+group('Event').map(x=>item(x,x.date+' · '+x.time,act('Calendar','eventDate',x))).join('')+
 '<h2>Notepad</h2>'+formBox('Memo','<textarea required name=title placeholder="Keep a permanent note"></textarea>','Save note')+group('Memo').map(x=>item(x,x.date)).join('')
}
function submitDesk(f){
 let x={date:day,...Object.fromEntries(new FormData(f)),kind:f.dataset.desk}
 x.title=x.title.trim()
 if(!x.title)return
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
