// No financial data, API responses, credentials or OAuth callback URLs are cached.
const CACHE='skarbnik-shell-v085';
const FILES=['./index.html','./style.css?v=085','./app.js?v=085','./initial-state.js','./cloud.js?v=085','./guest.js?v=085','./pwa.js?v=085','./manifest.webmanifest','./logo.webp','./mascot.webp','./icon-192.png','./icon-512.png','./offline.html'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('skarbnik-shell-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url);
 if(e.request.method!=='GET'||u.origin!==location.origin)return;
 if(e.request.mode==='navigate'){e.respondWith(fetch(e.request).catch(()=>caches.match('./offline.html')));return;}
 if(FILES.some(f=>new URL(f,self.registration.scope).href===u.href)) e.respondWith(fetch(e.request).catch(()=>caches.match(e.request)));
});
