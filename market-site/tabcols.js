// tabcols.js — 태블릿 폭(820px 이상인데 차트 탭이 2단(ui.js ⑧ 의 .ui2col)이 아닐 때) 차트 탭 기록 칸을 두 칸에 나눠 놓기 (2026-12-27 개발 작업, 로드맵 W).
// 까닭: 2단 배치는 1100px 이상에서만 켜진다. 태블릿 세로(820~1099px)에서는 본문 폭이 788px 인데 기록 칸 40여 개가 한 줄로 쌓여
//       차트 탭 길이가 63,246px 였다(2026-12-27 08:31 헤드리스 820px 로 잼). 휴대폰(390px) 과 같은 폭의 칸 두 개면 길이가 거의 반이 된다.
// 하는 일: 위쪽(종목 목록 · 바로가기 · 차트 · 가능성 보기 · 지표 등)과 맨 아래 출처 줄은 예전처럼 가로 전체. 기록 칸(#view-chart 바로 아래의 section.cdd 와 #chartMon)만
//   화면 순서대로 "지금 더 짧은 쪽 칸"에 하나씩 나눈다 — 나누는 셈은 chartwide.js 의 cwdPlan 을 그대로 쓴다(한번 놓인 칸은 높이 차이가 CWD_REBAL 보다 커질 때만 다시 나눔).
//   왼쪽 칸 기록 칸은 줄마다 하나, 오른쪽 칸 기록 칸은 모두 같은 자리(왼쪽 칸들이 차지한 줄 전체 + 남는 높이를 받는 1fr 줄)에 겹쳐 놓고 위 여백(margin-top)으로 차례를 만든다.
// 바꾸는 것: head 의 style 한 장(#tbcStyle), #view-chart 의 class "tbcOn" 과 grid-template-rows, 보이는 자식들의 style grid-row · grid-column(오른쪽 칸은 margin-top 도)뿐이다.
//   칸·계산·자료·순서(DOM)는 그대로다. 폭이 820px 미만(휴대폰)이거나 2단(.ui2col, chartwide.js 가 맡음)이면 붙인 것을 모두 떼어 예전 그대로다.
// 나눈 결과는 저장하지 않는다. 커넥터·db·localStorage 는 쓰지 않는다. index.html 에서 chartwide.js 다음에 둔다(cwdPlan 을 씀).
// tbcGrid 는 node 로 테스트할 수 있다.
const TBC_MIN_W = 820, TBC_GAP = 16;

/* 보이는 자식들의 줄 · 칸 자리. list: [{k:"F"|"C", c:1|2}] — F = 가로 전체, C = 기록 칸(c = 들어갈 칸).
   기록 칸 구역 = 첫 기록 칸부터 마지막 기록 칸까지. 구역 안의 F 는 왼쪽 칸에 둔다(지금은 없음).
   돌려주는 값: {on, rows:[{row, col}], template}. 오른쪽 칸 기록 칸이 없거나 기록 칸이 2개 미만이면 on=false(나누지 않음). */
function tbcGrid(list) {
  const L0 = list || [], first = L0.findIndex(x => x && x.k === "C");
  let last = -1; L0.forEach((x, i) => { if (x && x.k === "C") last = i; });
  const nC = L0.filter(x => x && x.k === "C").length, nR = L0.filter(x => x && x.k === "C" && x.c === 2).length;
  if (first < 0 || nC < 2 || nR < 1 || nR === nC) return { on: false, rows: [], template: "" };
  const rows = []; let r = 1;
  for (let i = 0; i < first; i++) rows.push({ row: r + " / " + (++r), col: "1 / -1" });
  const R0 = r;
  for (let i = first; i <= last; i++) { const x = L0[i]; if (!(x.k === "C" && x.c === 2)) rows.push({ row: r + " / " + (++r), col: "1" }); else rows.push(null); }
  const nL = r - R0;   // 왼쪽 칸이 차지한 줄 수
  const fr = r++;      // 오른쪽 칸이 더 길 때 남는 높이를 받는 줄
  for (let i = first; i <= last; i++) if (rows[i] === null) rows[i] = { row: R0 + " / " + (fr + 1), col: "2" };
  const post = L0.length - last - 1;
  for (let i = last + 1; i < L0.length; i++) rows.push({ row: r + " / " + (++r), col: "1 / -1" });
  const autoN = R0 - 1 + nL, parts = [];
  if (autoN > 0) parts.push("repeat(" + autoN + ",auto)");
  parts.push("1fr");
  if (post > 0) parts.push("repeat(" + post + ",auto)");
  return { on: true, rows, template: parts.join(" ") };
}
if (typeof module !== "undefined") module.exports = { tbcGrid, TBC_MIN_W, TBC_GAP };

