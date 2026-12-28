// holdview.js — 차트 탭 "들고 있었다면" 칸 (2026-12-22 개발 작업).
// 저장 일봉의 모든 날을 "그날 종가에 산 날"로 놓고, 1·3·6개월(21·63·126거래일) 들고 있었을 때 끝 등락이 얼마나 갈렸는지를 센다:
// 가운데 값 · 오른 비율 · 하위/상위 10% 값 · 가장 나빴던/좋았던 산 날 · 들고 있는 동안 산 가격보다 가장 깊이 내려간 값, 그리고 같은 날 산 QQQ 보다 높았던 비율.
// 하루 차이로 산 날끼리는 기간이 거의 겹쳐 독립이 아니다 → 겹치지 않는 날만 따로 세고 10번 이상일 때만 95% 윌슨 구간을 보인다(고정 규칙 7-4·7-5).
// 지난 기록을 센 것일 뿐 — 확률·예측·점수·매수·매도 판단을 만들지 않는다. 커넥터는 부르지 않는다. 글자는 textContent 로만 넣는다.
// 계산 보조는 volspike.js 의 vspApart·vspWilson. hilo.js 다음에 불러온다. hdvRows·hdvQ·hdvPath·hdvTable 은 node 로 테스트할 수 있다.
const HDV_HS = [["1개월", 21], ["3개월", 63], ["6개월", 126]], HDV_NMIN = 10, HDV_MIN = 20;   // HDV_MIN = 산 날이 이보다 적으면 세지 않음
const hdvRows = rows => (Array.isArray(rows) ? rows : []).filter(x => x && !x.live && typeof x.d === "string" && isFinite(x.c) && x.c > 0);
// 작은 값부터 놓은 배열의 q(0~1) 자리 값(사이는 직선으로 이음). 빈 배열이면 null
function hdvQ(sorted, q) {
  if (!sorted.length) return null;
  const p = (sorted.length - 1) * q, a = Math.floor(p), b = Math.ceil(p); return sorted[a] + (sorted[b] - sorted[a]) * (p - a);
}
// 산 날마다 [{i, d(산 날), e(판 날), r(끝 등락 %), dip(산 다음 날부터 판 날까지 가장 낮은 종가의 등락 %, 산 가격 아래로 안 갔으면 0)}]
function hdvPath(R, h) {
  const out = [];
  for (let i = 0; i + h < R.length; i++) {
    let lo = R[i].c; for (let k = i + 1; k <= i + h; k++) if (R[k].c < lo) lo = R[k].c;
    out.push({ i, d: R[i].d, e: R[i + h].d, r: (R[i + h].c / R[i].c - 1) * 100, dip: (lo / R[i].c - 1) * 100 });
  }
  return out;
}
// 한 기간의 요약. baseRows = QQQ 일봉(없거나 같은 종목이면 null). QQQ 는 산 날·판 날이 모두 있는 날만 견준다
function hdvTable(rows, h, baseRows) {
  const H = typeof vspApart === "function" ? { vspApart, vspWilson } : require("./volspike.js");
  const R = hdvRows(rows), P = hdvPath(R, h); if (P.length < HDV_MIN) return { h, n: P.length, len: R.length, ok: false };
  const s = P.map(x => x.r).sort((a, b) => a - b), dips = P.map(x => x.dip).sort((a, b) => a - b), up = P.filter(x => x.r > 0).length;
  const ap = new Set(H.vspApart(P.map(x => x.i), h)), A = P.filter(x => ap.has(x.i)), aUp = A.filter(x => x.r > 0).length;
  const T = { h, ok: true, len: R.length, n: P.length, path: P, up, ratio: up / P.length, med: hdvQ(s, 0.5), q10: hdvQ(s, 0.1), q90: hdvQ(s, 0.9),
    worst: P.reduce((a, x) => (x.r < a.r ? x : a)), best: P.reduce((a, x) => (x.r > a.r ? x : a)), dipMed: hdvQ(dips, 0.5), dipWorst: P.reduce((a, x) => (x.dip < a.dip ? x : a)),
    apart: { n: A.length, up: aUp }, ci: A.length >= HDV_NMIN ? H.vspWilson(aUp, A.length) : null, base: null };
  if (baseRows) {
    const at = new Map(hdvRows(baseRows).map(x => [x.d, x.c])), J = P.filter(x => at.has(x.d) && at.has(x.e)).map(x => ({ r: x.r, q: (at.get(x.e) / at.get(x.d) - 1) * 100 }));
    if (J.length >= HDV_MIN) T.base = { n: J.length, beat: J.filter(x => x.r > x.q).length / J.length, med: hdvQ(J.map(x => x.q).sort((a, b) => a - b), 0.5) };
  }
  return T;
}
if (typeof module !== "undefined") module.exports = { HDV_HS, hdvRows, hdvQ, hdvPath, hdvTable };

