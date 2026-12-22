// mav.js — 차트 탭 "이동평균선과의 거리" 칸 (2026-12-22 개발 작업).
// 저장된 확정 일봉 종가로 20일·50일·200일 단순 이동평균(그날까지 n거래일 종가 평균)을 계산하고,
// 마지막 종가가 각 선보다 몇 % 위·아래인지, 같은 쪽에 며칠째 있는지, 선이 최근 20거래일 동안 오르내린 폭,
// 고른 기간 중 선 위에 있던 날의 비율, 지금보다 더 멀리 떨어져 있던 날이 며칠이었는지, 50일선과 200일선이 마지막으로 엇갈린 날을 보인다.
// 지난 기록을 재고 센 것일 뿐 — 선을 넘는 것을 신호로 쓰지 않고, 방향·확률·예측·점수·매수·매도 판단을 만들지 않는다. 커넥터는 부르지 않는다. 글자는 textContent 로만 넣는다.
// gap.js 다음에 불러온다. mavSma·mavLine·mavCross 는 node 로 테스트할 수 있다.
const MAV_LINES = [20, 50, 200], MAV_SPANS = [["1년", 252], ["전체", 0]], MAV_SLOPE = 20;   // 표시용 관습값: 흔히 쓰는 세 선, 기울기는 20거래일 전 선 값과 견줌
// 값 배열의 n개 단순 평균(그날 포함). 앞의 n−1개는 null
function mavSma(values, n) {
  const out = new Array(values.length).fill(null); let s = 0;
  for (let i = 0; i < values.length; i++) { s += values[i]; if (i >= n) s -= values[i - n]; if (i >= n - 1) out[i] = s / n; }
  return out;
}
const mavRows = rows => (Array.isArray(rows) ? rows : []).filter(x => x && !x.live && typeof x.d === "string" && isFinite(x.c) && x.c > 0);
// 확정 일봉(오래된 날이 앞) → 선 하나의 요약. span = 비율·순위를 셀 최근 거래일 수(0 = 선이 있는 날 전부)
// {n, ready, have, ma, dist(%), side(1 위 / −1 아래 / 0 같음), run(같은 쪽 며칠째), runFrom, runCut(선이 처음 생긴 날까지 이어짐),
//  slope(최근 20거래일 선 변화 %), days(센 날), above(위에 있던 날), further(지금보다 같은 쪽으로 더 멀었던 날), top·low({d, v} 가장 멀리 위·아래)}
function mavLine(rows, n, span) {
  const R = mavRows(rows), C = R.map(x => x.c), M = mavSma(C, n), L = R.length - 1;
  if (L < 0 || M[L] == null) return { n, ready: false, have: R.length };
  const dist = i => (C[i] / M[i] - 1) * 100, sideOf = i => (C[i] > M[i] ? 1 : C[i] < M[i] ? -1 : 0), side = sideOf(L), d = dist(L);
  let k = L; while (k - 1 >= 0 && M[k - 1] != null && sideOf(k - 1) === side) k--;
  const first = M.findIndex(v => v != null), from = span ? Math.max(first, R.length - span) : first;
  let above = 0, further = 0, top = null, low = null;
  for (let i = from; i <= L; i++) {
    const v = dist(i); if (v > 0) above++;
    if (i < L && ((side > 0 && v > d) || (side < 0 && v < d))) further++;
    if (!top || v >= top.v) top = { d: R[i].d, v }; if (!low || v <= low.v) low = { d: R[i].d, v };
  }
  return { n, ready: true, have: R.length, ma: M[L], close: C[L], date: R[L].d, dist: d, side, run: L - k + 1, runFrom: R[k].d, runCut: k === first,
    slope: L - MAV_SLOPE >= 0 && M[L - MAV_SLOPE] != null ? (M[L] / M[L - MAV_SLOPE] - 1) * 100 : null,
    days: L - from + 1, above, further, top, low, from: R[from].d };
}
// 짧은 선(a)과 긴 선(b)이 엇갈린 날. {ready, gap(짧은 선이 긴 선보다 %), side, crosses: [{d, dir: 1 위로 / −1 아래로}], last, since(마지막으로 엇갈린 뒤 거래일 수), first(두 선이 다 있는 첫날)}
function mavCross(rows, a, b) {
  const R = mavRows(rows), C = R.map(x => x.c), A = mavSma(C, a), B = mavSma(C, b), L = R.length - 1;
  if (L < 0 || A[L] == null || B[L] == null) return { ready: false };
  const sg = i => (A[i] > B[i] ? 1 : A[i] < B[i] ? -1 : 0), first = B.findIndex(v => v != null), crosses = [];
  let prev = sg(first), lastI = null;
  for (let i = first + 1; i <= L; i++) { const s = sg(i); if (!s) continue; if (prev && s !== prev) { crosses.push({ d: R[i].d, dir: s }); lastI = i; } prev = s; }   // 두 선이 같은 값인 날은 건너뛰고 그 앞뒤 쪽을 견준다
  return { ready: true, gap: (A[L] / B[L] - 1) * 100, side: sg(L), crosses, last: crosses.length ? crosses[crosses.length - 1] : null, since: lastI == null ? null : L - lastI, first: R[first].d, to: R[L].d };
}
if (typeof module !== "undefined") module.exports = { mavSma, mavLine, mavCross, MAV_LINES, MAV_SLOPE };

