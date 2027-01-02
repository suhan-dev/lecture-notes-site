/* 교재 뷰어. 책은 둘 가운데 하나다: 색인이 있는 책(books/<id>/site/book.js가 window.BOOK을 만든다)과 색인이 없는 PDF(B.plain, open.js가 만든다).
   B.bare: 색인과 답은 있지만 글리프 표(glyphs.json)는 없는 책. 식을 LaTeX로 복사하기가 빠지고, 번역할 때는 고른 줄의 그림도 함께 보낸다(B.tr: 번역 도구가 있는 책). B.scan: 글자 층이 없는 스캔본.
   색인이 없으면 차례, 쪽 번호, 판형을 PDF에서 읽는다(plain.js). B.account: PDF를 계정에도 둔다(주인만). 아니면 이 브라우저에만 둔다 */
import * as store from './store.js';import{rawPage}from'./glyphs.js';import{blocks,copyOut,eqTex}from'./tex.js';import{lib,openPdf,PJ}from'./doc.js';
const B=window.BOOK,TR=B.plain||B.scan||B.bare&&!B.tr?null:await import(new URL((B.tr||B.share||'')+'tr.js',document.baseURI)),ACC=B.plain?!!B.account:B.account!==false,$=s=>document.querySelector(s),el=(t,a={},...c)=>{const e=document.createElement(t);for(const[k,v]of Object.entries(a))k=='on'?Object.entries(v).forEach(([n,f])=>e.addEventListener(n,f)):v!=null&&v!==false&&e.setAttribute(k,v===true?'':v);e.append(...c.filter(x=>x!=null));return e};
const KEY='rd-'+B.id,MEMO='rdm-'+B.id,ls={get(k,d){try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch{}}};
/* 저장은 둘로 나눈다. rd-<id>는 읽던 자리와 펼친 답이라 계정을 따라 다른 기기로 옮겨 가고, rdv-<id>는 확대율처럼 이 기기에만 맞는 것이다. 바뀐 것이 없으면 쓰지 않는다(새 기기의 빈 값이 계정의 자리를 덮지 않게) */
const GO=['p','f','al','open','shift'],HERE=['z','side','t','w','view'],only=(o,ks)=>Object.fromEntries(ks.filter(k=>o[k]!==undefined).map(k=>[k,o[k]]));
const S=Object.assign({p:B.start,f:0,z:null,side:!B.plain,t:'prob',w:B.plain?.3:.42,al:'ko',open:{}},only(ls.get('rdv-'+B.id,{}),HERE),only(ls.get(KEY,{}),GO));for(const k of['t','view'])if(!['book',B.plain?'':'prob',TR?'tr':'','memo'].includes(S[k]))S[k]=k=='view'?'book':B.plain?'memo':'prob';
/* 메모는 하나마다 고친 때(u)를 적어 두고 합친다. 지운 것도 표시를 남겨야 다른 기기에서 되살아나지 않는다. rdx-<id>는 이 기기의 사본으로, 계정 값이 통째로 바뀌어도 여기 있던 메모를 다시 합친다 */
const SHAD='rdx-'+B.id,gone=new Map(),memos=[],age=x=>x.u||x.at||0,joinM=(...L)=>{const m=new Map();for(const x of L.flat()){const y=m.get(x.id);if(!y||age(x)>age(y))m.set(x.id,x)}return[...m.values()].filter(x=>!x.gone||Date.now()-x.u<1e10).sort((a,b)=>a.id<b.id?-1:1)};
const pullM=()=>{const A=joinM(memos,[...gone.values()],ls.get(MEMO,[]),ls.get(SHAD,[]));gone.clear();A.forEach(x=>x.gone&&gone.set(x.id,x));memos.splice(0,memos.length,...A.filter(x=>!x.gone).sort((a,b)=>a.p-b.p||a.f-b.f));return A},writeM=()=>{const v=JSON.stringify(pullM());for(const k of[MEMO,SHAD])if((localStorage.getItem(k)||'[]')!=v)try{localStorage.setItem(k,v)}catch{}};writeM();
let st=0;const pack=ks=>JSON.stringify(only(S,ks)),last={};last[KEY]=pack(GO);last['rdv-'+B.id]=pack(HERE);
const save=()=>{clearTimeout(st);for(const[k,ks]of[[KEY,GO],['rdv-'+B.id,HERE]]){const v=pack(ks);if(v!=last[k]){last[k]=v;try{localStorage.setItem(k,v)}catch{}}}},keep=()=>{clearTimeout(st);st=setTimeout(save,250)};addEventListener('pagehide',save);
const phone=matchMedia('(max-width:899px)'),touch=matchMedia('(pointer:coarse)');
const toast=t=>{const o=$('#toast');o.textContent=t;o.classList.add('on');clearTimeout(o.t);o.t=setTimeout(()=>o.classList.remove('on'),2600)};
const rich=h=>{const b=el('b');b.innerHTML=h;return b},bare=h=>h.replace(/<[^>]+>/g,'');
if(B.langs?.length==1)S.al=B.langs[0];
/* 자리는 늘 PDF에서 센 쪽으로 두고, 책에 적힌 번호는 보여 줄 때만 쓴다: 책 쪽 = 자리 - shift */
const shift=()=>S.shift??B.shift??0,num=p=>p-shift(),pl=p=>num(p)>=1?`${num(p)}쪽`:`앞 ${p+B.off}쪽`;

/* ── 자리 이름표: 번호 → 책 쪽과 높이 ── */
const T={},LIST=[];const NAME={s:'절',e:'식',f:'그림',t:'표',q:'문제',thm:'정리',lem:'보조정리',def:'정의',eg:'예제'};
const lab=k=>{const m=k.match(/^(thm|lem|def|eg|[seftqp])(.+)$/);return!m?k:m[1]=='s'?m[2]+'절':m[1]=='e'?`식 (${m[2]})`:m[1]=='p'?m[2]+'쪽':NAME[m[1]]+' '+m[2]};
let PROBS=[];/* 절에 번호가 없는 책에서는 색인이 붙인 이름(id)으로 부른다 */const sid=s=>s.id||s.n;function index(){for(const k in T)delete T[k];LIST.length=0;
for(const x of B.outline||[]){if(x.q)x.p=x.q+shift();T[x.k]=x;LIST.push(x);if(x.n)T[(/\./.test(x.n)?'s':'c')+x.n]??=x}
for(const c of B.toc){T['c'+c.n]={p:c.p,y:0};
  for(const s of c.secs||[]){T['s'+sid(s)]=s;LIST.push({k:'s'+sid(s),n:s.n,sec:sid(s),ch:c.n,...s,...(s===c.secs[0]&&s.p-c.p<2?{p:c.p,y:0}:{})});for(const u of s.subs||[]){T['s'+sid(u)]=u;LIST.push({k:'s'+sid(u),n:u.n,sec:sid(s),ch:c.n,sub:true,...u})}
    for(const[a,p]of[['figs','f'],['tabs','t'],['egs','eg']])for(const x of s[a]||[])T[p+x.n]=x;for(const x of s.thms||[])T[x.kind+x.n]=x}
  if(c.probsat)LIST.push({k:'P'+c.n,n:'',sec:'P'+c.n,ch:c.n,ko:'연습문제',en:'Problems',...c.probsat});
  for(const q of c.probs||[])T['q'+q.n]=q;for(const[n,v]of Object.entries(c.eqs||{}))T['e'+n]={p:v[0],y:v[1]}}
for(const x of B.extra||[])LIST.push({k:'x'+x.p,n:x.n||'',sec:'x'+x.p,ch:'',...x,y:0});
for(const n of Object.keys(T).filter(k=>/^e.*a$/.test(k)))T[n.slice(0,-1)]??=T[n];
LIST.sort((a,b)=>a.p-b.p||a.y-b.y);PROBS=B.toc.flatMap(c=>c.probs||[])}index();
const target=k=>/^p\d+$/.test(k)?{p:+k.slice(1),y:0}:T[k];
const at=(L,p,y)=>{let r=null;for(const x of L){if(x.p>p||x.p==p&&x.y>y)break;r=x}return r};

/* ── PDF ── */
let L,W,V=null,doc=null,bus,link,find;const vc=$('#vc');let hold=0,scale0=96/72;
async function openDoc(m,file){L=await lib();W??=await import(PJ+'pdf_viewer.js');const fontExtraProperties=!B.scan&&!B.plain&&!B.bare;if(file)return openPdf(file,{fontExtraProperties});
  return openPdf(m,{fontExtraProperties},(a,b)=>store.read(B.id,m,a,b),async again=>{if(!m.up)return pick('저장해 둔 파일을 읽지 못했습니다. 파일을 다시 골라 주세요.');/* 아직 받지 않은 쪽: 연결이 돌아오면 이어진다 */
    toast('이 쪽을 내 계정에서 받지 못했습니다. 연결되면 이어집니다');const r=await store.remote(B.id);if(r!==undefined&&r?.up!==m.up)return share(m,false,r);setTimeout(again,4000)})}
/* 색인이 없는 책: 판형과 쪽 번호는 펼치기 전에, 차례는 펼친 뒤에 읽는다. 읽은 것은 이 기기에 적어 둔다 */
async function survey(d,m){if(!B.plain)return m;const{look,contents}=await import('./plain.js');B.pages=d.numPages;let v=m.seen;if(!v){v=await look(d).catch(e=>(console.warn(e),{}));m=await store.note(B.id,m.at,{seen:v}).catch(()=>null)||m}
  Object.assign(B,v);if(B.outline)index(),panel();else contents(d,B.sheet,v.shift).then(o=>{Object.assign(B,o);index();panel();cur=null;if(V?.pagesCount)seen();return store.note(B.id,m.at,{seen:{...v,...o}})}).catch(e=>console.warn('차례',e));return m}
