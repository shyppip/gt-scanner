// charthide.js — 차트 탭 "볼 칸 고르기" (2026-12-23 개발 작업, 로드맵 J). 비교 탭의 cmphide.js 와 짝이다.
// 차트 탭은 "기록" 칸이 28개라 길다. 안 보는 칸을 이 기기에서만 감춰 두고, 필요할 때 다시 켠다. 감춘 칸은 위 바로가기 줄에서도 빠진다(ui.js 가 높이 0 인 칸의 버튼을 스스로 감춘다).
// 칸이 많아 묶음 넷(내 돈으로 셈하기 · 등락과 흔들림 · 어떤 날 뒤 움직임 · 발표 날)으로 나눠 보이고, 묶음째로 한 번에 감추거나 보일 수 있다.
// 칸·계산·자료는 지우거나 바꾸지 않는다 — head 에 넣은 style 한 장(#id{display:none})으로 가리기만 한다. 이 파일을 빼면 예전처럼 모두 보인다. 커넥터·db 는 쓰지 않는다.
// 늘 보이는 것: 요약 · 실시간 차트 · 뉴스 · 신호(가능성 보기) · 지표 숫자 · 월별 수익률 — 이 파일은 cardfold.js 의 CF_CHART 에 있는 기록 칸만 다룬다.
// 감춘 칸으로 찾아가면("찾기", 즐겨찾기 — quickfind.js goFeat 가 cthReveal 을 부른다) 그 칸은 이번에만 잠깐 보인다(기억하지 않음 — 다시 열면 감춘 그대로).
// 고른 것은 localStorage "chart-hide-v1"(감춘 칸 id 배열)에만 남는다. 글자는 textContent 로만 넣는다.
// 칸 목록은 cardfold.js 의 CF_CHART 를 그대로 따른다 → 차트 탭에 칸을 더하면 CF_CHART 에만 넣어도 여기 "그 밖" 묶음에 나온다(긴 이름은 CTH_NAMES, 묶음은 CTH_GROUPS 에 한 줄).
// index.html 에서 cmphide.js 다음, quickfind.js 앞에 둔다(window.cmhIsOff 를 감싸 cardfold.js 의 "기록 칸 N개"가 감춘 칸을 세지 않게 한다).
// cthItems·cthParse·cthFlip·cthGroups·cthGroupFlip·cthOff·cthCss·cthSum·cthState 는 node 로 테스트할 수 있다.
const CTH_KEY = "chart-hide-v1";
const CTH_NAMES = { chartAvc: "평균 단가 계산기", chartDd: "낙폭·변동성", chartUd: "나스닥이 내린 날 · 오른 날", chartMv: "오늘 움직임, 평소와 견주면", chartEm: "실적 발표 때 움직임", chartKrw: "원화로 보면", chartDca: "매달 나눠 샀다면", chartStk: "연속 오른 날 · 내린 날", chartWkd: "요일별 하루 등락", chartMtn: "월말 · 만기 주 · 휴장 앞뒤",
  chartGap: "밤사이 갭 · 갭 메움", chartMav: "이동평균선과의 거리", chartVsp: "거래량 많았던 날 뒤 움직임", chartHil: "신고가 · 신저가 뒤 움직임", chartHold: "들고 있었다면", chartLev: "레버리지, 오래 들면", chartDsp: "날짜 골라 보기", chartRch: "위·아래, 어디에 먼저 닿았나", chartEcm: "경제 발표 날 움직임",
  chartDfp: "고점에서 떨어진 뒤", chartBst: "크게 오른 날을 놓쳤다면", chartRsl: "다른 종목과 나란히 놓으면", chartVrl: "요즘 흔들림, 예전과 견주면", chartDrg: "하루 안에서 얼마나 움직였나", chartWky: "한 주 단위로 보면", chartRsz: "RSI 가 높았던 날 · 낮았던 날 뒤", chartBdz: "볼린저 밴드 밖에서 끝난 날 뒤", chartMcx: "MACD 가 신호선을 넘은 날 뒤", chartYtd: "올해 들어 · 분기별로 보면", chartRtd: "등락 분포 — 어디까지가 흔했나", chartRkr: "수익과 흔들림을 함께 보면", chartBtr: "QQQ 와 함께 움직인 정도, 예전과 견주면", chartDcl: "날마다 등락 달력", chartFee: "사고팔 때 드는 비용", chartFlp: "다음 종가가 얼마면 지표가 바뀌나", chartTrl: "고점에서 떨어지면 팔았다면", chartVsd: "거래량은 어느 쪽에 실렸나", chartSqz: "잠잠했던 뒤, 크게 움직였나", chartStz: "여러 번 멈췄던 가격대", chartDvw: "가격과 RSI 가 엇갈린 뒤(다이버전스)", chartAvf: "그날부터 거래된 평균 가격", chartAdx: "추세가 강했던 날 · 약했던 날 뒤 (ADX)", chartCdl: "캔들 모양이 이랬던 날 뒤", chartBmv: "크게 오른 날 · 내린 날 뒤", chartNxd: "오른 날 · 내린 날 다음 날", chartMfz: "MFI(거래량 넣은 RSI)가 높았던 날 · 낮았던 날 뒤", chartPsr: "파라볼릭 SAR 이 뒤집힌 날 뒤", chartSkz: "스토캐스틱이 20 · 80 을 벗어난 날 뒤", chartCcz: "CCI 가 ±100 을 되돌아 넘은 날 뒤", chartAro: "아룬 위 · 아래 선이 엇갈린 날 뒤", chartKlt: "켈트너 채널 밖으로 나간 날 뒤", chartCmf: "차이킨 자금 흐름이 0 을 넘나든 날 뒤", chartObv: "거래량 누적이 평균선을 넘나든 날 뒤", chartRoc: "가격 변화율이 0 을 넘나든 날 뒤", chartIch: "일목 구름 위 · 아래로 나간 날 뒤", chartHak: "하이킨아시 봉 색이 바뀐 날 뒤", chartSpt: "슈퍼트렌드 선이 뒤집힌 날 뒤", chartDch: "돈치안 채널을 뚫은 날 뒤", chartVtx: "보텍스 VI+ · VI− 가 엇갈린 날 뒤", chartChp: "초피니스 지수가 선을 넘은 날 뒤", chartTrx: "TRIX 가 0 을 넘은 날 뒤", chartUoz: "얼티밋 오실레이터가 70 · 30 을 넘은 날 뒤", chartWrz: "윌리엄스 %R 이 −20 · −80 을 넘은 날 뒤" };
