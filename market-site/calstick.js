// calstick.js — 일정 탭 "기간 바로가기" 따라오는 줄 (2026-12-23 개발 작업).
// 일정 탭 목록 보기는 폭 390px 에서 1만 px 가 넘는다. calendar.js 의 "기간 바로가기" 단추(#calJump)는 목록 맨 위에만 있어서,
// 한 번 내려간 뒤 다른 달로 가려면 맨 위로 돌아와야 했다. 이 파일은 그 단추들이 화면 위로 넘어가 안 보일 때부터
// 화면 맨 위에 한 줄(가로로 넘기는 줄)로 같은 단추를 띄우고, 지금 보고 있는 기간의 단추를 흰색으로 표시한다.
// - 단추는 #calJump 의 단추를 그대로 비춘다(글자 · 날짜를 새로 세지 않는다). 누르면 #calJump 의 같은 단추를 눌러 준다 → 내려가는 동작은 calendar.js 하나뿐.
// - 줄(nav#calStick)은 body 바로 아래 position:fixed — 화면 흐름에 끼지 않아 나타나고 사라질 때 글이 밀리지 않는다.
// - 달력 보기 · 기간이 하나뿐일 때(#calJump 없음) · 다른 탭에서는 보이지 않는다. 커넥터는 부르지 않는다.
// index.html 에서 calendar.js · ui.js 다음에 둔다.

// 기간 첫 날 목록(firsts, 오름차순 "yyyy-mm-dd")에서 날짜 d 가 든 기간의 첫 날 — d 보다 늦지 않은 마지막 첫 날. 어느 기간보다도 앞이면 ""
function calStickGroupOf(firsts, d) {
  if (!Array.isArray(firsts) || typeof d !== "string" || !d) return "";
  let hit = "";
  firsts.forEach(f => { if (typeof f === "string" && f && f <= d && f > hit) hit = f; });
  return hit;
}
// 지금 보는 기간 고르기: heads = 화면의 날짜 머리 [{d, top}](top = 화면 위에서 잰 윗변), line = 기준 높이(따라오는 줄 조금 아래),
// atEnd = 페이지 끝까지 내렸는지. 윗변이 기준선을 지나간 날짜 머리 가운데 가장 아래 것의 기간. 아직 없으면 "". 페이지 끝이면 마지막 날짜 머리의 기간.
function calStickCur(firsts, heads, line, atEnd) {
  const ok = (Array.isArray(heads) ? heads : []).filter(h => h && typeof h.d === "string" && typeof h.top === "number" && isFinite(h.top)).sort((a, b) => a.top - b.top);
  if (!ok.length) return "";
  const past = ok.filter(h => h.top <= line);
  if (!past.length) return "";
  return calStickGroupOf(firsts, (atEnd ? ok[ok.length - 1] : past[past.length - 1]).d);
}
// 줄을 보일지: 위쪽 단추 묶음의 아랫변(jumpBottom)이 화면 위로 넘어갔고, 목록의 아랫변(bodyBottom)이 아직 줄 아래에 남아 있을 때만
function calStickShow(jumpBottom, bodyBottom, barH) {
  if (typeof jumpBottom !== "number" || !isFinite(jumpBottom) || typeof bodyBottom !== "number" || !isFinite(bodyBottom)) return false;
  return jumpBottom < 0 && bodyBottom > (Number(barH) || 0) + 40;
}
// 방금 누른 단추를 계속 표시할지: 자리를 맞추는 동안(until 까지)은 그대로, 그 뒤 사람이 4px 넘게 스크롤하면 그만둔다
// pick = {key, until, y(맞춘 뒤의 자리, 아직이면 null)} → 계속이면 pick, 아니면 null
function calStickKeep(pick, y, now) {
  if (!pick) return null;
  if (now < pick.until) return pick;
  if (pick.y == null) return { key: pick.key, until: pick.until, y };
  return Math.abs(y - pick.y) > 4 ? null : pick;
}
if (typeof module !== "undefined") module.exports = { calStickGroupOf, calStickCur, calStickShow, calStickKeep };

