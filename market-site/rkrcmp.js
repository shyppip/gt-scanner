// rkrcmp.js — 비교 탭 "수익과 흔들림" 표 (2026-12-23 개발 작업).
// 관심종목마다 기간 등락 · 변동성(내린 쪽 흔들림) · 최대 낙폭 · "흔들림 1 만큼에 등락이 얼마였나"(샤프 비율 방식, 무위험 금리 0% 가정)와 그 어림 범위를 한 표로 본다.
// 어림 범위에 0 이 든 종목, 범위가 서로 겹치지 않는 종목 쌍이 몇 개인지를 함께 세어 "크고 작음을 가릴 수 있는가"를 먼저 보인다(고정 규칙 7-10).
// 머리글을 누르면 그 값 순으로 줄을 세운다(좋고 나쁨의 순위가 아님).
// 계산은 차트 탭 "수익과 흔들림을 함께 보면" 칸과 같은 함수(riskret.js rkrRows·rkrCut·rkrStats) — 두 화면 값이 늘 같다. 가격은 저장된 확정 일봉. 커넥터·db 는 부르지 않는다.
// 지난 기록을 센 것일 뿐 — 앞으로의 수익·위험·확률·예측·점수·매수·매도 판단을 만들지 않는다. 글자는 textContent 로만 넣는다.
// 2026-12-23 12:40: 표 아래 "두 종목 짝지어 보기"(#cmpRkrPair) — 고른 두 종목의 차이를 같은 날을 함께 다시 뽑아 잰 범위(rkcPairPick·rkcPair, 고른 짝은 기기에 기억 "cmp-rkr-pair").
// 2026-12-30 10:31: "최대 낙폭" 칸 아래 "깊이 1에"(r.martin = riskret.js rkrMartin — 마틴 비율 방식, 정렬 키 아님).
// 2026-12-30 12:10: 그 아래 "묶어 뽑으면 lo ~ hi"(r.mLo·mHi = riskret.js rkrBootOf 의 mLo·mHi — 차트 탭 칸과 같은 씨앗 · 같은 값, 0 판정 문턱 RKR_NEAR_M). 요약 문단 한 문장(rkcCount mn·mzero).
// 2026-12-23 22:12: 표 아래 "수익과 흔들림 표 내보내기"(cmpexport.js kind "rkr") — 그린 줄을 그대로 넘긴다.
// riskret.js·compare.js(cmpScope*·cmpColor·cddGoTo)·distcmp.js 다음에 불러온다. rkcPick·rkcRow·rkcSort·rkcCount 는 node 로 테스트할 수 있다(rkr* 함수가 전역에 있어야 한다).
const RKC_KEYS = ["order", "total", "vol", "mdd", "sharpe", "sortino"], RKC_KEY = "cmp-rkr", RKC_MODE_KEY = "cmp-rkr-m", RKC_MODES = [["sharpe", "흔들림 1에"], ["sortino", "내린 쪽 1에"]], RKC_SPANS = [[126, "6개월"], [252, "1년"], [0, "전체"]], RKC_MIN = 60, RKC_PAIR_SHOW = 3, RKC_PAIR_KEY = "cmp-rkr-pair";   // RKC_MIN 은 riskret.js RKR_MIN 과 같은 값(하루 등락 60개 미만이면 세지 않음)
// 저장된 글자 또는 버튼 값 → 센 기간(126·252·0). 모르는 값은 1년
function rkcPick(v) { const ok = v !== null && v !== "" && v !== undefined, n = Number(v); return ok && RKC_SPANS.some(x => x[0] === n) ? n : 252; }
// 저장된 글자 또는 버튼 값 → 마지막 칸에 보일 셈법("sharpe" = 흔들림 1에 · "sortino" = 내린 쪽 1에). 모르는 값은 sharpe — 2026-12-23 11:00
function rkcMode(v) { return v === "sortino" ? "sortino" : "sharpe"; }
// 일봉 rows → 표 한 줄. 하루 등락이 RKC_MIN 개 미만이면 ok 아님(값은 모두 null)
//   n = 센 하루 등락 개수 · full = 고른 기간을 다 채웠는지(전체는 늘 true — 지나온 시기가 다른지는 rkcCount 가 from 으로 본다) · from·to = 첫·마지막 종가 날
//   total·cagr·vol·dvol·mdd = %, sharpe·sortino·perMdd = 배수, lo·hi = sharpe ± 1.96 × 표준오차, zero = 그 범위에 0 이 드는지
function rkcRow(sym, rows, span) {
  const S = rkrStats(rkrCut(rkrRows(rows), span)), n = S ? S.n : 0;
  const r = { sym, ok: n >= RKC_MIN, n, full: !span || n >= span, from: null, to: null, total: null, cagr: null, vol: null, dvol: null, nDown: null, mdd: null, mddFrom: null, mddTo: null,
    sharpe: null, se: null, lo: null, hi: null, zero: null, sortino: null, perMdd: null, ulcer: null, under: null, share: null, run: null, runFrom: null, runTo: null, open: null, uwNow: null, martin: null };
  if (!r.ok) return r;
  ["from", "to", "total", "vol", "dvol", "nDown", "mdd", "mddFrom", "mddTo", "sharpe", "se", "lo", "hi", "sortino", "perMdd"].forEach(k => { r[k] = S[k]; });
  // 2026-12-30 08:31: 고점 아래 머문 깊이 · 길이 — 차트 탭 칸과 같은 함수(riskret.js rkrUw)를 같은 일봉으로 불러 두 화면 값이 같다.
  //   ulcer = 울서 지수(%) · under = 고점보다 낮게 마친 날 · share = 그 비율(%) · run = 가장 길게 이어진 거래일(runFrom 고점 날 → runTo) · open = 그 구간이 기간 끝까지 이어짐 · uwNow = 끝에 이어진 날 수
  if (typeof rkrUw === "function") { let U = null; try { U = rkrUw(rkrCut(rkrRows(rows), span)); } catch (e) { U = null; }
    if (U) { r.ulcer = U.ulcer; r.under = U.under; r.share = U.share; r.run = U.run; r.runFrom = U.runFrom; r.runTo = U.runTo; r.open = U.open; r.uwNow = U.now; }
    if (U && typeof rkrMartin === "function") r.martin = rkrMartin(S, U); }   // 2026-12-30 10:31: 낙폭 깊이 1 만큼에(마틴 비율 방식) — 차트 탭 칸과 같은 함수(riskret.js rkrMartin), 울서 0 이면 null
  r.cagr = S.cagr != null && S.n > RKR_YEAR ? S.cagr : null; r.zero = S.sharpe == null ? null : S.lo <= 0 && S.hi >= 0;
  // 블록 부트스트랩 범위(riskret.js rkrBootOf — 차트 탭 칸과 같은 씨앗이라 같은 값). bLo·bHi = 범위, bZero = 그 범위에 0 이 들었거나 끝이 0 에 바짝 붙었는지(rkrZero 가 "out" 이 아님 — 셀 수 없으면 null), bNear = 바짝 붙은 쪽인지 — 2026-12-23 10:31
  r.bLo = null; r.bHi = null; r.bZero = null; r.bNear = null; r.sLo = null; r.sHi = null; r.sZero = null; r.sNear = null; r.mLo = null; r.mHi = null; r.mZero = null; r.mNear = null;
  if (S.sharpe != null && typeof rkrBootOf === "function") { let B = null; try { B = rkrBootOf(sym, rkrCut(rkrRows(rows), span), null); } catch (e) { B = null; }
    if (B && B.lo != null) { r.bLo = B.lo; r.bHi = B.hi; const z = rkrZero(B.lo, B.hi); r.bZero = z !== "out"; r.bNear = z === "near"; }
    // 소르티노 방식의 묶음 범위(같은 벌로 함께 센 것, 문턱은 RKR_NEAR_S). sLo·sHi·sZero·sNear — 2026-12-23 11:00
    if (B && B.sLo != null && S.sortino != null) { r.sLo = B.sLo; r.sHi = B.sHi; const z = rkrZero(B.sLo, B.sHi, RKR_NEAR_S); r.sZero = z !== "out"; r.sNear = z === "near"; }
    // 마틴 방식의 묶음 범위(같은 벌로 함께 센 것 — 다시 뽑은 등락으로 종가 길을 다시 만들어 울서를 다시 잼, 문턱 RKR_NEAR_M) — 2026-12-30 12:10
    if (B && B.mLo != null && r.martin != null) { r.mLo = B.mLo; r.mHi = B.mHi; const z = rkrZero(B.mLo, B.mHi, typeof RKR_NEAR_M === "number" ? RKR_NEAR_M : 0.3); r.mZero = z !== "out"; r.mNear = z === "near"; } }
  return r;
}
// 값으로 줄을 세운다. 값이 없는 줄은 늘 맨 아래, 입력은 바꾸지 않는다. 같은 값이면 내 순서
function rkcSort(rows, key, dir) {
  if (key === "order" || RKC_KEYS.indexOf(key) < 0) return rows.slice();
  return rows.map((x, i) => ({ x, i, v: x[key] })).sort((a, b) => (a.v == null) - (b.v == null) || (a.v == null ? 0 : (a.v - b.v) * dir) || a.i - b.i).map(o => o.x);
}
// 요약: 비율을 셀 수 있는 종목(n) 가운데 어림 범위에 0 이 든 종목(zero)·범위가 0 위(pos)·0 아래(neg),
// 종목 쌍(pairs) 가운데 두 어림 범위가 겹치지 않는 쌍(apart — [높은 쪽, 낮은 쪽]),
// 마지막 거래일이 다른 종목(odd), 표본이 모자란 종목(few), 지나온 시기가 짧은 종목(part — 고른 기간을 못 채웠거나, 전체일 때 첫날이 가장 이른 종목보다 늦음)
function rkcCount(rows) {
  const L = rows.filter(x => x.ok), R = L.filter(x => x.sharpe != null), k = L.map(x => x.to).sort().pop() || null, f0 = L.map(x => x.from).sort()[0] || null, apart = [];
  for (let i = 0; i < R.length; i++) for (let j = i + 1; j < R.length; j++) { const a = R[i], b = R[j]; if (a.lo > b.hi) apart.push([a.sym, b.sym]); else if (b.lo > a.hi) apart.push([b.sym, a.sym]); }
  return { n: R.length, k, f0, zero: R.filter(x => x.zero).map(x => x.sym), pos: R.filter(x => x.lo > 0).map(x => x.sym), neg: R.filter(x => x.hi < 0).map(x => x.sym),
    bn: R.filter(x => x.bZero != null).length, bzero: R.filter(x => x.bZero === true).map(x => x.sym), bdiff: R.filter(x => x.bZero != null && x.bZero !== x.zero).map(x => x.sym),   // 블록 부트스트랩 범위로 센 것: 셀 수 있었던 종목 수 · 0 이 든 종목 · 식으로 잰 범위와 결론이 다른 종목
    sn: L.filter(x => x.sZero != null).length, szero: L.filter(x => x.sZero === true).map(x => x.sym), sdiff: L.filter(x => x.sZero != null && x.bZero != null && x.sZero !== x.bZero).map(x => x.sym),   // 소르티노 방식 묶음 범위로 센 것: 셀 수 있었던 종목 수 · 0 이 들었거나 바짝 붙은 종목 · 샤프 방식 묶음 범위와 결론이 다른 종목
    spos: L.filter(x => x.sZero === false && x.sLo > 0).map(x => x.sym), sneg: L.filter(x => x.sZero === false && x.sHi < 0).map(x => x.sym),
    mn: L.filter(x => x.mZero != null).length, mzero: L.filter(x => x.mZero === true).map(x => x.sym),   // 2026-12-30 12:10: 마틴 방식 묶음 범위를 셀 수 있었던 종목 수 · 0 이 들었거나 끝이 0 에 바짝 붙은 종목
    un: L.filter(x => x.ulcer != null).length, endUnder: L.filter(x => x.uwNow > 0).map(x => x.sym),   // 2026-12-30 08:31: 울서 지수를 센 종목 수 · 센 기간 마지막 날 그때까지의 고점보다 낮게 마친 종목
    pairs: R.length * (R.length - 1) / 2, apart, odd: L.filter(x => x.to !== k).map(x => x.sym), few: rows.filter(x => !x.ok).map(x => x.sym), part: L.filter(x => !x.full || x.from !== f0).map(x => x.sym) };
}
// ── 두 종목 짝지어 보기(2026-12-23 12:40) ──
// 저장된 글자("A|B") → 고른 두 종목. 목록(syms)에 없는 이름·같은 이름은 버리고 목록의 앞에서부터 채운다. 종목이 2개 미만이면 null
function rkcPairPick(text, syms) {
  const L = Array.isArray(syms) ? syms : []; if (L.length < 2) return null;
  const t = typeof text === "string" ? text.split("|") : []; let a = L.indexOf(t[0]) >= 0 ? t[0] : null, b = L.indexOf(t[1]) >= 0 && t[1] !== a ? t[1] : null;
  if (!a) a = L.find(x => x !== b); if (!b) b = L.find(x => x !== a);
  return { a, b };
}
// 두 종목의 일봉 → 두 종목이 함께 있는 날짜 범위에서 "같은 날을 함께 다시 뽑아" 잰 차이(A − B)의 묶음 범위(riskret.js rkrBootOf — 차트 탭 칸이 QQQ 와 짝지을 때와 같은 함수·같은 씨앗).
//   ok 가 아니면 why: "same"(같은 종목) · "few"(함께 센 하루 등락이 RKC_MIN 개 미만) · "dates"(범위 안 거래일이 서로 다름) · "boot"(다시 뽑기를 셀 수 없음 — 하루 등락 100개 미만 등)
//   n = 함께 센 하루 등락 개수 · from·to = 첫·마지막 종가 날 · cutA·cutB = 그 종목이 고른 기간(span)에서 센 범위보다 짧아졌는지
//   sa·sb = 샤프 비율 방식 값, d = sa − sb, dLo·dHi = 차이의 범위, dz = rkrZero("in"|"near"|"out") / ta·tb·t·tLo·tHi·tz = 소르티노 방식(문턱 RKR_NEAR_S, 셀 수 없으면 null)
function rkcPair(symA, rowsA, symB, rowsB, span) {
  const out = { ok: false, why: "", a: symA, b: symB, n: 0, from: null, to: null, cutA: false, cutB: false, sa: null, sb: null, d: null, dLo: null, dHi: null, dz: null, ta: null, tb: null, t: null, tLo: null, tHi: null, tz: null };
  if (symA === symB) { out.why = "same"; return out; }
  const A0 = rkrCut(rkrRows(rowsA), span), B0 = rkrCut(rkrRows(rowsB), span); if (A0.length < 2 || B0.length < 2) { out.why = "few"; return out; }
  const from = A0[0].d > B0[0].d ? A0[0].d : B0[0].d, la = A0[A0.length - 1].d, lb = B0[B0.length - 1].d, to = la < lb ? la : lb;
  const A = rkrSame(A0, from, to), B = rkrSame(B0, from, to); out.n = Math.max(0, Math.min(A.length, B.length) - 1); out.from = from; out.to = to; out.cutA = A.length < A0.length; out.cutB = B.length < B0.length;
  if (A.length !== B.length || A.some((x, i) => x.d !== B[i].d)) { out.why = "dates"; return out; }
  if (out.n < RKC_MIN) { out.why = "few"; return out; }
  const SA = rkrStats(A), SB = rkrStats(B); let BT = null; try { BT = rkrBootOf(symA + ">" + symB, A, B); } catch (e) { BT = null; }
  if (!SA || !SB || SA.sharpe == null || SB.sharpe == null || !BT || BT.dLo == null) { out.why = "boot"; return out; }
  out.ok = true; out.sa = SA.sharpe; out.sb = SB.sharpe; out.d = SA.sharpe - SB.sharpe; out.dLo = BT.dLo; out.dHi = BT.dHi; out.dz = rkrZero(BT.dLo, BT.dHi);
  if (SA.sortino != null && SB.sortino != null && BT.sdLo != null) { out.ta = SA.sortino; out.tb = SB.sortino; out.t = SA.sortino - SB.sortino; out.tLo = BT.sdLo; out.tHi = BT.sdHi; out.tz = rkrZero(BT.sdLo, BT.sdHi, RKR_NEAR_S); }
  return out;
}
if (typeof module !== "undefined") module.exports = { RKC_KEYS, RKC_SPANS, RKC_MIN, RKC_MODES, RKC_PAIR_KEY, rkcMode, rkcPick, rkcRow, rkcSort, rkcCount, rkcPairPick, rkcPair };

