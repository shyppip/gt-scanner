// breadth.js — 시장 탐색 탭 "섹터 비교" 보기 맨 위 "시장 폭" 칸 (2026-12-26 개발 작업, 로드맵 S).
// 지수가 아니라 종목 수로 시장을 본다: 날마다 오른 종목 비율과, 종가가 자기 50일 평균선 위에 있는 종목 비율을 그림으로 그린다. 섹터마다의 비율과 "SPY 는 올랐는데 내린 종목이 더 많았던 날"도 센다.
// 자료: data/breadth.json(수집된 주식 목록의 일봉을 Alpaca SIP · 분할 조정으로 받아 이 파일의 brdBuild 로 셈한 결과. 종목별 일봉은 저장하지 않는다). 배당 미반영.
// 셈: 오름 · 내림 = 그날 종가와 바로 앞 거래일 종가(소수 둘째 자리)를 견준 것. 50일선 = 그날까지 거래일 50개 종가의 평균(하루라도 비면 그 종목은 그날 50일선 수에서 뺀다). 그날 뒤의 값은 쓰지 않는다.
// 지킬 것: 목록은 "지금" 지수에 든 종목이라 그사이 빠진 종목이 없다(지난 값이 실제보다 좋게 보일 수 있다는 안내를 빼지 말 것). 방향 · 예측 · 점수 · 매수 · 매도 판단을 만들지 않는다.
// 등락선(2026-12-26 09:51): 날마다 (오름 − 내림)을 더한 선과 SPY 를 위아래 두 칸으로 나눠 그린다(눈금 단위가 달라 한 칸에 겹치지 않는다). 고른 기간의 첫날이 0 이다.
// 이어 받기: 저장 파일이 최신 확정 거래일보다 늦으면 단추가 나온다. 누를 때만 Stock Relay 로 일봉을 받아 같은 셈으로 뒤의 날만 잇는다(기기 "breadth-fresh-v1", 저장 파일이 따라잡으면 지운다). 저장 파일 · db 는 바꾸지 않는다.
// 함께 잇기(2026-12-26 13:10 회차): 아래 "섹터 · 테마별 폭"(secbreadth.js)이 같은 날짜 자료를 갖고 있으면 그 칸의 받기(window.sbwShare)를 불러 두 칸을 함께 잇는다(50일치를 통째로 받지 않아 데이터가 적다). 자료가 맞지 않으면 이 파일의 own() 이 예전처럼 스스로 받는다.
// 한 번에 받기(2026-12-26 13:51 회차): 시장 탐색 맨 위 "종가 받기"(xfresh.js)가 끝나면 brdShare.load · late · get · wait 로 이 칸도 이어 준다. 이 칸이 보이지 않을 때도 읽고 잇기 때문에, 가려진 채 그린 그림은 칸이 보일 때 너비에 맞춰 다시 그린다(S.hid).
// xfresh.js 다음(index.html 맨 끝)에 불러온다. brdDays · brdBuild · brdClean · brdJoin · brdSum · brdSplit 은 node 로 테스트한다.
let brdNow = null;   // 지금 화면의 시장 폭 {D, span} — 비교 표 내보내기(secexport.js)가 읽는다. 바뀌면 document 에 "brdpaint" 를 알린다
const BRD_KEY = "breadth-fresh-v1", BRD_MA = 50, BRD_MIN = 0.9, BRD_CHUNK = 60, BRD_GAP = 60, BRD_AGO = 21;
// 거래일 목록: to 에서 앞으로 n개(오래된 것이 먼저). T = {trading(ymd), shift(ymd, n)}
function brdDays(to, n, T) { const out = [to]; let d = to; while (out.length < n) { d = T.shift(d, -1); if (T.trading(d)) out.push(d); } return out.reverse(); }
// close = {티커: Map(날짜 → 종가)}, days = 거래일(오래된 것 먼저), from = 첫 결과 날의 번호, secOf = 티커 → 섹터 코드
// → {rows: [[날짜, 오름, 내림, 그대로, 50일선을 셀 수 있는 종목, 그 가운데 위, SPY 종가|null]], sec(i): {섹터: [위, 셀 수 있는 종목]}}
function brdBuild(syms, close, days, from, secOf, spy) {
  const N = days.length, rows = days.map(d => [d, 0, 0, 0, 0, 0, spy && spy.get(d) != null ? spy.get(d) : null]), secs = days.map(() => ({}));
  syms.forEach(s => {
    const m = close[s]; if (!m) return; const v = days.map(d => { const c = m.get(d); return c > 0 ? c : null; }), sec = secOf(s) || "none"; let sum = 0, have = 0;
    for (let i = 0; i < N; i++) {
      if (v[i] != null) { sum += v[i]; have++; } if (i >= BRD_MA && v[i - BRD_MA] != null) { sum -= v[i - BRD_MA]; have--; }
      if (v[i] == null) continue; const r = rows[i];
      if (i && v[i - 1] != null) r[v[i] > v[i - 1] ? 1 : v[i] < v[i - 1] ? 2 : 3]++;
      if (have === BRD_MA) { const up = v[i] - sum / BRD_MA > 1e-7, q = secs[i][sec] = secs[i][sec] || [0, 0]; r[4]++; q[1]++; if (up) { r[5]++; q[0]++; } }
    }
  });
  return { rows: rows.slice(from), sec: d => secs[days.indexOf(d)] || null };
}
// 저장 파일 확인: 줄 형식 · 날짜 차례 · 수가 맞지 않으면 null(짐작해 고치지 않는다)
function brdClean(j) {
  if (!j || !Array.isArray(j.rows) || !(j.total > 0) || typeof j.as_of !== "string") return null; let p = "";
  const ok = j.rows.length > 0 && j.rows.every(r => { const g = Array.isArray(r) && r.length === 7 && /^\d{4}-\d\d-\d\d$/.test(r[0]) && r[0] > p && r.slice(1, 6).every(x => Number.isInteger(x) && x >= 0) && r[5] <= r[4] && r[1] + r[2] + r[3] > 0 && (r[6] == null || r[6] > 0); if (g) p = r[0]; return g; });
  const secOk = q => q && typeof q === "object" && Object.keys(q).every(k => Array.isArray(q[k]) && q[k].length === 2 && q[k].every(x => Number.isInteger(x) && x >= 0) && q[k][0] <= q[k][1]);
  return ok && p === j.as_of && secOk(j.sec) && secOk(j.sec_ago || {}) ? j : null;
}
// 저장 파일 뒤에 새로 셈한 날만 잇는다
function brdJoin(base, more) { return more && more.was === base.as_of && more.rows.length && more.rows[0][0] > base.as_of ? Object.assign({}, base, { rows: base.rows.concat(more.rows), as_of: more.as_of, sec: more.sec, sec_ago: more.sec_ago, ago: more.ago }) : base; }
const brdUp = r => r[1] / (r[1] + r[2] + r[3]) * 100, brdMa = r => (r[4] ? r[5] / r[4] * 100 : null);
// 마지막 날 요약: 비율, n거래일 앞과의 차이(%p), 기간 안 가장 높은 · 낮은 날
function brdSum(rows) {
  const L = rows[rows.length - 1], at = n => (rows.length > n ? rows[rows.length - 1 - n] : null), W = rows.filter(r => r[4]); let hi = null, lo = null;
  W.forEach(r => { if (!hi || brdMa(r) > brdMa(hi)) hi = r; if (!lo || brdMa(r) < brdMa(lo)) lo = r; });
  const df = n => { const p = at(n); return p && brdMa(p) != null && brdMa(L) != null ? brdMa(L) - brdMa(p) : null; };
  return { last: L, up: brdUp(L), ma: brdMa(L), d5: df(5), d21: df(21), hi, lo };
}
// SPY 와 종목 수가 엇갈린 날. a = SPY 오름 · 내린 종목이 더 많음, b = SPY 내림 · 오른 종목이 더 많음. n = SPY 등락을 아는 날
function brdSplit(rows) {
  const o = { n: 0, a: [], b: [] }; for (let i = 1; i < rows.length; i++) { const r = rows[i], p = rows[i - 1]; if (r[6] == null || p[6] == null) continue; const c = (r[6] / p[6] - 1) * 100; o.n++; if (c > 0 && r[2] > r[1]) o.a.push({ r, c }); else if (c < 0 && r[1] > r[2]) o.b.push({ r, c }); } return o;
}
// 누적 등락선: 첫날을 0 으로 두고 뒤의 날마다 (오름 − 내림) 종목 수를 더한다. spy = 첫날 종가 대비 %(첫날 값이 없으면 모두 null).
// adHi · spyHi = 가장 높은 값에 처음 닿은 자리. tops = 앞의 날이 BRD_TOP 개 이상 쌓인 뒤 SPY 종가가 그때까지의 최고를 넘은 날(그날까지의 값만 씀), ok = 등락선도 그때까지의 최고를 넘었나
const BRD_TOP = 20;
function brdLine(rows) {
  const ad = [], spy = [], s0 = rows.length ? rows[0][6] : null, tops = []; let sum = 0, adHi = 0, spyHi = -1;
  rows.forEach((r, i) => {
    if (i) sum += r[1] - r[2]; ad.push(sum); spy.push(s0 > 0 && r[6] != null ? (r[6] / s0 - 1) * 100 : null);
    const ok = i > 0 && sum > ad[adHi], top = spy[i] != null && (spyHi < 0 || r[6] > rows[spyHi][6]);
    if (top && i >= BRD_TOP) tops.push({ d: r[0], ok }); if (ok) adHi = i; if (top) spyHi = i;
  });
  return { ad, spy, adHi, spyHi, tops };
}
if (typeof module !== "undefined") module.exports = { brdLine, brdDays, brdBuild, brdClean, brdJoin, brdUp, brdMa, brdSum, brdSplit };

