// daycmp.js — 비교 탭 "하루 폭" 표 (2026-12-23 개발 작업).
// 관심종목마다 하루 안에서 저가와 고가 사이를 얼마나 오갔는지(하루 폭)를 한 표로 견준다:
//   평소 하루 폭(고른 기간의 가운데 값) · 마지막 거래일 폭이 그 종목 평소의 몇 배였는지 · 종가끼리 잰 하루 등락 크기(가운데 값)와 폭이 그 몇 배인지 · 종가가 그날 폭의 위쪽 ⅓에서 끝난 날의 비율.
//   ATR 14(2026-12-23 05:3x 더함) = 전날 종가에서 벌어진 갭까지 넣은 하루 변동폭(TR)의 와일더 14일 평균 — 종가 대비 %(큰 글씨)와 달러(작은 글씨). 고른 기간과 상관없이 마지막 거래일 기준 한 값.
// 머리글을 누르면 그 값 순으로 줄을 세운다(좋고 나쁨의 순위가 아님).
// 계산은 차트 탭 "하루 안에서 얼마나 움직였나" 칸과 같은 함수(dayrange.js drgCalc) — 두 화면 값이 늘 같다. 가격은 저장된 확정 일봉. 커넥터·db 는 부르지 않는다.
// 지난 기록을 센 것일 뿐 — 앞으로의 폭·방향·확률·예측·손절 폭·점수·매수·매도 판단을 만들지 않는다. 글자는 textContent 로만 넣는다.
// ATR 계산은 indicators.js 의 atrOf(차트 탭 ATR 칸과 같은 함수)를 그대로 쓴다 — 이 파일에 따로 ATR 계산을 만들지 않는다.
// dayrange.js·compare.js(cmpScope*·cmpColor·cddGoTo)·weekcmp.js 다음에 불러온다. dpcSpan·dpcRow·dpcSort·dpcCount·dpcAtr 는 node 로 테스트할 수 있다.
const DPC_ATR_N = 14;
const DPC_KEYS = ["order", "med", "times", "move", "atr", "up"], DPC_NKEY = "cmp-drg-span", DPC_SPANS = [[126, "6개월"], [252, "1년"], [0, "전체"]], DPC_BIG = 2, DPC_SMALL = 0.5;
// 저장된 글자·버튼 값 → 고를 수 있는 기간(126·252·0). 모르는 값은 1년
function dpcSpan(v) { const n = Number(v); return v !== null && v !== "" && v !== undefined && DPC_SPANS.some(x => x[0] === n) ? n : 252; }
// 확정 일봉(오래된 날이 앞) → 마지막 거래일의 ATR 14: {d(그날), c(그날 종가), usd(ATR 달러), pct(ATR ÷ 종가 × 100), n(쓴 일봉 수)}.
// 일봉이 15개(14 + 전날 종가 1) 미만이거나 atrOf·drgRows 가 없으면 null. 와일더 평균이라 저장된 첫날부터 이어 계산한다(기록이 짧으면 값이 덜 자리 잡음 — n 으로 알림)
function dpcAtr(rows) {
  if (typeof atrOf !== "function" || typeof drgRows !== "function") return null;
  const R = drgRows(rows); if (R.length < DPC_ATR_N + 1) return null;
  const a = atrOf(R, DPC_ATR_N)[R.length - 1], L = R[R.length - 1];
  return a == null || !isFinite(a) || !(L.c > 0) ? null : { d: L.d, c: L.c, usd: a, pct: a / L.c * 100, n: R.length };
}
// T = drgCalc(rows, span) 결과, A = dpcAtr(rows) 결과(없어도 됨) → 표 한 줄. 기록이 모자라면(T.ok 아님) 값은 모두 null
function dpcRow(sym, T, A) {
  const r = { sym, ok: !!(T && T.ok), n: T ? T.n : 0, full: !!(T && T.full), to: null, med: null, lastW: null, times: null, move: null, ratio: null, up: null, upN: null, downN: null, posN: 0, last: null, atr: null, atrUsd: null, atrD: null, atrN: 0 };
  if (!r.ok) return r;
  if (A) { r.atr = A.pct; r.atrUsd = A.usd; r.atrD = A.d; r.atrN = A.n; }
  r.to = T.to; r.med = T.med; r.lastW = T.last.w; r.times = T.times; r.move = T.moveMed; r.ratio = T.ratio; r.posN = T.posN; r.upN = T.up; r.downN = T.down; r.up = T.posN ? T.up / T.posN * 100 : null; r.last = T.last;
  return r;
}
// 값으로 줄을 세운다. 값이 없는 줄은 늘 맨 아래, 입력은 바꾸지 않는다. 같은 값이면 내 순서
function dpcSort(rows, key, dir) {
  if (key === "order" || DPC_KEYS.indexOf(key) < 0) return rows.slice();
  return rows.map((x, i) => ({ x, i, v: x[key] })).sort((a, b) => (a.v == null) - (b.v == null) || (a.v == null ? 0 : (a.v - b.v) * dir) || a.i - b.i).map(o => o.x);
}
// 요약: 평소 폭이 가장 좁은·넓은 종목(같은 값이면 내 순서에서 앞선 종목), 마지막 거래일이 가장 늦은 날(k)인 종목만 세어
// 그날 폭이 평소의 DPC_BIG 배 이상이던 종목(big)·DPC_SMALL 배 이하이던 종목(small), 마지막 거래일이 다른 종목(odd), 기록이 모자란 종목(few)
function dpcCount(rows) {
  const L = rows.filter(x => x.ok), k = L.map(x => x.to).sort().pop() || null, S = L.filter(x => x.to === k && x.times != null);
  let lo = null, hi = null; L.forEach(x => { if (x.med == null) return; if (!lo || x.med < lo.med) lo = x; if (!hi || x.med > hi.med) hi = x; });
  return { n: L.length, k, day: S.length, lo, hi, big: S.filter(x => x.times >= DPC_BIG).map(x => x.sym), small: S.filter(x => x.times <= DPC_SMALL).map(x => x.sym),
    odd: L.filter(x => x.to !== k).map(x => x.sym), few: rows.filter(x => !x.ok).map(x => x.sym) };
}
// 2026-12-30 19:10 개발 작업: 표 내보내기(cmpexport.js kind "dpc")에 넘길 줄 — dpcRow 결과에서 값만 옮긴다(새 계산 없음). 기록이 모자란 줄(ok 아님)은 값이 모두 null
const DPC_COLS = { med: "평소 폭", times: "마지막 날 몇 배", move: "종가 등락", atr: "ATR 14", up: "위쪽 ⅓ 마감" };
function dpcPack(x) {
  const L = x.last || null;
  return { sym: x.sym, ok: x.ok, n: x.n, full: x.full, to: x.to, med: x.med, lastW: x.lastW, times: x.times, move: x.move, ratio: x.ratio,
    up: x.up, upN: x.upN, downN: x.downN, posN: x.posN, down: x.posN ? x.downN / x.posN * 100 : null,
    lo: L ? L.l : null, hi: L ? L.h : null, c: L ? L.c : null, pos: L ? L.pos : null, atr: x.atr, atrUsd: x.atrUsd, atrD: x.atrD, atrN: x.atrN };
}
if (typeof module !== "undefined") module.exports = { DPC_KEYS, DPC_SPANS, DPC_BIG, DPC_SMALL, DPC_ATR_N, DPC_COLS, dpcSpan, dpcRow, dpcSort, dpcCount, dpcAtr, dpcPack };

