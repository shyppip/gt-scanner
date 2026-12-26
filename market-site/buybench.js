// buybench.js — 관심종목 탭 "같은 돈으로 QQQ 를 샀다면" 카드 (2026-12-24 개발 작업).
// "산 기록"(buylog.js)에 적은 것마다 같은 날 같은 돈으로 QQQ(나스닥 100 ETF)를 샀다고 놓고, 내 기록의 손익과 나란히 보인다.
//   산 날: 그날 산 돈(주 수 × 가격) ÷ 그날 QQQ 종가 = QQQ 주 수. 쉬는 날을 적었으면 그 앞 거래일 종가(5일 안)
//   판 날("판 기록" selllog.js): 그 종목에서 판 비율만큼 그 종목 몫의 QQQ 도 그날 종가에 판다(3분의 1을 팔았으면 QQQ 도 3분의 1)
//   손익 = 팔아서 받은 돈 + 남은 것의 값 − 산 돈. 등락 = 손익 ÷ 산 돈 모두. 양쪽의 산 돈이 같아 그대로 견줄 수 있다
// 양쪽 모두 같은 날(저장 일봉이 함께 있는 마지막 날)의 종가로만 셈한다. 그날 뒤의 기록은 양쪽에서 뺀다. "빠진 거래일 이어 보기"(dayfill.js)를 켜면 books 를 따라 그 날까지 늘어난다.
// 남은 주식을 산 것보다 많이 판 종목 · QQQ 나 그 종목의 저장 일봉보다 먼저 산 것이 있는 종목 · 저장 일봉이 없는 종목은 통째로 빼고 이름과 까닭을 적는다.
// 2026-12-24 04:1x: 견줄 종목을 QQQ 말고 저장 일봉이 있는 다른 종목으로도 고른다. 고른 종목은 localStorage "buy-bench-sym"(BVS_KEY)에 남고 그릴 때마다 읽는다. 처음 값 · 읽지 못할 때는 QQQ. 여러 종목의 결과를 한꺼번에 늘어놓거나 순위를 매기지 않는다(지나고 나서 고른 비교가 된다).
// 2026-12-25 05:36: "넣고 뺀 돈을 지우고 보면"(bvsPath · #hbvsPath): 산 기록 · 판 기록대로 날마다의 보유 금액과 들어가 있는 돈, 그리고 더 산 돈 · 판 돈의 영향을 지운 등락(시간가중)으로 본 최대 낙폭 · 되찾은 날 · 지금 자리. holdrisk.js 의 hrkPath("지금 주식 수를 1년 전부터")와는 다른 셈이다.
// 지난 기록의 셈일 뿐이다 — 점수·순위·예측·매수·매도 판단을 만들지 않는다(고정 규칙 1-6). 커넥터·db 를 부르지 않고 기록을 바꾸지 않는다. 글자는 textContent 로만.
// buylog.js(bylClean·bylSplit) · selllog.js(slgClean) 다음, watchjump.js 앞에 불러온다. bvsCalc 는 node 로 테스트할 수 있다.
const BVS_BASE = "QQQ", BVS_KEY = "buy-bench-sym", BVS_GAP = 5, BVS_OUT = 0.05, BVS_FEW = 20, BVS_DEEP = 10;   // GAP = 쉬는 날이면 며칠 앞까지 종가를 찾나, OUT = 그날 저가~고가를 이만큼 넘게 벗어나면 알림, FEW = 이보다 짧으면 기간이 짧다고 알림(거래일), DEEP = 고점에서 이만큼(%) 넘게 내려가 있던 날을 셈
// 옛날이 앞인 일봉에서 day 또는 그 앞 gap 일 안의 마지막 봉. 없으면 null
function bvsBar(rows, day, gap) {
  let a = 0, z = rows.length - 1, k = -1; while (a <= z) { const m = (a + z) >> 1; if (rows[m].d <= day) { k = m; a = m + 1; } else z = m - 1; }
  return k >= 0 && (Date.parse(day) - Date.parse(rows[k].d)) / 86400000 <= gap ? rows[k] : null;
}
// buys = bylClean 결과, sells = slgClean 결과, splitsOf(sym), rowsOf(sym) → 일봉(옛날이 앞), base = 견줄 종목 일봉
// → {ok, end, from, days, list:[{sym, paid, got, val, bGot, bVal, n, m}], sum, line:[{d, me, base}], skip:[{sym, why}], late 셈 뒤 기록 수, odd:[{sym, d}]}
function bvsCalc(buys, sells, splitsOf, rowsOf, base) {
  const K = typeof bylSplit === "function" ? bylSplit : require("./buylog.js").bylSplit, ok = R => (Array.isArray(R) ? R : []).filter(r => r && !r.live && typeof r.d === "string" && isFinite(r.c) && r.c > 0);
  const Q = ok(base), skip = [], use = []; if (!Q.length) return { ok: false, why: "base", skip, late: 0, odd: [] };
  [...new Set(buys.map(x => x.sym))].sort().forEach(sym => {
    const R = ok(rowsOf(sym)), B = buys.filter(x => x.sym === sym), first = B.reduce((m, x) => (x.d < m ? x.d : m), "9999");
    if (!R.length) skip.push({ sym, why: "none" }); else if (first < R[0].d) skip.push({ sym, why: "old" }); else if (first < Q[0].d) skip.push({ sym, why: "young" }); else use.push({ sym, R, B, first });
  });
  if (!use.length) return { ok: false, why: "skip", skip, late: 0, odd: [] };
  const end = use.reduce((m, u) => (u.R[u.R.length - 1].d < m ? u.R[u.R.length - 1].d : m), Q[Q.length - 1].d), last = bvsBar(Q, end, 0) || bvsBar(Q, end, 9), list = [], odd = []; let late = 0;
  use.forEach(u => {
    const S = splitsOf(u.sym), E = [];
    u.B.forEach(x => { if (x.d > end) { late++; return; } E.push({ d: x.d, id: x.id, buy: true, q: x.q * K(S, x.d), usd: x.q * x.p }); const b = bvsBar(u.R, x.d, BVS_GAP), p = x.p / K(S, x.d); if (b && b.h > 0 && b.l > 0 && (p > b.h * (1 + BVS_OUT) || p < b.l * (1 - BVS_OUT))) odd.push({ sym: u.sym, d: x.d }); });
    sells.forEach(x => { if (x.sym !== u.sym) return; const d = x.t || x.d; if (d < u.first) return; if (d > end) { late++; return; } E.push({ d, id: x.id, buy: false, q: x.q * K(S, d), usd: x.q * x.s }); });
    if (!E.some(x => x.buy)) return;
    E.sort((a, b) => (a.d !== b.d ? (a.d < b.d ? -1 : 1) : (b.buy ? 1 : 0) - (a.buy ? 1 : 0) || (a.id < b.id ? -1 : 1)));
    const o = { sym: u.sym, paid: 0, got: 0, bGot: 0, n: 0, m: 0, R: u.R, steps: [] }; let q = 0, w = 0, why = "";
    E.forEach(x => {
      if (why) return; const b = bvsBar(Q, x.d, BVS_GAP); if (!b) { why = "gap"; return; }
      if (x.buy) { q += x.q; w += x.usd / b.c; o.paid += x.usd; o.n++; }
      else { if (x.q > q + 1e-6) { why = "over"; return; } const left = q - x.q < 1e-7 ? 0 : q - x.q, r = 1 - left / q; o.got += x.usd; o.bGot += w * r * b.c; w = left ? w * (1 - r) : 0; q = left; o.m++; }
      o.steps.push({ d: x.d, q, w, paid: o.paid, got: o.got, bGot: o.bGot });
    });
    if (why) { skip.push({ sym: u.sym, why }); return; }
    o.qty = q; o.val = q * bvsBar(u.R, end, 9).c; o.bVal = w * last.c; list.push(o);
  });
  const oddOk = odd.filter(x => list.some(o => o.sym === x.sym)); if (!list.length) return { ok: false, why: late && !skip.length ? "late" : "skip", end, skip, late, odd: oddOk };
  const from = list.reduce((m, o) => (o.steps[0].d < m ? o.steps[0].d : m), "9999"), add = k => list.reduce((s, o) => s + o[k], 0), sum = { paid: add("paid"), got: add("got"), val: add("val"), bGot: add("bGot"), bVal: add("bVal") };
  const start = bvsBar(Q, from, BVS_GAP).d, line = Q.filter(r => r.d >= start && r.d <= end).map(r => {
    let me = 0, bs = 0; list.forEach(o => { let s = null; for (const t of o.steps) { if (t.d <= r.d || r.d === start && t.d === from) s = t; else break; } if (!s) return; const b = s.q > 0 ? bvsBar(o.R, r.d, 9) : null; me += s.got + (b ? s.q * b.c : 0) - s.paid; bs += s.bGot + s.w * r.c - s.paid; });
    return { d: r.d, me, base: bs };
  });
  return { ok: true, end, from, days: line.length - 1, list, sum, line, skip, late, odd: oddOk };
}
// 넣고 뺀 돈을 지운 등락. R = bvsCalc 결과, base = 견줄 종목 일봉, dd = cmpDrawdown(node 시험 때 넘김). 5거래일이 안 되면 null
// 하루 등락 = (그날 종가 보유 금액 + 그날 판 돈) ÷ (전날 보유 금액 + 그날 산 돈). 이것을 이어 곱한 것이 c(첫 사기 전 = 1). 더 사거나 판 것만으로는 바뀌지 않는다. 다 팔아 가진 것이 없던 날은 그대로 둔다(견줄 종목 줄도 함께 쉼)
// 견줄 종목은 종가에 샀다고 놓았으므로 첫날 = 1, 그 뒤 종가 등락. drop.usd = 고점 → 바닥 사이 내 손익(달러, 그사이 더 산 것 포함), parts = 그 종목별 몫(모두 더하면 usd)
function bvsPath(R, base, dd) {
  dd = dd || (typeof cmpDrawdown === "function" ? cmpDrawdown : null); if (!dd || !R || !R.ok || R.line.length < 6) return null;
  const C = new Map(base.filter(r => r && !r.live).map(r => [r.d, r.c])), first = R.line[0].d, me = [], bs = []; let p = null, c = 1, b = 1, top = 0, deep = 0, idle = 0;
  const days = R.line.map(({ d }) => {
    const x = { d, v: 0, paid: 0, got: 0, own: {} };
    R.list.forEach(o => { let s = null; for (const t of o.steps) { if (t.d <= d || d === first && t.d === R.from) s = t; else break; } if (!s) { x.own[o.sym] = 0; return; } const k = s.q > 0 ? bvsBar(o.R, d, 9) : null, v = k ? s.q * k.c : 0; x.v += v; x.paid += s.paid; x.got += s.got; x.own[o.sym] = v + s.got - s.paid; });
    const den = (p ? p.v : 0) + x.paid - (p ? p.paid : 0); if (den > 0) c *= (x.v + x.got - (p ? p.got : 0)) / den; else idle++;
    if (p && p.v > 0) b *= C.get(d) / C.get(p.d);
    top = Math.max(top, c); if (den > 0 && (c / top - 1) * 100 <= -BVS_DEEP) deep++;
    me.push({ d, c }); bs.push({ d, c: b }); p = x; return x;
  });
  const r = dd(me, 0, 5), q = dd(bs, 0, 5); if (r.short || q.short) return null;
  const n = days.length - 1, at = d => days.findIndex(x => x.d === d), sum = x => R.list.reduce((s, o) => s + x.own[o.sym], 0), m = r.mdd; let drop = null;
  if (m) { const i = at(m.peakD), k = at(m.troughD), parts = R.list.map(o => ({ sym: o.sym, usd: days[k].own[o.sym] - days[i].own[o.sym] })).filter(x => Math.abs(x.usd) >= 0.005).sort((x, y) => x.usd - y.usd); drop = { pct: m.pct, from: m.peakD, to: m.troughD, days: k - i, usd: sum(days[k]) - sum(days[i]), more: days[k].paid - days[i].paid, rec: m.rec, back: m.rec ? at(m.rec) - k : null, need: m.need, parts }; }
  return { n, days, me, bs, pct: (c - 1) * 100, bPct: (b - 1) * 100, bMdd: q.mdd ? { pct: q.mdd.pct, from: q.mdd.peakD, to: q.mdd.troughD } : null, drop, peak: r.peak.d, now: r.fromPeak, since: n - at(r.peak.d), deep, idle, held: days[n].v > 0 };
}
// 고른 종목(want)이 고를 수 있는 목록(syms)에 있으면 그것, 아니면 QQQ
function bvsPick(want, syms) { return typeof want === "string" && syms.includes(want) ? want : BVS_BASE; }
// 티커를 글자 이름으로 읽을 때 받침이 있으면(L · M · N · R) "을", 없으면 "를"
function bvsJosa(sym) { return /[LMNR]$/.test(sym) ? "을" : "를"; }
// 이름에 2X · 3X 가 든 레버리지 ETF 면 그 배수, 아니면 0
function bvsLev(name) { const m = /(?:^|\s)(\d(?:\.\d+)?)X(?:\s|$)/i.exec(name || ""); return m && +m[1] > 1 ? +m[1] : 0; }
// 산 돈 paid 에 대한 손익 [달러, %]
function bvsGain(paid, got, val) { const g = got + val - paid; return [g, g / paid * 100]; }
if (typeof module !== "undefined") module.exports = { BVS_BASE, BVS_KEY, bvsPick, bvsJosa, bvsLev, bvsBar, bvsCalc, bvsPath, bvsGain };

