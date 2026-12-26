// mytrades.js — 차트 탭 실시간 차트의 "내가 산 날 · 판 날" 표시 (2026-12-24 개발 작업).
// 관심종목 탭 "산 기록"(buylog.js) · "판 기록"(selllog.js)에 적은 것을, 그 종목 차트의 그날 봉 위 실제 거래 가격 자리에 ▲(산 것) · ▼(판 것)로 찍고, 차트 아래에 같은 목록을 보인다.
// 5일 · 1개월 · 3개월 · 1년 · 5년 차트에만 찍는다. 기록에는 날짜만 있고 시각이 없어 1분 · 5분 · 15분 차트에는 찍지 않는다. 5일 · 1개월(30분 · 1시간 봉)에서는 그날 정규장 한가운데 봉에 찍는다 — 화면에 그렇게 적는다(빼지 말 것).
// 자리: 그날 봉. 쉬는 날을 적었으면 그 앞 거래일(TMK_GAP 일 안). 5년(주봉)은 그날이 든 주. 판 것은 결제일이 아니라 판 날(t). 보이는 기간 앞 · 뒤의 것은 찍지 않고 건수만 적는다.
// 분할: 24시간 봉(Stock Relay)은 모든 길이가 분할 조정 값이라 기록의 가격 ÷ 비율, 주 수 × 비율(2026-12-24 15:5x 부터 5일 · 1개월도). 정규장 방식(Twelve Data 분봉)에서만 평균 단가를 그 봉 날짜의 단위로 되돌린다.
// 기록을 옮겨 그릴 뿐이다 — 잘 샀는지 못 샀는지, 언제 사고팔라는 말은 만들지 않는다(고정 규칙 1-6). 커넥터·db 를 부르지 않고 기록을 바꾸지 않는다. 글자는 textContent 로만.
// intraday.js 의 draw() 가 tmkDraw(가격 눈금)를, readout() 이 tmkRead(짚은 봉)를 부른다. 두 함수가 없거나 실패해도 차트는 그대로다. 켜고 끔은 이 기기 localStorage "chart-mytrades"(TMK_KEY)에 남고 mybackup.js BAK_PICKS 로 백업된다.
// selllog.js 다음, mybackup.js 앞에 불러온다. tmkList · tmkPlace · tmkMarks 는 node 로 테스트할 수 있다.
// 2026-12-24 14:0x: "내 평균 단가 선"(tmkSteps · tmkAvgLine). 기록이 바뀐 날마다 그날까지의 기록만으로 buylog.js bylCalc 를 불러 평균 단가를 셈하고, 차트에 계단 선으로 긋는다. 셈법(이동평균 · 먼저 산 것부터)은 bylHow() 를 따른다. 모두 판 동안은 선이 없다.
// 선은 모든 봉 길이에 긋는다. 1분 · 5분 · 15분은 산 시각을 몰라 그날 첫 봉부터 바뀐 값으로 긋는다(화면에 적음). 이 선에는 수수료 · 환전 비용을 넣지 않는다. 켜고 끔은 "chart-mytrades-avg"(TMK_AKEY).
// 2026-12-24 15:1x: "비용까지 본전" 점선 = 평균 단가 × tmkEven. 셈은 buylog.js bylCost 의 even, 비율은 window.slpRates(차트 탭 "사고팔 때 드는 비용" 칸에 적은 것)를 그릴 때 읽기만 한다. 적은 것이 없거나 잘못됐으면 긋지 않는다(비율을 지어내지 않는다). 켜고 끔은 "chart-mytrades-even"(TMK_EKEY).
const TMK_EKEY = "chart-mytrades-even", TMK_NEAR = 3;
const TMK_AKEY = "chart-mytrades-avg", TMK_AVG = "#D4F25A";
const TMK_KEY = "chart-mytrades", TMK_GAP = 5, TMK_SHOW = 5, TMK_BUY = "#FFFFFF", TMK_SELL = "#FFA94D";
// 한 종목의 기록 → [{buy, d 거래한 날, q 주 수, p 가격(달러), k 그 뒤 분할 비율}] (옛날이 앞, 같은 날이면 산 것이 앞)
function tmkList(sym, buys, sells, splits) {
  const K = d => (Array.isArray(splits) ? splits : []).reduce((m, z) => (z && z.date > d && z.ratio > 0 ? m * z.ratio : m), 1);
  return buys.filter(x => x.sym === sym).map(x => ({ buy: true, d: x.d, q: x.q, p: x.p, k: K(x.d) }))
    .concat(sells.filter(x => x.sym === sym).map(x => { const d = x.t || x.d; return { buy: false, d, q: x.q, p: x.s, k: K(d) }; }))
    .sort((a, b) => (a.d !== b.d ? (a.d < b.d ? -1 : 1) : (b.buy ? 1 : 0) - (a.buy ? 1 : 0)));
}
// 날짜 d 가 놓일 봉 번호. rows = [{t: "YYYY-MM-DD HH:MM:SS"(뉴욕)}] 옛날이 앞, kind = "week" | "day" | "intra". 앞이면 -1, 뒤면 -2, 자리가 없으면 -3
function tmkPlace(rows, d, kind) {
  const day = i => rows[i].t.slice(0, 10), gap = i => (Date.parse(d) - Date.parse(day(i))) / 86400000, n = rows.length;
  if (kind !== "intra") {
    let k = -1; for (let i = 0; i < n && day(i) <= d; i++) k = i;
    if (k < 0) return -1; if (kind === "week") return gap(k) < 7 ? k : k === n - 1 ? -2 : -3;
    return k === n - 1 && gap(k) > 0 ? -2 : gap(k) <= TMK_GAP ? k : -3;
  }
  const G = []; rows.forEach((r, i) => { const hm = r.t.slice(11, 16); if (hm < "09:30" || hm >= "16:00") return; const g = G[G.length - 1]; if (g && g.d === day(i)) g.ix.push(i); else G.push({ d: day(i), ix: [i] }); });
  let k = -1; G.forEach((g, i) => { if (g.d <= d) k = i; }); if (k < 0) return -1; const off = (Date.parse(d) - Date.parse(G[k].d)) / 86400000;
  if (k === G.length - 1 && off > 0) return -2; return off <= TMK_GAP ? G[k].ix[Math.floor((G[k].ix.length - 1) / 2)] : -3;
}
// 기록 → 차트에 찍을 자리 {marks: [{i, buy, p 평균 가격(여러 건이면 주 수로 가중), q 주 수 합, n 건수}], before, after, none}. adj = 봉이 분할 조정 값인지
function tmkMarks(list, rows, kind, adj) {
  const out = { marks: [], before: 0, after: 0, none: 0 }, by = {}; if (!rows.length) return out;
  list.forEach(x => {
    const i = tmkPlace(rows, x.d, kind); if (i === -1) { out.before++; return; } if (i === -2) { out.after++; return; } if (i < 0) { out.none++; return; }
    const k = adj ? x.k : 1, id = i + (x.buy ? "b" : "s"), m = by[id] || (by[id] = { i, buy: x.buy, q: 0, usd: 0, n: 0 }); m.q += x.q * k; m.usd += x.q * x.p; m.n++;
  });
  out.marks = Object.keys(by).map(k => { const m = by[k]; return { i: m.i, buy: m.buy, p: m.usd / m.q, q: m.q, n: m.n }; }).sort((a, b) => a.i - b.i || (b.buy ? 1 : 0) - (a.buy ? 1 : 0));
  return out;
}
// 한 종목의 평균 단가가 바뀐 날마다 [{d, avg 그날 거래를 마친 뒤 평균 단가(지금까지의 분할 반영) 또는 null(모두 팖), qty 남은 주 수, over 산 것보다 더 판 주 수, early 첫 산 날보다 앞선 판 건수}] (옛날이 앞)
// calc = buylog.js 의 bylCalc. 날마다 그날까지의 기록만 넣으므로 뒤에 산 것이 앞의 선을 바꾸지 않는다
function tmkSteps(sym, buys, sells, splits, how, calc) {
  const B = buys.filter(x => x.sym === sym), S = sells.filter(x => x.sym === sym), T = x => x.t || x.d; if (!B.length) return [];
  const first = B.reduce((m, x) => (x.d < m ? x.d : m), "9999"), days = [...new Set(B.map(x => x.d).concat(S.map(T).filter(d => d >= first)))].sort();
  return days.map(d => { const r = calc(B.filter(x => x.d <= d), S.filter(x => T(x) <= d), () => splits, () => null, how)[0]; return { d, avg: r.qty > 0 ? r.avg : null, qty: r.qty, over: r.over, early: r.early }; });
}
// 계단 → 봉마다의 값 {v: [값 또는 null], on 마지막 계단이 보이는 봉 안에 들었는지}. kind = "week" | "day" | "intra" | "min". adj = 봉이 분할 조정 값인지(아니면 그 봉 날짜의 가격 단위로 되돌린다)
function tmkAvgLine(steps, rows, kind, adj, splits) {
  const n = rows.length, v = new Array(n).fill(null), day = i => rows[i].t.slice(0, 10); let on = false; if (!n || !steps.length) return { v, on };
  const at = d => { if (kind !== "min") { const i = tmkPlace(rows, d, kind); if (i >= 0) return i; } for (let i = 0; i < n; i++) if (kind === "min" ? day(i) >= d : day(i) > d) return i; return n; };
  const from = steps.map(s => at(s.d)); let k = -1;
  for (let i = 0; i < n; i++) { while (k + 1 < steps.length && from[k + 1] <= i) k++; if (k < 0 || steps[k].avg == null) continue; v[i] = steps[k].avg * (adj ? 1 : (splits || []).reduce((m, z) => (z && z.date > day(i) && z.ratio > 0 ? m * z.ratio : m), 1)); }
  on = k === steps.length - 1; return { v, on };
}
// 본전 가격 ÷ 평균 단가(1 이상) 또는 null. z = {b, f, s} 살 때 · 팔 때 수수료와 환전 비율(%), cost = buylog.js 의 bylCost
function tmkEven(z, cost) { const r = z ? cost(1, 1, 1, z, null, null) : null; return r && r.even >= 1 && isFinite(r.even) ? r.even : null; }
if (typeof module !== "undefined") module.exports = { TMK_GAP, tmkList, tmkPlace, tmkMarks, tmkSteps, tmkAvgLine, tmkEven };

