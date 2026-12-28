// volroll.js — 차트 탭 "요즘 흔들림, 예전과 견주면" 칸 (2026-12-22 개발 작업).
// "낙폭·변동성" 칸의 변동성은 기간 전체를 한 숫자로 줄인 값이라, 요즘 들어 더 출렁이는지 잠잠해졌는지는 보이지 않는다.
// 이 칸은 날마다 "그날까지 최근 w 거래일(20·60)의 하루 등락"만으로 변동성을 다시 재어 선으로 그리고, 마지막 날의 값이 고른 기간(6개월·1년·전체) 안에서 어디쯤인지 센다.
//   그날의 값 = 그날까지 w 개 하루 등락(종가 ÷ 전날 종가 − 1)의 표준편차(n−1 로 나눔) × √252 × 100  — compare.js "낙폭·변동성"과 같은 셈법, 창만 짧다.
// 함께 보이는 것: 지금 값과 하루로 바꾼 값, 기간 가운데 값·가장 높았던 날·낮았던 날, 지금보다 낮았던 날 수, 한 달(21거래일) 전 값, 창 길이별(10·20·60·120일) 지금 값, 관심종목 표.
// 날짜 t 의 값은 t 일까지 끝난 종가만 쓴다(뒤의 날을 보지 않음). 이웃한 날의 값은 같은 날들을 대부분 함께 쓰므로 서로 독립이 아니다 → 확률·구간·검정을 만들지 않는다.
// 변동성은 크기일 뿐 방향이 없다. 지난 기록을 다시 잰 것일 뿐이다 — 신호·예측·점수·순위·매수·매도 판단을 만들지 않는다.
// 커넥터·db 를 부르지 않는다(고른 창·기간만 localStorage "chart-vrl"). 글자는 textContent 로만 넣는다.
// relline.js 다음에 불러온다. vrlRows·vrlRets·vrlSd·vrlSeries·vrlMed·vrlCalc·vrlWins 는 node 로 테스트할 수 있다.
const VRL_WINS = [20, 60], VRL_SPANS = [126, 252, 0], VRL_TABLE = [10, 20, 60, 120], VRL_MIN = 20, VRL_AGO = 21, VRL_YEAR = 252, VRL_EPS = 1e-12;
const vrlRows = rows => (Array.isArray(rows) ? rows : []).filter(x => x && !x.live && typeof x.d === "string" && isFinite(x.c) && x.c > 0);
// 확정 일봉(오래된 날이 앞) → 하루 등락 [{d, r(비율)}]
function vrlRets(R) { const out = []; for (let i = 1; i < R.length; i++) out.push({ d: R[i].d, r: R[i].c / R[i - 1].c - 1 }); return out; }
// 표본 표준편차(n−1). 2개 미만이면 null
function vrlSd(a) {
  const n = a.length; if (n < 2) return null;
  let m = 0; for (let i = 0; i < n; i++) m += a[i]; m /= n;
  let s = 0; for (let i = 0; i < n; i++) s += (a[i] - m) * (a[i] - m);
  return Math.sqrt(s / (n - 1));
}
// 날마다 그날까지 win 개 하루 등락으로 잰 연환산 변동성(%) [{d, v}] — 하루 등락이 win 개 쌓인 날부터
function vrlSeries(rows, win) {
  const D = vrlRets(vrlRows(rows)), out = [];
  for (let i = win - 1; i < D.length; i++) out.push({ d: D[i].d, v: vrlSd(D.slice(i - win + 1, i + 1).map(x => x.r)) * Math.sqrt(VRL_YEAR) * 100 });
  return out;
}
function vrlMed(a) { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; }
// 한 종목·창 win·기간 span(잰 값의 개수, 0 = 전체). 잰 값이 VRL_MIN 개 미만이면 ok:false
function vrlCalc(rows, win, span) {
  const A = vrlSeries(rows, win), S = span > 0 ? A.slice(-span) : A, n = S.length;
  if (n < VRL_MIN) return { ok: false, n, need: VRL_MIN, win, days: vrlRows(rows).length };
  const v = S.map(x => x.v), now = v[n - 1], med = vrlMed(v); let hi = 0, lo = 0, below = 0, above = 0;
  for (let i = 0; i < n; i++) { if (v[i] > v[hi] * (1 + VRL_EPS)) hi = i; if (v[i] < v[lo] * (1 - VRL_EPS)) lo = i; }   // 같은 값(셈 오차 안)이면 앞선 날
  for (let i = 0; i < n - 1; i++) { if (v[i] < now * (1 - VRL_EPS)) below++; else if (v[i] > now * (1 + VRL_EPS)) above++; }
  const ago = n - 1 - VRL_AGO >= 0 ? S[n - 1 - VRL_AGO] : null;
  return { ok: true, win, span, n, full: span > 0 && n === span, from: S[0].d, to: S[n - 1].d, now, day: now / Math.sqrt(VRL_YEAR), med, times: med > 0 ? now / med : null,
    hi: { d: S[hi].d, v: v[hi], ago: n - 1 - hi }, lo: { d: S[lo].d, v: v[lo], ago: n - 1 - lo }, below, above, same: n - 1 - below - above, others: n - 1,
    ago: ago ? { d: ago.d, v: ago.v, diff: now - ago.v } : null, line: v, days: S.map(x => x.d) };
}
// 창 길이별 지금 값: [{win, now(없으면 null), med(최근 span 개의 가운데 값), n}]
function vrlWins(rows, span) {
  return VRL_TABLE.map(w => { const A = vrlSeries(rows, w), S = span > 0 ? A.slice(-span) : A; return { win: w, n: S.length, now: S.length ? S[S.length - 1].v : null, med: S.length >= VRL_MIN ? vrlMed(S.map(x => x.v)) : null }; });
}
if (typeof module !== "undefined") module.exports = { VRL_WINS, VRL_SPANS, VRL_TABLE, VRL_MIN, VRL_AGO, vrlRows, vrlRets, vrlSd, vrlSeries, vrlMed, vrlCalc, vrlWins };

