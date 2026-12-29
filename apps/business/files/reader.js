// Client-side only. PDF.js 5.4.624 and fflate 0.8.2 are served locally.
export async function extract(file){
 if(!file.size||file.size>8*1024*1024)throw Error('Choose a nonempty file up to 8 MB.')
 const ext=file.name.toLowerCase().split('.').pop()
 if(['txt','csv','md','tsv'].includes(ext))return file.text()
 const data=new Uint8Array(await file.arrayBuffer())
 if(ext==='pdf'){
  const pdf=await import('./pdf.min.mjs')
  pdf.GlobalWorkerOptions.workerSrc=new URL('./pdf.worker.min.mjs',import.meta.url).href
  const task=pdf.getDocument({data,isEvalSupported:false,useSystemFonts:true})
  try{
   const doc=await task.promise,lines=[]
   if(doc.numPages>100)throw Error('Choose a PDF with up to 100 pages.')
   for(let i=1;i<=doc.numPages;i++){
    const page=await doc.getPage(i)
    const text=(await page.getTextContent()).items.map(x=>x.str+(x.hasEOL?'\n':' ')).join('').trim()
    if(text)lines.push('Page '+i+'\n'+text)
    page.cleanup()
   }
   return lines.join('\n\n')
  }finally{await task.destroy()}
 }
 if(!['xlsx','docx'].includes(ext))throw Error('Choose PDF, DOCX, XLSX, CSV, TSV, Markdown or plain text.')
 const {unzipSync}=await import('./fflate.js')
 let total=0
 const parts=unzipSync(data,{filter:x=>{
  if(!/^(word\/document|xl\/(sharedStrings|worksheets\/sheet\d+))\.xml$/.test(x.name))return false
  total+=x.originalSize
  if(total>12*1024*1024)throw Error('Office document is too large to preview.')
  return true
 }})
 function xml(key){
  const raw=new TextDecoder().decode(parts[key])
  if(/<!DOCTYPE/i.test(raw))throw Error('Unsupported XML')
  const doc=new DOMParser().parseFromString(raw,'application/xml')
  if(doc.querySelector('parsererror'))throw Error('Invalid Office XML')
  return doc
 }
 const nodes=(n,k)=>Array.from(n.getElementsByTagNameNS('*',k))
 const string=n=>nodes(n,'t').map(x=>x.textContent).join('')
 if(ext==='docx')return nodes(xml('word/document.xml'),'p').map(string).join('\n')
 const shared=parts['xl/sharedStrings.xml']?nodes(xml('xl/sharedStrings.xml'),'si').map(string):[]
 return Object.keys(parts).filter(k=>k.includes('worksheets/')).sort((a,b)=>a.localeCompare(b,'en',{numeric:true})).map(k=>{
  const rows=nodes(xml(k),'row').map(r=>nodes(r,'c').map(c=>{
   const type=c.getAttribute('t'),v=nodes(c,'v')[0]?.textContent
   const value=type==='s'?shared[v]:type==='inlineStr'?string(c):v
   return (c.getAttribute('r')||'')+' '+(value??'')
  }).join(' | '))
  return k.split('/').pop().slice(0,-4)+'\n'+rows.join('\n')
 }).join('\n\n')
}

export function openReader(ask){
 if(document.querySelector('.fileReview'))return
 const d=document.createElement('dialog')
 d.className='fileReview'
 d.innerHTML=`<button class="exitFile">Close</button><h2>Ask a file</h2>
 <p>PDF with text, DOCX, XLSX, CSV, TSV, TXT or Markdown · 8 MB max. Spreadsheet values are raw. Formulas are not recalculated.</p>
 <input type="file" aria-label="Choose document" accept=".pdf,.docx,.xlsx,.csv,.tsv,.txt,.md">
 <p role="status"></p><section hidden>
 <input type="search" placeholder="Find text in this file" aria-label="Find text">
 <select aria-label="Excerpt"></select>
 <label>Text shared with AI<textarea rows="6" maxlength="800"></textarea></label>
 <label>Question<input maxlength="180" value="Summarize this excerpt and list any important dates or amounts."></label>
 <p>Only this question and excerpt go to the selected provider. Remove private details first. Results stay in this panel until closed.</p>
 <select aria-label="File AI provider"><option>Gemini</option><option>Groq</option></select>
 <button class="askFile">Analyze excerpt</button><output></output></section>`
 document.body.append(d)
 const [picker,search,question]=d.querySelectorAll('input')
 const [select,provider]=d.querySelectorAll('select')
 const text=d.querySelector('textarea'),panel=d.querySelector('section'),out=d.querySelector('output'),status=d.querySelector('[role=status]'),send=d.querySelector('.askFile')
 d.querySelector('button').onclick=()=>d.close()
 const clean=()=>{d.remove();window.removeEventListener('disconnected',clean);window.removeEventListener('pagehide',clean)}
 window.addEventListener('disconnected',clean)
 window.addEventListener('pagehide',clean)
 d.onclose=clean
 let chunks=[],version=0
 const reset=()=>{version++;out.textContent='';send.disabled=false}
 d.oninput=reset
 select.onchange=()=>{reset();text.value=chunks[select.value]||'';send.disabled=!text.value}
 search.oninput=()=>{
  const q=search.value.toLowerCase()
  select.replaceChildren()
  chunks.forEach((s,i)=>{if(s.toLowerCase().includes(q))select.add(new Option('Excerpt '+(i+1)+' of '+chunks.length+' · '+s.slice(0,42),i))})
  if(!select.length)select.add(new Option('No matches','none'))
  select.onchange()
 }
 picker.onchange=async()=>{
  reset();panel.hidden=true;chunks=[];search.value=''
  const file=picker.files[0]
  if(!file)return
  picker.disabled=true;status.textContent='Reading locally…'
  try{
   const raw=(await extract(file)).trim()
   if(!raw)throw Error('No readable text. Scanned pages need OCR.')
   if(raw.length>500000)throw Error('Choose a document with under 500,000 characters.')
   let part='',size=0
   for(const ch of raw){
    const n=ch.codePointAt(0),bytes=n<128?1:n<2048?2:n<65536?3:4
    if(size+bytes>780){chunks.push(part);part='';size=0}
    part+=ch;size+=bytes
   }
   chunks.push(part);search.oninput();panel.hidden=false
   status.textContent=chunks.length+' excerpts · File stays on this device'
  }catch(e){status.textContent='Cannot read file. '+e.message}
  finally{picker.disabled=false}
 }
 send.onclick=async()=>{
  const v=++version
  if(!text.value.trim()||!question.value.trim()){out.textContent='Enter a question and an excerpt.';return}
  send.disabled=true;out.textContent='Analyzing…'
  try{
   const result=await ask({provider:provider.value,text:text.value,question:question.value})
   if(v===version)out.textContent=result
  }catch(e){if(v===version)out.textContent=e.message}
  finally{if(v===version)send.disabled=false}
 }
 d.showModal()
}
