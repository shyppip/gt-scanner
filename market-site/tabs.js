// 화면 탭: 차트 · 비교 · 관심종목 · 시장 탐색 · 뉴스 · 보고서.
// 탭 상태는 화면 안에서만 관리한다. 주소 끝의 #종목(예: #AVGO)은 종목을 여는 데만 쓰고 탭이 덮어쓰지 않는다.
// 다른 파일은 onShow.<탭이름> = 함수 로 "이 탭이 보일 때 할 일"을 등록한다.
const TAB_NAMES = ["chart", "compare", "watch", "explore", "news", "lens", "calendar", "report"];   // calendar(일정)는 2026-12-18 사용자 요청으로 추가 — calendar.js
const onShow = { chart: () => draw() };
let currentTab = "chart";

function showTab(name) {
  if (!TAB_NAMES.includes(name)) return;
  currentTab = name;
  TAB_NAMES.forEach(t => { $("view-" + t).hidden = t !== name; });
  $("basis").hidden = name !== "chart";   // 맨 위 "MM/DD 종가 기준"은 차트에서 고른 종목의 기준일이라 차트 탭에서만 보인다 (다른 탭은 각자 기준일을 적는다)
  document.querySelectorAll("#tabs button").forEach(b => b.setAttribute("aria-selected", String(b.dataset.tab === name)));
  if (onShow[name]) onShow[name]();
}

// 다른 탭에서 종목을 누르면 그 종목의 차트를 연다 (#종목 주소도 함께 바뀐다)
function openChart(sym) {
  if (location.hash.slice(1) === sym) route(); else location.hash = sym;
  showTab("chart");
  scrollTo({ top: 0 });
}

$("tabs").addEventListener("click", e => { const b = e.target.closest("button[data-tab]"); if (b) showTab(b.dataset.tab); });
$("tabs").addEventListener("keydown", e => {   // 좌우 화살표로 탭 이동
  if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
  const i = TAB_NAMES.indexOf(currentTab), next = TAB_NAMES[(i + (e.key === "ArrowRight" ? 1 : TAB_NAMES.length - 1)) % TAB_NAMES.length];
  showTab(next); document.querySelector('#tabs button[data-tab="' + next + '"]').focus();
});
addEventListener("resize", () => { if (currentTab !== "chart" && onShow[currentTab]) onShow[currentTab](); });
