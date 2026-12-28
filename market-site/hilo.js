// hilo.js — 차트 탭 "신고가 · 신저가 뒤 움직임" 칸 (2026-12-22 11:31 개발 작업).
// 종가가 직전 N거래일(그날 뺌)의 가장 높은 종가보다 높았던 날 = 신고가, 가장 낮은 종가보다 낮았던 날 = 신저가로 세고,
// 그날 종가에서 1·5·20거래일 뒤 종가까지 몇 % 움직였는지를, 같은 기간 "모든 날"에서 같은 거래일 수 뒤의 움직임과 나란히 견준다.
// 지금 종가가 N거래일 최고·최저 종가에서 얼마나 떨어져 있는지, 마지막 신고가·신저가가 며칠 전이었는지도 보인다.
// 그날 판정에는 그날까지의 종가만 쓴다(뒷날 자료를 쓰지 않음). 지난 기록을 센 것일 뿐 — 신호·확률·예측·점수·매수·매도 판단을 만들지 않는다.
// 계산 보조는 volspike.js 의 vspFwd·vspApart·vspWilson·vspSum 을 그대로 쓴다(volspike.js 다음에 불러온다). 커넥터는 부르지 않는다. 글자는 textContent 로만 넣는다.
const HIL_LOOKS = [["3개월", 63], ["1년", 252]], HIL_HS = [1, 5, 20], HIL_NMIN = 10, HIL_LIST = 6;   // 3개월 = 63거래일, 1년 = 252거래일(관습값)
const hilRows = rows => (Array.isArray(rows) ? rows : []).filter(x => x && !x.live && typeof x.d === "string" && isFinite(x.c) && x.c > 0);
// 확정 일봉(오래된 날이 앞) → 신고가·신저가 날 [{i, d, k: 1(신고가)|−1(신저가), c, prev(직전 N일 최고 또는 최저 종가)}]. 직전 N일이 다 모이기 전 날은 세지 않는다
function hilDays(R, n) {
  const out = [];
  for (let i = n; i < R.length; i++) {
    let hi = -Infinity, lo = Infinity;
    for (let k = i - n; k < i; k++) { if (R[k].c > hi) hi = R[k].c; if (R[k].c < lo) lo = R[k].c; }
    if (R[i].c > hi) out.push({ i, d: R[i].d, k: 1, c: R[i].c, prev: hi });
    else if (R[i].c < lo) out.push({ i, d: R[i].d, k: -1, c: R[i].c, prev: lo });
  }
  return out;
}
// 마지막 날 기준 지금 위치: 마지막 종가가 직전 N일(그날 포함) 최고·최저 종가에서 몇 % 떨어졌는지
function hilNow(R, n) {
  const L = R.length - 1; if (L < n) return null;
  let hi = -Infinity, lo = Infinity, hiI = L, loI = L;
  for (let k = L - n + 1; k <= L; k++) { if (R[k].c >= hi) { hi = R[k].c; hiI = k; } if (R[k].c <= lo) { lo = R[k].c; loI = k; } }
  return { c: R[L].c, hi, lo, hiD: R[hiI].d, loD: R[loI].d, fromHi: (R[L].c / hi - 1) * 100, fromLo: (R[L].c / lo - 1) * 100 };
}
// 신고가·신저가·모든 날 표 한 벌
function hilTable(rows, n) {
  const H = typeof vspFwd === "function" ? { vspFwd, vspApart, vspWilson, vspSum } : require("./volspike.js");
  const R = hilRows(rows), D = hilDays(R, n), all = []; for (let i = n; i < R.length; i++) all.push(i);
  const part = idx => HIL_HS.map(h => { const sp = H.vspSum(H.vspFwd(R, idx, h)), ap = H.vspApart(idx.filter(i => i + h < R.length), h), as = H.vspSum(H.vspFwd(R, ap, h));
    return { h, sp, apart: as, ci: as.n >= HIL_NMIN ? H.vspWilson(as.up, as.n) : null, wait: idx.filter(i => i + h >= R.length).length }; });
  return { R, n, days: D, total: Math.max(0, R.length - n), now: hilNow(R, n),
    hi: part(D.filter(x => x.k > 0).map(x => x.i)), lo: part(D.filter(x => x.k < 0).map(x => x.i)), base: part(all) };
}
if (typeof module !== "undefined") module.exports = { hilRows, hilDays, hilNow, hilTable, HIL_HS };

