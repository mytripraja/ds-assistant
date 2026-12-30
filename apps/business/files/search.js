export function openSearch(search,ask){
 if(document.querySelector('.fileReview'))return
 const d=document.createElement('dialog')
 d.className='fileReview'
 d.setAttribute('aria-label','Web search')
 d.innerHTML=`<button class="exitFile">Close</button><h2>Web search</h2>
 <p>Only your search terms go to Google News India and English Wikipedia. Keep private details out.</p>
 <form><input required maxlength="140" type="search" aria-label="Search terms" placeholder="Solar subsidies in Karnataka"><button>Search</button></form>
 <p role="status"></p><div></div><section hidden>
 <p>Send the first three headlines or snippets to Gemini for a brief summary. Full articles are excluded.</p>
 <button>Summarize sources</button><output></output></section>`
 document.body.append(d)
 const el=s=>d.querySelector(s),input=el('input'),list=el('div'),status=el('[role=status]'),panel=el('section'),summary=el('section button'),out=el('output')
 let version=0
 const clear=()=>{version++;list.replaceChildren();status.textContent=out.textContent='';panel.hidden=true;summary.disabled=false;summary.onclick=null}
 const close=()=>{
  clear();d.remove()
  for(const key of ['disconnected','pagehide'])window.removeEventListener(key,close)
 }
 for(const key of ['disconnected','pagehide'])window.addEventListener(key,close)
 d.onclose=close
 el('button').onclick=()=>d.close()
 input.oninput=clear
 function add(tag,text,url){
  const node=document.createElement(tag)
  node.textContent=text
  if(url){node.href=url;node.target='_blank';node.rel='noopener noreferrer'}
  list.append(node)
 }
 el('form').onsubmit=async e=>{
  e.preventDefault();clear()
  const query=input.value.trim(),v=version
  if(!query)return
  add('a','More results on Google ↗','https://www.google.com/search?q='+encodeURIComponent(query))
  status.textContent='Searching…'
  try{
   const data=await search({query})
   if(v!==version)return
   const refs=[]
   for(const [key,title] of [['news','Google News · India'],['wiki','Wikipedia']]){
    add('h3',title)
    const rows=data[key]
    if(!rows?.length)add('p',rows?'No matches.':'Source unavailable. Try again later.')
    for(const row of rows||[]){
     if(!/^https:\/\/(news\.google\.com|en\.wikipedia\.org)\//.test(row.url))continue
     const name='['+(refs.length+1)+'] '+row.title
     refs.push(name+' '+row.info)
     add('a',name+' ↗',row.url);add('p',row.info)
    }
   }
   status.textContent=refs.length?refs.length+' results · Checked '+new Date().toLocaleTimeString():'No results available.'
   panel.hidden=!refs.length
   summary.onclick=async()=>{
    summary.disabled=true;out.textContent='Summarizing…'
    try{
     const text=refs.slice(0,3).map(s=>Array.from(s).slice(0,155).join('')).join('\n')
     const result=await ask({provider:'Gemini',text,question:'Summarize only these excerpts. Cite each claim by source number [1], [2] or [3]. No URLs. Flag uncertainty.'})
     if(v===version)out.textContent=result
    }catch(err){if(v===version)out.textContent=err.message}
    finally{if(v===version)summary.disabled=false}
   }
  }catch(err){if(v===version)status.textContent=err.message}
 }
 d.showModal();input.focus()
}
