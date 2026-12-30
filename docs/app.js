{
const $=s=>document.querySelector(s), main=$('#main'), nav=$('#nav'), sheet=$('#sheet'), toastEl=$('#toast');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const pad=n=>String(n).padStart(2,'0');
// 하루는 새벽 4시에 바뀐다. 오늘이 며칠인지, 무슨 요일인지는 모두 today()로 정한다
const today=(t=Date.now())=>{const d=new Date(t);d.setHours(d.getHours()-4);return d};
const day=(o=0,t)=>{const d=today(t);d.setDate(d.getDate()+o);return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())};
const diff=d=>Math.round((new Date(d+'T00:00')-new Date(day()+'T00:00'))/864e5);
const when=d=>{const n=diff(d);return n<0?-n+'일 지남':n===0?'오늘':n===1?'내일':n<7?n+'일 뒤':(+d.slice(5,7))+'월 '+(+d.slice(8))+'일'};
const GAP=[1,3,7,14,30,60], KEY='oneulchi-local-1';
const P={home:'M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z',book:'M12 6c-2-2-5-2-9-2v14c4 0 7 0 9 2 2-2 5-2 9-2V4c-4 0-7 0-9 2zM12 6v14',plus:'M12 4v16M4 12h16',
 gym:'M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z',memo:'M5 3h14v12l-6 6H5zM13 21v-6h6M9 8h6M9 12h3',gear:'M4 7h9M17 7h3M4 17h3M11 17h9M15 4v6M9 14v6',
 yt:'M3 5h18v14H3zM10 9l5 3-5 3z',pic:'M3 5h18v14H3zM3 16l5-5 5 5 3-3 5 4M16 9h.01',txt:'M5 3h14v18H5zM9 8h6M9 12h6M9 16h3',check:'M4 12l5 5L20 6',x:'M5 5l14 14M19 5L5 19',go:'M9 5l7 7-7 7',back:'M15 5l-7 7 7 7'};
const ic=n=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${P[n]}"/></svg>`;

// ── 상태 S와 저장 줄(rows) 사이의 변환 ──
// 저장되는 것: mat 자료, memo 메모(x 글, h 글의 하이라이트(mark.js), t 내 생각, add 나중에 덧붙인 말, sc 글자를 읽기 전인 사진(scan) 번호, done 완료한 때, mat 노트로 보낸 자료), set:seen 메모를 다시 보여 준 날, rv 자료별 복습 기록(no는 틀려서 오답 복습에 나올 말), wo 날짜별 운동, log 날짜별 복습 기록, set 설정, now 바쁜 날 표시
// scan이 붙은 mat 줄은 자료가 아니라, 글 칸에 넣으려고 찍은 사진이다. 집 PC가 읽어 주면 글만 옮기고 지운다(scan.js)
// part가 붙은 mat 줄은 통째로 담은 책의 한 토막이다(book.js)
// 읽기만 하는 것: note 자료별 요약노트(형식은 note.js), plan:main 운동 계획. 예전 사지선다의 quiz, q 줄은 읽지도 지우지도 않는다
// cm 자료별로 카드에 직접 적은 메모{카드 번호:{t 글, h 적을 때의 카드 제목, at}}. 지우면 t를 비워 둔다. 노트를 다시 만들어도, 복습 기록을 되돌려도 남는다
// 이 기기에만 남는 것: 적던 글(draft), 보던 노트 카드(rev), 풀던 문제(qz), 오늘 더 하기로 한 복습 카드 수(plus)
// plan:v2(없으면 예전 plan:main)는 앱이 읽기만 하는 운동 계획이다. order 순서대로 돌고, 거른 날이 있으면 다음 순서부터 잇는다. 계획이 없으면 data.js의 PLAN을 쓴다
// kept: 그날 다른 묶음으로 바꾸기 전에 하던 것. 묶음 이름마다 따로 둔다
const didIt=w=>w.items.some(x=>x.sets.some(s=>s.ok));
const parts=w=>[...Object.entries(w.kept||{}).map(([k,x])=>({...x,d:w.d,k})),w];
const didWo=w=>parts(w).some(didIt);
const allWos=S=>Object.values(S.wos).flatMap(parts);
const planWos=S=>allWos(S).filter(w=>S.plan?.order.includes(w.k)&&didIt(w)).sort((a,b)=>a.d<b.d?-1:1);
const planWeek=(S,d)=>{const f=planWos(S)[0]?.d;return f&&f<d?Math.floor(Math.round((new Date(d+'T00:00')-new Date(f+'T00:00'))/864e5)/7)+1:1};
const planStage=(S,d)=>S.plan.weeks.find(x=>planWeek(S,d)<=x.to)||S.plan.weeks.at(-1);
const nextKey=(S,d)=>{const o=S.plan.order,l=planWos(S).filter(w=>w.d<d).at(-1);return o[l?(o.indexOf(l.k)+1)%o.length:0]};
// 권장보다 많은 세트도 3세트까지 적을 수 있게 선택 칸(opt)을 붙인다. 시간을 통으로 재는 운동(분)은 한 칸 그대로 둔다
const padSets=w=>{if(w.k)w.items.forEach(x=>{while(x.u!=='분'&&x.sets.length<3)x.sets.push({r:x.sets.at(-1)?.r??x.r,ok:false,opt:true})});return w};
const newWo=(d,S,k)=>{const sets=(p,n)=>({...p,sets:Array.from({length:n},()=>({r:p.r,ok:false}))});
 if(!S.plan)return{d,feel:null,items:PLAN.map(p=>sets(p,3))};
 k=k||nextKey(S,d);const max=planStage(S,d).max||9;
 return padSets({d,k,feel:null,items:S.plan.days[k].filter(p=>!(p.from>planWeek(S,d))).map(({n:name,sets:c,...p})=>sets({n:name,...p},Math.min(c,max)))})};
const SET={am:'08:00',pm:'21:00',week:'3',eq:['덤벨'],care:[]};
const seed=id=>MATS.find(m=>m.id===id);
const local=()=>{try{return JSON.parse(localStorage.getItem(KEY))||{}}catch{return{}}};
const byNew=(a,b)=>(b.at||0)-(a.at||0);
// 집 PC가 알려 준 제목과 출처를 채운다. job:과 note:는 PC가 쓰고 앱은 읽기만 한다
// auto가 'w'면 제목은 사람이 고쳤으니 두고 출처(w)만 채운다. fit은 여러 개로 나눈 자료의 제목 앞뒤에 붙일 말
const filled=(m,j)=>{if(!m.auto||!j?.t)return m;const o={...m,t:m.auto==='w'?m.t:(m.fit?.[0]||'')+j.t+(m.fit?.[1]||''),w:j.w||m.w};delete o.auto;delete o.fit;return o};
// 저장소의 줄 이름에는 한글과 띄어쓰기를 쓸 수 없다. 사진 줄은 운동 이름을 숫자로 바꿔 이름 짓고, 운동 이름은 내용(n)에 둔다
const picId=n=>{let a=0xdeadbeef,b=0x41c6ce57;for(const c of n){const x=c.codePointAt(0);a=Math.imul(a^x,2654435761);b=Math.imul(b^x,1597334677)}return'pic:'+(a>>>0).toString(36)+'-'+(b>>>0).toString(36)};
// 문제를 지우거나 새로 만들어 달라고 한 것은 mat 줄의 tfix{카드 번호:{n 요청 번호, why 까닭, old 지난 문제들, del 지운 문제}}에 적는다. 노트는 PC만 쓰므로, 지운 문제는 화면에서만 뺀다. task0은 노트에 있는 문제 전부다
// PC는 문제 하나를 바꾸면 그 문제에 같은 요청 번호(n)와 바꾼 까닭(re)을 적는다. bad면 만들지 못한 것이다
const trim=(n,m)=>{const all=n.task0||n.task,gone=Object.keys(m?.tfix||{}).filter(c=>m.tfix[c].del);return!all||!gone.length&&!n.task0?n:{...n,task0:all,task:Object.fromEntries(Object.entries(all).filter(([c])=>!gone.includes(c)))}};
function fromRows(rows){
 const of=p=>Object.entries(rows).filter(([k,v])=>k.startsWith(p+':')&&v).map(([k,v])=>[k.slice(p.length+1),v]);
 const gone=rows['set:gone']?.ids||[],mr=Object.fromEntries(of('mat'));
 const jobs=Object.fromEntries(of('job')),scans=of('mat').filter(([,v])=>v.scan).map(([,v])=>v).sort((a,b)=>a.at-b.at);scans.forEach(x=>delete mr[x.id]);const parts=of('mat').filter(([,v])=>v.part).map(([,v])=>v);
 return{gone,jobs,scans,parts,plan:rows['plan:v2']||rows['plan:main']||null,mats:[...of('mat').filter(([k,v])=>!seed(k)&&!v.scan&&!v.part).map(([k,v])=>filled(v,jobs[k])).sort(byNew),...MATS.filter(m=>!gone.includes(m.id)).map(m=>({...m,...mr[m.id]}))],
  notes:Object.fromEntries(of('note').map(([k,n])=>[k,trim(n,mr[k])])),cm:Object.fromEntries(of('cm')),rv:Object.fromEntries(of('rv').map(([k,v])=>[k,{...Note.blank(),...v}])),
  memos:of('memo').map(([,v])=>v).sort(byNew),wos:Object.fromEntries(of('wo')),pics:Object.fromEntries(of('pic').sort((a,b)=>a[1].at-b[1].at).map(([k,v])=>[v.n||k,v])),logs:Object.fromEntries(of('log')),
  set:{...SET,...rows['set:main']},seen:{d:null,id:null,m:{},...rows['set:seen']},busyOn:rows['now:day']?.busyOn||null}}
function toRows(S){
 const o={'set:main':S.set,'set:gone':{ids:S.gone},'set:seen':S.seen,'now:day':{busyOn:S.busyOn}};
 S.mats.forEach(m=>o['mat:'+m.id]=seed(m.id)?{id:m.id,st:m.st,t:m.t===MATS.find(x=>x.id===m.id).t?undefined:m.t}:m);
 [...S.scans,...S.parts].forEach(m=>o['mat:'+m.id]=m);
 S.memos.forEach(m=>o['memo:'+m.id]=m);
 for(const k in S.rv)o['rv:'+k]=S.rv[k];
 for(const k in S.cm)o['cm:'+k]=S.cm[k];
 for(const d in S.wos)if(d===day()||S.wos[d].feel||didWo(S.wos[d]))o['wo:'+d]=S.wos[d];
 for(const d in S.logs)o['log:'+d]=S.logs[d];
 for(const n in S.pics)o[picId(n)]={...S.pics[n],n};
 return JSON.parse(JSON.stringify(o))}
// 손대지 않은 기본값은 저장하지 않는다
const defaults=()=>{const s=fromRows({});s.wos[day()]=newWo(day(),S);return toRows(s)};
// 지워도 되는 줄은 직접 만든 메모와 자료뿐이다. 기록은 화면에서 사라져도 지우지 않는다
const removable=id=>id.startsWith('memo:')||id.startsWith('pic:')||(id.startsWith('mat:')&&!seed(id.slice(4)));
// 두 기기가 같은 날 풀이 기록을 남기면 합친다. 메모를 보여 준 날도 합치고, 같은 날 서로 다른 메모를 골랐으면 먼저 저장된 쪽을 따른다
const mergeSeen=(a,b)=>{const m={...a.m};for(const k in b.m)if(!(m[k]>b.m[k]))m[k]=b.m[k];
 if(a.d===b.d&&a.id!==b.id){if(a.m[b.id])m[b.id]=a.m[b.id];else delete m[b.id]}
 return{...(a.d>=b.d?a:b),m}};
// 두 기기에서 카드 메모를 적었으면 카드마다 나중 것을 남긴다
const mergeCm=(a,b)=>{const o={...a};for(const c in b)if(!(o[c]?.at>b[c].at))o[c]=b[c];return o};
const merge=(id,theirs,mine)=>id.startsWith('cm:')&&theirs?mergeCm(theirs,mine):id==='set:seen'&&theirs?.m?mergeSeen(theirs,mine):id.startsWith('log:')&&theirs?.a?{a:[...theirs.a.filter(t=>!mine.a.some(m=>m.k===t.k)),...mine.a]}:mine;

let ex=null; // 지금 보이는 상황 연습
let S=null,store=null,link={s:'loading',at:null};
const keep=()=>({draft:S?.draft||local().draft||{},rev:S?S.rev:local().rev||null,qz:S?S.qz:local().qz||null,plus:S?S.plus:local().plus||null});
const save=()=>{if(!S)return;try{localStorage.setItem(KEY,JSON.stringify(keep()))}catch{}
 store?.save(toRows(S),defaults(),removable)};
const roll=()=>{if(!S.wos[day()])S.wos[day()]=newWo(day(),S);padSets(S.wos[day()])};
const W=()=>S.wos[day()];
const isBusy=()=>S.busyOn===day();
// 오늘 마친 카드. f는 처음 보는 카드였는지(1, 0). f가 없는 옛 줄은 전날까지 같은 방식으로 푼 적이 있는지로 가린다
const typeOf=l=>[...(l.ok||[]),...(l.no||[])].some(k=>k[0]==='!'),firstOf=l=>l.f??+!Object.entries(S.logs).some(([d,x])=>d<day()&&x.a?.some(o=>o.r==='card'&&o.id===l.id&&o.c===l.c&&typeOf(o)===typeOf(l)));
const cardLogs=f=>(S.logs[day()]?.a||[]).filter(l=>(l.r==='card'||l.r==='light')&&firstOf(l)==f).length,solved=()=>cardLogs(0),learned=()=>cardLogs(1);
const LINK={loading:'불러오는 중',slow:'저장소에 아직 닿지 않아요',saving:'저장 중',saved:'저장됨',error:'저장하지 못했어요',off:'저장할 수 없는 화면',login:'로그인 전'};
const linkText=()=>LINK[link.s]+(link.s==='saved'&&link.at?` · ${pad(link.at.getHours())}:${pad(link.at.getMinutes())}`:'');
const showLink=()=>document.querySelectorAll('[data-link]').forEach(e=>{e.textContent=linkText();e.className='link '+link.s});

let undo=null,tt;
const toast=(m,u)=>{undo=u||null;toastEl.innerHTML=`<span>${esc(m)}</span>${u?'<button data-a="undo">되돌리기</button>':''}`;
 (sheet.open?sheet:document.body).append(toastEl);toastEl.className='on';clearTimeout(tt);tt=setTimeout(()=>toastEl.className='',u?6000:3200)};
const withUndo=(m,f)=>{const b=JSON.stringify(S);f();toast(m,()=>{S={...JSON.parse(b),jobs:S.jobs,notes:S.notes,pics:S.pics};S.mats.forEach(m=>retrim(m.id));fill();render()});render()};

