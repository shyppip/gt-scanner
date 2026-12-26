// relline.js — 차트 탭 "다른 종목과 나란히 놓으면" 칸 (2026-12-22 개발 작업).
// 지금 보는 종목의 종가를 견줄 대상(처음 값 QQQ, 저장된 다른 종목으로 바꿀 수 있음)의 종가로 나눈 "비율 선"을 그린다. 기간 첫날을 100 으로 맞춘다.
//   비율 선 = (종목 종가 ÷ 첫날 종목 종가) ÷ (대상 종가 ÷ 첫날 대상 종가) × 100
//   선이 오르면 그 사이 종목이 대상보다 더 올랐거나 덜 내렸다는 뜻, 내리면 그 반대. 100 보다 위면 기간 전체로 종목이 더 오른 것이다.
// 함께 보이는 것: 기간 등락(종목·대상·차이), 선이 가장 높았던 날·낮았던 날과 그 뒤 변화, 하루씩 견주어 종목이 더 오른 날 수, 21·63·126·252거래일 표.
// 두 종목 모두 시세가 있는 날만 쓴다. 지난 기록을 나눗셈한 것일 뿐이다 — 확률·신호·예측·점수·순위·매수·매도 판단을 만들지 않는다.
// 커넥터·db 를 부르지 않는다(고른 기간·대상만 localStorage "chart-rsl"). 글자는 textContent 로만 넣는다.
// bestdays.js 다음에 불러온다. rslRows·rslAlign·rslCalc·rslSubs 는 node 로 테스트할 수 있다.
const RSL_SPANS = [126, 252, 0], RSL_HS = [["1개월", 21], ["3개월", 63], ["6개월", 126], ["1년", 252]], RSL_MIN = 20, RSL_BASE = "QQQ", RSL_EPS = 1e-12;
const rslRows = rows => (Array.isArray(rows) ? rows : []).filter(x => x && !x.live && typeof x.d === "string" && isFinite(x.c) && x.c > 0);
// 두 종목 모두 종가가 있는 날만 → [{d, a(종목 종가), b(대상 종가)}] (오래된 날이 앞)
function rslAlign(rowsA, rowsB) {
  const B = new Map(rslRows(rowsB).map(x => [x.d, x.c])), out = [];
  rslRows(rowsA).forEach(x => { if (B.has(x.d)) out.push({ d: x.d, a: x.c, b: B.get(x.d) }); });
  return out;
}
// 마지막 span 거래일(0 = 함께 가진 전체)을 견준다. 하루 등락이 RSL_MIN 개 미만이면 ok:false
function rslCalc(rowsA, rowsB, span) {
  const A = rslAlign(rowsA, rowsB), S = span > 0 ? A.slice(-(span + 1)) : A, n = S.length - 1;
  if (n < RSL_MIN) return { ok: false, n: Math.max(0, n), need: RSL_MIN, all: A.length };
  const a0 = S[0].a, b0 = S[0].b, line = S.map(x => (x.a / a0) / (x.b / b0) * 100);
  let hi = 0, lo = 0, ahead = 0, behind = 0, same = 0;
  for (let i = 1; i <= n; i++) {
    if (line[i] > line[hi] * (1 + RSL_EPS)) hi = i; if (line[i] < line[lo] * (1 - RSL_EPS)) lo = i;   // 같은 값(셈 오차 안)이면 앞선 날
    const d = S[i].a / S[i - 1].a - S[i].b / S[i - 1].b;
    if (d > RSL_EPS) ahead++; else if (d < -RSL_EPS) behind++; else same++;
  }
  const stock = (S[n].a / a0 - 1) * 100, base = (S[n].b / b0 - 1) * 100;
  return { ok: true, n, span, full: span > 0 && n === span, from: S[0].d, to: S[n].d, stock, base, diff: stock - base, now: line[n], rel: line[n] - 100, line, days: S.map(x => x.d),
    peak: { d: S[hi].d, v: line[hi], ago: n - hi, since: (line[n] / line[hi] - 1) * 100 }, trough: { d: S[lo].d, v: line[lo], ago: n - lo, since: (line[n] / line[lo] - 1) * 100 }, ahead, behind, same };
}
// 기간별 표: 마지막 날과 h 거래일 전(둘 다 시세가 있는 날로 셈)을 견준다. 모자라면 r:null
function rslSubs(rowsA, rowsB) {
  const A = rslAlign(rowsA, rowsB), L = A.length - 1;
  return RSL_HS.map(([name, h]) => {
    if (L < h) return { name, h, r: null };
    const p = A[L - h], q = A[L], s = (q.a / p.a - 1) * 100, b = (q.b / p.b - 1) * 100;
    return { name, h, r: { from: p.d, to: q.d, stock: s, base: b, diff: s - b, rel: ((q.a / p.a) / (q.b / p.b) - 1) * 100 } };
  });
}
if (typeof module !== "undefined") module.exports = { RSL_SPANS, RSL_HS, RSL_MIN, rslRows, rslAlign, rslCalc, rslSubs };

