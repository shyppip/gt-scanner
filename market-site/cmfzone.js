// cmfzone.js — 차트 탭 "차이킨 자금 흐름(CMF)이 0 을 넘나든 날 뒤 움직임" 칸 (2027-01-02 10:50 개발 작업, 후보 1·3 분석 기능의 새 지표).
// 차이킨 자금 흐름(Chaikin Money Flow, 관습값 20일):
//   그날 자리 값 MFM = ((종가 − 저가) − (고가 − 종가)) ÷ (고가 − 저가)  → 종가가 그날 고가에 붙으면 +1, 저가에 붙으면 −1, 가운데면 0(고가 = 저가인 날은 0).
//   CMF 20 = 최근 20거래일 (MFM × 거래량) 합 ÷ 최근 20거래일 거래량 합 → −1 ~ +1. 20일 거래량 합이 0 이면 값을 내지 않는다(null).
// "CMF 가 0 을 밑에서 위로 넘은 날"(전날 CMF ≤ 0, 그날 CMF > 0)과 "위에서 아래로 내려간 날"(전날 CMF ≥ 0, 그날 CMF < 0)을 찾아,
//   그날 종가에서 5·10·20거래일 뒤 종가까지 몇 % 움직였는지를 같은 기간 "모든 날"의 같은 거래일 수 뒤 움직임과 나란히 견준다(keltzone.js · aroonzone.js 와 같은 틀).
// MFI(mfizone.js)도 거래량과 가격을 함께 보므로 둘은 같은 기록에서 나와 서로 겹친다(고정 규칙 8) — 따로 센 근거로 보지 않는다.
// 20 · 0 은 관습값으로 고정(결과를 보고 바꾸지 않는다, 고정 규칙 7-9). 날짜 i 의 CMF 는 i 일까지의 일봉만으로 셈한다(node 누출 테스트, 고정 규칙 7-1).
// 서로 N거래일 이상 떨어진 날만 남긴 "겹침 없이" 비율에만 95% 윌슨 구간을 붙이고, 10번 미만이면 "표본 부족"(고정 규칙 7-4·7-5).
// 지난 기록을 센 것일 뿐 — 신호·확률·예측·점수·순위·매수·매도 판단을 만들지 않는다. 커넥터·db 는 부르지 않는다(고른 기간·쪽만 localStorage "chart-cmf"). 글자는 textContent 로만 넣는다.
// keltzone.js 다음에 불러온다(#chartKlt 바로 뒤에 놓음). cmfRows·cmfMfm·cmfLine·cmfDays·cmfFwd·cmfApart·cmfWilson·cmfMed·cmfSum·cmfZone·cmfTable 은 node 로 테스트할 수 있다.
const CMF_N = 20, CMF_HS = [5, 10, 20], CMF_SPANS = [["1년", 252], ["전체", 0]], CMF_NMIN = 10, CMF_LIST = 6;   // 관습값 · 표시용 값
// 확정 일봉 중 고가 · 저가 · 종가 · 거래량이 모두 있는 날만(오래된 날이 앞)
const cmfRows = rows => (Array.isArray(rows) ? rows : []).filter(x => x && !x.live && typeof x.d === "string" && isFinite(x.c) && x.c > 0 && isFinite(x.h) && isFinite(x.l) && x.h > 0 && x.l > 0 && x.h >= x.l && isFinite(x.v) && x.v >= 0);
// 그날 자리 값(−1 ~ +1). 고가 = 저가면 0
const cmfMfm = r => (r.h > r.l ? ((r.c - r.l) - (r.h - r.c)) / (r.h - r.l) : 0);
// 날마다 CMF(값이 아직 없으면 null). i 번째 값은 i−N+1 ~ i 날만 씀
function cmfLine(R, n) {
  const N = n || CMF_N, out = R.map(() => null); if (R.length < N) return out;
  let mv = 0, vv = 0;
  for (let i = 0; i < R.length; i++) {
    mv += cmfMfm(R[i]) * R[i].v; vv += R[i].v;
    if (i >= N) { mv -= cmfMfm(R[i - N]) * R[i - N].v; vv -= R[i - N].v; }
    if (i >= N - 1) { if (vv > 0) { let v = mv / vv; if (Math.abs(v) < 1e-12) v = 0; out[i] = Math.max(-1, Math.min(1, v)); } }
  }
  return out;
}
// side "up" = 0 을 밑에서 위로 넘은 날, "down" = 위에서 아래로 내려간 날
function cmfDays(C, side, from) { const out = []; for (let i = Math.max(1, from || 0); i < C.length; i++) { const p = C[i - 1], q = C[i]; if (p == null || q == null) continue;
  if (side === "up" ? p <= 0 && q > 0 : p >= 0 && q < 0) out.push(i); } return out; }
