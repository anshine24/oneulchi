// 메모의 글에 하이라이트 치기 담당. 하이라이트는 글 안의 자리 [시작, 끝]을 순서대로 적은 목록이다
const Mark=(()=>{
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
// 글이 다른 기기에서 바뀌었어도 벗어난 자리는 쓰지 않는다
const ok=(x,h)=>(h||[]).filter(([a,b])=>a>=0&&a<b&&b<=x.length);
const texts=(x,h)=>ok(x,h).map(([a,b])=>x.slice(a,b).replace(/\s+/g,' '));
// 겹치거나 빈칸만 사이에 둔 것은 하나로 잇는다
function add(x,h,r){const o=[];
 for(const [a,b] of [...ok(x,h),r].sort((p,q)=>p[0]-q[0])){const l=o.at(-1);if(l&&(a<=l[1]||!x.slice(l[1],a).trim()))l[1]=Math.max(l[1],b);else o.push([a,b])}
 return o}
const at=(h,i)=>h.findIndex(([a,b])=>i>=a&&i<b);
// 글을 고치면 같은 문구가 있는 곳 가운데 원래 자리와 가장 가까운 곳으로 옮긴다. 문구가 없어졌으면 뺀다
function move(from,to,h){let o=[];
 for(const [a,b] of ok(from,h)){const t=from.slice(a,b);let best=-1;for(let i=to.indexOf(t);i>=0;i=to.indexOf(t,i+1))if(best<0||Math.abs(i-a)<Math.abs(best-a))best=i;
  if(best>=0)o=add(to,o,[best,best+t.length])}
 return o}
const html=(x,h)=>{let i=0,s='';for(const [a,b] of ok(x,h)){s+=esc(x.slice(i,a))+`<mark>${esc(x.slice(a,b))}</mark>`;i=b}return s+esc(x.slice(i))};
// 낱말마다 누를 수 있게 나눈다. from은 먼저 누른 말의 자리
const pick=(x,h,from)=>{h=ok(x,h);let s='';
 for(const m of x.matchAll(/\S+|\s+/g)){const i=m.index,on=at(h,i)>=0;
  s+=m[0].trim()?`<span role="button" tabindex="0" class="${on?'on':''}${i===from?' from':''}" aria-pressed="${on}" data-a="hw" data-v="${i}">${esc(m[0])}</span>`:on?`<span class="on">${esc(m[0])}</span>`:esc(m[0])}
 return s};
return{texts,add,at,move,html,pick,ok};
})();