// 자료의 상태: off 복습하지 않음, wait 노트가 아직 없음, new 노트를 처음 읽기 전, ready 복습 중
// 맡긴 자료가 노트가 되기까지: wait PC를 기다림, read 글 뽑는 중, check 글 확인 필요, write 노트 쓰는 중, fail 실패. 맡기지 않았거나 다 됐으면 null
const stage=m=>{const j=S.jobs[m.id];return!m.ask||m.st==='off'?null:j?.n!==m.ask?'wait':j.s==='done'?null:j.s};
const STAGE={check:'글자 확인',cut:'나눌 곳 확인',tidy:'사진과 대조 중',write:'노트 쓰는 중',fail:'만들지 못함'};
const stageSay=m=>{const g=stage(m);if(m.k==='book'&&g==='wait'){const n=Book.readN(m);return n?`${m.total}장 중 ${n}장 읽음`:'글자 읽기 전'}if(m.k==='book'&&g==='write')return'나눌 곳 찾는 중';const w=m.k==='yt'?'자막':'글자';return g==='wait'?(m.k==='txt'||m.read||m.fix?'노트 쓰기 전':w+' 읽기 전'):g==='read'?w+' 읽는 중':STAGE[g]};
const stat=m=>m.st==='off'?'off':!S.notes[m.id]?'wait':m.st==='ready'&&S.rv[m.id]?.due?'ready':'new';
const retrim=id=>{if(S.notes[id])S.notes[id]=trim(S.notes[id],S.mats.find(m=>m.id===id))};
// 문제 하나의 상태: 새 문제를 기다리는 중이면 'wait', 만들지 못했으면 'bad'
const tfixOf=(m,c)=>{const f=S.mats.find(x=>x.id===m)?.tfix?.[c],t=S.notes[m]?.task?.[c];return!f?.n||!t?null:t.n!==f.n?'wait':t.bad?'bad':null};
const rvOf=id=>S.rv[id]||(S.rv[id]=Note.blank());
const ready=()=>S.mats.filter(m=>stat(m)==='ready');
// 복습은 카드마다 따로 돈다. 아직 풀어 본 적이 없는 카드는 노트의 날짜를 따른다. 문제로 낼 말이 없는 카드는 나오지 않는다
const DAILY=5,BUSY=2;
const cardRv=(rv,c)=>rv.card?.[c]||{s:rv.s||0,due:rv.due};
// 응용문제(task)가 있는 노트에서 light는 문제가 없어 한 번만 훑는 카드다. x는 그 카드의 응용문제를 본 적이 있다는 표시
const deck=m=>{const n=S.notes[m.id],rv=S.rv[m.id]||Note.blank();return Note.cards(n,rv).filter(p=>n.task||Note.hides(n,rv,p).length).map((p,i)=>{const r=rv.card?.[p.id];return{m:m.id,c:p.id,i,extra:p.extra,light:!!n.task&&!n.task[p.id],...cardRv(rv,p.id),seen:n.task?!!r?.x:!!r}}).filter(x=>!(x.light&&x.seen))};
const fresh=m=>deck(m).filter(x=>!x.seen);
const nextDue=m=>deck(m).filter(x=>x.seen).map(x=>x.due).sort()[0];
const dueSay=m=>{const d=nextDue(m),n=fresh(m).length;return d<=day()||!n?(d?when(d):'없음'):`새 카드 ${n}장`};
// 복습할 때가 된 카드. 처음 보는 카드는 여기에 넣지 않고 자료마다 한 번에 다 볼 수 있게 한다
const due=()=>ready().flatMap(m=>deck(m).filter(x=>x.seen&&x.due<=day())).sort((a,b)=>a.due<b.due?-1:a.due>b.due?1:a.i-b.i);
// 하루에 복습하는 카드는 정해 둔 장수까지다. 나머지는 다음 날로 이어진다. 새로 학습한 카드는 세지 않는다
const room=()=>Math.max(0,(isBusy()?BUSY:DAILY)+(S.plus?.d===day()?S.plus.n:0)-solved());
const left=()=>due().slice(0,room());
// t는 문제의 유형. 없으면 빈칸 문제다
const askOf=c=>S.notes[c.m]&&S.mats.some(m=>m.id===c.m)?Note.ask(S.notes[c.m],c.k,rvOf(c.m),c.t):null;
const cardOf=c=>S.notes[c.m]&&S.mats.some(m=>m.id===c.m)&&Note.cards(S.notes[c.m],rvOf(c.m)).find(p=>p.id===c.c);
// 그 말을 물을 유형. 가장 오래 안 나온 것으로 고른다
const kindOf=(m,k)=>Note.kind(S.notes[m],k,rvOf(m));
// 오답 복습에 나올 말. 오늘까지 때가 된 것만 모은다
const wrong=()=>ready().flatMap(m=>Object.entries(S.rv[m.id].no||{}).filter(([k,x])=>x.due<=day()&&askOf({m:m.id,k})).map(([k])=>({m:m.id,k,t:kindOf(m.id,k)})));
// 풀던 문제 qz = {t:'no' 오답 복습, d 날짜, l:[{m,k 말 번호,t 유형}], i, pick, log, o}
// 카드 복습은 {t:'cards', d, i, l:[{m,c 카드, seen 본 적 있음, ks:[말 번호], a:{말 번호:고른 선지}, o:{말 번호:선지 순서}, t:{말 번호:유형}}]}. 카드 한 장과 그 문제가 한 화면에 있다
// 응용문제에서 다시풀기를 고르면 redo가 붙은 것을 맨 뒤에 더해, 카드를 다 넘긴 뒤 문제만 한 번 더 낸다
const qlive=t=>S.qz?.t===t&&S.qz.d===day()&&S.qz.i<S.qz.l.length;
// 처음 보는 카드를 보던 중이면 그 자료의 번호(qz.v)
const fromNew=()=>qlive('cards')&&S.qz.v||null;
// 복습 기록을 처음으로 되돌리면, 되돌리기 전에 이 기기에서 풀던 문제는 버린다
const stale=z=>z?.t==='cards'?z.l.some((c,i)=>(c.seen||i<z.i)&&cardOf(c)&&!S.rv[c.m]?.card?.[c.c]):z?.t==='no'&&z.l.slice(z.i+(z.pick!=null)).some(c=>!S.rv[c.m]?.no?.[c.k]);
const drilled=()=>(S.logs[day()]?.a||[]).filter(l=>l.r==='quiz').length;
const woItems=()=>{const l=W().items,s=l.filter(x=>x.short);return isBusy()?(s.length?s:l.slice(0,2)):l};
const woMin=k=>isBusy()?10:+(S.plan.min?.[k]??S.plan.min)||0;
// 설명은 기록에 남은 사본이 아니라 지금 계획의 것을 보여 준다. 계획의 글을 고치면 이미 연 날에도 바로 바뀐다
const says=x=>S.plan?.days[W().k]?.find(p=>p.n===x.n)||x;
const woSets=x=>isBusy()?x.sets.slice(0,2):x.sets;
const woName=()=>isBusy()?'짧은 전신 운동':W().k?'맨몸운동 '+esc(W().k):'전신 근력 A';
// gap이 있으면 운동한 다음 날 쉬고, 없으면 정해 둔 요일에 쉰다
const restDay=()=>S.plan?.gap?!!S.wos[day(-1)]&&didWo(S.wos[day(-1)]):!!S.plan?.rest?.includes(today().getDay());
const mmss=s=>Math.floor(s/60)+':'+pad(s%60);
const vidLink=v=>`<button class="vid" data-a="play" data-v="${esc([v.vid,+v.sec||0,0,'오늘의 영상'].join(','))}">${ic('yt')}<span>${esc(S.plan?.vids?.[v.vid]||'영상')}</span></button>`;
const ro=t=>{const c=(String(t).charCodeAt(String(t).length-1)-0xac00)%28;return t+(c>0&&c!==8?'으로':'로')};
const woProg=()=>{const a=woItems().flatMap(woSets);return[a.filter(s=>s.ok).length,a.filter(s=>s.ok||!s.opt).length]};
// 메모를 "오늘"에 다시 보여 주는 때: 적은 날부터 3일, 1주, 2주, 한 달, 그 뒤로는 한 달마다. 하루 한 장이고 오래 밀린 것부터 나온다
// 늦게 보여 준 메모가 며칠 만에 또 나오지 않도록, 본 날에서 3일이 안 된 차례는 건너뛴다
const AGAIN=[3,7,14,30];
const span=(a,b)=>Math.round((new Date(b+'T00:00')-new Date(a+'T00:00'))/864e5);
const memoDue=m=>{const w=day(0,m.at),l=S.seen.m[m.id],min=l?span(w,l)+3:0;let n=AGAIN.find(x=>x>=min);if(!n)n=Math.ceil(min/30)*30;return day(n,m.at)};
const pickMemo=()=>{if(S.seen.d===day())return;
 const m=S.memos.filter(m=>!m.done&&m.at&&memoDue(m)<=day()).sort((a,b)=>memoDue(a)<memoDue(b)?-1:memoDue(a)>memoDue(b)?1:a.at-b.at)[0];
 if(m)S.seen={d:day(),id:m.id,m:{...S.seen.m,[m.id]:day()}}};
const todayMemo=()=>S.seen.d===day()?S.memos.find(m=>m.id===S.seen.id&&!m.done):null;
const ago=m=>{const n=span(day(0,m.at),day());return n>0?n+'일 전':'오늘'};
const addLi=a=>`<p class="more"><small>${+a.d.slice(5,7)}월 ${+a.d.slice(8)}일</small><span class="pre">${esc(a.t)}</span></p>`;
const memoLi=m=>`<li><div class="row mm"><button class="ck" role="checkbox" aria-checked="${!!m.done}" aria-label="${esc((m.t||m.x||'찍은 사진').slice(0,40))} 완료" data-a="done" data-v="${m.id}"><i>${ic('check')}</i></button>
 <button class="g ${m.done?'dim':''}" data-a="memo" data-v="${m.id}">${m.t?`<span class="cl2">${esc(m.t)}</span>`:''}${m.x?`<span class="cl2 ${m.t?'s':''}">${esc(Mark.texts(m.x,m.h).join(' · ')||m.x)}</span>`:''}${memoPics(m,4)}<small>${m.sc?memoSay(m)+' · ':''}${ago(m)}${m.add?.length?` · 덧붙인 말 ${m.add.length}개`:''}</small></button></div></li>`;

