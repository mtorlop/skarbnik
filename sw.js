// No financial data, API responses, credentials or OAuth callback URLs are cached.
const CACHE='skarbnik-shell-v089push';
const FILES=['./index.html','./style.css?v=089push','./app.js?v=089push','./push.js?v=089push','./initial-state.js','./cloud.js?v=089push','./guest.js?v=086g','./pwa.js?v=086g','./manifest.webmanifest','./logo.webp','./mascot.webp','./icon-192.png','./icon-512.png','./apple-touch-icon.png','./offline.html'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('skarbnik-shell-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url);
 if(e.request.method!=='GET'||u.origin!==location.origin)return;
 if(e.request.mode==='navigate'){e.respondWith(fetch(e.request).catch(()=>caches.match('./offline.html')));return;}
 if(FILES.some(f=>new URL(f,self.registration.scope).href===u.href)) e.respondWith(fetch(e.request).catch(()=>caches.match(e.request)));
});

self.addEventListener('push',e=>{
 let msg={};try{msg=e.data?.json()||{}}catch{}
 const test=msg.tag==='skarbnik-test';
 e.waitUntil(self.registration.showNotification('Skarbnik',{body:test?'Test powiadomień. Skarbiec jest na łączach.':'Masz przypomnienia. Zajrzyj do Skarbnika.',icon:'./icon-192.png',tag:test?'skarbnik-test':'skarbnik-daily'}));
});
self.addEventListener('notificationclick',e=>{
 e.notification.close();const target=new URL('./',self.registration.scope).href;
 e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(async list=>{const c=list.find(c=>c.url.startsWith(target));if(c)return c.focus();return self.clients.openWindow(target)}));
});
