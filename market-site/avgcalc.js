// avgcalc.js — 차트 탭 "평균 단가 계산기" 칸 (2026-12-22 개발 작업).
// 내가 가진 평균 단가·주식 수와 더 살 가격·주식 수를 적으면: 새 평균 단가, 더 드는 돈(달러·원), 본전까지 필요한 등락이 어떻게 바뀌는지,
// 그리고 주가가 −20~+20% 움직였을 때 손익을 "안 살 때 / 살 때" 나란히 셈한다(더 사면 내릴 때 손실도 커지는 것을 함께 보인다).
// 거꾸로, 원하는 평균 단가를 적으면 몇 주가 더 필요한지 셈한다. 더하기·나누기일 뿐 — 살지 말지·얼마에 살지는 말하지 않는다(고정 규칙 1-6).
// 적은 값은 이 기기(localStorage "avg-calc-v1")에만 남고 어디로도 보내지 않는다. 계좌와 이어지지 않는다. 커넥터는 부르지 않는다. 글자는 textContent 로만 넣는다.
// holdview.js 다음에 불러온다. avcNum·avcCalc·avcNeed·avcClean 은 node 로 테스트할 수 있다.
const AVC_KEY = "avg-calc-v1", AVC_F = ["avg", "qty", "buy", "add", "goal"], AVC_MOVES = [-20, -10, 0, 10, 20], AVC_NOW = 6 * 3600000;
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
// 저장된 글자 → {티커: {avg, qty, buy, add, goal}} (글자 그대로, 20자까지). 모르는 모양은 버린다
function avcClean(text) {
  let j = null; const out = {}; try { j = JSON.parse(text); } catch (e) { return out; }
  if (!j || typeof j !== "object" || Array.isArray(j)) return out;
  Object.keys(j).forEach(s => { const v = j[s]; if (!/^[A-Z][A-Z0-9.\-]{0,9}$/.test(s) || !v || typeof v !== "object") return;
    const o = {}; AVC_F.forEach(k => { if (typeof v[k] === "string" && v[k].trim()) o[k] = v[k].slice(0, 20); }); if (Object.keys(o).length) out[s] = o; });
  return out;
}
if (typeof module !== "undefined") module.exports = { avcNum, avcCalc, avcNeed, avcClean };

