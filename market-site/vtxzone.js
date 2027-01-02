// vtxzone.js — 차트 탭 "보텍스 VI+ · VI− 가 엇갈린 날 뒤 움직임" 칸 (2027-01-02 20:31 개발 작업, 후보 1·3 분석 기능의 새 지표).
// 보텍스 지표(Vortex Indicator) — 트레이딩뷰 기본값(길이 14)과 같은 셈:
//   VM+(i) = |고가(i) − 저가(i−1)|, VM−(i) = |저가(i) − 고가(i−1)|, TR(i) = max(고가 − 저가, |고가 − 전날 종가|, |저가 − 전날 종가|).
//   VI+(i) = 최근 14거래일 VM+ 합 ÷ 같은 14거래일 TR 합, VI−(i) = VM− 합 ÷ TR 합. 날짜 i 의 값은 i 일까지의 일봉만으로 정해진다(node 누출 테스트, 고정 규칙 7-1).
// "VI+ 가 올라선 날" = 그날 VI+ > VI− 이고 전날은 VI+ ≤ VI− 였던 날, "VI− 가 올라선 날" = 그날 VI− > VI+ 이고 전날은 VI− ≤ VI+ 였던 날.
//   그날 종가에서 5·10·20거래일 뒤 종가까지 몇 % 움직였는지를 같은 기간 "모든 날"의 같은 거래일 수 뒤 움직임과 나란히 견준다(dchzone.js · sptzone.js 와 같은 틀).
// ADX 칸(adxzone.js 의 +DI · −DI) · 아룬 칸(aroonzone.js)과 생각이 비슷하고 같은 가격 기록에서 나와 서로 겹친다(고정 규칙 8) — 따로 센 근거로 보지 않는다.
// 서로 N거래일 이상 떨어진 날만 남긴 "겹침 없이" 비율에만 95% 윌슨 구간을 붙이고, 10번 미만이면 "표본 부족"(고정 규칙 7-4·7-5).
// 14 는 트레이딩뷰 기본값을 그대로 쓴 것 — 결과를 보고 바꾸지 않는다(고정 규칙 7-9).
// 지난 기록을 센 것일 뿐 — 신호·확률·예측·점수·순위·매수·매도 판단을 만들지 않는다. 커넥터·db 는 부르지 않는다(고른 기간·쪽만 localStorage "chart-vtx"). 글자는 textContent 로만 넣는다.
// dchzone.js 다음에 불러온다(#chartDch 바로 뒤에 놓음). vtxRows·vtxLine·vtxSide·vtxDays·vtxFwd·vtxApart·vtxWilson·vtxMed·vtxSum·vtxTable 은 node 로 테스트할 수 있다(다른 파일이 필요 없음).
const VTX_N = 14, VTX_HS = [5, 10, 20], VTX_SPANS = [["1년", 252], ["전체", 0]], VTX_NMIN = 10, VTX_LIST = 6;   // 표시용 값
// 확정 일봉 중 고가 · 저가 · 종가가 모두 있는 날만(오래된 날이 앞)
const vtxRows = rows => (Array.isArray(rows) ? rows : []).filter(x => x && !x.live && typeof x.d === "string" && [x.h, x.l, x.c].every(v => isFinite(v) && v > 0) && x.h >= x.l);
// 날마다 {p VI+, m VI−} — 앞 N+1 거래일이 안 찬 날(전날이 필요하므로 i ≥ N)은 null, TR 합이 0 이면 null
function vtxLine(R, n) {
  const N = n || VTX_N, out = R.map(() => null), vp = R.map(() => 0), vm = R.map(() => 0), tr = R.map(() => 0);
  for (let i = 1; i < R.length; i++) { const a = R[i], b = R[i - 1]; vp[i] = Math.abs(a.h - b.l); vm[i] = Math.abs(a.l - b.h); tr[i] = Math.max(a.h - a.l, Math.abs(a.h - b.c), Math.abs(a.l - b.c)); }
  for (let i = N; i < R.length; i++) { let P = 0, M = 0, T = 0; for (let j = i - N + 1; j <= i; j++) { P += vp[j]; M += vm[j]; T += tr[j]; } out[i] = T > 0 ? { p: P / T, m: M / T } : null; }
  return out;
}
// 그날 어느 쪽이 위인지 1(VI+ 위) · −1(VI− 위) · 0(같음), 값이 없으면 null
const vtxSide = (L, i) => (i < 0 || !L[i] ? null : L[i].p > L[i].m ? 1 : L[i].p < L[i].m ? -1 : 0);
// side "up" = VI+ 가 올라선 날, "down" = VI− 가 올라선 날. from 보다 앞 날은 세지 않음. 전날 값이 없으면 세지 않음
function vtxDays(L, side, from) { const out = [], k = side === "up" ? 1 : -1; for (let i = Math.max(1, from || 0); i < L.length; i++) { const q = vtxSide(L, i), p = vtxSide(L, i - 1); if (q !== k || p == null || p === k) continue; out.push(i); } return out; }
function vtxFwd(R, idx, h) { return idx.filter(i => i + h < R.length).map(i => (R[i + h].c / R[i].c - 1) * 100); }
function vtxApart(idx, h) { const out = []; idx.forEach(i => { if (!out.length || i - out[out.length - 1] >= h) out.push(i); }); return out; }
function vtxWilson(k, n, z) {
  if (!n) return null; const Z = z || 1.96, p = k / n, d = 1 + Z * Z / n, c = (p + Z * Z / (2 * n)) / d, w = Z * Math.sqrt(p * (1 - p) / n + Z * Z / (4 * n * n)) / d;
  return [Math.max(0, c - w), Math.min(1, c + w)];
}
const vtxMed = a => { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
function vtxSum(a) { const n = a.length, up = a.filter(v => v > 0).length; return { n, up, ratio: n ? up / n : null, med: vtxMed(a), mean: n ? a.reduce((s, v) => s + v, 0) / n : null }; }
// 한 종목 · 기간 한 벌. span = 최근 거래일 수(0 = 전부)
function vtxTable(rows, span) {
  const R = vtxRows(rows), need = VTX_N + 3; if (R.length < need) return { ok: false, R, n: R.length, need };
  const L = vtxLine(R), E = R.length - 1, now = L[E]; if (!now) return { ok: false, R, n: R.length, need, flat: true };
  const w0 = VTX_N + 1, from = span ? Math.max(w0, R.length - span) : w0;
  const all = []; for (let i = from; i <= E; i++) all.push(i);
  const top = vtxSide(L, E); let run = 0; if (top) for (let i = E; i >= 0 && vtxSide(L, i) === top; i--) run++;
  const inP = all.filter(i => vtxSide(L, i) === 1).length, inM = all.filter(i => vtxSide(L, i) === -1).length;
  const side = s => {
    const idx = vtxDays(L, s, from), last = idx.length ? idx[idx.length - 1] : null;
    return { idx, last, since: last == null ? null : E - last, after: last == null || last === E ? null : (R[E].c / R[last].c - 1) * 100,
      hs: VTX_HS.map(h => { const ap = vtxApart(idx.filter(i => i + h < R.length), h), as = vtxSum(vtxFwd(R, ap, h));
        return { h, sp: vtxSum(vtxFwd(R, idx, h)), apart: as, ci: as.n >= VTX_NMIN ? vtxWilson(as.up, as.n) : null, wait: idx.filter(i => i + h >= R.length).length }; }) };
  };
  return { ok: true, R, L, from, total: all.length, c: R[E].c, p: now.p, m: now.m, gap: now.p - now.m, top, run, inP, inM,
    prev: L[E - 1] || null, up: side("up"), down: side("down"), base: VTX_HS.map(h => vtxSum(vtxFwd(R, all, h))) };
}
if (typeof module !== "undefined") module.exports = { VTX_N, VTX_HS, VTX_NMIN, vtxRows, vtxLine, vtxSide, vtxDays, vtxFwd, vtxApart, vtxWilson, vtxMed, vtxSum, vtxTable };

if (typeof document !== "undefined" && typeof window !== "undefined") (function () {
  const KEY = "chart-vtx"; let span = 252, side = "up";
  try { const t = localStorage.getItem(KEY), v = /^\d+\|(up|down)$/.test(t || "") ? t.split("|") : []; if (VTX_SPANS.some(x => String(x[1]) === v[0])) span = +v[0]; if (v[1]) side = v[1]; } catch (e) { /* 기본 1년 · VI+ 가 올라선 날 */ }
  const pct = v => (v == null ? "–" : (Math.abs(v) < 0.05 ? "" : v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(1) + "%");
  const tone = v => (v == null || Math.abs(v) < 0.05 ? "" : v > 0 ? "up" : "down"), ymd = d => d.slice(2).replace(/-/g, "/"), per = r => (r == null ? "–" : Math.round(r * 100) + "%");
  const v3 = v => (v == null ? "–" : v.toFixed(3)), sg = v => (v == null ? "–" : (v < 0 ? "\u2212" : v > 0 ? "+" : "") + Math.abs(v).toFixed(3));
  const add = (to, tag, text, c) => { const x = document.createElement(tag); if (c) x.className = c; if (text != null) x.textContent = text; to.appendChild(x); return x; };
  const SIDES = [["VI+ 가 올라선 날", "up"], ["VI− 가 올라선 날", "down"]];
  const where = T => (T.top === 1 ? "VI+ 가 위" : T.top === -1 ? "VI− 가 위" : "두 선이 같음");
  function make() {
    const st = document.createElement("style"), B = "#chartVtx";
    st.textContent = B + "{align-items:stretch}" + B + " .vtxbig{font-size:15px;color:var(--ink);font-weight:500}" + B + " .vtxsegs{display:flex;flex-wrap:wrap;gap:8px}" + B + " .seg{align-self:flex-start;background:var(--bg);flex-wrap:wrap}" + B + " .seg button{min-height:40px;padding:6px 12px}"
      + B + " svg.vtxpic{width:100%;height:auto;display:block;margin:6px 0 2px}" + B + " .vtxkey{font-size:11px;color:var(--muted)}"
      + B + " table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:12.5px;margin:4px 0}" + B + " th," + B + " td{padding:7px 2px;text-align:right;border-bottom:1px solid var(--line);font-weight:500;vertical-align:top;overflow-wrap:anywhere}"
      + B + " thead th{font-size:11.5px;color:var(--soft)}" + B + " th:first-child{text-align:left;width:22%}" + B + " td small," + B + " th small{display:block;font-family:var(--body);font-size:10.5px;font-weight:400;color:var(--muted);line-height:1.35}" + B + " td.vtxm{font-weight:600}"
      + B + " tr[data-on] th{color:var(--ink);font-weight:700}" + B + " details summary{min-height:40px;display:flex;align-items:center;cursor:pointer;color:var(--soft)}" + B + " details summary::before{content:\"▸\";margin-right:6px}" + B + " details[open] summary::before{content:\"▾\"}";
    document.head.appendChild(st);
    const box = document.createElement("section"); box.id = "chartVtx"; box.className = "cdd"; box.setAttribute("aria-label", "보텍스 VI+ · VI− 가 엇갈린 날 뒤 움직임");
    box.addEventListener("click", e => {
      const n = e.target.closest("button[data-vtxn]"), s = e.target.closest("button[data-vtxs]"); if (!n && !s) return;
      if (n) span = +n.dataset.vtxn; else side = s.dataset.vtxs;
      try { localStorage.setItem(KEY, span + "|" + side); } catch (x) { /* 기억만 못 함 */ }
      paint(); const f = box.querySelector(n ? '[data-vtxn="' + span + '"]' : '[data-vtxs="' + side + '"]'); if (f) f.focus({ preventScroll: true });
    });
    return box;
  }
  const segOf = (to, label, list, cur, key) => { const g = add(to, "div", null, "seg"); g.setAttribute("role", "group"); g.setAttribute("aria-label", label);
    list.forEach(([t, v]) => { const x = add(g, "button", t); x.type = "button"; x.dataset[key] = String(v); x.setAttribute("aria-pressed", String(v === cur)); }); };
  // 최근 60거래일 VI+ · VI− 두 선 + 1.0 점선 + 엇갈린 날 동그라미
  function pic(to, T) {
    const Ls = T.L, R = T.R, E = R.length - 1, a = Math.max(VTX_N, E - 59), W = 340, H = 120, NS = "http://www.w3.org/2000/svg";
    let lo = Infinity, hi = -Infinity; for (let i = a; i <= E; i++) { if (!Ls[i]) continue; [Ls[i].p, Ls[i].m].forEach(v => { if (v < lo) lo = v; if (v > hi) hi = v; }); }
    if (lo > 1) lo = 1; if (hi < 1) hi = 1; if (!(hi > lo)) hi = lo + 0.01;
    const n = E - a + 1, x = i => 4 + (n > 1 ? (i - a) / (n - 1) : 0.5) * (W - 8), y = v => 10 + (hi - v) / (hi - lo) * (H - 20);
    const svg = document.createElementNS(NS, "svg"); svg.setAttribute("viewBox", "0 0 " + W + " " + H); svg.setAttribute("class", "vtxpic"); svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", "최근 " + n + "거래일 보텍스 VI+ · VI− 두 선"); to.appendChild(svg);
    const one = document.createElementNS(NS, "line"); one.setAttribute("x1", "4"); one.setAttribute("x2", String(W - 4)); one.setAttribute("y1", y(1).toFixed(1)); one.setAttribute("y2", y(1).toFixed(1));
    one.setAttribute("stroke", "var(--muted, #888)"); one.setAttribute("stroke-width", "1"); one.setAttribute("stroke-dasharray", "3 3"); svg.appendChild(one);
    const line = (get, col, wd) => { const pl = document.createElementNS(NS, "polyline"); let pts = ""; for (let i = a; i <= E; i++) { if (!Ls[i]) continue; pts += x(i).toFixed(1) + "," + y(get(i)).toFixed(1) + " "; }
      pl.setAttribute("points", pts.trim()); pl.setAttribute("fill", "none"); pl.setAttribute("stroke", col); pl.setAttribute("stroke-width", wd); svg.appendChild(pl); };
    line(i => Ls[i].p, "var(--up, #2e9e6a)", "1.6"); line(i => Ls[i].m, "var(--down, #d9534f)", "1.6");
    [["up", "var(--up, #2e9e6a)", "p"], ["down", "var(--down, #d9534f)", "m"]].forEach(([s, col, k]) => T[s].idx.filter(i => i >= a).forEach(i => { const c = document.createElementNS(NS, "circle");
      c.setAttribute("cx", x(i).toFixed(1)); c.setAttribute("cy", y(Ls[i][k]).toFixed(1)); c.setAttribute("r", "3.2"); c.setAttribute("fill", "none"); c.setAttribute("stroke", col); c.setAttribute("stroke-width", "1.8"); svg.appendChild(c); }));
    add(to, "p", "초록 선 = VI+, 빨강 선 = VI−, 점선 = 1.0. 초록 동그라미 = VI+ 가 올라선 날, 빨강 동그라미 = VI− 가 올라선 날. "
      + ymd(R[a].d) + " ~ " + ymd(R[E].d) + " (세로 " + lo.toFixed(2) + " ~ " + hi.toFixed(2) + ").", "vtxkey");
  }
  function paint() {
    if (typeof books === "undefined" || typeof state === "undefined") return;
    const after = ["chartDch", "chartSpt", "chartHak", "chartIch", "chartRoc", "chartObv", "chartCmf", "chartKlt", "chartAro", "chartCcz", "chartSkz", "chartPsr", "chartMfz", "chartRsz", "chartWky", "chartDrg", "chartVrl", "chartRsl", "chartBst", "chartDd"].map(i => document.getElementById(i)).find(x => x && x.parentNode); if (!after) return;
    const box = document.getElementById("chartVtx") || make(); if (after.nextElementSibling !== box) after.after(box);
    const sym = state.sym, b = sym ? books[sym] : null; if (!b || !b.rows) { box.hidden = true; box.textContent = ""; return; }
    const T = vtxTable(b.rows, span); box.hidden = false; box.textContent = ""; add(box, "b", "보텍스 VI+ · VI− 가 엇갈린 날 뒤 · " + sym);
    if (!T.ok) { add(box, "p", "기록이 모자랍니다", "vtxbig"); add(box, "p", T.flat ? "최근 " + VTX_N + "거래일 가격이 움직이지 않아(진짜 범위 합 0) 보텍스를 셀 수 없습니다." : "고가 · 저가 · 종가가 모두 있는 저장 일봉이 " + T.n + "일뿐이라 보텍스가 엇갈린 날을 아직 셀 수 없습니다(" + T.need + "일 이상일 때 셉니다).", "cddw"); return; }
    const R = T.R, E = R.length - 1;
    const big = add(box, "p", "보텍스(14) ", "vtxbig"); add(big, "span", where(T), T.top === 1 ? "up" : T.top === -1 ? "down" : ""); add(big, "span", (T.top ? " " + T.run + "거래일째" : ""));
    add(box, "p", ymd(R[E].d) + " — VI+ " + v3(T.p) + " · VI− " + v3(T.m) + " · 차이(VI+ − VI−) " + sg(T.gap) + (T.prev ? "(전날 " + sg(T.prev.p - T.prev.m) + ")" : "") + ". "
      + "VI+ 는 오늘 고가가 전날 저가에서 얼마나 멀리 올라갔는지, VI− 는 오늘 저가가 전날 고가에서 얼마나 멀리 내려갔는지를 최근 " + VTX_N + "거래일 진짜 범위(TR) 합으로 나눈 값입니다. 어느 쪽이 위인지는 지난 일봉으로 센 것일 뿐 앞으로의 방향이 아닙니다.");
    pic(box, T);
    const nU = T.up.idx.length, nD = T.down.idx.length;
    add(box, "p", (span && T.total === span ? "최근 1년" : span ? "저장된 기록 전체(1년보다 짧음)" : "저장된 전체") + "(" + ymd(R[T.from].d) + " ~ " + ymd(R[E].d) + ", " + T.total + "거래일) 동안 VI+ 가 위 " + T.inP + "일 · VI− 가 위 " + T.inM + "일, "
      + "VI+ 가 올라선 날 " + nU + "번 · VI− 가 올라선 날 " + nD + "번.");
    const w = add(box, "div", null, "vtxsegs"); segOf(w, "센 기간", VTX_SPANS, span, "vtxn"); segOf(w, "엇갈린 쪽", SIDES, side, "vtxs");
    const Z = T[side], lab = side === "up" ? "VI+ 가 VI− 위로 올라선 날" : "VI− 가 VI+ 위로 올라선 날";
    if (!Z.idx.length) add(box, "p", "이 기간에는 " + lab + "이 없었습니다. 견줄 기록이 없어 아래에는 모든 날의 움직임만 적습니다.", "cddw");
    else add(box, "p", "가장 최근 " + lab + ": " + ymd(R[Z.last].d) + (Z.since ? " — 그 뒤 " + Z.since + "거래일 동안 " + pct(Z.after) + "(" + ymd(R[E].d) + " 종가까지)." : " — 마지막 거래일입니다."), "cddn");
    const t = add(box, "table"); t.setAttribute("aria-label", lab + "과 모든 날의 며칠 뒤 등락");
    const hr = add(add(t, "thead"), "tr"); [["뒤", ""], [side === "up" ? "VI+ 올라선 날" : "VI− 올라선 날", "가운데 값"], ["오른 비율", "겹침 없이"], ["모든 날", "가운데 · 오른"]].forEach(([a, c]) => { const th = add(hr, "th", a); th.scope = "col"; if (c) add(th, "small", c); });
    const tb = add(t, "tbody");
    Z.hs.forEach((x, j) => {
      const tr = add(tb, "tr"), th = add(tr, "th", x.h + "거래일"); th.scope = "row"; add(th, "small", x.sp.n + "번" + (x.wait ? " · 대기 " + x.wait : ""));
      const a = add(tr, "td", pct(x.sp.med), "num vtxm " + tone(x.sp.med)); add(a, "small", x.sp.n ? "평균 " + pct(x.sp.mean) : "기록 없음");
      const r = add(tr, "td", per(x.sp.ratio), "num"); add(r, "small", !x.sp.n ? "" : x.apart.n < VTX_NMIN ? "표본 부족(" + x.apart.n + "번)" : per(x.apart.ratio) + " (" + per(x.ci[0]) + "~" + per(x.ci[1]) + ")");
      const base = T.base[j], c = add(tr, "td", pct(base.med), "num " + tone(base.med)); add(c, "small", "오른 " + per(base.ratio) + " · " + base.n + "번");
    });
    const few = Z.hs.filter(x => x.sp.n && x.apart.n < VTX_NMIN);
    if (few.length) add(box, "p", few.map(x => x.h + "거래일").join("·") + "은 서로 겹치지 않는 날이 " + VTX_NMIN + "번이 안 돼 구간을 계산하지 않았습니다(표본 부족). 이 표만으로 높다·낮다를 말하기 어렵습니다.", "cddw");
    const ok = Z.hs.filter(x => x.ci && x.ci[0] <= 0.5 && x.ci[1] >= 0.5);
    if (ok.length) add(box, "p", ok.map(x => x.h + "거래일").join("·") + "은 겹침 없이 센 오른 비율의 95% 구간에 50% 가 들어 있어 반반과 구별되지 않습니다.", "cddw");
    if (Z.idx.length) {
      const dt = add(box, "details"); add(dt, "summary", "최근 " + lab + " (" + Math.min(VTX_LIST, Z.idx.length) + "번)");
      const t2 = add(dt, "table"); t2.setAttribute("aria-label", "최근 " + lab);
      const h2 = add(add(t2, "thead"), "tr"); [["날", ""], ["VI+ · VI−", "그날"], ["5일 뒤", ""], ["20일 뒤", ""]].forEach(([a, c]) => { const th = add(h2, "th", a); th.scope = "col"; if (c) add(th, "small", c); });
      const tb2 = add(t2, "tbody");
      Z.idx.slice(-VTX_LIST).reverse().forEach(i => { const tr = add(tb2, "tr"), th = add(tr, "th", ymd(R[i].d), "num"); th.scope = "row";
        const cc = add(tr, "td", T.L[i].p.toFixed(2) + " · " + T.L[i].m.toFixed(2), "num"); add(cc, "small", "종가 " + (R[i].c >= 100 ? R[i].c.toFixed(2) : R[i].c.toFixed(3)));
        [5, 20].forEach(h => { const f = i + h < R.length ? (R[i + h].c / R[i].c - 1) * 100 : null; add(tr, "td", f == null ? "아직" : pct(f), "num " + tone(f)); }); });
    }
    const list = typeof stripOrder === "function" ? stripOrder().filter(s => books[s] && books[s].rows) : [];
    if (list.length > 1) {
      const dl = add(box, "details"); add(dl, "summary", "관심종목을 같은 기간으로 세면 (" + list.length + "종목)");
      const t3 = add(dl, "table"); t3.setAttribute("aria-label", "관심종목마다 지금 보텍스 어느 쪽이 위인지와 엇갈린 횟수");
      const h3 = add(add(t3, "thead"), "tr"); [["종목", "거래일"], ["지금", "위인 쪽"], ["차이", "VI+ − VI−"], ["엇갈림", "VI+ · VI−"]].forEach(([a, c]) => { const th = add(h3, "th", a); th.scope = "col"; if (c) add(th, "small", c); });
      const tb3 = add(t3, "tbody"); let diff = false;
      list.forEach(s => { const Q = s === sym ? T : vtxTable(books[s].rows, span), tr = add(tb3, "tr"), th = add(tr, "th", s); th.scope = "row"; if (s === sym) tr.dataset.on = "1";
        if (!Q.ok) { add(th, "small", (Q.n != null ? Q.n : Q.R.length) + "일"); add(tr, "td", "기록 부족", "").colSpan = 3; diff = true; return; }
        if (Q.total !== T.total) diff = true; add(th, "small", Q.total + "일");
        const v = add(tr, "td", Q.top === 1 ? "VI+" : Q.top === -1 ? "VI−" : "같음", "num " + (Q.top === 1 ? "up" : Q.top === -1 ? "down" : "")); if (Q.top) add(v, "small", Q.run + "일째");
        add(tr, "td", sg(Q.gap), "num");
        const k = add(tr, "td", Q.up.idx.length + " · " + Q.down.idx.length, "num"); const lastI = Math.max(Q.up.last == null ? -1 : Q.up.last, Q.down.last == null ? -1 : Q.down.last);
        if (lastI >= 0) add(k, "small", "최근 " + (lastI === Q.up.last ? "VI+" : "VI−") + " " + ymd(Q.R[lastI].d)); });
      add(dl, "p", "관심종목 목록 순서 그대로이며 순위가 아닙니다." + (diff ? " 거래일 수가 다른 종목은 기록이 짧아 지나온 시기가 다릅니다." : ""));
    }
    add(box, "small", "보텍스 지표(Vortex Indicator, 트레이딩뷰 기본값 길이 " + VTX_N + "): VM+ = |오늘 고가 − 전날 저가|, VM− = |오늘 저가 − 전날 고가|, 진짜 범위 TR = 오늘 고가 − 저가 · |고가 − 전날 종가| · |저가 − 전날 종가| 가운데 가장 큰 값. "
      + "VI+ = 최근 " + VTX_N + "거래일 VM+ 합 ÷ TR 합, VI− = VM− 합 ÷ TR 합. VI+ 가 올라선 날 = 그날 VI+ 가 VI− 보다 크고 전날은 그렇지 않았던 날, VI− 가 올라선 날은 그 반대. 값은 그날까지의 일봉만으로 셉니다. "
      + "ADX 칸(+DI · −DI) · 아룬 칸과 생각이 비슷하고 같은 가격 기록에서 나와 서로 겹치므로 따로 센 근거가 아닙니다. 두 선이 자주 엇갈리는 종목은 엇갈린 날이 많이 잡힙니다. "
      + "N거래일 뒤 = 그날 종가에서 N거래일 뒤 종가까지의 등락, 모든 날 = 센 기간의 모든 날에서 같은 N거래일 뒤 등락(견줄 기준). \"오른 비율\" 아래 작은 글씨 = 서로 N거래일 이상 떨어진 날만 남겨 센 비율과 95% 윌슨 구간(" + VTX_NMIN + "번 이상일 때만). 대기 = 아직 N거래일이 안 지난 날. "
      + "저장된 확정 일봉(분할 조정, 배당 미반영) " + R[0].d + " ~ " + R[E].d + " 기준이며 1년 = 최근 252거래일. 지난 기록을 센 것일 뿐 앞으로의 방향이나 확률이 아니며, 매수·매도 추천이 아닙니다.");
  }
  window.paintChartVtx = paint;
  if (typeof window.paintChartMon === "function") { const prev = window.paintChartMon; window.paintChartMon = function () { try { prev(); } finally { try { paint(); } catch (e) { /* 이 칸이 실패해도 차트는 그대로 */ } } }; }
})();
