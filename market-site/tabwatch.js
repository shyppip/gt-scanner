// tabwatch.js — 넓은 화면(820px 이상: 태블릿 · PC)에서 관심종목 탭 위쪽 "모아보기 · 내 보유 · 산 기록 · 판 기록 …" 칸을 두 칸에 나눠 놓기 (2026-12-27 개발 작업, 로드맵 W).
// 까닭: 관심종목 탭은 종목 목록(#watchList)만 넓은 화면에서 두 줄로 놓이고, 그 위 기록 칸(#wsum · #hsm · #hblog · #hslog · #hstl …)은
//       820px 에서도 1280px 에서도 가로 전체 한 줄로 쌓였다(2026-12-27 09:10 헤드리스, #CRWD 로 잼: 820px 칸 폭 788px, 1280px 1248px).
//       휴대폰(390px)과 비슷한 폭의 칸 두 개에 나누면 목록까지 내려가는 길이가 거의 반이 되고, 글 한 줄이 지나치게 길어지지 않는다.
// 하는 일: 기록 칸(#view-watch 바로 아래 SECTION 가운데 id 가 wsum 이거나 h 로 시작하는 것)만 화면 순서대로 "지금 더 짧은 쪽 칸"에 하나씩 나눈다.
//   설명 글 · 종목 넣기 · 찾기 · 정렬 · 종목 목록 · 내보내기 · 백업 · 출처 줄은 예전처럼 가로 전체.
//   나누는 셈은 chartwide.js 의 cwdPlan, 줄 자리 셈은 tabcols.js 의 tbcGrid 를 그대로 쓴다(tabcols.js · tabcmp.js 와 같은 방식).
// 바꾸는 것: head 의 style 한 장(#twtStyle), #view-watch 의 class "twtOn" 과 grid-template-rows, 보이는 자식들의 style grid-row · grid-column(오른쪽 칸은 margin-top 도)뿐이다.
//   칸 안의 내용 · 계산 · 자료 · 순서(DOM)는 그대로다. 폭이 820px 미만(휴대폰)이면 붙인 것을 모두 떼어 예전 그대로다.
//   접기 · 펼치기나 칸이 새로 보이고 숨으면 높이가 바뀌므로 자동으로 다시 나눈다.
// 나눈 결과는 저장하지 않는다. 커넥터 · db · localStorage 는 쓰지 않는다. index.html 에서 tabcmp.js 다음에 둔다(cwdPlan · tbcGrid 를 씀).
// twtIsCard 는 node 로 테스트할 수 있다.
const TWT_MIN_W = 820, TWT_GAP = 16;

/* 두 칸에 나눌 기록 칸인가: #view-watch 바로 아래 SECTION 이고 id 가 "wsum"(모아보기) 이거나 "h" + 영문 소문자(hsm · hblog · hslog · hstl · hrk …)인 것.
   아래쪽 wacBox · wxBox · wiBox · bakBox(내보내기 · 가져오기 · 백업)는 가로 전체로 둔다. */
function twtIsCard(tag, id) { return tag === "SECTION" && typeof id === "string" && (id === "wsum" || /^h[a-z]+$/.test(id)); }
if (typeof module !== "undefined") module.exports = { twtIsCard, TWT_MIN_W, TWT_GAP };

if (typeof document !== "undefined") (function () {
  const view = document.getElementById("view-watch");
  if (!view || typeof ResizeObserver === "undefined" || !window.matchMedia || typeof cwdPlan !== "function" || typeof tbcGrid !== "function") return;
  const st = document.createElement("style"); st.id = "twtStyle";
  st.textContent = "@media (min-width:" + TWT_MIN_W + "px){" +
    "html body #view-watch.twtOn:not([hidden]){display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:" + TWT_GAP + "px " + TWT_GAP + "px;align-items:start}" +
    "html body #view-watch.twtOn>*{grid-column:1/-1;min-width:0;margin-bottom:0}" +
    "}";
  document.head.appendChild(st);

  const mq = window.matchMedia("(min-width:" + TWT_MIN_W + "px)");
  let prev = null, raf = 0, watched = [], touched = [];
  const isCard = e => twtIsCard(e.tagName, e.id);
  const shown = e => !e.hidden && getComputedStyle(e).display !== "none";
  const unset = e => { e.style.gridRow = ""; e.style.gridColumn = ""; if (e.dataset.twtR) { e.style.marginTop = ""; delete e.dataset.twtR; } };

  function clear() {
    touched.forEach(unset);
    touched = [];
    if (view.classList.contains("twtOn")) view.classList.remove("twtOn");
    view.style.gridTemplateRows = "";
    prev = null;
  }

  function layout() {
    raf = 0;
    const kids = Array.from(view.children).filter(e => e.tagName !== "STYLE" && e.tagName !== "SCRIPT");
    /* 칸이 새로 생기거나 접고 펼 때 높이가 바뀌면 다시 잰다 — 자식 모두를 지켜본다 */
    if (kids.length !== watched.length || kids.some((e, i) => watched[i] !== e)) { kids.forEach(e => { if (!watched.includes(e)) ro.observe(e); }); watched = kids; }
    if (view.hidden || !mq.matches) { if (touched.length || view.classList.contains("twtOn")) clear(); return; }
    if (!view.classList.contains("twtOn")) view.classList.add("twtOn");   /* 먼저 켜서 칸 폭(반쪽)에서 높이를 잰다 */
    const vis = kids.filter(shown);
    const items = vis.filter(isCard).map(e => ({ id: e.id, h: Math.round(e.getBoundingClientRect().height) }));
    const plan = cwdPlan(items, prev, 0, 0, { gap: TWT_GAP });
    const list = vis.map(e => isCard(e) && plan.cols[e.id] ? { k: "C", c: plan.cols[e.id] } : { k: isCard(e) ? "C" : "F", c: 1 });
    const g = tbcGrid(list);
    if (!g.on) { clear(); return; }
    touched.forEach(e => { if (!vis.includes(e)) unset(e); });
    if (view.style.gridTemplateRows !== g.template) view.style.gridTemplateRows = g.template;
    vis.forEach((e, i) => {
      const p = g.rows[i];
      if (e.style.gridRow !== p.row) e.style.gridRow = p.row;
      if (e.style.gridColumn !== p.col) e.style.gridColumn = p.col;
      if (p.col === "2") { const m = (plan.offs[e.id] || 0) + "px"; if (e.style.marginTop !== m) e.style.marginTop = m; e.dataset.twtR = "1"; }
      else if (e.dataset.twtR) { e.style.marginTop = ""; delete e.dataset.twtR; }
    });
    touched = vis;
    prev = plan.cols;
  }
  const ask = () => { if (!raf) raf = requestAnimationFrame(layout); };
  const ro = new ResizeObserver(ask);
  new MutationObserver(ask).observe(view, { attributes: true, attributeFilter: ["class", "hidden"], childList: true });
  window.addEventListener("resize", ask);
  if (mq.addEventListener) mq.addEventListener("change", ask);
  ask();
})();
