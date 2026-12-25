// 자료 담기 담당. 유튜브 주소 읽기, 책 사진 줄이기, 다른 앱에서 공유받은 것 꺼내기
const Intake=(()=>{
const MAX=40; // 노트 하나에 담는 사진 수. sw.js의 숫자도 함께 바꾼다
const vid=s=>/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:[^\s#]*&)?v=|shorts\/|live\/|embed\/))([\w-]{11})(?![\w-])/.exec(String(s||''))?.[1]||null;
// 글자 인식은 긴 변 1600이면 충분하다. 나중에 눈으로 대조할 것까지 생각해 2000으로 줄인다
async function shrink(file){
 const b=await createImageBitmap(file),r=Math.min(1,2000/Math.max(b.width,b.height)),c=document.createElement('canvas');
 c.width=Math.round(b.width*r);c.height=Math.round(b.height*r);const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.drawImage(b,0,0,c.width,c.height);b.close();
 return new Promise((ok,no)=>c.toBlob(x=>x?ok(x):no(new Error('사진을 읽지 못했어요')),'image/jpeg',.85))}
// sw.js가 받아 둔 공유 내용을 한 번만 꺼낸다
async function shared(){
 if(!('caches'in self))return null;
 const c=await caches.open('oneulchi-share'),m=await c.match('meta');if(!m)return null;
 const {text,n}=await m.json(),files=[];
 for(let i=0;i<n;i++){const r=await c.match('photo-'+i);if(r)files.push(await r.blob())}
 for(const k of await c.keys())await c.delete(k);
 return{text,files}}
return{MAX,vid,shrink,shared};
})();
