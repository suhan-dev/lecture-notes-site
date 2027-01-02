/* 글자 자리에서 LaTeX 식을 만든다. 분수, 근호, 첨자, 큰 괄호, 행렬, 여러 줄을 알아본다.
   tool/mathparse.py와 draft.py를 브라우저용으로 옮기고, 합 기호 첨자, 세로 점, 큰 중괄호 읽기를 고쳤다. 복사에는 이쪽을 쓴다. */
const REL=new Set(['=','<','>','\\simeq','\\equiv','\\le','\\ge','\\sim','\\approx','\\to','\\longrightarrow','\\leftrightarrow','\\Rightarrow','\\ne','\\propto','\\ll','\\gg','\\doteq','\\in']);
const OPN={parenleft:'(',bracketleft:'[',braceleft:'\\{',angbracketleft:'\\langle'},CLS={parenright:')',bracketright:']',braceright:'\\}',angbracketright:'\\rangle'};
const LIMS=new Set(['\\sum','\\prod','\\lim','\\max','\\min']),FUN=new Set('sin cos tan cot sec csc exp log ln det lim arg sinh cosh tanh min max dim'.split(' ')),OPS={tr:'\\tr',Tr:'\\Tr',Re:'\\Re',Im:'\\Im'};
const LIG={ﬁ:'fi',ﬂ:'fl',ﬀ:'ff',ﬃ:'ffi',ﬄ:'ffl'},lig=u=>LIG[u]??u;
const mk=(t,u,x0,x1,y,top,bot,s,f,k,inner=null)=>({t,u,x0,x1,y,top,bot,s,f,k,inner}),xc=n=>(n.x0+n.x1)/2;
const min=(a,f)=>a.reduce((m,x)=>Math.min(m,f(x)),Infinity),max=(a,f,d=-Infinity)=>a.length?a.reduce((m,x)=>Math.max(m,f(x)),-Infinity):d;
const least=(a,f)=>{let b=a[0],v=f(a[0]);for(const x of a.slice(1)){const w=f(x);if(w<v){b=x;v=w}}return b};
const by=f=>(a,b)=>{const p=f(a),q=f(b);return p<q?-1:p>q?1:0};
const bk=(a,f)=>[...a].sort(by(f)),drop=(a,...bs)=>{const s=new Set(bs.flat());return a.filter(x=>!s.has(x))};
const box=(ns,t,y,s,k='Z')=>mk(t,'',min(ns,n=>n.x0),max(ns,n=>n.x1),y,min(ns,n=>n.top),max(ns,n=>n.bot),s,'',k,ns);
const size=(ns,d=10)=>max(ns.filter(n=>n.k!='X'),n=>n.s,d);

/* 글꼴 이름표(번호 → 글자) */
export function nodes(raw,tab){const out=[];for(const[f,c,x,y,z,x1]of raw){const e=tab.g[tab.f[f]?.[c]];if(!e)continue;const[t,u,k,b]=e;if(u==' '||u=='\u00a0')continue;
    if(b){out.push(mk(t,u,x+b[0]*z,x+b[1]*z,y,y+b[2]*z,y+b[3]*z,z,f,'X'));continue}
    if(k=='X'){out.push(mk(t,u,x,x1,y,y-.8*z,y+.25*z,z,f,'X'));continue}
    let a,d;if(/CMSY|MTSY/.test(f)){a=u=='√'?.04:.75;d=u=='√'?.96:'|⟩⟨{}'.includes(u)?.25:.05}else{a=/\p{Lu}|\p{Nd}/u.test(u)||'bdfhklt()[]/|'.includes(u)?.7:.46;d='gjpqy()[]/|,;Q'.includes(u)?.22:0}
    out.push(mk(t,u,x,x1,y,y-a*z,y+d*z,z,f,k))}return out}

const wrap=n=>n.k=='B'?`\\mathbf{${n.t}}`:n.k=='BI'?`\\boldsymbol{${n.t}}`:n.k=='C'?`\\mathcal{${n.t}}`:n.t;
function accents(ns){const E=['=','\\equiv','\\in'];
  for(const a of ns.filter(n=>n.t=='\\to'))for(let m;m=ns.find(n=>n.u=='−'&&Math.abs(n.y-a.y)<1&&n.x0<a.x0&&n.x1>a.x0-.3);){a.t='\\longrightarrow';a.x0=m.x0;ns=drop(ns,m)}
  for(const a of ns.filter(n=>n.u=='̸')){let b=ns.filter(n=>n!==a&&E.includes(n.t)&&Math.abs(xc(n)-xc(a))<6&&Math.abs(n.y-a.y)<4);if(!b.length)b=ns.filter(n=>E.includes(n.t)&&n.x0-a.x0>-1&&n.x0-a.x0<9&&Math.abs(n.y-a.y)<4);if(b.length){b[0].t={'=':'\\ne','\\equiv':'\\not\\equiv','\\in':'\\notin'}[b[0].t];ns=drop(ns,a)}}
  const AC={'ˆ':'hat','¯':'bar','˜':'tilde','˙':'dot'},used=new Set();
  for(const a of ns){if(!AC[a.u])continue;const c=ns.filter(b=>b!==a&&!AC[b.u]&&b.k!='X'&&b.x0-1.8<=xc(a)&&xc(a)<=b.x1+1.8&&b.y-a.y>-4&&b.y-a.y<4.5);if(!c.length)continue;const b=least(c,b=>Math.abs(xc(b)-xc(a)));used.add(a);if(b.t=='h'&&a.u=='¯')b.t='\\hbar';else{b.t=`\\${AC[a.u]}{${wrap(b)}}`;b.k='Z'}}
  return ns.filter(n=>!used.has(n))}
