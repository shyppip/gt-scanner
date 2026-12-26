// bestdays.js — 차트 탭 "크게 오른 날을 놓쳤다면" 칸 (2026-12-22 개발 작업).
// 고른 기간(6개월·1년·저장된 전체)의 하루 등락(종가 ÷ 전날 종가 − 1)을 크기 순으로 세워, 가장 크게 오른 k일(5·10·20)을 뺀 나머지 날만 이어 곱하면
// 등락이 얼마가 되는지, 가장 크게 내린 k일을 빼면 얼마가 되는지를 "계속 들고 있었을 때"와 나란히 보인다. 그 며칠이 기간 전체에서 차지하는 몫을 보는 칸이다.
// 어느 날이 가장 크게 오른 날이었는지는 기간이 다 지난 뒤에야 알 수 있다 → 이 칸은 지난 기록을 다시 센 것일 뿐, 그날을 미리 고르는 방법·신호·예측이 아니다.
// 크게 오른 날이 크게 내린 날 가까이(앞뒤 BST_NEAR 거래일 안)에 있었는지도 센다. 표본·확률·구간은 만들지 않는다(사실 나열).
// 커넥터·db·기기 저장 값은 쓰지 않는다(고른 기간·날수만 localStorage "chart-bst"). 글자는 textContent 로만 넣는다.
// dropfrom.js 다음에 불러온다. bstRows·bstRets·bstCalc 는 node 로 테스트할 수 있다.
const BST_SPANS = [126, 252, 0], BST_KS = [5, 10, 20], BST_NEAR = 5, BST_LIST = 5, BST_MINMUL = 4;
const bstRows = rows => (Array.isArray(rows) ? rows : []).filter(x => x && !x.live && typeof x.d === "string" && isFinite(x.c) && x.c > 0);
// 확정 일봉(오래된 날이 앞) → 마지막 span 거래일의 하루 등락 [{d, r(비율), i}]. span 0 = 전체
function bstRets(R, span) {
  const out = [], L = R.length - 1, from = span > 0 ? Math.max(1, L - span + 1) : 1;
  for (let i = from; i <= L; i++) out.push({ d: R[i].d, r: R[i].c / R[i - 1].c - 1, i });
  return out;
}
// 고른 날(위치 묶음 skip)을 뺀 나머지 날의 하루 등락을 이어 곱한 등락 %
function bstProd(D, skip) { let p = 1; D.forEach((x, j) => { if (!skip.has(j)) p *= 1 + x.r; }); return (p - 1) * 100; }
// 한 종목·한 기간·k 일의 결과. hold = 계속 보유, noBest = 가장 크게 오른 k일을 뺌, noWorst = 가장 크게 내린 k일을 뺌, noBoth = 둘 다 뺌(모두 %)
// best·worst = 그 날들(크기 순), near = 크게 오른 k일 가운데 크게 내린 k일의 앞뒤 BST_NEAR 거래일 안에 있는 날 수
function bstCalc(rows, span, k) {
  const R = bstRows(rows), D = R.length > 1 ? bstRets(R, span) : [], n = D.length;
  if (n < k * BST_MINMUL) return { ok: false, n, need: k * BST_MINMUL };
  const ord = D.map((x, j) => j).sort((a, b) => D[b].r - D[a].r || a - b), bi = ord.slice(0, k), wi = ord.slice(n - k).reverse();
  const B = new Set(bi), W = new Set(wi), both = new Set(bi.concat(wi)), pick = a => a.map(j => ({ d: D[j].d, r: D[j].r * 100 }));
  const hold = bstProd(D, new Set()), up = D.filter(x => x.r > 0).length;
  return { ok: true, n, k, span, from: R[D[0].i - 1].d, first: D[0].d, last: D[n - 1].d, hold, noBest: bstProd(D, B), noWorst: bstProd(D, W), noBoth: bstProd(D, both),
    best: pick(bi), worst: pick(wi), share: k / n * 100, up, near: bi.filter(a => wi.some(b => Math.abs(a - b) <= BST_NEAR)).length };
}
if (typeof module !== "undefined") module.exports = { BST_SPANS, BST_KS, BST_NEAR, bstRows, bstRets, bstProd, bstCalc };

