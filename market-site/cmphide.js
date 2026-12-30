// cmphide.js — 비교 탭 "볼 표 고르기" (2026-12-23 개발 작업, 로드맵 J).
// 비교 탭은 표가 25개라 길다. 안 보는 표를 이 기기에서만 감춰 두고, 필요할 때 다시 켠다. 감춘 표는 위 바로가기 줄에서도 빠진다.
// 2026-12-23 08:11: 넓은 화면(1100px 이상)에서 나란한 두 표 가운데 하나만 감추면 옆자리가 비던 것 — 보이는 표끼리 다시 둘씩 짝짓는다(cmhWidePlan·cmhWideCss, 휴대폰 화면은 그대로).
// 표·계산·자료는 지우거나 바꾸지 않는다 — head 에 넣은 style 한 장(#id{display:none})으로 가리기만 한다. 이 파일을 빼면 예전처럼 모두 보인다. 커넥터·db 는 쓰지 않는다.
// 늘 보이는 것(CMH_FIXED): 그래프·등락률 표(탭의 기본)와 "섹터" 칸(#cmpRelBox — cardfold.js 의 "모두 펼치기·접기" 줄이 그 안에 있고, ui.js 넓은 화면 2단의 오른쪽 칸이다).
// 감춘 표로 찾아가면("찾기", 즐겨찾기, 차트 탭의 "비교 탭에서 관심종목 전체와 보기") 그 표는 이번에만 잠깐 보인다(기억하지 않음 — 다시 열면 감춘 그대로).
// 고른 것은 localStorage "cmp-hide-v1"(감춘 칸 id 배열)에만 남는다. 글자는 textContent 로만 넣는다.
// 표 목록은 cmpjump.js 의 CMP_JUMPS 를 그대로 따른다 → 비교 탭에 표를 더하면 CMP_JUMPS 에만 넣어도 여기 목록에 나온다(긴 이름은 CMH_NAMES 에 한 줄 더하면 된다).
// index.html 에서 cardfold.js 다음에 둔다(cddGoTo 를 cardfold.js 보다 바깥에서 감싸 "보이게 → 펼치기 → 자리 맞춤" 순서가 되게). cmhItems·cmhParse·cmhFlip·cmhOff·cmhCss·cmhSum 은 node 로 테스트할 수 있다.
const CMH_KEY = "cmp-hide-v1", CMH_FIXED = ["cmpPick", "cmpTable", "cmpRelBox"];
const CMH_NAMES = { cmp24Box: "24시간 등락", cmpDdBox: "낙폭 · 변동성", cmpMonBox: "월별 수익률", cmpUdBox: "나스닥이 내린 날 · 오른 날", cmpEmBox: "실적 발표 때 움직임", cmpKrwBox: "원화로 보면", cmpDcaBox: "매달 나눠 샀다면", cmpStkBox: "연속 오른 날 · 내린 날", cmpWkdBox: "요일별 하루 등락",
  cmpGapBox: "밤사이 · 장중", cmpMavBox: "이동평균선과의 거리", cmpVspBox: "거래량 많았던 날", cmpHilBox: "신고가 · 신저가", cmpHoldBox: "들고 있었다면", cmpMixBox: "섞어 담았다면", cmpFinBox: "실적 · 주가 배수", cmpZonBox: "RSI · 볼린저 밴드", cmpYtdBox: "올해 들어 · 분기별", cmpWkyBox: "한 주 단위",
  cmpDrgBox: "하루 폭", cmpMcxBox: "MACD · 신호선", cmpVrlBox: "요즘 흔들림", cmpRtdBox: "등락 분포", cmpRkrBox: "수익과 흔들림", cmpDgrBox: "날마다 등락", cmpMpcBox: "시장 몫 · 종목 몫", cmpFlpBox: "지표가 바뀔 값", cmpTrlBox: "고점에서 떨어지면 팔았다면", cmpAvxBox: "그날부터 거래된 평균 가격", cmpTgdBox: "같은 날 함께 내린 정도", cmpAdxBox: "ADX 추세 세기", cmpCdlBox: "캔들 모양", cmpBmvBox: "크게 오른 날 · 내린 날 뒤", cmpNxdBox: "다음 날 이어짐 · 되돌림", cmpDfpBox: "고점에서 떨어진 뒤" };
