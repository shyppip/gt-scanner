// buyplan.js — 차트 탭 "평균 단가 계산기" 칸 안의 "여러 번 나눠 산다면" 묶음 (2026-12-25 개발 작업).
// 쓸 돈을 2~5번으로 나눠, 주가가 처음 가격에서 정한 %만큼 내려갈 때마다 산다고 놓고: 번마다 살 가격 · 주식 수 · 드는 돈 · 거기까지의 평균 단가,
// 처음에 한 번에 다 샀을 때와의 손익 견줌(내려가지 않고 오르면 나눠 산 쪽이 덜 버는 것도 함께), 그리고 저장 일봉에서 그 가격까지 내려간 적이 얼마나 되는지를 보인다.
// 처음 가격 = 계산기의 "더 살 가격"(비우면 지금 가격), 돈 = "쓸 돈으로 몇 주?" 칸, 이미 가진 것 = "내 평균 단가 · 가진 주식 수". 모두 avgcalc.js 의 window.avcPlanIn 으로 읽기만 한다.
// 지난 기록은 겹치는 날 전체와 겹치지 않는 날(h 거래일 간격)을 따로 세고, 윌슨 95% 구간은 겹치지 않는 날이 10번 이상일 때만(고정 규칙 7-4 · 7-5).
// 어느 가격에 사라 · 몇 번에 나눠라 고 말하지 않는다(고정 규칙 1-6). 커넥터는 부르지 않는다. 글자는 textContent 로만 넣는다.
// 고른 값은 이 기기 localStorage "chart-buyplan" 하나(예 "3|10|same|0|21" = 횟수|간격 %|나누는 법|소수점|기간)에 남고 mybackup.js BAK_PICKS 로 백업된다.
// 2026-12-25 06:2x: "수수료 · 환전 비용까지 넣기". 켜고 끄기는 계산기의 #avcFee 하나를 같이 쓰고(따로 저장하지 않음), 비율은 avcPlanIn 의 cost(window.slpRates)로 읽기만 한다. 셈은 avcFee 와 같다: k = (1+살 때)(1+환전), g = (1−팔 때)(1−환전), 본전 = 평균 × k ÷ g. 끄면 k = g = 1 이라 전과 같다.
// reach.js(rchRows) · volspike.js(vspApart · vspWilson) · avgcalc.js 다음에 불러온다. bplRead · bplPlan · bplCase · bplHit 는 node 로 테스트할 수 있다.
const BPL_KEY = "chart-buyplan", BPL_N = [2, 3, 4, 5], BPL_GAP = [3, 5, 10, 15, 20], BPL_HOW = [["same", "같은 돈씩"], ["qty", "같은 주식 수씩"], ["more", "뒤로 갈수록 많이"]], BPL_H = [["1개월", 21], ["3개월", 63]], BPL_MIN = 20, BPL_NMIN = 10;
// 저장된 글자 → {n, gap, how, frac, h}. 모르는 값이 하나라도 있으면 처음 값
function bplRead(t) {
  const a = String(t == null ? "" : t).split("|"), o = { n: +a[0], gap: +a[1], how: a[2], frac: a[3] === "1", h: +a[4] };
  return a.length === 5 && BPL_N.includes(o.n) && BPL_GAP.includes(o.gap) && BPL_HOW.some(x => x[0] === o.how) && BPL_H.some(x => x[1] === o.h) ? o : { n: 3, gap: 10, how: "same", frac: false, h: 21 };
}
// px = 처음 가격, usd = 쓸 돈(달러), own = {avg, qty}(없으면 null). 주식 수는 1주 단위 또는 소수점 넷째 자리에서 내림
// c = {b, f, s} 비율(%)을 주면 살 때 비용까지 쓸 돈 안에서 낸다(spend 에 들어감). avg 는 비용을 뺀 산 가격의 평균, be = 비용까지 본전인 주가
// → {rows: [{k, down, p, n, spend, qty, avg, be, pct}], spend, left, last, once: {n, spend}, k, g, fee}. avg 는 이미 가진 것까지, pct = 그 가격에 모두 팔 때 넣은 돈 대비 손익. 한 주도 못 산 번은 n 0. fee = 새로 살 때 비용 합계
function bplPlan({ px, usd, n, gap, how, frac, own, c }) {
  if (!(px > 0) || !(usd > 0) || !(n >= 2) || !(gap > 0) || gap * (n - 1) >= 100 || (c && ![c.b, c.f, c.s].every(v => typeof v === "number" && v >= 0 && v < 100))) return null;
  const K = c ? (1 + c.b / 100) * (1 + c.s / 100) : 1, G = c ? (1 - c.f / 100) * (1 - c.s / 100) : 1;
  const cut = x => (frac ? Math.floor(x * 1e4 + 1e-6) / 1e4 : Math.floor(x + 1e-9)), P = Array.from({ length: n }, (_, i) => px * (1 - gap * i / 100)), sum = P.reduce((s, p) => s + p, 0), tri = n * (n + 1) / 2;
  let qty = own ? own.qty : 0, cost = own ? own.avg * own.qty : 0, spend = 0;
  const rows = P.map((p, i) => { const m = cut(how === "qty" ? usd / (sum * K) : usd * (how === "more" ? (i + 1) / tri : 1 / n) / (p * K)); qty += m; cost += m * p; spend += m * p * K; return { k: i + 1, down: gap * i, p, n: m, spend: m * p * K, qty, avg: qty > 0 ? cost / qty : null, be: qty > 0 ? cost / qty * K / G : null, pct: qty > 0 ? (p * qty * G / (cost * K) - 1) * 100 : null }; });
  const one = cut(usd / (px * K)); return { rows, spend, left: Math.max(0, usd - spend), last: P[n - 1], once: { n: one, spend: one * px * K }, k: K, g: G, fee: spend * (1 - 1 / K) };
}
// 새로 산 것만의 손익(이미 가진 것은 두 쪽이 같아 뺀다). done = 몇 번째까지 샀는지, p = 그때 주가 → {split, once}. 비용을 넣었으면 살 때 · 팔 때 비용을 모두 뺀 손익
function bplCase(L, done, p) { return { split: L.rows.slice(0, done).reduce((s, r) => s + r.n * (p * L.g - r.p * L.k), 0), once: L.once.n * p * L.g - L.once.spend }; }
// 저장 일봉의 날마다 그날 종가를 처음 가격으로 놓고, 다음 날부터 h 거래일 안의 가장 낮은 장중 저가가 각 번의 가격에 닿았는지 센다
// → {ok, n, from, to, last, apart, rows: [{k, down, hit, ahit, ci}]} (k 는 2 부터). 셀 날이 BPL_MIN 보다 적으면 ok false
function bplHit(rows, n, gap, h) {
  const T = typeof vspApart === "function" ? { vspApart, vspWilson } : require("./volspike.js"), get = typeof rchRows === "function" ? rchRows : require("./reach.js").rchRows, R = get(rows), D = [];
  for (let i = 0; i + h < R.length; i++) { let lo = Infinity; for (let k = i + 1; k <= i + h; k++) if (R[k].l < lo) lo = R[k].l; D.push({ i, r: lo / R[i].c }); }
  if (D.length < BPL_MIN) return { ok: false, n: D.length };
  const ap = new Set(T.vspApart(D.map(x => x.i), h)), A = D.filter(x => ap.has(x.i)), out = [];
  for (let k = 1; k < n; k++) { const lim = (1 - gap * k / 100) * (1 + 1e-9), hit = L => L.filter(x => x.r <= lim).length, a = hit(A); out.push({ k: k + 1, down: gap * k, hit: hit(D), ahit: a, ci: A.length >= BPL_NMIN ? T.vspWilson(a, A.length) : null }); }
  return { ok: true, n: D.length, from: R[0].d, to: R[D.length - 1].d, last: R[R.length - 1].d, apart: A.length, rows: out };
}
if (typeof module !== "undefined") module.exports = { BPL_N, BPL_GAP, bplRead, bplPlan, bplCase, bplHit };

