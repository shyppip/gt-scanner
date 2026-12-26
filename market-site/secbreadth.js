// secbreadth.js — 시장 탐색 탭 "섹터 비교" 보기의 "섹터 · 테마별 폭" 칸 (2026-12-26 개발 작업, 로드맵 S). "시장 폭"(breadth.js) 바로 아래에 놓인다.
// 섹터(또는 테마)마다 종가가 50일선 · 200일선 위에 있는 종목 비율을 220거래일 동안 이어 그리고, 수집 주식 전체의 비율(점선)과 견준다.
// 자료: data/breadth_sec.json(수집된 주식 518개의 일봉을 Alpaca SIP · 분할 조정으로 받아 이 파일의 sbwBuild 로 셈한 결과. 종목별 일봉은 저장하지 않는다). 배당 미반영. 처음 이 보기를 열 때 한 번 읽는다.
// 셈: n일선 = 그날까지 거래일 n개 종가(소수 둘째 자리)의 평균. 하루라도 비면 그 종목은 그날 n일선 수에서 뺀다. 그날 뒤의 값은 쓰지 않는다. 티커 하나가 한 표다(breadth.js 의 brdBuild 와 같은 규칙이라 전체 50일선 줄은 data/breadth.json 과 같아야 한다).
// 지킬 것: "지금" 목록의 종목으로 지난날까지 셈했다는 안내, 셀 수 있는 종목이 적으면(SBW_FEW 미만) 비율을 내지 않는 것, "앞으로의 방향을 뜻하지 않음"을 빼지 말 것. 예측 · 점수 · 매수 · 매도 판단을 만들지 않는다.
// 잇기(2026-12-26 12:31 회차): 저장 자료가 최신 확정 거래일보다 늦으면 "…종가까지 잇기" 단추가 나온다. 누를 때만 data/breadth_tail.json(종목별 마지막 종가 · 50 · 200일 합, 센트 단위 정수)을 읽고,
//   Stock Relay 에서 ① 새 날 ② 50일 창에서 빠질 날 ③ 200일 창에서 빠질 날의 짧은 세 토막만 받아 합을 굴린다(sbwRoll). 새로 받은 같은 날 종가가 저장한 마지막 종가와 다르면(분할 · 값 고침) 그 종목만 200일을 통째로 다시 받는다.
//   이은 값은 기기(localStorage "breadth-sec-fresh-v1")에만 남고 저장 파일이 새로워지면 지운다. breadth_sec.json 을 다시 만들 때는 breadth_tail.json 도 같은 날짜로 함께 만들 것(sbwTail) — 날짜가 다르면 단추가 잇지 않고 안내만 한다.
// 함께 잇기(2026-12-26 13:10 회차): 같은 날짜 자료를 쓰는 "시장 폭"(breadth.js)이 늦어 있으면, 이미 받은 일봉에 SPY 하나만 더해 그 칸의 값도 셈해(sbwMarket) 넘긴다(window.brdShare). 어느 칸의 단추를 눌러도 두 칸이 함께 이어진다.
//   sbwMarket 의 결과는 breadth.js 의 brdBuild 로 셈한 것과 같아야 한다. 한쪽 셈 규칙을 바꾸면 다른 쪽도 바꿀 것. 밑값이 맞지 않는 등 자료 문제로 못 이으면 "시장 폭"은 예전 방식(50일치를 통째로 받기)으로 스스로 잇는다.
// 한 번에 받기(2026-12-26 13:51 회차): 시장 탐색 맨 위 "종가 받기"(xfresh.js)가 끝나면 sbwShare.load · late · go(seed) 로 이 칸도 이어 준다. seed = {from, to, got: {티커: [{d, c}]}} 는 그 단추가 이미 받은 일봉이라, 새 날 토막은 다시 받지 않고 50 · 200일 창에서 빠질 두 토막만 받는다.
// 색 지도(2026-12-26 15:11 회차): "목록 · 색 지도" 가운데 "색 지도"는 섹터(테마)마다 한 줄, 5거래일에 한 칸(마지막 칸 = 가장 새 날, 그날의 값 그대로 · 평균 아님)으로 비율을 다섯 색으로 칠한다(sbwCols · sbwBin). 새로 받는 자료는 없다.
//   칸 색은 비율의 높고 낮음일 뿐이라 오름 · 내림 색(--up · --down)을 쓰지 말 것. 셀 수 있는 종목이 SBW_FEW 미만인 날은 색 없이 비운다.
// db 는 부르지 않는다. secturn.js 다음(index.html 맨 끝)에 불러온다. sbwBuild · sbwPack · sbwOpen · sbwStat · sbwRow · sbwTail · sbwRoll · sbwTally · sbwJoin · sbwCols · sbwBin 은 node 로 테스트한다.
const SBW_MAS = [50, 200], SBW_FEW = 10, SBW_AGO = 21, SBW_SHOW = 11, SBW_KEY = "breadth-sec-fresh-v1", SBW_CHUNK = 100, SBW_GAP = 40, SBW_REDO = 40, SBW_MIN = 0.9, SBW_STEP = 5;
// close = {티커: Map(날짜 → 종가)}, days = 거래일(오래된 것 먼저), from = 첫 결과 날의 번호, groups = {이름: [티커]}
// → {이름: {"50": [[위, 셀 수 있는 수], …], "200": …}} (from 부터 마지막 날까지 하루 하나)
function sbwBuild(groups, close, days, from) {
  const N = days.length, flag = {}, out = {};
  const of = s => {
    if (flag[s]) return flag[s]; const m = close[s], v = days.map(d => { const c = m && m.get(d); return c > 0 ? c : null; }), o = {};
    SBW_MAS.forEach(w => { const f = new Array(N).fill(null); let sum = 0, have = 0; for (let i = 0; i < N; i++) { if (v[i] != null) { sum += v[i]; have++; } if (i >= w && v[i - w] != null) { sum -= v[i - w]; have--; } if (have === w) f[i] = v[i] - sum / w > 1e-7 ? 1 : 0; } o[w] = f; });
    return flag[s] = o;
  };
  Object.keys(groups).forEach(g => { const F = groups[g].map(of), o = {}; SBW_MAS.forEach(w => { o[w] = []; for (let i = from; i < N; i++) { let a = 0, n = 0; F.forEach(f => { const k = f[w][i]; if (k != null) { n++; a += k; } }); o[w].push([a, n]); } }); out[g] = o; });
  return out;
}
// 저장 모양: a = 위에 있는 수(날마다), n = 셀 수 있는 수가 바뀐 자리 [[번호, 수], …]
function sbwPack(rows) { const n = []; rows.forEach((r, i) => { if (!n.length || n[n.length - 1][1] !== r[1]) n.push([i, r[1]]); }); return { a: rows.map(r => r[0]), n }; }
function sbwOpen(p, len) {
  const int = x => Number.isInteger(x) && x >= 0; if (!p || !Array.isArray(p.a) || p.a.length !== len || !p.a.every(int) || !Array.isArray(p.n) || !p.n.length || p.n[0][0] !== 0) return null;
  if (!p.n.every((q, i) => Array.isArray(q) && q.length === 2 && q.every(int) && q[0] < len && (!i || q[0] > p.n[i - 1][0]))) return null;
  let k = 0; const out = p.a.map((a, i) => { while (k + 1 < p.n.length && p.n[k + 1][0] <= i) k++; return [a, p.n[k][1]]; }); return out.every(r => r[0] <= r[1]) ? out : null;
}
// 저장 파일 확인: 하나라도 맞지 않으면 null(짐작해 고치지 않는다) → {days, all, sector, theme} (값은 풀어 둔 것)
function sbwClean(j) {
  if (!j || !Array.isArray(j.days) || !j.days.length || !j.days.every((d, i) => /^\d{4}-\d\d-\d\d$/.test(d) && (!i || d > j.days[i - 1])) || j.as_of !== j.days[j.days.length - 1]) return null;
  let bad = false; const L = j.days.length, one = g => { const o = {}; SBW_MAS.forEach(w => { o[w] = g && sbwOpen(g[w], L); if (!o[w]) bad = true; }); return o; }, many = q => { const o = {}; Object.keys(q || {}).forEach(k => { o[k] = one(q[k]); }); return o; };
  const r = { as_of: j.as_of, at: j.collected_at_kst, total: j.total, days: j.days, all: one(j.all), sector: many(j.sector), theme: many(j.theme) }; return bad || !Object.keys(r.sector).length ? null : r;
}
const sbwPct = r => (r && r[1] >= SBW_FEW ? r[0] / r[1] * 100 : null);
// 한 묶음의 마지막 날 요약: 비율, 21거래일 전과의 차이, 전체와의 차이, 기간 안 가장 높은 · 낮은 날(번호), 전체보다 이어서 높은(낮은) 거래일 수
function sbwStat(rows, all) {
  const P = rows.map(sbwPct), A = all.map(sbwPct), e = P.length - 1, v = P[e], o = { v, n: rows[e], d21: v != null && P[e - SBW_AGO] != null ? v - P[e - SBW_AGO] : null, gap: v != null && A[e] != null ? v - A[e] : null, hi: -1, lo: -1, run: 0 };
  P.forEach((x, i) => { if (x == null) return; if (o.hi < 0 || x > P[o.hi]) o.hi = i; if (o.lo < 0 || x < P[o.lo]) o.lo = i; });
  if (o.gap) for (let i = e; i >= 0 && P[i] != null && A[i] != null && (P[i] - A[i]) * o.gap > 0; i--) o.run++;
  return o;
}
// 색 지도의 칸: 마지막 날에서 step 거래일씩 거슬러 간 날 번호(오래된 것 먼저)
function sbwCols(n, step) { const o = []; for (let i = n - 1; i >= 0; i -= step) o.push(i); return o.reverse(); }
// 비율(%) → 색 번호 0(20% 미만) · 1(40% 미만) · 2(60% 미만) · 3(80% 미만) · 4(80% 이상), 값이 없으면 -1
const sbwBin = p => (p == null ? -1 : Math.max(0, Math.min(4, Math.floor(p / 20 + 1e-9))));
// ── 잇기 ── 값은 모두 센트 단위 정수라 더하고 빼도 어긋나지 않는다
const sbwCent = c => (c > 0 ? Math.round((c + Number.EPSILON) * 100) : null);
// 한 종목의 굴림 밑값: m = Map(날짜 → 종가), W = 기준일에서 끝나는 거래일 200개 → [기준일 종가|null, 50일 합, 50일 수, 200일 합, 200일 수]
function sbwRow(m, W) {
  const o = [sbwCent(m.get(W[W.length - 1]))]; SBW_MAS.forEach(w => { let sum = 0, have = 0; W.slice(-w).forEach(d => { const c = sbwCent(m.get(d)); if (c != null) { sum += c; have++; } }); o.push(sum, have); }); return o;
}
// 저장할 밑값 파일의 s: {티커: [밑값 다섯, 섹터, 테마|""]}
function sbwTail(syms, close, W, secOf, themeOf) { const s = {}; syms.forEach(x => { if (close[x]) s[x] = sbwRow(close[x], W).concat(secOf(x) || "none", themeOf(x) || ""); }); return s; }
// 밑값을 새 날로 굴린다. add = 새 거래일, drop = {50: 그날마다 창에서 빠지는 날, 200: …}(add 와 길이가 같음)
// → {50: [1 위 | 0 아래 | null 셀 수 없음], 200: …} 또는 null(기준일 종가가 저장값과 다르거나 빠질 날 값이 비어, 이 종목은 200일을 다시 받아야 함)
function sbwRoll(row, m, asof, add, drop) {
  if (sbwCent(m.get(asof)) !== row[0]) return null; const out = {};
  for (let q = 0; q < SBW_MAS.length; q++) {
    const w = SBW_MAS[q]; let sum = row[1 + q * 2], have = row[2 + q * 2]; if (have === w && !drop[w].every(d => m.get(d) > 0)) return null;
    out[w] = add.map((d, k) => { const c = sbwCent(m.get(d)), z = sbwCent(m.get(drop[w][k])); if (c != null) { sum += c; have++; } if (z != null) { sum -= z; have--; } return c != null && have === w ? (c * w > sum ? 1 : 0) : null; });
  }
  return out;
}
// 종목별 결과를 전체 · 섹터 · 테마로 센다. flags = {티커: sbwRoll 결과}, s = 밑값 파일의 s, n = 새 날 수
function sbwTally(flags, s, n) {
  const zero = () => { const o = {}; SBW_MAS.forEach(w => { o[w] = Array.from({ length: n }, () => [0, 0]); }); return o; }, r = { all: zero(), sector: {}, theme: {} };
  Object.keys(s).forEach(x => {
    const f = flags[x], sec = s[x][5], th = s[x][6], G = [r.all, r.sector[sec] = r.sector[sec] || zero()]; if (th) G.push(r.theme[th] = r.theme[th] || zero());
    if (f) SBW_MAS.forEach(w => f[w].forEach((k, i) => { if (k != null) G.forEach(g => { g[w][i][1]++; g[w][i][0] += k; }); }));
  });
  return r;
}
// 저장 자료 뒤에 새 날을 잇는다. 날짜 · 묶음 · 길이가 하나라도 맞지 않으면 null
function sbwJoin(D, m) {
  const n = m && Array.isArray(m.days) ? m.days.length : 0; if (!n || m.was !== D.as_of || !m.days.every((d, i) => /^\d{4}-\d\d-\d\d$/.test(d) && d > (i ? m.days[i - 1] : D.as_of))) return null; let bad = false;
  const good = r => Array.isArray(r) && r.length === n && r.every(q => Array.isArray(q) && q.length === 2 && q.every(x => Number.isInteger(x) && x >= 0) && q[0] <= q[1]);
  const one = (a, b) => { const o = {}; SBW_MAS.forEach(w => { if (!b || !good(b[w])) bad = true; else o[w] = a[w].concat(b[w]); }); return o; }, many = (a, b) => { const o = {}; Object.keys(a).forEach(k => { o[k] = one(a[k], b && b[k]); }); return o; };
  const r = Object.assign({}, D, { days: D.days.concat(m.days), as_of: m.days[n - 1], all: one(D.all, m.all), sector: many(D.sector, m.sector), theme: many(D.theme, m.theme) }); return bad ? null : r;
}
// 같은 일봉으로 "시장 폭"(breadth.js)이 이을 값을 만든다. s = 밑값 파일의 s, got = {티커: Map(날짜 → 종가), SPY 포함}, days = 새 거래일, t = sbwTally 결과, D = 이은 뒤의 자료(sbwJoin)
// 오름 · 내림 = 그날 종가와 바로 앞 거래일 종가를 센트로 견줌. 값이 비면(종목 10% 넘게 · SPY) null
function sbwMarket(s, got, was, days, t, D) {
  const S = Object.keys(s), L = [was].concat(days), w = SBW_MAS[0], ai = D.days.length - 1 - SBW_AGO; if (ai < 0) return null;
  const rows = days.map((d, i) => { const c = got.SPY && got.SPY.get(d), q = t.all[w][i]; return [d, 0, 0, 0, q[1], q[0], c > 0 ? c : null]; });
  S.forEach(x => { const m = got[x]; if (!m) return; const v = L.map(d => sbwCent(m.get(d))); rows.forEach((r, i) => { const a = v[i], b = v[i + 1]; if (a != null && b != null) r[b > a ? 1 : b < a ? 2 : 3]++; }); });
  if (rows.some(r => r[1] + r[2] + r[3] < S.length * SBW_MIN || r[4] < S.length * SBW_MIN || r[6] == null)) return null;
  const at = i => { const o = {}; Object.keys(D.sector).forEach(k => { const q = D.sector[k][w][i]; if (q[1]) o[k] = q.slice(); }); return o; };
  return { was, as_of: D.as_of, rows, sec: at(D.days.length - 1), sec_ago: at(ai), ago: D.days[ai] };
}
if (typeof module !== "undefined") module.exports = { sbwMarket, sbwBuild, sbwPack, sbwOpen, sbwClean, sbwPct, sbwStat, sbwCent, sbwRow, sbwTail, sbwRoll, sbwTally, sbwJoin, sbwCols, sbwBin, SBW_FEW };

