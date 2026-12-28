// dayrange.js — 차트 탭 "하루 안에서 얼마나 움직였나" 칸 (2026-12-22 개발 작업).
// 다른 칸은 종가끼리만 견준다(전날 종가 → 오늘 종가). 하지만 하루 안에서는 고가와 저가 사이를 그보다 더 크게 오간다.
// 이 칸은 저장 일봉의 고가·저가로 "하루 폭"을 날마다 재어, 평소 하루 폭이 얼마였는지와 그날 종가가 그 폭의 어디쯤에서 끝났는지를 센다.
//   하루 폭(%) = (그날 고가 ÷ 그날 저가 − 1) × 100          — 그날 저가에서 고가까지의 거리
//   마감 위치(%) = (종가 − 저가) ÷ (고가 − 저가) × 100       — 0 = 저가에서 끝남, 100 = 고가에서 끝남(고가 = 저가인 날은 뺀다)
// 함께 보이는 것: 기간(6개월·1년·전체) 가운데 값·평균, 마지막 거래일의 폭과 평소의 몇 배, 종가끼리 잰 하루 등락 크기와의 견줌, 폭 크기별 날 수, 폭이 가장 컸던 날, 마감 위치 셋으로 나눈 날 수, 관심종목 표.
// 그날 일봉 하나만으로 재는 값이라 뒤의 날을 보지 않는다. 지난 기록을 센 것일 뿐이다 — 방향·확률·예측·목표가·손절 폭·점수·순위·매수·매도 판단을 만들지 않는다.
// 커넥터·db 를 부르지 않는다(고른 기간만 localStorage "chart-drg"). 글자는 textContent 로만 넣는다.
// ATR 14(2026-12-23 05:5x 더함): 하루 폭에는 없는 "전날 종가에서 벌어진 갭"까지 넣은 하루 변동폭(TR)의 와일더 14일 평균을 한 줄과 관심종목 표 한 칸으로 함께 보인다.
//   계산은 indicators.js 의 atrOf(차트 ATR 칸·비교 탭 daycmp.js dpcAtr 와 같은 함수) — 이 파일에 ATR 계산을 따로 만들지 않는다. 고른 기간과 상관없이 마지막 거래일 기준 한 값.
// volroll.js 다음에 불러온다. drgRows·drgDays·drgThird·drgMed·drgBins·drgCalc·drgAtr 는 node 로 테스트할 수 있다.
const DRG_SPANS = [126, 252, 0], DRG_MIN = 20, DRG_EDGES = [1, 2, 3, 5, 8, 12], DRG_TOP = 3, DRG_EPS = 1e-9;   // 표시용 관습값: 20거래일 미만이면 세지 않음, 폭 구간 경계(%)
const drgRows = rows => (Array.isArray(rows) ? rows : []).filter(x => x && !x.live && typeof x.d === "string" && [x.o, x.h, x.l, x.c].every(v => isFinite(v) && v > 0) && x.h >= x.l);
// 확정 일봉(오래된 날이 앞) → 날마다 {d, h, l, c, w(하루 폭 %), pos(마감 위치 %, 고가 = 저가면 null), r(전날 종가 대비 등락 크기 %, 첫날은 null)}
function drgDays(rows) {
  const R = drgRows(rows);
  return R.map((x, i) => ({ d: x.d, h: x.h, l: x.l, c: x.c, w: (x.h / x.l - 1) * 100, pos: x.h > x.l ? (x.c - x.l) / (x.h - x.l) * 100 : null, r: i ? Math.abs(x.c / R[i - 1].c - 1) * 100 : null }));
}
// 마감 위치를 셋으로: 위쪽 ⅓("up") · 가운데("mid") · 아래쪽 ⅓("down"). 경계 값(⅓·⅔ 지점)은 바깥쪽에 넣는다(셈 오차 1e-9 안은 경계로 봄)
function drgThird(pos) { return pos == null ? null : pos >= 200 / 3 - DRG_EPS ? "up" : pos <= 100 / 3 + DRG_EPS ? "down" : "mid"; }
function drgMed(a) { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; }
// 폭 크기별 날 수: [0~1), [1~2), [2~3), [3~5), [5~8), [8~12), [12~) — 경계 값은 위 구간에 넣는다
function drgBins(ws) { const out = DRG_EDGES.map(() => 0).concat(0); ws.forEach(w => { let k = 0; while (k < DRG_EDGES.length && w >= DRG_EDGES[k] - DRG_EPS) k++; out[k]++; }); return out; }
// 확정 일봉(오래된 날이 앞) → 마지막 거래일의 ATR 14: {d(그날), c(그날 종가), usd(ATR 달러), pct(ATR ÷ 종가 × 100), n(쓴 일봉 수), tr(그날 TR 달러), gapIn(그날 TR 이 고가−저가보다 컸나 = 전날 종가에서 벌어진 갭이 들어갔나)}.
// 일봉이 15개(14 + 전날 종가 1) 미만이거나 atrOf 가 없으면 null. 와일더 평균이라 저장된 첫날부터 이어 계산한다
const DRG_ATR_N = 14;
function drgAtr(rows) {
  if (typeof atrOf !== "function") return null;
  const R = drgRows(rows), k = R.length - 1; if (R.length < DRG_ATR_N + 1) return null;
  const a = atrOf(R, DRG_ATR_N)[k], L = R[k], P = R[k - 1];
  if (a == null || !isFinite(a) || !(L.c > 0)) return null;
  const tr = Math.max(L.h - L.l, Math.abs(L.h - P.c), Math.abs(L.l - P.c));
  return { d: L.d, c: L.c, usd: a, pct: a / L.c * 100, n: R.length, tr, gapIn: tr > L.h - L.l + DRG_EPS };
}
// 한 종목·기간 span(거래일 수, 0 = 전체). 날이 DRG_MIN 개 미만이면 ok:false
function drgCalc(rows, span) {
  const D = drgDays(rows), S = span > 0 ? D.slice(-span) : D, n = S.length;
  if (n < DRG_MIN) return { ok: false, n, need: DRG_MIN };
  const ws = S.map(x => x.w), last = S[n - 1], med = drgMed(ws), mean = ws.reduce((a, b) => a + b, 0) / n, mv = S.filter(x => x.r != null).map(x => x.r), moveMed = drgMed(mv);
  let lower = 0, higher = 0; for (let i = 0; i < n - 1; i++) { if (ws[i] < last.w) lower++; else if (ws[i] > last.w) higher++; }
  const P = S.filter(x => x.pos != null), up = P.filter(x => drgThird(x.pos) === "up").length, down = P.filter(x => drgThird(x.pos) === "down").length;
  const top = S.map((x, i) => ({ x, i })).sort((a, b) => b.x.w - a.x.w || a.i - b.i).slice(0, DRG_TOP).map(o => o.x);   // 같은 폭이면 앞선 날
  return { ok: true, span, n, full: span > 0 && n === span, from: S[0].d, to: last.d, last, med, mean, times: med > 0 ? last.w / med : null, lower, higher, others: n - 1,
    moveMed, ratio: moveMed > 0 ? med / moveMed : null, bins: drgBins(ws), top, posN: P.length, up, mid: P.length - up - down, down, posMed: drgMed(P.map(x => x.pos)), usd: last.c * med / 100 };
}
if (typeof module !== "undefined") module.exports = { DRG_SPANS, DRG_MIN, DRG_EDGES, DRG_TOP, drgRows, drgDays, drgThird, drgMed, drgBins, drgCalc, DRG_ATR_N, drgAtr };