// 묶음 [이름, 칸 id 들]. 여기 없는 칸은 "그 밖" 묶음으로 간다
const CTH_GROUPS = [["내 돈으로 셈하기", ["chartAvc", "chartKrw", "chartDca", "chartHold", "chartLev", "chartDsp", "chartFee", "chartTrl"]],
  ["등락과 흔들림", ["chartDd", "chartUd", "chartMv", "chartStk", "chartWkd", "chartMtn", "chartGap", "chartRsl", "chartVrl", "chartDrg", "chartWky", "chartYtd", "chartRtd", "chartRkr", "chartBtr", "chartDcl", "chartFlp", "chartVsd", "chartAvf", "chartNxd"]],
  ["어떤 날 뒤 움직임", ["chartMav", "chartVsp", "chartHil", "chartRch", "chartDfp", "chartBst", "chartRsz", "chartBdz", "chartMcx", "chartSqz", "chartStz", "chartDvw", "chartAdx", "chartCdl", "chartBmv", "chartMfz", "chartPsr", "chartSkz", "chartCcz", "chartAro", "chartKlt", "chartCmf", "chartObv", "chartRoc", "chartIch", "chartHak", "chartSpt", "chartDch", "chartVtx", "chartChp", "chartTrx", "chartUoz", "chartWrz"]],
  ["발표 날", ["chartEm", "chartEcm"]]];
