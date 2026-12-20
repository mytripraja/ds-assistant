const cacheName='ds-shell-v10'
const assets=['./','./index.html','./app.js','./desk.js','./vehicle.js','./phone.js','./laptop.js','./vosk.js','./speech-worker.js','./english.bin.00','./english.bin.01','./english.bin.02','./english.bin.03','./english.bin.04','./english.bin.05','./english.bin.06','./connect.js','./actions.js','./engine.js','./wllama.wasm','./vault.js','./manifest.webmanifest','./icon192.png','./icon512.png']
self.addEventListener('install',e=>e.waitUntil(caches.open(cacheName).then(c=>Promise.all(assets.map(async p=>{let r=await fetch(p,{redirect:'error',cache:'reload'});if(!r.ok)throw Error();await c.put(p,r)})))))
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('ds-shell-')&&k!==cacheName).map(k=>caches.delete(k))))))
self.addEventListener('fetch',e=>{
 if(e.request.method==='GET'&&assets.some(p=>new URL(p,self.location).href===e.request.url))e.respondWith(caches.open(cacheName).then(c=>c.match(e.request)).then(r=>r||fetch(e.request)))
})