if (typeof document !== "undefined" && typeof window !== "undefined") (function () {
  const KEY = "chart-drg"; let span = 252;
  try { const v = +localStorage.getItem(KEY); if (localStorage.getItem(KEY) != null && DRG_SPANS.includes(v)) span = v; } catch (e) { /* 기본 1년 */ }
  const add = (to, tag, text, c) => { const x = document.createElement(tag); if (c) x.className = c; if (text != null) x.textContent = text; to.appendChild(x); return x; };
  const n1 = v => v.toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 }), pc = v => (v == null ? "–" : n1(v) + "%"), per = (a, b) => (b ? Math.round(a / b * 100) + "%" : "–");
  const usd = v => "$" + v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }), ymd = d => d.slice(2).replace(/-/g, "/"), spanName = v => (v === 126 ? "6개월" : v === 252 ? "1년" : "전체");
  const binName = k => (k === 0 ? DRG_EDGES[0] + "% 미만" : k === DRG_EDGES.length ? DRG_EDGES[k - 1] + "% 이상" : DRG_EDGES[k - 1] + "~" + DRG_EDGES[k] + "%");
  const where = p => ({ up: "위쪽", mid: "가운데", down: "아래쪽" })[drgThird(p)] || "";
  function make() {
    const st = document.createElement("style"), B = "#chartDrg";
    st.textContent = B + "{align-items:stretch}" + B + " .wbtn{align-self:flex-start}" + B + " .drgbig{font-size:15px;color:var(--ink);font-weight:500}" + B + " .seg{align-self:flex-start;background:var(--bg);flex-wrap:wrap}" + B + " .seg button{min-height:40px;padding:6px 14px}"
      + B + " .drgh{font-size:13px;color:var(--ink);font-weight:600;margin-top:6px}"
      + B + " .drgbins{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:5px 8px;align-items:center;font-size:12.5px;color:var(--soft)}" + B + " .drgbins span.t{white-space:nowrap}" + B + " .drgbins span.n{white-space:nowrap;text-align:right;color:var(--ink)}"
      + B + " .drgbins i{display:block;height:12px;border-radius:3px;background:var(--bg);overflow:hidden}" + B + " .drgbins i u{display:block;height:100%;border-radius:3px;background:var(--ma20)}" + B + " .drgbins i.on u{background:var(--ma5)}"
      + B + " .drgpos{display:flex;gap:2px;height:22px;border-radius:6px;overflow:hidden}" + B + " .drgpos i{display:block;min-width:2px}"
      + B + " .drgkey{display:flex;flex-wrap:wrap;gap:4px 14px;font-size:12px;color:var(--soft)}" + B + " .drgkey span{display:inline-flex;align-items:center;gap:6px}" + B + " .drgkey i{width:10px;height:10px;border-radius:3px}"
      + B + " ul{margin:0;padding:0;list-style:none;display:flex;flex-direction:column;gap:4px;font-size:13px;color:var(--soft)}" + B + " ul b{color:var(--ink);font-weight:600;font-size:13px}"
      + B + " table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:12.5px}" + B + " th," + B + " td{padding:8px 2px;text-align:right;border-bottom:1px solid var(--line);font-weight:500;vertical-align:top;overflow-wrap:anywhere}"
      + B + " thead th{font-size:11.5px;color:var(--soft)}" + B + " th:first-child{text-align:left;width:20%}" + B + " tr[data-on] th{color:var(--ink);font-weight:700}" + B + " td.soft{color:var(--muted);font-family:var(--body)}"
      + B + " td small," + B + " th small{display:block;font-family:var(--body);font-size:10.5px;font-weight:400;color:var(--muted);line-height:1.35}";
    document.head.appendChild(st);
    const box = document.createElement("section"); box.id = "chartDrg"; box.className = "cdd"; box.setAttribute("aria-label", "하루 안에서 얼마나 움직였나");
    box.addEventListener("click", e => {
      const b = e.target.closest("button[data-drgspan]"); if (!b) return; span = +b.dataset.drgspan;
      try { localStorage.setItem(KEY, String(span)); } catch (x) { /* 기억만 못 함 */ }
      paint(); const f = box.querySelector('[data-drgspan="' + span + '"]'); if (f) f.focus({ preventScroll: true });
    });
    return box;
  }
  function segs(box) { const g = add(box, "div", null, "seg"); g.setAttribute("role", "group"); g.setAttribute("aria-label", "셀 기간"); DRG_SPANS.forEach(v => { const x = add(g, "button", spanName(v)); x.type = "button"; x.dataset.drgspan = String(v); x.setAttribute("aria-pressed", String(v === span)); }); }
  function paint() {
    if (typeof books === "undefined" || typeof state === "undefined") return;
    const after = ["chartVrl", "chartRsl", "chartBst", "chartDfp", "chartEcm", "chartRch", "chartDsp", "chartLev", "chartHold", "chartHil", "chartDd"].map(i => document.getElementById(i)).find(Boolean); if (!after || !after.parentNode) return;
    const box = document.getElementById("chartDrg") || make(); if (after.nextElementSibling !== box) after.after(box);
    const sym = state.sym, b = sym ? books[sym] : null, R = b && b.rows ? drgRows(b.rows) : []; if (R.length < 2) { box.hidden = true; box.textContent = ""; return; }
    const T = drgCalc(b.rows, span); box.hidden = false; box.textContent = ""; add(box, "b", "하루 안에서 얼마나 움직였나 · " + sym);
    if (!T.ok) { add(box, "p", "기록이 모자랍니다", "drgbig"); add(box, "p", "저장된 일봉이 " + T.n + "거래일뿐이라 하루 폭을 견주지 않았습니다(" + T.need + "거래일 이상일 때 셉니다)."); segs(box); return; }
    const L = T.last, per0 = T.full ? "최근 " + spanName(span) : span ? "기록 전체(" + spanName(span) + "보다 짧음)" : "저장된 전체", big = add(box, "p", null, "drgbig");
    big.appendChild(document.createTextNode("평소 하루 폭 ")); add(big, "span", pc(T.med), "num"); big.appendChild(document.createTextNode(" · 마지막 날 ")); add(big, "span", pc(L.w), "num");
    if (T.times != null) { big.appendChild(document.createTextNode(" (평소의 ")); add(big, "span", T.times.toFixed(1) + "배", "num"); big.appendChild(document.createTextNode(")")); }
    add(box, "p", per0 + "(" + ymd(T.from) + " ~ " + ymd(T.to) + ", " + T.n + "거래일) 동안 하루 저가에서 고가까지의 거리는 가운데 값 " + pc(T.med) + "(평균 " + pc(T.mean) + ")였습니다. "
      + ymd(L.d) + "에는 저가 " + usd(L.l) + " · 고가 " + usd(L.h) + "로 " + pc(L.w) + " 벌어졌고, 종가 " + usd(L.c) + "는 그날 폭의 " + (L.pos == null ? "한 점(고가와 저가가 같음)" : where(L.pos) + "(저가에서 " + Math.round(L.pos) + "% 지점)") + "에서 끝났습니다.");
    segs(box);
    add(box, "p", "마지막 날을 뺀 " + T.others + "일 가운데 그날보다 폭이 좁았던 날 " + T.lower + "일(" + per(T.lower, T.others) + ") · 넓었던 날 " + T.higher + "일" + (T.others - T.lower - T.higher ? " · 같았던 날 " + (T.others - T.lower - T.higher) + "일" : "") + "."
      + (T.ratio != null ? " 같은 기간 종가끼리 잰 하루 등락 크기는 가운데 값 " + pc(T.moveMed) + "라, 하루 안에서 오간 거리가 그 " + T.ratio.toFixed(1) + "배였습니다." : ""));
    add(box, "p", "마지막 종가 " + usd(L.c) + "에 평소 폭 " + pc(T.med) + "를 대 보면 하루에 약 " + usd(T.usd) + "를 오간 셈입니다.", "cddq");
    const A = drgAtr(b.rows);
    if (A) { const q = add(box, "p", null, "cddq"); q.id = "chartDrgAtr";
      q.appendChild(document.createTextNode("ATR " + DRG_ATR_N + "(전날 종가에서 벌어진 갭까지 넣은 하루 변동폭의 14일 평균)는 ")); add(q, "span", usd(A.usd), "num"); q.appendChild(document.createTextNode(" — 마지막 종가의 ")); add(q, "span", A.pct.toFixed(1) + "%", "num");
      q.appendChild(document.createTextNode("입니다(" + ymd(A.d) + " 기준, 고른 기간과 상관없는 한 값). 그날 하루 변동폭(TR)은 " + usd(A.tr) + (A.gapIn ? "로, 전날 종가에서 벌어진 갭이 들어가 고가−저가(" + usd(L.h - L.l) + ")보다 컸습니다." : "로, 고가−저가와 같았습니다(갭이 그날 폭 안에 있었음)."))); }
    else add(box, "p", "ATR " + DRG_ATR_N + " 는 확정 일봉이 " + (DRG_ATR_N + 1) + "개 이상일 때 보입니다.", "cddq").id = "chartDrgAtr";
    add(box, "p", "하루 폭 크기별 날 수", "drgh");
    const g = add(box, "div", null, "drgbins"), max = Math.max(...T.bins), mine = drgBins([L.w]).indexOf(1); g.setAttribute("role", "img"); g.setAttribute("aria-label", "하루 폭 크기별 날 수: " + T.bins.map((c, k) => binName(k) + " " + c + "일").join(", "));
    T.bins.forEach((c, k) => { add(g, "span", binName(k) + (k === mine ? " ◀" : ""), "t"); const i = add(g, "i", null, k === mine ? "on" : ""); add(i, "u").style.width = (max ? c / max * 100 : 0).toFixed(1) + "%"; add(g, "span", c + "일 · " + per(c, T.n), "n num"); });
    add(box, "p", "◀ 는 마지막 날(" + ymd(L.d) + ")이 든 구간입니다. 구간 경계 값은 위 구간에 넣었습니다.", "cddq");
    add(box, "p", "폭이 가장 컸던 날", "drgh"); const ul = add(box, "ul");
    T.top.forEach(x => { const li = add(ul, "li"); add(li, "b", ymd(x.d) + " "); add(li, "span", pc(x.w), "num"); li.appendChild(document.createTextNode(" — 저가 " + usd(x.l) + " · 고가 " + usd(x.h) + " · 종가 " + usd(x.c) + (x.pos == null ? "" : "(" + where(x.pos) + " 마감)"))); });
    add(box, "p", "종가는 그날 폭의 어디에서 끝났나", "drgh");
    if (T.posN) {
      const parts = [["위쪽 ⅓", T.up, "var(--up)"], ["가운데 ⅓", T.mid, "var(--muted)"], ["아래쪽 ⅓", T.down, "var(--down)"]], bar = add(box, "div", null, "drgpos"), ky = add(box, "div", null, "drgkey");
      bar.setAttribute("role", "img"); bar.setAttribute("aria-label", parts.map(x => x[0] + "에서 끝난 날 " + x[1] + "일").join(", "));
      parts.forEach(([t, c, col]) => { if (c) { const i = add(bar, "i"); i.style.background = col; i.style.flex = c + " 1 0"; } const s = add(ky, "span"); add(s, "i").style.background = col; s.appendChild(document.createTextNode(t + " " + c + "일 · " + per(c, T.posN))); });
      add(box, "p", "마감 위치의 가운데 값은 저가에서 " + Math.round(T.posMed) + "% 지점입니다(0 = 저가, 100 = 고가)." + (T.posN < T.n ? " 고가와 저가가 같았던 " + (T.n - T.posN) + "일은 뺐습니다." : "") + " 어느 쪽에서 끝난 날이 많았는지는 그 기간에 오른 날·내린 날이 얼마나 많았는지를 따라갑니다.", "cddq");
    } else add(box, "p", "고가와 저가가 다른 날이 없어 세지 않았습니다.", "cddq");
    const list = typeof stripOrder === "function" ? stripOrder().filter(s => books[s] && books[s].rows) : [];
    if (list.length > 1) {
      add(box, "p", "관심종목을 같은 기간(" + spanName(span) + ")으로 세면", "drgh"); const t = add(box, "table"); t.setAttribute("aria-label", "관심종목마다 평소 하루 폭, 마지막 날 폭, 종가 등락 크기, ATR 14(종가 대비 %와 달러)");
      const hr = add(add(t, "thead"), "tr"); [["종목", "센 날"], ["평소 폭", "가운데 값"], ["마지막 날", "평소의 몇 배"], ["종가 등락", "가운데 값"], ["ATR 14", "종가 대비"]].forEach(([h, s]) => { const th = add(hr, "th", h); th.scope = "col"; add(th, "small", s); });
      const tb = add(t, "tbody"); let diff = false;
      list.forEach(s => { const Q = s === sym ? T : drgCalc(books[s].rows, span), tr = add(tb, "tr"), th = add(tr, "th", s); th.scope = "row"; if (s === sym) tr.dataset.on = "1"; add(th, "small", Q.n + "일");
        if (!Q.ok) { const c = add(tr, "td", "기록 부족", "soft"); c.colSpan = 4; diff = true; return; }
        if (Q.n !== T.n || Q.to !== T.to) diff = true; add(tr, "td", pc(Q.med), "num"); const td = add(tr, "td", pc(Q.last.w), "num"); add(td, "small", Q.times == null ? "–" : Q.times.toFixed(1) + "배"); add(tr, "td", pc(Q.moveMed), "num");
        const QA = s === sym ? A : drgAtr(books[s].rows), ta = add(tr, "td", QA ? pc(QA.pct) : "–", "num"); add(ta, "small", QA ? usd(QA.usd) : "일봉 " + (DRG_ATR_N + 1) + "개부터"); if (QA) ta.title = QA.d + " ATR " + DRG_ATR_N + " = " + usd(QA.usd) + " · 종가 " + usd(QA.c) + "의 " + QA.pct.toFixed(2) + "% (저장 일봉 " + QA.n + "개로 이어 계산)"; });
      add(box, "p", "관심종목 목록 순서 그대로이며 순위가 아닙니다. 레버리지 ETF 는 따라가는 지수보다 폭이 크게 나옵니다." + (diff ? " 센 날 수가 다른 종목은 기록이 짧아 지나온 시기가 다릅니다." : ""), "cddq");
      const go = add(box, "button", "비교 탭에서 관심종목 전체와 보기", "wbtn"); go.type = "button"; go.id = "chartDrgGo"; go.dataset.n = String(span);   // 누르면 daycmp.js 가 비교 탭 "하루 폭" 표를 같은 기간으로 연다(2026-12-23)
    }
    add(box, "small", "하루 폭 = (그날 고가 ÷ 그날 저가 − 1) × 100. 마감 위치 = (종가 − 저가) ÷ (고가 − 저가) × 100. 정규장 일봉의 고가·저가만 보아 시간외(개장 전·마감 뒤) 가격과 전날 종가에서 벌어진 갭은 들어 있지 않습니다(갭은 \"갭\" 칸). "
      + "ATR 14 = 하루 변동폭(TR: 그날 고가−저가, 고가−전날 종가, 저가−전날 종가 가운데 가장 큰 거리)의 와일더 14일 평균 — 하루 폭과 달리 갭이 들어 있고, 차트 ATR 칸·비교 탭 \"하루 폭\" 표와 같은 계산입니다. 손절 폭·목표 폭을 권하는 값이 아닙니다. "
      + "고가와 저가는 하루 중 서로 다른 때의 값이라, 그 폭만큼 사고팔 수 있었다는 뜻이 아닙니다. 가격: 저장된 확정 일봉 " + R[0].d + " ~ " + T.to + "(분할 조정, 배당 미반영). 지난 기록을 센 것일 뿐 앞으로 하루에 얼마나 움직일지를 뜻하지 않으며, 매수·매도 추천이 아닙니다.");
  }
  window.paintChartDrg = paint;
  // 2026-12-28 09:11 개발 작업: 비교 탭 표 종목 이름을 누를 때 표의 기간을 이 칸에도 맞춘다(cmpgo.js CGO_PRE → daycmp.js dpcGoPre). 같은 값이면 아무것도 안 함
  window.drgSetSpan = v => { const n = +v; if (v == null || v === "" || !DRG_SPANS.includes(n) || n === span) return; span = n; try { localStorage.setItem(KEY, String(span)); } catch (e) { /* 기억만 못 함 */ } try { paint(); } catch (e) { /* 다음에 그릴 때 맞춰짐 */ } };
  if (typeof window.paintChartMon === "function") { const prev = window.paintChartMon; window.paintChartMon = function () { try { prev(); } finally { try { paint(); } catch (e) { /* 이 칸이 실패해도 차트는 그대로 */ } } }; }
})();
