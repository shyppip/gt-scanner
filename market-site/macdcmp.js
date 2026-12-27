// macdcmp.js — 비교 탭 "MACD" 표 (2026-12-23 개발 작업).
// 관심종목마다 MACD(12·26·9)가 지금 신호선 위인지 아래인지를 한 표로 견준다:
//   지금 상태와 며칠째인지 · 주봉으로 세면 위인지 아래인지와 몇 주째인지(2026-12-23 06:30 추가, macdx.js mcxWeek) · 마지막으로 신호선을 넘은 날과 그 뒤 종가 등락 · MACD 와 신호선의 차이(종가 대비 %, 벌어지는 중인지 좁혀지는 중인지, MACD 가 0 위인지) · 고른 기간에 위로·아래로 넘은 횟수.
// 머리글을 누르면 그 값 순으로 줄을 세운다(좋고 나쁨의 순위가 아님).
// 계산은 차트 탭 "MACD 가 신호선을 넘은 날 뒤" 칸과 같은 함수(macdx.js mcxTable) — 두 화면 값이 늘 같다. 가격은 저장된 확정 일봉. 커넥터·db 는 부르지 않는다.
// 12·26·9 는 널리 쓰는 관습값으로 고정이며 결과를 보고 바꾸지 않는다(고정 규칙 7-9).
// 2026-12-25: "무엇을 넘은 날" 고르기(신호선 · 0선, 차트 탭 "MACD" 칸과 같은 두 보기). 0선이면 지금·주봉·넘은 뒤·넘은 횟수가 모두 0선(12일 평균 = 26일 평균인 자리) 기준이 되고 "차이"는 MACD ÷ 종가가 된다. mcxTable 의 셋째 값과 mcxWeek 의 now.zero 를 그대로 쓴다.
// 지난 기록을 센 것일 뿐 — 신호·확률·예측·점수·매수·매도 판단을 만들지 않는다. 글자는 textContent 로만 넣는다.
// 2026-12-27 19:10: 표 아래 "차트 탭 MACD 칸에서 자세히" — 종목을 고르고 누르면 그 종목 차트의 MACD 칸이 같은 기간 · 같은 기준(신호선 · 0선)으로 열린다(mccPickSym · #cmpMcxGoSel · #cmpMcxChart, quickfind.js qfGo · macdx.js mcxSetPick). adxcmp.js #cmpAdxChart 와 같은 방식.
// macdx.js·compare.js(cmpScope*·cmpColor·cddGoTo)·daycmp.js 다음에 불러온다. mccSpan·mccRow·mccSort·mccCount 는 node 로 테스트할 수 있다.
const MCC_KEYS = ["order", "runS", "wkS", "after", "gap", "nx"], MCC_NKEY = "cmp-mcx-span", MCC_SPANS = [[252, "1년"], [0, "전체"]], MCC_BYS = [["sig", "신호선"], ["zero", "0선"]];
// 2026-12-27 19:10: "차트 탭 MACD 칸에서 자세히" 고르기 칸의 처음 값 — 전에 고른 종목이 표에 있으면 그것, 아니면 표 맨 위(지금 정렬) 종목, 없으면 ""
function mccPickSym(list, prev) { const a = Array.isArray(list) ? list.filter(x => typeof x === "string" && x) : []; return a.indexOf(prev) >= 0 ? prev : a[0] || ""; }
// 저장된 글자·버튼 값 → 고를 수 있는 기간(252·0). 모르는 값은 1년
function mccSpan(v) { const n = Number(v); return v !== null && v !== "" && v !== undefined && MCC_SPANS.some(x => x[0] === n) ? n : 252; }
// 기억한 글자("252" · "0" = 신호선, "252|zero" · "0|zero" = 0선) → {span, by}. 모르는 글자는 1년 · 신호선
function mccPick(t) { const a = typeof t === "string" ? t.split("|") : [], ok = a.length === 1 || (a.length === 2 && a[1] === "zero"); return ok ? { span: mccSpan(a[0]), by: a[1] === "zero" ? "zero" : "sig" } : { span: 252, by: "sig" }; }
// T = mcxTable(rows, span) 결과 → 표 한 줄. 기록이 모자라면(T.ok 아님) 값은 모두 null
//   state "up"|"dn"|"flat" · run = 마지막으로 넘은 날을 1일째로 센 거래일 수(넘은 적 없으면 null) · runS = 줄 세우기용(위 = +run, 아래 = −run)
//   lastK·lastD = 마지막으로 넘은 쪽("up"|"dn")과 날짜 · lastC = 그날 종가 · after = 그날 종가 → 마지막 종가 %(마지막 거래일에 넘었으면 null)
//   gap = (MACD − 신호선) ÷ 마지막 종가 × 100 · trend = "new"(마지막 거래일에 넘음)|"wide"(벌어지는 중)|"narrow"(좁혀지는 중)|"same" · zero = MACD 가 0 보다 "up"|"dn"|"flat"
//   T.by 가 "zero"(0선 보기)면 위의 신호선 자리에 0선이 들어간다: state·run·lastK… = 0선 기준, gap = MACD ÷ 종가 × 100, trend = 0선에서 멀어지는 중("wide")·좁혀지는 중("narrow"). side = 신호선보다 "up"|"dn"|"flat"(두 보기에서 늘 같은 뜻)
//   upN·dnN = 센 기간에 위로·아래로 넘은 횟수 · nx = 둘의 합
// K = mcxWeek(rows) 결과(주봉 MACD) → 표의 "주봉" 칸 값. 못 세면(K 없음·주봉 35개 미만) wk 는 null 이고 wkN·wkNeed 만 채운다
//   wk "up"|"dn"|"flat"(마지막 주까지 센 값) · wkRun = 넘은 주를 1주째로 센 주 수(넘은 적 없으면 null) · wkS = 줄 세우기용(위 +wkRun, 아래 −wkRun, 넘은 적 없으면 null)
//   wkD = 그 주 마지막 거래일 · wkDays = 그 주에 든 거래일 수 · wkPart = 마지막 주가 덜 끝났을 수 있음 · wkDone = 끝난 주까지만 센 상태(덜 끝난 주가 아니면 wk 와 같음, 셀 수 없으면 null)
//   wkFlip = 덜 끝난 주 때문에 위·아래가 끝난 주와 다름
// by = "zero" 면 주봉 MACD 가 0 보다 위인지로 센다(mcxWkSnap 의 zero)
function mccWeek(K, by) {
  const o = { wk: null, wkRun: null, wkS: null, wkN: K && isFinite(K.n) ? K.n : 0, wkNeed: K && isFinite(K.need) ? K.need : null, wkD: null, wkDays: null, wkPart: false, wkDone: null, wkFlip: false };
  if (!K || !K.ok || !K.now) return o;
  const sel = S => (S && by === "zero" ? Object.assign({}, S, S.zero) : S), N = sel(K.now), D = sel(K.done) || null;
  o.wk = N.state; o.wkRun = N.run == null ? null : N.run; o.wkS = N.run == null ? null : N.state === "up" ? N.run : N.state === "dn" ? -N.run : 0;
  o.wkD = N.d; o.wkDays = N.days == null ? null : N.days; o.wkPart = !!K.partial; o.wkDone = D ? D.state : null; o.wkFlip = o.wkPart && !!D && D.state !== N.state;
  return o;
}
// 넷째 값 K(mcxWeek 결과)는 안 줘도 된다 — 안 주면 주봉 값(wk…)은 모두 "못 셈"이고 나머지 값은 예전과 같다. wkDiff = 일봉과 주봉이 서로 다른 쪽(한쪽이 위, 다른 쪽이 아래)
function mccRow(sym, T, span, K) {
  const zr = !!T && T.by === "zero";
  const r = { sym, by: zr ? "zero" : "sig", ok: !!(T && T.ok), n: T ? (T.ok ? T.total : T.n) : 0, full: false, to: null, c: null, state: null, run: null, runS: null, lastK: null, lastD: null, lastC: null, after: null,
    line: null, sig: null, hist: null, gap: null, trend: null, zero: null, side: null, upN: null, dnN: null, nx: null, wkDiff: false };
  Object.assign(r, mccWeek(K, r.by));
  if (!r.ok) return r;
  const R = T.R, L = R.length - 1, X = T.lastX;
  r.full = !span || T.total === span; r.to = R[L].d; r.c = R[L].c; r.state = T.state; r.run = T.run;
  r.runS = T.run == null ? null : T.state === "up" ? T.run : T.state === "dn" ? -T.run : 0;
  if (X) { r.lastK = X.k; r.lastD = R[X.i].d; r.lastC = R[X.i].c; r.after = X.i < L ? (R[L].c / R[X.i].c - 1) * 100 : null; }
  r.line = T.line; r.sig = T.sig; r.hist = T.hist; const now = zr ? T.line : T.hist, was = zr ? T.M.line[L - 1] : T.prev; r.gap = now / R[L].c * 100;
  const same = (now > 0) === (was > 0) && was !== 0 && was != null, wid = Math.abs(now) - Math.abs(was || 0);
  r.trend = !same ? "new" : Math.abs(wid) < 0.005 ? "same" : wid > 0 ? "wide" : "narrow";
  r.zero = T.line > 0 ? "up" : T.line < 0 ? "dn" : "flat";
  r.side = T.hist > 0 ? "up" : T.hist < 0 ? "dn" : "flat";
  r.upN = T.up.idx.length; r.dnN = T.dn.idx.length; r.nx = r.upN + r.dnN;
  r.wkDiff = (r.state === "up" && r.wk === "dn") || (r.state === "dn" && r.wk === "up");
  return r;
}
// 값으로 줄을 세운다. 값이 없는 줄은 늘 맨 아래, 입력은 바꾸지 않는다. 같은 값이면 내 순서
function mccSort(rows, key, dir) {
  if (key === "order" || MCC_KEYS.indexOf(key) < 0) return rows.slice();
  return rows.map((x, i) => ({ x, i, v: x[key] })).sort((a, b) => (a.v == null) - (b.v == null) || (a.v == null ? 0 : (a.v - b.v) * dir) || a.i - b.i).map(o => o.x);
}
// 요약: 마지막 거래일이 가장 늦은 날(k)인 종목만 세어 신호선 위(up)·아래(dn)·같음(flat)인 종목,
// 그날 위로 넘은 종목(newUp)·아래로 넘은 종목(newDn), 마지막 거래일이 다른 종목(odd), 기록이 모자란 종목(few)
// 주봉(같은 종목들만): 주봉 MACD 가 신호선 위(wkUp)·아래(wkDn)·같음(wkFlat), 일봉과 다른 쪽(wkDiff), 덜 끝난 주 때문에 끝난 주와 다른 쪽(wkFlip), 주봉이 모자라 못 센 종목(wkFew)
function mccCount(rows) {
  const L = rows.filter(x => x.ok), k = L.map(x => x.to).sort().pop() || null, S = L.filter(x => x.to === k), pick = f => S.filter(f).map(x => x.sym);
  return { n: L.length, k, day: S.length, up: pick(x => x.state === "up"), dn: pick(x => x.state === "dn"), flat: pick(x => x.state === "flat"),
    newUp: pick(x => x.run === 1 && x.lastK === "up"), newDn: pick(x => x.run === 1 && x.lastK === "dn"),
    odd: L.filter(x => x.to !== k).map(x => x.sym), few: rows.filter(x => !x.ok).map(x => x.sym),
    wkUp: pick(x => x.wk === "up"), wkDn: pick(x => x.wk === "dn"), wkFlat: pick(x => x.wk === "flat"), wkDiff: pick(x => x.wkDiff), wkFlip: pick(x => x.wkFlip), wkFew: pick(x => x.wk == null) };
}
// 2026-12-27 20:11: 차트 탭 단추("비교 탭에서 관심종목 전체와 보기")로 왔을 때 표에서 표시할 "보던 종목" — from 이 줄 목록(syms)에 있으면 그 티커, 없거나 비면 ""
function mccFromMark(from, syms) { return typeof from === "string" && from !== "" && Array.isArray(syms) && syms.indexOf(from) >= 0 ? from : ""; }
// 요약 끝에 덧붙일 글: 표에 있으면 그 줄을 표시했다는 말, 지금 범위(관심종목 · 고른 종목) 밖이면 표에 없다는 말, 온 종목이 없으면 ""
function mccFromSay(from, mark) { if (typeof from !== "string" || !from) return ""; return mark ? " 차트에서 보던 " + from + " 줄을 옅은 바탕 · 왼쪽 세로줄로 표시했습니다." : " 차트에서 보던 " + from + " 은(는) 지금 범위의 표에 없습니다(범위를 '관심종목 전체'로 바꾸거나 관심종목에 넣으면 보입니다)."; }
if (typeof module !== "undefined") module.exports = { mccFromMark, mccFromSay, MCC_KEYS, MCC_SPANS, MCC_BYS, mccPickSym, mccSpan, mccPick, mccWeek, mccRow, mccSort, mccCount };

