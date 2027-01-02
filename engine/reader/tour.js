/* 처음 연 사람에게 단추 몇 개를 짚어 준다. 보이지 않는 단추는 건너뛴다 */
const $=s=>document.querySelector(s),phone=matchMedia('(max-width:899px)'),touch=matchMedia('(pointer:coarse)');
const STEPS=[
  ['#btoc','차례와 파일','책의 차례에서 고르면 그 자리로 갑니다. 맨 아래에는 파일 바꾸기, 쪽 번호 맞추기, 지우기가 있습니다.'],
  ['#pg','쪽 번호','번호를 적고 Enter를 누르면 그 쪽으로 갑니다. 책에 적힌 번호와 다르면 차례 아래의 “쪽 번호 맞추기”에서 고칩니다.'],
  ['#bfind','찾기','본문의 낱말이나 차례의 제목을 찾습니다. 스캔한 책은 제목과 쪽 번호로만 찾습니다.'],
  ['#zoom','크기','“맞춤”은 쪽 너비와 본문 너비를 번갈아 맞춥니다. 트랙패드에서 두 손가락으로도 키웁니다.'],
  ['#vc','복사와 메모',()=>`글을 ${touch.matches?'길게 눌러 고르면':'드래그하면'} “복사”와 “메모”가 나옵니다. 메모와 읽던 자리는 계정에 저장되어 다른 기기에서도 이어집니다.`],
];
export function start({side,toc,finder}){$('.tour')?.remove();toc(false);finder(false);
  const L=STEPS.filter(([q])=>$(q)?.getClientRects().length);let i=0;const ring=document.createElement('div'),box=document.createElement('div');ring.className='ring';box.className='tour';box.setAttribute('role','dialog');box.setAttribute('aria-live','polite');
  box.innerHTML='<h2></h2><p></p><div><small></small><button class="skip">그만 보기</button><button class="next"></button></div>';document.body.append(ring,box);const was=document.activeElement;
  const end=()=>{ring.remove();box.remove();removeEventListener('resize',put);removeEventListener('keydown',key,true);was?.focus?.({preventScroll:true})},key=e=>{if(e.key=='Escape'){e.stopPropagation();end()}};
  const put=()=>{const[q]=L[i],r=$(q).getBoundingClientRect(),big=q=='#vc',W=innerWidth,H=innerHeight,w=box.offsetWidth,h=box.offsetHeight;
    ring.hidden=big;ring.style.cssText=`left:${r.left-3}px;top:${r.top-1}px;width:${r.width+6}px;height:${r.height+2}px`;
    box.style.left=Math.max(12,Math.min(W-w-12,big?r.left+(r.width-w)/2:r.left+r.width/2-w/2))+'px';box.style.top=(big?Math.max(70,H*.5-h/2):r.bottom+14)+'px'};
  const show=()=>{const[,t,p]=L[i];box.setAttribute('aria-label',t);box.querySelector('h2').textContent=t;box.querySelector('p').textContent=typeof p=='function'?p():p;box.querySelector('small').textContent=`${i+1}/${L.length}`;box.querySelector('.next').textContent=i==L.length-1?'읽기 시작':'다음';box.querySelector('.skip').hidden=i==L.length-1;put();box.querySelector('.next').focus({preventScroll:true})};
  box.querySelector('.next').onclick=()=>{if(++i>=L.length)end();else show()};box.querySelector('.skip').onclick=end;addEventListener('resize',put);addEventListener('keydown',key,true);show()}