if (typeof document !== "undefined" && typeof window !== "undefined") (function () {
  const log = document.getElementById("hblog"); if (!log || typeof books === "undefined" || typeof bylClean !== "function" || typeof slgClean !== "function" || typeof onShow === "undefined") return;
  const KEY = "watch-buybench-open", B = "#hbvs"; let open = window.innerWidth >= 820, painted = "", forced = "", base = BVS_BASE;
  try { const v = localStorage.getItem(KEY); if (v != null) open = v === "1"; } catch (e) { /* 기억 못 해도 동작 */ }
  const st = document.createElement("style");
  st.textContent = B + "{background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:6px 14px 12px;display:flex;flex-direction:column;gap:8px}" + B + "[hidden]{display:none}"
    + B + " .bvh{display:flex;align-items:center;justify-content:space-between;gap:10px;min-height:40px;width:100%;padding:0;text-align:left;font-size:15px;font-weight:600}" + B + " .bvh i{flex:0 0 auto;font-style:normal;font-size:12px;font-weight:400;color:var(--soft);border:1px solid var(--line);border-radius:999px;padding:4px 11px}"
    + B + " .bvout{display:flex;flex-direction:column;gap:8px}" + B + " p{margin:0;font-size:13px;color:var(--soft);overflow-wrap:anywhere}" + B + " p b{font-weight:600;color:var(--ink)}" + B + " .up," + B + " p b.up{color:var(--up)}" + B + " .down," + B + " p b.down{color:var(--down)}" + B + " .bvw{color:var(--ma5)}" + B + " .bvf{font-size:11.5px;color:var(--muted)}" + B + " h3{margin:6px 0 0;font-size:13px;font-weight:600}"
    + B + " table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:13px}" + B + " th," + B + " td{padding:8px 0 8px 4px;text-align:right;vertical-align:top;border-bottom:1px solid var(--line);font-weight:500;overflow-wrap:anywhere}" + B + " thead th{font-size:12px;color:var(--soft)}" + B + " th:first-child{text-align:left;padding-left:0;width:32%}" + B + " td small{display:block;font-size:11px;font-weight:400;color:var(--muted)}"
    + B + " .bvpick{display:flex;flex-direction:column;gap:3px;font-size:12px;color:var(--soft);max-width:320px}" + B + " select{font:inherit;font-size:16px;min-height:44px;color:var(--ink);background:var(--bg);border:1px solid var(--line);border-radius:10px;padding:6px 10px;width:100%;min-width:0;text-overflow:ellipsis}" + B + " select:focus-visible{outline:2px solid var(--ma20);outline-offset:1px}"
    + B + " .bvp{display:flex;flex-direction:column;gap:8px}" + B + " .bvl i.r{border-top:8px solid var(--down);opacity:.35}" + B + " .bvp p b{white-space:nowrap}"
    + B + " svg{display:block;width:100%;height:140px}" + B + " .bvl{display:flex;flex-wrap:wrap;gap:2px 14px;font-size:12.5px;color:var(--soft)}" + B + " .bvl i{display:inline-block;width:14px;height:0;border-top:3px solid var(--ma20);margin-right:5px;vertical-align:middle}" + B + " .bvl i.b{border-top:3px dashed var(--soft)}" + B + " .bvx{display:flex;justify-content:space-between;font-size:11.5px;color:var(--muted)}";
  document.head.appendChild(st);
  const el = (to, tag, cls, text) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; to.appendChild(x); return x; };
  const fix = (v, k) => Math.abs(v).toLocaleString("en-US", { minimumFractionDigits: k, maximumFractionDigits: k }), usd = v => "$" + fix(v, Math.abs(v) < 1000 ? 2 : 0), sg = v => (v < 0 ? "\u2212" : "+");
  const gain = v => (Math.abs(v) < 0.005 ? "$0" : sg(v) + usd(v)), pct = v => (Math.abs(v) < 0.05 ? "0.0%" : sg(v) + fix(v, 1) + "%"), pp = v => (Math.abs(v) < 0.05 ? "0.0%p" : sg(v) + fix(v, 1) + "%p"), tone = v => (Math.abs(v) < 0.05 ? "" : v > 0 ? "up" : "down"), ymd = d => d.slice(2).replace(/-/g, "/"), md = d => (+d.slice(5, 7)) + "/" + (+d.slice(8, 10));
  const box = document.createElement("section"); box.id = "hbvs"; box.setAttribute("aria-label", "같은 돈으로 다른 종목을 샀다면"); box.hidden = true; log.after(box);
  const head = el(box, "button", "bvh"), title = el(head, "span"), arrow = el(head, "i"), out = el(box, "div", "bvout"); head.type = "button";
  const load = (k, f) => { try { return f(JSON.parse(localStorage.getItem(k))); } catch (e) { return []; } };
  const splitsOf = s => { const m = typeof indexInfo !== "undefined" && indexInfo && indexInfo.tickers ? indexInfo.tickers.find(t => t.sym === s) : null; return m && m.splits; }, rowsOf = s => (books[s] || {}).rows;
  const WHY = { none: () => "저장 일봉 없음", old: () => "저장 일봉이 시작되기 전에 산 기록이 있음", young: () => base + " 저장 일봉이 시작된 " + ymd(rowsOf(base)[0].d) + " 보다 먼저 산 기록이 있음", over: () => "산 것보다 많이 팖", gap: () => "그날의 " + base + " 종가 없음" };
  const nameOf = s => (books[s] || {}).name || "", choices = () => { const L = Object.keys(books).filter(s => (rowsOf(s) || []).some(r => r && !r.live)).sort(); return L.includes(BVS_BASE) ? [BVS_BASE].concat(L.filter(s => s !== BVS_BASE)) : L; };
  // 견줄 종목 고르기. 고르면 기억하고 다시 그린다
  function picker(list) {
    const lb = el(out, "label", "bvpick", "견줄 종목"), sel = el(lb, "select"); list.forEach(s => { const o = el(sel, "option", "", s + (nameOf(s) ? " · " + nameOf(s) : "")); o.value = s; }); sel.value = base;
    sel.addEventListener("change", () => { try { localStorage.setItem(BVS_KEY, sel.value); } catch (e) { /* 기억만 못 함 */ } forced = sel.value; safe(); const f = out.querySelector("select"); if (f) f.focus({ preventScroll: true }); });
  }
  function picture(L) {
    const W = 320, H = 140, P = 8, NS = "http://www.w3.org/2000/svg", v = L.flatMap(x => [x.me, x.base]), lo = Math.min(0, ...v), hi = Math.max(0, ...v), y = q => P + (hi - q) / (hi - lo || 1) * (H - 2 * P), x = i => i / (L.length - 1) * W, svg = document.createElementNS(NS, "svg"), z = L[L.length - 1];
    const put = (t, o) => { const e = document.createElementNS(NS, t); Object.keys(o).forEach(k => e.setAttribute(k, o[k])); svg.appendChild(e); }, ln = k => L.map((q, i) => x(i).toFixed(1) + "," + y(q[k]).toFixed(1)).join(" ");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H); svg.setAttribute("preserveAspectRatio", "none"); svg.setAttribute("role", "img"); svg.setAttribute("aria-label", "날마다의 손익 그림. 마지막 날 내 기록 " + gain(z.me) + ", " + base + " " + gain(z.base));
    put("line", { x1: 0, x2: W, y1: y(0), y2: y(0), stroke: "var(--muted)", "stroke-width": 1, "stroke-dasharray": "2 3", "vector-effect": "non-scaling-stroke" });
    put("polyline", { points: ln("base"), fill: "none", stroke: "var(--soft)", "stroke-width": 1.6, "stroke-dasharray": "6 4", "vector-effect": "non-scaling-stroke" });
    put("polyline", { points: ln("me"), fill: "none", stroke: "var(--ma20)", "stroke-width": 2, "stroke-linejoin": "round", "vector-effect": "non-scaling-stroke" });
    return { svg, lo, hi };
  }
  // "넣고 뺀 돈을 지우고 보면" — 위: 넣고 뺀 돈을 지운 등락(%), 아래: 보유 금액과 그때까지 들어가 있는 돈(달러)
  function path(Z, bold, say) {
    const s = el(out, "div", "bvp"), X = Z.drop, NS = "http://www.w3.org/2000/svg", W = 320, at = d => Z.days.findIndex(x => x.d === d), x = i => i / Z.n * W; s.id = "hbvsPath"; el(s, "h3", "", "넣고 뺀 돈을 지우고 보면");
    const chart = (H, L, zero, label) => {
      const v = L.flatMap(l => l.v).concat(zero), lo = Math.min(...v), hi = Math.max(...v), y = q => 5 + (hi - q) / (hi - lo || 1) * (H - 10), svg = document.createElementNS(NS, "svg"), put = (t, o) => { const e = document.createElementNS(NS, t); Object.keys(o).forEach(k => e.setAttribute(k, o[k])); e.setAttribute("vector-effect", "non-scaling-stroke"); svg.appendChild(e); };
      svg.setAttribute("viewBox", "0 0 " + W + " " + H); svg.setAttribute("preserveAspectRatio", "none"); svg.setAttribute("role", "img"); svg.setAttribute("aria-label", label); svg.style.height = H + "px";
      if (X) put("rect", { x: x(at(X.from)).toFixed(1), y: 0, width: Math.max(1.5, x(X.days)).toFixed(1), height: H, fill: "var(--down)", opacity: 0.16 });
      put("line", { x1: 0, x2: W, y1: y(zero), y2: y(zero), stroke: "var(--muted)", "stroke-width": 1, "stroke-dasharray": "2 3" });
      L.forEach(l => put("polyline", { points: l.v.map((q, i) => x(i).toFixed(1) + "," + y(q).toFixed(1)).join(" "), fill: "none", stroke: l.c, "stroke-width": l.dash ? 1.6 : 2, "stroke-linejoin": "round", "stroke-dasharray": l.dash ? "6 4" : "none" })); s.appendChild(svg);
    };
    const leg = list => { const g = el(s, "div", "bvl"); list.forEach(([c, t]) => { const z = el(g, "span"); el(z, "i", c); say(z, t); }); }, ends = () => { const e = el(s, "div", "bvx"); el(e, "span", "num", ymd(Z.days[0].d)); el(e, "span", "num", ymd(Z.days[Z.n].d)); }, z = Z.days[Z.n];
    leg([["", "내 보유 " + pct(Z.pct)], ["b", base + " " + pct(Z.bPct)]].concat(X ? [["r", "가장 크게 내려간 구간"]] : []));
    chart(132, [{ v: Z.bs.map(q => (q.c - 1) * 100), c: "var(--soft)", dash: 1 }, { v: Z.me.map(q => (q.c - 1) * 100), c: "var(--ma20)" }], 0, "더 산 돈과 판 돈의 영향을 지운 등락 그림. 내 보유 " + pct(Z.pct) + ", " + base + " " + pct(Z.bPct)); ends();
    if (!X) el(s, "p", "", "이 기간에는 고점에서 내려간 날이 없었습니다.");
    else {
      const p = el(s, "p"); say(p, "가장 크게 내려간 때는 " + ymd(X.from) + " ~ " + ymd(X.to) + "(" + X.days + "거래일)로, 고점에서 "); bold(p, pct(X.pct), "down"); say(p, " 였습니다. 그사이 내 손익은 "); bold(p, gain(X.usd), Math.abs(X.usd) < 0.005 ? "" : X.usd < 0 ? "down" : "up"); say(p, X.more > 0.005 ? "입니다(그사이 " + usd(X.more) + " 더 산 것 포함). " : "입니다. ");
      say(p, X.rec ? "바닥에서 " + X.back + "거래일 만에(" + ymd(X.rec) + ") 그 자리를 되찾았습니다." : Z.held ? "아직 되찾지 못했고, 되찾으려면 지금보다 " + pct(X.need) + " 올라야 합니다." : "되찾기 전에 모두 팔았습니다.");
      if (X.parts.length > 1) { const q = el(s, "p"); say(q, "그때 종목별 몫: "); X.parts.forEach((k, i) => { if (i) say(q, " · "); say(q, k.sym + " "); bold(q, gain(k.usd), k.usd < 0 ? "down" : "up"); }); }
      const r = el(s, "p"); if (!Z.held) say(r, "지금은 모두 팔아 남은 보유가 없습니다."); else if (Z.since) { say(r, "지금은 " + ymd(Z.peak) + " 고점보다 "); bold(r, pct(Z.now), tone(Z.now)); say(r, " 자리이고, 그 뒤 " + Z.since + "거래일 지났습니다."); } else say(r, "지금이 산 뒤로 가장 높은 자리입니다.");
      say(r, " 고점에서 " + BVS_DEEP + "% 넘게 내려가 있던 날은 " + (Z.idle ? "가지고 있던 " : "") + (Z.n + 1 - Z.idle) + "일 중 "); bold(r, Z.deep + "일"); say(r, "입니다.");
      if (Z.bMdd) { const q = el(s, "p"); say(q, "같은 기간 " + base + " 의 최대 낙폭은 "); bold(q, pct(Z.bMdd.pct), "down"); say(q, "(" + ymd(Z.bMdd.from) + " ~ " + ymd(Z.bMdd.to) + ")였습니다."); }
    }
    leg([["", "보유 금액 " + usd(z.v)], ["b", "들어가 있는 돈 " + (z.paid - z.got < 0 ? "\u2212" : "") + usd(z.paid - z.got)]]);
    chart(96, [{ v: Z.days.map(q => q.paid - q.got), c: "var(--soft)", dash: 1 }, { v: Z.days.map(q => q.v), c: "var(--ma20)" }], 0, "날마다의 보유 금액과 들어가 있는 돈. 마지막 날 보유 금액 " + usd(z.v) + ", 들어가 있는 돈 " + usd(z.paid - z.got)); ends();
    el(s, "p", "bvf", "위 그림은 하루하루의 등락만 이어 붙인 값(시간가중)입니다. 더 사서 금액이 늘거나 팔아서 줄어든 것은 등락으로 치지 않으므로, 산 돈 전체에 견준 위 표의 %와 다릅니다. 큰돈을 넣은 뒤에 내렸다면 표의 %가 더 나쁘게 나옵니다. 들어가 있는 돈은 산 돈에서 판 돈을 뺀 값입니다(번 돈까지 찾으면 0 아래로 갈 수 있음). 종가 기준이라 장중에는 더 깊이 내려갔을 수 있고, 앞으로의 최대 손실을 뜻하지 않습니다." + (Z.idle ? " 가진 것이 없던 " + Z.idle + "일은 양쪽 모두 멈춰 두었습니다." : ""));
  }
  function paint() {
    const buys = load(BYL_KEY, bylClean), sells = load("sell-log-v1", slgClean); if (!buys.length || !Object.keys(books).length) { box.hidden = true; painted = ""; return; }
    const list = choices(); let want = forced; try { const v = localStorage.getItem(BVS_KEY); if (v != null) want = v; } catch (e) { /* 이번 화면에서 고른 값만 */ } base = bvsPick(want, list);
    const syms = [...new Set(buys.map(x => x.sym))].concat(base), key = JSON.stringify([open, base, list, buys, sells, syms.map(s => { const r = rowsOf(s) || []; return [r.length, (r[r.length - 1] || {}).d, splitsOf(s)]; })]); box.hidden = false; if (key === painted) return; painted = key;
    head.setAttribute("aria-expanded", String(open)); arrow.textContent = open ? "접기" : "펼치기"; out.textContent = ""; title.textContent = "같은 돈으로 " + base + " " + bvsJosa(base) + " 샀다면"; if (open && list.length > 1) picker(list);
    const R = bvsCalc(buys, sells, splitsOf, rowsOf, rowsOf(base)), bold = (p, t, c) => el(p, "b", "num " + (c || ""), t), say = (p, t) => p.appendChild(document.createTextNode(t)), gone = R.skip.map(x => x.sym + "(" + WHY[x.why]() + ")").join(", ");
    if (!R.ok) { el(out, "p", "", R.why === "base" ? base + " 저장 일봉을 읽지 못해 견줄 수 없습니다." : R.why === "late" ? "산 기록이 모두 저장된 마지막 종가(" + md(R.end) + ") 뒤의 것이라 아직 견줄 수 없습니다. 화면 위 \"빠진 거래일 이어 보기\"를 켜면 그 뒤 날짜까지 셈합니다." : "견줄 수 있는 산 기록이 없습니다."); if (gone) el(out, "p", "bvw", "뺀 종목: " + gone); return; }
    const S = R.sum, me = bvsGain(S.paid, S.got, S.val), bs = bvsGain(S.paid, S.bGot, S.bVal), p = el(out, "p");
    say(p, "산 기록대로는 "); bold(p, pct(me[1]) + " (" + gain(me[0]) + ")", tone(me[1])); say(p, ", 같은 날 같은 돈으로 " + base + " " + bvsJosa(base) + " 샀다면 "); bold(p, pct(bs[1]) + " (" + gain(bs[0]) + ")", tone(bs[1])); say(p, "입니다. 차이는 "); bold(p, pp(me[1] - bs[1])); say(p, " (" + md(R.end) + " 종가 기준).");
    if (!open) return;
    const table = (label, names) => { const t = el(out, "table"); t.setAttribute("aria-label", label); const tr = el(el(t, "thead"), "tr"); names.forEach(x => { el(tr, "th", "", x).scope = "col"; }); return el(t, "tbody"); }, th = (tr, t) => { el(tr, "th", "", t).scope = "row"; };
    const a = table("내 기록과 " + base + " 견주기", ["", "내 기록", base]);
    [["산 돈", usd(S.paid), usd(S.paid)], ["팔아서 받은 돈", usd(S.got), usd(S.bGot)], ["남은 것의 값", usd(S.val), usd(S.bVal)], ["손익", gain(me[0]), gain(bs[0]), tone(me[1]), tone(bs[1])], ["산 돈에 견주면", pct(me[1]), pct(bs[1]), tone(me[1]), tone(bs[1])]].forEach(r => { if (r[0] === "팔아서 받은 돈" && !R.list.some(o => o.m)) return; const tr = el(a, "tr"); th(tr, r[0]); el(tr, "td", "num " + (r[3] || ""), r[1]); el(tr, "td", "num " + (r[4] || ""), r[2]); });
    if (R.line.length > 1) {
      el(out, "h3", "", "날마다의 손익(달러)"); const l = el(out, "div", "bvl"), i1 = el(l, "span"), i2 = el(l, "span"); el(i1, "i"); say(i1, "내 기록"); el(i2, "i", "b"); say(i2, base);
      const G = picture(R.line); out.appendChild(G.svg); const x = el(out, "div", "bvx"); el(x, "span", "num", ymd(R.line[0].d)); el(x, "span", "num", "위 끝 " + gain(G.hi) + " · 아래 끝 " + gain(G.lo)); el(x, "span", "num", ymd(R.end));
    }
    const Z = bvsPath(R, rowsOf(base)); if (Z) path(Z, bold, say);
    el(out, "h3", "", "종목마다"); const b = table("종목마다 견주기", ["종목", "내 기록", base, "차이"]);
    R.list.forEach(o => { const tr = el(b, "tr"), m = bvsGain(o.paid, o.got, o.val), q = bvsGain(o.paid, o.bGot, o.bVal); th(tr, o.sym + (o.qty > 0 ? "" : " (다 팖)") + (o.sym === base ? " (같은 종목)" : "")); [[m, 1], [q, 1]].forEach(([v]) => { el(el(tr, "td", "num " + tone(v[1]), pct(v[1])), "small", "num", gain(v[0])); }); el(tr, "td", "num", pp(m[1] - q[1])); });
    if (R.days < BVS_FEW) el(out, "p", "bvw", "첫 산 날부터 " + R.days + "거래일밖에 지나지 않아, 며칠의 우연으로도 차이가 크게 바뀝니다.");
    if (R.odd.length) el(out, "p", "bvw", "산 가격이 그날의 저가~고가에서 " + BVS_OUT * 100 + "% 넘게 벗어난 기록: " + R.odd.slice(0, 5).map(x => x.sym + " " + ymd(x.d)).join(", ") + (R.odd.length > 5 ? " 외 " + (R.odd.length - 5) + "건" : "") + ". 여러 번 산 것을 평균 단가 한 줄로 적었다면 실제 산 날이 달라 이 견주기가 맞지 않습니다.");
    if (R.late) el(out, "p", "bvw", md(R.end) + " 뒤의 산 기록 · 판 기록 " + R.late + "건은 양쪽 모두에서 뺐습니다. 화면 위 \"빠진 거래일 이어 보기\"를 켜면 그 뒤 날짜까지 셈합니다.");
    if (gone) el(out, "p", "bvw", "뺀 종목: " + gone);
    if (bvsLev(nameOf(base))) el(out, "p", "bvw", base + (bvsJosa(base) === "을" ? " 은" : " 는") + " 하루 등락의 " + bvsLev(nameOf(base)) + "배를 좇는 레버리지 ETF 라 흔들림이 훨씬 큽니다. 손익만으로 나란히 볼 수 없습니다.");
    if (base !== BVS_BASE) el(out, "p", "bvf", "지나고 나서 많이 오른 종목을 골라 견주면 내 기록은 늘 못나 보입니다. 시장 지수와 견주려면 " + BVS_BASE + " 를 고르세요.");
    if (typeof bxvPaint === "function") bxvPaint(out, null, { R, base, name: nameOf(base), josa: bvsJosa(base), lev: bvsLev(nameOf(base)), gone: R.skip.map(x => ({ sym: x.sym, why: WHY[x.why]() })) });   // "비교 내보내기"(bvsexport.js)
    el(out, "p", "bvf", "산 날마다 그날 산 돈만큼 " + base + (base === BVS_BASE ? "(나스닥 100 ETF)를" : (nameOf(base) ? "(" + nameOf(base) + ")" : "") + " " + bvsJosa(base)) + " 그날 종가에 산 것으로, 판 날에는 그 종목에서 판 비율만큼 " + base + " 도 그날 종가에 판 것으로 놓았습니다. 산 돈은 판 돈으로 다시 산 것까지 모두 더한 값이고, 판 뒤의 돈은 그대로 둔 것으로 봅니다. 내 기록은 실제 산 가격, " + base + (bvsJosa(base) === "을" ? " 은" : " 는") + " 종가라 첫날부터 조금 차이가 날 수 있습니다. 저장 일봉(분할 조정)으로 셈했고 배당 · 수수료 · 세금 · 환율은 양쪽 모두 넣지 않았습니다. 지난 기록일 뿐이며, 어느 쪽이 앞으로 더 낫다는 뜻도 매수·매도 추천도 아닙니다.");
  }
  const safe = () => { try { paint(); } catch (e) { /* 이 카드가 실패해도 목록은 그대로 */ } };
  head.addEventListener("click", () => { open = !open; try { localStorage.setItem(KEY, open ? "1" : "0"); } catch (e) { /* 기억만 못 함 */ } safe(); });
  // 기록이 바뀌면(같은 화면에서 넣기 · 지우기는 저장 뒤에) 따라간다
  const soon = () => setTimeout(safe, 0); ["submit", "click"].forEach(n => { log.addEventListener(n, soon); const s = document.getElementById("hslog"); if (s) s.addEventListener(n, soon); });
  addEventListener("storage", e => { if (e.key === BYL_KEY || e.key === "sell-log-v1") safe(); });
  const prev = onShow.watch; onShow.watch = function () { if (prev) prev(); safe(); };
  setInterval(() => { if (!document.hidden && currentTab === "watch") safe(); }, 3000);
  document.addEventListener("books-ready", safe); safe();
})();
