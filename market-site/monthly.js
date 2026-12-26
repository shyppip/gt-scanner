// monthly.js — 차트 탭 "월별 수익률" 칸 (2026-12-19 23:30 개발 작업).
// 지금 보는 종목의 저장된 확정 일봉 종가(분할 조정, 배당 미반영)로 달마다 얼마나 오르내렸는지를 달(세로) × 해(가로) 표로 보인다.
// 달 수익률 = 그 달 마지막 종가 ÷ 앞 달 마지막 종가 − 1. 시세가 시작된 첫 달은 앞 달 종가가 없어 "첫 종가부터"(부분), 끝 달은 그 달이 끝나기 전이면 "DD일까지"(부분).
// 해 수익률도 같은 방식(그 해 마지막 종가 ÷ 앞 해 마지막 종가 − 1). 같은 달 QQQ 값이 있으면 견줌 수를 센다.
// 버튼으로 붙인 장중 봉(live, 확정 전)은 계산에서 뺀다. 값은 모두 textContent 로 넣는다. 지난 기록일 뿐 계절성·예측·추천이 아니다.
// 계산만 하는 monReturns·monYears·monSummary·monLastWeekday 는 node 로 require 해서 테스트할 수 있다. app.js 가 render() 끝에서 paintCards() 로 monSteps 를 그린다.

// 그 달(YYYY-MM)의 마지막 평일 날짜(YYYY-MM-DD). 미국 휴장일은 보지 않는다.
function monLastWeekday(ym) {
  const y = +ym.slice(0, 4), m = +ym.slice(5, 7), d = new Date(Date.UTC(y, m, 0));   // 그 달 마지막 날
  while (d.getUTCDay() === 0 || d.getUTCDay() === 6) d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}
// rows: 오래된 날이 앞인 [{d,c,live?}] → [{ym, ret, partial:"first"|"open"|"", from, to, startC, endC}] (오래된 달이 앞)
function monReturns(rows) {
  const ok = (rows || []).filter(r => r && !r.live && typeof r.d === "string" && r.c > 0);
  const out = [];
  let prevEnd = null;
  for (let i = 0; i < ok.length; i++) {
    const ym = ok[i].d.slice(0, 7);
    if (i + 1 < ok.length && ok[i + 1].d.slice(0, 7) === ym) continue;   // 그 달 마지막 행에서만
    let j = i; while (j > 0 && ok[j - 1].d.slice(0, 7) === ym) j--;
    const first = ok[j], last = ok[i];
    const base = prevEnd ? prevEnd.c : first.c;
    let partial = prevEnd ? "" : "first";
    if (i === ok.length - 1 && last.d < monLastWeekday(ym)) partial = partial || "open";
    out.push({ ym, ret: last.c / base - 1, partial, from: prevEnd ? prevEnd.d : first.d, to: last.d, startC: base, endC: last.c });
    prevEnd = last;
  }
  return out;
}
// 해마다 {y, ret, partial, from, to}
function monYears(rows) {
  const ok = (rows || []).filter(r => r && !r.live && typeof r.d === "string" && r.c > 0), out = [];
  let prevEnd = null;
  for (let i = 0; i < ok.length; i++) {
    const y = ok[i].d.slice(0, 4);
    if (i + 1 < ok.length && ok[i + 1].d.slice(0, 4) === y) continue;
    let j = i; while (j > 0 && ok[j - 1].d.slice(0, 4) === y) j--;
    const first = ok[j], last = ok[i], base = prevEnd ? prevEnd.c : first.c;
    let partial = prevEnd ? "" : "first";
    if (i === ok.length - 1 && last.d < monLastWeekday(y + "-12")) partial = partial || "open";
    out.push({ y, ret: last.c / base - 1, partial, from: prevEnd ? prevEnd.d : first.d, to: last.d });
    prevEnd = last;
  }
  return out;
}
// 요약: 완성된 달(부분 아님)만 센다. ref(QQQ 의 monReturns)가 있으면 같은 완성된 달끼리 견준다.
function monSummary(months, ref) {
  const full = (months || []).filter(m => !m.partial);
  if (!full.length) return { n: 0 };
  const up = full.filter(m => m.ret > 0).length;
  const best = full.reduce((a, b) => b.ret > a.ret ? b : a), worst = full.reduce((a, b) => b.ret < a.ret ? b : a);
  const s = { n: full.length, up, best, worst, beat: null, both: 0 };
  if (ref) {
    const rm = {}; ref.filter(m => !m.partial).forEach(m => { rm[m.ym] = m.ret; });
    const both = full.filter(m => rm[m.ym] != null);
    s.both = both.length; s.beat = both.filter(m => m.ret > rm[m.ym]).length;
  }
  return s;
}
if (typeof module !== "undefined") module.exports = { monLastWeekday, monReturns, monYears, monSummary };

