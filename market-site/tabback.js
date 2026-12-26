// tabback.js — 다른 탭으로 건너간 뒤 "보던 자리로 돌아가기" (2026-12-23 개발 작업).
// 비교 · 관심종목 · 시장 탐색 · 뉴스 · 일정 · 보고서 탭에서 종목을 누르면 차트 탭 맨 위로 가는데, 원래 탭으로 돌아오면
// 보던 표를 다시 찾아 내려가야 했다. 이 파일은 화면 안의 버튼으로 탭이 바뀔 때마다 떠난 탭과 자리를 적어 두고,
// 왼쪽 아래에 "← 비교 탭" 같은 버튼을 띄워 누르면 그 탭의 그 자리로 돌려보낸다.
// - 맨 위 탭 목록을 직접 누르거나 화살표로 탭을 바꾸면 적어 둔 것을 모두 버린다(스스로 옮긴 것이므로).
// - 기업 정보 화면의 "돌아가기"처럼 다른 버튼으로 떠난 탭에 돌아와도 보던 자리로 맞춘다.
// - 다른 파일의 함수는 바꾸지 않는다: 누르기 직전(click · submit 잡기 단계)의 모습을 적고, 탭 목록의 aria-selected 가 바뀌는 것을 본다.
// - 기억은 화면이 열려 있는 동안만(저장하지 않음). 커넥터를 부르지 않는다. index.html 에서 tabs.js · ui.js · quickfind.js 다음에 둔다.

const TABBACK_NAMES = { chart: "차트", compare: "비교", watch: "관심종목", explore: "시장 탐색", news: "뉴스", lens: "렌즈", calendar: "일정", report: "보고서" };
const TABBACK_MAX = 5;

// 탭이 from → to 로 바뀌었을 때의 다음 목록. list = 돌아갈 자리들(뒤가 최근), snap = 누르기 직전 모습(없으면 null), byHand = 탭 목록을 직접 누름
// → {list, back}: back 이 있으면 "이미 그 탭으로 돌아온 것"이라 그 자리로 맞춘다
function tabBackNext(list, from, to, snap, byHand) {
  if (from === to) return { list, back: null };
  if (byHand || !snap || snap.tab !== from) return { list: [], back: null };
  const last = list[list.length - 1];
  if (last && last.tab === to && snap.isBack) return { list: list.slice(0, -1), back: last };
  return { list: list.concat([snap]).slice(-TABBACK_MAX), back: null };
}
// 버튼 글자. 차트 탭이면 어느 종목 차트였는지도
function tabBackLabel(p) {
  if (!p || !TABBACK_NAMES[p.tab]) return "";
  return "← " + (p.tab === "chart" && p.sym ? p.sym + " 차트" : TABBACK_NAMES[p.tab] + " 탭");
}
// 자리를 맞추려면 얼마나 스크롤할지: 기준 칸이 있으면 그 칸의 윗변 차이, 없으면 적어 둔 y 와의 차이
function tabBackDelta(p, top, y) {
  return typeof top === "number" && typeof p.top === "number" ? top - p.top : p.y - y;
}
if (typeof module !== "undefined") module.exports = { TABBACK_NAMES, tabBackNext, tabBackLabel, tabBackDelta };

