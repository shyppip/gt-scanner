// holdgoal.js — 관심종목 탭 "내가 정한 비중에 맞추려면" 카드 (2026-12-22 18:32 개발 작업).
// 종목마다 원하는 비중(%)을 내가 적으면, 지금 비중과의 차이를 달러·주식 수로 셈한다. 두 가지로 볼 수 있다:
//   "더 넣는 돈으로만"(가진 것은 그대로 두고 새 돈을 목표보다 모자란 쪽부터 채움) / "옮겨서 맞추기"(넘치는 쪽을 줄여 모자란 쪽을 채움).
// 목표를 비워 둔 종목은 이 셈에서 뺀다(0 은 "하나도 안 갖기"라 빈칸과 다르다). 적은 비중의 합이 100 이 아니면 비율대로 100 으로 맞춰 셈하고 그렇게 했다고 알린다.
// 목표는 사용자가 적은 숫자뿐 — 비중을 권하거나 미리 채워 주지 않고, 사고팔라는 말·예측도 만들지 않는다(고정 규칙 1-6). 계좌와 이어지지 않고 어디로도 보내지 않는다. 커넥터는 부르지 않는다. 글자는 textContent 로만.
// 가격은 holdsum.js 의 hsmGet(보유한 종목), 안 가진 관심종목은 같은 순서(6시간 안 지금 가격 > 저장 종가). 값은 기기 저장 "hold-goal-v1"(mybackup.js 백업에도 들어감).
// (2026-12-24 22:31 개발 작업) "맞추면 흔들림은": 지금 비중과 맞춘 뒤 비중을 같은 날들의 저장 일봉에 대 보아 하루 흔들림·가장 나빴던 하루·종목별 흔들림 몫을 나란히 보인다(hgoShake, 셈은 holdrisk.js 의 hrkShare).
// holdmix.js 다음, mybackup.js 앞에 불러온다. hgoNum·hgoClean·hgoCalc·hgoShake 는 node 로 테스트할 수 있다.
const HGO_KEY = "hold-goal-v1";
// 칸에 적은 글자 → 0 이상 max 이하의 수, 비었으면 null, 못 읽으면 NaN
function hgoNum(t, max) { const s = String(t == null ? "" : t).replace(/[%,\s]/g, ""); if (!s) return null; return /^(\d+\.?\d*|\.\d+)$/.test(s) && +s <= max ? +s : NaN; }
// 아무 모양 → { goals: {티커: 글자}, cash: 글자(만 원), move: 옮겨서 맞추기, whole: 1주 단위 }
function hgoClean(j) {
  const x = j && typeof j === "object" ? j : {}, g = x.goals && typeof x.goals === "object" ? x.goals : {}, goals = {};
  Object.keys(g).sort().forEach(s => { if (/^[A-Z][A-Z0-9.\-]{0,9}$/.test(s) && typeof g[s] === "string" && g[s].trim()) goals[s] = g[s].trim().slice(0, 8); });
  return { goals, cash: typeof x.cash === "string" ? x.cash.trim().slice(0, 14) : "", move: x.move === true, whole: x.whole === true };
}
// rows = [{sym, px, value}](달러, 안 가졌으면 value 0), goals = {티커: 수}, cash = 더 넣는 돈(달러)
// → null(셈할 것 없음) 또는 { sum, base, total, rows:[{sym, px, goal(100 으로 맞춘 %), value, w, gap(%p), usd, sh, after, w2}], left(안 쓰고 남는 돈, 음수면 모자람), need(줄이지 않고 딱 맞추는 데 드는 새 돈, 못 맞추면 null) }
function hgoCalc(rows, goals, cash, move, whole) {
  const L = rows.filter(x => x.px > 0 && goals[x.sym] != null).map(x => ({ sym: x.sym, px: x.px, value: x.value, goal: goals[x.sym] })), sum = L.reduce((s, x) => s + x.goal, 0);
  const base = L.reduce((s, x) => s + x.value, 0), C = cash > 0 ? cash : 0, total = base + C; if (!L.length || !(sum > 0) || !(total > 0)) return null;
  L.forEach(x => { x.goal = x.goal / sum * 100; x.w = base > 0 ? x.value / base * 100 : 0; x.gap = x.w - x.goal; });
  let need = 0; L.forEach(x => { if (x.goal > 0) need = Math.max(need, x.value / x.goal * 100 - base); else if (x.value > 0) need = Infinity; });
  if (move) L.forEach(x => { x.usd = total * x.goal / 100 - x.value; });
  else {
    // 새 돈을 "목표 대비 채워진 정도(value/goal)"가 가장 낮은 쪽부터 채워 같은 높이 H 로 맞춘다: Σ max(0, goal·H − value) = C
    const A = L.filter(x => x.goal > 0).sort((a, b) => a.value / a.goal - b.value / b.goal); let v = 0, g = 0, H = 0;
    for (let i = 0; i < A.length; i++) { v += A[i].value; g += A[i].goal; H = (C + v) / g; if (i + 1 === A.length || H <= A[i + 1].value / A[i + 1].goal) break; }
    L.forEach(x => { x.usd = x.goal > 0 && C > 0 ? Math.max(0, x.goal * H - x.value) : 0; });
  }
  let used = 0; L.forEach(x => { x.sh = x.usd / x.px; if (whole) { x.sh = Math.trunc(x.sh + Math.sign(x.sh) * 1e-9); x.usd = x.sh * x.px; } x.after = x.value + x.usd; used += x.usd; });
  const end = L.reduce((s, x) => s + x.after, 0); L.forEach(x => { x.w2 = end > 0 ? x.after / end * 100 : 0; });
  const left = C - used; return { sum, base, total, rows: L, left: Math.abs(left) < 0.005 ? 0 : left, need: need === Infinity ? null : need < 0.005 ? 0 : need };
}
// L = [{sym, now, then}](비중이든 금액이든 비율만 쓴다), rowsOf(sym) → 일봉(옛날이 앞). 두 비중을 똑같은 날들(셈에 넣은 종목이 모두 가진 날)에 대 본다.
// → { ok:false, short } 또는 { ok, short(일봉이 짧아 뺀 종목), near·full:{ n, from, to, now, then }(하루 등락률의 표준편차 %, full 은 near 보다 길 때만), worst:{ now:{d, pct}, then:{d, pct} }, days, rows:[{sym, w1, w2, s1, s2}](금액 비중·흔들림 몫 %, near 기준) }
function hgoShake(L, rowsOf) {
  const K = typeof HRK === "object" ? HRK : require("./holdrisk.js").HRK, share = typeof hrkShare === "function" ? hrkShare : require("./holdrisk.js").hrkShare;
  const A = L.filter(x => x.now > 0 || x.then > 0).map(x => ({ sym: x.sym, now: x.now, then: x.then, R: (rowsOf(x.sym) || []).filter(r => r && !r.live && typeof r.d === "string" && isFinite(r.c) && r.c > 0) }));
  const short = A.filter(x => x.R.length < K.min + 1).map(x => x.sym), U = A.filter(x => x.R.length >= K.min + 1), sum = k => U.reduce((s, x) => s + x[k], 0), no = { ok: false, short };
  if (U.length < 2 || !(sum("now") > 0) || !(sum("then") > 0)) return no;
  U.forEach(x => { x.at = new Map(x.R.map(r => [r.d, r.c])); });
  const D = U[0].R.map(r => r.d).filter(d => U.every(x => x.at.has(d))).slice(-(K.days + 1)); if (D.length < K.min + 1) return no;
  const as = k => { const t = sum(k); return U.map(x => ({ sym: x.sym, value: x[k] / t * 100, at: x.at })); }, a = as("now"), b = as("then");   // 전체를 100 으로 두면 표준편차가 곧 %
  const pair = n => { const p = share(a, D, n), q = share(b, D, n); return p && q && p.sd > 1e-6 && q.sd > 1e-6 ? { n: p.n, from: p.from, to: p.to, now: p.sd, then: q.sd, p, q } : null; }, near = pair(K.near); if (!near) return no;
  const worst = V => { let m = null; for (let i = 1; i < D.length; i++) { const pct = V.reduce((s, x) => s + x.value * (x.at.get(D[i]) / x.at.get(D[i - 1]) - 1), 0); if (!m || pct < m.pct) m = { d: D[i], pct }; } return m; };
  const of = (P, s) => P.rows.find(x => x.sym === s), rows = U.map(x => { const p = of(near.p, x.sym), q = of(near.q, x.sym); return { sym: x.sym, w1: p.w, w2: q.w, s1: p.share, s2: q.share }; }).sort((x, y) => y.s1 - x.s1);
  return { ok: true, short, near, full: D.length - 1 > K.near ? pair(K.days) : null, days: D.length - 1, worst: { now: worst(a), then: worst(b) }, rows };
}
if (typeof module !== "undefined") module.exports = { hgoNum, hgoClean, hgoCalc, hgoShake };

