#!/usr/bin/env python3
"""첫 화면의 과목 그림을 계산해서 engine/theme/figures/<이름>.svg 로 쓴다.

그림마다 그 과목 노트에 실제로 나오는 내용 하나를 식 그대로 그린다. 손으로 그린 곡선은 없다.
결과를 커밋해 두므로 배포할 때는 돌릴 필요가 없다. numpy 가 필요하다.

    python3 engine/tools/figures.py            전부 다시
    python3 engine/tools/figures.py gr qft2    고른 것만

모든 그림은 240 x 160 이고, 선 굵기와 색은 engine/theme/style.css 의 .fig 규칙이 정한다.
    a 본 선    b 옅은 선    c 강조 선    cf 강조 면    k 잉크 면    p 종이색 면
"""
import math
import pathlib
import sys

import numpy as np

W, H = 240, 160
OUT = pathlib.Path(__file__).resolve().parent.parent / "theme" / "figures"


def n(v):
    s = f"{v:.1f}"
    return s[:-2] if s.endswith(".0") else s


def path(points, cls, close=False, extra=""):
    d = "M" + "L".join(f"{n(x)} {n(y)}" for x, y in points) + ("Z" if close else "")
    return f'<path class="{cls}" d="{d}"{extra}/>'


def line(x1, y1, x2, y2, cls):
    return f'<path class="{cls}" d="M{n(x1)} {n(y1)}L{n(x2)} {n(y2)}"/>'


def dot(x, y, r, cls):
    return f'<circle class="{cls}" cx="{n(x)}" cy="{n(y)}" r="{n(r)}"/>'


def arrow(x1, y1, x2, y2, cls="k", at=0.56, size=7):
    """선 위의 화살촉 하나 (페르미온 선)."""
    t = math.atan2(y2 - y1, x2 - x1)
    x, y = x1 + (x2 - x1) * at, y1 + (y2 - y1) * at
    tip = (x + size * .6 * math.cos(t), y + size * .6 * math.sin(t))
    tail = [(x + size * math.cos(t + s * 2.55), y + size * math.sin(t + s * 2.55)) for s in (1, -1)]
    return path([tip, *tail], cls, close=True)


def qm1():
    """조화진동자: 퍼텐셜, 준위 넷, 에르미트 함수로 계산한 파동함수."""
    x = np.linspace(-4.6, 4.6, 241)
    X = lambda q: 120 + q * 23.5
    E = lambda e: 146 - e * 30.5
    out = []
    q = x[np.abs(x) <= 3.06]
    out.append(path([(X(v), E(v * v / 2)) for v in q], "a"))
    h = [np.ones_like(x), 2 * x]
    for k in range(1, 5):
        h.append(2 * x * h[k] - 2 * k * h[k - 1])
    for k in range(4):
        psi = h[k] * np.exp(-x * x / 2) / math.sqrt(2 ** k * math.factorial(k) * math.sqrt(math.pi))
        e = k + .5
        turn = math.sqrt(2 * e)
        keep = np.abs(x) <= turn + 1.45
        pts = [(X(a), E(e) - b * 17) for a, b in zip(x[keep], psi[keep])]
        out.append(line(X(-turn), E(e), X(turn), E(e), "b"))
        if k == 3:
            out.append(path(pts + [(pts[-1][0], E(e)), (pts[0][0], E(e))], "cf", close=True))
        out.append(path(pts, "c" if k == 3 else "a"))
    return out


def matsci():
    """면심 입방 단위격자. 면심 원자를 강조한다."""
    ay, ax = math.radians(-32), math.radians(17)
    def proj(p):
        x, y, z = (np.array(p, float) - .5) * 98
        x, z = x * math.cos(ay) + z * math.sin(ay), -x * math.sin(ay) + z * math.cos(ay)
        y, z = y * math.cos(ax) - z * math.sin(ax), y * math.sin(ax) + z * math.cos(ax)
        return 120 + x, 80 - y, z
    out, C = [], [(i, j, k) for i in (0, 1) for j in (0, 1) for k in (0, 1)]
    hidden = min(C, key=lambda c: proj(c)[2])
    for p in C:
        for i in range(3):
            if p[i] == 0:
                r = tuple(1 if t == i else v for t, v in enumerate(p))
                a, b = proj(p), proj(r)
                out.append(line(*a[:2], *b[:2], "b dash" if hidden in (p, r) else "a"))
    F = [(.5, .5, 0), (.5, .5, 1), (.5, 0, .5), (.5, 1, .5), (0, .5, .5), (1, .5, .5)]
    atoms = [(proj(p), "k") for p in C] + [(proj(p), "ck") for p in F]
    for (x, y, z), cls in sorted(atoms, key=lambda t: t[0][2]):
        back = z < -8
        out.append(dot(x, y, (6.6 if cls == "k" else 7.4) + z * .014, ("p" + (" bs" if cls == "k" else " cs")) if back else cls))
    return out


