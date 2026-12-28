// avgcalc.js — 차트 탭 "평균 단가 계산기" 칸 (2026-12-22 개발 작업).
// 내가 가진 평균 단가·주식 수와 더 살 가격·주식 수를 적으면: 새 평균 단가, 더 드는 돈(달러·원), 본전까지 필요한 등락이 어떻게 바뀌는지,
// 그리고 주가가 −20~+20% 움직였을 때 손익을 "안 살 때 / 살 때" 나란히 셈한다(더 사면 내릴 때 손실도 커지는 것을 함께 보인다).
// 거꾸로, 원하는 평균 단가를 적으면 몇 주가 더 필요한지 셈한다. 더하기·나누기일 뿐 — 살지 말지·얼마에 살지는 말하지 않는다(고정 규칙 1-6).
// 적은 값은 이 기기(localStorage "avg-calc-v1")에만 남고 어디로도 보내지 않는다. 계좌와 이어지지 않는다. 커넥터는 부르지 않는다. 글자는 textContent 로만 넣는다.
// 2026-12-24: "수수료 · 환전 비용까지 넣어 보기"(avcFee, 고른 값 "avg-calc-fee" — 모든 종목이 같이 씀). 비율은 window.slpRates(holdsell.js, 차트 탭 "비용" 칸에 적은 것)를 그릴 때 읽기만 한다.
// 2026-12-24 23:13: "더 사면 보유 전체의 흔들림은"(avcKeep · shake). 셈은 holdsell.js 의 slpShake 를 그대로 쓴다(판 뒤 자리에 더 산 뒤 금액을 넣음). 보유는 holdsum.js 의 hsmGet 을 읽기만 한다.
// 2026-12-24 23:31: 아직 안 가진 종목 — 평균 단가와 가진 주식 수를 비우고 더 살 주식 수만 적으면 fresh 가 새로 살 때의 셈과 흔들림을 보인다.
// 2026-12-24 23:50: "지금 보유와 얼마나 함께 움직였나"(avcMate · mate) — 살 종목과 나머지 보유의 상관계수, 보유가 내린 날 같이 내린 횟수.
// 2026-12-28 22:1x: 360px 휴대폰에서 잘리던 입력칸 안내 글을 짧게 — "더 살 가격" 칸 안내 글 "비우면 $137.77" → "지금 $137.77"(뜻은 title), 쓸 돈 칸은 "예: 100"(만 원 뜻은 옆 단위 단추 · title).
// 2026-12-25 00:2x: "쓸 돈으로 몇 주?"(avcBud · bud) — 쓸 돈(만 원 또는 달러)을 적으면 살 수 있는 주식 수를 셈하고 단추로 "더 살 주식 수"에 넣는다. 금액은 모든 종목이 같이 쓴다("avg-calc-cash", 예 "won|100").
// holdview.js 다음에 불러온다. avcNum·avcCalc·avcNeed·avcFee·avcBud·avcCash·avcKeep·avcMate·avcClean 은 node 로 테스트할 수 있다.
const AVC_KEY = "avg-calc-v1", AVC_F = ["avg", "qty", "buy", "add", "goal"], AVC_MOVES = [-20, -10, 0, 10, 20], AVC_NOW = 6 * 3600000, AVC_FEE = "avg-calc-fee", AVC_CASH = "avg-calc-cash";
// 칸에 적은 글자 → 0보다 큰 수, 비었으면 null, 못 읽으면 NaN ("$1,234.5" 도 읽는다)
function avcNum(t) {
  const s = String(t == null ? "" : t).replace(/[$,\s]/g, ""); if (!s) return null;
  return /^(\d+\.?\d*|\.\d+)$/.test(s) && +s > 0 && +s <= 1e9 ? +s : NaN;
}
// px = 지금 가격(없으면 마지막 종가), buy 가 null 이면 px 에 산다고 본다. 가진 것이 없으면 null. add 가 없으면 지금 상태만
function avcCalc({ avg, qty, px, buy, add }) {
  if (!(avg > 0) || !(qty > 0) || !(px > 0)) return null;
  const at = (a, q, p) => ({ pnl: (p - a) * q, pct: (p / a - 1) * 100 });
  const R = { cost: avg * qty, now: at(avg, qty, px), need: (avg / px - 1) * 100, more: null };
  if (add > 0) {
    const b = buy > 0 ? buy : px, q = qty + add, spend = b * add, a = (avg * qty + spend) / q;
    R.more = { buy: b, spend, qty: q, avg: a, cost: a * q, now: at(a, q, px), need: (a / px - 1) * 100, moves: AVC_MOVES.map(m => { const p = px * (1 + m / 100); return { m, p, keep: at(avg, qty, p).pnl, more: at(a, q, p).pnl }; }) };
  }
  return R;
}
// 평균 단가를 goal 로 만들려면 buy 에 몇 주를 더 사야 하나 → {n} 또는 {why}. goal 은 지금 평균 단가와 사는 가격 "사이"일 때만 된다
function avcNeed(avg, qty, buy, goal) {
  if (!(avg > 0 && qty > 0 && buy > 0 && goal > 0)) return null;
  if (Math.abs(goal - avg) < 1e-9) return { n: 0 };
  if ((goal - avg) * (goal - buy) >= 0) return { why: "out" };
  return { n: qty * (avg - goal) / (goal - buy) };
}
// 살 때·팔 때 수수료와 환전 비용까지 넣은 셈(달러, 환율은 살 때와 같다고 놓음, 세금 없음). a = 평균 단가, q = 주식 수, px = 지금 가격, c = {b, f, s} 비율(%)
// be = 비용까지 본전인 주가, need = 거기까지 필요한 등락(%), paid = 비용까지 넣은 돈, cost = 지금 모두 팔 때 비용(살 때 것 포함), pnl(p) = 주가 p 에 모두 팔 때 손익
function avcFee(a, q, px, c) {
  if (![a, q, px].every(v => v > 0) || !c || ![c.b, c.f, c.s].every(v => typeof v === "number" && v >= 0 && v < 100)) return null;
  const k = (1 + c.b / 100) * (1 + c.s / 100), g = (1 - c.f / 100) * (1 - c.s / 100), be = a * k / g;
  return { be, need: (be / px - 1) * 100, paid: a * q * k, cost: q * (a * (k - 1) + px * (1 - g)), pnl: p => q * (p * g - a * k) };
}
// 쓸 돈(달러) usd 로 주가 px 에 살 수 있는 주식 수. c = {b, s} 를 주면 살 때 수수료와 환전 비용까지 쓸 돈 안에서 낸다(avcFee 의 paid 와 같은 셈)
// → {per: 1주에 드는 돈, whole: 1주 단위(내림), frac: 소수점 넷째 자리까지(내림), left: 1주 단위로 사고 남는 돈}
function avcBud(usd, px, c) {
  if (!(usd > 0) || !(px > 0) || (c && ![c.b, c.s].every(v => typeof v === "number" && v >= 0 && v < 100))) return null;
  const per = px * (c ? (1 + c.b / 100) * (1 + c.s / 100) : 1), n = usd / per, whole = Math.floor(n + 1e-9), frac = Math.floor(n * 1e4 + 1e-6) / 1e4;
  return { per, whole, frac, left: Math.max(0, usd - whole * per) };
}
// 저장된 글자 "won|100" · "usd|500" → {unit, text}. 모르는 모양이면 빈 칸(만 원)
function avcCash(t) { const m = /^(won|usd)\|([^|]{0,20})$/.exec(typeof t === "string" ? t : ""); return m ? { unit: m[1], text: m[2] } : { unit: "won", text: "" }; }
// 보유 목록(hsmGet 의 rows)에서 sym 을 add 주 더 산 뒤의 금액 → slpShake 에 넣을 [{sym, before, value}]. 두 쪽 모두 지금 가격으로 잰다. sym 이 목록에 없거나 add 가 없으면 null
// px 를 주면 아직 안 가진 종목을 새로 사는 셈: before 0 으로 끝에 더한다(가진 것이 하나도 없거나 이미 가진 종목이면 null)
function avcKeep(rows, sym, add, px) {
  if (!Array.isArray(rows) || !(add > 0)) return null;
  if (px > 0) { const own = rows.filter(x => x.value > 0); return own.length && !own.some(x => x.sym === sym) ? own.map(x => ({ sym: x.sym, before: x.value, value: x.value })).concat({ sym, before: 0, value: add * px }) : null; }
  if (!rows.some(x => x.sym === sym && x.px > 0)) return null;
  return rows.filter(x => x.value > 0).map(x => ({ sym: x.sym, before: x.value, value: x.value + (x.sym === sym ? add * x.px : 0) }));
}
// 살 종목 sym 과 나머지 보유가 함께 움직인 정도. keep = avcKeep 결과, rowsOf(sym) = 일봉, o = {days, min, near}(holdrisk.js 의 HRK)
// 날짜는 slpShake 와 같다(일봉이 되는 종목이 모두 가진 날). 나머지 보유는 지금 금액 그대로 묶어 하루 등락을 잰다. sym 자신은 나머지에서 뺀다
// → {rest, days, to, near:{n, c}, full:{n, c}|null, rows:[{sym, near, full}], down:{n, hit}, up:{n, hit}}. 나머지가 없거나 일봉이 모자라면 null. 움직임이 0 이면 상관계수는 null
function avcMate(keep, sym, rowsOf, o) {
  if (!Array.isArray(keep) || !o) return null;
  const U = keep.filter(x => x.before > 0 || x.sym === sym).map(x => ({ sym: x.sym, v: x.before, at: new Map((rowsOf(x.sym) || []).filter(r => r && !r.live && typeof r.d === "string" && isFinite(r.c) && r.c > 0).map(r => [r.d, r.c])) })).filter(x => x.at.size >= o.min + 1);
  const me = U.find(x => x.sym === sym), rest = U.filter(x => x.sym !== sym); if (!me || !rest.length) return null;
  const D = [...me.at.keys()].filter(d => rest.every(x => x.at.has(d))).sort().slice(-(o.days + 1)); if (D.length < o.min + 1) return null;
  const move = x => D.slice(1).map((d, i) => x.at.get(d) / x.at.get(D[i]) - 1), m = move(me), R = rest.map(x => ({ sym: x.sym, v: x.v, r: move(x) })), all = m.map((_, i) => R.reduce((s, x) => s + x.v * x.r[i], 0));
  const corr = (a, b) => { const n = a.length, p = a.reduce((s, v) => s + v, 0) / n, q = b.reduce((s, v) => s + v, 0) / n; let ab = 0, aa = 0, bb = 0; a.forEach((v, i) => { ab += (v - p) * (b[i] - q); aa += (v - p) * (v - p); bb += (b[i] - q) * (b[i] - q); }); return aa > 1e-18 && bb > 1e-18 ? ab / Math.sqrt(aa * bb) : null; };
  const near = x => corr(m.slice(-o.near), x.slice(-o.near)), long = m.length > o.near, same = k => { const t = all.map((v, i) => i).filter(i => all[i] * k > 0); return { n: t.length, hit: t.filter(i => m[i] * k > 0).length }; };
  return { rest: rest.length, days: m.length, to: D[D.length - 1], near: { n: Math.min(o.near, m.length), c: near(all) }, full: long ? { n: m.length, c: corr(m, all) } : null, down: same(-1), up: same(1),
    rows: R.map(x => ({ sym: x.sym, v: x.v, near: near(x.r), full: long ? corr(m, x.r) : null })).sort((x, y) => (y.near == null ? -2 : y.near) - (x.near == null ? -2 : x.near)) };
}
// 저장된 글자 → {티커: {avg, qty, buy, add, goal}} (글자 그대로, 20자까지). 모르는 모양은 버린다
function avcClean(text) {
  let j = null; const out = {}; try { j = JSON.parse(text); } catch (e) { return out; }
  if (!j || typeof j !== "object" || Array.isArray(j)) return out;
  Object.keys(j).forEach(s => { const v = j[s]; if (!/^[A-Z][A-Z0-9.\-]{0,9}$/.test(s) || !v || typeof v !== "object") return;
    const o = {}; AVC_F.forEach(k => { if (typeof v[k] === "string" && v[k].trim()) o[k] = v[k].slice(0, 20); }); if (Object.keys(o).length) out[s] = o; });
  return out;
}
// "더 살 가격 ($)" 칸의 안내 글(2026-12-28 22:31 개발 작업). 칸 이름에 ($)가 있어 $ 는 빼고, $1,000 이상이면 센트를 버려 좁은 휴대폰 · 큰 글자에서도 칸 안에 들어가게 한다.
// 정확한 지금 가격은 title("비우면 지금 가격 $X 로 셈")에 그대로 남는다. 계산에는 쓰지 않는다(빈 칸이면 계산은 원래대로 P.px).
function avcNowPh(px) { if (!(px > 0) || !isFinite(px)) return ""; const c = Math.round(px * 100) / 100; return "지금 " + (c >= 1000 ? String(Math.round(c)) : c.toFixed(2)); }
if (typeof module !== "undefined") module.exports = { avcNowPh, avcNum, avcCalc, avcNeed, avcFee, avcBud, avcCash, avcKeep, avcMate, avcClean };

