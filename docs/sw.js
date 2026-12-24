// 앱 화면 파일만 보관한다. 늘 새 파일을 먼저 받고, 인터넷이 없을 때만 보관본을 쓴다. 기록 요청은 건드리지 않는다
const C='oneulchi-1',F=['./','style.css','config.js','supabase.js','data.js','store.js','app.js','manifest.webmanifest','icon-192.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(F)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const r=e.request,u=new URL(r.url);
 if(r.method!=='GET'||u.origin!==location.origin)return;
 const key=r.mode==='navigate'?'./':r;
 e.respondWith(fetch(r).then(x=>{if(x.ok&&!u.search){const y=x.clone();e.waitUntil(caches.open(C).then(c=>c.put(key,y)))}return x}).catch(()=>caches.match(key).then(x=>x||Response.error())))});
