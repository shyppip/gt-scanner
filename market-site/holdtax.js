// holdtax.js — 관심종목 탭 "내 보유를 지금 판다면 세금은" 카드 (2026-12-22 개발 작업).
// 2026-12-28 21:56 개발 작업: "올해 이미 확정한 …" 칸 안내 글(placeholder)이 390px 에서 잘려 "없으면 비움"을 칸 이름으로 옮기고 안내 글은 "예: -50 (손실)"로(원래 글은 title).
// 적어 둔 보유(평균 단가·주식 수)를 지금 가격에 모두 팔았다고 놓고 한국의 해외주식 양도소득세를 어림한다: (올해 이미 확정한 손익 + 이번 차익 − 연 250만 원) × 22%.
// 차익은 원화로 셈한다(판 값 × 지금 환율 − 산 값 × 살 때 환율). 살 때 환율을 안 적으면 지금 환율로 대신하고 그렇게 적는다.
// 셈만 한다 — 팔라거나 공제를 채우라는 말, 절세 방법 추천은 만들지 않는다(고정 규칙 1-6). 세무 자문이 아니다. 커넥터는 부르지 않는다. 글자는 textContent 로만.
// 세율·공제는 data/tax_kr.json, 보유 값은 holdsum.js 의 hsmGet 만 쓴다. 적은 값은 이 기기(localStorage "hold-tax-v1")에만 남는다. holddiv.js 다음, status.js 앞에 불러온다. htxNum·htxCalc 는 node 로 테스트할 수 있다.
// 2026-12-24: "수수료 · 환전 비용까지 빼 보기"(고른 값 "hold-tax-fee"). 셈은 holdsell.js 의 slpCost, 비율은 window.slpRates(차트 탭 "비용" 칸에 적은 것)를 부를 때 읽는다 — 그 파일은 이 파일보다 뒤에 불러온다. 종목마다 본전 주가는 htxEven.
// 2026-12-24 19:1x: 해가 바뀌면 "올해 이미 확정한 손익"을 버리지 않고 "hold-tax-prev"({연도: "만 원 글자"}, 최근 HTX_OLD_MAX 개 해)로 옮긴다. 다음 해 5월에 신고할 때 다시 보는 값이다. 화면을 켜 둔 채 해가 바뀌어도 rollNow 가 옮긴다. 백업 글(mybackup.js taxDone)이 같은 모양을 쓴다.
// 2026-12-24 19:3x: "판 기록"의 지난해 합계를 이 카드의 그 해 칸에 단추로 넣는다. 합계는 selllog.js 의 window.slgYear(연도)를 그릴 때 읽고, 넣기 · 되돌리기는 window.htxOldPut · htxOldUndo 한 곳에서만 한다(판 기록 카드의 단추도 같은 것을 쓴다). 스스로 바꾸지 않는다.
// 2026-12-24 21:3x: 렌즈 탭 ⑰ 세후로 보기의 "해외주식 실현 차익"(원)과 이 카드의 확정 손익(만 원)이 다르면 알린다. 견줌은 htxMatch, 렌즈 값은 lens2.js 의 l2GainOf 로 읽기만 하고, 단추는 이 카드의 칸만 바꾼다.
// 적은 글자 → 수, 비었으면 null, 못 읽거나 범위 밖이면 NaN. 손익 칸만 음수를 받는다
function htxNum(t, min, max) {
  const s = String(t == null ? "" : t).replace(/[,\s]/g, "").replace(/^[\u2212\u2013]/, "-"); if (!s) return null;
  return /^[+-]?(\d+\.?\d*|\.\d+)$/.test(s) && +s >= min && +s <= max ? +s : NaN;
}
// hold = hsmCalc 의 rows([{sym, value, cost}] 달러), done = 올해 이미 확정한 손익(원), fx = 지금 환율, buyFx = 살 때 환율(없으면 null), T = {rate, free}
// add = 팔아서 늘어나는 세금(손실이면 음수 — 이미 확정한 이익과 합쳐져 줄어든다)
function htxCalc(hold, done, fx, buyFx, T) {
  if (!hold.length || !(fx > 0) || !(T.rate > 0) || !(T.free >= 0)) return null;
  const tax = g => Math.max(0, g - T.free) * T.rate, base = tax(done), b = buyFx > 0 ? buyFx : fx;
  const one = (value, cost) => { const got = value * fx, gain = got - cost * b, all = tax(done + gain); return { got, gain, add: all - base, all, net: got - (all - base) }; };
  const sum = k => hold.reduce((s, x) => s + x[k], 0), R = one(sum("value"), sum("cost"));
  return Object.assign(R, { done, base, over: Math.max(0, done + R.gain - T.free), left: Math.min(T.free, Math.max(0, T.free - done)), rows: hold.map(x => Object.assign({ sym: x.sym }, one(x.value, x.cost))) });
}
// 살 때·팔 때 수수료와 환전 비용을 빼고 원화로 본전이 되는 주가(달러, 세금은 넣지 않음). avg = 평단(달러), c = {b, f, s} 비율(%)
function htxEven(avg, fx, buyFx, c) {
  if (!(avg > 0) || !(fx > 0) || ![c.b, c.f, c.s].every(v => typeof v === "number" && v >= 0 && v < 100)) return null;
  return avg * (buyFx > 0 ? buyFx : fx) * (1 + c.b / 100) * (1 + c.s / 100) / (fx * (1 - c.f / 100) * (1 - c.s / 100));
}
const HTX_PREV = "hold-tax-prev", HTX_OLD_MAX = 3;
// 아무 모양의 값 → {연도: "만 원 글자"} 읽을 수 있는 해만, 최근 HTX_OLD_MAX 개 해
function htxOld(x) {
  const o = x && typeof x === "object" && !Array.isArray(x) ? x : {}, r = {};
  Object.keys(o).filter(y => /^20\d{2}$/.test(y)).sort().forEach(y => { const t = typeof o[y] === "string" ? o[y].trim().slice(0, 14) : "", n = htxNum(t, -1e7, 1e7); if (n != null && !Number.isNaN(n)) r[y] = t; });
  Object.keys(r).slice(0, -HTX_OLD_MAX).forEach(y => { delete r[y]; }); return r;
}
// 저장된 {year, done, fx} 의 해가 now 와 다르면 done 을 그 해 값으로 옮긴다 → {v: {year, done, fx}, prev, moved: 옮긴 해 또는 0}
function htxRoll(j, prev, now) {
  const o = j && typeof j === "object" ? j : {}, done = typeof o.done === "string" ? o.done.slice(0, 14) : "", fx = typeof o.fx === "string" ? o.fx.slice(0, 12) : "", P = htxOld(prev);
  if (o.year === now) return { v: { year: now, done, fx }, prev: P, moved: 0 };
  const Q = Number.isInteger(o.year) ? htxOld(Object.assign({}, P, { [o.year]: done })) : P, ok = Number.isInteger(o.year) && !!done.trim() && Q[o.year] === done.trim();
  return { v: { year: now, done: "", fx }, prev: ok ? Q : P, moved: ok ? o.year : 0 };
}
// 그 해에 확정한 손익(만 원 글자)의 어림 세금(원). 못 읽으면 null
function htxOldTax(t, T) { const n = htxNum(t, -1e7, 1e7); return n == null || Number.isNaN(n) || !(T && T.rate > 0) || !(T.free >= 0) ? null : { won: n * 10000, tax: Math.max(0, n * 10000 - T.free) * T.rate }; }
// y 년 몫을 언제 신고하는지(다음 해 5월). ny·nm = 지금 한국 연·월
function htxDue(y, ny, nm) { return ny < y + 1 ? y + 1 + "년 5월에 신고합니다." : ny > y + 1 ? "신고 기간은 " + (y + 1) + "년 5월이었습니다." : nm < 5 ? "올해 5월에 신고합니다." : nm === 5 ? "이번 달이 신고하는 달입니다." : "신고 기간은 올해 5월이었습니다."; }
// 원 → 지난해 칸에 적을 "만 원 글자"(원 단위까지). 셈할 수 없거나 범위 밖이면 ""
function htxMan(won) { if (typeof won !== "number" || !isFinite(won)) return ""; const n = Math.round(won) / 10000; return Math.abs(n) <= 1e7 ? String(+n.toFixed(4)) : ""; }
// y 년 값을 이 카드에 둘 수 있나: 지난해부터 HTX_OLD_MAX 개 해. prev 에 그보다 새 값이 꽉 차 있어도 안 된다
function htxCanOld(y, now, prev) { y = +y; return Number.isInteger(y) && y < now && y >= now - HTX_OLD_MAX && htxOld(Object.assign({}, prev, { [y]: "1" }))[y] === "1"; }
// 같은 것을 두 곳에 적은 값 견주기. card = 이 카드, lens = 렌즈 ⑰(둘 다 원, 비었으면 null) → null 견줄 것이 없음 | {kind "same" | "diff" | "card"(카드에만) | "lens"(렌즈에만), gap 차이(원), cardTax, lensTax 어림 세금}
// 이 카드는 만 원 단위라 1만 원보다 작은 차이는 반올림으로 보고 같다고 한다. 둘 다 비었거나 0이면 견줄 것이 없다
function htxMatch(card, lens, T) {
  const ok = n => typeof n === "number" && isFinite(n), a = ok(card) ? card : null, b = ok(lens) ? lens : null, tax = n => n == null || !T || !(T.rate > 0) || !(T.free >= 0) ? null : Math.max(0, n - T.free) * T.rate;
  if (!a && !b) return null;
  return { kind: a == null ? "lens" : b == null ? "card" : Math.abs(a - b) < 10000 ? "same" : "diff", gap: Math.abs((a || 0) - (b || 0)), cardTax: tax(a), lensTax: tax(b) };
}
if (typeof module !== "undefined") module.exports = { htxMatch, htxNum, htxCalc, htxEven, htxOld, htxRoll, htxOldTax, htxDue, htxMan, htxCanOld };

