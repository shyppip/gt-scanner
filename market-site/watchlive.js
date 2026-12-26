// watchlive.js — 관심종목 탭의 "지금 가격 한 번에 받기" (2026-12-18 16:40, 실시간 차트 칸을 키우는 두 번째 단계).
// 사용자가 버튼을 누를 때만 화면이 Twelve Data 커넥터의 get_quote 를 부른다. symbol 에 쉼표로 여러 종목을 넣어 한 번에 받는다(선언은 그대로: "Twelve Data" 의 get_quote).
// 무료 요금제는 1분에 8번까지이고 여러 종목을 한 번에 받아도 종목 수만큼 쓰이므로, 6종목씩 묶어 받고 묶음 사이에 65초를 쉰다. 자동으로 되풀이해 부르지 않는다.
// 받은 값은 줄마다 "지금 $가격 · 전일 대비 · 장 상태 · 받은 시각"으로 보여 주고(저장된 종가 줄은 그대로 둔다), 화면을 다시 열면 사라진다.
// 커넥터에서 온 글자는 textContent 로만 넣는다. 예측·매수·매도 신호는 만들지 않는다. intraday.js(rtParseQuote·rtSession) 다음에 불러온다.
// 계산만 하는 wqParseBatch·wqChunks 는 node 로 require 해서 테스트할 수 있다.
const WQ_CHUNK = 6, WQ_GAP_MS = 65000, WQ_KEEP_MS = 60000;

function wqChunks(list, size) { const out = []; for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size)); return out; }

// 여러 종목 시세의 답 → { quotes: {티커: 시세}, errors: {티커: 이유}, fatal: 전체 오류 글자 }
// 받을 수 있는 모양: {"AAPL": {...}, "MSFT": {...}} / [{symbol:"AAPL",...}, ...] / 한 종목이면 {symbol:"AAPL", close:...} / 머리글;값 줄들 / 그것을 감싼 {data|result|quotes: …}
function wqParseBatch(payload, syms, parseOne) {
  const out = { quotes: {}, errors: {}, fatal: "" }, want = {}; syms.forEach(s => { want[s.toUpperCase()] = s; });
  const one = typeof parseOne === "function" ? parseOne : (typeof rtParseQuote === "function" ? rtParseQuote : () => null);
  let p = payload;
  if (typeof p === "string") {
    const text = p.trim();
    if (text[0] === "{" || text[0] === "[") { try { p = JSON.parse(text); } catch (e) { return out; } }
    else {   // 머리글;값 여러 줄
      const lines = text.split(/\r?\n/).filter(Boolean); if (lines.length < 2 || lines[0].indexOf(";") < 0) return out;
      const head = lines[0].split(";").map(s => s.trim()); p = lines.slice(1).map(line => { const v = line.split(";"), o = {}; head.forEach((k, i) => { o[k] = (v[i] || "").trim(); }); return o; });
    }
  }
  if (!p || typeof p !== "object") return out;
  for (const k of ["data", "result", "quotes"]) if (p[k] && typeof p[k] === "object" && !p.symbol && !Array.isArray(p)) { p = p[k]; break; }
  const isErr = o => o && typeof o === "object" && (o.status === "error" || o.error != null || (o.code != null && o.message != null && o.close == null));
  const why = o => String((o && (o.message || (o.error && o.error.message) || o.error)) || "오류").replace(/\s+/g, " ").slice(0, 80);
  const put = (key, o) => { const s = want[String(key || "").toUpperCase()]; if (!s) return; if (isErr(o)) { out.errors[s] = why(o); return; } const q = one(o); if (q) out.quotes[s] = q; };
  if (Array.isArray(p)) { p.forEach(o => { if (o && typeof o === "object") put(o.symbol, o); }); return out; }
  if (typeof p.symbol === "string" && !isErr(p)) { put(p.symbol, p); return out; }                       // 한 종목짜리 답
  const keys = Object.keys(p), hit = keys.filter(k => want[k.toUpperCase()]);
  if (!hit.length && isErr(p)) { out.fatal = why(p); return out; }                                        // 전체가 거절된 답(한도 초과 등)
  hit.forEach(k => put(k, p[k]));
  return out;
}
if (typeof module !== "undefined") module.exports = { wqParseBatch, wqChunks, WQ_CHUNK };

