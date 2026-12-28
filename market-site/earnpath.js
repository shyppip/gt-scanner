// earnpath.js — 차트 탭 "실적 발표 때 움직임" 칸 안의 "발표 앞뒤 흐름" (2026-12-25 개발 작업).
// 발표 직후 하루만 보던 것(earnmove.js)에, 발표 앞 N거래일과 발표 직후 하루 다음 N거래일을 더한다(N = 5 · 10 · 20).
// 기준 0% = 발표 직전 정규장 종가. 앞 = N거래일 전 종가 → 직전 종가, 직후 하루 = 직전 종가 → 발표 뒤 첫 종가(emvMoves 의 move 와 같은 값), 뒤 = 그 첫 종가 → N거래일 뒤 종가.
// "QQQ 를 빼고"를 고르면 세 값 모두에서 같은 두 날짜 사이 QQQ 등락을 뺀다(베타로 맞춘 값이 아니라 단순한 차이).
// 두 가지를 지난 기록으로 확인한다: ① 발표 앞에 오른 때와 내린 때, 직후 하루가 달랐나 ② 직후 하루에 오른 때와 내린 때, 그 뒤 N거래일이 달랐나. 비율 차이의 95% 구간은 윌슨 구간을 합친 뉴컴 방법.
// N 은 셋 모두 보여 주고 좋은 것만 고르지 않는다. 예측 · 점수 · 매수·매도 판단을 만들지 않는다. 커넥터 호출 · 저장하는 값 없음. 글자는 textContent 로만 넣는다.
// earnmove.js 의 paint() 가 window.epaPaint 를 부른다(칸이 다시 그려질 때마다). volside.js 의 vsdWilson 을 그릴 때 쓴다. epaEvents · epaMid · epaGrp · epaGap · epaHalf · epaTests 는 node 로 테스트할 수 있다.
const EPA_NS = [5, 10, 20], EPA_MIN = 10;   // EPA_MIN: 이보다 적은 묶음은 비율 구간 대신 "표본 부족"(고정 규칙 7-5)
// days = [{d, when}], rows = 오래된 날이 앞인 일봉, mkt = 뺄 종목(QQQ)의 일봉 또는 null → 최신 발표가 앞인 [{s, d, when, a0 직전 종가 날, day 발표 뒤 첫 거래일, pre, move, post(없으면 null), path: [[k, %], …] k = 직전 종가에서 센 거래일}]
function epaEvents(days, rows, n, mkt, s) {
  const ok = L => (Array.isArray(L) ? L : []).filter(x => x && !x.live && typeof x.d === "string" && x.c > 0), R = ok(rows), at = {}, q = {}, out = []; R.forEach((x, i) => { at[x.d] = i; }); if (mkt) ok(mkt).forEach(x => { q[x.d] = x.c; });
  const ret = (i, j) => { if (i < 0 || j >= R.length) return null; const v = R[j].c / R[i].c - 1; if (!mkt) return v * 100; const a = q[R[i].d], b = q[R[j].d]; return a > 0 && b > 0 ? (v - (b / a - 1)) * 100 : null; };
  (Array.isArray(days) ? days : []).slice().sort((x, y) => (x.d < y.d ? 1 : -1)).forEach(e => {
    const i = at[e.d]; if (i == null) return; const a = e.when === "after" ? i : i - 1; if (a < 0 || a + 1 >= R.length) return;   // 발표 뒤 첫 종가가 아직 없으면 뺀다
    const path = []; for (let k = -n; k <= n + 1; k++) { const v = k < 0 ? (a + k < 0 ? null : back(a + k, a)) : ret(a, a + k); if (v != null) path.push([k, v]); }
    out.push({ s, d: e.d, when: e.when, a0: R[a].d, day: R[a + 1].d, pre: ret(a - n, a), move: ret(a, a + 1), post: ret(a + 1, a + 1 + n), path });
  });
  // 그림은 직전 종가를 0% 로 놓으므로, 앞쪽 점은 "그날 종가가 직전 종가보다 몇 % 위 · 아래였나"
  function back(i, a) { const v = R[i].c / R[a].c - 1; if (!mkt) return v * 100; const x = q[R[i].d], y = q[R[a].d]; return x > 0 && y > 0 ? (v - (x / y - 1)) * 100 : null; }
  return out;
}
const epaMed = a => { const b = a.filter(x => x != null).sort((x, y) => x - y), m = b.length; return m ? (m % 2 ? b[m >> 1] : (b[m / 2 - 1] + b[m / 2]) / 2) : null; };
// 앞뒤 N거래일이 모두 있는 발표만으로 자리마다 가운데 값 → {n 발표 수, L: [[k, %], …]} (3번 미만이면 L 은 빈 배열)
function epaMid(ev, n) {
  const F = ev.filter(e => e.path.length === 2 * n + 2); if (F.length < 3) return { n: F.length, L: [] };
  return { n: F.length, L: F[0].path.map(([k], i) => [k, epaMed(F.map(e => e.path[i][1]))]) };
}
// 묶음 하나: 결과 y 가 0보다 큰 비율과 윌슨 95% 구간(EPA_MIN 미만이면 구간 없음)
function epaGrp(L, W) { const m = L.length, k = L.filter(v => v > 0).length; return { m, k, p: m ? k / m : null, med: epaMed(L), ci: m >= EPA_MIN ? W(k, m) : null }; }
// 두 비율의 차이(up − dn)와 95% 구간(뉴컴). 한쪽이라도 표본 부족이면 null
function epaGap(up, dn) {
  if (!up.ci || !dn.ci) return null; const g = up.p - dn.p, lo = g - Math.hypot(up.p - up.ci[0], dn.ci[1] - dn.p), hi = g + Math.hypot(up.ci[1] - up.p, dn.p - dn.ci[0]);
  return { g, lo, hi, zero: lo <= 0 && hi >= 0 };
}
// x 가 오른 때 · 내린 때로 나눠 y 를 견준다
function epaSplit(ev, x, y, W) {
  const E = ev.filter(e => e[x] != null && e[y] != null), up = epaGrp(E.filter(e => e[x] > 0).map(e => e[y]), W), dn = epaGrp(E.filter(e => e[x] < 0).map(e => e[y]), W);
  return { up, dn, all: epaGrp(E.map(e => e[y]), W), gap: epaGap(up, dn), syms: new Set(E.map(e => e.s)).size };
}
// 발표를 날짜순으로 앞 절반 · 뒤 절반으로 나눠 오른 비율의 차이를 따로 → [앞, 뒤] (묶음이 비면 null)
function epaHalf(ev, x, y, W) {
  const E = ev.filter(e => e[x] != null && e[y] != null).sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0)), m = E.length >> 1;
  return [E.slice(0, m), E.slice(m)].map(L => { const t = epaSplit(L, x, y, W); return t.up.m && t.dn.m ? t.up.p - t.dn.p : null; });
}
const epaTests = (ev, W) => ({ before: Object.assign(epaSplit(ev, "pre", "move", W), { half: epaHalf(ev, "pre", "move", W) }), later: Object.assign(epaSplit(ev, "move", "post", W), { half: epaHalf(ev, "move", "post", W) }) });
if (typeof module !== "undefined") module.exports = { EPA_NS, epaEvents, epaMed, epaMid, epaGrp, epaGap, epaSplit, epaHalf, epaTests };