if (typeof document !== "undefined" && typeof window !== "undefined") (function () {
  const KEY = "chart-bst"; let span = 252, k = 10, shown = "";
  try { const t = localStorage.getItem(KEY), v = /^\d+\|\d+$/.test(t || "") ? t.split("|").map(Number) : []; if (BST_SPANS.includes(v[0])) span = v[0]; if (BST_KS.includes(v[1])) k = v[1]; } catch (e) { /* 기본 1년 · 10일 */ }
  const add = (to, tag, text, c) => { const x = document.createElement(tag); if (c) x.className = c; if (text != null) x.textContent = text; to.appendChild(x); return x; };
  const pct = v => (v == null ? "–" : (Math.abs(v) < 0.05 ? "" : v < 0 ? "\u2212" : "+") + Math.abs(v).toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + "%"), tone = v => (v == null || Math.abs(v) < 0.05 ? "" : v > 0 ? "up" : "down");
  const pp = v => (Math.abs(v) < 0.05 ? "같음" : (v < 0 ? "\u2212" : "+") + Math.abs(v).toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + "%p"), ymd = d => d.slice(2).replace(/-/g, "/");
  const spanName = v => (v === 126 ? "6개월" : v === 252 ? "1년" : "전체");
  function make() {
    const st = document.createElement("style"), B = "#chartBst";
    st.textContent = B + "{align-items:stretch}" + B + " .bstbig{font-size:15px;color:var(--ink);font-weight:500}" + B + " .bstsegs{display:flex;flex-wrap:wrap;gap:8px}" + B + " .seg{align-self:flex-start;background:var(--bg);flex-wrap:wrap}" + B + " .seg button{min-height:40px;padding:6px 12px}"
      + B + " .bsth{font-size:13px;color:var(--ink);font-weight:600;margin-top:6px}" + B + " table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:12.5px}" + B + " th," + B + " td{padding:7px 2px;text-align:right;border-bottom:1px solid var(--line);font-weight:500;vertical-align:top;overflow-wrap:anywhere}"
      + B + " thead th{font-size:11.5px;color:var(--soft)}" + B + " th:first-child{text-align:left;width:40%}" + B + " table.bstw th:first-child{width:22%}" + B + " table.bstd th:first-child," + B + " table.bstd td{width:25%}" + B + " table.bstd td:nth-child(3){text-align:left;padding-left:14px}" + B + " tr[data-on] th{color:var(--ink);font-weight:700}"
      + B + " td small," + B + " th small{display:block;font-family:var(--body);font-size:10.5px;font-weight:400;color:var(--muted);line-height:1.35}";
    document.head.appendChild(st);
    const box = document.createElement("section"); box.id = "chartBst"; box.className = "cdd"; box.setAttribute("aria-label", "크게 오른 날을 놓쳤다면");
    box.addEventListener("click", e => {
      const a = e.target.closest("button[data-bstspan]"), b = e.target.closest("button[data-bstk]"); if (!a && !b) return;
      if (a) span = +a.dataset.bstspan; else k = +b.dataset.bstk;
      try { localStorage.setItem(KEY, span + "|" + k); } catch (x) { /* 기억만 못 함 */ }
      paint(); const f = box.querySelector(a ? '[data-bstspan="' + span + '"]' : '[data-bstk="' + k + '"]'); if (f) f.focus({ preventScroll: true });
    });
    return box;
  }
  function segs(box) {
    const w = add(box, "div", null, "bstsegs");
    const g1 = add(w, "div", null, "seg"); g1.setAttribute("role", "group"); g1.setAttribute("aria-label", "기간"); BST_SPANS.forEach(v => { const x = add(g1, "button", spanName(v)); x.type = "button"; x.dataset.bstspan = String(v); x.setAttribute("aria-pressed", String(v === span)); });
    const g2 = add(w, "div", null, "seg"); g2.setAttribute("role", "group"); g2.setAttribute("aria-label", "빼 볼 날 수"); BST_KS.forEach(v => { const x = add(g2, "button", v + "일"); x.type = "button"; x.dataset.bstk = String(v); x.setAttribute("aria-pressed", String(v === k)); });
  }
  function paint() {
    if (typeof books === "undefined" || typeof state === "undefined") return;
    const after = ["chartDfp", "chartEcm", "chartRch", "chartDsp", "chartLev", "chartHold", "chartHil", "chartDd"].map(i => document.getElementById(i)).find(Boolean); if (!after || !after.parentNode) return;
    const box = document.getElementById("chartBst") || make(); if (after.nextElementSibling !== box) after.after(box);
    const sym = state.sym, b = sym ? books[sym] : null, R = b && b.rows ? bstRows(b.rows) : []; if (R.length < 2) { box.hidden = true; box.textContent = ""; shown = ""; return; }
    const T = bstCalc(b.rows, span, k); shown = sym; box.hidden = false; box.textContent = ""; add(box, "b", "크게 오른 날을 놓쳤다면 · " + sym);
    if (!T.ok) {
      add(box, "p", "기록이 모자랍니다", "bstbig"); add(box, "p", "고른 기간에 하루 등락이 " + T.n + "거래일뿐이라 " + k + "일을 빼 보기에는 짧습니다(" + T.need + "거래일 이상일 때 셉니다). 더 적은 날 수를 골라 보세요.");
      segs(box); return;
    }
    const big = add(box, "p", null, "bstbig"), K = "가장 크게 오른 " + k + "일";
    big.appendChild(document.createTextNode("계속 보유 ")); add(big, "span", pct(T.hold), "num " + tone(T.hold)); big.appendChild(document.createTextNode(" · " + K + "을 빼면 ")); add(big, "span", pct(T.noBest), "num " + tone(T.noBest));
    add(box, "p", (span && T.n === span ? "최근 " + spanName(span) : span ? "저장된 기록 전체(" + spanName(span) + "보다 짧음)" : "저장된 전체") + "(" + ymd(T.from) + " 종가 ~ " + ymd(T.last) + " 종가, 하루 등락 " + T.n + "거래일) 가운데 " + k + "일은 " + T.share.toFixed(1) + "%입니다. 그 " + k + "일이 없었다면 등락이 " + pp(T.noBest - T.hold).replace("같음", "그대로") + (Math.abs(T.noBest - T.hold) < 0.05 ? "" : " 달라집니다") + ".");
    segs(box);
    const tbl = (label, heads, cls) => { const t = add(box, "table", null, cls); t.setAttribute("aria-label", label); const hr = add(add(t, "thead"), "tr"); heads.forEach(([h, s]) => { const th = add(hr, "th", h); th.scope = "col"; if (s) add(th, "small", s); }); return add(t, "tbody"); };
    const tb = tbl("빼 본 날에 따른 기간 등락", [["어떻게 셌나", ""], ["기간 등락", ""], ["계속 보유와 차이", ""]]);
    [["계속 보유", T.hold, null, T.n + "거래일 모두"], [K + " 빼면", T.noBest, T.noBest - T.hold, "남은 " + (T.n - k) + "거래일"], ["가장 크게 내린 " + k + "일 빼면", T.noWorst, T.noWorst - T.hold, "남은 " + (T.n - k) + "거래일"], ["둘 다 빼면", T.noBoth, T.noBoth - T.hold, "남은 " + (T.n - 2 * k) + "거래일"]].forEach(([name, v, d, s]) => {
      const tr = add(tb, "tr"), th = add(tr, "th", name); th.scope = "row"; add(th, "small", s); add(tr, "td", pct(v), "num " + tone(v)); add(tr, "td", d == null ? "–" : pp(d), "num " + (d == null ? "" : tone(d))); });
    add(box, "p", K + " 가운데 " + T.near + "일은 가장 크게 내린 " + k + "일의 앞뒤 " + BST_NEAR + "거래일 안에 있었습니다" + (T.near ? " — 크게 오른 날과 크게 내린 날이 가까이 붙어 있던 때가 있었다는 뜻입니다." : "."));
    add(box, "p", "가장 크게 움직인 날", "bsth");
    const t2 = tbl("가장 크게 오른 날과 내린 날", [["오른 날", ""], ["하루 등락", ""], ["내린 날", ""], ["하루 등락", ""]], "bstd");
    for (let j = 0; j < Math.min(BST_LIST, k); j++) { const tr = add(t2, "tr"), a = T.best[j], w = T.worst[j]; const th = add(tr, "th", ymd(a.d), "num"); th.scope = "row"; add(tr, "td", pct(a.r), "num " + tone(a.r)); add(tr, "td", ymd(w.d), "num"); add(tr, "td", pct(w.r), "num " + tone(w.r)); }
    if (k > BST_LIST) add(box, "p", "크기 순으로 " + BST_LIST + "일씩만 적었습니다. " + k + "번째로 크게 오른 날은 " + pct(T.best[k - 1].r) + ", " + k + "번째로 크게 내린 날은 " + pct(T.worst[k - 1].r) + "였습니다.");
    const list = typeof stripOrder === "function" ? stripOrder().filter(s => books[s] && books[s].rows) : [];
    if (list.length > 1) {
      add(box, "p", "관심종목을 같은 기간 · " + k + "일로 세면", "bsth"); const t3 = tbl("관심종목마다 크게 움직인 날을 빼 보면", [["종목", "거래일"], ["계속 보유", ""], ["오른 " + k + "일 빼면", ""], ["내린 " + k + "일 빼면", ""]], "bstw"); let diff = false;
      list.forEach(s => { const Q = s === sym ? T : bstCalc(books[s].rows, span, k), tr = add(t3, "tr"), th = add(tr, "th", s); th.scope = "row"; if (s === sym) tr.dataset.on = "1";
        if (!Q.ok) { add(th, "small", Q.n + "일"); const c = add(tr, "td", "기록 부족", ""); c.colSpan = 3; diff = true; return; }
        if (Q.n !== T.n) diff = true; add(th, "small", Q.n + "일"); [Q.hold, Q.noBest, Q.noWorst].forEach(v => add(tr, "td", pct(v), "num " + tone(v))); });
      add(box, "p", "관심종목 목록 순서 그대로이며 순위가 아닙니다. 종목마다 크게 움직인 날은 서로 다른 날일 수 있습니다." + (diff ? " 거래일 수가 다른 종목은 기록이 짧아 지나온 시기가 다릅니다." : ""));
    }
    add(box, "small", "하루 등락 = 그날 종가 ÷ 전날 종가 − 1. \"빼면\" = 그 날들의 등락만 0%로 놓고 나머지 날을 이어 곱한 값(그 날들만 주식을 들고 있지 않았다고 놓은 셈, 수수료·세금·환율·배당 미반영). 어느 날이 가장 크게 오르고 내린 날이었는지는 기간이 지난 뒤에야 알 수 있어, 실제로 그 날만 골라 피하거나 잡을 수는 없습니다. "
      + "가격: 저장된 확정 일봉 " + T.from + " ~ " + T.last + "(분할 조정, 배당 미반영). 며칠이 기간 전체에서 차지한 몫을 보여 주는 지난 기록일 뿐 앞으로의 움직임을 뜻하지 않으며, 매수·매도 추천이 아닙니다.");
  }
  window.paintChartBst = paint;
  if (typeof window.paintChartMon === "function") { const prev = window.paintChartMon; window.paintChartMon = function () { try { prev(); } finally { try { paint(); } catch (e) { /* 이 칸이 실패해도 차트는 그대로 */ } } }; }
})();
