// symback.js — 차트 탭에서 보던 칸 그대로 종목만 바꾸기 (2026-12-23 개발 작업).
// 차트 탭은 길어서(휴대폰 9천 px 안팎) 아래쪽 칸을 보다가 다른 종목의 같은 칸을 보려면 맨 위 종목 줄까지 올라갔다 다시 내려와야 했다.
// 맨 위 종목 줄이 화면 밖으로 나가면 왼쪽 아래에 "MU ▾"(종목 고르기)와 "← NVDA"(바로 앞에 보던 종목) 버튼을 띄운다.
// 고르면 종목만 바뀌고 보던 칸이 화면의 같은 높이에 남는다. "←" 는 두 종목을 번갈아 볼 때 계속 누를 수 있다.
// - 종목을 바꾸는 길은 맨 위 종목 줄과 같다(#종목 주소 → app.js route). 종목 목록·순서도 stripOrder 를 그대로 쓴다. 새 계산 없음.
// - 그 종목에 없는 칸(예: 레버리지 칸)을 보고 있었으면 그다음 칸에 맞춘다. 기억은 화면이 열려 있는 동안만(저장하지 않음). 커넥터를 부르지 않는다.
// index.html 에서 tabback.js 다음에 둔다(왼쪽 아래에 "← 비교 탭" 버튼이 있으면 그 위에 놓는다).

// 바로 앞 종목: old → now 로 바뀌었을 때. 처음 고르기(old 없음)·같은 종목·목록에 없는 종목이면 그대로 둔다
function symbPrev(prev, old, now, has) { return old && old !== now && has(old) ? old : prev && prev !== now && has(prev) ? prev : ""; }
// 보던 칸 고르기: cards = [{id, top, bottom}](화면 순서), line = 위에 붙은 줄의 아랫변, h = 화면 높이. → 화면에 가장 넓게 보이는 칸의 자리(같으면 앞의 것), 없으면 -1
function symbAnchor(cards, line, h) {
  let best = -1, most = 0;
  cards.forEach((c, i) => { const v = Math.min(c.bottom, h) - Math.max(c.top, line); if (v > most + 1) { most = v; best = i; } });
  return best;
}
// 바꾼 뒤 맞출 칸: 보던 칸이 있으면 {id, top: 그때 윗변}, 없으면 그 뒤 첫 칸을 줄 바로 아래에(뒤에 없으면 앞 칸), 하나도 없으면 null
function symbTarget(ids, i, top, line, shown) {
  if (shown(ids[i])) return { id: ids[i], top, same: true };
  for (let k = i + 1; k < ids.length; k++) if (shown(ids[k])) return { id: ids[k], top: line + 8, same: false };
  for (let k = i - 1; k >= 0; k--) if (shown(ids[k])) return { id: ids[k], top: line + 8, same: false };
  return null;
}
if (typeof module !== "undefined") module.exports = { symbPrev, symbAnchor, symbTarget };

