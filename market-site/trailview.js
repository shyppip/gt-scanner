// trailview.js — 차트 탭 "고점에서 떨어지면 팔았다면" 칸 (2026-12-25 개발 작업).
// 저장 일봉의 모든 날을 "그날 종가에 산 날"로 놓고, 산 뒤 가장 높았던 종가에서 N% 떨어진 가격에 닿으면 판 결과와
// 1·3·6개월(21·63·126거래일) 끝까지 그대로 들고 있던 결과를 나란히 견준다. 기간 끝 종가가 판 가격보다 낮았는지(피함) · 높았는지(놓침)도 센다.
// 셈 규칙: 그날의 파는 가격은 "전날까지의 가장 높은 종가"로만 정한다(그날 고가·종가를 미리 쓰지 않음 — 고정 규칙 7-1).
//   시가가 이미 그 가격 아래면 시가에, 아니면 저가가 닿은 날 그 가격에 판 것으로 놓는다. 판 뒤에는 다시 사지 않고 현금으로 둔다(이자 0). 수수료·세금·배당은 넣지 않는다.
// 하루 차이로 산 날끼리는 독립이 아니다 → 겹치지 않는 날만 따로 세고 10번 이상일 때만 95% 윌슨 구간(고정 규칙 7-4·7-5).
// 폭마다 견주는 표는 "가장 좋은 폭"을 고르는 표가 아니다 — 순위·추천·손절가·확률·예측으로 부르지 않는다(고정 규칙 1-6).
// 2026-12-25 13시: "내가 산 날부터 보면" — 산 기록 · 판 기록이 있는 종목은 지금 들고 있는 것을 처음 산 날부터의 가장 높은 종가로 같은 셈을 한다(trlStart · trlMine · window.trlHold, 비교 탭 trailcmp.js 도 함께 씀). 기간 단추와는 상관없다.
// 2026-12-25 13시 20분: "지금 가격으로" — watchnow.js 가 이미 받아 둔 지금 가격을 저장 종가로 셈한 고점 · 파는 가격에 대 본다(trlLive · window.trlLiveOf, 비교 탭도 함께 씀). 고점은 늘 "종가"다 — 장중 값으로 고점을 올리지 않고, 고점보다 위면 "이대로 마감하면"으로만 적는다.
// 2026-12-25 13시 50분: "이 종목에게 넓은 폭인가" — 폭 %를 그 종목의 하루 폭(ATR 14 ÷ 그날 종가)으로 나눈 배수와, 고점에서 그만큼 내려와 있던 날의 비율(trlWide, 비교 탭 "지금 대 보면"도 함께 씀). 셈이 끝난 확정 일봉만 쓴다. 알맞은 배수 · 권하는 폭은 적지 않는다.
// 커넥터는 부르지 않는다. 글자는 textContent 로만 넣는다. 고른 값은 이 기기 localStorage "chart-trail"(예 "10|63" = 폭|거래일)에 남고 mybackup.js BAK_PICKS 로 백업된다.
// flipview.js 다음에 불러온다(volspike.js 의 vspApart·vspWilson·vspSum, reach.js 의 rchRows 를 쓴다). trlOne·trlCalc·trlPick·trlNow 는 node 로 테스트할 수 있다.
const TRL_WS = [5, 10, 15, 20, 30], TRL_HS = [["1개월", 21], ["3개월", 63], ["6개월", 126]], TRL_MIN = 20, TRL_NMIN = 10;
// 저장된 글자 → {w, h}. 모르는 값이면 처음 값(10%, 3개월)
function trlPick(t) { const m = /^(\d+)\|(\d+)$/.exec(String(t == null ? "" : t)), w = m ? +m[1] : 0, h = m ? +m[2] : 0; return TRL_WS.includes(w) && TRL_HS.some(x => x[1] === h) ? { w, h } : { w: 10, h: 63 }; }
// i 번째 날 종가에 사서 h 거래일 뒤까지 → {sold, gap 시가에 팔림, n 걸린 거래일, r 규칙 결과 %, hold 그대로 든 결과 %, after 판 가격에서 끝날 종가까지 %}
function trlOne(R, i, h, w) {
  const buy = R[i].c, end = R[i + h].c, hold = (end / buy - 1) * 100; let top = buy;
  for (let k = i + 1; k <= i + h; k++) {
    const x = R[k], stop = top * (1 - w / 100), gap = x.o <= stop;
    if (gap || x.l <= stop) { const px = gap ? x.o : stop; return { sold: true, gap, n: k - i, r: (px / buy - 1) * 100, hold, after: (end / px - 1) * 100 }; }
    if (x.c > top) top = x.c;
  }
  return { sold: false, gap: false, n: 0, r: hold, hold, after: 0 };
}
// 한 폭·한 기간 → 셈한 값 한 벌. rows = 일봉(오래된 날이 앞)
function trlCalc(rows, w, h) {
  const G = typeof document === "undefined" ? Object.assign({}, require("./volspike.js"), require("./reach.js")) : { vspApart, vspWilson, vspSum, rchRows }, R = G.rchRows(rows), P = [];
  for (let i = 0; i + h < R.length; i++) P.push(Object.assign({ i }, trlOne(R, i, h, w)));
  if (P.length < TRL_MIN) return { w, h, ok: false, n: P.length, len: R.length };
  const S = P.filter(x => x.sold), low = L => L.reduce((a, b) => Math.min(a, b), Infinity), cnt = L => ({ n: L.length, sold: L.filter(x => x.sold).length, less: L.filter(x => x.sold && x.after < 0).length, miss: L.filter(x => x.sold && x.after > 0).length });
  const ap = new Set(G.vspApart(P.map(x => x.i), h)), a = cnt(P.filter(x => ap.has(x.i)));
  return Object.assign(cnt(P), { w, h, ok: true, len: R.length, from: R[0].d, buyTo: R[P.length - 1].d, last: R[R.length - 1].d, gap: S.filter(x => x.gap).length, days: G.vspSum(S.map(x => x.n)).med,
    rule: { med: G.vspSum(P.map(x => x.r)).med, low: low(P.map(x => x.r)) }, hold: { med: G.vspSum(P.map(x => x.hold)).med, low: low(P.map(x => x.hold)) }, after: G.vspSum(S.map(x => x.after)).med,
    apart: Object.assign(a, { ci: a.n >= TRL_NMIN ? { less: G.vspWilson(a.less, a.n), miss: G.vspWilson(a.miss, a.n) } : null }) });
}
// 최근 h 거래일(마지막 저장일 포함) 가장 높은 종가와 거기서 w% 아래 가격
function trlNow(R, h, w) { const L = R.slice(-h); if (!L.length) return null; let t = L[0]; L.forEach(x => { if (x.c >= t.c) t = x; }); return { d: t.d, top: t.c, line: t.c * (1 - w / 100), n: L.length }; }
// 한 종목의 산 기록 · 판 기록(bylClean · slgClean 결과에서 그 종목만) → 지금 들고 있는 것이 시작된 날 {d 처음 산 날, n 그때부터 산 건수, to 마지막 산 날} 또는 null(남은 것이 없음).
// 모두 판 뒤 다시 샀으면 다시 산 날부터다. 순서와 분할 셈은 buylog.js bylCalc 와 같다(같은 날이면 산 것 먼저). kOf(날짜) = 그날 뒤 분할 비율의 곱
function trlStart(buys, sells, kOf) {
  const E = buys.map(x => ({ d: x.d, b: 1, q: x.q * kOf(x.d) })).concat(sells.map(x => { const d = x.t || x.d; return { d, b: 0, q: x.q * kOf(d) }; })).sort((a, b) => (a.d !== b.d ? (a.d < b.d ? -1 : 1) : b.b - a.b));
  let left = 0, o = null;
  E.forEach(x => { if (x.b) { if (!o) o = { d: x.d, n: 0, to: x.d }; o.n++; o.to = x.d; left += x.q; } else if (o) { left -= x.q; if (left < 1e-7) { left = 0; o = null; } } });
  return o;
}
// d0 에 사서 지금까지 들고 있는 것 → {from 셈을 시작한 거래일, cut 산 날이 저장된 첫날보다 앞인지, n 거래일 수, d · top 가장 높은 종가, line 거기서 w% 아래, hit 이 규칙에 처음 닿은 날 {d, px, gap} 또는 null} 또는 null(산 날 뒤 저장된 종가가 없음)
// hit 의 셈은 trlOne 과 같다: 그날 파는 가격은 전날까지의 가장 높은 종가로만, 산 날 다음 거래일부터
function trlMine(R, d0, w) {
  const s = R.findIndex(x => x.d >= d0); if (s < 0) return null;
  let top = R[s].c, d = R[s].d, hit = null;
  for (let k = s + 1; k < R.length; k++) { const x = R[k], stop = top * (1 - w / 100), gap = x.o <= stop; if (!hit && (gap || x.l <= stop)) hit = { d: x.d, px: gap ? x.o : stop, gap }; if (x.c >= top) { top = x.c; d = x.d; } }
  return { from: R[s].d, cut: d0 < R[0].d, n: R.length - s, d, top, line: top * (1 - w / 100), hit };
}
// 지금 가격 g({price, at, live, split, doubt} — watchnow.js) 을 고점 종가 top · 폭 w 에 대 본 값. end = 마지막 저장 봉, now = 지금(ms), et = g.at 의 미국 동부 {ymd, min}
// → null(값이 없음 · 6시간 넘게 묵음 · 마지막 저장 종가보다 앞선 값) | {why 셈하지 않는 이유} | {px, at, live, gap 고점에서 %, line 파는 가격, room 그 가격까지 %, under 이미 그 아래, next 이대로 마감하면 새 고점이 될 때의 파는 가격 | null}
const TRL_KEEP = 6 * 3600000, TRL_JUMP = 40;
function trlLive(top, w, end, g, now, et) {
  if (!g || !(g.price > 0) || !isFinite(g.price) || !(g.at > 0) || now - g.at > TRL_KEEP || !end || !(top > 0)) return null;
  if (et && (et.ymd < end.d || (et.ymd === end.d && et.min < 960))) return null;
  if (g.split) return { why: "주식 분할 직후라 저장된 종가와 기준이 다릅니다" };
  if (g.doubt || Math.abs(g.price / end.c - 1) * 100 > TRL_JUMP) return { why: "지금 가격이 마지막 종가와 크게 달라 주식 분할 때문인지 확인되지 않았습니다" };
  const line = top * (1 - w / 100);
  return { px: g.price, at: g.at, live: !!g.live, gap: (g.price / top - 1) * 100, line, room: (line / g.price - 1) * 100, under: g.price <= line, next: g.price > top ? g.price * (1 - w / 100) : null };
}
// 폭이 그 종목의 하루 움직임에 견줘 얼마나 넓은가. R = rchRows 결과, h = 고점을 보는 거래일 수
// → {atr 마지막 날 ATR 14(달러), now 그 값의 종가 대비 %, med 최근 252거래일 가운데 값 %(60일이 안 되면 null), n 가운데 값에 쓴 날 수, m 비율에 쓴 날 수,
//    rows [{w, x 폭 ÷ now, xm 폭 ÷ med, in 그날까지 h 거래일의 가장 높은 종가보다 종가가 w% 이상 낮았던 날의 비율(60일이 안 되면 null)}]} 또는 null(15거래일이 안 됨)
const TRL_YEAR = 252, TRL_WMIN = 60;
function trlWide(R, h) {
  const F = typeof document === "undefined" ? require("./indicators.js").atrOf : atrOf, A = F(R), last = R.length - 1; if (last < 0 || A[last] == null || !(A[last] > 0)) return null;
  const from = Math.max(0, R.length - TRL_YEAR), P = [], G = [];
  for (let i = from; i <= last; i++) {
    if (A[i] != null) P.push(A[i] / R[i].c * 100);
    if (i >= h - 1) { let t = 0; for (let k = i - h + 1; k <= i; k++) if (R[k].c > t) t = R[k].c; G.push(R[i].c / t); }
  }
  P.sort((a, b) => a - b); const c = P.length >> 1, med = P.length < TRL_WMIN ? null : P.length % 2 ? P[c] : (P[c - 1] + P[c]) / 2, now = A[last] / R[last].c * 100;
  return { atr: A[last], now, med, n: P.length, m: G.length, rows: TRL_WS.map(w => ({ w, x: w / now, xm: med ? w / med : null, in: G.length < TRL_WMIN ? null : G.filter(g => g <= 1 - w / 100 + 1e-12).length / G.length })) };
}
if (typeof module !== "undefined") module.exports = { trlWide, trlLive, TRL_WS, TRL_HS, trlPick, trlOne, trlCalc, trlNow, trlStart, trlMine };