def thermstat(seed=8):
    """이징 모형: 임계온도 바로 아래의 40 x 26 격자(메트로폴리스). 구역 벽을 그리고 뒤집힌 가장 큰 무리를 강조한다."""
    nx, ny, s = 40, 26, 5.4
    rng = np.random.default_rng(seed)
    g = np.where(rng.random((ny, nx)) < .62, 1, -1)
    beta = 1 / 2.24
    for _ in range(900):
        for par in (0, 1):
            nb = sum(np.roll(g, d, a) for d, a in ((1, 0), (-1, 0), (1, 1), (-1, 1)))
            yy, xx = np.indices(g.shape)
            flip = (rng.random(g.shape) < np.exp(-2 * beta * g * nb)) & ((yy + xx) % 2 == par)
            g[flip] *= -1
    if g.sum() < 0:
        g = -g
    seen, best = np.zeros_like(g, bool), []
    for sy in range(ny):
        for sx in range(nx):
            if g[sy, sx] < 0 and not seen[sy, sx]:
                st, comp = [(sy, sx)], []
                seen[sy, sx] = True
                while st:
                    y, x = st.pop()
                    comp.append((y, x))
                    for a, b in ((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)):
                        if 0 <= a < ny and 0 <= b < nx and g[a, b] < 0 and not seen[a, b]:
                            seen[a, b] = True
                            st.append((a, b))
                if len(comp) > len(best):
                    best = comp
    ox, oy = (W - nx * s) / 2, (H - ny * s) / 2
    def cells(which):
        d = ""
        for y in range(ny):
            x = 0
            while x < nx:
                if which[y, x]:
                    x0 = x
                    while x < nx and which[y, x]:
                        x += 1
                    d += f"M{n(ox + x0 * s)} {n(oy + y * s)}h{n((x - x0) * s)}v{n(s)}h{n(-(x - x0) * s)}z"
                else:
                    x += 1
        return d
    big = np.zeros_like(g, bool)
    for y, x in best:
        big[y, x] = True
    return [f'<path class="ck" d="{cells(big)}"/>', f'<path class="k" d="{cells((g < 0) & ~big)}"/>',
            f'<path class="b" d="M{n(ox)} {n(oy)}h{n(nx*s)}v{n(ny*s)}h{n(-nx*s)}z"/>']


def control():
    """이차계의 계단 응답. 감쇠비 0.2(강조), 0.45, 1."""
    t = np.linspace(0, 19, 260)
    X, Y = lambda v: 26 + v * 10.6, lambda v: 138 - v * 72
    out = [line(26, 12, 26, 138, "b"), line(26, 138, 228, 138, "b"), line(26, Y(1), 228, Y(1), "b dash")]
    for z, cls in ((1, "a"), (.45, "a"), (.2, "c")):
        if z == 1:
            y = 1 - np.exp(-t) * (1 + t)
        else:
            w = math.sqrt(1 - z * z)
            y = 1 - np.exp(-z * t) * (np.cos(w * t) + z / w * np.sin(w * t))
        out.append(path([(X(a), Y(b)) for a, b in zip(t, y)], cls))
    return out


