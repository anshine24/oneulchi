// 책 담기 담당. 사진이 많으면 통째로 올리고, 집 PC가 제안한 나눌 곳을 확인받아 묶음마다 자료를 만든다
// 책(mat, k:'book'){total 고른 장수, parts[{id,n}] 올린 토막} → 토막(mat, part:책 번호, 화면에는 안 보임) → 확인하면 묶음(mat, k:'pic', book:책 번호)으로 바꾸고 책과 토막은 지운다
const makeBook=({S,store,$,sheet,esc,toast,save,render,open,head,withUndo,binPics})=>{
const WHOLE=20; // 이보다 많으면 나눌 곳을 먼저 정한다
const MOST=40;  // 묶음 하나에 담는 가장 많은 장수(pc/book.py와 같은 값)
const CHUNK=20,ROOM=95e7; // 한 토막의 장수, 사진 보관함에서 쓸 크기(무료 1GB)
const find=id=>S()?.mats.find(m=>m.id===id);
const upN=m=>(m.parts||[]).reduce((n,x)=>n+x.n,0);
const partsOf=id=>S().parts.filter(x=>x.part===id);
const pagesOf=m=>m.parts.flatMap(x=>S().parts.find(y=>y.id===x.id)?.pages||[]);
const readN=m=>partsOf(m.id).reduce((n,x)=>{const j=S().jobs[x.id];return n+(j?.n===x.ask&&j.s==='done'?x.pages.length:0)},0);

// ── 올리기 ── 토막마다 저장하므로 도중에 끊겨도 올린 데까지는 남는다
let run=null; // {id,l,i,bad}
const upSay=m=>{const n=upN(m);return run?.id===m.id&&!run.bad?`사진 올리는 중 ${run.i}/${m.total}`:`${m.total}장 중 ${n}장 올림`};
const paint=()=>document.querySelectorAll('[data-up]').forEach(e=>{const m=find(e.dataset.up);if(m)e.textContent=upSay(m)});
async function room(n){let used=0;try{used=await store().used()}catch{return true}
 if(used+n*35e4<ROOM)return true;toast(`사진 보관 공간이 모자라요. ${Math.max(0,Math.floor((ROOM-used)/35e4))}장쯤 더 담을 수 있어요. 노트를 다 만든 책의 사진을 지우면 자리가 생겨요`);return false}
async function send(id,l){
 const lock=await navigator.wakeLock?.request('screen').catch(()=>null),base=upN(find(id)),me=run={id,l,i:base,bad:false},done=[];paint();
 // 올리는 사이에 다른 일의 되돌리기를 누르면 화면이 옛 내용으로 바뀐다. 이미 올린 토막을 다시 채운다
 const keepUp=m=>{for(const x of done)if(!S().parts.some(y=>y.id===x.id))S().parts.push(x);for(const x of done)if(!m.parts.some(y=>y.id===x.id))m.parts.push({id:x.id,n:x.pages.length})};
 try{for(let a=0;a<l.length;a+=CHUNK){const cid=id+'c'+Date.now().toString(36)+a,part=l.slice(a,a+CHUNK);let pages;
  for(let t=0;;t++)try{pages=await store().putPages(cid,part.map((p,i)=>()=>{me.i=base+a+i+1;paint();return p.small?p.b:Intake.shrink(p.b)}));break}catch(e){if(t>2)throw e;await new Promise(r=>setTimeout(r,1500*2**t))}
  const m=find(id);if(!m){if(S())binPics(pages);run=null;return} // 올리는 사이에 지웠다
  done.push({id:cid,part:id,k:'pic',ask:1,st:'wait',at:Date.now(),t:'책 토막',pages});keepUp(m);save()}
  const m=find(id);if(m){keepUp(m);m.total=upN(m);m.w=`책 사진 ${m.total}장`;m.ask=1}run=null;save();render();toast('사진을 다 올렸어요. 이제 앱을 닫아도 됩니다')
 }catch{me.bad=true;render();toast('사진을 올리다 끊겼어요. 자료에서 이어서 올릴 수 있어요')}
 finally{lock?.release?.().catch(()=>{});if(!run)l.forEach(p=>p.u&&URL.revokeObjectURL(p.u))}}
function begin({t,req},l){const id='b'+Date.now();
 S().mats.unshift({id,k:'book',at:Date.now(),st:'wait',t:t||'새 책',auto:t?undefined:true,req:req||undefined,total:l.length,parts:[],w:`책 사진 ${l.length}장`});send(id,l)}
const sending=()=>!!run&&!run.bad;
// 끊긴 뒤: 이 화면을 닫지 않았으면 남은 사진을 갖고 있고, 닫았으면 나머지를 다시 고른다
function rest(id,files){const m=find(id),n=upN(m);if(sending())return toast('다른 책을 올리는 중이에요');
 if(files){m.total=n+files.length;return send(id,files.map(b=>({b})))}
 send(id,run.l.slice(run.l.length-(m.total-n)))}
function enough(id){const m=find(id);if(run?.id===id)run=null;m.total=upN(m);m.w=`책 사진 ${m.total}장`;m.ask=1;save()}
addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.dataset?.cut){e.preventDefault();e.target.blur()}}); // 제목에서 엔터를 눌러 나누기가 끝나 버리지 않게 한다
addEventListener('beforeunload',e=>{if(sending())e.preventDefault()});
const upBox=m=>{const n=upN(m),v=esc(m.id);if(run?.id===m.id&&!run.bad)return`<p style="margin-top:14px"><b data-up="${v}">${upSay(m)}</b></p><p class="s">다 올릴 때까지 앱을 켜 두세요. 다른 화면을 보는 것은 괜찮아요.</p>`;
 return`<p style="margin-top:14px">${m.total}장 중 ${n}장까지 올렸어요.</p><div class="acts">${run?.id===m.id?`<button class="btn y" data-a="uprest" data-v="${v}">이어서 올리기</button>`:`<label class="btn y filebtn">${n+1}번째부터 다시 고르기<input type="file" data-to="rest" data-id="${v}" accept="image/*" multiple></label>`}${n?`<button class="btn q" data-a="upend" data-v="${v}">올린 ${n}장으로 시작하기</button>`:''}</div>`};

