// wrzone.js — 차트 탭 "윌리엄스 %R 이 −20 · −80 을 넘은 날 뒤 움직임" 칸 (2027-01-03 01:50 개발 작업, 후보 1·3 분석 기능의 새 지표).
// 윌리엄스 %R(Williams %R) — 트레이딩뷰 기본 지표(길이 14)와 같은 셈:
//   HH = 최근 14거래일(그날 포함) 고가 중 가장 높은 값, LL = 같은 14거래일 저가 중 가장 낮은 값
//   %R(i) = 100 × (종가(i) − HH) ÷ (HH − LL)          (−100 ~ 0. 0 = 14일 최고가에서 끝남, −100 = 14일 최저가에서 끝남)
//   첫 값은 인덱스 13(14일치가 모인 날)부터. HH = LL(14일 동안 값이 한 가격)이면 그날 값은 없음(null).
//   날짜 i 의 값은 i 일까지의 고가 · 저가 · 종가만으로 정해진다(node 누출 테스트, 고정 규칙 7-1).
//   모양은 빠른 스토캐스틱 %K(14) − 100 과 같다 — 스토캐스틱 칸(stochzone.js)은 14 · 3 · 3 슬로우(3일 평균)라 값이 다르고, 이 칸은 평균 없이 그날 값을 쓴다.
// "−20 위로 올라선 날" = 그날 %R > −20 이고 전날 ≤ −20, "−80 아래로 내려선 날" = 그날 %R < −80 이고 전날 ≥ −80.
//   −20 · −80 은 지표를 만든 래리 윌리엄스 이후 널리 쓰는 관습 선 — 결과를 보고 바꾸지 않는다(고정 규칙 7-9).
//   그날 종가에서 5·10·20거래일 뒤 종가까지 등락과 움직인 폭(절댓값)을 같은 기간 "모든 날"과 견준다(uozone.js · trixzone.js 와 같은 틀).
// RSI 칸 · 스토캐스틱 칸 · CCI 칸 · 얼티밋 오실레이터 칸과 생각이 비슷하고 같은 가격 기록에서 나와 서로 겹친다(고정 규칙 8) — 따로 센 근거로 보지 않는다.
// 서로 N거래일 이상 떨어진 날만 남긴 "겹침 없이" 비율에만 95% 윌슨 구간을 붙이고, 10번 미만이면 "표본 부족"(고정 규칙 7-4·7-5).
// 지난 기록을 센 것일 뿐 — 신호·확률·예측·점수·순위·매수·매도 판단을 만들지 않는다. 커넥터·db 는 부르지 않는다(고른 기간·쪽만 localStorage "chart-wrz"). 글자는 textContent 로만 넣는다.
// uozone.js 다음에 불러온다(#chartUoz 바로 뒤에 놓음). wrzRows·wrzLine·wrzZone·wrzDays·wrzFwd·wrzApart·wrzWilson·wrzMed·wrzSum·wrzTable 은 node 로 테스트할 수 있다(다른 파일이 필요 없음).
const WRZ_N = 14, WRZ_HI = -20, WRZ_LO = -80, WRZ_HS = [5, 10, 20], WRZ_SPANS = [["1년", 252], ["전체", 0]], WRZ_NMIN = 10, WRZ_LIST = 6;   // 표시용 값
// 확정 일봉 중 고가 · 저가 · 종가가 있는 날만(오래된 날이 앞)
const wrzRows = rows => (Array.isArray(rows) ? rows : []).filter(x => x && !x.live && typeof x.d === "string" && [x.h, x.l, x.c].every(v => isFinite(v) && v > 0) && x.h >= x.l);
// 날마다 %R 값 — 앞 날이 모자라거나 HH = LL 이면 null
function wrzLine(R, n) {
  const N = n || WRZ_N, out = R.map(() => null);
  for (let i = N - 1; i < R.length; i++) {
    let hh = -Infinity, ll = Infinity; for (let j = i - N + 1; j <= i; j++) { if (R[j].h > hh) hh = R[j].h; if (R[j].l < ll) ll = R[j].l; }
    if (hh > ll) out[i] = 100 * (R[i].c - hh) / (hh - ll);
  }
  return out;
}
// 그날 자리 1(−20 위) · −1(−80 아래) · 0(그 사이, −20 · −80 과 같으면 사이), 값이 없으면 null
const wrzZone = (L, i) => (i < 0 || L[i] == null ? null : L[i] > WRZ_HI ? 1 : L[i] < WRZ_LO ? -1 : 0);
// side "up" = −20 위로 올라선 날(그날 > −20, 전날 ≤ −20), "down" = −80 아래로 내려선 날(그날 < −80, 전날 ≥ −80). from 보다 앞 날은 세지 않음. 전날 값이 없으면 세지 않음
function wrzDays(L, side, from) { const out = [], k = side === "up" ? 1 : -1; for (let i = Math.max(1, from || 0); i < L.length; i++) { const q = wrzZone(L, i), p = wrzZone(L, i - 1); if (q !== k || p == null || p === k) continue; out.push(i); } return out; }
function wrzFwd(R, idx, h) { return idx.filter(i => i + h < R.length).map(i => (R[i + h].c / R[i].c - 1) * 100); }
function wrzApart(idx, h) { const out = []; idx.forEach(i => { if (!out.length || i - out[out.length - 1] >= h) out.push(i); }); return out; }
function wrzWilson(k, n, z) {
  if (!n) return null; const Z = z || 1.96, p = k / n, d = 1 + Z * Z / n, c = (p + Z * Z / (2 * n)) / d, w = Z * Math.sqrt(p * (1 - p) / n + Z * Z / (4 * n * n)) / d;
  return [Math.max(0, c - w), Math.min(1, c + w)];
}
const wrzMed = a => { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
// n · 오른 수 · 오른 비율 · 가운데 · 평균 · 움직인 폭(절댓값) 가운데
function wrzSum(a) { const n = a.length, up = a.filter(v => v > 0).length; return { n, up, ratio: n ? up / n : null, med: wrzMed(a), mean: n ? a.reduce((s, v) => s + v, 0) / n : null, amed: wrzMed(a.map(Math.abs)) }; }
// 한 종목 · 기간 한 벌. span = 최근 거래일 수(0 = 전부)
function wrzTable(rows, span) {
  const R = wrzRows(rows), w0 = WRZ_N, need = w0 + 3; if (R.length < need) return { ok: false, R, n: R.length, need };
  const L = wrzLine(R), E = R.length - 1, now = L[E]; if (now == null) return { ok: false, R, n: R.length, need };
  const from = span ? Math.max(w0, R.length - span) : w0;
  const all = []; for (let i = from; i <= E; i++) all.push(i);
  const zone = wrzZone(L, E); let run = 0; for (let i = E; i >= 0 && wrzZone(L, i) === zone; i--) run++;
  const inUp = all.filter(i => wrzZone(L, i) === 1).length, inDn = all.filter(i => wrzZone(L, i) === -1).length;
  const side = s => {
    const idx = wrzDays(L, s, from), last = idx.length ? idx[idx.length - 1] : null;
    return { idx, last, since: last == null ? null : E - last, after: last == null || last === E ? null : (R[E].c / R[last].c - 1) * 100,
      hs: WRZ_HS.map(h => { const ap = wrzApart(idx.filter(i => i + h < R.length), h), as = wrzSum(wrzFwd(R, ap, h));
        return { h, sp: wrzSum(wrzFwd(R, idx, h)), apart: as, ci: as.n >= WRZ_NMIN ? wrzWilson(as.up, as.n) : null, wait: idx.filter(i => i + h >= R.length).length }; }) };
  };
  return { ok: true, R, L, from, total: all.length, c: R[E].c, v: now, prev: L[E - 1] == null ? null : L[E - 1], zone, run, inUp, inDn, inMid: all.length - inUp - inDn,
    up: side("up"), down: side("down"), base: WRZ_HS.map(h => wrzSum(wrzFwd(R, all, h))) };
}
if (typeof module !== "undefined") module.exports = { WRZ_N, WRZ_HI, WRZ_LO, WRZ_HS, WRZ_NMIN, wrzRows, wrzLine, wrzZone, wrzDays, wrzFwd, wrzApart, wrzWilson, wrzMed, wrzSum, wrzTable };

if (typeof document !== "undefined" && typeof window !== "undefined") (function () {
  const KEY = "chart-wrz"; let span = 252, side = "up";
  try { const t = localStorage.getItem(KEY), v = /^\d+\|(up|down)$/.test(t || "") ? t.split("|") : []; if (WRZ_SPANS.some(x => String(x[1]) === v[0])) span = +v[0]; if (v[1]) side = v[1]; } catch (e) { /* 기본 1년 · −20 위로 올라선 날 */ }
  const pct = v => (v == null ? "–" : (Math.abs(v) < 0.05 ? "" : v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(1) + "%");
  const apc = v => (v == null ? "–" : v.toFixed(1) + "%");
  const tone = v => (v == null || Math.abs(v) < 0.05 ? "" : v > 0 ? "up" : "down"), ymd = d => d.slice(2).replace(/-/g, "/"), per = r => (r == null ? "–" : Math.round(r * 100) + "%");
  const v1 = v => (v == null ? "–" : (v < -0.05 ? "\u2212" : "") + Math.abs(v).toFixed(1));
  const add = (to, tag, text, c) => { const x = document.createElement(tag); if (c) x.className = c; if (text != null) x.textContent = text; to.appendChild(x); return x; };
  const SIDES = [["\u221220 위로 올라선 날", "up"], ["\u221280 아래로 내려선 날", "down"]];
  const where = z => (z === 1 ? "\u221220 위" : z === -1 ? "\u221280 아래" : "\u221280~\u221220 사이");
  function make() {
    const st = document.createElement("style"), B = "#chartWrz";
    st.textContent = B + "{align-items:stretch}" + B + " .wrzbig{font-size:15px;color:var(--ink);font-weight:500}" + B + " .wrzsegs{display:flex;flex-wrap:wrap;gap:8px}" + B + " .seg{align-self:flex-start;background:var(--bg);flex-wrap:wrap}" + B + " .seg button{min-height:40px;padding:6px 12px}"
      + B + " svg.wrzpic{width:100%;height:auto;display:block;margin:6px 0 2px}" + B + " .wrzkey{font-size:11px;color:var(--muted)}"
      + B + " table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:12.5px;margin:4px 0}" + B + " th," + B + " td{padding:7px 2px;text-align:right;border-bottom:1px solid var(--line);font-weight:500;vertical-align:top;overflow-wrap:anywhere}"
      + B + " thead th{font-size:11.5px;color:var(--soft)}" + B + " th:first-child{text-align:left;width:22%}" + B + " td small," + B + " th small{display:block;font-family:var(--body);font-size:10.5px;font-weight:400;color:var(--muted);line-height:1.35}" + B + " td.wrzm{font-weight:600}"
      + B + " tr[data-on] th{color:var(--ink);font-weight:700}" + B + " details summary{min-height:40px;display:flex;align-items:center;cursor:pointer;color:var(--soft)}" + B + " details summary::before{content:\"▸\";margin-right:6px}" + B + " details[open] summary::before{content:\"▾\"}";
    document.head.appendChild(st);
    const box = document.createElement("section"); box.id = "chartWrz"; box.className = "cdd"; box.setAttribute("aria-label", "윌리엄스 %R 이 −20 · −80 을 넘은 날 뒤 움직임");
    box.addEventListener("click", e => {
      const n = e.target.closest("button[data-wrzn]"), s = e.target.closest("button[data-wrzs]"); if (!n && !s) return;
      if (n) span = +n.dataset.wrzn; else side = s.dataset.wrzs;
      try { localStorage.setItem(KEY, span + "|" + side); } catch (x) { /* 기억만 못 함 */ }
      paint(); const f = box.querySelector(n ? '[data-wrzn="' + span + '"]' : '[data-wrzs="' + side + '"]'); if (f) f.focus({ preventScroll: true });
    });
    return box;
  }
  const segOf = (to, label, list, cur, key) => { const g = add(to, "div", null, "seg"); g.setAttribute("role", "group"); g.setAttribute("aria-label", label);
    list.forEach(([t, v]) => { const x = add(g, "button", t); x.type = "button"; x.dataset[key] = String(v); x.setAttribute("aria-pressed", String(v === cur)); }); };
  // 최근 60거래일 %R 선 + −20 · −80 점선 + 넘은 날 동그라미(세로 −100 ~ 0 고정)
  function pic(to, T) {
    const Ls = T.L, R = T.R, E = R.length - 1, a = Math.max(T.from, E - 59), W = 340, H = 120, NS = "http://www.w3.org/2000/svg";
    const n = E - a + 1, x = i => 4 + (n > 1 ? (i - a) / (n - 1) : 0.5) * (W - 8), y = v => 8 + (0 - v) / 100 * (H - 16);
    const svg = document.createElementNS(NS, "svg"); svg.setAttribute("viewBox", "0 0 " + W + " " + H); svg.setAttribute("class", "wrzpic"); svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", "최근 " + n + "거래일 윌리엄스 %R 선"); to.appendChild(svg);
    [WRZ_HI, WRZ_LO].forEach(v => { const l = document.createElementNS(NS, "line"); l.setAttribute("x1", "4"); l.setAttribute("x2", String(W - 4)); l.setAttribute("y1", y(v).toFixed(1)); l.setAttribute("y2", y(v).toFixed(1));
      l.setAttribute("stroke", "var(--muted, #888)"); l.setAttribute("stroke-width", "1"); l.setAttribute("stroke-dasharray", "3 3"); svg.appendChild(l); });
    const pl = document.createElementNS(NS, "polyline"); let pts = ""; for (let i = a; i <= E; i++) { if (Ls[i] == null) continue; pts += x(i).toFixed(1) + "," + y(Ls[i]).toFixed(1) + " "; }
    pl.setAttribute("points", pts.trim()); pl.setAttribute("fill", "none"); pl.setAttribute("stroke", "var(--ink, #333)"); pl.setAttribute("stroke-width", "1.6"); svg.appendChild(pl);
    [["up", "var(--accent, #3b6fd8)"], ["down", "var(--warn, #c98a00)"]].forEach(([s, col]) => T[s].idx.filter(i => i >= a).forEach(i => { const c = document.createElementNS(NS, "circle");
      c.setAttribute("cx", x(i).toFixed(1)); c.setAttribute("cy", y(Ls[i]).toFixed(1)); c.setAttribute("r", "3.2"); c.setAttribute("fill", "none"); c.setAttribute("stroke", col); c.setAttribute("stroke-width", "1.8"); svg.appendChild(c); }));
    add(to, "p", "선 = 윌리엄스 %R, 점선 = −20 · −80. 파랑 동그라미 = −20 위로 올라선 날, 노랑 동그라미 = −80 아래로 내려선 날. "
      + ymd(R[a].d) + " ~ " + ymd(R[E].d) + " (세로 위 0 ~ 아래 −100).", "wrzkey");
  }
  function paint() {
    if (typeof books === "undefined" || typeof state === "undefined") return;
    const after = ["chartUoz", "chartTrx", "chartChp", "chartVtx", "chartDch", "chartSpt", "chartHak", "chartIch", "chartRoc", "chartObv", "chartCmf", "chartKlt", "chartAro", "chartCcz", "chartSkz", "chartPsr", "chartMfz", "chartRsz", "chartWky", "chartDrg", "chartVrl", "chartRsl", "chartBst", "chartDd"].map(i => document.getElementById(i)).find(x => x && x.parentNode); if (!after) return;
    const box = document.getElementById("chartWrz") || make(); if (after.nextElementSibling !== box) after.after(box);
    const sym = state.sym, b = sym ? books[sym] : null; if (!b || !b.rows) { box.hidden = true; box.textContent = ""; return; }
    const T = wrzTable(b.rows, span); box.hidden = false; box.textContent = ""; add(box, "b", "윌리엄스 %R 이 −20 · −80 을 넘은 날 뒤 · " + sym);
    if (!T.ok) { add(box, "p", "기록이 모자랍니다", "wrzbig"); add(box, "p", "고가 · 저가 · 종가가 있는 저장 일봉이 " + T.n + "일뿐이라 윌리엄스 %R 을 아직 셀 수 없습니다(" + T.need + "일 이상일 때 셉니다 — 창이 14일이고 넘은 날을 보려면 앞 날 값이 필요하기 때문).", "cddw"); return; }
    const R = T.R, E = R.length - 1;
    const big = add(box, "p", "%R(14) " + v1(T.v) + " — ", "wrzbig"); add(big, "span", where(T.zone)); add(big, "span", " " + T.run + "거래일째");
    add(box, "p", ymd(R[E].d) + " — 윌리엄스 %R " + v1(T.v) + (T.prev != null ? "(전날 " + v1(T.prev) + ")" : "") + ". "
      + "그날 종가가 최근 14거래일 최고가에서 얼마나 아래에 있는지를 14일 범위(최고가 − 최저가) 대비로 잰 0 ~ −100 값입니다. 0 에 가까우면 14일 범위 맨 위 근처에서 끝났다는 뜻, −100 에 가까우면 맨 아래 근처에서 끝났다는 뜻입니다. 지난 일봉으로 센 것일 뿐 앞으로의 움직임이 아닙니다.");
    pic(box, T);
    const nU = T.up.idx.length, nD = T.down.idx.length;
    add(box, "p", (span && T.total === span ? "최근 1년" : span ? "저장된 기록 전체(1년보다 짧음)" : "저장된 전체") + "(" + ymd(R[T.from].d) + " ~ " + ymd(R[E].d) + ", " + T.total + "거래일) 동안 −20 위 " + T.inUp + "일 · 사이 " + T.inMid + "일 · −80 아래 " + T.inDn + "일, "
      + "−20 위로 올라선 날 " + nU + "번 · −80 아래로 내려선 날 " + nD + "번.");
    const w = add(box, "div", null, "wrzsegs"); segOf(w, "센 기간", WRZ_SPANS, span, "wrzn"); segOf(w, "넘은 쪽", SIDES, side, "wrzs");
    const Z = T[side], lab = side === "up" ? "−20 위로 올라선 날" : "−80 아래로 내려선 날";
    if (!Z.idx.length) add(box, "p", "이 기간에는 " + lab + "이 없었습니다. 견줄 기록이 없어 아래에는 모든 날의 움직임만 적습니다.", "cddw");
    else add(box, "p", "가장 최근 " + lab + ": " + ymd(R[Z.last].d) + (Z.since ? " — 그 뒤 " + Z.since + "거래일 동안 " + pct(Z.after) + "(" + ymd(R[E].d) + " 종가까지)." : " — 마지막 거래일입니다."), "cddn");
    const t = add(box, "table"); t.setAttribute("aria-label", lab + "과 모든 날의 며칠 뒤 등락 · 움직인 폭");
    const hr = add(add(t, "thead"), "tr"); [["뒤", ""], [side === "up" ? "−20 위 선 날" : "−80 아래 선 날", "가운데 · 폭"], ["오른 비율", "겹침 없이"], ["모든 날", "가운데 · 폭"]].forEach(([a, c]) => { const th = add(hr, "th", a); th.scope = "col"; if (c) add(th, "small", c); });
    const tb = add(t, "tbody");
    Z.hs.forEach((x, j) => {
      const tr = add(tb, "tr"), th = add(tr, "th", x.h + "거래일"); th.scope = "row"; add(th, "small", x.sp.n + "번" + (x.wait ? " · 대기 " + x.wait : ""));
      const a = add(tr, "td", pct(x.sp.med), "num wrzm " + tone(x.sp.med)); add(a, "small", x.sp.n ? "폭 " + apc(x.sp.amed) : "기록 없음");
      const r = add(tr, "td", per(x.sp.ratio), "num"); add(r, "small", !x.sp.n ? "" : x.apart.n < WRZ_NMIN ? "표본 부족(" + x.apart.n + "번)" : per(x.apart.ratio) + " (" + per(x.ci[0]) + "~" + per(x.ci[1]) + ")");
      const base = T.base[j], c = add(tr, "td", pct(base.med), "num " + tone(base.med)); add(c, "small", "폭 " + apc(base.amed) + " · 오른 " + per(base.ratio));
    });
    const few = Z.hs.filter(x => x.sp.n && x.apart.n < WRZ_NMIN);
    if (few.length) add(box, "p", few.map(x => x.h + "거래일").join("·") + "은 서로 겹치지 않는 날이 " + WRZ_NMIN + "번이 안 돼 구간을 계산하지 않았습니다(표본 부족). 이 표만으로 높다·낮다를 말하기 어렵습니다.", "cddw");
    const ok = Z.hs.filter(x => x.ci && x.ci[0] <= 0.5 && x.ci[1] >= 0.5);
    if (ok.length) add(box, "p", ok.map(x => x.h + "거래일").join("·") + "은 겹침 없이 센 오른 비율의 95% 구간에 50% 가 들어 있어 반반과 구별되지 않습니다.", "cddw");
    if (Z.idx.length) {
      const dt = add(box, "details"); add(dt, "summary", "최근 " + lab + " (" + Math.min(WRZ_LIST, Z.idx.length) + "번)");
      const t2 = add(dt, "table"); t2.setAttribute("aria-label", "최근 " + lab);
      const h2 = add(add(t2, "thead"), "tr"); [["날", ""], ["%R", "그날"], ["5일 뒤", ""], ["20일 뒤", ""]].forEach(([a, c]) => { const th = add(h2, "th", a); th.scope = "col"; if (c) add(th, "small", c); });
      const tb2 = add(t2, "tbody");
      Z.idx.slice(-WRZ_LIST).reverse().forEach(i => { const tr = add(tb2, "tr"), th = add(tr, "th", ymd(R[i].d), "num"); th.scope = "row";
        const cc = add(tr, "td", v1(T.L[i]), "num"); add(cc, "small", "종가 " + (R[i].c >= 100 ? R[i].c.toFixed(2) : R[i].c.toFixed(3)));
        [5, 20].forEach(h => { const f = i + h < R.length ? (R[i + h].c / R[i].c - 1) * 100 : null; add(tr, "td", f == null ? "아직" : pct(f), "num " + tone(f)); }); });
    }
    const list = typeof stripOrder === "function" ? stripOrder().filter(s => books[s] && books[s].rows) : [];
    if (list.length > 1) {
      const dl = add(box, "details"); add(dl, "summary", "관심종목을 같은 기간으로 세면 (" + list.length + "종목)");
      const t3 = add(dl, "table"); t3.setAttribute("aria-label", "관심종목마다 지금 윌리엄스 %R 과 −20 · −80 을 넘은 횟수");
      const h3 = add(add(t3, "thead"), "tr"); [["종목", "거래일"], ["지금", "값"], ["자리", "며칠째"], ["넘은 날", "−20↑ · −80↓"]].forEach(([a, c]) => { const th = add(h3, "th", a); th.scope = "col"; if (c) add(th, "small", c); });
      const tb3 = add(t3, "tbody"); let diff = false;
      list.forEach(s => { const Q = s === sym ? T : wrzTable(books[s].rows, span), tr = add(tb3, "tr"), th = add(tr, "th", s); th.scope = "row"; if (s === sym) tr.dataset.on = "1";
        if (!Q.ok) { add(th, "small", (Q.n != null ? Q.n : Q.R.length) + "일"); add(tr, "td", "기록 부족", "").colSpan = 3; diff = true; return; }
        if (Q.total !== T.total) diff = true; add(th, "small", Q.total + "일");
        add(tr, "td", v1(Q.v), "num");
        const z = add(tr, "td", where(Q.zone), "num"); add(z, "small", Q.run + "일째");
        const k = add(tr, "td", Q.up.idx.length + " · " + Q.down.idx.length, "num"); const lastI = Math.max(Q.up.last == null ? -1 : Q.up.last, Q.down.last == null ? -1 : Q.down.last);
        if (lastI >= 0) add(k, "small", "최근 " + (lastI === Q.up.last ? "−20↑" : "−80↓") + " " + ymd(Q.R[lastI].d)); });
      add(dl, "p", "관심종목 목록 순서 그대로이며 순위가 아닙니다." + (diff ? " 거래일 수가 다른 종목은 기록이 짧아 지나온 시기가 다릅니다." : ""));
    }
    add(box, "small", "윌리엄스 %R(래리 윌리엄스, 트레이딩뷰 기본값 14): %R = 100 × (그날 종가 − 14거래일 최고 고가) ÷ (14거래일 최고 고가 − 최저 저가) — 그날 포함 14일, 값은 0(최고가에서 끝남) ~ −100(최저가에서 끝남). "
      + "평균을 내지 않은 빠른 스토캐스틱 %K(14) 에서 100 을 뺀 것과 같아, 14 · 3 · 3 슬로우로 센 스토캐스틱 칸보다 자주 넘나듭니다. "
      + "−20 위로 올라선 날 = 그날 −20 보다 크고 전날은 −20 이하이던 날, −80 아래로 내려선 날 = 그날 −80 보다 작고 전날은 −80 이상이던 날(−20 · −80 은 관습 선으로, 결과를 보고 정한 값이 아님). 값은 그날까지의 일봉만으로 셉니다. "
      + "RSI 칸 · 스토캐스틱 칸 · CCI 칸 · 얼티밋 오실레이터 칸과 생각이 비슷하고 같은 가격 기록에서 나와 서로 겹치므로 따로 센 근거가 아닙니다. "
      + "N거래일 뒤 = 그날 종가에서 N거래일 뒤 종가까지의 등락, 모든 날 = 센 기간의 모든 날에서 같은 N거래일 뒤 등락(견줄 기준). \"오른 비율\" 아래 작은 글씨 = 서로 N거래일 이상 떨어진 날만 남겨 센 비율과 95% 윌슨 구간(" + WRZ_NMIN + "번 이상일 때만). 대기 = 아직 N거래일이 안 지난 날. "
      + "저장된 확정 일봉(분할 조정, 배당 미반영) " + R[0].d + " ~ " + R[E].d + " 기준이며 1년 = 최근 252거래일. 지난 기록을 센 것일 뿐 앞으로의 방향이나 확률이 아니며, 매수·매도 추천이 아닙니다.");
  }
  window.paintChartWrz = paint;
  if (typeof window.paintChartMon === "function") { const prev = window.paintChartMon; window.paintChartMon = function () { try { prev(); } finally { try { paint(); } catch (e) { /* 이 칸이 실패해도 차트는 그대로 */ } } }; }
})();
