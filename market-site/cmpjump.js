// cmpjump.js — 비교 탭 바로가기 줄 (2026-12-22 개발 작업).
// 비교 탭은 표가 여러 개 이어져 길다. 화면 위에 따라오는 버튼 줄을 두어, 누르면 그 표 머리로 가고 지금 보는 표의 버튼을 흰색으로 표시한다.
// 줄(nav#cmpJump)은 #view-compare 안이 아니라 바로 앞에 둔다 — 넓은 화면의 2단 배치(grid) 안에서는 sticky 가 칸 밖으로 못 따라오기 때문. 다른 탭에서는 감춘다.
// 멈추는 자리는 compare.js 의 cddGoTo(이 줄 높이만큼 아래에 멈춤), 지금 보는 표 고르기는 ui.js 의 uiJumpCur 를 그대로 쓴다. 커넥터는 부르지 않는다.
// index.html 에서 compare.js·ui.js 다음에 둔다. 비교 탭에 새 표를 더하면 CMP_JUMPS 에 화면 순서대로 넣는다.
const CMP_JUMPS = [["그래프", "cmpPick"], ["등락률", "cmpTable"], ["24시간", "cmp24Box"], ["섹터", "cmpRelBox"], ["낙폭", "cmpDdBox"], ["월별", "cmpMonBox"], ["나스닥", "cmpUdBox"], ["실적", "cmpEmBox"], ["원화", "cmpKrwBox"], ["적립", "cmpDcaBox"], ["연속", "cmpStkBox"], ["요일", "cmpWkdBox"], ["갭", "cmpGapBox"], ["평균선", "cmpMavBox"], ["거래량", "cmpVspBox"], ["신고가", "cmpHilBox"], ["보유", "cmpHoldBox"], ["섞기", "cmpMixBox"], ["재무", "cmpFinBox"], ["RSI·밴드", "cmpZonBox"], ["올해", "cmpYtdBox"], ["주간", "cmpWkyBox"], ["하루 폭", "cmpDrgBox"], ["MACD", "cmpMcxBox"], ["흔들림", "cmpVrlBox"], ["분포", "cmpRtdBox"], ["수익·흔들림", "cmpRkrBox"], ["날마다", "cmpDgrBox"], ["시장 몫", "cmpMpcBox"], ["바뀔 값", "cmpFlpBox"], ["따라 팔기", "cmpTrlBox"], ["그날부터", "cmpAvxBox"], ["함께 내림", "cmpTgdBox"], ["ADX", "cmpAdxBox"], ["캔들", "cmpCdlBox"], ["큰 등락", "cmpBmvBox"], ["다음 날", "cmpNxdBox"], ["고점 뒤", "cmpDfpBox"]];
// 방금 누른 버튼을 계속 표시할지: 자리를 맞추는 동안(until 까지)은 그대로, 그 뒤에 사람이 4px 넘게 스크롤하면 그만둔다
// pick = {name, until, y(맞춘 뒤의 자리, 아직이면 null)} → 계속이면 pick, 아니면 null
function cmpJumpKeep(pick, y, now) {
  if (!pick || now < pick.until) return pick || null;
  if (pick.y == null) return { name: pick.name, until: pick.until, y };
  return Math.abs(y - pick.y) > 4 ? null : pick;
}
if (typeof module !== "undefined") module.exports = { CMP_JUMPS, cmpJumpKeep };

if (typeof document !== "undefined" && typeof onShow !== "undefined") (function () {
  const view = document.getElementById("view-compare"); if (!view) return;
  const st = document.createElement("style");
  st.textContent = "#cmpJump{position:sticky;top:0;z-index:30;display:flex;gap:6px;overflow-x:auto;scrollbar-width:none;padding:8px 0;margin:-8px 0;background:var(--bg)}#cmpJump[hidden]{display:none}#cmpJump::-webkit-scrollbar{display:none}"
    + "#cmpJump button{flex:0 0 auto;min-height:40px;padding:6px 11px;border-radius:999px;border:1px solid var(--line);font-size:13px}#cmpJump button[hidden]{display:none}#cmpJump button:active{background:var(--line)}"
    + "#cmpJump button[aria-current]{background:var(--ink);color:var(--bg);border-color:var(--ink);font-weight:600}";
  document.head.appendChild(st);
  const bar = document.createElement("nav"); bar.id = "cmpJump"; bar.setAttribute("aria-label", "비교 탭 바로가기"); bar.hidden = view.hidden;
  let pick = null, shown = "", raf = 0, timer = 0;
  CMP_JUMPS.forEach(([name, id]) => {
    const b = document.createElement("button"); b.type = "button"; b.textContent = name; b.dataset.cjump = name;
    b.addEventListener("click", () => { pick = { name, until: Date.now() + 2300, y: null }; cddGoTo(id); spy(); clearTimeout(timer); timer = setTimeout(spy, 2400); });
    bar.appendChild(b);
  });
  view.before(bar);
  function spy() {
    if (bar.hidden !== view.hidden) bar.hidden = view.hidden;
    if (view.hidden) { pick = null; return; }
    const list = [];
    CMP_JUMPS.forEach(([name, id], i) => { const el = document.getElementById(id), on = !!(el && el.offsetHeight), b = bar.children[i]; if (b.hidden === on) b.hidden = !on; if (on) list.push({ name, top: el.getBoundingClientRect().top }); });
    pick = cmpJumpKeep(pick, scrollY, Date.now());
    const end = scrollY >= document.documentElement.scrollHeight - innerHeight - 2;
    // 2단 배치는 두 표가 나란히라 "지금 표"가 하나가 아니므로 누른 버튼만 표시한다
    const cur = pick ? pick.name : view.classList.contains("ui2col") ? "" : uiJumpCur(list, bar.getBoundingClientRect().bottom + 40, end);
    if (cur === shown) return; shown = cur;
    [...bar.children].forEach(b => { if (b.dataset.cjump !== cur) { b.removeAttribute("aria-current"); return; }
      b.setAttribute("aria-current", "true"); bar.scrollLeft = b.offsetLeft - bar.offsetLeft - (bar.clientWidth - b.offsetWidth) / 2; });
    if (!cur) bar.scrollLeft = 0;
  }
  const ask = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; try { spy(); } catch (e) { /* 표시만 못 함. 표는 그대로 */ } }); };
  addEventListener("scroll", ask, { passive: true }); addEventListener("resize", ask);
  // 탭 전환(hidden)과 늦게 생기는 표를 알아챈다
  new MutationObserver(ask).observe(view, { attributes: true, attributeFilter: ["hidden", "class"], childList: true });
  ask();
})();
