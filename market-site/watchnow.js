// watchnow.js — 관심종목 탭의 "지금 가격"(24시간, 자동) (2026-12-18, 사용자 요청: 전부 업그레이드).
// 화면이 Stock Relay 커넥터를 두 번 부른다: ① /v2/stocks/snapshots?symbols=…&feed=delayed_sip (모든 종목의 15분 늦은 마지막 체결가·정규장 종가, 야간 포함 — 17:44 KST 직접 확인)
// ② /v2/stocks/quotes/latest?symbols=…&feed=overnight (야간 실시간 참고 호가, 오는 종목만). 관심종목 탭을 보는 동안 1분마다. Twelve Data 한도는 쓰지 않는다.
// watchlive.js(지금 가격 한 번에 받기 버튼) 다음에 불러온다. 글자는 textContent 로만 넣는다. 예측·추천은 만들지 않는다. wnParse 는 node 로 테스트할 수 있다.
function wnParse(snapPay, quotePay, now) {
  const js = v => { if (v && typeof v === "object") return v; try { return JSON.parse(String(v)); } catch (e) { return null; } };
  const inner = p => { const o = js(p); if (!o || o.ok === false || o.status !== 200) return null; return js(o.body); };
  const ms = t => { const n = Date.parse(t); return isFinite(n) ? n : 0; }, etDay = m => { try { return new Intl.DateTimeFormat("sv-SE", { timeZone: "America/New_York" }).format(new Date(m)).slice(0, 10); } catch (e) { return ""; } };
  const snap = inner(snapPay), qs = (inner(quotePay) || {}).quotes || {}, out = {}; if (!snap) return null;
  Object.keys(snap).forEach(sym => {
    const s = snap[sym]; if (!s || typeof s !== "object") return;
    const tr = s.latestTrade, day = s.dailyBar, prev = s.prevDailyBar, q = qs[sym];
    let price = tr && +tr.p > 0 ? +tr.p : 0, at = tr ? ms(tr.t) : 0, live = false;
    if (q && +q.bp > 0 && +q.ap > 0 && now - ms(q.t) < 5 * 60000) { price = (+q.bp + +q.ap) / 2; at = ms(q.t); live = true; }
    if (!price || !at) return;
    const same = day && etDay(at) === etDay(ms(day.t) + 12 * 3600000), ref = same ? (prev && +prev.c > 0 ? +prev.c : 0) : (day && +day.c > 0 ? +day.c : 0);
    out[sym] = { price, at, live, pct: ref ? (price / ref - 1) * 100 : null, basis: same ? "전일 종가 대비" : "정규장 종가 대비" };
  });
  return out;
}
if (typeof module !== "undefined") module.exports = { wnParse };