// 바로가기 목록 [[짧은 이름, id], …] → 감출 수 있는 표 [{id, short, name}] (화면 순서 그대로, 늘 보이는 것·모양이 다른 줄·겹친 id 는 뺀다)
function cmhItems(jumps) {
  const out = [], seen = Object.create(null);
  (Array.isArray(jumps) ? jumps : []).forEach(j => {
    if (!Array.isArray(j) || typeof j[0] !== "string" || typeof j[1] !== "string" || !/^[A-Za-z][\w-]*$/.test(j[1])) return;
    if (CMH_FIXED.includes(j[1]) || seen[j[1]]) return; seen[j[1]] = 1;
    out.push({ id: j[1], short: j[0], name: Object.prototype.hasOwnProperty.call(CMH_NAMES, j[1]) ? CMH_NAMES[j[1]] : j[0] });
  });
  return out;
}
// 저장된 글자 → 감춘 id 배열(목록 순서, 겹침 없음). 못 읽거나 목록에 없는 id 는 버린다
function cmhParse(text, items) {
  let j = null; try { j = JSON.parse(text); } catch (e) { return []; }
  if (!Array.isArray(j)) return [];
  return items.map(x => x.id).filter(id => j.includes(id));
}
// 한 표를 감춤 ↔ 보임으로 바꾼 새 배열(목록 순서). 목록에 없는 id 는 그대로 돌려준다
function cmhFlip(hidden, id, items) {
  const ids = items.map(x => x.id); if (!ids.includes(id)) return hidden.slice();
  const on = hidden.includes(id); return ids.filter(x => (x === id ? !on : hidden.includes(x)));
}
// 지금 가려야 하나: 감춘 표이고, 이번에 찾아간 표(visit)가 아닐 때
function cmhOff(id, hidden, visit) { return hidden.includes(id) && !(visit && visit[id]); }
// 가릴 id 들 → style 글자. 없으면 빈 글자
function cmhCss(ids) { return ids.length ? ids.map(id => "#" + id).join(",") + "{display:none!important}" : ""; }
// 맨 위 한 줄 안내. total = 감출 수 있는 표 수, off = 감춘 표 수, peek = 감췄지만 잠깐 보이는 표 수
function cmhSum(total, off, peek) {
  if (!total) return "";
  const a = !off ? "고를 수 있는 표 " + total + "개 모두 보임" : off === total ? "고를 수 있는 표 " + total + "개 모두 감춤" : "고를 수 있는 표 " + total + "개 가운데 " + off + "개 감춤 · " + (total - off) + "개 보임";
  return a + (peek > 0 ? " (찾아간 표 " + peek + "개는 잠깐 보이는 중)" : "");
}
// 넓은 화면(1100px 이상, ui.js ⑧-4)에서 둘씩 나란히 놓이는 표 — ui.js 의 31~34번째 줄과 같은 순서(왼쪽·오른쪽·왼쪽·오른쪽…). ui.js 에서 짝을 바꾸거나 더하면 여기도 맞춘다 (2026-12-23 08:11 개발 작업, 로드맵 W)
const CMH_WIDE = ["cmpDdBox", "cmpMonBox", "cmpUdBox", "cmpEmBox", "cmpKrwBox", "cmpDcaBox", "cmpStkBox", "cmpWkdBox"], CMH_WIDE_ROW = 31;
// 짝 가운데 가려진 표가 있으면 옆자리가 비므로, 보이는 표만 차례로 다시 둘씩 짝지은 자리 [{id, row, col}] (col: "1" 왼쪽 · "2" 오른쪽 · "1/-1" 가로 전체 — 홀수로 남은 마지막 표). 가려진 표가 없으면 [] (ui.js 자리 그대로)
function cmhWidePlan(order, off, row0) {
  const list = Array.isArray(order) ? order : [], gone = Array.isArray(off) ? off : [];
  if (!list.some(id => gone.includes(id))) return [];
  const vis = list.filter(id => !gone.includes(id));
  return vis.map((id, i) => ({ id, row: row0 + Math.floor(i / 2), col: i % 2 ? "2" : i === vis.length - 1 ? "1/-1" : "1" }));
}
// 위 자리 → 넓은 화면에서만 듣는 style 글자. 자리가 없으면 빈 글자
function cmhWideCss(plan) {
  return plan.length ? "@media (min-width:1100px){" + plan.map(p => "#view-compare.ui2col>#" + p.id + "{grid-column:" + p.col + "!important;grid-row:" + p.row + "!important}").join("") + "}" : "";
}
if (typeof module !== "undefined") module.exports = { CMH_KEY, CMH_FIXED, CMH_NAMES, CMH_WIDE, CMH_WIDE_ROW, cmhItems, cmhParse, cmhFlip, cmhOff, cmhCss, cmhSum, cmhWidePlan, cmhWideCss };