const MON_NAMES = ["1월", "2월", "3월", "4월", "5월", "6월", "7월", "8월", "9월", "10월", "11월", "12월"];
const monPct = v => (v < 0 ? "\u2212" : v > 0 ? "+" : "") + Math.abs(v * 100).toFixed(1) + "%";
const monYm = ym => ym.slice(2, 4) + "/" + ym.slice(5, 7);

function paintMonCard() {
  if (typeof document === "undefined" || typeof books === "undefined" || typeof state === "undefined") return;
  const note = document.getElementById("statNote"); if (!note) return;
  let box = document.getElementById("chartMon");
  if (!box) {
    const st = document.createElement("style");
    // 2026-12-27 07:31 개발 작업: "부분"·"DD일까지"·"진행 중" 글을 숫자 오른쪽 10.5px → 숫자 아래 줄 11.5px(휴대폰에서 읽기 쉽고 칸 폭이 숫자만큼으로 줄어듦)
    st.textContent = ".cmon{background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:12px 14px;font-size:13px}.cmon[hidden]{display:none}"
      + ".cmon>summary{cursor:pointer;list-style:none;display:flex;flex-direction:column;gap:4px;min-height:40px;justify-content:center}.cmon>summary::-webkit-details-marker{display:none}"
      + ".cmon>summary b{font-size:13.5px;font-weight:600}.cmon>summary b::after{content:' ▾';color:var(--muted);font-weight:400}.cmon[open]>summary b::after{content:' ▴'}"
      + ".cmon>summary span{color:var(--soft);overflow-wrap:anywhere}.cmon p{margin:8px 0 0;color:var(--soft);overflow-wrap:anywhere}.cmon small{display:block;margin-top:8px;font-size:11.5px;color:var(--muted);overflow-wrap:anywhere}"
      + ".cmonw{overflow-x:auto;margin-top:10px}.cmon table{border-collapse:collapse;width:100%;font-size:12.5px}.cmon th{color:var(--muted);font-weight:500;text-align:right;padding:5px 6px;white-space:nowrap}.cmon th:first-child{text-align:left}"
      + ".cmon td{text-align:right;padding:5px 6px;border-top:1px solid var(--line);white-space:nowrap}.cmon td em{display:block;font-style:normal;color:var(--muted);font-size:11.5px;line-height:1.25;margin-top:1px;white-space:nowrap}.cmon td.cmz{color:var(--muted)}"
      + ".cmon tr.cmy td{border-top:2px solid var(--line);font-weight:600}.cmon td.cmb{background:rgba(55,211,154,.13)}.cmon td.cmx{background:rgba(255,122,122,.13)}";
    document.head.appendChild(st);
    box = document.createElement("details"); box.id = "chartMon"; box.className = "cmon"; box.setAttribute("aria-label", "이 종목의 월별 수익률");
    try { box.open = localStorage.getItem("chart-mon-open") === "1"; } catch (e) { /* 저장소를 못 쓰면 접어 둠 */ }
    box.addEventListener("toggle", () => { try { localStorage.setItem("chart-mon-open", box.open ? "1" : "0"); } catch (e) { /* 기억 못 해도 동작 */ } });
  }
  const dd = document.getElementById("chartDd"), foot = document.getElementById("foot");   // 낙폭·변동성 칸 다음, 출처 줄(#foot) 바로 앞
  const anchor = dd && dd.parentNode === note.parentNode ? dd : null;
  if (anchor) { if (anchor.nextElementSibling !== box) anchor.after(box); }
  else if (foot && foot.parentNode === note.parentNode) { if (box.nextElementSibling !== foot) foot.before(box); }
  else if (!box.parentNode) note.after(box);
  const sym = state.sym, b = sym ? books[sym] : null;
  if (!b || !b.rows) { box.hidden = true; return; }
  const ms = monReturns(b.rows), ys = monYears(b.rows);
  const ref = sym !== "QQQ" && books.QQQ && books.QQQ.rows ? monReturns(books.QQQ.rows) : null;
  const s = monSummary(ms, ref);
  box.hidden = false; box.textContent = "";
  const add = (parent, tag, text, cls) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; parent.appendChild(x); return x; };
  const sum = add(box, "summary");
  add(sum, "b", "월별 수익률 · " + sym);
  if (!ms.length) { add(sum, "span", "저장된 시세가 없어 계산할 수 없습니다."); return; }
  add(sum, "span", s.n ? "완성된 " + s.n + "개월 중 오른 달 " + s.up + "개 · 가장 좋은 달 " + monYm(s.best.ym) + " " + monPct(s.best.ret) + " · 가장 나쁜 달 " + monYm(s.worst.ym) + " " + monPct(s.worst.ret)
    : "완성된 달이 아직 없습니다(시세 " + ms.length + "개월 모두 부분 달).");
  // 표: 달(세로) × 해(가로), 맨 아래 해 수익률
  const years = ys.map(y => y.y), byKey = {}; ms.forEach(m => { byKey[m.ym] = m; });
  const best = s.n ? s.best.ym : "", worst = s.n ? s.worst.ym : "";
  const wrap = add(box, "div", null, "cmonw"), tb = add(wrap, "table");
  const hr = add(add(tb, "thead"), "tr"); add(hr, "th", "달").scope = "col"; years.forEach(y => { add(hr, "th", y).scope = "col"; });
  const body = add(tb, "tbody");
  MON_NAMES.forEach((name, i) => {
    const mm = String(i + 1).padStart(2, "0");
    if (!years.some(y => byKey[y + "-" + mm])) return;   // 어느 해에도 없는 달은 줄을 만들지 않음
    const tr = add(body, "tr"); add(tr, "th", name).scope = "row";
    years.forEach(y => {
      const m = byKey[y + "-" + mm];
      if (!m) { add(tr, "td", "–", "cmz"); return; }
      const td = add(tr, "td", monPct(m.ret), "num " + (m.ret < 0 ? "down" : m.ret > 0 ? "up" : "") + (m.ym === best ? " cmb" : m.ym === worst ? " cmx" : ""));
      if (m.partial) add(td, "em", m.partial === "first" ? "부분" : m.to.slice(8) + "일까지");
      td.title = m.from + " 종가 " + m.startC.toFixed(2) + " → " + m.to + " 종가 " + m.endC.toFixed(2);
    });
  });
  const yr = add(body, "tr", null, "cmy"); add(yr, "th", "그 해").scope = "row";
  ys.forEach(y => { const td = add(yr, "td", monPct(y.ret), "num " + (y.ret < 0 ? "down" : y.ret > 0 ? "up" : "")); if (y.partial) add(td, "em", y.partial === "first" ? "부분" : "진행 중"); });
  if (ref && s.both) add(box, "p", "같은 달 QQQ(나스닥 100 추종 ETF)보다 더 오른(덜 내린) 달: 완성된 " + s.both + "개월 중 " + s.beat + "개월.");
  const firstM = ms[0], lastM = ms[ms.length - 1];
  add(box, "small", "기간 " + firstM.from + " ~ " + lastM.to + ". 저장된 확정 일봉 종가(분할 조정, 배당 미반영) 기준. 달 수익률 = 그 달 마지막 종가 ÷ 앞 달 마지막 종가 − 1. "
    + "'부분' = 시세가 그 달 중간부터 있어 그 달 첫 종가부터 잰 값, 'DD일까지'·'진행 중' = 그 달·해가 아직 끝나지 않아 마지막 저장 종가까지 잰 값(완성된 달 수·가장 좋은/나쁜 달에서는 뺌). "
    + "초록·빨강 바탕 = 완성된 달 중 가장 좋은 달·나쁜 달. 같은 달 몇 해치밖에 없어 '몇 월에 잘 오른다' 같은 계절성을 말할 근거가 아닙니다. 지난 기록이며 앞으로도 같다는 뜻이 아니고, 매수·매도 추천이 아닙니다.");
}
// 차트 아래 기록 칸 묶음(2026-12-26). 칸마다 js 파일이 "const prev = window.paintChartMon; window.paintChartMon = function () { prev(); 내 칸 그리기 }" 로 이어 붙인다. 그 방식은 그대로 두고,
// 붙을 때마다 monSteps 에 한 걸음씩 모아 app.js 의 paintCards 가 몇 칸씩 끊어 그릴 수 있게 한다. 걸음 안에서 부르는 prev() 는 아무것도 하지 않으므로 한 걸음 = 그 파일의 칸 하나다.
// paintChartMon() 을 밖에서 부르면 예전처럼 모든 칸을 차례로 한 번에 그린다.
const monSteps = [];
let monInside = false;
function monStep(s) { if (monInside) return; monInside = true; try { s.run(); } catch (e) { /* 이 칸이 실패해도 차트와 다른 칸은 그대로 */ } finally { monInside = false; } }
if (typeof document !== "undefined") {
  const all = () => { if (!monInside) monSteps.forEach(monStep); };
  monSteps.push({ run: paintMonCard, ids: [] });
  Object.defineProperty(window, "paintChartMon", { configurable: true, get: () => all, set: f => { if (typeof f === "function" && f !== all) monSteps.push({ run: f, ids: [] }); } });
  monStep(monSteps[0]);
}