function show(d){doc=d;PG.clear();$('#pick').hidden=true;if(!V){bus=new W.EventBus();link=new W.PDFLinkService({eventBus:bus});find=new W.PDFFindController({eventBus:bus,linkService:link,updateMatchesCountOnProgress:true});
    V=new W.PDFViewer({container:vc,viewer:$('#viewer'),eventBus:bus,linkService:link,findController:find,textLayerMode:1,annotationMode:0,removePageBorders:true,enableAutoLinking:false,maxCanvasPixels:touch.matches?2**23:2**25,l10n:{getLanguage:()=>'ko',getDirection:()=>'ltr',get:async()=>'',translate:async()=>{},translateOnce:async()=>{},pause(){},resume(){},destroy:async()=>{}}});link.setViewer(V);
    bus.on('pagesinit',()=>{fit();const h=decodeURIComponent(location.hash.slice(1));if(h&&target(h))jump(h,{replace:true});else place(S.p,S.f);ready()});
    bus.on('pagerendered',e=>{marks(e.pageNumber);qas(e.pageNumber);shade(e.pageNumber);blank(e.pageNumber)});bus.on('textlayerrendered',e=>{refs(e.pageNumber,e.source);setTimeout(()=>look(e.pageNumber),250)});
    bus.on('updatefindmatchescount',e=>count(e.matchesCount));bus.on('updatefindcontrolstate',e=>count(e.matchesCount,e.state))}
  V.setDocument(d);link.setDocument(d)}
const pv=n=>V?._pages[n-1],dv=n=>pv(n)?.div;
function pageW(){const v=pv(1)?.viewport;return v?v.width/v.scale:B.sheet[0]}
/* 크기: 'text'는 본문 폭, 'page'는 쪽 폭, 숫자는 책 1pt가 화면 몇 px인지 */
/* 좁은 화면에서는 본문 오른쪽에 '답' 단추 하나가 들어갈 자리를 남긴다 */
const PC=B.ans&&!Array.isArray((B.cut||B.crop)[0])?[B.crop[0],Math.min(1,B.crop[1]+.022)]:B.crop;
function fit(){if(!V?.pagesCount)return;const w=vc.clientWidth;const z=S.z??(phone.matches?'text':'page');const c=PC;let u=z=='text'?Math.min(2.1,w/((c[1]-c[0])*B.sheet[0])):z=='page'?Math.min(1.9,(w-(phone.matches?0:20))/B.sheet[0]):z;
  hold=performance.now()+300;const s=u/scale0;if(Math.abs((V.currentScale||0)-s)>.0005)V.currentScale=s;centre()}
function centre(){const d=dv(B.plain&&V?.currentPageNumber||1);if(!d)return;const c=PC,w=d.clientWidth;const mid=d.offsetLeft+w*(c[0]+c[1])/2;vc.scrollLeft=w>vc.clientWidth?mid-vc.clientWidth/2:0}
function place(p,f,off=0){const d=dv(p+B.off);if(!d)return;hold=performance.now()+300;vc.scrollTop=d.offsetTop+d.clientHeight*f-off;vc.scrollTop<1&&(vc.scrollTop=0)}
function spot(off=0){const y=vc.scrollTop+off;let n=V.currentPageNumber||1;while(n>1&&dv(n).offsetTop>y)n--;while(n<V.pagesCount&&dv(n+1).offsetTop<=y)n++;const d=dv(n);return{p:n-B.off,f:Math.max(0,Math.min(1,(y-d.offsetTop)/d.clientHeight))}}
let cur=null,curq=null;
function seen(user){if(!V?.pagesCount)return;if(user){const s=spot();S.p=s.p;S.f=+s.f.toFixed(4);keep()}
  const r=spot(vc.clientHeight*.3),c=at(LIST,r.p,r.f),m=spot(vc.clientHeight*.3);if(document.activeElement!=$('#pgi'))$('#pgi').value=num(m.p)>=1?num(m.p):'';
  if(c?.k!=cur?.k||!$('#where').firstChild){cur=c;const w=$('#where');w.textContent='';if(c){if(c.n)w.append(el('i',{},c.n));w.append(c.ko||c.en)}else if(B.plain)w.append(B.name);$('#toc').querySelectorAll('[data-k][aria-current]').forEach(a=>a.removeAttribute('aria-current'));if(c)$(`#toc a[data-k="${c.k}"]`)?.setAttribute('aria-current','true');}
  const q=c?.k[0]=='P'?at(PROBS,r.p,r.f+.02):null;if(q?.n!=curq){curq=q?.n;document.querySelectorAll('.pr.now').forEach(x=>x.classList.remove('now'));if(curq)document.querySelector(`.pr[data-n="${curq}"]`)?.classList.add('now')}}
let sr=0;vc.addEventListener('scroll',()=>{if(sr)return;sr=requestAnimationFrame(()=>{sr=0;seen(performance.now()>hold)})},{passive:true});
let lw=0;new ResizeObserver(()=>{const w=vc.clientWidth;if(!w||w==lw||!V?.pagesCount)return void(lw=w||lw);lw=w;const{p,f}=S;if(typeof(S.z??'x')!='number')fit();place(p,f);seen()}).observe(vc);
/* 두 손가락으로 교재만 키운다 */
let P0=null;const gap=t=>Math.hypot(t[0].clientX-t[1].clientX,t[0].clientY-t[1].clientY),clampZ=u=>Math.max(.4,Math.min(6,u));
const zoomTo=(u,x,y)=>{u=clampZ(u);const s=u/scale0,k=s/V.currentScale;if(Math.abs(k-1)<.004)return;V.updateScale({scaleFactor:k,origin:x==null?undefined:[x,y],drawingDelay:350});S.z=V.currentScale*scale0;keep()};
vc.addEventListener('touchstart',e=>{P0=e.touches.length==2&&V?.pagesCount?{d:gap(e.touches),u:V.currentScale*scale0}:null},{passive:true});
vc.addEventListener('touchmove',e=>{if(!P0||e.touches.length!=2)return;e.preventDefault();const t=e.touches;zoomTo(P0.u*gap(t)/P0.d,(t[0].clientX+t[1].clientX)/2,(t[0].clientY+t[1].clientY)/2)},{passive:false});
vc.addEventListener('touchend',()=>{P0=null},{passive:true});for(const g of['gesturestart','gesturechange'])document.addEventListener(g,e=>e.preventDefault(),{passive:false});
vc.addEventListener('wheel',e=>{if(!e.ctrlKey&&!e.metaKey||!V?.pagesCount)return;e.preventDefault();zoomTo(V.currentScale*scale0*Math.exp(-e.deltaY*(e.deltaMode?.05:.006)),e.clientX,e.clientY)},{passive:false});
$('#zoom').addEventListener('click',e=>{const z=e.target.dataset.z;if(!z||!V)return;const o=spot();if(z=='fit'){S.z=(S.z??'page')=='page'?'text':'page';fit();toast(S.z=='text'?'본문 너비에 맞췄습니다':'쪽 너비에 맞췄습니다')}else{S.z=clampZ(V.currentScale*scale0*(z>0?1.12:1/1.12));fit()}place(o.p,o.f);S.p=o.p;S.f=o.f;keep()});

/* ── 옮겨 가기 ── */
function jump(k,{replace,from}={}){const t=typeof k=='string'?target(k):k;if(!t)return false;if(!V?.pagesCount){S.p=t.p;S.f=t.y||0;keep();return false}
  if(phone.matches&&S.view!='tr')tab('book');const a=spot();const far=Math.abs(a.p+a.f-t.p-(t.y||0))>.6;if(!replace&&far){history.replaceState({p:a.p,f:a.f},'');history.pushState({p:t.p,f:t.y||0},'');back(a)}
  centre();/* 그림 번호는 그림 아래에 적혀 있으므로, 그림이 위에 다 보이도록 번호를 아래쪽에 둔다 */const fig=typeof k=='string'&&/^f\d/.test(k);const h=dv(t.p+B.off)?.clientHeight||0;place(t.p,t.y||0,!t.y?0:fig?Math.min(vc.clientHeight*.72,h*t.y):vc.clientHeight*.2);const s=spot();S.p=s.p;S.f=s.f;keep();if(t.y)flash(t);seen();return true}
function flash(t){const d=dv(t.p+B.off);if(!d)return;const b=el('div',{class:'flash',style:`top:${(t.y*100-.3).toFixed(2)}%`});d.append(b);setTimeout(()=>b.remove(),2000)}
let bt=0;function back(a){const b=$('#back');b.textContent=`← ${pl(a.p)}으로 돌아가기`;b.hidden=false;clearTimeout(bt);bt=setTimeout(()=>b.hidden=true,12000)}
/* 옮겨 간 직후에만 보이고, 읽기 시작하면(스크롤하면) 비킨다 */for(const t of['wheel','touchmove','pointerdown'])vc.addEventListener(t,e=>{if(t!='pointerdown'||e.target==vc)$('#back').hidden=true},{passive:true});
$('#back').onclick=()=>{$('#back').hidden=true;history.back()};
addEventListener('popstate',e=>{if(!e.state||!V?.pagesCount)return;$('#back').hidden=true;if(phone.matches&&S.view!='tr')tab('book');place(e.state.p,e.state.f);S.p=e.state.p;S.f=e.state.f;keep();seen()});
$('#pgi').addEventListener('keydown',e=>{if(e.key!='Enter')return;const v=e.target.value.trim(),n=+v;e.target.blur();if(/^\d+$/.test(v)&&n>=1&&n+shift()+B.off<=B.pages)jump('p'+(n+shift()));else{toast(`1부터 ${B.pages-B.off-shift()}까지 적어 주세요`);seen()}});$('#pgi').addEventListener('focus',e=>e.target.select());

/* 본문 속 (1.15), Figure 1.3, Section 3.2를 누르면 그 자리로 간다 */
const RX=/\((\d\.\d+(?:\.\d+)?[a-z]?)\)|(Figures?|Figs?\.|Tables?|Sections?|Problems?|Chapters?|Theorem)\s*(\d+(?:\.\d+)*)/g,PX={F:'f',T:'t',S:'s',P:'q',C:'c'};
function refs(n,src){const tl=dv(n)?.querySelector('.textLayer');if(!tl||tl.querySelector('a.rf'))return;const w=document.createTreeWalker(tl,4);const N=[];let s='';for(let t;t=w.nextNode();){N.push([s.length,t]);s+=t.nodeValue;const q=t.parentNode.nextSibling;if(q?.nodeName=='BR')s+=' '}
  const o=tl.getBoundingClientRect();if(!o.width)return;const pos=i=>{let a=0,b=N.length-1;while(a<b){const m=a+b+1>>1;N[m][0]<=i?a=m:b=m-1}return[N[a][1],Math.min(i-N[a][0],N[a][1].length)]};
  for(const m of s.matchAll(RX)){const k=m[1]?'e'+m[1]:m[2]=='Theorem'?'thm'+m[3]:PX[m[2][0]]+m[3],t=T[k];if(!t)continue;const r=document.createRange();const a=pos(m.index),b=pos(m.index+m[0].length-1);r.setStart(...a);r.setEnd(b[0],Math.min(b[1]+1,b[0].length));
    for(const c of r.getClientRects()){const y=(c.top-o.top)/o.height,x=(c.left-o.left)/o.width;if(c.width<3)continue;if(t.p+B.off==n&&Math.abs(y-t.y)<.02&&(x>.75||k[0]!='e')){if(k[0]=='e'&&!B.scan)tl.append(el('a',{class:'rf eqn',role:'button',title:'이 식을 LaTeX로 복사',style:`left:${x*100}%;top:${y*100}%;width:${c.width/o.width*100}%;height:${c.height/o.height*100}%`,'data-eq':m[1],'data-n':n}));continue}tl.append(el('a',{class:'rf',role:'link',title:lab(k),style:`left:${x*100}%;top:${y*100}%;width:${c.width/o.width*100}%;height:${c.height/o.height*100}%`,'data-go':k}))}}}
