// news.js — 뉴스 탭: 자동 업데이트가 웹 검색으로 찾아 data/news.json 에 옮겨 둔 기사 제목·매체·링크를 보여 준다.
// 기사 본문은 옮기지 않는다. 한국어 한 줄은 제목을 옮겨 적은 것이다. 심리 점수·예측·추천은 만들지 않는다.
// 화면이 뉴스를 스스로 되풀이해 부르지 않는다(파일을 한 번 읽을 뿐). report.js 다음, live.js 앞에서 불러온다.
// 계산만 하는 newsFilter·newsWhen·newsUrl·newsSymCounts 는 node 로 require 해서 테스트할 수 있다.
const NW = { data: null, state: "loading", pick: "all", shown: 20, uni: null, uniTried: false };   // pick: "all" | "watch" | "market" | 티커
const NEWS_MAX = 60, NEWS_STEP = 20, NEWS_ON_CHART = 3;

// https 로 시작하는 주소만 링크로 쓴다
function newsUrl(u) { return typeof u === "string" && /^https:\/\/[^\s"'<>]+$/.test(u) ? u : ""; }
// 기사 시각: 시각을 알면 한국시간으로, 날짜만 알면 "미국 날짜"로 적는다
function newsWhen(it) {
  const t = it && it.time_utc ? new Date(it.time_utc) : null;
  if (t && !isNaN(t)) { const k = new Date(t.getTime() + 9 * 3600 * 1000), p = n => String(n).padStart(2, "0");
    return p(k.getUTCMonth() + 1) + "/" + p(k.getUTCDate()) + " " + p(k.getUTCHours()) + ":" + p(k.getUTCMinutes()) + " 한국시간"; }
  const d = it && typeof it.day_et === "string" && /^\d{4}-\d{2}-\d{2}$/.test(it.day_et) ? it.day_et : "";
  return d ? d.slice(5).replace("-", "/") + " (미국 날짜, 시각 미확인)" : "시각 미확인";
}
// 거르기: 전체 / 내 관심종목(watchSyms 중 하나라도 걸린 기사) / 시장 전체(티커가 안 붙은 기사) / 한 종목
function newsFilter(items, pick, watchSyms) {
  const list = Array.isArray(items) ? items : [], has = it => Array.isArray(it.tickers) ? it.tickers : [];
  if (pick === "all") return list.slice();
  if (pick === "market") return list.filter(it => !has(it).length);
  if (pick === "watch") { const w = new Set(watchSyms || []); return list.filter(it => has(it).some(s => w.has(s))); }
  return list.filter(it => has(it).indexOf(pick) >= 0);
}
// 종목별 기사 수 (많은 순, 같으면 티커 순)
function newsSymCounts(items) {
  const n = {}; (items || []).forEach(it => (Array.isArray(it.tickers) ? it.tickers : []).forEach(s => { n[s] = (n[s] || 0) + 1; }));
  return Object.keys(n).sort((a, b) => n[b] - n[a] || (a < b ? -1 : 1)).map(s => ({ sym: s, n: n[s] }));
}
// 2026-12-30 02:31 개발 작업: 뉴스 파일이 얼마나 오래됐나. updated = "YYYY-MM-DD HH:MM"(한국시간), now = ms.
// 돌려주는 것: { h: 지난 시간, text: "35분 전" · "5시간 전" · "11일 전", stale: NEWS_STALE_H 시간 넘게 안 바뀜 } 또는 읽을 수 없으면 null.
// "매시간 자동 업데이트"라고만 적으면 며칠째 멈춘 파일도 새것처럼 읽혀, 오래되면 그렇다고 적기 위해 쓴다. 미래 시각(기기 시계 어긋남)은 0 으로 본다.
const NEWS_STALE_H = 3;
function newsAge(updated, now) {
  const m = typeof updated === "string" && /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})$/.exec(updated.trim()); if (!m || !isFinite(now)) return null;
  const t = Date.parse(m[1] + "-" + m[2] + "-" + m[3] + "T" + m[4] + ":" + m[5] + ":00+09:00"); if (!isFinite(t)) return null;
  const min = Math.max(0, Math.floor((now - t) / 60000)), h = min / 60;
  const text = min < 60 ? min + "분 전" : min < 48 * 60 ? Math.floor(min / 60) + "시간 전" : Math.floor(min / 1440) + "일 전";
  return { h, text, stale: h > NEWS_STALE_H };
}
// 기사 카드 티커 단추(2026-12-31 22:50 개발 작업 — 목록 9 · 로드맵 J, 일정 탭 calTickAct 의 짝): 저장된 일봉이 있으면 "○○ 차트"(예전 그대로),
//  없지만 시장 탐색 목록(data/universe.json)에 있는 종목이면 "○○ 정보" 단추 → 기업 정보(company.js openCompany, "← 뉴스로" 돌아옴).
//  둘 다 아니면 예전처럼 흐린 글자. sym · hasBook · inUni(참/거짓) → {kind:"chart"|"co"|"off"|"", text}
function newsTickAct(sym, hasBook, inUni) {
  const s = typeof sym === "string" ? sym.trim() : ""; if (!s) return { kind: "", text: "" };
  if (hasBook) return { kind: "chart", text: s + " 차트" };
  if (inUni) return { kind: "co", text: s + " 정보" };
  return { kind: "off", text: s };
}
if (typeof module !== "undefined") module.exports = { newsUrl, newsWhen, newsFilter, newsSymCounts, newsAge, newsTickAct };