/* 세로 점, 비스듬한 점 */
function dots(ns){const d=ns.filter(n=>n.u=='.'),used=new Set(),add=[];for(const a of d){if(used.has(a))continue;const nx=(p,ok)=>d.find(q=>!used.has(q)&&q!==p&&q.y-p.y>1.5&&q.y-p.y<5.5&&ok(q.x0-p.x0));for(const[t,ok]of[['\\vdots',x=>Math.abs(x)<.6],['\\ddots',x=>x>2&&x<5.5]]){const b=nx(a,ok),c=b&&nx(b,ok);if(c){for(const q of[a,b,c])used.add(q);const m=box([a,b,c],t,b.y,10);add.push(m);break}}}return add.length?[...ns.filter(n=>!used.has(n)),...add]:ns}
function braces(ns,rs){const tips=ns.filter(n=>n.t.startsWith('bracehtip')).sort((a,b)=>Math.round(a.y)-Math.round(b.y)||a.x0-b.x0);if(!tips.length)return[ns,rs];
  for(let i=0;i+3<tips.length;i+=4){const q=tips.slice(i,i+4),x0=q[0].x0,x1=q[3].x1,y=(min(q,n=>n.top)+max(q,n=>n.bot))/2,under=q[0].t.includes('upleft');rs=rs.filter(r=>!(Math.abs(r[2]-y)<4&&r[0]>x0-2&&r[1]<x1+2));
    const ins=ns.filter(n=>x0-2<xc(n)&&xc(n)<x1+2&&!q.includes(n)),a=ins.filter(n=>n.y<y&&y-n.y<22),b=ins.filter(n=>n.y>y&&n.y-y<22);let[body,lb]=under?[a,b]:[b,a];lb=lb.filter(n=>n.s<9);if(!body.length){ns=drop(ns,q);continue}
    const ar=rs.filter(r=>body.some(n=>r[0]-1<xc(n)&&xc(n)<r[1]+1&&Math.abs(r[2]-n.y)<16)&&Math.abs(r[2]-y)>4);const m=box(body,(under?'\\underbrace':'\\overbrace')+`{${tex(body,ar)}}`+(lb.length?(under?'_':'^')+`{${stack(lb)}}`:''),base(body),10);rs=drop(rs,ar);ns=[...drop(ns,q,body,lb),m]}
  return[ns,rs]}
const stack=ns=>{const l=lines(ns);return l.length<2?tex(ns):`\\substack{${l.map(row).join(' \\\\ ')}}`};
export function fractions(ns,rules){ns=dots(ns);let rs=rules.map(r=>[...r]);[ns,rs]=braces(ns,rs);
  const items=rs.map(r=>[r[1]-r[0],r,ns.find(n=>(n.u=='√'||n.t.startsWith('radical'))&&Math.abs(n.x1-r[0])<3&&Math.abs(n.top-r[2])<2.5)]).sort((a,b)=>a[0]-b[0]);
  for(const[w,r,rad]of items){if(rad){const bot=rad.bot+2,inn=ns.filter(n=>n!==rad&&r[0]-1<=xc(n)&&xc(n)<=r[1]+1&&r[2]-1.5<=n.top&&n.bot<=bot+3);if(!inn.length)continue;const m=box([rad,...inn],`\\sqrt{${tex(inn)}}`,base(inn),size(inn));m.top=r[2];ns=[...drop(ns,rad,inn),m];continue}
    const up=ns.filter(n=>r[0]-1.2<=xc(n)&&xc(n)<=r[1]+1.2&&n.bot<=r[2]+1.6&&r[2]-n.bot<(n.s<9&&n.k!='X'?12:9.5)&&n.y<r[2]),dn=ns.filter(n=>r[0]-1.2<=xc(n)&&xc(n)<=r[1]+1.2&&n.top>=r[2]-1.6&&n.top-r[2]<(n.s<9&&n.k!='X'?12:9.5)&&n.y>r[2]);
    if(up.length&&dn.length){const z=size([...up,...dn]);ns=[...drop(ns,up,dn),box([...up,...dn],`\\frac{${tex(up)}}{${tex(dn)}}`,r[2]+.26*z,z,'F')]}
    else{const o=w>14?dn:dn.filter(n=>n.top-r[2]<9.5);if(o.length&&w<40&&r[2]-min(o,n=>n.top)<2)ns=[...drop(ns,o),box(o,`\\overline{${tex(o)}}`,base(o),max(o,n=>n.s))]}}
  return ns}
export function base(ns){const z=size(ns),big=ns.filter(n=>n.s>.93*z&&n.k!='X');if(!big.length)return max(ns,n=>n.y);const c=new Map();for(const n of big){const k=Math.round(n.y);c.has(k)?c.get(k).push(n):c.set(k,[n])}let b=null;for(const v of c.values())if(!b||v.length>b.length)b=v;return b[0].y}
export function bigdelims(ns){const PRE=[...Object.keys(OPN),...Object.keys(CLS),'vextend','braceex'];
  for(;;){const xs=ns.filter(n=>n.k=='X'&&PRE.some(p=>n.t.startsWith(p)));if(!xs.length)return ns;const cols=[];
    for(const n of xs){if(n.t=='braceex')continue;const l=n.t.includes('left'),p=/^brace\w+(tp|mid|bt)$/.test(n.t),c=cols.find(c=>c.l==l&&(Math.abs(c.x-n.x0)<4||n.t.endsWith('ex')&&Math.abs(c.x1-n.x1)<1||p&&c.p&&Math.abs(c.x-n.x0)<7));c?c.v.push(n):cols.push({x:n.x0,x1:n.x1,l,p,v:[n]})}
    for(const n of xs){if(n.t!='braceex')continue;const c=cols.filter(c=>c.p&&Math.abs(xc(c.v[0])-xc(n))<7);c.length?least(c,c=>Math.abs(xc(c.v[0])-xc(n))).v.push(n):cols.push({x:n.x0,x1:n.x1,l:false,v:[n]})}
    let col=[];for(const{v:v0}of cols){const v=bk(v0,n=>n.top);let run=[v[0]];for(const n of v.slice(1)){const g=n.top-run[run.length-1].bot<3;if(g&&!/[gG]$/.test(v[0].t)||g&&n.t.startsWith('vextend'))run.push(n);else{col.push(run);run=[n]}}col.push(run)}
    const sym=run=>{const t=run[0].t;for(const[p,s]of[...Object.entries(OPN),...Object.entries(CLS)])if(t.startsWith(p))return[s,p in OPN];if(t.startsWith('brace'))return run.some(q=>q.t.includes('left'))?['\\{',true]:['\\}',false];return['|',null]};
    col=bk(col,r=>r[0].x0);const I=col.map(r=>[r,...sym(r),min(r,n=>n.x0),max(r,n=>n.x1),min(r,n=>n.top),max(r,n=>n.bot)]);let pair=null;
    for(let j=0;j<I.length&&!pair;j++){const b=I[j];if(b[2]===true)continue;for(let i=j-1;i>=0;i--){const a=I[i];if(a[2]===false)break;if(Math.min(a[6],b[6])-Math.max(a[5],b[5])>.5*Math.min(a[6]-a[5],b[6]-b[5])){pair=[a,b];break}}}
    if(!pair){for(const[r,s,o,,x1,t,bt]of I){if(!o||s!='\\{'||bt-t<17)continue;const inn=ns.filter(n=>!r.includes(n)&&n.x0>=x1-1&&(n.k=='X'||n.k=='D'||n.k=='F'?(n.top+n.bot)/2:n.y)>t-3&&n.y<bt+6),L=inn.length?lines(inn):[];const mid=(t+bt)/2+2.5;if(L.length>1&&(bt-t>26||L.every(l=>Math.abs(base(l)-mid)>3.2)))return bigdelims([...drop(ns,r,inn),box([...r,...inn],`\\begin{cases} ${L.map(row).join(' \\\\ ')} \\end{cases}`,(t+bt)/2+2.5,10)])}
      for(const[r,s,,,,t,bt]of I)ns=[...drop(ns,r),box(r,(bt-t<14?'\\big':bt-t<20?'\\Big':'\\bigg')+s,(t+bt)/2+2.5,10,'D')];return ns}
    const[a,b]=pair,inn=ns.filter(n=>a[4]-1.5<=xc(n)&&xc(n)<=b[3]+1.5&&!a[0].includes(n)&&!b[0].includes(n)&&(n.k=='X'?(n.top+n.bot)/2>a[5]-1&&(n.top+n.bot)/2<a[6]+1:n.y>a[5]-4&&n.y<a[6]+6)),rows=inn.length?lines(inn):[],L=a[1],R=b[1];let t;
    if(rows.length>1&&L!='\\{'){const env={'(':'pmatrix','[':'bmatrix','|':'vmatrix'}[L],body=grid(rows);t=env?`\\begin{${env}} ${body} \\end{${env}}`:`\\left${L}\\begin{matrix} ${body} \\end{matrix}\\right${R}`}
    else if(rows.length>1)t=`\\left\\{\\begin{aligned} ${rows.map(r=>tex(r)).join(' \\\\ ')} \\end{aligned}\\right${R}`;else t=`\\left${L} ${inn.length?tex(inn):''} \\right${R}`;
    const m=box([...a[0],...b[0],...inn],t,(a[5]+a[6])/2+2.5,10);m.x1=b[4];ns=[...drop(ns,a[0],b[0],inn),m]}}