if (typeof document !== "undefined" && typeof window !== "undefined") (function () {
  const view = document.getElementById("view-compare"); if (!view || typeof CMP_JUMPS === "undefined") return;
  const items = cmhItems(CMP_JUMPS); if (!items.length) return;
  const visit = {}; let hidden = [], saveOk = true, open = false;
  try { hidden = cmhParse(localStorage.getItem(CMH_KEY), items); } catch (e) { saveOk = false; }
  const save = () => { try { localStorage.setItem(CMH_KEY, JSON.stringify(hidden)); saveOk = true; } catch (e) { saveOk = false; } };
  const add = (to, tag, text, c) => { const x = document.createElement(tag); if (c) x.className = c; if (text != null) x.textContent = text; to.appendChild(x); return x; };
  const st = document.createElement("style");
  st.textContent = "#cmhBar{display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px;font-size:13px;color:var(--soft)}#cmhBar[hidden],#cmhPanel[hidden]{display:none}#cmhBar>span{flex:1 1 150px;min-width:0}#cmhBar .wbtn{flex:0 0 auto}"
    + "#cmhPanel{display:flex;flex-direction:column;gap:10px;background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:12px 14px;margin-top:-6px}#cmhPanel p{margin:0;font-size:13px;color:var(--soft)}"
    + "#cmhPanel .cmhgrid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}@media (min-width:620px){#cmhPanel .cmhgrid{grid-template-columns:repeat(3,minmax(0,1fr))}}"
    + "#cmhPanel .cmhgrid button{display:flex;flex-direction:column;align-items:flex-start;justify-content:center;gap:1px;min-height:48px;padding:6px 10px;border:1px solid var(--soft);border-radius:10px;text-align:left;font-size:13px;color:var(--ink);background:var(--bg);min-width:0;overflow-wrap:anywhere}"
    + "#cmhPanel .cmhgrid button small{font-size:11.5px;color:var(--up)}#cmhPanel .cmhgrid button[aria-pressed=false]{border-color:var(--line);border-style:dashed;color:var(--muted)}#cmhPanel .cmhgrid button[aria-pressed=false] small{color:var(--ma5)}"
    + "#cmhPanel .cmhacts{display:flex;flex-wrap:wrap;gap:8px}#cmhPanel .wbtn:disabled{opacity:.45}#cmhPanel>small{font-size:12px;color:var(--muted);line-height:1.5}";
  document.head.appendChild(st);
  const veil = document.createElement("style"); veil.id = "cmhVeil"; document.head.appendChild(veil);   // 가리는 규칙만 따로 — 고를 때마다 이 한 장만 바꾼다

  const bar = document.createElement("div"); bar.id = "cmhBar"; bar.hidden = view.hidden;
  const sum = add(bar, "span"), btn = add(bar, "button", "볼 표 고르기", "wbtn"); btn.type = "button"; btn.id = "cmhBtn"; btn.setAttribute("aria-expanded", "false"); btn.setAttribute("aria-controls", "cmhPanel");
  const panel = document.createElement("div"); panel.id = "cmhPanel"; panel.hidden = true; panel.setAttribute("role", "group"); panel.setAttribute("aria-label", "비교 탭에서 볼 표 고르기");
  add(panel, "p", "누르면 그 표를 감추거나 다시 보입니다. 그래프 · 등락률 표 · 섹터 칸은 늘 보입니다.");
  const grid = add(panel, "div", null, "cmhgrid"), acts = add(panel, "div", null, "cmhacts");
  items.forEach(x => { const b = add(grid, "button"); b.type = "button"; b.dataset.cmh = x.id; add(b, "span", x.name); add(b, "small", ""); });
  const allOn = add(acts, "button", "모두 보이기", "wbtn"), allOff = add(acts, "button", "모두 감추기", "wbtn"), shut = add(acts, "button", "닫기", "wbtn on");
  [allOn, allOff, shut].forEach(b => { b.type = "button"; }); allOn.dataset.cmhall = "1"; allOff.dataset.cmhall = "0"; shut.dataset.cmhshut = "1";
  const foot = add(panel, "small", "");
  // 바로가기 줄(nav#cmpJump, cmpjump.js)이 있으면 그 앞, 없으면 비교 화면 바로 앞 — 화면(#view-compare) 안에는 넣지 않는다(compare.js 가 칸 순서를 바로 앞 형제로 맞추고, 넓은 화면은 grid 라서)
  const jump = document.getElementById("cmpJump"), at = jump && jump.parentNode === view.parentNode ? jump : view; at.before(bar); at.before(panel);

  const offNow = id => cmhOff(id, hidden, visit);
  function paint() {
    const offIds = items.map(x => x.id).filter(offNow), css = cmhCss(offIds) + cmhWideCss(cmhWidePlan(CMH_WIDE, offIds, CMH_WIDE_ROW)); if (veil.textContent !== css) veil.textContent = css;
    const peek = hidden.filter(id => visit[id]).length, t = cmhSum(items.length, hidden.length, peek); if (sum.textContent !== t) sum.textContent = t;
    if (bar.hidden !== view.hidden) bar.hidden = view.hidden;
    const show = open && !view.hidden; if (panel.hidden === show) panel.hidden = !show;
    if (btn.getAttribute("aria-expanded") !== String(show)) btn.setAttribute("aria-expanded", String(show));
    if (!show) return;
    [...grid.children].forEach(b => { const id = b.dataset.cmh, off = hidden.includes(id), s = off ? (visit[id] ? "감춤 · 잠깐 보이는 중" : "감춤") : "보임";
      if (b.getAttribute("aria-pressed") !== String(!off)) b.setAttribute("aria-pressed", String(!off)); if (b.lastChild.textContent !== s) b.lastChild.textContent = s; });
    allOn.disabled = !hidden.length; allOff.disabled = hidden.length === items.length;
    const f = "감춘 표는 이 화면에서 가리기만 합니다(계산·자료는 그대로, 다시 누르면 돌아옴). 위 바로가기 줄에서도 함께 빠집니다. \"찾기\"나 차트 탭의 \"비교 탭에서 관심종목 전체와 보기\"로 감춘 표에 가면 그때만 잠깐 보입니다. 관심종목에 따라 아직 만들어지지 않은 표는 켜 두어도 보이지 않습니다. "
      + (saveOk ? "고른 것은 이 기기에만 기억되며 다른 기기에서는 처음 모습(모두 보임)입니다." : "이 기기에 저장하지 못했습니다(화면을 닫으면 모두 보임으로 돌아감)."); if (foot.textContent !== f) foot.textContent = f;
  }
  // 표가 사라지거나 생기면 바로가기 줄(cmpjump.js)·넓은 화면 배치(ui.js)·접기 줄(cardfold.js)이 다시 재게 알린다
  const told = () => requestAnimationFrame(() => { try { window.dispatchEvent(new Event("resize")); } catch (e) {} });
  function setHidden(next) { hidden = next; Object.keys(visit).forEach(id => { if (!hidden.includes(id)) delete visit[id]; }); save(); paint(); told(); }
  // 감춘 표를 이번에만 보이게 한다(기억하지 않음). 실제로 바꿨으면 true
  function reveal(id) { if (!hidden.includes(id) || visit[id]) return false; visit[id] = 1; paint(); told(); return true; }

  btn.addEventListener("click", () => { open = !open; paint(); if (open) { const f = grid.querySelector("button"); if (f) f.focus({ preventScroll: true }); } });
  panel.addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.cmhshut) { open = false; paint(); btn.focus({ preventScroll: true }); return; }
    if (b.dataset.cmhall) { Object.keys(visit).forEach(id => { delete visit[id]; }); setHidden(b.dataset.cmhall === "1" ? [] : items.map(x => x.id)); return; }
    if (b.dataset.cmh) { const id = b.dataset.cmh; if (hidden.includes(id) && visit[id]) { delete visit[id]; } setHidden(cmhFlip(hidden, id, items)); }
  });
  window.cmhIsOff = id => offNow(id); window.cmhReveal = reveal; window.cmhHidden = () => hidden.slice();
  // 비교 탭으로 가는 길은 모두 compare.js 의 cddGoTo 를 지난다(cardfold.js 가 이미 한 번 감쌌다) → 감춘 표면 먼저 보이게 한다
  if (typeof window.cddGoTo === "function") { const prev = window.cddGoTo; window.cddGoTo = function (id = "cmpDdBox") { try { reveal(id); } catch (e) { /* 가리기만 못 풂 */ } return prev(id); }; }
  new MutationObserver(paint).observe(view, { attributes: true, attributeFilter: ["hidden"] });
  // 백업 되살리기(mybackup.js)나 다른 창에서 감춘 표가 바뀌면 다시 읽어 맞춘다
  addEventListener("storage", e => { if (e.key !== CMH_KEY && e.key !== null) return; try { hidden = cmhParse(localStorage.getItem(CMH_KEY), items); } catch (x) { return; } Object.keys(visit).forEach(id => { delete visit[id]; }); paint(); told(); });
  paint();
})();
