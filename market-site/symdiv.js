// symdiv.js — 관심종목 탭 "판 것과 남은 것, 모두 합치면" 카드 안 "받은 배당까지 더하면" (2026-12-24 개발 작업).
// "산 기록"·"판 기록"의 날짜로 배당락일마다 그때 갖고 있던 주 수를 되짚어, 주당 배당금(data/dividends.json, 회사가 발표한 것만)을 곱한다. 실제 입금 기록이 아니라 기록으로 셈한 값이다.
//   받을 자격: 배당락일보다 앞서 산 것 − 배당락일보다 앞서 판 것(배당락 당일에 사면 못 받고, 당일에 팔면 받는다). 날짜는 두 기록의 날짜(판 것은 t 가 있으면 t, 곧 미국 판 날) 그대로다
//   주 수는 그날의 단위로 센다: 배당락일까지의 분할만 반영한다(배당금이 분할을 조정하지 않은 값이라서). 첫 산 날보다 앞선 판 기록은 bylCalc 처럼 쓰지 않는다
//   받은 것 = 지급일이 지난 것(미국 날짜). 지급일을 모르면 배당락 뒤 TDV_WAIT 일이 지나야 받은 것으로 친다. 배당락은 지났고 지급 전인 것은 wait 로 따로 두고 합계에 넣지 않는다. 배당락이 아직 안 온 것은 셈하지 않는다
//   원화 = 세금 뗀 달러 × 지급일(모르면 배당락일) 환율. 하나라도 환율을 모르면 그 종목의 원화는 null — 지금 환율로 대신하지 않는다
// 산 기록이 없는 종목("보유 칸")은 산 날을 몰라 셈하지 않는다. 자료가 없는 종목은 0 으로 채우지 말고 이름을 적는다. 예측 · 추천을 만들지 않는다(고정 규칙 1-6). 커넥터 · db 를 부르지 않고 저장하는 것도 없다. 글자는 textContent 로만.
// 2026-12-24: "해마다 나눠 보기"(tdvYears)는 받은 것만 지급일의 해로 나눈다. 세금 자문이 아니다.
// holddiv.js 다음, symsum.js 앞에 불러온다. symsum.js 의 paint 가 tdvPaint 를 부른다. tdvCalc 는 node 로 테스트할 수 있다.
const TDV_WAIT = 45, TDV_FULL = 8;   // TDV_FULL: dividends.json 이 종목마다 담는 최대 건수. 꽉 찼으면 더 옛날 배당이 잘려 있을 수 있다
// syms = 셈할 종목(산 기록이 있는 것), div = dividends.json, today = 미국 날짜, tax = 떼는 비율(0.15)
// → {list: [{sym, items [{ex, pay, ps, q, usd 세전, net 세후, won 또는 null}](최근이 앞), n, usd, net, won, wait [items 와 같은 모양], lost 자료의 가장 앞 배당락일(그보다 먼저 샀고 자료가 잘려 있을 때) 또는 null}], none 배당 기록이 없는 종목, unk 자료가 없는 종목, sum {n, usd, net, won, wait}, src}
function tdvCalc(buys, sells, syms, div, splitsOf, fxOn, today, tax) {
  const DAY = /^\d{4}-\d{2}-\d{2}$/, T = div && div.symbols ? div.symbols : {}, zero = div && Array.isArray(div.checked_none) ? div.checked_none : [], list = [], none = [], unk = [], src = new Set();
  syms.forEach(sym => {
    const S = T[sym]; if (!S || !Array.isArray(S.history)) { (zero.includes(sym) ? none : unk).push(sym); return; }
    const B = buys.filter(x => x.sym === sym), first = B.reduce((m, x) => (x.d < m ? x.d : m), "9999"), L = sells.filter(x => x.sym === sym && (x.t || x.d) >= first).map(x => ({ d: x.t || x.d, q: x.q })), Z = (splitsOf(sym) || []).filter(z => z && z.ratio > 0);
    const H = S.history.filter(h => h && DAY.test(h.ex || "") && h.amount > 0).sort((a, b) => (a.ex < b.ex ? 1 : -1)), o = { sym, items: [], n: 0, usd: 0, net: 0, won: 0, wait: [], lost: null };
    H.forEach(h => {
      if (h.ex > today) return;
      const on = d => Z.reduce((m, z) => (z.date > d && z.date <= h.ex ? m * z.ratio : m), 1), had = A => A.reduce((t, x) => (x.d < h.ex ? t + x.q * on(x.d) : t), 0), q = had(B) - had(L); if (!(q > 1e-7)) return;
      const pay = DAY.test(h.pay || "") ? h.pay : null, usd = q * h.amount, net = usd * (1 - tax), done = pay ? pay <= today : (Date.parse(today) - Date.parse(h.ex)) / 86400000 >= TDV_WAIT, f = done ? fxOn(pay || h.ex) : null, x = { ex: h.ex, pay, ps: h.amount, q, usd, net, won: f ? net * f : null };
      if (!done) { o.wait.push(x); return; }
      o.items.push(x); o.n++; o.usd += usd; o.net += net; o.won = o.won == null || x.won == null ? null : o.won + x.won;
    });
    if (H.length >= TDV_FULL && first < H[H.length - 1].ex) o.lost = H[H.length - 1].ex;
    src.add(S.source + " " + S.fetched_kst); list.push(o);
  });
  const add = k => list.reduce((t, o) => t + o[k], 0);
  return { list, none, unk, src: [...src], sum: { n: add("n"), usd: add("usd"), net: add("net"), won: list.some(o => o.won == null) ? null : add("won"), wait: list.reduce((t, o) => t + o.wait.reduce((a, x) => a + x.net, 0), 0) } };
}
// 받은 배당을 지급일(미국 날짜, 모르면 배당락일)의 해로 나눈다. V = tdvCalc 결과, firstOf(sym) = 첫 산 날
// → [{y "2026", n, usd 세전, net 세후, wonUsd 세전 원화 또는 null, won 세후 원화 또는 null, syms [{sym, net}](티커순), edge 해가 바뀔 수 있는 것 [{sym, ex, pay}], part 자료가 잘려 그해 배당이 빠졌을 수 있는 종목}](최근 해가 앞)
//   edge: 지급일이 TDV_EDGE(월-일) 이후라 한국 입금이 다음 해일 수 있거나, 지급일을 모르고 배당락 뒤 TDV_WAIT 일 안에 해가 바뀌는 것
const TDV_EDGE = "12-25";
function tdvYears(V, firstOf) {
  const Y = {};
  V.list.forEach(o => o.items.forEach(x => {
    const d = x.pay || x.ex, y = d.slice(0, 4), g = Y[y] || (Y[y] = { y, n: 0, usd: 0, net: 0, wonUsd: 0, won: 0, syms: [], edge: [], part: [] });
    g.n++; g.usd += x.usd; g.net += x.net;
    if (x.won == null || g.won == null) g.won = g.wonUsd = null; else { g.won += x.won; g.wonUsd += x.won * x.usd / x.net; }
    let s = g.syms.find(z => z.sym === o.sym); if (!s) g.syms.push(s = { sym: o.sym, net: 0 }); s.net += x.net;
    if (x.pay ? x.pay.slice(5) >= TDV_EDGE : new Date(Date.parse(x.ex) + TDV_WAIT * 86400000).toISOString().slice(0, 4) !== y) g.edge.push({ sym: o.sym, ex: x.ex, pay: x.pay });
  }));
  const L = Object.values(Y).sort((a, b) => (a.y < b.y ? 1 : -1));
  L.forEach(g => { g.syms.sort((a, b) => (a.sym < b.sym ? -1 : 1)); V.list.forEach(o => { if (o.lost && firstOf(o.sym).slice(0, 4) <= g.y && g.y <= o.lost.slice(0, 4)) g.part.push(o.sym); }); });
  return L;
}
if (typeof module !== "undefined") module.exports = { TDV_WAIT, TDV_EDGE, tdvCalc, tdvYears };

