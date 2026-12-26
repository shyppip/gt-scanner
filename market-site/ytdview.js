// ytdview.js — 차트 탭 "올해 들어 · 분기별로 보면" 칸 (2026-12-23 개발 작업).
// 다른 칸은 하루·한 주·한 달·"최근 N거래일" 단위로 센다. 이 칸은 저장 일봉을 달력의 해(1~12월)와 분기(1~3·4~6·7~9·10~12월)로 묶어
// "올해 들어 얼마 움직였나(흔히 YTD 라고 부르는 값), 이번 분기는, 지난 분기들은"을 센다.
//   기간 등락(%) = (그 기간 마지막 거래일 종가 ÷ 바로 앞 기간 마지막 거래일 종가 − 1) × 100
//   앞 기간의 종가가 저장돼 있지 않은 첫 기간은 그 기간 첫 거래일 종가부터 재고 "기록 시작부터"라고 따로 적는다(온전한 해·분기가 아님).
//   가장 깊었던 낙폭 = 그 기간 안에서 종가 기준으로 그때까지의 가장 높은 값(시작 기준 종가 포함)에서 가장 많이 내려온 폭.
// 저장된 마지막 기간은 끝났는지 알 수 없으므로 언제나 "MM/DD 까지"로 적는다.
// 기간마다 그 기간과 바로 앞 기간의 종가만 쓴다(뒤의 날을 보지 않음). 지난 기록을 센 것일 뿐이다 — 방향·확률·예측·점수·순위·매수·매도 판단을 만들지 않는다.
// 커넥터·db·localStorage 를 쓰지 않는다. 글자는 textContent 로만 넣는다.
// macdx.js 다음에 불러온다. ytvRows·ytvKey·ytvPeriods·ytvCalc 는 node 로 테스트할 수 있다.
const YTV_QLIST = 8, YTV_EPS = 1e-9;   // 표시용: 분기 막대는 최근 8개까지
const ytvRows = rows => (Array.isArray(rows) ? rows : []).filter(x => x && !x.live && typeof x.d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(x.d) && isFinite(x.c) && x.c > 0);
// 날짜 → 기간 이름. kind "y" = "2026", "q" = "2026-Q4"
function ytvKey(d, kind) { const y = d.slice(0, 4); return kind === "q" ? y + "-Q" + (Math.floor((+d.slice(5, 7) - 1) / 3) + 1) : y; }
// 확정 일봉(오래된 날이 앞) → 기간마다
// {k, d0(첫 거래일), d(마지막 거래일), c(마지막 종가), days, base(기준 종가), baseD(기준일), whole(앞 기간 종가부터 쟀는지), r(등락 %),
//  hiC·hiD(가장 높은 종가와 날), loC·loD(가장 낮은 종가와 날), mdd(가장 깊었던 낙폭 %, 0 이하)·mddA(그 낙폭의 고점일)·mddB(저점일), up·down·flat(오른·내린·그대로인 날 수), last(저장된 마지막 기간인지)}
function ytvPeriods(rows, kind) {
  const R = ytvRows(rows), out = []; let key = null;
  R.forEach((x, i) => {
    const k = ytvKey(x.d, kind); let p = out[out.length - 1];
    if (k !== key) {
      key = k; const prev = i ? R[i - 1] : null;
      p = { k, d0: x.d, d: x.d, c: x.c, days: 0, base: prev ? prev.c : x.c, baseD: prev ? prev.d : x.d, whole: !!prev, hiC: x.c, hiD: x.d, loC: x.c, loD: x.d, mdd: 0, mddA: null, mddB: null, up: 0, down: 0, flat: 0, _pk: prev ? prev.c : x.c, _pkD: prev ? prev.d : x.d };
      out.push(p);
    }
    p.d = x.d; p.c = x.c; p.days += 1;
    if (x.c > p.hiC) { p.hiC = x.c; p.hiD = x.d; } if (x.c < p.loC) { p.loC = x.c; p.loD = x.d; }
    if (x.c > p._pk) { p._pk = x.c; p._pkD = x.d; }
    const dd = (x.c / p._pk - 1) * 100; if (dd < p.mdd - YTV_EPS) { p.mdd = dd; p.mddA = p._pkD; p.mddB = x.d; }
    if (i) { const ch = x.c - R[i - 1].c; if (ch > YTV_EPS) p.up++; else if (ch < -YTV_EPS) p.down++; else p.flat++; }
  });
  out.forEach((p, i) => { p.r = (p.c / p.base - 1) * 100; p.last = i === out.length - 1; delete p._pk; delete p._pkD; });
  return out;
}
// 한 종목: 해 묶음·분기 묶음과 지금(마지막 해·마지막 분기). 확정 일봉이 2개 미만이면 ok:false
function ytvCalc(rows) {
  const R = ytvRows(rows); if (R.length < 2) return { ok: false, n: R.length };
  const Y = ytvPeriods(R, "y"), Q = ytvPeriods(R, "q"), y = Y[Y.length - 1], q = Q[Q.length - 1], end = R[R.length - 1];
  return { ok: true, from: R[0].d, to: end.d, close: end.c, years: Y, quarters: Q, y, q,
    fromHi: (end.c / y.hiC - 1) * 100, fromLo: (end.c / y.loC - 1) * 100, qDone: Q.filter(p => !p.last && p.whole), qUp: Q.filter(p => !p.last && p.whole && p.r > YTV_EPS).length };
}
if (typeof module !== "undefined") module.exports = { YTV_QLIST, ytvRows, ytvKey, ytvPeriods, ytvCalc };

