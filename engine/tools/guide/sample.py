# 안내 그림과 시험에 쓰는 지어낸 교재: 내용은 모두 직접 쓴 것
secs=[("진동",[("단순 조화 진동","용수철에 매달린 질량 $m$의 물체를 평형 위치에서 $x$만큼 당겼다 놓으면, 물체는 되돌리는 힘 $F=-kx$를 받아 왕복한다. 운동 방정식은 \\[ m\\ddot x=-kx \\] 이고, $\\omega_0=\\sqrt{k/m}$으로 두면 해는 $x(t)=A\\cos(\\omega_0 t+\\phi)$이다. 진폭 $A$와 위상 $\\phi$는 처음 위치와 처음 속도가 정한다."),("에너지","운동 에너지와 퍼텐셜 에너지의 합은 시간이 지나도 변하지 않는다. \\[ E=\\tfrac12 m\\dot x^2+\\tfrac12 kx^2=\\tfrac12 kA^2 \\] 물체가 평형 위치를 지날 때에는 에너지가 모두 운동 에너지이고, 가장 멀리 있을 때에는 모두 퍼텐셜 에너지이다. 한 주기에 걸쳐 평균하면 둘은 서로 같다."),("감쇠 진동","속도에 비례하는 저항이 있으면 진폭은 시간에 따라 줄어든다. \\[ \\ddot x+2\\gamma\\dot x+\\omega_0^2x=0 \\] $\\gamma<\\omega_0$이면 물체는 $\\omega_d=\\sqrt{\\omega_0^2-\\gamma^2}$으로 진동하면서 $e^{-\\gamma t}$에 맞추어 잦아든다."),("강제 진동과 공명","바깥에서 주기적인 힘을 주면 처음의 흔들림이 사라진 뒤 계는 그 힘의 진동수로 움직인다. 진폭은 힘의 진동수가 $\\omega_0$에 가까울 때 가장 크다. 이것이 공명이다.")]),
("연결된 진동",[("두 물체의 진동","같은 물체 둘을 용수철로 이으면 한 물체의 흔들림이 다른 물체로 옮겨 간다. 두 좌표의 합과 차로 바꾸어 쓰면 운동 방정식이 둘로 갈라진다."),("기준 모드","모든 부분이 같은 진동수로 움직이는 운동을 기준 모드라고 한다. 일반적인 운동은 기준 모드를 더한 것이다."),("맥놀이","두 모드의 진동수가 가까우면 에너지는 두 물체 사이를 천천히 오간다.")]),
("파동",[("파동 방정식","연결된 물체의 수를 늘리고 간격을 줄이면 이어진 줄이 된다. 줄의 변위 $u(x,t)$는 \\[ \\frac{\\partial^2u}{\\partial t^2}=v^2\\frac{\\partial^2u}{\\partial x^2} \\] 를 만족한다. 모양이 변하지 않고 속력 $v$로 나아가는 함수는 모두 해가 된다."),("정상파","양 끝을 묶은 줄에서는 정해진 파장만 남는다."),("파동의 중첩","방정식이 선형이므로 두 해의 합도 해이다.")])]
asks={"진동":["질량 0.50 kg인 수레가 상수 200 N/m인 용수철에 매달려 있다. 평형 위치에서 4.0 cm 당겼다 놓는다.\\begin{enumerate}\\item[(a)] 진동수를 구하여라.\\item[(b)] 가장 빠를 때의 속력을 구하여라.\\item[(c)] 질량을 두 배로 하면 두 값이 어떻게 바뀌는가?\\end{enumerate}","단순 조화 진동에서 운동 에너지와 퍼텐셜 에너지가 같아지는 위치를 진폭 $A$로 나타내어라.","감쇠 상수가 $\\gamma$인 진동자의 에너지가 처음의 절반이 되는 데 걸리는 시간을 구하여라. $\\gamma\\ll\\omega_0$이라고 한다.","진자의 주기를 2.0초로 맞추려면 실의 길이를 얼마로 해야 하는가? 달에서는 어떻게 되는가?"],
"연결된 진동":["같은 수레 둘을 같은 용수철 셋으로 벽 사이에 이었다. 기준 모드의 진동수 둘을 구하여라.","두 모드의 진동수가 1 Hz만큼 다를 때 맥놀이의 주기를 구하여라."],
"파동":["함수 $f(x-vt)$가 파동 방정식의 해임을 보여라.","길이 0.65 m인 줄의 기본 진동수가 110 Hz이다. 파동의 속력을 구하여라."]}
more=["이 결과는 물체의 종류와 상관없이 성립한다. 평형에서 조금 벗어난 계라면 되돌리는 힘을 변위에 비례한다고 볼 수 있기 때문이다.","값을 넣어 확인해 보자. 질량 0.20 kg인 물체를 상수 5.0 N/m인 용수철에 매달면 주기는 약 1.3초이다. 질량을 네 배로 늘리면 주기는 두 배가 된다.","이 식을 그래프로 그리면 물체의 위치와 속도가 사분의 일 주기만큼 어긋나 있음을 볼 수 있다. 위치가 가장 클 때 속도는 0이다.","계산에서 삼각함수 대신 복소수 지수함수를 쓰면 미분이 곱셈으로 바뀐다. 마지막에 실수 부분을 취하면 처음 문제의 답을 얻는다."]
b=[r"\documentclass[11pt,openany]{book}\usepackage{kotex}\usepackage{amsmath}\usepackage{enumitem}\setlist[enumerate]{nosep,leftmargin=2.2em}\usepackage[a5paper,margin=18mm,top=20mm]{geometry}\usepackage[pdfpagelabels,hidelinks,bookmarksnumbered]{hyperref}\hypersetup{pdftitle={진동과 파동}}\setmainhangulfont{Noto Serif CJK KR}\renewcommand{\chaptername}{}\renewcommand{\contentsname}{차례}\linespread{1.18}\begin{document}\frontmatter\begin{titlepage}\centering\vspace*{40mm}{\Huge 진동과 파동\par}\vspace{8mm}{\large 예시 교재\par}\end{titlepage}\tableofcontents\mainmatter"]
n=0
for c,ss in secs:
    b.append("\\chapter{%s}"%c)
    for s,t in ss:
        b.append("\\section{%s}\n%s\n"%(s,t))
        for k in range(9):
            b.append(more[(n+k)%4]+"\n"); 
        n+=1
    b.append("\\section*{연습문제}\n"+"\n\n".join("\\medskip\\noindent\\textbf{%d.%d}\\quad %s"%(secs.index((c,ss))+1,i+1,q) for i,q in enumerate(asks[c])))
b.append(r"\end{document}")
open("ex.tex","w").write("\n\n".join(b))
