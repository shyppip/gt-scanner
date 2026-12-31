// gap.js — 차트 탭 "밤사이 갭 · 갭 메움" 칸 (2026-12-22 개발 작업).
// 저장된 확정 일봉으로 하루 등락(전일 종가 → 종가)을 두 몫으로 나눈다: 밤사이(전일 종가 → 그날 시가)와 장중(시가 → 종가). (1+밤사이)×(1+장중) = 1+하루 가 정확히 성립한다.
// 보이는 것: 마지막 거래일의 시가 갭과 그날 전일 종가까지 되돌아왔는지(갭 메움), 기간 누적 등락의 밤사이 몫·장중 몫,
//           갭 크기별(1% 이상·모든 갭) 날 수, 그날 갭을 메운 비율과 95% 윌슨 구간(하루끼리 겹치지 않는 표본, 10일 미만이면 표본 부족), 장중 평균.
// 갭 메움 = 갭 상승인 날 저가 ≤ 전일 종가, 갭 하락인 날 고가 ≥ 전일 종가(그날 일봉 고가·저가로만 판정).
// 지난 기록을 나눠 센 것일 뿐 — 다음 날 갭·메움의 확률·예측·점수·매수·매도 판단을 만들지 않는다. 커넥터는 부르지 않는다. 글자는 textContent 로만 넣는다.
// 2026-12-31 15:31(개발 작업, 후보 1 국면별 결과): "시장 장세별로 나눠 보면" 표 — 갭 메움 비율을 그날 앞 거래일 SPY 종가가 200거래일 평균 위 · 아래인지로 나눔(고정 규칙 7-8).
//   기준은 갭이 나기 전(전 거래일 종가)까지 아는 값만 씀(누출 없음). SPY 는 nextday.js 가 읽는 data/SPY.csv(NXDS.spy) · volside.js vsdMktPick, 못 읽으면 QQQ. 셈은 gpsRegime · gpsGrp.
// weekday.js 다음에 불러온다. gpsDays·gpsWilson·gpsStats 는 node 로 테스트할 수 있다.
const GPS_SPANS = [["1년", 252], ["전체", 0]], GPS_MIN = 60, GPS_BIG = 1, GPS_NMIN = 10;   // 표시용 관습값: 60거래일 미만이면 세지 않음, 큰 갭 = 절댓값 1% 이상, 칸이 10일 미만이면 구간 대신 "표본 부족"
// 확정 일봉(오래된 날이 앞, {d,o,h,l,c}) → [{d, pc, o, h, l, c, gap, intra, day, fill}] (%). fill = true/false, 갭 0 이면 null
function gpsDays(rows) {
  const R = (Array.isArray(rows) ? rows : []).filter(x => x && !x.live && typeof x.d === "string" && x.o > 0 && x.h > 0 && x.l > 0 && x.c > 0 && x.l <= x.h), out = [];
  for (let i = 1; i < R.length; i++) {
    const p = R[i - 1].c, x = R[i], gap = (x.o / p - 1) * 100;
    out.push({ d: x.d, pc: p, o: x.o, h: x.h, l: x.l, c: x.c, gap, intra: (x.c / x.o - 1) * 100, day: (x.c / p - 1) * 100, fill: gap > 0 ? x.l <= p : gap < 0 ? x.h >= p : null });
  }
  return out;
}
// 95% 윌슨 구간(비율 0~1). n = 0 이면 null
function gpsWilson(k, n, z) {
  if (!(n > 0)) return null;
  z = z || 1.96; const p = k / n, z2 = z * z, den = 1 + z2 / n, mid = (p + z2 / (2 * n)) / den, half = z * Math.sqrt(p * (1 - p) / n + z2 / (4 * n * n)) / den;
  return { lo: Math.max(0, mid - half), hi: Math.min(1, mid + half) };
}
// days = gpsDays 결과(고른 기간). 묶음마다 {n, fill, ratio, ci, intra(장중 평균 %), gap(갭 평균 %)}
function gpsStats(days, big) {
  big = big == null ? GPS_BIG : big;
  const D = Array.isArray(days) ? days : [], mean = a => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : null);
  const grp = L => { const n = L.length, k = L.filter(x => x.fill).length; return { n, fill: k, ratio: n ? k / n : null, ci: n >= GPS_NMIN ? gpsWilson(k, n) : null, intra: mean(L.map(x => x.intra)), gap: mean(L.map(x => x.gap)) }; };
  const prod = key => (D.reduce((g, x) => g * (1 + x[key] / 100), 1) - 1) * 100;
  const absS = D.map(x => Math.abs(x.gap)).sort((a, b) => a - b), m = absS.length >> 1;
  return { n: D.length, from: D.length ? D[0].d : null, to: D.length ? D[D.length - 1].d : null,
    bigUp: grp(D.filter(x => x.gap >= big)), bigDown: grp(D.filter(x => x.gap <= -big)), up: grp(D.filter(x => x.gap > 0)), down: grp(D.filter(x => x.gap < 0)),
    flat: D.filter(x => x.gap === 0).length, medAbs: absS.length ? (absS.length % 2 ? absS[m] : (absS[m - 1] + absS[m]) / 2) : null,
    night: prod("gap"), inday: prod("intra"), total: prod("day") };
}
// 묶음 하나 → {n, fill, ratio, ci(n ≥ GPS_NMIN 일 때만), intra, gap} (gpsStats 의 grp 와 같은 셈)
function gpsGrp(L) {
  const mean = a => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : null), n = L.length, k = L.filter(x => x.fill).length;
  return { n, fill: k, ratio: n ? k / n : null, ci: n >= GPS_NMIN ? gpsWilson(k, n) : null, intra: mean(L.map(x => x.intra)), gap: mean(L.map(x => x.gap)) };
}
// 장세별 갭 메움. days = gpsDays 결과, mk = 장세 기준 종목 일봉(오래된 날이 앞, {d,c}), ma = 평균 길이(기본 200)
// 갭 날 d 마다 d 보다 앞선 마지막 기준 종목 거래일 j 의 종가와 j 까지 ma 개 종가 평균을 견줌(그날 시가 전에 아는 값). j 앞 자료가 ma 개 안 되면 none.
// → {hi:{up, down, bigUp, bigDown}, lo:{…}, none(정할 수 없던 갭 날 수), n(갭 있는 날 수)}
function gpsRegime(days, mk, ma, big) {
  ma = ma || 200; big = big == null ? GPS_BIG : big;
  const M = (Array.isArray(mk) ? mk : []).filter(x => x && typeof x.d === "string" && x.c > 0), pre = [0];
  M.forEach((x, i) => pre.push(pre[i] + x.c));
  const side = d => { let lo = 0, hi = M.length - 1, j = -1; while (lo <= hi) { const m = (lo + hi) >> 1; if (M[m].d < d) { j = m; lo = m + 1; } else hi = m - 1; }
    if (j < ma - 1) return null; return M[j].c > (pre[j + 1] - pre[j + 1 - ma]) / ma ? "hi" : "lo"; };
  const G = { hi: [], lo: [] }; let none = 0, n = 0;
  (Array.isArray(days) ? days : []).forEach(x => { if (!x || !x.gap) return; n++; const s = side(x.d); if (s) G[s].push(x); else none++; });
  const pack = L => ({ up: gpsGrp(L.filter(x => x.gap > 0)), down: gpsGrp(L.filter(x => x.gap < 0)), bigUp: gpsGrp(L.filter(x => x.gap >= big)), bigDown: gpsGrp(L.filter(x => x.gap <= -big)) });
  return { hi: pack(G.hi), lo: pack(G.lo), none, n };
}
if (typeof module !== "undefined") module.exports = { gpsDays, gpsWilson, gpsStats, gpsGrp, gpsRegime, GPS_BIG, GPS_NMIN };