if (typeof document !== "undefined" && typeof window !== "undefined") (function () {
  const rt = document.getElementById("rtBox"); if (!rt || typeof bylClean !== "function" || typeof slgClean !== "function") return;
  const KIND = { "5d": "intra", "1mo": "intra", "3mo": "day", "1y": "day", "5y": "week" }, NAME = { "1min": "1분", "5min": "5분", "15min": "15분", "5d": "5일", "1mo": "1개월", "3mo": "3개월", "1y": "1년", "5y": "5년" };
  const raw = k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, symNow = () => (typeof state !== "undefined" && state.sym) || "";
  let show = raw(TMK_KEY) !== "0", avgOn = raw(TMK_AKEY) !== "0", evenOn = raw(TMK_EKEY) !== "0", ainfo = null, all = false, painted = "", info = null, memo = { key: null, list: [], steps: [], sp: null };
  const howNow = () => (typeof bylHow === "function" ? bylHow() : "avg");
  // 적어 둔 비율 {none, bad, blank, m 본전 ÷ 평균 단가 또는 null}. 칸이 없으면 null
  const feeNow = () => { const F = typeof window.slpRates === "function" && typeof bylCost === "function" ? window.slpRates() : null; return F ? { none: F.none, bad: F.bad, blank: F.blank, m: F.none || F.bad ? null : tmkEven(F.c, bylCost) } : null; };
  // 지금 종목의 기록. 저장된 글자가 그대로면 다시 셈하지 않는다(차트를 짚을 때마다 불린다)
  function listOf(sym) {
    const a = raw(BYL_KEY), b = raw(SLG_KEY), m = typeof indexInfo !== "undefined" && indexInfo && indexInfo.tickers ? indexInfo.tickers.find(t => t.sym === sym) : null, sp = m && m.splits, key = [sym, a, b, JSON.stringify(sp || null), howNow()].join("|");
    if (memo.key !== key) { const J = s => { try { return JSON.parse(s); } catch (e) { return []; } }; const B0 = bylClean(J(a)), S0 = slgClean(J(b)); memo = { key, list: tmkList(sym, B0, S0, sp), steps: typeof bylCalc === "function" ? tmkSteps(sym, B0, S0, sp, howNow(), bylCalc) : [], sp }; }
    return memo.list;
  }
  const el = (to, tag, cls, text) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; to.appendChild(x); return x; };
  const pct = r => { const v = Math.abs(r * 100).toFixed(1); return v === "0.0" ? "0.0%" : v + "% " + (r > 0 ? "위" : "아래"); };
  const usd = v => "$" + v.toLocaleString("en-US", { minimumFractionDigits: v < 1 ? 4 : 2, maximumFractionDigits: v < 1 ? 4 : 2 }), qty = v => v.toLocaleString("en-US", { maximumFractionDigits: 4 }) + "주", ymd = d => d.slice(2).replace(/-/g, "/");
  const st = document.createElement("style"), B = "#tmkBox";
  st.textContent = B + "{display:flex;flex-direction:column;gap:8px;border-top:1px dashed var(--line);padding-top:10px}" + B + "[hidden]{display:none}"
    + B + " .tmh{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:6px 10px}" + B + " .tmh b{font-size:14px;font-weight:600}" + B + " .tmh .tog{min-height:36px}" + B + " .tmh .tog[aria-pressed=\"true\"]{color:var(--ink);border-color:var(--soft)}"
    + B + " p{margin:0;font-size:13px;color:var(--soft);overflow-wrap:anywhere}" + B + " .tmw{color:var(--ma5)}" + B + " p.tmf{font-size:12px;color:var(--muted)}" + B + " .b{color:" + TMK_BUY + "}" + B + " .s{color:" + TMK_SELL + "}" + B + " .a{color:" + TMK_AVG + "}" + B + " .tma{display:flex;flex-direction:column;gap:6px;border-top:1px dashed var(--line);padding-top:8px}"
    + B + " ul{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:6px}" + B + " li{background:var(--bg);border-radius:10px;padding:8px 10px;display:grid;grid-template-columns:minmax(0,1fr) auto;gap:2px 10px;font-size:13.5px}" + B + " li small{grid-column:1/-1;font-size:12px;color:var(--soft)}" + B + " .wbtn{align-self:flex-start;min-height:40px}";
  document.head.appendChild(st);
  const box = document.createElement("div"); box.id = "tmkBox"; box.hidden = true; box.setAttribute("role", "group"); box.setAttribute("aria-label", "내가 산 날과 판 날");
  const pl = document.getElementById("plBox"); rt.insertBefore(box, pl ? pl : document.getElementById("rtStatsCap"));

  function paint() {
    const sym = symNow(), L = sym ? listOf(sym) : [], I = info && info.sym === sym ? info : null, press = rt.querySelector("button[data-iv][aria-pressed=\"true\"]"), iv = press ? press.dataset.iv : "";
    const N = L.length ? memo.steps : [], A = ainfo && ainfo.sym === sym ? ainfo : null;
    const key = JSON.stringify([sym, L, I, iv, show, all, avgOn, evenOn, feeNow(), A, N, howNow()]); if (key === painted) return; painted = key; box.textContent = ""; box.hidden = !L.length; if (!L.length) return;
    const nb = L.filter(x => x.buy).length, h = el(box, "div", "tmh"); el(h, "b", "", "내가 산 날 · 판 날 · " + sym);
    const tog = el(h, "button", "tog", "차트에 보이기"); tog.type = "button"; tog.id = "tmkShow"; tog.setAttribute("aria-pressed", String(show));
    const p = el(box, "p"); el(p, "span", "b", "▲ 산 것 " + nb + "건"); p.appendChild(document.createTextNode(" · ")); el(p, "span", "s", "▼ 판 것 " + (L.length - nb) + "건");
    if (show && !KIND[iv]) {
      el(box, "p", "", "기록에는 날짜만 있어 " + (NAME[iv] || "분봉") + " 차트에는 찍지 않습니다. 5일부터 5년까지의 차트에 보입니다."); const b = el(box, "button", "wbtn", "1년 차트로 보기"); b.type = "button"; b.id = "tmkGo";
    } else if (show && I) {
      const o = [I.before ? "앞 " + I.before + "건" : "", I.after ? "뒤 " + I.after + "건" : ""].filter(Boolean).join(", ");
      if (o) el(box, "p", "", "지금 보이는 기간보다 " + o + "은 차트에 없습니다.");
      if (I.none) el(box, "p", "tmw", I.none + "건은 그날의 봉이 없어 찍지 못했습니다.");
      if (I.edge) el(box, "p", "tmw", I.edge + "곳은 가격이 차트 범위 밖이라 위 · 아래 끝에 찍었습니다. 적은 가격이 맞는지 확인해 주세요.");
      if (KIND[iv] === "intra") el(box, "p", "", "산 시각 · 판 시각은 기록에 없어 그날 정규장 한가운데에 찍습니다.");
    } else if (show) el(box, "p", "", "차트를 받으면 그날 봉 위에 찍힙니다.");
    if (N.length) paintAvg(N[N.length - 1], A, iv);
    const R = L.slice().reverse(), ul = el(box, "ul");
    (all ? R : R.slice(0, TMK_SHOW)).forEach(x => { const li = el(ul, "li"); el(li, "span", x.buy ? "b" : "s", (x.buy ? "▲ " : "▼ ") + ymd(x.d) + (x.buy ? " 삼" : " 팖")); el(li, "span", "num", usd(x.p) + " · " + qty(x.q)); if (x.k !== 1) el(li, "small", "", "그 뒤 분할을 반영하면 " + usd(x.p / x.k) + " · " + qty(x.q * x.k) + " (차트의 자리)"); });
    if (R.length > TMK_SHOW) { const b = el(box, "button", "wbtn", all ? "최근 " + TMK_SHOW + "건만 보기" : R.length + "건 모두 보기"); b.type = "button"; b.id = "tmkMore"; }
    el(box, "p", "tmf", "관심종목 탭 \"산 기록\" · \"판 기록\"에 적은 값입니다. 같은 봉에 여러 건이면 주 수로 평균한 가격에 한 번 찍고 옆에 건수를 적습니다. 쉬는 날을 적었으면 그 앞 거래일에 찍습니다. 기록을 옮겨 보일 뿐 매수·매도 신호가 아닙니다.");
  }
  // "내 평균 단가 선" 칸. z = 마지막 계단, A = 차트에 그은 결과
  function paintAvg(z, A, iv) {
    const d = el(box, "div", "tma"), h = el(d, "div", "tmh"); el(h, "b", "", "내 평균 단가 선");
    const t = el(h, "button", "tog", "차트에 긋기"); t.type = "button"; t.id = "tmkAvgShow"; t.setAttribute("aria-pressed", String(avgOn));
    const how = howNow() === "fifo" ? "먼저 산 것부터" : "이동평균";
    if (z.avg == null) el(d, "p", "", "기록으로는 남은 주식이 없습니다. 들고 있던 동안에만 선이 보입니다.");
    else { const p = el(d, "p"); el(p, "span", "a", "━ 평균 단가 " + usd(z.avg)); p.appendChild(document.createTextNode(" · 남은 " + qty(z.qty) + " · " + how)); }
    if (z.over > 0) el(d, "p", "tmw", "판 주식이 산 주식보다 " + qty(z.over) + " 많습니다. 빠진 산 기록이 있으면 선이 맞지 않습니다.");
    if (z.early) el(d, "p", "tmw", "처음 산 날보다 앞선 판 기록 " + z.early + "건은 셈에 넣지 않았습니다.");
    if (avgOn && A) {
      if (A.last) el(d, "p", "", "보이는 마지막 봉의 종가(" + usd(A.close) + ")는 이보다 " + pct(A.close / A.last - 1) + "입니다.");
      if (!A.on) el(d, "p", "", "보이는 기간 뒤에 바뀐 기록이 있어, 차트의 선은 그 전의 평균 단가입니다.");
      if (A.side) el(d, "p", "", "평균 단가가 차트에 보이는 가격보다 " + (A.side > 0 ? "위" : "아래") + "라 선 대신 " + (A.side > 0 ? "위" : "아래") + " 끝에 값만 적었습니다.");
      if (!KIND[iv]) el(d, "p", "", "산 시각 · 판 시각은 기록에 없어 그날 첫 봉부터 바뀐 값으로 긋습니다.");
    }
    if (z.avg != null) paintEven(d, z, A);
    el(d, "p", "tmf", "그날까지의 기록만으로 셈해, 더 사거나 판 날에 계단처럼 바뀝니다. 평균 단가에는 수수료 · 환전 비용을 넣지 않았습니다. 셈법은 관심종목 탭 \"산 기록\"에서 고른 것을 따릅니다.");
  }
  // "비용까지 본전" 묶음. 비율은 여기서 묻지 않고 "사고팔 때 드는 비용" 칸에 적은 것만 쓴다
  function paintEven(d, z, A) {
    const F = feeNow(); if (!F) return; const h = el(d, "div", "tmh"); el(h, "b", "", "비용까지 넣은 본전");
    if (F.m == null) {
      el(d, "p", F.bad ? "tmw" : "", F.bad ? "적어 둔 수수료 · 환전 비율에 읽을 수 없는 칸이 있어 셈하지 않았습니다." : "수수료 · 환전 비율을 적으면, 팔 때 비용까지 되찾는 가격을 점선으로 그어 줍니다.");
      if (typeof window.qfGo === "function") { const g = el(d, "button", "wbtn", F.bad ? "비율 고치러 가기" : "수수료 적으러 가기"); g.type = "button"; g.id = "tmkFee"; } return;
    }
    const t = el(h, "button", "tog", "점선 긋기"); t.type = "button"; t.id = "tmkEvenShow"; t.setAttribute("aria-pressed", String(evenOn));
    const e = z.avg * F.m, up = (F.m - 1) * 100, p = el(d, "p"); el(p, "span", "a", "\u2505 본전 " + usd(e)); p.appendChild(document.createTextNode(" · 평균 단가보다 " + (up > 0 && up < 0.01 ? "0.01% 미만" : up.toFixed(2) + "%") + " 위"));
    if (A && A.close > 0 && A.on) el(d, "p", "", "보이는 마지막 봉의 종가(" + usd(A.close) + ")는 본전보다 " + pct(A.close / e - 1) + "입니다.");
    if (F.blank.length) el(d, "p", "tmw", F.blank.join(" · ") + " 칸이 비어 0%로 놓았습니다.");
    if (evenOn && !avgOn) el(d, "p", "", "위의 \"차트에 긋기\"를 켜면 점선도 함께 보입니다.");
    if (evenOn && avgOn && A && A.near) el(d, "p", "", "지금 크기에서는 두 선이 거의 겹쳐 점선을 긋지 않고 값만 적었습니다. 확대하면 보일 수 있습니다.");
    el(d, "p", "tmf", "\"사고팔 때 드는 비용\" 칸에 적은 비율로, 살 때와 팔 때 모두 수수료를 내고 환전한다고 놓은 달러 가격입니다. 환율은 살 때와 같다고 놓았고 세금 · 최소 수수료 · 배당은 넣지 않았습니다. 이 가격에 팔라는 뜻이 아닙니다.");
  }
  const safe = () => { try { paint(); } catch (e) { /* 이 칸이 실패해도 차트는 그대로 */ } };
  box.addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.id === "tmkGo") { const y = rt.querySelector("button[data-iv=\"1y\"]"); if (y) y.click(); safe(); const c = document.getElementById("rtCv"); if (c) c.scrollIntoView({ block: "center" }); return; }
    if (b.id === "tmkShow") { show = !show; try { localStorage.setItem(TMK_KEY, show ? "1" : "0"); } catch (x) { /* 기억만 못 함 */ } if (typeof window.rtRedraw === "function") window.rtRedraw(); }
    if (b.id === "tmkAvgShow") { avgOn = !avgOn; try { localStorage.setItem(TMK_AKEY, avgOn ? "1" : "0"); } catch (x) { /* 기억만 못 함 */ } if (typeof window.rtRedraw === "function") window.rtRedraw(); }
    if (b.id === "tmkEvenShow") { evenOn = !evenOn; try { localStorage.setItem(TMK_EKEY, evenOn ? "1" : "0"); } catch (x) { /* 기억만 못 함 */ } if (typeof window.rtRedraw === "function") window.rtRedraw(); }
    if (b.id === "tmkFee") { window.qfGo("chart:사고팔 때 드는 비용"); return; }
    if (b.id === "tmkMore") all = !all;
    safe(); const f = document.getElementById(b.id); if (f) f.focus({ preventScroll: true });
  });
  // intraday.js 의 draw() 가 부른다. c = {sym, iv, al 24시간 봉인지, rows 보이는 봉, x(i), y(가격), lo, hi, plotW, padT, plotH}
  let last = null, avgV = null, evenM = null;
  // 평균 단가 계단 선. 켜져 있고 기록이 있을 때만. 차트의 가격 범위는 바꾸지 않는다(범위 밖이면 끝에 값만)
  function drawAvg(g, c) {
    avgV = null; evenM = null; ainfo = null; const k = KIND[c.iv], daily = k === "day" || k === "week"; if (!avgOn || !c.rows.length || daily && !c.al) return;
    listOf(c.sym); const st = memo.steps; if (!st.length) return;
    const kind = k && c.al ? k : "min", A = tmkAvgLine(st, c.rows, kind, c.al, memo.sp), v = A.v, n = v.length, bw = c.plotW / n; avgV = v;
    let e = n - 1; while (e >= 0 && v[e] == null) e--;
    ainfo = { sym: c.sym, on: A.on, last: v[n - 1], close: c.rows[n - 1].c, side: 0, near: false }; if (e < 0) return;
    const fr = evenOn ? feeNow() : null, m = fr && fr.m > 1 ? fr.m : null; evenM = m;
    g.save(); g.beginPath(); g.rect(0, c.padT, c.plotW, c.plotH); g.clip(); g.setLineDash([]); g.lineJoin = "round"; g.beginPath(); let pen = false;
    v.forEach((p, i) => { if (p == null) { pen = false; return; } const y = c.y(p); if (pen) g.lineTo(i * bw, y); else g.moveTo(i * bw, y); g.lineTo((i + 1) * bw, y); pen = true; });
    g.strokeStyle = "#0E1A2B"; g.lineWidth = 4; g.stroke(); g.strokeStyle = TMK_AVG; g.lineWidth = 2; g.stroke();
    if (m) {   // 비용까지 본전 점선. 평균 단가 선과 TMK_NEAR 픽셀 안으로 붙는 봉뿐이면 긋지 않는다
      ainfo.near = !v.some(p => p != null && c.y(p) - c.y(p * m) >= TMK_NEAR);
      if (!ainfo.near) { g.beginPath(); pen = false; v.forEach((p, i) => { if (p == null) { pen = false; return; } const y = c.y(p * m); if (pen) g.lineTo(i * bw, y); else g.moveTo(i * bw, y); g.lineTo((i + 1) * bw, y); pen = true; }); g.setLineDash([5, 4]); g.lineWidth = 1.5; g.stroke(); g.setLineDash([]); }
    }
    g.restore();
    const p = v[e], side = p > c.hi ? 1 : p < c.lo ? -1 : 0; if (e === n - 1) ainfo.side = side;
    // 이름표: 선의 끝 아래쪽("내 가격선" 이름표는 위쪽). 바로 앞 계단이 더 낮으면 그 선을 가리지 않게 위쪽. 범위 밖이면 왼쪽 위 · 아래 끝
    const tz = window.tszK || 1; g.save(); g.setLineDash([]); g.font = "600 " + 11 * tz + "px system-ui, sans-serif"; g.textBaseline = "middle"; g.textAlign = "left";
    const t = (side > 0 ? "\u25B2 " : side < 0 ? "\u25BC " : "") + "평단 " + (p >= 1000 ? p.toFixed(0) : p.toFixed(2)) + (m ? " · 본전 " + (p * m >= 1000 ? (p * m).toFixed(0) : (p * m).toFixed(2)) : ""), w = g.measureText(t).width + 8, bot = c.padT + c.plotH;
    const tx0 = side ? Math.min(62 * tz, c.plotW - w) : Math.max(2, Math.min(c.plotW, (e + 1) * bw) - w - 4), yv = c.y(p), lower = v.slice(Math.max(0, Math.floor(tx0 / bw)), e).some(z => z != null && z < p - 1e-9), ty0 = side > 0 ? c.padT + 8 * tz : side < 0 ? bot - 8 * tz : (yv + 4 + 15 * tz > bot || lower) && yv - 4 - 15 * tz > c.padT ? yv - 4 - 8 * tz : yv + 4 + 8 * tz;
    const S = c.put ? c.put(tx0, ty0, w, 16 * tz) : { x: tx0, y: ty0 }, tx = S.x, ty = S.y;   // 산 날 표시 · "내 가격선" 이름표와 겹치면 가까운 빈자리로(intraday.js rtPlace)
    g.fillStyle = "rgba(14,26,43,.85)"; g.fillRect(tx, ty - 8 * tz, w, 16 * tz); g.fillStyle = TMK_AVG; g.fillText(t, tx + 4, ty); g.restore();
  }
  // 표시 하나의 자리. 꼭짓점이 거래 가격을 가리킨다: 산 것은 아래에서 위로, 판 것은 위에서 아래로. 끝에 닿으면 안쪽으로 당긴다
  function markAt(m, c, S) {
    const x = Math.max(S + 1, Math.min(c.plotW - S - 1, c.x(m.i))), top = c.padT, bot = c.padT + c.plotH, y = Math.max(top, Math.min(bot, c.y(m.p))), up = m.buy, tip = up ? Math.min(y, bot - 11) : Math.max(y, top + 11);
    return { x, tip, base: up ? tip + 11 : tip - 11, up };
  }
  // 표시와 건수 글자가 차지하는 네모들. intraday.js 가 이름표를 놓기 전에 부른다(그리지 않음)
  window.tmkSpots = function (g, c) {
    const kind = c.al ? KIND[c.iv] : null, L = kind && show ? listOf(c.sym) : [], S = 6, tz = window.tszK || 1; if (!L.length) return [];
    g.save(); g.font = "600 " + 10 * tz + "px system-ui, sans-serif";
    const out = tmkMarks(L, c.rows, kind, true).marks.map(m => { const a = markAt(m, c, S), t = m.n > 1 ? g.measureText(String(m.n)).width + 3 : 0, left = t && a.x + S + t > c.plotW, mid = (a.tip + a.base) / 2, hh = Math.max(6, t ? 6 * tz : 0);
      return { x0: a.x - S - 1 - (left ? t : 0), x1: a.x + S + 1 + (left ? 0 : t), y0: mid - hh - 1, y1: mid + hh + 1 }; });
    g.restore(); return out;
  };
  window.tmkDraw = function (g, c) {
    try { drawAvg(g, c); } catch (e) { avgV = null; evenM = null; ainfo = null; }   // 선이 실패해도 산 날 · 판 날은 찍는다
    const kind = c.al ? KIND[c.iv] : null, L = kind ? listOf(c.sym) : []; last = null;
    if (!show || !L.length) { info = null; setTimeout(safe, 0); return; }
    const M = tmkMarks(L, c.rows, kind, true), S = 6; let edge = 0; last = M.marks;
    g.save(); g.setLineDash([]); g.font = "600 " + 10 * (window.tszK || 1) + "px system-ui, sans-serif"; g.textBaseline = "middle"; g.textAlign = "left";
    M.marks.forEach(m => {
      if (m.p > c.hi || m.p < c.lo) edge++; const { x, tip, base, up } = markAt(m, c, S);
      g.beginPath(); g.moveTo(x, tip); g.lineTo(x - S, base); g.lineTo(x + S, base); g.closePath(); g.lineJoin = "round"; g.strokeStyle = "#0E1A2B"; g.lineWidth = 3; g.stroke(); g.fillStyle = up ? TMK_BUY : TMK_SELL; g.fill();
      if (m.n > 1) { const t = String(m.n), w = g.measureText(t).width, tx = x + S + 2 + w > c.plotW ? x - S - 2 - w : x + S + 2, ty = (tip + base) / 2; g.strokeText(t, tx, ty); g.fillText(t, tx, ty); }
    });
    g.restore(); info = { sym: c.sym, iv: c.iv, before: M.before, after: M.after, none: M.none, edge }; setTimeout(safe, 0);
  };
  // intraday.js 의 readout() 이 부른다: 짚은 봉에 찍힌 것이 있으면 덧붙일 글자
  window.tmkRead = i => (last || []).filter(m => m.i === i).map(m => " · " + (m.buy ? "▲ 삼 " : "▼ 팖 ") + qty(m.q) + " " + usd(m.p) + (m.n > 1 ? " (" + m.n + "건 평균)" : "")).join("") + (avgV && avgV[i] != null ? " · 내 평단 " + usd(avgV[i]) + (evenM ? " · 본전 " + usd(avgV[i] * evenM) : "") : "");
  rt.addEventListener("click", e => { if (e.target.closest("button[data-iv],button[data-rtmode]")) setTimeout(safe, 0); });
  if (typeof render === "function") { const r0 = render; render = function () { const v = r0.apply(this, arguments); safe(); return v; }; }   // 종목이 바뀌면(pricelines.js 와 같은 방식)
  if (typeof onShow !== "undefined") { const s0 = onShow.chart; onShow.chart = function () { if (s0) s0(); if (typeof window.rtRedraw === "function") window.rtRedraw(); safe(); }; }   // 관심종목 탭에서 기록을 고치고 돌아왔을 때
  // 같은 화면의 "사고팔 때 드는 비용" 칸(tradecost.js)을 고치면 선과 글을 다시 맞춘다
  const feeMoved = e => { const t = e.target; if (!t || !t.closest || !t.closest("#chartFee")) return; setTimeout(() => { if (typeof window.rtRedraw === "function") window.rtRedraw(); safe(); }, 0); };
  document.addEventListener("input", feeMoved); document.addEventListener("click", feeMoved);
  addEventListener("storage", e => { if (e.key === BYL_KEY || e.key === SLG_KEY || e.key === "trade-cost-v1") { if (typeof window.rtRedraw === "function") window.rtRedraw(); safe(); } });
  document.addEventListener("books-ready", safe); safe();
})();