if (typeof document !== "undefined" && typeof window !== "undefined") (function () {
  const KEY = "chart-trail"; let S = trlPick(null), shown = "", key = "";
  const read = () => { try { S = trlPick(localStorage.getItem(KEY)); } catch (e) { /* 처음 값으로 */ } }; read();
  const add = (to, tag, text, c) => { const x = document.createElement(tag); if (c) x.className = c; if (text != null) x.textContent = text; to.appendChild(x); return x; };
  const usd = v => "$" + v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }), DN = w => "\u2212" + w + "%", per = r => Math.round(r * 100) + "%";
  const pct = v => { const t = Math.abs(v).toFixed(1); return (t === "0.0" ? "" : v > 0 ? "+" : "\u2212") + t + "%"; }, tone = v => "num " + (Math.abs(v) < 0.05 ? "" : v > 0 ? "up" : "down");
  // 산 기록으로 본 그 종목의 보유 → null(산 기록이 없거나 모두 팔았음) | {why 셈하지 않는 이유} | {d, n, to, avg 평균 단가}
  window.trlHold = (sym, end) => {
    if (typeof bylClean !== "function" || typeof bylCalc !== "function" || typeof slgClean !== "function" || !end) return null;
    const load = (k, f) => { try { return f(JSON.parse(localStorage.getItem(k)) || []).filter(x => x.sym === sym); } catch (e) { return []; } }, buys = load(BYL_KEY, bylClean); if (!buys.length) return null;
    const sells = load(SLG_KEY, slgClean), m = typeof indexInfo !== "undefined" && indexInfo && indexInfo.tickers ? indexInfo.tickers.find(t => t.sym === sym) : null, sp = m && m.splits, r = bylCalc(buys, sells, () => sp, () => null, bylHow())[0];
    if (r.over) return { why: "산 기록보다 판 기록이 많습니다" }; if (!(r.qty > 0) || !(r.avg > 0)) return null;
    const px = typeof window.sphPx === "function" ? window.sphPx(sym, end) : end.c;
    if (Math.abs(px / end.c - 1) > 1e-9 || (sp || []).some(z => z.date > end.d)) return { why: "저장된 종가가 주식 분할 앞의 값입니다" };
    const first = buys.reduce((a, x) => (x.d < a ? x.d : a), "9999"), o = trlStart(buys, sells.filter(x => (x.t || x.d) >= first), d => bylSplit(sp, d));
    return o ? Object.assign(o, { avg: r.avg }) : null;
  };
  window.trlLiveOf = (sym, end, top, w) => { const g = typeof window.watchNowGet === "function" ? window.watchNowGet(sym) : null; return trlLive(top, w, end, g, Date.now(), g && typeof zoneParts === "function" ? zoneParts(new Date(g.at), "America/New_York") : null); };
  // 저장된 마지막 날 뒤로 끝난 거래일 가운데 빠진 날 수(오늘은 세지 않음)
  window.trlGone = day => { const t = typeof zoneParts === "function" ? zoneParts(new Date(), "America/New_York").ymd : ""; let n = 0; if (day && t && typeof isTradingDay === "function" && typeof shiftDay === "function") for (let d = shiftDay(day, 1), i = 0; d < t && i < 60; d = shiftDay(d, 1), i++) if (isTradingDay(d)) n++; return n; };
  // "지금 가격으로" 줄 — 지금 가격이 새로 올 때마다 이 줄의 글자만 바꾼다(표는 그대로)
  let LV = [];
  const liveRow = (to, top, own, end) => { const p = add(to, "p", "", "cddn tllive"); p.setAttribute("aria-live", "off"); p.hidden = true; LV.push({ p, top, own, end }); };
  function live() {
    LV.forEach(({ p, top, own, end }) => {
      const r = window.trlLiveOf(shown, end, top, S.w); let t = "";
      if (r && r.why) t = "지금 가격으로는 셈하지 않았습니다: " + r.why + ".";
      else if (r) {
        const n = window.trlGone(end.d);
        t = "지금 가격으로: " + usd(r.px) + "(" + cddHm(r.at) + " 한국시간 " + (r.live ? "실시간 참고 호가" : "15분 늦은 체결가") + ")는 그 고점에서 " + pct(r.gap) + (r.under ? "로 " + usd(r.line) + "보다 이미 아래입니다." : "이고, " + usd(r.line) + "까지 " + pct(r.room) + " 남았습니다.");
        if (r.next) t += " 고점보다 위라서, 이 값에 마감하면 " + S.w + "% 아래 가격은 " + usd(r.next) + "로 올라갑니다.";
        if (own) { const u = TRL_WS.filter(w => window.trlLiveOf(shown, end, top, w).under); t += u.length ? " 지금 이미 아래인 폭: " + u.map(DN).join(" · ") + "." : " 다섯 폭 모두 아직 닿지 않았습니다."; }
        if (n) t += " 단, 저장된 종가가 " + end.d + "까지라 그 뒤 " + n + "거래일의 종가는 고점에 들어 있지 않습니다.";
      }
      if (p.textContent !== t) p.textContent = t; p.hidden = !t;
    });
  }
  function make() {
    const st = document.createElement("style"), B = "#chartTrl";
    st.textContent = B + "{align-items:stretch}" + B + " .tlbig{font-size:15px;color:var(--ink);font-weight:500}" + B + " .tlh{font-size:13px;color:var(--ink);font-weight:600;margin-top:6px}" + B + " .tlout{display:flex;flex-direction:column;gap:8px}"
      + B + " .seg{align-self:flex-start;background:var(--bg);max-width:100%}" + B + " .seg button{min-height:40px;padding:6px 12px}" + B + " .seg button:disabled{opacity:.4;cursor:default}"
      + "@media (max-width:339.98px){" + B + " .seg button{padding:6px 9px}}"   // 2026-12-29 05:31 개발 작업: 320px 에서 "−5% … −30%" 단추 줄이 화면보다 3.9px 넓어 페이지가 옆으로 밀리던 것
      + B + " table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:13px}" + B + " th," + B + " td{padding:7px 2px;text-align:right;border-bottom:1px solid var(--line);font-weight:500;vertical-align:top;overflow-wrap:anywhere}" + B + " thead th{font-size:12px;color:var(--soft)}"
      + B + " thead th[data-on]," + B + " tr[data-on] th{color:var(--ink);font-weight:700}" + B + " th:first-child{text-align:left;width:34%}" + B + " .tlw th:first-child{width:25%}" + B + " .tlm th:first-child{width:18%}" + B + " td small," + B + " th small{display:block;font-family:var(--body);font-size:10.5px;font-weight:400;color:var(--muted);line-height:1.35}";
    document.head.appendChild(st);
    const box = document.createElement("section"); box.id = "chartTrl"; box.className = "cdd"; box.setAttribute("aria-label", "고점에서 떨어지면 팔았다면");
    box.addEventListener("click", e => { const b = e.target.closest("[data-trlw],[data-trlh]"); if (!b || b.disabled) return; if (b.dataset.trlw) S.w = +b.dataset.trlw; else S.h = +b.dataset.trlh; try { localStorage.setItem(KEY, S.w + "|" + S.h); } catch (x) { /* 기억만 못 함 */ } results(box); });
    return box;
  }
  // 제목·단추는 종목이 바뀔 때만 새로 만든다(누른 단추의 초점이 사라지지 않게)
  function paint() {
    if (typeof books === "undefined" || typeof state === "undefined") return;
    const after = ["chartFlp", "chartFee", "chartDcl", "chartBtr", "chartRch", "chartDd"].map(i => document.getElementById(i)).find(Boolean); if (!after || !after.parentNode) return;
    const box = document.getElementById("chartTrl") || make(); if (after.nextElementSibling !== box) after.after(box);
    const sym = state.sym; if (!sym || !books[sym] || !rchRows(books[sym].rows).length) { box.hidden = true; box.textContent = ""; shown = ""; return; }
    box.hidden = false;
    if (shown !== sym) {
      shown = sym; key = ""; box.textContent = ""; add(box, "b", "고점에서 떨어지면 팔았다면 · " + sym); add(box, "p", "", "tlbig");
      const seg = (name, L) => { add(box, "p", name, "tlh"); const g = add(box, "div", null, "seg"); g.setAttribute("role", "group"); g.setAttribute("aria-label", name); L.forEach(([t, k, v]) => { const b = add(g, "button", t); b.type = "button"; b.dataset[k] = String(v); }); };
      seg("산 뒤 가장 높았던 종가에서 이만큼 떨어지면 팔기", TRL_WS.map(w => [DN(w), "trlw", w])); seg("지켜본 기간", TRL_HS.map(([t, h]) => [t, "trlh", h]));
      add(box, "div", null, "tlout").setAttribute("aria-live", "polite"); { const go = add(box, "button", "비교 탭에서 관심종목 전체와 보기", "wbtn"); go.type = "button"; go.id = "chartTrlGo"; }   // 누르면 trailcmp.js 가 연다(2026-12-25)
      add(box, "small", "", "tlfoot");
    }
    results(box);
  }
  // 산 기록이 있는 종목만: 지금 들고 있는 것을 처음 산 날부터의 고점으로 본 자리
  function mine(out, R, end, H) {
    add(out, "p", "내가 산 날부터 보면", "tlh"); if (H.why) { add(out, "p", H.why + ". 그래서 내가 산 날부터의 고점은 셈하지 않았습니다.", "cddw"); return; }
    const M = trlMine(R, H.d, S.w); if (!M) { add(out, "p", "산 날(" + H.d + ")이 저장된 마지막 종가(" + end.d + ")보다 뒤라 아직 셀 수 없습니다.", "cddw"); return; }
    const box = add(out, "div", null, "tlout"); box.id = "chartTrlMine";
    add(box, "p", "산 뒤 가장 높은 종가는 " + usd(M.top) + "(" + M.d + "), 거기서 " + S.w + "% 아래는 " + usd(M.line) + "입니다. 마지막 종가 " + usd(end.c) + "(" + end.d + ")는 그 고점에서 " + pct((end.c / M.top - 1) * 100) + (end.c <= M.line ? "로 이미 그 아래입니다." : "이고, 그 가격까지 " + pct((M.line / end.c - 1) * 100) + " 남았습니다."));
    liveRow(box, M.top, true, end);
    const t = add(box, "table", null, "tlm"); t.setAttribute("aria-label", "내가 산 날부터의 고점으로 본 폭마다의 가격"); const hr = add(add(t, "thead"), "tr"), b = add(t, "tbody");
    [["폭", ""], ["그 가격", "지금 종가에서"], ["평균 단가와", usd(H.avg)], ["처음 닿은 날", "그때 가격"]].forEach(([a, c]) => { const h = add(hr, "th", a); h.scope = "col"; if (c) add(h, "small", c); });
    TRL_WS.forEach(w => { const x = trlMine(R, H.d, w), tr = add(b, "tr"), room = (x.line / end.c - 1) * 100, g = (x.line / H.avg - 1) * 100; if (w === S.w) tr.dataset.on = "1"; add(tr, "th", DN(w)).scope = "row";
      add(add(tr, "td", usd(x.line), "num"), "small", end.c <= x.line ? "이미 그 아래" : pct(room)); add(tr, "td", pct(g), tone(g)); const td = add(tr, "td", x.hit ? x.hit.d.slice(2).replace(/-/g, "/") : "없음", "num"); if (x.hit) add(td, "small", usd(x.hit.px)); });
    add(box, "p", "산 기록으로 셈했습니다. " + (H.n > 1 ? H.n + "번 나눠 산 것은 처음 산 날(" + H.d + ")부터 보고, " : "산 날(" + H.d + ")부터 보고, ") + "모두 판 뒤 다시 샀으면 다시 산 날부터입니다. 산 가격이 아니라 그날 종가부터 견줍니다. 처음 닿은 날은 규칙대로였다면 팔렸을 날이며, 지금도 들고 있으므로 고점은 그 뒤로도 계속 셉니다.");
    if (M.cut) add(box, "p", "산 날이 저장된 첫날(" + R[0].d + ")보다 앞이라 그날부터 셌습니다. 실제 고점은 더 높을 수 있습니다.", "cddw");
  }
  // 폭 다섯 개가 이 종목의 하루 폭으로 몇 배인지
  const TX = v => v.toFixed(1) + "배";
  function wide(out, R, end, h, name) {
    add(out, "p", "이 종목에게 넓은 폭인가", "tlh"); const D = trlWide(R, h); if (!D) { add(out, "p", "저장 일봉이 " + R.length + "거래일뿐이라 하루 폭을 셈할 수 없습니다.", "cddw"); return; }
    const box = add(out, "div", null, "tlout"), per1 = v => v.toFixed(1) + "%", yr = D.n >= TRL_YEAR ? "지난 1년" : "저장된 " + D.n + "거래일", cur = D.rows.find(x => x.w === S.w), r = D.med ? D.now / D.med : 0; box.id = "chartTrlWide";
    add(box, "p", "요즘 하루 폭(ATR 14, " + end.d + " 종가까지)은 " + usd(D.atr) + ", 종가의 " + per1(D.now) + "입니다" + (D.med ? "(" + yr + " 가운데 값 " + per1(D.med) + (r >= 1.1 ? "보다 큼" : r <= 0.9 ? "보다 작음" : "와 비슷함") + ")" : "") + ". " + DN(S.w) + "는 요즘 하루 폭의 " + TX(cur.x) + "입니다." + (cur.x < 1 ? " 하루 움직임만으로도 닿을 수 있는 폭입니다." : ""));
    const t = add(box, "table", null, "tlw"); t.setAttribute("aria-label", "폭마다 하루 폭의 몇 배인지와 고점에서 그만큼 내려와 있던 날"); const hr = add(add(t, "thead"), "tr"), b = add(t, "tbody");
    [["폭", ""], ["요즘 하루 폭의", "ATR 14"], ["보통 때의", D.n >= TRL_YEAR ? "1년 가운데 값" : "가운데 값"], ["내려와 있던 날", name + " 고점에서"]].forEach(([a, c]) => { const x = add(hr, "th", a); x.scope = "col"; if (c) add(x, "small", c); });
    D.rows.forEach(x => { const tr = add(b, "tr"); if (x.w === S.w) tr.dataset.on = "1"; add(tr, "th", DN(x.w)).scope = "row"; add(tr, "td", TX(x.x), "num"); add(tr, "td", x.xm == null ? "–" : TX(x.xm), "num"); add(tr, "td", x.in == null ? "–" : per(x.in), "num"); });
    add(box, "p", "거꾸로 요즘 하루 폭의 2배 · 3배 · 4배는 이 종목에서 " + [2, 3, 4].map(k => "\u2212" + (D.now * k).toFixed(1) + "%").join(" · ") + "입니다. 같은 " + S.w + "%라도 하루 폭이 큰 종목은 더 쉽게 닿습니다. 하루 폭은 고가 · 저가 · 전날 종가로 잰 하루 움직임의 14일 평균입니다. 내려와 있던 날은 " + (D.m >= TRL_WMIN ? "최근 " + D.m + "거래일 가운데 " : "") + "종가가 그날까지 " + h + "거래일의 가장 높은 종가보다 그만큼 이상 낮았던 날의 비율이며, 며칠씩 이어지므로 서로 독립이 아닙니다. 알맞은 배수를 정해 주는 표가 아닙니다.");
    if (D.med == null || D.m < TRL_WMIN) add(box, "p", "저장 일봉이 짧아 60거래일이 안 되는 칸은 비워 두었습니다.", "cddw");
  }
  function results(box) {
    const rows = books[shown].rows, R = rchRows(rows), end = R[R.length - 1], H = window.trlHold(shown, end), k = [shown, S.w, S.h, R.length, R[0].d, end.d, end.c, JSON.stringify(H)].join("|"); if (k === key) return; key = k;
    const big = box.querySelector(".tlbig"), out = box.querySelector(".tlout"); big.textContent = ""; out.textContent = ""; LV = [];
    const all = TRL_HS.map(([name, h]) => ({ name, T: trlCalc(rows, S.w, h) })), cur = all.find(x => x.T.h === S.h && x.T.ok) || all.filter(x => x.T.ok).pop();
    box.querySelectorAll("[data-trlw]").forEach(b => b.setAttribute("aria-pressed", String(+b.dataset.trlw === S.w)));
    box.querySelectorAll("[data-trlh]").forEach(b => { const x = all.find(y => String(y.T.h) === b.dataset.trlh); b.disabled = !x.T.ok; b.setAttribute("aria-pressed", String(x === cur)); });
    box.querySelector(".tlfoot").textContent = "저장된 날마다 그날 종가에 샀다고 놓았습니다. 파는 가격은 산 날부터 전날까지의 가장 높은 종가에서 " + S.w + "% 아래이고, 시가가 이미 그 아래면 시가에, 장중 저가가 닿으면 그 가격에 판 것으로 셈합니다(실제로는 더 낮은 값에 팔릴 수 있음). 판 뒤에는 다시 사지 않고 기간 끝까지 현금으로 둡니다. 시간외 가격·수수료·세금·환율·배당은 넣지 않았습니다. 가격: 저장된 확정 일봉(분할 조정, 배당 미반영) " + R[0].d + " ~ " + end.d + ". 하루 차이로 산 날끼리는 기간이 거의 겹쳐 서로 독립이 아닙니다. 지난 기록일 뿐 앞으로의 결과가 아니며, 폭을 권하거나 매수·매도를 추천하지 않습니다. 파란 줄은 차트 · 관심종목 탭을 보는 동안 1분마다 받는 지금 가격(마감 전 값)을 저장된 종가의 고점에 대 본 것입니다(출처: Stock Relay 커넥터의 Alpaca).";
    if (!cur) { big.textContent = "아직 셀 수 없습니다"; add(out, "p", "저장 일봉이 " + R.length + "거래일뿐이라 표본이 부족합니다.", "cddw"); return; }
    const T = cur.T, say = v => add(big, "span", pct(v), tone(v)), tx = t => big.appendChild(document.createTextNode(t));
    tx(cur.name + " 결과의 가운데 값: " + DN(S.w) + "에 팔았다면 "); say(T.rule.med); tx(", 그대로 들었다면 "); say(T.hold.med);
    add(out, "p", "산 날 " + T.n + "일 가운데 " + T.sold + "일(" + per(T.sold / T.n) + ")이 " + cur.name + " 안에 팔렸습니다." + (T.sold ? " 판 가격보다 기간 끝이 더 낮아 내림을 피한 날이 " + T.less + "일, 더 높아 오름을 놓친 날이 " + T.miss + "일입니다." : ""));
    if (T.gap) add(out, "p", "팔린 " + T.sold + "일 가운데 " + T.gap + "일은 시가부터 정한 가격 아래여서, 고점에서 " + S.w + "%보다 더 떨어진 값에 팔렸습니다.", "cddw");
    const N = trlNow(R, T.h, S.w); add(out, "p", "지금 대 보면: 최근 " + N.n + "거래일의 가장 높은 종가는 " + usd(N.top) + "(" + N.d + "), 거기서 " + S.w + "% 아래는 " + usd(N.line) + "입니다. 마지막 종가 " + usd(end.c) + "(" + end.d + ")는 고점에서 " + pct((end.c / N.top - 1) * 100) + "입니다."); liveRow(out, N.top, false, end);
    const head = (t, L) => { const r = add(add(t, "thead"), "tr"); L.forEach(([a, b, on]) => { const h = add(r, "th", a); h.scope = "col"; if (b) add(h, "small", b); if (on) h.dataset.on = "1"; }); return add(t, "tbody"); };
    if (H) mine(out, R, end, H);
    wide(out, R, end, T.h, cur.name);
    add(out, "p", DN(S.w) + " 규칙, 기간마다", "tlh"); const t = add(out, "table"); t.setAttribute("aria-label", DN(S.w) + " 규칙을 기간마다 셈한 값");
    const tb = head(t, [["", ""]].concat(all.map(x => [x.name, x.T.ok ? "산 날 " + x.T.n + "일" : "짧음", x === cur])));
    const line = (name, note, f) => { const tr = add(tb, "tr"), th = add(tr, "th", name); th.scope = "row"; if (note) add(th, "small", note); all.forEach(x => { const v = x.T.ok ? f(x.T) : null; if (!v) { add(tr, "td", "–", "num"); return; } const td = add(tr, "td", v[0], v[2] || "num"); if (v[1]) add(td, "small", v[1]); }); }, P = v => [pct(v), "", tone(v)];
    line("팔았다면", "가운데 값", x => P(x.rule.med)); line("그대로 들었다면", "가운데 값", x => P(x.hold.med)); line("팔았다면", "가장 나빴던 때", x => P(x.rule.low)); line("그대로 들었다면", "가장 나빴던 때", x => P(x.hold.low));
    line("팔린 날", "", x => [per(x.sold / x.n)]); line("팔릴 때까지", "가운데 값, 거래일", x => (x.sold ? [+x.days.toFixed(1) + "일"] : null));
    line("내림을 피한 날", "끝이 판 가격보다 낮음", x => [per(x.less / x.n)]); line("오름을 놓친 날", "끝이 판 가격보다 높음", x => [per(x.miss / x.n)]);
    const ci = (x, s) => (x.apart.ci ? per(x.apart.ci[s][0]) + "~" + per(x.apart.ci[s][1]) : "표본 부족");
    line("겹치지 않게: 피함", "95% 구간", x => [x.apart.less + "/" + x.apart.n + "번", ci(x, "less")]); line("겹치지 않게: 놓침", "95% 구간", x => [x.apart.miss + "/" + x.apart.n + "번", ci(x, "miss")]);
    const few = all.filter(x => x.T.ok && !x.T.apart.ci).map(x => x.name), no = all.filter(x => !x.T.ok).map(x => x.name);
    if (few.length) add(out, "p", few.join("·") + "은 서로 겹치지 않는 기간이 " + TRL_NMIN + "번이 안 돼 표본이 부족합니다. 한두 번의 큰 흐름에 좌우된 값입니다.", "cddw");
    if (no.length) add(out, "p", no.join("·") + "은 저장 일봉(" + R.length + "거래일)이 짧아 셀 수 없습니다.", "cddw");
    add(out, "p", "폭을 바꾸면 (" + cur.name + ")", "tlh"); const t2 = add(out, "table", null, "tlw"); t2.setAttribute("aria-label", "폭마다 셈한 값");
    const b2 = head(t2, [["폭", ""], ["팔린 날", ""], ["가운데 값", "결과"], ["가장 나쁨", "결과"], ["피함", "놓침"]]);
    TRL_WS.map(w => (w === S.w ? T : trlCalc(rows, w, T.h))).forEach(x => { const tr = add(b2, "tr"); if (x.w === S.w) tr.dataset.on = "1"; add(tr, "th", DN(x.w)).scope = "row"; add(tr, "td", per(x.sold / x.n), "num"); add(tr, "td", pct(x.rule.med), tone(x.rule.med)); add(tr, "td", pct(x.rule.low), tone(x.rule.low)); add(add(tr, "td", per(x.less / x.n), "num"), "small", "놓침 " + per(x.miss / x.n)); });
    const tr = add(b2, "tr"); add(tr, "th", "그대로").scope = "row"; add(tr, "td", "–", "num"); add(tr, "td", pct(T.hold.med), tone(T.hold.med)); add(tr, "td", pct(T.hold.low), tone(T.hold.low)); add(tr, "td", "–", "num");
    add(out, "p", "가장 좋은 폭을 고르는 표가 아닙니다. 지난 기록에 맞춰 고른 폭은 앞으로 맞지 않기 쉽습니다. 크게 오른 종목은 덜 팔수록, 크게 내린 종목은 빨리 팔수록 좋아 보이는 것이 당연합니다.", "cddw");
    live();
  }
  setInterval(() => { const box = document.getElementById("chartTrl"); if (document.hidden || typeof currentTab === "undefined" || currentTab !== "chart" || !box || box.hidden || !shown) return; try { live(); } catch (e) { /* 다음에 */ } }, 3000);   // 받아 둔 값을 읽기만 한다
  window.paintChartTrl = paint; addEventListener("load", () => { try { paint(); } catch (e) { /* 다음에 그릴 때 */ } });   // 산 기록 파일(buylog.js)이 뒤에 불려도 빠지지 않게
  addEventListener("storage", e => { if (e.key !== null && ![KEY, "buy-log-v1", "sell-log-v1", "buy-log-how"].includes(e.key)) return; read(); const box = document.getElementById("chartTrl"); if (box && shown && !box.hidden && books[shown]) { try { results(box); } catch (x) { /* 다음에 그릴 때 */ } } });   // 백업 되살리기
  if (typeof window.paintChartMon === "function") { const prev = window.paintChartMon; window.paintChartMon = function () { try { prev(); } finally { try { paint(); } catch (e) { /* 이 칸이 실패해도 차트는 그대로 */ } } }; }
})();
