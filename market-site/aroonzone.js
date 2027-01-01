// aroonzone.js — 차트 탭 "아룬(Aroon) 선이 엇갈린 날 뒤 움직임" 칸 (2027-01-02 08:10 개발 작업, 후보 1·3 분석 기능의 새 지표).
// 아룬 25 의 "위 선(Aroon Up)"과 "아래 선(Aroon Down)"이
//   "위 선이 아래 선을 밑에서 위로 넘은 날"과 "위 선이 아래 선 밑으로 내려간 날"을 찾아,
//   그날 종가에서 5·10·20거래일 뒤 종가까지 몇 % 움직였는지를 같은 기간 "모든 날"의 같은 거래일 수 뒤 움직임과 나란히 견준다(ccizone.js · stochzone.js · sarzone.js 와 같은 틀).
// 셈(찬드, 관습): 그날을 포함한 최근 25 + 1 거래일 안에서
//   위 선 = (25 − 가장 높은 고가가 나온 뒤 지난 거래일 수) ÷ 25 × 100, 아래 선 = (25 − 가장 낮은 저가가 나온 뒤 지난 거래일 수) ÷ 25 × 100.
//   같은 값이 여러 번이면 가장 최근 날을 쓴다. 25 · 50 은 관습값으로 고정(결과를 보고 바꾸지 않는다, 고정 규칙 7-9).
// 날짜 i 의 아룬은 i 일까지의 고가 · 저가만으로 셈한다(뒤의 날을 쓰지 않음 — node 누출 테스트, 고정 규칙 7-1).
// 서로 N거래일 이상 떨어진 날만 남긴 "겹침 없이" 비율에만 95% 윌슨 구간을 붙이고, 10번 미만이면 "표본 부족"(고정 규칙 7-4·7-5).
// 아룬은 신고가 · 신저가 · ADX · 이동평균선과 같은 가격 기록에서 나와 서로 겹친다(고정 규칙 8) — 따로 센 근거로 보지 않는다.
// 지난 기록을 센 것일 뿐 — 신호·확률·예측·점수·순위·매수·매도 판단을 만들지 않는다. 커넥터·db 는 부르지 않는다(고른 기간·쪽만 localStorage "chart-aro"). 글자는 textContent 로만 넣는다.
// ccizone.js 다음에 불러온다(#chartCcz 바로 뒤에 놓음). aroRows·aroLines·aroDays·aroFwd·aroApart·aroWilson·aroMed·aroSum·aroZone·aroTable 은 node 로 테스트할 수 있다.
const ARO_N = 25, ARO_HS = [5, 10, 20], ARO_SPANS = [["1년", 252], ["전체", 0]], ARO_NMIN = 10, ARO_LIST = 6;   // 관습값 · 표시용 값
// 확정 일봉 중 고가 · 저가 · 종가가 모두 있는 날만(오래된 날이 앞)
const aroRows = rows => (Array.isArray(rows) ? rows : []).filter(x => x && !x.live && typeof x.d === "string" && isFinite(x.c) && x.c > 0 && isFinite(x.h) && isFinite(x.l) && x.h > 0 && x.l > 0 && x.h >= x.l);
// 날마다 { up, down } (값이 아직 없으면 null)
function aroLines(R, n) {
  const N = n || ARO_N, up = [], dn = [];
  for (let i = 0; i < R.length; i++) {
    if (i < N) { up.push(null); dn.push(null); continue; }
    let hi = i - N, lo = i - N;
    for (let k = i - N; k <= i; k++) { if (R[k].h >= R[hi].h) hi = k; if (R[k].l <= R[lo].l) lo = k; }
    up.push((N - (i - hi)) / N * 100); dn.push((N - (i - lo)) / N * 100);
  }
  return { up, dn };
}
// side "up" = 전날 위 선 ≤ 아래 선이고 그날 위 선 > 아래 선, "down" = 전날 위 선 ≥ 아래 선이고 그날 위 선 < 아래 선
function aroDays(A, side, from) { const out = []; for (let i = Math.max(1, from || 0); i < A.up.length; i++) { const a = A.up[i - 1], b = A.dn[i - 1], c = A.up[i], d = A.dn[i]; if (a == null || b == null || c == null || d == null) continue;
  if (side === "up" ? a <= b && c > d : a >= b && c < d) out.push(i); } return out; }
