// uozone.js — 차트 탭 "얼티밋 오실레이터가 70 · 30 을 넘은 날 뒤 움직임" 칸 (2027-01-03 00:32 개발 작업, 후보 1·3 분석 기능의 새 지표).
// 얼티밋 오실레이터(Ultimate Oscillator, UO) — 트레이딩뷰 기본 지표(길이 7 · 14 · 28)와 같은 셈:
//   BP(i) = 종가(i) − min(저가(i), 종가(i − 1))            (그날 "사는 힘" — 앞 종가와 그날 저가 중 낮은 쪽에서 종가까지)
//   TR(i) = max(고가(i), 종가(i − 1)) − min(저가(i), 종가(i − 1))   (참 범위)
//   A7 = 최근 7일 BP 합 ÷ TR 합, A14 · A28 도 같은 꼴
//   UO(i) = 100 × (4 × A7 + 2 × A14 + A28) ÷ 7            (0 ~ 100)
//   앞 종가가 필요해 첫 날(인덱스 0)은 BP · TR 이 없고, 첫 UO 는 인덱스 28(28일치 BP · TR 이 모인 날)부터 나온다. 합만 쓰므로 트레이딩뷰와 같은 기록이면 값이 같다.
//   어느 창의 TR 합이 0(28일 동안 고가 = 저가 = 종가)이면 그날 값은 없음(null).
//   날짜 i 의 값은 i 일까지의 고가 · 저가 · 종가만으로 정해진다(node 누출 테스트, 고정 규칙 7-1).
// "70 위로 올라선 날" = 그날 UO > 70 이고 전날 ≤ 70, "30 아래로 내려선 날" = 그날 UO < 30 이고 전날 ≥ 30.
//   70 · 30 은 지표를 만든 래리 윌리엄스가 쓴 관습 선 — 결과를 보고 바꾸지 않는다(고정 규칙 7-9).
//   그날 종가에서 5·10·20거래일 뒤 종가까지 등락과 움직인 폭(절댓값)을 같은 기간 "모든 날"과 견준다(trixzone.js · chopzone.js 와 같은 틀).
// RSI 칸(rsizone.js) · 스토캐스틱 칸(stochzone.js) · CCI 칸(ccizone.js) · MFI 칸과 생각이 비슷하고 같은 가격 기록에서 나와 서로 겹친다(고정 규칙 8) — 따로 센 근거로 보지 않는다.
// 서로 N거래일 이상 떨어진 날만 남긴 "겹침 없이" 비율에만 95% 윌슨 구간을 붙이고, 10번 미만이면 "표본 부족"(고정 규칙 7-4·7-5).
// 지난 기록을 센 것일 뿐 — 신호·확률·예측·점수·순위·매수·매도 판단을 만들지 않는다. 커넥터·db 는 부르지 않는다(고른 기간·쪽만 localStorage "chart-uoz"). 글자는 textContent 로만 넣는다.
// trixzone.js 다음에 불러온다(#chartTrx 바로 뒤에 놓음). uozRows·uozLine·uozZone·uozDays·uozFwd·uozApart·uozWilson·uozMed·uozSum·uozTable 은 node 로 테스트할 수 있다(다른 파일이 필요 없음).
const UOZ_NS = [7, 14, 28], UOZ_HI = 70, UOZ_LO = 30, UOZ_HS = [5, 10, 20], UOZ_SPANS = [["1년", 252], ["전체", 0]], UOZ_NMIN = 10, UOZ_LIST = 6;   // 표시용 값
// 확정 일봉 중 고가 · 저가 · 종가가 있는 날만(오래된 날이 앞)
const uozRows = rows => (Array.isArray(rows) ? rows : []).filter(x => x && !x.live && typeof x.d === "string" && [x.h, x.l, x.c].every(v => isFinite(v) && v > 0) && x.h >= x.l);
// 날마다 UO 값 — 앞 날이 모자라면 null
function uozLine(R, ns) {
  const N = ns || UOZ_NS, bp = R.map(() => null), tr = R.map(() => null), out = R.map(() => null), top = Math.max(...N);
  for (let i = 1; i < R.length; i++) { const pc = R[i - 1].c, lo = Math.min(R[i].l, pc), hi = Math.max(R[i].h, pc); bp[i] = R[i].c - lo; tr[i] = hi - lo; }
  for (let i = top; i < R.length; i++) {
    let ok = true; const a = N.map(n => { let b = 0, t = 0; for (let j = i - n + 1; j <= i; j++) { b += bp[j]; t += tr[j]; } if (!(t > 0)) ok = false; return t > 0 ? b / t : null; });
    if (ok) out[i] = 100 * (4 * a[0] + 2 * a[1] + a[2]) / 7;
  }
  return out;
}
// 그날 자리 1(70 위) · −1(30 아래) · 0(그 사이, 70 · 30 과 같으면 사이), 값이 없으면 null
const uozZone = (L, i) => (i < 0 || L[i] == null ? null : L[i] > UOZ_HI ? 1 : L[i] < UOZ_LO ? -1 : 0);
// side "up" = 70 위로 올라선 날(그날 > 70, 전날 ≤ 70), "down" = 30 아래로 내려선 날(그날 < 30, 전날 ≥ 30). from 보다 앞 날은 세지 않음. 전날 값이 없으면 세지 않음
function uozDays(L, side, from) { const out = [], k = side === "up" ? 1 : -1; for (let i = Math.max(1, from || 0); i < L.length; i++) { const q = uozZone(L, i), p = uozZone(L, i - 1); if (q !== k || p == null || p === k) continue; out.push(i); } return out; }
function uozFwd(R, idx, h) { return idx.filter(i => i + h < R.length).map(i => (R[i + h].c / R[i].c - 1) * 100); }
function uozApart(idx, h) { const out = []; idx.forEach(i => { if (!out.length || i - out[out.length - 1] >= h) out.push(i); }); return out; }
function uozWilson(k, n, z) {
  if (!n) return null; const Z = z || 1.96, p = k / n, d = 1 + Z * Z / n, c = (p + Z * Z / (2 * n)) / d, w = Z * Math.sqrt(p * (1 - p) / n + Z * Z / (4 * n * n)) / d;
  return [Math.max(0, c - w), Math.min(1, c + w)];
}
const uozMed = a => { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
// n · 오른 수 · 오른 비율 · 가운데 · 평균 · 움직인 폭(절댓값) 가운데
function uozSum(a) { const n = a.length, up = a.filter(v => v > 0).length; return { n, up, ratio: n ? up / n : null, med: uozMed(a), mean: n ? a.reduce((s, v) => s + v, 0) / n : null, amed: uozMed(a.map(Math.abs)) }; }
// 한 종목 · 기간 한 벌. span = 최근 거래일 수(0 = 전부)
function uozTable(rows, span) {
  const R = uozRows(rows), w0 = Math.max(...UOZ_NS) + 1, need = w0 + 3; if (R.length < need) return { ok: false, R, n: R.length, need };
  const L = uozLine(R), E = R.length - 1, now = L[E]; if (now == null) return { ok: false, R, n: R.length, need };
  const from = span ? Math.max(w0, R.length - span) : w0;
  const all = []; for (let i = from; i <= E; i++) all.push(i);
  const zone = uozZone(L, E); let run = 0; for (let i = E; i >= 0 && uozZone(L, i) === zone; i--) run++;
  const inUp = all.filter(i => uozZone(L, i) === 1).length, inDn = all.filter(i => uozZone(L, i) === -1).length;
  const side = s => {
    const idx = uozDays(L, s, from), last = idx.length ? idx[idx.length - 1] : null;
    return { idx, last, since: last == null ? null : E - last, after: last == null || last === E ? null : (R[E].c / R[last].c - 1) * 100,
      hs: UOZ_HS.map(h => { const ap = uozApart(idx.filter(i => i + h < R.length), h), as = uozSum(uozFwd(R, ap, h));
        return { h, sp: uozSum(uozFwd(R, idx, h)), apart: as, ci: as.n >= UOZ_NMIN ? uozWilson(as.up, as.n) : null, wait: idx.filter(i => i + h >= R.length).length }; }) };
  };
  return { ok: true, R, L, from, total: all.length, c: R[E].c, v: now, prev: L[E - 1] == null ? null : L[E - 1], zone, run, inUp, inDn, inMid: all.length - inUp - inDn,
    up: side("up"), down: side("down"), base: UOZ_HS.map(h => uozSum(uozFwd(R, all, h))) };
}
if (typeof module !== "undefined") module.exports = { UOZ_NS, UOZ_HI, UOZ_LO, UOZ_HS, UOZ_NMIN, uozRows, uozLine, uozZone, uozDays, uozFwd, uozApart, uozWilson, uozMed, uozSum, uozTable };

if (typeof document !== "undefined" && typeof window !== "undefined") (function () {
  const KEY = "chart-uoz"; let span = 252, side = "up";
  try { const t = localStorage.getItem(KEY), v = /^\d+\|(up|down)$/.test(t || "") ? t.split("|") : []; if (UOZ_SPANS.some(x => String(x[1]) === v[0])) span = +v[0]; if (v[1]) side = v[1]; } catch (e) { /* 기본 1년 · 0 위로 올라선 날 */ }
  const pct = v => (v == null ? "–" : (Math.abs(v) < 0.05 ? "" : v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(1) + "%");
  const apc = v => (v == null ? "–" : v.toFixed(1) + "%");
  const tone = v => (v == null || Math.abs(v) < 0.05 ? "" : v > 0 ? "up" : "down"), ymd = d => d.slice(2).replace(/-/g, "/"), per = r => (r == null ? "–" : Math.round(r * 100) + "%");
  const v1 = v => (v == null ? "–" : v.toFixed(1));
  const add = (to, tag, text, c) => { const x = document.createElement(tag); if (c) x.className = c; if (text != null) x.textContent = text; to.appendChild(x); return x; };
  const SIDES = [["70 위로 올라선 날", "up"], ["30 아래로 내려선 날", "down"]];
  const where = z => (z === 1 ? "70 위" : z === -1 ? "30 아래" : "30~70 사이");
  function make() {
    const st = document.createElement("style"), B = "#chartUoz";
    st.textContent = B + "{align-items:stretch}" + B + " .uozbig{font-size:15px;color:var(--ink);font-weight:500}" + B + " .uozsegs{display:flex;flex-wrap:wrap;gap:8px}" + B + " .seg{align-self:flex-start;background:var(--bg);flex-wrap:wrap}" + B + " .seg button{min-height:40px;padding:6px 12px}"
      + B + " svg.uozpic{width:100%;height:auto;display:block;margin:6px 0 2px}" + B + " .uozkey{font-size:11px;color:var(--muted)}"
      + B + " table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:12.5px;margin:4px 0}" + B + " th," + B + " td{padding:7px 2px;text-align:right;border-bottom:1px solid var(--line);font-weight:500;vertical-align:top;overflow-wrap:anywhere}"
      + B + " thead th{font-size:11.5px;color:var(--soft)}" + B + " th:first-child{text-align:left;width:22%}" + B + " td small," + B + " th small{display:block;font-family:var(--body);font-size:10.5px;font-weight:400;color:var(--muted);line-height:1.35}" + B + " td.uozm{font-weight:600}"
      + B + " tr[data-on] th{color:var(--ink);font-weight:700}" + B + " details summary{min-height:40px;display:flex;align-items:center;cursor:pointer;color:var(--soft)}" + B + " details summary::before{content:\"▸\";margin-right:6px}" + B + " details[open] summary::before{content:\"▾\"}";
    document.head.appendChild(st);
    const box = document.createElement("section"); box.id = "chartUoz"; box.className = "cdd"; box.setAttribute("aria-label", "얼티밋 오실레이터가 70 · 30 을 넘은 날 뒤 움직임");
    box.addEventListener("click", e => {
      const n = e.target.closest("button[data-uozn]"), s = e.target.closest("button[data-uozs]"); if (!n && !s) return;
      if (n) span = +n.dataset.uozn; else side = s.dataset.uozs;
      try { localStorage.setItem(KEY, span + "|" + side); } catch (x) { /* 기억만 못 함 */ }
      paint(); const f = box.querySelector(n ? '[data-uozn="' + span + '"]' : '[data-uozs="' + side + '"]'); if (f) f.focus({ preventScroll: true });
    });
    return box;
  }
  const segOf = (to, label, list, cur, key) => { const g = add(to, "div", null, "seg"); g.setAttribute("role", "group"); g.setAttribute("aria-label", label);
    list.forEach(([t, v]) => { const x = add(g, "button", t); x.type = "button"; x.dataset[key] = String(v); x.setAttribute("aria-pressed", String(v === cur)); }); };
  // 최근 60거래일 UO 선 + 70 · 30 점선 + 넘은 날 동그라미(세로 0 ~ 100 고정)
  function pic(to, T) {
    const Ls = T.L, R = T.R, E = R.length - 1, a = Math.max(T.from, E - 59), W = 340, H = 120, NS = "http://www.w3.org/2000/svg";
    const n = E - a + 1, x = i => 4 + (n > 1 ? (i - a) / (n - 1) : 0.5) * (W - 8), y = v => 8 + (100 - v) / 100 * (H - 16);
    const svg = document.createElementNS(NS, "svg"); svg.setAttribute("viewBox", "0 0 " + W + " " + H); svg.setAttribute("class", "uozpic"); svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", "최근 " + n + "거래일 얼티밋 오실레이터 선"); to.appendChild(svg);
    [UOZ_HI, UOZ_LO].forEach(v => { const l = document.createElementNS(NS, "line"); l.setAttribute("x1", "4"); l.setAttribute("x2", String(W - 4)); l.setAttribute("y1", y(v).toFixed(1)); l.setAttribute("y2", y(v).toFixed(1));
      l.setAttribute("stroke", "var(--muted, #888)"); l.setAttribute("stroke-width", "1"); l.setAttribute("stroke-dasharray", "3 3"); svg.appendChild(l); });
    const pl = document.createElementNS(NS, "polyline"); let pts = ""; for (let i = a; i <= E; i++) { if (Ls[i] == null) continue; pts += x(i).toFixed(1) + "," + y(Ls[i]).toFixed(1) + " "; }
    pl.setAttribute("points", pts.trim()); pl.setAttribute("fill", "none"); pl.setAttribute("stroke", "var(--ink, #333)"); pl.setAttribute("stroke-width", "1.6"); svg.appendChild(pl);
    [["up", "var(--accent, #3b6fd8)"], ["down", "var(--warn, #c98a00)"]].forEach(([s, col]) => T[s].idx.filter(i => i >= a).forEach(i => { const c = document.createElementNS(NS, "circle");
      c.setAttribute("cx", x(i).toFixed(1)); c.setAttribute("cy", y(Ls[i]).toFixed(1)); c.setAttribute("r", "3.2"); c.setAttribute("fill", "none"); c.setAttribute("stroke", col); c.setAttribute("stroke-width", "1.8"); svg.appendChild(c); }));
    add(to, "p", "선 = 얼티밋 오실레이터, 점선 = 70 · 30. 파랑 동그라미 = 70 위로 올라선 날, 노랑 동그라미 = 30 아래로 내려선 날. "
      + ymd(R[a].d) + " ~ " + ymd(R[E].d) + " (세로 0 ~ 100).", "uozkey");
  }
  function paint() {
    if (typeof books === "undefined" || typeof state === "undefined") return;
    const after = ["chartTrx", "chartChp", "chartVtx", "chartDch", "chartSpt", "chartHak", "chartIch", "chartRoc", "chartObv", "chartCmf", "chartKlt", "chartAro", "chartCcz", "chartSkz", "chartPsr", "chartMfz", "chartRsz", "chartWky", "chartDrg", "chartVrl", "chartRsl", "chartBst", "chartDd"].map(i => document.getElementById(i)).find(x => x && x.parentNode); if (!after) return;
    const box = document.getElementById("chartUoz") || make(); if (after.nextElementSibling !== box) after.after(box);
    const sym = state.sym, b = sym ? books[sym] : null; if (!b || !b.rows) { box.hidden = true; box.textContent = ""; return; }
    const T = uozTable(b.rows, span); box.hidden = false; box.textContent = ""; add(box, "b", "얼티밋 오실레이터가 70 · 30 을 넘은 날 뒤 · " + sym);
    if (!T.ok) { add(box, "p", "기록이 모자랍니다", "uozbig"); add(box, "p", "고가 · 저가 · 종가가 있는 저장 일봉이 " + T.n + "일뿐이라 얼티밋 오실레이터를 아직 셀 수 없습니다(" + T.need + "일 이상일 때 셉니다 — 가장 긴 창이 28일이고 앞 종가가 필요하기 때문).", "cddw"); return; }
    const R = T.R, E = R.length - 1;
    const big = add(box, "p", "UO(7 · 14 · 28) " + v1(T.v) + " — ", "uozbig"); add(big, "span", where(T.zone)); add(big, "span", " " + T.run + "거래일째");
    add(box, "p", ymd(R[E].d) + " — 얼티밋 오실레이터 " + v1(T.v) + (T.prev != null ? "(전날 " + v1(T.prev) + ")" : "") + ". "
      + "7일 · 14일 · 28일 동안 종가가 그날 범위(앞 종가 포함)의 어디쯤에서 끝났는지를 짧은 창에 더 무게(4 : 2 : 1)를 두어 섞은 0 ~ 100 값입니다. 70 위면 최근 종가가 범위 위쪽에 몰렸다는 뜻, 30 아래면 아래쪽에 몰렸다는 뜻입니다. 지난 일봉으로 센 것일 뿐 앞으로의 움직임이 아닙니다.");
    pic(box, T);
    const nU = T.up.idx.length, nD = T.down.idx.length;
    add(box, "p", (span && T.total === span ? "최근 1년" : span ? "저장된 기록 전체(1년보다 짧음)" : "저장된 전체") + "(" + ymd(R[T.from].d) + " ~ " + ymd(R[E].d) + ", " + T.total + "거래일) 동안 70 위 " + T.inUp + "일 · 30~70 사이 " + T.inMid + "일 · 30 아래 " + T.inDn + "일, "
      + "70 위로 올라선 날 " + nU + "번 · 30 아래로 내려선 날 " + nD + "번.");
    const w = add(box, "div", null, "uozsegs"); segOf(w, "센 기간", UOZ_SPANS, span, "uozn"); segOf(w, "넘은 쪽", SIDES, side, "uozs");
    const Z = T[side], lab = side === "up" ? "70 위로 올라선 날" : "30 아래로 내려선 날";
    if (!Z.idx.length) add(box, "p", "이 기간에는 " + lab + "이 없었습니다. 견줄 기록이 없어 아래에는 모든 날의 움직임만 적습니다.", "cddw");
    else add(box, "p", "가장 최근 " + lab + ": " + ymd(R[Z.last].d) + (Z.since ? " — 그 뒤 " + Z.since + "거래일 동안 " + pct(Z.after) + "(" + ymd(R[E].d) + " 종가까지)." : " — 마지막 거래일입니다."), "cddn");
    const t = add(box, "table"); t.setAttribute("aria-label", lab + "과 모든 날의 며칠 뒤 등락 · 움직인 폭");
    const hr = add(add(t, "thead"), "tr"); [["뒤", ""], [side === "up" ? "70 위 선 날" : "30 아래 선 날", "가운데 · 폭"], ["오른 비율", "겹침 없이"], ["모든 날", "가운데 · 폭"]].forEach(([a, c]) => { const th = add(hr, "th", a); th.scope = "col"; if (c) add(th, "small", c); });
    const tb = add(t, "tbody");
    Z.hs.forEach((x, j) => {
      const tr = add(tb, "tr"), th = add(tr, "th", x.h + "거래일"); th.scope = "row"; add(th, "small", x.sp.n + "번" + (x.wait ? " · 대기 " + x.wait : ""));
      const a = add(tr, "td", pct(x.sp.med), "num uozm " + tone(x.sp.med)); add(a, "small", x.sp.n ? "폭 " + apc(x.sp.amed) : "기록 없음");
      const r = add(tr, "td", per(x.sp.ratio), "num"); add(r, "small", !x.sp.n ? "" : x.apart.n < UOZ_NMIN ? "표본 부족(" + x.apart.n + "번)" : per(x.apart.ratio) + " (" + per(x.ci[0]) + "~" + per(x.ci[1]) + ")");
      const base = T.base[j], c = add(tr, "td", pct(base.med), "num " + tone(base.med)); add(c, "small", "폭 " + apc(base.amed) + " · 오른 " + per(base.ratio));
    });
    const few = Z.hs.filter(x => x.sp.n && x.apart.n < UOZ_NMIN);
    if (few.length) add(box, "p", few.map(x => x.h + "거래일").join("·") + "은 서로 겹치지 않는 날이 " + UOZ_NMIN + "번이 안 돼 구간을 계산하지 않았습니다(표본 부족). 이 표만으로 높다·낮다를 말하기 어렵습니다.", "cddw");
    const ok = Z.hs.filter(x => x.ci && x.ci[0] <= 0.5 && x.ci[1] >= 0.5);
    if (ok.length) add(box, "p", ok.map(x => x.h + "거래일").join("·") + "은 겹침 없이 센 오른 비율의 95% 구간에 50% 가 들어 있어 반반과 구별되지 않습니다.", "cddw");
    if (Z.idx.length) {
      const dt = add(box, "details"); add(dt, "summary", "최근 " + lab + " (" + Math.min(UOZ_LIST, Z.idx.length) + "번)");
      const t2 = add(dt, "table"); t2.setAttribute("aria-label", "최근 " + lab);
      const h2 = add(add(t2, "thead"), "tr"); [["날", ""], ["UO", "그날"], ["5일 뒤", ""], ["20일 뒤", ""]].forEach(([a, c]) => { const th = add(h2, "th", a); th.scope = "col"; if (c) add(th, "small", c); });
      const tb2 = add(t2, "tbody");
      Z.idx.slice(-UOZ_LIST).reverse().forEach(i => { const tr = add(tb2, "tr"), th = add(tr, "th", ymd(R[i].d), "num"); th.scope = "row";
        const cc = add(tr, "td", v1(T.L[i]), "num"); add(cc, "small", "종가 " + (R[i].c >= 100 ? R[i].c.toFixed(2) : R[i].c.toFixed(3)));
        [5, 20].forEach(h => { const f = i + h < R.length ? (R[i + h].c / R[i].c - 1) * 100 : null; add(tr, "td", f == null ? "아직" : pct(f), "num " + tone(f)); }); });
    }
    const list = typeof stripOrder === "function" ? stripOrder().filter(s => books[s] && books[s].rows) : [];
    if (list.length > 1) {
      const dl = add(box, "details"); add(dl, "summary", "관심종목을 같은 기간으로 세면 (" + list.length + "종목)");
      const t3 = add(dl, "table"); t3.setAttribute("aria-label", "관심종목마다 지금 얼티밋 오실레이터와 70 · 30 을 넘은 횟수");
      const h3 = add(add(t3, "thead"), "tr"); [["종목", "거래일"], ["지금", "값"], ["자리", "며칠째"], ["넘은 날", "70↑ · 30↓"]].forEach(([a, c]) => { const th = add(h3, "th", a); th.scope = "col"; if (c) add(th, "small", c); });
      const tb3 = add(t3, "tbody"); let diff = false;
      list.forEach(s => { const Q = s === sym ? T : uozTable(books[s].rows, span), tr = add(tb3, "tr"), th = add(tr, "th", s); th.scope = "row"; if (s === sym) tr.dataset.on = "1";
        if (!Q.ok) { add(th, "small", (Q.n != null ? Q.n : Q.R.length) + "일"); add(tr, "td", "기록 부족", "").colSpan = 3; diff = true; return; }
        if (Q.total !== T.total) diff = true; add(th, "small", Q.total + "일");
        add(tr, "td", v1(Q.v), "num");
        const z = add(tr, "td", where(Q.zone), "num"); add(z, "small", Q.run + "일째");
        const k = add(tr, "td", Q.up.idx.length + " · " + Q.down.idx.length, "num"); const lastI = Math.max(Q.up.last == null ? -1 : Q.up.last, Q.down.last == null ? -1 : Q.down.last);
        if (lastI >= 0) add(k, "small", "최근 " + (lastI === Q.up.last ? "70↑" : "30↓") + " " + ymd(Q.R[lastI].d)); });
      add(dl, "p", "관심종목 목록 순서 그대로이며 순위가 아닙니다." + (diff ? " 거래일 수가 다른 종목은 기록이 짧아 지나온 시기가 다릅니다." : ""));
    }
    add(box, "small", "얼티밋 오실레이터(래리 윌리엄스, 트레이딩뷰 기본값 7 · 14 · 28): 날마다 BP = 종가 − min(저가, 앞 종가), TR = max(고가, 앞 종가) − min(저가, 앞 종가)를 구해 "
      + "창마다 BP 합 ÷ TR 합을 내고 100 × (4 × 7일 값 + 2 × 14일 값 + 28일 값) ÷ 7 로 섞습니다. 합만 쓰므로 같은 일봉이면 트레이딩뷰와 같은 값입니다. "
      + "70 위로 올라선 날 = 그날 70 보다 크고 전날은 70 이하이던 날, 30 아래로 내려선 날 = 그날 30 보다 작고 전날은 30 이상이던 날(70 · 30 은 관습 선으로, 결과를 보고 정한 값이 아님). 값은 그날까지의 일봉만으로 셉니다. "
      + "RSI 칸 · 스토캐스틱 칸 · CCI 칸 · MFI 칸과 생각이 비슷하고 같은 가격 기록에서 나와 서로 겹치므로 따로 센 근거가 아닙니다. 지표를 만든 사람이 쓴 '엇갈림(다이버전스)' 규칙은 세지 않았습니다. "
      + "N거래일 뒤 = 그날 종가에서 N거래일 뒤 종가까지의 등락, 모든 날 = 센 기간의 모든 날에서 같은 N거래일 뒤 등락(견줄 기준). \"오른 비율\" 아래 작은 글씨 = 서로 N거래일 이상 떨어진 날만 남겨 센 비율과 95% 윌슨 구간(" + UOZ_NMIN + "번 이상일 때만). 대기 = 아직 N거래일이 안 지난 날. "
      + "저장된 확정 일봉(분할 조정, 배당 미반영) " + R[0].d + " ~ " + R[E].d + " 기준이며 1년 = 최근 252거래일. 지난 기록을 센 것일 뿐 앞으로의 방향이나 확률이 아니며, 매수·매도 추천이 아닙니다.");
  }
  window.paintChartUoz = paint;
  if (typeof window.paintChartMon === "function") { const prev = window.paintChartMon; window.paintChartMon = function () { try { prev(); } finally { try { paint(); } catch (e) { /* 이 칸이 실패해도 차트는 그대로 */ } } }; }
})();
