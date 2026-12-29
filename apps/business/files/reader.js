import {scanner,readImage,surface,describe,canDescribe} from './scan.js'

const imageTypes=['jpg','jpeg','png','webp']
const extension=file=>file.name.toLowerCase().split('.').pop()
async function readPDF(data,options){
 const {signal,progress=()=>{},scanPage,stats}=options
 const pdf=await import('./pdf.min.mjs')
 signal.throwIfAborted()
 pdf.GlobalWorkerOptions.workerSrc=new URL('./pdf.worker.min.mjs',import.meta.url).href
 const task=pdf.getDocument({data,isEvalSupported:false,useSystemFonts:true,maxImageSize:25000000})
 const ocr=scanner(options)
 let render
 const cancel=()=>render?.cancel()
 signal.addEventListener('abort',cancel)
 try{
  const doc=await task.promise,lines=[]
  if(doc.numPages>100)throw Error('Choose a PDF with up to 100 pages.')
  if(scanPage&&(!Number.isInteger(scanPage)||scanPage<1||scanPage>doc.numPages))throw Error('Choose a page from 1 to '+doc.numPages+'.')
  stats.pages=doc.numPages
  let length=0
  for(let i=scanPage||1;i<=(scanPage||doc.numPages);i++){
   signal.throwIfAborted()
   progress('Reading page '+i+' of '+doc.numPages+'…')
   const page=await doc.getPage(i)
   try{
    let text=scanPage?'':(await page.getTextContent()).items.map(x=>x.str+(x.hasEOL?'\n':' ')).join('').trim()
    if(!text){
     if(stats.scans>=8){stats.skipped.push(i);continue}
     stats.currentPage=i
     stats.scans++
     const {width,height}=page.getViewport({scale:1})
     const {canvas,ctx,scale}=surface(width,height)
     try{
      signal.throwIfAborted()
      render=page.render({canvasContext:ctx,viewport:page.getViewport({scale})})
      await render.promise
      text=await ocr.scan(canvas,'Scanning page '+i+' of '+doc.numPages)
      if(!text)stats.skipped.push(i)
     }catch(e){
      signal.throwIfAborted()
      if(scanPage)throw e
      stats.skipped.push(i)
     }finally{render=null;canvas.width=canvas.height=0}
    }
    length+=text.length
    if(length>500000)throw Error('Choose a smaller document or scan a single page.')
    if(text)lines.push('Page '+i+'\n'+text)
   }finally{page.cleanup()}
  }
  return lines.join('\n\n')
 }finally{
  signal.removeEventListener('abort',cancel)
  ocr.stop()
  await task.destroy()
 }
}

