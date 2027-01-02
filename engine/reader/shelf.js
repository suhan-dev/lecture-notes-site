/* 내 교재: 과목마다 PDF를 몇 권이든 꽂아 둔다. 목록(과목과 이름)은 localStorage의 rd-shelf-… 한 권에 하나씩이고, keep.js가 계정을 따라 옮긴다.
   PDF는 store.js가 맡는다: 주인은 계정에도 두고, 초대한 사람의 것은 이 브라우저에만 둔다.
   [data-books="학기/과목"]인 <ul>마다 그 과목의 책과 "PDF 올리기"를 그린다. 이름이 정해진 교재(course.json "textbooks")는 [data-b]로 이미 들어 있다 */
import * as store from './store.js';
const el=(t,a={},...c)=>{const e=document.createElement(t);for(const[k,v]of Object.entries(a))v!=null&&v!==false&&e.setAttribute(k,v===true?'':v);e.append(...c.filter(x=>x!=null));return e};
const ACCOUNT=document.documentElement.dataset.account=='1';let who;
/** 누구인지: 주인이면 앞말이 없고, 다른 계정은 앞말(tag)을 붙여 같은 브라우저를 쓰는 사람끼리 섞이지 않게 한다 */
export const me=()=>who??=fetch('/api/me',{headers:{Accept:'application/json'}}).then(r=>r.ok?r.json():{},()=>({})).then(m=>({owner:!!m.owner,account:!!m.owner&&ACCOUNT,pre:m.owner?'':(m.tag||'x')+'-'}));
const KEY='rd-shelf-',get=k=>{try{return JSON.parse(localStorage.getItem(k))}catch{return null}};
const ID=/^my-[a-z0-9]{4,20}$/;
/** 이 계정의 책: [{id, c: 과목, name, at}] */
export const mine=w=>Object.keys(localStorage).flatMap(k=>{const id=k.startsWith(KEY+w.pre)?k.slice((KEY+w.pre).length):'';if(!ID.test(id))return[];const x=get(k);return x&&!x.gone?[{id,...x}]:[]}).sort((a,b)=>a.at-b.at);
export const entry=(w,id)=>mine(w).find(x=>x.id==id);
export const put=(w,{id,...x})=>localStorage.setItem(KEY+w.pre+id,JSON.stringify(x));
/** 지운 책은 표시를 남긴다. 그래야 다른 기기에서도 사라진다 */
export function forget(w,id){localStorage.setItem(KEY+w.pre+id,JSON.stringify({gone:1}));for(const k of['rd-','rdm-'])localStorage.removeItem(k+w.pre+id);for(const k of['rdv-','rdx-'])localStorage.removeItem(k+w.pre+id)}
const mb=n=>n>=1e9?(n/2**30).toFixed(1)+' GB':Math.max(.1,n/1048576).toFixed(n<1e7?1:0)+' MB';

const uls=[...document.querySelectorAll('[data-books]')],busy=new Map();
const url=id=>`/books/read/?b=${id}`;
/* 파일 이름에서 책 이름을 만든다. 숫자뿐이면 PDF에 적힌 제목을 쓴다 */
const title=(f,t)=>{const s=f.name.replace(/\.pdf$/i,'').normalize('NFC').replace(/_+/g,' ').replace(/\s+/g,' ').trim();return(/[A-Za-z가-힣]{2}/.test(s)||!t?.trim()?s||'교재':t.trim()).slice(0,120)};
async function add(ul,files){const w=await me(),c=ul.dataset.books,say=t=>{const o=ul.querySelector('.say')||ul.appendChild(el('li',{class:'say',role:'status'}));o.textContent=t;o.hidden=!t};say('');
  for(const f of files){const id='my-'+Date.now().toString(36)+Math.random().toString(36).slice(2,5),b=w.pre+id,x={id,c,name:title(f),at:Date.now()},tick=t=>{busy.set(id,{...x,t});draw(w)};tick('저장하고 있습니다');
    try{if(new TextDecoder().decode(await f.slice(0,1024).arrayBuffer()).indexOf('%PDF')<0)throw Object.assign(new Error,{name:'InvalidPDFException'});
      const{openPdf}=await import('./doc.js'),d=await openPdf(f),pages=d.numPages,info=await d.getMetadata().catch(()=>null);d.loadingTask.destroy();x.name=title(f,info?.info?.Title);
      let m=await store.save(b,f,v=>tick(`저장 ${Math.floor(v*100)}%`));m=await store.setPages(b,m,pages)||m;put(w,x);busy.delete(id);await draw(w);
      if(w.account)await send(w,id,m);else say('이 브라우저에만 저장했습니다. 사이트로 올라가지 않습니다.')}
    catch(e){console.warn(e);busy.delete(id);await store.drop(b).catch(()=>{});draw(w);say(`${f.name}: `+(e.name=='QuotaExceededError'?'이 기기에 저장할 자리가 모자랍니다.':e.name=='PasswordException'?'암호가 걸린 PDF는 열 수 없습니다.':e.name=='InvalidPDFException'?'PDF가 아니거나 깨진 파일입니다.':'저장하지 못했습니다. 비공개(시크릿) 창이라면 보통 창에서 해 주세요.'))}}}