if (typeof document !== "undefined" && typeof stripOrder === "function") (function () {
  const view = document.getElementById("view-chart"), strip = document.getElementById("list"); if (!view || !strip) return;
  const st = document.createElement("style"); st.id = "symBackStyle";
  st.textContent = "#symBack{position:fixed;left:16px;bottom:calc(16px + env(safe-area-inset-bottom,0px));z-index:41;display:flex;gap:6px}#symBack[hidden],#symBackList[hidden]{display:none}"
    + "#symBack>button{min-height:44px;padding:0 13px;border-radius:999px;border:1px solid var(--soft);background:var(--panel);color:var(--ink);font-size:13px;font-weight:600;white-space:nowrap;box-shadow:0 4px 14px rgba(0,0,0,.45);cursor:pointer}#symBack>button[hidden]{display:none}"
    + "#symBack button:active{background:var(--line)}#symBack button:focus-visible{outline:2px solid var(--ma20);outline-offset:2px}"
    + "#symBackList{position:absolute;left:0;bottom:52px;width:min(340px,calc(100vw - 32px));max-height:55vh;overflow-y:auto;box-sizing:border-box;padding:12px;border-radius:14px;border:1px solid var(--soft);background:var(--panel);box-shadow:0 8px 28px rgba(0,0,0,.55)}"
    + "#symBackList p{margin:0 0 8px;font-size:12px;line-height:1.5;color:var(--soft)}#symBackList div{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}"
    + "#symBackList button{min-height:48px;padding:4px 6px;border-radius:10px;border:1px solid var(--line);background:none;color:var(--ink);font-size:14px;font-weight:600;cursor:pointer}#symBackList button small{display:block;font-size:12px;font-weight:400}"
    + "#symBackList button[aria-current]{border-color:var(--ink)}";
  document.head.appendChild(st);
  const el = (tag, id, par) => { const n = document.createElement(tag); if (id) n.id = id; if (tag === "button") n.type = "button"; if (par) par.appendChild(n); return n; };
  const box = el("div", "symBack", document.body), pick = el("button", "symBackPick", box), back = el("button", "symBackGo", box), list = el("div", "symBackList", box);
  box.hidden = back.hidden = list.hidden = true; pick.setAttribute("aria-expanded", "false"); pick.setAttribute("aria-controls", "symBackList");
  list.setAttribute("role", "group"); list.setAttribute("aria-label", "보던 칸 그대로 볼 종목 고르기");
  let cur = "", prev = "", run = 0;
  const has = s => typeof books !== "undefined" && !!books[s];

  const lineNow = () => { const b = document.getElementById("uiJump"); if (!b) return 0; const r = b.getBoundingClientRect(); return r.height && r.top <= 1 ? Math.max(0, r.bottom) : 0; };
  const seen = id => { const n = document.getElementById(id); return !!n && n.getClientRects().length > 0; };
  function cardsNow() { return [...view.children].filter(n => n.id && !/^uiJump/.test(n.id) && n.getClientRects().length && getComputedStyle(n).position !== "fixed").map(n => { const r = n.getBoundingClientRect(); return { id: n.id, top: r.top, bottom: r.bottom }; }); }

  function shut() { list.hidden = true; pick.setAttribute("aria-expanded", "false"); }
  function fill() {
    list.replaceChildren(); const note = el("p", "", list), grid = el("div", "", list); let last = "";
    stripOrder().forEach(s => {
      const r = books[s].rows, a = r[r.length - 1], p = (a.c / r[r.length - 2].c - 1) * 100, b = el("button", "", grid), q = el("small");
      if (a.d > last) last = a.d;
      b.dataset.symb = s; b.append(s, q); q.textContent = signed(p); q.className = "num " + (p < 0 ? "down" : "up"); if (s === state.sym) b.setAttribute("aria-current", "true");
    });
    note.textContent = "고르면 보던 칸 그대로 종목만 바뀝니다. 등락률은 저장된 종가의 전일 대비" + (last ? "(" + day(last) + ")" : "") + "이며 실시간이 아닙니다.";
  }
  function paint() {
    const ae = document.activeElement, typing = !!ae && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName);
    const on = currentTab === "chart" && !!state.sym && !typing && strip.getBoundingClientRect().bottom < 0;
    if (box.hidden === on) box.hidden = !on; if (!on) { shut(); return; }
    const t = state.sym + " ▾", g = prev ? "← " + prev : "";
    if (pick.textContent !== t) { pick.textContent = t; pick.setAttribute("aria-label", "지금 " + state.sym + " — 보던 칸 그대로 다른 종목 고르기"); }
    if (back.textContent !== g) { back.textContent = g; back.setAttribute("aria-label", "바로 앞에 보던 " + prev + " 로, 보던 칸 그대로"); }
    back.hidden = !prev;
    // 아래 버튼들과 겹치면 한 줄씩 위로: 왼쪽 "← 비교 탭"(tabback.js), 오른쪽 "찾기"·"▲ 탭 목록"
    const right = back.hidden ? pick.getBoundingClientRect().right : back.getBoundingClientRect().right; let up = 16;
    ["qfFloat", "uiTop", "tabBack"].forEach(id => { const o = document.getElementById(id); if (!o || o.hidden) return; const q = o.getBoundingClientRect(); if (q.width && q.left < right + 8) up = Math.max(up, innerHeight - q.top + 8); });
    const css = up === 16 ? "" : Math.round(up) + "px"; if (box.style.bottom !== css) box.style.bottom = css;
  }
  let raf = 0; const ask = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; paint(); }); };

  // 종목을 바꾸고, 다시 그리는 동안(칸 높이가 달라짐) 보던 칸을 같은 높이에 붙잡는다. 사람이 만지면 바로 멈춘다
  function go(sym) {
    if (!has(sym) || sym === state.sym) { shut(); return; }
    const line = lineNow(), cards = cardsNow(), ids = cards.map(c => c.id), i = symbAnchor(cards, line, innerHeight), top = cards[i] ? cards[i].top : 0;
    shut(); if (location.hash.slice(1) === sym) route(); else location.hash = sym;
    const me = ++run, t0 = Date.now(), ev = ["wheel", "touchstart", "keydown", "pointerdown"]; let calm = 0;   // calm = 자리가 그대로인 채 지난 걸음 수(시간으로 세면 무거운 계산이 화면을 멈춘 사이 끝나 버린다)
    const quit = () => { if (run === me) run++; }; ev.forEach(n => addEventListener(n, quit, { passive: true, once: true }));
    const step = () => {
      if (run !== me || currentTab !== "chart" || Date.now() - t0 > 6000 || calm > 35) { ev.forEach(n => removeEventListener(n, quit)); return; }
      if (state.sym === sym && i >= 0) {
        calm++;
        const t = symbTarget(ids, i, top, line, seen);
        if (t) { const y = scrollY, d = document.getElementById(t.id).getBoundingClientRect().top - t.top; if (Math.abs(d) > 2) { scrollTo({ top: y + d, behavior: "instant" }); if (Math.abs(scrollY - y) > 1) calm = 0; } }
      }
      setTimeout(step, 40);
    };
    step();
  }
  pick.addEventListener("click", () => { if (list.hidden) { fill(); list.hidden = false; pick.setAttribute("aria-expanded", "true"); } else shut(); });
  back.addEventListener("click", () => go(prev));
  list.addEventListener("click", e => { const b = e.target.closest("button[data-symb]"); if (b) { go(b.dataset.symb); pick.focus({ preventScroll: true }); } });
  document.addEventListener("click", e => { if (!list.hidden && !box.contains(e.target)) shut(); });
  document.addEventListener("keydown", e => { if (e.key === "Escape" && !list.hidden) { shut(); pick.focus({ preventScroll: true }); } });

  // 종목이 바뀐 것은 맨 위 종목 줄이 다시 그려질 때 안다. 화면이 스스로 고른 첫 종목(stripPicked 전)은 "앞 종목"으로 치지 않는다
  let picked = false;
  new MutationObserver(() => {
    const now = state.sym; if (now && now !== cur) { prev = symbPrev(prev, picked || stripPicked ? cur : "", now, has); cur = now; picked = stripPicked; }
    ask();
  }).observe(strip, { childList: true });
  const mo = new MutationObserver(ask); mo.observe(document.getElementById("tabs"), { attributes: true, subtree: true, attributeFilter: ["aria-selected"] });
  const tb = document.getElementById("tabBack"); if (tb) mo.observe(tb, { attributes: true, attributeFilter: ["hidden", "class"] });
  addEventListener("scroll", ask, { passive: true }); addEventListener("resize", ask);
  document.addEventListener("focusin", ask); document.addEventListener("focusout", () => setTimeout(ask, 60));
})();
