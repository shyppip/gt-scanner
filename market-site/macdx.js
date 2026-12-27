// macdx.js — 차트 탭 "MACD 가 신호선을 넘은 날 뒤 움직임" 칸 (2026-12-23 개발 작업).
// MACD(12·26·9, 차트의 MACD 와 같은 셈 — app.js macdOf 와 같은 값)가 지금 신호선 위인지 아래인지·며칠째인지를 보이고,
// MACD 가 신호선을 아래에서 위로 넘은 날(흔히 "골든크로스")·위에서 아래로 넘은 날("데드크로스")을 찾아
// 그날 종가에서 5·10·20거래일 뒤 종가까지 몇 % 움직였는지를 같은 기간 "모든 날"의 같은 거래일 수 뒤 움직임과 나란히 견준다.
// 또 한 번 넘은 뒤 반대로 다시 넘을 때까지(구간) 며칠 이어졌고 그 사이 종가가 몇 % 움직였는지를 센다.
// "위로 넘으면 오른다 · 아래로 넘으면 내린다"는 흔한 말이 이 종목의 지난 기록에서는 어땠는지를 그대로 세어 보이는 칸이다.
// 그날의 MACD 는 그날까지의 종가만으로 셈한다(뒤의 날을 쓰지 않음). 12·26·9 는 널리 쓰는 관습값으로 고정이며 결과를 보고 바꾸지 않는다(고정 규칙 7-9).
// 지난 기록을 센 것일 뿐 — 신호·확률·예측·점수·매수·매도 판단을 만들지 않는다. 커넥터·db 는 부르지 않는다. 글자는 textContent 로만 넣는다.
// 2026-12-25: "무엇을 넘은 날" 고르기(신호선 · 0선). 0선 = MACD 자체의 부호가 바뀐 날 = 12일 지수평균이 26일 지수평균을 넘은 날. 같은 셈을 mcxTable 의 셋째 값 "zero" 로 돌린다.
// 2026-12-27 19:10: window.mcxSetPick(n, by) — 비교 탭 MACD 표에서 이 칸으로 올 때 기간(252 | 0)과 기준(신호선 · 0선)을 맞춘다(macdcmp.js #cmpMcxChart).
// bandzone.js 다음에 불러온다. mcxRows·mcxEma·mcxMacd·mcxCross·mcxFwd·mcxApart·mcxWilson·mcxSum·mcxSegs·mcxTable 은 node 로 테스트할 수 있다.
const MCX_F = 12, MCX_S = 26, MCX_G = 9, MCX_HS = [5, 10, 20], MCX_SPANS = [["1년", 252], ["전체", 0]], MCX_NMIN = 10, MCX_LIST = 6;   // 표시용 관습값
const MCX_FIRST = MCX_S + MCX_G - 2;   // 신호선이 처음 생기는 위치(34번째 날)
const mcxRows = rows => (Array.isArray(rows) ? rows : []).filter(x => x && !x.live && typeof x.d === "string" && isFinite(x.c) && x.c > 0);
// 지수이동평균: 처음 값은 앞 n 개의 단순 평균, 그 뒤는 값 × 2/(n+1) + 앞 값 × (1 − 2/(n+1)). app.js ema 와 같은 셈
function mcxEma(values, n) {
  const out = values.map(() => null), a = 2 / (n + 1), first = values.findIndex(v => v != null); if (first < 0 || values.length - first < n) return out;
  let e = 0; for (let i = first; i < first + n; i++) e += values[i]; e /= n; out[first + n - 1] = e;
  for (let i = first + n; i < values.length; i++) { e = values[i] * a + e * (1 - a); out[i] = e; }
  return out;
}
// 확정 일봉(오래된 날이 앞) → {line(12일 − 26일 지수평균), sig(line 의 9일 지수평균), hist(line − sig)}. 모자란 앞쪽은 null
function mcxMacd(R) {
  const c = R.map(r => r.c), f = mcxEma(c, MCX_F), s = mcxEma(c, MCX_S), line = c.map((_, i) => (f[i] == null || s[i] == null ? null : f[i] - s[i])), sig = mcxEma(line, MCX_G);
  return { line, sig, hist: line.map((v, i) => (v == null || sig[i] == null ? null : v - sig[i])) };
}
// hist 의 부호가 바뀐 날: [{i, k("up" = 아래에서 위로, "dn" = 위에서 아래로)}]. 정확히 0 인 날은 넘은 것으로 세지 않고 앞 상태를 잇는다
// sign[i] = 그날의 상태(1 위, −1 아래, 0 아직 모름)
function mcxCross(hist) {
  const out = [], sign = hist.map(() => 0); let last = 0;
  for (let i = 0; i < hist.length; i++) {
    const h = hist[i]; if (h == null) continue; const s = h > 0 ? 1 : h < 0 ? -1 : 0;
    if (s && last && s !== last) out.push({ i, k: s > 0 ? "up" : "dn" });
    if (s) last = s; sign[i] = last;
  }
  return { list: out, sign };
}
// 고른 날들(idx)의 h 거래일 뒤 등락 %. 아직 h 일이 안 지난 날은 뺀다
function mcxFwd(R, idx, h) { return idx.filter(i => i + h < R.length).map(i => (R[i + h].c / R[i].c - 1) * 100); }
// 서로 겹치지 않게: 앞에서부터 고른 날과 h 거래일 이상 떨어진 날만 남긴다
function mcxApart(idx, h) { const out = []; idx.forEach(i => { if (!out.length || i - out[out.length - 1] >= h) out.push(i); }); return out; }
// 윌슨 95% 구간 [아래, 위](0~1)
function mcxWilson(k, n, z) {
  if (!n) return null; const Z = z || 1.96, p = k / n, d = 1 + Z * Z / n, c = (p + Z * Z / (2 * n)) / d, w = Z * Math.sqrt(p * (1 - p) / n + Z * Z / (4 * n * n)) / d;
  return [Math.max(0, c - w), Math.min(1, c + w)];
}
const mcxMed = a => { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
// 값 목록 → {n, up(오른 수), ratio, med, mean}
function mcxSum(a) { const n = a.length, up = a.filter(v => v > 0).length; return { n, up, ratio: n ? up / n : null, med: mcxMed(a), mean: n ? a.reduce((s, v) => s + v, 0) / n : null }; }
// 넘은 날마다 반대로 다시 넘을 때까지의 구간: [{a(넘은 날), b(다시 넘은 날 또는 마지막 날), open(아직 안 끝남), n(거래일 수), ret(a 종가 → b 종가 %)}]
// list = 전체 교차 목록(시간 순), pick = 그 가운데 볼 것의 위치들
function mcxSegs(R, list, pick) {
  const L = R.length - 1;
  return pick.map(j => { const a = list[j].i, nx = list[j + 1], b = nx ? nx.i : L; return { a, b, open: !nx, n: b - a, ret: (R[b].c / R[a].c - 1) * 100 }; });
}
// 한 종목·기간 한 벌. span = 최근 거래일 수(0 = 신호선을 셀 수 있는 날 전부). by = "zero" 면 MACD 가 0 을 넘은 날로, 아니면 신호선을 넘은 날로 센다
// 0선도 신호선과 같은 날(MCX_FIRST)부터만 센다 — 두 보기의 "모든 날"이 같은 날들이어야 나란히 견줄 수 있다
function mcxTable(rows, span, by) {
  const R = mcxRows(rows), L = R.length - 1, need = MCX_FIRST + 2;
  if (R.length < need) return { ok: false, R, n: R.length, need };
  const M = mcxMacd(R), X = mcxCross(by === "zero" ? M.line : M.hist), from = span ? Math.max(MCX_FIRST, R.length - span) : MCX_FIRST, all = []; for (let i = from; i <= L; i++) all.push(i);
  const lastX = X.list.length ? X.list[X.list.length - 1] : null, st = X.sign[L];
  const side = k => {
    const pick = []; X.list.forEach((x, j) => { if (x.k === k && x.i >= from) pick.push(j); });
    const idx = pick.map(j => X.list[j].i), segs = mcxSegs(R, X.list, pick), done = segs.filter(s => !s.open), last = idx.length ? idx[idx.length - 1] : null;
    return { idx, segs, last, since: last == null ? null : L - last, after: last == null || last === L ? null : (R[L].c / R[last].c - 1) * 100,
      seg: { n: done.length, days: mcxMed(done.map(s => s.n)), ret: mcxSum(done.map(s => s.ret)) },
      hs: MCX_HS.map(h => { const ap = mcxApart(idx.filter(i => i + h < R.length), h), as = mcxSum(mcxFwd(R, ap, h));
        return { h, sp: mcxSum(mcxFwd(R, idx, h)), apart: as, ci: as.n >= MCX_NMIN ? mcxWilson(as.up, as.n) : null, wait: idx.filter(i => i + h >= R.length).length }; }) };
  };
  return { ok: true, by: by === "zero" ? "zero" : "sig", R, M, X, from, total: all.length, state: st > 0 ? "up" : st < 0 ? "dn" : "flat", run: lastX ? L - lastX.i + 1 : null, lastX,
    line: M.line[L], sig: M.sig[L], hist: M.hist[L], prev: M.hist[L - 1], up: side("up"), dn: side("dn"), base: MCX_HS.map(h => mcxSum(mcxFwd(R, all, h))) };
}
// ── 주봉 MACD (2026-12-23 개발 작업) ── 같은 12·26·9 를 날 대신 주(월~금 한 주의 마지막 종가)로 센다. 주봉은 timeframe.js 의 weeklyOf 로 만든다(차트의 "주봉"과 같은 봉).
const MCX_WK_NEED = MCX_FIRST + 2;   // 주봉 35개부터(신호선이 생긴 주와 그 앞 주가 있어야 벌어지는 중·좁혀지는 중을 말할 수 있다)
// 주봉 배열 → 마지막 주 기준 한 벌 {n, d(그 주 마지막 거래일), d0, days, c, state, run(넘은 주를 1주째로 센 주 수), lastK, lastD, line, sig, hist, prev, trend("new"|"wide"|"narrow"|"same")} 또는 null(35주 미만)
function mcxWkSnap(W) {
  if (!Array.isArray(W) || W.length < MCX_WK_NEED) return null;
  const M = mcxMacd(W), X = mcxCross(M.hist), L = W.length - 1, lastX = X.list.length ? X.list[X.list.length - 1] : null, st = X.sign[L], h = M.hist[L], p = M.hist[L - 1];
  const same = (h > 0) === (p > 0) && p !== 0, wid = Math.abs(h) - Math.abs(p);
  const Z = mcxCross(M.line), zx = Z.list.length ? Z.list[Z.list.length - 1] : null, zs = Z.sign[L];
  return { zero: { state: zs > 0 ? "up" : zs < 0 ? "dn" : "flat", run: zx ? L - zx.i + 1 : null, lastK: zx ? zx.k : null, lastD: zx ? W[zx.i].d : null }, n: W.length, d: W[L].d, d0: W[L].d0 || W[L].d, days: W[L].days || null, c: W[L].c, state: st > 0 ? "up" : st < 0 ? "dn" : "flat", run: lastX ? L - lastX.i + 1 : null, lastK: lastX ? lastX.k : null, lastD: lastX ? W[lastX.i].d : null,
    line: M.line[L], sig: M.sig[L], hist: h, prev: p, trend: !same ? "new" : Math.abs(wid) < 0.005 ? "same" : wid > 0 ? "wide" : "narrow" };
}
// 일봉 → 주봉 MACD. now = 마지막 주(아직 안 끝났을 수 있음)까지, done = 끝난 주까지만(마지막 주가 다 찼으면 now 와 같음, 끝난 주가 35개 미만이면 null)
// partial = 마지막 주가 5거래일이 안 되고 금요일 전에 끝남(아직 안 끝난 주이거나 금요일이 휴장인 주). wf = 주봉 만드는 함수(없으면 전역 weeklyOf)
function mcxWeek(rows, wf) {
  const f = typeof wf === "function" ? wf : typeof weeklyOf === "function" ? weeklyOf : null, R = mcxRows(rows);
  if (!f) return { ok: false, why: "nofn", n: 0, need: MCX_WK_NEED, partial: false };
  const W = f(R), n = W.length, last = n ? W[n - 1] : null, partial = !!last && last.days < 5 && new Date(last.d + "T00:00:00Z").getUTCDay() < 5, now = mcxWkSnap(W);
  if (!now) return { ok: false, why: "short", n, need: MCX_WK_NEED, partial };
  return { ok: true, n, need: MCX_WK_NEED, partial, now, done: partial ? mcxWkSnap(W.slice(0, -1)) : now };
}
if (typeof module !== "undefined") module.exports = { MCX_WK_NEED, mcxWkSnap, mcxWeek, MCX_F, MCX_S, MCX_G, MCX_HS, MCX_NMIN, MCX_FIRST, mcxRows, mcxEma, mcxMacd, mcxCross, mcxFwd, mcxApart, mcxWilson, mcxMed, mcxSum, mcxSegs, mcxTable };

if (typeof document !== "undefined" && typeof window !== "undefined") (function () {
  const KEY = "chart-mcx"; let span = 252, side = "up", by = "sig";
  try { const t = localStorage.getItem(KEY), v = /^\d+\|(up|dn)(\|zero)?$/.test(t || "") ? t.split("|") : []; if (MCX_SPANS.some(x => String(x[1]) === v[0])) span = +v[0]; if (v[1]) side = v[1]; if (v[2]) by = v[2]; } catch (e) { /* 기본 1년 · 위로 넘은 날 */ }
  const pct = v => (v == null ? "–" : (Math.abs(v) < 0.05 ? "" : v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(1) + "%");
  const tone = v => (v == null || Math.abs(v) < 0.05 ? "" : v > 0 ? "up" : "down"), ymd = d => d.slice(2).replace(/-/g, "/"), per = r => (r == null ? "–" : Math.round(r * 100) + "%");
  const usd = v => "$" + v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const sgn = v => (Math.abs(v) < 0.005 ? "0.00" : (v < 0 ? "\u2212" : "+") + Math.abs(v).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
  const add = (to, tag, text, c) => { const x = document.createElement(tag); if (c) x.className = c; if (text != null) x.textContent = text; to.appendChild(x); return x; };
  const SIDES = [["위로 넘은 날", "up"], ["아래로 넘은 날", "dn"]];
  const BYS = [["신호선", "sig"], ["0선", "zero"]], ln = () => (by === "zero" ? "0선" : "신호선");
  function make() {
    const st = document.createElement("style"), B = "#chartMcx";
    st.textContent = B + "{align-items:stretch}" + B + " .wbtn{align-self:flex-start}" + B + " .mcxbig{font-size:15px;color:var(--ink);font-weight:500}" + B + " .mcxsegs{display:flex;flex-wrap:wrap;gap:8px}" + B + " .seg{align-self:flex-start;background:var(--bg);flex-wrap:wrap}" + B + " .seg button{min-height:40px;padding:6px 12px}"
      + B + " .mcxh{font-size:13px;color:var(--ink);font-weight:600;margin-top:6px}" + B + " table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:12.5px;margin:4px 0}" + B + " th," + B + " td{padding:7px 2px;text-align:right;border-bottom:1px solid var(--line);font-weight:500;vertical-align:top;overflow-wrap:anywhere}"
      + B + " thead th{font-size:11.5px;color:var(--soft)}" + B + " th:first-child{text-align:left;width:20%}" + B + " td small," + B + " th small{display:block;font-family:var(--body);font-size:10.5px;font-weight:400;color:var(--muted);line-height:1.35}" + B + " td.mcxm{font-weight:600}"
      + B + " tr[data-on] th{color:var(--ink);font-weight:700}" + B + " details summary{min-height:40px;display:flex;align-items:center;cursor:pointer;color:var(--soft)}" + B + " details summary::before{content:\"▸\";margin-right:6px}" + B + " details[open] summary::before{content:\"▾\"}";
    document.head.appendChild(st);
    const box = document.createElement("section"); box.id = "chartMcx"; box.className = "cdd"; box.setAttribute("aria-label", "MACD 가 신호선을 넘은 날 뒤 움직임");
    box.addEventListener("click", e => {
      const n = e.target.closest("button[data-mcxn]"), s = e.target.closest("button[data-mcxs]"), z = e.target.closest("button[data-mcxb]"); if (!n && !s && !z) return;
      if (n) span = +n.dataset.mcxn; else if (z) by = z.dataset.mcxb; else side = s.dataset.mcxs;
      try { localStorage.setItem(KEY, span + "|" + side + (by === "zero" ? "|zero" : "")); } catch (x) { /* 기억만 못 함 */ }
      paint(); const f = box.querySelector(n ? '[data-mcxn="' + span + '"]' : z ? '[data-mcxb="' + by + '"]' : '[data-mcxs="' + side + '"]'); if (f) f.focus({ preventScroll: true });
    });
    return box;
  }
  const segOf = (to, label, list, cur, key) => { const g = add(to, "div", null, "seg"); g.setAttribute("role", "group"); g.setAttribute("aria-label", label);
    list.forEach(([t, v]) => { const x = add(g, "button", t); x.type = "button"; x.dataset[key] = String(v); x.setAttribute("aria-pressed", String(v === cur)); }); };
  function paint() {
    if (typeof books === "undefined" || typeof state === "undefined") return;
    const after = ["chartBdz", "chartRsz", "chartWky", "chartDrg", "chartVrl", "chartRsl", "chartBst", "chartDfp", "chartEcm", "chartRch", "chartDsp", "chartLev", "chartHold", "chartHil", "chartDd"].map(i => document.getElementById(i)).find(Boolean); if (!after || !after.parentNode) return;
    const box = document.getElementById("chartMcx") || make(); if (after.nextElementSibling !== box) after.after(box);
    const sym = state.sym, b = sym ? books[sym] : null; if (!b || !b.rows) { box.hidden = true; box.textContent = ""; return; }
    const T = mcxTable(b.rows, span, by), zero = by === "zero", LN = ln(); box.hidden = false; box.textContent = ""; add(box, "b", "MACD 가 " + LN + "을 넘은 날 뒤 · " + sym);
    if (!T.ok) { add(box, "p", "기록이 모자랍니다", "mcxbig"); add(box, "p", "저장 일봉이 " + T.n + "일뿐이라 MACD 신호선을 아직 셀 수 없습니다(" + T.need + "일 이상일 때 셉니다).", "cddw"); return; }
    const R = T.R, L = R.length - 1;
    const big = add(box, "p", "지금 MACD 는 ", "mcxbig"); add(big, "span", LN + (T.state === "flat" ? "과 같음" : T.state === "up" ? " 위" : " 아래"), "num");
    if (T.lastX) big.appendChild(document.createTextNode(" · " + ymd(R[T.lastX.i].d) + "에 " + (T.lastX.k === "up" ? "위로" : "아래로") + " 넘은 날부터 " + T.run + "거래일째"));
    else big.appendChild(document.createTextNode(" · 저장된 기록에서는 한 번도 넘지 않음"));
    const wid = Math.abs(T.hist) - Math.abs(T.prev), same = (T.hist > 0) === (T.prev > 0) && T.prev !== 0;
    add(box, "p", ymd(R[L].d) + " 종가 " + usd(R[L].c) + " 기준. MACD " + sgn(T.line) + " · 신호선 " + sgn(T.sig) + " · 둘의 차이 " + sgn(T.hist) + "(전날 " + sgn(T.prev) + (same ? Math.abs(wid) < 0.005 ? ", 그대로" : wid > 0 ? ", 벌어지는 중" : ", 좁혀지는 중" : zero ? ", 신호선을 오늘 넘음" : ", 오늘 넘음") + "). "
      + "MACD 자체는 0보다 " + (T.line > 0 ? "위 — 12일 평균이 26일 평균보다 높음" : T.line < 0 ? "아래 — 12일 평균이 26일 평균보다 낮음" : "같음") + ". 값의 단위는 달러라 주가가 다른 종목끼리 크기를 견줄 수 없습니다.");
    { const K = mcxWeek(b.rows), wk = add(box, "p", null, "cddn"); wk.id = "chartMcxWk";
      if (!K.ok) wk.textContent = K.why === "short" ? "주봉으로 보면 — 주봉이 " + K.n + "개뿐이라 주봉 MACD 는 아직 셀 수 없습니다(" + K.need + "주 이상일 때 셉니다)." : "주봉으로 보면 — 주봉을 만들 수 없어 셈하지 않았습니다.";
      else { const sel = S => (S && zero ? Object.assign({}, S, S.zero) : S), N = sel(K.now), D = sel(K.done), sd = v => LN + (v === "flat" ? "과 같음" : v === "up" ? " 위" : " 아래"), md = d => +d.slice(5, 7) + "/" + +d.slice(8, 10);
        const since = S => (S.lastK ? " · " + ymd(S.lastD) + "에 끝난 주에 " + (S.lastK === "up" ? "위로" : "아래로") + " 넘은 뒤 " + S.run + "주째" : " · 저장된 기록에서는 한 번도 넘지 않음");
        wk.appendChild(document.createTextNode("주봉으로 보면 — 주봉 MACD 는 ")); add(wk, "span", sd(N.state), "num");
        let s = since(N) + "(MACD " + sgn(N.line) + " · 신호선 " + sgn(N.sig) + " · 차이 " + sgn(N.hist) + (N.trend === "new" ? ", 이번 주에 " + (zero ? "신호선을 " : "") + "넘음" : N.trend === "wide" ? ", 벌어지는 중" : N.trend === "narrow" ? ", 좁혀지는 중" : ", 그대로") + "). ";
        if (K.partial) s += "마지막 주(" + md(N.d0) + "~" + md(N.d) + ")는 " + N.days + "거래일만 들어 있어 아직 끝나지 않은 주일 수 있습니다 — " + (D ? "끝난 주(" + ymd(D.d) + ")까지만 세면 " + sd(D.state) + (D.run ? " " + D.run + "주째" : "") + (D.state !== N.state ? "로, 이번 주 종가에 따라 바뀔 수 있습니다. " : ". ") : "끝난 주만으로는 아직 셀 수 없습니다. ");
        s += T.state === "flat" || N.state === "flat" ? "" : T.state === N.state ? "일봉(" + sd(T.state) + ")과 같은 쪽입니다." : "일봉은 " + sd(T.state) + "라 주봉과 다른 쪽입니다 — 주봉은 한 주에 한 번만 값이 정해져 일봉보다 늦게 바뀝니다.";
        wk.appendChild(document.createTextNode(s)); } }
    const cnt = k => T[k].idx.length + "번", per1 = span && T.total === span ? "최근 1년" : span ? "저장된 기록 전체(1년보다 짧음)" : "저장된 전체";
    add(box, "p", per1 + "(" + ymd(R[T.from].d) + " ~ " + ymd(R[L].d) + ", " + T.total + "거래일)에 위로 넘은 날 " + cnt("up") + " · 아래로 넘은 날 " + cnt("dn") + ". 위로 넘은 날 = 그날 MACD 가 " + (zero ? "0" : "신호선") + "보다 높아진 첫날, 아래로 넘은 날 = 낮아진 첫날." + (zero ? " 0선을 위로 넘었다 = 12일 평균이 26일 평균보다 높아졌다는 뜻입니다. 대체로 신호선보다 덜 자주 바뀝니다." : ""));
    const w = add(box, "div", null, "mcxsegs"); segOf(w, "무엇을 넘은 날", BYS, by, "mcxb"); segOf(w, "센 기간", MCX_SPANS, span, "mcxn"); segOf(w, "어느 쪽으로 넘은 날", SIDES, side, "mcxs");
    const Z = T[side], lab = side === "up" ? "위로 넘은 날" : "아래로 넘은 날", other = side === "up" ? "아래로" : "위로";
    if (!Z.idx.length) add(box, "p", "이 기간에는 MACD 가 " + LN + "을 " + lab.replace(" 날", "") + " 날이 없었습니다. 견줄 기록이 없어 아래에는 모든 날의 움직임만 적습니다.", "cddw");
    else add(box, "p", "가장 최근 " + lab + ": " + ymd(R[Z.last].d) + " (종가 " + usd(R[Z.last].c) + ")" + (Z.since ? " — 그 뒤 " + Z.since + "거래일 동안 " + pct(Z.after) + "(" + ymd(R[L].d) + " 종가까지)." : " — 마지막 거래일입니다."), "cddn");
    const t = add(box, "table"); t.setAttribute("aria-label", lab + "과 모든 날의 며칠 뒤 등락");
    const hr = add(add(t, "thead"), "tr"); [["뒤", ""], [lab, "가운데 값"], ["오른 비율", "겹침 없이"], ["모든 날", "가운데 · 오른"]].forEach(([a, s]) => { const th = add(hr, "th", a); th.scope = "col"; if (s) add(th, "small", s); });
    const tb = add(t, "tbody");
    Z.hs.forEach((x, j) => {
      const tr = add(tb, "tr"), th = add(tr, "th", x.h + "거래일"); th.scope = "row"; add(th, "small", x.sp.n + "번" + (x.wait ? " · 대기 " + x.wait : ""));
      const a = add(tr, "td", pct(x.sp.med), "num mcxm " + tone(x.sp.med)); add(a, "small", x.sp.n ? "평균 " + pct(x.sp.mean) : "기록 없음");
      const r = add(tr, "td", per(x.sp.ratio), "num"); add(r, "small", !x.sp.n ? "" : x.apart.n < MCX_NMIN ? "표본 부족(" + x.apart.n + "번)" : per(x.apart.ratio) + " (" + per(x.ci[0]) + "~" + per(x.ci[1]) + ")");
      const base = T.base[j], d = add(tr, "td", pct(base.med), "num " + tone(base.med)); add(d, "small", "오른 " + per(base.ratio) + " · " + base.n + "번");
    });
    const few = Z.hs.filter(x => x.sp.n && x.apart.n < MCX_NMIN);
    if (few.length) add(box, "p", few.map(x => x.h + "거래일").join("·") + "은 서로 겹치지 않는 날이 " + MCX_NMIN + "번이 안 돼 구간을 계산하지 않았습니다(표본 부족). 이 표만으로 높다·낮다를 말하기 어렵습니다.", "cddw");
    if (Z.idx.length) {
      const G = Z.seg, open = Z.segs.find(s => s.open);
      add(box, "p", lab.replace(" 날", "") + " 뒤 " + other + " 다시 넘을 때까지", "mcxh");
      if (G.n) add(box, "p", "끝난 구간 " + G.n + "번: 가운데 값으로 " + G.days + "거래일 이어졌고, 넘은 날 종가에서 다시 넘은 날 종가까지 가운데 값 " + pct(G.ret.med) + "(평균 " + pct(G.ret.mean) + "), 오른 구간 " + G.ret.up + "/" + G.n + "번."
        + (G.n < MCX_NMIN ? " " + MCX_NMIN + "번이 안 돼 표본이 적습니다." : "") + (open ? " 지금 이어지는 구간(" + ymd(R[open.a].d) + "부터 " + open.n + "거래일, " + pct(open.ret) + ")은 아직 끝나지 않아 세지 않았습니다." : ""));
      else add(box, "p", "끝난 구간이 아직 없습니다." + (open ? " 지금 이어지는 구간: " + ymd(R[open.a].d) + "부터 " + open.n + "거래일, " + pct(open.ret) + "." : ""), "cddw");
      const dt = add(box, "details"); add(dt, "summary", "최근 구간 (" + Math.min(MCX_LIST, Z.segs.length) + "개)");
      const t2 = add(dt, "table"); t2.setAttribute("aria-label", "최근 " + lab + "과 그 뒤 구간");
      const h2 = add(add(t2, "thead"), "tr"); [["넘은 날", "이어진 날"], ["구간 등락", "다시 넘은 날까지"], ["넘은 뒤 5일", ""], ["넘은 뒤 20일", ""]].forEach(([a, s]) => { const th = add(h2, "th", a); th.scope = "col"; if (s) add(th, "small", s); });
      const tb2 = add(t2, "tbody");
      Z.segs.slice(-MCX_LIST).reverse().forEach(u => { const tr = add(tb2, "tr"), th = add(tr, "th", ymd(R[u.a].d), "num"); th.scope = "row"; add(th, "small", u.n + "거래일" + (u.open ? " · 진행 중" : ""));
        const c = add(tr, "td", u.n ? pct(u.ret) : "–", "num " + (u.n ? tone(u.ret) : "")); add(c, "small", u.open ? "아직 안 끝남" : ymd(R[u.b].d));
        [5, 20].forEach(h => { const f = u.a + h < R.length ? (R[u.a + h].c / R[u.a].c - 1) * 100 : null; add(tr, "td", f == null ? "아직" : pct(f), "num " + tone(f)); }); });
    }
    const list = typeof stripOrder === "function" ? stripOrder().filter(s => books[s] && books[s].rows) : [];
    if (list.length > 1) {
      add(box, "p", "관심종목을 같은 기간으로 세면", "mcxh"); const t3 = add(box, "table"); t3.setAttribute("aria-label", "관심종목마다 지금 MACD 가 " + LN + " 위인지 아래인지, 넘은 날 수");
      const h3 = add(add(t3, "thead"), "tr"); [["종목", "거래일"], ["지금", "이어진 날"], ["주봉", "이어진 주"], ["위로 넘음", "번"], ["아래로 넘음", "번"]].forEach(([a, s]) => { const th = add(h3, "th", a); th.scope = "col"; if (s) add(th, "small", s); });
      const tb3 = add(t3, "tbody"); let diff = false;
      list.forEach(s => { const Q = s === sym ? T : mcxTable(books[s].rows, span, by), tr = add(tb3, "tr"), th = add(tr, "th", s); th.scope = "row"; if (s === sym) tr.dataset.on = "1";
        if (!Q.ok) { add(th, "small", Q.n + "일"); add(tr, "td", "기록 부족", "").colSpan = 4; diff = true; return; }
        if (Q.total !== T.total) diff = true; add(th, "small", Q.total + "일"); const p = add(tr, "td", Q.state === "flat" ? "같음" : LN + (Q.state === "up" ? " 위" : " 아래"), ""); add(p, "small", Q.run ? Q.run + "거래일째" : "넘은 적 없음");
        { const K = mcxWeek(books[s].rows), V = K.ok ? (zero ? K.now.zero : K.now) : null, w = add(tr, "td", !V ? "–" : V.state === "flat" ? "같음" : V.state === "up" ? "위" : "아래", ""); add(w, "small", !V ? K.need + "주부터" : V.run ? V.run + "주째" : "넘은 적 없음");
          if (K.ok) w.title = "주봉 MACD · " + K.now.d + " 까지 · 주봉 " + K.n + "개" + (K.partial ? " · 마지막 주는 " + K.now.days + "거래일만 들어 있음" : ""); }
        ["up", "dn"].forEach(k => add(tr, "td", String(Q[k].idx.length), "num")); });
      add(box, "p", "관심종목 목록 순서 그대로이며 순위가 아닙니다." + (diff ? " 거래일 수가 다른 종목은 기록이 짧아 지나온 시기가 다릅니다." : ""));
      const go = add(box, "button", "비교 탭에서 관심종목 전체와 보기", "wbtn"); go.type = "button"; go.id = "chartMcxGo"; go.dataset.n = String(span); go.dataset.b = by;   // 누르면 macdcmp.js 가 비교 탭 "MACD" 표를 같은 기간 · 같은 기준(신호선 · 0선)으로 연다(2026-12-23, 기준은 2026-12-25)
    }
    add(box, "small", "주봉 MACD = 월~금 한 주의 마지막 종가로 같은 " + MCX_F + "·" + MCX_S + "·" + MCX_G + "를 주 단위로 센 값(차트의 \"주봉\"과 같은 봉, 주봉 " + MCX_WK_NEED + "개 이상일 때). 아직 끝나지 않은 주는 그 주 마지막으로 저장된 종가로 세므로 주가 끝나면 값이 바뀔 수 있습니다. 저장된 주봉이 " + mcxWeek(b.rows).n + "개라, 더 긴 기록으로 셈하는 다른 차트의 주봉 MACD 와 값이 조금 다를 수 있습니다(위·아래가 뒤바뀔 만큼 가까울 때는 특히). ");
    add(box, "small", "MACD = 종가의 " + MCX_F + "일 지수이동평균 − " + MCX_S + "일 지수이동평균, 신호선 = MACD 의 " + MCX_G + "일 지수이동평균(차트의 \"MACD\"와 같은 셈). 0선 = MACD 가 0 인 자리(12일 평균과 26일 평균이 같은 자리). 그날의 값은 그날까지의 종가만으로 셈합니다. " + MCX_F + "·" + MCX_S + "·" + MCX_G + "는 널리 쓰는 관습값으로 고정했으며 이 종목에 맞춰 고른 값이 아닙니다. "
      + "지수이동평균은 처음 값을 단순 평균으로 시작하므로 기록 앞쪽의 값은 더 긴 기록으로 셈한 값과 조금 다를 수 있습니다. N거래일 뒤 = 그날 종가에서 N거래일 뒤 종가까지의 등락, 모든 날 = 센 기간의 모든 날에서 같은 N거래일 뒤 등락(견줄 기준). "
      + "\"오른 비율\" 아래 작은 글씨 = 서로 N거래일 이상 떨어진 날만 남겨 센 비율과 95% 윌슨 구간(" + MCX_NMIN + "번 이상일 때만). 구간 등락은 넘은 날 종가에 사서 다시 넘은 날 종가에 판 것처럼 셈한 값이지만, 넘었는지는 그날 장이 끝나야 알 수 있고 수수료·세금·환율·배당은 넣지 않았습니다. 대기 = 아직 N거래일이 안 지난 날. "
      + "저장된 확정 일봉(분할 조정, 배당 미반영) " + R[0].d + " ~ " + R[L].d + " 기준이며 1년 = 최근 252거래일. "
      + "지난 기록을 센 것일 뿐 앞으로의 방향이나 확률이 아니며, 매수·매도 추천이 아닙니다.");
  }
  window.paintChartMcx = paint;
  // 2026-12-27 19:10: 비교 탭 MACD 표 "차트 탭 MACD 칸에서 자세히"(macdcmp.js #cmpMcxChart)에서 올 때 기간(252 | 0)과 기준("sig" | "zero")을 맞춘다. 위로 · 아래로 보기(side)는 그대로
  window.mcxSetPick = (v, w) => { const n = +v, k = w === "zero" ? "zero" : "sig"; if (!MCX_SPANS.some(x => x[1] === n) || (n === span && k === by)) return; span = n; by = k;
    try { localStorage.setItem(KEY, span + "|" + side + (by === "zero" ? "|zero" : "")); } catch (e) { /* 기억만 못 함 */ } try { paint(); } catch (e) { /* 다음에 그릴 때 맞춰짐 */ } };
  if (typeof window.paintChartMon === "function") { const prev = window.paintChartMon; window.paintChartMon = function () { try { prev(); } finally { try { paint(); } catch (e) { /* 이 칸이 실패해도 차트는 그대로 */ } } }; }
})();