export async function extract(file,options={}){
 if(!file.size||file.size>8*1024*1024)throw Error('Choose a nonempty file up to 8 MB.')
 const ext=extension(file)
 const signal=options.signal||new AbortController().signal
 signal.throwIfAborted()
 if(['txt','csv','md','tsv'].includes(ext))return file.text()
 if(imageTypes.includes(ext)){
  const signature=Array.from(new Uint8Array(await file.slice(0,12).arrayBuffer()),n=>n.toString(16).padStart(2,'0')).join('')
  if(!/^(ffd8ff|89504e470d0a1a0a|52494646.{8}57454250)/.test(signature))throw Error('Choose a JPEG, PNG or WebP image.')
  const canvas=await readImage(file,signal)
  const ocr=scanner({...options,signal})
  try{return await ocr.scan(canvas,'Recognizing text')}
  finally{ocr.stop();canvas.width=canvas.height=0}
 }
 const data=new Uint8Array(await file.arrayBuffer())
 if(ext==='pdf')return readPDF(data,{stats:{scans:0,skipped:[]},...options,signal})
 if(!['xlsx','docx'].includes(ext))throw Error('Choose JPEG, PNG, WebP, PDF, DOCX, XLSX, CSV, TSV, Markdown or plain text.')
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
 if(!document.getElementById('readerStyles')){
  const css=document.createElement('link')
  css.id='readerStyles';css.rel='stylesheet';css.href=new URL('./reader.css',import.meta.url).href
  document.head.append(css)
 }
 const d=document.createElement('dialog')
 d.className='fileReview'
 d.setAttribute('aria-labelledby','fileTitle')
 d.innerHTML=`<button class="exitFile">Close</button><h2 id="fileTitle">Ask a file</h2>
 <p>Photo, screenshot, PDF, Word, Excel or text · 8 MB max</p>
 <input type="file" aria-label="Choose document" accept=".jpg,.jpeg,.png,.webp,.pdf,.docx,.xlsx,.csv,.tsv,.txt,.md">
 <details><summary>How your file is read</summary>
 <p>JPG, PNG, WebP and scanned PDFs use English text recognition on this device. Up to 8 pages are scanned automatically. You can scan any one page separately. Check names, dates and numbers.</p>
 <p>Also supports DOCX, XLSX, CSV, TSV, TXT and Markdown. Spreadsheet values are raw. Formulas are not recalculated.</p></details>
 <p role="status"></p><button class="stopScan" hidden>Stop scan</button>
 <div class="scanOptions" hidden><label>Page <input type="number" aria-label="Page to scan" min="1" max="100" value="1"></label>
 <button class="onePage">Scan page</button><button class="allPages">Read full PDF</button></div>
 <figure hidden><canvas aria-label="File preview"></canvas><figcaption></figcaption></figure>
 <p class="visionNote" hidden>Image descriptions require a built-in vision model. You can still review any recognized text below.</p>
 <div class="vision" hidden><label>Ask about this image<input maxlength="240" value="Describe this image and point out important details."></label>
 <button>Ask on this device</button><output></output></div>
 <section hidden><input type="search" placeholder="Find text in this file" aria-label="Find text">
 <select aria-label="Excerpt"></select>
 <label>Text shared with AI<textarea rows="6" maxlength="800"></textarea></label>
 <label>Question<input class="question" maxlength="180" value="Summarize this excerpt and list any important dates or amounts."></label>
 <p>Only the question and edited text go to the selected provider when you choose Analyze excerpt. Remove private details first. Results stay in this panel until closed.</p>
 <select aria-label="File AI provider"><option>Gemini</option><option>Groq</option></select>
 <button class="askFile">Analyze excerpt</button><output></output></section>`
 document.body.append(d)
 const el=s=>d.querySelector(s)
 const picker=el('[type=file]'),search=el('[type=search]'),question=el('.question')
 const [select,provider]=d.querySelectorAll('select')
 const text=el('textarea'),panel=el('section'),out=el('section output'),status=el('[role=status]'),send=el('.askFile')
 const stop=el('.stopScan'),pdfTools=el('.scanOptions'),page=el('[type=number]')
 const preview=el('canvas'),figure=el('figure'),vision=el('.vision'),visual=el('.vision button'),answer=el('.vision output')
 let chunks=[],version=0,active,visionJob
 const reset=()=>{version++;out.textContent='';send.disabled=!text.value.trim()||!question.value.trim()}
 const clearPreview=()=>{
  visionJob?.abort()
  visionJob=null
  preview.width=preview.height=0
  el('.visionNote').hidden=vision.hidden=figure.hidden=true
  answer.textContent=''
  visual.disabled=false
 }
 const clean=()=>{
  version++
  active?.abort()
  clearPreview()
  chunks=[]
  d.remove()
  window.removeEventListener('disconnected',clean)
  window.removeEventListener('pagehide',clean)
 }
 el('.exitFile').onclick=()=>d.close()
 window.addEventListener('disconnected',clean)
 window.addEventListener('pagehide',clean)
 d.onclose=clean
 panel.oninput=reset
 select.onchange=()=>{text.value=chunks[select.value]||'';reset()}
 search.oninput=()=>{
  const q=search.value.toLowerCase()
  select.replaceChildren()
  chunks.forEach((s,i)=>{if(s.toLowerCase().includes(q))select.add(new Option('Excerpt '+(i+1)+' of '+chunks.length+' · '+s.slice(0,42),i))})
  if(!select.length)select.add(new Option('No matches','none'))
  select.onchange()
 }
 const read=async(scanPage=0)=>{
  active?.abort()
  clearPreview()
  panel.hidden=pdfTools.hidden=true
  chunks=[];search.value=text.value='';select.replaceChildren();reset()
  const file=picker.files[0]
  if(!file)return
  const job=active=new AbortController(),{signal}=job
  const stats={scans:0,skipped:[]},isPDF=extension(file)==='pdf'
  el('.vision input').value='Describe this image and point out important details.'
  const progress=msg=>{if(!signal.aborted)status.textContent=msg}
  const show=canvas=>{
   if(signal.aborted)return
   const ratio=Math.min(1,1080/Math.max(canvas.width,canvas.height))
   preview.width=Math.max(1,Math.round(canvas.width*ratio))
   preview.height=Math.max(1,Math.round(canvas.height*ratio))
   preview.getContext('2d').drawImage(canvas,0,0,preview.width,preview.height)
   el('figcaption').textContent=isPDF?'Page '+stats.currentPage+' · Scan preview':'Image preview · On this device'
   figure.hidden=false
  }
  picker.disabled=true;stop.hidden=false;progress('Reading locally…')
  try{
   const raw=(await extract(file,{signal,progress,preview:show,scanPage,stats})).trim()
   signal.throwIfAborted()
   if(!raw)throw Error('No readable text. Try a clearer image'+(isPDF?' or scan a single page.':'.'))
   if(raw.length>500000)throw Error('Choose a document with under 500,000 characters.')
   let part='',size=0
   for(const ch of raw){
    const n=ch.codePointAt(0),bytes=n<128?1:n<2048?2:n<65536?3:4
    if(size+bytes>780){chunks.push(part);part='';size=0}
    part+=ch;size+=bytes
   }
   chunks.push(part);search.oninput();panel.hidden=false
   const warning=stats.skipped.length?' · Unread pages '+stats.skipped.join(', ')+'. Scan individually below.':''
   progress(chunks.length+(chunks.length===1?' excerpt':' excerpts')+' · File stays on this device'+(figure.hidden?'':' · Check recognized text')+warning)
  }catch(e){
   if(signal.aborted){clearPreview();status.textContent='Stopped. Choose another file or retry.';picker.value=''}
   else progress('Cannot read file. '+e.message)
  }finally{
   if(job===active){
    stop.hidden=true;picker.disabled=false
    if(stats.pages&&!signal.aborted){page.max=stats.pages;pdfTools.hidden=false}
    if(!figure.hidden&&!isPDF){
     const available=await canDescribe()
     if(!signal.aborted){
      vision.hidden=!available
      el('.visionNote').hidden=available
      if(available&&!chunks.length)progress('No text extracted. You can ask about this image on your device.')
     }
    }
   }
  }
 }
 picker.onchange=()=>{page.value=1;read()}
 stop.onclick=()=>active?.abort()
 el('.onePage').onclick=()=>{if(page.value&&page.reportValidity())read(page.valueAsNumber)}
 el('.allPages').onclick=()=>read()
 el('.vision input').oninput=()=>{visionJob?.abort();visual.disabled=false;answer.textContent=''}
 visual.onclick=async()=>{
  const q=el('.vision input').value.trim()
  if(!q)return
  const {signal}=visionJob=new AbortController()
  visual.disabled=true;answer.textContent='Reading image on this device…'
  try{
   const result=await describe(preview,q,signal)
   if(!signal.aborted)answer.textContent=result
  }catch{if(!signal.aborted)answer.textContent='This browser could not describe the image on this device.'}
  finally{if(!signal.aborted)visual.disabled=false}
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
