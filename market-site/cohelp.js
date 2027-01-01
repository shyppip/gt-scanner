// 2027-01-01 10:31 개발 작업 (목록 9 화면 · 모바일 사용성 / 로드맵 O · P · R 보강): 기업 · ETF 정보(시장 탐색 "종목 정보", #xCoView) 큰 칸 제목에 "?" 용어 풀이.
// 왜: 다른 탭 칸에는 제목 옆 "?"(glshelp.js)가 있어 그 칸에 나오는 말(영업이익 · EPS · 총보수 · 운용자산 …)을 바로 풀어 볼 수 있지만,
//   기업 · ETF 정보 화면에는 하나도 없어(0개) 맨 위 "용어" 단추로 가서 직접 찾아야 했다.
// 하는 일: company.js 가 그린 큰 칸 머리글(h2.dsh)마다, 그 칸(h2 부터 같은 부모 안 다음 h2 앞까지) 글에 실제로 나오는 말만 골라
//   제목 줄 오른쪽 끝에 "?" 단추(button.cohq, 글자 없음 — "?" 는 CSS 로 그림)를 단다. 누르면 glossary.js 의 window.glsOpen(말 이름 목록, 칸 이름).
//   어떤 말을 보일지는 COH_TERMS([말 이름(GLS_TERMS 의 것과 글자까지 같게), 찾을 글(정규식)])를 칸 글에 대 보고 맞는 것만 — 칸마다 따로 적지 않으므로
//   칸 내용이 바뀌어도(회사마다 다른 칸 · 접힌 작은 칸 포함) 그 칸에 없는 말은 보이지 않는다. 맞는 말이 없으면 단추를 달지 않는다.
// 다른 파일과의 관계: company.js 는 고치지 않는다. 단추에 글자가 없어 h2 의 textContent 가 그대로라 cojump.js(바로가기 줄 이름) · cosub.js · quickfind.js 가
//   읽는 제목 글에 영향이 없다. cojump · cowide · cosub · coexport · etfexport 의 MutationObserver 는 #xCoView 바로 아래(childList)만 보므로 h2 안에 단추를 넣어도 깨어나지 않는다.
//   이 파일은 #xCoView 를 subtree 로 보고(cowide.js 가 칸을 단 상자로 옮겨도 알아챔) 이미 맞는 단추가 있으면 건드리지 않는다(주고받기 없음).
//   glshelp.js 의 .ghq 와 class 를 나눠(cohq) 서로의 click 처리 · 지우기에 끼지 않는다. 이 파일을 빼면 이 "?" 만 사라지고 나머지는 예전 그대로.
// 전역: COH_TERMS · COH_VIEW · cohTitle · cohPick · cohLabel(+ 화면 코드는 즉시 실행 함수 안). 지우거나 되돌리지 말 것.
// 2027-01-01 10:50 개발 작업: 작은 칸 머리글(h3 — 재무 아래 "주식 수 흐름" · ETF "섹터 비중" 등)에도 같은 "?"(button.cohq.cohs).
//   작은 칸 글 = h3 부터 같은 부모 안 다음 h2 · h3 앞까지(cohSubText 와 같은 규칙, cosub.js 의 덩어리와 같음). 단추는 제목 글 바로 뒤(작은 글 small 다음)에 붙고,
//   cosub.js 는 머리글 안 단추 누름을 접기로 보지 않는다(그 파일 click 처리). 전역 cohSubText 하나 더함.
const COH_VIEW = "xCoView";
const COH_TERMS = [
  ["종가", /종가/],
  ["등락률", /등락/],
  ["거래일", /거래일/],
  ["거래량 · 거래대금", /거래량|거래대금/],
  ["시가총액", /시가총액/],
  ["분할 조정", /분할/],
  ["배당 미반영", /배당 미반영|배당 미조정|배당(은|을)? (넣지|반영하지|빼지) 않/],
  ["신고가 · 신저가", /신고가|신저가/],
  ["매출 · 영업이익 · 순이익", /매출|영업이익|순이익/],
  ["EPS (주당순이익)", /EPS/],
  ["TTM (최근 4분기 합)", /최근 4분기|TTM/],
  ["PER · PSR", /\bPER\b|\bPSR\b/],
  ["섹터 · 산업 · 테마", /섹터|산업|테마/],
  ["ETF", /ETF/],
  ["레버리지 ETF", /레버리지/],
  ["총보수 · 운용자산", /총보수|운용자산/],
  ["배당수익률 · 분배금", /분배금|배당수익률/],
  ["배당락일 · 지급일", /배당락|지급일/],
  ["%p (퍼센트포인트)", /%p/],
  ["가운데 값 (중앙값)", /가운데 값|중앙값/],
  ["가운데 절반 (사분위 범위 · 폭)", /가운데 절반|사분위/],
  ["전체 대비 (섹터 · 테마 상대 등락)", /전체 대비/],
  ["표본 부족", /표본 부족/]
];
// 머리글 글(작은 글 small 뺀 것, 앞뒤 빈칸 정리). 요소 대신 {full, small} 글자로도 받는다(시험용)
function cohTitle(full, small) {
  let t = String(full || ""); const s = String(small || "");
  if (s && t.endsWith(s)) t = t.slice(0, t.length - s.length);
  return t.replace(/\s+/g, " ").trim();
}
// 칸 글 → 그 칸에 나오는 말 이름 목록(COH_TERMS 순서). known = 있는 말 이름 목록(GLS_TERMS 의 t) — 주면 그 안의 것만
function cohPick(text, known) {
  const s = String(text || ""), K = Array.isArray(known) ? known : null;
  return COH_TERMS.filter(([n, re]) => re.test(s) && (!K || K.includes(n))).map(x => x[0]);
}
// 요소 목록(화면 순서) tags 와 h3 자리 i → 그 작은 칸에 드는 요소 자리(머리글 포함, 다음 H2 · H3 앞까지). 시험용 순수 함수
function cohSubText(tags, i) {
  const out = []; if (!Array.isArray(tags) || tags[i] !== "H3") return out;
  out.push(i); for (let k = i + 1; k < tags.length && tags[k] !== "H2" && tags[k] !== "H3"; k++) out.push(k);
  return out;
}
function cohLabel(name, n) { return "“" + name + "” 칸에 나오는 용어 " + n + "개 풀이 열기"; }
if (typeof module !== "undefined") module.exports = { COH_VIEW, COH_TERMS, cohTitle, cohPick, cohLabel, cohSubText };