if (typeof document !== "undefined" && typeof window !== "undefined") (function () {
  const form = document.getElementById("watchForm"); if (!form || typeof books === "undefined" || typeof watchItems !== "function" || typeof window.hsmGet !== "function") return;
  const OPEN = "watch-goal-open", B = "#hgo"; let open = window.innerWidth >= 820, more = false, S = hgoClean(null), saveOk = true, fx = null, fxBad = false, made = "", painted = "";
  try { const v = localStorage.getItem(OPEN); if (v != null) open = v === "1"; } catch (e) { /* 기억 못 해도 동작 */ }
  const read = () => { try { S = hgoClean(JSON.parse(localStorage.getItem(HGO_KEY))); } catch (e) { S = hgoClean(null); } };
  const save = () => { try { localStorage.setItem(HGO_KEY, JSON.stringify(S)); saveOk = true; } catch (e) { saveOk = false; } };
  read();
  const st = document.createElement("style");
  st.textContent = B + "{background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:6px 14px 12px;display:flex;flex-direction:column;gap:8px}" + B + "[hidden]," + B + " [hidden]{display:none!important}"
    + B + " .hgh{display:flex;align-items:center;justify-content:space-between;gap:10px;min-height:40px;width:100%;padding:0;text-align:left;font-size:15px;font-weight:600}" + B + " .hgh i{flex:0 0 auto;font-style:normal;font-size:12px;font-weight:400;color:var(--soft);border:1px solid var(--line);border-radius:999px;padding:4px 11px}"
    + B + " p{margin:0;font-size:13px;color:var(--soft);overflow-wrap:anywhere}" + B + " p b{font-weight:600;color:var(--ink)}" + B + " .hgw{color:var(--ma5)}" + B + " .hgf{font-size:11.5px;color:var(--muted)}" + B + " .hgin," + B + " .hgsay{display:flex;flex-direction:column;gap:8px}"
    + B + " .hgseg{display:grid;grid-template-columns:1fr 1fr;gap:6px}" + B + " .hgseg button{min-height:44px;padding:6px 8px;border-radius:12px;border:1px solid var(--line);font-size:13px;color:var(--soft)}" + B + " .hgseg button[aria-pressed=true]{background:var(--ink);color:var(--bg);border-color:var(--ink);font-weight:600}"
    + B + " ul{list-style:none;margin:0;padding:0;border-top:1px solid var(--line)}" + B + " li{border-bottom:1px solid var(--line);padding:9px 0;display:grid;grid-template-columns:minmax(0,1fr) 112px;gap:4px 12px;align-items:center}" + B + " li b{font-weight:600;font-size:14px}" + B + " li small{display:block;font-size:12px;color:var(--soft)}"
    + B + " .hgp{display:flex;align-items:center;gap:6px;font-size:13px;color:var(--soft)}" + B + " .hgp span{flex:0 0 auto;white-space:nowrap}" + B + " input[type=text]{font:inherit;font-size:16px;color:var(--ink);background:var(--bg);border:1px solid var(--line);border-radius:10px;padding:8px 10px;min-height:44px;width:100%;min-width:0;text-align:right}" + B + " input::placeholder{color:var(--muted)}" + B + " input:focus-visible{outline:2px solid var(--ma20);outline-offset:1px}" + B + " input[aria-invalid=true]{border-color:var(--ma5)}"
    + B + " .hgr{grid-column:1/-1;font-size:13px;color:var(--ink)}" + B + " .hgr:empty{display:none}" + B + " .hgbar{grid-column:1/-1;position:relative;height:6px;border-radius:3px;background:var(--bg)}" + B + " .hgbar i{display:block;height:100%;border-radius:3px;background:var(--ma20)}" + B + " .hgbar u{position:absolute;top:-3px;width:3px;height:12px;margin-left:-1.5px;border-radius:2px;background:var(--ma5)}"
    + B + " .hgcash{display:grid;grid-template-columns:minmax(0,1fr) 150px;gap:4px 12px;align-items:center;font-size:13px;color:var(--soft)}" + B + " .hgchk{display:flex;align-items:center;gap:8px;min-height:40px;font-size:13px;color:var(--soft)}" + B + " .hgchk input{width:20px;height:20px;margin:0;accent-color:var(--up)}" + B + " .hgbtn{display:flex;flex-wrap:wrap;gap:8px}"
    + B + " .hgsk{border-top:1px solid var(--line);padding-top:10px;display:flex;flex-direction:column;gap:8px}" + B + " .hgsk h3{margin:0;font-size:14px;font-weight:600}" + B + " .hgsk table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:13px}" + B + " .hgsk th," + B + " .hgsk td{padding:8px 0 8px 4px;text-align:right;vertical-align:top;border-bottom:1px solid var(--line);font-weight:500}" + B + " .hgsk thead th{font-size:12px;color:var(--soft)}" + B + " .hgsk th:first-child{text-align:left;padding-left:0}" + B + " .hgsk .hgt1 th:first-child{width:42%}" + B + " .hgsk .hgt2 th:first-child{width:24%}" + B + " .hgsk small{display:block;font-size:11px;font-weight:400;color:var(--muted);line-height:1.4}";
  document.head.appendChild(st);
  const el = (to, tag, cls, text) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; to.appendChild(x); return x; };
  const num = (v, k) => v.toLocaleString("en-US", { minimumFractionDigits: k, maximumFractionDigits: k }), usd = v => "$" + num(Math.abs(v), Math.abs(v) < 1000 ? 2 : 0), pct = v => num(v, 1) + "%", won = v => "약 " + num(Math.round(Math.abs(v)), 0) + "원", sh = v => Math.abs(v).toLocaleString("en-US", { maximumFractionDigits: Math.abs(v) < 1 ? 4 : 2 }) + "주";
  const box = document.createElement("section"); box.id = "hgo"; box.setAttribute("aria-label", "내가 정한 비중에 맞추려면"); box.hidden = true; form.before(box);
  const btn = (to, cls, t) => { const b = el(to, "button", cls, t); b.type = "button"; return b; };
  const head = btn(box, "hgh", "내가 정한 비중에 맞추려면"), arrow = el(head, "i"), top = el(box, "div", "hgsay"), inn = el(box, "div", "hgin");
  const seg = el(inn, "div", "hgseg"), add = btn(seg, "", "더 넣는 돈으로만"), move = btn(seg, "", "옮겨서 맞추기"); seg.setAttribute("role", "group"); seg.setAttribute("aria-label", "맞추는 방법");
  const cl = el(inn, "label", "hgcash", "더 넣을 돈"), cp = el(cl, "span", "hgp"), cash = el(cp, "input"); el(cp, "span", "", "만 원"); cash.type = "text"; cash.inputMode = "decimal"; cash.autocomplete = "off"; cash.maxLength = 14; cash.placeholder = "예: 100"; cash.id = "hgoCash";
  const list = el(inn, "ul"), say = el(inn, "div", "hgsay"), cb = el(inn, "label", "hgchk"), whole = el(cb, "input"), bt = el(inn, "div", "hgbtn"), fill = btn(bt, "wbtn", "지금 비중 적어 넣기"), others = btn(bt, "wbtn"), clear = btn(bt, "wbtn", "목표 지우기"), sk = el(inn, "div", "hgsk"), foot = el(inn, "p", "hgf");
  sk.id = "hgoShake"; sk.hidden = true; list.setAttribute("aria-label", "종목별 목표 비중"); say.setAttribute("aria-live", "polite"); whole.type = "checkbox"; cb.appendChild(document.createTextNode("소수점 없이 1주 단위로 셈하기"));
  // 안 가진 관심종목의 가격: 평균 단가 계산기와 같은 순서
  function price(sym) {
    const b = books[sym], last = b && b.rows ? b.rows.filter(r => r && !r.live && r.c > 0).pop() : null; let g = null; try { g = typeof window.watchNowGet === "function" ? window.watchNowGet(sym) : null; } catch (e) {}
    const B = typeof window.watchBarGet === "function" ? window.watchBarGet(sym) : null;
    return g && g.price > 0 && Date.now() - g.at <= AVC_NOW ? g.price : B ? B.px : last ? (typeof window.sphPx === "function" ? window.sphPx(sym, last) : last.c) : null;
  }
  // 가진 종목(내 순서) + 목표를 적어 둔 종목 + (버튼을 누르면) 안 가진 관심종목
  function rowsNow(H) {
    const mine = watchItems(order, W.docs).map(x => x.sym), own = new Map(H.rows.map(x => [x.sym, x])), all = mine.concat(H.rows.map(x => x.sym).filter(s => !mine.includes(s))); Object.keys(S.goals).forEach(s => { if (!all.includes(s)) all.push(s); });
    const L = all.map(s => ({ sym: s, px: own.has(s) ? own.get(s).px : price(s), value: own.has(s) ? own.get(s).value : 0, own: own.has(s) }));
    return { L: L.filter(x => x.own || S.goals[x.sym] || (more && x.px > 0 && !H.miss.includes(x.sym))), spare: L.filter(x => !x.own && !S.goals[x.sym] && x.px > 0 && !H.miss.includes(x.sym)).length };
  }
  // 줄(입력칸)은 종목 목록이 바뀔 때만 새로 만든다 — 1분마다 오는 가격 때문에 적던 칸이 사라지지 않게
  function lines(L) {
    const k = L.map(x => x.sym).join(); if (k === made) return; const f = document.activeElement, had = f && f.dataset ? f.dataset.hgs : ""; made = k; list.textContent = "";
    L.forEach(x => { const li = el(list, "li"), n = el(li, "div"); li.dataset.hgl = x.sym; el(n, "b", "", x.sym); el(n, "small", "num hgn"); const p = el(li, "span", "hgp"), i = el(p, "input"); el(p, "span", "", "%"); i.type = "text"; i.inputMode = "decimal"; i.autocomplete = "off"; i.maxLength = 8; i.placeholder = "목표"; i.dataset.hgs = x.sym; i.value = S.goals[x.sym] || ""; i.setAttribute("aria-label", x.sym + " 목표 비중 %");
      const bar = el(li, "div", "hgbar"); el(bar, "i"); el(bar, "u"); bar.setAttribute("aria-hidden", "true"); el(li, "div", "num hgr"); if (had === x.sym) i.focus({ preventScroll: true }); });
  }
  function paint() {
    const H = window.hsmGet(); if (!H || !H.rows.length) { box.hidden = true; painted = ""; return; }
    const R0 = rowsNow(H), L = R0.L, G = {}, bad = [], noPx = []; L.forEach(x => { const v = hgoNum(S.goals[x.sym], 100); if (Number.isNaN(v)) bad.push(x.sym); else if (v != null) { if (x.px > 0) G[x.sym] = v; else noPx.push(x.sym); } });
    const cw = hgoNum(S.cash, 1e7), cashBad = Number.isNaN(cw), C = cw > 0 && fx ? cw * 10000 / fx[1] : 0, n = Object.keys(G).length, R = bad.length || cashBad ? null : hgoCalc(L, G, C, S.move, S.whole);
    box.hidden = false; const key = JSON.stringify([open, more, S, saveOk, fx, fxBad, H.miss, L.map(x => [x.sym, x.px, x.value, ((books[x.sym] || {}).rows || []).length]), R0.spare]); if (key === painted) return; painted = key;
    head.setAttribute("aria-expanded", String(open)); arrow.textContent = open ? "접기" : "펼치기"; inn.hidden = !open; top.textContent = "";
    const bold = (p, t) => el(p, "b", "num", t), put = (p, t) => p.appendChild(document.createTextNode(t));
    if (bad.length || cashBad) el(top, "p", "hgw", "숫자를 다시 확인해 주세요: " + bad.map(s => s + " 목표(0~100)").concat(cashBad ? ["더 넣을 돈"] : []).join(", "));
    else if (!n) el(top, "p", "", "종목마다 내가 원하는 비중(%)을 적으면 지금과 얼마나 다른지, 맞추려면 몇 주·얼마인지 셈합니다." + (open ? "" : " 펼쳐서 적을 수 있습니다."));
    else if (!R) el(top, "p", "hgw", "목표 비중이 모두 0이라 셈할 수 없습니다.");
    else if (n === 1) el(top, "p", "", "목표를 하나만 적었습니다. 두 종목 이상 적어야 서로 견줄 수 있습니다.");
    else { const T = R.rows.slice().sort((a, b) => Math.abs(b.gap) - Math.abs(a.gap))[0], p = el(top, "p"); if (Math.abs(T.gap) < 0.05) put(p, "지금 비중이 적어 둔 목표와 같습니다."); else { put(p, "목표와 가장 다른 종목은 "); bold(p, T.sym); put(p, ": 지금 "); bold(p, pct(T.w)); put(p, ", 목표 " + pct(T.goal) + " ("); bold(p, pct(Math.abs(T.gap)).replace("%", "%p") + (T.gap > 0 ? " 많음" : " 적음")); put(p, ")"); } }
    // 넣을 돈도 없고 옮기지도 않으면 맞춘 뒤가 지금과 같으므로 목표 비중 자체를 대 본다
    const act = S.move || C > 0, K = R && n > 1 && R.base > 0 ? hgoShake(R.rows.map(x => ({ sym: x.sym, now: x.w, then: act ? x.w2 : x.goal })), s => (books[s] || {}).rows) : null, aim = act ? "맞춘 뒤 비중" : "목표 비중", sd = v => "±" + num(v, 2) + "%";
    const turn = p => { const N = K.near, d = (N.then / N.now - 1) * 100; put(p, "최근 " + N.n + "거래일에 대 보면 하루 흔들림은 지금 비중 "); bold(p, sd(N.now)); put(p, ", " + aim + " "); bold(p, sd(N.then)); put(p, Math.abs(d) < 1 ? " — 거의 같습니다." : " — " + num(Math.abs(d), 0) + "% " + (d < 0 ? "작습니다." : "큽니다.")); };
    if (K && K.ok && !open) turn(el(top, "p"));
    if (!open) return;
    shake(K, aim, turn, sd);
    lines(L); add.setAttribute("aria-pressed", String(!S.move)); move.setAttribute("aria-pressed", String(S.move)); if (document.activeElement !== cash && cash.value !== S.cash) cash.value = S.cash; cash.setAttribute("aria-invalid", String(cashBad)); whole.checked = S.whole;
    const ok = R && n > 1, by = new Map(ok ? R.rows.map(x => [x.sym, x]) : []);
    [...list.children].forEach(li => {
      const s = li.dataset.hgl, x = L.find(y => y.sym === s), r = by.get(s), bar = li.querySelector(".hgbar"), i = li.querySelector("input"); i.setAttribute("aria-invalid", String(bad.includes(s))); if (document.activeElement !== i && i.value !== (S.goals[s] || "")) i.value = S.goals[s] || "";
      li.querySelector(".hgn").textContent = !(x.px > 0) ? "가격을 몰라 뺌" : (x.value > 0 ? usd(x.value) + " · " : "안 가짐 · ") + (r ? "지금 " + pct(r.w) : (ok ? "이 셈에서 뺌 · " : "") + "전체의 " + pct(x.value / H.value * 100));
      bar.hidden = !r; if (r) { bar.firstChild.style.width = Math.min(100, r.w) + "%"; bar.lastChild.style.left = Math.min(100, r.goal) + "%"; }
      const go = r && (S.move || C > 0), zero = go && Math.abs(r.sh) < 0.00005;
      li.querySelector(".hgr").textContent = !go ? "" : zero ? (r.usd || Math.abs(r.gap) < 0.05 || (!S.move && r.gap > 0) ? "그대로" : S.move ? "1주가 안 돼 그대로" : "이 돈으로는 그대로(더 모자란 종목 먼저)") + " · 맞춘 뒤 " + pct(r.w2) : (r.usd > 0 ? "모자란 만큼 +" : "넘치는 만큼 \u2212") + sh(r.sh) + " (" + usd(r.usd) + ") · 맞춘 뒤 " + pct(r.w2);
    });
    say.textContent = "";
    if (ok) {
      if (Math.abs(R.sum - 100) > 0.05) el(say, "p", "hgw", "적은 목표의 합이 " + pct(R.sum) + "입니다. 비율은 그대로 두고 합이 100%가 되게 맞춰 셈했습니다.");
      const out = L.filter(x => x.own && !(x.sym in G)).map(x => x.sym); if (out.length) el(say, "p", "", "목표를 비워 둔 " + out.join(", ") + "은(는) 셈에서 뺐습니다. 비중은 목표를 적은 종목끼리의 비중입니다. 하나도 안 갖겠다면 0을 적으세요.");
      if (cw > 0 && !fx) el(say, "p", "hgw", fxBad ? "환율 자료를 읽지 못해 더 넣을 돈은 빼고 셈했습니다." : "환율을 읽는 중이라 더 넣을 돈은 아직 셈하지 않았습니다.");
      if (!S.move) {
        const p = el(say, "p");
        if (!(C > 0)) put(p, "더 넣을 돈을 적으면 목표보다 모자란 종목부터 채웠을 때 몇 주인지 나옵니다. ");
        if (R.need == null) put(p, "목표를 0으로 적은 종목을 갖고 있어 새 돈만으로는 딱 맞출 수 없습니다.");
        else if (R.need === 0 || R.need <= C + 0.005) put(p, C > 0 && R.need > 0 ? "이 돈이면 가진 것을 줄이지 않고도 목표에 맞출 수 있습니다." : "지금도 목표와 맞습니다.");
        else { put(p, "가진 것을 줄이지 않고 딱 맞추려면 새 돈이 모두 "); bold(p, usd(R.need) + (fx ? " (" + won(R.need * fx[1]) + ")" : "")); put(p, " 듭니다."); }
      }
      if (S.whole && R.left && (S.move || C > 0)) el(say, "p", "", "1주 단위로 잘라 " + (R.left > 0 ? "쓰지 않고 남는 돈" : "모자라는 돈") + "이 " + usd(R.left) + (fx ? " (" + won(R.left * fx[1]) + ")" : "") + "입니다. 그래서 맞춘 뒤 비중이 목표와 조금 다릅니다.");
      if (S.move && R.rows.some(x => x.usd < -0.005)) el(say, "p", "", "줄이는 쪽에는 양도소득세·수수료가 따로 듭니다(여기서는 셈하지 않음). 세금은 위 \"지금 모두 판다면 세금은\" 카드에서 종목별로 볼 수 있습니다.");
    }
    if (noPx.length || H.miss.length) el(say, "p", "hgw", "가격을 몰라 뺀 종목: " + [...new Set(noPx.concat(H.miss))].join(", "));
    others.hidden = !more && !R0.spare; others.textContent = more ? "안 가진 종목 감추기" : "안 가진 관심종목도 보기"; others.setAttribute("aria-pressed", String(more)); clear.disabled = !Object.keys(S.goals).length && !S.cash;
    foot.textContent = "내가 적은 숫자로 셈만 할 뿐 어떤 비중이 좋다는 뜻이 아니며, 매수·매도 추천이 아닙니다. 파란 막대는 지금 비중, 노란 눈금은 목표입니다. 가격은 위 \"내 보유 한눈에\"와 같습니다(6시간 안에 받은 지금 가격, 없으면 가장 최근 종가). " + (fx ? "원화는 " + fx[0] + " 환율 " + fx[1].toLocaleString("en-US") + "원으로 바꾼 값. " : "") + "적은 목표는 " + (saveOk ? "이 기기에만 저장됩니다." : "이 기기에 저장하지 못했습니다(화면을 닫으면 사라짐).");
  }
  // "맞추면 흔들림은" — 지금 비중과 맞춘 뒤 비중을 같은 날들에 대 본 표 두 개
  function shake(K, aim, turn, sd) {
    sk.textContent = ""; sk.hidden = !K; if (!K) return; el(sk, "h3", "", "맞추면 흔들림은");
    if (!K.ok) { el(sk, "p", "", "함께 견줄 저장 일봉이 모자라 셈할 수 없습니다" + (K.short.length ? "(일봉이 짧거나 없음: " + K.short.join(", ") + ")" : "") + "."); return; }
    turn(el(sk, "p"));
    const sg = v => (v < 0 ? "\u2212" : "+") + num(Math.abs(v), 1) + "%", whole = v => (Math.round(v) < 0 ? "\u2212" : "") + num(Math.abs(Math.round(v)), 0) + "%", ymd = d => d.slice(2).replace(/-/g, "/"), to = (x, y) => whole(x) + " → " + whole(y);
    const table = (cls, name, cols) => { const t = el(sk, "table", cls), h = el(el(t, "thead"), "tr"); t.setAttribute("aria-label", name); cols.forEach(c => { el(h, "th", "", c).scope = "col"; }); return el(t, "tbody"); };
    const line = (tb, name, small, cells) => { const tr = el(tb, "tr"), th = el(tr, "th", "", name); th.scope = "row"; if (small) el(th, "small", "", small); cells.forEach(([v, s]) => { const td = el(tr, "td", "num", v); if (s) el(td, "small", "num", s); }); };
    const a = table("hgt1", "지금 비중과 " + aim + "의 하루 흔들림", ["", "지금 비중", aim]);
    line(a, "하루 흔들림", "최근 " + K.near.n + "거래일", [[sd(K.near.now)], [sd(K.near.then)]]); if (K.full) line(a, "하루 흔들림", K.full.n + "거래일", [[sd(K.full.now)], [sd(K.full.then)]]);
    line(a, "가장 나빴던 하루", K.days + "거래일 가운데", [K.worst.now, K.worst.then].map(x => [sg(x.pct), ymd(x.d)]));
    const b = table("hgt2", "종목별 금액 비중과 흔들림 몫", ["종목", "금액 비중", "흔들림 몫"]); K.rows.forEach(x => line(b, x.sym, "", [[to(x.w1, x.w2)], [to(x.s1, x.s2)]]));
    if (K.short.length) el(sk, "p", "hgw", "일봉이 짧거나 없어 이 견줌에서 뺀 종목: " + K.short.join(", ") + ". 나머지 종목끼리의 비중으로 셈했습니다.");
    el(sk, "p", "hgf", "흔들림은 하루 등락률의 표준편차라 오른 날과 내린 날이 모두 들어가고, 작다고 더 좋은 비중이라는 뜻이 아닙니다(수익은 견주지 않음). 흔들림 몫은 최근 " + K.near.n + "거래일 기준이며 모두 더하면 100%입니다. 두 비중을 똑같은 날들(" + K.near.to + " 확정 종가까지, 분할 조정, 배당·환율 미반영)에 대 본 지난 기록이고 앞으로도 그렇다는 뜻이 아닙니다.");
  }
  function safe() { try { paint(); } catch (e) { /* 이 카드가 실패해도 목록은 그대로 */ } }
  head.addEventListener("click", () => { open = !open; try { localStorage.setItem(OPEN, open ? "1" : "0"); } catch (e) { /* 기억만 못 함 */ } safe(); });
  box.addEventListener("input", e => { const t = e.target; if (t === cash) S.cash = t.value.trim().slice(0, 14); else if (t === whole) S.whole = t.checked; else if (t.dataset.hgs) { if (t.value.trim()) S.goals[t.dataset.hgs] = t.value.trim().slice(0, 8); else delete S.goals[t.dataset.hgs]; } else return; save(); safe(); });
  [[add, false], [move, true]].forEach(([b, v]) => b.addEventListener("click", () => { S.move = v; save(); safe(); }));
  fill.addEventListener("click", () => { const H = window.hsmGet(); if (!H) return; S.goals = {}; H.rows.forEach(x => { S.goals[x.sym] = String(Math.round(x.w * 10) / 10); }); save(); safe(); });
  others.addEventListener("click", () => { more = !more; safe(); });
  clear.addEventListener("click", () => { S.goals = {}; S.cash = ""; save(); safe(); });
  addEventListener("storage", e => { if (e.key === HGO_KEY) { read(); safe(); } });   // 되살리기(mybackup.js)·다른 창에서 바뀐 값
  document.addEventListener("input", e => { if (e.target.dataset && e.target.dataset.hss) safe(); });
  if (typeof renderWatch === "function") { const w0 = renderWatch; renderWatch = function () { const v = w0.apply(this, arguments); safe(); return v; }; }
  const prev = onShow.watch; onShow.watch = function () { if (prev) prev(); safe(); };
  if (typeof window.krwFxFile === "function") window.krwFxFile().then(j => { const L = window.krwFxRows(j), x = L[L.length - 1]; if (x && x[1] > 0) fx = x; else fxBad = true; safe(); }).catch(() => { fxBad = true; safe(); }); else fxBad = true;
  setInterval(() => { if (!document.hidden && currentTab === "watch") safe(); }, 3000);
  document.addEventListener("books-ready", safe);
})();
