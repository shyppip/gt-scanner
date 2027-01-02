// obvzone.js — 차트 탭 "거래량 누적(OBV)이 20일 평균선을 넘나든 날 뒤 움직임" 칸 (2027-01-02 12:31 개발 작업, 후보 1·3 분석 기능의 새 지표).
// 거래량 누적(On-Balance Volume, OBV):
//   첫날 0 에서 시작해, 종가가 전날보다 오른 날은 그날 거래량을 더하고, 내린 날은 빼고, 같은 날은 그대로 둔다.
//   OBV 평균선 = 최근 20거래일 OBV 의 단순 평균(관습값 20일).
//   OBV 의 크기는 어디서부터 셌는지에 따라 달라지지만, "OBV − 평균선"은 시작점과 상관없이 같다(같은 수를 더하면 평균도 같은 만큼 움직임).
//   그래서 화면에는 OBV 크기 대신 "평균선과의 거리 ÷ 최근 20거래일 평균 거래량"(몇 날치 거래량만큼 위 · 아래인지)을 보인다.
// "OBV 가 평균선을 밑에서 위로 넘은 날"(전날 OBV ≤ 평균선, 그날 OBV > 평균선)과 "위에서 아래로 내려간 날"(전날 ≥, 그날 <)을 찾아,
//   그날 종가에서 5·10·20거래일 뒤 종가까지 몇 % 움직였는지를 같은 기간 "모든 날"의 같은 거래일 수 뒤 움직임과 나란히 견준다(cmfzone.js · keltzone.js 와 같은 틀).
// 최근 20거래일 동안 가격과 OBV 가 서로 반대로 움직였는지(엇갈림)도 사실로만 적는다.
// CMF(cmfzone.js) · MFI(mfizone.js) · 거래 쏠림(volside.js)도 같은 가격 · 거래량 기록에서 나오므로 서로 겹친다(고정 규칙 8) — 따로 센 근거로 보지 않는다.
// 20 은 관습값으로 고정(결과를 보고 바꾸지 않는다, 고정 규칙 7-9). 날짜 i 의 값은 i 일까지의 일봉만으로 셈한다(node 누출 테스트, 고정 규칙 7-1).
// 서로 N거래일 이상 떨어진 날만 남긴 "겹침 없이" 비율에만 95% 윌슨 구간을 붙이고, 10번 미만이면 "표본 부족"(고정 규칙 7-4·7-5).
// 지난 기록을 센 것일 뿐 — 신호·확률·예측·점수·순위·매수·매도 판단을 만들지 않는다. 커넥터·db 는 부르지 않는다(고른 기간·쪽만 localStorage "chart-obv"). 글자는 textContent 로만 넣는다.
// cmfzone.js 다음에 불러온다(#chartCmf 바로 뒤에 놓음). obvRows·obvLine·obvSma·obvGap·obvDays·obvFwd·obvApart·obvWilson·obvMed·obvSum·obvZone·obvTable 은 node 로 테스트할 수 있다.
const OBV_N = 20, OBV_HS = [5, 10, 20], OBV_SPANS = [["1년", 252], ["전체", 0]], OBV_NMIN = 10, OBV_LIST = 6;   // 관습값 · 표시용 값
// 확정 일봉 중 종가 · 거래량이 있는 날만(오래된 날이 앞)
const obvRows = rows => (Array.isArray(rows) ? rows : []).filter(x => x && !x.live && typeof x.d === "string" && isFinite(x.c) && x.c > 0 && isFinite(x.v) && x.v >= 0);
// 날마다 OBV(첫날 0)
function obvLine(R) { const out = []; let o = 0; R.forEach((r, i) => { if (i > 0) { if (r.c > R[i - 1].c) o += r.v; else if (r.c < R[i - 1].c) o -= r.v; } out.push(o); }); return out; }
// n 일 단순 평균(값이 아직 없으면 null). i 번째 값은 i−n+1 ~ i 만 씀
function obvSma(A, n) { const N = n || OBV_N, out = A.map(() => null); let s = 0; for (let i = 0; i < A.length; i++) { s += A[i]; if (i >= N) s -= A[i - N]; if (i >= N - 1) out[i] = s / N; } return out; }
// 평균선과의 거리(OBV − 평균선)와, 그 거리를 같은 20일 평균 거래량으로 나눈 값(몇 날치 거래량인지). 평균 거래량이 0 이면 나눈 값은 null
function obvGap(R, O, n) {
  const N = n || OBV_N, S = obvSma(O, N), V = obvSma(R.map(r => r.v), N);
  const D = O.map((o, i) => (S[i] == null ? null : Math.abs(o - S[i]) < 1e-9 ? 0 : o - S[i]));
  const G = D.map((d, i) => (d == null || !(V[i] > 0) ? null : d / V[i]));
  return { S, V, D, G };
}
// side "up" = 평균선을 밑에서 위로 넘은 날, "down" = 위에서 밑으로 내려간 날 (D = OBV − 평균선)
function obvDays(D, side, from) { const out = []; for (let i = Math.max(1, from || 0); i < D.length; i++) { const p = D[i - 1], q = D[i]; if (p == null || q == null) continue;
  if (side === "up" ? p <= 0 && q > 0 : p >= 0 && q < 0) out.push(i); } return out; }
