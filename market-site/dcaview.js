// dcaview.js — 차트 탭 "매달 나눠 샀다면" 칸 (2026-12-22 개발 작업).
// 달마다 첫 거래일 종가에 같은 달러를 넣은 경우와, 같은 돈을 첫 달에 한 번에 넣은 경우를 저장된 확정 일봉으로 견준다.
// 산 날 = 그 달의 첫 거래일. 저장이 달 중간(8일 이후)부터 시작된 달은 첫 거래일을 알 수 없어 뺀다.
// 나눠 사기 등락률 = 모은 주식 수 × 종가 ÷ 넣은 돈 − 1, 평균 단가 = 넣은 돈 ÷ 모은 주식 수(소수점 주식을 살 수 있다고 봄).
// 지난 기록을 셈한 것일 뿐이다 — 어느 방법이 낫다는 추천·예측을 만들지 않는다. 커넥터 호출 0. 글자는 textContent 로만 넣는다.
// krwview.js 다음에 불러온다(환율 붙이기 krwAlign·krwFxFile 을 같이 씀). dcaBuys·dcaPlan·dcaWon 은 node 로 테스트할 수 있다.
const DCA_SPANS = [["6번", 6], ["12번", 12], ["저장 전체", 0]], DCA_MIN = 3, DCA_WON = 100000;
// 확정 일봉(오래된 날이 앞) → 달마다 첫 거래일 [{i, d, c}]
function dcaBuys(rows) {
  const out = []; let m = "";
  rows.forEach((r, i) => { const k = r.d.slice(0, 7); if (k === m) return; m = k; if (+r.d.slice(8, 10) <= 7) out.push({ i, d: r.d, c: r.c }); });
  return out;
}
// 최근 n 번(0 = 전부) 나눠 샀을 때와 첫날 한 번에 샀을 때. 모자라면 null
function dcaPlan(all, n) {
  const rows = (Array.isArray(all) ? all : []).filter(r => r && !r.live && r.c > 0), B0 = dcaBuys(rows);
  if (B0.length < DCA_MIN || n > B0.length) return null;
  const B = n ? B0.slice(-n) : B0, last = rows[rows.length - 1], path = []; let sh = 0, k = 0;
  for (let i = B[0].i; i < rows.length; i++) {
    if (k < B.length && B[k].i === i) { sh += 1 / B[k].c; k++; }
    path.push({ d: rows[i].d, dca: (sh * rows[i].c / k - 1) * 100, one: (rows[i].c / B[0].c - 1) * 100 });
  }
  const low = key => path.reduce((a, x) => (x[key] < a[key] ? x : a)), end = path[path.length - 1], a = low("dca"), b = low("one");
  return { n: B.length, from: B[0].d, to: last.d, last: last.c, avg: B.length / sh, dca: end.dca, one: end.one, dcaLow: { v: a.dca, d: a.d }, oneLow: { v: b.one, d: b.d },
    buys: B.map(x => ({ d: x.d, c: x.c, r: (last.c / x.c - 1) * 100 })), path };
}
// 매달 같은 원화를 넣었을 때 마지막 날 원화 값. list = krwAlign 결과[{d,c,f}]. 산 날 환율이 하나라도 없거나 마지막 날이 다르면 null
function dcaWon(p, list, won) {
  const at = new Map(list.map(x => [x.d, x])), z = at.get(p.to); if (!z || p.buys.some(b => !at.has(b.d))) return null;
  const sh = p.buys.reduce((s, b) => s + won / at.get(b.d).f / b.c, 0), a = at.get(p.from), put = won * p.n;
  return { put, dca: sh * z.c * z.f, one: put / a.f / a.c * z.c * z.f };
}
if (typeof module !== "undefined") module.exports = { dcaBuys, dcaPlan, dcaWon };

