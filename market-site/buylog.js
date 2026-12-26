// buylog.js — 관심종목 탭 "산 기록 · 평균 단가" 카드 (2026-12-24 개발 작업).
// 산 것을 한 건씩 적어 두면 종목마다 남은 주 수 · 평균 단가(달러) · 살 때 평균 환율을 셈하고, 단추를 누르면 "내 보유" 칸(avgcalc.js avcSet)과 세금 카드의 "살 때 평균 환율" 칸에 넣어 준다.
// 셈법은 이동평균: 산 것은 돈을 더하고, 판 것("판 기록" selllog.js 의 기록)은 그때의 평균 단가 그대로 주 수만 줄인다. 같은 날이면 산 것을 먼저 셈한다. 첫 산 날보다 앞선 판 기록은 쓰지 않는다.
// 2026-12-24 03:3x: "먼저 산 것부터"(BYL_FIFO) 셈도 고를 수 있다. 고른 셈은 localStorage "buy-log-how" 에 남고 bylHow() 로 읽는다. 이 카드 · 내보내기 · "판 기록" 채우기가 모두 같은 셈을 쓴다. 처음 값은 이동평균.
// 주식 분할은 data/index.json 의 splits 만 안다: 분할일보다 앞의 기록은 가격 ÷ 비율, 주 수 × 비율. 환율을 비우면 저장된 환율(data/usdkrw.json, 그날 또는 앞 4일 안)을 쓴다.
// 스스로 보유 칸을 바꾸지 않는다(사람이 눌러야 바뀌고 한 번 되돌릴 수 있다). 적기와 셈만 한다 — 사고팔라는 말은 만들지 않는다(고정 규칙 1-6). 주문·계좌·커넥터·db 와 이어지지 않는다. 글자는 textContent 로만.
// 기록은 이 기기(localStorage "buy-log-v1")에만 남고 mybackup.js 백업에 들어간다. holdsell.js 다음, sellexport.js 앞에 불러온다. bylClean·bylCalc·bylAvgFx 는 node 로 테스트할 수 있다.
const BYL_KEY = "buy-log-v1", BYL_MAX = 300, BYL_HOW = "buy-log-how", BYL_FIFO = "fifo", BYL_KRW = "buy-log-krw", BYL_FEE = "buy-log-fee", BYL_HOWS = [["avg", "이동평균"], [BYL_FIFO, "먼저 산 것부터"]];
// 고른 셈법: "fifo" 또는 "avg"(처음 값 · 모르는 값)
function bylHow() { try { return localStorage.getItem(BYL_HOW) === BYL_FIFO ? BYL_FIFO : "avg"; } catch (e) { return "avg"; } }
// 아무 모양 → 바른 기록만 [{id, sym, d 산 날, q 주 수, p 가격(달러), f? 환율}] (최근 날이 앞). 같은 id 는 먼저 나온 것만
function bylClean(j) {
  const seen = new Set(), out = [], num = (v, a, z) => typeof v === "number" && v >= a && v <= z;
  (Array.isArray(j) ? j : []).forEach(x => {
    if (!x || typeof x !== "object" || typeof x.id !== "string" || !/^[a-z0-9]{1,16}$/.test(x.id) || seen.has(x.id) || !/^[A-Z][A-Z0-9.\-]{0,9}$/.test(x.sym || "")) return;
    const t = /^20\d{2}-\d{2}-\d{2}$/.test(x.d || "") ? Date.parse(x.d + "T00:00:00Z") : NaN; if (!(t > 0) || new Date(t).toISOString().slice(0, 10) !== x.d) return;
    if (!num(x.q, 1e-9, 1e9) || !num(x.p, 1e-9, 1e9)) return;
    seen.add(x.id); const o = { id: x.id, sym: x.sym, d: x.d, q: x.q, p: x.p }; if (num(x.f, 500, 5000)) o.f = x.f; out.push(o);
  });
  return out.sort((a, b) => (a.d !== b.d ? (a.d < b.d ? 1 : -1) : a.id < b.id ? 1 : -1)).slice(0, BYL_MAX);
}
// 그날 뒤에 있었던 분할 비율의 곱(없으면 1)
function bylSplit(splits, d) { return (Array.isArray(splits) ? splits : []).reduce((m, z) => (z && z.date > d && z.ratio > 0 ? m * z.ratio : m), 1); }
// buys = bylClean 결과, sells = [{sym, d, t?, q}](slgClean 결과), splitsOf(sym) → [{date, ratio}] 또는 null, fxOn(날짜) → 환율 또는 null
// → 티커 순 [{sym, n 산 건수, bought 산 주 수, m 뺀 판 건수, sold 뺀 주 수, early 첫 산 날보다 앞이라 안 쓴 판 건수, over 산 것보다 더 판 주 수, qty 남은 주 수, avg 평균 단가 또는 null, fx 살 때 평균 환율 또는 null, noFx 환율 모르는 산 건수, k 분할을 반영한 기록이 있는지}]
// how = "fifo" 면 판 주 수를 먼저 산 것부터 뺀다. 이때만 lots(남은 것 [{id, q 분할 반영 주 수, c 산 돈(달러), f 환율 또는 null}], 먼저 산 것이 앞)가 더 붙고, 평균 단가 · 환율은 남은 것만의 값이다
function bylCalc(buys, sells, splitsOf, fxOn, how) {
  const syms = [...new Set(buys.map(x => x.sym))].sort();
  return syms.map(sym => {
    const S = splitsOf(sym), B = buys.filter(x => x.sym === sym), first = B.reduce((m, x) => (x.d < m ? x.d : m), "9999"), o = { sym, n: B.length, bought: 0, m: 0, sold: 0, early: 0, over: 0, qty: 0, avg: null, fx: null, noFx: 0, k: false };
    const E = B.map(x => ({ d: x.d, id: x.id, buy: true, q: x.q, p: x.p, f: x.f || fxOn(x.d) || null })); sells.forEach(x => { if (x.sym !== sym) return; const d = x.t || x.d; if (d < first) o.early++; else E.push({ d, buy: false, q: x.q }); });
    E.sort((a, b) => (a.d !== b.d ? (a.d < b.d ? -1 : 1) : (b.buy ? 1 : 0) - (a.buy ? 1 : 0) || (a.buy && a.id !== b.id ? (a.id < b.id ? -1 : 1) : 0)));
    let cost = 0, won = 0, lots = []; const fifo = how === BYL_FIFO, zero = () => { o.qty = 0; cost = 0; won = 0; lots = []; };
    E.forEach(x => {
      const k = bylSplit(S, x.d), q = x.q * k; if (k !== 1) o.k = true;
      if (x.buy) { const c = x.q * x.p; o.qty += q; o.bought += q; cost += c; if (!x.f) o.noFx++; won = won == null || !x.f ? null : won + c * x.f; if (fifo) lots.push({ id: x.id, q, c, f: x.f }); return; }
      o.m++; o.sold += q; const left = o.qty - q; if (left < 1e-7) { if (left < -1e-7) o.over -= left; zero(); return; }
      if (fifo) { lots = bylCut(lots, q)[1]; o.qty = left; return; }
      const r = left / o.qty; o.qty = left; cost *= r; if (won != null) won *= r;
    });
    if (fifo) { const s = bylSum(lots); cost = s.c; won = s.w; o.lots = lots; }
    if (o.qty > 0) { o.avg = cost / o.qty; o.fx = won == null ? null : won / cost; }
    return o;
  });
}
// 묶음(먼저 산 것이 앞)을 앞에서부터 q 주만큼 자른다 → [떼어 낸 묶음, 남은 묶음]. 원래 묶음은 바꾸지 않는다
function bylCut(lots, q) {
  const a = [], b = []; let need = q;
  lots.forEach(x => {
    const n = Math.min(x.q, Math.max(0, need)); need -= n; if (x.q - n < 1e-7) { a.push(x); return; } if (n < 1e-7) { b.push(x); return; }
    a.push(Object.assign({}, x, { q: n, c: x.c * n / x.q })); b.push(Object.assign({}, x, { q: x.q - n, c: x.c * (x.q - n) / x.q }));
  });
  return [a, b];
}
// 묶음의 합 {q 주 수, c 산 돈(달러), w 산 돈(원) 또는 null(환율 모르는 것이 있음)}
function bylSum(lots) { return lots.reduce((s, x) => ({ q: s.q + x.q, c: s.c + x.c, w: s.w == null || !x.f ? null : s.w + x.c * x.f }), { q: 0, c: 0, w: 0 }); }
// 2026-12-24 06:0x: 산 것 하나마다 남은 주 수 → {id: {q 산 주 수(분할 반영), p 산 가격(분할 반영), left 남은 주 수 또는 null}}. R = bylCalc 결과(같은 buys 로 셈한 것)
// 이동평균은 어느 것을 팔았는지 정하지 않으므로 판 것이 있고 남은 것도 있으면 null. 산 것보다 많이 판 종목도 null(기록이 빠져 있음). 판 것이 없거나 모두 판 종목은 셈법과 상관없이 정해진다
function bylEach(buys, R, splitsOf) {
  const out = {};
  buys.forEach(x => {
    const k = bylSplit(splitsOf(x.sym), x.d), q = x.q * k, r = R.find(y => y.sym === x.sym), l = r && r.lots ? r.lots.find(y => y.id === x.id) : null;
    out[x.id] = { q, p: x.p / k, left: !r || r.over ? null : !r.m ? q : !(r.qty > 0) ? 0 : r.lots ? (l ? l.q : 0) : null };
  });
  return out;
}
// 남은 것이 정해진 산 기록을 지금 가격(pxOf(티커) → 수 또는 null)과 견준 합 {n 남은 건수, up · dn 오른 · 내린 건수, plus · minus 그 손익(달러), skip 남은 주 수를 정하지 못한 건수, noPx 가격을 모르는 건수}
function bylEachSum(buys, E, pxOf) {
  const s = { n: 0, up: 0, dn: 0, plus: 0, minus: 0, skip: 0, noPx: 0 };
  buys.forEach(x => {
    const e = E[x.id]; if (!e || e.left == null) { s.skip++; return; } if (!(e.left > 1e-7)) return;
    const c = pxOf(x.sym); if (!(c > 0)) { s.noPx++; return; }
    const g = e.left * (c - e.p); s.n++; if (g > 0) { s.up++; s.plus += g; } else if (g < 0) { s.dn++; s.minus += g; }
  });
  return s;
}
// 2026-12-24 06:2x: 산 것 하나의 원화 손익 → {won 합, px 주가 몫, fx 환율 몫}(반올림 안 함) 또는 null. q 남은 주 수, p 산 가격, c 지금 가격(둘 다 분할 반영), f 살 때 환율, F 지금 환율
// 주가 몫 = 환율이 살 때 그대로였다면의 손익, 환율 몫 = 지금 값(달러) × 환율 차이. 둘을 더하면 q × (c × F − p × f) 와 같다
function bylKrw(q, p, c, f, F) { return q > 0 && p > 0 && c > 0 && f > 0 && F > 0 ? { won: q * (c * F - p * f), px: q * (c - p) * f, fx: q * c * (F - f) } : null; }
// bylEachSum 과 같은 것(남은 주 수가 정해졌고 가격을 아는 기록)의 원화 합 {n, won, px, fx, noFx 살 때 환율을 몰라 뺀 건수}. fOf(기록) → 살 때 환율 또는 null
function bylKrwSum(buys, E, pxOf, fOf, F) {
  const s = { n: 0, won: 0, px: 0, fx: 0, noFx: 0 };
  buys.forEach(x => { const e = E[x.id], c = pxOf(x.sym); if (!e || !(e.left > 1e-7) || !(c > 0)) return; const k = bylKrw(e.left, e.p, c, fOf(x), F); if (!k) { s.noFx++; return; } s.n++; s.won += k.won; s.px += k.px; s.fx += k.fx; });
  return s;
}
// 2026-12-24 06:4x: 이동평균에서 일부만 팔아 하나마다 나눌 수 없는 종목을 종목 단위로 본 것 → [{sym, q 남은 주 수, avg 평균 단가, c 가격, g 손익(달러), k 원화 손익(bylKrw) 또는 null}]
// E = bylEach 결과, pxOf(티커) → 가격 또는 null, F 지금 환율 또는 null. 산 것보다 많이 판 종목 · 가격을 모르는 종목은 뺀다. bylEachSum 의 합과 겹치지 않는다
function bylWhole(buys, R, E, pxOf, F) {
  return R.filter(r => !r.over && r.qty > 1e-7 && buys.some(x => x.sym === r.sym && E[x.id] && E[x.id].left == null)).map(r => { const c = pxOf(r.sym); return c > 0 ? { sym: r.sym, q: r.qty, avg: r.avg, c, g: r.qty * (c - r.avg), k: bylKrw(r.qty, r.avg, c, r.fx, F) } : null; }).filter(Boolean);
}
// 2026-12-24 11:3x: 비용까지 뺀 손익. 남은 q 주를 p 에 샀고 지금 c 에 모두 판다고 놓은 셈(분할 반영 값), z = {b, f, s} 살 때 · 팔 때 수수료와 환전 비율(%). 한 건의 셈은 symcost.js scfCalc 와 같다
//   살 때 = 산 돈 × b + (산 돈 + 수수료) × s, 팔 때 = 판 돈 × f + (판 돈 − 수수료) × s. 본전 가격 = p × (1+b)(1+s) ÷ ((1−f)(1−s))(환율이 살 때와 같다고 놓은 달러 셈)
// → {past 살 때 든 비용, next 지금 판다면 들 비용, net 비용 뺀 손익(달러), even 본전 가격, won 비용 뺀 원화 손익 또는 null(f0 살 때 환율 · F 지금 환율을 모름)} 또는 null
function bylCost(q, p, c, z, f0, F) {
  if (!(q > 0 && p > 0 && c > 0) || !z || ![z.b, z.f, z.s].every(v => typeof v === "number" && isFinite(v) && v >= 0 && v < 100)) return null;
  const buy = q * p, now = q * c, inn = (1 + z.b / 100) * (1 + z.s / 100), off = (1 - z.f / 100) * (1 - z.s / 100), paid = buy * inn, got = now * off;
  return { past: paid - buy, next: now - got, net: got - paid, even: p * inn / off, won: f0 > 0 && F > 0 ? got * F - paid * f0 : null };
}
// bylEachSum 과 같은 기록의 비용 합 {n, past, next, net, won 달러와 같은 기록 가운데 환율을 아는 것만의 합, wonN 그 건수, flip 비용을 빼면 이익이 남지 않는 건수}
function bylCostSum(buys, E, pxOf, z, fOf, F) {
  const s = { n: 0, past: 0, next: 0, net: 0, won: 0, wonN: 0, flip: 0 };
  buys.forEach(x => { const e = E[x.id], c = pxOf(x.sym), k = e && e.left > 1e-7 ? bylCost(e.left, e.p, c, z, fOf(x), F) : null; if (!k) return; s.n++; s.past += k.past; s.next += k.next; s.net += k.net; if (k.won != null) { s.won += k.won; s.wonN++; } if (e.left * (c - e.p) >= 0.005 && k.net < 0.005) s.flip++; });
  return s;
}
// 2026-12-24 11:4x: 원화로 본 본전. z 가 없으면 비용 0 으로 본다. px = 환율이 지금(F) 그대로일 때 원화로 낸 돈을 되찾는 달러 가격, fx = 가격이 지금(c) 그대로일 때 되찾는 환율
//   원화로 낸 돈 paid = q × p × (1+b)(1+s) × f0, 지금 팔아 받는 달러 got = q × c × (1−f)(1−s). px = c × paid ÷ (got × F), fx = paid ÷ got. 모르는 값이 있으면 null
function bylEvenWon(q, p, c, z, f0, F) {
  const k = f0 > 0 && F > 0 ? bylCost(q, p, c, z || { b: 0, f: 0, s: 0 }, f0, F) : null; if (!k) return null;
  const paid = (q * p + k.past) * f0, got = q * c - k.next; return { px: c * paid / (got * F), fx: paid / got, paid, got };
}
// 여러 건을 지금 가격에 모두 판다고 놓은 본전 환율 {n, fx} 또는 null(환율을 아는 것이 없음)
function bylEvenWonSum(buys, E, pxOf, z, fOf, F) {
  let n = 0, paid = 0, got = 0; buys.forEach(x => { const e = E[x.id], k = e && e.left > 1e-7 ? bylEvenWon(e.left, e.p, pxOf(x.sym), z, fOf(x), F) : null; if (k) { n++; paid += k.paid; got += k.got; } });
  return n && got > 0 ? { n, fx: paid / got } : null;
}
// 보유 전체의 살 때 평균 환율(산 돈으로 가중). hold = [{sym, qty, avg}], R = bylCalc 결과. 모든 종목이 기록과 같고 환율을 알 때만 수, 아니면 null
function bylSame(h, r) { return !!h && !!r && r.qty > 0 && Math.abs(h.qty - r.qty) < 1e-5 && Math.abs(h.avg / r.avg - 1) < 1e-4; }
function bylAvgFx(hold, R) {
  if (!hold.length) return null; let c = 0, w = 0;
  for (const h of hold) { const r = R.find(x => x.sym === h.sym); if (!bylSame(h, r) || r.over || !r.fx) return null; c += h.qty * h.avg; w += h.qty * h.avg * r.fx; }
  return c > 0 ? w / c : null;
}
// 2026-12-24: 어느 종목을 day(미국 날짜)에 팔기 직전의 상태. 그날까지 산 것과 그날까지 판 것(같은 날 다른 판 기록 포함, skip = 고치는 기록의 id 는 뺌)만 셈한다. 분할도 그날까지의 것만 넣어 그날 가격 · 주 수 단위로 돌려준다
// → bylCalc 의 한 종목 결과 또는 null(그날까지 산 기록이 없음). "판 기록"(selllog.js)이 산 평균 단가 · 살 때 환율을 채울 때 쓴다
// how = "fifo" 면 avg · fx 는 남은 것 전체가 아니라 이번에 팔 q 주(먼저 산 것부터)의 값이고 cut = q 가 붙는다. q 가 없거나 남은 것보다 많으면 avg · fx 는 null.
// 이때 같은 날의 다른 판 기록은 먼저 적은 것(id 가 앞)만 이미 판 것으로 친다 — 서로를 먼저 판 것으로 치면 같은 묶음을 건너뛰기 때문이다
function bylAt(buys, sells, splitsOf, fxOn, sym, day, skip, how, q) {
  const B = buys.filter(x => x.sym === sym && x.d <= day), fifo = how === BYL_FIFO; if (!B.length) return null;
  const r = bylCalc(B, sells.filter(x => { const t = x.t || x.d; return x.sym === sym && x.id !== skip && (t < day || t === day && !(fifo && skip && x.id > skip)); }), s => (splitsOf(s) || []).filter(z => z && z.date <= day), fxOn, how)[0];
  if (fifo) { const can = q > 0 && q <= r.qty + 1e-6, s = can ? bylSum(bylCut(r.lots, q)[0]) : null; r.cut = can ? q : 0; r.avg = s ? s.c / s.q : null; r.fx = s && s.w != null ? s.w / s.c : null; }
  return r;
}
if (typeof module !== "undefined") module.exports = { BYL_FIFO, bylCut, bylSum, bylClean, bylSplit, bylCalc, bylAt, bylEach, bylEachSum, bylKrw, bylKrwSum, bylWhole, bylCost, bylCostSum, bylEvenWon, bylEvenWonSum, bylSame, bylAvgFx };

