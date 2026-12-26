// watchjump.js — 관심종목 탭 바로가기 줄 (2026-12-22 개발 작업, 로드맵 J).
// 관심종목 탭 위쪽에 보유 카드가 6개까지 쌓여 정작 종목 목록이 한참 아래로 밀렸다. 화면 위에 따라오는 버튼 줄을 두어, 누르면 그 카드(또는 목록)로 가고 접힌 카드는 펼친다.
// 바로가기로 펼친 것은 기억하지 않는다(저장된 접힘·펼침 값을 되돌려 둠) — 다시 열면 사용자가 정해 둔 모습 그대로.
// 숨은 카드(보유를 안 적었거나 해당 없음)의 버튼은 숨긴다. 값을 계산하거나 바꾸지 않고 커넥터·db 도 부르지 않는다.
// 줄(nav#watchJump)은 cmpjump.js 와 같이 #view-watch 바로 앞에 둔다. ui.js(uiJumpCur·uiJumpAim)·cmpjump.js(cmpJumpKeep) 다음에 불러온다.
// 관심종목 탭에 새 카드를 더하면 WATCH_JUMPS 에 화면 순서대로 [이름, id, 접힘 저장 이름("" 이면 접히지 않는 칸)] 을 넣는다.
const WATCH_JUMPS = [["모아보기", "wsum", "watch-sum-open"], ["내 보유", "hsm", "watch-hold-open"], ["1년", "hrk", "watch-risk-open"], ["손익 달력", "hcal", "watch-holdcal-open"], ["바뀐다면", "hwi", "watch-what-open"], ["실적", "hern", "watch-earn-open"], ["경제 발표", "hecn", "watch-econ-open"], ["배당", "hdvd", "watch-div-open"], ["세금", "htx", "watch-tax-open"], ["일부 팔기", "hsell", "watch-sell-open"], ["산 기록", "hblog", "watch-buylog-open"], ["같은 돈이면", "hbvs", "watch-buybench-open"], ["판 기록", "hslog", "watch-soldlog-open"], ["모두 합치면", "htsm", "watch-symsum-open"], ["마지막 날", "hstl", "watch-settle-open"], ["속 보기", "hmx", "watch-mix-open"], ["목표", "hgo", "watch-goal-open"], ["추가", "watchForm", ""], ["목록", "wfBar", ""], ["백업", "bakBox", "watch-bak-open"]];
// 지금 보이는 칸 이름만 고른다. seen(id) → 보이는지
function wjpShown(list, seen) { return list.filter(x => seen(x[1])).map(x => x[0]); }
if (typeof module !== "undefined") module.exports = { WATCH_JUMPS, wjpShown };

