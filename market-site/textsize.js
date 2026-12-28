// 글자 크기: 맨 위 제목 오른쪽 단추로 화면 글자를 보통 → 크게(1.1배) → 더 크게(1.2배) 로 바꾼다. 고른 크기는 이 기기에 기억한다("text-size").
// 2026-12-25 개발 작업. 스타일에 px 로 적힌 font-size 에만 배수를 곱한다(화면 확대가 아니다 → 칸 너비와 그림 위의 손가락 자리는 그대로).
// 차트 그림(canvas) 안의 글자는 그리는 쪽(compare · intraday · pricelines · mytrades · evtmarks.js)이 window.tszK 를 곱해 함께 커진다. 작은 그림(svg) 글자는 그대로. "보통"이면 원래 값을 그대로 두고 아무것도 지켜보지 않는다.
// 나중에 다른 파일이 넣는 <style> 과 style="font-size:…" 도 따라 바꾼다. 그래서 다른 js 보다 먼저 불러온다. 커넥터 호출 0.
const TSZ_KEY = "text-size", TSZ_STEPS = [["보통", 1], ["크게", 1.1], ["더 크게", 1.2]];
// 저장된 글자 → 단계 번호. 모르는 값이면 보통
function tszRead(v) { return v === "1" ? 1 : v === "2" ? 2 : 0; }
// "12.5px" × 1.1 → "13.75px". px 가 아닌 값(em · % · inherit)은 null(건드리지 않음)
function tszPx(v, k) { const m = /^(\d+(?:\.\d+)?)px$/.exec(String(v || "").trim()); return m ? Math.round(+m[1] * k * 100) / 100 + "px" : null; }
// "600 15px var(--num)" × 1.1 → "600 16.5px var(--num)"
function tszFont(v, k) { const m = /(^|\s)(\d+(?:\.\d+)?px)(?=[\s/])/.exec(String(v || "")); return m ? v.slice(0, m.index) + m[1] + tszPx(m[2], k) + v.slice(m.index + m[0].length) : null; }
// 배수를 곱하지 않는 규칙: 그림 글자, 맨 위 제목 줄(세 단추가 한 줄에 남게), 한 칸에 날짜가 꽉 찬 "신고가 · 신저가" 표
const tszSkip = sel => /(^|[\s>,])(svg|text|tspan)(?![\w-])|^\.top h1$|#tszBtn|^\.(qfopen|glsopen)$|#chartHil t(able|h|d)\b/.test(sel || "");
if (typeof module !== "undefined") module.exports = { TSZ_STEPS, tszRead, tszPx, tszFont, tszSkip };

