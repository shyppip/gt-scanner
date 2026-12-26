// levview.js — 차트 탭 "레버리지, 오래 들면" 칸 (2026-12-22 개발 작업). SOXL(3배)·RAM(2배)처럼 하루 등락의 몇 배를 목표로 하는 ETF 에서만 보인다.
// ① 기초(SOXX·DRAM)와 레버리지 ETF 가 같은 기간에 실제로 얼마나 움직였는지, 단순히 "기초 × 배수"와 얼마나 달랐는지
// ② 기초가 오르내리다 제자리로 돌아오면 얼마가 깎이는지(산수로만 셈한 예) ③ ETF 가 기간 고점으로 돌아가려면 ETF·기초가 각각 몇 % 올라야 하는지(산수).
// 자료: data/lev_base.json(기초 종가) + 저장 일봉(books). 기초 종가가 끝난 뒤의 날은 ETF 하루 등락 ÷ 배수로 되짚어 잇고 며칠인지 화면에 적는다.
// 지난 기록과 산수일 뿐 — 예측·매수·매도 판단을 만들지 않는다. 커넥터는 부르지 않는다. 글자는 textContent 로만 넣는다.
// holdview.js 다음에 불러온다. lvgJoin·lvgSpan·lvgChop·lvgBack 은 node 로 테스트할 수 있다.
const LVG_SPANS = [["1개월", 21], ["3개월", 63], ["6개월", 126], ["1년", 252]], LVG_CHOP = [1, 2, 3, 4, 6], LVG_PAIRS = 10;
// 저장 일봉 rows 와 기초 종가 closes([[날짜, 종가]], 오래된 것부터) → [{d, e(ETF 종가), b(기초 종가), est(되짚은 값인지)}]
// 두 쪽에 다 있는 날부터 시작. 기초 자료의 중간에 빠진 날은 건너뛰고, 기초 자료가 끝난 뒤의 날만 되짚는다
function lvgJoin(rows, closes, lev) {
  const at = new Map((Array.isArray(closes) ? closes : []).filter(x => Array.isArray(x) && x[1] > 0)), ds = [...at.keys()].sort(), end = ds[ds.length - 1] || "", out = [];
  (Array.isArray(rows) ? rows : []).filter(r => r && !r.live && typeof r.d === "string" && r.c > 0).forEach(r => {
    const p = out[out.length - 1];
    if (at.has(r.d)) out.push({ d: r.d, e: r.c, b: at.get(r.d), est: false });
    else if (p && r.d > end && lev > 0) out.push({ d: r.d, e: r.c, b: p.b * (1 + (r.c / p.e - 1) / lev), est: true });
  });
  return out;
}
// 마지막 날에서 n 거래일 전부터의 요약. 모자라면 null
function lvgSpan(J, n, lev) {
  if (!(n > 0) || J.length <= n) return null;
  const S = J.slice(-n - 1), a = S[0], z = S[n], base = (z.b / a.b - 1) * 100, etf = (z.e / a.e - 1) * 100;
  let hi = a, mv = 0; S.forEach((x, i) => { if (x.e >= hi.e) hi = x; if (i) mv += Math.abs(x.b / S[i - 1].b - 1) * 100; });
  return { n, S, base, etf, plain: base * lev, gap: etf - base * lev, hi, off: (z.e / hi.e - 1) * 100, move: mv / n, est: S.filter(x => x.est).length };
}
// 기초가 하루 +x% 오르고 다음 날 정확히 제자리로 돌아오기를 pairs 번 되풀이했을 때 ETF 등락 %(수수료 없이)
function lvgChop(x, lev, pairs) { const u = x / 100, f = (1 + lev * u) * (1 - lev * u / (1 + u)); return f > 0 ? (Math.pow(f, pairs) - 1) * 100 : -100; }
// ETF 가 고점보다 off%(음수) 낮을 때: etf = 고점까지 필요한 ETF 등락, base = 기초가 날마다 1%씩 한 번도 안 내리고 오른다면 필요한 기초 등락과 날 수
function lvgBack(off, lev) {
  if (!(off < 0) || off <= -100) return null;
  const k = 1 / (1 + off / 100), days = Math.log(k) / Math.log(1 + lev / 100); return { etf: (k - 1) * 100, base: (Math.pow(1.01, days) - 1) * 100, days };
}
if (typeof module !== "undefined") module.exports = { LVG_SPANS, LVG_CHOP, LVG_PAIRS, lvgJoin, lvgSpan, lvgChop, lvgBack };