if (typeof document !== "undefined") (function () {
  const list = document.getElementById("watchList"), note = document.getElementById("waNote"); if (!list || !note) return;
  const SERVER = "Stock Relay", N = { got: {}, at: 0, tryAt: 0, busy: false, stop: "", msg: "" };   // msg: 마지막으로 받지 못한 이유(비교 탭 "지금 가격으로"가 읽는다, 받으면 비움)
  const kst = ms => { const k = new Date(ms + 9 * 3600000), p = n => String(n).padStart(2, "0"); return p(k.getUTCHours()) + ":" + p(k.getUTCMinutes()); };
  const money = v => "$" + v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: v < 10 ? 3 : 2 });
  const signed = v => (v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(2) + "%";
  const syms = () => { let s = []; try { s = watchItems(order, W.docs).map(x => x.sym); } catch (e) { s = []; } try { s = s.concat(order); } catch (e) {} return [...new Set(s)].filter(x => /^[A-Z][A-Z0-9.\-]{0,9}$/.test(x)).slice(0, 40); };
  // 차트 탭 맨 위 종목 줄(.chip)의 가격을 지금 가격으로 바꾼다. app.js 의 render() 가 줄을 다시 만들면 아래 MutationObserver 가 다시 칠한다
  const strip = document.getElementById("list");
  function paintChips() {
    if (!strip) return;
    strip.querySelectorAll(".chip[data-s]").forEach(c => {
      const g = N.got[c.dataset.s], sp = c.querySelectorAll("span"); if (!g || sp.length < 2) return;
      sp[0].textContent = money(g.price);
      if (g.pct != null) { sp[1].textContent = signed(g.pct); sp[1].className = "num " + (g.pct < 0 ? "down" : "up"); }
      let tag = c.querySelector("i.chipnow"); if (!tag) { tag = document.createElement("i"); tag.className = "chipnow"; c.appendChild(tag); }
      tag.textContent = (typeof rtSession === "function" ? rtSession(g.at) || "" : "") + " " + kst(g.at) + (g.live ? "" : " · 지연");
    });
  }
  if (strip && typeof MutationObserver !== "undefined") new MutationObserver(() => paintChips()).observe(strip, { childList: true });
  function paint() {
    paintChips();
    list.querySelectorAll(".wlive[data-wq]").forEach(cell => {
      const sym = cell.dataset.wq, g = N.got[sym]; let row = cell.parentNode.querySelector('.wlive[data-wa="' + sym + '"]');
      if (!g) { if (row) row.hidden = true; return; }
      if (!row) { row = document.createElement("div"); row.className = "wlive"; row.dataset.wa = sym; cell.parentNode.insertBefore(row, cell); }
      row.hidden = false; row.textContent = "";
      const add = (cls, t) => { const x = document.createElement("span"); if (cls) x.className = cls; x.textContent = t; row.appendChild(x); };
      add("wqk", typeof rtSession === "function" ? rtSession(g.at) || "지금" : "지금"); add("wqp num", money(g.price));
      if (g.pct != null) add("num " + (g.pct < 0 ? "down" : "up"), signed(g.pct) + " " + g.basis);
      add("wqwhen", kst(g.at) + " 한국시간 · " + (g.live ? "실시간 참고 호가" : "15분 늦은 체결가"));
    });
  }
  async function load() {
    if (N.busy) return; const ss = syms(); if (!ss.length) return;
    N.busy = true; N.tryAt = Date.now();
    try {
      const mcp = window.claude && window.claude.use ? await window.claude.use("mcp") : null;
      if (!mcp) { N.msg = N.stop = typeof connNone === "function" ? connNone("Stock Relay", "지금 가격을 자동으로 받습니다") : "Claude 앱에서 이 화면을 열면 지금 가격을 자동으로 받습니다."; note.textContent = N.stop; return; }
      const pay = r => (r && typeof r.payload === "string" && r.payload ? r.payload : r && Array.isArray(r.content) ? (r.content.filter(c => c && typeof c.text === "string").map(c => c.text).join("\n") || r.payload) : r && r.payload !== undefined ? r.payload : r);
      const q = ss.map(encodeURIComponent).join(",");
      const a = pay(await mcp.callTool(SERVER, "alpaca_probe", { symbol: "/v2/stocks/snapshots?symbols=" + q + "&feed=delayed_sip" }));
      let b = null; try { b = pay(await mcp.callTool(SERVER, "alpaca_probe", { symbol: "/v2/stocks/quotes/latest?symbols=" + q + "&feed=overnight" })); } catch (e) {}
      const got = wnParse(a, b, Date.now());
      if (!got) { N.msg = "지금 가격을 받았지만 읽지 못했습니다."; note.textContent = typeof connBad === "function" ? connBad("Stock Relay", a, { what: "지금 가격" }) : "지금 가격을 받았지만 읽지 못했습니다. 진단: " + String(typeof a === "string" ? a : JSON.stringify(a)).replace(/\s+/g, " ").slice(0, 80); return; }
      N.got = got; N.at = Date.now(); N.stop = ""; N.msg = ""; paint();
      try { if (typeof watchNowSortTick === "function") watchNowSortTick(); } catch (e) {}   // 관심종목 "지금 등락률" 정렬(watch.js)이 켜져 있으면 새 값으로 다시 줄 세운다
      const miss = ss.filter(s => !got[s]);
      note.textContent = "지금 가격(파란 줄): " + kst(N.at) + " 한국시간에 받음 · " + Object.keys(got).length + "개 종목 · 이 탭을 보는 동안 1분마다 자동. 프리·정규·애프터·야간 모두 나오며, '15분 늦은 체결가'는 15분 전 값입니다(출처: Stock Relay 커넥터의 Alpaca 무료 자료)." + (miss.length ? " 값이 오지 않은 종목: " + miss.join(", ") + "." : "") + " 매수·매도 추천이 아닙니다.";
    } catch (e) {
      const c = e && e.code ? String(e.code) : "";
      const m = typeof connWhy === "function" && c ? connWhy("Stock Relay", e, { again: "이 탭을 다시 열면" }) : c === "server_not_connected" ? "Stock Relay 커넥터가 연결돼 있지 않아 지금 가격을 받지 못했습니다." : /consent|denied|cancel|not_granted/.test(c) ? "허용하지 않아 지금 가격을 받지 않았습니다." : "지금 가격을 받지 못했습니다 (" + (c || "코드 없음") + "). 잠시 뒤 다시 받습니다.";
      if (/consent|denied|cancel|not_granted|policy|not_connected|reauth/.test(c) || (typeof connStop === "function" && connStop(c))) N.stop = m; note.textContent = m;
      N.msg = typeof connWhy === "function" && c ? connWhy("Stock Relay", e, { again: "'지금 새로 받기'를 누르면" }) : m;
    } finally { N.busy = false; }
  }
  // 받는 때: 차트·관심종목 탭 + 비교 탭에서 "낙폭·변동성"을 "지금 가격으로" 보고 있을 때만(compare.js cddWantNow, 2026-12-22)
  const wantTab = () => { if (currentTab === "watch" || currentTab === "chart") return true; try { return currentTab === "compare" && typeof window.cddWantNow === "function" && window.cddWantNow() === true; } catch (e) { return false; } };
  function tick() { if (N.busy || N.stop || document.hidden || typeof currentTab === "undefined" || !wantTab()) return; if (Date.now() - N.tryAt >= 60000) load(); }
  window.watchNowGet = sym => (Object.prototype.hasOwnProperty.call(N.got, sym) ? N.got[sym] : null);   // watch.js 의 "지금 등락률" 정렬이 읽는다(읽기 전용으로 쓸 것)
  window.watchNowState = () => ({ at: N.at, busy: N.busy, stop: N.stop, msg: N.msg });   // 비교 탭의 받은 시각·실패 이유 줄이 읽는다
  window.watchNowTick = () => tick();                                                     // 1분이 지났을 때만 받는다
  window.watchNowLoad = () => { if (N.busy || Date.now() - N.tryAt < 10000) return false; N.stop = ""; load(); return true; };   // 버튼용: 10초 안에는 다시 부르지 않는다
  const prevPaint = window.paintWatchLive; window.paintWatchLive = function () { if (typeof prevPaint === "function") prevPaint(); paint(); };
  const prevShow = typeof onShow !== "undefined" ? onShow.watch : null;
  if (typeof onShow !== "undefined") onShow.watch = function () { if (prevShow) prevShow(); setTimeout(tick, 0); };
  const prevCmp = typeof onShow !== "undefined" ? onShow.compare : null;
  if (prevCmp) onShow.compare = function () { prevCmp(); setTimeout(tick, 0); };
  setInterval(tick, 10000); document.addEventListener("visibilitychange", tick); setTimeout(tick, 2500);
})();