// ───── 비교 탭: 관심종목 전체 "월별 수익률 견주기" (2026-12-19 23:50 개발 작업, 23:33 회차 남은 일 ③) ─────
// 위 monReturns 와 같은 계산으로 종목(세로) × 최근 달(가로) 표를 만든다. 달마다 가장 많이 오른 종목 칸을 굵게, 맨 아래에 그 달의 가운데 값.
// 마지막 칸 "QQQ보다" = 보이는 달 가운데 완성된 달만 세어 같은 달 QQQ 보다 더 오른(덜 내린) 달 수. 머리글(달)을 누르면 그 달 값 순서로 줄을 세운다(순위·추천이 아님).
// 계산만 하는 cmpMonGrid·cmpMonSort·cmpMonPickK 는 node 로 require 해서 테스트할 수 있다. compare.js 의 renderCompare() 끝에서 cmpMonRender() 를 부른다.
const CMP_MON_CHOICES = [6, 12], CMP_MON_K = 6;
const cmpMon = { k: CMP_MON_K, sortKey: "order", sortDir: -1 };
function cmpMonPickK(v) { const n = Number(v); return v !== null && v !== "" && CMP_MON_CHOICES.indexOf(n) >= 0 ? n : CMP_MON_K; }
// bookMap: {sym: {rows}}, syms: 보일 순서, k: 최근 달 수 → {months:[ym…](오래된 달이 앞), rows:[{sym, i, cells:{ym:m}, beat, both}], med:{ym:값|null}, best:{ym:sym}}
function cmpMonGrid(bookMap, syms, k) {
  const per = {}, all = new Set();
  (syms || []).forEach(s => { const b = bookMap && bookMap[s]; if (!b || !b.rows) return; const ms = monReturns(b.rows); per[s] = {}; ms.forEach(m => { per[s][m.ym] = m; all.add(m.ym); }); });
  const months = [...all].sort().slice(-Math.max(1, k || CMP_MON_K));
  if (!per.QQQ && bookMap && bookMap.QQQ && bookMap.QQQ.rows) { per.QQQ = {}; monReturns(bookMap.QQQ.rows).forEach(m => { per.QQQ[m.ym] = m; }); }   // 표에 QQQ 가 없어도(고른 종목만 볼 때) 견줌 기준으로만 쓴다
  const ref = per.QQQ || null, rows = [];
  (syms || []).forEach((s, i) => {
    if (!per[s]) return;
    const cells = {}; months.forEach(ym => { if (per[s][ym]) cells[ym] = per[s][ym]; });
    let beat = null, both = 0;
    if (ref && s !== "QQQ") { beat = 0; months.forEach(ym => { const a = cells[ym], q = ref[ym]; if (a && q && !a.partial && !q.partial) { both++; if (a.ret > q.ret) beat++; } }); }
    rows.push({ sym: s, i, cells, beat, both });
  });
  const med = {}, best = {};
  months.forEach(ym => {
    const v = rows.map(r => r.cells[ym]).filter(Boolean).map(m => m.ret).sort((a, b) => a - b);
    med[ym] = v.length ? (v.length % 2 ? v[(v.length - 1) / 2] : (v[v.length / 2 - 1] + v[v.length / 2]) / 2) : null;
    let top = null; rows.forEach(r => { const m = r.cells[ym]; if (m && (!top || m.ret > top.ret)) top = { ret: m.ret, sym: r.sym }; });
    best[ym] = top && rows.filter(r => r.cells[ym]).length > 1 ? top.sym : null;
  });
  return { months, rows, med, best };
}
// "가운데 값" 줄을 보일지: 표의 종목 수가 2개 이상일 때만(1개면 그 종목 값을 되풀이할 뿐, 0개면 빈 줄)
function cmpMonShowMed(n) { return Number(n) >= 2; }
// key: "order" | ym | "beat". 값 없는 줄은 항상 아래.
function cmpMonSort(rows, key, dir) {
  const val = r => key === "beat" ? (r.both ? r.beat / r.both : null) : r.cells[key] ? r.cells[key].ret : null;
  return rows.slice().sort((a, b) => {
    if (key === "order") return a.i - b.i;
    const x = val(a), y = val(b);
    if (x == null || y == null) return x == null ? (y == null ? a.i - b.i : 1) : -1;
    return (x - y) * dir || a.i - b.i;
  });
}
if (typeof module !== "undefined") module.exports = Object.assign(module.exports || {}, { cmpMonPickK, cmpMonGrid, cmpMonSort, cmpMonShowMed });

