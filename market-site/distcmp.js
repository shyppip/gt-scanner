// distcmp.js — 비교 탭 "등락 분포" 표 (2026-12-23 개발 작업).
// 관심종목마다 하루(또는 5·20거래일) 등락률이 어디에 몰려 있었는지를 한 표로 본다:
//   가운데 절반이 든 범위와 그 폭 · 열에 아홉이 든 범위와 그 폭 · 마지막 등락이 그 종목 자신의 기록 가운데 어디쯤인지 · 평균에서 표준편차의 2배 넘게 벗어난 개수.
// 머리글을 누르면 그 값 순으로 줄을 세운다(좋고 나쁨의 순위가 아님).
// 계산은 차트 탭 "등락 분포" 칸과 같은 함수(retdist.js rtdRets·rtdWindow·rtdStats·rtdPlace) — 두 화면 값이 늘 같다. 가격은 저장된 확정 일봉. 커넥터·db 는 부르지 않는다.
// 지난 기록을 센 것일 뿐 — 앞으로의 등락 범위·확률·예측·점수·매수·매도 판단을 만들지 않는다. 글자는 textContent 로만 넣는다.
// 2026-12-30 13:50: "끝 5%" 칸에 묶어 다시 뽑은 범위(retdist.js rtdTailBootOf — 차트 탭 #chartRtdTailBoot 과 같은 함수 · 같은 씨앗이라 같은 값) — esBLoA·esBLoB·esBHiA·esBHiB.
// 2026-12-30 06:31: "끝 5%" 칸 — 차트 탭 칸과 같은 rtdTail 로 아래 5% 경계 이하 값들의 평균(큰 글씨)·위 5% 경계 이상 값들의 평균(작은 글씨). 끝에 든 값이 10개 미만이면 "표본 부족".
// 2026-12-30 04:50: 표 아래(#cmpRtdFoot 위)에 "분포 표 내보내기"(cmpexport.js "dst") — 보이는 값 그대로 글 · CSV.
// 2026-12-30 04:11: "치우침" 칸 — 차트 탭 칸과 같은 rtdShape 로 치우침(왜도)·꼬리 두께(초과 첨도)·가장 먼 1개를 뺀 값. 판단 말은 하루 등락일 때만(표준오차 2배 기준).
// retdist.js·compare.js(cmpScope*·cmpColor·cddGoTo)·vrlcmp.js 다음에 불러온다. dscPick·dscRow·dscSort·dscCount 는 node 로 테스트할 수 있다(rtd* 함수가 전역에 있어야 한다).
const DSC_KEYS = ["order", "mid", "wide", "place", "tail", "skew", "esLo"], DSC_KEY = "cmp-rtd", DSC_SPANS = [[252, "1년"], [0, "전체"]], DSC_HS = [[1, "하루"], [5, "5거래일"], [20, "20거래일"]], DSC_MIN = 60;   // DSC_MIN 은 retdist.js RTD_MIN 과 같은 값(60개 미만이면 세지 않음)
// 저장된 글자("기간|길이") 또는 버튼 값 → {span, h}. 모르는 값은 1년 · 하루
function dscPick(span, h) {
  if (typeof span === "string" && h === undefined) { const m = /^(\d+)\|(\d+)$/.exec(span); span = m ? m[1] : null; h = m ? m[2] : null; }
  const ok = v => v !== null && v !== "" && v !== undefined, s = Number(span), w = Number(h);
  return { span: ok(span) && DSC_SPANS.some(x => x[0] === s) ? s : 252, h: ok(h) && DSC_HS.some(x => x[0] === w) ? w : 1 };
}
// 일봉 rows → 표 한 줄. 등락이 DSC_MIN 개 미만이면 ok 아님(값은 모두 null)
//   n = 센 개수 · full = 고른 기간을 다 채웠는지 · from·to = 첫·마지막 등락의 끝 날
//   q5·q25·q50·q75·q95 = 분위수(%) · mid = q75 − q25(가운데 절반의 폭, %p) · wide = q95 − q5(열에 아홉의 폭, %p)
//   last = 마지막 등락(%) · lastFrom = 그 등락의 시작 날 · below·above·others·place = 자기 자신을 뺀 나머지 가운데 자리(아래에서 몇 %)
//   out = 마지막 등락이 q5 보다 낮으면 "lo", q95 보다 높으면 "hi", 아니면 ""
//   skew·kurt = 치우침(왜도)·꼬리 두께(초과 첨도, 표본 보정) · ses·sek = 표준오차(정규·독립 가정) · far = 평균에서 가장 먼 값 · skewX·kurtX = 그 1개를 뺀 값 · flip = 뺐을 때 치우침 부호가 바뀜(rtdShape 가 없으면 모두 null)
//   esLo·esHi = 끝 5% 평균(아래 5% 경계 이하 값들 · 위 5% 경계 이상 값들의 평균, %) · esNLo·esNHi = 그 개수 · esGapLo·esGapHi = 경계와의 차이(%p)(rtdTail 이 없거나 끝 값이 모자라면 null)
//   t2·t2dn = 평균에서 표준편차 2배 넘게 벗어난 개수와 그 가운데 내림 쪽 · e2 = 정규분포라면 나왔을 개수 · tail = t2 ÷ n(%)
function dscRow(sym, rows, span, h) {
  const all = rtdRets(rows, h), W = rtdWindow(all, span);
  const r = { sym, ok: W.length >= DSC_MIN, n: W.length, full: !span || W.length >= span, from: null, to: null, q5: null, q25: null, q50: null, q75: null, q95: null, mid: null, wide: null,
    last: null, lastFrom: null, below: null, above: null, others: null, place: null, out: "", t2: null, t2dn: null, e2: null, tail: null, sd: null, mean: null, min: null, max: null,
    skew: null, kurt: null, ses: null, sek: null, far: null, skewX: null, kurtX: null, flip: false, esLo: null, esHi: null, esNLo: null, esNHi: null, esGapLo: null, esGapHi: null, esBoot: false, esBLoA: null, esBLoB: null, esBHiA: null, esBHiB: null };
  if (!r.ok) return r;
  const S = rtdStats(W), L = W[W.length - 1], P = rtdPlace(W, L.r), Q = S.q;
  r.from = W[0].d; r.to = L.d; r.q5 = Q[5]; r.q25 = Q[25]; r.q50 = Q[50]; r.q75 = Q[75]; r.q95 = Q[95]; r.mid = Q[75] - Q[25]; r.wide = Q[95] - Q[5];
  r.last = L.r; r.lastFrom = L.from; r.below = P.below; r.above = P.above; r.others = P.others; r.place = P.pct; r.out = L.r < Q[5] ? "lo" : L.r > Q[95] ? "hi" : "";
  r.t2 = S.t2; r.t2dn = S.t2dn; r.e2 = S.e2; r.tail = S.t2 / S.n * 100; r.sd = S.sd; r.mean = S.mean; r.min = S.min; r.max = S.max;
  const K = typeof rtdShape === "function" ? rtdShape(W.map(x => x.r)) : null;
  if (K) { r.skew = K.skew; r.kurt = K.kurt; r.ses = K.ses; r.sek = K.sek; r.far = K.far; r.skewX = K.skewX; r.kurtX = K.kurtX; r.flip = K.skewX != null && Math.sign(K.skewX) !== Math.sign(K.skew) && Math.abs(K.skew) >= 0.05; }
  const E = typeof rtdTail === "function" ? rtdTail(W.map(x => x.r)) : null;
  if (E) { r.esNLo = E.nLo; r.esNHi = E.nHi; r.esLo = E.esLo; r.esHi = E.esHi; r.esGapLo = E.esLo == null ? null : E.esLo - E.qlo; r.esGapHi = E.esHi == null ? null : E.esHi - E.qhi; }
  // 2026-12-30 13:50: 끝 5% 평균의 묶어 다시 뽑은 범위(가운데 95%) — 기록이 짧으면(묶음 5개 미만) esBoot false, 셀 수 있던 벌이 90% 미만인 쪽은 null
  if (E && (E.esLo != null || E.esHi != null) && typeof rtdTailBootOf === "function") { const B = rtdTailBootOf(W, h);
    if (B) { r.esBoot = true; if (E.esLo != null) { r.esBLoA = B.loA; r.esBLoB = B.loB; } if (E.esHi != null) { r.esBHiA = B.hiA; r.esBHiB = B.hiB; } } }
  return r;
}
// 값으로 줄을 세운다. 값이 없는 줄은 늘 맨 아래, 입력은 바꾸지 않는다. 같은 값이면 내 순서
function dscSort(rows, key, dir) {
  if (key === "order" || DSC_KEYS.indexOf(key) < 0) return rows.slice();
  return rows.map((x, i) => ({ x, i, v: x[key] })).sort((a, b) => (a.v == null) - (b.v == null) || (a.v == null ? 0 : (a.v - b.v) * dir) || a.i - b.i).map(o => o.x);
}
// 요약: 가운데 절반의 폭이 가장 좁은(narrow)·넓은(broad) 종목(같은 값이면 내 순서에서 앞선 종목),
// 마지막 거래일이 가장 늦은 날(k)인 종목만 세어 마지막 등락이 자기 기록의 아래 5% 밖(lo)·위 5% 밖(hi)인 종목,
// 마지막 거래일이 다른 종목(odd), 표본이 모자란 종목(few), 고른 기간을 못 채운 종목(part),
// 치우침을 셀 수 있었던 종목 수(shaped) · 가장 먼 1개를 빼면 치우침 부호가 바뀌는 종목(flip) · 꼬리 두께가 표준오차 2배를 넘는 종목(fat — 하루 등락에서만 글로 씀)
function dscCount(rows) {
  const L = rows.filter(x => x.ok), k = L.map(x => x.to).sort().pop() || null, S = L.filter(x => x.to === k);
  let narrow = null, broad = null; L.forEach(x => { if (!narrow || x.mid < narrow.mid) narrow = x; if (!broad || x.mid > broad.mid) broad = x; });
  return { n: L.length, k, day: S.length, narrow, broad, lo: S.filter(x => x.out === "lo").map(x => x.sym), hi: S.filter(x => x.out === "hi").map(x => x.sym),
    odd: L.filter(x => x.to !== k).map(x => x.sym), few: rows.filter(x => !x.ok).map(x => x.sym), part: L.filter(x => !x.full).map(x => x.sym),
    shaped: L.filter(x => x.kurt != null).length, flip: L.filter(x => x.flip).map(x => x.sym), fat: L.filter(x => x.kurt != null && x.kurt > 2 * x.sek).map(x => x.sym) };
}
if (typeof module !== "undefined") module.exports = { DSC_KEYS, DSC_SPANS, DSC_HS, DSC_MIN, dscPick, dscRow, dscSort, dscCount };

