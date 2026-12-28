// movesize.js — 차트 탭 "오늘 움직임, 평소와 견주면" 칸 (2026-12-22 개발 작업).
// 지금 보는 종목의 이번 등락률이 그 종목의 지난 하루 등락률(절댓값)들 가운데 얼마나 큰 편인지 센다: 평소 하루(가운데 값)의 몇 배인지, 이만큼 이상 움직인 날이 며칠이었는지, 크기별 날 수 막대.
// 이번 움직임 = watchnow.js 가 받아 둔 지금 가격의 등락률(6시간 안), 없으면 저장된 마지막 거래일의 등락률. 커넥터를 새로 부르지 않는다. 그날 자신은 비교 대상에서 뺀다.
// 지난 기록을 세기만 한다 — 방향·확률·예측·점수·매수·매도 판단을 만들지 않는다. 글자는 textContent 로만 넣는다.
// (2026-12-25 개발 작업) "시장 몫 · 종목 몫": 그날 등락률 = 베타 × QQQ 등락률(시장 몫) + 나머지(종목 몫). 베타는 그날을 뺀 직전 60거래일로만 잰다(뒷날 자료를 쓰지 않음).
//   종목 몫이 평소의 몇 배인지는 지난 날마다 똑같이 "그날 앞 60거래일 베타"로 구한 나머지와 견준다. 셈은 betaroll.js 의 btrPair·btrStat 을 그대로 쓴다(그 파일이 없으면 이 부분만 빠진다).
//   나눈 것은 산수일 뿐 원인이 아니다 — 업종 전체가 움직인 몫도 종목 몫에 들어간다. 지금 가격은 두 종목 모두 "전일 종가 대비"이고 받은 시각 차이가 30분 안일 때만 쓴다.
// (2026-12-25 09시) 기준 고르기: QQQ(나스닥 100) 말고 SOXX(반도체 ETF)로도 나눈다 — 그때는 "시장 몫"을 "반도체 몫"으로 적는다. 고른 기준은 차트 탭 칸과 비교 탭 표(mvpcmp.js)가 함께 쓴다(기기 저장 "mvp-base").
//   SOXX 종가 = data/lev_base.json + "이어 보기"(dayfill.js)로 받은 날(겹치는 3거래일 종가가 같을 때만). QQQ 일봉의 마지막 날보다 뒤는 쓰지 않는다.
// (2026-12-25 09시 40분쯤) "셋으로": 시장 몫(QQQ) · 반도체만의 몫(SOXX 가 나스닥과 함께 움직인 몫을 뺀 나머지) · 종목 몫. 짝(pairs)에 c(그날 SOXX 등락)가 있으면 mvpOne 이 셋으로 나눈다. 시장 몫은 둘로 나눌 때와 꼭 같다.
// compare.js(cmpDdRows·cddGoTo)·updown.js 다음에 불러온다. mvPickN·mvMed·mvReturns·mvSubject·mvSize·mvBins 는 node 로 테스트할 수 있다.
const MV_CHOICES = [126, 252, 0], MV_MIN = 60, MV_KEEP = 6 * 3600000, MV_SHORT = 20;   // 표시용 관습값(60일 미만이면 세지 않음)
const mvPickN = v => (MV_CHOICES.indexOf(+v) >= 0 && v !== null && v !== "" ? +v : 252);
function mvMed(a) { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; }
// 확정 일봉 → [{d, r(%)}] (오래된 날이 앞). 확정 전 봉(live)과 이상한 값은 뺀다
function mvReturns(rows) {
  const R = (Array.isArray(rows) ? rows : []).filter(x => x && !x.live && typeof x.d === "string" && isFinite(x.c) && x.c > 0), out = [];
  for (let i = 1; i < R.length; i++) out.push({ d: R[i].d, r: (R[i].c / R[i - 1].c - 1) * 100 });
  return out;
}
// 이번 움직임을 고른다. g = watchNowGet 의 {price, at, live, pct, basis}, day = g.at 의 미국 날짜, session = "정규장" 등
// 돌려주는 past = 비교할 지난 날들(이번 움직임이 들어 있는 날과 그 뒤는 뺌)
function mvSubject(rets, g, now, day, session) {
  if (g && g.pct != null && isFinite(g.pct) && g.at > 0 && now - g.at <= MV_KEEP && Math.abs(g.pct) <= 40) {
    const whole = g.basis === "전일 종가 대비";   // 하루 움직임. "정규장 종가 대비"면 시간외 몫만이라 하루 전체와 바로 견줄 수 없다
    return { now: true, r: g.pct, at: g.at, live: !!g.live, whole, open: whole && session !== "애프터마켓" && session !== "야간", session, past: whole ? rets.filter(x => x.d < day) : rets.slice() };
  }
  if (!rets.length) return null;
  const last = rets[rets.length - 1];
  return { now: false, r: last.r, d: last.d, whole: true, open: false, past: rets.slice(0, -1) };
}
// 지난 n 일(0 이면 전체)과 견준다
function mvSize(past, r, n) {
  const P = n ? past.slice(-n) : past.slice(), abs = P.map(x => Math.abs(x.r)), a = Math.abs(r);
  const out = { days: P.length, from: P.length ? P[0].d : null, to: P.length ? P[P.length - 1].d : null, r, a };
  if (P.length < MV_MIN) return Object.assign(out, { short: true });
  const med = mvMed(abs), ge = abs.filter(x => x >= a).length;
  let last = null; for (let i = P.length - 1; i >= 0; i--) if (abs[i] >= a) { last = P[i]; break; }
  return Object.assign(out, { short: false, med, med20: mvMed(abs.slice(-MV_SHORT)), times: med > 0 ? a / med : null, ge, less: (P.length - ge) / P.length * 100,
    same: P.filter(x => Math.abs(x.r) >= a && (r < 0 ? x.r < 0 : x.r > 0)).length, last, bins: mvBins(abs, a, med) });
}
// 크기별 날 수: 평소(가운데 값)에 맞춰 칸 너비를 0.5·1·2·3·5% 중에서 고르고 6칸(마지막 칸은 그 이상 전부)
function mvBins(abs, a, med) {
  const w = [0.5, 1, 2, 3, 5].find(x => x >= med * 0.7) || 5, K = 6, at = v => Math.min(K - 1, Math.floor(v / w + 1e-9)), c = new Array(K).fill(0);
  abs.forEach(v => { c[at(v)]++; });
  return c.map((n, i) => ({ lo: i * w, hi: i === K - 1 ? null : (i + 1) * w, n, me: i === at(a) }));
}
const MVP = { ref: "QQQ", chip: "SOXX", tri: "TRI", win: 60, few: 20, gap: 30 * 60000, days: 5 };   // win = 베타를 재는 거래일 수(betaroll.js 기본과 같음), few = 견줄 지난 날이 이보다 적으면 "표본 부족", gap = 두 가격 시각 차이 한도
// 저장된 SOXX 종가 closes([[날짜, 종가]], 오래된 것부터) 뒤에 이어 받은 일봉 got 을 붙이고 end(QQQ 마지막 날)까지만 → [{d, c}]. check = pbOverlapCheck(겹치는 3거래일 종가 대조). 대조가 안 맞으면 붙이지 않는다
function mvpChipRows(closes, got, end, check) {
  const R = (Array.isArray(closes) ? closes : []).filter(x => Array.isArray(x) && typeof x[0] === "string" && x[1] > 0).map(x => ({ d: x[0], c: x[1] })); if (!R.length) return [];
  let add = []; if (Array.isArray(got) && got.length && typeof check === "function") { const k = check(R, got); if (k && k.ok) add = k.append.map(x => ({ d: x.d, c: x.c })); }
  return R.concat(add).filter(x => x.d <= end);
}
const mvpWord = ref => (ref === MVP.chip ? "반도체 몫" : "시장 몫");
// 셋으로 나눌 짝: 종목 · QQQ · SOXX 모두에 있는 날만 → [{d, a, b, c}]. pair = btrPair. 세 종가의 앞날이 같도록 먼저 날을 맞춘다
function mvpTriPairs(rowsA, rowsQ, rowsC, pair) {
  const days = R => { const s = {}; R.forEach(x => { s[x.d] = 1; }); return s; }, inC = days(rowsC), inQ = days(rowsQ), A = rowsA.filter(x => inC[x.d] && inQ[x.d]), inA = days(A), c = {};
  pair(rowsC.filter(x => inA[x.d]), rowsQ).forEach(x => { c[x.d] = x.a; });
  return pair(A, rowsQ).filter(x => c[x.d] != null).map(x => ({ d: x.d, a: x.a, b: x.b, c: c[x.d] }));
}
// 둘로 나눈 값 o 에서 종목 몫을 다시 가른다. c = 그날 SOXX 등락. 같은 win 일로
//   ① SOXX 를 QQQ 에 맞춘 베타 → SOXX 가 나스닥과 따로 움직인 만큼 x = c − 베타 × b  ② 종목의 나머지를 그 "따로 움직인 만큼"에 맞춘 베타(cBeta) → 반도체만의 몫 = cBeta × x
//   두 값을 한꺼번에 맞춘 것(다중 회귀)과 같다. weak = cBeta 의 어림 범위에 0 이 들어감(함께 움직였다고 말하기 어려움)
function mvpTri(o, P, b, c, stat) {
  const W = P.slice(-MVP.win), k = stat(W.map(x => ({ a: x.c, b: x.b })), 0, W.length); if (k.beta == null) return null;
  const s = stat(W.map(x => ({ a: x.a - o.beta * x.b, b: x.c - k.beta * x.b })), 0, W.length); if (s.beta == null) return null;
  const x = c - k.beta * b, e = s.se == null ? null : 1.96 * s.se, chip = s.beta * x;
  return Object.assign(o, { c, cx: x, cBeta: s.beta, cLo: e == null ? null : s.beta - e, cHi: e == null ? null : s.beta + e, weak: e != null && s.beta - e <= 0 && s.beta + e >= 0, chip, own: o.own - chip });
}
// P = 그날 앞의 하루 등락 [{d, a(종목), b(QQQ)}] (비율, 오래된 날이 앞), a·b = 그날의 등락(비율), stat = btrStat. 자료가 모자라면 null
function mvpOne(P, a, b, stat, c) {   // c = 그날 SOXX 등락(셋으로 나눌 때만)
  if (P.length < MVP.win || !isFinite(a) || !isFinite(b) || (c != null && !isFinite(c))) return null;
  const s = stat(P, P.length - MVP.win, P.length); if (s.beta == null) return null;
  const e = s.se == null ? null : 1.96 * s.se, q = e == null ? null : [(s.beta - e) * b, (s.beta + e) * b].sort((x, y) => x - y);
  const o = { a, b, beta: s.beta, bLo: e == null ? null : s.beta - e, bHi: e == null ? null : s.beta + e, mkt: s.beta * b, own: a - s.beta * b, mLo: q && q[0], mHi: q && q[1], from: P[P.length - MVP.win].d, to: P[P.length - 1].d };
  return c == null ? o : mvpTri(o, P, b, c, stat);
}
// 그날의 나눔 + 지난 날들의 종목 몫(최근 win 일)과 견준 값
function mvpCalc(P, a, b, stat, c) {
  const now = mvpOne(P, a, b, stat, c); if (!now) return null;
  const past = []; for (let t = Math.max(MVP.win, P.length - MVP.win); t < P.length; t++) { const o = mvpOne(P.slice(0, t), P[t].a, P[t].b, stat, c == null ? null : P[t].c); if (o) past.push(Math.abs(o.own)); }
  if (past.length < MVP.few) return Object.assign(now, { n: past.length, few: true });
  const med = mvMed(past), x = Math.abs(now.own);
  return Object.assign(now, { n: past.length, few: false, med, times: med > 0 ? x / med : null, ge: past.filter(v => v >= x).length });
}
// 최근 k 거래일의 나눔(최신이 위)
function mvpDays(P, k, stat) { const out = []; for (let t = P.length - 1; t >= 0 && out.length < k; t--) { const o = mvpOne(P.slice(0, t), P[t].a, P[t].b, stat, P[t].c); if (!o) break; out.push(Object.assign({ d: P[t].d }, o)); } return out; }
// 지금 가격으로 나눌 수 있는지: 두 종목 모두 전일 종가 대비 · 같은 미국 날짜 · 6시간 안 · 시각 차이 30분 안. 안 되면 이유 글자
function mvpLive(g, q, now, dayOf) {
  const ok = x => x && x.pct != null && isFinite(x.pct) && Math.abs(x.pct) <= 40 && x.at > 0 && now - x.at <= MV_KEEP;
  if (!ok(g)) return "none"; if (!ok(q)) return "ref"; if (g.basis !== "전일 종가 대비" || q.basis !== "전일 종가 대비") return "after";
  return Math.abs(g.at - q.at) > MVP.gap || dayOf(g.at) !== dayOf(q.at) ? "gap" : "";
}
if (typeof module !== "undefined") module.exports = { mvPickN, mvMed, mvReturns, mvSubject, mvSize, mvBins, mvpOne, mvpCalc, mvpDays, mvpLive, mvpChipRows, mvpWord, mvpTriPairs, mvpTri, MVP, MV_MIN };

