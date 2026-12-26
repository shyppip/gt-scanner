// 야간(오버나이트) 가격 한 줄. 사용자가 직접 만든 커넥터 "Stock Relay"(Cloudflare 무료 서버 → Alpaca 무료 자료)를 화면이 부른다.
// 확인된 사실(2026-12-18 17:11 KST 직접 호출): 야간 호가는 실시간(참고 호가), 야간 체결과 야간 봉은 15분 지연. 실제 체결가와 조금 다를 수 있다.
// 아래 on* 함수는 화면 없이 node 로 테스트할 수 있다.
function onJson(v) { if (v && typeof v === "object") return v; try { return JSON.parse(String(v)); } catch (e) { return null; } }
// 서버 답 두 개(야간 참고 호가, 15분 늦은 1분봉 마지막 것) → { quote:{bid,ask,at}, trade:{price,at}, err }. 답 모양: {ok,status,body:"…"}
function onParse(quotePay, barPay, sym) {
  const inner = p => { const o = onJson(p); if (!o) return { bad: true }; if (o.ok === false) return { err: String(o.error || "서버가 거절했습니다").slice(0, 120) }; if (o.status !== 200) return { err: "Alpaca 응답 " + o.status }; return { v: onJson(o.body) }; };
  const ms = t => { const n = Date.parse(t); return isFinite(n) ? n : 0; }, out = { quote: null, trade: null, err: "" }, a = inner(quotePay), b = inner(barPay);
  if (a.bad && b.bad) return null;
  const q = a.v && (a.v.quote || (a.v.quotes && a.v.quotes[sym]));
  if (q) { const bp = +q.bp, ap = +q.ap, at = ms(q.t); if (at && (bp > 0 || ap > 0)) out.quote = { bid: bp > 0 ? bp : 0, ask: ap > 0 ? ap : 0, at }; }
  const bars = b.v && b.v.bars && (b.v.bars[sym] || b.v.bars[Object.keys(b.v.bars)[0]]), last = Array.isArray(bars) && bars.length ? bars.reduce((x, y) => (ms(y.t) > ms(x.t) ? y : x)) : null;
  if (last && +last.c > 0 && ms(last.t)) out.trade = { price: +last.c, at: ms(last.t) + 60000 };   // 1분봉의 끝 시각
  const snap = b.v && !b.v.bars ? (b.v[sym] || b.v) : null, lt = snap && snap.latestTrade;   // snapshots?feed=delayed_sip 의 마지막 체결(15분 늦음)
  if (lt && +lt.p > 0 && ms(lt.t)) out.trade = { price: +lt.p, at: ms(lt.t) };
  if (!out.quote && !out.trade) out.err = a.err || b.err || "";
  return out;
}
// 뉴욕 시계로 지금이 야간 거래 시간(일~목 20:00 ~ 다음날 04:00)인지. 서머타임은 Intl 이 처리한다
function onInSession(ms) {
  let wd = "", h = 0;
  try { const ps = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", weekday: "short", hour: "2-digit", hourCycle: "h23" }).formatToParts(new Date(ms)); ps.forEach(p => { if (p.type === "weekday") wd = p.value; if (p.type === "hour") h = +p.value; }); } catch (e) { return false; }
  if (h >= 20) return ["Sun", "Mon", "Tue", "Wed", "Thu"].indexOf(wd) >= 0;
  if (h < 4) return ["Mon", "Tue", "Wed", "Thu", "Fri"].indexOf(wd) >= 0;
  return false;
}
// 화면에 보일 내용. ref = 정규장 종가(없으면 등락률 생략)
function onView(p, now, ref) {
  if (!p) return { kind: "bad" };
  const q = p.quote, t = p.trade, last = Math.max(q ? q.at : 0, t ? t.at : 0);
  if (!last) return p.err ? { kind: "err", msg: p.err } : { kind: "none", at: 0 };
  const mid = q && q.bid && q.ask ? (q.bid + q.ask) / 2 : 0, pct = v => (ref > 0 ? (v / ref - 1) * 100 : null);
  if (mid && now - q.at < 5 * 60000) return { kind: "live", price: mid, at: q.at, bid: q.bid, ask: q.ask, pct: pct(mid), basis: "실시간 참고 호가 중간값" };
  if (t && now - t.at < 90 * 60000) return { kind: "delayed", price: t.price, at: t.at, bid: 0, ask: 0, pct: pct(t.price), basis: "15분 늦은 체결가" };
  if (now - last > 3 * 86400000) return { kind: "none", at: last };
  const price = t && (!mid || t.at >= q.at) ? t.price : mid || (t ? t.price : 0), at = t && price === t.price ? t.at : q.at;
  if (!price) return { kind: "none", at: last };
  return { kind: "last", price, at, bid: 0, ask: 0, pct: pct(price), basis: "마지막으로 받은 값" };
}
if (typeof module !== "undefined") module.exports = { onParse, onInSession, onView };

(function () {
  if (typeof document === "undefined") return;
  const $id = id => document.getElementById(id), line = $id("onLine"), cap = $id("onNote"); if (!line || !cap) return;
  const SERVER = "Stock Relay", O = { sym: null, got: null, at: 0, tryAt: 0, busy: false, stop: "" };
  const kst = ms => { const k = new Date(ms + 9 * 3600000), p = n => String(n).padStart(2, "0"); return p(k.getUTCMonth() + 1) + "/" + p(k.getUTCDate()) + " " + p(k.getUTCHours()) + ":" + p(k.getUTCMinutes()); };
  const money = v => "$" + v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: v < 10 ? 3 : 2 });
  const signed = v => (v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(2) + "%";
  const ref = () => { const el = $id("rtPrice"), n = el ? parseFloat(String(el.textContent).replace(/[^0-9.]/g, "")) : NaN; return isFinite(n) && n > 0 ? n : 0; };
  const BASE = "정규장 밖 가격(야간·프리마켓·애프터마켓) 출처: 직접 만든 Stock Relay 커넥터(Alpaca 무료 자료). 야간에 참고 호가가 오는 종목은 실시간 호가 중간값을, 그 밖에는 15분 늦은 체결가를 보여 줍니다. 증권사 앱의 체결가와 조금 다를 수 있습니다. 야간장은 한국시간 10:00~18:00(서머타임 때 09:00~17:00). 매수·매도 추천이 아닙니다.";
  const bad = msg => { if (typeof tpbPut === "function") { line.className = "notice"; tpbPut(line, msg, "다시 눌러 주세요", "야간 · ", () => { O.stop = ""; load(true); }); } else line.textContent = "야간 · " + msg; };
  function paint(msg) {
    cap.hidden = false; line.hidden = false; line.className = "rtext num";
    if (msg) { bad(msg); cap.textContent = BASE; return; }   // 짧은 안내 + "까닭 보기" · "다시 받기"(topbar.js)
    if (!O.got) { line.textContent = O.busy ? "야간 · 불러오는 중…" : "야간 · 아직 받지 않았습니다"; cap.textContent = BASE; return; }
    const rf = ref(), v = onView(O.got, Date.now(), rf);
    const sp = v.pct != null && typeof window.spdView === "function" ? window.spdView(O.sym, v.price, rf) : null, spn = sp && sp.note ? " · " + sp.note : ""; if (sp) v.pct = sp.pct;   // 분할 첫날: 정규장 종가가 분할 앞 값이면 바로잡는다(splitday.js)
    window.rtOvernight = v.kind === "live" && onInSession(Date.now()) ? { price: v.price, at: v.at } : null; try { dispatchEvent(new Event("rt-overnight")); } catch (e) {}
    // 어느 시간대의 값인지(야간·프리마켓·애프터마켓). 정규장 값이면 위의 큰 숫자(Twelve Data 실시간)가 더 정확하므로 이 줄은 숨긴다
    const ses = (v.kind === "live" || v.kind === "last" || v.kind === "delayed") && typeof rtSession === "function" ? rtSession(v.at) || "야간" : "야간";
    if (ses === "정규장" && v.kind !== "last") { line.hidden = true; cap.textContent = BASE; return; }
    // 위 줄(Twelve Data 시간외 가격)이 같은 값을 더 최근 시각으로 이미 보여 주면 이 줄(15분 늦은 체결가 등)은 겹치므로 숨긴다 (2026-12-18 사용자: "빨강색 글씨 왜 두개임?")
    if (v.kind !== "live" && window.rtExtAt && window.rtExtAt >= v.at) { line.hidden = true; cap.textContent = BASE; return; }
    if (v.kind === "live" || v.kind === "last" || v.kind === "delayed") {
      line.textContent = (v.kind === "last" ? "마지막으로 받은 가격 " : ses + " ") + money(v.price) + (v.pct != null ? " (" + signed(v.pct) + ", 정규장 종가 대비" + spn + ")" : spn) + (v.bid && v.ask ? " · 매수 " + v.bid + " / 매도 " + v.ask : "") + " · " + kst(v.at) + " 한국시간 · " + v.basis;
      if (v.pct != null) line.className = "rtext num " + (v.pct < 0 ? "down" : "up");
      { const ex = $id("rtExt"); if (ex && window.rtExtAt && v.at > window.rtExtAt) ex.hidden = true; }   // 더 최근 값인 이 줄만 남긴다(빨간 줄 한 개)
    } else if (v.kind === "none") line.textContent = "야간 · 이 종목은 최근 야간 자료가 없습니다" + (v.at ? " (마지막 " + kst(v.at) + ")" : "");
    else bad(v.kind === "err" ? v.msg : "받은 값을 읽지 못했습니다");
    cap.textContent = BASE + " " + kst(O.at).slice(6) + " 받음.";
  }
  function reason(e) {
    const c = e && e.code ? String(e.code) : "";
    if (typeof connWhy === "function" && c) return connWhy("Stock Relay", e, { again: "새로 고침을 누르면" });   // 한 형식 안내(ui.js ⑦). 없으면 아래 예전 문구
    if (c === "server_not_connected") return "Stock Relay 커넥터가 연결돼 있지 않습니다";
    if (c === "needs_reauth") return "Stock Relay 연결을 다시 해 주세요";
    if (/consent|denied|cancel|not_granted/.test(c)) return "허용하지 않아 불러오지 않았습니다. 새로 고침을 누르면 다시 묻습니다";
    if (c === "blocked_by_policy") return "이 계정 설정으로는 커넥터를 쓸 수 없습니다";
    return "불러오지 못했습니다 (" + (c || "코드 없음") + (e && e.message ? ": " + String(e.message).slice(0, 80) : "") + ")";
  }
  async function load(byHand) {
    if (O.busy || typeof state === "undefined" || !state.sym) return;
    const sym = state.sym; O.busy = true; O.tryAt = Date.now(); if (O.sym !== sym) { O.sym = sym; O.got = null; } if (!O.got) paint();
    try {
      const mcp = window.claude && window.claude.use ? await window.claude.use("mcp") : null;
      if (!mcp) { O.stop = typeof connNone === "function" ? connNone("Stock Relay", "받습니다") : "Claude 앱에서 이 화면을 열면 보입니다"; paint(O.stop); return; }
      const pay = r => (r && typeof r.payload === "string" && r.payload ? r.payload : r && Array.isArray(r.content) ? (r.content.filter(c => c && typeof c.text === "string").map(c => c.text).join("\n") || r.payload) : r && r.payload !== undefined ? r.payload : r);
      const es = encodeURIComponent(sym), start = new Date(Date.now() - 4 * 86400000).toISOString().slice(0, 19) + "Z";
      const qp = pay(await mcp.callTool(SERVER, "alpaca_probe", { symbol: "/v2/stocks/quotes/latest?symbols=" + es + "&feed=overnight" }));
      const bp = pay(await mcp.callTool(SERVER, "alpaca_probe", { symbol: "/v2/stocks/snapshots?symbols=" + es + "&feed=delayed_sip" }));
      if (state.sym !== sym) return;
      const got = onParse(qp, bp, sym);
      if (!got) { paint(typeof connBad === "function" ? connBad("Stock Relay", qp, { what: "야간 가격" }) : "받은 값을 읽지 못했습니다. 진단: " + String(typeof qp === "string" ? qp : JSON.stringify(qp)).replace(/\s+/g, " ").slice(0, 90)); return; }
      O.got = got; O.at = Date.now(); O.stop = ""; paint();
    } catch (e) { const m = reason(e); if (e && (/consent|denied|cancel|not_granted|policy|not_connected|reauth/.test(String(e.code || "")) || (typeof connStop === "function" && connStop(e)))) O.stop = m; paint(m); }
    finally { O.busy = false; }
  }
  function tick() {
    if (O.busy || document.hidden || typeof state === "undefined" || !state.sym) return;
    if (typeof currentTab !== "undefined" && currentTab !== "chart") return;
    if (state.sym !== O.sym) { O.stop = ""; load(false); return; }
    const auto = $id("rtAuto"); if (O.stop || (auto && !auto.checked)) return;
    const gap = Date.now() - O.tryAt, reg = typeof rtSession === "function" && rtSession(Date.now()) === "정규장", fresh = O.got && O.got.trade && Date.now() - O.got.trade.at < 45 * 60000;
    if (gap >= (reg ? 1800000 : onInSession(Date.now()) || fresh ? 60000 : 300000)) load(false);
    else if (O.got) paint();
  }
  const btn = $id("rtNow"); if (btn) btn.addEventListener("click", () => { O.stop = ""; load(true); });
  addEventListener("rt-ext", () => { if (O.got && !O.stop && O.sym === state.sym) paint(); });
  paint(); setInterval(tick, 5000); document.addEventListener("visibilitychange", tick);
})();
