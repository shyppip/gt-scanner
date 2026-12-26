// daycal.js — 차트 탭 "날마다 등락 달력" 칸 (2026-12-23 개발 작업, 로드맵 J).
// 저장된 확정 일봉으로 한 달을 월~금 달력에 놓고, 날마다 전날 종가 대비 등락을 색과 숫자로 보인다. 오른쪽 끝은 그 주 전체 등락.
// 날짜를 누르면 그날 시가·고가·저가·종가, 거래량(직전 20거래일 평균의 몇 배), 같은 날 QQQ, 그날 종가에서 마지막 저장 종가까지 등락, 그날 있던 일(실적 발표·경제 발표·배당락)이 아래에 나온다.
// 색 진하기는 그 종목 자신의 "평소 하루 등락 크기"(저장된 모든 날 |등락| 의 가운데 값)를 기준으로 셋: 평소 미만 · 평소의 1~2배 · 2배 이상. 종목마다 기준이 다르므로 종목끼리 색을 견주지 않는다.
// 등락은 mvReturns(movesize.js), 달 등락은 monReturns(monthly.js)와 같은 값. 거래일·휴장일은 status.js 의 isTradingDay·US_HOLIDAYS.
// 자료: books(저장 일봉, 분할 조정·배당 미반영), data/earn_days.json(emvDays), data/econ_days.json, data/dividends.json. 커넥터·db·localStorage 는 쓰지 않는다. 글자는 textContent 로만 넣는다.
// 지난 기록을 보일 뿐이다 — 예측·확률·점수·매수·매도 판단을 만들지 않는다. "books-ready" 뒤 여러 번 다시 그려도 된다(rows 를 붙잡아 두지 않는다).
// betaroll.js 다음에 불러온다. dclMonths·dclDays·dclWeeks·dclLevel·dclEvents 는 node 로 테스트할 수 있다.
const DCL_VOL = 20;
const dclRows = rows => (Array.isArray(rows) ? rows : []).filter(x => x && !x.live && typeof x.d === "string" && isFinite(x.c) && x.c > 0);
// 달 목록(오래된 달이 앞) ["2025-04", …]
function dclMonths(rows) { const out = []; dclRows(rows).forEach(x => { const ym = x.d.slice(0, 7); if (out[out.length - 1] !== ym) out.push(ym); }); return out; }
// 날짜 → {i, x(그날 일봉), prev(전날 종가 | null), r(전날 종가 대비 % | null), vx(거래량 ÷ 직전 20거래일 평균 | null)}, med = 모든 날 |r| 의 가운데 값
function dclDays(rows) {
  const R = dclRows(rows), by = Object.create(null), abs = [];
  R.forEach((x, i) => {
    const prev = i ? R[i - 1].c : null, r = prev ? (x.c / prev - 1) * 100 : null; if (r != null) abs.push(Math.abs(r));
    let vx = null; if (i >= DCL_VOL && x.v > 0) { const s = R.slice(i - DCL_VOL, i).reduce((a, y) => a + (y.v > 0 ? y.v : 0), 0); if (s > 0) vx = x.v / (s / DCL_VOL); }
    by[x.d] = { i, x, prev, r, vx };
  });
  abs.sort((a, b) => a - b); const m = abs.length >> 1;
  return { by, last: R.length ? R[R.length - 1] : null, n: R.length, med: abs.length ? (abs.length % 2 ? abs[m] : (abs[m - 1] + abs[m]) / 2) : null };
}
// 그 달의 주 목록 [{mon(월요일 날짜), days: [월~금 날짜 | null(다른 달)], ret(그 주 전체 등락 % | null), part("" | "open" | "first")}]
// 주 등락 = 그 주(다른 달에 걸친 날도 넣음) 마지막 종가 ÷ 그 주 앞 마지막 종가 − 1. open = 그 주 거래일이 아직 다 저장되지 않음
function dclWeeks(ym, rows, isOpen) {
  const R = dclRows(rows), iso = t => new Date(t).toISOString().slice(0, 10), DAY = 864e5, y = +ym.slice(0, 4), m = +ym.slice(5, 7);
  const a = Date.UTC(y, m - 1, 1), z = Date.UTC(y, m, 0), out = [];
  for (let t = a - ((new Date(a).getUTCDay() + 6) % 7) * DAY; t <= z; t += 7 * DAY) {
    const all = [0, 1, 2, 3, 4].map(k => iso(t + k * DAY)), days = all.map(d => (d.slice(0, 7) === ym ? d : null));
    if (!days.some(Boolean)) continue;   // 1일이 토·일이면 첫 주는 비어 있다
    const inw = R.filter(x => x.d >= all[0] && x.d <= all[4]), before = R.filter(x => x.d < all[0]).pop();
    let ret = null, part = "";
    if (inw.length && before) { const last = inw[inw.length - 1]; ret = (last.c / before.c - 1) * 100; if (last === R[R.length - 1] && all.some(d => d > last.d && isOpen(d))) part = "open"; }
    else if (inw.length) part = "first";
    out.push({ mon: all[0], days, ret, part });
  }
  return out;
}
// 색 단계: 0 = 보합·값 없음, 1 = 평소 미만, 2 = 평소의 1~2배, 3 = 2배 이상
function dclLevel(r, med) { if (r == null || !isFinite(r) || r === 0 || !(med > 0)) return 0; const k = Math.abs(r) / med; return k >= 2 ? 3 : k >= 1 ? 2 : 1; }
// 그날 있던 일 [{k, t}]. src = {earn: 이 종목 days, econ: kinds, div: 이 종목 history}
function dclEvents(d, src) {
  const out = [], WH = { after: "장 마감 뒤 발표 — 가격에는 다음 거래일부터", before: "장 시작 전 발표 — 그날 가격부터" };
  (src.earn || []).forEach(e => { if (e && e.d === d) out.push({ k: "earn", t: "실적 발표" + (WH[e.when] ? "(" + WH[e.when] + ")" : "") }); });
  [["cpi", "물가(CPI) 발표"], ["jobs", "고용보고서 발표"], ["fomc", "연준(FOMC) 결과 발표"], ["pce", "물가(PCE) 발표"]].forEach(([k, t]) => { const g = src.econ && src.econ[k]; if (g && Array.isArray(g.items) && g.items.some(e => e && e.d === d)) out.push({ k: "econ", t }); });
  (src.div || []).forEach(e => { if (e && e.ex === d) out.push({ k: "div", t: "배당락일" + (e.amount > 0 ? "(주당 $" + e.amount + ")" : "") }); });
  return out;
}
if (typeof module !== "undefined") module.exports = { dclRows, dclMonths, dclDays, dclWeeks, dclLevel, dclEvents };