const V={
today(){
 const l=left(),n=l.length,on=fromNew(),go=qlive('cards')&&!on&&S.qz.l.length-S.qz.i,wn=qlive('no')?S.qz.l.length-S.qz.i:wrong().length,done=solved(),any=done||drilled(),lr=learned(),wb=c=>`<button class="btn ${c}" data-a="drill">${qlive('no')?'오답 이어서 풀기':'오답 복습'}${c==='y'?'':` ${wn}개`}</button>`,[a,b]=woProg(),nw=S.mats.filter(m=>/new|ready/.test(stat(m))).map(m=>({m,n:fresh(m).length,on:on===m.id||stat(m)==='ready'&&deck(m).some(x=>x.seen)})).filter(x=>x.n||on===x.m.id).sort((a,b)=>b.on-a.on),nn=nw.reduce((a,x)=>a+x.n,0),d=today(),mm=todayMemo(),hl=mm?.x?Mark.texts(mm.x,mm.h):[],rest=!n&&due().length;
 return `<div class="hero"><div class="w"><div class="row sp"><h2>${d.getMonth()+1}월 ${d.getDate()}일 ${'일월화수목금토'[d.getDay()]}요일</h2><button class="ic" data-a="settings" aria-label="설정">${ic('gear')}</button></div>
 ${go?`<div class="big"><b>${go}</b>${S.qz.l[S.qz.i].redo?'개':'장'} 남음</div><p>풀던 곳부터 이어집니다.</p><button class="btn y" data-a="study">이어서 하기</button>`
 :n?`<div class="big"><b>${n}</b>장 카드 복습</div><p>${[...new Set(l.map(x=>x.m))].map(id=>esc(S.mats.find(m=>m.id===id).t)).join(', ')}. 카드마다 문제를 풀어요.</p><button class="btn y" data-a="study">시작하기</button>`
 :wn?`<div class="big"><b>${wn}</b>개 오답 복습</div><p>지난번에 모르거나 틀린 것을 한 번 더 풀어 봅니다.</p>${wb('y')}`
 :nn&&!any?`<div class="big"><b>${nn}</b>장 새 카드</div><p>오늘은 복습이 없어요. 아래에서 새로 학습할 자료를 골라 보세요.</p>`
 :`<div class="big">${any?'오늘 복습을 마쳤어요':'오늘은 복습이 없어요'}</div><p>${[drilled()&&`오답 ${drilled()}개를 풀었어요.`,rest&&'나머지 복습은 내일 이어서 나와요.',nn?`새로 학습할 카드가 ${nn}장 있어요.`:!any&&!lr&&'새 자료를 담으면 카드로 만들어 드려요.'].filter(Boolean).join(' ')}</p>`}
 <dl class="tally"><div><dt>오늘 새로 학습</dt><dd>${lr}장</dd></div><div><dt>오늘 복습</dt><dd>${done}장</dd></div></dl>
 ${(go||n)&&wn?`<div style="margin-top:8px">${wb('q')}</div>`:''}${!go&&rest&&done?`<button class="lk" data-a="plus">복습 ${DAILY}장 더 하기</button>`:''}<button class="sw" role="switch" aria-checked="${isBusy()}" data-a="busy"><i></i><span>바쁜 날 <small>복습 ${BUSY}장, 운동 10분</small></span></button></div></div>
 <div class="w">${nw.map(({m,n,on})=>`<section class="sec row"><div class="g"><h2>${esc(m.t)}</h2><p class="s">${!n?`다시풀기 ${S.qz.l.length-S.qz.i}개 남음`:on?`새 카드 ${n}장 남음`:`새 카드 ${n}장`}</p></div><button class="lk" data-a="learn" data-v="${m.id}">${on?'이어서':'시작하기'}</button></section>`).join('')}
 <section class="sec row wo"><div class="g"><h2>${woName()}</h2><p class="s">${W().feel?'기록을 마쳤어요.':a?`${b}세트 중 ${a}세트 완료`:(restDay()?'오늘은 쉬는 날이에요. 하고 싶으면 해도 됩니다.':woItems().length>5?`운동 ${woItems().length}개 · 약 ${woMin(W().k)}분`:woItems().map(x=>esc(x.n)).join(', '))}</p></div><button class="lk" data-a="go" data-v="workout">${W().feel?'기록 보기':a?'이어서':'운동하기'}</button></section>
 ${mm?`<section class="sec again"><div class="row sp"><h2>지난 메모</h2><span class="s">${ago(mm)}</span></div><button class="body" data-a="memo" data-v="${mm.id}">${hl.length?`<span class="hls">${hl.slice(0,5).map(t=>`<span><mark class="cl6">${esc(t)}</mark></span>`).join('')}</span><small>${hl.length>5?`하이라이트 ${hl.length-5}개 더, `:''}글 전체 보기</small>`:mm.x?`<span class="ctx"><span class="pre cl6">${esc(mm.x)}</span></span>`:''}${mm.sc?memoPics(mm,4)+`<small>${memoSay(mm)}</small>`:''}${mm.t?`<span class="pre cl6">${esc(mm.t)}</span>`:''}</button>${(mm.add||[]).slice(-3).map(addLi).join('')}
 <div class="two"><button class="btn q" data-a="say" data-v="${mm.id}">한마디 더 적기</button><button class="btn q" data-a="done" data-v="${mm.id}">완료</button></div></section>`:''}
 <p class="s" style="padding-bottom:20px"><span data-link class="link"></span></p></div>`},
learn(){return `<div class="w"><div class="top"><h1>자료</h1><button class="lk" data-a="add" data-v="yt">자료 담기</button></div>
 <input id="find" type="search" placeholder="제목으로 찾기" aria-label="제목으로 찾기" value="${esc(S.draft.find)}"><ul id="mats">${matList()}</ul></div>`},
note(){
 const v=S.rev,m=S.mats.find(x=>x.id===v?.m),n=m&&S.notes[m.id];if(!n)return V.learn();
 const rv=S.rv[m.id]||Note.blank(),st=stat(m),l=Note.cards(n,rv);
 const quit=`<button class="ic" data-a="go" data-v="today" aria-label="닫기">${ic('x')}</button>`,shut='<button class="btn" data-a="go" data-v="today">닫기</button>',all=()=>`<div class="all" data-n="${esc(m.id)}">${Note.html(n,rv,null,{vid:m.vid,ex})}</div>`;
 if(!l.length){exam(n);return `<div class="w nt"><div class="top"><h1>${esc(m.t)}</h1>${quit}</div>${all()}</div><div class="foot"><div class="w">${shut}</div></div>`}
 const start=st==='new'?`<button class="btn" data-a="learn" data-v="${m.id}">복습 시작하기</button>`:'',more=Note.rest(n).length;
 // 마지막 카드 다음 장에는 카드에 없는 내용이 나온다. 형광 표시로 카드가 늘어도 자리가 밀리지 않게 번호가 아니라 end로 둔다
 if(v.end&&more){exam(n);
  return `<div class="bar"><i style="width:100%"></i></div><div class="w nt"><div class="top"><span class="s">${esc(m.t)}</span>${quit}</div><h1 style="font-size:22px">카드에 없는 내용 ${more}개</h1><p class="s">${REST}</p>${all()}</div>
  <div class="foot"><div class="w"><div class="row"><button class="btn q pv" data-a="page" data-v="-1" aria-label="이전 카드">${ic('back')}</button>${start||shut}</div></div></div>`}
 const at=v.p=Math.max(0,Math.min(+v.p||0,l.length-1)),last=at===l.length-1,x=v.hide,any=Object.keys(Note.inks(n,rv)).length;
 // 넘겨 보며 푸는 문제는 연습이라 날짜와 오답 기록을 바꾸지 않는다
 if(v.q?.m!==m.id||v.q.c!==l[at].id)v.q=deal({m:m.id,c:l[at].id});else revive(v.q);
 const ks=x?[]:asks(v.q);
 return `<div class="bar"><i style="width:${(at+1)/l.length*100}%"></i></div><div class="w nt"><div class="top"><span class="s">${esc(m.t)} · ${at+1} / ${l.length}</span>${quit}</div>
 <div class="pg" data-n="${esc(m.id)}" data-c="${esc(l[at].id)}">${Note.html(n,rv,l[at],{vid:m.vid,hide:x})}</div>${cardMemo(m.id,l[at])}${quizzes(v.q,ks,ks,true)}${n.task&&!n.task[l[at].id]?`<p class="s">${LIGHT}</p>${n.task0?.[l[at].id]?`<button class="lk" data-a="tback" data-v="${esc(m.id+','+l[at].id)}">지운 문제 되돌리기</button>`:''}`:''}${ks.length&&ks.every(k=>k in v.q.a)?'<button class="lk" data-a="again">다른 문제로 다시 풀기</button>':''}</div>
 <div class="foot"><div class="w">${x?`<p class="s">${n.task?'누르면 열리고, 한 번 더 누르면 가려요.':'누르면 열리고, 몰랐다면 한 번 더 누르세요. 몰랐던 말은 내일 오답 복습에 나와요.'}</p>`:any?'':`<p class="s">기억하고 싶은 말을 누르면 형광 표시가 ${n.task?'돼요':'되고, 문제로 먼저 나와요'}. ${matchMedia('(pointer:fine)').matches?'카드를 우클릭하면':'카드를 꾹 누르면'} 메모를 쓸 수 있어요.</p>`}
 <div class="row sp"><button class="lk" data-a="hide" aria-pressed="${!!x}">${x?'다시 보기':'가리고 보기'}</button>${more&&!last?'<button class="lk" data-a="more">더 보기</button>':''}</div>
 <div class="row"><button class="btn q pv" data-a="page" data-v="-1" aria-label="이전 카드" ${at?'':'disabled'}>${ic('back')}</button>${!last?'<button class="btn" data-a="page" data-v="1">다음 카드</button>':!more?start||shut:start?start+`<button class="btn q pv" data-a="page" data-v="1" aria-label="카드에 없는 내용" style="transform:scaleX(-1)">${ic('back')}</button>`:'<button class="btn" data-a="page" data-v="1">카드에 없는 내용</button>'}</div></div></div>`},
drill(){
 const z=S.qz;if(!['cards','no'].includes(z?.t))return V.today();
 const cd=z.t==='cards';
 // 하던 사이에 자료나 형광 표시가 바뀌어 낼 수 없게 된 것은 건너뛴다
 while(z.i<z.l.length&&!(cd?cardOf(z.l[z.i])&&(!z.l[z.i].redo||asks(z.l[z.i]).length):askOf(z.l[z.i]))){z.i++;z.pick=null}
 if(z.i>=z.l.length)return drillEnd(z);
 const c=z.l[z.i];if(cd)revive(c);const m=S.mats.find(x=>x.id===c.m),tail=z.i+1<z.l.length,ks=cd&&asks(c),wait=cd&&ks.filter(k=>!(k in c.a)),p=z.pick,ans=p!=null;
 // 다시풀기는 카드와 따로 센다
 const base=cd?z.l.findIndex(x=>x.redo):-1,cut=base<0?z.l.length:base,redo=!!c.redo,no=redo?z.i-cut:z.i,all=redo?z.l.length-cut:cut;
 const top=`<div class="bar"><i style="width:${(no+(cd?(ks.length-wait.length)/(ks.length||1):ans?1:0))/all*100}%"></i></div><div class="w nt"><div class="top"><span class="s">${redo?'다시풀기':cd?'카드':'오답 복습'} ${no+1} / ${all} · ${esc(m.t)}</span><button class="ic" data-a="go" data-v="today" aria-label="잠시 멈추기">${ic('x')}</button></div>`;
 if(!cd)return `${top}${ques(c,p,z.o)}</div><div class="foot"><div class="w">${ans?`<button class="btn" data-a="next">${tail?'다음':'결과 보기'}</button>`:'<button class="btn q" data-a="pick" data-v="-1">모르겠음</button>'}</div></div>`;
 // 처음 보는 카드는 카드 아래에 문제가 모두 이어진다. 본 적 있는 카드는 답이 보이지 않게 문제를 한 개씩 먼저 잇고, 다 풀면 그 아래에 카드를 보인다
 const n=S.notes[c.m],pg=cardOf(c),talk=pg.rows.some(r=>r.b.type==='talk'),good=ks.filter(k=>c.a[k]===0).length,show=c.seen?ks.filter(k=>k in c.a||k===wait[0]):ks,
  card=o=>`<div class="pg" data-n="${esc(c.m)}" data-c="${esc(c.c)}">${Note.html(n,rvOf(c.m),pg,{vid:m.vid,...o})}</div>${cardMemo(c.m,pg)}`,
  qs=quizzes(c,ks,show);
 // 응용문제가 있는 노트: 처음 보는 카드는 카드와 문제를 함께, 다음부터는 문제를 풀고 나서 카드를, 다시풀기는 문제만 보인다
 if(n.task){const more=redo?0:(base<0?0:z.l.length-base)+(c.a[ks[0]]<0?1:0),label=redo?(tail?'다음 문제':'마치기'):z.i+1<cut?'다음 카드':more?`다시풀기 ${more}개 풀기`:'마치기';
  return `${top}${redo?`${no?'':'<p class="cd s">다시풀기를 고른 문제만 모았어요. 카드 없이 한 번 더 풀어 보세요.</p>'}${qs}`:c.seen?`${qs}${wait.length?'':`<div style="margin-top:28px">${card()}</div>`}`:`<p class="cd s">${ks.length?'카드 아래 문제의 답이 이 카드에서 외울 내용이에요.':LIGHT}${talk?' 답안은 소리 내어 읽어 보세요.':''}</p>${card()}${qs}`}</div>
  <div class="foot"><div class="w">${wait.length?(c.seen?'<p class="s">머릿속으로 답한 뒤 답을 보세요.</p>':'<button class="btn q" data-a="down" data-v="0">문제 보기</button>'):`<button class="btn" data-a="next">${label}</button>`}</div></div>`}
 return `${top}${c.seen?`${qs}${wait.length?'':`<p class="cd" id="card" style="margin-top:28px">${!good?'이번에 알아가요.':good===ks.length?'모두 맞혔어요.':`${ks.length}개 중 ${good}개를 맞혔어요.`} ${talk?'소리 내어 한 번 읽어 보세요.':'카드를 한 번 훑어보세요.'}</p>${card({done:Object.fromEntries(ks.map(k=>[k,c.a[k]===0]))})}`}`
  :`<p class="cd s">${ks.length?'아래로 내리면 이 카드의 문제가 이어져요. ':''}기억하고 싶은 말은 눌러서 표시하세요.${talk?' 답안은 소리 내어 읽어 보세요.':''}</p>${card()}${qs}`}</div>
  <div class="foot"><div class="w">${wait.length?`<button class="btn q" data-a="down" data-v="${ks.indexOf(wait[0])}">${wait.length===ks.length?`문제 ${ks.length}개`:`다음 문제 · ${wait.length}개 남음`}</button>`:`<button class="btn" data-a="next">${tail?'다음 카드':'마치기'}</button>`}</div></div>`},
workout(){
 const[a,b]=woProg(),w=W();
 return `<div class="w"><div class="top"><div><h1>${woName()}</h1><p class="s">${S.plan?`${planWeek(S,day())}주차${woMin(w.k)?` · 약 ${woMin(w.k)}분`:''}`:`주 ${S.set.week}회 계획`}</p></div><button class="lk" data-a="plan">${S.plan?'계획 보기':'계획 설정'}</button></div>
 ${S.plan&&!w.feel?planTop(w):''}
 ${w.feel?`<div class="card"><h2>오늘 운동을 기록했어요</h2><p>${S.plan?`${{easy:'쉬움',ok:'적당함',hard:'힘듦'}[w.feel]}으로 기록했습니다. ${esc(S.plan.rule)}`:{easy:'쉬움으로 기록했습니다. 다음에도 쉬우면 횟수나 무게를 조금 올립니다.',ok:'적당함으로 기록했습니다. 다음에도 같은 강도로 갑니다.',hard:'힘듦으로 기록했습니다. 다음에도 힘들면 한 세트를 줄입니다.'}[w.feel]}</p><button class="lk" data-a="refeel">기록 고치기</button></div>`:`<p class="s">세트를 마칠 때마다 칸을 누르세요.</p>`}
 ${woItems().map(x=>[x,w.items.indexOf(x)]).map(([x,i])=>`<section class="sec"><div class="row sp"><div><h2>${esc(x.n)}</h2><p class="s">${esc(x.p)}${says(x).goal&&!x.sw?` · ${esc(says(x).goal)}`:''}</p>${says(x).how&&!x.sw?`<p class="how">${esc(says(x).how)}</p>`:''}</div>${x.w?`<div class="st"><button data-a="kg" data-v="${i},-1" aria-label="${esc(x.n)} 무게 줄이기">−</button><b>${esc(x.w)}kg</b><button data-a="kg" data-v="${i},1" aria-label="${esc(x.n)} 무게 늘리기">+</button></div>`:''}</div>${x.sw?'':picBox(x.n)}
 <div class="sets">${woSets(x).map((s,j)=>`<button class="set" aria-pressed="${s.ok}" data-a="set" data-v="${i},${j}">${esc(s.r)}${esc(x.u)}<small>${s.ok?'완료':j+1+'세트'+(s.opt?' · 선택':'')}</small></button>`).join('')}</div>
 <div class="row sp" style="margin-top:8px"><div class="row s">${x.u!=='회'?'남은 세트 시간':'남은 세트 횟수'} <div class="st"><button data-a="rep" data-v="${i},-1" aria-label="${esc(x.n)} 횟수 줄이기">−</button><button style="margin-left:6px" data-a="rep" data-v="${i},1" aria-label="${esc(x.n)} 횟수 늘리기">+</button></div></div><button class="lk" data-a="pain" data-v="${i}">아파요</button></div>${noteBox(x,i)}</section>`).join('')}
 ${w.feel?'':`<section class="sec"><h2>오늘 운동은 어땠나요?</h2><p class="s">${b}세트 중 ${a}세트 완료</p><div class="feel">${[['easy','쉬움'],['ok','적당'],['hard','힘듦']].map(f=>`<button class="btn q" data-a="feel" data-v="${f[0]}" ${a?'':'disabled'}>${f[1]}</button>`).join('')}</div></section>`}
 <section class="sec"><h2>지난 운동</h2>${past().length?`<ul>${past().map(w=>`<li><div class="row"><div class="g"><h3>${w.items.map(x=>esc(x.n)).join(', ')}</h3><small>${when(w.d)==='오늘'?'오늘':`${+w.d.slice(5,7)}월 ${+w.d.slice(8)}일`} · ${w.items.flatMap(x=>x.sets).filter(s=>s.ok).length}세트</small>${w.items.filter(x=>x.note).map(x=>`<p class="s wl">${esc(x.n)}: ${esc(x.note)}</p>`).join('')}</div><span class="tag">${{easy:'쉬움',ok:'적당',hard:'힘듦'}[w.feel]||'마무리 전'}</span></div></li>`).join('')}</ul>`:'<p class="empty">아직 지난 기록이 없어요.</p>'}</section></div>`},
memo(){
 const at=m=>m.done===true?m.at:m.done,A=S.memos.filter(m=>!m.done),D=S.memos.filter(m=>m.done).sort((a,b)=>at(b)-at(a));
 return `<div class="w"><div class="top"><h1>메모</h1><button class="lk" data-a="add" data-v="txt">글과 함께 적기</button></div><form data-f="quick" class="row"><input id="quick" placeholder="떠오른 생각" aria-label="떠오른 생각" value="${esc(S.draft.quick)}"><button class="btn" style="width:auto;flex:none">추가</button></form>${scanCard()}
 ${A.length?`<ul style="margin-top:14px">${A.map(memoLi).join('')}</ul>`:`<p class="empty">${D.length?'남은 메모가 없어요.':'아직 메모가 없어요. 위에 한 줄 적어 보세요.'}</p>`}
 ${D.length?`<section class="sec"><h2>완료 ${D.length}</h2><ul>${D.map(memoLi).join('')}</ul></section>`:''}</div>`}
};
// 카드에 직접 적은 메모. 카드 바로 밑에 보이고 누르면 고친다. 노트를 다시 만들어 카드가 없어졌으면 첫 카드에 모아 보인다
const cardMemo=(m,pg)=>{const all=S.cm[m]||{},l=Note.cards(S.notes[m],rvOf(m)),ids=[pg.id,...(l[0]?.id===pg.id?Object.keys(all).filter(c=>!l.some(p=>p.id===c)):[])];
 return ids.filter(c=>all[c]?.t).map(c=>`<button class="cmemo" data-a="cmemo" data-v="${esc(m+','+c)}"><span class="s">내 메모${c!==pg.id||all[c].h!==pg.t?` · ‘${esc(all[c].h)}’ 카드에 적음`:''}</span><span class="pre">${esc(all[c].t)}</span></button>`).join('')};
