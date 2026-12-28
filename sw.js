// ページはネット優先、画像などは保存済み優先。オフラインでも動く
const C='poker-ai-trainer-1',FILES=['./','index.html','manifest.webmanifest','icons/icon-192.png','icons/icon-512.png','icons/apple-touch-icon.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('poker-ai-trainer-')&&x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
const keep=(q,r)=>{if(r.ok||r.type==='opaque'){const x=r.clone();caches.open(C).then(c=>c.put(q,x))}return r};
self.addEventListener('fetch',e=>{const q=e.request;if(q.method!=='GET')return;
  e.respondWith(q.mode==='navigate'?fetch(q).then(r=>keep(q,r)).catch(()=>caches.match(q).then(r=>r||caches.match('./'))):caches.match(q).then(r=>r||fetch(q).then(r=>keep(q,r))));
});
