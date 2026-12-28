// newsfeed.js — 뉴스 탭의 "실시간 뉴스 피드" (2026-12-18, 사용자 요청: 뉴스 업그레이드).
// 화면이 직접 만든 커넥터 Stock Relay 로 Alpaca 뉴스 자료(/v1beta1/news, 무료 키로 오는 것을 17:34 KST 에 직접 확인)를 읽어 관심종목 기사 제목·링크를 맨 위에 더한다.
// 뉴스 탭을 보고 있으면 2분마다, 차트 탭이면 5분마다. 새 제목만 Claude(sample, 웹 검색 없음)로 한국어로 옮긴다. 기사 본문은 옮기지 않는다. 예측·추천은 만들지 않는다.
// newslive.js 다음에 불러온다. 저장은 newslive.js 와 같은 localStorage "news-live-v1"(36시간) — liveMerge·liveNorm·LIVE_SKIP·NW 는 그 파일들의 것이다.
// 계산만 하는 feedParse 는 node 로 테스트할 수 있다.
function feedParse(payload, allowed, now) {
  const js = v => { if (v && typeof v === "object") return v; try { return JSON.parse(String(v)); } catch (e) { return null; } };
  let o = js(payload); if (!o) return null;
  if (o.ok === false) return { err: String(o.error || "서버가 거절했습니다").slice(0, 100), items: [] };
  if (typeof o.body === "string") { if (o.status !== 200) return { err: "Alpaca 응답 " + o.status, items: [] }; o = js(o.body); if (!o) return null; }
  if (!Array.isArray(o.news)) return null;
  const ok = new Set(allowed || []), skip = typeof LIVE_SKIP !== "undefined" ? LIVE_SKIP : /should you buy|price prediction|price target|stocks? to buy/i;
  const host = u => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch (e) { return ""; } };
  const items = o.news.map(n => {
    if (!n || typeof n.headline !== "string" || !n.headline.trim() || !/^https:\/\/[^\s"'<>]+$/.test(n.url || "")) return null;
    const ms = Date.parse(n.created_at || n.updated_at || ""); if (!isFinite(ms) || now - ms > 36 * 3600000 || ms - now > 600000) return null;
    return { title: n.headline.trim().slice(0, 300), ko: "", publisher: (host(n.url) || "매체 미확인") + " · 실시간 피드", time_utc: new Date(ms).toISOString(), day_et: null,
      tickers: (Array.isArray(n.symbols) ? n.symbols : []).filter(s => typeof s === "string" && ok.has(s)).slice(0, 5), url: n.url, live: true, feed: true, found_ms: ms,
      sum: "", sum_en: typeof n.summary === "string" ? n.summary.trim().slice(0, 300) : "" };
  }).filter(it => it && !skip.test(it.title));
  return { err: "", items };
}
if (typeof module !== "undefined") module.exports = { feedParse };

if (typeof document !== "undefined") (function () {
  const host = document.getElementById("newsLive"); if (!host || typeof NW === "undefined" || typeof liveMerge !== "function") return;
  const note = document.createElement("p"); note.className = "foot"; note.id = "newsFeedNote"; note.setAttribute("aria-live", "polite"); host.appendChild(note);
  const KEY = "news-live-v1", SERVER = "Stock Relay", MAX_AGE = 36 * 3600000, KEEP = 60;
  const read = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } };
  const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  const hhmm = ms => { const k = new Date(ms + 9 * 3600000), p = n => String(n).padStart(2, "0"); return p(k.getUTCHours()) + ":" + p(k.getUTCMinutes()); };
  const F = { busy: false, tryAt: 0, okAt: 0, stop: "", koOff: false };
  const say = (t, bad) => { if (bad && typeof tpbPut === "function") { tpbPut(note, t, "", "실시간 피드: ", () => { F.stop = ""; load(true); }); return; } note.classList.remove("tpbfold", "uierr"); note.textContent = "실시간 피드: " + t; };   // 실패는 짧은 안내 + "까닭 보기"(topbar.js)
  const syms = () => { let s = []; try { s = watchItems(order, W.docs).map(x => x.sym); } catch (e) { try { s = order.slice(); } catch (e2) { s = []; } } try { if (state && state.sym) s.unshift(state.sym); } catch (e) {} return [...new Set(s)].filter(x => /^[A-Z][A-Z0-9.\-]{0,9}$/.test(x)).slice(0, 12); };
  const kept = () => read(KEY, []).filter(it => it && it.live && it.found_ms && Date.now() - it.found_ms < MAX_AGE && typeof it.title === "string");
  function apply() {
    if (NW.state === "loading") return;
    const k = kept(); if (!k.length) return;
    if (!NW.data || !Array.isArray(NW.data.items)) NW.data = { updated_at_kst: "", source: "실시간 피드", items: [] };
    NW.data.items = liveMerge(NW.data.items, k, 80); if (NW.data.items.length) NW.state = "ok";
    if (typeof currentTab !== "undefined" && currentTab === "news" && typeof onShow !== "undefined" && onShow.news) onShow.news();
    if (typeof paintChartNews === "function") paintChartNews();
  }
  // 새 제목만 한국어로(제목에 없는 내용 금지). 실패하면 원문 제목만 보인다
  async function translate(list) {
    if (F.koOff || !list.length || !window.claude || !window.claude.use) return;
    try {
      const sample = await window.claude.use("sample"); if (!sample) { F.koOff = true; return; }
      const r = await sample("다음은 영어 기사 제목(t)과 한 줄 요약(s) 목록이다. 각각 한국어로 옮겨라. 원문에 없는 내용은 더하지 말고, 의견·전망·추천도 쓰지 않는다. 회사 이름과 숫자는 그대로 둔다. s 가 빈 문자열이면 빈 문자열로 둔다. 출력: 같은 순서의 JSON 배열 하나만, 각 항목은 {\"t\":\"…\",\"s\":\"…\"}, 다른 글자 없이.\n" + JSON.stringify(list.map(it => ({ t: it.title, s: it.sum_en || "" }))), { modelTier: "quick" });
      const t = String(r && r.text || ""), a = t.indexOf("["), b = t.lastIndexOf("]"), arr = a >= 0 && b > a ? JSON.parse(t.slice(a, b + 1)) : [];
      if (Array.isArray(arr) && arr.length === list.length) list.forEach((it, i) => { const x = arr[i]; if (x && typeof x.t === "string") it.ko = x.t.trim().slice(0, 200); if (x && typeof x.s === "string" && it.sum_en) it.sum = x.s.trim().slice(0, 300); });
    } catch (e) { if (e && /denied|not_granted|cancel|policy|rate_limited/.test(String(e.code || ""))) F.koOff = true; }
  }
  async function load(byHand) {
    if (F.busy) return; const ss = syms(); if (!ss.length) return;
    F.busy = true; F.tryAt = Date.now();
    try {
      const mcp = window.claude && window.claude.use ? await window.claude.use("mcp") : null;
      if (!mcp) { F.stop = typeof connNone === "function" ? connNone("Stock Relay", "실시간 뉴스 피드를 받습니다") : "Claude 앱에서 이 화면을 열면 받습니다."; say(F.stop, true); return; }
      const r = await mcp.callTool(SERVER, "alpaca_probe", { symbol: "/v1beta1/news?symbols=" + ss.map(encodeURIComponent).join(",") + "&limit=40&sort=desc" });
      const pay = r && typeof r.payload === "string" && r.payload ? r.payload : r && Array.isArray(r.content) ? (r.content.filter(c => c && typeof c.text === "string").map(c => c.text).join("\n") || r.payload) : r && r.payload !== undefined ? r.payload : r;
      const got = feedParse(pay, ss, Date.now());
      if (!got) { say(typeof connBad === "function" ? connBad("Stock Relay", pay, { what: "뉴스 목록", again: "'지금 뉴스 새로 찾기'를 누르거나 2분 뒤" }) : "받은 값을 읽지 못했습니다. 진단: " + String(typeof pay === "string" ? pay : JSON.stringify(pay)).replace(/\s+/g, " ").slice(0, 80), true); return; }
      if (got.err) { say(got.err, true); return; }
      const old = kept(), have = new Set(old.map(it => liveNorm(it.url) || it.title)), fresh = got.items.filter(it => !have.has(liveNorm(it.url) || it.title));
      F.okAt = Date.now(); F.stop = "";
      if (fresh.length) {
        await translate(fresh.slice(0, 20)); fresh.forEach(it => { delete it.sum_en; });
        const all = fresh.concat(old).sort((a, b) => (b.found_ms || 0) - (a.found_ms || 0)).slice(0, KEEP);
        write(KEY, all); apply();
      }
      say(hhmm(F.okAt) + " 한국시간에 확인 · 새 기사 " + fresh.length + "건 · 관심종목 " + ss.length + "개 대상 · 뉴스 탭을 보는 동안 2분마다 자동 확인(출처: Stock Relay 커넥터의 Alpaca 뉴스 자료, 제목과 링크만).");
    } catch (e) {
      const c = e && e.code ? String(e.code) : "";
      const m = typeof connWhy === "function" && c ? connWhy("Stock Relay", e, { again: "'지금 뉴스 새로 찾기'를 누르면" }) : c === "server_not_connected" ? "Stock Relay 커넥터가 연결돼 있지 않습니다." : /consent|denied|cancel|not_granted/.test(c) ? "허용하지 않아 받지 않았습니다. '지금 뉴스 새로 찾기'를 누르면 다시 묻습니다." : "이번에는 받지 못했습니다 (" + (c || "코드 없음") + "). 잠시 뒤 다시 확인합니다.";
      if (/consent|denied|cancel|not_granted|policy|not_connected|reauth/.test(c) || (typeof connStop === "function" && connStop(c))) F.stop = m; say(m, true);
    } finally { F.busy = false; }
  }
  function tick() {
    if (F.busy || F.stop || document.hidden || typeof currentTab === "undefined") return;
    const gap = Date.now() - F.tryAt;
    if ((currentTab === "news" && gap >= 120000) || (currentTab === "chart" && gap >= 300000)) load(false);
  }
  // 키워드 거르기 칸(세이브 앱의 키워드 기능을 본뜸 — 이 화면에서는 알림이 아니라 목록 거르기)
  const kwRow = document.createElement("div"); kwRow.className = "nkw"; const kw = document.createElement("input"); kw.type = "search"; kw.id = "newsKw"; kw.placeholder = "키워드로 거르기"; kw.title = "키워드로 거르기 (예: 실적 연준) — 옆 단추를 눌러도 됩니다"; kw.setAttribute("aria-label", "뉴스 키워드 거르기"); kw.value = read("news-kw", "") || ""; NW.kw = kw.value; kwRow.appendChild(kw);
  ["실적", "연준", "금리", "관세", "AI", "반도체"].forEach(w => { const b = document.createElement("button"); b.type = "button"; b.className = "tog"; b.textContent = w; b.dataset.kw = w; kwRow.appendChild(b); });
  const clr = document.createElement("button"); clr.type = "button"; clr.className = "tog"; clr.textContent = "지우기"; clr.dataset.kw = ""; kwRow.appendChild(clr);
  host.insertBefore(kwRow, note);
  const setKw = v => { NW.kw = v; write("news-kw", v); NW.shown = typeof NEWS_STEP !== "undefined" ? NEWS_STEP : 20; if (basicShow) basicShow(); };
  let basicShow = null, kwT = 0;
  kw.addEventListener("input", () => { clearTimeout(kwT); kwT = setTimeout(() => setKw(kw.value), 250); });
  kwRow.addEventListener("click", e => { const b = e.target.closest("button[data-kw]"); if (!b) return; kw.value = b.dataset.kw; setKw(kw.value); });
  const btn = document.getElementById("newsNow"); if (btn) btn.addEventListener("click", () => { F.stop = ""; load(true); });
  say("뉴스 탭을 열면 관심종목 기사를 바로 받아옵니다.");
  setInterval(tick, 15000); document.addEventListener("visibilitychange", tick);
  const prev = typeof onShow !== "undefined" ? onShow.news : null; basicShow = prev;
  if (prev) onShow.news = function () { prev(); if (!F.busy && !F.stop && Date.now() - F.tryAt >= 120000) setTimeout(() => load(false), 0); };
  setTimeout(tick, 4000);
})();