if (typeof document !== "undefined" && typeof window !== "undefined") (function () {
  let state = "idle", div = null, more = false, byYear = false;
  // 카드가 다시 그려야 하는지 가리는 값. 자료를 다 읽으면 바뀐다
  window.tdvKey = () => state + (typeof hdvdDay === "function" ? hdvdDay(Date.now()) : "");
  async function load(redraw) {
    state = "loading";
    try { const r = await fetch("data/dividends.json", { cache: "no-store" }); if (!r.ok) throw new Error(String(r.status)); const j = await r.json(); if (!j || !j.symbols || typeof j.symbols !== "object") throw new Error("모양"); div = j; state = "ok"; } catch (e) { state = "failed"; }
    redraw();
  }
  // out = 놓을 자리, R = tsmCalc 결과, d = {buys, sells, splitsOf, fxOn, redraw}, F = symsum.js 의 글자 만들기 {el, gain, won, tone, sh, md}
  window.tdvPaint = function (out, R, d, F) {
    if (typeof HDVD_TAX !== "number" || typeof hdvdDay !== "function" || typeof calDivUsd !== "function") return;
    const { el, gain, won, tone, sh, md } = F, L = R.list.filter(o => o.src === "log"), typed = R.list.filter(o => o.src !== "log").map(o => o.sym); if (!L.length) return { state: "none" };
    if (state === "idle") load(d.redraw);
    el(out, "h3", "", "받은 배당까지 더하면");
    if (state === "failed") { el(out, "p", "tsw", "배당 자료(data/dividends.json)를 읽지 못했습니다. 화면을 다시 열어 주세요."); return { state }; }
    if (state !== "ok") { el(out, "p", "", "배당 자료를 불러오는 중…"); return { state }; }
    const V = tdvCalc(d.buys, d.sells, L.map(o => o.sym), div, d.splitsOf, d.fxOn, hdvdDay(Date.now()), HDVD_TAX), got = V.list.filter(o => o.n), day = x => x.slice(2).replace(/-/g, "/"), G = tdvYears(V, s => d.buys.reduce((m, x) => (x.sym === s && x.d < m ? x.d : m), "9999")), wait = V.list.reduce((a, o) => a.concat(o.wait.map(x => Object.assign({ sym: o.sym }, x))), []);
    if (!got.length) el(out, "p", "", "산 기록으로 보면 지금까지 지급된 배당이 없습니다.");
    else {
      const p = el(out, "p"); p.id = "htsmDiv"; const put = t => p.appendChild(document.createTextNode(t)), all = R.sum.all + V.sum.net;
      put("산 기록으로 보면 받은 배당은 "); el(p, "b", "num", gain(V.sum.net)); put("(미국 세금 15%를 뗀 뒤, 떼기 전 " + gain(V.sum.usd).slice(1) + "). 위 합계에 더하면 "); el(p, "b", "num " + tone(all), gain(all)); put("입니다.");
      const t = el(out, "table"); t.setAttribute("aria-label", "종목마다 받은 배당과 배당까지 더한 손익(달러)"); const h = el(el(t, "thead"), "tr"); ["종목", "받은 배당", "배당까지 합계"].forEach(x => { el(h, "th", "", x).scope = "col"; }); const tb = el(t, "tbody");
      const cell = (tr, v, sub, plain) => { const c = el(tr, "td", "num " + (plain ? "" : tone(v)), gain(v)); if (sub) el(c, "small", "num", sub); };
      got.forEach(o => { const b = L.find(x => x.sym === o.sym), tr = el(tb, "tr"); el(tr, "th", "", o.sym).scope = "row"; cell(tr, o.net, o.n + "번" + (o.won == null ? "" : " · " + won(o.won)), true); cell(tr, b.sum + o.net, b.won == null || o.won == null ? "" : won(b.won + o.won)); });
      const D = el(out, "details", "tsd"); D.open = more; D.addEventListener("toggle", () => { more = D.open; }); el(D, "summary", "", "배당 하나씩 보기 (" + V.sum.n + "번)"); const u = el(D, "ul");
      got.forEach(o => o.items.forEach(x => { const li = el(u, "li"); el(li, "b", "", o.sym); el(li, "span", "num", gain(x.net)); el(li, "small", "num", (x.pay ? day(x.pay) + " 지급" : "지급일 미확인") + " · 배당락 " + day(x.ex)); el(li, "small", "num", sh(x.q) + " × " + calDivUsd(x.ps) + " 세전"); }));
      const Q = el(out, "details", "tsd"), usd = v => gain(v).replace(/^\+/, ""), cut = v => won(v).replace(/^\+/, ""); Q.id = "htsmDivY"; Q.open = byYear; Q.addEventListener("toggle", () => { byYear = Q.open; }); el(Q, "summary", "", "해마다 나눠 보기 (" + G.map(g => g.y).reverse().join(" · ") + ")"); const w = el(Q, "ul");
      G.forEach(g => { const li = el(w, "li"), tax = Math.round(g.usd * 100) / 100 - Math.round(g.net * 100) / 100; el(li, "b", "num", g.y + "년 · " + g.n + "번"); el(li, "span", "num", gain(g.net)); el(li, "small", "num", "떼기 전 " + usd(g.usd) + " · 미국 세금 " + usd(tax)); el(li, "small", "num", g.won == null ? "원화 모름" : won(g.won)); el(li, "small", "num", g.syms.map(x => x.sym + " " + usd(x.net)).join(" · ")); el(li, "small", "num", g.won == null ? "" : "떼기 전 " + cut(g.wonUsd)); });
      const edge = G.reduce((a, g) => a.concat(g.edge), []), part = G.filter(g => g.part.length);
      if (edge.length) el(Q, "p", "tsw", "해가 달라질 수 있는 것: " + edge.map(x => x.sym + "(" + (x.pay ? day(x.pay) + " 지급" : day(x.ex) + " 배당락, 지급일 미확인") + ")").join(", ") + ". 한국 증권사에 들어온 날이 다음 해일 수 있습니다.");
      const dark = G.filter(g => g.won == null); if (dark.length) el(Q, "p", "", "원화를 비운 해: " + dark.map(g => g.y + "년").join(", ") + ". 저장된 환율이 없는 날에 지급된 배당이 들어 있어서입니다.");
      if (part.length) el(Q, "p", "tsw", "자료가 잘려 배당이 빠져 있을 수 있는 해: " + part.map(g => g.y + "년(" + g.part.join(", ") + ")").join(", ") + ".");
      el(Q, "p", "tsf", "미국 지급일(모르면 배당락일)의 해로 나눴습니다. 세금 신고에는 증권사가 주는 배당 내역을 쓰세요.");
      Q.querySelectorAll("p").forEach(x => { x.style.marginTop = "6px"; });
    }
    if (wait.length) el(out, "p", "", "배당락은 지났고 아직 지급 전이라 넣지 않은 것: " + wait.map(x => x.sym + " " + gain(x.net).slice(1) + "(" + (x.pay ? md(x.pay) + " 지급" : "지급일 미확인") + ")").join(", ") + ".");
    const lost = V.list.filter(o => o.lost); if (lost.length) el(out, "p", "tsw", "자료가 시작되기 전에 산 종목: " + lost.map(o => o.sym + "(" + day(o.lost) + " 배당락부터 있음)").join(", ") + ". 그 앞의 배당은 빠져 있어 실제로 받은 것이 더 많을 수 있습니다.");
    if (V.unk.length) el(out, "p", "tsw", "배당 자료를 확인하지 못해 넣지 않은 종목: " + V.unk.join(", ") + ".");
    if (typed.length) el(out, "p", "", "산 기록이 없어 산 날을 모르는 종목은 배당을 셈하지 않았습니다: " + typed.join(", ") + ".");
    const early = L.filter(o => o.early).map(o => o.sym); if (early.length) el(out, "p", "", "첫 산 기록보다 먼저 판 것이 있는 종목(" + early.join(", ") + ")은 그 주식으로 받은 배당이 빠져 있습니다.");
    el(out, "p", "tsf", "배당락일 전날까지 갖고 있던 주 수 × 주당 배당금으로 셈한 값이며, 실제로 입금된 금액의 기록이 아닙니다." + (got.length ? " 원화는 지급일(모르면 배당락일)의 저장된 환율로 바꿨습니다." : "") + (got.some(o => o.items.some(x => !x.pay)) ? " 지급일을 모르는 배당은 배당락 뒤 " + TDV_WAIT + "일이 지나면 받은 것으로 쳤습니다." : "") + (V.src.length ? " 배당 출처: " + V.src.join(" / ") + " 한국시간 받음(그 뒤 발표는 빠져 있음)." : ""));
    return { state, V, G };   // sumexport.js(합계 내보내기)가 쓴다
  };
})();
