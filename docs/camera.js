// 책 사진 찍기 담당. 화면을 닫지 않고 여러 쪽을 이어서 찍는다. 찍은 것은 바로 넘겨서, 도중에 닫혀도 남는다
const Camera=(()=>{
const el=document.createElement('dialog');el.id='cam';el.setAttribute('aria-label','책 쪽 찍기');document.body.append(el);
const q=s=>el.querySelector(s);
let stream=null,opt=null,n=0,busy=false,still=null;
const can=()=>!!navigator.mediaDevices?.getUserMedia;
const stop=()=>{stream?.getTracks().forEach(t=>t.stop());stream=null;still=null};
const say=t=>{const p=q('.say');if(p)p.textContent=t};
const count=()=>{q('[data-c=done]').textContent=n?`완료 ${n}장`:'닫기';q('[data-c=drop]').hidden=!n;if(!n)q('img').hidden=true};
// opt: left 더 찍을 수 있는 장수, shot(사진) 한 장마다, drop() 방금 것 빼기, end(오류) 닫힐 때 한 번
async function open(o){
 if(opt)return;opt=o;n=0;busy=false;
 el.innerHTML=`<video autoplay playsinline muted></video><p class="say" role="status">카메라를 켜고 있어요</p>
 <div class="bar2"><span><img alt="방금 찍은 사진" hidden><button data-c="drop" hidden>방금 것 빼기</button></span><button class="shut" data-c="shot" aria-label="찍기" disabled></button><button data-c="done">닫기</button></div>`;
 el.showModal();
 let s;try{s=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:2560},height:{ideal:1920}}})}catch(e){return finish(e)}
 if(opt!==o)return s.getTracks().forEach(t=>t.stop()); // 켜지는 사이에 닫았다
 stream=s;const t=s.getVideoTracks()[0],v=q('video');
 t.addEventListener('ended',()=>{if(stream===s)finish()});
 if(t.getCapabilities?.().focusMode?.includes('continuous'))t.applyConstraints({advanced:[{focusMode:'continuous'}]}).catch(()=>{});
 if('ImageCapture'in window)try{still=new ImageCapture(t)}catch{}
 v.onloadeddata=()=>{if(stream!==s)return;q('.shut').disabled=false;say('한 쪽이 화면에 꽉 차게 맞추고 눌러 주세요')};v.srcObject=s;v.play?.().catch(()=>{})}
// 사진 찍기가 되면 그것을 쓰고, 안 되거나 4초를 넘기면 그때부터는 화면에 보이는 장면을 쓴다
async function grab(){
 if(still){let tm;try{const b=await Promise.race([still.takePhoto(),new Promise((_,no)=>tm=setTimeout(()=>no(new Error('timeout')),4000))]);return await Intake.shrink(b)}catch{still=null}finally{clearTimeout(tm)}}
 const v=q('video'),r=Math.min(1,2000/Math.max(v.videoWidth,v.videoHeight)),c=document.createElement('canvas');c.width=Math.round(v.videoWidth*r);c.height=Math.round(v.videoHeight*r);c.getContext('2d').drawImage(v,0,0,c.width,c.height);
 return new Promise((ok,no)=>c.toBlob(x=>x?ok(x):no(new Error('blob')),'image/jpeg',.85))}
async function shot(){
 if(busy||!stream||n>=opt.left)return;busy=true;const o=opt,b=q('.shut');b.disabled=true;el.classList.add('snap');say('찍는 중이에요. 잠깐 그대로 들고 있어 주세요');
 try{const x=await grab();if(opt!==o)return;const u=o.shot(x);n++;const i=q('img');i.src=u;i.hidden=false;count();
  say(n>=o.left?'담을 수 있는 만큼 다 찍었어요':`${n}장 찍었어요. 다음 쪽으로 넘겨 주세요`)}
 catch{if(opt===o)say('찍지 못했어요. 한 번 더 눌러 주세요')}
 finally{if(opt===o){busy=false;el.classList.remove('snap');b.disabled=n>=o.left}}}
function drop(){if(busy||!n)return;const u=opt.drop();n--;const i=q('img');if(u&&n){i.src=u}else i.hidden=true;count();q('.shut').disabled=false;say('방금 사진을 뺐어요. 다시 찍어 주세요')}
function finish(e){const o=opt;if(!o)return;opt=null;stop();el.classList.remove('snap');if(el.open)el.close();el.innerHTML='';o.end(e)}
el.addEventListener('click',e=>{const c=e.target.closest('[data-c]')?.dataset.c;if(c==='shot')shot();else if(c==='drop')drop();else if(c==='done')finish()});
el.addEventListener('close',()=>{if(!el.open)finish()});
addEventListener('hashchange',()=>finish());
// 다른 앱으로 넘어가면 카메라를 놓아준다. 찍은 사진은 담기 창에 남는다
document.addEventListener('visibilitychange',()=>{if(document.hidden&&stream)finish()});
return{can,open};
})();
