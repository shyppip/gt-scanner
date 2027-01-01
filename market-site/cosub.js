// cosub.js — 휴대폰 · 좁은 화면(1100px 미만)에서 기업 · ETF 정보(시장 탐색 "종목 정보", #xCoView)의 작은 칸(h3)을 접고 펴기 (2027-01-01 10:10 개발 작업, 후보 9 · 로드맵 J).
// 까닭: 2027-01-01 10:10 헤드리스(폭 390px)로 재 보니 NVDA 화면이 10,198px, 그중 "재무" 칸이 약 4,500px(아래 작은 칸 6개만 약 3,500px)라
//       "이 종목을 담은 ETF" · "같은 산업 종목"까지 가려면 오래 내려야 했다. SPY 도 10,860px(작은 칸 13개).
// 하는 일: h3 머리글과 그 뒤 요소(다음 h2 · h3 앞까지 = 한 덩어리)를 한 묶음으로 보고, 머리글을 누르면 내용을 숨기거나 보인다.
//   처음 모습: 아래 CSUB_OPEN 에 있는 칸(ETF 의 "비중 큰 보유 항목" · "섹터 비중" · "나라 비중" · "최근 분배금(배당)" — 기본 자료)만 펼치고
//   나머지 작은 칸(재무 아래 분석 6칸, 같은 산업 아래 견줌 5칸, ETF 의 견줌 · 분석 칸)은 접어 둔다. 큰 칸(h2)은 접지 않는다.
//   사람이 한 번 펴거나 접은 칸은 그 제목(작은 글 뺀 머리글)으로 기억한다(localStorage "cosub.v1", 못 쓰면 이 화면에 있는 동안만).
//   각 큰 칸(h2) 안에 접힌 작은 칸이 있으면 그 큰 칸의 첫 작은 칸 바로 앞에 "접힌 칸 N개 · 모두 펼치기 / 모두 접기" 한 줄을 둔다.
// 바꾸는 것: head 의 style 한 장(#csubStyle), h3 의 class "csubHead" · role · tabindex · aria-expanded, 숨길 요소의 class "csubHid", 안내 줄 p.csubBar 뿐이다.
//   요소를 옮기거나 지우지 않는다(cojump.js · coexport.js · etfexport.js · company.js 의 단추 · 정렬은 그대로 돈다). 칸 내용 · 계산 · 자료는 그대로다.
//   폭 1100px 이상(cowide.js 가 두 단으로 나누는 화면)에서는 아무것도 접지 않고 붙인 class 를 모두 뗀다.
//   company.js 가 다시 그리면(innerHTML) MutationObserver 가 알아채 기억한 상태대로 다시 붙인다. 머리글 안 단추 · 링크(예: "?")를 누르면 접히지 않는다.
// 커넥터 · db 는 쓰지 않는다. index.html 에서 etfexport.js 다음에 둔다. csubTitle · csubBlocks · csubIsOpen · csubParse 는 node 로 테스트할 수 있다.
const CSUB_MAX_W = 1100, CSUB_KEY = "cosub.v1";
const CSUB_OPEN = ["비중 큰 보유 항목", "섹터 비중", "나라 비중", "최근 분배금(배당)"];

/* 머리글 글자(작은 글 뺀 것) → 기억용 제목: 앞뒤 빈칸 정리, 빈칸 여러 개는 하나로, "?" 같은 끝 단추 글자는 부르는 쪽에서 뺀다. */
function csubTitle(t) { return String(t == null ? "" : t).replace(/\s+/g, " ").trim(); }

/* 요소 목록 tags = ["H2","P","H3","DIV",...] (화면 순서) → [{h: h3 자리, body: [뒤 요소 자리...], group: 그 h3 가 든 큰 칸(h2) 자리 | -1}]
   덩어리는 h3 다음부터 다음 H2 · H3 앞까지. h3 가 없으면 빈 배열. */
function csubBlocks(tags) {
  const k = Array.isArray(tags) ? tags.map(t => String(t).toUpperCase()) : [], out = [];
  let cur = null, group = -1;
  for (let i = 0; i < k.length; i++) {
    if (k[i] === "H2") { group = i; cur = null; continue; }
    if (k[i] === "H3") { cur = { h: i, body: [], group }; out.push(cur); continue; }
    if (cur) cur.body.push(i);
  }
  return out;
}