if (typeof document !== "undefined" && typeof onShow !== "undefined") (function () {
  const S = { key: "order", dir: -1, span: 252 };
  try { S.span = dpcSpan(localStorage.getItem(DPC_NKEY)); } catch (e) { /* 기본 1년 */ }
  const make = (tag, text, cls) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; return x; };
  const $id = id => document.getElementById(id), ymd = d => d.slice(2).replace(/-/g, "/");
  const n1 = v => v.toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 }), pc = v => (v == null ? "–" : n1(v) + "%"), tm = v => (v == null ? "–" : v.toFixed(1) + "배");
  const names = L => (L.length ? "(" + L.join("·") + ")" : ""), usd = v => "$" + v.toFixed(2), spanName = v => (DPC_SPANS.find(x => x[0] === v) || DPC_SPANS[1])[1];
  function box() {
    let b = $id("cmpDrgBox");
    if (!b) {
      if (!$id("cmpFoot")) return null;
      b = make("section"); b.id = "cmpDrgBox"; b.setAttribute("aria-label", "하루 폭 견주기");
      const st = make("style"), T = "#cmpDrgTable";
      st.textContent = "#cmpDrgBox{display:flex;flex-direction:column;gap:10px}#cmpDrgBox .dsh{margin:8px 0 -2px;font-size:15px}#cmpDrgSpan{align-self:flex-start;flex-wrap:wrap}#cmpDrgSpan button{min-height:36px}"
        + T + " th," + T + " td{white-space:nowrap}" + T + " thead th{padding:0;vertical-align:bottom}" + T + " thead th:first-child{width:19%}"
        + T + " thead th button{width:100%;min-height:44px;padding:9px 6px 9px 0;font-size:11.5px;line-height:1.3;text-align:right;color:var(--soft);white-space:normal;word-break:keep-all}" + T + " thead th:first-child button{text-align:left;padding-left:12px}"
        + T + " thead th button span," + T + " thead th button small{display:block}" + T + " thead th button small{font-size:10.5px;font-weight:400;color:var(--muted)}" + T + " thead th[aria-sort] button span{color:var(--ink);font-weight:600}"
        + T + " tbody th{vertical-align:top}" + T + " tbody th .go{padding:9px 2px 0 12px}" + T + " tbody th small{display:block;padding:0 2px 9px 29px;font-size:10.5px;font-weight:400;color:var(--muted);text-align:left}" + T + " tbody th small.dpcpart{color:var(--ma5)}"
        + T + " td{padding:9px 6px 9px 0;font-size:12.5px;vertical-align:top}"
        + T + " td small{display:block;font-family:var(--body);font-size:10.5px;font-weight:400;color:var(--muted);line-height:1.4;white-space:normal;word-break:keep-all}" + T + " td small.dpcpart{color:var(--ma5)}"
        + T + " td.dpcbig{color:var(--ma5)}" + T + " td.soft{color:var(--muted);font-family:var(--body);font-size:12px;white-space:normal}"
        + "@media (max-width:379px){" + T + " tbody th .go{padding-left:8px;gap:4px;font-size:12px}" + T + " tbody th small{padding-left:22px}" + T + " thead th:first-child button{padding-left:8px}" + T + " td{padding-right:4px;font-size:11.5px}" + T + " td small{font-size:10px}" + T + " thead th button{padding-right:4px}}"
        + "@media (min-width:380px) and (max-width:389.98px){" + T + " tbody th .go{padding-left:10px}" + T + " thead th:first-child button{padding-left:10px}" + T + " tbody th small{padding-left:27px}" + "}";   // 2026-12-29 03:50: 380~389px 에서 CRWD 단추 글이 첫 칸(19%)보다 1px 넓던 것 — 그 폭에서만 왼쪽 여백 12 → 10px
      b.appendChild(st);
      b.appendChild(make("h2", "하루 폭 (지난 기록)", "dsh"));
      const g = make("div", null, "seg"); g.id = "cmpDrgSpan"; g.setAttribute("role", "group"); g.setAttribute("aria-label", "셀 기간");
      DPC_SPANS.forEach(([v, t]) => { const x = make("button", t); x.type = "button"; x.dataset.dpcn = String(v); g.appendChild(x); }); b.appendChild(g);
      b.appendChild(cmpScopeSeg("cmpDrgScope", "하루 폭"));
      const put = (tag, id, cls) => { const x = make(tag, null, cls); x.id = id; b.appendChild(x); return x; };
      put("p", "cmpDrgSum", "foot").setAttribute("role", "status");
      const t = make("table"); t.id = "cmpDrgTable"; put("div", "cmpDrgWrap", "tbl").appendChild(t);
      put("p", "cmpDrgFoot", "foot");
      b.addEventListener("click", e => {
        const v = e.target.closest("button[data-dpcn]"), s = e.target.closest("button[data-dpcs]"), o = e.target.closest("button[data-dpco]");
        if (v) { setSpan(v.dataset.dpcn); paint(); const f = b.querySelector('[data-dpcn="' + S.span + '"]'); if (f) f.focus({ preventScroll: true }); }
        else if (s) { const k = s.dataset.dpcs; if (k !== "order" && S.key === k) S.dir *= -1; else { S.key = k; S.dir = -1; } paint(); const f = b.querySelector('[data-dpcs="' + k + '"]'); if (f) f.focus({ preventScroll: true }); }
        else if (o) openChart(o.dataset.dpco);
      });
    }
    const a = ["cmpWkyBox", "cmpYtdBox", "cmpZonBox", "cmpFinBox", "cmpMixBox", "cmpHoldBox", "cmpHilBox", "cmpVspBox", "cmpMavBox", "cmpGapBox", "cmpWkdBox", "cmpStkBox", "cmpDcaBox", "cmpKrwBox", "cmpEmBox", "cmpUdBox", "cmpMonBox", "cmpDdBox", "cmpRelBox", "cmp24Box", "cmpFoot"].map($id).find(Boolean);   // 비교 탭 맨 아래
    if (a && b.previousElementSibling !== a) a.after(b);
    return b;
  }
  function setSpan(v) { const n = dpcSpan(v); if (n === S.span) return; S.span = n; try { localStorage.setItem(DPC_NKEY, String(n)); } catch (e) { /* 기억만 못 함 */ } }
  function head(t, cols) {
    const hr = make("tr");
    cols.forEach(h => { const th = make("th"), bt = make("button"), on = S.key === h[0] && h[0] !== "order"; th.scope = "col"; bt.type = "button"; bt.dataset.dpcs = h[0];
      bt.appendChild(make("span", h[1] + (on ? (S.dir > 0 ? " ▲" : " ▼") : ""))); if (h[2]) bt.appendChild(make("small", h[2]));
      bt.setAttribute("aria-label", h[0] === "order" ? "내 순서로 되돌리기" : h[1] + " " + (h[2] || "") + " 순으로 정렬"); if (on) th.setAttribute("aria-sort", S.dir > 0 ? "ascending" : "descending");
      th.appendChild(bt); hr.appendChild(th); });
    t.appendChild(make("thead")).appendChild(hr); return t.appendChild(make("tbody"));
  }
  const give = info => { try { if (typeof cmpExpGive === "function") cmpExpGive("dpc", info); } catch (e) { /* 내보내기만 못 함 */ } };
  const dpcSortName = () => (S.key === "order" || !DPC_COLS[S.key] ? "내 순서" : DPC_COLS[S.key] + (S.dir < 0 ? " 높은 순" : " 낮은 순"));
  function paint() {
    if (typeof cmp === "undefined" || !cmp.ready || typeof drgCalc !== "function" || !box()) return;
    try { cmpScopePaint(); } catch (e) { /* 범위 버튼 글자만 못 맞춤 */ }
    document.querySelectorAll("#cmpDrgSpan button").forEach(x => x.setAttribute("aria-pressed", String(+x.dataset.dpcn === S.span)));
    const t = $id("cmpDrgTable"), sum = $id("cmpDrgSum"), wrap = $id("cmpDrgWrap"), foot = $id("cmpDrgFoot"); t.textContent = ""; foot.textContent = ""; wrap.hidden = true;
    const syms = cmpScopeNow(); if (!syms.length) { sum.textContent = cmpScope === "picked" ? CMP_SCOPE_EMPTY : "계산할 수 있는 종목이 없습니다."; give({ rows: [] }); return; }
    const rows = syms.map(s => dpcRow(s, drgCalc(books[s].rows, S.span), dpcAtr(books[s].rows))), C = dpcCount(rows), sp = spanName(S.span);
    wrap.hidden = false; t.setAttribute("aria-label", "종목별 평소 하루 폭, 마지막 거래일 폭이 평소의 몇 배였는지, 종가끼리 잰 하루 등락 크기, ATR 14(종가 대비 %와 달러), 종가가 그날 폭의 위쪽에서 끝난 날의 비율");
    const cols = [["order", "종목", "센 날"], ["med", "평소 폭", "가운데 값"], ["times", "마지막 날", "평소의 몇 배"], ["move", "종가 등락", "가운데 값"], ["atr", "ATR 14", "종가 대비"], ["up", "위쪽 ⅓", "마감한 날"]];
    const tb = head(t, cols);
    const sorted = dpcSort(rows, S.key, S.dir);
    sorted.forEach(x => {
      const tr = make("tr"), th = make("th"), go = make("button", null, "go"); th.scope = "row"; go.type = "button"; go.dataset.dpco = x.sym;
      const dot = make("i"); dot.style.background = cmpColor(x.sym); go.appendChild(dot); go.appendChild(document.createTextNode(x.sym)); th.appendChild(go); tr.appendChild(th); tb.appendChild(tr);
      th.appendChild(make("small", x.n + "일", x.ok && S.span > 0 && !x.full ? "dpcpart" : ""));
      if (!x.ok) { const td = make("td", "저장된 일봉이 " + x.n + "거래일뿐이라 세지 않음(" + DRG_MIN + "거래일 이상일 때 셉니다)", "soft"); td.colSpan = cols.length - 1; tr.appendChild(td); return; }
      const L = x.last, off = x.to !== C.k;
      tr.appendChild(make("td", pc(x.med), "num"));
      const a = make("td", tm(x.times), "num" + (x.times != null && x.times >= DPC_BIG ? " dpcbig" : "")); a.appendChild(make("small", (off ? ymd(x.to) + " " : "") + "폭 " + pc(x.lastW), off ? "dpcpart" : ""));
      a.title = L.d + " 저가 " + usd(L.l) + " · 고가 " + usd(L.h) + " · 종가 " + usd(L.c) + (L.pos == null ? "" : " (저가에서 " + Math.round(L.pos) + "% 지점)"); tr.appendChild(a);
      const m = make("td", pc(x.move), "num"); m.appendChild(make("small", x.ratio == null ? "–" : "폭은 그 " + x.ratio.toFixed(1) + "배")); tr.appendChild(m);
      const q = make("td", pc(x.atr), "num"); q.appendChild(make("small", x.atrUsd == null ? "일봉 " + (DPC_ATR_N + 1) + "개부터" : usd(x.atrUsd), x.atrUsd != null && x.atrD !== x.to ? "dpcpart" : ""));
      if (x.atrUsd != null) q.title = x.atrD + " ATR " + DPC_ATR_N + " = " + usd(x.atrUsd) + " · 종가 " + usd(L.c) + "의 " + x.atr.toFixed(2) + "% (저장 일봉 " + x.atrN + "개로 이어 계산)"; tr.appendChild(q);
      const u = make("td", x.up == null ? "–" : Math.round(x.up) + "%", "num"); u.appendChild(make("small", x.posN ? "아래쪽 " + Math.round(x.downN / x.posN * 100) + "%" : "셀 날 없음")); u.title = x.posN ? "위쪽 ⅓ " + x.upN + "일 · 아래쪽 ⅓ " + x.downN + "일 / " + x.posN + "일" : ""; tr.appendChild(u);
    });
    if (!C.n) sum.textContent = "저장된 일봉이 " + DRG_MIN + "거래일 이상인 종목이 없습니다.";
    else sum.textContent = "평소 하루 폭(" + sp + " 가운데 값)은 " + (C.lo.sym === C.hi.sym ? C.lo.sym + " " + pc(C.lo.med) : C.lo.sym + " " + pc(C.lo.med) + " ~ " + C.hi.sym + " " + pc(C.hi.med)) + ". "
      + (C.day ? "마지막 거래일(" + ymd(C.k) + ") 폭이 평소의 " + DPC_BIG + "배 이상이던 종목 " + C.big.length + "개" + names(C.big) + " · 절반 이하이던 종목 " + C.small.length + "개" + names(C.small) + " / " + C.day + "개." : "")
      + (C.odd.length ? " 마지막 거래일이 다른 종목(" + C.odd.join("·") + ")은 이 셈에서 뺐습니다." : "") + (C.few.length ? " 기록이 모자란 종목: " + C.few.join("·") + "." : "");
    foot.textContent = "하루 폭 = (그날 고가 ÷ 그날 저가 − 1) × 100 — 그날 저가에서 고가까지의 거리. 평소 폭 = 고른 기간(" + sp + ") 하루 폭의 가운데 값, \"몇 배\" = 마지막 거래일 폭 ÷ 평소 폭(" + DPC_BIG + "배 이상은 노랗게). "
      + "종가 등락 = 같은 기간 전날 종가 대비 등락 크기(오름·내림 구분 없음)의 가운데 값, \"폭은 그 N배\" = 평소 폭 ÷ 종가 등락. "
      + "ATR 14 = 하루 변동폭(TR: 그날 고가−저가, 고가−전날 종가, 저가−전날 종가 가운데 가장 큰 거리)의 와일더 14일 평균 — 하루 폭과 달리 전날 종가에서 벌어진 갭이 들어 있고, 위에서 고른 기간과 상관없이 마지막 거래일 기준 한 값입니다. 큰 글씨 = ATR ÷ 마지막 종가(종목끼리 견주기 쉽게 %), 작은 글씨 = 달러. 차트 탭 ATR 칸과 같은 계산이며 손절 폭·목표 폭을 권하는 값이 아닙니다. "
      + "위쪽 ⅓ = 종가가 그날 폭의 위쪽 3분의 1에서 끝난 날의 비율(고가와 저가가 같은 날은 뺌), 그 아래 \"아래쪽\" = 아래쪽 3분의 1에서 끝난 날의 비율 — 그 기간에 오른 날이 많았는지를 따라가는 값이며 확률이 아닙니다. "
      + "종목 아래 날 수가 노랗게 적힌 종목은 기록이 고른 기간보다 짧아 지나온 시기가 다릅니다. 칸을 길게 누르거나 마우스를 올리면 그날 저가·고가·종가가 보입니다. "
      + "정규장 일봉의 고가·저가만 보아 시간외 가격과 전날 종가에서 벌어진 갭은 들어 있지 않습니다. 레버리지 ETF 는 따라가는 지수보다 폭이 크게 나옵니다. 차트 탭 \"하루 폭\" 칸과 같은 계산입니다. "
      + "가격: 저장된 확정 일봉(분할 조정, 배당 미반영)이라 받아 둔 지금 가격은 넣지 않았습니다. 종목끼리 같이 움직여 \"N개\"는 서로 독립인 셈이 아닙니다. "
      + "머리글을 누르면 그 값 순으로 줄을 세웁니다(좋고 나쁨의 순위가 아님). 지난 기록을 센 것일 뿐 앞으로 하루에 얼마나 움직일지를 뜻하지 않으며 매수·매도 추천이 아닙니다.";
    give({ scope: cmpScopeName(), sort: dpcSortName(), rows: sorted.map(dpcPack),
      dpc: { span: S.span, spanName: sp, big: DPC_BIG, small: DPC_SMALL, atrN: DPC_ATR_N, min: typeof DRG_MIN !== "undefined" ? DRG_MIN : 20, last: C.k || null, sum: sum.textContent } });
  }
  const later = () => { if (currentTab === "compare") { try { paint(); } catch (e) { /* 이 표가 실패해도 다른 표는 그대로 둔다 */ } } };
  const prev = onShow.compare; onShow.compare = function () { if (prev) prev(); later(); };
  document.addEventListener("click", e => { if (!e.target.closest) return; const go = e.target.closest("#chartDrgGo");
    if (e.target.closest("[data-cscope],#cmpPick")) setTimeout(later, 0); else if (go) { setSpan(go.dataset.n); showTab("compare"); cddGoTo("cmpDrgBox"); } }, true);   // 누른 버튼이 다시 그려지며 사라지므로 먼저(capture) 듣는다
  document.addEventListener("books-ready", () => setTimeout(later, 0));
  // 2026-12-28 09:11: 종목 이름을 눌러 차트 칸으로 갈 때(cmpgo.js CGO_PRE) 표의 기간을 차트 칸(dayrange.js)에도 맞춤
  window.dpcGoPre = () => { if (typeof window.drgSetSpan === "function") window.drgSetSpan(S.span); };
})();