if (typeof document !== "undefined") (function () {
  const view = document.getElementById("view-calendar"), body = document.getElementById("calBody"); if (!view || !body) return;
  const st = document.createElement("style"); st.id = "calStickStyle";
  st.textContent = "#calStick{position:fixed;top:0;left:0;z-index:30;box-sizing:border-box;display:flex;gap:6px;overflow-x:auto;scrollbar-width:none;padding:8px 0;background:var(--bg);border-bottom:1px solid var(--line)}#calStick[hidden]{display:none}#calStick::-webkit-scrollbar{display:none}"
    + "#calStick button{flex:0 0 auto;min-height:40px;padding:6px 11px;border-radius:999px;border:1px solid var(--line);font-size:13px;white-space:nowrap}#calStick button:active{background:var(--line)}#calStick button small{font-size:11.5px;color:var(--ma5);margin-left:4px}"
    + "#calStick button[aria-current]{background:var(--ink);color:var(--bg);border-color:var(--ink);font-weight:600}#calStick button[aria-current] small{color:inherit}"
    + "html body #calBody .calday{scroll-margin-top:68px}";   // 따라오는 줄(57px) 아래에 날짜 머리가 보이게 — calendar.js 의 12px 를 덮는다
  document.head.appendChild(st);
  const bar = document.createElement("nav"); bar.id = "calStick"; bar.setAttribute("aria-label", "일정 기간 바로가기(따라오는 줄)"); bar.hidden = true;
  document.body.appendChild(bar);
  let sig = "", firsts = [], pick = null, shown = null, raf = 0, timer = 0;
  // #calJump 의 단추를 그대로 비춘다. 바뀐 것이 없으면 다시 만들지 않는다
  function sync() {
    const src = [...body.querySelectorAll("#calJump button[data-caljump]")];
    const now = src.map(b => b.dataset.caljump + "|" + b.textContent).join("\n");
    if (now === sig) return src.length;
    sig = now; firsts = src.map(b => b.dataset.caljump); shown = null;
    while (bar.firstChild) bar.removeChild(bar.firstChild);
    src.forEach(b => {
      const n = document.createElement("button"), sm = b.querySelector("small"); n.type = "button"; n.dataset.calstick = b.dataset.caljump;
      n.appendChild(document.createTextNode([...b.childNodes].filter(c => c.nodeType === 3).map(c => c.textContent).join("")));
      if (sm) { const s = document.createElement("small"); s.textContent = sm.textContent; n.appendChild(s); }
      const al = b.getAttribute("aria-label"); if (al) n.setAttribute("aria-label", al);
      bar.appendChild(n);
    });
    return src.length;
  }
  function spy() {
    const n = view.hidden ? 0 : sync(), jump = n >= 2 ? body.querySelector("#calJump") : null;
    let on = false;
    if (jump) { const vr = view.getBoundingClientRect();
      on = calStickShow(jump.getBoundingClientRect().bottom, body.getBoundingClientRect().bottom, bar.offsetHeight || 57);
      if (on) { bar.style.left = Math.round(vr.left) + "px"; bar.style.width = Math.round(vr.width) + "px"; } }
    if (bar.hidden === on) bar.hidden = !on;
    if (!on) { pick = null; return; }
    pick = calStickKeep(pick, scrollY, Date.now());
    const heads = [...body.querySelectorAll(".calday[data-caldayh]")].map(h => ({ d: h.dataset.caldayh, top: h.getBoundingClientRect().top }));
    const end = scrollY >= document.documentElement.scrollHeight - innerHeight - 2;
    const cur = pick ? pick.key : calStickCur(firsts, heads, bar.getBoundingClientRect().bottom + 40, end);
    if (cur === shown) return; shown = cur;
    [...bar.children].forEach(b => { if (b.dataset.calstick !== cur) { b.removeAttribute("aria-current"); return; }
      b.setAttribute("aria-current", "true"); bar.scrollLeft = b.offsetLeft - (bar.clientWidth - b.offsetWidth) / 2; });
  }
  const ask = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; try { spy(); } catch (e) { bar.hidden = true; /* 줄만 못 띄움. 일정 목록은 그대로 */ } }); };
  bar.addEventListener("click", e => {
    const b = e.target.closest("button[data-calstick]"); if (!b) return;
    const src = [...body.querySelectorAll("#calJump button[data-caljump]")].find(x => x.dataset.caljump === b.dataset.calstick); if (!src) return;
    pick = { key: b.dataset.calstick, until: Date.now() + 2300, y: null }; shown = null;
    src.click(); ask(); clearTimeout(timer); timer = setTimeout(ask, 2400);
  });
  addEventListener("scroll", ask, { passive: true }); addEventListener("resize", ask);
  // 탭 전환(hidden) · 거르기 · 목록/달력 바꿈으로 목록이 다시 그려지는 것을 알아챈다
  new MutationObserver(ask).observe(view, { attributes: true, attributeFilter: ["hidden"] });
  new MutationObserver(ask).observe(body, { childList: true });
  ask();
})();