if (typeof document !== "undefined" && typeof window !== "undefined") (function () {
  const KEY = "chart-rsl"; let span = 252, want = RSL_BASE;
  try { const t = localStorage.getItem(KEY) || "", m = /^(\d+)\|([A-Z0-9.\-]{1,10})$/.exec(t); if (m) { if (RSL_SPANS.includes(+m[1])) span = +m[1]; want = m[2]; } } catch (e) { /* 기본 1년 · QQQ */ }
  const add = (to, tag, text, c) => { const x = document.createElement(tag); if (c) x.className = c; if (text != null) x.textContent = text; to.appendChild(x); return x; };
  const num1 = v => Math.abs(v).toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const pct = v => (v == null ? "–" : (Math.abs(v) < 0.05 ? "" : v < 0 ? "\u2212" : "+") + num1(v) + "%"), tone = v => (v == null || Math.abs(v) < 0.05 ? "" : v > 0 ? "up" : "down");
  const pp = v => (Math.abs(v) < 0.05 ? "0.0%p" : (v < 0 ? "\u2212" : "+") + num1(v) + "%p"), ymd = d => d.slice(2).replace(/-/g, "/"), lv = v => num1(v);
  const spanName = v => (v === 126 ? "6개월" : v === 252 ? "1년" : "전체");
  // 견줄 수 있는 대상: 저장된 시세가 있는 다른 종목(관심종목 순서 먼저)
  function choices(sym) {
    const first = typeof stripOrder === "function" ? stripOrder() : [], seen = new Set(), out = [];
    first.concat(Object.keys(books)).forEach(s => { if (s !== sym && !seen.has(s) && books[s] && books[s].rows) { seen.add(s); out.push(s); } });
    return out;
  }
  const baseOf = (sym, list) => (want !== sym && list.includes(want) ? want : list.includes(RSL_BASE) ? RSL_BASE : list[0] || "");
  function picture(T, sym, base) {
    const W = 320, H = 132, P = 8, NS = "http://www.w3.org/2000/svg", v = T.line, lo = Math.min(100, ...v), hi = Math.max(100, ...v);
    const y = q => P + (hi - q) / (hi - lo || 1) * (H - 2 * P), x = i => i / (v.length - 1) * W;
    const svg = document.createElementNS(NS, "svg"), put = (t, o) => { const e = document.createElementNS(NS, t); Object.keys(o).forEach(k => e.setAttribute(k, o[k])); svg.appendChild(e); };
    svg.setAttribute("viewBox", "0 0 " + W + " " + H); svg.setAttribute("preserveAspectRatio", "none"); svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", sym + " 종가를 " + base + " 종가로 나눈 비율 선 그림. 첫날 100 에서 마지막 날 " + lv(T.now) + ". 값은 아래 글과 같습니다");
    put("line", { x1: 0, x2: W, y1: y(100), y2: y(100), stroke: "var(--muted)", "stroke-width": 1, "stroke-dasharray": "3 3", "vector-effect": "non-scaling-stroke" });
    put("polyline", { points: v.map((q, i) => x(i).toFixed(1) + "," + y(q).toFixed(1)).join(" "), fill: "none", stroke: "var(--ma20)", "stroke-width": 1.8, "stroke-linejoin": "round", "vector-effect": "non-scaling-stroke" });
    return svg;
  }
  function make() {
    const st = document.createElement("style"), B = "#chartRsl";
    st.textContent = B + "{align-items:stretch}" + B + " .rslbig{font-size:15px;color:var(--ink);font-weight:500}" + B + " .rslsegs{display:flex;flex-wrap:wrap;align-items:flex-end;gap:8px 12px}" + B + " .seg{align-self:flex-start;background:var(--bg);flex-wrap:wrap}" + B + " .seg button{min-height:40px;padding:6px 12px}"
      + B + " label{display:flex;flex-direction:column;gap:3px;font-size:12px;color:var(--soft);flex:0 1 260px;min-width:0;max-width:100%}" + B + " select{font:inherit;font-size:16px;min-height:40px;color:var(--ink);background:var(--bg);border:1px solid var(--line);border-radius:10px;padding:6px 10px;width:100%;min-width:0;text-overflow:ellipsis}" + B + " select:focus-visible{outline:2px solid var(--ma20);outline-offset:1px}"
      + B + " svg{display:block;width:100%;height:132px;margin-top:4px}" + B + " .rsll{display:flex;flex-wrap:wrap;gap:2px 14px;font-size:12.5px;color:var(--soft)}" + B + " .rsll i{display:inline-block;width:12px;height:3px;border-radius:2px;margin-right:5px;vertical-align:middle;background:var(--ma20)}"
      + B + " .rslax{display:flex;justify-content:space-between;font-size:11.5px;color:var(--muted)}"
      + B + " .rslh{font-size:13px;color:var(--ink);font-weight:600;margin-top:6px}" + B + " table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:12.5px}" + B + " th," + B + " td{padding:8px 2px;text-align:right;border-bottom:1px solid var(--line);font-weight:500;vertical-align:top;overflow-wrap:anywhere}"
      + B + " thead th{font-size:11.5px;color:var(--soft)}" + B + " th:first-child{text-align:left;width:28%}" + B + " td small," + B + " th small{display:block;font-family:var(--body);font-size:10.5px;font-weight:400;color:var(--muted);line-height:1.35}";
    document.head.appendChild(st);
    const box = document.createElement("section"); box.id = "chartRsl"; box.className = "cdd"; box.setAttribute("aria-label", "다른 종목과 나란히 놓으면");
    const keep = () => { try { localStorage.setItem(KEY, span + "|" + want); } catch (x) { /* 기억만 못 함 */ } };
    box.addEventListener("click", e => { const a = e.target.closest("button[data-rslspan]"); if (!a) return; span = +a.dataset.rslspan; keep(); paint(); const f = box.querySelector('[data-rslspan="' + span + '"]'); if (f) f.focus({ preventScroll: true }); });
    box.addEventListener("change", e => { const s = e.target.closest("select[data-rslbase]"); if (!s) return; want = s.value; keep(); paint(); const f = box.querySelector("select[data-rslbase]"); if (f) f.focus({ preventScroll: true }); });
    return box;
  }
  function segs(box, list, base) {
    const w = add(box, "div", null, "rslsegs"), lb = add(w, "label", "견줄 대상"), sel = add(lb, "select"); sel.dataset.rslbase = "1";
    list.forEach(s => { const o = add(sel, "option", s + (books[s].name ? " · " + books[s].name : "")); o.value = s; if (s === base) o.selected = true; });
    const g = add(w, "div", null, "seg"); g.setAttribute("role", "group"); g.setAttribute("aria-label", "기간"); RSL_SPANS.forEach(v => { const x = add(g, "button", spanName(v)); x.type = "button"; x.dataset.rslspan = String(v); x.setAttribute("aria-pressed", String(v === span)); });
  }
  function paint() {
    if (typeof books === "undefined" || typeof state === "undefined") return;
    const after = ["chartBst", "chartDfp", "chartEcm", "chartRch", "chartDsp", "chartLev", "chartHold", "chartHil", "chartDd"].map(i => document.getElementById(i)).find(Boolean); if (!after || !after.parentNode) return;
    const box = document.getElementById("chartRsl") || make(); if (after.nextElementSibling !== box) after.after(box);
    const sym = state.sym, b = sym ? books[sym] : null, list = b && b.rows ? choices(sym) : [], base = baseOf(sym, list);
    if (!b || !b.rows || !base) { box.hidden = true; box.textContent = ""; return; }
    const T = rslCalc(b.rows, books[base].rows, span); box.hidden = false; box.textContent = ""; add(box, "b", "다른 종목과 나란히 놓으면 · " + sym + " ÷ " + base);
    if (!T.ok) {
      add(box, "p", "기록이 모자랍니다", "rslbig"); add(box, "p", sym + " 와 " + base + " 가 함께 시세를 가진 날의 하루 등락이 " + T.n + "거래일뿐이라 견주지 않았습니다(" + T.need + "거래일 이상일 때 셉니다). 다른 대상을 골라 보세요.");
      segs(box, list, base); return;
    }
    const big = add(box, "p", null, "rslbig"), per = T.full ? "최근 " + spanName(span) : span ? "함께 가진 기록 전체(" + spanName(span) + "보다 짧음)" : "함께 가진 전체";
    big.appendChild(document.createTextNode(sym + " ")); add(big, "span", pct(T.stock), "num " + tone(T.stock)); big.appendChild(document.createTextNode(" · " + base + " ")); add(big, "span", pct(T.base), "num " + tone(T.base));
    big.appendChild(document.createTextNode(" · 차이 ")); add(big, "span", pp(T.diff), "num " + tone(T.diff));
    add(box, "p", per + "(" + ymd(T.from) + " 종가 ~ " + ymd(T.to) + " 종가, " + T.n + "거래일). 비율 선은 100 에서 시작해 지금 " + lv(T.now) + "입니다 — "
      + (Math.abs(T.rel) < 0.05 ? "이 기간 두 종목의 등락이 거의 같았습니다." : T.rel > 0 ? "100 보다 위라, 이 기간에는 " + sym + " 가 " + base + " 보다 더 올랐거나 덜 내렸습니다." : "100 보다 아래라, 이 기간에는 " + sym + " 가 " + base + " 보다 덜 올랐거나 더 내렸습니다."));
    segs(box, list, base);
    const lg = add(box, "div", null, "rsll"), s1 = add(lg, "span"); add(s1, "i"); s1.appendChild(document.createTextNode(sym + " ÷ " + base + " (첫날 = 100, 점선)"));
    box.appendChild(picture(T, sym, base));
    const ax = add(box, "div", null, "rslax num"); add(ax, "span", ymd(T.from)); add(ax, "span", "가장 높음 " + lv(T.peak.v) + " · 가장 낮음 " + lv(T.trough.v)); add(ax, "span", ymd(T.to));
    add(box, "p", "선이 가장 높았던 날은 " + ymd(T.peak.d) + "(" + lv(T.peak.v) + ")" + (T.peak.ago === 0 ? " — 마지막 날이 이 기간에서 가장 높습니다." : ", 그 뒤 " + T.peak.ago + "거래일 동안 선은 " + pct(T.peak.since) + ".")
      + " 가장 낮았던 날은 " + ymd(T.trough.d) + "(" + lv(T.trough.v) + ")" + (T.trough.ago === 0 ? " — 마지막 날이 이 기간에서 가장 낮습니다." : ", 그 뒤 " + T.trough.ago + "거래일 동안 선은 " + pct(T.trough.since) + "."));
    add(box, "p", "하루씩 견주면 " + T.n + "거래일 가운데 " + sym + " 가 " + base + " 보다 더 오른(덜 내린) 날 " + T.ahead + "일 · 그 반대 " + T.behind + "일" + (T.same ? " · 같았던 날 " + T.same + "일" : "") + ". 날 수가 많다고 기간 등락이 더 큰 것은 아닙니다(크게 움직인 며칠이 좌우할 수 있음).");
    add(box, "p", "기간을 나눠 보면", "rslh");
    const t = add(box, "table"); t.setAttribute("aria-label", "기간별 " + sym + " 와 " + base + " 등락"); const hr = add(add(t, "thead"), "tr"); [["기간", "거래일"], [sym, ""], [base, ""], ["차이", "비율 선 변화"]].forEach(([h, s]) => { const th = add(hr, "th", h); th.scope = "col"; if (s) add(th, "small", s); });
    const tb = add(t, "tbody"); let short = false;
    rslSubs(b.rows, books[base].rows).forEach(x => { const tr = add(tb, "tr"), th = add(tr, "th", x.name); th.scope = "row"; add(th, "small", x.h + "일");
      if (!x.r) { const c = add(tr, "td", "기록 부족", ""); c.colSpan = 3; short = true; return; }
      add(tr, "td", pct(x.r.stock), "num " + tone(x.r.stock)); add(tr, "td", pct(x.r.base), "num " + tone(x.r.base)); const c = add(tr, "td", pp(x.r.diff), "num " + tone(x.r.diff)); add(c, "small", "선 " + pct(x.r.rel)); });
    if (short) add(box, "p", "\"기록 부족\"은 두 종목이 함께 가진 시세가 그 기간보다 짧다는 뜻입니다.", "cddq");
    add(box, "small", "비율 선 = (" + sym + " 종가 ÷ 첫날 종가) ÷ (" + base + " 종가 ÷ 첫날 종가) × 100. 차이(%p) = 두 등락률을 뺀 값, 비율 선 변화(%) = 두 값을 나눈 값이라 서로 조금 다릅니다. 두 종목 모두 시세가 있는 날만 썼습니다. "
      + "레버리지 ETF 나 변동이 큰 종목을 대상으로 고르면 선이 크게 출렁입니다. 가격: 저장된 확정 일봉 " + T.from + " ~ " + T.to + "(분할 조정, 배당 미반영 — 배당·분배금이 있는 종목은 그만큼 낮게 나옵니다). 수수료·세금·환율 미반영. "
      + "지난 기록을 나눈 것일 뿐 앞으로 어느 쪽이 더 오를지를 뜻하지 않으며, 매수·매도 추천이 아닙니다.");
  }
  window.paintChartRsl = paint;
  if (typeof window.paintChartMon === "function") { const prev = window.paintChartMon; window.paintChartMon = function () { try { prev(); } finally { try { paint(); } catch (e) { /* 이 칸이 실패해도 차트는 그대로 */ } } }; }
})();
