// GitHub Pages는 파일을 10분 동안 다시 묻지 않게 하므로, 늘 서버에 새 파일이 있는지 물어본다(no-cache)
// 앱 화면 파일만 보관한다. 늘 새 파일을 먼저 받고, 인터넷이 없을 때만 보관본을 쓴다. 기록 요청은 건드리지 않는다
const C='oneulchi-4',F=['./','style.css','config.js','supabase.js','data.js','note.js','store.js','app.js','manifest.webmanifest','icon-192.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(F.map(f=>new Request(f,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
// 새로고침 때 브라우저가 메모리에 남은 이전 파일을 바로 쓰지 않도록 보관 시간을 지워서 넘긴다
const fresh=x=>{if(!x.ok)return x;const h=new Headers(x.headers);h.set('cache-control','no-cache');return new Response(x.body,{status:x.status,statusText:x.statusText,headers:h})};
self.addEventListener('fetch',e=>{const r=e.request,u=new URL(r.url);
 if(r.method!=='GET'||u.origin!==location.origin)return;
 const key=r.mode==='navigate'?'./':r;
 e.respondWith(fetch(r,{cache:'no-cache'}).then(x=>{if(x.ok&&!u.search){const y=x.clone();e.waitUntil(caches.open(C).then(c=>c.put(key,y)))}return fresh(x)}).catch(()=>caches.match(key).then(x=>x||Response.error())))});
