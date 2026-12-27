// 요약노트를 그리고, 복습할 때 가릴 말을 고른다. 노트 내용은 개인 자료라 여기 두지 않고 저장소의 note: 줄에서 읽는다.
// 노트 = {sub, from, b:[조각]}. 조각 종류: steps 순서나 단계, pairs 두 칸 표, table 세 칸 비교표, text 글, talk 말해 보는 답안[질문, 핵심어, 답], pick 고르기, fold 접힌 글, exam 캔들 상황 연습
// o = {말 번호:[틀린 선지 세 개, 가장 헷갈리는 것부터]}는 오답 복습의 선지다. 없으면 같은 노트의 다른 말로 채운다. 외국어 표현은 틀린 문법을 보고 외우지 않도록 늘 이렇게 한다
// talk의 답은 통째로 가렸다가 한꺼번에 연다. 답 안의 {핵심 표현}을 썼는지로 맞고 틀림을 정한다
// 글 속의 {말}은 1~2번째 복습부터, [말]은 2~3번째 복습부터 가린다. 조각의 id와 순서가 말의 번호가 되므로 바꾸면 복습 기록이 어긋난다
const Note=(()=>{
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';'),RE=/\{(.+?)\}|\[(.+?)\]/g;
// esc를 거친 글을 원래 글로 되돌린다
const raw=s=>s.replace(/&#(\d+);/g,(_,n)=>String.fromCharCode(n));
const mm=s=>Math.floor(s/60)+':'+String(s%60).padStart(2,'0');
// 이어서 맞힌 횟수에 따라 몇 번 뒤의 복습에서 다시 가릴지. 모르면 바로 다음에 또 가린다.
// 복습 날짜 자체가 점점 멀어지므로 길어도 세 번에 한 번은 가린다
const SKIP=[1,2,2,3];
const blank=()=>({round:1,rec:{},s:0,due:null,fix:[],no:{},pin:{}});

// 노트를 소제목마다 한 장의 카드로 나눈다. 고르기(pick)는 표시할 순서(steps) 카드에 붙이고, 접힌 글(fold)은 마지막 한 장에 모은다
function pages(note){
 const l=[],end=[];for(const b of note.b){if(b.type==='fold')end.push(b);else{const to=b.type==='pick'&&l.find(x=>x[0].type==='steps');to?to.push(b):l.push([b])}}
 if(end.length)l.push(end);return l.length?l:[[]]}
// 카드마다 들어 있는 말의 번호. 맨 위 한 줄(sub)은 첫 카드에 있다
const pageKeys=note=>pages(note).map((only,i)=>{const l=[];body(note,(id,t)=>{let n=0;for(const _ of String(t??'').matchAll(RE))l.push(id+'-'+n++);return''},{fix:[],only,top:!i});return l});

// M(번호, 글, 묶음)이 가릴 말을 처리한다. 묶음이 참인 말은 목록째 외우는 말이다
function body(note,M,o){
 const link=(s,n)=>s!=null&&o.vid?` <a class="at" href="https://youtu.be/${encodeURIComponent(o.vid)}?t=${+s}" target="_blank" rel="noopener" aria-label="${esc(n)} 영상 보기">${mm(+s)}</a>`:'';
 const pick=note.b.find(b=>b.type==='pick'),on=o.fix.map(i=>pick?.l[i]?.[1]);
 const B={
  steps:b=>`<ol>${b.l.map((x,i)=>`<li class="${on.includes(i)?pick.tone:''}"><b>${i+1}</b><div><strong>${esc(x.n)}</strong>${link(x.sec,x.n)}<p>${M(b.id+i+'p',x.p)}</p>${x.s?`<p class="s">${M(b.id+i+'s',x.s)}</p>`:''}</div></li>`).join('')}</ol>`,
  pairs:b=>`<dl>${b.l.map((x,i)=>`<div><dt>${esc(x[0])}</dt><dd>${M(b.id+i,x[1])}</dd></div>`).join('')}</dl>`,
  table:b=>`${b.flow?`<p class="flow">${b.flow.map(x=>`<span>${esc(x)}</span>`).join('')}</p>`:''}<div class="chk"><div class="h">${b.head.map(x=>`<span>${esc(x)}</span>`).join('')}</div>${b.g.map((g,j)=>`<p class="gp">${esc(g.t)}</p>${g.l.map((x,i)=>{const p=b.id+j+'_'+i;return `<div><b>${M(p+'n',x.n,true)}${link(x.sec,'이 항목')}</b><span>${M(p+'a',x.a)}</span><span>${M(p+'b',x.b)}</span>${x.c?`<p class="s">${M(p+'c',x.c)}</p>`:''}</div>`}).join('')}`).join('')}</div>`,
  talk:b=>`${o.now?'<p class="s">소리 내어 답해 본 뒤 여세요. 칠한 표현을 쓰지 못했다면 그 표현을 한 번 더 누르세요.</p>':''}<div class="talk">${b.l.map((x,i)=>{const id=b.id+i,p=`<p class="an">${M(id,x[2],'row')}</p>`;
   return`<div><strong>${esc(x[0])}</strong><p class="s">${esc(x[1])}</p>${!o.now?p:!o.now.includes(id+'-0')?`<details><summary>답 보기</summary>${p}</details>`:o.open.includes(id+'-0')?p:`<button class="btn q" id="say-${id}" data-a="answer" data-v="${id}">답 열기</button>`}</div>`}).join('')}</div>`,
  text:b=>(b.l||[]).map((x,i)=>`<p class="ln">${M(b.id+i,x)}</p>`).join(''),
  pick:b=>`<div class="chips ${b.tone}">${b.l.map((x,i)=>`<button data-a="fix" data-v="${i}" id="fix${i}" aria-pressed="${o.fix.includes(i)}">${esc(x[0])}</button>`).join('')}</div>`,
  exam:b=>o.now?`<p class="s">${esc(b.hide)}</p>`:o.ex?exam(b,o.ex):''};
 return (!o.only||o.top?`<p class="sub">${M('i',note.sub)}</p>`:'')+(o.only||note.b).map(b=>b.type==='fold'?`<section><h2>${esc(b.t)}</h2>${b.l.map(x=>`<p class="ln">${esc(x)}</p>`).join('')}</section>`
  :`<section><h2>${esc(b.t)}${link(b.sec,b.t)}</h2>${(B[b.type]||B.text)(b)}</section>`).join('')+(note.from&&o.last?`<p class="s from">${esc(note.from)}</p>`:'')}

// 노트에 있는 가릴 말 전부. first는 처음 가릴 복습 차례
function words(note){
 const l=[],cnt={},lead=Object.values(cells(note)).reduce((n,c)=>n+(c.row?0:[...String(c.t??'').matchAll(RE)].filter(m=>m[1]).length),0)>36?3:2;let rows=0; // 외울 말이 아주 많으면 외국어 표현은 세 번에, 한국어로 된 요령은 두 번에 나눠 처음 가린다
 body(note,(id,t,g)=>{let n=0;const row=g==='row',at=row&&2+rows++%2;for(const m of String(t??'').matchAll(RE)){const core=!!m[1],w=m[1]||m[2],part=lead===3&&/[가-힣]/.test(w)?2:lead,c=core?'c'+part:'n';cnt[c]=(cnt[c]||0)+1;l.push({k:id+'-'+n++,w,g:g===true,row:row?id:'',first:note.once||g===true?1:row?at:core?1+(cnt[c]-1)%part:2+(cnt[c]+1)%2})}return''},{fix:[]});
 return l}
// 이번 복습에 가릴 말. 목록째 외우는 말은 하나라도 차례가 되면 모두 함께 가린다
function ready(l,rv){const d=w=>(rv.rec[w.k]?.n??w.first)<=rv.round,g=l.some(w=>w.g&&d(w)),rows=new Set(l.filter(d).map(w=>w.row));return l.filter(w=>d(w)||(w.g&&g)||(w.row&&rows.has(w.row)))}
// 고른 말. 노트를 다시 만들어 그 자리의 말이 달라졌으면 고르지 않은 것으로 본다
const pins=(note,rv)=>words(note).filter(w=>rv.pin?.[w.k]===w.w);
// 고른 말이 있으면 고른 말 전부와 나머지에서 무작위로 뽑은 말(고른 수의 절반, 3~8개)을 낸다. 아직 처음 나올 차례가 안 된 말은 무작위로 뽑지 않는다.
// 고른 말이 없으면 정해진 차례대로 낸다. 한꺼번에 열리는 답안(row)은 늘 함께 낸다
function plan(note,rv){
 const l=words(note),p=pins(note,rv);if(!p.length){const d=ready(l,rv);return(d.length?d:l).map(w=>w.k)}
 const got=new Set(p.map(w=>w.row||w.k)),pool=[...new Set(l.filter(w=>w.first<=rv.round&&!got.has(w.row||w.k)).map(w=>w.row||w.k))];
 for(let n=Math.max(3,Math.min(8,Math.round(got.size/2)));n>0&&pool.length;n--)got.add(pool.splice(rnd(pool.length),1)[0]);
 return l.filter(w=>got.has(w.row||w.k)).map(w=>w.k)}
// 고르거나 고르기를 푼다. 답안은 한꺼번에 열리므로 함께 고른다
function pin(note,rv,k){
 const l=words(note),x=l.find(w=>w.k===k),on=rv.pin?.[k]===x.w;rv.pin={...rv.pin};
 for(const w of l)if(w.k===k||(x.row&&w.row===x.row)){if(on)delete rv.pin[w.k];else rv.pin[w.k]=w.w}}
// 복습을 마친 결과를 말마다 적고 다음 차례로 넘긴다. 다음에 가릴 말이 하나도 없으면 차례를 앞당긴다
function commit(note,rv,now,miss){
 for(const k of now){const c=miss.includes(k)?0:(rv.rec[k]?.c||0)+1;rv.rec[k]={c,n:rv.round+SKIP[Math.min(c,3)]}}
 rv.round++;const l=words(note);
 for(let i=0;i<9&&!ready(l,rv).length;i++)for(const k in rv.rec)rv.rec[k].n--}

// 오답 복습: 말이 들어 있는 글과 그 자리(어느 조각의 무엇인지)를 찾는다
const bare=t=>String(t??'').replace(RE,(_,a,b)=>a||b);
function cells(note){
 const c={i:{h:'',t:note.sub}},put=(id,h,t,sec)=>{if(t)c[id]={h,t,sec}};
 for(const b of note.b){
  if(b.type==='steps')b.l.forEach((x,i)=>{put(b.id+i+'p',`${b.t} · ${x.n}`,x.p,x.sec);put(b.id+i+'s',`${b.t} · ${x.n}`,x.s,x.sec)});
  else if(b.type==='pairs')b.l.forEach((x,i)=>put(b.id+i,`${b.t} · ${x[0]}`,x[1]));
  else if(b.type==='talk')b.l.forEach((x,i)=>{put(b.id+i,`${b.t} · ${x[0]}`,x[2]);c[b.id+i].row=true});
  else if(b.type==='table')b.g.forEach((g,j)=>g.l.forEach((x,i)=>{const p=b.id+j+'_'+i,n=bare(x.n);
   put(p+'n',g.t,g.l.map((y,k)=>k===i?y.n:bare(y.n)).join(', '),x.sec);put(p+'a',`${n} · ${b.head[1]}`,x.a,x.sec);put(p+'b',`${n} · ${b.head[2]}`,x.b,x.sec);put(p+'c',n,x.c,x.sec)}));
  else if(b.id)(b.l||[]).forEach((x,i)=>put(b.id+i,b.t,x,b.sec))}
 return c}
// 한 문제 = {h 자리, t 빈칸을 낸 글, full 채운 글, o 선지(첫째가 정답), sec}. 노트가 바뀌어 말이 없어졌으면 null
function ask(note,k){
 const at=k.lastIndexOf('-'),c=cells(note)[k.slice(0,at)],n=+k.slice(at+1),l=c&&[...c.t.matchAll(RE)].map(m=>m[1]||m[2]);if(!l||l[n]==null)return null;
 const w=l[n],fill=f=>{let i=0;return esc(c.t).replace(RE,(_,a,b)=>i++===n?f(a||b):a||b)};
 let o=note.o?.[k];
 if(!o){// 한글은 한글끼리, 외국어는 외국어끼리 고른다. 같은 조각의 말이 가장 헷갈리므로 먼저 쓴다
  const ko=s=>/[가-힣]/.test(s),far=x=>Math.abs(x.length-w.length),from=ok=>Object.entries(cells(note)).filter(([id])=>ok(id)).flatMap(([,x])=>[...String(x.t??'').matchAll(RE)].map(m=>m[1]||m[2])).filter(x=>!l.includes(x)&&ko(x)===ko(w)).sort((a,b)=>far(a)-far(b));
  o=[...new Set([...from(id=>id[0]===k[0]),...from(id=>id[0]!==k[0])])].slice(0,3)}
 // 빈칸 바로 뒤의 조사로 답이 드러나지 않게 두 꼴을 함께 적는다
 const J={은:'은(는)',는:'은(는)',이:'이(가)',가:'이(가)',을:'을(를)',를:'을(를)',과:'과(와)',와:'과(와)',으로:'(으)로',로:'(으)로',이라고:'(이)라고',라고:'(이)라고'},gap='<span class="gap" role="img" aria-label="빈칸"></span>';
 const t=fill(()=>gap).replace(/(<\/span>)(이라고|라고|으로|로|[은는이가을를과와])(?=[\s.,]|$)/,(_,a,b)=>a+J[b]);
 return{h:esc(c.h),t,full:fill(x=>`<span class="k">${x}</span>`),o:[w,...o].map(esc),sec:c.sec}}

// o.page 카드 한 장을 그린다. 읽을 때는 말을 눌러 고르고, 복습할 때는 눌러 연다
const html=(note,rv,rev,o)=>{const all=pages(note);return body(note,(id,t)=>{let n=0;return esc(t).replace(RE,(_,a,b)=>{
 const k=id+'-'+n++,w=a||b,bad=rv.rec[k]?.c===0;
 if(!rev?.now)return `<button class="k pk" id="k-${k}" data-a="pin" data-v="${k}" aria-pressed="${rv.pin?.[k]===raw(w)}">${w}</button>`;
 if(!rev.now.includes(k))return `<span class="k ${bad?'miss':''}">${w}</span>`;
 const on=rev.open.includes(k),no=rev.miss.includes(k);
 return `<button class="k ${on?(no?'no':'on'):'hid'+(bad?' again':'')}" id="k-${k}" data-a="word" data-v="${k}" aria-label="${on?w+(no?', 모르는 말로 표시함':''):'가린 말 열기'+(bad?', 지난번에 몰랐던 말':'')}">${w}</button>`})},{...o,fix:rv.fix||[],now:rev?.now,open:rev?.open||[],only:all[o.page],top:!o.page,last:o.page===all.length-1})};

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
  ?`<h3 id="res" tabindex="-1">${q.ans===r.go?'맞았어요':'다시 볼게요'}: ${esc(b.res[r.go>0?0:r.go<0?1:2])}</h3><p>${r.why}</p><button class="btn q" data-a="more" id="more">다른 상황 보기</button>`
  :`<p class="s">${esc(b.ask)}</p><div class="feel">${b.btn.map((x,i)=>`<button class="btn q" data-a="ans" data-v="${[1,-1,0][i]}">${esc(x)}</button>`).join('')}</div>`}</div>`}
return{blank,words,plan,commit,html,make,ask,mm,pages,pageKeys,pins,pin};
})();
