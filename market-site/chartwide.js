// chartwide.js — 넓은 화면(1100px 이상) 차트 탭: 기록 칸을 오른쪽 칸에도 나눠 놓기 (2026-12-23 개발 작업, 로드맵 W).
// 까닭: 넓은 화면 2단(ui.js ⑧)에서 오른쪽 칸에는 "가능성 보기" 카드 하나뿐이고, 기록 칸 32개는 모두 왼쪽 칸에 한 줄로 쌓여
//       폭 1280px 에서 차트 탭 길이가 34,784px 였다(오른쪽 칸은 가능성 카드 아래 3만 px 가 비어 있었음 — 2026-12-23 15:40 실제로 잼).
// 하는 일: 기록 칸(#view-chart 바로 아래의 section.cdd 와 #chartMon)을 화면에 놓인 순서대로 "지금 더 짧은 쪽 칸"에 하나씩 나눈다.
//   왼쪽 칸에 남는 칸은 아무것도 바꾸지 않는다(원래 흐름 그대로).
//   오른쪽 칸으로 가는 칸은 가능성 카드와 같은 자리(grid-column:2, grid-row:5/-1)에 놓고, 위 여백(margin-top)을 "가능성 카드 높이 + 앞선 오른쪽 칸들 높이"만큼 줘서 차례로 쌓는다.
//   칸 높이가 바뀌면(접기·펼치기, 기간 바꾸기, 자료가 늦게 옴) ResizeObserver 가 다시 재서 여백만 고친다.
// 바꾸는 것: head 의 style 한 장(#cwdStyle — 줄 수 41 → 121, 남는 높이를 맨 아래로)과, 오른쪽으로 간 칸의 class "cwdR" · style margin-top 뿐이다.
//   칸·계산·자료·순서(DOM)는 그대로다. 2단이 풀리거나(폭 1100px 미만, 가능성 카드 없음) 이 파일을 빼면 예전처럼 한 줄로 쌓인다. 휴대폰 화면(390px)에는 아무 영향이 없다.
// 나눈 결과는 저장하지 않는다(화면 폭·칸 높이에서 매번 다시 정해짐). 커넥터·db·localStorage 는 쓰지 않는다.
// 칸이 한번 놓이면 보이는 칸 목록이 같은 동안은 자리를 지킨다(칸 하나를 접었다고 다른 칸들이 좌우로 옮겨 다니지 않게). 두 칸 높이 차이가 CWD_REBAL 보다 커질 때만 다시 나눈다.
// index.html 에서 charthide.js 다음에 둔다. cwdAssign · cwdKeep · cwdOffsets · cwdPlan 은 node 로 테스트할 수 있다.
const CWD_GAP = 16, CWD_REBAL = 1200, CWD_MIN_W = 1100;

/* 화면 순서대로 더 짧은 쪽 칸에 넣는다. items: [{id, h}] (h = 칸 높이 px), left0·right0 = 두 칸이 이미 차 있는 높이.
   돌려주는 값: {cols: {id: 1|2}, left, right}. 높이가 같으면 왼쪽. 높이가 0 이하이거나 숫자가 아닌 칸은 빼고 센다. */
function cwdAssign(items, left0, right0, gap) {
  const g = gap >= 0 ? gap : CWD_GAP, cols = {};
  let L = left0 > 0 ? left0 : 0, R = right0 > 0 ? right0 : 0;
  (items || []).forEach(it => {
    if (!it || !it.id || !(it.h > 0)) return;
    if (R < L) { cols[it.id] = 2; R += it.h + g; } else { cols[it.id] = 1; L += it.h + g; }
  });
  return { cols, left: L, right: R };
}

/* 앞서 나눈 자리(prev: {id: 1|2})를 그대로 쓸 때의 두 칸 높이. prev 에 없는 칸이 하나라도 있으면 null(다시 나눠야 함). */
function cwdKeep(items, prev, left0, right0, gap) {
  const g = gap >= 0 ? gap : CWD_GAP, cols = {};
  let L = left0 > 0 ? left0 : 0, R = right0 > 0 ? right0 : 0, ok = !!prev;
  (items || []).forEach(it => {
    if (!ok || !it || !it.id || !(it.h > 0)) return;
    const c = prev[it.id];
    if (c === 2) { cols[it.id] = 2; R += it.h + g; } else if (c === 1) { cols[it.id] = 1; L += it.h + g; } else ok = false;
  });
  return ok ? { cols, left: L, right: R } : null;
}

/* 오른쪽 칸으로 간 칸마다 줄 위 여백(px). 첫 칸 = right0, 다음 칸 = 앞 칸 여백 + 앞 칸 높이 + gap. */
function cwdOffsets(items, cols, right0, gap) {
  const g = gap >= 0 ? gap : CWD_GAP, out = {};
  let y = right0 > 0 ? right0 : 0;
  (items || []).forEach(it => { if (it && cols && cols[it.id] === 2 && it.h > 0) { out[it.id] = Math.round(y); y += it.h + g; } });
  return out;
}

/* 한 번에: 앞 자리를 지킬 수 있으면(같은 칸 목록 · 두 칸 차이 rebal 이하) 지키고, 아니면 다시 나눈다.
   돌려주는 값: {cols, offs, left, right, kept}. */