if (typeof document !== "undefined" && typeof window !== "undefined") (function () {
  let look = 252;
  try { const v = localStorage.getItem("chart-hil-n"); if (v != null && HIL_LOOKS.some(x => String(x[1]) === v)) look = +v; } catch (e) { /* 기본 1년 */ }
  const pct = (v, k) => (v == null ? "–" : (Math.abs(v) < 0.5 * Math.pow(10, -(k == null ? 1 : k)) ? "" : v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(k == null ? 1 : k) + "%");
  const tone = v => (v > 0 ? "up" : v < 0 ? "down" : ""), ymd = d => d.slice(2).replace(/-/g, "/"), per = r => (r == null ? "–" : Math.round(r * 100) + "%");
  const add = (to, tag, text, c) => { const x = document.createElement(tag); if (c) x.className = c; if (text != null) x.textContent = text; to.appendChild(x); return x; };
  function make() {
    const st = document.createElement("style"), B = "#chartHil";
    st.textContent = B + "{align-items:stretch}" + B + " .seg{align-self:flex-start;background:var(--bg);flex-wrap:wrap}" + B + " .seg button{min-height:40px}" + B + " .hlbig{font-size:15px;color:var(--ink);font-weight:500;margin:0}"
      + B + " table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:12.5px;margin:4px 0}" + B + " th," + B + " td{padding:7px 2px;text-align:right;border-bottom:1px solid var(--line);font-weight:500;vertical-align:top}"
      + B + " thead th{font-size:11.5px;color:var(--soft);font-weight:500}" + B + " th:first-child{text-align:left;width:19%}" + B + " td small," + B + " th small{display:block;font-family:var(--body);font-size:10.5px;font-weight:400;color:var(--muted);line-height:1.35}"
      + B + " table.hlrec th:first-child{width:27%}" + B + " td.hlm{font-weight:600}" + B + " .hlbar{position:relative;height:6px;border-radius:3px;background:var(--bg);margin:2px 0 0;width:100%}" + B + " .hlbar i{position:absolute;top:-3px;width:12px;height:12px;margin-left:-6px;border-radius:50%;background:var(--ink)}"
      + B + " .hlends{display:flex;justify-content:space-between;width:100%;font-size:11px;color:var(--muted)}"
      + B + " details summary{min-height:40px;display:flex;align-items:center;cursor:pointer;color:var(--soft)}" + B + " details summary::before{content:\"▸\";margin-right:6px}" + B + " details[open] summary::before{content:\"▾\"}";
    document.head.appendChild(st);
    const box = document.createElement("section"); box.id = "chartHil"; box.className = "cdd"; box.setAttribute("aria-label", "신고가 · 신저가 뒤 움직임");
    box.addEventListener("click", e => {
      const b = e.target.closest("button[data-hln]"); if (!b) return;
      look = +b.dataset.hln; try { localStorage.setItem("chart-hil-n", String(look)); } catch (x) {}
      paint(); const f = box.querySelector('[data-hln="' + look + '"]'); if (f) f.focus({ preventScroll: true });
    });
    return box;
  }
  function paint() {
    if (typeof books === "undefined" || typeof state === "undefined") return;
    const after = ["chartVsp", "chartMav", "chartGap", "chartWkd", "chartStk", "chartDca", "chartKrw", "chartEm", "chartMv", "chartUd", "chartMon", "chartDd"].map(i => document.getElementById(i)).find(Boolean); if (!after || !after.parentNode) return;
    const box = document.getElementById("chartHil") || make(); if (after.nextElementSibling !== box) after.after(box);
    const sym = state.sym, b = sym ? books[sym] : null; if (!b || !b.rows) { box.hidden = true; return; }
    box.hidden = false; box.textContent = ""; add(box, "b", "신고가 · 신저가 뒤 움직임 · " + sym);
    const g = add(box, "div", null, "seg"); g.setAttribute("role", "group"); g.setAttribute("aria-label", "견줄 기간");
    HIL_LOOKS.forEach(([t, v]) => { const x = add(g, "button", t + " 최고·최저"); x.type = "button"; x.dataset.hln = String(v); x.setAttribute("aria-pressed", String(v === look)); });
    const T = hilTable(b.rows, look), R = T.R, lab = HIL_LOOKS.find(x => x[1] === look)[0];
    if (R.length <= look + 1) { add(box, "p", "저장 일봉이 " + R.length + "거래일뿐이라 직전 " + look + "거래일(" + lab + ") 최고·최저 종가를 아직 셀 수 없습니다. 더 짧은 기간을 골라 보세요.", "cddw"); return; }
    const N = T.now, L = R.length - 1;
    add(box, "p", ymd(R[L].d) + " 종가 $" + N.c.toFixed(2) + " · " + lab + " 최고 종가 대비 " + pct(N.fromHi) + " · 최저 종가 대비 " + pct(N.fromLo), "hlbig num");
    const span = N.hi - N.lo, pos = span > 0 ? (N.c - N.lo) / span : 1, bar = add(box, "div", null, "hlbar"); bar.setAttribute("aria-hidden", "true"); add(bar, "i").style.left = (pos * 100).toFixed(1) + "%";
    const ends = add(box, "div", null, "hlends num"); add(ends, "span", "최저 $" + N.lo.toFixed(2) + " (" + ymd(N.loD) + ")"); add(ends, "span", "최고 $" + N.hi.toFixed(2) + " (" + ymd(N.hiD) + ")");
    const D = T.days, lastHi = D.filter(x => x.k > 0).pop(), lastLo = D.filter(x => x.k < 0).pop();
    const ago = x => (x ? (L - x.i ? ymd(x.d) + "(" + (L - x.i) + "거래일 전)" : ymd(x.d) + "(마지막 거래일)") : "없음");
    add(box, "p", "마지막 신고가 " + ago(lastHi) + " · 마지막 신저가 " + ago(lastLo) + ".");
    const nHi = D.filter(x => x.k > 0).length, nLo = D.length - nHi;
    add(box, "p", "센 " + T.total + "거래일 중 신고가 " + nHi + "일 · 신저가 " + nLo + "일(직전 " + look + "거래일 종가를 넘거나 밑돈 날).");
    const t = add(box, "table"); t.setAttribute("aria-label", "신고가·신저가 날과 모든 날의 며칠 뒤 등락");
    const hr = add(add(t, "thead"), "tr"); [["뒤", ""], ["신고가 날", "가운데 · 오른"], ["신저가 날", "가운데 · 오른"], ["모든 날", "가운데 · 오른"]].forEach(([a, c]) => { const th = add(hr, "th", a); th.scope = "col"; if (c) add(th, "small", c); });
    const tb = add(t, "tbody");
    const cell = (tr, x) => { const c = add(tr, "td", x.sp.n ? pct(x.sp.med) : "–", "num hlm " + tone(x.sp.med));
      add(c, "small", !x.sp.n ? (x.wait ? "대기 " + x.wait : "없음") : x.sp.n + "번 · 오른 " + per(x.sp.ratio) + (x.apart.n < HIL_NMIN ? "" : " (" + per(x.ci[0]) + "~" + per(x.ci[1]) + ")")); };
    HIL_HS.forEach((h, j) => { const tr = add(tb, "tr"), th = add(tr, "th", h + "거래일"); th.scope = "row"; cell(tr, T.hi[j]); cell(tr, T.lo[j]);
      const c = add(tr, "td", pct(T.base[j].sp.med), "num " + tone(T.base[j].sp.med)); add(c, "small", "오른 " + per(T.base[j].sp.ratio)); });
    const few = [].concat(T.hi.filter(x => x.sp.n && x.apart.n < HIL_NMIN).map(x => "신고가 " + x.h + "거래일"), T.lo.filter(x => x.sp.n && x.apart.n < HIL_NMIN).map(x => "신저가 " + x.h + "거래일"));
    if (few.length) add(box, "p", few.join("·") + "은 서로 겹치지 않는 날이 " + HIL_NMIN + "번이 안 돼 95% 구간을 계산하지 않았습니다(표본 부족). 차이는 우연일 수 있습니다.", "cddw");
    if (D.length) {
      const dt = add(box, "details"); add(dt, "summary", "최근 신고가·신저가 날 (" + Math.min(HIL_LIST, D.length) + "일)");
      const t2 = add(dt, "table", null, "hlrec"); t2.setAttribute("aria-label", "최근 신고가·신저가 날");   // 2026-12-29 04:31: 날짜 첫 칸 19% → 27%(360px 에서 "26/11/05" 가 칸 밖으로 5px 나가던 것)
      const h2 = add(add(t2, "thead"), "tr"); ["날", "종류", "종가", "5거래일 뒤"].forEach(a => { add(h2, "th", a).scope = "col"; });
      const tb2 = add(t2, "tbody");
      D.slice(-HIL_LIST).reverse().forEach(x => { const tr = add(tb2, "tr"); add(tr, "th", ymd(x.d), "num").scope = "row"; add(tr, "td", x.k > 0 ? "신고가" : "신저가", x.k > 0 ? "up" : "down"); add(tr, "td", "$" + x.c.toFixed(2), "num");
        const f = x.i + 5 < R.length ? (R[x.i + 5].c / R[x.i].c - 1) * 100 : null; add(tr, "td", f == null ? "아직" : pct(f), "num " + (f == null ? "" : tone(f))); });
    }
    const go = add(box, "button", "비교 탭에서 관심종목 전체와 보기", "wbtn"); go.type = "button"; go.id = "chartHilGo"; go.dataset.n = String(look);   // 누르면 hilocmp.js 가 같은 기간으로 연다(2026-12-22 11:50)
    add(box, "small", "신고가 = 그날 종가가 그날을 뺀 직전 " + look + "거래일의 가장 높은 종가보다 높았던 날, 신저가 = 가장 낮은 종가보다 낮았던 날(장중 고가·저가가 아니라 종가 기준). N거래일 뒤 = 그날 종가에서 N거래일 뒤 종가까지의 등락, 모든 날 = 직전 " + look + "거래일이 모인 뒤의 모든 날(견줄 기준). "
      + "괄호 안 = 서로 N거래일 이상 떨어진 날만 센 오른 비율의 95% 윌슨 구간(" + HIL_NMIN + "번 이상일 때만). 신고가·신저가는 몰려 나오는 일이 많아 겹친 날끼리는 서로 독립이 아닙니다. 대기 = 아직 N거래일이 안 지난 날. "
      + "저장된 확정 일봉(분할 조정, 배당 미반영) " + R[0].d + " ~ " + R[L].d + " 기준. 지난 기록을 센 것일 뿐 앞으로의 방향이나 확률이 아니며, 매수·매도 추천이 아닙니다.");
  }
  window.paintChartHil = paint;
  // 2026-12-28 08:50: 비교 탭 신고가 표 종목 이름을 누를 때 표의 기준 기간을 이 칸에도 맞춘다(hilocmp.js hlcGoPre ← cmpgo.js CGO_PRE)
  window.hilSetLook = v => { const n = +v; if (!HIL_LOOKS.some(x => x[1] === n) || n === look) return; look = n; try { localStorage.setItem("chart-hil-n", String(look)); } catch (e) { /* 기억만 못 함 */ } try { paint(); } catch (e) { /* 다음에 그릴 때 맞춰짐 */ } };
  // app.js 의 render() 가 부르는 paintChartMon(volspike.js 까지 감싼 것) 뒤에 이어서 그린다
  if (typeof window.paintChartMon === "function") { const prev = window.paintChartMon; window.paintChartMon = function () { try { prev(); } finally { try { paint(); } catch (e) { /* 이 칸이 실패해도 차트는 그대로 */ } } }; }
})();