// ── 나눌 곳 확인 ── 고치던 내용은 이 기기의 draft.cut에 남는다. m: on 노트 만들기, hold 보관, skip 빼기
function cutOf(m){const d=S().draft;if(d.cut?.id===m.id&&d.cut.n===m.ask)return d.cut;let on=0;
 return d.cut={id:m.id,n:m.ask,l:(S().jobs[m.id].cuts||[{a:1,t:''}]).map(c=>({a:c.a,t:c.t,m:c.x?'skip':on++<3?'on':'hold'}))}}
const size=(l,i,n)=>(l[i+1]?.a??n+1)-l[i].a;
function cutSheet(id,keep){const m=find(id);if(!m||S().jobs[id]?.s!=='cut')return sheet.close();const c=cutOf(m),P=pagesOf(m),n=P.length,y=sheet.scrollTop;
 open(`${head('나눌 곳 확인')}<p class="s">묶음 하나가 노트 하나가 됩니다. 제목과 첫 사진만 보고, 맞지 않는 곳만 고쳐 주세요.${S().jobs[id].rough?' 나눌 곳을 찾지 못해 같은 장수로 나눠 두었어요.':''}</p>
 <form data-f="cut" data-k="${esc(id)}">${c.l.map((x,i)=>{const k=size(c.l,i,n),p=P[x.a-1];return`<section class="sec cut ${x.m==='skip'?'dim':''}"><div class="row"><a href="${esc(p?.u)}" target="_blank" rel="noopener"><img src="${esc(p?.u)}" alt="${x.a}번째 사진" loading="lazy"></a><div class="g"><input data-cut="${i}" aria-label="${i+1}번째 묶음 제목" placeholder="${i+1}번째 묶음" value="${esc(x.t)}"><p class="s">${x.a}~${x.a+k-1}번째 사진, ${k}장${k>MOST&&x.m!=='skip'?` <b class="bad">${MOST}장이 넘어요. 한 번 더 나눠 주세요</b>`:''}</p></div></div>
 <div class="chips">${[['on','노트 만들기'],['hold','보관'],['skip','빼기']].map(o=>`<button type="button" data-a="cutm" data-v="${i},${o[0]}" aria-pressed="${x.m===o[0]}">${o[1]}</button>`).join('')}</div>
 <div class="cutb">${i?`<span class="st"><button type="button" data-a="cuta" data-v="${i},-1" aria-label="시작을 한 장 앞으로">−</button><b>${x.a}번째부터</b><button type="button" data-a="cuta" data-v="${i},1" aria-label="시작을 한 장 뒤로">+</button></span><button type="button" class="lk" data-a="cutj" data-v="${i}">위와 합치기</button>`:''}${k>1?`<button type="button" class="lk" data-a="cuts" data-v="${i}">둘로 나누기</button>`:''}</div></section>`}).join('')}
 <p class="s">보관한 묶음은 자료에 남아 있고, 원할 때 하나씩 노트로 만들 수 있어요. 한꺼번에 많이 만들면 Claude 사용량이 빨리 찹니다.</p><div class="acts"><button class="btn y">이대로 나누기</button></div></form>`);if(keep)sheet.scrollTop=y}