function cwdPlan(items, prev, left0, right0, opt) {
  const o = opt || {}, g = o.gap >= 0 ? o.gap : CWD_GAP, rebal = o.rebal >= 0 ? o.rebal : CWD_REBAL;
  const live = (items || []).filter(it => it && it.id && it.h > 0);
  const same = !!prev && Object.keys(prev).length === live.length;
  const k = same ? cwdKeep(live, prev, left0, right0, g) : null;
  const useKeep = !!k && Math.abs(k.left - k.right) <= rebal;
  const a = useKeep ? k : cwdAssign(live, left0, right0, g);
  return { cols: a.cols, offs: cwdOffsets(live, a.cols, right0, g), left: a.left, right: a.right, kept: useKeep };
}

if (typeof document !== "undefined") (function () {
  const view = document.getElementById("view-chart");
  if (!view || typeof ResizeObserver === "undefined" || !window.matchMedia) return;
  const st = document.createElement("style"); st.id = "cwdStyle";
  /* ui.js ⑧ 의 줄 수(40 + 1fr)로는 남는 높이를 받는 1fr 줄이 왼쪽 기록 칸 사이(41번째 줄)에 놓인다 → 줄을 120개로 늘려 1fr 줄이 모든 칸 아래에 오게 한다.
     오른쪽 칸들은 가능성 카드와 같은 자리에 겹쳐 놓고 위 여백으로만 차례를 만든다(같은 자리의 칸끼리는 여백이 합쳐지지 않는다). */
  st.textContent = "@media (min-width:" + CWD_MIN_W + "px){" +
    "html body #view-chart.ui2col:not([hidden]){grid-template-rows:repeat(120,auto) 1fr}" +
    "html body #view-chart.ui2col>.cwdR{grid-column:2;grid-row:5/-1;align-self:start}" +
    "}";
  document.head.appendChild(st);

  const mq = window.matchMedia("(min-width:" + CWD_MIN_W + "px)");
  let prev = null, raf = 0, watched = [];
  const cards = () => Array.from(view.children).filter(e => (e.tagName === "SECTION" && e.classList.contains("cdd")) || e.id === "chartMon");
  const shown = e => !e.hidden && getComputedStyle(e).display !== "none";

  function clear(list) {
    list.forEach(e => { if (e.classList.contains("cwdR")) { e.classList.remove("cwdR"); e.style.marginTop = ""; } });
    prev = null;
  }

  function layout() {
    raf = 0;
    const all = cards();
    if (all.length !== watched.length || all.some((e, i) => watched[i] !== e)) {   /* 칸이 새로 생기면 그것도 지켜본다 */
      all.forEach(e => { if (!watched.includes(e)) ro.observe(e); });
      watched = all;
    }
    if (view.hidden || !view.classList.contains("ui2col") || !mq.matches) { clear(all); return; }
    const odds = document.getElementById("odds"), oddsOn = !!odds && odds.parentNode === view && shown(odds);
    const vis = all.filter(e => e.id && shown(e));
    all.forEach(e => { if (!vis.includes(e) && e.classList.contains("cwdR")) { e.classList.remove("cwdR"); e.style.marginTop = ""; } });
    if (!vis.length) { prev = null; return; }
    const items = vis.map(e => ({ id: e.id, h: Math.round(e.getBoundingClientRect().height) }));
    /* 두 칸이 이미 차 있는 높이: 오른쪽 = 가능성 카드, 왼쪽 = 가능성 카드 윗변에서 첫 왼쪽 기록 칸(없으면 볼 칸 고르기 줄 아래)까지. */
    const top = oddsOn ? odds.getBoundingClientRect().top : vis[0].getBoundingClientRect().top;
    const right0 = oddsOn ? Math.round(odds.getBoundingClientRect().height) + CWD_GAP : 0;
    let left0 = 0;
    const firstL = vis.find(e => !e.classList.contains("cwdR"));
    if (firstL) left0 = Math.round(firstL.getBoundingClientRect().top - top);
    else {
      let p = vis[0].previousElementSibling;
      while (p && (!shown(p) || p.classList.contains("cwdR") || p.id === "odds")) p = p.previousElementSibling;
      left0 = p ? Math.round(p.getBoundingClientRect().bottom - top) + CWD_GAP : 0;
    }
    const plan = cwdPlan(items, prev, Math.max(0, left0), right0, null);
    vis.forEach(e => {
      if (plan.cols[e.id] === 2) {
        const m = plan.offs[e.id] + "px";
        if (!e.classList.contains("cwdR")) e.classList.add("cwdR");
        if (e.style.marginTop !== m) e.style.marginTop = m;
      } else if (e.classList.contains("cwdR")) { e.classList.remove("cwdR"); e.style.marginTop = ""; }
    });
    prev = plan.cols;
  }
  const ask = () => { if (!raf) raf = requestAnimationFrame(layout); };
  const ro = new ResizeObserver(ask);
  const odds0 = document.getElementById("odds"); if (odds0) ro.observe(odds0);
  new MutationObserver(ask).observe(view, { attributes: true, attributeFilter: ["class", "hidden"], childList: true });
  window.addEventListener("resize", ask);
  if (mq.addEventListener) mq.addEventListener("change", ask);
  ask();
})();
if (typeof module !== "undefined") module.exports = { cwdAssign, cwdKeep, cwdOffsets, cwdPlan, CWD_GAP, CWD_REBAL };