if (typeof document !== "undefined") (function () {
  const view = document.getElementById("view-chart");
  if (!view || typeof ResizeObserver === "undefined" || !window.matchMedia || typeof cwdPlan !== "function") return;
  const st = document.createElement("style"); st.id = "tbcStyle";
  st.textContent = "@media (min-width:" + TBC_MIN_W + "px){" +
    "html body #view-chart.tbcOn:not(.ui2col):not([hidden]){display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:" + TBC_GAP + "px " + TBC_GAP + "px;align-items:start}" +
    "html body #view-chart.tbcOn>*{grid-column:1/-1;min-width:0}" +
    "html body #view-chart.tbcOn>section.cdd,html body #view-chart.tbcOn>#chartMon{grid-column:1}" +
    "}";
  document.head.appendChild(st);

  const mq = window.matchMedia("(min-width:" + TBC_MIN_W + "px)");
  let prev = null, raf = 0, watched = [], touched = [];
  const isCard = e => (e.tagName === "SECTION" && e.classList.contains("cdd")) || e.id === "chartMon";
  const shown = e => !e.hidden && getComputedStyle(e).display !== "none";

  function clear() {
    touched.forEach(e => { e.style.gridRow = ""; e.style.gridColumn = ""; if (e.dataset.tbcR) { e.style.marginTop = ""; delete e.dataset.tbcR; } });
    touched = [];
    if (view.classList.contains("tbcOn")) view.classList.remove("tbcOn");
    view.style.gridTemplateRows = "";
    prev = null;
  }

  function layout() {
    raf = 0;
    const kids = Array.from(view.children).filter(e => e.tagName !== "STYLE" && e.tagName !== "SCRIPT");
    /* 칸이 새로 생기거나, 숨었던 칸(메모 · 뉴스 등)이 보이게 되면 다시 잰다 — 자식 모두를 지켜본다 */
    if (kids.length !== watched.length || kids.some((e, i) => watched[i] !== e)) { kids.forEach(e => { if (!watched.includes(e)) ro.observe(e); }); watched = kids; }
    if (view.hidden || view.classList.contains("ui2col") || !mq.matches) { if (touched.length || view.classList.contains("tbcOn")) clear(); return; }
    if (!view.classList.contains("tbcOn")) view.classList.add("tbcOn");   /* 먼저 켜서 칸 폭(반쪽)에서 높이를 잰다 */
    const vis = kids.filter(shown);
    const items = vis.filter(isCard).filter(e => e.id).map(e => ({ id: e.id, h: Math.round(e.getBoundingClientRect().height) }));
    const plan = cwdPlan(items, prev, 0, 0, { gap: TBC_GAP });
    const list = vis.map(e => isCard(e) && e.id && plan.cols[e.id] ? { k: "C", c: plan.cols[e.id] } : { k: isCard(e) ? "C" : "F", c: 1 });
    const g = tbcGrid(list);
    if (!g.on) { clear(); return; }
    touched.forEach(e => { if (!vis.includes(e)) { e.style.gridRow = ""; e.style.gridColumn = ""; if (e.dataset.tbcR) { e.style.marginTop = ""; delete e.dataset.tbcR; } } });
    if (view.style.gridTemplateRows !== g.template) view.style.gridTemplateRows = g.template;
    vis.forEach((e, i) => {
      const p = g.rows[i];
      if (e.style.gridRow !== p.row) e.style.gridRow = p.row;
      if (e.style.gridColumn !== p.col) e.style.gridColumn = p.col;
      if (p.col === "2") { const m = (plan.offs[e.id] || 0) + "px"; if (e.style.marginTop !== m) e.style.marginTop = m; e.dataset.tbcR = "1"; }
      else if (e.dataset.tbcR) { e.style.marginTop = ""; delete e.dataset.tbcR; }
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
