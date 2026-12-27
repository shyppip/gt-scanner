// volspike.js — 차트 탭 "거래량 많았던 날 뒤 움직임" 칸 (2026-12-22 개발 작업).
// 거래량이 직전 20거래일 평균의 2배 이상이었던 날(차트의 노란 점과 같은 기준, indicators.js volAvgOf)을 찾고,
// 그날 종가에서 1·5·20거래일 뒤 종가까지 몇 % 움직였는지를, 같은 기간 "모든 날"에서 같은 거래일 수 뒤의 움직임과 나란히 견준다.
// 그날 오른 날·내린 날로 나눠 볼 수 있고, 가장 최근 거래량 많았던 날들의 목록을 보인다.
// 평균 거래량은 그날을 뺀 바로 앞 20일만 쓴다(그날 이후 자료를 쓰지 않음). 지난 기록을 센 것일 뿐 — 신호·확률·예측·점수·매수·매도 판단을 만들지 않는다.
// 커넥터는 부르지 않는다. 글자는 textContent 로만 넣는다. mav.js 다음에 불러온다. vspDays·vspFwd·vspSum·vspApart·vspWilson 은 node 로 테스트할 수 있다.
const VSP_TIMES = 2, VSP_AVG = 20, VSP_HS = [1, 5, 20], VSP_SPANS = [["1년", 252], ["전체", 0]], VSP_NMIN = 10, VSP_LIST = 6;   // 표시용 관습값(차트의 거래량 급증 표시와 같은 2배·20일)
const vspRows = rows => (Array.isArray(rows) ? rows : []).filter(x => x && !x.live && typeof x.d === "string" && isFinite(x.c) && x.c > 0 && isFinite(x.v) && x.v >= 0);
// 확정 일봉(오래된 날이 앞) → 거래량 많았던 날 [{i, d, x(직전 20일 평균의 몇 배), r(그날 등락 %), dir(1 오름 / −1 내림 / 0 보합)}]
function vspDays(R, times, n) {
  const T = times || VSP_TIMES, N = n || VSP_AVG, out = []; let s = 0;
  for (let i = 0; i < R.length; i++) {
    if (i >= N) { const avg = s / N; if (avg > 0 && R[i].v >= avg * T) { const r = (R[i].c / R[i - 1].c - 1) * 100; out.push({ i, d: R[i].d, x: R[i].v / avg, r, dir: r > 0 ? 1 : r < 0 ? -1 : 0 }); } }
    s += R[i].v; if (i >= N) s -= R[i - N].v;   // 다음 날을 위한 직전 N일 합(그날 포함, 가장 오래된 날 뺌)
  }
  return out;
}
// 고른 날들(idx)의 h 거래일 뒤 등락 %. 아직 h 일이 안 지난 날은 뺀다
function vspFwd(R, idx, h) { return idx.filter(i => i + h < R.length).map(i => (R[i + h].c / R[i].c - 1) * 100); }
// 서로 겹치지 않게: 앞에서부터 고른 날과 h 거래일 이상 떨어진 날만 남긴다
function vspApart(idx, h) { const out = []; idx.forEach(i => { if (!out.length || i - out[out.length - 1] >= h) out.push(i); }); return out; }
// 윌슨 95% 구간 [아래, 위](0~1)
function vspWilson(k, n, z) {
  if (!n) return null; const Z = z || 1.96, p = k / n, d = 1 + Z * Z / n, c = (p + Z * Z / (2 * n)) / d, w = Z * Math.sqrt(p * (1 - p) / n + Z * Z / (4 * n * n)) / d;
  return [Math.max(0, c - w), Math.min(1, c + w)];
}
const vspMed = a => { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
// 값 목록 → {n, up(오른 수), ratio, med, mean}
function vspSum(a) { const n = a.length, up = a.filter(v => v > 0).length; return { n, up, ratio: n ? up / n : null, med: vspMed(a), mean: n ? a.reduce((s, v) => s + v, 0) / n : null }; }
// 한 종목·기간·편(all|up|down) 표 한 벌. span = 최근 거래일 수(0 = 전부)
function vspTable(rows, span, side) {
  const R = vspRows(rows), from = span ? Math.max(VSP_AVG, R.length - span) : VSP_AVG, D = vspDays(R).filter(x => x.i >= from), pick = side === "up" ? D.filter(x => x.dir > 0) : side === "down" ? D.filter(x => x.dir < 0) : D;
  const idx = pick.map(x => x.i), all = []; for (let i = from; i < R.length; i++) all.push(i);
  return { R, from, days: D, pick, total: R.length - from,
    hs: VSP_HS.map(h => { const sp = vspSum(vspFwd(R, idx, h)), ap = vspApart(idx.filter(i => i + h < R.length), h), as = vspSum(vspFwd(R, ap, h));
      return { h, sp, base: vspSum(vspFwd(R, all, h)), apart: as, ci: as.n >= VSP_NMIN ? vspWilson(as.up, as.n) : null, wait: idx.filter(i => i + h >= R.length).length }; }) };
}
if (typeof module !== "undefined") module.exports = { vspRows, vspDays, vspFwd, vspApart, vspWilson, vspSum, vspTable, VSP_HS };

if (typeof document !== "undefined" && typeof window !== "undefined") (function () {
  let span = 252, side = "all";
  try { const v = localStorage.getItem("chart-vsp-n"); if (v != null && VSP_SPANS.some(x => String(x[1]) === v)) span = +v; } catch (e) { /* 기본 1년 */ }
  const pct = (v, k) => (v == null ? "–" : (Math.abs(v) < 0.5 * Math.pow(10, -(k == null ? 1 : k)) ? "" : v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(k == null ? 1 : k) + "%");
  const tone = v => (v > 0 ? "up" : v < 0 ? "down" : ""), ymd = d => d.slice(2).replace(/-/g, "/"), per = r => (r == null ? "–" : Math.round(r * 100) + "%");
  const add = (to, tag, text, c) => { const x = document.createElement(tag); if (c) x.className = c; if (text != null) x.textContent = text; to.appendChild(x); return x; };
  const SIDES = [["모두", "all"], ["그날 오른 날", "up"], ["그날 내린 날", "down"]];
  function make() {
    const st = document.createElement("style"), B = "#chartVsp";
    st.textContent = B + "{align-items:stretch}" + B + " .wbtn{align-self:flex-start}" + B + " .seg{align-self:flex-start;background:var(--bg);flex-wrap:wrap}" + B + " .seg button{min-height:40px}" + B + " .vsbig{font-size:15px;color:var(--ink);font-weight:500}"
      + B + " table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:12.5px;margin:4px 0}" + B + " th," + B + " td{padding:7px 2px;text-align:right;border-bottom:1px solid var(--line);font-weight:500;vertical-align:top}"
      + B + " thead th{font-size:11.5px;color:var(--soft);font-weight:500}" + B + " th:first-child{text-align:left;width:22%}" + B + " td small," + B + " thead th small{display:block;font-family:var(--body);font-size:10.5px;font-weight:400;color:var(--muted);line-height:1.35}"
      + B + " tbody th small{display:block;font-family:var(--body);font-size:10.5px;font-weight:400;color:var(--muted);line-height:1.35}" + B + " td.vsm{font-weight:600}" + B + " .vsl th:first-child{width:24%}" + B + " details summary{min-height:40px;display:flex;align-items:center;cursor:pointer;color:var(--soft)}" + B + " details summary::before{content:\"▸\";margin-right:6px}" + B + " details[open] summary::before{content:\"▾\"}";
    document.head.appendChild(st);
    const box = document.createElement("section"); box.id = "chartVsp"; box.className = "cdd"; box.setAttribute("aria-label", "거래량 많았던 날 뒤 움직임");
    box.addEventListener("click", e => {
      const n = e.target.closest("button[data-vsn]"), s = e.target.closest("button[data-vss]"); if (!n && !s) return;
      if (n) { span = +n.dataset.vsn; try { localStorage.setItem("chart-vsp-n", String(span)); } catch (x) {} } else side = s.dataset.vss;
      paint(); const f = box.querySelector(n ? '[data-vsn="' + span + '"]' : '[data-vss="' + side + '"]'); if (f) f.focus({ preventScroll: true });
    });
    return box;
  }
  const segOf = (to, label, list, cur, key) => { const g = add(to, "div", null, "seg"); g.setAttribute("role", "group"); g.setAttribute("aria-label", label);
    list.forEach(([t, v]) => { const x = add(g, "button", t); x.type = "button"; x.dataset[key] = String(v); x.setAttribute("aria-pressed", String(v === cur)); }); };
  function paint() {
    if (typeof books === "undefined" || typeof state === "undefined") return;
    const after = ["chartMav", "chartGap", "chartWkd", "chartStk", "chartDca", "chartKrw", "chartEm", "chartMv", "chartUd", "chartMon", "chartDd"].map(i => document.getElementById(i)).find(Boolean); if (!after || !after.parentNode) return;
    const box = document.getElementById("chartVsp") || make(); if (after.nextElementSibling !== box) after.after(box);
    const sym = state.sym, b = sym ? books[sym] : null; if (!b || !b.rows) { box.hidden = true; return; }
    box.hidden = false; box.textContent = ""; add(box, "b", "거래량 많았던 날 뒤 움직임 · " + sym);
    const T = vspTable(b.rows, span, side), R = T.R;
    if (R.length <= VSP_AVG + 1) { add(box, "p", "저장 일봉이 " + R.length + "일뿐이라 직전 " + VSP_AVG + "일 평균 거래량을 아직 셀 수 없습니다.", "cddw"); return; }
    if (R.every(x => !x.v)) { add(box, "p", "저장된 일봉에 거래량이 없어 계산할 수 없습니다.", "cddw"); return; }
    segOf(box, "센 기간", VSP_SPANS, span, "vsn");
    const D = T.days, last = D[D.length - 1], L = R.length - 1;
    if (last) {
      const ago = L - last.i, big = add(box, "p", "가장 최근: " + ymd(last.d) + " 평소의 " + last.x.toFixed(1) + "배, 그날 ", "vsbig");
      add(big, "span", pct(last.r), "num " + tone(last.r));
      add(box, "p", ago ? "그 뒤 " + ago + "거래일 동안 " + pct((R[L].c / R[last.i].c - 1) * 100) + "(" + ymd(R[L].d) + " 종가까지)." : "마지막 거래일입니다. 그 뒤 움직임은 아직 없습니다.");
    }
    const nUp = D.filter(x => x.dir > 0).length, nDn = D.filter(x => x.dir < 0).length;
    add(box, "p", "센 " + T.total + "거래일 중 거래량이 직전 20일 평균의 " + VSP_TIMES + "배 이상인 날 " + D.length + "일(그날 오른 날 " + nUp + " · 내린 날 " + nDn + ").");
    if (!D.length) { add(box, "small", "거래량 = 저장된 확정 일봉의 하루 거래량(정규장 밖 포함 여부는 공급자 기준). 지난 기록을 센 것일 뿐 예측이나 매수·매도 추천이 아닙니다."); return; }
    segOf(box, "그날 등락으로 나누기", SIDES, side, "vss");
    const t = add(box, "table"); t.setAttribute("aria-label", "거래량 많았던 날과 모든 날의 며칠 뒤 등락");
    const hr = add(add(t, "thead"), "tr"); [["뒤", ""], ["거래량 많은 날", "가운데 값"], ["오른 비율", "겹침 없이"], ["모든 날", "가운데 · 오른"]].forEach(([a, c]) => { const th = add(hr, "th", a); th.scope = "col"; if (c) add(th, "small", c); });
    const tb = add(t, "tbody");
    T.hs.forEach(x => {
      const tr = add(tb, "tr"), th = add(tr, "th", x.h + "거래일"); th.scope = "row"; add(th, "small", x.sp.n + "번" + (x.wait ? " · 대기 " + x.wait : ""));
      const a = add(tr, "td", pct(x.sp.med), "num vsm " + tone(x.sp.med)); add(a, "small", "평균 " + pct(x.sp.mean));
      const r = add(tr, "td", per(x.sp.ratio), "num"); add(r, "small", x.apart.n < VSP_NMIN ? "표본 부족(" + x.apart.n + "번)" : per(x.apart.ratio) + " (" + per(x.ci[0]) + "~" + per(x.ci[1]) + ")");
      const c = add(tr, "td", pct(x.base.med), "num " + tone(x.base.med)); add(c, "small", "오른 " + per(x.base.ratio)); c.title = x.base.n + "번 중";
    });
    const few = T.hs.filter(x => x.apart.n < VSP_NMIN);
    if (few.length) add(box, "p", few.map(x => x.h + "거래일").join("·") + "은 서로 겹치지 않는 날이 " + VSP_NMIN + "번이 안 돼 구간을 계산하지 않았습니다(표본 부족).", "cddw");
    const dt = add(box, "details"); add(dt, "summary", "최근 거래량 많았던 날 (" + Math.min(VSP_LIST, D.length) + "일)");
    const t2 = add(dt, "table", null, "vsl"); t2.setAttribute("aria-label", "최근 거래량 많았던 날");
    const h2 = add(add(t2, "thead"), "tr"); ["날", "평소의", "그날", "5거래일 뒤"].forEach(a => { add(h2, "th", a).scope = "col"; });
    const tb2 = add(t2, "tbody");
    D.slice(-VSP_LIST).reverse().forEach(x => { const tr = add(tb2, "tr"); add(tr, "th", ymd(x.d), "num").scope = "row"; add(tr, "td", x.x.toFixed(1) + "배", "num"); add(tr, "td", pct(x.r), "num " + tone(x.r));
      const f = x.i + 5 < R.length ? (R[x.i + 5].c / R[x.i].c - 1) * 100 : null; add(tr, "td", f == null ? "아직" : pct(f), "num " + (f == null ? "" : tone(f))); });
    const go = add(box, "button", "비교 탭에서 관심종목 전체와 보기", "wbtn"); go.type = "button"; go.id = "chartVspGo"; go.dataset.n = String(span);   // 누르면 volcmp.js 가 같은 기간으로 연다(2026-12-22 11:10)
    add(box, "small", "거래량 많았던 날 = 그날 거래량이 그날을 뺀 직전 20거래일 평균의 2배 이상(차트 거래량의 노란 점과 같은 기준). N거래일 뒤 = 그날 종가에서 N거래일 뒤 종가까지의 등락, 모든 날 = 센 기간의 모든 날에서 같은 N거래일 뒤 등락(견줄 기준). "
      + "\"오른 비율\" 아래 작은 글씨 = 서로 N거래일 이상 떨어진 날만 남겨 센 비율과 95% 윌슨 구간(" + VSP_NMIN + "번 이상일 때만). 거래량 많은 날은 몰려 나오는 일이 많아 겹친 날끼리는 서로 독립이 아닙니다. 대기 = 아직 N거래일이 안 지난 날. "
      + "저장된 확정 일봉(분할 조정, 배당 미반영) " + R[0].d + " ~ " + R[L].d + " 기준이며 1년 = 최근 252거래일. 거래량에 정규장 밖 체결이 들어 있는지는 공급자 기준을 따릅니다. 지난 기록을 센 것일 뿐 앞으로의 방향이나 확률이 아니며, 매수·매도 추천이 아닙니다.");
  }
  window.paintChartVsp = paint;
  // 2026-12-28 08:50: 비교 탭 거래량 표 종목 이름을 누를 때 표의 기간(252 | 0)을 이 칸에도 맞춘다(volcmp.js vscGoPre ← cmpgo.js CGO_PRE)
  window.vspSetSpan = v => { const n = +v; if (!VSP_SPANS.some(x => x[1] === n) || n === span) return; span = n; try { localStorage.setItem("chart-vsp-n", String(span)); } catch (e) { /* 기억만 못 함 */ } try { paint(); } catch (e) { /* 다음에 그릴 때 맞춰짐 */ } };
  // app.js 의 render() 가 부르는 paintChartMon(mav.js 까지 감싼 것) 뒤에 이어서 그린다
  if (typeof window.paintChartMon === "function") { const prev = window.paintChartMon; window.paintChartMon = function () { try { prev(); } finally { try { paint(); } catch (e) { /* 이 칸이 실패해도 차트는 그대로 */ } } }; }
})();
