// xfold.js — 휴대폰 시장 탐색 탭에서 거르기 칸(섹터 · 종류 · 주가 · 거래대금 · 거래량 · 하루 움직임 크기 · 시가총액 · 등락 흐름)을 "조건 고르기" 한 줄로 접고, 걸린 조건을 하나씩 끄는 단추로 보이기 (2026-12-26 개발 작업, 로드맵 J).
// 거르기 칸이 1,000px 쯤이라 첫 종목을 보려면 화면을 두 번 가까이 내려야 했고, 조건을 고른 뒤 결과를 보려면 또 내려야 했다. 찾기 칸 바로 아래에 단추 한 줄만 두고, 누르면 예전 칸이 그대로 나온다.
// 거르는 셈은 바꾸지 않는다: 상태는 explore.js 의 X, 조건 이름은 xsaved.js 의 xsvPack · xsvWords 를 그대로 쓴다. 접혀 있어도 걸린 조건과 등락 흐름의 주의 글(#xFlowWhy)은 보인다.
// 폭 820px 미만에서만 쓴다. 처음에는 접힘, 고른 것은 이 기기에 기억("explore-cond-fold" = "1" 접힘 | "0" 펼침). 이 파일을 빼거나 셈이 실패하면 예전 모습으로 돌아간다. 커넥터는 부르지 않는다.
// 회사 이름 · 산업 이름이 "…"로 잘리던 것도 줄을 바꿔 끝까지 보인다(관심종목 · 시장 탐색 목록, 모든 폭).
// explore.js · xsaved.js 다음에 불러온다. xfdKeys 는 node 로 테스트할 수 있다.
const XFD_KEY = "explore-cond-fold";
// 걸린 조건(xsvPack 의 결과) → 하나씩 끌 수 있는 조건 이름. 찾는 글자(찾기 칸에 보임) · 정렬(정렬 칸에 보임) · 테마(따로 줄이 있음)는 뺀다
function xfdKeys(c) { return ["sector", "ind", "idx", "band", "price", "dv", "vr", "amv", "flow"].filter(k => c && c[k]); }
if (typeof module !== "undefined") module.exports = { xfdKeys };

