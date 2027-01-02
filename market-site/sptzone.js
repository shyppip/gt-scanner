// sptzone.js — 차트 탭 "슈퍼트렌드 선이 뒤집힌 날 뒤 움직임" 칸 (2027-01-02 17:52 개발 작업, 후보 1·3 분석 기능의 새 지표).
// 슈퍼트렌드(Supertrend) — 트레이딩뷰 기본값(ATR 10 · 배수 3 · 가운데값 = (고가 + 저가) ÷ 2)과 같은 셈:
//   아래 띠 기본 = 가운데값 − 3 × ATR10, 위 띠 기본 = 가운데값 + 3 × ATR10 (ATR 은 indicators.js 의 atrOf(rows, 10) — Wilder 방식을 그대로 부름).
//   아래 띠 = 전날 종가 > 전날 아래 띠 이면 max(오늘 기본, 전날 아래 띠), 아니면 오늘 기본 (올라가기만 하다가 종가가 깨면 새로 시작).
//   위 띠 = 전날 종가 < 전날 위 띠 이면 min(오늘 기본, 전날 위 띠), 아니면 오늘 기본.
//   방향: 처음은 위쪽(1). 위쪽이던 날 종가 < 전날 아래 띠 → 아래쪽(−1), 아래쪽이던 날 종가 > 전날 위 띠 → 위쪽(1).
//   선 = 위쪽이면 아래 띠(종가 밑에 깔림), 아래쪽이면 위 띠(종가 위에 놓임).
//   날짜 i 의 값은 i 일까지의 일봉만으로 정해진다(뒤의 날을 쓰지 않음 — node 누출 테스트, 고정 규칙 7-1).
//   ATR 과 띠가 저장된 첫날부터 이어 받으므로 ATR 이 처음 나온 뒤 SPT_WARM(20)거래일은 뒤집힌 날로 세지 않는다.
// "위쪽으로 뒤집힌 날"(전날 아래쪽, 그날 위쪽)과 "아래쪽으로 뒤집힌 날"을 찾아,
//   그날 종가에서 5·10·20거래일 뒤 종가까지 몇 % 움직였는지를 같은 기간 "모든 날"의 같은 거래일 수 뒤 움직임과 나란히 견준다(hazone.js · ichzone.js 와 같은 틀).
// 지금 방향 · 며칠째 · 선 값 · 종가와 선 사이 거리(% 와 ATR 몇 배)도 사실로만 적는다.
// 이동평균(mav.js) · SAR(sarzone.js) · 켈트너(keltzone.js) · 하이킨아시(hazone.js) 칸과 같은 가격 기록에서 나와 서로 겹친다(고정 규칙 8) — 따로 센 근거로 보지 않는다.
// 서로 N거래일 이상 떨어진 날만 남긴 "겹침 없이" 비율에만 95% 윌슨 구간을 붙이고, 10번 미만이면 "표본 부족"(고정 규칙 7-4·7-5).
// 10 · 3 은 트레이딩뷰 기본값을 그대로 쓴 것이고, 20 은 시작값 영향을 줄이는 표시용 값 — 결과를 보고 바꾸지 않는다(고정 규칙 7-9).
// 지난 기록을 센 것일 뿐 — 신호·확률·예측·점수·순위·매수·매도 판단 · 손절선을 만들지 않는다. 커넥터·db 는 부르지 않는다(고른 기간·쪽만 localStorage "chart-spt"). 글자는 textContent 로만 넣는다.
// hazone.js 다음에 불러온다(#chartHak 바로 뒤에 놓음). sptRows·sptLine·sptDays·sptFwd·sptApart·sptWilson·sptMed·sptSum·sptTable 은 node 로 테스트할 수 있다(atrOf 가 전역에 있어야 함).
const SPT_N = 10, SPT_M = 3, SPT_WARM = 20, SPT_HS = [5, 10, 20], SPT_SPANS = [["1년", 252], ["전체", 0]], SPT_NMIN = 10, SPT_LIST = 6;   // 표시용 값
// 확정 일봉 중 고가 · 저가 · 종가가 모두 있는 날만(오래된 날이 앞)
const sptRows = rows => (Array.isArray(rows) ? rows : []).filter(x => x && !x.live && typeof x.d === "string" && [x.h, x.l, x.c].every(v => isFinite(v) && v > 0) && x.h >= x.l);
// 날마다 {lo 아래 띠, hi 위 띠, k 1 위쪽 | −1 아래쪽, v 선 값, a ATR} — ATR 이 없는 앞날은 null. s0 = ATR 이 처음 나온 날
function sptLine(R, n, m) {
  const N = n || SPT_N, M = m || SPT_M, A = typeof atrOf === "function" ? atrOf(R, N) : R.map(() => null), out = R.map(() => null);
  let p = null, s0 = -1;
  for (let i = 0; i < R.length; i++) {
    if (A[i] == null) continue; if (s0 < 0) s0 = i;
    const mid = (R[i].h + R[i].l) / 2, bl = mid - M * A[i], bh = mid + M * A[i];
    let lo = bl, hi = bh, k = 1;
    if (p) { const pc = R[i - 1].c; lo = pc > p.lo ? Math.max(bl, p.lo) : bl; hi = pc < p.hi ? Math.min(bh, p.hi) : bh;
      k = p.k === -1 && R[i].c > p.hi ? 1 : p.k === 1 && R[i].c < p.lo ? -1 : p.k; }
    p = out[i] = { lo, hi, k, v: k === 1 ? lo : hi, a: A[i] };
  }
  return { L: out, s0 };
}
// side "up" = 아래쪽 → 위쪽으로 뒤집힌 날, "down" = 위쪽 → 아래쪽. from 보다 앞 날과 ATR 시작 뒤 SPT_WARM 일은 세지 않음
function sptDays(S, side, from) { const out = [], L = S.L; if (S.s0 < 0) return out; for (let i = Math.max(S.s0 + SPT_WARM, S.s0 + 1, from || 0); i < L.length; i++) { const p = L[i - 1], q = L[i]; if (!p || !q) continue;
  if (side === "up" ? p.k === -1 && q.k === 1 : p.k === 1 && q.k === -1) out.push(i); } return out; }