// 나눌 기준(QQQ · SOXX). 차트 탭 칸과 비교 탭 표가 함께 읽는다. rows() 가 비면 state() 로 까닭("" | "wait" | "bad")을 본다
if (typeof document !== "undefined" && typeof window !== "undefined") window.mvpRef = (function () {
  const KEY = "mvp-base"; let pick = MVP.ref, closes = null, busy = false, bad = false; const subs = [];
  try { const v = localStorage.getItem(KEY); if (v === MVP.chip || v === MVP.tri) pick = v; } catch (e) { /* 처음 값 QQQ */ }
  const tell = () => subs.forEach(f => { try { f(); } catch (e) { /* 한 칸이 실패해도 다른 칸은 그린다 */ } });
  const own = s => (typeof books !== "undefined" && books[s] && books[s].rows ? books[s].rows : null);
  function ask() {
    if (closes || busy || bad) return; busy = true;
    fetch("data/lev_base.json").then(r => { if (!r.ok) throw new Error(String(r.status)); return r.json(); }).then(j => { const e = Object.values((j && j.etfs) || {}).find(x => x && x.base === MVP.chip); if (!e || !Array.isArray(e.closes) || !e.closes.length) throw new Error("모양"); closes = e.closes; })
      .catch(() => { bad = true; }).then(() => { busy = false; tell(); });
  }
  function rows(ref) {
    const q = own(MVP.ref); if (ref !== MVP.chip || own(ref)) return own(ref) || [];
    if (!closes) { ask(); return []; }
    const got = typeof window.dyfGot === "function" ? window.dyfGot(MVP.chip) : null;
    return q && q.length ? mvpChipRows(closes, got, q[q.length - 1].d, typeof pbOverlapCheck === "function" ? pbOverlapCheck : null) : [];
  }
  function set(v) {
    if (v !== MVP.ref && v !== MVP.chip && v !== MVP.tri) return; pick = v; if (v !== MVP.ref) bad = false;   // 못 읽었을 때 다시 누르면 다시 읽는다
    try { localStorage.setItem(KEY, v); } catch (e) { /* 기억만 못 함 */ }
    // 지금 가격을 이미 받고 있을 때만 SOXX 도 바로 받는다(아니면 1분마다 받을 때 함께 온다)
    const live = again => { try { if (pick !== MVP.ref && window.watchNowState().at && !window.watchNowGet(MVP.chip) && !window.watchNowLoad() && again) setTimeout(() => live(false), 10500); } catch (e) { /* 저장된 날로 나눈다 */ } };   // 방금 받은 뒤(10초 안)면 조금 뒤 한 번만 더
    live(true);
    tell();
  }
  // 단추 줄. 누르면 두 탭의 칸이 함께 바뀐다
  function seg(id) {
    const g = document.createElement("div"); g.className = "seg"; if (id) g.id = id; g.setAttribute("role", "group"); g.setAttribute("aria-label", "나눌 기준");
    [[MVP.ref, "나스닥(QQQ)"], [MVP.chip, "반도체(SOXX)"], [MVP.tri, "셋으로"]].forEach(([v, n]) => { const b = document.createElement("button"); b.type = "button"; b.textContent = n; b.dataset.mvpb = v; b.setAttribute("aria-pressed", String(v === pick)); g.appendChild(b); });
    return g;
  }
  const late = R => { const q = own(MVP.ref); return R.length && q && q.length && R[R.length - 1].d < q[q.length - 1].d ? R[R.length - 1].d : ""; };   // SOXX 가 QQQ 보다 먼저 끝나면 그 마지막 날
  // 고른 단추(pick)와 시장 몫의 기준(now)은 다르다: "셋으로"면 now 는 QQQ 이고 tri 가 참. refs = 지금 가격이 함께 있어야 하는 기준들
  const base = () => (pick === MVP.chip ? MVP.chip : MVP.ref), refs = () => (pick === MVP.tri ? [MVP.ref, MVP.chip] : [base()]);
  return { now: base, pick: () => pick, tri: () => pick === MVP.tri, refs, set, rows, seg, late, state: () => (closes || own(MVP.chip) ? "" : bad ? "bad" : "wait"), on: f => subs.push(f), extra: () => (pick === MVP.ref ? [] : [MVP.chip]) };
})();

