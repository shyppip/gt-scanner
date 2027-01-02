// chopzone.js — 차트 탭 "초피니스 지수가 선을 넘은 날 뒤 움직임" 칸 (2027-01-02 21:50 개발 작업, 후보 1·3 분석 기능의 새 지표).
// 초피니스 지수(Choppiness Index, CHOP) — 트레이딩뷰 기본값(길이 14, 위 선 61.8, 아래 선 38.2)과 같은 셈:
//   TR(i) = max(고가 − 저가, |고가 − 전날 종가|, |저가 − 전날 종가|),
//   CHOP(i) = 100 × log10( 최근 14거래일 TR 합 ÷ (최근 14거래일 최고 고가 − 최저 저가) ) ÷ log10(14).
//   값은 0~100 사이. 높을수록(61.8 위) 가격이 좁은 범위에서 오락가락, 낮을수록(38.2 아래) 한쪽으로 길게 움직였다는 뜻 — 방향(오름 · 내림)은 말해 주지 않는다.
//   날짜 i 의 값은 i 일까지의 일봉만으로 정해진다(node 누출 테스트, 고정 규칙 7-1). 전날 종가가 필요해 i ≥ 14 부터 셈(트레이딩뷰는 첫 봉 TR 을 고가 − 저가로 두므로 처음 며칠은 다를 수 있음).
// "38.2 아래로 내려간 날" = 그날 CHOP < 38.2 이고 전날은 38.2 이상, "61.8 위로 올라간 날" = 그날 CHOP > 61.8 이고 전날은 61.8 이하.
//   그날 종가에서 5·10·20거래일 뒤 종가까지 등락과 움직인 폭(절댓값)을 같은 기간 "모든 날"과 견준다(vtxzone.js · dchzone.js 와 같은 틀, 폭은 고정 규칙 7-11).
// ADX 칸(adxzone.js, 추세 세기) · 볼린저 밴드 폭 · 잠잠한 날 칸과 생각이 비슷하고 같은 가격 기록에서 나와 서로 겹친다(고정 규칙 8) — 따로 센 근거로 보지 않는다.
// 서로 N거래일 이상 떨어진 날만 남긴 "겹침 없이" 비율에만 95% 윌슨 구간을 붙이고, 10번 미만이면 "표본 부족"(고정 규칙 7-4·7-5).
// 14 · 61.8 · 38.2 는 트레이딩뷰 기본값을 그대로 쓴 것 — 결과를 보고 바꾸지 않는다(고정 규칙 7-9).
// 지난 기록을 센 것일 뿐 — 신호·확률·예측·점수·순위·매수·매도 판단을 만들지 않는다. 커넥터·db 는 부르지 않는다(고른 기간·쪽만 localStorage "chart-chp"). 글자는 textContent 로만 넣는다.
// vtxzone.js 다음에 불러온다(#chartVtx 바로 뒤에 놓음). chzRows·chzLine·chzZone·chzDays·chzFwd·chzApart·chzWilson·chzMed·chzSum·chzTable 은 node 로 테스트할 수 있다(다른 파일이 필요 없음).
const CHZ_N = 14, CHZ_HI = 61.8, CHZ_LO = 38.2, CHZ_HS = [5, 10, 20], CHZ_SPANS = [["1년", 252], ["전체", 0]], CHZ_NMIN = 10, CHZ_LIST = 6;   // 표시용 값
// 확정 일봉 중 고가 · 저가 · 종가가 모두 있는 날만(오래된 날이 앞)
const chzRows = rows => (Array.isArray(rows) ? rows : []).filter(x => x && !x.live && typeof x.d === "string" && [x.h, x.l, x.c].every(v => isFinite(v) && v > 0) && x.h >= x.l);
// 날마다 CHOP 값(0~100) — i < N 이거나 최고 − 최저가 0 이거나 TR 합이 0 이면 null
function chzLine(R, n) {
  const N = n || CHZ_N, out = R.map(() => null), tr = R.map(() => 0), lg = Math.log10(N);
  for (let i = 1; i < R.length; i++) { const a = R[i], b = R[i - 1]; tr[i] = Math.max(a.h - a.l, Math.abs(a.h - b.c), Math.abs(a.l - b.c)); }
  for (let i = N; i < R.length; i++) {
    let T = 0, hh = -Infinity, ll = Infinity; for (let j = i - N + 1; j <= i; j++) { T += tr[j]; if (R[j].h > hh) hh = R[j].h; if (R[j].l < ll) ll = R[j].l; }
    const g = hh - ll; out[i] = g > 0 && T > 0 ? 100 * Math.log10(T / g) / lg : null;
  }
  return out;
}
// 그날 자리 1(61.8 위 · 오락가락 쪽) · −1(38.2 아래 · 한쪽으로 쏠림) · 0(사이), 값이 없으면 null
const chzZone = (L, i) => (i < 0 || L[i] == null ? null : L[i] > CHZ_HI ? 1 : L[i] < CHZ_LO ? -1 : 0);
// side "lo" = 38.2 아래로 내려간 날, "hi" = 61.8 위로 올라간 날. from 보다 앞 날은 세지 않음. 전날 값이 없으면 세지 않음
function chzDays(L, side, from) { const out = [], k = side === "hi" ? 1 : -1; for (let i = Math.max(1, from || 0); i < L.length; i++) { const q = chzZone(L, i), p = chzZone(L, i - 1); if (q !== k || p == null || p === k) continue; out.push(i); } return out; }
function chzFwd(R, idx, h) { return idx.filter(i => i + h < R.length).map(i => (R[i + h].c / R[i].c - 1) * 100); }
function chzApart(idx, h) { const out = []; idx.forEach(i => { if (!out.length || i - out[out.length - 1] >= h) out.push(i); }); return out; }
function chzWilson(k, n, z) {
  if (!n) return null; const Z = z || 1.96, p = k / n, d = 1 + Z * Z / n, c = (p + Z * Z / (2 * n)) / d, w = Z * Math.sqrt(p * (1 - p) / n + Z * Z / (4 * n * n)) / d;
  return [Math.max(0, c - w), Math.min(1, c + w)];
}
const chzMed = a => { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
// n · 오른 수 · 오른 비율 · 가운데 · 평균 · 움직인 폭(절댓값) 가운데
function chzSum(a) { const n = a.length, up = a.filter(v => v > 0).length; return { n, up, ratio: n ? up / n : null, med: chzMed(a), mean: n ? a.reduce((s, v) => s + v, 0) / n : null, amed: chzMed(a.map(Math.abs)) }; }
// 한 종목 · 기간 한 벌. span = 최근 거래일 수(0 = 전부)
function chzTable(rows, span) {
  const R = chzRows(rows), need = CHZ_N + 3; if (R.length < need) return { ok: false, R, n: R.length, need };
  const L = chzLine(R), E = R.length - 1, now = L[E]; if (now == null) return { ok: false, R, n: R.length, need, flat: true };
  const w0 = CHZ_N + 1, from = span ? Math.max(w0, R.length - span) : w0;
  const all = []; for (let i = from; i <= E; i++) all.push(i);
  const zone = chzZone(L, E); let run = 0; for (let i = E; i >= 0 && chzZone(L, i) === zone; i--) run++;
  const inHi = all.filter(i => chzZone(L, i) === 1).length, inLo = all.filter(i => chzZone(L, i) === -1).length;
  const side = s => {
    const idx = chzDays(L, s, from), last = idx.length ? idx[idx.length - 1] : null;
    return { idx, last, since: last == null ? null : E - last, after: last == null || last === E ? null : (R[E].c / R[last].c - 1) * 100,
      hs: CHZ_HS.map(h => { const ap = chzApart(idx.filter(i => i + h < R.length), h), as = chzSum(chzFwd(R, ap, h));
        return { h, sp: chzSum(chzFwd(R, idx, h)), apart: as, ci: as.n >= CHZ_NMIN ? chzWilson(as.up, as.n) : null, wait: idx.filter(i => i + h >= R.length).length }; }) };
  };
  return { ok: true, R, L, from, total: all.length, c: R[E].c, v: now, prev: L[E - 1] == null ? null : L[E - 1], zone, run, inHi, inLo,
    lo: side("lo"), hi: side("hi"), base: CHZ_HS.map(h => chzSum(chzFwd(R, all, h))) };
}
if (typeof module !== "undefined") module.exports = { CHZ_N, CHZ_HI, CHZ_LO, CHZ_HS, CHZ_NMIN, chzRows, chzLine, chzZone, chzDays, chzFwd, chzApart, chzWilson, chzMed, chzSum, chzTable };

if (typeof document !== "undefined" && typeof window !== "undefined") (function () {
  const KEY = "chart-chp"; let span = 252, side = "lo";
  try { const t = localStorage.getItem(KEY), v = /^\d+\|(lo|hi)$/.test(t || "") ? t.split("|") : []; if (CHZ_SPANS.some(x => String(x[1]) === v[0])) span = +v[0]; if (v[1]) side = v[1]; } catch (e) { /* 기본 1년 · 38.2 아래로 내려간 날 */ }
  const pct = v => (v == null ? "–" : (Math.abs(v) < 0.05 ? "" : v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(1) + "%");
  const apc = v => (v == null ? "–" : v.toFixed(1) + "%");
  const tone = v => (v == null || Math.abs(v) < 0.05 ? "" : v > 0 ? "up" : "down"), ymd = d => d.slice(2).replace(/-/g, "/"), per = r => (r == null ? "–" : Math.round(r * 100) + "%");
  const v1 = v => (v == null ? "–" : v.toFixed(1));
  const add = (to, tag, text, c) => { const x = document.createElement(tag); if (c) x.className = c; if (text != null) x.textContent = text; to.appendChild(x); return x; };
  const SIDES = [["38.2 아래로 내려간 날", "lo"], ["61.8 위로 올라간 날", "hi"]];
  const where = z => (z === 1 ? "61.8 위 (오락가락 쪽)" : z === -1 ? "38.2 아래 (한쪽으로 쏠림)" : "38.2 ~ 61.8 사이");
  function make() {
    const st = document.createElement("style"), B = "#chartChp";
    st.textContent = B + "{align-items:stretch}" + B + " .chzbig{font-size:15px;color:var(--ink);font-weight:500}" + B + " .chzsegs{display:flex;flex-wrap:wrap;gap:8px}" + B + " .seg{align-self:flex-start;background:var(--bg);flex-wrap:wrap}" + B + " .seg button{min-height:40px;padding:6px 12px}"
      + B + " svg.chzpic{width:100%;height:auto;display:block;margin:6px 0 2px}" + B + " .chzkey{font-size:11px;color:var(--muted)}"
      + B + " table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:12.5px;margin:4px 0}" + B + " th," + B + " td{padding:7px 2px;text-align:right;border-bottom:1px solid var(--line);font-weight:500;vertical-align:top;overflow-wrap:anywhere}"
      + B + " thead th{font-size:11.5px;color:var(--soft)}" + B + " th:first-child{text-align:left;width:22%}" + B + " td small," + B + " th small{display:block;font-family:var(--body);font-size:10.5px;font-weight:400;color:var(--muted);line-height:1.35}" + B + " td.chzm{font-weight:600}"
      + B + " tr[data-on] th{color:var(--ink);font-weight:700}" + B + " details summary{min-height:40px;display:flex;align-items:center;cursor:pointer;color:var(--soft)}" + B + " details summary::before{content:\"▸\";margin-right:6px}" + B + " details[open] summary::before{content:\"▾\"}";
    document.head.appendChild(st);
    const box = document.createElement("section"); box.id = "chartChp"; box.className = "cdd"; box.setAttribute("aria-label", "초피니스 지수가 선을 넘은 날 뒤 움직임");
    box.addEventListener("click", e => {
      const n = e.target.closest("button[data-chzn]"), s = e.target.closest("button[data-chzs]"); if (!n && !s) return;
      if (n) span = +n.dataset.chzn; else side = s.dataset.chzs;
      try { localStorage.setItem(KEY, span + "|" + side); } catch (x) { /* 기억만 못 함 */ }
      paint(); const f = box.querySelector(n ? '[data-chzn="' + span + '"]' : '[data-chzs="' + side + '"]'); if (f) f.focus({ preventScroll: true });
    });
    return box;
  }
  const segOf = (to, label, list, cur, key) => { const g = add(to, "div", null, "seg"); g.setAttribute("role", "group"); g.setAttribute("aria-label", label);
    list.forEach(([t, v]) => { const x = add(g, "button", t); x.type = "button"; x.dataset[key] = String(v); x.setAttribute("aria-pressed", String(v === cur)); }); };
  // 최근 60거래일 CHOP 선 + 61.8 · 38.2 점선 + 넘은 날 동그라미
  function pic(to, T) {
    const Ls = T.L, R = T.R, E = R.length - 1, a = Math.max(CHZ_N, E - 59), W = 340, H = 120, NS = "http://www.w3.org/2000/svg";
    let lo = Infinity, hi = -Infinity; for (let i = a; i <= E; i++) { if (Ls[i] == null) continue; if (Ls[i] < lo) lo = Ls[i]; if (Ls[i] > hi) hi = Ls[i]; }
    lo = Math.max(0, Math.min(lo, CHZ_LO) - 4); hi = Math.min(100, Math.max(hi, CHZ_HI) + 4);
    const n = E - a + 1, x = i => 4 + (n > 1 ? (i - a) / (n - 1) : 0.5) * (W - 8), y = v => 10 + (hi - v) / (hi - lo) * (H - 20);
    const svg = document.createElementNS(NS, "svg"); svg.setAttribute("viewBox", "0 0 " + W + " " + H); svg.setAttribute("class", "chzpic"); svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", "최근 " + n + "거래일 초피니스 지수 선"); to.appendChild(svg);
    [CHZ_HI, CHZ_LO].forEach(v => { const l = document.createElementNS(NS, "line"); l.setAttribute("x1", "4"); l.setAttribute("x2", String(W - 4)); l.setAttribute("y1", y(v).toFixed(1)); l.setAttribute("y2", y(v).toFixed(1));
      l.setAttribute("stroke", "var(--muted, #888)"); l.setAttribute("stroke-width", "1"); l.setAttribute("stroke-dasharray", "3 3"); svg.appendChild(l); });
    const pl = document.createElementNS(NS, "polyline"); let pts = ""; for (let i = a; i <= E; i++) { if (Ls[i] == null) continue; pts += x(i).toFixed(1) + "," + y(Ls[i]).toFixed(1) + " "; }
    pl.setAttribute("points", pts.trim()); pl.setAttribute("fill", "none"); pl.setAttribute("stroke", "var(--ink, #333)"); pl.setAttribute("stroke-width", "1.6"); svg.appendChild(pl);
    [["lo", "var(--accent, #3b6fd8)"], ["hi", "var(--warn, #c98a00)"]].forEach(([s, col]) => T[s].idx.filter(i => i >= a).forEach(i => { const c = document.createElementNS(NS, "circle");
      c.setAttribute("cx", x(i).toFixed(1)); c.setAttribute("cy", y(Ls[i]).toFixed(1)); c.setAttribute("r", "3.2"); c.setAttribute("fill", "none"); c.setAttribute("stroke", col); c.setAttribute("stroke-width", "1.8"); svg.appendChild(c); }));
    add(to, "p", "선 = 초피니스 지수, 점선 = 61.8(위) · 38.2(아래). 파랑 동그라미 = 38.2 아래로 내려간 날, 노랑 동그라미 = 61.8 위로 올라간 날. "
      + ymd(R[a].d) + " ~ " + ymd(R[E].d) + " (세로 " + lo.toFixed(0) + " ~ " + hi.toFixed(0) + ").", "chzkey");
  }
  function paint() {
    if (typeof books === "undefined" || typeof state === "undefined") return;
    const after = ["chartVtx", "chartDch", "chartSpt", "chartHak", "chartIch", "chartRoc", "chartObv", "chartCmf", "chartKlt", "chartAro", "chartCcz", "chartSkz", "chartPsr", "chartMfz", "chartRsz", "chartWky", "chartDrg", "chartVrl", "chartRsl", "chartBst", "chartDd"].map(i => document.getElementById(i)).find(x => x && x.parentNode); if (!after) return;
    const box = document.getElementById("chartChp") || make(); if (after.nextElementSibling !== box) after.after(box);
    const sym = state.sym, b = sym ? books[sym] : null; if (!b || !b.rows) { box.hidden = true; box.textContent = ""; return; }
    const T = chzTable(b.rows, span); box.hidden = false; box.textContent = ""; add(box, "b", "초피니스 지수가 선을 넘은 날 뒤 · " + sym);
    if (!T.ok) { add(box, "p", "기록이 모자랍니다", "chzbig"); add(box, "p", T.flat ? "최근 " + CHZ_N + "거래일 가격이 움직이지 않아(최고 − 최저 0) 초피니스 지수를 셀 수 없습니다." : "고가 · 저가 · 종가가 모두 있는 저장 일봉이 " + T.n + "일뿐이라 초피니스 지수를 아직 셀 수 없습니다(" + T.need + "일 이상일 때 셉니다).", "cddw"); return; }
    const R = T.R, E = R.length - 1;
    const big = add(box, "p", "초피니스(14) " + v1(T.v) + " — ", "chzbig"); add(big, "span", where(T.zone)); add(big, "span", " " + T.run + "거래일째");
    add(box, "p", ymd(R[E].d) + " — 초피니스 지수 " + v1(T.v) + (T.prev != null ? "(전날 " + v1(T.prev) + ")" : "") + ". "
      + "최근 " + CHZ_N + "거래일 동안 날마다 움직인 폭(진짜 범위 TR)을 더한 값이 그 기간 전체 최고 − 최저 폭보다 얼마나 큰지를 0~100 으로 바꾼 값입니다. 높으면 좁은 범위에서 오락가락, 낮으면 한쪽으로 길게 움직였다는 뜻이며 오름 · 내림 방향은 말해 주지 않습니다. 지난 일봉으로 센 것일 뿐 앞으로의 움직임이 아닙니다.");
    pic(box, T);
    const nL = T.lo.idx.length, nH = T.hi.idx.length;
    add(box, "p", (span && T.total === span ? "최근 1년" : span ? "저장된 기록 전체(1년보다 짧음)" : "저장된 전체") + "(" + ymd(R[T.from].d) + " ~ " + ymd(R[E].d) + ", " + T.total + "거래일) 동안 61.8 위 " + T.inHi + "일 · 38.2 아래 " + T.inLo + "일 · 사이 " + (T.total - T.inHi - T.inLo) + "일, "
      + "38.2 아래로 내려간 날 " + nL + "번 · 61.8 위로 올라간 날 " + nH + "번.");
    const w = add(box, "div", null, "chzsegs"); segOf(w, "센 기간", CHZ_SPANS, span, "chzn"); segOf(w, "넘은 쪽", SIDES, side, "chzs");
    const Z = T[side], lab = side === "lo" ? "38.2 아래로 내려간 날" : "61.8 위로 올라간 날";
    if (!Z.idx.length) add(box, "p", "이 기간에는 " + lab + "이 없었습니다. 견줄 기록이 없어 아래에는 모든 날의 움직임만 적습니다.", "cddw");
    else add(box, "p", "가장 최근 " + lab + ": " + ymd(R[Z.last].d) + (Z.since ? " — 그 뒤 " + Z.since + "거래일 동안 " + pct(Z.after) + "(" + ymd(R[E].d) + " 종가까지)." : " — 마지막 거래일입니다."), "cddn");
    const t = add(box, "table"); t.setAttribute("aria-label", lab + "과 모든 날의 며칠 뒤 등락 · 움직인 폭");
    const hr = add(add(t, "thead"), "tr"); [["뒤", ""], [side === "lo" ? "38.2 아래 간 날" : "61.8 위 간 날", "가운데 · 폭"], ["오른 비율", "겹침 없이"], ["모든 날", "가운데 · 폭"]].forEach(([a, c]) => { const th = add(hr, "th", a); th.scope = "col"; if (c) add(th, "small", c); });
    const tb = add(t, "tbody");
    Z.hs.forEach((x, j) => {
      const tr = add(tb, "tr"), th = add(tr, "th", x.h + "거래일"); th.scope = "row"; add(th, "small", x.sp.n + "번" + (x.wait ? " · 대기 " + x.wait : ""));
      const a = add(tr, "td", pct(x.sp.med), "num chzm " + tone(x.sp.med)); add(a, "small", x.sp.n ? "폭 " + apc(x.sp.amed) : "기록 없음");
      const r = add(tr, "td", per(x.sp.ratio), "num"); add(r, "small", !x.sp.n ? "" : x.apart.n < CHZ_NMIN ? "표본 부족(" + x.apart.n + "번)" : per(x.apart.ratio) + " (" + per(x.ci[0]) + "~" + per(x.ci[1]) + ")");
      const base = T.base[j], c = add(tr, "td", pct(base.med), "num " + tone(base.med)); add(c, "small", "폭 " + apc(base.amed) + " · 오른 " + per(base.ratio));
    });
    const few = Z.hs.filter(x => x.sp.n && x.apart.n < CHZ_NMIN);
    if (few.length) add(box, "p", few.map(x => x.h + "거래일").join("·") + "은 서로 겹치지 않는 날이 " + CHZ_NMIN + "번이 안 돼 구간을 계산하지 않았습니다(표본 부족). 이 표만으로 높다·낮다를 말하기 어렵습니다.", "cddw");
    const ok = Z.hs.filter(x => x.ci && x.ci[0] <= 0.5 && x.ci[1] >= 0.5);
    if (ok.length) add(box, "p", ok.map(x => x.h + "거래일").join("·") + "은 겹침 없이 센 오른 비율의 95% 구간에 50% 가 들어 있어 반반과 구별되지 않습니다.", "cddw");
    if (Z.idx.length) {
      const dt = add(box, "details"); add(dt, "summary", "최근 " + lab + " (" + Math.min(CHZ_LIST, Z.idx.length) + "번)");
      const t2 = add(dt, "table"); t2.setAttribute("aria-label", "최근 " + lab);
      const h2 = add(add(t2, "thead"), "tr"); [["날", ""], ["초피니스", "그날"], ["5일 뒤", ""], ["20일 뒤", ""]].forEach(([a, c]) => { const th = add(h2, "th", a); th.scope = "col"; if (c) add(th, "small", c); });
      const tb2 = add(t2, "tbody");
      Z.idx.slice(-CHZ_LIST).reverse().forEach(i => { const tr = add(tb2, "tr"), th = add(tr, "th", ymd(R[i].d), "num"); th.scope = "row";
        const cc = add(tr, "td", v1(T.L[i]), "num"); add(cc, "small", "종가 " + (R[i].c >= 100 ? R[i].c.toFixed(2) : R[i].c.toFixed(3)));
        [5, 20].forEach(h => { const f = i + h < R.length ? (R[i + h].c / R[i].c - 1) * 100 : null; add(tr, "td", f == null ? "아직" : pct(f), "num " + tone(f)); }); });
    }
    const list = typeof stripOrder === "function" ? stripOrder().filter(s => books[s] && books[s].rows) : [];
    if (list.length > 1) {
      const dl = add(box, "details"); add(dl, "summary", "관심종목을 같은 기간으로 세면 (" + list.length + "종목)");
      const t3 = add(dl, "table"); t3.setAttribute("aria-label", "관심종목마다 지금 초피니스 지수와 선을 넘은 횟수");
      const h3 = add(add(t3, "thead"), "tr"); [["종목", "거래일"], ["지금", "값"], ["자리", "며칠째"], ["넘은 날", "38.2↓ · 61.8↑"]].forEach(([a, c]) => { const th = add(h3, "th", a); th.scope = "col"; if (c) add(th, "small", c); });
      const tb3 = add(t3, "tbody"); let diff = false;
      list.forEach(s => { const Q = s === sym ? T : chzTable(books[s].rows, span), tr = add(tb3, "tr"), th = add(tr, "th", s); th.scope = "row"; if (s === sym) tr.dataset.on = "1";
        if (!Q.ok) { add(th, "small", (Q.n != null ? Q.n : Q.R.length) + "일"); add(tr, "td", "기록 부족", "").colSpan = 3; diff = true; return; }
        if (Q.total !== T.total) diff = true; add(th, "small", Q.total + "일");
        add(tr, "td", v1(Q.v), "num");
        const z = add(tr, "td", Q.zone === 1 ? "61.8 위" : Q.zone === -1 ? "38.2 아래" : "사이", "num"); add(z, "small", Q.run + "일째");
        const k = add(tr, "td", Q.lo.idx.length + " · " + Q.hi.idx.length, "num"); const lastI = Math.max(Q.lo.last == null ? -1 : Q.lo.last, Q.hi.last == null ? -1 : Q.hi.last);
        if (lastI >= 0) add(k, "small", "최근 " + (lastI === Q.lo.last ? "38.2↓" : "61.8↑") + " " + ymd(Q.R[lastI].d)); });
      add(dl, "p", "관심종목 목록 순서 그대로이며 순위가 아닙니다." + (diff ? " 거래일 수가 다른 종목은 기록이 짧아 지나온 시기가 다릅니다." : ""));
    }
    add(box, "small", "초피니스 지수(Choppiness Index, 트레이딩뷰 기본값 길이 " + CHZ_N + " · 선 " + CHZ_HI + " · " + CHZ_LO + "): 진짜 범위 TR = 오늘 고가 − 저가 · |고가 − 전날 종가| · |저가 − 전날 종가| 가운데 가장 큰 값. "
      + "초피니스 = 100 × log10(최근 " + CHZ_N + "거래일 TR 합 ÷ (같은 " + CHZ_N + "거래일 최고 고가 − 최저 저가)) ÷ log10(" + CHZ_N + "). 38.2 아래로 내려간 날 = 그날 값이 38.2 보다 작고 전날은 38.2 이상이던 날, 61.8 위로 올라간 날 = 그날 61.8 보다 크고 전날은 61.8 이하이던 날. 값은 그날까지의 일봉만으로 셉니다(트레이딩뷰는 첫 봉 TR 을 고가 − 저가로 두어 기록 맨 앞 며칠은 다를 수 있음). "
      + "방향을 말하지 않는 지표라 표에 움직인 폭(등락의 절댓값 가운데 값)도 함께 적었습니다. ADX 칸 · 볼린저 밴드 폭 · 잠잠한 날 칸과 생각이 비슷하고 같은 가격 기록에서 나와 서로 겹치므로 따로 센 근거가 아닙니다. "
      + "N거래일 뒤 = 그날 종가에서 N거래일 뒤 종가까지의 등락, 모든 날 = 센 기간의 모든 날에서 같은 N거래일 뒤 등락(견줄 기준). \"오른 비율\" 아래 작은 글씨 = 서로 N거래일 이상 떨어진 날만 남겨 센 비율과 95% 윌슨 구간(" + CHZ_NMIN + "번 이상일 때만). 대기 = 아직 N거래일이 안 지난 날. "
      + "저장된 확정 일봉(분할 조정, 배당 미반영) " + R[0].d + " ~ " + R[E].d + " 기준이며 1년 = 최근 252거래일. 지난 기록을 센 것일 뿐 앞으로의 방향이나 확률이 아니며, 매수·매도 추천이 아닙니다.");
  }
  window.paintChartChp = paint;
  if (typeof window.paintChartMon === "function") { const prev = window.paintChartMon; window.paintChartMon = function () { try { prev(); } finally { try { paint(); } catch (e) { /* 이 칸이 실패해도 차트는 그대로 */ } } }; }
})();
