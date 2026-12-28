const shell='ds-shell-v34',extras='ds-extras-v34'
const assets=['./','./runtime.js','./app.js','./desk.js','./vehicle.js','./phone.js','./laptop.js','./cloud.js','./services.js','./business.js','./design.js','./style.css','./vosk.js','./connect.js','./voice4.js','./actions.js','./engine.js','./vault.js','./manifest.webmanifest','./icon192.png','./icon512.png']
if(self.location.hostname==='assistant.deepusiva.com')for(const file of ['./vosk.js','./engine.js'])assets.splice(assets.indexOf(file),1)
const optional=['./wllama.wasm','./speech-worker.js',...Array.from({length:7},(_,i)=>'./english.bin.0'+i)]
self.addEventListener('install',e=>e.waitUntil(caches.open(shell).then(async c=>{
 await Promise.all(assets.map(async p=>{const r=await fetch(p,{redirect:'error',cache:'reload'});if(!r.ok)throw Error();await c.put(p,r)}))
 await self.skipWaiting()
})))
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>/^ds-(shell|extras)-/.test(k)&&![shell,extras].includes(k)).map(k=>caches.delete(k)))).then(()=>self.clients.claim())))
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET')return
 if(e.request.url.startsWith(new URL('./voice-v1/',self.location).href)){e.respondWith(caches.open('whisper-base-v1').then(async c=>(await c.match(e.request))||fetch(e.request)));return}
 if(e.request.mode==='navigate'&&new URL(e.request.url).pathname==='/'){
  e.respondWith(fetch(e.request,{cache:'no-cache'}).catch(async()=> (await caches.open(shell)).match('./')))
  return
 }
 const matches=p=>new URL(p,self.location).href===e.request.url
 const name=assets.some(matches)?shell:optional.some(matches)?extras:null
 if(name)e.respondWith((async()=>{
  const c=await caches.open(name),match=await c.match(e.request)
  if(match)return match
  const r=await fetch(e.request)
  if(r.ok&&!r.redirected)try{await c.put(e.request,r.clone())}catch{}
  return r
 })())
})
self.addEventListener('notificationclick',event=>{
 event.notification.close()
 event.waitUntil(clients.matchAll({type:'window',includeUncontrolled:true}).then(list=>list.length?list[0].focus():clients.openWindow('./')))
})

self.addEventListener('push',event=>{
 event.waitUntil(self.registration.showNotification('DS reminder',{body:'Open DS to review what’s due.',tag:'ds-due-'+Math.floor(Date.now()/60000),renotify:false}))
})