function aroFwd(R, idx, h) { return idx.filter(i => i + h < R.length).map(i => (R[i + h].c / R[i].c - 1) * 100); }
function aroApart(idx, h) { const out = []; idx.forEach(i => { if (!out.length || i - out[out.length - 1] >= h) out.push(i); }); return out; }
function aroWilson(k, n, z) {
  if (!n) return null; const Z = z || 1.96, p = k / n, d = 1 + Z * Z / n, c = (p + Z * Z / (2 * n)) / d, w = Z * Math.sqrt(p * (1 - p) / n + Z * Z / (4 * n * n)) / d;
  return [Math.max(0, c - w), Math.min(1, c + w)];
}
const aroMed = a => { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
function aroSum(a) { const n = a.length, up = a.filter(v => v > 0).length; return { n, up, ratio: n ? up / n : null, med: aroMed(a), mean: n ? a.reduce((s, v) => s + v, 0) / n : null }; }
const aroZone = (u, d) => (u == null || d == null ? "" : u > d ? "up" : u < d ? "down" : "same");
// 한 종목 · 기간 한 벌. span = 최근 거래일 수(0 = 전부)
function aroTable(rows, span) {
  const R = aroRows(rows), warm = ARO_N, need = warm + 2; if (R.length < need) return { ok: false, R, n: R.length, need };
  const A = aroLines(R), L = R.length - 1, from = span ? Math.max(warm, R.length - span) : warm;
  const all = []; for (let i = from; i <= L; i++) all.push(i);
  const zn = aroZone(A.up[L], A.dn[L]); let run = 0; for (let i = L; i >= 0 && A.up[i] != null && aroZone(A.up[i], A.dn[i]) === zn; i--) run++;
  const upDays = all.filter(i => A.up[i] > A.dn[i]).length, dnDays = all.filter(i => A.up[i] < A.dn[i]).length, side = s => {
    const idx = aroDays(A, s, from), last = idx.length ? idx[idx.length - 1] : null;
    return { idx, last, since: last == null ? null : L - last, after: last == null || last === L ? null : (R[L].c / R[last].c - 1) * 100,
      hs: ARO_HS.map(h => { const ap = aroApart(idx.filter(i => i + h < R.length), h), as = aroSum(aroFwd(R, ap, h));
        return { h, sp: aroSum(aroFwd(R, idx, h)), apart: as, ci: as.n >= ARO_NMIN ? aroWilson(as.up, as.n) : null, wait: idx.filter(i => i + h >= R.length).length }; }) };
  };
  return { ok: true, R, A, from, total: all.length, u: A.up[L], dn: A.dn[L], zone: zn, run, upDays, dnDays,
    up: side("up"), down: side("down"), base: ARO_HS.map(h => aroSum(aroFwd(R, all, h))) };
}
if (typeof module !== "undefined") module.exports = { ARO_N, ARO_HS, ARO_NMIN, aroRows, aroLines, aroDays, aroFwd, aroApart, aroWilson, aroMed, aroSum, aroZone, aroTable };

if (typeof document !== "undefined" && typeof window !== "undefined") (function () {
  const KEY = "chart-aro"; let span = 252, side = "up";
  try { const t = localStorage.getItem(KEY), v = /^\d+\|(up|down)$/.test(t || "") ? t.split("|") : []; if (ARO_SPANS.some(x => String(x[1]) === v[0])) span = +v[0]; if (v[1]) side = v[1]; } catch (e) { /* 기본 1년 · 위로 넘은 날 */ }
  const pct = v => (v == null ? "–" : (Math.abs(v) < 0.05 ? "" : v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(1) + "%");
  const num = v => (v == null ? "–" : v.toFixed(0));
  const tone = v => (v == null || Math.abs(v) < 0.05 ? "" : v > 0 ? "up" : "down"), ymd = d => d.slice(2).replace(/-/g, "/"), per = r => (r == null ? "–" : Math.round(r * 100) + "%");
  const money = v => (v >= 100 ? v.toFixed(2) : v >= 1 ? v.toFixed(3) : v.toPrecision(3));
  const add = (to, tag, text, c) => { const x = document.createElement(tag); if (c) x.className = c; if (text != null) x.textContent = text; to.appendChild(x); return x; };
  const SIDES = [["위 선이 위로 넘은 날", "up"], ["위 선이 아래로 내려간 날", "down"]];
  const zoneName = z => (z === "up" ? "위 선이 위(최근 고가가 더 가까움)" : z === "down" ? "아래 선이 위(최근 저가가 더 가까움)" : "두 선이 같음");
  function make() {
    const st = document.createElement("style"), B = "#chartAro";
    st.textContent = B + "{align-items:stretch}" + B + " .arobig{font-size:15px;color:var(--ink);font-weight:500}" + B + " .arosegs{display:flex;flex-wrap:wrap;gap:8px}" + B + " .seg{align-self:flex-start;background:var(--bg);flex-wrap:wrap}" + B + " .seg button{min-height:40px;padding:6px 12px}"
      + B + " svg.aropic{width:100%;height:auto;display:block;margin:6px 0 2px}" + B + " .arokey{font-size:11px;color:var(--muted)}"
      + B + " table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:12.5px;margin:4px 0}" + B + " th," + B + " td{padding:7px 2px;text-align:right;border-bottom:1px solid var(--line);font-weight:500;vertical-align:top;overflow-wrap:anywhere}"
      + B + " thead th{font-size:11.5px;color:var(--soft)}" + B + " th:first-child{text-align:left;width:22%}" + B + " td small," + B + " th small{display:block;font-family:var(--body);font-size:10.5px;font-weight:400;color:var(--muted);line-height:1.35}" + B + " td.arom{font-weight:600}"
      + B + " tr[data-on] th{color:var(--ink);font-weight:700}" + B + " details summary{min-height:40px;display:flex;align-items:center;cursor:pointer;color:var(--soft)}" + B + " details summary::before{content:\"▸\";margin-right:6px}" + B + " details[open] summary::before{content:\"▾\"}";
    document.head.appendChild(st);
    const box = document.createElement("section"); box.id = "chartAro"; box.className = "cdd"; box.setAttribute("aria-label", "아룬 위 선 · 아래 선이 엇갈린 날 뒤 움직임");
    box.addEventListener("click", e => {
      const n = e.target.closest("button[data-aron]"), s = e.target.closest("button[data-aros]"); if (!n && !s) return;
      if (n) span = +n.dataset.aron; else side = s.dataset.aros;
      try { localStorage.setItem(KEY, span + "|" + side); } catch (x) { /* 기억만 못 함 */ }
      paint(); const f = box.querySelector(n ? '[data-aron="' + span + '"]' : '[data-aros="' + side + '"]'); if (f) f.focus({ preventScroll: true });
    });
    return box;
  }
  const segOf = (to, label, list, cur, key) => { const g = add(to, "div", null, "seg"); g.setAttribute("role", "group"); g.setAttribute("aria-label", label);
    list.forEach(([t, v]) => { const x = add(g, "button", t); x.type = "button"; x.dataset[key] = String(v); x.setAttribute("aria-pressed", String(v === cur)); }); };
  // 최근 60거래일 위 선 · 아래 선 + 50 점선 작은 그림(세로 0~100 고정)
  function pic(to, T) {
    const A = T.A, R = T.R, L = R.length - 1, a = Math.max(0, L - 59), W = 340, H = 110, NS = "http://www.w3.org/2000/svg";
    const x = i => 4 + (i - a) / Math.max(1, L - a) * (W - 34), y = v => 6 + (100 - v) / 100 * (H - 12);
    const svg = document.createElementNS(NS, "svg"); svg.setAttribute("viewBox", "0 0 " + W + " " + H); svg.setAttribute("class", "aropic"); svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", "최근 " + (L - a + 1) + "거래일 아룬 " + ARO_N + " 위 선 · 아래 선"); to.appendChild(svg);
    [[100, "1 3"], [50, "4 4"], [0, "1 3"]].forEach(([v, dash]) => { const ln = document.createElementNS(NS, "line"); ln.setAttribute("x1", "4"); ln.setAttribute("x2", String(W - 30)); ln.setAttribute("y1", y(v).toFixed(1)); ln.setAttribute("y2", y(v).toFixed(1));
      ln.setAttribute("stroke", "var(--muted)"); ln.setAttribute("stroke-dasharray", dash); ln.setAttribute("stroke-width", "1"); svg.appendChild(ln);
      const tx = document.createElementNS(NS, "text"); tx.setAttribute("x", String(W - 27)); tx.setAttribute("y", (y(v) + 4).toFixed(1)); tx.setAttribute("font-size", "11"); tx.setAttribute("fill", "var(--muted)"); tx.textContent = String(v); svg.appendChild(tx); });
    [["up", "var(--up, #2e9e6a)", ""], ["dn", "var(--down, #d9534f)", "5 3"]].forEach(([k, col, dash]) => { let pts = ""; for (let i = a; i <= L; i++) if (A[k][i] != null) pts += x(i).toFixed(1) + "," + y(A[k][i]).toFixed(1) + " ";
      if (!pts) return; const pl = document.createElementNS(NS, "polyline"); pl.setAttribute("points", pts.trim()); pl.setAttribute("fill", "none"); pl.setAttribute("stroke", col); pl.setAttribute("stroke-width", "1.6"); if (dash) pl.setAttribute("stroke-dasharray", dash); svg.appendChild(pl); });
    [["up", "var(--up, #2e9e6a)"], ["down", "var(--down, #d9534f)"]].forEach(([s, col]) => T[s].idx.filter(i => i >= a).forEach(i => { const c = document.createElementNS(NS, "circle");
      c.setAttribute("cx", x(i).toFixed(1)); c.setAttribute("cy", y((A.up[i] + A.dn[i]) / 2).toFixed(1)); c.setAttribute("r", "3.5"); c.setAttribute("fill", "none"); c.setAttribute("stroke", col); c.setAttribute("stroke-width", "2"); svg.appendChild(c); }));
    add(to, "p", "초록 실선 = 위 선(Aroon Up) · 빨강 끊은 선 = 아래 선(Aroon Down) · 점선 = 50. 초록 동그라미 = 위 선이 위로 넘은 날, 빨강 동그라미 = 위 선이 아래로 내려간 날. " + ymd(R[a].d) + " ~ " + ymd(R[L].d) + ".", "arokey");
  }
  function paint() {
    if (typeof books === "undefined" || typeof state === "undefined") return;
    const after = ["chartCcz", "chartSkz", "chartPsr", "chartMfz", "chartRsz", "chartWky", "chartDrg", "chartVrl", "chartRsl", "chartBst", "chartDd"].map(i => document.getElementById(i)).find(x => x && x.parentNode); if (!after) return;
    const box = document.getElementById("chartAro") || make(); if (after.nextElementSibling !== box) after.after(box);
    const sym = state.sym, b = sym ? books[sym] : null; if (!b || !b.rows) { box.hidden = true; box.textContent = ""; return; }
    const T = aroTable(b.rows, span); box.hidden = false; box.textContent = ""; add(box, "b", "아룬 위 선 · 아래 선이 엇갈린 날 뒤 · " + sym);
    if (!T.ok) { add(box, "p", "기록이 모자랍니다", "arobig"); add(box, "p", "고가 · 저가 · 종가가 모두 있는 저장 일봉이 " + T.n + "일뿐이라 아룬을 아직 셀 수 없습니다(" + T.need + "일 이상일 때 셉니다).", "cddw"); return; }
    const R = T.R, L = R.length - 1, big = add(box, "p", "지금 위 선 " + num(T.u) + " · 아래 선 " + num(T.dn) + " · " + zoneName(T.zone) + " · ", "arobig"); add(big, "span", T.run + "거래일째", "num");
    add(box, "p", ymd(R[L].d) + " 종가 " + money(R[L].c) + " 기준. 위 선은 최근 " + ARO_N + "거래일 가운데 가장 높은 고가가 얼마나 가까운 날에 나왔는지(그날이면 100, " + ARO_N + "일 전이면 0), 아래 선은 가장 낮은 저가가 얼마나 가까운 날에 나왔는지를 나타냅니다.");
    pic(box, T);
    const nU = T.up.idx.length, nD = T.down.idx.length;
    add(box, "p", (span && T.total === span ? "최근 1년" : span ? "저장된 기록 전체(1년보다 짧음)" : "저장된 전체") + "(" + ymd(R[T.from].d) + " ~ " + ymd(R[L].d) + ", " + T.total + "거래일) 동안 위 선이 위였던 날 " + T.upDays + "일 · 아래 선이 위였던 날 " + T.dnDays + "일, "
      + "위 선이 위로 넘은 날 " + nU + "번 · 아래로 내려간 날 " + nD + "번.");
    const w = add(box, "div", null, "arosegs"); segOf(w, "센 기간", ARO_SPANS, span, "aron"); segOf(w, "엇갈린 쪽", SIDES, side, "aros");
    const Z = T[side], lab = side === "up" ? "위 선이 아래 선을 밑에서 위로 넘은 날" : "위 선이 아래 선 밑으로 내려간 날";
    if (!Z.idx.length) add(box, "p", "이 기간에는 " + lab + "이 없었습니다. 견줄 기록이 없어 아래에는 모든 날의 움직임만 적습니다.", "cddw");
    else add(box, "p", "가장 최근 " + lab + ": " + ymd(R[Z.last].d) + (Z.since ? " — 그 뒤 " + Z.since + "거래일 동안 " + pct(Z.after) + "(" + ymd(R[L].d) + " 종가까지)." : " — 마지막 거래일입니다."), "cddn");
    const t = add(box, "table"); t.setAttribute("aria-label", lab + "과 모든 날의 며칠 뒤 등락");
    const hr = add(add(t, "thead"), "tr"); [["뒤", ""], [side === "up" ? "위로 넘은 날" : "아래로 간 날", "가운데 값"], ["오른 비율", "겹침 없이"], ["모든 날", "가운데 · 오른"]].forEach(([a, c]) => { const th = add(hr, "th", a); th.scope = "col"; if (c) add(th, "small", c); });
    const tb = add(t, "tbody");
    Z.hs.forEach((x, j) => {
      const tr = add(tb, "tr"), th = add(tr, "th", x.h + "거래일"); th.scope = "row"; add(th, "small", x.sp.n + "번" + (x.wait ? " · 대기 " + x.wait : ""));
      const a = add(tr, "td", pct(x.sp.med), "num arom " + tone(x.sp.med)); add(a, "small", x.sp.n ? "평균 " + pct(x.sp.mean) : "기록 없음");
      const r = add(tr, "td", per(x.sp.ratio), "num"); add(r, "small", !x.sp.n ? "" : x.apart.n < ARO_NMIN ? "표본 부족(" + x.apart.n + "번)" : per(x.apart.ratio) + " (" + per(x.ci[0]) + "~" + per(x.ci[1]) + ")");
      const base = T.base[j], c = add(tr, "td", pct(base.med), "num " + tone(base.med)); add(c, "small", "오른 " + per(base.ratio) + " · " + base.n + "번");
    });
    const few = Z.hs.filter(x => x.sp.n && x.apart.n < ARO_NMIN);
    if (few.length) add(box, "p", few.map(x => x.h + "거래일").join("·") + "은 서로 겹치지 않는 날이 " + ARO_NMIN + "번이 안 돼 구간을 계산하지 않았습니다(표본 부족). 이 표만으로 높다·낮다를 말하기 어렵습니다.", "cddw");
    if (Z.idx.length) {
      const dt = add(box, "details"); add(dt, "summary", "최근 " + lab + " (" + Math.min(ARO_LIST, Z.idx.length) + "번)");
      const t2 = add(dt, "table"); t2.setAttribute("aria-label", "최근 " + lab);
      const h2 = add(add(t2, "thead"), "tr"); [["날", "위 · 아래 선"], ["그날 종가", ""], ["5일 뒤", ""], ["20일 뒤", ""]].forEach(([a, c]) => { const th = add(h2, "th", a); th.scope = "col"; if (c) add(th, "small", c); });
      const tb2 = add(t2, "tbody");
      Z.idx.slice(-ARO_LIST).reverse().forEach(i => { const tr = add(tb2, "tr"), th = add(tr, "th", ymd(R[i].d), "num"); th.scope = "row"; add(th, "small", num(T.A.up[i]) + " · " + num(T.A.dn[i]) + " (전날 " + num(T.A.up[i - 1]) + " · " + num(T.A.dn[i - 1]) + ")");
        add(tr, "td", money(R[i].c), "num"); [5, 20].forEach(h => { const f = i + h < R.length ? (R[i + h].c / R[i].c - 1) * 100 : null; add(tr, "td", f == null ? "아직" : pct(f), "num " + tone(f)); }); });
    }
    const list = typeof stripOrder === "function" ? stripOrder().filter(s => books[s] && books[s].rows) : [];
    if (list.length > 1) {
      const dl = add(box, "details"); add(dl, "summary", "관심종목을 같은 기간으로 세면 (" + list.length + "종목)");
      const t3 = add(dl, "table"); t3.setAttribute("aria-label", "관심종목마다 지금 아룬과 엇갈린 횟수");
      const h3 = add(add(t3, "thead"), "tr"); [["종목", "거래일"], ["지금 위 · 아래", "어느 쪽 · 며칠째"], ["위로 넘은", "번"], ["아래로 간", "번"]].forEach(([a, c]) => { const th = add(h3, "th", a); th.scope = "col"; if (c) add(th, "small", c); });
      const tb3 = add(t3, "tbody"); let diff = false;
      list.forEach(s => { const Q = s === sym ? T : aroTable(books[s].rows, span), tr = add(tb3, "tr"), th = add(tr, "th", s); th.scope = "row"; if (s === sym) tr.dataset.on = "1";
        if (!Q.ok) { add(th, "small", Q.n + "일"); add(tr, "td", "기록 부족", "").colSpan = 3; diff = true; return; }
        if (Q.total !== T.total) diff = true; add(th, "small", Q.total + "일"); const v = add(tr, "td", num(Q.u) + " · " + num(Q.dn), "num"); add(v, "small", (Q.zone === "up" ? "위 선이 위" : Q.zone === "down" ? "아래 선이 위" : "같음") + " · " + Q.run + "일째");
        add(tr, "td", String(Q.up.idx.length), "num"); add(tr, "td", String(Q.down.idx.length), "num"); });
      add(dl, "p", "관심종목 목록 순서 그대로이며 순위가 아닙니다." + (diff ? " 거래일 수가 다른 종목은 기록이 짧아 지나온 시기가 다릅니다." : ""));
    }
    add(box, "small", "아룬 " + ARO_N + "(찬드): 그날을 포함한 최근 " + (ARO_N + 1) + "거래일 안에서 위 선 = (" + ARO_N + " − 가장 높은 고가가 나온 뒤 지난 거래일 수) ÷ " + ARO_N + " × 100, 아래 선 = (" + ARO_N + " − 가장 낮은 저가가 나온 뒤 지난 거래일 수) ÷ " + ARO_N + " × 100(같은 값이 여러 번이면 가장 최근 날). "
      + "위로 넘은 날 = 전날 위 선 ≤ 아래 선이고 그날 위 선 > 아래 선, 아래로 내려간 날 = 전날 위 선 ≥ 아래 선이고 그날 위 선 < 아래 선. 그날의 아룬은 그날까지의 일봉만으로 셉니다. "
      + ARO_N + " 은 관습값으로 고정했으며 이 종목에 맞춰 고른 값이 아닙니다. 아룬은 신고가 · 신저가 · ADX · 이동평균선과 같은 가격 기록에서 나와 서로 겹치므로 따로 센 근거가 아닙니다. "
      + "N거래일 뒤 = 그날 종가에서 N거래일 뒤 종가까지의 등락, 모든 날 = 센 기간의 모든 날에서 같은 N거래일 뒤 등락(견줄 기준). \"오른 비율\" 아래 작은 글씨 = 서로 N거래일 이상 떨어진 날만 남겨 센 비율과 95% 윌슨 구간(" + ARO_NMIN + "번 이상일 때만). 대기 = 아직 N거래일이 안 지난 날. "
      + "저장된 확정 일봉(분할 조정, 배당 미반영) " + R[0].d + " ~ " + R[L].d + " 기준이며 1년 = 최근 252거래일. 지난 기록을 센 것일 뿐 앞으로의 방향이나 확률이 아니며, 매수·매도 추천이 아닙니다.");
  }
  window.paintChartAro = paint;
  if (typeof window.paintChartMon === "function") { const prev = window.paintChartMon; window.paintChartMon = function () { try { prev(); } finally { try { paint(); } catch (e) { /* 이 칸이 실패해도 차트는 그대로 */ } } }; }
})();