// 문제 하나. free면 연습이라 다음에 나올 날을 적지 않는다. many면 한 화면에 여러 개가 있어서 고른 번호에 말 번호를 붙이고, 모르겠음도 문제마다 둔다
const LIGHT='가볍게 보는 카드예요. 한 번 훑으면 되고, 복습에는 나오지 않아요.';
const asks=c=>c.ks.filter(k=>askOf({m:c.m,k,t:c.t?.[k]}));
const quizzes=(c,ks,show,free)=>show.map(k=>`<section class="quiz" id="q${ks.indexOf(k)}"><h2>${k[0]==='!'?`<button class="qh" data-a="tfix" data-v="${esc(c.m+','+c.c)}" aria-haspopup="dialog">문제${c.seen?' · '+esc(cardOf(c).t):''}<span aria-hidden="true">⋯</span></button>`:'문제 '+(ks.indexOf(k)+1)}</h2>${k[0]==='!'?tnote(c)+task(c,k,free):ques({m:c.m,k,t:c.t?.[k]},c.a[k],c.o[k],true,free)}</section>`).join('');
const tnote=c=>({wait:'<p class="s">새 문제로 바꾸는 중이에요. 집 PC가 만들면 여기서 바로 바뀌어요.</p>',bad:'<p class="s">새 문제를 만들지 못했어요. ‘문제’를 눌러 다시 맡겨 주세요.</p>'}[tfixOf(c.m,c.c)]||'');
// 응용문제. 머릿속으로 답하고 답을 본 뒤(c.open), 스스로 고른다. 고른 값은 0 정답, -1 다시풀기. 자료에서 넘겨 볼 때(free)는 답만 보인다
const task=(c,k,free)=>{const q=askOf({m:c.m,k}),p=c.a[k],b=(a,v,t)=>`<button class="btn q" data-a="${a}" data-v="${esc(v)}">${t}</button>`,ans=p!=null;
 return `<p class="qt long">${q.t}</p>${c.open||ans?`<div class="ans" tabindex="-1"><p class="s">답</p><p>${q.full}</p></div>`:''}
 ${ans?`<div class="res" tabindex="-1"><p><b>${p?'다시풀기':'정답'}</b></p><p>${c.redo?(p?'내일 다시 나와요.':'3일 뒤에 다시 나와요.'):p?'카드를 다 본 뒤에 한 번 더 나와요.':''}</p></div>`:c.open?(free?'':`<div class="pickb">${b('pick','0|'+k,'정답')}${b('pick','-1|'+k,'다시풀기')}</div>`):`<div class="pickb">${b('peek',k,'답 보기')}</div>`}`};
const ques=({m:id,k,t},p,o,many,free)=>{const q=askOf({m:id,k,t}),m=S.mats.find(x=>x.id===id),x=S.rv[id]?.no?.[k],ans=p!=null,v=n=>many?esc(n+'|'+k):n;
 return `${q.h?`<p class="s">${q.h}</p>`:''}<p class="qt">${ans?q.full:q.t}</p>${q.c?`<p class="s">${q.c}</p>`:''}
 <div class="ops">${o.filter(i=>i<q.o.length).map((i,n)=>ans?`<div class="op ${i===0?'ok':i===p?'no':''}"><b>${n+1}</b><span>${q.o[i]}</span>${i===0?'<em>정답</em>':i===p?'<em>내 답</em>':''}</div>`:`<button class="op" data-a="pick" data-v="${v(i)}"><b>${n+1}</b><span>${q.o[i]}</span></button>`).join('')}</div>
 ${ans?`<div class="res" tabindex="-1"><h2>${p===0?'맞았어요':p<0?'이번에 알아가요':'틀렸어요'}</h2><p>${free?'':x?`${when(x.due)} 한 번 더 나와요.`:many?'':'두 번 이어서 맞혀서 오답 복습에서 뺐어요.'}</p>${q.d?`<p class="dd">${q.d}</p>`:''}${q.sec!=null&&m.vid?`<a class="lk" href="https://youtu.be/${encodeURIComponent(m.vid)}?t=${+q.sec}" target="_blank" rel="noopener">영상 ${Note.mm(+q.sec)} 열기</a>`:''}</div>`:many?`<button class="lk" data-a="pick" data-v="${v(-1)}">모르겠음</button>`:''}`};
// 카드에서 다루지 않은 내용의 제목 목록. 하나씩 펼쳐 보고, 거기서도 형광 표시를 할 수 있다
const REST='제목을 누르면 펼쳐져요. 여기서 형광 표시한 말은 카드로 나와요.';
const exam=n=>{if(!ex&&n.b.some(b=>b.type==='exam'))ex=Note.make()};
const restBox=m=>{const n=S.notes[m.id],k=Note.rest(n).length;if(!k)return'';exam(n);
 return `<section class="sec"><h2>${esc(m.t)}: 카드에 없는 내용 ${k}개</h2><p class="s">${REST}</p><div class="all" data-n="${esc(m.id)}">${Note.html(n,rvOf(m.id),null,{vid:m.vid,ex})}</div></section>`};
// 준비운동과 오늘 할 묶음 고르기
const planTop=w=>{const p=S.plan,k=w.k,m=p.warm[k]||(p.warm.items?p.warm:null),v=p.video?.[k],later=(p.days[k]||[]).filter(x=>x.from>planWeek(S,day()));
 return `<div class="chips">${p.order.map(o=>`<button data-a="day" data-v="${esc(o)}" aria-pressed="${k===o}">${esc(o)}</button>`).join('')}</div>
 ${m?`<p class="s" style="margin-top:12px">${restDay()?`${p.gap?'어제 운동했으니 ':''}오늘은 쉬는 날이에요. 하고 싶으면 해도 됩니다. `:''}${esc(planStage(S,day()).t)}${later.length?` (${later.map(x=>esc(x.n)).join(', ')})`:''}</p>
 <section class="sec">${v?`<h2>오늘의 영상</h2>${vidLink(v)}`:''}<h2 ${v?'style="margin-top:22px"':''}>${esc(m.t)}</h2><ul class="warm">${m.items.map(x=>`<li>${esc(x.n)}${x.how?`<p class="s how">${esc(x.how)}</p>`:''}${picsOf(x.n).length?picBox(x.n):''}</li>`).join('')}</ul>${p.note?`<p class="s" style="margin-top:14px">${esc(p.note)}</p>`:''}</section>`
 :'<p class="s" style="margin-top:12px">계획을 새로 바꿨어요. 오늘 적은 기록은 그대로 있고, 다음 운동부터 새 계획이 나옵니다.</p>'}`};
// 운동마다 적는 비고. 같은 운동을 지난번에 어떻게 했는지 바로 아래에 보여 준다
const md=d=>`${+d.slice(5,7)}월 ${+d.slice(8)}일`;
const lastNote=n=>allWos(S).filter(w=>w.d<day()).sort((a,b)=>a.d<b.d?1:-1).flatMap(w=>w.items.filter(x=>x.n===n&&x.note).map(x=>({d:w.d,t:x.note})))[0];
const noteBox=(x,i)=>{const l=lastNote(x.n);return `<label class="f wn" for="wn${i}">비고<textarea id="wn${i}" rows="1" maxlength="500" data-wn="${i}" data-d="${day()}">${esc(x.note)}</textarea></label>${l?`<p class="s wl">지난번(${md(l.d)}): ${esc(l.t)}</p>`:''}`};
// 동작 사진. 운동 이름마다 두 장(snap이 더 많으면 그만큼)까지, 본인만 보는 저장소에 둔다. 이름이 같은 운동은 같은 사진을 쓴다
const PICS=2,picMax=n=>Math.max(PICS,snapOf(n)?.snap?.length||0),snapOf=n=>{const l=S.plan?Object.values(S.plan.days).flat().filter(x=>x.n===n&&x.vid):[];return l.find(x=>x.snap)||l[0]};
let picFor=null,picBusy=false; // picFor: 영상을 보며 캡처할 운동. 이때 붙여 넣은 그림은 그 운동의 사진이 된다
const picsOf=n=>S.pics[n]?.l||[];
// 사진 위 화살표(a)와 아래 설명(c)은 그림에 새기지 않고 자료로 둔다. 화살표는 점이 있는 곳에서 화살촉 쪽으로 움직인다는 뜻이다. 칸은 1000×880
const arrow=a=>{const n=a.length,[x,y]=a,X=a[n-2],Y=a[n-1],t=Math.atan2(Y-a[n-3],X-a[n-4]),h=o=>`${Math.round(X+56*Math.cos(t+o))} ${Math.round(Y+56*Math.sin(t+o))}`,d=`M${x} ${y}${n>4?`Q${a[2]} ${a[3]} `:'L'}${X} ${Y}M${h(2.55)}L${X} ${Y}L${h(-2.55)}`;
 return `<svg viewBox="0 0 1000 880" aria-hidden="true"><path class="b" d="${d}"/><circle class="b" cx="${x}" cy="${y}" r="20"/><path d="${d}"/><circle cx="${x}" cy="${y}" r="20"/></svg>`};
const shotOf=(p,n,i)=>`<span class="shot"><img src="${esc(p.u)}" alt="${esc(p.c||`${n} ${i+1}번째 사진`)}" loading="lazy" decoding="async">${p.a?arrow(p.a.map(Number)):''}</span>${p.c?`<span class="cap">${esc(p.c)}</span>`:''}`;
const picBox=n=>{const l=picsOf(n);return l.length?`<div class="pics" data-n="${esc(n)}">${l.map((p,i)=>`<button data-a="pics" data-v="${esc(n)}">${shotOf(p,n,i)}</button>`).join('')}</div>`:`<button class="lk" data-a="pics" data-v="${esc(n)}">사진 넣기</button>`};
async function addPics(n,files){
 const room=picMax(n)-picsOf(n).length;if(picBusy)return toast('사진을 올리는 중이에요');if(room<1)return toast(`사진은 ${picMax(n)}장까지예요. 한 장을 빼고 넣어 주세요`);
 picBusy=true;toast('사진을 올리는 중이에요');
 try{const l=await store.putPages('mv'+Date.now().toString(36),files.slice(0,room).map(f=>()=>Intake.shrink(f,1000)));if(!S)return;
  S.pics[n]={at:Date.now(),l:[...picsOf(n),...l].slice(0,picMax(n))};save();render();if(sheet.open&&$('[data-pics]')?.dataset.pics===n)ACT.pics(n);const i=picsOf(n).length,more=picFor===n&&snapOf(n)?.snap?.[i]!=null;toast(`${n} 사진 ${i}장${more?'. 다음 장면으로 넘어가요':'을 넣었어요'}`);if(more)ACT.shot(n+','+i)}
 catch{toast('사진을 올리지 못했어요. 다시 넣어 주세요')}finally{picBusy=false}}
// 사진 주소는 30일짜리라, 20일이 지나면 운동 화면을 열 때 새로 받는다
let signing=false;
async function freshPics(){
 const old=Object.keys(S.pics).filter(n=>S.pics[n].l.length&&(Date.now()-S.pics[n].at>20*864e5||S.pics[n].l.some(p=>!p.u)));if(!old.length||signing||!store)return;signing=true;
 try{const l=await store.signPages(old.flatMap(n=>S.pics[n].l.map(p=>p.p))),u=Object.fromEntries(l.map(p=>[p.p,p]));if(!S)return;
  for(const n of old)if(S.pics[n]?.l.every(p=>u[p.p]))S.pics[n]={at:Date.now(),l:S.pics[n].l.map(p=>({...p,...u[p.p]}))};save();render()}catch{}finally{setTimeout(()=>signing=false,60000)}}
const past=()=>allWos(S).filter(w=>w!==W()&&didIt(w)).sort((a,b)=>a.d<b.d?1:-1).slice(0,10);
function drillEnd(z){
 const cd=z.t==='cards',all=cd?z.l.filter(c=>!c.redo).flatMap(c=>c.ks.filter(k=>k in c.a).map(k=>({m:c.m,k,t:c.t?.[k],ok:c.a[k]===0||!!z.l.find(x=>x.redo&&x.m===c.m&&x.c===c.c&&x.a[k]===0),c:c.c}))):z.l.map((c,i)=>({...c,ok:z.log[i]===0})),bad=all.filter(c=>!c.ok),w=wrong().length,row=c=>{const q=askOf(c);return q?.task?`<li style="padding-block:14px"><small>${esc(cardOf(c)?.t)}</small><p style="white-space:pre-line">${q.full}</p></li>`:q?`<li style="padding-block:14px"><small>${q.h||esc(S.mats.find(m=>m.id===c.m)?.t)}</small><p>${q.full}</p>${q.say?`<p><span class="k">${q.say}</span></p>`:''}</li>`:''},
  // 카드를 다 본 노트는 다루지 않은 내용을 목록으로 잇고, 아직 남은 노트는 몇 장이 남았는지 알려 준다
  notes=cd?[...new Set(z.l.map(c=>c.m))].map(id=>S.mats.find(m=>m.id===id)).filter(m=>m&&S.notes[m.id]&&Note.rest(S.notes[m.id]).length):[],
  more=notes.map(m=>{const n=deck(m).filter(x=>!x.seen&&!x.extra).length;return n?`<p class="s" style="margin-top:20px">${esc(m.t)}: 카드 ${n}장이 남았어요. 다 보면 카드에 없는 내용의 목록이 여기에 나와요.</p>`:restBox(m)}).join('');
 return `<div class="w nt"><div class="top"><h1>${cd?`카드 ${z.l.filter(c=>!c.redo).length}장을 마쳤어요`:`${all.length}개 중 ${all.length-bad.length}개를 맞혔어요`}</h1><button class="ic" data-a="finish" aria-label="닫기">${ic('x')}</button></div>${cd&&all.length?`<p>${bad.length?`문제 ${all.length}개 중 ${all.length-bad.length}개를 맞혔어요.`:'문제를 모두 맞혔어요.'}</p>`:''}${bad.length?`<section class="sec"><h2>내일 한 번 더 나올 것</h2><ul>${bad.map(row).join('')}</ul></section>`:''}${more}</div><div class="foot"><div class="w">${cd&&w?`<button class="btn q" data-a="drill" style="margin-bottom:8px">오답 ${w}개도 풀기</button>`:''}${cd&&!left().length&&due().length?`<button class="btn q" data-a="plus" style="margin-bottom:8px">복습 ${DAILY}장 더 하기</button>`:''}<button class="btn" data-a="finish">오늘 화면으로</button></div></div>`}
const shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
function matList(){
 const f=(S.draft.find||'').trim(),l=S.mats.filter(m=>m.t.includes(f));
 return l.map(m=>{const s=stat(m),g=stage(m),nx=s==='ready'&&dueSay(m);
 return `<li><button class="row" data-a="mat" data-v="${m.id}"><span class="ic" style="background:var(--soft)">${ic(m.k==='book'?'book':m.k)}</span><span class="g"><h3>${esc(m.t)}</h3>${Note.source(m.w)?`<small>${esc(m.w)}</small>`:''}</span><span class="tag ${g==='check'||g==='cut'||s==='new'?'y':g==='fail'?'r':s==='ready'?'b':''}">${m.k==='book'&&!m.ask?`<span data-up="${esc(m.id)}">${Book.upSay(m)}</span>`:g?stageSay(m):s==='wait'?m.book?'보관 중':'노트 없음':s==='off'?'복습 안 함':s==='new'?'새 노트':nx==='오늘'||/지남/.test(nx)?'오늘 복습':nx}</span></button></li>`}).join('')||`<li class="empty">${f?'찾는 자료가 없어요.':'아직 담은 자료가 없어요.'}</li>`}
