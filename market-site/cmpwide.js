// cmpwide.js — 넓은 화면(1100px 이상, 비교 탭 2단 .ui2col 일 때) 비교 탭 아래쪽 표 칸을 두 칸에 "더 짧은 쪽 칸"으로 나눠 놓기 (2026-12-27 개발 작업, 로드맵 W).
// 까닭: 1100px 이상에서는 ui.js ⑧-4 가 아래쪽 표 8개만 둘씩 짝짓고, 그 뒤 표 20여 개("밤사이·장중" · "이동평균선과의 거리" … "목표가 거리")는 가로 전체(1248px)로 하나씩 쌓았다.
//       그래서 1280px 비교 탭 길이가 28,592px 로, 칸이 더 좁은 태블릿(820px, tabcmp.js 두 칸 배치) 19,628px 보다 길었다(2026-12-27 09:50 헤드리스, #CRWD 로 잼).
//       이 표들은 휴대폰 폭(358px)에서도 다 보이게 만든 표라 반쪽 칸(534~694px)에 넉넉히 들어간다.
// 하는 일: 위쪽(설명 · 종목 고르기 · 비교 차트 · 비교 표 · 24시간 등락 + 오른쪽 "시장·섹터와 견주기")은 ui.js 그대로 둔다.
//   "시장·섹터와 견주기"(#cmpRelBox) 뒤에 오는 표 칸(id 가 cmp…Box)만 화면 순서대로 지금 더 짧은 쪽 칸에 하나씩 나눈다 —
//   나누는 셈은 chartwide.js 의 cwdPlan, 줄 자리 셈은 tabcols.js 의 tbcGrid 를 그대로 쓰고 줄 번호만 31번째 줄부터로 민다(cwcShift).
// 바꾸는 것: #view-compare 의 class "cwcOn" 과 grid-template-rows, 아래쪽 자식들의 style grid-row · grid-column(important — ui.js · cmphide.js 의 자리 규칙을 이긴다),
//   오른쪽 칸 표의 margin-top 뿐이다. 표·계산·자료·순서(DOM)는 그대로다. 폭이 1100px 미만이거나 2단이 아니면(tabcmp.js · 휴대폰) 붙인 것을 모두 떼어 예전 그대로다.
//   cmphide.js 로 감춘 표(display:none)는 빼고 보이는 표끼리만 나눈다 — 감추거나 다시 보이면 자동으로 다시 나눈다.
// 나눈 결과는 저장하지 않는다. 커넥터·db·localStorage 는 쓰지 않는다. index.html 에서 tabcmp.js 다음에 둔다(cwdPlan · tbcGrid · tbmIsCard 를 씀).
// cwcShift · cwcTemplate 은 node 로 테스트할 수 있다.
const CWC_MIN_W = 1100, CWC_GAP = 16, CWC_ROW0 = 31;   // ui.js ⑧-4: 위쪽은 1~29번째 줄 + 30번째 줄(1fr), 아래쪽 표는 31번째 줄부터

/* tbcGrid 가 1번째 줄부터 준 자리("3 / 4")를 row0 번째 줄부터로 민다. "1 / -1" 같은 칸 값은 그대로. */
function cwcShift(rowStr, row0) {
  const d = (row0 || 1) - 1;
  return String(rowStr).split("/").map(s => { const n = parseInt(s, 10); return Number.isFinite(n) && n > 0 ? String(n + d) : s.trim(); }).join(" / ");
}
/* 줄 틀: 위쪽 ui.js 의 "repeat(29,auto) 1fr" 뒤에 tbcGrid 의 틀을 잇되, tbcGrid 맨 끝 칸의 1fr(오른쪽 칸이 더 길 때 남는 높이를 받는 줄)은 잰 높이(tailPx, px)로 바꾼다.
   까닭: 1fr 줄이 둘이면 둘이 같은 크기가 되어 위·아래 사이에 큰 빈칸이 생긴다(헤드리스 1280px 에서 577px).
   ui.js 의 30번째 줄 1fr 은 그대로 둔다 — 바꾸면 "시장·섹터와 견주기"의 남는 높이가 왼쪽 위 빈 줄들에 나뉘어 들어간다(빈 줄마다 30px). */