const CTH_REST = "그 밖";
// 기록 칸 목록 [[짧은 이름, id], …](CF_CHART) → 감출 수 있는 칸 [{id, short, name}] (화면 순서 그대로, 모양이 다른 줄·겹친 id 는 뺀다)
function cthItems(cards) {
  const out = [], seen = Object.create(null);
  (Array.isArray(cards) ? cards : []).forEach(c => {
    if (!Array.isArray(c) || typeof c[0] !== "string" || typeof c[1] !== "string" || !/^[A-Za-z][\w-]*$/.test(c[1]) || seen[c[1]]) return; seen[c[1]] = 1;
    out.push({ id: c[1], short: c[0], name: Object.prototype.hasOwnProperty.call(CTH_NAMES, c[1]) ? CTH_NAMES[c[1]] : c[0] });
  });
  return out;
}
// 저장된 글자 → 감춘 id 배열(목록 순서, 겹침 없음). 못 읽거나 목록에 없는 id 는 버린다
function cthParse(text, items) {
  let j = null; try { j = JSON.parse(text); } catch (e) { return []; }
  if (!Array.isArray(j)) return [];
  return items.map(x => x.id).filter(id => j.includes(id));
}
// 한 칸을 감춤 ↔ 보임으로 바꾼 새 배열(목록 순서). 목록에 없는 id 는 그대로 돌려준다
function cthFlip(hidden, id, items) {
  const ids = items.map(x => x.id); if (!ids.includes(id)) return hidden.slice();
  const on = hidden.includes(id); return ids.filter(x => (x === id ? !on : hidden.includes(x)));
}
// 칸 목록을 묶음으로 나눈다 → [{name, items:[…]}] (묶음 순서 그대로, 묶음 안은 화면 순서, 빈 묶음은 뺀다, 어디에도 없는 칸은 맨 뒤 "그 밖")
function cthGroups(items) {
  const used = Object.create(null), out = [];
  CTH_GROUPS.forEach(([name, ids]) => { const L = items.filter(x => ids.includes(x.id) && !used[x.id]); L.forEach(x => { used[x.id] = 1; }); if (L.length) out.push({ name, items: L }); });
  const rest = items.filter(x => !used[x.id]); if (rest.length) out.push({ name: CTH_REST, items: rest });
  return out;
}
// 묶음째로 바꾸기: 그 묶음이 하나라도 보이면 모두 감추고, 모두 감춰져 있으면 모두 보인다 → 새 배열(목록 순서)
function cthGroupFlip(hidden, ids, items) {
  const all = items.map(x => x.id), G = ids.filter(id => all.includes(id)); if (!G.length) return hidden.slice();
  const show = G.every(id => hidden.includes(id)); return all.filter(id => (G.includes(id) ? !show : hidden.includes(id)));
}
// 지금 가려야 하나: 감춘 칸이고, 이번에 찾아간 칸(visit)이 아닐 때
function cthOff(id, hidden, visit) { return hidden.includes(id) && !(visit && visit[id]); }
// 가릴 id 들 → style 글자. 없으면 빈 글자
function cthCss(ids) { return ids.length ? ids.map(id => "#" + id).join(",") + "{display:none!important}" : ""; }
// 맨 위 한 줄 안내. total = 감출 수 있는 칸 수, off = 감춘 칸 수, peek = 감췄지만 잠깐 보이는 칸 수
function cthSum(total, off, peek) {
  if (!total) return "";
  const a = !off ? "고를 수 있는 칸 " + total + "개 모두 보임" : off === total ? "고를 수 있는 칸 " + total + "개 모두 감춤" : "고를 수 있는 칸 " + total + "개 가운데 " + off + "개 감춤 · " + (total - off) + "개 보임";
  return a + (peek > 0 ? " (찾아간 칸 " + peek + "개는 잠깐 보이는 중)" : "");
}
// 버튼 아래 작은 글자. off = 감춤, peek = 잠깐 보이는 중, here = 지금 고른 종목에 이 칸이 있나
function cthState(off, peek, here) { return off ? (peek ? "감춤 · 잠깐 보이는 중" : "감춤") : here ? "보임" : "보임 · 이 종목엔 없는 칸"; }
if (typeof module !== "undefined") module.exports = { CTH_KEY, CTH_NAMES, CTH_GROUPS, CTH_REST, cthItems, cthParse, cthFlip, cthGroups, cthGroupFlip, cthOff, cthCss, cthSum, cthState };

