// newslive.js — 뉴스 탭 맨 위의 "지금 뉴스 새로 찾기" 버튼과 "5분마다 자동" 스위치 (2026-12-18, 사용자 요청: "5분마다 또는 내가 새로고침을 누르면 업데이트").
// 누르면 ① data/news.json 을 다시 읽고 ② 화면이 Claude 에게 웹 검색을 맡겨(아티팩트 선언의 sample.webSearch) 최근 기사 제목·매체·링크를 받아 목록 맨 위에 더한다.
// 받은 글자는 모두 news.js 의 newsRow 가 textContent 로 넣는다. 링크는 https 만 쓴다. 기사 본문은 옮기지 않는다. 심리 점수·예측·추천은 만들지 않는다.
// 직접 찾은 기사는 이 기기(localStorage)에만 36시간 남는다. news.js 다음에 불러온다. NW(뉴스 상태)·onShow.news·paintChartNews 는 news.js 의 것이다.
// 계산만 하는 liveNorm·livePick·liveMerge 는 node 로 require 해서 테스트할 수 있다.
const LIVE_KEEP = 40, LIVE_MAX_AGE = 36 * 3600 * 1000, LIVE_EVERY = 5 * 60 * 1000;
const LIVE_SKIP = /should you buy|buy the dip|price prediction|price target|millionaire|stocks? to buy|top picks?/i;