if (typeof document !== "undefined" && typeof window !== "undefined") (function () {
  let span = 252; try { const v = localStorage.getItem("chart-gap-n"); if (v != null && GPS_SPANS.some(x => String(x[1]) === v)) span = +v; } catch (e) { /* 기본 1년 */ }
  const pct = (v, k) => (Math.abs(v) < 0.5 * Math.pow(10, -(k == null ? 2 : k)) ? "" : v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(k == null ? 2 : k) + "%";
  const per = v => (v * 100).toFixed(0) + "%", tone = v => (v > 0 ? "up" : v < 0 ? "down" : ""), ymd = d => d.slice(2).replace(/-/g, "/");
  const usd = v => "$" + v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const add = (to, tag, text, c) => { const x = document.createElement(tag); if (c) x.className = c; if (text != null) x.textContent = text; to.appendChild(x); return x; };
  function make() {
    const st = document.createElement("style");
    st.textContent = "#chartGap{align-items:stretch}#chartGap .wbtn{align-self:flex-start}#chartGap .seg{align-self:flex-start;background:var(--bg)}#chartGap .seg button{min-height:40px}#chartGap .gpbig{font-size:15px;color:var(--ink);font-weight:500}"
      + "#chartGap .gps{display:flex;flex-direction:column;gap:6px;margin:4px 0}#chartGap .gpr{display:grid;grid-template-columns:96px minmax(0,1fr) 66px;gap:8px;align-items:center;font-size:12.5px;color:var(--soft)}#chartGap .gpr .num:last-child{text-align:right}"
      + "#chartGap .gpt{position:relative;height:12px;border-radius:4px;background:var(--bg);overflow:hidden}#chartGap .gpt::after{content:\"\";position:absolute;left:50%;top:0;bottom:0;width:1px;background:var(--muted)}"
      + "#chartGap .gpt i{position:absolute;top:0;bottom:0;border-radius:3px}#chartGap .gpt i.up{background:var(--up)}#chartGap .gpt i.down{background:var(--down)}#chartGap .gpr.all{color:var(--ink);font-weight:600}"
      + "#chartGap .gpb{display:flex;flex-direction:column;gap:2px;margin:4px 0}#chartGap .gph,#chartGap .gpk{display:grid;grid-template-columns:minmax(0,1fr) 40px 78px 62px;gap:8px;align-items:center;font-size:12.5px;color:var(--soft)}"
      + "#chartGap .gph{font-size:11.5px;color:var(--muted);padding-bottom:2px}#chartGap .gpk{padding:7px 0;border-top:1px solid var(--line)}#chartGap .gpk .num,#chartGap .gph .num{text-align:right}"
      + "#chartGap .gpk>span:first-child{color:var(--ink);font-weight:500}#chartGap .gpf{display:flex;flex-direction:column;align-items:flex-end;min-width:0}#chartGap .gpf small{font-size:11px;color:var(--muted);white-space:nowrap}";
    document.head.appendChild(st);
    const box = document.createElement("section"); box.id = "chartGap"; box.className = "cdd"; box.setAttribute("aria-label", "밤사이 갭과 갭 메움");
    box.addEventListener("click", e => { const b = e.target.closest("button[data-gpn]"); if (!b) return; span = +b.dataset.gpn; try { localStorage.setItem("chart-gap-n", String(span)); } catch (x) {}
      paint(); const f = box.querySelector('[data-gpn="' + span + '"]'); if (f) f.focus({ preventScroll: true }); });
    return box;
  }
  // 누적 몫 막대: 가운데 0, 가장 큰 절댓값을 반 칸으로
  function part(wrap, label, v, top, cls) {
    const r = add(wrap, "div", null, "gpr" + (cls ? " " + cls : "")); add(r, "span", label);
    const t = add(r, "div", null, "gpt"); t.setAttribute("aria-hidden", "true");
    const w = Math.min(50, Math.abs(v) / top * 50), bar = add(t, "i", null, tone(v)); bar.style.width = w.toFixed(1) + "%"; bar.style.left = (v < 0 ? 50 - w : 50).toFixed(1) + "%";
    add(r, "span", pct(v, 1), "num " + tone(v));
  }
  function kind(wrap, label, g) {
    const r = add(wrap, "div", null, "gpk"); add(r, "span", label); add(r, "span", String(g.n), "num");
    const f = add(r, "div", null, "gpf"); add(f, "span", g.ratio == null ? "—" : per(g.ratio), "num");
    if (g.n && !g.ci) add(f, "small", "표본 부족"); else if (g.ci) add(f, "small", per(g.ci.lo) + "~" + per(g.ci.hi), "num");
    add(r, "span", g.intra == null ? "—" : pct(g.intra), "num " + (g.intra == null ? "" : tone(g.intra)));
  }
  function paint() {
    if (typeof books === "undefined" || typeof state === "undefined") return;
    const after = ["chartMtn", "chartWkd", "chartStk", "chartDca", "chartKrw", "chartEm", "chartMv", "chartUd", "chartMon", "chartDd"].map(i => document.getElementById(i)).find(Boolean); if (!after || !after.parentNode) return;
    const box = document.getElementById("chartGap") || make(); if (after.nextElementSibling !== box) after.after(box);
    const sym = state.sym, b = sym ? books[sym] : null; if (!b || !b.rows) { box.hidden = true; return; }
    box.hidden = false; box.textContent = ""; add(box, "b", "밤사이 갭 · 갭 메움 · " + sym);
    const all = gpsDays(b.rows);
    const seg = add(box, "div", null, "seg"); seg.setAttribute("role", "group"); seg.setAttribute("aria-label", "센 기간");
    GPS_SPANS.forEach(([t, n]) => { const x = add(seg, "button", t); x.type = "button"; x.dataset.gpn = String(n); x.setAttribute("aria-pressed", String(n === span)); });
    const D = span ? all.slice(-span) : all.slice();
    if (D.length < GPS_MIN) { add(box, "p", "표본 부족: 센 거래일이 " + D.length + "일뿐입니다(" + GPS_MIN + "일 이상이어야 셉니다).", "cddw"); return; }
    const L = D[D.length - 1], S = gpsStats(D);
    const big = add(box, "p", ymd(L.d) + " 시가 갭 ", "gpbig"); add(big, "span", pct(L.gap), "num " + tone(L.gap));
    big.appendChild(document.createTextNode(" (전일 종가 " + usd(L.pc) + " → 시가 " + usd(L.o) + ")"));
    add(box, "p", L.fill == null ? "전일 종가와 같은 값으로 시작해 갭이 없었습니다." : L.fill
      ? "그날 장중에 전일 종가까지 " + (L.gap > 0 ? "내려와" : "올라와") + " 갭을 메웠습니다(" + (L.gap > 0 ? "저가 " + usd(L.l) : "고가 " + usd(L.h)) + "). 시가→종가 " + pct(L.intra) + "."
      : "그날 전일 종가까지 돌아오지 않았습니다(" + (L.gap > 0 ? "저가 " + usd(L.l) : "고가 " + usd(L.h)) + "). 시가→종가 " + pct(L.intra) + ".");
    add(box, "p", "이 기간 " + S.n + "거래일 누적 등락 " + pct(S.total, 1) + " = 밤사이(전일 종가→시가)만 이어 붙인 " + pct(S.night, 1) + " × 장중(시가→종가)만 이어 붙인 " + pct(S.inday, 1) + ". 갭 크기는 보통 ±" + S.medAbs.toFixed(2) + "%(가운데 값).");
    const top = Math.max(0.1, Math.abs(S.total), Math.abs(S.night), Math.abs(S.inday)), w1 = add(box, "div", null, "gps");
    part(w1, "밤사이 몫", S.night, top); part(w1, "장중 몫", S.inday, top); part(w1, "전체", S.total, top, "all");
    if (span && D.length < span) add(box, "p", "시세가 짧아 " + D.length + "거래일만 셌습니다.", "cddw");
    const wrap = add(box, "div", null, "gpb"), h = add(wrap, "div", null, "gph");
    add(h, "span", "갭 종류"); add(h, "span", "날 수", "num"); add(h, "span", "그날 메움 · 95% 구간", "num"); add(h, "span", "장중 평균", "num");
    kind(wrap, GPS_BIG + "% 이상 갭 상승", S.bigUp); kind(wrap, GPS_BIG + "% 이상 갭 하락", S.bigDown); kind(wrap, "모든 갭 상승", S.up); kind(wrap, "모든 갭 하락", S.down);
    const few = [S.bigUp, S.bigDown].some(g => g.n < GPS_NMIN);
    if (few) add(box, "p", GPS_BIG + "% 이상 갭이 " + GPS_NMIN + "일 미만인 칸은 구간을 내지 않았습니다(표본 부족).", "cddw");
    try { regime(box, D); } catch (e) { add(box, "p", "시장 장세별로 나눠 세다 오류가 나서 이 부분은 보이지 않습니다.", "cddw"); }
    add(box, "small", "밤사이 = 전일 정규장 종가 → 그날 시가, 장중 = 시가 → 종가, 두 몫을 곱하면 하루 등락이 됩니다. 갭 메움 = 갭 상승인 날 저가가 전일 종가 이하, 갭 하락인 날 고가가 전일 종가 이상(그날 일봉의 고가·저가로만 판정, 몇 시에 닿았는지는 모름). "
      + "95% 구간 = 메운 비율의 윌슨 신뢰구간(하루끼리 겹치지 않는 표본, " + GPS_NMIN + "일 미만이면 표본 부족). 큰 갭 기준 " + GPS_BIG + "% 는 표시용 관습값입니다" + (S.flat ? ", 시가가 전일 종가와 같은 날 " + S.flat + "일은 갭 종류에서 뺐습니다" : "") + ". "
      + "센 날 " + D[0].d + " ~ " + L.d + ", 저장된 확정 일봉(분할 조정, 배당 미반영 — 배당락일의 밤사이 몫은 배당만큼 낮게 나옴) 기준이라 받아 둔 지금 가격과 시간외 가격은 넣지 않았습니다. "
      + "지난 기록을 나눠 센 것일 뿐 다음 날 갭이나 메움의 확률이 아니며, 매수·매도 추천이 아닙니다.");
    const go = add(box, "button", "비교 탭에서 관심종목 전체와 보기", "wbtn"); go.type = "button"; go.id = "chartGapGo"; go.dataset.n = String(span);   // 누르면 gapcmp.js 가 같은 기간으로 연다(2026-12-22 08:51)
  }
  // 시장 장세별로 나눠 보면(2026-12-31 15:31). SPY 는 books 에 없어 nextday.js 가 읽는 data/SPY.csv(NXDS.spy), 다 읽으면 이 칸을 다시 그림. 못 읽으면 QQQ
  function regime(box, D) {
    let spy = null; try { if (typeof NXDS !== "undefined" && NXDS) { if (typeof nxdSpyLoad === "function") nxdSpyLoad(paint); spy = Array.isArray(NXDS.spy) ? NXDS.spy : null; } } catch (e) { spy = null; }
    const mk = typeof vsdMktPick === "function" ? vsdMktPick(books, spy) : null;
    add(box, "p", "시장 장세별로 나눠 보면", "gpbig").id = "chartGapReg";
    if (!mk) { add(box, "p", "장세 기준(SPY · QQQ) 저장 일봉을 아직 못 읽어 나눠 보지 못했습니다" + (typeof NXDS !== "undefined" && NXDS && NXDS.st === "loading" ? "(SPY 일봉 읽는 중)." : ". 페이지를 다시 열어 주세요."), "cddw"); return; }
    const R = gpsRegime(D, mk.rows, 200), wrap = add(box, "div", null, "gpb"), h = add(wrap, "div", null, "gph");
    add(h, "span", "앞 거래일 " + mk.sym + " 200일선 · 갭"); add(h, "span", "날 수", "num"); add(h, "span", "그날 메움 · 95% 구간", "num"); add(h, "span", "장중 평균", "num");
    [["hi", "위"], ["lo", "아래"]].forEach(([k, t]) => { kind(wrap, t + " · 갭 상승", R[k].up); kind(wrap, t + " · 갭 하락", R[k].down); });
    const few = ["hi", "lo"].some(k => [R[k].up, R[k].down].some(g => g.n < GPS_NMIN));
    add(box, "p", "같은 칸을 " + GPS_BIG + "% 이상 갭만으로 세면: " + [["hi", "위"], ["lo", "아래"]].map(([k, t]) => t + " 상승 " + (R[k].bigUp.ratio == null ? "—" : per(R[k].bigUp.ratio)) + "(" + R[k].bigUp.n + "일) · 하락 " + (R[k].bigDown.ratio == null ? "—" : per(R[k].bigDown.ratio)) + "(" + R[k].bigDown.n + "일)").join(" / ") + ".");
    if (few) add(box, "p", GPS_NMIN + "일 미만인 칸은 구간을 내지 않았습니다(표본 부족). 칸이 작으면 비율 차이는 우연일 수 있습니다.", "cddw");
    add(box, "small", "장세 = 갭이 난 날의 앞 거래일 " + (mk.sym === "SPY" ? "SPY(S&P 500 추종 ETF, 저장 일봉)" : "QQQ(나스닥 100 추종 ETF — SPY 저장 일봉(data/SPY.csv)을 아직 못 읽어 대신 씀)") + " 종가가 그날까지 200거래일 평균보다 위인지 · 아래인지(갭이 나기 전에 알 수 있는 값만 씀). "
      + (R.none ? "200거래일이 안 돼 정할 수 없던 갭 날 " + R.none + "일은 표에서 뺐습니다. " : "") + "위에서 고른 기간(" + D[0].d + " ~ " + D[D.length - 1].d + ")의 이 종목만 셌습니다. 지난 기록을 나눠 센 것일 뿐 예측이 아닙니다.");
  }
  window.paintChartGap = paint;
  // 2026-12-28 08:50: 비교 탭 갭 표 종목 이름을 누를 때 표의 기간(252 | 0)을 이 칸에도 맞춘다(gapcmp.js gpcGoPre ← cmpgo.js CGO_PRE)
  window.gapSetSpan = v => { const n = +v; if (!GPS_SPANS.some(x => x[1] === n) || n === span) return; span = n; try { localStorage.setItem("chart-gap-n", String(span)); } catch (e) { /* 기억만 못 함 */ } try { paint(); } catch (e) { /* 다음에 그릴 때 맞춰짐 */ } };
  // app.js 의 render() 가 부르는 paintChartMon(weekday.js 까지 감싼 것) 뒤에 이어서 그린다
  if (typeof window.paintChartMon === "function") { const prev = window.paintChartMon; window.paintChartMon = function () { try { prev(); } finally { try { paint(); } catch (e) { /* 이 칸이 실패해도 차트는 그대로 */ } } }; }
})();
