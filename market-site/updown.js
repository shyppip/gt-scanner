// updown.js — 비교 탭 "나스닥이 내린 날 · 오른 날" 표 (2026-12-22 개발 작업).
// 지난 기간의 거래일을 QQQ(나스닥 100 추종 ETF)가 내린 날과 오른 날로 나누고, 종목마다 그런 날에 평균 몇 % 움직였는지 견준다.
// 저장된 확정 일봉 종가(분할 조정, 배당 미반영)만 쓴다. 커넥터는 부르지 않는다. 지난 일의 집계일 뿐 예측·점수·추천이 아니다.
// compare.js 의 cmpDdRows·cmpCommonDates·cmpRetsOn·cmpScopeNow 등을 읽기만 한다. monthly.js 다음에 불러온다.
// 계산만 하는 cmpUdPickN·cmpUdMean·cmpUdCalc·cmpUdSort 는 node 로 require 해서 테스트할 수 있다.
const CMP_UD_CHOICES = [126, 252, 0], CMP_UD_N = 252, CMP_UD_BASE = "QQQ";   // 일간 수익률 개수(0 = 저장된 전체)
const CMP_UD_MIN = 20, CMP_UD_BIG = -2, CMP_UD_BIG_MIN = 10;   // 내린 날·오른 날 각각 20일 미만이면 "표본 부족", "크게 내린 날" = QQQ −2% 이하, 10일 미만이면 값 대신 날 수만
const cmpUd = { n: CMP_UD_N, sortKey: "order", sortDir: -1 };
function cmpUdPickN(v) { const n = Number(v); return v !== null && v !== "" && CMP_UD_CHOICES.indexOf(n) >= 0 ? n : CMP_UD_N; }
// 평균과 그 평균의 대략 95% 오차 폭(1.96 × 표준편차 ÷ √개수). 빈 배열이면 null, 1개면 오차 없음
function cmpUdMean(a) {
  const n = a.length; if (!n) return null;
  const m = a.reduce((s, x) => s + x, 0) / n;
  const err = n > 1 ? 1.96 * Math.sqrt(a.reduce((s, x) => s + (x - m) * (x - m), 0) / (n - 1)) / Math.sqrt(n) : null;
  return { n, m, err };
}
// a: 종목 일간 수익률(%), b: 같은 날 QQQ 일간 수익률(%). QQQ 가 정확히 0% 인 날은 어느 쪽에도 넣지 않는다.
// held = QQQ 가 내린 날 중 이 종목은 내리지 않은(0% 이상) 날의 비율(%)
function cmpUdCalc(a, b, min = CMP_UD_MIN, big = CMP_UD_BIG, bigMin = CMP_UD_BIG_MIN) {
  const dn = [], dnB = [], up = [], upB = [], bg = [], bgB = []; let held = 0, flat = 0;
  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    if (b[i] < 0) { dn.push(a[i]); dnB.push(b[i]); if (a[i] >= 0) held++; if (b[i] <= big) { bg.push(a[i]); bgB.push(b[i]); } }
    else if (b[i] > 0) { up.push(a[i]); upB.push(b[i]); } else flat++;
  }
  const r = { nDown: dn.length, nUp: up.length, nBig: bg.length, flat };
  if (dn.length < min || up.length < min) return Object.assign(r, { short: true });
  return Object.assign(r, { down: cmpUdMean(dn), downB: cmpUdMean(dnB).m, up: cmpUdMean(up), upB: cmpUdMean(upB).m, held: held / dn.length * 100, heldN: held,
    big: bg.length >= bigMin ? cmpUdMean(bg) : null, bigB: bg.length >= bigMin ? cmpUdMean(bgB).m : null });
}
// 두 종목 일봉(오래된 날이 앞, 확정 종가만) → 함께 가진 마지막 n+1 거래일로 계산
function cmpUdPair(rowsA, rowsB, n) {
  let dates = cmpCommonDates([rowsA, rowsB]); if (n && dates.length > n + 1) dates = dates.slice(-(n + 1));
  if (dates.length < 2) return { days: 0, nDown: 0, nUp: 0, nBig: 0, short: true };
  const pc = rows => cmpRetsOn(rows, dates).map(x => x * 100);
  return Object.assign({ days: dates.length - 1, from: dates[0], to: dates[dates.length - 1] }, cmpUdCalc(pc(rowsA), pc(rowsB)));
}
// 정렬: 값 없는 줄은 방향과 상관없이 맨 아래, 같은 값이면 내 순서
function cmpUdSort(list, key, dir) {
  const get = { down: x => x.r.down && x.r.down.m, up: x => x.r.up && x.r.up.m, held: x => x.r.held, big: x => x.r.big && x.r.big.m }[key];
  if (!get) return list.slice();
  const ok = v => v != null && isFinite(v), d = dir > 0 ? 1 : -1;
  return list.map((x, i) => ({ x, i, v: get(x) })).sort((p, q) => ok(p.v) && ok(q.v) ? (p.v - q.v) * d || p.i - q.i : ok(p.v) ? -1 : ok(q.v) ? 1 : p.i - q.i).map(o => o.x);
}
// 차트 탭 칸의 막대: 줄마다 이 종목 평균과 QQQ 평균을 같은 자로 견준다. r = cmpUdPair 결과 → {max, rows:[{k, days, v, err, q, w, qw}]} (w·qw = 가장 큰 절댓값을 100 으로 본 길이)
function chartUdRows(r) {
  if (!r || r.short) return null;
  const rows = [{ k: "내린 날", days: r.nDown, v: r.down.m, err: r.down.err, q: r.downB }, { k: "오른 날", days: r.nUp, v: r.up.m, err: r.up.err, q: r.upB }];
  if (r.big) rows.push({ k: "크게 내린 날", days: r.nBig, v: r.big.m, err: r.big.err, q: r.bigB });
  const max = Math.max(...rows.map(x => Math.max(Math.abs(x.v), Math.abs(x.q))));
  rows.forEach(x => { x.w = max ? Math.abs(x.v) / max * 100 : 0; x.qw = max ? Math.abs(x.q) / max * 100 : 0; });
  return { max, rows };
}
// 2026-12-31 06:10 개발 작업: 표 내보내기(cmpexport.js kind "udc"). 화면 줄(cmpUdPair 결과)에서 값만 옮김 — 새 계산 없음.
// x = {sym, r}, b = QQQ 줄의 r → {sym, isB, days, from, to, short, nDown, nUp, nBig, flat, down{m,err}, up, held, heldN, big|null, downB, upB, bigB, odd(기간이 QQQ 줄보다 짧음)}
function cmpUdPack(x, b) {
  const r = x.r || {}, mm = m => (m ? { m: m.m, err: m.err } : null), isB = x.sym === CMP_UD_BASE;
  return { sym: x.sym, isB, days: r.days || 0, from: r.from || null, to: r.to || null, short: !!r.short, nDown: r.nDown || 0, nUp: r.nUp || 0, nBig: r.nBig || 0, flat: r.flat || 0,
    down: mm(r.down), up: mm(r.up), held: r.short || isB ? null : r.held, heldN: r.short || isB ? null : r.heldN, big: mm(r.big), downB: r.short ? null : r.downB, upB: r.short ? null : r.upB, bigB: r.big ? r.bigB : null,
    odd: !isB && !r.short && !!b && !b.short && r.days < b.days };
}
// 지금 정렬 이름(내보내기 글 머리에)
function cmpUdSortName(key, dir) {
  const n = { down: "내린 날 평균", up: "오른 날 평균", held: "버틴 날", big: "크게 내린 날 평균" }[key];
  return n ? n + (dir > 0 ? " 작은 순" : " 큰 순") : "내 순서";
}
if (typeof module !== "undefined") module.exports = { cmpUdPickN, cmpUdMean, cmpUdCalc, cmpUdSort, chartUdRows, cmpUdPack, cmpUdSortName };