if (typeof document !== "undefined") (function () {
  const $id = id => document.getElementById(id), btn = $id("wqBtn"), stateEl = $id("wqState"), noteEl = $id("wqNote"); if (!btn || !stateEl || !noteEl) return;
  const SERVER = "Twelve Data", KEY_N = "rt-calls", DAY_CAP = 760;
  const Q = { got: {}, err: {}, busy: false, wait: 0, timer: null, lastAt: 0, msg: "", tone: "" };
  const kst = (ms, withDay) => { const k = new Date(ms + 9 * 3600000), p = n => String(n).padStart(2, "0"); return (withDay ? p(k.getUTCMonth() + 1) + "/" + p(k.getUTCDate()) + " " : "") + p(k.getUTCHours()) + ":" + p(k.getUTCMinutes()); };
  const money = v => "$" + v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const signed = v => (v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(2) + "%";
  function calls(add) {   // 실시간 차트 칸과 같은 칸에 센다(하루 800번 한도를 함께 쓰므로)
    try { const day = new Date().toISOString().slice(0, 10); let c = JSON.parse(localStorage.getItem(KEY_N)); if (!c || c.day !== day) c = { day, n: 0 };
      if (add) { c.n += add; localStorage.setItem(KEY_N, JSON.stringify(c)); } return c.n; } catch (e) { return 0; }
  }
  const symbols = () => (typeof watchItems === "function" && typeof order !== "undefined" ? watchItems(order, W.docs).map(x => x.sym) : []);
  function reason(e) {
    const c = e && e.code ? String(e.code) : "";
    if (typeof connWhy === "function" && c) return connWhy("Twelve Data", e, { again: "버튼을 누르면" });   // 한 형식 안내(ui.js ⑦). 없으면 아래 예전 문구
    if (c === "server_not_connected") return "Twelve Data 커넥터가 연결돼 있지 않습니다. Claude 의 커넥터 설정에서 연결해 주세요.";
    if (c === "needs_reauth") return "Twelve Data 연결이 만료됐습니다. Claude 의 커넥터 설정에서 다시 연결해 주세요.";
    if (c === "consent_denied" || c === "user_denied" || c === "cancelled" || c === "not_granted") return "허용하지 않아 불러오지 않았습니다. 버튼을 누르면 다시 묻습니다.";
    if (c === "blocked_by_policy") return "이 계정의 설정 때문에 이 화면에서는 커넥터를 쓸 수 없습니다.";
    if (c === "rate_limited") return "너무 자주 불렀습니다(1분에 8번까지). 1분 뒤 다시 눌러 주세요.";
    return "시세를 불러오지 못했습니다 (" + (c || "코드 없음") + (e && e.message ? ": " + String(e.message).slice(0, 80) : "") + "). 잠시 뒤 다시 눌러 주세요.";
  }
  function say(text, tone, parts) { Q.msg = text; Q.tone = tone || ""; stateEl.className = "wqstate" + (tone ? " " + tone : ""); if (parts && typeof tpbPut === "function") tpbPut(stateEl, parts, "단추를 다시 눌러 주세요"); else stateEl.textContent = text; }   // 실패(parts)는 짧은 안내 + "까닭 보기"(topbar.js)
  function paintNote() {
    const n = symbols().length, parts = Math.ceil(n / WQ_CHUNK);
    noteEl.textContent = "누를 때만 불러옵니다(자동 반복 없음). 출처 Twelve Data(무료 요금제, 1분에 8번까지)"
      + (parts > 1 ? " — 관심종목 " + n + "개를 " + WQ_CHUNK + "개씩 나눠 받아 모두 받는 데 약 " + (parts - 1) + "분이 걸립니다" : "")
      + ". 프리·애프터마켓 가격이 있으면 함께 보이고 야간 거래 가격은 오지 않습니다. 줄의 큰 숫자는 저장된 종가 그대로이고, 받은 가격은 그 아래 줄에 따로 보입니다. 화면을 다시 열면 받은 가격은 사라집니다. 오늘 이 기기에서 부른 횟수 " + calls(0) + "번(하루 800번까지). 매수·매도 추천이 아닙니다.";
  }
  // 줄마다 받은 가격을 그린다 (watch.js 의 renderWatch 가 목록을 새로 그릴 때마다 부른다)
  function paint() {
    document.querySelectorAll("#watchList [data-wq]").forEach(el => {
      const s = el.dataset.wq, g = Q.got[s], er = Q.err[s]; el.textContent = "";
      if (!g && !er) { el.hidden = true; return; }
      el.hidden = false;
      const add = (text, cls) => { const sp = document.createElement("span"); sp.textContent = text; if (cls) sp.className = cls; el.appendChild(sp); };
      if (!g) { add("지금 가격을 받지 못함 — " + er, "wqwarn"); return; }
      const q = g.q; let pct = q.pct != null ? q.pct : q.prev ? (q.price / q.prev - 1) * 100 : null, spn = "";
      const spv = (p, r) => (typeof window.spdView === "function" && p > 0 && r > 0 ? window.spdView(s, p, r) : null), s1 = pct == null ? null : spv(q.price, q.prev || q.price / (1 + pct / 100)); if (s1 && (s1.fix || s1.note)) { pct = s1.pct; spn = s1.note; }   // 분할 첫날 바로잡기(splitday.js)
      add("지금", "wqk"); add(money(q.price), "wqp num");
      if (pct == null && spn) add(spn, "wqwhen"); if (pct != null) add(signed(pct) + " 전일 대비" + (spn ? " · " + spn : ""), "num " + (pct < 0 ? "down" : "up"));
      add((q.open ? "장중" : "정규장 마감" + (q.day ? " · " + q.day.slice(5).replace("-", "/") + " 종가" : "")) + " · " + kst(g.at) + " 받음", "wqwhen");
      if (q.ext) { let ep = q.extPct != null ? q.extPct : (q.ext / q.price - 1) * 100, epn = ""; const s2 = spv(q.ext, q.price); if (s2 && (s2.fix || s2.note)) { ep = s2.pct; epn = " · " + s2.note; } const ses = typeof rtSession === "function" ? rtSession(q.extAt * 1000) : "시간외";
        add(ses + " " + money(q.ext) + " (" + (ep == null ? "" : signed(ep) + ", ") + "정규장 종가 대비" + epn + ") · " + kst(q.extAt * 1000, true) + " 한국시간", "wqext num " + (ep < 0 ? "down" : "up")); }
    });
    const left = Q.lastAt ? WQ_KEEP_MS - (Date.now() - Q.lastAt) : 0;
    btn.disabled = Q.busy || left > 0 || !symbols().length;
    btn.textContent = Q.busy ? "받는 중…" : "지금 가격 한 번에 받기";
  }
  window.paintWatchLive = paint; addEventListener("spd-ready", () => paint());

  async function run() {
    if (Q.busy) return;
    const list = symbols(); if (!list.length) { say("관심종목이 없습니다.", "warn"); return; }
    if (calls(0) + list.length > DAY_CAP) { say("오늘 무료 한도(하루 800번)에 가까워 받지 않았습니다. 한국시간 09:00 이후 다시 눌러 주세요.", "warn"); return; }
    Q.busy = true; Q.err = {}; paint(); say("시세를 불러오는 중…");
    const parts = wqChunks(list, WQ_CHUNK); let done = 0, failed = "";
    try {
      const mcp = window.claude && window.claude.use ? await window.claude.use("mcp") : null;
      if (!mcp) { const why = typeof connNone === "function" ? connNone("Twelve Data", "관심종목 지금 가격을 받습니다") : "이 화면에서는 커넥터를 쓸 수 없습니다. Claude 앱에서 이 화면을 열어 주세요."; say(why, "warn", [why]); return; }
      const pay = r => { if (r && typeof r.payload === "string" && r.payload) return r.payload; if (r && Array.isArray(r.content)) { const t = r.content.filter(c => c && typeof c.text === "string").map(c => c.text).join("\n"); if (t) return t; } return r && r.payload !== undefined ? r.payload : r; };
      for (let i = 0; i < parts.length; i++) {
        if (i) { for (let left = WQ_GAP_MS; left > 0; left -= 1000) { say(list.length + "개 중 " + done + "개 받음 · 다음 묶음은 " + Math.ceil(left / 1000) + "초 뒤(1분에 8번 한도)"); await new Promise(r => { Q.timer = setTimeout(r, 1000); }); } say(list.length + "개 중 " + done + "개 받음 · 다음 묶음 받는 중…"); }
        const part = parts[i], raw = pay(await mcp.callTool(SERVER, "get_quote", { symbol: part.join(","), prepost: true })); calls(part.length);
        const res = wqParseBatch(raw, part), at = Date.now();
        if (res.fatal) { failed = res.fatal; break; }
        part.forEach(s => { if (res.quotes[s]) { Q.got[s] = { q: res.quotes[s], at }; done++; } else Q.err[s] = res.errors[s] || "받은 값을 읽지 못했습니다"; });
        if (!Object.keys(res.quotes).length && !Object.keys(res.errors).length) { let shape = ""; try { shape = (typeof raw === "string" ? raw : JSON.stringify(raw)).replace(/\s+/g, " ").slice(0, 90); } catch (e) {} failed = typeof connBad === "function" ? connBad("Twelve Data", raw, { what: "관심종목 지금 가격", again: "'지금 가격 한 번에 받기'를 누르면" }) : "받은 값의 모양이 예상과 다릅니다. 진단: " + shape; break; }
        paint();
      }
      const miss = list.length - done;
      if (failed) say((done ? done + "개는 받았고 나머지는 받지 못했습니다. " : "시세를 받지 못했습니다. ") + failed, "warn", [done ? done + "개는 받았고 나머지는 받지 못했습니다" : "", failed]);
      else say(list.length + "개 중 " + done + "개 받음 · " + kst(Date.now()) + (miss ? " · " + miss + "개는 받지 못함(줄마다 표시)" : ""), miss ? "warn" : "ok");
    } catch (e) { const why = reason(e); say((done ? done + "개는 받았습니다. " : "") + why, "warn", [done ? done + "개는 받았습니다" : "", why]); }
    finally { Q.busy = false; Q.lastAt = Date.now(); paint(); paintNote(); setTimeout(paint, WQ_KEEP_MS + 200); }
  }
  btn.addEventListener("click", run);
  document.addEventListener("books-ready", () => { paint(); paintNote(); });
  paint(); paintNote();
})();
