// 저장 담당. 앱 화면(app.js)은 이 파일의 connect()만 쓴다.
// Supabase의 entries 표에 "이름 → 내용"을 한 줄씩 저장한다. 표 정의: supabase/001_entries.sql
const Store=(()=>{
const canon=v=>JSON.stringify(v,(k,x)=>x&&typeof x==='object'&&!Array.isArray(x)?Object.fromEntries(Object.keys(x).sort().map(n=>[n,x[n]])):x);
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const PAGE=1000,CACHE='oneulchi-rows-';

// onData(rows): 저장된 내용이 처음 오거나 바뀌었을 때. onState({s,at}): loading | login | slow | saving | saved | error | off
async function connect({onData,onState,merge}){
 const known=new Map(),pending=new Map(),busy=new Set();
 let uid=null,account=null,ready=false,timer=0,at=null,loading=null,sent=0;
 const state=s=>{if(s==='saved')at=new Date();onState({s,at})};
 const sb=CONFIG.url&&self.supabase?.createClient(CONFIG.url,CONFIG.key,{auth:{flowType:'pkce',storageKey:'oneulchi-auth'}});

 // 이 기기에 사본을 두어 인터넷이 없어도 열리고, 못 보낸 변경은 다음에 이어서 보낸다
 const cache=()=>{if(uid)try{localStorage.setItem(CACHE+uid,JSON.stringify({rows:[...known],pending:[...pending]}))}catch{}};
 const show=()=>onData(Object.fromEntries([...known].map(([k,v])=>[k,JSON.parse(v)])));

 async function push(id){
  if(busy.has(id))return;busy.add(id);const me=uid;let tries=0;
  while(pending.has(id)&&uid===me){
   const val=pending.get(id);let r;
   try{r=val===null?await sb.from('entries').delete().eq('id',id):await sb.from('entries').upsert({id,v:JSON.parse(val)},{onConflict:'user_id,id'})}catch(e){r={error:e,status:0}}
   if(uid!==me)break;
   if(!r.error){sent++;if(pending.get(id)===val)pending.delete(id);tries=0;cache();continue}
   state('error');
   // 내용이 잘못된 경우는 다시 보내도 같으므로 멈춘다. 연결 문제는 간격을 늘려 다시 시도한다
   if((r.status>=400&&r.status<500&&r.status!==401&&r.status!==408&&r.status!==429)||++tries>6)break;
   await wait(Math.min(30000,800*2**tries)+Math.random()*500);
  }
  busy.delete(id);if(uid&&!pending.size)state('saved');
 }
 const flush=()=>{clearTimeout(timer);if(ready)for(const id of [...pending.keys()])push(id)};

 async function readAll(){
  const out=[];
  for(let from=0;;from+=PAGE){const {data,error}=await sb.from('entries').select('id,v').order('id').range(from,from+PAGE-1);
   if(error)throw error;out.push(...data);if(data.length<PAGE)return out}}
 // 서버 내용을 다시 읽어 화면에 맞춘다. 아직 보내는 중인 내 변경이 우선이다
 function load(){return loading||=(async()=>{
  const me=uid;if(!me)return;
  try{
   let list,n;do{n=sent;list=await readAll()}while(n!==sent); // 읽는 사이에 저장이 끝났으면 다시 읽는다
   if(uid!==me)return;
   const rows=new Map(list.map(d=>[d.id,canon(d.v)]));
   for(const [id,val] of pending){
    if(val===null)rows.delete(id);
    else{const m=rows.has(id)?canon(merge(id,JSON.parse(rows.get(id)),JSON.parse(val))):val;pending.set(id,m);rows.set(id,m)}}
   const same=ready&&rows.size===known.size&&[...rows].every(([k,v])=>known.get(k)===v);
   known.clear();for(const [k,v] of rows)known.set(k,v);
   const first=!ready;ready=true;cache();if(!same)show();
   if(pending.size)flush();else if(first||!same)state('saved');
  }catch{if(uid===me)state(ready||known.size?'error':'slow')}
 })().finally(()=>{loading=null})}

 function enter(session){
  const u=session?.user;if(u?.id===uid&&u)return;
  uid=u?.id||null;ready=false;known.clear();pending.clear();account=u?(u.user_metadata?.user_name||u.email||'로그인됨'):null;
  if(!u){onData(null);state('login');return}
  try{const c=JSON.parse(localStorage.getItem(CACHE+uid));if(c){c.rows.forEach(([k,v])=>known.set(k,v));c.pending.forEach(([k,v])=>pending.set(k,v));if(known.size)show()}}catch{}
  state('loading');load();
 }

 const api={
  save(rows,defaults,removable){
   if(!uid)return;let n=0;
   for(const [id,v] of Object.entries(rows)){const c=canon(v);
    if(known.get(id)===c||(!known.has(id)&&defaults[id]&&canon(defaults[id])===c))continue;
    known.set(id,c);pending.set(id,c);n++}
   for(const id of [...known.keys()])if(!(id in rows)&&removable(id)){known.delete(id);pending.set(id,null);n++}
   if(n){cache();state('saving');clearTimeout(timer);timer=setTimeout(flush,300)}
  },
  flush,refresh(){if(uid&&!document.hidden)load()},retry(){if(!uid)return false;state('saving');load();return true},
  // 책 사진. 본인 폴더에 올리고, 집 PC가 받아 갈 수 있게 30일짜리 주소를 함께 만든다
  // 사진은 한 장씩 만들어 올린다. 한꺼번에 줄이면 휴대폰 메모리가 모자랄 수 있다
  async putPages(mat,make){
   const dir=uid+'/'+mat+'/',B=sb.storage.from('pages'),out=[];
   for(let i=0;i<make.length;i++){const p=dir+(i+1)+'.jpg',{error}=await B.upload(p,await make[i](),{contentType:'image/jpeg',upsert:false});if(error&&String(error.statusCode)!=='409')throw error;out.push(p)}
   return api.signPages(out)},
  async signPages(ps){const {data,error}=await sb.storage.from('pages').createSignedUrls(ps,30*86400);if(error)throw error;
   return data.map((d,i)=>{if(!d.signedUrl)throw new Error('사진 주소를 만들지 못했어요');return{p:ps[i],u:d.signedUrl}})},
  async used(){const {data,error}=await sb.rpc('pages_used');if(error)throw error;return+data||0},
  dropPages:ps=>sb.storage.from('pages').remove(ps),
  account:()=>account,unsent:()=>pending.size,
  async login(){const {error}=await sb.auth.signInWithOAuth({provider:'github',options:{redirectTo:location.origin+location.pathname}});return!error},
  async logout(){const me=uid;await sb.auth.signOut({scope:'local'});try{localStorage.removeItem(CACHE+me)}catch{}}
 };
 if(!sb){state('off');return api}
 // 콜백 안에서 바로 요청하면 로그인 처리와 서로 기다릴 수 있어 한 박자 뒤에 한다
 sb.auth.onAuthStateChange((ev,session)=>setTimeout(()=>{if(ev==='INITIAL_SESSION'||ev==='SIGNED_IN'||ev==='SIGNED_OUT')enter(session)}));
 // 다른 기기에서 바꾼 내용은 앱을 다시 볼 때와 1분마다 가져온다
 const again=()=>{if(!document.hidden&&uid)load()};
 document.addEventListener('visibilitychange',again);addEventListener('online',again);setInterval(again,60000);
 return api;
}
return{connect};
})();
