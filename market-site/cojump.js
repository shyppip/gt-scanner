// cojump.js — 기업 · ETF 정보 화면(시장 탐색 "종목 정보") 바로가기 줄 (2027-01-01 06:10 개발 작업, 후보 9 화면 · 모바일 사용성 · 로드맵 J).
// 기업 정보 화면은 칸이 계속 늘어 휴대폰(390px)에서 NVDA 가 약 7,200px, SPY 가 그보다 길다. 차트 · 비교 · 관심종목 탭에는 바로가기 줄이 있지만
// 이 화면에는 없어 "회사 크기로 본 자리" 같은 아래 칸까지 손가락으로 한참 내려야 했다.
// 화면 위에 따라오는 버튼 줄(nav#coJump)을 #xCoView 바로 앞에 두고, 누르면 그 칸 머리로 가며 지금 보는 칸의 버튼을 흰색으로 표시한다.
// 칸 목록은 company.js 가 그린 머리글(h2.dsh 와 아래 COJ_LABELS 에 있는 h3)을 그때그때 읽어 만든다 — company.js 는 고치지 않는다.
// 칸이 다시 그려지면(innerHTML) MutationObserver 로 알아채 다시 만든다. 지금 보는 칸 고르기는 ui.js 의 uiJumpCur 를 그대로 쓴다(없으면 표시만 생략).
// 커넥터 · 저장소는 부르지 않는다. 버튼 글은 textContent 로 넣는다. index.html 에서 company.js · ui.js 다음에 둔다.
// 새 칸을 더하면 COJ_LABELS 에 "머리글 앞부분(작은 글 뺀 것)": "짧은 이름" 을 넣는다. 목록에 없는 h2 는 앞 8글자로, 목록에 없는 h3 는 넣지 않는다.
const COJ_LABELS = {
  "기본 정보": "기본", "회사 소개": "소개", "저장된 시세": "시세", "재무": "재무", "이 종목을 담은 ETF": "담은 ETF",
  "같은 산업 종목": "같은 산업", "같은 산업 회사들의 최근 등락": "산업 등락", "같은 섹터 회사들의 최근 등락": "섹터 등락",
  "섹터 안에서 어디쯤인가": "섹터 안 자리", "거래가 얼마나 활발했나": "거래", "회사 크기로 본 자리": "회사 크기",
  "같은 지수 ETF 견주기": "같은 지수", "같은 종류 ETF 들 사이에서 어디쯤인가": "종류 안 자리", "같은 종류 ETF 들과 거래 활발도 견줌": "종류 거래",
  "운용자산 크기로 본 자리": "운용자산 크기", "같은 종류 ETF": "같은 종류", "ETF 구성": "구성", "비중 큰 보유 항목": "보유 종목", "섹터 비중": "섹터 비중", "나라 비중": "나라 비중",
  "최근 분배금(배당)": "분배금"
};
const COJ_MIN = 3;   // 칸이 이만큼도 안 되면(불러오는 중 · 자료 없음) 줄을 감춘다
// heads = [{tag:"H2"|"H3", text: 작은 글 뺀 머리글}] (화면 순서) → [{i: heads 안 자리, name: 버튼 글}] — 같은 이름은 처음 것만
function cojItems(heads) {
  const out = [], seen = new Set();
  (Array.isArray(heads) ? heads : []).forEach((h, i) => {
    if (!h || typeof h.text !== "string") return;
    const t = h.text.replace(/\s+/g, " ").trim(); if (!t) return;
    let name = Object.prototype.hasOwnProperty.call(COJ_LABELS, t) ? COJ_LABELS[t] : null;
    if (name == null) { if (String(h.tag).toUpperCase() !== "H2") return; name = t.length > 8 ? t.slice(0, 8) + "…" : t; }
    if (seen.has(name)) return; seen.add(name); out.push({ i, name });
  });
  return out;
}
// 머리글 요소에서 작은 글(small) · 안의 버튼을 뺀 글만
function cojHeadText(el) {
  let t = "";
  el.childNodes.forEach(n => { if (n.nodeType === 3) t += n.nodeValue; else if (n.nodeType === 1 && !/^(SMALL|BUTTON)$/.test(n.tagName)) t += n.textContent; });
  return t.replace(/\s+/g, " ").trim();
}
if (typeof module !== "undefined") module.exports = { COJ_LABELS, COJ_MIN, cojItems };