function cmpUdBox() {
  let box = document.getElementById("cmpUdBox");
  if (!box) {
    if (!document.getElementById("cmpFoot")) return null;
    try { cmpUd.n = cmpUdPickN(localStorage.getItem("cmp-ud-n")); } catch (e) { cmpUd.n = CMP_UD_N; }
    box = document.createElement("section"); box.id = "cmpUdBox"; box.setAttribute("aria-label", "나스닥이 내린 날과 오른 날");
    const st = document.createElement("style");
    st.textContent = "#cmpUdBox{display:flex;flex-direction:column;gap:10px}#cmpUdBox .dsh{margin:8px 0 -2px;font-size:15px}#cmpUdSpan{align-self:flex-start}#cmpUdSpan button{min-height:36px}"
      + "#cmpUdTable th,#cmpUdTable td{white-space:nowrap}#cmpUdTable thead th{padding:0;vertical-align:bottom}#cmpUdTable thead th:first-child{width:23%}"
      + "#cmpUdTable thead th button{width:100%;min-height:44px;padding:9px 8px 9px 2px;font-size:11.5px;line-height:1.3;text-align:right;color:var(--soft);white-space:normal}#cmpUdTable thead th:first-child button{text-align:left;padding-left:12px}"
      + "#cmpUdTable thead th button span,#cmpUdTable thead th button small{display:block}#cmpUdTable thead th button small{font-size:10.5px;font-weight:400;color:var(--muted)}#cmpUdTable thead th[aria-sort] button span{color:var(--ink);font-weight:600}"
      + "#cmpUdTable tbody th .go{padding:9px 2px 9px 12px;flex-wrap:wrap;row-gap:0}#cmpUdTable tbody th .go small{flex-basis:100%;padding-left:17px;text-align:left;font-size:10.5px;font-weight:400;color:var(--muted)}"
      + "#cmpUdTable td{padding:9px 8px 9px 2px;font-size:13px;vertical-align:top}#cmpUdTable td small{display:block;font-family:var(--body);font-size:10.5px;font-weight:400;color:var(--muted);line-height:1.35}#cmpUdTable td.soft{color:var(--muted);font-family:var(--body);font-size:12px;white-space:normal}#cmpUdTable tr.base{background:rgba(127,178,255,.08)}";
    box.appendChild(st);
    const add = (tag, id, cls, text) => { const x = document.createElement(tag); if (id) x.id = id; if (cls) x.className = cls; if (text != null) x.textContent = text; box.appendChild(x); return x; };
    add("h2", "", "dsh", "나스닥이 내린 날 · 오른 날 (지난 기간)");
    const seg = add("div", "cmpUdSpan", "seg"); seg.setAttribute("role", "group"); seg.setAttribute("aria-label", "나스닥이 내린 날·오른 날 계산 기간");
    CMP_UD_CHOICES.forEach(n => { const b = document.createElement("button"); b.type = "button"; b.dataset.udn = String(n); b.textContent = cmpDdSpanName(n); seg.appendChild(b); });
    box.appendChild(cmpScopeSeg("cmpUdScope", "나스닥이 내린 날·오른 날"));
    add("p", "cmpUdSum", "foot").setAttribute("role", "status");
    add("div", "cmpUdWrap", "tbl").appendChild(Object.assign(document.createElement("table"), { id: "cmpUdTable" })).setAttribute("aria-label", "QQQ 가 내린 날과 오른 날의 종목별 평균 등락률");
    add("p", "cmpUdFoot", "foot");
    box.addEventListener("click", e => {
      const n = e.target.closest("button[data-udn]"), s = e.target.closest("button[data-udsort]"), o = e.target.closest("button[data-udopen]");
      if (n) { cmpUd.n = cmpUdPickN(n.dataset.udn); try { localStorage.setItem("cmp-ud-n", String(cmpUd.n)); } catch (e2) { /* 기억 못 해도 동작 */ } cmpUdRender(); try { paintChartUd(); } catch (e2) { /* 차트 탭 칸은 다음에 다시 그림 */ } }
      else if (s) { const k = s.dataset.udsort; if (k === "order") cmpUd.sortKey = k; else if (cmpUd.sortKey === k) cmpUd.sortDir *= -1; else { cmpUd.sortKey = k; cmpUd.sortDir = -1; } cmpUdRender(); }
      else if (o) openChart(o.dataset.udopen);
    });
  }
  const anchor = ["cmpMonBox", "cmpDdBox", "cmpRelBox", "cmp24Box", "cmpFoot"].map(id => document.getElementById(id)).find(Boolean);   // 비교 탭 맨 아래
  if (anchor && box.previousElementSibling !== anchor) anchor.after(box);
  return box;
}
function cmpUdRender() {
  if (!cmp.ready || !cmpUdBox()) return;
  const cell = (tag, text, cls) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; return x; };
  const el = id => document.getElementById(id), N = cmpUd.n, t = el("cmpUdTable"), sum = el("cmpUdSum"), wrap = el("cmpUdWrap"), foot = el("cmpUdFoot");
  document.querySelectorAll("#cmpUdSpan button").forEach(b => b.setAttribute("aria-pressed", String(+b.dataset.udn === N)));
  try { cmpScopePaint(); } catch (e) { /* 범위 버튼 글자만 못 맞춤 */ }
  t.textContent = ""; foot.textContent = "";
  const give = info => { try { if (typeof cmpExpGive === "function") cmpExpGive("udc", info); } catch (e) { /* 내보내기만 못 함 */ } }, none = () => give({ scope: "", sort: "", rows: [], udc: null });   // 2026-12-31 06:10: 표 내보내기
  const base = books[CMP_UD_BASE] && books[CMP_UD_BASE].rows ? cmpDdRows(books[CMP_UD_BASE].rows) : null, syms = cmpScopeNow();
  wrap.hidden = !base || !syms.length;
  if (!base) { sum.textContent = "견줄 기준인 QQQ 시세가 없어 계산하지 못했습니다."; none(); return; }
  if (!syms.length) { sum.textContent = cmpScope === "picked" ? CMP_SCOPE_EMPTY : "계산할 수 있는 종목이 없습니다."; none(); return; }
  const hr = document.createElement("tr");
  [["order", "종목", ""], ["down", "내린 날", "평균"], ["up", "오른 날", "평균"], ["held", "버틴 날", "내린 날 중"], ["big", "크게 내린", "날 평균"]].forEach(h => {
    const th = cell("th"), bt = cell("button"), on = cmpUd.sortKey === h[0] && h[0] !== "order"; th.scope = "col"; bt.type = "button"; bt.dataset.udsort = h[0];
    bt.appendChild(cell("span", h[1] + (on ? (cmpUd.sortDir > 0 ? " ▲" : " ▼") : ""))); if (h[2]) bt.appendChild(cell("small", h[2]));
    bt.setAttribute("aria-label", h[0] === "order" ? "내 순서로 되돌리기" : h[1] + " " + h[2] + " 순으로 정렬"); if (on) th.setAttribute("aria-sort", cmpUd.sortDir > 0 ? "ascending" : "descending");
    th.appendChild(bt); hr.appendChild(th); });
  t.appendChild(document.createElement("thead")).appendChild(hr);
  const tb = t.appendChild(document.createElement("tbody"));
  const calc = s => ({ sym: s, r: cmpUdPair(cmpDdRows(books[s].rows), base, N) });
  const b0 = calc(CMP_UD_BASE), list = cmpUdSort(syms.filter(s => s !== CMP_UD_BASE).map(calc), cmpUd.sortKey, cmpUd.sortDir), shorter = [];
  const err = m => m.err == null ? "" : "±" + m.err.toFixed(1), tone = v => v < 0 ? "down" : v > 0 ? "up" : "";
  [b0].concat(list).forEach(x => {
    const r = x.r, isB = x.sym === CMP_UD_BASE, tr = cell("tr", null, isB ? "base" : ""), th = cell("th"), go = cell("button", null, "go"); th.scope = "row"; go.type = "button"; go.dataset.udopen = x.sym;
    const dot = document.createElement("i"); dot.style.background = cmpColor(x.sym); go.appendChild(dot); go.appendChild(document.createTextNode(x.sym)); go.appendChild(cell("small", isB ? "기준" : r.days + "일")); th.appendChild(go); tr.appendChild(th);
    if (r.short) { const td = cell("td", "표본 부족(내린 날 " + r.nDown + "일·오른 날 " + r.nUp + "일)", "soft"); td.colSpan = 4; tr.appendChild(td); tb.appendChild(tr); return; }
    if (!isB && r.days < b0.r.days) shorter.push(x.sym + " " + r.days + "일");
    const mean = m => { const td = cell("td", cmpDdPct(m.m, 2), "num " + tone(m.m)); td.appendChild(cell("small", err(m))); return td; };
    tr.appendChild(mean(r.down)); tr.appendChild(mean(r.up));
    const h = cell("td", isB ? "–" : r.held.toFixed(0) + "%", "num"); h.appendChild(cell("small", isB ? r.nDown + "일" : r.heldN + "/" + r.nDown + "일")); tr.appendChild(h);
    if (r.big) { const g = mean(r.big); g.lastChild.textContent = err(r.big) + " · " + r.nBig + "일"; tr.appendChild(g); } else { const g = cell("td", "–", "num"); g.appendChild(cell("small", r.nBig + "일뿐")); tr.appendChild(g); }
    tb.appendChild(tr);
  });
  if (b0.r.short) { sum.textContent = "QQQ 의 내린 날·오른 날이 각각 " + CMP_UD_MIN + "일이 안 돼 견줄 수 없습니다."; none(); return; }
  const ok = list.filter(x => !x.r.short && x.r.days === b0.r.days), by = f => ok.slice().sort((p, q) => f(q) - f(p));
  sum.textContent = (N ? "최근 " + cmpDdSpanName(N) : "저장된 전체") + " " + b0.r.days + "거래일 중 QQQ 가 내린 날 " + b0.r.nDown + "일(평균 " + cmpDdPct(b0.r.down.m, 2) + "), 오른 날 " + b0.r.nUp + "일(평균 " + cmpDdPct(b0.r.up.m, 2) + ")."
    + (ok.length > 1 ? " 내린 날 평균 낙폭이 가장 컸던 종목 " + (x => x.sym + " " + cmpDdPct(x.r.down.m, 2))(by(x => -x.r.down.m)[0]) + ", 내린 날에도 가장 자주 버틴 종목 " + (x => x.sym + " " + x.r.held.toFixed(0) + "%")(by(x => x.r.held)[0]) + (shorter.length ? " (기간이 짧은 " + shorter.join(", ") + " 제외)" : "") + "." : "");
  foot.textContent = "저장된 확정 일봉 종가(분할 조정, 배당 미반영) · 기간 " + b0.r.from + " ~ " + b0.r.to + ". "
    + (shorter.length ? "시세가 짧아 가진 날만 쓴 종목(다른 줄과 기간이 달라 바로 견주기 어려움): " + shorter.join(", ") + ". " : "")
    + "내린 날·오른 날 = QQQ 종가가 전날보다 내린 날·오른 날, 숫자는 그날 그 종목 등락률의 평균. 버틴 날 = QQQ 가 내린 날 중 이 종목은 내리지 않은 날의 비율. 크게 내린 날 = QQQ 가 " + cmpDdPct(CMP_UD_BIG, 0) + " 이하로 내린 날(" + CMP_UD_BIG_MIN + "일 미만이면 평균을 내지 않음). "
    + "±는 평균의 대략적인 95% 오차 폭(%p)으로, 두 종목 차이가 이보다 작으면 다르다고 보기 어렵습니다. 실적 발표처럼 종목만의 사건이 있던 날도 들어 있고, 같은 날 함께 움직인 정도일 뿐 원인은 아닙니다. 레버리지 ETF 는 하루 움직임이 원래 크게 설계돼 있습니다. "
    + "머리글을 누르면 그 값으로 줄을 세웁니다(좋고 나쁨의 순위가 아님). 지난 기간의 집계이며 앞으로도 같다는 뜻이 아니고, 매수·매도 추천이 아닙니다.";
  give({ scope: cmpScopeName(), sort: cmpUdSortName(cmpUd.sortKey, cmpUd.sortDir), rows: [b0].concat(list).map(x => cmpUdPack(x, b0.r)),
    udc: { n: N, spanName: N ? "최근 " + cmpDdSpanName(N) : "저장된 전체", days: b0.r.days, from: b0.r.from, to: b0.r.to, base: CMP_UD_BASE, min: CMP_UD_MIN, big: CMP_UD_BIG, bigMin: CMP_UD_BIG_MIN, sum: sum.textContent } });
}
// 차트 탭: 지금 보는 종목의 "나스닥이 내린 날 · 오른 날" 칸(월별 수익률 칸 다음). 계산과 기간은 비교 탭 표와 같은 것을 쓴다. 커넥터는 부르지 않는다.
function paintChartUd() {
  if (typeof books === "undefined" || typeof state === "undefined") return;
  const after = document.getElementById("chartMon") || document.getElementById("chartDd"); if (!after || !after.parentNode) return;
  let box = document.getElementById("chartUd");
  if (!box) {
    const st = document.createElement("style");
    st.textContent = "#chartUd{align-items:stretch}#chartUd .seg{align-self:flex-start;background:var(--bg)}#chartUd .seg button{min-height:36px}#chartUd .wbtn{align-self:flex-start}"
      + ".cudg{display:flex;flex-direction:column;gap:10px;margin:4px 0}.cudr{display:grid;grid-template-columns:minmax(44px,auto) minmax(0,1fr) auto;gap:3px 8px;align-items:center;font-size:12.5px}"
      + ".cudr em{grid-column:1/-1;font-style:normal;color:var(--ink);font-weight:500}.cudr em small{margin-left:6px;font-weight:400}.cudr>span{color:var(--soft)}.cudr>.num{text-align:right;white-space:nowrap}.cudr>.num small{margin-left:4px}"
      + ".cudb{height:8px;border-radius:4px;background:var(--bg);overflow:hidden}.cudb i{display:block;height:100%;border-radius:4px;min-width:2px;background:var(--muted)}.cudb i.up{background:var(--up)}.cudb i.down{background:var(--down)}";
    document.head.appendChild(st);
    try { cmpUd.n = cmpUdPickN(localStorage.getItem("cmp-ud-n")); } catch (e) { /* 저장소를 못 쓰면 1년 */ }
    box = document.createElement("section"); box.id = "chartUd"; box.className = "cdd"; box.setAttribute("aria-label", "나스닥이 내린 날과 오른 날의 이 종목");
    box.addEventListener("click", e => {
      const b = e.target.closest("button[data-cudn]");
      if (b) { cmpUd.n = cmpUdPickN(b.dataset.cudn); try { localStorage.setItem("cmp-ud-n", String(cmpUd.n)); } catch (e2) { /* 기억 못 해도 동작 */ } paintChartUd(); const f = box.querySelector('[data-cudn="' + cmpUd.n + '"]'); if (f) f.focus({ preventScroll: true }); }
      else if (e.target.closest("#chartUdGo")) { showTab("compare"); cddGoTo("cmpUdBox"); }
    });
  }
  if (after.nextElementSibling !== box) after.after(box);
  const sym = state.sym, b = sym ? books[sym] : null, q = books[CMP_UD_BASE];
  if (!b || !b.rows || !q || !q.rows) { box.hidden = true; return; }
  box.hidden = false; box.textContent = "";
  const add = (to, tag, text, cls) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; to.appendChild(x); return x; };
  const isQ = sym === CMP_UD_BASE, r = cmpUdPair(cmpDdRows(b.rows), cmpDdRows(q.rows), cmpUd.n), g = chartUdRows(r);
  add(box, "b", "나스닥이 내린 날 · 오른 날 · " + sym);
  const seg = add(box, "div", null, "seg"); seg.setAttribute("role", "group"); seg.setAttribute("aria-label", "계산 기간");
  CMP_UD_CHOICES.forEach(n => { const x = add(seg, "button", cmpDdSpanName(n)); x.type = "button"; x.dataset.cudn = String(n); x.setAttribute("aria-pressed", String(n === cmpUd.n)); });
  if (!g) add(box, "p", "표본 부족: 함께 가진 " + r.days + "거래일 중 QQQ 가 내린 날 " + r.nDown + "일·오른 날 " + r.nUp + "일(각각 " + CMP_UD_MIN + "일 이상이어야 계산).", "cddw");
  else {
    add(box, "p", isQ ? r.days + "거래일 중 내린 날 " + r.nDown + "일, 오른 날 " + r.nUp + "일. QQQ 는 다른 종목을 견주는 기준입니다."
      : "QQQ 가 내린 " + r.nDown + "일 중 " + sym + " 가 내리지 않은 날 " + r.heldN + "일(" + r.held.toFixed(0) + "%).");
    const want = cmpUd.n || cmpDdRows(q.rows).length - 1;
    if (r.days < want) add(box, "p", "시세가 짧아 " + r.days + "거래일만 썼습니다.", "cddw");
    const wrap = add(box, "div", null, "cudg");
    g.rows.forEach(x => {
      const row = add(wrap, "div", null, "cudr"), h = add(row, "em", "QQQ 가 " + x.k); add(h, "small", x.days + "일 평균" + (x.k === "크게 내린 날" ? " · " + cmpDdPct(CMP_UD_BIG, 0) + " 이하" : ""));
      const line = (name, v, w, err, mute) => { add(row, "span", name); const bar = add(row, "div", null, "cudb"); bar.setAttribute("aria-hidden", "true"); const i = add(bar, "i", null, mute ? "" : v < 0 ? "down" : "up"); i.style.width = w.toFixed(1) + "%";
        const n = add(row, "span", cmpDdPct(v, 2), "num " + (mute ? "" : v < 0 ? "down" : v > 0 ? "up" : "")); if (err != null) add(n, "small", "±" + err.toFixed(1)); };
      if (!isQ) line(sym, x.v, x.w, x.err, false);
      line("QQQ", x.q, x.qw, isQ ? x.err : null, true);
    });
    if (!r.big) add(box, "p", "QQQ 가 " + cmpDdPct(CMP_UD_BIG, 0) + " 이하로 크게 내린 날은 " + r.nBig + "일뿐이라 평균을 내지 않았습니다.", "cddq");
  }
  add(box, "small", (r.from ? "기간 " + r.from + " ~ " + r.to + ". " : "") + "저장된 확정 일봉 종가(분할 조정, 배당 미반영) 기준. QQQ = 나스닥 100 추종 ETF, 막대 길이 = 평균 등락률의 크기, ± = 평균의 대략적인 95% 오차 폭(%p). 같은 날 함께 움직인 정도일 뿐 원인은 아니며, 지난 기간의 집계라 앞으로도 같다는 뜻이 아니고, 매수·매도 추천이 아닙니다.");
  const go = add(box, "button", "비교 탭에서 관심종목 전체와 보기", "wbtn"); go.type = "button"; go.id = "chartUdGo";
}
if (typeof window !== "undefined" && typeof paintChartMon === "function") (function () {   // app.js 의 render() 가 부르는 paintChartMon 뒤에 이어서 그린다(app.js 는 그대로)
  const prevMon = paintChartMon;
  window.paintChartMon = function () { try { prevMon(); } finally { try { paintChartUd(); } catch (e) { /* 이 칸이 실패해도 차트는 그대로 */ } } };
})();
if (typeof document !== "undefined" && typeof onShow !== "undefined") (function () {
  const paint = () => { if (currentTab === "compare") { try { cmpUdRender(); } catch (e) { /* 이 칸이 실패해도 다른 표는 그대로 둔다 */ } } };
  const prev = onShow.compare;
  onShow.compare = function () { if (prev) prev(); paint(); };
  document.addEventListener("click", e => { if (e.target.closest && e.target.closest("[data-cscope],#cmpPick")) setTimeout(paint, 0); }, true);   // 종목 범위·고른 종목이 바뀌면. 누른 버튼이 다시 그려지며 사라지므로 먼저(capture) 듣는다
  document.addEventListener("books-ready", () => setTimeout(paint, 0));
})();