if (typeof document !== "undefined" && typeof window !== "undefined") (function () {
  if (typeof window.avcPlanIn !== "function") return;
  let S = bplRead(null), painted = ""; try { S = bplRead(localStorage.getItem(BPL_KEY)); } catch (e) { /* 처음 값으로 */ }
  const add = (to, tag, text, c) => { const x = document.createElement(tag); if (c) x.className = c; if (text != null) x.textContent = text; to.appendChild(x); return x; };
  const usd = v => "$" + v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }), sh = v => v.toLocaleString("en-US", { maximumFractionDigits: 4 }) + "주", per = r => Math.round(r * 100) + "%", ymd = d => d.slice(2).replace(/-/g, "/");
  const gain = v => (Math.abs(v) < 0.005 ? "$0" : (v < 0 ? "\u2212" : "+") + "$" + Math.abs(v).toLocaleString("en-US", { maximumFractionDigits: Math.abs(v) < 1000 ? 2 : 0 })), tone = v => (Math.abs(v) < 0.005 ? "" : v < 0 ? "down" : "up"), pct = v => (Math.abs(v) < 0.05 ? "" : v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(1) + "%";
  const GR = [["n", "몇 번에 나눌까", BPL_N.map(x => [x, x + "번"])], ["gap", "처음 가격에서 몇 %씩 내려갈 때마다", BPL_GAP.map(x => [x, x + "%"])], ["how", "돈을 나누는 법", BPL_HOW], ["h", "지난 기록에서 볼 기간", BPL_H.map(x => [x[1], x[0]])]];
  const st = document.createElement("style"), B = "#avcPlan";
  st.textContent = B + "{display:flex;flex-direction:column;gap:8px;border-top:1px solid var(--line);margin-top:8px;padding-top:12px}" + B + "[hidden]{display:none}" + B + " .bpl{font-size:12px;color:var(--soft);margin:0}" + B + " .bpg{display:flex;flex-wrap:wrap;gap:6px}" + B + " .bpg button{min-height:44px;min-width:48px;padding:6px 12px;border-radius:999px;border:1px solid var(--line);font-size:13px;color:var(--soft)}" + B + " .bpg button[aria-pressed=true]{background:var(--ink);color:var(--bg);border-color:var(--ink);font-weight:600}" + B + " .bpg button:focus-visible{outline:2px solid var(--ma20);outline-offset:1px}"
    + B + " .bpout{display:flex;flex-direction:column;gap:6px}" + B + " .bpout b{font-weight:600;color:var(--ink)}" + B + " .bpf{font-size:11.5px;color:var(--muted)}" + B + " th:first-child{width:31%}";
  document.head.appendChild(st);
  function shell() {
    const s = document.createElement("div"); s.id = "avcPlan"; s.setAttribute("role", "group"); s.setAttribute("aria-label", "여러 번 나눠 산다면"); add(s, "p", "여러 번 나눠 산다면", "avh");
    GR.forEach(([k, t, L]) => { add(s, "p", t, "bpl"); const g = add(s, "div", null, "bpg"); g.setAttribute("role", "group"); g.setAttribute("aria-label", t); L.forEach(([v, name]) => { const b = add(g, "button", name); b.type = "button"; b.dataset.bpk = k; b.dataset.bpv = String(v); }); });
    const l = add(s, "label", null, "avfee"), i = add(l, "input"); i.type = "checkbox"; i.id = "avcPlanFrac"; add(l, "span", "소수점 주식까지 사기");
    const fl = add(s, "label", null, "avfee"), fi = add(fl, "input"); fi.type = "checkbox"; fi.id = "avcPlanFee"; add(fl, "span", "수수료 · 환전 비용까지 넣기");
    add(s, "div", null, "bpout").setAttribute("aria-live", "polite");
    const keep = () => { try { localStorage.setItem(BPL_KEY, [S.n, S.gap, S.how, S.frac ? 1 : 0, S.h].join("|")); } catch (e) { /* 기억만 못 함 */ } painted = ""; paint(); };
    s.addEventListener("click", e => { const b = e.target.closest("[data-bpk]"); if (b) { const k = b.dataset.bpk; S[k] = k === "how" ? b.dataset.bpv : +b.dataset.bpv; keep(); } else if (e.target.closest("[data-bpcash]")) { const c = document.getElementById("avcCash"); if (c) { c.scrollIntoView({ block: "center" }); c.focus({ preventScroll: true }); } } });
    i.addEventListener("change", () => { S.frac = i.checked; keep(); });
    fi.addEventListener("change", () => { const c = document.getElementById("avcFee"); if (c && c.checked !== fi.checked) c.click(); painted = ""; paint(); });   // 켜고 끄기는 계산기와 하나
    return s;
  }
  const table = (to, name, cols) => { const t = add(to, "table"), h = add(add(t, "thead"), "tr"); t.setAttribute("aria-label", name); cols.forEach(c => { add(h, "th", c).scope = "col"; }); return add(t, "tbody"); };
  const line = (tb, name, small, cells) => { const r = add(tb, "tr"), th = add(r, "th", name); th.scope = "row"; if (small) add(th, "small", small); cells.forEach(([x, y, c]) => { const td = add(r, "td", x, "num" + (c ? " " + c : "")); [].concat(y || []).forEach(t => add(td, "small", t)); }); };
  function paint() {
    const box = document.getElementById("chartAvc"), I = box && !box.hidden ? window.avcPlanIn() : null, foot = box && box.querySelector(".avfoot"); if (!I || !foot) return;
    let s = document.getElementById("avcPlan"); if (!s) { s = shell(); painted = ""; } if (foot.previousElementSibling !== s) foot.before(s);
    const rows = (books[I.sym] || {}).rows || [], k = JSON.stringify([I, S, rows.length, (rows[rows.length - 1] || {}).d]); if (k === painted) return; painted = k;
    s.querySelectorAll("[data-bpk]").forEach(b => b.setAttribute("aria-pressed", String(String(S[b.dataset.bpk]) === b.dataset.bpv))); s.querySelector("#avcPlanFrac").checked = S.frac; s.querySelector("#avcPlanFee").checked = !!I.cost; s.querySelector("#avcPlanFee").parentNode.hidden = !I.canCost;
    const out = s.querySelector(".bpout"); out.textContent = "";
    if (I.bad) { add(out, "p", "위쪽 " + I.bad + " 칸의 숫자를 먼저 확인해 주세요.", "cddw"); return; }
    const C = I.cost && !I.cost.none && !I.cost.bad ? I.cost.c : null, own = I.avg > 0 && I.qty > 0 ? { avg: I.avg, qty: I.qty } : null, L = I.usd > 0 ? bplPlan({ px: I.px, usd: I.usd, n: S.n, gap: S.gap, how: S.how, frac: S.frac, own, c: C }) : null;
    if (I.cost && !C) {
      add(out, "p", (I.cost.bad ? "\"사고팔 때 드는 비용\" 칸에 적은 비율을 먼저 확인해 주세요(0~10 사이 숫자)." : "수수료율이 아직 없습니다. \"사고팔 때 드는 비용\" 칸에 쓰는 증권사의 비율을 한 번 적으면 여기에 쓰입니다.") + " 아래는 비용을 넣지 않은 셈입니다.", "cddw");
      if (typeof window.qfGo === "function") { const g = add(out, "button", "수수료 적으러 가기", "wbtn"); g.type = "button"; g.addEventListener("click", () => window.qfGo("chart:사고팔 때 드는 비용")); }
    }
    if (!L) {
      add(out, "p", I.noFx ? "저장된 환율을 읽지 못해 원화로는 셈할 수 없습니다. 쓸 돈을 달러로 적어 주세요." : "위쪽 \"쓸 돈으로 몇 주?\" 칸에 모두 쓸 돈을 적으면 번마다 몇 주를 사고 평균 단가가 얼마가 되는지 나옵니다.");
      const g = add(out, "button", "쓸 돈 적으러 가기", "wbtn"); g.type = "button"; g.dataset.bpcash = "1";
    } else plan(out, I, L, own, C);
    try { past(out, I, rows, C && L); } catch (e) { /* 지난 기록 묶음만 빠진다 */ }
  }
  function plan(out, I, L, own, C) {
    const end = L.rows[L.rows.length - 1], got = L.rows.filter(r => r.n > 0), p = add(out, "p"), put = t => p.appendChild(document.createTextNode(t));
    if (!got.length) { put("1주 단위로는 한 번도 살 수 없습니다. 쓸 돈을 늘리거나 횟수를 줄이거나 \"소수점 주식까지 사기\"를 켜 보세요."); return; }
    put(usd(I.usd) + "를 " + S.n + "번에 나눠 " + usd(I.px) + "에서 " + usd(L.last) + (got.length < S.n ? "까지 살 수 있는 " + got.length + "번만 사면 " : "까지 모두 사면 ") + (own ? "가진 " + sh(own.qty) + "를 더해 " : "") + "평균 단가는 "); add(p, "b", usd(end.avg), "num"); if (C) { put(", 비용까지 넣은 본전 주가는 "); add(p, "b", usd(end.be), "num"); } put("입니다. " + (own ? "" : "처음에 한 번에 살 때(" + usd(I.px) + ")보다 " + ((1 - end.avg / I.px) * 100).toFixed(1) + "% 낮습니다. ") + "남는 돈은 " + usd(L.left) + "입니다.");
    const a = table(out, "나눠 살 때 번마다 살 가격과 평균 단가", ["살 가격", "살 주식 수", "여기까지 평균"]);
    L.rows.forEach(r => line(a, r.k + "번째 " + usd(r.p), r.down ? "처음보다 \u2212" + r.down + "%" : "처음 가격", [[r.n > 0 ? sh(r.n) : "못 삼", r.n > 0 ? usd(r.spend) : "돈이 모자람"], r.avg ? [usd(r.avg), (C ? ["본전 " + usd(r.be)] : []).concat("이때 손익 " + pct(r.pct))] : ["없음"]]));
    if (got.length < L.rows.length) add(out, "p", "한 번에 쓸 돈이 1주 값보다 적은 번은 건너뛰었습니다.", "cddw");
    if (C) {
      const N = L.rows.reduce((t, r) => t + r.n, 0), r2 = v => +v.toFixed(4) + "%", sell = N * I.px * (1 - L.g);
      add(out, "p", "새로 살 때 비용은 모두 " + usd(L.fee) + "이고, 산 것을 처음 가격에 판다면 " + usd(sell) + "가 더 듭니다. 살 때 수수료 " + r2(C.b) + " · 팔 때 수수료 " + r2(C.f) + " · 환전 " + r2(C.s) + "로 셈했습니다." + (I.cost.blank.length ? " " + I.cost.blank.join(" · ") + " 칸이 비어 0%로 놓았습니다." : ""));
      add(out, "p", "비율로 내는 비용은 나눠 사도 비율이 그대로입니다. 주문마다 최소 수수료가 있는 증권사라면 나눌수록 비용이 더 드는데, 그 몫은 넣지 않았습니다.", "cddw");
    }
    if (!(L.once.n > 0)) { add(out, "p", "이 돈으로는 처음 가격에 1주도 살 수 없어 한 번에 살 때와는 견주지 못했습니다.", "cddw"); return; }
    add(out, "p", "한 번에 다 샀을 때와 견주면", "avh");
    const all = got.length < S.n ? ", " + got.length + "번 삼" : ", 모두 삼";
    const b = table(out, "나눠 살 때와 한 번에 살 때 손익", ["주가가", "나눠 사면", "한 번에 사면"]), row = (name, small, done, px) => { const c = bplCase(L, done, px); line(b, name, small, [[gain(c.split), "", tone(c.split)], [gain(c.once), "", tone(c.once)]]); };
    row("내려가지 않고 +10%", usd(I.px * 1.1) + (L.rows[0].n > 0 ? ", 첫 번만 삼" : ", 산 것 없음"), 1, I.px * 1.1); row("마지막 가격까지 내려감", usd(L.last) + all, S.n, L.last); row("그 뒤 처음 가격으로", usd(I.px) + all, S.n, I.px); row("그 뒤 10% 더 내려감", usd(L.last * 0.9) + all, S.n, L.last * 0.9);
    add(out, "p", "새로 산 것만의 손익" + (C ? "이고 살 때와 팔 때 비용을 뺐습니다." : "입니다.") + " 내려가지 않으면 " + usd(I.usd - L.rows[0].spend) + "는 쓰지 못하고 남아 나눠 산 쪽이 덜 벌고, 계속 내려가면 나눠 샀어도 손실이 커집니다.", "cddw");
  }
  function past(out, I, rows, paid) {
    const name = BPL_H.find(x => x[1] === S.h)[0], H = bplHit(rows, S.n, S.gap, S.h); add(out, "p", "지난 기록에서 그만큼 내려간 적은", "avh").id = "avcPlanPast";
    if (!H.ok) { add(out, "p", I.sym + "의 저장 일봉이 짧아 셀 수 없습니다(표본 부족).", "cddw"); return; }
    const b = table(out, name + " 안에 그만큼 내려간 날의 몫", ["처음보다", "모든 날", "겹치지 않는 날"]);
    H.rows.forEach(r => line(b, "\u2212" + r.down + "%", r.k + "번째 가격", [[per(r.hit / H.n), H.n + "일 중 " + r.hit + "일"], [H.apart + "번 중 " + r.ahit + "번", r.ci ? "95% 구간 " + per(r.ci[0]) + " ~ " + per(r.ci[1]) : "표본 부족"]]));
    add(out, "p", ymd(H.from) + " ~ " + ymd(H.to) + "의 날마다 그날 종가를 처음 가격으로 놓고, 다음 날부터 " + name + "(" + S.h + "거래일) 안의 장중 저가가 거기까지 내려갔는지 셌습니다. 날마다 센 값은 서로 겹쳐 독립이 아니므로 겹치지 않는 날을 따로 셌습니다.", "bpf");
    add(out, "p", "지난 기록이며 앞으로 그만큼 내려갈 확률이 아닙니다.", "cddw");
    add(out, "p", "적은 가격에 꼭 맞춰 산다고 놓았습니다. 밤사이 크게 내리면 실제 산 가격은 다를 수 있습니다. " + (paid ? "살 때와 팔 때 모두 환전하고 환율은 그대로라고 놓았습니다. 최소 수수료 · 세금 · 배당은 넣지 않았습니다." : "수수료 · 환전 비용 · 세금 · 배당은 넣지 않았습니다.") + (I.won ? " 쓸 돈은 " + I.won + "으로 바꿨습니다." : "") + " 몇 번에 나눌지, 살지 말지를 권하는 것이 아닙니다.", "bpf");
  }
  const safe = () => { try { paint(); } catch (e) { /* 이 묶음이 실패해도 계산기는 그대로 */ } };
  window.bplPaint = safe;
  if (typeof window.paintChartMon === "function") { const prev = window.paintChartMon; window.paintChartMon = function () { try { prev(); } finally { safe(); } }; }
  ["input", "click"].forEach(t => document.addEventListener(t, e => { if (e.target.closest && e.target.closest("#chartAvc")) setTimeout(safe, 0); }));
  setInterval(() => { if (!document.hidden && typeof currentTab !== "undefined" && currentTab === "chart") safe(); }, 3000);
})();