const cutEdit={
 mode(i,v){S().draft.cut.l[i].m=v},
 move(i,d){const c=S().draft.cut.l,n=pagesOf(find(S().draft.cut.id)).length,a=c[i].a+d;if(a>c[i-1].a&&a<(c[i+1]?.a??n+1))c[i].a=a},
 join(i){S().draft.cut.l.splice(i,1)},
 split(i){const c=S().draft.cut.l,n=pagesOf(find(S().draft.cut.id)).length;c.splice(i+1,0,{a:c[i].a+Math.ceil(size(c,i,n)/2),t:'',m:c[i].m})}};
function cutDone(id){const m=find(id);if(!m)return sheet.close();const c=cutOf(m),P=pagesOf(m),n=P.length,l=c.l.map((x,i)=>({...x,k:size(c.l,i,n)}));
 if(n!==upN(m))return toast('사진을 아직 다 불러오지 못했어요. 잠시 뒤에 다시 눌러 주세요');
 if(l.some(x=>x.m!=='skip'&&x.k>MOST))return toast(`${MOST}장이 넘는 묶음을 한 번 더 나눠 주세요`);if(l.every(x=>x.m==='skip'))return toast('노트로 만들거나 보관할 묶음을 하나는 남겨 주세요');
 sheet.close();const on=l.filter(x=>x.m==='on').length;
 withUndo(on?`나눴어요. 노트 ${on}개는 집 PC가 켜지면 만들어요`:'나눠서 보관했어요',()=>{const now=Date.now(),out=[];
  l.forEach((x,i)=>{const pages=P.slice(x.a-1,x.a-1+x.k);if(x.m==='skip')return binPics(pages);
   out.push({id:id+'p'+(i+1),k:'pic',book:id,at:now+l.length-i,st:'wait',ask:x.m==='on'?1:undefined,t:`${m.t} · ${x.t.trim()||i+1+'번째 묶음'}`,...(x.t.trim()?{}:{auto:true,fit:[m.t+' · ','']}),note:m.note,req:m.req,w:`책 사진 ${x.a}~${x.a+x.k-1}번째`,pages})});
  const s=S();s.mats=[...out,...s.mats.filter(y=>y.id!==id)];s.parts=s.parts.filter(y=>y.part!==id);delete s.draft.cut})}

