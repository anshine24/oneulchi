// 운동 영상을 앱 안에서 본다. 유튜브의 공식 삽입 재생기를 하나만 띄워 두고 시점만 옮겨서, 동작마다 새로 열지 않는다
const makePlayer=({box,esc,mmss})=>{
const YT='https://www.youtube.com';let fr=null,vid='',cur=null,inside=false,timer=0;
const post=o=>fr?.contentWindow?.postMessage(JSON.stringify(o),YT);
const cmd=(func,...args)=>post({event:'command',func,args});
// 재생 위치를 받아 동작이 끝나면 처음으로 돌린다. 광고 중이거나 직접 다른 곳으로 옮겼으면 건드리지 않는다
addEventListener('message',e=>{if(e.origin!==YT||!fr||e.source!==fr.contentWindow)return;clearInterval(timer);
 let t;try{t=JSON.parse(e.data).info?.currentTime}catch{return}
 if(typeof t!=='number'||!cur?.end)return;
 if(t>=cur.sec-1&&t<cur.end)inside=true;else if(inside&&t>=cur.end&&t<cur.end+3){inside=false;cmd('seekTo',cur.sec,true)}else inside=false});
const bar=()=>{box.querySelector('p').innerHTML=`<b>${esc(cur.name)}</b> ${mmss(cur.sec)}${cur.end?' 구간 반복':''}`;box.querySelector('a').href=`https://youtu.be/${encodeURIComponent(vid)}?t=${cur.sec}`};
return{
 play(id,sec,end,name){cur={sec:+sec||0,end:+end||0,name};inside=false;
  if(id!==vid||!fr){vid=id;clearInterval(timer);
   box.innerHTML=`<div class="fr"></div><div class="row"><p class="s g"></p><a class="lk" target="_blank" rel="noopener">유튜브</a><button class="lk" data-a="vclose">닫기</button></div>`;
   fr=document.createElement('iframe');fr.title='운동 영상';fr.allow='autoplay; encrypted-media; fullscreen; picture-in-picture';fr.allowFullscreen=true;fr.referrerPolicy='strict-origin-when-cross-origin';
   fr.src=`${YT}/embed/${encodeURIComponent(id)}?enablejsapi=1&playsinline=1&rel=0&autoplay=1&start=${cur.sec}&origin=${encodeURIComponent(location.origin)}`;
   fr.onload=()=>{let n=0;clearInterval(timer);timer=setInterval(()=>{post({event:'listening',id:'player'});if(++n>40)clearInterval(timer)},250)};
   box.firstChild.append(fr)}
  else{cmd('seekTo',cur.sec,true);cmd('playVideo')}
  bar();box.hidden=false},
 // 다른 화면으로 가면 멈추고 감춘다. 재생기는 남겨 두어 돌아와도 광고가 다시 나오지 않는다
 show(on){if(!cur)return;if(!on&&!box.hidden)cmd('pauseVideo');box.hidden=!on},
 close(){cmd('pauseVideo');box.hidden=true;cur=null}
}};