const NAV=[['learn','자료','book'],['today','오늘','home'],['add','','plus'],['workout','운동','gym'],['memo','메모','memo']];
let cur='';
const player=makePlayer({box:$('#player'),esc,mmss});
const view=()=>{const h=location.hash.slice(1);return !V[h]||(h==='note'&&S&&!S.notes[S.rev?.m])||(h==='drill'&&S&&!S.qz)?'today':h};
const wall=()=>`<div class="w"><div class="top"><h1>오늘치</h1></div>${link.s==='login'?'<p>로그인하면 기록이 저장되고, 휴대폰과 PC에서 이어서 볼 수 있어요.</p><div class="acts"><button class="btn y" data-a="login">GitHub로 로그인</button></div>':link.s==='off'?'<p>기록을 저장할 수 없는 화면이에요. 앱 설정이 아직 끝나지 않았습니다.</p>':link.s==='slow'?'<p>저장소에 아직 닿지 않아요. 인터넷 연결을 확인해 주세요. 연결되면 바로 이어집니다.</p>':'<p class="s">기록을 불러오는 중이에요.</p>'}</div>`;
function render(){
 if(!S){main.innerHTML=wall();nav.hidden=true;player.close();return}
 const f=document.activeElement,fid=main.contains(f)&&f.id,sel=fid&&f.type!=='date'?f.selectionStart:null;
 roll();const v=view();if(v==='today')pickMemo();const y=main.scrollTop,same=cur===v,fold=same?[...main.querySelectorAll('details')].map(d=>d.open):[];const slid=same?[...main.querySelectorAll('.pics')].filter(d=>d.scrollLeft).map(d=>[d.dataset.n,d.scrollLeft]):[];main.innerHTML=V[v]();for(const[n,x]of slid){const d=[...main.querySelectorAll('.pics')].find(d=>d.dataset.n===n);if(d)d.scrollLeft=x}if(fold.includes(true))main.querySelectorAll('details').forEach((d,i)=>{if(fold[i])d.open=true});main.scrollTop=same?y:0;cur=v;
 nav.hidden=['note','drill'].includes(v);player.show(v==='workout');if(v==='workout')freshPics();
 nav.innerHTML=`<div>${NAV.map(n=>n[0]==='add'?`<button class="add" data-a="add" data-v="yt" aria-label="담기">${ic('plus')}</button>`:`<button data-a="go" data-v="${n[0]}" ${v===n[0]?'aria-current="page"':''}>${ic(n[2])}${n[1]}</button>`).join('')}</div>`;showLink();
 if(fid&&document.activeElement?.id!==fid){const n=document.getElementById(fid);if(n){n.focus({preventScroll:true});if(sel!=null)try{n.setSelectionRange(sel,sel)}catch{}}}
 save()}
// 주소 변경 알림(hashchange)을 기다리지 않고 바로 그린다. 알림은 뒤로 가기에만 쓴다
const go=v=>{if(location.hash!=='#'+v)try{history.pushState(null,'','#'+v)}catch{location.hash=v}sheet.open&&sheet.close();cur='';render()};
const open=h=>{sheet.innerHTML=h;if(!sheet.open)sheet.showModal();sheet.scrollTop=0;showLink()};
const head=t=>`<div class="row sp"><h2>${t}</h2><button class="ic" data-a="close" aria-label="닫기">${ic('x')}</button></div>`;

const KIND=[['yt','유튜브'],['pic','책·글'],['txt','메모']];
const {picks,camera,sendScan,shootScan,pickScan,dropScan,showScans,scanBox,scanCard,free,fill,drop,binPics,sweep,sent,unsend,rescan,memoSay,memoPics,memoBox,thumbs}=makeScan({S:()=>S,store:()=>store,$,sheet,esc,toast,save,addSheet});
const Book=makeBook({S:()=>S,store:()=>store,$,sheet,esc,toast,save,render,open,head,withUndo,binPics});
let photos=[],sending=false;
const addPhotos=l=>{for(const b of l)photos.push({b,u:URL.createObjectURL(b)});addSheet('pic')};
function waitBox(m){if(m.k==='book'&&!m.ask)return Book.upBox(m);const s=stage(m),p=t=>`${m.pages?.some(p=>p.u)&&['wait','read'].includes(s)?thumbs(m.pages.slice(0,5)):''}<p style="margin-top:14px">${t}</p>`,b=(a,t)=>`<div class="acts"><button class="btn y" data-a="${a}" data-v="${esc(m.id)}">${t}</button></div>`;
 return s==='cut'?p('책을 어디서 나눌지 정했어요. 제목과 쪽만 훑어보면 됩니다.')+b('cut','나눌 곳 확인')
 :!s?p(m.book?'보관해 둔 묶음이에요. 원할 때 노트로 만드세요.':'요약노트는 아직 없어요.')+(m.k==='yt'&&!m.vid||m.k==='pic'&&!m.pages||m.k==='txt'&&!m.text?'':b('ask','노트 만들기'))
 :s==='check'?S.jobs[m.id].ask?p(`Claude가 확실하지 않은 ${S.jobs[m.id].ask.length}곳을 표시했어요. 그곳만 봐 주세요.`)+b('check','글자 확인'):p('사진에서 글을 읽었어요. 틀린 글자가 없는지 한 번 봐 주세요.')+b('check','읽은 글 확인')
 :s==='fail'?p(esc(S.jobs[m.id].why||'노트를 만들지 못했어요.'))+b('ask','다시 시도')
 :s==='wait'&&S.jobs[m.id]?.why?p(esc(S.jobs[m.id].why))
 :p({wait:stageSay(m)+'이에요. 집 PC가 켜지면 이어서 만들어요. 앱은 닫아도 됩니다.',read:(m.k==='yt'?'자막을':'글자를')+' 읽는 중이에요.',tidy:'글자를 읽고 사진과 대조하는 중이에요. 장수가 많으면 몇 분 걸려요.',write:m.k==='book'?'나눌 곳을 찾는 중이에요.':'요약노트를 쓰는 중이에요. 몇 분 걸려요.'}[s])}
function addSheet(k){const d=S.draft;
 open(`${head('담기')}<div class="chips">${KIND.map(x=>`<button data-a="add" data-v="${x[0]}" aria-pressed="${k===x[0]}">${x[1]}</button>`).join('')}</div><form data-f="add" data-k="${k}">
 ${k==='yt'?`<label class="f" for="url">영상 링크<input id="url" inputmode="url" placeholder="https://youtu.be/..." value="${esc(d.url)}"></label><p class="s" style="margin-top:6px">집 PC가 자막을 뽑아 요약노트를 만듭니다. 유튜브의 공유 버튼에서 오늘치를 골라도 담겨요.</p>`
 :k==='pic'?`${photos.length?`<div class="shots">${photos.slice(0,30).map((p,i)=>`<div><img src="${p.u}" alt="${i+1}번째 사진" loading="lazy" decoding="async"><button type="button" class="ic" data-a="unphoto" data-v="${i}" aria-label="${i+1}번째 사진 빼기">${ic('x')}</button></div>`).join('')}</div><p class="s" style="margin-top:8px">사진 ${photos.length}장${photos.length>30?', 앞의 30장만 보여요':''}</p>`:''}${picks('photo',photos.length?'이어서 찍기':'바로 찍기')}<p class="s" style="margin-top:10px">읽는 순서대로 담아 주세요. ${Book.WHOLE}장이 넘으면 내용에 따라 나눌 곳을 먼저 제안해요. 책 한 권을 한꺼번에 담아도 됩니다.</p>${photos.length&&!d.src?'':`<label class="f" for="src">글 붙여넣기<textarea id="src" rows="5" placeholder="웹 글이나 전자책 본문을 복사해 붙여 넣으세요">${esc(d.src)}</textarea></label><p class="s" style="margin-top:6px">전체 선택으로 복사해 메뉴나 광고가 섞여도 노트에는 본문만 들어가요.</p>`}`
 :k==='txt'?`<label class="f" for="body">글<textarea id="body" data-scan maxlength="50000" placeholder="붙여 넣거나 직접 적으세요">${esc(d.body)}</textarea></label>${scanBox()}<label class="f" for="cm">내 생각<textarea id="cm" maxlength="5000" placeholder="이런 거 해 보고 싶다">${esc(d.cm)}</textarea></label>`:''}
 ${k==='txt'?'':`<label class="f" for="title">제목<input id="title" maxlength="200" placeholder="${k==='yt'?'비워 두면 영상 제목으로 담겨요':'비워 두면 내용에 맞게 붙여요'}" value="${esc(d.title)}"></label>`}${k==='yt'||k==='pic'?`<label class="f" for="req">클로드에게 할 요청 <span class="s">선택</span><textarea id="req" rows="3" maxlength="2000" placeholder="예: 이 내용으로 외울 답변 틀을 만들어 줘. 문제는 빈칸 채우기로 내 줘">${esc(d.req)}</textarea></label>`:''}
 <div class="acts"><button class="btn" ${sending?'disabled':''}>${sending?'사진 올리는 중':'담기'}</button></div></form>`)}