if (typeof document !== "undefined" && typeof onShow !== "undefined") (function () {
  const S = { key: "order", dir: -1, span: 252, mode: "sharpe", pair: "" };
  try { S.span = rkcPick(localStorage.getItem(RKC_KEY)); S.mode = rkcMode(localStorage.getItem(RKC_MODE_KEY)); S.pair = localStorage.getItem(RKC_PAIR_KEY) || ""; } catch (e) { /* 기본 1년 */ }
  const make = (tag, text, cls) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; return x; };
  const $id = id => document.getElementById(id), ymd = d => d.slice(2).replace(/-/g, "/");
  const pct = (v, d) => (Math.abs(v) < 0.5 * Math.pow(10, -(d == null ? 1 : d)) ? "" : v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(d == null ? 1 : d) + "%";
  const rat = v => (v == null ? "—" : (Math.abs(v) < 0.005 ? "" : v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(2));
  const names = L => (L.length ? "(" + L.join("·") + ")" : ""), spanName = v => (RKC_SPANS.find(x => x[0] === v) || RKC_SPANS[1])[1];
  function box() {
    let b = $id("cmpRkrBox");
    if (!b) {
      if (!$id("cmpFoot")) return null;
      b = make("section"); b.id = "cmpRkrBox"; b.setAttribute("aria-label", "수익과 흔들림 견주기");
      const st = make("style"), T = "#cmpRkrTable";
      st.textContent = "#cmpRkrBox{display:flex;flex-direction:column;gap:10px}#cmpRkrBox .rkch{margin:8px 0 -2px;font-size:15px}#cmpRkrBox .seg{align-self:flex-start;flex-wrap:wrap}#cmpRkrBox #cmpRkrSpan button,#cmpRkrBox #cmpRkrMode button{min-height:36px}"
        + "#cmpRkrBox .rkcwarn{margin:0;font-size:12.5px;line-height:1.5;color:var(--ma5)}#cmpRkrBox .rkcwarn[hidden]{display:none}"
        + T + " th," + T + " td{white-space:nowrap}" + T + " thead th{padding:0;vertical-align:bottom}" + T + " thead th:first-child{width:18%}"
        + T + " thead th button{width:100%;min-height:44px;padding:9px 6px 9px 0;font-size:11.5px;line-height:1.3;text-align:right;color:var(--soft);white-space:normal;word-break:keep-all}" + T + " thead th:first-child button{text-align:left;padding-left:12px}"
        + T + " thead th button span," + T + " thead th button small{display:block}" + T + " thead th button small{font-size:10.5px;font-weight:400;color:var(--muted)}" + T + " thead th[aria-sort] button span{color:var(--ink);font-weight:600}"
        + T + " tbody th{vertical-align:top}" + T + " tbody th .go{padding:9px 2px 0 12px}" + T + " tbody th small{display:block;padding:0 2px 9px 29px;font-size:10.5px;font-weight:400;color:var(--muted);text-align:left}" + T + " tbody th small.rkcpart{color:var(--ma5)}"
        + T + " td{padding:9px 6px 9px 0;font-size:12.5px;vertical-align:top}"
        + T + " td small{display:block;font-family:var(--body);font-size:10.5px;font-weight:400;color:var(--muted);line-height:1.4;white-space:normal;word-break:keep-all}" + T + " td small.rkcedge{color:var(--ma5)}" + T + " td small.rkcopen{color:var(--ma5)}" + T + " td small.rkcr{white-space:nowrap}"
        + T + " td.soft{color:var(--muted);font-family:var(--body);font-size:12px;white-space:normal}"
        + "#cmpRkrPair{display:flex;flex-direction:column;gap:8px;border:1px solid var(--line);border-radius:12px;padding:12px 14px}#cmpRkrPair[hidden]{display:none}#cmpRkrPair b{font-size:14px}#cmpRkrPair .rkcpsel{display:flex;align-items:center;gap:8px;flex-wrap:wrap}#cmpRkrPair .rkcpsel span{font-size:13px;color:var(--soft)}"
        + "#cmpRkrPair select{flex:1 1 96px;min-width:0;max-width:170px;min-height:44px;font:inherit;font-size:16px;color:var(--ink);background:var(--panel);border:1px solid var(--line);border-radius:10px;padding:8px 10px}#cmpRkrPair select:focus-visible{outline:2px solid var(--ma20);outline-offset:1px}"
        + "#cmpRkrPair p{margin:0;font-size:13px;line-height:1.55;overflow-wrap:anywhere}#cmpRkrPair p.rkcpw{color:var(--ma5)}#cmpRkrPair p.rkcpn{font-size:12px;color:var(--muted)}"
        + "@media (min-width:380px) and (max-width:439px){" + T + " tbody th .go{padding-left:8px;gap:4px}" + T + " tbody th small{padding-left:22px}" + T + " thead th:first-child button{padding-left:8px}}"   // 2026-12-29 03:11: 390px 에서 첫 칸 종목 단추 글 넘침(CRWD 67/64px)
        + "@media (max-width:379px){" + T + " tbody th .go{padding-left:8px;gap:4px;font-size:12px}" + T + " tbody th small{padding-left:22px}" + T + " thead th:first-child button{padding-left:8px}" + T + " td{padding-right:4px;font-size:11.5px}" + T + " td small{font-size:10px}" + T + " thead th button{padding-right:4px}}";
      st.textContent += "@media (max-width:359.98px){" + T + " tbody th .go{padding-left:5px}" + T + " tbody th small{padding-left:19px}" + T + " thead th:first-child button{padding-left:5px}}"   // 2026-12-29 05:10: 340px 에서 CRWD 단추 글이 첫 칸보다 1.8px(320px 5.4px) 넓던 것
        + "@media (max-width:339.98px){" + T + " tbody th .go{font-size:11.5px;letter-spacing:-.03em;gap:3px}" + T + " tbody th small{padding-left:16px}}";
      b.appendChild(st);
      b.appendChild(make("h2", "수익과 흔들림 (지난 기록)", "rkch"));
      const g1 = make("div", null, "seg"); g1.id = "cmpRkrSpan"; g1.setAttribute("role", "group"); g1.setAttribute("aria-label", "센 기간");
      RKC_SPANS.forEach(([v, t]) => { const x = make("button", t); x.type = "button"; x.dataset.rkcn = String(v); g1.appendChild(x); }); b.appendChild(g1);
      const g2 = make("div", null, "seg"); g2.id = "cmpRkrMode"; g2.setAttribute("role", "group"); g2.setAttribute("aria-label", "마지막 칸에 보일 셈법");   // 흔들림 1에(샤프 방식) / 내린 쪽 1에(소르티노 방식) — 2026-12-23 11:00
      RKC_MODES.forEach(([v, t]) => { const x = make("button", t); x.type = "button"; x.dataset.rkcm = v; g2.appendChild(x); }); b.appendChild(g2);
      b.appendChild(cmpScopeSeg("cmpRkrScope", "수익과 흔들림"));
      const put = (tag, id, cls) => { const x = make(tag, null, cls); x.id = id; b.appendChild(x); return x; };
      put("p", "cmpRkrSum", "foot").setAttribute("role", "status");
      put("p", "cmpRkrWarn", "rkcwarn").hidden = true;
      const t = make("table"); t.id = "cmpRkrTable"; put("div", "cmpRkrWrap", "tbl").appendChild(t);
      const pr = put("div", "cmpRkrPair"); pr.hidden = true; pr.setAttribute("role", "group"); pr.setAttribute("aria-label", "두 종목 짝지어 보기");   // 2026-12-23 12:40
      pr.appendChild(make("b", "두 종목 짝지어 보기"));
      const ps = make("div", null, "rkcpsel"); pr.appendChild(ps);
      [["cmpRkrPA", "첫째 종목"], ["cmpRkrPB", "둘째 종목"]].forEach(([id, lb], i) => { if (i) ps.appendChild(make("span", "\u2212")); const x = make("select"); x.id = id; x.setAttribute("aria-label", lb); ps.appendChild(x); });
      const po = make("p"); po.id = "cmpRkrPairOut"; po.setAttribute("role", "status"); pr.appendChild(po);
      const po2 = make("p"); po2.id = "cmpRkrPairOutS"; pr.appendChild(po2);
      const pn = make("p", null, "rkcpn"); pn.id = "cmpRkrPairNote"; pr.appendChild(pn);
      pr.addEventListener("change", e => { if (!e.target.matches || !e.target.matches("select")) return; const a = $id("cmpRkrPA").value, c = $id("cmpRkrPB").value; S.pair = a + "|" + c; try { localStorage.setItem(RKC_PAIR_KEY, S.pair); } catch (x) { /* 기억만 못 함 */ } paintPair(); });
      put("p", "cmpRkrFoot", "foot");
      b.addEventListener("click", e => {
        const n = e.target.closest("button[data-rkcn]"), md = e.target.closest("button[data-rkcm]"), s = e.target.closest("button[data-rkcs]"), o = e.target.closest("button[data-rkco]");
        if (n) { setPick(n.dataset.rkcn); paint(); const f = b.querySelector('[data-rkcn="' + S.span + '"]'); if (f) f.focus({ preventScroll: true }); }
        else if (md) { const v = rkcMode(md.dataset.rkcm); if (v !== S.mode) { if (S.key === S.mode) S.key = v; S.mode = v; try { localStorage.setItem(RKC_MODE_KEY, v); } catch (x) { /* 기억만 못 함 */ } } paint(); const f = b.querySelector('[data-rkcm="' + S.mode + '"]'); if (f) f.focus({ preventScroll: true }); }
        else if (s) { const k = s.dataset.rkcs; if (k !== "order" && S.key === k) S.dir *= -1; else { S.key = k; S.dir = -1; } paint(); const f = b.querySelector('[data-rkcs="' + k + '"]'); if (f) f.focus({ preventScroll: true }); }
        else if (o) openChart(o.dataset.rkco);
      });
    }
    const a = ["cmpRtdBox", "cmpVrlBox", "cmpMcxBox", "cmpDrgBox", "cmpWkyBox", "cmpYtdBox", "cmpZonBox", "cmpFinBox", "cmpMixBox", "cmpHoldBox", "cmpHilBox", "cmpVspBox", "cmpMavBox", "cmpGapBox", "cmpWkdBox", "cmpStkBox", "cmpDcaBox", "cmpKrwBox", "cmpEmBox", "cmpUdBox", "cmpMonBox", "cmpDdBox", "cmpRelBox", "cmp24Box", "cmpFoot"].map($id).find(Boolean);   // 비교 탭 맨 아래
    if (a && b.previousElementSibling !== a) a.after(b);
    return b;
  }
  function setPick(v) { const n = rkcPick(v); if (n === S.span) return; S.span = n; try { localStorage.setItem(RKC_KEY, String(n)); } catch (e) { /* 기억만 못 함 */ } }
  function head(t, cols) {
    const hr = make("tr");
    cols.forEach(h => { const th = make("th"), bt = make("button"), on = S.key === h[0] && h[0] !== "order"; th.scope = "col"; bt.type = "button"; bt.dataset.rkcs = h[0];
      bt.appendChild(make("span", h[1] + (on ? (S.dir > 0 ? " ▲" : " ▼") : ""))); if (h[2]) bt.appendChild(make("small", h[2]));
      bt.setAttribute("aria-label", h[0] === "order" ? "내 순서로 되돌리기" : h[1] + " " + (h[2] || "") + " 순으로 정렬"); if (on) th.setAttribute("aria-sort", S.dir > 0 ? "ascending" : "descending");
      th.appendChild(bt); hr.appendChild(th); });
    t.appendChild(make("thead")).appendChild(hr); return t.appendChild(make("tbody"));
  }
  // 두 종목 짝지어 보기: 고른 두 종목이 함께 있는 날짜만으로, 같은 날을 함께 다시 뽑아 잰 차이의 범위. 표와 같은 범위(전체/고른 종목)·같은 기간을 쓴다
  function paintPair() {
    const pr = $id("cmpRkrPair"); if (!pr) return;
    const syms = cmpScopeNow(), P = rkcPairPick(S.pair, syms); pr.hidden = !P; if (!P) return;
    const sa = $id("cmpRkrPA"), sb = $id("cmpRkrPB"), out = $id("cmpRkrPairOut"), out2 = $id("cmpRkrPairOutS"), note = $id("cmpRkrPairNote"), sig = syms.join(",");
    [sa, sb].forEach(x => { if (x.dataset.sig !== sig) { x.textContent = ""; syms.forEach(s => { const o = make("option", s); o.value = s; x.appendChild(o); }); x.dataset.sig = sig; } });
    if (sa.value !== P.a) sa.value = P.a; if (sb.value !== P.b) sb.value = P.b;
    out.className = ""; out2.textContent = ""; out2.hidden = true; note.textContent = "";
    const raw = (S.pair || "").split("|"); if (raw[0] && raw[0] === raw[1]) { out.className = "rkcpw"; out.textContent = "서로 다른 두 종목을 골라 주세요."; sa.value = raw[0]; sb.value = raw[1]; return; }
    let R = null; try { R = rkcPair(P.a, books[P.a].rows, P.b, books[P.b].rows, S.span); } catch (e) { R = null; }
    const sp = spanName(S.span), nm = P.a + " \u2212 " + P.b;
    if (!R || !R.ok) {
      out.className = "rkcpw";
      out.textContent = !R ? "이 두 종목은 계산하지 못했습니다." : R.why === "few" ? "표본 부족: 두 종목이 함께 있는 하루 등락이 " + R.n + "개뿐입니다(" + RKC_MIN + "개 이상일 때 셉니다)."
        : R.why === "dates" ? "두 종목의 거래일이 서로 달라(" + ymd(R.from) + " ~ " + ymd(R.to) + " 사이) 짝지어 세지 않았습니다."
        : "다시 뽑기는 함께 있는 하루 등락이 100개 이상일 때만 셉니다(지금 " + R.n + "개).";
      return;
    }
    const say = (z, near) => (z === "in" ? " — 범위에 0 이 들어, 이 기간에 어느 쪽이 높았다고 말하기 어렵습니다." : z === "near" ? " — 범위가 0 을 벗어났지만 끝이 0 에 바짝 붙어 있어(" + near + " 안쪽 — 다시 뽑을 때마다 그만큼은 달라집니다) 구분된다고 말하기 어렵습니다."
      : " — 범위가 0 을 벗어나 있습니다(이 기간에 한한 이야기이며 앞으로도 그렇다는 뜻이 아닙니다).");
    if (R.dz !== "out") out.className = "rkcpw";
    out.textContent = "\"흔들림 1에\" 차이(" + nm + ") " + rat(R.d) + " (" + P.a + " " + rat(R.sa) + " · " + P.b + " " + rat(R.sb) + "), 같은 날을 함께 다시 뽑아 잰 범위 " + rat(R.dLo) + " ~ " + rat(R.dHi) + say(R.dz, RKR_NEAR);
    out2.hidden = false; out2.className = R.tz != null && R.tz !== "out" ? "rkcpw" : "";
    out2.textContent = R.tz == null ? "\"내린 쪽 1에\"(소르티노 방식) 차이는 이 기간에 셀 수 없었습니다."
      : "\"내린 쪽 1에\" 차이(" + nm + ") " + rat(R.t) + " (" + P.a + " " + rat(R.ta) + " · " + P.b + " " + rat(R.tb) + "), 범위 " + rat(R.tLo) + " ~ " + rat(R.tHi) + say(R.tz, RKR_NEAR_S);
    note.textContent = "센 날 " + ymd(R.from) + " ~ " + ymd(R.to) + " · 하루 등락 " + R.n + "개(" + sp + (R.cutA || R.cutB ? " — 두 종목이 함께 있는 날만 세어 " + [R.cutA ? P.a : "", R.cutB ? P.b : ""].filter(Boolean).join("·") + " 값이 위 표와 다를 수 있음" : "") + "). "
      + "두 종목의 같은 날 등락을 한 짝으로 묶어 20거래일씩 1,000번 다시 뽑고, 그때마다 두 값의 차이를 잰 아래 2.5% ~ 위 2.5% 입니다(블록 부트스트랩). 위 표에서 두 범위가 겹치는지 보는 것보다, 같이 오르내린 날을 그대로 둔 채 재므로 차이를 더 곧게 봅니다. "
      + "지난 기록을 센 것일 뿐 어느 종목이 낫다는 뜻이 아니며 매수·매도 추천이 아닙니다.";
  }
  function paint() {
    if (typeof cmp === "undefined" || !cmp.ready || typeof rkrStats !== "function" || !box()) return;
    try { cmpScopePaint(); } catch (e) { /* 범위 버튼 글자만 못 맞춤 */ }
    document.querySelectorAll("#cmpRkrSpan button").forEach(x => x.setAttribute("aria-pressed", String(+x.dataset.rkcn === S.span)));
    document.querySelectorAll("#cmpRkrMode button").forEach(x => x.setAttribute("aria-pressed", String(x.dataset.rkcm === S.mode)));
    const so = S.mode === "sortino";
    const t = $id("cmpRkrTable"), sum = $id("cmpRkrSum"), wrap = $id("cmpRkrWrap"), foot = $id("cmpRkrFoot"), warn = $id("cmpRkrWarn"); t.textContent = ""; foot.textContent = ""; wrap.hidden = true; warn.hidden = true;
    const syms = cmpScopeNow(); if (!syms.length) { const pr0 = $id("cmpRkrPair"); if (pr0) pr0.hidden = true; try { if (typeof cmpExpGive === "function") cmpExpGive("rkr", { rows: [] }); } catch (e) { /* 내보내기 칸만 못 숨김 */ } sum.textContent = cmpScope === "picked" ? CMP_SCOPE_EMPTY : "계산할 수 있는 종목이 없습니다."; return; }
    const rows = syms.map(s => rkcRow(s, books[s].rows, S.span)), C = rkcCount(rows), sp = spanName(S.span);
    wrap.hidden = false; t.setAttribute("aria-label", "종목별 기간 등락, 변동성, 최대 낙폭, 흔들림 1 만큼에 등락과 어림 범위");
    const cols = [["order", "종목", "센 개수"], ["total", "기간 등락", "종가 → 종가"], ["vol", "변동성", "내린 쪽"], ["mdd", "최대 낙폭", "고점 → 저점 · 깊이·길이"], so ? ["sortino", "내린 쪽 1에", "묶음 범위"] : ["sharpe", "흔들림 1에", "어림 · 묶음 범위"]];
    const tb = head(t, cols);
    rkcSort(rows, S.key, S.dir).forEach(x => {
      const tr = make("tr"), th = make("th"), go = make("button", null, "go"); th.scope = "row"; go.type = "button"; go.dataset.rkco = x.sym;
      const dot = make("i"); dot.style.background = cmpColor(x.sym); go.appendChild(dot); go.appendChild(document.createTextNode(x.sym)); th.appendChild(go); tr.appendChild(th); tb.appendChild(tr);
      const part = x.ok && C.part.indexOf(x.sym) >= 0, off = x.ok && x.to !== C.k;
      th.appendChild(make("small", x.n + "개", part ? "rkcpart" : ""));
      if (!x.ok) { const td = make("td", "표본 부족: 하루 등락을 " + x.n + "개밖에 셀 수 없음(" + RKC_MIN + "개 이상일 때 셉니다)", "soft"); td.colSpan = cols.length - 1; tr.appendChild(td); return; }
      const a = make("td", pct(x.total), "num " + (x.total < 0 ? "down" : x.total > 0 ? "up" : ""));
      a.appendChild(make("small", part || off ? ymd(x.from) + " ~ " + ymd(x.to) : x.cagr != null ? "1년에 " + pct(x.cagr) + " 꼴" : "", part || off ? "rkcedge" : ""));
      a.title = x.from + " 종가 → " + x.to + " 종가 " + pct(x.total, 2) + (x.cagr != null ? " · 1년에 " + pct(x.cagr, 2) + " 꼴" : ""); tr.appendChild(a);
      const v = make("td", x.vol.toFixed(1) + "%", "num"); v.appendChild(make("small", x.dvol.toFixed(1) + "%")); v.title = "변동성 " + x.vol.toFixed(2) + "% · 내린 쪽 흔들림 " + x.dvol.toFixed(2) + "% · 내린 날 " + x.nDown + " / " + x.n; tr.appendChild(v);
      const m = make("td", pct(x.mdd), "num " + (x.mdd < 0 ? "down" : "")); m.appendChild(make("small", x.mdd < 0 ? ymd(x.mddFrom) + " → " + ymd(x.mddTo) : "낙폭 없음"));
      if (x.ulcer != null) { m.appendChild(make("small", "깊이·길이 " + x.ulcer.toFixed(1) + "%")); m.appendChild(make("small", "고점 아래 " + Math.round(x.share) + "%")); m.appendChild(make("small", "깊이 1에 " + rat(x.martin))); if (x.mLo != null) m.appendChild(make("small", "묶어 뽑으면 " + rat(x.mLo) + " ~ " + rat(x.mHi), "rkcr rkcbt" + (x.mZero ? " rkcedge" : ""))); else if (x.martin != null) m.appendChild(make("small", "범위 못 셈")); if (x.open) m.appendChild(make("small", "아직 못 되찾음", "rkcopen")); }   // 2026-12-30 08:31: 울서 지수 · 고점 아래 머문 날의 비율(최장 구간은 칸 설명 · 펼친 줄에) · 노란 "아직 못 되찾음" = 가장 긴 구간이 기간 끝까지 이어짐
      m.title = "최대 낙폭 " + pct(x.mdd, 2) + (x.mdd < 0 ? " · " + x.mddFrom + " 종가 → " + x.mddTo + " 종가" : "") + " · 낙폭 1 만큼에 " + rat(x.perMdd)
        + (x.ulcer != null ? " · 낙폭 깊이·길이(울서 지수) " + x.ulcer.toFixed(2) + "% · 낙폭 깊이 1 만큼에(마틴 비율 방식) " + rat(x.martin) + (x.martin == null ? "(고점 아래로 간 날 없음)" : x.mLo != null ? "(묶어 다시 뽑은 범위 " + rat(x.mLo) + " ~ " + rat(x.mHi) + (x.mNear ? " — 끝이 0 에 바짝 붙음" : x.mZero ? " — 0 포함" : "") + ")" : "(범위 못 셈)") + " · 고점 아래 머문 날 " + x.under + " / " + x.n + "일" + (x.run ? " · 최장 " + x.run + "거래일(" + x.runFrom + " 고점부터 " + (x.open ? "아직 못 되찾음" : x.runTo + "까지") + ")" : "") : ""); tr.appendChild(m);
      if (so) {   // 마지막 칸을 소르티노 방식으로(2026-12-23 11:00): 값 + 묶음 범위(식으로 잰 어림 범위는 없음)
        const q = make("td", rat(x.sortino), "num " + (x.sortino == null ? "" : x.sortino < 0 ? "down" : x.sortino > 0 ? "up" : ""));
        if (x.sortino != null) { if (x.sLo != null) { q.appendChild(make("small", rat(x.sLo) + " ~ " + rat(x.sHi), "rkcr rkcbt" + (x.sZero ? " rkcedge" : ""))); if (x.sZero) q.appendChild(make("small", x.sNear ? "0 에 바짝" : "0 포함", "rkcedge")); } else q.appendChild(make("small", "범위 못 셈")); }
        q.title = "내린 쪽 1 만큼에(소르티노 방식) " + rat(x.sortino) + (x.sLo != null ? " · 묶음 범위(블록 부트스트랩) " + rat(x.sLo) + " ~ " + rat(x.sHi) + (x.sNear ? "(끝이 0 에 바짝 붙음)" : "") : "") + " · 내린 쪽 흔들림 " + x.dvol.toFixed(2) + "% · 흔들림 1 만큼에(샤프 비율 방식) " + rat(x.sharpe); tr.appendChild(q); return;
      }
      const r = make("td", rat(x.sharpe), "num " + (x.sharpe == null ? "" : x.sharpe < 0 ? "down" : x.sharpe > 0 ? "up" : ""));
      if (x.sharpe != null) { r.appendChild(make("small", rat(x.lo) + " ~ " + rat(x.hi), "rkcr")); if (x.bLo != null) r.appendChild(make("small", rat(x.bLo) + " ~ " + rat(x.bHi), "rkcr rkcbt" + (x.bZero ? " rkcedge" : ""))); if (x.zero) r.appendChild(make("small", "0 포함", "rkcedge")); }
      r.title = "흔들림 1 만큼에(샤프 비율 방식) " + rat(x.sharpe) + (x.sharpe != null ? " · 어림 범위 " + rat(x.lo) + " ~ " + rat(x.hi) + " · 표준오차 " + x.se.toFixed(2) : "") + (x.bLo != null ? " · 묶음 범위(블록 부트스트랩) " + rat(x.bLo) + " ~ " + rat(x.bHi) + (x.bNear ? "(끝이 0 에 바짝 붙음)" : "") : "") + " · 내린 쪽 1 만큼에(소르티노 방식) " + rat(x.sortino) + (x.sLo != null ? "(묶음 범위 " + rat(x.sLo) + " ~ " + rat(x.sHi) + ")" : ""); tr.appendChild(r);
    });
    try {   // 표 내보내기(cmpexport.js) — 방금 그린 줄을 그대로 넘긴다
      if (typeof cmpExpGive === "function") cmpExpGive("rkr", { scope: cmpScopeName(), span: sp + (S.span ? "(하루 등락 " + S.span + "개)" : ""), mode: S.mode,
        sort: S.key === "order" ? "내 순서" : ({ total: "기간 등락", vol: "변동성", mdd: "최대 낙폭", sharpe: "흔들림 1에", sortino: "내린 쪽 1에" })[S.key] + (S.key === "mdd" ? (S.dir < 0 ? " 얕은" : " 깊은") : S.dir < 0 ? " 높은" : " 낮은") + " 순",
        rows: rkcSort(rows, S.key, S.dir).map(x => Object.assign({ date: x.to, part: C.part.indexOf(x.sym) >= 0 || (x.ok && x.to !== C.k) }, x)) });
    } catch (e) { /* 내보내기 칸이 실패해도 표는 그대로 둔다 */ }
    if (!C.n) sum.textContent = "하루 등락을 " + RKC_MIN + "개 이상 셀 수 있는 종목이 없습니다.";
    else if (so) sum.textContent = "\"내린 쪽 1 만큼에 등락\"(소르티노 방식)을 20거래일씩 묶어 다시 뽑은 범위(블록 부트스트랩)에 0 이 들었거나 끝이 0 에 바짝 붙은 종목 " + C.szero.length + "개" + names(C.szero) + " / " + C.sn + "개 — 이 종목들은 " + sp + " 기록만으로는 0 과 구분된다고 말하기 어렵습니다."
      + (C.spos.length ? " 범위가 0 위인 종목 " + C.spos.length + "개" + names(C.spos) + "." : "") + (C.sneg.length ? " 범위가 0 아래인 종목 " + C.sneg.length + "개" + names(C.sneg) + "." : "")
      + (C.sn ? (C.sdiff.length ? " \"흔들림 1에\"(샤프 비율 방식)의 묶음 범위와 결론이 다른 종목 " + C.sdiff.length + "개" + names(C.sdiff) + "는 어느 쪽으로도 말하기 어렵습니다." : " \"흔들림 1에\"(샤프 비율 방식)의 묶음 범위와 결론이 같습니다.") : " 묶음 범위는 하루 등락 100개 이상일 때만 셉니다.")
      + (C.few.length ? " 표본이 모자란 종목: " + C.few.join("·") + "." : "");
    else sum.textContent = "\"흔들림 1 만큼에 등락\"(샤프 비율 방식)의 어림 범위에 0 이 든 종목 " + C.zero.length + "개" + names(C.zero) + " / " + C.n + "개 — 이 종목들은 " + sp + " 기록만으로는 0 과 구분되지 않습니다."
      + (C.pos.length ? " 범위가 0 위인 종목 " + C.pos.length + "개" + names(C.pos) + "." : "") + (C.neg.length ? " 범위가 0 아래인 종목 " + C.neg.length + "개" + names(C.neg) + "." : "")
      + (C.pairs ? " 종목 쌍 " + C.pairs + "개 가운데 두 어림 범위가 겹치지 않는 쌍은 " + C.apart.length + "개" + (C.apart.length ? "(" + C.apart.slice(0, RKC_PAIR_SHOW).map(p => p[0] + " > " + p[1]).join(", ") + (C.apart.length > RKC_PAIR_SHOW ? " 등" : "") + ")" : "") + " — 나머지 쌍은 범위가 겹쳐 어느 쪽이 높았다고 말하기 어렵습니다." : "")
      + (C.bn ? " 20거래일씩 묶어 다시 뽑은 범위(블록 부트스트랩)로는 0 이 들었거나 끝이 0 에 바짝 붙은 종목 " + C.bzero.length + "개" + names(C.bzero) + " / " + C.bn + "개" + (C.bdiff.length ? " — 두 방법의 결론이 다른 종목 " + C.bdiff.length + "개" + names(C.bdiff) + "는 0 과 구분된다고 말하기 어렵습니다." : " — 두 방법의 결론이 같습니다.") : "")
      + (C.few.length ? " 표본이 모자란 종목: " + C.few.join("·") + "." : "");
    if (C.mn) sum.textContent += " \"깊이 1에\"(마틴 비율 방식)를 묶어 다시 뽑은 범위로는 0 이 들었거나 끝이 0 에 바짝 붙은 종목 " + C.mzero.length + "개" + names(C.mzero) + " / " + C.mn + "개(지난 기록일 뿐 앞으로의 수익이 아님).";   // 2026-12-30 12:10
    if (C.un) sum.textContent += " 센 기간 마지막 날 그때까지의 고점보다 낮게 마친 종목 " + C.endUnder.length + "개" + names(C.endUnder) + " / " + C.un + "개(최대 낙폭 칸 아래 \"깊이·길이\" · \"고점 아래\" 참고).";   // 2026-12-30 08:31
    if (C.part.length || C.odd.length) { warn.hidden = false; warn.textContent = (C.part.length ? "지나온 시기가 짧은 종목(" + C.part.join("·") + ")" : "") + (C.part.length && C.odd.length ? ", " : "") + (C.odd.length ? "마지막 거래일이 다른 종목(" + C.odd.join("·") + ")" : "")
      + "은 다른 종목과 센 날짜 범위가 달라 나란히 견주기 어렵습니다 — 기간 등락 아래 노란 글씨가 그 종목이 센 범위입니다."; }
    try { paintPair(); } catch (e) { const pr0 = $id("cmpRkrPair"); if (pr0) pr0.hidden = true; }
    foot.textContent = "기간 등락 = 첫 종가 → 마지막 종가(기록이 1년을 넘으면 아래에 \"1년에 몇 % 꼴\"). 변동성 = 하루 등락률(전일 종가 대비)의 표본 표준편차 × √252, 아래 작은 글씨 = 내린 쪽 흔들림(0% 아래로 내린 날의 등락만 제곱해 전체 날 수로 나눈 뒤 √ · × √252). "
      + "최대 낙폭 = 기간 안 고점에서 저점까지 가장 깊었던 하락과 그 날짜. 그 아래 \"깊이·길이\" = 날마다 그때까지의 최고 종가 대비 낙폭(%)을 제곱해 평균 낸 뒤 √(흔히 울서 지수라 부름 — 가장 깊은 한 점만 보는 최대 낙폭과 달리 얼마나 깊이 · 오래 고점 아래 있었는지를 함께 담음, 0 = 날마다 고점에서 마침), \"고점 아래\" = 그때까지의 최고 종가보다 낮게 마친 날의 비율(고점 아래로 가장 길게 이어진 거래일 수는 칸을 길게 누르거나 줄을 펼치면 보임, 노란 \"아직 못 되찾음\" = 그 가장 긴 구간이 기간 끝까지 이어짐). \"깊이 1에\" = (하루 평균 등락 × 252) ÷ 깊이·길이(울서 지수) — 흔히 마틴 비율(울서 성과 지수)이라 부르며 차트 탭 \"낙폭 깊이 1 만큼에\"와 같은 셈(무위험 금리 0%, 고점 아래로 간 날이 없으면 \"—\"). 그 아래 \"묶어 뽑으면\" = 하루 등락을 20거래일씩 묶어 1,000번 다시 뽑을 때마다 종가 길을 다시 만들어 울서 지수까지 다시 잰 범위(차트 탭과 같은 값, 식으로 잰 어림 범위는 없음, 하루 등락 100개 이상일 때만 · 못 세면 \"범위 못 셈\"). 이 범위는 위쪽으로 길게 늘어지고 위 끝은 다시 뽑을 때마다 1 안팎 흔들립니다. 노란 글씨 = 범위에 0 이 들었거나 끝이 0 에서 0.3 안쪽으로 바짝 붙음. 범위끼리 견줄 뿐 종목 사이 순위가 아니며, 범위가 없으면 값 차이가 우연인지 가릴 수 없습니다. 고점은 센 기간 첫날부터만 봅니다 — 그 전 고점은 모름. "
      + "\"흔들림 1에\" = (하루 평균 등락 × 252) ÷ 변동성 — 흔히 샤프 비율이라 부르는 셈법이며 무위험 금리는 0% 로 두었습니다. 아래 작은 글씨 = 어림 범위(값 ± 1.96 × 표준오차, 표준오차 = √((1 + 하루 비율² ÷ 2) ÷ 날 수) × √252). "
      + "날마다의 등락이 서로 독립이라고 본 어림이라 실제 불확실성은 더 클 수 있고, 범위에 0 이 들면 노란 글씨로 \"0 포함\"이라 적습니다. 그 아래 둘째 범위(묶음 범위) = 하루 등락을 20거래일씩 이어진 묶음으로 1,000번 다시 뽑아 잰 범위(블록 부트스트랩, 아래 2.5% ~ 위 2.5%) — 며칠씩 이어지는 흐름을 묶음 안에 그대로 둔 채 잰 것이며, 0 이 들었거나 끝이 0 에 0.2 안쪽으로 바짝 붙으면 노랗게 적습니다(다시 뽑기는 난수라 끝값이 0.1 안팎 달라질 수 있음. 20거래일·1,000번은 정해 둔 관습값, 하루 등락 100개 이상일 때만 셈). 1년 남짓한 기록으로는 이 범위가 넓어 종목 사이 크고 작음을 가리기 어렵습니다. "
      + "위 \"내린 쪽 1에\"를 누르면 마지막 칸이 소르티노 방식 = (하루 평균 등락 × 252) ÷ 내린 쪽 흔들림으로 바뀌고, 아래 작은 글씨는 같은 벌(같은 날)로 다시 뽑아 잰 묶음 범위입니다 — 이 셈법은 식으로 잰 어림 범위가 없고, 값이 더 크게 나오는 만큼 끝값도 더 흔들려 0 에 " + (typeof RKR_NEAR_S === "number" ? RKR_NEAR_S : 0.5) + " 안쪽으로 붙으면 노랗게 적습니다. "
      + "센 기간 " + sp + (S.span ? " = 하루 등락 최근 " + S.span + "개" : " = 저장된 일봉 전부") + ". 종목 아래 개수가 노랗게 적힌 종목은 지나온 시기가 다릅니다. 칸을 길게 누르거나 마우스를 올리면 소수 둘째 자리 값과 소르티노 방식·낙폭 대비 값이 보입니다. "
      + "레버리지 ETF 는 따라가는 지수보다 변동성과 낙폭이 크게 나옵니다. 차트 탭 \"수익·흔들림\" 칸과 같은 계산입니다. "
      + "가격: 저장된 확정 일봉 종가(분할 조정, 배당 미반영)라 배당을 주는 종목은 등락이 그만큼 낮게 잡히고, 받아 둔 지금 가격은 넣지 않았습니다. 종목끼리 같이 움직여 \"N개\"·\"쌍\"은 서로 독립인 셈이 아닙니다. "
      + "머리글을 누르면 그 값 순으로 줄을 세웁니다(좋고 나쁨의 순위가 아님). 지난 기록을 센 것일 뿐 앞으로의 수익이나 위험을 말해 주지 않으며 매수·매도 추천이 아닙니다.";
  }
  const later = () => { if (currentTab === "compare") { try { paint(); } catch (e) { /* 이 표가 실패해도 다른 표는 그대로 둔다 */ } } };
  const prev = onShow.compare; onShow.compare = function () { if (prev) prev(); later(); };
  document.addEventListener("click", e => { if (!e.target.closest) return; const go = e.target.closest("#chartRkrGo");
    if (e.target.closest("[data-cscope],#cmpPick")) setTimeout(later, 0); else if (go) { setPick(go.dataset.n); showTab("compare"); cddGoTo("cmpRkrBox"); } }, true);   // 누른 버튼이 다시 그려지며 사라지므로 먼저(capture) 듣는다
  document.addEventListener("books-ready", () => setTimeout(later, 0));
  // 2026-12-28 09:31: 종목 이름을 누를 때 표의 기간을 차트 칸에도(cmpgo.js CGO_PRE → riskret.js rkrSetSpan)
  window.rkcGoPre = () => { if (typeof window.rkrSetSpan === "function") window.rkrSetSpan(S.span); };
})();
