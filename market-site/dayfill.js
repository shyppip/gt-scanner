// dayfill.js — 모든 탭 위 "빠진 거래일 이어 보기" (2026-12-23 개발 작업).
// 저장 일봉(data/*.csv)이 최신 확정 거래일보다 늦을 때, 빠진 날의 일봉을 Stock Relay(Alpaca SIP, 분할 조정)에서 한 번에 받아 "이 화면에서만" 뒤에 이어 붙인다.
// 이어 붙이면 books 를 쓰는 모든 칸(차트·지표·비교·관심종목·내 보유…)이 그 날까지로 다시 계산된다. 저장 파일(CSV)·db 는 바꾸지 않는다.
// 지키는 것(고정 규칙 3절): 받은 값의 겹치는 최근 3거래일 종가가 저장본과 모두 0.01 이하로 같은 종목만 붙인다(pricebasis.js pbOverlapCheck).
//   하나라도 다르면 그 종목은 저장본 그대로 두고 까닭을 적는다. 끝나지 않은 날은 넣지 않고, 중간에 빈 거래일이 있으면 그 앞까지만 붙인다. 추정해서 채우는 값은 없다.
// 정규장이 끝나고 30분이 지난 날만 받는다(SIP 는 15분 늦음). 한 번 켜 두면 다음에 열 때도 스스로 이어 붙인다. "저장본만 보기"로 언제든 되돌린다.
// 이 기기에만 남는 것(localStorage): "day-fill-on" = "1", "day-fill" = 받은 봉. 다시 열 때도 저장본과 다시 대조한 뒤에만 붙인다.
// 한 번에 모두(2026-12-26 14:11 회차): "시장 탐색까지 모두" 단추는 빠진 날을 이은 뒤 시장 탐색 · 시장 폭 · 섹터 폭도 받는다(xfresh.js 의 xfrShare). 데이터를 3~4MB 쓰므로 누를 때만 한다. 거꾸로 시장 탐색의 "종가 받기"는 dyfShare 로 이 칸을 잇는다.
// pricebasis.js · status.js · app.js 다음, index.html 맨 끝에 불러온다. dyfAsk·dyfRead·dyfPlan·dyfDone·dyfSpan 은 node 로 테스트한다.
const DYF_WAIT_MIN = 30, DYF_BACK = 12, DYF_KEY = "day-fill", DYF_ON = "day-fill-on";
// 부를 주소. lasts = 저장본 마지막 날들, nowMs = 지금
function dyfAsk(syms, lasts, nowMs) {
  const d = new Date(lasts.slice().sort()[0] + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() - DYF_BACK);
  return "/v2/stocks/bars?symbols=" + syms.map(encodeURIComponent).join(",") + "&timeframe=1Day&adjustment=split&feed=sip&limit=10000&sort=asc&start=" + d.toISOString().slice(0, 10) + "&end=" + new Date(nowMs - 20 * 60000).toISOString().slice(0, 19) + "Z";
}
// 받은 {bars:{MU:[{t,o,h,l,c,v}]}} → {MU:[{d,o,h,l,c,v}]} 오래된 날이 앞, 가격은 저장본과 같은 소수 둘째 자리. 못 읽는 봉은 버린다
function dyfRead(body, fromBars, r2) {
  const out = {}, bars = body && body.bars;
  if (!bars || typeof bars !== "object") return out;
  Object.keys(bars).forEach(s => {
    if (!Array.isArray(bars[s])) return;
    out[s] = fromBars(bars[s]).filter(r => /^\d{4}-\d{2}-\d{2}$/.test(r.d) && [r.o, r.h, r.l, r.c, r.v].every(x => isFinite(x) && x > 0))
      .map(r => ({ d: r.d, o: r2(r.o), h: r2(r.h), l: r2(r.l), c: r2(r.c), v: Math.round(r.v) }));
  });
  return out;
}
// 한 종목: 저장본 stored 뒤에 붙일 봉. target = 붙여도 되는 마지막 날, T = {trading(ymd), shift(ymd,n), overlap, shape}
//  → {add:[…], why:"" | "못 붙인 까닭", part: 중간이 비어 앞까지만 붙였으면 true}
function dyfPlan(stored, got, target, T) {
  const last = stored[stored.length - 1].d;
  if (last >= target) return { add: [], why: "", part: false };
  if (!got || !got.length) return { add: [], why: "받은 값 없음", part: false };
  const k = T.overlap(stored, got);
  if (!k.ok) return { add: [], why: k.reason, part: false };
  const by = new Map(k.append.map(r => [r.d, r])), add = []; let part = false;
  for (let d = T.shift(last, 1); d <= target; d = T.shift(d, 1)) {
    if (!T.trading(d)) continue;
    if (!by.has(d)) { part = true; break; }
    add.push(by.get(d));
  }
  if (!add.length) return { add, why: "마지막 저장일 다음 거래일 값이 없음", part: false };
  const bad = T.shape(add); if (bad.length) return { add: [], why: "봉 모양이 이상함: " + bad[0], part: false };
  return { add, why: "", part };
}
// 받은 때(동부 날짜·분)에 마지막 날 day 의 거래량까지 정해졌는지: 애프터마켓이 끝난 20:30 뒤(그날) 또는 그 뒷날에 받았으면 true
function dyfDone(day, et) { return et.ymd > day || (et.ymd === day && et.min >= 20 * 60 + 30); }
function dyfSpan(days) { const f = d => d.slice(5).replace("-", "/"), n = days.length; return !n ? "" : n === 1 ? f(days[0]) : f(days[0]) + " ~ " + f(days[n - 1]); }
if (typeof module !== "undefined") module.exports = { dyfAsk, dyfRead, dyfPlan, dyfDone, dyfSpan };

