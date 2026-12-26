// live.js — "지금 가격 불러오기": 사용자가 누를 때만 Alpha Vantage 커넥터(GLOBAL_QUOTE)로 지금 보는 종목의 최신 시세를 한 번 가져온다.
// 무료 키는 하루 25번·1초에 1번 제한이라 자동으로 되풀이해 부르지 않는다. 같은 종목은 10분 동안 다시 부르지 않고 받아 둔 값을 보여 준다.
// app.js 의 전역 state.sym(지금 보는 종목)을 읽는다. report.js 다음, status.js 앞에서 불러온다.
(function () {
  const SERVER = "Alpha Vantage MCP Server", TOOL = "GLOBAL_QUOTE", KEEP_MS = 10 * 60 * 1000, DAY_LIMIT = 25;
  const btn = document.getElementById("liveBtn"), out = document.getElementById("liveOut"), note = document.getElementById("liveNote");
  if (!btn || !out || !note) return;
  const kept = {};   // sym -> { r, at }
  let shown = null, busy = false;

  const today = () => new Date().toISOString().slice(0, 10);
  function countToday(add) {   // 이 기기에서 오늘(UTC) 부른 횟수. 저장소를 못 쓰면 null
    try { const v = JSON.parse(localStorage.getItem("live-calls") || "{}"), n = (v.day === today() ? v.n || 0 : 0) + (add || 0);
      if (add) localStorage.setItem("live-calls", JSON.stringify({ day: today(), n })); return n; } catch (e) { return null; }
  }
  function say(text, tone) { out.className = "liveout num" + (tone ? " " + tone : ""); if (tone === "warn" && typeof tpbPut === "function") tpbPut(out, text, "조금 뒤 다시 눌러 주세요"); else out.textContent = text; }   // 실패는 짧은 안내 + "까닭 보기"(topbar.js)
  function paintNote() { const n = countToday(0);
    note.textContent = "누를 때만 불러옵니다. 무료 한도는 하루 " + DAY_LIMIT + "번이고 자동 업데이트와 함께 씁니다." + (n ? " 오늘 이 기기에서 " + n + "번 불렀습니다." : ""); }

  // 받은 값의 모양: {"Global Quote": {"05. price": "859.81", ...}} (JSON) 또는 머리글이 있는 CSV 글자. 한도를 넘으면 {"error": {...}}
  function parse(payload) {
    let p = payload;
    if (typeof p === "string") {
      const text = p.trim();
      try { p = JSON.parse(text); } catch (e) {
        const lines = text.split(/\r?\n/); if (lines.length < 2 || lines[0].indexOf(",") < 0) return {};
        const head = lines[0].split(","), cells = lines[1].split(","); p = {}; head.forEach((h, i) => { p[h] = cells[i]; });
      }
    }
    if (!p || typeof p !== "object") return {};
    if (p.error) return { error: true };
    const q = p["Global Quote"] || p, keys = Object.keys(q);
    const pick = words => { const k = keys.find(x => words.every(w => x.toLowerCase().replace(/[^a-z]/g, "").indexOf(w) >= 0)); return k ? String(q[k]) : ""; };
    const num = s => { const v = parseFloat(String(s).replace("%", "")); return isFinite(v) ? v : null; };
    const dayText = pick(["latest"]).slice(0, 10);
    return { price: num(pick(["price"])), pct: num(pick(["change", "percent"])), day: /^\d{4}-\d{2}-\d{2}$/.test(dayText) ? dayText : "",
      o: num(pick(["open"])), h: num(pick(["high"])), l: num(pick(["low"])), v: num(pick(["volume"])) };
  }
  // 받은 시세가 저장된 마지막 일봉보다 새 거래일이면 차트 맨 끝에 그 날의 봉을 붙인다(장중이면 아직 확정 전인 봉).
  // 이미 이 버튼으로 붙인 봉이면 새 값으로 바꾼다. 저장된 확정 일봉은 건드리지 않는다. 화면을 다시 열면 저장된 값으로 돌아간다.
  function applyToChart(sym, r) {
    try {
      if (typeof books === "undefined" || typeof seriesOf !== "function" || typeof weeklyOf !== "function" || typeof render !== "function") return "";
      const b = books[sym]; if (!b || !b.rows || !b.rows.length || !r.day) return "";
      const ok = [r.o, r.h, r.l, r.price, r.v].every(x => x != null && x > 0) && r.l <= Math.min(r.o, r.price) + 1e-9 && r.h >= Math.max(r.o, r.price) - 1e-9;
      if (!ok) return "";
      const last = b.rows[b.rows.length - 1], bar = { d: r.day, o: r.o, h: r.h, l: r.l, c: r.price, v: r.v, live: true };
      let rows;
      if (r.day > last.d) rows = b.rows.concat([bar]);
      else if (r.day === last.d && last.live) rows = b.rows.slice(0, -1).concat([bar]);
      else return "";
      books[sym] = Object.assign({}, b, { w: seriesOf(weeklyOf(rows)) }, seriesOf(rows));
      if (state.sym === sym) render();
      return " · 차트 맨 끝에 " + r.day.slice(5).replace("-", "/") + " 봉을 넣었습니다(장중이면 확정 전)";
    } catch (e) { return ""; }
  }
  function show(sym, r, at, fromKept) {
    const clock = new Date(at).toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit", hour12: false });
    const sp = r.pct != null && typeof window.spdView === "function" ? window.spdView(sym, r.price, r.price / (1 + r.pct / 100)) : null, rp = sp && (sp.fix || sp.note) ? sp.pct : r.pct;   // 분할 첫날 바로잡기(splitday.js)
    const pct = (rp == null ? "" : " · 전일 대비 " + (rp < 0 ? "\u2212" : "+") + Math.abs(rp).toFixed(2) + "%") + (sp && sp.note ? " · " + sp.note : "");
    say(sym + " $" + r.price.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + pct + (r.day ? " · 거래일 " + r.day : "") + " · " + clock + "에 불러옴" + (fromKept ? "(10분 안이라 다시 부르지 않음)" : ""),
      rp == null ? "" : rp < 0 ? "down" : "up");
    shown = sym;
  }
  function reason(code) {
    if (typeof connWhy === "function" && code) return connWhy("Alpha Vantage", code, { again: "다시 누르면" });   // 한 형식 안내(ui.js ⑦). 없으면 아래 예전 문구
    if (code === "server_not_connected") return "Alpha Vantage 커넥터가 연결돼 있지 않습니다. Claude 의 커넥터 설정에서 연결해 주세요.";
    if (code === "needs_reauth") return "Alpha Vantage 연결이 만료됐습니다. Claude 의 커넥터 설정에서 다시 연결해 주세요.";
    if (code === "consent_denied" || code === "user_denied" || code === "cancelled") return "허용하지 않아 불러오지 않았습니다.";
    if (code === "blocked_by_policy") return "이 계정의 설정 때문에 이 화면에서는 커넥터를 쓸 수 없습니다.";
    return "시세를 불러오지 못했습니다" + (code ? " (" + code + ")" : "") + ". 잠시 뒤 다시 눌러 주세요.";
  }
  async function load() {
    if (busy || typeof state === "undefined" || !state.sym) return;
    const sym = state.sym, k = kept[sym];
    if (k && Date.now() - k.at < KEEP_MS) { show(sym, k.r, k.at, true); return; }
    busy = true; btn.disabled = true; say(sym + " 시세를 불러오는 중…");
    try {
      const mcp = window.claude && window.claude.use ? await window.claude.use("mcp") : null;
      if (!mcp) { say(typeof connNone === "function" ? connNone("Alpha Vantage", "지금 시세를 받습니다") : "이 화면에서는 커넥터를 쓸 수 없습니다. Claude 앱에서 이 화면을 열어 주세요.", "warn"); return; }
      const res = await mcp.callTool(SERVER, TOOL, { symbol: sym, datatype: "json" });
      countToday(1);
      const r = parse(res && res.payload !== undefined ? res.payload : res);
      if (r.error) { say("오늘 무료 한도(하루 " + DAY_LIMIT + "번)를 다 썼거나 너무 빨리 불렀습니다. 나중에 다시 눌러 주세요.", "warn"); return; }
      if (r.price == null) { say(typeof connBad === "function" ? connBad("Alpha Vantage", res && res.payload !== undefined ? res.payload : res, { what: "지금 시세", again: "버튼을 누르면" }) : "시세를 받았지만 읽지 못했습니다(받은 값의 모양이 예상과 다름).", "warn"); return; }
      kept[sym] = { r, at: Date.now() }; show(sym, r, kept[sym].at, false);
      const added = applyToChart(sym, r); kept[sym].added = added; if (added) out.textContent += added;
    } catch (e) { say(reason(e && e.code ? String(e.code) : ""), "warn"); }
    finally { busy = false; btn.disabled = false; paintNote(); }
  }
  btn.addEventListener("click", load);
  addEventListener("spd-ready", () => { const k = shown && kept[shown]; if (k && typeof state !== "undefined" && state.sym === shown && !busy) { show(shown, k.r, k.at, false); if (k.added) out.textContent += k.added; } });
  // 종목을 바꾸면 앞 종목의 값을 지운다(받아 둔 값이 10분 안이면 그것을 보여 준다)
  // 트레이딩뷰 링크는 지금 보는 종목을 따라간다(아티팩트 안에는 다른 사이트의 차트를 끼워 넣을 수 없어 새 창으로 연다)
  const tv = document.getElementById("tvLink");
  const link = () => { if (tv && typeof state !== "undefined" && state.sym) { const u = "https://www.tradingview.com/chart/?symbol=" + encodeURIComponent(state.sym); if (tv.getAttribute("href") !== u) tv.setAttribute("href", u); } };
  // 버튼으로 붙인(확정 전일 수 있는) 봉이 보이는 동안에는 맨 위 기준 문구를 "종가 기준"이 아니라 사실대로 바꾼다
  const basisFix = () => { try { const el = document.getElementById("basis"), b = typeof books !== "undefined" && state.sym ? books[state.sym] : null, last = b && b.rows[b.rows.length - 1];
    if (el && last && last.live) { const t = last.d.slice(5).replace("-", "/") + " 불러온 시세 포함(확정 전일 수 있음) · 실시간 아님"; if (el.textContent !== t) el.textContent = t; } } catch (e) {} };
  setInterval(() => { link(); basisFix(); }, 600); link();
  setInterval(() => { if (busy || typeof state === "undefined" || state.sym === shown) return; const sym = state.sym, k = kept[sym];
    if (k && Date.now() - k.at < KEEP_MS) show(sym, k.r, k.at, true); else { say(""); shown = sym; } }, 600);
  paintNote();
})();
