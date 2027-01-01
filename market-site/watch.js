// 관심종목 탭: 내가 고른 종목을 한눈에 본다 — 종가, 전일 대비, 거래량, RSI, 20일선 위·아래, 최근 30거래일 미니 차트, 섹터·산업 분류.
// 종목 추가·삭제·순서 변경·메모를 할 수 있다. 줄을 누르면 그 종목의 차트가 열린다.
//
// 저장 위치
//  - 아티팩트의 db 기능을 쓸 수 있으면 "watch" 묶음에 종목마다 문서 하나(watch/<티커>)로 저장한다 → "내 계정에 저장됨".
//  - db 를 쓸 수 없는 화면이면 이 브라우저(localStorage "watch-items")에만 저장한다 → "이 기기에만 저장됨".
// 문서 모양: { sym, pos(순서 숫자), memo, addedAt, removed(기본 종목을 목록에서 뺐을 때 true), quote("notfound" = 자동 업데이트가 시세를 못 찾음), checkedAt }
// 보이는 목록 = data/index.json 의 기본 종목(뺀 것 제외) + 내가 추가한 종목.
// 시세 파일이 없는 종목은 "시세 준비 중"으로 보이고, 매시간 자동 업데이트가 watch 묶음을 읽어 시세를 채운다.
let watchReady = false;
const W = { store: null, db: null, docs: {}, loaded: false, failed: false, failErr: null, slow: false, edit: false, sort: "manual", q: "", memoSym: null, memoDraft: "", grp: "", grpSym: null, grpDraft: "", delSym: null, msg: "", busy: false, pendingRender: false };
const WATCH_MAX = 50, MEMO_MAX = 300, LOCAL_KEY = "watch-items";
const SYM_OK = /^[A-Z][A-Z0-9]{0,5}([.\-][A-Z0-9]{1,3})?$/;
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// 최근 종가들을 작은 선 그림(SVG)으로. 첫날보다 올랐으면 상승색, 내렸으면 하락색.
function sparkline(values, w = 84, h = 30) {
  if (values.length < 2) return "";
  const hi = Math.max(...values), lo = Math.min(...values), span = hi - lo || 1;
  const pts = values.map((v, i) => (1 + (w - 2) * i / (values.length - 1)).toFixed(1) + "," + (2 + (h - 4) * (1 - (v - lo) / span)).toFixed(1)).join(" ");
  const tone = values[values.length - 1] >= values[0] ? "var(--up)" : "var(--down)";
  return `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true"><polyline points="${pts}" fill="none" stroke="${tone}" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
}

// 저장된 문서와 기본 종목을 합쳐 화면에 보일 순서대로 돌려준다. (계산만 하는 함수 — 테스트에서 따로 돌린다)
function watchItems(baseOrder, docs) {
  const out = [], seen = new Set();
  baseOrder.forEach((s, i) => { seen.add(s); const d = docs[s]; if (d && d.removed) return; out.push({ sym: s, doc: d || null, key: d && typeof d.pos === "number" ? d.pos : 1e6 + i }); });
  Object.keys(docs).sort().forEach(s => { const d = docs[s]; if (seen.has(s) || !d || d.removed || !SYM_OK.test(s)) return; out.push({ sym: s, doc: d, key: typeof d.pos === "number" ? d.pos : 2e6 }); });
  return out.sort((a, b) => a.key - b.key || (a.sym < b.sym ? -1 : 1));
}
// ── 정렬·찾기 (2026-12-19 개발 작업. 계산만 하는 함수 — 테스트에서 따로 돌린다) ──
// 보이는 순서만 바꾼다. 저장된 "내 순서"(pos)는 건드리지 않는다.
const WATCH_SORTS = [["manual", "내 순서"], ["now-desc", "지금 등락률 높은 순"], ["now-asc", "지금 등락률 낮은 순"], ["pct-desc", "종가 등락률 높은 순"], ["pct-asc", "종가 등락률 낮은 순"], ["r5-desc", "5거래일 등락률 높은 순"], ["r5-asc", "5거래일 등락률 낮은 순"], ["r21-desc", "1개월(21거래일) 등락률 높은 순"], ["r21-asc", "1개월(21거래일) 등락률 낮은 순"], ["r63-desc", "3개월(63거래일) 등락률 높은 순"], ["r63-asc", "3개월(63거래일) 등락률 낮은 순"], ["r252-desc", "1년(252거래일) 등락률 높은 순"], ["r252-asc", "1년(252거래일) 등락률 낮은 순"], ["ytd-desc", "올해 들어 등락률 높은 순"], ["ytd-asc", "올해 들어 등락률 낮은 순"], ["dd-asc", "종가 고점에서 많이 떨어진 순"], ["dd-desc", "종가 고점에 가까운 순"], ["vol-desc", "거래량 평소보다 많은 순"], ["vol-asc", "거래량 평소보다 적은 순"], ["beta-desc", "QQQ 대비 베타 큰 순(60거래일)"], ["beta-asc", "QQQ 대비 베타 작은 순(60거래일)"], ["rv-desc", "요즘 흔들림 큰 순(20거래일 변동성)"], ["rv-asc", "요즘 흔들림 작은 순(20거래일 변동성)"], ["rsi-desc", "RSI 14 높은 순(확정 종가)"], ["rsi-asc", "RSI 14 낮은 순(확정 종가)"], ["ma200-desc", "200일선 위로 먼 순(확정 종가)"], ["ma200-asc", "200일선 아래로 먼 순(확정 종가)"], ["pl-near", "내 가격선 가까운 순"], ["rng-asc", "1년 범위 위치 낮은 순"], ["rng-desc", "1년 범위 위치 높은 순"], ["mv-desc", "평소보다 크게 움직인 순"], ["mv-asc", "평소보다 조용한 순"], ["sym", "티커 ABC 순"], ["name", "회사 이름 ABC 순"]];
// 정렬 상자 안 묶음(optgroup): 26개를 종류별로 나눠 휴대폰 고르기 창에서 찾기 쉽게. 값(저장 키 watch-sort)은 그대로
// 목록에 없는 정렬이 WATCH_SORTS 에 생기면 맨 아래 "그 밖" 묶음에 자동으로 들어간다(watchSortGroups)
const WATCH_SORT_GROUPS = [["기본", ["manual"]], ["등락률", ["now-desc", "now-asc", "pct-desc", "pct-asc", "r5-desc", "r5-asc", "r21-desc", "r21-asc", "r63-desc", "r63-asc", "r252-desc", "r252-asc", "ytd-desc", "ytd-asc"]], ["고점 · 범위 · 가격선", ["dd-asc", "dd-desc", "rng-asc", "rng-desc", "ma200-desc", "ma200-asc", "pl-near"]], ["거래량 · 움직임", ["vol-desc", "vol-asc", "beta-desc", "beta-asc", "rv-desc", "rv-asc", "rsi-desc", "rsi-asc", "mv-desc", "mv-asc"]], ["이름", ["sym", "name"]]];
// → [[묶음 이름, [[값, 보이는 이름], …]], …] — WATCH_SORTS 의 모든 값이 꼭 한 번씩, 없는 값 · 겹친 값은 빼고
function watchSortGroups(sorts, groups) {
  const lab = {}; (sorts || []).forEach(o => { lab[o[0]] = o[1]; });
  const used = {}, out = [];
  (groups || []).forEach(g => {
    const items = [];
    (g[1] || []).forEach(v => { if (Object.prototype.hasOwnProperty.call(lab, v) && !used[v]) { used[v] = 1; items.push([v, lab[v]]); } });
    if (items.length) out.push([g[0], items]);
  });
  const rest = (sorts || []).filter(o => !used[o[0]]).map(o => [o[0], o[1]]);
  if (rest.length) out.push(["그 밖", rest]);
  return out;
}
// "내 가격선 가까운 순"(2026-12-20 03:12 개발 작업, 02:51 회차 남은 일 ②): 기준가(지금 가격 → 없으면 마지막 종가)에서 가장 가까운 내 가격선까지 거리(절댓값 %)가 작은 순.
// 거리 값은 pricelines.js 의 window.watchPlDist(sym) 가 준다(선이 없으면 null → 맨 뒤). 보이는 순서만 바꾸고 저장된 내 순서는 그대로.
const watchSortIsPl = mode => mode === "pl-near";
// 가까운 순 안내 요약. distOf(sym) → 숫자 또는 null. n(선 있는 종목 수) · miss(없는 수)
function watchPlInfo(syms, distOf) {
  let n = 0; (syms || []).forEach(s => { const d = distOf(s); if (d != null && isFinite(d)) n++; });
  return { n, miss: (syms || []).length - n };
}
// "1년 범위 위치" 정렬(2026-12-20 04:12 개발 작업, 03:36 회차 남은 일 ①): wrange.js 가 계산한 위치(0% = 1년 최저가 · 100% = 1년 최고가, 범위 밖이면 0 미만·100 초과 그대로)로 줄 세움.
// 값은 wrange.js 의 window.watchRangeGet(sym) 이 준다(읽기 전용, 기준가 = 지금 가격 → 없으면 마지막 확정 종가). 위치를 못 구한 종목은 어느 방향이든 맨 뒤. 보이는 순서만 바꾼다.
const watchSortIsRng = mode => mode === "rng-asc" || mode === "rng-desc";
function watchRngObj(s) { try { return typeof window !== "undefined" && typeof window.watchRangeGet === "function" ? window.watchRangeGet(s) : null; } catch (e) { return null; } }
const watchRngGet = s => { const g = watchRngObj(s); return g && g.pos != null && isFinite(g.pos) ? g.pos : null; };
// 범위 위치 정렬 안내 요약. getOf(sym) → {pos, full, side, refLive?} 또는 null. n(위치 있는 종목 수) · miss(없는 수) · short(1년이 안 되는 저장 기간으로 계산한 수) · out(범위 밖 수) · live(지금 가격 기준 수)
function watchRngInfo(syms, getOf) {
  let n = 0, short = 0, out = 0, live = 0, old = 0;
  (syms || []).forEach(s => { const g = getOf(s); if (!g || g.pos == null || !isFinite(g.pos)) return; n++; if (!g.full) short++; if (g.side && g.side !== "in") out++; if (g.refLive) live++; if (g.refOld) old++; });   // old: 6시간 넘게 거래가 없는 마지막 체결가 기준(주말 · 휴장)
  return { n, miss: (syms || []).length - n, short, out, live, old };
}
// "평소보다 크게 움직인 순 · 조용한 순"(2026-12-22 개발 작업): watchmove.js 의 window.watchMoveGet(sym).times(이번 등락률 크기 ÷ 그 종목 평소 하루)로 줄 세움. 배수를 모르면 맨 뒤. 보이는 순서만 바꾼다.
const watchSortIsMv = mode => mode === "mv-desc" || mode === "mv-asc";
function watchMvObj(s) { try { return typeof window !== "undefined" && typeof window.watchMoveGet === "function" ? window.watchMoveGet(s) : null; } catch (e) { return null; } }
const watchMvGet = s => { const g = watchMvObj(s); return g && g.times != null && isFinite(g.times) ? g.times : null; };
// 안내 요약. n(배수 있는 종목 수) · miss(없는 수) · live(지금 가격으로 센 수) · ext(시간외 몫만으로 센 수)
function watchMvInfo(syms, getOf) {
  let n = 0, live = 0, ext = 0, bar = 0, barDay = "";
  (syms || []).forEach(s => { const g = getOf(s); if (!g || g.times == null || !isFinite(g.times)) return; n++; if (g.now) { live++; if (!g.whole) ext++; } else if (g.bar) { bar++; if (g.d > barDay) barDay = g.d; } });   // bar: 저장 일봉에 아직 없는 마지막 거래일로 센 수(watchmove.js wmvBar)
  return { n, miss: (syms || []).length - n, live, ext, bar, barDay };
}
// "지금 등락률" 정렬(2026-12-19 08:30 개발 작업): watchnow.js 가 1분마다 받는 지금 가격(파란 줄)의 등락률로 줄 세운다. 값이 안 온 종목은 맨 뒤.
const watchSortIsNow = mode => mode === "now-desc" || mode === "now-asc";
// 지금 등락률 정렬일 때 안내에 쓸 요약. getOf(sym) → {pct, at, basis, live} 또는 null. 돌려주는 값: n(값 있는 종목 수) · miss(없는 수) · mixed(기준이 섞였는지) · at(가장 늦은 값의 시각 ms) · delayed(15분 늦은 값 수) · old(6시간 넘게 거래가 없는 마지막 체결가 수)
function watchNowInfo(syms, getOf) {
  let n = 0, at = 0, delayed = 0, old = 0; const bases = {};
  (syms || []).forEach(s => { const g = getOf(s); if (!g || g.pct == null || !isFinite(g.pct)) return; n++; if (g.at > at) at = g.at; if (typeof wnOld === "function" && wnOld(g.at, Date.now())) old++; else if (!g.live) delayed++; bases[String(g.basis || "")] = 1; });
  return { n, miss: (syms || []).length - n, mixed: Object.keys(bases).length > 1, at, delayed, old };
}
// "5거래일 · 1개월(21거래일) 등락률" 정렬과 "회사 이름 순"(2026-12-28 23:15 개발 작업, 후보 11 관심종목 정렬): 저장된 확정 일봉 종가로 n 거래일 전 종가 대비 등락률을 세어 줄 세운다.
// 실시간 줄(live)은 빼고 센다. 저장 일봉이 n+1 일보다 적으면 null(맨 뒤). 보이는 순서만 바꾸고 저장된 내 순서는 그대로. 순위·점수·예측이 아니다.
// 2026-12-31 08:3x 개발 작업: 3개월(63거래일) · 1년(252거래일) 정렬 추가 — 계산(watchPeriodObj)·안내·줄 칸은 5 · 21 과 같은 길을 탄다
const WATCH_PER_NS = [5, 21, 63, 252];
const watchSortPer = mode => { const m = /^r(\d+)-(desc|asc)$/.exec(String(mode)); const n = m ? +m[1] : 0; return WATCH_PER_NS.indexOf(n) >= 0 ? n : 0; };
// 기간 이름: 5 → "5거래일", 21 → "1개월(21거래일)", 63 → "3개월(63거래일)", 252 → "1년(252거래일)"
const watchPerLab = n => (n === 21 ? "1개월(21거래일)" : n === 63 ? "3개월(63거래일)" : n === 252 ? "1년(252거래일)" : n + "거래일");
// rows(오래된 날이 앞) · n → {pct, from(기준 날), to(마지막 날)} 또는 null
function watchPeriodObj(rows, n) {
  const R = (Array.isArray(rows) ? rows : []).filter(x => x && !x.live && typeof x.d === "string" && isFinite(x.c) && x.c > 0);
  if (!(n > 0) || R.length < n + 1) return null;
  const a = R[R.length - 1], b = R[R.length - 1 - n];
  return { pct: (a.c / b.c - 1) * 100, from: b.d, to: a.d };
}
const watchPeriodPct = (rows, n) => { const o = watchPeriodObj(rows, n); return o ? o.pct : null; };
// "올해 들어 등락률" 정렬(2026-12-31 08:50 개발 작업, 후보 11): 셈은 ytdview.js(차트 탭 "올해 들어 · 분기별로 보면")와 같은 뜻 —
//   올해 들어(%) = (저장된 마지막 확정 종가 ÷ 지난해 마지막 거래일 확정 종가 − 1) × 100. "올해" = 그 종목 마지막 일봉 날짜의 해.
//   지난해 종가가 저장돼 있지 않으면 올해 첫 거래일 종가부터 재고 whole:false("기록 시작부터")로 따로 적는다. 올해 일봉이 1개뿐이고 지난해 종가도 없으면 null.
//   실시간 줄(live)은 뺀다. 배당 미반영. 보이는 순서만 바꾸고 저장된 내 순서는 그대로. 순위·점수·예측이 아니다.
const watchSortIsYtd = mode => mode === "ytd-desc" || mode === "ytd-asc";
function watchYtdObj(rows) {   // → {pct, from, to, year, whole} | null
  const R = (Array.isArray(rows) ? rows : []).filter(x => x && !x.live && typeof x.d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(x.d) && isFinite(x.c) && x.c > 0);
  if (!R.length) return null;
  const a = R[R.length - 1], y = a.d.slice(0, 4); let k = R.length - 1;
  while (k > 0 && R[k - 1].d.slice(0, 4) === y) k--;   // k = 올해 첫 거래일
  const whole = k > 0, b = whole ? R[k - 1] : R[k];
  if (b === a) return null;
  return { pct: (a.c / b.c - 1) * 100, from: b.d, to: a.d, year: y, whole };
}
const watchYtdPct = rows => { const o = watchYtdObj(rows); return o ? o.pct : null; };
// 안내 요약. getOf(sym) → watchYtdObj 결과 또는 null. n · miss · to(가장 늦은 마지막 날) · years(서로 다른 해 수) · part(기록 시작부터 잰 수)
function watchYtdInfo(syms, getOf) {
  let n = 0, to = "", part = 0; const ys = {};
  (syms || []).forEach(s => { const g = getOf(s); if (!g || g.pct == null || !isFinite(g.pct)) return; n++; if (g.to > to) to = g.to; ys[g.year] = 1; if (!g.whole) part++; });
  return { n, miss: (syms || []).length - n, to, years: Object.keys(ys).length, part };
}
// 종목 줄 칸: 올해 들어 정렬일 때 아래 칸 맨 앞에 정렬에 쓴 값. 정렬이 아니면 ""
function watchYtdTag(rows, on) {
  if (!on) return "";
  const o = watchYtdObj(rows), md = d => (+d.slice(5, 7)) + "/" + (+d.slice(8, 10));
  if (!o || !isFinite(o.pct)) return `<span class="wper" title="저장된 일봉이 모자라 셀 수 없음">올해 들어 <b>–</b></span>`;
  return `<span class="wper" title="${o.whole ? o.from.slice(0, 4) + "년 마지막 거래일(" + md(o.from) + ") 종가" : "기록 시작(" + md(o.from) + ") 종가"} → ${md(o.to)} 종가 (정렬에 쓴 값 · 배당 미반영 · 오른쪽 위 숫자는 전일 대비)">${o.year} 들어${o.whole ? "" : "(기록 시작부터)"} <b class="${o.pct < 0 ? "down" : "up"}">${signed(o.pct)}</b></span>`;
}
// "기록 고점 대비" 정렬(2026-12-31 09:10 개발 작업, 후보 11): 셈은 dropfrom.js(차트 탭 "고점에서 떨어진 뒤")의 "지금 고점 대비"와 같은 뜻 —
//   고점 대비(%) = (저장된 마지막 확정 종가 ÷ 저장된 기록 안 가장 높은 확정 종가 − 1) × 100. 늘 0 이하(0 = 마지막 날이 고점). 같은 고점이 여러 번이면 늦은 날.
//   고점은 저장된 기록 안에서만 안다(그 전에 더 높았을 수 있음) — 기록 시작일을 함께 적는다. 실시간 줄(live)은 뺀다. 배당 미반영. 순위·점수·예측이 아니다.
//   "dd-asc" = 많이 떨어진 순(값이 작은 쪽 먼저), "dd-desc" = 고점에 가까운 순. 확정 일봉이 2개보다 적으면 null(맨 뒤).
const watchSortIsDd = mode => mode === "dd-asc" || mode === "dd-desc";
function watchDdObj(rows) {   // → {pct, peak(고점 날), pc(고점 종가), to(마지막 날), c(마지막 종가), days(고점 뒤 거래일), from(기록 시작)} | null
  const R = (Array.isArray(rows) ? rows : []).filter(x => x && !x.live && typeof x.d === "string" && isFinite(x.c) && x.c > 0);
  if (R.length < 2) return null;
  let p = 0; for (let i = 1; i < R.length; i++) if (R[i].c >= R[p].c) p = i;
  const L = R.length - 1;
  return { pct: (R[L].c / R[p].c - 1) * 100, peak: R[p].d, pc: R[p].c, to: R[L].d, c: R[L].c, days: L - p, from: R[0].d };
}
const watchDdPct = rows => { const o = watchDdObj(rows); return o ? o.pct : null; };
// 안내 요약. getOf(sym) → watchDdObj 결과 또는 null. n · miss · to(가장 늦은 마지막 날) · atPeak(마지막 날이 고점인 수) · from(가장 늦은 기록 시작일 — 기록이 가장 짧은 종목)
function watchDdInfo(syms, getOf) {
  let n = 0, to = "", atPeak = 0, from = "";
  (syms || []).forEach(s => { const g = getOf(s); if (!g || g.pct == null || !isFinite(g.pct)) return; n++; if (g.to > to) to = g.to; if (g.days === 0) atPeak++; if (g.from > from) from = g.from; });
  return { n, miss: (syms || []).length - n, to, atPeak, from };
}
// 종목 줄 칸: 고점 대비 정렬일 때 아래 칸 맨 앞에 정렬에 쓴 값. 정렬이 아니면 ""
function watchDdTag(rows, on) {
  if (!on) return "";
  const o = watchDdObj(rows), md = d => (+d.slice(5, 7)) + "/" + (+d.slice(8, 10)), ymd = d => d.slice(2).replace(/-/g, "/");
  if (!o || !isFinite(o.pct)) return `<span class="wper" title="저장된 일봉이 모자라 셀 수 없음">종가 고점 대비 <b>–</b></span>`;
  const at = o.days === 0 || Math.abs(o.pct) < 0.005;
  return `<span class="wper" title="기록(${ymd(o.from)}부터) 안 가장 높은 종가 ${ymd(o.peak)} → ${md(o.to)} 종가 (정렬에 쓴 값 · 배당 미반영 · 오른쪽 위 숫자는 전일 대비)">종가 고점 대비 <b class="${at ? "" : "down"}">${at ? "고점" : signed(o.pct)}</b>${at ? "" : " · " + o.days + "거래일 전 고점"}</span>`;
}
// "거래량 평소 대비" 정렬(2026-12-31 09:31 개발 작업, 후보 11): 셈은 indicators.js volAvgOf(차트 탭 "직전 20일 평균 거래량" 선)와 같은 뜻 —
//   평소의 N배 = 저장된 마지막 확정 일봉 거래량 ÷ 그 바로 앞 20거래일 거래량 평균(그날은 뺌). 1 = 평소만큼. 2배 이상이면 차트 탭 노란 점과 같은 날.
//   실시간 줄(live)은 뺀다(장중 누적 거래량은 하루치가 아니라서). 확정 일봉이 21개보다 적거나 평균이 0 이면 null(맨 뒤). 순위·점수·예측이 아니다.
//   "vol-desc" = 평소보다 많은 순(값이 큰 쪽 먼저), "vol-asc" = 평소보다 적은 순.
const WATCH_VOL_N = 20;
const watchSortIsVol = mode => mode === "vol-desc" || mode === "vol-asc";
function watchVolObj(rows) {   // → {times, v(마지막 날 거래량), avg(앞 20일 평균), to(마지막 날)} | null
  const R = (Array.isArray(rows) ? rows : []).filter(x => x && !x.live && typeof x.d === "string" && isFinite(x.v) && x.v >= 0);
  if (R.length < WATCH_VOL_N + 1) return null;
  const L = R.length - 1; let sum = 0;
  for (let k = L - WATCH_VOL_N; k < L; k++) sum += R[k].v;
  const avg = sum / WATCH_VOL_N;
  if (!(avg > 0)) return null;
  return { times: R[L].v / avg, v: R[L].v, avg, to: R[L].d };
}
const watchVolTimes = rows => { const o = watchVolObj(rows); return o ? o.times : null; };
// 안내 요약. getOf(sym) → watchVolObj 결과 또는 null. n · miss · to(가장 늦은 마지막 날) · mixed(마지막 날이 서로 다른지) · spike(2배 이상인 수)
function watchVolInfo(syms, getOf) {
  let n = 0, to = "", first = null, mixed = false, spike = 0;
  (syms || []).forEach(s => { const g = getOf(s); if (!g || g.times == null || !isFinite(g.times)) return; n++; if (g.to > to) to = g.to; if (first == null) first = g.to; else if (g.to !== first) mixed = true; if (g.times >= 2) spike++; });
  return { n, miss: (syms || []).length - n, to, mixed, spike };
}
// 종목 줄 칸: 거래량 정렬일 때 아래 칸 맨 앞에 정렬에 쓴 값. 정렬이 아니면 ""
function watchVolTag(rows, on) {
  if (!on) return "";
  const o = watchVolObj(rows), md = d => (+d.slice(5, 7)) + "/" + (+d.slice(8, 10));
  if (!o || !isFinite(o.times)) return `<span class="wper" title="저장된 일봉이 21거래일보다 짧거나 거래량이 없어 셀 수 없음">거래량 평소의 <b>–</b></span>`;
  return `<span class="wper" title="${md(o.to)} 거래량 ÷ 그 앞 20거래일 평균 거래량 (정렬에 쓴 값 · 지금 장중 거래량 아님)">${md(o.to)} 거래량 평소의 <b class="${o.times >= 2 ? "up" : ""}">${o.times.toFixed(1)}배</b></span>`;
}
// "QQQ 대비 베타" 정렬(2026-12-31 10:10 개발 작업, 후보 11 · 3): 셈은 betaroll.js 차트 탭 "QQQ 와 함께 움직인 정도" 칸 60일 창의 지금 값과 같다 —
//   저장된 확정 일봉 가운데 이 종목과 QQQ 가 함께 가진 날짜의 하루 등락(btrPair)으로, 마지막 60개 하루 등락의 기울기(btrStat 의 beta = 공분산 ÷ QQQ 분산).
//   1 = QQQ 와 비슷한 폭, 2 = QQQ 가 1% 움직일 때 평균 2% 쯤(지난 60거래일 기록), 0 근처 = QQQ 와 따로 움직임. 지난 기록이지 앞날이 아니다. 순위·점수·예측 아님.
//   함께 가진 하루 등락이 60개보다 적거나 QQQ 일봉이 없으면 null(맨 뒤). 실시간 줄(live)은 btrRows 가 뺀다. 배당 미반영.
//   "beta-desc" = 베타 큰 순(QQQ 보다 크게 움직인 쪽 먼저), "beta-asc" = 작은 순.
const WATCH_BETA_N = 60, WATCH_BETA_REF = "QQQ";
const watchSortIsBeta = mode => mode === "beta-desc" || mode === "beta-asc";
// rows(종목) · refRows(QQQ) → {beta, corr, se, lo, hi(베타 ±1.96×표준오차), n, from(창 첫 하루 등락 날), to(마지막 날)} | null
function watchBetaObj(rows, refRows) {
  if (typeof btrPair !== "function" || typeof btrStat !== "function") return null;
  const P = btrPair(rows, refRows);
  if (P.length < WATCH_BETA_N) return null;
  const st = btrStat(P, P.length - WATCH_BETA_N, P.length);
  if (st.beta == null || !isFinite(st.beta)) return null;
  return { beta: st.beta, corr: st.corr, se: st.se, lo: st.se != null ? st.beta - 1.96 * st.se : null, hi: st.se != null ? st.beta + 1.96 * st.se : null, n: st.n, from: P[P.length - WATCH_BETA_N].d, to: P[P.length - 1].d };
}
const watchBetaOf = sym => (books[sym] && books[WATCH_BETA_REF] ? watchBetaObj(books[sym].rows, books[WATCH_BETA_REF].rows) : null);
const watchBetaVal = sym => { const o = watchBetaOf(sym); return o ? o.beta : null; };
// 안내 요약. getOf(sym) → watchBetaObj 결과 또는 null. n · miss · to(가장 늦은 마지막 날) · mixed · hi(1.5 이상 수) · lo(0.5 미만 수)
function watchBetaInfo(syms, getOf) {
  let n = 0, to = "", first = null, mixed = false, hi = 0, lo = 0;
  (syms || []).forEach(s => { const g = getOf(s); if (!g || g.beta == null || !isFinite(g.beta)) return; n++; if (g.to > to) to = g.to; if (first == null) first = g.to; else if (g.to !== first) mixed = true; if (g.beta >= 1.5) hi++; if (g.beta < 0.5) lo++; });
  return { n, miss: (syms || []).length - n, to, mixed, hi, lo };
}
// 종목 줄 칸: 베타 정렬일 때 아래 칸 맨 앞에 정렬에 쓴 값. 정렬이 아니면 "". sym 이 QQQ 자신이면 "기준" 표시
function watchBetaTag(sym, on) {
  if (!on) return "";
  if (sym === WATCH_BETA_REF) return `<span class="wper" title="QQQ 대비 베타의 기준 종목 자신 — 늘 1">QQQ 대비 베타 <b>1.00</b> (기준)</span>`;
  const o = watchBetaOf(sym), f2 = v => (v < 0 ? "\u2212" : "") + Math.abs(v).toFixed(2);
  if (!o) return `<span class="wper" title="QQQ 와 함께 가진 저장 일봉이 61거래일보다 짧거나 QQQ 일봉이 없어 셀 수 없음">QQQ 대비 베타 <b>–</b></span>`;
  const rng = o.lo != null ? " · 어림 범위 " + f2(o.lo) + "~" + f2(o.hi) : "", cr = o.corr != null ? " · 상관계수 " + f2(o.corr) : "";
  return `<span class="wper" title="${o.from}~${o.to} 하루 등락 ${o.n}개로 잰 QQQ 대비 기울기${cr}${rng} (정렬에 쓴 값 · 지난 기록 · 예측 아님 · 배당 미반영)">QQQ 대비 베타 <b>${f2(o.beta)}</b> (60거래일)</span>`;
}
// "요즘 흔들림" 정렬(2026-12-31 10:31 개발 작업, 후보 11): 셈은 volroll.js 차트 탭 "요즘 흔들림, 예전과 견주면" 칸 20일 창 · 1년 기간의 지금 값과 같다 —
//   저장된 확정 일봉의 마지막 20개 하루 등락(종가 ÷ 전날 종가 − 1)의 표준편차(n−1) × √252 × 100 = 연 환산 변동성(%). vrlCalc(rows, 20, 252) 를 그대로 부른다.
//   함께 보이는 "1년 가운데의 N배" = 지금 값 ÷ 지난 1년(잰 값 최대 252개) 20일 변동성의 가운데 값. 1 보다 크면 요즘 평소보다 더 출렁임.
//   변동성은 크기일 뿐 방향이 없다. 지난 기록이지 앞날이 아니다. 순위·점수·예측 아님. 잰 값이 20개 미만(저장 일봉 약 40거래일 미만)이면 null(맨 뒤). 실시간 줄(live)은 vrlRows 가 뺀다.
//   "rv-desc" = 큰 순(많이 출렁이는 쪽 먼저), "rv-asc" = 작은 순.
const WATCH_RV_WIN = 20, WATCH_RV_SPAN = 252;
const watchSortIsRv = mode => mode === "rv-desc" || mode === "rv-asc";
// rows → {now(연 %), day(하루로 바꾼 %), med(1년 가운데 값), times(now ÷ med), n(잰 값 개수), full(1년 꽉 참), to(마지막 날)} | null
function watchRvObj(rows) {
  if (typeof vrlCalc !== "function") return null;
  let T; try { T = vrlCalc(rows, WATCH_RV_WIN, WATCH_RV_SPAN); } catch (e) { return null; }
  if (!T || !T.ok || T.now == null || !isFinite(T.now)) return null;
  return { now: T.now, day: T.day, med: T.med, times: T.times, n: T.n, full: !!T.full, to: T.to };
}
const watchRvVal = rows => { const o = watchRvObj(rows); return o ? o.now : null; };
// 안내 요약. getOf(sym) → watchRvObj 결과 또는 null. n · miss · to(가장 늦은 마지막 날) · mixed · up(1년 가운데의 1.5배 이상 수) · down(0.67배 이하 수) · short(1년이 안 되는 기록으로 잰 수)
function watchRvInfo(syms, getOf) {
  let n = 0, to = "", first = null, mixed = false, up = 0, down = 0, short = 0;
  (syms || []).forEach(s => { const g = getOf(s); if (!g || g.now == null || !isFinite(g.now)) return; n++; if (g.to > to) to = g.to; if (first == null) first = g.to; else if (g.to !== first) mixed = true;
    if (g.times != null && g.times >= 1.5) up++; if (g.times != null && g.times <= 0.67) down++; if (!g.full) short++; });
  return { n, miss: (syms || []).length - n, to, mixed, up, down, short };
}
// 종목 줄 칸: 흔들림 정렬일 때 아래 칸 맨 앞에 정렬에 쓴 값. 정렬이 아니면 ""
function watchRvTag(rows, on) {
  if (!on) return "";
  const o = watchRvObj(rows);
  if (!o) return `<span class="wper" title="저장 일봉이 약 40거래일보다 짧아 20일 변동성을 20번 잴 수 없음">요즘 흔들림 <b>–</b></span>`;
  const t = o.times != null && isFinite(o.times) ? " · " + (o.full ? "1년" : "기록") + " 가운데의 <b class=\"" + (o.times >= 1.5 ? "up" : "") + "\">" + o.times.toFixed(1) + "배</b>" : "";
  return `<span class="wper" title="${o.to} 까지 20거래일 하루 등락으로 잰 연 환산 변동성 · 하루로 바꾸면 약 ${o.day.toFixed(1)}% · 가운데 값 연 ${Math.round(o.med)}%(잰 값 ${o.n}개) (정렬에 쓴 값 · 지난 기록 · 방향 없음 · 예측 아님)">요즘 흔들림 연 <b>${Math.round(o.now)}%</b>${t}</span>`;
}
// "RSI 14" 정렬(2026-12-31 10:50 개발 작업, 후보 11): 셈은 차트 탭 RSI 14 선(app.js rsi14, Wilder 14일)과 같다. 다만 실시간 줄(live)은 빼고 저장된 확정 일봉 종가로만 센다 —
//   그래서 지금 가격을 받은 뒤 줄 오른쪽 "RSI" 칸(실시간 줄 포함)과 값이 조금 다를 수 있다(줄 아래 칸 맨 앞에 정렬에 쓴 값 · 날짜를 따로 보인다).
//   70 이상 = 과매수 · 30 이하 = 과매도는 흔히 쓰는 기준일 뿐 앞날 신호가 아니다. 순위·점수·예측 아님. 확정 일봉 16개 미만이면 null(맨 뒤).
//   "rsi-desc" = 높은 순, "rsi-asc" = 낮은 순.
const WATCH_RSI_HI = 70, WATCH_RSI_LO = 30;
const watchSortIsRsi = mode => mode === "rsi-desc" || mode === "rsi-asc";
// rows → {rsi, to(마지막 확정 날), n(쓴 일봉 수)} | null
function watchRsiObj(rows) {
  if (typeof rsi14 !== "function") return null;
  const R = (Array.isArray(rows) ? rows : []).filter(x => x && !x.live && typeof x.d === "string" && isFinite(x.c) && x.c > 0);
  if (R.length < 16) return null;
  let v; try { const S = rsi14(R); v = S[S.length - 1]; } catch (e) { return null; }
  if (v == null || !isFinite(v)) return null;
  return { rsi: v, to: R[R.length - 1].d, n: R.length };
}
const watchRsiVal = rows => { const o = watchRsiObj(rows); return o ? o.rsi : null; };
// 안내 요약. getOf(sym) → watchRsiObj 결과 또는 null. n · miss · to · mixed · hi(70 이상 수) · lo(30 이하 수)
function watchRsiInfo(syms, getOf) {
  let n = 0, to = "", first = null, mixed = false, hi = 0, lo = 0;
  (syms || []).forEach(s => { const g = getOf(s); if (!g || g.rsi == null || !isFinite(g.rsi)) return; n++; if (g.to > to) to = g.to; if (first == null) first = g.to; else if (g.to !== first) mixed = true;
    if (g.rsi >= WATCH_RSI_HI) hi++; if (g.rsi <= WATCH_RSI_LO) lo++; });
  return { n, miss: (syms || []).length - n, to, mixed, hi, lo };
}
// 종목 줄 칸: RSI 정렬일 때 아래 칸 맨 앞에 정렬에 쓴 값. 정렬이 아니면 ""
function watchRsiTag(rows, on) {
  if (!on) return "";
  const o = watchRsiObj(rows);
  if (!o) return `<span class="wper" title="저장된 확정 일봉이 16개보다 적어 RSI 14 를 셀 수 없음">확정 종가 RSI <b>–</b></span>`;
  const md = d => (+d.slice(5, 7)) + "/" + (+d.slice(8, 10)), z = o.rsi >= WATCH_RSI_HI ? " 과매수" : o.rsi <= WATCH_RSI_LO ? " 과매도" : "";
  return `<span class="wper" title="${o.to} 확정 종가까지 Wilder 14일로 센 RSI (정렬에 쓴 값 · 실시간 줄 뺌 · 70↑ · 30↓ 은 흔한 기준일 뿐 · 예측 아님)">${md(o.to)} 확정 종가 RSI <b class="${o.rsi >= WATCH_RSI_HI ? "up" : o.rsi <= WATCH_RSI_LO ? "down" : ""}">${Math.round(o.rsi)}${z}</b></span>`;
}
// "200일선 거리" 정렬(2026-12-31 12:31 개발 작업, 후보 11): 저장된 확정 일봉 종가(실시간 줄 뺌)의 마지막 200개 단순 평균(200일선)과
//   마지막 확정 종가의 거리 % = (종가 ÷ 200일선 − 1) × 100. "ma200-desc" = 위로 먼 순(+ 큰 값부터), "ma200-asc" = 아래로 먼 순(− 큰 값부터).
//   확정 일봉 200개 미만이면 null(맨 뒤 · 줄에 "200거래일 안 됨"). 200일선은 흔히 쓰는 관습값일 뿐 앞날 신호가 아니다. 순위·점수·예측 아님.
const WATCH_MA200_N = 200;
const watchSortIsMa200 = mode => mode === "ma200-desc" || mode === "ma200-asc";
// rows → {dist(%), ma(200일선), c(마지막 확정 종가), to(그날), n(확정 일봉 수)} | null
function watchMa200Obj(rows) {
  const R = (Array.isArray(rows) ? rows : []).filter(x => x && !x.live && typeof x.d === "string" && isFinite(x.c) && x.c > 0);
  if (R.length < WATCH_MA200_N) return null;
  let sum = 0; for (let i = R.length - WATCH_MA200_N; i < R.length; i++) sum += +R[i].c;
  const ma = sum / WATCH_MA200_N, c = +R[R.length - 1].c;
  if (!(ma > 0) || !isFinite(c)) return null;
  return { dist: (c / ma - 1) * 100, ma, c, to: R[R.length - 1].d, n: R.length };
}
const watchMa200Val = rows => { const o = watchMa200Obj(rows); return o ? o.dist : null; };
// 안내 요약. getOf(sym) → watchMa200Obj 결과 또는 null. n · miss · to · mixed · above(위 수) · below(아래 수)
function watchMa200Info(syms, getOf) {
  let n = 0, to = "", first = null, mixed = false, above = 0, below = 0;
  (syms || []).forEach(s => { const g = getOf(s); if (!g || g.dist == null || !isFinite(g.dist)) return; n++; if (g.to > to) to = g.to; if (first == null) first = g.to; else if (g.to !== first) mixed = true;
    if (g.dist > 0) above++; else if (g.dist < 0) below++; });
  return { n, miss: (syms || []).length - n, to, mixed, above, below };
}
// 종목 줄 칸: 200일선 정렬일 때 아래 칸 맨 앞에 정렬에 쓴 값. 정렬이 아니면 ""
function watchMa200Tag(rows, on) {
  if (!on) return "";
  const o = watchMa200Obj(rows);
  if (!o) return `<span class="wper" title="저장된 확정 일봉이 200개보다 적어 200일선을 셀 수 없음">200일선 <b>–</b> (200거래일 안 됨)</span>`;
  const md = d => (+d.slice(5, 7)) + "/" + (+d.slice(8, 10)), r = Math.round(o.dist * 10) / 10, t = (r > 0 ? "+" : "") + r.toFixed(1) + "%";
  const fx = v => v >= 100 ? v.toFixed(0) : v.toFixed(2);
  return `<span class="wper" title="${o.to} 확정 종가 ${fx(o.c)} · 그날까지 200거래일 단순 평균 ${fx(o.ma)} (정렬에 쓴 값 · 실시간 줄 뺌 · 200일선은 흔한 기준일 뿐 · 예측 아님)">${md(o.to)} 확정 종가 200일선 대비 <b class="${r > 0 ? "up" : r < 0 ? "down" : ""}">${t}${r > 0 ? " 위" : r < 0 ? " 아래" : ""}</b></span>`;
}
// 안내 요약. getOf(sym) → watchPeriodObj 결과 또는 null. n(센 종목 수) · miss(못 센 수) · to(가장 늦은 마지막 날) · mixed(마지막 날이 서로 다른지)
function watchPerInfo(syms, getOf) {
  let n = 0, to = "", first = null, mixed = false;
  (syms || []).forEach(s => { const g = getOf(s); if (!g || g.pct == null || !isFinite(g.pct)) return; n++; if (g.to > to) to = g.to; if (first == null) first = g.to; else if (g.to !== first) mixed = true; });
  return { n, miss: (syms || []).length - n, to, mixed };
}
// 이름 견주기: 대소문자 · 앞뒤 빈칸 무시, 이름이 없으면 맨 뒤
function watchNameCmp(a, b) {
  const x = String(a || "").trim().toLowerCase(), y = String(b || "").trim().toLowerCase();
  if (!x || !y) return x === y ? 0 : x ? -1 : 1;
  return x < y ? -1 : x > y ? 1 : 0;
}
// 종목 줄 한 칸(2026-12-28 23:31 개발 작업, 23:15 메모의 다음 후보): 5 · 21거래일 정렬일 때 줄 오른쪽 숫자는 전일 대비라 헷갈리지 않게,
// 정렬에 쓴 값(n 거래일 전 확정 종가 대비)을 아래 칸 맨 앞에 보인다. 정렬이 아니면 "". 저장 일봉이 모자라면 "N거래일 –".
function watchPerTag(rows, n) {
  if (!(n > 0)) return "";
  const o = watchPeriodObj(rows, n), lab = watchPerLab(n);
  if (!o || !isFinite(o.pct)) return `<span class="wper" title="저장된 일봉이 ${n + 1}개보다 적어 셀 수 없음">${lab} <b>–</b></span>`;
  const md = d => (+d.slice(5, 7)) + "/" + (+d.slice(8, 10));
  return `<span class="wper" title="${md(o.from)} 종가 → ${md(o.to)} 종가 (정렬에 쓴 값 · 오른쪽 위 숫자는 전일 대비)">${lab} <b class="${o.pct < 0 ? "down" : "up"}">${signed(o.pct)}</b></span>`;
}
const watchSameOrder = (a, b) => Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((s, i) => s === b[i]);
// 저장된 일봉의 마지막 종가가 그 전 거래일 종가보다 몇 % 움직였는지. 계산할 수 없으면 null
function watchDayPct(rows) {
  if (!Array.isArray(rows) || rows.length < 2) return null;
  const a = rows[rows.length - 1], p = rows[rows.length - 2];
  if (!a || !p || !(p.c > 0) || !(a.c > 0)) return null;
  return (a.c / p.c - 1) * 100;
}
// list(내 순서)를 mode 대로 늘어놓은 새 배열. pctOf(sym) → 숫자 또는 null. 등락률을 모르는 종목은 어느 방향이든 맨 뒤, 같은 값이면 내 순서 그대로
function watchSortView(list, mode, pctOf, nameOf) {
  const byPct = /-(desc|asc)$/.test(String(mode)), desc = /-desc$/.test(String(mode));   // pct-…(저장된 종가) 와 now-…(지금 가격) 둘 다 같은 규칙
  const rows = list.map((x, i) => ({ x, i, p: byPct ? pctOf(x.sym) : null }));
  if (mode === "pl-near") rows.forEach(r => { const d = pctOf(r.x.sym); r.p = d == null || !isFinite(d) ? null : Math.abs(d); });   // 거리는 위·아래 상관없이 절댓값
  if (mode === "sym") rows.sort((a, b) => (a.x.sym < b.x.sym ? -1 : a.x.sym > b.x.sym ? 1 : 0) || a.i - b.i);
  else if (mode === "name") { const nm = s => { try { return typeof nameOf === "function" ? nameOf(s) : ""; } catch (e) { return ""; } }; rows.forEach(r => { r.nm = nm(r.x.sym); }); rows.sort((a, b) => watchNameCmp(a.nm, b.nm) || a.i - b.i); }
  else if (byPct || mode === "pl-near") rows.sort((a, b) => {
    const an = a.p == null || !isFinite(a.p), bn = b.p == null || !isFinite(b.p);
    if (an || bn) return an === bn ? a.i - b.i : an ? 1 : -1;
    return (desc && mode !== "pl-near" ? b.p - a.p : a.p - b.p) || a.i - b.i;
  });
  return rows.map(r => r.x);
}
// 찾기: 띄어 쓴 낱말이 모두 들어 있는 종목만(대소문자 구분 없음). textOf(x) → 그 종목에서 찾아볼 글자(티커·이름·분류·메모)
function watchSearch(list, q, textOf) {
  const words = String(q || "").toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return list.slice();
  return list.filter(x => { const t = String(textOf(x) || "").toLowerCase(); return words.every(w => t.indexOf(w) >= 0); });
}
const canEdit = () => W.store === "local" || (W.store === "db" && W.loaded && !W.failed);
// ── 묶음(그룹) (2026-12-19 19:11 개발 작업, 로드맵 T 의 마지막 남은 일. 계산만 하는 함수 — 테스트에서 따로 돌린다) ──
//  문서에 group(글자, 12자까지)을 더해 종목을 "반도체"·"장기 보유" 같은 묶음으로 나눈다. 없으면 "묶음 없음". 다른 필드는 그대로 둔다.
//  묶음은 보이는 목록만 거른다 — 내 순서(pos)·메모·차트 탭 종목 줄·비교 탭은 그대로다.
const WATCH_GROUP_MAX = 12, WATCH_GROUP_NONE = "~none";
// 묶음 이름 다듬기: 제어 글자 빼기 · 여러 칸 띄어쓰기를 한 칸으로 · 앞의 ~ 빼기(“묶음 없음” 표시와 겹치지 않게) · 12자까지
function watchGroupClean(raw) {
  return Array.from(String(raw == null ? "" : raw).replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().replace(/^~+\s*/, "")).slice(0, WATCH_GROUP_MAX).join("").trim();
}
const watchGroupOf = x => x && x.doc && typeof x.doc.group === "string" ? watchGroupClean(x.doc.group) : "";
// 목록(내 순서)에 나오는 묶음들: 처음 나온 순서대로 { groups:[{name, n}], none(묶음 없는 종목 수) }
function watchGroupsOf(list) {
  const n = new Map(); let none = 0;
  (list || []).forEach(x => { const g = watchGroupOf(x); if (!g) { none++; return; } n.set(g, (n.get(g) || 0) + 1); });
  return { groups: [...n].map(([name, c]) => ({ name, n: c })), none };
}
// g: "" = 전체, WATCH_GROUP_NONE = 묶음 없는 종목, 그 밖 = 그 묶음
function watchGroupFilter(list, g) {
  if (!g) return (list || []).slice();
  if (g === WATCH_GROUP_NONE) return (list || []).filter(x => !watchGroupOf(x));
  return (list || []).filter(x => watchGroupOf(x) === g);
}
// 지금 고른 묶음이 목록에 아직 있는지(지워졌으면 "전체"로 돌린다)
function watchGroupValid(list, g) {
  if (!g) return "";
  const G = watchGroupsOf(list);
  if (g === WATCH_GROUP_NONE) return G.none && G.groups.length ? g : "";
  return G.groups.some(x => x.name === g) ? g : "";
}

// ── 저장소 ──
async function initWatchStore() {
  let db = null;
  try { if (window.claude && typeof window.claude.use === "function") db = await window.claude.use("db"); } catch (e) { db = null; }
  if (!db) {   // db 를 쓸 수 없는 화면: 이 브라우저에만 저장
    W.store = "local"; W.loaded = true;
    try { const saved = JSON.parse(localStorage.getItem(LOCAL_KEY) || "{}"); if (saved && typeof saved === "object") W.docs = saved; } catch (e) { W.docs = {}; }
    renderWatch(); return;
  }
  W.store = "db"; W.db = db;
  const timer = setTimeout(() => { W.slow = true; renderWatch(); }, 10000);   // 10초 안에 답이 없으면 안내만 하고 계속 기다린다
  db.collection("watch").onSnapshot(snap => {
    const next = {}; snap.docs.forEach(d => { const v = d.data(); if (v) next[d.id] = Object.assign({}, v); });
    W.docs = next;
    if (!snap.metadata.fromCache) { W.loaded = true; W.slow = false; clearTimeout(timer); }
    renderWatch();
  }, err => { W.failed = true; W.failErr = err || null; W.msg = "저장된 목록을 읽지 못했습니다. " + watchDbWhy(err, "db", "read"); W.slow = false; clearTimeout(timer); renderWatch(); });
  renderWatch();
}
/* 저장 실패 까닭을 다른 카드의 커넥터 안내와 같은 형식으로(2026-12-30 16:31 개발 작업, 후보 12 · 16:10 기록의 이어 할 후보).
   watchDbWhy(e, store) → "관심종목 저장소 · 〈상태〉 — 〈할 일〉" 한 줄. e 는 db 가 던진 오류({code, message}) 또는 코드 글자.
   코드 뜻은 아티팩트 런타임 0.2.111 db 오류 코드 표(invalid_argument · resource_exhausted · quota_exceeded · unavailable · revoked · not_granted ·
   capability_disabled · capability_removed · transform_error)를 따르고, 모르는 코드는 표의 말대로 unavailable 처럼 다룬다(코드를 괄호에 보임).
   store === "local"(이 기기에만 저장) 이면 브라우저 저장소(localStorage) 실패로 본다. 글자는 textContent 로만 넣는다(watchMsg · watchStore). */
const WATCH_DB_NAME = "관심종목 저장소";
function watchDbCode(e) { return e == null ? "" : typeof e === "string" ? e : e.code ? String(e.code) : ""; }
function watchDbWhy(e, store, phase) {   // phase === "read": 목록 읽기(onSnapshot) 실패 — 다시 쓰기를 하지 않으므로 할 일 글이 다르다
  if (store === "local") return "이 기기(브라우저) 저장소 · 쓰지 못함 — 브라우저 저장 공간이 가득 찼거나 사생활 보호(시크릿) 창일 수 있습니다. 지금 바꾼 것은 이 화면을 닫으면 사라집니다.";
  const c = watchDbCode(e), msg = e && typeof e === "object" && e.message ? String(e.message).replace(/\s+/g, " ").slice(0, 70) : "";
  let state, fix;
  if (c === "invalid_argument" || c === "transform_error") { state = "저장을 받아 주지 않음"; fix = "보기 전용으로 공유받은 화면이면 쓸 수 없습니다. 다시 눌러도 같습니다."; }
  else if (c === "resource_exhausted") { state = "너무 자주 저장해 잠시 쉼"; fix = "1분쯤 뒤 다시 해 주세요."; }
  else if (c === "quota_exceeded") { state = "저장 공간이 가득 참" + (msg ? "(" + msg + ")" : ""); fix = "다시 눌러도 같습니다. 쓰지 않는 종목을 빼면 다시 넣을 수 있습니다."; }
  else if (c === "revoked" || c === "not_granted" || c === "capability_disabled" || c === "capability_removed") { state = "이 화면에서 연결이 끊김"; fix = "이 화면을 새로 열면 다시 연결합니다."; }
  else if (c === "unavailable") { state = "잠시 응답 없음"; fix = phase === "read" ? "이 화면을 새로 열면 다시 읽습니다." : "한 번 더 시도했지만 안 됐습니다. 잠시 뒤 다시 해 주세요."; }
  else { state = "잠시 응답 없음(" + (c || "코드 없음") + ")"; fix = "잠시 뒤 다시 해 주세요."; }
  return WATCH_DB_NAME + " · " + state + " — " + fix;
}
// db 표의 말대로 unavailable 은 짧게 쉬었다가 한 번만 다시 쓴다(set · delete 는 같은 값을 두 번 써도 결과가 같다). 다른 코드는 다시 쓰지 않는다.
async function watchDbRetry(job) {
  try { return await job(); }
  catch (e) {
    if (watchDbCode(e) !== "unavailable") throw e;
    await new Promise(r => setTimeout(r, 400 + Math.floor(Math.random() * 600)));
    return await job();
  }
}
async function putDoc(sym, data) {
  if (W.store === "db") { await watchDbRetry(() => W.db.doc("watch/" + sym).set(data)); return; }
  W.docs[sym] = data; localStorage.setItem(LOCAL_KEY, JSON.stringify(W.docs));
}
async function dropDoc(sym) {
  if (W.store === "db") { await watchDbRetry(() => W.db.doc("watch/" + sym).delete()); return; }
  delete W.docs[sym]; localStorage.setItem(LOCAL_KEY, JSON.stringify(W.docs));
}
// 저장을 한 번에 하나씩만 하고, 실패하면 화면에 알린다
async function watchSave(job, okMsg) {
  if (W.busy || !canEdit()) return;
  W.busy = true; W.msg = "";
  try { await job(); W.msg = okMsg || ""; }
  catch (e) { W.msg = "저장하지 못했습니다. " + watchDbWhy(e, W.store); }
  W.busy = false; renderWatch();
}

// ── 동작 ──
function watchAdd(raw) {
  const sym = String(raw || "").trim().toUpperCase(), list = watchItems(order, W.docs);
  if (!sym) { W.msg = "티커를 입력해 주세요. 예: NVDA"; return renderWatch(); }
  if (!SYM_OK.test(sym)) { W.msg = "티커는 영문 대문자와 숫자로 적어 주세요. 예: NVDA, BRK.B"; return renderWatch(); }
  if (list.some(x => x.sym === sym)) { W.msg = sym + " 은(는) 이미 목록에 있습니다."; return renderWatch(); }
  if (list.length >= WATCH_MAX) { W.msg = "관심종목은 " + WATCH_MAX + "개까지 넣을 수 있습니다."; return renderWatch(); }
  const old = W.docs[sym] || {}, pos = list.length ? Math.max(...list.map(x => x.key)) + 1 : 0;
  const doc = { sym, pos, memo: typeof old.memo === "string" ? old.memo : "", addedAt: new Date().toISOString() };
  const ok = books[sym] ? sym + " 을(를) 추가했습니다."
    : W.store === "db" ? sym + " 을(를) 추가했습니다. 시세는 다음 자동 업데이트(최대 1시간) 때 채워집니다."
    : sym + " 을(를) 추가했습니다. 다만 이 기기에만 저장되어 자동 업데이트가 이 종목을 알 수 없습니다.";
  return watchSave(async () => { await putDoc(sym, doc); $("watchAdd").value = ""; }, ok);   // 시장 탐색 탭(explore.js)이 끝나기를 기다릴 수 있게 돌려준다
}
function watchRemove(sym) {
  const old = W.docs[sym] || {};
  W.delSym = null;
  watchSave(async () => {
    if (order.includes(sym)) await putDoc(sym, Object.assign({}, old, { sym, removed: true }));   // 기본 종목은 "뺐다"는 표시를 남긴다
    else await dropDoc(sym);
  }, sym + " 을(를) 목록에서 뺐습니다. 차트 탭의 시세 자료는 그대로 있습니다.");
}
function watchMove(sym, dir) {
  const list = watchItems(order, W.docs), i = list.findIndex(x => x.sym === sym), j = i + dir;
  if (i < 0 || j < 0 || j >= list.length) return;
  [list[i], list[j]] = [list[j], list[i]];
  watchSave(async () => {   // 순서가 바뀐 줄만 새 번호(0,1,2…)로 저장한다
    for (let k = 0; k < list.length; k++) { const x = list[k]; if (x.doc && x.doc.pos === k) continue; await putDoc(x.sym, Object.assign({}, x.doc || {}, { sym: x.sym, pos: k })); }
  });
}
function watchMemoSave() {
  const sym = W.memoSym, text = W.memoDraft.trim().slice(0, MEMO_MAX), old = W.docs[sym] || {};
  if ((old.memo || "") === text) { W.memoSym = null; W.memoDraft = ""; return renderWatch(); }
  watchSave(async () => { await putDoc(sym, Object.assign({}, old, { sym, memo: text })); W.memoSym = null; W.memoDraft = ""; }, text ? "메모를 저장했습니다." : "메모를 지웠습니다.");
}
// 묶음 저장(2026-12-19 19:11): 빈 글자면 group 필드를 뺀다. 다른 필드(pos·memo·addedAt 등)는 그대로
function watchGroupSave(raw) {
  const sym = W.grpSym; if (!sym) return;
  const text = watchGroupClean(raw), old = W.docs[sym] || {};
  const close = () => { W.grpSym = null; W.grpDraft = ""; };
  if (watchGroupClean(old.group) === text) { close(); return renderWatch(); }
  const doc = Object.assign({}, old, { sym }); if (text) doc.group = text; else delete doc.group;
  watchSave(async () => { await putDoc(sym, doc); close(); }, text ? sym + " 을(를) ‘" + text + "’ 묶음에 넣었습니다." : sym + " 을(를) 묶음에서 뺐습니다(종목은 목록에 그대로).");
}

// 분할 표시(2026-12-19 12:50 개발 작업): 관심종목 줄의 미니 차트·등락률이 분할 조정 가격임을 한 칸으로 알린다.
//  app.js 의 splitInfoOf 를 그대로 쓴다. 분할이 없거나 기록이 없으면 빈 값(줄이 지저분해지지 않게 — 자세한 기준은 차트 탭 줄에 있다).
//  돌려주는 값: null 또는 { text, inSpark(미니 차트 30거래일 안에 분할일이 있는지), title(자세한 설명) }
function watchSplitTag(meta, rows, sparkN = 30) {
  if (typeof splitInfoOf !== "function" || !rows || rows.length < 2) return null;
  const si = splitInfoOf(meta, rows);
  if (si.kind !== "split" || !si.splits.length) return null;
  const sparkFrom = rows[Math.max(0, rows.length - sparkN)].d;
  const x = si.splits[si.splits.length - 1], inSpark = si.splits.some(v => v.date > sparkFrom);
  return { inSpark, text: x.date + " " + x.label + (x.ratio >= 1 ? " 분할" : " 병합") + (si.splits.length > 1 ? " 외 " + (si.splits.length - 1) + "건" : "") + (inSpark ? " · 미니 차트 안" : ""), title: si.text };
}

// ── 목록 내보내기 (2026-12-19 13:10 개발 작업, 로드맵 T. 계산만 하는 함수 — 테스트에서 따로 돌린다) ──
//  관심종목(내 순서 전체)을 다른 곳에 붙여 넣을 글로 만든다. 저장소(db·이 기기)에는 아무것도 쓰지 않는다.
//  형식: "csv"(표 프로그램용 — 티커·이름·종류·분류·종가 기준일·종가·전일 대비·메모) · "memo"(메모 있는 종목만, 사람이 읽는 글) · "syms"(티커만 쉼표로)
const WATCH_EXPORTS = [["csv", "표(CSV)"], ["memo", "메모 글"], ["syms", "티커만"]];
// 2027-01-02 05:31 개발 작업: "앱으로 보내기"(휴대폰 공유 창). 공유 창 제목 — "내 관심종목 목록 · 표(CSV) · 12종목" / 메모 글이면 "… · 메모 글 · 메모 3개" / 0개 · 숫자 아님 · 모르는 형식은 그 칸 빠짐
function wxShareTitle(fmt, n, nMemo) {
  const f = WATCH_EXPORTS.find(o => o[0] === fmt), k = x => Number.isFinite(x) && x > 0 ? Math.floor(x) : 0;
  const c = fmt === "memo" ? k(nMemo) : k(n);
  return "내 관심종목 목록" + (f ? " · " + f[1] : "") + (c ? " · " + (fmt === "memo" ? "메모 " + c + "개" : c + "종목") : "");
}
// 공유 결과: err 없으면 "ok" · AbortError(공유 창 닫음) "cancel" · 그 밖(막힌 곳 · 공유 기능 없음) "copy". watchcopy.js wacShareOutcome 과 같은 규칙(그 파일이 없어도 돌게 따로 둠)
function wxShareOutcome(err) {
  if (err == null) return "ok";
  const n = typeof err === "string" ? err : err && err.name;
  return n === "AbortError" ? "cancel" : "copy";
}
// CSV 한 칸: 쉼표·따옴표·줄바꿈이 있으면 따옴표로 감싸고, =·+·−·@ 로 시작하는 글(표 프로그램이 수식으로 읽음)은 앞에 ' 를 붙인다. 숫자는 그대로
function watchCsvCell(v) {
  if (v == null) return "";
  if (typeof v === "number") return Number.isFinite(v) ? String(v) : "";
  let t = String(v).replace(/\r\n?/g, "\n");
  if (/^[=+\-@\t]/.test(t)) t = "'" + t;
  return /[",\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t;
}
// list = watchItems 결과(내 순서). infoOf(sym) → { name, type, sector, date, close, pct, memo, group } (모르는 값은 null). group 칸은 2026-12-19 19:11 에 맨 끝에 더함
function watchExportText(list, fmt, infoOf) {
  const rows = (list || []).map(x => Object.assign({ sym: x.sym }, infoOf(x.sym) || {}));
  if (fmt === "syms") return rows.map(r => r.sym).join(", ");
  if (fmt === "memo") {
    const m = rows.filter(r => typeof r.memo === "string" && r.memo.trim());
    return m.map(r => r.sym + (r.name ? " (" + r.name + ")" : "") + "\n" + r.memo.trim()).join("\n\n");
  }
  const head = ["ticker", "name", "type", "sector", "close_date", "close", "change_pct_1d", "memo", "group"];
  const r2 = v => typeof v === "number" && Number.isFinite(v) ? Math.round(v * 100) / 100 : null;
  // ETF 종류 칸(2026-12-27 00:50 개발 작업): 나눈 ETF 가 하나라도 있을 때만 맨 끝에 etf_kind_by_fund_name 칸(앞 칸 순서 그대로 — 예전 표·가져오기와 맞음). 주식·못 나눔은 빈칸
  const kindOn = rows.some(r => typeof r.kind === "string" && r.kind);
  if (kindOn) head.push("etf_kind_by_fund_name");
  // 총보수 칸(2026-12-27 04:10 개발 작업): 확인된 총보수가 있는 ETF 가 하나라도 있을 때만 맨 끝에 expense_ratio_pct 칸(%, 미수집·주식은 빈칸 — 0 으로 쓰지 않음)
  const feeOn = rows.some(r => watchFeeCsvVal(r.fee) != null);
  if (feeOn) head.push("expense_ratio_pct");
  return [head.join(",")].concat(rows.map(r => { const a = [r.sym, r.name, r.type, r.sector, r.date, r2(r.close), r2(r.pct), r.memo, r.group || null]; if (kindOn) a.push(r.kind || null); if (feeOn) a.push(watchFeeCsvVal(r.fee)); return a.map(watchCsvCell).join(","); })).join("\n");
}
// 총보수 칸 값: 0 이상 숫자만, 소수 둘째 자리까지(0.18 → 0.18, 1.5 → 1.5). 그 밖에는 null(빈칸)
function watchFeeCsvVal(v) { return typeof v === "number" && isFinite(v) && v >= 0 ? Math.round(v * 100) / 100 : null; }
// 목록 내보내기 표(CSV)의 총보수 안내 한 줄(2026-12-27 04:10 개발 작업). rows = [{sym, type, fee}] (type "ETF"/"주식", fee 는 % 숫자 또는 null), state = EKF.state.
//  ETF 가 없으면 "". 읽는 중·읽기 실패는 그렇다고만 적는다(빈칸을 0 으로 쓰지 않음).
function watchFeeNote(rows, state) {
  const etf = (rows || []).filter(r => r && r.type === "ETF");
  if (!etf.length) return "";
  if (state === "failed") return "총보수 파일을 읽지 못해 expense_ratio_pct 칸이 빠졌습니다.";
  if (state !== "ok") return "총보수 파일을 읽는 중이라 expense_ratio_pct 칸이 아직 빠졌습니다(다 읽으면 글이 다시 채워짐).";
  const k = etf.filter(r => watchFeeCsvVal(r.fee) != null);
  if (!k.length) return "ETF " + etf.length + "개 모두 총보수 미수집이라 expense_ratio_pct 칸을 넣지 않았습니다.";
  return "맨 끝 expense_ratio_pct 칸 = 총보수(1년, %) — " + k.map(r => r.sym + " " + watchFeeCsvVal(r.fee)).join(" · ") + " (ETF " + etf.length + "개 가운데 " + k.length + "개 확인" + (k.length < etf.length ? " · 빈칸 " + (etf.length - k.length) + "개는 미수집" : "") + "). 출처 Bigdata.com ETF 요약(원자료 FMP) · 운용사 공식 공시와 대조 전 · 기준일 출처에 없음 · 총보수는 등락률(change_pct_1d)에 이미 들어 있음(따로 빼지 않음).";
}
// 목록 내보내기 표(CSV)의 ETF 종류 안내 한 줄(2026-12-27 00:50 개발 작업). rows = [{sym, kind}] (kind 는 watchEtfKind 글). 나눈 ETF 가 없으면 ""
function watchKindNote(rows) {
  const k = (rows || []).filter(r => r && typeof r.kind === "string" && r.kind);
  if (!k.length) return "";
  const lev = k.some(r => /^레버리지/.test(r.kind));
  return "etf_kind_by_fund_name 칸 = ETF 종류(" + k.map(r => r.sym).join(" · ") + " — 펀드 이름의 낱말로 나눔 · 운용사 공식 분류 아님)." + (lev ? " 레버리지 · 인버스 ETF 는 며칠 넘게 들고 있으면 수익률이 '기초 지수 등락 × 배수'와 달라질 수 있음." : "");
}

// ── 목록 가져오기 (2026-12-19 18:50 개발 작업, 로드맵 T "내보낸 목록 다시 가져오기". 계산만 하는 함수 — 테스트에서 따로 돌린다) ──
//  붙여 넣은 글에서 티커를 찾아 "새로 넣을 것 / 이미 있음 / 티커 모양 아님 / 자리 부족"으로 나눈다. 저장소에는 아무것도 쓰지 않는다.
//  알아보는 형식: "csv"(목록 내보내기의 표 — 머리줄에 ticker 칸, memo 칸이 있으면 메모도) · "memo"(목록 내보내기의 메모 글 — 빈 줄로 나뉜 묶음의 첫 줄이 "티커 (이름)") · "syms"(티커를 쉼표·띄어쓰기·줄바꿈으로 나눈 글)
//  지금 목록에 있는 종목·메모는 바꾸지 않고, 빼는 일도 하지 않는다.
const WATCH_IMPORT_TEXT_MAX = 20000;
// CSV 글을 줄·칸으로 나눈다(따옴표 안의 쉼표·줄바꿈·"" 처리)
function watchCsvRows(text) {
  const rows = []; let row = [], cell = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
    else if (c === '"' && cell === "") q = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n") { row.push(cell); rows.push(row); row = []; cell = ""; }
    else if (c !== "\r") cell += c;
  }
  if (cell !== "" || row.length) { row.push(cell); rows.push(row); }
  return rows;
}
// haveSyms: 지금 목록의 티커들, room: 더 넣을 수 있는 자리 수. 돌려주는 값: { fmt, items:[{sym, memo, group}], have:[], bad:[], repeat, over:[], memoSkip }
//  표(CSV)에 group(또는 묶음) 칸이 있으면 새로 넣는 종목에 그 묶음도 함께 넣는다(이미 있는 종목의 묶음은 바꾸지 않음)
function watchImportParse(text, haveSyms, room) {
  const t = String(text || "").slice(0, WATCH_IMPORT_TEXT_MAX).replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  const out = { fmt: "", items: [], have: [], bad: [], repeat: 0, over: [], memoSkip: 0 };
  if (!t.trim()) return out;
  const raw = [];   // { tok(원래 글자), memo }
  const lines = t.split("\n"), first = lines.find(l => l.trim()) || "";
  const head = first.indexOf(",") >= 0 ? watchCsvRows(first)[0].map(h => h.trim().replace(/^\uFEFF/, "").toLowerCase()) : [];
  const ti = head.findIndex(h => h === "ticker" || h === "symbol" || h === "티커"), mi = head.findIndex(h => h === "memo" || h === "메모"), gi = head.findIndex(h => h === "group" || h === "묶음");
  const blocks = t.split(/\n\s*\n/).map(b => b.split("\n").filter(l => l.trim())).filter(b => b.length);
  const HEAD_RE = /^\s*\$?([A-Za-z][A-Za-z0-9.\-]{0,9})(\s+\(.*\))?\s*$/;
  if (ti >= 0) {
    out.fmt = "csv";
    watchCsvRows(t).slice(1).forEach(r => { const tok = String(r[ti] == null ? "" : r[ti]).trim(); if (tok) raw.push({ tok, memo: mi >= 0 && r[mi] != null ? String(r[mi]) : "", group: gi >= 0 && r[gi] != null ? String(r[gi]) : "" }); });
  } else if (blocks.length && blocks.every(b => HEAD_RE.test(b[0])) && blocks.some(b => b.length > 1 && (/\(.*\)\s*$/.test(b[0]) || b.slice(1).some(l => !HEAD_RE.test(l))))) {   // 줄마다 티커만 있는 목록은 메모 글로 보지 않는다
    out.fmt = "memo";
    blocks.forEach(b => raw.push({ tok: HEAD_RE.exec(b[0])[1], memo: b.slice(1).join("\n") }));
  } else {
    out.fmt = "syms";
    t.split(/[\s,;|·]+/).forEach(w => { const tok = w.replace(/^["'(\[{<]+|["')\]}>.:!?]+$/g, ""); if (tok) raw.push({ tok, memo: "" }); });
  }
  const have = new Set(haveSyms || []), seen = new Set(), bad = new Set(), left = Math.max(0, room == null ? Infinity : room);
  const unFormula = m => /^'[=+\-@\t]/.test(m) ? m.slice(1) : m;   // 내보내기가 수식 막으려 붙인 ' 를 뗀다
  raw.forEach(r => {
    const sym = r.tok.replace(/^\$/, "").toUpperCase(), memo = unFormula(String(r.memo || "").replace(/\r/g, "")).trim().slice(0, MEMO_MAX);
    if (!SYM_OK.test(sym)) { const b = r.tok.slice(0, 20); if (!bad.has(b)) { bad.add(b); out.bad.push(b); } return; }
    if (seen.has(sym)) { out.repeat++; return; }
    seen.add(sym);
    if (have.has(sym)) { out.have.push(sym); if (memo) out.memoSkip++; return; }
    if (out.items.length >= left) { out.over.push(sym); return; }
    out.items.push({ sym, memo, group: watchGroupClean(unFormula(String(r.group || "")).trim()) });
  });
  return out;
}
// 미리 보기 줄들. hasQuote(sym) → 시세 파일이 있는지. max = 관심종목 최대 개수
function watchImportSummary(P, hasQuote, max) {
  const L = [], cut = (a, n) => a.slice(0, n).join(", ") + (a.length > n ? " 외 " + (a.length - n) + "개" : "");
  if (!P || !P.fmt) return ["붙여 넣으면 여기에 무엇을 넣을지 먼저 보여 줍니다."];
  L.push("알아본 형식: " + (P.fmt === "csv" ? "표(CSV)" : P.fmt === "memo" ? "메모 글" : "티커 목록"));
  if (P.items.length) {
    const nm = P.items.filter(x => x.memo).length, noq = P.items.filter(x => !hasQuote(x.sym)).map(x => x.sym);
    const ng = P.items.filter(x => x.group).length;
    L.push("새로 넣을 " + P.items.length + "개: " + cut(P.items.map(x => x.sym), 20) + (nm || ng ? " (" + [nm ? "메모 " + nm + "개" : "", ng ? "묶음 " + ng + "개" : ""].filter(Boolean).join(" · ") + " 함께)" : ""));
    if (noq.length) L.push("이 중 시세 파일이 없는 " + noq.length + "개(" + cut(noq, 8) + ")는 차트가 바로 안 보이고 다음 자동 업데이트 때 채웁니다(못 찾으면 그렇게 표시).");
  } else L.push("새로 넣을 종목이 없습니다.");
  if (P.have.length) L.push("이미 있어서 건너뜀 " + P.have.length + "개: " + cut(P.have, 12) + (P.memoSkip ? " — 이 종목들의 메모 " + P.memoSkip + "개는 지금 메모를 덮어쓰지 않으려고 넣지 않음" : ""));
  if (P.repeat) L.push("글 안에서 두 번 이상 나온 " + P.repeat + "개는 한 번만 셈");
  if (P.bad.length) L.push("티커 모양이 아니라 건너뜀 " + P.bad.length + "개: " + cut(P.bad, 8));
  if (P.over.length) L.push("자리가 모자라 못 넣음 " + P.over.length + "개: " + cut(P.over, 12) + " (관심종목은 " + max + "개까지)");
  return L;
}

// ── 그리기 ──
function storeLine() {
  if (W.store === null) return ["저장소 연결 중…", ""];
  if (W.store === "local") return ["이 기기에만 저장됨", "warn"];
  if (W.failed) return ["저장소에 연결하지 못했습니다 · 지금은 보기만 됩니다", "warn"];
  if (!W.loaded) return [W.slow ? "저장된 목록을 아직 읽지 못했습니다 · 계속 시도 중" : "저장된 목록 읽는 중…", W.slow ? "warn" : ""];
  return ["내 계정에 저장됨", "ok"];
}
// ETF 종류 글(2026-12-26 20:50 개발 작업): 시장 탐색과 같은 나눔(explore.js etfCat — 펀드 이름 낱말 기준, 운용사 공식 분류 아님).
// 시장 탐색 목록(universe.json)에 있으면 그 이름, 없으면(SOXL · RAM 등) 저장된 시세 묶음의 이름(data/index.json)으로 나눈다. 주식 · 나눌 수 없으면 ""
function watchEtfKind(sym, b) {
  if (!b || b.type !== "etf" || typeof etfCat !== "function") return "";
  let x = null;
  try { x = typeof X !== "undefined" && X.data && Array.isArray(X.data.items) ? X.data.items.find(v => v.sym === sym && v.type === "etf") : null; } catch (e) { x = null; }
  const c = etfCat(x || { type: "etf", name: b.name || "" });
  if (!c || c.id === "none") return "";
  return c.label + (c.detail ? " · " + c.detail : "");
}
// ── ETF 줄 총보수 (2026-12-27 03:50 개발 작업, 03:31 메모의 다음 후보 "관심종목 목록 ETF 줄에 총보수") ──
// 값은 explore.js xFeeOf(= etfkind.js EKF — data/etf_fees.json + data/etf/<티커>.json 의 expense_ratio, 확인된 출처만)를 그대로 쓴다. 새 수집 없음.
// 확인된 값이 있는 ETF 줄에만 한 칸을 붙인다(값이 없으면 아무것도 붙이지 않음 — 지어내지 않음). 1만 달러당 1년 비용 = 10000 × 총보수% ÷ 100.
const W_FEE = { wait: false, done: false };
function watchFeeText(f) {   // f = {er, cost} | null → "0.18% · 1만 달러당 1년 약 18달러" | ""
  if (!f || typeof f.er !== "number" || !isFinite(f.er) || f.er < 0) return "";
  const cost = typeof f.cost === "number" && isFinite(f.cost) ? f.cost : Math.round(f.er * 10000) / 100;
  const c = cost >= 10 || Number.isInteger(cost) ? String(Math.round(cost)) : cost.toFixed(1);
  return (Math.round(f.er * 100) / 100).toFixed(2) + "% · 1만 달러당 1년 약 " + c + "달러";
}
function watchFeeTag(sym, b, m) {   // m 을 주면 그것으로(시험용)
  if (!b || b.type !== "etf" || typeof xFeeOf !== "function") return "";
  let t = ""; try { t = watchFeeText(xFeeOf(sym, m)); } catch (e) { t = ""; }
  return t ? `<span class="wsec wfee" title="출처: Bigdata.com ETF 요약(원자료 FMP) · 운용사 공식 공시와 대조 전 · 기준일 출처에 없음 · 총보수는 등락률에 이미 들어 있음(따로 빼지 않음)">총보수 <b>${esc(t)}</b></span>` : "";
}
// 목록에 ETF 가 보일 때 총보수 파일을 한 번만 읽게 하고, 다 읽으면 목록을 한 번 다시 그린다.
function watchFeeEnsure(syms) {
  if (W_FEE.wait || W_FEE.done || typeof EKF === "undefined" || typeof ekfLoad !== "function") return;
  if (!(syms || []).some(s => books[s] && books[s].type === "etf")) return;
  if (EKF.state === "ok" || EKF.state === "failed") { W_FEE.done = true; return; }
  W_FEE.wait = true;
  (async () => {
    try { if (EKF.state === "idle") await ekfLoad(); let n = 0; while (EKF.state === "loading" && n++ < 100) await new Promise(r => setTimeout(r, 200)); } catch (e) { /* 총보수 칸만 빠짐 */ }
    W_FEE.wait = false; W_FEE.done = true; if (EKF.state === "ok" && currentTab === "watch") renderWatch();
  })();
}
function watchRow(x, lastDay, first, last) {
  const s = x.sym, b = books[s], memo = x.doc && typeof x.doc.memo === "string" ? x.doc.memo : "", grp = watchGroupOf(x);
  let head;
  if (b) {
    const rows = b.rows, a = rows[rows.length - 1], prev = rows[rows.length - 2], pct = (a.c / prev.c - 1) * 100;
    const r = b.rsi[rows.length - 1], m20 = b.ma20[rows.length - 1];
    const zone = r == null ? "" : r >= 70 ? " 과매수" : r <= 30 ? " 과매도" : " 중립";
    const sec = typeof sectorText === "function" ? sectorText(s, true) : "";   // 시장 탐색 목록(universe.json)에 분류가 있는 종목만
    const kind = watchEtfKind(s, b);   // ETF 만: "레버리지 · 인버스 · 하루 움직임의 배수"
    const lag = typeof lagOf === "function" ? lagOf(s) : 0;   // 최신 확정 거래일보다 늦은 거래일 수(status.js)
    const sp = watchSplitTag(typeof indexInfo !== "undefined" && indexInfo && indexInfo.tickers ? indexInfo.tickers.find(t => t.sym === s) : null, rows);
    const spTag = sp ? `<span class="wsplit" title="${esc(sp.title)}"><i>분할 반영됨</i>${esc(sp.text)}</span>` : "";   // 가격·미니 차트가 분할 조정 값임을 알림
    const grpTag = grp ? `<span class="wgrp">묶음 <b>${esc(grp)}</b></span>` : "";
    const stale = lag > 0 ? `<span class="stale">${day(a.d)} 기준 · ${lag}거래일 늦음</span>` : a.d < lastDay ? `<span class="stale">${day(a.d)} 기준</span>` : "";
    head = `<button type="button" class="wrow" data-open="${s}" aria-label="${s} 차트 열기">
      <span class="wname"><b>${s}</b>${b.type === "etf" ? "<em>ETF</em>" : ""}<small>${esc(b.name)}</small></span>
      <span class="wspark">${sparkline(rows.slice(-30).map(v => v.c))}</span>
      <span class="wprice num"><b>${money(a.c)}</b><span class="${pct < 0 ? "down" : "up"}">${signed(pct)}</span></span>
      <span class="wmeta num">${watchPerTag(rows, watchSortPer(W.sort))}${watchYtdTag(rows, watchSortIsYtd(W.sort))}${watchDdTag(rows, watchSortIsDd(W.sort))}${watchVolTag(rows, watchSortIsVol(W.sort))}${watchBetaTag(s, watchSortIsBeta(W.sort))}${watchRvTag(rows, watchSortIsRv(W.sort))}${watchRsiTag(rows, watchSortIsRsi(W.sort))}${watchMa200Tag(rows, watchSortIsMa200(W.sort))}<span>거래량 <b>${vol(a.v)}</b></span><span>RSI <b>${r == null ? "–" : Math.round(r) + zone}</b></span><span>20일선 <b>${m20 ? (a.c >= m20 ? "위" : "아래") : "–"}</b></span>${stale}${spTag}${grpTag}${sec ? `<span class="wsec">분류 <b>${esc(sec)}</b></span>` : ""}${kind ? `<span class="wsec wkind" title="펀드 이름에 든 낱말로 나눈 것 — 운용사 공식 분류가 아닙니다">종류 <b>${esc(kind)}</b> (이름 기준)</span>` : ""}${watchFeeTag(s, b)}</span>
    </button>`;
  } else {
    const miss = x.doc && x.doc.quote === "notfound";
    const why = miss ? "시세를 찾지 못함 — 티커가 맞는지 확인해 주세요."
      : W.store === "db" ? "시세 준비 중 — 다음 자동 업데이트(최대 1시간) 때 채워집니다."
      : "시세 없음 — 이 기기에만 저장되어 자동 업데이트가 이 종목을 알 수 없습니다.";
    head = `<div class="wrow wpend"><span class="wname"><b>${s}</b><small>${why}</small>${grp ? `<small class="wgrp">묶음 <b>${esc(grp)}</b></small>` : ""}</span></div>`;
  }
  let body = "";
  if (W.grpSym === s) {   // 묶음 고르기: 이미 있는 묶음 버튼 + 새 이름 칸
    const names = watchGroupsOf(watchItems(order, W.docs)).groups.map(g => g.name);
    const chips = names.map(n => `<button type="button" class="tog" data-act="grp-pick" data-g="${esc(n)}" aria-pressed="${n === watchGroupClean(W.grpDraft)}">${esc(n)}</button>`).join("");
    body = `<div class="wedit"><label for="watchGrp">${s} 묶음 (${WATCH_GROUP_MAX}자까지 · 비우고 저장하면 묶음에서 뺌)</label>${chips ? `<div class="wgpick">${chips}</div>` : ""}<input id="watchGrp" type="text" maxlength="${WATCH_GROUP_MAX}" placeholder="예: 반도체, 장기 보유" value="${esc(W.grpDraft)}" autocomplete="off" enterkeyhint="done">
      <div class="wacts"><button type="button" class="wbtn on" data-act="grp-save">저장</button>${grp ? `<button type="button" class="wbtn" data-act="grp-clear">묶음에서 빼기</button>` : ""}<button type="button" class="wbtn" data-act="grp-cancel">취소</button></div></div>`;
  } else if (W.memoSym === s) {
    body = `<div class="wedit"><label for="watchMemo">${s} 메모</label><textarea id="watchMemo" rows="3" maxlength="${MEMO_MAX}" placeholder="이 종목에 대해 적어 둘 내용">${esc(W.memoDraft)}</textarea>
      <div class="wacts"><button type="button" class="wbtn on" data-act="memo-save">저장</button><button type="button" class="wbtn" data-act="memo-cancel">취소</button></div></div>`;
  } else {
    if (memo) body += `<p class="wmemo">${esc(memo)}</p>`;
    if (W.edit) {
      const off = canEdit() && !W.busy ? "" : " disabled";
      body += W.delSym === s
        ? `<div class="wacts"><span class="wask">${s} 을(를) 목록에서 뺄까요?</span><button type="button" class="wbtn danger" data-act="del-yes" data-sym="${s}"${off}>빼기</button><button type="button" class="wbtn" data-act="del-no">취소</button></div>`
        : `<div class="wacts"><button type="button" class="wbtn" data-act="up" data-sym="${s}" aria-label="${s} 위로"${first ? " disabled" : off}>▲ 위로</button><button type="button" class="wbtn" data-act="down" data-sym="${s}" aria-label="${s} 아래로"${last ? " disabled" : off}>▼ 아래로</button><button type="button" class="wbtn" data-act="memo" data-sym="${s}"${off}>메모</button><button type="button" class="wbtn" data-act="grp" data-sym="${s}"${off}>묶음</button><button type="button" class="wbtn danger" data-act="del" data-sym="${s}"${off}>빼기</button></div>`;
    }
  }
  return `<li class="witem">${head}<div class="wlive" data-wq="${s}" hidden></div>${body}</li>`;   // wlive 칸은 watchlive.js 가 받은 가격으로 채운다
}
// 차트 탭: 지금 보는 종목에 적어 둔 메모를 차트 아래에 보여 준다 (고치기는 관심종목 탭에서)
function paintChartMemo() {
  const box = $("chartMemo"); if (!box) return;
  const d = state.sym && W.docs[state.sym], memo = d && !d.removed && typeof d.memo === "string" ? d.memo.trim() : "";
  box.hidden = !memo;
  box.innerHTML = memo ? `<b>${esc(state.sym)} 메모</b><span>${esc(memo)}</span><button type="button" class="wbtn" id="chartMemoEdit">관심종목 탭에서 고치기</button>` : "";
}
// 찾기에서 살펴보는 글자: 티커 · 회사 이름 · 분류(섹터·산업) · 메모
function watchFindText(x) {
  const b = books[x.sym]; let sec = "";
  try { if (typeof sectorText === "function") sec = sectorText(x.sym, true) || ""; } catch (e) { sec = ""; }
  return x.sym + " " + (b && b.name ? b.name : "") + " " + (b && b.type === "etf" ? "ETF " + watchEtfKind(x.sym, b) + " " : "") + sec + " " + (x.doc && typeof x.doc.memo === "string" ? x.doc.memo : "") + " " + watchGroupOf(x);
}
// 찾기 칸과 정렬 상자: 목록 바로 위에 한 번만 만든다(index.html 은 그대로). 고른 정렬은 이 기기에 기억한다
function watchToolsInit() {
  const ul = $("watchList"); if (!ul || $("watchFind")) return;
  const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const find = mk("div", "xfind"), lab = mk("label", "", "관심종목 안에서 찾기 (티커·회사명·분류·메모·묶음)"); lab.htmlFor = "watchFind";
  const inp = mk("input"); inp.id = "watchFind"; inp.type = "search"; inp.maxLength = 30; inp.placeholder = "예: MU, micron, 반도체"; inp.spellcheck = false; inp.autocomplete = "off"; inp.setAttribute("enterkeyhint", "search");
  find.appendChild(lab); find.appendChild(inp);
  const bar = mk("div", "xsort"), note = mk("span"); note.id = "watchViewNote"; note.setAttribute("role", "status");
  const sl = mk("label", "", "정렬 "); sl.htmlFor = "watchSortSel"; const sel = mk("select"); sel.id = "watchSortSel";
  watchSortGroups(WATCH_SORTS, WATCH_SORT_GROUPS).forEach(g => {
    const og = document.createElement("optgroup"); og.label = g[0];
    g[1].forEach(o => { const op = mk("option", "", o[1]); op.value = o[0]; og.appendChild(op); });
    sel.appendChild(og);
  });
  sl.appendChild(sel); bar.appendChild(note); bar.appendChild(sl);
  ul.parentNode.insertBefore(find, ul); ul.parentNode.insertBefore(bar, ul);
  try { const saved = localStorage.getItem("watch-sort"); if (WATCH_SORTS.some(o => o[0] === saved)) W.sort = saved; } catch (e) {}
  sel.value = W.sort;
  sel.addEventListener("change", () => { W.sort = WATCH_SORTS.some(o => o[0] === sel.value) ? sel.value : "manual"; try { localStorage.setItem("watch-sort", W.sort); } catch (e) {} renderWatch(); });
  let t = 0; inp.addEventListener("input", () => { clearTimeout(t); t = setTimeout(() => { W.q = inp.value.trim().slice(0, 30); renderWatch(); }, 150); });
}
function paintWatchTools(total, shown, plain, now, pl, rng, mv) {
  const note = $("watchViewNote"), sel = $("watchSortSel"); if (!note || !sel) return;
  if (sel.value !== W.sort) sel.value = W.sort;
  const parts = [];
  const g = W.grpView || "", gName = g === WATCH_GROUP_NONE ? "묶음 없음" : g;
  parts.push(W.q || g ? (g ? "묶음 ‘" + gName + "’" + (W.q ? " · " : "") : "") + (W.q ? "“" + W.q + "” 찾기" : "") + ": " + total + "개 중 " + shown + "개" : total + "개 모두 보임");
  if (W.sort === "pct-desc" || W.sort === "pct-asc") parts.push("등락률 = 저장된 종가의 전일 대비(지금 가격 아님 · 기준일은 줄마다)");
  if (watchSortIsNow(W.sort)) {
    if (!now || !now.n) parts.push("지금 가격을 아직 받지 못해 내 순서 그대로입니다(받으면 자동으로 줄 세움)");
    else if (typeof wnOld === "function" && wnOld(now.at, Date.now())) {   // 주말 · 휴장: 모든 값이 6시간 넘게 지났다
      parts.push("지금은 거래가 없어 마지막 체결가의 등락률로 줄 세움 · 가장 최근 값 " + wnDay(now.at) + " 한국시간(" + wnAgo(now.at, Date.now()) + ")");
      if (now.miss) parts.push("값이 안 온 " + now.miss + "개는 맨 뒤");
      if (now.mixed) parts.push("기준이 섞임(전일 종가 대비·정규장 종가 대비 — 줄마다 표시)");
    } else { const k = new Date(now.at + 9 * 3600000), p = v => String(v).padStart(2, "0");
      parts.push("지금 등락률 = 파란 줄의 등락률 · 가장 늦은 값 " + p(k.getUTCHours()) + ":" + p(k.getUTCMinutes()) + " 한국시간" + (now.delayed ? " · 15분 늦은 체결가 " + now.delayed + "개" : "") + (now.old ? " · 6시간 넘게 거래 없는 마지막 체결가 " + now.old + "개" : "") + " · 1분마다 다시 줄 세움");
      if (now.miss) parts.push("값이 안 온 " + now.miss + "개는 맨 뒤");
      if (now.mixed) parts.push("기준이 섞임(전일 종가 대비·정규장 종가 대비 — 줄마다 표시)"); }
  }
  if (watchSortIsPl(W.sort)) {
    if (!pl || !pl.n) parts.push("내 가격선을 적어 둔 종목이 없어 내 순서 그대로입니다(차트 탭 '내 가격선'에서 적으면 가까운 순으로 줄 세움)");
    else { parts.push("가까운 순 = 기준가(지금 가격, 없으면 마지막 종가)에서 가장 가까운 내 가격선까지 거리(위·아래 상관없이)가 작은 순 · 3초마다 다시 줄 세움");
      if (pl.miss) parts.push("선이 없는 " + pl.miss + "개는 맨 뒤(내 순서)"); }
  }
  if (watchSortIsRng(W.sort)) {
    if (!rng || !rng.n) parts.push("1년 범위 위치를 아직 계산하지 못해 내 순서 그대로입니다(저장 일봉을 읽으면 자동으로 줄 세움)");
    else { parts.push("범위 위치 = 기준가(지금 가격, 없으면 마지막 종가)가 1년 최저가(0%)~최고가(100%) 사이 어디쯤인지 · " + (W.sort === "rng-asc" ? "최저가 쪽" : "최고가 쪽") + "에 가까운 종목이 위 · 3초마다 다시 줄 세움");
      const by = [["지금 가격", rng.live], ["마지막 체결가(6시간 넘게 거래 없음)", rng.old], ["마지막 종가", rng.n - rng.live - rng.old]].filter(x => x[1] > 0);
      if (rng.live || rng.old) parts.push(by.map(x => x[0] + " 기준 " + x[1] + "개").join(" · "));
      if (rng.out) parts.push("범위 밖 " + rng.out + "개(0% 미만·100% 초과로 셈)");
      if (rng.short) parts.push("저장 일봉이 1년이 안 되는 " + rng.short + "개는 저장 기간 범위로 셈");
      if (rng.miss) parts.push("계산 못 한 " + rng.miss + "개는 맨 뒤");
      parts.push("순위·점수·예측 아님"); }
  }
  if (watchSortIsMv(W.sort)) {
    if (!mv || !mv.n) parts.push("평소의 몇 배인지 아직 계산하지 못해 내 순서 그대로입니다(저장 일봉을 읽으면 자동으로 줄 세움)");
    else { parts.push("평소의 N배 = 이번 등락률 크기(오름·내림 구분 없음) ÷ 그 종목 최근 1년 하루 등락률 크기의 가운데 값 · " + (W.sort === "mv-desc" ? "크게 움직인" : "조용한") + " 종목이 위 · 3초마다 다시 줄 세움");
      parts.push(mv.bar ? (mv.live ? "지금 가격으로 센 " + mv.live + "개 · " : "") + "마지막 거래일(" + (+mv.barDay.slice(5, 7)) + "/" + (+mv.barDay.slice(8, 10)) + ") 하루로 센 " + mv.bar + "개" + (mv.n > mv.live + mv.bar ? " · 나머지는 저장된 마지막 거래일" : "") : !mv.live ? "지금 가격이 없어 저장된 마지막 거래일로 셈" : mv.live < mv.n ? "지금 가격으로 센 " + mv.live + "개 · 나머지는 저장된 마지막 거래일" : "모두 지금 가격으로 셈");
      if (mv.ext) parts.push("시간외 몫만으로 센 " + mv.ext + "개는 작게 나올 수 있음");
      if (mv.miss) parts.push("계산 못 한 " + mv.miss + "개는 맨 뒤");
      parts.push("점수·예측 아님"); }
  }
  { const n = watchSortPer(W.sort); if (n) {   // 5 · 21 · 63 · 252거래일 등락률 정렬(2026-12-28 23:15, 63 · 252 는 2026-12-31)
    const info = watchPerInfo(W.viewSyms, s => (books[s] ? watchPeriodObj(books[s].rows, n) : null)), md = d => (+d.slice(5, 7)) + "/" + (+d.slice(8, 10));
    if (!info.n) parts.push("저장 일봉을 아직 읽지 못했거나 " + (n + 1) + "거래일보다 짧아 내 순서 그대로입니다");
    else { parts.push(watchPerLab(n) + " 등락률 = 저장된 마지막 종가 ÷ " + n + "거래일 전 종가 − 1(지금 가격 아님 · 배당 미반영) · 마지막 종가 " + md(info.to) + (info.mixed ? "(종목마다 다를 수 있음)" : ""));
      if (info.miss) parts.push("저장 일봉이 모자란 " + info.miss + "개는 맨 뒤");
      parts.push("순위·점수·예측 아님"); } } }
  if (watchSortIsYtd(W.sort)) {   // 올해 들어 등락률 정렬(2026-12-31 08:50)
    const info = watchYtdInfo(W.viewSyms, s => (books[s] ? watchYtdObj(books[s].rows) : null)), md = d => (+d.slice(5, 7)) + "/" + (+d.slice(8, 10));
    if (!info.n) parts.push("저장 일봉을 아직 읽지 못했거나 너무 짧아 내 순서 그대로입니다");
    else { parts.push("올해 들어 등락률 = 저장된 마지막 종가 ÷ 지난해 마지막 거래일 종가 − 1(지금 가격 아님 · 배당 미반영 · 차트 탭 ‘올해 들어’와 같은 셈) · 마지막 종가 " + md(info.to));
      if (info.years > 1) parts.push("종목마다 마지막 일봉의 해가 달라 ‘올해’가 서로 다름");
      if (info.part) parts.push("지난해 종가가 없어 기록 시작부터 잰 " + info.part + "개");
      if (info.miss) parts.push("계산 못 한 " + info.miss + "개는 맨 뒤");
      parts.push("순위·점수·예측 아님"); } }
  if (watchSortIsDd(W.sort)) {   // 기록 고점 대비 정렬(2026-12-31 09:10)
    const info = watchDdInfo(W.viewSyms, s => (books[s] ? watchDdObj(books[s].rows) : null)), md = d => (+d.slice(5, 7)) + "/" + (+d.slice(8, 10)), ymd = d => d.slice(2).replace(/-/g, "/");
    if (!info.n) parts.push("저장 일봉을 아직 읽지 못했거나 너무 짧아 내 순서 그대로입니다");
    else { parts.push("고점 대비 = 저장된 마지막 종가 ÷ 저장된 기록 안 가장 높은 종가 − 1(지금 가격 아님 · 배당 미반영 · 차트 탭 ‘고점에서 떨어진 뒤’의 지금 고점 대비와 같은 셈) · 마지막 종가 " + md(info.to));
      parts.push("고점은 저장된 기록 안에서만 앎(가장 짧은 기록은 " + ymd(info.from) + "부터) — 그 전에 더 높았을 수 있음");
      if (info.atPeak) parts.push("마지막 날이 고점인 " + info.atPeak + "개");
      if (info.miss) parts.push("계산 못 한 " + info.miss + "개는 맨 뒤");
      parts.push("순위·점수·예측 아님"); } }
  if (watchSortIsVol(W.sort)) {   // 거래량 평소 대비 정렬(2026-12-31 09:31)
    const info = watchVolInfo(W.viewSyms, s => (books[s] ? watchVolObj(books[s].rows) : null)), md = d => (+d.slice(5, 7)) + "/" + (+d.slice(8, 10));
    if (!info.n) parts.push("저장 일봉을 아직 읽지 못했거나 21거래일보다 짧아 내 순서 그대로입니다");
    else { parts.push("평소의 N배 = 저장된 마지막 거래일 거래량 ÷ 그 앞 20거래일 평균 거래량(그날은 뺌 · 지금 장중 거래량 아님 · 차트 탭 ‘20일 평균 거래량’ 선과 같은 셈) · 마지막 거래일 " + md(info.to) + (info.mixed ? "(종목마다 다를 수 있음)" : ""));
      if (info.spike) parts.push("2배 이상(차트 탭 노란 점과 같은 날)인 " + info.spike + "개");
      if (info.miss) parts.push("계산 못 한 " + info.miss + "개는 맨 뒤");
      parts.push("순위·점수·예측 아님"); } }
  if (watchSortIsBeta(W.sort)) {   // QQQ 대비 베타 정렬(2026-12-31 10:10)
    const info = watchBetaInfo(W.viewSyms, s => (s === WATCH_BETA_REF ? null : watchBetaOf(s))), md = d => (+d.slice(5, 7)) + "/" + (+d.slice(8, 10));
    const hasRef = W.viewSyms.indexOf(WATCH_BETA_REF) >= 0, nRef = hasRef ? 1 : 0;
    if (!books[WATCH_BETA_REF]) parts.push("QQQ 저장 일봉을 아직 읽지 못해 내 순서 그대로입니다");
    else if (!info.n) parts.push("저장 일봉을 아직 읽지 못했거나 QQQ 와 함께 가진 기록이 61거래일보다 짧아 내 순서 그대로입니다");
    else { parts.push("베타 = 지난 60거래일 하루 등락을 QQQ 하루 등락에 맞춘 기울기(1 = QQQ 와 비슷한 폭 · 2 = 대략 두 배 · 0 근처 = 따로 움직임 · 차트 탭 ‘QQQ 와 함께 움직인 정도’ 칸 60일 창의 지금 값과 같은 셈 · 저장된 종가 기준 · 배당 미반영) · 마지막 거래일 " + md(info.to) + (info.mixed ? "(종목마다 다를 수 있음)" : ""));
      if (info.hi) parts.push("1.5 이상 " + info.hi + "개");
      if (info.lo) parts.push("0.5 미만 " + info.lo + "개");
      if (hasRef) parts.push("QQQ 자신은 1(기준)");
      if (info.miss - nRef > 0) parts.push("계산 못 한 " + (info.miss - nRef) + "개는 맨 뒤");
      parts.push("지난 기록이지 앞날이 아님 · 60개는 적은 표본이라 값이 흔들림 · 순위·점수·예측 아님"); } }
  if (watchSortIsRv(W.sort)) {   // 요즘 흔들림 정렬(2026-12-31 10:31)
    const info = watchRvInfo(W.viewSyms, s => (books[s] ? watchRvObj(books[s].rows) : null)), md = d => (+d.slice(5, 7)) + "/" + (+d.slice(8, 10));
    if (!info.n) parts.push("저장 일봉을 아직 읽지 못했거나 약 40거래일보다 짧아 내 순서 그대로입니다");
    else { parts.push("요즘 흔들림 = 마지막 20거래일 하루 등락의 표준편차를 1년으로 늘린 값(연 %, 방향 없음 · 차트 탭 ‘요즘 흔들림, 예전과 견주면’ 칸 20일 · 1년과 같은 셈 · 저장된 종가 기준) · N배 = 지난 1년 20일 변동성 가운데 값 대비 · 마지막 거래일 " + md(info.to) + (info.mixed ? "(종목마다 다를 수 있음)" : ""));
      if (info.up) parts.push("평소의 1.5배 이상 " + info.up + "개");
      if (info.down) parts.push("평소의 0.67배 이하 " + info.down + "개");
      if (info.short) parts.push("1년이 안 되는 기록으로 잰 " + info.short + "개");
      if (info.miss) parts.push("계산 못 한 " + info.miss + "개는 맨 뒤");
      parts.push("지난 기록이지 앞날이 아님 · 순위·점수·예측 아님"); } }
  if (watchSortIsRsi(W.sort)) {   // RSI 14 정렬(2026-12-31 10:50)
    const info = watchRsiInfo(W.viewSyms, s => (books[s] ? watchRsiObj(books[s].rows) : null)), md = d => (+d.slice(5, 7)) + "/" + (+d.slice(8, 10));
    if (!info.n) parts.push("저장 일봉을 아직 읽지 못했거나 16거래일보다 짧아 내 순서 그대로입니다");
    else { parts.push("RSI 14 = 저장된 확정 종가로 센 Wilder 14일 RSI(차트 탭 RSI 선과 같은 셈 · 지금 가격은 넣지 않음 · 그래서 줄 오른쪽 RSI 칸과 조금 다를 수 있음) · 마지막 거래일 " + md(info.to) + (info.mixed ? "(종목마다 다를 수 있음)" : ""));
      if (info.hi) parts.push(WATCH_RSI_HI + " 이상(과매수 구간) " + info.hi + "개");
      if (info.lo) parts.push(WATCH_RSI_LO + " 이하(과매도 구간) " + info.lo + "개");
      if (info.miss) parts.push("계산 못 한 " + info.miss + "개는 맨 뒤");
      parts.push("70 · 30 은 흔히 쓰는 기준일 뿐 앞날 신호가 아님 · 순위·점수·예측 아님"); } }
  if (watchSortIsMa200(W.sort)) {   // 200일선 거리 정렬(2026-12-31 12:31)
    const info = watchMa200Info(W.viewSyms, s => (books[s] ? watchMa200Obj(books[s].rows) : null)), md = d => (+d.slice(5, 7)) + "/" + (+d.slice(8, 10));
    if (!info.n) parts.push("저장 일봉을 아직 읽지 못했거나 200거래일보다 짧아 내 순서 그대로입니다");
    else { parts.push("200일선 거리 = (마지막 확정 종가 ÷ 그날까지 200거래일 종가 단순 평균 − 1) × 100 · 지금 가격은 넣지 않음 · 마지막 거래일 " + md(info.to) + (info.mixed ? "(종목마다 다를 수 있음)" : ""));
      parts.push("200일선 위 " + info.above + "개 · 아래 " + info.below + "개");
      if (info.miss) parts.push("200거래일이 안 돼 못 센 " + info.miss + "개는 맨 뒤");
      parts.push("200일선은 흔히 쓰는 기준일 뿐 앞날 신호가 아님 · 순위·점수·예측 아님"); } }
  if (W.sort === "name") parts.push("회사 이름(영문) ABC 순 · 이름을 모르는 종목은 맨 뒤");
  if (W.edit && !plain) parts.push("순서 바꾸기는 ‘내 순서’로 두고 찾는 말을 지우고 묶음을 ‘전체’로 했을 때만 됩니다");
  note.textContent = parts.join(" · ");
}
// 묶음 고르기 줄(2026-12-19 19:11): 찾기·정렬 줄 아래, 목록 바로 위에 한 번만 만든다(index.html 은 그대로). 고른 묶음은 이 기기에 기억한다
function watchGroupBarInit() {
  const ul = $("watchList"); if (!ul || $("wgBar")) return;
  const bar = document.createElement("div"); bar.className = "nchips wgbar"; bar.id = "wgBar"; bar.setAttribute("role", "group"); bar.setAttribute("aria-label", "관심종목 묶음 고르기"); bar.hidden = true;
  ul.parentNode.insertBefore(bar, ul);
  const css = document.createElement("style");
  css.textContent = ".wgbar[hidden]{display:none}.wgbar .tog{min-height:40px}.wgbar .tog[aria-pressed=\"true\"],.wgpick .tog[aria-pressed=\"true\"]{background:var(--ink);color:var(--bg);border-color:var(--ink);font-weight:600}.wgbar .tog small{font-family:var(--num);font-size:11.5px;opacity:.8}.wgpick{display:flex;flex-wrap:wrap;gap:6px}.wgpick .tog{min-height:40px}.wedit input#watchGrp{font:inherit;font-size:16px;color:var(--ink);background:var(--bg);border:1px solid var(--line);border-radius:10px;padding:9px 12px;width:100%;min-width:0}.wedit input#watchGrp:focus-visible{outline:2px solid var(--ma20);outline-offset:1px}.wmeta .wgrp{color:var(--ma20)}.wmeta .wgrp b{color:var(--ma20)}.wname small.wgrp{color:var(--ma20);font-size:12px}.wname small.wgrp b{font-weight:600}.wmeta .wper b{font-weight:600}.wmeta .wper b.up{color:var(--up)}.wmeta .wper b.down{color:var(--down)}";
  document.head.appendChild(css);
  try { const saved = localStorage.getItem("watch-grp"); if (typeof saved === "string") W.grp = saved === WATCH_GROUP_NONE ? saved : watchGroupClean(saved); } catch (e) {}
  bar.addEventListener("click", e => {
    const b = e.target.closest("button[data-grp]"); if (!b) return;
    W.grp = b.dataset.grp; try { localStorage.setItem("watch-grp", W.grp); } catch (e2) {}
    renderWatch();
  });
}
// 묶음이 하나라도 있을 때만 보인다: "전체 N" · 묶음마다 "이름 n" · "묶음 없음 n"
function paintWatchGroupBar(list) {
  const bar = $("wgBar"); if (!bar) return;
  const G = watchGroupsOf(list);
  bar.textContent = ""; bar.hidden = !G.groups.length; if (bar.hidden) return;
  const chip = (key, name, n) => { const b = document.createElement("button"); b.type = "button"; b.className = "tog"; b.dataset.grp = key; b.setAttribute("aria-pressed", String((W.grpView || "") === key));
    b.appendChild(document.createTextNode(name + " ")); const sm = document.createElement("small"); sm.textContent = String(n); b.appendChild(sm); bar.appendChild(b); };
  chip("", "전체", list.length);
  G.groups.forEach(g => chip(g.name, g.name, g.n));
  if (G.none) chip(WATCH_GROUP_NONE, "묶음 없음", G.none);
}
// 목록 내보내기 칸: 목록 아래에 한 번만 만든다(index.html 은 그대로). 누르면 펼쳐지고, 고른 형식의 글을 글상자에 보이며 "복사" 버튼으로 클립보드에 넣는다
function watchExportInit() {
  const ul = $("watchList"); if (!ul || $("wxBox")) return;
  const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const box = mk("section", "wxbox"); box.id = "wxBox"; box.setAttribute("aria-label", "관심종목 목록 내보내기");
  const btn = mk("button", "wbtn", "목록 내보내기 ▾"); btn.type = "button"; btn.id = "wxBtn"; btn.setAttribute("aria-expanded", "false"); btn.setAttribute("aria-controls", "wxPanel");
  const panel = mk("div", "wxpanel"); panel.id = "wxPanel"; panel.hidden = true;
  const seg = mk("div", "seg"); seg.id = "wxFmt"; seg.setAttribute("role", "group"); seg.setAttribute("aria-label", "내보낼 형식");
  WATCH_EXPORTS.forEach((o, i) => { const b = mk("button", "", o[1]); b.type = "button"; b.dataset.fmt = o[0]; b.setAttribute("aria-pressed", String(i === 0)); seg.appendChild(b); });
  const ta = mk("textarea"); ta.id = "wxText"; ta.readOnly = true; ta.rows = 6; ta.spellcheck = false; ta.setAttribute("aria-label", "내보낼 글");
  const acts = mk("div", "wqbar"), copy = mk("button", "wbtn on", "복사"); copy.type = "button"; copy.id = "wxCopy";
  const share = mk("button", "wbtn", "앱으로 보내기"); share.type = "button"; share.id = "wxShare"; share.hidden = typeof navigator.share !== "function";   // 공유 기능이 없는 브라우저에서는 숨김
  const st = mk("span", "wqstate"); st.id = "wxState"; st.setAttribute("role", "status");
  acts.appendChild(copy); acts.appendChild(share); acts.appendChild(st);
  const note = mk("p", "wqnote"); note.id = "wxNote";
  panel.appendChild(seg); panel.appendChild(ta); panel.appendChild(acts); panel.appendChild(note);
  box.appendChild(btn); box.appendChild(panel);
  ul.parentNode.insertBefore(box, ul.nextSibling);
  const css = mk("style"); css.textContent = ".wxbox{display:flex;flex-direction:column;gap:8px}.wxbox>.wbtn{align-self:flex-start}.wxpanel{display:flex;flex-direction:column;gap:8px;background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:12px}.wxpanel[hidden]{display:none}.wxpanel .seg{align-self:flex-start;flex-wrap:wrap}.wxpanel .seg button{min-height:36px}.wxpanel textarea{font-family:var(--num);font-size:13px;line-height:1.45;color:var(--ink);background:var(--bg);border:1px solid var(--line);border-radius:10px;padding:9px 10px;width:100%;min-width:0;resize:vertical;white-space:pre;overflow:auto}";
  document.head.appendChild(css);
  W.xfmt = "csv";
  btn.addEventListener("click", () => { panel.hidden = !panel.hidden; btn.setAttribute("aria-expanded", String(!panel.hidden)); btn.textContent = panel.hidden ? "목록 내보내기 ▾" : "목록 내보내기 접기 ▴"; $("wxState").textContent = ""; paintWatchExport(); });
  seg.addEventListener("click", e => { const b = e.target.closest("button[data-fmt]"); if (!b) return; W.xfmt = b.dataset.fmt; seg.querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", String(x === b))); $("wxState").textContent = ""; paintWatchExport(); });
  // 복사 도우미: 클립보드 → 막히면 execCommand (복사 · 앱으로 보내기가 같이 씀)
  const copyRaw = async t => {
    let ok = false;
    try { if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(t); ok = true; } } catch (e) { ok = false; }
    if (!ok) { try { ta.focus(); ta.select(); ta.setSelectionRange(0, t.length); ok = !!(document.execCommand && document.execCommand("copy")); } catch (e) { ok = false; } }
    return ok;
  };
  copy.addEventListener("click", async () => {
    const t = ta.value, s2 = $("wxState"); s2.className = "wqstate";
    if (!t) { s2.textContent = "내보낼 내용이 없습니다."; s2.className = "wqstate warn"; return; }
    const ok = await copyRaw(t);
    s2.textContent = ok ? "복사했습니다. 메모장·카톡·표 프로그램에 붙여 넣으세요." : "이 화면에서는 자동 복사가 막혔습니다. 글상자를 길게 눌러 ‘전체 선택 → 복사’ 해 주세요.";
    s2.className = "wqstate " + (ok ? "ok" : "warn");
  });
  // 앱으로 보내기(2027-01-02 05:31): 글상자와 같은 글을 휴대폰 공유 창으로. 닫으면 취소 알림만, 막히면 같은 글을 대신 복사
  share.addEventListener("click", async () => {
    const t = ta.value, s2 = $("wxState"); s2.className = "wqstate";
    if (!t) { s2.textContent = "보낼 글이 없습니다."; s2.className = "wqstate warn"; return; }
    let err = null;
    try { if (typeof navigator.share !== "function") throw new Error("no share"); await navigator.share({ title: wxShareTitle(W.xfmt, Number(share.dataset.n), Number(share.dataset.memo)), text: t }); } catch (x) { err = x || new Error("share failed"); }
    const r = wxShareOutcome(err);
    if (r === "ok") { s2.textContent = "공유 창으로 보냈습니다(고른 앱에서 확인해 주세요)."; s2.className = "wqstate ok"; return; }
    if (r === "cancel") { s2.textContent = "보내기를 취소했습니다."; s2.className = "wqstate"; return; }
    const ok = await copyRaw(t);
    s2.textContent = ok ? "이 화면에서는 앱으로 보내기가 막혀 대신 복사했습니다. 붙여 넣으면 됩니다." : "앱으로 보내기와 자동 복사가 모두 막혔습니다. 글상자를 길게 눌러 ‘전체 선택 → 복사’ 해 주세요.";
    s2.className = "wqstate " + (ok ? "ok" : "warn");
  });
}
// 펼쳐져 있을 때만 글을 다시 만든다(내 순서 전체 — 찾기·정렬과 무관)
function paintWatchExport() {
  const panel = $("wxPanel"), ta = $("wxText"); if (!panel || !ta || panel.hidden) return;
  const list = watchItems(order, W.docs);
  const infoOf = s => {
    const b = books[s], d = W.docs[s]; let sec = "";
    try { if (typeof sectorText === "function") sec = sectorText(s, true) || ""; } catch (e) { sec = ""; }
    const rows = b && b.rows, a = rows && rows.length ? rows[rows.length - 1] : null;
    return { name: b && b.name ? b.name : null, type: b ? (b.type === "etf" ? "ETF" : "주식") : null, sector: sec || null,
      date: a ? a.d : null, close: a ? a.c : null, pct: b ? watchDayPct(rows) : null, memo: d && typeof d.memo === "string" ? d.memo : null, group: watchGroupOf({ doc: d }) || null,
      kind: (() => { try { return watchEtfKind(s, b) || null; } catch (e) { return null; } })(),
      fee: (() => { if (!b || b.type !== "etf" || typeof xFeeOf !== "function") return null; try { const f = xFeeOf(s); return f ? f.er : null; } catch (e) { return null; } })() };
  };
  try { watchFeeEnsure(list.map(x => x.sym)); } catch (e) { /* 총보수 칸만 빠짐 */ }   // 다 읽으면 renderWatch → 이 글이 다시 채워짐
  const fmt = WATCH_EXPORTS.some(o => o[0] === W.xfmt) ? W.xfmt : "csv", text = watchExportText(list, fmt, infoOf);
  if (ta.value !== text) ta.value = text;
  ta.style.whiteSpace = fmt === "csv" ? "pre" : "pre-wrap";   // 표는 줄이 길어 옆으로 밀어 보고, 메모·티커는 줄바꿈
  const nMemo = list.filter(x => W.docs[x.sym] && typeof W.docs[x.sym].memo === "string" && W.docs[x.sym].memo.trim()).length;
  { const sh = $("wxShare"); if (sh) { sh.dataset.n = String(list.length); sh.dataset.memo = String(nMemo); sh.disabled = !text; } const cp = $("wxCopy"); if (cp) cp.disabled = !text; }   // 앱으로 보내기 제목용 개수 · 글이 없으면 누를 수 없음
  const dates = list.map(x => books[x.sym] && books[x.sym].rows.length ? books[x.sym].rows[books[x.sym].rows.length - 1].d : null).filter(Boolean).sort();
  const basis = !dates.length ? "" : dates[0] === dates[dates.length - 1] ? dates[0] + " 종가 기준(분할 조정·배당 미조정)" : "종목마다 종가 기준일이 다름(" + dates[0] + " ~ " + dates[dates.length - 1] + ", close_date 칸)";
  $("wxNote").textContent = fmt === "csv" ? "관심종목 " + list.length + "개 · 내 순서 그대로(찾기·정렬과 무관) · " + (basis || "시세 없음") + " · 실시간 아님 · 시세 없는 종목은 빈칸 · 메모 " + nMemo + "개 포함. " + (() => { const kn = watchKindNote(list.map(x => ({ sym: x.sym, kind: infoOf(x.sym).kind }))); return kn ? kn + " " : ""; })() + (() => { let fn = ""; try { fn = watchFeeNote(list.map(x => { const i = infoOf(x.sym); return { sym: x.sym, type: i.type, fee: i.fee }; }), typeof EKF !== "undefined" && EKF ? EKF.state : "failed"); } catch (e) { fn = ""; } return fn ? fn + " " : ""; })() + "저장소에는 아무것도 바꾸지 않습니다."
    : fmt === "memo" ? (nMemo ? "메모가 있는 " + nMemo + "개만 · 내 순서 그대로" : "메모를 적어 둔 종목이 없습니다(‘목록 편집 → 메모’에서 적을 수 있습니다).")
    : "관심종목 " + list.length + "개의 티커만 · 내 순서 그대로 · 다른 앱의 관심종목에 붙여 넣을 때";
}
// 목록 가져오기 칸(2026-12-19 18:50 개발 작업): "목록 내보내기" 칸 바로 아래에 한 번만 만든다(index.html 은 그대로).
//  붙여 넣으면 무엇을 넣을지 먼저 보여 주고, "N개 넣기"를 눌러야 저장한다. 지금 목록·메모는 바꾸지 않는다.
function watchImportInit() {
  const after = $("wxBox") || $("watchList"); if (!after || $("wiBox")) return;
  const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const box = mk("section", "wxbox"); box.id = "wiBox"; box.setAttribute("aria-label", "관심종목 목록 가져오기");
  const btn = mk("button", "wbtn", "목록 가져오기 ▾"); btn.type = "button"; btn.id = "wiBtn"; btn.setAttribute("aria-expanded", "false"); btn.setAttribute("aria-controls", "wiPanel");
  const panel = mk("div", "wxpanel"); panel.id = "wiPanel"; panel.hidden = true;
  const lab = mk("label", "wqnote", "티커를 쉼표·띄어쓰기·줄바꿈으로 나눠 붙여 넣으세요. ‘목록 내보내기’로 복사한 표(CSV)·메모 글도 그대로 됩니다."); lab.htmlFor = "wiText";
  const ta = mk("textarea"); ta.id = "wiText"; ta.rows = 5; ta.spellcheck = false; ta.maxLength = WATCH_IMPORT_TEXT_MAX; ta.placeholder = "예: NVDA, MU, TSLA"; ta.setAttribute("autocapitalize", "characters");
  const prev = mk("div", "wiprev"); prev.id = "wiPrev"; prev.setAttribute("role", "status");
  const acts = mk("div", "wqbar"), go = mk("button", "wbtn on", "넣기"); go.type = "button"; go.id = "wiGo"; go.disabled = true;
  const clr = mk("button", "wbtn", "지우기"); clr.type = "button"; clr.id = "wiClear";
  acts.appendChild(go); acts.appendChild(clr);
  const note = mk("p", "wqnote", "지금 목록에 있는 종목과 메모는 바꾸지 않고, 빼지도 않습니다. 새 종목은 목록 맨 뒤에 붙고, 넣은 뒤에도 ‘목록 편집’에서 빼거나 순서를 바꿀 수 있습니다.");
  panel.appendChild(lab); panel.appendChild(ta); panel.appendChild(prev); panel.appendChild(acts); panel.appendChild(note);
  box.appendChild(btn); box.appendChild(panel);
  after.parentNode.insertBefore(box, after.nextSibling);
  const css = mk("style"); css.textContent = ".wxpanel textarea#wiText{white-space:pre-wrap;font-size:16px;text-transform:none}.wiprev{display:flex;flex-direction:column;gap:4px;font-size:13px;color:var(--soft);overflow-wrap:anywhere}.wiprev p{margin:0}.wiprev p.add{color:var(--ink);font-weight:600}.wiprev p.warn{color:var(--ma5)}";
  document.head.appendChild(css);
  W.impText = "";
  btn.addEventListener("click", () => { panel.hidden = !panel.hidden; btn.setAttribute("aria-expanded", String(!panel.hidden)); btn.textContent = panel.hidden ? "목록 가져오기 ▾" : "목록 가져오기 접기 ▴"; paintWatchImport(); });
  let t = 0; ta.addEventListener("input", () => { clearTimeout(t); t = setTimeout(() => { W.impText = ta.value; paintWatchImport(); }, 200); });
  clr.addEventListener("click", () => { ta.value = ""; W.impText = ""; paintWatchImport(); ta.focus(); });
  go.addEventListener("click", () => { clearTimeout(t); W.impText = ta.value; watchImportApply(); });
}
function paintWatchImport() {
  const panel = $("wiPanel"), prev = $("wiPrev"), go = $("wiGo"); if (!panel || !prev || !go || panel.hidden) return;
  const list = watchItems(order, W.docs), P = watchImportParse(W.impText, list.map(x => x.sym), WATCH_MAX - list.length);
  const lines = watchImportSummary(P, s => !!books[s], WATCH_MAX);
  prev.textContent = "";
  lines.forEach((l, i) => { const p = document.createElement("p"); p.textContent = l; if (/^새로 넣을 \d/.test(l)) p.className = "add"; else if (/^(자리가|티커 모양|이 중 시세)/.test(l)) p.className = "warn"; prev.appendChild(p); });
  if (P.items.length && !canEdit()) { const p = document.createElement("p"); p.className = "warn"; p.textContent = W.store === "db" && !W.loaded ? "저장된 목록을 다 읽은 뒤에 넣을 수 있습니다." : "지금은 저장소에 쓸 수 없어 넣을 수 없습니다(맨 위 저장 상태 참고)."; prev.appendChild(p); }
  if (P.items.length && W.store === "local") { const p = document.createElement("p"); p.className = "warn"; p.textContent = "이 화면은 이 기기에만 저장합니다 — 자동 업데이트가 새 종목의 시세를 채우지 못합니다."; prev.appendChild(p); }
  go.textContent = P.items.length ? P.items.length + "개 넣기" : "넣기";
  go.disabled = !P.items.length || !canEdit() || W.busy;
}
// 넣기: 누른 순간의 목록으로 다시 나눈 뒤(그사이 바뀐 것 반영) 한 종목씩 저장한다. 중간에 실패하면 몇 개까지 넣었는지 알리고, 다시 누르면 남은 것만 넣는다
async function watchImportApply() {
  if (W.busy || !canEdit()) return;
  const list = watchItems(order, W.docs), P = watchImportParse(W.impText, list.map(x => x.sym), WATCH_MAX - list.length);
  if (!P.items.length) { W.msg = "새로 넣을 종목이 없습니다."; renderWatch(); return; }
  W.busy = true; W.msg = ""; renderWatch();
  let pos = list.length ? Math.max(...list.map(x => x.key)) + 1 : 0, done = 0, impErr = null;
  const at = new Date().toISOString();
  try {
    for (const it of P.items) {
      const old = W.docs[it.sym] || {};
      const doc = { sym: it.sym, pos: pos++, memo: it.memo || (typeof old.memo === "string" ? old.memo : ""), addedAt: at };
      if (it.group) doc.group = it.group;
      await putDoc(it.sym, doc);
      done++;
    }
  } catch (e) { impErr = e; /* 아래에서 알림 */ }
  W.busy = false;
  const syms = P.items.slice(0, done).map(x => x.sym), noq = syms.filter(s => !books[s]);
  if (done === P.items.length) {
    W.msg = done + "개를 관심종목에 넣었습니다: " + syms.slice(0, 12).join(", ") + (syms.length > 12 ? " 외 " + (syms.length - 12) + "개" : "") + "."
      + (noq.length ? (W.store === "db" ? " 시세가 없는 " + noq.length + "개는 다음 자동 업데이트(최대 1시간) 때 채워집니다." : " 다만 이 기기에만 저장되어 자동 업데이트가 시세 없는 " + noq.length + "개를 알 수 없습니다.") : "");
    W.impText = ""; const ta = $("wiText"); if (ta) ta.value = "";
  } else W.msg = done + "개를 넣은 뒤 저장이 멈췄습니다(" + P.items[done].sym + "부터 못 넣음). 다시 ‘넣기’를 누르면 남은 것만 넣습니다. " + watchDbWhy(impErr, W.store);
  renderWatch();
}
// watchnow.js 가 지금 가격을 새로 받을 때마다 부른다. "지금 등락률" 정렬이고 관심종목 탭을 보고 있을 때만, 순서가 달라졌으면 다시 그리고 같으면 안내 글만 고친다
function watchNowSortTick() {
  if (!watchSortIsNow(W.sort) || !watchReady || (typeof currentTab !== "undefined" && currentTab !== "watch")) return;
  const nowGet = s => { try { return typeof watchNowGet === "function" ? watchNowGet(s) : null; } catch (e) { return null; } };
  const list = watchItems(order, W.docs), found = watchGroupFilter(watchSearch(list, W.q, watchFindText), watchGroupValid(list, W.grp));
  const next = watchSortView(found, W.sort, s => { const g = nowGet(s); return g && g.pct != null ? g.pct : null; }).map(x => x.sym);
  if (!watchSameOrder(next, W.viewSyms)) { renderWatch(); return; }
  paintWatchTools(list.length, next.length, false, watchNowInfo(next, nowGet));
}
// 내 가격선 거리(pricelines.js 가 있으면). 없거나 실패하면 null
function watchPlGet(s) { try { return typeof window !== "undefined" && typeof window.watchPlDist === "function" ? window.watchPlDist(s) : null; } catch (e) { return null; } }
// pricelines.js 가 관심종목 탭을 보는 동안 3초마다 부른다. "내 가격선 가까운 순"일 때만, 순서가 달라졌으면 다시 그리고 같으면 안내 글만 고친다
function watchPlSortTick() {
  if (!watchSortIsPl(W.sort) || !watchReady || (typeof currentTab !== "undefined" && currentTab !== "watch")) return;
  const memoBox = $("watchMemo"), grpBox = $("watchGrp");   // 글을 쓰는 중이면 건드리지 않는다
  if ((memoBox && document.activeElement === memoBox) || (grpBox && document.activeElement === grpBox)) return;
  const list = watchItems(order, W.docs), found = watchGroupFilter(watchSearch(list, W.q, watchFindText), watchGroupValid(list, W.grp));
  const next = watchSortView(found, W.sort, watchPlGet).map(x => x.sym);
  if (!watchSameOrder(next, W.viewSyms)) { renderWatch(); return; }
  paintWatchTools(list.length, next.length, false, null, watchPlInfo(next, watchPlGet));
}
// wrange.js 가 관심종목 탭을 보는 동안 3초마다 부른다. "1년 범위 위치" 정렬일 때만, 순서가 달라졌으면 다시 그리고 같으면 안내 글만 고친다
function watchRngSortTick() {
  if (!watchSortIsRng(W.sort) || !watchReady || (typeof currentTab !== "undefined" && currentTab !== "watch")) return;
  const memoBox = $("watchMemo"), grpBox = $("watchGrp");   // 글을 쓰는 중이면 건드리지 않는다
  if ((memoBox && document.activeElement === memoBox) || (grpBox && document.activeElement === grpBox)) return;
  const list = watchItems(order, W.docs), found = watchGroupFilter(watchSearch(list, W.q, watchFindText), watchGroupValid(list, W.grp));
  const next = watchSortView(found, W.sort, watchRngGet).map(x => x.sym);
  if (!watchSameOrder(next, W.viewSyms)) { renderWatch(); return; }
  paintWatchTools(list.length, next.length, false, null, null, watchRngInfo(next, watchRngObj));
}
// watchmove.js 가 관심종목 탭을 보는 동안 3초마다 부른다. "평소보다 …" 정렬일 때만, 순서가 달라졌으면 다시 그리고 같으면 안내 글만 고친다
function watchMvSortTick() {
  if (!watchSortIsMv(W.sort) || !watchReady || (typeof currentTab !== "undefined" && currentTab !== "watch")) return;
  const memoBox = $("watchMemo"), grpBox = $("watchGrp");   // 글을 쓰는 중이면 건드리지 않는다
  if ((memoBox && document.activeElement === memoBox) || (grpBox && document.activeElement === grpBox)) return;
  const list = watchItems(order, W.docs), found = watchGroupFilter(watchSearch(list, W.q, watchFindText), watchGroupValid(list, W.grp));
  const next = watchSortView(found, W.sort, watchMvGet).map(x => x.sym);
  if (!watchSameOrder(next, W.viewSyms)) { renderWatch(); return; }
  paintWatchTools(list.length, next.length, false, null, null, null, watchMvInfo(next, watchMvObj));
}
function renderWatch() {
  try { if (typeof stripRefresh === "function") stripRefresh(); } catch (e) {}   // 차트 탭 맨 위 종목 줄도 같은 목록·순서로

  paintChartMemo();
  if (!watchReady) return;
  const memoBox = $("watchMemo");   // 메모를 쓰는 중이면 글상자를 다시 만들지 않고, 다 쓴 뒤에 한 번에 그린다
  if (memoBox && document.activeElement === memoBox && W.memoSym) { W.pendingRender = true; return; }
  const grpBox = $("watchGrp");   // 묶음 이름을 쓰는 중일 때도 같은 방식
  if (grpBox && document.activeElement === grpBox && W.grpSym) { W.pendingRender = true; return; }
  W.pendingRender = false;
  watchToolsInit();
  watchGroupBarInit();
  watchExportInit();
  watchImportInit();
  const list = watchItems(order, W.docs), have = list.filter(x => books[x.sym]);
  const lastDays = have.map(x => books[x.sym].rows[books[x.sym].rows.length - 1].d).sort(), lastDay = lastDays[lastDays.length - 1];
  const basisText = !lastDay ? "" : lastDays[0] === lastDay ? " · " + lastDay + " 종가 기준(미국 정규장 마감) · 실시간 아님"
    : " · 종목마다 기준일이 다름(" + day(lastDays[0]) + " ~ " + day(lastDay) + " 종가, 줄마다 표시) · 실시간 아님";
  const waiting = list.length - have.length;
  $("watchNote").textContent = "관심종목 " + list.length + "개" + (waiting ? " (시세 없음 " + waiting + "개)" : "") + basisText;
  const [text, tone] = storeLine();
  $("watchStore").textContent = text; $("watchStore").className = "wstore " + tone;
  $("watchMsg").textContent = W.msg;
  const ok = canEdit() && !W.busy;
  $("watchAdd").disabled = !ok; $("watchAddBtn").disabled = !ok; $("watchEdit").disabled = !canEdit();
  $("watchEdit").textContent = W.edit ? "편집 끝" : "목록 편집"; $("watchEdit").setAttribute("aria-pressed", String(W.edit));
  // 정렬·찾기: 보이는 순서만 바꾼다. 순서 바꾸기(▲▼)는 "내 순서"이고 찾기가 비어 있을 때만 된다
  const nowGet = s => { try { return typeof watchNowGet === "function" ? watchNowGet(s) : null; } catch (e) { return null; } };
  // 고른 묶음이 없어졌으면 "전체"로. 저장된 목록을 다 읽기 전(db)에는 고른 것을 지우지 않고 잠시 전체를 보인다
  W.grpView = watchGroupValid(list, W.grp); if (W.loaded) W.grp = W.grpView;
  paintWatchGroupBar(list);
  const found = watchGroupFilter(watchSearch(list, W.q, watchFindText), W.grpView), view = watchSortView(found, W.sort, watchSortIsNow(W.sort) ? s => { const g = nowGet(s); return g && g.pct != null ? g.pct : null; } : watchSortIsPl(W.sort) ? watchPlGet : watchSortIsRng(W.sort) ? watchRngGet : watchSortIsMv(W.sort) ? watchMvGet : watchSortPer(W.sort) ? s => books[s] ? watchPeriodPct(books[s].rows, watchSortPer(W.sort)) : null : watchSortIsYtd(W.sort) ? s => books[s] ? watchYtdPct(books[s].rows) : null : watchSortIsDd(W.sort) ? s => books[s] ? watchDdPct(books[s].rows) : null : watchSortIsVol(W.sort) ? s => books[s] ? watchVolTimes(books[s].rows) : null : watchSortIsBeta(W.sort) ? s => (s === WATCH_BETA_REF && books[s] ? 1 : watchBetaVal(s)) : watchSortIsRv(W.sort) ? s => books[s] ? watchRvVal(books[s].rows) : null : watchSortIsRsi(W.sort) ? s => books[s] ? watchRsiVal(books[s].rows) : null : watchSortIsMa200(W.sort) ? s => books[s] ? watchMa200Val(books[s].rows) : null : s => books[s] ? watchDayPct(books[s].rows) : null, s => books[s] && books[s].name ? books[s].name : "");
  W.viewSyms = view.map(x => x.sym);
  const plain = W.sort === "manual" && !W.grpView && found.length === list.length;
  paintWatchTools(list.length, view.length, plain, watchSortIsNow(W.sort) ? watchNowInfo(W.viewSyms, nowGet) : null, watchSortIsPl(W.sort) ? watchPlInfo(W.viewSyms, watchPlGet) : null, watchSortIsRng(W.sort) ? watchRngInfo(W.viewSyms, watchRngObj) : null, watchSortIsMv(W.sort) ? watchMvInfo(W.viewSyms, watchMvObj) : null);
  $("watchList").innerHTML = !list.length ? `<li class="witem wempty">관심종목이 없습니다. 위에 티커를 적고 "추가"를 눌러 주세요.</li>`
    : !view.length ? `<li class="witem wempty">${W.grpView && !W.q ? "이 묶음에 든 종목이 없습니다. 위에서 ‘전체’를 누르면 다 보입니다." : "관심종목 안에 맞는 종목이 없습니다. 찾는 말을 지우" + (W.grpView ? "고 묶음을 ‘전체’로 하" : "") + "면 전체가 다시 보입니다."}</li>`
    : view.map((x, i) => watchRow(x, lastDay, !plain || i === 0, !plain || i === view.length - 1)).join("");
  try { watchFeeEnsure(W.viewSyms); } catch (e) { /* 총보수 칸만 빠짐 */ }
  paintWatchExport();   // 목록 내보내기 칸이 펼쳐져 있으면 글을 새 목록·메모로 맞춘다
  paintWatchImport();   // 목록 가져오기 칸이 펼쳐져 있으면 미리 보기를 새 목록으로 맞춘다(이미 있음·자리 수)
  if (typeof paintWatchLive === "function") paintWatchLive();   // "지금 가격 한 번에 받기"로 받은 값을 줄마다 다시 그린다(watchlive.js)
  if (typeof paintExplore === "function" && currentTab === "explore") paintExplore();   // 시장 탐색 탭의 "관심종목에 있음" 표시를 맞춘다
}

$("watchForm").addEventListener("submit", e => { e.preventDefault(); watchAdd($("watchAdd").value); });
$("watchEdit").addEventListener("click", () => { W.edit = !W.edit; W.delSym = null; W.msg = ""; renderWatch(); });
$("watchList").addEventListener("input", e => { if (e.target.id === "watchMemo") W.memoDraft = e.target.value; else if (e.target.id === "watchGrp") W.grpDraft = e.target.value; });
$("watchList").addEventListener("keydown", e => { if (e.target.id === "watchGrp" && e.key === "Enter") { e.preventDefault(); W.pendingRender = false; watchGroupSave(e.target.value); } });
$("watchList").addEventListener("focusout", e => { if ((e.target.id === "watchMemo" || e.target.id === "watchGrp") && W.pendingRender) setTimeout(() => { if (W.pendingRender) renderWatch(); }, 400); });   // 바로 그리면 방금 누른 "저장" 버튼이 사라질 수 있어 잠깐 기다린다
$("watchList").addEventListener("click", e => {
  const act = e.target.closest("button[data-act]");
  if (!act) { const row = e.target.closest("button[data-open]"); if (row) openChart(row.dataset.open); return; }
  const a = act.dataset.act, sym = act.dataset.sym;
  if (a === "up") watchMove(sym, -1);
  else if (a === "down") watchMove(sym, 1);
  else if (a === "del") { W.delSym = sym; W.msg = ""; renderWatch(); }
  else if (a === "del-no") { W.delSym = null; renderWatch(); }
  else if (a === "del-yes") watchRemove(sym);
  else if (a === "grp") { W.grpSym = sym; W.grpDraft = watchGroupClean(W.docs[sym] && W.docs[sym].group); W.memoSym = null; W.msg = ""; renderWatch(); const box = $("watchGrp"); if (box) box.focus(); }
  else if (a === "grp-pick") { W.pendingRender = false; watchGroupSave(act.dataset.g); }
  else if (a === "grp-save") { W.pendingRender = false; const box = $("watchGrp"); watchGroupSave(box ? box.value : W.grpDraft); }
  else if (a === "grp-clear") { W.pendingRender = false; watchGroupSave(""); }
  else if (a === "grp-cancel") { W.grpSym = null; W.grpDraft = ""; W.pendingRender = false; renderWatch(); }
  else if (a === "memo") { W.grpSym = null; W.memoSym = sym; W.memoDraft = (W.docs[sym] && W.docs[sym].memo) || ""; W.msg = ""; renderWatch(); const box = $("watchMemo"); if (box) box.focus(); }
  else if (a === "memo-cancel") { W.memoSym = null; W.memoDraft = ""; W.pendingRender = false; renderWatch(); }
  else if (a === "memo-save") { W.pendingRender = false; watchMemoSave(); }
});

// 새 버전이 올라와 화면이 다시 열릴 때, 쓰던 내용(티커 입력·메모 초안·편집 상태·보던 탭)을 되살린다
try {
  const hot = window.claude && window.claude.hot;
  if (hot && typeof hot.snapshot === "function") hot.snapshot(() => ({ tab: currentTab, add: $("watchAdd").value, edit: W.edit, memoSym: W.memoSym, memoDraft: W.memoDraft }));
  if (hot && typeof hot.ready === "function") hot.ready(d => {
    if (!d || typeof d !== "object") return;
    if (typeof d.add === "string") $("watchAdd").value = d.add.slice(0, 12);
    W.edit = d.edit === true;
    if (typeof d.memoSym === "string" && SYM_OK.test(d.memoSym)) { W.memoSym = d.memoSym; W.memoDraft = String(d.memoDraft || "").slice(0, MEMO_MAX); }
    if (typeof d.tab === "string" && d.tab !== "chart") showTab(d.tab);
    renderWatch();
  });
} catch (e) { /* 되살리기를 못 해도 화면은 그대로 동작 */ }

document.addEventListener("click", e => {   // 차트 탭의 메모에서 "고치기"를 누르면 관심종목 탭의 그 종목 메모 편집으로 간다
  if (!e.target.closest("#chartMemoEdit") || !state.sym) return;
  W.edit = true; W.memoSym = state.sym; W.memoDraft = (W.docs[state.sym] && W.docs[state.sym].memo) || ""; W.msg = "";
  showTab("watch"); const box = $("watchMemo"); if (box) { box.focus(); box.scrollIntoView({ block: "center" }); }
});
onShow.watch = renderWatch;
document.addEventListener("books-ready", () => { watchReady = true; if (currentTab === "watch") renderWatch(); });
document.addEventListener("books-failed", () => { $("watchNote").textContent = "시세 파일을 읽지 못했습니다. 페이지를 다시 열어 주세요."; });
initWatchStore();
