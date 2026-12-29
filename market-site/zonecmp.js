// zonecmp.js — 비교 탭 "RSI · 볼린저 밴드" 표 (2026-12-23 개발 작업).
// 관심종목마다 지금 RSI 14 와 그 구간(70 이상 · 30 이하 · 그 사이, 며칠째인지), 마지막 종가가 볼린저 밴드(20일·2배) 안 어디쯤인지(하단 0% ~ 상단 100%, 밖이면 며칠째인지),
// 밴드 폭(%)과 고른 기간에서 지금보다 폭이 좁았던 날의 몫, 그 기간에 RSI 가 70 이상·30 이하였던 날 수와 밴드 밖에서 끝난 날 수를 한 표로 견준다.
// 계산은 차트 탭 "RSI 가 높았던 날 · 낮았던 날 뒤"(rsizone.js rszTable)·"볼린저 밴드 밖에서 끝난 날 뒤"(bandzone.js bdzTable) 칸과 같은 함수 — 두 화면 값이 늘 같다.
// 가격은 저장된 확정 일봉. 커넥터·db 는 부르지 않는다. 70·30, 20일·2배는 관습값 고정(고정 규칙 7-9) — 결과를 보고 바꾸지 않는다.
// 지금 위치를 잰 것일 뿐 — 과열·침체를 신호로 쓰지 않고, 방향·확률·예측·점수·매수·매도 판단을 만들지 않는다. 글자는 textContent 로만 넣는다.
// 2026-12-23: "주봉 RSI" 칸(zncWeek — rsizone.js 의 rszWeek 결과를 그대로 받아 값·구간·몇 주째·일봉과 같은 구간인지를 보임. 주봉 RSI 계산은 이 파일에 따로 만들지 않는다).
// 2026-12-23: "주봉 밴드" 칸(zncBand — bandzone.js 의 bdzWeek 결과를 그대로 받아 20주 밴드 안 위치·구간·몇 주째·일봉 밴드와 같은 구간인지를 보임. 주봉 밴드 계산은 이 파일에 따로 만들지 않는다)
// 2026-12-27 19:31: 표 아래 "차트 탭에서 자세히: [종목] RSI 칸 › · 밴드 칸 ›" — 고른 종목 차트의 RSI 칸 · 밴드 칸이 같은 기간(1년 · 전체)으로, 그 종목이 지금 70 이상 · 30 이하(상단 위 · 하단 아래)면 그 쪽 날을 고른 채 열린다(zncPickSym · zncGoSide, rsizone.js rszSetPick · bandzone.js bdzSetPick · quickfind.js qfGo). macdcmp.js #cmpMcxChart 와 같은 방식.
// 2026-12-27 19:51: 차트 탭 RSI 칸 · 밴드 칸 "비교 탭에서 관심종목 전체와 보기" 단추를 받아 같은 기간 · 그 칸 값 높은 순으로 이 표를 연다(zncFromChart, adxcmp.js #chartAdxGo 와 같은 방식).
// 2026-12-28 08:10: 표 왼쪽 종목 이름을 누르면 차트 탭 맨 위(openChart)가 아니라 그 종목의 짝 칸으로 간다 — 지금 정렬한 머리글이 밴드 쪽(밴드 안 위치 · 주봉 밴드 · 밴드 폭)이면 "밴드" 칸,
//   그 밖(내 순서 · RSI · 주봉 RSI)이면 "RSI" 칸(zncGoCard). 아래 "차트 탭에서 자세히" 단추와 같은 toChart 로 가서 기간(1년 · 전체) · 70 이상/30 이하(상단 위/하단 아래) 쪽도 맞춘다.
//   시세가 아직 없거나 qfGo 가 없으면 예전처럼 openChart. cmpgo.js 의 CGO_MAP 에는 넣지 않는다(짝이 둘이라 이 파일 안에서 고름).
// rsizone.js·bandzone.js·compare.js(cmpScope*·cmpColor·cddGoTo)·fincmp.js 다음에 불러온다. zncTail·zncWeek·zncBand·zncRow·zncSort·zncCount 는 node 로 테스트할 수 있다.
const ZNC_KEYS = ["order", "rsi", "wk", "pb", "bw", "w"], ZNC_NKEY = "cmp-zon-n", ZNC_SPANS = [["1년", 252], ["전체", 0]];
// 묶음 목록(runs: [{a, b, n}])의 마지막 묶음이 마지막 날(L)까지 이어져 있으면 {n(이어진 거래일 수), cut(센 기간 첫날 from 부터라 그 앞은 모름)}, 아니면 null
function zncTail(runs, L, from) { const u = runs && runs.length ? runs[runs.length - 1] : null; return u && u.b === L ? { n: u.n, cut: u.a === from } : null; }
// K = rszWeek(rows) 결과(없어도 됨) → 주봉 RSI 칸에 쓸 값. wk = 저장된 마지막 주까지 센 주봉 RSI(못 세면 null), wkZone = 구간, wkRun = 그 구간에 이어서 머문 주 수,
// wkWhole = 셀 수 있는 첫 주부터 줄곧 그 구간, wkPrev = 한 주 전 값, wkD = 그 주 마지막 거래일, wkN·wkNeed = 주봉 수·필요한 주봉 수,
// wkPart = 마지막 주가 덜 끝났을 수 있음, wkDone·wkDoneZone = 끝난 주까지만 센 값·구간(덜 끝난 주가 없으면 wk 와 같고, 끝난 주가 모자라면 null), wkFlip = 덜 끝난 주 때문에 끝난 주와 구간이 다름
function zncWeek(K) {
  const o = { wk: null, wkZone: null, wkRun: null, wkWhole: false, wkPrev: null, wkD: null, wkDays: null, wkN: K && K.n != null ? K.n : null, wkNeed: K && K.need != null ? K.need : null, wkPart: !!(K && K.partial), wkDone: null, wkDoneZone: null, wkFlip: false };
  if (!K || !K.ok || !K.now) return o;
  const a = K.now, d = K.done || null;
  o.wk = a.v; o.wkZone = a.zone; o.wkRun = a.run; o.wkWhole = !!a.whole; o.wkPrev = a.prev == null ? null : a.prev; o.wkD = a.d; o.wkDays = a.days;
  o.wkDone = d ? d.v : null; o.wkDoneZone = d ? d.zone : null; o.wkFlip = !!(K.partial && d && d.zone !== a.zone);
  return o;
}
// B = bdzWeek(rows) 결과(없어도 됨) → 주봉 밴드 칸에 쓸 값. bw = 저장된 마지막 주까지 센 20주 밴드 안 위치(하단 0 · 상단 100, 밴드 폭이 0 이면 null), bwZone = 구간("up"|"dn"|"in", 못 세면 null),
// bwRun = 그 구간에 이어서 머문 주 수, bwWhole = 셀 수 있는 첫 주부터 줄곧, bwPrev = 한 주 전 위치, bwD = 그 주 마지막 거래일, bwN·bwNeed = 주봉 수·필요한 주봉 수, bwUp·bwM·bwDn = 상단·20주 평균·하단, bwW = 주봉 밴드 폭 %,
// bwPart = 마지막 주가 덜 끝났을 수 있음, bwDone·bwDoneZone = 끝난 주까지만 센 위치·구간(덜 끝난 주가 없으면 bw 와 같고, 끝난 주가 모자라면 null), bwFlip = 덜 끝난 주 때문에 끝난 주와 구간이 다름
function zncBand(B) {
  const pc = v => (v == null ? null : v * 100);
  const o = { bw: null, bwZone: null, bwRun: null, bwWhole: false, bwPrev: null, bwD: null, bwDays: null, bwN: B && B.n != null ? B.n : null, bwNeed: B && B.need != null ? B.need : null, bwUp: null, bwM: null, bwDn: null, bwW: null, bwPart: !!(B && B.partial), bwDone: null, bwDoneZone: null, bwFlip: false };
  if (!B || !B.ok || !B.now) return o;
  const a = B.now, d = B.done || null;
  o.bw = pc(a.pb); o.bwZone = a.zone; o.bwRun = a.run; o.bwWhole = !!a.whole; o.bwPrev = pc(a.prevPb); o.bwD = a.d; o.bwDays = a.days; o.bwUp = a.up; o.bwM = a.m; o.bwDn = a.dn; o.bwW = a.w;
  o.bwDone = d ? pc(d.pb) : null; o.bwDoneZone = d ? d.zone : null; o.bwFlip = !!(B.partial && d && d.zone !== a.zone);
  return o;
}
// Q = rszTable(rows, span) 결과, T = bdzTable(rows, span) 결과, K = rszWeek(rows) 결과(없어도 됨 — 없으면 주봉 값은 모두 "못 셈"), B = bdzWeek(rows) 결과(없어도 됨 — 없으면 주봉 밴드 값은 모두 "못 셈") → 표 한 줄
function zncRow(sym, Q, T, K, B) {
  const r = { sym, Q, T, have: (Q && Q.R ? Q.R.length : 0), rsi: null, zone: null, zrun: null, nHi: null, nLo: null, pb: null, bzone: null, brun: null, nUp: null, nDn: null, w: null, wRank: null, wMed: null, date: null };
  if (Q && Q.ok) { const L = Q.R.length - 1; r.rsi = Q.now; r.zone = Q.zone; r.nHi = Q.hi.idx.length; r.nLo = Q.lo.idx.length; r.date = Q.R[L].d;
    r.zrun = Q.zone === "hi" ? zncTail(Q.hi.runs, L, Q.from) : Q.zone === "lo" ? zncTail(Q.lo.runs, L, Q.from) : null; }
  if (T && T.ok) { const L = T.R.length - 1; r.pb = T.now.pb == null ? null : T.now.pb * 100; r.bzone = T.zone; r.nUp = T.up.idx.length; r.nDn = T.dn.idx.length; r.w = T.now.w; r.wMed = T.wMed; r.date = T.R[L].d;
    r.wRank = T.total > 1 ? T.narrower / (T.total - 1) * 100 : null; r.total = T.total;
    r.brun = T.zone === "up" ? zncTail(T.up.runs, L, T.from) : T.zone === "dn" ? zncTail(T.dn.runs, L, T.from) : null; }
  Object.assign(r, zncWeek(K)); r.wkDiff = r.zone != null && r.wkZone != null && r.zone !== r.wkZone;   // 일봉 RSI 와 주봉 RSI 가 다른 구간
  Object.assign(r, zncBand(B)); r.bwDiff = r.bzone != null && r.bwZone != null && r.bzone !== r.bwZone;   // 일봉 밴드와 주봉 밴드가 다른 구간
  return r;
}
// 값으로 줄을 세운다. 값이 없는 줄은 늘 맨 아래, 입력은 바꾸지 않는다. 같은 값이면 내 순서
// 표 아래 고르기 칸: 전에 고른 종목이 목록에 있으면 그것, 아니면 목록 맨 위, 없으면 ""
function zncPickSym(list, prev) { const a = Array.isArray(list) ? list.filter(x => typeof x === "string" && x) : []; return a.indexOf(prev) >= 0 ? prev : a[0] || ""; }
// 차트 탭 칸을 열 때 고를 쪽: RSI 칸은 지금 구간이 70 이상(hi) · 30 이하(lo)일 때만, 밴드 칸은 상단 위(up) · 하단 아래(dn)일 때만. 그 사이 · 밴드 안 · 값 없음이면 null(칸에서 고른 쪽 그대로)
function zncGoSide(row, which) { if (!row) return null; if (which === "rsi") return row.zone === "hi" || row.zone === "lo" ? row.zone : null; if (which === "bdz") return row.bzone === "up" || row.bzone === "dn" ? row.bzone : null; return null; }
// 정렬 머리글 key → 종목 이름을 눌렀을 때 갈 짝 칸("rsi" | "bdz"). 밴드 쪽 머리글(pb · bw · w)만 "bdz", 나머지(order · rsi · wk · 모르는 값)는 "rsi" (2026-12-28 08:10)
function zncGoCard(key) { return key === "pb" || key === "bw" || key === "w" ? "bdz" : "rsi"; }
function zncSort(rows, key, dir) {
  if (key === "order") return rows.slice();
  return rows.map((x, i) => ({ x, i, v: x[key] })).sort((a, b) => (a.v == null) - (b.v == null) || (a.v == null ? 0 : (a.v - b.v) * dir) || a.i - b.i).map(o => o.x);
}
// RSI 를 센 종목 수와 70 이상·30 이하인 종목, 밴드를 센 종목 수와 상단 위·하단 아래에서 끝난 종목
function zncCount(rows) {
  const A = rows.filter(x => x.rsi != null), B = rows.filter(x => x.bzone != null), pick = (L, k, v) => L.filter(x => x[k] === v).map(x => x.sym);
  const Wk = rows.filter(x => x.wk != null), Bw = rows.filter(x => x.bwZone != null);
  return { n: A.length, hi: pick(A, "zone", "hi"), lo: pick(A, "zone", "lo"), nb: B.length, up: pick(B, "bzone", "up"), dn: pick(B, "bzone", "dn"),
    nw: Wk.length, wkHi: pick(Wk, "wkZone", "hi"), wkLo: pick(Wk, "wkZone", "lo"), wkDiff: Wk.filter(x => x.wkDiff).map(x => x.sym), wkFlip: Wk.filter(x => x.wkFlip).map(x => x.sym), wkFew: rows.filter(x => x.wk == null && x.wkN != null).map(x => x.sym),
    nbw: Bw.length, bwUp: pick(Bw, "bwZone", "up"), bwDn: pick(Bw, "bwZone", "dn"), bwDiff: Bw.filter(x => x.bwDiff).map(x => x.sym), bwFlip: Bw.filter(x => x.bwFlip).map(x => x.sym) };
}
// 2026-12-27 19:51: 차트 탭 RSI 칸(#chartRszGo) · 밴드 칸(#chartBdzGo) 단추 → 이 표를 열 때의 기간 · 정렬. n = 단추의 data-n(252 | 0 만, 아니면 null = 지금 기간 그대로),
// kind "rsi" → 지금 RSI 칸 높은 순, "bdz" → 밴드 안 위치 칸 높은 순(값 순 정렬일 뿐 순위가 아님), 그 밖 → null(정렬 그대로)
function zncFromChart(n, kind) { const v = n == null || n === "" ? NaN : +n; return { n: ZNC_SPANS.some(x => x[1] === v) ? v : null, key: kind === "rsi" ? "rsi" : kind === "bdz" ? "pb" : null }; }
// 2026-12-27 20:11: 차트 탭 단추("비교 탭에서 관심종목 전체와 보기")로 왔을 때 표에서 표시할 "보던 종목" — from 이 줄 목록(syms)에 있으면 그 티커, 없거나 비면 ""
function zncFromMark(from, syms) { return typeof from === "string" && from !== "" && Array.isArray(syms) && syms.indexOf(from) >= 0 ? from : ""; }
// 요약 끝에 덧붙일 글: 표에 있으면 그 줄을 표시했다는 말, 지금 범위(관심종목 · 고른 종목) 밖이면 표에 없다는 말, 온 종목이 없으면 ""
function zncFromSay(from, mark) { if (typeof from !== "string" || !from) return ""; return mark ? " 차트에서 보던 " + from + " 줄을 옅은 바탕 · 왼쪽 세로줄로 표시했습니다." : " 차트에서 보던 " + from + " 은(는) 지금 범위의 표에 없습니다(범위를 '관심종목 전체'로 바꾸거나 관심종목에 넣으면 보입니다)."; }
if (typeof module !== "undefined") module.exports = { zncGoCard, zncFromMark, zncFromSay, ZNC_KEYS, ZNC_SPANS, zncFromChart, zncPickSym, zncGoSide, zncTail, zncWeek, zncBand, zncRow, zncSort, zncCount };

