// symsum.js — 관심종목 탭 "판 것과 남은 것, 모두 합치면" 카드 (2026-12-24 개발 작업).
// 종목마다 이미 판 것의 손익("판 기록" selllog.js)과 아직 들고 있는 것의 손익("산 기록" buylog.js, 없으면 "내 보유" 칸)을 한 줄에서 함께 본다. 해로 나누지 않고 기록 전체를 셈한다.
//   산 기록이 있는 종목: 합계 = 판 돈 + 남은 것의 값 − 산 돈. 이 합은 셈법(이동평균 · 먼저 산 것부터)과 상관없이 같고, 셈법은 판 것과 남은 것으로 나누는 자리만 바꾼다
//     남은 것 = 남은 주 수 × (가격 − 평균 단가), 판 것 = 합계 − 남은 것. 첫 산 날보다 앞선 판 기록은 판 기록에 적힌 산 단가로 셈해 더한다
//   산 기록이 없는 종목: 판 것 = 주 수 × (판 가격 − 판 기록에 적힌 산 단가), 남은 것 = 보유 칸의 주 수 × (가격 − 평균 단가)
//   원화 = 살 때와 팔 때 환율, 남은 것은 지금 환율. 하나라도 환율을 모르면 그 종목은 원화를 셈하지 않는다(지금 환율로 대신하지 않는다)
// 산 것보다 많이 판 종목과 남은 것의 가격을 모르는 종목은 통째로 빼고 까닭을 적는다. 순서는 티커순 — 많이 번 순서로 줄 세우지 않는다.
// 지난 기록의 셈일 뿐이다: 점수 · 예측 · 매수·매도 판단을 만들지 않는다(고정 규칙 1-6). 기록 · 보유 칸을 바꾸지 않고 커넥터 · db 를 부르지 않는다. 글자는 textContent 로만.
// 2026-12-24: 표 아래 "받은 배당까지 더하면"은 symdiv.js(tdvPaint)가 그린다. 위 표와 합계에는 배당을 넣지 않는다.
// 2026-12-24: 배당 아래 "수수료 · 환전 비용까지 빼 보기"는 symcost.js(scfPaint)가 그린다. 위 표와 합계에서는 비용을 빼지 않는다.
// 2026-12-24: 맨 아래 "합계 내보내기"는 sumexport.js(sxpPaint)가 그린다.
// selllog.js 다음, settleday.js 앞에 불러온다. tsmCalc 는 node 로 테스트할 수 있다.
// buys = bylClean, sells = slgClean 결과, hold = [{sym, qty, avg}], splitsOf(sym), pxOf(sym) → 지금 견줄 가격 또는 null, fxOn(날짜) → 환율 또는 null, F = 지금 환율 또는 null, how = 셈법
// → {list: [{sym, src "log"|"hold", sold 판 손익(판 것이 없으면 null), n 판 건수, left 남은 것 손익(없으면 null), qty, avg, px, sum, won 원화 합 또는 null, early, typed 판 기록에 적힌 단가로 본 판 손익, gap 그 값이 산 기록과 다른지}], skip: [{sym, why "over"|"px", sold}], sum: {sold, left, all, won, wonN}}
function tsmCalc(buys, sells, hold, splitsOf, pxOf, fxOn, F, how) {
  const calc = typeof bylCalc === "function" ? bylCalc : require("./buylog.js").bylCalc, R = calc(buys, sells, splitsOf, fxOn, how), list = [], skip = [];
  [...new Set(R.map(r => r.sym).concat(sells.map(x => x.sym), hold.map(h => h.sym)))].sort().forEach(sym => {
    const r = R.find(x => x.sym === sym), S = sells.filter(x => x.sym === sym), h = hold.find(x => x.sym === sym), usd = L => L.reduce((t, x) => t + x.q * (x.s - x.b), 0);
    const o = { sym, src: r ? "log" : "hold", n: S.length, qty: r ? r.qty : h ? h.qty : 0, avg: r ? r.avg : h ? h.avg : null, px: null, early: r ? r.early : 0, typed: usd(S), gap: false };
    if (r && r.over) { skip.push({ sym, why: "over", sold: o.typed }); return; }
    if (o.qty > 0) { const c = pxOf(sym); if (!(c > 0)) { skip.push({ sym, why: "px", sold: S.length ? o.typed : null }); return; } o.px = c; }
    o.left = o.qty > 0 ? o.qty * (o.px - o.avg) : null;
    const val = o.qty > 0 ? o.qty * o.px : 0, sf = x => x.sf || fxOn(x.d) || null; let won = 0; const add = v => { won = won == null || v == null ? null : won + v; };
    if (r) {
      const B = buys.filter(x => x.sym === sym), first = B.reduce((m, x) => (x.d < m ? x.d : m), "9999"), used = S.filter(x => (x.t || x.d) >= first), old = S.filter(x => (x.t || x.d) < first);
      const paid = B.reduce((t, x) => t + x.q * x.p, 0), got = used.reduce((t, x) => t + x.q * x.s, 0), kept = o.qty > 0 ? o.qty * o.avg : 0, mine = got - (paid - kept);
      o.sold = S.length ? (used.length ? mine : 0) + usd(old) : null; o.gap = used.length > 0 && Math.abs(mine - usd(used)) > Math.max(0.5, got * 5e-4);
      B.forEach(x => { const f = x.f || fxOn(x.d); add(f ? -x.q * x.p * f : null); }); used.forEach(x => { const f = sf(x); add(f ? x.q * x.s * f : null); }); old.forEach(x => { const f = sf(x); add(f && x.bf ? x.q * (x.s * f - x.b * x.bf) : null); });
      if (val) add(F ? val * F : null);
    } else { o.sold = S.length ? o.typed : null; S.forEach(x => { const f = sf(x); add(f && x.bf ? x.q * (x.s * f - x.b * x.bf) : null); }); if (val) won = null; }
    o.sum = (o.sold || 0) + (o.left || 0); o.won = won; list.push(o);
  });
  const add = k => list.reduce((t, o) => t + (o[k] || 0), 0), W = list.filter(o => o.won != null);
  return { list, skip, sum: { sold: add("sold"), left: add("left"), all: add("sum"), won: W.reduce((t, o) => t + o.won, 0), wonN: W.length } };
}
if (typeof module !== "undefined") module.exports = { tsmCalc };

