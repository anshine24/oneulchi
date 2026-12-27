// 요약노트에서 고른 카드 몇 장을 그리고, 카드마다 사지선다 문제를 낸다. 노트 내용은 개인 자료라 여기 두지 않고 저장소의 note: 줄에서 읽는다.
// 노트 = {sub, from, b:[조각], cards?:[{id,t,lead,r:[줄 번호]}], d:{줄 번호:설명}}. lead는 카드 첫머리의 배경 설명, d는 줄마다 붙는 까닭·예시다. b는 내용 전부이고, 복습에는 카드에 고른 줄만 나온다. 나머지는 카드를 다 본 뒤에 목록으로 펼쳐 본다(rest). cards가 없으면 more가 붙지 않은 조각마다 한 장이다
// 조각 종류: steps 순서나 단계, pairs 두 칸 표, table 세 칸 비교표, text 글, talk 말해 보는 답안[질문, 핵심어, 답], pick 고르기, fold 참고 글, exam 캔들 상황 연습
// 글 속의 {말}은 문제로 더 자주 나오는 중요한 말(카드마다 3개까지), [말]은 그 밖에 문제로 나오는 말이다. {말}이 외국어 표현이면 카드에서 민트색으로 보이고, 한글이 들어 있으면 색을 넣지 않는다
// 말의 번호: 괄호 친 말은 `칸-순서`, 직접 형광 표시한 말은 `칸@시작-끝`. 조각의 id와 순서가 칸 이름이 되므로 바꾸면 복습 기록이 어긋난다
// q = {말 번호:[{k 유형(use 언제·어떻게, why 까닭, mean 뜻), q 질문, a 정답, w:[틀린 선지 세 개]}]} 문제은행. 빈칸 문제(fill)는 저장하지 않아도 늘 있다. 정답이 외국어 표현이면 w가 없어도 된다
// r = {카드 id:[{id, q 질문, a 답}]} 떠올리고 확인하는 문제. 있으면 그 노트는 사지선다 대신 이것으로 묻는다. 답의 {말}은 핵심어이고, 힌트는 핵심어를 절반쯤 비운 답이다. 앞에 둔 질문부터 낸다. 번호는 `?id`다
// 글 속의 \n은 구분되는 내용 사이의 줄바꿈이다. 띄어쓰기 한 칸을 바꿔 넣으면 말의 번호와 형광 표시의 자리가 그대로다
// o = {말 번호:[틀린 선지 세 개, 가장 헷갈리는 것부터]}. 없으면 같은 노트의 다른 말로 채운다. 외국어 표현은 틀린 문법을 보고 외우지 않도록 늘 이렇게 한다
const Note=(()=>{
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';'),RE=/\{(.+?)\}|\[(.+?)\]/gs;
const mm=s=>Math.floor(s/60)+':'+String(s%60).padStart(2,'0');
// s와 due는 노트의 간격, card는 카드마다의 간격{카드:{s,due}}, hl은 형광 표시{칸:[[시작,끝,말]]}, no는 오답 복습에 나올 말
// asked는 말마다 문제를 낸 때{말 번호:{유형:시각}}. 오래 안 나온 것부터 내는 데 쓴다
const blank=()=>({s:0,due:null,fix:[],no:{},hl:{},card:{}});
// 노트마다 한 번만 계산해 두는 값
const kept=new WeakMap(),once=(note,k,f)=>{let o=kept.get(note);if(!o)kept.set(note,o={});return o[k]||=f()};

// ── 줄 ── 노트의 내용은 줄(항목)로 이루어진다. {id 줄 번호, b 조각, x 항목, i 순서, g·j 표의 묶음, c:[칸 이름]}
const flat=b=>b.type==='table'?b.g.flatMap((g,j)=>g.l.map((x,i)=>({x,i,j,g}))):b.type==='pick'||b.type==='exam'?[]:(b.l||[]).map((x,i)=>({x,i}));
const PART={steps:['n','p','s'],pairs:['l',''],talk:['q','k',''],table:['n','a','b','c']};
const rowsOf=note=>once(note,'rows',()=>[{id:'i',b:{type:'sub'},x:note.sub,i:0,c:['i']},...note.b.flatMap((b,n)=>flat(b).map(r=>{const id=b.type==='table'?`${b.id}${r.j}_${r.i}`:(b.id||'~'+n+'.')+r.i;return{...r,b,id,c:(PART[b.type]||['']).map(p=>id+p).concat(note.d?.[id]?id+'x':[])}}))]);
// ── 카드 ── 한 장에 여섯 줄까지, 노트마다 아홉 장까지. 자료의 흐름이 카드만으로 처음부터 끝까지 이어져야 하므로 줄을 너무 적게 자르지 않는다. cards가 없으면 중요한 말({말})이 있는 줄을 먼저 고른다
const MOST=9,FIT=6;
const base=note=>once(note,'base',()=>{const all=rowsOf(note);
 if(note.cards)return note.cards.map(c=>({id:c.id,t:c.t,lead:c.lead&&c.id+'.lead',rows:c.r.map(id=>all.find(r=>r.id===id)).filter(Boolean)})).filter(c=>c.rows.length);
 return note.b.filter(b=>b.type!=='fold'&&!b.more&&flat(b).length).slice(0,MOST).map(b=>{const l=all.filter(r=>r.b===b),core=r=>r.c.some(id=>cells(note)[id]?.w.some(w=>w.core)),got=[...l.filter(core),...l.filter(r=>!core(r))].slice(0,FIT);return{id:'k.'+b.id,t:b.t,lead:b.lead&&'k.'+b.id+'.lead',rows:l.filter(r=>got.includes(r))}})});
// 카드에서 다루지 않은 줄. 카드를 다 본 뒤에 조각의 제목만 목록으로 보여 주고 펼쳐 볼 수 있게 한다
const spare=note=>once(note,'spare',()=>{const used=new Set(base(note).flatMap(c=>c.rows));return rowsOf(note).filter(r=>r.b.type!=='sub'&&!used.has(r))});
const rest=note=>once(note,'rest',()=>note.b.filter(b=>b.type==='pick'||b.type==='exam'||spare(note).some(r=>r.b===b)));
// 그 목록에서 형광 표시한 줄은 세 줄씩 묶어 카드로 더한다
function cards(note,rv){const l=base(note),on=inks(note,rv),x=rowsOf(note).filter(r=>r.c.some(id=>on[id])&&!l.some(c=>c.rows.includes(r))),o=[];
 for(let i=0;i<x.length;i+=3)o.push({id:'more.'+i/3,t:'카드에 없던 내용에서 고른 것',rows:x.slice(i,i+3),extra:true});return[...l,...o]}

// ── 칸 ── 글이 들어 있는 자리마다 {h 어디의 글인지, x 괄호를 뗀 글, w 괄호 친 말의 자리, c 함께 보여 줄 글, sec}
function parse(t,plain){t=String(t??'');if(plain)return{x:t,w:[]};let x='',i=0;const w=[];
 for(const m of t.matchAll(RE)){const v=m[1]||m[2];x+=t.slice(i,m.index);w.push({a:x.length,b:x.length+v.length,core:!!m[1]});x+=v;i=m.index+m[0].length}
 return{x:x+t.slice(i),w}}
const bare=t=>parse(t).x;
const cells=note=>once(note,'cells',()=>{
 const c={},put=(id,t,o,plain)=>{if(t)c[id]={...o,...parse(t,plain)}};
 for(const k of note.cards||[])put(k.id+'.lead',k.lead,{h:k.t},1);
 for(const b of note.b)if(b.id&&!note.cards)put('k.'+b.id+'.lead',b.lead,{h:b.t},1);
 for(const{id,b,x,i,j,g}of rowsOf(note)){const o={h:b.t,sec:x?.sec};put(id+'x',note.d?.[id],{h:b.t+(b.type==='steps'||b.type==='table'?' · '+bare(x.n):Array.isArray(x)?' · '+x[0]:'')},1);
  if(b.type==='steps'){const h=`${b.t} · ${x.n}`;put(id+'n',x.n,{...o,c:bare(x.p)},1);put(id+'p',x.p,{...o,h});put(id+'s',x.s,{...o,h})}
  else if(b.type==='pairs'){put(id+'l',x[0],{...o,c:bare(x[1])},1);put(id,x[1],{...o,h:`${b.t} · ${x[0]}`})}
  else if(b.type==='talk'){const h=`${b.t} · ${x[0]}`;put(id+'q',x[0],{...o,c:x[1]},1);put(id+'k',x[1],{...o,h},1);put(id,x[2],{...o,h,c:x[1]})}
  else if(b.type==='table'){const n=bare(x.n),l=g.l.map(y=>bare(y.n));
   put(id+'n',x.n,{...o,h:g.t,pre:l.slice(0,i).map(y=>y+', ').join(''),post:l.slice(i+1).map(y=>', '+y).join('')});put(id+'a',x.a,{...o,h:`${n} · ${b.head[1]}`});put(id+'b',x.b,{...o,h:`${n} · ${b.head[2]}`});put(id+'c',x.c,{...o,h:n})}
  else put(id,x,{h:b.t||'',sec:b.sec},b.type==='fold')}
 return c});

// ── 형광 표시 ── 낱말마다 누를 수 있는 자리를 만든다. 괄호 친 말은 통째로 한 자리다
const JOSA='이라고|라고|에서는|에서|으로|에게|까지|부터|에는|이나|은|는|이|가|을|를|과|와|의|에|도|로|만',ONLY=new RegExp(`^(${JOSA})?[.,?!:;)…’”"']*$`),TAIL=new RegExp(`(${JOSA})$`),rx=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
// 을·를처럼 헷갈릴 일이 적은 조사는 바로 떼고, 나머지는 조사를 뗀 말이 같은 노트에 다른 조사와 함께, 또는 홀로 쓰였을 때만 조사를 뗀다. 말의 끝을 조사로 잘못 보지 않기 위해서다
function stem(note,w){const m=/[가-힣]{3,}$/.test(w)&&TAIL.exec(w);if(!m)return w;const s=w.slice(0,m.index);if(s.length<2)return w;if(/^(을|를|에서|에서는|에게|까지|부터|으로)$/.test(m[0]))return s;
 return once(note,'stem '+w,()=>new RegExp(`(^|[^가-힣])${rx(s)}(?!${m[0]}([^가-힣]|$))(${JOSA})?([^가-힣]|$)`).test(once(note,'all',()=>Object.values(cells(note)).map(c=>c.x).join('\n')))?s:w)}
const units=(note,id)=>once(note,'u '+id,()=>{
 const c=cells(note)[id],l=[],words=(a,b,glued)=>{for(const m of c.x.slice(a,b).matchAll(/\S+/g)){if(glued&&!m.index&&ONLY.test(m[0]))continue;
   const lead=/^[‘“"'(]*/.exec(m[0])[0].length,w=stem(note,m[0].slice(lead).replace(/[.,?!:;)…’”"']+$/,''));if(/[\p{L}\p{N}△]/u.test(w))l.push({a:a+m.index+lead,b:a+m.index+lead+w.length})}};
 let i=0;c.w.forEach((w,n)=>{words(i,w.a,n>0);l.push({a:w.a,b:w.b,n});i=w.b});words(i,c.x.length,c.w.length>0);return l});
const cross=(p,q)=>p[0]<q[1]&&q[0]<p[1];
// 지금 유효한 형광 표시. 노트가 바뀌어 그 자리의 말이 달라졌으면 쓰지 않는다. 예전에 고른 말(pin)도 형광 표시로 본다
function inks(note,rv){const c=cells(note),o={},put=(id,a,b,w)=>{if(c[id]&&w&&c[id].x.slice(a,b)===w&&!o[id]?.some(r=>cross(r,[a,b])))(o[id]||=[]).push([a,b,w])};
 for(const id in rv.hl||{})for(const r of rv.hl[id])put(id,...r);
 for(const k in rv.pin||{}){const r=place(note,k);if(r)put(r.id,r.a,r.b,rv.pin[k])}
 for(const id in o)o[id].sort((p,q)=>p[0]-q[0]);return o}
// 누른 말을 표시하거나 지운다. 바로 옆 말이 표시돼 있으면 한 덩어리로 잇는다. drag는 PC에서 끌어 고른 범위
function ink(note,rv,id,a,b,drag){
 const all=inks(note,rv),l=all[id]||[],x=cells(note)[id].x,hit=l.filter(r=>cross(r,[a,b]));let r=[a,b];
 all[id]=l.filter(q=>!hit.includes(q));
 if(drag||!hit.length){if(!drag){const u=units(note,id),i=u.findIndex(q=>q.a===a),next=(p,q)=>/^[가-힣]*\s+$/.test(x.slice(p,q));
   for(const q of[u[i-1],u[i+1]]){const h=q&&all[id].find(h=>cross(h,[q.a,q.b]));if(h&&(h[1]<=a?next(h[1],a):next(b,h[0]))){r=[Math.min(r[0],h[0]),Math.max(r[1],h[1])];all[id]=all[id].filter(q=>q!==h)}}}
  all[id].push([...r,x.slice(...r)])}
 if(!all[id].length)delete all[id];rv.hl=all;delete rv.pin}

// ── 문제 내기 ──
// 말 번호가 가리키는 자리
function place(note,k){const m=/^(.*)@(\d+)-(\d+)$/.exec(k);if(m)return cells(note)[m[1]]?{id:m[1],a:+m[2],b:+m[3]}:null;
 const at=k.lastIndexOf('-'),id=k.slice(0,at),w=cells(note)[id]?.w[+k.slice(at+1)];return w?{id,a:w.a,b:w.b}:null}
// 카드 한 장에 있는 말의 번호: own 직접 표시한 말, mint 중요한 말, rest 나머지 괄호 친 말
const spots=card=>[...(card.lead?[card.lead]:[]),...card.rows.flatMap(r=>r.c)];
function keys(note,rv,card){
 const own=[],core=[],rest=[],all=inks(note,rv),c=cells(note);
 for(const id of spots(card))if(c[id]){const l=all[id]||[],w=c[id].w;
  for(const[a,b]of l){const n=w.findIndex(x=>x.a===a&&x.b===b);own.push(n<0?`${id}@${a}-${b}`:`${id}-${n}`)}
  if(!card.extra)w.forEach((x,n)=>{if(!l.some(r=>cross(r,[x.a,x.b])))(x.core?core:rest).push({k:`${id}-${n}`,n})})}
 const mint=[...core].sort((p,q)=>p.n-q.n).slice(0,3);
 return{own,mint:mint.map(x=>x.k),rest:[...core.filter(x=>!mint.includes(x)),...rest].map(x=>x.k)}}
const mix=l=>{l=[...l];for(let i=l.length;i>1;){const j=rnd(i--);[l[i],l[j]]=[l[j],l[i]]}return l};
// 말마다 낼 수 있는 문제의 유형. 문제은행에 빠진 것이나 모양이 틀린 것은 건너뛴다
const bank=(note,k,t)=>{const l=note.q?.[k];return Array.isArray(l)?l.find(x=>x?.k===t):null};
const kinds=(note,k,rv)=>note.r?combos(recall(note,k,rv)?.n||1):['fill','use','why','mean'].filter(t=>t==='fill'?ask(note,k,rv):put(note,k,rv,t));
const last=(rv,k)=>Math.max(0,...Object.values(rv.asked?.[k]||{}));
const kind=(note,k,rv)=>mix(kinds(note,k,rv)).sort((p,q)=>(rv.asked?.[k]?.[p]||0)-(rv.asked?.[k]?.[q]||0))[0]||'fill';
const asked=(rv,k,t)=>{((rv.asked||={})[k]||={})[t||'fill']=Date.now()};
// 떠올리는 문제의 힌트는 답의 핵심어를 절반(올림) 비운 것이다. 2개면 1개, 3개나 4개면 2개, 5개면 3개를 비운다
// 유형은 비울 핵심어의 조합(h0.2처럼 순서를 점으로 이음)이다. 유형을 오래 안 나온 것부터 고르므로 비우는 곳이 복습마다 달라진다. 핵심어가 다섯이 넘으면 이어진 것끼리만 묶는다
const combos=n=>{const m=Math.ceil(n/2),o=[],go=(a,i)=>{if(a.length===m)o.push(a);else for(;i<n;i++)go([...a,i],i+1)};
 if(n>5)for(let i=0;i<n;i++)o.push(Array.from({length:m},(_,j)=>(i+j)%n));else go([],0);return o.map(a=>'h'+a.join('.'))};
// recall은 {t 질문, full 답(핵심어 표시), hint 힌트, n 핵심어 수}. 직접 표시한 말은 그 말을 비운 문장으로 묻고, 두 낱말 이상이면 낱말의 절반을 비운 힌트를 준다
const fold=(x,w,f)=>{let o='',i=0;w.forEach((v,n)=>{o+=esc(x.slice(i,v.a))+f(x.slice(v.a,v.b),n);i=v.b});return o+esc(x.slice(i))};
const gap=(x,w,i)=>fold(x,w,(t,n)=>i.includes(n)?GAP:esc(t)),mark=(x,w)=>fold(x,w,t=>`<span class="k">${esc(t)}</span>`);
function recall(note,k,rv,kd){const off=n=>(combos(n).includes(kd)?kd:combos(n)[0]).slice(1).split('.').map(Number);
 if(k[0]==='?'){const x=Object.values(note.r).flat().find(x=>x?.id===k.slice(1));if(!x?.q||!x.a)return null;
  const{x:a,w}=parse(x.a);return{recall:true,h:'',t:esc(x.q),full:mark(a,w),hint:w.length?gap(a,w,off(w.length)):'',n:w.length}}
 const p=place(note,k),c=p&&cells(note)[p.id];if(!c||!rv.no?.[k]&&!inks(note,rv)[p.id]?.some(r=>r[0]===p.a&&r[1]===p.b))return null;
 const w=[...c.x.slice(p.a,p.b).matchAll(/\S+/g)].map(m=>({a:p.a+m.index,b:p.a+m.index+m[0].length}));
 return{recall:true,h:esc(c.h),t:gap(c.x,[p],[0]),full:mark(c.x,[p]),hint:w.length>1?gap(c.x,w,off(w.length)):'',n:w.length,sec:c.sec}}
// 카드 한 장의 문제. 직접 표시한 말이 먼저고, 남는 자리는 오래 안 나온 말부터 채운다. 똑같이 오래됐으면 무작위이고, 중요한 말이 두 배로 잘 나온다. 되도록 서로 다른 칸에서 고른다
function quiz(note,rv,card,max=3){
 // 떠올리는 문제는 카드마다 두 개, 직접 표시한 말이 있으면 그것까지 세 개다
 if(note.r){const old=l=>l.sort((p,q)=>last(rv,p)-last(rv,q)),l=(note.r[card.id]||[]).map(x=>'?'+x?.id).filter(x=>ask(note,x,rv)),mine=old(keys(note,rv,card).own).slice(0,2),got=old([...l]).slice(0,Math.min(2,max-mine.length));return[...l.filter(x=>got.includes(x)),...mine]}
 const k=keys(note,rv,card),ok=x=>ask(note,x,rv),old=l=>l.sort((p,q)=>last(rv,p)-last(rv,q)),pool=old(mix([...k.mint,...k.mint,...k.rest])),got=old(mix(k.own.filter(ok))).slice(0,max),at=x=>place(note,x);
 for(const fresh of[true,false])for(const x of pool){if(got.length>=max)break;if(!got.includes(x)&&!(fresh&&got.some(g=>at(g).id===at(x).id))&&ok(x))got.push(x)}
 const o=[...k.own,...k.mint,...k.rest].filter(x=>got.includes(x)),pos=spots(card);return o.sort((p,q)=>pos.indexOf(at(p).id)-pos.indexOf(at(q).id)||at(p).a-at(q).a)}
// 틀린 선지가 없는 말은 같은 노트에서 채운다. 한글은 한글끼리, 외국어는 외국어끼리 고른다
function others(note,k,p,rv){
 const c=cells(note),x=c[p.id].x,w=x.slice(p.a,p.b),ko=/[가-힣]/.test(w),low=s=>s.toLowerCase(),free=k.includes('@'),all=[],add=(t,far)=>{if(/[가-힣]/.test(t)===ko)all.push([t,far+Math.abs(t.length-w.length)])};
 const same=id=>free||id[0]===p.id[0]?0:1000;
 for(const id in c)for(const v of c[id].w)add(c[id].x.slice(v.a,v.b),same(id));
 if(free){// 직접 표시한 말은 길이와 말끝이 비슷한 것을 노트의 글에서도 찾는다
  const n=w.split(/\s+/).length;if(ko)Object.values(note.o||{}).flat().forEach(t=>add(t,1));
  for(const id in c)if(id!==p.id){const u=units(note,id),t=c[id].x;for(let i=0;i+n<=u.length;i++){const s=t.slice(u[i].a,u[i+n-1].b);if(s.length>1&&s.split(/\s+/).length===n&&!/[.,?!:;()→·]/.test(s))add(s,3)}}
  const e=/(다|지|고|면|서|는|은|한|된|할|게|며|기|요)$/.exec(w)?.[0];if(e)all.forEach(q=>{if(!q[0].endsWith(e))q[1]+=20})}
 const o=[];for(const[t]of all.sort((a,b)=>a[1]-b[1])){if(o.length>2)break;if([w,...o].every(v=>!low(v).includes(low(t))&&!low(t).includes(low(v)))&&!low(x).includes(low(t)))o.push(t)}
 return o}
// 빈칸 바로 뒤의 조사로 답이 드러나지 않게 두 꼴을 함께 적는다
const TWO={은:'은(는)',는:'은(는)',이:'이(가)',가:'이(가)',을:'을(를)',를:'을(를)',과:'과(와)',와:'과(와)',으로:'(으)로',로:'(으)로',이라고:'(이)라고',라고:'(이)라고'},GAP='<span class="gap" role="img" aria-label="빈칸"></span>';
// 한 문제 = {h 자리, t 빈칸을 낸 글, c 함께 볼 글, full 채운 글, o 선지(첫째가 정답), sec}. 노트가 바뀌거나 형광 표시를 지워 말이 없어졌으면 null
// kd는 유형. 그 유형의 문제가 노트에서 없어졌으면 빈칸 문제로 낸다
function ask(note,k,rv,kd){
 if(note.r)return recall(note,k,rv,kd);
 const b=kd&&kd!=='fill'&&put(note,k,rv,kd);if(b)return b;
 const p=place(note,k),c=p&&cells(note)[p.id];if(!c||(k.includes('@')&&!inks(note,rv)[p.id]?.some(r=>r[0]===p.a&&r[1]===p.b)))return null;
 const w=c.x.slice(p.a,p.b),o=note.o?.[k]||others(note,k,p,rv);if(!o.length)return null;
 // 같은 말이 다른 자리에 보이면 거기도 가린다
 const re=w.length>1&&new RegExp(/^[A-Za-z]/.test(w)?`(?<![A-Za-z])${rx(w)}(?![A-Za-z])`:rx(w),'g'),hide=s=>(re?String(s??'').split(re):[s??'']).map(esc).join(GAP);
 const t=(hide((c.pre||'')+c.x.slice(0,p.a))+GAP+hide(c.x.slice(p.b)+(c.post||''))).replace(/(<\/span>)(이라고|라고|으로|로|[은는이가을를과와])(?=[\s.,]|$)/g,(_,a,b)=>a+TWO[b]);
 return{h:hide(c.h),t,c:c.c?hide(c.c):'',full:`${esc((c.pre||'')+c.x.slice(0,p.a))}<span class="k">${esc(w)}</span>${esc(c.x.slice(p.b)+(c.post||''))}`,o:[w,...o].map(esc),d:p.id.endsWith('x')?'':esc(note.d?.[rowsOf(note).find(r=>r.c.includes(p.id))?.id]),sec:c.sec}}
// 문제은행의 문제. 빈칸이 없으므로 t와 full이 같고, 정답은 say에 따로 둔다
function put(note,k,rv,t){
 const x=bank(note,k,t),f=x&&ask(note,k,rv);if(!f||!x.q||!x.a)return null;
 const w=(Array.isArray(x.w)&&x.w.length?x.w:/[가-힣]/.test(x.a)?[]:others(note,k,place(note,k),rv)).map(String),o=[String(x.a),...w];
 if(o.length!==4||new Set(o).size!==4)return null;
 return{...f,h:'',c:'',t:esc(x.q),full:esc(x.q),say:esc(x.a),o:o.map(esc)}}
// 가리고 볼 때 가릴 말: 직접 표시한 말과 민트색 말. 둘 다 없으면 괄호 친 말 전부
function hides(note,rv,card){const k=keys(note,rv,card),l=[...k.own,...k.mint];return l.length?l:k.rest}

// ── 그리기 ── card가 있으면 카드 한 장, 없으면 카드에서 다루지 않은 내용(조각마다 접어서)
// o.hide={open,miss}면 가리고 보기, o.done={말 번호:맞았는지}면 문제를 푼 뒤의 카드, 둘 다 없으면 읽으며 형광 표시하기
// 표(table)는 개념을 견줄 때만 쓴다. 두 칸짜리(pairs)는 물음과 답을 위아래로 놓고, 외국어 표현은 표현을 크게, 뜻을 작게 보인다
// 답안(talk)은 steps처럼 번호를 붙여 이어 읽게 한다. 다른 조각과 섞인 카드에서는 순서가 끊기므로 번호를 뺀다
function html(note,rv,card,o){
 const c=cells(note),spot={};
 const link=(s,n)=>s!=null&&o.vid?` <a class="at" href="https://youtu.be/${encodeURIComponent(o.vid)}?t=${+s}" target="_blank" rel="noopener" aria-label="${esc(n)} 영상 보기">${mm(+s)}</a>`:'';
 const read=!o.hide&&!o.done,mint=read&&card?keys(note,rv,card).mint.filter(k=>{const p=place(note,k);return!/[가-힣]/.test(c[p.id].x.slice(p.a,p.b))}):[],ik=read&&inks(note,rv);
 if(!read)for(const k of o.done?Object.keys(o.done):hides(note,rv,card)){const p=place(note,k);if(p)(spot[p.id]||=[]).push({...p,k})}
 // 칸 하나의 글
 const M=id=>{const x=c[id]?.x;if(x==null)return'';let s='',i=0;
  if(!read){for(const p of(spot[id]||[]).sort((p,q)=>p.a-q.a)){const w=esc(x.slice(p.a,p.b)),on=o.hide?.open.includes(p.k),no=o.done?!o.done[p.k]:p.k in(o.hide.miss);s+=esc(x.slice(i,p.a));i=p.b;
    s+=o.done?`<span class="k ${no?'no':'on'}">${w}</span>`:`<button class="k ${on?(no?'no':'on'):'hid'}" id="k-${esc(p.k)}" data-a="word" data-v="${esc(p.k)}" aria-label="${on?w+(no?', 모르는 말로 표시함':''):'가린 말 열기'}">${w}</button>`}
   return s+esc(x.slice(i))}
  const l=ik[id]||[],text=(a,b)=>{let t='';for(;a<b;){const r=l.find(r=>r[1]>a),z=!r?b:r[0]>a?Math.min(b,r[0]):Math.min(b,r[1]),y=esc(x.slice(a,z));t+=r&&r[0]<=a?`<span class="ink">${y}</span>`:y;a=z}return t};
  for(const u of units(note,id)){const on=l.some(r=>cross(r,[u.a,u.b]));
   s+=text(i,u.a)+`<span class="t${on?' ink':mint.includes(id+'-'+u.n)?' mint':''}" role="button" tabindex="0" aria-pressed="${on}" id="t-${esc(id)}-${u.a}" data-a="ink" data-v="${esc(id)},${u.a},${u.b}">${esc(x.slice(u.a,u.b))}</span>`;i=u.b}
  return s+text(i,x.length)};
 const pick=note.b.find(x=>x.type==='pick'),st=note.b.find(x=>x.type==='steps'),fix=rv.fix||[],on=fix.map(i=>pick?.l[i]?.[1]);
 const D=id=>c[id+'x']?`<p class="dd">${M(id+'x')}</p>`:'';
 const T={
  steps:(b,l)=>`<ol>${l.map(({x,i,id})=>`<li class="${b===st&&on.includes(i)?pick.tone:''}"><b>${i+1}</b><div><strong>${M(id+'n')}</strong>${link(x.sec,x.n)}<p>${M(id+'p')}</p>${x.s?`<p class="dd">${M(id+'s')}</p>`:''}${D(id)}</div></li>`).join('')}</ol>`,
  pairs:(b,l)=>`<div class="qa">${l.map(({id})=>/[가-힣]/.test(c[id]?.x)?`<div><p class="s">${M(id+'l')}</p><p class="an">${M(id)}</p>${D(id)}</div>`:`<div><p class="an">${M(id)}</p><p class="mean">${M(id+'l')}</p>${D(id)}</div>`).join('')}</div>`,
  table:(b,l)=>`${b.flow&&!card?`<p class="flow">${b.flow.map(x=>`<span>${esc(x)}</span>`).join('')}</p>`:''}<div class="chk"><div class="h">${b.head.map(x=>`<span>${esc(x)}</span>`).join('')}</div>${l.map(({x,g,id},n)=>`${n&&l[n-1].g===g?'':`<p class="gp">${esc(g.t)}</p>`}<div><b>${M(id+'n')}${link(x.sec,'이 항목')}</b><span>${M(id+'a')}</span><span>${M(id+'b')}</span>${x.c?`<p class="s">${M(id+'c')}</p>`:''}${D(id)}</div>`).join('')}</div>`,
  talk:(b,l)=>{const li=({id},n)=>`${n==null?'<div>':`<li><b>${n+1}</b><div>`}<strong>${M(id+'q')}</strong><p class="s">${M(id+'k')}</p><p>${M(id)}</p>${D(id)}</div>${n==null?'':'</li>'}`;
   return l.length>1&&(!card||card.rows.length===l.length)?`<ol class="talk">${l.map(li).join('')}</ol>`:`<div class="talk">${l.map(r=>li(r)).join('')}</div>`},
  pick:b=>`<div class="chips ${b.tone}">${b.l.map((x,i)=>`<button data-a="fix" data-v="${i}" id="fix${i}" aria-pressed="${fix.includes(i)}">${esc(x[0])}</button>`).join('')}</div>`,
  exam:b=>o.ex?exam(b,o.ex):''};
 const draw=(b,l)=>(T[b.type]||((b,l)=>l.map(({id})=>`<div class="tx"><p class="ln">${M(id)}</p>${D(id)}</div>`).join('')))(b,l);
 if(card){const l=[];for(const r of card.rows){if(l.at(-1)?.[0].b===r.b)l.at(-1).push(r);else l.push([r])}
  const sec=l.length===1&&l[0][0].b.sec;return`<section><h2>${esc(card.t)}${sec!=null&&sec!==false?link(sec,card.t):''}</h2>${card.lead?`<p class="lead">${M(card.lead)}</p>`:''}${l.map(x=>draw(x[0].b,x)).join('')}</section>`}
 const all=spare(note);const bare=!base(note).length;return`${bare&&note.sub?`<p class="sub">${M('i')}</p>`:''}${rest(note).map(b=>`<details><summary>${esc(b.t)}</summary>${b.sec!=null?`<p>${link(b.sec,b.t)}</p>`:''}${draw(b,all.filter(r=>r.b===b))}</details>`).join('')}${bare&&note.from?`<p class="s from">${esc(note.from)}</p>`:''}`}


// ── 캔들 상황 연습. d 방향(1 위, -1 아래), g 방향 신호, tail 꼬리 방향, band 닿은 밴드 수 ──
const rnd=n=>Math.floor(Math.random()*n);
function make(){
 const d=rnd(2)?1:-1,kind=rnd(5),g=[1,1,1,1,1]; // 0,1 들어갈 자리 / 2 진입 신호 부족 / 3 신호가 방향과 반대 / 4 점수 부족
 const off=kind===4?3:kind===2||kind===3?rnd(2):rnd(3);for(const i of [1,2,3,4].sort(()=>Math.random()-.5).slice(0,off))g[i]=-1;
 return{d,g:g.map(x=>x*d),tail:kind===3?-d:d,band:kind===2?1:2,ans:null}}
function judge(b,q){
 const same=q.tail===q.d,n=q.g.filter(x=>x===q.d).length+(same?1:0)+(same&&q.band===2?1:0),go=same&&q.band===2&&n>=b.need?q.d:0;
 const t=!same?b.why.opp[q.d>0?0:1]:q.band<2?b.why.band:n<b.need?b.why.low:b.why.go;
 return{go,why:esc(t).replace('%n',n).replace('%p',(n<7?'약 ':'')+Math.round(n/7*100)+'%')}}
function pic(b,q){
 const up=q.tail<0,y=v=>up?v:150-v,tip=q.band===2?22:42,bar=(x,a,z,c,e)=>`<path d="M${x} ${y(a)}V${y(z)}" stroke="#d2d2d2"/><rect x="${x-6}" y="${Math.min(y(c),y(e))}" width="12" height="${Math.abs(c-e)}" fill="#d2d2d2" stroke="none"/>`;
 return `<svg viewBox="0 0 300 150" role="img" aria-label="${esc(b.alt[(up?0:2)+(q.band===2?0:1)])}"><path d="M10 ${y(48)}H215" stroke="#86e0c6"/><path d="M10 ${y(28)}H215" stroke="#86e0c6" stroke-dasharray="6 5"/><g fill="#ababab" stroke="none" font-size="13"><text x="222" y="${y(48)+4}">${esc(b.band[0])}</text><text x="222" y="${y(28)+4}">${esc(b.band[1])}</text></g>${bar(50,108,130,112,126)}${bar(85,92,120,97,114)}${bar(120,80,108,84,102)}${bar(155,66,96,71,90)}${bar(190,tip,90,72,86)}</svg>`}
function exam(b,q){
 const r=q.ans!=null&&judge(b,q);
 return `<div class="ex"><ul>${b.rows.map((x,i)=>`<li><span>${esc(x[0])}</span><b class="${r?(q.g[i]===q.d?'ok':'ng'):''}">${esc(q.g[i]>0?x[1]:x[2])}</b></li>`).join('')}</ul>${pic(b,q)}${r
  ?`<h3 id="res" tabindex="-1">${q.ans===r.go?'맞았어요':'다시 볼게요'}: ${esc(b.res[r.go>0?0:r.go<0?1:2])}</h3><p>${r.why}</p><button class="btn q" data-a="redraw" id="more">다른 상황 보기</button>`
  :`<p class="s">${esc(b.ask)}</p><div class="feel">${b.btn.map((x,i)=>`<button class="btn q" data-a="ans" data-v="${[1,-1,0][i]}">${esc(x)}</button>`).join('')}</div>`}</div>`}
const own=(note,rv,card)=>keys(note,rv,card).own;
return{blank,html,make,ask,kind,asked,mm,cards,quiz,own,rest,inks,ink,hides};
})();
