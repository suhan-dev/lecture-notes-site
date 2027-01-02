/* 색인이 없는 PDF에서 읽을 수 있는 것: 판형, 글이 놓인 폭, 스캔본인지, 책에 적힌 쪽 번호, 차례 */
const most=(c)=>Object.entries(c).sort((a,b)=>b[1]-a[1])[0]||[0,0],add=(c,k)=>c[k]=(c[k]||0)+1;
/** 몇 쪽만 골라 본다 */
export async function look(d){const N=d.numPages,K=Math.min(9,N),at=[...new Set(Array.from({length:K},(_,i)=>1+Math.round((N-1)*(i+1)/(K+1))))];
  const v=(await d.getPage(Math.ceil(N/2))).getViewport({scale:1}),sheet=[v.width,v.height],sizes=[],L=[],R=[],votes={};let chars=0;
  await Promise.all(at.map(async n=>{const p=await d.getPage(n),w=p.getViewport({scale:1}),t=await p.getTextContent();sizes.push(w.width);let l=1,r=0;
    for(const x of t.items){const s=x.str?.trim();if(!s)continue;const[X,Y]=w.convertToViewportPoint(x.transform[4],x.transform[5]),a=X/w.width,b=a+x.width/w.width,y=Y/w.height;chars+=s.length;
      // 위나 아래 끝에 홀로 적힌 숫자는 쪽 번호일 것이다
      const m=s.match(/^(\d{1,4})(?:\s{2,}|$)|(?:^|\s{2,})(\d{1,4})$/);if(m&&(y<.11||y>.89))add(votes,n-(m[1]??m[2]));
      if(y>.1&&y<.9&&s.length>3&&a>=0&&b<=1.01){l=Math.min(l,a);r=Math.max(r,b)}}
    if(r>l+.3){L.push(l);R.push(r)}}));
  const scan=chars<at.length*40,o={sheet,scan,crop:[0,1],shift:null};
  if(L.length>=Math.min(3,K)){const a=Math.max(0,Math.min(...L)-.025),b=Math.min(1,Math.max(...R)+.025);if(b-a>.4)o.crop=[a,b]}
  const names=await d.getPageLabels().catch(()=>null),c={};names?.forEach((s,i)=>/^\d+$/.test(s)&&add(c,i+1-s));const[k,n]=most(c),[j,q]=most(votes);
  // 파일에 적힌 이름이 쪽수를 그대로 센 것뿐이면(늘 0) 쪽 위의 숫자를 더 믿는다
  if(q>=Math.max(3,at.length*.4))o.shift=+j;else if(n>N*.5)o.shift=+k;
  if(Math.abs(o.shift)>=N)o.shift=null;return o}
const HEAD=/^\s*(?:(?:chapter|ch\.|section|part|제)\s*)?(\d{1,2}(?:\.\d{1,3})*|[A-Z](?:\.\d{1,3})+)(?:\s*(?:장|절|부))?(?:\s*[.:)–—-]\s*|\s+)(\S[\s\S]*)$/i,APP=/^\s*appendix\s+([A-Z])(?:\s*[.:)–—-]\s*|\s+)(\S[\s\S]*)$/i;
/** 차례: PDF에 들어 있으면 그것, 없으면 책 앞에 찍힌 차례 쪽을 읽어서 만든다 → {outline, made, shift} */
export async function contents(d,sheet,shift){const outline=await inside(d,sheet);if(outline.length>2)return{outline};const p=await printed(d,shift).catch(e=>(console.warn(e),null));return p?{...p,made:true}:{outline}}
/* PDF에 들어 있는 차례를 한 줄로 편다: 단계(lv) 0, 1, 2까지 */
async function inside(d,sheet){const o=await d.getOutline().catch(()=>null),R=[];
  const walk=async(L,lv)=>{for(const x of L||[]){if(R.length>1500)return;const title=(x.title||'').replace(/[\0-\x1f]+/g,' ').replace(/\s+/g,' ').trim();let e=x.dest;if(typeof e=='string')e=await d.getDestination(e).catch(()=>null);
    const p=!e?-1:typeof e[0]=='object'&&e[0]?await d.getPageIndex(e[0]).catch(()=>-1):Number.isInteger(e[0])?e[0]:-1;
    if(p>=0&&title){const k=e[1]?.name,t=k=='XYZ'?e[3]:k=='FitH'||k=='FitBH'?e[2]:k=='FitR'?e[5]:null,y=t==null?0:Math.max(0,Math.min(.97,1-t/sheet[1]-.012)),m=title.match(HEAD)||title.match(APP);
      R.push({k:'o'+R.length,n:m?m[1]:'',en:m?m[2]:title,ch:'',sec:'',p:p+1,y:y<.09?0:+y.toFixed(3),lv})}
    if(lv<2)await walk(x.items,lv+1)}};
  let top=o||[];while(top.length==1&&top[0].items?.length>2)top=top[0].items;await walk(top,0);return R}