if (typeof document !== "undefined" && typeof window !== "undefined") (function () {
  const form = document.getElementById("watchForm"); if (!form || typeof books === "undefined" || typeof window.hsmGet !== "function") return;
  const KEY = "watch-tax-open", VAL = "hold-tax-v1", FEE = "hold-tax-fee", B = "#htx", year = () => new Date(Date.now() + 9 * 3600000).getUTCFullYear();   // 한국 날짜의 해
  let open = window.innerWidth >= 820, painted = "", state = "idle", cfg = null, fx = null, fxBad = false, saveOk = true, fee = false, v = { done: "", fx: "" };
  try { fee = localStorage.getItem(FEE) === "1"; } catch (e) { /* 처음 값(빼지 않음) */ }
  try { const o = localStorage.getItem(KEY); if (o != null) open = o === "1"; } catch (e) { /* 기억 못 해도 동작 */ }
  // 확정한 손익은 해가 바뀌면 다시 0부터다. 적은 해가 다르면 버리지 않고 그 해 값으로 옮긴다
  const read = k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }, month = () => new Date(Date.now() + 9 * 3600000).getUTCMonth() + 1;
  let yr = year(), old = {}, oldOk = true, oldBad = {}, shownY = [];
  let oldBack = {};   // 단추로 넣기 전 값 {연도: {was, put}}. 화면을 닫으면 잊는다
  const save = () => { try { localStorage.setItem(VAL, JSON.stringify({ year: yr, done: v.done, fx: v.fx })); saveOk = true; } catch (e) { saveOk = false; } };
  const saveOld = () => { try { if (Object.keys(old).length) localStorage.setItem(HTX_PREV, JSON.stringify(old)); else localStorage.removeItem(HTX_PREV); oldOk = true; } catch (e) { oldOk = false; } };
  // 옮긴 값을 먼저 적고, 적힌 것을 확인한 뒤에만 "올해" 칸을 비워 적는다(중간에 막혀도 잃지 않게)
  const roll = j => { const r = htxRoll(j, old, yr); old = r.prev; v.done = r.v.done; v.fx = r.v.fx; if (r.moved) { saveOld(); if (oldOk && (read(HTX_PREV) || {})[r.moved] === old[r.moved]) save(); } };
  old = htxOld(read(HTX_PREV)); roll(read(VAL));
  // 화면을 켜 둔 채 해가 바뀐 경우
  const rollNow = () => { const y = year(); if (y === yr) return; const was = { year: yr, done: v.done, fx: v.fx }; yr = y; roll(was); iDone.value = v.done; };
  const st = document.createElement("style");
  st.textContent = B + "{background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:6px 14px 12px;display:flex;flex-direction:column;gap:8px}" + B + "[hidden]," + B + " [hidden]{display:none!important}"
    + B + " .hxh{display:flex;align-items:center;justify-content:space-between;gap:10px;min-height:40px;width:100%;padding:0;text-align:left;font-size:15px;font-weight:600}" + B + " .hxh i{flex:0 0 auto;font-style:normal;font-size:12px;font-weight:400;color:var(--soft);border:1px solid var(--line);border-radius:999px;padding:4px 11px}"
    + B + " .hxout{display:flex;flex-direction:column;gap:8px}" + B + " p{margin:0;font-size:13px;color:var(--soft);overflow-wrap:anywhere}" + B + " p b{font-weight:600;color:var(--ink)}" + B + " .hxw{color:var(--ma5)}" + B + " .hxf{font-size:11.5px;color:var(--muted)}" + B + " h3{margin:4px 0 0;font-size:13px;font-weight:600}"
    + B + " .hxin{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}" + B + " .hxin label{display:flex;flex-direction:column;justify-content:flex-end;gap:4px;font-size:12px;color:var(--soft);min-width:0}"
    + B + " input{font:inherit;font-size:16px;color:var(--ink);background:var(--bg);border:1px solid var(--line);border-radius:10px;padding:8px 10px;min-height:44px;width:100%;min-width:0}" + B + " input::placeholder{color:var(--muted)}" + B + " input:focus-visible{outline:2px solid var(--ma20);outline-offset:1px}" + B + " input[aria-invalid=true]{border-color:var(--ma5)}"
    + B + " dl," + B + " ul{list-style:none;margin:0;padding:0;border-top:1px solid var(--line)}" + B + " dl div," + B + " li{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:1px 12px;align-items:baseline;padding:8px 0;border-bottom:1px solid var(--line);font-size:13.5px}" + B + " dt{color:var(--soft)}" + B + " dd{margin:0;text-align:right}" + B + " .hxt dt," + B + " .hxt dd," + B + " li b{font-weight:600;color:var(--ink)}" + B + " li small{font-size:11.5px;color:var(--muted);overflow-wrap:anywhere}" + B + " li .hxr{text-align:right}" + B + " li .hxc{grid-column:1/-1;color:var(--soft)}" + B + " li .hxc b.up," + B + " .hxt dd.up{color:var(--up)}" + B + " li .hxc b.down," + B + " .hxt dd.down{color:var(--down)}" + B + " .hxfee{display:flex;align-items:center;gap:10px;min-height:44px;font-size:13px;color:var(--ink)}" + B + " .hxfee input{flex:0 0 auto;width:20px;height:20px;min-height:0;padding:0;accent-color:var(--ma20)}" + B + " .wbtn{align-self:flex-start}" + B + " .hxold{display:flex;flex-direction:column;gap:8px;border-top:1px solid var(--line);padding-top:8px}" + B + " .hxold label{display:flex;flex-direction:column;gap:4px;font-size:12px;color:var(--soft)}" + B + " .hxlog{display:flex;flex-direction:column;gap:8px}" + B + " .hxlog:empty{display:none}" + B + " p b.up{color:var(--up)}" + B + " p b.down{color:var(--down)}";
  document.head.appendChild(st);
  const el = (to, tag, cls, text) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; to.appendChild(x); return x; };
  const won = n => (Math.round(n) < 0 ? "\u2212" : "") + Math.abs(Math.round(n)).toLocaleString("en-US") + "원", gain = n => (Math.round(n) > 0 ? "+" : "") + won(n), tone = n => (Math.round(n) > 0 ? "up" : Math.round(n) < 0 ? "down" : "");
  const box = document.createElement("section"); box.id = "htx"; box.setAttribute("aria-label", "내 보유를 지금 판다면 세금은"); box.hidden = true; form.before(box);
  const head = el(box, "button", "hxh", "지금 모두 판다면 세금은"), arrow = el(head, "i"), top = el(box, "div", "hxout"), inp = el(box, "div", "hxin"), feeL = el(box, "label", "hxfee"), feeI = el(feeL, "input"), out = el(box, "div", "hxout"), oldB = el(box, "div", "hxold"); head.type = "button"; top.setAttribute("aria-live", "polite");
  const field = (k, label, ph) => { const l = el(inp, "label", "", label), i = el(l, "input"); i.type = "text"; i.inputMode = k === "fx" ? "decimal" : "text"; i.autocomplete = "off"; i.maxLength = k === "fx" ? 12 : 14; i.placeholder = ph; if (k === "done") i.title = "없으면 비움, 손실은 -50 처럼 앞에 -"; i.dataset.htx = k; i.value = v[k]; return i; };
  const iDone = field("done", "올해 이미 확정한 해외주식 손익 (만 원, 없으면 비움)", "예: -50 (손실)"), iFx = field("fx", "살 때 평균 환율 (원, 모르면 비움)", ""), lenB = document.createElement("div"); lenB.className = "hxlog"; lenB.id = "htxLens"; inp.after(lenB);
  let lenBack = null;   // 렌즈 값을 넣기 전 "올해" 칸 {was, put}. 화면을 닫으면 잊는다
  feeI.type = "checkbox"; feeI.id = "htxFee"; feeI.checked = fee; el(feeL, "span", "", "수수료 · 환전 비용까지 빼 보기");
  feeI.addEventListener("change", () => { fee = feeI.checked; try { localStorage.setItem(FEE, fee ? "1" : "0"); } catch (e) { /* 기억만 못 함 */ } safe(); });
  const canFee = () => typeof window.slpRates === "function" && typeof slpCost === "function";
  async function load() {
    state = "loading";
    try { const r = await fetch("data/tax_kr.json", { cache: "no-store" }); if (!r.ok) throw new Error(String(r.status)); const j = await r.json(), rate = j && j.rates && j.rates.overseas_gain, free = j && j.thresholds && j.thresholds.overseas_gain_deduction; if (!(rate > 0 && rate < 1) || !(free >= 0)) throw new Error("모양"); cfg = { rate, free, src: j.overseas_gain_check || "" }; state = "ok"; } catch (e) { state = "failed"; }
    safe();
  }
  // 판 기록(selllog.js)의 지난해들 합계 {연도: {won, n, noFx, fee}}. 원화로 셈할 수 있는 기록이 있는 해만
  function fromLog() {
    const r = {}, ny = year(); if (typeof window.slgYear !== "function") return r;
    for (let y = ny - 1; y >= ny - HTX_OLD_MAX; y--) { let s = null; try { s = window.slgYear(y); } catch (e) { /* 판 기록이 실패해도 이 카드는 그대로 */ } if (s && s.n > s.noFx && htxMan(s.won) && htxCanOld(y, ny, old)) r[y] = s; }
    return r;
  }
  // 렌즈 탭 ⑰ 에 적힌 y 년 실현 차익(원) 또는 null. 읽기만 한다
  function lensAt(y) { try { return typeof l2GainOf === "function" ? l2GainOf(read("l2-tax"), read("l2-tax-prev"), y, year()) : null; } catch (e) { return null; } }
  const lensAll = () => { const ny = year(), r = {}; for (let y = ny; y >= ny - HTX_OLD_MAX; y--) { const n = lensAt(y); if (n != null) r[y] = n; } return r; };
  // y 년 칸과 렌즈 값이 다르면 h 에 적고 단추를 둔다. cur = 지금 칸(원 또는 null), back = 되돌릴 글자 또는 null
  function lensLine(h, y, cur, bad, back) {
    const n = lensAt(y), M = bad ? null : htxMatch(cur, n, cfg); if (M && (M.kind === "diff" || M.kind === "lens")) {
      const p = el(h, "p", "", "렌즈 탭 \"세후로 보기\"에는 " + y + "년 실현 차익이 "); el(p, "b", "num " + tone(n), gain(n)); p.appendChild(document.createTextNode("으로 적혀 있습니다" + (M.kind === "lens" ? "." : ". 이 칸과 " + won(M.gap) + " 다릅니다.")));
      if (M.kind === "diff") el(h, "p", "", (Math.round(M.cardTax) === Math.round(M.lensTax) ? "어느 쪽이든 그 해 손익의 어림 세금은 " + won(M.cardTax) + "으로 같습니다." : "그 해 손익의 어림 세금도 이 칸은 " + won(M.cardTax) + ", 렌즈 값은 " + won(M.lensTax) + "으로 갈립니다.") + " 어느 쪽이 맞는지는 \"판 기록\" 합계나 증권사 내역으로 확인해 주세요.");
      if (htxMan(n)) { const b = el(h, "button", "wbtn", M.kind === "lens" ? "렌즈 값 넣기" : "렌즈 값으로 바꾸기"); b.type = "button"; b.dataset.htxlen = y; }
    }
    if (back != null) { const b = el(h, "button", "wbtn", "넣기 전으로 되돌리기" + (back ? " (" + back + "만 원)" : " (빈칸)")); b.type = "button"; b.dataset.htxlenback = y; }
  }
  function paint() {
    rollNow();
    const H = window.hsmGet(), none = !!H && !H.rows.length; if (!H || (none && !Object.keys(old).length)) { box.hidden = true; painted = ""; return; }   // 다 팔아 보유가 없어도 지난해 값은 신고할 때 봐야 하므로 보인다
    box.hidden = false; if (state === "idle") load();
    const F = fee && canFee() ? window.slpRates() : null, key = JSON.stringify([F, canFee(), open, state, fx, fxBad, v, saveOk, old, oldOk, oldBad, oldBack, lenBack, lensAll(), fromLog(), year(), month(), H.miss, H.rows.map(x => [x.sym, x.qty, x.cost, x.px, Math.round(x.value * 100)])]); if (key === painted) return; painted = key;
    head.setAttribute("aria-expanded", String(open)); arrow.textContent = open ? "접기" : "펼치기"; top.textContent = ""; out.textContent = "";
    const d = htxNum(v.done, -1e7, 1e7), b = htxNum(v.fx, 500, 5000); iDone.setAttribute("aria-invalid", String(Number.isNaN(d))); iFx.setAttribute("aria-invalid", String(Number.isNaN(b)));
    inp.hidden = !open || state !== "ok" || !fx; feeL.hidden = inp.hidden || !canFee();
    lenB.textContent = ""; if (!inp.hidden && !none) lensLine(lenB, year(), d == null ? null : d * 10000, Number.isNaN(d), lenBack && v.done === lenBack.put ? lenBack.was : null);
    paintOld(); if (none) { inp.hidden = feeL.hidden = true; el(top, "p", "", "지금 적어 둔 보유가 없어 이번에 팔 때의 세금은 셈하지 않습니다. 지난해에 적은 값만 보입니다."); lastYear(); return; }
    if (state === "failed") { el(top, "p", "hxw", "세율 자료(data/tax_kr.json)를 읽지 못했습니다. 화면을 다시 열어 주세요."); return; }
    if (fxBad) { el(top, "p", "hxw", "환율 자료(data/usdkrw.json)를 읽지 못해 원화로 셈할 수 없습니다. 화면을 다시 열어 주세요."); return; }
    if (state !== "ok" || !fx) { el(top, "p", "", "세율과 환율을 불러오는 중…"); return; }
    if (Number.isNaN(d) || Number.isNaN(b)) { el(top, "p", "hxw", "숫자를 다시 확인해 주세요. " + (Number.isNaN(d) ? "확정한 손익은 만 원 단위 숫자(손실은 앞에 -). " : "") + (Number.isNaN(b) ? "환율은 500~5,000 사이 숫자." : "")); return; }
    const R = htxCalc(H.rows, (d || 0) * 10000, fx[1], b, cfg), p = el(top, "p"), bold = (q, t, c) => el(q, "b", "num " + (c || ""), t), say = (q, t) => q.appendChild(document.createTextNode(t));
    if (!R) { el(top, "p", "hxw", "셈할 수 없습니다."); return; }
    const free = (cfg.free / 10000).toLocaleString("en-US") + "만 원", rate = Math.round(cfg.rate * 1000) / 10 + "%";
    say(p, "원화 차익 "); bold(p, gain(R.gain), tone(R.gain));
    if (Math.round(R.add) > 0) { say(p, " → 세금 약 "); bold(p, won(R.add)); say(p, R.base ? "이 늘어납니다." : "."); }
    else if (Math.round(R.add) < 0) { say(p, " → 이미 확정한 이익과 합쳐져 세금이 약 "); bold(p, won(-R.add)); say(p, " 줄어듭니다."); }
    else say(p, Math.round(R.gain) <= 0 ? " → 차익이 없어 늘어나는 세금이 없습니다." : " → 연 " + free + " 공제 안이라 늘어나는 세금이 없습니다.");
    lastYear(); if (!open) { const M = htxMatch(d == null ? null : d * 10000, lensAt(year()), cfg); if (M && M.kind === "diff") el(top, "p", "", "올해 확정 손익이 렌즈 탭 \"세후로 보기\"에 적은 값과 " + won(M.gap) + " 다릅니다. 펼치면 맞출 수 있습니다."); return; }
    if (month() === 12 && d != null) el(out, "p", "", "해가 바뀌면 위 확정 손익은 " + year() + "년 값으로 옮겨 이 카드에 남깁니다(내년 5월 신고 때 보도록).");
    const L = el(out, "dl"), row = (k, t, c, cl) => { const x = el(L, "div", cl || ""); el(x, "dt", "", k); el(x, "dd", "num " + (c || ""), t); };
    if (R.done) row(year() + "년에 이미 확정한 손익", gain(R.done), tone(R.done));
    row("이번에 모두 팔면 생기는 차익", gain(R.gain), tone(R.gain)); row("1년 기본공제", won(-cfg.free)); row("세금을 매기는 금액", won(R.over));
    row("올해 세금 합 (" + rate + ")", won(R.all)); if (R.base) row("그중 이미 확정한 손익 몫", won(R.base));
    row("판 돈에서 늘어난 세금을 뺀 금액", "약 " + won(R.net), "", "hxt");
    el(out, "p", "", "판 돈은 약 " + won(R.got) + "입니다. " + (R.done >= cfg.free ? "올해 공제 " + free + "은 이미 확정한 이익으로 다 썼습니다." : "이미 확정한 손익만 놓고 보면 올해 공제는 " + won(R.left) + " 남아 있습니다."));
    const cost = F && !F.none && !F.bad ? h => slpCost({ got: h.got, gain: h.gain, rows: h.rows }, F.c, R.done, fx[1], b, cfg) : null;
    if (F) costs(F, cost && cost({ got: R.got, gain: R.gain, rows: H.rows }), R);
    if (R.rows.length > 1) {
      el(out, "h3", "", "그 종목 하나만 판다면"); const u = el(out, "ul");
      R.rows.forEach(x => { const li = el(u, "li"), a = Math.round(x.add); el(li, "b", "", x.sym); el(li, "span", "num hxr " + tone(x.gain), gain(x.gain)); el(li, "small", "", "판 돈 약 " + won(x.got)); el(li, "small", "num hxr", a > 0 ? "세금 " + won(a) : a < 0 ? "세금 " + won(-a) + " 줄어듦" : "늘어나는 세금 없음");
        const C = cost && cost({ got: x.got, gain: x.gain, rows: [H.rows.find(y => y.sym === x.sym)] }); if (C) { const s = el(li, "small", "hxc", "비용 · 세금까지 빼면 손에 약 " + won(C.hand) + ", 손익 "); el(s, "b", "num " + tone(C.real), gain(C.real)); } });
      el(out, "p", "", "공제는 1년에 한 번, 모든 종목을 합쳐서 빼므로 종목별 세금을 더해도 위 합계와 다릅니다.");
    }
    if (b == null) el(out, "p", "hxw", "살 때 환율을 적지 않아 지금 환율(" + fx[1].toLocaleString("en-US") + "원)로 셈했습니다. 실제 세금은 살 때와 팔 때 환율을 따로 쓰므로 달라집니다.");
    if (H.miss.length) el(out, "p", "hxw", "가격을 몰라 뺀 종목: " + H.miss.join(", "));
    el(out, "p", "", "어느 해 세금인지는 주문한 날이 아니라 결제되는 날로 정해져, 12월 말에 팔면 다음 해로 넘어갈 수 있습니다." + (typeof window.stlLine === "function" && window.stlLine() || " 마지막 날은 증권사에 확인해 주세요."));
    el(out, "p", "hxf", "어림값이며 세무 자문이 아닙니다. 신고는 다음 해 5월에 합니다. " + (cost ? "수수료와 환전 비용은 \"비용까지 빼면\"과 종목별 \"비용 · 세금까지 빼면\"에만 넣었고, 최소 수수료와 매도 때 미국 쪽에 내는 작은 비용은 넣지 않았습니다. " : "수수료, ") + "국내주식 손익과의 합산, 종목마다 다른 환율은 넣지 않았고, 실제 산 값은 증권사 계산 방식에 따라 다를 수 있습니다. "
      + "환율: " + fx[0] + " " + fx[1].toLocaleString("en-US") + "원. " + (cfg.src ? "세율·공제: " + cfg.src + ". " : "") + "가격은 위 \"내 보유 한눈에\"와 같습니다. 적은 값은 " + (saveOk ? "이 기기에만 저장됩니다. " : "저장하지 못했습니다(화면을 닫으면 사라짐). ") + "매수·매도 추천이 아닙니다.");
  }
  // 접혀 있어도 보이는 한 줄: 지난해 몫의 세금이 있고 아직 신고할 달이 지나지 않았을 때만
  function lastYear() {
    const y = year() - 1, r = state === "ok" && old[y] != null ? htxOldTax(old[y], cfg) : null; if (!r || !(Math.round(r.tax) > 0) || month() > 5) return;
    const p = el(top, "p", "", y + "년에 확정한 손익의 세금은 약 "); el(p, "b", "num", won(r.tax)); p.appendChild(document.createTextNode("입니다. " + htxDue(y, year(), month())));
  }
  // 지난해들에 확정한 손익: 해마다 고칠 수 있는 칸 + 어림 세금. 적는 중에 칸이 사라지지 않게 한 번 보인 해는 화면을 닫을 때까지 둔다
  function paintOld() {
    const ny = year(), nm = month(), want = [...new Set(shownY.concat(Object.keys(old).map(Number), Object.keys(fromLog()).map(Number), Object.keys(lensAll()).map(Number).filter(y => y < ny && lensAt(y) && htxCanOld(y, ny, old)), nm <= 5 ? [ny - 1] : []))].filter(y => y !== ny).sort((a, b) => b - a);
    oldB.hidden = !open || state !== "ok" || !want.length; if (oldB.hidden) return; const LG = fromLog();
    if (!oldB.firstChild || want.join() !== shownY.join()) {
      shownY = want; oldB.textContent = ""; el(oldB, "h3", "", "지난해 확정 손익");
      want.forEach(y => { const l = el(oldB, "label", "", y + "년에 확정한 해외주식 손익 (만 원, 없으면 비움)"), i = el(l, "input"); i.type = "text"; i.inputMode = "text"; i.autocomplete = "off"; i.maxLength = 14; i.placeholder = "예: -50 (손실)"; i.title = "없으면 비움, 손실은 -50 처럼 앞에 -"; i.dataset.htxy = y; i.value = old[y] || ""; el(oldB, "p").dataset.htxr = y; el(oldB, "div", "hxlog").dataset.htxl = y; });
      el(oldB, "p", "hxf").dataset.htxn = "1";
    }
    want.forEach(y => {
      const q = oldB.querySelector('[data-htxr="' + y + '"]'), i = oldB.querySelector('[data-htxy="' + y + '"]'), r = htxOldTax(old[y], cfg); q.textContent = ""; q.className = oldBad[y] ? "hxw" : ""; i.setAttribute("aria-invalid", String(!!oldBad[y]));
      logLine(oldB.querySelector('[data-htxl="' + y + '"]'), y, LG[y]);
      if (htxCanOld(y, ny, old)) lensLine(oldB.querySelector('[data-htxl="' + y + '"]'), y, r ? r.won : null, !!oldBad[y], null);
      if (oldBad[y]) { q.textContent = "숫자를 다시 확인해 주세요. 만 원 단위 숫자(손실은 앞에 -)만 저장합니다."; return; }
      if (!r) { q.textContent = "적어 두면 " + y + "년 몫의 어림 세금을 셈합니다. \"판 기록\" 카드에 그 해 기록이 있으면 여기에 합계를 넣는 단추가 나옵니다."; return; }
      if (Math.round(r.tax) > 0) { q.appendChild(document.createTextNode("어림 세금 ")); el(q, "b", "num", won(r.tax)); q.appendChild(document.createTextNode(". " + htxDue(y, ny, nm))); }
      else q.textContent = (r.won < 0 ? "손실이라" : "공제 " + (cfg.free / 10000).toLocaleString("en-US") + "만 원 안이라") + " 어림 세금이 없습니다.";
    });
    oldB.querySelector("[data-htxn]").textContent = "그 해에 결제된 것만 그 해 손익입니다. 지금 세율과 공제로 셈한 어림값이며, 최근 " + HTX_OLD_MAX + "개 해까지 " + (oldOk ? "이 기기에 남깁니다." : "남기려 했으나 저장하지 못했습니다(화면을 닫으면 사라짐).");
  }
  // 그 해 "판 기록" 합계와 넣기 · 되돌리기 단추. 적은 값과 1원 안으로 같으면 같다고만 적는다
  function logLine(h, y, s) {
    h.textContent = ""; const k = oldBack[y]; if (s) {
      const n = htxNum(old[y], -1e7, 1e7), same = !oldBad[y] && n != null && Math.abs(n * 10000 - s.won) < 1, p = el(h, "p"), say = t => p.appendChild(document.createTextNode(t)); say("\"판 기록\"의 " + y + "년 합계" + (s.fee ? "(매매수수료를 뺀 것)" : "") + (same ? "와 같습니다: " : "는 ")); el(p, "b", "num " + tone(s.won), gain(s.won)); say(" (" + (s.n - s.noFx) + "건)" + (same ? "." : "입니다."));
      if (s.noFx) el(h, "p", "hxw", "환율이 없어 합계에서 빠진 기록이 " + s.noFx + "건 있습니다. 판 기록에서 판 날 환율을 적으면 들어갑니다.");
      if (s.late) el(h, "p", "hxw", lateText(s.late, y));
      if (!same) { const b = el(h, "button", "wbtn on", (n == null && !oldBad[y] ? "" : "적은 값 대신 ") + "판 기록 합계 넣기"); b.type = "button"; b.dataset.htxput = y; }
    }
    if (k && (old[y] || "") === k.put) { const b = el(h, "button", "wbtn", "넣기 전으로 되돌리기" + (k.was ? " (" + k.was + "만 원)" : " (빈칸)")); b.type = "button"; b.dataset.htxundo = y; }
  }
  const lateText = (n, y) => n + "건은 연말에 판 날로 적혀 있어 결제일이 " + (y + 1) + "년일 수 있습니다. 그러면 " + (y + 1) + "년 세금 몫이므로 판 기록의 \"고치기\"에서 결제일을 확인해 주세요.";
  // 지난해 칸 한 해를 바꾼다. t 가 "" 이면 비운다. 바뀌면 판 기록 카드도 따라 그린다
  const setOld = (y, t) => { const o = Object.assign({}, old); if (t) o[y] = t; else delete o[y]; old = htxOld(o); delete oldBad[y]; saveOld(); const i = oldB.querySelector('[data-htxy="' + y + '"]'); if (i) i.value = old[y] || ""; safe(); document.dispatchEvent(new Event("htx-old")); };
  // 판 기록 카드가 쓰는 길. htxOldAt(연도) → {can, won 적힌 값(원) 또는 null, bad, back 되돌릴 수 있으면 넣기 전 글자(빈칸이면 "")}
  window.htxOldAt = y => { rollNow(); const n = htxNum(old[y], -1e7, 1e7), k = oldBack[y]; return { can: htxCanOld(y, yr, old), won: n == null ? null : n * 10000, bad: !!oldBad[y], back: k && (old[y] || "") === k.put ? k.was : null, ok: oldOk }; };
  window.htxOldPut = (y, won) => { rollNow(); const t = htxMan(won); if (!t || !htxCanOld(y, yr, old)) return false; oldBack[y] = { was: old[y] || "", put: t }; setOld(y, t); return true; };
  window.htxOldUndo = y => { rollNow(); const k = oldBack[y]; if (!k || (old[y] || "") !== k.put) return false; delete oldBack[y]; setOld(y, k.was); return true; };
  window.htxLate = lateText;
  // "비용까지 빼면" 묶음 + 종목별 본전 주가. 비율은 차트 탭 "비용" 칸에 적은 것만 쓴다(여기서 새로 묻거나 지어내지 않는다)
  function costs(F, C, R) {
    el(out, "h3", "", "비용까지 빼면");
    if (F.none || F.bad || !C) {
      el(out, "p", "hxw", F.bad ? "차트 탭 \"사고팔 때 드는 비용\" 칸에 적은 비율을 먼저 확인해 주세요(0~10 사이 숫자)." : "수수료율이 아직 없습니다. 차트 탭 \"사고팔 때 드는 비용\" 칸에 쓰는 증권사의 비율을 한 번 적으면 여기에 쓰입니다.");
      if (typeof window.qfGo === "function") { const g = el(out, "button", "wbtn", "수수료 적으러 가기"); g.type = "button"; g.addEventListener("click", () => window.qfGo("chart:사고팔 때 드는 비용")); } return;
    }
    const c = F.c, L = el(out, "dl"), r2 = n => " (" + (+n.toFixed(4)) + "%)", minus = n => (Math.round(n) > 0 ? "\u2212" : "") + won(n), row = (k, t, k2, cl) => { const d = el(L, "div", cl || ""); el(d, "dt", "", k); el(d, "dd", "num " + (k2 || ""), t); }; L.setAttribute("aria-label", "비용까지 빼면");
    row("판 돈", "약 " + won(R.got)); row("팔 때 수수료" + r2(c.f), minus(C.sellFee)); row("원화로 바꿀 때 환전 비용" + r2(c.s), minus(C.sellEx));
    row("늘어나는 세금 (매매수수료를 뺀 차익으로)", Math.round(C.add) < 0 ? "+" + won(-C.add) : minus(C.add)); row("손에 남는 돈", "약 " + won(C.hand), "", "hxt");
    row("살 때 든 수수료 · 환전 비용", minus(C.buyFee + C.buyEx)); row("비용 · 세금까지 뺀 손익", gain(C.real), tone(C.real), "hxt");
    if (F.blank.length) el(out, "p", "hxw", F.blank.join(" · ") + " 칸이 비어 0%로 놓았습니다.");
    const H = window.hsmGet(), b = htxNum(v.fx, 500, 5000), E = el(out, "h3", "", "비용을 빼고 본전인 주가"), u = el(out, "ul"), usd = n => "$" + n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }); u.setAttribute("aria-label", E.textContent);
    H.rows.forEach(x => { const p = htxEven(x.avg, fx[1], b, c); if (!p || !(x.px > 0)) return; const m = (x.px / p - 1) * 100, li = el(u, "li"); el(li, "b", "", x.sym); el(li, "span", "num hxr", usd(p)); el(li, "small", "", "평단 " + usd(x.avg) + " · 지금 " + usd(x.px)); el(li, "small", "hxr", Math.abs(m) < 0.05 ? "지금 가격이 본전쯤" : "지금 가격은 본전보다 " + Math.abs(m).toFixed(1) + "% " + (m > 0 ? "위" : "아래")); });
    el(out, "p", "", "산 돈과 받는 돈이 원화로 같아지는 주가입니다" + (b == null ? "(살 때 환율을 적지 않아 환율 차이는 빠짐)" : "(살 때 " + b.toLocaleString("en-US") + "원, 지금 " + fx[1].toLocaleString("en-US") + "원)") + ". 세금은 넣지 않았고, 앞으로의 가격을 말하는 것이 아닙니다.");
    el(out, "p", "", "매매수수료는 세금을 매기는 차익에서 빼지만 환전 비용은 빼지 않습니다(국세청 해석 사전-2021-법규재산-1151). 그래서 위의 늘어나는 세금과 조금 다를 수 있습니다. 살 때와 팔 때 모두 환전했다고 보고 셈했으며, 평단에 수수료가 이미 들어 있으면 살 때 수수료가 겹쳐 빠집니다.");
  }
  // "일부만 판다면"(holdsell.js)이 같은 세율·환율·적은 값을 읽는 길(읽기 전용). done 은 원, buy 는 살 때 환율(비었으면 null, 잘못 적었으면 NaN)
  window.htxGet = () => { rollNow(); const d = htxNum(v.done, -1e7, 1e7); return { state, cfg, fx, fxBad, done: d == null ? null : d * 10000, buy: htxNum(v.fx, 500, 5000) }; };
  const safe = () => { try { paint(); } catch (e) { /* 이 카드가 실패해도 목록은 그대로 */ } };
  head.addEventListener("click", () => { open = !open; try { localStorage.setItem(KEY, open ? "1" : "0"); } catch (e) { /* 기억만 못 함 */ } safe(); });
  inp.addEventListener("input", e => { const k = e.target.dataset.htx; if (k !== "done" && k !== "fx") return; const t = e.target.value; rollNow(); v[k] = t; e.target.value = t; save(); safe(); });
  oldB.addEventListener("input", e => { const y = e.target.dataset.htxy; if (!y) return; const t = e.target.value.trim(), n = htxNum(t, -1e7, 1e7); delete oldBad[y]; if (Number.isNaN(n)) oldBad[y] = 1; else { const o = Object.assign({}, old); if (n == null) delete o[y]; else o[y] = t; old = htxOld(o); saveOld(); } safe(); document.dispatchEvent(new Event("htx-old")); });
  oldB.addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b) return; const y = +(b.dataset.htxput || b.dataset.htxundo || b.dataset.htxlen), s = b.dataset.htxput ? fromLog()[y] : b.dataset.htxlen ? { won: lensAt(y) } : null; if (!y) return;
    if (b.dataset.htxundo ? window.htxOldUndo(y) : s && window.htxOldPut(y, s.won)) { const n = oldB.querySelector('[data-htxl="' + y + '"] button') || oldB.querySelector('[data-htxy="' + y + '"]'); if (n) n.focus({ preventScroll: true }); }
  });
  lenB.addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b) return; rollNow(); let t = null;
    if (b.dataset.htxlen) { if (+b.dataset.htxlen !== yr) return safe(); t = htxMan(lensAt(yr)); if (!t) return; lenBack = { was: lenBack && v.done === lenBack.put ? lenBack.was : v.done, put: t }; }
    else if (lenBack && v.done === lenBack.put) { t = lenBack.was; lenBack = null; } else return;
    v.done = t; iDone.value = t; save(); safe(); (lenB.querySelector("button") || iDone).focus({ preventScroll: true });
  });
  // 백업을 되살릴 때(mybackup.js): 먼저 옮길 것을 옮기고, 새로 적힌 값을 다시 읽는다
  window.htxRollNow = rollNow;
  addEventListener("storage", e => { if (e.key !== HTX_PREV) return; old = htxOld(read(HTX_PREV)); oldBad = {}; oldBack = {}; shownY = []; oldB.textContent = ""; painted = ""; safe(); });
  document.addEventListener("input", e => { if (e.target.dataset && e.target.dataset.hss) safe(); });
  if (typeof renderWatch === "function") { const w0 = renderWatch; renderWatch = function () { const r = w0.apply(this, arguments); safe(); return r; }; }
  const prev = onShow.watch; onShow.watch = function () { if (prev) prev(); safe(); };
  const noFx = () => { fxBad = true; safe(); };
  if (typeof window.krwFxFile === "function") window.krwFxFile().then(j => { const L = window.krwFxRows(j), x = L[L.length - 1]; if (x && x[1] > 0) { fx = x; iFx.placeholder = "예: " + Math.round(x[1]); safe(); } else noFx(); }).catch(noFx); else noFx();
  document.addEventListener("slg-year", safe);   // 판 기록이 바뀌면 합계 줄도 바로 따라간다
  setInterval(() => { if (!document.hidden && currentTab === "watch") safe(); }, 3000);
  document.addEventListener("books-ready", safe);
})();
