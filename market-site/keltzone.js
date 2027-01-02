// keltzone.js — 차트 탭 "켈트너 채널 밖으로 나간 날 뒤 움직임" 칸 (2027-01-02 09:10 개발 작업, 후보 1·3 분석 기능의 새 지표).
// 켈트너 채널(관습값 20 · 10 · 2): 가운데 선 = 종가 20일 지수이동평균(EMA, 첫 값 = 처음 20일 단순 평균),
//   위 · 아래 선 = 가운데 선 ± 2 × ATR 10(와일더 — indicators.js atrOf 와 같은 셈: TR = max(고가−저가, |고가−전일 종가|, |저가−전일 종가|)).
// "종가가 위 선을 밑에서 위로 넘은 날"(전날 종가 ≤ 전날 위 선, 그날 종가 > 그날 위 선)과
// "종가가 아래 선을 위에서 아래로 뚫은 날"(전날 종가 ≥ 전날 아래 선, 그날 종가 < 그날 아래 선)을 찾아,
//   그날 종가에서 5·10·20거래일 뒤 종가까지 몇 % 움직였는지를 같은 기간 "모든 날"의 같은 거래일 수 뒤 움직임과 나란히 견준다(aroonzone.js · ccizone.js 와 같은 틀).
// 볼린저 밴드(bandzone.js)는 표준편차, 켈트너는 ATR(하루 폭)로 선 폭을 정한다 — 둘은 같은 가격 기록에서 나와 서로 겹친다(고정 규칙 8), 따로 센 근거로 보지 않는다.
// 20 · 10 · 2 는 관습값으로 고정(결과를 보고 바꾸지 않는다, 고정 규칙 7-9). 날짜 i 의 선은 i 일까지의 일봉만으로 셈한다(node 누출 테스트, 고정 규칙 7-1).
// 서로 N거래일 이상 떨어진 날만 남긴 "겹침 없이" 비율에만 95% 윌슨 구간을 붙이고, 10번 미만이면 "표본 부족"(고정 규칙 7-4·7-5).
// 지난 기록을 센 것일 뿐 — 신호·확률·예측·점수·순위·매수·매도 판단을 만들지 않는다. 커넥터·db 는 부르지 않는다(고른 기간·쪽만 localStorage "chart-klt"). 글자는 textContent 로만 넣는다.
// aroonzone.js 다음에 불러온다(#chartAro 바로 뒤에 놓음). kltRows·kltLines·kltDays·kltFwd·kltApart·kltWilson·kltMed·kltSum·kltZone·kltTable 은 node 로 테스트할 수 있다.
const KLT_E = 20, KLT_A = 10, KLT_K = 2, KLT_HS = [5, 10, 20], KLT_SPANS = [["1년", 252], ["전체", 0]], KLT_NMIN = 10, KLT_LIST = 6;   // 관습값 · 표시용 값
// 확정 일봉 중 고가 · 저가 · 종가가 모두 있는 날만(오래된 날이 앞)
const kltRows = rows => (Array.isArray(rows) ? rows : []).filter(x => x && !x.live && typeof x.d === "string" && isFinite(x.c) && x.c > 0 && isFinite(x.h) && isFinite(x.l) && x.h > 0 && x.l > 0 && x.h >= x.l);
// 날마다 { mid, up, dn, atr } (값이 아직 없으면 null)
function kltLines(R, e, a, k) {
  const E = e || KLT_E, N = a || KLT_A, K = k == null ? KLT_K : k, n = R.length, mid = Array(n).fill(null), atr = Array(n).fill(null), up = Array(n).fill(null), dn = Array(n).fill(null);
  if (n >= E) { let s = 0; for (let i = 0; i < E; i++) s += R[i].c; let m = s / E; mid[E - 1] = m; const al = 2 / (E + 1); for (let i = E; i < n; i++) { m = R[i].c * al + m * (1 - al); mid[i] = m; } }
  if (n >= N + 1) { const tr = i => Math.max(R[i].h - R[i].l, Math.abs(R[i].h - R[i - 1].c), Math.abs(R[i].l - R[i - 1].c)); let s = 0; for (let i = 1; i <= N; i++) s += tr(i); let v = s / N; atr[N] = v; for (let i = N + 1; i < n; i++) { v = (v * (N - 1) + tr(i)) / N; atr[i] = v; } }
  for (let i = 0; i < n; i++) if (mid[i] != null && atr[i] != null) { up[i] = mid[i] + K * atr[i]; dn[i] = mid[i] - K * atr[i]; }
  return { mid, atr, up, dn };
}
// side "up" = 종가가 위 선을 밑에서 위로 넘은 날, "down" = 종가가 아래 선을 위에서 아래로 뚫은 날
function kltDays(R, B, side, from) { const out = []; for (let i = Math.max(1, from || 0); i < R.length; i++) { const pu = B.up[i - 1], pd = B.dn[i - 1], u = B.up[i], d = B.dn[i]; if (pu == null || u == null) continue;
  if (side === "up" ? R[i - 1].c <= pu && R[i].c > u : R[i - 1].c >= pd && R[i].c < d) out.push(i); } return out; }
