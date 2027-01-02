/* PDF 한 쪽에서 글자(글꼴, 코드, 자리, 크기)와 가로선을 읽는다. pdf.js의 그리기 명령을 따라간다.
   좌표는 쪽 왼쪽 위가 (0,0)인 pt. 글꼴 파일은 꺼내지 않는다. */
const mul=(m,n)=>[m[0]*n[0]+m[2]*n[1],m[1]*n[0]+m[3]*n[1],m[0]*n[2]+m[2]*n[3],m[1]*n[2]+m[3]*n[3],m[0]*n[4]+m[2]*n[5]+m[4],m[1]*n[4]+m[3]*n[5]+m[5]];
export async function rawPage(page,OPS){
  const {fnArray:F,argsArray:A}=await page.getOperatorList(),H=page.view[3],X0=page.view[0],out=[],rules=[];const names={};
  const name=id=>names[id]??=(page.commonObjs.has(id)?page.commonObjs.get(id).name||'':'');
  let s={m:[1,0,0,1,0,0],cs:0,ws:0,h:1,ld:0,rise:0,font:'',z:0,dir:1};const st=[];let tm=[1,0,0,1,0,0],lm=tm;
  const path=(b)=>{if(!b)return;const p=[[b[0],b[1]],[b[2],b[3]]].map(([x,y])=>[s.m[0]*x+s.m[2]*y+s.m[4],s.m[1]*x+s.m[3]*y+s.m[5]]);const x0=Math.min(p[0][0],p[1][0])-X0,x1=Math.max(p[0][0],p[1][0])-X0,yt=H-Math.max(p[0][1],p[1][1]),yb=H-Math.min(p[0][1],p[1][1]);if(yb-yt<1&&x1-x0>2)rules.push([x0,x1,yt])};
  for(let i=0;i<F.length;i++){const a=A[i];switch(F[i]){
    case OPS.save:st.push({...s});break;case OPS.restore:if(st.length)s=st.pop();break;case OPS.transform:s.m=mul(s.m,a);break;
    case OPS.paintFormXObjectBegin:st.push({...s});if(a[0])s.m=mul(s.m,a[0]);break;case OPS.paintFormXObjectEnd:if(st.length)s=st.pop();break;
    case OPS.beginText:tm=lm=[1,0,0,1,0,0];break;case OPS.setTextMatrix:tm=lm=[...(a.length==6?a:a[0])];break;
    case OPS.moveText:lm=mul(lm,[1,0,0,1,a[0],a[1]]);tm=lm;break;case OPS.setLeadingMoveText:s.ld=-a[1];lm=mul(lm,[1,0,0,1,a[0],a[1]]);tm=lm;break;case OPS.nextLine:lm=mul(lm,[1,0,0,1,0,s.ld]);tm=lm;break;case OPS.setLeading:s.ld=-a[0];break;
    case OPS.setCharSpacing:s.cs=a[0];break;case OPS.setWordSpacing:s.ws=a[0];break;case OPS.setHScale:s.h=a[0]/100;break;case OPS.setTextRise:s.rise=a[0];break;case OPS.setFont:s.font=name(a[0]);s.z=a[1];break;
    case OPS.showText:for(const g of a[0]){if(typeof g=='number'){tm=mul(tm,[1,0,0,1,-g*s.z*s.h/1000,0]);continue}const w=g.width*s.z/1000,M=mul(s.m,mul(tm,[1,0,0,1,0,s.rise]));const z=Math.sqrt(Math.abs(M[0]*M[3]-M[1]*M[2]))*s.z;const adv=(w+s.cs+(g.isSpace?s.ws:0))*s.h;if(Math.abs(M[1])<.1*Math.abs(M[0])&&M[0]>0)out.push([s.font,g.originalCharCode,M[4]-X0,H-M[5],z,M[4]-X0+w*s.h*M[0],g.unicode]);tm=mul(tm,[1,0,0,1,adv,0])}break;
    case OPS.constructPath:path(a[2]);break;case OPS.rectangle:path([a[0],a[1],a[0]+a[2],a[1]+a[3]]);break}}
  return{g:out,rules}}
