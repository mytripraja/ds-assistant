// Run after the Pages build. This uses temporary browser tooling, synthetic images and loopback only.
import {execFileSync} from 'node:child_process'
import {createRequire} from 'node:module'
import {createServer} from 'node:http'
import {mkdtemp,readFile,rm} from 'node:fs/promises'
import {join,resolve,extname} from 'node:path'
import {tmpdir} from 'node:os'
import assert from 'node:assert/strict'

const root=resolve(process.argv[2]||'apps/business')
const fixture=await mkdtemp(join(tmpdir(),'ds-scan-test-'))
const badRequests=[]
const types={'.mjs':'text/javascript','.js':'text/javascript','.html':'text/html','.css':'text/css','.gz':'application/octet-stream'}
const server=createServer(async(req,res)=>{
 const path=new URL(req.url,'http://localhost').pathname
 if(req.method!=='GET'||path.startsWith('/api/'))badRequests.push(path)
 try{
  const name=resolve(root,'.'+(path==='/'?'/index.html':path))
  if(!name.startsWith(root+'/'))throw Error()
  const body=await readFile(name)
  res.writeHead(200,{'Content-Type':types[extname(name)]||'application/octet-stream'});res.end(body)
 }catch{res.writeHead(404);res.end()}
})
let browser
try{
 execFileSync('npm',['install','--prefix',fixture,'--ignore-scripts','--no-audit','--no-fund','--no-save',
  'playwright-core@1.56.1','@sparticuz/chromium@141','pdf-lib@1.17.1'],{stdio:'inherit'})
 const require=createRequire(join(fixture,'runner.cjs'))
 const {default:chrome}=await import(require.resolve('@sparticuz/chromium'))
 const {PDFDocument}=require('pdf-lib')
 await new Promise(r=>server.listen(0,'127.0.0.1',r))
 const origin='http://127.0.0.1:'+server.address().port
 browser=await require('playwright-core').chromium.launch({
  executablePath:await chrome.executablePath(),args:chrome.args.filter(arg=>!arg.includes('disable-web-security'))
 })
 const page=await browser.newPage({viewport:{width:390,height:844},serviceWorkers:'block'})
 page.setDefaultTimeout(35000)
 page.on('pageerror',e=>console.warn('Page error',e.message.slice(0,180)))
 page.on('console',m=>{if(m.type()==='error')console.warn('Browser',m.text().slice(0,160))})
 // Keep the deployed shell CSP and styles. Stub only the host application's API callback.
 await page.route('**/*',async route=>{
  const url=new URL(route.request().url())
  if(url.origin!==origin){badRequests.push(url.origin);return route.abort()}
  if(url.pathname==='/'){
   const html=await readFile(join(root,'index.html'),'utf8')
   const head=html.split(/<body\b|<header\b|<main\b/i)[0].replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'')
   return route.fulfill({body:head+'<body></body>',contentType:'text/html'})
  }
  return route.continue()
 })
 await page.goto(origin)
 const png=Buffer.from(await page.evaluate(async()=>{
  const {openReader}=await import('/files/reader.js')
  window.calls=[]
  openReader(async body=>{window.calls.push(body);return 'Test response'})
  const c=document.createElement('canvas')
  c.width=940;c.height=220
  const ctx=c.getContext('2d')
  ctx.fillStyle='white';ctx.fillRect(0,0,940,220)
  ctx.fillStyle='black';ctx.font='78px sans-serif';ctx.fillText('Invoice 425',100,138)
  return c.toDataURL().split(',')[1]
 }),'base64')
 const pdf=await PDFDocument.create()
 const image=await pdf.embedPng(png)
 pdf.addPage([550,200]).drawText('Private text',{x:20,y:100})
 pdf.addPage([550,200]).drawImage(image,{x:40,y:45,width:470,height:110})
 const scanned=Buffer.from(await pdf.save())
 const picker=page.getByLabel('Choose document')
 const status=page.locator('.fileReview [role=status]')
 const result=page.locator('.fileReview textarea')
 async function read(name,mimeType,buffer){
  await picker.setInputFiles({name,mimeType,buffer})
  await page.locator('.fileReview input[type=file]:enabled').waitFor()
  console.log('File test',name,await status.innerText())
  return result.inputValue()
 }
 assert.match(await read('invoice.png','image/png',png),/Invoice\s+425/i)
 assert.equal(await page.locator('.fileReview').evaluate(d=>d.scrollWidth<=d.clientWidth+1),true)
 const conversions=await page.evaluate(()=>{
  const c=document.querySelector('.fileReview canvas')
  return ['image/jpeg','image/webp'].map(mime=>c.toDataURL(mime).split(',')[1])
 })
 assert.match(await read('invoice.jpg','image/jpeg',Buffer.from(conversions[0],'base64')),/Invoice\s+425/i)
 // Verify the on-device branch with a stub. Test cancellation before a model or image can finish.
 await page.evaluate(()=>{
  Object.defineProperty(window,'LanguageModel',{configurable:true,value:{
   availability:async()=> 'available',
   create:async()=>({
    prompt:async turns=>turns[0].content[1].value instanceof HTMLCanvasElement?'Local test description':'Unexpected input',
    destroy:()=>{window.destroyed=true}
   })
  }})
 })
 assert.match(await read('invoice.webp','image/webp',Buffer.from(conversions[1],'base64')),/Invoice\s+425/i)
 await page.locator('.vision button').click()
 await page.getByText('Local test description').waitFor()
 assert.equal(await page.evaluate(()=>window.destroyed),true)
 await page.evaluate(()=>{
  const input=document.querySelector('.fileReview input[type=file]')
  input.dispatchEvent(new Event('change'))
  document.querySelector('.fileReview .stopScan').click()
 })
 await page.getByText('Stopped. Choose another file or retry.').waitFor()
 assert.equal(await result.isVisible(),false)
 console.log('PASS: JPEG, WebP, stubbed local description and Stop scan')
 const mixed=await read('receipt.pdf','application/pdf',scanned)
 assert.match(mixed,/Page 1\s+Private text/)
 assert.match(mixed,/Page 2\s+Invoice\s+425/i)
 await page.getByLabel('Page to scan').fill('2')
 await page.locator('.onePage').click()
 await page.locator('.fileReview input[type=file]:enabled').waitFor()
 assert.doesNotMatch(await result.inputValue(),/Private/)
 assert.match(await result.inputValue(),/Invoice\s+425/i)
 assert.equal(await page.evaluate(()=>calls.length),0)
 await result.fill('Reviewed total')
 await page.locator('.askFile').click()
 await page.getByText('Test response').waitFor()
 const submitted=await page.evaluate(()=>calls)
 assert.deepEqual(Object.keys(submitted[0]).sort(),['provider','question','text'])
 assert.equal(submitted[0].text,'Reviewed total')
 assert.equal(submitted.length,1)
 await read('bad.png','image/png',Buffer.from('invalid'))
 assert.match(await status.innerText(),/Cannot read/)
 assert.equal(await result.isVisible(),false)
 assert.match(await read('text.csv','text/csv',Buffer.from('Invoice,425')),/Invoice,425/)
 await page.evaluate(()=>window.dispatchEvent(new Event('disconnected')))
 assert.equal(await page.locator('.fileReview').count(),0)
 assert.deepEqual(badRequests,[])
 console.log('PASS: mobile reader, local PNG OCR, mixed PDF, selected page, edited excerpt only, invalid image, CSV and disconnect')
 // Enter through each application's real button. Serve compiled assets locally and stub the account.
 await page.unroute('**/*')
 const assistant=process.argv[2]==='.pages'
 const site=assistant?'https://assistant.deepusiva.com':'https://deepusiva-business.pages.dev'
 const chat=[]
 await page.route('**/*',async route=>{
  const req=route.request(),url=new URL(req.url())
  if(url.origin!==site)return route.abort()
  if(url.pathname.startsWith('/api/')){
   if(url.pathname==='/api/chat'){
    chat.push(req.postDataJSON())
    return route.fulfill({json:{answer:'Sandbox response'}})
   }
   return route.fulfill({json:{sync:true,ai:true}})
  }
  const path=resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname))
  if(!path.startsWith(root+'/'))return route.abort()
  try{return await route.fulfill({path,contentType:types[extname(path)]||'application/octet-stream'})}
  catch{return route.abort()}
 })
 await page.goto(site+(assistant?'/#chat':'/'))
 if(assistant){
  await page.waitForSelector('#unlock input')
  for(const field of await page.locator('#unlock input').all())await field.fill('test-vault-only-3059')
  await page.locator('#unlock button').click()
  await page.locator('.dsMore summary').click()
  await page.locator('.threadPicker').getByText('File',{exact:true}).click()
 }else {await page.locator('.dsMore summary').click();await page.locator('#fileReader').click()}
 await picker.waitFor()
 assert.match(await read('invoice.png','image/png',png),/Invoice\s+425/i)
 assert.equal(chat.length,0)
 await result.fill('Reviewed amount only')
 await page.locator('.askFile').click()
 if(assistant){
  await page.getByText('Sandbox response').waitFor()
  assert.equal(chat.length,1)
  assert.equal(chat[0].readOnly,true)
  assert.deepEqual(chat[0].context,[])
  assert.match(chat[0].message,/Reviewed amount only/)
  assert.doesNotMatch(JSON.stringify(chat),/Invoice|425|image\/png/i)
 }else{
  await page.locator('.fileReview output').filter({hasText:'Connect DS Assistant'}).waitFor()
  assert.equal(chat.length,0)
 }
 await page.locator('.exitFile').click()
 await page.locator('.fileReview').waitFor({state:'detached'})
 console.log('PASS: app launcher, local scan, close and '+(assistant?'read-only request with no private context':'unlinked CRM blocks requests'))

}finally{
 await browser?.close()
 server.close()
 await rm(fixture,{recursive:true,force:true})
}
