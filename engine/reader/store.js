/* 교재 PDF를 이 기기의 브라우저(IndexedDB)에 두고, 주인이면 내 계정(/api/book)에도 둔다. 초대한 사람의 PDF는 그 브라우저를 떠나지 않는다: 그때는 아래 "계정"의 함수를 부르지 않는다. 한 기기에서 고르면 같은 계정의 다른 기기에서 바로 열린다.
   큰 파일도 휴대폰에서 열리도록 512 KB씩 나눠 담고, 읽을 때도 필요한 조각만 꺼낸다. 이 기기에 아직 없는 조각은 계정에서 받아 담는다.
   m.up은 계정에 있는 사본의 이름이다. 없으면 이 기기에만 있는 파일이다. */
const CH=512*1024,API='/api/book'; let db;
const open=()=>db??=new Promise((ok,no)=>{const r=indexedDB.open('reader',1);r.onupgradeneeded=()=>{r.result.createObjectStore('meta');r.result.createObjectStore('data')};r.onsuccess=()=>ok(r.result);r.onerror=()=>{db=null;no(r.error)};r.onblocked=()=>no(new Error('blocked'))});
const req=r=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
const tx=async(s,m,f)=>{const t=(await open()).transaction(s,m);const p=new Promise((ok,no)=>{t.oncomplete=()=>ok();t.onerror=t.onabort=()=>no(t.error||new Error('abort'))});p.catch(()=>{});const v=await f(t);await p;return v};
const key=(id,i)=>id+'/'+String(i).padStart(6,'0'),each=async(todo,k,f)=>{todo=[...todo];await Promise.all(Array.from({length:k},async()=>{while(todo.length)await f(todo.shift())}))};
export const info=id=>tx(['meta'],'readonly',t=>req(t.objectStore('meta').get(id)));
export const drop=id=>tx(['meta','data'],'readwrite',t=>{t.objectStore('meta').delete(id);t.objectStore('data').delete(IDBKeyRange.bound(id+'/',id+'/\uffff'))});
const keep=()=>{navigator.storage?.persist?.().catch(()=>{})};
export async function save(id,file,tick){await drop(id);const n=Math.ceil(file.size/CH);
  for(let i=0;i<n;i++){const b=await file.slice(i*CH,(i+1)*CH).arrayBuffer();await tx(['data'],'readwrite',t=>{t.objectStore('data').put(b,key(id,i))});tick?.((i+1)/n)}
  const m={name:file.name,size:file.size,n,ch:CH,at:Date.now()};await tx(['meta'],'readwrite',t=>{t.objectStore('meta').put(m,id)});keep();return m}
export const note=(id,at,more)=>tx(['meta'],'readwrite',async t=>{const s=t.objectStore('meta'),m=await req(s.get(id));if(!m||m.at!==at)return null;Object.assign(m,more);s.put(m,id);return m});
export const setPages=(id,m,pages)=>note(id,m.at,{pages});
export async function read(id,m,a,b){const i0=Math.floor(a/m.ch),i1=Math.floor((b-1)/m.ch);const out=new Uint8Array(b-a);
  const parts=await tx(['data'],'readonly',t=>Promise.all(Array.from({length:i1-i0+1},(_,k)=>req(t.objectStore('data').get(key(id,i0+k)))))).catch(e=>{if(m.up)return Array(i1-i0+1).fill();throw e}); // 담아 둘 수 없는 창(시크릿)에서는 그때그때 받는다
  await Promise.all(parts.map(async(p,k)=>{const i=i0+k;p??=await piece(id,m,i);const s=i*m.ch,u=new Uint8Array(p),x=Math.max(a,s),y=Math.min(b,s+u.length);out.set(u.subarray(x-s,y-s),x-a)}));return out}