if (typeof document !== "undefined" && typeof window !== "undefined") (function () {
  const KEY = "chart-lev-n", KNOWN = { SOXL: 1, RAM: 1 }; let want = 252, file = null, data = null, fail = false;   // KNOWN = 자료가 없어도 "못 읽음" 안내를 보일 종목
  try { const v = +localStorage.getItem(KEY); if (LVG_SPANS.some(x => x[1] === v)) want = v; } catch (e) { /* 기본 1년 */ }
  const pct = v => (Math.abs(v) < 0.05 ? "" : v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(1) + "%", tone = v => (Math.abs(v) < 0.05 ? "" : v < 0 ? "down" : "up"), ymd = d => d.slice(2).replace(/-/g, "/");
  const add = (to, tag, text, c) => { const x = document.createElement(tag); if (c) x.className = c; if (text != null) x.textContent = text; to.appendChild(x); return x; };
  function load() {
    if (data || file) return;
    file = (async () => { const r = await fetch("data/lev_base.json"); if (!r.ok) throw new Error(String(r.status)); const j = await r.json(); if (!j || !j.etfs) throw new Error("모양"); data = j; fail = false; })()
      .catch(() => { fail = true; }).then(() => { file = null; try { paint(); } catch (e) {} });
  }
  // 시작 = 100 으로 맞춘 두 선. 기초 = 파랑, ETF = 노랑
  function picture(T, base, sym) {
    const W = 320, H = 130, NS = "http://www.w3.org/2000/svg", S = T.S, B = S.map(x => (x.b / S[0].b - 1) * 100), E = S.map(x => (x.e / S[0].e - 1) * 100), lo = Math.min(0, ...B, ...E), hi = Math.max(0, ...B, ...E);
    const y = v => (4 + (hi - v) / (hi - lo || 1) * (H - 8)).toFixed(1), svg = document.createElementNS(NS, "svg"), put = (t, o) => { const e = document.createElementNS(NS, t); Object.keys(o).forEach(n => e.setAttribute(n, o[n])); svg.appendChild(e); };
    svg.setAttribute("viewBox", "0 0 " + W + " " + H); svg.setAttribute("preserveAspectRatio", "none"); svg.setAttribute("role", "img"); svg.setAttribute("aria-label", base + "와 " + sym + "의 등락 선 그림. 가장 낮은 값 " + pct(lo) + ", 가장 높은 값 " + pct(hi));
    put("line", { x1: 0, x2: W, y1: y(0), y2: y(0), stroke: "var(--soft)", "stroke-width": 1, "stroke-dasharray": "3 3", "vector-effect": "non-scaling-stroke" });
    [[E, "var(--ma5)"], [B, "var(--ma20)"]].forEach(([L, c]) => put("polyline", { points: L.map((v, i) => (i * W / (L.length - 1)).toFixed(1) + "," + y(v)).join(" "), fill: "none", stroke: c, "stroke-width": 1.8, "stroke-linejoin": "round", "vector-effect": "non-scaling-stroke" }));
    return { svg, lo, hi };
  }
  function make() {
    const st = document.createElement("style"), B = "#chartLev";
    st.textContent = B + "{align-items:stretch}" + B + " .seg{align-self:flex-start;background:var(--bg)}" + B + " .seg button{min-height:40px}" + B + " .lvbig{font-size:15px;color:var(--ink);font-weight:500}" + B + " .lvh{margin:8px 0 0;color:var(--ink);font-weight:600}"
      + B + " table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:13px;margin:2px 0}" + B + " th," + B + " td{padding:7px 2px;text-align:right;border-bottom:1px solid var(--line);font-weight:500}" + B + " thead th{font-size:12px;color:var(--soft)}" + B + " th:first-child{text-align:left}" + B + " tr[data-on] th{color:var(--ink);font-weight:700}" + B + " th small{display:block;font-size:10.5px;font-weight:400;color:var(--muted)}"
      + B + " svg{display:block;width:100%;height:130px}" + B + " .lvkey{display:flex;flex-wrap:wrap;gap:2px 14px;font-size:12px;color:var(--soft)}" + B + " .lvkey span{display:inline-flex;align-items:center;gap:5px}" + B + " .lvkey i{width:14px;height:3px;border-radius:2px}" + B + " .lvends{display:flex;justify-content:space-between;font-size:11px;color:var(--muted)}";
    document.head.appendChild(st);
    const box = document.createElement("section"); box.id = "chartLev"; box.className = "cdd"; box.setAttribute("aria-label", "레버리지, 오래 들면");
    box.addEventListener("click", e => { const b = e.target.closest("button[data-lvn]"); if (b) { want = +b.dataset.lvn; try { localStorage.setItem(KEY, String(want)); } catch (x) {} paint(); const f = box.querySelector('[data-lvn="' + want + '"]'); if (f) f.focus({ preventScroll: true }); }
      else if (e.target.closest("[data-lvre]")) load(); });
    return box;
  }
  function paint() {
    if (typeof books === "undefined" || typeof state === "undefined") return;
    const after = ["chartHold", "chartHil", "chartVsp", "chartMav", "chartGap", "chartDd"].map(i => document.getElementById(i)).find(Boolean); if (!after || !after.parentNode) return;
    const sym = state.sym, b = sym ? books[sym] : null, M = data && data.etfs[sym], box = document.getElementById("chartLev") || make(); if (after.nextElementSibling !== box) after.after(box);
    if (!b || !b.rows || !M && !(KNOWN[sym] && !data)) { box.hidden = true; box.textContent = ""; return; }
    box.hidden = false; box.textContent = ""; add(box, "b", "레버리지, 오래 들면 · " + sym);
    if (!M) {
      if (!fail) { load(); add(box, "p", "기초 자료를 불러오는 중…"); return; }
      add(box, "p", "기초 자료를 읽지 못했습니다. 잠시 뒤 다시 시도해 주세요.", "cddw"); const r = add(box, "button", "다시 읽기", "wbtn"); r.type = "button"; r.dataset.lvre = "1"; return;
    }
    const L = M.lev, iga = /[LMN]$/.test(M.base) ? "이" : "가", nun = iga === "이" ? "은" : "는", J = lvgJoin(b.rows, M.closes, L), list = LVG_SPANS.map(([name, n]) => ({ name, n, T: lvgSpan(J, n, L) })).filter(x => x.T);
    const whole = J.length - 1; if (whole >= 10 && whole < 252 && !list.some(x => x.n === whole)) list.push({ name: "전체", n: whole, T: lvgSpan(J, whole, L) });   // 1년이 안 된 ETF 는 있는 만큼
    if (!list.length) { add(box, "p", "견줄 수 있는 날이 " + J.length + "일뿐이라 아직 셀 수 없습니다.", "cddw"); return; }
    const cur = list.find(x => x.n === want) || list[list.length - 1], T = cur.T, span = cur.name === "전체" ? "저장된 " + cur.n + "거래일" : cur.name;
    const p = add(box, "p", span + " 동안 " + M.base + " ", "lvbig"); add(p, "span", pct(T.base), "num " + tone(T.base)); p.appendChild(document.createTextNode(", " + sym + " ")); add(p, "span", pct(T.etf), "num " + tone(T.etf));
    const g = add(box, "div", null, "seg"); g.setAttribute("role", "group"); g.setAttribute("aria-label", "견줄 기간");
    list.forEach(x => { const bt = add(g, "button", x.name); bt.type = "button"; bt.dataset.lvn = String(x.n); bt.setAttribute("aria-pressed", String(x === cur)); });
    add(box, "p", sym + "은 " + M.base + iga + " 하루 움직인 폭의 " + L + "배를 날마다 새로 맞춥니다. 그래서 하루보다 길게 들면 " + L + "배와 달라집니다. 이 기간은 단순히 " + L + "배 한 " + pct(T.plain) + "보다 " + Math.abs(T.gap).toFixed(1) + "%p " + (T.gap < 0 ? "낮았습니다." : "높았습니다.") + " " + ymd(T.S[0].d) + " ~ " + ymd(T.S[T.n].d));
    const P = picture(T, M.base, sym); box.appendChild(P.svg);
    const e = add(box, "div", null, "lvends num"); add(e, "span", ymd(T.S[0].d) + " = 0%"); add(e, "span", "가장 높을 때 " + pct(P.hi) + " · 낮을 때 " + pct(P.lo));
    const k = add(box, "div", null, "lvkey"); [[M.base, "--ma20"], [sym, "--ma5"]].forEach(([n, c]) => { const s = add(k, "span"); add(s, "i").style.background = "var(" + c + ")"; s.appendChild(document.createTextNode(n)); });
    const table = (label, heads) => { const t = add(box, "table"); t.setAttribute("aria-label", label); const hr = add(add(t, "thead"), "tr"); heads.forEach(h => { add(hr, "th", h).scope = "col"; }); return add(t, "tbody"); };
    const tb = table("기간마다 견준 값", ["기간", M.base, "단순 " + L + "배", sym + " 실제"]);
    list.forEach(x => { const tr = add(tb, "tr"), th = add(tr, "th", x.name); th.scope = "row"; if (x === cur) tr.dataset.on = "1"; add(th, "small", x.n + "거래일"); [x.T.base, x.T.plain, x.T.etf].forEach((v, i) => add(tr, "td", i === 1 && v < -100 ? "\u2212100% 넘음" : pct(v), "num " + (i === 1 ? "" : tone(v)))); });
    const R = lvgBack(T.off, L);
    add(box, "p", "고점으로 돌아가려면", "lvh");
    if (!R || T.off > -0.05) add(box, "p", "마지막 종가가 이 기간의 가장 높은 종가입니다.");
    else add(box, "p", sym + "은 이 기간 최고 종가(" + ymd(T.hi.d) + " $" + T.hi.e.toFixed(2) + ")보다 " + pct(T.off) + "입니다. 그 값까지는 " + pct(R.etf) + " 올라야 합니다. " + M.base + iga + " 하루도 안 내리고 매일 1%씩 오른다고 놓으면 " + Math.ceil(R.days - 1e-9) + "거래일(" + M.base + " 약 " + pct(R.base) + ")이 걸리는 폭이고, 중간에 오르내리면 더 많이 올라야 합니다.");
    add(box, "p", "오르내리다 제자리면", "lvh");
    add(box, "p", M.base + iga + " 하루 오르고 다음 날 정확히 제자리로 돌아오기를 " + LVG_PAIRS + "번(20거래일) 되풀이한 예입니다. " + M.base + nun + " 0%인데 " + sym + "은 깎입니다. 이 기간 " + M.base + "의 하루 움직임은 평균 " + T.move.toFixed(1) + "%였습니다.");
    const cb = table("오르내리다 제자리일 때 예", ["하루 오르는 폭", M.base, sym]); LVG_CHOP.forEach(x => { const tr = add(cb, "tr"); add(tr, "th", x + "%").scope = "row"; add(tr, "td", "0%", "num"); const v = lvgChop(x, L, LVG_PAIRS); add(tr, "td", pct(v), "num " + tone(v)); });
    if (T.est) add(box, "p", "최근 " + T.est + "거래일의 " + M.base + " 값은 아직 받지 못해 " + sym + " 하루 등락 ÷ " + L + "로 되짚은 값입니다.", "cddw");
    add(box, "small", M.why + "입니다(" + M.index + "). 한쪽으로 쭉 오르면 반대로 단순 " + L + "배보다 더 오르기도 합니다. 실제 값에는 " + sym + " 수수료·스왑 비용이 들어 있고, '고점으로'와 '제자리면'은 수수료 없이 셈한 예입니다. 가격: 확정 일봉 종가(분할 조정, 배당 미반영). " + M.base + " 종가 출처 " + data.source + ", " + data.collected_at_kst + " 한국시간에 받음. 지난 기록과 산수일 뿐 앞으로의 값이 아니며, 매수·매도 추천이 아닙니다.");
  }
  window.paintChartLev = paint;
  if (typeof window.paintChartMon === "function") { const prev = window.paintChartMon; window.paintChartMon = function () { try { prev(); } finally { try { paint(); } catch (e) { /* 이 칸이 실패해도 차트는 그대로 */ } } }; }
})();
