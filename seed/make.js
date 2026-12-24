// 기존 문제와 자료를 entries 줄로 바꾼다. 결과에는 개인 내용이 있으니 저장소에 올리지 않는다
const fs=require('fs');const {MATS,QS}=new Function(fs.readFileSync(process.argv[2],'utf8')+';return{MATS,QS}')();
const rows=[...MATS.map((m,i)=>['mat:'+m.id,{...m,at:3-i}]),...Object.entries(QS).map(([k,q])=>['quiz:'+k,q])];
fs.writeFileSync(process.argv[3],JSON.stringify(rows.map(([id,v])=>({id,v}))));console.log(rows.length);
