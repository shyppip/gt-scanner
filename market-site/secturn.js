// secturn.js — 시장 탐색 탭 "섹터 비교" 보기의 "섹터 흐름" 칸 (2026-12-26 개발 작업, 로드맵 S).
// 섹터(또는 테마)마다 앞 16거래일과 최근 5거래일의 등락률을 수집 주식 전체와 견줘 한 장의 점 그림으로 보인다.
//   가로 = 앞 16거래일 등락률 − 전체(%p), 세로 = 최근 5거래일 등락률 − 전체(%p). 오른쪽 위 = 두 토막 모두 전체보다 높음.
// 셈: 시세 요약(X.snap)의 r5 · r21 만 쓴다. r21 안에 r5 가 들어 있어 겹치지 않게 회사마다 앞 토막 = (1 + r21) ÷ (1 + r5) − 1 로 나눈다(xstat.js xstPrev 와 같은 식).
//   회사 한 번씩(uniqueCompanies), 두 값이 모두 있는 회사만, 확인 중(check)은 뺀다. "가중" = 시가총액(cap_b) 가중 평균, "가운데" = 회사들의 가운데 값. 전체 값도 같은 방법으로 센다.
//   차이를 소수 첫째 자리로 맞춰 0.0%p 인 토막이 있으면 네 묶음에 넣지 않고 따로 적는다.
// 지킬 것: 지난 두 토막을 견준 것일 뿐이다. 순환 · 예측 · 점수 · 순위 · 매수 · 매도 판단을 만들지 않는다. 묶음 안 차례는 목록 순서(시가총액 합 큰 순)다.
// 커넥터 · db 를 부르지 않고 기기에도 저장하지 않는다. sectors.js · explore.js · mktmap.js · breadth.js 다음(index.html 맨 끝)에 불러온다. sctCell · sctBuild · sctPlace 는 node 로 테스트한다.
// 이름을 쓸 자리가 없는 점은 옆에 번호표를 달고(가는 줄로 이음) 아래 네 묶음의 이름 앞에 같은 번호를 붙인다(sctTags · sctNums, 2026-12-26). 번호는 묶음 목록을 위에서부터 센 것일 뿐 순위가 아니다.
// 섹터(테마)를 고르고 "안의 회사 보기"를 누르면 같은 그림이 그 안의 회사들로 바뀐다(sctInside, 2026-12-26). 점선 = 그 섹터 값(회사가 아니라 섹터와 견준 차이). 목록 밖 내 종목은 저장 일봉으로 점만 찍고 섹터 값에는 넣지 않는다.
// "가운데 넓혀 보기"(sctZoom, 2026-12-26): 몇 곳만 멀리 있어 나머지가 몰리면 단추를 내고, 누르면 멀리 있는 점을 가장자리의 세모로 옮기고 나머지를 넓게 그린다. 셈한 값 · 묶음 · 내보내기는 그대로다.
// "이 회사들 값 내보내기"(sctInText, 2026-12-26): 회사 그림의 값을 그대로 글 / 표(CSV)로 옮겨 적어 복사한다. 새 셈은 없고 저장하는 것도 없다. 묶음마다 "더 보기"와 상관없이 회사를 모두 적는다.
// window.sctFor(kind) = 지금 고른 셈법의 값(비교 표 내보내기 secexport.js 가 읽음). 셈법을 바꾸면 "sctpaint" 를 알린다.
const SCT_GROUPS = [["앞에도 최근에도 전체보다 높음", 1, 1], ["앞에는 낮았고 최근에는 높음", -1, 1], ["앞에는 높았고 최근에는 낮음", 1, -1], ["앞에도 최근에도 전체보다 낮음", -1, -1]], SCT_FEW = 5;
const sctR1 = v => { const a = Math.round(Math.abs(v) * 10 + 1e-9) / 10; return a ? Math.sign(v) * a : 0; };
// 회사 목록 → {n 센 회사, miss 뺀 회사, a:{w 가중, m 가운데} 앞 16거래일, b:{w, m} 최근 5거래일} | null
function sctCell(list, snap, uniq, med) {
  const A = [], B = [], num = v => typeof v === "number" && isFinite(v) && v > -100; let miss = 0, W = 0, wa = 0, wb = 0;
  uniq(list).forEach(x => {
    const r = snap[x.sym]; if (!r || r.check || !num(r.r5) || !num(r.r21)) { miss++; return; }
    const a = ((1 + r.r21 / 100) / (1 + r.r5 / 100) - 1) * 100, w = x.cap_b > 0 ? x.cap_b : 0; A.push(a); B.push(r.r5); W += w; wa += w * a; wb += w * r.r5;
  });
  return A.length ? { n: A.length, miss, a: { w: W ? wa / W : null, m: med(A) }, b: { w: W ? wb / W : null, m: med(B) } } : null;
}
// groups = [{id, name, list}], k = "w" | "m" → {all, rows:[{id, name, n, miss, a, b, x, y, g 묶음 번호 | -1}], none:[값 없는 이름]} | null
function sctBuild(items, snap, groups, k, uniq, med) {
  const all = sctCell(items, snap, uniq, med); if (!all || all.a[k] == null || all.b[k] == null) return null; const rows = [], none = [];
  groups.forEach(q => {
    const c = q.list.length ? sctCell(q.list, snap, uniq, med) : null; if (!c || c.a[k] == null || c.b[k] == null) { if (q.list.length) none.push(q.name); return; }
    const x = c.a[k] - all.a[k], y = c.b[k] - all.b[k], sx = Math.sign(sctR1(x)), sy = Math.sign(sctR1(y));
    rows.push({ id: q.id, name: q.name, n: c.n, miss: c.miss, a: c.a[k], b: c.b[k], x, y, g: SCT_GROUPS.findIndex(v => v[1] === sx && v[2] === sy) });
  });
  return { all: { n: all.n, miss: all.miss, a: all.a[k], b: all.b[k] }, rows, none };
}
// 한 섹터 안의 회사들: list = 그 섹터 회사(목록 순서), own = [{sym, name, r:{r5, r21} | null}] 목록 밖 내 종목(점만 찍고 기준값에는 넣지 않음)
// → {base:{n, miss, a, b} 그 섹터 값(sctCell 과 같은 셈), rows:[{id 티커, name 티커, full 회사 이름, ind, cap, a, b, x, y, g, out}], none:[값 없는 티커]} | null. 회사 두 곳 미만이면 null
function sctInside(list, own, snap, k, uniq, med) {
  const c = sctCell(list, snap, uniq, med); if (!c || c.n < 2 || c.a[k] == null || c.b[k] == null) return null; const rows = [], none = [], num = v => typeof v === "number" && isFinite(v) && v > -100;
  const put = (x, r, out) => {
    if (!r || r.check || !num(r.r5) || !num(r.r21)) { none.push(x.sym); return; }
    const a = ((1 + r.r21 / 100) / (1 + r.r5 / 100) - 1) * 100, dx = a - c.a[k], dy = r.r5 - c.b[k], sx = Math.sign(sctR1(dx)), sy = Math.sign(sctR1(dy));
    rows.push({ id: x.sym, name: x.sym, full: x.name || x.sym, ind: x.industry || "", cap: x.cap_b || 0, n: SCT_FEW, a, b: r.r5, x: dx, y: dy, g: SCT_GROUPS.findIndex(v => v[1] === sx && v[2] === sy), out: !!out });
  };
  uniq(list).sort((p, q) => (q.cap_b || 0) - (p.cap_b || 0)).forEach(x => put(x, snap[x.sym], false)); own.forEach(x => put(x, x.r, true));
  return { base: { n: c.n, miss: c.miss, a: c.a[k], b: c.b[k] }, rows, none };
}
// 넓혀 보기 범위: 축마다 가운데 절반(사분위)의 폭 × 1.5 를 위아래로 더한 곳까지만 그린다(상자 그림에서 멀리 떨어진 점을 가르는 흔한 경계). 점선(0)은 늘 넣는다
// → {x:[lo, hi], y:[lo, hi], off:[그림 밖 rows 번호], gain 넓어진 배수(가로 × 세로)} | null(점 SCT_ZMIN 개 미만 · 그림 밖 점 없음 · 1.5배도 안 넓어짐)
const SCT_ZMIN = 8;
function sctZoom(rows) {
  if (rows.length < SCT_ZMIN) return null; const V = {}; let gain = 1;
  ["x", "y"].forEach(k => {
    const a = rows.map(r => r[k]).sort((p, q) => p - q), at = f => { const h = (a.length - 1) * f, i = Math.floor(h); return a[i] + (h - i) * ((a[i + 1] == null ? a[i] : a[i + 1]) - a[i]); };
    const q1 = at(0.25), q3 = at(0.75), w = (q3 - q1) * 1.5, IN = a.filter(v => v >= q1 - w && v <= q3 + w), full = Math.max(0, a[a.length - 1]) - Math.min(0, a[0]);
    V[k] = [Math.min(0, IN[0]), Math.max(0, IN[IN.length - 1])]; const s = V[k][1] - V[k][0]; if (s > 0) gain *= full / s;
  });
  const off = rows.map((r, i) => i).filter(i => ["x", "y"].some(k => rows[i][k] < V[k][0] || rows[i][k] > V[k][1]));
  return off.length && gain >= 1.5 ? { x: V.x, y: V.y, off, gain } : null;
}
// 이름 자리 정하기: pts = [{x, y, w 이름 너비}], first = 먼저 놓을 번호, pri = 그다음 먼저 놓을 점들(true, 없어도 됨), box = {l, t, r, b}. 점과 다른 이름에 겹치지 않는 첫 자리 {x, y, a 정렬} | null
function sctPlace(pts, box, first, pri) {
  const H = 13, R = 6, P1 = i => (pri && pri[i] ? 1 : 0), used = [], cx = (box.l + box.r) / 2, cy = (box.t + box.b) / 2, out = pts.map(() => null);
  const hit = (p, q) => p.l < q.r && q.l < p.r && p.t < q.b && q.t < p.b, dots = pts.map(p => ({ l: p.x - R, r: p.x + R, t: p.y - R, b: p.y + R }));
  const far = i => Math.hypot(pts[i].x - cx, pts[i].y - cy);
  pts.map((p, i) => i).sort((i, j) => (j === first) - (i === first) || P1(j) - P1(i) || far(j) - far(i) || i - j).forEach(i => {
    const p = pts[i], C = [["start", p.x + 9, p.y + 4], ["end", p.x - 9, p.y + 4], ["middle", p.x, p.y - 10], ["middle", p.x, p.y + 19]];
    for (const [a, x, y] of C) {
      const l = a === "start" ? x : a === "end" ? x - p.w : x - p.w / 2, q = { l: l - 1, r: l + p.w + 1, t: y - H + 2, b: y + 3 };
      if (q.l < box.l || q.r > box.r || q.t < box.t || q.b > box.b || used.some(u => hit(q, u)) || dots.some((d, j) => j !== i && hit(q, d))) continue;
      used.push(q); out[i] = { x, y, a }; break;
    }
  });
  return out;
}
// 이름을 못 쓴 점마다 번호표 자리: 점 둘레를 가까운 곳부터 돌며 점 · 이름 · 다른 번호표에 겹치지 않는 첫 자리 {x, y 가운데} | null. 점의 자리는 옮기지 않고 가는 줄로 잇는다
const SCT_NW = 18, SCT_NH = 15;
// tw = 점마다 번호표 대신 쓸 너비(0 이면 번호표를 달지 않음). 없으면 모두 SCT_NW
function sctTags(pts, at, box, tw) {
  const hit = (p, q) => p.l < q.r && q.l < p.r && p.t < q.b && q.t < p.b, cx = (box.l + box.r) / 2, cy = (box.t + box.b) / 2, out = pts.map(() => null);
  const used = pts.map(p => ({ l: p.x - 6, r: p.x + 6, t: p.y - 6, b: p.y + 6 }));
  at.forEach((v, i) => { if (!v) return; const w = pts[i].w, l = v.a === "start" ? v.x : v.a === "end" ? v.x - w : v.x - w / 2; used.push({ l: l - 1, r: l + w + 1, t: v.y - 11, b: v.y + 3 }); });
  const far = i => Math.hypot(pts[i].x - cx, pts[i].y - cy);
  pts.map((p, i) => i).filter(i => !at[i] && (!tw || tw[i])).sort((i, j) => far(j) - far(i) || i - j).forEach(i => {
    const p = pts[i], nw = tw ? tw[i] : SCT_NW;
    for (let d = 15; d <= 110 && !out[i]; d += 5) for (let k = 0; k < 24; k++) {
      const h = k * Math.PI / 12, x = p.x + d * Math.cos(h), y = p.y + d * Math.sin(h), q = { l: x - nw / 2 - 1, r: x + nw / 2 + 1, t: y - SCT_NH / 2 - 1, b: y + SCT_NH / 2 + 1 };
      if (q.l < box.l || q.r > box.r || q.t < box.t || q.b > box.b || used.some(u => hit(q, u))) continue;
      used.push(q); out[i] = { x, y }; break;
    }
  });
  return out;
}
// 번호: 네 묶음을 위에서부터, 그다음 묶음에 없는 점 차례로 1, 2, 3 … → 점마다 번호 | 0(이름을 쓴 점)
function sctNums(rows, at) {
  let n = 0; const out = rows.map(() => 0);
  [0, 1, 2, 3, -1].forEach(g => rows.forEach((r, i) => { if (r.g === g && !at[i]) out[i] = ++n; }));
  return out;
}
// 회사 그림 내보내기: Q = sctInside 값, fmt = "text" | "csv", o = {name 섹터 이름, kind "섹터" | "테마", k 셈법, date 종가 기준일, cap 시가총액 기준일, my Set 내 관심종목, cell CSV 칸 함수, foot 맨 끝 안내}
function sctInText(Q, fmt, o) {
  const G = g => (g < 0 ? null : SCT_GROUPS[g][0].replace("전체보다", o.kind + "보다")), r2 = v => (typeof v === "number" && isFinite(v) ? Math.round(v * 100) / 100 : null);
  if (fmt === "csv") {
    const out = [["ticker", "name", "industry", "cap_busd", "prev16d_pct", "last5d_pct", "prev16d_vs_base_pp", "last5d_vs_base_pp", "turn_group", "in_watchlist", "counted_in_base", "base_name", "base_basis", "base_prev16d_pct", "base_last5d_pct", "close_date", "cap_date"]];
    const tail = [o.name, o.k === "m" ? "median" : "capweighted", r2(Q.base.a), r2(Q.base.b), o.date, o.cap || null];
    Q.rows.forEach(r => out.push([r.id, r.full, r.ind || null, r.cap ? r2(r.cap) : null, r2(r.a), r2(r.b), r2(r.x), r2(r.y), G(r.g), o.my.has(r.id) ? "Y" : "N", r.out ? "N" : "Y"].concat(tail)));
    Q.none.forEach(s => out.push([s, null, null, null, null, null, null, null, null, o.my.has(s) ? "Y" : "N", "N"].concat(tail)));
    return out.map(a => a.map(o.cell).join(",")).join("\n");
  }
  const f = (v, u) => { const r = sctR1(v); return (r < 0 ? "\u2212" : r > 0 ? "+" : "") + Math.abs(r).toFixed(1) + u; }, one = r => "   " + r.id + (o.my.has(r.id) ? " \u2605" : "") + (r.out ? " *" : "") + "  " + f(r.a, "%") + " \u2192 " + f(r.b, "%") + " (" + f(r.x, "%p") + " \u2192 " + f(r.y, "%p") + ")";
  const L = [o.name + " 안의 회사 흐름 — " + o.date + " 종가 기준 · 실시간 아님", "기준: " + o.name + "의 " + (o.k === "m" ? "가운데 값" : "시총 가중 값") + "(회사 " + Q.base.n + "곳) 앞 16거래일 " + f(Q.base.a, "%") + " \u2192 최근 5거래일 " + f(Q.base.b, "%"), "줄마다: 앞 16거래일 \u2192 최근 5거래일 등락률 (괄호 = 기준과의 차이)" + (Q.rows.some(r => o.my.has(r.id)) ? " · \u2605 내 관심종목" : "") + (Q.rows.some(r => r.out) ? " · * 목록 밖이라 기준에는 넣지 않음" : "")];
  SCT_GROUPS.forEach((g, i) => { const R = Q.rows.filter(r => r.g === i); L.push("", G(i) + " " + R.length + "곳"); if (R.length) R.forEach(r => L.push(one(r))); else L.push("   없음"); });
  const Z = Q.rows.filter(r => r.g < 0); if (Z.length) L.push("", "차이가 0.0%p 인 토막이 있어 묶지 않음 " + Z.length + "곳", ...Z.map(one)); if (Q.none.length) L.push("", "값 없음: " + Q.none.join(", "));
  L.push("", "차례는 시가총액이 큰 순일 뿐 추천 순위가 아닙니다." + (o.cap ? " 시가총액 기준일: " + o.cap : ""), "출처: 시세 요약(Alpaca, 분할 조정 · 배당 미반영). 지난 등락을 나눠 본 것일 뿐 앞으로도 그런다는 뜻이 아님(검증하지 않음).", o.foot);
  return L.join("\n");
}
// 2027-01-02 04:31 개발 작업: "앱으로 보내기"(휴대폰 공유 창). 공유 창 제목 — "<섹터 · 테마 이름> 안의 회사 흐름" · 표(CSV)면 그 표시 · 회사 N곳.
// 이름이 비면 kind("섹터" | "테마", 그 밖은 "섹터"), fmt 가 "csv" 가 아니면 형식 칸 빠짐, 0 · 숫자 아님은 회사 칸 빠짐. etfkind.js ekxShareTitle 과 같은 모양
function sctShareTitle(name, kind, fmt, n) {
  const nm = String(name == null ? "" : name).replace(/\s+/g, " ").trim() || (kind === "테마" ? "테마" : "섹터"), parts = [nm + " 안의 회사 흐름"], k = Math.floor(Number(n));
  if (fmt === "csv") parts.push("표(CSV)");
  if (isFinite(k) && k > 0) parts.push("회사 " + k + "곳");
  return parts.join(" · ");
}
// 공유 결과: err 없으면 "ok" · AbortError(공유 창 닫음) "cancel" · 그 밖(막힌 곳 · 공유 기능 없음) "copy". etfkind.js ekxShareOutcome 과 같은 규칙
function sctShareOutcome(err) {
  if (err == null) return "ok";
  const nm = typeof err === "string" ? err : err && err.name;
  return nm === "AbortError" ? "cancel" : "copy";
}
if (typeof module !== "undefined") module.exports = { sctInText, sctZoom, sctR1, sctCell, sctBuild, sctInside, sctPlace, sctTags, sctNums, SCT_GROUPS, sctShareTitle, sctShareOutcome };

