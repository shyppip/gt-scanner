// sellstat.js — 관심종목 탭 "판 기록" 카드 안의 "번 매도와 잃은 매도" (2026-12-25 개발 작업).
// 판 기록(selllog.js)을 번 것과 잃은 것으로 나눠 승률 · 평균 이익과 평균 손실 · 손익비 · 한 건 평균 · 확정 손익을 차례로 더한 선과 그 선의 가장 큰 되돌림 · 들고 있던 날을 함께 보인다. 승률 하나만 크게 보이지 않는다.
// 한 건 = 판 기록 한 줄(나눠 판 것은 따로 셈). 달러 손익 = 주 수 × (판 가격 − 산 가격). 비용 · 세금 · 환율 · 배당은 넣지 않는다.
// 들고 있던 날은 산 기록(buylog.js)에서 먼저 산 것부터 판 것으로 놓고(고른 셈법과 상관없이) 주 수로 무게를 둔 달력 날수다. 산 기록이 모자란 매도는 "모름"으로 뺀다.
// 아직 안 판 것은 들어 있지 않다 — 손실을 안 팔고 들고 있으면 승률이 좋아 보인다는 글을 빼지 말 것. 지난 기록의 요약일 뿐 신호 · 점수 · 예측 · 매매 권유가 아니다(고정 규칙 1-6 · 7-5 · 7-10).
// 커넥터·db 를 부르지 않고 글자는 textContent 로만. 저장하는 값 없음. selllog.js 의 paint 가 slsData · slsPaint 를 부른다. bylSplit · bylCut(buylog.js) · mcxWilson(macdx.js)을 쓴다. slsHeld · slsCalc 는 node 로 테스트할 수 있다.
// 2026-12-25 07:4x: ① "비용까지 빼면"(slsNet · slsMini) — 이 카드의 "수수료 · 환전 비용까지 빼 보기"를 켰을 때만. 비율은 selllog.js 가 넘기는 window.slpRates 값이고 셈은 slgCost 와 같은 달러 셈이다. ② "아직 안 판 것까지 넣으면"(slsOpen) — symsum.js tsmCalc 의 남은 것(left)을 종목 하나 = 한 건으로 놓고, 지금 가격에 모두 판다면의 승률 · 손익비를 판 것만의 값과 나란히 보인다.
//   지금 가격은 "모두 합치면" 카드와 같다(6시간 안에 받아 둔 값 > 저장된 마지막 종가). 새로 부르지 않는다. 실제로 판 것이 아니라는 글을 빼지 말 것.
const SLS_FEW = 10, SLS_EPS = 0.005;   // FEW = 이보다 적으면 "표본 부족"(고정 규칙 7-5), EPS = 이 안쪽이면 본전(달러)
// 판 기록 id → 들고 있던 날(달력, 주 수로 무게) 또는 null(산 기록이 모자람). cut · split 은 buylog.js 의 bylCut · bylSplit
// left(빈 객체)와 today 를 주면 left[종목] = 아직 남은 것을 들고 있는 날(주 수로 무게)을 채운다. 짝이 깨진 종목은 넣지 않는다
function slsHeld(sells, buys, splitsOf, cut, split, left, today) {
  const out = {}, day = d => Date.parse(d) / 86400000;
  [...new Set(sells.map(x => x.sym).concat(left ? buys.map(x => x.sym) : []))].forEach(sym => {
    const S = splitsOf(sym), E = buys.filter(x => x.sym === sym).map(x => ({ d: x.d, id: x.id, buy: true, q: x.q })).concat(sells.filter(x => x.sym === sym).map(x => ({ d: x.t || x.d, id: x.id, buy: false, q: x.q })));
    E.sort((a, b) => (a.d !== b.d ? (a.d < b.d ? -1 : 1) : (b.buy ? 1 : 0) - (a.buy ? 1 : 0) || (a.id < b.id ? -1 : 1)));
    let lots = [], broken = false;   // broken = 산 것보다 많이 판 적이 있어 그 뒤 짝을 믿을 수 없음
    E.forEach(x => {
      const q = x.q * split(S, x.d); if (x.buy) { lots.push({ id: x.id, d: x.d, q, c: 0 }); return; }
      const have = lots.reduce((t, l) => t + l.q, 0); if (broken || have < q - 1e-7) { broken = true; out[x.id] = null; return; }
      const P = cut(lots, q), got = P[0].reduce((t, l) => t + l.q, 0); lots = P[1]; out[x.id] = got > 0 ? P[0].reduce((t, l) => t + l.q * (day(x.d) - day(l.d)), 0) / got : null;
    });
    if (left && !broken) { const q = lots.reduce((t, l) => t + l.q, 0); if (q > 1e-7) left[sym] = Math.max(0, lots.reduce((t, l) => t + l.q * (day(today) - day(l.d)), 0) / q); }
  });
  return out;
}
const slsMed = a => { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
// L = [{id, sym, d, t?, q, b, s}], held = slsHeld 결과, wilson(k, n) → [아래, 위] → 요약
function slsCalc(L, held, wilson) {
  const X = L.map(x => ({ id: x.id, sym: x.sym, day: x.t || x.d, usd: x.q * (x.s - x.b), cost: x.q * x.b, held: held[x.id] == null ? null : held[x.id] })), n = X.length; if (!n) return null;
  const side = f => { const A = X.filter(f), usd = A.reduce((t, x) => t + x.usd, 0), cost = A.reduce((t, x) => t + x.cost, 0), H = A.filter(x => x.held != null).map(x => x.held); return { n: A.length, usd, avg: A.length ? usd / A.length : null, pct: cost ? usd / cost * 100 : null, held: slsMed(H), heldN: H.length }; };
  const win = side(x => x.usd >= SLS_EPS), lose = side(x => x.usd <= -SLS_EPS), total = X.reduce((t, x) => t + x.usd, 0), cost = X.reduce((t, x) => t + x.cost, 0), pay = win.n && lose.n ? win.avg / -lose.avg : null, m = win.n + lose.n;
  // 확정 손익을 판 날 순서로 더한 선(같은 날은 한 점). 0 에서 시작한 고점에서 가장 크게 되돌린 폭
  const by = {}; X.forEach(x => { by[x.day] = (by[x.day] || 0) + x.usd; });
  let sum = 0, peak = 0, peakD = "", worst = 0, from = "", to = ""; const line = Object.keys(by).sort().map(d => { sum += by[d]; if (sum > peak) { peak = sum; peakD = d; } if (peak - sum > worst + 1e-9) { worst = peak - sum; from = peakD; to = d; } return { d, v: sum }; });
  const big = X.reduce((a, x) => (x.usd > a.usd ? x : a), X[0]), bad = X.reduce((a, x) => (x.usd < a.usd ? x : a), X[0]);
  return { n, win, lose, flat: n - m, m, rate: m ? win.n / m * 100 : null, ci: m >= SLS_FEW ? wilson(win.n, m).map(v => v * 100) : null, pay, even: pay == null ? null : 100 / (1 + pay), total, avg: total / n, pct: cost ? total / cost * 100 : null,
    big: big.usd >= SLS_EPS ? { sym: big.sym, day: big.day, usd: big.usd, rest: total - big.usd } : null, bad: bad.usd <= -SLS_EPS ? { sym: bad.sym, day: bad.day, usd: bad.usd } : null, line, drop: worst >= SLS_EPS ? { usd: worst, from, to } : null, unk: X.filter(x => x.held == null).length };
}
// 비용을 뺀 달러 손익 한 건: 판 돈 × (1 − 팔 때)(1 − 환전) − 산 돈 × (1 + 살 때)(1 + 환전). c = {b, f, s} %, null 이면 비용 없음
function slsNet(q, b, s, c) { return c ? q * s * (1 - c.f / 100) * (1 - c.s / 100) - q * b * (1 + c.b / 100) * (1 + c.s / 100) : q * (s - b); }
// 달러 손익 목록 → 승률 · 손익비 · 평균(본전은 승률과 손익비에서 뺌). 빈 목록이면 null
function slsMini(A) {
  if (!A.length) return null; const W = A.filter(v => v >= SLS_EPS), L = A.filter(v => v <= -SLS_EPS), add = a => a.reduce((t, v) => t + v, 0), m = W.length + L.length, pay = W.length && L.length ? (add(W) / W.length) / (-add(L) / L.length) : null;
  return { n: A.length, w: W.length, l: L.length, m, rate: m ? W.length / m * 100 : null, pay, even: pay == null ? null : 100 / (1 + pay), up: W.length ? add(W) / W.length : null, dn: L.length ? add(L) / L.length : null, avg: add(A) / A.length, total: add(A) };
}
// 안 판 것. list = tsmCalc 의 list 가운데 left 가 있는 것, left = slsHeld 가 채운 날수, sold = 판 것의 달러 손익(비용을 켰으면 뺀 값), c = 비율 또는 null
function slsOpen(list, left, sold, c) {
  const X = list.filter(o => o.left != null).map(o => ({ usd: slsNet(o.qty, o.avg, o.px, c), held: left[o.sym] == null ? null : left[o.sym] })); if (!X.length) return null;
  const days = f => { const H = X.filter(x => f(x.usd) && x.held != null).map(x => x.held); return { v: slsMed(H), n: H.length }; }, M = slsMini(X.map(x => x.usd));
  return { M, up: days(v => v >= SLS_EPS), dn: days(v => v <= -SLS_EPS), all: slsMini(sold.concat(X.map(x => x.usd))) };
}
if (typeof module !== "undefined") module.exports = { slsHeld, slsCalc, slsNet, slsMini, slsOpen, SLS_FEW };

let slsAll = false;   // 모든 해를 함께 볼지(기억하지 않음)
// 안 판 것의 셈거리(symsum.js 와 같은 규칙) → {list, skip, name 가격 이름들} 또는 null
function slsNow(D) {
  if (typeof tsmCalc !== "function" || typeof window.avcMap !== "function" || typeof avcNum !== "function") return null;
  const m = window.avcMap(), hold = Object.keys(m).map(s => ({ sym: s, avg: avcNum((m[s] || {}).avg), qty: avcNum((m[s] || {}).qty) })).filter(h => h.avg > 0 && h.qty > 0), name = new Set(), P = {};
  const px = s => { if (s in P) return P[s]; let g = null; try { g = typeof window.watchNowGet === "function" ? window.watchNowGet(s) : null; } catch (e) { /* 저장 종가로 */ } if (g && g.price > 0 && Date.now() - g.at <= 6 * 3600000) { name.add("받아 둔 지금 가격"); return (P[s] = g.price); } const B = typeof window.watchBarGet === "function" ? window.watchBarGet(s) : null; if (B) { name.add((+B.d.slice(5, 7)) + "/" + (+B.d.slice(8, 10)) + " 종가"); return (P[s] = B.px); } const b = typeof books !== "undefined" ? books[s] : null, r = b && b.rows ? b.rows.filter(x => x && !x.live && x.c > 0).pop() : null; if (r) name.add((+r.d.slice(5, 7)) + "/" + (+r.d.slice(8, 10)) + " 종가"); return (P[s] = r ? r.c : null); };
  const mine = x => !D.pick || x.sym === D.pick, R = tsmCalc(D.buys.filter(mine), D.rows.filter(mine), hold.filter(mine), D.splitsOf, px, () => null, null, typeof bylHow === "function" ? bylHow() : "avg");
  return { list: R.list.filter(o => o.left != null), skip: R.skip.map(x => x.sym + "(" + (x.why === "over" ? "산 것보다 많이 팖" : "가격을 모름") + ")"), name: [...name].sort() };
}
// D = { rows 모든 판 기록, buys 산 기록, year, pick 볼 종목, splitsOf, c 비용 비율(켰고 바르게 적었을 때만) }
function slsData(D) {
  if (typeof bylCut !== "function" || typeof bylSplit !== "function" || typeof mcxWilson !== "function") return null;
  const P = D.rows.filter(x => !D.pick || x.sym === D.pick), Y = P.filter(x => x.d.startsWith(D.year)), L = slsAll ? P : Y, c = D.c || null, left = {}, S = slsCalc(L, slsHeld(D.rows, D.buys, D.splitsOf, bylCut, bylSplit, left, new Date(Date.now() - 5 * 3600000).toISOString().slice(0, 10)), mcxWilson);
  if (!S) return null;
  const sold = L.map(x => slsNet(x.q, x.b, x.s, c)), N = slsNow(D), O = N && slsOpen(N.list, left, sold, c);
  return { cost: c && { M: slsMini(sold), flip: L.filter((x, i) => x.q * (x.s - x.b) >= SLS_EPS && sold[i] < SLS_EPS).length }, raw: slsMini(L.map(x => slsNet(x.q, x.b, x.s, null))), all: slsAll, sold: slsMini(sold), open: O && Object.assign(O, { name: N.name }), skip: N ? N.skip : [], S, year: D.year, pick: D.pick, nYear: Y.length, nAll: P.length, buys: D.buys.length };
}
function slsPaint(out, W, again) {
  if (!W) return;
  if (!document.getElementById("slsStyle")) { const st = document.createElement("style"); st.id = "slsStyle"; st.textContent = "#slsBox{display:grid;grid-template-columns:minmax(0,1fr);gap:8px}#slsBox>*{margin:0}#slsBox .slbar{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:2px 10px;font-size:13px}#slsBox .slbar i{grid-column:1/-1;display:block;height:10px;border-radius:3px;background:currentColor;min-width:2px}#slsBox svg{display:block;width:100%;height:110px}#slsBox .slax{display:flex;justify-content:space-between;gap:10px;font-size:12px;color:var(--soft)}#slsBox p b{white-space:nowrap}#slsBox .slt{width:100%;border-collapse:collapse;table-layout:fixed;font-size:13px}#slsBox .slt th,#slsBox .slt td{padding:8px 0 8px 4px;text-align:right;border-bottom:1px solid var(--line);font-weight:500;overflow-wrap:anywhere}#slsBox .slt thead th{font-size:12px;color:var(--soft)}#slsBox .slt th:first-child{text-align:left;padding-left:0;width:26%;color:var(--soft)}"; document.head.appendChild(st); }
  const el = (to, tag, cls, text) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; to.appendChild(x); return x; }, box = el(out, "div"); box.id = "slsBox";
  const num = (v, k) => Math.abs(v).toLocaleString("en-US", { minimumFractionDigits: k, maximumFractionDigits: k }), sign = (v, e) => (Math.abs(v) < e ? "" : v < 0 ? "\u2212" : "+"), usd = v => (Math.abs(v) < SLS_EPS ? "$0" : sign(v, 0) + "$" + num(v, 2)), pct = v => sign(v, 0.05) + num(v, 1) + "%", tone = v => (v >= SLS_EPS ? "up" : v <= -SLS_EPS ? "down" : ""), ymd = d => d.slice(2).replace(/-/g, "/"), days = v => num(v, 0) + "일";
  const S = W.S, few = S.m < SLS_FEW; el(box, "h3", "", (W.pick ? W.pick + " · " : "") + "번 매도와 잃은 매도").id = "slsHead";
  if (W.nAll > W.nYear) { const g = el(box, "div", "sgr sgy"); g.setAttribute("role", "group"); g.setAttribute("aria-label", "셈할 기록 고르기"); [[false, W.year + "년 " + W.nYear + "건"], [true, "모든 해 " + W.nAll + "건"]].forEach(([v, t]) => { const b = el(g, "button", "wbtn", t); b.type = "button"; b.dataset.sls = v ? "1" : "0"; b.setAttribute("aria-pressed", String(slsAll === v)); b.addEventListener("click", () => { slsAll = v; again(); const x = document.querySelector('#slsBox [data-sls="' + (v ? 1 : 0) + '"]'); if (x) x.focus({ preventScroll: true }); }); }); }
  if (few) el(box, "p", "sgw", "표본 부족: 이익이나 손실이 난 매도가 " + S.m + "건뿐입니다. " + SLS_FEW + "건이 안 되면 한두 건으로도 아래 값이 크게 바뀝니다.");
  const top = Math.max(S.win.avg || 0, -(S.lose.avg || 0));
  [["번 매도", S.win], ["잃은 매도", S.lose]].forEach(([k, z]) => { if (!z.n) return; const r = el(box, "div", "slbar"); el(r, "span", "", k + " " + z.n + "건, 한 건 평균"); el(r, "b", "num " + tone(z.avg), usd(z.avg) + " (" + pct(z.pct) + ")"); el(r, "i", tone(z.avg)).style.width = (top ? Math.abs(z.avg) / top * 100 : 0).toFixed(1) + "%"; });
  const u = el(box, "dl"), line = (k, t, c) => { const d = el(u, "div"); el(d, "dt", "", k); el(d, "dd", "num " + (c || ""), t); }; u.id = "slsSum"; u.setAttribute("aria-label", "번 매도와 잃은 매도 요약");
  if (S.m) line("이익으로 판 비율(승률)", S.win.n + " / " + S.m + "건, " + num(S.rate, 0) + "%");
  if (S.ci) line("승률의 95% 구간(참고)", num(S.ci[0], 0) + " ~ " + num(S.ci[1], 0) + "%");
  line("손익비 (평균 이익 ÷ 평균 손실)", S.pay == null ? (S.lose.n ? "번 매도 없음" : "잃은 매도 없음") : num(S.pay, 2)); if (S.even != null) line("이 손익비에서 본전이 되는 승률", num(S.even, 0) + "%");
  line("한 건 평균 손익", usd(S.avg), tone(S.avg)); line("모두 합한 확정 손익", usd(S.total) + " (" + pct(S.pct) + ")", tone(S.total));
  if (S.big && S.n > 1) line("가장 크게 번 1건을 빼면", usd(S.big.rest), tone(S.big.rest)); if (S.big) line("가장 크게 번 것", S.big.sym + " " + usd(S.big.usd), "up"); if (S.bad) line("가장 크게 잃은 것", S.bad.sym + " " + usd(S.bad.usd), "down");
  if (S.win.heldN) line("번 매도, 들고 있던 날의 가운데 값", days(S.win.held) + " (" + S.win.heldN + "건)"); if (S.lose.heldN) line("잃은 매도, 들고 있던 날의 가운데 값", days(S.lose.held) + " (" + S.lose.heldN + "건)");
  if (S.line.length > 1) {
    const w = 320, h = 110, NS = "http://www.w3.org/2000/svg", V = [0].concat(S.line.map(p => p.v)), lo = Math.min(...V), hi = Math.max(...V), y = v => 6 + (hi - v) / (hi - lo || 1) * (h - 12), x = i => i / (V.length - 1) * w, svg = document.createElementNS(NS, "svg");
    el(box, "p", "", "확정 손익을 판 날 순서로 더한 선 (점선은 0)"); svg.setAttribute("viewBox", "0 0 " + w + " " + h); svg.setAttribute("preserveAspectRatio", "none"); svg.setAttribute("role", "img"); svg.setAttribute("aria-label", "확정 손익을 더한 선, 마지막 " + usd(S.total));
    const put = (t, o) => { const e = document.createElementNS(NS, t); Object.keys(o).forEach(k => e.setAttribute(k, o[k])); e.setAttribute("vector-effect", "non-scaling-stroke"); svg.appendChild(e); };
    put("line", { x1: 0, x2: w, y1: y(0), y2: y(0), stroke: "currentColor", "stroke-opacity": 0.45, "stroke-dasharray": "4 4" });
    put("polyline", { points: V.map((v, i) => x(i).toFixed(1) + "," + y(v).toFixed(1)).join(" "), fill: "none", stroke: "currentColor", "stroke-width": 2, "stroke-linejoin": "round" }); box.appendChild(svg);
    const a = el(box, "div", "slax num"); el(a, "span", "", ymd(S.line[0].d)); el(a, "span", "", ymd(S.line[S.line.length - 1].d));
    if (S.drop) { const p = el(box, "p"); p.append("더한 손익이 가장 크게 되돌아간 폭은 "); el(p, "b", "num down", "\u2212$" + num(S.drop.usd, 2)); p.append(S.drop.from ? " 입니다(" + ymd(S.drop.from) + " → " + ymd(S.drop.to) + ")." : " 입니다(처음부터 " + ymd(S.drop.to) + "까지)."); }
  }
  if (S.flat) el(box, "p", "", "본전에 판 " + S.flat + "건은 승률과 손익비에서 뺐습니다.");
  if (S.unk) el(box, "p", "", "들고 있던 날은 " + S.unk + "건을 뺐습니다(\"산 기록\"에 짝이 되는 매수가 없거나 모자람).");
  el(box, "p", "sgw", (W.open ? "위의 값에는 아직 팔지 않은 것이" : "아직 팔지 않은 것은") + " 들어 있지 않습니다. 손실 난 종목을 팔지 않고 들고 있으면 승률이 실제보다 좋아 보입니다.");
  // 두 값을 나란히 놓는 표. A · Z = slsMini 결과
  const pair = (id, name, ha, hz, A, Z) => {
    const t = el(box, "table", "slt"); t.id = id; t.setAttribute("aria-label", name); const h = el(el(t, "thead"), "tr"); ["", ha, hz].forEach(x => { el(h, "th", "", x).scope = "col"; }); const tb = el(t, "tbody");
    const row = (k, f, c) => { const tr = el(tb, "tr"); el(tr, "th", "", k).scope = "row"; [A, Z].forEach(m => el(tr, "td", "num " + (c ? tone(c(m)) : ""), f(m))); };
    row("승률", m => (m.m ? m.w + " / " + m.m + ", " + num(m.rate, 0) + "%" : "없음")); row("손익비", m => (m.pay == null ? "없음" : num(m.pay, 2))); row("본전 승률", m => (m.even == null ? "없음" : num(m.even, 0) + "%")); row("한 건 평균", m => usd(m.avg), m => m.avg); row("모두 합", m => usd(m.total), m => m.total);
  };
  if (W.cost) {
    el(box, "h3", "", "비용까지 빼면"); pair("slsCost", "비용을 빼기 전과 뺀 뒤", "빼기 전", "뺀 뒤", W.raw, W.cost.M);
    if (W.cost.flip) el(box, "p", "sgw", "이익으로 판 것 가운데 " + W.cost.flip + "건은 비용을 빼면 이익이 남지 않습니다.");
    el(box, "p", "", "적어 둔 수수료와 환전 비율을 모든 기록에 똑같이 쓰고, 살 때와 팔 때 모두 환전했다고 놓은 달러 셈입니다.");
  }
  if (W.open) {
    const O = W.open, M = O.M, top2 = Math.max(M.up || 0, -(M.dn || 0)); el(box, "h3", "", "아직 안 판 것까지 넣으면").id = "slsOpenHead";
    [["이익인 종목", M.w, M.up], ["손실인 종목", M.l, M.dn]].forEach(([k, n, v]) => { if (!n) return; const r = el(box, "div", "slbar"); el(r, "span", "", k + " " + n + "개, 한 종목 평균"); el(r, "b", "num " + tone(v), usd(v)); el(r, "i", tone(v)).style.width = (top2 ? Math.abs(v) / top2 * 100 : 0).toFixed(1) + "%"; });
    pair("slsOpen", "판 것만 본 값과 안 판 것까지 넣은 값", "판 것만", "모두 판다면", W.sold, O.all);
    const H = [["이익인 종목", O.up], ["손실인 종목", O.dn]].filter(x => x[1].n); if (H.length) el(box, "p", "", "안 판 것을 들고 있는 날의 가운데 값: " + H.map(([k, d]) => k + " " + days(d.v) + "(" + d.n + "개)").join(", ") + ".");
    el(box, "p", "", "실제로 판 것이 아니라, 들고 있는 것을 " + O.name.join(" · ") + "에 모두 판다고 놓은 셈입니다" + (W.cost ? "(비용을 뺀 값)" : "") + ". 안 판 것은 종목 하나를 한 건으로 셉니다." + (W.all ? "" : " 판 것은 " + W.year + "년 것만, 안 판 것은 산 해와 상관없이 모두 넣었습니다."));
  }
  if (W.skip.length) el(box, "p", "sgw", "안 판 것을 셈하지 못해 뺀 종목: " + W.skip.join(", ") + ".");
  el(box, "p", "sgf", "한 건은 판 기록 한 줄이라 나눠 판 것은 따로 셈합니다. 달러 손익이며 수수료와 환전은 \"수수료 · 환전 비용까지 빼 보기\"를 켰을 때만 넣고 세금, 환율, 배당은 넣지 않았습니다. 들고 있던 날은 먼저 산 것부터 판 것으로 놓은 달력 날수입니다. " + (S.ci ? "95% 구간은 매도가 서로 상관없다고 놓은 값인데, 같은 시기에 판 것은 함께 움직여 실제로는 더 넓습니다. " : "") + "지난 기록의 요약이며 앞으로의 승률이나 수익을 뜻하지 않습니다.");
}