function cmfFwd(R, idx, h) { return idx.filter(i => i + h < R.length).map(i => (R[i + h].c / R[i].c - 1) * 100); }
function cmfApart(idx, h) { const out = []; idx.forEach(i => { if (!out.length || i - out[out.length - 1] >= h) out.push(i); }); return out; }
function cmfWilson(k, n, z) {
  if (!n) return null; const Z = z || 1.96, p = k / n, d = 1 + Z * Z / n, c = (p + Z * Z / (2 * n)) / d, w = Z * Math.sqrt(p * (1 - p) / n + Z * Z / (4 * n * n)) / d;
  return [Math.max(0, c - w), Math.min(1, c + w)];
}
const cmfMed = a => { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
function cmfSum(a) { const n = a.length, up = a.filter(v => v > 0).length; return { n, up, ratio: n ? up / n : null, med: cmfMed(a), mean: n ? a.reduce((s, v) => s + v, 0) / n : null }; }
// "plus" 0 위 · "minus" 0 밑 · "zero" 딱 0 · "" 값 없음
const cmfZone = v => (v == null ? "" : v > 0 ? "plus" : v < 0 ? "minus" : "zero");
// 한 종목 · 기간 한 벌. span = 최근 거래일 수(0 = 전부)
function cmfTable(rows, span) {
  const R = cmfRows(rows), warm = CMF_N - 1, need = CMF_N + 1; if (R.length < need) return { ok: false, R, n: R.length, need };
  const C = cmfLine(R), L = R.length - 1, from = span ? Math.max(warm, R.length - span) : warm;
  const all = []; for (let i = from; i <= L; i++) all.push(i);
  const zn = cmfZone(C[L]); let run = 0; for (let i = L; i >= 0 && C[i] != null && cmfZone(C[i]) === zn; i--) run++;
  const plusDays = all.filter(i => C[i] != null && C[i] > 0).length, minusDays = all.filter(i => C[i] != null && C[i] < 0).length;
  let lo = Infinity, hi = -Infinity; all.forEach(i => { if (C[i] != null) { if (C[i] < lo) lo = C[i]; if (C[i] > hi) hi = C[i]; } });
  const side = s => {
    const idx = cmfDays(C, s, from), last = idx.length ? idx[idx.length - 1] : null;
    return { idx, last, since: last == null ? null : L - last, after: last == null || last === L ? null : (R[L].c / R[last].c - 1) * 100,
      hs: CMF_HS.map(h => { const ap = cmfApart(idx.filter(i => i + h < R.length), h), as = cmfSum(cmfFwd(R, ap, h));
        return { h, sp: cmfSum(cmfFwd(R, idx, h)), apart: as, ci: as.n >= CMF_NMIN ? cmfWilson(as.up, as.n) : null, wait: idx.filter(i => i + h >= R.length).length }; }) };
  };
  return { ok: true, R, C, from, total: all.length, c: R[L].c, cmf: C[L], mfm: cmfMfm(R[L]), zone: zn, run, plusDays, minusDays, lo: isFinite(lo) ? lo : null, hi: isFinite(hi) ? hi : null,
    up: side("up"), down: side("down"), base: CMF_HS.map(h => cmfSum(cmfFwd(R, all, h))) };
}
if (typeof module !== "undefined") module.exports = { CMF_N, CMF_HS, CMF_NMIN, cmfRows, cmfMfm, cmfLine, cmfDays, cmfFwd, cmfApart, cmfWilson, cmfMed, cmfSum, cmfZone, cmfTable };

if (typeof document !== "undefined" && typeof window !== "undefined") (function () {
  const KEY = "chart-cmf"; let span = 252, side = "up";
  try { const t = localStorage.getItem(KEY), v = /^\d+\|(up|down)$/.test(t || "") ? t.split("|") : []; if (CMF_SPANS.some(x => String(x[1]) === v[0])) span = +v[0]; if (v[1]) side = v[1]; } catch (e) { /* 기본 1년 · 위로 넘은 날 */ }
  const pct = v => (v == null ? "–" : (Math.abs(v) < 0.05 ? "" : v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(1) + "%");
  const tone = v => (v == null || Math.abs(v) < 0.05 ? "" : v > 0 ? "up" : "down"), ymd = d => d.slice(2).replace(/-/g, "/"), per = r => (r == null ? "–" : Math.round(r * 100) + "%");
  const num = v => (v == null ? "–" : (v < 0 ? "\u2212" : v > 0 ? "+" : "") + Math.abs(v).toFixed(2));
  const money = v => (v == null ? "–" : v >= 100 ? v.toFixed(2) : v >= 1 ? v.toFixed(3) : v.toPrecision(3));
  const add = (to, tag, text, c) => { const x = document.createElement(tag); if (c) x.className = c; if (text != null) x.textContent = text; to.appendChild(x); return x; };
  const SIDES = [["0 위로 넘은 날", "up"], ["0 밑으로 내려간 날", "down"]];
  const zoneName = z => (z === "plus" ? "CMF 가 0 위(사는 쪽 흐름이 많음)" : z === "minus" ? "CMF 가 0 밑(파는 쪽 흐름이 많음)" : "CMF 가 딱 0");
  const zoneShort = z => (z === "plus" ? "0 위" : z === "minus" ? "0 밑" : "0");
  function make() {
    const st = document.createElement("style"), B = "#chartCmf";
    st.textContent = B + "{align-items:stretch}" + B + " .cmfbig{font-size:15px;color:var(--ink);font-weight:500}" + B + " .cmfsegs{display:flex;flex-wrap:wrap;gap:8px}" + B + " .seg{align-self:flex-start;background:var(--bg);flex-wrap:wrap}" + B + " .seg button{min-height:40px;padding:6px 12px}"
      + B + " svg.cmfpic{width:100%;height:auto;display:block;margin:6px 0 2px}" + B + " .cmfkey{font-size:11px;color:var(--muted)}"
      + B + " table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:12.5px;margin:4px 0}" + B + " th," + B + " td{padding:7px 2px;text-align:right;border-bottom:1px solid var(--line);font-weight:500;vertical-align:top;overflow-wrap:anywhere}"
      + B + " thead th{font-size:11.5px;color:var(--soft)}" + B + " th:first-child{text-align:left;width:22%}" + B + " td small," + B + " th small{display:block;font-family:var(--body);font-size:10.5px;font-weight:400;color:var(--muted);line-height:1.35}" + B + " td.cmfm{font-weight:600}"
      + B + " tr[data-on] th{color:var(--ink);font-weight:700}" + B + " details summary{min-height:40px;display:flex;align-items:center;cursor:pointer;color:var(--soft)}" + B + " details summary::before{content:\"▸\";margin-right:6px}" + B + " details[open] summary::before{content:\"▾\"}";
    document.head.appendChild(st);
    const box = document.createElement("section"); box.id = "chartCmf"; box.className = "cdd"; box.setAttribute("aria-label", "차이킨 자금 흐름이 0 을 넘나든 날 뒤 움직임");
    box.addEventListener("click", e => {
      const n = e.target.closest("button[data-cmfn]"), s = e.target.closest("button[data-cmfs]"); if (!n && !s) return;
      if (n) span = +n.dataset.cmfn; else side = s.dataset.cmfs;
      try { localStorage.setItem(KEY, span + "|" + side); } catch (x) { /* 기억만 못 함 */ }
      paint(); const f = box.querySelector(n ? '[data-cmfn="' + span + '"]' : '[data-cmfs="' + side + '"]'); if (f) f.focus({ preventScroll: true });
    });
    return box;
  }
  const segOf = (to, label, list, cur, key) => { const g = add(to, "div", null, "seg"); g.setAttribute("role", "group"); g.setAttribute("aria-label", label);
    list.forEach(([t, v]) => { const x = add(g, "button", t); x.type = "button"; x.dataset[key] = String(v); x.setAttribute("aria-pressed", String(v === cur)); }); };
  // 최근 60거래일 CMF 막대(0 기준 위 초록 · 아래 빨강) + 넘나든 날 동그라미. 세로는 그 60일의 가장 큰 |CMF|(최소 0.1)
  function pic(to, T) {
    const C = T.C, R = T.R, L = R.length - 1, a = Math.max(0, L - 59), W = 340, H = 110, NS = "http://www.w3.org/2000/svg";
    let m = 0.1; for (let i = a; i <= L; i++) if (C[i] != null && Math.abs(C[i]) > m) m = Math.abs(C[i]);
    const n = L - a + 1, bw = (W - 8) / n, x = i => 4 + (i - a) * bw, y = v => H / 2 - v / m * (H / 2 - 6);
    const svg = document.createElementNS(NS, "svg"); svg.setAttribute("viewBox", "0 0 " + W + " " + H); svg.setAttribute("class", "cmfpic"); svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", "최근 " + n + "거래일 차이킨 자금 흐름 막대(0 선 기준)"); to.appendChild(svg);
    const z = document.createElementNS(NS, "line"); z.setAttribute("x1", "4"); z.setAttribute("x2", String(W - 4)); z.setAttribute("y1", String(H / 2)); z.setAttribute("y2", String(H / 2)); z.setAttribute("stroke", "var(--muted)"); z.setAttribute("stroke-width", "1"); svg.appendChild(z);
    for (let i = a; i <= L; i++) { if (C[i] == null || C[i] === 0) continue; const r = document.createElementNS(NS, "rect"), top = Math.min(y(C[i]), H / 2), h = Math.abs(y(C[i]) - H / 2);
      r.setAttribute("x", (x(i) + bw * 0.15).toFixed(1)); r.setAttribute("width", Math.max(1, bw * 0.7).toFixed(1)); r.setAttribute("y", top.toFixed(1)); r.setAttribute("height", Math.max(0.5, h).toFixed(1));
      r.setAttribute("fill", C[i] > 0 ? "var(--up, #2e9e6a)" : "var(--down, #d9534f)"); r.setAttribute("opacity", "0.75"); svg.appendChild(r); }
    [["up", "var(--up, #2e9e6a)"], ["down", "var(--down, #d9534f)"]].forEach(([s, col]) => T[s].idx.filter(i => i >= a).forEach(i => { const c = document.createElementNS(NS, "circle");
      c.setAttribute("cx", (x(i) + bw / 2).toFixed(1)); c.setAttribute("cy", s === "up" ? "6" : String(H - 6)); c.setAttribute("r", "3"); c.setAttribute("fill", "none"); c.setAttribute("stroke", col); c.setAttribute("stroke-width", "1.8"); svg.appendChild(c); }));
    add(to, "p", "막대 = 그날 CMF(가운데 선 = 0, 초록 = 0 위 · 빨강 = 0 밑). 위쪽 초록 동그라미 = 0 을 위로 넘은 날, 아래쪽 빨강 동그라미 = 0 밑으로 내려간 날. " + ymd(R[a].d) + " ~ " + ymd(R[L].d) + " (세로 ±" + m.toFixed(2) + ").", "cmfkey");
  }
  function paint() {
    if (typeof books === "undefined" || typeof state === "undefined") return;
    const after = ["chartKlt", "chartAro", "chartCcz", "chartSkz", "chartPsr", "chartMfz", "chartRsz", "chartWky", "chartDrg", "chartVrl", "chartRsl", "chartBst", "chartDd"].map(i => document.getElementById(i)).find(x => x && x.parentNode); if (!after) return;
    const box = document.getElementById("chartCmf") || make(); if (after.nextElementSibling !== box) after.after(box);
    const sym = state.sym, b = sym ? books[sym] : null; if (!b || !b.rows) { box.hidden = true; box.textContent = ""; return; }
    const T = cmfTable(b.rows, span); box.hidden = false; box.textContent = ""; add(box, "b", "차이킨 자금 흐름(CMF)이 0 을 넘나든 날 뒤 · " + sym);
    if (!T.ok) { add(box, "p", "기록이 모자랍니다", "cmfbig"); add(box, "p", "고가 · 저가 · 종가 · 거래량이 모두 있는 저장 일봉이 " + T.n + "일뿐이라 CMF 를 아직 셀 수 없습니다(" + T.need + "일 이상일 때 셉니다).", "cddw"); return; }
    const R = T.R, L = R.length - 1;
    if (T.cmf == null) { add(box, "p", "최근 " + CMF_N + "거래일 거래량이 모두 0 이라 CMF 를 셀 수 없습니다.", "cddw"); return; }
    const big = add(box, "p", zoneName(T.zone) + " · ", "cmfbig"); add(big, "span", T.run + "거래일째", "num");
    add(box, "p", ymd(R[L].d) + " CMF " + CMF_N + " = " + num(T.cmf) + "(−1 ~ +1) · 그날 종가 " + money(T.c) + " 은 그날 고가 · 저가 사이 자리 값 " + num(T.mfm) + "(+1 = 고가, −1 = 저가). "
      + "센 기간 CMF 범위 " + num(T.lo) + " ~ " + num(T.hi) + ". CMF 는 날마다 종가가 그날 폭의 위쪽에서 끝났는지 아래쪽에서 끝났는지를 거래량으로 가중해 " + CMF_N + "일 동안 모은 값입니다.");
    pic(box, T);
    const nU = T.up.idx.length, nD = T.down.idx.length;
    add(box, "p", (span && T.total === span ? "최근 1년" : span ? "저장된 기록 전체(1년보다 짧음)" : "저장된 전체") + "(" + ymd(R[T.from].d) + " ~ " + ymd(R[L].d) + ", " + T.total + "거래일) 동안 CMF 가 0 위였던 날 " + T.plusDays + "일 · 0 밑이었던 날 " + T.minusDays + "일, "
      + "0 을 위로 넘은 날 " + nU + "번 · 0 밑으로 내려간 날 " + nD + "번.");
    const w = add(box, "div", null, "cmfsegs"); segOf(w, "센 기간", CMF_SPANS, span, "cmfn"); segOf(w, "넘은 쪽", SIDES, side, "cmfs");
    const Z = T[side], lab = side === "up" ? "CMF 가 0 을 밑에서 위로 넘은 날" : "CMF 가 0 을 위에서 밑으로 내려간 날";
    if (!Z.idx.length) add(box, "p", "이 기간에는 " + lab + "이 없었습니다. 견줄 기록이 없어 아래에는 모든 날의 움직임만 적습니다.", "cddw");
    else add(box, "p", "가장 최근 " + lab + ": " + ymd(R[Z.last].d) + (Z.since ? " — 그 뒤 " + Z.since + "거래일 동안 " + pct(Z.after) + "(" + ymd(R[L].d) + " 종가까지)." : " — 마지막 거래일입니다."), "cddn");
    const t = add(box, "table"); t.setAttribute("aria-label", lab + "과 모든 날의 며칠 뒤 등락");
    const hr = add(add(t, "thead"), "tr"); [["뒤", ""], [side === "up" ? "0 위로 넘은 날" : "0 밑으로 간 날", "가운데 값"], ["오른 비율", "겹침 없이"], ["모든 날", "가운데 · 오른"]].forEach(([a, c]) => { const th = add(hr, "th", a); th.scope = "col"; if (c) add(th, "small", c); });
    const tb = add(t, "tbody");
    Z.hs.forEach((x, j) => {
      const tr = add(tb, "tr"), th = add(tr, "th", x.h + "거래일"); th.scope = "row"; add(th, "small", x.sp.n + "번" + (x.wait ? " · 대기 " + x.wait : ""));
      const a = add(tr, "td", pct(x.sp.med), "num cmfm " + tone(x.sp.med)); add(a, "small", x.sp.n ? "평균 " + pct(x.sp.mean) : "기록 없음");
      const r = add(tr, "td", per(x.sp.ratio), "num"); add(r, "small", !x.sp.n ? "" : x.apart.n < CMF_NMIN ? "표본 부족(" + x.apart.n + "번)" : per(x.apart.ratio) + " (" + per(x.ci[0]) + "~" + per(x.ci[1]) + ")");
      const base = T.base[j], c = add(tr, "td", pct(base.med), "num " + tone(base.med)); add(c, "small", "오른 " + per(base.ratio) + " · " + base.n + "번");
    });
    const few = Z.hs.filter(x => x.sp.n && x.apart.n < CMF_NMIN);
    if (few.length) add(box, "p", few.map(x => x.h + "거래일").join("·") + "은 서로 겹치지 않는 날이 " + CMF_NMIN + "번이 안 돼 구간을 계산하지 않았습니다(표본 부족). 이 표만으로 높다·낮다를 말하기 어렵습니다.", "cddw");
    const ok = Z.hs.filter(x => x.ci && x.ci[0] <= 0.5 && x.ci[1] >= 0.5);
    if (ok.length) add(box, "p", ok.map(x => x.h + "거래일").join("·") + "은 겹침 없이 센 오른 비율의 95% 구간에 50% 가 들어 있어 반반과 구별되지 않습니다.", "cddw");
    if (Z.idx.length) {
      const dt = add(box, "details"); add(dt, "summary", "최근 " + lab + " (" + Math.min(CMF_LIST, Z.idx.length) + "번)");
      const t2 = add(dt, "table"); t2.setAttribute("aria-label", "최근 " + lab);
      const h2 = add(add(t2, "thead"), "tr"); [["날", "그날 CMF"], ["그날 종가", ""], ["5일 뒤", ""], ["20일 뒤", ""]].forEach(([a, c]) => { const th = add(h2, "th", a); th.scope = "col"; if (c) add(th, "small", c); });
      const tb2 = add(t2, "tbody");
      Z.idx.slice(-CMF_LIST).reverse().forEach(i => { const tr = add(tb2, "tr"), th = add(tr, "th", ymd(R[i].d), "num"); th.scope = "row"; add(th, "small", num(T.C[i]));
        add(tr, "td", money(R[i].c), "num"); [5, 20].forEach(h => { const f = i + h < R.length ? (R[i + h].c / R[i].c - 1) * 100 : null; add(tr, "td", f == null ? "아직" : pct(f), "num " + tone(f)); }); });
    }
    const list = typeof stripOrder === "function" ? stripOrder().filter(s => books[s] && books[s].rows) : [];
    if (list.length > 1) {
      const dl = add(box, "details"); add(dl, "summary", "관심종목을 같은 기간으로 세면 (" + list.length + "종목)");
      const t3 = add(dl, "table"); t3.setAttribute("aria-label", "관심종목마다 지금 CMF 와 0 을 넘나든 횟수");
      const h3 = add(add(t3, "thead"), "tr"); [["종목", "거래일"], ["지금 CMF", "0 위 · 밑 · 며칠째"], ["위로 넘은", "번"], ["밑으로 간", "번"]].forEach(([a, c]) => { const th = add(h3, "th", a); th.scope = "col"; if (c) add(th, "small", c); });
      const tb3 = add(t3, "tbody"); let diff = false;
      list.forEach(s => { const Q = s === sym ? T : cmfTable(books[s].rows, span), tr = add(tb3, "tr"), th = add(tr, "th", s); th.scope = "row"; if (s === sym) tr.dataset.on = "1";
        if (!Q.ok || Q.cmf == null) { add(th, "small", (Q.n != null ? Q.n : Q.R.length) + "일"); add(tr, "td", "기록 부족", "").colSpan = 3; diff = true; return; }
        if (Q.total !== T.total) diff = true; add(th, "small", Q.total + "일"); const v = add(tr, "td", num(Q.cmf), "num " + (Q.cmf > 0 ? "up" : Q.cmf < 0 ? "down" : "")); add(v, "small", zoneShort(Q.zone) + " · " + Q.run + "일째");
        add(tr, "td", String(Q.up.idx.length), "num"); add(tr, "td", String(Q.down.idx.length), "num"); });
      add(dl, "p", "관심종목 목록 순서 그대로이며 순위가 아닙니다." + (diff ? " 거래일 수가 다른 종목은 기록이 짧아 지나온 시기가 다릅니다." : ""));
    }
    add(box, "small", "차이킨 자금 흐름(CMF " + CMF_N + "): 그날 자리 값 = ((종가 − 저가) − (고가 − 종가)) ÷ (고가 − 저가)(고가 = 저가인 날은 0), CMF = 최근 " + CMF_N + "거래일 (자리 값 × 거래량) 합 ÷ 같은 " + CMF_N + "거래일 거래량 합. "
      + "0 위로 넘은 날 = 전날 CMF ≤ 0 이고 그날 CMF > 0, 0 밑으로 내려간 날 = 전날 CMF ≥ 0 이고 그날 CMF < 0. 그날의 CMF 는 그날까지의 일봉만으로 셉니다. "
      + CMF_N + "일 · 0 선은 관습값으로 고정했으며 이 종목에 맞춰 고른 값이 아닙니다. 종가가 그날 폭의 어디에서 끝났는지만 보므로 전날 대비 갭은 반영하지 않습니다. MFI(거래량을 함께 본 RSI)와 같은 가격 · 거래량 기록에서 나와 서로 겹치므로 따로 센 근거가 아닙니다. "
      + "N거래일 뒤 = 그날 종가에서 N거래일 뒤 종가까지의 등락, 모든 날 = 센 기간의 모든 날에서 같은 N거래일 뒤 등락(견줄 기준). \"오른 비율\" 아래 작은 글씨 = 서로 N거래일 이상 떨어진 날만 남겨 센 비율과 95% 윌슨 구간(" + CMF_NMIN + "번 이상일 때만). 대기 = 아직 N거래일이 안 지난 날. "
      + "저장된 확정 일봉(분할 조정, 배당 미반영) " + R[0].d + " ~ " + R[L].d + " 기준이며 1년 = 최근 252거래일. 지난 기록을 센 것일 뿐 앞으로의 방향이나 확률이 아니며, 매수·매도 추천이 아닙니다.");
  }
  window.paintChartCmf = paint;
  if (typeof window.paintChartMon === "function") { const prev = window.paintChartMon; window.paintChartMon = function () { try { prev(); } finally { try { paint(); } catch (e) { /* 이 칸이 실패해도 차트는 그대로 */ } } }; }
})();