if (typeof document !== "undefined") (function () {
  const pane = document.getElementById("xSecView"); if (!pane || typeof X === "undefined" || typeof window.paintSectors !== "function") return;
  const S = { base: null, more: null, state: "idle", key: "ma", span: 0, pick: -1, open: false, busy: 0, with: 0, part: 0, of: 1, err: "", hid: false, job: null, ready: null }, B = "#brdBox", NS = "http://www.w3.org/2000/svg";
  const md = d => +d.slice(5, 7) + "/" + +d.slice(8, 10), p0 = v => (v == null ? "–" : Math.round(v) + "%"), sg = (v, u) => (v == null ? "–" : (Math.abs(v) < 0.05 ? "" : v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(1) + u);
  const css = document.createElement("style"); css.textContent = B + "{background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:12px 14px;display:flex;flex-direction:column;gap:8px;font-size:13px;min-width:0}" + B + " p{margin:0;color:var(--soft);overflow-wrap:anywhere}" + B + " .brdt{font-size:16px;font-weight:600;color:var(--ink)}" + B + " .brdt small{display:block;font-size:12px;font-weight:400;color:var(--muted)}"
    + B + " .brdk{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}" + B + " .brdk div{background:var(--bg);border-radius:10px;padding:8px 10px;min-width:0}" + B + " .brdk b{display:block;font-family:var(--num);font-size:22px;font-weight:600;color:var(--ink)}" + B + " .brdk small{display:block;font-size:12px;color:var(--soft)}"
    + B + " .brds{display:flex;flex-wrap:wrap;gap:8px}" + B + " .seg{background:var(--bg)}" + B + " .seg button{min-height:40px;padding:6px 11px}" + B + " svg{display:block;width:100%;height:auto;border-radius:8px;background:var(--bg);touch-action:pan-y;cursor:pointer}" + B + " svg text{font-family:var(--num);font-size:11px;fill:var(--muted)}"
    + B + " .brdr{color:var(--ink);min-height:38px}" + B + " .brdh{color:var(--ink);font-weight:600;margin-top:4px}" + B + " .wbtn{align-self:flex-start;min-height:40px}" + B + " .wbtn:disabled{opacity:.6}" + B + " p.bad{color:var(--ma5)}" + B + " .brdf{font-size:12px;color:var(--muted)}"
    + B + " table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:12.5px}" + B + " th," + B + " td{padding:8px 2px;text-align:right;border-bottom:1px solid var(--line);font-weight:500}" + B + " th:first-child{text-align:left}" + B + " thead th{font-size:11.5px;color:var(--soft)}" + B + " td small{display:block;font-size:11px;color:var(--muted)}";
  document.head.appendChild(css);
  const box = document.createElement("section"); box.id = "brdBox"; box.setAttribute("aria-label", "시장 폭");
  const add = (p, t, x, c) => { const e = document.createElement(t); if (x != null) e.textContent = x; if (c) e.className = c; p.appendChild(e); return e; }, sv = (p, t, a, x) => { const e = document.createElementNS(NS, t); Object.keys(a).forEach(k => e.setAttribute(k, a[k])); if (x != null) e.textContent = x; p.appendChild(e); return e; };
  const target = () => { const p = zoneParts(new Date(Date.now() - 30 * 60000), "America/New_York"); return lastCompleteDay(p.ymd, p.min); };
  const data = () => (S.more ? brdJoin(S.base, S.more) : S.base), view = () => { const r = data().rows; return S.span ? r.slice(-S.span) : r; };
  const drop = () => { S.more = null; try { localStorage.removeItem(BRD_KEY); } catch (e) { /* 기억만 못 함 */ } };
  const btn = (p, t, k, on) => { const b = add(p, "button", t); b.type = "button"; b.dataset.brd = k; if (on != null) b.setAttribute("aria-pressed", String(on)); return b; };
  function read(r) {
    const n = r[1] + r[2] + r[3];
    return md(r[0]) + " · 오름 " + r[1] + " · 내림 " + r[2] + (r[3] ? " · 그대로 " + r[3] : "") + " (오른 비율 " + p0(r[1] / n * 100) + ") · 50일선 위 " + (r[4] ? r[5] + "/" + r[4] + " (" + p0(brdMa(r)) + ")" : "값 없음");
  }
  function chart(R) {
    const W = Math.max(260, Math.floor(box.clientWidth - 30) || 330), H = 170, l = 6, rr = 36, t = 10, b = 20, iw = W - l - rr, ih = H - t - b, n = R.length, x = i => l + (i + 0.5) * iw / n, y = v => t + (100 - v) / 100 * ih, ma = S.key === "ma";
    const g = sv(box, "svg", { viewBox: "0 0 " + W + " " + H, role: "img", "aria-label": (ma ? "50일 평균선 위에 있는 종목 비율" : "날마다 오른 종목 비율") + ", " + R[0][0] + "부터 " + R[n - 1][0] + "까지. 마지막 값 " + p0(ma ? brdMa(R[n - 1]) : brdUp(R[n - 1])) });
    [0, 50, 100].forEach(v => { sv(g, "line", { x1: l, x2: W - rr, y1: y(v), y2: y(v), stroke: "var(--line)", "stroke-width": 1, "stroke-dasharray": v === 50 ? "4 3" : "none" }); sv(g, "text", { x: W - rr + 4, y: y(v) + 4 }, v + "%"); });
    if (ma) { let d = "", pen = false; R.forEach((r, i) => { const v = brdMa(r); if (v == null) { pen = false; return; } d += (pen ? "L" : "M") + x(i).toFixed(1) + " " + y(v).toFixed(1); pen = true; }); sv(g, "path", { d, fill: "none", stroke: "var(--ma20)", "stroke-width": 2, "stroke-linejoin": "round" }); }
    else R.forEach((r, i) => { const v = brdUp(r), a = y(Math.max(v, 50)), c = y(Math.min(v, 50)); sv(g, "rect", { x: (x(i) - iw / n * 0.4).toFixed(2), y: a.toFixed(1), width: Math.max(0.6, iw / n * 0.8).toFixed(2), height: Math.max(0.8, c - a).toFixed(1), fill: v >= 50 ? "var(--up)" : "var(--down)" }); });
    let last = "", px = -99; R.forEach((r, i) => { const m = r[0].slice(0, 7); if (m !== last && i && x(i) - px > 44 && x(i) < W - rr - 14) { sv(g, "text", { x: x(i), y: H - 5, "text-anchor": "middle" }, +m.slice(5) + "월"); px = x(i); } last = m; });
    const cur = sv(g, "line", { y1: t, y2: H - b, stroke: "var(--ink)", "stroke-width": 1, opacity: 0 }), dot = sv(g, "circle", { r: 4, fill: "var(--ink)", opacity: 0 }), say = add(box, "p", "", "brdr"); say.setAttribute("role", "status");
    const show = i => { S.pick = i; const k = i < 0 ? n - 1 : i, v = ma ? brdMa(R[k]) : brdUp(R[k]); say.textContent = read(R[k]) + (i < 0 ? " — 그림을 누르면 그날 값이 나옵니다." : ""); cur.setAttribute("opacity", i < 0 ? 0 : 0.6); dot.setAttribute("opacity", v == null ? 0 : 1); cur.setAttribute("x1", x(k)); cur.setAttribute("x2", x(k)); if (v != null) { dot.setAttribute("cx", x(k)); dot.setAttribute("cy", y(v)); } };
    const at = e => { const q = g.getBoundingClientRect(); show(Math.max(0, Math.min(n - 1, Math.floor(((e.clientX - q.left) / q.width * W - l) / iw * n)))); };
    g.addEventListener("pointerdown", at); g.addEventListener("pointermove", e => { if (e.pointerType === "mouse" || e.buttons) at(e); }); show(S.pick < n ? S.pick : -1);
  }
  // 등락선 보기: 위 칸 = 누적 등락선(종목 수), 아래 칸 = SPY(첫날 대비 %). 눈금은 칸마다 따로
  const cnt = v => (v < 0 ? "\u2212" : v > 0 ? "+" : "") + Math.abs(v).toLocaleString("en-US");
  function lineChart(R, Q) {
    const W = Math.max(260, Math.floor(box.clientWidth - 30) || 330), l = 6, rr = 50, b = 20, h = 96, gapY = 26, t1 = 22, t2 = t1 + h + gapY, H = t2 + h + b, iw = W - l - rr, n = R.length, x = i => l + (i + 0.5) * iw / n;
    const g = sv(box, "svg", { viewBox: "0 0 " + W + " " + H, role: "img", "aria-label": "누적 등락선과 SPY, " + R[0][0] + "부터 " + R[n - 1][0] + "까지. 마지막 값 등락선 " + cnt(Q.ad[n - 1]) + ", SPY " + sg(Q.spy[n - 1], "%") });
    const part = (vals, top, name, color, fmt) => {
      const V = vals.filter(v => v != null), lo = Math.min(0, ...V), hi = Math.max(0, ...V), sp = hi - lo || 1, y = v => top + (hi - v) / sp * h; sv(g, "text", { x: l + 2, y: top - 8 }, name);
      [hi, 0, lo].filter((v, i, a) => a.indexOf(v) === i && (v === 0 || Math.abs(y(v) - y(0)) > 13)).forEach(v => { sv(g, "line", { x1: l, x2: W - rr, y1: y(v), y2: y(v), stroke: "var(--line)", "stroke-width": 1, "stroke-dasharray": v ? "none" : "4 3" }); sv(g, "text", { x: W - rr + 4, y: y(v) + 4 }, v ? fmt(v) : "0"); });
      let d = "", pen = false; vals.forEach((v, i) => { if (v == null) { pen = false; return; } d += (pen ? "L" : "M") + x(i).toFixed(1) + " " + y(v).toFixed(1); pen = true; }); sv(g, "path", { d, fill: "none", stroke: color, "stroke-width": 2, "stroke-linejoin": "round" });
      return { y, vals, dot: sv(g, "circle", { r: 4, fill: "var(--ink)", opacity: 0 }) };
    };
    const P = [part(Q.ad, t1, "누적 등락선 (종목 수)", "var(--ma20)", cnt)]; if (Q.spyHi >= 0) P.push(part(Q.spy, t2, "SPY (첫날 대비)", "var(--vwap)", v => sg(v, "%")));
    let last = "", px = -99; R.forEach((r, i) => { const m = r[0].slice(0, 7); if (m !== last && i && x(i) - px > 44 && x(i) < W - rr - 14) { sv(g, "text", { x: x(i), y: H - 5, "text-anchor": "middle" }, +m.slice(5) + "월"); px = x(i); } last = m; });
    const cur = sv(g, "line", { y1: t1, y2: H - b, stroke: "var(--ink)", "stroke-width": 1, opacity: 0 }), say = add(box, "p", "", "brdr"); say.setAttribute("role", "status");
    const show = i => { S.pick = i; const k = i < 0 ? n - 1 : i, r = R[k]; say.textContent = md(r[0]) + " · 등락선 " + cnt(Q.ad[k]) + " (그날 오름 " + r[1] + " · 내림 " + r[2] + ") · SPY " + sg(Q.spy[k], "%") + (i < 0 ? " — 그림을 누르면 그날 값이 나옵니다." : ""); cur.setAttribute("opacity", i < 0 ? 0 : 0.6); cur.setAttribute("x1", x(k)); cur.setAttribute("x2", x(k)); P.forEach(p => { const v = p.vals[k]; p.dot.setAttribute("opacity", v == null ? 0 : 1); if (v != null) { p.dot.setAttribute("cx", x(k)); p.dot.setAttribute("cy", p.y(v)); } }); };
    const at = e => { const q = g.getBoundingClientRect(); show(Math.max(0, Math.min(n - 1, Math.floor(((e.clientX - q.left) / q.width * W - l) / iw * n)))); };
    g.addEventListener("pointerdown", at); g.addEventListener("pointermove", e => { if (e.pointerType === "mouse" || e.buttons) at(e); }); show(S.pick < n ? S.pick : -1);
  }
  function lineSay(R, Q) {
    const n = R.length - 1, from = md(R[0][0]), at = i => md(R[i][0]) + (i === n ? "(마지막 날)" : "");
    if (Q.spyHi >= 0) add(box, "p", from + " 뒤로 가장 높았던 날: 등락선 " + at(Q.adHi) + ", SPY " + at(Q.spyHi) + ".");
    const T = Q.tops, ok = T.filter(v => v.ok).length;
    add(box, "p", T.length ? "SPY 종가가 이 기간의 최고를 새로 쓴 날 " + T.length + "일 가운데, 등락선도 함께 최고를 새로 쓴 날은 " + ok + "일입니다. 최근: " + T.slice(-4).reverse().map(v => md(v.d) + (v.ok ? " 함께" : " SPY 만")).join(", ") + "." : "이 기간에는 처음 " + BRD_TOP + "거래일 뒤로 SPY 종가가 최고를 새로 쓴 날이 없습니다.");
    add(box, "p", "등락선 = 날마다 (오른 종목 − 내린 종목)을 더한 값으로, " + from + "을 0 으로 둡니다. 큰 회사도 작은 회사도 한 표씩 셉니다. 기간을 바꾸면 시작점과 최고가 달라집니다. 최고를 새로 썼는지는 그날까지의 값만으로 가리고, 처음 " + BRD_TOP + "거래일은 뺍니다. 두 선이 엇갈린 뒤 주가가 어떻게 됐는지는 검증하지 않았습니다.", "brdf");
  }
  const shared = () => (window.sbwShare && S.base ? window.sbwShare.can(S.base.as_of, target(), S.base.total) : 0);
  let told = 0;
  function paint() { draw(); S.hid = !box.offsetWidth; if (!S.busy) told = shared(); }
  function draw() {
    if (pane.firstChild !== box) pane.insertBefore(box, pane.firstChild); box.textContent = "";
    const T = add(box, "p", "시장 폭 · 몇 종목이 함께 움직였나", "brdt");
    if (S.state !== "ok") { add(box, "p", S.state === "failed" ? "시장 폭 자료를 읽지 못했습니다. 아래 시장 지도와 섹터 비교는 그대로 쓸 수 있습니다." : "시장 폭 자료를 불러오는 중…", S.state === "failed" ? "bad" : ""); return; }
    const D = data(), A = brdSum(D.rows), R = view(), L = A.last, tg = target(), gap = D.as_of < tg ? tradingDaysBetween(D.as_of, tg) : 0;
    if (!brdNow || brdNow.D.as_of !== D.as_of || brdNow.D.rows.length !== D.rows.length || brdNow.span !== S.span) { brdNow = { D, span: S.span }; document.dispatchEvent(new Event("brdpaint")); }
    add(T, "small", md(D.as_of) + " 종가 기준 · 수집된 주식 " + D.total + "개 · 실시간 아님");
    const k = add(box, "div", null, "brdk"), a = add(k, "div"), c = add(k, "div");
    add(a, "small", "그날 오른 종목"); add(a, "b", p0(A.up)); add(a, "small", "오름 " + L[1] + " · 내림 " + L[2]);
    add(c, "small", "50일 평균선 위"); add(c, "b", p0(A.ma)); add(c, "small", "5거래일 전보다 " + sg(A.d5, "%p"));
    if (gap || S.busy || S.err) {
      if (gap && gap <= BRD_GAP) { const b = btn(box, S.busy ? "받는 중… " + Math.min(99, Math.floor(S.part / S.of * 100)) + "%" : md(tg) + " 종가까지 잇기 (" + gap + "거래일)", "get"); b.className = "wbtn"; b.disabled = !!S.busy; const q = S.busy ? S.with : shared(); add(box, "p", "누르면 이 기기에서만 뒤의 날을 이어 셈합니다. " + (q ? "아래 \"섹터 · 테마별 폭\" 칸도 함께 이어집니다(데이터 " + q + "MB 안팎)." : "데이터를 5MB 안팎 씁니다."), "brdf"); }
      else if (gap) add(box, "p", "저장된 값이 " + gap + "거래일 늦어 이 화면에서 이을 수 없습니다.", "bad");
      if (S.err) { if (typeof tpbLine === "function") box.appendChild(tpbLine("brd", S.err)); else add(box, "p", S.err, "bad"); }   // 짧은 안내 + "까닭 보기"(topbar.js)
    }
    const s = add(box, "div", null, "brds"), g1 = add(s, "div", null, "seg"), g2 = add(s, "div", null, "seg"); g1.setAttribute("role", "group"); g1.setAttribute("aria-label", "그림으로 볼 것"); g2.setAttribute("role", "group"); g2.setAttribute("aria-label", "기간");
    [["ma", "50일선 위"], ["up", "날마다 오름"], ["ad", "등락선"]].forEach(([v, t]) => btn(g1, t, "key:" + v, S.key === v)); [[63, "3개월"], [0, "전체"]].forEach(([v, t]) => btn(g2, t, "span:" + v, S.span === v));
    if (S.key === "ad") { const Q = brdLine(R); lineChart(R, Q); lineSay(R, Q); } else chart(R);
    if (S.key !== "ad" && A.hi && A.lo) add(box, "p", md(D.rows[0][0]) + " 뒤로 50일선 위 비율은 " + p0(brdMa(A.lo)) + "(" + md(A.lo[0]) + ") ~ " + p0(brdMa(A.hi)) + "(" + md(A.hi[0]) + ") 사이였습니다.");
    btn(box, S.open ? "섹터별 · 엇갈린 날 접기" : "섹터별 · SPY 와 엇갈린 날 보기", "open").className = "wbtn"; box.lastChild.setAttribute("aria-expanded", String(S.open));
    if (S.open) {
      add(box, "p", "섹터마다 50일선 위에 있는 종목", "brdh"); const t = add(box, "table"), h = add(add(t, "thead"), "tr"), tb = add(t, "tbody"); ["섹터", md(D.as_of), md(D.ago), "차이"].forEach(x => { add(h, "th", x).scope = "col"; });
      const nm = id => (id === "none" ? "분류 미확인" : (typeof sectorName === "function" && sectorName(id)) || id), pc = q => (q && q[1] ? q[0] / q[1] * 100 : null);
      Object.keys(D.sec).filter(id => D.sec[id][1]).sort((x, y) => (x === "none") - (y === "none") || pc(D.sec[y]) - pc(D.sec[x]) || (x < y ? -1 : 1)).forEach(id => { const q = D.sec[id], o = (D.sec_ago || {})[id], few = q[1] < 10, tr = add(tb, "tr"); add(tr, "th", nm(id)).scope = "row"; [q, o].forEach(z => { const d = add(tr, "td", few || !z || !z[1] ? "–" : p0(pc(z)), "num"); add(d, "small", z && z[1] ? z[0] + "/" + z[1] + (few ? " 적음" : "") : "값 없음"); }); const df = few || pc(o) == null ? null : pc(q) - pc(o); add(tr, "td", df == null ? "–" : sg(df, "%p"), "num"); });
      add(box, "p", "비율이 큰 섹터부터 놓았을 뿐 유망도 순위가 아닙니다. 종목 10개 미만이면 비율을 내지 않습니다.", "brdf");
      const Z = brdSplit(R), say = (w, q) => { add(box, "p", w + ": " + Z.n + "거래일 가운데 " + q.length + "일", "brdh"); if (q.length) add(box, "p", "최근 " + Math.min(5, q.length) + "번: " + q.slice(-5).reverse().map(v => md(v.r[0]) + " (SPY " + (Math.abs(v.c) < 0.005 ? "0.00%" : (v.c < 0 ? "\u2212" : "+") + Math.abs(v.c).toFixed(2) + "%") + ", 오름 " + v.r[1] + " · 내림 " + v.r[2] + ")").join(", ")); };
      say("SPY 는 올랐는데 내린 종목이 더 많았던 날", Z.a); say("SPY 는 내렸는데 오른 종목이 더 많았던 날", Z.b);
      add(box, "p", "SPY 는 큰 회사에 무게를 더 두므로, 큰 회사 몇 곳이 크게 움직이면 종목 수와 엇갈릴 수 있습니다. 위에서 고른 기간(" + (S.span ? "3개월" : "전체") + ")으로 셉니다.", "brdf");
    }
    add(box, "p", "50일선 위 = 종가가 그 종목의 최근 50거래일 종가 평균보다 높음. 지금 S&P 500 · 나스닥 100 에 든 종목으로 지난날까지 셈해, 그사이 지수에서 빠진 종목이 없습니다. 그래서 지난 비율이 실제보다 높게 나올 수 있습니다. 상장한 지 50거래일이 안 된 종목은 50일선 수에서 뺍니다. 회사 나누기(분사)로 떨어진 가격은 조정되지 않아, 그런 종목은 그 뒤 50거래일 동안 어긋날 수 있습니다. 출처: Alpaca SIP 일봉(분할 조정 · 배당 미반영)"
      + (S.more ? ", " + md(S.base.as_of) + " 뒤는 이 기기에서 " + clockText(zoneParts(new Date(S.more.at), "Asia/Seoul")) + " 받음(한국시간)" : ", " + S.base.collected_at_kst + " 받음(한국시간)") + ". 지난 기록을 센 것일 뿐 앞으로의 방향을 뜻하지 않으며, 매수·매도 추천이 아닙니다.", "brdf");
    if (S.more) { const b = btn(box, "저장본만 보기", "undo"); b.className = "wbtn"; }
  }
  // 이은 값을 받아들인다(확인에 어긋나면 false)
  function take(m) { if (!brdClean(brdJoin(S.base, m)) || brdJoin(S.base, m) === S.base) return false; S.more = m; S.pick = -1; try { localStorage.setItem(BRD_KEY, JSON.stringify(m)); } catch (e) { /* 이 화면에서만 쓴다 */ } return true; }
  // "섹터 · 테마별 폭" 칸이 부른다: need = 이 칸도 늦어 있나, busy = 진행 알림, done = 끝(m 이 없고 again 이면 스스로 받는다)
  window.brdShare = {
    need: (was, tg, total) => S.state === "ok" && !S.busy && S.base.as_of === was && S.base.total === total && data().as_of < tg,
    busy: (part, of, mb) => { S.busy = 1; S.with = mb; S.err = ""; S.part = part; S.of = of; paint(); },
    done: (m, err, again) => { S.busy = 0; S.with = 0; const ok = !!m && take(Object.assign({ at: Date.now() }, m)); S.err = ok ? "" : err || ""; paint(); if (!ok && (again || m)) S.job = own(); },
    // 아래 넷은 "종가 받기"(xfresh.js)가 쓴다: 자료 읽기, tg 까지 이을 수 있게 늦어 있나, 잇기(seed = 이미 받은 일봉), 스스로 받는 일이 끝나기를 기다리기
    load: ready, late: tg => S.state === "ok" && data().as_of < tg && tradingDaysBetween(S.base.as_of, tg) <= BRD_GAP, get: seed => get(seed), wait: () => S.job
  };
  document.addEventListener("sbwpaint", () => { if (S.state === "ok" && !S.busy && shared() !== told) paint(); });
  function get(seed) { if (S.busy || !S.base) return null; const q = shared(); if (q) { S.with = q; return window.sbwShare.go(seed); } return S.job = own(); }
  function ready() { return S.ready || (S.ready = load()); }
  async function own() {
    if (S.busy || !S.base || !X.data) return; const tg = target(), gap = tradingDaysBetween(S.base.as_of, tg); if (!(gap > 0) || gap > BRD_GAP) return;
    const T = { trading: isTradingDay, shift: shiftDay }, days = brdDays(tg, BRD_MA + Math.max(gap, BRD_AGO + 1), T), st = X.data.items.filter(x => x.type === "stock"), syms = st.map(x => x.sym).filter(s => /^[A-Z][A-Z0-9.\-]{0,9}$/.test(s)), all = ["SPY"].concat(syms), sets = [], close = {}, again = "단추를 누르면";
    for (let i = 0; i < all.length; i += BRD_CHUNK) sets.push(all.slice(i, i + BRD_CHUNK)); const stop = t => { S.err = t; sets.length = 0; }; S.busy = 1; S.err = ""; S.part = 0; S.of = sets.length; paint();
    try {
      const mcp = window.claude && window.claude.use ? await window.claude.use("mcp") : null; if (!mcp) { stop(connNone("Stock Relay", "뒤의 날을 잇습니다")); return; }
      const end = new Date(Date.now() - 20 * 60000).toISOString().slice(0, 19) + "Z";
      const one = async ss => {
        let g = null, bad = null; for (let i = 0; i < 2; i++) { bad = null; try { g = connRelay(await mcp.callTool("Stock Relay", "alpaca_probe", { symbol: "/v2/stocks/bars?symbols=" + ss.map(encodeURIComponent).join(",") + "&timeframe=1Day&adjustment=split&feed=sip&limit=10000&sort=asc&start=" + days[0] + "&end=" + end }), "bars"); if (g.ok || g.status === 429) break; } catch (e) { bad = e; if (connStop(e)) break; } }
        if (bad) { stop(connWhy("Stock Relay", bad, { again })); return; } if (!g.ok) { stop(connRelayWhy("Stock Relay", g, { what: "시장 폭 일봉", again })); return; } if (g.body.next_page_token) { stop("Stock Relay 답이 중간에 잘려 잇지 않았습니다. 단추를 다시 눌러 주세요."); return; }
        Object.keys(g.body.bars || {}).forEach(s => { if (Array.isArray(g.body.bars[s])) close[s] = new Map(pbFromAlpaca(g.body.bars[s]).filter(r => r.d <= tg && r.c > 0).map(r => [r.d, pbR2(r.c)])); }); S.part++; paint();
      };
      const run = async () => { while (sets.length) await one(sets.shift()); }; await Promise.all([run(), run()]); if (S.err) return;
      const by = {}; st.forEach(x => { by[x.sym] = x.sector; }); const Q = brdBuild(syms, close, days, 0, s => by[s], close.SPY), rows = Q.rows.filter(r => r[0] > S.base.as_of);
      if (rows.length !== gap || rows.some(r => r[1] + r[2] + r[3] < syms.length * BRD_MIN || r[4] < syms.length * BRD_MIN || r[6] == null)) { stop("값이 빠진 날이 있어 잇지 않았습니다. 조금 뒤 다시 눌러 주세요."); return; }
      const ago = days[days.length - 1 - BRD_AGO], m = { was: S.base.as_of, as_of: tg, rows, sec: Q.sec(tg), sec_ago: Q.sec(ago), ago, at: Date.now() }; if (!take(m)) throw new Error("bad rows");
    } catch (e) { S.err = "새 값을 셈하지 못해 잇지 않았습니다. 단추를 다시 눌러 주세요."; } finally { S.busy = 0; paint(); }
  }
  async function load() {
    if (S.state !== "idle") return; S.state = "loading"; paint();
    try { const r = await fetch("data/breadth.json"); if (!r.ok) throw new Error("no file"); S.base = brdClean(await r.json()); S.state = S.base ? "ok" : "failed"; } catch (e) { S.state = "failed"; }
    if (S.base) { let j = null; try { j = JSON.parse(localStorage.getItem(BRD_KEY)); } catch (e) { /* 저장본만 */ } if (j) { let ok = false; try { ok = j.was === S.base.as_of && Array.isArray(j.rows) && j.as_of <= target() && isFinite(j.at) && /^\d{4}-\d\d-\d\d$/.test(j.ago || "") && brdJoin(S.base, j) !== S.base && !!brdClean(brdJoin(S.base, j)); } catch (e) { ok = false; } if (ok) S.more = j; else drop(); } }
    paint();
  }
  box.addEventListener("click", e => { const b = e.target.closest("[data-brd]"); if (!b) return; const [k, v] = b.dataset.brd.split(":");
    if (k === "get") { get(); return; } if (k === "undo") { drop(); S.pick = -1; } if (k === "key") S.key = v; if (k === "span") { S.span = +v; S.pick = -1; } if (k === "open") S.open = !S.open;
    paint(); const f = box.querySelector('[data-brd="' + b.dataset.brd + '"]'); if (f) f.focus({ preventScroll: true }); });
  // 섹터 비교를 열 때 처음 한 번 읽는다. 지도(mktmap.js)가 칸을 맨 앞에 끼우므로 그 뒤에 자리를 다시 맞춘다
  const p1 = window.paintSectors; window.paintSectors = function () { const r = p1.apply(this, arguments); try { if (S.state === "idle") ready(); else if (pane.firstChild !== box) pane.insertBefore(box, pane.firstChild); if (S.hid) requestAnimationFrame(() => { if (S.hid && box.offsetWidth) paint(); }); } catch (e) { /* 섹터 비교는 그대로 */ } return r; };
  let w = 0; addEventListener("resize", () => { if (box.offsetHeight && box.clientWidth !== w && S.state === "ok") { w = box.clientWidth; paint(); } });
  if (X.mode === "sector" && X.data) window.paintSectors();
})();