if (typeof document !== "undefined" && typeof window !== "undefined") (function () {
  const KEY = "chart-vrl"; let win = 20, span = 252;
  try { const t = localStorage.getItem(KEY) || "", m = /^(\d+)\|(\d+)$/.exec(t); if (m) { if (VRL_WINS.includes(+m[1])) win = +m[1]; if (VRL_SPANS.includes(+m[2])) span = +m[2]; } } catch (e) { /* 기본 20일 · 1년 */ }
  const add = (to, tag, text, c) => { const x = document.createElement(tag); if (c) x.className = c; if (text != null) x.textContent = text; to.appendChild(x); return x; };
  const n0 = v => Math.round(v).toLocaleString("en-US"), n1 = v => v.toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const vol = v => (v == null ? "–" : "연 " + n0(v) + "%"), ymd = d => d.slice(2).replace(/-/g, "/");
  const pp = v => (Math.abs(v) < 0.5 ? "같음" : (v < 0 ? "\u2212" : "+") + n0(Math.abs(v)) + "%p"), spanName = v => (v === 126 ? "6개월" : v === 252 ? "1년" : "전체");
  const side = t => (t == null ? "" : t >= 1.05 ? "큼" : t <= 0.95 ? "작음" : "비슷");
  function picture(T, sym) {
    const W = 320, H = 132, P = 8, NS = "http://www.w3.org/2000/svg", v = T.line, lo = Math.min(...v), hi = Math.max(...v);
    const y = q => P + (hi - q) / (hi - lo || 1) * (H - 2 * P), x = i => (v.length > 1 ? i / (v.length - 1) * W : W / 2);
    const svg = document.createElementNS(NS, "svg"), put = (t, o) => { const e = document.createElementNS(NS, t); Object.keys(o).forEach(k => e.setAttribute(k, o[k])); svg.appendChild(e); };
    svg.setAttribute("viewBox", "0 0 " + W + " " + H); svg.setAttribute("preserveAspectRatio", "none"); svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", sym + " 의 " + T.win + "일 변동성 선 그림. " + ymd(T.from) + " 부터 " + ymd(T.to) + " 까지, 마지막 날 " + vol(T.now) + ", 가운데 값 " + vol(T.med) + ". 값은 아래 글과 같습니다");
    put("line", { x1: 0, x2: W, y1: y(T.med), y2: y(T.med), stroke: "var(--muted)", "stroke-width": 1, "stroke-dasharray": "3 3", "vector-effect": "non-scaling-stroke" });
    put("polyline", { points: v.map((q, i) => x(i).toFixed(1) + "," + y(q).toFixed(1)).join(" "), fill: "none", stroke: "var(--ma5)", "stroke-width": 1.8, "stroke-linejoin": "round", "vector-effect": "non-scaling-stroke" });
    return svg;
  }
  function make() {
    const st = document.createElement("style"), B = "#chartVrl";
    st.textContent = B + "{align-items:stretch}" + B + " #chartVrlGo{align-self:flex-start}" + B + " .vrlbig{font-size:15px;color:var(--ink);font-weight:500}" + B + " .vrlsegs{display:flex;flex-wrap:wrap;gap:8px}" + B + " .seg{align-self:flex-start;background:var(--bg);flex-wrap:wrap}" + B + " .seg button{min-height:40px;padding:6px 12px}"
      + B + " svg{display:block;width:100%;height:132px;margin-top:4px}" + B + " .vrll{display:flex;flex-wrap:wrap;gap:2px 14px;font-size:12.5px;color:var(--soft)}" + B + " .vrll i{display:inline-block;width:12px;height:3px;border-radius:2px;margin-right:5px;vertical-align:middle;background:var(--ma5)}" + B + " .vrll i.dash{height:0;border-top:1px dashed var(--muted);background:none;border-radius:0}"
      + B + " .vrlax{display:flex;justify-content:space-between;gap:6px;font-size:11.5px;color:var(--muted)}"
      + B + " .vrlh{font-size:13px;color:var(--ink);font-weight:600;margin-top:6px}" + B + " table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:12.5px}" + B + " th," + B + " td{padding:8px 2px;text-align:right;border-bottom:1px solid var(--line);font-weight:500;vertical-align:top;overflow-wrap:anywhere}"
      + B + " thead th{font-size:11.5px;color:var(--soft)}" + B + " th:first-child{text-align:left;width:26%}" + B + " tr[data-on] th{color:var(--ink);font-weight:700}" + B + " td.soft{color:var(--muted);font-family:var(--body)}"
      + B + " td small," + B + " th small{display:block;font-family:var(--body);font-size:10.5px;font-weight:400;color:var(--muted);line-height:1.35}";
    document.head.appendChild(st);
    const box = document.createElement("section"); box.id = "chartVrl"; box.className = "cdd"; box.setAttribute("aria-label", "요즘 흔들림, 예전과 견주면");
    box.addEventListener("click", e => {
      const a = e.target.closest("button[data-vrlwin]"), b = e.target.closest("button[data-vrlspan]"); if (!a && !b) return;
      if (a) win = +a.dataset.vrlwin; else span = +b.dataset.vrlspan;
      try { localStorage.setItem(KEY, win + "|" + span); } catch (x) { /* 기억만 못 함 */ }
      paint(); const f = box.querySelector(a ? '[data-vrlwin="' + win + '"]' : '[data-vrlspan="' + span + '"]'); if (f) f.focus({ preventScroll: true });
    });
    return box;
  }
  function segs(box) {
    const w = add(box, "div", null, "vrlsegs");
    const g1 = add(w, "div", null, "seg"); g1.setAttribute("role", "group"); g1.setAttribute("aria-label", "변동성을 재는 날 수"); VRL_WINS.forEach(v => { const x = add(g1, "button", "최근 " + v + "일로 재기"); x.type = "button"; x.dataset.vrlwin = String(v); x.setAttribute("aria-pressed", String(v === win)); });
    const g2 = add(w, "div", null, "seg"); g2.setAttribute("role", "group"); g2.setAttribute("aria-label", "견줄 기간"); VRL_SPANS.forEach(v => { const x = add(g2, "button", spanName(v)); x.type = "button"; x.dataset.vrlspan = String(v); x.setAttribute("aria-pressed", String(v === span)); });
  }
  function paint() {
    if (typeof books === "undefined" || typeof state === "undefined") return;
    const after = ["chartRsl", "chartBst", "chartDfp", "chartEcm", "chartRch", "chartDsp", "chartLev", "chartHold", "chartHil", "chartDd"].map(i => document.getElementById(i)).find(Boolean); if (!after || !after.parentNode) return;
    const box = document.getElementById("chartVrl") || make(); if (after.nextElementSibling !== box) after.after(box);
    const sym = state.sym, b = sym ? books[sym] : null; if (!b || !b.rows || vrlRows(b.rows).length < 2) { box.hidden = true; box.textContent = ""; return; }
    const T = vrlCalc(b.rows, win, span); box.hidden = false; box.textContent = ""; add(box, "b", "요즘 흔들림, 예전과 견주면 · " + sym);
    if (!T.ok) {
      add(box, "p", "기록이 모자랍니다", "vrlbig"); add(box, "p", "저장된 일봉이 " + T.days + "거래일이라 " + win + "일 변동성을 잰 날이 " + T.n + "일뿐입니다(" + T.need + "일 이상일 때 견줍니다)." + (win > VRL_WINS[0] ? " \"최근 " + VRL_WINS[0] + "일로 재기\"를 골라 보세요." : ""));
      segs(box); return;
    }
    const big = add(box, "p", null, "vrlbig"), per = T.full ? "최근 " + spanName(span) : span ? "저장된 기록 전체(" + spanName(span) + "보다 짧음)" : "저장된 전체", sd = side(T.times);
    big.appendChild(document.createTextNode("지금 ")); add(big, "span", vol(T.now), "num"); big.appendChild(document.createTextNode(" · " + per.replace("저장된 기록 전체(", "기록 전체(") + " 가운데 값 ")); add(big, "span", vol(T.med), "num");
    if (T.times != null) { big.appendChild(document.createTextNode(" 의 ")); add(big, "span", T.times.toFixed(1) + "배", "num"); }
    add(box, "p", ymd(T.to) + "까지 최근 " + win + "거래일의 하루 등락으로 잰 변동성은 " + vol(T.now) + "(하루로 바꾸면 표준편차 약 " + n1(T.day) + "%)입니다. " + per + "(" + ymd(T.from) + " ~ " + ymd(T.to) + ", 잰 날 " + T.n + "일)의 가운데 값 " + vol(T.med) + "과 견주면 "
      + (sd === "큼" ? "요즘이 더 크게 출렁였습니다." : sd === "작음" ? "요즘이 더 잠잠했습니다." : "요즘도 비슷한 정도입니다."));
    segs(box);
    const lg = add(box, "div", null, "vrll"), s1 = add(lg, "span"); add(s1, "i"); s1.appendChild(document.createTextNode(win + "일 변동성(연환산)")); const s2 = add(lg, "span"); add(s2, "i", null, "dash"); s2.appendChild(document.createTextNode("가운데 값 " + vol(T.med)));
    box.appendChild(picture(T, sym));
    const ax = add(box, "div", null, "vrlax num"); add(ax, "span", ymd(T.from)); add(ax, "span", "가장 높음 " + n0(T.hi.v) + "% · 가장 낮음 " + n0(T.lo.v) + "%"); add(ax, "span", ymd(T.to));
    add(box, "p", "가장 크게 출렁였던 때는 " + ymd(T.hi.d) + "(" + vol(T.hi.v) + ")" + (T.hi.ago === 0 ? " — 마지막 날이 이 기간에서 가장 높습니다." : ", " + T.hi.ago + "거래일 전입니다.")
      + " 가장 잠잠했던 때는 " + ymd(T.lo.d) + "(" + vol(T.lo.v) + ")" + (T.lo.ago === 0 ? " — 마지막 날이 이 기간에서 가장 낮습니다." : ", " + T.lo.ago + "거래일 전입니다."));
    add(box, "p", "마지막 날을 뺀 " + T.others + "일 가운데 지금보다 낮았던 날 " + T.below + "일(" + (T.below / T.others * 100).toFixed(0) + "%) · 높았던 날 " + T.above + "일" + (T.same ? " · 같았던 날 " + T.same + "일" : "") + "."
      + (T.ago ? " 한 달(" + VRL_AGO + "거래일) 전 " + ymd(T.ago.d) + "에는 " + vol(T.ago.v) + "였습니다(" + (pp(T.ago.diff) === "같음" ? "지금과 같음" : "그 뒤 " + pp(T.ago.diff)) + ")." : ""));
    add(box, "p", "재는 날 수를 바꾸면", "vrlh");
    const tbl = (label, heads) => { const t = add(box, "table"); t.setAttribute("aria-label", label); const hr = add(add(t, "thead"), "tr"); heads.forEach(([h, s]) => { const th = add(hr, "th", h); th.scope = "col"; if (s) add(th, "small", s); }); return add(t, "tbody"); };
    const t1 = tbl("재는 날 수에 따른 " + sym + " 의 지금 변동성", [["재는 날 수", ""], ["지금", "연환산"], ["가운데 값", spanName(span)], ["몇 배", "지금 ÷ 가운데 값"]]); let short = false;
    vrlWins(b.rows, span).forEach(x => { const tr = add(t1, "tr"), th = add(tr, "th", "최근 " + x.win + "일"); th.scope = "row"; if (x.win === win) tr.dataset.on = "1";
      if (x.now == null) { const c = add(tr, "td", "기록 부족", "soft"); c.colSpan = 3; short = true; return; }
      add(tr, "td", n0(x.now) + "%", "num"); if (x.med == null) { const c = add(tr, "td", "견줄 날 부족", "soft"); c.colSpan = 2; short = true; return; }
      add(tr, "td", n0(x.med) + "%", "num"); add(tr, "td", (x.now / x.med).toFixed(1) + "배", "num"); });
    add(box, "p", "재는 날 수가 짧을수록 최근 며칠의 큰 움직임에 값이 빨리 바뀌고, 길수록 천천히 바뀝니다." + (short ? " \"기록 부족\"은 저장된 일봉이 그만큼 길지 않다는 뜻입니다." : ""), "cddq");
    const list = typeof stripOrder === "function" ? stripOrder().filter(s => books[s] && books[s].rows) : [];
    if (list.length > 1) {
      add(box, "p", "관심종목을 같은 " + win + "일 · " + spanName(span) + "로 재면", "vrlh"); const t2 = tbl("관심종목마다 지금 변동성과 가운데 값", [["종목", "잰 날"], ["지금", "연환산"], ["가운데 값", ""], ["몇 배", "지금 ÷ 가운데 값"]]); let diff = false;
      list.forEach(s => { const Q = s === sym ? T : vrlCalc(books[s].rows, win, span), tr = add(t2, "tr"), th = add(tr, "th", s); th.scope = "row"; if (s === sym) tr.dataset.on = "1"; add(th, "small", Q.n + "일");
        if (!Q.ok) { const c = add(tr, "td", "기록 부족", "soft"); c.colSpan = 3; diff = true; return; }
        if (Q.n !== T.n || Q.to !== T.to) diff = true; add(tr, "td", n0(Q.now) + "%", "num"); add(tr, "td", n0(Q.med) + "%", "num"); add(tr, "td", Q.times == null ? "–" : Q.times.toFixed(1) + "배", "num"); });
      add(box, "p", "관심종목 목록 순서 그대로이며 순위가 아닙니다. 레버리지 ETF 는 따라가는 지수보다 값이 크게 나옵니다." + (diff ? " 잰 날 수가 다른 종목은 기록이 짧아 지나온 시기가 다릅니다." : ""), "cddq");
      const go = add(box, "button", "비교 탭에서 관심종목 전체와 보기", "wbtn"); go.type = "button"; go.id = "chartVrlGo"; go.dataset.w = String(win); go.dataset.n = String(span);   // 누르면 vrlcmp.js 가 비교 탭 "흔들림" 표를 같은 창·기간으로 연다(2026-12-23)
    }
    add(box, "small", "그날의 변동성 = 그날까지 최근 " + win + "거래일 하루 등락(종가 ÷ 전날 종가 − 1)의 표준편차 × √252(1년 거래일 수). \"낙폭·변동성\" 칸과 같은 셈법을 짧은 기간으로 날마다 다시 잰 값이며, 그날 뒤의 가격은 쓰지 않았습니다. "
      + "이웃한 날의 값은 같은 날들을 대부분 함께 쓰므로 선이 천천히 움직이고, \"낮았던 날 수\"는 서로 독립인 표본이 아닙니다(확률로 읽지 않습니다). 변동성은 출렁인 크기일 뿐 오르내린 방향을 담지 않습니다. 종가만 보아 장중 움직임은 빠집니다. "
      + "가격: 저장된 확정 일봉 " + b.rows.filter(r => r && !r.live)[0].d + " ~ " + T.to + "(분할 조정, 배당 미반영). 지난 기록을 다시 잰 것일 뿐 앞으로 얼마나 출렁일지를 뜻하지 않으며, 매수·매도 추천이 아닙니다.");
  }
  window.paintChartVrl = paint;
  // 2026-12-28 09:31: 비교 탭 흔들림 표 종목 이름을 누를 때 표의 창(20 | 60일) · 기간(126 | 252 | 0)을 이 칸에도 맞춘다(vrlcmp.js vrcGoPre ← cmpgo.js CGO_PRE). 목록 밖 값은 그 값만 그대로
  window.vrlSetPick = (w, s) => { const a = w == null || w === "" ? NaN : +w, b = s == null || s === "" ? NaN : +s, nw = VRL_WINS.includes(a) ? a : win, ns = VRL_SPANS.includes(b) ? b : span; if (nw === win && ns === span) return; win = nw; span = ns; try { localStorage.setItem(KEY, win + "|" + span); } catch (e) { /* 기억만 못 함 */ } try { paint(); } catch (e) { /* 다음에 그릴 때 맞춰짐 */ } };
  if (typeof window.paintChartMon === "function") { const prev = window.paintChartMon; window.paintChartMon = function () { try { prev(); } finally { try { paint(); } catch (e) { /* 이 칸이 실패해도 차트는 그대로 */ } } }; }
})();