if (typeof document !== "undefined") (function () {
  { const st = document.createElement("style"); st.textContent = ".rbanner span.nstale,.nhead span.nstale{color:var(--ma5)}"; document.head.appendChild(st); }   // 02:31: 오래된 뉴스 파일 경고 색
  const el = (tag, cls, text) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; return x; };
  const watchSyms = () => { try { return watchItems(order, W.docs).map(x => x.sym); } catch (e) { return typeof order !== "undefined" ? order.slice() : []; } };

  async function loadNews() {
    try {
      const res = await fetch("data/news.json");
      if (res.status === 404) NW.state = "empty";
      else if (!res.ok) NW.state = "failed";
      else { const d = await res.json();
        if (!d || !Array.isArray(d.items) || !d.items.length) NW.state = "empty";
        else { d.items = d.items.filter(it => it && typeof it.title === "string" && it.title).slice(0, NEWS_MAX); NW.data = d; NW.state = d.items.length ? "ok" : "empty"; } }
    } catch (e) { NW.state = "failed"; }
    renderNews(); paintChartNews();
    if (typeof paintStatus === "function") paintStatus();
    loadNewsUni();
  }
  // 2026-12-31 22:50: 시장 탐색 목록의 티커만 한 번 읽어 둔다(실패하면 예전처럼 흐린 글자 — 기사 목록은 그대로 보임)
  async function loadNewsUni() {
    if (NW.uni || NW.uniTried) return; NW.uniTried = true;
    try { const r = await fetch("data/universe.json"); if (!r.ok) return; const u = await r.json(), set = new Set();
      (u && Array.isArray(u.items) ? u.items : []).forEach(x => { if (x && typeof x.sym === "string" && x.sym) set.add(x.sym); });
      if (set.size) { NW.uni = set; if (NW.state === "ok") renderNews(); } } catch (e) {}
  }

  // 기사 한 줄. 글자는 모두 textContent 로 넣는다
  function newsRow(it, compact) {
    const li = el("li", "nitem"), url = newsUrl(it.url);
    const top = it.ko || it.title;   // 사용자 요청(2026-12-18): 한국어 번역을 위에(링크), 영어 원문 제목을 아래에
    const head = url ? el("a", "ntitle", top) : el("span", "ntitle", top);
    if (url) { head.href = url; head.target = "_blank"; head.rel = "noopener noreferrer"; }
    li.appendChild(head);
    if (it.ko) li.appendChild(el("p", "nko", it.title));
    if (it.sum) li.appendChild(el("p", "nsum", "요약: " + it.sum));   // 실시간 피드가 함께 준 한 줄 요약을 한국어로 옮긴 것(newsfeed.js)
    const meta = el("div", "nmeta");
    meta.appendChild(el("span", "", (it.publisher || "매체 미확인") + " · " + newsWhen(it)));
    if (!compact) (Array.isArray(it.tickers) ? it.tickers : []).forEach(s => {
      const ta = newsTickAct(s, typeof books !== "undefined" && !!books[s], !!NW.uni && NW.uni.has(s) && typeof openCompany === "function");   // 2026-12-31 22:50: 차트 없는 종목은 "○○ 정보"
      if (ta.kind === "chart" || ta.kind === "co") { const b = el("button", "ntick", ta.text); b.type = "button"; if (ta.kind === "chart") b.dataset.sym = s; else { b.dataset.newsco = s; b.title = s + " 기업 정보 열기"; } meta.appendChild(b); }
      else if (ta.kind === "off") meta.appendChild(el("span", "ntick off", ta.text));
    });
    if (url && !compact) meta.appendChild(el("span", "nout", "원문은 제목을 누르면 새 창으로 열립니다"));
    li.appendChild(meta);
    return li;
  }
  function soon(state, text) { const d = el("div", "soon"); if (state) d.appendChild(el("span", "state", state)); d.appendChild(el("p", "", text)); return d; }

  function renderNews() {
    const box = $("newsBody"); if (!box) return;
    box.textContent = "";
    if (NW.state === "loading") { box.appendChild(soon("", "뉴스를 불러오는 중…")); return; }
    if (NW.state === "failed") { box.appendChild(soon("읽기 실패", "뉴스 파일을 읽지 못했습니다. 페이지를 다시 열어 주세요.")); return; }
    if (NW.state === "empty") { box.appendChild(soon("내용 없음", "옮겨 둔 뉴스가 아직 없습니다. 매시간 자동 업데이트가 채웁니다.")); return; }
    const d = NW.data, wsyms = watchSyms(), counts = newsSymCounts(d.items);
    if (NW.pick !== "all" && NW.pick !== "watch" && NW.pick !== "market" && !counts.some(c => c.sym === NW.pick)) NW.pick = "all";

    const ban = el("div", "rbanner");
    // 02:31 개발 작업: 갱신이 몇 시간 · 며칠 전인지 붙이고, 오래되면 "매시간 새로 찾습니다" 대신 멈춘 것을 그대로 적는다(직접 찾은 기사 수도 따로)
    const age = newsAge(d.updated_at_kst, Date.now()), nLive = d.items.filter(it => it && it.live).length;
    ban.appendChild(el("b", "", "마지막 갱신 " + (d.updated_at_kst || "–") + " 한국시간" + (age ? " (" + age.text + ")" : "") + " · 실시간 아님"));
    ban.appendChild(el("span", "", "출처: " + (d.source || "–") + " · 기사 " + d.items.length + "건" + (nLive ? "(이 기기에서 직접 찾은 기사 " + nLive + "건 포함)" : "") + ". "
      + (age && age.stale ? "자동 업데이트는 매시간 새로 찾게 되어 있지만, 옮겨 둔 목록이 " + age.text + "부터 바뀌지 않았습니다. 그 뒤에 나온 기사는 여기에 없을 수 있습니다." : "매시간 자동 업데이트가 새로 찾습니다. 그 사이에 나온 기사는 여기에 없습니다.")));
    if (age && age.stale) ban.appendChild(el("span", "nstale", "더 새 기사는 위 \"지금 뉴스 새로 찾기\"(이 화면에서 쓸 수 있을 때)로 찾거나 원래 매체에서 확인해 주세요."));
    box.appendChild(ban);

    const chips = el("div", "nchips"); chips.setAttribute("role", "group"); chips.setAttribute("aria-label", "뉴스 거르기");
    const chip = (key, text) => { const b = el("button", "tog" + (NW.pick === key ? " on" : ""), text); b.type = "button"; b.dataset.pick = key; b.setAttribute("aria-pressed", String(NW.pick === key)); chips.appendChild(b); };
    chip("all", "전체 " + d.items.length);
    chip("watch", "내 관심종목 " + newsFilter(d.items, "watch", wsyms).length);
    chip("market", "시장 전체 " + newsFilter(d.items, "market").length);
    counts.forEach(c => chip(c.sym, c.sym + " " + c.n));
    box.appendChild(chips);

    // 키워드 거르기(newsfeed.js 의 입력 칸이 NW.kw 를 채운다): 띄어 쓴 단어 중 하나라도 제목·번역·요약에 있으면 남긴다
    const kws = String(NW.kw || "").toLowerCase().split(/[\s,]+/).filter(Boolean);
    const list = newsFilter(d.items, NW.pick, wsyms).filter(it => !kws.length || kws.some(k => ((it.title || "") + " " + (it.ko || "") + " " + (it.sum || "")).toLowerCase().indexOf(k) >= 0));
    if (!list.length) { box.appendChild(soon("결과 없음", NW.pick === "watch" ? "내 관심종목과 관련해 옮겨 둔 기사가 없습니다." : "이 조건에 맞는 기사가 없습니다.")); }
    else {
      const ul = el("ul", "nlist"); list.slice(0, NW.shown).forEach(it => ul.appendChild(newsRow(it, false))); box.appendChild(ul);
      if (list.length > NW.shown) { const more = el("button", "wbtn", "더 보기 (" + (list.length - NW.shown) + "건 남음)"); more.type = "button"; more.id = "newsMore"; box.appendChild(more); }
    }
    const missing = (Array.isArray(d.searched) ? d.searched : []).filter(s => !counts.some(c => c.sym === s));
    box.appendChild(el("p", "foot", "제목은 원문 그대로이고, 그 아래 한국어 한 줄은 제목을 옮겨 적은 것입니다(기사 본문은 옮기지 않습니다). 기사 내용은 각 매체의 것이며 이 화면이 확인하거나 평가한 것이 아닙니다. 매수·매도 추천이 아닙니다."
      + (missing.length ? " 이번에 찾아봤지만 옮길 기사가 없던 종목: " + missing.join(", ") + "." : "")));
  }

  // 차트 탭: 지금 보는 종목의 최근 기사 3줄
  function paintChartNews() {
    const box = $("chartNews"); if (!box) return;
    box.textContent = "";
    const sym = typeof state !== "undefined" ? state.sym : null;
    const list = NW.state === "ok" && sym ? newsFilter(NW.data.items, sym) : [];
    box.hidden = !list.length; if (!list.length) return;
    const h = el("div", "nhead"); h.appendChild(el("b", "", sym + " 관련 뉴스")); { const a = newsAge(NW.data.updated_at_kst, Date.now()); h.appendChild(el("span", a && a.stale ? "nstale" : "", "갱신 " + (NW.data.updated_at_kst || "–") + (a ? " (" + a.text + ")" : "") + " · 실시간 아님")); } box.appendChild(h);
    const ul = el("ul", "nlist"); list.slice(0, NEWS_ON_CHART).forEach(it => ul.appendChild(newsRow(it, true))); box.appendChild(ul);
    const more = el("button", "wbtn", list.length > NEWS_ON_CHART ? "뉴스 탭에서 " + list.length + "건 모두 보기" : "뉴스 탭 열기"); more.type = "button"; more.id = "chartNewsMore"; box.appendChild(more);
  }
  window.paintChartNews = paintChartNews;
  window.newsStatusText = () => NW.state === "ok" ? "기사 " + NW.data.items.length + "건 · 마지막 갱신 " + (NW.data.updated_at_kst || "–") + " 한국시간" + ((a => (a ? " (" + a.text + (a.stale ? " — 오래됨" : "") + ")" : ""))(newsAge(NW.data.updated_at_kst, Date.now()))) + " · " + (NW.data.source || "") : NW.state === "loading" ? "불러오는 중" : NW.state === "failed" ? "읽지 못함" : "아직 없음";

  const body = $("newsBody");
  if (body) body.addEventListener("click", e => {
    const p = e.target.closest("button[data-pick]"); if (p) { NW.pick = p.dataset.pick; NW.shown = NEWS_STEP; renderNews(); return; }
    const t = e.target.closest("button[data-sym]"); if (t) { openChart(t.dataset.sym); return; }
    const co = e.target.closest("button[data-newsco]"); if (co) { if (typeof openCompany === "function") { if (typeof X !== "undefined") X.msg = ""; openCompany(co.dataset.newsco); } return; }   // 2026-12-31 22:50: 기업 정보
    if (e.target.closest("#newsMore")) { NW.shown += NEWS_STEP; renderNews(); }
  });
  const cbox = $("chartNews");
  if (cbox) cbox.addEventListener("click", e => { if (e.target.closest("#chartNewsMore") && state.sym) { NW.pick = state.sym; NW.shown = NEWS_STEP; showTab("news"); scrollTo({ top: 0 }); } });
  onShow.news = renderNews;
  document.addEventListener("books-ready", loadNews);
  document.addEventListener("books-failed", loadNews);
})();
