// candle.js — 차트 탭 "캔들 모양이 이랬던 날 뒤" 칸 (2026-12-28 개발 작업).
// 그날 하루의 시가 · 고가 · 저가 · 종가(장악형은 그 전날 봉까지)만으로 흔히 말하는 캔들 모양 다섯 가지를 찾고,
// 그날 종가에서 1 · 5 · 20거래일 뒤 종가까지의 등락을 같은 기간 "모든 날"과 나란히 견준다(volspike.js · adxzone.js 와 같은 표 모양).
// 모양 정의(널리 쓰는 관습값으로 고정 — 결과를 보고 바꾸지 않는다, 고정 규칙 7-9). 하루 폭 = 고가 − 저가, 몸통 = |종가 − 시가|,
//   위꼬리 = 고가 − max(시가, 종가), 아래꼬리 = min(시가, 종가) − 저가.
//   ① 도지: 몸통 ≤ 하루 폭의 10%.
//   ② 긴 아래꼬리(망치 모양): 도지 아님 · 아래꼬리 ≥ 몸통의 2배 · 위꼬리 ≤ 몸통.
//   ③ 긴 위꼬리(유성 모양): 도지 아님 · 위꼬리 ≥ 몸통의 2배 · 아래꼬리 ≤ 몸통.
//   ④ 상승 장악형: 전날 음봉(종가 < 시가) · 그날 양봉 · 그날 시가 ≤ 전날 종가 · 그날 종가 ≥ 전날 시가 · 그날 몸통 > 전날 몸통.
//   ⑤ 하락 장악형: 전날 양봉 · 그날 음봉 · 그날 시가 ≥ 전날 종가 · 그날 종가 ≤ 전날 시가 · 그날 몸통 > 전날 몸통.
//   앞뒤 흐름(하락 뒤 망치 등)은 따지지 않는다 — 그래서 "망치형"이 아니라 "망치 모양"이라 부른다. 하루 폭이 0 이거나 고가 · 저가가 시가 · 종가 밖이 아닌 이상한 봉은 뺀다.
// 그날의 모양은 그날까지의 봉만으로 정한다(뒤의 날을 쓰지 않음). 지난 기록을 센 것일 뿐 — 신호 · 확률 · 예측 · 점수 · 매수 · 매도 판단을 만들지 않는다.
// 커넥터 · db 는 부르지 않는다. 글자는 textContent 로만 넣는다. adxzone.js 다음에 불러온다(#chartAdx 바로 뒤에 칸을 둔다).
// 2026-12-28 01:10: 칸 아래 "비교 탭에서 관심종목 전체와 보기" 단추(#chartCdlGo) — 누르면 cmpcdl.js 가 비교 탭 "캔들 모양 견주기" 표를 연다.
// 2026-12-28 02:31: 주봉 캔들 모양 한 줄(cdlWeek — 일봉을 월~금 한 주로 묶어(timeframe.js weeklyOf) 같은 다섯 모양 기준을 주봉에 씀. 덜 끝난 주는 따로 적고, 최근 52주(끝난 주) 모양별 번 수). 기준은 일봉과 같음(새 값 없음).
// 2026-12-28 03:50: 칸 아래 "관심종목 마지막 봉 · 주봉 모양" 작은 표(cdlWlRow · cdlWlCell — 종목마다 마지막 일봉 모양 · 저장된 마지막 주 주봉 모양 · 끝난 주 모양, 덜 끝난 주는 *). 기준은 위와 같음(새 값 없음).
// 2026-12-28 04:10: 그 표의 종목 이름을 누르면 그 종목 차트로 바뀌고 표가 화면의 같은 높이에 남는다(cdlWlStay — 다시 그려진 표 윗변을 누르기 전 높이로 맞춤, 사람이 만지면 멈춤). 보던 종목 줄은 누르는 단추가 아님. 새 계산 없음.
// 2026-12-28 04:31: 주봉 모양이 나온 주 뒤 1 · 4주 등락 표(cdlWkFwd — 끝난 주만 씀: 모양도, 뒤 등락의 끝 주도 다 끝난 주. 덜 끝난 이번 주는 넣지 않음). 모든 끝난 주와 견주고, 서로 h주 이상 떨어진 주만 남긴 비율에 윌슨 95% 구간(10번 이상일 때만, 아니면 표본 부족). 기준은 위와 같음(새 값 없음).
// 2026-12-28 05:10: 그 표 아래 "비교 탭에서 관심종목 전체와 주봉으로 보기" 단추(#chartCdlWkGo, data-n 0 = 전체 · data-wh = 몇 주 뒤 · data-k = 마지막 끝난 주 첫 모양) — 누르면 cmpcdl.js 가 비교 탭 캔들 표를 주봉으로 연다.
// 2026-12-29 06:31: 359px 이하 화면에서 칸 안 단추(.wbtn)는 글이 한 줄을 넘으면 줄을 바꿈 — 320px + 글자 "더 크게"에서 #chartCdlWkGo 가 화면 밖으로 10px 나가 차트 탭이 옆으로 밀리던 것.
// cdlRows · cdlShape · cdlKinds · cdlDays · cdlFwd · cdlApart · cdlWilson · cdlSum · cdlTable 은 node 로 테스트할 수 있다.
const CDL_HS = [1, 5, 20], CDL_SPANS = [["1년", 252], ["전체", 0]], CDL_NMIN = 10, CDL_LIST = 8, CDL_BARS = 30;
const CDL_DOJI = 0.1, CDL_TAIL = 2;   // 표시용 관습값(고정)
const CDL_KINDS = [["doji", "도지", "몸통이 아주 작음(하루 폭의 10% 이하)"], ["hammer", "긴 아래꼬리", "망치 모양 — 아래꼬리가 몸통의 2배 이상"], ["star", "긴 위꼬리", "유성 모양 — 위꼬리가 몸통의 2배 이상"],
  ["bull", "상승 장악형", "전날 음봉 몸통을 그날 양봉 몸통이 감쌈"], ["bear", "하락 장악형", "전날 양봉 몸통을 그날 음봉 몸통이 감쌈"]];
