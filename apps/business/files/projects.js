export function showProjects(request,open){
 if(document.querySelector('.fileReview'))return
 const d=document.createElement('dialog')
 d.className='fileReview'
 d.setAttribute('aria-label','Projects')
 d.innerHTML=`<button class="exitFile">Close</button><h2>Projects</h2>
 <p>${open?'Group chats and records without changing the originals. Shared folders expose only their names and CRM items to linked CRM sessions.':'Connect to Assistant to organize CRM records. New folders here are shared with Assistant.'}</p>
 <select aria-label="Project"></select>
 <button class="refresh">Refresh</button> <button class="new">New project</button>
 <button class="edit" hidden>Edit project</button>
 <section hidden><input aria-label="Project name" maxlength="64" placeholder="Project name">
 <label><input type="checkbox"> Share folder with CRM</label>
 <button class="save">Save project</button> <button class="cancel">Cancel</button>
 <button class="remove" hidden>Remove folder</button></section>
 <input type="search" aria-label="Search project" placeholder="Find by name, date or type">
 <p role="status"></p><div></div>`
 document.body.append(d)
 const el=s=>d.querySelector(s),select=el('select'),list=el('div'),status=el('[role=status]'),search=el('[type=search]')
 const panel=el('section'),name=el('[maxlength]'),share=el('[type=checkbox]')
 el('label').hidden=!open
 share.style.width='auto'
 let state,editing='',busy=false
 const close=()=>{d.remove();window.removeEventListener('disconnected',close);window.removeEventListener('pagehide',close)}
 el('.exitFile').onclick=()=>d.close()
 d.onclose=close
 window.addEventListener('disconnected',close)
 window.addEventListener('pagehide',close)
 function draw(){
  if(!state)return
  list.replaceChildren()
  el('.edit').hidden=!open||!select.value||select.value==='all'
  const rows=state.items.filter(x=>(select.value==='all'||select.value===x.folder)&&[x.title,x.type,x.detail].join(' ').toLowerCase().includes(search.value.trim().toLowerCase()))
  status.textContent=rows.length?rows.length+' items':'No items here. Choose All items to move records into a project.'
  for(const x of rows){
   const card=document.createElement('article'),title=document.createElement('strong'),meta=document.createElement('p'),move=document.createElement('select')
   title.textContent=x.title
   meta.textContent=[x.type,x.detail].filter(Boolean).join(' · ')
   move.setAttribute('aria-label','Move '+x.title)
   move.add(new Option('Unfiled',''))
   for(const f of state.folders)move.add(new Option(f.title,f.id))
   move.value=x.folder
   move.onchange=()=>run({op:'move',ref:x.ref,from:x.folder,id:move.value})
   card.append(title,meta,move)
   if(open&&['Chat','Task','Document','Event','Memo'].includes(x.type)){
    const btn=document.createElement('button')
    btn.textContent=x.type==='Chat'?'Open chat':'Open module'
    btn.onclick=()=>{d.close();open(x.ref)}
    card.append(btn)
   }
   list.append(card)
  }
 }
 async function run(q={}){
  if(busy)return
  busy=true
  const current=select.value
  status.textContent=q.op?'Saving…':'Loading…'
  for(const b of d.querySelectorAll('button:not(.exitFile),input,select'))b.disabled=true
  try{
   state=await request(q)
   select.replaceChildren(new Option('All items','all'),new Option('Unfiled',''))
   for(const f of state.folders)select.add(new Option(f.title,f.id))
   if(state.folders.some(f=>f.id===current)||current===''&&q.op)select.value=current
   panel.hidden=true
   draw()
   if(q.op)status.textContent='Saved in Assistant · '+status.textContent
  }catch(e){draw();status.textContent=e.message}
  finally{
   busy=false
   for(const b of d.querySelectorAll('button,input,select'))b.disabled=false
  }
 }
 function form(f){
  editing=f?.id||''
  name.value=f?.title||''
  share.checked=!!f?.shared
  el('.remove').hidden=!f
  el('.remove').textContent='Remove folder'
  panel.hidden=false;name.focus()
 }
 el('.new').onclick=()=>form()
 el('.edit').onclick=()=>form(state.folders.find(f=>f.id===select.value))
 el('.save').onclick=()=>run({op:editing?'rename':'create',id:editing,title:name.value,shared:share.checked})
 el('.remove').onclick=e=>{
  if(e.target.textContent==='Remove folder'){e.target.textContent='Confirm removal and keep items';return}
  run({op:'remove',id:editing})
 }
 el('.cancel').onclick=()=>panel.hidden=true
 el('.refresh').onclick=()=>run()
 select.onchange=()=>{panel.hidden=true;search.value='';draw()}
 search.oninput=draw
 d.showModal();run()
}