function sptFwd(R, idx, h) { return idx.filter(i => i + h < R.length).map(i => (R[i + h].c / R[i].c - 1) * 100); }
function sptApart(idx, h) { const out = []; idx.forEach(i => { if (!out.length || i - out[out.length - 1] >= h) out.push(i); }); return out; }
function sptWilson(k, n, z) {
  if (!n) return null; const Z = z || 1.96, p = k / n, d = 1 + Z * Z / n, c = (p + Z * Z / (2 * n)) / d, w = Z * Math.sqrt(p * (1 - p) / n + Z * Z / (4 * n * n)) / d;
  return [Math.max(0, c - w), Math.min(1, c + w)];
}
const sptMed = a => { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
function sptSum(a) { const n = a.length, up = a.filter(v => v > 0).length; return { n, up, ratio: n ? up / n : null, med: sptMed(a), mean: n ? a.reduce((s, v) => s + v, 0) / n : null }; }
// 한 종목 · 기간 한 벌. span = 최근 거래일 수(0 = 전부)
function sptTable(rows, span) {
  const R = sptRows(rows), need = SPT_N + SPT_WARM + 2; if (R.length < need) return { ok: false, R, n: R.length, need };
  const S = sptLine(R), L = R.length - 1; if (S.s0 < 0 || !S.L[L]) return { ok: false, R, n: R.length, need };
  const w0 = S.s0 + SPT_WARM, from = span ? Math.max(w0, R.length - span) : w0;
  const all = []; for (let i = from; i <= L; i++) all.push(i);
  const now = S.L[L], k = now.k; let run = 0; for (let i = L; i >= S.s0 && S.L[i] && S.L[i].k === k; i--) run++;
  const upDays = all.filter(i => S.L[i].k === 1).length, downDays = all.filter(i => S.L[i].k === -1).length;
  const gap = (R[L].c / now.v - 1) * 100, gapAtr = (R[L].c - now.v) / now.a;
  const side = s => {
    const idx = sptDays(S, s, from), last = idx.length ? idx[idx.length - 1] : null;
    return { idx, last, since: last == null ? null : L - last, after: last == null || last === L ? null : (R[L].c / R[last].c - 1) * 100,
      hs: SPT_HS.map(h => { const ap = sptApart(idx.filter(i => i + h < R.length), h), as = sptSum(sptFwd(R, ap, h));
        return { h, sp: sptSum(sptFwd(R, idx, h)), apart: as, ci: as.n >= SPT_NMIN ? sptWilson(as.up, as.n) : null, wait: idx.filter(i => i + h >= R.length).length }; }) };
  };
  return { ok: true, R, S, from, total: all.length, c: R[L].c, line: now.v, atr: now.a, k, run, gap, gapAtr, upDays, downDays,
    up: side("up"), down: side("down"), base: SPT_HS.map(h => sptSum(sptFwd(R, all, h))) };
}
if (typeof module !== "undefined") module.exports = { SPT_N, SPT_M, SPT_WARM, SPT_HS, SPT_NMIN, sptRows, sptLine, sptDays, sptFwd, sptApart, sptWilson, sptMed, sptSum, sptTable };

if (typeof document !== "undefined" && typeof window !== "undefined") (function () {
  const KEY = "chart-spt"; let span = 252, side = "up";
  try { const t = localStorage.getItem(KEY), v = /^\d+\|(up|down)$/.test(t || "") ? t.split("|") : []; if (SPT_SPANS.some(x => String(x[1]) === v[0])) span = +v[0]; if (v[1]) side = v[1]; } catch (e) { /* 기본 1년 · 위쪽으로 뒤집힌 날 */ }
  const pct = v => (v == null ? "–" : (Math.abs(v) < 0.05 ? "" : v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(1) + "%");
  const tone = v => (v == null || Math.abs(v) < 0.05 ? "" : v > 0 ? "up" : "down"), ymd = d => d.slice(2).replace(/-/g, "/"), per = r => (r == null ? "–" : Math.round(r * 100) + "%");
  const money = v => (v == null ? "–" : v >= 100 ? v.toFixed(2) : v >= 1 ? v.toFixed(3) : v.toPrecision(3));
  const add = (to, tag, text, c) => { const x = document.createElement(tag); if (c) x.className = c; if (text != null) x.textContent = text; to.appendChild(x); return x; };
  const SIDES = [["위쪽으로 뒤집힌 날", "up"], ["아래쪽으로 뒤집힌 날", "down"]];
  const dirName = k => (k === 1 ? "슈퍼트렌드 위쪽(선이 종가 아래에 있음)" : "슈퍼트렌드 아래쪽(선이 종가 위에 있음)");
  const dirShort = k => (k === 1 ? "위쪽" : "아래쪽");
  function make() {
    const st = document.createElement("style"), B = "#chartSpt";
    st.textContent = B + "{align-items:stretch}" + B + " .sptbig{font-size:15px;color:var(--ink);font-weight:500}" + B + " .sptsegs{display:flex;flex-wrap:wrap;gap:8px}" + B + " .seg{align-self:flex-start;background:var(--bg);flex-wrap:wrap}" + B + " .seg button{min-height:40px;padding:6px 12px}"
      + B + " svg.sptpic{width:100%;height:auto;display:block;margin:6px 0 2px}" + B + " .sptkey{font-size:11px;color:var(--muted)}"
      + B + " table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:12.5px;margin:4px 0}" + B + " th," + B + " td{padding:7px 2px;text-align:right;border-bottom:1px solid var(--line);font-weight:500;vertical-align:top;overflow-wrap:anywhere}"
      + B + " thead th{font-size:11.5px;color:var(--soft)}" + B + " th:first-child{text-align:left;width:22%}" + B + " td small," + B + " th small{display:block;font-family:var(--body);font-size:10.5px;font-weight:400;color:var(--muted);line-height:1.35}" + B + " td.sptm{font-weight:600}"
      + B + " tr[data-on] th{color:var(--ink);font-weight:700}" + B + " details summary{min-height:40px;display:flex;align-items:center;cursor:pointer;color:var(--soft)}" + B + " details summary::before{content:\"▸\";margin-right:6px}" + B + " details[open] summary::before{content:\"▾\"}";
    document.head.appendChild(st);
    const box = document.createElement("section"); box.id = "chartSpt"; box.className = "cdd"; box.setAttribute("aria-label", "슈퍼트렌드 선이 뒤집힌 날 뒤 움직임");
    box.addEventListener("click", e => {
      const n = e.target.closest("button[data-sptn]"), s = e.target.closest("button[data-spts]"); if (!n && !s) return;
      if (n) span = +n.dataset.sptn; else side = s.dataset.spts;
      try { localStorage.setItem(KEY, span + "|" + side); } catch (x) { /* 기억만 못 함 */ }
      paint(); const f = box.querySelector(n ? '[data-sptn="' + span + '"]' : '[data-spts="' + side + '"]'); if (f) f.focus({ preventScroll: true });
    });
    return box;
  }
  const segOf = (to, label, list, cur, key) => { const g = add(to, "div", null, "seg"); g.setAttribute("role", "group"); g.setAttribute("aria-label", label);
    list.forEach(([t, v]) => { const x = add(g, "button", t); x.type = "button"; x.dataset[key] = String(v); x.setAttribute("aria-pressed", String(v === cur)); }); };
  // 최근 60거래일 종가 선 + 슈퍼트렌드 선(위쪽 = 초록 점, 아래쪽 = 빨강 점) + 뒤집힌 날 동그라미
  function pic(to, T) {
    const Ls = T.S.L, R = T.R, L = R.length - 1, a = Math.max(T.S.s0, L - 59), W = 340, H = 130, NS = "http://www.w3.org/2000/svg";
    let lo = Infinity, hi = -Infinity; for (let i = a; i <= L; i++) { [R[i].c, Ls[i].v].forEach(v => { if (v < lo) lo = v; if (v > hi) hi = v; }); }
    if (!(hi > lo)) { hi = lo * 1.01 + 1e-9; }
    const n = L - a + 1, x = i => 4 + (n > 1 ? (i - a) / (n - 1) : 0.5) * (W - 8), y = v => 12 + (hi - v) / (hi - lo) * (H - 24);
    const svg = document.createElementNS(NS, "svg"); svg.setAttribute("viewBox", "0 0 " + W + " " + H); svg.setAttribute("class", "sptpic"); svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", "최근 " + n + "거래일 종가와 슈퍼트렌드 선(초록 = 위쪽, 빨강 = 아래쪽)"); to.appendChild(svg);
    const pl = document.createElementNS(NS, "polyline"); let pts = ""; for (let i = a; i <= L; i++) pts += x(i).toFixed(1) + "," + y(R[i].c).toFixed(1) + " ";
    pl.setAttribute("points", pts.trim()); pl.setAttribute("fill", "none"); pl.setAttribute("stroke", "var(--ink, #222)"); pl.setAttribute("stroke-width", "1.4"); svg.appendChild(pl);
    for (let i = a; i <= L; i++) { const b = Ls[i], col = b.k === 1 ? "var(--up, #2e9e6a)" : "var(--down, #d9534f)";
      if (i > a && Ls[i - 1].k === b.k) { const s = document.createElementNS(NS, "line"); s.setAttribute("x1", x(i - 1).toFixed(1)); s.setAttribute("x2", x(i).toFixed(1)); s.setAttribute("y1", y(Ls[i - 1].v).toFixed(1)); s.setAttribute("y2", y(b.v).toFixed(1)); s.setAttribute("stroke", col); s.setAttribute("stroke-width", "2"); svg.appendChild(s); }
      else { const d = document.createElementNS(NS, "circle"); d.setAttribute("cx", x(i).toFixed(1)); d.setAttribute("cy", y(b.v).toFixed(1)); d.setAttribute("r", "1.4"); d.setAttribute("fill", col); svg.appendChild(d); } }
    [["up", "var(--up, #2e9e6a)"], ["down", "var(--down, #d9534f)"]].forEach(([s, col]) => T[s].idx.filter(i => i >= a).forEach(i => { const c = document.createElementNS(NS, "circle");
      c.setAttribute("cx", x(i).toFixed(1)); c.setAttribute("cy", s === "up" ? String(H - 4) : "4"); c.setAttribute("r", "3"); c.setAttribute("fill", "none"); c.setAttribute("stroke", col); c.setAttribute("stroke-width", "1.8"); svg.appendChild(c); }));
    add(to, "p", "검은 선 = 종가, 색 선 = 슈퍼트렌드 선(초록 = 위쪽이라 선이 종가 아래, 빨강 = 아래쪽이라 선이 종가 위). 아래쪽 초록 동그라미 = 위쪽으로 뒤집힌 날, 위쪽 빨강 동그라미 = 아래쪽으로 뒤집힌 날. "
      + ymd(R[a].d) + " ~ " + ymd(R[L].d) + " (세로 " + money(lo) + " ~ " + money(hi) + ").", "sptkey");
  }
  function paint() {
    if (typeof books === "undefined" || typeof state === "undefined") return;
    const after = ["chartHak", "chartIch", "chartRoc", "chartObv", "chartCmf", "chartKlt", "chartAro", "chartCcz", "chartSkz", "chartPsr", "chartMfz", "chartRsz", "chartWky", "chartDrg", "chartVrl", "chartRsl", "chartBst", "chartDd"].map(i => document.getElementById(i)).find(x => x && x.parentNode); if (!after) return;
    const box = document.getElementById("chartSpt") || make(); if (after.nextElementSibling !== box) after.after(box);
    const sym = state.sym, b = sym ? books[sym] : null; if (!b || !b.rows) { box.hidden = true; box.textContent = ""; return; }
    const T = sptTable(b.rows, span); box.hidden = false; box.textContent = ""; add(box, "b", "슈퍼트렌드 선이 뒤집힌 날 뒤 · " + sym);
    if (!T.ok) { add(box, "p", "기록이 모자랍니다", "sptbig"); add(box, "p", "고가 · 저가 · 종가가 모두 있는 저장 일봉이 " + T.n + "일뿐이라 슈퍼트렌드 선이 뒤집힌 날을 아직 셀 수 없습니다(" + T.need + "일 이상일 때 셉니다).", "cddw"); return; }
    const R = T.R, L = R.length - 1;
    const big = add(box, "p", dirName(T.k) + " · ", "sptbig"); add(big, "span", T.run + "거래일째", "num");
    add(box, "p", ymd(R[L].d) + " 종가 " + money(T.c) + " · 슈퍼트렌드 선 " + money(T.line) + " — 종가가 선보다 " + pct(T.gap) + "(ATR10 의 " + Math.abs(T.gapAtr).toFixed(1) + "배, ATR10 = " + money(T.atr) + "). "
      + (T.k === 1 ? "종가가 전날 선 밑으로 내려가야 아래쪽으로 뒤집힙니다." : "종가가 전날 선 위로 올라가야 위쪽으로 뒤집힙니다.") + " 선 값은 지난 일봉으로 센 것일 뿐 지지 · 저항 · 손절 가격이 아닙니다.");
    pic(box, T);
    const nU = T.up.idx.length, nD = T.down.idx.length;
    add(box, "p", (span && T.total === span ? "최근 1년" : span ? "저장된 기록 전체(1년보다 짧음)" : "저장된 전체") + "(" + ymd(R[T.from].d) + " ~ " + ymd(R[L].d) + ", " + T.total + "거래일) 동안 위쪽 " + T.upDays + "일 · 아래쪽 " + T.downDays + "일, "
      + "위쪽으로 뒤집힌 날 " + nU + "번 · 아래쪽으로 뒤집힌 날 " + nD + "번.");
    const w = add(box, "div", null, "sptsegs"); segOf(w, "센 기간", SPT_SPANS, span, "sptn"); segOf(w, "뒤집힌 쪽", SIDES, side, "spts");
    const Z = T[side], lab = side === "up" ? "슈퍼트렌드가 위쪽으로 뒤집힌 날" : "슈퍼트렌드가 아래쪽으로 뒤집힌 날";
    if (!Z.idx.length) add(box, "p", "이 기간에는 " + lab + "이 없었습니다. 견줄 기록이 없어 아래에는 모든 날의 움직임만 적습니다.", "cddw");
    else add(box, "p", "가장 최근 " + lab + ": " + ymd(R[Z.last].d) + (Z.since ? " — 그 뒤 " + Z.since + "거래일 동안 " + pct(Z.after) + "(" + ymd(R[L].d) + " 종가까지)." : " — 마지막 거래일입니다."), "cddn");
    const t = add(box, "table"); t.setAttribute("aria-label", lab + "과 모든 날의 며칠 뒤 등락");
    const hr = add(add(t, "thead"), "tr"); [["뒤", ""], [side === "up" ? "위쪽으로 뒤집힌 날" : "아래쪽으로 뒤집힌 날", "가운데 값"], ["오른 비율", "겹침 없이"], ["모든 날", "가운데 · 오른"]].forEach(([a, c]) => { const th = add(hr, "th", a); th.scope = "col"; if (c) add(th, "small", c); });
    const tb = add(t, "tbody");
    Z.hs.forEach((x, j) => {
      const tr = add(tb, "tr"), th = add(tr, "th", x.h + "거래일"); th.scope = "row"; add(th, "small", x.sp.n + "번" + (x.wait ? " · 대기 " + x.wait : ""));
      const a = add(tr, "td", pct(x.sp.med), "num sptm " + tone(x.sp.med)); add(a, "small", x.sp.n ? "평균 " + pct(x.sp.mean) : "기록 없음");
      const r = add(tr, "td", per(x.sp.ratio), "num"); add(r, "small", !x.sp.n ? "" : x.apart.n < SPT_NMIN ? "표본 부족(" + x.apart.n + "번)" : per(x.apart.ratio) + " (" + per(x.ci[0]) + "~" + per(x.ci[1]) + ")");
      const base = T.base[j], c = add(tr, "td", pct(base.med), "num " + tone(base.med)); add(c, "small", "오른 " + per(base.ratio) + " · " + base.n + "번");
    });
    const few = Z.hs.filter(x => x.sp.n && x.apart.n < SPT_NMIN);
    if (few.length) add(box, "p", few.map(x => x.h + "거래일").join("·") + "은 서로 겹치지 않는 날이 " + SPT_NMIN + "번이 안 돼 구간을 계산하지 않았습니다(표본 부족). 이 표만으로 높다·낮다를 말하기 어렵습니다.", "cddw");
    const ok = Z.hs.filter(x => x.ci && x.ci[0] <= 0.5 && x.ci[1] >= 0.5);
    if (ok.length) add(box, "p", ok.map(x => x.h + "거래일").join("·") + "은 겹침 없이 센 오른 비율의 95% 구간에 50% 가 들어 있어 반반과 구별되지 않습니다.", "cddw");
    if (Z.idx.length) {
      const dt = add(box, "details"); add(dt, "summary", "최근 " + lab + " (" + Math.min(SPT_LIST, Z.idx.length) + "번)");
      const t2 = add(dt, "table"); t2.setAttribute("aria-label", "최근 " + lab);
      const h2 = add(add(t2, "thead"), "tr"); [["날", "앞 방향 며칠"], ["그날 종가", "선 값"], ["5일 뒤", ""], ["20일 뒤", ""]].forEach(([a, c]) => { const th = add(h2, "th", a); th.scope = "col"; if (c) add(th, "small", c); });
      const tb2 = add(t2, "tbody");
      Z.idx.slice(-SPT_LIST).reverse().forEach(i => { const tr = add(tb2, "tr"), th = add(tr, "th", ymd(R[i].d), "num"); th.scope = "row";
        let k = 0; for (let j = i - 1; j >= T.S.s0 && T.S.L[j] && T.S.L[j].k === T.S.L[i - 1].k; j--) k++; add(th, "small", dirShort(T.S.L[i - 1].k) + " " + k + "일");
        const cc = add(tr, "td", money(R[i].c), "num"); add(cc, "small", money(T.S.L[i].v));
        [5, 20].forEach(h => { const f = i + h < R.length ? (R[i + h].c / R[i].c - 1) * 100 : null; add(tr, "td", f == null ? "아직" : pct(f), "num " + tone(f)); }); });
    }
    const list = typeof stripOrder === "function" ? stripOrder().filter(s => books[s] && books[s].rows) : [];
    if (list.length > 1) {
      const dl = add(box, "details"); add(dl, "summary", "관심종목을 같은 기간으로 세면 (" + list.length + "종목)");
      const t3 = add(dl, "table"); t3.setAttribute("aria-label", "관심종목마다 지금 슈퍼트렌드 방향과 뒤집힌 횟수");
      const h3 = add(add(t3, "thead"), "tr"); [["종목", "거래일"], ["지금", "방향 · 며칠째"], ["선까지", "종가 기준"], ["뒤집힘", "위 · 아래"]].forEach(([a, c]) => { const th = add(h3, "th", a); th.scope = "col"; if (c) add(th, "small", c); });
      const tb3 = add(t3, "tbody"); let diff = false;
      list.forEach(s => { const Q = s === sym ? T : sptTable(books[s].rows, span), tr = add(tb3, "tr"), th = add(tr, "th", s); th.scope = "row"; if (s === sym) tr.dataset.on = "1";
        if (!Q.ok) { add(th, "small", (Q.n != null ? Q.n : Q.R.length) + "일"); add(tr, "td", "기록 부족", "").colSpan = 3; diff = true; return; }
        if (Q.total !== T.total) diff = true; add(th, "small", Q.total + "일"); const v = add(tr, "td", dirShort(Q.k), "num " + (Q.k === 1 ? "up" : "down")); add(v, "small", Q.run + "일째");
        const g = add(tr, "td", pct(Q.gap), "num"); add(g, "small", "ATR " + Math.abs(Q.gapAtr).toFixed(1) + "배");
        add(tr, "td", Q.up.idx.length + " · " + Q.down.idx.length, "num"); });
      add(dl, "p", "관심종목 목록 순서 그대로이며 순위가 아닙니다." + (diff ? " 거래일 수가 다른 종목은 기록이 짧아 지나온 시기가 다릅니다." : ""));
    }
    add(box, "small", "슈퍼트렌드(Supertrend, 트레이딩뷰 기본값 ATR " + SPT_N + " · 배수 " + SPT_M + "): 가운데값 = (고가 + 저가) ÷ 2, 아래 띠 = 가운데값 − " + SPT_M + " × ATR" + SPT_N + "(전날 종가가 전날 아래 띠 위면 전날 값보다 내려가지 않음), 위 띠 = 가운데값 + " + SPT_M + " × ATR" + SPT_N + "(전날 종가가 전날 위 띠 아래면 전날 값보다 올라가지 않음). "
      + "위쪽이던 날 종가가 전날 아래 띠 밑이면 아래쪽, 아래쪽이던 날 종가가 전날 위 띠 위면 위쪽으로 뒤집히며, 선 = 위쪽이면 아래 띠 · 아래쪽이면 위 띠. ATR 은 Wilder 방식이고 그날까지의 일봉만으로 셉니다. "
      + "저장된 첫날에서 시작한 값의 영향을 줄이려고 ATR 이 처음 나온 뒤 " + SPT_WARM + "거래일은 세지 않습니다(그래서 트레이딩뷰 화면과 처음 얼마 동안은 다를 수 있음). "
      + "이동평균 · SAR · 켈트너 · 하이킨아시 칸과 같은 가격 기록에서 나와 서로 겹치므로 따로 센 근거가 아닙니다. "
      + "N거래일 뒤 = 그날 종가에서 N거래일 뒤 종가까지의 등락, 모든 날 = 센 기간의 모든 날에서 같은 N거래일 뒤 등락(견줄 기준). \"오른 비율\" 아래 작은 글씨 = 서로 N거래일 이상 떨어진 날만 남겨 센 비율과 95% 윌슨 구간(" + SPT_NMIN + "번 이상일 때만). 대기 = 아직 N거래일이 안 지난 날. "
      + "저장된 확정 일봉(분할 조정, 배당 미반영) " + R[0].d + " ~ " + R[L].d + " 기준이며 1년 = 최근 252거래일. 지난 기록을 센 것일 뿐 앞으로의 방향이나 확률이 아니며, 매수·매도 추천이 아닙니다.");
  }
  window.paintChartSpt = paint;
  if (typeof window.paintChartMon === "function") { const prev = window.paintChartMon; window.paintChartMon = function () { try { prev(); } finally { try { paint(); } catch (e) { /* 이 칸이 실패해도 차트는 그대로 */ } } }; }
})();
