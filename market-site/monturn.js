// monturn.js — 차트 탭 "월말 · 만기 주 · 휴장 앞뒤" 칸 (2026-12-25 개발 작업).
// "월말 월초에는 오른다", "옵션 만기 주에는 흔들린다", "휴장 앞날은 오른다"는 말이 이 종목의 지난 기록에서도 그랬는지 센다.
// 묶음 다섯은 결과를 보기 전에 널리 쓰이는 정의로 정했다(고정 규칙 7-9): 월말·월초 = 달의 마지막 거래일 + 다음 달 첫 3거래일, 만기 주 = 셋째 금요일이 든 월~금,
// 분기 만기 주 = 그중 3·6·9·12월, 휴장 앞날·다음 날 = 평일 하루가 휴장이라 빠진 바로 앞·뒤 거래일.
// 하루 등락은 mvReturns(movesize.js), 비율 구간은 wkdWilson(weekday.js), 비율 차이의 95% 구간은 epaGrp·epaGap(earnpath.js, 뉴컴)을 그대로 부른다.
// 지난 기록을 날짜로 나눠 센 것일 뿐 — 방향·확률·예측·점수·매수·매도 판단을 만들지 않는다. 커넥터 호출 0, 저장하는 값 0. 글자는 textContent 로만 넣는다.
// "흔들림 · 거래량" 보기(2026-12-26): 그날 |등락률| · 거래량을 바로 앞 20거래일 평균과 견준 배율(−1, %)로 바꿔 묶음과 나머지를 견준다(그날 자신은 평균에 넣지 않음). 실적 발표가 종가에 처음 반영된 날은 세는 날에서도, 앞 20일 평균에서도 뺀다.
// 흔들림 · 거래량은 며칠씩 이어지므로 하루하루를 따로 센 구간(윌슨 · 뉴컴)을 쓰지 않고, 21거래일씩 이어 붙여 1,000번 다시 뽑은 구간(고정 규칙 7-6)을 쓴다. 묶음이 10번 미만이면 구간을 내지 않는다.
// "일찍 끝나는 날"(2026-12-26): 오후 1시(동부)에 끝난 날을 세는 날과 앞 20일 평균에서 모두 빼고 같은 셈을 한 번 더 해 견준다. 2026년부터의 날짜는 status.js 의 US_EARLY_CLOSE, 그 전은 아래 MTN_EARLY(NYSE Group 이 2022-12 에 낸 2023~2025년 일정, ir.theice.com).
// weekday.js 다음, gap.js 앞에 불러온다. mtnTag·mtnCalc·mtnNext·mtnThirdFri 는 node 로 테스트할 수 있다.
const MTN_KINDS = [["turn", "월말 · 월초"], ["opex", "만기 주"], ["quad", "분기 만기 주"], ["pre", "휴장 앞날"], ["post", "휴장 다음 날"]];
const MTN_SPANS = [["1년", 252], ["전체", 0]], MTN_MIN = 60, MTN_FIRST = 3;
const MTN_VIEWS = [["방향", "dir"], ["흔들림", "size"], ["거래량", "vol"]], MTN_BASE = 20, MTN_BLOCK = 21, MTN_BOOT = 1000, MTN_RUNS = 10;
const MTN_EARLY = ["2023-07-03", "2023-11-24", "2024-07-03", "2024-11-29", "2024-12-24", "2025-07-03", "2025-11-28", "2025-12-24"];
// 일찍 끝난 날인가. later = 2026년부터의 날짜 묶음(status.js 의 US_EARLY_CLOSE)
const mtnShort = (d, later) => MTN_EARLY.includes(d) || !!(later && later.has(d));
const mtnShift = (d, n) => new Date(Date.parse(d + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);
const mtnDow = d => new Date(d + "T00:00:00Z").getUTCDay();
const mtnWeekday = d => { const w = mtnDow(d); return w > 0 && w < 6; };
// "YYYY-MM" → 그 달 셋째 금요일
function mtnThirdFri(ym) { const w = mtnDow(ym + "-01"); return ym + "-" + String(1 + (5 - w + 7) % 7 + 14).padStart(2, "0"); }
// 두 날짜 사이(양 끝 빼고)의 평일 수
function mtnSkip(a, b) { let n = 0; for (let d = mtnShift(a, 1); d < b; d = mtnShift(d, 1)) if (mtnWeekday(d)) n++; return n; }
// 거래일 목록(오래된 것이 앞) → {날짜: {turn, opex, quad, pre, post}}. open(날짜) = 장이 열리는 날인가(마지막 날 뒤를 알아볼 때만 쓴다)
function mtnTag(days, open) {
  const ok = typeof open === "function" ? open : mtnWeekday, out = {}, ym = d => d.slice(0, 7);
  const next = d => { let x = mtnShift(d, 1); while (!ok(x)) x = mtnShift(x, 1); return x; };
  let nth = 0;   // 이 달의 몇 번째 거래일. 0 = 자료가 달 가운데서 시작해 모름
  days.forEach((d, i) => {
    const p = i ? days[i - 1] : null, n = i + 1 < days.length ? days[i + 1] : next(d);
    if (!p) nth = mtnSkip(mtnShift(ym(d) + "-01", -1), d) ? 0 : 1; else if (ym(p) !== ym(d)) nth = 1; else if (nth) nth++;
    const fri = mtnThirdFri(ym(d)), opex = d <= fri && d >= mtnShift(fri, -4);
    out[d] = { turn: ym(n) !== ym(d) || (nth > 0 && nth <= MTN_FIRST), opex, quad: opex && +d.slice(5, 7) % 3 === 0, pre: mtnSkip(d, n) === 1, post: !!p && mtnSkip(p, d) === 1 };
  });
  return out;
}
const mtnMean = a => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : null);
// rets = [{d, r(%)}] 와 tags → 묶음마다 {key, name, on, off, gap, half}. on·off = {m, k, p, med, ci, mean}, half = 앞·뒤 절반의 오른 비율 차이
function mtnCalc(rets, tags, F) {
  const W = (k, n) => { const c = F.wilson(k, n); return c ? [c.lo, c.hi] : null; }, R = rets.filter(x => tags[x.d]);
  const grp = L => Object.assign(F.grp(L, W), { mean: mtnMean(L) });
  const cut = (L, key) => [grp(L.filter(x => tags[x.d][key]).map(x => x.r)), grp(L.filter(x => !tags[x.d][key]).map(x => x.r))];
  const h = R.length >> 1;
  return { n: R.length, all: grp(R.map(x => x.r)), rows: MTN_KINDS.map(([key, name]) => {
    const [on, off] = cut(R, key);
    return { key, name, on, off, gap: F.gap(on, off), half: [R.slice(0, h), R.slice(h)].map(L => { const [a, b] = cut(L, key); return a.m && b.m ? a.p - b.p : null; }) };
  }) };
}
// 오늘(미국 날짜)부터 다음 차례: {turn: [첫날, 끝날], opex: [월요일 뒤 첫 거래일, 마지막 거래일, 분기인가], hol: 휴장일}
function mtnNext(today, open) {
  const L = []; for (let d = mtnShift(today, -10); L.length < 110; d = mtnShift(d, 1)) if (open(d)) L.push(d);
  const T = mtnTag(L, open), run = key => { const i = L.findIndex(d => d >= today && T[d][key]); if (i < 0) return null; let a = i, b = i; while (a > 0 && T[L[a - 1]][key]) a--; while (b + 1 < L.length && T[L[b + 1]][key]) b++; return [L[a], L[b]]; };
  let hol = null; for (let d = today, i = 0; i < 150 && !hol; i++, d = mtnShift(d, 1)) if (mtnWeekday(d) && !open(d)) hol = d;
  const o = run("opex"); return { turn: run("turn"), opex: o && o.concat(T[o[0]].quad), hol };
}
// 일봉(오래된 것이 앞) → [{d, a: |등락률| %, size, vol}]. size · vol = 바로 앞 MTN_BASE 거래일 평균보다 몇 % 큰가(+) 작은가(−). skip = 뺄 날(Set, 실적 반영일)
function mtnBusy(rows, skip) {
  const R = (Array.isArray(rows) ? rows : []).filter(x => x && !x.live && isFinite(x.c) && x.c > 0), out = [], A = [], V = [], mean = L => L.slice(-MTN_BASE).reduce((s, v) => s + v, 0) / MTN_BASE;
  for (let i = 1; i < R.length; i++) {
    const d = R[i].d, a = Math.abs(R[i].c / R[i - 1].c - 1) * 100, v = R[i].v; if ((skip && skip.has(d)) || !(v > 0)) continue;
    if (A.length >= MTN_BASE) { const ma = mean(A), mv = mean(V); if (ma > 0) out.push({ d, a, size: (a / ma - 1) * 100, vol: (v / mv - 1) * 100 }); }
    A.push(a); V.push(v);
  }
  return out;
}
// 묶음이 몇 번 있었나(이어진 날은 한 번). days = 모든 거래일, has = 센 날의 Set
function mtnRuns(days, tags, key, has) { let n = 0, seen = false; days.forEach(d => { if (!tags[d] || !tags[d][key]) seen = false; else if (!seen && has.has(d)) { n++; seen = true; } }); return n; }
// 두 평균의 차이(묶음 − 나머지)의 95% 구간: MTN_BLOCK 거래일씩 이어서(끝은 처음으로 이어짐) 다시 뽑기. L = [[묶음인가, 값]] 날짜순
function mtnBoot(L, rng) {
  const n = L.length, h = MTN_BLOCK; if (n < 3 * h) return null;
  const Q = [0, 1, 2, 3].map(() => new Float64Array(n + h + 1)); for (let i = 0; i < n + h; i++) { const [on, y] = L[i % n]; [on ? 1 : 0, on ? y : 0, on ? 0 : 1, on ? 0 : y].forEach((v, k) => { Q[k][i + 1] = Q[k][i] + v; }); }
  const out = []; for (let b = 0; b < MTN_BOOT; b++) { const t = [0, 0, 0, 0]; for (let c = 0; c < n;) { const p = Math.floor(rng() * n), w = Math.min(h, n - c); for (let k = 0; k < 4; k++) t[k] += Q[k][p + w] - Q[k][p]; c += w; } if (t[0] > 0.5 && t[2] > 0.5) out.push(t[1] / t[0] - t[3] / t[2]); }
  if (out.length < MTN_BOOT * 0.9) return null; out.sort((a, b) => a - b); const q = p => { const i = p * (out.length - 1), l = Math.floor(i), u = Math.ceil(i); return out[l] + (out[u] - out[l]) * (i - l); }; return [q(0.025), q(0.975)];
}
// list = mtnBusy 의 결과, what = "size"|"vol" → 묶음마다 {key, name, on, off, runs, gap, half, ci}. on·off = {m, k(평소보다 컸던 날), mean, med, a(평균 |등락률|)}. rng() = 난수 만드는 함수(없으면 구간을 내지 않음)
function mtnBusyCalc(list, what, days, tags, med, rng) {
  const L = list.filter(x => tags[x.d]), has = new Set(L.map(x => x.d)), h = L.length >> 1;
  const grp = G => ({ m: G.length, k: G.filter(x => x[what] > 0).length, mean: mtnMean(G.map(x => x[what])), med: med(G.map(x => x[what])), a: mtnMean(G.map(x => x.a)) });
  return { n: L.length, rows: MTN_KINDS.map(([key, name]) => {
    const cut = P => { const on = grp(P.filter(x => tags[x.d][key])), off = grp(P.filter(x => !tags[x.d][key])); return { on, off, gap: on.m && off.m ? on.mean - off.mean : null }; }, { on, off, gap } = cut(L), runs = mtnRuns(days, tags, key, has);
    return { key, name, on, off, gap, runs, half: [L.slice(0, h), L.slice(h)].map(P => cut(P).gap), ci: rng && runs >= MTN_RUNS && gap != null ? mtnBoot(L.map(x => [tags[x.d][key], x[what]]), rng()) : null };
  }) };
}
// 일찍 끝난 날을 넣은 셈 a 와 뺀 셈 b(둘 다 mtnBusyCalc 의 결과) → 그날이 들어 있던 묶음마다 {key, name, n: 빠진 날, a, b, was, now}. was·now = 구간에 0이 없었나(구간이 없으면 null)
function mtnShortCmp(a, b, list, tags, later) {
  const far = x => (x.ci ? x.ci[0] > 0 || x.ci[1] < 0 : null), S = list.filter(x => mtnShort(x.d, later));
  return a.rows.map((x, i) => ({ key: x.key, name: x.name, n: S.filter(y => tags[y.d] && tags[y.d][x.key]).length, a: x, b: b.rows[i], was: far(x), now: far(b.rows[i]) })).filter(x => x.n);
}
if (typeof module !== "undefined") module.exports = { mtnShort, mtnShortCmp, MTN_KINDS, mtnThirdFri, mtnSkip, mtnTag, mtnCalc, mtnNext, mtnBusy, mtnRuns, mtnBoot, mtnBusyCalc };

