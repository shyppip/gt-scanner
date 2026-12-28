// holdwhat.js — 관심종목 탭 "주가와 환율이 바뀐다면" 카드 (2026-12-24 08:51 개발 작업).
// 2026-12-28 21:56 개발 작업: "그때 환율" 칸 안내 글(placeholder)이 360px 에서 잘려 "비우면 지금 환율"을 칸 이름으로 옮기고 안내 글은 "예: 1500"으로(원래 뜻은 title).
// 지금 보유(평가 금액)에 사용자가 적은 주가 변화(%)와 환율(원)을 넣어, 달러 · 원화 값이 얼마나 달라지는지 셈한다. 원화는 주가 몫과 환율 몫으로 나눈다.
// 가정을 넣어 보는 계산기일 뿐 — 그렇게 될 가능성이나 예측이 아니고, 사고팔라는 말을 만들지 않는다(고정 규칙 1-6). 커넥터는 부르지 않는다. 글자는 textContent 로만.
// 보유 값은 holdsum.js 의 hsmGet, 환율은 krwview.js 의 krwFxFile · krwFxRows 만 읽는다. holdrisk.js 다음에 불러온다. hwiNum · hwiCalc · hwiRead 는 node 로 테스트할 수 있다.
// (2026-12-24 09:16 개발 작업) "바뀌는 종목"에 "종목마다 따로 적기": 종목마다 다른 %를 적는다(기기 저장 "hold-what-each", 빈칸은 그대로 0%). "QQQ 베타로 채우기"는 QQQ 가 움직인다고 놓은 %에 종목마다 지난 1년(252거래일) 하루 등락으로 잰 베타를 곱해 칸을 채운다.
//   베타는 betaroll.js 의 btrPair · btrStat 를 그대로 쓴다. 지난 기록으로 잰 어림일 뿐이라는 안내를 빼지 않는다. 함께 가진 하루 등락이 HWI.min 개보다 적으면 채우지 않고 종목 이름을 적는다. hwiEach · hwiBeta · hwiFill 도 node 로 테스트할 수 있다.
// (2026-12-24 09:34 개발 작업) 베타의 범위: 지난 1년 하루 등락을 5거래일씩 묶어 1,000번 다시 뽑아(betaroll.js 의 btrBootIdx · btrRand, 고정 규칙 7-6) 종목마다 베타를 다시 재고 아래 2.5% ~ 위 2.5% 를 보인다. 한 벌 안에서 모든 종목이 같은 날을 쓰므로 함께 움직인 정도가 내 보유 전체의 범위에 그대로 들어간다.
//   이 범위는 "베타를 잰 오차"뿐이다 — 실제 결과가 이 안에 든다는 뜻이 아니라는 안내를 빼지 않는다. hwiDraws · hwiSpan 도 node 로 테스트할 수 있다.
// (2026-12-24 11:05 개발 작업) 기준 종목 고르기: "움직인다고 놓을 기준"에서 QQQ 말고 SOXX(반도체 ETF, data/lev_base.json 의 종가) · 저장된 종목을 고른다(기기 저장 "hold-what-each" 의 b). 레버리지 ETF 와 하루 등락이 HWI.days 개보다 짧은 종목은 기준에 넣지 않는다.
//   기준을 바꾸면, 칸이 앞 기준의 베타로 채운 값 그대로일 때만 새 기준으로 다시 채운다(직접 고친 값은 건드리지 않는다). hwiSame 도 node 로 테스트할 수 있다.
const HWI = { steps: [-30, -20, -10, 0, 10, 20, 30], fx: [-5, 0, 5], lo: -99, hi: 900, fxLo: 100, fxHi: 10000, each: "*", base: "QQQ", chip: "SOXX", lev: ["SOXL", "RAM"], days: 252, min: 60, few: 20 };   // steps = 표의 주가 변화(%), fx = 표의 환율 변화(%)
// 적은 글자 → 수. 쉼표 · % · 원 · 여러 모양의 빼기표를 받아 준다. 비었으면 null, 읽을 수 없거나 범위 밖이면 NaN
function hwiNum(t, lo, hi) { const s = String(t == null ? "" : t).replace(/[\s,%원]/g, "").replace(/[\u2212\u2013\uFF0D]/g, "-"); if (!s) return null; if (!/^[+-]?(\d+\.?\d*|\.\d+)$/.test(s)) return NaN; const n = Number(s); return n >= lo && n <= hi ? n : NaN; }
// rows = [{sym, value, cost}](달러), sym = "" 이면 모든 종목, sym 이 {티커: %} 묶음이면 종목마다 그 %(없으면 0, r 은 쓰지 않음), r = 주가 변화(%), e0 = 지금 환율(모르면 null), e1 = 그때 환율
function hwiCalc(rows, sym, r, e0, e1) {
  const sum = (L, k) => L.reduce((s, x) => s + x[k], 0), many = !!sym && typeof sym === "object", usd0 = sum(rows, "value"), cost = sum(rows, "cost"), d = many ? rows.reduce((s, x) => s + x.value * (sym[x.sym] || 0) / 100, 0) : sum(rows.filter(x => !sym || x.sym === sym), "value") * r / 100, usd1 = usd0 + d;
  const o = { usd0, usd1, d, pct: usd0 > 0 ? d / usd0 * 100 : 0, pnl0: usd0 - cost, pnl1: usd1 - cost, back: many ? (d < 0 && usd1 > 0 ? (usd0 / usd1 - 1) * 100 : null) : r < 0 && r > -100 ? (1 / (1 + r / 100) - 1) * 100 : null, won: null };
  if (e0 > 0 && e1 > 0) { const px = d * e0, fx = usd1 * (e1 - e0); o.won = { w0: usd0 * e0, w1: usd1 * e1, px, fx, all: px + fx, even: usd1 > 0 ? usd0 * e0 / usd1 : null }; }   // even = 원화 값이 지금과 같아지는 환율
  return o;
}
// 기기에 적어 둔 글자 → {r, fx, sym}. 모양이 다르면 처음 값
function hwiRead(t) { const o = { r: "-10", fx: "", sym: "" }; try { const j = JSON.parse(t); if (j && typeof j === "object") { if (typeof j.r === "string") o.r = j.r.slice(0, 8); if (typeof j.fx === "string") o.fx = j.fx.slice(0, 10); if (typeof j.sym === "string" && /^([A-Z0-9.\-]{0,10}|\*)$/.test(j.sym)) o.sym = j.sym; } } catch (e) { /* 처음 값 */ } return o; }
// 기기에 적어 둔 글자 → {q: 기준 변화 글자, b: 기준 티커, m: {티커: 적은 글자}}. 모양이 다른 것은 버린다
function hwiEach(t) { const o = { q: "-10", b: HWI.base, m: {} }; try { const j = JSON.parse(t); if (j && typeof j === "object") { if (typeof j.q === "string") o.q = j.q.slice(0, 8); if (typeof j.b === "string" && /^[A-Z0-9.\-]{1,10}$/.test(j.b)) o.b = j.b; if (j.m && typeof j.m === "object") Object.keys(j.m).slice(0, 100).forEach(k => { if (/^[A-Z0-9.\-]{1,10}$/.test(k) && typeof j.m[k] === "string" && j.m[k]) o.m[k] = j.m[k].slice(0, 8); }); } } catch (e) { /* 처음 값 */ } return o; }
// 두 종목 일봉 → {beta, corr, n}. 함께 가진 마지막 HWI.days 개 하루 등락으로 잰다. HWI.min 개보다 적거나 잴 수 없으면 null
function hwiBeta(rows, base) {
  const pair = typeof btrPair === "function" ? btrPair : typeof require === "function" ? require("./betaroll.js").btrPair : null, stat = typeof btrStat === "function" ? btrStat : typeof require === "function" ? require("./betaroll.js").btrStat : null; if (!pair || !stat) return null;
  const P = pair(rows, base).slice(-HWI.days); if (P.length < HWI.min) return null; const S = stat(P); return S.beta == null ? null : { beta: S.beta, corr: S.corr, n: S.n };
}
// 칸의 글자 묶음이 베타로 채운 그대로인지. m = {티커: 글자}, betas = {티커: 베타 또는 null}. 하나도 채워지지 않았거나 한 칸이라도 다르면 false
function hwiSame(m, betas, q) { const L = Object.keys(betas); return q != null && !Number.isNaN(q) && L.some(s => betas[s] != null) && L.every(s => (m[s] || "") === (betas[s] == null ? "" : hwiFill(betas[s], q))); }
// 베타 × 기준 변화 → 칸에 넣을 글자(소수 한 자리, 칸이 받는 범위 안으로)
function hwiFill(beta, q) { const n = Math.round(Math.min(HWI.hi, Math.max(HWI.lo, beta * q)) * 10) / 10; return String(n === 0 ? 0 : n); }
// list = [{sym, rows}], base = 기준 일봉 → {syms, sets: [벌마다 종목 순서대로 베타], n(기준 하루 등락 수), by: {티커: {lo, hi}}}. 기준의 마지막 HWI.days 개 날을 5거래일씩 묶어 다시 뽑는다.
// 종목은 뽑힌 날 가운데 자기 일봉이 있는 날만 쓴다(짧은 종목도 같은 날끼리 짝이 맞음). 어느 종목이든 HWI.few 일에 못 미친 벌은 통째로 세지 않고, 센 벌이 90% 에 못 미치면 null
const hwiMemo = new Map();
function hwiDraws(list, base) {
  const L = typeof btrBootIdx === "function" ? { btrPair, btrBootIdx, btrRand, btrSeed, btrQ, BTR_BLOCK, BTR_BOOT, BTR_BOOT_OK } : typeof require === "function" ? require("./betaroll.js") : null; if (!L || !list.length) return null;
  const D = L.btrPair(base, base).slice(-HWI.days), n = D.length; if (n < HWI.min) return null;
  const at = {}; D.forEach((x, i) => { at[x.d] = i; });
  const cols = list.map(x => { const a = new Array(n).fill(null), b = new Array(n).fill(null); L.btrPair(x.rows, base).slice(-HWI.days).forEach(r => { const i = at[r.d]; if (i != null) { a[i] = r.a; b[i] = r.b; } }); return { a, b }; });
  const tag = D[0].d + "|" + D[n - 1].d + "|" + n, key = tag + "|" + D.reduce((s, x, i) => s + x.b * (i + 1), 0) + "|" + list.map((x, k) => x.sym + ":" + cols[k].a.reduce((s, v, i) => (v == null ? s : s + v * (i + 1)), 0)).join(); if (hwiMemo.has(key)) return hwiMemo.get(key);
  const rnd = L.btrRand(L.btrSeed(tag)), sets = [];
  for (let k = 0; k < L.BTR_BOOT; k++) {
    const idx = L.btrBootIdx(n, L.BTR_BLOCK, rnd), one = [];
    for (const c of cols) {
      let m = 0, sa = 0, sb = 0, sab = 0, sbb = 0; for (const i of idx) { const a = c.a[i]; if (a == null) continue; const b = c.b[i]; m++; sa += a; sb += b; sab += a * b; sbb += b * b; }
      const v = sbb - sb * sb / m; if (m < HWI.few || !(v > 0)) break; one.push((sab - sa * sb / m) / v);
    }
    if (one.length === cols.length) sets.push(one);
  }
  let out = null; if (sets.length >= L.BTR_BOOT * L.BTR_BOOT_OK) { const by = {}; list.forEach((x, k) => { const s = sets.map(o => o[k]).sort((p, q) => p - q); by[x.sym] = { lo: L.btrQ(s, 0.025), hi: L.btrQ(s, 0.975) }; }); out = { syms: list.map(x => x.sym), sets, n, by }; }
  if (hwiMemo.size > 20) hwiMemo.clear(); hwiMemo.set(key, out); return out;
}
// 다시 뽑은 벌마다 기준이 q% 움직일 때 보유 전체가 달라지는 금액(달러)을 셈해 95% 범위 → {lo, hi}. vals = {티커: 평가 금액}. 종목 하나의 변화는 칸이 받는 범위(HWI.lo ~ HWI.hi)로 자른다
function hwiSpan(W, vals, q) {
  if (!W) return null; const f = typeof btrQ === "function" ? btrQ : require("./betaroll.js").btrQ;
  const s = W.sets.map(o => o.reduce((t, b, k) => t + (vals[W.syms[k]] || 0) * Math.min(HWI.hi, Math.max(HWI.lo, b * q)) / 100, 0)).sort((x, y) => x - y); return { lo: f(s, 0.025), hi: f(s, 0.975) };
}
if (typeof module !== "undefined") module.exports = { HWI, hwiNum, hwiCalc, hwiRead, hwiEach, hwiBeta, hwiFill, hwiSame, hwiDraws, hwiSpan };