if (typeof document !== "undefined" && typeof window !== "undefined") (function () {
  let map = {}, saveOk = true, shown = "", key = "", fx = null;
  try { map = avcClean(localStorage.getItem(AVC_KEY)); } catch (e) { saveOk = false; }
  const save = () => { try { localStorage.setItem(AVC_KEY, JSON.stringify(map)); saveOk = true; } catch (e) { saveOk = false; } };
  const add = (to, tag, text, c) => { const x = document.createElement(tag); if (c) x.className = c; if (text != null) x.textContent = text; to.appendChild(x); return x; };
  const usd = v => (v < 0 ? "\u2212" : "") + "$" + Math.abs(v).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const gain = v => (Math.abs(v) < 0.005 ? "$0" : (v < 0 ? "\u2212" : "+") + "$" + Math.abs(v).toLocaleString("en-US", { maximumFractionDigits: Math.abs(v) < 1000 ? 2 : 0 }));
  const pct = v => (Math.abs(v) < 0.05 ? "" : v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(1) + "%", tone = v => (Math.abs(v) < 0.005 ? "" : v < 0 ? "down" : "up");
  const sh = v => v.toLocaleString("en-US", { maximumFractionDigits: 4 }) + "주", won = v => "약 " + Math.round(v).toLocaleString("en-US") + "원";
  const F = [["avg", "내 평균 단가 ($)", "예: 120.50"], ["qty", "가진 주식 수", "예: 10"], ["buy", "더 살 가격 ($)", ""], ["add", "더 살 주식 수", "예: 5"], ["goal", "원하는 평균 단가 ($, 안 적어도 됨)", ""]];
  const NAME = { avg: "내 평균 단가", qty: "가진 주식 수", buy: "더 살 가격", add: "더 살 주식 수", goal: "원하는 평균 단가" };
  // 셈에 쓰는 가격: 이 화면이 1분마다 받아 둔 지금 가격(6시간 안) > 저장된 마지막 종가
  function ref(sym) {
    const b = books[sym], rows = b && b.rows ? b.rows.filter(r => r && !r.live && r.c > 0) : [], last = rows[rows.length - 1];
    let g = null; try { g = typeof window.watchNowGet === "function" ? window.watchNowGet(sym) : null; } catch (e) {}
    if (g && g.price > 0 && Date.now() - g.at <= AVC_NOW) { const k = new Date(g.at + 9 * 3600000).toISOString(); return { px: g.price, name: "지금 가격", from: k.slice(5, 10).replace("-", "/") + " " + k.slice(11, 16) + " 한국시간에 받음" }; }
    return last ? { px: last.c, name: "마지막 종가", from: last.d + " 확정 종가" } : null;
  }
  function make() {
    const st = document.createElement("style"), B = "#chartAvc";
    st.textContent = B + "{align-items:stretch}" + B + " .avbig{font-size:15px;color:var(--ink);font-weight:500}" + B + " .avform{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin:4px 0}" + B + " .avform label{display:flex;flex-direction:column;justify-content:flex-end;gap:4px;font-size:12px;color:var(--soft);min-width:0}" + B + " .avform label:last-child{grid-column:1/-1}"
      + B + " input{font:inherit;font-size:16px;color:var(--ink);background:var(--bg);border:1px solid var(--line);border-radius:10px;padding:8px 10px;min-height:44px;width:100%;min-width:0}" + B + " input::placeholder{color:var(--muted)}" + B + " input:focus-visible{outline:2px solid var(--ma20);outline-offset:1px}" + B + " input[aria-invalid=true]{border-color:var(--ma5)}"
      + B + " .avout{display:flex;flex-direction:column;gap:6px}" + B + " .avout p:empty{display:none}" + B + " table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:13px;margin:4px 0}" + B + " th," + B + " td{padding:7px 2px;text-align:right;border-bottom:1px solid var(--line);font-weight:500;overflow-wrap:anywhere}" + B + " thead th{font-size:12px;color:var(--soft)}" + B + " th:first-child{text-align:left;width:36%}" + B + " th small{display:block;font-size:10.5px;font-weight:400;color:var(--muted)}"
      + B + " .wbtn{align-self:flex-start}";
    document.head.appendChild(st);
    const box = document.createElement("section"); box.id = "chartAvc"; box.className = "cdd"; box.setAttribute("aria-label", "평균 단가 계산기");
    box.addEventListener("input", e => { const k = e.target.dataset && e.target.dataset.avc; if (!k || !shown) return;
      const o = map[shown] || {}; if (e.target.value.trim()) o[k] = e.target.value.slice(0, 20); else delete o[k];
      if (Object.keys(o).length) map[shown] = o; else delete map[shown]; save(); results(box); });
    box.addEventListener("click", e => { if (!e.target.closest("[data-avclr]") || !shown) return; delete map[shown]; save(); box.querySelectorAll("input").forEach(i => { i.value = ""; }); results(box); const f = box.querySelector("input"); if (f) f.focus({ preventScroll: true }); });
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
      const out = add(box, "div", null, "avout"); out.setAttribute("aria-live", "polite");
      const clr = add(box, "button", "이 종목 지우기", "wbtn"); clr.type = "button"; clr.dataset.avclr = "1";
      const all = add(box, "button", "내 보유 한눈에 보기", "wbtn"); all.type = "button"; all.id = "chartAvcGo";   // 누르면 holdsum.js 가 관심종목 탭의 카드로 데려간다
      add(box, "small", "", "avfoot");
    }
    results(box);
  }
  function results(box) {
    const sym = shown, P = ref(sym), big = box.querySelector(".avbig"), out = box.querySelector(".avout"), foot = box.querySelector(".avfoot"), v = {}, bad = []; if (!P) { box.hidden = true; return; }
    key = sym + "|" + P.px + "|" + P.from + "|" + (fx ? fx[0] : "");
    box.querySelectorAll("input").forEach(i => { const k = i.dataset.avc, n = avcNum(i.value); v[k] = n; const no = n !== null && !(n > 0); if (no) bad.push(NAME[k]); i.setAttribute("aria-invalid", String(no)); if (k === "buy") i.placeholder = "비우면 " + usd(P.px); });
    box.querySelector("[data-avclr]").disabled = !map[sym];
    out.textContent = ""; big.textContent = "";
    foot.textContent = "셈에 쓴 가격: " + P.name + " " + usd(P.px) + " (" + P.from + "). " + (fx ? "원화는 " + fx[0] + " 환율 " + fx[1].toLocaleString("en-US") + "원으로 바꾼 값. " : "") + "수수료·환전 비용·세금·배당은 넣지 않았습니다. 적은 값은 " + (saveOk ? "이 기기에만 저장되며 다른 기기에서는 보이지 않습니다. " : "이 기기에 저장하지 못했습니다(화면을 닫으면 사라짐). ") + "계좌와 이어지지 않으며, 적은 숫자로 셈만 할 뿐 매수·매도 추천이 아닙니다.";
    if (bad.length) { big.textContent = "숫자를 다시 확인해 주세요"; add(out, "p", bad.join("·") + " 칸은 0보다 큰 숫자만 적을 수 있습니다.", "cddw"); return; }
    const R = avcCalc({ avg: v.avg, qty: v.qty, px: P.px, buy: v.buy, add: v.add });
    if (!R) { big.textContent = "더 사면 평균 단가가 얼마가 되는지 셈합니다"; add(out, "p", "내 평균 단가와 가진 주식 수를 적으면 지금 손익과 본전까지 필요한 등락이 나옵니다."); return; }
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
  }
  window.paintChartAvc = paint;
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
  setInterval(() => { if (document.hidden || typeof currentTab === "undefined" || currentTab !== "chart" || !shown) return; const P = ref(shown); if (P && key !== shown + "|" + P.px + "|" + P.from + "|" + (fx ? fx[0] : "")) again(); }, 3000);
})();