const ACT={
 go:v=>go(v),close:()=>sheet.close(),undo:()=>{const u=undo;toastEl.className='';u&&u()},
 busy(){S.busyOn=isBusy()?null:day();render()},
 note(v){sheet.open&&sheet.close();S.rev={m:v,p:S.rev?.m===v&&+S.rev.p||0};ex=null;go('note')},
 // 자료 하나의 처음 보는 카드를 끝까지 차례로 본다
 learn(v){if(fromNew()===v)return go('drill');begin(v);quizOn('cards',fresh(S.mats.find(m=>m.id===v)).map(deal),v)},
 // 낱말을 눌러 형광 표시를 하거나 지운다
 ink(v,el){const[,id,a,b]=/^(.*),(\d+),(\d+)$/.exec(v);inked(inkOn(el),id,+a,+b)},
 hide(){const v=S.rev;v.hide=v.hide?null:{open:[],miss:{}};render()},
 // 가린 말은 누르면 열리고, 한 번 더 누르면 모르는 말로 표시되어 내일 오답 복습에 들어간다. 또 누르면 되돌린다
 word(k){const v=S.rev,h=v.hide;if(S.notes[v.m].task){h.open=h.open.includes(k)?h.open.filter(x=>x!==k):[...h.open,k];return render()}const no=rvOf(v.m).no||={};if(!h.open.includes(k))h.open.push(k);else if(k in h.miss){if(h.miss[k])no[k]=h.miss[k];else delete no[k];delete h.miss[k]}else{h.miss[k]=no[k]||null;no[k]={s:0,due:day(1)}}render()},
 // 카드를 앞뒤로 넘긴다
 more(){const v=S.rev;v.end=true;v.hide=null;v.p=1e3;cur='';render()},
 page(d){const v=S.rev,n=S.notes[v.m],max=Note.cards(n,rvOf(v.m)).length-1,p=v.p+ +d;if(max<0)return;
  if(v.end){if(d>0)return;v.end=false;v.p=max}else if(p>max){if(!Note.rest(n).length)return;v.end=true;v.hide=null;v.p=max}else if(p<0)return;else v.p=p;cur='';render()},
 // 오늘 카드를 차례로 본다
 study(){if(!qlive('cards')||fromNew())quizOn('cards',left().map(deal));else go('drill')},
 // 넘겨 보던 카드의 문제를 오래 안 나온 것부터 새로 낸다
 again(){S.rev.q=null;render();ACT.down(0)},
 plus(){const n=S.plus?.d===day()?S.plus.n:0;S.plus={d:day(),n:n+DAILY};ACT.study()},
 drill(){if(!qlive('no'))quizOn('no',shuffle(wrong()));else go('drill')},
 // 오답 복습에 든 말은 맞히면 3일 뒤에 한 번 더, 두 번 이어서 맞히면 뺀다. 틀린 말은 내일 오답 복습에 넣는다
 pick(v){const free=cur==='note',z=S.qz,cd=free||z.t==='cards',c=free?S.rev.q:z.l[z.i],[,n,k]=cd?/^(-?\d)\|(.*)$/.exec(v):[0,v,c.k];if(cd?k in c.a:z.pick!=null)return;const no=free?{}:rvOf(c.m).no||={},had=no[k],s=+n===0?(had?.s||0)+1:0;
  if(k[0]==='!'){c.a[k]=+n;render();$('.res')?.focus({preventScroll:true});return $('.res')?.scrollIntoView({block:'nearest'})}
  if(cd)c.a[k]=+n;else z.pick=z.log[z.i]=+n;
  Note.asked(rvOf(c.m),k,cd?c.t?.[k]:c.t);
  if(s>1)delete no[k];else if(!s||had)no[k]={s,due:day(s?3:1)};
  if(!cd)addLog({k:'z'+Date.now(),id:c.m,r:'quiz',w:k,ok:+n===0});render();$(cd?`#q${asks(c).indexOf(k)} .res`:'.res')?.focus({preventScroll:true})},
 // 응용문제의 답을 연다
 peek(){(cur==='note'?S.rev.q:S.qz.l[S.qz.i]).open=true;render();$('.quiz .ans')?.focus({preventScroll:true});$('.quiz')?.lastElementChild.scrollIntoView({block:'nearest'})},
 // 카드를 꾹 누르거나 적어 둔 메모를 누르면 고친다
 cmemo(v){const[m,c]=v.split(','),x=S.cm[m]?.[c],t=Note.cards(S.notes[m],rvOf(m)).find(p=>p.id===c)?.t||x?.h;
  open(`${head('카드 메모')}<p class="s">${esc(t)}</p><form data-f="cmemo" data-k="${esc(v)}"><label class="f" for="cmt">내 메모<textarea id="cmt" rows="5" maxlength="5000">${esc(x?.t)}</textarea></label><div class="acts"><button class="btn y">저장</button>${x?.t?`<button type="button" class="btn q" data-a="cmdel" data-v="${esc(v)}" style="color:var(--red)">메모 삭제</button>`:''}</div></form>`);$('#cmt').focus()},
 cmdel(v){const[m,c]=v.split(',');sheet.close();withUndo('카드 메모를 삭제했어요',()=>{S.cm[m]={...S.cm[m],[c]:{...S.cm[m]?.[c],t:'',at:Date.now()}}})},
 // '문제' 글자를 누르면 그 문제만 새로 만들거나 지운다
 tfix(v){const[m,c]=v.split(','),t=S.notes[m]?.task?.[c],w=tfixOf(m,c);if(!t)return;
  open(`${head('이 문제 고치기')}<p class="ctx pre">${esc(t.q)}</p>${t.re&&w!=='wait'?`<p class="s" style="margin-top:10px">지난번에 바꾼 까닭: ${esc(t.re)}</p>`:''}
  ${w==='wait'?'<p style="margin-top:14px">새 문제를 기다리는 중이에요. 집 PC가 켜져 있으면 곧 바뀌어요.</p>':`<form data-f="tfix" data-k="${esc(v)}"><label class="f" for="twhy">어떤 점이 아쉬웠나요? (선택)<textarea id="twhy" maxlength="1000" placeholder="예: 상황이 복잡해서 뭘 묻는지 모르겠어"></textarea></label><p class="s" style="margin-top:6px">비워 두면 클로드가 아쉬운 점을 스스로 찾아서 고쳐요.</p><div class="acts"><button class="btn y">새 문제 만들기</button></div></form>`}
  <div class="acts"><button class="btn q" data-a="tdel" data-v="${esc(v)}" style="color:var(--red)">문제 삭제</button></div><p class="s" style="margin-top:6px">문제를 지우면 이 카드는 복습에 나오지 않아요. 카드는 노트에 남아요.</p>`)},
 tdel(v){const[m,c]=v.split(',');sheet.close();withUndo('문제를 삭제했어요',()=>{const x=S.mats.find(x=>x.id===m);if(!x)return;x.tfix={...x.tfix,[c]:{...x.tfix?.[c],del:true}};retrim(m)})},
 tback(v){const[m,c]=v.split(','),x=S.mats.find(x=>x.id===m),r=S.rv[m]?.card?.[c];if(!x?.tfix?.[c])return;delete x.tfix[c].del;if(!x.tfix[c].n)delete x.tfix[c];if(!Object.keys(x.tfix).length)delete x.tfix;retrim(m);if(r)r.due||=day(1);S.rev.q=null;render();toast('문제를 되돌렸어요')},
 // 같은 화면의 다음 문제로 내려간다
 down(i){$('#q'+i)?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth',block:'start'})},
 next(){const z=S.qz;if(z.t==='cards')(S.notes[z.l[z.i].m].task?taskDone:cardDone)(z.l[z.i]);z.i++;z.pick=null;z.o=shuffle([0,1,2,3]);cur='';render()},
 finish(){S.qz=null;go('today')},
 fix(i,el){const rv=rvOf(inkOn(el));i=+i;rv.fix=rv.fix.includes(i)?rv.fix.filter(x=>x!==i):[...rv.fix,i];render()},
 ans(v){ex.ans=+v;render();$('#res')?.focus({preventScroll:true})},
 redraw(){ex=Note.make();render()},
 mat(v){const m=S.mats.find(x=>x.id===v),s=stat(m),url=/^https:\/\/\S+$/.test(m.url||'')?m.url:m.vid?'https://youtu.be/'+encodeURIComponent(m.vid):'';
  open(`${head(esc(m.t))}${Note.source(m.w)?`<p class="s">${esc(m.w)}</p>`:''}${m.note?`<p class="ctx">${esc(m.note)}</p>`:''}${m.req?`<p class="ctx"><span class="s">요청</span><br><span class="pre">${esc(m.req)}</span></p>`:''}${S.notes[v]?.re?`<p class="s" style="margin-top:10px">클로드: ${esc(S.notes[v].re)}</p>`:''}${url?`<a class="lk" href="${esc(url)}" target="_blank" rel="noopener">영상 열기</a>`:''}
  ${s==='wait'||stage(m)?waitBox(m):s==='off'?'<p style="margin-top:14px">복습에 나오지 않는 자료예요.</p>':s==='ready'?`<p style="margin-top:14px">${nextDue(m)?`다음 복습 ${when(nextDue(m))}`:''}${nextDue(m)&&fresh(m).length?' · ':''}${fresh(m).length?`새 카드 ${fresh(m).length}장`:''}</p>`:''}
  <div class="acts">${s==='new'||s==='ready'?`<button class="btn" data-a="note" data-v="${v}">노트 보기</button>`:''}${s==='new'&&m.ask&&!stage(m)?`<button class="btn q" data-a="redo" data-v="${esc(v)}">고쳐서 다시 만들기</button>`:''}<button class="btn q" data-a="rename" data-v="${esc(v)}">제목 고치기</button><button class="btn q" data-a="delmat" data-v="${v}" style="color:var(--red)">자료 삭제</button>${(s==='new'||s==='ready')&&m.k==='pic'&&m.pages&&!stage(m)?`<button class="btn q" data-a="nopages" data-v="${esc(v)}">책 사진만 지우기</button>`:''}</div>`)},
 rename(v){const m=S.mats.find(x=>x.id===v);open(`${head('제목 고치기')}<form data-f="rename" data-k="${esc(v)}"><label class="f" for="nt">제목<input id="nt" maxlength="200" value="${esc(m.t)}"></label><div class="acts"><button class="btn">저장</button></div></form>`);$('#nt').focus()},
 nopages(v){sheet.close();withUndo('책 사진을 지웠어요. 노트는 그대로예요',()=>{const m=S.mats.find(m=>m.id===v);binPics(m.pages);delete m.pages})},
 cut(v){Book.cutSheet(v)},cutm(v){const[i,o]=v.split(',');Book.cutEdit.mode(+i,o);save();Book.cutSheet(S.draft.cut.id,1)},cuta(v){const[i,d]=v.split(',');Book.cutEdit.move(+i,+d);save();Book.cutSheet(S.draft.cut.id,1)},cutj(i){Book.cutEdit.join(+i);save();Book.cutSheet(S.draft.cut.id,1)},cuts(i){Book.cutEdit.split(+i);save();Book.cutSheet(S.draft.cut.id,1)},
 uprest(v){sheet.close();Book.rest(v);render()},upend(v){sheet.close();Book.enough(v);render()},
 delmat(v){sheet.close();withUndo('자료를 삭제했어요',()=>{const m=S.mats.find(m=>m.id===v);if(m?.pages)binPics(m.pages);if(m?.k==='book'){binPics(Book.partsOf(v).flatMap(x=>x.pages));S.parts=S.parts.filter(x=>x.part!==v)}S.mats=S.mats.filter(m=>m.id!==v);if(seed(v))S.gone=[...S.gone,v];if(S.rev?.m===v)S.rev=null;if(S.qz?.l.some(c=>c.m===v))S.qz=null})},
 add(k){addSheet(k);if(k==='txt')showScans()},
 unscan(v){if(!v){unsend();return showScans()}const x=S.scans.find(y=>y.id===v);if(x)dropScan(x);render();showScans()},
 scanup(){sendScan()},
 async ask(v){let m=S.mats.find(x=>x.id===v);
  // 책 사진의 주소는 30일짜리라 다시 맡길 때 새로 받는다
  if(m.k==='book'){try{for(const x of Book.partsOf(v)){const l=await store.signPages(x.pages.map(p=>p.p)),y=S.parts.find(y=>y.id===x.id);if(y){y.pages=l;y.ask++}}}catch{return toast('연결을 확인하고 다시 눌러 주세요')}m=S.mats.find(x=>x.id===v);if(!m)return}
  if(m.pages&&!m.read){try{const l=await store.signPages(m.pages.map(p=>p.p));m=S.mats.find(x=>x.id===v);if(!m)return;m.pages=l}catch{return toast('연결을 확인하고 다시 눌러 주세요')}}
  m.ask=(m.ask||0)+1;sheet.close();render();toast('집 PC에 맡겼어요')},
 check(v){const m=S.mats.find(x=>x.id===v),j=S.jobs[v];if(!m)return;if(j?.ask)return open(`${head('글자 확인')}${Book.doubts(m,j.ask)}`);if(!j?.pages)return;
  open(`${head('읽은 글 확인')}<p class="s">사진과 비교해서 틀린 글자만 고쳐 주세요. 이 글이 노트의 근거가 됩니다.</p><form data-f="check" data-k="${esc(v)}">${j.pages.map((t,i)=>`<section class="sec"><a href="${esc(m.pages[i]?.u)}" target="_blank" rel="noopener"><img class="page" src="${esc(m.pages[i]?.u)}" alt="${i+1}번째 사진"></a><label class="f" for="pg${i}">${i+1}번째 사진의 글<textarea id="pg${i}" rows="12" maxlength="20000">${esc(t)}</textarea></label></section>`).join('')}<div class="acts"><button class="btn y">이 글로 노트 만들기</button></div></form>`)},
 shoot(to){
  if(to==='scan')return shootScan();
  if(sending)return;
  camera(Infinity,b=>{const u=URL.createObjectURL(b);photos.push({b,u,small:true});return u},()=>{URL.revokeObjectURL(photos.pop().u);return photos.at(-1)?.u},()=>addSheet('pic'))},
 unphoto(i){photos.splice(+i,1).forEach(p=>URL.revokeObjectURL(p.u));addSheet('pic')},
 redo(v){open(`${head('노트 다시 만들기')}<form data-f="redo" data-k="${esc(v)}"><label class="f" for="more">어떻게 고칠까요?<textarea id="more" maxlength="2000" placeholder="예: 표로 정리하고 문제를 더 쉽게 내 줘"></textarea></label><p class="s" style="margin-top:6px">새 노트가 지금 노트를 대신합니다.</p><div class="acts"><button class="btn y">집 PC에 맡기기</button></div></form>`)},
 set(v){const[i,j]=v.split(',');const s=W().items[i].sets[j];s.ok=!s.ok;render()},
 kg(v){const[i,d]=v.split(',');const x=W().items[i];x.w=Math.max(1,x.w+ +d);render()},
 rep(v){const[i,d]=v.split(',');const x=W().items[i],st=x.u==='초'?5:1;x.sets.filter(s=>!s.ok).forEach(s=>s.r=Math.max(st,s.r+d*st));render()},
 pain(i){const x=W().items[i];open(`${head(esc(x.n)+', 아픈가요?')}<p style="margin-top:8px">이 동작은 멈추고 오늘은 <b>${esc(x.alt)}</b>${ro(x.alt).slice(String(x.alt).length)} 바꿀 수 있어요. 그래도 아프면 운동을 멈추고, 통증이 이어지면 진료를 받으세요.</p><div class="acts"><button class="btn" data-a="swap" data-v="${i}">${esc(ro(x.alt))} 바꾸기</button><button class="btn q" data-a="skip" data-v="${i}">오늘은 빼기</button></div>`)},
 swap(i){sheet.close();const o=W().items[i].n;withUndo(o+' 대신 다른 동작으로 바꿨어요',()=>{const x=W().items[i];[x.n,x.alt]=[x.alt,x.n];x.sw=!x.sw;x.w=0;x.sets.forEach(s=>s.ok=false)})},
 skip(i){sheet.close();withUndo('오늘 운동에서 뺐어요',()=>W().items.splice(i,1))},
 feel(v){W().feel=v;cur='';render()},refeel(){W().feel=null;render()},
 day(k){const w=W();if(w.k===k)return;const kept={...w.kept},had=didIt(w)||w.items.some(x=>x.note);if(had)kept[w.k]={items:w.items,feel:w.feel};
  const b=kept[k];delete kept[k];S.wos[day()]={...(b?{d:w.d,k,...b}:newWo(day(),S,k)),...(Object.keys(kept).length?{kept}:{})};padSets(W());render();if(had)toast('하던 기록은 그대로 두었어요')},
 play(v){picFor=null;const[id,a,b,...n]=v.split(',');sheet.open&&sheet.close();player.play(id,a,b,n.join(','));if(view()!=='workout')go('workout')},
 vclose(){picFor=null;player.close()},
 pics(n){const x=snapOf(n),l=picsOf(n),max=picMax(n);
  open(`${head(esc(n)+' 사진')}<div data-pics="${esc(n)}">${l.length?`<div class="big2">${l.map((p,i)=>`<div>${shotOf(p,n,i)}<button class="lk" data-a="unpic" data-v="${i}">이 사진 빼기</button></div>`).join('')}</div>`:''}
  ${l.length<max?`${x?.snap?`<p style="margin-top:8px">캡처할 장면이에요. 누르면 영상이 그 장면을 느리게 보여 줍니다. 그때 캡처하고 Ctrl+V를 누르세요.</p><div class="chips">${x.snap.map((t,i)=>`<button data-a="shot" data-v="${esc(n)},${i}">${mmss(t)}</button>`).join('')}</div>`:'<p style="margin-top:8px">PC에서는 화면을 캡처하고 Ctrl+V를 누르면 바로 들어갑니다.</p>'}<div class="acts"><label class="btn filebtn">사진 고르기<input type="file" data-to="move" accept="image/*" multiple></label></div>`:''}</div>`)},
 shot(v){const c=v.lastIndexOf(','),n=v.slice(0,c),x=snapOf(n);sheet.open&&sheet.close();player.play(x.vid,x.snap[+v.slice(c+1)],0,n,true);picFor=n},
 async unpic(i){const n=$('[data-pics]').dataset.pics,p=picsOf(n)[+i];if(!p||picBusy)return;const l=picsOf(n).filter(x=>x!==p);if(l.length)S.pics[n]={...S.pics[n],l};else delete S.pics[n];save();render();ACT.pics(n);try{await store.dropPages([p.p])}catch{}},
 plan(){if(S.plan)return planSheet();const c=(k,l,m)=>`<div class="chips">${l.map(x=>`<button data-a="opt" data-v="${k},${x}" aria-pressed="${m?S.set[k].includes(x):S.set[k]===x}">${x}${k==='week'?'회':''}</button>`).join('')}</div>`;
  open(`${head('운동 계획 설정')}<h3 style="margin-top:16px">일주일에 몇 번</h3>${c('week',['2','3','4','5'])}<h3 style="margin-top:18px">쓸 수 있는 장비</h3>${c('eq',['맨몸만','덤벨','밴드','헬스장'],1)}<h3 style="margin-top:18px">조심할 부위</h3>${c('care',['무릎','허리','어깨','손목'],1)}<p class="s" style="margin-top:18px">고른 값은 저장되지만 운동 목록은 아직 바뀌지 않습니다.</p><div class="acts"><button class="btn" data-a="close">저장</button></div>`)},
 opt(v){const[k,x]=v.split(',');if(k==='week')S.set.week=x;else{const a=S.set[k];S.set[k]=a.includes(x)?a.filter(y=>y!==x):[...a,x]}render();ACT.plan()},
 done(v){const m=S.memos.find(x=>x.id===v);sheet.open&&sheet.close();if(m.done){delete m.done;render()}else withUndo('완료로 옮겼어요',()=>{m.done=Date.now()})},
 memo(v){const m=S.memos.find(x=>x.id===v),mat=m.mat&&S.mats.find(x=>x.id===m.mat),n=memoDue(m);
  open(`${head('메모')}<p class="s" data-memo="${v}">${ago(m)}${m.done||!m.at?'':` · ${n<=day()?'곧':when(n)} 오늘 화면에 다시 나와요`}</p>${m.x?`<div class="ctx pre">${Mark.html(m.x,m.h)}</div><button class="lk" data-a="hl" data-v="${v}">${Mark.ok(m.x,m.h).length?'하이라이트 고치기':'하이라이트하기'}</button>`:''}${memoBox(m)}${m.t?`<p class="pre" style="margin-top:14px">${esc(m.t)}</p>`:''}${(m.add||[]).map(addLi).join('')}
  <form data-f="say" data-k="${v}"><label class="f" for="say">한마디 더<textarea id="say" maxlength="2000"></textarea></label><div class="acts"><button class="btn">덧붙이기</button></div></form>
  <div class="two" style="margin-top:8px"><button class="btn q" data-a="done" data-v="${v}">${m.done?'완료 취소':'완료'}</button><button class="btn q" data-a="editmemo" data-v="${v}">고치기</button>${mat?`<button class="btn q" data-a="mat" data-v="${esc(mat.id)}">자료 보기</button>`:m.x&&!m.sc?`<button class="btn q" data-a="tomat" data-v="${v}">노트로 만들기</button>`:''}<button class="btn q" data-a="delmemo" data-v="${v}" style="color:var(--red)">삭제</button></div>`)},
 say(v){ACT.memo(v);$('#say').focus()},
 editmemo(v){const m=S.memos.find(x=>x.id===v);
  open(`${head('메모 고치기')}<form data-f="edit" data-k="${v}"><label class="f" for="ex">글<textarea id="ex" rows="6" maxlength="50000">${esc(m.x)}</textarea></label><label class="f" for="et">내 생각<textarea id="et" maxlength="5000">${esc(m.t)}</textarea></label>${(m.add||[]).map((a,i)=>`<label class="f" for="ea${i}">덧붙인 말 <span class="s">${+a.d.slice(5,7)}월 ${+a.d.slice(8)}일, 비우면 지워져요</span><textarea id="ea${i}" maxlength="2000">${esc(a.t)}</textarea></label>`).join('')}<div class="acts"><button class="btn">저장</button></div></form>`)},
 // 손가락으로 끌면 화면이 움직이거나 휴대폰의 복사 메뉴가 떠서, 첫 말과 끝 말을 한 번씩 누르게 한다. 칠한 곳을 누르면 지운다
 hl(v){const m=S.memos.find(x=>x.id===v);hi={id:v,from:null};
  open(`${head('하이라이트')}<p class="s" id="hsay" role="status"></p><div class="ctx pre hpick" id="hbox"></div><div class="foot"><button class="btn" data-a="memo" data-v="${v}">다 골랐어요</button></div>`);drawHi(m)},
 hw(v){const m=S.memos.find(x=>x.id===hi?.id),i=+v;if(!m?.x)return sheet.close();const h=Mark.ok(m.x,m.h),len=k=>/^\S*/.exec(m.x.slice(k))[0].length,on=Mark.at(h,i);
  if(hi.from==null&&on>=0)m.h=h.filter((_,n)=>n!==on);
  else if(hi.from==null){hi.from=i;return drawHi(m)}
  else{const[a,b]=[hi.from,i].sort((p,q)=>p-q);m.h=Mark.add(m.x,h,[a,b+len(b)]);hi.from=null}
  drawHi(m);render()},
 // 메모는 그대로 두고 글만 자료로 보낸다. 하이라이트는 노트에 꼭 넣을 것으로 함께 보내고, 내 생각은 외울 근거가 아니라서 넘기지 않는다
 tomat(v){sheet.close();withUndo('자료에 담았어요. 노트는 집 PC가 켜지면 만들어요',()=>{const m=S.memos.find(x=>x.id===v),id='n'+Date.now();newMat({id,k:'txt',body:m.x,note:Mark.texts(m.x,m.h).join('\n').slice(0,20000)||undefined});m.mat=id})},
 delmemo(v){sheet.close();withUndo('메모를 삭제했어요',()=>{const m=S.memos.find(m=>m.id===v);if(m?.sc)drop(m.sc);S.memos=S.memos.filter(m=>m.id!==v)})},
 async rescan(v){try{await rescan(S.memos.find(m=>m.id===v));sheet.close();render();toast('다시 맡겼어요')}catch{toast('연결을 확인하고 다시 눌러 주세요')}},
 nopic(v){const m=S.memos.find(m=>m.id===v);if(!m.x&&!m.t)return ACT.delmemo(v);sheet.close();withUndo('사진을 뺐어요',()=>{drop(m.sc||[]);delete m.sc})},
 settings(){const f=(k,t)=>`<label class="f" for="s-${k}">${t}<input type="time" id="s-${k}" data-set="${k}" value="${esc(S.set[k])}"></label>`;
  open(`${head('설정')}<div class="card row" style="margin-top:14px"><div class="g"><h3>내 기록</h3><p class="s">GitHub 계정 ${esc(store?.account())}로 로그인되어 있고, 본인만 볼 수 있어요.</p><span data-link class="link"></span></div><button class="lk" data-a="resave">다시 저장</button></div><h3 style="margin-top:22px">알림 시간</h3>${f('am','아침, 오늘 할 것')}${f('pm','저녁, 남은 것이 있을 때만')}<p class="s" style="margin-top:14px">시간만 저장되고, 실제 알림은 뒤 단계에서 연결합니다.</p><div class="acts"><button class="btn" data-a="close">저장</button><button class="btn q" data-a="logout">로그아웃</button></div>`)},
 async login(){if(!await store?.login())toast('로그인 화면을 열지 못했어요. 다시 눌러 주세요')},
 logout(){if(store.unsent())return toast('아직 저장 중인 기록이 있어요. 저장된 뒤 로그아웃해 주세요');sheet.close();store.logout()},
 resave(){store?.retry()?0:toast('지금은 저장소에 연결할 수 없어요')}
};
let hi=null; // 하이라이트하는 메모와 먼저 누른 말의 자리
function drawHi(m){const f=document.activeElement?.dataset?.a==='hw'&&document.activeElement.dataset.v;$('#hbox').innerHTML=Mark.pick(m.x,m.h,hi.from);
 $('#hsay').textContent=hi.from!=null?'끝 말을 누르세요. 한 낱말이면 같은 말을 한 번 더 누르세요.':'원하는 문구의 첫 말과 끝 말을 차례로 누르세요. 칠한 곳을 누르면 지워집니다.';
 if(f)$(`#hbox [data-v="${f}"]`)?.focus({preventScroll:true})}
function planSheet(){const p=S.plan,wk=planWeek(S,day());
 open(`${head(esc(p.name))}<ul>${p.order.map(k=>`<li style="padding-block:14px"><h3>${esc(k)} · ${esc(p.when[k])}</h3>${p.video?`<p class="s">${esc(p.vids[p.video[k].vid])}</p>`:''}${p.days[k].map(x=>`<p class="how"><b>${esc(x.n)}</b> ${esc(x.goal)}${x.from?` · ${+x.from}주차부터`:''}</p>`).join('')}</li>`).join('')}</ul>
 <h3 style="margin-top:18px">주차별로</h3><ul>${p.weeks.map((x,i)=>{const from=i?p.weeks[i-1].to+1:1;return `<li style="padding-block:10px"><small>${from}~${+x.to}주${wk>=from&&(wk<=x.to||i===p.weeks.length-1)?' · 지금':''}</small><p>${esc(x.t)}</p></li>`}).join('')}</ul>
 <h3 style="margin-top:18px">단계 올리기</h3><p>${esc(p.rule)}</p><ul>${p.steps.map(x=>`<li style="padding-block:10px"><small>${esc(x.n)}</small><p>${x.l.map(esc).join(' → ')}</p></li>`).join('')}</ul>
 <p class="s" style="margin-top:14px">${esc(p.stop)}</p>${/^https:\/\/\S+$/.test(p.doc||'')?`<a class="lk" href="${esc(p.doc)}" target="_blank" rel="noopener">계획 문서 열기</a>`:''}`)}
// 카드 한 장의 차례. 처음 보는 카드는 읽고 나서 문제를, 본 적이 있는 카드는 문제를 푼 뒤에 카드를 본다. 마지막 것의 end에 그 카드와 문제를 적어 둔다
// 카드 한 장의 문제를 정한다. seen이 아닌 카드는 읽으며 표시할 때마다 아직 풀지 않은 문제를 표시한 말로 바꾼다
const deal=x=>{const c={m:x.m,c:x.c,seen:!!x.seen,ks:Note.quiz(S.notes[x.m],rvOf(x.m),cardOf(x)),a:{},o:{},t:{}};mix(c);return c};
// 새로 고른 문제의 유형과 선지 순서를 정한다
const mix=c=>{for(const k of c.ks)if(!c.o[k]){c.o[k]=shuffle([0,1,2,3]);c.t[k]=kindOf(c.m,k)}};
// 노트의 문제가 바뀌어 남은 문제가 하나도 없으면 새로 정한다
// 보는 사이에 새 문제로 바뀌었으면(v 요청 번호) 열어 둔 답을 닫고 다시 풀게 한다
const revive=c=>{const v=S.notes[c.m]?.task?.[c.c]?.n||0;if(c.v!=null&&c.v!==v){c.open=false;c.a={}}c.v=v;if(!c.ks.some(k=>askOf({m:c.m,k}))&&cardOf(c)){c.ks=Note.quiz(S.notes[c.m],rvOf(c.m),cardOf(c));c.t={};if(S.notes[c.m].task)c.seen=!!rvOf(c.m).card?.[c.c]?.x;mix(c)}};
function redeal(c){const n=S.notes[c.m];if(n.task)return;const rv=rvOf(c.m),pg=cardOf(c),done=c.ks.filter(k=>k in c.a);if(!pg)return;
 c.ks=[...new Set([...done,...[...Note.own(n,rv,pg),...c.ks,...Note.quiz(n,rv,pg)].filter(k=>askOf({m:c.m,k}))])].slice(0,Math.max(3,done.length));mix(c)}
function inked(m,...r){if(!m)return;Note.ink(S.notes[m],rvOf(m),...r);const c=cur==='note'?S.rev.q:cur==='drill'&&S.qz?.t==='cards'&&S.qz.l[S.qz.i];if(c&&!c.seen&&c.m===m)redeal(c);render()}
function begin(v){const m=S.mats.find(x=>x.id===v);if(stat(m)==='new'){m.st='ready';rvOf(v).due=day()}}
// 카드를 보다가 다른 것을 시작하면, 아직 못 푼 다시풀기는 새로 시작하는 것의 뒤에 이어 붙인다
function quizOn(t,l,v){if(!l.length)return;if(t==='cards'&&qlive('cards'))l=[...l,...S.qz.l.slice(S.qz.i).filter(c=>c.redo)];S.qz={t,v,d:day(),l,i:0,pick:null,log:[],o:shuffle([0,1,2,3])};go('drill')}
const addLog=x=>(S.logs[day()]||(S.logs[day()]={a:[]})).a.push(x);
// 카드를 마치면 틀린 말이 있어도 정해진 간격대로 다음 날짜를 잡는다. 틀린 말은 오답 복습이 맡는다. 정한 날보다 먼저 푼 카드는 날짜를 그대로 둔다
function cardDone({m,c,ks,a}){const rv=rvOf(m),first=!rv.card?.[c],x=cardRv(rv,c),early=!first&&x.due>day();ks=ks.filter(k=>k in a);const no=ks.filter(k=>a[k]!==0);
 // 처음 푼 카드는 내일부터 간격을 시작한다
 if(!early){const s=first?0:Math.min(5,x.s+1);(rv.card||={})[c]={s,due:day(GAP[s])}}
 addLog({f:+first,k:'c'+Date.now(),id:m,r:early?'early':'card',c,n:ks.length,miss:no.length,ok:ks.filter(k=>!no.includes(k)),no})}
// 응용문제: 바로 맞히면 다음 간격으로(처음이면 3일 뒤), 다시풀기는 내일로 두고 카드를 다 넘긴 뒤 한 번 더 낸다. 거기서 맞히면 3일 뒤로 옮긴다
function taskDone(c){const rv=rvOf(c.m),old=rv.card?.[c.c],put=(s,due=day(GAP[s]))=>{(rv.card||={})[c.c]={s,due,x:1}},k=c.ks[0],log=r=>addLog({f:+!old?.x,k:'c'+Date.now(),id:c.m,r,c:c.c,n:k?1:0,miss:k&&c.a[k]?1:0,ok:k&&!c.a[k]?[k]:[],no:k&&c.a[k]?[k]:[]});
 if(!k){put(0,null);return log('light')}
 // 새 문제를 기다리는 카드는 내일 새 문제로 다시 만난다
 if(tfixOf(c.m,c.c)==='wait'){put(0);return log(c.redo?'redo':'card')}
 const ok=c.a[k]===0;
 if(c.redo){if(ok&&!c.early)put(1);return log('redo')}
 const early=!!old?.x&&old.due>day();if(!early)put(ok?old?.x?Math.min(5,old.s+1):1:0);log(early?'early':'card');
 if(!ok)S.qz.l.push({m:c.m,c:c.c,redo:true,early,seen:true,ks:[k],a:{},o:{},t:{}})}

// req는 클로드에게 할 요청, note는 꼭 넣을 것(메모에서 칠한 말). ask는 집 PC에 맡긴 횟수. 올리면 PC가 다시 만든다. auto는 제목을 PC가 채워도 된다는 표시
const newMat=({id,k,t,note,req,body,vid,pages})=>S.mats.unshift({id,at:Date.now(),k,ask:1,st:'wait',note,req:req||undefined,vid:vid||undefined,url:vid?'https://youtu.be/'+vid:undefined,text:body||undefined,pages,auto:t?undefined:true,
 t:t||{yt:'새 영상',pic:'새 책 사진',txt:(body||'').slice(0,20)}[k],w:{yt:'유튜브',pic:`책 사진 ${pages?.length||0}장`,txt:'직접 입력한 글'}[k]});
// 공유로 들어온 것: 유튜브는 바로 담고, 사진과 글은 담기 창에 채워 둔다
async function takeShared(){const x=await Intake.shared().catch(()=>null);if(!x||!S)return;const vid=Intake.vid(x.text);
 if(x.files.length)return addPhotos(x.files);
 if(!vid){if(x.text){S.draft.body=x.text;addSheet('txt')}return}
 go('learn');if(S.mats.some(m=>m.vid===vid))return toast('이미 담은 영상이에요');
 withUndo('담았어요. 자막은 집 PC가 켜지면 읽어요',()=>newMat({id:'n'+Date.now(),k:'yt',note:'',vid}))}
const SUBMIT={
 quick(){const t=$('#quick').value.trim();if(!t)return;S.memos.unshift({id:'n'+Date.now(),at:Date.now(),t});S.draft.quick='';render();$('#quick').focus()},
 say(k){const t=$('#say').value.trim(),m=S.memos.find(x=>x.id===k);if(!t)return toast('덧붙일 말을 적어 주세요');if(!m)return toast('이미 지워진 메모예요');(m.add||=[]).push({d:day(),t});sheet.close();render();toast('덧붙였어요')},
 edit(k){const x=$('#ex').value.trim(),t=$('#et').value.trim(),m=S.memos.find(x=>x.id===k);if(!x&&!t&&!m?.sc)return toast('글이나 생각을 적어 주세요');if(!m)return toast('이미 지워진 메모예요');
  if(m.h)m.h=Mark.move(m.x||'',x,m.h);m.x=x||undefined;m.t=t;if(m.add)m.add=m.add.map((a,i)=>({...a,t:$('#ea'+i)?$('#ea'+i).value.trim():a.t})).filter(a=>a.t);sheet.close();render()},
 async add(k){const g=i=>($('#'+i)?.value||'').trim();
  if(k==='txt'){if(sending)return;sending=true;const b=$('#sheet .acts .btn'),was=b.textContent;b.disabled=true;b.textContent='담는 중';const ok=await sent();sending=false;if(b.isConnected){b.disabled=false;b.textContent=was}
   if(!S)return;if(!ok){if(!$('#scans')||!sheet.open)addSheet('txt');return toast('사진을 올리지 못했어요. 다시 올리거나 사진을 빼 주세요')}
   // 읽기를 기다리지 않고 바로 담는다. 못 읽은 사진은 메모에 딸려 가고 글은 나중에 채운다
   const x=(S.draft.body||'').trim(),t=(S.draft.cm||'').trim(),sc=free().map(y=>y.id),id='n'+Date.now(),shot=S.draft.shot&&x;if(!x&&!t&&!sc.length)return toast('글, 사진, 생각 가운데 하나는 넣어 주세요');
   S.memos.unshift({id,at:Date.now(),x:x||undefined,t,sc:sc.length?sc:undefined});fill();
   // 글이 다 들어온 메모면 바로 하이라이트를 고르게 한다. 그냥 닫아도 메모는 담겨 있다
   if(shot&&!sc.length){S.draft={};go('memo');ACT.hl(id);return toast('담았어요')}
   S.draft={};sheet.close();go('memo');return toast(sc.length?'담았어요. 글은 집 PC가 읽는 대로 채워져요':'담았어요')}
  else{if(sending)return;const vid=Intake.vid(g('url')),id='n'+Date.now();let pages;
   if(k==='yt'&&!vid)return toast('유튜브 영상 링크를 넣어 주세요');const src=k==='pic'?Book.tidyText(S.draft.src||''):'';if(k==='pic'&&!photos.length&&!src)return toast('사진을 고르거나 글을 붙여 넣어 주세요');if(src&&photos.length)return toast('사진과 글은 따로 담아 주세요. 둘 중 하나를 비우면 됩니다');if(src.length>Book.LONG)return toast(`글이 너무 길어요. ${Book.LONG/10000}만 자까지 담을 수 있어요(지금 ${Math.ceil(src.length/10000)}만 자)`);
   if(k==='yt'&&S.mats.some(m=>m.vid===vid))return toast('이미 담은 영상이에요');
   const t=g('title'),req=g('req');
   if(src){const n=Book.addText(t,req,src);S.draft={};sheet.close();go('learn');return toast(n>1?`글이 길어 ${n}개로 나눴어요. ${n>3?'앞의 3개부터 노트로 만들고 나머지는 보관해요':'노트는 집 PC가 켜지면 만들어요'}`:'담았어요. 노트는 집 PC가 켜지면 만들어요')}
   if(k==='pic'&&photos.length>Book.WHOLE){if(Book.sending())return toast('다른 책을 올리는 중이에요. 끝나면 담아 주세요');sending=true;const ok=await Book.room(photos.length);sending=false;if(!ok||!S)return;
    const l=photos;photos=[];S.draft={};Book.begin({t,req},l);sheet.close();return go('learn')}
   if(k==='pic'){sending=true;addSheet('pic');
    try{pages=await store.putPages(id,photos.map((p,i)=>()=>{const b=$('#sheet .acts .btn');if(b)b.textContent=`사진 올리는 중 ${i+1}/${photos.length}`;return p.small?p.b:Intake.shrink(p.b)}))}catch{sending=false;addSheet('pic');return toast('사진을 올리지 못했어요. 연결을 확인하고 다시 눌러 주세요')}
    sending=false;photos.forEach(p=>URL.revokeObjectURL(p.u));photos=[]}
   newMat({id,k,t,req,vid,pages})}
  S.draft={};sheet.close();go('learn');toast(`담았어요. ${k==='yt'?'자막은':'글자는'} 집 PC가 켜지면 읽어요`)},
 rename(v){const t=$('#nt').value.trim(),m=S.mats.find(x=>x.id===v);if(!t)return toast('제목을 적어 주세요');if(!m)return toast('이미 지워진 자료예요');if(t!==m.t){m.t=t;if(m.auto)m.auto='w'}render();ACT.mat(v);toast('제목을 고쳤어요')},
 cut(v){Book.cutDone(v)},
 check(v){const j=S.jobs[v];if(j?.ask){const m=S.mats.find(x=>x.id===v);m.fix=j.ask.map((_,i)=>$('#d'+i).value.trim());m.ask++;sheet.close();render();return toast('확인했어요. 노트는 집 PC가 만들어요')}
  const m=S.mats.find(x=>x.id===v),l=S.jobs[v].pages.map((_,i)=>$('#pg'+i).value.trim());if(!l.some(Boolean))return toast('글이 비어 있어요');
  m.read=l;m.ask++;sheet.close();render();toast('집 PC에 맡겼어요')},
 cmemo(v){const[m,c]=v.split(','),t=$('#cmt').value.trim(),old=S.cm[m]?.[c];if(!t)return old?.t?ACT.cmdel(v):toast('메모를 적어 주세요');
  (S.cm[m]||={})[c]={t,h:Note.cards(S.notes[m],rvOf(m)).find(p=>p.id===c)?.t||old?.h||'',at:Date.now()};sheet.close();render();toast('메모를 저장했어요')},
 // 새 문제를 맡긴다. 본 적 있는 카드는 내일 새 문제로 다시 나온다
 tfix(v){const[m,c]=v.split(','),x=S.mats.find(x=>x.id===m),t=S.notes[m]?.task?.[c],r=S.rv[m]?.card?.[c],f=x?.tfix?.[c];if(!x||!t)return toast('이미 지워진 문제예요');
  const why=$('#twhy').value.trim();x.tfix={...x.tfix,[c]:{n:Date.now(),why:why||undefined,old:[...(f?.old||[]),{q:t.q,a:t.a,why:why||undefined}].slice(-5)}};
  if(r?.x){r.s=0;r.due=day(1)}sheet.close();render();toast('맡겼어요. 집 PC가 켜져 있으면 곧 바뀌어요')},
 redo(v){const m=S.mats.find(x=>x.id===v),t=$('#more').value.trim();if(!t)return toast('고칠 점을 적어 주세요');delete m.tfix;m.more=[...(m.more||[]),t].slice(-5);m.ask++;sheet.close();render();toast('집 PC에 맡겼어요')}
};
document.addEventListener('click',e=>{if(!S&&!e.target.closest('[data-a=login]'))return;if(e.target===sheet)return sheet.close();const b=e.target.closest('[data-a]');if(b&&!b.disabled)ACT[b.dataset.a](b.dataset.v,b)});
document.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&['hw','ink'].includes(e.target.dataset?.a)){e.preventDefault();ACT[e.target.dataset.a](e.target.dataset.v,e.target)}});
document.addEventListener('submit',e=>{e.preventDefault();SUBMIT[e.target.dataset.f](e.target.dataset.k)});
document.addEventListener('input',e=>{if(!S)return;const t=e.target;if(t.dataset.cut&&S.draft.cut){S.draft.cut.l[+t.dataset.cut].t=t.value;return save()}if(t.dataset.wn){const x=S.wos[t.dataset.d]?.items[+t.dataset.wn];if(x){if(t.value.trim())x.note=t.value;else delete x.note}return save()}if(t.dataset.set)S.set[t.dataset.set]=t.value;else if(['find','quick','url','body','title','req','cm','src'].includes(t.id))S.draft[t.id]=t.value;if(t.id==='find')$('#mats').innerHTML=matList();save()});
document.addEventListener('change',e=>{const to=e.target.dataset.to,l=[...e.target.files||[]];if(!to||!l.length)return;if(to==='photo')return addPhotos(l);if(to==='move'){e.target.value='';return addPics($('[data-pics]').dataset.pics,l)}if(to==='rest'){const v=e.target.dataset.id;sheet.close();Book.rest(v,l);return render()}pickScan(l);e.target.value=''});
// 캡처한 화면 붙여넣기. 책 담기에서는 책 사진으로, 그 밖에는 메모로 받는다. 글이 함께 있으면(엑셀, 워드에서 복사) 글을 붙인다
// 글은 입력 칸 밖에서 붙이면 책·글 담기의 글 칸으로 받는다
document.addEventListener('paste',e=>{const d=e.clipboardData,l=[...d?.files||[]].filter(f=>f.type.startsWith('image/'));tx=(d?.getData('text/plain')||'').trim();if(!S||!l.length&&!tx||$('#cam')?.open)return;
 const mv=l.length&&(sheet.open?$('#sheet [data-pics]')?.dataset.pics:view()==='workout'&&picFor);if(mv){e.preventDefault();return addPics(mv,l)}
 const f=sheet.open&&$('#sheet form'),k=f?f.dataset.f==='add'&&f.dataset.k:sheet.open||view()==='note'||view()==='drill'?null:'new';
 if(tx){if(e.target.closest?.('input,textarea')||k!=='new'&&k!=='pic')return;e.preventDefault();const vid=tx.length<200&&Intake.vid(tx);
  if(vid){S.draft.url=tx;return ACT.add('yt')}S.draft.src=[S.draft.src,tx].filter(Boolean).join('\n');save();return ACT.add('pic')}
 if(k==='new'){e.preventDefault();ACT.add('txt');pickScan(l)}else if(k==='txt'){e.preventDefault();pickScan(l)}else if(k==='pic'){e.preventDefault();if(sending)return toast('사진을 올리는 중이에요');addPhotos(l)}});
