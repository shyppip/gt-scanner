// weekday.js — 차트 탭 "요일별 하루 등락" 칸 (2026-12-22 개발 작업).
// 저장된 확정 일봉 종가로 하루 등락(전일 종가 대비)을 그날의 요일(미국 거래일 날짜 기준, 월~금)로 나눠
// 요일마다 날 수·평균·가운데 값·오른 날 비율과 그 95% 윌슨 구간을 보이고, 요일을 가리지 않은 전체와 견준다.
// 하루 등락은 서로 겹치지 않는 표본이라(h = 1) 윌슨 구간을 쓸 수 있다(고정 규칙 7-5, 10개 미만이면 "표본 부족").
// 지난 기록을 나눠 센 것일 뿐 — 다음 요일의 방향·확률·예측·점수·매수·매도 판단을 만들지 않는다. 커넥터는 부르지 않는다. 글자는 textContent 로만 넣는다.
// movesize.js(mvReturns)·streak.js 다음에 불러온다. wkdDay·wkdWilson·wkdStats 는 node 로 테스트할 수 있다.
const WKD_SPANS = [["1년", 252], ["전체", 0]], WKD_MIN = 60, WKD_NMIN = 10;   // 60거래일 미만이면 세지 않음, 요일 칸이 10일 미만이면 구간 대신 "표본 부족"
const WKD_NAMES = ["", "월", "화", "수", "목", "금"];
// "YYYY-MM-DD" → 1(월) ~ 5(금), 주말·형식 오류는 0
function wkdDay(d) {
  if (typeof d !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(d)) return 0;
  const w = new Date(d + "T00:00:00Z").getUTCDay();
  return w >= 1 && w <= 5 ? w : 0;
}
// 95% 윌슨 구간(비율, 0~1). n = 0 이면 null
function wkdWilson(k, n, z) {
  if (!(n > 0)) return null;
  z = z || 1.96; const p = k / n, z2 = z * z, den = 1 + z2 / n, mid = (p + z2 / (2 * n)) / den, half = z * Math.sqrt(p * (1 - p) / n + z2 / (4 * n * n)) / den;
  return { lo: Math.max(0, mid - half), hi: Math.min(1, mid + half) };
}
const wkdMedian = a => { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
// rets = [{d, r(%)}](mvReturns 결과) → {days: [1..5 → {n, mean, med, up, down, ratio, ci}], all: {n, mean, med, up, ratio}}
// ratio = 오른 날 ÷ 그 요일 날 수(보합 0.00% 은 오르지 않은 날로 셈)
function wkdStats(rets) {
  const box = [[], [], [], [], [], []], every = [];
  (Array.isArray(rets) ? rets : []).forEach(x => { if (!x || !isFinite(x.r)) return; const w = wkdDay(x.d); if (!w) return; box[w].push(x.r); every.push(x.r); });
  const sum = a => { const n = a.length, up = a.filter(v => v > 0).length; return { n, up, down: a.filter(v => v < 0).length, mean: n ? a.reduce((s, v) => s + v, 0) / n : null, med: wkdMedian(a), ratio: n ? up / n : null, ci: n >= WKD_NMIN ? wkdWilson(up, n) : null }; };
  return { days: box.map((a, i) => (i ? sum(a) : null)), all: sum(every) };
}
// 요일 칸의 판정: 구간에 전체 비율이 들어 있으면 "same"(전체와 구분 안 됨), 아니면 "diff", 표본이 적으면 "few"
function wkdVerdict(day, all) {
  if (!day || day.n < WKD_NMIN || !day.ci || all.ratio == null) return "few";
  return all.ratio >= day.ci.lo && all.ratio <= day.ci.hi ? "same" : "diff";
}
if (typeof module !== "undefined") module.exports = { wkdDay, wkdWilson, wkdStats, wkdVerdict, wkdMedian, WKD_NMIN };

if (typeof document !== "undefined" && typeof window !== "undefined") (function () {
  let span = 252; try { const v = localStorage.getItem("chart-wkd-n"); if (v != null && WKD_SPANS.some(x => String(x[1]) === v)) span = +v; } catch (e) { /* 기본 1년 */ }
  const pct = (v, k) => (Math.abs(v) < 0.5 * Math.pow(10, -(k || 2)) ? "" : v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(k || 2) + "%";
  const per = v => (v * 100).toFixed(0) + "%", tone = v => (v > 0 ? "up" : v < 0 ? "down" : "");
  const add = (to, tag, text, c) => { const x = document.createElement(tag); if (c) x.className = c; if (text != null) x.textContent = text; to.appendChild(x); return x; };
  function make() {
    const st = document.createElement("style");
    st.textContent = "#chartWkd{align-items:stretch}#chartWkd .wbtn{align-self:flex-start}#chartWkd .seg{align-self:flex-start;background:var(--bg)}#chartWkd .seg button{min-height:40px}"
      + "#chartWkd .wkb{display:flex;flex-direction:column;gap:2px;margin:4px 0}#chartWkd .wkh,#chartWkd .wkr{display:grid;grid-template-columns:26px minmax(0,1fr) 86px 40px;gap:8px;align-items:center;font-size:12.5px;color:var(--soft)}"
      + "#chartWkd .wkh{font-size:11.5px;color:var(--muted);padding-bottom:2px}#chartWkd .wkr{padding:6px 0;border-top:1px solid var(--line)}#chartWkd .wkr .num,#chartWkd .wkh .num{text-align:right}"
      + "#chartWkd .wkd{font-weight:600;color:var(--ink)}#chartWkd .wkm{display:flex;flex-direction:column;gap:3px;min-width:0}"
      + "#chartWkd .wkt{position:relative;height:12px;border-radius:4px;background:var(--bg);overflow:hidden}#chartWkd .wkt::after{content:\"\";position:absolute;left:50%;top:0;bottom:0;width:1px;background:var(--muted)}"
      + "#chartWkd .wkt i{position:absolute;top:0;bottom:0;border-radius:3px}#chartWkd .wkt i.up{background:var(--up)}#chartWkd .wkt i.down{background:var(--down)}"
      + "#chartWkd .wkm small{font-size:11.5px;color:var(--muted);line-height:1.35}#chartWkd .wkm small span{white-space:nowrap}#chartWkd .wkr .wkm small{text-align:left}#chartWkd .wkp{display:flex;flex-direction:column;align-items:flex-end;min-width:0}"
      + "#chartWkd .wkp small{font-size:11px;color:var(--muted);white-space:nowrap}#chartWkd .wkp small.diff{color:var(--ma5)}#chartWkd .wkr.all{color:var(--ink);font-weight:500}";
    document.head.appendChild(st);
    const box = document.createElement("section"); box.id = "chartWkd"; box.className = "cdd"; box.setAttribute("aria-label", "요일별 하루 등락");
    box.addEventListener("click", e => { const b = e.target.closest("button[data-wkn]"); if (!b) return; span = +b.dataset.wkn; try { localStorage.setItem("chart-wkd-n", String(span)); } catch (x) {}
      paint(); const f = box.querySelector('[data-wkn="' + span + '"]'); if (f) f.focus({ preventScroll: true }); });
    return box;
  }
  function row(wrap, label, s, top, verdict, cls) {
    const r = add(wrap, "div", null, "wkr" + (cls ? " " + cls : ""));
    add(r, "span", label, "wkd");
    const m = add(r, "div", null, "wkm"), t = add(m, "div", null, "wkt"); t.setAttribute("aria-hidden", "true");
    if (s.mean != null) { const w = Math.min(50, Math.abs(s.mean) / top * 50), bar = add(t, "i", null, tone(s.mean)); bar.style.width = w.toFixed(1) + "%"; bar.style.left = (s.mean < 0 ? 50 - w : 50).toFixed(1) + "%"; }
    const sm = add(m, "small", s.mean == null ? "자료 없음" : null, "num");   // 좁은 화면에서는 "평균"과 "가운데"가 두 줄로 나뉜다(잘리지 않게)
    if (s.mean != null) { add(sm, "span", "평균 " + pct(s.mean)); sm.appendChild(document.createTextNode(" · ")); add(sm, "span", "가운데 " + pct(s.med)); }
    const p = add(r, "div", null, "wkp");
    add(p, "span", s.ratio == null ? "—" : per(s.ratio), "num");
    if (verdict === "few") add(p, "small", "표본 부족");
    else if (s.ci) add(p, "small", per(s.ci.lo) + "~" + per(s.ci.hi), verdict === "diff" ? "num diff" : "num");
    add(r, "span", String(s.n), "num");
  }
  function paint() {
    if (typeof books === "undefined" || typeof state === "undefined") return;
    const after = ["chartStk", "chartDca", "chartKrw", "chartEm", "chartMv", "chartUd", "chartMon", "chartDd"].map(i => document.getElementById(i)).find(Boolean); if (!after || !after.parentNode) return;
    const box = document.getElementById("chartWkd") || make(); if (after.nextElementSibling !== box) after.after(box);
    const sym = state.sym, b = sym ? books[sym] : null; if (!b || !b.rows || typeof mvReturns !== "function") { box.hidden = true; return; }
    box.hidden = false; box.textContent = ""; add(box, "b", "요일별 하루 등락 · " + sym);
    const all = mvReturns(b.rows);
    const seg = add(box, "div", null, "seg"); seg.setAttribute("role", "group"); seg.setAttribute("aria-label", "센 기간");
    WKD_SPANS.forEach(([t, n]) => { const x = add(seg, "button", t); x.type = "button"; x.dataset.wkn = String(n); x.setAttribute("aria-pressed", String(n === span)); });
    const R = span ? all.slice(-span) : all.slice();
    if (R.length < WKD_MIN) { add(box, "p", "표본 부족: 센 거래일이 " + R.length + "일뿐입니다(" + WKD_MIN + "일 이상이어야 셉니다).", "cddw"); return; }
    const S = wkdStats(R), A = S.all, D = [1, 2, 3, 4, 5].map(i => ({ i, s: S.days[i], v: wkdVerdict(S.days[i], A) }));
    const diff = D.filter(x => x.v === "diff"), few = D.filter(x => x.v === "few");
    add(box, "p", "요일을 가리지 않으면 " + A.n + "거래일 중 " + A.up + "일(" + per(A.ratio) + ") 올랐고, 하루 평균 " + pct(A.mean) + "입니다.");
    add(box, "p", diff.length
      ? "오른 날 비율의 95% 구간에 전체 비율(" + per(A.ratio) + ")이 들어가지 않는 요일: " + diff.map(x => WKD_NAMES[x.i] + "요일 " + per(x.s.ratio)).join(" · ") + ". 다섯 요일을 한꺼번에 보면 우연히 하나쯤은 이렇게 보일 수 있어, 이것만으로 요일 효과라고 하기 어렵습니다."
      : "다섯 요일 모두 오른 날 비율의 95% 구간에 전체 비율(" + per(A.ratio) + ")이 들어 있어, 요일에 따른 차이를 이 기록으로는 구분할 수 없습니다.", diff.length ? "cddw" : "cddq");
    if (few.length) add(box, "p", few.map(x => WKD_NAMES[x.i]).join("·") + "요일은 " + WKD_NMIN + "일 미만이라 구간을 내지 않았습니다(표본 부족).", "cddw");
    if (span && R.length < span) add(box, "p", "시세가 짧아 " + R.length + "거래일만 셌습니다.", "cddw");
    const wrap = add(box, "div", null, "wkb"), top = Math.max(0.01, ...D.map(x => (x.s.mean == null ? 0 : Math.abs(x.s.mean))), Math.abs(A.mean || 0)), h = add(wrap, "div", null, "wkh");
    add(h, "span", "요일"); add(h, "span", "하루 평균 (가운데 0)"); add(h, "span", "오른 날 · 95% 구간", "num"); add(h, "span", "날 수", "num");
    D.forEach(x => row(wrap, WKD_NAMES[x.i], x.s, top, x.v));
    row(wrap, "전체", A, top, A.n >= WKD_NMIN ? "all" : "few", "all");
    add(box, "small", "하루 = 전일 종가 대비 그날 종가(정규장 종가끼리), 요일 = 그 거래일의 미국 날짜. 월요일은 금요일 종가부터 주말을 지나 월요일 종가까지, 휴장 다음 날은 휴장일까지 넣어 셉니다. "
      + "오른 날 = 0.00% 보다 오른 날(보합은 오르지 않은 날로 셈). 95% 구간 = 오른 날 비율의 윌슨 신뢰구간(하루끼리 겹치지 않는 표본, " + WKD_NMIN + "일 미만이면 표본 부족). 노란 구간 = 전체 비율이 구간 밖. "
      + "센 날 " + R[0].d + " ~ " + R[R.length - 1].d + ", 저장된 확정 일봉 종가(분할 조정, 배당 미반영) 기준이라 받아 둔 지금 가격은 넣지 않았습니다. "
      + "지난 기록을 요일로 나눠 센 것일 뿐 다음 요일의 방향이나 확률이 아니며, 매수·매도 추천이 아닙니다.");
    const go = add(box, "button", "비교 탭에서 관심종목 전체와 보기", "wbtn"); go.type = "button"; go.id = "chartWkdGo"; go.dataset.n = String(span);   // 누르면 wkdcmp.js 가 같은 기간으로 연다(2026-12-22 08:12)
  }
  window.paintChartWkd = paint;
  // 2026-12-28 09:11 개발 작업: 비교 탭 표 종목 이름을 누를 때 표의 기간을 이 칸에도 맞춘다(cmpgo.js CGO_PRE → wkdcmp.js wkcGoPre). 같은 값이면 아무것도 안 함
  window.wkdSetSpan = v => { const n = +v; if (v == null || v === "" || !WKD_SPANS.some(x => x[1] === n) || n === span) return; span = n; try { localStorage.setItem("chart-wkd-n", String(span)); } catch (e) { /* 기억만 못 함 */ } try { paint(); } catch (e) { /* 다음에 그릴 때 맞춰짐 */ } };
  // app.js 의 render() 가 부르는 paintChartMon(streak.js 까지 감싼 것) 뒤에 이어서 그린다
  if (typeof window.paintChartMon === "function") { const prev = window.paintChartMon; window.paintChartMon = function () { try { prev(); } finally { try { paint(); } catch (e) { /* 이 칸이 실패해도 차트는 그대로 */ } } }; }
})();