/* 주인의 책을 계정에 올린다. 끊기면 다음에 이 화면이나 뷰어를 열 때 다시 한다 */
async function send(w,id,m){const b=w.pre+id,x=entry(w,id);if(!x||busy.has(id))return;const tick=v=>{busy.set(id,{...x,t:`계정에 저장 ${Math.floor(v*100)}%`,open:true});draw(w)};tick(0);
  try{await store.send(b,m,tick)}catch(e){console.warn(e);if(e.full)await store.note(b,m.at,{full:1}).catch(()=>{})}busy.delete(id);cloud=null;draw(w)}
let cloud,turn=0;
async function draw(w){const t=++turn,list=mine(w);if(w.account)cloud??=store.all();const far=Object.fromEntries(((await cloud)?.files||[]).map(f=>[f.id,f])),here={};
  await Promise.all([...list.map(x=>x.id),...[...document.querySelectorAll('[data-b]')].map(e=>e.dataset.b)].map(async id=>{here[id]=await store.info(w.pre+id).catch(()=>null)}));if(t!=turn)return;
  const state=id=>{const m=here[id]||far[id];return!m?(w.account?'PDF 없음':'이 기기에 없음'):here[id]?.full?'이 기기에만':mb(m.size)};
  if(list.length||busy.size)document.querySelector('.hello')?.remove();for(const ul of uls){ul.querySelectorAll('.my').forEach(x=>x.remove());const end=ul.querySelector('.add');
    for(const li of ul.querySelectorAll('[data-b]')){const m=here[li.dataset.b]||far[li.dataset.b];li.querySelector('.m').textContent=m?mb(m.size):'PDF 올리기'}
    for(const x of list.filter(x=>x.c==ul.dataset.books&&!busy.has(x.id)))end.before(el('li',{class:'my'},el('a',{href:url(x.id),title:x.name},el('span',{class:'t'},x.name),el('span',{class:'m'},state(x.id)))));
    for(const[id,x]of busy)if(x.c==ul.dataset.books)end.before(el('li',{class:'my busy'},el(x.open?'a':'span',{class:'on',href:x.open?url(id):null},el('span',{class:'t'},x.name),el('span',{class:'m',role:'status'},x.t))))}
  const sum=document.querySelector('#sum');if(sum){const L=Object.values(here).filter(Boolean),n=L.reduce((a,m)=>a+m.size,0),C=await cloud;sum.textContent=(w.account&&C?C.files.length?`계정에 ${C.files.length}권, ${mb(C.used)}. 모두 합쳐 ${mb(C.most)}까지 저장할 수 있습니다.`:`계정에 ${mb(C.most)}까지 저장할 수 있습니다.`:L.length?`이 브라우저에 ${L.length}권, ${mb(n)}`:'')}
  document.body.classList.toggle('nobook',!list.length&&!Object.values(here).some(Boolean)&&!Object.keys(far).length&&!busy.size);document.body.classList.toggle('guest',!w.account)}
/* 아직 교재를 넣지 않은 초대한 사람에게 첫 화면에서 한 줄로 알린다 */
function hello(w){const th=document.querySelector('body.home:not(.books,.past) .th');if(!th||w.account||!document.body.classList.contains('nobook')||localStorage.getItem('reader-hello'))return;
  const b=el('button',{type:'button'},'닫기'),p=el('p',{class:'hello'},'가지고 있는 교재 PDF를 과목에 올려 두면 여기서 바로 읽을 수 있습니다. ',el('a',{href:'/books/#how'},'사용법 보기'),b);b.onclick=()=>{localStorage.setItem('reader-hello','1');p.remove()};th.after(p)}
if(uls.length)me().then(async w=>{
  for(const ul of uls){const i=el('input',{type:'file',accept:'application/pdf,.pdf',multiple:true,tabindex:'-1','aria-hidden':'true'}),b=el('button',{type:'button'},ul.querySelector('li')?'다른 PDF 올리기':'PDF 올리기');b.onclick=()=>i.click();i.onchange=()=>{const f=[...i.files];i.value='';if(f.length)add(ul,f)};b.setAttribute('aria-label',`${ul.dataset.name} 교재 PDF 올리기`);ul.append(el('li',{class:'add'},b,i))}
  addEventListener('keep:moved',e=>{e.preventDefault();draw(w)});addEventListener('storage',e=>{if(e.key?.startsWith(KEY))draw(w)});addEventListener('pageshow',e=>{if(e.persisted){cloud=null;draw(w)}});
  await draw(w);hello(w);
  // 지난번에 다 올리지 못한 책
  if(w.account){const C=await cloud;if(C)for(const x of mine(w)){const m=await store.info(x.id).catch(()=>null);if(m&&!m.up&&!m.full&&m.pages&&!C.files.some(f=>f.id==x.id))await send(w,x.id,m)}}});