if (typeof document !== "undefined") (function () {
  const pane = document.getElementById("xSecView"); if (!pane || typeof X === "undefined" || typeof window.paintSectors !== "function") return;
  const S = { D: null, base: null, fresh: null, busy: 0, part: 0, of: 1, err: "", state: "idle", by: "sector", ma: 50, open: "", pick: -1, more: false, view: "list", hot: null, hid: false, ready: null }, B = "#sbwBox", NS = "http://www.w3.org/2000/svg";
  const md = d => +d.slice(5, 7) + "/" + +d.slice(8, 10), p0 = v => (v == null ? "–" : Math.round(v) + "%"), sg = v => (v == null ? "–" : (Math.round(v) ? (v < 0 ? "\u2212" : "+") : "") + Math.abs(Math.round(v)) + "%p");
  const css = document.createElement("style"); css.textContent = B + "{background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:12px 14px;display:flex;flex-direction:column;gap:8px;font-size:13px;min-width:0}" + B + " p{margin:0;color:var(--soft);overflow-wrap:anywhere}" + B + " .sbwt{font-size:16px;font-weight:600;color:var(--ink)}" + B + " .sbwt small{display:block;font-size:12px;font-weight:400;color:var(--muted)}"
    + B + " .sbws{display:flex;flex-wrap:wrap;gap:8px}" + B + " .seg{background:var(--bg)}" + B + " .seg button{min-height:40px;padding:6px 14px}" + B + " .sbwl{display:grid;grid-template-columns:minmax(0,1fr)}"
    + B + " .sbwr{display:grid;grid-template-columns:minmax(0,1fr) 84px 46px 54px;gap:0 8px;align-items:center;width:100%;min-height:48px;padding:5px 0;text-align:left;color:var(--ink);border-bottom:1px solid var(--line)}" + B + " .sbwr[aria-expanded=\"true\"]{border-bottom-color:transparent}" + B + " .sbwr b{font-size:13.5px;font-weight:600;overflow-wrap:anywhere}" + B + " .sbwr small{display:block;font-size:11.5px;font-weight:400;color:var(--muted);font-family:var(--num)}" + B + " .sbwr .v{font-family:var(--num);font-size:16px;font-weight:600;text-align:right}" + B + " .sbwr .d{font-family:var(--num);font-size:12.5px;text-align:right;color:var(--soft)}"
    + B + " .sbwh{display:grid;grid-template-columns:minmax(0,1fr) 84px 46px 54px;gap:0 8px;font-size:11.5px;color:var(--soft);border-bottom:1px solid var(--line);padding-bottom:5px}" + B + " .sbwh span:nth-child(n+3){text-align:right}"
    + B + " .sbwd{background:var(--bg);border-radius:10px;padding:10px 12px;margin-bottom:8px;display:flex;flex-direction:column;gap:6px;min-width:0}" + B + " .sbwd .wbtn{align-self:flex-start;min-height:40px}" + B + " svg{display:block;width:100%;height:auto}" + B + " svg.sp{height:30px}@media (min-width:820px){" + B + " .sbwr," + B + " .sbwh{grid-template-columns:230px minmax(0,1fr) 60px 70px;gap:0 14px}}" + B + " .sbwd svg{touch-action:pan-y;cursor:pointer}" + B + " svg text{font-family:var(--num);font-size:11px;fill:var(--muted)}" + B + " .sbwg{color:var(--ink);min-height:38px}" + B + " .sbwf{font-size:12px;color:var(--muted)}" + B + " p.bad{color:var(--ma5)}" + B + " .sbwm{display:grid;grid-template-columns:minmax(0,1fr);gap:0;outline-offset:3px}" + B + " .sbwm>div{display:grid;grid-template-columns:86px minmax(0,1fr) 40px;gap:0 8px;align-items:center;min-height:30px}" + B + " .sbwm>div.on b{color:var(--ma20)}" + B + " .sbwm>div.all{border-bottom:1px solid var(--line);margin-bottom:4px;padding-bottom:4px}" + B + " .sbwm b{font-size:12px;font-weight:500;line-height:1.25;overflow-wrap:anywhere}" + B + " .sbwm i{font-style:normal;font-family:var(--num);font-size:13px;text-align:right}" + B + " .sbwm svg{height:24px;touch-action:pan-y;cursor:pointer}" + B + " .sbwm .ax{min-height:16px}" + B + " .sbwm .ax svg{height:16px;cursor:default}" + B + " .sbwk{display:flex;flex-wrap:wrap;gap:4px 10px;font-size:11.5px;color:var(--soft)}" + B + " .sbwk span{display:inline-flex;align-items:center;gap:4px}" + B + " .sbwk em{width:14px;height:12px;border-radius:2px;flex:none}@media (min-width:820px){" + B + " .sbwm>div{grid-template-columns:200px minmax(0,1fr) 48px}}" + B + ">.wbtn{align-self:flex-start;min-height:40px}" + B + " .wbtn:disabled{opacity:.6}";
  document.head.appendChild(css);
  const box = document.createElement("section"); box.id = "sbwBox"; box.setAttribute("aria-label", "섹터 · 테마별 폭");
  const add = (p, t, x, c) => { const e = document.createElement(t); if (x != null) e.textContent = x; if (c) e.className = c; p.appendChild(e); return e; }, sv = (p, t, a, x) => { const e = document.createElementNS(NS, t); Object.keys(a).forEach(k => e.setAttribute(k, a[k])); if (x != null) e.textContent = x; p.appendChild(e); return e; };
  const btn = (p, t, k, on) => { const b = add(p, "button", t); b.type = "button"; b.dataset.sbw = k; if (on != null) b.setAttribute("aria-pressed", String(on)); return b; };
  const path = (P, x, y) => { let d = "", pen = false; P.forEach((v, i) => { if (v == null) { pen = false; return; } d += (pen ? "L" : "M") + x(i).toFixed(1) + " " + y(v).toFixed(1); pen = true; }); return d; };
  function spark(p, P) {
    const g = sv(p, "svg", { viewBox: "0 0 84 30", preserveAspectRatio: "none", class: "sp", "aria-hidden": "true" }), y = v => 2 + (100 - v) / 100 * 26; sv(g, "line", { x1: 0, x2: 84, y1: y(50), y2: y(50), stroke: "var(--line)", "stroke-width": 1, "stroke-dasharray": "3 3" });
    sv(g, "path", { d: path(P, i => 1 + i * 82 / (P.length - 1), y), fill: "none", stroke: "var(--ma20)", "stroke-width": 1.5, "stroke-linejoin": "round", "vector-effect": "non-scaling-stroke" });
  }
  function chart(p, name, rows, all) {
    const D = S.D, P = rows.map(sbwPct), A = all.map(sbwPct), W = Math.max(230, Math.floor(box.clientWidth - 54) || 310), H = 176, l = 4, rr = 36, t = 10, b = 20, iw = W - l - rr, ih = H - t - b, n = P.length, x = i => l + (i + 0.5) * iw / n, y = v => t + (100 - v) / 100 * ih;
    const key = add(p, "p", null, "sbwf"); const mark = (c, dash) => { const g = sv(key, "svg", { viewBox: "0 0 22 8", "aria-hidden": "true", style: "display:inline-block;width:22px;height:8px;margin-right:4px;vertical-align:middle" }); sv(g, "line", { x1: 0, x2: 22, y1: 4, y2: 4, stroke: c, "stroke-width": 2, "stroke-dasharray": dash }); };
    mark("var(--ma20)", "none"); key.append(name + "\u2003"); mark("var(--soft)", "4 3"); key.append("수집 주식 전체");
    const g = sv(p, "svg", { viewBox: "0 0 " + W + " " + H, role: "img", "aria-label": name + "에서 " + S.ma + "일선 위에 있는 종목 비율, " + D.days[0] + "부터 " + D.as_of + "까지. 마지막 값 " + p0(P[n - 1]) + ", 전체 " + p0(A[n - 1]) });
    [0, 50, 100].forEach(v => { sv(g, "line", { x1: l, x2: W - rr, y1: y(v), y2: y(v), stroke: "var(--line)", "stroke-width": 1 }); sv(g, "text", { x: W - rr + 4, y: y(v) + 4 }, v + "%"); });
    sv(g, "path", { d: path(A, x, y), fill: "none", stroke: "var(--soft)", "stroke-width": 1.5, "stroke-dasharray": "4 3", "stroke-linejoin": "round" }); sv(g, "path", { d: path(P, x, y), fill: "none", stroke: "var(--ma20)", "stroke-width": 2, "stroke-linejoin": "round" });
    let last = "", px = -99; D.days.forEach((d, i) => { const m = d.slice(0, 7); if (m !== last && i && x(i) - px > 44 && x(i) < W - rr - 14) { sv(g, "text", { x: x(i), y: H - 5, "text-anchor": "middle" }, +m.slice(5) + "월"); px = x(i); } last = m; });
    const cur = sv(g, "line", { y1: t, y2: H - b, stroke: "var(--ink)", "stroke-width": 1, opacity: 0 }), dot = sv(g, "circle", { r: 4, fill: "var(--ink)", opacity: 0 }), say = add(p, "p", "", "sbwg"); say.setAttribute("role", "status");
    const show = i => { S.pick = i; const k = i < 0 ? n - 1 : i, r = rows[k]; say.textContent = md(D.days[k]) + " · " + name + " " + p0(P[k]) + " (" + r[0] + "/" + r[1] + "종목) · 전체 " + p0(A[k]) + (i < 0 ? " — 그림을 누르면 그날 값이 나옵니다." : ""); cur.setAttribute("opacity", i < 0 ? 0 : 0.6); cur.setAttribute("x1", x(k)); cur.setAttribute("x2", x(k)); dot.setAttribute("opacity", P[k] == null ? 0 : 1); if (P[k] != null) { dot.setAttribute("cx", x(k)); dot.setAttribute("cy", y(P[k])); } };
    const at = e => { const q = g.getBoundingClientRect(); show(Math.max(0, Math.min(n - 1, Math.floor(((e.clientX - q.left) / q.width * W - l) / iw * n)))); };
    g.addEventListener("pointerdown", at); g.addEventListener("pointermove", e => { if (e.pointerType === "mouse" || e.buttons) at(e); }); show(S.pick < n ? S.pick : -1);
  }
  // 색 지도. Q = 비율이 큰 순으로 놓은 묶음. 칸을 누르면(← → ↑ ↓ 로도) 아래에 그날 값이 나온다
  const HUE = [["var(--ma5)", 0.95], ["var(--ma5)", 0.45], ["var(--muted)", 0.35], ["var(--ma20)", 0.45], ["var(--ma20)", 0.95]], HUET = ["20% 미만", "20~40%", "40~60%", "60~80%", "80% 이상"];
  function heat(p, Q, all, kind) {
    const D = S.D, C = sbwCols(D.days.length, SBW_STEP), n = C.length, wide = innerWidth >= 820, W = Math.max(120, Math.floor((box.clientWidth || 358) - 30 - (wide ? 264 : 142))), cw = W / n, R = [{ id: "", name: "수집 주식 전체", rows: all }].concat(Q);
    const k = add(p, "div", null, "sbwk"); HUET.forEach((t, i) => { const s = add(k, "span"), e = add(s, "em"); e.style.background = HUE[i][0]; e.style.opacity = HUE[i][1]; s.append(t); });
    const say = add(p, "p", "", "sbwg"); say.setAttribute("role", "status");
    const m = add(p, "div", null, "sbwm"); m.tabIndex = 0; m.setAttribute("role", "group"); m.setAttribute("aria-label", kind + "별 색 지도. 화살표 키로 칸을 옮깁니다."); const row = c => add(m, "div", null, c);
    const ax = row("ax"); add(ax, "b"); const as = sv(ax, "svg", { viewBox: "0 0 " + W + " 16", "aria-hidden": "true" }); add(ax, "i"); let last = D.days[C[0]].slice(0, 7), px = -99; C.forEach((d, i) => { const q = D.days[d].slice(0, 7), x = i * cw; if (q !== last && x - px > 34 && x < W - 26) { sv(as, "text", { x: x.toFixed(1), y: 12 }, +q.slice(5) + "월"); px = x; } last = q; });
    const at = R.map((q, j) => {
      const P = C.map(d => sbwPct(q.rows[d])), e = row(j ? "" : "all"); add(e, "b", q.name); const g = sv(e, "svg", { viewBox: "0 0 " + W + " 24", preserveAspectRatio: "none", role: "img", "aria-label": q.name + " " + md(D.days[C[0]]) + " " + p0(P[0]) + "에서 " + md(D.as_of) + " " + p0(P[n - 1]) });
      P.forEach((v, i) => { const b = sbwBin(v), a = { x: (i * cw + 0.4).toFixed(2), y: 1, width: (cw - 0.8).toFixed(2), height: 22 }; sv(g, "rect", Object.assign(a, b < 0 ? { fill: "none", stroke: "var(--line)", "stroke-width": 0.6 } : { fill: HUE[b][0], opacity: HUE[b][1] })); });
      const c = sv(g, "rect", { y: 1, height: 22, width: cw.toFixed(2), fill: "none", stroke: "var(--ink)", "stroke-width": 2, opacity: 0 }); add(e, "i", p0(P[n - 1]));
      const hit = v => { const r = g.getBoundingClientRect(); show(j, Math.max(0, Math.min(n - 1, Math.floor((v.clientX - r.left) / r.width * n)))); }; g.addEventListener("pointerdown", hit); g.addEventListener("pointermove", v => { if (v.pointerType === "mouse" ? v.buttons : true) hit(v); }); return { e, c, P };
    });
    const go = btn(p, "", "line"); go.className = "wbtn";   // 지도 아래에 둔다(처음 누를 때 지도가 밀리지 않게)
    let J = 0, I = n - 1; function show(j, i, first) {
      J = j; I = i; if (!first) S.hot = { id: R[j].id, day: D.days[C[i]] }; const q = R[j], r = q.rows[C[i]], v = at[j].P[i]; at.forEach((o, x) => { o.e.classList.toggle("on", !first && x === j); o.c.setAttribute("opacity", !first && x === j ? 1 : 0); o.c.setAttribute("x", (i * cw).toFixed(2)); });
      say.textContent = first ? "칸을 누르면 그날 값이 나옵니다." : md(D.days[C[i]]) + " · " + q.name + " " + (v == null ? "셀 수 있는 종목이 적어 비율 없음" : p0(v)) + " (" + r[0] + "/" + r[1] + "종목)" + (j ? " · 전체 " + p0(at[0].P[i]) : "") + " · " + md(D.as_of) + " " + p0(at[j].P[n - 1]);
      go.hidden = first || !j; go.textContent = q.name + " 날마다 이은 그림 보기";
    }
    m.addEventListener("keydown", v => { const d = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] }[v.key]; if (!d) return; v.preventDefault(); if (!S.hot) show(J, I); else show(Math.max(0, Math.min(R.length - 1, J + d[0])), Math.max(0, Math.min(n - 1, I + d[1]))); });
    const h = S.hot, hj = h ? R.findIndex(q => q.id === h.id) : -1, hi = h ? C.findIndex(d => D.days[d] === h.day) : -1; if (hj >= 0 && hi >= 0) show(hj, hi); else { S.hot = null; show(0, n - 1, true); }
    add(p, "p", "한 줄 = " + kind + " 하나, 한 칸 = " + SBW_STEP + "거래일마다 하루의 값(평균 아님), 맨 오른쪽 = " + md(D.as_of) + ". 파란 칸은 " + S.ma + "일선 위 종목이 많던 날, 노란 칸은 적던 날입니다.", "sbwf");
  }
  const themeName = id => { const t = (THEME.list || []).find(v => v.id === id); return t ? t.name : null; }, secName = id => (id === "none" ? "분류 미확인" : (typeof sectorName === "function" && sectorName(id)) || id);
  function detail(p, q, all, kind) {
    const D = S.D, d = add(p, "div", null, "sbwd"), s = q.s; d.id = "sbwOpen"; chart(d, q.name, q.rows, all);
    add(d, "p", md(D.days[0]) + " 뒤로 가장 낮았던 날은 " + md(D.days[s.lo]) + "(" + p0(sbwPct(q.rows[s.lo])) + "), 가장 높았던 날은 " + md(D.days[s.hi]) + "(" + p0(sbwPct(q.rows[s.hi])) + ")입니다."
      + (s.gap ? " 지금은 전체(" + p0(sbwPct(all[all.length - 1])) + ")보다 " + (Math.abs(s.gap) < 0.5 ? "0.5%p 안쪽으로 조금 " : Math.round(Math.abs(s.gap)) + "%p ") + (s.gap > 0 ? "높고" : "낮고") + ", " + (s.run >= q.rows.length ? "이 기간 내내 그랬습니다." : s.run > 1 ? s.run + "거래일째 이어졌습니다." : "하루째입니다.") : " 지금은 전체와 같습니다."));
    const o = S.ma === 50 ? 200 : 50, z = sbwStat(q.g[o], D.all[o]); add(d, "p", o + "일선 위는 " + p0(z.v) + " (" + z.n[0] + "/" + z.n[1] + "종목)입니다."); btn(d, "이 " + kind + " 종목 보기", "go").className = "wbtn";
  }
  const mb = tg => Math.max(1, Math.ceil((tradingDaysBetween(S.base.as_of, tg) * 3 + 1) * S.base.total * 125 / 1e6));
  // "시장 폭" 칸이 같은 날짜 · 같은 종목 수의 자료로 늦어 있나(그러면 함께 잇는다)
  const withBrd = () => !!(window.brdShare && S.base && window.brdShare.need(S.base.as_of, target(), S.base.total));
  function seat() { const b = document.getElementById("brdBox"), at = b && b.parentNode === pane ? b.nextElementSibling : pane.firstChild; if (box.parentNode !== pane || (b && box.previousElementSibling !== b)) pane.insertBefore(box, at === box ? box.nextElementSibling : at); }
  let told = false;
  function paint() { draw(); S.hid = !box.offsetWidth; told = withBrd(); if (!S.busy) document.dispatchEvent(new CustomEvent("sbwpaint")); }
  function draw() {
    seat(); box.textContent = ""; const T = add(box, "p", "섹터 · 테마별 폭 · 어디가 넓게 버티나", "sbwt"), D = S.D;
    if (S.state !== "ok") { add(box, "p", S.state === "failed" ? "섹터별 폭 자료를 읽지 못했습니다. 다른 칸은 그대로 쓸 수 있습니다." : "섹터별 폭 자료를 불러오는 중…"); return; }
    const tg = target(), late = D.as_of < tg ? tradingDaysBetween(D.as_of, tg) : 0; add(T, "small", md(D.as_of) + " 종가 기준 · 수집된 주식 " + D.total + "개 · 실시간 아님" + (late ? " · " + late + "거래일 늦음" : ""));
    if (S.busy) { const b = btn(box, "받는 중… " + Math.min(99, Math.floor(S.part / S.of * 100)) + "%", "get"); b.className = "wbtn"; b.disabled = true; }
    else if (late && tradingDaysBetween(S.base.as_of, tg) <= SBW_GAP) { btn(box, md(tg) + " 종가까지 잇기 (" + late + "거래일)", "get").className = "wbtn"; add(box, "p", "누르면 이 기기에서만 뒤의 날을 이어 셈합니다(데이터 " + mb(tg) + "MB 안팎)." + (withBrd() ? " 위 \"시장 폭\" 칸도 함께 이어집니다." : ""), "sbwf"); }
    else if (late) add(box, "p", "저장된 값이 " + tradingDaysBetween(S.base.as_of, tg) + "거래일 늦어 이 화면에서 이을 수 없습니다.", "bad");
    if (S.err) { if (typeof tpbLine === "function") box.appendChild(tpbLine("sbw", S.err)); else { const q = add(box, "p", S.err, "bad"); q.setAttribute("role", "status"); } }   // 짧은 안내 + "까닭 보기"(topbar.js)
    const s = add(box, "div", null, "sbws"), g1 = add(s, "div", null, "seg"), g2 = add(s, "div", null, "seg"), g3 = add(s, "div", null, "seg"); g3.setAttribute("role", "group"); g3.setAttribute("aria-label", "보는 모양"); [["list", "목록"], ["heat", "색 지도"]].forEach(([v, t]) => btn(g3, t, "view:" + v, S.view === v)); g1.setAttribute("role", "group"); g1.setAttribute("aria-label", "묶는 기준"); g2.setAttribute("role", "group"); g2.setAttribute("aria-label", "평균선");
    [["sector", "섹터"], ["theme", "테마"]].forEach(([v, t]) => btn(g1, t, "by:" + v, S.by === v)); SBW_MAS.forEach(v => btn(g2, v + "일선", "ma:" + v, S.ma === v));
    const theme = S.by === "theme", kind = theme ? "테마" : "섹터"; if (theme && THEME.state !== "ok") { if (THEME.state === "idle") loadThemes(); add(box, "p", THEME.state === "failed" ? "테마 묶음 파일을 읽지 못했습니다. 섹터로는 볼 수 있습니다." : "테마 묶음을 읽는 중…"); return; }
    const all = D.all[S.ma], G = D[S.by], R = Object.keys(G).map(id => ({ id, name: theme ? themeName(id) : secName(id), g: G[id], rows: G[id][S.ma] })).filter(q => q.name).map(q => Object.assign(q, { s: sbwStat(q.rows, all) })), a = sbwStat(all, all);
    const ok = R.filter(q => q.s.v != null).sort((x, y) => y.s.v - x.s.v || (x.name < y.name ? -1 : 1)), few = R.filter(q => q.s.v == null), over = ok.filter(q => q.s.v >= 50).length;
    add(box, "p", "종가가 " + S.ma + "일 평균선 위에 있는 종목은 전체의 " + p0(a.v) + " (" + a.n[0] + "/" + a.n[1] + ")이고, 비율이 50% 이상인 " + kind + "는 " + ok.length + "개 가운데 " + over + "개입니다.");
    if (S.view === "heat") heat(box, ok, all, kind); else {
    const h = add(box, "div", null, "sbwh"); [kind, md(D.days[0]) + " ~", md(D.as_of), "21일 차이"].forEach(t => add(h, "span", t)); const L = add(box, "div", null, "sbwl");
    ok.filter((q, i) => S.more || i < SBW_SHOW || q.id === S.open).forEach(q => { const on = S.open === q.id, b = btn(L, null, "open:" + q.id); b.className = "sbwr"; b.setAttribute("aria-expanded", String(on)); const c = add(b, "b", q.name); add(c, "small", q.s.n[0] + "/" + q.s.n[1] + "종목"); spark(b, q.rows.map(sbwPct)); add(b, "span", p0(q.s.v), "v"); add(b, "span", sg(q.s.d21), "d"); if (on) detail(L, q, all, kind); });
    if (ok.length > SBW_SHOW) { const m = btn(box, S.more ? "비율 높은 " + SBW_SHOW + "개만 보기" : "나머지 " + (ok.length - L.querySelectorAll(".sbwr").length) + "개 더 보기", "more"); m.className = "wbtn"; m.style.cssText = "align-self:flex-start;min-height:40px"; m.setAttribute("aria-expanded", String(S.more)); }
    }
    if (few.length) add(box, "p", "셀 수 있는 종목이 " + SBW_FEW + "개보다 적어 비율을 내지 않음: " + few.map(q => q.name + "(" + q.s.n[1] + ")").join(", "));
    add(box, "p", "비율이 큰 순으로 놓았을 뿐 유망도 순위가 아닙니다. " + S.ma + "일선 위 = 종가가 그 종목의 최근 " + S.ma + "거래일 종가 평균보다 높음. 티커 하나를 한 표로 셉니다." + (theme ? " 테마 묶음은 이 화면이 정한 것입니다." : "") + " 지금 S&P 500 · 나스닥 100 에 든 종목으로 지난날까지 셈해, 그사이 지수에서 빠진 종목이 없습니다. 그래서 지난 비율이 실제보다 높게 나올 수 있습니다. 상장한 지 " + S.ma + "거래일이 안 된 종목은 뺍니다. 회사 나누기(분사)로 떨어진 가격은 조정되지 않아, 그런 종목은 그 뒤 " + S.ma + "거래일 동안 어긋날 수 있습니다. 출처: Alpaca SIP 일봉(분할 조정 · 배당 미반영), " + D.at + " 받음(한국시간)" + (S.fresh ? ", " + md(S.base.as_of) + " 뒤는 이 기기에서 " + clockText(zoneParts(new Date(S.fresh.at), "Asia/Seoul")) + " 받음" + (S.fresh.redo && S.fresh.redo.length ? "(저장값과 종가가 달라 200일을 다시 받은 종목: " + S.fresh.redo.slice(0, 6).join(", ") + (S.fresh.redo.length > 6 ? " 외 " + (S.fresh.redo.length - 6) + "개" : "") + ". 분할이나 값 고침일 수 있고, 저장된 지난날의 수는 그대로입니다)" : "") : "") + ". 지난 기록을 센 것일 뿐 앞으로의 방향을 뜻하지 않으며, 매수·매도 추천이 아닙니다.", "sbwf");
    if (S.fresh && !S.busy) btn(box, "저장본만 보기", "undo").className = "wbtn";
  }
  // 내보내기(secexport.js)가 읽는 값. 자료가 없으면 null. 그릴 때마다 "sbwpaint" 를 알린다(받는 중에는 알리지 않음)
  window.sbwFor = () => (S.state === "ok" && S.D ? { D: S.D, ma: S.ma } : null);
  const target = () => { const p = zoneParts(new Date(Date.now() - 30 * 60000), "America/New_York"); return lastCompleteDay(p.ymd, p.min); };
  const drop = () => { S.fresh = null; S.D = S.base; try { localStorage.removeItem(SBW_KEY); } catch (e) { /* 기억만 못 함 */ } };
  // 기준일 day 에서 끝나는 거래일 n개(오래된 것 먼저)
  const back = (day, n) => { const o = [day]; let d = day; while (o.length < n) { d = shiftDay(d, -1); if (isTradingDay(d)) o.push(d); } return o.reverse(); };
  // "시장 폭" 칸이 부른다: 이 칸이 함께 이어 줄 수 있으면 받을 양(MB), 아니면 0
  window.sbwShare = { can: (was, tg, total) => (S.state === "ok" && !S.busy && S.base.as_of === was && S.base.total === total && tradingDaysBetween(was, tg) <= SBW_GAP ? mb(tg) : 0), go: seed => get(seed), load: ready, late: tg => S.state === "ok" && S.D.as_of < tg && tradingDaysBetween(S.base.as_of, tg) <= SBW_GAP, err: () => S.err };
  function ready() { return S.ready || (S.ready = load()); }
  document.addEventListener("brdpaint", () => { if (S.state === "ok" && !S.busy && withBrd() !== told) draw(), told = withBrd(); });
  async function get(seed) {
    if (S.busy || !S.base) return; const was = S.base.as_of, tg = target(), n = was < tg ? tradingDaysBetween(was, tg) : 0; if (!n || n > SBW_GAP) return;
    const again = "단추를 누르면", W = back(was, 200), days = back(tg, n), out = {}, got = {}; SBW_MAS.forEach(w => { out[w] = W.slice(200 - w, 200 - w + n); });
    const brd = withBrd() ? window.brdShare : null; let mkt = null, own = false;   // own = 자료 문제라 "시장 폭"은 스스로 이어 볼 만함(연결 문제면 아님)
    let halt = false; const stop = (t, data) => { S.err = t; halt = true; own = !!data; }, step = () => { paint(); if (brd) brd.busy(S.part, S.of, mb(tg)); }; S.busy = 1; S.err = ""; S.part = 0; S.of = 1; step();
    try {
      const mcp = window.claude && window.claude.use ? await window.claude.use("mcp") : null; if (!mcp) { stop(connNone("Stock Relay", "뒤의 날을 잇습니다")); return; }
      let T = null; try { const r = await fetch("data/breadth_tail.json"); if (r.ok) T = await r.json(); } catch (e) { /* 아래에서 알린다 */ }
      const fit = T && T.s && T.as_of === was && Object.keys(T.s).length === S.base.total && Object.keys(T.s).every(x => /^[A-Z][A-Z0-9.\-]{0,9}$/.test(x) && Array.isArray(T.s[x]) && T.s[x].length === 7); if (!fit) { stop("이어 셈할 밑값 파일이 " + md(was) + " 자료와 맞지 않아 잇지 않았습니다. 저장된 값은 그대로 볼 수 있습니다.", true); return; }
      const end = new Date(Date.now() - 20 * 60000).toISOString().slice(0, 19) + "Z", syms = Object.keys(T.s);
      const one = async (ss, from, to) => {
        let g = null, bad = null; for (let i = 0; i < 2; i++) { bad = null; try { g = connRelay(await mcp.callTool("Stock Relay", "alpaca_probe", { symbol: "/v2/stocks/bars?symbols=" + ss.map(encodeURIComponent).join(",") + "&timeframe=1Day&adjustment=split&feed=sip&limit=10000&sort=asc&start=" + from + "&end=" + (to >= tg ? end : to + "T23:59:59Z") }), "bars"); if (g.ok || g.status === 429) break; } catch (e) { bad = e; if (connStop(e)) break; } }
        if (halt) return; if (bad) { stop(connWhy("Stock Relay", bad, { again })); return; } if (!g.ok) { stop(connRelayWhy("Stock Relay", g, { what: "섹터별 폭 일봉", again })); return; } if (g.body.next_page_token) { stop("Stock Relay 답이 중간에 잘려 잇지 않았습니다. 단추를 다시 눌러 주세요."); return; }
        const B = g.body.bars || {}; Object.keys(B).forEach(x => { if ((!T.s[x] && x !== "SPY") || !Array.isArray(B[x])) return; const m = got[x] = got[x] || new Map(); pbFromAlpaca(B[x]).forEach(r => { if (r.d <= tg && r.c > 0) m.set(r.d, r.c); }); }); S.part++; step();
      };
      const run = async jobs => { S.of += jobs.length; const go = async () => { while (jobs.length && !halt) await one.apply(null, jobs.shift()); }; await Promise.all([go(), go()]); }, cut = (a, k) => { const o = []; for (let i = 0; i < a.length; i += k) o.push(a.slice(i, i + k)); return o; };
      const jobs = []; S.of = 0;
      // 이미 받은 일봉이 기준일부터 새 날까지 덮으면 그대로 쓴다. 기준일 값이 없는 종목은 아래에서 따로 받는다
      if (seed && seed.to === tg && seed.from <= was) syms.concat("SPY").forEach(x => { const r = (seed.got[x] || []).filter(q => q.d >= was && q.d <= tg && q.c > 0); if (r.length && r.some(q => q.d === was)) got[x] = new Map(r.map(q => [q.d, q.c])); });
      cut(syms.filter(x => !got[x]), SBW_CHUNK).forEach(ss => jobs.push([ss, was, tg])); cut(syms, SBW_CHUNK).forEach(ss => { SBW_MAS.forEach(w => jobs.push([ss, out[w][0], out[w][n - 1]])); }); if (brd && !got.SPY) jobs.push([["SPY"], was, tg]); await run(jobs); if (halt) return;
      const flags = {}, redo = []; syms.forEach(x => { const f = got[x] ? sbwRoll(T.s[x], got[x], was, days, out) : null; if (f) flags[x] = f; else redo.push(x); });
      if (redo.length > SBW_REDO) { stop("저장값과 종가가 다른 종목이 " + redo.length + "개라 잇지 않았습니다. 조금 뒤 다시 눌러 주세요.", true); return; }
      if (redo.length) { redo.forEach(x => { delete got[x]; }); await run(cut(redo, 20).map(ss => [ss, W[0], tg])); if (halt) return; redo.forEach(x => { if (got[x]) flags[x] = sbwRoll(sbwRow(got[x], W), got[x], was, days, out); }); }
      const m = Object.assign({ was, days, redo, at: Date.now() }, sbwTally(flags, T.s, n)); if (m.all[50].some(q => q[1] < syms.length * SBW_MIN)) { stop("값이 빠진 날이 있어 잇지 않았습니다. 조금 뒤 다시 눌러 주세요.", true); return; }
      const D = sbwJoin(S.base, m); if (!D) throw new Error("bad join"); if (brd) { mkt = sbwMarket(T.s, got, was, days, m, D); own = !mkt; } S.fresh = m; S.D = D; S.pick = -1; try { localStorage.setItem(SBW_KEY, JSON.stringify(m)); } catch (e) { /* 이 화면에서만 쓴다 */ }
    } catch (e) { S.err = "새 값을 셈하지 못해 잇지 않았습니다. 단추를 다시 눌러 주세요."; own = true; } finally { S.busy = 0; if (brd) brd.done(mkt, own ? "" : S.err, own); paint(); }
  }
  async function load() { S.state = "loading"; paint(); try { const r = await fetch("data/breadth_sec.json"); if (!r.ok) throw new Error("no file"); S.D = S.base = sbwClean(await r.json()); S.state = S.D ? "ok" : "failed"; } catch (e) { S.state = "failed"; }
    if (S.base) { let j = null, D = null; try { j = JSON.parse(localStorage.getItem(SBW_KEY)); } catch (e) { /* 저장본만 */ } if (j) { try { D = isFinite(j.at) && Array.isArray(j.redo) && j.redo.every(x => typeof x === "string") ? sbwJoin(S.base, j) : null; if (D && D.as_of > target()) D = null; } catch (e) { D = null; } if (D) { S.fresh = j; S.D = D; } else drop(); } }
    paint(); }
  box.addEventListener("click", e => {
    const b = e.target.closest("[data-sbw]"); if (!b) return; const [k, v] = b.dataset.sbw.split(":");
    if (k === "get") { get(); return; } if (k === "undo") { drop(); S.err = ""; S.pick = -1; }
    if (k === "go") { if (S.by === "theme") { const t = (THEME.list || []).find(x => x.id === S.open); if (t) exploreShowTheme(t); } else exploreShow(S.open, "all"); return; }
    if (k === "by" && S.by !== v) { S.by = v; S.more = false; S.open = ""; S.pick = -1; S.hot = null; } if (k === "view") S.view = v;
    if (k === "line" && S.hot) { S.view = "list"; S.open = S.hot.id; S.pick = S.D.days.indexOf(S.hot.day); paint(); const o = box.querySelector('[data-sbw="open:' + S.open + '"]'); if (o) { o.focus({ preventScroll: true }); o.scrollIntoView({ block: "center" }); } return; }
    if (k === "ma") S.ma = +v; if (k === "more") S.more = !S.more; if (k === "open") { S.open = S.open === v ? "" : v; S.pick = -1; }
    const top = b.getBoundingClientRect().top; paint(); const f = box.querySelector('[data-sbw="' + b.dataset.sbw + '"]'); if (f) { f.focus({ preventScroll: true }); if (k === "open") scrollBy(0, f.getBoundingClientRect().top - top); }
  });
  const prev = window.paintSectors; window.paintSectors = function () { const r = prev.apply(this, arguments); try { if (S.state === "idle") ready(); else if (S.by === "theme" && S.state === "ok") paint(); else seat(); if (S.hid) requestAnimationFrame(() => { if (S.hid && box.offsetWidth) paint(); }); } catch (e) { /* 섹터 비교는 그대로 */ } return r; };
  let w = 0; addEventListener("resize", () => { if (box.offsetHeight && box.clientWidth !== w && S.state === "ok") { w = box.clientWidth; paint(); } });
  if (X.mode === "sector" && X.data) window.paintSectors();
})();