const cdlRows = rows => (Array.isArray(rows) ? rows : []).filter(x => x && !x.live && typeof x.d === "string" && [x.o, x.h, x.l, x.c].every(v => isFinite(v) && v > 0));
// 봉 하나 → {rng, body, up, dn, bodyR, upR, dnR(하루 폭 대비 0~1)} 또는 null(이상한 봉)
function cdlShape(r) {
  if (!r) return null; const hi = Math.max(r.o, r.c), lo = Math.min(r.o, r.c), rng = r.h - r.l;
  if (!(rng > 0) || r.h < hi - 1e-9 || r.l > lo + 1e-9) return null;
  const body = hi - lo, up = r.h - hi, dn = lo - r.l;
  return { rng, body, up, dn, bodyR: body / rng, upR: up / rng, dnR: dn / rng };
}
// i 번째 봉(그 전날 봉 p 는 장악형에만 씀) → 맞는 모양 이름 목록
function cdlKinds(r, p) {
  const s = cdlShape(r), out = []; if (!s) return out;
  const doji = s.body <= CDL_DOJI * s.rng; if (doji) out.push("doji");
  if (!doji && s.dn >= CDL_TAIL * s.body && s.up <= s.body) out.push("hammer");
  if (!doji && s.up >= CDL_TAIL * s.body && s.dn <= s.body) out.push("star");
  const ps = cdlShape(p);
  if (ps) {
    const pb = Math.abs(p.c - p.o), b = Math.abs(r.c - r.o);
    if (p.c < p.o && r.c > r.o && r.o <= p.c && r.c >= p.o && b > pb) out.push("bull");
    if (p.c > p.o && r.c < r.o && r.o >= p.c && r.c <= p.o && b > pb) out.push("bear");
  }
  return out;
}
// 확정 일봉(오래된 날이 앞) → [{i, d, k: [모양…], r(그날 전날 대비 %)}] (첫날은 전날이 없어 장악형만 못 셈)
function cdlDays(R) {
  const out = [];
  for (let i = 0; i < R.length; i++) { const k = cdlKinds(R[i], i ? R[i - 1] : null); out.push({ i, d: R[i].d, k, r: i ? (R[i].c / R[i - 1].c - 1) * 100 : null }); }
  return out;
}
function cdlFwd(R, idx, h) { return idx.filter(i => i + h < R.length).map(i => (R[i + h].c / R[i].c - 1) * 100); }
function cdlApart(idx, h) { const out = []; idx.forEach(i => { if (!out.length || i - out[out.length - 1] >= h) out.push(i); }); return out; }
function cdlWilson(k, n, z) {
  if (!n) return null; const Z = z || 1.96, p = k / n, d = 1 + Z * Z / n, c = (p + Z * Z / (2 * n)) / d, w = Z * Math.sqrt(p * (1 - p) / n + Z * Z / (4 * n * n)) / d;
  return [Math.max(0, c - w), Math.min(1, c + w)];
}
const cdlMed = a => { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
function cdlSum(a) { const n = a.length, up = a.filter(v => v > 0).length; return { n, up, ratio: n ? up / n : null, med: cdlMed(a), mean: n ? a.reduce((s, v) => s + v, 0) / n : null }; }
// 한 종목 · 기간(span = 최근 거래일 수, 0 = 전부) · h 거래일 → {R, from, days, total, rows: [{key, name, n, idx, sp, apart, ci, wait}], base}
function cdlTable(rows, span, h) {
  const R = cdlRows(rows), H = CDL_HS.includes(h) ? h : 5, from = span ? Math.max(1, R.length - span) : 1, D = cdlDays(R).filter(x => x.i >= from), all = D.map(x => x.i);
  return { R, from, days: D, total: D.length, h: H, base: cdlSum(cdlFwd(R, all, H)),
    rows: CDL_KINDS.map(([key, name]) => {
      const idx = D.filter(x => x.k.includes(key)).map(x => x.i), sp = cdlSum(cdlFwd(R, idx, H)), ap = cdlApart(idx.filter(i => i + H < R.length), H), as = cdlSum(cdlFwd(R, ap, H));
      return { key, name, n: idx.length, idx, sp, apart: as, ci: as.n >= CDL_NMIN ? cdlWilson(as.up, as.n) : null, wait: idx.filter(i => i + H >= R.length).length };
    }) };
}
// 일봉 rows → 주봉 캔들 모양. wf = 일봉을 주봉으로 묶는 함수(없으면 timeframe.js 의 weeklyOf).
// partial = 마지막 주가 아직 덜 끝났을 수 있음(거래일 5일 미만이고 마지막 거래일이 금요일 전 — adxzone.js adzWeek 와 같은 판정).
// now = 저장된 마지막 주, done = 끝난 마지막 주(partial 이면 그 전 주), cnt = 끝난 주 가운데 최근 CDL_WK_SPAN 주에서 모양별 번 수, weeks = 센 끝난 주 수
const CDL_WK_SPAN = 52;
function cdlWeek(rows, wf) {
  const R = cdlRows(rows), f = typeof wf === "function" ? wf : typeof weeklyOf === "function" ? weeklyOf : null;
  if (!f) return { ok: false, why: "nofn", n: 0 };
  const W = f(R), n = W.length; if (n < 2) return { ok: false, why: "short", n };
  const last = W[n - 1], partial = last.days < 5 && new Date(last.d + "T00:00:00Z").getUTCDay() < 5, D = cdlDays(W);
  const snap = i => ({ d0: W[i].d0, d: W[i].d, days: W[i].days, k: D[i].k, s: cdlShape(W[i]), up: W[i].c > W[i].o ? 1 : W[i].c < W[i].o ? -1 : 0 });
  const end = partial ? n - 1 : n, from = Math.max(1, end - CDL_WK_SPAN), cnt = {};
  CDL_KINDS.forEach(([k]) => { cnt[k] = 0; }); for (let i = from; i < end; i++) D[i].k.forEach(k => { cnt[k]++; });
  return { ok: true, n, partial, now: snap(n - 1), done: end >= 1 ? snap(end - 1) : null, cnt, weeks: Math.max(0, end - from) };
}
// 일봉 rows → 주봉 모양이 나온 주 뒤 등락. 끝난 주(cdlWeek 와 같은 partial 판정)만 씀. hs = 몇 주 뒤(기본 1 · 4).
// → {ok, weeks(센 끝난 주 수), from, to(첫 · 마지막 끝난 주 끝날), hs, base: {h: sum}, rows: [{key, name, n, wait: {h}, sp: {h}, apart: {h}, ci: {h}}]}
const CDL_WK_HS = [1, 4];
function cdlWkFwd(rows, wf, hs) {
  const R = cdlRows(rows), f = typeof wf === "function" ? wf : typeof weeklyOf === "function" ? weeklyOf : null, H = Array.isArray(hs) && hs.length ? hs : CDL_WK_HS;
  if (!f) return { ok: false, why: "nofn", weeks: 0 };
  const W0 = f(R), n = W0.length; if (n < 3) return { ok: false, why: "short", weeks: n };
  const last = W0[n - 1], partial = last.days < 5 && new Date(last.d + "T00:00:00Z").getUTCDay() < 5, W = partial ? W0.slice(0, n - 1) : W0;
  if (W.length < 3) return { ok: false, why: "short", weeks: W.length };
  const D = cdlDays(W).filter(x => x.i >= 1), all = D.map(x => x.i), base = {};
  H.forEach(h => { base[h] = cdlSum(cdlFwd(W, all, h)); });
  return { ok: true, weeks: W.length, partial, from: W[0].d0, to: W[W.length - 1].d, hs: H, base,
    rows: CDL_KINDS.map(([key, name]) => {
      const idx = D.filter(x => x.k.includes(key)).map(x => x.i), o = { key, name, n: idx.length, wait: {}, sp: {}, apart: {}, ci: {} };
      H.forEach(h => { const ok = idx.filter(i => i + h < W.length), ap = cdlApart(ok, h), as = cdlSum(cdlFwd(W, ap, h));
        o.sp[h] = cdlSum(cdlFwd(W, idx, h)); o.wait[h] = idx.length - ok.length; o.apart[h] = as; o.ci[h] = as.n >= CDL_NMIN ? cdlWilson(as.up, as.n) : null; });
      return o;
    }) };
}
// 관심종목 한 줄: 일봉 rows → {ok, n, d(마지막 거래일), k(마지막 일봉 모양), wk(cdlWeek 결과)} — 위 cdlKinds · cdlWeek 를 그대로 씀
function cdlWlRow(rows, wf) {
  const R = cdlRows(rows); if (R.length < 2) return { ok: false, n: R.length };
  const L = R.length - 1; return { ok: true, n: R.length, d: R[L].d, k: cdlKinds(R[L], R[L - 1]), wk: cdlWeek(rows, wf) };
}
// 표 칸 글: v = 모양 기호(없으면 "–") + 덜 끝난 주면 "*", sub = 작은 글 줄(모양 이름(있을 때만) · 기간), tip = 누르고 있으면 보이는 글
const CDL_MARK = { doji: "+", hammer: "▲", star: "▼", bull: "⇑", bear: "⇓" };
function cdlWlCell(k, star, when) {
  const nm = k.map(z => (CDL_KINDS.find(x => x[0] === z) || [z, z])[1]);
  return { v: (k.length ? k.map(z => CDL_MARK[z] || "?").join("") : "–") + (star ? "*" : ""), sub: (k.length ? [nm.join(" · ")] : []).concat(when ? [when] : []), tip: (k.length ? nm.join(" · ") : "정해 둔 다섯 모양 아님") + (when ? " · " + when : "") };
}
// 종목을 바꾼 뒤 표를 제자리에: before = 누르기 전 표 윗변(화면 기준), now = 다시 그려진 뒤 윗변 → 화면을 내릴 양(px, 1px 안쪽 차이는 0)
function cdlWlStay(before, now) { if (!isFinite(before) || !isFinite(now)) return 0; const d = Math.round(now - before); return Math.abs(d) <= 1 ? 0 : d; }
if (typeof module !== "undefined") module.exports = { cdlWkFwd, CDL_WK_HS, cdlWlStay, cdlWlRow, cdlWlCell, CDL_MARK, cdlWeek, CDL_WK_SPAN, cdlRows, cdlShape, cdlKinds, cdlDays, cdlFwd, cdlApart, cdlWilson, cdlSum, cdlTable, CDL_KINDS, CDL_HS };

if (typeof document !== "undefined" && typeof window !== "undefined") (function () {
  const KEY = "chart-cdl-v1"; let span = 252, hz = 5;
  try { const v = (localStorage.getItem(KEY) || "").split("|"); if (CDL_SPANS.some(x => String(x[1]) === v[0])) span = +v[0]; if (CDL_HS.includes(+v[1])) hz = +v[1]; } catch (e) { /* 기본 1년 · 5거래일 */ }
  const pct = v => (v == null ? "–" : (Math.abs(v) < 0.05 ? "" : v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(1) + "%");
  const tone = v => (v == null || Math.abs(v) < 0.05 ? "" : v > 0 ? "up" : "down"), ymd = d => d.slice(2).replace(/-/g, "/"), per = r => (r == null ? "–" : Math.round(r * 100) + "%");
  const add = (to, tag, text, c) => { const x = document.createElement(tag); if (c) x.className = c; if (text != null) x.textContent = text; to.appendChild(x); return x; };
  const nameOf = k => (CDL_KINDS.find(x => x[0] === k) || [k, k])[1];
  const MARK = { doji: "+", hammer: "▲", star: "▼", bull: "⇑", bear: "⇓" };
  function make() {
    const st = document.createElement("style"), B = "#chartCdl";
    st.textContent = B + "{align-items:stretch}" + B + " .wbtn{align-self:flex-start}" + B + " .cdlbig{font-size:15px;color:var(--ink);font-weight:500}" + B + " .cdlsegs{display:flex;flex-wrap:wrap;gap:8px}"
      + B + " .seg{align-self:flex-start;background:var(--bg);flex-wrap:wrap}" + B + " .seg button{min-height:40px;padding:6px 12px}" + B + " svg{display:block;width:100%;height:auto;margin:4px 0}"
      + B + " table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:12.5px;margin:4px 0}" + B + " th," + B + " td{padding:7px 2px;text-align:right;border-bottom:1px solid var(--line);font-weight:500;vertical-align:top;overflow-wrap:anywhere;word-break:keep-all}"
      + B + " thead th{font-size:11.5px;color:var(--soft)}" + B + " th:first-child{text-align:left;width:27%}" + B + " td small," + B + " th small{display:block;font-family:var(--body);font-size:11px;font-weight:400;color:var(--muted);line-height:1.35}" + B + " td.cdlm{font-weight:600}"
      + B + " tr[data-on] th{color:var(--ink);font-weight:700}" + B + " .cdlk{display:inline-block;min-width:1.2em;text-align:center;color:var(--vwap)}" + B + " details summary{min-height:40px;display:flex;align-items:center;cursor:pointer;color:var(--soft)}"
      + B + " details summary::before{content:\"▸\";margin-right:6px}" + B + " details[open] summary::before{content:\"▾\"}" + B + " table.cdll th:first-child{width:22%}" + B + " .cdlh{font-size:13px;color:var(--ink);font-weight:600;margin-top:6px}" + B + " table.cdlw th:first-child{width:22%}" + B + " table.cdlf th:first-child{width:30%}" + B + " #chartCdlWf p{margin:4px 0}" + B + " table.cdlw td{color:var(--vwap)}" + B + " table.cdlw td small{color:var(--muted)}" + B + " table.cdlw th .go{padding:8px 2px 8px 0;gap:3px;min-height:40px;text-decoration:underline;text-underline-offset:3px;text-decoration-color:var(--line)}" + B + " table.cdlw th .go::after{content:\"\\203A\";color:var(--muted);text-decoration:none}";
    st.textContent += "@media (max-width:359.98px){" + B + " .wbtn{white-space:normal;max-width:100%;text-align:left;border-radius:20px}}";   // 2026-12-29 06:31: 아주 좁은 휴대폰 + 글자 \"더 크게\"에서 단추 글이 한 줄을 넘으면 줄을 바꿔 화면 밖으로 나가지 않게(한 줄에 들어가면 모양 그대로)
    document.head.appendChild(st);
    const box = document.createElement("section"); box.id = "chartCdl"; box.className = "cdd"; box.setAttribute("aria-label", "캔들 모양이 이랬던 날 뒤 움직임");
    box.addEventListener("click", e => {
      const w = e.target.closest("button[data-cdls]"); if (w) { wlGo(w.dataset.cdls); return; }   // 관심종목 표의 종목 이름(2026-12-28 04:10)
      const n = e.target.closest("button[data-cdn]"), s = e.target.closest("button[data-cdh]"); if (!n && !s) return;
      if (n) span = +n.dataset.cdn; else hz = +s.dataset.cdh;
      try { localStorage.setItem(KEY, span + "|" + hz); } catch (x) { /* 기억만 못 함 */ }
      paint(); const f = box.querySelector(n ? '[data-cdn="' + span + '"]' : '[data-cdh="' + hz + '"]'); if (f) f.focus({ preventScroll: true });
    });
    return box;
  }
  // 관심종목 표에서 종목을 고르면: 종목만 바꾸고(#종목 → app.js route, 맨 위 종목 줄과 같은 길) 다시 그려진 표를 누르기 전 높이에 붙잡는다. 사람이 만지거나 3초가 지나면 멈춘다
  let wlRun = 0;
  function wlGo(to) {
    if (typeof books === "undefined" || !books[to] || typeof state === "undefined" || to === state.sym) return;
    const t0 = document.getElementById("chartCdlWl"), before = t0 ? t0.getBoundingClientRect().top : NaN, me = ++wlRun, start = Date.now(), ev = ["wheel", "touchstart", "keydown", "pointerdown"];
    let calm = 0; const quit = () => { if (wlRun === me) wlRun++; }, off = () => ev.forEach(n => removeEventListener(n, quit));
    if (location.hash.slice(1) === to) { if (typeof route === "function") route(); } else location.hash = to;
    setTimeout(() => ev.forEach(n => addEventListener(n, quit, { passive: true })), 0);   // 지금 누른 손길은 세지 않는다
    const step = () => {
      if (wlRun !== me || Date.now() - start > 3000) return off();
      const t = state.sym === to ? document.getElementById("chartCdlWl") : null;
      if (t) { const d = cdlWlStay(before, t.getBoundingClientRect().top); if (d) { scrollBy(0, d); calm = 0; } else if (++calm >= 3) { off(); const b = t.querySelector('button[data-cdls]'); if (b) b.focus({ preventScroll: true }); return; } }
      setTimeout(step, 60);
    };
    setTimeout(step, 0);
  }
  const segOf = (to, label, list, cur, key) => { const g = add(to, "div", null, "seg"); g.setAttribute("role", "group"); g.setAttribute("aria-label", label);
    list.forEach(([t, v]) => { const x = add(g, "button", t); x.type = "button"; x.dataset[key] = String(v); x.setAttribute("aria-pressed", String(v === cur)); }); };
  // 최근 CDL_BARS 개 봉 + 모양이 맞은 날 아래 표시
  function bars(to, R, D) {
    const NS = "http://www.w3.org/2000/svg", s0 = Math.max(0, R.length - CDL_BARS), P = R.slice(s0), W = 340, H = 120, TOP = 6, BOT = 18, cw = W / P.length;
    const hi = Math.max.apply(null, P.map(x => x.h)), lo = Math.min.apply(null, P.map(x => x.l)), y = v => TOP + (hi - v) / ((hi - lo) || 1) * (H - TOP - BOT);
    const svg = document.createElementNS(NS, "svg"), put = (t, o, txt) => { const e = document.createElementNS(NS, t); Object.keys(o).forEach(k => e.setAttribute(k, o[k])); if (txt != null) e.textContent = txt; svg.appendChild(e); return e; };
    svg.setAttribute("viewBox", "0 0 " + W + " " + H); svg.setAttribute("role", "img");
    let marks = 0;
    P.forEach((r, j) => {
      const x = j * cw + cw / 2, col = r.c >= r.o ? "var(--up)" : "var(--down)", t = y(Math.max(r.o, r.c)), b = y(Math.min(r.o, r.c));
      put("line", { x1: x, x2: x, y1: y(r.h), y2: y(r.l), stroke: col, "stroke-width": 1 });
      put("rect", { x: x - cw * 0.32, y: t, width: cw * 0.64, height: Math.max(1, b - t), fill: col });
      const k = D[s0 + j] ? D[s0 + j].k : []; if (k.length) { marks++; put("text", { x, y: H - 4, "text-anchor": "middle", "font-size": 10, fill: "var(--vwap)" }, k.map(z => MARK[z]).join("")); }
    });
    svg.setAttribute("aria-label", "최근 " + P.length + "거래일 캔들, 정해 둔 모양이 나온 날 " + marks + "일(아래 기호)");
    to.appendChild(svg);
  }
  function paint() {
    if (typeof books === "undefined" || typeof state === "undefined") return;
    const prevEl = ["chartAdx", "chartAvf", "chartDvw", "chartStz", "chartSqz", "chartVsd", "chartDd"].map(i => document.getElementById(i)).find(Boolean); if (!prevEl || !prevEl.parentNode) return;
    const box = document.getElementById("chartCdl") || make(); if (prevEl.nextElementSibling !== box) prevEl.after(box);
    const sym = state.sym, b = sym ? books[sym] : null; if (!b || !b.rows) { box.hidden = true; box.textContent = ""; return; }
    const T = cdlTable(b.rows, span, hz), R = T.R; box.hidden = false; box.textContent = ""; add(box, "b", "캔들 모양이 이랬던 날 뒤 · " + sym);
    if (R.length < 3) { add(box, "p", "기록이 모자랍니다", "cdlbig"); add(box, "p", "시가 · 고가 · 저가 · 종가가 모두 있는 저장 일봉이 " + R.length + "일뿐이라 셀 수 없습니다.", "cddw"); return; }
    const L = R.length - 1, lastD = cdlDays(R.slice(-2)).pop(), s = cdlShape(R[L]);
    const big = add(box, "p", "마지막 봉 " + ymd(R[L].d) + ": ", "cdlbig");
    big.appendChild(document.createTextNode(lastD.k.length ? lastD.k.map(nameOf).join(" · ") : "정해 둔 다섯 모양 아님"));
    if (s) add(box, "p", "하루 폭(고가−저가) 가운데 몸통 " + per(s.bodyR) + " · 위꼬리 " + per(s.upR) + " · 아래꼬리 " + per(s.dnR) + ", " + (R[L].c > R[L].o ? "양봉(종가가 시가보다 높음)" : R[L].c < R[L].o ? "음봉(종가가 시가보다 낮음)" : "시가 = 종가") + ".", "cddn");
    { const K = cdlWeek(b.rows), wk = add(box, "p", null, "cddn"); wk.id = "chartCdlWk";   // 주봉 한 줄(2026-12-28 02:31)
      if (!K.ok) wk.textContent = "주봉(월~금 한 주): " + (K.why === "nofn" ? "주봉을 만드는 계산을 불러오지 못해 셀 수 없습니다." : "저장된 주가 " + K.n + "주뿐이라 셀 수 없습니다.");
      else {
        const one = (w, tag) => tag + " " + ymd(w.d0) + "~" + ymd(w.d) + (w.days < 5 ? "(" + w.days + "거래일)" : "") + ": " + (w.k.length ? w.k.map(nameOf).join(" · ") : "다섯 모양 아님")
          + (w.s ? " (몸통 " + per(w.s.bodyR) + " · 위꼬리 " + per(w.s.upR) + " · 아래꼬리 " + per(w.s.dnR) + ", " + (w.up > 0 ? "양봉" : w.up < 0 ? "음봉" : "시가 = 종가") + ")" : "");
        const parts = [one(K.now, K.partial ? "이번 주(아직 안 끝남)" : "마지막 주")]; if (K.partial && K.done) parts.push(one(K.done, "끝난 주"));
        const c = CDL_KINDS.map(([k, nm]) => nm + " " + K.cnt[k]).join(" · ");
        wk.textContent = "주봉(월~금 한 주로 묶음): " + parts.join(" / ") + ". 끝난 주 최근 " + K.weeks + "주 중 " + c + "번.";
      } }
    { const F = cdlWkFwd(b.rows), K = cdlWeek(b.rows);   // 주봉 모양이 나온 주 뒤 1 · 4주(2026-12-28 04:31)
      if (F.ok) {
        const dt = add(box, "details"); dt.id = "chartCdlWf"; add(dt, "summary", "주봉 모양이 나온 주 뒤 1 · 4주 (끝난 주 " + F.weeks + "주)");
        const t = add(dt, "table", null, "cdlf"); t.setAttribute("aria-label", "주봉 모양별 1주 · 4주 뒤 등락과 모든 끝난 주");
        const hr = add(add(t, "thead"), "tr"); [["모양", "나온 주"]].concat(F.hs.map(h => [h + "주 뒤", "가운데 · 오른"])).forEach(([a, c]) => { const th = add(hr, "th", a); th.scope = "col"; add(th, "small", c); });
        const tb = add(t, "tbody"), lastK = K.ok && K.done ? K.done.k : [];
        const cell = (tr, sp, ap, ci, wait) => {
          if (!sp.n) { const a = add(tr, "td", "–", "num"); add(a, "small", wait ? "아직 안 지남" : "없음"); return; }
          const a = add(tr, "td", pct(sp.med), "num cdlm " + tone(sp.med)); add(a, "small", "오른 " + per(sp.ratio) + " · " + sp.n + "번");
          if (ap) add(a, "small", ap.n < CDL_NMIN ? "표본 부족(" + ap.n + ")" : "겹침 없이 " + per(ap.ratio) + " (" + per(ci[0]) + "~" + per(ci[1]) + ")");
        };
        F.rows.forEach(x => { const tr = add(tb, "tr"), th = add(tr, "th"); th.scope = "row"; add(th, "span", MARK[x.key], "cdlk"); th.appendChild(document.createTextNode(" " + x.name)); add(th, "small", x.n + "주");
          if (lastK.includes(x.key)) tr.dataset.on = "1";
          F.hs.forEach(h => cell(tr, x.sp[h], x.apart[h], x.ci[h], x.wait[h])); });
        const tr = add(tb, "tr"), th = add(tr, "th", "모든 주"); th.scope = "row"; add(th, "small", "견줄 기준");
        F.hs.forEach(h => cell(tr, F.base[h], null, null, 0));
        add(dt, "p", "끝난 주(" + F.from + " ~ " + F.to + ")만 셌습니다 — 모양도, 뒤 등락의 끝 주도 다 끝난 주이고 덜 끝난 이번 주는 넣지 않습니다. N주 뒤 = 그 주 마지막 종가에서 N주 뒤 주 마지막 종가까지의 등락. "
          + "굵은 줄 = 마지막 끝난 주의 모양. 작은 글씨 \"겹침 없이\" = 서로 N주 이상 떨어진 주만 남긴 오른 비율과 95% 윌슨 구간(" + CDL_NMIN + "번 이상일 때만, 아니면 표본 부족). "
          + "저장된 주가 많지 않아 대부분 표본 부족이며, 지난 기록을 센 것일 뿐 앞으로의 방향이나 확률이 아닙니다.", "cddn");
        const wg = add(dt, "button", "비교 탭에서 관심종목 전체와 주봉으로 보기", "wbtn"); wg.type = "button"; wg.id = "chartCdlWkGo";   // 누르면 cmpcdl.js 가 주봉 · 전체 기간 · 1주 뒤 · 마지막 끝난 주 첫 모양으로 연다(2026-12-28 05:10)
        wg.dataset.n = "0"; wg.dataset.wh = String(F.hs[0]); wg.dataset.k = lastK[0] || "";
      } }
    bars(box, R, cdlDays(R));
    add(box, "small", "아래 기호: + 도지 · ▲ 긴 아래꼬리 · ▼ 긴 위꼬리 · ⇑ 상승 장악형 · ⇓ 하락 장악형 (최근 " + Math.min(CDL_BARS, R.length) + "거래일)");
    const sg = add(box, "div", null, "cdlsegs"); segOf(sg, "센 기간", CDL_SPANS, span, "cdn"); segOf(sg, "며칠 뒤", CDL_HS.map(h => [h + "거래일 뒤", h]), hz, "cdh");
    const t = add(box, "table"); t.setAttribute("aria-label", "캔들 모양별 " + T.h + "거래일 뒤 등락과 모든 날");
    const hr = add(add(t, "thead"), "tr"); [["모양", "나온 날"], [T.h + "거래일 뒤", "가운데 값"], ["오른 비율", "겹침 없이"], ["모든 날", "가운데 · 오른"]].forEach(([a, c]) => { const th = add(hr, "th", a); th.scope = "col"; if (c) add(th, "small", c); });
    const tb = add(t, "tbody");
    T.rows.forEach(x => {
      const tr = add(tb, "tr"), th = add(tr, "th"); th.scope = "row"; add(th, "span", MARK[x.key], "cdlk"); th.appendChild(document.createTextNode(" " + x.name)); add(th, "small", x.n + "일" + (x.wait ? " · 대기 " + x.wait : ""));
      if (lastD.k.includes(x.key)) tr.dataset.on = "1";
      if (!x.sp.n) { const a = add(tr, "td", "–", "num"); add(a, "small", x.n ? "아직 " + T.h + "거래일 안 지남" : "없음"); add(tr, "td", "–", "num"); }
      else {
        const a = add(tr, "td", pct(x.sp.med), "num cdlm " + tone(x.sp.med)); add(a, "small", "평균 " + pct(x.sp.mean));
        const r = add(tr, "td", per(x.sp.ratio), "num"); add(r, "small", x.apart.n < CDL_NMIN ? "표본 부족(" + x.apart.n + "번)" : per(x.apart.ratio) + " (" + per(x.ci[0]) + "~" + per(x.ci[1]) + ")");
      }
      const c = add(tr, "td", pct(T.base.med), "num " + tone(T.base.med)); add(c, "small", "오른 " + per(T.base.ratio)); c.title = T.base.n + "번 중";
    });
    const few = T.rows.filter(x => x.sp.n && x.apart.n < CDL_NMIN);
    if (few.length) add(box, "p", few.map(x => x.name).join(" · ") + "은 서로 " + T.h + "거래일 이상 떨어진 날이 " + CDL_NMIN + "번이 안 돼 구간을 계산하지 않았습니다(표본 부족).", "cddw");
    const hit = T.days.filter(x => x.k.length), dt = add(box, "details"); add(dt, "summary", "최근 모양이 나온 날 (" + Math.min(CDL_LIST, hit.length) + "일)");
    if (hit.length) {
      const t2 = add(dt, "table", null, "cdll"); t2.setAttribute("aria-label", "최근 모양이 나온 날");
      const h2 = add(add(t2, "thead"), "tr"); ["날", "모양", "그날", "5거래일 뒤"].forEach(a => { add(h2, "th", a).scope = "col"; });
      const tb2 = add(t2, "tbody");
      hit.slice(-CDL_LIST).reverse().forEach(x => { const tr = add(tb2, "tr"); add(tr, "th", ymd(x.d), "num").scope = "row"; add(tr, "td", x.k.map(nameOf).join(" · ")); add(tr, "td", pct(x.r), "num " + tone(x.r));
        const f = x.i + 5 < R.length ? (R[x.i + 5].c / R[x.i].c - 1) * 100 : null; add(tr, "td", f == null ? "아직" : pct(f), "num " + (f == null ? "" : tone(f))); });
    } else add(dt, "p", "센 기간에 정해 둔 모양이 나온 날이 없습니다.");
    { const list = typeof stripOrder === "function" ? stripOrder().filter(s => books[s] && books[s].rows) : [];   // 관심종목 마지막 봉 · 주봉 모양(2026-12-28 03:50)
      if (list.length > 1) {
        const md = d => d.slice(5).replace("-", "/"), wr = (w, tag) => (tag ? tag + " " : "") + md(w.d0) + "~" + md(w.d) + (w.days < 5 ? " · " + w.days + "일" : "");
        add(box, "p", "관심종목 마지막 봉 · 주봉 모양", "cdlh"); const t3 = add(box, "table", null, "cdlw"); t3.id = "chartCdlWl"; t3.setAttribute("aria-label", "관심종목마다 마지막 일봉 · 마지막 주 · 끝난 주 캔들 모양");
        const QS = list.map(s => [s, cdlWlRow(books[s].rows)]), most = f => { const c = {}; QS.forEach(([, Q]) => { const v = f(Q); if (v) c[v] = (c[v] || 0) + 1; }); return Object.keys(c).sort((a, b) => c[b] - c[a])[0] || ""; };
        const okW = Q => Q.ok && Q.wk && Q.wk.ok, nowR = most(Q => okW(Q) ? wr(Q.wk.now) : ""), doneR = most(Q => okW(Q) && Q.wk.partial && Q.wk.done ? wr(Q.wk.done) : ""), dayR = most(Q => Q.ok ? md(Q.d) : "");
        const h3 = add(add(t3, "thead"), "tr"); [["종목", ""], ["마지막 일봉", dayR], ["마지막 주", nowR ? nowR + "*" : "* = 안 끝남"], ["끝난 주", doneR]].forEach(([a, c]) => { const th = add(h3, "th", a); th.scope = "col"; if (c) add(th, "small", c); });
        const tb3 = add(t3, "tbody"); let late = false; const Ld = R[L].d;
        QS.forEach(([s, Q]) => { const tr = add(tb3, "tr"), th = add(tr, "th", s === sym ? s : null); th.scope = "row"; if (s === sym) tr.dataset.on = "1";
          else { const b = add(th, "button", s, "go"); b.type = "button"; b.dataset.cdls = s; b.setAttribute("aria-label", s + " 차트로 바꾸기(이 표는 그 자리에 남음)"); }
          if (!Q.ok) { add(th, "small", Q.n + "일"); add(tr, "td", "기록 부족").colSpan = 3; return; }
          if (Q.d !== Ld) late = true;
          const put = c => { const td = add(tr, "td", c.v, "num"); c.sub.forEach(x => add(td, "small", x)); td.title = c.tip; };
          put(cdlWlCell(Q.k, false, md(Q.d) === dayR ? "" : md(Q.d)));
          const K = Q.wk; if (!K || !K.ok) { add(tr, "td", K && K.why === "nofn" ? "셀 수 없음" : "주가 모자람").colSpan = 2; return; }
          const nr = wr(K.now); put(cdlWlCell(K.now.k, K.partial, nr === nowR ? "" : nr));
          if (K.partial && K.done) { const dr = wr(K.done); put(cdlWlCell(K.done.k, false, dr === doneR ? "" : dr)); } else { const td = add(tr, "td", "=", "num"); add(td, "small", "마지막 주와 같음"); } });
        add(box, "p", "관심종목 목록 순서 그대로이며 순위가 아닙니다. 종목 이름(›)을 누르면 그 종목 차트로 바뀌고 이 표는 화면의 같은 높이에 남습니다(굵은 줄 = 지금 보는 종목). 모양 기호와 기준은 위 표와 같고(– = 정해 둔 다섯 모양 아님), 칸 제목 아래 작은 글씨 = 그 칸의 날 · 주(일 = 그 주의 거래일 수), 마지막 주 = 저장된 마지막 주(* = 아직 덜 끝나 주말까지 바뀔 수 있음), 끝난 주 = 그 전의 다 끝난 주(마지막 주가 이미 끝났으면 \"=\")."
          + (late ? " 날짜가 칸 제목과 다른 종목은 그 줄에 따로 적었으며, 저장된 일봉이 그날까지라 같은 날의 봉이 아닙니다." : ""), "cddn");
      } }
    const go = add(box, "button", "비교 탭에서 관심종목 전체와 보기", "wbtn"); go.type = "button"; go.id = "chartCdlGo"; go.dataset.n = String(span); go.dataset.h = String(hz); go.dataset.k = lastD.k[0] || "";   // 누르면 cmpcdl.js 가 같은 기간 · 며칠 뒤 · 모양으로 연다(2026-12-28 01:10)
    add(box, "small", "모양 정의(그날 봉만, 장악형은 전날 봉까지): 도지 = 몸통 ≤ 하루 폭의 10%. 긴 아래꼬리 = 아래꼬리 ≥ 몸통의 2배 · 위꼬리 ≤ 몸통. 긴 위꼬리 = 그 반대. 상승 · 하락 장악형 = 전날과 반대 색 봉의 몸통이 전날 몸통을 감쌈. "
      + "앞뒤 흐름(내린 뒤의 망치 등)은 따지지 않으며, 기준은 흔히 쓰는 값으로 정해 두고 결과를 보고 바꾸지 않았습니다. 한 날이 두 모양에 함께 들 수 있습니다. "
      + "N거래일 뒤 = 그날 종가에서 N거래일 뒤 종가까지의 등락, 모든 날 = 센 기간의 모든 날에서 같은 N거래일 뒤 등락(견줄 기준). \"오른 비율\" 아래 작은 글씨 = 서로 N거래일 이상 떨어진 날만 남겨 센 비율과 95% 윌슨 구간(" + CDL_NMIN + "번 이상일 때만). 대기 = 아직 N거래일이 안 지난 날. "
      + "주봉 = 일봉을 월~금 한 주로 묶은 봉(첫 시가 · 가장 높은 고가 · 가장 낮은 저가 · 마지막 종가)에 같은 다섯 모양 기준을 쓴 것이며, 덜 끝난 주는 주말까지 모양이 바뀔 수 있습니다. "
      + "저장된 확정 일봉(분할 조정, 배당 미반영) " + R[0].d + " ~ " + R[L].d + " 기준이며 1년 = 최근 252거래일. 시가 · 고가 · 저가는 공급자 기준이라 다른 곳의 캔들과 조금 다를 수 있습니다. 지난 기록을 센 것일 뿐 앞으로의 방향이나 확률이 아니며, 매수·매도 추천이 아닙니다.");
  }
  window.paintChartCdl = paint;
  // app.js 의 render() 가 부르는 paintChartMon(adxzone.js 까지 감싼 것) 뒤에 이어서 그린다
  if (typeof window.paintChartMon === "function") { const prev = window.paintChartMon; window.paintChartMon = function () { try { prev(); } finally { try { paint(); } catch (e) { /* 이 칸이 실패해도 차트는 그대로 */ } } }; }
})();