if (typeof document !== "undefined" && typeof window !== "undefined") (function () {
  const F = { started: false, earn: null, econ: null, div: null, bad: [] }; let ym = null, sel = null, forSym = null;
  const add = (to, tag, text, c) => { const x = document.createElement(tag); if (c) x.className = c; if (text != null) x.textContent = text; to.appendChild(x); return x; };
  const pct = (v, n = 1) => { const s = Math.abs(v).toFixed(n); return (+s === 0 ? "" : v < 0 ? "\u2212" : "+") + s + "%"; }, tone = v => (v > 0 ? "up" : v < 0 ? "down" : "");
  const usd = v => "$" + v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }), DOW = "일월화수목금토", dow = d => DOW[new Date(d + "T00:00:00Z").getUTCDay()];
  const open = d => (typeof isTradingDay === "function" ? isTradingDay(d) : true);
  const again = () => { try { paint(); } catch (e) { /* 표시만 빠진다 */ } };
  function load() {
    F.started = true;
    const get = async (u, ok) => { const r = await fetch(u); if (!r.ok) throw new Error(String(r.status)); const j = await r.json(); if (!ok(j)) throw new Error("모양"); return j; };
    if (typeof window.emvDays === "function") window.emvDays().then(j => { F.earn = j.items; }).catch(() => { F.bad.push("실적"); }).then(again); else F.bad.push("실적");
    get("data/econ_days.json", j => j && j.kinds).then(j => { F.econ = j.kinds; }).catch(() => { F.bad.push("경제 발표"); }).then(again);
    get("data/dividends.json", j => j && j.symbols).then(j => { F.div = j.symbols; }).catch(() => { F.bad.push("배당"); }).then(again);
  }
  function make() {
    const st = document.createElement("style"), B = "#chartDcl";
    st.textContent = B + "{align-items:stretch}" + B + " .dkn{display:grid;grid-template-columns:44px minmax(0,1fr) 44px;gap:8px;align-items:center;margin:4px 0}" + B + " .dkt small{word-break:keep-all}" + B + " .dkn .wbtn{min-height:44px;padding:0;margin:0;width:44px}" + B + " .dkn .wbtn:disabled{opacity:.35}" + B + " .dkt{text-align:center;font-size:15px;font-weight:600;color:var(--ink)}" + B + " .dkt small{display:block;font-size:12px;font-weight:400;color:var(--soft)}"
      + B + " .dkg{display:grid;grid-template-columns:repeat(5,minmax(0,1fr)) minmax(0,.95fr);gap:4px}" + B + " .dkh{font-size:12px;color:var(--muted);text-align:center}"
      + B + " .dkc{min-height:52px;border:1px solid var(--line);border-radius:8px;background:var(--bg);color:var(--ink);padding:4px 2px;font:inherit;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;min-width:0;position:relative}" + B + " button.dkc{cursor:pointer}"
      + B + " .dkc i{font-style:normal;font-size:11px;color:var(--soft);line-height:1.2}" + B + " .dkc b{font-family:var(--num);font-size:12px;font-weight:600;line-height:1.25;white-space:nowrap}" + B + " .dkc em{font-style:normal;font-size:10.5px;color:var(--muted)}"
      + B + " .dkc.none{border-color:transparent;background:transparent}" + B + " .dkc.wk{background:transparent}" + B + " .dkc.wk b.up{color:var(--up)}" + B + " .dkc.wk b.down{color:var(--down)}"
      + B + " .dk1u{background:rgba(55,211,154,.13)}" + B + " .dk2u{background:rgba(55,211,154,.29)}" + B + " .dk3u{background:rgba(55,211,154,.48)}" + B + " .dk1d{background:rgba(255,122,122,.13)}" + B + " .dk2d{background:rgba(255,122,122,.29)}" + B + " .dk3d{background:rgba(255,122,122,.46)}"
      + B + " .dkc[aria-pressed=true]{outline:2px solid var(--ma20);outline-offset:1px}" + B + " .dkm{position:absolute;top:4px;right:4px;display:flex;gap:2px}" + B + " .dkm s,"+ B + " .dkl s{width:6px;height:6px;border-radius:50%;display:inline-block;text-decoration:none}" + B + " s.earn{background:var(--ma5)}" + B + " s.econ{background:var(--ma20)}" + B + " s.div{background:var(--vwap)}"
      + B + " .dkl{display:flex;flex-wrap:wrap;gap:4px 12px;font-size:12px;color:var(--soft)}" + B + " .dkl span{display:inline-flex;align-items:center;gap:5px}" + B + " .dkl u{width:14px;height:12px;border-radius:3px;display:inline-block;text-decoration:none}"
      + B + " .dkd{border:1px solid var(--line);border-radius:10px;padding:10px 12px;background:var(--bg);display:flex;flex-direction:column;gap:4px;font-size:13px;color:var(--soft)}" + B + " .dkd strong{font-size:14px;color:var(--ink)}" + B + " .dkd .up{color:var(--up)}" + B + " .dkd .down{color:var(--down)}" + B + " .dkr{display:flex;justify-content:space-between;gap:10px}" + B + " .dkr span:first-child{flex:none}" + B + " .dkr span:last-child{text-align:right;color:var(--ink)}" + B + " .dkr span.up:last-child{color:var(--up)}" + B + " .dkr span.down:last-child{color:var(--down)}";
    document.head.appendChild(st);
    const box = document.createElement("section"); box.id = "chartDcl"; box.className = "cdd"; box.setAttribute("aria-label", "날마다 등락 달력");
    box.addEventListener("click", e => {
      const n = e.target.closest("button[data-dkm]"), c = e.target.closest("button[data-dkd]"); if (!n && !c) return;
      if (n) { ym = n.dataset.dkm; sel = null; } else sel = c.dataset.dkd;
      const k = n ? '[data-dir="' + n.dataset.dir + '"]' : '[data-dkd="' + sel + '"]'; paint();
      const f = box.querySelector(k); if (f && !f.disabled) f.focus({ preventScroll: true });
    });
    return box;
  }
  function row(to, k, v, c) { const r = add(to, "div", null, "dkr"); add(r, "span", k); add(r, "span", v, "num" + (c ? " " + c : "")); }
  function paint() {
    if (typeof books === "undefined" || typeof state === "undefined" || typeof monReturns !== "function") return;
    const after = ["chartBtr", "chartRkr", "chartRtd", "chartYtd", "chartMcx", "chartWky", "chartDd"].map(i => document.getElementById(i)).find(Boolean); if (!after || !after.parentNode) return;
    const box = document.getElementById("chartDcl") || make(); if (after.nextElementSibling !== box) after.after(box);
    const sym = state.sym, b = sym ? books[sym] : null, months = b ? dclMonths(b.rows) : []; if (!months.length) { box.hidden = true; return; }
    if (!F.started) load();
    box.hidden = false; box.textContent = ""; add(box, "b", "날마다 등락 달력 · " + sym);
    const D = dclDays(b.rows), lastYm = months[months.length - 1];
    if (forSym !== sym) { forSym = sym; if (sel && !D.by[sel]) sel = null; }   // 종목을 바꿔도 보던 달·날은 그대로 둔다(그 종목에 없으면 가장 가까운 달)
    if (!ym || ym > lastYm) ym = lastYm; if (ym < months[0]) ym = months[0];
    if (!sel || sel.slice(0, 7) !== ym) sel = Object.keys(D.by).filter(d => d.slice(0, 7) === ym).pop() || null;
    const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" });
    const at = months.indexOf(ym), M = monReturns(b.rows).find(x => x.ym === ym), src = { earn: F.earn && F.earn[sym] && F.earn[sym].days, econ: F.econ, div: F.div && F.div[sym] && F.div[sym].history };
    const nav = add(box, "div", null, "dkn"), mk = (t, to, dir, lab) => { const x = add(nav, "button", t, "wbtn"); x.type = "button"; x.dataset.dir = dir; x.setAttribute("aria-label", lab); if (to) x.dataset.dkm = to; else x.disabled = true; };
    mk("◀", months[at - 1], "p", "앞 달");
    const T = add(nav, "div", +ym.slice(0, 4) + "년 " + +ym.slice(5) + "월", "dkt"), inM = Object.keys(D.by).filter(d => d.slice(0, 7) === ym).map(d => D.by[d]).filter(x => x.r != null);
    T.setAttribute("aria-live", "polite");
    add(T, "small", "오른 날 " + inM.filter(x => x.r > 0).length + " · 내린 날 " + inM.filter(x => x.r < 0).length + (M ? " · 달 " + pct(M.ret * 100) + (M.partial === "open" ? "(" + +M.to.slice(8) + "일까지)" : M.partial === "first" ? "(첫 저장일부터)" : "") : ""));
    mk("▶", months[at + 1], "n", "다음 달");
    const g = add(box, "div", null, "dkg"); ["월", "화", "수", "목", "금", "한 주"].forEach(t => add(g, "div", t, "dkh"));
    dclWeeks(ym, b.rows, open).forEach(w => {
      w.days.forEach(d => {
        if (!d) { add(g, "div", null, "dkc none"); return; }
        const x = D.by[d], ev = dclEvents(d, src), lv = x ? dclLevel(x.r, D.med) : 0, c = add(g, x ? "button" : "div", null, "dkc" + (lv ? " dk" + lv + (x.r > 0 ? "u" : "d") : ""));
        add(c, "i", String(+d.slice(8)));
        if (x) { c.type = "button"; c.dataset.dkd = d; c.setAttribute("aria-pressed", String(d === sel)); add(c, "b", x.r == null ? "–" : pct(x.r));
          c.setAttribute("aria-label", +d.slice(5, 7) + "월 " + +d.slice(8) + "일 " + (x.r == null ? "등락 없음" : pct(x.r, 2)) + (ev.length ? ", " + ev.map(e => e.t).join(", ") : "")); }
        else add(c, "em", !open(d) ? "휴장" : D.last && d > D.last.d ? (d > today ? "" : d === today ? "오늘" : "저장 전") : "없음");
        if (ev.length) { const k = add(c, "span", null, "dkm"); [...new Set(ev.map(e => e.k))].forEach(q => add(k, "s", null, q)); }
      });
      const c = add(g, "div", null, "dkc wk"); if (w.ret != null) { add(c, "b", pct(w.ret), tone(w.ret)); if (w.part) add(c, "em", "진행 중"); } else add(c, "em", "–");
    });
    const lg = add(box, "div", null, "dkl"); [["dk1u", "dk1d", "평소보다 작음"], ["dk2u", "dk2d", "평소의 1~2배"], ["dk3u", "dk3d", "2배 이상"]].forEach(([u, d, t]) => { const s = add(lg, "span"); add(s, "u", null, u); add(s, "u", null, d); s.appendChild(document.createTextNode(t)); });
    [["earn", "실적"], ["econ", "물가·고용·연준"], ["div", "배당락"]].forEach(([k, t]) => { const s = add(lg, "span"); add(s, "s", null, k); s.appendChild(document.createTextNode(t)); });
    if (D.med != null) add(box, "p", sym + " 의 평소 하루 등락 크기(가운데 값) " + D.med.toFixed(2) + "% — 색 진하기는 이 값이 기준이라 다른 종목의 색과 견주지 않습니다.", "cddq");
    const x = sel && D.by[sel];
    if (x) {
      const o = add(box, "div", null, "dkd"); o.id = "chartDclDay"; const h = add(o, "strong", sel + "(" + dow(sel) + ") "); if (x.r != null) add(h, "span", pct(x.r, 2), tone(x.r));
      row(o, "종가", (x.prev ? usd(x.prev) + " → " : "") + usd(x.x.c)); row(o, "시가", usd(x.x.o)); row(o, "저가 ~ 고가", usd(x.x.l) + " ~ " + usd(x.x.h));
      if (x.r != null && D.med > 0) row(o, "평소 하루 등락의", (Math.abs(x.r) / D.med).toFixed(1) + "배");
      if (x.x.v > 0) row(o, "거래량", x.x.v.toLocaleString("en-US") + "주"); if (x.vx != null) row(o, "직전 20일 평균 거래량의", x.vx.toFixed(1) + "배");
      if (sym !== "QQQ" && books.QQQ) { const q = dclDays(books.QQQ.rows).by[sel]; if (q && q.r != null) row(o, "같은 날 QQQ", pct(q.r, 2), tone(q.r)); }
      if (sel < D.last.d) { const v = (D.last.c / x.x.c - 1) * 100; row(o, "그날 종가 → " + D.last.d.slice(5).replace("-", "/") + " 종가", pct(v, 1), tone(v)); }
      dclEvents(sel, src).forEach(e => add(o, "p", "· " + e.t));
      if (typeof dgrDates === "function" && typeof order !== "undefined" && Array.isArray(order) && order.length > 1) { const go = add(o, "button", "같은 날 관심종목 전체와 보기", "wbtn"); go.type = "button"; go.id = "chartDclGo"; go.dataset.d = sel; go.dataset.sym = sym; go.style.cssText = "align-self:flex-start;margin-top:4px"; }   // 누르면 daygrid.js 가 비교 탭 "날마다 등락" 표를 이 날이 든 5거래일로 연다
    }
    if (F.bad.length) add(box, "p", F.bad.join(" · ") + " 날짜 파일을 읽지 못해 그 점은 빠져 있습니다.", "cddw");
    add(box, "small", "날마다 등락 = 그날 종가 ÷ 전날 종가 − 1(정규장 종가끼리). 한 주 = 그 주 마지막 종가 ÷ 앞 주 마지막 종가 − 1이며, 달이 바뀌는 주는 다른 달의 날도 넣어 잽니다. 날짜는 미국 거래일입니다. "
      + "출처: 저장된 확정 일봉 " + dclRows(b.rows)[0].d + " ~ " + D.last.d + "(분할 조정, 배당 미반영), 실적 발표일 SEC, 경제 발표일 미국 노동통계국·경제분석국·연준, 배당락일 Alpha Vantage. 점이 없다고 다른 소식이 없었다는 뜻은 아닙니다. 지난 기록일 뿐이며 매수·매도 추천이 아닙니다.");
  }
  window.paintChartDcl = paint;
  if (typeof window.paintChartMon === "function") { const prev = window.paintChartMon; window.paintChartMon = function () { try { prev(); } finally { try { paint(); } catch (e) { /* 이 칸이 실패해도 차트는 그대로 */ } } }; }
})();