/* 누르는 동안 pdf.js가 글자 고르기로 바꾸므로, 누른 링크를 기억했다가 거의 움직이지 않고 뗐으면 링크로 본다 */
let down=null;document.addEventListener('pointerdown',e=>{const a=e.target.closest?.('a.rf');down=a?{a,x:e.clientX,y:e.clientY}:null},true);
document.addEventListener('click',e=>{const el0=down&&Math.hypot(e.clientX-down.x,e.clientY-down.y)<5?down.a:e.target;down=null;const q=el0.closest('[data-eq]');if(q){const n=+q.dataset.n,go=P=>{const x=P?.B.ev.find(x=>x.type=='eq'&&x.num==q.dataset.eq);x?copyText(eqTex(x),`식 (${q.dataset.eq})을 LaTeX로 복사했습니다`):toast('이 식은 LaTeX로 읽지 못했습니다. 끌어서 복사해 주세요')};PG.has(n)?go(PG.get(n)):look(n).then(go);return}const a=el0.closest('[data-go]');if(a){e.preventDefault();if(getSelection().isCollapsed||!a.matches('.rf'))jump(a.dataset.go);if(a.closest('#toc')){toc(false);follow(a.dataset.k)}}});

/* ── 차례 ── */
const eds=()=>B.eds.map(e=>el('a',e.id==B.id?{href:'#','aria-current':'true',on:{click:x=>x.preventDefault()}}:{href:`../${e.id}/`},e.name));
document.querySelector('#bar .eds')?.append(...eds());
function panel(){const t=$('#toc');t.textContent='';if(B.eds.length)t.append(el('nav',{class:'seg eds','aria-label':'판본'},...eds()));const row=(k,x,sub)=>el('a',{href:'#'+k,'data-k':k,'data-go':k[0]=='x'||k[0]=='P'?null:k,class:sub&&'sub'},el('i',{},x.n||''),el('b',{},x.ko||x.en),el('small',{},num(x.p)>=1?String(num(x.p)):'')) ;
  const ext=(x,k)=>{const a=row(k,x);a.addEventListener('click',e=>{e.preventDefault();jump(x);toc(false);follow(k)});return a};
  for(const x of(B.extra||[]).filter(x=>num(x.p)<1))t.append(ext(x,'x'+x.p));
  if(B.plain)t.append(el('h1',{},B.name),B.outline?.length?'':el('p',{class:'none'},B.outline?'이 PDF에는 차례가 들어 있지 않습니다. 위의 쪽 번호로 옮겨 가세요.':'차례를 읽고 있습니다.'),B.made?el('p',{class:'none'},'PDF에 차례가 없어서 책 앞의 차례 쪽을 읽어 만들었습니다.'):'',...(B.outline||[]).map(x=>row(x.k,x,x.lv>1)));if(B.plain)t.querySelectorAll('a[data-k]').forEach((a,i)=>a.classList.add('l'+B.outline[i].lv));
  for(const c of B.toc){t.append(el('h2',{},el('i',{},c.n),c.ko));for(const s of c.secs){t.append(row('s'+sid(s),s));for(const u of s.subs||[])t.append(row('s'+sid(u),u,true))}if(c.probsat)t.append(ext({ko:'연습문제',...c.probsat},'P'+c.n))}
  const R=(B.extra||[]).filter(x=>num(x.p)>=1);if(R.length){t.append(el('h2',{},el('i',{},''),'책 뒤'));for(const x of R)t.append(ext(x,'x'+x.p))}
  t.append(el('div',{class:'file'}));fileLine()}panel();
function toc(on=$('#toc').hidden){$('#toc').hidden=!on;$('#btoc').setAttribute('aria-expanded',on);if(on){finder(false);$('#toc [data-k][aria-current]')?.scrollIntoView({block:'center'})}}
$('#btoc').onclick=()=>toc();$('#where').onclick=()=>toc();
/* 차례 아래: 이 책의 파일. 지우기는 두 번 눌러야 한다 */
let sending=false;const btn=(t,click)=>el('button',{on:{click}},t),twice=(t,sure,f)=>btn(t,e=>{const x=e.currentTarget;if(x.dataset.sure)return f();x.dataset.sure=1;x.textContent=sure});
async function fileLine(){let m;try{m=await store.info(B.id)}catch{}const f=$('#toc .file');f.textContent='';
  if(m)f.append(`${m.name} (${(m.size/1048576).toFixed(1)} MB)`,el('br'),!ACC?'이 브라우저에만 저장되어 있습니다.':sending?'내 계정에 저장하고 있습니다.':m.up?'내 계정에 저장되어 있어 다른 기기에서도 바로 열립니다.':m.full?'계정의 저장 공간이 모자라 이 기기에만 저장되어 있습니다.':'이 기기에만 저장되어 있습니다.',el('br'));
  const bad=()=>toast('지우지 못했습니다. 연결을 확인해 주세요'),gone=()=>B.own?location.assign('/'):location.reload(),wipe=async()=>{try{if(ACC&&m?.up)await store.erase(B.id);else{if(ACC&&B.own)await store.erase(B.id).catch(()=>{});await store.drop(B.id).catch(()=>{})}}catch{return bad()}if(B.own)await B.forget();gone()};
  if(m)f.append(btn('다른 파일 고르기',()=>{toc(false);pick()}));
  if(B.plain)f.append(btn('쪽 번호 맞추기',align));if(B.own)f.append(btn('이름 바꾸기',rename));
  if(!sending&&m&&ACC&&!m.up)f.append(btn('내 계정에 저장',()=>share(m,true)));
  if(!sending&&(m||B.own))f.append(twice('지우기',B.own?'PDF와 메모를 모두 지우려면 한 번 더 누르세요':m.up?'모든 기기에서 지우려면 한 번 더 누르세요':'이 기기에서 지우려면 한 번 더 누르세요',wipe));
  if(B.plain)f.append(btn('사용법 보기',()=>{toc(false);tour()}))}
/* 차례 아래에 한 줄짜리 칸을 연다 */
function ask1(label,value,ok,done,more={}){const f=$('#toc .file'),i=el('input',{value,'aria-label':label,...more}),b=el('form',{class:'one',on:{submit:e=>{e.preventDefault();if(done(i.value.trim())!==false)b.remove()}}},el('label',{},label),i,el('button',{},ok));f.querySelector('form')?.remove();f.append(b);i.focus();i.select();b.scrollIntoView({block:'nearest'})}
function align(){if(!V?.pagesCount)return;const p=spot(vc.clientHeight*.3).p;ask1('지금 보이는 쪽에 적힌 번호',num(p)>=1?num(p):'','맞추기',v=>{if(!/^\d+$/.test(v)||+v<1||+v>99999){toast('숫자로 적어 주세요');return false}S.shift=p-v;save();index();panel();cur=null;seen();if(S.t=='memo')fill();toast(`지금 보이는 쪽을 ${v}쪽으로 맞췄습니다`)},{inputmode:'numeric'})}
function rename(){ask1('교재 이름',B.name,'바꾸기',v=>{if(!v)return false;B.name=v.slice(0,120);document.title=B.name;B.rename(B.name);panel();cur=null;$('#where').textContent='';seen()},{maxlength:'120'})}
/* 계정과 맞추기: 계정에 없으면 올리고, 다른 기기에서 바꾸거나 지웠으면 따르고, 덜 받은 조각은 마저 받는다. put: 방금 고른 파일이라 계정의 것을 바꾼다 */
async function share(m,put=false,r){if(!ACC||sending)return;r=r===undefined?await store.remote(B.id):r;if(r===undefined)return;
  if(m.up){if(r?.up!==m.up){await store.drop(B.id);location.reload();return}return store.fill(B.id,m).catch(e=>console.warn(e))}
  if(store.same(m,r)){await store.link(B.id,m,r);return fileLine()}
  if(r&&!put)return;if(m.full&&!put)return;sending=true;fileLine();let ok=null,full=false;try{ok=await store.send(B.id,m)}catch(e){console.warn(e);full=e.full;if(full)await store.note(B.id,m.at,{full:1}).catch(()=>{})}sending=false;fileLine();toast(ok?'내 계정에 저장했습니다. 다른 기기에서도 바로 열립니다':full?'계정의 저장 공간이 모자라 이 기기에만 저장했습니다':'내 계정에 저장하지 못했습니다. 다음에 열 때 다시 해 봅니다')}
const tour=()=>import('./tour.js').then(t=>t.start({side,toc,finder}));

