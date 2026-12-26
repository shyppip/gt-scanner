// selllog.js — 관심종목 탭 "판 기록 · 확정 손익" 카드 (2026-12-22 개발 작업).
// 이미 판 것을 한 건씩 적어 두면 해마다 확정 손익(달러·원화)과 어림 세금, 1년 기본공제에서 남은 몫을 셈하고, 합계를 "지금 모두 판다면 세금은"(holdtax.js)의 "올해 이미 확정한 손익" 칸에 넣어 준다.
// 원화 손익 = 주 수 × (판 가격 × 판 날 환율 − 산 가격 × 살 때 환율). 판 날 환율을 비우면 저장된 환율(data/usdkrw.json, 그날 또는 앞 4일 안), 살 때 환율을 비우면 판 날 환율로 대신하고 그렇게 적는다.
// 적기와 셈만 한다 — 주문·계좌와 이어지지 않고, 팔라거나 공제를 채우라는 말은 만들지 않는다(고정 규칙 1-6). 세무 자문이 아니다. 커넥터·db 를 부르지 않는다. 글자는 textContent 로만.
// 기록은 이 기기(localStorage "sell-log-v1")에만 남고 mybackup.js 백업에 들어간다. holdsell.js 다음, holdmix.js 앞에 불러온다. 판 것마다 "팔고 난 뒤 지금까지"(slgAfter: 지금 가격·저장 종가와 판 가격의 차이, 분할 반영)도 보인다. slgClean·slgFill·slgCalc·slgAfter·slgAfterSum 은 node 로 테스트할 수 있다.
// 2026-12-24: "수수료 · 환전 비용까지 빼 보기"(slgCost, 고른 값 "sold-log-fee"). 비율은 window.slpRates(holdsell.js, 차트 탭 "비용" 칸에 적은 것)를 그릴 때 읽기만 한다. 끄면(처음 값) 비용을 빼지 않은 셈만 보인다.
// 2026-12-24: 12월 1일 ~ 1월 10일에 판 날을 고르면 "결제일로 바꾸기"가 나온다(window.stlDay, settleday.js). 바꾼 기록은 d = 한국 결제일(세금 해), t = 판 날(미국 날짜)로 남고, "팔고 난 뒤 지금까지"는 t 부터 셈한다.
// 2026-12-24: 판 종목의 산 기록(buylog.js bylAt)이 있으면 판 날의 평균 단가 · 살 때 평균 환율을 보여 주고 단추로 채운다. 살 때 환율을 비운 기록은 slgFxFill 이 고른 것만 한 번에 채운다(산 단가가 산 기록과 같을 때만). 스스로 바꾸지 않는다.
// 2026-12-24: 적힌 산 단가가 산 기록(고른 셈법)과 0.05% 넘게 다르면 알려 준다(slgBuyFix). 다른 셈법의 값과 같은 것만 한 번에 맞추고, 까닭을 모르는 것은 한 건씩 눌러야 바뀐다. 되돌리기는 마지막 한 번.
// 2026-12-24: "볼 종목"(slgPick) — 고르면 그 종목의 손익 · 산 돈 대비 · 해마다의 손익이 나오고 "팔고 난 뒤 지금까지"와 기록 목록이 그 종목만으로 바뀐다. 위쪽 합계 · 세금 · "이 합계 넣기" · 내보내기는 늘 모든 종목이다.
// 2026-12-24: "같은 기간 QQQ 와 견주면"(slgVs · slgVsSum) — 판 돈을 그대로 뒀을 때와, 판 날 종가에 같은 돈으로 QQQ 를 샀을 때를 양쪽 저장 종가가 함께 있는 마지막 날까지 셈한다. 받은 지금 가격은 쓰지 않는다(양쪽의 끝 날을 맞추려고). after() 가 결과를 vs 로 붙인다.
// 2026-12-24 12:5x: 견줄 종목을 QQQ 말고 저장 일봉이 있는 다른 종목으로도 고른다(buybench.js 의 bvsPick 과 같은 방식). localStorage "sell-log-vs"(SLG_VSKEY)에 남고 그릴 때마다 읽는다. 처음 값 · 읽지 못할 때는 QQQ. 여러 종목의 결과를 늘어놓거나 순위를 매기지 않는다.
// 2026-12-24 13:1x: "판 돈으로 다시 산 것과 견주면"은 swapview.js(swpData · swpPaint). 보는 해와 "볼 종목"을 따라가고, 짝짓기는 모든 해의 기록으로 한다.
// 2026-12-24 19:3x: 지난해(최근 3개 해)를 고르면 그 해 합계를 세금 카드의 그 해 칸에 넣는 단추가 나온다(oldTax → window.htxOldPut). 세금 카드는 window.slgYear(연도)로 같은 합계를 읽는다. slgLate = 연말에 판 날로만 적혀 결제일이 다음 해일 수 있는 기록 수.
const SLG_VSKEY = "sell-log-vs", SLG_VS = "QQQ", SLG_VSGAP = 5, SLG_VSFEW = 20;   // GAP = 판 날이 쉬는 날이면 며칠 앞까지 종가를 찾나, FEW = 이보다 짧으면 기간이 짧다고 알림(거래일)
const SLG_KEY = "sell-log-v1", SLG_MAX = 300, SLG_FEE = "sold-log-fee";
// 아무 모양 → 바른 기록만 [{id, sym, d, q, b, s, bf?, sf?, t?}] (최근 날이 앞). 같은 id 는 먼저 나온 것만
function slgClean(j) {
  const L = Array.isArray(j) ? j : [], seen = new Set(), out = [], num = (v, a, z) => typeof v === "number" && v >= a && v <= z;
  L.forEach(x => {
    if (!x || typeof x !== "object" || typeof x.id !== "string" || !/^[a-z0-9]{1,16}$/.test(x.id) || seen.has(x.id) || !/^[A-Z][A-Z0-9.\-]{0,9}$/.test(x.sym || "")) return;
    const t = /^20\d{2}-\d{2}-\d{2}$/.test(x.d || "") ? Date.parse(x.d + "T00:00:00Z") : NaN; if (!(t > 0) || new Date(t).toISOString().slice(0, 10) !== x.d) return;
    if (![x.q, x.b, x.s].every(v => num(v, 1e-9, 1e9))) return;
    seen.add(x.id); const o = { id: x.id, sym: x.sym, d: x.d, q: x.q, b: x.b, s: x.s }; ["bf", "sf"].forEach(k => { if (num(x[k], 500, 5000)) o[k] = x[k]; });
    if (/^20\d{2}-\d{2}-\d{2}$/.test(x.t || "")) { const u = Date.parse(x.t + "T00:00:00Z"), gap = (t - u) / 86400000; if (gap > 0 && gap <= 14 && new Date(u).toISOString().slice(0, 10) === x.t) o.t = x.t; }   // 판 날은 결제일보다 앞, 14일 안
    out.push(o);
  });
  return out.sort((a, b) => (a.d !== b.d ? (a.d < b.d ? 1 : -1) : a.id < b.id ? 1 : -1)).slice(0, SLG_MAX);
}
// 한 건 셈. fxOn(날짜) → 저장된 환율 또는 null. 환율을 모르면 won 은 null
function slgFill(x, fxOn) {
  const sf = x.sf || fxOn(x.d) || null, bf = x.bf || sf, usd = x.q * (x.s - x.b);
  return Object.assign({}, x, { sf, bf, usd, pct: (x.s / x.b - 1) * 100, won: sf ? x.q * (x.s * sf - x.b * bf) : null, guess: !x.bf });
}
// 한 해 요약. T = {rate, free} 또는 null
function slgCalc(rows, year, fxOn, T) {
  const L = rows.filter(x => x.d.slice(0, 4) === String(year)).map(x => slgFill(x, fxOn)), W = L.filter(x => x.won != null), by = {};
  W.forEach(x => { const o = by[x.sym] || (by[x.sym] = { sym: x.sym, n: 0, usd: 0, won: 0 }); o.n++; o.usd += x.usd; o.won += x.won; });
  const won = W.reduce((s, x) => s + x.won, 0);
  return { L, n: L.length, usd: L.reduce((s, x) => s + x.usd, 0), won, up: W.filter(x => x.won > 0).length, down: W.filter(x => x.won < 0).length, noFx: L.length - W.length, guess: W.filter(x => x.guess).length,
    by: Object.keys(by).sort().map(k => by[k]), tax: T ? Math.max(0, won - T.free) * T.rate : null, left: T ? Math.min(T.free, Math.max(0, T.free - won)) : null };
}
// 비용까지 뺀 한 해 셈. L = slgCalc 의 L(원화를 아는 것만 셈함), c = {b, f, s} 살 때·팔 때 수수료와 환전 비율(%), T = {rate, free} 또는 null. 돈은 원
// 한 건의 셈은 holdsell.js slpCost 와 같다: 매매수수료는 양도차익에서 빼고(gain), 환전 비용은 세금에서 빼지 않는다. net = gain − 환전 비용(세금 전), 세금은 한 해 합계에만 매긴다
function slgCost(L, c, T) {
  if (![c.b, c.f, c.s].every(v => typeof v === "number" && isFinite(v) && v >= 0 && v < 100)) return null;
  const by = {}, S = { n: 0, fee: 0, ex: 0, gain: 0, net: 0, flip: 0 };
  L.forEach(x => {
    if (x.won == null) return;
    const got = x.q * x.s * x.sf, paid = x.q * x.b * x.bf, sellFee = got * c.f / 100, buyFee = paid * c.b / 100, fee = sellFee + buyFee, ex = ((got - sellFee) + (paid + buyFee)) * c.s / 100, gain = x.won - fee, net = gain - ex;
    by[x.id] = { fee, ex, gain, net }; S.n++; S.fee += fee; S.ex += ex; S.gain += gain; S.net += net; if (x.won > 0 && net <= 0) S.flip++;
  });
  const tax = T ? Math.max(0, S.gain - T.free) * T.rate : null;
  return Object.assign(S, { by, tax, left: T ? Math.min(T.free, Math.max(0, T.free - S.gain)) : null, real: S.net - (tax || 0) });
}
// 판 뒤 지금까지 한 건 셈. R = [{d, c}] 저장 종가(옛날이 앞, 분할 조정), now = 지금 가격 또는 null, splits = [{date, ratio}] 또는 null
// 저장 종가는 분할 조정 값이라, 판 뒤에 분할이 있었으면 적은 판 가격 ÷ 비율, 주 수 × 비율로 맞춘다. hi·lo 는 판 다음 거래일부터의 종가
// 셈할 가격이 없으면 { why: "none"(시세 없음) | "wait"(판 날 뒤 종가가 아직 없음) }
function slgAfter(x, R, now, splits) {
  const sold = x.t || x.d, k = (Array.isArray(splits) ? splits : []).reduce((m, z) => (z && z.date > sold && z.ratio > 0 ? m * z.ratio : m), 1), s = x.s / k, q = x.q * k, L = (R || []).filter(r => r.d > sold), last = L[L.length - 1];
  if (!(now > 0) && !last) return { why: R && R.length ? "wait" : "none" };
  const px = now > 0 ? now : last.c, o = { k, s, q, px, now: now > 0, d: now > 0 ? "" : last.d, days: L.length, pct: (px / s - 1) * 100, usd: (px - s) * q, hi: null, lo: null };
  L.forEach(r => { if (!o.hi || r.c > o.hi.c) o.hi = r; if (!o.lo || r.c < o.lo.c) o.lo = r; });
  return o;
}
// 여러 건 요약. 0.05% 안쪽 차이는 "같음"
function slgAfterSum(A) {
  const L = A.filter(a => a && !a.why); return { n: L.length, miss: A.length - L.length, up: L.filter(a => a.pct >= 0.05).length, down: L.filter(a => a.pct <= -0.05).length, usd: L.reduce((t, a) => t + a.usd, 0) };
}
// 티커를 글자 이름으로 읽을 때 받침이 있으면(L · M · N · R) a, 없으면 b
function slgJosa(sym, a, b) { return /[LMNR]$/.test(sym) ? a : b; }
// 판 뒤를 견줄 종목(base, 처음 값 QQQ)과 견주기 한 건. 아래 설명의 QQQ 는 base 를 뜻한다. R = 그 종목, Q = QQQ 저장 종가(둘 다 옛날이 앞, 분할 조정). 이 종목은 판 가격부터(slgAfter 와 같음), QQQ 는 판 날 종가(쉬는 날이면 앞의 종가)부터, 둘 다 끝 날은 같다
// → { end, days, from, own, base (%), diff(%p), amt 판 돈, ownUsd, baseUsd } 또는 { why: "same" QQQ 를 판 것 | "none" 종가 없음 | "old" QQQ 자료보다 먼저 팖 | "wait" 판 뒤 종가가 아직 없음 }
function slgVs(x, R, Q, splits, base0) {
  if (x.sym === (base0 || SLG_VS)) return { why: "same" }; if (!R || !R.length || !Q || !Q.length) return { why: "none" };
  const sold = x.t || x.d, a = R[R.length - 1].d, b = Q[Q.length - 1].d, end = a < b ? a : b, from = Q.filter(r => r.d <= sold).pop();
  if (!from) return { why: "old" }; if (end <= sold) return { why: "wait" }; if ((Date.parse(sold) - Date.parse(from.d)) / 86400000 > SLG_VSGAP) return { why: "none" };
  const A = slgAfter(x, R.filter(r => r.d <= end), null, splits), z = Q.filter(r => r.d <= end).pop(); if (A.why) return { why: A.why }; if (z.d <= from.d) return { why: "wait" };
  const base = (z.c / from.c - 1) * 100, amt = x.s * x.q; return { end, days: A.days, from: from.d, own: A.pct, base, diff: A.pct - base, amt, ownUsd: A.usd, baseUsd: amt * base / 100 };
}
// 여러 건 요약. 끝 날이 종목마다 다를 수 있어 end 는 [가장 이른 날, 가장 늦은 날]. 0.05%p 안쪽은 "비슷"
function slgVsSum(V) {
  const L = V.filter(v => v && !v.why), add = k => L.reduce((t, v) => t + v[k], 0), E = L.map(v => v.end).sort(), amt = add("amt");
  return { n: L.length, same: V.filter(v => v && v.why === "same").length, miss: V.filter(v => !v || (v.why && v.why !== "same")).length, up: L.filter(v => v.diff >= 0.05).length, down: L.filter(v => v.diff <= -0.05).length, few: L.filter(v => v.days < SLG_VSFEW).length, amt, ownUsd: add("ownUsd"), baseUsd: add("baseUsd"), own: amt ? add("ownUsd") / amt * 100 : 0, base: amt ? add("baseUsd") / amt * 100 : 0, end: [E[0], E[E.length - 1]] };
}
// 살 때 환율을 비운 기록 가운데 산 기록으로 채울 수 있는 것 [{id, f}]. at(기록) → bylAt 결과 또는 null
// 산 것보다 많이 팔았거나, 환율을 모르거나, 적힌 산 단가가 산 기록과 0.05% 넘게 다르면(다른 기준으로 적은 것) 고르지 않는다
function slgFxFill(L, at) {
  const out = []; L.forEach(x => {
    if (x.guess === false || x.guess == null && x.bf) return; const r = at(x), f = r && r.fx ? Math.round(r.fx * 100) / 100 : 0;
    if (r && !r.over && r.qty > 0 && r.avg > 0 && x.q <= r.qty + 1e-6 && Math.abs(x.b / r.avg - 1) <= 5e-4 && f >= 500 && f <= 5000) out.push({ id: x.id, f });
  }); return out;
}
// 적힌 산 단가가 산 기록과 다른 것 [{id, b 적힌 단가, nb 산 기록 단가, bf? 적힌 환율, nf? 바꿀 환율, sure}]. at(기록) = 고른 셈법, at2(기록) = 다른 셈법의 bylAt 결과 또는 null
// sure = 적힌 단가가 다른 셈법의 값과 같음(셈법이 바뀌어 생긴 차이). 환율은 적힌 값도 다른 셈법의 값과 같을 때만 함께 바꾼다 — 사람이 따로 적은 환율은 그대로 둔다
// 산 것보다 많이 팔았거나 남은 주 수가 모자라면 산 기록이 덜 적힌 것이라 견주지 않는다
function slgBuyFix(L, at, at2) {
  const good = (r, q) => !!r && !r.over && r.qty > 0 && r.avg > 0 && q <= r.qty + 1e-6, cut = (v, k) => +v.toFixed(k), near = (b, avg) => Math.abs(b - cut(avg, 4)) < 1e-9 || Math.abs(b / avg - 1) <= 5e-4, out = [];
  L.forEach(x => {
    const r = at(x); if (!good(r, x.q) || near(x.b, r.avg) || !(cut(r.avg, 4) > 0)) return;
    const o = at2(x), sure = good(o, x.q) && near(x.b, o.avg), w = { id: x.id, b: x.b, nb: cut(r.avg, 4), sure }; if (x.bf) w.bf = x.bf;
    if (sure && x.bf && o.fx && Math.abs(x.bf - o.fx) <= 0.011 && r.fx >= 500 && r.fx <= 5000 && cut(r.fx, 2) !== x.bf) w.nf = cut(r.fx, 2);
    out.push(w);
  });
  return out;
}
// 한 종목만의 요약. L = slgFill 결과(여러 해가 섞여 있어도 됨), year = 볼 해. 이익 · 손실 건수는 달러 기준, pct 는 손익 합 ÷ 산 돈 합
// 원화 합은 환율을 아는 것만(뺀 건수 noFx). years 는 그 종목을 판 해마다의 {y, n, usd}(최근 해가 앞), all 은 모든 해 합계
function slgPick(L, sym, year) {
  const M = L.filter(x => x.sym === sym), sum = A => { const W = A.filter(x => x.won != null), paid = A.reduce((t, x) => t + x.q * x.b, 0), usd = A.reduce((t, x) => t + x.usd, 0); return { n: A.length, usd, paid, pct: paid > 0 ? usd / paid * 100 : 0, up: A.filter(x => x.usd > 0.004).length, down: A.filter(x => x.usd < -0.004).length, won: W.reduce((t, x) => t + x.won, 0), noFx: A.length - W.length }; };
  const ys = [...new Set(M.map(x => x.d.slice(0, 4)))].sort().reverse();
  return Object.assign(sum(M.filter(x => x.d.slice(0, 4) === String(year))), { years: ys.map(y => { const o = sum(M.filter(x => x.d.slice(0, 4) === y)); return { y, n: o.n, usd: o.usd }; }), all: sum(M) });
}
// 그 해 기록 가운데 결제일로 바꾸지 않았고(t 없음), 적힌 날을 판 날로 보면 결제일이 다음 해가 되는 건수. kr(날짜) → 한국 결제일 또는 null
function slgLate(rows, year, kr) { return rows.filter(x => { if (x.t || x.d.slice(0, 4) !== String(year) || x.d.slice(5, 7) !== "12") return false; const k = kr(x.d); return !!k && k.slice(0, 4) > String(year); }).length; }
if (typeof module !== "undefined") module.exports = { slgLate, slgPick, slgClean, slgFill, slgCalc, slgCost, slgAfter, slgAfterSum, slgVs, slgVsSum, slgJosa, slgFxFill, slgBuyFix };