if (typeof document !== "undefined" && typeof window !== "undefined") (function () {
  let span = 252, key = ""; try { span = mvPickN(localStorage.getItem("chart-mv-n")); } catch (e) {}
  const pct = (v, k) => (v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(k == null ? 2 : k) + "%", spanName = n => (n === 126 ? "6개월" : n === 252 ? "1년" : "전체");
  const hm = ms => { const k = new Date(ms + 9 * 3600000), p = n => String(n).padStart(2, "0"); return p(k.getUTCHours()) + ":" + p(k.getUTCMinutes()); };
  const etDay = ms => { try { return new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(ms)); } catch (e) { return ""; } };
  const nowOf = sym => { try { return typeof window.watchNowGet === "function" ? window.watchNowGet(sym) : null; } catch (e) { return null; } };
  const keyOf = sym => { const g = nowOf(sym); const f = x => (x && Date.now() - x.at <= MV_KEEP ? x.at + "|" + x.price : ""); return sym + "|" + f(g) + "|" + mvpRef.pick() + "|" + mvpRef.refs().map(r => f(nowOf(r))).join("|"); };
  function make() {
    const st = document.createElement("style");
    st.textContent = "#chartMv{align-items:stretch}#chartMv .seg{align-self:flex-start;background:var(--bg)}#chartMv .seg button{min-height:36px}#chartMv .mvbig{font-size:15px;color:var(--ink);font-weight:500}"
      + "#chartMv .mvb{display:flex;flex-direction:column;gap:5px;margin:4px 0}#chartMv .mvr{display:grid;grid-template-columns:64px minmax(0,1fr) 46px;gap:8px;align-items:center;font-size:12.5px;color:var(--soft)}"
      + "#chartMv .mvr .num:last-child{text-align:right}#chartMv .mvt{height:12px;border-radius:4px;background:var(--bg);overflow:hidden}#chartMv .mvt i{display:block;height:100%;border-radius:4px;background:var(--muted)}"
      + "#chartMv .mvr.me{color:var(--ink);font-weight:600}#chartMv .mvr.me .mvt i{background:var(--ma20)}"
      + "#chartMv .mvh{font-size:13px;color:var(--ink);font-weight:600;margin-top:8px}#chartMv table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:12.5px;margin:2px 0}#chartMv th,#chartMv td{padding:7px 2px;text-align:right;border-bottom:1px solid var(--line);font-weight:500}"
      + "#chartMv tfoot th,#chartMv tfoot td{border-top:1px solid var(--muted);border-bottom:0;font-weight:600;color:var(--ink)}#chartMv tfoot td.up{color:var(--up)}#chartMv tfoot td.down{color:var(--down)}#chartMv th:first-child{text-align:left}#chartMv thead th{color:var(--muted);font-size:11.5px}#chartMv .mvs{display:grid;grid-template-columns:auto minmax(0,1fr);gap:4px 12px;width:100%;color:var(--soft)}#chartMv .mvs .num{font-size:15px;font-weight:600}#chartMv .mvs small{display:block}"
      + "@media (max-width:339.98px){#chartMv table td{font-size:12px;letter-spacing:-.03em}}";   // 2026-12-29 05:31 개발 작업: 320~339px 에서 "시장 몫 · 종목 몫" 표 합계 줄 숫자가 칸 밖으로(320px 2.9px · 페이지 가로 넘침) 나가던 것
    document.head.appendChild(st);
    const box = document.createElement("section"); box.id = "chartMv"; box.className = "cdd"; box.setAttribute("aria-label", "오늘 움직임을 평소와 견줌");
    box.addEventListener("click", e => { const r = e.target.closest("button[data-mvpb]"); if (r) { mvpRef.set(r.dataset.mvpb); const f = box.querySelector('[data-mvpb="' + mvpRef.pick() + '"]'); if (f) f.focus({ preventScroll: true }); return; }
      const b = e.target.closest("button[data-mvn]"); if (!b) return; span = mvPickN(b.dataset.mvn); try { localStorage.setItem("chart-mv-n", String(span)); } catch (x) {} paint(); const f = box.querySelector('[data-mvn="' + span + '"]'); if (f) f.focus({ preventScroll: true }); });
    return box;
  }
  // "시장 몫 · 종목 몫" (2026-12-25)
  function part(box, add, sym, b, g) {
    const q = books[MVP.ref]; if (sym === MVP.ref || !q || !q.rows || typeof btrPair !== "function" || typeof btrStat !== "function") return;
    const ref = sym === mvpRef.now() ? MVP.ref : mvpRef.now(), W = mvpWord(ref), tri = mvpRef.tri() && sym !== MVP.chip, CR = tri ? mvpRef.rows(MVP.chip) : null, RR = tri && !CR.length ? CR : mvpRef.rows(ref), T3 = "반도체만의 몫", ttl = tri ? W + " · " + T3 + " · 종목 몫" : W + "과 종목 몫";   // SOXX 를 볼 때는 QQQ 로
    if (!RR.length) { add(box, "p", "움직임, " + ttl, "mvh"); box.appendChild(mvpRef.seg()); add(box, "p", mvpRef.state() === "bad" ? "SOXX 종가를 읽지 못했습니다. '" + (tri ? "셋으로" : "반도체(SOXX)") + "' 단추를 다시 누르면 다시 읽습니다." : "SOXX 종가를 읽는 중입니다.", "cddw"); return; }
    const all = tri ? mvpTriPairs(b.rows, RR, CR, btrPair) : btrPair(b.rows, RR); if (!all.length) return;
    const why = mvpLive(g, nowOf(ref), Date.now(), etDay) || (tri ? mvpLive(g, nowOf(MVP.chip), Date.now(), etDay) : ""), live = !why, gq = live ? nowOf(ref) : null, last = all[all.length - 1];
    const P = live ? all.filter(x => x.d < etDay(g.at)) : all.slice(0, -1), C = mvpCalc(P, live ? g.pct / 100 : last.a, live ? gq.pct / 100 : last.b, btrStat, !tri ? null : live ? nowOf(MVP.chip).pct / 100 : last.c);
    const day = live ? "오늘" : last.d.slice(5).replace("-", "/"), cls = v => "num " + (v < 0 ? "down" : v > 0 ? "up" : "");
    add(box, "p", day + " 움직임, " + ttl, "mvh"); if (sym !== MVP.chip) box.appendChild(mvpRef.seg());
    if (!C) { add(box, "p", "표본 부족: " + (tri ? "QQQ · SOXX" : ref) + " 와 함께 견줄 지난 거래일이 " + P.length + "일뿐입니다(" + MVP.win + "일 이상이어야 나눕니다).", "cddw"); return; }
    const S = add(box, "div", null, "mvs"), row = (v, name, sub) => { add(S, "span", pct(v * 100), cls(v)); const d = add(S, "span", name); add(d, "small", sub); };
    row(C.mkt, ref === MVP.chip ? "반도체(SOXX) 몫" : "시장(QQQ) 몫", ref + " " + pct(C.b * 100) + " × 베타 " + C.beta.toFixed(2) + (C.bLo == null ? "" : " · 베타 어림 범위로는 " + pct(C.mLo * 100) + " ~ " + pct(C.mHi * 100)));
    if (tri) row(C.chip, T3, "SOXX " + pct(C.c * 100) + " 가운데 나스닥과 따로 움직인 " + pct(C.cx * 100) + " × 반도체 베타 " + C.cBeta.toFixed(2) + (C.cLo == null ? "" : "(어림 범위 " + C.cLo.toFixed(2) + " ~ " + C.cHi.toFixed(2) + ")"));
    row(C.own, "종목 몫(나머지)", sym + " " + pct(C.a * 100) + " 에서 " + (tri ? "앞의 두 몫을" : W + "을") + " 뺀 값");
    if (tri && C.weak) add(box, "p", "반도체 베타의 어림 범위에 0이 들어 있어, " + sym + " 가 반도체만의 움직임을 따라갔다고 말하기 어렵습니다. 반도체만의 몫은 뜻이 약합니다.", "cddw");
    if (C.few) add(box, "p", "표본 부족: 종목 몫을 견줄 지난 날이 " + C.n + "일뿐이라 평소와 견주지 않습니다.", "cddw");
    else add(box, "p", (C.times == null ? "" : "종목 몫의 크기는 평소(가운데 값 ±" + (C.med * 100).toFixed(2) + "%)의 " + C.times.toFixed(1) + "배. ") + "지난 " + C.n + "거래일 중 이만큼 이상이던 날 " + C.ge + "일.");
    if (why === "after") add(box, "p", "지금 가격은 정규장이 끝난 뒤의 몫만이라 나누지 않고, 저장된 마지막 거래일로 나눴습니다.", "cddw");
    else if (why === "ref" || why === "gap") add(box, "p", (why === "ref" ? (tri ? "QQQ 나 SOXX" : ref) + " 의 지금 가격이 없어" : "두 종목의 지금 가격을 잰 때가 달라") + " 저장된 마지막 거래일로 나눴습니다.", "cddw");
    const D = mvpDays(all, MVP.days, btrStat);
    if (D.length) {
      const t = add(box, "table"); t.setAttribute("aria-label", "최근 " + D.length + "거래일의 " + ttl); const hr = add(add(t, "thead"), "tr"); (tri ? ["거래일", sym, W, T3, "종목 몫"] : ["거래일", sym, ref, W, "종목 몫"]).forEach(h => { add(hr, "th", h).scope = "col"; });
      const tb = add(t, "tbody"); D.forEach(x => { const tr = add(tb, "tr"); add(tr, "th", x.d.slice(5).replace("-", "/")).scope = "row"; (tri ? [x.a, x.mkt, x.chip, x.own] : [x.a, x.b, x.mkt, x.own]).forEach(v => add(tr, "td", pct(v * 100), cls(v))); });
      // "5일 합" 줄 (2026-12-25): 비교 탭 표와 같은 mpcSum(mvpcmp.js). % 를 그냥 더한 값이 아니다. 5거래일이 안 모이면 줄이 없다
      const M = D.length === MVP.days && typeof mpcSum === "function" ? mpcSum(sym, all, D.map(x => x.d).reverse(), mvpOne, btrStat, mvMed, MVP) : null;
      if (M && M.ok) {
        const tr = add(add(t, "tfoot"), "tr"); add(tr, "th", MVP.days + "일 합").scope = "row"; (tri ? [M.a, M.mkt, M.chip, M.own] : [M.a, M.b, M.mkt, M.own]).forEach(v => add(tr, "td", pct(v), cls(v)));
        add(box, "p", MVP.days + "일 합은 하루 % 를 그냥 더한 값이 아니라 실제 " + MVP.days + "거래일 등락률이고, " + (tri ? "세" : "두") + " 몫을 더하면 " + sym + " 값과 같습니다." + (M.times == null ? " 표본 부족: 평소와 견줄 지난 " + MVP.days + "거래일 묶음이 " + M.past + "개뿐입니다." : " " + MVP.days + "일 종목 몫의 크기는 평소 " + MVP.days + "거래일(가운데 값 ±" + M.med.toFixed(2) + "%)의 " + M.times.toFixed(1) + "배, 앞선 " + M.past + "개 묶음(서로 겹침) 중 이만큼 이상 " + M.ge + "개."));
      }
    }
    const end = tri ? mvpRef.late(CR) : ref === MVP.chip ? mvpRef.late(RR) : ""; if (end) add(box, "p", "SOXX 종가가 " + end + "까지라 그 뒤 거래일은 나누지 않았습니다. 맨 위 '이어 보기'를 누르면 SOXX 도 함께 받습니다.", "cddw");
    add(box, "p", (tri ? "시장 몫은 '나스닥(QQQ)'으로 볼 때와 같고, 그때의 종목 몫을 반도체만의 몫과 나머지로 한 번 더 나눈 것입니다. 반도체가 아닌 종목에서는 뜻이 약합니다. " : ref === MVP.chip ? "SOXX(반도체 ETF)와 함께 움직인 몫을 떼어 낸 것이라 나스닥 전체가 움직인 몫도 반도체 몫에 섞여 있습니다. 반도체가 아닌 종목에서는 뜻이 약합니다. " : "반도체처럼 업종 전체가 움직인 몫도 종목 몫에 들어갑니다. ") + "베타는 " + C.from + " ~ " + C.to + "(" + MVP.win + "거래일)로 재고, 표의 날마다 그날 앞 " + MVP.win + "거래일로 다시 잽니다. 나눈 값은 산수일 뿐 움직인 원인이 아닙니다.", "cddq");
    const go = add(box, "button", "비교 탭에서 관심종목 전체와 보기", "wbtn"); go.type = "button"; go.id = "chartMvGo";   // 누르면 mvpcmp.js 가 비교 탭 "시장 몫 · 종목 몫" 표를 연다(2026-12-25)
  }
  function paint() {
    if (typeof books === "undefined" || typeof state === "undefined") return;
    const after = document.getElementById("chartUd") || document.getElementById("chartMon") || document.getElementById("chartDd"); if (!after || !after.parentNode) return;
    const box = document.getElementById("chartMv") || make(); if (after.nextElementSibling !== box) after.after(box);
    const sym = state.sym, b = sym ? books[sym] : null; if (!b || !b.rows) { box.hidden = true; return; }
    key = keyOf(sym); const g = nowOf(sym), rets = mvReturns(b.rows);
    const S = mvSubject(rets, g, Date.now(), g ? etDay(g.at) : "", g && typeof rtSession === "function" ? rtSession(g.at) : "");
    box.hidden = !S; if (!S) return; box.textContent = "";
    const add = (to, tag, text, cls) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; to.appendChild(x); return x; };
    const Z = mvSize(S.past, S.r, span), what = S.now ? (S.whole ? "오늘" : "시간외") : S.d.slice(5).replace("-", "/");
    add(box, "b", (S.now ? (S.whole ? "오늘 움직임" : "시간외 움직임") : "마지막 거래일 움직임") + ", 평소와 견주면 · " + sym);
    const seg = add(box, "div", null, "seg"); seg.setAttribute("role", "group"); seg.setAttribute("aria-label", "견줄 기간");
    MV_CHOICES.forEach(n => { const x = add(seg, "button", spanName(n)); x.type = "button"; x.dataset.mvn = String(n); x.setAttribute("aria-pressed", String(n === span)); });
    if (Z.short) { add(box, "p", "표본 부족: 견줄 지난 거래일이 " + Z.days + "일뿐입니다(" + MV_MIN + "일 이상이어야 셉니다).", "cddw"); }
    else {
      const p = add(box, "p", what + " ", "mvbig"); add(p, "span", pct(S.r), "num " + (S.r < 0 ? "down" : S.r > 0 ? "up" : ""));
      p.appendChild(document.createTextNode(Z.times == null ? "" : " = 평소 하루의 " + Z.times.toFixed(1) + "배"));
      add(box, "p", "평소 하루(가운데 값)는 ±" + Z.med.toFixed(2) + "%, 최근 " + MV_SHORT + "거래일만 보면 ±" + Z.med20.toFixed(2) + "%.");
      add(box, "p", "지난 " + Z.days + "거래일 중 이만큼 이상 움직인 날 " + Z.ge + "일" + (Z.ge ? "(" + (Z.ge / Z.days * 100).toFixed(0) + "%)" + (S.r ? ", 그중 같은 방향 " + Z.same + "일" : "") + ". 가장 최근은 " + Z.last.d.slice(2).replace(/-/g, "/") + " " + pct(Z.last.r) + "." : " — 이 기간에 가장 큰 움직임입니다."));
      if (S.now && !S.whole) add(box, "p", "정규장 종가 뒤의 시간외 몫만이라, 하루 전체 움직임인 평소 값과 바로 견주기 어렵습니다.", "cddw");
      else if (S.now && !S.open) add(box, "p", "정규장이 끝난 뒤의 가격까지 든 값이라, 정규장 종가끼리 견준 평소 값과 조금 다를 수 있습니다.", "cddw");
      else if (S.open) add(box, "p", "장이 끝나기 전 값이라 마감 때 달라질 수 있습니다.", "cddw");
      if (span && Z.days < span) add(box, "p", "시세가 짧아 " + Z.days + "거래일만 썼습니다.", "cddw");
      const wrap = add(box, "div", null, "mvb"), top = Math.max(...Z.bins.map(x => x.n), 1), f = v => String(+v.toFixed(1));
      Z.bins.forEach(x => { const r = add(wrap, "div", null, "mvr" + (x.me ? " me" : "")); add(r, "span", x.hi == null ? f(x.lo) + "%↑" : f(x.lo) + "~" + f(x.hi) + "%", "num"); const t = add(r, "div", null, "mvt"); t.setAttribute("aria-hidden", "true"); add(t, "i").style.width = (x.n / top * 100).toFixed(1) + "%"; add(r, "span", x.n + "일", "num"); });
    }
    try { part(box, add, sym, b, g); } catch (e) { /* 이 부분이 실패해도 위 셈은 그대로 */ }
    add(box, "small", (Z.short ? "" : "막대 = 하루 등락률 크기(오름·내림 구분 없음)별 날 수, 파란 막대 = " + what + " 움직임이 든 칸. ") + (S.now ? what + " 값 = " + hm(S.at) + " 한국시간 " + (S.live ? "실시간 참고 호가" : "15분 늦은 체결가") + "(" + (S.whole ? "전일" : "정규장") + " 종가 대비). " : "받아 둔 지금 가격이 없어 저장된 마지막 거래일로 셉니다. ")
      + (Z.from ? "견준 날 " + Z.from + " ~ " + Z.to + ", 저장된 확정 일봉 종가(분할 조정, 배당 미반영). " : "") + "지난 기록을 센 것일 뿐 앞으로의 방향이나 확률이 아니며, 매수·매도 추천이 아닙니다.");
  }
  window.paintChartMv = paint; mvpRef.on(() => {
    if (typeof currentTab === "undefined" || currentTab !== "chart") { key = ""; return; }
    const f = document.activeElement, on = f && f.dataset && f.dataset.mvpb && f.closest("#chartMv"); paint();   // 다시 그려도 누르던 기준 단추에 초점을 돌려준다
    if (on) { const x = document.querySelector('#chartMv [data-mvpb="' + mvpRef.pick() + '"]'); if (x) x.focus({ preventScroll: true }); }
  });
  // app.js 의 render() 가 부르는 paintChartMon(updown.js 가 감싼 것) 뒤에 이어서 그린다
  if (typeof window.paintChartMon === "function") { const prev = window.paintChartMon; window.paintChartMon = function () { try { prev(); } finally { try { paint(); } catch (e) { /* 이 칸이 실패해도 차트는 그대로 */ } } }; }
  // 지금 가격이 새로 오면(1분마다) 차트 탭을 보는 동안 이 칸만 다시 그린다
  setInterval(() => { try { if (!document.hidden && typeof currentTab !== "undefined" && currentTab === "chart" && state.sym && books[state.sym] && keyOf(state.sym) !== key) paint(); } catch (e) {} }, 3000);
})();