/* ── 계정 ── */
const url=(id,q={})=>API+'?'+new URLSearchParams({id,...q});
const text=b=>new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(r.result.slice(r.result.indexOf(',')+1));r.onerror=()=>no(r.error);r.readAsDataURL(new Blob([b]))});
const bytes=s=>{const t=atob(s),u=new Uint8Array(t.length);for(let i=0;i<t.length;i++)u[i]=t.charCodeAt(i);return u.buffer};
/** 계정에 있는 모든 책: {files: [{id, name, size, pages, at}], used, most(바이트)} */
export async function all(){try{const r=await fetch(API,{headers:{Accept:'application/json'}});if(r.ok)return await r.json()}catch{}}
/** 계정에 있는 사본. 없으면 null, 물어볼 수 없으면(연결이 없거나 로그인이 풀렸으면) undefined */
export async function remote(id){try{const r=await fetch(url(id),{headers:{Accept:'application/json'}});if(!r.ok)return;const{file}=await r.json();return file??null}catch{}}
const going=new Map();
function piece(id,m,i){if(!m.up)return Promise.reject(new Error('조각이 없다'));const k=m.up+i;let p=going.get(k);
  if(!p){p=(async()=>{let r;for(let t=0;;t++){try{r=await fetch(url(id,{up:m.up,i}));if(r.ok||r.status<500)break}catch(e){if(t>1)throw e}if(t>1)break;await new Promise(f=>setTimeout(f,800*(t+1)))}
      if(!r.ok)throw new Error('계정에서 받지 못했다 '+r.status);const b=bytes(await r.text());if(b.byteLength!==Math.min(m.ch,m.size-i*m.ch))throw new Error('조각의 길이가 다르다');
      // 담아 두지 못해도(자리 부족) 읽기는 된다
      await tx(['meta','data'],'readwrite',async t=>{const n=await req(t.objectStore('meta').get(id));if(n?.up===m.up)t.objectStore('data').put(b,key(id,i))}).catch(()=>{});return b})().finally(()=>going.delete(k));going.set(k,p)}return p}
/** 계정의 사본을 이 기기에서 쓰기 시작한다. 조각은 읽을 때와 fill()이 받는다 */
export async function adopt(id,r){const m={name:r.name,size:r.size,n:r.n,ch:r.ch,pages:r.pages,up:r.up,at:Date.now()};try{await drop(id);await tx(['meta'],'readwrite',t=>{t.objectStore('meta').put(m,id)});keep()}catch(e){console.warn(e)}return m}
/** 계정에 이미 같은 파일이 있으면 올리지 않고 그 사본에 잇는다 */
export const same=(m,r)=>!!r&&r.size===m.size&&r.name===m.name&&r.pages===m.pages;
export const link=(id,m,r)=>note(id,m.at,{up:r.up});
/** 아직 없는 조각을 마저 받아 둔다. 그 뒤로는 연결이 없어도 열린다 */
export const fill=(id,m)=>each(Array(m.n).keys(),2,async i=>{if(!await tx(['data'],'readonly',t=>req(t.objectStore('data').getKey(key(id,i)))))await piece(id,m,i)});
/** 이 기기의 파일을 계정에 올린다. 다 올라간 뒤에야 다른 기기에 보인다 */
export const send=(id,m,tick)=>navigator.locks?navigator.locks.request('send-'+id,()=>up1(id,m,tick)):up1(id,m,tick);
async function up1(id,m,tick){const now=await info(id).catch(()=>null);if(now?.up&&now.at===m.at)return now;let done=0;
  const a=await all();if(a&&a.used-(a.files.find(f=>f.id===id)?.size||0)+m.size>a.most)throw Object.assign(new Error('자리가 없다'),{full:true});const up=Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('');
  const put=async i=>{const b=await tx(['data'],'readonly',t=>req(t.objectStore('data').get(key(id,i))));if(!b)throw new Error('조각이 없다');const body=await text(b);for(let t=0;;t++){let r;try{r=await fetch(url(id,{up,i}),{method:'PUT',body})}catch(e){if(t>2)throw e}if(r?.ok){tick?.(++done/m.n);return}if(r?.status===507)throw Object.assign(new Error('자리가 없다'),{full:true});if(r&&r.status<500||t>2)throw new Error('올리지 못했다 '+r?.status);await new Promise(f=>setTimeout(f,1000*(t+1)))}};
  await put(0);await each([...Array(m.n).keys()].slice(1),2,put);
  const r=await fetch(url(id),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({up,name:m.name,size:m.size,n:m.n,ch:m.ch,pages:m.pages})});if(!r.ok)throw new Error('올리지 못했다 '+r.status);return note(id,m.at,{up})}
/** 계정과 이 기기에서 지운다. 다른 기기는 다음에 열 때 지운다 */
export async function erase(id){const r=await fetch(url(id),{method:'DELETE'});if(!r.ok)throw new Error('지우지 못했다 '+r.status);await drop(id)}
