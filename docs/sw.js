// GitHub Pages는 파일을 10분 동안 다시 묻지 않게 하므로, 늘 서버에 새 파일이 있는지 물어본다(no-cache)
// 앱 화면 파일만 보관한다. 늘 새 파일을 먼저 받고, 인터넷이 없을 때만 보관본을 쓴다. 기록 요청은 건드리지 않는다
const C='oneulchi-23',SHARE='oneulchi-share',F=['./','style.css','config.js','supabase.js','data.js','note.js','store.js','intake.js','camera.js','scan.js','mark.js','app.js','manifest.webmanifest','icon-192.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(F.map(f=>new Request(f,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C&&x!==SHARE).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
// 새로고침 때 브라우저가 메모리에 남은 이전 파일을 바로 쓰지 않도록 보관 시간을 지워서 넘긴다
const fresh=x=>{if(!x.ok)return x;const h=new Headers(x.headers);h.set('cache-control','no-cache');return new Response(x.body,{status:x.status,statusText:x.statusText,headers:h})};
// 다른 앱에서 공유한 링크와 사진은 잠시 보관했다가 앱 화면(intake.js)이 꺼내 쓴다
const share=async r=>{const f=await r.formData(),c=await caches.open(SHARE),p=f.getAll('photos').filter(x=>x.size&&x.type.startsWith('image/')).slice(0,41); // 한도 40장보다 한 장 더 넘겨야 앱이 넘쳤다고 알려 줄 수 있다
 for(const k of await c.keys())await c.delete(k);
 for(let i=0;i<p.length;i++)await c.put('photo-'+i,new Response(p[i],{headers:{'content-type':p[i].type}}));
 await c.put('meta',new Response(JSON.stringify({text:['title','text','url'].map(k=>f.get(k)).filter(Boolean).join('\n'),n:p.length})));
 return Response.redirect('./',303)};
self.addEventListener('fetch',e=>{const r=e.request,u=new URL(r.url);
 if(r.method==='POST'&&u.origin===location.origin&&u.pathname.endsWith('/share'))return e.respondWith(share(r).catch(()=>Response.redirect('./',303)));
 if(r.method!=='GET'||u.origin!==location.origin)return;
 const key=r.mode==='navigate'?'./':r;
 e.respondWith(fetch(r,{cache:'no-cache'}).then(x=>{if(x.ok&&!u.search){const y=x.clone();e.waitUntil(caches.open(C).then(c=>c.put(key,y)))}return fresh(x)}).catch(()=>caches.match(key).then(x=>x||Response.error())))});