if (typeof document !== "undefined" && typeof window !== "undefined") (function () {
  const view = document.getElementById("view-chart"); if (!view || typeof CF_CHART === "undefined") return;
  const items = cthItems(CF_CHART); if (!items.length) return;
  const groups = cthGroups(items), visit = {}; let hidden = [], saveOk = true, open = false, raf = 0;
  try { hidden = cthParse(localStorage.getItem(CTH_KEY), items); } catch (e) { saveOk = false; }
  const save = () => { try { localStorage.setItem(CTH_KEY, JSON.stringify(hidden)); saveOk = true; } catch (e) { saveOk = false; } };
  const $id = id => document.getElementById(id);
  const add = (to, tag, text, c) => { const x = document.createElement(tag); if (c) x.className = c; if (text != null) x.textContent = text; to.appendChild(x); return x; };
  const st = document.createElement("style");
  st.textContent = "#cthBar{display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px;font-size:13px;color:var(--soft)}#cthBar[hidden],#cthPanel[hidden]{display:none}#cthBar>span{flex:1 1 150px;min-width:0}#cthBar .wbtn{flex:0 0 auto}"
    + "#cthPanel{display:flex;flex-direction:column;gap:10px;background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:12px 14px}#cthPanel p{margin:0;font-size:13px;color:var(--soft)}"
    + "#cthPanel .cthhead{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:4px}#cthPanel .cthhead b{font-size:13.5px;font-weight:600;min-width:0}#cthPanel .cthhead .wbtn{flex:0 0 auto;min-height:36px;padding:5px 12px;font-size:12.5px}"
    + "#cthPanel .cthgrid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}@media (min-width:620px){#cthPanel .cthgrid{grid-template-columns:repeat(3,minmax(0,1fr))}}"
    + "#cthPanel .cthgrid button{display:flex;flex-direction:column;align-items:flex-start;justify-content:center;gap:1px;min-height:48px;padding:6px 10px;border:1px solid var(--soft);border-radius:10px;text-align:left;font-size:13px;color:var(--ink);background:var(--bg);min-width:0;overflow-wrap:anywhere}"
    + "#cthPanel .cthgrid button small{font-size:11.5px;color:var(--up)}#cthPanel .cthgrid button[data-here=\"0\"] small{color:var(--muted)}#cthPanel .cthgrid button[aria-pressed=false]{border-color:var(--line);border-style:dashed;color:var(--muted)}#cthPanel .cthgrid button[aria-pressed=false] small{color:var(--ma5)}"
    + "#cthPanel .cthacts{display:flex;flex-wrap:wrap;gap:8px}#cthPanel .wbtn:disabled{opacity:.45}#cthPanel>small{font-size:12px;color:var(--muted);line-height:1.5}";
  document.head.appendChild(st);
  const veil = document.createElement("style"); veil.id = "cthVeil"; document.head.appendChild(veil);   // 가리는 규칙만 따로 — 고를 때마다 이 한 장만 바꾼다

  const bar = document.createElement("div"); bar.id = "cthBar"; bar.hidden = true;
  const sum = add(bar, "span"), btn = add(bar, "button", "볼 칸 고르기", "wbtn"); btn.type = "button"; btn.id = "cthBtn"; btn.setAttribute("aria-expanded", "false"); btn.setAttribute("aria-controls", "cthPanel");
  const panel = document.createElement("div"); panel.id = "cthPanel"; panel.hidden = true; panel.setAttribute("role", "group"); panel.setAttribute("aria-label", "차트 탭에서 볼 칸 고르기");
  add(panel, "p", "누르면 그 칸을 감추거나 다시 보입니다. 요약 · 실시간 차트 · 뉴스 · 신호 · 지표 · 월별 수익률은 늘 보입니다.");
  const cells = [], heads = [];
  groups.forEach(g => {
    const h = add(panel, "div", null, "cthhead"); add(h, "b", g.name + " · " + g.items.length + "칸"); const gb = add(h, "button", "", "wbtn"); gb.type = "button"; gb.dataset.cthgroup = g.name; heads.push([gb, g]);
    const grid = add(panel, "div", null, "cthgrid"); g.items.forEach(x => { const b = add(grid, "button"); b.type = "button"; b.dataset.cth = x.id; add(b, "span", x.name); add(b, "small", ""); cells.push(b); });
  });
  const acts = add(panel, "div", null, "cthacts"), allOn = add(acts, "button", "모두 보이기", "wbtn"), allOff = add(acts, "button", "모두 감추기", "wbtn"), shut = add(acts, "button", "닫기", "wbtn on");
  [allOn, allOff, shut].forEach(b => { b.type = "button"; }); allOn.dataset.cthall = "1"; allOff.dataset.cthall = "0"; shut.dataset.cthshut = "1";
  const foot = add(panel, "small", "");

  const offNow = id => cthOff(id, hidden, visit);
  // 지금 고른 종목에 이 칸이 그려져 있나(레버리지 칸은 SOXL·RAM 에만, 실적 칸은 주식에만 있다). 가려져 있어도 칸은 남아 있으므로 알 수 있다
  const here = id => { const x = $id(id); return !!(x && !x.hidden && x.firstElementChild); };
  // 자리: cardfold.js 의 "기록 칸 N개" 줄(#cfBar-chart) 바로 앞. 그 줄이 아직 없으면 첫 기록 칸 앞. 기록 칸이 하나도 없으면(종목을 불러오는 중) 감춘다
  // cardfold.js 는 자기 줄을 첫 기록 칸 "바로 앞"에 두므로 그 사이에는 끼우지 않는다(끼우면 서로 자리를 뺏는다)
  function place() {
    const cf = $id("cfBar-chart"), at = cf && cf.parentNode === view ? cf : items.map(x => $id(x.id)).find(x => x && x.parentNode === view);
    if (!at) return false;
    if (panel.nextElementSibling !== at) at.before(panel); if (bar.nextElementSibling !== panel) panel.before(bar);
    return true;
  }
  function paint() {
    const css = cthCss(items.map(x => x.id).filter(offNow)); if (veil.textContent !== css) veil.textContent = css;
    const ok = place(); if (bar.hidden !== !ok) bar.hidden = !ok;
    const peek = hidden.filter(id => visit[id]).length, t = cthSum(items.length, hidden.length, peek); if (sum.textContent !== t) sum.textContent = t;
    const show = open && ok; if (panel.hidden === show) panel.hidden = !show;
    if (btn.getAttribute("aria-expanded") !== String(show)) btn.setAttribute("aria-expanded", String(show));
    if (!show) return;
    cells.forEach(b => { const id = b.dataset.cth, off = hidden.includes(id), h = here(id), s = cthState(off, !!visit[id], h);
      if (b.getAttribute("aria-pressed") !== String(!off)) b.setAttribute("aria-pressed", String(!off)); if (b.dataset.here !== (h ? "1" : "0")) b.dataset.here = h ? "1" : "0"; if (b.lastChild.textContent !== s) b.lastChild.textContent = s; });
    heads.forEach(([gb, g]) => { const n = g.items.filter(x => hidden.includes(x.id)).length, t2 = n === g.items.length ? "묶음 보이기" : "묶음 감추기"; if (gb.textContent !== t2) gb.textContent = t2;
      const lab = g.name + " 묶음 " + g.items.length + "칸 " + (n === g.items.length ? "모두 보이기" : "모두 감추기"); if (gb.getAttribute("aria-label") !== lab) gb.setAttribute("aria-label", lab); });
    allOn.disabled = !hidden.length; allOff.disabled = hidden.length === items.length;
    const f = "감춘 칸은 이 화면에서 가리기만 합니다(계산·자료는 그대로, 다시 누르면 돌아옴). 위 바로가기 줄에서도 함께 빠집니다. \"찾기\"나 즐겨찾기로 감춘 칸에 가면 그때만 잠깐 보입니다. \"이 종목엔 없는 칸\"은 지금 고른 종목에 해당하지 않아 켜 두어도 보이지 않는 칸입니다(예: 레버리지 칸은 SOXL·RAM 에만). "
      + (saveOk ? "고른 것은 이 기기에만 기억되며 모든 종목에 똑같이 적용됩니다. 다른 기기에서는 처음 모습(모두 보임)입니다." : "이 기기에 저장하지 못했습니다(화면을 닫으면 모두 보임으로 돌아감)."); if (foot.textContent !== f) foot.textContent = f;
  }
  // 칸이 사라지거나 생기면 바로가기 줄(ui.js)·"자세히" 버튼(ui.js)·접기 줄(cardfold.js)이 다시 재게 알린다
  const told = () => requestAnimationFrame(() => { try { window.dispatchEvent(new Event("resize")); window.dispatchEvent(new Event("scroll")); } catch (e) {} });
  function setHidden(next) { hidden = next; Object.keys(visit).forEach(id => { if (!hidden.includes(id)) delete visit[id]; }); save(); paint(); told(); }
  // 감춘 칸을 이번에만 보이게 한다(기억하지 않음). 실제로 바꿨으면 true
  function reveal(id) { if (!hidden.includes(id) || visit[id]) return false; visit[id] = 1; paint(); told(); return true; }

  btn.addEventListener("click", () => { open = !open; paint(); if (open) { const f = panel.querySelector(".cthgrid button"); if (f) f.focus({ preventScroll: true }); } });
  panel.addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.cthshut) { open = false; paint(); btn.focus({ preventScroll: true }); return; }
    if (b.dataset.cthall) { Object.keys(visit).forEach(id => { delete visit[id]; }); setHidden(b.dataset.cthall === "1" ? [] : items.map(x => x.id)); return; }
    if (b.dataset.cthgroup) { const g = groups.find(x => x.name === b.dataset.cthgroup); if (g) { g.items.forEach(x => { delete visit[x.id]; }); setHidden(cthGroupFlip(hidden, g.items.map(x => x.id), items)); } return; }
    if (b.dataset.cth) { const id = b.dataset.cth; if (hidden.includes(id) && visit[id]) { delete visit[id]; } setHidden(cthFlip(hidden, id, items)); }
  });
  window.cthIsOff = id => offNow(id); window.cthReveal = reveal; window.cthHidden = () => hidden.slice();
  // cardfold.js 는 "기록 칸 N개"를 셀 때 window.cmhIsOff(id) 가 참인 칸을 뺀다(cmphide.js 가 만든 길) → 차트 칸도 같은 길로 알린다. cmphide.js 가 없어도 된다
  const prevOff = typeof window.cmhIsOff === "function" ? window.cmhIsOff : null;
  window.cmhIsOff = id => (prevOff ? !!prevOff(id) : false) || offNow(id);
  // 종목이 바뀌면 칸이 다시 그려지고(없던 칸이 생기거나 사라짐) cardfold.js 의 줄이 생긴다 → 자리와 "이 종목엔 없는 칸" 표시를 다시 맞춘다(한 프레임에 한 번)
  const ask = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; try { paint(); } catch (e) { /* 표시만 못 함. 칸은 그대로 */ } }); };
  new MutationObserver(ask).observe(view, { childList: true, attributes: true, attributeFilter: ["hidden"], subtree: true });
  // 백업 되살리기(mybackup.js)나 다른 창에서 감춘 칸이 바뀌면 다시 읽어 맞춘다
  addEventListener("storage", e => { if (e.key !== CTH_KEY && e.key !== null) return; try { hidden = cthParse(localStorage.getItem(CTH_KEY), items); } catch (x) { return; } Object.keys(visit).forEach(id => { delete visit[id]; }); paint(); told(); });
  paint();
})();
