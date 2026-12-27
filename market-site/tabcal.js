// tabcal.js — 넓은 화면(820px 이상: 태블릿 · PC)에서 일정 탭 "일정이 하나뿐인 날" 두 개를 한 줄에 나란히 (2026-12-27 개발 작업, 로드맵 W).
// 까닭: 일정 탭 목록은 820px 이상에서 날마다 일정 카드가 두 칸(ui.js ⑧)으로 놓이지만, 일정이 하나뿐인 날은 오른쪽 반이 비고
//       날짜 머리 + 카드 한 장이 한 줄을 다 차지했다(2026-12-27 09:31 헤드리스, #CRWD: 820px 날 35개 가운데 하나뿐인 날이 많아 일정 탭 7,330px).
// 하는 일: 목록 보기에서 "일정이 하나뿐인 날"이 연달아 둘 나오면, 앞 날(이른 날)을 왼쪽 칸, 뒤 날을 오른쪽 칸에 나란히 놓는다.
//   날짜 머리(.calday)와 그 날 목록(ul.callist)은 언제나 같은 칸에 위아래로 붙어 있다. 날짜 순서(왼쪽 → 오른쪽 → 다음 줄)는 그대로다.
//   일정이 둘 이상인 날 · 위쪽 고르기 줄 · 기간 바로가기 · 달력 보기 · 안내 글은 예전처럼 가로 전체.
// 바꾸는 것: head 의 style 한 장(#tcaStyle), #calBody 의 class "tcaOn", 보이는 자식들의 style grid-row · grid-column,
//   반쪽에 놓인 목록의 class "tcaHalf"(그 목록 안 카드를 한 칸으로)뿐이다. 글 · 계산 · 자료 · 순서(DOM)는 그대로다.
//   폭이 820px 미만(휴대폰)이면 붙인 것을 모두 떼어 예전 그대로다. calendar.js 가 목록을 다시 그리면(고르기 · 보기 바꿈) 자동으로 다시 놓는다.
// 나눈 결과는 저장하지 않는다. 커넥터 · db · localStorage 는 쓰지 않는다. index.html 에서 calendar.js · calstick.js 다음에 둔다.
// tcaPlan 은 node 로 테스트할 수 있다.
const TCA_MIN_W = 820;

/* items: 화면 순서대로 [{k:"H"(날짜 머리)|"L"(그 날 목록)|"F"(그 밖), n:목록 안 일정 수}]
   돌려주는 것: { on, rows:[{row:"r / r+1", col:"1 / -1"|"1"|"2"}] , pairs } — on 은 나란히 놓인 짝이 하나라도 있는지.
   규칙: H 바로 뒤의 L 이 한 짝(날 하나). 일정이 1개인 날이 바로 다음 날(사이에 다른 것 없이)도 1개면 두 날을 한 줄에 나란히(왼쪽 · 오른쪽).
   나란히 놓인 두 날의 머리는 같은 줄, 목록은 그 다음 같은 줄. 나머지는 차례대로 한 줄씩 가로 전체. */
function tcaPlan(items) {
  const list = Array.isArray(items) ? items : [];
  const rows = new Array(list.length);
  const isDay = i => list[i] && list[i].k === "H" && list[i + 1] && list[i + 1].k === "L";
  const single = i => isDay(i) && Number(list[i + 1].n) === 1;
  let r = 1, i = 0, pairs = 0;
  const put = (j, row, col) => { rows[j] = { row: row + " / " + (row + 1), col: col }; };
  while (i < list.length) {
    if (single(i) && single(i + 2)) {
      put(i, r, "1"); put(i + 2, r, "2"); put(i + 1, r + 1, "1"); put(i + 3, r + 1, "2");
      r += 2; i += 4; pairs++;
    } else { put(i, r, "1 / -1"); r += 1; i += 1; }
  }
  return { on: pairs > 0, rows: rows, pairs: pairs };
}
if (typeof module !== "undefined") module.exports = { tcaPlan, TCA_MIN_W };

if (typeof document !== "undefined") (function () {
  const box = document.getElementById("calBody");
  if (!box || !window.matchMedia) return;
  const st = document.createElement("style"); st.id = "tcaStyle";
  st.textContent = "@media (min-width:" + TCA_MIN_W + "px){" +
    "html body #calBody.tcaOn{display:grid !important;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:10px 12px;align-items:start}" +
    "html body #calBody.tcaOn>*{min-width:0}" +
    "html body #view-calendar #calBody.tcaOn>.callist.tcaHalf{grid-template-columns:minmax(0,1fr)}" +
    "html body #calBody.tcaOn>.seg{justify-self:start}" +
    "}";
  document.head.appendChild(st);

  const mq = window.matchMedia("(min-width:" + TCA_MIN_W + "px)");
  let raf = 0, touched = [];
  const shown = e => !e.hidden && getComputedStyle(e).display !== "none";
  function clear() {
    touched.forEach(e => { e.style.gridRow = ""; e.style.gridColumn = ""; e.classList.remove("tcaHalf"); });
    touched = [];
    if (box.classList.contains("tcaOn")) box.classList.remove("tcaOn");
  }
  function layout() {
    raf = 0;
    const view = document.getElementById("view-calendar");
    if (!mq.matches || (view && view.hidden)) { if (touched.length || box.classList.contains("tcaOn")) clear(); return; }
    const vis = Array.from(box.children).filter(e => e.tagName !== "STYLE" && e.tagName !== "SCRIPT" && shown(e));
    const items = vis.map(e => e.classList.contains("calday") ? { k: "H" } : e.tagName === "UL" && e.classList.contains("callist") ? { k: "L", n: e.children.length } : { k: "F" });
    const p = tcaPlan(items);
    if (!p.on) { clear(); return; }
    touched.forEach(e => { if (!vis.includes(e)) { e.style.gridRow = ""; e.style.gridColumn = ""; e.classList.remove("tcaHalf"); } });
    vis.forEach((e, i) => {
      const q = p.rows[i];
      if (e.style.gridRow !== q.row) e.style.gridRow = q.row;
      if (e.style.gridColumn !== q.col) e.style.gridColumn = q.col;
      const half = q.col !== "1 / -1" && items[i].k === "L";
      if (e.classList.contains("tcaHalf") !== half) e.classList.toggle("tcaHalf", half);
    });
    touched = vis;
    if (!box.classList.contains("tcaOn")) box.classList.add("tcaOn");
  }
  const ask = () => { if (!raf) raf = requestAnimationFrame(layout); };
  new MutationObserver(ask).observe(box, { childList: true });
  const v = document.getElementById("view-calendar");
  if (v) new MutationObserver(ask).observe(v, { attributes: true, attributeFilter: ["hidden"] });
  window.addEventListener("resize", ask);
  if (mq.addEventListener) mq.addEventListener("change", ask);
  ask();
})();