// 주소 비교용: https://, www., 끝의 /, ? 와 # 뒤를 뗀다
function liveNorm(u) { return String(u || "").replace(/^https?:\/\//i, "").replace(/^www\./i, "").replace(/[?#].*$/, "").replace(/\/+$/, "").toLowerCase(); }
// Claude 의 답(text)에서 JSON 배열을 꺼내 쓸 수 있는 기사만 남긴다. sources(검색이 실제로 돌려준 주소)가 있으면 그 안에 있는 주소의 기사만 남기고,
// 하나도 안 맞으면 sources 자체를 기사 줄로 쓴다. allowed: 붙여도 되는 티커 목록
function livePick(text, sources, allowed) {
  const ok = new Set(allowed || []), src = (Array.isArray(sources) ? sources : []).filter(s => s && /^https:\/\//.test(s.url || ""));
  let arr = [];
  try { const t = String(text || ""), a = t.indexOf("["), b = t.lastIndexOf("]"); if (a >= 0 && b > a) arr = JSON.parse(t.slice(a, b + 1)); } catch (e) { arr = []; }
  const clean = (Array.isArray(arr) ? arr : []).map(it => {
    if (!it || typeof it.title !== "string" || !it.title.trim() || !/^https:\/\/[^\s"'<>]+$/.test(it.url || "")) return null;
    const time = typeof it.time_utc === "string" && !isNaN(new Date(it.time_utc)) ? it.time_utc : null;
    return { title: it.title.trim().slice(0, 300), ko: typeof it.ko === "string" ? it.ko.trim().slice(0, 200) : "", publisher: typeof it.publisher === "string" ? it.publisher.trim().slice(0, 60) : "",
      time_utc: time, day_et: typeof it.day_et === "string" && /^\d{4}-\d{2}-\d{2}$/.test(it.day_et) ? it.day_et : null,
      tickers: (Array.isArray(it.tickers) ? it.tickers : []).filter(s => typeof s === "string" && ok.has(s)).slice(0, 5), url: it.url };
  }).filter(it => it && !LIVE_SKIP.test(it.title));
  if (!src.length) return { items: clean.slice(0, 12), checked: false };
  const known = new Set(src.map(s => liveNorm(s.url))), hit = clean.filter(it => known.has(liveNorm(it.url)));
  if (hit.length) return { items: hit.slice(0, 12), checked: true };
  const host = u => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch (e) { return ""; } };
  const fromSrc = src.filter(s => typeof s.title === "string" && s.title.trim() && !LIVE_SKIP.test(s.title)).map(s => ({ title: s.title.trim().slice(0, 300), ko: "", publisher: host(s.url), time_utc: null, day_et: null,
    tickers: [...ok].filter(t => new RegExp("(^|[^A-Za-z])" + t.replace(/[.\-]/g, "\\$&") + "([^A-Za-z]|$)").test(s.title)).slice(0, 5), url: s.url }));
  return { items: fromSrc.slice(0, 12), checked: true };
}
// 파일에서 온 기사(base) 위에 직접 찾은 기사(kept, 최신이 앞)를 얹는다. 같은 주소·같은 제목은 한 번만
function liveMerge(base, kept, most) {
  const key = it => liveNorm(it.url) || it.title, seen = new Set(), out = [];
  (kept || []).concat((base || []).filter(it => !it.live)).forEach(it => { const k = key(it); if (!seen.has(k)) { seen.add(k); out.push(it); } });
  return out.slice(0, most || 60);
}
/* 직접 찾기가 안 될 때 안내를 다른 카드의 커넥터 안내(ui.js connWhy)와 같은 형식으로(2026-12-30 16:10 개발 작업, 후보 12).
   "Claude 웹 검색 · 〈상태〉 — 〈할 일〉 〈뒤 말〉" 한 줄. 웹 검색은 커넥터가 아니라 아티팩트 선언의 sample(webSearch)이라 이름만 다르다.
   nlvNone(kind): 아예 쓸 수 없는 경우 — "none"(Claude 앱 밖) · "site"(웹사이트판, window.claude.site) · "nosearch"(웹 검색이 꺼진 화면)
   nlvWhy(e): 찾다가 실패한 경우 — 오류 코드는 ui.js connKind 로 나눈다(없으면 코드 글자만으로). 글자는 호출한 쪽이 textContent 로 넣는다. */
const NLV_NAME = "Claude 웹 검색", NLV_KEEP = "지금은 매시간 자동 업데이트가 채운 목록만 보입니다.";
function nlvNone(kind) {
  if (kind === "site") return NLV_NAME + " · 웹사이트판에서는 쓰지 않음 — Claude 앱(claude.ai 웹·휴대폰 앱)에서 이 화면을 열면 직접 찾습니다. 여기서는 다시 눌러도 같습니다. " + NLV_KEEP;
  if (kind === "nosearch") return NLV_NAME + " · 이 화면에서 쓸 수 없음 — 이 계정이나 지금 보기에서는 웹 검색이 꺼져 있어 직접 찾기가 안 됩니다. " + NLV_KEEP;
  return NLV_NAME + " · Claude 앱 밖에서 열림 — Claude 앱(claude.ai 웹·휴대폰 앱)에서 이 화면을 열면 직접 찾습니다. " + NLV_KEEP;
}
function nlvWhy(e) {
  const c = e == null ? "" : typeof e === "string" ? e : e.code ? String(e.code) : "";
  const k = typeof connKind === "function" ? connKind(c) : /denied|not_granted|cancelled|consent/.test(c) ? "denied" : c === "rate_limited" ? "busy" : "other";
  const msg = e && typeof e === "object" && e.message ? String(e.message).replace(/\s+/g, " ").replace(/[<>&]/g, "").replace(/[A-Za-z0-9_\-]{25,}/g, m => "…(" + m.length + "자)").slice(0, 60) : "";
  let state, fix;
  if (k === "denied") { state = "허용 안 함"; fix = "다시 누르면 또 물어봅니다."; }
  else if (c === "rate_limited") { state = "Claude 사용량 한도에 걸림"; fix = "잠시 뒤 다시 눌러 주세요. 5분마다 자동 찾기는 껐습니다."; }
  else if (k === "busy") { state = "잠시 응답 없음"; fix = "잠시 뒤 다시 눌러 주세요."; }
  else if (k === "blocked") { state = "이 화면에서 쓸 수 없음"; fix = "이 계정이나 지금 보기에서는 직접 찾기가 제공되지 않습니다."; }
  else if (k === "net") { state = c === "offline" ? "인터넷 연결 끊김" : "서버에 닿지 못함"; fix = (c === "offline" ? "휴대폰의 와이파이·데이터 연결을 확인한 뒤 " : "인터넷 연결을 확인한 뒤 ") + "다시 눌러 주세요."; }
  else if (k === "big") { state = "답이 너무 커서 못 받음"; fix = "잠시 뒤 다시 눌러 주세요."; }
  else { state = "찾지 못함(" + (c || "코드 없음") + (msg ? ": " + msg : "") + ")"; fix = "잠시 뒤 다시 눌러 주세요."; }
  return NLV_NAME + " · " + state + " — " + fix + " 아래 목록은 그대로입니다.";
}
if (typeof module !== "undefined") module.exports = { liveNorm, livePick, liveMerge, nlvNone, nlvWhy };

if (typeof document !== "undefined") (function () {
  const btn = document.getElementById("newsNow"), auto = document.getElementById("newsAuto"), note = document.getElementById("newsLiveNote");
  if (!btn || !note || typeof NW === "undefined") return;
  const KEY = "news-live-v1", AT = "news-live-at", AUTO = "news-live-auto";
  const read = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } };
  const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  const HELP = "누르면 Claude가 웹 검색으로 최근 기사 제목과 링크를 찾아 맨 위에 더합니다(처음 한 번은 허용을 묻습니다). 자동을 켜면 이 뉴스 탭을 보고 있는 동안 5분마다 찾고, 그만큼 Claude 사용량을 씁니다. 찾은 기사는 이 기기에만 남습니다. 거래소 속보처럼 초 단위로 오는 실시간은 아닙니다.";
  let busy = false, samplePromise = null, blocked = "";
  const say = (text, tone) => { note.textContent = text; note.className = "foot" + (tone ? " " + tone : ""); };
  const hhmm = ms => { const k = new Date(ms + 9 * 3600 * 1000), p = n => String(n).padStart(2, "0"); return p(k.getUTCHours()) + ":" + p(k.getUTCMinutes()); };
  const kept = () => read(KEY, []).filter(it => it && it.live && it.found_ms && Date.now() - it.found_ms < LIVE_MAX_AGE && typeof it.title === "string");
  const symsNow = () => { let s = []; try { s = watchItems(order, W.docs).map(x => x.sym); } catch (e) { try { s = order.slice(); } catch (e2) { s = []; } } return s.filter(x => /^[A-Z][A-Z0-9.\-]{0,9}$/.test(x)).slice(0, 10); };

  // 저장해 둔 "직접 찾은 기사"를 지금 목록 위에 얹고 다시 그린다
  function apply() {
    if (NW.state === "loading") return false;
    const k = kept(); if (!k.length && !(NW.data && NW.data.items && NW.data.items.some(it => it.live))) return true;
    if (!NW.data || !Array.isArray(NW.data.items)) NW.data = { updated_at_kst: "", source: "직접 찾은 기사", items: [] };
    NW.data.items = liveMerge(NW.data.items, k, 60);
    if (NW.data.items.length) NW.state = "ok";
    if (typeof onShow !== "undefined" && onShow.news) onShow.news();
    if (typeof paintChartNews === "function") paintChartNews();
    return true;
  }
  // 자동 업데이트가 올려 둔 파일을 다시 읽는다(새 판이 올라왔으면 그 내용)
  async function reloadFile() {
    try { const res = await fetch("data/news.json?t=" + Date.now(), { cache: "no-store" }); if (!res.ok) return;
      const d = await res.json(); if (!d || !Array.isArray(d.items)) return;
      d.items = d.items.filter(it => it && typeof it.title === "string" && it.title).slice(0, 60); NW.data = d; NW.state = d.items.length ? "ok" : NW.state;
    } catch (e) {}
  }
  function prompt(syms) {
    const now = new Date(), et = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }).format(now);
    return "지금은 " + now.toISOString().slice(0, 16) + "Z (미국 동부 " + et + ")이다. 웹 검색으로 최근 12시간 안에 나온 미국 주식시장 기사를 찾아라.\n"
      + "대상: ① 미국 증시 전체(지수, 연준, 경제 지표, 큰 실적 발표) ② 종목: " + (syms.length ? syms.join(", ") : "없음") + "\n"
      + "규칙: 검색 결과에 실제로 나온 기사만 쓴다. title 은 원문 제목 그대로. url 은 검색 결과의 주소 그대로이며 지어내지 않는다. 기사 본문은 옮기지 않는다. "
      + "매수 권유나 가격 예측형 제목(Should You Buy, Buy the Dip, price prediction 등), 증권사 추천 종목 기사, 인물의 재산·사생활 기사는 뺀다. 네 의견·전망·추천은 쓰지 않는다.\n"
      + "출력: JSON 배열 하나만, 앞뒤에 다른 글자 없이. 최신 기사가 먼저, 최대 12개. 각 항목: "
      + '{"title":"원문 제목","ko":"제목을 한국어로 옮긴 한 줄(제목에 없는 내용 금지)","publisher":"매체 이름","time_utc":"YYYY-MM-DDTHH:MM:00Z 또는 null(시각과 시간대가 분명할 때만)","day_et":"YYYY-MM-DD(미국 날짜)","tickers":["위 종목 목록에 있는 티커만, 없으면 빈 배열"],"url":"https://..."}';
  }
  function reason(e) {
    if (typeof nlvWhy === "function") return nlvWhy(e);   // 같은 형식 안내(2026-12-30 16:10). 아래는 예전 문구(함수가 없을 때만)
    const c = e && e.code ? String(e.code) : "";
    if (c === "not_granted" || c === "consent_denied" || c === "user_denied" || c === "cancelled") return "허용하지 않아 찾지 않았습니다. 다시 누르면 또 물어봅니다.";
    if (c === "rate_limited") return "Claude 사용량 한도에 걸렸습니다. 잠시 뒤 다시 눌러 주세요. 자동 찾기는 껐습니다.";
    return "이번에는 찾지 못했습니다" + (c ? " (" + c + ")" : "") + ". 잠시 뒤 다시 눌러 주세요. 아래 목록은 그대로입니다.";
  }

  async function find(byHand) {
    if (busy) return;
    busy = true; btn.disabled = true; btn.textContent = "찾는 중…"; write(AT, Date.now());   // 실패해도 5분 안에 자동으로 다시 부르지 않게 먼저 적는다
    say("웹에서 최근 기사를 찾는 중입니다. 보통 20초~1분 걸립니다.");
    try {
      await reloadFile(); apply();
      if (!window.claude || typeof window.claude.use !== "function") { blocked = nlvNone(window.claude && window.claude.site ? "site" : "none"); say(blocked); return; }
      samplePromise = samplePromise || window.claude.use("sample");
      const sample = await samplePromise;
      if (!sample) { blocked = nlvNone(window.claude && window.claude.site ? "site" : "none"); say(blocked); return; }
      let lim = null; try { lim = await sample.limits(); } catch (e) {}
      if (lim && lim.webSearch === false) { blocked = nlvNone("nosearch"); say(blocked); return; }
      const syms = symsNow(), r = await sample(prompt(syms), { webSearch: true, modelTier: "quick" });
      const got = livePick(r && r.text, r && r.sources, syms), at = Date.now();
      write(AT, at);
      if (!got.items.length) { say(hhmm(at) + "에 찾아봤지만 새로 옮길 기사가 없었습니다. 아래 목록은 그대로입니다."); return; }
      const before = new Set((NW.data && NW.data.items || []).map(it => liveNorm(it.url) || it.title));
      const fresh = got.items.filter(it => !before.has(liveNorm(it.url) || it.title)).map(it => Object.assign(it, { live: true, found_ms: at, publisher: (it.publisher || "매체 미확인") + " · " + hhmm(at) + " 직접 찾음" + (got.checked ? "" : "(주소 확인 못 함)") }));
      write(KEY, fresh.concat(kept()).slice(0, LIVE_KEEP));
      apply();
      say(hhmm(at) + " 한국시간에 찾음: 새 기사 " + fresh.length + "건" + (fresh.length ? "을 맨 위에 더했습니다." : " (찾은 " + got.items.length + "건은 이미 목록에 있음).") + " " + (byHand ? "" : "자동 찾기 켜짐. ") + "실시간 속보는 아닙니다.");
    } catch (e) {
      say(reason(e), "down");
      if (e && e.code === "rate_limited" && auto) { auto.checked = false; write(AUTO, false); }
    } finally { busy = false; btn.disabled = false; btn.textContent = "지금 뉴스 새로 찾기"; }
  }

  btn.addEventListener("click", () => find(true));
  if (auto) {
    auto.checked = read(AUTO, false) === true;
    auto.addEventListener("change", () => { write(AUTO, auto.checked); say(blocked ? blocked : auto.checked ? "자동 찾기를 켰습니다. 뉴스 탭을 보고 있는 동안 5분마다 찾습니다(Claude 사용량을 씁니다)." : HELP, blocked ? "" : undefined); if (auto.checked) tick(); });
  }
  function tick() {
    if (!auto || !auto.checked || busy || blocked || document.hidden) return;
    if (typeof currentTab === "undefined" || currentTab !== "news") return;
    if (Date.now() - read(AT, 0) >= LIVE_EVERY) find(false);
  }
  setInterval(tick, 30000);
  document.addEventListener("visibilitychange", tick);
  const prevShow = typeof onShow !== "undefined" ? onShow.news : null;
  if (prevShow) onShow.news = function () { prevShow(); setTimeout(tick, 0); };

  // 처음: news.js 가 파일을 읽은 뒤 저장해 둔 "직접 찾은 기사"를 얹는다
  // 웹사이트판(standalone.js 가 window.claude.site 를 둠)은 누르기 전에 미리 알린다 — 직접 찾기는 Claude 앱에서만 된다(2026-12-30 16:10)
  if (window.claude && window.claude.site) { blocked = nlvNone("site"); say(blocked); } else say(HELP);
  let tries = 0; const wait = setInterval(() => { if (apply() || ++tries > 60) clearInterval(wait); }, 250);
})();
