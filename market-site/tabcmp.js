// tabcmp.js — 태블릿 폭(820px 이상인데 비교 탭이 2단(ui.js ⑧ 의 .ui2col)이 아닐 때) 비교 탭 아래쪽 표 칸을 두 칸에 나눠 놓기 (2026-12-27 개발 작업, 로드맵 W).
// 까닭: 비교 탭 2단 배치는 1100px 이상에서만 켜진다. 태블릿 세로(820~1099px)에서는 본문 폭이 788px 인데 표 칸 30여 개가 한 줄로 쌓여
//       비교 탭 길이가 34,222px 였다(2026-12-27 08:50 헤드리스 820px, #CRWD 로 잼). 휴대폰(390px)과 비슷한 폭의 칸 두 개면 길이가 거의 반이 된다.
// 하는 일: 위쪽(설명 · 종목 고르기 · 기간 · 비교 차트 · 비교 표 · 출처 줄)은 예전처럼 가로 전체. 그 아래 표 칸(#view-compare 바로 아래, id 가 cmp…Box 인 것)만
//   화면 순서대로 "지금 더 짧은 쪽 칸"에 하나씩 나눈다 — 나누는 셈은 chartwide.js 의 cwdPlan, 줄 자리 셈은 tabcols.js 의 tbcGrid 를 그대로 쓴다.
//   (차트 탭의 tabcols.js 와 같은 방식. 오른쪽 칸 표는 같은 자리에 겹쳐 놓고 위 여백(margin-top)으로 차례를 만든다.)
// 바꾸는 것: head 의 style 한 장(#tbmStyle), #view-compare 의 class "tbmOn" 과 grid-template-rows, 보이는 자식들의 style grid-row · grid-column(오른쪽 칸은 margin-top 도)뿐이다.
//   표·계산·자료·순서(DOM)는 그대로다. 폭이 820px 미만(휴대폰)이거나 2단(.ui2col, ui.js ⑧-4 · cmphide.js 가 맡음)이면 붙인 것을 모두 떼어 예전 그대로다.
//   cmphide.js 로 감춘 표(display:none)는 빼고 보이는 표끼리만 나눈다 — 감추거나 다시 보이면 자동으로 다시 나눈다.
// 나눈 결과는 저장하지 않는다. 커넥터·db·localStorage 는 쓰지 않는다. index.html 에서 tabcols.js 다음에 둔다(cwdPlan · tbcGrid 를 씀).
// tbmIsCard 는 node 로 테스트할 수 있다.
const TBM_MIN_W = 820, TBM_GAP = 16;

/* 두 칸에 나눌 표 칸인가: #view-compare 바로 아래 자식 가운데 id 가 "cmp" 로 시작해 "Box" 로 끝나는 것(cmp24Box · cmpRelBox · cmpDdBox …).
   비교 표 바로 아래 "수익률 내보내기"(cxpRetBox)처럼 다른 이름은 가로 전체로 둔다. */
function tbmIsCard(id) { return typeof id === "string" && /^cmp[A-Za-z0-9]+Box$/.test(id); }
if (typeof module !== "undefined") module.exports = { tbmIsCard, TBM_MIN_W, TBM_GAP };

if (typeof document !== "undefined") (function () {
  const view = document.getElementById("view-compare");
  if (!view || typeof ResizeObserver === "undefined" || !window.matchMedia || typeof cwdPlan !== "function" || typeof tbcGrid !== "function") return;
  const st = document.createElement("style"); st.id = "tbmStyle";
  st.textContent = "@media (min-width:" + TBM_MIN_W + "px){" +
    "html body #view-compare.tbmOn:not(.ui2col):not([hidden]){display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:" + TBM_GAP + "px " + TBM_GAP + "px;align-items:start}" +
    "html body #view-compare.tbmOn>*{grid-column:1/-1;min-width:0;margin-bottom:0}" +
    "}";
  document.head.appendChild(st);

  const mq = window.matchMedia("(min-width:" + TBM_MIN_W + "px)");
  let prev = null, raf = 0, watched = [], touched = [];
  const isCard = e => tbmIsCard(e.id);
  const shown = e => !e.hidden && getComputedStyle(e).display !== "none";

  function clear() {
    touched.forEach(e => { e.style.gridRow = ""; e.style.gridColumn = ""; if (e.dataset.tbmR) { e.style.marginTop = ""; delete e.dataset.tbmR; } });
    touched = [];
    if (view.classList.contains("tbmOn")) view.classList.remove("tbmOn");
    view.style.gridTemplateRows = "";
    prev = null;
  }

  function layout() {
    raf = 0;
    const kids = Array.from(view.children).filter(e => e.tagName !== "STYLE" && e.tagName !== "SCRIPT");
    /* 표 칸이 새로 생기거나 접고 펼 때 높이가 바뀌면 다시 잰다 — 자식 모두를 지켜본다 */
    if (kids.length !== watched.length || kids.some((e, i) => watched[i] !== e)) { kids.forEach(e => { if (!watched.includes(e)) ro.observe(e); }); watched = kids; }
    if (view.hidden || view.classList.contains("ui2col") || !mq.matches) { if (touched.length || view.classList.contains("tbmOn")) clear(); return; }
    if (!view.classList.contains("tbmOn")) view.classList.add("tbmOn");   /* 먼저 켜서 칸 폭(반쪽)에서 높이를 잰다 */
    const vis = kids.filter(shown);
    const items = vis.filter(isCard).map(e => ({ id: e.id, h: Math.round(e.getBoundingClientRect().height) }));
    const plan = cwdPlan(items, prev, 0, 0, { gap: TBM_GAP });
    const list = vis.map(e => isCard(e) && plan.cols[e.id] ? { k: "C", c: plan.cols[e.id] } : { k: isCard(e) ? "C" : "F", c: 1 });
    const g = tbcGrid(list);
    if (!g.on) { clear(); return; }
    touched.forEach(e => { if (!vis.includes(e)) { e.style.gridRow = ""; e.style.gridColumn = ""; if (e.dataset.tbmR) { e.style.marginTop = ""; delete e.dataset.tbmR; } } });
    if (view.style.gridTemplateRows !== g.template) view.style.gridTemplateRows = g.template;
    vis.forEach((e, i) => {
      const p = g.rows[i];
      if (e.style.gridRow !== p.row) e.style.gridRow = p.row;
      if (e.style.gridColumn !== p.col) e.style.gridColumn = p.col;
      if (p.col === "2") { const m = (plan.offs[e.id] || 0) + "px"; if (e.style.marginTop !== m) e.style.marginTop = m; e.dataset.tbmR = "1"; }
      else if (e.dataset.tbmR) { e.style.marginTop = ""; delete e.dataset.tbmR; }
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