if (typeof document !== "undefined" && typeof window !== "undefined") (function () {
  let span = 252; try { const v = localStorage.getItem("chart-mav-n"); if (v != null && MAV_SPANS.some(x => String(x[1]) === v)) span = +v; } catch (e) { /* 기본 1년 */ }
  const pct = (v, k) => (Math.abs(v) < 0.5 * Math.pow(10, -(k == null ? 1 : k)) ? "" : v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(k == null ? 1 : k) + "%";
  const tone = v => (v > 0 ? "up" : v < 0 ? "down" : ""), ymd = d => d.slice(2).replace(/-/g, "/"), per = (k, n) => (n ? Math.round(k / n * 100) : 0) + "%";
  const usd = v => "$" + v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const add = (to, tag, text, c) => { const x = document.createElement(tag); if (c) x.className = c; if (text != null) x.textContent = text; to.appendChild(x); return x; };
  function make() {
    const st = document.createElement("style");
    st.textContent = "#chartMav{align-items:stretch}#chartMav .wbtn{align-self:flex-start}#chartMav .seg{align-self:flex-start;background:var(--bg)}#chartMav .seg button{min-height:40px}#chartMav .mvbig{font-size:15px;color:var(--ink);font-weight:500}"
      + "#chartMav .mvb{display:flex;flex-direction:column;gap:2px;margin:4px 0}#chartMav .mvh,#chartMav .mvr{display:grid;grid-template-columns:50px minmax(0,1fr) 74px;gap:8px;align-items:center;font-size:12.5px;color:var(--soft)}"
      + "#chartMav .mvh{font-size:11.5px;color:var(--muted);padding-bottom:2px}#chartMav .mvr{padding:7px 0;border-top:1px solid var(--line);align-items:start}#chartMav .mvh .num,#chartMav .mvr>.num{text-align:right}"
      + "#chartMav .mvr>span:first-child{color:var(--ink);font-weight:600;padding-top:1px}#chartMav .mvm{display:flex;flex-direction:column;gap:3px;min-width:0}"
      + "#chartMav .mvt{position:relative;height:12px;border-radius:4px;background:var(--bg);overflow:hidden}#chartMav .mvt::after{content:\"\";position:absolute;left:50%;top:0;bottom:0;width:1px;background:var(--muted)}"
      + "#chartMav .mvt i{position:absolute;top:0;bottom:0;border-radius:3px}#chartMav .mvt i.up{background:var(--up)}#chartMav .mvt i.down{background:var(--down)}"
      + "#chartMav .mvm small{font-size:11.5px;color:var(--muted);line-height:1.4}#chartMav .mvm small span{white-space:nowrap}#chartMav .mvp{display:flex;flex-direction:column;align-items:flex-end;min-width:0}"
      + "#chartMav .mvp>span{font-weight:600}#chartMav .mvp small{font-size:11px;color:var(--muted);white-space:nowrap}#chartMav .mvr.wait>span:nth-child(2){grid-column:2/-1;color:var(--muted)}";
    document.head.appendChild(st);
    const box = document.createElement("section"); box.id = "chartMav"; box.className = "cdd"; box.setAttribute("aria-label", "이동평균선과의 거리");
    box.addEventListener("click", e => { const b = e.target.closest("button[data-mvn]"); if (!b) return; span = +b.dataset.mvn; try { localStorage.setItem("chart-mav-n", String(span)); } catch (x) {}
      paint(); const f = box.querySelector('[data-mvn="' + span + '"]'); if (f) f.focus({ preventScroll: true }); });
    return box;
  }
  function row(wrap, x, top) {
    const r = add(wrap, "div", null, "mvr" + (x.ready ? "" : " wait")); add(r, "span", x.n + "일선");
    if (!x.ready) { add(r, "span", "저장 일봉이 " + x.have + "일뿐이라 아직 없음(" + x.n + "일 이상 쌓이면 표시)"); return; }
    const m = add(r, "div", null, "mvm"), t = add(m, "div", null, "mvt"); t.setAttribute("aria-hidden", "true");
    const w = Math.min(50, Math.abs(x.dist) / top * 50), bar = add(t, "i", null, tone(x.dist)); bar.style.width = w.toFixed(1) + "%"; bar.style.left = (x.dist < 0 ? 50 - w : 50).toFixed(1) + "%";
    const sm = add(m, "small");
    add(sm, "span", "선 " + usd(x.ma)); sm.appendChild(document.createTextNode(" · "));
    add(sm, "span", x.side ? (x.side > 0 ? "위로 " : "아래로 ") + (x.runCut ? x.run + "일 이상" : x.run + "일째") + "(" + ymd(x.runFrom) + "부터)" : "선과 같은 값");
    if (x.slope != null) { sm.appendChild(document.createTextNode(" · ")); add(sm, "span", "선 20일 변화 " + pct(x.slope)); }
    if (x.side) { sm.appendChild(document.createTextNode(" · ")); add(sm, "span", (x.side > 0 ? "더 멀리 위였던 날 " : "더 멀리 아래였던 날 ") + x.further + "일 / " + x.days + "일"); }
    const p = add(r, "div", null, "mvp"); add(p, "span", pct(x.dist), "num " + tone(x.dist)); add(p, "small", "위에 " + per(x.above, x.days), "num");
  }
  function paint() {
    if (typeof books === "undefined" || typeof state === "undefined") return;
    const after = ["chartGap", "chartWkd", "chartStk", "chartDca", "chartKrw", "chartEm", "chartMv", "chartUd", "chartMon", "chartDd"].map(i => document.getElementById(i)).find(Boolean); if (!after || !after.parentNode) return;
    const box = document.getElementById("chartMav") || make(); if (after.nextElementSibling !== box) after.after(box);
    const sym = state.sym, b = sym ? books[sym] : null; if (!b || !b.rows) { box.hidden = true; return; }
    box.hidden = false; box.textContent = ""; add(box, "b", "이동평균선과의 거리 · " + sym);
    const L = MAV_LINES.map(n => mavLine(b.rows, n, span)), ok = L.filter(x => x.ready);
    if (!ok.length) { add(box, "p", "저장 일봉이 " + L[0].have + "일뿐이라 " + MAV_LINES[0] + "일선도 아직 계산할 수 없습니다.", "cddw"); return; }
    const seg = add(box, "div", null, "seg"); seg.setAttribute("role", "group"); seg.setAttribute("aria-label", "센 기간");
    MAV_SPANS.forEach(([t, n]) => { const x = add(seg, "button", t); x.type = "button"; x.dataset.mvn = String(n); x.setAttribute("aria-pressed", String(n === span)); });
    const z = ok[ok.length - 1], big = add(box, "p", ymd(z.date) + " 종가 " + usd(z.close) + " — " + z.n + "일선보다 ", "mvbig");
    add(big, "span", pct(z.dist), "num " + tone(z.dist));
    const ups = ok.filter(x => x.side > 0).map(x => x.n + "일"), downs = ok.filter(x => x.side < 0).map(x => x.n + "일");
    add(box, "p", (ups.length ? ups.join("·") + "선 위" : "") + (ups.length && downs.length ? ", " : "") + (downs.length ? downs.join("·") + "선 아래" : "") + "에 있습니다." + (ok.length < L.length ? " (" + L.filter(x => !x.ready).map(x => x.n + "일선").join("·") + "은 시세가 짧아 아직 없음)" : ""));
    const top = Math.max(0.5, ...ok.map(x => Math.abs(x.dist))), wrap = add(box, "div", null, "mvb"), h = add(wrap, "div", null, "mvh");
    add(h, "span", "선"); add(h, "span", "거리 (가운데 = 선)"); add(h, "span", "지금 거리", "num");
    L.forEach(x => row(wrap, x, top));
    const X = mavCross(b.rows, 50, 200);
    if (X.ready) {
      const inSpan = span ? X.crosses.filter(c => c.d >= ok[0].from) : X.crosses;
      add(box, "p", "50일선이 200일선보다 " + pct(X.gap) + (X.side > 0 ? " 위" : X.side < 0 ? " 아래" : "") + ". "
        + (X.last ? "마지막으로 엇갈린 날은 " + ymd(X.last.d) + "(50일선이 " + (X.last.dir > 0 ? "위로" : "아래로") + " 넘음, " + (X.since ? "그 뒤 " + X.since + "거래일" : "마지막 거래일") + ")" + (span ? ", 센 기간 안에 엇갈린 횟수 " + inSpan.length + "번." : ", 두 선이 다 있는 " + ymd(X.first) + " 이후 " + X.crosses.length + "번.")
          : "두 선이 다 있는 " + ymd(X.first) + " 이후 엇갈린 적이 없습니다."), "cddq");
    }
    if (span && ok.some(x => x.days < span)) add(box, "p", "선이 생긴 뒤 날이 " + span + "거래일보다 짧은 선은 있는 날만 셌습니다(" + ok.filter(x => x.days < span).map(x => x.n + "일선 " + x.days + "일").join(", ") + ").", "cddw");
    add(box, "small", "N일선 = 그날까지 N거래일 종가의 단순 평균(차트의 5일선·20일선과 같은 방식). 거리 = 마지막 종가 ÷ 선 − 1. 며칠째 = 종가가 선의 같은 쪽에 이어서 있었던 거래일 수(\"이상\"은 선이 처음 생긴 날까지 이어짐). "
      + "선 20일 변화 = 지금 선 값 ÷ 20거래일 전 선 값 − 1. 위에 있던 날·더 멀리 있던 날 = 고른 기간(1년 = 최근 252거래일, 선이 있는 날만) 중 종가가 선 위였던 날 비율과, 지금보다 같은 쪽으로 더 멀리 떨어져 있던 날 수. "
      + "50일선이 200일선을 위로 넘는 것을 흔히 골든크로스, 아래로 넘는 것을 데드크로스라고 부르지만 여기서는 날짜만 적고 신호로 쓰지 않습니다. "
      + "저장된 확정 일봉 종가(분할 조정, 배당 미반영) " + mavRows(b.rows)[0].d + " ~ " + z.date + " 기준이라 받아 둔 지금 가격은 넣지 않았습니다. 지난 기록을 잰 것일 뿐 앞으로의 방향이나 확률이 아니며, 매수·매도 추천이 아닙니다.");
    const go = add(box, "button", "비교 탭에서 관심종목 전체와 보기", "wbtn"); go.type = "button"; go.id = "chartMavGo";   // 누르면 mavcmp.js 가 연다(2026-12-22 09:31)
  }
  window.paintChartMav = paint;
  // app.js 의 render() 가 부르는 paintChartMon(gap.js 까지 감싼 것) 뒤에 이어서 그린다
  if (typeof window.paintChartMon === "function") { const prev = window.paintChartMon; window.paintChartMon = function () { try { prev(); } finally { try { paint(); } catch (e) { /* 이 칸이 실패해도 차트는 그대로 */ } } }; }
})();