if (typeof document !== "undefined" && typeof window !== "undefined") (function () {
  let span = 0, kind = "turn", view = "dir", early = 0; const E = { st: "idle", j: null }; const B = "#chartMtn", DOW = ["일", "월", "화", "수", "목", "금", "토"];
  const sign = v => (v < 0 ? "\u2212" : "+"), pct = v => (Math.abs(v) < 0.005 ? "" : sign(v)) + Math.abs(v).toFixed(2) + "%", per = v => (v * 100).toFixed(0) + "%";
  const pp = v => { const n = Math.round(Math.abs(v) * 100); return (n ? sign(v) : "") + n; }, md = d => +d.slice(5, 7) + "/" + +d.slice(8) + "(" + DOW[mtnDow(d)] + ")", tone = v => (v > 0 ? "up" : v < 0 ? "down" : "");
  const add = (to, tag, text, c) => { const x = document.createElement(tag); if (c) x.className = c; if (text != null) x.textContent = text; to.appendChild(x); return x; };
  const open = d => (typeof isTradingDay === "function" ? isTradingDay(d) : mtnWeekday(d));
  const F = () => ({ wilson: wkdWilson, grp: epaGrp, gap: epaGap });
  // 같은 일봉이면 다시 세지 않는다(종목을 바꿀 때마다 관심종목 전체를 세지 않게). 마지막 날 · 종가 · 줄 수 · 기간이 바뀌면 새로 센다
  const memo = new WeakMap();
  function calc(rows) { const e = rows[rows.length - 1] || {}, f = rows[0] || {}, k = [span, rows.length, f.d, f.c, e.d, e.c].join("|"), m = memo.get(rows) || {}; if (!m[k]) { m[k] = count(rows); memo.set(rows, m); } return m[k]; }
  function count(rows) { const all = mvReturns(rows), days = rows.filter(x => x && !x.live && isFinite(x.c) && x.c > 0).map(x => x.d), R = span ? all.slice(-span) : all; return R.length < MTN_MIN ? { short: R.length } : Object.assign(mtnCalc(R, mtnTag(days, open), F()), { from: R[0].d, to: R[R.length - 1].d }); }
  function make() {
    const st = document.createElement("style");
    st.textContent = B + "{align-items:stretch}" + B + " .wbtn{align-self:flex-start}" + B + " .seg{align-self:flex-start;background:var(--bg);max-width:100%;overflow-x:auto}" + B + " .seg button{min-height:40px;white-space:nowrap}"
      + B + " .mtr{padding:8px 0;border-top:1px solid var(--line);display:grid;grid-template-columns:minmax(0,1fr) auto;gap:2px 10px;font-size:13px}" + B + " .mtr b{font-weight:600}" + B + " .mtr .num{text-align:right}" + B + " .mtr small{grid-column:1/-1;font-size:12px;color:var(--soft);line-height:1.5}" + B + " .mtr small.diff{color:var(--ma5)}"
      + B + " table{width:100%;border-collapse:collapse;font-size:12.5px}" + B + " th," + B + " td{padding:7px 2px;border-top:1px solid var(--line);text-align:right;white-space:nowrap}" + B + " th{font-size:11.5px;font-weight:400;color:var(--muted);border-top:0}" + B + " th:first-child," + B + " td:first-child{text-align:left}" + B + " tr.me td:first-child{font-weight:700}" + B + " td small{color:var(--muted);font-size:11px}";
    document.head.appendChild(st);
    const box = document.createElement("section"); box.id = "chartMtn"; box.className = "cdd"; box.setAttribute("aria-label", "월말 · 만기 주 · 휴장 앞뒤");
    box.addEventListener("click", e => { const b = e.target.closest("button[data-mtn],button[data-mtk],button[data-mtv],button[data-mte]"); if (!b) return; let q; if (b.dataset.mte) { early = +b.dataset.mte; q = '[data-mte="' + early + '"]'; } else if (b.dataset.mtv) { view = b.dataset.mtv; q = '[data-mtv="' + view + '"]'; } else if (b.dataset.mtk) { kind = b.dataset.mtk; q = '[data-mtk="' + kind + '"]'; } else { span = +b.dataset.mtn; q = '[data-mtn="' + span + '"]'; } paint(); const f = box.querySelector(q); if (f) f.focus({ preventScroll: true }); });
    return box;
  }
  function seg(to, label, list, key, cur) { const s = add(to, "div", null, "seg"); s.setAttribute("role", "group"); s.setAttribute("aria-label", label); list.forEach(([t, v]) => { const x = add(s, "button", t); x.type = "button"; x.dataset[key] = String(v); x.setAttribute("aria-pressed", String(v === cur)); }); }
  function when(box) {
    if (typeof zoneParts !== "function") return;
    const t = zoneParts(new Date(), "America/New_York").ymd, N = mtnNext(t, open), bits = [], on = r => (t >= r[0] && t <= r[1] ? " 지금" : "");
    if (N.turn) bits.push("월말 · 월초 " + md(N.turn[0]) + " ~ " + md(N.turn[1]) + on(N.turn));
    if (N.opex) bits.push((N.opex[2] ? "분기 만기 주 " : "만기 주 ") + md(N.opex[0]) + " ~ " + md(N.opex[1]) + on(N.opex));
    if (N.hol) bits.push("휴장 " + md(N.hol) + (N.hol === t ? " 오늘" : ""));
    if (bits.length) add(box, "p", "다음 차례(미국 날짜): " + bits.join(" · "));
  }
  // 실적 발표일은 earnmove.js 가 받은 것을 같이 쓴다. 흔들림 · 거래량을 처음 누를 때만 기다린다
  function needEarn() { if (E.st !== "idle") return; if (typeof window.emvDays !== "function" || typeof emvMoves !== "function") { E.st = "failed"; return; } E.st = "wait"; window.emvDays().then(j => { E.j = j; E.st = "ok"; }, () => { E.st = "failed"; }).then(() => { try { if (view !== "dir") paint(); } catch (e) { /* 다음에 그릴 때 다시 */ } }); }
  const itemOf = s => (E.j && Object.prototype.hasOwnProperty.call(E.j.items, s) ? E.j.items[s] : null);
  const busyMemo = new WeakMap();
  const later = () => (typeof US_EARLY_CLOSE !== "undefined" ? US_EARLY_CLOSE : null);
  // no = 1 이면 일찍 끝난 날을 빼고 센다
  function busy(s, boot, no) {
    const rows = books[s].rows, e = rows[rows.length - 1] || {}, f = rows[0] || {}, k = [view, span, boot, no, E.st, rows.length, f.d, f.c, e.d, e.c, e.v].join("|"), m = busyMemo.get(rows) || {}; if (m[k]) return m[k];
    const it = itemOf(s), days = rows.filter(x => x && !x.live && isFinite(x.c) && x.c > 0).map(x => x.d), skip = new Set(it ? emvMoves(it.days, rows, 999).filter(x => !x.wait).map(x => x.day) : []), short = days.filter(d => mtnShort(d, later()) && !skip.has(d));
    const from = span && days.length > span ? days[days.length - span] : "", L = mtnBusy(rows, no ? new Set([...skip, ...short]) : skip).filter(x => x.d >= from), T = mtnTag(days, open);
    m[k] = L.length < MTN_MIN ? { short: L.length } : Object.assign(mtnBusyCalc(L, view, days, T, epaMed, boot && typeof vsdRng === "function" ? () => vsdRng(20261226) : null), { from: L[0].d, to: L[L.length - 1].d, cut: [...skip].filter(d => d >= L[0].d).length, known: !!it || books[s].type === "etf", L, T, shut: short.filter(d => d >= L[0].d) });
    busyMemo.set(rows, m); return m[k];
  }
  const big = v => { const n = Math.round(Math.abs(v)); return (n ? sign(v) : "") + n; };
  // 일찍 끝난 날을 넣었을 때와 뺐을 때를 나란히: 그날이 들어 있던 묶음만
  function shortPart(box, sym, noun) {
    const a = busy(sym, true, 0), b = busy(sym, true, 1); if (a.short != null || b.short != null) return;
    if (!a.shut.length) { add(box, "p", "센 기간에 오후 1시에 일찍 끝난 날이 없습니다."); return; }
    const C = mtnShortCmp(a, b, a.L, a.T, later()), names = L => L.map(x => x.name).join(" · "), gone = C.filter(x => x.was && x.now === false), stay = C.filter(x => x.was && x.now), came = C.filter(x => x.was === false && x.now), few = C.filter(x => x.was != null && x.now == null);
    add(box, "p", "센 기간에 일찍 끝난 날은 " + a.shut.length + "일(" + a.shut.map(d => d.slice(2).replace(/-/g, "/")).join(" · ") + ")입니다.");
    const say = []; if (gone.length) say.push(names(gone) + ": 그날들을 빼면 나머지 날과 " + noun + "이 달랐다고 말할 수 없습니다."); if (stay.length) say.push(names(stay) + ": 그날들을 빼도 차이가 남습니다."); if (came.length) say.push(names(came) + ": 그날들을 빼면 차이의 구간에 0이 없어집니다(우연일 수 있음)."); if (few.length) say.push(names(few) + ": 그날들을 빼면 " + MTN_RUNS + "번이 안 돼 구간을 내지 않습니다.");
    if (!say.length && C.some(x => x.was === false)) say.push("그날들을 넣으나 빼나 나머지 날과 " + noun + "이 달랐다고 말할 수 없습니다."); if (say.length) add(box, "p", say.join(" "), gone.length || stay.length || came.length ? "cddw" : "cddq");
    if (!C.length) return;
    const tb = add(box, "table"), hd = add(add(tb, "thead"), "tr"), bd = add(tb, "tbody"), ci = x => (x.ci ? big(x.ci[0]) + " ~ " + big(x.ci[1]) : "표본 부족"); ["묶음(뺀 날)", "넣고", "빼고"].forEach(t => add(hd, "th", t));
    C.forEach(x => { const tr = add(bd, "tr"); add(add(tr, "td", x.name + " "), "small", x.n + "일"); [x.a, x.b].forEach(y => { const c = add(tr, "td", y.on.m ? big(y.on.mean) + "%" : "—", "num"); add(c, "br"); add(c, "small", y.on.m ? "차이 " + ci(y) : ""); }); });
    add(box, "small", "위 숫자는 평소보다 평균 몇 % 컸나, \"차이\"는 나머지 날과의 차이(%p)의 95% 구간입니다. 일찍 끝난 날이 들어 있던 묶음만 적었습니다.");
  }
  function paintBusy(box, sym) {
    const vol = view === "vol", noun = vol ? "거래량" : "흔들림", head = () => { seg(box, "센 기간", MTN_SPANS, "mtn", span); };
    needEarn(); if (E.st === "wait") { add(box, "p", "실적 발표일을 불러오는 중입니다."); return; }
    const S = busy(sym, true, early); if (S.short != null) { head(); add(box, "p", "표본 부족: 센 거래일이 " + S.short + "일뿐입니다(" + MTN_MIN + "일 이상이어야 셉니다).", "cddw"); return; }
    const G = S.rows.filter(x => x.ci), out = x => x.ci && (x.ci[0] > 0 || x.ci[1] < 0), diff = G.filter(out);
    add(box, "p", !G.length ? "아직 묶음이 몇 번 없어 나머지 날과 " + noun + "이 달랐는지 말할 수 없습니다(표본 부족)."
      : diff.length ? "나머지 날과 " + noun + "이 달랐던 묶음: " + diff.map(x => x.name + " " + big(x.on.mean) + "%(나머지 " + big(x.off.mean) + "%)").join(" · ") + ". 묶음 " + G.length + "개를 한꺼번에 본 것이라 우연일 수 있습니다."
        : "잴 수 있는 묶음 " + G.length + "개 모두 나머지 날과 " + noun + "이 달랐다고 말할 수 없습니다(차이의 95% 구간에 0이 들어 있음).", diff.length ? "cddw" : "cddq");
    head(); when(box);
    seg(box, "오후 1시에 일찍 끝난 날", [["일찍 끝난 날 넣고", 0], ["빼고 셈", 1]], "mte", early); shortPart(box, sym, noun);
    add(box, "p", (vol ? "숫자는 그날 거래량" : "숫자는 그날 오르내린 폭(방향은 안 봄)") + "이 바로 앞 20거래일 평균보다 얼마나 컸나(+) 작았나(\u2212)입니다.");
    if (S.cut) add(box, "p", "실적 발표가 반영된 " + S.cut + "일은 뺐습니다.");
    if (!S.known) add(box, "p", E.st === "failed" ? "실적 발표일 파일을 읽지 못해 실적이 반영된 날을 빼지 못했습니다." : "이 종목은 실적 발표일을 몰라 그날을 빼지 못했습니다.", "cddw");
    const wrap = add(box, "div");
    S.rows.forEach(x => {
      const r = add(wrap, "div", null, "mtr"), o = x.on; add(r, "b", x.name); if (!o.m) { add(r, "span", "없음", "num"); return; }
      add(r, "span", "평소보다 평균 " + big(o.mean) + "%", "num");
      add(r, "small", x.runs + "번, " + o.m + "일 · 가운데 값 " + big(o.med) + "% · 평소보다 컸던 날 " + per(o.k / o.m) + (vol ? "" : " · 하루 평균 폭 " + o.a.toFixed(2) + "%"));
      add(r, "small", "나머지 날은 " + big(x.off.mean) + "% · 가운데 값 " + big(x.off.med) + "% · " + per(x.off.k / x.off.m) + (vol ? "" : " · " + x.off.a.toFixed(2) + "%"));
      if (x.ci) add(r, "small", "차이 " + big(x.gap) + "%p (95% 구간 " + big(x.ci[0]) + " ~ " + big(x.ci[1]) + ")" + (x.half.every(v => v != null) ? " · 앞 절반 " + big(x.half[0]) + ", 뒤 절반 " + big(x.half[1]) : ""), out(x) ? "diff" : "");
      else add(r, "small", x.runs < MTN_RUNS ? "표본 부족(" + MTN_RUNS + "번 미만) — 구간을 내지 않음" : "구간을 내지 못함");
    });
    add(box, "b", "관심종목마다"); seg(box, "볼 묶음", MTN_KINDS.map(([k, t]) => [t, k]), "mtk", kind);
    const tb = add(box, "table"), hd = add(add(tb, "thead"), "tr"), bd = add(tb, "tbody"), few = [], no = []; ["종목", "그날들", "나머지", "컸던 날"].forEach(t => add(hd, "th", t));
    (typeof stripOrder === "function" ? stripOrder() : Object.keys(books)).forEach(s => {
      if (!books[s] || !books[s].rows) return; const c = s === sym ? S : busy(s, false, early); if (c.short != null) { few.push(s); return; } if (!c.known) no.push(s);
      const x = c.rows.find(y => y.key === kind), tr = add(bd, "tr", null, s === sym ? "me" : ""); add(tr, "td", s); if (!x.on.m) { ["—", "—", "—"].forEach(t => add(tr, "td", t)); return; }
      add(tr, "td", big(x.on.mean) + "%", "num"); add(tr, "td", big(x.off.mean) + "%", "num"); const u = add(tr, "td", per(x.on.k / x.on.m) + " ", "num"); add(u, "small", x.on.k + "/" + x.on.m);
    });
    if (few.length) add(box, "p", few.join(" · ") + " 은 " + MTN_MIN + "거래일이 안 돼 뺐습니다.", "cddw");
    if (no.length && E.st !== "failed") add(box, "p", no.join(" · ") + " 은 실적 발표일을 몰라 그날이 들어 있습니다.", "cddw");
    add(box, "small", "관심종목 목록 순서이며 순위가 아닙니다. 같은 날을 센 것이라 종목끼리 서로 독립이 아닙니다. 이어진 날은 한 번으로 셉니다. 흔들림과 거래량은 며칠씩 이어지는 버릇이 있어, 구간은 21거래일씩 묶어 1,000번 다시 뽑아 냈습니다. "
      + (early ? "오후 1시에 일찍 끝나는 날은 세는 날과 앞 20거래일 평균에서 모두 뺐습니다. " : "휴장 앞날 · 다음 날에는 오후 1시에 일찍 끝나는 날이 섞여 거래량이 적게 나올 수 있습니다. ") + "평소 = 바로 앞 20거래일의 평균(그날 자신과 실적 반영일은 뺌). 묶음의 뜻은 \"방향\" 보기 아래 설명과 같습니다. "
      + "센 날 " + S.from + " ~ " + S.to + ", 저장된 확정 일봉(분할 조정, 배당 미반영) 기준. 지난 기록을 나눠 센 것일 뿐 다음 차례에 얼마나 흔들릴지나 방향을 말하지 않으며, 매수·매도 추천이 아닙니다.");
  }
  function paint() {
    if (typeof books === "undefined" || typeof state === "undefined") return;
    const after = ["chartWkd", "chartStk", "chartDca", "chartKrw", "chartEm", "chartMv", "chartUd", "chartMon", "chartDd"].map(i => document.getElementById(i)).find(Boolean); if (!after || !after.parentNode) return;
    const box = document.getElementById("chartMtn") || make(); if (after.nextElementSibling !== box) after.after(box);
    const sym = state.sym, b = sym ? books[sym] : null; if (!b || !b.rows || typeof mvReturns !== "function" || typeof epaGrp !== "function" || typeof wkdWilson !== "function") { box.hidden = true; return; }
    box.hidden = false; box.textContent = ""; add(box, "b", "월말 · 만기 주 · 휴장 앞뒤 · " + sym); seg(box, "볼 값", MTN_VIEWS, "mtv", view);
    if (view !== "dir" && typeof epaMed === "function") { paintBusy(box, sym); return; }
    const S = calc(b.rows);
    if (S.short != null) { seg(box, "센 기간", MTN_SPANS, "mtn", span); add(box, "p", "표본 부족: 센 거래일이 " + S.short + "일뿐입니다(" + MTN_MIN + "일 이상이어야 셉니다).", "cddw"); return; }
    const G = S.rows.filter(x => x.gap), diff = G.filter(x => !x.gap.zero);
    add(box, "p", !G.length ? "아직 날 수가 적어 나머지 날과 달랐는지 말할 수 없습니다(표본 부족)."
      : diff.length ? "나머지 날과 오른 날 비율이 달랐던 묶음: " + diff.map(x => x.name + " " + per(x.on.p) + "(나머지 " + per(x.off.p) + ")").join(" · ") + ". 묶음 " + G.length + "개를 한꺼번에 본 것이라 우연일 수 있습니다."
        : "묶음 " + G.length + "개 모두 나머지 날과 오른 날 비율이 달랐다고 말할 수 없습니다(차이의 95% 구간에 0이 들어 있음).", diff.length ? "cddw" : "cddq");
    seg(box, "센 기간", MTN_SPANS, "mtn", span); when(box);
    if (span && S.n < span) add(box, "p", "시세가 짧아 " + S.n + "거래일만 셌습니다.", "cddw");
    const wrap = add(box, "div");
    S.rows.forEach(x => {
      const r = add(wrap, "div", null, "mtr"), o = x.on; add(r, "b", x.name);
      if (!o.m) { add(r, "span", "없음", "num"); return; }
      add(r, "span", "하루 평균 " + pct(o.mean), "num " + tone(o.mean));
      add(r, "small", o.m + "일 중 " + o.k + "일 오름(" + per(o.p) + ") · 가운데 값 " + pct(o.med) + " · 나머지 날 " + per(x.off.p) + ", 평균 " + pct(x.off.mean));
      if (x.gap) add(r, "small", "비율 차이 " + pp(x.gap.g) + "%p (95% 구간 " + pp(x.gap.lo) + " ~ " + pp(x.gap.hi) + ")" + (x.half.every(v => v != null) ? " · 앞 절반 " + pp(x.half[0]) + ", 뒤 절반 " + pp(x.half[1]) : ""), x.gap.zero ? "" : "diff");
      else add(r, "small", "표본 부족(10일 미만) — 구간을 내지 않음");
    });
    add(box, "b", "관심종목마다"); seg(box, "볼 묶음", MTN_KINDS.map(([k, t]) => [t, k]), "mtk", kind);
    const tb = add(box, "table"), hd = add(add(tb, "thead"), "tr"), bd = add(tb, "tbody"), few = []; ["종목", "그날들 평균", "나머지 평균", "오른 날"].forEach(t => add(hd, "th", t));
    (typeof stripOrder === "function" ? stripOrder() : Object.keys(books)).forEach(s => {
      const k = books[s]; if (!k || !k.rows) return; const c = s === sym ? S : calc(k.rows); if (c.short != null) { few.push(s); return; }
      const x = c.rows.find(y => y.key === kind), tr = add(bd, "tr", null, s === sym ? "me" : ""); add(tr, "td", s);
      if (!x.on.m) { ["—", "—", "—"].forEach(t => add(tr, "td", t)); return; }
      add(tr, "td", pct(x.on.mean), "num " + tone(x.on.mean)); add(tr, "td", pct(x.off.mean), "num"); const u = add(tr, "td", per(x.on.p) + " ", "num"); add(u, "small", x.on.k + "/" + x.on.m);
    });
    if (few.length) add(box, "p", few.join(" · ") + " 은 " + MTN_MIN + "거래일이 안 돼 뺐습니다.", "cddw");
    add(box, "small", "관심종목 목록 순서이며 순위가 아닙니다. 같은 날을 센 것이라 종목끼리 서로 독립이 아닙니다. "
      + "월말 · 월초 = 달의 마지막 거래일과 다음 달 첫 3거래일. 만기 주 = 월간 옵션이 끝나는 셋째 금요일이 든 월~금, 분기 만기 주 = 그중 3 · 6 · 9 · 12월(선물도 함께 끝남). 휴장 앞날 · 다음 날 = 평일 하루가 휴장이라 빠진 바로 앞 · 뒤 거래일(주말만 낀 날은 아님). 한 날이 두 묶음에 들 수 있습니다. "
      + "하루 = 전일 종가 대비 그날 종가, 오른 날 = 0.00% 보다 오른 날. 센 날 " + S.from + " ~ " + S.to + ", 저장된 확정 일봉 종가(분할 조정, 배당 미반영) 기준. 지난 기록을 날짜로 나눠 센 것일 뿐 다음 차례의 방향이나 확률이 아니며, 매수·매도 추천이 아닙니다.");
  }
  // app.js 의 render() 가 부르는 paintChartMon(weekday.js 까지 감싼 것) 뒤에 이어서 그린다
  if (typeof window.paintChartMon === "function") { const prev = window.paintChartMon; window.paintChartMon = function () { try { prev(); } finally { try { paint(); } catch (e) { /* 이 칸이 실패해도 차트는 그대로 */ } } }; }
})();