/* 글자 토막을 줄로 모은다 */
async function lines(d,n){const p=await d.getPage(n),w=p.getViewport({scale:1}),t=await p.getTextContent(),L=[];
  for(const x of t.items){if(!x.str?.trim())continue;const[X,Y]=w.convertToViewportPoint(x.transform[4],x.transform[5]),h=Math.hypot(x.transform[2],x.transform[3])||10;let l=L.findLast(l=>Math.abs(l.y-Y)<h*.4);if(!l)L.push(l={y:Y,c:[]});l.c.push([X,x.str,x.width,h])}
  return L.sort((a,b)=>a.y-b.y).map(l=>{let t='',e=null;for(const[x,s,w,h]of l.c.sort((a,b)=>a[0]-b[0])){t+=(e!=null&&x-e>h*.14?' ':'')+s;e=x+w}return t.replace(/\s+/g,' ').trim()})}
const ROW=/^(?:(?:chapter|제)\s*)?(\d{1,2}(?:\.\d{1,2}){0,3}|[A-Z](?:\.\d{1,2}){0,2})?\.?(?:\s*장)?\s+?(\S.*?)[\s.·…]*\s(\d{1,4})$/i,LEAD=/^(?:(?:chapter|제)\s*)?\d{1,2}(?:\.\d{1,2}){0,3}\.?\s+\S/i;
const plainText=s=>s.normalize('NFKD').toLowerCase().replace(/[^a-z가-힣ㄱ-ㆎᄀ-ᇿ]/g,'');
async function printed(d,shift){const N=d.numPages,R=[];let end=0,hold='';
  for(let n=1;n<=Math.min(45,N);n++){const L=await lines(d,n),H=[];hold='';
    for(const t of L){const s=hold?hold+' '+t:t,m=(' '+s).match(/^ /)&&(/^\d|^[A-Z](\.\d|\s)|^(chapter|제)\s*\d/i.test(s)?s:' '+s).match(ROW);if(m&&/[A-Za-z가-힣]{2}/.test(m[2])){H.push({n:m[1]||'',en:m[2].replace(/[\s.·…]+$/,''),q:+m[3]});hold=''}else hold=!hold&&LEAD.test(t)&&!/\d$/.test(t)?t:''}
    const good=H.filter(x=>x.n).length>=4||end&&H.length>=5;if(good){R.push(...H);end=n}else if(end)break}
  // 쪽 번호가 줄어드는 줄은 차례가 아니다
  let last=0;const O=R.filter(x=>x.q>=last&&x.q<=N+60&&(last=x.q,true));if(O.filter(x=>x.n).length<6)return null;
  // 장 번호는 그림 글꼴이라 읽히지 않을 때가 많다: 바로 뒤가 k.1절이면 k장이다
  O.forEach((x,i)=>{const k=O[i+1]?.n.match(/^(\d+)\.1$/)?.[1];if(k&&!x.n)Object.assign(x,{n:k,en:x.en.replace(/^[^A-Za-z가-힣]+/,'')})});
  if(shift==null)shift=await offset(d,O,end);
  let seen=false;return{shift,outline:O.map((x,i)=>{const lv=x.n?Math.min(2,x.n.split('.').length-1):seen?1:0;if(x.n)seen=true;return{k:'o'+i,n:x.n,en:x.en,ch:'',sec:'',p:x.q+(shift??0),q:x.q,y:0,lv}})}}
/* 책의 1쪽이 PDF의 몇째 쪽인지: 차례의 제목 몇 개를 본문에서 찾아 맞춰 본다 */
async function offset(d,O,end){const N=d.numPages,cache=new Map(),text=n=>{if(!cache.has(n))cache.set(n,lines(d,n).then(L=>L.map(plainText)));return cache.get(n)},votes={};
  const T=O.filter(x=>x.n&&plainText(x.en).length>9),pick=[...new Set([0,1,2,3,.2,.35,.5,.65,.8].map(f=>f<1&&f?Math.floor(T.length*f):f))].map(i=>T[i]).filter(Boolean);
  for(const[i,x]of pick.entries()){const t=plainText(x.en),best=most(votes);/* 앞의 몇 개로 짐작이 서면 그 자리만 확인한다 */const S=i>2&&best[1]>1?[+best[0]]:Array.from({length:46},(_,k)=>end+k);
    for(const s of S){const n=x.q+s;if(n<=end||n>N)continue;if((await text(n)).some(l=>l.startsWith(t)||l.endsWith(t)&&l.length<t.length+12)){add(votes,s);break}}}
  const[k,n]=most(votes);return n>1?+k:null}
