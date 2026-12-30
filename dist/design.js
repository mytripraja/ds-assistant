const glyphs={
 Connections:'M8 5v6m8-6v6M5 10h14v3a7 7 0 0 1-14 0zM12 20v3',
 Today:'M3 10 12 3l9 7v11H3z M9 21v-8h6v8',
 Chat:'M4 4h16v13H9l-5 4z M8 9h8M8 13h5',
 Inbox:'M3 13 6 4h12l3 9v7H3z M3 13h5l2 3h4l2-3h5',
 Transfer:'M5 16a5 5 0 0 1 1-10 7 7 0 0 1 13 3 4 4 0 0 1 0 8 M12 22V11m-4 4 4-4 4 4',
 Vehicle:'M3 17v-6l3-7h12l3 7v6zM3 11h18M6 14h2m8 0h2M5 17v3m14-3v3',
 Routines:'M5 6a9 9 0 1 1-2 8M5 2v5h5M12 7v5l4 2',
 Domains:'M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0M3 12h18M12 3q-8 9 0 18 8-9 0-18',
 Tasks:'M4 4h16v16H4zM8 12l3 3 6-7',
 Notes:'M5 3h14v13l-5 5H5zM8 8h8M8 12h5M14 21v-5h5',
 Billing:'M5 3h14v18l-4-2-3 2-3-2-4 2zM9 8h6M9 12h6',
 Expenses:'M20 7H4V5l13-2v4M4 7v13h16V7M20 11h-6v5h6',
 Rent:'M3 21h18M6 21V3h12v18M9 7h1m4 0h1m-6 4h1m4 0h1M10 21v-5h4v5',
 Payments:'M3 5h18v14H3zM3 10h18M6 15h4',
 Accounts:'M3 9l9-6 9 6H3zM6 12v5m6-5v5m6-5v5M3 20h18',
 Drafts:'M3 3l18 9-18 9 3-9zM6 12h15',
 Solar:'M7 12a5 5 0 1 0 10 0 5 5 0 1 0-10 0M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2',
 Planner:'M4 5h16v16H4zM4 10h16M8 3v4m8-4v4',
 Setup:'M4 6h7m4 0h5M4 12h2m4 0h10M4 18h10m4 0h2M11 4h4v4h-4zM6 10h4v4H6zM14 16h4v4h-4z',
 Lock:'M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3M12 14v3'
}
function symbol(p){return '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="'+(glyphs[p]||glyphs.Tasks)+'"/></svg>'}
const sections={'Daily overview':[...(cloudMode?['Chat','Today','Tasks','Connections','Inbox']:['Today','Chat','Tasks','Inbox']),'Planner','Routines','Notes'],...(cloudMode?{Business:['Leads','Mail','Documents','Reports','Settings']}:{}),Money:['Expenses','Payments','Billing','Accounts','Rent'],Services:['Solar','Domains','Vehicle'],Personal:['Drafts','Transfer','Setup']}
function navBar(){
 const link=p=>'<button '+(page===p?'class="on" aria-current="page"':'')+' onclick="go(\''+p+'\')">'+symbol(p)+(p==='Transfer'?'Devices':p)+'</button>'
 const more=Object.entries(sections).map(([label,items],i)=>'<div class=navGroup><small>'+label+'</small>'+(i?items:items.slice(4)).map(link).join('')+'</div>').join('')
 return sections['Daily overview'].slice(0,4).map(link).join('')+'<button class=moreKey aria-expanded=false aria-controls=morePages onclick="togglePages(this)"><svg width="20" height="19" viewBox="0 0 20 20" fill="currentColor"><circle cx="3" cy="10" r="2"/><circle cx="10" cy="10" r="2"/><circle cx="17" cy="10" r="2"/></svg>More</button><div id=morePages>'+more+'<button onclick="lock()">'+symbol('Lock')+'Lock</button></div>'
}
function togglePages(key){
 const open=$('#morePages').classList.toggle('expanded')
 key.setAttribute('aria-expanded',String(open))
 if(open)$('#morePages').scrollTop=0
}
function scenery(){
 const stars=Array.from({length:40},(_,i)=>'<circle cx="'+((i*97)%670)+'" cy="'+(12+(i*47)%144)+'" r="'+(i%3===0?1.8:.9)+'" fill="#fff" opacity=".65"/>').join('')
 let trees=''
 for(let i=0;i<105;i++){
  let x=i*7,y=284-57*Math.cos(x/108),h=8+(i*29)%32
  trees+='<path d="M'+x+' '+(y-h)+'l-7 '+h+'h14z" fill="#242857"/>'
 }
 return '<svg viewBox="0 0 700 340" preserveAspectRatio="xMidYMid slice" aria-hidden="true" class=scene><defs><linearGradient id=sky x2="0" y2="1"><stop stop-color="#464aab"/><stop offset=".56" stop-color="#e0affe"/><stop offset="1" stop-color="#ffba8f"/></linearGradient></defs><path fill="url(#sky)" d="M0 0h700v340H0z"/>'+stars+'<circle cx="456" cy="141" r="87" fill="#ffedcb" opacity=".12"/><circle cx="456" cy="141" r="62" fill="#fff1cb"/><path fill="#9985d4" d="M0 240L180 120 252 166 321 128 422 193 550 151 635 89 700 120V340H0Z"/><path fill="#6a64b5" d="M0 212L120 90 325 197 380 179 440 216 564 172 700 208V340H0Z"/><path fill="#484790" d="M0 296L123 178 325 261 469 229 570 234 700 132V340H0Z"/><path fill="#c8aff3" d="M250 257H580L460 340H240Z"/><path stroke="#ffe1b7" stroke-width="3" d="M420 264h72m-55 7h46m-58 8h65m-45 11h20"/>'+trees+'<path fill="#242857" d="M0 220Q150 240 292 332Q430 373 580 247L700 218V340H0Z"/></svg>'
}
function lockScreen(){
 if(!revision&&typeof restoreVault!=='undefined'&&restoreVault)return '<section class=entry><h2>Unlock your existing DS vault</h2><p>Your Google account has an encrypted cloud backup. Enter the original vault passphrase to restore your chat and records and enable encrypted sync on this device.</p><form id=unlock><input type=password required minlength=12 autocomplete=current-password placeholder="Original vault passphrase"><button class=on>Restore and enable sync</button></form><small>There is no passphrase recovery.</small></section>'
 return '<section class=welcome>'+scenery()+'<div><small>DS &nbsp; / &nbsp; PERSONAL ASSISTANT</small><h1>Your day,<br>in one place.</h1></div></section><section class=entry><h2>'+(revision?'Welcome back':'Set up your vault')+'</h2><p>'+(revision?'Unlock your desk to see today’s plans.':'Choose a unique passphrase you can remember. If you already use DS, enable encrypted sync on your original device and wait for Synced before setting up this device.')+'</p><form id=unlock><input type=password required minlength=12 autocomplete="'+(revision?'current-password':'new-password')+'" placeholder="Passphrase · 12+ characters">'+(revision?'':'<input type=password required autocomplete=new-password placeholder="Repeat passphrase">')+(!revision&&edgeHost?'<label>Storage<select id=startSync><option value=no>Only this device</option><option value=yes>Sync encrypted data with my other devices</option></select></label>':'')+'<button class=on>'+(revision?'Unlock DS':'Create encrypted vault')+' ↗</button></form><small>Auto-locks after 5 minutes. There is no passphrase recovery.</small></section>'
}
function decorate(html){
 if(page==='Today'&&!cloudMode){
  html=html.replace('<section class=hero>','<section class=hero><button type=button class=orb aria-label="Start conversation" onclick="go(&quot;Chat&quot;);startTalk()"><i></i><i></i><i></i></button>').replace('What’s on your mind?','Ask DS').replace('◉ Listen','◉ Listen')
  const metrics=html.match(/<div class=grid><div class=card><small>Open tasks[\s\S]*?<\/div><\/div>/)
  if(metrics)html=html.replace(metrics[0],'').replace('</section>',()=>'</section>'+metrics[0])
  const targets=['Tasks','Expenses','Rent']
  let n=0
  html=html.replace(/<div class=card><small>/g,()=>{const t=targets[n++];return t?'<div class=card><button class=metric onclick="go(\''+t+'\')" aria-label="Open '+t+'">'+symbol(t)+'</button><small>':'<div class=card><small>'})
 }
 return '<div class=topline><small>'+(Object.keys(sections).find(k=>sections[k].includes(page))||'Workspace').toUpperCase()+'</small>'+(cloudMode&&page==='Chat'&&typeof modeButton==='function'?modeButton():'')+'<button class=themeKey aria-label="Switch colour theme" onclick="switchTheme(this)">'+(document.body?.classList?.contains?.('light')?'☾':'☀')+'</button><button class=state onclick="go(\'Transfer\')">'+symbol('Transfer')+'<span data-sync>'+esc(canCloud()?cloudStatus:'Device only · Set up sync')+'</span></button></div>'+html+(cloudMode&&page!=='Chat'?'<button class="dsFloat" aria-label="Open DS chat" onclick="go(&quot;Chat&quot;)">✦ Ask DS</button>':'')
}
function spendingWeek(){
 const entries=group('Expense')
 const days=Array.from({length:7},(_,i)=>{
  const date=offsetDate(day,i-6)
  return {date,label:new Date(date+'T12:00').toLocaleDateString('en-IN',{weekday:'short'}),value:total(entries.filter(x=>x.date===date))}
 })
 const peak=Math.max(1,...days.map(d=>d.value))
 return '<section class="card week"><small>Spending · Last 7 days</small><strong>'+money(days.reduce((a,d)=>a+d.value,0))+'</strong><div class=bars>'+days.map(d=>'<button title="'+d.date+' · '+money(d.value)+'" aria-label="'+d.date+' · '+money(d.value)+'" onclick="period=\''+d.date+'\';go(\'Expenses\')"><i><b style="height:'+Math.max(0,100*d.value/peak)+'%"></b></i>'+d.label+'</button>').join('')+'</div><small>Tap a day to review expenses</small></section>'
}

function switchTheme(key){
 const light=!document.body?.classList?.contains?.('light')
 localStorage.dsTheme=light?'light':'dark'
 document.body.classList.toggle('light',light)
 key.textContent=light?'☾':'☀'
}
if(localStorage.dsTheme==='light'||(cloudMode&&!localStorage.dsTheme))document.body.classList.add('light')