if (typeof document !== "undefined") (function () {
  const box = document.getElementById("xCoView"); if (!box) return;
  const st = document.createElement("style");
  st.textContent = "#coJump{position:sticky;top:0;z-index:30;display:flex;gap:6px;overflow-x:auto;scrollbar-width:none;padding:8px 0;margin:0 0 4px;max-width:860px;background:var(--bg)}#coJump[hidden]{display:none}#coJump::-webkit-scrollbar{display:none}"
    + "#coJump button{flex:0 0 auto;min-height:40px;padding:6px 11px;border-radius:999px;border:1px solid var(--line);background:none;color:var(--ink);font-size:13px;cursor:pointer}#coJump button:active{background:var(--line)}"
    + "#coJump button[aria-current]{background:var(--ink);color:var(--bg);border-color:var(--ink);font-weight:600}";
  document.head.appendChild(st);
  const bar = document.createElement("nav"); bar.id = "coJump"; bar.setAttribute("aria-label", "종목 정보 바로가기"); bar.hidden = true;
  box.before(bar);
  let items = [], key = "", pick = null, shown = "", raf = 0, timer = 0;
  const on = () => !box.hidden && box.getClientRects().length > 0;
  function heads() { return [...box.querySelectorAll("h2, h3")].filter(h => h.offsetParent !== null); }
  function build() {
    const hs = heads(), list = cojItems(hs.map(h => ({ tag: h.tagName, text: cojHeadText(h) })));
    const k = list.map(x => x.name).join("|");
    items = list.map(x => ({ name: x.name, el: hs[x.i] }));
    if (k === key) return; key = k; shown = ""; pick = null;
    bar.textContent = "";
    items.forEach(({ name }) => {
      const b = document.createElement("button"); b.type = "button"; b.textContent = name; b.dataset.cojump = name;
      b.addEventListener("click", () => go(name)); bar.appendChild(b);
    });
  }
  function go(name) {
    const it = items.find(x => x.name === name); if (!it || !it.el || !it.el.isConnected) return;
    const y = Math.max(0, Math.round(scrollY + it.el.getBoundingClientRect().top - bar.offsetHeight - 6));
    pick = { name, until: Date.now() + 1500 };
    try { scrollTo({ top: y, behavior: "smooth" }); } catch (e) { scrollTo(0, y); }
    mark(name); clearTimeout(timer); timer = setTimeout(() => { pick = null; spy(); }, 1600);
  }
  function mark(cur) {
    if (cur === shown) return; shown = cur;
    [...bar.children].forEach(b => { if (b.dataset.cojump !== cur) { b.removeAttribute("aria-current"); return; }
      b.setAttribute("aria-current", "true"); bar.scrollLeft = b.offsetLeft - bar.offsetLeft - (bar.clientWidth - b.offsetWidth) / 2; });
    if (!cur) bar.scrollLeft = 0;
  }
  function spy() {
    const vis = on();
    if (vis) build();
    const want = !(vis && items.length >= COJ_MIN);
    if (bar.hidden !== want) bar.hidden = want;
    if (bar.hidden) { pick = null; return; }
    if (pick && Date.now() < pick.until) return;
    if (typeof uiJumpCur !== "function") return;
    const list = items.filter(x => x.el && x.el.isConnected).map(x => ({ name: x.name, top: x.el.getBoundingClientRect().top }));
    const end = scrollY >= document.documentElement.scrollHeight - innerHeight - 2;
    mark(uiJumpCur(list, bar.getBoundingClientRect().bottom + 40, end));
  }
  const ask = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; try { spy(); } catch (e) { /* 줄만 못 그림. 화면은 그대로 */ } }); };
  addEventListener("scroll", ask, { passive: true }); addEventListener("resize", ask);
  // 칸 다시 그리기(innerHTML) · 화면 전환(hidden) · 탭 전환을 알아챈다
  new MutationObserver(ask).observe(box, { attributes: true, attributeFilter: ["hidden"], childList: true });
  const tab = box.closest("section, main, [id^='view-']");
  if (tab && tab !== box) new MutationObserver(ask).observe(tab, { attributes: true, attributeFilter: ["hidden", "class"] });
  ask();
})();
