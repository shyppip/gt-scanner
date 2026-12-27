// cmpseen.js — 차트 탭의 "비교 탭에서 관심종목 전체와 보기" 단추로 비교 탭 표에 왔을 때, 차트에서 보던 종목 줄을 표시한다(2026-12-27 20:31 개발 작업).
// 20:11 회차가 zonecmp.js · adxcmp.js · macdcmp.js 세 표에 넣은 표시(tr[data-on])를 나머지 표(갭 · 신고가 · 이동평균 · 요일 · 주간 · 올해 · 연속 등)에도 같은 모양으로 넣는다.
// 방식: 문서 click(capture)에서 차트 탭 단추(id 가 chart…Go)를 누른 순간의 state.sym 을 적고, compare.js 의 cddGoTo(멈출 칸 id)를 감싸 어느 칸으로 갔는지 안다.
// 그 칸의 표가 다시 그려질 때마다(MutationObserver) 줄 머리(th)의 종목 이름이 같은 줄에 data-csn="1" 을 붙이고, 표 바로 위에 한 줄 안내를 둔다.
// 각 표 파일은 고치지 않는다. 새 계산 없음 · 커넥터 부르지 않음. 글은 모두 textContent.
const CSN_SKIP = ["chartRszGo", "chartBdzGo", "chartAdxGo", "chartMcxGo"];   // 자기 표시가 이미 있는 단추(20:11 회차) — 겹쳐 두 번 안내하지 않는다
const CSN_KEEP_MS = 4000;   // 단추를 누른 뒤 이 시간 안에 비교 탭이 열리면 단추로 온 것(adxcmp.js 와 같은 4초)
const CSN_PAIR_MS = 1500;   // 단추 누름과 cddGoTo 부름 사이 허용 시간

// 계산부(시험용으로 module.exports)
function csnBtnId(id) {   // 차트 탭 → 비교 탭 단추인지: "chart" + 글자 + "Go", 자기 표시가 있는 넷은 뺀다
  return typeof id === "string" && /^chart[A-Za-z]+Go$/.test(id) && CSN_SKIP.indexOf(id) < 0;
}
function csnRowSym(texts) {   // 줄 머리 단추의 글 조각들(텍스트 노드) → 종목 이름(첫 번째 비지 않은 조각, 앞뒤 공백 뺌)
  if (!Array.isArray(texts)) return "";
  for (const t of texts) { if (typeof t === "string" && t.trim()) return t.trim(); }
  return "";
}
function csnSay(sym, hits) {   // 표 위 안내 한 줄
  if (typeof sym !== "string" || !sym) return "";
  return hits > 0 ? "차트에서 보던 " + sym + " 줄을 옅은 바탕 · 왼쪽 세로줄로 표시했습니다." : "차트에서 보던 " + sym + " 은(는) 지금 범위의 표에 없습니다(범위를 '관심종목 전체'로 바꾸면 보일 수 있습니다).";
}
if (typeof module !== "undefined") module.exports = { csnBtnId, csnRowSym, csnSay, CSN_SKIP };

// 화면부
(function () {
  if (typeof document === "undefined" || typeof window === "undefined") return;
  if (typeof window.cddGoTo !== "function") return;   // compare.js 가 없으면 아무것도 하지 않음
  const P = { sym: "", t: 0, box: "", obs: null };
  const st = document.createElement("style");
  st.textContent = "#view-compare tbody tr[data-csn]>*{background:rgba(128,128,128,.14)}#view-compare tbody tr[data-csn]>th{box-shadow:inset 3px 0 0 var(--ma5)}.csnnote{margin:2px 0 6px;font-size:12px;color:var(--muted)}";
  document.head.appendChild(st);

  const rowSym = tr => {
    const th = tr.querySelector(":scope>th"); if (!th) return "";
    const b = th.querySelector("button") || th;
    return csnRowSym(Array.from(b.childNodes).filter(n => n.nodeType === 3).map(n => n.nodeValue));
  };
  const clearIn = box => {
    box.querySelectorAll("tr[data-csn]").forEach(tr => tr.removeAttribute("data-csn"));
    box.querySelectorAll(".csnnote").forEach(p => p.remove());
  };
  const paint = () => {
    const box = P.box && document.getElementById(P.box); if (!box) return;
    if (P.obs) P.obs.disconnect();
    try {
      clearIn(box);
      const tables = Array.from(box.querySelectorAll("table")).filter(t => t.tBodies.length && t.tBodies[0].rows.length);
      let hits = 0;
      tables.forEach(t => Array.from(t.tBodies[0].rows).forEach(tr => {
        if (rowSym(tr) !== P.sym) return;
        tr.dataset.csn = "1"; hits++;
        const b = tr.querySelector(":scope>th button"); if (b && !b.title) b.title = "차트에서 보던 종목";
      }));
      if (tables.length) {   // 안내는 첫 표의 바로 위(표를 감싼 칸이 있으면 그 칸 위) 한 번만
        const t = tables[0], at = (t.parentNode !== box && t.parentNode && t.parentNode.parentNode === box) ? t.parentNode : t;
        const p = document.createElement("p"); p.className = "csnnote"; p.setAttribute("role", "status"); p.textContent = csnSay(P.sym, hits);
        at.parentNode.insertBefore(p, at);
      }
    } catch (e) { /* 표시만 못 함 — 표는 그대로 */ }
    if (P.obs) P.obs.observe(box, { childList: true, subtree: true });
  };
  const stop = () => {
    if (P.obs) { P.obs.disconnect(); P.obs = null; }
    const box = P.box && document.getElementById(P.box); if (box) clearIn(box);
    P.sym = ""; P.box = "";
  };

  window.addEventListener("click", e => {
    if (!e.target || !e.target.closest) return;
    const b = e.target.closest("button[id^='chart']"); if (!b || !/Go$/.test(b.id)) return;
    stop(); if (!csnBtnId(b.id)) return;   // 자기 표시가 있는 넷은 지난 표시만 지우고 끝
    P.sym = (typeof state !== "undefined" && state && typeof state.sym === "string") ? state.sym : ""; P.t = Date.now();
  }, true);   // window 의 capture 는 각 표 파일의 document capture 듣기(그 안에서 cddGoTo 를 부름)보다 먼저 돈다

  const orig = window.cddGoTo;
  window.cddGoTo = function (id) {
    const r = orig.apply(this, arguments);
    try {
      if (P.sym && Date.now() - P.t < CSN_PAIR_MS) {
        P.box = typeof id === "string" && id ? id : "cmpDdBox";   // compare.js 기본값과 같게
        if (!P.obs && typeof MutationObserver === "function") P.obs = new MutationObserver(() => { clearTimeout(P.tm); P.tm = setTimeout(paint, 30); });
        paint(); setTimeout(paint, 120);   // 표를 나중에 그리는 파일(later) 대비
      }
    } catch (e) { /* 표시만 못 함 */ }
    return r;
  };

  if (typeof onShow !== "undefined") {
    const prev = onShow.compare;
    onShow.compare = function () { if (P.box && Date.now() - P.t > CSN_KEEP_MS) stop(); if (prev) return prev.apply(this, arguments); };   // 탭 목록으로 그냥 열면 표시를 지움
  }
})();