if (typeof document !== "undefined" && typeof window !== "undefined") (function () {
  const form = document.getElementById("watchForm"); if (!form || typeof avcNum !== "function" || typeof window.avcSet !== "function" || typeof dspFx !== "function" || typeof onShow === "undefined") return;
  const OPEN = "watch-buylog-open", B = "#hblog", kst = () => new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10);
  let open = window.innerWidth >= 820, rows = [], saveOk = true, fx = null, fxBad = false, edit = "", kill = "", all = false, only = false, pick = "", painted = "", note = "", back = null;
  try { const v = localStorage.getItem(OPEN); if (v != null) open = v === "1"; } catch (e) { /* 기억 못 해도 동작 */ }
  const read = () => { try { rows = bylClean(JSON.parse(localStorage.getItem(BYL_KEY))); } catch (e) { rows = []; } };
  const save = () => { rows = bylClean(rows); try { localStorage.setItem(BYL_KEY, JSON.stringify(rows)); saveOk = true; } catch (e) { saveOk = false; } };
  const sells = () => { try { return typeof slgClean === "function" ? slgClean(JSON.parse(localStorage.getItem("sell-log-v1"))) : []; } catch (e) { return []; } };
  read();
  const st = document.createElement("style");
  st.textContent = B + "{background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:6px 14px 12px;display:flex;flex-direction:column;gap:8px}" + B + " [hidden]{display:none!important}"
    + B + " .byh{display:flex;align-items:center;justify-content:space-between;gap:10px;min-height:40px;width:100%;padding:0;text-align:left;font-size:15px;font-weight:600}" + B + " .byh i{flex:0 0 auto;font-style:normal;font-size:12px;font-weight:400;color:var(--soft);border:1px solid var(--line);border-radius:999px;padding:4px 11px}"
    + B + " p{margin:0;font-size:13px;color:var(--soft);overflow-wrap:anywhere}" + B + " p b{font-weight:600;color:var(--ink)}" + B + " .byw{color:var(--ma5)}" + B + " .byok{color:var(--up)}" + B + " .byf{font-size:11.5px;color:var(--muted)}" + B + " .byin," + B + " .byout{display:flex;flex-direction:column;gap:8px}" + B + " h3{margin:6px 0 0;font-size:13px;font-weight:600}"
    + B + " form{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}" + B + " form label{display:flex;flex-direction:column;justify-content:flex-end;gap:4px;font-size:12px;color:var(--soft);min-width:0}" + B + " form .bywide{grid-column:1/-1}"
    + B + " input{font:inherit;font-size:16px;color:var(--ink);background:var(--bg);border:1px solid var(--line);border-radius:10px;padding:8px 10px;min-height:44px;width:100%;min-width:0;color-scheme:dark}" + B + " input::placeholder{color:var(--muted)}" + B + " input:focus-visible{outline:2px solid var(--ma20);outline-offset:1px}" + B + " input[aria-invalid=true]{border-color:var(--ma5)}" + B + " .bysym{text-transform:uppercase}" + B + " .bysym::placeholder{text-transform:none}"
    + B + " .byr{grid-column:1/-1;display:flex;flex-wrap:wrap;gap:8px}" + B + " ul{list-style:none;margin:0;padding:0;border-top:1px solid var(--line)}" + B + " li{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:1px 12px;align-items:baseline;padding:9px 0;border-bottom:1px solid var(--line);font-size:13.5px}" + B + " li b{font-weight:600;color:var(--ink)}"
    + B + " li small{font-size:12px;color:var(--soft);overflow-wrap:anywhere}" + B + " li small.byw{color:var(--ma5)}" + B + " li small.byok{color:var(--up)}" + B + " li .byv{text-align:right}" + B + " li .up{color:var(--up)}" + B + " li .down{color:var(--down)}" + B + " li .byr{margin-top:4px}" + B + " .wbtn{align-self:flex-start}" + B + " .seg{align-self:flex-start;background:var(--bg);border:1px solid var(--line)}" + B + " .seg button{min-height:40px}" + B + " .bypick{display:flex;align-items:center;gap:10px;font-size:12px;color:var(--soft)}" + B + " .bypick select{font:inherit;font-size:16px;color:var(--ink);background:var(--bg);border:1px solid var(--line);border-radius:10px;padding:8px 10px;min-height:44px;min-width:0;flex:1 1 auto;max-width:320px;color-scheme:dark}" + B + " .bypick select:focus-visible{outline:2px solid var(--ma20);outline-offset:1px}"
    + B + " .byfee{display:flex;align-items:center;gap:8px;min-height:44px;font-size:13px;cursor:pointer}" + B + " .byfee input{width:20px;height:20px;min-height:0;margin:0;padding:0;flex:0 0 auto;accent-color:var(--up)}";
  document.head.appendChild(st);
  const el = (to, tag, cls, text) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; to.appendChild(x); return x; };
  const btn = (to, t, cls) => { const b = el(to, "button", cls || "wbtn", t); b.type = "button"; return b; };
  const price = v => "$" + v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 4 }), sh = v => v.toLocaleString("en-US", { maximumFractionDigits: 4 }) + "주", rate = v => v.toLocaleString("en-US", { maximumFractionDigits: 2 }) + "원", day = d => d.slice(2).replace(/-/g, "/");
  const gain = v => (Math.abs(v) < 0.005 ? "" : v < 0 ? "\u2212" : "+") + "$" + Math.abs(v).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }), tone = (v, z) => "num " + (v >= z ? "up" : v <= -z ? "down" : "");
  const pct = v => (Math.abs(v) < 0.05 ? "" : v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(1) + "%", text = (v, k) => String(+v.toFixed(k));
  // 원화도 보기: 고른 것은 기기에 남고 처음 값은 달러만. 지금 환율 = 저장된 마지막 값 [날짜, 원]
  const krwOn = () => { try { return localStorage.getItem(BYL_KRW) === "1"; } catch (e) { return false; } }, fxLast = () => { const x = Array.isArray(fx) ? fx[fx.length - 1] : null; return x && x[1] > 0 ? x : null; };
  const feeOn = () => { try { return localStorage.getItem(BYL_FEE) === "1"; } catch (e) { return false; } }, canFee = () => typeof window.slpRates === "function";
  const plain = v => gain(v).replace(/^\+/, "");
  const won = v => { const n = Math.round(v); return (!n ? "" : n < 0 ? "\u2212" : "+") + Math.abs(n).toLocaleString("en-US") + "원"; };
  // 보이는 두 몫의 합이 보이는 합계와 꼭 같도록 환율 몫은 반올림한 합계 − 반올림한 주가 몫으로 적는다
  const krwLine = (to, k, lead, tail) => { const a = Math.round(k.won), b = Math.round(k.px); [[lead, a], [" · 주가 몫 ", b], [" · 환율 몫 ", a - b]].forEach(([t, v]) => { to.appendChild(document.createTextNode(t)); el(to, "span", tone(v, 1), won(v)); }); if (tail) to.appendChild(document.createTextNode(tail)); };
  const fxOn = d => dspFx(fx, d), meta = s => (typeof indexInfo !== "undefined" && indexInfo && indexInfo.tickers ? indexInfo.tickers.find(t => t.sym === s) : null), splitsOf = s => { const m = meta(s); return m && m.splits; };
  const hold = s => { const o = window.avcMap()[s] || {}, a = avcNum(o.avg), q = avcNum(o.qty); return { avg: a > 0 ? a : null, qty: q > 0 ? q : null }; };
  const daily = s => { const b = typeof books !== "undefined" ? books[s] : null; return b && b.rows ? b.rows.filter(r => r && !r.live && r.c > 0) : []; };
  // 견줄 가격: 6시간 안에 받아 둔 지금 가격 > 장이 쉴 때 받아 둔 마지막 거래일 종가(watchBarGet) > 저장된 마지막 종가. 새로 부르지 않는다
  const cur = s => { let g = null; try { g = typeof window.watchNowGet === "function" ? window.watchNowGet(s) : null; } catch (e) { /* 저장 종가로 */ } if (g && g.price > 0 && Date.now() - g.at <= 6 * 3600000) return { px: g.price, name: "지금 가격", at: g.at }; const B = typeof window.watchBarGet === "function" ? window.watchBarGet(s) : null; if (B) return { px: B.px, name: (+B.d.slice(5, 7)) + "/" + (+B.d.slice(8, 10)) + " 종가" }; const r = daily(s).pop(); return r ? { px: r.c, name: (+r.d.slice(5, 7)) + "/" + (+r.d.slice(8, 10)) + " 종가" } : null; };
  const box = document.createElement("section"); box.id = "hblog"; box.setAttribute("aria-label", "산 기록과 평균 단가"); form.before(box);
  const head = btn(box, "산 기록 · 평균 단가", "byh"), arrow = el(head, "i"), top = el(box, "p"), inn = el(box, "div", "byin"), h3 = el(inn, "h3"), f = el(inn, "form"), say = el(inn, "p"), out = el(inn, "div", "byout"); f.noValidate = true; f.autocomplete = "off"; say.setAttribute("role", "status");
  const I = {}; [["sym", "종목 티커", "예: MU"], ["d", "산 날 (미국 날짜)", ""], ["q", "산 주 수", "예: 3"], ["p", "산 가격 ($)", "예: 120.5"], ["f", "살 때 환율 (원, 비워도 됨)", ""]].forEach(([k, t, ph]) => { const i = el(el(f, "label", k === "f" ? "bywide" : "", t), "input", k === "sym" ? "bysym" : ""); i.type = k === "d" ? "date" : "text"; if (k !== "sym" && k !== "d") i.inputMode = "decimal"; if (k === "sym") { i.setAttribute("autocapitalize", "characters"); i.spellcheck = false; } i.maxLength = 14; i.placeholder = ph; i.dataset.byl = k; I[k] = i; });
  I.d.min = "2000-01-01"; I.d.value = kst();
  const fr = el(f, "div", "byr"), ok = el(fr, "button", "wbtn on"), stop = btn(fr, "고치기 그만"); ok.type = "submit";
  const tell = (t, good) => { note = t; say.textContent = t; say.className = good ? "byok" : "byw"; };
  // 적는 칸의 안내만 고친다 — 적던 칸은 건드리지 않는다
  function hints() { const x = fxOn(I.d.value); I.d.max = kst(); I.f.placeholder = x ? "비우면 " + rate(x) : "예: 1340 (저장된 값 없음)"; h3.textContent = edit ? "기록 고치기" : "산 것 적기"; ok.textContent = edit ? "고친 값 저장" : "기록에 넣기"; stop.hidden = !edit; if (typeof pckForm === "function") pckForm(I.p.parentNode, { sym: I.sym.value.trim().toUpperCase(), d: I.d.value, p: avcNum(I.p.value), fx: x }, splitsOf); }
  function clear() { edit = ""; ["sym", "q", "p", "f"].forEach(k => { I[k].value = ""; }); Object.keys(I).forEach(k => I[k].removeAttribute("aria-invalid")); hints(); }
  function submit() {
    const s = I.sym.value.trim().toUpperCase(), d = I.d.value, bad = [], fail = (k, t) => { I[k].setAttribute("aria-invalid", "true"); bad.push([k, t]); }; Object.keys(I).forEach(k => I[k].removeAttribute("aria-invalid"));
    if (!/^[A-Z][A-Z0-9.\-]{0,9}$/.test(s)) fail("sym", "종목 티커(영문)"); if (!/^20\d{2}-\d{2}-\d{2}$/.test(d) || d > kst()) fail("d", "산 날(오늘까지)");
    const q = avcNum(I.q.value), p = avcNum(I.p.value), r = avcNum(I.f.value); if (!(q > 0)) fail("q", "산 주 수"); if (!(p > 0)) fail("p", "산 가격"); if (r !== null && !(r >= 500 && r <= 5000)) fail("f", "살 때 환율(500~5,000)");
    if (bad.length) { tell("다시 확인해 주세요: " + bad.map(x => x[1]).join(", "), false); I[bad[0][0]].focus(); return; }
    if (!edit && rows.length >= BYL_MAX) { tell("기록은 " + BYL_MAX + "건까지입니다. 오래된 것을 지운 뒤 넣어 주세요.", false); return; }
    const was = edit, id = edit || Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36);
    rows = rows.filter(x => x.id !== id).concat(Object.assign({ id, sym: s, d, q, p }, r ? { f: r } : {})); save(); clear(); if (pick && pick !== s) pick = "";   // 방금 넣은 것이 골라 둔 종목에 가려지지 않게
    tell(s + " " + sh(q) + (was ? " 기록을 고쳤습니다." : "를 기록에 넣었습니다.") + " 내 보유 칸은 아래 단추를 눌러야 바뀝니다.", true); painted = ""; safe();
  }
  // 보유 칸을 바꾸고, 펼쳐 둔 "보유 적기" 칸과 다른 카드도 맞춘다
  function put(s, avg, qty) {
    [["avg", avg], ["qty", qty]].forEach(([k, v]) => { window.avcSet(s, k, v); document.querySelectorAll("#hsm [data-hss]").forEach(i => { if (i.dataset.hss === s && i.dataset.hsf === k) i.value = v; }); });
    try { if (typeof renderWatch === "function") renderWatch(); } catch (e) { /* 값은 이미 바뀌었다 */ }
  }
  function paint() {
    if (open) hints();
    const SL = sells(), how = bylHow(), fifo = how === BYL_FIFO, R = bylCalc(rows, SL, splitsOf, fxOn, how), R2 = bylCalc(rows, SL, splitsOf, fxOn, fifo ? "avg" : BYL_FIFO), H = {}, P = {}, EA = bylEach(rows, R, splitsOf); R.forEach(r => { H[r.sym] = hold(r.sym); P[r.sym] = cur(r.sym); });
    if (pick && !R.some(r => r.sym === pick)) pick = "";
    let G = null; try { G = window.hsmGet ? window.hsmGet() : null; } catch (e) { /* 환율 넣기만 못 함 */ }
    const X = typeof window.htxGet === "function" ? window.htxGet() : null, avgFx = G && !G.miss.length ? bylAvgFx(G.rows, R) : null, fxIn = document.querySelector('#htx [data-htx="fx"]'), fxNow = X && fxIn ? X.buy : undefined;
    const PC = typeof pckScan === "function" ? pckScan(rows.map(x => ({ id: x.id, sym: x.sym, d: x.d, p: x.p, fx: x.f || fxOn(x.d) })), splitsOf) : null;   // 적은 가격이 그날 범위와 맞는지(pricecheck.js)
    const key = JSON.stringify([PC, how, open, rows, R, R2, H, P, edit, kill, all, only, pick, kst(), saveOk, fxBad, !!fx, avgFx, String(fxNow), back, krwOn(), fxLast(), feeOn() && canFee() ? window.slpRates() : 0, typeof window.qfGo]); if (key === painted) return; painted = key;
    head.setAttribute("aria-expanded", String(open)); arrow.textContent = open ? "접기" : "펼치기"; inn.hidden = !open; out.textContent = "";
    // 내보내기에 줄 지금 가격 자료: 받아 둔 지금 가격이면 받은 때까지 적고, 비용은 아래 "수수료 · 환전 비용까지 빼 보기"가 켜져 있고 비율이 바를 때만
    const nq = feeOn() && canFee() ? window.slpRates() : null, nowZ = nq && !nq.none && !nq.bad ? nq.c : null, nowPx = s => { const c = P[s]; if (!c) return null; const t = c.at ? new Date(c.at + 9 * 3600000).toISOString() : ""; return { px: c.px, name: c.name + (t ? "(" + (+t.slice(5, 7)) + "/" + (+t.slice(8, 10)) + " " + t.slice(11, 16) + " 한국시간에 받음)" : "") }; };
    if (typeof bxpPaint === "function") bxpPaint(inn, out, rows.length && (fx || fxBad) ? { rows, R, how, left: x => EA[x.id].left, split: x => bylSplit(splitsOf(x.sym), x.d), unk: x => { const a = daily(x.sym)[0]; return !a || x.d < a.d; }, fxOn, now: R.some(r => r.qty > 0 && !r.over && P[r.sym]) ? { px: nowPx, fx: fxLast(), z: nowZ } : null } : null);   // "산 기록 내보내기"(buyexport.js)
    top.textContent = rows.length ? "산 기록 " + rows.length + "건 · " + R.slice(0, 3).map(r => r.sym + (r.qty > 0 ? " " + sh(r.qty) + " 평균 " + price(+r.avg.toFixed(2)) : " 남은 주식 없음")).join(", ") + (R.length > 3 ? " 외 " + (R.length - 3) + "종목" : "") : "살 때마다 적어 두면 평균 단가와 주식 수, 살 때 평균 환율을 셈합니다." + (open ? "" : " 펼쳐서 적을 수 있습니다.");
    if (PC && PC.bad.length) top.textContent += " · 가격이나 날짜를 확인할 기록 " + PC.bad.length + "건";
    if (!open) return;
    if (!rows.length) el(out, "p", "", "예전에 여러 번 나눠 산 것은 증권사 앱의 평균 단가와 주 수를 첫 줄로 적고, 그 뒤에 산 것부터 한 건씩 적어도 됩니다.");
    else {
      if (PC) pckPaint(out, "buy", PC, () => { painted = ""; safe(); });
      el(out, "h3", "", "종목별 평균 단가");
      const g = el(out, "div", "seg"); g.setAttribute("role", "group"); g.setAttribute("aria-label", "판 것을 빼는 셈법"); BYL_HOWS.forEach(([v, t]) => { const b = btn(g, t, ""); b.dataset.byhow = v; b.setAttribute("aria-pressed", String(v === how)); });
      el(out, "p", "", (fifo ? "판 주 수를 먼저 산 것부터 뺍니다. 평균 단가와 환율은 남은 것만의 값입니다." : "팔아도 평균 단가는 그대로 두고 주 수만 줄입니다.") + (R.some(r => r.m) ? " \"판 기록\"의 산 단가 채우기도 이 셈을 따르며, 이미 적은 판 기록은 바뀌지 않습니다." : " 판 기록이 없으면 두 셈의 값이 같습니다."));
      const u = el(out, "ul"); u.setAttribute("aria-label", "종목별 평균 단가");
      R.forEach(r => {
        const li = el(u, "li"), h = H[r.sym]; el(li, "b", "", r.sym + " " + (r.qty > 0 ? sh(r.qty) : "남은 주식 없음")); el(li, "b", "num byv", r.qty > 0 ? "평균 " + price(+r.avg.toFixed(4)) : "");
        el(li, "small", "byr", "산 것 " + r.n + "건 " + sh(r.bought) + (r.m ? " · \"판 기록\" " + r.m + "건 " + sh(r.sold) + "를 뺌" : ""));
        if (r.qty > 0) el(li, "small", "byr", r.fx ? "살 때 평균 환율 " + rate(r.fx) : fx || fxBad ? "환율을 모르는 기록이 있어 평균 환율은 셈하지 못했습니다. \"고치기\"에서 적어 주세요." : "환율을 불러오는 중…");
        const r2 = R2.find(x => x.sym === r.sym); if (r.m && r.qty > 0 && !r.over && r2 && Math.abs(r2.avg / r.avg - 1) >= 5e-5) el(li, "small", "byr", (fifo ? "이동평균으로" : "먼저 산 것부터 빼는 셈으로") + " 하면 평균 " + price(+r2.avg.toFixed(4)) + (r2.fx ? " · 환율 " + rate(r2.fx) : ""));
        if (r.k) el(li, "small", "byr", "그 뒤의 주식 분할을 반영했습니다(가격은 나누고 주 수는 곱함).");
        if (r.over) el(li, "small", "byr byw", "판 주 수가 산 것보다 " + sh(r.over) + " 많습니다. 빠진 산 기록이 있는지 확인해 주세요.");
        if (r.early) el(li, "small", "byr", "첫 산 날보다 앞선 판 기록 " + r.early + "건은 쓰지 않았습니다.");
        const same = bylSame(h, r), none = !h.avg && !h.qty; if (r.over) return;
        if (same || (none && !(r.qty > 0))) { if (same) el(li, "small", "byr byok", "내 보유 칸과 같습니다."); }
        else {
          el(li, "small", "byr", "내 보유 칸에는 지금 " + (none ? "아무것도 적혀 있지 않습니다." : (h.qty ? sh(h.qty) : "주 수 없음") + " · " + (h.avg ? "평균 " + price(h.avg) : "단가 없음") + "로 적혀 있습니다. 다르면 빠진 기록이 있는지 먼저 확인해 주세요."));
          const b = btn(el(li, "div", "byr"), r.qty > 0 ? (none ? "내 보유 칸에 넣기" : "내 보유 칸을 이 값으로 바꾸기") : "내 보유 칸 비우기", "wbtn on"); b.dataset.byput = r.sym; b.setAttribute("aria-label", r.sym + " " + b.textContent);
        }
      });
      if (back) btn(out, back.sym + " 보유 칸 되돌리기").dataset.byback = "1";
      if (avgFx && fxIn) {
        const same = fxNow > 0 && Math.abs(fxNow - avgFx) < 0.006;
        el(out, "p", same ? "byok" : "", same ? "위 \"지금 모두 판다면 세금은\" 카드에 보유 전체의 살 때 평균 환율 " + rate(avgFx) + "이 들어가 있습니다." : "보유 전체의 살 때 평균 환율은 " + rate(avgFx) + "입니다(산 돈이 큰 것에 더 무게를 둠). 세금 카드의 살 때 환율 칸에는 지금 " + (fxNow > 0 ? rate(fxNow) + "이 적혀 있습니다." : Number.isNaN(fxNow) ? "읽을 수 없는 값이 적혀 있습니다." : "아무것도 적혀 있지 않습니다."));
        if (!same) btn(out, "세금 카드에 이 환율 넣기").dataset.byfx = text(avgFx, 2);
      }
      el(out, "h3", "", "산 것 하나씩").id = "hblEach";
      // 종목 하나만 보기: 고르면 아래의 합계 · 원화 · 목록이 모두 그 종목만의 값이 된다. 기억하지 않는다(다시 열면 모든 종목)
      if (R.length > 1) {
        const lb = el(out, "label", "bypick", "볼 종목"), se = el(lb, "select"); se.dataset.bypick = "1"; [["", "모든 종목 " + rows.length + "건"]].concat(R.map(r => [r.sym, r.sym + " " + r.n + "건"])).forEach(([v, t]) => { const o = el(se, "option", "", t); o.value = v; }); se.value = pick;
      }
      const RS = pick ? rows.filter(x => x.sym === pick) : rows, RP = pick ? R.filter(r => r.sym === pick) : R, pxOf = s => (P[s] ? P[s].px : null);
      if (!rows.some(x => EA[x.id].left === 0)) only = false;
      const ES = bylEachSum(RS, EA, pxOf), gone = RS.filter(x => EA[x.id].left === 0).length;
      if (ES.n) {
        const m = el(out, "p", "", (pick ? pick + " " : "") + "남은 것 " + ES.n + "건을 " + [...new Set(RS.filter(x => EA[x.id].left > 1e-7 && P[x.sym]).map(x => P[x.sym].name))].sort().join(" · ") + "로 보면 "); m.id = "hblEachSum";
        if (ES.up) { el(m, "b", "", "오른 것 " + ES.up + "건"); m.appendChild(document.createTextNode(" ")); el(m, "span", tone(ES.plus, 0.005), gain(ES.plus)); }
        if (ES.dn) { m.appendChild(document.createTextNode(ES.up ? ", " : "")); el(m, "b", "", "내린 것 " + ES.dn + "건"); m.appendChild(document.createTextNode(" ")); el(m, "span", tone(ES.minus, 0.005), gain(ES.minus)); }
        m.appendChild(document.createTextNode(ES.up || ES.dn ? ". 합치면 " : "모두 산 가격과 같습니다. 합치면 ")); el(m, "span", tone(ES.plus + ES.minus, 0.005), gain(ES.plus + ES.minus)); m.appendChild(document.createTextNode("입니다(수수료 · 세금 · 환율 빼고)." + (ES.noPx ? " 가격을 모르는 " + ES.noPx + "건은 뺐습니다." : "")));
      }
      const FL = fxLast(), krw = !!FL && krwOn(), WH = bylWhole(RS, RP, EA, pxOf, FL ? FL[1] : null);
      if ((ES.n || WH.length) && FL) {
        const g3 = el(out, "div", "seg"); g3.setAttribute("role", "group"); g3.setAttribute("aria-label", "손익을 보일 돈"); [["", "달러만"], ["1", "원화도"]].forEach(([v, t]) => { const b = btn(g3, t, ""); b.dataset.bykrw = v; b.setAttribute("aria-pressed", String(!!v === krw)); });
        if (krw) {
          const KS = bylKrwSum(RS, EA, pxOf, x => x.f || fxOn(x.d), FL[1]);
          if (KS.n) { const m = el(out, "p"); m.id = "hblKrwSum"; krwLine(m, KS, "원화로 합치면 ", " (" + KS.n + "건, 수수료 · 세금 빼고)." + (KS.noFx ? " 살 때 환율을 모르는 " + KS.noFx + "건은 뺐습니다." : "")); }
          else if (ES.n) el(out, "p", "", "살 때 환율을 아는 기록이 없어 원화 손익을 셈하지 못했습니다. \"고치기\"에서 환율을 적어 주세요.");
          el(out, "p", "byf", "주가 몫은 환율이 살 때 그대로였다면의 손익이고, 환율 몫은 그 뒤 환율이 바뀌어 생긴 차이입니다. 지금 환율은 저장된 " + (+FL[0].slice(5, 7)) + "/" + (+FL[0].slice(8, 10)) + " 종가 " + rate(FL[1]) + "을 썼습니다. 살 때 환율을 비운 기록은 산 날의 저장된 값이라 실제 환전한 금액과 다릅니다.");
        }
      }
      // 수수료 · 환전 비용까지 빼 보기: 비율은 차트 탭 "사고팔 때 드는 비용" 칸(window.slpRates)을 읽기만 한다. 끄면 예전과 같다
      let Z = null;
      if ((ES.n || WH.length) && canFee()) {
        const on = feeOn(), lb = el(out, "label", "byfee"), i = el(lb, "input"); i.type = "checkbox"; i.dataset.byfee = "1"; i.checked = on; el(lb, "span", "", "수수료 · 환전 비용까지 빼 보기");
        const Q = on ? window.slpRates() : null; if (Q && !Q.none && !Q.bad) Z = Q.c;
        if (Q && !Z) {
          el(out, "p", "byw", Q.bad ? "차트 탭 \"사고팔 때 드는 비용\" 칸에 적은 비율을 먼저 확인해 주세요(0~10 사이 숫자)." : "수수료율이 아직 없습니다. 차트 탭 \"사고팔 때 드는 비용\" 칸에 쓰는 증권사의 비율을 한 번 적으면 여기에 쓰입니다.");
          if (typeof window.qfGo === "function") btn(out, "수수료 적으러 가기").dataset.byrate = "1";
        }
        if (Z) {
          const CS = bylCostSum(RS, EA, pxOf, Z, x => x.f || fxOn(x.d), FL ? FL[1] : null), pr = v => +v.toFixed(4) + "%";
          if (CS.n) {
            const m = el(out, "p"), put = t => m.appendChild(document.createTextNode(t)); m.id = "hblCostSum";
            put("비용은 살 때 든 것 "); el(m, "b", "num", plain(CS.past)); put(", 지금 모두 판다면 들 것 "); el(m, "b", "num", plain(CS.next)); put("입니다. 빼면 합쳐서 "); el(m, "span", tone(CS.net, 0.005), gain(CS.net));
            if (krw && CS.wonN) { put(", 원화로 "); el(m, "span", tone(CS.won, 1), won(CS.won)); if (CS.wonN < CS.n) put("(환율을 아는 " + CS.wonN + "건만)"); }
            put("입니다(" + CS.n + "건, 세금 빼고)." + (CS.flip ? " 이익이지만 비용을 빼면 남지 않는 것이 " + CS.flip + "건 있습니다." : ""));
          }
          if (Q.blank.length) el(out, "p", "byw", Q.blank.join(" · ") + " 칸이 비어 0%로 놓았습니다.");
          el(out, "p", "byf", "살 때 수수료 " + pr(Z.b) + " · 팔 때 수수료 " + pr(Z.f) + " · 환전 한 번에 " + pr(Z.s) + "를 모든 기록에 똑같이 쓰고, 살 때와 팔 때마다 환전했다고 보았습니다. 산 가격에 수수료가 이미 들어 있으면 겹쳐 빠집니다. 본전 가격은 환율이 살 때와 같다고 놓고 비용만 되찾는 달러 가격이며, 목표가나 예측이 아닙니다.");
        }
      }
      // 원화로 본 본전("원화도"일 때만): 환율이 지금 그대로일 때의 가격과, 가격이 지금 그대로일 때의 환율
      const wonOff = (a, t) => (Math.abs(a) < 0.05 ? t + "과 거의 같음" : t + "보다 " + Math.abs(a).toFixed(1) + "% " + (a > 0 ? "위" : "아래"));
      if (krw) {
        const EW = bylEvenWonSum(RS, EA, pxOf, Z, x => x.f || fxOn(x.d), FL[1]);
        if (EW) { const m = el(out, "p", "", "지금 가격 그대로라면 환율 "); m.id = "hblEvenFx"; el(m, "b", "num", rate(EW.fx)); m.appendChild(document.createTextNode("에서 합친 원화 손익이 0 이 됩니다(" + EW.n + "건, " + wonOff((EW.fx / FL[1] - 1) * 100, "지금 환율 " + rate(FL[1])) + (Z ? ", 비용 넣음" : ", 비용 넣지 않음") + ").")); }
        if (EW || WH.some(w => w.k)) el(out, "p", "byf", "원화 본전은 살 때 낸 원화를 되찾는 가격이나 환율을, 다른 하나는 지금 그대로라고 놓고 셈한 값입니다. 세금은 넣지 않았고, 목표가나 예측이 아닙니다.");
      }
      const wonEven = (li, id, q, p, c, f0) => {
        const k = krw ? bylEvenWon(q, p, c, Z, f0, FL[1]) : null; if (!k) return; const m = el(li, "small", "byr"); m.dataset.byeven = id;
        m.textContent = "원화 본전 " + (Z ? "(비용 넣음) " : "") + "주가 " + price(+k.px.toFixed(2)) + "(" + wonOff((k.px / c - 1) * 100, "견준 가격") + ") 또는 환율 " + rate(k.fx);
      };
      // 한 줄: 비용을 뺀 손익과 본전 가격(지금 가격에서 얼마나 떨어져 있는지)
      const costLine = (li, id, q, p, c, f0) => {
        const k = Z ? bylCost(q, p, c, Z, f0, FL ? FL[1] : null) : null; if (!k) return; const m = el(li, "small", "byr"), a = (k.even / c - 1) * 100; m.dataset.bycost = id;
        m.appendChild(document.createTextNode("비용 빼면 ")); el(m, "span", tone(k.net, 0.005), gain(k.net)); if (krw && k.won != null) { m.appendChild(document.createTextNode(" · 원화 ")); el(m, "span", tone(k.won, 1), won(k.won)); }
        m.appendChild(document.createTextNode(" · 본전 가격 " + price(+k.even.toFixed(2)) + (Math.abs(a) < 0.05 ? "(견준 가격과 거의 같음)" : "(견준 가격보다 " + Math.abs(a).toFixed(1) + "% " + (a > 0 ? "위" : "아래") + ")")));
      };
      if (RS.some(x => EA[x.id].left == null && !R.find(r => r.sym === x.sym).over)) el(out, "p", "", "이동평균은 어느 것을 팔았는지 정하지 않아, 일부만 판 종목은 하나마다 남은 주 수를 셈하지 않습니다. 위에서 \"먼저 산 것부터\"를 고르면 보입니다." + (WH.length ? " 대신 종목 단위로 본 손익입니다" + (ES.n ? "(위 합계에는 들어 있지 않음)." : ".") : ""));
      if (WH.length) {
        const wl = el(out, "ul"); wl.id = "hblWhole"; wl.setAttribute("aria-label", "일부만 판 종목의 손익");
        WH.forEach(w => {
          const li = el(wl, "li"); el(li, "b", "", w.sym + " 남은 " + sh(w.q)); el(li, "span", "byv " + tone(w.g, 0.005), gain(w.g)); el(li, "small", "byr", "평균 " + price(+w.avg.toFixed(4)) + " → " + P[w.sym].name + " " + price(w.c));
          if (krw && w.k) krwLine(el(li, "small", "byr"), w.k, "원화 손익 ", ""); else if (krw) el(li, "small", "byr", "살 때 환율을 모르는 기록이 있어 원화 손익은 셈하지 못했습니다.");
          const wf = (RP.find(r => r.sym === w.sym) || {}).fx; costLine(li, w.sym, w.q, w.avg, w.c, wf); wonEven(li, w.sym, w.q, w.avg, w.c, wf);
        });
      }
      if (RP.some(r => r.over)) el(out, "p", "", "판 주 수가 산 것보다 많은 종목은 하나마다 남은 주 수를 셈하지 않습니다.");
      if (gone) { const g2 = el(out, "div", "seg"); g2.setAttribute("role", "group"); g2.setAttribute("aria-label", "보일 산 기록"); [["", "모두 " + RS.length], ["1", "다 판 것 빼고 " + (RS.length - gone)]].forEach(([v, t]) => { const b = btn(g2, t, ""); b.dataset.byonly = v; b.setAttribute("aria-pressed", String(!!v === only)); }); }
      const seen = only ? RS.filter(x => EA[x.id].left !== 0) : RS, w = el(out, "ul"); w.setAttribute("aria-label", "산 기록");
      (all ? seen : seen.slice(0, 8)).forEach(x => {
        const li = el(w, "li"), k = bylSplit(splitsOf(x.sym), x.d), p = x.p / k, c = P[x.sym], r = x.f || fxOn(x.d), g = c ? (c.px / p - 1) * 100 : 0, first = daily(x.sym)[0]; el(li, "b", "", x.sym + " " + sh(x.q)); el(li, "span", "num byv", price(x.p)); el(li, "small", "num", day(x.d)); el(li, "small", "num byv", r ? "환율 " + rate(r) + (x.f ? "" : "(저장된 값)") : "환율 없음");
        if (k !== 1) el(li, "small", "byr", "분할을 반영하면 " + sh(x.q * k) + " · " + price(+p.toFixed(4)));
        else if (!first || x.d < first.d) el(li, "small", "byr", "이 날짜 뒤의 주식 분할 여부는 저장된 자료로 알 수 없습니다. 분할이 있었다면 지금 기준 가격과 주 수로 적어 주세요.");
        const E1 = EA[x.id], L = E1.left, sold = (R.find(y => y.sym === x.sym) || {}).m; if (L != null && sold) el(li, "small", "byr", !L ? "모두 판 것으로 셈함" : L > E1.q - 1e-6 ? "아직 하나도 안 판 것으로 셈함" : "남은 것 " + sh(L) + (k !== 1 ? "(분할 반영)" : ""));
        if (c) { const m = el(li, "small", "byr"); m.appendChild(document.createTextNode(c.name + " " + price(c.px) + ", 산 가격보다 ")); el(m, "span", "num " + (g >= 0.05 ? "up" : g <= -0.05 ? "down" : ""), pct(g)); }
        if (c && L > 0) { const v = L * (c.px - p), m = el(li, "small", "byr"), n = Math.round((Date.parse(kst()) - Date.parse(x.d)) / 864e5); m.dataset.bygain = x.id; m.appendChild(document.createTextNode((sold ? "남은 " + sh(L) + "의 " : "") + "손익 ")); el(m, "span", tone(v, 0.005), gain(v)); m.appendChild(document.createTextNode(n > 0 ? " · 산 지 " + n.toLocaleString("en-US") + "일" : ""));
          const kw = krw ? bylKrw(L, E1.p, c.px, r, FL[1]) : null; if (kw) { const m2 = el(li, "small", "byr"); m2.dataset.bywon = x.id; krwLine(m2, kw, "원화 손익 ", ""); } else if (krw) el(li, "small", "byr", "살 때 환율을 몰라 원화 손익은 셈하지 못했습니다."); costLine(li, x.id, L, E1.p, c.px, r); wonEven(li, x.id, L, E1.p, c.px, r); }
        const z = el(li, "div", "byr"), a = btn(z, "고치기"), b = btn(z, kill === x.id ? "한 번 더 누르면 지움" : "지우기", "wbtn" + (kill === x.id ? " danger" : "")); a.dataset.byed = x.id; b.dataset.bydel = x.id; a.setAttribute("aria-label", x.sym + " " + x.d + " 산 기록 고치기"); if (kill !== x.id) b.setAttribute("aria-label", x.sym + " " + x.d + " 산 기록 지우기");
      });
      if (seen.length > 8) btn(out, all ? "최근 8건만 보기" : seen.length + "건 모두 보기").dataset.byall = "1";
    }
    if (fxBad) el(out, "p", "byw", "환율 자료를 읽지 못했습니다. 환율을 직접 적은 기록만 평균 환율을 셈합니다."); if (!saveOk) el(out, "p", "byw", "이 기기에 저장하지 못했습니다. 화면을 닫으면 사라집니다.");
    el(out, "p", "byf", "판 것을 빼는 셈법은 증권사마다 다를 수 있습니다. 어느 쪽인지는 증권사에 확인하고, 값이 다르면 증권사 앱의 값을 따르세요. 평균 단가에는 수수료와 배당을 넣지 않았습니다. 비워 둔 환율은 data/usdkrw.json 의 그날 종가(쉬는 날은 앞의 날)라 실제 환전 환율과 다릅니다. 기록은 이 기기에만 저장되고 아래 \"적어 둔 값 백업\"에 들어가며, 주문이나 계좌와 이어지지 않습니다. 매수·매도 추천이나 세무 자문이 아닙니다.");
  }
  function safe() { try { paint(); } catch (e) { /* 이 카드가 실패해도 목록은 그대로 */ } }
  head.addEventListener("click", () => { open = !open; try { localStorage.setItem(OPEN, open ? "1" : "0"); } catch (e) { /* 기억만 못 함 */ } safe(); });
  f.addEventListener("submit", e => { e.preventDefault(); submit(); });
  f.addEventListener("input", () => { if (note) { note = ""; say.textContent = ""; } hints(); });
  stop.addEventListener("click", () => { clear(); say.textContent = ""; painted = ""; safe(); });
  out.addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b) return; const D = b.dataset, focus = q => { const x = out.querySelector(q); if (x) x.focus({ preventScroll: true }); };
    if (D.bydel) { if (kill !== D.bydel) { kill = D.bydel; safe(); focus('[data-bydel="' + kill + '"]'); return; } rows = rows.filter(x => x.id !== kill); if (edit === kill) clear(); kill = ""; save(); tell("기록을 지웠습니다. 내 보유 칸은 바뀌지 않습니다.", true); safe(); return; }
    kill = "";
    if (D.byhow) { try { localStorage.setItem(BYL_HOW, D.byhow); } catch (e2) { tell("이 기기에 저장하지 못해 셈법을 바꾸지 못했습니다.", false); return; } safe(); dispatchEvent(new StorageEvent("storage", { key: BYL_HOW })); focus('[data-byhow="' + D.byhow + '"]'); }
    else if (D.byput) { const r = bylCalc(rows, sells(), splitsOf, fxOn, bylHow()).find(x => x.sym === D.byput); if (!r || r.over) return; const o = window.avcMap()[r.sym] || {}; back = { sym: r.sym, avg: o.avg || "", qty: o.qty || "" }; put(r.sym, r.qty > 0 ? text(r.avg, 6) : "", r.qty > 0 ? text(r.qty, 6) : ""); tell(r.sym + (r.qty > 0 ? " 평균 단가와 주식 수를 내 보유 칸에 넣었습니다." : " 보유 칸을 비웠습니다."), true); safe(); focus("[data-byback]"); }
    else if (D.byback && back) { const o = back; back = null; put(o.sym, o.avg, o.qty); tell(o.sym + " 보유 칸을 바꾸기 전 값으로 되돌렸습니다.", true); safe(); }
    else if (D.byfx) { const i = document.querySelector('#htx [data-htx="fx"]'); if (!i) return; i.value = D.byfx; i.dispatchEvent(new Event("input", { bubbles: true })); tell("세금 카드의 살 때 환율 칸에 " + D.byfx + "원을 넣었습니다.", true); safe(); }
    else if (D.bykrw != null) { try { localStorage.setItem(BYL_KRW, D.bykrw ? "1" : "0"); } catch (e2) { tell("이 기기에 저장하지 못해 바꾸지 못했습니다.", false); return; } safe(); focus('[data-bykrw="' + D.bykrw + '"]'); }
    else if (D.byrate) { if (typeof window.qfGo === "function") window.qfGo("chart:사고팔 때 드는 비용"); }
    else if (D.byonly != null) { only = !!D.byonly; safe(); focus('[data-byonly="' + D.byonly + '"]'); }
    else if (D.byall) { all = !all; safe(); focus("[data-byall]"); }
    else if (D.byed) { const x = rows.find(y => y.id === D.byed); if (!x) return; clear(); edit = x.id; Object.keys(I).forEach(k => { I[k].value = x[k] == null ? "" : String(x[k]); }); hints(); say.textContent = ""; safe(); h3.scrollIntoView({ block: "center" }); I.q.focus({ preventScroll: true }); }
  });
  out.addEventListener("change", e => { if (e.target.dataset && e.target.dataset.byfee) { const v = e.target.checked; try { localStorage.setItem(BYL_FEE, v ? "1" : "0"); } catch (e2) { e.target.checked = !v; tell("이 기기에 저장하지 못해 바꾸지 못했습니다.", false); return; } kill = ""; safe(); const x = out.querySelector("[data-byfee]"); if (x) x.focus({ preventScroll: true }); return; } if (!e.target.dataset || e.target.dataset.bypick == null) return; pick = e.target.value; kill = ""; all = false; safe(); const x = out.querySelector("[data-bypick]"); if (x) x.focus({ preventScroll: true }); });
  // 보유 적기 · 세금 칸이 바뀌면 따라가고, 백업 되살리기(mybackup.js)의 storage 이벤트로 기록을 다시 읽는다. 판 기록은 그릴 때마다 읽는다(3초마다)
  document.addEventListener("input", e => { if (e.target.dataset && (e.target.dataset.hss || e.target.dataset.htx)) { if (back && e.target.dataset.hss === back.sym) back = null; safe(); } });
  addEventListener("storage", e => { if (e.key === BYL_KEY || e.key === "sell-log-v1" || e.key === BYL_KRW || e.key === BYL_FEE || e.key === "trade-cost-v1") { if (e.key === BYL_KEY) { read(); if (edit && !rows.some(x => x.id === edit)) clear(); kill = ""; back = null; } safe(); } });
  const prev = onShow.watch; onShow.watch = function () { if (prev) prev(); safe(); };
  if (typeof window.krwFxFile === "function") window.krwFxFile().then(j => { fx = window.krwFxRows(j); safe(); }).catch(() => { fxBad = true; safe(); }); else fxBad = true;
  setInterval(() => { if (!document.hidden && currentTab === "watch") safe(); }, 3000);
  document.addEventListener("books-ready", safe);
  safe();
})();