if (typeof document !== "undefined") (() => {
  const orig = new WeakMap(), inl = new Set();   // orig: 규칙·요소의 style → 원래 [값, 우선순위]. inl: 손댄 요소(되돌릴 때 쓴다)
  let step = 0, obs = null;
  try { step = tszRead(localStorage.getItem(TSZ_KEY)); } catch (e) { /* 저장소 없음: 보통 */ }
  const k = () => TSZ_STEPS[step][1];
  // font-size 가 없고 "font:600 15px var(--num)" 처럼 한 줄로 적힌 것은 그 안의 px 만 바꾼다(var 가 들면 브라우저가 font-size 를 빈 값으로 준다)
  const prop = st => (tszPx(st.getPropertyValue("font-size"), 1) != null ? "font-size" : tszFont(st.getPropertyValue("font"), 1) != null ? "font" : "");
  function put(st) {
    const p = prop(st); if (!p) return false;
    let o = orig.get(st); const v = st.getPropertyValue(p);
    if (!o || o[0] !== p || v !== o[3]) { o = [p, v, st.getPropertyPriority(p), v]; orig.set(st, o); }   // 다른 코드가 값을 새로 적었으면 그것이 원래 값이다
    st.setProperty(p, step ? (p === "font" ? tszFont : tszPx)(o[1], k()) : o[1], o[2]); o[3] = st.getPropertyValue(p); return true;
  }
  function rules(list) { for (const r of list) { if (r.style && r.selectorText && !tszSkip(r.selectorText)) put(r.style); if (r.cssRules && r.cssRules.length) rules(r.cssRules); } }
  function sheet(s) { let l = null; try { l = s && s.cssRules; } catch (e) { l = null; /* 밖에서 온 글꼴 파일 */ } if (l) rules(l); }
  const SEL = '[style*="font-size"],[style*="font:"]';
  const el = e => { if (e.style && !(e.ownerSVGElement || e.tagName === "svg") && put(e.style)) inl.add(e); };
  function under(n) { if (n.nodeType !== 1) return; if (n.tagName === "STYLE") return sheet(n.sheet); el(n); n.querySelectorAll("style," + SEL).forEach(x => (x.tagName === "STYLE" ? sheet(x.sheet) : el(x))); }
  function all() {
    [...document.styleSheets].forEach(sheet); inl.forEach(e => { if (!e.isConnected) inl.delete(e); else el(e); });
    if (step) document.querySelectorAll(SEL).forEach(el);
    if (step) document.documentElement.dataset.tsz = step; else delete document.documentElement.dataset.tsz;
    window.tszK = k();   // ui.js 가 "작은 글"을 가를 때 원래 크기로 되돌려 본다
    if (step && !obs) { obs = new MutationObserver(ms => ms.forEach(m => { if (m.target.tagName === "STYLE") sheet(m.target.sheet); else m.addedNodes.forEach(under); })); obs.observe(document.documentElement, { childList: true, subtree: true }); }
    if (!step && obs) { obs.disconnect(); obs = null; }
  }
  const css = document.createElement("style");
  css.textContent = "#tszBtn{display:flex;align-items:center;gap:7px;min-height:40px;padding:4px 14px;margin:-6px 0 -6px auto;border:1px solid var(--line);border-radius:999px;font-size:13px;color:var(--soft);white-space:nowrap}#tszBtn b{font-weight:600;color:var(--ink)}.top #tszBtn~button{margin-left:0}"
    // 비교 탭 표는 휴대폰 폭에 숫자가 꽉 차 있다 → 글자가 커진 만큼 표를 넓혀 옆으로 밀어 보게 하고, 종목 칸은 왼쪽에 붙여 둔다
    + "@media (max-width:480px){" + TSZ_STEPS.map((x, i) => i ? "html[data-tsz=\"" + i + "\"] #view-compare .tbl{overflow-x:auto}html[data-tsz=\"" + i + "\"] #view-compare .tbl>table{min-width:" + Math.round(x[1] * 100) + "%}" : "").join("")
    + "html[data-tsz] .seg{max-width:100%;overflow-x:auto;scrollbar-width:none}"   // 고르는 단추가 많은 줄이 360px 에서 화면 밖으로 나가지 않게
    + "html[data-tsz] #view-compare .tbl>table tr>:first-child{position:sticky;left:0;z-index:1;background:var(--panel)}}"
    // 2026-12-29 06:10 개발 작업: 글자 "크게 · 더 크게"일 때 차트 탭 표 숫자(ADX 관심종목 표 · 평소 칸 시장 몫 표 · 거래량 많았던 날 날짜 · 날마다 등락 달력 · 들고 있었다면 표)가 340~419px 휴대폰에서 칸 밖으로 나가던 것 — 자간만 좁힌다(글자 크기 · 값 · 보통 크기 화면은 그대로)
    + "@media (max-width:419.98px){html[data-tsz] #chartAdx table.adzw td{letter-spacing:-.08em}html[data-tsz] #chartMv table td{letter-spacing:-.07em}html[data-tsz] #chartVsp .vsl tbody th{letter-spacing:-.05em}html[data-tsz] #chartDcl .dkc b{letter-spacing:-.05em}}@media (max-width:359.98px){html[data-tsz] #chartAdx table.adzw td{letter-spacing:-.12em}html[data-tsz] #chartMv table td{letter-spacing:-.11em}html[data-tsz] #chartVsp .vsl tbody th{letter-spacing:-.08em}html[data-tsz] #chartDcl .dkc b{letter-spacing:-.1em}html[data-tsz] #chartHold table td{letter-spacing:-.1em}}";
  document.head.appendChild(css);
  const btn = document.createElement("button"); btn.type = "button"; btn.id = "tszBtn";
  const lab = document.createElement("span"), now = document.createElement("b"); lab.textContent = "글자"; btn.append(lab, now);
  const paint = () => { now.textContent = TSZ_STEPS[step][0]; btn.setAttribute("aria-label", "글자 크기 " + TSZ_STEPS[step][0] + ". 누르면 " + TSZ_STEPS[(step + 1) % TSZ_STEPS.length][0]); };
  btn.addEventListener("click", () => {
    step = (step + 1) % TSZ_STEPS.length;
    try { if (step) localStorage.setItem(TSZ_KEY, String(step)); else localStorage.removeItem(TSZ_KEY); } catch (e) { /* 이번에만 바뀐다 */ }
    all(); paint(); window.dispatchEvent(new Event("resize"));   // 높이를 재서 자리를 잡는 칸(따라오는 줄 · 넓은 화면 2단)이 다시 재게
  });
  const top = document.querySelector("header.top"); if (top) top.appendChild(btn);
  paint(); all();
})();

// 2026-12-26 20:10 개발 작업: 한글 설명 글이 "추천/이 아닙니다" · "실/적"처럼 낱말 가운데서 줄이 바뀌지 않게, 문단 · 목록 · 제목 · 칸 안 글에 word-break:keep-all 을 건다(띄어쓰기에서만 줄 바꿈).
// 대상: p · li · dd · dt · h1~h4 · summary · label · small · 뉴스 제목(.ntitle) · 관심종목 범위 글(.wrgf) · 기록 칸 제목(.cfhead) · div 바로 안 span · b · 즐겨찾기 줄(#favBar) 안 span. :where() 로 감싸 우선순위가 0 이므로, 다른 파일이 따로 적은 word-break · white-space 규칙이 그대로 이긴다. 표 칸(td · th)은 넣지 않는다(좁은 칸이 넓어질 수 있음).
// 칸보다 긴 낱말이 넘치지 않게 overflow-wrap:break-word 를 함께 건다(최소 너비 계산은 바꾸지 않는 값). 글자 · 값은 하나도 바뀌지 않는다. 커넥터 호출 0.
const KWRAP_CSS = ":where(p,li,dd,dt,h1,h2,h3,h4,summary,label,small,.ntitle,.wrgf,.cfhead,div>span,div>b,#favBar span){word-break:keep-all;overflow-wrap:break-word}";
if (typeof document !== "undefined") (() => {
  if (document.getElementById("kwrapCss")) return;
  const s = document.createElement("style"); s.id = "kwrapCss"; s.textContent = KWRAP_CSS;
  (document.head || document.documentElement).appendChild(s);
})();