// 노트 카드는 옆으로 밀거나 화살표 키로도 넘긴다. 화면 가장자리에서 시작한 밀기는 휴대폰의 뒤로 가기라 건드리지 않는다
let tx=null;
main.addEventListener('touchstart',e=>{const t=e.touches[0];tx=S&&cur==='note'&&e.touches.length===1&&t.clientX>24&&t.clientX<innerWidth-24?[t.clientX,t.clientY]:null},{passive:true});
main.addEventListener('touchend',e=>{if(!tx)return;const t=e.changedTouches[0],x=t.clientX-tx[0],y=t.clientY-tx[1];tx=null;if(Math.abs(x)>60&&Math.abs(x)>2*Math.abs(y))ACT.page(x<0?1:-1)},{passive:true});
document.addEventListener('keydown',e=>{if(S&&cur==='note'&&!sheet.open&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&/^Arrow(Left|Right)$/.test(e.key))ACT.page(e.key==='ArrowRight'?1:-1)});
// 화면의 그 자리가 어느 노트인지. 형광 표시는 그 노트에 남긴다
const inkOn=el=>el?.closest?.('[data-n]')?.dataset.n;
// 카드를 꾹 누르면 메모를 쓴다. 손가락이 움직이면(넘기기, 내리기, 끌어 표시하기) 그만둔다. 뗄 때 따라오는 누르기는 막아 형광 표시가 되지 않게 한다
let hold=null,held=0;
const letGo=()=>{clearTimeout(hold?.t);hold=null};
main.addEventListener('pointerdown',e=>{letGo();held=0;const p=S&&e.isPrimary&&!e.button&&!e.target.closest('a')&&e.target.closest('.pg[data-c]');if(!p)return;const v=p.dataset.n+','+p.dataset.c;
 hold={x:e.clientX,y:e.clientY,t:setTimeout(()=>{hold=null;if(sheet.open)return;held=Date.now();drag=null;ACT.cmemo(v)},550)}});