if (typeof document !== "undefined" && typeof window !== "undefined") (function () {
  const form = document.getElementById("watchForm"); if (!form || typeof onShow === "undefined" || typeof window.hsmGet !== "function") return;
  const KEY = "watch-what-open", VAL = "hold-what", B = "#hwi"; let open = window.innerWidth >= 820, painted = "", fx = null, fxBad = false, v = hwiRead(null), ev = hwiEach(null), cells = {}, eachFor = "", noBeta = [], chip = null, chipBad = false, chipAsk = false, again = false, note = "";
  try { const o = localStorage.getItem(KEY); if (o != null) open = o === "1"; v = hwiRead(localStorage.getItem(VAL)); ev = hwiEach(localStorage.getItem(VAL + "-each")); } catch (e) { /* 기억 못 해도 동작 */ }
  const save = () => { try { localStorage.setItem(VAL, JSON.stringify(v)); } catch (e) { /* 기억만 못 함 */ } };
  const saveEach = () => { try { localStorage.setItem(VAL + "-each", JSON.stringify(ev)); } catch (e) { /* 기억만 못 함 */ } };
  const st = document.createElement("style");
  st.textContent = B + "{background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:6px 14px 12px;display:flex;flex-direction:column;gap:8px}" + B + "[hidden]," + B + " [hidden]{display:none!important}"
    + B + " .hwh{display:flex;align-items:center;justify-content:space-between;gap:10px;min-height:40px;width:100%;padding:0;text-align:left;font-size:15px;font-weight:600}" + B + " .hwh i{flex:0 0 auto;font-style:normal;font-size:12px;font-weight:400;color:var(--soft);border:1px solid var(--line);border-radius:999px;padding:4px 11px}"
    + B + " .hwo{display:flex;flex-direction:column;gap:8px}" + B + " p{margin:0;font-size:13px;color:var(--soft);overflow-wrap:anywhere}" + B + " p b{font-weight:600;color:var(--ink)}" + B + " .hww{color:var(--ma5)}" + B + " .hwf{font-size:11.5px;color:var(--muted)}"
    + B + " .up," + B + " p b.up{color:var(--up)}" + B + " .down," + B + " p b.down{color:var(--down)}"
    + B + " .hwn{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}" + B + " .hwn label{display:flex;flex-direction:column;justify-content:flex-end;gap:4px;font-size:12px;color:var(--soft);min-width:0}" + B + " .hwn label:first-child{grid-column:1/-1}"
    + B + " input," + B + " select{font:inherit;font-size:16px;color:var(--ink);background:var(--bg);border:1px solid var(--line);border-radius:10px;padding:8px 10px;min-height:44px;width:100%;min-width:0}" + B + " input::placeholder{color:var(--muted)}" + B + " input[aria-invalid=true]{border-color:var(--ma5)}"
    + B + " .hwe{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}" + B + " .hwe label{display:flex;flex-direction:column;justify-content:flex-end;gap:4px;font-size:13px;color:var(--ink);min-width:0}" + B + " .hwe label small{font-size:11px;color:var(--muted)}" + B + " .hwe button{min-height:44px;font-size:13px;border:1px solid var(--line);border-radius:10px;padding:6px 8px;color:var(--ink)}@media (min-width:700px){" + B + " .hwe{grid-template-columns:repeat(4,minmax(0,1fr))}" + B + " .hwe button{grid-column:span 2}}"
    + B + " .hwt th," + B + " .hwt td{padding:8px 0 8px 4px;text-align:right;vertical-align:top}" + B + " .hwt th:nth-child(2){width:24%}" + B + " .hwt td small{display:block;white-space:nowrap;font-size:11px;color:var(--muted)}"
    + B + " dl{margin:0;border-top:1px solid var(--line)}" + B + " dl div{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:1px 12px;align-items:baseline;padding:8px 0;border-bottom:1px solid var(--line);font-size:13.5px}" + B + " dt{color:var(--soft)}" + B + " dd{margin:0;text-align:right}" + B + " .hws dt{padding-left:12px;font-size:12.5px}"
    + B + " table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:13px}" + B + " th{padding:6px 0 6px 4px;text-align:right;font-weight:500;font-size:12px;color:var(--soft)}" + B + " th:first-child{text-align:left;padding-left:0;width:20%}" + B + " th small{display:block;font-size:11px;font-weight:400;color:var(--muted)}"
    + B + " td{padding:0;border-top:1px solid var(--line)}" + B + " tbody th{border-top:1px solid var(--line);font-size:13px}" + B + " td button{width:100%;min-height:40px;padding:4px 2px;text-align:right;font-size:13px;border-radius:8px}" + B + " td button[aria-pressed=true]{outline:2px solid var(--ma20);outline-offset:-2px}";
  document.head.appendChild(st);
  const el = (to, tag, cls, text) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; to.appendChild(x); return x; };
  const fix = (n, k) => Math.abs(n).toLocaleString("en-US", { minimumFractionDigits: k, maximumFractionDigits: k }), sgn = n => (n < 0 ? "\u2212" : "+");
  const usd = n => (n < -0.005 ? "\u2212" : "") + "$" + fix(n, 2), gain = n => (Math.abs(n) < 0.005 ? "$0" : sgn(n) + "$" + fix(n, 2)), won = n => (Math.round(n) < 0 ? "\u2212" : "") + fix(Math.round(n), 0) + "원", gwon = n => (Math.round(n) > 0 ? "+" : "") + won(n);
  const man = n => { const m = Math.round(n / 10000); return Math.abs(n) < 100000 ? gwon(n) : sgn(m) + fix(m, 0) + "만원"; };   // 표 칸은 좁아 10만 원부터 만 원 단위
  const pct = n => (Math.abs(n) < 0.05 ? "0%" : sgn(n) + String(+Math.abs(n).toFixed(1)) + "%"), tone = (n, k) => (Math.abs(n) < k ? "" : n < 0 ? "down" : "up"), rate = n => fix(n, 2).replace(/\.?0+$/, "") + "원";
  const box = document.createElement("section"); box.id = "hwi"; box.setAttribute("aria-label", "주가와 환율이 바뀐다면"); box.hidden = true; form.before(box);
  const head = el(box, "button", "hwh", "주가와 환율이 바뀐다면"), arrow = el(head, "i"), inp = el(box, "div", "hwn"), each = el(box, "div", "hwe"), out = el(box, "div", "hwo"), chk = el(box, "div", "hck"); head.type = "button";
  const lab = t => el(inp, "label", "", t), sel = el(lab("바뀌는 종목"), "select"), field = (k, t, len) => { const i = el(lab(t), "input"); i.type = "text"; i.autocomplete = "off"; i.maxLength = len; i.inputMode = k === "fx" ? "decimal" : "text"; i.value = v[k]; i.addEventListener("input", () => { v[k] = i.value; save(); safe(); }); return i; };
  const bs = el(lab("움직인다고 놓을 기준"), "select"); bs.id = "hwiBase"; bs.addEventListener("change", () => pickBase(bs.value));
  const lQ = lab("QQQ 가 움직인다면 (%)"), iQ = el(lQ, "input"); iQ.type = "text"; iQ.autocomplete = "off"; iQ.maxLength = 8; iQ.placeholder = "예: -10"; iQ.value = ev.q; iQ.addEventListener("input", () => { ev.q = iQ.value; saveEach(); safe(); });
  const iR = field("r", "주가 변화 (%)", 8), iFx = field("fx", "그때 환율 (원, 비우면 지금 환율)", 10); iR.placeholder = "예: -20"; iFx.placeholder = "예: 1500"; iFx.title = "비우면 지금 환율로 셈"; sel.id = "hwiSym";
  sel.addEventListener("change", () => { v.sym = sel.value; save(); safe(); });
  // 기준으로 고를 수 있는 것: QQQ · SOXX · 하루 등락이 1년 넘게 쌓인 저장 종목(레버리지 ETF 는 뺌). 적어 둔 기준이 목록에 없으면 QQQ
  const stock = s => (typeof books === "undefined" ? [] : (books[s] || {}).rows || []), bases = () => [HWI.base, HWI.chip, ...(typeof books === "undefined" ? [] : Object.keys(books).filter(s => s !== HWI.base && s !== HWI.chip && !HWI.lev.includes(s) && stock(s).length > HWI.days))], baseNow = () => (bases().includes(ev.b) ? ev.b : HWI.base);
  // SOXX 종가는 저장 일봉의 마지막 날까지만 쓴다(기초 종가가 하루 먼저 쌓여 있을 수 있음)
  const baseRows = () => { const b = baseNow(); if (b !== HWI.chip || stock(b).length) return stock(b); const Q = stock(HWI.base), z = Q.length ? Q[Q.length - 1].d : ""; return chip ? chip.filter(x => x.d <= z) : []; };
  const askChip = () => { if (chipAsk) return; chipAsk = true; fetch("data/lev_base.json").then(r => { if (!r.ok) throw new Error(String(r.status)); return r.json(); }).then(j => { const e = Object.values((j && j.etfs) || {}).find(x => x.base === HWI.chip); chip = e.closes.filter(x => x[1] > 0).map(x => ({ d: x[0], c: x[1] })); if (!chip.length) throw new Error("빈 자료"); safe(); }).catch(() => { chip = null; chipBad = true; safe(); }); };
  const fillAll = q => { noBeta = []; Object.keys(cells).forEach(s => { const b = betaOf(s); if (b) ev.m[s] = hwiFill(b.beta, q); else { delete ev.m[s]; noBeta.push(s); } cells[s].i.value = ev.m[s] || ""; }); saveEach(); };
  function pickBase(b) {
    const was = {}; Object.keys(cells).forEach(s => { const x = betaOf(s); was[s] = x ? x.beta : null; }); const any = Object.keys(cells).some(s => ev.m[s]);
    again = again || hwiSame(ev.m, was, hwiNum(ev.q, HWI.lo, HWI.hi)); ev.b = b; noBeta = []; note = any && !again ? "직접 적은 값이 있어 칸은 그대로 두었습니다. '" + b + " 베타로 채우기'를 누르면 바뀝니다." : ""; saveEach(); safe();
  }
  const betaOf = s => hwiBeta(stock(s), baseRows()), two = n => (n < 0 ? "\u2212" : "") + fix(n, 2);
  const drawsOf = had => { if (typeof books === "undefined") return null; const L = had.filter(s => betaOf(s)).map(s => ({ sym: s, rows: (books[s] || {}).rows })); return hwiDraws(L, baseRows()); };
  // 종목마다 적는 칸. 적는 중에 초점을 잃지 않게 종목이 바뀔 때만 새로 만든다
  function paintEach(had, on) {
    each.hidden = !on; bs.parentNode.hidden = iQ.parentNode.hidden = !on; iR.parentNode.hidden = on; if (!on) return;
    const base = baseNow(), ready = baseRows().length > 0, W = bases(); if (base === HWI.chip && !ready && open) askChip();
    if ([...bs.options].map(o => o.value).join() !== W.join()) { bs.textContent = ""; W.forEach(s => { el(bs, "option", "", s === HWI.base ? s + " (나스닥 100)" : s === HWI.chip ? s + " (반도체)" : s).value = s; }); }
    bs.value = base; lQ.firstChild.textContent = base + " 가 움직인다면 (%)";
    if (eachFor !== had.join()) {
      eachFor = had.join(); each.textContent = ""; cells = {};
      const go = el(each, "button", "", ""), no = el(each, "button", "", "모두 비우기"); go.type = no.type = "button"; go.dataset.hwg = "1";
      go.addEventListener("click", () => { const q = hwiNum(ev.q, HWI.lo, HWI.hi); if (q == null || Number.isNaN(q)) { iQ.focus(); return; } note = ""; again = false; fillAll(q); safe(); });
      no.addEventListener("click", () => { noBeta = []; note = ""; again = false; ev.m = {}; Object.keys(cells).forEach(s => { cells[s].i.value = ""; }); saveEach(); safe(); });
      had.forEach(s => { const l = el(each, "label", "", s + " (%)"), sm = el(l, "small", "num"), rg = el(l, "small", "num"), i = el(l, "input"); i.type = "text"; i.autocomplete = "off"; i.maxLength = 8; i.placeholder = "그대로"; i.value = ev.m[s] || ""; i.dataset.hwe = s; i.addEventListener("input", () => { if (i.value) ev.m[s] = i.value; else delete ev.m[s]; noBeta = noBeta.filter(x => x !== s); note = ""; again = false; saveEach(); safe(); }); cells[s] = { i, sm, rg }; });
    }
    const go = each.querySelector("[data-hwg]"); go.textContent = base + " 베타로 채우기"; go.disabled = !ready;
    if (again && ready) { again = false; const q = hwiNum(ev.q, HWI.lo, HWI.hi); if (q != null && !Number.isNaN(q)) { fillAll(q); note = "칸을 " + base + " 베타로 다시 채웠습니다."; } }
    const D = open ? drawsOf(had) : null;
    had.forEach(s => { const b = betaOf(s), c = cells[s], g = b && D && s !== base ? D.by[s] : null; c.rg.hidden = !g; c.rg.textContent = g ? "베타 범위 " + two(g.lo) + " ~ " + two(g.hi) : ""; c.sm.textContent = b ? "베타 " + two(b.beta) + " · 상관 " + two(b.corr) + (b.n < HWI.days ? " · " + b.n + "일" : "") : ready ? "베타 없음(일봉 부족)" : "베타 없음"; c.i.setAttribute("aria-invalid", String(Number.isNaN(hwiNum(ev.m[s], HWI.lo, HWI.hi)))); });
  }
  function paint() {
    const H = window.hsmGet(); if (!H || !H.rows.length) { box.hidden = true; painted = ""; return; }
    box.hidden = false;
    const BR = baseRows(), key = JSON.stringify([open, v, ev, noBeta, note, chipBad, baseNow(), BR.length ? BR[BR.length - 1] : 0, fx, fxBad, H.miss, H.rows.map(x => [x.sym, x.value, x.cost, typeof books === "undefined" ? 0 : ((books[x.sym] || {}).rows || []).length]), BR.length]); if (key === painted) return; painted = key;
    head.setAttribute("aria-expanded", String(open)); arrow.textContent = open ? "접기" : "펼치기"; inp.hidden = !open;
    const had = H.rows.map(x => x.sym), on = v.sym === HWI.each && had.length > 1, sym = had.includes(v.sym) ? v.sym : "", want = ["", ...(had.length > 1 ? [HWI.each] : []), ...had];   // 적어 둔 종목이 보유에서 빠졌으면 모든 종목으로 셈한다
    if ([...sel.options].map(o => o.value).join() !== want.join()) { sel.textContent = ""; want.forEach(s => { const o = el(sel, "option", "", s === HWI.each ? "종목마다 따로 적기" : s || "모든 종목이 같은 %로"); o.value = s; }); }
    sel.value = on ? HWI.each : sym; paintEach(had, on); const base = baseNow(); each.hidden = !on || !open;
    chk.hidden = !(open && on && baseRows().length && typeof window.hckPaint === "function"); if (!chk.hidden) try { window.hckPaint(chk, H.rows, base, baseRows()); } catch (e) { chk.hidden = true; }   // 지난 기록 견주기(holdcheck.js)
    const map = {}, wrong = [], R0 = H.rows; if (on) had.forEach(s => { const n = hwiNum(ev.m[s], HWI.lo, HWI.hi); if (Number.isNaN(n)) wrong.push(s); else if (n) map[s] = n; });
    const q0 = hwiNum(ev.q, HWI.lo, HWI.hi), r = on ? (wrong.length ? NaN : 0) : hwiNum(v.r, HWI.lo, HWI.hi), f = hwiNum(v.fx, HWI.fxLo, HWI.fxHi), e0 = fx ? fx[1] : null, e1 = f == null ? e0 : f;
    iQ.setAttribute("aria-invalid", String(Number.isNaN(q0))); iR.setAttribute("aria-invalid", String(!on && Number.isNaN(r))); iFx.setAttribute("aria-invalid", String(Number.isNaN(f)));
    // 표의 칸을 누르면 out 을 다시 그리므로 초점을 같은 칸으로 되돌린다
    const at = document.activeElement && out.contains(document.activeElement) ? document.activeElement.dataset.hwc : null; out.textContent = "";
    const say = (p, t) => p.appendChild(document.createTextNode(t)), bold = (p, t, c) => el(p, "b", "num " + (c || ""), t), who = sym || "모든 종목";
    if (Number.isNaN(r)) el(out, "p", "hww", (on ? wrong.join(", ") + " 의 " : "") + "주가 변화는 " + HWI.lo + " ~ " + HWI.hi + " 사이 숫자로 적어 주세요."); if (on && open && Number.isNaN(q0)) el(out, "p", "hww", base + " 변화는 " + HWI.lo + " ~ " + HWI.hi + " 사이 숫자로 적어 주세요."); if (Number.isNaN(f)) el(out, "p", "hww", "환율은 " + HWI.fxLo + " ~ " + HWI.fxHi.toLocaleString("en-US") + " 사이 숫자로 적어 주세요.");
    if (open && on) {   // 기준을 바꿨을 때의 안내는 칸 바로 아래에 둔다
      if (note) el(out, "p", "hww", note).setAttribute("role", "status");
      if (!baseRows().length) el(out, "p", "hww", chipBad || base !== HWI.chip ? base + " 종가(data/lev_base.json)를 읽지 못해 베타를 재지 못했습니다. 다른 기준을 고르거나 화면을 다시 열어 주세요." : base + " 종가를 불러오는 중입니다.");
    }
    if (!Number.isNaN(r) && !Number.isNaN(f)) {
      const R = hwiCalc(H.rows, on ? map : sym, r || 0, e0, e1), W = R.won, all = W ? Math.round(W.w1) - Math.round(W.w0) : 0, p = el(out, "p");   // 문장과 표의 원화가 1원도 다르지 않게 같은 반올림을 쓴다
     
      say(p, (on ? "주가가 종목마다 적은 대로 움직이고" : who + " 주가가 " + pct(r || 0)) + (W ? (on ? " 환율이 " : ", 환율이 ") + rate(e1) + (f == null || Math.abs(e1 - e0) < 0.005 ? "(지금 그대로)" : "(" + pct((e1 / e0 - 1) * 100) + ")") + "이면" : on ? " 환율을 빼고 보면" : "이면") + " 지금 보유는 "); bold(p, gain(R.d) + " (" + pct(R.pct) + ")", tone(R.d, 0.005)); if (W) { say(p, ", 원화로 "); bold(p, gwon(all), tone(all, 0.5)); } say(p, " 달라집니다.");
      if (open) {
        const dl = el(out, "dl"), row = (a, b, c, sub) => { const d = el(dl, "div", sub ? "hws" : ""); el(d, "dt", "", a); el(d, "dd", "num " + (c || ""), b); };
        row("평가 금액", usd(R.usd0) + " → " + usd(R.usd1)); row("평균 단가로 본 손익", gain(R.pnl0) + " → " + gain(R.pnl1));
        if (W) { const px = Math.round(W.px); row("원화 평가 금액", won(W.w0) + " → " + won(W.w1)); row("원화로 달라지는 금액", gwon(all), tone(all, 0.5)); row("주가 몫", gwon(px), tone(px, 0.5), true); row("환율 몫", gwon(all - px), tone(all - px, 0.5), true); }
        if (R.back != null) { const q = el(out, "p"); say(q, "이만큼 내린 뒤 " + (on ? "지금 평가 금액으로" : "지금 주가로") + " 돌아오려면 " + (on ? "보유 전체가 " : sym ? sym + " 는 " : "") + "거기서 "); bold(q, "+" + fix(R.back, 1) + "%"); say(q, " 올라야 합니다."); }
        if (W && W.even != null && Math.abs(R.d) >= 0.005) { const q = el(out, "p"); say(q, "주가가 이렇게 바뀌어도 원화 값이 지금과 같으려면 환율이 "); bold(q, rate(W.even)); say(q, "(" + pct((W.even / e0 - 1) * 100) + ")이어야 합니다."); }
      }
    }
    if (open && on && !wrong.length) {
      const t = el(out, "table", "hwt"), hr = el(el(t, "thead"), "tr"), tb = el(t, "tbody"); t.setAttribute("aria-label", "종목마다 달라지는 금액(달러)"); ["종목", "주가", "달라지는 금액"].forEach(x => { el(hr, "th", "", x).scope = "col"; });
      H.rows.forEach(x => { const n = map[x.sym] || 0, d = x.value * n / 100, tr = el(tb, "tr"); el(tr, "th", "", x.sym).scope = "row"; el(tr, "td", "num", n ? pct(n) : "그대로"); el(el(tr, "td", "num " + tone(d, 0.005), gain(d)), "small", "num", usd(x.value) + " → " + usd(x.value + d)); });
    }
    if (open && on && q0) {
      // 칸에 적은 값과 따로, 베타 그대로 채웠을 때의 어림과 그 범위
      const tot = R0.reduce((s, x) => s + x.value, 0), vals = {}, no = []; let mid = 0; R0.forEach(x => { const b = betaOf(x.sym); if (!b) { no.push(x.sym); return; } vals[x.sym] = x.value; mid += x.value * Number(hwiFill(b.beta, q0)) / 100; });
      const S = no.length < R0.length ? hwiSpan(drawsOf(had), vals, q0) : null, p2 = tot > 0 && no.length < R0.length ? el(out, "p") : null;
      if (p2) {
        p2.dataset.hwr = "1"; say(p2, base + " 가 " + pct(q0) + " 움직일 때 베타로 어림한 내 보유는 "); bold(p2, pct(mid / tot * 100) + " (" + gain(mid) + ")", tone(mid, 0.005));
        if (S && S.hi - S.lo < 0.005) say(p2, "입니다."); else if (S) { say(p2, ", 베타를 잰 오차까지 넣으면 "); bold(p2, pct(S.lo / tot * 100) + " ~ " + pct(S.hi / tot * 100)); say(p2, " ("); bold(p2, gain(S.lo) + " ~ " + gain(S.hi)); say(p2, ")입니다."); } else say(p2, "입니다. 일봉이 짧아 범위는 내지 못했습니다.");
        const cut = Object.keys(vals).filter(s => { const n = betaOf(s).beta * q0; return n < HWI.lo || n > HWI.hi; }); if (cut.length) say(p2, " " + cut.join(", ") + " 는 셈한 값이 " + HWI.lo + " ~ " + HWI.hi + "% 를 벗어나 그 끝 값으로 잘랐습니다.");
        if (no.length) say(p2, " " + no.join(", ") + " 는 베타가 없어 그대로라고 놓았습니다.");
      }
    }
    if (open && on) {
      if (noBeta.length) el(out, "p", "hww", "함께 가진 일봉이 " + HWI.min + "거래일보다 짧아 베타로 채우지 못한 종목: " + noBeta.join(", ") + " (빈칸은 그대로로 셈함)");
      el(out, "p", "hwf", "베타는 " + base + " 가 하루 1% 움직인 날 그 종목이 평균 몇 % 움직였는지를 지난 1년(252거래일, 짧으면 적힌 날 수)의 확정 종가로 잰 값입니다. 채우기는 " + base + " 변화 × 베타이고, 채운 뒤 고쳐 적어도 됩니다. 범위는 그 기간의 하루 등락을 5거래일씩 묶어 1,000번 다시 뽑아 잰 95% 범위로, 베타를 잰 오차만 담은 것입니다. 실제 결과가 이 안에 든다는 뜻이 아닙니다. " + (base === HWI.chip && BR.length ? base + " 종가는 저장된 " + (+BR[BR.length - 1].d.slice(5, 7)) + "/" + (+BR[BR.length - 1].d.slice(8, 10)) + " 까지의 값(Alpaca 일봉 종가, 배당 미반영)입니다. " : "") + "칸을 고쳐 적어도 이 어림 줄은 베타 그대로 셈합니다. 상관이 낮을수록 이 어림은 잘 맞지 않고, 회사 소식 · 급락 때나 여러 날에 걸친 움직임은 크게 다를 수 있습니다.");
    }
    if (open && !on) {
      const t = el(out, "table"), hr = el(el(t, "thead"), "tr"), tb = el(t, "tbody"), cols = e0 ? HWI.fx : [0]; t.setAttribute("aria-label", "주가와 환율이 바뀔 때 " + (e0 ? "원화로" : "달러로") + " 달라지는 금액");
      el(hr, "th", "", "주가").scope = "col"; cols.forEach(k => { const h = el(hr, "th", "", e0 ? (k ? "환율 " + pct(k) : "지금 환율") : "달러"); h.scope = "col"; if (e0) el(h, "small", "num", rate(Math.round(e0 * (1 + k / 100)))); });
      HWI.steps.forEach(s => { const tr = el(tb, "tr"); el(tr, "th", "num", s ? pct(s) : "그대로").scope = "row"; cols.forEach(k => {
        const e = k ? Math.round(e0 * (1 + k / 100)) : e0, C = hwiCalc(H.rows, sym, s, e0, e), n = C.won ? C.won.all : C.d, b = el(el(tr, "td"), "button", "num " + tone(n, C.won ? 0.5 : 0.005), C.won ? man(n) : gain(n)); b.type = "button"; b.dataset.hwc = s + "|" + k;
        b.setAttribute("aria-pressed", String((r || 0) === s && !Number.isNaN(f) && (k ? f === e : f == null)));
        b.addEventListener("click", () => { v.r = String(s); v.fx = k ? String(e) : ""; iR.value = v.r; iFx.value = v.fx; save(); safe(); });
        if (at === b.dataset.hwc) b.focus({ preventScroll: true });
      }); });
      el(out, "p", "hwf", "칸을 누르면 그 값이 위에 들어갑니다. 표는 " + who + (sym ? "만 바뀌고 나머지는 그대로라고" : "이 똑같은 %로 움직인다고") + " 놓고 " + (e0 ? "지금보다 원화로 " : "지금보다 달러로 ") + "달라지는 금액입니다.");
    }
    if (open) {
      if (H.miss.length) el(out, "p", "hww", "가격이 없어 뺀 종목: " + H.miss.join(", "));
      if (!e0) el(out, "p", "hww", fxBad ? "환율 자료(data/usdkrw.json)를 읽지 못해 달러로만 셈했습니다. 화면을 다시 열어 주세요." : "환율을 불러오는 중입니다.");
      el(out, "p", "hwf", (fx ? "지금 환율은 저장된 " + (+fx[0].slice(5, 7)) + "/" + (+fx[0].slice(8, 10)) + " 종가 " + rate(e0) + "입니다. " : "") + "평가 금액은 '내 보유 한눈에' 카드와 같은 값(지금 가격을 받았으면 그 가격, 아니면 가장 최근 종가)입니다. 주가 몫은 환율이 지금 그대로일 때의 차이, 환율 몫은 바뀐 뒤 달러 값 × 환율 차이입니다. 수수료 · 세금 · 배당은 넣지 않았습니다. " + (on ? "" : "실제로는 종목마다 다르게 움직이고, ") + "레버리지 ETF 는 더 크게 움직일 수 있습니다. 적은 숫자를 넣어 본 셈일 뿐 예측이나 매수·매도 추천이 아닙니다.");
    }
  }
  const safe = () => { try { paint(); } catch (e) { /* 이 카드가 실패해도 목록은 그대로 */ } };
  head.addEventListener("click", () => { open = !open; try { localStorage.setItem(KEY, open ? "1" : "0"); } catch (e) { /* 기억만 못 함 */ } safe(); });
  document.addEventListener("input", e => { if (e.target.dataset && e.target.dataset.hss) safe(); });
  if (typeof renderWatch === "function") { const w0 = renderWatch; renderWatch = function () { const x = w0.apply(this, arguments); safe(); return x; }; }
  const prev = onShow.watch; onShow.watch = function () { if (prev) prev(); safe(); };
  const noFx = () => { fxBad = true; safe(); };
  if (typeof window.krwFxFile === "function") window.krwFxFile().then(j => { const L = window.krwFxRows(j), x = L[L.length - 1]; if (x && x[1] > 0) { fx = x; safe(); } else noFx(); }).catch(noFx); else noFx();
  setInterval(() => { if (!document.hidden && currentTab === "watch") safe(); }, 3000);
  // 백업 되살리기(mybackup.js) · 다른 창에서 바꾼 값: 적은 칸을 저장된 값으로 다시 채운다
  addEventListener("storage", e => { if (e.key !== VAL && e.key !== VAL + "-each") return; try { v = hwiRead(localStorage.getItem(VAL)); ev = hwiEach(localStorage.getItem(VAL + "-each")); } catch (x) { return; } iR.value = v.r; iFx.value = v.fx; iQ.value = ev.q; noBeta = []; note = ""; again = false; eachFor = ""; painted = ""; safe(); });
  document.addEventListener("books-ready", safe);
})();