if (typeof document !== "undefined" && typeof window !== "undefined") (function () {
  let n = 10, net = false, last = null; const NS = "http://www.w3.org/2000/svg";
  const add = (to, tag, text, c) => { const x = document.createElement(tag); if (c) x.className = c; if (text != null) x.textContent = text; to.appendChild(x); return x; };
  const pct = v => { if (v == null) return "–"; const t = Math.abs(v).toFixed(1); return (t === "0.0" ? "" : v > 0 ? "+" : "\u2212") + t + "%"; }, tone = v => (v == null || Math.abs(v) < 0.05 ? "" : v > 0 ? "up" : "down"), ymd = d => d.slice(2).replace(/-/g, "/");
  const r0 = p => Math.round(p * 100) + "%", pp = v => (v < 0 ? "\u2212" : "+") + Math.abs(v * 100).toFixed(0) + "%p";
  const st = document.createElement("style"), B = "#chartEpa";
  st.textContent = B + "{display:flex;flex-direction:column;gap:8px;margin-top:8px;padding-top:12px;border-top:1px solid var(--line)}" + B + " .epg{display:flex;flex-wrap:wrap;gap:8px}" + B + " .seg button{min-height:40px;padding:6px 12px}" + B + " svg{display:block;width:100%;max-width:480px;height:auto}"
    + B + " table{width:100%;table-layout:fixed;border-collapse:collapse;font-size:12.5px}" + B + " th," + B + " td{padding:7px 4px 7px 0;text-align:right;vertical-align:top;border-top:1px solid var(--line);font-weight:400}" + B + " thead th{border-top:0;color:var(--muted);font-size:11.5px;word-break:keep-all}"
    + B + " th:first-child{text-align:left;word-break:keep-all}" + B + " td small{display:block}" + B + " .epm th," + B + " .epm td{font-weight:600}" + B + " .eph{margin-top:6px;color:var(--ink);font-weight:600}";
  document.head.appendChild(st);
  function draw(to, ev, M, sym) {
    const V = [0].concat(...ev.map(e => e.path.map(p => p[1])), M.L.map(p => p[1])), hi = Math.max(...V), lo = Math.min(...V), W = 340, L = 44, Rr = 8, H = 170, x = k => L + (W - L - Rr) * (k + n) / (2 * n + 1), y = v => 10 + (H - 34) * (hi - v) / (hi - lo || 1);
    const s = document.createElementNS(NS, "svg"), el = (tag, at, text) => { const o = document.createElementNS(NS, tag); Object.keys(at).forEach(k => o.setAttribute(k, at[k])); if (text != null) o.textContent = text; s.appendChild(o); };
    s.setAttribute("viewBox", "0 0 " + W + " " + H); s.setAttribute("role", "img"); s.setAttribute("aria-label", sym + " 실적 발표 앞뒤 " + n + "거래일의 가격 흐름, 발표 직전 종가를 0%로 놓음");
    const tx = { "font-size": 10.5, fill: "var(--muted)" }, line = (P, a) => el("polyline", Object.assign({ points: P.map(p => x(p[0]).toFixed(1) + "," + y(p[1]).toFixed(1)).join(" "), fill: "none", "stroke-linejoin": "round" }, a));
    el("rect", { x: x(0), y: 6, width: x(1) - x(0), height: H - 26, fill: "var(--ma5)", opacity: 0.22 });
    el("line", { x1: L, x2: W - Rr, y1: y(0), y2: y(0), stroke: "var(--muted)", "stroke-dasharray": "3 3", "stroke-width": 1 });
    [hi, 0, lo].forEach((v, i) => { if (i === 1 || Math.abs(y(v) - y(0)) > 13) el("text", Object.assign({ x: L - 4, y: y(v) + 3.5, "text-anchor": "end" }, tx), v === 0 ? "0%" : (v > 0 ? "+" : "\u2212") + Math.abs(v).toFixed(0) + "%"); });
    ev.forEach(e => line(e.path, { stroke: "var(--soft)", "stroke-width": 1, opacity: 0.45 })); if (M.L.length) line(M.L, { stroke: "var(--ink)", "stroke-width": 2.6 });
    el("text", Object.assign({ x: L, y: H - 5 }, tx), n + "일 전"); el("text", Object.assign({ x: (x(0) + x(1)) / 2, y: H - 5, "text-anchor": "middle" }, tx), "발표"); el("text", Object.assign({ x: W - Rr, y: H - 5, "text-anchor": "end" }, tx), n + "일 뒤");
    to.appendChild(s);
  }
  const table = (to, label, heads, first) => { const t = add(to, "table"); t.setAttribute("aria-label", label); const hr = add(add(t, "thead"), "tr"); heads.forEach((h, i) => { const c = add(hr, "th", h); c.scope = "col"; if (!i) c.style.width = first; }); return add(t, "tbody"); };
  function test(to, title, T, names, what) {
    add(to, "p", title, "eph"); const tb = table(to, title, ["", "횟수", what, "가운데 값"], "38%");
    [[names[0], T.up], [names[1], T.dn], ["모든 발표", T.all]].forEach(([nm, g]) => { const tr = add(tb, "tr"); add(tr, "th", nm).scope = "row"; add(tr, "td", g.m + "번", "num"); const c = add(tr, "td", g.ci ? r0(g.p) : g.m ? g.k + "번" : "–", "num"); add(c, "small", g.ci ? r0(g.ci[0]) + "~" + r0(g.ci[1]) : "표본 부족"); add(tr, "td", pct(g.med), "num " + tone(g.med)); });
    const G = T.gap; if (!G) { add(to, "p", "한쪽 묶음이 " + EPA_MIN + "번보다 적어 차이를 말할 수 없습니다(표본 부족).", "cddw"); return; }
    add(to, "p", "오른 비율의 차이 " + pp(G.g) + " (95% 구간 " + pp(G.lo) + " ~ " + pp(G.hi) + "). " + (G.zero ? "구간에 0이 들어 있어 차이가 있다고 말할 수 없습니다." : "구간에 0이 들어 있지 않지만, 기간 · 질문 · 보기를 바꿔 12가지를 셈한 것 가운데 하나라 우연일 수 있습니다.") + (T.half.every(v => v != null) ? " 발표를 날짜순으로 절반씩 나누면 앞 절반 " + pp(T.half[0]) + ", 뒤 절반 " + pp(T.half[1]) + "." : ""), G.zero ? "" : "cddw");
  }
  function paint(box, sym, items) {
    last = [box, sym, items]; const old = document.getElementById("chartEpa"), it = items && Object.prototype.hasOwnProperty.call(items, sym) ? items[sym] : null, q = books.QQQ && books.QQQ.rows, mk = net && q ? q : null; if (!it || !books[sym]) { if (old) old.remove(); return; }
    const b = document.createElement("div"); b.id = "chartEpa"; add(b, "b", "발표 앞뒤 흐름 · " + sym);
    const g = add(b, "div", null, "epg"), seg = (label, L, on, key) => { const s = add(g, "div", null, "seg"); s.setAttribute("role", "group"); s.setAttribute("aria-label", label); L.forEach(([v, t]) => { const x = add(s, "button", t); x.type = "button"; x.dataset[key] = v; x.setAttribute("aria-pressed", String(v === on)); }); };
    seg("앞뒤로 볼 거래일", EPA_NS.map(v => [String(v), v + "일"]), String(n), "epan"); if (q) seg("시장 움직임을 뺄지", [["0", "그대로"], ["1", "QQQ 를 빼고"]], mk ? "1" : "0", "epaq");
    const ev = epaEvents(it.days, books[sym].rows, n, mk, sym), M = epaMid(ev, n);
    if (!ev.length) add(b, "p", "저장된 일봉 기간 안에 견줄 실적 발표가 없습니다.", "cddw");
    else {
      draw(b, ev, M, sym);
      add(b, "p", "가는 선 = 발표마다의 흐름, " + (M.L.length ? "굵은 선 = 앞뒤가 모두 저장된 " + M.n + "번의 가운데 값, " : "") + "색 띠 = 발표 직후 하루. 0% = 발표 직전 종가" + (mk ? ", 같은 기간 QQQ 등락을 뺀 값" : "") + ".", "cddq");
      const tb = table(b, sym + " 발표마다 앞 · 직후 하루 · 뒤", ["발표일", "앞 " + n + "일", "직후 하루", "뒤 " + n + "일"], "28%"), row = (nm, V, c) => { const tr = add(tb, "tr", null, c); add(tr, "th", nm, "num").scope = "row"; V.forEach(v => add(tr, "td", pct(v), "num " + tone(v))); };
      ev.forEach(e => row(ymd(e.d), [e.pre, e.move, e.post])); if (ev.length > 2) row("가운데 값", ["pre", "move", "post"].map(k => epaMed(ev.map(e => e[k]))), "epm");
      if (ev.length < EPA_MIN) add(b, "p", sym + " 의 발표는 " + ev.length + "번뿐이라 이 종목만으로는 버릇이라고 말할 수 없습니다.", "cddw");
    }
    // 관심종목 가운데 발표일을 아는 종목을 합쳐서 확인한다
    const O = typeof stripOrder === "function" ? stripOrder() : Object.keys(books), S = (O.includes(sym) ? O : [sym].concat(O)).filter(s => books[s] && books[s].rows && Object.prototype.hasOwnProperty.call(items, s)); if (typeof vsdWilson === "function" && S.length > 1) {
      const T = epaTests([].concat(...S.map(s => epaEvents(items[s].days, books[s].rows, n, mk, s))), vsdWilson);
      add(b, "b", "종목 " + S.length + "개의 발표를 합쳐 보면").style.marginTop = "8px";
      test(b, "발표 앞에 오른 때와 내린 때, 직후 하루가 달랐나", T.before, ["앞 " + n + "일에 오른 때", "앞 " + n + "일에 내린 때"], "직후 하루 오른 비율");
      test(b, "직후 하루에 오른 때와 내린 때, 그 뒤가 달랐나", T.later, ["직후 하루 오른 때", "직후 하루 내린 때"], "뒤 " + n + "일 오른 비율");
      add(b, "small", "합친 종목: " + S.join(" · ") + ". 비율 아래는 95% 구간(윌슨). 발표 시기가 비슷하고 업종이 겹쳐 서로 독립이 아니므로 실제 불확실성은 이 구간보다 큽니다.");
    }
    add(b, "small", "앞 = " + n + "거래일 전 종가에서 발표 직전 종가까지, 직후 하루 = 발표 직전 종가에서 발표 뒤 첫 종가까지, 뒤 = 그 첫 종가에서 " + n + "거래일 뒤 종가까지(\"–\" = 저장된 일봉이 모자람). " + (mk ? "QQQ 를 뺀 값은 같은 두 날짜의 등락률 차이입니다. " : "") + "저장된 확정 일봉(분할 조정, 배당 미반영)으로 셈한 지난 기록이며 예측이나 매수·매도 추천이 아닙니다.");
    const go = add(b, "button", "비교 탭에서 종목마다 앞뒤 흐름 보기", "wbtn"); go.type = "button"; go.id = "chartEpaGo"; go.dataset.n = n; go.dataset.net = mk ? 1 : 0;   // 누르면 earncmp.js 가 연다
    b.addEventListener("click", e => { const x = e.target.closest("button"); if (!x) return; let sel; if (x.dataset.epan) { n = +x.dataset.epan; sel = '[data-epan="' + n + '"]'; } else if (x.dataset.epaq) { net = x.dataset.epaq === "1"; sel = '[data-epaq="' + (net ? 1 : 0) + '"]'; } else return; paint(...last); const f = document.querySelector("#chartEpa " + sel); if (f) f.focus({ preventScroll: true }); });
    if (old && old.parentNode === box) old.replaceWith(b); else box.appendChild(b);
  }
  window.epaPaint = paint;
  // 2026-12-28 10:12: 비교 탭 "실적 발표 때 움직임" 표("앞뒤 흐름" 보기)의 종목 이름을 누를 때 earncmp.js emcGoPre 가 부른다 — 앞뒤 거래일(5 · 10 · 20)과 "QQQ 를 빼고"를 맞춤.
  // n 은 EPA_NS 안의 값만, q 는 true/false 일 때만 본다(맞는 것만 바꿈). 바뀐 것이 없으면 다시 그리지 않음. 이 칸은 기억(localStorage)하지 않으므로 그대로 둔다
  window.epaSetPick = (v, q) => { let ch = false; const k = v == null || v === "" ? NaN : +v; if (EPA_NS.indexOf(k) >= 0 && k !== n) { n = k; ch = true; } if (typeof q === "boolean" && q !== net) { net = q; ch = true; } if (ch && last) { try { paint(...last); } catch (e) { /* 다음에 그릴 때 맞춰짐 */ } } };
})();