if (typeof document !== "undefined" && typeof onShow !== "undefined") (function () {
  const S = { key: "order", dir: -1, span: 252, h: 1 };
  try { const p = dscPick(localStorage.getItem(DSC_KEY) || ""); S.span = p.span; S.h = p.h; } catch (e) { /* 기본 1년 · 하루 */ }
  const make = (tag, text, cls) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; return x; };
  const $id = id => document.getElementById(id), ymd = d => d.slice(2).replace(/-/g, "/");
  const pct = (v, d) => (Math.abs(v) < 0.5 * Math.pow(10, -(d == null ? 1 : d)) ? "" : v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(d == null ? 1 : d) + "%";
  const f2 = v => (Math.abs(v) < 0.005 ? "" : v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(2);   // 치우침 · 꼬리 두께(단위 없음)
  const sgn = v => (Math.abs(v) < 0.05 ? "" : v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(1);   // 범위 글씨용(단위는 뒤에 한 번만)
  const names = L => (L.length ? "(" + L.join("·") + ")" : ""), spanName = v => (DSC_SPANS.find(x => x[0] === v) || DSC_SPANS[0])[1], hName = v => (DSC_HS.find(x => x[0] === v) || DSC_HS[0])[1];
  function box() {
    let b = $id("cmpRtdBox");
    if (!b) {
      if (!$id("cmpFoot")) return null;
      b = make("section"); b.id = "cmpRtdBox"; b.setAttribute("aria-label", "등락 분포 견주기");
      const st = make("style"), T = "#cmpRtdTable";
      st.textContent = "#cmpRtdBox{display:flex;flex-direction:column;gap:10px}#cmpRtdBox .dsh{margin:8px 0 -2px;font-size:15px}#cmpRtdBox .dscsegs{display:flex;flex-wrap:wrap;gap:8px}#cmpRtdBox .dscsegs .seg{align-self:flex-start;flex-wrap:wrap}#cmpRtdBox .dscsegs .seg button{min-height:36px}"
        + "#cmpRtdBox .dscwarn{margin:0;font-size:12.5px;line-height:1.5;color:var(--ma5)}#cmpRtdBox .dscwarn[hidden]{display:none}"
        + T + " th," + T + " td{white-space:nowrap}" + T + " thead th{padding:0;vertical-align:bottom}" + T + " thead th:first-child{width:18%}"
        + T + " thead th button{width:100%;min-height:44px;padding:9px 6px 9px 0;font-size:11.5px;line-height:1.3;text-align:right;color:var(--soft);white-space:normal;word-break:keep-all}" + T + " thead th:first-child button{text-align:left;padding-left:12px}"
        + T + " thead th button span," + T + " thead th button small{display:block}" + T + " thead th button small{font-size:10.5px;font-weight:400;color:var(--muted)}" + T + " thead th[aria-sort] button span{color:var(--ink);font-weight:600}"
        + T + " tbody th{vertical-align:top}" + T + " tbody th .go{padding:9px 2px 0 12px}" + T + " tbody th small{display:block;padding:0 2px 9px 29px;font-size:10.5px;font-weight:400;color:var(--muted);text-align:left}" + T + " tbody th small.dscpart{color:var(--ma5)}"
        + T + " td{padding:9px 6px 9px 0;font-size:12.5px;vertical-align:top}"
        + T + " td small{display:block;font-family:var(--body);font-size:10.5px;font-weight:400;color:var(--muted);line-height:1.4;white-space:normal;word-break:keep-all}" + T + " td small.dscpart," + T + " td small.dscedge," + T + " td small.dscflip{color:var(--ma5)}" + T + " td small.dscnw{white-space:nowrap;letter-spacing:-.2px}"
        + T + " td.soft{color:var(--muted);font-family:var(--body);font-size:12px;white-space:normal}"
        + T + " td:last-child{padding-right:6px}" + T + " thead th:last-child button{padding-right:6px}"
        + "@media (max-width:379px){" + T + " tbody th .go{padding-left:8px;gap:4px;font-size:12px}" + T + " tbody th small{padding-left:22px}" + T + " thead th:first-child button{padding-left:8px}" + T + " td{padding-right:4px;font-size:11.5px}" + T + " td small{font-size:10px}" + T + " thead th button{padding-right:4px}}";
      b.appendChild(st);
      b.appendChild(make("h2", "등락 분포 (지난 기록)", "dsh"));
      const segs = make("div", null, "dscsegs");
      const g1 = make("div", null, "seg"); g1.id = "cmpRtdSpan"; g1.setAttribute("role", "group"); g1.setAttribute("aria-label", "센 기간");
      DSC_SPANS.forEach(([v, t]) => { const x = make("button", t); x.type = "button"; x.dataset.dscn = String(v); g1.appendChild(x); }); segs.appendChild(g1);
      const g2 = make("div", null, "seg"); g2.id = "cmpRtdH"; g2.setAttribute("role", "group"); g2.setAttribute("aria-label", "등락을 재는 길이");
      DSC_HS.forEach(([v, t]) => { const x = make("button", t); x.type = "button"; x.dataset.dsch = String(v); g2.appendChild(x); }); segs.appendChild(g2);
      b.appendChild(segs);
      b.appendChild(cmpScopeSeg("cmpRtdScope", "등락 분포"));
      const put = (tag, id, cls) => { const x = make(tag, null, cls); x.id = id; b.appendChild(x); return x; };
      put("p", "cmpRtdSum", "foot").setAttribute("role", "status");
      put("p", "cmpRtdWarn", "dscwarn").hidden = true;
      const t = make("table"); t.id = "cmpRtdTable"; put("div", "cmpRtdWrap", "tbl").appendChild(t);
      put("p", "cmpRtdFoot", "foot");
      b.addEventListener("click", e => {
        const n = e.target.closest("button[data-dscn]"), h = e.target.closest("button[data-dsch]"), s = e.target.closest("button[data-dscs]"), o = e.target.closest("button[data-dsco]");
        if (n) { setPick(n.dataset.dscn, S.h); paint(); const f = b.querySelector('[data-dscn="' + S.span + '"]'); if (f) f.focus({ preventScroll: true }); }
        else if (h) { setPick(S.span, h.dataset.dsch); paint(); const f = b.querySelector('[data-dsch="' + S.h + '"]'); if (f) f.focus({ preventScroll: true }); }
        else if (s) { const k = s.dataset.dscs; if (k !== "order" && S.key === k) S.dir *= -1; else { S.key = k; S.dir = -1; } paint(); const f = b.querySelector('[data-dscs="' + k + '"]'); if (f) f.focus({ preventScroll: true }); }
        else if (o) openChart(o.dataset.dsco);
      });
    }
    const a = ["cmpVrlBox", "cmpMcxBox", "cmpDrgBox", "cmpWkyBox", "cmpYtdBox", "cmpZonBox", "cmpFinBox", "cmpMixBox", "cmpHoldBox", "cmpHilBox", "cmpVspBox", "cmpMavBox", "cmpGapBox", "cmpWkdBox", "cmpStkBox", "cmpDcaBox", "cmpKrwBox", "cmpEmBox", "cmpUdBox", "cmpMonBox", "cmpDdBox", "cmpRelBox", "cmp24Box", "cmpFoot"].map($id).find(Boolean);   // 비교 탭 맨 아래
    if (a && b.previousElementSibling !== a) a.after(b);
    return b;
  }
  function setPick(span, h) { const p = dscPick(span, h); if (p.span === S.span && p.h === S.h) return; S.span = p.span; S.h = p.h; try { localStorage.setItem(DSC_KEY, p.span + "|" + p.h); } catch (e) { /* 기억만 못 함 */ } }
  function head(t, cols) {
    const hr = make("tr");
    cols.forEach(h => { const th = make("th"), bt = make("button"), on = S.key === h[0] && h[0] !== "order"; th.scope = "col"; bt.type = "button"; bt.dataset.dscs = h[0];
      bt.appendChild(make("span", h[1] + (on ? (S.dir > 0 ? " ▲" : " ▼") : ""))); if (h[2]) bt.appendChild(make("small", h[2]));
      bt.setAttribute("aria-label", h[0] === "order" ? "내 순서로 되돌리기" : h[1] + " " + (h[2] || "") + " 순으로 정렬"); if (on) th.setAttribute("aria-sort", S.dir > 0 ? "ascending" : "descending");
      th.appendChild(bt); hr.appendChild(th); });
    t.appendChild(make("thead")).appendChild(hr); return t.appendChild(make("tbody"));
  }
  function paint() {
    if (typeof cmp === "undefined" || !cmp.ready || typeof rtdStats !== "function" || !box()) return;
    try { cmpScopePaint(); } catch (e) { /* 범위 버튼 글자만 못 맞춤 */ }
    document.querySelectorAll("#cmpRtdSpan button").forEach(x => x.setAttribute("aria-pressed", String(+x.dataset.dscn === S.span)));
    document.querySelectorAll("#cmpRtdH button").forEach(x => x.setAttribute("aria-pressed", String(+x.dataset.dsch === S.h)));
    const t = $id("cmpRtdTable"), sum = $id("cmpRtdSum"), wrap = $id("cmpRtdWrap"), foot = $id("cmpRtdFoot"), warn = $id("cmpRtdWarn"); t.textContent = ""; foot.textContent = ""; wrap.hidden = true; warn.hidden = true;
    const syms = cmpScopeNow(); if (!syms.length) { sum.textContent = cmpScope === "picked" ? CMP_SCOPE_EMPTY : "계산할 수 있는 종목이 없습니다."; give(null); return; }
    const rows = syms.map(s => dscRow(s, books[s].rows, S.span, S.h)), C = dscCount(rows), sp = spanName(S.span), hn = hName(S.h), many = S.h > 1;
    wrap.hidden = false; t.setAttribute("aria-label", "종목별 " + hn + " 등락의 가운데 절반 폭, 열에 아홉 폭, 마지막 등락의 자리, 표준편차 2배 밖 개수, 치우침과 꼬리 두께, 끝 5% 평균");
    const cols = [["order", "종목", "센 개수"], ["mid", "절반의 폭", "가운데 50%"], ["wide", "아홉의 폭", "가운데 90%"], ["place", "마지막 등락", "아래에서 자리"], ["tail", "2배 밖", "표준편차"], ["skew", "치우침", "꼬리 두께"], ["esLo", "끝 5% 평균", "내림 · 오름"]];
    const tb = head(t, cols);
    const sorted = dscSort(rows, S.key, S.dir);
    sorted.forEach(x => {
      const tr = make("tr"), th = make("th"), go = make("button", null, "go"); th.scope = "row"; go.type = "button"; go.dataset.dsco = x.sym;
      const dot = make("i"); dot.style.background = cmpColor(x.sym); go.appendChild(dot); go.appendChild(document.createTextNode(x.sym)); th.appendChild(go); tr.appendChild(th); tb.appendChild(tr);
      th.appendChild(make("small", x.n + "개", x.ok && !x.full ? "dscpart" : ""));
      if (!x.ok) { const td = make("td", "표본 부족: " + hn + " 등락을 " + x.n + "개밖에 셀 수 없음(" + DSC_MIN + "개 이상일 때 셉니다)", "soft"); td.colSpan = cols.length - 1; tr.appendChild(td); return; }
      const off = x.to !== C.k;
      const a = make("td", x.mid.toFixed(1) + "%p", "num"); a.appendChild(make("small", sgn(x.q25) + " ~ " + sgn(x.q75) + "%")); a.title = "아래 25% " + pct(x.q25, 2) + " · 가운데 " + pct(x.q50, 2) + " · 위 25% " + pct(x.q75, 2); tr.appendChild(a);
      const w = make("td", x.wide.toFixed(1) + "%p", "num"); w.appendChild(make("small", sgn(x.q5) + " ~ " + sgn(x.q95) + "%")); w.title = "아래 5% " + pct(x.q5, 2) + " · 위 5% " + pct(x.q95, 2) + " · 가장 크게 내림 " + ymd(x.min.d) + " " + pct(x.min.r, 2) + " · 가장 크게 오름 " + ymd(x.max.d) + " " + pct(x.max.r, 2); tr.appendChild(w);
      const l = make("td", pct(x.last, 2), "num " + (x.last < 0 ? "down" : x.last > 0 ? "up" : "")); l.appendChild(make("small", (off ? ymd(x.to) + " · " : "") + (x.above > 0 && x.place >= 99.5 ? 99 : x.below > 0 && x.place < 0.5 ? 1 : Math.round(x.place)) + "% 자리", off ? "dscpart" : ""));
      if (x.out) l.appendChild(make("small", x.out === "lo" ? "아래 5% 밖" : "위 5% 밖", "dscedge"));
      l.title = (many ? ymd(x.lastFrom) + " → " : "") + x.to + " 종가 · 다른 " + x.others + "개 가운데 더 낮았던 것 " + x.below + "개 · 더 높았던 것 " + x.above + "개"; tr.appendChild(l);
      const d = make("td", x.t2 + "개", "num"); d.appendChild(make("small", "종 모양이면 " + x.e2.toFixed(1))); d.title = "평균 " + pct(x.mean, 2) + " · 표준편차 " + x.sd.toFixed(2) + "%p · 2배 밖 " + x.t2 + "개(내림 쪽 " + x.t2dn + " · 오름 쪽 " + (x.t2 - x.t2dn) + ") = 전체의 " + x.tail.toFixed(1) + "%"; tr.appendChild(d);
      // 2026-12-30 04:11: 치우침(왜도) 큰 글씨 · 꼬리 두께(초과 첨도) 작은 글씨 · 가장 먼 1개를 빼면 부호가 바뀔 때 노란 글씨
      if (x.skew == null) { tr.appendChild(make("td", "—", "num")); }
      else {
        const k = make("td", f2(x.skew), "num"); k.appendChild(make("small", "꼬리 " + f2(x.kurt)));
        if (x.flip) k.appendChild(make("small", "1개 빼면 " + f2(x.skewX), "dscflip"));
        k.title = "치우침(왜도) " + f2(x.skew) + " · 꼬리 두께(초과 첨도) " + f2(x.kurt) + " · 표준오차 " + x.ses.toFixed(2) + " · " + x.sek.toFixed(2)
          + " · 평균에서 가장 먼 값 " + pct(x.far, 2) + " 을 빼면 " + (x.skewX == null ? "—" : f2(x.skewX)) + " · " + (x.kurtX == null ? "—" : f2(x.kurtX)); tr.appendChild(k);
      }
      // 2026-12-30 06:31: 끝 5% 평균 — 큰 글씨 내림 쪽 · 작은 글씨 오름 쪽(차트 탭 #chartRtdTail 과 같은 rtdTail)
      if (x.esLo == null && x.esHi == null) { tr.appendChild(make("td", x.esNLo == null ? "—" : "표본 부족", x.esNLo == null ? "num" : "soft")); }
      else {
        const e = make("td", x.esLo == null ? "—" : pct(x.esLo, 1), "num " + (x.esLo != null && x.esLo < 0 ? "down" : "")); e.appendChild(make("small", x.esHi == null ? "—" : pct(x.esHi, 1)));
        e.title = "아래 5% 경계 " + pct(x.q5, 2) + " 이하 " + x.esNLo + "개 평균 " + (x.esLo == null ? "—(표본 부족)" : pct(x.esLo, 2) + "(경계보다 " + Math.abs(x.esGapLo).toFixed(2) + "%p 더)")
          + " · 위 5% 경계 " + pct(x.q95, 2) + " 이상 " + x.esNHi + "개 평균 " + (x.esHi == null ? "—(표본 부족)" : pct(x.esHi, 2) + "(경계보다 " + Math.abs(x.esGapHi).toFixed(2) + "%p 더)");
        // 2026-12-30 13:50: 묶어 다시 뽑은 범위 — 칸에는 내림 쪽 범위 한 줄, 길게 누르면 두 쪽 다
        const bg = (a, b) => (a == null || b == null ? "범위 못 셈" : pct(a, 2) + " ~ " + pct(b, 2));
        if (x.esBoot && x.esLo != null) { const f1 = v => (v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(1);   // 좁은 칸이라 % 를 빼고 "범위" · 아래 끝 · 위 끝 세 줄로(길게 누르면 소수 둘째 자리 · % 붙은 값)
          if (x.esBLoA == null || x.esBLoB == null) e.appendChild(make("small", "범위 못 셈", "dscboot"));
          else { e.appendChild(make("small", "범위", "dscboot")); e.appendChild(make("small", f1(x.esBLoA) + " ~", "dscboot dscnw")); e.appendChild(make("small", f1(x.esBLoB), "dscboot dscnw")); } }
        e.title += x.esBoot ? " · 묶어 다시 뽑은 범위(가운데 95%) 내림 쪽 " + (x.esLo == null ? "—" : bg(x.esBLoA, x.esBLoB)) + " · 오름 쪽 " + (x.esHi == null ? "—" : bg(x.esBHiA, x.esBHiB)) : " · 기록이 짧아 묶어 다시 뽑은 범위는 세지 않음";
        tr.appendChild(e);
      }
    });
    if (!C.n) sum.textContent = hn + " 등락을 " + DSC_MIN + "개 이상 셀 수 있는 종목이 없습니다.";
    else sum.textContent = hn + " 등락의 가운데 절반이 든 폭은 " + (C.narrow.sym === C.broad.sym ? C.narrow.sym + " " + C.narrow.mid.toFixed(1) + "%p" : C.narrow.sym + " " + C.narrow.mid.toFixed(1) + "%p(가장 좁음) ~ " + C.broad.sym + " " + C.broad.mid.toFixed(1) + "%p(가장 넓음)") + ". "
      + (C.day ? "마지막 " + (many ? hn + "(" + ymd(C.k) + " 종가까지)" : "거래일(" + ymd(C.k) + ")") + " 등락이 자기 " + sp + " 기록의 아래 5% 밖인 종목 " + C.lo.length + "개" + names(C.lo) + " · 위 5% 밖인 종목 " + C.hi.length + "개" + names(C.hi) + " / " + C.day + "개." : "")
      + (C.shaped ? (many ? "" : " 꼬리 두께가 표준오차의 2배를 넘는(종 모양보다 양 끝이 두꺼운) 종목 " + C.fat.length + "개 / " + C.shaped + "개.")
        + (C.flip.length ? " 평균에서 가장 먼 " + (many ? "구간" : "날") + " 1개만 빼도 치우침 방향이 바뀌는 종목: " + C.flip.join("·") + "(그 하나에 끌린 숫자)." : "") : "")
      + (C.odd.length ? " 마지막 거래일이 다른 종목(" + C.odd.join("·") + ")은 이 셈에서 뺐습니다." : "") + (C.few.length ? " 표본이 모자란 종목: " + C.few.join("·") + "." : "");
    if (many) { warn.hidden = false; warn.textContent = hn + " 등락은 하루씩 옮겨 가며 센 것이라 서로 겹칩니다(겹치지 않게 세면 개수의 약 1/" + S.h + "). 큰 움직임 하나가 여러 번 세어지므로 개수가 많아 보여도 서로 다른 정보는 그만큼뿐입니다."; }
    foot.textContent = (many ? hn + " 등락 = " + S.h + "거래일 전 종가 대비 그날 종가. " : "하루 등락 = 전일 종가 대비 그날 종가(정규장 종가끼리). ")
      + "절반의 폭 = 등락을 작은 순으로 세웠을 때 아래 25% 자리 값과 위 25% 자리 값 사이(가운데 50% 가 든 범위)의 너비, 아홉의 폭 = 아래 5% 자리와 위 5% 자리 사이(가운데 90%)의 너비 — 아래 작은 글씨가 그 범위입니다(분위수, 값 사이는 곧게 이어 읽음). "
      + "마지막 등락 = 가장 최근 값과, 그 값이 같은 종목의 다른 값들 가운데 아래에서 몇 % 자리인지(0% = 가장 크게 내린 쪽, 100% = 가장 크게 오른 쪽). 아래 5% 자리보다 낮거나 위 5% 자리보다 높으면 노란 글씨로 \"아래 5% 밖\"·\"위 5% 밖\". "
      + "2배 밖 = 평균에서 표준편차의 2배 넘게 벗어난 개수, 아래 작은 글씨 = 등락이 종 모양(정규분포)이었다면 나왔을 개수(전체의 4.55%) — 실제가 더 많으면 양 끝이 두꺼운 분포입니다. "
      + "치우침(왜도) = 0 이면 좌우 대칭, 음수면 크게 내린 쪽 꼬리가 더 긺 · 아래 작은 글씨 꼬리 두께(초과 첨도) = 종 모양이면 0, 클수록 아주 큰 움직임이 더 잦았음(둘 다 표본 보정값). 큰 값 하나에 크게 흔들리므로, 평균에서 가장 먼 값 1개를 빼면 치우침 부호가 바뀌는 종목은 노란 글씨로 뺀 값을 적습니다"
      + (many ? "(겹쳐 센 값이라 표준오차를 믿기 어려워 \"두껍다\"는 판단은 적지 않습니다). " : "(요약의 \"양 끝이 두꺼운\" 판단은 날마다 서로 독립이라 가정한 표준오차의 2배 기준). ")
      + "끝 5% = 아래 5% 자리 값 이하였던 " + (many ? "구간" : "날") + "들의 평균(큰 글씨, 기대 손실 · ES 라고도 부름)과 위 5% 자리 값 이상이었던 " + (many ? "구간" : "날") + "들의 평균(작은 글씨) — 경계 너머로 가면 평균 얼마나 멀리 갔었나를 봅니다. 끝에 든 값이 10개 미만이면 \"표본 부족\"(1년 하루면 끝마다 13개쯤). 아래 \"범위\" = 등락을 이어진 묶음(" + (many ? "max(20, " + S.h + "×2) = " + Math.max(20, 2 * S.h) : "20") + "개)으로 1,000번 다시 뽑아 내림 쪽 끝 평균을 다시 잰 가운데 95% — 끝에 든 값이 적어 한두 " + (many ? "구간" : "날") + "에 크게 흔들리는 만큼을 보입니다(차트 탭과 같은 셈 · 같은 결과, 길게 누르면 오름 쪽 범위도). 지난 한 시기를 다시 뽑은 것이라 겪지 않은 장세는 담지 못하고, 종목 사이 차이의 범위는 세지 않았습니다. 지난 평균일 뿐 앞으로의 손실 크기가 아닙니다. "
      + "센 기간 " + sp + (S.span ? " = 등락 최근 " + S.span + "개" : " = 등락 전부") + ". 종목 아래 개수가 노랗게 적힌 종목은 기록이 고른 기간보다 짧아 지나온 시기가 다릅니다. 칸을 길게 누르거나 마우스를 올리면 소수 둘째 자리 값이 보입니다. "
      + "레버리지 ETF 는 따라가는 지수보다 폭이 크게 나옵니다. 차트 탭 \"분포\" 칸과 같은 계산입니다. "
      + "가격: 저장된 확정 일봉 종가(분할 조정, 배당 미반영)라 받아 둔 지금 가격은 넣지 않았습니다. 종목끼리 같이 움직여 \"N개\"는 서로 독립인 셈이 아닙니다. "
      + "머리글을 누르면 그 값 순으로 줄을 세웁니다(좋고 나쁨의 순위가 아님). 지난 기록을 센 것일 뿐 앞으로의 등락 범위나 확률이 아니며 매수·매도 추천이 아닙니다.";
    give(sorted, C, sp, hn);
  }
  // 2026-12-30 04:50: cmpexport.js "분포 표 내보내기"(cmpExpGive("dst", …))에 넘긴다 — 화면 길이 · 기간 · 정렬 · 범위 그대로, 새 계산 없음(값만 옮겨 담음).
  // 내보내기 쪽이 다른 뜻으로 쓰는 이름(base · kind · name · etf)은 넘기지 않는다. 내보내기 칸이 실패해도 표는 그대로
  const DSC_SORTN = { mid: "절반의 폭", wide: "아홉의 폭", place: "마지막 등락 자리", tail: "2배 밖", skew: "치우침", esLo: "끝 5% 평균(내림 쪽)" };
  function give(rows, C, sp, hn) {
    try {
      if (typeof cmpExpGive !== "function") return;
      if (!rows) { cmpExpGive("dst", { rows: [] }); return; }
      const K = ["sym", "ok", "n", "full", "from", "to", "q5", "q25", "q50", "q75", "q95", "mid", "wide", "last", "lastFrom", "place", "below", "above", "out", "t2", "t2dn", "e2", "sd", "mean", "skew", "kurt", "ses", "sek", "far", "skewX", "kurtX", "flip", "esLo", "esHi", "esNLo", "esNHi", "esBoot", "esBLoA", "esBLoB", "esBHiA", "esBHiB"];
      const hd = DSC_SORTN[S.key], sm = x => (x ? { sym: x.sym, mid: x.mid } : null);
      cmpExpGive("dst", { scope: cmpScopeName(), sort: S.key === "order" || !hd ? "내 순서" : hd + (S.dir < 0 ? " 큰 순" : " 작은 순"),
        rows: rows.map(x => { const o = {}; K.forEach(k => { o[k] = x[k]; }); return o; }),
        dst: { span: S.span, spanName: sp, h: S.h, hName: hn, min: DSC_MIN, k: C.k, day: C.day, n: C.n, narrow: sm(C.narrow), broad: sm(C.broad), lo: C.lo.slice(), hi: C.hi.slice(), odd: C.odd.slice(), few: C.few.slice(), part: C.part.slice(), shaped: C.shaped, fat: C.fat.slice(), flip: C.flip.slice() } });
    } catch (e) { /* 내보내기 칸만 못 채움 */ }
  }
  const later = () => { if (currentTab === "compare") { try { paint(); } catch (e) { /* 이 표가 실패해도 다른 표는 그대로 둔다 */ } } };
  const prev = onShow.compare; onShow.compare = function () { if (prev) prev(); later(); };
  document.addEventListener("click", e => { if (!e.target.closest) return; const go = e.target.closest("#chartRtdGo");
    if (e.target.closest("[data-cscope],#cmpPick")) setTimeout(later, 0); else if (go) { setPick(go.dataset.n, go.dataset.h); showTab("compare"); cddGoTo("cmpRtdBox"); } }, true);   // 누른 버튼이 다시 그려지며 사라지므로 먼저(capture) 듣는다
  document.addEventListener("books-ready", () => setTimeout(later, 0));
  // 2026-12-28 09:11: 종목 이름을 눌러 차트 칸으로 갈 때(cmpgo.js CGO_PRE) 표의 기간 · 며칠 뒤를 차트 칸(retdist.js)에도 맞춤
  window.dscGoPre = () => { if (typeof window.rtdSetPick === "function") window.rtdSetPick(S.span, S.h); };
})();