/* ── 찾기: 번호, 제목, 한글 용어, 본문 ── */
const G=B.terms||[],KIND=[[/^(?:식|eq\.?|equation)\s*/i,'e'],[/^(?:그림|fig\.?|figure)\s*/i,'f'],[/^(?:표|table)\s*/i,'t'],[/^(?:문제|연습문제|prob\.?|problem)\s*/i,'q'],[/^(?:정리|theorem)\s*/i,'thm'],[/^(?:절|section|§)\s*/i,'s'],[/^(?:p\.?|쪽)\s*/i,'p']];
let term='',tried='';
function finder(on=$('#find').hidden){$('#find').hidden=!on;$('#bfind').setAttribute('aria-expanded',on);if(on){toc(false);$('#fq').focus();$('#fq').select();results()}else if(term){bus?.dispatch('findbarclose',{source:window});term=''}}
$('#bfind').onclick=()=>finder();$('#fx').onclick=()=>finder(false);
function results(){const q=$('#fq').value.trim(),R=[],add=(i,b,s,f)=>R.push(el('li',{},el('button',{on:{click:f}},el('i',{},i),el('b',{},b),el('small',{},s))));const go=k=>()=>{jump(k);if(phone.matches)finder(false)};
  if(q){let k=null,r=q.replace(/[()]/g,'');for(const[x,p]of KIND)if(x.test(r)&&/\d/.test(r)){k=p;r=r.replace(x,'');break}r=r.replace(/\s*(절|쪽)$/,(m,a)=>{k??=a=='절'?'s':'p';return''});
    if(/^\d+$/.test(r)&&(!k||k=='p')&&+r>=1&&+r+shift()+B.off<=B.pages)add('쪽',`책 ${r}쪽`,'',go('p'+(+r+shift())));
    if(B.plain&&/^\d+$/.test(r)&&(!k||k=='s')&&T['c'+r])add('장',`${r} ${T['c'+r].en}`,pl(T['c'+r].p),go('c'+r));if(/^\d+(\.\d+)*[a-z]?$/.test(r))for(const p of['s','e','f','t','q','thm','lem','def','eg'])if((!k||k==p)&&T[p+r])add(NAME[p],p=='s'?`${r} ${T['s'+r].ko||T['s'+r].en}`:p=='q'&&pn(r)&&B.titles?.[pn(r)]?`${r} ${bare(B.titles[pn(r)]||'')}`:lab(p+r).replace(/^\S+ /,''),pl(T[p+r].p),go(p+r));
    const l=q.toLowerCase();if(l.length>1&&!/^[\d.() ]+$/.test(l)){let n=0;for(const x of LIST)if(n<7&&((x.ko||'').toLowerCase().includes(l)||(x.en||'').toLowerCase().includes(l))){n++;add(x.n?x.n+'절':'',x.ko||x.en,pl(x.p),()=>{jump(T[x.k]||x);if(phone.matches)finder(false)})}
      n=0;if(B.titles)for(const q of PROBS){const a=q.n,t=bare(B.titles[pn(a)]||'');if(n<5&&t.toLowerCase().includes(l)){n++;add('문제',`${a} ${t}`,pl(T['q'+a].p),go('q'+a))}}
      if(!B.scan){const ko=/[가-힣]/.test(l);let hits=ko?G.filter(g=>g[1].includes(q)).sort((a,b)=>a[1].length-b[1].length).slice(0,5):[];for(const g of hits)for(const w of g[0].split(' / ').slice(0,1))add('본문',`${w} (${g[1]})`,'찾기',()=>search(w.replace(/-/g,'–'),w));if((!ko||B.plain)&&l.length>1)R.unshift(el('li',{},el('button',{on:{click:()=>search(q)}},el('i',{},'본문'),el('b',{},`“${q}”`),el('small',{},'찾기'))))}}
    if(!R.length)R.push(el('li',{class:'no'},B.scan?'이 PDF는 스캔본이라 본문 글자는 찾을 수 없습니다. 번호나 절 제목으로 찾아 주세요.':/[가-힣]/.test(q)?(B.bare?'제목':'용어표와 제목')+'에 없는 말입니다. 영어로 적으면 본문에서 찾습니다.':'찾은 것이 없습니다.'))}
  else R.push(el('li',{class:'no'},B.plain?B.scan?'이 PDF는 스캔본이라 쪽 번호와 차례의 제목으로만 찾습니다.':'본문의 낱말, 쪽 번호, 차례의 제목을 찾습니다.':B.scan?'번호(2.3, 문제 1.5)와 절 제목으로 찾습니다.':B.bare?'문제 번호(문제 5.3), 쪽 번호, 절 제목, 본문의 영어 낱말을 찾습니다.':'번호(3.24, 문제 5.12, 그림 4.3), 절 제목, 한글 용어, 영어 본문을 찾습니다.'));
  $('#fr').replaceChildren(...R)}
$('#fq').addEventListener('input',()=>{tried='';results()});$('#fq').addEventListener('keydown',e=>{if(e.key!='Enter'||e.isComposing)return;e.preventDefault();if(term&&tried==$('#fq').value)step(e.shiftKey?-1:1);else $('#fr button')?.click()});
let alt='';function search(q,q2=''){if(!V)return;term=q;alt=q2!=q?q2:'';tried=$('#fq').value;$('#fn').hidden=false;$('#fc').textContent='찾는 중';const a=spot();history.replaceState({p:a.p,f:a.f},'');history.pushState({},'');back(a);ask('')}
const ask=(type,prev=false)=>bus.dispatch('find',{source:window,type,query:alt?[term,alt]:term,caseSensitive:false,entireWord:false,highlightAll:true,findPrevious:prev,matchDiacritics:false});
const step=d=>{ask('again',d<0);if(phone.matches)$('#fq').blur()};$('#fn').addEventListener('click',e=>{const d=e.target.dataset.n;if(d)step(+d)});
function count(c,state){if(!term)return;$('#fc').textContent=c?.total?`${c.total}곳 가운데 ${c.current||1}번째`:state==1?'본문에 없습니다':'찾는 중';if(phone.matches&&c?.current)tab('book');hold=0}

/* ── 창: 문제와 답, 번역, 메모 ── */
function tab(t){if(peek)beside(null);S.view=t;if(t!='book')S.t=t;document.body.dataset.t=phone.matches?t:S.t;document.querySelectorAll('.tabs [data-t]').forEach(b=>b.setAttribute('aria-selected',b.dataset.t==S.t));document.querySelectorAll('#tabs [data-t]').forEach(b=>b.dataset.t==t?b.setAttribute('aria-current','true'):b.removeAttribute('aria-current'));keep();fill();qaAll()}
document.querySelectorAll('.tabs [data-t],#tabs [data-t]').forEach(b=>b.onclick=()=>tab(b.dataset.t));
phone.addEventListener('change',()=>tab(phone.matches?'book':S.t));
/* 컴퓨터에서 교재의 "답 보기"를 누르면 탭으로 가지 않고 그 답만 옆에 놓는다. 닫으면 옆 창은 전에 보던 대로 돌아간다 */
let peek=null;const PK=el('section',{id:'peek',hidden:true,'aria-label':'답'});$('#side').append(PK);
const wide=()=>{const on=!!(S.side||peek);document.body.classList.toggle('noside',!on);$('#bside').setAttribute('aria-pressed',on)};
function beside(n){peek=n?{n,on:[...has(n)],kept:{}}:null;document.body.classList.toggle('peek',!!n);PK.hidden=!n;if(n){PK.replaceChildren();answer()}wide();qaAll()}
function answer(){const{n,kept}=peek,m=pn(n),l=S.al,A=has(n)||[],O=A.filter(k=>peek.on.includes(k)),old=PK.querySelector('.pks'),box=old||el('div',{class:'pks',tabindex:'0'}),again=f=>()=>{f();answer()};
  PK.replaceChildren(el('header',{},el('h2',{},el('i',{},n),rich(B.titles?.[m]||'')),el('span',{class:'seg',role:'group','aria-label':'풀이 언어'},...[['ko','한글'],['en','English']].map(([v,t])=>el('button',{'aria-pressed':String(l==v),on:{click:again(()=>{S.al=v;keep();stale=true})}},t))),el('button',{class:'ic','aria-label':'답 닫기',on:{click:()=>beside(null)}},rich('<svg viewBox="0 0 20 20"><path d="m5 5 10 10M15 5 5 15"/></svg>').firstChild)),
    A.length>1?el('div',{class:'row',role:'group','aria-label':'답'},...A.map(k=>el('button',{class:'btn','aria-pressed':String(O.includes(k)),'aria-label':PT(k,l)+' 답',on:{click:again(()=>{peek.on=O.includes(k)?O.filter(x=>x!=k):[...O,k]})}},PT(k,l)))):'',box);
  box.replaceChildren(...O.map(k=>kept[l+k]??=el('div',{class:'an'},A.length>1?el('h4',{},PT(k,l)):null,text(m,k))))}
const side=on=>{S.side=on;wide();keep();qaAll()};$('#bside').onclick=()=>{if(!peek)return side(!S.side);beside(null);if(S.side)side(false)};
{const sp=$('#split');const set=w=>{S.w=Math.max(.24,Math.min(.68,w));document.documentElement.style.setProperty('--sw',S.w)};set(S.w);sp.onpointerdown=e=>{sp.setPointerCapture(e.pointerId);sp.classList.add('on');sp.onpointermove=m=>set(1-m.clientX/innerWidth)};sp.onpointerup=sp.onpointercancel=()=>{sp.onpointermove=null;sp.classList.remove('on');keep()};sp.onkeydown=e=>{const d={ArrowLeft:.03,ArrowRight:-.03}[e.key];if(d){set(S.w+d);keep()}}}
const OUT='로그인이 풀렸습니다. 이 쪽을 새로 고쳐 다시 로그인해 주세요.';const html=new Map(),load=u=>{if(!html.has(u))html.set(u,fetch(u,{credentials:'same-origin'}).then(r=>{if(!r.ok)throw r.status;return r.text()}).then(t=>{if(/^\s*<!doctype/i.test(t))throw 401;return t}).catch(e=>{html.delete(u);throw e}));return html.get(u)};
/* 차례에서 고른 장의 문제가 옆에 나온다 */
function follow(k){const x=LIST.find(l=>l.k==k);if(!x?.ch||x.ch==pch||k[0]=='P')return;pch=x.ch;popen=null;if(S.t=='prob'){probs();$('#prob').scrollTop=0}}
/* 문제와 답: 문제를 누르면 문제가 나오고, 답은 접혀 있다 */
let pch=null,popen=null,want=null,stale=false;const pn=n=>B.probmap?B.probmap[n]:n,chap=n=>n.split('.')[0],has=n=>{const m=pn(n);return m&&B.ans?.[S.al]?.[m]},opened=n=>{const A=has(n);return A?A.filter(k=>S.open[n]?.includes(k)):[]};
/* 가려져 있을 때는 폭을 알 수 없으므로 다시 보일 때 그린다 */
function probs(){const box=$('#prob'),y=box.scrollTop;if(!box.clientWidth){stale=true;return}stale=false;const c=B.toc.find(c=>c.n==pch)||B.toc[0];if(pch!=c.n)pch=c.n;const sel=el('select',{'aria-label':'장',on:{change:e=>{pch=e.target.value;popen=null;probs();box.scrollTop=0}}},...B.toc.filter(c=>c.probs?.length).map(c=>el('option',{value:c.n,selected:c.n==pch},`${c.n}장 ${c.ko}`)));
  const lang=el('span',{class:'seg',role:'group','aria-label':'풀이 언어'},...[['ko','한글'],['en','English']].map(([v,t])=>el('button',{'aria-pressed':String(S.al==v),on:{click:()=>{S.al=v;keep();probs()}}},t)));
  box.replaceChildren(el('div',{class:'ph'},sel,!B.langs||B.langs.length>1?lang:null,B.book&&el('a',{class:'bk',href:B.book,target:'_blank',rel:'noopener'},'풀이집 PDF')),...(c.probs||[]).map(q=>{const m=pn(q.n),on=popen==q.n;
    return el('section',{class:`pr${on?' open':''}${curq==q.n?' now':''}`,'data-n':q.n},el('div',{class:'pt'},el('button',{'aria-expanded':String(on),on:{click:()=>{popen=on?null:q.n;probs()}}},el('i',{},q.n),rich(m&&B.titles?.[m]||'문제 '+q.n)),el('a',{href:'#q'+q.n,'data-go':'q'+q.n,title:'교재의 이 쪽으로'},pl(q.p))),on?problem(q,m):null)}));box.scrollTop=y;qaAll()}