def oed():
    """펜타센의 HOMO. 휘켈 행렬을 대각화한 계수만큼 원의 넓이를 준다."""
    a = 21.5
    pos = []
    for k in range(5):
        cx = (k - 2) * a * math.sqrt(3)
        for j in range(6):
            t = math.radians(30 + 60 * j)
            p = (cx + a * math.cos(t), a * math.sin(t))
            if not any(math.dist(p, q) < 1 for q in pos):
                pos.append(p)
    m = len(pos)
    A = np.array([[1. if abs(math.dist(p, q) - a) < 1 else 0. for q in pos] for p in pos])
    val, vec = np.linalg.eigh(-A)
    homo = vec[:, m // 2 - 1]
    out = []
    for i in range(m):
        for j in range(i):
            if A[i, j]:
                out.append(line(120 + pos[i][0], 80 + pos[i][1], 120 + pos[j][0], 80 + pos[j][1], "a"))
    for (x, y), c in zip(pos, homo):
        if abs(c) > .03:
            out.append(dot(120 + x, 80 + y, 30 * abs(c), "ck" if c > 0 else "p as"))
    return out


def gr():
    """슈바르츠실트 공간의 플람 포물면과 그 위에서 휘는 빛의 경로(측지선 방정식을 적분)."""
    rs, R = 1.0, 7.6
    tilt = math.radians(23)
    k = 14.6
    def P(r, ph):
        z = 2 * math.sqrt(rs * max(r - rs, 0))
        x, y = r * math.cos(ph), r * math.sin(ph)
        return 120 + x * k, 46 + y * k * math.sin(tilt) - (z - 2 * math.sqrt(R - rs)) * k * math.cos(tilt) * 1.12
    out = []
    ph = np.linspace(0, 2 * math.pi, 97)
    for r in (1.0, 1.35, 2.1, 3.2, 4.6, 6.1, R):
        out.append(path([P(r, p) for p in ph[:-1]], "a" if r in (1.0, R) else "b", close=True))
    for j in range(20):
        p = 2 * math.pi * j / 20
        out.append(path([P(r, p) for r in 1 + (np.linspace(0, 1, 26) ** 2) * (R - 1)], "b"))
    # 널 측지선 u'' + u = 1.5 rs u^2, 최근접 거리 r0
    r0 = 2.55
    half = []
    u, du, p, h = 1 / r0, 0.0, 0.0, .004
    f = lambda u: 1.5 * rs * u * u - u
    while 1 / u < R and p < 4:
        half.append((1 / u, p))
        k1 = f(u); um = u + h / 2 * du; dm = du + h / 2 * k1
        u, du = u + h * dm, du + h * f(um)
        p += h
    half = half[::9] + [half[-1]]
    mid = math.radians(90)
    pts = [P(r, mid - q) for r, q in reversed(half)] + [P(r, mid + q) for r, q in half[1:]]
    out.append(path(pts, "c"))
    return out


def wiggle(x1, y1, x2, y2, waves, amp=5.2):
    L, t = math.dist((x1, y1), (x2, y2)), math.atan2(y2 - y1, x2 - x1)
    pts = []
    for i in range(waves * 14 + 1):
        s = i / (waves * 14)
        o = amp * math.sin(2 * math.pi * waves * s)
        pts.append((x1 + (x2 - x1) * s - o * math.sin(t), y1 + (y2 - y1) * s + o * math.cos(t)))
    return pts


def qft1():
    """전자 양전자가 뮤온 쌍이 되는 나무 도형."""
    v1, v2 = (82, 80), (158, 80)
    out = [path(wiggle(*v1, *v2, 5), "c")]
    for a, b in (((30, 22), v1), (v1, (30, 138)), ((210, 138), v2), (v2, (210, 22))):
        out += [line(*a, *b, "a"), arrow(*a, *b)]
    return out + [dot(*v1, 3.4, "k"), dot(*v2, 3.4, "k")]


def qft2():
    """전자의 자체에너지 한 고리 도형."""
    y, a, b = 108, 66, 174
    R, waves = (b - a) / 2, 9
    arc = []
    for i in range(waves * 14 + 1):
        s = i / (waves * 14)
        r = R + 5 * math.sin(2 * math.pi * waves * s)
        arc.append((120 - r * math.cos(math.pi * s), y - r * math.sin(math.pi * s) * 1.18))
    out = [path(arc, "c")]
    for p, q in ((14, a), (a, b), (b, 226)):
        out += [line(p, y, q, y, "a"), arrow(p, y, q, y)]
    return out + [dot(a, y, 3.4, "k"), dot(b, y, 3.4, "k")]


def semidev_1():
    """실리콘의 띠 구조 모양: 간접 띠틈, 전도띠의 전자와 원자가띠의 정공."""
    k = np.linspace(-1, 1, 161)
    X = lambda v: 120 + v * 92
    kc = .78
    cond = 66 - 21 * (np.cos(math.pi * k / kc) * .5 + .5) * 1.5 + 0
    hh = 100 + 30 * (1 - np.cos(k * 2.0)) * .8
    lh = 100 + 46 * (1 - np.cos(k * 2.0)) * .8
    out = [line(120, 10, 120, 150, "b"),
           line(28, 66, 212, 66, "b dash"), line(28, 100, 212, 100, "b dash"),
           path([(X(a), b) for a, b in zip(k, cond)], "a"),
           path([(X(a), b) for a, b in zip(k, hh)], "a"),
           path([(X(a), b) for a, b in zip(k, lh)], "a")]
    for s in (-1, 1):
        for d in (-.10, 0, .10):
            kk = s * kc + d
            y = 66 - 21 * (math.cos(math.pi * kk / kc) * .5 + .5) * 1.5
            out.append(dot(X(kk), y - 6.2, 3.7, "ck"))
    for d in (-.13, 0, .13):
        out.append(dot(X(d), 100 + 30 * (1 - math.cos(d * 2)) * .8 + 6.4, 3.7, "p cs"))
    return out


def semidev_2():
    """pn 접합의 평형 띠 다이어그램. 공핍 근사의 이차식 퍼텐셜."""
    xp, xn, Vb = .9, 1.35, 46
    def phi(x):
        T = xp + xn
        if x <= -xp:
            return 0.
        if x >= xn:
            return 1.
        return (x + xp) ** 2 / (xp * T) if x < 0 else 1 - (xn - x) ** 2 / (xn * T)
    xs = np.linspace(-3, 3, 200)
    X = lambda v: 120 + v * 34
    c = [(X(v), 36 + Vb * phi(v)) for v in xs]
    v = [(x, y + 58) for x, y in c]
    dep = [p for p in c if X(-xp) - .5 <= p[0] <= X(xn) + .5]
    dv = [p for p in v if X(-xp) - .5 <= p[0] <= X(xn) + .5]
    out = [path(dep + dv[::-1], "cf", close=True), path(c, "a"), path(v, "a"), line(18, 88, 222, 88, "c dash")]
    for i in range(4):
        out.append(dot(X(1.75 + i * .36), 82 - 6.5, 3.7, "k"))
        out.append(dot(X(-1.45 - i * .36), 94 + 6.5, 3.7, "p as"))
    return out


def genchem():
    """약산을 염기로 적정하는 뷰렛과 삼각 플라스크."""
    out = ['<path class="cf" d="M82.2 122L73.6 139Q71 146 78 146H162Q169 146 166.400 139L157.800 122Z"/>',
           '<path class="c" d="M82.200 122H157.800"/>',
           '<path class="a" d="M108 78V71M108 71H132M132 71V78M108 78V71M108 78 73.600 139Q71 146 78 146H162Q169 146 166.400 139L132 78"/>',
           '<path class="a" d="M114 8V40L118 47V58M126 8V40L122 47V58"/>',
           '<path class="a" d="M109 47H131"/>', '<path class="c" d="M114 17H126"/>',
           '<path class="ck" d="M120 85c2.600 4.200 4 6.200 4 8.400a4 4 0 0 1-8 0c0-2.200 1.400-4.200 4-8.400z"/>']
    for y in (14, 20, 26, 32, 38):
        out.append(line(121.5, y, 126, y, "b"))
    return out


FIGS = {"qm1": qm1, "matsci": matsci, "thermstat": thermstat, "control": control, "oed": oed, "gr": gr,
        "qft1": qft1, "qft2": qft2, "semidev-1": semidev_1, "semidev-2": semidev_2, "genchem": genchem}

if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    for name in sys.argv[1:] or FIGS:
        body = "".join(FIGS[name]())
        svg = f'<svg class="fig" viewBox="0 0 {W} {H}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">{body}</svg>\n'
        (OUT / f"{name}.svg").write_text(svg, encoding="utf-8")
        print(f"{name:14s}{len(svg):7d} B")