if (typeof document !== "undefined" && typeof onShow !== "undefined") (function () {
  const view = document.getElementById("view-watch"); if (!view || typeof uiJumpCur !== "function" || typeof uiJumpAim !== "function" || typeof cmpJumpKeep !== "function") return;
  const st = document.createElement("style"), B = "#watchJump";
  st.textContent = B + "{position:sticky;top:0;z-index:30;display:flex;gap:6px;overflow-x:auto;scrollbar-width:none;padding:8px 0;margin:-8px 0;background:var(--bg)}" + B + "[hidden]{display:none}" + B + "::-webkit-scrollbar{display:none}"
    + B + " button{flex:0 0 auto;min-height:40px;padding:6px 11px;border-radius:999px;border:1px solid var(--line);font-size:13px}" + B + " button[hidden]{display:none}" + B + " button:active{background:var(--line)}"
    + B + " button[aria-current]{background:var(--ink);color:var(--bg);border-color:var(--ink);font-weight:600}"
    + WATCH_JUMPS.map(x => "#" + x[1]).join(",") + "{scroll-margin-top:64px}";   // 차트 탭 "내 보유 한눈에 보기"로 올 때 카드 머리가 이 줄에 가리지 않게
  document.head.appendChild(st);
  const bar = document.createElement("nav"); bar.id = "watchJump"; bar.setAttribute("aria-label", "관심종목 탭 바로가기"); bar.hidden = true;
  const at = id => { const x = document.getElementById(id); return x && x.offsetHeight ? x : null; };
  let pick = null, shown = "", raf = 0, run = 0;
  WATCH_JUMPS.forEach(([name, id, key]) => {
    const b = document.createElement("button"); b.type = "button"; b.textContent = name; b.dataset.wjump = name;
    b.addEventListener("click", () => { pick = { name, until: Date.now() + 2300, y: null }; unfold(id, key); go(id); spy(); });
    bar.appendChild(b);
  });
  view.before(bar);
  // 접혀 있으면 그 카드의 머리 버튼을 대신 누른다. 카드가 적어 두는 기억은 누르기 전 값으로 되돌린다
  function unfold(id, key) {
    const box = at(id), h = key && box ? box.querySelector("button[aria-expanded]") : null; if (!h || h.getAttribute("aria-expanded") !== "false") return;
    let old = null, ok = false; try { old = localStorage.getItem(key); ok = true; } catch (e) { /* 저장소를 못 쓰면 되돌릴 것도 없다 */ }
    h.click();
    if (ok) { try { if (old == null) localStorage.removeItem(key); else localStorage.setItem(key, old); } catch (e) { /* 기억만 남음 */ } }
  }
  // 카드가 늦게 그려져 높이가 바뀌어도 2초 동안 자리를 맞춘다. 사람이 손을 대면 바로 그만둔다
  function go(id) {
    const me = ++run, t0 = Date.now(), ev = ["wheel", "touchstart", "keydown", "pointerdown"]; let okAt = 0;
    const quit = () => { if (run === me) { run++; pick = null; ask(); } };   // 사람이 움직였으면 누른 버튼 대신 지금 보는 칸을 표시한다
    const end = () => { ev.forEach(n => removeEventListener(n, quit)); if (run === me && pick) pick.until = 0; ask(); };
    ev.forEach(n => addEventListener(n, quit, { passive: true }));
    const step = () => {
      const x = at(id); if (run !== me || view.hidden || !x || Date.now() - t0 > 2000) return end();
      const a = uiJumpAim(x.getBoundingClientRect().top - bar.offsetHeight - 6, scrollY, document.documentElement.scrollHeight - innerHeight, false);
      if (a.act === "fix") { scrollTo({ top: a.to, behavior: "auto" }); okAt = 0; } else if (!okAt) okAt = Date.now(); else if (Date.now() - okAt > 500) return end();
      requestAnimationFrame(step);
    };
    step();
  }
  function spy() {
    if (bar.hidden !== view.hidden) bar.hidden = view.hidden;
    if (view.hidden) { pick = null; return; }
    const on = wjpShown(WATCH_JUMPS, at), list = [];
    WATCH_JUMPS.forEach(([name, id], i) => { const b = bar.children[i], v = on.includes(name); if (b.hidden === v) b.hidden = !v; if (v) list.push({ name, top: at(id).getBoundingClientRect().top }); });
    pick = cmpJumpKeep(pick, scrollY, Date.now());
    const cur = pick ? pick.name : uiJumpCur(list, bar.getBoundingClientRect().bottom + 40, scrollY >= document.documentElement.scrollHeight - innerHeight - 2);
    if (cur === shown) return; shown = cur;
    [...bar.children].forEach(b => { if (b.dataset.wjump !== cur) { b.removeAttribute("aria-current"); return; }
      b.setAttribute("aria-current", "true"); bar.scrollLeft = b.offsetLeft - bar.offsetLeft - (bar.clientWidth - b.offsetWidth) / 2; });
    if (!cur) bar.scrollLeft = 0;
  }
  function ask() { if (!raf) raf = requestAnimationFrame(() => { raf = 0; try { spy(); } catch (e) { /* 표시만 못 함. 목록은 그대로 */ } }); }
  addEventListener("scroll", ask, { passive: true }); addEventListener("resize", ask);
  // 탭 전환과 카드가 나타나고 사라지는 것(hidden)을 알아챈다
  new MutationObserver(ask).observe(view, { attributes: true, attributeFilter: ["hidden"], childList: true, subtree: true });
  ask();
})();