if (typeof document !== "undefined" && typeof showTab === "function") (function () {
  const tabs = document.getElementById("tabs"); if (!tabs) return;
  const st = document.createElement("style"); st.id = "tabBackStyle";
  st.textContent = "#tabBack{position:fixed;left:16px;bottom:calc(16px + env(safe-area-inset-bottom,0px));z-index:40;display:flex;border-radius:999px;border:1px solid var(--soft);background:var(--panel);box-shadow:0 4px 14px rgba(0,0,0,.45);overflow:hidden}#tabBack[hidden]{display:none}"
    + "#tabBack button{min-height:44px;font-size:13px;font-weight:600;color:var(--ink);white-space:nowrap}#tabBackGo{padding:0 6px 0 14px}#tabBackX{min-width:36px;padding:0 10px 0 6px;color:var(--soft)}#tabBack button:active{background:var(--line)}#tabBack button:focus-visible{outline:2px solid var(--ma20);outline-offset:-3px;border-radius:999px}"
    + "#tabBack.up{bottom:calc(72px + env(safe-area-inset-bottom,0px))}";
  document.head.appendChild(st);
  const box = document.createElement("div"), go = document.createElement("button"), shut = document.createElement("button");
  box.id = "tabBack"; box.hidden = true; go.id = "tabBackGo"; shut.id = "tabBackX"; go.type = shut.type = "button";
  shut.textContent = "✕"; shut.setAttribute("aria-label", "돌아가기 버튼 숨기기"); box.append(go, shut); document.body.appendChild(box);
  let list = [], cur = currentTab, snap = null, snapAt = 0, byHand = false, run = 0;

  function look(t) {   // 지금 보는 탭과 자리. 기준 칸 = 누른 곳을 감싼, 이름(id)이 있는 가장 가까운 칸
    const p = { tab: currentTab, y: scrollY, sym: typeof state !== "undefined" ? state.sym : "", id: "", top: null, isBack: false };
    const view = document.getElementById("view-" + currentTab);
    const el = t && t.closest && view && view.contains(t) ? t.closest("[id]") : null;
    if (el && el !== view) { p.id = el.id; p.top = el.getBoundingClientRect().top; }
    if (currentTab === "explore" && typeof X !== "undefined") { p.mode = X.mode; if (X.mode === "company" && typeof CO !== "undefined") { p.co = CO.sym; p.coFrom = CO.from; } }
    p.isBack = !!(t && t.closest && t.closest('[data-co="back"]'));
    return p;
  }
  function note(e) {
    const t = e.target; if (box.contains(t)) return;
    byHand = !!(t && t.closest && t.closest("#tabs")); snap = look(t); snapAt = Date.now();
  }
  document.addEventListener("click", note, true); document.addEventListener("submit", note, true);

  function paint() {
    const p = list[list.length - 1], ae = document.activeElement, typing = !!ae && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName);
    box.hidden = !p || typing; if (!p) return;
    const lab = tabBackLabel(p); if (go.textContent !== lab) go.textContent = lab;
    go.setAttribute("aria-label", lab.slice(2) + "의 보던 자리로 돌아가기");
    if (box.hidden) return;
    box.classList.remove("up");   // 오른쪽 아래 버튼(찾기 · ▲ 탭 목록)과 부딪히면 한 줄 위로
    const r = box.getBoundingClientRect();
    const hit = ["qfFloat", "uiTop"].some(id => { const o = document.getElementById(id); if (!o || o.hidden) return false; const q = o.getBoundingClientRect(); return q.width > 0 && q.left < r.right + 8; });
    box.classList.toggle("up", hit);
  }
  // 자리 맞추기: 탭을 다시 그리는 동안 높이가 바뀔 수 있어 0.4초 그대로일 때까지(최대 2초) 맞춘다. 사람이 만지면 바로 멈춘다
  function settle(p) {
    const me = ++run, t0 = Date.now(), ev = ["wheel", "touchstart", "keydown", "pointerdown"]; let calm = Date.now();
    const quit = () => { if (run === me) run++; }; ev.forEach(n => addEventListener(n, quit, { passive: true, once: true }));
    const step = () => {
      if (run !== me || currentTab !== p.tab || Date.now() - t0 > 2000 || Date.now() - calm > 400) { ev.forEach(n => removeEventListener(n, quit)); return; }
      const el = p.id ? document.getElementById(p.id) : null, shown = el && el.getClientRects().length;
      const d = tabBackDelta(p, shown ? el.getBoundingClientRect().top : null, scrollY), y0 = scrollY;
      if (Math.abs(d) > 2) { scrollTo({ top: y0 + d, behavior: "instant" }); if (Math.abs(scrollY - y0) > 1) calm = Date.now(); }
      setTimeout(step, 50);
    };
    step();
  }
  new MutationObserver(() => {
    const to = currentTab; if (to === cur) return;
    const fresh = snap && Date.now() - snapAt < 1500 ? snap : null, r = tabBackNext(list, cur, to, fresh, byHand);
    list = r.list; cur = to; snap = null; paint(); if (r.back) settle(r.back); else run++;
  }).observe(tabs, { attributes: true, subtree: true, attributeFilter: ["aria-selected"] });

  go.addEventListener("click", () => {
    const p = list.pop(); if (!p) { paint(); return; }
    if (p.tab === "chart" && p.sym && state.sym !== p.sym && typeof books !== "undefined" && books[p.sym]) openChart(p.sym);
    else if (p.co && typeof openCompany === "function") { openCompany(p.co); CO.from = p.coFrom; }
    else { showTab(p.tab); if (p.mode && p.mode !== "company" && typeof exploreMode === "function" && X.mode !== p.mode) exploreMode(p.mode); }
    cur = currentTab; snap = null; paint(); settle(p);
  });
  shut.addEventListener("click", () => { list = []; paint(); });
  let raf = 0; const ask = () => { if (list.length && !raf) raf = requestAnimationFrame(() => { raf = 0; paint(); }); };
  addEventListener("scroll", ask, { passive: true }); addEventListener("resize", ask);
  document.addEventListener("focusin", ask); document.addEventListener("focusout", () => setTimeout(ask, 60));
})();
