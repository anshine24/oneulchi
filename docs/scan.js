// 사진 찍어 글자 넣기 담당
// 다른 화면으로 옮기려면 글 칸(textarea)에 data-scan을 붙이고, 그 아래에 scanBox()를 넣은 뒤 showScans()를 부르면 된다. 한 화면에 하나만 둔다
// S, store: 지금 상태와 저장소를 돌려주는 함수. addSheet(k): 담기 창을 다시 그린다
const makeScan=({S,store,$,sheet,esc,toast,save,addSheet})=>{
let camOff=!Camera.can();
// 찍기와 고르기 단추. to: photo 책 사진으로 담기, scan 글 칸에 넣기
const picks=(to,t)=>`<div class="shoot">${camOff?`<label class="btn q">카메라로 한 장씩 찍기<input type="file" data-to="${to}" accept="image/*" capture="environment"></label>`:`<button type="button" class="btn q" data-a="shoot" data-v="${to}">${t}</button>`}<label class="btn q">사진 고르기<input type="file" id="${to}" data-to="${to}" accept="image/*" multiple></label></div><p class="s keys">화면을 캡처한 뒤 여기서 Ctrl+V를 눌러도 됩니다.</p>`;
const camera=(left,add,back,end)=>Camera.open({left,shot:add,drop:back,end(e){if(e)camOff=true;end();if(e)toast(e.name==='NotAllowedError'?'카메라 권한이 꺼져 있어요. 휴대폰 카메라로 한 장씩 찍을 수 있어요':'앱에서 카메라를 켜지 못했어요. 휴대폰 카메라로 한 장씩 찍을 수 있어요')}});

// ── 찍어서 글 넣기 ── 사진을 올리면 집 PC가 읽는다. 담기 전에 다 읽으면 글 칸 끝에 이어 붙이고,
// 먼저 담으면 메모의 sc에 사진 번호를 적어 두었다가 다 읽은 뒤 fill()이 그 메모에 글을 채운다
const SCAN=10;
let up=null; // 올리는 중이거나 올리지 못한 사진 {l,i,bad,end}. end는 올리기가 끝나면 풀리는 약속
const free=()=>{const o=new Set(S().memos.flatMap(m=>m.sc||[]));return S().scans.filter(x=>!o.has(x.id))}; // 아직 메모에 담지 않은 것
const scanJob=x=>{const j=S().jobs[x.id];return j?.n===x.ask?j:null};
const scanS=x=>{const s=scanJob(x)?.s;return s==='check'?'ok':s==='fail'?'fail':'wait'};
const scanSay=x=>{const j=scanJob(x),s=scanS(x);return s==='ok'?'다 읽었어요':s==='fail'?j.why||'읽지 못했어요.':j?.s==='read'?'읽는 중이에요':j?.s==='tidy'?'사진과 대조해 다듬는 중이에요':'글자 읽기 전이에요. 기다리지 말고 담아 두세요. 집 PC가 켜져 있을 때 글을 채워 드려요'};
const scanList=()=>(up?`<div class="scan row"><p class="g">${up.bad?'사진을 올리지 못했어요. 연결을 확인해 주세요.':`사진 올리는 중 ${up.i}/${up.l.length}`}</p>${up.bad?'<button type="button" class="lk" data-a="scanup">다시 올리기</button><button type="button" class="lk" data-a="unscan" data-v="">빼기</button>':''}</div>`:'')
 +free().map(x=>`<div class="scan row"><p class="g"><b>사진 ${x.pages.length}장</b> ${esc(scanSay(x))}</p><button type="button" class="lk" data-a="unscan" data-v="${esc(x.id)}">빼기</button></div>`).join('');
// 사진은 되돌리기를 누를 수 있는 동안 남겨 두었다가 지운다. 지우지 못했으면 다음에 앱을 열 때 다시 해 본다
const BIN='oneulchi-bin',bin=()=>{try{return JSON.parse(localStorage.getItem(BIN))||[]}catch{return[]}},setBin=l=>{try{localStorage.setItem(BIN,JSON.stringify(l))}catch{}};
const binPics=l=>{setBin([...bin(),{at:Date.now(),l:l.map(p=>p.p)}]);setTimeout(sweep,11e3)};
const dropScan=x=>{S().scans=S().scans.filter(y=>y.id!==x.id);binPics(x.pages)};
let sweeping=false;
async function sweep(){if(sweeping||!S()||!store())return;const used=new Set([...S().scans,...S().mats,...S().parts].flatMap(x=>(x.pages||[]).map(p=>p.p))),old=bin().filter(b=>Date.now()-b.at>1e4);if(!old.length)return;
 sweeping=true;const gone=[];for(const b of old){const l=b.l.filter(p=>!used.has(p));try{if(!l.length||!(await store().dropPages(l))?.error)gone.push(b.at)}catch{}}
 setBin(bin().filter(b=>!gone.includes(b.at)));sweeping=false}
const drop=ids=>{for(const x of S().scans.filter(x=>ids.includes(x.id)))dropScan(x)};

// ── 메모에 글 채우기 ── 읽은 결과(job)만 보고 채우므로 여러 번 불러도 같다. 글 말고는 건드리지 않는다. 채운 메모의 번호를 돌려준다
function fill(){const done=[];
 for(const m of S().memos){if(!m.sc)continue;
  while(m.sc.length){const j=S().jobs[m.sc[0]],x=S().scans.find(x=>x.id===m.sc[0]);if(j?.s!=='check'||x&&j.n!==x.ask)break;
   const t=j.pages.map(p=>p.trim()).filter(Boolean).join('\n\n');m.x=m.x?m.x+'\n\n'+t:t;drop([m.sc[0]]);m.sc=m.sc.slice(1);if(j.rough)done.rough=true;if(!done.includes(m.id))done.push(m.id)}
  if(!m.sc.length)delete m.sc}
 return done}
const memoScans=m=>(m.sc||[]).map(id=>S().scans.find(x=>x.id===id)).filter(Boolean);
const memoFail=m=>memoScans(m).find(x=>scanS(x)==='fail');
// 메모에 보일 짧은 상태
const memoSay=m=>{if(!m.sc)return'';const l=memoScans(m),x=l.find(x=>scanS(x)==='fail');return x?'글자를 읽지 못함':l.some(x=>['read','tidy'].includes(scanJob(x)?.s))?'글자 읽는 중':'글자 읽기 전'};
const thumbs=l=>`<span class="thumbs">${l.map(p=>`<img src="${esc(p.u)}" alt="찍은 사진" loading="lazy">`).join('')}</span>`;
const memoPics=(m,n)=>{const l=memoScans(m).flatMap(x=>x.pages);return l.length?thumbs(l.slice(0,n)):''};
const memoBox=m=>{if(!m.sc)return'';const f=memoFail(m);return`<div class="shots">${memoScans(m).flatMap(x=>x.pages).map((p,i)=>`<a href="${esc(p.u)}" target="_blank" rel="noopener"><img src="${esc(p.u)}" alt="${i+1}번째 사진" loading="lazy"></a>`).join('')}</div><p class="s" style="margin-top:8px">${f?esc(scanJob(f).why||'글자를 읽지 못했어요.'):memoSay(m)==='글자 읽는 중'?'글자를 읽는 중이에요. 다 읽으면 여기에 글이 채워져요.':'글자 읽기 전이에요. 집 PC가 켜지면 여기에 글이 채워져요. 앱은 닫아도 됩니다.'}</p>${f?`<div class="two" style="margin-top:8px"><button class="btn q" data-a="rescan" data-v="${esc(m.id)}">다시 읽기</button><button class="btn q" data-a="nopic" data-v="${esc(m.id)}">사진 빼기</button></div>`:''}`};
// 오래 기다린 사진은 주소 기한(30일)이 지났을 수 있어 새로 받아 맡긴다
async function rescan(m){for(const {id} of memoScans(m).filter(x=>scanS(x)==='fail')){let l=S().scans.find(x=>x.id===id).pages;l=await store().signPages(l.map(p=>p.p));const x=S().scans.find(x=>x.id===id);if(x){x.pages=l;x.ask++;x.at=Date.now()}}save()}
// 담기 창의 글이 열려 있을 때만 옮긴다. 찍은 순서가 섞이지 않게, 앞의 것이 남아 있으면 기다린다
function showScans(){const box=$('#scans'),t=$('[data-scan]');if(!box||!t||!S())return;let got=0,rough=false,gap=false;
 for(const x of free()){const s=scanS(x);if(s==='fail')continue;if(s!=='ok')break;
  const j=scanJob(x),b=[t.value.trimEnd(),...j.pages.map(p=>p.trim())].filter(Boolean).join('\n\n');
  if(b.length>50000){toast('글 칸이 꽉 찼어요. 지금 글을 먼저 담으면 이어서 넣어 드려요');break}
  t.value=S().draft[t.id]=b;S().draft.shot=true;dropScan(x);got+=x.pages.length;rough||=j.rough;gap||=j.pages.some(p=>p.includes('…'))}
 const h=scanList();if(box.innerHTML!==h)box.innerHTML=h;
 if(got){save();toast(rough?'다듬지 못해 읽은 글을 그대로 넣었어요. 틀린 글자가 있을 수 있어요':gap?'글을 다듬어 넣었어요. 읽지 못한 곳은 …로 남겼어요':`사진 ${got}장의 글을 다듬어 넣었어요`)}}
// 앞서 올리지 못한 사진이 있으면 함께 보낸다
async function sendScan(l=[]){if(up){if(!up.bad)return;l=[...up.l,...l]}if(!l.length)return;const id='s'+Date.now();let end;up={l,i:1,end:new Promise(r=>end=r)};showScans();
 try{const pages=await store().putPages(id,l.map((b,i)=>()=>{up.i=i+1;showScans();return b.small?b.b:Intake.shrink(b)}));
  up=null;S().scans.push({id,scan:true,at:Date.now(),k:'pic',ask:1,st:'wait',t:'찍은 글',pages});save()}catch{up={l,i:0,bad:true}}
 end();showScans()}
// 담기를 누르면 올리던 사진이 다 올라갈 때까지 기다린다. 올리지 못했으면 false
const sent=async()=>{if(up&&!up.bad)await up.end;return!up};
const unsend=()=>{up=null};
// 맡긴 지 3분이 안 된 사진이 있으면 결과를 자주 확인한다. 그 뒤로는 평소처럼 1분마다 본다
setInterval(()=>{if(S()?.scans.some(x=>scanS(x)==='wait'&&Date.now()-x.at<18e4))store()?.refresh()},4000);
// 카메라로 찍어 바로 보낸다
function shootScan(){if(up&&!up.bad)return toast('앞서 찍은 사진을 올리는 중이에요');const l=[],k=$('#sheet form').dataset.k;
 camera(SCAN,b=>{l.push({b,small:true,u:URL.createObjectURL(b)});return l.at(-1).u},()=>{URL.revokeObjectURL(l.pop().u);return l.at(-1)?.u},()=>{l.forEach(x=>URL.revokeObjectURL(x.u));addSheet(k);sendScan(l)})}
function pickScan(l){if(up&&!up.bad)return toast('앞서 고른 사진을 올리는 중이에요');sendScan(l.slice(0,SCAN));if(l.length>SCAN)toast(`한 번에 ${SCAN}장까지 읽어요. 나머지는 이어서 골라 주세요`)}
const scanBox=()=>`${picks('scan','찍어서 글 넣기')}<div id="scans" role="status">${scanList()}</div>`;
const scanCard=()=>{const l=free();return l.length?`<section class="card row" style="margin-top:14px"><div class="g"><h3>찍은 사진 ${l.reduce((n,x)=>n+x.pages.length,0)}장</h3><p class="s">아직 메모로 담지 않았어요</p></div><button class="lk" data-a="add" data-v="txt">이어서 담기</button></section>`:''};
return{picks,camera,sendScan,shootScan,pickScan,dropScan,showScans,scanBox,scanCard,free,fill,drop,binPics,sweep,sent,unsend,rescan,memoSay,memoPics,memoBox,thumbs};
};