if (typeof document !== "undefined" && typeof window !== "undefined") (function () {
  let map = {}, saveOk = true, shown = "", key = "", fx = null, fee = false, cash = avcCash("");
  try { map = avcClean(localStorage.getItem(AVC_KEY)); } catch (e) { saveOk = false; }
  try { fee = localStorage.getItem(AVC_FEE) === "1"; } catch (e) { /* 처음 값(넣지 않음) */ }
  try { cash = avcCash(localStorage.getItem(AVC_CASH)); } catch (e) { /* 처음 값(빈 칸) */ }
  const rates = () => (typeof window.slpRates === "function" ? window.slpRates() : null), rkey = () => (fee ? JSON.stringify(rates()) : "");
  const hold = () => { try { return typeof window.hsmGet === "function" && typeof slpShake === "function" ? window.hsmGet() : null; } catch (e) { return null; } };   // 관심종목을 다 읽기 전에는 null
  const hkey = () => { const H = map[shown] && map[shown].add ? hold() : null; return H ? JSON.stringify([H.miss, H.rows.map(x => [x.sym, x.value, ((books[x.sym] || {}).rows || []).length])]) : ""; };
  const keyOf = P => shown + "|" + P.px + "|" + P.from + "|" + (fx ? fx[0] : "") + "|" + rkey() + "|" + hkey();
  const save = () => { try { localStorage.setItem(AVC_KEY, JSON.stringify(map)); saveOk = true; } catch (e) { saveOk = false; } };
  const add = (to, tag, text, c) => { const x = document.createElement(tag); if (c) x.className = c; if (text != null) x.textContent = text; to.appendChild(x); return x; };
  const usd = v => (v < 0 ? "\u2212" : "") + "$" + Math.abs(v).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const gain = v => (Math.abs(v) < 0.005 ? "$0" : (v < 0 ? "\u2212" : "+") + "$" + Math.abs(v).toLocaleString("en-US", { maximumFractionDigits: Math.abs(v) < 1000 ? 2 : 0 }));
  const pct = v => (Math.abs(v) < 0.05 ? "" : v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(1) + "%", tone = v => (Math.abs(v) < 0.005 ? "" : v < 0 ? "down" : "up");
  const sh = v => v.toLocaleString("en-US", { maximumFractionDigits: 4 }) + "주", won = v => "약 " + Math.round(v).toLocaleString("en-US") + "원";
  const F = [["avg", "내 평균 단가 ($)", "예: 120.50"], ["qty", "가진 주식 수", "예: 10"], ["buy", "더 살 가격 ($)", ""], ["add", "더 살 주식 수", "예: 5"], ["goal", "원하는 평균 단가 ($, 안 적어도 됨)", ""]];
  const NAME = { avg: "내 평균 단가", qty: "가진 주식 수", buy: "더 살 가격", add: "더 살 주식 수", goal: "원하는 평균 단가" };
  // 셈에 쓰는 가격: 이 화면이 1분마다 받아 둔 지금 가격(6시간 안) > 장이 쉴 때 받아 둔 마지막 거래일 종가(watchBarGet) > 저장된 마지막 종가
  function ref(sym) {
    const b = books[sym], rows = b && b.rows ? b.rows.filter(r => r && !r.live && r.c > 0) : [], last = rows[rows.length - 1];
    let g = null; try { g = typeof window.watchNowGet === "function" ? window.watchNowGet(sym) : null; } catch (e) {}
    if (g && g.price > 0 && Date.now() - g.at <= AVC_NOW) { const k = new Date(g.at + 9 * 3600000).toISOString(); return { px: g.price, name: "지금 가격", from: k.slice(5, 10).replace("-", "/") + " " + k.slice(11, 16) + " 한국시간에 받음" }; }
    const B = typeof window.watchBarGet === "function" ? window.watchBarGet(sym) : null; if (B) return { px: B.px, name: "마지막 종가", from: B.d + " 정규장 종가, 장이 쉬어 받아 둔 값" };
    return last ? { px: (typeof window.sphPx === "function" ? window.sphPx(sym, last) : last.c), name: "마지막 종가", from: last.d + " 확정 종가" } : null;
  }
  function make() {
    const st = document.createElement("style"), B = "#chartAvc";
    st.textContent = B + "{align-items:stretch}" + B + " .avbig{font-size:15px;color:var(--ink);font-weight:500}" + B + " .avform{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin:4px 0}" + B + " .avform label{display:flex;flex-direction:column;justify-content:flex-end;gap:4px;font-size:12px;color:var(--soft);min-width:0}" + B + " .avform label:last-child{grid-column:1/-1}"
      + B + " input{font:inherit;font-size:16px;color:var(--ink);background:var(--bg);border:1px solid var(--line);border-radius:10px;padding:8px 10px;min-height:44px;width:100%;min-width:0}" + B + " input::placeholder{color:var(--muted)}" + B + " input:focus-visible{outline:2px solid var(--ma20);outline-offset:1px}" + B + " input[aria-invalid=true]{border-color:var(--ma5)}"
      + B + " .avout{display:flex;flex-direction:column;gap:6px}" + B + " .avout p:empty{display:none}" + B + " table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:13px;margin:4px 0}" + B + " th," + B + " td{padding:7px 2px;text-align:right;border-bottom:1px solid var(--line);font-weight:500;overflow-wrap:anywhere}" + B + " thead th{font-size:12px;color:var(--soft)}" + B + " th:first-child{text-align:left;width:36%}" + B + " th small{display:block;font-size:10.5px;font-weight:400;color:var(--muted)}"
      + B + " .wbtn{align-self:flex-start}" + B + " .avfee{display:flex;align-items:center;gap:10px;min-height:44px;font-size:13px;color:var(--ink)}" + B + " .avfee[hidden]{display:none}" + B + " .avfee input{flex:0 0 auto;width:20px;height:20px;min-height:0;padding:0;accent-color:var(--ma20)}" + B + " .avh{font-size:13px;color:var(--ink);font-weight:600;margin-top:6px}" + B + " td small{display:block;font-size:11px;font-weight:400;color:var(--muted);line-height:1.4}" + B + " .avsk p b{font-weight:600;color:var(--ink)}" + B + " .avsk{display:flex;flex-direction:column;gap:6px}" + B + " .avsk .avsf{font-size:11.5px;color:var(--muted)}"
      + B + " .avbud{display:flex;flex-direction:column;gap:6px;border:1px solid var(--line);border-radius:12px;padding:10px;margin:4px 0}" + B + " .avbl{font-size:12px;color:var(--soft)}" + B + " .avbin{display:flex;gap:8px}" + B + " .avbin input{flex:1 1 0}" + B + " .avbu{flex:0 0 auto;font:inherit;font-size:13px;min-height:44px;min-width:58px;padding:0 10px;border:1px solid var(--line);border-radius:10px;background:none;color:var(--soft);cursor:pointer}" + B + " .avbu[aria-pressed=true]{border-color:var(--ma20);color:var(--ink);font-weight:600}" + B + " .avbu:focus-visible{outline:2px solid var(--ma20);outline-offset:1px}" + B + " .avbo{display:flex;flex-direction:column;gap:6px}" + B + " .avbo:focus{outline:none}" + B + " .avbo:empty{display:none}" + B + " .avbo b{font-weight:600;color:var(--ink)}" + B + " .avbg{display:flex;flex-wrap:wrap;gap:8px}";
    document.head.appendChild(st);
    const box = document.createElement("section"); box.id = "chartAvc"; box.className = "cdd"; box.setAttribute("aria-label", "평균 단가 계산기");
    box.addEventListener("input", e => { const k = e.target.dataset && e.target.dataset.avc; if (!k || !shown) return;
      const o = map[shown] || {}; if (e.target.value.trim()) o[k] = e.target.value.slice(0, 20); else delete o[k];
      if (Object.keys(o).length) map[shown] = o; else delete map[shown]; save(); results(box); });
    box.addEventListener("click", e => { if (!e.target.closest("[data-avclr]") || !shown) return; delete map[shown]; save(); box.querySelectorAll("[data-avc]").forEach(i => { i.value = ""; }); results(box); const f = box.querySelector("input"); if (f) f.focus({ preventScroll: true }); });
    const keepCash = () => { try { if (cash.text.trim() || cash.unit !== "won") localStorage.setItem(AVC_CASH, cash.unit + "|" + cash.text); else localStorage.removeItem(AVC_CASH); } catch (x) { /* 기억만 못 함 */ } };
    box.addEventListener("input", e => { if (e.target.id !== "avcCash") return; cash.text = e.target.value.replace(/\|/g, "").slice(0, 20); keepCash(); bud(box); });
    box.addEventListener("click", e => {
      const u = e.target.closest("[data-avu]"), n = e.target.closest("[data-avput]");
      if (u) { cash.unit = u.dataset.avu; keepCash(); bud(box); }
      else if (n && shown) { window.avcSet(shown, "add", n.dataset.avput); const o = box.querySelector(".avbo"); if (o) { o.tabIndex = -1; o.focus({ preventScroll: true }); } }   // 누른 단추는 다시 그려지며 사라지므로 초점을 결과 글로(입력칸에 두면 휴대폰 자판이 올라온다)
    });
    box.addEventListener("change", e => { if (e.target.id !== "avcFee") return; fee = e.target.checked; try { localStorage.setItem(AVC_FEE, fee ? "1" : "0"); } catch (x) { /* 기억만 못 함 */ } results(box); });
    return box;
  }
  // 칸(제목·입력)은 종목이 바뀔 때만 새로 만든다 — 적는 도중 1분마다 오는 가격 때문에 입력칸이 사라지지 않게
  function paint() {
    if (typeof books === "undefined" || typeof state === "undefined") return;
    const dd = document.getElementById("chartDd"); if (!dd || !dd.parentNode) return;
    const box = document.getElementById("chartAvc") || make(); if (box.nextElementSibling !== dd) dd.before(box);
    const sym = state.sym; if (!sym || !books[sym] || !books[sym].rows) { box.hidden = true; shown = ""; return; }
    box.hidden = false;
    if (shown !== sym) {
      shown = sym; box.textContent = ""; add(box, "b", "평균 단가 계산기 · " + sym); add(box, "p", "", "avbig");
      const f = add(box, "div", null, "avform"), o = map[sym] || {};
      F.forEach(([k, label, ph]) => { const l = add(f, "label", label), i = add(l, "input"); i.type = "text"; i.inputMode = "decimal"; i.autocomplete = "off"; i.maxLength = 20; i.placeholder = ph; i.dataset.avc = k; i.value = o[k] || ""; });
      const bd = add(box, "div", null, "avbud"), bl = add(bd, "label", "쓸 돈으로 몇 주? (안 적어도 됨)", "avbl"), br = add(bd, "div", null, "avbin"), bi = add(br, "input"); bl.htmlFor = bi.id = "avcCash"; bi.type = "text"; bi.inputMode = "decimal"; bi.autocomplete = "off"; bi.maxLength = 20; bi.value = cash.text;
      [["won", "만 원"], ["usd", "달러"]].forEach(([k, t]) => { const b = add(br, "button", t, "avbu"); b.type = "button"; b.dataset.avu = k; }); add(bd, "div", null, "avbo").setAttribute("aria-live", "polite");
      const fl = add(box, "label", null, "avfee"), fi = add(fl, "input"); fi.type = "checkbox"; fi.id = "avcFee"; fi.checked = fee; add(fl, "span", "수수료 · 환전 비용까지 넣어 보기");
      const out = add(box, "div", null, "avout"); out.setAttribute("aria-live", "polite");
      const clr = add(box, "button", "이 종목 지우기", "wbtn"); clr.type = "button"; clr.dataset.avclr = "1";
      const all = add(box, "button", "내 보유 한눈에 보기", "wbtn"); all.type = "button"; all.id = "chartAvcGo";   // 누르면 holdsum.js 가 관심종목 탭의 카드로 데려간다
      add(box, "small", "", "avfoot");
    }
    results(box);
  }
  function results(box) {
    const sym = shown, P = ref(sym), big = box.querySelector(".avbig"), out = box.querySelector(".avout"), foot = box.querySelector(".avfoot"), v = {}, bad = []; if (!P) { box.hidden = true; return; }
    key = keyOf(P); const rt = fee ? rates() : null; box.querySelector(".avfee").hidden = typeof window.slpRates !== "function";
    box.querySelectorAll("[data-avc]").forEach(i => { const k = i.dataset.avc, n = avcNum(i.value); v[k] = n; const no = n !== null && !(n > 0); if (no) bad.push(NAME[k]); i.setAttribute("aria-invalid", String(no)); if (k === "buy") { i.placeholder = avcNowPh(P.px); i.title = "비우면 지금 가격 " + usd(P.px) + " 로 셈"; } });
    box.querySelector("[data-avclr]").disabled = !map[sym]; bud(box);
    out.textContent = ""; big.textContent = "";
    foot.textContent = "셈에 쓴 가격: " + P.name + " " + usd(P.px) + " (" + P.from + "). " + (fx ? "원화는 " + fx[0] + " 환율 " + fx[1].toLocaleString("en-US") + "원으로 바꾼 값. " : "") + (rt && !rt.none && !rt.bad ? "수수료와 환전 비용은 \"비용까지 넣으면\"에만 넣었고, 최소 수수료·세금·배당은 넣지 않았습니다. 적은" : "수수료·환전 비용·세금·배당은 넣지 않았습니다. 적은") + " 값은 " + (saveOk ? "이 기기에만 저장되며 다른 기기에서는 보이지 않습니다. " : "이 기기에 저장하지 못했습니다(화면을 닫으면 사라짐). ") + "계좌와 이어지지 않으며, 적은 숫자로 셈만 할 뿐 매수·매도 추천이 아닙니다.";
    { const w = typeof window.sphWait === "function" ? window.sphWait(sym) : ""; if (w) add(out, "p", w, "cddw"); }   // 분할 앞 값일 수 있음(splithold.js)
    if (bad.length) { big.textContent = "숫자를 다시 확인해 주세요"; add(out, "p", bad.join("·") + " 칸은 0보다 큰 숫자만 적을 수 있습니다.", "cddw"); return; }
    const R = avcCalc({ avg: v.avg, qty: v.qty, px: P.px, buy: v.buy, add: v.add });
    if (!R && v.avg == null && v.qty == null && v.add > 0) { fresh(out, big, sym, P, v, rt); return; }
    if (!R) { big.textContent = "더 사면 평균 단가가 얼마가 되는지 셈합니다"; add(out, "p", "내 평균 단가와 가진 주식 수를 적으면 지금 손익과 본전까지 필요한 등락이 나옵니다. 아직 안 가진 종목이면 더 살 주식 수만 적으세요. 새로 살 때를 셈합니다."); return; }
    const say = (n, a) => (Math.abs(n) < 0.05 ? a + " 본전" : n > 0 ? a + " 본전까지 " + pct(n) : a + " 본전보다 " + pct(-n / (100 + n) * 100) + " 위");
    const M = R.more, now = add(big, "span", M ? "평균 단가 " + usd(v.avg) + " → " + usd(M.avg) : "지금 손익 " + gain(R.now.pnl) + " (" + pct(R.now.pct) + ")"); now.className = "num" + (M ? "" : " " + tone(R.now.pnl));
    if (M) {
      add(out, "p", usd(M.buy) + "에 " + sh(v.add) + " 더 사면 " + usd(M.spend) + (fx ? "(" + won(M.spend * fx[1]) + ")" : "") + "가 더 들어 모두 " + sh(M.qty) + ", 넣은 돈은 " + usd(R.cost) + "에서 " + usd(M.cost) + "가 됩니다.");
      add(out, "p", say(R.need, "지금은") + ", " + say(M.need, "더 사면") + ".");
    } else { add(out, "p", "넣은 돈 " + usd(R.cost) + (fx ? "(" + won(R.cost * fx[1]) + ")" : "") + " · " + say(R.need, "지금은") + ". 더 살 주식 수를 적으면 새 평균 단가가 나옵니다."); }
    if (v.goal) {
      const b = v.buy > 0 ? v.buy : P.px, N = avcNeed(v.avg, v.qty, b, v.goal);
      if (N && N.why) add(out, "p", "평균 단가 " + usd(v.goal) + "은 " + usd(b) + "에 사서는 만들 수 없습니다. 지금 평균 단가(" + usd(v.avg) + ")와 사는 가격 사이여야 합니다.", "cddw");
      else if (N) { const s = N.n * b; add(out, "p", "평균 단가를 " + usd(v.goal) + "로 만들려면 " + usd(b) + "에 약 " + sh(N.n) + " · " + usd(s) + (fx ? "(" + won(s * fx[1]) + ")" : "") + "가 더 필요합니다.", "cddn"); }
    }
    if (M) {
      const t = add(out, "table"); t.setAttribute("aria-label", "주가가 움직였을 때 손익"); const hr = add(add(t, "thead"), "tr"); ["주가가", "안 살 때", "더 살 때"].forEach(x => { add(hr, "th", x).scope = "col"; });
      const tb = add(t, "tbody"); M.moves.forEach(x => { const tr = add(tb, "tr"), th = add(tr, "th", x.m ? (x.m < 0 ? "\u2212" : "+") + Math.abs(x.m) + "%이면" : "그대로면"); th.scope = "row"; add(th, "small", usd(x.p), "num"); add(tr, "td", gain(x.keep), "num " + tone(x.keep)); add(tr, "td", gain(x.more), "num " + tone(x.more)); });
      add(out, "p", "더 사면 " + (M.avg < v.avg ? "평균 단가는 낮아지지만 " : "") + "주식 수가 " + (M.qty / v.qty).toFixed(1) + "배가 되어, 주가가 1% 움직일 때 손익도 " + usd(P.px * v.qty / 100) + "에서 " + usd(P.px * M.qty / 100) + "로 커집니다.", "cddw");
    }
    if (rt) costs(out, rt, v, P, M);
    if (M) try { shake(out, sym, v.add); } catch (e) { /* 흔들림 묶음만 빠진다 */ }
  }
  // "쓸 돈으로 몇 주?" — 적은 돈을 달러로 바꿔 "더 살 가격"(비우면 지금 가격)으로 나눈다. 비용 넣기를 켰고 비율이 있으면 살 때 비용도 그 돈에서 낸다
  function bud(box) {
    const P = ref(shown), out = box.querySelector(".avbo"), i = box.querySelector("#avcCash"); if (!P || !out || !i) return;
    const won1 = cash.unit === "won", n = avcNum(cash.text), bad = n !== null && !(n > 0), bt = box.querySelector('[data-avc="buy"]'), b = avcNum(bt ? bt.value : ""), F = fee ? rates() : null, c = F && !F.none && !F.bad ? F.c : null;
    out.textContent = ""; i.placeholder = won1 ? "예: 100" : "예: 500"; i.title = won1 ? "만 원 단위 — 100 이면 100만 원" : "달러 단위 — 500 이면 500달러"; i.setAttribute("aria-invalid", String(bad)); box.querySelectorAll("[data-avu]").forEach(x => x.setAttribute("aria-pressed", String(x.dataset.avu === cash.unit)));
    if (n === null) return;
    if (bad) { add(out, "p", "쓸 돈은 0보다 큰 숫자만 적을 수 있습니다.", "cddw"); return; }
    if (b !== null && !(b > 0)) { add(out, "p", "더 살 가격 칸의 숫자를 먼저 확인해 주세요.", "cddw"); return; }
    if (won1 && !fx) { add(out, "p", "저장된 환율을 읽지 못해 원화로는 셈할 수 없습니다. 달러로 바꿔 적어 주세요.", "cddw"); return; }
    const money = won1 ? n * 10000 / fx[1] : n, px = b > 0 ? b : P.px, R = avcBud(money, px, c), back = v => usd(v) + (fx ? "(" + won(v * fx[1]) + ")" : ""), p = add(out, "p"), put = t => p.appendChild(document.createTextNode(t)); if (!R) return;
    put((won1 ? n.toLocaleString("en-US") + "만 원은 약 " + usd(money) + "이고, " : usd(money) + (fx ? "(" + won(money * fx[1]) + ")" : "") + "로 ") + usd(px) + "에 ");
    if (R.whole > 0) { add(p, "b", sh(R.whole), "num"); put("를 살 수 있습니다. 남는 돈은 " + back(R.left) + "입니다."); if (R.frac > R.whole) put(" 소수점까지 사면 " + sh(R.frac) + "입니다."); }
    else { put("1주를 사기에는 돈이 모자랍니다. 모자란 돈은 " + back(R.per - money) + "입니다."); if (R.frac > 0) { put(" 소수점으로 사면 "); add(p, "b", sh(R.frac), "num"); put("입니다."); } }
    const g = add(out, "div", null, "avbg"), had = avcNum((map[shown] || {}).add);
    [R.whole, R.frac].filter((x, k, L) => x > 0 && L.indexOf(x) === k).forEach(x => { const same = had === x, t = add(g, "button", same ? sh(x) + " 넣음" : sh(x) + " 넣기", "wbtn"); t.type = "button"; t.dataset.avput = String(x); t.disabled = same; t.setAttribute("aria-label", "더 살 주식 수에 " + sh(x) + (same ? " 넣음" : " 넣기")); });
    if (!g.childNodes.length) g.remove();
    add(out, "small", (c ? "살 때 수수료와 환전 비용까지 이 돈에서 냅니다(최소 수수료는 뺌). " : fee ? "적어 둔 수수료율이 없거나 잘못되어 비용은 빼지 않았습니다. " : "수수료와 환전 비용은 빼지 않았습니다. ") + (R.frac !== R.whole ? "소수점 거래는 증권사와 종목에 따라 안 될 수 있습니다. " : "") + (won1 ? fx[0] + " 환율 " + fx[1].toLocaleString("en-US") + "원 기준. " : "") + "적은 돈은 모든 종목에서 같이 쓰입니다.");
  }
  // 아직 안 가진 종목(평균 단가와 가진 주식 수가 둘 다 빈칸)에 더 살 주식 수만 적었을 때: 드는 돈 · 비중 · 주가가 움직이면 손익 · 보유 전체의 흔들림
  function fresh(out, big, sym, P, v, rt) {
    const b = v.buy > 0 ? v.buy : P.px, R = avcCalc({ avg: b, qty: v.add, px: P.px }), H = hold(), own = H ? H.rows.reduce((s, x) => s + x.value, 0) : 0, val = P.px * v.add;
    big.textContent = ""; add(big, "span", "새로 사면 " + usd(R.cost) + "가 듭니다", "num");
    add(out, "p", "아직 안 가진 종목으로 보고 " + usd(b) + "에 " + sh(v.add) + " 새로 살 때를 셈했습니다" + (fx ? "(" + won(R.cost * fx[1]) + ")" : "") + "." + (own > 0 ? " 지금 보유 " + usd(own) + "에 더하면 " + sym + " 비중은 " + (val / (own + val) * 100).toFixed(1) + "%가 됩니다." : "") + " 이미 가졌다면 평균 단가와 가진 주식 수를 적어 주세요.");
    const t = add(out, "table"), hr = add(add(t, "thead"), "tr"), tb = add(t, "tbody"); t.setAttribute("aria-label", "새로 산 뒤 주가가 움직였을 때 손익"); ["주가가", "손익"].forEach(x => { add(hr, "th", x).scope = "col"; });
    AVC_MOVES.forEach(m => { const p = P.px * (1 + m / 100), g = (p - b) * v.add, tr = add(tb, "tr"), th = add(tr, "th", m ? (m < 0 ? "\u2212" : "+") + Math.abs(m) + "%이면" : "그대로면"); th.scope = "row"; add(th, "small", usd(p), "num"); add(tr, "td", gain(g), "num " + tone(g)); });
    if (rt) costs(out, rt, { avg: b, qty: v.add }, P, null, "새로 살 때");
    if (H && !H.rows.length) add(out, "p", "다른 종목의 평균 단가와 주식 수를 적어 두면, 이 종목을 새로 살 때 보유 전체의 흔들림이 어떻게 바뀌는지도 나옵니다.");
    try { shake(out, sym, v.add, P.px); } catch (e) { /* 흔들림 묶음만 빠진다 */ }
  }
  // "더 사면 보유 전체의 흔들림은" 묶음 — 더 사기 전·후 보유 금액을 같은 날들의 저장 일봉에 대 본다
  function shake(out, sym, n, px) {
    const H = hold(), keep = H && avcKeep(H.rows, sym, n, px), one0 = px > 0 ? "새로" : "더", had = keep ? keep.filter(x => x.before > 0).length : 0, after = px > 0 ? "살 때" : "더 살 때"; if (!keep) return;   // px 는 아직 안 가진 종목일 때만
    const s = add(out, "div", null, "avsk"), K = slpShake(keep, x => (books[x] || {}).rows); s.id = "avcShake"; add(s, "p", one0 + " 사면 보유 전체의 흔들림은", "avh");
    if (!K || K.short.includes(sym)) { add(s, "p", K ? sym + "의 저장 일봉이 짧아 셈할 수 없습니다." : "견줄 저장 일봉이 모자라 셈할 수 없습니다."); return; }
    const put = (p, t) => p.appendChild(document.createTextNode(t)), bold = (p, t) => add(p, "b", t, "num"), fix = (x, k) => x.toLocaleString("en-US", { minimumFractionDigits: k, maximumFractionDigits: k });
    const sway = x => "\u00b1$" + fix(x, x < 100 ? 2 : 0), whole = x => (Math.round(x) < 0 ? "\u2212" : "") + fix(Math.abs(Math.round(x)), 0) + "%", one = x => fix(x, Math.abs(x) < 10 ? 1 : 0) + "%", rel = (x, t) => "보유의 " + fix(x / t * 100, 1) + "%", ymd = d => d.slice(2).replace(/-/g, "/");
    const N = K.near, up = (K.v / K.v0 - 1) * 100, c = (N.b / N.a - 1) * 100, p = add(s, "p");
    put(p, "보유 " + (had > 1 ? had + "종목의 " : "") + "금액은 "); bold(p, one(up)); put(p, " 늘고, 하루 흔들림은 " + sway(N.a) + "에서 " + sway(N.b) + "로 ");
    if (Math.abs(c) < 0.05) put(p, "거의 그대로입니다."); else { bold(p, one(Math.abs(c))); put(p, c < 0 ? " 줄어듭니다." : " 늘어납니다."); }
    const table = (name, cols) => { const t = add(s, "table"), h = add(add(t, "thead"), "tr"); t.setAttribute("aria-label", name); cols.forEach(k => { add(h, "th", k).scope = "col"; }); return add(t, "tbody"); };
    const line = (tb, name, small, cells) => { const tr = add(tb, "tr"), th = add(tr, "th", name); th.scope = "row"; if (small) add(th, "small", small); cells.forEach(([x, y]) => { const td = add(tr, "td", x, "num"); if (y) add(td, "small", y); }); };
    const a = table(one0 + " 사기 전과 뒤의 하루 흔들림", ["", "안 살 때", after]), two = (x, y) => [[sway(x), rel(x, K.v0)], [sway(y), rel(y, K.v)]];
    line(a, "하루 흔들림", "최근 " + N.n + "거래일", two(N.a, N.b)); if (K.full) line(a, "하루 흔들림", K.full.n + "거래일", two(K.full.a, K.full.b));
    line(a, "가장 나빴던 하루", K.days + "거래일 가운데", [K.worst.a, K.worst.b].map(x => [gain(x.usd), ymd(x.d)]));
    if (K.rows.length > 1) { const b = table("종목별 금액 비중과 흔들림 몫", ["종목", "금액 비중", "흔들림 몫"]); K.rows.forEach(x => line(b, x.sym, x.sym === sym ? one0 + " 사는 종목" : "", [[whole(x.w1) + " → " + whole(x.w2)], [whole(x.s1) + " → " + whole(x.s2)]])); }
    try { mate(s, sym, keep, line, table); } catch (e) { /* 함께 움직인 정도만 빠진다 */ }
    const gone = K.short.concat(H.miss); if (gone.length) add(s, "p", "일봉이 짧거나 가격을 몰라 이 견줌에서 뺀 종목: " + gone.join(", "), "cddw");
    add(s, "p", "더 넣는 돈은 그전까지 현금이라 움직이지 않는다고 봤고, " + one0 + " 산 주식도 지금 가격으로 쟀습니다. 흔들림은 하루 금액 변화의 표준편차라 오른 날과 내린 날이 모두 들어갑니다. " + (K.rows.length > 1 ? "흔들림 몫은 최근 " + N.n + "거래일 기준이며 모두 더하면 100%입니다. " : "") + "똑같은 날들(" + N.to + " 확정 종가까지, 분할 조정, 배당·환율 미반영)에 대 본 지난 기록이고 앞으로도 그렇다는 뜻이 아닙니다.", "avsf");
  }
  // "지금 보유와 얼마나 함께 움직였나" — 흔들림 표와 같은 날들의 상관계수와, 보유가 내린(오른) 날 같은 쪽으로 움직인 횟수
  function mate(s, sym, keep, line, table) {
    const M = typeof HRK === "object" ? avcMate(keep, sym, x => (books[x] || {}).rows, HRK) : null; if (!M || M.near.c == null) return;
    const own = keep.some(x => x.sym === sym && x.before > 0), who = own ? "나머지 보유" : "지금 보유", num = c => (c == null ? "셈 안 됨" : (c < -0.004 ? "\u2212" : "") + Math.abs(c).toFixed(2)), cell = r => [[num(r.near)]].concat(M.full ? [[num(r.full)]] : []);
    add(s, "p", who + "와 얼마나 함께 움직였나", "avh").id = "avcMate";
    const p = add(s, "p"), D = M.down; p.appendChild(document.createTextNode(who + (M.rest > 1 ? " " + M.rest + "종목을 합친 금액이" : "가") + " 내린 날 " + D.n + "번 가운데 "));
    add(p, "b", D.hit + "번", "num"); p.appendChild(document.createTextNode("은 " + sym + "도 내렸고, 오른 날 " + M.up.n + "번 가운데 " + M.up.hit + "번은 함께 올랐습니다(" + M.days + "거래일)." + (Math.min(D.n, M.up.n) < HRK.few ? " 횟수가 적어 표본 부족입니다." : "")));
    const b = table(sym + "와 보유 종목의 상관계수", ["상관계수", "최근 " + M.near.n + "거래일"].concat(M.full ? [M.full.n + "거래일"] : []));
    if (M.rest > 1) line(b, who + " 전체", "지금 금액대로 합침", cell({ near: M.near.c, full: M.full && M.full.c })); M.rows.forEach(r => line(b, r.sym, "", cell(r)));
    add(s, "p", "상관계수는 1에 가까울수록 같은 날 같은 쪽으로, 0에 가까우면 따로, 음수면 반대쪽으로 움직였다는 뜻입니다. 움직인 크기는 담지 않습니다. 기간에 따라 달라지고, 시장이 크게 내릴 때는 따로 움직이던 종목도 함께 내릴 수 있습니다.", "avsf");
  }
  // "비용까지 넣으면" 묶음. 비율은 차트 탭 "비용" 칸에 적은 것만 쓴다(여기서 새로 묻거나 지어내지 않는다). 위쪽 셈은 그대로 둔다
  function costs(out, F, v, P, M, head) {
    add(out, "p", "비용까지 넣으면", "avh");
    if (F.none || F.bad) {
      add(out, "p", F.bad ? "\"사고팔 때 드는 비용\" 칸에 적은 비율을 먼저 확인해 주세요(0~10 사이 숫자)." : "수수료율이 아직 없습니다. 아래쪽 \"사고팔 때 드는 비용\" 칸에 쓰는 증권사의 비율을 한 번 적으면 여기에 쓰입니다.", "cddw");
      if (typeof window.qfGo === "function") { const g = add(out, "button", "수수료 적으러 가기", "wbtn"); g.type = "button"; g.addEventListener("click", () => window.qfGo("chart:사고팔 때 드는 비용")); } return;
    }
    const A = avcFee(v.avg, v.qty, P.px, F.c), Z = M ? avcFee(M.avg, M.qty, P.px, F.c) : null; if (!A || (M && !Z)) return;
    const L = Z ? [A, Z] : [A], t = add(out, "table"), hr = add(add(t, "thead"), "tr"), tb = add(t, "tbody"); t.setAttribute("aria-label", "수수료와 환전 비용까지 넣은 셈");
    (Z ? ["", "안 살 때", "더 살 때"] : ["", head || "지금"]).forEach(x => { add(hr, "th", x).scope = "col"; });
    const row = (head, f, sub) => { const r = add(tb, "tr"), h = add(r, "th", head); h.scope = "row"; if (sub) add(h, "small", sub, "num"); L.forEach(x => { const [s, c] = f(x); add(r, "td", s, "num" + (c ? " " + c : "")); }); }, net = p => x => [gain(x.pnl(p)), tone(x.pnl(p))];
    row("본전 주가", x => [usd(x.be)], "비용까지"); row("본전까지", x => [Math.abs(x.need) < 0.05 ? "본전쯤" : x.need > 0 ? pct(x.need) : "이미 " + Math.abs((P.px / x.be - 1) * 100).toFixed(1) + "% 위"]);
    row("넣은 돈", x => [usd(x.paid)], "살 때 비용까지"); row("드는 비용", x => [usd(x.cost)], "살 때 + 지금 팔 때"); row("손익", net(P.px), "지금 모두 팔면");
    if (Z) AVC_MOVES.filter(m => m).forEach(m => { const p = P.px * (1 + m / 100); row((m < 0 ? "\u2212" : "+") + Math.abs(m) + "%이면", net(p), usd(p)); });
    const r2 = n => +n.toFixed(4) + "%"; add(out, "p", "살 때 수수료 " + r2(F.c.b) + " · 팔 때 수수료 " + r2(F.c.f) + " · 환전 " + r2(F.c.s) + "로 셈했습니다." + (F.blank.length ? " " + F.blank.join(" · ") + " 칸이 비어 0%로 놓았습니다." : ""));
    add(out, "p", "살 때와 팔 때 모두 환전하고 환율은 그대로라고 놓았습니다. 달러로 그대로 두면 환전 비용은 들지 않습니다. 평균 단가에 수수료가 이미 들어 있으면 살 때 수수료가 겹쳐 빠집니다. 본전 주가는 앞으로의 가격을 말하는 것이 아닙니다.");
  }
  window.paintChartAvc = paint;
  // buyplan.js("여러 번 나눠 산다면")가 읽는 길: 처음 가격 · 쓸 돈(달러) · 가진 것. bad = 숫자를 못 읽은 칸 이름들, noFx = 원화로 적었는데 환율이 없음, cost = 비용 넣기를 켰을 때 slpRates 의 값(껐으면 null), canCost = 비율을 읽을 길이 있음. 읽기만 한다
  window.avcPlanIn = () => {
    const P = shown ? ref(shown) : null; if (!P) return null; const o = map[shown] || {}, v = { avg: avcNum(o.avg), qty: avcNum(o.qty), buy: avcNum(o.buy) }, n = avcNum(cash.text), w = cash.unit === "won";
    const bad = Object.keys(v).filter(k => Number.isNaN(v[k])).map(k => NAME[k]).concat(Number.isNaN(n) ? ["쓸 돈"] : []).join("·");
    return { sym: shown, px: v.buy > 0 ? v.buy : P.px, avg: v.avg, qty: v.qty, cost: fee ? rates() : null, canCost: typeof window.slpRates === "function", usd: n > 0 ? (w ? (fx ? n * 10000 / fx[1] : null) : n) : null, bad, noFx: w && n > 0 && !fx, won: w && fx ? fx[0] + " 환율 " + fx[1].toLocaleString("en-US") + "원" : "" };
  };
  // 관심종목 탭 "내 보유 한눈에"(holdsum.js)가 같은 값을 읽고 쓰는 길. avcMap 은 읽기 전용으로 쓸 것
  window.avcMap = () => map; window.avcSaved = () => saveOk;
  window.avcSet = (sym, k, text) => {
    if (!/^[A-Z][A-Z0-9.\-]{0,9}$/.test(sym) || !AVC_F.includes(k)) return;
    const o = map[sym] || {}, t = String(text).slice(0, 20); if (t.trim()) o[k] = t; else delete o[k];
    if (Object.keys(o).length) map[sym] = o; else delete map[sym]; save();
    const box = document.getElementById("chartAvc"); if (box && shown === sym && !box.hidden) { const i = box.querySelector('[data-avc="' + k + '"]'); if (i) i.value = o[k] || ""; results(box); }
  };
  if (typeof window.paintChartMon === "function") { const prev = window.paintChartMon; window.paintChartMon = function () { try { prev(); } finally { try { paint(); } catch (e) { /* 이 칸이 실패해도 차트는 그대로 */ } } }; }
  const again = () => { const box = document.getElementById("chartAvc"); if (box && shown && !box.hidden) { try { results(box); } catch (e) {} } };
  // 원달러 환율은 krwview.js 가 이미 받는 저장본(data/usdkrw.json)의 마지막 날을 같이 쓴다. 없으면 원화만 빠진다
  if (typeof window.krwFxFile === "function") window.krwFxFile().then(j => { const L = window.krwFxRows(j), x = L[L.length - 1]; if (x && x[1] > 0) { fx = x; again(); } }).catch(() => {});
  setInterval(() => { if (document.hidden || typeof currentTab === "undefined" || currentTab !== "chart" || !shown) return; const P = ref(shown); if (P && key !== keyOf(P)) again(); }, 3000);
  // 같은 탭 아래쪽 "비용" 칸에서 비율을 고치거나 지우면 바로 따라간다(그 칸이 먼저 저장한 뒤에 읽도록 document 에서 듣는다)
  document.addEventListener("input", e => { if (fee && e.target.dataset && e.target.dataset.tcf) again(); });
  document.addEventListener("click", e => { if (fee && e.target.closest && e.target.closest("[data-tcfclr]")) again(); });
})();
