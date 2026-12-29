// 番号は index.html の VERSION とそろえる。上げると、開いている画面も新しい版に切り替わる
// ページはネット優先(ブラウザに残った古いコピーは使わない)、画像などは保存済み優先。オフラインでも動く
const C='poker-ai-trainer-10',FILES=['./','index.html','manifest.webmanifest','icons/icon-192.png','icons/icon-512.png','icons/apple-touch-icon.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  const old=(await caches.keys()).filter(x=>x.startsWith('poker-ai-trainer-')&&x!==C);
  await Promise.all(old.map(x=>caches.delete(x)));await self.clients.claim();
  if(old.length)for(const w of await self.clients.matchAll({type:'window'}))w.navigate(w.url).catch(()=>{});
})()));
const keep=(q,r)=>{if(r.ok||r.type==='opaque'){const x=r.clone();caches.open(C).then(c=>c.put(q,x))}return r};
self.addEventListener('fetch',e=>{const q=e.request;if(q.method!=='GET')return;
  e.respondWith(q.mode==='navigate'?fetch(q.url,{cache:'no-cache'}).then(r=>keep(q,r)).catch(()=>caches.match(q).then(r=>r||caches.match('./'))):caches.match(q).then(r=>r||fetch(q).then(r=>keep(q,r))));
});
