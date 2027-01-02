// cardfold.js — 차트 탭·비교 탭 "기록" 칸 접기 (2026-12-22 개발 작업, 로드맵 J).
// 두 탭은 기록 칸이 늘어 휴대폰(390px)에서 화면 16~18장 길이였다. 칸마다 제목과 핵심 한 줄만 남기고 접었다 펼 수 있게 한다.
// 내용·계산은 지우거나 바꾸지 않는다(CSS 로 감추기만 함). 이 파일을 빼면 예전처럼 모두 펼친 화면으로 돌아간다. 커넥터는 부르지 않는다.
// 처음 모습: 폭 820px 미만(휴대폰)은 접힘, 그보다 넓으면 펼침. 사용자가 누른 칸은 이 기기에 기억("ui-card-fold").
// 바로가기 줄·"비교 탭에서 관심종목 전체와 보기"로 찾아간 칸은 저절로 펼친다(기억하지는 않음 — 다시 열면 원래대로).
// 2026-12-26 18:31: 접었을 때 남는 요약 한 줄에서 값(−66.6% · 2.0배 · $119.22)이 앞 낱말과 떨어져 홀로 다음 줄로 가지 않게 "낱말 값"을 한 덩어리(span.cfnb, 줄바꿈 없음)로 묶는다(cfGlueSplit·glue). 글자(textContent)는 그대로다.
// 2026-12-23: 맨 끝에 "storage" 듣기 한 줄 — 백업 되살리기(mybackup.js ui.fold)가 접힘을 바꾸면 바로 반영한다.
// 새 칸을 더하면 CF_CHART·CF_CMP 에 넣는다. cmpjump.js 다음(맨 끝)에 불러온다. cfParse·cfOpen·cfCount 는 node 로 테스트할 수 있다.
// CF_CHART = [바로가기 이름(ui.js JUMPS), 칸 id]  (2026-12-30 21:51: ["MFI", "chartMfz"] 더함 — mfizone.js 칸 · 2027-01-02 06:32: ["SAR", "chartPsr"] 더함 — sarzone.js 칸 · 2027-01-02 06:51: ["스토캐스틱", "chartSkz"] 더함 — stochzone.js 칸 · 2027-01-02 07:15: ["CCI", "chartCcz"] 더함 — ccizone.js 칸 · 2027-01-02 08:10: ["아룬", "chartAro"] 더함 — aroonzone.js 칸 · 2027-01-02 09:10: ["켈트너", "chartKlt"] 더함 — keltzone.js 칸 · 2027-01-02 10:50: ["CMF", "chartCmf"] 더함 — cmfzone.js 칸 · 2027-01-02 12:31: ["OBV", "chartObv"] 더함 — obvzone.js 칸 · 2027-01-02 13:50: ["ROC", "chartRoc"] 더함 — roczone.js 칸 · 2027-01-02 15:10: ["일목", "chartIch"] 더함 — ichzone.js 칸 · 2027-01-02 16:31: ["하이킨", "chartHak"] 더함 — hazone.js 칸 · 2027-01-02 17:52: ["슈퍼트렌드", "chartSpt"] 더함 — sptzone.js 칸 · 2027-01-02 19:10: ["돈치안", "chartDch"] 더함 — dchzone.js 칸 · 2027-01-02 20:31: ["보텍스", "chartVtx"] 더함 — vtxzone.js 칸 · 2027-01-02 21:50: ["초피니스", "chartChp"] 더함 — chopzone.js 칸 · 2027-01-02 23:10: ["TRIX", "chartTrx"] 더함 — trixzone.js 칸 · 2027-01-03 00:32: ["UO", "chartUoz"] 더함 — uozone.js 칸 · 2027-01-03 01:50: ["%R", "chartWrz"] 더함 — wrzone.js 칸)
const CF_CHART = [["평단", "chartAvc"], ["낙폭", "chartDd"], ["나스닥", "chartUd"], ["평소", "chartMv"], ["실적", "chartEm"], ["원화", "chartKrw"], ["적립", "chartDca"], ["연속", "chartStk"], ["요일", "chartWkd"], ["월말·만기", "chartMtn"], ["갭", "chartGap"], ["평균선", "chartMav"], ["거래량", "chartVsp"], ["신고가", "chartHil"], ["보유", "chartHold"], ["레버리지", "chartLev"], ["날짜", "chartDsp"], ["닿기", "chartRch"], ["경제", "chartEcm"], ["하락", "chartDfp"], ["큰 날", "chartBst"], ["상대", "chartRsl"], ["흔들림", "chartVrl"], ["하루 폭", "chartDrg"], ["주간", "chartWky"], ["RSI", "chartRsz"], ["밴드", "chartBdz"], ["MACD", "chartMcx"], ["올해", "chartYtd"], ["분포", "chartRtd"], ["수익·흔들림", "chartRkr"], ["베타", "chartBtr"], ["달력", "chartDcl"], ["비용", "chartFee"], ["바뀔 값", "chartFlp"], ["따라 팔기", "chartTrl"], ["거래 쏠림", "chartVsd"], ["잠잠", "chartSqz"], ["멈춘 가격", "chartStz"], ["엇갈림", "chartDvw"], ["그날부터", "chartAvf"], ["ADX", "chartAdx"], ["캔들", "chartCdl"], ["큰 등락", "chartBmv"], ["다음 날", "chartNxd"], ["MFI", "chartMfz"], ["SAR", "chartPsr"], ["스토캐스틱", "chartSkz"], ["CCI", "chartCcz"], ["아룬", "chartAro"], ["켈트너", "chartKlt"], ["CMF", "chartCmf"], ["OBV", "chartObv"], ["ROC", "chartRoc"], ["일목", "chartIch"], ["하이킨", "chartHak"], ["슈퍼트렌드", "chartSpt"], ["돈치안", "chartDch"], ["보텍스", "chartVtx"], ["초피니스", "chartChp"], ["TRIX", "chartTrx"], ["UO", "chartUoz"], ["%R", "chartWrz"]];
// CF_CMP = [칸 id, 접었을 때 보일 요약 id("" 이면 요약 없음)]
const CF_CMP = [["cmpRelBox", ""], ["cmpDdBox", "cmpDdSum"], ["cmpMonBox", "cmpMonSum"], ["cmpUdBox", "cmpUdSum"], ["cmpEmBox", "cmpEmSum"], ["cmpKrwBox", "cmpKrwSum"], ["cmpDcaBox", "cmpDcaSum"], ["cmpStkBox", "cmpStkSum"], ["cmpWkdBox", "cmpWkdSum"], ["cmpGapBox", "cmpGapSum"], ["cmpMavBox", "cmpMavSum"], ["cmpVspBox", "cmpVspSum"], ["cmpHilBox", "cmpHilSum"], ["cmpHoldBox", "cmpHoldSum"], ["cmpMixBox", "cmpMixSum"], ["cmpFinBox", "cmpFinSum"], ["cmpZonBox", "cmpZonSum"], ["cmpYtdBox", "cmpYtdSum"], ["cmpWkyBox", "cmpWkySum"], ["cmpDrgBox", "cmpDrgSum"], ["cmpMcxBox", "cmpMcxSum"], ["cmpVrlBox", "cmpVrlSum"], ["cmpRtdBox", "cmpRtdSum"], ["cmpRkrBox", "cmpRkrSum"], ["cmpDgrBox", "cmpDgrSum"], ["cmpMpcBox", "cmpMpcSum"], ["cmpFlpBox", "cmpFlpSum"], ["cmpTrlBox", "cmpTrlSum"], ["cmpAvxBox", "cmpAvxSum"], ["cmpTgdBox", "cmpTgdSum"], ["cmpAdxBox", "cmpAdxSum"], ["cmpCdlBox", "cmpCdlSum"], ["cmpBmvBox", "cmpBmvSum"], ["cmpNxdBox", "cmpNxdSum"], ["cmpDfpBox", "cmpDfpSum"]];
const CF_WIDE = 820;
// 저장된 글자 → {id: 1(펼침)|0(접힘)}. 못 읽거나 모르는 id 는 버린다
function cfParse(text) {
  const out = {}; let j = null; try { j = JSON.parse(text); } catch (e) { return out; }
  if (!j || typeof j !== "object") return out;
  CF_CHART.map(x => x[1]).concat(CF_CMP.map(x => x[0])).forEach(id => { if (j[id] === 0 || j[id] === 1) out[id] = j[id]; });
  return out;
}
// 펼칠지: 이번에 찾아간 칸(visit) > 사용자가 고른 것(saved) > 폭에 따른 처음 모습
function cfOpen(id, visit, saved, width) { return visit[id] ? true : saved[id] === 1 ? true : saved[id] === 0 ? false : width >= CF_WIDE; }
// 지금 보이는 칸 [{open}] → 안내 글자
function cfCount(list) { const n = list.length, o = list.filter(x => x.open).length; return "기록 칸 " + n + "개 · " + (o === n ? "모두 펼침" : o ? o + "개 펼침" : "모두 접힘"); }
// 글 한 토막 → [앞 글, 묶을 "낱말 값", 앞 글, 묶을 …] 조각. 홀수 번째(1,3,…)가 묶을 조각. 낱말은 10자 이하이고 · — – 를 품지 않으며("~ $174.64" 는 묶음), 값은 + − $ 숫자로 시작하는 16자 이하 덩어리
const CF_GLUE = /(^|\s)([^\s·—–]{1,10}) ([+−\-]?\$?\d[^\s]{0,15})(?=\s|$)/g;
function cfGlueSplit(text) {
  const out = []; let last = 0, m; CF_GLUE.lastIndex = 0;
  while ((m = CF_GLUE.exec(text))) { const at = m.index + m[1].length; out.push(text.slice(last, at), m[2] + " " + m[3]); last = at + m[2].length + 1 + m[3].length; CF_GLUE.lastIndex = last; }
  if (!out.length) return [text];
  out.push(text.slice(last)); return out;
}
// 글 조각 끝이 "낱말 " 이고 바로 뒤 칸(색 글자 등)이 값으로 시작하면 그 낱말 길이, 아니면 0
function cfGlueTail(text, next) { const m = /(^|\s)([^\s·—–]{1,10}) $/.exec(text || ""); return m && /^[+−\-]?\$?\d/.test(next || "") && next.length <= 16 ? m[2].length : 0; }
if (typeof module !== "undefined") module.exports = { CF_CHART, CF_CMP, cfParse, cfOpen, cfCount, cfGlueSplit, cfGlueTail };

