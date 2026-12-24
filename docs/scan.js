// 사진 찍어 글자 넣기 담당
// 다른 화면으로 옮기려면 글 칸(textarea)에 data-scan을 붙이고, 그 아래에 scanBox()를 넣은 뒤 showScans()를 부르면 된다. 한 화면에 하나만 둔다
// S, store: 지금 상태와 저장소를 돌려주는 함수. addSheet(k): 담기 창을 다시 그린다
const makeScan=({S,store,$,sheet,esc,toast,save,addSheet})=>{
let camOff=!Camera.can();
// 찍기와 고르기 단추. to: photo 책 사진으로 담기, scan 글 칸에 넣기
const picks=(to,t)=>`<div class="shoot">${camOff?`<label class="btn q">카메라로 한 장씩 찍기<input type="file" data-to="${to}" accept="image/*" capture="environment"></label>`:`<button type="button" class="btn q" data-a="shoot" data-v="${to}">${t}</button>`}<label class="btn q">사진 고르기<input type="file" id="${to}" data-to="${to}" accept="image/*" multiple></label></div>`;
const camera=(left,add,back,end)=>Camera.open({left,shot:add,drop:back,end(e){if(e)camOff=true;end();if(e)toast(e.name==='NotAllowedError'?'카메라 권한이 꺼져 있어요. 휴대폰 카메라로 한 장씩 찍을 수 있어요':'앱에서 카메라를 켜지 못했어요. 휴대폰 카메라로 한 장씩 찍을 수 있어요')}});

// ── 찍어서 글 넣기 ── 사진을 올리면 집 PC가 읽고, 담기 창의 글 칸 끝에 이어 붙인다. 창을 닫아도 읽은 글은 기다린다
const SCAN=10;
let up=null; // 올리는 중이거나 올리지 못한 사진 {l,i,bad}
const scanJob=x=>{const j=S().jobs[x.id];return j?.n===x.ask?j:null};
const scanS=x=>{const s=scanJob(x)?.s;return s==='check'?'ok':s==='fail'?'fail':'wait'};
const scanSay=x=>{const j=scanJob(x),s=scanS(x);return s==='ok'?'다 읽었어요':s==='fail'?j.why||'읽지 못했어요.':j?.s==='read'?'집 PC가 읽고 있어요':j?.s==='tidy'?'Claude가 사진과 대조해 다듬고 있어요. 잠깐이면 돼요':j?.why?j.why:Date.now()-x.at>9e4?'집 PC가 꺼져 있는 것 같아요. 켜지면 읽어 둘게요. 이 창은 닫아도 됩니다.':'집 PC에 보냈어요. 곧 읽기 시작해요.'};
const scanList=()=>(up?`<div class="scan row"><p class="g">${up.bad?'사진을 올리지 못했어요. 연결을 확인해 주세요.':`사진 올리는 중 ${up.i}/${up.l.length}`}</p>${up.bad?'<button type="button" class="lk" data-a="scanup">다시 올리기</button>':''}</div>`:'')
 +S().scans.map(x=>`<div class="scan row"><p class="g"><b>사진 ${x.pages.length}장</b> ${esc(scanSay(x))}</p><button type="button" class="lk" data-a="unscan" data-v="${esc(x.id)}">빼기</button></div>`).join('');
const dropScan=x=>{S().scans=S().scans.filter(y=>y.id!==x.id);store()?.dropPages(x.pages.map(p=>p.p)).catch(()=>{})};
// 담기 창의 글이 열려 있을 때만 옮긴다. 찍은 순서가 섞이지 않게, 앞의 것이 남아 있으면 기다린다
function showScans(){const box=$('#scans'),t=$('[data-scan]');if(!box||!t||!S())return;let got=0,rough=false,gap=false;
 for(const x of [...S().scans]){const s=scanS(x);if(s==='fail')continue;if(s!=='ok')break;
  const j=scanJob(x),b=[t.value.trimEnd(),...j.pages.map(p=>p.trim())].filter(Boolean).join('\n\n');
  if(b.length>50000){toast('글 칸이 꽉 찼어요. 지금 글을 먼저 담으면 이어서 넣어 드려요');break}
  t.value=S().draft[t.id]=b;S().draft.shot=true;dropScan(x);got+=x.pages.length;rough||=j.rough;gap||=j.pages.some(p=>p.includes('…'))}
 const h=scanList();if(box.innerHTML!==h)box.innerHTML=h;
 if(got){save();toast(rough?'다듬지 못해 읽은 글을 그대로 넣었어요. 틀린 글자가 있을 수 있어요':gap?'글을 다듬어 넣었어요. 읽지 못한 곳은 …로 남겼어요':`사진 ${got}장의 글을 다듬어 넣었어요`)}}
// 앞서 올리지 못한 사진이 있으면 함께 보낸다
async function sendScan(l=[]){if(up){if(!up.bad)return;l=[...up.l,...l]}if(!l.length)return;const id='s'+Date.now();up={l,i:1};showScans();
 try{const pages=await store().putPages(id,l.map((b,i)=>()=>{up.i=i+1;showScans();return b.small?b.b:Intake.shrink(b)}));
  up=null;S().scans.push({id,scan:true,at:Date.now(),k:'pic',ask:1,st:'wait',t:'찍은 글',pages});save()}catch{up={l,i:0,bad:true}}
 showScans()}
// 읽는 동안에는 결과를 자주 확인한다. 3분이 지나면 평소처럼 1분마다 본다
setInterval(()=>{if(S()&&$('#scans')&&sheet.open&&S().scans.some(x=>scanS(x)==='wait')){showScans();if(S().scans.some(x=>Date.now()-x.at<18e4))store()?.refresh()}},4000);
// 카메라로 찍어 바로 보낸다
function shootScan(){if(up&&!up.bad)return toast('앞서 찍은 사진을 올리는 중이에요');const l=[],k=$('#sheet form').dataset.k;
 camera(SCAN,b=>{l.push({b,small:true,u:URL.createObjectURL(b)});return l.at(-1).u},()=>{URL.revokeObjectURL(l.pop().u);return l.at(-1)?.u},()=>{l.forEach(x=>URL.revokeObjectURL(x.u));addSheet(k);sendScan(l)})}
function pickScan(l){if(up&&!up.bad)return toast('앞서 고른 사진을 올리는 중이에요');sendScan(l.slice(0,SCAN));if(l.length>SCAN)toast(`한 번에 ${SCAN}장까지 읽어요. 나머지는 이어서 골라 주세요`)}
const scanBox=()=>`${picks('scan','찍어서 글 넣기')}<div id="scans" role="status">${scanList()}</div>`;
const scanWait=()=>!!up||S().scans.some(x=>scanS(x)==='wait');
const scanCard=()=>S().scans.length?`<section class="card row" style="margin-top:14px"><div class="g"><h3>찍은 글 ${S().scans.reduce((n,x)=>n+x.pages.length,0)}장</h3><p class="s">${esc(scanSay(S().scans.find(x=>scanS(x)!=='wait')||S().scans[0]))}</p></div><button class="lk" data-a="add" data-v="txt">이어서 담기</button></section>`:'';
return{picks,camera,sendScan,shootScan,pickScan,dropScan,showScans,scanBox,scanWait,scanCard,scanS};
};
