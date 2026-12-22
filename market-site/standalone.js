/* standalone.js — Claude 앱 밖(일반 웹사이트·홈 화면 앱)에서 이 화면을 쓸 때 커넥터 대신 쓰는 연결부.
   - window.claude.use("mcp") 를 흉내 낸다. 실제 데이터는 Stock Relay 워커(Cloudflare 무료)에서 받는다.
   - Twelve Data·Alpha Vantage 요청은 같은 모양의 값으로 바꿔 Alpaca 시세(Stock Relay 경유)로 채운다.
   - 키는 이 파일에 없다. Alpaca 키는 워커의 비밀 값에만 있다.
   - db·sample 은 없다(null) → 관심종목 등은 이 기기(브라우저)에만 저장된다. */
(function () {
  if (window.claude && typeof window.claude.use === "function") return;   // Claude 앱 안이면 아무것도 하지 않는다
  var RELAY = "https://stock-relay.wndqja791.workers.dev/mcp-k7q2x9";
  var seq = 0;
  function fail(code, msg) { var e = new Error(msg); e.code = code; return e; }

  async function probe(symbol) {
    var ctl = new AbortController(), t = setTimeout(function () { ctl.abort(); }, 20000);
    try {
      var r = await fetch(RELAY, { method: "POST", headers: { "content-type": "application/json" }, signal: ctl.signal,
        body: JSON.stringify({ jsonrpc: "2.0", id: ++seq, method: "tools/call", params: { name: "alpaca_probe", arguments: { symbol: symbol } } }) });
      if (!r.ok) throw fail("relay_http_" + r.status, "시세 중계 서버 응답 " + r.status);
      var j = await r.json();
      if (j.error) throw fail("relay_error", String(j.error.message || "중계 오류"));
      var text = (j.result && j.result.content && j.result.content[0] && j.result.content[0].text) || "";
      return text;
    } catch (e) { if (e && e.name === "AbortError") throw fail("timeout", "시세 중계 서버가 20초 안에 답하지 않았습니다"); throw e; }
    finally { clearTimeout(t); }
  }
  async function alpaca(path) {   // 본문(JSON)만 돌려준다
    var o = JSON.parse(await probe(path));
    if (!o.ok) throw fail("relay_refused", o.error || "중계 서버가 거절했습니다");
    if (o.status !== 200) throw fail("alpaca_" + o.status, "Alpaca 응답 " + o.status + ": " + String(o.body).slice(0, 80));
    return JSON.parse(o.body);
  }
  var etFmt = new Intl.DateTimeFormat("sv-SE", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false });
  function et(iso) { return etFmt.format(new Date(iso)).replace("T", " "); }   // "2026-12-21 15:55:00"
  function marketOpen() {
    var s = et(new Date().toISOString()), d = new Date(new Date().toLocaleString("en-US", { timeZone: "America/New_York" })).getDay(), hm = s.slice(11, 16);
    return d >= 1 && d <= 5 && hm >= "09:30" && hm < "16:00";
  }
  function ok(obj) { var text = typeof obj === "string" ? obj : JSON.stringify(obj); return { content: [{ type: "text", text: text }], payload: text, isError: false }; }
  function symList(s) { return String(s || "").split(",").map(function (x) { return x.trim().toUpperCase(); }).filter(function (x) { return /^[A-Z][A-Z0-9.\-]{0,9}$/.test(x); }); }

  // Twelve Data get_quote 와 같은 모양
  async function tdQuote(input) {
    var syms = symList(input.symbol); if (!syms.length) throw fail("unsupported_symbol", "이 사이트에서는 미국 주식·ETF 티커만 받을 수 있습니다");
    var snap = await alpaca("/v2/stocks/snapshots?symbols=" + syms.map(encodeURIComponent).join(",") + "&feed=iex"), open = marketOpen(), out = {};
    syms.forEach(function (s) {
      var x = snap[s]; if (!x || !x.latestTrade) { out[s] = { status: "error", code: 404, message: "시세 없음" }; return; }
      var price = x.latestTrade.p, prev = x.prevDailyBar ? x.prevDailyBar.c : null, d = x.dailyBar || {};
      var tday = x.dailyBar ? et(x.dailyBar.t).slice(0, 10) : et(x.latestTrade.t).slice(0, 10);
      if (prev && x.dailyBar && et(x.latestTrade.t).slice(0, 10) !== tday) prev = x.dailyBar.c;
      out[s] = { symbol: s, datetime: et(x.latestTrade.t).slice(0, 10), open: String(d.o || price), high: String(d.h || price), low: String(d.l || price), close: String(price), volume: String(d.v || 0),
        previous_close: prev == null ? "" : String(prev), change: prev ? String(price - prev) : "", percent_change: prev ? String((price / prev - 1) * 100) : "",
        is_market_open: open, last_quote_at: Math.floor(Date.parse(x.latestTrade.t) / 1000), source: "Alpaca IEX (Stock Relay)" };
    });
    return ok(syms.length === 1 ? out[syms[0]] : out);
  }
  // Twelve Data get_time_series 와 같은 모양(정규장 봉만)
  var TF = { "1min": ["1Min", 4], "5min": ["5Min", 6], "15min": ["15Min", 10], "30min": ["30Min", 20], "1h": ["1Hour", 40], "1day": ["1Day", 400] };
  async function tdSeries(input) {
    var syms = symList(input.symbol), iv = String(input.interval || "1day"), n = Math.min(+input.outputsize || 100, 5000), tf = TF[iv];
    if (syms.length !== 1 || !tf) throw fail("unsupported_symbol", "이 사이트에서는 미국 주식·ETF 봉만 받을 수 있습니다(환율 등은 저장된 값 사용)");
    var start = new Date(Date.now() - tf[1] * 86400000).toISOString().slice(0, 19) + "Z";
    var j = await alpaca("/v2/stocks/bars?symbols=" + encodeURIComponent(syms[0]) + "&timeframe=" + tf[0] + "&feed=iex&limit=10000&sort=asc&start=" + start + (iv === "1day" ? "&adjustment=split" : ""));
    var bars = (j.bars && j.bars[syms[0]]) || [], vals = [];
    bars.forEach(function (b) { var t = et(b.t); if (iv !== "1day" && (t.slice(11, 16) < "09:30" || t.slice(11, 16) >= "16:00")) return;
      vals.push({ datetime: iv === "1day" ? t.slice(0, 10) : t, open: String(b.o), high: String(b.h), low: String(b.l), close: String(b.c), volume: String(b.v) }); });
    vals = vals.slice(-n).reverse();
    return ok({ meta: { symbol: syms[0], interval: iv, source: "Alpaca IEX (Stock Relay)" }, values: vals, status: "ok" });
  }
  // Alpha Vantage GLOBAL_QUOTE 와 같은 모양
  async function avQuote(input) {
    var s = symList(input.symbol)[0]; if (!s) throw fail("unsupported_symbol", "티커 형식이 아닙니다");
    var snap = await alpaca("/v2/stocks/snapshots?symbols=" + encodeURIComponent(s) + "&feed=iex"), x = snap[s];
    if (!x || !x.dailyBar) throw fail("no_data", "시세 없음");
    var d = x.dailyBar, p = x.latestTrade ? x.latestTrade.p : d.c, prev = x.prevDailyBar ? x.prevDailyBar.c : null;
    return ok({ "Global Quote": { "01. symbol": s, "02. open": String(d.o), "03. high": String(d.h), "04. low": String(d.l), "05. price": String(p), "06. volume": String(d.v),
      "07. latest trading day": et(d.t).slice(0, 10), "08. previous close": prev == null ? "" : String(prev), "10. change percent": prev ? ((p / prev - 1) * 100).toFixed(4) + "%" : "" } });
  }

  var mcp = {
    async callTool(server, tool, input) {
      input = input || {};
      if (server === "Stock Relay" && (tool === "alpaca_probe" || tool === "alpaca_get")) {
        var sym = tool === "alpaca_get" ? String(input.path || "") + (input.query ? "?" + input.query : "") : String(input.symbol || "");
        var text = await probe(sym), o = null; try { o = JSON.parse(text); } catch (e) {}
        return { content: [{ type: "text", text: text }], payload: text, isError: !!(o && o.ok === false) };
      }
      if (server === "Twelve Data" && tool === "get_quote") return tdQuote(input);
      if (server === "Twelve Data" && tool === "get_time_series") return tdSeries(input);
      if (server === "Alpha Vantage MCP Server" && tool === "GLOBAL_QUOTE") return avQuote(input);
      throw fail("not_on_site", server + " 자료는 웹사이트판에서 실시간으로 받지 않습니다(저장된 값으로 표시)");
    },
  };
  window.claude = { site: true, use: async function (name) { return name === "mcp" ? mcp : null; } };
})();
