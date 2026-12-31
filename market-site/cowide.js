// cowide.js — 넓은 화면(1100px 이상) 기업 · ETF 정보 화면(시장 탐색 "종목 정보")을 두 단으로 (2027-01-01 08:31 개발 작업, 후보 10 · 로드맵 W).
// 까닭: 폭 820px 이상에서 이 화면(#xCoView)은 ui.js ⑧ 의 max-width:860px 한 줄이라, 폭 1280px 에서 오른쪽 약 400px 가 비고
//       NVDA 화면 길이가 약 7,700px 였다(2027-01-01 08:31 헤드리스로 잼). 차트 · 비교 · 관심종목 탭은 이미 두 칸인데 이 화면만 한 줄이었다.
// 하는 일: company.js 가 그린 칸(머리글 h2 · h3 에서 다음 머리글 앞까지 = 한 덩어리)을 화면 순서 그대로 두 단에 나눠 담는다.
//   신문처럼 "왼쪽 단을 위에서 아래로 다 읽고 → 오른쪽 단"으로 이어지게, 덩어리 차례는 바꾸지 않고 자를 자리 하나만 고른다(cowSplit).
//   두 단 높이 차이가 가장 작은 자리를 고르되, 그보다 COW_TOL(전체 높이의 8%) 안쪽으로만 더 긴 자리 가운데 큰 칸(h2) 경계가 있으면 그쪽을 고른다
//   (가능하면 "재무" · "같은 산업 종목" 같은 큰 칸이 두 단에 갈라지지 않게).
//   머리(← 돌아가기 단추 · 종목 이름 칸 · 알림 줄)와 맨 끝 안내 한 줄은 두 단 위 · 아래에 가로 전체로 남긴다.
// 바꾸는 것: head 의 style 한 장(#cowStyle)과, 넓은 화면일 때 #xCoView 에 class "cow" 와 두 단 상자 div.cowCol 2개(그 안으로 칸 요소를 옮김)뿐이다.
//   칸의 내용 · 계산 · 자료는 그대로다. company.js 가 화면을 다시 그리면(innerHTML) 단 상자도 함께 사라지고, MutationObserver 가 알아채 다시 나눈다.
//   폭이 1100px 아래로 줄면 요소를 원래 차례로 #xCoView 바로 아래에 되돌리고 class 를 뗀다. 휴대폰(390px)에는 아무 영향이 없다.
//   칸 안의 높이가 바뀌어도(더 보기 · 접기) 자르는 자리는 지킨다(읽는 중에 칸이 옆 단으로 옮겨 가지 않게). 다시 그리기 · 창 폭 바뀜 때만 다시 고른다.
//   요소를 옮기기 전에 입력칸(정렬 고르기 등)에 손이 가 있었으면 옮긴 뒤 그 칸에 다시 둔다.
// 커넥터 · db · localStorage 는 쓰지 않는다. index.html 에서 cojump.js 다음에 둔다. cowBlocks · cowSplit 은 node 로 테스트할 수 있다.
const COW_MIN_W = 1100, COW_GAP = 16, COW_TOL = 0.08;

/* 칸 요소 목록 → 덩어리. kids = [{tag:"H2"|"H3"|..., foot:bool(맨 끝 안내 줄 후보 = class foot 이고 uifold 아님)}] (화면 순서).
   돌려주는 값: {head:[자리], blocks:[{idx:[자리...], major:bool}], tail:[자리]} — major = h2 로 시작하는 덩어리.
   첫 h2 앞의 요소는 head, 맨 마지막 요소가 foot 이면 tail. h2 가 하나도 없으면 blocks 는 빈 배열(나누지 않음). */
function cowBlocks(kids) {
  const k = Array.isArray(kids) ? kids : [], head = [], blocks = [], tail = [];
  const first = k.findIndex(x => x && String(x.tag).toUpperCase() === "H2");
  if (first < 0) return { head: k.map((x, i) => i), blocks: [], tail: [] };
  let end = k.length;
  if (end - 1 > first && k[end - 1] && k[end - 1].foot) { tail.push(end - 1); end--; }
  for (let i = 0; i < first; i++) head.push(i);
  let cur = null;
  for (let i = first; i < end; i++) {
    const t = String(k[i] && k[i].tag).toUpperCase();
    if (t === "H2" || t === "H3" || !cur) { cur = { idx: [], major: t === "H2" }; blocks.push(cur); }
    cur.idx.push(i);
  }
  return { head, blocks, tail };
}

/* 덩어리 높이 hs(px, 단 폭에서 잰 값) · major(h2 로 시작?) → 오른쪽 단이 시작할 덩어리 자리 k (1 ≤ k ≤ n−1). 덩어리가 2개 미만이면 -1.
   왼쪽 = 0..k−1, 오른쪽 = k..n−1, 단 높이 = 높이 합 + 덩어리 사이 gap. 긴 단 높이가 가장 작은 k 를 고르고(같으면 앞쪽),
   그 높이의 (1 + tol) 안에 있는 k 가운데 major 경계가 있으면 그중 긴 단이 가장 작은 것을 고른다.
   돌려주는 값: {k, left, right} (높이는 정수 반올림). */