if (typeof document !== "undefined" && typeof window !== "undefined") (function () {
  const KEY = "ui-card-fold", visit = {}; let saved = {};
  try { saved = cfParse(localStorage.getItem(KEY)); } catch (e) { /* 저장소를 못 쓰면 처음 모습으로 */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch (e) { /* 기억만 못 함 */ } };
  const $id = id => document.getElementById(id), sumOf = {}; CF_CMP.forEach(([id, s]) => { sumOf[id] = s; });
  const ids = { chart: CF_CHART.map(x => x[1]), compare: CF_CMP.map(x => x[0]) }, all = ids.chart.concat(ids.compare);
  // 화면 폭은 창 크기가 바뀔 때만 다시 묻는다. 칸마다 물으면 그때마다 브라우저가 화면 배치를 다시 셈해 느려진다(2026-12-25 속도 개선)
  let winW = window.innerWidth; addEventListener("resize", () => { winW = window.innerWidth; }, true);
  const isOpen = id => cfOpen(id, visit, saved, winW);
  const st = document.createElement("style");
  st.textContent = ".cfshut>*:not(.cfhead):not(.cfkeep){display:none!important}"
    + ".cfhead{align-self:stretch;display:flex!important;align-items:center;justify-content:space-between;gap:10px;min-height:40px;cursor:pointer;-webkit-tap-highlight-color:transparent}"
    + ".cfhead::after{content:\"접기\";flex:0 0 auto;font-size:12px;font-weight:400;color:var(--soft);border:1px solid var(--line);border-radius:999px;padding:4px 11px}.cfshut>.cfhead::after{content:\"펼치기\"}"
    + ".cfhead:focus-visible{outline:2px solid var(--ma20);outline-offset:2px;border-radius:6px}.cdd.cfshut{gap:2px;padding:8px 14px 10px}.cdd>.cfhead{margin:-4px 0}"
    + "section.cfshut:not(.cdd){background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:8px 14px 10px;gap:2px!important}section.cfshut:not(.cdd)>.cfhead{margin:0!important}"
    + ".cfbar{display:flex;flex-wrap:wrap;align-items:center;gap:6px 8px;font-size:13px;color:var(--soft)}.cfbar span{flex:1 1 130px}.cfbar .wbtn{min-height:40px;padding:6px 13px}.cfbar .wbtn:disabled{opacity:.45}#cmpRelBox.cfshut>.cfbar{border-bottom:1px solid var(--line);padding-bottom:8px}.cfonly{display:none;margin:0;font-size:12px;color:var(--muted)}.cfshut>.cfonly{display:block}.cfnb{white-space:nowrap}";
  document.head.appendChild(st);

  // 요약 문단이 없는 첫 비교 칸(#cmpRelBox)에는 무엇이 들었는지 한 줄을 접었을 때만 보인다
  function relNote(box) {
    let p = $id("cfRelNote"); if (p && p.parentNode === box) return p;
    p = document.createElement("p"); p.id = "cfRelNote"; p.className = "cfonly"; p.textContent = "종목마다 베타 · QQQ 와의 상관계수 · 섹터 대비 5·21거래일 등락, 고른 종목끼리 함께 움직인 정도";
    headOf(box).after(p); return p;
  }
  // 접었을 때 남길 한 줄: 차트 칸은 굵은 요약(…big), 없으면 첫 문단. 비교 칸은 정해 둔 요약 문단
  function keepOf(box, id) {
    if (id in sumOf) return sumOf[id] ? $id(sumOf[id]) : relNote(box);
    const P = [...box.children].filter(x => x.tagName === "P"); return P.find(x => /(^| )\w+big( |$)/.test(x.className)) || P[0] || null;
  }
  // 요약 한 줄 안의 "낱말 값"을 span.cfnb 로 묶는다. 글자는 그대로라 다른 파일의 "글이 같으면 다시 쓰지 않음" 비교도 그대로다. 같은 글이면 다시 하지 않는다
  const glued = new WeakMap();
  function glue(p) {
    if (!p || p.tagName !== "P") return;
    const was = glued.get(p);   // 같은 글을 다시 써서 묶음만 사라진 때(글은 같고 .cfnb 가 없음)는 다시 묶는다
    if (was && was.t === p.textContent && (!was.had || p.querySelector(".cfnb"))) return;
    const tw = document.createTreeWalker(p, NodeFilter.SHOW_TEXT), L = []; let n;
    while ((n = tw.nextNode())) if (!(n.parentElement && n.parentElement.closest(".cfnb"))) L.push(n);
    L.forEach(t => {
      const parts = cfGlueSplit(t.textContent);
      if (parts.length > 1) {
        const f = document.createDocumentFragment();
        parts.forEach((x, i) => { if (!x) return; if (i % 2) { const s = document.createElement("span"); s.className = "cfnb"; s.textContent = x; f.appendChild(s); } else f.appendChild(document.createTextNode(x)); });
        const tail = f.lastChild; t.replaceWith(f); t = tail && tail.nodeType === 3 ? tail : null;
      }
      const nx = t && t.nextSibling, k = t && nx && nx.nodeType === 1 && !nx.classList.contains("cfnb") ? cfGlueTail(t.textContent, nx.textContent) : 0;
      if (k) { const w = t.splitText(t.textContent.length - k - 1), s = document.createElement("span"); s.className = "cfnb"; w.before(s); s.appendChild(w); s.appendChild(nx); }
    });
    glued.set(p, { t: p.textContent, had: !!p.querySelector(".cfnb") });
  }
  function headOf(box) { return [...box.children].find(x => x.tagName === "B" || x.tagName === "H2") || null; }
  function dress(id) {
    const box = $id(id); if (!box || !box.firstElementChild) return;
    const h = headOf(box); if (!h) { box.classList.remove("cfshut"); return; }   // 제목이 없으면(예상 밖 모양) 접지 않는다
    if (!h.classList.contains("cfhead")) { h.classList.add("cfhead"); h.dataset.cf = id; h.setAttribute("role", "button"); h.tabIndex = 0; }
    const k = keepOf(box, id), o = isOpen(id);
    [...box.children].forEach(x => { const want = x === k || x.classList.contains("cfbar"); if (x.classList.contains("cfkeep") !== want) x.classList.toggle("cfkeep", want); });
    if (h.getAttribute("aria-expanded") !== String(o)) h.setAttribute("aria-expanded", String(o));
    if (box.classList.contains("cfshut") === o) box.classList.toggle("cfshut", !o);
    if (k) try { glue(k); } catch (e) { /* 묶지 못해도 글은 그대로 */ }
  }
  // 모두 펼치기·접기 줄: 차트 탭은 첫 기록 칸 앞, 비교 탭은 첫 칸(#cmpRelBox) 안 맨 위 — compare.js 가 칸 순서를 바로 앞 형제로 맞추므로 사이에 끼우면 순서가 뒤바뀐다
  function bar(tab) {
    let b = $id("cfBar-" + tab); const first = $id(ids[tab][0]); if (!first) return;
    if (!b) {
      b = document.createElement("div"); b.id = "cfBar-" + tab; b.className = "cfbar"; b.setAttribute("role", "group"); b.setAttribute("aria-label", "기록 칸 모두 펼치기·접기");
      b.appendChild(document.createElement("span"));
      [["모두 펼치기", 1], ["모두 접기", 0]].forEach(([t, v]) => { const x = document.createElement("button"); x.type = "button"; x.className = "wbtn"; x.textContent = t; x.dataset.cfall = String(v);
        x.addEventListener("click", () => { ids[tab].forEach(id => { saved[id] = v; delete visit[id]; }); save(); paint(); told(); }); b.appendChild(x); });
    }
    if (tab === "chart") { if (b.nextElementSibling !== first) first.before(b); }
    else if (first.firstElementChild !== b) first.prepend(b);
    const L = ids[tab].map($id).filter(x => x && !x.hidden && x.firstElementChild && !(typeof window.cmhIsOff === "function" && window.cmhIsOff(x.id)))   /* cmphide.js 가 감춘 표는 세지 않는다 */
      .map(x => ({ open: !x.classList.contains("cfshut") })), o = L.filter(x => x.open).length, t = cfCount(L);
    if (b.hidden !== !L.length) b.hidden = !L.length;
    if (b.firstChild.textContent !== t) b.firstChild.textContent = t;
    [...b.querySelectorAll("button")].forEach(x => { const off = x.dataset.cfall === "1" ? o === L.length : !o; if (x.disabled !== off) x.disabled = off; });
  }
  function paint() { all.forEach(id => { try { dress(id); } catch (e) { /* 이 칸은 펼친 채로 */ } }); ["chart", "compare"].forEach(t => { try { bar(t); } catch (e) { /* 줄만 못 그림 */ } }); }
  // 펼친 뒤 ui.js 가 "자세히" 버튼이 필요한지 다시 재고, 바로가기 줄이 지금 칸을 다시 고르게 알린다
  const told = () => requestAnimationFrame(() => { try { window.dispatchEvent(new Event("resize")); } catch (e) {} });
  function flip(id) { const v = isOpen(id) ? 0 : 1; saved[id] = v; delete visit[id]; save(); paint(); told(); }
  function goOpen(id) { if (!all.includes(id) || isOpen(id)) return; visit[id] = 1; paint(); told(); }
  window.cfReveal = goOpen;   // 자리를 옮기지 않고 이번에만 펼친다(quickfind.js 가 접힌 표 안의 내보내기 단추로 갈 때)

  document.addEventListener("click", e => { const h = e.target.closest && e.target.closest(".cfhead"); if (h) flip(h.dataset.cf); });
  document.addEventListener("keydown", e => { const h = e.target.classList && e.target.classList.contains("cfhead") ? e.target : null; if (h && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); flip(h.dataset.cf); } });
  // 차트 탭 바로가기(ui.js)는 누른 자리로 스크롤하기 전에 펼쳐야 하므로 먼저(capture) 듣는다
  document.addEventListener("click", e => { const j = e.target.closest && e.target.closest("#uiJump [data-jump]"); if (!j) return; const c = CF_CHART.find(x => x[0] === j.dataset.jump); if (c) goOpen(c[1]); }, true);
  // 비교 탭으로 가는 길(바로가기 줄, 차트 칸의 "비교 탭에서 …" 버튼)은 모두 compare.js 의 cddGoTo 를 지난다
  if (typeof window.cddGoTo === "function") { const prev = window.cddGoTo; window.cddGoTo = function (id = "cmpDdBox") { try { goOpen(id); } catch (e) {} return prev(id); }; }
  // 칸은 종목·기간을 바꾸거나 1분마다 가격이 올 때 다시 그려진다 → 다시 입힌다. 화면에 그려지기 전에 끝나 깜빡이지 않는다
  new MutationObserver(() => paint()).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["hidden"] });
  // mybackup.js 가 백업을 되살리거나 되돌리면 "ui-card-fold" 를 쓰고 "storage" 이벤트를 보낸다 → 다시 읽어 접고 편다(다른 창에서 바뀐 것도 같은 길)
  addEventListener("storage", e => { if (e.key !== KEY && e.key !== null) return; try { saved = cfParse(localStorage.getItem(KEY)); } catch (x) { return; } Object.keys(visit).forEach(id => { delete visit[id]; }); paint(); told(); });
  let wide = window.innerWidth >= CF_WIDE; addEventListener("resize", () => { const w = window.innerWidth >= CF_WIDE; if (w !== wide) { wide = w; paint(); } });
  paint();
})();