if (typeof document !== "undefined") (function () {
  const $id = i => document.getElementById(i), form = $id("xForm"), view = $id("xListView"), scope = $id("xScope"), root = document.documentElement;
  if (!form || !view || !scope || typeof X === "undefined" || typeof xsvPaint !== "function" || typeof xsvPack !== "function") return;
  let open = false; const read = () => { try { open = localStorage.getItem(XFD_KEY) === "0"; } catch (e) { open = false; } }; read();
  const css = document.createElement("style"), S = "html.xfdon.xfdshut #xListView ";
  css.textContent = "#xfdBar,#xfdScope{display:none}"
    + "html #xList .wname small,html #watchList .wname small{white-space:normal;overflow:visible;overflow-wrap:anywhere}"
    + "@media (max-width:819.98px){html.xfdon #xfdBar{display:flex;flex-wrap:wrap;align-items:center;gap:8px}"
    + S + ".xsec," + S + ".xlabel," + S + "#xBand," + S + "#xFlowHead," + S + "#xFlow,html.xfdon.xfdshut:not(.xfdflow) #xFlowBox{display:none}"
    + "html.xfdon.xfdlist #xScope{display:none}html.xfdon:not(.xfdshut) #xfdScope{display:block;margin:0;font-size:12.5px;line-height:1.55;color:var(--soft);overflow-wrap:anywhere}"
    + "#xfdBar label{display:flex;align-items:center;gap:8px;flex:1 1 190px;min-width:0;justify-content:flex-end;font-size:13px;color:var(--soft);white-space:nowrap}"
    + "#xfdBar select{font:inherit;font-size:14px;color:var(--ink);background:var(--panel);border:1px solid var(--line);border-radius:10px;padding:8px 10px;min-height:40px;min-width:0;flex:0 1 auto;max-width:100%}#xfdBar select:focus-visible{outline:2px solid var(--ma20);outline-offset:1px}"
    + "#xfdBar button{min-height:40px;max-width:100%;text-align:left;overflow-wrap:anywhere}#xfdBar .xfdx{color:var(--ink)}#xfdBar .xfdx i{font-style:normal;color:var(--soft);margin-left:6px}}";
  document.head.appendChild(css);
  const mk = (tag, id, cls, text) => { const e = document.createElement(tag); if (id) e.id = id; if (cls) e.className = cls; if (text != null) e.textContent = text; if (tag === "button") e.type = "button"; return e; };
  const bar = mk("div", "xfdBar"), btn = mk("button", "xfdBtn", "wbtn"), copy = mk("p", "xfdScope"); bar.appendChild(btn); form.after(bar, copy);
  // 휴대폰에서는 "정렬" 칸을 "조건 고르기" 옆으로 옮겨 한 줄로 쓴다. 820px 이상이거나 이 파일의 셈이 실패하면 제자리(#xCount 옆)로 돌려놓는다 (2026-12-26)
  const sort = $id("xSort") && $id("xSort").closest("label"), home = sort && sort.parentElement, narrow = matchMedia("(max-width:819.98px)");
  const seat = on => { if (!sort) return; const to = on ? bar : home; if (sort.parentElement === to) return; if (on) btn.after(sort); else home.appendChild(sort); };
  let key = "";
  function paint() {
    const c = xsvPack(X) || {}, ks = xfdKeys(c), word = k => xsvWords({ [k]: c[k] }, X.data && X.data.sectors, X.data && X.data.indexes).join(" · ");
    const chips = ks.map(k => [k, word(k)]), k = JSON.stringify([open, chips, scope.textContent]);
    root.classList.add("xfdon"); root.classList.toggle("xfdshut", !open); root.classList.toggle("xfdflow", !!c.flow); root.classList.toggle("xfdlist", X.mode === "list"); seat(narrow.matches);
    if (k === key) return; key = k;
    btn.textContent = "조건 고르기" + (ks.length ? " " + ks.length : "") + (open ? " ▴" : " ▾"); btn.setAttribute("aria-expanded", String(open));
    btn.setAttribute("aria-label", "조건 고르기" + (ks.length ? ", 걸린 조건 " + ks.length + "개" : "") + (open ? " — 접기" : " — 펼치기"));
    copy.textContent = scope.textContent;
    bar.querySelectorAll(".xfdx").forEach(e => e.remove());
    chips.forEach(([id, t]) => { const b = mk("button", "", "wbtn xfdx", t), i = mk("i", "", "", "✕"); i.setAttribute("aria-hidden", "true"); b.dataset.xfd = id; b.setAttribute("aria-label", t + " 조건 끄기"); b.appendChild(i); bar.appendChild(b); });
  }
  const safe = () => { try { paint(); } catch (e) { root.classList.remove("xfdon"); seat(false); } };   // 예상 밖이면 예전 거르기 칸으로
  const prev = xsvPaint; xsvPaint = () => { try { prev(); } finally { safe(); } };   // 목록을 그릴 때마다(explore.js)
  if (typeof exploreMode === "function") { const em = exploreMode; exploreMode = m => { em(m); safe(); }; }   // 섹터 비교 · 기업 정보로 바뀔 때 안내 글을 되돌린다
  btn.addEventListener("click", () => { open = !open; try { localStorage.setItem(XFD_KEY, open ? "0" : "1"); } catch (e) { /* 이번에만 */ } safe(); });
  bar.addEventListener("click", e => {
    const b = e.target.closest("button[data-xfd]"); if (!b) return; const k = b.dataset.xfd;
    X[k] = XSV_BASE[k]; if (k === "sector") X.ind = "all"; X.shown = EXPLORE_PAGE; X.msg = "";
    fillSectorPick(); fillSnapPick(); paintExplore(); btn.focus({ preventScroll: true });
  });
  // "찾기"(quickfind.js)로 접힌 칸에 갈 때 — 기억하지 않고 이번에만 펼친다
  window.xfdReveal = () => { if (!open) { open = true; safe(); } };
  narrow.addEventListener("change", safe);
  addEventListener("storage", e => { if (e.key === XFD_KEY || e.key === null) { read(); safe(); } });
  safe();
})();