if (typeof document !== "undefined" && typeof window !== "undefined") (function () {
  const view = document.getElementById(COH_VIEW); if (!view) return;
  const known = typeof GLS_TERMS !== "undefined" && Array.isArray(GLS_TERMS) ? GLS_TERMS.map(x => x.t) : null;
  const st = document.createElement("style"); st.id = "cohStyle";
  // 누르는 자리 40×40, 보이는 동그라미 24(glshelp.js 의 "?" 와 같은 모양). 제목 줄(flex, 줄 바꿈 있음) 오른쪽 끝, 위아래 음수 여백으로 줄 높이는 그대로
  st.textContent = ".cohq{flex:0 0 auto;width:40px;height:40px;padding:0;margin:-10px -8px -10px auto;align-self:center;border:0;background:none;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;-webkit-tap-highlight-color:transparent;position:relative;z-index:1}"
    + ".cohq::before{content:\"?\";width:24px;height:24px;border-radius:50%;border:1px solid var(--line);color:var(--soft);font-size:13px;font-weight:600;line-height:22px;text-align:center;box-sizing:border-box}"
    + ".cohq.cohs{display:inline-flex;vertical-align:middle;margin:-10px -6px -10px 0}"
    + ".cohq:focus-visible{outline:none}.cohq:focus-visible::before{outline:2px solid var(--ma20);outline-offset:2px}";
  document.head.appendChild(st);
  // h2 부터 다음 h2 앞까지의 글(단추 글은 없음). 넓은 화면에서 cowide.js 가 한 큰 칸을 작은 칸 경계에서 두 단(.cowCol)으로 나눴으면 다음 단 앞부분까지 이어 읽는다
  function sectionText(h) {
    let t = h.textContent || "", e = h.nextElementSibling, col = h.parentElement;
    for (;;) {
      while (e && e.tagName !== "H2") { t += " " + (e.textContent || ""); e = e.nextElementSibling; }
      if (e || !col || !col.classList.contains("cowCol")) break;
      col = col.nextElementSibling; if (!col || !col.classList.contains("cowCol")) break;
      e = col.firstElementChild;
    }
    return t;
  }
  // 작은 칸(h3) 글: h3 부터 같은 부모 안 다음 h2 · h3 앞까지
  function subText(h) {
    let t = h.textContent || "", e = h.nextElementSibling;
    while (e && e.tagName !== "H2" && e.tagName !== "H3") { t += " " + (e.textContent || ""); e = e.nextElementSibling; }
    return t;
  }
  function dress(h) {
    const sub = h.tagName === "H3", sm = h.querySelector("small"), name = cohTitle(h.textContent, sm ? sm.textContent : "");
    const terms = cohPick(sub ? subText(h) : sectionText(h), known), key = terms.join("|"), old = [...h.children].filter(x => x.classList.contains("cohq"));
    if (!terms.length || !name) { old.forEach(x => x.remove()); return; }
    if (old.length === 1 && old[0] === h.lastElementChild && old[0].dataset.coh === key && old[0].dataset.cohName === name) return;   // 그대로면 건드리지 않는다
    old.forEach(x => x.remove());
    const b = document.createElement("button"); b.type = "button"; b.className = sub ? "cohq cohs" : "cohq"; b.dataset.coh = key; b.dataset.cohName = name;
    b.setAttribute("aria-label", cohLabel(name, terms.length)); b.title = "이 칸의 용어 풀이";
    h.appendChild(b);
  }
  function paint() { if (view.hidden) return; view.querySelectorAll("h2.dsh, h3").forEach(h => { try { dress(h); } catch (e) { /* 이 칸은 단추 없이 */ } }); }
  view.addEventListener("click", e => {
    const b = e.target.closest && e.target.closest(".cohq"); if (!b) return;
    e.preventDefault(); e.stopPropagation();
    if (typeof window.glsOpen === "function") window.glsOpen(String(b.dataset.coh || "").split("|").filter(Boolean), b.dataset.cohName || "");
  });
  let due = false; const later = () => { if (due) return; due = true; const run = () => { due = false; paint(); }; if (typeof requestAnimationFrame === "function" && !document.hidden) requestAnimationFrame(run); else setTimeout(run, 50); };
  new MutationObserver(later).observe(view, { childList: true, subtree: true, attributes: true, attributeFilter: ["hidden"] });
  paint();
})();