function cowSplit(hs, major, gap, tol) {
  const h = (Array.isArray(hs) ? hs : []).map(v => (v > 0 && isFinite(v) ? v : 0)), n = h.length;
  if (n < 2) return { k: -1, left: 0, right: 0 };
  const g = gap >= 0 ? gap : COW_GAP, t = tol >= 0 ? tol : COW_TOL, m = Array.isArray(major) ? major : [];
  const col = (a, b) => { let s = 0, c = 0; for (let i = a; i < b; i++) if (h[i] > 0) { s += h[i]; c++; } return s + Math.max(0, c - 1) * g; };
  const opts = [];
  for (let k = 1; k < n; k++) { const L = col(0, k), R = col(k, n); opts.push({ k, left: L, right: R, tall: Math.max(L, R) }); }
  let best = opts[0]; opts.forEach(o => { if (o.tall < best.tall) best = o; });
  const lim = best.tall * (1 + t);
  let pick = best;
  if (!m[best.k]) { const maj = opts.filter(o => m[o.k] && o.tall <= lim); maj.forEach(o => { if (pick === best || o.tall < pick.tall) pick = o; }); }
  return { k: pick.k, left: Math.round(pick.left), right: Math.round(pick.right) };
}

if (typeof document !== "undefined") (function () {
  const box = document.getElementById("xCoView");
  if (!box || !window.matchMedia) return;
  const st = document.createElement("style"); st.id = "cowStyle";
  st.textContent = "@media (min-width:" + COW_MIN_W + "px){" +
    "html body #xCoView.cow:not([hidden]){max-width:none;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:" + COW_GAP + "px 24px;align-items:start}" +
    "html body #xCoView.cow>*{grid-column:1/-1;min-width:0}" +
    "html body #xCoView.cow>.wbtn{justify-self:start}" +
    "html body #xCoView.cow>.cowCol{grid-column:auto;display:flex;flex-direction:column;gap:" + COW_GAP + "px}" +
    "html body #xCoView.cow>.cowCol>.wbtn,html body #xCoView.cow>.cowCol>.seg{align-self:flex-start}" +
    "#coJump.cowJ{max-width:none}" +
    "}";
  document.head.appendChild(st);
  const mq = window.matchMedia("(min-width:" + COW_MIN_W + "px)");
  let busy = false, lastW = 0;
  const cols = () => Array.from(box.children).filter(e => e.classList && e.classList.contains("cowCol"));
  const jump = on => { const j = document.getElementById("coJump"); if (j) j.classList.toggle("cowJ", on); };

  function unwrap() {   // 단 상자 안의 요소를 원래 차례로 되돌린다
    const cs = cols(); if (!cs.length && !box.classList.contains("cow")) return;
    cs.forEach(c => { while (c.firstChild) box.insertBefore(c.firstChild, c); c.remove(); });
    box.classList.remove("cow"); jump(false);
  }
  function wrap() {
    const kids = Array.from(box.children).filter(e => !(e.classList && e.classList.contains("cowCol")));
    const plan = cowBlocks(kids.map(e => ({ tag: e.tagName, foot: e.tagName === "P" && e.classList.contains("foot") && !e.classList.contains("uifold") })));
    if (plan.blocks.length < 2) return false;
    const act = document.activeElement, keep = act && act !== document.body && box.contains(act) ? act : null;
    const L = document.createElement("div"), R = document.createElement("div");
    L.className = R.className = "cowCol";
    const tailEl = plan.tail.length ? kids[plan.tail[0]] : null;
    box.classList.add("cow"); jump(true);
    box.insertBefore(L, tailEl); box.insertBefore(R, tailEl);
    plan.blocks.forEach(b => b.idx.forEach(i => L.appendChild(kids[i])));   // 먼저 모두 왼쪽 단에 담아 단 폭에서 높이를 잰다
    const hs = plan.blocks.map(b => {
      const els = b.idx.map(i => kids[i]).filter(e => e.getClientRects().length);
      if (!els.length) return 0;
      return els[els.length - 1].getBoundingClientRect().bottom - els[0].getBoundingClientRect().top;
    });
    const sp = cowSplit(hs, plan.blocks.map(b => b.major), COW_GAP, COW_TOL);
    if (sp.k > 0) plan.blocks.slice(sp.k).forEach(b => b.idx.forEach(i => R.appendChild(kids[i])));
    if (keep && keep.isConnected && document.activeElement !== keep) { try { keep.focus({ preventScroll: true }); } catch (e) { /* 손 자리만 못 되돌림 */ } }
    return true;
  }
  function layout() {
    if (busy) return; busy = true;
    try {
      const want = mq.matches && !box.hidden;
      const stray = Array.from(box.children).some(e => !(e.classList && e.classList.contains("cowCol")) && (e.tagName === "H2" || e.tagName === "H3"));
      if (!want) unwrap();
      else if (!cols().length || stray) { unwrap(); wrap(); }
    } catch (e) { try { unwrap(); } catch (e2) { /* 한 줄 그대로 */ } }
    busy = false;
    mo.takeRecords();   // 방금 옮긴 것은 다시 알리지 않게
  }
  function relayout() { if (busy) return; busy = true; try { unwrap(); } catch (e) {} busy = false; layout(); }
  const mo = new MutationObserver(layout);
  mo.observe(box, { childList: true, attributes: true, attributeFilter: ["hidden"] });
  if (mq.addEventListener) mq.addEventListener("change", layout);
  let tm = 0;
  addEventListener("resize", () => { clearTimeout(tm); tm = setTimeout(() => { if (innerWidth !== lastW) { lastW = innerWidth; if (mq.matches && cols().length) relayout(); else layout(); } }, 150); });
  lastW = innerWidth;
  layout();
})();
if (typeof module !== "undefined") module.exports = { cowBlocks, cowSplit, COW_MIN_W, COW_GAP, COW_TOL };
