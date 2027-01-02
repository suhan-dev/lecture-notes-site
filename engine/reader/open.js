/* /books/read/?b=<책>: 색인이 없는 PDF를 여는 쪽. 무슨 책인지, 누가 보는지 알아낸 뒤 뷰어를 시작한다 */
import{me,entry,put,forget}from'./shelf.js';
const id=new URLSearchParams(location.search).get('b')||'',known=Object.hasOwn(window.SHELF,id)?window.SHELF[id]:null,w=await me();
if(known?.own&&w.owner)location.replace(`/me/books/${id}/`);
else{let x=known||entry(w,id);
  // 다른 기기에서 방금 넣은 책이면 계정에서 목록이 오기를 잠깐 기다린다
  if(!x)x=await new Promise(ok=>{const t=setTimeout(()=>ok(null),4000);addEventListener('keep:moved',()=>{const y=entry(w,id);if(y){clearTimeout(t);ok(y)}})});
  if(!x){const p=document.querySelector('#pick'),d=document.createElement('div');d.innerHTML='<h1>목록에 없는 교재입니다</h1><p>지웠거나, 다른 계정에서 넣은 교재입니다.</p><a class="big" href="/books/">내 교재 보기</a>';p.replaceChildren(d);p.hidden=false}
  else{document.title=x.name;const own=!known;
    window.BOOK={plain:true,id:w.pre+id,name:x.name,full:x.full,account:w.account,own,off:0,pages:0,start:1,sheet:[612,792],crop:[0,1],toc:[],eds:[],terms:[],
      rename:name=>put(w,{...entry(w,id),name}),forget:async()=>{forget(w,id);await new Promise(r=>setTimeout(r,50))}};
    await import('./reader.js')}}