if (typeof document !== "undefined" && typeof window !== "undefined") (function () {
  const form = document.getElementById("watchForm"); if (!form || typeof avcNum !== "function" || typeof window.htxGet !== "function" || typeof dspFx !== "function" || typeof onShow === "undefined") return;
  const OPEN = "watch-soldlog-open", B = "#hslog", kst = () => new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10);
  let open = window.innerWidth >= 820, rows = [], saveOk = true, fx = null, fxBad = false, year = kst().slice(0, 4), edit = "", kill = "", all = false, painted = "", note = "", noteOk = true, fee = false, conv = null, dayKey = "", buyKey = "", fxBack = null, fixBack = null, fixOpen = false, pick = "", vsWant = "", vsBase = SLG_VS;
  try { fee = localStorage.getItem(SLG_FEE) === "1"; } catch (e) { /* 처음 값(빼지 않음) */ }
  try { const v = localStorage.getItem(OPEN); if (v != null) open = v === "1"; } catch (e) { /* 기억 못 해도 동작 */ }
  const read = () => { try { rows = slgClean(JSON.parse(localStorage.getItem(SLG_KEY))); } catch (e) { rows = []; } };
  const save = () => { rows = slgClean(rows); try { localStorage.setItem(SLG_KEY, JSON.stringify(rows)); saveOk = true; } catch (e) { saveOk = false; } };
  read(); if (rows.length && !rows.some(x => x.d.startsWith(year))) year = rows[0].d.slice(0, 4);
  const st = document.createElement("style");
  st.textContent = B + "{background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:6px 14px 12px;display:flex;flex-direction:column;gap:8px}" + B + " [hidden]{display:none!important}"
    + B + " .sgh{display:flex;align-items:center;justify-content:space-between;gap:10px;min-height:40px;width:100%;padding:0;text-align:left;font-size:15px;font-weight:600}" + B + " .sgh i{flex:0 0 auto;font-style:normal;font-size:12px;font-weight:400;color:var(--soft);border:1px solid var(--line);border-radius:999px;padding:4px 11px}"
    + B + " p{margin:0;font-size:13px;color:var(--soft);overflow-wrap:anywhere}" + B + " p b{font-weight:600;color:var(--ink)}" + B + " p b.up{color:var(--up)}" + B + " p b.down{color:var(--down)}" + B + " .sgw{color:var(--ma5)}" + B + " .sgok{color:var(--up)}" + B + " .sgf{font-size:11.5px;color:var(--muted)}" + B + " .sgin," + B + " .sgout{display:flex;flex-direction:column;gap:8px}" + B + " h3{margin:6px 0 0;font-size:13px;font-weight:600}"
    + B + " form{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}" + B + " form label{display:flex;flex-direction:column;justify-content:flex-end;gap:4px;font-size:12px;color:var(--soft);min-width:0}" + B + " form .sgwide{grid-column:1/-1}" + B + " form .sgcut{grid-column:1/-1;flex-direction:row;align-items:center;justify-content:flex-start;gap:8px;min-height:40px;font-size:13px}" + B + " .sgcut input{width:20px;height:20px;min-height:0;margin:0;accent-color:var(--up)}" + B + " .sgfee{display:flex;align-items:center;gap:10px;min-height:44px;font-size:13px;color:var(--ink)}" + B + " .sgfee input{flex:0 0 auto;width:20px;height:20px;min-height:0;padding:0;accent-color:var(--ma20)}"
    + B + " input{font:inherit;font-size:16px;color:var(--ink);background:var(--bg);border:1px solid var(--line);border-radius:10px;padding:8px 10px;min-height:44px;width:100%;min-width:0;color-scheme:dark}" + B + " input::placeholder{color:var(--muted)}" + B + " input:focus-visible{outline:2px solid var(--ma20);outline-offset:1px}" + B + " input[aria-invalid=true]{border-color:var(--ma5)}" + B + " .sgsym{text-transform:uppercase}" + B + " .sgsym::placeholder{text-transform:none}"
    + B + " .sgd{grid-column:1/-1;display:flex;flex-direction:column;gap:6px;border:1px solid var(--line);border-radius:10px;padding:9px 11px}" + B + " .sgd p{color:var(--ink)}" + B + " .sgd p.sgw{color:var(--ma5)}" + B + " .sgr{grid-column:1/-1;display:flex;flex-wrap:wrap;gap:8px}" + B + " .sgy button[aria-pressed=true]{background:var(--ink);color:var(--bg);border-color:var(--ink);font-weight:600}"
    + B + " ul," + B + " dl{list-style:none;margin:0;padding:0;border-top:1px solid var(--line)}" + B + " dl div," + B + " li{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:1px 12px;align-items:baseline;padding:8px 0;border-bottom:1px solid var(--line);font-size:13.5px}" + B + " dt{color:var(--soft)}" + B + " dd{margin:0;text-align:right}" + B + " .sgt dt," + B + " .sgt dd," + B + " li b{font-weight:600;color:var(--ink)}"
    + B + " li small{font-size:12px;color:var(--soft);overflow-wrap:anywhere}" + B + " li .sgaf{display:block;color:var(--ink)}" + B + " .sgaf .up{color:var(--up)}" + B + " .sgaf .down{color:var(--down)}" + B + " li .sgv{text-align:right}" + B + " li .sgr{margin-top:4px}" + B + " .wbtn{align-self:flex-start}"
    + B + " .sgpick{display:flex;align-items:center;gap:10px;white-space:nowrap;margin-top:6px;font-size:12px;color:var(--soft)}" + B + " .sgpick select{font:inherit;font-size:16px;color:var(--ink);background:var(--bg);border:1px solid var(--line);border-radius:10px;padding:8px 10px;min-height:44px;min-width:0;flex:1 1 auto;max-width:320px;color-scheme:dark}" + B + " .sgpick select:focus-visible{outline:2px solid var(--ma20);outline-offset:1px}";
  document.head.appendChild(st);
  const el = (to, tag, cls, text) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; to.appendChild(x); return x; };
  const btn = (to, t, cls) => { const b = el(to, "button", cls || "wbtn", t); b.type = "button"; return b; }, put = (p, t) => p.appendChild(document.createTextNode(t)), bold = (p, t, c) => el(p, "b", "num " + (c || ""), t);
  const num = (v, k) => Math.abs(v).toLocaleString("en-US", { minimumFractionDigits: k, maximumFractionDigits: k }), price = v => "$" + v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 4 }), gainU = v => (Math.abs(v) < 0.005 ? "$0" : (v < 0 ? "\u2212" : "+") + "$" + num(v, 2)), sh = v => v.toLocaleString("en-US", { maximumFractionDigits: 4 }) + "주";
  const won = n => (Math.round(n) < 0 ? "\u2212" : "") + num(Math.round(n), 0) + "원", gain = n => (Math.round(n) > 0 ? "+" : "") + won(n), tone = n => (n > 0.004 ? "up" : n < -0.004 ? "down" : ""), pct = v => (Math.abs(v) < 0.05 ? "" : v < 0 ? "\u2212" : "+") + num(v, 1) + "%", rate = v => v.toLocaleString("en-US", { maximumFractionDigits: 2 }) + "원";
  const fxOn = d => dspFx(fx, d), hold = s => { const o = window.avcMap()[s] || {}, a = avcNum(o.avg), q = avcNum(o.qty); return { avg: a > 0 ? a : null, qty: q > 0 ? q : null }; };
  const box = document.createElement("section"); box.id = "hslog"; box.setAttribute("aria-label", "판 기록과 확정 손익"); form.before(box);
  const head = btn(box, "판 기록 · 확정 손익", "sgh"), arrow = el(head, "i"), top = el(box, "div", "sgout"), inn = el(box, "div", "sgin"), h3 = el(inn, "h3"), f = el(inn, "form"), say = el(inn, "p"), feeL = el(inn, "label", "sgfee"), feeI = el(feeL, "input"), out = el(inn, "div", "sgout"); f.noValidate = true; f.autocomplete = "off"; say.setAttribute("role", "status");
  const I = {}; [["sym", "종목 티커", "예: MU"], ["d", "판 날 (12월 말이면 결제일)", ""], ["q", "판 주 수", "예: 3"], ["s", "판 가격 ($)", "예: 120.5"], ["b", "산 평균 단가 ($)", "예: 100"], ["bf", "살 때 환율 (원, 모르면 비움)", ""], ["sf", "판 날 환율 (원, 비워도 됨)", ""]].forEach(([k, t, ph]) => { const i = el(el(f, "label", "", t), "input", k === "sym" ? "sgsym" : ""); i.type = k === "d" ? "date" : "text"; if (k !== "sym" && k !== "d") i.inputMode = "decimal"; if (k === "sym") { i.setAttribute("autocapitalize", "characters"); i.spellcheck = false; } i.maxLength = 14; i.placeholder = ph; i.dataset.slg = k; I[k] = i; });
  I.d.min = "2000-01-01"; I.d.value = kst();
  // 아직 오지 않은 결제일도 적을 수 있게: 지금까지 판 것이 결제될 수 있는 가장 늦은 날까지
  const maxDay = () => { const m = typeof window.stlMax === "function" ? window.stlMax() : null, k = kst(); return m && m > k ? m : k; };
  const dayBox = el(f, "div", "sgd"); dayBox.hidden = true; dayBox.setAttribute("aria-live", "polite"); I.d.parentNode.after(dayBox);
  I.sf.parentNode.classList.add("sgwide");
  const buyBox = el(f, "div", "sgd"); buyBox.hidden = true; buyBox.setAttribute("aria-live", "polite"); I.bf.parentNode.after(buyBox);
  // 산 기록(buylog.js)에서 그 종목을 그날 팔기 직전의 평균 단가 · 살 때 평균 환율. 산 기록이 없으면 null
  const buys = () => { try { return typeof bylClean === "function" && typeof bylAt === "function" ? bylClean(JSON.parse(localStorage.getItem(BYL_KEY))) : []; } catch (e) { return []; } };
  const splitsOf = s => { const m = typeof indexInfo !== "undefined" && indexInfo && indexInfo.tickers ? indexInfo.tickers.find(t => t.sym === s) : null; return m && m.splits; };
  // 셈법은 "산 기록" 카드에서 고른 것(bylHow). "먼저 산 것부터"면 이번에 파는 q 주만의 값이라 판 주 수가 있어야 나온다
  const atOf = (BL, s, d, skip, q, how) => (BL.length ? bylAt(BL, rows, splitsOf, fxOn, s, d, skip, how || bylHow(), q) : null), cut4 = v => String(+v.toFixed(4)), cut2 = v => String(+v.toFixed(2));
  // 고른 해에서 적힌 산 단가가 산 기록과 다른 것(slgBuyFix)
  const fixes = BL => { if (!BL.length) return []; const other = bylHow() === BYL_FIFO ? "avg" : BYL_FIFO, at = how => x => atOf(BL, x.sym, x.t || x.d, x.id, x.q, how); return slgBuyFix(rows.filter(x => x.d.startsWith(year)), at(), at(other)); };
  function buyHint() {
    const s = I.sym.value.trim().toUpperCase(), d = conv && conv.d === I.d.value ? conv.t : I.d.value, q = avcNum(I.q.value), BL = buys(), r = d ? atOf(BL, s, d, edit, q) : null, first = !!r && !!r.lots, later = !r && BL.some(x => x.sym === s);
    const fOk = !!r && r.fx >= 500 && r.fx <= 5000, same = !!r && r.qty > 0 && r.avg > 0 && I.b.value.trim() === cut4(r.avg) && (!fOk || I.bf.value.trim() === cut2(r.fx)), k = JSON.stringify([s, d, q, first, r, later, same, !!fx, fxBad]); if (k === buyKey) return; buyKey = k;
    buyBox.textContent = ""; buyBox.hidden = !r && !later; if (buyBox.hidden) return;
    if (!r) { el(buyBox, "p", "", "\"산 기록\"에 적은 " + s + "는 모두 이 판 날보다 뒤에 산 것이라 채울 값이 없습니다."); return; }
    if (r.over) { el(buyBox, "p", "sgw", "\"산 기록\"의 " + s + "는 판 것이 산 것보다 " + sh(r.over) + " 많아 평균 단가를 채우지 않습니다. 빠진 산 기록을 먼저 확인해 주세요."); return; }
    if (!(r.qty > 0)) { el(buyBox, "p", "sgw", "\"산 기록\"대로면 이날 팔 수 있는 " + s + "가 남아 있지 않습니다. 빠진 산 기록이 있는지 확인해 주세요."); return; }
    if (first && !r.cut) { el(buyBox, "p", q > 0 ? "sgw" : "", q > 0 ? "판 주 수가 산 기록에 남은 것(" + sh(r.qty) + ")보다 많습니다. 빠진 산 기록이 있는지 확인해 주세요." : "판 주 수를 적으면 먼저 산 것부터 판 것으로 쳐서 산 평균 단가를 셈합니다(이날 팔기 전 " + sh(r.qty) + ")."); return; }
    const p = el(buyBox, "p"); put(p, first ? "\"산 기록\"에서 먼저 산 것부터 " + sh(r.cut) + "의 평균 단가는 " : "\"산 기록\"대로면 이날 " + s + " 평균 단가는 "); bold(p, price(+r.avg.toFixed(4))); if (fOk) { put(p, ", 살 때 평균 환율은 "); bold(p, rate(r.fx)); } put(p, "입니다(팔기 전 " + sh(r.qty) + ").");
    if (r.k) el(buyBox, "p", "", "산 뒤 이날까지의 주식 분할을 반영한 값입니다.");
    if (!fOk) el(buyBox, "p", "sgw", fx || fxBad ? "환율을 모르는 산 기록이 있어 살 때 환율은 채우지 않습니다." : "환율을 불러오는 중…");
    if (q > r.qty + 1e-6) el(buyBox, "p", "sgw", "판 주 수가 산 기록에 남은 것보다 많습니다. 빠진 산 기록이 있는지 확인해 주세요.");
    if (same) el(buyBox, "p", "sgok", "적은 산 단가 · 환율이 산 기록과 같습니다."); else btn(buyBox, fOk ? "산 단가 · 환율 채우기" : "산 단가 채우기").dataset.sgbuy = "1";
  }
  buyBox.addEventListener("click", e => {
    if (!e.target.closest("[data-sgbuy]")) return; const r = atOf(buys(), I.sym.value.trim().toUpperCase(), conv && conv.d === I.d.value ? conv.t : I.d.value, edit, avcNum(I.q.value)); if (!r || r.over || !(r.qty > 0) || !(r.avg > 0)) return;
    I.b.value = cut4(r.avg); I.b.removeAttribute("aria-invalid"); if (r.fx >= 500 && r.fx <= 5000) { I.bf.value = cut2(r.fx); I.bf.removeAttribute("aria-invalid"); } hints(); ok.focus({ preventScroll: true });
  });
  // conv = {t 판 날, d 결제일}: 바꾼 뒤에 날짜를 다시 고르면 풀린다
  function dayHint() {
    const d = I.d.value; if (conv && conv.d !== d) conv = null;
    const s = typeof window.stlDay === "function" ? window.stlDay(conv ? conv.t : d) : null, k = JSON.stringify([d, conv, s]); if (k === dayKey) return; dayKey = k;
    dayBox.textContent = ""; dayBox.hidden = !s; if (!s) return;
    if (s.off) { el(dayBox, "p", "sgw", s.from + "은 미국 장도 한국 결제도 쉬는 날입니다. 날짜를 다시 확인해 주세요."); return; }
    const p = el(dayBox, "p"), other = String(s.year) !== (conv ? conv.t : d).slice(0, 4);
    if (conv) { put(p, "미국 " + s.from + "에 판 것을 한국 결제일로 바꿨습니다. "); bold(p, s.year + "년 세금"); put(p, "에 들어갑니다."); btn(dayBox, "판 날로 되돌리기").dataset.sgday = "back"; return; }
    put(p, "미국 " + s.from + "에 판 것이면 한국 결제일은 "); bold(p, s.to); put(p, ", "); bold(p, s.year + "년 세금"); put(p, "입니다. 이미 결제일을 적었다면 그대로 두세요.");
    if (other) el(dayBox, "p", "sgw", "판 해와 세금이 들어가는 해가 다릅니다.");
    btn(dayBox, "결제일로 바꾸기").dataset.sgday = "to";
  }
  dayBox.addEventListener("click", e => {
    const b = e.target.closest("[data-sgday]"); if (!b) return;
    if (b.dataset.sgday === "back") { const t = conv && conv.t; conv = null; if (t) I.d.value = t; }
    else { const t = I.d.value, s = window.stlDay(t); if (!s || !s.kr) return; conv = { t, d: s.kr }; I.d.value = s.kr; }
    I.d.removeAttribute("aria-invalid"); hints(); const n = dayBox.querySelector("button"); if (n) n.focus({ preventScroll: true });
  });
  const cutL = el(f, "label", "sgcut"), cut = el(cutL, "input"), cutT = el(cutL, "span"); cut.type = "checkbox"; cutL.hidden = true;
  const fr = el(f, "div", "sgr"), ok = el(fr, "button", "wbtn on", "기록에 넣기"), stop = btn(fr, "고치기 그만"); ok.type = "submit";
  feeI.type = "checkbox"; feeI.id = "slgFee"; feeI.checked = fee; el(feeL, "span", "", "수수료 · 환전 비용까지 빼 보기");
  feeI.addEventListener("change", () => { fee = feeI.checked; try { localStorage.setItem(SLG_FEE, fee ? "1" : "0"); } catch (e) { /* 기억만 못 함 */ } safe(); });
  const tell = (t, good) => { note = t; noteOk = !!good; say.textContent = t; say.className = good ? "sgok" : "sgw"; };
  // 적는 칸의 안내(비우면 무엇으로 셈하는지)만 고친다 — 적던 칸은 건드리지 않는다
  function hints() {
    const s = I.sym.value.trim().toUpperCase(), h = hold(s), q = avcNum(I.q.value), x = fxOn(I.d.value); I.d.max = maxDay(); dayHint(); buyHint();
    I.b.placeholder = h.avg ? "비우면 " + price(h.avg) : "예: 100"; I.sf.placeholder = x ? "비우면 " + rate(x) : "예: 1340 (저장된 값 없음)"; I.bf.placeholder = "비우면 판 날 환율";
    const can = !edit && h.qty && q > 0 && q <= h.qty + 1e-9; if (cutL.hidden === !!can) cutL.hidden = !can; if (!can) cut.checked = false; else cutT.textContent = "내 보유에서도 " + sh(q) + " 빼기 (지금 " + sh(h.qty) + " → " + sh(Math.max(0, h.qty - q)) + ")";
    h3.textContent = edit ? "기록 고치기" : "판 것 적기"; ok.textContent = edit ? "고친 값 저장" : "기록에 넣기"; stop.hidden = !edit;
    if (typeof pckForm === "function") pckForm(I.s.parentNode, { sym: s, d: conv ? conv.t : I.d.value, p: avcNum(I.s.value), loose: !conv, fx: x }, splitsOf);
  }
  function clear() { edit = ""; ["sym", "q", "s", "b", "bf", "sf"].forEach(k => { I[k].value = ""; }); Object.keys(I).forEach(k => I[k].removeAttribute("aria-invalid")); cut.checked = false; hints(); }
  function submit() {
    const s = I.sym.value.trim().toUpperCase(), h = hold(s), v = {}, bad = [], fail = (k, t) => { I[k].setAttribute("aria-invalid", "true"); bad.push([k, t]); }; Object.keys(I).forEach(k => I[k].removeAttribute("aria-invalid"));
    if (!/^[A-Z][A-Z0-9.\-]{0,9}$/.test(s)) fail("sym", "종목 티커(영문)");
    const d = I.d.value; if (!/^20\d{2}-\d{2}-\d{2}$/.test(d) || d > maxDay()) fail("d", maxDay() > kst() ? "판 날(결제일이면 " + maxDay().slice(5).replace("-", "/") + "까지)" : "판 날(오늘까지)");
    [["q", "판 주 수"], ["s", "판 가격"]].forEach(([k, t]) => { v[k] = avcNum(I[k].value); if (!(v[k] > 0)) fail(k, t); });
    v.b = avcNum(I.b.value); if (v.b === null && h.avg && !edit) v.b = h.avg; if (!(v.b > 0)) fail("b", "산 평균 단가");
    [["bf", "살 때 환율(500~5,000)"], ["sf", "판 날 환율(500~5,000)"]].forEach(([k, t]) => { const n = avcNum(I[k].value); if (n === null) return; if (n >= 500 && n <= 5000) v[k] = n; else fail(k, t); });
    if (bad.length) { tell("다시 확인해 주세요: " + bad.map(x => x[1]).join(", "), false); I[bad[0][0]].focus(); return; }
    if (!edit && rows.length >= SLG_MAX) { tell("기록은 " + SLG_MAX + "건까지입니다. 오래된 것을 지운 뒤 넣어 주세요.", false); return; }
    const was = edit, id = edit || Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36), rec = Object.assign({ id, sym: s, d }, conv && conv.d === d ? { t: conv.t } : {}, v), doCut = !edit && !cutL.hidden && cut.checked;
    rows = rows.filter(x => x.id !== id).concat(rec); save(); year = d.slice(0, 4); if (pick !== s) pick = "";   // 방금 넣은 것이 골라 둔 종목에 가려지지 않게
   
    if (doCut) { const n = Math.round((h.qty - v.q) * 1e6) / 1e6; window.avcSet(s, "qty", n > 0 ? String(n) : ""); document.querySelectorAll("#hsm [data-hss]").forEach(i => { if (i.dataset.hss === s && i.dataset.hsf === "qty") i.value = n > 0 ? String(n) : ""; }); }
    clear(); tell(s + " " + sh(v.q) + (was ? " 기록을 고쳤습니다." : "를 기록에 넣었습니다.") + (doCut ? " 내 보유의 주식 수도 줄였습니다." : ""), true);
    painted = ""; safe(); if (doCut) { try { if (typeof renderWatch === "function") renderWatch(); } catch (e) { /* 값은 이미 바뀌었다 */ } }
  }
  // 견줄 종목: 저장 종가가 있는 종목에서 고른 것. 목록에 없으면(또는 읽지 못하면) QQQ
  const nameOf = s => (typeof books !== "undefined" && books[s] || {}).name || "", vsList = () => { const L = typeof books === "undefined" ? [] : Object.keys(books).filter(s => ((books[s] || {}).rows || []).some(r => r && !r.live && r.c > 0)).sort(); return L.includes(SLG_VS) ? [SLG_VS].concat(L.filter(s => s !== SLG_VS)) : L; };
  function vsRead(list) { let w = vsWant; try { const v = localStorage.getItem(SLG_VSKEY); if (v != null) w = v; } catch (e) { /* 이번 화면에서 고른 값만 */ } vsBase = list.includes(w) ? w : SLG_VS; }
  // 판 뒤 견줄 가격: 이 화면이 1분마다 받아 둔 지금 가격(6시간 안) > 저장된 마지막 종가. 새로 부르지 않는다
  function after(x) {
    const b = typeof books !== "undefined" ? books[x.sym] : null, R = b && b.rows ? b.rows.filter(r => r && !r.live && r.c > 0) : []; let g = null; try { g = typeof window.watchNowGet === "function" ? window.watchNowGet(x.sym) : null; } catch (e) { /* 저장 종가로 */ }
    const live = g && g.price > 0 && Date.now() - g.at <= 6 * 3600000, m = typeof indexInfo !== "undefined" && indexInfo && indexInfo.tickers ? indexInfo.tickers.find(t => t.sym === x.sym) : null;
    const q = typeof books !== "undefined" ? books[vsBase] : null, Q = q && q.rows ? q.rows.filter(r => r && !r.live && r.c > 0) : [];
    // 장이 쉴 때 받아 둔 마지막 거래일 종가(watchBarGet). 판 날보다 뒤일 때만. 최저 · 최고 종가와 거래일 수는 저장 일봉으로만 센다
    const B = live ? null : typeof window.watchBarGet === "function" ? window.watchBarGet(x.sym) : null, use = B && B.d > (x.t || x.d) ? B : null, A = slgAfter(x, R, live ? g.price : use ? use.px : null, m && m.splits);
    if (use && !A.why) { A.now = false; A.d = use.d; }
    return Object.assign(A, { at: live ? g.at : 0, vs: slgVs(x, R, Q, m && m.splits, vsBase) });
  }
  const md = d => d.slice(5).replace("-", "/"), hm = t => new Date(t + 9 * 3600000).toISOString().slice(11, 16);
  function paint() {
    const X = window.htxGet(), T = X.state === "ok" ? X.cfg : null, now = kst().slice(0, 4), years = [...new Set(rows.map(x => x.d.slice(0, 4)).concat(now))].sort().reverse(); if (!years.includes(year)) year = years[0];
    const syms = [...new Set(rows.filter(x => x.d.startsWith(year)).map(x => x.sym))].sort(); if (syms.length < 2 || !syms.includes(pick)) pick = "";
    const VL = vsList(); vsRead(VL);
    const AF = {}; if (open) rows.forEach(x => { if (x.d.startsWith(year)) AF[x.id] = after(x); });
    if (open) hints();
    const canFee = typeof window.slpRates === "function", F = fee && canFee && rows.length ? window.slpRates() : null; feeL.hidden = !canFee || !rows.length;
    const BL = open && rows.length ? buys() : [], fill = BL.length ? slgFxFill(rows.filter(x => x.d.startsWith(year)).map(x => slgFill(x, fxOn)), x => atOf(BL, x.sym, x.t || x.d, x.id, x.q)) : [];
    const SW = BL.length && typeof swpData === "function" ? swpData({ sells: rows, buys: BL, splitsOf, ids: new Set(rows.filter(x => x.d.startsWith(year) && (!pick || x.sym === pick)).map(x => x.id)) }) : null;
    const ST = open && rows.length && typeof slsData === "function" ? slsData({ rows, buys: BL, year, pick, splitsOf, c: F && !F.none && !F.bad ? F.c : null }) : null;   // "번 매도와 잃은 매도"(sellstat.js)
    const fix = fixes(BL), PC = typeof pckScan === "function" ? pckScan(rows.map(x => ({ id: x.id, sym: x.sym, d: x.t || x.d, p: x.s, loose: !x.t, fx: x.sf || fxOn(x.d) })), splitsOf) : null, key = JSON.stringify([PC, SW, ST, vsBase, VL, pick, fix, fixBack, fixOpen, BL.length ? bylHow() : "", fill, fxBack, F, open, rows, year, now, edit, kill, all, saveOk, fxBad, fx && fx.length, T, String(X.done), X.state, AF, year < now && typeof window.htxOldAt === "function" ? window.htxOldAt(+year) : ""]); if (key === painted) return; painted = key;
    document.dispatchEvent(new Event("slg-year"));
    head.setAttribute("aria-expanded", String(open)); arrow.textContent = open ? "접기" : "펼치기"; inn.hidden = !open; top.textContent = ""; out.textContent = "";
    const R = slgCalc(rows, year, fxOn, T), C = F && !F.none && !F.bad && R.noFx < R.n ? slgCost(R.L, F.c, T) : null, p = el(top, "p"), wait = !fx && !fxBad;
    if (!rows.length) put(p, "이미 판 것을 적어 두면 올해 확정 손익과 어림 세금을 모아 셈합니다." + (open ? "" : " 펼쳐서 적을 수 있습니다."));
    else if (!R.n) put(p, year + "년에 판 기록이 없습니다.");
    else if (wait) put(p, "환율을 불러오는 중…");
    else { put(p, year + "년 " + R.n + "건, 확정 손익 "); if (R.noFx < R.n) { bold(p, gain(R.won), tone(R.won)); put(p, " (달러로 " + gainU(R.usd) + ")"); } else { bold(p, gainU(R.usd), tone(R.usd)); put(p, " · 원화는 환율이 없어 셈하지 못함"); } put(p, "."); if (C) { put(p, " 수수료와 환전 비용을 빼면 "); bold(p, gain(C.net), tone(Math.round(C.net))); put(p, "."); } }
    if (typeof slxPaint === "function") slxPaint(inn, out, rows.length && !wait ? { rows, year, years, fxOn, T, F, after, base: vsBase, baseName: nameOf(vsBase) } : null);   // "판 기록 내보내기"(sellexport.js)
    if (PC && PC.bad.length) put(p, " 가격이나 날짜를 확인할 기록이 " + PC.bad.length + "건 있습니다.");
    if (!open) return;
    if (PC) pckPaint(out, "sell", PC, () => { painted = ""; safe(); });
    if (years.length > 1) { const g = el(out, "div", "sgr sgy"); g.setAttribute("role", "group"); g.setAttribute("aria-label", "볼 해 고르기"); years.forEach(y => { const b = btn(g, y + "년"); b.dataset.sgy = y; b.setAttribute("aria-pressed", String(y === year)); }); }
    if (R.n && !wait) {
      const L = el(out, "dl"), row = (k, t, c, cl) => { const x = el(L, "div", cl || ""); el(x, "dt", "", k); el(x, "dd", "num " + (c || ""), t); };
      row("확정 손익 (달러)", gainU(R.usd), tone(R.usd)); if (R.noFx < R.n) { row("확정 손익 (원화)", gain(R.won), tone(R.won), "sgt"); row("원화로 이익 · 손실", R.up + "건 · " + R.down + "건"); if (T) { row("1년 기본공제에서 남은 몫", won(R.left)); row("어림 세금 (" + Math.round(T.rate * 1000) / 10 + "%)", won(R.tax)); } }
      if (X.state === "failed") el(out, "p", "sgw", "세율 자료를 읽지 못해 세금은 셈하지 않았습니다.");
      if (R.noFx) el(out, "p", "sgw", R.noFx + "건은 그날 환율이 저장돼 있지 않아 원화 합계와 세금에서 뺐습니다. \"고치기\"에서 판 날 환율을 적어 주세요." + (R.L.some(x => x.won == null && x.d > kst()) ? " 아직 오지 않은 결제일은 그날 환율이 저장된 뒤에 셈합니다." : ""));
      if (R.guess) el(out, "p", "sgw", R.guess + "건은 살 때 환율을 적지 않아 판 날 환율로 셈했습니다. 실제 세금은 살 때와 팔 때 환율을 따로 쓰므로 달라집니다.");
      if (fill.length) { el(out, "p", "", "그 가운데 " + fill.length + "건은 \"산 기록\"에서 살 때 평균 환율을 알 수 있습니다(산 평균 단가가 산 기록과 같은 것만)."); btn(out, "산 기록의 환율로 " + fill.length + "건 채우기", "wbtn on").dataset.sgfill = "1"; }
      if (fxBack) btn(out, "방금 채운 환율 " + fxBack.length + "건 되돌리기").dataset.sgback = "1";
      if (fix.length || fixBack) fixBox(R, fix);
      if (F) costs(R, F, C, T);
      if (year === now && R.noFx < R.n) {
        const sum = Math.round(C ? C.gain : R.won), v = sum / 10000, have = X.done, same = have != null && !Number.isNaN(have) && Math.abs(have - sum) < 1;
        if (same) el(out, "p", "sgok", "위 \"지금 모두 판다면 세금은\" 카드에 " + (C ? "매매수수료를 뺀 합계가" : "이 합계가") + " 들어가 있습니다.");
        else { el(out, "p", "", "위 \"지금 모두 판다면 세금은\"·\"일부만 판다면\" 카드의 올해 확정 손익 칸에는 지금 " + (have == null ? "아무것도 적혀 있지 않습니다." : Number.isNaN(have) ? "읽을 수 없는 값이 적혀 있습니다." : gain(have) + "이 적혀 있습니다.")); const b = btn(out, (have == null ? "" : "그 값 대신 ") + (C ? "매매수수료를 뺀 합계 넣기" : "이 합계 넣기"), "wbtn on"); b.dataset.sgtax = String(v); }
      }
      if (year < now && R.noFx < R.n) oldTax(C ? C.gain : R.won, !!C);
      if (R.by.length > 1) { el(out, "h3", "", "종목별" + (C ? " (비용을 빼기 전)" : "")); const u = el(out, "dl"); R.by.forEach(x => { const d = el(u, "div"); el(d, "dt", "", x.sym + " · " + x.n + "건"); el(d, "dd", "num " + tone(x.won), gain(x.won)); }); }
      // 종목 하나만 보기: 아래의 요약 · "팔고 난 뒤" · 목록만 바뀐다. 기억하지 않는다(다시 열면 모든 종목)
      if (syms.length > 1) {
        const lb = el(out, "label", "sgpick", "볼 종목"), se = el(lb, "select"); lb.id = "hslPick"; se.dataset.sgpick = "1"; [["", "모든 종목 " + R.n + "건"]].concat(syms.map(k => [k, k + " " + R.L.filter(x => x.sym === k).length + "건"])).forEach(([v, t]) => { const o = el(se, "option", "", t); o.value = v; }); se.value = pick;
      }
      const PL = pick ? R.L.filter(x => x.sym === pick) : R.L; if (pick) onlyOne(C);
      const S = slgAfterSum(PL.map(x => AF[x.id]));
      el(out, "h3", "", (pick ? pick + " · " : "") + "팔고 난 뒤 지금까지");
      if (S.n) {
        const u = el(out, "dl"), line = (k, t, c) => { const d = el(u, "div"); el(d, "dt", "", k); el(d, "dd", "num " + (c || ""), t); };
        line("판 가격보다 지금 높음 · 낮음", S.up + "건 · " + S.down + "건"); line("팔지 않고 그대로 뒀을 때와의 차이", gainU(S.usd), tone(S.usd));
        el(out, "p", "", "차이가 +이면 그대로 뒀을 때 지금 평가 금액이 더 크고, \u2212이면 판 금액이 더 큽니다. 지나고 나서 본 값이며 앞으로의 움직임을 뜻하지 않습니다. 배당, 환율, 세금, 판 돈을 다시 쓴 결과는 넣지 않았습니다.");
      }
      if (S.miss) el(out, "p", "sgw", S.miss + "건은 판 날 뒤의 가격이 없어 뺐습니다.");
      const W = slgVsSum(PL.map(x => AF[x.id].vs)), vb = vsBase, wa = slgJosa(vb, "과", "와"), eul = slgJosa(vb, "을", "를"), nm = nameOf(vb), lev = vb !== SLG_VS && typeof bvsLev === "function" ? bvsLev(nm) : 0;
      if (W.n || vb !== SLG_VS || W.same) {
        el(out, "h3", "", "같은 기간 " + vb + " " + wa + " 견주면");
        if (VL.length > 1) { const lb = el(out, "label", "sgpick", "견줄 종목"), se = el(lb, "select"); lb.id = "hslVsPick"; se.dataset.sgvs = "1"; VL.forEach(s => { const o = el(se, "option", "", s + (nameOf(s) ? " · " + nameOf(s) : "")); o.value = s; }); se.value = vb; }
      }
      if (W.n) {
        const u = el(out, "dl"), line = (k, t, c) => { const d = el(u, "div"); el(d, "dt", "", k); el(d, "dd", "num " + (c || ""), t); }; u.id = "hslVs"; u.setAttribute("aria-label", "판 뒤를 같은 기간 " + vb + " " + wa + " 견주기");
        line("견준 " + W.n + "건의 판 돈", price(+W.amt.toFixed(2))); line("팔지 않고 그대로 뒀다면", gainU(W.ownUsd) + " (" + pct(W.own) + ")", tone(W.ownUsd)); line("판 날 그 돈으로 " + vb + " " + eul + " 샀다면", gainU(W.baseUsd) + " (" + pct(W.base) + ")", tone(W.baseUsd)); line(vb + " 보다 높음 · 낮음", W.up + "건 · " + W.down + "건");
        el(out, "p", "", "판 날부터 " + (W.end[0] === W.end[1] ? "" : md(W.end[0]) + " ~ ") + md(W.end[1]) + " 종가까지입니다. 받은 지금 가격은 쓰지 않아 위의 차이와 다를 수 있습니다. 판 종목은 실제 판 가격부터, " + vb + (vb === SLG_VS ? "(나스닥 100 ETF)는" : " " + slgJosa(vb, "은", "는")) + " 판 날 종가부터 셈했고 배당, 환율, 세금, 비용은 넣지 않았습니다. 지나고 나서 본 값이며 어느 쪽이 앞으로 더 낫다는 뜻이 아닙니다.");
        if (W.few) el(out, "p", "sgw", W.few + "건은 판 지 " + SLG_VSFEW + "거래일이 안 돼, 며칠의 우연으로도 차이가 크게 바뀝니다.");
        if (lev) el(out, "p", "sgw", vb + " " + slgJosa(vb, "은", "는") + " 하루 등락의 " + lev + "배를 좇는 레버리지 ETF 라 흔들림이 훨씬 큽니다. 손익만으로 나란히 볼 수 없습니다.");
        if (vb !== SLG_VS) el(out, "p", "sgf", "지나고 나서 많이 오른 종목을 골라 견주면 판 것은 늘 아쉬워 보입니다. 시장 지수와 견주려면 " + SLG_VS + " 를 고르세요.");
      } else if (vb !== SLG_VS || W.same) el(out, "p", "", "이 가운데 " + vb + " " + wa + " 견줄 수 있는 판 기록이 없습니다.");
      if (W.n || vb !== SLG_VS || W.same) { const skip = [W.same ? vb + " " + eul + " 판 " + W.same + "건" : "", W.miss ? "함께 견줄 종가가 없는 " + W.miss + "건" : ""].filter(Boolean); if (skip.length) el(out, "p", "", skip.join("과 ") + "은 이 견주기에서 뺐습니다."); }
      if (SW) swpPaint(out, SW, () => { painted = ""; safe(); });
      if (ST) slsPaint(out, ST, () => { painted = ""; safe(); });
      el(out, "h3", "", year + "년에 판 " + (pick || "것")); const u = el(out, "ul");
      (all ? PL : PL.slice(0, 8)).forEach(x => {
        const li = el(u, "li"); el(li, "b", "", x.sym + " " + sh(x.q)); el(li, "span", "num sgv " + tone(x.usd), gainU(x.usd) + " (" + pct(x.pct) + ")"); el(li, "small", "num", x.d.slice(2).replace(/-/g, "/") + (x.t ? " 결제" : "")); el(li, "small", "num sgv", x.won == null ? "환율 없음" : gain(x.won));
        el(li, "small", "num sgr", price(x.b) + " → " + price(x.s)); if (x.sf) el(li, "small", "sgr", "환율: 살 때 " + (x.guess ? "모름(판 날 것으로)" : rate(x.bf)) + " · 판 날 " + rate(x.sf));
        if (x.t) el(li, "small", "sgr", "미국 " + x.t.slice(2).replace(/-/g, "/") + "에 팜");
        const k = C && C.by[x.id]; if (k) { const w = el(li, "small", "sgr sgaf"); put(w, "비용까지 빼면 "); el(w, "span", "num " + tone(Math.round(k.net)), gain(k.net)); put(w, " (수수료 " + won(k.fee) + " · 환전 " + won(k.ex) + ")"); }
        const A = AF[x.id];
        if (A.why) el(li, "small", "sgr", A.why === "wait" ? "판 뒤: 아직 저장된 종가가 없습니다" : "판 뒤: 이 종목 시세가 없습니다(관심종목에 넣으면 셈합니다)");
        else {
          const w = el(li, "small", "sgr sgaf"); put(w, "판 뒤: " + (A.now ? "지금 가격 " : md(A.d) + " 종가 ") + price(A.px) + (A.now ? "(" + hm(A.at) + " 받음)" : "") + ", 판 가격보다 "); el(w, "span", "num " + tone(A.usd), pct(A.pct) + " (" + gainU(A.usd) + ")");
          if (A.days > 1) el(li, "small", "sgr", "그동안 종가 " + price(A.lo.c) + "(" + md(A.lo.d) + ") ~ " + price(A.hi.c) + "(" + md(A.hi.d) + "), " + A.days + "거래일");
          const V = A.vs; if (V && !V.why) { const w = el(li, "small", "sgr"); put(w, md(V.end) + " 종가까지 이 종목 " + pct(V.own) + " · " + vb + " " + pct(V.base) + " (차이 " + pct(V.diff) + "p)"); }
          if (A.k !== 1) el(li, "small", "sgr", "판 뒤 주식 분할을 반영해 판 가격을 " + price(A.s) + ", " + sh(A.q) + "로 바꿔 견줌");
        }
        const g = el(li, "div", "sgr"), a = btn(g, "고치기"), b = btn(g, kill === x.id ? "한 번 더 누르면 지움" : "지우기", "wbtn" + (kill === x.id ? " danger" : "")); a.dataset.sged = x.id; b.dataset.sgdel = x.id; a.setAttribute("aria-label", x.sym + " " + x.d + " 기록 고치기"); if (kill !== x.id) b.setAttribute("aria-label", x.sym + " " + x.d + " 기록 지우기");
      });
      if (PL.length > 8) btn(out, all ? "최근 8건만 보기" : PL.length + "건 모두 보기").dataset.sgall = "1";
    }
    if (fxBad) el(out, "p", "sgw", "환율 자료를 읽지 못했습니다. 판 날 환율을 직접 적은 기록만 원화로 셈합니다.");
    if (!saveOk) el(out, "p", "sgw", "이 기기에 저장하지 못했습니다. 화면을 닫으면 사라집니다.");
    el(out, "p", "", "어느 해 세금인지는 결제되는 날로 정해집니다. 12월 말에 판 것은 증권사 앱의 결제일을 적거나, 판 날을 고른 뒤 \"결제일로 바꾸기\"를 눌러 주세요(증권사 앱의 결제일과 다르면 그쪽을 따르세요)." + (typeof window.stlLine === "function" ? window.stlLine() : ""));
    el(out, "p", "sgf", "적은 숫자로 셈만 한 어림값이며 세무 자문이 아닙니다. 주문이나 계좌와 이어지지 않습니다. " + (C ? "수수료와 환전 비용은 \"비용까지 빼면\"에만 넣었고 최소 수수료와 매도 때 미국 쪽에 내는 작은 비용은 넣지 않았습니다. " : "수수료, ") + "배당, 국내주식 손익은 넣지 않았고, 산 값은 증권사 계산 방식(먼저 산 것부터 또는 평균)에 따라 다를 수 있습니다. 환율은 data/usdkrw.json 의 그날 종가(쉬는 날은 앞의 날)로, 신고에 쓰는 환율과 조금 다릅니다. 세율과 공제는 지난해 것을 볼 때도 지금 값으로 셈합니다. 기록은 이 기기에만 저장되며 아래 \"적어 둔 값 백업\"에 들어갑니다. 매수·매도 추천이 아닙니다.");
  }
  // 고른 종목 하나의 요약. 세금은 한 해 모든 종목을 합쳐 매기므로 종목 하나의 세금은 셈하지 않는다
  function onlyOne(C) {
    const O = slgPick(rows.filter(x => x.sym === pick).map(x => slgFill(x, fxOn)), pick, year), u = el(out, "dl"), line = (k, t, c, cl) => { const d = el(u, "div", cl || ""); el(d, "dt", "", k); el(d, "dd", "num " + (c || ""), t); }; u.id = "hslOne"; u.setAttribute("aria-label", pick + "만의 손익");
    line(pick + " " + year + "년 손익", gainU(O.usd), tone(O.usd), "sgt"); line("산 돈 " + price(+O.paid.toFixed(2)) + "에 견주면", pct(O.pct), tone(O.usd)); if (O.noFx < O.n) line("원화로" + (O.noFx ? " (환율을 아는 " + (O.n - O.noFx) + "건)" : ""), gain(O.won), tone(O.won));
    if (C) { const net = rows.reduce((t, x) => t + (x.sym === pick && C.by[x.id] ? C.by[x.id].net : 0), 0); if (O.noFx < O.n) line("원화로, 비용까지 빼면", gain(net), tone(Math.round(net))); }
    line("이익 · 손실", O.up + "건 · " + O.down + "건");
    if (O.years.length > 1) { O.years.filter(y => y.y !== year).forEach(y => line(y.y + "년 · " + y.n + "건", gainU(y.usd), tone(y.usd))); line("모든 해 합계 · " + O.all.n + "건", gainU(O.all.usd), tone(O.all.usd), "sgt"); }
    el(out, "p", "sgf", "이미 판 것만의 손익입니다. 아직 들고 있는 주식은 넣지 않았습니다. 위쪽 합계와 세금은 고른 것과 상관없이 모든 종목으로 셈합니다.");
  }
  // "산 단가가 산 기록과 다른 것" 묶음. 바꾸면 손익이 어떻게 달라지는지 먼저 보이고, 눌러야만 바뀐다
  function fixBox(R, W) {
    el(out, "h3", "", "산 단가가 산 기록과 다른 것");
    if (W.length) {
      const sure = W.filter(w => w.sure), rest = W.length - sure.length, how = bylHow() === BYL_FIFO, name = v => (v ? "먼저 산 것부터" : "이동평균"), of = w => R.L.find(x => x.id === w.id), next = w => slgFill(Object.assign({}, rows.find(x => x.id === w.id), { b: w.nb }, w.nf ? { bf: w.nf } : {}), fxOn);
      if (sure.length) {
        const p = el(out, "p"), a = sure.reduce((t, w) => t + of(w).usd, 0), b = sure.reduce((t, w) => t + next(w).usd, 0);
        put(p, sure.length + "건은 \"" + name(!how) + "\" 셈의 단가로 적혀 있습니다. 지금 고른 \"" + name(how) + "\" 셈에 맞추면 이 기록들의 손익은 "); bold(p, gainU(a), tone(a)); put(p, "에서 "); bold(p, gainU(b), tone(b)); put(p, "로 바뀝니다.");
        btn(out, "\"" + name(how) + "\" 단가로 " + sure.length + "건 맞추기", "wbtn on").dataset.sgfix = "all";
      }
      if (rest) el(out, "p", "", rest + "건은 어느 셈과도 다릅니다. 증권사 앱의 단가를 적었거나, 빠진 산 기록이 있거나, 주식 분할이 끼어 있을 수 있습니다. 아래에서 하나씩 확인해 주세요.");
      const t = btn(out, fixOpen ? "다른 기록 접기" : "다른 기록 " + W.length + "건 보기"); t.dataset.sgfixsee = "1"; t.setAttribute("aria-expanded", String(fixOpen));
      if (fixOpen) {
        const u = el(out, "ul"); u.setAttribute("aria-label", "산 단가가 산 기록과 다른 기록");
        W.forEach(w => {
          const x = of(w), n = next(w), li = el(u, "li"); el(li, "b", "", x.sym + " " + sh(x.q)); el(li, "span", "num sgv", price(w.b) + " → " + price(w.nb)); el(li, "small", "num", (x.t || x.d).slice(2).replace(/-/g, "/") + "에 팜"); el(li, "small", "num sgv", "손익 " + gainU(x.usd) + " → " + gainU(n.usd));
          el(li, "small", "sgr", w.sure ? "\"" + name(!how) + "\" 셈으로 적은 값" + (w.nf ? " · 살 때 환율도 " + rate(w.bf) + " → " + rate(w.nf) : "") : "어느 셈과도 다름" + (splitsOf(x.sym) ? "" : " · 저장된 분할 기록이 없는 종목"));
          const b = btn(el(li, "div", "sgr"), "산 기록 단가로 맞추기"); b.dataset.sgfix = w.id; b.setAttribute("aria-label", x.sym + " " + (x.t || x.d) + " 산 단가를 산 기록 값으로 맞추기");
        });
      }
      el(out, "p", "sgf", "증권사마다 쓰는 셈이 다를 수 있으니 세금에 쓸 값은 증권사에 확인해 주세요. 증권사 앱의 산 단가를 그대로 적은 것이면 바꾸지 마세요.");
    }
    if (fixBack) btn(out, "방금 맞춘 단가 " + fixBack.length + "건 되돌리기").dataset.sgfixback = "1";
  }
  // 적는 칸에서 고치던 기록이면, 손대지 않은 칸만 새 값으로 따라가게 한다
  const follow = (id, k, was, now) => { if (edit === id && avcNum(I[k].value) === (was == null ? null : was)) I[k].value = now == null ? "" : String(now); };
  function fixDo(id) {
    const W = fixes(buys()).filter(w => (id === "all" ? w.sure : w.id === id)); if (!W.length) return 0;
    W.forEach(w => { const x = rows.find(y => y.id === w.id); x.b = w.nb; follow(w.id, "b", w.b, w.nb); if (w.nf) { x.bf = w.nf; follow(w.id, "bf", w.bf, w.nf); } });
    if (fxBack) { fxBack = fxBack.filter(z => !W.some(w => w.nf && w.id === z.id)); if (!fxBack.length) fxBack = null; }   // 환율까지 바꾼 것은 이쪽 되돌리기가 맡는다
    fixBack = W; save(); return W.length;
  }
  // 맞춘 뒤에 사람이 다시 고친 값은 건드리지 않는다. 맞춘 다음 산 기록으로 채운 환율은 새 단가에 딸린 값이라 함께 비운다
  function fixUndo() {
    let n = 0; fixBack.forEach(w => {
      const x = rows.find(y => y.id === w.id); if (!x || x.b !== w.nb) return; n++; x.b = w.b; follow(w.id, "b", w.nb, w.b);
      if (w.nf && x.bf === w.nf) { x.bf = w.bf; follow(w.id, "bf", w.nf, w.bf); }
      const z = !w.bf && fxBack && fxBack.find(v => v.id === w.id && v.f === x.bf); if (z) { delete x.bf; follow(w.id, "bf", z.f, null); fxBack = fxBack.filter(v => v !== z); if (!fxBack.length) fxBack = null; }
    }); fixBack = null; save(); return n;
  }
  const lateN = y => slgLate(rows, y, d => { const s = typeof window.stlDay === "function" ? window.stlDay(d) : null; return s && s.kr; });
  // 세금 카드(holdtax.js)가 읽는 그 해 합계(원). "이 합계 넣기"와 같은 규칙: 비용 빼기를 켰으면 매매수수료를 뺀 값. 환율을 기다리는 중이면 null
  window.slgYear = y => {
    const L = rows.filter(x => x.d.startsWith(String(y))); if (!L.length || (!fx && !fxBad)) return null;
    const R = slgCalc(rows, y, fxOn, null), F = fee && typeof window.slpRates === "function" ? window.slpRates() : null, C = F && !F.none && !F.bad && R.noFx < R.n ? slgCost(R.L, F.c, null) : null;
    return { n: R.n, noFx: R.noFx, won: Math.round(C ? C.gain : R.won), fee: !!C, late: lateN(y) };
  };
  // 지난해를 보고 있을 때: 세금 카드의 그 해 칸에 적힌 값과 견주고, 다르면 넣는 단추
  function oldTax(sum0, cut) {
    if (typeof window.htxOldAt !== "function") return; const sum = Math.round(sum0), A = window.htxOldAt(+year), same = !A.bad && A.won != null && Math.abs(A.won - sum) < 1; if (!A.can) return;
    const late = lateN(year); if (late && window.htxLate) el(out, "p", "sgw", window.htxLate(late, +year));
    if (same) el(out, "p", "sgok", "위 \"지금 모두 판다면 세금은\" 카드의 " + year + "년 칸에 " + (cut ? "매매수수료를 뺀 합계가" : "이 합계가") + " 들어가 있습니다.");
    else { el(out, "p", "", "위 \"지금 모두 판다면 세금은\" 카드의 " + year + "년 칸에는 지금 " + (A.bad ? "읽을 수 없는 값이 적혀 있습니다." : A.won == null ? "아무것도 적혀 있지 않습니다." : gain(A.won) + "이 적혀 있습니다.")); btn(out, (A.won == null && !A.bad ? "" : "그 값 대신 ") + (cut ? "매매수수료를 뺀 합계 넣기" : "이 합계 넣기"), "wbtn on").dataset.sgold = String(sum); }
    if (A.back != null) btn(out, "넣기 전으로 되돌리기" + (A.back ? " (" + A.back + "만 원)" : " (빈칸)")).dataset.sgoldback = "1";
  }
  // "비용까지 빼면" 묶음. 비율은 차트 탭 "비용" 칸에 적은 것만 쓴다(여기서 새로 묻거나 지어내지 않는다)
  function costs(R, F, C, T) {
    if (!F.none && !F.bad && !C) return;   // 환율을 아는 기록이 없을 때 — 위에 따로 안내가 나온다
    el(out, "h3", "", "비용까지 빼면");
    if (!C) {
      el(out, "p", "sgw", F.bad ? "차트 탭 \"사고팔 때 드는 비용\" 칸에 적은 비율을 먼저 확인해 주세요(0~10 사이 숫자)." : "수수료율이 아직 없습니다. 차트 탭 \"사고팔 때 드는 비용\" 칸에 쓰는 증권사의 비율을 한 번 적으면 여기에 쓰입니다.");
      if (typeof window.qfGo === "function") btn(out, "수수료 적으러 가기").dataset.sgfee = "1"; return;
    }
    const L = el(out, "dl"), c = F.c, r2 = v => +v.toFixed(4) + "%", minus = v => (Math.round(v) > 0 ? "\u2212" : "") + won(v), row = (k, t, k2, cl) => { const d = el(L, "div", cl || ""); el(d, "dt", "", k); el(d, "dd", "num " + (k2 || ""), t); }; L.setAttribute("aria-label", "비용까지 빼면");
    row("확정 손익 (원화)", gain(R.won), tone(R.won)); row("매매수수료 (살 때 " + r2(c.b) + " · 팔 때 " + r2(c.f) + ")", minus(C.fee)); row("환전 비용 (한 번에 " + r2(c.s) + ")", minus(C.ex)); row("비용을 뺀 손익", gain(C.net), tone(Math.round(C.net)), "sgt");
    if (T) { row("1년 기본공제에서 남은 몫 (수수료를 뺀 차익으로)", won(C.left)); row("어림 세금 (수수료를 뺀 차익으로)", minus(C.tax)); row("비용 · 세금까지 뺀 손익", gain(C.real), tone(Math.round(C.real)), "sgt"); }
    if (C.flip) el(out, "p", "", "원화로는 이익인데 비용을 빼면 남지 않은 것이 " + C.flip + "건입니다.");
    if (F.blank.length) el(out, "p", "sgw", F.blank.join(" · ") + " 칸이 비어 0%로 놓았습니다.");
    el(out, "p", "", "지금 적어 둔 비율을 모든 기록에 똑같이 쓰고, 살 때와 팔 때 모두 환전했다고 보고 셈했습니다. 실제로 낸 수수료는 증권사 거래 내역과 다를 수 있습니다. 매매수수료는 세금을 매기는 차익에서 빼지만 환전 비용은 빼지 않습니다(국세청 해석 사전-2021-법규재산-1151). 산 단가에 수수료가 이미 들어 있으면 살 때 수수료가 겹쳐 빠집니다.");
  }
  function safe() { try { paint(); } catch (e) { /* 이 카드가 실패해도 목록은 그대로 */ } }
  head.addEventListener("click", () => { open = !open; try { localStorage.setItem(OPEN, open ? "1" : "0"); } catch (e) { /* 기억만 못 함 */ } safe(); });
  f.addEventListener("submit", e => { e.preventDefault(); submit(); });
  f.addEventListener("input", () => { if (note) { note = ""; say.textContent = ""; } hints(); });
  stop.addEventListener("click", () => { clear(); say.textContent = ""; painted = ""; safe(); });
  out.addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b) return; const D = b.dataset, focus = q => { const x = out.querySelector(q); if (x) x.focus({ preventScroll: true }); };
    if (D.sgdel) { if (kill !== D.sgdel) { kill = D.sgdel; safe(); focus('[data-sgdel="' + kill + '"]'); return; } rows = rows.filter(x => x.id !== kill); if (edit === kill) clear(); kill = ""; save(); tell("기록을 지웠습니다. 내 보유의 주식 수는 바뀌지 않습니다.", true); safe(); return; }
    kill = "";
    if (D.sgfill) { const BL = buys(), W = slgFxFill(rows.filter(x => x.d.startsWith(year)).map(x => slgFill(x, fxOn)), x => atOf(BL, x.sym, x.t || x.d, x.id, x.q)); if (!W.length) return; W.forEach(w => { const x = rows.find(y => y.id === w.id); if (x) x.bf = w.f; if (edit === w.id && !I.bf.value.trim()) I.bf.value = String(w.f); }); fxBack = W; save(); tell("살 때 환율 " + W.length + "건을 산 기록의 평균 환율로 채웠습니다.", true); safe(); focus("[data-sgback]"); }
    else if (D.sgback && fxBack) { let n = 0; fxBack.forEach(w => { const x = rows.find(y => y.id === w.id); if (x && x.bf === w.f) { delete x.bf; n++; if (edit === w.id) I.bf.value = ""; } }); fxBack = null; save(); tell("채운 환율 " + n + "건을 다시 비웠습니다.", true); safe(); focus("[data-sgfill]"); }
    else if (D.sgfix) { const n = fixDo(D.sgfix); if (!n) { safe(); return; } tell("산 단가 " + n + "건을 산 기록 값으로 맞췄습니다.", true); safe(); focus("[data-sgfixback]"); }
    else if (D.sgfixback && fixBack) { const n = fixUndo(); tell("산 단가 " + n + "건을 맞추기 전 값으로 되돌렸습니다.", true); safe(); focus("[data-sgfix], [data-sgfixsee]"); }
    else if (D.sgfixsee) { fixOpen = !fixOpen; safe(); focus("[data-sgfixsee]"); }
    else if (D.sgfee) window.qfGo("chart:사고팔 때 드는 비용");
    else if (D.sgy) { year = D.sgy; all = false; safe(); focus('[data-sgy="' + year + '"]'); }
    else if (D.sgall) { all = !all; safe(); focus("[data-sgall]"); }
    else if (D.sged) { const x = rows.find(y => y.id === D.sged); if (!x) return; clear(); edit = x.id; Object.keys(I).forEach(k => { I[k].value = x[k] == null ? "" : String(x[k]); }); conv = x.t ? { t: x.t, d: x.d } : null; hints(); say.textContent = ""; safe(); h3.scrollIntoView({ block: "center" }); I.q.focus({ preventScroll: true }); }
    else if (D.sgold) { const y = +year, ok = window.htxOldPut(y, +D.sgold); tell(ok ? "세금 카드의 " + y + "년 칸에 " + gain(+D.sgold) + "을 넣었습니다." + (window.htxOldAt(y).ok ? "" : " 다만 이 기기에 저장하지 못해 화면을 닫으면 사라집니다.") : y + "년 칸에 넣지 못했습니다.", ok); safe(); focus("[data-sgoldback]"); }
    else if (D.sgoldback) { const y = +year; if (window.htxOldUndo(y)) tell("세금 카드의 " + y + "년 칸을 넣기 전으로 되돌렸습니다.", true); safe(); focus("[data-sgold]"); }
    else if (D.sgtax) { const i = document.querySelector('#htx [data-htx="done"]'); if (!i) return; i.value = D.sgtax; i.dispatchEvent(new Event("input", { bubbles: true })); tell("올해 확정 손익 칸에 " + D.sgtax + "만 원을 넣었습니다.", true); safe(); }
  });
  out.addEventListener("change", e => { if (!e.target.dataset || e.target.dataset.sgvs == null) return; vsWant = e.target.value; try { localStorage.setItem(SLG_VSKEY, vsWant); } catch (x) { /* 기억만 못 함 */ } kill = ""; safe(); const n = out.querySelector("[data-sgvs]"); if (n) n.focus({ preventScroll: true }); });
  out.addEventListener("change", e => { if (!e.target.dataset || e.target.dataset.sgpick == null) return; pick = e.target.value; kill = ""; all = false; safe(); const x = out.querySelector("[data-sgpick]"); if (x) x.focus({ preventScroll: true }); });
  // 세금 카드 칸·보유 적기가 바뀌면 따라가고, 백업 되살리기(mybackup.js)가 보내는 storage 이벤트로 기록을 다시 읽는다
  document.addEventListener("input", e => { if (e.target.dataset && (e.target.dataset.hss || e.target.dataset.htx)) safe(); });
  document.addEventListener("htx-old", safe);
  addEventListener("storage", e => { if (e.key === "hold-tax-prev") safe(); else if (e.key === SLG_KEY) { read(); fxBack = null; fixBack = null; if (edit && !rows.some(x => x.id === edit)) clear(); kill = ""; safe(); } else if (typeof BYL_HOW === "string" && e.key === BYL_HOW) safe(); });
  const prev = onShow.watch; onShow.watch = function () { if (prev) prev(); safe(); };
  if (typeof window.krwFxFile === "function") window.krwFxFile().then(j => { fx = window.krwFxRows(j); safe(); }).catch(() => { fxBad = true; safe(); }); else fxBad = true;
  setInterval(() => { if (!document.hidden && currentTab === "watch") safe(); }, 3000);
  safe();
})();