if (typeof document !== "undefined" && typeof window !== "undefined") (function () {
  const add = (to, tag, text, c) => { const x = document.createElement(tag); if (c) x.className = c; if (text != null) x.textContent = text; to.appendChild(x); return x; };
  const n1 = v => Math.abs(v).toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 }), pct = v => (v == null ? "–" : (Math.abs(v) < 0.05 ? "" : v < 0 ? "\u2212" : "+") + n1(v) + "%");
  const tone = v => (v == null || Math.abs(v) < 0.05 ? "" : v > 0 ? "up" : "down");
  const usd = v => "$" + v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }), ymd = d => d.slice(2).replace(/-/g, "/"), md = d => +d.slice(5, 7) + "/" + +d.slice(8, 10);
  const yName = k => k.slice(2, 4) + "년", qName = k => k.slice(2, 4) + "년 " + k.slice(6) + "분기";
  // 온전하지 않은 기간에 붙이는 꼬리표: 기록이 중간부터면 "M/D 부터", 저장된 마지막 기간이면 "M/D 까지"
  const edge = p => [p.whole ? "" : md(p.d0) + " 부터", p.last ? md(p.d) + " 까지" : ""].filter(Boolean).join(" · ");
  function make() {
    const st = document.createElement("style"), B = "#chartYtd";
    st.textContent = B + "{align-items:stretch}" + B + " .ytvbig{font-size:15px;color:var(--ink);font-weight:500}" + B + " .wbtn{align-self:flex-start}"
      + B + " .ytvh{font-size:13px;color:var(--ink);font-weight:600;margin-top:6px}"
      + B + " .ytvl{display:flex;flex-direction:column;gap:7px;margin:2px 0}" + B + " .ytvr{display:grid;grid-template-columns:104px minmax(0,1fr) 62px;gap:8px;align-items:center;font-size:12.5px;color:var(--soft)}" + B + " .ytvr>.num{text-align:right;font-weight:600}"
      + B + " .ytvr>span:first-child{line-height:1.3}" + B + " .ytvr small{display:block;font-size:10.5px;color:var(--muted)}"
      + B + " .ytvt{position:relative;height:12px;border-radius:4px;background:var(--bg);overflow:hidden}" + B + " .ytvt::after{content:\"\";position:absolute;left:50%;top:0;bottom:0;width:1px;background:var(--muted)}"
      + B + " .ytvt i{position:absolute;top:0;bottom:0}" + B + " .ytvt i.up{left:50%;background:var(--up)}" + B + " .ytvt i.down{right:50%;background:var(--down)}"
      + B + " table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:12.5px}" + B + " th," + B + " td{padding:8px 2px;text-align:right;border-bottom:1px solid var(--line);font-weight:500;vertical-align:top;overflow-wrap:anywhere}"
      + B + " thead th{font-size:11.5px;color:var(--soft)}" + B + " th:first-child{text-align:left;width:22%}" + B + " tr[data-on] th{color:var(--ink);font-weight:700}" + B + " td.soft{color:var(--muted);font-family:var(--body)}"
      + B + " td small," + B + " th small{display:block;font-family:var(--body);font-size:10.5px;font-weight:400;color:var(--muted);line-height:1.35}";
    document.head.appendChild(st);
    const box = document.createElement("section"); box.id = "chartYtd"; box.className = "cdd"; box.setAttribute("aria-label", "올해 들어 · 분기별로 보면");
    return box;
  }
  function paint() {
    if (typeof books === "undefined" || typeof state === "undefined") return;
    const after = ["chartMcx", "chartBdz", "chartRsz", "chartWky", "chartDrg", "chartVrl", "chartRsl", "chartBst", "chartDfp", "chartEcm", "chartRch", "chartDsp", "chartLev", "chartHold", "chartHil", "chartDd"].map(i => document.getElementById(i)).find(Boolean); if (!after || !after.parentNode) return;
    const box = document.getElementById("chartYtd") || make(); if (after.nextElementSibling !== box) after.after(box);
    const sym = state.sym, b = sym ? books[sym] : null, T = b && b.rows ? ytvCalc(b.rows) : { ok: false }; if (!T.ok) { box.hidden = true; box.textContent = ""; return; }
    const y = T.y, q = T.q, now = y.k === String(new Date(Date.now() - 5 * 3600e3).getUTCFullYear()), yl = now ? "올해" : yName(y.k), pl = now ? "작년" : "앞 해"; box.hidden = false; box.textContent = ""; add(box, "b", "올해 들어 · 분기별로 보면 · " + sym);
    const big = add(box, "p", null, "ytvbig");
    big.appendChild(document.createTextNode((y.whole ? yl + " 들어 " : yName(y.k) + " " + md(y.d0) + " 부터 ")));
    add(big, "span", pct(y.r), "num " + tone(y.r)); big.appendChild(document.createTextNode(" · " + (q.whole ? "이번 분기 " : "이번 분기 " + md(q.d0) + " 부터 "))); add(big, "span", pct(q.r), "num " + tone(q.r));
    add(box, "p", (y.whole ? pl + " 마지막 거래일(" + ymd(y.baseD) + ") 종가 " : "저장된 기록이 " + ymd(y.d0) + " 부터라 그날 종가 ") + usd(y.base) + " → " + ymd(y.d) + " 종가 " + usd(y.c) + ", " + pct(y.r) + ". "
      + "이번 분기(" + qName(q.k) + ")는 " + (q.whole ? ymd(q.baseD) + " 종가 " : "기록이 시작된 " + ymd(q.d0) + " 종가 ") + usd(q.base) + " 에서 " + pct(q.r) + ".");
    add(box, "p", yName(y.k) + " 거래일 " + y.days + "일 가운데 오른 날 " + y.up + "일 · 내린 날 " + y.down + "일" + (y.flat ? " · 그대로인 날 " + y.flat + "일" : "") + ". 종가가 가장 높았던 날 " + ymd(y.hiD) + " " + usd(y.hiC) + "(지금은 그보다 " + pct(T.fromHi) + ") · 가장 낮았던 날 " + ymd(y.loD) + " " + usd(y.loC) + "(지금은 그보다 " + pct(T.fromLo) + ").");
    add(box, "p", y.mddA ? yName(y.k) + " 안에서 가장 깊었던 낙폭은 " + pct(y.mdd) + "(" + ymd(y.mddA) + " 종가에서 " + ymd(y.mddB) + " 종가까지)입니다." : yName(y.k) + " 안에서는 종가가 시작 기준 아래로 내려온 날이 없었습니다.");
    // 분기별 막대
    const QS = T.quarters.slice(-YTV_QLIST); add(box, "p", "분기별 등락" + (T.quarters.length > QS.length ? " (최근 " + QS.length + "분기)" : ""), "ytvh");
    const wrap = add(box, "div", null, "ytvl"), top = Math.max(1, ...QS.map(p => Math.abs(p.r)));
    QS.slice().reverse().forEach(p => { const r = add(wrap, "div", null, "ytvr"), n = add(r, "span", qName(p.k)), e = edge(p); if (e) add(n, "small", e);
      const t = add(r, "div", null, "ytvt"); t.setAttribute("aria-hidden", "true"); const c = tone(p.r); if (c) add(t, "i", null, c).style.width = (Math.abs(p.r) / top * 50).toFixed(1) + "%"; add(r, "span", pct(p.r), "num " + c); });
    add(box, "p", T.qDone.length ? "처음부터 끝까지 저장된 분기 " + T.qDone.length + "개 가운데 오른 분기 " + T.qUp + "개 · 내린 분기 " + (T.qDone.length - T.qUp) + "개. \"부터\"·\"까지\"가 붙은 분기는 온전한 석 달이 아니라 이 수에 넣지 않았습니다." : "처음부터 끝까지 저장된 분기가 아직 없습니다(\"부터\"·\"까지\"가 붙은 분기는 온전한 석 달이 아닙니다).", "cddq");
    // 해마다
    add(box, "p", "해마다 보면", "ytvh"); const ty = add(box, "table"); ty.setAttribute("aria-label", "해마다 등락, 가장 높은 종가와 낮은 종가, 가장 깊었던 낙폭");
    const hy = add(add(ty, "thead"), "tr"); [["해", ""], ["등락", "거래일"], ["가장 높은 종가", "가장 낮은 종가"], ["가장 깊은 낙폭", "저점일"]].forEach(([h, s]) => { const th = add(hy, "th", h); th.scope = "col"; if (s) add(th, "small", s); });
    const by = add(ty, "tbody"); T.years.slice().reverse().forEach(p => { const tr = add(by, "tr"), th = add(tr, "th", yName(p.k)); th.scope = "row"; const e = edge(p); if (e) add(th, "small", e);
      const a = add(tr, "td", pct(p.r), "num " + tone(p.r)); add(a, "small", p.days + "일"); const h = add(tr, "td", usd(p.hiC), "num"); add(h, "small", usd(p.loC)); const m = add(tr, "td", p.mddA ? pct(p.mdd) : "없음", "num" + (p.mddA ? " down" : "")); add(m, "small", p.mddB ? ymd(p.mddB) : "–"); });
    // 관심종목
    const list = typeof stripOrder === "function" ? stripOrder().filter(s => books[s] && books[s].rows) : [];
    if (list.length > 1) {
      add(box, "p", "관심종목을 같은 방법으로 세면", "ytvh"); const t = add(box, "table"); t.setAttribute("aria-label", "관심종목마다 올해 들어 등락, 이번 분기 등락, 올해 가장 깊었던 낙폭");
      const hr = add(add(t, "thead"), "tr"); [["종목", ""], ["올해 들어", "기준일"], ["이번 분기", "기준일"], ["올해 낙폭", "올해 고점에서"]].forEach(([h, s]) => { const th = add(hr, "th", h); th.scope = "col"; if (s) add(th, "small", s); });
      const tb = add(t, "tbody"); let part = false, off = false;
      list.forEach(s => { const Q = s === sym ? T : ytvCalc(books[s].rows), tr = add(tb, "tr"), th = add(tr, "th", s); th.scope = "row"; if (s === sym) tr.dataset.on = "1";
        if (!Q.ok) { const c = add(tr, "td", "기록 부족", "soft"); c.colSpan = 3; return; }
        if (!Q.y.whole || !Q.q.whole) part = true; if (Q.to !== T.to) off = true;
        const a = add(tr, "td", pct(Q.y.r), "num " + tone(Q.y.r)); add(a, "small", (Q.y.whole ? ymd(Q.y.baseD) : md(Q.y.d0) + " 부터")); const c = add(tr, "td", pct(Q.q.r), "num " + tone(Q.q.r)); add(c, "small", (Q.q.whole ? ymd(Q.q.baseD) : md(Q.q.d0) + " 부터"));
        const m = add(tr, "td", Q.y.mddA ? pct(Q.y.mdd) : "없음", "num" + (Q.y.mddA ? " down" : "")); add(m, "small", "지금 " + pct(Q.fromHi)); });
      add(box, "p", "관심종목 목록 순서 그대로이며 순위가 아닙니다. 레버리지 ETF 는 따라가는 지수보다 크게 나옵니다." + (part ? " \"부터\"가 붙은 종목은 기록이 해·분기 중간에 시작돼 온전한 올해·분기 값이 아닙니다." : "") + (off ? " 마지막 시세일이 다른 종목이 있습니다." : ""), "cddq");
    }
    add(box, "small", "올해 들어 = 작년 마지막 거래일 종가에서 저장된 마지막 종가까지의 등락(흔히 YTD 라고 부르는 값). 분기 = 1~3월·4~6월·7~9월·10~12월, 분기 등락 = 앞 분기 마지막 거래일 종가에서 그 분기 마지막 종가까지. "
      + "가장 깊었던 낙폭 = 그 해 안에서 종가가 그때까지의 가장 높은 값(시작 기준 종가 포함)에서 가장 많이 내려온 폭(장중 고가·저가는 쓰지 않음). 저장된 마지막 해·분기는 끝났는지 알 수 없어 \"까지\"로 적었습니다. "
      + "가격: 저장된 확정 일봉 " + T.from + " ~ " + T.to + "(분할 조정, 배당 미반영 — 배당을 받은 종목은 실제 수익이 이보다 조금 큽니다). 달러 기준이며 환율·수수료·세금은 넣지 않았습니다. 지난 기록을 센 것일 뿐 남은 기간의 방향을 뜻하지 않으며, 매수·매도 추천이 아닙니다.");
    if (list.length > 1) { const go = add(box, "button", "비교 탭에서 관심종목 전체와 보기", "wbtn"); go.type = "button"; go.id = "chartYtdGo"; }   // 누르면 ytdcmp.js 가 비교 탭 "올해 들어 · 분기별" 표를 연다(2026-12-23)
  }
  window.paintChartYtd = paint;
  if (typeof window.paintChartMon === "function") { const prev = window.paintChartMon; window.paintChartMon = function () { try { prev(); } finally { try { paint(); } catch (e) { /* 이 칸이 실패해도 차트는 그대로 */ } } }; }
})();