if (typeof document !== "undefined" && typeof window !== "undefined") (function () {
  const log = document.getElementById("hslog"); if (!log || typeof bylClean !== "function" || typeof slgClean !== "function" || typeof avcNum !== "function" || typeof window.avcMap !== "function" || typeof dspFx !== "function" || typeof onShow === "undefined") return;
  const KEY = "watch-symsum-open", B = "#htsm"; let open = window.innerWidth >= 820, painted = "", fx = null, fxBad = false;
  try { const v = localStorage.getItem(KEY); if (v != null) open = v === "1"; } catch (e) { /* 기억 못 해도 동작 */ }
  const st = document.createElement("style");
  st.textContent = B + "{background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:6px 14px 12px;display:flex;flex-direction:column;gap:8px}" + B + "[hidden]{display:none}"
    + B + " .tsh{display:flex;align-items:center;justify-content:space-between;gap:10px;min-height:40px;width:100%;padding:0;text-align:left;font-size:15px;font-weight:600}" + B + " .tsh i{flex:0 0 auto;font-style:normal;font-size:12px;font-weight:400;color:var(--soft);border:1px solid var(--line);border-radius:999px;padding:4px 11px}"
    + B + " .tsout{display:flex;flex-direction:column;gap:8px}" + B + " p{margin:0;font-size:13px;color:var(--soft);overflow-wrap:anywhere}" + B + " p b{font-weight:600;color:var(--ink)}" + B + " .up," + B + " p b.up{color:var(--up)}" + B + " .down," + B + " p b.down{color:var(--down)}" + B + " .tsw{color:var(--ma5)}" + B + " .tsf{font-size:11.5px;color:var(--muted)}"
    + B + " table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:13px}" + B + " th," + B + " td{padding:8px 0 8px 4px;text-align:right;vertical-align:top;border-bottom:1px solid var(--line);font-weight:500;overflow-wrap:anywhere}" + B + " thead th{font-size:12px;color:var(--soft)}" + B + " th:first-child{text-align:left;padding-left:0;width:22%}" + B + " small{display:block;font-size:11px;font-weight:400;color:var(--muted)}" + B + " tfoot th," + B + " tfoot td{font-weight:600;border-bottom:0}"
    + B + " h3{margin:6px 0 0;font-size:13px;font-weight:600}" + B + " .tsd summary{display:flex;align-items:center;min-height:40px;font-size:13px;color:var(--soft);cursor:pointer}" + B + " .tsd summary::before{content:\"\\25B8\";margin-right:6px}" + B + " .tsd[open] summary::before{content:\"\\25BE\"}" + B + " .tsd summary::-webkit-details-marker{display:none}"
    + B + " ul{list-style:none;margin:0;padding:0;border-top:1px solid var(--line)}" + B + " li{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:1px 12px;align-items:baseline;padding:8px 0;border-bottom:1px solid var(--line);font-size:13px}" + B + " li b{font-weight:600}" + B + " li>:nth-child(even){text-align:right}";
  document.head.appendChild(st);
  const el = (to, tag, cls, text) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; to.appendChild(x); return x; };
  const fix = (v, k) => Math.abs(v).toLocaleString("en-US", { minimumFractionDigits: k, maximumFractionDigits: k }), sg = v => (v < 0 ? "\u2212" : "+"), gain = v => (Math.abs(v) < 0.005 ? "$0" : sg(v) + "$" + fix(v, Math.abs(v) < 1000 ? 2 : 0)), won = v => (Math.round(v) ? sg(v) : "") + fix(Math.round(v), 0) + "원";
  const tone = v => (v >= 0.005 ? "up" : v <= -0.005 ? "down" : ""), price = v => "$" + v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }), sh = v => v.toLocaleString("en-US", { maximumFractionDigits: 4 }) + "주", md = d => (+d.slice(5, 7)) + "/" + (+d.slice(8, 10));
  const box = document.createElement("section"); box.id = "htsm"; box.setAttribute("aria-label", "종목마다 판 것과 남은 것을 합친 손익"); box.hidden = true; log.after(box);
  const head = el(box, "button", "tsh", "판 것과 남은 것, 모두 합치면"), arrow = el(head, "i"), out = el(box, "div", "tsout"); head.type = "button";
  const load = (k, f) => { try { return f(JSON.parse(localStorage.getItem(k))); } catch (e) { return []; } };
  const splitsOf = s => { const m = typeof indexInfo !== "undefined" && indexInfo && indexInfo.tickers ? indexInfo.tickers.find(t => t.sym === s) : null; return m && m.splits; };
  const holds = () => { const m = window.avcMap(); return Object.keys(m).map(s => ({ sym: s, avg: avcNum((m[s] || {}).avg), qty: avcNum((m[s] || {}).qty) })).filter(h => h.avg > 0 && h.qty > 0); };
  // 견줄 가격은 "산 기록" 카드와 같다: 6시간 안에 받아 둔 지금 가격 > 저장된 마지막 종가. 새로 부르지 않는다
  const cur = s => { let g = null; try { g = typeof window.watchNowGet === "function" ? window.watchNowGet(s) : null; } catch (e) { /* 저장 종가로 */ } if (g && g.price > 0 && Date.now() - g.at <= 6 * 3600000) return { px: g.price, name: "지금 가격" }; const B = typeof window.watchBarGet === "function" ? window.watchBarGet(s) : null; if (B) return { px: B.px, name: md(B.d) + " 종가" }; const b = typeof books !== "undefined" ? books[s] : null, r = b && b.rows ? b.rows.filter(x => x && !x.live && x.c > 0).pop() : null; return r ? { px: r.c, name: md(r.d) + " 종가" } : null; };
  function paint() {
    const buys = load(BYL_KEY, bylClean), sells = load(SLG_KEY, slgClean); if (!buys.length && !sells.length) { box.hidden = true; painted = ""; return; }
    const hold = holds(), how = bylHow(), P = {}, syms = [...new Set(buys.concat(sells, hold).map(x => x.sym))]; syms.forEach(s => { P[s] = cur(s); });
    const FL = Array.isArray(fx) && fx.length ? fx[fx.length - 1] : null, key = JSON.stringify([open, buys, sells, hold, how, P, FL, fxBad, syms.map(splitsOf), window.tdvKey ? window.tdvKey() : "", window.scfKey ? window.scfKey() : ""]); box.hidden = false; if (key === painted) return; painted = key;
    head.setAttribute("aria-expanded", String(open)); arrow.textContent = open ? "접기" : "펼치기"; out.textContent = "";
    const R = tsmCalc(buys, sells, hold, splitsOf, s => (P[s] ? P[s].px : null), d => dspFx(fx, d), FL && FL[1] > 0 ? FL[1] : null, how), S = R.sum, put = (p, t) => p.appendChild(document.createTextNode(t)), bold = (p, v, t) => el(p, "b", "num " + tone(v), t || gain(v));
    const gone = R.skip.map(x => x.sym + "(" + (x.why === "over" ? "산 것보다 많이 팖" : "가격을 모름") + ")").join(", "), p = el(out, "p"); p.id = "htsmTop";
    if (!R.list.length) { put(p, "셈할 수 있는 종목이 없습니다. 뺀 종목: " + gone); return; }
    const sold = R.list.some(o => o.sold != null), left = R.list.some(o => o.left != null);
    if (sold && left) { put(p, "이미 판 것 "); bold(p, S.sold); put(p, ", 아직 들고 있는 것 "); bold(p, S.left); put(p, ". 합치면 "); bold(p, S.all); put(p, "입니다."); } else { put(p, sold ? "모두 판 것이라 합계는 " : "아직 판 것이 없어 합계는 들고 있는 것의 손익 "); bold(p, S.all); put(p, "입니다."); }
    if (!open) return;
    const t = el(out, "table"); t.setAttribute("aria-label", "종목마다 판 것과 남은 것의 손익(달러)"); const tr0 = el(el(t, "thead"), "tr"); ["종목", "판 것", "남은 것", "합계"].forEach(x => { el(tr0, "th", "", x).scope = "col"; }); const tb = el(t, "tbody");
    const cell = (tr, v, sub) => { const d = el(tr, "td", "num " + (v == null ? "" : tone(v)), v == null ? "없음" : gain(v)); if (sub) el(d, "small", "num", sub); };
    R.list.forEach(o => { const tr = el(tb, "tr"), th = el(tr, "th", "", o.sym); th.scope = "row"; if (o.src === "hold" && o.left != null) el(th, "small", "", "보유 칸"); cell(tr, o.sold, o.n ? o.n + "건" : ""); cell(tr, o.left, o.left == null ? "" : sh(o.qty)); cell(tr, o.sum, o.won == null ? "" : won(o.won)); });
    if (R.list.length > 1) { const tr = el(el(t, "tfoot"), "tr"); el(tr, "th", "", "모두").scope = "row"; cell(tr, sold ? S.sold : null); cell(tr, left ? S.left : null); cell(tr, S.all, S.wonN === R.list.length ? won(S.won) : ""); }
    const names = [...new Set(R.list.filter(o => o.left != null).map(o => P[o.sym].name))].sort(); if (names.length) el(out, "p", "", "남은 것은 " + names.join(" · ") + "로 셈했습니다: " + R.list.filter(o => o.left != null).map(o => o.sym + " 평균 " + price(o.avg) + " → " + price(o.px)).join(", ") + ".");
    if (gone) el(out, "p", "tsw", "뺀 종목: " + gone + ". 위 합계에는 들어 있지 않습니다.");
    const gap = R.list.filter(o => o.gap); if (gap.length) el(out, "p", "tsw", "판 것의 손익이 \"판 기록\"에 적힌 값과 다른 종목: " + gap.map(o => o.sym + "(판 기록 " + gain(o.typed) + ")").join(", ") + ". 판 기록에 적은 산 단가가 산 기록과 달라서이며, 여기서는 산 기록을 썼습니다.");
    const early = R.list.filter(o => o.early); if (early.length) el(out, "p", "", "첫 산 기록보다 먼저 판 것이 있는 종목(" + early.map(o => o.sym + " " + o.early + "건").join(", ") + ")은 그 몫만 판 기록에 적힌 산 단가로 셈했습니다.");
    if (R.list.some(o => o.src === "hold" && o.left != null)) el(out, "p", "", "\"보유 칸\"은 산 기록이 없어 \"내 보유\"에 적은 주 수와 평균 단가로 셈한 종목입니다. 판 뒤에 주 수를 줄여 적지 않았다면 이미 판 것이 한 번 더 셈해집니다.");
    const noWon = R.list.filter(o => o.won == null); if (fx || fxBad) el(out, "p", "", (noWon.length < R.list.length ? "합계 아래 원화는 살 때와 팔 때 환율을 넣은 값" + (left && FL ? "이고, 남은 것은 저장된 " + md(FL[0]) + " 환율 " + FL[1].toLocaleString("en-US") + "원으로 바꿨습니다." : "입니다.") + " 적지 않은 환율은 그날의 저장된 값이라 실제 환전한 금액과 다릅니다." : "") + (noWon.length ? (noWon.length < R.list.length ? " " : "") + "원화를 비운 종목: " + noWon.map(o => o.sym).join(", ") + "(살 때 환율을 모르거나 환율 자료가 없음)." : ""));
    el(out, "p", "tsf", "해로 나누지 않고 적어 둔 기록 전체를 셈한 값입니다(올해 세금은 \"판 기록\"에서 봅니다). 산 기록이 있는 종목의 합계는 판 돈 + 남은 것의 값 \u2212 산 돈이라 셈법을 바꿔도 같고, 판 것과 남은 것으로 나뉘는 몫만 지금 고른 \"" + (how === BYL_FIFO ? "먼저 산 것부터" : "이동평균") + "\" 셈을 따릅니다. 수수료 · 세금 · 배당은 위 표에 넣지 않았습니다. 지난 기록의 셈일 뿐이며 매수·매도 추천이 아닙니다.");
    let D = null; try { if (window.tdvPaint) D = window.tdvPaint(out, R, { buys, sells, splitsOf, fxOn: d => dspFx(fx, d), redraw: safe }, { el, gain, won, tone, sh, md }); } catch (e) { /* 배당을 못 그려도 위 표는 그대로 */ }
    let C = null; try { if (window.scfPaint) C = window.scfPaint(out, R, { buys, sells, fxOn: d => dspFx(fx, d), F: FL && FL[1] > 0 ? FL[1] : null, redraw: safe }, { el, gain, won, tone }, D); } catch (e) { /* 비용을 못 그려도 위 표는 그대로 */ }
    try { if (typeof sxpPaint === "function") sxpPaint(out, { R, D, C, names: Object.fromEntries(syms.filter(s => P[s]).map(s => [s, P[s].name])), fx: FL, fifo: how === BYL_FIFO }); } catch (e) { /* 내보내기를 못 그려도 위 표는 그대로 */ }
  }
  const safe = () => { try { paint(); } catch (e) { /* 이 카드가 실패해도 목록은 그대로 */ } };
  head.addEventListener("click", () => { open = !open; try { localStorage.setItem(KEY, open ? "1" : "0"); } catch (e) { /* 기억만 못 함 */ } safe(); });
  // 기록 · 셈법 · 보유 칸이 바뀌면 저장된 뒤에 따라간다
  const soon = () => setTimeout(safe, 0); [log, document.getElementById("hblog")].forEach(x => { if (x) ["submit", "click"].forEach(n => x.addEventListener(n, soon)); });
  document.addEventListener("input", e => { if (e.target.dataset && e.target.dataset.hss) soon(); });
  addEventListener("storage", e => { if (e.key === BYL_KEY || e.key === SLG_KEY || e.key === BYL_HOW) safe(); });
  const prev = onShow.watch; onShow.watch = function () { if (prev) prev(); safe(); };
  if (typeof window.krwFxFile === "function") window.krwFxFile().then(j => { fx = window.krwFxRows(j); safe(); }).catch(() => { fxBad = true; safe(); }); else fxBad = true;
  setInterval(() => { if (!document.hidden && currentTab === "watch") safe(); }, 3000);
  document.addEventListener("books-ready", safe); safe();
})();