function obvFwd(R, idx, h) { return idx.filter(i => i + h < R.length).map(i => (R[i + h].c / R[i].c - 1) * 100); }
function obvApart(idx, h) { const out = []; idx.forEach(i => { if (!out.length || i - out[out.length - 1] >= h) out.push(i); }); return out; }
function obvWilson(k, n, z) {
  if (!n) return null; const Z = z || 1.96, p = k / n, d = 1 + Z * Z / n, c = (p + Z * Z / (2 * n)) / d, w = Z * Math.sqrt(p * (1 - p) / n + Z * Z / (4 * n * n)) / d;
  return [Math.max(0, c - w), Math.min(1, c + w)];
}
const obvMed = a => { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
function obvSum(a) { const n = a.length, up = a.filter(v => v > 0).length; return { n, up, ratio: n ? up / n : null, med: obvMed(a), mean: n ? a.reduce((s, v) => s + v, 0) / n : null }; }
// "plus" 평균선 위 · "minus" 밑 · "zero" 딱 같음 · "" 값 없음
const obvZone = v => (v == null ? "" : v > 0 ? "plus" : v < 0 ? "minus" : "zero");
// 한 종목 · 기간 한 벌. span = 최근 거래일 수(0 = 전부)
function obvTable(rows, span) {
  const R = obvRows(rows), warm = OBV_N - 1, need = OBV_N + 1; if (R.length < need) return { ok: false, R, n: R.length, need };
  const O = obvLine(R), Q = obvGap(R, O), D = Q.D, G = Q.G, L = R.length - 1, from = span ? Math.max(warm, R.length - span) : warm;
  const all = []; for (let i = from; i <= L; i++) all.push(i);
  const zn = obvZone(D[L]); let run = 0; for (let i = L; i >= 0 && D[i] != null && obvZone(D[i]) === zn; i--) run++;
  const plusDays = all.filter(i => D[i] != null && D[i] > 0).length, minusDays = all.filter(i => D[i] != null && D[i] < 0).length;
  // 최근 20거래일 가격 등락(%)과 OBV 변화(그 20일 평균 거래량 몇 날치). L−20 날이 없으면 null
  const b = L - OBV_N, px = b >= 0 ? (R[L].c / R[b].c - 1) * 100 : null, ov = b >= 0 && Q.V[L] > 0 ? (O[L] - O[b]) / Q.V[L] : null;
  const split = px == null || ov == null || Math.abs(px) < 0.05 || ov === 0 ? "" : (px > 0) === (ov > 0) ? "same" : "apart";
  const side = s => {
    const idx = obvDays(D, s, from), last = idx.length ? idx[idx.length - 1] : null;
    return { idx, last, since: last == null ? null : L - last, after: last == null || last === L ? null : (R[L].c / R[last].c - 1) * 100,
      hs: OBV_HS.map(h => { const ap = obvApart(idx.filter(i => i + h < R.length), h), as = obvSum(obvFwd(R, ap, h));
        return { h, sp: obvSum(obvFwd(R, idx, h)), apart: as, ci: as.n >= OBV_NMIN ? obvWilson(as.up, as.n) : null, wait: idx.filter(i => i + h >= R.length).length }; }) };
  };
  let lo = Infinity, hi = -Infinity; all.forEach(i => { if (G[i] != null) { if (G[i] < lo) lo = G[i]; if (G[i] > hi) hi = G[i]; } });
  return { ok: true, R, O, S: Q.S, D, G, from, total: all.length, c: R[L].c, gap: G[L], diff: D[L], zone: zn, run, plusDays, minusDays, lo: isFinite(lo) ? lo : null, hi: isFinite(hi) ? hi : null,
    px, ov, split, up: side("up"), down: side("down"), base: OBV_HS.map(h => obvSum(obvFwd(R, all, h))) };
}
if (typeof module !== "undefined") module.exports = { OBV_N, OBV_HS, OBV_NMIN, obvRows, obvLine, obvSma, obvGap, obvDays, obvFwd, obvApart, obvWilson, obvMed, obvSum, obvZone, obvTable };

if (typeof document !== "undefined" && typeof window !== "undefined") (function () {
  const KEY = "chart-obv"; let span = 252, side = "up";
  try { const t = localStorage.getItem(KEY), v = /^\d+\|(up|down)$/.test(t || "") ? t.split("|") : []; if (OBV_SPANS.some(x => String(x[1]) === v[0])) span = +v[0]; if (v[1]) side = v[1]; } catch (e) { /* 기본 1년 · 위로 넘은 날 */ }
  const pct = v => (v == null ? "–" : (Math.abs(v) < 0.05 ? "" : v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(1) + "%");
  const tone = v => (v == null || Math.abs(v) < 0.05 ? "" : v > 0 ? "up" : "down"), ymd = d => d.slice(2).replace(/-/g, "/"), per = r => (r == null ? "–" : Math.round(r * 100) + "%");
  const num = v => (v == null ? "–" : (v < 0 ? "\u2212" : v > 0 ? "+" : "") + Math.abs(v).toFixed(1));
  const money = v => (v == null ? "–" : v >= 100 ? v.toFixed(2) : v >= 1 ? v.toFixed(3) : v.toPrecision(3));
  const add = (to, tag, text, c) => { const x = document.createElement(tag); if (c) x.className = c; if (text != null) x.textContent = text; to.appendChild(x); return x; };
  const SIDES = [["평균선 위로 넘은 날", "up"], ["평균선 밑으로 간 날", "down"]];
  const zoneName = z => (z === "plus" ? "OBV 가 20일 평균선 위" : z === "minus" ? "OBV 가 20일 평균선 밑" : "OBV 가 20일 평균선과 같음");
  const zoneShort = z => (z === "plus" ? "선 위" : z === "minus" ? "선 밑" : "같음");
  function make() {
    const st = document.createElement("style"), B = "#chartObv";
    st.textContent = B + "{align-items:stretch}" + B + " .obvbig{font-size:15px;color:var(--ink);font-weight:500}" + B + " .obvsegs{display:flex;flex-wrap:wrap;gap:8px}" + B + " .seg{align-self:flex-start;background:var(--bg);flex-wrap:wrap}" + B + " .seg button{min-height:40px;padding:6px 12px}"
      + B + " svg.obvpic{width:100%;height:auto;display:block;margin:6px 0 2px}" + B + " .obvkey{font-size:11px;color:var(--muted)}"
      + B + " table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:12.5px;margin:4px 0}" + B + " th," + B + " td{padding:7px 2px;text-align:right;border-bottom:1px solid var(--line);font-weight:500;vertical-align:top;overflow-wrap:anywhere}"
      + B + " thead th{font-size:11.5px;color:var(--soft)}" + B + " th:first-child{text-align:left;width:22%}" + B + " td small," + B + " th small{display:block;font-family:var(--body);font-size:10.5px;font-weight:400;color:var(--muted);line-height:1.35}" + B + " td.obvm{font-weight:600}"
      + B + " tr[data-on] th{color:var(--ink);font-weight:700}" + B + " details summary{min-height:40px;display:flex;align-items:center;cursor:pointer;color:var(--soft)}" + B + " details summary::before{content:\"▸\";margin-right:6px}" + B + " details[open] summary::before{content:\"▾\"}";
    document.head.appendChild(st);
    const box = document.createElement("section"); box.id = "chartObv"; box.className = "cdd"; box.setAttribute("aria-label", "거래량 누적이 20일 평균선을 넘나든 날 뒤 움직임");
    box.addEventListener("click", e => {
      const n = e.target.closest("button[data-obvn]"), s = e.target.closest("button[data-obvs]"); if (!n && !s) return;
      if (n) span = +n.dataset.obvn; else side = s.dataset.obvs;
      try { localStorage.setItem(KEY, span + "|" + side); } catch (x) { /* 기억만 못 함 */ }
      paint(); const f = box.querySelector(n ? '[data-obvn="' + span + '"]' : '[data-obvs="' + side + '"]'); if (f) f.focus({ preventScroll: true });
    });
    return box;
  }
  const segOf = (to, label, list, cur, key) => { const g = add(to, "div", null, "seg"); g.setAttribute("role", "group"); g.setAttribute("aria-label", label);
    list.forEach(([t, v]) => { const x = add(g, "button", t); x.type = "button"; x.dataset[key] = String(v); x.setAttribute("aria-pressed", String(v === cur)); }); };
  // 최근 60거래일 "평균선과의 거리(날치 거래량)" 막대(0 기준 위 초록 · 아래 빨강) + 넘나든 날 동그라미. 세로는 그 60일의 가장 큰 |값|(최소 0.5)
  function pic(to, T) {
    const G = T.G, R = T.R, L = R.length - 1, a = Math.max(0, L - 59), W = 340, H = 110, NS = "http://www.w3.org/2000/svg";
    let m = 0.5; for (let i = a; i <= L; i++) if (G[i] != null && Math.abs(G[i]) > m) m = Math.abs(G[i]);
    const n = L - a + 1, bw = (W - 8) / n, x = i => 4 + (i - a) * bw, y = v => H / 2 - v / m * (H / 2 - 6);
    const svg = document.createElementNS(NS, "svg"); svg.setAttribute("viewBox", "0 0 " + W + " " + H); svg.setAttribute("class", "obvpic"); svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", "최근 " + n + "거래일 거래량 누적과 20일 평균선의 거리 막대(0 선 = 평균선)"); to.appendChild(svg);
    const z = document.createElementNS(NS, "line"); z.setAttribute("x1", "4"); z.setAttribute("x2", String(W - 4)); z.setAttribute("y1", String(H / 2)); z.setAttribute("y2", String(H / 2)); z.setAttribute("stroke", "var(--muted)"); z.setAttribute("stroke-width", "1"); svg.appendChild(z);
    for (let i = a; i <= L; i++) { if (G[i] == null || G[i] === 0) continue; const r = document.createElementNS(NS, "rect"), top = Math.min(y(G[i]), H / 2), h = Math.abs(y(G[i]) - H / 2);
      r.setAttribute("x", (x(i) + bw * 0.15).toFixed(1)); r.setAttribute("width", Math.max(1, bw * 0.7).toFixed(1)); r.setAttribute("y", top.toFixed(1)); r.setAttribute("height", Math.max(0.5, h).toFixed(1));
      r.setAttribute("fill", G[i] > 0 ? "var(--up, #2e9e6a)" : "var(--down, #d9534f)"); r.setAttribute("opacity", "0.75"); svg.appendChild(r); }
    [["up", "var(--up, #2e9e6a)"], ["down", "var(--down, #d9534f)"]].forEach(([s, col]) => T[s].idx.filter(i => i >= a).forEach(i => { const c = document.createElementNS(NS, "circle");
      c.setAttribute("cx", (x(i) + bw / 2).toFixed(1)); c.setAttribute("cy", s === "up" ? "6" : String(H - 6)); c.setAttribute("r", "3"); c.setAttribute("fill", "none"); c.setAttribute("stroke", col); c.setAttribute("stroke-width", "1.8"); svg.appendChild(c); }));
    add(to, "p", "막대 = 그날 OBV 가 20일 평균선에서 떨어진 거리를 20일 평균 거래량으로 나눈 값(가운데 선 = 평균선, 초록 = 위 · 빨강 = 밑). 위쪽 초록 동그라미 = 평균선을 위로 넘은 날, 아래쪽 빨강 동그라미 = 밑으로 내려간 날. "
      + ymd(R[a].d) + " ~ " + ymd(R[L].d) + " (세로 ±" + m.toFixed(1) + "날치).", "obvkey");
  }
  function paint() {
    if (typeof books === "undefined" || typeof state === "undefined") return;
    const after = ["chartCmf", "chartKlt", "chartAro", "chartCcz", "chartSkz", "chartPsr", "chartMfz", "chartRsz", "chartWky", "chartDrg", "chartVrl", "chartRsl", "chartBst", "chartDd"].map(i => document.getElementById(i)).find(x => x && x.parentNode); if (!after) return;
    const box = document.getElementById("chartObv") || make(); if (after.nextElementSibling !== box) after.after(box);
    const sym = state.sym, b = sym ? books[sym] : null; if (!b || !b.rows) { box.hidden = true; box.textContent = ""; return; }
    const T = obvTable(b.rows, span); box.hidden = false; box.textContent = ""; add(box, "b", "거래량 누적(OBV)이 20일 평균선을 넘나든 날 뒤 · " + sym);
    if (!T.ok) { add(box, "p", "기록이 모자랍니다", "obvbig"); add(box, "p", "종가 · 거래량이 있는 저장 일봉이 " + T.n + "일뿐이라 OBV 평균선을 아직 셀 수 없습니다(" + T.need + "일 이상일 때 셉니다).", "cddw"); return; }
    const R = T.R, L = R.length - 1;
    const big = add(box, "p", zoneName(T.zone) + " · ", "obvbig"); add(big, "span", T.run + "거래일째", "num");
    add(box, "p", ymd(R[L].d) + " 종가 " + money(T.c) + " · OBV 는 20일 평균선에서 " + (T.gap == null ? "–" : num(T.gap) + "날치") + " 거래량만큼 " + (T.diff > 0 ? "위" : T.diff < 0 ? "아래" : "같은 자리") + "(20일 평균 거래량으로 나눈 값). "
      + "센 기간 범위 " + num(T.lo) + " ~ " + num(T.hi) + "날치. OBV 는 오른 날 거래량은 더하고 내린 날 거래량은 빼서 쌓은 값입니다.");
    if (T.px != null && T.ov != null) add(box, "p", "최근 " + OBV_N + "거래일(" + ymd(R[L - OBV_N].d) + " 종가 → " + ymd(R[L].d) + "): 가격 " + pct(T.px) + " · OBV " + num(T.ov) + "날치 거래량"
      + (T.split === "apart" ? " — 가격과 OBV 가 서로 반대로 움직였습니다(엇갈림). 지난 기록의 사실이며 앞으로의 방향을 뜻하지 않습니다." : T.split === "same" ? " — 가격과 OBV 가 같은 쪽으로 움직였습니다." : "."), T.split === "apart" ? "cddn" : "");
    pic(box, T);
    const nU = T.up.idx.length, nD = T.down.idx.length;
    add(box, "p", (span && T.total === span ? "최근 1년" : span ? "저장된 기록 전체(1년보다 짧음)" : "저장된 전체") + "(" + ymd(R[T.from].d) + " ~ " + ymd(R[L].d) + ", " + T.total + "거래일) 동안 OBV 가 평균선 위였던 날 " + T.plusDays + "일 · 밑이었던 날 " + T.minusDays + "일, "
      + "평균선을 위로 넘은 날 " + nU + "번 · 밑으로 내려간 날 " + nD + "번.");
    const w = add(box, "div", null, "obvsegs"); segOf(w, "센 기간", OBV_SPANS, span, "obvn"); segOf(w, "넘은 쪽", SIDES, side, "obvs");
    const Z = T[side], lab = side === "up" ? "OBV 가 평균선을 밑에서 위로 넘은 날" : "OBV 가 평균선을 위에서 밑으로 내려간 날";
    if (!Z.idx.length) add(box, "p", "이 기간에는 " + lab + "이 없었습니다. 견줄 기록이 없어 아래에는 모든 날의 움직임만 적습니다.", "cddw");
    else add(box, "p", "가장 최근 " + lab + ": " + ymd(R[Z.last].d) + (Z.since ? " — 그 뒤 " + Z.since + "거래일 동안 " + pct(Z.after) + "(" + ymd(R[L].d) + " 종가까지)." : " — 마지막 거래일입니다."), "cddn");
    const t = add(box, "table"); t.setAttribute("aria-label", lab + "과 모든 날의 며칠 뒤 등락");
    const hr = add(add(t, "thead"), "tr"); [["뒤", ""], [side === "up" ? "선 위로 넘은 날" : "선 밑으로 간 날", "가운데 값"], ["오른 비율", "겹침 없이"], ["모든 날", "가운데 · 오른"]].forEach(([a, c]) => { const th = add(hr, "th", a); th.scope = "col"; if (c) add(th, "small", c); });
    const tb = add(t, "tbody");
    Z.hs.forEach((x, j) => {
      const tr = add(tb, "tr"), th = add(tr, "th", x.h + "거래일"); th.scope = "row"; add(th, "small", x.sp.n + "번" + (x.wait ? " · 대기 " + x.wait : ""));
      const a = add(tr, "td", pct(x.sp.med), "num obvm " + tone(x.sp.med)); add(a, "small", x.sp.n ? "평균 " + pct(x.sp.mean) : "기록 없음");
      const r = add(tr, "td", per(x.sp.ratio), "num"); add(r, "small", !x.sp.n ? "" : x.apart.n < OBV_NMIN ? "표본 부족(" + x.apart.n + "번)" : per(x.apart.ratio) + " (" + per(x.ci[0]) + "~" + per(x.ci[1]) + ")");
      const base = T.base[j], c = add(tr, "td", pct(base.med), "num " + tone(base.med)); add(c, "small", "오른 " + per(base.ratio) + " · " + base.n + "번");
    });
    const few = Z.hs.filter(x => x.sp.n && x.apart.n < OBV_NMIN);
    if (few.length) add(box, "p", few.map(x => x.h + "거래일").join("·") + "은 서로 겹치지 않는 날이 " + OBV_NMIN + "번이 안 돼 구간을 계산하지 않았습니다(표본 부족). 이 표만으로 높다·낮다를 말하기 어렵습니다.", "cddw");
    const ok = Z.hs.filter(x => x.ci && x.ci[0] <= 0.5 && x.ci[1] >= 0.5);
    if (ok.length) add(box, "p", ok.map(x => x.h + "거래일").join("·") + "은 겹침 없이 센 오른 비율의 95% 구간에 50% 가 들어 있어 반반과 구별되지 않습니다.", "cddw");
    if (Z.idx.length) {
      const dt = add(box, "details"); add(dt, "summary", "최근 " + lab + " (" + Math.min(OBV_LIST, Z.idx.length) + "번)");
      const t2 = add(dt, "table"); t2.setAttribute("aria-label", "최근 " + lab);
      const h2 = add(add(t2, "thead"), "tr"); [["날", "선과 거리"], ["그날 종가", ""], ["5일 뒤", ""], ["20일 뒤", ""]].forEach(([a, c]) => { const th = add(h2, "th", a); th.scope = "col"; if (c) add(th, "small", c); });
      const tb2 = add(t2, "tbody");
      Z.idx.slice(-OBV_LIST).reverse().forEach(i => { const tr = add(tb2, "tr"), th = add(tr, "th", ymd(R[i].d), "num"); th.scope = "row"; add(th, "small", T.G[i] == null ? "–" : num(T.G[i]) + "날치");
        add(tr, "td", money(R[i].c), "num"); [5, 20].forEach(h => { const f = i + h < R.length ? (R[i + h].c / R[i].c - 1) * 100 : null; add(tr, "td", f == null ? "아직" : pct(f), "num " + tone(f)); }); });
    }
    const list = typeof stripOrder === "function" ? stripOrder().filter(s => books[s] && books[s].rows) : [];
    if (list.length > 1) {
      const dl = add(box, "details"); add(dl, "summary", "관심종목을 같은 기간으로 세면 (" + list.length + "종목)");
      const t3 = add(dl, "table"); t3.setAttribute("aria-label", "관심종목마다 지금 OBV 와 20일 평균선, 넘나든 횟수");
      const h3 = add(add(t3, "thead"), "tr"); [["종목", "거래일"], ["선과 거리", "위 · 밑 · 며칠째"], ["위로 넘은", "번"], ["밑으로 간", "번"]].forEach(([a, c]) => { const th = add(h3, "th", a); th.scope = "col"; if (c) add(th, "small", c); });
      const tb3 = add(t3, "tbody"); let diff = false;
      list.forEach(s => { const Q = s === sym ? T : obvTable(books[s].rows, span), tr = add(tb3, "tr"), th = add(tr, "th", s); th.scope = "row"; if (s === sym) tr.dataset.on = "1";
        if (!Q.ok) { add(th, "small", (Q.n != null ? Q.n : Q.R.length) + "일"); add(tr, "td", "기록 부족", "").colSpan = 3; diff = true; return; }
        if (Q.total !== T.total) diff = true; add(th, "small", Q.total + "일"); const v = add(tr, "td", Q.gap == null ? "–" : num(Q.gap), "num " + (Q.diff > 0 ? "up" : Q.diff < 0 ? "down" : "")); add(v, "small", zoneShort(Q.zone) + " · " + Q.run + "일째");
        add(tr, "td", String(Q.up.idx.length), "num"); add(tr, "td", String(Q.down.idx.length), "num"); });
      add(dl, "p", "관심종목 목록 순서 그대로이며 순위가 아닙니다. 선과 거리 = 20일 평균 거래량 몇 날치." + (diff ? " 거래일 수가 다른 종목은 기록이 짧아 지나온 시기가 다릅니다." : ""));
    }
    add(box, "small", "거래량 누적(OBV): 첫날 0 에서 시작해 종가가 전날보다 오른 날은 그날 거래량을 더하고, 내린 날은 빼고, 같은 날은 그대로. 평균선 = 최근 " + OBV_N + "거래일 OBV 의 단순 평균. "
      + "OBV 크기는 어디서부터 셌는지에 따라 다르지만 평균선과의 거리는 시작점과 상관없이 같아, 그 거리를 같은 " + OBV_N + "거래일 평균 거래량으로 나눠 \"날치\"로 적었습니다. "
      + "평균선 위로 넘은 날 = 전날 OBV ≤ 평균선이고 그날 OBV > 평균선, 밑으로 내려간 날 = 전날 ≥ 이고 그날 <. 그날의 값은 그날까지의 일봉만으로 셉니다. "
      + OBV_N + "일은 관습값으로 고정했으며 이 종목에 맞춰 고른 값이 아닙니다. 하루 거래량 전부를 오른 날 · 내린 날 한쪽에 몰아 넣으므로 조금 오른 날과 많이 오른 날을 구분하지 않습니다. CMF · MFI · 거래 쏠림 칸과 같은 가격 · 거래량 기록에서 나와 서로 겹치므로 따로 센 근거가 아닙니다. "
      + "N거래일 뒤 = 그날 종가에서 N거래일 뒤 종가까지의 등락, 모든 날 = 센 기간의 모든 날에서 같은 N거래일 뒤 등락(견줄 기준). \"오른 비율\" 아래 작은 글씨 = 서로 N거래일 이상 떨어진 날만 남겨 센 비율과 95% 윌슨 구간(" + OBV_NMIN + "번 이상일 때만). 대기 = 아직 N거래일이 안 지난 날. "
      + "저장된 확정 일봉(분할 조정, 배당 미반영) " + R[0].d + " ~ " + R[L].d + " 기준이며 1년 = 최근 252거래일. 지난 기록을 센 것일 뿐 앞으로의 방향이나 확률이 아니며, 매수·매도 추천이 아닙니다.");
  }
  window.paintChartObv = paint;
  if (typeof window.paintChartMon === "function") { const prev = window.paintChartMon; window.paintChartMon = function () { try { prev(); } finally { try { paint(); } catch (e) { /* 이 칸이 실패해도 차트는 그대로 */ } } }; }
})();