function kltFwd(R, idx, h) { return idx.filter(i => i + h < R.length).map(i => (R[i + h].c / R[i].c - 1) * 100); }
function kltApart(idx, h) { const out = []; idx.forEach(i => { if (!out.length || i - out[out.length - 1] >= h) out.push(i); }); return out; }
function kltWilson(k, n, z) {
  if (!n) return null; const Z = z || 1.96, p = k / n, d = 1 + Z * Z / n, c = (p + Z * Z / (2 * n)) / d, w = Z * Math.sqrt(p * (1 - p) / n + Z * Z / (4 * n * n)) / d;
  return [Math.max(0, c - w), Math.min(1, c + w)];
}
const kltMed = a => { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
function kltSum(a) { const n = a.length, up = a.filter(v => v > 0).length; return { n, up, ratio: n ? up / n : null, med: kltMed(a), mean: n ? a.reduce((s, v) => s + v, 0) / n : null }; }
// 종가 자리: "above" 위 선 위 · "below" 아래 선 밑 · "in" 안
const kltZone = (c, u, d) => (u == null || d == null ? "" : c > u ? "above" : c < d ? "below" : "in");
// 한 종목 · 기간 한 벌. span = 최근 거래일 수(0 = 전부)
function kltTable(rows, span) {
  const R = kltRows(rows), warm = Math.max(KLT_E - 1, KLT_A), need = warm + 2; if (R.length < need) return { ok: false, R, n: R.length, need };
  const B = kltLines(R), L = R.length - 1, from = span ? Math.max(warm, R.length - span) : warm;
  const all = []; for (let i = from; i <= L; i++) all.push(i);
  const zOf = i => kltZone(R[i].c, B.up[i], B.dn[i]), zn = zOf(L); let run = 0; for (let i = L; i >= 0 && B.up[i] != null && zOf(i) === zn; i--) run++;
  const abDays = all.filter(i => zOf(i) === "above").length, beDays = all.filter(i => zOf(i) === "below").length, side = s => {
    const idx = kltDays(R, B, s, from), last = idx.length ? idx[idx.length - 1] : null;
    return { idx, last, since: last == null ? null : L - last, after: last == null || last === L ? null : (R[L].c / R[last].c - 1) * 100,
      hs: KLT_HS.map(h => { const ap = kltApart(idx.filter(i => i + h < R.length), h), as = kltSum(kltFwd(R, ap, h));
        return { h, sp: kltSum(kltFwd(R, idx, h)), apart: as, ci: as.n >= KLT_NMIN ? kltWilson(as.up, as.n) : null, wait: idx.filter(i => i + h >= R.length).length }; }) };
  };
  const c = R[L].c, u = B.up[L], d = B.dn[L];
  return { ok: true, R, B, from, total: all.length, c, u, d, mid: B.mid[L], atr: B.atr[L], pos: u > d ? (c - d) / (u - d) * 100 : null, toUp: (u / c - 1) * 100, toDn: (d / c - 1) * 100,
    zone: zn, run, abDays, beDays, up: side("up"), down: side("down"), base: KLT_HS.map(h => kltSum(kltFwd(R, all, h))) };
}
if (typeof module !== "undefined") module.exports = { KLT_E, KLT_A, KLT_K, KLT_HS, KLT_NMIN, kltRows, kltLines, kltDays, kltFwd, kltApart, kltWilson, kltMed, kltSum, kltZone, kltTable };

if (typeof document !== "undefined" && typeof window !== "undefined") (function () {
  const KEY = "chart-klt"; let span = 252, side = "up";
  try { const t = localStorage.getItem(KEY), v = /^\d+\|(up|down)$/.test(t || "") ? t.split("|") : []; if (KLT_SPANS.some(x => String(x[1]) === v[0])) span = +v[0]; if (v[1]) side = v[1]; } catch (e) { /* 기본 1년 · 위로 넘은 날 */ }
  const pct = v => (v == null ? "–" : (Math.abs(v) < 0.05 ? "" : v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(1) + "%");
  const tone = v => (v == null || Math.abs(v) < 0.05 ? "" : v > 0 ? "up" : "down"), ymd = d => d.slice(2).replace(/-/g, "/"), per = r => (r == null ? "–" : Math.round(r * 100) + "%");
  const money = v => (v == null ? "–" : v >= 100 ? v.toFixed(2) : v >= 1 ? v.toFixed(3) : v.toPrecision(3));
  const add = (to, tag, text, c) => { const x = document.createElement(tag); if (c) x.className = c; if (text != null) x.textContent = text; to.appendChild(x); return x; };
  const SIDES = [["위 선을 넘은 날", "up"], ["아래 선을 뚫은 날", "down"]];
  const zoneName = z => (z === "above" ? "종가가 위 선 위" : z === "below" ? "종가가 아래 선 밑" : "종가가 채널 안");
  const zoneShort = z => (z === "above" ? "위 선 위" : z === "below" ? "아래 선 밑" : "안");
  function make() {
    const st = document.createElement("style"), B = "#chartKlt";
    st.textContent = B + "{align-items:stretch}" + B + " .kltbig{font-size:15px;color:var(--ink);font-weight:500}" + B + " .kltsegs{display:flex;flex-wrap:wrap;gap:8px}" + B + " .seg{align-self:flex-start;background:var(--bg);flex-wrap:wrap}" + B + " .seg button{min-height:40px;padding:6px 12px}"
      + B + " svg.kltpic{width:100%;height:auto;display:block;margin:6px 0 2px}" + B + " .kltkey{font-size:11px;color:var(--muted)}"
      + B + " table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:12.5px;margin:4px 0}" + B + " th," + B + " td{padding:7px 2px;text-align:right;border-bottom:1px solid var(--line);font-weight:500;vertical-align:top;overflow-wrap:anywhere}"
      + B + " thead th{font-size:11.5px;color:var(--soft)}" + B + " th:first-child{text-align:left;width:22%}" + B + " td small," + B + " th small{display:block;font-family:var(--body);font-size:10.5px;font-weight:400;color:var(--muted);line-height:1.35}" + B + " td.kltm{font-weight:600}"
      + B + " tr[data-on] th{color:var(--ink);font-weight:700}" + B + " details summary{min-height:40px;display:flex;align-items:center;cursor:pointer;color:var(--soft)}" + B + " details summary::before{content:\"▸\";margin-right:6px}" + B + " details[open] summary::before{content:\"▾\"}";
    document.head.appendChild(st);
    const box = document.createElement("section"); box.id = "chartKlt"; box.className = "cdd"; box.setAttribute("aria-label", "켈트너 채널 밖으로 나간 날 뒤 움직임");
    box.addEventListener("click", e => {
      const n = e.target.closest("button[data-kltn]"), s = e.target.closest("button[data-klts]"); if (!n && !s) return;
      if (n) span = +n.dataset.kltn; else side = s.dataset.klts;
      try { localStorage.setItem(KEY, span + "|" + side); } catch (x) { /* 기억만 못 함 */ }
      paint(); const f = box.querySelector(n ? '[data-kltn="' + span + '"]' : '[data-klts="' + side + '"]'); if (f) f.focus({ preventScroll: true });
    });
    return box;
  }
  const segOf = (to, label, list, cur, key) => { const g = add(to, "div", null, "seg"); g.setAttribute("role", "group"); g.setAttribute("aria-label", label);
    list.forEach(([t, v]) => { const x = add(g, "button", t); x.type = "button"; x.dataset[key] = String(v); x.setAttribute("aria-pressed", String(v === cur)); }); };
  // 최근 60거래일 종가 선 + 위 · 가운데 · 아래 선 작은 그림(세로는 그 60일 범위)
  function pic(to, T) {
    const B = T.B, R = T.R, L = R.length - 1, a = Math.max(0, L - 59), W = 340, H = 120, NS = "http://www.w3.org/2000/svg";
    let lo = Infinity, hi = -Infinity; for (let i = a; i <= L; i++) [R[i].c, B.up[i], B.dn[i]].forEach(v => { if (v != null) { if (v < lo) lo = v; if (v > hi) hi = v; } });
    if (!(hi > lo)) { hi = lo + 1; }
    const x = i => 4 + (i - a) / Math.max(1, L - a) * (W - 12), y = v => 6 + (hi - v) / (hi - lo) * (H - 12);
    const svg = document.createElementNS(NS, "svg"); svg.setAttribute("viewBox", "0 0 " + W + " " + H); svg.setAttribute("class", "kltpic"); svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", "최근 " + (L - a + 1) + "거래일 종가와 켈트너 채널 위 · 가운데 · 아래 선"); to.appendChild(svg);
    const line = (arr, col, w, dash) => { let pts = ""; for (let i = a; i <= L; i++) if (arr[i] != null) pts += x(i).toFixed(1) + "," + y(arr[i]).toFixed(1) + " ";
      if (!pts) return; const pl = document.createElementNS(NS, "polyline"); pl.setAttribute("points", pts.trim()); pl.setAttribute("fill", "none"); pl.setAttribute("stroke", col); pl.setAttribute("stroke-width", w); if (dash) pl.setAttribute("stroke-dasharray", dash); svg.appendChild(pl); };
    line(B.up, "var(--muted)", "1.2", "4 3"); line(B.dn, "var(--muted)", "1.2", "4 3"); line(B.mid, "var(--muted)", "1", "1 3"); line(R.map(r => r.c), "var(--ink)", "1.6", "");
    [["up", "var(--up, #2e9e6a)"], ["down", "var(--down, #d9534f)"]].forEach(([s, col]) => T[s].idx.filter(i => i >= a).forEach(i => { const c = document.createElementNS(NS, "circle");
      c.setAttribute("cx", x(i).toFixed(1)); c.setAttribute("cy", y(R[i].c).toFixed(1)); c.setAttribute("r", "3.5"); c.setAttribute("fill", "none"); c.setAttribute("stroke", col); c.setAttribute("stroke-width", "2"); svg.appendChild(c); }));
    add(to, "p", "진한 실선 = 종가 · 끊은 선 = 위 · 아래 선 · 점선 = 가운데 선(20일 EMA). 초록 동그라미 = 위 선을 넘은 날, 빨강 동그라미 = 아래 선을 뚫은 날. " + ymd(R[a].d) + " ~ " + ymd(R[L].d) + " (세로 " + money(lo) + " ~ " + money(hi) + ").", "kltkey");
  }
  function paint() {
    if (typeof books === "undefined" || typeof state === "undefined") return;
    const after = ["chartAro", "chartCcz", "chartSkz", "chartPsr", "chartMfz", "chartRsz", "chartWky", "chartDrg", "chartVrl", "chartRsl", "chartBst", "chartDd"].map(i => document.getElementById(i)).find(x => x && x.parentNode); if (!after) return;
    const box = document.getElementById("chartKlt") || make(); if (after.nextElementSibling !== box) after.after(box);
    const sym = state.sym, b = sym ? books[sym] : null; if (!b || !b.rows) { box.hidden = true; box.textContent = ""; return; }
    const T = kltTable(b.rows, span); box.hidden = false; box.textContent = ""; add(box, "b", "켈트너 채널 밖으로 나간 날 뒤 · " + sym);
    if (!T.ok) { add(box, "p", "기록이 모자랍니다", "kltbig"); add(box, "p", "고가 · 저가 · 종가가 모두 있는 저장 일봉이 " + T.n + "일뿐이라 켈트너 채널을 아직 셀 수 없습니다(" + T.need + "일 이상일 때 셉니다).", "cddw"); return; }
    const R = T.R, L = R.length - 1, big = add(box, "p", zoneName(T.zone) + " · ", "kltbig"); add(big, "span", T.run + "거래일째", "num");
    add(box, "p", ymd(R[L].d) + " 종가 " + money(T.c) + " · 위 선 " + money(T.u) + "(" + pct(T.toUp) + ") · 가운데 " + money(T.mid) + " · 아래 선 " + money(T.d) + "(" + pct(T.toDn) + ") · 채널 안 자리 " + (T.pos == null ? "–" : Math.round(T.pos) + "%") + "(0% = 아래 선, 100% = 위 선). "
      + "가운데 선은 종가 " + KLT_E + "일 지수이동평균, 위 · 아래 선은 거기에 하루 평균 폭(ATR " + KLT_A + " = " + money(T.atr) + ")의 " + KLT_K + "배를 더하고 뺀 값입니다.");
    pic(box, T);
    const nU = T.up.idx.length, nD = T.down.idx.length;
    add(box, "p", (span && T.total === span ? "최근 1년" : span ? "저장된 기록 전체(1년보다 짧음)" : "저장된 전체") + "(" + ymd(R[T.from].d) + " ~ " + ymd(R[L].d) + ", " + T.total + "거래일) 동안 종가가 위 선 위였던 날 " + T.abDays + "일 · 아래 선 밑이었던 날 " + T.beDays + "일, "
      + "위 선을 넘은 날 " + nU + "번 · 아래 선을 뚫은 날 " + nD + "번.");
    const w = add(box, "div", null, "kltsegs"); segOf(w, "센 기간", KLT_SPANS, span, "kltn"); segOf(w, "나간 쪽", SIDES, side, "klts");
    const Z = T[side], lab = side === "up" ? "종가가 위 선을 밑에서 위로 넘은 날" : "종가가 아래 선을 위에서 아래로 뚫은 날";
    if (!Z.idx.length) add(box, "p", "이 기간에는 " + lab + "이 없었습니다. 견줄 기록이 없어 아래에는 모든 날의 움직임만 적습니다.", "cddw");
    else add(box, "p", "가장 최근 " + lab + ": " + ymd(R[Z.last].d) + (Z.since ? " — 그 뒤 " + Z.since + "거래일 동안 " + pct(Z.after) + "(" + ymd(R[L].d) + " 종가까지)." : " — 마지막 거래일입니다."), "cddn");
    const t = add(box, "table"); t.setAttribute("aria-label", lab + "과 모든 날의 며칠 뒤 등락");
    const hr = add(add(t, "thead"), "tr"); [["뒤", ""], [side === "up" ? "위 선 넘은 날" : "아래 선 뚫은 날", "가운데 값"], ["오른 비율", "겹침 없이"], ["모든 날", "가운데 · 오른"]].forEach(([a, c]) => { const th = add(hr, "th", a); th.scope = "col"; if (c) add(th, "small", c); });
    const tb = add(t, "tbody");
    Z.hs.forEach((x, j) => {
      const tr = add(tb, "tr"), th = add(tr, "th", x.h + "거래일"); th.scope = "row"; add(th, "small", x.sp.n + "번" + (x.wait ? " · 대기 " + x.wait : ""));
      const a = add(tr, "td", pct(x.sp.med), "num kltm " + tone(x.sp.med)); add(a, "small", x.sp.n ? "평균 " + pct(x.sp.mean) : "기록 없음");
      const r = add(tr, "td", per(x.sp.ratio), "num"); add(r, "small", !x.sp.n ? "" : x.apart.n < KLT_NMIN ? "표본 부족(" + x.apart.n + "번)" : per(x.apart.ratio) + " (" + per(x.ci[0]) + "~" + per(x.ci[1]) + ")");
      const base = T.base[j], c = add(tr, "td", pct(base.med), "num " + tone(base.med)); add(c, "small", "오른 " + per(base.ratio) + " · " + base.n + "번");
    });
    const few = Z.hs.filter(x => x.sp.n && x.apart.n < KLT_NMIN);
    if (few.length) add(box, "p", few.map(x => x.h + "거래일").join("·") + "은 서로 겹치지 않는 날이 " + KLT_NMIN + "번이 안 돼 구간을 계산하지 않았습니다(표본 부족). 이 표만으로 높다·낮다를 말하기 어렵습니다.", "cddw");
    if (Z.idx.length) {
      const dt = add(box, "details"); add(dt, "summary", "최근 " + lab + " (" + Math.min(KLT_LIST, Z.idx.length) + "번)");
      const t2 = add(dt, "table"); t2.setAttribute("aria-label", "최근 " + lab);
      const h2 = add(add(t2, "thead"), "tr"); [["날", side === "up" ? "그날 위 선" : "그날 아래 선"], ["그날 종가", ""], ["5일 뒤", ""], ["20일 뒤", ""]].forEach(([a, c]) => { const th = add(h2, "th", a); th.scope = "col"; if (c) add(th, "small", c); });
      const tb2 = add(t2, "tbody");
      Z.idx.slice(-KLT_LIST).reverse().forEach(i => { const tr = add(tb2, "tr"), th = add(tr, "th", ymd(R[i].d), "num"); th.scope = "row"; add(th, "small", money(side === "up" ? T.B.up[i] : T.B.dn[i]));
        add(tr, "td", money(R[i].c), "num"); [5, 20].forEach(h => { const f = i + h < R.length ? (R[i + h].c / R[i].c - 1) * 100 : null; add(tr, "td", f == null ? "아직" : pct(f), "num " + tone(f)); }); });
    }
    const list = typeof stripOrder === "function" ? stripOrder().filter(s => books[s] && books[s].rows) : [];
    if (list.length > 1) {
      const dl = add(box, "details"); add(dl, "summary", "관심종목을 같은 기간으로 세면 (" + list.length + "종목)");
      const t3 = add(dl, "table"); t3.setAttribute("aria-label", "관심종목마다 지금 채널 안 자리와 나간 횟수");
      const h3 = add(add(t3, "thead"), "tr"); [["종목", "거래일"], ["지금 자리", "며칠째 · 채널 안 %"], ["위 선 넘은", "번"], ["아래 선 뚫은", "번"]].forEach(([a, c]) => { const th = add(h3, "th", a); th.scope = "col"; if (c) add(th, "small", c); });
      const tb3 = add(t3, "tbody"); let diff = false;
      list.forEach(s => { const Q = s === sym ? T : kltTable(books[s].rows, span), tr = add(tb3, "tr"), th = add(tr, "th", s); th.scope = "row"; if (s === sym) tr.dataset.on = "1";
        if (!Q.ok) { add(th, "small", Q.n + "일"); add(tr, "td", "기록 부족", "").colSpan = 3; diff = true; return; }
        if (Q.total !== T.total) diff = true; add(th, "small", Q.total + "일"); const v = add(tr, "td", zoneShort(Q.zone), "num"); add(v, "small", Q.run + "일째 · " + (Q.pos == null ? "–" : Math.round(Q.pos) + "%"));
        add(tr, "td", String(Q.up.idx.length), "num"); add(tr, "td", String(Q.down.idx.length), "num"); });
      add(dl, "p", "관심종목 목록 순서 그대로이며 순위가 아닙니다." + (diff ? " 거래일 수가 다른 종목은 기록이 짧아 지나온 시기가 다릅니다." : ""));
    }
    add(box, "small", "켈트너 채널(" + KLT_E + " · " + KLT_A + " · " + KLT_K + "): 가운데 선 = 종가 " + KLT_E + "일 지수이동평균(첫 값은 처음 " + KLT_E + "일 단순 평균), 위 · 아래 선 = 가운데 선 ± " + KLT_K + " × ATR " + KLT_A + "(와일더, 하루 폭 TR = 고가−저가 · |고가−전일 종가| · |저가−전일 종가| 가운데 큰 값). "
      + "위 선을 넘은 날 = 전날 종가 ≤ 전날 위 선이고 그날 종가 > 그날 위 선, 아래 선을 뚫은 날 = 전날 종가 ≥ 전날 아래 선이고 그날 종가 < 그날 아래 선. 그날의 선은 그날까지의 일봉만으로 셉니다. "
      + KLT_E + " · " + KLT_A + " · " + KLT_K + " 는 관습값으로 고정했으며 이 종목에 맞춰 고른 값이 아닙니다. 볼린저 밴드(표준편차로 폭을 정함)와 같은 가격 기록에서 나와 서로 겹치므로 따로 센 근거가 아닙니다. "
      + "N거래일 뒤 = 그날 종가에서 N거래일 뒤 종가까지의 등락, 모든 날 = 센 기간의 모든 날에서 같은 N거래일 뒤 등락(견줄 기준). \"오른 비율\" 아래 작은 글씨 = 서로 N거래일 이상 떨어진 날만 남겨 센 비율과 95% 윌슨 구간(" + KLT_NMIN + "번 이상일 때만). 대기 = 아직 N거래일이 안 지난 날. "
      + "저장된 확정 일봉(분할 조정, 배당 미반영) " + R[0].d + " ~ " + R[L].d + " 기준이며 1년 = 최근 252거래일. 지난 기록을 센 것일 뿐 앞으로의 방향이나 확률이 아니며, 매수·매도 추천이 아닙니다.");
  }
  window.paintChartKlt = paint;
  if (typeof window.paintChartMon === "function") { const prev = window.paintChartMon; window.paintChartMon = function () { try { prev(); } finally { try { paint(); } catch (e) { /* 이 칸이 실패해도 차트는 그대로 */ } } }; }
})();