/* 제목 · 기억한 상태(saved = {제목: true(펼침) | false(접힘)}) · 처음부터 펼칠 목록 → 펼칠지. 기억이 먼저, 없으면 목록에 있으면 펼침. */
function csubIsOpen(title, saved, open) {
  const s = saved && typeof saved === "object" ? saved : {}, t = csubTitle(title);
  if (Object.prototype.hasOwnProperty.call(s, t) && typeof s[t] === "boolean") return s[t];
  return (Array.isArray(open) ? open : CSUB_OPEN).indexOf(t) >= 0;
}

/* localStorage 글 → {제목: boolean} (깨진 값 · 다른 꼴이면 빈 기억) */
function csubParse(txt) {
  try {
    const o = JSON.parse(txt || "{}"), r = {};
    if (!o || typeof o !== "object" || Array.isArray(o)) return {};
    Object.keys(o).forEach(k => { if (typeof o[k] === "boolean" && k.length <= 80) r[csubTitle(k)] = o[k]; });
    return r;
  } catch (e) { return {}; }
}

(function () {
  if (typeof document === "undefined") return;
  const box = document.getElementById("xCoView"); if (!box) return;
  let saved = {};
  try { saved = csubParse(localStorage.getItem(CSUB_KEY)); } catch (e) { /* 저장소를 못 쓰면 처음 모습으로 */ }
  const save = () => { try { localStorage.setItem(CSUB_KEY, JSON.stringify(saved)); } catch (e) { /* 기억만 못 함 */ } };
  const st = document.createElement("style"); st.id = "csubStyle";
  st.textContent = "#xCoView .csubHid{display:none!important}"
    + "#xCoView h3.csubHead{position:relative;cursor:pointer;padding-right:68px;min-height:32px;-webkit-tap-highlight-color:transparent}"
    + "#xCoView h3.csubHead::after{content:\"접기\";position:absolute;right:0;top:0;font-size:12px;font-weight:400;color:var(--soft);border:1px solid var(--line);border-radius:999px;padding:4px 11px;line-height:1.4}"
    + "#xCoView h3.csubHead[aria-expanded=false]::after{content:\"펼치기\"}"
    + "#xCoView h3.csubHead:focus-visible{outline:2px solid var(--ma20);outline-offset:2px;border-radius:6px}"
    + "#xCoView p.csubBar{margin:0;font-size:12px;color:var(--soft);display:flex;align-items:center;gap:8px;flex-wrap:wrap}"
    + "#xCoView p.csubBar button{font:inherit;font-size:12px;color:var(--text);background:none;border:1px solid var(--line);border-radius:999px;padding:4px 11px;min-height:30px;cursor:pointer}";
  document.head.appendChild(st);
  const mq = window.matchMedia ? matchMedia("(min-width:" + CSUB_MAX_W + "px)") : { matches: false };
  let busy = false;
  const titleOf = h => {
    let t = "";
    h.childNodes.forEach(n => { if (n.nodeType === 3) t += n.textContent; else if (n.nodeType === 1 && !/^(SMALL|BUTTON|A|SELECT|INPUT)$/.test(n.tagName)) t += n.textContent; });
    return csubTitle(t);
  };
  function clear() {
    box.querySelectorAll(".csubHid").forEach(e => e.classList.remove("csubHid"));
    box.querySelectorAll("h3.csubHead").forEach(h => { h.classList.remove("csubHead"); h.removeAttribute("role"); h.removeAttribute("tabindex"); h.removeAttribute("aria-expanded"); });
    box.querySelectorAll("p.csubBar").forEach(p => p.remove());
  }
  function apply() {
    if (busy) return; busy = true;
    try {
      if (mq.matches || box.hidden) { clear(); return; }
      const kids = Array.from(box.children).filter(e => !(e.tagName === "P" && e.classList.contains("csubBar"))), blocks = csubBlocks(kids.map(e => e.tagName)), groups = {};
      blocks.forEach(b => {
        const h = kids[b.h], t = titleOf(h), open = csubIsOpen(t, saved);
        if (!h.classList.contains("csubHead")) { h.classList.add("csubHead"); h.setAttribute("role", "button"); h.tabIndex = 0; }
        h.dataset.csub = t; h.setAttribute("aria-expanded", open ? "true" : "false");
        b.body.forEach(i => kids[i].classList.toggle("csubHid", !open));
        const g = groups[b.group] || (groups[b.group] = { first: h, titles: [], shut: 0 });
        g.titles.push(t); if (!open) g.shut++;
      });
      const keep = new Set();
      Object.keys(groups).forEach(k => {
        const g = groups[k]; if (g.titles.length < 2) return;
        const msg = g.shut ? "아래 작은 칸 " + g.titles.length + "개 중 " + g.shut + "개 접힘 · 제목을 누르면 펼쳐집니다" : "아래 작은 칸 " + g.titles.length + "개 모두 펼침";
        const list = JSON.stringify(g.titles), all = g.shut ? "1" : "0";
        let p = g.first.previousElementSibling;
        if (!(p && p.tagName === "P" && p.classList.contains("csubBar"))) {
          p = document.createElement("p"); p.className = "csubBar";
          p.appendChild(document.createElement("span"));
          const b = document.createElement("button"); b.type = "button"; p.appendChild(b);
          g.first.parentNode.insertBefore(p, g.first);
        }
        const sp = p.firstElementChild, btn = p.lastElementChild;   // 같은 글이면 건드리지 않는다(다른 파일의 MutationObserver 와 주고받기 없게)
        if (sp.textContent !== msg) sp.textContent = msg;
        const bt = g.shut ? "모두 펼치기" : "모두 접기";
        if (btn.textContent !== bt) btn.textContent = bt;
        if (btn.dataset.csubAll !== all) btn.dataset.csubAll = all;
        if (btn.dataset.csubList !== list) btn.dataset.csubList = list;
        keep.add(p);
      });
      box.querySelectorAll("p.csubBar").forEach(p => { if (!keep.has(p)) p.remove(); });
    } catch (e) { try { clear(); } catch (e2) { /* 모두 펼친 모습 그대로 */ } }
    finally { busy = false; mo.takeRecords(); }
  }
  function flip(h) {
    const t = h.dataset.csub; if (!t) return;
    saved[t] = h.getAttribute("aria-expanded") !== "true"; save(); apply();
    try { h.focus({ preventScroll: true }); } catch (e) { /* 손 자리만 못 되돌림 */ }
  }
  box.addEventListener("click", e => {
    const all = e.target.closest && e.target.closest("button[data-csub-all]");
    if (all && box.contains(all)) {
      let list = []; try { list = JSON.parse(all.dataset.csubList || "[]"); } catch (x) { list = []; }
      const v = all.dataset.csubAll === "1"; list.forEach(t => { saved[csubTitle(t)] = v; }); save();
      const first = all.closest("p.csubBar"), next = first && first.nextElementSibling;
      apply();
      if (!v && next && next.getBoundingClientRect().top < 0) { try { next.scrollIntoView({ block: "start" }); } catch (x) { /* 자리만 못 옮김 */ } }
      return;
    }
    const h = e.target.closest && e.target.closest("h3.csubHead");
    if (!h || !box.contains(h)) return;
    if (e.target !== h && e.target.closest("button, a, select, input, label")) return;   // 머리글 안 "?" 같은 단추는 그 단추의 일만
    flip(h);
  });
  box.addEventListener("keydown", e => {
    if (e.key !== "Enter" && e.key !== " ") return;
    const h = e.target; if (!h || !h.classList || !h.classList.contains("csubHead")) return;
    e.preventDefault(); flip(h);
  });
  const mo = new MutationObserver(apply);
  mo.observe(box, { childList: true, attributes: true, attributeFilter: ["hidden"] });
  if (mq.addEventListener) mq.addEventListener("change", apply);
  addEventListener("storage", e => { if (e.key !== CSUB_KEY && e.key !== null) return; try { saved = csubParse(localStorage.getItem(CSUB_KEY)); } catch (x) { return; } apply(); });
  apply();
})();
if (typeof module !== "undefined" && module.exports) module.exports = { csubTitle, csubBlocks, csubIsOpen, csubParse, CSUB_OPEN, CSUB_MAX_W };