export function lines(ns){if(!ns.length)return[];const z=size(ns),big=bk(ns.filter(n=>n.s>.93*z&&n.k!='X'),n=>n.y),rows=[];for(const n of big){const r=rows[rows.length-1];if(r&&n.y-r[r.length-1].y<4.2)r.push(n);else rows.push([n])}if(!rows.length)return[ns];
  for(const n of ns)if(n.k=='F'&&n.s<=.93*z&&rows.every(r=>Math.abs(r[0].y-n.y)>5)&&!ns.some(m=>m!==n&&m.x1<=n.x0+1&&n.x0-m.x1<4&&Math.abs(m.y-n.y)<10))rows.push([n]);rows.sort((a,b)=>a[0].y-b[0].y);
  const S=ns.filter(m=>LIMS.has(m.t)&&m.k=='X');const ys=rows.map(r=>r.map(n=>n.y).sort((a,b)=>a-b)[r.length>>1]),out=rows.map(r=>[...r]),in_=new Set(rows.flat());for(const n of ns){if(in_.has(n))continue;const u=n.k=='X'?null:S.find(m=>m.x0-9<xc(n)&&xc(n)<m.x1+9&&(n.y>m.y+5.5&&n.y<m.y+11||n.y<m.y-10&&n.y>m.y-15)),X=n.k=='X'||u,c=X?((u||n).top+(u||n).bot)/2:n.y;let bi=0,bv=Infinity;ys.forEach((y,i)=>{const v=Math.abs((X?y-2.5:y)-c);if(v<bv){bv=v;bi=i}});out[bi].push(n)}return out}
function grid(rows){const cells=rows.map(r=>{r=bk(r,n=>n.x0);let cur=[r[0]];const cs=[];for(const n of r.slice(1))if(n.x0-max(cur,m=>m.x1)>6.5){cs.push(cur);cur=[n]}else cur.push(n);cs.push(cur);return cs});
  const n=Math.max(...cells.map(c=>c.length)),mid=c=>(c[0].x0+max(c,m=>m.x1))/2,cx=cells.find(c=>c.length==n).map(mid);return cells.map(cs=>{const w=Array(n).fill('');for(const c of cs){const x=mid(c);let i=0;cx.forEach((v,k)=>{if(Math.abs(v-x)<Math.abs(cx[i]-x))i=k});w[i]=(w[i]+' '+tex(c)).trim()}return w.join(' & ')}).join(' \\\\ ')}