// ── 붙여 넣은 글 ── 길면 문단 사이에서 나눈다. 저장소 한 줄은 256KB까지다
const LONG=300000,PIECE=40000;
const tidyText=x=>x.replace(/\r\n?/g,'\n').replace(/[\u200b\ufeff]/g,'').replace(/[ \t\u00a0]+/g,' ').replace(/ ?\n ?/g,'\n').replace(/\n{3,}/g,'\n\n').trim();
function pieces(x){const n=Math.ceil(x.length/PIECE),size=x.length/n,out=[];let a=0;
 for(let i=1;i<n;i++){const to=Math.round(size*i),w=x.slice(to-3000,to+3000),mid=[...w.matchAll(/\n\n/g),...w.matchAll(/\n/g),...w.matchAll(/[.!?] /g)].map(m=>[m.index+m[0].length,m[0]==='\n\n'?0:m[0]==='\n'?1500:2500]).sort((p,q)=>Math.abs(p[0]-3000)+p[1]-Math.abs(q[0]-3000)-q[1])[0],b=mid?to-3000+mid[0]:to;out.push(x.slice(a,b).trim());a=b}
 return[...out,x.slice(a).trim()]}
function addText(t,req,x){const l=pieces(x),now=Date.now(),id='n'+now,auto=t?undefined:true;t=t||x.split('\n').find(s=>s.trim().length>3)?.trim().slice(0,30)||x.slice(0,30);
 S().mats.unshift(...l.map((body,i)=>({id:l.length>1?`${id}p${i+1}`:id,book:l.length>1?id:undefined,k:'txt',at:now+l.length-i,st:'wait',ask:i<3?1:undefined,t:l.length>1?`${t} (${i+1}/${l.length})`:t,auto,fit:auto&&l.length>1?['',` (${i+1}/${l.length})`]:undefined,req:req||undefined,w:'붙여 넣은 글',text:body})));return l.length}

// ── 글자 확인 ── Claude가 확신하지 못한 곳(job.ask)만 보여 준다
const doubts=(m,l)=>`<p class="s">Claude가 사진과 대조해 바로잡았고, 확실하지 않은 ${l.length}곳만 남겼어요. 맞으면 그대로 두세요.</p><form data-f="check" data-k="${esc(m.id)}">${l.map((d,n)=>{const u=esc(m.pages?.[d.i]?.u),img=n&&l[n-1].i===d.i?'':`<a href="${u}" target="_blank" rel="noopener"><img class="page" src="${u}" alt="${d.i+1}번째 사진" loading="lazy"></a>`;
 return`<section class="sec">${img}${d.all?`<label class="f" for="d${n}">${d.i+1}번째 사진의 글 <span class="s">${esc(d.why)}</span><textarea id="d${n}" rows="12" maxlength="20000">${esc(d.q)}</textarea></label>`
 :`<p class="ctx pre" style="margin-top:12px">${esc(d.pre)}<mark>${esc(d.q)}</mark>${esc(d.post)}</p><label class="f" for="d${n}">${esc(d.why||'확실하지 않아요')}<input id="d${n}" maxlength="500" value="${esc(d.q)}"></label>`}</section>`}).join('')}<div class="acts"><button class="btn y">확인 마치고 노트 만들기</button></div></form>`;
// 노트까지 끝난 책 사진은 주소를 빼서 줄을 가볍게 한다. 다시 맡길 때는 새 주소를 받는다
const slim=done=>{for(const m of S().mats)if(m.k==='pic'&&done(m)&&m.pages?.some(p=>p.u))m.pages=m.pages.map(({p})=>({p}))};
return{WHOLE,LONG,tidyText,addText,room,begin,sending,rest,enough,upBox,upSay,readN,partsOf,cutSheet,cutEdit,cutDone,doubts,slim};
};
