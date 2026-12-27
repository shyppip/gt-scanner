// flipview.js — 차트 탭 "다음 종가가 얼마면 지표가 바뀌나" 칸 (2026-12-25 개발 작업).
// 지표는 종가로 셈하므로, 다음 거래일 종가가 얼마일 때 지표의 상태가 뒤집히는지 거꾸로 셈할 수 있다. 예측이 아니라 산수다.
// 보는 것: 20·50·200일선 위/아래, RSI 14 의 70·30, MACD 의 신호선·0선, 볼린저 밴드 위·아래 밖, 최근 1년(252거래일) 최고·최저 종가.
// 셈은 차트와 같다(app.js average·rsi14·bands·macdOf). 다음 날의 값 = 지금까지의 종가 뒤에 종가 x 하나를 붙인 값:
//   N일선: x > (최근 N−1개 합) ÷ (N−1) 이면 선 위 / RSI R: 평균 오름 g·평균 내림 l 이면 g' = (13g + 오름) ÷ 14, l' = (13l + 내림) ÷ 14, g' ÷ l' = R ÷ (100 − R)
//   MACD: 12일·26일 지수평균에 x 를 넣어 MACD = 지금 신호선(이때 히스토그램 0) 또는 0 / 밴드: 최근 19개의 평균 m·분산 v 에서 x = m ± √(16v/3)
// 선은 다음 날 스스로 움직이므로 경계는 "지금 선의 값"과 다르다. 그래서 종가가 그대로여도 상태가 바뀔 수 있다(그대로 = 등락 0% 인 경우).
// "하루에 이만큼 넘게 움직인 날"은 최근 252거래일을 센 지난 기록이다 — 확률·예측·점수·목표가·매수·매도 판단을 만들지 않는다(고정 규칙 1-6).
// 저장된 확정 일봉만 쓴다(live 행 제외). 커넥터·db 를 부르지 않고 저장하는 값도 없다. 글자는 textContent 로만 넣는다.
// 2026-12-25 11시: "내 가격"도 목록에 함께 놓는다(flpMine) — 내 평균 단가(산 기록 buylog.js bylCalc, 없으면 적어 둔 보유 avcMap), 비용까지 본전(mytrades.js tmkEven · slpRates), 내 가격선(pricelines.js). 읽기만 한다.
// 내 가격은 선이 스스로 움직이지 않아 경계 = 그 값이다. flpEdges 에는 넣지 않는다(비교 탭 flipcmp.js 가 같은 함수를 써서 지표만 견주기 때문). 분할 앞 값일 수 있으면 넣지 않고 이유를 적는다.
// 2026-12-25 11시 30분: "일봉 · 주봉" 고르기(flpWeek). 주봉은 한 주의 마지막 종가로 같은 셈을 한다(timeframe.js weeklyOf). 저장된 마지막 주가 안 끝났으면 그 앞 주까지의 주 종가 뒤에 x 를 붙인다 — 이번 주 값은 x 로 바뀔 자리라서다.
// 주가 끝났는지는 휴장일 목록(status.js isTradingDay)으로 안다. 그래서 금요일이 휴장이면 목요일에 끝난 주다.
// 2026-12-28 07:52: 목록 줄마다 지표 이름표 data-flk(flpEdges 의 k — ma20 · rsi70 · mcs · bup · yhi 등, 내 가격은 myl · mya · mye · mp0…)를 붙이고, flpMarkRow 로 그 줄을 찾는다.
//   비교 탭 "바뀔 값" 표에서 볼 경계를 고르고 종목을 누르면(flipcmp.js) 이 칸의 그 지표 줄에 2초 테두리(.flkhit)가 붙는다. 셈은 바뀌지 않음.
// tradecost.js 다음에 불러온다(chartFee 아래에 놓임). flpState·flpNext·flpEdges·flpOften·flpKind·flpMine·flpGain·flpWeek 은 node 로 테스트할 수 있다.
const FLP_YEAR = 252, FLP_MAS = [20, 50, 200], FLP_MIN = 60;   // FLP_MIN: 이보다 등락 기록이 적으면 날 수를 세지 않는다
const flpRows = rows => (Array.isArray(rows) ? rows : []).filter(x => x && !x.live && typeof x.d === "string" && isFinite(x.c) && x.c > 0);
const flpSum = a => a.reduce((s, v) => s + v, 0);
// 종가 배열(옛날이 앞) → 마지막 날의 지표 상태. 날이 모자란 값은 null
function flpState(C) {
  const n = C.length, last = C[n - 1], ma = {}, at = k => C.slice(n - k);
  FLP_MAS.forEach(k => { ma[k] = n >= k ? flpSum(at(k)) / k : null; });
  let g = null, l = null;
  if (n >= 16) { g = 0; l = 0; for (let i = 1; i <= 14; i++) { const d = C[i] - C[i - 1]; if (d > 0) g += d; else l -= d; } g /= 14; l /= 14;
    for (let i = 15; i < n; i++) { const d = C[i] - C[i - 1]; g = (g * 13 + Math.max(d, 0)) / 14; l = (l * 13 + Math.max(-d, 0)) / 14; } }
  let e12 = null, e26 = null, sig = null; const L = [];
  for (let i = 0; i < n; i++) {
    if (i === 11) e12 = flpSum(C.slice(0, 12)) / 12; else if (i > 11) e12 = C[i] * 2 / 13 + e12 * 11 / 13;
    if (i === 25) e26 = flpSum(C.slice(0, 26)) / 26; else if (i > 25) e26 = C[i] * 2 / 27 + e26 * 25 / 27;
    if (i >= 25) { L.push(e12 - e26); if (L.length === 9) sig = flpSum(L) / 9; else if (L.length > 9) sig = L[L.length - 1] * 0.2 + sig * 0.8; }
  }
  let up = null, dn = null; if (n >= 20) { const w = at(20), m = ma[20], sd = Math.sqrt(flpSum(w.map(v => (v - m) ** 2)) / 20); up = m + 2 * sd; dn = m - 2 * sd; }
  return { n, last, ma, g, l, rsi: g == null ? null : l === 0 ? 100 : 100 - 100 / (1 + g / l), e12, e26, macd: sig == null ? null : e12 - e26, sig, up, dn };
}
const flpNext = (C, x) => flpState(C.concat([x]));   // 다음 종가가 x 일 때의 지표
// → {S, L: [{k, name, x 경계 종가, on 지금 경계의 위쪽 상태인지, hi 위쪽 상태의 말, lo 아래쪽 상태의 말}], miss: [날이 모자라 뺀 것]}. x 가 0 이하면(하루로는 닿을 수 없음) far 에 이름만
function flpEdges(C) {
  const S = flpState(C), n = C.length, L = [], miss = [], far = [], put = (k, name, x, on, hi, lo) => { if (x > 0 && isFinite(x)) L.push({ k, name, x, on, hi, lo }); else far.push(name); };
  FLP_MAS.forEach(k => { if (S.ma[k] == null) miss.push(k + "일선"); else put("ma" + k, k + "일선", flpSum(C.slice(n - k + 1)) / (k - 1), S.last > S.ma[k], k + "일선 위", k + "일선 아래"); });
  if (S.rsi == null) miss.push("RSI"); else [70, 30].forEach(R => { const q = R / (100 - R), u = 13 * (q * S.l - S.g); put("rsi" + R, "RSI " + R, u >= 0 ? S.last + u : S.last - 13 * (S.g / q - S.l), S.rsi > R, "RSI " + R + " 위", "RSI " + R + " 아래"); });
  if (S.sig == null) miss.push("MACD"); else { const a = 2 / 13, b = 2 / 27, r = (1 - b) * S.e26 - (1 - a) * S.e12;
    put("mcs", "MACD 신호선", (S.sig + r) / (a - b), S.macd > S.sig, "MACD 가 신호선 위", "MACD 가 신호선 아래"); put("mcz", "MACD 0선", r / (a - b), S.macd > 0, "MACD 가 0 위", "MACD 가 0 아래"); }
  if (S.up == null) miss.push("볼린저 밴드"); else { const w = C.slice(n - 19), m = flpSum(w) / 19, d = Math.sqrt(16 / 3 * flpSum(w.map(v => (v - m) ** 2)) / 19);
    put("bup", "볼린저 위 밴드", m + d, S.last > S.up, "볼린저 위 밴드 밖", "볼린저 위 밴드 안"); put("bdn", "볼린저 아래 밴드", m - d, S.last > S.dn, "볼린저 아래 밴드 안", "볼린저 아래 밴드 밖"); }
  if (n < FLP_YEAR) miss.push("1년 최고 · 최저 종가"); else { const w = C.slice(n - FLP_YEAR + 1); put("yhi", "1년 최고 종가", Math.max(...w), false, "1년 최고 종가를 새로 씀", ""); put("ylo", "1년 최저 종가", Math.min(...w), true, "", "1년 최저 종가를 새로 씀"); }
  return { S, L: L.sort((p, q) => q.x - p.x), miss, far };
}
// 최근 252개 하루 등락 가운데 p(%) 보다 그 방향으로 더 크게 움직인 날 수. up = 오른 쪽을 셀지(거리가 0% 인 "밑돌면" 경계는 내린 날을 세야 하므로 flpKind 의 rise 를 넘긴다)
function flpOften(C, p, up = p >= 0) { const R = []; for (let i = Math.max(1, C.length - FLP_YEAR); i < C.length; i++) R.push((C[i] / C[i - 1] - 1) * 100); return { n: R.length, k: R.filter(v => (up ? v > p : v < p)).length }; }
// 마지막 종가가 바로 1년 최저인 날(경계 = 마지막 종가): 같은 값이면 "새로 쓴" 것이 아니므로 keep 이 아니라 "밑돌면 바뀜"(2026-12-25 고침)
// 경계 하나가 뜻하는 것: "flip" = 그쪽으로 넘으면 바뀜, "keep" = 넘지 않으면(종가가 그대로여도) 바뀜. word = 바뀐 뒤의 상태
function flpKind(e, last) { const need = e.k === "ylo" ? e.x > last : e.x >= last; return e.on === need ? { kind: "keep", rise: need, word: e.on ? e.lo : e.hi } : { kind: "flip", rise: need, word: e.on ? e.lo : e.hi }; }
// 내 가격 → flpEdges 와 같은 모양의 경계들(mine = "avg" | "even" | "line"). o = {log 산 기록의 평균 단가, avg 적어 둔 평균 단가, m 비용까지 본전 ÷ 평균 단가, lines: [{p, t}]}, 없는 값은 null
// 두 평균 단가가 센트까지 같으면 한 줄, 다르면 둘 다. 비용까지 본전은 산 기록 쪽(없으면 적어 둔 쪽) 하나만
function flpMine(o, last) {
  const L = [], cent = v => Math.round(v * 100), put = (k, mine, name, x, hi, lo) => { if (x > 0 && isFinite(x)) L.push({ k, name, x, on: last > x, hi, lo, mine }); };
  const a = o.log > 0 ? o.log : null, b = o.avg > 0 ? o.avg : null, two = a != null && b != null && cent(a) !== cent(b), avg = (n, k, x) => put(k, "avg", n, x, n + "보다 위(평가 이익)", n + "보다 아래(평가 손실)");
  if (a != null) avg("내 평균 단가" + (two ? "(산 기록)" : ""), "myl", a); if (b != null && (a == null || two)) avg("내 평균 단가" + (two ? "(적어 둔 보유)" : ""), "mya", b);
  const base = a != null ? a : b; if (base != null && o.m >= 1 && cent(base * o.m) > cent(base)) put("mye", "even", "비용까지 본전", base * o.m, "비용까지 빼도 이익", "비용까지 빼면 손실");
  (o.lines || []).forEach((x, i) => { const n = "내 가격선" + (x.t ? " \u201c" + x.t + "\u201d" : ""); put("mp" + i, "line", n, x.p, n + " 위", n + " 아래"); });
  return L;
}
// 평균 단가 avg 에 qty 주를 들고 있을 때 가격 x 의 평가 손익 {usd, pct}
// 차트 탭 칸(box)에서 지표 key 의 목록 줄을 찾는다. 칸 제목이 " · sym" 으로 끝날 때만(다른 종목이 그려져 있으면 null). key 는 영문 소문자 · 숫자 2~6자만
function flpMarkRow(box, key, sym) {
  if (!box || !sym || !/^[a-z0-9]{2,6}$/.test(String(key == null ? "" : key))) return null;
  const h = box.firstElementChild, L = h && String(h.textContent || "").endsWith(" · " + sym) ? box.querySelector("#flpList") : null;
  return L ? L.querySelector('[data-flk="' + key + '"]') : null;
}
const flpGain = (avg, qty, x) => ({ usd: (x - avg) * qty, pct: (x / avg - 1) * 100 });
// 주봉으로 본 경계. rows = 일봉(옛날이 앞), wf = weeklyOf, open(날짜) = 거래일인지, shift(날짜, 일) = 날짜 옮기기
// → {n 주 수, d0·d·days 저장된 마지막 주, left [그 주에 남은 거래일], live 안 끝난 주인지, end 셈하는 주의 마지막 거래일, base x 를 붙일 주 종가들, now 지금까지의 주 종가들, E flpEdges 와 같은 모양, turn [이대로 끝나면 지난주와 달라지는 말], moves [지난 52주의 같은 구간 등락 %]}
// 안 끝난 주: 지금 상태(on) = 마지막 종가를 그 주 종가로 본 상태 = 경계보다 위인지. 견줄 지난 등락은 "남은 거래일 수만큼 앞의 종가 → 그 주 마지막 종가"(남은 날이 같은 구간끼리). 끝난 주: 주 종가 → 다음 주 종가
function flpWeek(rows, wf, open, shift) {
  const R = flpRows(rows), W = wf(R), n = W.length; if (!n) return null;
  const w = W[n - 1], left = [], dow = x => new Date(x + "T00:00:00Z").getUTCDay(), last = R[R.length - 1].c; let q = w.d;
  while (dow(q) < 5 && dow(q) > 0) { q = shift(q, 1); if (open(q)) left.push(q); }
  const live = left.length > 0, now = W.map(x => x.c), base = live ? now.slice(0, -1) : now, moves = [];
  let end = left[left.length - 1]; if (!live) { const nx = []; q = w.d; do { q = shift(q, 1); if (open(q)) nx.push(q); } while (!(nx.length && dow(q) === 5) && nx.length < 8); end = nx[nx.length - 1]; }
  if (live) { let j = R.length; const G = []; W.forEach(() => G.push([])); for (let i = n - 1; i >= 0; i--) { G[i] = R.slice(j - W[i].days, j).map(x => x.c); j -= W[i].days; }
    G.slice(0, -1).slice(-52).forEach(g => { const a = g[g.length - 1 - left.length]; if (a) moves.push((g[g.length - 1] / a - 1) * 100); }); }
  else for (let i = Math.max(1, n - 52); i < n; i++) moves.push((now[i] / now[i - 1] - 1) * 100);
  const say = t => t.replace(/(\d+)일선/, "$1주선").replace(/^(RSI|MACD|볼린저)/, "주봉 $1"), E = base.length ? flpEdges(base) : null, turn = [];
  if (E) { E.L = E.L.filter(e => e.k !== "yhi" && e.k !== "ylo").map(e => { const on = live ? last > e.x : e.on, z = Object.assign({}, e, { name: say(e.name), hi: say(e.hi), lo: say(e.lo), on }); if (live && on !== e.on) turn.push(on ? z.hi : z.lo); return z; });
    E.miss = E.miss.filter(x => !/^1년/.test(x)).map(say); E.far = E.far.filter(x => !/^1년/.test(x)).map(say); }
  return { n, d0: w.d0, d: w.d, days: w.days, left, live, end, base, now, last, E, turn, moves };
}
if (typeof module !== "undefined") module.exports = { flpWeek, flpRows, flpState, flpNext, flpEdges, flpOften, flpKind, flpMine, flpGain, flpMarkRow };