export function tex(ns,rules=[]){ns=accents(dots([...ns]));if(rules.length)ns=fractions(ns,rules);ns=bigdelims(ns);if(!ns.length)return'';const l=lines(ns);return l.length>1?l.map(row).join(' \\\\ '):row(ns)}
export function row(ns){const y=base(ns),z=size(ns);let main=bk(ns.filter(n=>'XFD'.includes(n.k)||n.s>.93*z&&Math.abs(n.y-y)<4.5),n=>n.x0),rest=drop(ns,main);
  for(let i=0;i+2<main.length;i++){const q=main.slice(i,i+3),w=q.map(n=>n.u).join('');if(['lim','max','min'].includes(w)&&q.every(n=>'RT'.includes(n.k))&&q[2].x0-q[0].x1<9&&rest.some(n=>q[0].x0-12<xc(n)&&xc(n)<q[2].x1+12&&n.y>y+4))main.splice(i,3,box(q,'\\'+w,y,z,'X'))}
  const lim=new Map(),scr=new Map(),push=(M,m,i,n)=>{if(!M.has(m))M.set(m,[[],[]]);M.get(m)[i].push(n)},EQ=new Set(['=','\\leftrightarrow','\\to','\\longrightarrow','\\simeq']);
  /* 합 기호 둘이 붙어 있으면 첨자 뭉치를 가까운 쪽에 준다 */
  const near=new Map();{const L=main.filter(m=>LIMS.has(m.t));if(L.length>1)for(const lo of[0,1]){let g=[];const put=()=>{if(g.length){const x=(g[0].x0+g[g.length-1].x1)/2;const m=least(L,m=>Math.abs(xc(m)-x));for(const n of g)near.set(n,m)}g=[]};for(const n of bk(rest.filter(n=>lo?n.y>y+5.5:n.y<y-7.5),n=>n.x0)){if(g.length&&n.x0-g[g.length-1].x1>1.6)put();g.push(n)}put()}}
  for(const m of main){if(!EQ.has(m.t))continue;let g=[];const put=()=>{if(g.length>1&&g[0].x0<m.x0+1&&g[g.length-1].x1>m.x1-1&&Math.abs((g[0].x0+g[g.length-1].x1)/2-xc(m))<4){for(const n of g)push(lim,m,0,n);rest=drop(rest,g)}g=[]};for(const n of bk(rest.filter(n=>n.y<m.y-4.5&&n.x1>m.x0-24&&n.x0<m.x1+24),n=>n.x0)){if(g.length&&n.x0-g[g.length-1].x1>2.6)put();g.push(n)}put()}
  for(const n of[...rest])for(const m of main){if(LIMS.has(m.t)&&(!near.has(n)||near.get(n)===m||Math.abs(xc(near.get(n))-xc(n))>=(near.get(n).x1-near.get(n).x0)/2+9)&&m.x0-9<xc(n)&&xc(n)<m.x1+9&&(n.y<m.y-7.5||n.y>m.y+5.5)&&!(n.x0>m.x1+.5&&n.y<m.y+5.5)){push(lim,m,n.y<m.y?0:1,n);rest=drop(rest,n);break}if(EQ.has(m.t)&&m.x0-1<xc(n)&&xc(n)<m.x1+1&&n.y<m.y-3){push(lim,m,0,n);rest=drop(rest,n);break}}
  for(const n of rest){const c=main.filter(m=>m.x0<xc(n));const m=c.length?c[c.length-1]:main[0];if(!m)continue;const up=!'XFZ'.includes(m.k)?n.y<y-1:n.y<(m.top+m.bot)/2+1.5;push(scr,m,up?0:1,n)}
  const out=[];for(let i=0;i<main.length;i++){let n=main[i],t;const i0=i;
    if('RT'.includes(n.k)&&/^[A-Za-zﬁﬂ]$/.test(n.u||'')){let j=i,w=n.u;while(j+1<main.length&&main[j+1].k==n.k&&/^[A-Za-zﬁﬂ\-,’–]$/.test(main[j+1].u||'')&&main[j+1].x0-main[j].x1<1&&!main[j+1].t.startsWith('\\')&&!scr.has(main[j])){j++;w+=main[j].u}
      let tail='';while(w&&',-–'.includes(w[w.length-1])&&w.length>1){tail=w[w.length-1]+tail;w=w.slice(0,-1)}w=w.replace(/ﬁ/g,'fi').replace(/ﬂ/g,'fl');t=(FUN.has(w)?'\\'+w:OPS[w]?OPS[w]:w.length==1||n.k=='R'?`\\mathrm{${w}}`:`\\text{${w}}`)+tail;if(out.length&&n.x0-main[i-1].x1>Math.min(2,.2*n.s)&&t.startsWith('\\text'))t='\\ '+t;i=j;n=main[j]}
    else if(n.t=='contintegraldisplay')t='\\oint';else if(n.t.startsWith('integral'))t='\\int';else if(LIMS.has(n.t))t=n.t;else if(n.k=='X')t=n.t.includes('vextend')?'\\big|':'';else if(n.u=='-')t='\\text{-}';else if(n.u==','&&'TR'.includes(n.k)&&i+1<main.length&&main[i+1].x0-n.x1>3)t=',\\ ';else t=wrap(n);
    if(i0>0&&/^\\(text|mathrm)\{[^}]{2,}\}[,.;:]?$/.test(out[out.length-1]?.replace(/^\\(q?quad|) ?/,'')||'')&&!t.startsWith('\\ ')&&main[i0].x0-main[i0-1].x1>Math.min(2,.2*main[i0].s)&&main[i0].x0-main[i0-1].x1<=7.5)t='\\ '+t;
    if(i0>0&&main[i0].k!='X'){const g=main[i0].x0-max(ns.filter(m=>m.x0<main[i0].x0-.01),m=>m.x1,1e9);if(g>14)t='\\qquad '+t;else if(g>7.5)t='\\quad '+t}
    let[up,dn]=scr.get(n)||[[],[]];if(lim.has(n)){const[u2,d2]=lim.get(n);if(LIMS.has(n.t)){up=[...up,...u2];dn=[...dn,...d2]}else{const s=tex(u2);t=n.t=='='&&['.','\\cdot','˙'].includes(s)?'\\doteq':n.t=='\\longrightarrow'&&!s.includes('\\\\')?`\\xrightarrow{${s}}`:`\\stackrel{${s.includes('\\\\')?`\\substack{${s}}`:s}}{${t}}`}}
    if(dn.length)t+='_'+br(dn);if(up.length){const s=tex(up),p=s.match(/^'+/)?.[0];t+=p&&p==s?s:p?p+'^{'+s.slice(p.length)+'}':'^'+(s.length==1?s:`{${s}}`)}out.push(t)}
  let s='';for(const t of out){const last=s.trim().split(/\s+/).pop();s+=(s&&/\\[A-Za-z]+$/.test(s)&&/^[A-Za-z]/.test(t)||REL.has(t)||s.trim()&&REL.has(last)?' ':'')+t}return tidy(s)}
const br=ns=>{const s=tex(ns);return s.length==1?s:`{${s}}`};
const NO='rangle|langle|sum|int|equiv|to|left|right|big|Big|frac|quad|qquad',IN=x=>`((?:[^|\\\\<>=]|\\\\(?!${x})[A-Za-z]+(?![A-Za-z])|\\\\[,;{} ])*?)`;
const R1=new RegExp(`\\|${IN(NO)}\\\\rangle ?`,'g'),R2=new RegExp(`\\\\langle ?${IN(NO+'|ket')}\\\\ket\\{`,'g'),R3=new RegExp(`\\\\langle ?${IN(NO+'|ket')}\\|(?!\\\\rangle)`,'g'),R4=new RegExp(`\\\\langle ?${IN('rangle|langle|sum|int|ket|left|right|big')}\\\\rangle ?`,'g');
function tidy(s){s=s.replace(R1,'\\ket{$1}').replace(R2,'\\braket{$1}{').replace(R3,'\\bra{$1}').replace(R4,'\\ev{$1}').replace(/\\mathbf\{([A-Za-z0-9])\}/g,'\\vb{$1}').replace(/\\hat\{\\vb\{(.)\}\}/g,'\\vu{$1}').replace(/\\boldsymbol\{(\\[a-z]+)\}/g,'\\bs{$1}');
  while(/(\\text\{[^{}]*)\}([,.;:]?)\\ \\text\{/.test(s))s=s.replace(/(\\text\{[^{}]*)\}([,.;:]?)\\ \\text\{/g,'$1$2 ');
  return s.replace(/\\text\{-\}((?:,\\ )?)\\text\{/g,'$1\\text{-').replace(/(\\leftrightarrow|=|\\to|\\simeq) ?\\ (?=\\text)/g,'$1 ').replace(/(\\cdot ?){3}/g,'\\cdots ').replace(/(?<!\d)\.\.\./g,'\\ldots ').replace(/ +/g,' ').replace(/\{ /g,'{').trim()}
function splitRel(s,pat,start=false){let d=0;const P=new RegExp(pat,'y'),hit=i=>{P.lastIndex=i;return P.test(s)};
  for(let i=0;i<s.length;){if(s.startsWith('\\left',i)&&!s.startsWith('\\leftr',i)){d++;i+=6;continue}if(s.startsWith('\\right',i)&&!s.startsWith('\\righta',i)){d--;i+=7;continue}if(s.startsWith('\\begin',i))d++;if(s.startsWith('\\end',i))d--;const c=s[i],p=s[i-1];if(c=='{'&&p!='\\')d++;else if(c=='}'&&p!='\\')d--;else if(d==0&&hit(i)&&p!='_'&&p!='^')return i;if(start&&i==0&&!hit(0))return null;i++}return null}

/* ── 본문 한 줄 → 글과 $식$ ── */
const isL=n=>n.k=='T'&&(/\p{L}/u.test(n.u)||'“”‘’–—-?!:&'.includes(n.u)||n.u in LIG),alpha=u=>/^\p{L}$/u.test(u),digit=u=>/^\d$/.test(u),ascii=u=>/^[\x00-\x7f]*$/.test(u);
function textaccents(ns){let out=[...ns];const C={'¨':'\u0308','´':'\u0301','`':'\u0300','ˆ':'\u0302','˜':'\u0303','ˇ':'\u030c','¸':'\u0327'};
  for(const a of ns){const c=C[a.u];if(!c||!'TIB'.includes(a.k))continue;const b=ns.filter(n=>n!==a&&n.k==a.k&&alpha(n.u)&&n.x0-1.5<=xc(a)&&xc(a)<=n.x1+1.5&&Math.abs(n.y-a.y)<4);if(!b.length)continue;if(a.k!='T'&&!ns.some(n=>n.k==a.k&&alpha(n.u)&&n!==b[0]&&(Math.abs(n.x0-b[0].x1)<.8||Math.abs(b[0].x0-n.x1)<.8)))continue;const w=least(b,n=>Math.abs(xc(n)-xc(a))),u=(w.u.replace('ı','i')+c).normalize('NFC');if(u.length==1){w.u=w.t=u;out=drop(out,a)}}return out}
export function inline(ns,rules,y,fns=null){ns=fractions(accents(textaccents(ns)),rules);if(ns.some(n=>n.k=='X'&&!n.t.includes('integral')&&n.t!='\\sum'&&n.t!='\\prod'))ns=bigdelims(ns);ns=bk(ns,n=>n.x0);
  const onb=n=>Math.abs(n.y-y)<1.2&&(n.s>9.3||'FZD'.includes(n.k))||'FXD'.includes(n.k)||n.k=='Z'&&n.s>9.3,K=[],em={},N=ns.length;
  for(let i=0;i<N;){const n=ns[i],ib=n.k=='I'||n.k=='B';if(ib&&onb(n)&&(alpha(n.u)||n.k=='B'&&digit(n.u))&&ascii(n.u)||n.u in LIG&&ib){const k=n.k;let j=i;const words=[n.u];while(j+1<N&&ns[j+1].k==k&&onb(ns[j+1])&&(ascii(ns[j+1].u)||ns[j+1].u in LIG||'–’é'.includes(ns[j+1].u))){if(ns[j+1].x0-ns[j].x1>1.3)words.push('');j++;words[words.length-1]+=ns[j].u}
      if(Math.max(...words.map(w=>w.replace(/[^A-Za-zﬁﬂ]/g,'').length))>=(k=='I'?3:2)||k=='B'&&words.every(w=>/^\d*$/.test(w))){while(j>i&&',.;:'.includes(ns[j].u))j--;for(let q=i;q<=j;q++)em[q]=k}i=j+1}else i++}
  ns.forEach((n,i)=>{if(em[i])K.push(em[i]);else if(isL(n)&&onb(n))K.push('t');else if(n.k=='T'&&onb(n))K.push('d');else if(!onb(n)){let j=i-1;while(j>=0&&!onb(ns[j]))j--;const p=ns[j];K.push(n.k=='T'&&digit(n.u)&&(j==i-1||K[i-1]=='f')&&n.y<y-2&&p&&('tIB'.includes(K[j])||'.,;:”)’?'.includes(p.u||'\0')||K[j]=='d'&&!digit(p.u))?'f':'s')}else K.push('m')});
  K.forEach((k,i)=>{if(K[i]!='s')return;let j=i-1;while(j>=0&&'sf'.includes(K[j]))j--;if(j>=0&&K[j]=='d'&&'0123456789)]|'.includes(ns[j].u))while(j>=0&&K[j]=='d'&&'0123456789.)]|'.includes(ns[j].u))K[j--]='m';else if(j>=0&&K[j]=='t'&&i-1==j&&alpha(ns[j].u))K[j]='m'});
  const gap=i=>ns[i+1].x0-max(ns.slice(Math.max(0,i-5),i+1),m=>m.x1),ms=i=>K[i]=='m'||K[i]=='s',M2=n=>REL.has(n.t)||['\\times','+','-'].includes(n.t);
  for(let ch=true;ch;){ch=false;for(let i=0;i<N;i++){if(K[i]!='d')continue;const u=ns[i].u,lm=i>0&&ms(i-1),rm=i+1<N&&ms(i+1),gl=i>0?gap(i-1):99,gr=i+1<N?gap(i):99,set=()=>{K[i]='m';ch=true};if(!u)continue;
      if(digit(u)&&(lm&&(gl<1.4||('RS'.includes(ns[i-1].k)||REL.has(ns[i-1].t))&&ns[i-1].t!=')'&&ns[i-1].t!=']')||rm&&(gr<1.4||M2(ns[i+1]))))set();
      else if('./!'.includes(u)&&lm&&gl<1&&gr<1&&i+1<N&&(rm||digit(ns[i+1].u)))set();else if('|=+*/<>;'.includes(u)&&rm&&lm&&gl<4)set();
      else if(')]|!'.includes(u)&&lm&&gl<1.2){let j=i,seg='';while(j>0&&ms(j-1)){j--;seg=ns[j].u+seg}const o={')':'(',']':'['}[u],ct=c=>seg.split(c).length;if(o&&ct(o)>ct(u))set()}
      else if('(['.includes(u)&&rm&&gr<1.2){const c={'(':')','[':']'}[u];let j=i+1,dep=1;while(j<N&&dep&&(ms(j)||K[j]=='d')){dep+=(ns[j].u==u)-(ns[j].u==c);j++}if(dep==0&&lm&&gl<1.2){for(let q=i;q<j;q++)K[q]='m';ch=true}}
      else if(u==','&&lm&&gl<1&&gr<2.2&&i+1<N&&(rm||digit(ns[i+1].u)))set()}}
  for(let i=0;i<N;i++)if(K[i]=='f'){let j=i;while(K[j+1]=='f')j++;if(fns&&!fns.has(ns.slice(i,j+1).map(m=>m.u).join('')))for(let q=i;q<=j;q++)K[q]='p';i=j}
  let out='';for(let i=0;i<N;){const k=K[i],sp=i>0&&gap(i-1)>1.25?' ':'';let j=i;const same=f=>{while(j+1<N&&f(j+1))j++};
    if(k=='m'||k=='s'){same(ms);const t='$'+tex(ns.slice(i,j+1))+'$';if(out.endsWith('$')&&!sp)out=out.slice(0,-1)+t.slice(1);else out+=sp+t}
    else if(k=='I'||k=='B'){same(q=>K[q]==k);let w='';for(let q=i;q<=j;q++)w+=(q>i&&gap(q-1)>1.25?' ':'')+ns[q].u;out+=sp+(k=='I'?'\\emph{':'\\textbf{')+w+'}'}
    else if(k=='p'){same(q=>K[q]=='p');out+=sp+'${}^{'+ns.slice(i,j+1).map(m=>m.u).join('')+'}$'}
    else if(k=='f'){same(q=>K[q]=='f');out+='\\fn{'+ns.slice(i,j+1).map(m=>m.u).join('')+'}'}
    else out+=sp+({'%':'\\%','&':'\\&','{':'\\{','}':'\\}'}[ns[i].u]??ns[i].u);i=j+1}
  return out.replace(/[ﬀ-ﬄ]/g,lig).replace(/\$\(\$(\w+)\$\)(\^)/g,'($1)$$$2').replace(/\b(tr|Tr|det|exp|Re|Im)\$\(/g,'$$\\$1(').replace(/\$\\sim ?(?=\d)/g,'${\\sim}').replaceAll('=$ $\\','= \\').replaceAll('$.$','.')}

/* ── 한 쪽을 제목, 본문 줄, 별행식, 그림 설명, 각주로 나눈다 ── */
const rowsOf=(ns,tol=1.3)=>{const R=[];for(const n of bk(ns,n=>n.y)){const r=R[R.length-1];if(r&&n.y-r[0].y<tol)r.push(n);else R.push([n])}return R},med=r=>r[0].y;
const NUM=/\((\d+\.\d+[a-z]?|[A-D]\.\d+(?:\.\d+)?[a-z]?)\)$/,str=r=>bk(r,n=>n.x0).map(n=>n.u).join('');
export function blocks(raw,tab,n){const g0=nodes(raw.g,tab),L=n%2?113.57:123.29,R=L+358.66,first=!raw.rules.some(q=>q[2]<44&&q[1]-q[0]>300),all=raw.rules.filter(q=>q[2]>50);let g=g0.filter(q=>q.y>(first?0:60));if(first)g=g.filter(q=>!(q.k=='M'&&q.y>600));
  let MY=g.filter(q=>q.k=='M');g=g.filter(q=>q.k!='M');const EV=[],fr=[],figs=[];for(const r of rowsOf(MY)){const m=str(r.filter(q=>q.x1<L-1)).match(/^(Fig|Table|Tab)\.?(\w+\.\d+)/);if(m)figs.push([r[0].y,m[1].slice(0,3),m[2]])}
  const big=rowsOf(g.filter(q=>q.k=='T'&&q.s>9.4)).filter(r=>min(r,q=>q.x0)<L+11&&max(r,q=>q.x1)-min(r,q=>q.x0)>150&&r.filter(isL).length>25);
  for(const[y,kind,num]of figs.sort((a,b)=>a[0]-b[0])){const keep=[];for(const r of rowsOf(MY.filter(q=>q.x0>L-1&&q.s<10.5&&y-4<q.y))){if(keep.length&&r[0].y-keep[keep.length-1][0].y>14.5)break;if(!keep.length&&Math.abs(r[0].y-y)>5)continue;keep.push(r)}
    const nc=keep.flat(),capb=max(nc,q=>q.y,y),extra=g.filter(q=>keep.some(r=>Math.abs(q.y-r[0].y)<4.5)&&q.y>y-6),above=[...big.filter(r=>r[0].y<y-10).map(r=>r[0].y),...fr.map(f=>f[1])],top=max(above,x=>x,48)+5;let region=g.filter(q=>top<q.y&&q.y<y-6),img=[top,y-9];
    if(kind!='Fig'){const lo=Math.min(...big.filter(r=>r[0].y>capb).map(r=>r[0].y),640)-9;region=g.filter(q=>capb+3<q.y&&q.y<lo&&q.s<9.6);img=[capb+3,max(region,q=>q.bot,capb)+6]}
    for(const z of nc){z.k=/BoldCond|SemiboldCond/.test(z.f)?'B':/CondIt/.test(z.f)?'I':'T';if(z.s>7.5)z.s=10}
    keep.forEach((r,i)=>{const ex=extra.filter(e=>least(keep,q=>Math.abs(q[0].y-e.y))===r);for(const e of ex)if(e.s>7.8)e.s=10;EV.push({y:r[0].y,type:'cap',num,lab:i?'':kind=='Fig'?`Figure ${num}. `:`Table ${num}. `,ns:[...r,...ex],rules:all.filter(q=>Math.abs(q[2]-r[0].y)<9)})});
    fr.push([img[0],Math.max(capb,img[1])]);g=drop(g,region,extra);MY=drop(MY,nc)}
  const inreg=y=>fr.some(([p,q])=>p-1<=y&&y<=q),rules=all.filter(r=>!inreg(r[2]));
  const small=rowsOf(g.filter(q=>q.k=='T'&&q.s>7.6&&q.s<8.4),1).filter(r=>min(r,q=>q.x0)<L+16&&r.length>4),lastb=max(rowsOf(g.filter(q=>q.k=='T'&&q.s>9.4)),r=>r[0].y,0),fz=small.filter(r=>r[0].y>lastb+4),fns=new Set(['?']);
  if(fz.length){const y0=Math.min(...fz.map(r=>r[0].y))-7.5,fg=g.filter(q=>q.y>y0);g=g.filter(q=>q.y<=y0);for(const r of fz){const rr=fg.filter(q=>least(fz,s=>Math.abs(s[0].y-q.y-(q.s<7?1.5:0)))===r),mkr=rr.filter(q=>q.x0<L+9&&q.s<7&&digit(q.u));for(const q of rr)q.s*=1.25;const num=str(mkr);if(num)fns.add(num);EV.push({y:r[0].y,type:'fn',num,ns:drop(rr,mkr),mark:mkr,rules:rules.filter(q=>Math.abs(q[2]-r[0].y)<8)})}}
  let prob=false;const heads=[];for(let r of rowsOf(MY,2.5)){r=bk(r,q=>q.x0);if(inreg(r[0].y))continue;let t='';r.forEach((q,i)=>{t+=(i&&q.x0-r[i-1].x1>1.3?' ':'')+lig(q.u)});const z=max(r,q=>q.s),no=/^\d+\.\d+$/.test(t);if(no&&r[0].x0<L+3&&z<11)prob=true;heads.push({y:r[0].y-(no&&z<11.5?4:0),type:no&&z<11.5?'prob':'head',t,ns:r})}EV.push(...heads);
  const prose=[];for(const r of rowsOf(g.filter(q=>q.s>9.4&&q.k!='X'))){const x0=min(r,q=>q.x0),x1=max(r,q=>q.x1),nl=r.filter(isL).length,num=NUM.test(str(r))&&x1>R-1.5;const run=heads.some(h=>h.type=='head'&&Math.abs(h.y-r[0].y)<2&&h.ns[0].x0<L+3);let ok=run||(x0<L+1.5||Math.abs(x0-L-10)<1.3)&&!(num&&nl<12);if((prob||x0<L+40)&&!ok)ok=nl>14&&nl>.45*r.length&&x0<L+70&&!num||prob&&L+15<x0&&x0<L+45&&nl>4&&!num;if(ok)prose.push([r[0].y,x0,x1])}
  const ys=prose.map(p=>p[0]),pr=new Map(ys.map(y=>[y,[]]));let rest=[];for(const q of g){if(ys.length){const X=q.k=='X',S=X&&(q.t=='\\sum'||q.t=='\\prod'),c=X&&!S?(q.top+q.bot)/2+2.5:q.y,y=least(ys,v=>Math.abs(v-c));if(Math.abs(y-q.y)<1.3||q.s<9.4&&q.y-y>-7&&q.y-y<4.5||X&&q.top>y-14&&q.bot<y+9||'ˆ¯˜˙'.includes(q.u||'\0')&&Math.abs(y-q.y)<4.5||q.u=='√'&&Math.abs(y-q.y)<3){pr.get(y).push(q);continue}}rest.push(q)}
  for(const[y,x0,x1]of prose)EV.push({y,type:'line',x0,x1,ns:pr.get(y),rules:rules.filter(r=>r[2]-y>-13&&r[2]-y<6),ind:Math.abs(x0-L-10)<1.5});
  const nums=[];for(const r of rowsOf(rest.filter(q=>q.k=='T'&&q.x0>R-48&&q.s>9.4))){const m=str(r).match(NUM);if(m&&max(r,q=>q.x1)>R-1.5){const nq=bk(r,q=>q.x0).slice(-m[0].length);nums.push([r[0].y,m[1],nq]);rest=drop(rest,nq)}}
  const bounds=[...ys,...heads.map(h=>h.y),...fr.flat()].sort((a,b)=>a-b),cl=new Map();for(const q of rest){const c=q.k=='X'?(q.top+q.bot)/2:q.y,k=bounds.filter(b=>b<c).length;cl.has(k)?cl.get(k).push(q):cl.set(k,[q])}
  for(const[k,ns]of cl){const lo=k?bounds[k-1]:0,hi=k<bounds.length?bounds[k]:700,rl=rules.filter(r=>lo<r[2]&&r[2]<hi),nn=nums.filter(q=>lo<q[0]&&q[0]<hi).sort((a,b)=>a[0]-b[0]);const flat=q=>q.inner?q.inner.flatMap(flat):[q];let ls;
    try{ls=lines(bigdelims(fractions(accents(ns),rl)))}catch{ls=[ns]}const yy=ls.map(base),G=[];
    if(nn.length>1){const ix=nn.map(q=>{let b=0;yy.forEach((v,i)=>{if(Math.abs(v-q[0])<Math.abs(yy[b]-q[0]))b=i});return b});let s=0;nn.forEach((q,i)=>{const e=i<nn.length-1?ix[i]+1:ls.length;G.push([q[1],ls.slice(s,Math.max(e,s+1)),q[2]]);s=Math.max(e,s+1)})}else G.push([nn[0]?.[1]||'',ls,nn[0]?.[2]||[]]);
    for(const[num,gl,nq]of G){if(!gl.length)continue;const fl=gl.flat().flatMap(flat);EV.push({y:base(gl[0]),type:'eq',num,t:align(gl),ns:fl,all:[...fl,...nq],y0:min(fl,q=>q.top),y1:max(fl,q=>q.bot)})}}
  return{ev:EV.sort((a,b)=>a.y-b.y),fns,L,R,rules,head:g0.filter(q=>!first&&q.y<=60)}}
function align(gl){const rr=gl.map(row);if(rr.length==1)return rr[0];const x=gl.map(l=>min(l,q=>q.x0)),A=(s,m)=>s.slice(0,m).trimEnd()+'&'+s.slice(m);
  if(rr.slice(1).some(s=>/^(=|\+|-|\\)/.test(s))||Math.max(...x)-Math.min(...x)>25)return'\\begin{aligned}\n'+rr.map((s,i)=>{const m=splitRel(s,'(=|\\\\simeq|\\\\equiv|\\\\to|\\\\leftrightarrow|\\\\le|\\\\ge|\\\\approx|\\\\doteq|\\\\Rightarrow)(?![a-z])',i>0);return m!=null?A(s,m):(i==0?'&':'&\\quad ')+s}).join(' \\\\\n')+'\n\\end{aligned}';
  const m=rr.map(s=>splitRel(s,'(=|\\\\leftrightarrow)'));return m.every(v=>v!=null)?'\\begin{aligned}\n'+rr.map((s,i)=>A(s,m[i])).join(' \\\\\n')+'\n\\end{aligned}':'\\begin{gathered}\n'+rr.join(' \\\\\n')+'\n\\end{gathered}'}
export function join(a,b,hy){if(!a)return b;if(/[a-zé]-$/.test(a)&&/^[a-z]/.test(b)){const l=a.match(/[A-Za-zé]+(?:-[A-Za-z]+)*-$/)[0].slice(0,-1).toLowerCase(),r=b.match(/^[a-zé]+/)[0];return hy.has(l+'-'+r)?a+b:a.slice(0,-1)+b}if(/[-–]$/.test(a)&&!a.endsWith(' –'))return a+b;return a+' '+b}

/* ── 복사 ── */
const arg=(s,i)=>{let d=0;for(let j=i;j<s.length;j++){if(s[j]=='\\'){j++;continue}if(s[j]=='{')d++;else if(s[j]=='}'&&--d==0)return[s.slice(i+1,j),j+1]}return[s.slice(i+1),s.length]};
const DEF={ket:a=>`|${a}\\rangle`,bra:a=>`\\langle ${a}|`,ev:a=>`\\langle ${a}\\rangle`,vb:a=>`\\mathbf{${a}}`,vu:a=>`\\hat{\\mathbf{${a}}}`,bs:a=>`\\boldsymbol{${a}}`};
/* 어느 편집기에나 붙도록 짧은 명령(\ket, \vb …)을 기본 LaTeX로 푼다 */
export function plain(s){let o='';for(let i=0;i<s.length;){const m=s.slice(i,i+9).match(/^\\(ket|bra|braket|ev|vb|vu|bs|tr|Tr)(?![A-Za-z])/);if(!m){o+=s[i++];continue}i+=m[0].length;if(m[1]=='tr'||m[1]=='Tr'){o+=`\\operatorname{${m[1]}}`;continue}const[a,e]=arg(s,i);if(m[1]=='braket'){const[b,f]=arg(s,e);o+=`\\langle ${plain(a)}|${plain(b)}\\rangle`;i=f}else{o+=DEF[m[1]](plain(a));i=e}if(/\\rangle$/.test(o)&&/[A-Za-z]/.test(s[i]||''))o+=' '}return o}
const words=t=>t.split(/(\$[^$]*\$)/).map((x,i)=>i%2?plain(x):x.replace(/\\fn\{([^}]*)\}/g,'[$1]').replace(/\\(?:emph|textbf)\{([^{}]*)\}/g,'$1').replace(/\\([%&{}#_])/g,'$1')).join('');
export const eqTex=e=>`$$${e.t.includes('\n')?'\n':''}${plain(e.t)}${e.num?` \\tag{${e.num}}`:''}${e.t.includes('\n')?'\n':''}$$`;
/* pages: [{B:blocks()의 결과, hit:(글자)=>고른 글자인가}] → 붙여 넣을 글 */
export function copyOut(pages,hy){const out=[],notes=[];let cur=null,left=0;const open=(type,t='')=>out.push(cur={type,t}),cl=ns=>ns.map(n=>({...n}));
  for(const{B,hit}of pages)for(const e of B.ev){const sel=e.ns.filter(n=>hit(n)),own=(e.mark||[]).some(hit);if(!sel.length)continue;
    if(e.type=='eq'){const k=n=>n.k!='X',a=e.ns.filter(k).length,b=sel.filter(k).length;if(!b)continue;if(b>=.55*a)open('eq',eqTex(e));else{const x0=min(sel,n=>n.x0),x1=max(sel,n=>n.x1);open('eq','$'+plain(tex(cl(e.ns.filter(n=>hit(n)||n.k=='X'&&xc(n)>x0&&xc(n)<x1)),B.rules||[]))+'$')}continue}
    const x0=min(sel,n=>n.x0),x1=max(sel,n=>n.x1),ns=cl(e.ns.filter(n=>xc(n)>=x0-.01&&xc(n)<=x1+.01));
    if(e.type=='head'){cur?.type=='head'?cur.t+=' '+headText(ns):open('head',headText(ns));cur.y=e.y;continue}if(e.type=='prob'){open('prob',headText(ns));continue}
    const t=words(inline(ns,e.rules,med(e.ns),B.fns));if(!t)continue;
    if(e.type=='fn'){const p=notes[notes.length-1];if(e.num&&sel[0]===bk(e.ns,n=>n.x0)[0]||own||!p)notes.push((e.num?`[${e.num}] `:'')+t);else notes[notes.length-1]=join(p,t,hy);continue}
    if(e.type=='cap'){if(cur?.type=='cap'&&cur.num==e.num)cur.t=join(cur.t,t,hy);else{open('cap',e.lab+t);cur.num=e.num}continue}
    if(cur?.type=='head'&&e.type=='line'&&Math.abs(cur.y-e.y)<2){cur.t+=' '+t;cur.type='p';continue}
    const item=/^([a-z]|\d+|[ivx]+)\. /.test(t)&&e.x0>B.L+3&&e.x0<B.L+45&&!e.ind||/^(\([a-z]\)|\d+\.|[a-z]\.) /.test(t)&&e.ind;
    if(!cur||['eq','cap','head'].includes(cur.type)||item||e.ind&&cur.type=='p')open(item?'li':'p',t);else cur.t=join(cur.t,t,hy)}
  return[...out.map(o=>o.t),...notes].join('\n\n')}
const headText=ns=>{let t='';ns=bk(ns,n=>n.x0);ns.forEach((q,i)=>{t+=(i&&q.x0-ns[i-1].x1>1.3?' ':'')+lig(q.u)});return t};