const PT=(k,l)=>k=='all'?(l=='ko'?'풀이':'Solution'):k=='note'?(l=='ko'?'해설':'Remarks'):`(${k})`;
function problem(q,m){const n=q.n,l=S.al,A=has(n),b=el('div',{class:'pb'});if(doc)b.append(shot(q));if(m&&(l!=(B.lang||'en')||!doc))b.append(text(m,'q','gist'));if(!A){b.append(el('p',{class:'empty'},B.wait||'이 문제에 맞는 풀이가 풀이집에 없습니다.'));return b}
  const row=el('div',{class:'row',role:'group','aria-label':'답'}),box=el('div'),N={};const put=v=>{S.open[n]=v;keep();draw();qaAll()},draw=()=>{const O=opened(n),all=O.length==A.length;
    row.replaceChildren(el('button',{class:'btn','aria-pressed':String(all),on:{click:()=>put(all?[]:[...A])}},all?'답 접기':'답 보기'),...(A.length>1?A.map(k=>el('button',{class:'btn','aria-pressed':String(O.includes(k)),'aria-label':PT(k,l)+' 답',on:{click:()=>put(O.includes(k)?O.filter(x=>x!=k):[...O,k])}},PT(k,l))):[]));
    box.replaceChildren(...O.map(k=>N[k]??=el('div',{class:'an'},A.length>1?el('h4',{},PT(k,l)):null,text(m,k))))};draw();b.append(row,box);return b}
