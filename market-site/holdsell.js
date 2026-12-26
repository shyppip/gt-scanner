// holdsell.js — 관심종목 탭 "일부만 판다면" 카드 (2026-12-22 개발 작업).
// 종목마다 팔 주 수(와 팔 가격)를 적으면 판 돈, 확정되는 손익(달러·원화), 늘어나는 세금, 세금을 뺀 금액, 팔고 난 뒤 남는 주 수·비중을 셈한다. "지금 모두 판다면 세금은"(holdtax.js)은 전부 팔 때만 셈한다.
// 세금 셈법·세율·환율·올해 확정 손익·살 때 환율은 모두 holdtax.js 의 htxCalc·window.htxGet 을 그대로 쓴다(두 카드 값이 갈리지 않게). 보유 값은 holdsum.js 의 hsmGet.
// 셈만 한다 — 팔라거나 공제를 채우라는 말, 몇 주가 좋다는 말은 만들지 않는다(고정 규칙 1-6). 세무 자문이 아니다. 주문·계좌와 이어지지 않고 커넥터도 부르지 않는다. 글자는 textContent 로만.
// 2026-12-24: "수수료 · 환전 비용까지 빼 보기"(slpCost, 고른 값 "hold-sell-fee") — tradecost.js 의 TCF_KEY·tcfNum·tcfClean 을 읽기만 한다.
// (2026-12-24 22:54 개발 작업) "팔고 나면 흔들림은"(slpShake): 지금 보유와 팔고 남는 보유의 하루 흔들림을 같은 날들의 저장 일봉에 대 보아 달러로 나란히 보인다. 종목별 몫은 holdrisk.js 의 hrkShare 그대로.
// (2026-12-25 00:36 개발 작업) "받고 싶은 돈으로 몇 주?"(slpWant · want): 받고 싶은 돈(만 원)을 적으면 종목마다 몇 주를 팔아야 하는지 셈한다. 적은 돈은 "hold-sell-want"(글자 그대로, 종목과 상관없이 하나).
// (2026-12-25 01:0x 개발 작업) "판 돈으로 다른 종목을 산다면"(slpSwap · slpSwapKeep · swap): 판 돈에서 늘어나는 세금과 수수료를 떼고 고른 종목을 몇 주 살 수 있는지, 판 종목이 움직일 때 산 종목이 얼마나 움직여야 같은지, 흔들림이 어떻게 바뀌는지. 고른 종목은 "hold-sell-swap"(티커 하나).
// 적은 값은 이 기기(localStorage "hold-sell-v1" = {티커: {q, p}})에만 남는다. holdtax.js 다음, holdmix.js 앞에 불러온다. slpClean·slpCalc 는 node 로 테스트할 수 있다.
const SLP_KEY = "hold-sell-v1";
// 저장된 글자 → {티커: {q, p}} (글자 그대로, 14자까지). 모르는 모양은 버린다
function slpClean(text) {
  const out = {}; let j = null; try { j = JSON.parse(text); } catch (e) { return out; }
  if (!j || typeof j !== "object" || Array.isArray(j)) return out;
  Object.keys(j).forEach(s => { const v = j[s]; if (!/^[A-Z][A-Z0-9.\-]{0,9}$/.test(s) || !v || typeof v !== "object") return; const o = {}; ["q", "p"].forEach(k => { if (typeof v[k] === "string" && v[k].trim()) o[k] = v[k].slice(0, 14); }); if (Object.keys(o).length) out[s] = o; });
  return out;
}
// hold = [{sym, avg, qty, px}], plan = {티커: {q(수), p(수, 없으면 px)}}, done = 올해 이미 확정한 손익(원), fx·buyFx = 지금·살 때 환율, T = {rate, free}, calc = htxCalc
// fit = 다른 종목은 적은 대로 팔 때, 올해 세금이 0원으로 남는 그 종목의 최대 주 수(소수점 버림, 가진 주 수까지). 차익이 없는 종목은 null
function slpCalc(hold, plan, done, fx, buyFx, T, calc) {
  const L = hold.filter(x => plan[x.sym] && plan[x.sym].q > 0).map(x => { const q = Math.min(plan[x.sym].q, x.qty), p = plan[x.sym].p > 0 ? plan[x.sym].p : x.px; return { sym: x.sym, q, p, avg: x.avg, qty: x.qty, value: q * p, cost: q * x.avg }; });
  if (!L.length) return null;
  const R = calc(L, done, fx, buyFx, T); if (!R) return null;
  const b = buyFx > 0 ? buyFx : fx, by = new Map(R.rows.map(x => [x.sym, x]));
  L.forEach(x => {
    x.usd = x.value - x.cost; x.won = by.get(x.sym).gain; const unit = x.p * fx - x.avg * b, room = T.free - done - (R.gain - x.won);
    x.fit = unit <= 0 ? null : room >= unit * x.qty ? x.qty : Math.max(0, Math.floor(room / unit + 1e-9));
  });
  const keep = hold.map(x => { const s = L.find(y => y.sym === x.sym), q = s ? Math.max(0, x.qty - s.q) : x.qty; return { sym: x.sym, qty: q < 1e-9 ? 0 : q, value: (q < 1e-9 ? 0 : q) * x.px, before: x.px * x.qty }; }), v = keep.reduce((s, x) => s + x.value, 0), v0 = keep.reduce((s, x) => s + x.before, 0);
  keep.forEach(x => { x.w = v > 0 ? x.value / v * 100 : 0; x.w0 = x.before / v0 * 100; });
  return Object.assign({}, R, { rows: L, keep, usd: L.reduce((s, x) => s + x.usd, 0), gotUsd: L.reduce((s, x) => s + x.value, 0), restUsd: v, room: Math.max(0, T.free - done - R.gain) });
}
// 2026-12-24 비용까지 빼기: 차트 탭 "사고팔 때 드는 비용"(tradecost.js)에 적어 둔 비율을 읽어 쓴다. 고르지 않으면(처음 값) 위 셈만 보인다.
const SLP_FEE = "hold-sell-fee";
// R = slpCalc 결과, c = {b, f, s} 살 때·팔 때 수수료와 환전 비율(%). 매매수수료는 양도차익에서 빼고(필요경비), 환전 비용은 빼지 않는다(국세청 사전-2021-법규재산-1151). 돈은 원
// buyFee·buyEx = 살 때 이미 낸 몫, hand = 수수료·환전·늘어난 세금을 뺀 받는 돈, real = hand − 살 때 쓴 돈(수수료·환전 포함)
function slpCost(R, c, done, fx, buyFx, T) {
  if (!R || ![c.b, c.f, c.s].every(v => typeof v === "number" && isFinite(v) && v >= 0 && v < 100)) return null;
  const b = buyFx > 0 ? buyFx : fx, tax = g => Math.max(0, g - T.free) * T.rate, paid = R.rows.reduce((t, x) => t + x.cost, 0) * b;
  const sellFee = R.got * c.f / 100, buyFee = paid * c.b / 100, sellEx = (R.got - sellFee) * c.s / 100, buyEx = (paid + buyFee) * c.s / 100;
  const gain = R.gain - sellFee - buyFee, add = tax(done + gain) - tax(done), hand = R.got - sellFee - sellEx - add;
  return { sellFee, sellEx, buyFee, buyEx, gain, add, hand, real: hand - paid - buyFee - buyEx };
}
const SLP_WANT = "hold-sell-want";
// 받고 싶은 돈 want(원)를 채우려면 sym 을 몇 주 팔아야 하나. 다른 종목은 plan 에 적은 대로 팔고 sym 의 주 수만 바꿔 본다(팔 가격은 plan 의 p, 없으면 지금 가격)
// 받는 돈 = slpCalc 의 net(늘어난 세금을 뺀 금액), c = {b, f, s} 를 주면 slpCost 의 hand(수수료·환전까지 뺀 금액). 주 수가 늘면 받는 돈도 늘어나므로 반씩 좁혀 찾는다
// → {others: 다른 종목만 팔아 받는 돈, max: sym 을 전부 팔 때 받는 돈, whole·frac: {q, got} 또는 null(1주 단위 · 소수점 넷째 자리, 모두 올림이라 want 보다 모자라지 않는다)}. others 가 이미 want 이상이면 done: true
function slpWant(hold, plan, sym, want, done, fx, buyFx, T, calc, c) {
  const x = hold.find(y => y.sym === sym); if (!x || !(want > 0) || !(x.qty > 0)) return null;
  const mine = plan[sym] || {}, net = q => { const P = Object.assign({}, plan); if (q > 0) P[sym] = { q, p: mine.p }; else delete P[sym];
    const R = slpCalc(hold, P, done, fx, buyFx, T, calc); if (!R) return 0; if (!c) return R.net; const C = slpCost(R, c, done, fx, buyFx, T); return C ? C.hand : NaN; };
  const others = net(0), max = net(x.qty), ok = v => v >= want - 0.5; if (![others, max].every(isFinite)) return null;
  if (ok(others)) return { others, max, done: true, whole: null, frac: null }; if (!ok(max)) return { others, max, done: false, whole: null, frac: null };
  const least = u => { const top = Math.floor(x.qty * u + 1e-6), at = n => Math.min(n / u, x.qty); if (top < 1 || !ok(net(at(top)))) return null; let lo = 0, hi = top; while (hi - lo > 1) { const m = Math.floor((lo + hi) / 2); if (ok(net(at(m)))) hi = m; else lo = m; } const q = at(hi); return { q, got: net(q) }; };
  return { others, max, done: false, whole: least(1), frac: least(1e4) || { q: x.qty, got: max } };
}
// 팔기 전·후 하루 흔들림(표준편차, 달러). keep = slpCalc 의 keep(before·value = 지금 가격으로 잰 달러), rowsOf(sym) → 일봉(옛날이 앞)
// 판 돈은 현금으로 두어 움직이지 않는다고 본다. 두 쪽 모두 똑같은 날들(셈에 넣은 종목이 모두 가진 날)에 대 본다. 일봉이 min 거래일보다 짧은 종목은 두 쪽에서 모두 뺀다(short)
// before 가 0 이고 value 만 있는 종목 = 새로 사는 종목(avgcalc.js 가 씀). 그 종목도 날짜를 정하는 데 들어간다
// → null(남는 것이 없거나 셈할 일봉이 모자람) 또는 { short, v0, v, near·full: {n, to, a, b}, days, worst: {a, b: {d, usd}}, rows: [{sym, w1, w2, s1, s2}] }
function slpShake(keep, rowsOf) {
  const K = typeof HRK === "object" ? HRK : require("./holdrisk.js").HRK, share = typeof hrkShare === "function" ? hrkShare : require("./holdrisk.js").hrkShare;
  const A = keep.filter(x => x.before > 0 || x.value > 0).map(x => ({ sym: x.sym, a: x.before, b: x.value, R: (rowsOf(x.sym) || []).filter(r => r && !r.live && typeof r.d === "string" && isFinite(r.c) && r.c > 0) }));
  const short = A.filter(x => x.R.length < K.min + 1).map(x => x.sym), U = A.filter(x => x.R.length >= K.min + 1), sum = k => U.reduce((s, x) => s + x[k], 0), v0 = sum("a"), v = sum("b");
  if (!U.length || !(v > 0)) return null;
  U.forEach(x => { x.at = new Map(x.R.map(r => [r.d, r.c])); });
  const D = U[0].R.map(r => r.d).filter(d => U.every(x => x.at.has(d))).slice(-(K.days + 1)); if (D.length < K.min + 1) return null;
  const move = (k, i) => U.reduce((s, x) => s + x[k] * (x.at.get(D[i]) / x.at.get(D[i - 1]) - 1), 0), all = k => D.slice(1).map((_, i) => move(k, i + 1)), ma = all("a"), mb = all("b");
  const sd = m => { const c = m.reduce((s, y) => s + y, 0) / m.length; return Math.sqrt(m.reduce((s, y) => s + (y - c) * (y - c), 0) / (m.length - 1)); };
  const span = n => ({ n: Math.min(n, ma.length), to: D[D.length - 1], a: sd(ma.slice(-n)), b: sd(mb.slice(-n)) }), near = span(K.near); if (!(near.a > 0)) return null;
  const low = m => { const i = m.reduce((t, y, j) => (y < m[t] ? j : t), 0); return { d: D[i + 1], usd: m[i] }; };
  const part = k => share(U.map(x => ({ sym: x.sym, value: x[k], at: x.at })), D, K.near), p = part("a"), q = part("b"), of = (P, s) => P.rows.find(x => x.sym === s);   // 1종목이거나 흔들림이 거의 0(서로 완전히 상쇄)이면 몫을 보이지 않는다
  const rows = p && q && near.a > v0 * 1e-6 && near.b > v * 1e-6 ? U.map(x => { const m = of(p, x.sym), n = of(q, x.sym); return { sym: x.sym, w1: m.w, w2: n.w, s1: m.share, s2: n.share }; }).sort((x, y) => y.s1 - x.s1) : [];
  return { short, v0, v, near, full: ma.length > K.near ? span(K.days) : null, days: ma.length, worst: { a: low(ma), b: low(mb) }, rows };
}
const SLP_SWAP = "hold-sell-swap", SLP_MOVES = [-20, -10, 0, 10, 20];
// 판 돈으로 주가 px 인 다른 종목을 살 때(달러). R = slpCalc 결과, C = slpCost 결과(비용을 넣지 않으면 null), buyFee = 살 때 수수료(%), fx = 환율
// 달러로 받아 달러로 다시 산다고 보고 환전 비용은 넣지 않는다. 늘어나는 세금은 다음 해 5월에 내지만 그만큼 떼어 두고 산다고 본다(세금이 줄어드는 쪽이면 더하지 않음)
// → {got 판 돈, fee 팔 때 수수료, tax 떼어 둘 세금, cash 살 수 있는 돈, buy 살 때 수수료, inv 새 종목에 들어가는 돈, whole·frac 주 수(내림), left 1주 단위로 사고 남는 돈, need(m) = 판 종목이 m% 움직일 때 inv 가 그대로 둔 금액과 같아지는 등락(%)}
function slpSwap(R, C, px, buyFee, fx) {
  if (!R || !(px > 0) || !(fx > 0) || !(buyFee >= 0 && buyFee < 100)) return null;
  const got = R.gotUsd, fee = C ? C.sellFee / fx : 0, tax = Math.max(0, C ? C.add : R.add) / fx, cash = got - fee - tax; if (!(cash > 0)) return null;
  const per = px * (1 + buyFee / 100), inv = cash / (1 + buyFee / 100), n = cash / per, whole = Math.floor(n + 1e-9);
  return { got, fee, tax, cash, buy: cash - inv, inv, whole, frac: Math.floor(n * 1e4 + 1e-6) / 1e4, left: Math.max(0, cash - whole * per), need: m => (got * (1 + m / 100) / inv - 1) * 100 };
}
// 갈아탄 뒤의 보유 → slpShake 에 넣을 모양. 산 종목 sym 의 금액 inv(달러)를 더한다(이미 가진 종목이면 그 줄에, 아니면 새 줄에)
function slpSwapKeep(keep, sym, inv) {
  const own = keep.some(x => x.sym === sym);
  return keep.map(x => ({ sym: x.sym, before: x.before, value: x.value + (x.sym === sym ? inv : 0) })).concat(own ? [] : [{ sym, before: 0, value: inv }]);
}
if (typeof module !== "undefined") module.exports = { slpClean, slpCalc, slpCost, slpWant, slpShake, slpSwap, slpSwapKeep };

