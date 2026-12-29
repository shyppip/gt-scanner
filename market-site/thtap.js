// thtap.js — 표의 종목 칸(왼쪽 첫 칸) 어디를 눌러도 그 칸의 티커 단추를 누른 것과 같게 (2026-12-30 개발 작업, 후보 9 · 로드맵 J)
// 왜: 비교 탭 표 대부분(390px 에서 종목 칸 464개 중 315개)은 종목 칸 안에 티커 단추가 위쪽 28~37px 만 차지하고,
//     그 아래 작은 글씨(예: "252일") 자리 10~60px 는 눌러도 아무 일이 없었다. 손가락이 조금만 아래를 눌러도 헛손질.
// 하는 일: tbody 의 th 가 바로 아래 자식으로 button.go 를 가지고 있고, 누른 자리가 그 th 안의 다른 단추 · 링크 · 입력칸이 아니면
//     그 button.go 를 대신 누른다(go.click()). 표마다 단추가 하는 일(차트 열기 · 칸으로 가기 등)은 그 표의 코드가 그대로 정한다.
// 지킬 것: rowslim.js 가 "한 줄로" 모습(html.rsmon, 폭 600px 미만)으로 바꾼 세 표(RSI · 볼린저 / 수익과 흔들림 / MACD)는
//     종목 칸을 누르면 그 종목 나머지 값이 펼쳐지는 것이 원래 뜻이므로 건드리지 않는다(RSM_TABLES 의 표 id).
// 화면 모양 · 크기 · 자리는 바꾸지 않는다(커서 모양만). 커넥터 · 저장소는 쓰지 않는다. 이 파일을 빼면 예전 그대로다.
// thtTarget 은 node 로 테스트할 수 있다(가짜 요소로).
const THT_SKIP = "button,a[href],input,select,textarea,label,summary,[role=button]";
// 누른 요소 → 대신 누를 티커 단추(없으면 null). opt: {slimIds: 한 줄로 모습인 표 id 목록}
function thtTarget(el, opt) {
  if (!el || !el.closest) return null;
  if (el.closest(THT_SKIP)) return null;
  const th = el.closest("tbody th"); if (!th) return null;
  const go = th.querySelector(":scope > button.go"); if (!go || go.disabled) return null;
  const t = th.closest("table"), ids = (opt && opt.slimIds) || [];
  if (t && ids.indexOf(t.id) >= 0) return null;
  return go;
}
// ── 덧칸이 이웃 줄을 가로채지 않게 (2026-12-30 01:50 개발 작업, 후보 9 · 로드맵 J, 01:31 ★ 메모의 "알려진 것") ──
// compare.js cmpGoHitCss 가 티커 단추 누르는 자리를 위 4px · 아래 4~12px 늘려(::before) 두어, 그 덧칸이 자기 칸(th) 밖 —
// 윗줄 종목 칸 맨 아래 · 아랫줄 맨 위 · 머리줄 정렬 단추 — 까지 덮으면 그 자리를 눌렀을 때 엉뚱하게 이 줄 종목이 열렸다.
// 하는 일: 손가락 · 마우스로 누른 자리(e.detail > 0)가 단추가 든 th 의 위 · 아래 경계 밖이면 원래 누름을 막고,
//     그 단추를 잠시 빼고 본 바로 아래 요소에 같은 자리 누름을 대신 보낸다(그 요소가 이웃 줄 종목 칸이면 위 thtTarget 이 그 줄 단추를 누름).
// 덧칸이 자기 칸 안에 있는 부분(원래 뜻)은 그대로다. 화면 모양 · 크기는 바꾸지 않는다.
const THT_TOL = 0.5;   // 경계 위 반 픽셀은 안쪽으로 본다(소수 픽셀 반올림)
// 누른 세로 자리 y 가 칸 rect {top, bottom} 밖인가
function thtOutside(y, rect, tol) {
  const t = tol == null ? THT_TOL : tol;
  if (!rect || !isFinite(y)) return false;
  return y < rect.top - t || y > rect.bottom + t;
}
if (typeof module !== "undefined") module.exports = { THT_SKIP, thtTarget, THT_TOL, thtOutside };

if (typeof document !== "undefined" && typeof window !== "undefined") (function () {
  const css = document.createElement("style");
  css.textContent = "tbody th:has(> button.go){cursor:pointer;-webkit-tap-highlight-color:transparent}";
  document.head.appendChild(css);
  const slimIds = () => {
    if (innerWidth >= 600 || !document.documentElement.classList.contains("rsmon")) return [];
    return (typeof RSM_TABLES !== "undefined" ? RSM_TABLES.map(x => x[0]) : ["cmpZonTable", "cmpRkrTable", "cmpMcxTable"]);
  };
  document.addEventListener("click", e => {   // 잡기 단계: 단추가 자기 칸 밖에서 눌렸으면 아래 요소로 돌림
    try {
      if (!e.isTrusted || !e.detail || e.button) return;
      const go = e.target && e.target.closest && e.target.closest("tbody th > button.go"); if (!go) return;
      const th = go.parentElement; if (!thtOutside(e.clientY, th.getBoundingClientRect())) return;
      const pe = go.style.pointerEvents; go.style.pointerEvents = "none";
      let under = null; try { under = document.elementFromPoint(e.clientX, e.clientY); } finally { go.style.pointerEvents = pe; }
      e.preventDefault(); e.stopImmediatePropagation();
      if (!under || under === go || go.contains(under)) return;
      under.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, view: window, clientX: e.clientX, clientY: e.clientY }));
    } catch (x) { /* 예전 그대로 */ }
  }, true);
  document.addEventListener("click", e => {
    try {
      if (e.defaultPrevented || e.button) return;
      const go = thtTarget(e.target, { slimIds: slimIds() }); if (!go) return;
      go.click();
    } catch (x) { /* 예전 그대로 */ }
  });
})();