if (typeof document !== "undefined" && typeof window !== "undefined") (function () {
  const B = "#chartFlp", CHS = { d: [-5, -3, -1, 1, 3, 5], w: [-10, -5, -2, 2, 5, 10] }, md = x => x.slice(5).replace("-", "/"), usd = v => "$" + v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const pct = v => (Math.abs(v) < 0.05 ? "" : v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(1) + "%", tone = v => (Math.abs(v) < 0.05 ? "" : v > 0 ? "up" : "down"), sgn = v => (v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(2);
  const add = (to, tag, text, c) => { const x = document.createElement(tag); if (c) x.className = c; if (text != null) x.textContent = text; to.appendChild(x); return x; };
  const raw = k => { try { return localStorage.getItem(k) || ""; } catch (e) { return ""; } }, J = t => { try { return JSON.parse(t); } catch (e) { return null; } }, gain = v => (Math.abs(v) < 0.005 ? "" : v < 0 ? "\u2212" : "+") + usd(Math.abs(v));
  let mode = "d", V = null, shown = "", seen = "", C = [], val = "", M = { L: [], why: [] }, memo = { key: null, v: null };
  // 지금 종목의 내 가격 {L 경계들, own {avg, qty} 손익을 셈할 보유 또는 null, why 넣지 않은 것과 이유, key 달라졌는지 볼 글자}. 적은 글자가 그대로면 다시 셈하지 않는다
  function myPrices(sym, end) {
    const has = f => typeof window[f] === "function", ix = typeof indexInfo !== "undefined" && indexInfo && indexInfo.tickers ? indexInfo.tickers.find(t => t.sym === sym) : null, sp = ix && ix.splits, h = has("avcMap") ? window.avcMap()[sym] || {} : {}, wait = has("sphWait") ? window.sphWait(sym) : "", px = has("sphPx") ? window.sphPx(sym, end) : end.c;
    const b = typeof BYL_KEY !== "undefined" ? raw(BYL_KEY) : "", s = typeof SLG_KEY !== "undefined" ? raw(SLG_KEY) : "", l = typeof PL_KEY !== "undefined" ? raw(PL_KEY) : "", how = typeof bylHow === "function" ? bylHow() : "avg", F = has("slpRates") ? window.slpRates() : null;
    const lines = l && typeof plClean === "function" ? plClean(J(l))[sym] || [] : [], old = lines.map(x => (has("splOld") && window.splOld(sym, x)) || (has("splCut") && window.splCut(sym, x, end.d) !== 1));
    const key = JSON.stringify([sym, end.d, end.c, px, sp || 0, h.avg, h.qty, wait, b, s, l, old, how, F, [typeof tmkEven, typeof bylCost, typeof bylCalc, typeof slgClean, typeof avcNum, typeof plClean]]);   // 뒤 파일을 다 불러오기 전에 셈한 값이 굳지 않게
    if (memo.key === key) return memo.v;
    const o = { log: null, avg: null, m: null, lines: [] }, why = []; let own = null;
    if (Math.abs(px / end.c - 1) > 1e-9) { why.push("저장된 종가가 주식 분할 앞의 값이라 내 가격을 함께 놓지 않았습니다."); }
    else {
      if (b && typeof bylCalc === "function" && typeof bylClean === "function" && typeof slgClean === "function") {
        const B0 = bylClean(J(b) || []).filter(x => x.sym === sym), r = B0.length ? bylCalc(B0, slgClean(J(s) || []), () => sp, () => null, how)[0] : null;
        if (r && r.over) why.push("산 기록보다 판 기록이 많아 산 기록의 평균 단가는 넣지 않았습니다."); else if (r && r.qty > 0 && r.avg > 0) { o.log = r.avg; own = { avg: r.avg, qty: r.qty }; }
      }
      const a = typeof avcNum === "function" ? avcNum(h.avg) : null, q = typeof avcNum === "function" ? avcNum(h.qty) : null;
      if (a > 0) { if (wait) why.push(wait); else { o.avg = a; if (!own && q > 0) own = { avg: a, qty: q }; } }
      if (F && !F.none && !F.bad && typeof tmkEven === "function" && typeof bylCost === "function") o.m = tmkEven(F.c, bylCost);
      o.lines = lines.filter((x, i) => !old[i]); if (o.lines.length < lines.length) why.push("주식 분할 앞의 값일 수 있는 내 가격선 " + (lines.length - o.lines.length) + "개는 넣지 않았습니다.");
    }
    memo = { key, v: { L: flpMine(o, end.c), own, why, key } }; return memo.v;
  }
  function make() {
    const st = document.createElement("style");
    st.textContent = B + "{align-items:stretch}" + B + " .seg{align-self:flex-start;max-width:100%;background:var(--bg)}" + B + " .seg button{min-height:40px;padding:6px 12px}" + B + " .fpbig{font-size:15px;color:var(--ink);font-weight:500}" + B + " .fpl{display:flex;flex-direction:column;border-top:1px solid var(--line);margin:4px 0}"
      + B + " .fpr{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:10px;align-items:center;padding:8px 0;border-bottom:1px solid var(--line)}" + B + " .fpr>:last-child{text-align:right}" + B + " .fpr span{display:block}" + B + " .fpr small{display:block;font-size:12px;color:var(--soft)}"
      + B + " .fpr.now{background:var(--bg);border-radius:8px;padding:8px 10px;margin:4px 0;border:1px solid var(--ma20)}" + B + " .fpr.mine{border-left:3px solid #D4F25A;padding-left:9px}" + B + " .fpr.mine.even{border-left-style:dashed}" + B + " .fpr.mine.line{border-left-color:#5EE0D0}" + B + " .fph{color:var(--ink);font-weight:600;margin-top:8px}" + B + " .fpr.flkhit{outline:2px solid var(--ma20);outline-offset:2px;border-radius:6px;background:var(--bg)}"
      + B + " input{font:inherit;font-size:16px;color:var(--ink);background:var(--bg);border:1px solid var(--line);border-radius:10px;padding:8px 10px;min-height:44px;width:100%;min-width:0}" + B + " input:focus-visible{outline:2px solid var(--ma20);outline-offset:1px}" + B + " input[aria-invalid=true]{border-color:var(--down)}"
      + B + " .fpc{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:6px}" + B + " .fpc button{min-height:40px;border:1px solid var(--line);border-radius:10px;font-size:13px;color:var(--ink);padding:0}" + B + " .fpc button[aria-pressed=true]{background:var(--ink);color:var(--bg);font-weight:600}";
    document.head.appendChild(st);
    const box = document.createElement("section"); box.id = "chartFlp"; box.className = "cdd"; box.setAttribute("aria-label", "다음 종가가 얼마면 지표가 바뀌나");
    box.addEventListener("input", e => { if (e.target.id !== "flpIn") return; val = e.target.value.slice(0, 12); results(box); });
    box.addEventListener("click", e => { const m = e.target.closest("[data-flpby]"); if (!m) return; mode = m.dataset.flpby; paint(); const x = box.querySelector('[data-flpby="' + mode + '"]'); if (x) x.focus({ preventScroll: true }); });
    box.addEventListener("click", e => { const b = e.target.closest("[data-flp]"); if (!b) return; val = (C[C.length - 1] * (1 + b.dataset.flp / 100)).toFixed(2); box.querySelector("#flpIn").value = val; results(box); });
    return box;
  }
  window.flpSetBy = v => { if ((v !== "d" && v !== "w") || v === mode) return; mode = v; try { paint(); } catch (e) { /* 칸이 아직 없으면 다음에 그릴 때 이 값으로 */ } };   // 비교 탭 "바뀔 값" 표에서 종목을 누를 때(flipcmp.js)
  function row(to, a, sub, b, sub2, t) { const r = add(to, "div", null, "fpr"), x = add(r, "div"), y = add(r, "div"); add(x, "span", a); if (sub) add(x, "small", sub); add(y, "span", b, "num"); if (sub2) add(y, "small", sub2, "num " + (t || "")); return r; }
  // 적은 종가를 넣었을 때의 지표
  function results(box) {
    const out = box.querySelector(".fpout"), inp = box.querySelector("#flpIn"), s = val.replace(/[$,\s]/g, ""), ok = /^(\d+\.?\d*|\.\d+)$/.test(s) && +s > 0, last = C[C.length - 1]; out.textContent = "";
    inp.setAttribute("aria-invalid", String(!!s && !ok)); box.querySelectorAll("[data-flp]").forEach(b => b.setAttribute("aria-pressed", String(ok && s === (last * (1 + b.dataset.flp / 100)).toFixed(2))));
    if (!s) return; if (!ok) { add(out, "p", "종가는 0보다 큰 숫자로 적어 주세요.", "cddw"); return; }
    const x = +s, A = flpState(V.now), Z = flpNext(V.base, x), p = (x / last - 1) * 100, E = V.E, wk = V.wk, u = wk ? "주선 " : "일선 ", hit = E.L.concat(M.L).filter(e => (e.on ? x < e.x : x > e.x)).map(e => (e.on ? e.lo : e.hi)).filter(Boolean);
    const h = add(out, "p", (wk ? "그 주 마지막 종가가 " : "종가가 ") + usd(x) + "(", "fpbig"); add(h, "span", pct(p), tone(p)); h.appendChild(document.createTextNode(")이면 ")); h.appendChild(document.createTextNode(hit.length ? "바뀌는 것 " + hit.length + "개: " + hit.join(" · ") + "." : "위 목록에서 바뀌는 것이 없습니다."));
    const g = add(out, "div", null, "fpl"), side = (v, m) => (v > m ? "선 위 " : "선 아래 ") + pct((v / m - 1) * 100), t = (k, a, b) => row(g, k, "지금 " + a, b);
    if (M.own) { const G = v => { const q = flpGain(M.own.avg, M.own.qty, v); return gain(q.usd) + " (" + pct(q.pct) + ")"; }; const w = row(g, "내 평가 손익", "지금 " + G(last), G(x)); w.id = "flpOwn"; w.classList.add("mine", "avg"); }
    FLP_MAS.forEach(k => { if (A.ma[k] != null && Z.ma[k] != null) t(k + u + usd(Z.ma[k]), usd(A.ma[k]) + " · " + side(last, A.ma[k]), side(x, Z.ma[k])); });
    if (A.rsi != null && Z.rsi != null) t((wk ? "주봉 " : "") + "RSI 14", A.rsi.toFixed(1), Z.rsi.toFixed(1)); if (A.sig != null && Z.sig != null) t((wk ? "주봉 " : "") + "MACD − 신호선", sgn(A.macd - A.sig), sgn(Z.macd - Z.sig));
    if (A.up != null && Z.up != null) t((wk ? "주봉 " : "") + "볼린저 밴드", usd(Math.max(0, A.dn)) + " ~ " + usd(A.up), usd(Math.max(0, Z.dn)) + " ~ " + usd(Z.up));
  }
  function paint() {
    if (typeof books === "undefined" || typeof state === "undefined") return;
    const after = ["chartFee", "chartDcl", "chartBtr", "chartMcx", "chartDd"].map(i => document.getElementById(i)).find(Boolean); if (!after || !after.parentNode) return;
    const box = document.getElementById("chartFlp") || make(); if (after.nextElementSibling !== box) after.after(box);
    const sym = state.sym, b = sym ? books[sym] : null, R = b && b.rows ? flpRows(b.rows) : []; if (!R.length) { box.hidden = true; return; } box.hidden = false;
    try { M = myPrices(sym, R[R.length - 1]); } catch (e) { M = { L: [], own: null, why: [], key: "" }; }   // 내 가격을 못 읽어도 지표는 그대로
    const today = typeof zoneParts === "function" ? zoneParts(new Date(), "America/New_York").ymd : "";   // 미국 동부 날짜
    const key = [sym, R.length, R[0].c, R[R.length - 1].d, R[R.length - 1].c, M.key, mode, today].join("|"); if (key === seen) return;   // 자료가 그대로면 다시 그리지 않는다(적던 칸이 지워지지 않게)
    if (sym !== shown) val = ""; shown = sym; seen = key; C = R.map(x => x.c); box.textContent = ""; add(box, "b", "다음 종가가 얼마면 지표가 바뀌나 · " + sym);
    { const s = add(box, "div", null, "seg"); s.setAttribute("role", "group"); s.setAttribute("aria-label", "일봉 · 주봉"); [["d", "일봉 (다음 거래일)"], ["w", "주봉 (한 주 마지막 종가)"]].forEach(([v, t]) => { const x = add(s, "button", t); x.type = "button"; x.dataset.flpby = v; x.setAttribute("aria-pressed", String(v === mode)); }); }
    const d = R[R.length - 1].d, last = C[C.length - 1], day = d.slice(5).replace("-", "/");
    if (C.length < 20) { add(box, "p", "표본 부족: 저장된 거래일이 " + C.length + "일뿐입니다(20일 이상이어야 셉니다)."); return; }
    const wk = mode === "w", W = wk && typeof weeklyOf === "function" && typeof isTradingDay === "function" && typeof shiftDay === "function" ? flpWeek(R, weeklyOf, isTradingDay, shiftDay) : null;
    if (wk && (!W || W.base.length < 20)) { add(box, "p", W ? "표본 부족: 끝난 주가 " + W.base.length + "개뿐입니다(20주 이상이어야 셉니다)." : "주봉을 만들지 못해 셈할 수 없습니다.", "cddw"); return; }
    V = wk ? { wk, now: W.now, base: W.base, E: W.E } : { wk, now: C, base: C, E: flpEdges(C) };
    const often = (p, up) => (wk ? { n: W.moves.length, k: W.moves.filter(v => (up ? v > p : v < p)).length } : flpOften(C, p, up)), least = wk ? 20 : FLP_MIN;
    const E = V.E, K = E.L.concat(M.L).sort((p, q) => q.x - p.x).map(e => { const p = (e.x / last - 1) * 100; const w = flpKind(e, last); return Object.assign({ e, p, o: often(p, w.rise) }, w); }), F = K.filter(k => k.kind === "flip" && !k.e.mine), keep = K.filter(k => k.kind === "keep");
    const up = F.filter(k => k.rise).pop(), dn = F.filter(k => !k.rise)[0], big = add(box, "p", day + " 종가 " + usd(last) + (wk ? ". " + md(W.end) + "에 끝나는 주의 마지막 종가로 보면, 가장 가까운 주봉 경계는 " : ". 다음 거래일에 가장 가까운 지표 경계는 "), "fpbig"), near = (k, w) => { add(big, "span", w + " " + usd(k.e.x) + "(" + pct(k.p) + ")", k.rise ? "up" : "down"); big.appendChild(document.createTextNode(" " + k.word)); };
    if (up) near(up, "위로"); if (up && dn) big.appendChild(document.createTextNode(", ")); if (dn) near(dn, "아래로"); if (!up && !dn) big.appendChild(document.createTextNode("없음"));
    if (wk) add(box, "p", W.live ? "저장된 마지막 주(" + md(W.d0) + " ~ " + md(W.d) + ", " + W.days + "거래일)는 저장된 종가로는 안 끝난 주입니다. 남은 " + W.left.length + "거래일의 마지막인 " + md(W.end) + " 종가가 이 주의 값이 되고, 그 전에는 주봉 상태가 정해지지 않습니다." : "저장된 마지막 주(" + md(W.d) + "까지)는 끝난 주라, 그다음 주의 마지막 종가를 셈합니다.");
    if (wk && today > W.end) add(box, "p", "오늘은 " + md(W.end) + "에 끝나는 주도 이미 지난 뒤입니다. 저장된 종가가 " + md(W.d) + "까지라 그때 기준으로 셈한 값이고, 지금의 경계와 다릅니다.", "cddw");
    add(box, "p", (wk ? "그 주 마지막" : "다음 거래일") + " 종가가 아래 값을 넘으면(또는 밑돌면) " + (wk ? "주봉 " : "") + "지표의 상태가 바뀝니다. 그렇게 될지 알려 주는 예측이 아니라 거꾸로 셈한 산수입니다." + (M.L.length ? " 왼쪽에 색 줄이 있는 것은 내가 적은 가격입니다." : ""));
    const g = add(box, "div", null, "fpl"); let put = false; g.id = "flpList"; const nowRsi = flpState(V.now).rsi, span = !wk ? "하루에" : W.live ? "남은 " + W.left.length + "거래일에" : "한 주에", un = wk ? "주" : "일", dn1 = wk ? "주" : "날";
    const now = () => { put = true; row(g, day + " 종가", nowRsi == null ? "" : (wk ? (W.live ? "이대로 끝나면 " : "") + "주봉 RSI " : "RSI ") + nowRsi.toFixed(1), usd(last)).classList.add("now"); };
    K.forEach(k => { if (!put && k.e.x < last) now(); const w = k.rise ? "넘으면" : "밑돌면";
      const r = row(g, k.kind === "flip" ? k.word : (k.rise ? "넘지 못하면 " : "밑돌지 않으면 ") + k.word, k.o.n < least ? "" : span + " 이보다 더 " + (k.rise ? "오른 " : "내린 ") + dn1 + ": " + k.o.n + un + " 중 " + k.o.k + un, usd(k.e.x) + " " + (k.kind === "flip" ? w : "경계"), pct(k.p), tone(k.p)); r.className += k.e.mine ? " mine " + k.e.mine : ""; r.dataset.flk = k.e.k; }); if (!put) now();
    M.why.forEach(w => add(box, "p", w, "cddw")); if (!M.L.length && !M.why.length) add(box, "p", "산 기록 · 평균 단가 · 내 가격선을 적어 두면 그 가격도 이 목록에 함께 놓입니다.", "cddq");
    if (wk && W.turn.length) add(box, "p", "이 주가 " + usd(last) + " 그대로 끝나면 앞 주와 달라지는 것: " + W.turn.join(" · ") + ".", "cddw");
    if (keep.length) add(box, "p", "종가가 그대로(0%)여도 바뀌는 것: " + keep.map(k => k.word).join(" · ") + ". 평균을 날마다 새로 셈해서 선이 스스로 움직이기 때문입니다.", "cddw");
    if (E.miss.length) add(box, "p", (wk ? "저장된 주가" : "저장된 날이") + " 모자라 뺀 것: " + E.miss.join(" · ") + " (" + (wk ? "끝난 주 " + V.base.length + "개" : C.length + "거래일") + " 있음).", "cddq"); if (E.far.length) add(box, "p", (wk ? "한 주" : "하루") + " 만에는 닿을 수 없는 것: " + E.far.join(" · ") + ".", "cddq");
    const lb = add(box, "label", (wk ? "그 주 마지막 종가를" : "종가를") + " 직접 넣어 보기 (달러)", "fph"); lb.htmlFor = "flpIn"; const i = add(box, "input"); i.id = "flpIn"; i.type = "text"; i.inputMode = "decimal"; i.autocomplete = "off"; i.maxLength = 12; i.placeholder = "예: " + last.toFixed(2); i.value = val;
    const c = add(box, "div", null, "fpc"); c.setAttribute("role", "group"); c.setAttribute("aria-label", "마지막 종가에서 몇 %"); CHS[mode].forEach(v => { const x = add(c, "button", (v < 0 ? "\u2212" : "+") + Math.abs(v) + "%"); x.type = "button"; x.dataset.flp = String(v); });
    add(box, "div", null, "fpout").setAttribute("aria-live", "polite"); results(box);
    const go = add(box, "button", "비교 탭에서 관심종목 전체와 보기", "wbtn"); go.type = "button"; go.id = "chartFlpGo";   // 누르면 flipcmp.js 가 연다(2026-12-25)
    add(box, "small", "저장된 확정 일봉 종가(" + d + "까지, 분할 조정 · 배당 미반영)로 셈했습니다. 이미 그 뒤 거래일이 지났다면 지금의 경계와 다릅니다. 받아 둔 지금 가격은 넣지 않았습니다. " + (wk ? "주봉은 월~금 한 주의 마지막 종가이고(차트의 주봉과 같음), 지표는 같은 셈을 주 단위로 한 것입니다(20·50·200주 평균, RSI 14주, MACD 12·26·9주, 볼린저 20주). 주 수는 지난 52주에서 " + (W.live ? "그 주가 끝나기 " + W.left.length + "거래일 전 종가부터 마지막 종가까지를" : "앞 주 마지막 종가부터 그 주 마지막 종가까지를") + " 센 지난 기록일 뿐" : "지표는 차트와 같은 셈(20·50·200일 단순 평균, RSI 14, MACD 12·26·9, 볼린저 20일 ± 2 표준편차)이고 1년은 252거래일입니다. 날 수는 지난 기록일 뿐") + " 확률이 아니며, 여기 나온 가격은 목표가도 매수·매도 추천도 아닙니다." + (M.L.length ? " 내 가격은 이 기기에 적어 둔 산 기록 · 평균 단가 · 가격선이고, 평가 손익에는 배당 · 세금 · 환율 · 비용을 넣지 않았습니다." + (M.L.some(e => e.mine === "even") ? " 비용까지 본전은 \"사고팔 때 드는 비용\" 칸에 적은 비율로, 환율은 그대로라고 놓고 셈했습니다." : "") : ""));
  }
  window.paintChartFlp = paint;
  // 산 기록 · 평균 단가 · 가격선 · 수수료를 고치면 따라 바뀐다. 이 칸이 보일 때만 보고, 종가를 적는 중에는 건드리지 않는다
  setInterval(() => { const box = document.getElementById("chartFlp"); if (document.hidden || !box || box.hidden || !box.getClientRects().length || (document.activeElement && document.activeElement.id === "flpIn")) return; try { paint(); } catch (e) { /* 다음 번에 */ } }, 2000);
  if (typeof window.paintChartMon === "function") { const prev = window.paintChartMon; window.paintChartMon = function () { try { prev(); } finally { try { paint(); } catch (e) { /* 이 칸이 실패해도 차트는 그대로 */ } } }; }
})();
