if(!globalThis.dsReader){
 globalThis.dsReader=true
 let token,provider
 chrome.runtime.onMessage.addListener((msg,sender,reply)=>{
  if(sender.id!==chrome.runtime.id)return
  if(msg.type==='init'&&msg.site===location.origin&&sender.url===chrome.runtime.getURL('popup.html')){
   token=msg.token;provider=msg.name;reply(true);return
  }
  if(!token||token!==msg.token)return
  if(msg.type==='ping')return reply(true)
  if(msg.type!=='read')return
  const rows=[]
  function push(from,text){
   const body=(text||'').trim().slice(0,1800)
   if(!body||/\b(otp|one.time (password|code)|verification code|security code|passcode|password|cvv)\b/i.test(body))return
   if(!rows.some(x=>x.body===body&&x.from===from))rows.push({from:(from||'').trim().slice(0,150),body})
  }
  const sel=window.getSelection()
  if(sel?.rangeCount&&!sel.isCollapsed&&!sel.anchorNode?.parentElement?.closest('input,textarea,[contenteditable=true]'))push('',sel.toString())
  const wa=provider==='WhatsApp Web',gmail=provider==='Gmail'
  const query=wa?'#main .message-in .selectable-text, #pane-side [role=row], #pane-side [role=listitem]':gmail?'tr.zA, .adn .a3s':'[role=row], [role=listitem], .zmListItem, .zmlist-item, [data-testid*="mail-item"], [data-testid*="message-row"]'
  for(const el of document.querySelectorAll(query)){
   if(rows.length>=15)break
   const r=el.getBoundingClientRect()
   if(!r.width||!r.height||r.bottom<=0||r.top>=innerHeight||r.right<=0||r.left>=innerWidth||getComputedStyle(el).visibility!=='visible'||el.closest('nav,aside,[contenteditable=true],[aria-hidden=true]'))continue
   const get=q=>el.querySelector(q)?.innerText
   if(wa){
    const author=el.closest('#main')?document.querySelector('#main header span[title]'):el.querySelector('span[title]')
    push(author?.title,el.innerText)
   }else if(gmail){
    const source=el.closest('.adn')||el
    push(source.querySelector('[email]')?.getAttribute('email'),el.matches('tr')?[get('.bog'),get('.y2')].filter(Boolean).join(' ')||el.innerText:el.innerText)
   }else if(el.querySelector('[class*="subject" i],[class*="sender" i],[data-testid*="subject" i]')||el.matches('.zmListItem,.zmlist-item,[data-testid*="mail-item"],[data-testid*="message-row"]')){
    push(el.innerText.match(/[\w.+-]+@[\w.-]+\.[a-z]+/i)?.[0],el.innerText)
   }
  }
  reply(rows)
 })
}