if (typeof document !== "undefined" && typeof onShow !== "undefined") (function () {
  const S = { from: "", fromT: 0, key: "order", dir: -1, span: 252, by: "sig", pick: "" };
  try { Object.assign(S, mccPick(localStorage.getItem(MCC_NKEY))); } catch (e) { /* 기본 1년 */ }
  const make = (tag, text, cls) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; return x; };
  const $id = id => document.getElementById(id), ymd = d => d.slice(2).replace(/-/g, "/"), md = d => +d.slice(5, 7) + "/" + +d.slice(8, 10);
  const pct = v => (v == null ? "–" : (Math.abs(v) < 0.05 ? "" : v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(1) + "%"), tone = v => (v == null || Math.abs(v) < 0.05 ? "" : v > 0 ? " up" : " down");
  const gp = v => (Math.abs(v) < 0.005 ? "0.00%" : (v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(2) + "%");
  const sgn = v => (Math.abs(v) < 0.005 ? "0.00" : (v < 0 ? "\u2212" : "+") + Math.abs(v).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
  const names = L => (L.length ? "(" + L.join("·") + ")" : ""), usd = v => "$" + v.toFixed(2), spanName = v => (MCC_SPANS.find(x => x[0] === v) || MCC_SPANS[0])[1];
  const ln = () => (S.by === "zero" ? "0선" : "신호선"), ST = v => (v === "flat" ? "같음" : ln() + (v === "up" ? " 위" : " 아래")), SD = { up: "신호선 위", dn: "신호선 아래", flat: "신호선과 같음" }, WK = { up: "위", dn: "아래", flat: "같음" }, TR = { "new": "그날 넘음", wide: "벌어지는 중", narrow: "좁혀지는 중", same: "그대로" }, TZ = { "new": "그날 넘음", wide: "멀어지는 중", narrow: "좁혀지는 중", same: "그대로" }, ZR = { up: "0선 위", dn: "0선 아래", flat: "0선" };
  function box() {
    let b = $id("cmpMcxBox");
    if (!b) {
      if (!$id("cmpFoot")) return null;
      b = make("section"); b.id = "cmpMcxBox"; b.setAttribute("aria-label", "MACD 견주기");
      const st = make("style"), T = "#cmpMcxTable";
      st.textContent = T + " tbody tr[data-on]>*{background:rgba(128,128,128,.14)}" + T + " tbody tr[data-on]>th{box-shadow:inset 3px 0 0 var(--ma5)}" + "#cmpMcxBox{display:flex;flex-direction:column;gap:10px}#cmpMcxBox .dsh{margin:8px 0 -2px;font-size:15px}#cmpMcxSegs{display:flex;flex-wrap:wrap;gap:8px}#cmpMcxSpan,#cmpMcxBy{align-self:flex-start;flex-wrap:wrap}#cmpMcxSpan button,#cmpMcxBy button{min-height:40px}"
        + T + " th," + T + " td{white-space:nowrap}" + T + " thead th{padding:0;vertical-align:bottom}" + T + " thead th:first-child{width:20%}" + T + " thead th:nth-child(2){width:19%}" + T + " thead th:nth-child(3){width:12%}" + T + " thead th:nth-child(6){width:15%}"
        + T + " thead th button{width:100%;min-height:44px;padding:9px 6px 9px 0;font-size:11.5px;line-height:1.3;text-align:right;color:var(--soft);white-space:normal;word-break:keep-all}" + T + " thead th:first-child button{text-align:left;padding-left:12px}"
        + T + " thead th button span," + T + " thead th button small{display:block}" + T + " thead th button small{font-size:10.5px;font-weight:400;color:var(--muted)}" + T + " thead th[aria-sort] button span{color:var(--ink);font-weight:600}"
        + T + " tbody th{vertical-align:top}" + T + " tbody th .go{padding:9px 2px 0 12px}" + T + " tbody th small{display:block;padding:0 2px 9px 29px;font-size:10.5px;font-weight:400;color:var(--muted);text-align:left}" + T + " tbody th small.mccpart{color:var(--ma5)}"
        + T + " td{padding:9px 6px 9px 0;font-size:12.5px;vertical-align:top}" + T + " td.mccst{font-family:var(--body);font-size:12px}"
        + T + " td small{display:block;font-family:var(--body);font-size:10.5px;font-weight:400;color:var(--muted);line-height:1.4;white-space:normal;word-break:keep-all}" + T + " td small.mccpart," + T + " td small.mccnew{color:var(--ma5)}"
        + T + " td.soft{color:var(--muted);font-family:var(--body);font-size:12px;white-space:normal}"
        + "#cmpMcxGo{display:flex;flex-wrap:wrap;align-items:center;gap:8px}#cmpMcxGo[hidden]{display:none}#cmpMcxGo label{font-size:12.5px;color:var(--soft)}#cmpMcxGo select{min-height:44px;min-width:96px;font:inherit;font-size:14px;color:var(--ink);background:var(--panel);border:1px solid var(--line);border-radius:10px;padding:6px 10px}#cmpMcxGo .wbtn{min-height:44px}"
        + "@media (max-width:379px){" + T + " tbody th .go{padding-left:8px;gap:4px;font-size:12px}" + T + " tbody th small{padding-left:22px}" + T + " thead th:first-child button{padding-left:8px}" + T + " td{padding-right:4px;font-size:11.5px}" + T + " td.mccst{font-size:11px}" + T + " td small{font-size:10px}" + T + " thead th button{padding-right:4px}}";
      b.appendChild(st);
      b.appendChild(make("h2", "MACD · 신호선 · 0선 (지난 기록)", "dsh"));
      const sg = make("div"), h = make("div", null, "seg"); sg.id = "cmpMcxSegs"; h.id = "cmpMcxBy"; h.setAttribute("role", "group"); h.setAttribute("aria-label", "무엇을 넘은 날");
      MCC_BYS.forEach(([v, t]) => { const x = make("button", t); x.type = "button"; x.dataset.mccb = v; h.appendChild(x); }); sg.appendChild(h); b.appendChild(sg);
      const g = make("div", null, "seg"); g.id = "cmpMcxSpan"; g.setAttribute("role", "group"); g.setAttribute("aria-label", "넘은 횟수를 셀 기간");
      MCC_SPANS.forEach(([v, t]) => { const x = make("button", t); x.type = "button"; x.dataset.mccn = String(v); g.appendChild(x); }); sg.appendChild(g);
      b.appendChild(cmpScopeSeg("cmpMcxScope", "MACD"));
      const put = (tag, id, cls) => { const x = make(tag, null, cls); x.id = id; b.appendChild(x); return x; };
      put("p", "cmpMcxSum", "foot").setAttribute("role", "status");
      const t = make("table"); t.id = "cmpMcxTable"; put("div", "cmpMcxWrap", "tbl").appendChild(t);
      // 2026-12-27 19:10: 한 종목을 골라 차트 탭 MACD 칸(같은 셈 · 넘은 날 뒤 5 · 10 · 20거래일 움직임 표)으로 가는 줄
      const gz = put("div", "cmpMcxGo", "mccgo"), lb = make("label", "차트 탭 MACD 칸에서 자세히:"), sl = make("select"), bz = make("button", "보기 ›", "wbtn");
      sl.id = "cmpMcxGoSel"; lb.htmlFor = "cmpMcxGoSel"; bz.type = "button"; bz.id = "cmpMcxChart"; gz.appendChild(lb); gz.appendChild(sl); gz.appendChild(bz); gz.hidden = true;
      sl.addEventListener("change", () => { S.pick = sl.value; });
      put("p", "cmpMcxFoot", "foot");
      b.addEventListener("click", e => {
        const z = e.target.closest("button[data-mccb]"), v = e.target.closest("button[data-mccn]"), s = e.target.closest("button[data-mccs]"), o = e.target.closest("button[data-mcco]");
        if (z) { setPick(S.span, z.dataset.mccb); paint(); const f = b.querySelector('[data-mccb="' + S.by + '"]'); if (f) f.focus({ preventScroll: true }); }
        else if (v) { setPick(v.dataset.mccn, S.by); paint(); const f = b.querySelector('[data-mccn="' + S.span + '"]'); if (f) f.focus({ preventScroll: true }); }
        else if (s) { const k = s.dataset.mccs; if (k !== "order" && S.key === k) S.dir *= -1; else { S.key = k; S.dir = -1; } paint(); const f = b.querySelector('[data-mccs="' + k + '"]'); if (f) f.focus({ preventScroll: true }); }
        else if (o) openChart(o.dataset.mcco);
        else if (e.target.closest("#cmpMcxChart")) toChart();
      });
    }
    const a = ["cmpDrgBox", "cmpWkyBox", "cmpYtdBox", "cmpZonBox", "cmpFinBox", "cmpMixBox", "cmpHoldBox", "cmpHilBox", "cmpVspBox", "cmpMavBox", "cmpGapBox", "cmpWkdBox", "cmpStkBox", "cmpDcaBox", "cmpKrwBox", "cmpEmBox", "cmpUdBox", "cmpMonBox", "cmpDdBox", "cmpRelBox", "cmp24Box", "cmpFoot"].map($id).find(Boolean);   // 비교 탭 맨 아래
    if (a && b.previousElementSibling !== a) a.after(b);
    return b;
  }
  // 고른 종목 차트의 MACD 칸을 이 표와 같은 기간 · 기준으로 연다. 기능 찾기(quickfind.js qfGo)가 없으면 그 종목 차트 맨 위만 연다
  function fillGo(list) {
    const g = $id("cmpMcxGo"), sel = $id("cmpMcxGoSel"); if (!g || !sel) return;
    S.pick = mccPickSym(list, S.pick); sel.textContent = ""; g.hidden = !S.pick;
    list.forEach(sym => { const o = make("option", sym); o.value = sym; if (sym === S.pick) o.selected = true; sel.appendChild(o); });
  }
  function toChart() {
    const sel = $id("cmpMcxGoSel"), sym = sel && sel.value; if (!sym) return; S.pick = sym;
    try { if (typeof window.mcxSetPick === "function") window.mcxSetPick(S.span, S.by); } catch (e) { /* 기간 · 기준만 못 맞춤 */ }
    if (typeof window.qfGo === "function") window.qfGo(sym + ">chart:MACD 가 신호선을 넘은 날 뒤"); else openChart(sym);
  }
  // 2026-12-28 08:33: 표의 종목 이름을 누를 때(cmpgo.js CGO_PRE) 차트 탭 MACD 칸도 이 표와 같은 기간 · 기준(신호선 · 0선)으로 — toChart 와 같은 맞춤
  window.mccGoPre = sym => { if (sym) S.pick = String(sym); if (typeof window.mcxSetPick === "function") window.mcxSetPick(S.span, S.by); };
  function setPick(v, w) { const n = mccSpan(v), k = w === "zero" ? "zero" : "sig"; if (n === S.span && k === S.by) return; S.span = n; S.by = k; try { localStorage.setItem(MCC_NKEY, n + (k === "zero" ? "|zero" : "")); } catch (e) { /* 기억만 못 함 */ } }
  function head(t, cols) {
    const hr = make("tr");
    cols.forEach(h => { const th = make("th"), bt = make("button"), on = S.key === h[0] && h[0] !== "order"; th.scope = "col"; bt.type = "button"; bt.dataset.mccs = h[0];
      bt.appendChild(make("span", h[1] + (on ? (S.dir > 0 ? " ▲" : " ▼") : ""))); if (h[2]) bt.appendChild(make("small", h[2]));
      bt.setAttribute("aria-label", h[0] === "order" ? "내 순서로 되돌리기" : h[1] + " " + (h[2] || "") + " 순으로 정렬"); if (on) th.setAttribute("aria-sort", S.dir > 0 ? "ascending" : "descending");
      th.appendChild(bt); hr.appendChild(th); });
    t.appendChild(make("thead")).appendChild(hr); return t.appendChild(make("tbody"));
  }
  // 그린 줄을 cmpexport.js 의 "MACD 표 내보내기"(kind "mcx")로 넘긴다. 표를 못 그렸으면 give(null) 로 단추를 숨긴다(2026-12-25)
  const GN = { runS: ["지금 위에 오래 있은", "지금 아래에 오래 있은"], wkS: ["주봉으로 위에 오래 있은", "주봉으로 아래에 오래 있은"], after: ["넘은 뒤 등락 높은", "넘은 뒤 등락 낮은"], nx: ["넘은 횟수 많은", "넘은 횟수 적은"] };
  const give = rows => { try { if (typeof cmpExpGive === "function") cmpExpGive("mcx", !rows ? { rows: [] } : { scope: cmpScopeName(), sort: S.key === "order" ? "내 순서" : (S.key === "gap" ? (S.by === "zero" ? "0선과 거리" : "차이") + (S.dir < 0 ? " 높은" : " 낮은") : GN[S.key][S.dir < 0 ? 0 : 1]) + " 순", rows: mccSort(rows, S.key, S.dir).map(r => Object.assign({ date: r.to }, r)), mcx: { by: S.by, span: S.span, need: MCX_FIRST + 2 } }); } catch (e) { /* 내보내기 칸이 실패해도 표는 그대로 */ } };
  function paint() {
    if (typeof cmp === "undefined" || !cmp.ready || typeof mcxTable !== "function" || !box()) return;
    try { cmpScopePaint(); } catch (e) { /* 범위 버튼 글자만 못 맞춤 */ }
    document.querySelectorAll("#cmpMcxSpan button").forEach(x => x.setAttribute("aria-pressed", String(+x.dataset.mccn === S.span)));
    document.querySelectorAll("#cmpMcxBy button").forEach(x => x.setAttribute("aria-pressed", String(x.dataset.mccb === S.by)));
    const zr = S.by === "zero", LN = ln(), t = $id("cmpMcxTable"), sum = $id("cmpMcxSum"), wrap = $id("cmpMcxWrap"), foot = $id("cmpMcxFoot"); t.textContent = ""; foot.textContent = ""; wrap.hidden = true;
    const syms = cmpScopeNow(); if (!syms.length) { fillGo([]); give(null); sum.textContent = cmpScope === "picked" ? CMP_SCOPE_EMPTY : "계산할 수 있는 종목이 없습니다."; return; }
    const rows = syms.map(s => mccRow(s, mcxTable(books[s].rows, S.span, S.by), S.span, typeof mcxWeek === "function" ? mcxWeek(books[s].rows) : null)), C = mccCount(rows), sp = spanName(S.span);
    wrap.hidden = false; t.setAttribute("aria-label", "종목별 MACD 가 " + LN + " 위인지 아래인지와 며칠째인지, 주봉으로 센 위아래와 몇 주째인지, 마지막으로 넘은 날 뒤 등락, " + (zr ? "MACD 가 0선에서 떨어진 거리" : "MACD 와 신호선의 차이") + ", 넘은 횟수");
    const cols = [["order", "종목", "센 날"], ["runS", "지금", "며칠째"], ["wkS", "주봉", "몇 주째"], ["after", "넘은 뒤", "종가 등락"], ["gap", zr ? "0선과 거리" : "차이", "종가 대비"], ["nx", "넘은 횟수", sp]];
    const tb = head(t, cols);
    const mark = mccFromMark(S.from, rows.map(r => r.sym));   // 차트 탭에서 보던 종목 줄(2026-12-27 20:11)
    mccSort(rows, S.key, S.dir).forEach(x => {
      const tr = make("tr"), th = make("th"), go = make("button", null, "go"); th.scope = "row"; go.type = "button"; go.dataset.mcco = x.sym;
      if (x.sym === mark) { tr.dataset.on = "1"; go.title = "차트에서 보던 종목"; go.setAttribute("aria-label", x.sym + " — 차트에서 보던 종목, 차트 열기"); }
      const dot = make("i"); dot.style.background = cmpColor(x.sym); go.appendChild(dot); go.appendChild(document.createTextNode(x.sym)); th.appendChild(go); tr.appendChild(th); tb.appendChild(tr);
      th.appendChild(make("small", x.n + "일", x.ok && !x.full ? "mccpart" : ""));
      if (!x.ok) { const td = make("td", "저장된 일봉이 " + x.n + "거래일뿐이라 세지 않음(" + (MCX_FIRST + 2) + "거래일 이상일 때 셉니다)", "soft"); td.colSpan = cols.length - 1; tr.appendChild(td); return; }
      const off = x.to !== C.k;
      const a = make("td", ST(x.state), "mccst"); a.appendChild(make("small", (off ? ymd(x.to) + " · " : "") + (x.run == null ? "넘은 적 없음" : x.run === 1 ? "그날 넘음" : x.run + "거래일째"), off ? "mccpart" : x.run === 1 ? "mccnew" : ""));
      a.title = x.to + " 종가 " + usd(x.c) + " · MACD " + sgn(x.line) + " · 신호선 " + sgn(x.sig); tr.appendChild(a);
      const w = make("td", x.wk == null ? "–" : WK[x.wk], "mccst");
      w.appendChild(make("small", x.wk == null ? (x.wkNeed ? x.wkNeed + "주부터" : "못 셈") : x.wkRun == null ? "넘은 적 없음" : x.wkRun === 1 ? "이번 주 넘음" : x.wkRun + "주째", x.wkFlip ? "mccpart" : ""));
      if (x.wkDiff) w.appendChild(make("small", "일봉과 다름"));
      w.title = x.wk == null ? "주봉 " + x.wkN + "개" + (x.wkNeed ? " · " + x.wkNeed + "개 이상일 때 셉니다" : "") : "주봉 MACD · " + x.wkD + " 까지 · 주봉 " + x.wkN + "개" + (x.wkPart ? " · 마지막 주는 " + x.wkDays + "거래일만 들어 있음" + (x.wkFlip ? " · 끝난 주까지만 세면 " + WK[x.wkDone] : "") : "");
      tr.appendChild(w);
      const f = make("td", x.lastD == null ? "–" : pct(x.after), "num" + tone(x.after)); f.appendChild(make("small", x.lastD == null ? "넘은 날 없음" : md(x.lastD) + " " + (x.lastK === "up" ? "위로" : "아래로")));
      f.title = x.lastD == null ? "" : x.lastD + " 종가 " + usd(x.lastC) + " → " + x.to + " 종가 " + usd(x.c); tr.appendChild(f);
      const g = make("td", gp(x.gap), "num"); g.appendChild(make("small", (zr ? TZ : TR)[x.trend], x.trend === "new" ? "mccnew" : "")); g.appendChild(make("small", zr ? SD[x.side] : ZR[x.zero])); g.title = (zr ? "MACD = " + sgn(x.line) : "MACD − 신호선 = " + sgn(x.hist)) + "달러 ÷ 종가 " + usd(x.c); tr.appendChild(g);
      const n = make("td", x.nx + "번", "num"); n.appendChild(make("small", "위로 " + x.upN)); n.appendChild(make("small", "아래로 " + x.dnN)); tr.appendChild(n);
    });
    if (!C.n) sum.textContent = "저장된 일봉이 " + (MCX_FIRST + 2) + "거래일 이상인 종목이 없습니다.";
    else sum.textContent = "마지막 거래일(" + ymd(C.k) + ") 기준 MACD 가 " + LN + " 위인 종목 " + C.up.length + "개" + names(C.up) + " · 아래인 종목 " + C.dn.length + "개" + names(C.dn) + (C.flat.length ? " · 같은 종목 " + C.flat.length + "개" + names(C.flat) : "") + " / " + C.day + "개. "
      + (C.newUp.length || C.newDn.length ? "그날 위로 넘은 종목 " + C.newUp.length + "개" + names(C.newUp) + " · 아래로 넘은 종목 " + C.newDn.length + "개" + names(C.newDn) + "." : "그날 " + LN + "을 넘은 종목은 없습니다.")
      + (C.wkUp.length + C.wkDn.length + C.wkFlat.length ? " 주봉으로 세면 위 " + C.wkUp.length + "개" + names(C.wkUp) + " · 아래 " + C.wkDn.length + "개" + names(C.wkDn) + (C.wkFlat.length ? " · 같음 " + C.wkFlat.length + "개" + names(C.wkFlat) : "")
        + (C.wkDiff.length ? " — 일봉과 주봉이 다른 쪽인 종목 " + C.wkDiff.length + "개" + names(C.wkDiff) + "." : " — 일봉과 주봉이 다른 쪽인 종목은 없습니다.") + (C.wkFlip.length ? " 덜 끝난 주 때문에 끝난 주와 위·아래가 다른 종목: " + C.wkFlip.join("·") + "." : "") : "")
      + (C.odd.length ? " 마지막 거래일이 다른 종목(" + C.odd.join("·") + ")은 이 셈에서 뺐습니다." : "") + (C.few.length ? " 기록이 모자란 종목: " + C.few.join("·") + "." : "");
    foot.textContent = "MACD = 종가의 " + MCX_F + "일 지수이동평균 − " + MCX_S + "일 지수이동평균, 신호선 = MACD 의 " + MCX_G + "일 지수이동평균(차트의 \"MACD\"와 같은 셈, " + MCX_F + "·" + MCX_S + "·" + MCX_G + "는 널리 쓰는 관습값으로 고정). "
      + "지금 = 마지막 거래일에 MACD 가 " + LN + "보다 위인지 아래인지, \"N거래일째\" = 마지막으로 " + LN + "을 넘은 날을 1일째로 센 날 수(마지막 거래일에 넘었으면 \"그날 넘음\"으로 노랗게). "
      + "주봉 = 같은 " + MCX_F + "·" + MCX_S + "·" + MCX_G + "를 날 대신 주(월~금 한 주의 마지막 종가)로 센 MACD 가 " + LN + " 위인지 아래인지, \"N주째\" = 넘은 주를 1주째로 센 주 수(차트 탭 \"MACD\" 칸의 주봉 줄과 같은 값, 주봉 " + (typeof MCX_WK_NEED === "number" ? MCX_WK_NEED : 35) + "개 이상일 때). 기간 버튼과 상관없는 한 값이며, 일봉과 위·아래가 다르면 \"일봉과 다름\"이 붙습니다. "
      + "마지막 주가 아직 덜 끝났으면 그 주 마지막으로 저장된 종가로 세므로 주가 끝나면 바뀔 수 있고, 그 때문에 끝난 주와 위·아래가 다른 종목은 \"N주째\"가 노랗게 보입니다. 저장된 주봉 수(칸을 길게 누르면 보임)가 많지 않아 더 긴 기록으로 셈하는 다른 차트의 주봉 MACD 와 값이 조금 다를 수 있습니다. "
      + "넘은 뒤 = 그 넘은 날 종가에서 마지막 거래일 종가까지의 등락(아래 작은 글씨 = 넘은 날과 방향). "
      + (zr ? "0선과 거리 = MACD ÷ 마지막 종가 × 100(+ 면 0선 위, − 면 아래). 달러 값은 주가가 다른 종목끼리 견줄 수 없어 종가로 나눈 값입니다. 그 아래 두 줄 = 전날보다 0선에서 멀어지는 중인지 좁혀지는 중인지, MACD 가 신호선보다 위인지. 0선 = MACD 가 0 인 자리라, \"0선 위\"는 12일 평균이 26일 평균보다 높다는 뜻입니다. 0선은 대체로 신호선보다 덜 자주 넘어 횟수가 적으니 \"넘은 뒤\" 한 번의 등락으로 버릇을 말하기 어렵습니다. "
        : "차이 = (MACD − 신호선) ÷ 마지막 종가 × 100 — 달러 값은 주가가 다른 종목끼리 견줄 수 없어 종가로 나눈 값입니다. 그 아래 두 줄 = 전날보다 벌어지는 중인지 좁혀지는 중인지, MACD 자체가 0 보다 위인지(\"0선 위\" = 12일 평균이 26일 평균보다 높음). ")
      + "넘은 횟수 = 고른 기간(" + sp + (S.span ? " = 최근 " + S.span + "거래일" : " = 신호선을 셀 수 있는 날 전부") + ")에 위로·아래로 넘은 날 수 — 기간 버튼은 이 칸과 \"센 날\"만 바꿉니다. "
      + "종목 아래 날 수가 노랗게 적힌 종목은 기록이 고른 기간보다 짧아 지나온 시기가 다릅니다. 칸을 길게 누르거나 마우스를 올리면 MACD·신호선 값과 넘은 날 종가가 보입니다. "
      + "지수이동평균은 처음 값을 단순 평균으로 시작하므로 기록이 짧은 종목의 값은 더 긴 기록으로 셈한 값과 조금 다를 수 있습니다. 넘은 날 뒤 며칠 동안의 움직임을 센 표는 차트 탭 \"MACD\" 칸에 있습니다(같은 계산). "
      + "가격: 저장된 확정 일봉(분할 조정, 배당 미반영)이라 받아 둔 지금 가격은 넣지 않았습니다. 종목끼리 같이 움직여 \"N개\"는 서로 독립인 셈이 아닙니다. "
      + "머리글을 누르면 그 값 순으로 줄을 세웁니다(좋고 나쁨의 순위가 아님). " + LN + " 위·아래는 지난 종가로 셈한 지금 상태일 뿐 앞으로의 방향을 뜻하지 않으며 매수·매도 추천이 아닙니다.";
    fillGo(mccSort(rows, S.key, S.dir).filter(x => x.ok).map(x => x.sym));
    give(rows);
    try { sum.textContent += mccFromSay(S.from, mark); } catch (e) { /* 덧붙임만 못 함 */ }
  }
  const later = () => { if (currentTab === "compare") { try { paint(); } catch (e) { /* 이 표가 실패해도 다른 표는 그대로 둔다 */ } } };
  const prev = onShow.compare; onShow.compare = function () { if (Date.now() - S.fromT > 4000) S.from = ""; if (prev) prev(); later(); };   // 단추로 온 때(4초 안, 한 번 누름에 탭 열기가 두 번 불릴 수 있음)만 "보던 종목"을 남기고, 탭을 그냥 열면 지움(2026-12-27 20:11)
  document.addEventListener("click", e => { if (!e.target.closest) return; const go = e.target.closest("#chartMcxGo");
    if (e.target.closest("[data-cscope],#cmpPick")) setTimeout(later, 0); else if (go) { S.from = (typeof state !== "undefined" && state && typeof state.sym === "string") ? state.sym : ""; S.fromT = Date.now(); if (S.from) S.pick = S.from; setPick(go.dataset.n, go.dataset.b); showTab("compare"); cddGoTo("cmpMcxBox"); } }, true);   // 누른 버튼이 다시 그려지며 사라지므로 먼저(capture) 듣는다
  document.addEventListener("books-ready", () => setTimeout(later, 0));
})();
