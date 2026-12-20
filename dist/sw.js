const cacheName='ds-shell-v3'
const assets=['./','./index.html','./app.js','./desk.js','./vault.js','./manifest.webmanifest','./icon192.png','./icon512.png']
self.addEventListener('install',e=>e.waitUntil(caches.open(cacheName).then(c=>c.addAll(assets))))
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('ds-shell-')&&k!==cacheName).map(k=>caches.delete(k))))))
self.addEventListener('fetch',e=>{
 if(e.request.method==='GET'&&assets.some(p=>new URL(p,self.location).href===e.request.url))e.respondWith(caches.open(cacheName).then(c=>c.match(e.request)).then(r=>r||fetch(e.request)))
})