function cmpMonBox() {
  if (typeof document === "undefined") return null;
  const foot = document.getElementById("cmpFoot"); if (!foot) return null;
  let box = document.getElementById("cmpMonBox");
  if (!box) {
    try { cmpMon.k = cmpMonPickK(localStorage.getItem("cmp-mon-k")); } catch (e) { cmpMon.k = CMP_MON_K; }
    box = document.createElement("section"); box.id = "cmpMonBox"; box.setAttribute("aria-label", "월별 수익률 견주기");
    const st = document.createElement("style");
    st.textContent = "#cmpMonBox{display:flex;flex-direction:column;gap:10px;min-width:0}#cmpMonBox .dsh{margin:8px 0 -2px;font-size:15px}#cmpMonSpan{align-self:flex-start}#cmpMonSpan button{min-height:36px}"
      + "#cmpMonWrap{overflow-x:auto;background:var(--panel);border-radius:16px;max-width:100%}#cmpMonTable{border-collapse:collapse;font-size:12.5px;width:100%;min-width:100%}"
      + "#cmpMonTable th,#cmpMonTable td{white-space:nowrap;text-align:right;border-bottom:1px solid var(--line);font-weight:500}#cmpMonTable tbody tr:last-child th,#cmpMonTable tbody tr:last-child td{border-bottom:0}"
      + "#cmpMonTable thead th{padding:0;vertical-align:bottom}#cmpMonTable thead th button{width:100%;min-height:44px;padding:8px 7px 8px 4px;font-size:11.5px;color:var(--soft);text-align:right;line-height:1.25}#cmpMonTable thead th button small{display:block;font-size:11px;color:var(--muted);font-weight:400}"
      + "#cmpMonTable thead th[aria-sort] button{color:var(--ink);font-weight:600}#cmpMonTable th:first-child{position:sticky;left:0;background:var(--panel);z-index:1;text-align:left}#cmpMonTable thead th:first-child button{text-align:left;padding-left:12px}"
      + "#cmpMonTable tbody th .go{padding:9px 6px 9px 12px;white-space:nowrap}#cmpMonTable td{padding:9px 7px 9px 4px}#cmpMonTable td.cmtop{font-weight:700;box-shadow:inset 0 -2px 0 currentColor}"
      + "#cmpMonTable td em{display:block;font-style:normal;font-size:11.5px;line-height:1.25;margin-top:1px;color:var(--muted);font-family:var(--body)}#cmpMonTable td.cmz{color:var(--muted)}#cmpMonTable tr.cmmed th,#cmpMonTable tr.cmmed td{color:var(--muted);font-size:12px;border-top:2px solid var(--line)}#cmpMonTable tr.cmmed th{padding:9px 6px 9px 12px;font-weight:500}";
    box.appendChild(st);
    const add = (tag, id, cls, text) => { const x = document.createElement(tag); if (id) x.id = id; if (cls) x.className = cls; if (text != null) x.textContent = text; box.appendChild(x); return x; };
    add("h2", "", "dsh", "월별 수익률 견주기");
    const seg = add("div", "cmpMonSpan", "seg"); seg.setAttribute("role", "group"); seg.setAttribute("aria-label", "월별 수익률 보일 달 수");
    CMP_MON_CHOICES.forEach(n => { const b = document.createElement("button"); b.type = "button"; b.dataset.monk = String(n); b.textContent = "최근 " + n + "개월"; seg.appendChild(b); });
    if (typeof cmpScopeSeg === "function") box.appendChild(cmpScopeSeg("cmpMonScope", "월별 수익률"));   // 종목 범위(compare.js, 낙폭·변동성 표와 같은 값)
    add("p", "cmpMonSum", "foot");
    const wrap = add("div", "cmpMonWrap"); wrap.appendChild(Object.assign(document.createElement("table"), { id: "cmpMonTable" })).setAttribute("aria-label", "종목별 달마다 오르내린 폭");
    add("p", "cmpMonFoot", "foot");
    box.addEventListener("click", e => {
      const b = e.target.closest("#cmpMonSpan button[data-monk]");
      if (b) { cmpMon.k = cmpMonPickK(b.dataset.monk); try { localStorage.setItem("cmp-mon-k", String(cmpMon.k)); } catch (e2) { /* 기억 못 해도 동작 */ } cmpMonRender(); return; }
      const s = e.target.closest("#cmpMonTable [data-msort]");
      if (s) { const key = s.dataset.msort; if (key === "order") cmpMon.sortKey = "order"; else if (cmpMon.sortKey === key) cmpMon.sortDir *= -1; else { cmpMon.sortKey = key; cmpMon.sortDir = -1; } cmpMonRender(true); }
    });
  }
  const anchor = document.getElementById("cmpDdBox") || document.getElementById("cmpRelBox") || document.getElementById("cmp24Box") || foot;   // 늘 "낙폭·변동성" 다음(맨 아래)
  if (box.previousElementSibling !== anchor) anchor.after(box);
  return box;
}
function cmpMonRender(keepScroll) {   // keepScroll: 머리글로 줄만 다시 세울 때는 옆으로 민 위치를 그대로 둔다
  if (typeof books === "undefined" || typeof order === "undefined" || !cmpMonBox()) return;
  const cell = (tag, text, cls) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; return x; };
  document.querySelectorAll("#cmpMonSpan button").forEach(b => b.setAttribute("aria-pressed", String(+b.dataset.monk === cmpMon.k)));
  const scoped = typeof cmpScopeNow === "function", syms = scoped ? cmpScopeNow() : order.filter(s => books[s] && books[s].rows), g = cmpMonGrid(books, syms, cmpMon.k), t = document.getElementById("cmpMonTable"); t.textContent = "";
  if (cmpMon.sortKey !== "order" && cmpMon.sortKey !== "beat" && g.months.indexOf(cmpMon.sortKey) < 0) cmpMon.sortKey = "order";
  const hasRef = g.rows.some(r => r.beat != null);
  const hr = document.createElement("tr");
  const head = (key, label, sub, aria) => { const th = cell("th"), bt = cell("button"), on = cmpMon.sortKey === key && key !== "order"; th.scope = "col"; bt.type = "button"; bt.dataset.msort = key;
    bt.appendChild(document.createTextNode(label + (on ? (cmpMon.sortDir > 0 ? " ▲" : " ▼") : ""))); if (sub) bt.appendChild(cell("small", sub)); bt.setAttribute("aria-label", aria);
    if (on) th.setAttribute("aria-sort", cmpMon.sortDir > 0 ? "ascending" : "descending"); th.appendChild(bt); hr.appendChild(th); };
  head("order", "종목", "", "내 순서로 되돌리기");
  g.months.forEach(ym => head(ym, monYm(ym), "", monYm(ym) + " 수익률 순으로 정렬"));
  if (hasRef) head("beat", "QQQ보다", "나은 달", "QQQ 보다 나은 달 비율 순으로 정렬");
  t.appendChild(document.createElement("thead")).appendChild(hr);
  const tb = t.appendChild(document.createElement("tbody"));
  cmpMonSort(g.rows, cmpMon.sortKey, cmpMon.sortDir).forEach(r => {
    const tr = document.createElement("tr"), th = document.createElement("th"); th.scope = "row";
    const go = cell("button", null, "go"); go.type = "button"; go.dataset.open = r.sym;
    const dot = document.createElement("i"); try { dot.style.background = cmpColor(r.sym); } catch (e) {} go.appendChild(dot); go.appendChild(document.createTextNode(r.sym));
    if (books[r.sym].type === "etf") go.appendChild(cell("em", "ETF"));
    th.appendChild(go); tr.appendChild(th);
    g.months.forEach(ym => {
      const m = r.cells[ym];
      if (!m) { tr.appendChild(cell("td", "–", "cmz")); return; }
      const td = cell("td", monPct(m.ret), "num " + (m.ret < 0 ? "down" : m.ret > 0 ? "up" : "") + (g.best[ym] === r.sym ? " cmtop" : ""));
      if (m.partial) td.appendChild(cell("em", m.partial === "first" ? "부분" : m.to.slice(8) + "일까지"));
      td.title = r.sym + " " + m.from + " 종가 " + m.startC.toFixed(2) + " → " + m.to + " 종가 " + m.endC.toFixed(2);
      tr.appendChild(td);
    });
    if (hasRef) tr.appendChild(cell("td", r.beat == null ? "기준" : r.both ? r.beat + "/" + r.both : "–", "num" + (r.beat == null ? " cmz" : "")));
    tb.appendChild(tr);
  });
  if (cmpMonShowMed(g.rows.length)) {   // 종목이 2개 이상일 때만 "가운데 값" 줄(1개면 그 종목 값과 같고, 0개면 빈 줄)
    const mr = document.createElement("tr"); mr.className = "cmmed"; const mth = cell("th", "가운데 값"); mth.scope = "row"; mr.appendChild(mth);
    g.months.forEach(ym => mr.appendChild(cell("td", g.med[ym] == null ? "–" : monPct(g.med[ym]), "num")));
    if (hasRef) mr.appendChild(cell("td", "", ""));
    tb.appendChild(mr);
  }
  try {   // 표 내보내기(cmpexport.js) — 방금 그린 줄을 그대로 넘긴다
    if (typeof cmpExpGive === "function") cmpExpGive("mon", { scope: scoped ? cmpScopeName() : "관심종목", months: g.months, med: cmpMonShowMed(g.rows.length) ? g.med : null,
      sort: cmpMon.sortKey === "order" ? "내 순서" : (cmpMon.sortKey === "beat" ? "QQQ보다 나은 달 비율 " : monYm(cmpMon.sortKey) + " 수익률 ") + (cmpMon.sortDir < 0 ? "높은" : "낮은") + " 순",
      rows: !g.months.length ? [] : cmpMonSort(g.rows, cmpMon.sortKey, cmpMon.sortDir).map(r => ({ sym: r.sym, date: Object.values(r.cells).map(m => m.to).sort().pop() || "", cells: r.cells, beat: r.beat, both: r.both })) });
  } catch (e) { /* 내보내기 칸이 실패해도 표는 그대로 둔다 */ }
  const wrap = document.getElementById("cmpMonWrap");
  if (wrap) wrap.hidden = !g.rows.length || !g.months.length;   // 보일 종목이 없으면 머리글만 남은 빈 표를 숨기고 위 안내 글만 보인다   // 휴대폰에서는 표가 화면보다 넓어 가장 최근 달이 오른쪽에 숨으므로, 처음·달 수를 바꿀 때 오른쪽 끝(최근 달)을 보이게 민다
  if (wrap && !keepScroll) wrap.scrollLeft = wrap.scrollWidth;
  const sum = document.getElementById("cmpMonSum"), full = g.months.filter(ym => g.rows.every(r => !r.cells[ym] || !r.cells[ym].partial));
  if (scoped) try { cmpScopePaint(); } catch (e) { /* 범위 버튼 글자만 못 맞춤 */ }
  const pickedEmpty = scoped && cmpScope === "picked" && !syms.length;
  if (!g.rows.length || !g.months.length) sum.textContent = pickedEmpty ? CMP_SCOPE_EMPTY : "계산할 수 있는 종목이 없습니다.";
  else {
    const lastFull = full.length ? full[full.length - 1] : null;
    const up = lastFull ? g.rows.filter(r => r.cells[lastFull] && r.cells[lastFull].ret > 0).length : 0, have = lastFull ? g.rows.filter(r => r.cells[lastFull]).length : 0;
    sum.textContent = (scoped ? cmpScopeName() : "관심종목") + " " + g.rows.length + "개 · 최근 " + g.months.length + "개월(" + monYm(g.months[0]) + " ~ " + monYm(g.months[g.months.length - 1]) + ")"
      + (lastFull ? " · 마지막 완성된 달 " + monYm(lastFull) + ": " + have + "개 중 " + up + "개 오름, 가장 많이 오른 종목 " + (g.best[lastFull] || "–") + (cmpMonShowMed(g.rows.length) ? ", 가운데 값 " + monPct(g.med[lastFull]) : "") : "");
  }
  document.getElementById("cmpMonFoot").textContent = "저장된 확정 일봉 종가(분할 조정, 배당 미반영) 기준. 달 수익률 = 그 달 마지막 종가 ÷ 앞 달 마지막 종가 − 1(차트 탭 '월별 수익률'과 같은 계산). "
    + "'DD일까지' = 아직 끝나지 않은 달이라 마지막 저장 종가까지 잰 값, '부분' = 시세가 그 달 중간부터 있어 그 달 첫 종가부터 잰 값, '–' = 그 달 시세 없음. 굵은 글자·밑줄 = 그 달 가장 많이 오른(덜 내린) 종목. "
    + (hasRef ? "'QQQ보다' = 보이는 달 중 그 종목과 QQQ(나스닥 100 추종 ETF) 모두 완성된 달 가운데 같은 달 QQQ 보다 더 오른(덜 내린) 달 수(QQQ 를 표에서 뺐어도 견줌 기준으로는 씀). " : "")
    + "레버리지 ETF 는 따르는 지수보다 크게 오르내립니다. 머리글을 누르면 그 값 순서로 줄을 세웁니다(좋고 나쁨의 순위가 아님). 표가 넓으면 옆으로 밀어 보세요. 지난 기록이며 앞으로도 같다는 뜻이 아니고, 매수·매도 추천이 아닙니다.";
}