/* 풀이집에서 한 부분: k는 소문항, 'q'는 우리말로 다시 쓴 문제 */
function text(m,k,cls=''){const l=S.al,a=el('div',{class:'ans book '+cls,lang:l},k=='q'?'':'불러오는 중');a.ready=load(`${B.share||''}ans/${l}/${m}.html`).then(h=>{const t=document.createElement('template');t.innerHTML=B.share?h.replace(/src="ans\//g,`src="${B.share}ans/`):h;const g=t.content.querySelector('.gdefs'),x=t.content.querySelector(`[data-part="${k}"]`);if(!x)return a.remove();if(!document.querySelector(`.gdefs[data-a="${l}${m}"]`)&&g){g.dataset.a=l+m;document.body.append(g)}const f=x.querySelector('p>b:first-child,p>strong:first-child');if(f&&!f.previousSibling?.textContent.trim()&&f.textContent.trim()==`(${k})`){const s=f.nextSibling;if(s?.nodeType==3)s.nodeValue=s.nodeValue.trimStart();f.remove()}a.replaceChildren(...x.childNodes)}).catch(e=>{k=='q'?a.remove():a.textContent=e==401?OUT:'풀이를 불러오지 못했습니다. 다시 눌러 주세요.'});return a}
/* 문제는 읽는 사람의 PDF에서 그때 오려 온다: 번호가 있는 줄부터 다음 문제 앞까지(색인에 end가 있으면 거기까지, wide면 그림까지 들어가는 폭으로). 글자 층도 같이 얹으므로 고르고 복사할 수 있다 */
/* 글이 놓인 폭. 왼쪽과 오른쪽 쪽의 여백이 다른 책은 [[짝수 쪽], [홀수 쪽]]이고 두 폭은 같다 */
const SHOT=new Map(),CUT=B.cut||B.crop,pair=Array.isArray(CUT[0]),cutOf=p=>pair?CUT[p&1]:CUT;let STOP=null,TOP=0;
/* 두 단으로 짠 책의 문제는 조각(box: [쪽, 위, 아래, 왼쪽, 오른쪽])을 색인에 가지고 있다 */function area(q){if(q.box)return q.box;STOP??=[...PROBS,...B.toc.map(c=>({p:c.p,y:0})),...(B.extra||[]).map(x=>({p:x.p,y:0})),{p:B.pages-B.off+1,y:0}].sort((a,b)=>a.p-b.p||a.y-b.y);TOP||=Math.min(...PROBS.map(x=>x.y))-.006;
  const e=q.end||STOP.find(x=>x.p>q.p||x.p==q.p&&x.y>q.y),R=[[q.p,q.y,e.p==q.p?e.y:1]];for(let p=q.p+1;p<=e.p;p++){const y=p==e.p?e.y:1;if(y>TOP+.02)R.push([p,TOP,y])}return R}
function shot(q){const box=$('#prob'),cs=getComputedStyle(box),[c0,c1]=q.box?q.box[0].slice(3):cutOf(0),w=Math.round(Math.min(box.clientWidth-parseFloat(cs.paddingLeft)-parseFloat(cs.paddingRight),(c1-c0)*B.sheet[0]*1.5)),had=SHOT.get(q.n);if(had&&had.w==w&&had.doc==doc)return had.el;
  const e=el('div',{class:'shot',style:`min-height:${Math.round(w*.12)}px`});SHOT.set(q.n,{w,doc,el:e});if(SHOT.size>12)SHOT.delete(SHOT.keys().next().value);
  (async()=>{const P=[];for(const r of area(q))P.push(await cut(r,w,q.wide));e.style.minHeight='';e.replaceChildren(...P.filter(Boolean))})().catch(x=>{console.warn('문제 오리기',q.n,x);SHOT.delete(q.n);e.remove()});return e}
async function cut([p,y0,y1,...own],w,wide){const n=p+B.off,g=await doc.getPage(n),v1=g.getViewport({scale:1}),[c0,c1]=own.length?own:wide?B.crop:cutOf(p),k=w/((c1-c0)*v1.width),d=Math.min(devicePixelRatio||1,3),r=k*d,H=v1.height*r,a=Math.max(0,y0-.03),b=Math.min(1,y1+.02);
  const cv=el('canvas');cv.width=Math.round(w*d);cv.height=Math.round((b-a)*H);const cx=cv.getContext('2d',{willReadFrequently:true});await g.render({canvas:cv,canvasContext:cx,viewport:g.getViewport({scale:r,offsetX:-c0*v1.width*r,offsetY:-a*H})}).promise;
  /* 글줄 사이의 빈 줄에서 자른다. 번호의 높이 둘레에서 먹이 가장 적은 줄을 고른다: 줄에 키 큰 식이 있으면 위로 올라가고, 촘촘한 스캔본에서는 첨자의 꼬리를 자르지 않는다 */
  const W=cv.width,N=cv.height,D=new Uint32Array(cx.getImageData(0,0,W,N).data.buffer),C=new Uint16Array(N);for(let i=0;i<N;i++){let c=0;for(let j=i*W,z=j+W;j<z;j++)if((D[j]&255)<150)c++;C[i]=c}
  const no=B.scan?3*d:0,near=i=>{let b=i,v=1e9;for(let j=Math.max(0,Math.round(i-.028*H));j<=Math.min(N-1,i+.003*H);j++){const c=(Math.max(0,C[j]-(B.scan?d:0))+.3*Math.abs(i-j))/d;if(c<=v){v=c;b=j}}return b};
  let s=near(Math.round((y0-a)*H)),z=y1<1?near(Math.min(N-1,Math.round((y1-a)*H))):N;while(s<z&&C[s]<=no)s++;const end=z;while(z>s&&C[z-1]<=no)z--;/* q와 첨자의 가는 꼬리는 얼룩이 아니다 */for(let i=0;i<.008*H&&z<end&&C[z]>0;i++)z++;if(z-s<4*d)return null;const pad=Math.round(2*d);
  const o=el('canvas');o.width=W;o.height=z-s+2*pad;const ox=o.getContext('2d');ox.fillStyle='#fff';ox.fillRect(0,0,W,o.height);ox.drawImage(cv,0,s,W,z-s,0,pad,W,z-s);cv.width=0;s-=pad;const h=o.height/d,e=el('div',{class:'page','data-page-number':n,style:`width:${w}px;height:${h}px;--scale-factor:${k};--total-scale-factor:${k}`},o);
  if(!B.scan){const t=el('div',{class:'textLayer',style:`inset:auto;left:${-c0*v1.width*k}px;top:${-(a*H+s)/d}px`}),T=new L.TextLayer({textContentSource:g.streamTextContent(),container:t,viewport:g.getViewport({scale:k})});await T.render();t.style.width=v1.width*k+'px';t.style.height=v1.height*k+'px';e.append(t);/* 오린 곳 밖의 글자는 뺀다 */for(const x of T.textDivs){const y=(parseFloat(x.style.top)/100*v1.height+(parseFloat(x.style.getPropertyValue('--font-height'))||8)/2)*k-(a*H+s)/d;if(y<0||y>h)x.remove()}look(n)}
  return e}
let pw=0,pt=0;if($('#prob'))new ResizeObserver(()=>{const w=$('#prob').clientWidth;if(!w)return;if(stale){pw=w;fill();return}if(w==pw)return;const was=pw;pw=w;if(was&&popen){clearTimeout(pt);pt=setTimeout(probs,250)}}).observe($('#prob'));
/* 교재의 문제 옆에 놓는 단추. 쪽 여백이 좁으면(휴대폰) "답"만 적는다 */
const shown=n=>phone.matches?popen==n&&S.view=='prob'&&opened(n).length>0:peek?.n==n;
function qas(n){const d=dv(n);if(!d||!B.ans)return;d.querySelectorAll('.qa').forEach(x=>x.remove());const[c0,c1]=pair?cutOf(n-B.off):[0,B.crop[1]],left=c0>1-c1,c=left?c0:c1,room=left?c0:1-c1,slim=room*d.clientWidth<58||d.clientWidth>vc.clientWidth+2;for(const q of PROBS)if(q.p+B.off==n&&has(q.n)){const on=shown(q.n),tight=slim||q.box,x=q.box?q.box[0][4]:tight&&!left&&!pair?PC[1]:c;d.append(el('button',{class:'qa'+(tight?' slim':'')+(q.box?'':left?' left':pair?' right':''),'aria-pressed':String(on),'aria-label':`문제 ${q.n} ${on?'답 접기':'답 보기'}`,style:`left:${x*100}%;top:${((q.y+.0095)*100).toFixed(2)}%`,on:{click:()=>reveal(q.n)}},tight?'답':on?'답 접기':'답 보기'))}}
const qaAll=()=>{if(V?.pagesCount)for(const v of V.getCachedPageViews?[...V.getCachedPageViews()]:[])qas(v.id)};
function reveal(n){if(!phone.matches)return beside(peek?.n==n?null:n);if(shown(n)){S.open[n]=[];keep();probs();return}want=n;S.open[n]=[...has(n)];tab('prob')}
/* 메모 */
const saveM=()=>{writeM();if(V)for(const n of new Set(V.getCachedPageViews?[...V.getCachedPageViews()].map(v=>v.id):[]))marks(n)};
function addMemo(q=''){const s=q?pickSpot:spot(vc.clientHeight*.3);const now=Date.now(),m={id:now.toString(36)+Math.random().toString(36).slice(2,5),p:s.p,f:+s.f.toFixed(4),q:q.length>300?q.slice(0,300)+'…':q,t:'',at:now,u:now};memos.push(m);saveM();if(!S.side)side(true);tab('memo');const e=$(`#memo [data-id="${m.id}"]`);e?.scrollIntoView({block:'nearest'});e?.querySelector('textarea').focus()}
function memo(){pullM();const box=$('#memo');const all=()=>memos.map(m=>{const s=at(LIST,m.p,m.f);return[`[책 ${pl(m.p)}${s?`, ${s.n} ${s.ko||s.en}`:''}]`,m.q&&'> '+m.q.replace(/\n+/g,'\n> '),m.t].filter(Boolean).join('\n')}).join('\n\n');
  box.replaceChildren(el('div',{class:'row'},el('button',{class:'btn',on:{click:()=>addMemo()}},'지금 자리에 메모'),memos.length?el('button',{class:'btn',on:{click:()=>copyText(all(),'메모를 모두 복사했습니다')}},'모두 복사'):null),memos.length?'':el('p',{class:'empty'},'교재에서 글을 선택한 뒤 “메모”를 누르면 그 글과 함께 적을 수 있습니다. 메모는 저절로 저장됩니다.'),
    ...memos.map(m=>{const s=at(LIST,m.p,m.f),ta=el('textarea',{'aria-label':'메모',placeholder:'메모'});ta.value=m.t;ta.oninput=()=>{m.t=ta.value;m.u=Date.now();const i=memos.findIndex(x=>x.id==m.id);if(i<0)memos.push(m);else memos[i]=m;writeM()};const r=el('section',{class:'mm','data-id':m.id},el('div',{class:'mh'},el('a',{role:'link',tabindex:'0',on:{click:()=>jump({p:m.p,y:m.f})}},`${pl(m.p)}${s?` · ${s.n} ${s.ko||s.en}`:''}`),el('button',{on:{click:()=>{const d={id:m.id,gone:1,u:Math.max(Date.now(),age(m)+1)};gone.set(m.id,d);memos.splice(memos.indexOf(m),1);saveM();const u=el('section',{class:'mm'},'지웠습니다. ',el('button',{class:'btn',on:{click:()=>{gone.delete(m.id);m.u=Math.max(Date.now(),d.u+1);memos.push(m);saveM();memo()}}},'되돌리기'));r.replaceWith(u)}}},'지우기')),m.q?el('q',{},m.q):null,ta);return r}))}
function marks(n){const d=dv(n);if(!d)return;d.querySelectorAll('.mk').forEach(x=>x.remove());for(const m of memos)if(m.p+B.off==n)d.append(el('button',{class:'mk',style:`top:${m.f*100}%`,title:m.t||m.q||'메모','aria-label':'메모 열기',on:{click:()=>{if(!S.side)side(true);tab('memo');$(`#memo [data-id="${m.id}"]`)?.scrollIntoView({block:'start'})}}}))}
/* 번역: 고른 대목을 옆에서 한글로 옮긴다 (tr.js). 옮긴 글은 저장하지 않는다 */
const cards=[];let lit=null;const trO={base:new URL(B.tr||B.share||'',document.baseURI).href,has:k=>!!target(k)};
const where=c=>{const s=at(LIST,c.p,c.f);return`책 ${pl(c.p)}${s?` · ${s.n?s.n+' ':''}${s.ko||s.en}`:''}`};
function shade(n){const d=dv(n);if(!d)return;d.querySelectorAll('.hl').forEach(x=>x.remove());for(const r of lit?.R||[])if(r.n==n)d.append(el('i',{class:'hl',style:`left:${r.x*100}%;top:${r.y*100}%;width:${r.w*100}%;height:${r.h*100}%`}))}
function light(c){const old=new Set((lit?.R||[]).map(r=>r.n));lit=c;for(const n of new Set([...old,...(c?.R||[]).map(r=>r.n)]))shade(n)}
/* 글자 층의 차례가 쪽에 놓인 차례와 다른 책이 있다(별행식과 머리글이 쪽의 끝에 온다). 고른 첫 줄과 끝 줄 사이에 놓인 글자만 남긴다 */
function band(r){if(!B.bare)return()=>true;const E=[[r.startContainer,r.startOffset,1],[r.endContainer,r.endOffset-1,0]].map(([n,i])=>{const q=document.createRange(),pg=(n.nodeType==1?n:n.parentElement).closest('.page');if(n.nodeType==3){i=Math.max(0,Math.min(n.length-1,i));q.setStart(n,i);q.setEnd(n,i+1)}else q.selectNode(n);return{n:+pg?.dataset.pageNumber,c:q.getBoundingClientRect()}}),one=E[0].n==E[1].n,top=one?Math.min(E[0].c.top,E[1].c.top):E[0].c.top,low=one?Math.max(E[0].c.bottom,E[1].c.bottom):E[1].c.bottom;
  return(n,c)=>{const y=(c.top+c.bottom)/2;return(n!=E[0].n||y>top-2)&&(n!=E[1].n||y<low+2)}}
/* 고른 자리를 줄마다 한 칸으로 */
function lines(r){const R=[],ok=band(r);for(const tl of document.querySelectorAll('.textLayer')){if(!r.intersectsNode(tl))continue;const o=tl.getBoundingClientRect(),n=+tl.closest('.page').dataset.pageNumber,w=document.createTreeWalker(tl,4);for(let x;x=w.nextNode();){if(!r.intersectsNode(x)||x.parentElement.matches('a')||!x.nodeValue.trim())continue;const q=document.createRange();q.setStart(x,x==r.startContainer?r.startOffset:0);q.setEnd(x,x==r.endContainer?r.endOffset:x.length);for(const c of q.getClientRects()){if(c.width<1||!ok(n,c))continue;const b={n,x:(c.left-o.left)/o.width,y:(c.top-o.top)/o.height,w:c.width/o.width,h:c.height/o.height},l=R.find(l=>l.n==n&&b.y+b.h/2>l.y&&b.y+b.h/2<l.y+l.h&&b.x<l.x+l.w+.06&&b.x+b.w>l.x-.06);if(l){const X=Math.max(l.x+l.w,b.x+b.w),Y=Math.max(l.y+l.h,b.y+b.h);l.x=Math.min(l.x,b.x);l.y=Math.min(l.y,b.y);l.w=X-l.x;l.h=Y-l.y}else R.push(b)}}}return R}
/* 글리프 표가 없는 책에서는 식을 글자로 읽을 수 없다. 고른 줄을 읽는 사람의 PDF에서 그려 글과 함께 보낸다. 첫 줄의 앞과 끝 줄의 뒤는 가린다 */
async function photo(R){const N=[...new Set(R.map(l=>l.n))].sort((a,b)=>a-b),P=[];for(const n of N){const l=R.filter(x=>x.n==n),g=await doc.getPage(n),v=g.getViewport({scale:1}),a=Math.max(0,Math.min(...l.map(x=>x.y))-.002),b=Math.min(1,Math.max(...l.map(x=>x.y+x.h))+.003),c0=Math.max(0,Math.min(B.crop[0],...l.map(x=>x.x-.01))),c1=Math.min(1,Math.max(B.crop[1],...l.map(x=>x.x+x.w+.01))),k=Math.min(2.4,1500/((b-a)*v.height)),W=v.width*k,H=v.height*k,c=el('canvas');c.width=Math.round((c1-c0)*W);c.height=Math.round((b-a)*H);const x=c.getContext('2d');await g.render({canvas:c,canvasContext:x,viewport:g.getViewport({scale:k,offsetX:-c0*W,offsetY:-a*H})}).promise;x.fillStyle='#fff';
    const row=q=>l.filter(x=>x.y<q.y+q.h/2&&x.y+x.h>q.y+q.h/2),hide=(x0,x1,q)=>x.fillRect((x0-c0)*W,(q.y-a-.001)*H,(x1-x0)*W,(q.h+.001)*H);if(n==N[0]){const q=l.reduce((p,x)=>x.y<p.y?x:p);hide(c0,Math.min(...row(q).map(x=>x.x))-.002,q)}if(n==N.at(-1)){const q=l.reduce((p,x)=>x.y+x.h>p.y+p.h?x:p);hide(Math.max(...row(q).map(x=>x.x+x.w))+.002,c1,q)}
    P.push(c.toDataURL('image/jpeg',.86));c.width=0}return P}
async function translate(r){const size=(B.bare?rawText(r):r.toString()).replace(/\s+/g,' ').trim().length;if(size<2)return;if(size>TR.MAX)return toast(`한 번에 ${TR.MAX.toLocaleString()}자까지 옮길 수 있습니다. 지금 고른 것은 ${size.toLocaleString()}자입니다.`);
  const R=lines(r);await Promise.all([...new Set(R.map(x=>x.n))].map(look));const src=pdfText(r);if(!src||!R.length)return;if(src.length>TR.LONG)return toast('식이 많아서 한 번에 옮기기에는 깁니다. 조금 짧게 골라 주세요.');
  const same=cards.find(c=>c.src==src&&c.st!='err'&&c.st!='stop');const c=same||{src,R,p:R[0].n-B.off,f:R[0].y,terms:TR.termsIn(src,B.terms||[]),pics:B.bare?await photo(R):null,out:'',st:'new'};if(same)cards.splice(cards.indexOf(same),1);cards.unshift(c);cards.splice(TR.KEEP).forEach(x=>x.ac?.abort());getSelection().removeAllRanges();$('#back').hidden=true;if(!S.side)side(true);tab('tr');$('#tr').scrollTop=0;light(c);
  if(phone.matches)requestAnimationFrame(()=>{place(c.p,c.f,vc.clientHeight*.1);const s=spot();S.p=s.p;S.f=s.f;keep()});if(!same)run(c)}
async function run(c){c.ac=new AbortController();c.st='run';c.out='';c.end=null;trans();TR.mathReady(trO.base).catch(()=>{});let t=0;const draw=()=>{t=0;if(c.body)TR.paint(c.body,c.out,c.st=='run',trO)};
  try{c.end=await TR.ask(c.src,c.terms,x=>{c.out+=x;if(!t)t=setTimeout(draw,60)},c.ac.signal,c.pics);c.st='done'}catch(e){c.st=c.ac.signal.aborted?'stop':'err';c.err=e}clearTimeout(t);draw();trans()}
function card(c){const old=c.el;c.body??=el('div',{class:'book tb',lang:'ko'});const b=(t,f)=>el('button',{class:'btn',on:{click:f}},t);
  const d=el('section',{class:'tc '+c.st},el('header',{},el('a',{role:'link',tabindex:'0',on:{click:()=>{jump({p:c.p,y:c.f});light(c)}}},where(c)),c.st=='run'?el('button',{on:{click:()=>c.ac.abort()}},'멈추기'):el('button',{on:{click:()=>{cards.splice(cards.indexOf(c),1);if(lit==c)light(cards[0]||null);trans()}}},'닫기')),c.body,
    c.st=='run'?el('p',{class:'wait',role:'status'},c.out?'옮기는 중':'옮기고 있습니다. 몇 초 걸립니다.'):null,c.st=='err'?el('p',{class:'bad',role:'alert'},TR.why(c.err)):null,c.st=='stop'?el('p',{class:'wait'},'멈추었습니다.'):null,c.end?.cut?el('p',{class:'bad'},'글이 길어서 끝이 잘렸습니다. 조금 짧게 골라 주세요.'):null,
    c.st!='run'?el('div',{class:'row'},c.out?b('복사',()=>copyText(window.bookText(c.body),'옮긴 글을 복사했습니다')):null,b(c.st=='done'?'다시 옮기기':'다시',()=>run(c))):null,
    c.st!='run'&&c.terms.length?el('details',{class:'gl'},el('summary',{},`이 대목의 용어 ${c.terms.length}개`),el('ul',{},...c.terms.map(([e,k])=>el('li',{},el('span',{lang:'en'},e),' '+k)))):null,c.end?el('p',{class:'fee'},TR.cost(c.end)):null);
  c.el=d;return d}
function trans(){const box=$('#tr');if(!cards.length){box.replaceChildren(el('p',{class:'empty'},`교재에서 글을 ${touch.matches?'길게 눌러 고른':'드래그한'} 뒤 “번역”을 누르면 한글로 옮긴 글이 여기에 나옵니다. 한 번에 한두 문단, ${TR.MAX.toLocaleString()}자까지입니다.`),el('p',{class:'empty'},(B.bare?'고른 글과 그 자리의 그림은':'고른 글은')+' 사이트에 설정한 모델로 보냅니다. 옮긴 글은 저장하지 않으므로 화면을 새로 고치면 사라집니다.'));return}const y=box.scrollTop;box.replaceChildren(...cards.map(card));box.scrollTop=y}
const blank=n=>{const p=n-B.off;if(!(B.blank||[]).some(([a,b])=>p>=a&&p<=b)||dv(n).querySelector('.blank'))return;dv(n).append(el('p',{class:'blank'},`책 ${p}쪽은 이 PDF에 그림이 들어 있지 않습니다. 스캔할 때 빠진 쪽입니다.`))};
function fill(){const v=phone.matches?S.view:S.t;if(v=='tr')trans();if(v=='prob'){const w=want;want=null;if(w){popen=w;pch=chap(w)}else if(curq){const c=chap(curq);if(pch!=c||phone.matches&&popen!=curq)popen=curq;pch=c}else if(!pch&&cur?.ch)pch=cur.ch;probs();const go=()=>$(`#prob .pr[data-n="${w||curq}"]`)?.scrollIntoView({block:w?'start':'nearest'});if(w||curq)go();if(w)Promise.all([...document.querySelectorAll('#prob .an .ans')].map(a=>a.ready)).then(()=>requestAnimationFrame(go))}if(v=='memo')memo()}

/* ── 고르고 복사하기 ── */
const inTL=n=>(n?.nodeType==1?n:n?.parentElement)?.closest?.('.textLayer');let pickSpot=null;
/* PDF 글자 층은 토막과 줄로 되어 있다. 줄을 이어 문단으로 만들고, 붙임표로 갈린 낱말을 잇고, 첨자는 ^와 _로 적는다 */
/* 쪽을 미리 읽어 둔다: 글자 자리에서 식을 LaTeX로 되살리려고 (tex.js) */
const PG=new Map();let GT=null;
async function look(n){if(B.scan||B.plain||B.bare||!doc||PG.has(n))return PG.get(n);try{GT??=fetch('glyphs.json',{credentials:'same-origin'}).then(r=>r.json()).then(j=>(j.hy=new Set(j.hy),j)).catch(()=>null);const G=await GT;if(!G)return;const raw=await rawPage(await doc.getPage(n),L.OPS);if(raw.g.length>40&&raw.g.filter(g=>G.f[g[0]]).length<raw.g.length*.8)return;const v={B:blocks(raw,G,n-B.off),hy:G.hy,w:B.sheet[0]};PG.set(n,v);if(PG.size>14)PG.delete(PG.keys().next().value);return v}catch(e){console.warn('쪽 읽기',n,e)}}
function bookText(r){const P=[];let hy;for(const tl of document.querySelectorAll('.textLayer')){if(!r.intersectsNode(tl))continue;const pg=PG.get(+tl.closest('.page').dataset.pageNumber);if(!pg)return null;hy=pg.hy;const o=tl.getBoundingClientRect(),k=pg.w/o.width,R=[],w=document.createTreeWalker(tl,4);
    for(let n;n=w.nextNode();){if(!r.intersectsNode(n)||n.parentElement.matches('a'))continue;const a=n==r.startContainer?r.startOffset:0,b=n==r.endContainer?r.endOffset:n.length;if(a>=b)continue;const q=document.createRange();q.setStart(n,a);q.setEnd(n,b);for(const c of q.getClientRects())if(c.width>.5)R.push([(c.left-o.left)*k-.6,(c.right-o.left)*k+.6,(c.top-o.top)*k-1.5,(c.bottom-o.top)*k+1.5])}
    const hit=n=>{const x=(n.x0+n.x1)/2,y=n.k=='X'?(n.top+n.bot)/2:n.y-n.s*.25;return R.some(q=>x>=q[0]&&x<=q[1]&&y>=q[2]&&y<=q[3])};P.push({B:pg.B,hit})}
  try{return P.length?copyOut(P,hy).trim()||null:null}catch(e){console.warn(e);return null}}
const pdfText=r=>bookText(r)||rawText(r);
function rawText(r){const ok=band(r),out=[];let line=null;const push=()=>{if(line?.t.trim())out.push(line);line=null};
  for(const tl of document.querySelectorAll('.textLayer')){if(!r.intersectsNode(tl))continue;const o=tl.getBoundingClientRect(),w=document.createTreeWalker(tl,5,{acceptNode:n=>n.nodeType==3||n.nodeName=='BR'?1:n.matches('a.rf')?2:3});
    for(let n;n=w.nextNode();){if(!r.intersectsNode(n))continue;if(n.nodeName=='BR'){push();continue}let a=0,b=n.length;if(n==r.startContainer)a=r.startOffset;if(n==r.endContainer)b=r.endOffset;const s=n.nodeValue.slice(a,b);if(!s)continue;
      const e=n.parentElement,c=e.getBoundingClientRect();if(!ok(+tl.closest('.page').dataset.pageNumber,c))continue;const h=parseFloat(getComputedStyle(e).fontSize)/o.width*B.sheet[0],y=(c.bottom-o.top)/o.width*B.sheet[0],x0=(c.left-o.left)/o.width,x1=(c.right-o.left)/o.width;line||={t:'',x0,x1,h:0,y,tl};
      if(s.trim()&&line.h&&h<line.h*.82&&Math.abs(y-line.y)<line.h){const k=(c.top+c.bottom)/2<line.my?'^':'_';line.t+=(line.sc==k?'':k)+s;line.sc=k}else{line.t+=s;if(s.trim()){line.sc='';if(h>line.h){line.h=h;line.y=y;line.my=(c.top+c.bottom)/2}}}line.x0=Math.min(line.x0,x0);line.x1=Math.max(line.x1,x1)}push()}
  let t='',pr=null;for(const l of out){let s=l.t.replace(/[ﬀ-ﬄ]/g,c=>({ﬀ:'ff',ﬁ:'fi',ﬂ:'fl',ﬃ:'ffi',ﬄ:'ffl'})[c]).replace(/\s+/g,' ').trim();s=s.replace(/([_^])(\S{2,}?)(?=[\s,.;:)\]=]|$)/g,'$1{$2}');if(!pr)t=s;else{const full=pr.x1>B.crop[1]-.045,body=l.x0<pr.x0+.012||l.tl!=pr.tl;t+=full&&body&&Math.abs(l.h-pr.h)<1.2?/[a-z]-$/.test(t)&&/^[a-z]/.test(s)?(t=t.slice(0,-1),s):' '+s:'\n'+s}pr=l}return t}
async function copyText(t,msg){try{await navigator.clipboard.writeText(t);toast(msg)}catch{const a=el('textarea',{style:'position:fixed;opacity:0'});a.value=t;document.body.append(a);a.select();document.execCommand('copy');a.remove();toast(msg)}}
document.addEventListener('copy',e=>{const s=getSelection();if(!s.rangeCount||s.isCollapsed||!inTL(s.anchorNode)&&!inTL(s.focusNode))return;const t=pdfText(s.getRangeAt(0));if(!t)return;e.clipboardData.setData('text/plain',t);e.preventDefault();e.stopImmediatePropagation()},true);
let sb=0;document.addEventListener('selectionchange',()=>{clearTimeout(sb);sb=setTimeout(selbar,220)});vc.addEventListener('scroll',()=>{if(!touch.matches)$('#selbar').hidden=true},{passive:true});
let lastR=null;
function selbar(){const s=getSelection(),b=$('#selbar');if(!s.rangeCount||s.isCollapsed||!inTL(s.anchorNode)||!s.toString().trim()){b.hidden=true;return}const r=s.getRangeAt(0),R=[...r.getClientRects()].filter(c=>c.width>1);if(!R.length)return;lastR=r.cloneRange();b.hidden=false;const w=b.offsetWidth,H=b.offsetHeight,v=vc.getBoundingClientRect(),V=R.filter(c=>c.bottom>v.top&&c.top<v.bottom),z=V[V.length-1]||v;
  if(touch.matches){/* 손잡이와 휴대폰의 고르기 메뉴를 가리지 않게: 아래에 두고, 고른 글이 거기까지 내려오면 위로 옮긴다 */const low=innerHeight-H-(phone.matches?66:20),hit=y=>V.some(c=>c.bottom+34>y&&c.top-8<y+H);b.style.left=(innerWidth-w)/2+'px';b.style.top=(S.view=='tr'||!hit(low)||hit(v.top+8)?low:v.top+8)+'px'}
  else{b.style.left=Math.max(8,Math.min(innerWidth-w-8,z.right-w/2))+'px';b.style.top=Math.max(v.top+8,Math.min(innerHeight-H-12,z.bottom+H+12<innerHeight?z.bottom+9:z.top-H-9))+'px'}}
$('#selbar').addEventListener('pointerdown',e=>e.preventDefault());$('#selbar').addEventListener('click',e=>{const s=getSelection(),r=s.rangeCount&&!s.isCollapsed?s.getRangeAt(0):lastR,a=e.target.dataset.a;if(!r||!a)return;$('#selbar').hidden=true;if(a=='tr')return translate(r.cloneRange());const t=pdfText(r);if(a=='copy')copyText(t,'복사했습니다');else{const tl=inTL(r.startContainer),o=tl.getBoundingClientRect(),c=[...r.getClientRects()].find(c=>c.width>1);pickSpot={p:+tl.closest('.page').dataset.pageNumber-B.off,f:Math.max(0,((c||o).top-o.top)/o.height)};s.removeAllRanges();addMemo(t)}});

/* ── 파일 고르기 ── */
function pick(msg=''){const box=$('#pick');box.hidden=false;const inp=el('input',{type:'file',accept:'application/pdf,.pdf',id:'file',on:{change:()=>inp.files[0]&&take(inp.files[0])}});
  const say=ACC?['고른 파일은 내 계정에만 저장됩니다. 같은 계정으로 로그인한 다른 기기에서는 고르지 않아도 바로 열립니다.','초대한 사람에게는 보이지 않습니다.']:['고른 PDF는 이 브라우저에만 저장됩니다. 사이트로 올라가지 않으므로 다른 사람은 볼 수 없고, 사이트 주인도 볼 수 없습니다.','다른 기기에서는 그 기기에서 한 번 더 골라 주세요. 읽던 자리와 메모는 내 계정을 따라갑니다.'];
  box.replaceChildren(el('div',{},el('h1',{},`${B.name} PDF를 한 번만 골라 주세요`),B.full?el('p',{class:'full'},B.full):null,msg?el('p',{class:'bad'},msg):null,...say.map(t=>el('p',{},t)),inp,el('label',{class:'big',for:'file'},'PDF 고르기'),doc?el('button',{class:'big two',on:{click:()=>box.hidden=true}},'그만두기'):B.plain?el('a',{class:'more',href:'/books/#how'},'교재 사용법'):null,B.own&&!doc?el('p',{class:'end'},twice('목록에서 지우기','메모까지 지우려면 한 번 더 누르세요',async()=>{await B.forget();location.assign('/')})):null))}
/* 처음 연 사람에게 한 번만 */const welcome=()=>{if(B.plain&&!ls.get('reader-tour',0)){ls.set('reader-tour',1);tour()}};
async function take(f){const box=$('#pick'),bar=el('progress',{max:1,value:0});if(!/\.pdf$/i.test(f.name)&&f.type!='application/pdf')return pick('PDF 파일이 아닙니다.');
  if(new TextDecoder().decode(await f.slice(0,1024).arrayBuffer()).indexOf('%PDF')<0)return pick('PDF로 읽히지 않는 파일입니다.');const keepIt=async()=>{box.replaceChildren(el('div',{},el('h1',{},'이 기기에 저장하고 있습니다'),bar));try{let m=await store.save(B.id,f,v=>bar.value=v);const d=await openDoc(m);m=await store.setPages(B.id,m,d.numPages)||m;if(B.plain){box.querySelector('h1').textContent='차례와 쪽 번호를 읽고 있습니다';bar.removeAttribute('value')}m=await survey(d,m);show(d);fileLine();share(m,true);welcome()}catch(e){await store.drop(B.id).catch(()=>{});fail(e)}},fail=e=>{console.warn(e);pick(e?.name=='QuotaExceededError'?'이 기기에 저장할 자리가 모자랍니다. 자리를 비운 뒤 다시 골라 주세요.':e?.name=='PasswordException'?'암호가 걸린 PDF입니다.':'파일을 열지 못했습니다. 비공개(시크릿) 창이라면 보통 창에서 열어 주세요.')};
  try{const d=await openDoc(null,f),np=d.numPages;d.loadingTask.destroy();if(!B.plain&&np!=B.pages){const o=B.eds.find(e=>e.pages==np&&e.id!=B.id);box.replaceChildren(el('div',{},el('h1',{},o?`${o.name} 파일 같습니다`:'다른 파일 같습니다'),el('p',{},`이 차례는 ${B.pages}쪽짜리 PDF에 맞춰져 있는데, 고른 파일은 ${np}쪽입니다. 그대로 쓰면 번호를 눌렀을 때 엉뚱한 쪽으로 갑니다.`),el('button',{class:'big',on:{click:()=>pick()}},'다시 고르기'),el('button',{class:'big two',on:{click:keepIt}},'그대로 쓰기')));return}
    await keepIt()}catch(e){fail(e)}}
{const b=$('#book');for(const t of['dragover','dragenter'])b.addEventListener(t,e=>{if(!$('#pick').hidden){e.preventDefault();$('#pick').classList.add('drag')}});b.addEventListener('dragleave',()=>$('#pick').classList.remove('drag'));b.addEventListener('drop',e=>{if($('#pick').hidden)return;e.preventDefault();$('#pick').classList.remove('drag');const f=e.dataTransfer.files[0];if(f)take(f)})}
/* 다른 기기에서 바뀐 것을 받는다. 사이트(keep.js)가 계정 값을 localStorage에 넣고 cancelable 'keep:moved'를 보내면, 새로 고치지 않고 여기서 옮긴다. 읽는 중에 옮기지 않는 것은 keep.js가 가린다 */
function pull(back){writeM();const n=only(ls.get(KEY,{}),GO);if(n.p){const was=shift(),far=Math.abs(n.p+n.f-S.p-S.f);Object.assign(S,n);last[KEY]=pack(GO);if(shift()!=was){index();panel()}if(V?.pagesCount&&far>.002){place(S.p,S.f);seen();$('#back').hidden=true;if(back&&far>.5)toast(`다른 기기에서 보던 ${pl(S.p)}으로 옮겼습니다`)}}if(!document.activeElement?.matches('#memo textarea'))fill()}
window.keepLive=true;addEventListener('keep:moved',e=>{e.preventDefault();const k=e.detail?.keys;if(!k||k.includes(KEY)||k.includes(MEMO))pull(e.detail?.live&&e.detail.came)});addEventListener('storage',e=>{if(e.key==MEMO){writeM();if(!document.activeElement?.matches('#memo textarea'))fill()}});
function ready(){lw=vc.clientWidth;seen();window.READER={V,S,shot,PROBS,cards,jump,spot,T,pdfText,rawText,look,PG,copyText};document.body.dataset.ready='1'}

addEventListener('keydown',e=>{if(e.key=='Escape'){if(peek&&$('#find').hidden&&$('#toc').hidden)beside(null);finder(false);toc(false);return}const i=e.target.closest?.('input,textarea,select');if((e.metaKey||e.ctrlKey)&&e.key=='f'&&!B.scan){e.preventDefault();finder(true);return}if(i||e.metaKey||e.ctrlKey||e.altKey)return;if(e.key=='/'){e.preventDefault();finder(true)}else if((e.key=='ArrowRight'||e.key=='ArrowLeft')&&V&&!e.target.closest('#side,#split')){e.preventDefault();$('#back').hidden=true;const s=spot(vc.clientHeight*.3);place(Math.max(1-B.off,Math.min(B.pages-B.off,s.p+(e.key=='ArrowRight'?1:-1))),0);seen(true)}});
document.addEventListener('pointerdown',e=>{if(!$('#toc').hidden&&!e.target.closest('#toc,#btoc,#where'))toc(false)});
if(!TR)document.querySelectorAll('[data-t=tr],[data-a=tr]').forEach(b=>b.remove());if(B.plain)document.querySelectorAll('[data-t=prob]').forEach(b=>b.remove());side(S.side);{const c=at(LIST,S.p,S.f+.2);if(c?.ch)pch=c.ch}tab(phone.matches?'book':S.t);
(async()=>{let m=null,r;try{m=await store.info(B.id)}catch{}
  if(!m&&ACC){const box=$('#pick');box.hidden=false;box.replaceChildren(el('div',{},el('h1',{},'교재를 불러오고 있습니다')));r=await store.remote(B.id);if(r)m=await store.adopt(B.id,r)}
  if(!m){pick();return}
  try{const d=await openDoc(m);if(!m.pages)m=await store.setPages(B.id,m,d.numPages)||{...m,pages:d.numPages};m=await survey(d,m);show(d);fileLine();share(m,false,r);welcome()}catch(e){console.warn(e);pick(m.up?'내 계정에 저장해 둔 교재를 받지 못했습니다. 연결을 확인하고 새로 고치거나, 파일을 다시 골라 주세요.':'저장해 둔 파일을 열지 못했습니다. 다시 골라 주세요.')}})();
