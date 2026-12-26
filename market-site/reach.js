// reach.js — 차트 탭 "위·아래, 어디에 먼저 닿았나" 칸 (2026-12-22 개발 작업).
// 위로 몇 %, 아래로 몇 % 를 적으면: 저장 일봉의 모든 날을 "그날 종가에 산 날"로 놓고, 1·3·6개월(21·63·126거래일) 안에 위 폭과 아래 폭 가운데
// 어느 쪽에 먼저 닿았는지(다음 날부터의 장중 고가·저가로) 센다. 닿기까지 걸린 날, 밤사이 갭으로 그 가격을 건너뛴 횟수도 함께 보인다.
// 하루 안의 순서는 일봉으로 알 수 없다 → 시가가 이미 넘어 있으면 그쪽이 먼저, 아니면 "같은 날 둘 다"로 따로 센다(어느 쪽이라고 정하지 않는다).
// 견줄 기준: 오르내림에 치우침이 없는 가상의 주가라면 닿은 것 중 위가 먼저일 몫은 아래 폭 ÷ (위 폭 + 아래 폭). 폭을 다르게 잡으면 이 값부터 달라지는 것을 알리기 위함.
// 하루 차이로 산 날끼리는 독립이 아니다 → 겹치지 않는 날만 따로 세고 10번 이상일 때만 95% 윌슨 구간(고정 규칙 7-4·7-5).
// 지난 기록을 센 것일 뿐 — 확률·예측·목표가·손절가·매수·매도 판단을 만들지 않는다. 커넥터는 부르지 않는다. 글자는 textContent 로만 넣는다.
// 계산 보조는 volspike.js 의 vspApart·vspWilson. dayspan.js 다음에 불러온다. rchNum·rchRows·rchOne·rchCalc 는 node 로 테스트할 수 있다.
const RCH_HS = [["1개월", 21], ["3개월", 63], ["6개월", 126]], RCH_NMIN = 10, RCH_MIN = 20, RCH_QUICK = [[5, 5], [10, 10], [20, 10], [20, 20]];
// 적은 글자 → 0.5 이상 max 이하의 수, 비었으면 null, 못 읽으면 NaN ("+10%"·"−10" 도 크기만 읽는다)
function rchNum(t, max) { const s = String(t == null ? "" : t).replace(/[%\s+\-\u2212]/g, ""); if (!s) return null; return /^(\d+\.?\d*|\.\d+)$/.test(s) && +s >= 0.5 && +s <= max ? +s : NaN; }
const rchRows = rows => (Array.isArray(rows) ? rows : []).filter(x => x && !x.live && typeof x.d === "string" && [x.o, x.h, x.l, x.c].every(v => isFinite(v) && v > 0));
// i 번째 날 종가에 샀다고 놓고 h 거래일 안에 먼저 닿은 쪽 → {side: "up"|"down"|"both"|"none", n: 걸린 거래일, gap: 시가부터 그 가격을 넘어 있었는지}
function rchOne(R, i, h, up, down) {
  const hi = R[i].c * (1 + up / 100) * (1 - 1e-9), lo = R[i].c * (1 - down / 100) * (1 + 1e-9);
  for (let k = i + 1; k <= i + h; k++) {
    const x = R[k]; if (x.o >= hi) return { side: "up", n: k - i, gap: true }; if (x.o <= lo) return { side: "down", n: k - i, gap: true };
    const u = x.h >= hi, d = x.l <= lo; if (u || d) return { side: u && d ? "both" : u ? "up" : "down", n: k - i, gap: false };
  }
  return { side: "none", n: 0, gap: false };
}
function rchCalc(rows, up, down, h) {
  const H = typeof vspApart === "function" ? { vspApart, vspWilson } : require("./volspike.js"), R = rchRows(rows), P = [];
  for (let i = 0; i + h < R.length; i++) P.push(Object.assign({ i }, rchOne(R, i, h, up, down)));
  if (P.length < RCH_MIN) return { h, n: P.length, len: R.length, ok: false };
  const mid = L => { if (!L.length) return null; const s = L.slice().sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
  const cnt = L => { const c = { up: 0, down: 0, both: 0, none: 0 }; L.forEach(x => { c[x.side]++; }); return c; };
  const side = s => { const L = P.filter(x => x.side === s); return { days: mid(L.map(x => x.n)), gap: L.filter(x => x.gap).length }; };
  const ap = new Set(H.vspApart(P.map(x => x.i), h)), A = P.filter(x => ap.has(x.i)), a = cnt(A), c = cnt(P);
  return { h, ok: true, len: R.length, n: P.length, from: R[0].d, to: R[P.length - 1].d, last: R[R.length - 1].d, c, up: side("up"), down: side("down"), hit: c.up + c.down, share: c.up + c.down ? c.up / (c.up + c.down) : null, even: down / (up + down),
    apart: { n: A.length, c: a }, ci: A.length >= RCH_NMIN ? { up: H.vspWilson(a.up, A.length), down: H.vspWilson(a.down, A.length) } : null };
}
if (typeof module !== "undefined") module.exports = { RCH_HS, rchNum, rchRows, rchOne, rchCalc };

if (typeof document !== "undefined" && typeof window !== "undefined") (function () {
  const KEY = "chart-reach-v1", NOW = 6 * 3600000; let S = { u: "10", d: "10", h: 21 }, shown = "", key = "";
  try { const j = JSON.parse(localStorage.getItem(KEY)); if (j && rchNum(j.u, 500) > 0 && rchNum(j.d, 95) > 0 && RCH_HS.some(x => x[1] === j.h)) S = { u: String(j.u).slice(0, 8), d: String(j.d).slice(0, 8), h: j.h }; } catch (e) { /* 처음 값으로 */ }
  const save = () => { if (rchNum(S.u, 500) > 0 && rchNum(S.d, 95) > 0) try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* 기억만 못 함 */ } };
  const add = (to, tag, text, c) => { const x = document.createElement(tag); if (c) x.className = c; if (text != null) x.textContent = text; to.appendChild(x); return x; };
  const usd = v => "$" + v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }), per = r => Math.round(r * 100) + "%", num = v => String(+v.toFixed(2)), UP = v => "+" + num(v) + "%", DN = v => "\u2212" + num(v) + "%";
  // 가격은 이 화면이 받아 둔 지금 가격(6시간 안) > 마지막 종가
  function ref(sym) {
    const R = rchRows(books[sym].rows), last = R[R.length - 1]; let g = null; try { g = typeof window.watchNowGet === "function" ? window.watchNowGet(sym) : null; } catch (e) {}
    if (g && g.price > 0 && Date.now() - g.at <= NOW) { const k = new Date(g.at + 9 * 3600000).toISOString(); return { px: g.price, name: "지금 가격", from: k.slice(5, 10).replace("-", "/") + " " + k.slice(11, 16) + " 한국시간에 받음" }; }
    return last ? { px: last.c, name: "마지막 종가", from: last.d + " 확정 종가" } : null;
  }
  function make() {
    const st = document.createElement("style"), B = "#chartRch";
    st.textContent = B + "{align-items:stretch}" + B + " .rcbig{font-size:15px;color:var(--ink);font-weight:500}" + B + " .rcform{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin:4px 0}" + B + " .rcform label{display:flex;flex-direction:column;gap:4px;font-size:12px;color:var(--soft);min-width:0}"
      + B + " input{font:inherit;font-size:16px;color:var(--ink);background:var(--bg);border:1px solid var(--line);border-radius:10px;padding:8px 10px;min-height:44px;width:100%;min-width:0}" + B + " input:focus-visible{outline:2px solid var(--ma20);outline-offset:1px}" + B + " input[aria-invalid=true]{border-color:var(--ma5)}"
      + B + " .rcq{display:flex;flex-wrap:wrap;gap:6px}" + B + " .rcq button{min-height:40px;padding:6px 11px;border-radius:999px;border:1px solid var(--line);font-size:13px}" + B + " .rcq button[aria-pressed=true]{background:var(--ink);color:var(--bg);border-color:var(--ink);font-weight:600}"
      + B + " .seg{align-self:flex-start;background:var(--bg)}" + B + " .seg button{min-height:40px}" + B + " .seg button:disabled{opacity:.4;cursor:default}" + B + " .rcout{display:flex;flex-direction:column;gap:8px}" + B + " .rcbar{display:flex;gap:2px;height:22px;border-radius:6px;overflow:hidden}" + B + " .rcbar i{display:block;min-width:2px}"
      + B + " .rckey{display:flex;flex-wrap:wrap;gap:4px 14px;font-size:12px;color:var(--soft)}" + B + " .rckey span{display:inline-flex;align-items:center;gap:6px}" + B + " .rckey i{width:10px;height:10px;border-radius:3px}"
      + B + " table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:13px}" + B + " th," + B + " td{padding:7px 2px;text-align:right;border-bottom:1px solid var(--line);font-weight:500;vertical-align:top;overflow-wrap:anywhere}" + B + " thead th{font-size:12px;color:var(--soft)}" + B + " thead th[data-on]," + B + " tr[data-on] th{color:var(--ink);font-weight:600}" + B + " th:first-child{text-align:left;width:34%}"
      + B + " td small," + B + " th small{display:block;font-family:var(--body);font-size:10.5px;font-weight:400;color:var(--muted);line-height:1.35}" + B + " .rch3{font-size:13px;color:var(--ink);font-weight:600;margin-top:4px}";
    document.head.appendChild(st);
    const box = document.createElement("section"); box.id = "chartRch"; box.className = "cdd"; box.setAttribute("aria-label", "위·아래, 어디에 먼저 닿았나");
    box.addEventListener("input", e => { const k = e.target.dataset && e.target.dataset.rch; if (!k) return; S[k] = e.target.value.slice(0, 8); save(); results(box); });
    box.addEventListener("click", e => {
      const q = e.target.closest("[data-rchq]"), h = e.target.closest("[data-rchh]");
      if (q) { const [u, d] = RCH_QUICK[+q.dataset.rchq]; S.u = String(u); S.d = String(d); box.querySelectorAll("input").forEach(i => { i.value = S[i.dataset.rch]; }); save(); results(box); }
      else if (h && !h.disabled) { S.h = +h.dataset.rchh; save(); results(box); }
    });
    return box;
  }
  // 칸(제목·입력·버튼)은 종목이 바뀔 때만 새로 만든다 — 적는 도중 오는 가격 때문에 입력칸이 사라지지 않게
  function paint() {
    if (typeof books === "undefined" || typeof state === "undefined") return;
    const after = ["chartDsp", "chartLev", "chartHold", "chartHil", "chartDd"].map(i => document.getElementById(i)).find(Boolean); if (!after || !after.parentNode) return;
    const box = document.getElementById("chartRch") || make(); if (after.nextElementSibling !== box) after.after(box);
    const sym = state.sym; if (!sym || !books[sym] || !rchRows(books[sym].rows).length) { box.hidden = true; box.textContent = ""; shown = ""; return; }
    box.hidden = false;
    if (shown !== sym) {
      shown = sym; key = ""; box.textContent = ""; add(box, "b", "위·아래, 어디에 먼저 닿았나 · " + sym); add(box, "p", "", "rcbig");
      const f = add(box, "div", null, "rcform"); [["u", "위로 (%)"], ["d", "아래로 (%)"]].forEach(([k, t]) => { const i = add(add(f, "label", t), "input"); i.type = "text"; i.inputMode = "decimal"; i.autocomplete = "off"; i.maxLength = 8; i.dataset.rch = k; i.value = S[k]; });
      const q = add(box, "div", null, "rcq"); q.setAttribute("role", "group"); q.setAttribute("aria-label", "폭 한 번에 고르기"); RCH_QUICK.forEach(([u, d], n) => { const b = add(q, "button", u === d ? "\u00B1" + u + "%" : "+" + u + " / \u2212" + d + "%"); b.type = "button"; b.dataset.rchq = String(n); });
      const g = add(box, "div", null, "seg"); g.setAttribute("role", "group"); g.setAttribute("aria-label", "지켜본 기간"); RCH_HS.forEach(([t, h]) => { const b = add(g, "button", t); b.type = "button"; b.dataset.rchh = String(h); });
      add(box, "div", null, "rcout").setAttribute("aria-live", "polite"); add(box, "small", "", "rcfoot");
    }
    results(box);
  }
  function results(box) {
    const sym = shown, rows = books[sym].rows, P = ref(sym), u = rchNum(S.u, 500), d = rchNum(S.d, 95), list = typeof stripOrder === "function" ? stripOrder().filter(s => books[s] && books[s].rows) : [], R = rchRows(rows), end = R[R.length - 1];
    const k = [sym, S.u, S.d, S.h, P.px, P.from, end.d, end.c, list.map(s => s + rchRows(books[s].rows).length).join()].join("|"); if (k === key) return; key = k;
    const big = box.querySelector(".rcbig"), out = box.querySelector(".rcout"), foot = box.querySelector(".rcfoot"); big.textContent = ""; out.textContent = "";
    box.querySelectorAll("input").forEach(i => i.setAttribute("aria-invalid", String(!((i.dataset.rch === "u" ? u : d) > 0))));
    box.querySelectorAll("[data-rchq]").forEach(b => { const q = RCH_QUICK[+b.dataset.rchq]; b.setAttribute("aria-pressed", String(q[0] === u && q[1] === d)); });
    foot.textContent = "저장된 날마다 그날 종가에 샀다고 놓고, 다음 거래일부터 21·63·126거래일 안에 장중 고가가 위 가격에, 저가가 아래 가격에 닿았는지 본 값입니다(정규장 기준, 시간외 가격은 빠짐). 하루 차이로 산 날끼리는 기간이 거의 겹쳐 서로 독립이 아닙니다. 가격: 저장된 확정 일봉(분할 조정, 배당 미반영) " + R[0].d + " ~ " + end.d + ". 수수료·세금은 넣지 않았습니다. 이 기간의 시장 흐름이 그대로 담긴 지난 기록일 뿐 앞으로 닿을 확률이 아니며, 폭을 권하거나 매수·매도를 추천하지 않습니다.";
    const all = u > 0 && d > 0 ? RCH_HS.map(([name, h]) => ({ name, T: rchCalc(rows, u, d, h) })) : [], cur = all.find(x => x.T.h === S.h && x.T.ok) || all.filter(x => x.T.ok).pop();
    box.querySelectorAll("[data-rchh]").forEach(b => { const x = all.find(y => String(y.T.h) === b.dataset.rchh); b.disabled = !!x && !x.T.ok; b.setAttribute("aria-pressed", String(cur ? x === cur : +b.dataset.rchh === S.h)); });
    if (!all.length) { big.textContent = "폭을 다시 적어 주세요"; add(out, "p", "위로는 0.5~500, 아래로는 0.5~95 사이의 숫자만 적을 수 있습니다.", "cddw"); return; }
    if (!cur) { big.textContent = "아직 셀 수 없습니다"; add(out, "p", "저장 일봉이 " + all[0].T.len + "거래일뿐이라 표본이 부족합니다.", "cddw"); return; }
    const T = cur.T, r = n => n / T.n;
    big.appendChild(document.createTextNode(cur.name + " 안에 ")); add(big, "span", UP(u) + " 먼저 " + per(r(T.c.up)), "num up"); big.appendChild(document.createTextNode(" · ")); add(big, "span", DN(d) + " 먼저 " + per(r(T.c.down)), "num down"); if (!T.ci) big.appendChild(document.createTextNode(" (표본 부족)"));
    add(out, "p", P.name + " " + usd(P.px) + "에서 " + UP(u) + "는 " + usd(P.px * (1 + u / 100)) + ", " + DN(d) + "는 " + usd(P.px * (1 - d / 100)) + "입니다. (" + P.from + ")");
    const parts = [["위에 먼저", T.c.up, "var(--up)"], ["같은 날 둘 다", T.c.both, "var(--ma5)"], ["둘 다 안 닿음", T.c.none, "var(--muted)"], ["아래에 먼저", T.c.down, "var(--down)"]].filter(x => x[1]);
    const bar = add(out, "div", null, "rcbar"); bar.setAttribute("role", "img"); bar.setAttribute("aria-label", parts.map(x => x[0] + " " + per(r(x[1]))).join(", ")); const ky = add(out, "div", null, "rckey");
    parts.forEach(([t, n, c]) => { const i = add(bar, "i"); i.style.background = c; i.style.flex = n + " 1 0"; const s = add(ky, "span"); add(s, "i").style.background = c; s.appendChild(document.createTextNode(t + " " + per(r(n)))); });
    if (T.hit) add(out, "p", "한쪽에 먼저 닿은 " + T.hit + "일 가운데 위가 먼저인 날은 " + per(T.share) + "입니다. 오르내림에 치우침이 없는 가상의 주가라도 이 폭이면 약 " + per(T.even) + "가 나옵니다" + (Math.abs(u - d) > 1e-9 ? "(폭이 좁은 쪽에 더 쉽게 닿기 때문)" : "") + ".");
    if (T.down.gap) add(out, "p", DN(d) + "에 먼저 닿은 " + T.c.down + "일 가운데 " + T.down.gap + "일은 시가부터 그 가격 아래였습니다. 그런 날은 적은 가격에 팔 수 없고 더 낮은 값에 거래됐을 수 있습니다.", "cddw");
    const t = add(out, "table"); t.setAttribute("aria-label", "지켜본 기간마다 먼저 닿은 쪽"); const hr = add(add(t, "thead"), "tr"); add(hr, "th", "지켜본 기간").scope = "col"; all.forEach(x => { const th = add(hr, "th", x.name); th.scope = "col"; if (x === cur) th.dataset.on = "1"; add(th, "small", x.T.ok ? "산 날 " + x.T.n + "일" : "짧음"); });
    const tb = add(t, "tbody"), line = (name, note, f) => { const tr = add(tb, "tr"), th = add(tr, "th", name); th.scope = "row"; if (note) add(th, "small", note); all.forEach(x => { if (!x.T.ok) { add(tr, "td", "–", "num"); return; } const [v, s, c] = f(x.T), td = add(tr, "td", v, "num " + (c || "")); if (s) add(td, "small", s); }); };
    const ci = (T2, s) => (T2.ci ? per(T2.ci[s][0]) + "~" + per(T2.ci[s][1]) : "표본 부족"), dd = v => (v == null ? "–" : num(v) + "일");
    line(UP(u) + " 먼저", "", x => [per(x.c.up / x.n), "", "up"]); line(DN(d) + " 먼저", "", x => [per(x.c.down / x.n), "", "down"]);
    line("같은 날 둘 다", "순서를 알 수 없음", x => [per(x.c.both / x.n), ""]); line("둘 다 안 닿음", "", x => [per(x.c.none / x.n), ""]);
    line("위까지 걸린 날", "가운데 값, 거래일", x => [dd(x.up.days), ""]); line("아래까지 걸린 날", "가운데 값, 거래일", x => [dd(x.down.days), ""]);
    line("겹치지 않게: 위", "95% 구간", x => [x.apart.c.up + "/" + x.apart.n + "번", ci(x, "up")]); line("겹치지 않게: 아래", "95% 구간", x => [x.apart.c.down + "/" + x.apart.n + "번", ci(x, "down")]);
    const few = all.filter(x => x.T.ok && !x.T.ci).map(x => x.name), no = all.filter(x => !x.T.ok).map(x => x.name);
    if (few.length) add(out, "p", few.join("·") + "은 서로 겹치지 않는 기간이 " + RCH_NMIN + "번이 안 돼 표본이 부족합니다. 한두 번의 큰 흐름에 좌우된 값입니다.", "cddw");
    if (no.length) add(out, "p", no.join("·") + "은 저장 일봉(" + T.len + "거래일)이 짧아 셀 수 없습니다.", "cddw");
    if (list.length > 1) {
      add(out, "p", "관심종목을 같은 폭으로 세면 (" + cur.name + ")", "rch3"); const t2 = add(out, "table"); t2.setAttribute("aria-label", "관심종목마다 먼저 닿은 쪽"); const h2 = add(add(t2, "thead"), "tr"); ["종목", "위 먼저", "아래 먼저", "안 닿음"].forEach(x => { add(h2, "th", x).scope = "col"; });
      const b2 = add(t2, "tbody"), short = []; let diff = false;
      list.forEach(s => { const x = s === sym ? T : rchCalc(books[s].rows, u, d, T.h); if (!x.ok) { short.push(s); return; } if (x.n !== T.n) diff = true; const tr = add(b2, "tr"); if (s === sym) tr.dataset.on = "1"; const th = add(tr, "th", s); th.scope = "row"; if (x.n !== T.n) add(th, "small", "산 날 " + x.n + "일"); add(tr, "td", per(x.c.up / x.n), "num up"); add(tr, "td", per(x.c.down / x.n), "num down"); add(tr, "td", per(x.c.none / x.n), "num"); });
      add(out, "p", "관심종목 목록 순서 그대로이며 순위가 아닙니다." + (diff ? " 산 날 수가 다른 종목은 지나온 시기가 달라 그대로 견주기 어렵습니다." : "") + (short.length ? " " + short.join(", ") + "는 기록이 짧아 뺐습니다." : ""));
    }
  }
  window.paintChartRch = paint;
  if (typeof window.paintChartMon === "function") { const prev = window.paintChartMon; window.paintChartMon = function () { try { prev(); } finally { try { paint(); } catch (e) { /* 이 칸이 실패해도 차트는 그대로 */ } } }; }
  setInterval(() => { if (document.hidden || typeof currentTab === "undefined" || currentTab !== "chart" || !shown || !books[shown]) return; const box = document.getElementById("chartRch"); if (box && !box.hidden) { try { results(box); } catch (e) {} } }, 3000);
})();