if (typeof document !== "undefined" && typeof window !== "undefined") (function () {
  const form = document.getElementById("watchForm"); if (!form || typeof books === "undefined" || typeof window.hsmGet !== "function" || typeof window.htxGet !== "function" || typeof htxCalc !== "function" || typeof avcNum !== "function") return;
  const OPEN = "watch-sell-open", B = "#hsell"; let open = window.innerWidth >= 820, S = {}, saveOk = true, painted = "", made = "";
  try { const v = localStorage.getItem(OPEN); if (v != null) open = v === "1"; } catch (e) { /* 기억 못 해도 동작 */ }
  const read = () => { try { S = slpClean(localStorage.getItem(SLP_KEY)); } catch (e) { S = {}; } };
  const save = () => { try { localStorage.setItem(SLP_KEY, JSON.stringify(S)); saveOk = true; } catch (e) { saveOk = false; } };
  read();
  let aim = ""; try { aim = (localStorage.getItem(SLP_WANT) || "").slice(0, 14); } catch (e) { /* 빈 칸 */ }
  let to = ""; try { to = (localStorage.getItem(SLP_SWAP) || "").slice(0, 10); } catch (e) { /* 고르지 않음 */ }
  let fee = false; try { fee = localStorage.getItem(SLP_FEE) === "1"; } catch (e) { /* 처음 값(빼지 않음) */ }
  // 적어 둔 비율: 셋 다 비었으면 none, 잘못 적은 칸이 있으면 bad, 비운 칸은 0%(name 에 이름)
  const rates = () => { let o = {}; try { o = tcfClean(localStorage.getItem(TCF_KEY)); } catch (e) { /* 못 읽으면 비운 것과 같다 */ }
    const v = [["b", "살 때 수수료"], ["f", "팔 때 수수료"], ["s", "환전 비율"]].map(([k, n]) => ({ k, n, v: tcfNum(o[k], 10) })), c = {};
    // 글자처럼 읽을 수 없는 값은 tcfClean 이 버린다. "비었다"고 하지 않도록 적은 그대로도 한 번 본다
    try { const j = JSON.parse(localStorage.getItem(TCF_KEY)) || {}; v.forEach(x => { if (x.v == null && typeof j[x.k] === "string" && j[x.k].trim()) x.v = NaN; }); } catch (e) { /* 위 값 그대로 */ }
    v.forEach(x => { c[x.k] = x.v || 0; });
    return { c, none: v.every(x => x.v == null), bad: v.some(x => Number.isNaN(x.v)), blank: v.filter(x => x.v == null).map(x => x.n) }; };
  if (typeof tcfNum === "function" && typeof tcfClean === "function") window.slpRates = rates;   // "지금 모두 판다면 세금은"(holdtax.js)이 같은 비율을 읽는 길
  const st = document.createElement("style");
  st.textContent = B + "{background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:6px 14px 12px;display:flex;flex-direction:column;gap:8px}" + B + "[hidden]," + B + " [hidden]{display:none!important}"
    + B + " .slh{display:flex;align-items:center;justify-content:space-between;gap:10px;min-height:40px;width:100%;padding:0;text-align:left;font-size:15px;font-weight:600}" + B + " .slh i{flex:0 0 auto;font-style:normal;font-size:12px;font-weight:400;color:var(--soft);border:1px solid var(--line);border-radius:999px;padding:4px 11px}"
    + B + " p{margin:0;font-size:13px;color:var(--soft);overflow-wrap:anywhere}" + B + " p b{font-weight:600;color:var(--ink)}" + B + " p b.up{color:var(--up)}" + B + " p b.down{color:var(--down)}" + B + " .slw{color:var(--ma5)}" + B + " .slf{font-size:11.5px;color:var(--muted)}" + B + " .slin," + B + " .slsay{display:flex;flex-direction:column;gap:8px}" + B + " h3{margin:4px 0 0;font-size:13px;font-weight:600}"
    + B + " ul," + B + " dl{list-style:none;margin:0;padding:0;border-top:1px solid var(--line)}" + B + " .sllist li{border-bottom:1px solid var(--line);padding:10px 0;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px 8px}" + B + " .sln{grid-column:1/-1;display:flex;flex-wrap:wrap;align-items:baseline;gap:1px 8px;font-size:12px;color:var(--soft)}" + B + " .sln b{font-weight:600;font-size:14px;color:var(--ink)}"
    + B + " .sllist label{display:flex;flex-direction:column;gap:4px;font-size:12px;color:var(--soft);min-width:0}" + B + " input{font:inherit;font-size:16px;color:var(--ink);background:var(--bg);border:1px solid var(--line);border-radius:10px;padding:8px 10px;min-height:44px;width:100%;min-width:0}" + B + " input::placeholder{color:var(--muted)}" + B + " input:focus-visible{outline:2px solid var(--ma20);outline-offset:1px}" + B + " input[aria-invalid=true]{border-color:var(--ma5)}"
    + B + " .slq{grid-column:1/-1;display:flex;flex-wrap:wrap;gap:6px}" + B + " .slq button{min-height:40px;min-width:60px;padding:6px 12px;border-radius:999px;border:1px solid var(--line);font-size:13px;color:var(--soft)}" + B + " .slr{grid-column:1/-1;font-size:13px;color:var(--soft)}" + B + " .slr:empty{display:none}" + B + " .slr b{font-weight:600}"
    + B + " dl div{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:1px 12px;align-items:baseline;padding:8px 0;border-bottom:1px solid var(--line);font-size:13.5px}" + B + " dt{color:var(--soft)}" + B + " dd{margin:0;text-align:right}" + B + " .slt dt," + B + " .slt dd{font-weight:600;color:var(--ink)}" + B + " .wbtn{align-self:flex-start}" + B + " .slfee{display:flex;align-items:center;gap:10px;min-height:44px;font-size:13px;color:var(--ink)}" + B + " .slfee input{flex:0 0 auto;width:20px;height:20px;min-height:0;padding:0;accent-color:var(--ma20)}"
    + B + " table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:13px;border-top:1px solid var(--line)}" + B + " th," + B + " td{padding:8px 0 8px 4px;text-align:right;vertical-align:top;border-bottom:1px solid var(--line);font-weight:500}" + B + " thead th{font-size:12px;color:var(--soft)}" + B + " th:first-child{text-align:left;padding-left:0;width:24%}" + B + " .slt1 th:first-child{width:40%}" + B + " th small," + B + " td small{display:block;font-size:11px;font-weight:400;color:var(--muted);line-height:1.4}"
    + B + " .slwt{display:flex;flex-direction:column;gap:6px;border:1px solid var(--line);border-radius:12px;padding:10px}" + B + " .slwt label{font-size:12px;color:var(--soft)}" + B + " .slwo{display:flex;flex-direction:column;gap:6px}" + B + " .slwo:empty{display:none}" + B + " .slwo:focus{outline:none}" + B + " .slwo ul{border-top:1px solid var(--line)}" + B + " .slwo li{border-bottom:1px solid var(--line);padding:8px 0;font-size:13px;color:var(--soft);overflow-wrap:anywhere}" + B + " .slwo li b{font-weight:600;color:var(--ink)}" + B + " .slwo .slq{margin-top:6px}" + B + " .slwo .slq button:disabled{opacity:.6}"
    + B + " select{font:inherit;font-size:16px;color:var(--ink);background:var(--bg);border:1px solid var(--line);border-radius:10px;padding:8px 10px;min-height:44px;width:100%;min-width:0;text-overflow:ellipsis;color-scheme:dark}" + B + " select:focus-visible{outline:2px solid var(--ma20);outline-offset:1px}" + B + " .slso{display:flex;flex-direction:column;gap:8px}" + B + " .slso:empty{display:none}";
  document.head.appendChild(st);
  const el = (to, tag, cls, text) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; to.appendChild(x); return x; };
  const btn = (to, cls, t) => { const b = el(to, "button", cls, t); b.type = "button"; return b; }, put = (p, t) => p.appendChild(document.createTextNode(t)), bold = (p, t, c) => el(p, "b", "num " + (c || ""), t);
  const num = (v, k) => v.toLocaleString("en-US", { minimumFractionDigits: k, maximumFractionDigits: k }), usd = v => "$" + num(Math.abs(v), 2), gainU = v => (Math.abs(v) < 0.005 ? "$0" : (v < 0 ? "\u2212" : "+") + usd(v)), sh = v => v.toLocaleString("en-US", { maximumFractionDigits: 4 }) + "주", pct = v => num(v, 1) + "%";
  const won = n => (Math.round(n) < 0 ? "\u2212" : "") + num(Math.abs(Math.round(n)), 0) + "원", gain = n => (Math.round(n) > 0 ? "+" : "") + won(n), tone = n => (n > 0.004 ? "up" : n < -0.004 ? "down" : "");
  const box = document.createElement("section"); box.id = "hsell"; box.setAttribute("aria-label", "일부만 판다면"); box.hidden = true; form.before(box);
  const head = btn(box, "slh", "일부만 판다면"), arrow = el(head, "i"), top = el(box, "div", "slsay"), inn = el(box, "div", "slin"), list = el(inn, "ul", "sllist"), feeL = el(inn, "label", "slfee"), feeI = el(feeL, "input"), wt = el(inn, "div", "slwt"), wl = el(wt, "label", "", "받고 싶은 돈으로 몇 주? (만 원, 안 적어도 됨)"), wi = el(wt, "input"), wo = el(wt, "div", "slwo"), say = el(inn, "div", "slsay"), sw = el(inn, "div", "slwt"), sl = el(sw, "label", "", "판 돈으로 다른 종목을 산다면? (안 골라도 됨)"), si = el(sw, "select"), so = el(sw, "div", "slso"), clear = btn(inn, "wbtn", "적은 주 수 지우기"), foot = el(inn, "p", "slf");
  feeI.type = "checkbox"; feeI.id = "slpFee"; feeI.checked = fee; el(feeL, "span", "", "수수료 · 환전 비용까지 빼 보기"); feeL.hidden = typeof tcfNum !== "function" || typeof tcfClean !== "function";
  feeI.addEventListener("change", () => { fee = feeI.checked; try { localStorage.setItem(SLP_FEE, fee ? "1" : "0"); } catch (e) { /* 기억만 못 함 */ } safe(); });
  wl.htmlFor = wi.id = "slpWant"; wi.type = "text"; wi.inputMode = "decimal"; wi.autocomplete = "off"; wi.maxLength = 14; wi.placeholder = "예: 100 (100만 원)"; wi.value = aim; wo.setAttribute("aria-live", "polite");
  wi.addEventListener("input", () => { aim = wi.value.slice(0, 14); try { if (aim.trim()) localStorage.setItem(SLP_WANT, aim); else localStorage.removeItem(SLP_WANT); } catch (e) { /* 기억만 못 함 */ } safe(); });
  wo.addEventListener("click", e => { const b = e.target.closest("[data-slput]"); if (!b) return; set(b.dataset.sls, "q", b.dataset.slput); safe(); wo.tabIndex = -1; wo.focus({ preventScroll: true }); });   // 누른 단추는 다시 그려지며 사라지므로 초점을 결과 글로
  sl.htmlFor = si.id = "slpSwap"; so.setAttribute("aria-live", "polite"); sw.hidden = true;
  si.addEventListener("change", () => { to = si.value; try { if (to) localStorage.setItem(SLP_SWAP, to); else localStorage.removeItem(SLP_SWAP); } catch (e) { /* 기억만 못 함 */ } safe(); });
  const px1 = s => { try { return typeof window.hsmPx === "function" ? window.hsmPx(s) : null; } catch (e) { return null; } };   // 보유 카드와 같은 가격(지금 가격 > 저장 종가)
  top.setAttribute("aria-live", "polite"); list.setAttribute("aria-label", "종목별 팔 주 수와 가격");
  // 줄(입력칸)은 가진 종목이 바뀔 때만 새로 만든다 — 1분마다 오는 가격 때문에 적던 칸이 사라지지 않게
  function lines(rows) {
    const k = rows.map(x => x.sym).sort().join(); if (k === made) return; made = k; list.textContent = "";
    rows.forEach(x => {
      const li = el(list, "li"), n = el(li, "div", "sln"); li.dataset.sll = x.sym; el(n, "b", "", x.sym); el(n, "span", "num slhave");
      [["q", "팔 주 수", "예: 1"], ["p", "팔 가격 ($)", ""]].forEach(([f, t, ph]) => { const i = el(el(li, "label", "", t), "input"); i.type = "text"; i.inputMode = "decimal"; i.autocomplete = "off"; i.maxLength = 14; i.placeholder = ph; i.dataset.slf = f; i.dataset.sls = x.sym; i.setAttribute("aria-label", x.sym + " " + t); });
      const q = el(li, "div", "slq"); [["절반", "half"], ["전부", "all"], ["안 팔기", "none"]].forEach(([t, v]) => { const b = btn(q, "", t); b.dataset.slb = v; b.dataset.sls = x.sym; b.setAttribute("aria-label", x.sym + " " + t); }); el(li, "div", "slr");
    });
  }
  const names = () => { try { return watchItems(order, W.docs).map(x => x.sym); } catch (e) { return []; } };
  // "판 돈으로 다른 종목을 산다면" — 고를 수 있는 종목은 관심종목과 보유 가운데 가격을 아는 것(팔 종목은 뺌). 순서는 목록 그대로이고 어느 종목이 낫다는 말은 하지 않는다
  function swap(R, H, plan, F, X, K2) {
    so.textContent = ""; sw.hidden = !R; if (!R) return;
    const L = [...new Set(names().concat(H.rows.map(x => x.sym)))].filter(s => !plan[s] && px1(s) > 0), has = L.includes(to), k = L.join() + "|" + (has ? "" : to);
    if (si.dataset.k !== k) { si.dataset.k = k; si.textContent = ""; const add = (v, t) => { el(si, "option", "", t).value = v; }; add("", L.length ? "종목 고르기" : "고를 종목이 없습니다"); if (to && !has) add(to, to + (plan[to] ? " (팔 종목)" : " (가격 없음)")); L.forEach(s => add(s, s)); }
    si.value = to; if (!to) return;
    if (!has) { el(so, "p", "slw", plan[to] ? "위에서 " + to + "도 팔 종목으로 적었습니다. 다른 종목을 골라 주세요." : to + "의 가격을 몰라 셈할 수 없습니다. 다른 종목을 골라 주세요."); return; }
    const c = F && !F.none && !F.bad ? F.c : null, C = c ? slpCost(R, c, X.done || 0, X.fx[1], X.buy, X.cfg) : null, px = px1(to), Z = slpSwap(R, C, px, c ? c.b : 0, X.fx[1]); if (!Z) return;
    const sold = R.rows.map(x => x.sym).join(" · "), cut = Z.got - Z.inv, pc = v => (Math.abs(v) < 0.05 ? "0.0%" : (v < 0 ? "\u2212" : "+") + num(Math.abs(v), 1) + "%"), p = el(so, "p");
    put(p, sold + " 판 돈 " + usd(Z.got)); if (cut >= 0.005) { put(p, "에서 " + (Z.tax >= 0.005 ? "세금" : "") + (Z.tax >= 0.005 && Z.fee + Z.buy >= 0.005 ? "과 " : "") + (Z.fee + Z.buy >= 0.005 ? "수수료" : "") + " "); bold(p, usd(cut)); put(p, "(" + num(cut / Z.got * 100, 1) + "%)만큼 떼면 " + to + "에 들어가는 돈은 "); bold(p, usd(Z.inv)); put(p, "입니다."); } else put(p, " 모두 " + to + "에 들어갑니다. 떼는 세금과 수수료가 없습니다.");
    const d = el(so, "dl"), row = (a, b) => { const v = el(d, "div"); el(v, "dt", "", a); el(v, "dd", "num", b); }; d.setAttribute("aria-label", "판 돈으로 살 수 있는 주식 수");
    if (Z.tax >= 0.005) row("떼어 둘 세금", usd(Z.tax)); if (c) { row("팔 때 수수료", usd(Z.fee)); row("살 때 수수료", usd(Z.buy)); }
    row(to + " 가격", usd(px)); row("1주 단위로 사면", Z.whole ? sh(Z.whole) + " · " + usd(Z.left) + " 남음" : "1주 값에 모자람"); row("소수점까지 사면", sh(Z.frac));
    const old = R.keep.find(x => x.sym === to), all = R.restUsd + Z.inv; row(to + " 비중", pct(old ? old.w0 : 0) + " → " + pct(((old ? old.value : 0) + Z.inv) / all * 100));
    el(so, "h3", "", "그대로 뒀을 때와 같아지려면"); const table = (name, cols) => { const t = el(so, "table", "slt1"), h = el(el(t, "thead"), "tr"); t.setAttribute("aria-label", name); cols.forEach(x => { el(h, "th", "", x).scope = "col"; }); return el(t, "tbody"); }, line = (tb, a, small, cells) => { const tr = el(tb, "tr"), th = el(tr, "th", "", a); th.scope = "row"; if (small) el(th, "small", "", small); cells.forEach(([v, s]) => { const td = el(tr, "td", "num", v); if (s) el(td, "small", "", s); }); };
    if (cut < 0.005) el(so, "p", "", "떼는 돈이 없어, 판 종목과 산 종목이 똑같은 비율로 움직이면 같은 금액입니다.");
    else { const t = table("판 종목의 등락에 따라 산 종목에 필요한 등락", ["판 종목이", to + " 필요 등락", "금액"]); SLP_MOVES.forEach(m => line(t, m ? pc(m) : "제자리", "", [[pc(Z.need(m))], [usd(Z.got * (1 + m / 100))]])); el(so, "p", "slf", "판 종목이 왼쪽만큼 움직였을 때, 산 종목이 가운데만큼 움직여야 같은 금액이 됩니다." + (Z.tax >= 0.005 ? " 그대로 뒀다가 나중에 팔아도 세금이 있을 수 있지만 그 세금은 넣지 않았으므로, 실제 차이는 이보다 작을 수 있습니다." : "")); }
    let A = null, M = null; const at = s => (books[s] || {}).rows; try { A = slpShake(slpSwapKeep(R.keep, to, Z.inv), at); } catch (e) { /* 흔들림만 빠진다 */ }
    if (A && A.short.includes(to)) A = null;
    try { if (typeof avcMate === "function") M = avcMate(R.rows.map(x => ({ sym: x.sym, before: x.value, value: 0 })).concat({ sym: to, before: 0, value: Z.inv }), to, at, HRK); } catch (e) { /* 상관만 빠진다 */ }
    el(so, "h3", "", "갈아타면 흔들림은"); if (!A) el(so, "p", "", "견줄 저장 일봉이 모자라 셈할 수 없습니다.");
    else {
      const t = table("갈아타기 전과 뒤의 하루 흔들림", ["", "지금", "갈아탄 뒤"]), rel = (x, y) => "보유의 " + num(x / y * 100, 1) + "%", two = N => [[sway(N.a), rel(N.a, A.v0)], [sway(N.b), rel(N.b, A.v)]], ymd = x => x.slice(2).replace(/-/g, "/");
      line(t, "하루 흔들림", "최근 " + A.near.n + "거래일", two(A.near)); if (A.full) line(t, "하루 흔들림", A.full.n + "거래일", two(A.full)); line(t, "가장 나빴던 하루", A.days + "거래일 가운데", [A.worst.a, A.worst.b].map(x => [gainU(x.usd), ymd(x.d)]));
      if (K2 && R.restUsd > 0 && !K2.short.length && !A.short.length) el(so, "p", "", "판 돈을 현금으로 두면 최근 " + K2.near.n + "거래일 기준 " + sway(K2.near.b) + "입니다.");
      if (A.short.length) el(so, "p", "slw", "일봉이 짧거나 없어 이 견줌에서 뺀 종목: " + A.short.join(", "));
    }
    if (M && M.near.c != null) { const q = el(so, "p"); put(q, "판 종목(" + sold + ")과 산 종목(" + to + ")의 하루 등락 상관계수는 최근 " + M.near.n + "거래일 "); bold(q, M.near.c.toFixed(2).replace("-", "\u2212")); if (M.full && M.full.c != null) put(q, ", " + M.full.n + "거래일 " + M.full.c.toFixed(2).replace("-", "\u2212")); put(q, "입니다. 1에 가까울수록 같은 날 같은 쪽으로 움직였다는 뜻입니다."); }
    el(so, "p", "slf", "달러로 받아 그대로 다시 산다고 보고 환전 비용은 넣지 않았습니다. " + (c ? "최소 수수료는 뺐습니다. " : F ? "적어 둔 수수료율이 없거나 잘못되어 수수료는 넣지 않았습니다. " : "수수료는 위 \"수수료 · 환전 비용까지 빼 보기\"를 켜면 들어갑니다. ") + "늘어나는 세금은 다음 해 5월에 내지만 미리 떼어 두고 사는 것으로 셈했습니다. " + (A ? "흔들림은 " + A.near.to + " 확정 종가까지의 지난 기록에 지금 금액을 대 본 것(분할 조정, 배당·환율 미반영)이고 앞으로도 그렇다는 뜻이 아닙니다. " : "") + "갈아타라는 뜻이 아니며 어느 종목이 더 오를지는 말하지 않습니다.");
  }
  function paint() {
    const H = window.hsmGet(); if (!H || !H.rows.length) { box.hidden = true; painted = ""; return; }
    box.hidden = false; const X = window.htxGet(), F = fee && !feeL.hidden ? rates() : null, key = JSON.stringify([open, S, aim, F, saveOk, X, String(X.done), String(X.buy), to, to ? px1(to) : null, names().join(), H.miss, H.rows.map(x => [x.sym, x.qty, x.avg, x.px, ((books[x.sym] || {}).rows || []).length])]); if (key === painted) return; painted = key;
    head.setAttribute("aria-expanded", String(open)); arrow.textContent = open ? "접기" : "펼치기"; inn.hidden = !open; top.textContent = ""; say.textContent = ""; if (open) lines(H.rows);
    const plan = {}, bad = []; H.rows.forEach(x => { const o = S[x.sym] || {}, q = String(o.q || "").trim() === "0" ? null : avcNum(o.q), p = avcNum(o.p), qb = q != null && !(q > 0 && q <= x.qty + 1e-9), pb = p != null && !(p > 0); if (qb) bad.push(x.sym + " 팔 주 수(가진 " + sh(x.qty) + "까지)"); if (pb) bad.push(x.sym + " 팔 가격"); if (q > 0 && !qb && !pb) plan[x.sym] = { q, p }; x.bq = qb; x.bp = pb; });
    const ready = X.state === "ok" && X.fx && !Number.isNaN(X.done) && !Number.isNaN(X.buy), R = ready && !bad.length ? slpCalc(H.rows, plan, X.done || 0, X.fx[1], X.buy, X.cfg, htxCalc) : null;
    if (X.state === "failed" || X.fxBad) el(top, "p", "slw", (X.fxBad ? "환율" : "세율") + " 자료를 읽지 못해 셈할 수 없습니다. 화면을 다시 열어 주세요.");
    else if (X.state !== "ok" || !X.fx) el(top, "p", "", "세율과 환율을 불러오는 중…");
    else if (!ready) el(top, "p", "slw", "위 \"지금 모두 판다면 세금은\" 카드에 적은 숫자를 먼저 확인해 주세요.");
    else if (bad.length) el(top, "p", "slw", "숫자를 다시 확인해 주세요: " + bad.join(", "));
    else if (!R) el(top, "p", "", "팔 주 수를 적으면 확정되는 손익과 늘어나는 세금, 팔고 난 뒤 남는 보유를 셈합니다." + (open ? "" : " 펼쳐서 적을 수 있습니다."));
    else {
      const p = el(top, "p"); put(p, R.rows.map(x => x.sym + " " + sh(x.q)).join(", ") + "를 팔면 확정 손익 "); bold(p, gain(R.gain), tone(R.gain)); const a = Math.round(R.add);
      if (a > 0) { put(p, ", 늘어나는 세금 약 "); bold(p, won(a)); put(p, "."); } else if (a < 0) { put(p, ", 이미 확정한 이익과 합쳐져 세금이 약 "); bold(p, won(-a)); put(p, " 줄어듭니다."); } else put(p, ", 늘어나는 세금은 없습니다.");
    }
    if (open) { wo.textContent = ""; wi.setAttribute("aria-invalid", "false"); try { want(H.rows, plan, ready, bad, X, F); } catch (e) { wo.textContent = ""; /* 이 묶음만 빠진다 */ } }
    let K2 = null; if (R && typeof hrkShare === "function") try { K2 = slpShake(R.keep, s => (books[s] || {}).rows); } catch (e) { /* 흔들림만 빠진다 */ }
    if (K2 && !open) { const p = el(top, "p"); put(p, "보유의 하루 흔들림 "); bold(p, sway(K2.near.a) + " → " + sway(K2.near.b)); put(p, " (최근 " + K2.near.n + "거래일)."); }
    if (!open) return;
    const by = new Map(R ? R.rows.map(x => [x.sym, x]) : []);
    [...list.children].forEach(li => {
      const s = li.dataset.sll, x = H.rows.find(y => y.sym === s), r = by.get(s), o = S[s] || {}; li.querySelector(".slhave").textContent = "가진 " + sh(x.qty) + " · 평단 " + usd(x.avg) + " · 지금 " + usd(x.px);
      li.querySelectorAll("input").forEach(i => { const f = i.dataset.slf, v = o[f] || ""; if (document.activeElement !== i && i.value !== v) i.value = v; i.setAttribute("aria-invalid", String(f === "q" ? x.bq : x.bp)); if (f === "p") i.placeholder = "비우면 " + usd(x.px); });
      const out = li.querySelector(".slr"); out.textContent = ""; if (!r) return;
      put(out, usd(r.p) + "에 " + sh(r.q) + " → " + usd(r.value) + ", 손익 "); bold(out, gainU(r.usd), tone(r.usd)); put(out, " (원화 " + gain(r.won) + ")");
      el(out, "div", "", r.fit == null ? "원화로 차익이 없어 이 종목 때문에 늘어나는 세금은 없습니다." : r.fit >= r.qty ? "다른 종목이 적은 대로라면, 전부 팔아도 올해 세금은 0원입니다." : r.fit > 0 ? "다른 종목이 적은 대로라면, 올해 세금이 0원인 것은 " + sh(r.fit) + "까지입니다." : "다른 종목이 적은 대로라면, 1주만 팔아도 올해 세금이 있습니다.");
    });
    clear.disabled = !Object.keys(S).length;
    if (R) {
      const L = el(say, "dl"), row = (k, t, c, cl) => { const d = el(L, "div", cl || ""); el(d, "dt", "", k); el(d, "dd", "num " + (c || ""), t); };
      row("판 돈", usd(R.gotUsd)); row("원화로 (" + X.fx[1].toLocaleString("en-US") + "원)", "약 " + won(R.got)); row("확정되는 손익 (달러)", gainU(R.usd), tone(R.usd)); row("확정되는 손익 (원화)", gain(R.gain), tone(R.gain));
      if (R.done) row("올해 이미 확정한 손익", gain(R.done), tone(R.done)); row("올해 확정 손익 합", gain(R.done + R.gain), tone(R.done + R.gain)); row("1년 기본공제에서 남는 몫", won(Math.min(X.cfg.free, R.room)));
      row("늘어나는 세금", Math.round(R.add) < 0 ? won(R.add) : won(Math.max(0, R.add))); row("판 돈에서 늘어난 세금을 뺀 금액", "약 " + won(R.net), "", "slt");
      if (F) costs(R, F, X);
      el(say, "h3", "", "팔고 난 뒤 남는 보유"); const K = el(say, "dl"); K.setAttribute("aria-label", "팔고 난 뒤 남는 보유");
      R.keep.forEach(x => { const d = el(K, "div"); el(d, "dt", "", x.sym + " " + (x.qty ? sh(x.qty) : "없음")); el(d, "dd", "num", (x.qty ? usd(x.value) + " · " : "") + "비중 " + pct(x.w0) + " → " + pct(x.w)); });
      el(say, "p", "", R.restUsd > 0 ? "남는 보유는 지금 가격으로 " + usd(R.restUsd) + "입니다. 남은 주식의 평균 단가는 그대로 두고 셈했습니다." : "모두 팔아 남는 보유가 없습니다.");
      if (R.restUsd > 0) shake(K2);
      if (X.buy == null) el(say, "p", "slw", "살 때 환율을 적지 않아 지금 환율로 셈했습니다. 위 \"지금 모두 판다면 세금은\" 카드에 살 때 환율과 올해 이미 확정한 손익을 적으면 여기에도 함께 쓰입니다.");
      el(say, "p", "", "어느 해 세금인지는 주문한 날이 아니라 결제되는 날로 정해져, 12월 말에 팔면 다음 해로 넘어갈 수 있습니다." + (typeof window.stlLine === "function" && window.stlLine() || " 마지막 날은 증권사에 확인해 주세요."));
    }
    try { swap(R, H, plan, F, X, K2); } catch (e) { so.textContent = ""; /* 이 묶음만 빠진다 */ }
    if (H.miss.length) el(say, "p", "slw", "가격을 몰라 뺀 종목: " + H.miss.join(", "));
    foot.textContent = "적은 숫자로 셈만 할 뿐 주문이 나가지 않으며, 매수·매도 추천이나 세무 자문이 아닙니다. 세율·공제·환율은 위 \"지금 모두 판다면 세금은\"과 같습니다" + (X.fx ? "(환율 " + X.fx[0] + ")" : "") + ". " + (F && !F.none && !F.bad ? "수수료와 환전 비용은 \"비용까지 빼면\"에만 넣었고, 최소 수수료와 매도 때 미국 쪽에 내는 작은 비용은 넣지 않았습니다. " : "수수료, ") + "국내주식 손익, 종목마다 다른 환율은 넣지 않았고, 산 값은 증권사 계산 방식(먼저 산 것부터 또는 평균)에 따라 다를 수 있습니다. 가격은 위 \"내 보유 한눈에\"와 같습니다. 적은 주 수는 " + (saveOk ? "이 기기에만 저장되고, \"적어 둔 값 백업\" 글에는 함께 들어갑니다." : "이 기기에 저장하지 못했습니다(화면을 닫으면 사라짐).");
  }
  // "팔고 나면 흔들림은" 묶음 — 팔기 전·후를 같은 날들에 대 본 표(K = slpShake 결과)
  const sway = v => "\u00b1$" + num(v, v < 100 ? 2 : 0);
  function shake(K) {
    el(say, "h3", "", "팔고 나면 흔들림은"); if (!K) { el(say, "p", "", "견줄 저장 일봉이 모자라 셈할 수 없습니다."); return; }
    const whole = v => (Math.round(v) < 0 ? "\u2212" : "") + num(Math.abs(Math.round(v)), 0) + "%", less = (x, y) => (1 - y / x) * 100, ymd = d => d.slice(2).replace(/-/g, "/"), rel = (x, t) => "보유의 " + num(x / t * 100, 1) + "%", p = el(say, "p"), N = K.near;
    put(p, "보유 금액은 "); bold(p, whole(less(K.v0, K.v))); put(p, " 줄고, 하루 흔들림은 " + sway(N.a) + "에서 " + sway(N.b) + "로 "); const c = less(N.a, N.b); if (Math.abs(c) < 0.5) put(p, "거의 그대로입니다."); else { bold(p, whole(Math.abs(c))); put(p, c < 0 ? " 늘어납니다." : " 줄어듭니다."); } put(p, " 판 돈은 현금으로 두어 움직이지 않는다고 본 값입니다.");
    const table = (cls, name, cols) => { const t = el(say, "table", cls), h = el(el(t, "thead"), "tr"); t.setAttribute("aria-label", name); cols.forEach(k => { el(h, "th", "", k).scope = "col"; }); return el(t, "tbody"); };
    const line = (tb, name, small, cells) => { const tr = el(tb, "tr"), th = el(tr, "th", "", name); th.scope = "row"; if (small) el(th, "small", "", small); cells.forEach(([v, s]) => { const td = el(tr, "td", "num", v); if (s) el(td, "small", "", s); }); };
    const a = table("slt1", "팔기 전과 판 뒤의 하루 흔들림", ["", "지금", "판 뒤"]), two = (x, y) => [[sway(x), rel(x, K.v0)], [sway(y), rel(y, K.v)]];
    line(a, "하루 흔들림", "최근 " + N.n + "거래일", two(N.a, N.b)); if (K.full) line(a, "하루 흔들림", K.full.n + "거래일", two(K.full.a, K.full.b));
    line(a, "가장 나빴던 하루", K.days + "거래일 가운데", [K.worst.a, K.worst.b].map(x => [gainU(x.usd), ymd(x.d)]));
    if (K.rows.length > 1) { const b = table("", "종목별 금액 비중과 흔들림 몫", ["종목", "금액 비중", "흔들림 몫"]); K.rows.forEach(x => line(b, x.sym, "", [[whole(x.w1) + " → " + whole(x.w2)], [whole(x.s1) + " → " + whole(x.s2)]])); }
    if (K.short.length) el(say, "p", "slw", "일봉이 짧거나 없어 이 견줌에서 뺀 종목: " + K.short.join(", "));
    el(say, "p", "slf", "흔들림은 하루 금액 변화의 표준편차라 오른 날과 내린 날이 모두 들어갑니다. 판 뒤에는 오를 때의 금액도 함께 작아지므로, 작다고 더 좋다는 뜻이 아닙니다. " + (K.rows.length > 1 ? "흔들림 몫은 최근 " + N.n + "거래일 기준이며 모두 더하면 100%입니다. " : "") + "똑같은 날들(" + N.to + " 확정 종가까지, 분할 조정, 배당·환율 미반영)에 지금 금액을 대 본 지난 기록이고 앞으로도 그렇다는 뜻이 아닙니다.");
  }
  // "받고 싶은 돈으로 몇 주?" — 종목마다 그 종목으로 채울 때의 주 수. 순서는 보유 목록 그대로이고 어느 종목이 낫다는 말은 하지 않는다
  function want(rows, plan, ready, bad, X, F) {
    const n = avcNum(aim); if (n === null) return; const say1 = (t, w) => el(wo, "p", w ? "slw" : "", t);
    if (!(n > 0)) { wi.setAttribute("aria-invalid", "true"); say1("받고 싶은 돈은 0보다 큰 숫자만 적을 수 있습니다.", 1); return; }
    if (!ready) return; if (bad.length) { say1("위에 적은 팔 주 수와 가격을 먼저 확인해 주세요.", 1); return; }
    const w = n * 10000, c = F && !F.none && !F.bad ? F.c : null, L = rows.map(x => [x, slpWant(rows, plan, x.sym, w, X.done || 0, X.fx[1], X.buy, X.cfg, htxCalc, c)]).filter(x => x[1]); if (!L.length) return;
    const p = say1(""); put(p, "세금" + (c ? "과 비용" : "") + "을 빼고 "); bold(p, won(w)); put(p, "(약 " + usd(w / X.fx[1]) + ")을 받으려면, 종목 하나로 채울 때 이만큼입니다." + (Object.keys(plan).length ? " 다른 종목은 위에 적은 대로 판다고 봅니다." : ""));
    const u = el(wo, "ul"); u.setAttribute("aria-label", "받고 싶은 돈을 채우는 종목별 주 수");
    L.forEach(([x, r]) => {
      const li = el(u, "li"), had = plan[x.sym] ? Math.min(plan[x.sym].q, x.qty) : 0; bold(li, x.sym); put(li, " ");
      if (r.done) { put(li, "다른 종목을 적은 대로만 팔아도 약 " + won(r.others) + "이라 더 팔지 않아도 됩니다."); return; }
      if (!r.frac) { put(li, "가진 " + sh(x.qty) + "를 모두 팔아도 약 " + won(r.max) + "으로, " + won(w - r.max) + " 모자랍니다."); return; }
      const A = [r.whole, r.frac].filter((y, k, M) => y && (k === 0 || !M[0] || Math.abs(y.q - M[0].q) > 1e-9));
      A.forEach((y, k) => { put(li, k ? ", 소수점까지면 " : ""); bold(li, sh(y.q)); put(li, " → 약 " + won(y.got)); }); put(li, " (가진 " + sh(x.qty) + ")");
      const q = el(li, "div", "slq"); A.forEach(y => { const same = Math.abs(y.q - had) < 1e-9, b = btn(q, "", sh(y.q) + (same ? " 넣음" : " 넣기")); b.disabled = same; b.dataset.slput = String(+y.q.toFixed(8)); b.dataset.sls = x.sym; b.setAttribute("aria-label", x.sym + " 팔 주 수에 " + sh(y.q) + (same ? " 넣음" : " 넣기")); });
    });
    el(wo, "p", "slf", (c ? "수수료와 환전 비용까지 뺀 금액입니다(최소 수수료는 뺌). " : F ? "적어 둔 수수료율이 없거나 잘못되어 비용은 빼지 않았습니다. " : "수수료와 환전 비용은 빼지 않았습니다. ") + "모자라지 않게 올림한 주 수라 조금 더 받을 수 있습니다. 늘어나는 세금은 판 다음 해 5월에 따로 내므로, 세금이 있으면 팔 때 들어오는 돈은 이보다 많습니다. 소수점 거래는 증권사와 종목에 따라 안 될 수 있습니다.");
  }
  // "비용까지 빼면" 묶음. 비율은 차트 탭 "비용" 칸에 적은 것만 쓴다(여기서 새로 묻거나 지어내지 않는다)
  function costs(R, F, X) {
    el(say, "h3", "", "비용까지 빼면");
    if (F.none || F.bad) {
      el(say, "p", "slw", F.bad ? "차트 탭 \"사고팔 때 드는 비용\" 칸에 적은 비율을 먼저 확인해 주세요(0~10 사이 숫자)." : "수수료율이 아직 없습니다. 차트 탭 \"사고팔 때 드는 비용\" 칸에 쓰는 증권사의 비율을 한 번 적으면 여기에 쓰입니다.");
      if (typeof window.qfGo === "function") btn(say, "wbtn", "수수료 적으러 가기").addEventListener("click", () => window.qfGo("chart:사고팔 때 드는 비용")); return;
    }
    const c = F.c, C = slpCost(R, c, X.done || 0, X.fx[1], X.buy, X.cfg); if (!C) return;
    const L = el(say, "dl"), r2 = v => " (" + (+v.toFixed(4)) + "%)", minus = v => (Math.round(v) > 0 ? "\u2212" : "") + won(v), row = (k, t, k2, cl) => { const d = el(L, "div", cl || ""); el(d, "dt", "", k); el(d, "dd", "num " + (k2 || ""), t); }; L.setAttribute("aria-label", "비용까지 빼면");
    row("판 돈 (원화)", "약 " + won(R.got)); row("팔 때 수수료" + r2(c.f), minus(C.sellFee)); row("원화로 바꿀 때 환전 비용" + r2(c.s), minus(C.sellEx));
    row("늘어나는 세금 (매매수수료를 뺀 차익으로)", Math.round(C.add) < 0 ? "+" + won(-C.add) : minus(C.add)); row("손에 남는 돈", "약 " + won(C.hand), "", "slt");
    row("살 때 든 수수료 · 환전 비용", minus(C.buyFee + C.buyEx)); row("비용 · 세금까지 뺀 손익", gain(C.real), tone(Math.round(C.real)), "slt");
    if (F.blank.length) el(say, "p", "slw", F.blank.join(" · ") + " 칸이 비어 0%로 놓았습니다.");
    el(say, "p", "", "매매수수료는 세금을 매기는 차익에서 빼지만 환전 비용은 빼지 않습니다(국세청 해석 사전-2021-법규재산-1151). 그래서 위의 늘어나는 세금과 조금 다를 수 있고, 줄마다 적힌 \"세금 0원\" 주 수는 비용을 빼지 않은 셈입니다. 살 때와 팔 때 모두 환전했다고 보고 셈했으며, 달러로 그대로 두면 환전 비용은 들지 않습니다. 평단에 수수료가 이미 들어 있으면 살 때 수수료가 겹쳐 빠집니다.");
  }
  function safe() { try { paint(); } catch (e) { /* 이 카드가 실패해도 목록은 그대로 */ } }
  const set = (s, f, v) => { const o = S[s] || {}; if (v) o[f] = v; else delete o[f]; if (Object.keys(o).length) S[s] = o; else delete S[s]; save(); };
  head.addEventListener("click", () => { open = !open; try { localStorage.setItem(OPEN, open ? "1" : "0"); } catch (e) { /* 기억만 못 함 */ } safe(); });
  box.addEventListener("input", e => { const d = e.target.dataset; if (!d.slf) return; set(d.sls, d.slf, e.target.value.trim().slice(0, 14)); safe(); });
  list.addEventListener("click", e => { const b = e.target.closest("[data-slb]"); if (!b) return; const H = window.hsmGet(), x = H && H.rows.find(y => y.sym === b.dataset.sls); if (!x) return;
    const half = Number.isInteger(x.qty) && x.qty > 1 ? Math.floor(x.qty / 2) : Math.round(x.qty / 2 * 1e4) / 1e4; set(x.sym, "q", b.dataset.slb === "all" ? String(x.qty) : b.dataset.slb === "half" ? String(half) : ""); safe(); });
  clear.addEventListener("click", () => { S = {}; save(); safe(); });
  // 보유 적기(holdsum.js)·세금 카드(holdtax.js)의 입력도 바로 따라간다. 그 카드가 먼저 값을 바꾼 뒤에 읽도록 document 에서 듣는다
  document.addEventListener("input", e => { if (e.target.dataset && (e.target.dataset.hss || e.target.dataset.htx)) safe(); });
  if (typeof renderWatch === "function") { const w0 = renderWatch; renderWatch = function () { const v = w0.apply(this, arguments); safe(); return v; }; }
  const prev = onShow.watch; onShow.watch = function () { if (prev) prev(); safe(); };
  setInterval(() => { if (!document.hidden && currentTab === "watch") safe(); }, 3000);
  addEventListener("storage", e => { if (e.key === SLP_SWAP) { try { to = (localStorage.getItem(SLP_SWAP) || "").slice(0, 10); } catch (x) { /* 그대로 */ } safe(); } if (e.key === SLP_WANT) { try { aim = (localStorage.getItem(SLP_WANT) || "").slice(0, 14); } catch (x) { /* 그대로 */ } wi.value = aim; safe(); } if (e.key === SLP_KEY) { read(); made = ""; painted = ""; safe(); } });   // 백업 되살리기(mybackup.js) · 다른 창에서 바꾼 값
  document.addEventListener("books-ready", safe);
})();