if (typeof document !== "undefined" && typeof onShow !== "undefined") (function () {
  const S = { from: "", fromT: 0, key: "order", dir: -1, n: 252, pick: "", rows: [] };
  try { const v = localStorage.getItem(ZNC_NKEY); if (v != null && ZNC_SPANS.some(x => String(x[1]) === v)) S.n = +v; } catch (e) { /* 기본 1년 */ }
  const make = (tag, text, cls) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; return x; };
  const $id = id => document.getElementById(id), ymd = d => d.slice(2).replace(/-/g, "/");
  const days = t => (t ? " " + t.n + (t.cut ? "일+" : "일째") : "");
  const two = (a, b) => a.replace(/ /g, "\u00a0") + "\u00a0· " + b.replace(/ /g, "\u00a0");   // 좁은 칸에서 "·" 뒤에서만 줄이 바뀌게
  function box() {
    let b = $id("cmpZonBox");
    if (!b) {
      if (!$id("cmpFoot")) return null;
      b = make("section"); b.id = "cmpZonBox"; b.setAttribute("aria-label", "RSI 와 볼린저 밴드 견주기");
      const st = make("style"), T = "#cmpZonTable";
      st.textContent = T + " tbody tr[data-on]>*{background:rgba(128,128,128,.14)}" + T + " tbody tr[data-on]>th{box-shadow:inset 3px 0 0 var(--ma5)}" + "#cmpZonBox{display:flex;flex-direction:column;gap:10px}#cmpZonBox .dsh{margin:8px 0 -2px;font-size:15px}#cmpZonSpan{align-self:flex-start}#cmpZonSpan button{min-height:36px}"
        + T + " th," + T + " td{white-space:nowrap}" + T + " thead th{padding:0;vertical-align:bottom}" + T + " thead th:first-child{width:17%}" + T + " thead th:nth-child(2)," + T + " thead th:nth-child(4){width:19%}" + T + " thead th:nth-child(3)," + T + " thead th:nth-child(5){width:12.5%}" + T + " td small.zncpart{color:var(--ma5)}"
        + T + " thead th button{width:100%;min-height:44px;padding:9px 8px 9px 0;font-size:11.5px;line-height:1.3;text-align:right;color:var(--soft);white-space:normal;word-break:keep-all}" + T + " thead th:first-child button{text-align:left;padding-left:12px}"
        + T + " thead th button span," + T + " thead th button small{display:block}" + T + " thead th button small{font-size:10.5px;font-weight:400;color:var(--muted)}" + T + " thead th[aria-sort] button span{color:var(--ink);font-weight:600}"
        + T + " tbody th{vertical-align:top}" + T + " tbody th .go{padding:9px 2px 9px 12px}" + T + " td{padding:9px 8px 9px 0;font-size:13px;vertical-align:top}" + T + " td.zncon{font-weight:700}"
        + T + " td small{display:block;font-family:var(--body);font-size:10.5px;font-weight:400;color:var(--muted);line-height:1.4;white-space:normal;word-break:keep-all}" + T + " td small.znczone{color:var(--soft)}" + T + " td.zncon small.znczone{color:var(--ma5);font-weight:600}"
        + T + " td.zncno{color:var(--muted);font-family:var(--body);font-size:11px;white-space:normal}" + T + " td.soft{color:var(--muted);font-family:var(--body);font-size:12px;white-space:normal}"
        + "#cmpZonGo{display:flex;flex-wrap:wrap;align-items:center;gap:8px}#cmpZonGo[hidden]{display:none}#cmpZonGo label{font-size:12.5px;color:var(--soft)}#cmpZonGo select{min-height:44px;min-width:96px;font:inherit;font-size:14px;color:var(--ink);background:var(--panel);border:1px solid var(--line);border-radius:10px;padding:6px 10px}#cmpZonGo .wbtn{min-height:44px}"
        + "@media (min-width:380px) and (max-width:439px){" + T + " tbody th .go{padding-left:8px;gap:4px}" + T + " thead th:first-child button{padding-left:8px}}"   // 2026-12-29 03:11: 390px 에서 첫 칸(17%) 종목 단추 글이 칸보다 넓던 것(CRWD 67/61px)
        + "@media (max-width:379px){" + T + " tbody th .go{padding-left:8px;gap:4px;font-size:12px}" + T + " thead th:first-child button{padding-left:8px}" + T + " td{padding-right:5px;font-size:12px}" + T + " td small{font-size:10px}" + T + " thead th button{padding-right:5px}}"
        + "@media (max-width:389.98px){" + T + " tbody th .go{padding-left:6px}}";   // 2026-12-29 03:50: 360 · 380px 에서 CRWD 단추 글이 첫 칸(17%)보다 1~1.4px 넓던 것 — 왼쪽 여백 8 → 6px(380~389px · 379px 이하)
      st.textContent += "@media (max-width:359.98px){" + T + " tbody th .go{padding-left:3px}}"   // 2026-12-29 05:10: 340px 에서 CRWD 단추 글이 첫 칸보다 2.8px(320px 6.2px) 넓던 것
        + "@media (max-width:339.98px){" + T + " tbody th .go{font-size:11.5px;letter-spacing:-.03em;gap:3px}}"
        + "@media (min-width:820px) and (max-width:899.98px){" + T + " tbody th .go{padding-left:8px;gap:4px}" + T + " thead th:first-child button{padding-left:8px}}";   // 2026-12-29 12:31: 820~868px 에서 표 폭이 약 386px 로 좁아져 첫 칸(17%) 티커 글이 칸 밖 0.6~4.1px(CRWD)이던 것 — 왼쪽 여백 12 → 8px, 점 뒤 간격 7 → 4px
      b.appendChild(st);
      b.appendChild(make("h2", "RSI · 볼린저 밴드 (마지막 종가)", "dsh"));
      const g = make("div", null, "seg"); g.id = "cmpZonSpan"; g.setAttribute("role", "group"); g.setAttribute("aria-label", "날 수를 셀 기간");
      ZNC_SPANS.forEach(([t, v]) => { const x = make("button", t); x.type = "button"; x.dataset.zncn = String(v); g.appendChild(x); }); b.appendChild(g);
      b.appendChild(cmpScopeSeg("cmpZonScope", "RSI · 볼린저 밴드"));
      const put = (tag, id, cls) => { const x = make(tag, null, cls); x.id = id; b.appendChild(x); return x; };
      put("p", "cmpZonSum", "foot").setAttribute("role", "status");
      const t = make("table"); t.id = "cmpZonTable"; t.setAttribute("aria-label", "종목별 지금 RSI 와 구간, 볼린저 밴드 안 위치, 밴드 폭"); put("div", "cmpZonWrap", "tbl").appendChild(t);
      // 2026-12-27 19:31: 한 종목을 골라 차트 탭 RSI 칸 · 밴드 칸(같은 셈 · 그날 뒤 5 · 10 · 20거래일 움직임 표)으로 가는 줄
      const gz = put("div", "cmpZonGo", "zncgo"), lb = make("label", "차트 탭에서 자세히:"), sl = make("select"), br = make("button", "RSI 칸 ›", "wbtn"), bb = make("button", "밴드 칸 ›", "wbtn");
      sl.id = "cmpZonGoSel"; lb.htmlFor = "cmpZonGoSel"; br.type = bb.type = "button"; br.id = "cmpZonRsz"; bb.id = "cmpZonBdz";
      br.setAttribute("aria-label", "고른 종목 차트의 RSI 칸 열기"); bb.setAttribute("aria-label", "고른 종목 차트의 볼린저 밴드 칸 열기");
      [lb, sl, br, bb].forEach(x => gz.appendChild(x)); gz.hidden = true;
      sl.addEventListener("change", () => { S.pick = sl.value; });
      put("p", "cmpZonFoot", "foot");
      b.addEventListener("click", e => {
        const n = e.target.closest("button[data-zncn]"), s = e.target.closest("button[data-zncs]"), o = e.target.closest("button[data-znco]");
        if (n) { S.n = +n.dataset.zncn; try { localStorage.setItem(ZNC_NKEY, String(S.n)); } catch (x) { /* 기억만 못 함 */ } paint(); }
        else if (s) { const k = s.dataset.zncs; if (k !== "order" && S.key === k) S.dir *= -1; else { S.key = k; S.dir = -1; } paint(); const f = b.querySelector('[data-zncs="' + k + '"]'); if (f) f.focus({ preventScroll: true }); }
        else if (o) goRow(o.dataset.znco);
        else if (e.target.closest("#cmpZonRsz")) toChart("rsi");
        else if (e.target.closest("#cmpZonBdz")) toChart("bdz");
      });
    }
    const a = ["cmpFinBox", "cmpMixBox", "cmpHoldBox", "cmpHilBox", "cmpVspBox", "cmpMavBox", "cmpGapBox", "cmpWkdBox", "cmpStkBox", "cmpDcaBox", "cmpKrwBox", "cmpEmBox", "cmpUdBox", "cmpMonBox", "cmpDdBox", "cmpRelBox", "cmp24Box", "cmpFoot"].map($id).find(Boolean);   // 비교 탭 맨 아래
    if (a && b.previousElementSibling !== a) a.after(b);
    return b;
  }
  // 고른 종목 차트의 RSI 칸 · 밴드 칸을 이 표와 같은 기간으로 연다. 그 종목이 지금 밖(70 이상 · 30 이하 / 상단 위 · 하단 아래)이면 그 쪽 날을 고른다.
  // 기능 찾기(quickfind.js qfGo)가 없으면 그 종목 차트 맨 위만 연다
  function fillGo(list) {
    const g = $id("cmpZonGo"), sel = $id("cmpZonGoSel"); if (!g || !sel) return;
    S.pick = zncPickSym(list, S.pick); sel.textContent = ""; g.hidden = !S.pick;
    list.forEach(sym => { const o = make("option", sym); o.value = sym; if (sym === S.pick) o.selected = true; sel.appendChild(o); });
  }
  function toChart(which, pick) {
    const sel = $id("cmpZonGoSel"), sym = pick || (sel && sel.value); if (!sym) return; S.pick = sym;
    if (pick && sel && [].some.call(sel.options, o => o.value === sym)) sel.value = sym;
    const side = zncGoSide(S.rows.find(x => x.sym === sym), which), fn = which === "rsi" ? window.rszSetPick : window.bdzSetPick;
    try { if (typeof fn === "function") fn(S.n, side); } catch (e) { /* 기간 · 쪽만 못 맞춤 */ }
    const name = which === "rsi" ? "RSI 가 높았던 날 · 낮았던 날 뒤" : "볼린저 밴드 밖에서 끝난 날 뒤";
    if (typeof window.qfGo === "function") window.qfGo(sym + ">chart:" + name); else openChart(sym);
  }
  // 표 왼쪽 종목 이름 → 정렬한 머리글 쪽 짝 칸(2026-12-28 08:10). 시세가 없거나 기능 찾기가 없으면 예전처럼 그 종목 차트 맨 위
  function goRow(sym) {
    if (!sym) return;
    if (typeof window.qfGo !== "function" || (typeof books !== "undefined" && !books[sym])) { openChart(sym); return; }
    try { toChart(zncGoCard(S.key), sym); } catch (e) { openChart(sym); }
  }
  // 그린 줄을 cmpexport.js 의 "RSI · 밴드 표 내보내기"(kind "zon")로 넘긴다. 표를 못 그렸으면 give(null) 로 단추를 숨긴다(2026-12-25)
  const GN = { rsi: "RSI", wk: "주봉 RSI", pb: "밴드 안 위치", bw: "주봉 밴드 위치", w: "밴드 폭" };
  const give = rows => { try { if (typeof cmpExpGive === "function") cmpExpGive("zon", !rows ? { rows: [] } : { scope: cmpScopeName(), sort: S.key === "order" ? "내 순서" : GN[S.key] + (S.dir < 0 ? " 높은 순" : " 낮은 순"), rows: zncSort(rows, S.key, S.dir), zon: { span: S.n, hi: RSZ_HI, lo: RSZ_LO, needR: RSZ_N + 2, needB: BDZ_N + 1 } }); } catch (e) { /* 내보내기 칸이 실패해도 표는 그대로 */ } };
  function paint() {
    if (typeof cmp === "undefined" || !cmp.ready || !box()) return;
    try { cmpScopePaint(); } catch (e) { /* 범위 버튼 글자만 못 맞춤 */ }
    document.querySelectorAll("#cmpZonSpan button").forEach(x => x.setAttribute("aria-pressed", String(+x.dataset.zncn === S.n)));
    const t = $id("cmpZonTable"), sum = $id("cmpZonSum"), wrap = $id("cmpZonWrap"), foot = $id("cmpZonFoot"); t.textContent = ""; foot.textContent = ""; wrap.hidden = true;
    const syms = cmpScopeNow(); if (!syms.length) { give(null); S.rows = []; fillGo([]); sum.textContent = cmpScope === "picked" ? CMP_SCOPE_EMPTY : "계산할 수 있는 종목이 없습니다."; return; }
    const wkOf = s => { try { return typeof rszWeek === "function" ? rszWeek(books[s].rows) : null; } catch (e) { return null; } };   // 주봉 RSI 는 rsizone.js 것 그대로(없으면 칸만 "–")
    const bwOf = s => { try { return typeof bdzWeek === "function" ? bdzWeek(books[s].rows) : null; } catch (e) { return null; } };   // 주봉 밴드는 bandzone.js 것 그대로(없으면 칸만 "–")
    const rows = syms.map(s => zncRow(s, rszTable(books[s].rows, S.n), bdzTable(books[s].rows, S.n), wkOf(s), bwOf(s))), lab = S.n ? "최근 1년" : "저장된 전체";
    wrap.hidden = false;
    S.rows = rows; fillGo(zncSort(rows, S.key, S.dir).filter(x => x.rsi != null || x.bzone != null).map(x => x.sym));
    const hr = make("tr");
    [["order", "종목", ""], ["rsi", "RSI " + RSZ_N, "지금 · 구간"], ["wk", "주봉 RSI", "몇 주째"], ["pb", "밴드 안 위치", "하단 0 · 상단 100"], ["bw", "주봉 밴드", "몇 주째"], ["w", "밴드 폭", "상단 − 하단"]].forEach(h => {
      const th = make("th"), bt = make("button"), on = S.key === h[0] && h[0] !== "order"; th.scope = "col"; bt.type = "button"; bt.dataset.zncs = h[0];
      bt.appendChild(make("span", h[1] + (on ? (S.dir > 0 ? " ▲" : " ▼") : ""))); if (h[2]) bt.appendChild(make("small", h[2]));
      bt.setAttribute("aria-label", h[0] === "order" ? "내 순서로 되돌리기" : h[1] + " 순으로 정렬"); if (on) th.setAttribute("aria-sort", S.dir > 0 ? "ascending" : "descending");
      th.appendChild(bt); hr.appendChild(th); });
    t.appendChild(make("thead")).appendChild(hr); const tb = t.appendChild(make("tbody"));
    const mark = zncFromMark(S.from, rows.map(r => r.sym));   // 차트 탭에서 보던 종목 줄(2026-12-27 20:11)
    zncSort(rows, S.key, S.dir).forEach(x => {
      const tr = make("tr"), th = make("th"), go = make("button", null, "go"); th.scope = "row"; go.type = "button"; go.dataset.znco = x.sym;
      const where = zncGoCard(S.key) === "bdz" ? "밴드 칸" : "RSI 칸"; go.title = x.sym + " 차트 탭 " + where + "에서 보기"; go.setAttribute("aria-label", x.sym + " 차트 탭 " + where + " 열기");
      if (x.sym === mark) { tr.dataset.on = "1"; go.title = "차트에서 보던 종목 · " + where + "에서 보기"; go.setAttribute("aria-label", x.sym + " — 차트에서 보던 종목, 차트 탭 " + where + " 열기"); }
      const dot = make("i"); dot.style.background = cmpColor(x.sym); go.appendChild(dot); go.appendChild(document.createTextNode(x.sym)); th.appendChild(go); tr.appendChild(th); tb.appendChild(tr);
      if (x.rsi == null && x.bzone == null) { const td = make("td", "저장 일봉이 " + x.have + "일뿐이라 RSI(" + (RSZ_N + 2) + "일)·밴드(" + (BDZ_N + 1) + "일)를 아직 셀 수 없음", "soft"); td.colSpan = 5; tr.appendChild(td); return; }
      if (x.rsi == null) tr.appendChild(make("td", (RSZ_N + 2) + "일 이상 쌓이면 표시", "num zncno"));
      else { const on = x.zone !== "mid", td = make("td", x.rsi.toFixed(1), "num" + (on ? " zncon" : ""));
        td.appendChild(make("small", x.zone === "hi" ? RSZ_HI + " 이상" + days(x.zrun) : x.zone === "lo" ? RSZ_LO + " 이하" + days(x.zrun) : RSZ_LO + "~" + RSZ_HI + " 사이", "znczone"));
        td.appendChild(make("small", two(RSZ_HI + " 이상 " + x.nHi + "일", RSZ_LO + " 이하 " + x.nLo + "일"))); tr.appendChild(td); }
      if (x.wk == null) { const td = make("td", "–", "num zncno"); if (x.wkNeed != null) td.appendChild(make("small", x.wkNeed + "주부터")); if (x.wkN != null) td.title = "주봉 " + x.wkN + "개(주봉 RSI 는 " + x.wkNeed + "개부터)"; tr.appendChild(td); }
      else { const on = x.wkZone !== "mid", td = make("td", x.wk.toFixed(1), "num" + (on ? " zncon" : ""));
        if (on) td.appendChild(make("small", x.wkZone === "hi" ? RSZ_HI + " 이상" : RSZ_LO + " 이하", "znczone"));
        td.appendChild(make("small", x.wkRun + (x.wkWhole ? "주+" : "주째"), x.wkFlip ? "zncpart" : null));
        if (x.wkDiff) td.appendChild(make("small", "일봉과 다름"));
        td.title = ymd(x.wkD) + "에 끝난 주 기준 · 주봉 " + x.wkN + "개" + (x.wkPrev == null ? "" : " · 한 주 전 " + x.wkPrev.toFixed(1))
          + (x.wkPart ? " · 마지막 주는 " + x.wkDays + "거래일만 들어 있어 덜 끝났을 수 있음" + (x.wkDone == null ? "" : "(끝난 주까지만 세면 " + x.wkDone.toFixed(1) + ")") : "");
        tr.appendChild(td); }
      if (x.bzone == null) { const td = make("td", (BDZ_N + 1) + "일 이상 쌓이면 표시", "num zncno"); td.colSpan = 3; tr.appendChild(td); return; }
      const on = x.bzone !== "in", td = make("td", x.pb == null ? "–" : Math.round(x.pb) + "%", "num" + (on ? " zncon" : ""));
      td.appendChild(make("small", x.bzone === "up" ? "상단 위" + days(x.brun) : x.bzone === "dn" ? "하단 아래" + days(x.brun) : x.pb == null ? "폭 0(종가가 모두 같음)" : "밴드 안", "znczone"));
      td.appendChild(make("small", two("상단 위 " + x.nUp + "일", "하단 아래 " + x.nDn + "일")));
      td.title = "하단 $" + x.T.now.dn.toFixed(2) + " · 20일 평균 $" + x.T.now.m.toFixed(2) + " · 상단 $" + x.T.now.up.toFixed(2); tr.appendChild(td);
      if (x.bwZone == null) { const tb2 = make("td", "–", "num zncno"); if (x.bwNeed != null) tb2.appendChild(make("small", x.bwNeed + "주부터")); if (x.bwN != null) tb2.title = "주봉 " + x.bwN + "개(주봉 밴드는 " + x.bwNeed + "개부터)"; tr.appendChild(tb2); }
      else { const out = x.bwZone !== "in", pos = v => (v == null ? "폭 0" : Math.round(v) + "%"), tb2 = make("td", x.bw == null ? "–" : Math.round(x.bw) + "%", "num" + (out ? " zncon" : ""));
        if (out) tb2.appendChild(make("small", x.bwZone === "up" ? "상단 위" : "하단 아래", "znczone"));
        tb2.appendChild(make("small", x.bwRun + (x.bwWhole ? "주+" : "주째"), x.bwFlip ? "zncpart" : null));
        if (x.bwDiff) tb2.appendChild(make("small", "일봉과 다름"));
        tb2.title = ymd(x.bwD) + "에 끝난 주 기준 · 주봉 " + x.bwN + "개 · 하단 $" + x.bwDn.toFixed(2) + " · 20주 평균 $" + x.bwM.toFixed(2) + " · 상단 $" + x.bwUp.toFixed(2) + " · 주봉 밴드 폭 " + x.bwW.toFixed(1) + "%" + (x.bwPrev == null ? "" : " · 한 주 전 " + pos(x.bwPrev))
          + (x.bwPart ? " · 마지막 주는 " + x.bwDays + "거래일만 들어 있어 덜 끝났을 수 있음" + (x.bwDoneZone == null ? "" : "(끝난 주까지만 세면 " + pos(x.bwDone) + ")") : "");
        tr.appendChild(tb2); }
      const tw = make("td", x.w.toFixed(1) + "%", "num");
      tw.appendChild(make("small", x.wRank == null ? "견줄 날 없음" : "더 좁았던 날 " + Math.round(x.wRank) + "%")); tw.appendChild(make("small", "가운데 값 " + x.wMed.toFixed(1) + "%"));
      tw.title = "가장 넓었던 날 " + ymd(x.T.wMaxD) + " " + x.T.wMax.toFixed(1) + "% · 가장 좁았던 날 " + ymd(x.T.wMinD) + " " + x.T.wMin.toFixed(1) + "% (" + x.total + "거래일)"; tr.appendChild(tw);
    });
    const C = zncCount(rows), last = rows.map(x => x.date).filter(Boolean).sort().pop(), names = L => (L.length ? "(" + L.join("·") + ")" : "");
    if (!C.n && !C.nb) sum.textContent = "RSI·밴드를 계산할 수 있는 종목이 없습니다(" + (BDZ_N + 1) + "거래일 미만).";
    else sum.textContent = (last ? ymd(last) + " 종가 기준 " : "") + (C.n ? "RSI " + RSZ_HI + " 이상 " + C.hi.length + "개" + names(C.hi) + " · " + RSZ_LO + " 이하 " + C.lo.length + "개" + names(C.lo) + " / " + C.n + "개. " : "")
      + (C.nb ? "밴드 상단 위에서 끝난 종목 " + C.up.length + "개" + names(C.up) + " · 하단 아래 " + C.dn.length + "개" + names(C.dn) + " / " + C.nb + "개." : "")
      + (C.nw ? " 주봉 RSI 로 세면 " + RSZ_HI + " 이상 " + C.wkHi.length + "개" + names(C.wkHi) + " · " + RSZ_LO + " 이하 " + C.wkLo.length + "개" + names(C.wkLo) + " / " + C.nw + "개 — 일봉과 주봉이 다른 구간인 종목 " + C.wkDiff.length + "개" + names(C.wkDiff) + "."
        + (C.wkFlip.length ? " 덜 끝난 주 때문에 끝난 주와 구간이 다른 종목: " + C.wkFlip.join("·") + "." : "") : "")
      + (C.nbw ? " 20주 밴드로 세면 상단 위 " + C.bwUp.length + "개" + names(C.bwUp) + " · 하단 아래 " + C.bwDn.length + "개" + names(C.bwDn) + " / " + C.nbw + "개 — 일봉 밴드와 다른 구간인 종목 " + C.bwDiff.length + "개" + names(C.bwDiff) + "."
        + (C.bwFlip.length ? " 덜 끝난 주 때문에 끝난 주와 밴드 구간이 다른 종목: " + C.bwFlip.join("·") + "." : "") : "");
    const odd = rows.filter(x => x.date && last && x.date !== last), short = rows.filter(x => x.total != null && S.n && x.total < S.n);
    foot.textContent = (odd.length ? "마지막 거래일이 다른 종목: " + odd.map(x => x.sym + " " + ymd(x.date)).join(", ") + ". " : "")
      + (short.length ? "기록이 1년보다 짧아 저장된 날만 센 종목: " + short.map(x => x.sym + " " + x.total + "일").join(", ") + ". " : "")
      + "RSI " + RSZ_N + " = 최근 오른 폭과 내린 폭을 견준 0~100 값(Wilder 방식, 차트의 RSI 와 같은 셈). 밴드 = 20일 평균 ± 표준편차의 2배, 밴드 안 위치 = (마지막 종가 − 하단) ÷ (상단 − 하단) — 0% 가 하단, 100% 가 상단이며 밖에서 끝나면 0% 아래나 100% 위로 나옵니다. "
      + "주봉 RSI = 월~금 한 주의 마지막 종가로 같은 RSI " + RSZ_N + " 를 주 단위로 센 값(차트 탭 \"RSI\" 칸의 주봉 줄과 같은 셈, 주봉 " + (RSZ_N + 2) + "개부터). \"N주째\" = 주봉 RSI 가 지금 구간(" + RSZ_HI + " 이상 · " + RSZ_LO + " 이하 · 그 사이)에 이어서 머문 주 수(\"주+\"는 셀 수 있는 첫 주부터 줄곧), \"일봉과 다름\" = 일봉 RSI 와 구간이 다르다는 사실 표시일 뿐 신호가 아닙니다. "
      + "아직 끝나지 않은 주는 그 주 마지막으로 저장된 종가로 세어 주가 끝나면 값이 바뀔 수 있고(그 때문에 끝난 주와 구간이 다르면 \"N주째\"가 노란색), 위에서 고른 기간(1년·전체)과 상관없는 한 값이며, 저장 기록이 짧아 더 긴 기록으로 셈하는 다른 차트의 주봉 RSI 와 조금 다를 수 있습니다. "
      + "주봉 밴드 = 같은 20·2배 밴드를 주 종가 20개로 센 것(차트 탭 \"밴드\" 칸의 주봉 줄과 같은 셈, 주봉 " + BDZ_N + "개부터) — 값은 20주 밴드 안 위치(하단 0% · 상단 100%), \"N주째\" = 상단 위 · 하단 아래 · 밴드 안 가운데 지금 구간에 이어서 머문 주 수이고, 덜 끝난 주·기간 버튼과의 관계는 주봉 RSI 와 같습니다. \"일봉과 다름\"은 일봉 밴드와 구간이 다르다는 사실 표시일 뿐입니다. "
      + "밴드 폭 = (상단 − 하단) ÷ 20일 평균. \"더 좁았던 날\" = " + lab + " 가운데 지금보다 폭이 좁았던 날의 몫(낮을수록 요즘 띠가 좁은 편), 가운데 값 = 그 기간 밴드 폭의 가운데 값. "
      + "작은 글씨 둘째 줄 = " + lab + " 동안 RSI 가 " + RSZ_HI + " 이상·" + RSZ_LO + " 이하였던 날 수, 종가가 상단 위·하단 아래에서 끝난 날 수. \"일째\" = 마지막 거래일까지 끊기지 않고 이어진 거래일 수(\"일+\"는 센 기간 첫날부터 이어짐). "
      + RSZ_HI + "·" + RSZ_LO + ", 20일·2배는 널리 쓰는 관습값으로 고정했으며 종목에 맞춰 고른 값이 아닙니다. 그 뒤 며칠 동안의 움직임은 차트 탭 \"RSI\"·\"밴드\" 칸에 종목별로 있습니다(차트 탭 칸과 같은 계산). 밴드 칸을 길게 누르거나 마우스를 올리면 하단·평균·상단 가격. "
      + "가격: 저장된 확정 일봉 종가(분할 조정, 배당 미반영)라 받아 둔 지금 가격은 넣지 않았습니다. 종목끼리 같이 움직여 \"N개\"는 서로 독립인 셈이 아닙니다. "
      + "왼쪽 종목 이름을 누르면 그 종목 차트 탭의 짝 칸으로 갑니다 — 밴드 안 위치 · 주봉 밴드 · 밴드 폭 순으로 세워 두었으면 \"밴드\" 칸, 그 밖이면 \"RSI\" 칸(위에서 고른 기간 그대로). "
      + "머리글을 누르면 그 값 순으로 줄을 세웁니다(좋고 나쁨의 순위가 아님). 지금 위치를 잰 것일 뿐 앞으로의 방향이나 확률이 아니며 매수·매도 추천이 아닙니다.";
    give(rows);
    try { sum.textContent += zncFromSay(S.from, mark); } catch (e) { /* 덧붙임만 못 함 */ }
  }
  const later = () => { if (currentTab === "compare") { try { paint(); } catch (e) { /* 이 표가 실패해도 다른 표는 그대로 둔다 */ } } };
  const prev = onShow.compare; onShow.compare = function () { if (Date.now() - S.fromT > 4000) S.from = ""; if (prev) prev(); later(); };   // 단추로 온 때(4초 안, 한 번 누름에 탭 열기가 두 번 불릴 수 있음)만 "보던 종목"을 남기고, 탭을 그냥 열면 지움(2026-12-27 20:11)
  document.addEventListener("click", e => { if (!e.target.closest) return; const go = e.target.closest("#chartRszGo,#chartBdzGo");
    if (e.target.closest("[data-cscope],#cmpPick")) setTimeout(later, 0);
    else if (go) { S.from = (typeof state !== "undefined" && state && typeof state.sym === "string") ? state.sym : ""; S.fromT = Date.now(); if (S.from) S.pick = S.from; const f = zncFromChart(go.dataset.n, go.id === "chartRszGo" ? "rsi" : "bdz");
      if (f.n != null) { S.n = f.n; try { localStorage.setItem(ZNC_NKEY, String(S.n)); } catch (x) { /* 기억만 못 함 */ } }
      if (f.key) { S.key = f.key; S.dir = -1; }
      if (typeof showTab === "function") showTab("compare"); if (typeof cddGoTo === "function") cddGoTo("cmpZonBox"); } }, true);   // 누른 버튼이 다시 그려지며 사라지므로 먼저(capture) 듣는다. 차트 탭 RSI · 밴드 칸 단추(rsizone.js #chartRszGo · bandzone.js #chartBdzGo)는 같은 기간 · 그 값 높은 순으로 이 표를 연다(2026-12-27 19:51)
  document.addEventListener("books-ready", () => setTimeout(later, 0));
})();