if (typeof document !== "undefined" && typeof window !== "undefined") (function () {
  const KEY = "chart-hold-h", BASE = "QQQ"; let hold = 63;
  try { const v = localStorage.getItem(KEY); if (v != null && HDV_HS.some(x => String(x[1]) === v)) hold = +v; } catch (e) { /* 기본 3개월 */ }
  const pct = v => (Math.abs(v) < 0.05 ? "" : v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(1) + "%", tone = v => (Math.abs(v) < 0.05 ? "" : v < 0 ? "down" : "up");
  const ymd = d => d.slice(2).replace(/-/g, "/"), per = r => Math.round(r * 100) + "%";
  const add = (to, tag, text, c) => { const x = document.createElement(tag); if (c) x.className = c; if (text != null) x.textContent = text; to.appendChild(x); return x; };
  // 가로 = 산 날, 세로 = 그날 사서 들고 있었을 때 끝 등락. 0% 위는 초록, 아래는 빨강 막대
  function picture(P) {
    const W = 320, H = 120, NS = "http://www.w3.org/2000/svg", v = P.map(x => x.r), lo = Math.min(0, ...v), hi = Math.max(0, ...v), y = q => 4 + (hi - q) / (hi - lo || 1) * (H - 8), w = W / P.length;
    const svg = document.createElementNS(NS, "svg"), put = (t, o) => { const e = document.createElementNS(NS, t); Object.keys(o).forEach(n => e.setAttribute(n, o[n])); svg.appendChild(e); };
    svg.setAttribute("viewBox", "0 0 " + W + " " + H); svg.setAttribute("preserveAspectRatio", "none"); svg.setAttribute("role", "img"); svg.setAttribute("aria-label", "산 날마다 끝 등락 막대 그림. 가장 낮은 값 " + pct(lo) + ", 가장 높은 값 " + pct(hi));
    const area = (sign, c) => put("path", { d: P.map((x, i) => (x.r * sign > 0 ? "M" + (i * w).toFixed(2) + " " + y(0).toFixed(1) + "V" + y(x.r).toFixed(1) + "h" + (w + 0.15).toFixed(2) + "V" + y(0).toFixed(1) + "Z" : "")).join(""), fill: c });
    area(1, "var(--up)"); area(-1, "var(--down)");
    put("line", { x1: 0, x2: W, y1: y(0), y2: y(0), stroke: "var(--soft)", "stroke-width": 1, "vector-effect": "non-scaling-stroke" });
    return svg;
  }
  function make() {
    const st = document.createElement("style"), B = "#chartHold";
    st.textContent = B + "{align-items:stretch}" + B + " .seg{align-self:flex-start;background:var(--bg)}" + B + " .seg button{min-height:40px}" + B + " .seg button:disabled{opacity:.4;cursor:default}" + B + " .hdbig{font-size:15px;color:var(--ink);font-weight:500}"
      + B + " table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:13px;margin:4px 0}" + B + " th," + B + " td{padding:7px 2px;text-align:right;border-bottom:1px solid var(--line);font-weight:500;vertical-align:top}"
      + B + " thead th{font-size:12px;color:var(--soft)}" + B + " thead th[data-on]{color:var(--ink);font-weight:600}" + B + " th:first-child{text-align:left;width:31%}" + B + " td small," + B + " th small{display:block;font-family:var(--body);font-size:10.5px;font-weight:400;color:var(--muted);line-height:1.35}"
      + B + " svg{display:block;width:100%;height:120px}" + B + " .hdends{display:flex;justify-content:space-between;font-size:11px;color:var(--muted)}";
    document.head.appendChild(st);
    const box = document.createElement("section"); box.id = "chartHold"; box.className = "cdd"; box.setAttribute("aria-label", "들고 있었다면");
    box.addEventListener("click", e => { const b = e.target.closest("button[data-hdh]"); if (!b || b.disabled) return; hold = +b.dataset.hdh; try { localStorage.setItem(KEY, String(hold)); } catch (x) {}
      paint(); const f = box.querySelector('[data-hdh="' + hold + '"]'); if (f) f.focus({ preventScroll: true }); });
    return box;
  }
  function paint() {
    if (typeof books === "undefined" || typeof state === "undefined") return;
    const after = ["chartHil", "chartVsp", "chartMav", "chartGap", "chartWkd", "chartStk", "chartDca", "chartKrw", "chartEm", "chartMv", "chartUd", "chartMon", "chartDd"].map(i => document.getElementById(i)).find(Boolean); if (!after || !after.parentNode) return;
    const box = document.getElementById("chartHold") || make(); if (after.nextElementSibling !== box) after.after(box);
    const sym = state.sym, b = sym ? books[sym] : null; if (!b || !b.rows) { box.hidden = true; return; }
    box.hidden = false; box.textContent = ""; add(box, "b", "들고 있었다면 · " + sym);
    const q = sym !== BASE && books[BASE] && books[BASE].rows ? books[BASE].rows : null, all = HDV_HS.map(([name, h]) => ({ name, T: hdvTable(b.rows, h, q) }));
    const cur = all.find(x => x.T.h === hold && x.T.ok) || all.filter(x => x.T.ok).pop();
    if (!cur) { add(box, "p", "저장 일봉이 " + all[0].T.len + "거래일뿐이라 아직 셀 수 없습니다.", "cddw"); return; }
    const T = cur.T, g = add(box, "div", null, "seg"); g.setAttribute("role", "group"); g.setAttribute("aria-label", "들고 있은 기간");
    all.forEach(x => { const bt = add(g, "button", x.name); bt.type = "button"; bt.dataset.hdh = String(x.T.h); bt.disabled = !x.T.ok; bt.setAttribute("aria-pressed", String(x === cur)); });
    const p = add(box, "p", cur.name + " 들고 있었다면 가운데 값 ", "hdbig"); add(p, "span", pct(T.med), "num " + tone(T.med)); p.appendChild(document.createTextNode(" · 산 날 " + T.n + "일 중 " + per(T.ratio) + "가 올라서 끝남" + (T.ci ? "" : " (표본 부족)")));
    add(box, "p", "같은 종목이라도 산 날에 따라 " + pct(T.worst.r) + "(" + ymd(T.worst.d) + "에 산 경우)에서 " + pct(T.best.r) + "(" + ymd(T.best.d) + ")까지 갈렸습니다."
      + (T.base ? " 같은 날 " + BASE + "를 산 것보다 높았던 날은 " + per(T.base.beat) + "입니다." : ""));
    box.appendChild(picture(T.path));
    const en = add(box, "div", null, "hdends num"); add(en, "span", ymd(T.path[0].d) + "에 삼"); add(en, "span", "막대 = 산 날마다 끝 등락"); add(en, "span", ymd(T.path[T.n - 1].d) + "에 삼");
    const t = add(box, "table"); t.setAttribute("aria-label", "들고 있은 기간마다 결과"); const hr = add(add(t, "thead"), "tr"); add(hr, "th", "들고 있은 기간").scope = "col";
    all.forEach(x => { const th = add(hr, "th", x.name); th.scope = "col"; if (x === cur) th.dataset.on = "1"; add(th, "small", x.T.h + "거래일"); });
    const tb = add(t, "tbody"), line = (name, note, f) => { const tr = add(tb, "tr"), th = add(tr, "th", name); th.scope = "row"; if (note) add(th, "small", note);
      all.forEach(x => { if (!x.T.ok) { add(tr, "td", "–", "num"); return; } const [v, s, c] = f(x.T), td = add(tr, "td", v, "num " + (c || "")); if (s) add(td, "small", s); }); };
    line("가운데 값", "산 날의 절반이 이 위", T => [pct(T.med), "", tone(T.med)]);
    line("오른 비율", "산 날 전체", T => [per(T.ratio), T.n + "일"]);
    line("겹치지 않게 세면", "95% 구간", T => [T.apart.up + "/" + T.apart.n + "번", T.ci ? per(T.ci[0]) + "~" + per(T.ci[1]) : "표본 부족"]);
    line("나쁜 쪽 10%", "열에 하나는 더 낮음", T => [pct(T.q10), "", tone(T.q10)]);
    line("좋은 쪽 10%", "열에 하나는 더 높음", T => [pct(T.q90), "", tone(T.q90)]);
    line("도중 최대 하락", "가운데 / 가장 큰 값", T => [pct(T.dipMed), pct(T.dipWorst.dip), tone(T.dipMed)]);
    if (all.some(x => x.T.ok && x.T.base)) line(BASE + "보다 높음", BASE + " 가운데 값", T => (T.base ? [per(T.base.beat), pct(T.base.med)] : ["–", ""]));
    const few = all.filter(x => x.T.ok && !x.T.ci).map(x => x.name), no = all.filter(x => !x.T.ok).map(x => x.name);
    if (few.length) add(box, "p", few.join("·") + "은 서로 겹치지 않는 기간이 " + HDV_NMIN + "번이 안 돼 표본이 부족합니다. 비율은 한두 번의 큰 흐름에 좌우된 값입니다.", "cddw");
    if (no.length) add(box, "p", no.join("·") + "은 저장 일봉(" + T.len + "거래일)이 짧아 셀 수 없습니다.", "cddw");
    const go = add(box, "button", "비교 탭에서 관심종목 전체와 보기", "wbtn"); go.type = "button"; go.id = "chartHoldGo"; go.dataset.n = String(T.h); go.style.alignSelf = "flex-start";   // 누르면 holdcmp.js 가 같은 기간으로 연다
    add(box, "small", "저장된 날마다 그날 종가에 사서 21·63·126거래일 뒤 종가까지 들고 있었다고 놓고 센 값입니다. 하루 차이로 산 날끼리는 기간이 거의 겹쳐 서로 독립이 아닙니다. 도중 최대 하락 = 들고 있는 동안 산 가격보다 가장 낮아진 종가의 등락(산 가격 아래로 안 갔으면 0%). 95% 구간 = 겹치지 않는 기간만 센 오른 비율의 윌슨 구간. "
      + "가격: 저장된 확정 일봉 종가(분할 조정, 배당 미반영) " + T.path[0].d + " ~ " + hdvRows(b.rows).pop().d + ". 수수료·환율·세금은 넣지 않았습니다. 이 기간의 시장 흐름이 그대로 담긴 지난 기록일 뿐 앞으로 오를 확률이 아니며, 매수·매도 추천이 아닙니다.");
  }
  window.paintChartHold = paint;
  // 2026-12-28 09:31: 비교 탭 "들고 있었다면" 표 종목 이름을 누를 때 표의 보유 기간(21 | 63 | 126)을 이 칸에도 맞춘다(holdcmp.js hdcGoPre ← cmpgo.js CGO_PRE)
  window.hdvSetHold = v => { const n = v == null || v === "" ? NaN : +v; if (!HDV_HS.some(x => x[1] === n) || n === hold) return; hold = n; try { localStorage.setItem(KEY, String(hold)); } catch (e) { /* 기억만 못 함 */ } try { paint(); } catch (e) { /* 다음에 그릴 때 맞춰짐 */ } };
  // app.js 의 render() 가 부르는 paintChartMon(hilo.js 까지 감싼 것) 뒤에 이어서 그린다
  if (typeof window.paintChartMon === "function") { const prev = window.paintChartMon; window.paintChartMon = function () { try { prev(); } finally { try { paint(); } catch (e) { /* 이 칸이 실패해도 차트는 그대로 */ } } }; }
})();