if (typeof document !== "undefined") (function () {
  const F = { base: {}, got: null, at: 0, on: false, busy: false, err: "", res: null, auto: false };   // base = 이어 붙이기 전 저장본, res = {days, ok[], bad[{s,why}], part[]}
  const LS = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* 기억만 못 함 */ } }, del(k) { try { localStorage.removeItem(k); } catch (e) { /* 기억만 못 함 */ } } };
  const T = { trading: isTradingDay, shift: shiftDay, overlap: (a, b) => pbOverlapCheck(a, b), shape: pbShapeErrors };
  const target = () => { const et = zoneParts(new Date(Date.now() - DYF_WAIT_MIN * 60000), "America/New_York"); return lastCompleteDay(et.ymd, et.min); };
  const baseOf = s => F.base[s] || books[s].rows, lastDay = r => r[r.length - 1].d;
  window.dyfGot = s => (F.on && F.got && Array.isArray(F.got[s]) ? F.got[s] : null);   // 이어 보는 동안 함께 받은 봉(없으면 null) — movesize.js 가 "반도체 몫"의 기준 SOXX 를 읽는다(2026-12-25)
  window.dyfBaseDay = s => (F.base[s] ? lastDay(F.base[s]) : null);   // 이어 붙인 종목의 저장본 마지막 날(없으면 null) — cmpexport.js 가 읽는다
  const css0 = document.createElement("style");
  css0.textContent = "#dyfBar{display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px;margin-top:-6px;padding:8px 12px;border:1px solid var(--line);border-radius:12px;font-size:13px;line-height:1.5}#dyfBar[hidden]{display:none}#dyfBar span{flex:1 1 200px;min-width:0;overflow-wrap:anywhere}#dyfBar button{flex:0 0 auto;min-height:40px;padding:6px 14px;border:1px solid var(--line);border-radius:10px;font-size:13px;font-weight:600}#dyfBar button[hidden]{display:none}#dyfBar button:disabled{opacity:.6}#dyfBar small{flex:1 1 100%;font-size:12px;color:var(--soft);overflow-wrap:anywhere}#dyfBar small.bad{color:var(--ma5)}#dyfBar small:empty{display:none}";
  document.head.appendChild(css0);
  const bar = document.createElement("section"); bar.id = "dyfBar"; bar.hidden = true; bar.setAttribute("aria-label", "빠진 거래일 이어 보기");
  const say = document.createElement("span"), btn = document.createElement("button"), allBtn = document.createElement("button"), sub = document.createElement("small"), warn = document.createElement("small");
  btn.type = allBtn.type = "button"; btn.id = "dyfBtn"; allBtn.id = "dyfAll"; allBtn.hidden = true; say.setAttribute("role", "status"); warn.className = "bad"; bar.append(say, btn, allBtn, sub, warn);
  const panel = document.getElementById("dsPanel"); panel.parentNode.insertBefore(bar, panel.nextSibling);

  function put(s, rows) { Object.assign(books[s], seriesOf(rows), { w: seriesOf(weeklyOf(rows)) }); }
  function again() {   // 모든 칸을 새 books 로 다시 그린다
    state.off = 0; state.hover = -1; if (state.sym) render();
    F.self = true; try { document.dispatchEvent(new Event("books-ready")); } finally { F.self = false; }
    paint();
  }
  function apply() {
    const tg = target(), res = { days: [], ok: [], bad: [], part: [] };
    order.forEach(s => {
      const b = baseOf(s), p = dyfPlan(b, F.got && F.got[s], tg, T);
      if (p.why) { res.bad.push({ s, why: p.why }); if (F.base[s]) { put(s, F.base[s]); delete F.base[s]; } return; }
      if (!p.add.length) return;
      F.base[s] = b; put(s, b.concat(p.add)); res.ok.push(s); if (p.part) res.part.push(s);
      p.add.forEach(r => { if (!res.days.includes(r.d)) res.days.push(r.d); });
    });
    res.days.sort(); F.res = res; F.on = res.ok.length > 0; return F.on;
  }
  function undo() {
    Object.keys(F.base).forEach(s => put(s, F.base[s])); F.base = {}; F.on = false; F.res = null; F.err = ""; LS.del(DYF_ON); again();
  }
  async function fetchBars() {
    if (F.busy) return; F.busy = true; F.err = ""; paint();
    try {
      const mcp = window.claude && window.claude.use ? await window.claude.use("mcp") : null;
      if (!mcp) { F.err = connNone("Stock Relay", "빠진 날을 받습니다"); return; }
      const g = connRelay(await mcp.callTool("Stock Relay", "alpaca_probe", { symbol: dyfAsk(order.includes("SOXX") ? order : order.concat("SOXX"), order.map(s => lastDay(baseOf(s))), Date.now()) }), "bars");
      if (!g.ok) { F.err = connRelayWhy("Stock Relay", g, { what: "빠진 날 일봉", again: "버튼을 누르면" }); return; }
      F.got = dyfRead(g.body, pbFromAlpaca, pbR2); F.at = Date.now();
      if (apply()) { LS.set(DYF_ON, "1"); LS.set(DYF_KEY, JSON.stringify({ at: F.at, got: F.got })); again(); }
    } catch (e) { F.err = connWhy("Stock Relay", e, { again: "버튼을 누르면", tail: connStop(e) ? "" : "그때 버튼을 다시 눌러 주세요." }); }
    finally { F.busy = false; paint(); }
  }
  // 관심종목 가운데 아직 늦은 종목이 있나(까닭이 있어 붙이지 못한 종목은 뺀다)
  const lateNow = () => { const tg = target(), bad = F.res ? F.res.bad.map(x => x.s) : []; return order.filter(s => lastDay(books[s].rows) < tg && !bad.includes(s)).length; };
  async function all() {
    const M = window.xfrShare; if (F.busy || F.all || !M) return; F.all = 1; paint();
    try { if (lateNow()) { await fetchBars(); if (F.err) return; } await M.run(); }
    catch (e) { F.err = "시장 탐색 값을 받지 못했습니다. 단추를 다시 눌러 주세요."; } finally { F.all = 0; paint(); }
  }
  window.dyfShare = { late: () => order.length > 0 && !F.busy && lateNow() > 0, fill: async () => { await fetchBars(); return { ok: F.on && !F.err, left: lateNow() + (F.res ? F.res.bad.length + F.res.part.length : 0), day: F.on ? F.res.days[F.res.days.length - 1] : "" }; } };
  function paint() {
    if (!order.length) return;
    const tg = target(), late = order.filter(s => lastDay(books[s].rows) < tg), stale = order.filter(s => lastDay(baseOf(s)) < tg), md = d => d.slice(5).replace("-", "/");
    bar.hidden = !stale.length && !F.err; if (bar.hidden) return;
    const n = stale.length ? Math.max.apply(null, stale.map(s => tradingDaysBetween(lastDay(baseOf(s)), tg))) : 0, R0 = F.res;
    btn.disabled = F.busy;
    if (F.on) {
      const k = zoneParts(new Date(F.at), "Asia/Seoul"), et = zoneParts(new Date(F.at), "America/New_York"), end = R0.days[R0.days.length - 1];
      say.textContent = dyfSpan(R0.days) + " " + R0.days.length + "거래일을 이어 붙여 보는 중 · " + R0.ok.length + "종목";
      sub.textContent = "이 화면에서만 붙인 값 — Alpaca SIP 일봉(Stock Relay, 분할 조정 · 배당 미조정) · 한국시간 " + clockText(k) + " 받음 · 저장본과 겹치는 3거래일 종가가 같은 종목만." + (dyfDone(end, et) ? "" : " " + md(end) + " 거래량은 시간외 거래가 끝나면 조금 늘 수 있습니다.") + " 뉴스 · 보고서는 저장본 그대로입니다.";
    } else {
      say.textContent = stale.length ? "저장 일봉에 최근 " + n + "거래일이 빠져 있습니다(최신 확정 " + md(tg) + ")." : "";
      sub.textContent = stale.length ? "누르면 빠진 날을 받아 차트 · 비교 · 관심종목 탭을 " + md(tg) + " 종가까지로 다시 계산합니다." : "";
    }
    const more = F.on && late.some(s => !R0.bad.some(x => x.s === s));
    btn.dataset.do = F.on && !more ? "undo" : "get";
    btn.textContent = F.busy ? "받는 중…" : F.on && !more ? "저장본만 보기" : "이어 보기";
    // 시장 탐색: 아직 늦었거나 모르면 단추를 보이고, 이미 최신이면 글로만 알린다
    const M = window.xfrShare, ms = M ? M.state() : null, ma = M ? M.asOf() : "", mLate = !!M && !(ma >= tg);
    allBtn.hidden = !M || !(mLate || ms.busy || F.all); allBtn.disabled = F.busy || !!F.all || !!(ms && ms.busy); btn.disabled = F.busy || !!F.all;
    allBtn.textContent = F.busy && F.all ? "차례를 기다리는 중…" : ms && ms.busy ? (ms.pct >= 100 ? "시장 폭 잇는 중…" : "시장 탐색 받는 중… " + ms.pct + "%") : F.on && !more ? "시장 탐색도 받기" : "시장 탐색까지 모두";
    if (M && sub.textContent) sub.textContent += mLate ? (ms.busy ? "" : " \"" + allBtn.textContent + "\"를 누르면 시장 탐색 · 시장 폭 · 섹터 폭도 " + md(tg) + " 종가로 바꿉니다(데이터 3~4MB).") : " 시장 탐색은 " + md(ma) + " 종가입니다.";
    const w = []; if (F.err) w.push(F.err); if (ms && ms.err) w.push(ms.err);
    if (R0 && R0.bad.length) w.push("붙이지 않은 종목(저장본 그대로): " + R0.bad.map(x => x.s + " — " + x.why).join(" / "));
    if (R0 && R0.part.length) w.push("중간에 빈 거래일이 있어 그 앞까지만 붙임: " + R0.part.join(", "));
    warn.dataset.parts = JSON.stringify(w); warn.textContent = w.join(" ");   // 토막은 topbar.js 가 접힌 줄에 짧게 적을 때 쓴다
  }
  btn.addEventListener("click", () => { if (btn.dataset.do === "undo") undo(); else fetchBars(); });
  allBtn.addEventListener("click", all); document.addEventListener("xfrpaint", paint);
  // 종목마다 차트 위 알림 줄에도 어디부터가 이어 붙인 값인지 적는다(그 줄은 늦은 날이 없으면 비어 있다)
  const lag0 = paintLag;
  paintLag = function () {
    lag0.apply(this, arguments); const s = state.sym, b = F.on && F.base[s], box = document.getElementById("lagNote"); if (!b || !box) return;
    const add = books[s].rows.slice(b.length).map(r => r.d);
    box.textContent = (box.textContent ? box.textContent + " " : "") + s + " " + dyfSpan(add) + " 은 이 화면에서 이어 붙인 값입니다(저장본은 " + lastDay(b) + " 까지).";
  };
  function start() {
    if (F.auto) return; F.auto = true;
    if (LS.get(DYF_ON) === "1") {
      try { const j = JSON.parse(LS.get(DYF_KEY)); if (j && j.got && typeof j.got === "object" && isFinite(j.at)) { F.got = j.got; F.at = j.at; if (apply()) again(); } } catch (e) { F.got = null; F.on = false; F.res = null; }
      const tg = target(), now = zoneParts(new Date(), "America/New_York"), need = order.some(s => lastDay(baseOf(s)) < tg);
      const old = !F.on || (!order.includes("SOXX") && !(F.got && F.got.SOXX)) || F.res.days[F.res.days.length - 1] < tg || (!dyfDone(tg, zoneParts(new Date(F.at), "America/New_York")) && dyfDone(tg, now));
      if (need && old) fetchBars();
    }
    paint(); setInterval(() => { if (!document.hidden && !F.busy) paint(); }, 60000);
  }
  document.addEventListener("books-ready", () => { if (!F.self) setTimeout(start, 0); });
  if (order.length && state.sym) setTimeout(start, 0);   // 시세가 먼저 읽힌 경우
})();