main.addEventListener('pointermove',e=>{if(hold&&Math.hypot(e.clientX-hold.x,e.clientY-hold.y)>10)letGo()});
for(const n of['pointerup','pointercancel'])document.addEventListener(n,letGo);
addEventListener('scroll',letGo,true);
document.addEventListener('click',e=>{if(held&&Date.now()-held<5000&&(main.contains(e.target)||e.target===sheet)){e.stopImmediatePropagation();e.preventDefault()}held=0},true);
// PC에서는 오른쪽 버튼으로도 연다. 끌어서 고른 글이 있으면 복사할 수 있게 원래 메뉴를 둔다
main.addEventListener('contextmenu',e=>{const p=S&&!e.target.closest('a')&&e.target.closest('.pg[data-c]');if(!p||!hold&&!held&&String(getSelection()))return;e.preventDefault();const touch=!!hold;letGo();if(sheet.open||held)return;if(touch)held=Date.now();drag=null;ACT.cmemo(p.dataset.n+','+p.dataset.c)});
// PC에서는 한 낱말에서 다른 낱말까지 끌어 한 번에 형광 표시한다
let drag=null;
const spot=e=>{const x=S&&inkOn(e.target)&&/^(.*),(\d+),(\d+)$/.exec(e.target.closest?.('.t')?.dataset.v||'');return x?{m:inkOn(e.target),id:x[1],a:+x[2],b:+x[3]}:null};
main.addEventListener('mousedown',e=>{drag=e.button?null:spot(e)});
main.addEventListener('mouseover',e=>{const t=e.buttons===1&&drag&&spot(e);if(!t||t.id!==drag.id||t.m!==drag.m)return;drag.to=t;const a=Math.min(drag.a,t.a),b=Math.max(drag.b,t.b);
 main.querySelectorAll(`[data-n="${CSS.escape(drag.m)}"] .t`).forEach(n=>{const[,id,p]=/^(.*),(\d+),\d+$/.exec(n.dataset.v);n.classList.toggle('drag',id===drag.id&&+p>=a&&+p<b)})});
document.addEventListener('mouseup',()=>{const d=drag;drag=null;if(!S||!d?.to)return;if(d.to.a===d.a)return main.querySelectorAll('.drag').forEach(n=>n.classList.remove('drag'));
 getSelection().removeAllRanges();inked(d.m,d.id,Math.min(d.a,d.to.a),Math.max(d.b,d.to.b),true)});
sheet.addEventListener('close',()=>document.body.append(toastEl));
addEventListener('hashchange',()=>{sheet.open&&sheet.close();render()});
render();
Store.connect({merge,
 onData(rows){if(!rows){S=null;cur='';sheet.open&&sheet.close();return}const k=keep(),first=!S;S={...fromRows(rows),...k};if(stale(S.qz))S.qz=null;if(first){cur='';setTimeout(takeShared)}const full=fill();Book.slim(m=>S.notes[m.id]&&!stage(m));render();sweep();showScans();
  if(full.length){const v=sheet.open&&$('[data-memo]')?.dataset.memo;if(full.includes(v)&&!$('#say').value)ACT.memo(v);toast(full.rough?'다듬지 못해 읽은 글을 그대로 메모에 채웠어요':'찍은 글을 메모에 채웠어요')}},
 onState(l){const was=link.s;link=l;showLink();if(!S)render();else if(l.s==='error'&&was!=='error')toast('저장하지 못했어요. 연결을 확인해 주세요')}
}).then(s=>{store=s;save()});
// 새 문제를 기다리는 동안은 더 자주 확인한다
setInterval(()=>{if(S&&!document.hidden&&S.mats.some(m=>Object.keys(m.tfix||{}).some(c=>tfixOf(m.id,c)==='wait')))store?.refresh()},15000);
// 휴대폰은 앱을 닫지 않고 뒤에 두었다가 다시 보여 주므로, 돌아올 때마다 새 버전이 있는지 묻고 있으면 스스로 새로 연다
// 적거나 올리는 중이면 미루었다가, 화면을 떠나거나 다시 돌아올 때 연다. 보던 자리와 풀던 문제는 기기에 남아 있다
if('serviceWorker'in navigator){const sw=navigator.serviceWorker;let old=!!sw.controller,stale=false,seen=Date.now();
 const idle=()=>!sheet.open&&!$('#cam')?.open&&!sending&&!Book.sending()&&!store?.unsent()&&!document.activeElement?.matches('input,textarea')&&$('#player').hidden;
 const renew=()=>{if(stale&&idle()){stale=false;save();location.reload()}};
 sw.addEventListener('controllerchange',()=>{if(!old){old=true;return}stale=true;if(document.hidden||Date.now()-seen<15000)renew()});
 sw.register('sw.js').then(r=>document.addEventListener('visibilitychange',()=>{if(!document.hidden){seen=Date.now();r.update().catch(()=>{})}renew()})).catch(()=>{})}
document.addEventListener('visibilitychange',()=>{if(document.hidden)store?.flush();else if(S)render()});
}