function cwcTemplate(gridTemplate, row0, tailPx) {
  const r0 = row0 || CWC_ROW0, tp = Number.isFinite(tailPx) && tailPx > 0 ? Math.ceil(tailPx) : 0;
  return "repeat(" + (r0 - 2) + ",auto) 1fr " + String(gridTemplate).replace(/(^| )1fr( |$)/, "$1" + tp + "px$2");
}
if (typeof module !== "undefined") module.exports = { cwcShift, cwcTemplate, CWC_MIN_W, CWC_GAP, CWC_ROW0 };

if (typeof document !== "undefined") (function () {
  const view = document.getElementById("view-compare");
  if (!view || typeof ResizeObserver === "undefined" || !window.matchMedia || typeof cwdPlan !== "function" || typeof tbcGrid !== "function" || typeof tbmIsCard !== "function") return;
  const mq = window.matchMedia("(min-width:" + CWC_MIN_W + "px)");
  let prev = null, raf = 0, watched = [], touched = [];
  const isCard = e => tbmIsCard(e.id);
  const shown = e => !e.hidden && getComputedStyle(e).display !== "none";
  const unset = e => { e.style.removeProperty("grid-row"); e.style.removeProperty("grid-column"); if (e.dataset.cwcR) { e.style.marginTop = ""; delete e.dataset.cwcR; } };
  const setImp = (e, k, v) => { if (e.style.getPropertyValue(k) !== v || e.style.getPropertyPriority(k) !== "important") e.style.setProperty(k, v, "important"); };

  function clear() {
    touched.forEach(unset); touched = [];
    if (view.classList.contains("cwcOn")) view.classList.remove("cwcOn");
    view.style.removeProperty("grid-template-rows");
    prev = null;
  }

  function layout() {
    raf = 0;
    const kids = Array.from(view.children).filter(e => e.tagName !== "STYLE" && e.tagName !== "SCRIPT");
    if (kids.length !== watched.length || kids.some((e, i) => watched[i] !== e)) { kids.forEach(e => { if (!watched.includes(e)) ro.observe(e); }); watched = kids; }
    const rel = document.getElementById("cmpRelBox");
    if (view.hidden || !view.classList.contains("ui2col") || !mq.matches || !rel || rel.parentNode !== view) { if (touched.length || view.classList.contains("cwcOn")) clear(); return; }
    const after = kids.slice(kids.indexOf(rel) + 1).filter(shown);   /* "시장·섹터와 견주기" 뒤의 보이는 자식 */
    const items = after.filter(isCard).map(e => ({ id: e.id, h: Math.round(e.getBoundingClientRect().height) }));
    const plan = cwdPlan(items, prev, 0, 0, { gap: CWC_GAP });
    const list = after.map(e => isCard(e) && plan.cols[e.id] ? { k: "C", c: plan.cols[e.id] } : { k: isCard(e) ? "C" : "F", c: 1 });
    const g = tbcGrid(list);
    if (!g.on) { clear(); return; }
    touched.forEach(e => { if (!after.includes(e)) unset(e); });
    if (!view.classList.contains("cwcOn")) view.classList.add("cwcOn");
    /* 맨 끝 줄 높이 = 오른쪽 칸 합이 왼쪽 칸 합보다 긴 만큼(아니면 0). 두 합은 cwdPlan 이 칸 높이 + 간격으로 센 값 */
    const tpl = cwcTemplate(g.template, CWC_ROW0, plan.right - plan.left + 2);
    if (view.style.getPropertyValue("grid-template-rows") !== tpl) view.style.setProperty("grid-template-rows", tpl, "important");
    after.forEach((e, i) => {
      const p = g.rows[i];
      setImp(e, "grid-row", cwcShift(p.row, CWC_ROW0));
      setImp(e, "grid-column", p.col);
      if (p.col === "2") { const m = (plan.offs[e.id] || 0) + "px"; if (e.style.marginTop !== m) e.style.marginTop = m; e.dataset.cwcR = "1"; }
      else if (e.dataset.cwcR) { e.style.marginTop = ""; delete e.dataset.cwcR; }
    });
    touched = after;
    prev = plan.cols;
  }
  const ask = () => { if (!raf) raf = requestAnimationFrame(layout); };
  const ro = new ResizeObserver(ask);
  new MutationObserver(ask).observe(view, { attributes: true, attributeFilter: ["class", "hidden"], childList: true });
  window.addEventListener("resize", ask);
  if (mq.addEventListener) mq.addEventListener("change", ask);
  ask();
})();