if (typeof document !== "undefined" && typeof window !== "undefined") (function () {
  const KEY = "chart-dca-n"; let span = 12, open = false, fx = null, fxState = "idle";
  try { const v = localStorage.getItem(KEY); if (v != null && DCA_SPANS.some(x => String(x[1]) === v)) span = +v; } catch (e) {}
  const pct = v => (Math.abs(v) < 0.05 ? "" : v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(1) + "%", tone = v => (Math.abs(v) < 0.05 ? "" : v < 0 ? "down" : "up");
  const usd = v => "$" + v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }), man = v => (v / 10000).toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 }).replace(/\.0$/, "") + "만원", ymd = d => d.slice(2).replace(/-/g, "/");
  const add = (to, tag, text, c) => { const x = document.createElement(tag); if (c) x.className = c; if (text != null) x.textContent = text; to.appendChild(x); return x; };
  function loadFx() {
    if (fxState !== "idle") return; fxState = "loading";
    if (typeof window.krwFxFile !== "function") { fxState = "failed"; return; }
    window.krwFxFile().then(j => { fx = j; fxState = "ok"; }, () => { fxState = "failed"; }).then(() => { try { paint(); } catch (e) {} });
  }
  // 두 선(넣은 돈 = 0%): 파랑 = 나눠 사기, 노랑 = 한 번에
  function picture(path) {
    const W = 320, H = 132, P = 6, NS = "http://www.w3.org/2000/svg", v = path.flatMap(x => [x.dca, x.one]), lo = Math.min(0, ...v), hi = Math.max(0, ...v), y = q => P + (hi - q) / (hi - lo || 1) * (H - 2 * P), x = i => i / Math.max(1, path.length - 1) * W;
    const svg = document.createElementNS(NS, "svg"), put = (t, o) => { const e = document.createElementNS(NS, t); Object.keys(o).forEach(n => e.setAttribute(n, o[n])); svg.appendChild(e); };
    svg.setAttribute("viewBox", "0 0 " + W + " " + H); svg.setAttribute("preserveAspectRatio", "none"); svg.setAttribute("role", "img"); svg.setAttribute("aria-label", "넣은 돈 대비 등락률 선 그림. 마지막 값은 위 표와 같습니다");
    put("line", { x1: 0, x2: W, y1: y(0), y2: y(0), stroke: "var(--muted)", "stroke-width": 1, "stroke-dasharray": "3 3", "vector-effect": "non-scaling-stroke" });
    [["one", "var(--ma5)"], ["dca", "var(--ma20)"]].forEach(([k, c]) => put("polyline", { points: path.map((q, i) => x(i).toFixed(1) + "," + y(q[k]).toFixed(1)).join(" "), fill: "none", stroke: c, "stroke-width": 1.8, "stroke-linejoin": "round", "vector-effect": "non-scaling-stroke" }));
    return svg;
  }
  function make() {
    const st = document.createElement("style");
    st.textContent = "#chartDca{align-items:stretch}#chartDca .wbtn{align-self:flex-start}#chartDca .seg{align-self:flex-start;background:var(--bg)}#chartDca .seg button{min-height:40px}#chartDca .seg button:disabled{opacity:.4;cursor:default}#chartDca .dcbig{font-size:15px;color:var(--ink);font-weight:500}"
      + "#chartDca table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:13px;margin:4px 0}#chartDca th,#chartDca td{padding:7px 2px;text-align:right;border-bottom:1px solid var(--line);font-weight:500;vertical-align:top}#chartDca thead th{font-size:12px;color:var(--soft)}#chartDca th:first-child{text-align:left}#chartDca td small{display:block;font-family:var(--body);font-weight:400}"
      + "#chartDca svg{display:block;width:100%;height:132px}#chartDca .dcl{display:flex;flex-wrap:wrap;gap:2px 14px;font-size:12.5px;color:var(--soft)}#chartDca .dcl i{display:inline-block;width:12px;height:3px;border-radius:2px;margin-right:5px;vertical-align:middle}#chartDca summary{min-height:40px;display:flex;align-items:center;cursor:pointer;color:var(--soft)}#chartDca summary::before{content:\"▸\";margin-right:6px}#chartDca details[open] summary::before{content:\"▾\"}";
    document.head.appendChild(st);
    const box = document.createElement("section"); box.id = "chartDca"; box.className = "cdd"; box.setAttribute("aria-label", "매달 나눠 샀다면");
    box.addEventListener("click", e => { const b = e.target.closest("button[data-dcn]"); if (!b || b.disabled) return; span = +b.dataset.dcn; try { localStorage.setItem(KEY, String(span)); } catch (x) {}
      paint(); const f = box.querySelector('[data-dcn="' + span + '"]'); if (f) f.focus({ preventScroll: true }); });
    box.addEventListener("toggle", e => { if (e.target.tagName === "DETAILS") open = e.target.open; }, true);
    return box;
  }
  const table = (to, label, heads) => { const t = add(to, "table"); t.setAttribute("aria-label", label); const h = add(add(t, "thead"), "tr"); heads.forEach(x => { add(h, "th", x).scope = "col"; }); return add(t, "tbody"); };
  function paint() {
    if (typeof books === "undefined" || typeof state === "undefined") return;
    const after = ["chartKrw", "chartEm", "chartMv", "chartUd", "chartMon", "chartDd"].map(i => document.getElementById(i)).find(Boolean); if (!after || !after.parentNode) return;
    const box = document.getElementById("chartDca") || make(); if (after.nextElementSibling !== box) after.after(box);
    const sym = state.sym, b = sym ? books[sym] : null; if (!b || !b.rows) { box.hidden = true; return; }
    box.hidden = false; box.textContent = ""; add(box, "b", "매달 나눠 샀다면 · " + sym);
    const all = DCA_SPANS.map(([name, n]) => ({ name, n, p: dcaPlan(b.rows, n) })), cur = all.find(x => x.n === span && x.p) || all.find(x => x.n === 0 && x.p);
    if (!cur) { add(box, "p", "시세가 아직 짧아(달 첫 거래일 " + DCA_MIN + "번 미만) 계산할 수 없습니다.", "cddw"); return; }
    const p = cur.p, seg = add(box, "div", null, "seg"); seg.setAttribute("role", "group"); seg.setAttribute("aria-label", "나눠 산 횟수");
    all.forEach(x => { const bt = add(seg, "button", x.n ? x.name : x.name + (x.p ? "(" + x.p.n + "번)" : "")); bt.type = "button"; bt.dataset.dcn = String(x.n); bt.disabled = !x.p; bt.setAttribute("aria-pressed", String(x === cur)); });
    const q = add(box, "p", "매달 첫 거래일에 같은 돈으로 " + p.n + "번 → ", "dcbig"); add(q, "span", pct(p.dca), "num " + tone(p.dca));
    const gap = p.dca - p.one;
    add(box, "p", "평균 단가 " + usd(p.avg) + ", 마지막 종가 " + usd(p.last) + "(" + ymd(p.to) + "). 같은 돈을 " + ymd(p.from) + "에 한 번에 넣었다면 " + pct(p.one) + (Math.abs(gap) < 0.05 ? "로 거의 같았습니다." : "로, 이 기간에는 나눠 산 쪽이 " + Math.abs(gap).toFixed(1) + "%p " + (gap > 0 ? "높았습니다." : "낮았습니다.")));
    const tb = table(box, "나눠 사기와 한 번에 사기", ["넣은 돈 대비", "매달 나눠", "한 번에"]);
    [["마지막 종가 기준", { v: p.dca }, { v: p.one }], ["가장 낮았던 날", p.dcaLow, p.oneLow]].forEach(([name, a, c]) => { const tr = add(tb, "tr"); add(tr, "th", name).scope = "row"; [a, c].forEach(x => { const td = add(tr, "td", pct(x.v), "num " + tone(x.v)); if (x.d) add(td, "small", ymd(x.d)); }); });
    const tr = add(tb, "tr"); add(tr, "th", "산 가격").scope = "row"; add(tr, "td", usd(p.avg), "num"); add(tr, "td", usd(p.buys[0].c), "num");
    const lg = add(box, "div", null, "dcl"); [["var(--ma20)", "매달 나눠"], ["var(--ma5)", "한 번에"]].forEach(([c, x]) => { const s = add(lg, "span"); add(s, "i").style.background = c; s.appendChild(document.createTextNode(x)); }); add(lg, "span", "넣은 돈 = 0%(점선)");
    box.appendChild(picture(p.path));
    if (fxState === "idle") loadFx();
    const w = fxState === "ok" && typeof krwAlign === "function" ? dcaWon(p, krwAlign(b.rows, window.krwFxRows(fx)), DCA_WON) : null;
    if (w) add(box, "p", "원화로: 매달 " + man(DCA_WON) + "씩 모두 " + man(w.put) + "을 넣었다면 " + man(w.dca) + ", 처음에 한 번에 넣었다면 " + man(w.one) + " (산 날과 마지막 날의 환율 반영)");
    else if (fxState !== "loading") add(box, "p", "원화 금액: " + (fxState === "failed" ? "환율 파일을 읽지 못해" : "산 날이나 마지막 날의 환율이 없어") + " 계산하지 못했습니다.", "cddw");
    const dt = add(box, "details"); dt.open = open; add(dt, "summary", "산 달마다 보기 (" + p.n + "번)");
    const t2 = table(dt, "산 날마다 가격과 등락률", ["산 날", "산 가격", "그 몫의 등락"]);
    p.buys.slice().reverse().forEach(x => { const r = add(t2, "tr"); const h = add(r, "th", ymd(x.d), "num"); h.scope = "row"; add(r, "td", usd(x.c), "num"); add(r, "td", pct(x.r), "num " + tone(x.r)); });
    const go = add(box, "button", "비교 탭에서 관심종목 전체와 보기", "wbtn"); go.type = "button"; go.id = "chartDcaGo"; go.dataset.n = String(cur.n);   // 누르면 dcacmp.js 가 같은 횟수로 연다
    add(box, "small", "오르기만 한 기간에는 일찍 한 번에 넣은 쪽이, 내렸다가 오른 기간에는 나눠 산 쪽이 높게 나오기 쉬워 기간을 바꾸면 결과도 달라집니다. 나눠 살 때 아직 넣지 않은 돈의 이자는 셈하지 않았고, 소수점 주식을 살 수 있다고 봤습니다. 수수료·환전 비용·세금·배당은 넣지 않았습니다. 저장된 확정 일봉 종가(분할 조정, 배당 미반영) 기준. 지난 기록을 셈한 것일 뿐 앞으로의 결과를 뜻하지 않으며, 어느 방법이나 종목을 추천하지 않습니다.");
  }
  window.paintChartDca = paint;
  // 2026-12-28 09:31: 비교 탭 적립 표 종목 이름을 누를 때 표의 횟수(6 | 12 | 0 저장 전체)를 이 칸에도 맞춘다(dcacmp.js dccGoPre ← cmpgo.js CGO_PRE)
  window.dcaSetSpan = v => { const n = v == null || v === "" ? NaN : +v; if (!DCA_SPANS.some(x => x[1] === n) || n === span) return; span = n; try { localStorage.setItem(KEY, String(span)); } catch (e) { /* 기억만 못 함 */ } try { paint(); } catch (e) { /* 다음에 그릴 때 맞춰짐 */ } };
  // app.js 의 render() 가 부르는 paintChartMon(krwview.js 까지 감싼 것) 뒤에 이어서 그린다
  if (typeof window.paintChartMon === "function") { const prev = window.paintChartMon; window.paintChartMon = function () { try { prev(); } finally { try { paint(); } catch (e) { /* 이 칸이 실패해도 차트는 그대로 */ } } }; }
})();