if (typeof document !== "undefined") (function () {
  const pane = document.getElementById("xSecView"); if (!pane || typeof X === "undefined" || typeof window.paintSectors !== "function") return;
  const S = { by: "sector", k: "w", pick: "", inn: "", sym: "", more: {}, zoom: false, exp: false, fmt: "text" }, B = "#sctBox", NS = "http://www.w3.org/2000/svg";
  const css = document.createElement("style"); css.textContent = B + "{background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:12px 14px;display:flex;flex-direction:column;gap:8px;font-size:13px;min-width:0}" + B + " p{margin:0;color:var(--soft);overflow-wrap:anywhere}" + B + " .sctt{font-size:16px;font-weight:600;color:var(--ink)}" + B + " .sctt small{display:block;font-size:12px;font-weight:400;color:var(--muted)}"
    + B + " .scts{display:flex;flex-wrap:wrap;gap:8px}" + B + " .seg{background:var(--bg)}" + B + " .seg button{min-height:40px;padding:6px 14px}" + B + " svg{display:block;width:100%;height:auto;border-radius:8px;background:var(--bg);cursor:pointer;touch-action:manipulation}" + B + " svg text{font-family:var(--body);font-size:11.5px;fill:var(--ink)}" + B + " svg text.q{font-size:11px;fill:var(--muted)}" + B + " svg text.m{font-family:var(--num);font-size:11px;font-weight:700;fill:var(--ink)}" + B + " .sctg i{display:inline-block;min-width:18px;height:18px;margin-right:5px;padding:0 3px;box-sizing:border-box;border-radius:9px;background:var(--panel);border:1px solid var(--up);color:var(--ink);font:700 11px/16px var(--num);text-align:center}" + B + " .sctg .dn i{border-color:var(--down)}" + B + " svg text.n{font-family:var(--num);font-size:11px;fill:var(--muted)}"
    + B + " .sctp{background:var(--bg);border-radius:10px;padding:10px 12px;display:flex;flex-direction:column;gap:6px}" + B + " .sctp b{font-size:15px;font-weight:600;color:var(--ink)}" + B + " .sctp .wbtn{align-self:flex-start;min-height:40px}"
    + B + " .sctg{display:grid;grid-template-columns:minmax(0,1fr);gap:8px}@media (min-width:820px){" + B + " .sctg{grid-template-columns:repeat(2,minmax(0,1fr))}}" + B + " .sctg>div{background:var(--bg);border-radius:10px;padding:8px 10px;min-width:0;border-top:3px solid var(--up)}" + B + " .sctg>div.dn{border-top-color:var(--down)}" + B + " .sctg small{display:block;font-size:12px;color:var(--soft)}" + B + " .sctn{display:flex;flex-wrap:wrap;gap:0 18px}"
    + B + " .sctg button{min-height:40px;min-width:40px;padding:4px 0;text-align:left;font-size:13px;font-weight:600;color:var(--ink);overflow-wrap:anywhere}" + B + " .sctg button[aria-pressed=\"true\"]{color:var(--ma20)}" + B + " .sctf{font-size:12px;color:var(--muted)}" + B + " textarea{font:inherit;font-size:16px;line-height:1.5;color:var(--ink);background:var(--panel);border:1px solid var(--line);border-radius:10px;padding:9px 12px;width:100%;min-width:0;box-sizing:border-box;resize:vertical}";
  document.head.appendChild(css);
  const box = document.createElement("section"); box.id = "sctBox"; box.setAttribute("aria-label", "섹터 흐름");
  const add = (p, t, x, c) => { const e = document.createElement(t); if (x != null) e.textContent = x; if (c) e.className = c; p.appendChild(e); return e; }, sv = (p, t, a, x) => { const e = document.createElementNS(NS, t); Object.keys(a).forEach(k => e.setAttribute(k, a[k])); if (x != null) e.textContent = x; p.appendChild(e); return e; };
  const sg = (v, u) => { const r = sctR1(v); return (r < 0 ? "\u2212" : r > 0 ? "+" : "") + Math.abs(r).toFixed(1) + u; };
  const btn = (p, t, k, on) => { const b = add(p, "button", t); b.type = "button"; b.dataset.sct = k; if (on != null) b.setAttribute("aria-pressed", String(on)); return b; };
  // 그 묶음에 든 내 관심종목(읽기만). 목록 밖이라도 분류를 확인해 둔 종목(universe.json own)은 넣는다
  function mine(q) {
    let L = []; try { if (typeof watchItems === "function" && typeof order !== "undefined" && typeof W !== "undefined") L = watchItems(order, W.docs).map(v => v.sym); } catch (e) { L = []; }
    const by = {}; X.data.items.forEach(x => { by[x.sym] = x; });
    return L.filter(s => { const x = by[s] || (typeof clsOwnOf === "function" ? clsOwnOf(X.data, s) : null); return x && q.has(x); });
  }
  function groups(st, by) {
    if ((by || S.by) === "theme") return (THEME.list || []).map(t => ({ id: t.id, name: t.name, theme: t, has: x => !!x.industry && t.industries.includes(x.industry), list: st.filter(x => x.industry && t.industries.includes(x.industry)) }));
    const m = {}; st.forEach(x => { if (x.sector) (m[x.sector] = m[x.sector] || []).push(x); });
    return Object.keys(m).map(id => ({ id, name: sectorName(id) || id, has: x => x.sector === id, list: m[id] }));
  }
  // 목록 밖 내 종목 가운데 이 묶음에 드는 것(분류는 universe.json own, 값은 시세 요약과 같은 날짜의 저장 일봉)
  function ownIn(q) {
    if (typeof clsOwnOf !== "function" || typeof xstOwn !== "function" || typeof books === "undefined") return []; const U = new Set(X.data.items.map(x => x.sym)), ref = Object.values(X.snap.items).find(r => r.r21_from);
    return mine(q).filter(s => !U.has(s) && books[s] && books[s].rows).map(s => { const c = clsOwnOf(X.data, s); return { sym: s, name: c.name, industry: c.industry, r: xstOwn(books[s].rows, X.snap.as_of, ref && ref.r21_from).r }; });
  }
  // o = 회사 그림일 때 {name 섹터 이름, my:Set 내 관심종목}. 회사가 많아 번호표 없이 자리가 되는 티커만 적는다
  // z = 넓혀 보기 범위(sctZoom) | null
  function draw(Q, o, z) {
    const key = o ? "sym" : "pick", all = o ? o.name : "전체", rd = o ? 4 : 5;
    const Wd = Math.max(260, Math.floor(box.clientWidth - 30) || 330), H = Math.round(Math.min(430, Math.max(300, Wd * 0.95))), l = 10, r = 10, t = 24, b = 34, iw = Wd - l - r, ih = H - t - b, P = Q.rows;
    const off = new Set(z ? z.off : []), span = k => { const V = z ? z[k] : P.map(p => p[k]), lo = Math.min(0, ...V), hi = Math.max(0, ...V), g = Math.max(hi - lo, 0.5); return [lo - g * 0.13, hi + g * 0.13]; }, [x0, x1] = span("x"), [y0, y1] = span("y"), px = v => l + (v - x0) / (x1 - x0) * iw, py = v => t + (y1 - v) / (y1 - y0) * ih;
    const g = sv(box, "svg", { viewBox: "0 0 " + Wd + " " + H, role: "img", "aria-label": (o ? o.name + " 회사" : S.by === "theme" ? "테마" : "섹터") + " " + P.length + "개의 앞 16거래일(가로)과 최근 5거래일(세로) 등락률을 " + all + (o ? " 값에" : "에") + " 견준 점 그림. 같은 내용을 아래 네 묶음에 글로 적었습니다." + (z ? " 가운데를 넓혀 그렸고, 그림 밖 " + z.off.length + "곳은 가장자리에 세모로 있습니다." : "") });
    sv(g, "rect", { x: l, y: t, width: iw, height: ih, fill: "none", stroke: "var(--line)" });
    sv(g, "line", { x1: px(0), x2: px(0), y1: t, y2: t + ih, stroke: "var(--muted)", "stroke-dasharray": "4 3" }); sv(g, "line", { x1: l, x2: l + iw, y1: py(0), y2: py(0), stroke: "var(--muted)", "stroke-dasharray": "4 3" });
    sv(g, "text", { x: l, y: 15, class: "q" }, "\u2191 최근 5거래일이 " + (o ? "점선" : "전체") + "보다 높음"); sv(g, "text", { x: l + iw, y: H - 5, "text-anchor": "end", class: "q" }, "앞 16거래일이 " + (o ? "점선" : "전체") + "보다 높음 \u2192");
    // 눈금: 양 끝 점의 값
    const IN = P.filter((p, i) => !off.has(i)), ex = k => [Math.min(...IN.map(p => p[k])), Math.max(...IN.map(p => p[k]))].filter(v => sctR1(v)); sv(g, "text", { x: px(0), y: t + ih + 13, "text-anchor": "middle", class: "n" }, "0");
    ex("x").forEach(v => { if (Math.abs(px(v) - px(0)) > 34) sv(g, "text", { x: Math.max(l + 20, Math.min(l + iw - 20, px(v))), y: t + ih + 13, "text-anchor": "middle", class: "n" }, sg(v, "%p")); });
    const lim = (v, a, c) => Math.max(a, Math.min(c, v)), pts = P.map(p => ({ x: lim(px(p.x), l + 9, l + iw - 9), y: lim(py(p.y), t + 9, t + ih - 9), w: 0 })); P.forEach((p, i) => { const e = sv(g, "text", { x: 0, y: -50 }, p.name); let w = 0; try { w = e.getComputedTextLength(); } catch (x) { /* 어림 */ } pts[i].w = w || p.name.length * 11.5; e.remove(); });
    const on = P.findIndex(p => p.id === S[key]), bx = { l, t, r: l + iw, b: t + ih }, at = sctPlace(pts, bx, on, o && P.map(p => o.my.has(p.id))), num = o ? P.map(() => 0) : sctNums(P, at), TW = P.map((p, i) => (!o ? SCT_NW : at[i] || (!o.my.has(p.id) && i !== on) ? 0 : pts[i].w + 12)), tg = sctTags(pts, at, bx, TW);
    P.forEach((p, i) => { if (tg[i]) sv(g, "line", { x1: pts[i].x.toFixed(1), y1: pts[i].y.toFixed(1), x2: tg[i].x.toFixed(1), y2: tg[i].y.toFixed(1), stroke: i === on ? "var(--ink)" : "var(--muted)", "stroke-width": 1 }); });
    P.forEach((p, i) => { const c = p.y >= 0 ? "var(--up)" : "var(--down)";
      if (off.has(i)) { // 가장자리 세모: 실제 자리 쪽을 가리킨다
        const ux = p.x < z.x[0] ? -1 : p.x > z.x[1] ? 1 : 0, uy = p.y < z.y[0] ? 1 : p.y > z.y[1] ? -1 : 0, h = Math.atan2(uy, ux), R = i === on || (o && o.my.has(p.id)) ? 8 : 6.5;
        sv(g, "polygon", { points: [0, 2.4, -2.4].map(d => (pts[i].x + R * Math.cos(h + d)).toFixed(1) + "," + (pts[i].y + R * Math.sin(h + d)).toFixed(1)).join(" "), fill: p.n < SCT_FEW ? "var(--bg)" : c, stroke: i === on || (o && o.my.has(p.id)) ? "var(--ink)" : c, "stroke-width": 1.5, "stroke-linejoin": "round", "data-i": i }); return;
      }
      sv(g, "circle", { cx: pts[i].x.toFixed(1), cy: pts[i].y.toFixed(1), r: i === on ? 7 : o && o.my.has(p.id) ? 6 : rd, fill: p.n < SCT_FEW ? "var(--bg)" : c, "fill-opacity": o && i !== on && !o.my.has(p.id) ? 0.6 : 1, stroke: i === on || (o && o.my.has(p.id)) ? "var(--ink)" : c, "stroke-width": 2, "data-i": i }); });
    P.forEach((p, i) => { const q = tg[i]; if (!q) return; sv(g, "rect", { x: (q.x - TW[i] / 2).toFixed(1), y: (q.y - SCT_NH / 2).toFixed(1), width: TW[i].toFixed(1), height: SCT_NH, rx: 7, fill: "var(--panel)", stroke: i === on ? "var(--ink)" : p.y >= 0 ? "var(--up)" : "var(--down)", "stroke-width": i === on ? 2 : 1 }); sv(g, "text", { x: q.x.toFixed(1), y: (q.y + 4).toFixed(1), "text-anchor": "middle", class: "m", "data-n": num[i] || p.id }, num[i] || p.name); });
    P.forEach((p, i) => { if (at[i]) sv(g, "text", { x: at[i].x.toFixed(1), y: at[i].y.toFixed(1), "text-anchor": at[i].a, "font-weight": i === on || (o && o.my.has(p.id)) ? 700 : 400 }, p.name); });
    g.addEventListener("click", e => { const q = g.getBoundingClientRect(), k = Wd / q.width, x = (e.clientX - q.left) * k, y = (e.clientY - q.top) * k; let best = -1, d = 40; const on2 = tg.findIndex((q, i) => q && Math.abs(q.x - x) <= TW[i] / 2 + 2 && Math.abs(q.y - y) <= SCT_NH / 2 + 2); if (on2 >= 0) { best = on2; d = -1; } pts.forEach((p, i) => { const v = Math.hypot(p.x - x, p.y - y); if (v < d) { d = v; best = i; } }); S[key] = best < 0 || P[best].id === S[key] ? "" : P[best].id; paint(); });
    return o ? at.filter((v, i) => !v && !tg[i]).length : num;
  }
  // 넓혀 보기 단추와 안내. 넓힐 만하지 않으면 아무것도 내지 않는다 → 지금 쓸 범위 | null
  function zoomBar(Q, unit) {
    const z = sctZoom(Q.rows); if (!z) return null; const n = z.off.length, b = btn(box, S.zoom ? "전체로 되돌리기" : "가운데 넓혀 보기", "zoom"); b.className = "wbtn" + (S.zoom ? " on" : ""); b.style.cssText = "align-self:flex-start;min-height:40px"; b.setAttribute("aria-pressed", String(S.zoom));
    if (!S.zoom) { add(box, "p", "멀리 있는 " + n + unit + " 때문에 나머지가 몰려 보이면 눌러 보세요."); return null; }
    const f = v => sg(v, ""), far = i => Math.hypot(Q.rows[i].x, Q.rows[i].y), L = z.off.slice().sort((p, q) => far(q) - far(p) || p - q).map(i => { const r = Q.rows[i]; return r.name + "(" + f(r.x) + ", " + f(r.y) + ")"; });
    add(box, "p", "가로 " + f(z.x[0]) + " ~ " + f(z.x[1]) + "%p, 세로 " + f(z.y[0]) + " ~ " + f(z.y[1]) + "%p 만 넓게 그렸습니다. 이 밖의 " + n + unit + "은 가장자리에 세모로 두었습니다(실제 거리는 더 멉니다)."); add(box, "p", "그림 밖(가로, 세로 %p, 먼 곳부터): " + L.join(" · ")); return z;
  }
  // 회사 값 내보내기 칸
  function expBar(Q, o) {
    const b = btn(box, S.exp ? "이 회사들 값 내보내기 접기 \u25b4" : "이 회사들 값 내보내기 \u25be", "exp"); b.className = "wbtn"; b.style.cssText = "align-self:flex-start;min-height:40px"; b.setAttribute("aria-expanded", String(S.exp)); if (!S.exp) return;
    const d = add(box, "div", null, "sctp"), g = add(d, "div", null, "seg"); g.setAttribute("role", "group"); g.setAttribute("aria-label", "내보낼 모양"); g.style.alignSelf = "flex-start"; [["text", "글"], ["csv", "표(CSV)"]].forEach(([v, t]) => btn(g, t, "fmt:" + v, S.fmt === v));
    const ta = add(d, "textarea"); ta.id = "sctText"; ta.readOnly = true; ta.rows = 9; ta.spellcheck = false; ta.setAttribute("aria-label", "내보낼 글"); ta.style.whiteSpace = S.fmt === "csv" ? "pre" : "pre-wrap"; ta.value = sctInText(Q, S.fmt, o);
    const a = add(d, "div", null, "scts"); a.style.alignItems = "center"; const cb = btn(a, "복사", "copy"); cb.className = "wbtn on"; cb.disabled = !ta.value;
    const sb = btn(a, "앱으로 보내기", "share"); sb.className = "wbtn"; sb.id = "sctShare"; sb.hidden = typeof navigator === "undefined" || typeof navigator.share !== "function"; sb.disabled = !ta.value;   // 공유 기능이 없는 브라우저(대개 PC)에서는 숨김
    sb.dataset.title = sctShareTitle(o.name, o.kind, S.fmt, Q.rows.length);
    const m = add(a, "span", null, "wqstate"); m.id = "sctSay"; m.setAttribute("role", "status");
    add(d, "p", "회사 " + Q.rows.length + "곳을 모두 적습니다" + (S.fmt === "csv" ? ". 표 프로그램에 붙여 넣을 때 쓰세요. 시가총액은 10억 달러, 없는 값은 빈칸입니다." : "(위에서 접어 둔 회사도 들어갑니다)."));
  }
  // 복사 도우미(복사 단추 · 보내기가 막혔을 때 함께 씀)
  async function copyRaw(ta, t) {
    let ok = false;
    try { if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(t); ok = true; } } catch (e) { ok = false; }
    if (!ok) { try { ta.focus({ preventScroll: true }); ta.select(); ta.setSelectionRange(0, t.length); ok = !!document.execCommand("copy"); } catch (e) { ok = false; } }
    return ok;
  }
  async function copyText() {
    const ta = document.getElementById("sctText"), m = document.getElementById("sctSay"); if (!ta || !m) return; const t = ta.value; if (!t) return;
    const ok = await copyRaw(ta, t);
    m.textContent = ok ? "복사했습니다. 붙여 넣으면 됩니다." : "자동 복사가 막혔습니다. 글상자를 길게 눌러 ‘전체 선택 → 복사’ 해 주세요."; m.className = "wqstate " + (ok ? "ok" : "warn");
  }
  // 앱으로 보내기(2027-01-02 04:31): 글상자와 같은 글(고른 모양 그대로)을 휴대폰 공유 창으로. 닫으면 취소 알림만, 막히면 같은 글을 대신 복사
  async function shareText() {
    const ta = document.getElementById("sctText"), m = document.getElementById("sctSay"), sb = document.getElementById("sctShare"); if (!ta || !m) return; const t = ta.value;
    if (!t) { m.textContent = "보낼 글이 없습니다."; m.className = "wqstate warn"; return; }
    let err = null;
    try { if (typeof navigator.share !== "function") throw new Error("no share"); await navigator.share({ title: (sb && sb.dataset.title) || sctShareTitle("", "", S.fmt, 0), text: t }); } catch (x) { err = x || new Error("share failed"); }
    const r = sctShareOutcome(err);
    if (r === "ok") { m.textContent = "공유 창으로 보냈습니다(고른 앱에서 확인해 주세요)."; m.className = "wqstate ok"; return; }
    if (r === "cancel") { m.textContent = "보내기를 취소했습니다."; m.className = "wqstate"; return; }
    const ok = await copyRaw(ta, t);
    m.textContent = ok ? "이 화면에서는 앱으로 보내기가 막혀 대신 복사했습니다. 붙여 넣으면 됩니다." : "앱으로 보내기와 자동 복사가 모두 막혔습니다. 글상자를 길게 눌러 ‘전체 선택 → 복사’ 해 주세요."; m.className = "wqstate " + (ok ? "ok" : "warn");
  }
  // 한 섹터(테마) 안의 회사 그림
  const SHOW = 12;
  function paintInside(q, Q, kind) {
    const my = new Set(mine(q)), nm = q.name, bk = btn(box, "\u2190 " + kind + " 전체로 돌아가기", "back"); bk.className = "wbtn"; bk.style.cssText = "align-self:flex-start;min-height:40px";
    add(box, "p", nm + " 안의 회사 " + Q.rows.length + "곳" + (Q.rows.some(v => v.out) ? "(목록 밖 내 종목 포함)" : "") + "입니다. 점선은 " + nm + "의 " + (S.k === "w" ? "시총 가중 값" : "가운데 값") + "(앞 16거래일 " + sg(Q.base.a, "%") + ", 최근 5거래일 " + sg(Q.base.b, "%") + ")입니다. 위로 갈수록 최근에, 오른쪽으로 갈수록 그 앞에 이 값보다 높았습니다.");
    const hid = draw(Q, { name: nm, my }, zoomBar(Q, "곳")), p = Q.rows.find(v => v.id === S.sym), pb = add(box, "div", null, "sctp"); pb.setAttribute("role", "status");
    if (p) {
      add(pb, "b", p.id + " · " + p.full); add(pb, "p", "앞 16거래일 " + sg(p.a, "%") + " (" + nm + "보다 " + sg(p.x, "%p") + ") \u2192 최근 5거래일 " + sg(p.b, "%") + " (" + nm + "보다 " + sg(p.y, "%p") + ")");
      const t = [p.ind, my.has(p.id) ? "내 관심종목" : "", p.out ? "수집 목록 밖이라 " + nm + " 값에는 넣지 않음(저장 일봉으로 셈)" : ""].filter(Boolean); if (t.length) add(pb, "p", t.join(" · ")); btn(pb, "기업 정보 보기", "co").className = "wbtn";
    } else add(pb, "p", "점이나 아래 티커를 누르면 회사 이름과 값이 나옵니다." + (hid ? " 자리가 좁아 " + hid + "곳은 점만 찍었습니다." : "") + (Q.rows.some(v => my.has(v.id)) ? " 테두리가 있는 큰 점은 내 관심종목입니다." : ""));
    const L = add(box, "div", null, "sctg"); SCT_GROUPS.forEach(([t, , y], i) => {
      const R = Q.rows.filter(v => v.g === i), d = add(L, "div", null, y < 0 ? "dn" : ""), V = S.more[i] ? R : R.filter((v, j) => j < SHOW || my.has(v.id) || v.id === S.sym); add(d, "small", t.replace("전체보다", kind + "보다") + " · " + R.length + "곳"); const N = add(d, "div", null, "sctn");
      V.forEach(v => btn(N, v.id + (my.has(v.id) ? " \u2605" : ""), "sym:" + v.id, v.id === S.sym)); if (!R.length) add(N, "p", "없음");
      if (R.length > SHOW && (S.more[i] || V.length < R.length)) { const b = btn(N, S.more[i] ? "줄이기" : (R.length - V.length) + "곳 더 보기", "more:" + i); b.style.cssText = "color:var(--soft);font-weight:400;text-decoration:underline"; b.setAttribute("aria-expanded", String(!!S.more[i])); }
    });
    const Z = Q.rows.filter(v => v.g < 0).map(v => v.id); if (Z.length) add(box, "p", nm + " 값과 차이가 0.0%p 인 토막이 있어 묶음에 넣지 않음: " + Z.join(", ")); if (Q.none.length) add(box, "p", "값 없음: " + Q.none.join(", "));
    expBar(Q, { name: nm, kind, k: S.k, date: X.snap.as_of, cap: asOfText(X.data), my, cell: watchCsvCell, foot: XEX_FOOT });
    add(box, "p", "21거래일 등락률에서 최근 5거래일을 떼어 내 겹치지 않는 두 토막으로 나눴습니다. '시총 가중'의 점선은 그 안의 큰 회사가 크게 끌고 갑니다. 묶음 안 차례는 시가총액이 큰 순일 뿐 유망도 순위가 아닙니다. 시가총액은 " + asOfText(X.data) + " 값입니다. 출처: 시세 요약(Alpaca, 분할 조정 · 배당 미반영). 지난 등락을 나눠 본 것일 뿐, 앞으로도 그런다는 뜻은 아니며 이 화면에서 검증하지 않았습니다. 매수·매도 추천이 아닙니다.", "sctf");
  }
  function paint() {
    const seat = document.getElementById("sView"); if (box.parentNode !== pane || (seat && box.nextElementSibling !== seat)) pane.insertBefore(box, seat || null);
    box.textContent = ""; const theme = S.by === "theme", T = add(box, "p", "섹터 흐름 · 앞 16거래일과 최근 5거래일", "sctt"), ok = X.data && X.snapState === "ok" && X.snap && X.snap.items;
    if (!ok) { add(box, "p", X.snapState === "failed" ? "시세 요약 파일을 읽지 못해 그리지 못했습니다. 탭을 다시 열어 주세요." : "시세 요약을 읽는 중…"); return; }
    add(T, "small", X.snap.as_of.slice(5).replace("-", "/") + " 종가 기준 · 실시간 아님");
    const s = add(box, "div", null, "scts"), g1 = add(s, "div", null, "seg"), g2 = add(s, "div", null, "seg"); g1.setAttribute("role", "group"); g1.setAttribute("aria-label", "묶는 기준"); g2.setAttribute("role", "group"); g2.setAttribute("aria-label", "셈하는 방법");
    [["sector", "섹터"], ["theme", "테마"]].forEach(([v, t]) => btn(g1, t, "by:" + v, S.by === v)); [["w", "시총 가중"], ["m", "가운데 값"]].forEach(([v, t]) => btn(g2, t, "k:" + v, S.k === v));
    if (theme && THEME.state !== "ok") { if (THEME.state === "idle") loadThemes(); add(box, "p", THEME.state === "failed" ? "테마 묶음 파일을 읽지 못했습니다. 섹터로는 볼 수 있습니다." : "테마 묶음을 읽는 중…"); return; }
    const st = stocksOf(X.data.items), G = groups(st).sort((a, b) => cap(b) - cap(a)), Q = sctBuild(st, X.snap.items, G, S.k, uniqueCompanies, medianOf); if (!Q || !Q.rows.length) { add(box, "p", "셀 수 있는 값이 없습니다."); return; }
    const kind = theme ? "테마" : "섹터";
    if (S.inn) { const q = G.find(v => v.id === S.inn), I = q && sctInside(q.list, ownIn(q), X.snap.items, S.k, uniqueCompanies, medianOf); if (I) { T.firstChild.textContent = q.name + " 안의 회사 흐름"; paintInside(q, I, kind); return; } S.inn = S.sym = ""; }
    add(box, "p", "점마다 " + kind + " 하나입니다. 점선은 수집 주식 전체(앞 16거래일 " + sg(Q.all.a, "%") + ", 최근 5거래일 " + sg(Q.all.b, "%") + ")이고, 위로 갈수록 최근에, 오른쪽으로 갈수록 그 앞에 전체보다 높았습니다.");
    const num = draw(Q, null, zoomBar(Q, "개")), hid = num.filter(Boolean).length, tag = v => num[Q.rows.indexOf(v)], p = Q.rows.find(v => v.id === S.pick), pb = add(box, "div", null, "sctp"); pb.setAttribute("role", "status");
    if (p) {
      const q = G.find(v => v.id === p.id), m = mine(q); add(pb, "b", (tag(p) ? tag(p) + " · " : "") + p.name); add(pb, "p", "앞 16거래일 " + sg(p.a, "%") + " (전체보다 " + sg(p.x, "%p") + ") \u2192 최근 5거래일 " + sg(p.b, "%") + " (전체보다 " + sg(p.y, "%p") + ")");
      add(pb, "p", "회사 " + p.n + "곳" + (p.miss ? " · 값 없음 " + p.miss : "") + (p.n < SCT_FEW ? " · 회사가 적어 한 곳에 크게 흔들립니다" : "") + (m.length ? " · 내 관심종목 " + m.join(", ") : "")); const ac = add(pb, "div", null, "scts"); if (p.n > 1) btn(ac, "안의 회사 " + p.n + "곳을 그림으로 보기", "in").className = "wbtn on"; btn(ac, "이 " + kind + " 종목 보기", "go").className = "wbtn";
    } else add(pb, "p", "점이나 아래 이름을 누르면 값이 나옵니다." + (hid ? " 자리가 좁아 이름을 못 쓴 점 " + hid + "개는 번호로 적었고, 아래 이름 앞에 같은 번호가 있습니다(순위 아님)." : ""));
    const L = add(box, "div", null, "sctg"); SCT_GROUPS.forEach(([t, , y], i) => { const R = Q.rows.filter(v => v.g === i), d = add(L, "div", null, y < 0 ? "dn" : ""); add(d, "small", t + " · " + R.length + "개"); const N = add(d, "div", null, "sctn"); R.forEach(v => { const b = btn(N, v.name, "pick:" + v.id, v.id === S.pick); if (tag(v)) { const e = document.createElement("i"); e.textContent = tag(v); b.prepend(e); } }); if (!R.length) add(N, "p", "없음"); });
    const Z = Q.rows.filter(v => v.g < 0).map(v => (tag(v) ? tag(v) + " " : "") + v.name); if (Z.length) add(box, "p", "전체와 차이가 0.0%p 인 토막이 있어 묶음에 넣지 않음: " + Z.join(", ")); if (Q.none.length) add(box, "p", "값 없음: " + Q.none.join(", "));
    add(box, "p", "21거래일 등락률에서 최근 5거래일을 떼어 내 겹치지 않는 두 토막으로 나눴습니다. '시총 가중'은 큰 회사에 무게를 더 둔 평균이고 '가운데 값'은 회사들의 한가운데 값이라, 둘이 다르면 큰 회사 몇 곳의 영향일 수 있습니다. 시가총액은 " + asOfText(X.data) + " 값입니다." + (theme ? " 속이 빈 점은 회사가 " + SCT_FEW + "곳보다 적은 테마입니다. 테마 묶음은 이 화면이 정한 것입니다." : "") + " 묶음 안 차례는 시가총액 합이 큰 순일 뿐 유망도 순위가 아닙니다. 출처: 시세 요약(Alpaca, 분할 조정 · 배당 미반영). 지난 등락을 나눠 본 것일 뿐, 위로 올라온 " + kind + "가 앞으로도 그런다는 뜻은 아니며 이 화면에서 검증하지 않았습니다. 매수·매도 추천이 아닙니다.", "sctf");
  }
  // 내보내기용: kind = "sector" | "theme" → {k, all, rows, none, date} | null (이 칸에서 고른 셈법을 따른다)
  window.sctFor = kind => {
    if (!X.data || X.snapState !== "ok" || !X.snap || !X.snap.items || (kind === "theme" && THEME.state !== "ok")) return null;
    const st = stocksOf(X.data.items), Q = sctBuild(st, X.snap.items, groups(st, kind).sort((a, b) => cap(b) - cap(a)), S.k, uniqueCompanies, medianOf);
    return Q && Q.rows.length ? Object.assign({ k: S.k, date: X.snap.as_of }, Q) : null;
  };
  const cap = q => uniqueCompanies(q.list).reduce((s, x) => s + (x.cap_b || 0), 0);
  box.addEventListener("click", e => {
    const b = e.target.closest("[data-sct]"); if (!b) return; const [k, v] = b.dataset.sct.split(":");
    if (k === "go") { if (S.by === "theme") { const t = (THEME.list || []).find(x => x.id === S.pick); if (t) exploreShowTheme(t); } else exploreShow(S.pick, "all"); return; }
    if (k === "co") { openCompany(S.sym); return; }
    if (k === "copy") { copyText(); return; }
    if (k === "share") { shareText(); return; }
    if (k === "exp") S.exp = !S.exp; if (k === "fmt") S.fmt = v; if (["in", "back", "by"].includes(k)) S.exp = false;
    if (k === "zoom") S.zoom = !S.zoom; if (["in", "back", "by"].includes(k)) S.zoom = false;
    if (k === "in") { S.inn = S.pick; S.sym = ""; S.more = {}; } if (k === "back") S.inn = S.sym = ""; if (k === "sym") S.sym = S.sym === v ? "" : v; if (k === "more") S.more[v] = !S.more[v];
    if (k === "by" && S.by !== v) { S.by = v; S.pick = S.inn = S.sym = ""; } if (k === "k") { S.k = v; document.dispatchEvent(new Event("sctpaint")); } if (k === "pick") S.pick = S.pick === v ? "" : v;
    paint(); const f = [...box.querySelectorAll("[data-sct]")].find(x => x.dataset.sct === (v == null ? k : k + ":" + v)); if (f) f.focus({ preventScroll: true });
    if (k === "in" || k === "back") { box.scrollIntoView({ block: "start" }); const g = box.querySelector(k === "in" ? '[data-sct="back"]' : '[data-sct="in"]'); if (g) g.focus({ preventScroll: true }); }
    if ((k === "pick" && S.pick) || (k === "sym" && S.sym)) { const p = box.querySelector(".sctp"); if (p && p.getBoundingClientRect().top < 0) p.scrollIntoView({ block: "center" }); }
  });
  const prev = window.paintSectors; window.paintSectors = function () { const r = prev.apply(this, arguments); try { paint(); } catch (e) { box.textContent = ""; add(box, "p", "섹터 흐름을 그리지 못했습니다. 아래 섹터 비교는 그대로 쓸 수 있습니다."); } return r; };
  let w = 0; addEventListener("resize", () => { if (box.offsetHeight && box.clientWidth !== w) { w = box.clientWidth; paint(); } });
  if (X.mode === "sector" && X.data) window.paintSectors();
})();
