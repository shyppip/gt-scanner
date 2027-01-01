// 기업 정보 화면: 한 종목의 기본 정보·저장된 시세 요약·같은 산업 종목을 한곳에 모아 보여 준다.
// 시장 탐색 탭 안의 세 번째 보기(X.mode === "company")이며, 시장 탐색 종목 줄의 "기업 정보" 버튼이나 차트 탭의 "기업 정보 보기" 버튼으로 연다.
// 자료: data/universe.json(회사명·섹터·산업·지수·시가총액) + data/company/index.json(본사·설립 연도·S&P 500 편입일·SEC 등록번호) + 저장된 일별 시세.
// 출처에 없는 항목은 "확인된 자료 없음"으로 두고 채워 넣지 않는다. 순위는 시가총액 크기 순서일 뿐 추천 순위가 아니다.
// 계산만 하는 함수(pctOver, priceFacts, capRank, peersOf, fin…)는 화면을 건드리지 않아 node 로 따로 테스트할 수 있다.
// 2026-12-19 04:10: ETF 는 "ETF 구성" 칸(data/etf/<티커>.json — 운용 방식·운용자산·총보수·상위 보유·섹터·나라 비중·분배금·다른 출처 대조).
// 2026-12-19: "재무" 칸 추가 — data/company/<티커>_fin.json(SEC 공시 값)의 최근 4분기 합·분기 8개·연간 5개·작은 막대 그림.
const CO_PEERS = 8;   // 같은 산업 종목을 처음에 몇 줄 보일지
const CO = { sym: null, from: "explore", basic: null, basicState: "idle", shown: CO_PEERS, prof: {}, fin: {}, finMode: "q" };   // prof[티커] = "loading" | "failed" | 회사 소개 자료, fin[티커] = "loading" | "failed" | 재무 자료, finMode = "q" 분기 | "a" 연간

// n 거래일 전 종가 대비 등락률(%). 자료가 모자라면 null
function pctOver(rows, n) {
  if (!rows || rows.length <= n) return null;
  return (rows[rows.length - 1].c / rows[rows.length - 1 - n].c - 1) * 100;
}
// 저장된 일별 시세 요약: 마지막 종가, 기간 등락률, 저장 기간 최고·최저(장중 고가·저가), 최근 20거래일 평균 거래량
function priceFacts(rows) {
  if (!rows || rows.length < 2) return null;
  const last = rows[rows.length - 1];
  let hi = rows[0], lo = rows[0];
  rows.forEach(r => { if (r.h > hi.h) hi = r; if (r.l < lo.l) lo = r; });
  const tail = rows.slice(-20);
  return { close: last.c, day: last.d, from: rows[0].d, n: rows.length,
    d1: pctOver(rows, 1), d5: pctOver(rows, 5), m1: pctOver(rows, 22), m3: pctOver(rows, 63),
    hi: hi.h, hiDay: hi.d, lo: lo.l, loDay: lo.d,
    fromHi: (last.c / hi.h - 1) * 100,
    avgVol: tail.reduce((s, r) => s + r.v, 0) / tail.length, avgDays: tail.length };
}
// 2027-01-01 16:50 저장된 시세 칸 "올해 들어 · 1년" 보강(coYearFacts): 전일 · 5 · 22 · 63거래일만 있어 1년 흐름은 차트 탭에서 따로 봐야 했다.
// rows = 저장된 일봉(오래된 것부터, 분할 조정 · 배당 미반영). 새 외부 자료 없음.
// ytd = 마지막 종가 ÷ (마지막 종가 해의 1월 1일 전 마지막 종가) − 1. 그 기준 종가가 전 해 12월 20일 이전이면(저장 기간이 해 시작을 덮지 않음) null.
// y1 = pctOver(rows, CO_YEAR_N) — 252거래일 전 종가 대비. 1년 최고 · 최저 = 최근 CO_YEAR_N 거래일의 장중 고가 · 저가, pos = (종가 − 최저) ÷ (최고 − 최저) × 100.
// 행이 CO_YEAR_N 개 미만이면 1년 값은 null(why). 같은 날 값은 먼저 나온 날(앞 날짜)을 씀(priceFacts 와 같은 규칙).
const CO_YEAR_N = 252;
function coYearFacts(rows) {
  if (!rows || rows.length < 2) return null;
  const last = rows[rows.length - 1], year = last.d.slice(0, 4), start = year + "-01-01";
  let base = null;
  for (let i = rows.length - 1; i >= 0; i--) if (rows[i].d < start) { base = rows[i]; break; }
  const ok = base && base.d >= (Number(year) - 1) + "-12-20" && base.c > 0;
  const out = { year, ytd: ok ? (last.c / base.c - 1) * 100 : null, base: ok ? base : null,
    ytdWhy: ok ? "" : "저장 기간이 " + year + "년 시작 전을 덮지 않음", y1: pctOver(rows, CO_YEAR_N), n: rows.length };
  if (rows.length >= CO_YEAR_N) {
    const t = rows.slice(-CO_YEAR_N); let hi = t[0], lo = t[0];
    t.forEach(r => { if (r.h > hi.h) hi = r; if (r.l < lo.l) lo = r; });
    Object.assign(out, { hi1: hi.h, hi1Day: hi.d, lo1: lo.l, lo1Day: lo.d, from1: t[0].d,
      fromHi1: (last.c / hi.h - 1) * 100, pos1: hi.h > lo.l ? (last.c - lo.l) / (hi.h - lo.l) * 100 : null });
  } else out.y1Why = "저장된 거래일 " + rows.length + "개 — " + CO_YEAR_N + "개 이상 쌓이면 표시";
  return out;
}
// 2027-01-01 17:10 저장된 시세 칸 "흔들림 · 낙폭" 보강(coRiskFacts): 등락률 · 범위만 있어 이 종목이 평소 얼마나 크게 흔들리는지, 1년 동안 가장 크게 빠진 폭은 차트 탭 여러 칸을 따로 봐야 했다.
// rows = 저장된 일봉(오래된 것부터, 분할 조정 · 배당 미반영). 새 외부 자료 없음. 모두 종가 기준.
// v21 · v63 = 최근 21 · 63개 일간 로그 수익률 ln(c_t / c_t−1) 의 표본 표준편차(n−1) × √252 × 100(연율 %). 행이 n+1 개 미만이면 null.
// 1년 창 = 최근 CO_YEAR_N 거래일(coYearFacts 와 같은 창). mdd = 창 안에서 (종가 ÷ 그때까지 최고 종가 − 1) 의 최솟값(%) · 그 고점 날짜 · 저점 날짜 · 지금 회복했는지(rec: 지금 종가 ≥ 고점 종가).
// worst = 창 안 일간 단순 수익률(c_t ÷ c_t−1 − 1, 창 첫날 제외) 의 최솟값 · 날짜. 행이 CO_YEAR_N 개 미만이면 1년 값 null + yWhy. 같은 값이면 앞 날짜.
const CO_RISK_V = [21, 63];
function coRiskFacts(rows) {
  if (!rows || rows.length < 2) return null;
  const vol = n => {
    if (rows.length < n + 1) return null;
    const r = []; for (let i = rows.length - n; i < rows.length; i++) { const a = rows[i - 1].c, b = rows[i].c; if (!(a > 0 && b > 0)) return null; r.push(Math.log(b / a)); }
    const m = r.reduce((t, v) => t + v, 0) / n, sd = Math.sqrt(r.reduce((t, v) => t + (v - m) * (v - m), 0) / (n - 1));
    return sd * Math.sqrt(252) * 100;
  };
  const out = { v21: vol(CO_RISK_V[0]), v63: vol(CO_RISK_V[1]), n: rows.length };
  if (rows.length >= CO_YEAR_N) {
    const t = rows.slice(-CO_YEAR_N); let pk = t[0], mdd = 0, mPk = t[0], mTr = t[0], worst = null, wDay = null;
    t.forEach((r, i) => {
      if (r.c > pk.c) pk = r;
      const dd = (r.c / pk.c - 1) * 100; if (dd < mdd) { mdd = dd; mPk = pk; mTr = r; }
      if (i > 0 && t[i - 1].c > 0) { const d = (r.c / t[i - 1].c - 1) * 100; if (worst == null || d < worst) { worst = d; wDay = r.d; } }
    });
    Object.assign(out, { from1: t[0].d, mdd, mddPk: mPk.d, mddPkC: mPk.c, mddTr: mTr.d, mddTrC: mTr.c, rec: mdd < 0 && t[t.length - 1].c >= mPk.c, worst, worstDay: wDay });
  } else out.yWhy = "저장된 거래일 " + rows.length + "개 — " + CO_YEAR_N + "개 이상 쌓이면 표시";
  return out;
}
// 2027-01-01 21:50 저장된 시세 칸 "고점 아래 · 회복" 묶음(coDrawFacts, 목록 9 사용성 · 로드맵 O 보강): "흔들림 · 낙폭" 묶음은 1년 최대 낙폭 크기와 회복 여부만 있어, 지금 고점 아래로 며칠째인지 · 다시 고점까지 몇 % 올라야 하는지 · 큰 하락(−10% 넘게)이 1년에 몇 번 있었고 얼마 만에 회복했는지는 차트 탭을 따로 봐야 했다.
// rows = 저장된 일봉(오래된 것부터, 분할 조정 · 배당 미반영). 새 외부 자료 없음. 모두 종가 기준. 창 = coRiskFacts 와 같은 최근 CO_YEAR_N(252)거래일, 고점 = 창 첫날부터 그날까지의 최고 종가(창 앞 고점은 모름).
// 고점 아래 구간 = 종가가 그때 고점보다 낮아진 날부터 고점 종가 이상으로 다시 올라선 날 바로 앞까지. 한 구간의 깊이 = 그 안 최저 (종가 ÷ 고점 − 1). 회복 기간 = 고점 날 → 고점 이상으로 올라선 날까지 거래일 수.
// cur = 마지막 날 기준: dd(고점 대비 %) · pkD(고점 날) · under(고점 날 다음부터 센 거래일, 마지막 날이 고점이면 0) · need(다시 고점까지 필요한 상승률 %, 고점 ÷ 마지막 종가 − 1).
// big = 깊이가 −CO_DRAW_BIG(10)% 이하인 구간 수 · rec(그중 회복한 수) · avgRec(회복한 구간의 평균 회복 기간, 없으면 null). long = 가장 긴 고점 아래 구간(거래일 · 고점 날 · 끝났는지 · 깊이). 같은 길이면 앞 구간.
// 행이 CO_YEAR_N 개 미만이면 { why }. 종가가 0 이하 · 숫자 아닌 날이 창에 있으면 { why }.
const CO_DRAW_BIG = 10;
function coDrawFacts(rows) {
  if (!rows || rows.length < 2) return null;
  if (rows.length < CO_YEAR_N) return { n: rows.length, why: "저장된 거래일 " + rows.length + "개 — " + CO_YEAR_N + "개 이상 쌓이면 표시" };
  const t = rows.slice(-CO_YEAR_N);
  if (t.some(r => !(typeof r.c === "number" && r.c > 0))) return { n: rows.length, why: "1년 창에 종가가 빈 날이 있어 셈하지 않음" };
  const eps = 1e-9, epList = [];   // 구간 목록
  let pk = 0, ep = null;
  for (let i = 0; i < t.length; i++) {
    const c = t[i].c;
    if (c >= t[pk].c * (1 - eps)) {   // 고점과 같거나 위 → 진행 중 구간이 있으면 회복으로 끝남
      if (ep) { ep.end = i; ep.len = i - ep.pk; ep.done = true; epList.push(ep); ep = null; }
      pk = i;   // 같은 종가로 다시 닿은 날도 고점 날로(고점 아래 날 수는 그 다음부터)
    } else {
      const dd = (c / t[pk].c - 1) * 100;
      if (!ep) ep = { pk, depth: dd, tr: i };
      else if (dd < ep.depth) { ep.depth = dd; ep.tr = i; }
    }
  }
  const L = t.length - 1, last = t[L];
  if (ep) { ep.end = null; ep.len = L - ep.pk; ep.done = false; epList.push(ep); }
  const cur = { dd: (last.c / t[pk].c - 1) * 100, pkD: t[pk].d, pkC: t[pk].c, under: L - pk, need: (t[pk].c / last.c - 1) * 100 };
  if (cur.under === 0) { cur.dd = 0; cur.need = 0; }
  const bigs = epList.filter(e => e.depth <= -CO_DRAW_BIG + eps), recs = bigs.filter(e => e.done);
  let long = null; epList.forEach(e => { if (!long || e.len > long.len) long = e; });
  const D = e => e ? { len: e.len, pkD: t[e.pk].d, trD: t[e.tr].d, endD: e.end == null ? null : t[e.end].d, done: e.done, depth: e.depth } : null;
  return { n: rows.length, from1: t[0].d, to1: last.d, cur, cnt: epList.length,
    big: { n: bigs.length, rec: recs.length, avgRec: recs.length ? recs.reduce((s, e) => s + e.len, 0) / recs.length : null, list: bigs.map(D) },
    long: D(long), startPk: pk === 0 };
}
// 2027-01-01 18:11 저장된 시세 칸 "하루 등락 나눔" 보강(coDayFacts, 목록 9 사용성 · 로드맵 O): 1년 동안 오른 날이 몇 번이었는지, 오른 날 · 내린 날 평균 크기, 가장 크게 오른 하루는 차트 탭 여러 칸을 따로 봐야 했다(17:10 coRiskFacts 는 가장 크게 내린 하루만).
// rows = 저장된 일봉(오래된 것부터, 분할 조정 · 배당 미반영). 새 외부 자료 없음. 창 = coRiskFacts 와 같은 최근 CO_YEAR_N 거래일, 일간 단순 수익률 d = (c_t ÷ c_t−1 − 1) × 100(창 첫날 제외 → 251개).
// up · dn · flat = d > 0 · d < 0 · d = 0(종가가 전날과 같음) 인 날 수. upPct = up ÷ 셈한 날 × 100. avgUp · avgDn = 오른 날 · 내린 날 d 의 산술 평균(없으면 null). best = d 최댓값 · 날짜(같은 값이면 앞 날짜).
// 행이 CO_YEAR_N 개 미만이면 null 값 + why. 전날 종가가 0 이하인 날은 셈하지 않음(skip 으로 센다).
function coDayFacts(rows) {
  if (!rows || rows.length < 2) return null;
  if (rows.length < CO_YEAR_N) return { n: rows.length, why: "저장된 거래일 " + rows.length + "개 — " + CO_YEAR_N + "개 이상 쌓이면 표시" };
  const t = rows.slice(-CO_YEAR_N); let up = 0, dn = 0, flat = 0, skip = 0, sU = 0, sD = 0, best = null, bestDay = null;
  for (let i = 1; i < t.length; i++) {
    const a = t[i - 1].c, b = t[i].c; if (!(a > 0) || !(b >= 0)) { skip++; continue; }
    const d = (b / a - 1) * 100;
    if (d > 0) { up++; sU += d; } else if (d < 0) { dn++; sD += d; } else flat++;
    if (best == null || d > best) { best = d; bestDay = t[i].d; }
  }
  const cnt = up + dn + flat;
  return { n: rows.length, from1: t[0].d, to1: t[t.length - 1].d, cnt, up, dn, flat, skip, upPct: cnt ? up / cnt * 100 : null,
    avgUp: up ? sU / up : null, avgDn: dn ? sD / dn : null, best, bestDay };
}
// 2027-01-01 18:33 저장된 시세 칸 "거래량 흐름" 보강(coVolFacts, 목록 9 사용성 · 로드맵 O): 기존 칸은 최근 20거래일 평균 거래량 하나뿐이라, 마지막 날 거래가 평소보다 많았는지 · 요즘 거래가 1년 평균보다 늘었는지 · 거래가 가장 몰린 날 주가가 어땠는지는 차트 탭을 따로 봐야 했다.
// rows = 저장된 일봉(오래된 것부터, 분할 조정 — 거래량도 분할 비율로 조정된 값, 배당 미반영). 새 외부 자료 없음.
// r50 = 마지막 날 거래량 ÷ 그 앞 CO_VOL_N(50)거래일 평균 거래량(마지막 날 제외, 행 51개 미만이면 null).
// 1년 창 = 최근 CO_YEAR_N(252)거래일(coRiskFacts 와 같음). r20y = 최근 20거래일 평균 ÷ 1년 창 평균. avgY = 1년 창 평균.
// top = 1년 창에서 창 첫날을 뺀 251일(전날 종가가 있어야 등락률을 셈) 가운데 거래량이 큰 CO_VOL_TOP(10)일(같은 거래량이면 앞 날짜 먼저).
//   maxDay · maxV · maxD = 그 1위 날짜 · 거래량 · 그날 종가 등락률(%). topUp · topDn = 상위 10일 중 종가가 오른 · 내린 날 수, topAvg = 그 10일 등락률 단순 평균.
// 거래량 0 이하 · 숫자 아닌 날은 평균 · 순위에서 뺌. 행 252개 미만이면 1년 값 null + yWhy.
const CO_VOL_N = 50, CO_VOL_TOP = 10;
function coVolFacts(rows) {
  if (!rows || rows.length < 2) return null;
  const ok = r => r && typeof r.v === "number" && r.v > 0;
  const mean = a => { const t = a.filter(ok); return t.length ? t.reduce((x, r) => x + r.v, 0) / t.length : null; };
  const last = rows[rows.length - 1], out = { n: rows.length, lastD: last.d, lastV: ok(last) ? last.v : null, r50: null, avg50: null };
  if (rows.length >= CO_VOL_N + 1 && ok(last)) { const m = mean(rows.slice(-(CO_VOL_N + 1), -1)); if (m) { out.avg50 = m; out.r50 = last.v / m; } }
  else if (rows.length < CO_VOL_N + 1) out.why50 = "저장된 거래일 " + rows.length + "개 — " + (CO_VOL_N + 1) + "개 이상 쌓이면 표시";
  if (rows.length < CO_YEAR_N) { out.yWhy = "저장된 거래일 " + rows.length + "개 — " + CO_YEAR_N + "개 이상 쌓이면 표시"; return out; }
  const t = rows.slice(-CO_YEAR_N), avgY = mean(t), a20 = mean(rows.slice(-20));
  out.from1 = t[0].d; out.to1 = t[t.length - 1].d; out.avgY = avgY; out.avg20 = a20; out.r20y = avgY && a20 ? a20 / avgY : null;
  const days = [];
  for (let i = 1; i < t.length; i++) if (ok(t[i]) && t[i - 1].c > 0) days.push({ d: t[i].d, v: t[i].v, i, r: (t[i].c / t[i - 1].c - 1) * 100 });
  days.sort((x, y) => y.v - x.v || x.i - y.i);
  const top = days.slice(0, CO_VOL_TOP);
  if (top.length) {
    out.maxDay = top[0].d; out.maxV = top[0].v; out.maxD = top[0].r; out.topN = top.length;
    out.topUp = top.filter(x => x.r > 0).length; out.topDn = top.filter(x => x.r < 0).length;
    out.topAvg = top.reduce((x, y) => x + y.r, 0) / top.length;
  }
  return out;
}
// 2027-01-01 18:50 저장된 시세 칸 "연속 오른 · 내린 날" 보강(coStreakFacts, 목록 9 사용성 · 로드맵 O): 지금 며칠째 오르거나 내리는지, 1년 동안 가장 길게 이어진 상승 · 하락이 며칠 · 몇 %였는지는 차트 탭을 따로 봐야 했다.
// rows = 저장된 일봉(오래된 것부터, 분할 조정 · 배당 미반영). 새 외부 자료 없음. 하루 변화 = 종가 c_t 와 c_t−1 비교(> 오름, < 내림, = 보합).
// cur = 마지막 날부터 거꾸로 같은 방향(오름 또는 내림)이 이어진 거래일 수(저장 기간 전체에서 셈, 마지막 날이 보합이면 0 · dir "flat"). curPct = 그 연속 시작 전날 종가 → 마지막 종가 %.
// 1년 창 = 최근 CO_YEAR_N(252)거래일(창 첫날은 전날 비교용이라 셈은 251번). upMax · dnMax = 창 안에서 가장 긴 연속 오름 · 내림 {n, from, to, pct}(같은 길이면 앞 것, pct = 시작 전날 종가 → 끝날 종가). 보합 · 전날 종가 0 이하인 날은 연속을 끊음.
// dn3 = 창 안에서 CO_STK_MIN(3)거래일 이상 이어진 연속 내림 묶음 수, up3 = 같은 기준 오름 묶음 수. 행 252개 미만이면 1년 값 없음 + yWhy.
const CO_STK_MIN = 3;
function coStreakFacts(rows) {
  if (!rows || rows.length < 2) return null;
  const sg = i => { const a = rows[i - 1].c, b = rows[i].c; if (!(a > 0) || !(b > 0)) return 0; return b > a ? 1 : b < a ? -1 : 0; };
  const L = rows.length - 1, s0 = sg(L), out = { n: rows.length, dir: s0 > 0 ? "up" : s0 < 0 ? "down" : "flat", cur: 0, curPct: null, curFrom: null, curCap: false };
  if (s0 !== 0) {
    let i = L; while (i >= 1 && sg(i) === s0) i--;
    out.cur = L - i; out.curFrom = rows[i + 1].d; out.curCap = i === 0; out.curPct = (rows[L].c / rows[i].c - 1) * 100;
  }
  if (rows.length < CO_YEAR_N) { out.yWhy = "저장된 거래일 " + rows.length + "개 — " + CO_YEAR_N + "개 이상 쌓이면 표시"; return out; }
  const st = rows.length - CO_YEAR_N; out.from1 = rows[st].d; out.to1 = rows[L].d;
  let upMax = null, dnMax = null, up3 = 0, dn3 = 0, runS = 0, runA = 0;
  const close = endI => {
    if (!runS) return;
    const n = endI - runA + 1, r = { n, from: rows[runA].d, to: rows[endI].d, pct: (rows[endI].c / rows[runA - 1].c - 1) * 100 };
    if (runS > 0) { if (!upMax || n > upMax.n) upMax = r; if (n >= CO_STK_MIN) up3++; }
    else { if (!dnMax || n > dnMax.n) dnMax = r; if (n >= CO_STK_MIN) dn3++; }
  };
  for (let i = st + 1; i <= L; i++) {
    const g = sg(i);
    if (g !== 0 && g === runS) continue;
    close(i - 1); runS = g; runA = i;
  }
  close(L);
  Object.assign(out, { upMax, dnMax, up3, dn3 });
  return out;
}
// 2027-01-01 19:10 저장된 시세 칸 "달마다 등락" 보강(coMonthFacts, 목록 9 사용성 · 로드맵 O): 이번 달 들어 몇 % 움직였는지, 최근 12개월 중 오른 달이 몇 번이었는지, 가장 좋았던 · 나빴던 달은 차트 탭 "달마다 등락" 칸을 따로 봐야 했다.
// rows = 저장된 일봉(오래된 것부터, 분할 조정 · 배당 미반영). 새 외부 자료 없음. 달 = 날짜 앞 7자리(YYYY-MM, 미국 거래일 기준).
// 달 등락률 = 그 달 마지막 거래일 종가 ÷ 앞 달 마지막 거래일 종가 − 1. 마지막 행의 달(cur)은 끝나지 않았을 수 있어 "들어" 값(mtd)으로만 쓰고 12개월 셈에서는 뺌.
// 12개월 = cur 바로 앞의 끝난 달 CO_MON_N(12)개(각각 앞 달 종가가 있어야 함). 끝난 달이 12개보다 적으면 있는 만큼(n) 셈하고, 3개 미만이면 12개월 값 없음 + why.
// best · worst = 그 12개월 중 가장 큰 · 작은 달 {m, pct}(같으면 앞 것). up · dn = 오른 · 내린 달 수(0 이면 둘 다 아님). 종가 0 이하인 달은 건너뜀.
const CO_MON_N = 12;
function coMonthFacts(rows) {
  if (!rows || rows.length < 2) return null;
  const ends = [];
  for (let i = 0; i < rows.length; i++) {
    const m = String(rows[i].d || "").slice(0, 7); if (m.length !== 7) continue;
    if (ends.length && ends[ends.length - 1].m === m) ends[ends.length - 1] = { m, c: rows[i].c, d: rows[i].d };
    else ends.push({ m, c: rows[i].c, d: rows[i].d });
  }
  if (ends.length < 2) return { cur: ends.length ? ends[0].m : null, mtd: null, mtdWhy: "앞 달 종가 없음", n: 0, why: "저장된 달이 모자람" };
  const L = ends.length - 1, prev = ends[L - 1], last = ends[L];
  const out = { cur: last.m, lastD: last.d, mtd: prev.c > 0 && last.c > 0 ? (last.c / prev.c - 1) * 100 : null, base: prev };
  const ms = [];
  for (let k = L - 1; k >= 1 && ms.length < CO_MON_N; k--) {
    const a = ends[k - 1].c, b = ends[k].c; if (!(a > 0) || !(b > 0)) continue;
    ms.push({ m: ends[k].m, pct: (b / a - 1) * 100 });
  }
  ms.reverse(); out.n = ms.length;
  if (ms.length < 3) { out.why = "끝난 달 " + ms.length + "개 — 3개 이상 쌓이면 표시"; return out; }
  let best = ms[0], worst = ms[0], up = 0, dn = 0, sum = 0;
  ms.forEach(x => { if (x.pct > best.pct) best = x; if (x.pct < worst.pct) worst = x; if (x.pct > 0) up++; else if (x.pct < 0) dn++; sum += x.pct; });
  Object.assign(out, { best, worst, up, dn, avg: sum / ms.length, from: ms[0].m, to: ms[ms.length - 1].m });
  return out;
}
// 2027-01-01 19:50 저장된 시세 칸 묶음 나누기(목록 9 사용성 · 로드맵 J): 16:50~19:31 에 더한 칸 36개가 한 dl.stats 에 붙어(휴대폰 2칸 × 22줄) 설명 줄 9개는 표 맨 아래에 몰려 있었다.
// 이제 기본 8칸 dl.stats + 기본 설명 줄(저장 기간 · 출처)을 먼저 두고, 나머지는 묶음마다 h3.etfh.cogrp 제목 + dl.stats.cogrpdl + 그 묶음 설명 줄(p.foot.coyear 등)을 바로 아래에 둔다.
// h3 라서 cosub.js 가 휴대폰(1100px 미만)에서 묶음을 접고 "접힌 칸 N개 · 모두 펼치기" 줄을 붙이며, cohelp.js 가 "?" 를 단다. 계산 · 값 · 칸 이름은 그대로(옮기기만). 묶음 제목을 바꾸면 cosub 기억(cosub.v1)이 새 제목으로 다시 시작한다.
// 2027-01-01 19:31 저장된 시세 칸 "하루 폭 · 시초 갭" 보강(coGapFacts, 목록 9 사용성 · 로드맵 O): 하루 안에서 평소 얼마나 크게 오르내리는지(고가 − 저가), 시가가 전날 종가에서 얼마나 자주 · 크게 벌어져 시작했는지(갭)는 차트 탭 갭 칸을 따로 봐야 했다.
// rows = 저장된 일봉(오래된 것부터, 분할 조정 · 배당 미반영). 새 외부 자료 없음. 하루 i 는 전날 종가 c_i−1 이 있어야 셈(첫 행 제외).
// 하루 폭 = (고가 − 저가) ÷ 전날 종가 × 100. 갭 = 시가 ÷ 전날 종가 − 1 (%). 시가 · 고가 · 저가 · 전날 종가가 0 이하이거나 고가 < 저가인 날은 건너뜀(skip 에 셈).
// rng20 = 최근 20거래일 하루 폭 평균(행 21개 이상). 1년 창 = 최근 CO_YEAR_N(252)거래일(창 첫날은 전날 비교용이라 셈은 251번까지).
// rng1 = 1년 하루 폭 평균, gu · gd = 갭 +CO_GAP_MIN(1)% 이상 · −1% 이하 날 수, fu · fd = 그중 같은 날 전날 종가까지 되돌아온 날(갭 위: 저가 ≤ 전날 종가, 갭 아래: 고가 ≥ 전날 종가),
// big = 절댓값이 가장 큰 갭 {d, pct}(같으면 앞 것). 행 252개 미만이면 1년 값 없음 + yWhy.
const CO_GAP_MIN = 1;
function coGapFacts(rows) {
  if (!rows || rows.length < 2) return null;
  const one = i => { const p = rows[i - 1].c, r = rows[i]; if (!(p > 0) || !(r.o > 0) || !(r.h > 0) || !(r.l > 0) || r.h < r.l) return null; return { d: r.d, rng: (r.h - r.l) / p * 100, gap: (r.o / p - 1) * 100, fillUp: r.l <= p, fillDn: r.h >= p }; };
  const L = rows.length - 1, out = { n: rows.length, rng20: null, skip: 0 };
  if (rows.length >= 21) { const a = []; for (let i = L - 19; i <= L; i++) { const x = one(i); if (x) a.push(x.rng); } if (a.length) { out.rng20 = a.reduce((s, v) => s + v, 0) / a.length; out.n20 = a.length; } }
  else out.why20 = "저장된 거래일 " + rows.length + "개 — 21개 이상 쌓이면 표시";
  if (rows.length < CO_YEAR_N) { out.yWhy = "저장된 거래일 " + rows.length + "개 — " + CO_YEAR_N + "개 이상 쌓이면 표시"; return out; }
  const st = rows.length - CO_YEAR_N; out.from1 = rows[st].d; out.to1 = rows[L].d;
  let sum = 0, cnt = 0, gu = 0, gd = 0, fu = 0, fd = 0, big = null;
  for (let i = st + 1; i <= L; i++) {
    const x = one(i); if (!x) { out.skip++; continue; }
    sum += x.rng; cnt++;
    if (x.gap >= CO_GAP_MIN) { gu++; if (x.fillUp) fu++; }
    else if (x.gap <= -CO_GAP_MIN) { gd++; if (x.fillDn) fd++; }
    if (!big || Math.abs(x.gap) > Math.abs(big.pct)) big = { d: x.d, pct: x.gap };
  }
  Object.assign(out, { cnt, rng1: cnt ? sum / cnt : null, gu, gd, fu, fd, big });
  return out;
}
// 2027-01-01 17:31 저장된 시세 칸 "S&P 500(SPY)와 함께 움직인 정도" 보강(coBetaFacts, 목록 3 종목 비교): 시장이 1% 움직일 때 이 종목이 평균 몇 % 움직였는지(베타) · 얼마나 같은 방향이었는지(상관)는 차트 탭 따로 봐야 했다.
// rows · mkt = 저장된 일봉(오래된 것부터, 분할 조정 · 배당 미반영; mkt = books.SPY.rows). 새 외부 자료 없음. 종가 기준.
// 두 묶음에 모두 있는 날짜만 씀(공통 날짜 오름차순). 창 n = 최근 n 개 일간 단순 수익률(공통 날짜 n+1 개 — 이웃 공통 날짜끼리 c_t ÷ c_t−1 − 1).
// beta = cov(종목, SPY) ÷ var(SPY), corr = cov ÷ (sd 종목 × sd SPY) (모두 n−1 로 나눔, 나눗셈이라 n−1 은 지워짐). 공통 날짜가 n+1 개 미만 · 분산 0 · 종가 0 이하면 그 창은 null.
// 돌려주는 값 { w: [{n, beta, corr, from, to}], last: 마지막 공통 날짜, lagMkt: 종목 마지막 날짜와 다르면 true }. mkt 가 없으면 null.
const CO_BETA_N = [60, 252];
function coBetaFacts(rows, mkt) {
  if (!rows || !mkt || rows.length < 3 || mkt.length < 3) return null;
  const m = {}; mkt.forEach(r => { if (r && r.d && r.c > 0) m[r.d] = r.c; });
  const com = rows.filter(r => r && r.d && r.c > 0 && m[r.d] != null).map(r => ({ d: r.d, a: r.c, b: m[r.d] }));
  if (com.length < 3) return null;
  const win = n => {
    if (com.length < n + 1) return { n, beta: null, corr: null, why: "두 종목에 함께 있는 거래일 " + com.length + "개 — " + (n + 1) + "개 이상 필요" };
    const t = com.slice(-(n + 1)), x = [], y = [];
    for (let i = 1; i < t.length; i++) { x.push(t[i].a / t[i - 1].a - 1); y.push(t[i].b / t[i - 1].b - 1); }
    const mx = x.reduce((s, v) => s + v, 0) / n, my = y.reduce((s, v) => s + v, 0) / n;
    let sxy = 0, sxx = 0, syy = 0; for (let i = 0; i < n; i++) { const dx = x[i] - mx, dy = y[i] - my; sxy += dx * dy; sxx += dx * dx; syy += dy * dy; }
    if (!(syy > 0) || !(sxx > 0)) return { n, beta: null, corr: null, why: "값이 변하지 않아 계산할 수 없음" };
    return { n, beta: sxy / syy, corr: sxy / Math.sqrt(sxx * syy), from: t[0].d, to: t[t.length - 1].d };
  };
  const last = com[com.length - 1].d;
  return { w: CO_BETA_N.map(win), last, lagMkt: last !== rows[rows.length - 1].d };
}
// 2027-01-01 17:50 저장된 시세 칸 "이동평균 대비" 보강(coMaFacts, 목록 9 사용성 · 로드맵 O): 지금 종가가 50 · 200거래일 평균보다 얼마나 위 · 아래인지, 200거래일 평균 위(아래)에 며칠째 있는지는 차트 탭 이동평균 칸을 따로 봐야 했다.
// rows = 저장된 일봉(오래된 것부터, 분할 조정 · 배당 미반영). 새 외부 자료 없음. 모두 종가 기준 단순 평균.
// ma50 · ma200 = 최근 50 · 200개 종가 평균(행 부족이면 null). d50 · d200 = (마지막 종가 ÷ 평균 − 1) × 100. x = (ma50 ÷ ma200 − 1) × 100.
// run = 마지막 날부터 거꾸로, 그날 종가가 그날까지의 200거래일 평균과 같은 쪽(위 = 종가 ≥ 평균, 아래 = 종가 < 평균)에 있던 거래일 수(오늘 포함). 거꾸로 가다 평균을 만들 행이 모자라면 거기서 멈추고 runCap = true(그 이상일 수 있음).
const CO_MA_N = [50, 200];
function coMaFacts(rows) {
  if (!rows || rows.length < 2) return null;
  const n = rows.length, last = rows[n - 1].c;
  if (!(last > 0)) return null;
  const pre = [0]; for (let i = 0; i < n; i++) pre.push(pre[i] + rows[i].c);
  const avgAt = (i, k) => i + 1 >= k ? (pre[i + 1] - pre[i + 1 - k]) / k : null;   // i 번째 날까지 k 개 평균
  const ma50 = avgAt(n - 1, CO_MA_N[0]), ma200 = avgAt(n - 1, CO_MA_N[1]);
  const out = { n, ma50, ma200, d50: ma50 ? (last / ma50 - 1) * 100 : null, d200: ma200 ? (last / ma200 - 1) * 100 : null,
    x: ma50 && ma200 ? (ma50 / ma200 - 1) * 100 : null, run: null, above: null, runCap: false, runFrom: null };
  if (ma200) {
    const up = last >= ma200; let k = 0, i = n - 1;
    for (; i >= 0; i--) { const a = avgAt(i, CO_MA_N[1]); if (a == null) { out.runCap = true; break; } if ((rows[i].c >= a) !== up) break; k++; }
    Object.assign(out, { run: k, above: up, runFrom: rows[n - k].d });
  } else out.why = "저장된 거래일 " + n + "개 — " + CO_MA_N[1] + "개 이상 쌓이면 200거래일 평균 표시";
  return out;
}
// 2027-01-01 20:10 저장된 시세 칸 "S&P 500(SPY)보다 더 · 덜 오른 정도" 보강(coRelFacts, 목록 3 종목 비교 · 상대강도): 베타 · 상관은 함께 움직인 정도만 보여 줘서,
// 같은 기간 이 종목이 시장(SPY)보다 얼마나 더(덜) 올랐는지는 비교 탭에 SPY 를 따로 넣어 봐야 했다.
// rows · mkt = 저장된 일봉(오래된 것부터, 분할 조정 · 배당 미반영; mkt = coBetaSpy() 의 SPY 일봉). 새 외부 자료 없음. 종가 기준.
// coBetaFacts 와 같게 두 묶음에 모두 있는 날짜만 씀. 창 n(CO_REL_N = 21 · 63 · 252) = 공통 날짜 n+1 개 — a = 종목 마지막 종가 ÷ n 거래일 전 종가 − 1, b = SPY 같은 식,
// gap = (a − b) × 100 (%p, +면 SPY 보다 더 오름 · 덜 내림). 공통 날짜가 n+1 개 미만이면 그 창은 null + why.
// beat = 1년 창(공통 날짜 253개) 안 이웃 공통 날짜끼리 일간 수익률에서 종목 > SPY 인 날 수, cnt = 셈한 날 수(252). 같으면 나은 날로 세지 않음.
// 돌려주는 값 { w: [{n, a, b, gap, from, to}], beat, cnt, last, lagMkt }. mkt 가 없거나 공통 날짜 3개 미만이면 null.
const CO_REL_N = [21, 63, 252];
function coRelFacts(rows, mkt) {
  if (!rows || !mkt || rows.length < 3 || mkt.length < 3) return null;
  const m = {}; mkt.forEach(r => { if (r && r.d && r.c > 0) m[r.d] = r.c; });
  const com = rows.filter(r => r && r.d && r.c > 0 && m[r.d] != null).map(r => ({ d: r.d, a: r.c, b: m[r.d] }));
  if (com.length < 3) return null;
  const L = com.length - 1, lbl = n => n === 252 ? "1년" : n + "거래일";
  const w = CO_REL_N.map(n => {
    if (com.length < n + 1) return { n, gap: null, why: lbl(n) + ": 두 종목에 함께 있는 거래일 " + com.length + "개 — " + (n + 1) + "개 이상 필요" };
    const f = com[L - n], a = (com[L].a / f.a - 1) * 100, b = (com[L].b / f.b - 1) * 100;
    return { n, a, b, gap: a - b, from: f.d, to: com[L].d };
  });
  const out = { w, last: com[L].d, lagMkt: com[L].d !== rows[rows.length - 1].d, beat: null, cnt: 0 };
  if (com.length >= 253) {
    let k = 0, c = 0;
    for (let i = L - 251; i <= L; i++) { const x = com[i].a / com[i - 1].a - 1, y = com[i].b / com[i - 1].b - 1; c++; if (x > y) k++; }
    Object.assign(out, { beat: k, cnt: c, from1: com[L - 252].d });
  } else out.beatWhy = "1년 나은 날: 두 종목에 함께 있는 거래일 " + com.length + "개 — 253개 이상 필요";
  return out;
}
// 2027-01-01 21:10 저장된 시세 칸 "S&P 500(SPY)가 오른 날 · 내린 날" 보강(coUdFacts, 목록 3 종목 비교): 베타 · 상관은 평균 한 숫자라서,
// 시장이 오를 때와 내릴 때 이 종목이 각각 어떻게 움직였는지(올라갈 때 더 따라가고 내려갈 때 덜 빠졌는지)는 차트 탭(QQQ 기준) 말고는 볼 곳이 없었다.
// rows · mkt = 저장된 일봉(오래된 것부터, 분할 조정 · 배당 미반영; mkt = coBetaSpy() 의 SPY 일봉). 새 외부 자료 없음. 종가 기준.
// coBetaFacts 와 같게 두 묶음에 모두 있는 날짜만 씀. 창 = 최근 min(252, 공통 날짜 − 1) 개 일간 수익률(이웃 공통 날짜끼리), CO_UD_MIN(60) 개 미만이면 null + why.
// SPY 일간 수익률 y > 0 = 오른 날, y < 0 = 내린 날(0 은 어느 쪽에도 안 셈). big 경계는 부동소수 오차를 생각해 1e-9 여유. 묶음마다 n · a(이 종목 평균 %) · b(SPY 평균 %) · cap = a ÷ b × 100(포착률 %) · same(이 종목도 같은 방향이었던 날 수).
// big = SPY 가 CO_UD_BIG(−1)% 이하로 내린 날 묶음(같은 값들, 0 번이면 n 0). 돌려주는 값 { up, dn, big, cnt, from, to, last, lagMkt, full(252개 창이면 true) } | { why } | null.
const CO_UD_MIN = 60, CO_UD_BIG = -1;
function coUdFacts(rows, mkt) {
  if (!rows || !mkt || rows.length < 3 || mkt.length < 3) return null;
  const m = {}; mkt.forEach(r => { if (r && r.d && r.c > 0) m[r.d] = r.c; });
  const com = rows.filter(r => r && r.d && r.c > 0 && m[r.d] != null).map(r => ({ d: r.d, a: r.c, b: m[r.d] }));
  if (com.length < 3) return null;
  const k = Math.min(252, com.length - 1);
  if (k < CO_UD_MIN) return { why: "두 종목에 함께 있는 거래일 " + com.length + "개 — " + (CO_UD_MIN + 1) + "개 이상 필요" };
  const t = com.slice(-(k + 1)), g = () => ({ n: 0, sa: 0, sb: 0, same: 0 });
  const up = g(), dn = g(), big = g();
  for (let i = 1; i < t.length; i++) {
    const x = (t[i].a / t[i - 1].a - 1) * 100, y = (t[i].b / t[i - 1].b - 1) * 100;
    const add = o => { o.n++; o.sa += x; o.sb += y; if ((y > 0 && x > 0) || (y < 0 && x < 0)) o.same++; };
    if (y > 0) add(up); else if (y < 0) { add(dn); if (y <= CO_UD_BIG + 1e-9) add(big); }
  }
  const fin = o => o.n ? { n: o.n, a: o.sa / o.n, b: o.sb / o.n, cap: o.sb !== 0 ? o.sa / o.sb * 100 : null, same: o.same } : { n: 0 };
  const last = com[com.length - 1].d;
  return { up: fin(up), dn: fin(dn), big: fin(big), cnt: k, from: t[0].d, to: last, last, full: k === 252, lagMkt: last !== rows[rows.length - 1].d };
}
// SPY 일봉: books 에 있으면 그것, 없으면 nextday.js 가 data/SPY.csv 를 한 번 읽어 둔 NXDS.spy(symcopy.js sycSpyRows 와 같은 길). 아직이면 읽기를 부탁하고 다 읽으면 coBetaAgain 이 기업 정보를 다시 그림. 못 읽으면 null(칸 없음).
function coBetaAgain() { try { if (typeof currentTab !== "undefined" && currentTab === "explore" && typeof X !== "undefined" && X.mode === "company" && CO.sym && typeof paintCompany === "function") paintCompany(); } catch (e) { /* 다시 못 그려도 다음 열 때 보임 */ } }
function coBetaSpy() {
  if (typeof books !== "undefined" && books.SPY && books.SPY.rows) return books.SPY.rows;
  try { if (typeof NXDS === "undefined") return null; if (!NXDS.st && typeof nxdSpyLoad === "function") nxdSpyLoad(coBetaAgain); return Array.isArray(NXDS.spy) ? NXDS.spy : null; } catch (e) { return null; }
}
// 2027-01-01 20:31 저장된 시세 칸 "배당 더한 등락" 보강(coTotFacts, 목록 9 사용성 · 로드맵 O): 저장 종가는 배당 미반영이라 배당을 주는 종목은
// 실제로 들고 있던 사람의 몫(주가 + 받은 배당)보다 등락률이 낮게 보였다(glossary "배당 미반영"). 이제 63거래일 · 1년 창마다 배당을 다시 산 것으로 친 등락을 함께 보인다.
// rows = 저장된 일봉(오래된 것부터, 분할 조정 · 배당 미반영), hist = [{ex, amount}](회사 · 운용사가 발표한 배당만, 분할 조정 안 함),
// splits = index.json 의 그 종목 splits([{date}] 또는 ["YYYY-MM-DD"]), coverFrom = 배당 기록이 덮는 가장 이른 날(창 시작이 이보다 앞이면 "배당 기록 모자람", null 이면 따지지 않음).
// 창 n(CO_TOT_N = 63 · 252) = 저장 거래일 n+1 개: f = n 거래일 전 행, L = 마지막 행. 배당락일(ex)이 (f.d, L.d] 안인 배당마다
// 그 날(없으면 그 뒤 첫 저장 거래일) 종가 Ce 로 (Ce + 배당) ÷ Ce 를 곱함(배당을 그날 종가로 다시 산 셈, 세금 · 수수료 없음).
// pr = L.c ÷ f.c − 1, tr = L.c ÷ f.c × 곱 − 1, add = tr − pr (%p), sum = 배당 합, cnt = 횟수. 창 안에 분할이 끼면(종가는 분할 조정, 배당은 안 됨) 셈하지 않는다.
// 돌려주는 값 { w: [{n, pr, tr, add, sum, cnt, from, to}] 또는 {n, tr:null, why}, last, yld(1년 배당 합 ÷ 마지막 종가 × 100 | null) }. 행 3개 미만이면 null.
const CO_TOT_N = [63, 252];
function coTotFacts(rows, hist, splits, coverFrom) {
  const R = (Array.isArray(rows) ? rows : []).filter(r => r && !r.live && r.d && r.c > 0);
  if (R.length < 3) return null;
  const H = (Array.isArray(hist) ? hist : []).filter(h => h && h.ex && typeof h.amount === "number" && isFinite(h.amount) && h.amount > 0);
  const SP = (Array.isArray(splits) ? splits : []).map(x => (typeof x === "string" ? x : x && x.date)).filter(Boolean);
  const L = R.length - 1, lbl = n => n === 252 ? "1년" : n + "거래일";
  const w = CO_TOT_N.map(n => {
    if (R.length < n + 1) return { n, tr: null, why: lbl(n) + ": 저장된 거래일 " + R.length + "개 — " + (n + 1) + "개 이상 필요" };
    const f = R[L - n], from = f.d, to = R[L].d;
    if (coverFrom && from < coverFrom) return { n, tr: null, why: lbl(n) + ": 배당 기록 모자람(" + from + " 시작, 기록은 " + coverFrom + "부터 덮음)" };
    if (SP.some(s => s > from && s <= to)) return { n, tr: null, why: lbl(n) + ": 창 안에 주식 분할이 있어 셈하지 않음" };
    let k = 1, sum = 0, cnt = 0;
    H.filter(h => h.ex > from && h.ex <= to).forEach(h => {
      let i = L - n + 1; while (i <= L && R[i].d < h.ex) i++;
      if (i > L) return;
      k *= (R[i].c + h.amount) / R[i].c; sum += h.amount; cnt++;
    });
    const pr = (R[L].c / f.c - 1) * 100, tr = (R[L].c / f.c * k - 1) * 100;
    return { n, pr, tr, add: tr - pr, sum: Math.round(sum * 10000) / 10000, cnt, from, to };
  });
  const y = w[w.length - 1];
  return { w, last: R[L].d, yld: y.tr != null ? y.sum / R[L].c * 100 : null };
}
// 배당 기록 고르기: 주식 = data/dividends.json(CO_DIVS, 기록 첫 배당락일 − FIN_PAY_COVER 일부터 덮는다고 봄), ETF = data/etf_dividends.json(CO_SDIV, 2025-01-01 부터 받음).
// → {st:"ok", hist, coverFrom, src, none} | {st:"wait"} | {st:"unk"}. 두 파일은 한 번씩만 읽고, 읽으면 기업 정보를 다시 그림(coLoadDivs · coSdivLoad).
function coTotSrc(sym) {
  if (CO_DIVS.state === "idle") coLoadDivs();
  if (typeof CO_SDIV !== "undefined" && CO_SDIV.state === "idle" && typeof coSdivLoad === "function") coSdivLoad();
  const sd = typeof CO_SDIV !== "undefined" ? CO_SDIV : { state: "failed" };
  const D = CO_DIVS.state === "ok" ? CO_DIVS.d : null, E = sd.state === "ok" ? sd.j : null;
  const inL = (j, k) => !!(j && Array.isArray(j[k]) && j[k].indexOf(sym) >= 0), sT = (j, r) => esc((r && r.source) || "Alpha Vantage DIVIDENDS") + " · " + esc((r && r.fetched_kst) || (j && j.updated_at_kst) || "–") + " 한국시간에 받음";
  const rec = D && D.symbols[sym];
  if (rec && Array.isArray(rec.history)) {
    const ex = rec.history.map(h => h && h.ex).filter(Boolean).sort();
    const cf = ex.length ? new Date(Date.parse(ex[0]) - FIN_PAY_COVER * FIN_DAY).toISOString().slice(0, 10) : null;
    return { st: "ok", hist: rec.history, coverFrom: cf, src: "data/dividends.json(" + sT(D, rec) + ")", none: false };
  }
  const er = E && E.symbols && E.symbols[sym];
  if (er && Array.isArray(er.history)) return { st: "ok", hist: er.history, coverFrom: "2025-01-01", src: "data/etf_dividends.json(" + sT(E, er) + ", 2025-01-01 이후 배당락만)", none: false };
  if (inL(D, "checked_none")) return { st: "ok", hist: [], coverFrom: null, src: "data/dividends.json(" + sT(D, null) + ") — 발표된 배당 없음", none: true };
  if (inL(E, "checked_none")) return { st: "ok", hist: [], coverFrom: null, src: "data/etf_dividends.json(" + sT(E, null) + ") — 분배 기록 없음", none: true };
  if (CO_DIVS.state === "loading" || sd.state === "loading") return { st: "wait" };
  return { st: "unk" };
}
// 시가총액 순위: 회사 한 곳을 한 번만 세어(firms = uniqueCompanies 결과) 이 종목보다 시가총액이 큰 회사 수 + 1.
// 돌려주는 값 { rank, total } — 시가총액이 없으면 null
function capRank(firms, x) {
  if (!x || x.cap_b == null) return null;
  const bigger = firms.filter(f => f.cap_b != null && f.cap_b > x.cap_b && (f.name || f.sym) !== (x.name || x.sym)).length;
  return { rank: bigger + 1, total: firms.filter(f => f.cap_b != null).length };
}
// 같은 섹터·같은 산업 종목(자기 자신 포함), 시가총액 큰 순
function peersOf(items, x) {
  if (!x || !x.sector || !x.industry) return [];
  return items.filter(v => v.sector === x.sector && v.industry === x.industry)
    .sort((a, b) => (b.cap_b || 0) - (a.cap_b || 0) || (a.sym < b.sym ? -1 : 1));
}
// 회사 소개 자료(data/company/<티커>.json)를 화면에 보일 [이름, 값] 줄로 바꾼다. 출처에서 확인하지 못한 항목(null)은 값이 null 로 남는다.
// 홈페이지는 https 주소일 때만 돌려준다.
function profileFacts(p) {
  if (!p) return [];
  const ymd = v => /^\d{4}-\d{2}-\d{2}$/.test(v || "") ? v.slice(0, 4) + "년 " + +v.slice(5, 7) + "월 " + +v.slice(8) + "일" : null;
  const emp = typeof p.employees === "number" && p.employees > 0
    ? p.employees.toLocaleString("en-US") + "명" + (ymd(p.employees_asof) ? " (" + ymd(p.employees_asof) + " 기준)" : " (기준일 미표시)") : null;
  const site = typeof p.website === "string" && /^https:\/\/[a-z0-9.-]+(\/[^\s"'<>]*)?$/i.test(p.website) ? p.website : null;
  return [["거래소", p.exchange || null], ["상장일", ymd(p.ipo_date)], ["직원 수", emp], ["공식 홈페이지", site]];
}
// ── 재무 (2026-12-19 개발 작업, 로드맵 P): SEC 공시 값으로 만든 data/company/<티커>_fin.json 을 보여 준다 ──
// 계산만 하는 함수(fin…)는 node 로 테스트할 수 있다. 값은 회사가 SEC 에 낸 숫자 그대로이며 추정·전망을 만들지 않는다.
const FIN_DAY = 86400000, FIN_Q = 8, FIN_A = 5, FIN_SHARE_JUMP = 1.4;   // 분기 8개·연간 5개, 주식 수가 1.4배 넘게 달라지면 EPS 기준이 바뀐 것으로 본다(분할 등)
// SEC companyconcept 의 units 배열 → { q: 분기 목록, a: 연간 목록 } (끝 날짜 오름차순, 각 {start,end,val,filed,derived}).
// 기간 길이로 분기(80~100일)·연간(340~380일)을 고르고, 같은 기간이 여러 번 공시됐으면 가장 나중에 낸 값(정정·분할 반영)을 쓴다.
// 회계 4분기 단독 값이 없으면 연간 − 앞의 3개 분기로 채운다(derived:true). lens.js 의 lsQuarters 와 같은 방식.
function finPeriods(units) {
  const by = {};
  (Array.isArray(units) ? units : []).forEach(x => {
    if (!x || !x.start || !x.end || x.val == null || !isFinite(+x.val)) return;
    const k = x.start + "|" + x.end;
    if (!by[k] || String(x.filed || "") > String(by[k].filed || "")) by[k] = { start: x.start, end: x.end, val: +x.val, filed: x.filed || "" };
  });
  const all = Object.keys(by).map(k => Object.assign(by[k], { days: (Date.parse(by[k].end) - Date.parse(by[k].start)) / FIN_DAY + 1 }));
  const newer = (m, x, derived) => { if (!m[x.end] || x.filed > m[x.end].filed) m[x.end] = { start: x.start, end: x.end, val: x.val, filed: x.filed, derived: !!derived }; };
  const Q = all.filter(x => x.days >= 80 && x.days <= 100), A = all.filter(x => x.days >= 340 && x.days <= 380), q = {}, a = {};
  Q.forEach(x => newer(q, x)); A.forEach(x => newer(a, x));
  Object.keys(a).forEach(end => {
    const y = a[end]; if (q[end]) return;
    const inside = Object.keys(q).map(k => q[k]).filter(v => !v.derived && Date.parse(v.start) >= Date.parse(y.start) - 4 * FIN_DAY && Date.parse(v.end) <= Date.parse(y.end) + 4 * FIN_DAY).sort((m, n) => (m.end < n.end ? -1 : 1));
    if (inside.length !== 3) return;
    const last = inside[2], gap = (Date.parse(y.end) - Date.parse(last.end)) / FIN_DAY, lead = (Date.parse(inside[0].start) - Date.parse(y.start)) / FIN_DAY;
    if (gap < 80 || gap > 100 || Math.abs(lead) > 4) return;
    q[end] = { start: new Date(Date.parse(last.end) + FIN_DAY).toISOString().slice(0, 10), end, val: y.val - inside.reduce((t, v) => t + v.val, 0), filed: y.filed, derived: true };
  });
  const list = m => Object.keys(m).sort().map(k => m[k]);
  return { q: list(q), a: list(a) };
}
// 같은 항목을 회사가 여러 태그로 낸 경우(매출 태그가 중간에 바뀐 회사 등): 가장 최근 기간이 있는 태그를 먼저 쓰고, 그 태그에 없는 기간만 다른 태그로 채운다
function finMergeTags(sets) {
  const lastEnd = p => (p.q.length ? p.q[p.q.length - 1].end : "") > (p.a.length ? p.a[p.a.length - 1].end : "") ? p.q[p.q.length - 1].end : (p.a.length ? p.a[p.a.length - 1].end : "");
  const ord = (sets || []).filter(s => s && s.p && (s.p.q.length || s.p.a.length)).sort((m, n) => (lastEnd(m.p) < lastEnd(n.p) ? 1 : -1));
  const out = { q: {}, a: {}, tags: ord.map(s => s.tag) };
  ord.forEach(s => ["q", "a"].forEach(k => s.p[k].forEach(x => { if (!out[k][x.end]) out[k][x.end] = Object.assign({ tag: s.tag }, x); })));
  return out;
}
// EPS 기준 점검: 순이익 ÷ EPS = 그 기간의 주식 수. 주식 분할이 있으면 분할 뒤 공시에 다시 실리지 않은 옛 기간의 EPS 는 옛 주식 수 기준이라 지금 값과 견줄 수 없다.
// EPS 는 센트 단위로 반올림돼 있으므로 주식 수를 범위(순이익 ÷ (EPS ± 0.005))로 보고, 가장 최근 기간부터 거슬러 올라가며 기준 범위와 FIN_SHARE_JUMP 배 넘게 어긋나는 기간에 eps_old:true 를 붙인다.
// 순이익과 EPS 의 부호가 다른 기간(기준이 섞인 계산값)도 붙인다. 한 번 어긋난 뒤로는 범위가 좁아(±1.5배 안) 확실히 맞는 기간만 남긴다.
function finShareRange(r) {
  if (!r || r.ni == null || r.eps == null || r.ni === 0) return null;
  const a = Math.abs(r.ni), e = Math.abs(r.eps);
  if (e >= 0.01 && r.ni * r.eps < 0) return "bad";
  return { lo: a / (e + 0.005), hi: e > 0.005 ? a / (e - 0.005) : Infinity };
}
// rows 는 끝 날짜 오름차순. seed = 먼저 본 목록(분기)의 기준 범위 — 연간 목록을 볼 때 넘겨 준다. 돌려주는 값 { seed 다음 목록에 넘길 기준 범위, old 붙인 기간 수 }
function finEpsBasis(rows, seed) {
  let R = seed || null, out = seed || null, broke = false, old = 0;
  const sharp = I => I.hi / I.lo <= 1.5;
  for (let i = rows.length - 1; i >= 0; i--) {
    const r = rows[i], I = finShareRange(r); let bad = false;
    if (I === null) bad = broke && r.eps != null;
    else if (I === "bad") { bad = true; broke = true; }
    else if (!R) { R = I; out = out || I; }
    else if (!(I.lo <= R.hi * FIN_SHARE_JUMP && I.hi * FIN_SHARE_JUMP >= R.lo)) { bad = true; broke = true; }
    else if (broke && !sharp(I)) bad = true;
    else if (sharp(I)) { if (!out || !sharp(out)) out = I; R = I; }
    if (bad) { r.eps_old = true; old++; } else delete r.eps_old;
  }
  return { seed: out, old };
}
// raw = { rev: [{tag, units}], op: [...], ni: [...], eps: [...] } → 화면이 읽는 자료(분기 최근 FIN_Q 개·연간 최근 FIN_A 개, 끝 날짜 오름차순)
function finBuild(sym, cik, raw) {
  const KEYS = ["rev", "op", "ni", "eps"], m = {}, tags = {};
  KEYS.forEach(k => { m[k] = finMergeTags((raw[k] || []).map(t => ({ tag: t.tag, p: finPeriods(t.units) }))); tags[k] = m[k].tags; });
  if (tags.ni.length > 1) { ["q", "a"].forEach(kind => Object.keys(m.ni[kind]).forEach(e => { if (m.ni[kind][e].tag !== tags.ni[0]) delete m.ni[kind][e]; })); tags.ni = [tags.ni[0]]; }   // 순이익은 뜻이 다른 태그를 섞지 않는다(가장 최근까지 있는 태그 하나만)
  const rowsOf = kind => {
    const ends = {}; ["rev", "ni"].forEach(k => Object.keys(m[k][kind]).forEach(e => { ends[e] = 1; }));
    const rows = Object.keys(ends).sort().map(end => {
      const r = { end, start: null }, d = [];
      KEYS.forEach(k => { const x = m[k][kind][end]; r[k] = x ? x.val : null; if (x) { r.start = r.start || x.start; if (x.derived) d.push(k); if (!r.filed || x.filed > r.filed) r.filed = x.filed; } });
      if (d.length) r.derived = d;
      return r;
    });
    return rows;
  };
  const qAll = rowsOf("q"), aAll = rowsOf("a"), basis = finEpsBasis(qAll); finEpsBasis(aAll, basis.seed);   // 분기(가장 최근 공시)에서 잡은 주식 수 기준으로 연간도 본다
  const quarters = qAll.slice(-FIN_Q), annual = aAll.slice(-FIN_A);
  const filed = quarters.concat(annual).map(r => r.filed || "").sort().pop() || null;
  return { sym, cik, currency: "USD", tags, latest_filed: filed, quarters, annual };
}
// 최근 4개 분기 합(TTM). 4개가 이어져 있지 않거나(끝 날짜 간격 80~100일) 값이 하나라도 없으면 null. EPS 는 기준이 다른 분기가 섞이면 null
function finTtm(qs, key) {
  if (!Array.isArray(qs) || qs.length < 4) return null;
  const l = qs.slice(-4);
  for (let i = 0; i < 4; i++) {
    if (l[i][key] == null || (key === "eps" && l[i].eps_old)) return null;
    if (i) { const d = (Date.parse(l[i].end) - Date.parse(l[i - 1].end)) / FIN_DAY; if (d < 80 || d > 100) return null; }
  }
  return { val: l.reduce((t, r) => t + r[key], 0), from: l[0].start, end: l[3].end, derived: l.some(r => (r.derived || []).indexOf(key) >= 0) };
}
// i 번째 기간의 값이 1년 전 같은 기간(끝 날짜가 365일 전 ±20일)보다 몇 % 늘었는지. 1년 전 값이 0 이하이거나 없으면 null(적자에서의 증가율은 뜻이 없어 계산하지 않는다)
function finYoy(rows, i, key) {
  const a = rows[i]; if (!a || a[key] == null || (key === "eps" && a.eps_old)) return null;
  const t = Date.parse(a.end) - 365 * FIN_DAY, b = rows.find(r => Math.abs(Date.parse(r.end) - t) <= 20 * FIN_DAY);
  if (!b || b[key] == null || b[key] <= 0 || (key === "eps" && b.eps_old)) return null;
  return (a[key] / b[key] - 1) * 100;
}
const finMargin = (num, den) => (num != null && den != null && den > 0 ? num / den * 100 : null);
// 금액을 억 달러로 적을 때의 소수 자리: 가장 큰 값이 1,000억 달러 이상이면 0자리, 100억 달러 이상이면 1자리, 그보다 작으면 2자리
function finDec(rows) {
  let mx = 0; rows.forEach(r => ["rev", "op", "ni"].forEach(k => { if (r[k] != null) mx = Math.max(mx, Math.abs(r[k])); }));
  return mx >= 1e11 ? 0 : mx >= 1e10 ? 1 : 2;
}
// 달러 금액 → 억 달러 숫자 글자. 반올림해 0 이 되면 부호를 붙이지 않는다
function finAmt(v, dec) {
  if (v == null || !isFinite(v)) return "–";
  const t = (Math.abs(v) / 1e8).toLocaleString("en-US", { minimumFractionDigits: dec, maximumFractionDigits: dec });
  return (v < 0 && parseFloat(t.replace(/,/g, "")) !== 0 ? "\u2212" : "") + t;
}
const finEps = v => (v == null || !isFinite(v) ? "–" : (v < 0 ? "\u2212" : "") + "$" + Math.abs(v).toFixed(2));
const finPct = (v, dec = 1) => (v == null || !isFinite(v) ? "–" : (v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(Math.abs(v) >= 100 ? 0 : dec) + "%");
const finWhen = end => end.slice(2, 4) + "." + end.slice(5, 7);   // "2026-12-03" → "26.12" (그 기간이 끝난 해·달)
// 작은 막대 그림(SVG 글자). 0 선을 기준으로 위(파랑)·아래(빨강). 값이 없는 칸은 비운다
function finBars(vals, w = 150, h = 54) {
  const v = vals.map(x => (x == null || !isFinite(x) ? null : x)), hi = Math.max(0, ...v.map(x => x || 0)), lo = Math.min(0, ...v.map(x => x || 0)), span = hi - lo || 1;
  const n = v.length || 1, bw = w / n, zero = 2 + (h - 4) * (hi / span);
  const bars = v.map((x, i) => { if (x == null) return ""; const bh = Math.max(1, Math.abs(x) / span * (h - 4)), y = x >= 0 ? zero - bh : zero;
    return `<rect x="${(i * bw + bw * 0.16).toFixed(1)}" y="${y.toFixed(1)}" width="${(bw * 0.68).toFixed(1)}" height="${bh.toFixed(1)}" rx="1.5" fill="${x >= 0 ? "var(--ma20)" : "var(--down)"}"${i === n - 1 ? "" : ' opacity=".62"'}/>`; }).join("");
  return `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true"><line x1="0" x2="${w}" y1="${zero.toFixed(1)}" y2="${zero.toFixed(1)}" stroke="var(--line)" stroke-width="1"/>${bars}</svg>`;
}
if (typeof module !== "undefined") module.exports = { pctOver, priceFacts, capRank, peersOf, profileFacts, finPeriods, finMergeTags, finShareRange, finEpsBasis, finBuild, finTtm, finYoy, finMargin, finDec, finAmt, finEps, finPct, finWhen, finBars, FIN_Q, FIN_A };
if (typeof module !== "undefined") Object.assign(module.exports, { coYearFacts, CO_YEAR_N });
if (typeof module !== "undefined") Object.assign(module.exports, { coTotFacts, coTotSrc, CO_TOT_N });
if (typeof module !== "undefined") Object.assign(module.exports, { coStreakFacts, CO_STK_MIN });   // 2027-01-01 18:50
if (typeof module !== "undefined") Object.assign(module.exports, { coMonthFacts, CO_MON_N });   // 2027-01-01 19:10
if (typeof module !== "undefined") Object.assign(module.exports, { coGapFacts, CO_GAP_MIN });   // 2027-01-01 19:31
if (typeof module !== "undefined") Object.assign(module.exports, { coVolFacts, CO_VOL_N, CO_VOL_TOP });   // 2027-01-01 18:33
if (typeof module !== "undefined") Object.assign(module.exports, { coDayFacts });   // 2027-01-01 18:11
if (typeof module !== "undefined") Object.assign(module.exports, { coDrawFacts, CO_DRAW_BIG });   // 2027-01-01 21:50
if (typeof module !== "undefined") Object.assign(module.exports, { coMaFacts, CO_MA_N });   // 2027-01-01 17:50
if (typeof module !== "undefined") Object.assign(module.exports, { coBetaFacts, CO_BETA_N });   // 2027-01-01 17:31
if (typeof module !== "undefined") Object.assign(module.exports, { coUdFacts, CO_UD_MIN, CO_UD_BIG });   // 2027-01-01 21:10
if (typeof module !== "undefined") Object.assign(module.exports, { coRiskFacts, CO_RISK_V });   // 2027-01-01 17:10   // 2027-01-01 16:50 (위 module.exports = … 뒤에 둬야 덮이지 않음)
// ── 저장된 시세 한눈 요약 (2027-01-01 21:31 개발 작업, 목록 9 사용성 · 로드맵 J · O 보강) ──
// "저장된 시세" 칸에 16:50~21:10 회차들이 묶음(h3.cogrp)을 12개 붙여 휴대폰에서는 모두 접혀 있다(cosub.js). 그 가운데 자주 보는 여섯 묶음의 대표 숫자를
// 기본 설명 줄 바로 아래 한 상자(class finsum — 재무 · ETF 한눈 요약과 같은 꼴, CSS 같이 씀)에 모아 늘 보이게 하고, 줄마다 "자세히"로 그 묶음을 펼쳐 그 자리로 간다.
// 새 셈은 없다 — paintCompany 가 이미 구한 yf(coYearFacts) · rk(coRiskFacts) · rl(coRelFacts) · bt(coBetaFacts) · ma(coMaFacts) · tt(coTotFacts) 값을 그대로 옮긴다.
// 줄이 하나도 없으면 상자 없음. 값이 없는 칸은 "–", 묶음 자체가 없으면 그 줄을 뺀다. 상자는 div 라 cosub.js 가 접지 않는다. 평가 · 전망 · 추천 아님.
const CO_PRSUM_GO = { ytd: "올해 들어 · 1년 범위", risk: "흔들림 · 낙폭", rel: "S&P 500(SPY)보다 더 · 덜 오른 정도", beta: "S&P 500(SPY) 대비 베타 · 상관",
  ma: "이동평균(50 · 200거래일) 대비", tot: "배당 더한 등락",
  draw: "고점 아래 · 회복", ud: "S&P 500(SPY)가 오른 날 · 내린 날",   // 2027-01-01 22:10 draw · ud 줄 더함
  mon: "달마다 등락", stk: "연속 오른 · 내린 날", vol: "거래량 흐름",   // 2027-01-01 22:31 mon · stk · vol 줄 더함
  day: "1년 하루 등락 나눔", gap: "하루 폭 · 시초 갭" };   // 2027-01-01 22:50 day · gap 줄 더함
// 2027-01-01 22:50: dy(coDayFacts) → "day" 줄(vol 다음, why 가 없고 cnt > 0 일 때만: up · cnt · upPct · avgUp · avgDn), gp(coGapFacts) → "gap" 줄(day 다음, rng20 이 있을 때만: rng20 · rng1 · gu · gd · fu · fd, 1년 값 없으면 20거래일만). 새 셈 없음.
// f = { yf, rk, rl, bt, ma, tt, dw, ud, mo, sk, vf, dy, gp } (없는 것은 null) → { lines: [{id, ...}] }
// 2027-01-01 22:31: mo(coMonthFacts) → "mon" 줄(ytd 다음, mtd 가 있을 때만), sk(coStreakFacts) → "stk" 줄(ma 다음), vf(coVolFacts) → "vol" 줄(stk 다음, r50 이 있을 때만). 새 셈 없음.
// 2027-01-01 22:10: dw(coDrawFacts) → "draw" 줄(risk 다음), ud(coUdFacts) → "ud" 줄(beta 다음). why 가 있거나 값이 없으면 그 줄을 뺀다. 새 셈 없음.
function coPrSumOf(f) {
  const F = f || {}, out = { lines: [] }, lastW = o => o && Array.isArray(o.w) && o.w.length ? o.w[o.w.length - 1] : null;
  const yf = F.yf; if (yf && (yf.ytd != null || yf.pos1 != null)) out.lines.push({ id: "ytd", year: yf.year, ytd: yf.ytd, pos1: yf.pos1 == null ? null : yf.pos1 });
  const mo = F.mo; if (mo && mo.mtd != null && mo.cur) out.lines.push({ id: "mon", cur: mo.cur, mtd: mo.mtd, baseD: mo.base ? mo.base.d : null, up: mo.best ? mo.up : null, n: mo.best ? mo.n : null });
  const rk = F.rk; if (rk && (rk.v63 != null || rk.mdd != null)) out.lines.push({ id: "risk", v63: rk.v63, mdd: rk.mdd == null ? null : rk.mdd, rec: !!rk.rec });
  const dw = F.dw; if (dw && !dw.why && dw.cur && dw.big) out.lines.push({ id: "draw", under: dw.cur.under, dd: dw.cur.dd, need: dw.cur.need, pkD: dw.cur.pkD, bigN: dw.big.n, bigRec: dw.big.rec });
  const rw = lastW(F.rl); if (rw && rw.gap != null) out.lines.push({ id: "rel", n: rw.n, gap: rw.gap, a: rw.a, b: rw.b, beat: F.rl.beat == null ? null : F.rl.beat, cnt: F.rl.cnt });
  const bw = lastW(F.bt); if (bw && bw.beta != null) out.lines.push({ id: "beta", n: bw.n, beta: bw.beta, corr: bw.corr });
  const ud = F.ud; if (ud && !ud.why && ud.up && ud.dn && (ud.up.cap != null || ud.dn.cap != null)) out.lines.push({ id: "ud", up: ud.up, dn: ud.dn, full: !!ud.full, cnt: ud.cnt });
  const ma = F.ma; if (ma && ma.d200 != null) out.lines.push({ id: "ma", d200: ma.d200, above: ma.above, run: ma.run, runCap: !!ma.runCap });
  const sk = F.sk; if (sk && sk.dir) out.lines.push({ id: "stk", dir: sk.dir, cur: sk.cur, cap: !!sk.curCap, pct: sk.curPct, from: sk.curFrom, upN: sk.upMax ? sk.upMax.n : null, dnN: sk.dnMax ? sk.dnMax.n : null });
  const vf = F.vf; if (vf && vf.r50 != null) out.lines.push({ id: "vol", r50: vf.r50, lastD: vf.lastD, r20y: vf.r20y == null ? null : vf.r20y });
  const dy = F.dy; if (dy && !dy.why && dy.cnt > 0) out.lines.push({ id: "day", up: dy.up, dn: dy.dn, cnt: dy.cnt, upPct: dy.upPct, avgUp: dy.avgUp, avgDn: dy.avgDn });   // 2027-01-01 22:50
  const gp = F.gp; if (gp && gp.rng20 != null) out.lines.push({ id: "gap", rng20: gp.rng20, rng1: gp.rng1 == null ? null : gp.rng1, gu: gp.rng1 == null ? null : gp.gu, gd: gp.rng1 == null ? null : gp.gd, fu: gp.fu, fd: gp.fd });   // 2027-01-01 22:50
  const tw = lastW(F.tt); if (tw && tw.tr != null) out.lines.push({ id: "tot", n: tw.n, tr: tw.tr, pr: tw.pr, add: tw.add });
  return out;
}
// 기본 설명 줄 바로 아래 "한눈 요약" 상자(HTML 글자). 숫자는 모두 직접 만든 글자(회사 · 커넥터 글 없음)
function coPrSumSection(f) {
  const o = coPrSumOf(f); if (!o.lines.length) return "";
  const tone = v => (v == null ? "" : v < 0 ? "down" : v > 0 ? "up" : ""), sg = (v, d = 2) => (v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(d);
  const pc = v => v == null ? "–" : `<b class="${tone(v)}">${sg(v)}%</b>`, pp = v => v == null ? "–" : `<b class="${tone(v)}">${sg(v)}%p</b>`;
  const lbl = n => n === 252 ? "1년" : n + "거래일";
  const txt = L => {
    if (L.id === "ytd") return `${esc(L.year)}년 들어 ${pc(L.ytd)} · 1년 범위 위치 <b>${L.pos1 == null ? "–" : Math.round(L.pos1) + "%"}</b><small>범위 위치 0% = 1년 최저, 100% = 1년 최고(장중 값)</small>`;
    if (L.id === "risk") return `63거래일 변동성 <b>${L.v63 == null ? "–" : L.v63.toFixed(1) + "%"}</b> · 1년 최대 낙폭 ${pc(L.mdd)}<small>${L.mdd == null ? "1년 값은 252거래일 쌓이면 표시" : L.mdd < 0 ? (L.rec ? "그 뒤 고점 종가 회복" : "아직 그 고점 종가 아래") : "1년 동안 고점 아래로 내려간 적 없음"}</small>`;
    if (L.id === "rel") return `${lbl(L.n)} SPY 대비 ${pp(L.gap)}<small>이 종목 ${sg(L.a)}% vs SPY ${sg(L.b)}%${L.beat != null ? " · SPY보다 나은 날 " + L.beat + "/" + L.cnt : ""}</small>`;
    if (L.id === "beta") return `${lbl(L.n)} 베타 <b>${L.beta.toFixed(2)}</b> · 상관 <b>${L.corr.toFixed(2)}</b><small>베타 1 = SPY 와 같은 크기로 움직임 · 상관 1 에 가까울수록 같은 방향</small>`;
    if (L.id === "ma") return `200거래일 평균 대비 ${pc(L.d200)}${L.above == null ? "" : ` · 평균 <b class="${L.above ? "up" : "down"}">${L.above ? "위" : "아래"}</b> ${L.run == null ? "–" : L.run + (L.runCap ? "+" : "")}거래일째`}<small>종가 단순 평균 기준</small>`;
    if (L.id === "draw") return (L.under ? `<b class="down">${L.under}거래일째</b> · ${pc(L.dd)} · 다시 고점까지 <b>+${L.need.toFixed(2)}%</b>` : `<b class="up">오늘이 1년 고점</b>(종가)`)
      + `<small>${L.under ? "고점 = " + esc(L.pkD) + " 종가 · " : ""}1년 −${CO_DRAW_BIG}% 넘은 하락 ${L.bigN}번 · 그중 회복 ${L.bigRec}번</small>`;
    if (L.id === "ud") { const cp = v => v == null ? "–" : Math.round(v) + "%", av = o => o && o.n ? sg(o.a) + "% vs SPY " + sg(o.b) + "%" : "없음";
      return `포착률 오른 날 <b>${cp(L.up.cap)}</b> · 내린 날 <b>${cp(L.dn.cap)}</b><small>${L.full ? "1년" : L.cnt + "거래일"} · SPY 오른 날(${L.up.n || 0}번) ${av(L.up)} · 내린 날(${L.dn.n || 0}번) ${av(L.dn)}</small>`; }
    if (L.id === "mon") return `${Number(L.cur.slice(5))}월 들어 ${pc(L.mtd)}${L.n ? ` · 최근 ${L.n}개월 중 오른 달 <b>${L.up}/${L.n}</b>` : ""}<small>${L.baseD ? esc(L.baseD) + " 종가(앞 달 마지막 거래일) 대비 · " : ""}이 달은 아직 끝나지 않았을 수 있음</small>`;   // 2027-01-01 22:31
    if (L.id === "stk") return (L.dir === "flat" ? `<b>보합</b>(마지막 날 종가 = 전날)` : `<b class="${L.dir === "up" ? "up" : "down"}">${L.dir === "up" ? "오른" : "내린"} 날 ${L.cur}${L.cap ? "+" : ""}일째</b>${L.pct == null ? "" : " · 그동안 " + pc(L.pct)}`)
      + `<small>${L.from && L.dir !== "flat" ? esc(L.from) + "부터 · " : ""}1년 최장 연속 상승 ${L.upN == null ? "–" : L.upN + "일"} · 하락 ${L.dnN == null ? "–" : L.dnN + "일"}</small>`;   // 2027-01-01 22:31
    if (L.id === "vol") return `마지막 날 거래량 <b>${L.r50.toFixed(2)}배</b>${L.r20y == null ? "" : ` · 20거래일 ÷ 1년 평균 <b>${L.r20y.toFixed(2)}배</b>`}<small>${esc(L.lastD)} 거래량 ÷ 그 앞 ${CO_VOL_N}거래일 평균 · 1배보다 크면 평소보다 많이 거래됨</small>`;   // 2027-01-01 22:31
    if (L.id === "day") return `오른 날 <b>${L.up}/${L.cnt}</b> (${Math.round(L.upPct)}%) · 평균 ${pc(L.avgUp)} / ${pc(L.avgDn)}<small>1년 종가 기준 · 오른 날 평균 / 내린 날 평균 · 보합 ${L.cnt - L.up - L.dn}번</small>`;   // 2027-01-01 22:50
    if (L.id === "gap") return `20거래일 평균 <b>${L.rng20.toFixed(2)}%</b>${L.rng1 == null ? "" : ` · 1년 <b>${L.rng1.toFixed(2)}%</b>`}<small>하루 폭 = (고가 − 저가) ÷ 전날 종가${L.gu == null ? " · 갭 횟수는 252거래일 쌓이면 표시" : ` · 1년 시초 갭 ±${CO_GAP_MIN}% 넘은 날 위 ${L.gu}번 · 아래 ${L.gd}번`}</small>`;   // 2027-01-01 22:50
    if (L.id === "tot") return `${lbl(L.n)} 배당 더함 ${pc(L.tr)} (배당 몫 ${pp(L.add)})<small>종가만 ${sg(L.pr)}% · 배당을 그날 종가로 다시 산 셈, 세금 · 수수료 없음</small>`;
    return "";
  };
  const name = { ytd: "올해 · 1년 범위", risk: "흔들림 · 낙폭", draw: "고점 아래", rel: "SPY보다", beta: "베타 · 상관", ud: "SPY 오른 · 내린 날", ma: "200일 평균", tot: "배당 더함", mon: "이번 달", stk: "지금 연속", vol: "거래량", day: "하루 등락", gap: "하루 폭" };
  const fold = coPrSumFold(o.lines.length);   // 2027-01-01 23:10 처음 CO_PRSUM_SHOW 줄만 · 더 보기
  const li = o.lines.map((L, i) => `<li${fold.hide && i >= fold.show ? ' class="coprx"' : ""}><span class="finsumk">${name[L.id]}</span><span class="finsumv">${txt(L)}</span><button type="button" class="finsumgo" data-coprsum="${L.id}" aria-label="${esc(CO_PRSUM_GO[L.id])} 묶음 펼쳐 보기">자세히</button></li>`).join("");
  const more = fold.hide ? `<button type="button" class="coprmore" data-coprmore="1" aria-expanded="${coPrSumOpen ? "true" : "false"}">${coPrSumMoreText(fold.hide, coPrSumOpen)}</button>` : "";
  return `<div class="finsum coprsum${coPrSumOpen ? " coprop" : ""}" role="group" aria-label="저장된 시세 한눈 요약"><p class="finsumh"><b>한눈 요약</b> <small>아래 접힌 묶음의 대표 숫자 모음 · "자세히"를 누르면 그 묶음이 펼쳐짐</small></p><ul>${li}</ul>${more}`
    + `<p class="foot">아래 묶음과 같은 저장 일봉(분할 조정)으로 같은 셈을 한 값을 옮겨 적은 것입니다(새 셈 없음). 배당 더함 줄만 배당 자료를 씁니다. 지난 숫자를 모은 것이며 좋다 · 나쁘다는 평가 · 전망 · 추천이 아닙니다.</p></div>`;
}
// ── 한눈 요약 접기 (2027-01-01 23:10 개발 작업, 목록 9 사용성 · 로드맵 J — 22:50 회차가 남긴 일) ──
// 요약 줄이 13줄까지 늘어 휴대폰(390px)에서 한 화면을 넘는다. 줄이 CO_PRSUM_SHOW + 2(=8)줄 이상이면 처음 CO_PRSUM_SHOW(6)줄만 보이고
// 나머지는 li.coprx(CSS 로 숨김), 아래 "나머지 N줄 더 보기" 버튼(button.coprmore[data-coprmore])으로 펼치고 "접기"로 다시 접는다.
// 7줄이면 1줄만 숨기는 것은 의미가 없어 모두 보인다. 펼침 상태는 coPrSumOpen(화면 안 변수 — 다시 그려도 유지, 새로 열면 접힘).
// 줄 순서 · 값 · "자세히"는 그대로. 숨긴 줄도 HTML 에 있어 찾기 · 읽어 주기 도구가 버튼을 눌러 펼칠 수 있다. 평가 · 추천 아님.
const CO_PRSUM_SHOW = 6;
let coPrSumOpen = false;
function coPrSumFold(n) { const k = Number(n) || 0; return k >= CO_PRSUM_SHOW + 2 ? { show: CO_PRSUM_SHOW, hide: k - CO_PRSUM_SHOW } : { show: k, hide: 0 }; }
function coPrSumMoreText(hide, open) { return open ? "접기 · 처음 " + CO_PRSUM_SHOW + "줄만" : "나머지 " + hide + "줄 더 보기"; }
// 버튼 누름 → 상자 클래스(coprop)와 버튼 글자 · aria-expanded 만 바꿈(화면 전체를 다시 그리지 않음). 접을 때 상자가 화면 위로 지나가 있으면 상자 머리로 돌아감.
function coPrSumToggle(btn) {
  const box = btn && btn.closest ? btn.closest(".coprsum") : null; if (!box) return;
  coPrSumOpen = !box.classList.contains("coprop");
  box.classList.toggle("coprop", coPrSumOpen);
  const hide = box.querySelectorAll("li.coprx").length;
  btn.textContent = coPrSumMoreText(hide, coPrSumOpen); btn.setAttribute("aria-expanded", coPrSumOpen ? "true" : "false");
  if (!coPrSumOpen) { const r = box.getBoundingClientRect(); if (r.top < 0) { const bar = document.getElementById("coJump"), off = bar && !bar.hidden ? bar.offsetHeight : 0; try { scrollTo({ top: Math.max(0, Math.round(scrollY + r.top - off - 6)) }); } catch (e) { /* 자리 그대로 */ } } }
}
if (typeof module !== "undefined") Object.assign(module.exports, { CO_PRSUM_SHOW, coPrSumFold, coPrSumMoreText, coPrSumToggle, coPrSumSection });   // 2027-01-01 23:10
// "자세히" → 그 묶음 제목(h3.cogrp)을 찾아 접혀 있으면 펼치고(cosub.js 머리글 누름과 같음) 바로가기 줄(cojump.js) 높이만큼 띄워 그 자리로 간다(finSumGo 와 같은 길)
function coPrSumGo(id) {
  const want = CO_PRSUM_GO[id], box = typeof document !== "undefined" ? document.getElementById("xCoView") : null; if (!want || !box) return;
  const own = h => { let t = ""; h.childNodes.forEach(n => { if (n.nodeType === 3 || (n.nodeType === 1 && !/^(SMALL|BUTTON|A)$/.test(n.tagName))) t += n.textContent; }); return t.replace(/\s+/g, " ").trim(); };
  const h = Array.from(box.querySelectorAll("h3")).find(x => own(x) === want); if (!h) return;
  if (h.getAttribute("aria-expanded") === "false") h.click();
  const bar = document.getElementById("coJump"), off = bar && !bar.hidden ? bar.offsetHeight : 0;
  const y = Math.max(0, Math.round(scrollY + h.getBoundingClientRect().top - off - 6));
  try { scrollTo({ top: y, behavior: "smooth" }); } catch (e) { scrollTo(0, y); }
  try { h.focus({ preventScroll: true }); } catch (e) { /* 자리만 옮김 */ }
}
if (typeof module !== "undefined") Object.assign(module.exports, { CO_PRSUM_GO, coPrSumOf, coPrSumSection, coPrSumGo });   // 2027-01-01 21:31
// ── 기간별 이익률 (2027-01-01 02:51 개발 작업, 로드맵 P 보강): 재무 칸의 분기 · 연간 표와 같은 행마다 영업이익률 · 순이익률과 1년 전 같은 기간 대비 변화(%p) ──
// 계산만: 이익률 = 이익 ÷ 매출 × 100(finMargin, 매출 0 이하 · 값 없음 → null), 소수 첫째 자리로 반올림한 뒤 차이를 셈(화면 숫자끼리 뺀 값과 같게).
// 1년 전 같은 기간 = 끝 날짜가 365일 전 ±20일인 행(finYoy 와 같은 맞춤). 그 행이 없거나 이익률이 없으면 차이 null. 결과는 최신이 위.
function finMarRound(v) { return v == null || !isFinite(v) ? null : Math.round(v * 10) / 10; }
function finMarginRows(rows) {
  if (!Array.isArray(rows)) return [];
  const mar = r => ({ om: finMarRound(finMargin(r.op, r.rev)), nm: finMarRound(finMargin(r.ni, r.rev)) });
  return rows.map(r => {
    const a = mar(r), t = Date.parse(r.end) - 365 * FIN_DAY, b0 = rows.find(x => Math.abs(Date.parse(x.end) - t) <= 20 * FIN_DAY), b = b0 ? mar(b0) : { om: null, nm: null };
    const dif = (x, y) => (x == null || y == null ? null : Math.round((x - y) * 10) / 10);
    return { end: r.end, om: a.om, nm: a.nm, om0: b.om, nm0: b.nm, omd: dif(a.om, b.om), nmd: dif(a.nm, b.nm), derived: !!(r.derived && r.derived.length) };
  }).reverse();
}
const finMpp = v => (v == null || !isFinite(v) ? "" : (v > 0 ? "+" : v < 0 ? "\u2212" : "\u00b1") + Math.abs(v).toFixed(1) + "%p");
const finMpc = v => (v == null || !isFinite(v) ? "–" : (v < 0 ? "\u2212" : "") + Math.abs(v).toFixed(1) + "%");
// 재무 칸 안 "기간별 이익률" 묶음(HTML 글자). rows = 지금 고른 분기 · 연간 행(오래된 순), mode "q" | "a"
function finMarginSection(rows, mode) {
  const m = finMarginRows(rows); if (!m.length || m.every(r => r.om == null && r.nm == null)) return "";
  const tone = v => (v == null ? "" : v < 0 ? "down" : v > 0 ? "up" : ""), sm = v => (v == null ? "" : `<small class="${tone(v)}">${finMpp(v)}</small>`);
  const old = m.slice().reverse(), span = finWhen(old[0].end) + " ~ " + finWhen(old[old.length - 1].end);
  const fig = (name, k) => `<figure><figcaption>${name} <small>${span}</small></figcaption>${finBars(old.map(r => r[k]), 150, 54)}</figure>`;
  const body = m.map(r => `<tr><td>${finWhen(r.end)}${r.derived ? "*" : ""}</td><td class="${tone(r.om)}">${finMpc(r.om)}${sm(r.omd)}</td><td class="${tone(r.nm)}">${finMpc(r.nm)}${sm(r.nmd)}</td></tr>`).join("");
  return `<h3 class="etfh finmh">기간별 이익률 <small>${mode === "a" ? "연간" : "분기"} · 매출 대비 %</small></h3>`
    + `<div class="finfigs">${fig("영업이익률", "om")}${fig("순이익률", "nm")}</div>`
    + `<div class="tbl fintbl finmar"><table aria-label="${mode === "a" ? "연간" : "분기"} 이익률"><thead><tr><th>끝난 달</th><th>영업이익률</th><th>순이익률</th></tr></thead><tbody class="num">${body}</tbody></table></div>`
    + `<p class="foot">이익률 = 영업이익(또는 순이익) ÷ 매출 × 100, 위 표와 같은 SEC 공시 값으로 셈했습니다. 작은 %p 는 1년 전 같은 ${mode === "a" ? "회계연도" : "분기"}(끝난 날이 365일 전 ±20일)의 이익률과의 차이(소수 첫째 자리끼리 뺌)이고, 1년 전 행이 표에 없으면 비웁니다. 매출이 0 이하이거나 값이 없으면 '–'. * 는 '연간 − 앞의 3개 분기'로 계산한 값이 든 기간입니다. 회사가 낸 숫자로 셈한 것이며 전망 · 평가 · 추천이 아닙니다.</p>`;
}
if (typeof module !== "undefined") Object.assign(module.exports, { finMarRound, finMarginRows, finMpp, finMpc });
// ── 연간 성장 속도 (2027-01-01 07:31 개발 작업, 로드맵 P 보강): 재무 칸 연간 값(data/company/<티커>_fin.json 의 annual)으로 처음 해 → 마지막 해 연평균 성장률 ──
// 계산만: 값이 있는 첫 회계연도 a 와 마지막 회계연도 b(EPS 는 '기준 다름'(eps_old) 해를 뺌), 햇수 n = (b 끝난 날 − a 끝난 날) ÷ 365.25일을 반올림.
// 연평균 성장률 = (b ÷ a)^(1/n) − 1(%), 전체 증가율 = b ÷ a − 1(%). a · b 중 하나라도 0 이하(적자)면 성장률을 계산하지 않는다(뜻이 없음 — finYoy 와 같은 원칙).
// "전년보다 늘어난 해" = 끝난 날 간격이 345~385일인 이웃 두 해만 세어, 뒤 해 값이 앞 해보다 큰 횟수 / 센 횟수(적자가 줄어든 해도 '늘어남'으로 셈).
function finCagrOf(annual, key) {
  const r = (Array.isArray(annual) ? annual : []).filter(x => x && x[key] != null && isFinite(x[key]) && !(key === "eps" && x.eps_old));
  if (r.length < 2) return null;
  const a = r[0], b = r[r.length - 1], yrs = Math.round((Date.parse(b.end) - Date.parse(a.end)) / (365.25 * FIN_DAY));
  if (!(yrs >= 1)) return null;
  let up = 0, cnt = 0;
  for (let i = 1; i < r.length; i++) {
    const g = (Date.parse(r[i].end) - Date.parse(r[i - 1].end)) / FIN_DAY; if (g < 345 || g > 385) continue;
    cnt++; if (r[i][key] > r[i - 1][key]) up++;
  }
  const o = { key, from: a.end, to: b.end, yrs, v0: a[key], v1: b[key], up, cnt, derived: r.some(x => (x.derived || []).indexOf(key) >= 0), cagr: null, total: null, why: "" };
  if (a[key] <= 0 || b[key] <= 0) { o.why = a[key] <= 0 && b[key] <= 0 ? "both" : a[key] <= 0 ? "start" : "end"; return o; }
  o.cagr = (Math.pow(b[key] / a[key], 1 / yrs) - 1) * 100; o.total = (b[key] / a[key] - 1) * 100;
  return o;
}
const FIN_CAGR_KEYS = [["매출", "rev"], ["영업이익", "op"], ["순이익", "ni"], ["EPS", "eps"]];
const FIN_CAGR_WHY = { start: "처음 해 적자", end: "마지막 해 적자", both: "두 해 모두 적자" };
// 재무 칸 안 "연간 성장 속도" 묶음(HTML 글자). 분기 · 연간 고르기와 상관없이 연간 값으로만 셈
function finCagrSection(f) {
  const A = f && Array.isArray(f.annual) ? f.annual : []; if (A.length < 2) return "";
  const list = FIN_CAGR_KEYS.map(([n, k]) => [n, k, finCagrOf(A, k)]).filter(x => x[2]); if (!list.length) return "";
  const dec = finDec(A), val = (k, v) => (k === "eps" ? finEps(v) : finAmt(v, dec) + "억"), tone = v => (v == null ? "" : v < 0 ? "down" : v > 0 ? "up" : "");
  const body = list.map(([n, k, o]) => `<tr><td>${n}${o.derived ? "*" : ""}<small>${finWhen(o.from)} → ${finWhen(o.to)} · ${o.yrs}년</small></td>`
    + `<td>${val(k, o.v0)}<small>→ ${val(k, o.v1)}</small></td>`
    + (o.cagr == null ? `<td><span class="conone">계산 안 함</span><small>${FIN_CAGR_WHY[o.why] || ""}</small></td>` : `<td class="${tone(o.cagr)}">${finPct(o.cagr)}<small class="${tone(o.total)}">전체 ${finPct(o.total, 0)}</small></td>`)
    + `<td>${o.cnt ? o.up + " / " + o.cnt + "번" : "–"}</td></tr>`).join("");
  const anyStar = list.some(x => x[2].derived), anyOld = A.some(r => r.eps_old);
  return `<h3 class="etfh finmh">연간 성장 속도 <small>처음 해 → 마지막 해 · 연평균</small></h3>`
    + `<div class="tbl fintbl fincg"><table aria-label="연간 성장 속도"><thead><tr><th>항목 · 기간</th><th>처음 → 마지막</th><th>연평균</th><th>늘어난 해</th></tr></thead><tbody class="num">${body}</tbody></table></div>`
    + `<p class="foot">연평균 = (마지막 해 값 ÷ 처음 해 값)^(1 ÷ 햇수) − 1, 작은 '전체'는 마지막 해 ÷ 처음 해 − 1 입니다. 위 연간 표와 같은 SEC 공시 값(회계연도, 금액 단위 억 달러 · EPS 달러)이며, 처음과 마지막 두 해만 쓰므로 중간에 크게 오르내린 흐름은 이 숫자에 드러나지 않습니다 — '늘어난 해'(전년보다 커진 횟수 ÷ 센 횟수, 끝난 날 간격이 약 1년인 이웃 두 해만 셈, 적자가 줄어든 해도 늘어남으로 셈)와 위 표를 함께 보세요. 처음 · 마지막 해 중 하나라도 0 이하(적자)면 성장률은 뜻이 없어 계산하지 않습니다.${anyOld ? " EPS 는 '기준 다름'(주식 분할 전 값 등) 해를 빼고 셈했습니다." : ""}${anyStar ? " * 는 '연간 − 앞의 3개 분기'로 계산한 값이 든 항목입니다." : ""} 지난 실적을 나눗셈한 것이며 앞으로의 성장 전망 · 평가 · 추천이 아닙니다.</p>`;
}
if (typeof module !== "undefined") Object.assign(module.exports, { finCagrOf, finCagrSection, FIN_CAGR_KEYS });
// ── 주식 수 흐름 (2027-01-01 07:50 개발 작업, 로드맵 P 보강): 분기마다 순이익 ÷ 희석 EPS 로 되짚은 희석 주식 수와, 처음 → 마지막 분기 변화 ──
// 계산만: 주식 수 범위 = finShareRange(순이익 ÷ (EPS ± 0.005), EPS 가 센트로 반올림돼 있어서). 쓰는 분기 = 범위 폭(hi ÷ lo)이 FIN_SHR_SHARP 이하,
// 'derived'(4분기를 연간 − 3개 분기로 만든 EPS — 어림값) 아님, '기준 다름'(eps_old, 분할 전 기준 등) 아님. 가운데 값 = (lo + hi) ÷ 2.
// 변화 = 마지막 ÷ 처음 − 1(%), 폭 = [마지막 lo ÷ 처음 hi − 1, 마지막 hi ÷ 처음 lo − 1]. 폭이 0 을 품으면 "반올림 폭 안 — 구분 어려움".
// 쓰는 분기가 FIN_SHR_MIN 개 미만이면 셈하지 않는다(이유 why). 회사가 낸 주식 수 표가 아니라 되짚은 어림값이다.
const FIN_SHR_SHARP = 1.04, FIN_SHR_MIN = 2;
function finSharesOf(quarters) {
  const Q = Array.isArray(quarters) ? quarters : [], rows = [];
  let skip = 0;
  Q.forEach(r => {
    if (!r || r.eps == null) return;
    const I = finShareRange(r), der = (r.derived || []).indexOf("eps") >= 0 || (r.derived || []).indexOf("ni") >= 0;
    if (r.eps_old || der || !I || I === "bad" || !(I.hi / I.lo <= FIN_SHR_SHARP)) { skip++; return; }
    rows.push({ end: r.end, lo: I.lo, hi: I.hi, mid: (I.lo + I.hi) / 2, half: (I.hi / I.lo - 1) / 2 * 100 });
  });
  rows.forEach((x, i) => { x.chg = i ? (x.mid / rows[i - 1].mid - 1) * 100 : null; });
  const o = { rows, skip, n: rows.length, chg: null, lo: null, hi: null, dir: "", why: "" };
  if (rows.length < FIN_SHR_MIN) { o.why = "few"; return o; }
  const a = rows[0], b = rows[rows.length - 1];
  o.from = a.end; o.to = b.end; o.chg = (b.mid / a.mid - 1) * 100; o.lo = (b.lo / a.hi - 1) * 100; o.hi = (b.hi / a.lo - 1) * 100;
  o.dir = o.lo > 0 ? "up" : o.hi < 0 ? "down" : "flat";
  return o;
}
const FIN_SHR_DIR = { up: "늘어남", down: "줄어듦", flat: "반올림 폭 안 — 구분 어려움" };
const finShrN = v => (v / 1e8).toLocaleString("en-US", { minimumFractionDigits: v >= 1e10 ? 1 : 2, maximumFractionDigits: v >= 1e10 ? 1 : 2 });   // 주 → 억 주
// 재무 칸 안 "주식 수 흐름" 묶음(HTML 글자). 분기 · 연간 고르기와 상관없이 분기 값으로만 셈
function finSharesSection(f) {
  const Q = f && Array.isArray(f.quarters) ? f.quarters : []; if (!Q.length) return "";
  const o = finSharesOf(Q), head = `<h3 class="etfh finmh">주식 수 흐름 <small>분기 · 순이익 ÷ 희석 EPS 로 되짚은 어림값</small></h3>`;
  if (o.why) return head + `<p class="cosoon">주식 수를 되짚을 수 있는 분기가 ${o.n}개뿐이라(필요 ${FIN_SHR_MIN}개) 셈하지 않았습니다. EPS 가 0 에 가깝거나(반올림 폭이 커짐) 주식 분할 전 기준이 섞인 분기 · 4분기를 연간에서 빼서 만든 분기는 쓰지 않습니다.</p>`;
  const tone = v => (v == null ? "" : v < 0 ? "down" : v > 0 ? "up" : "");
  const body = o.rows.slice().reverse().map(x => `<tr><td>${finWhen(x.end)}</td><td>${finShrN(x.mid)}억</td><td>±${x.half.toFixed(x.half < 0.1 ? 2 : 1)}%</td><td class="${tone(x.chg)}">${x.chg == null ? "–" : finPct(x.chg)}</td></tr>`).join("");
  const a = o.rows[0], b = o.rows[o.rows.length - 1];
  const sum = `<p class="cosoon finshrs">${finWhen(o.from)} → ${finWhen(o.to)} 분기(${o.n}개 분기 사용): 약 <b>${finShrN(a.mid)}억 → ${finShrN(b.mid)}억 주</b>, <b class="${o.dir === "flat" ? "" : tone(o.chg)}">${finPct(o.chg)}</b> <small>(반올림 폭까지 넣으면 ${finPct(o.lo)} ~ ${finPct(o.hi)})</small> — <b>${FIN_SHR_DIR[o.dir]}</b></p>`;
  return head + sum
    + `<div class="tbl fintbl finshr"><table aria-label="분기별 희석 주식 수 어림값"><thead><tr><th>끝난 달</th><th>주식 수</th><th>어림 폭</th><th>앞 분기 대비</th></tr></thead><tbody class="num">${body}</tbody></table></div>`
    + `<p class="foot">주식 수 = 그 분기 순이익 ÷ 희석 EPS(위 표와 같은 SEC 공시 값). 회사가 낸 주식 수 표를 옮긴 것이 아니라 되짚은 어림값이고, EPS 가 센트 단위로 반올림돼 있어 '어림 폭'만큼 어긋날 수 있습니다(폭이 ±${((FIN_SHR_SHARP - 1) / 2 * 100).toFixed(0)}% 넘는 분기는 뺌). `
    + `'앞 분기 대비'는 바로 위 · 아래 줄끼리의 변화이며, 뺀 분기가 있으면 두 분기 넘게 떨어진 줄끼리일 수 있습니다.${o.skip ? ` 이번에 뺀 분기 ${o.skip}개(EPS 가 0 에 가까움 · 분할 전 기준 · 4분기를 연간에서 빼서 만든 값).` : ""} `
    + `주식 수는 자사주 매입이면 줄고, 주식 보상 · 새 주식 발행 · 전환사채 전환이면 늘 수 있습니다. 적자 분기의 희석 EPS 는 희석 주식을 넣지 않아 기본 주식 수에 가깝습니다. 사실 정리이며 평가 · 추천이 아닙니다.</p>`;
}
if (typeof module !== "undefined") Object.assign(module.exports, { finSharesOf, finSharesSection, FIN_SHR_SHARP, FIN_SHR_MIN });
// ── 최근 4분기 합 흐름 (2027-01-01 08:10 개발 작업, 로드맵 P 보강): 분기마다 그 분기까지 4개 분기를 더한 값(TTM)의 흐름 ──
// 계산만: 분기 i(오래된 순 4번째부터)마다 finTtm(앞에서 i 번째까지, key) — 4개 분기가 이어져 있고(끝 날짜 간격 80~100일) 값이 다 있어야 함.
// 순이익률 = TTM 순이익 ÷ TTM 매출 × 100(finMargin). '앞 분기 대비' = 바로 앞 분기의 TTM 과의 변화(%), 앞 TTM 이 0 이하이거나 없으면 null.
// 한 분기만 보면 계절(연말 대목 등)에 따라 오르내리지만, 4개 분기 합은 그 영향이 빠져 큰 흐름을 보기 쉽다.
function finTtmRollOf(quarters) {
  const Q = Array.isArray(quarters) ? quarters : [], rows = [];
  for (let i = 3; i < Q.length; i++) {
    const part = Q.slice(0, i + 1), r = { end: Q[i].end, derived: false };
    ["rev", "op", "ni"].forEach(k => { const t = finTtm(part, k); r[k] = t ? t.val : null; if (t && t.derived) r.derived = true; if (t && !r.from) r.from = t.from; });
    if (r.rev == null && r.ni == null) continue;
    r.nm = finMargin(r.ni, r.rev);
    rows.push(r);
  }
  const chg = (a, b) => (a == null || b == null || !(b > 0) ? null : (a / b - 1) * 100);
  rows.forEach((r, i) => {
    const p = i ? rows[i - 1] : null, gap = p ? (Date.parse(r.end) - Date.parse(p.end)) / FIN_DAY : 0, ok = p && gap >= 80 && gap <= 100;
    r.revChg = ok ? chg(r.rev, p.rev) : null; r.niChg = ok ? chg(r.ni, p.ni) : null;
  });
  const o = { rows, n: rows.length, revTotal: null, from: null, to: null };
  if (rows.length >= 2) { o.from = rows[0].end; o.to = rows[rows.length - 1].end; o.revTotal = chg(rows[rows.length - 1].rev, rows[0].rev); }
  return o;
}
// 재무 칸 안 "최근 4분기 합 흐름" 묶음(HTML 글자). 분기 · 연간 고르기와 상관없이 분기 값으로만 셈
function finTtmRollSection(f) {
  const Q = f && Array.isArray(f.quarters) ? f.quarters : []; if (Q.length < 4) return "";
  const o = finTtmRollOf(Q), head = `<h3 class="etfh finmh">최근 4분기 합 흐름 <small>분기마다 그때까지 4개 분기를 더한 값</small></h3>`;
  if (o.n < 2) return head + `<p class="cosoon">이어진 4개 분기 합을 두 번 이상 만들 수 없어(분기 ${Q.length}개, 합 ${o.n}개) 흐름을 보이지 않습니다.</p>`;
  const tone = v => (v == null ? "" : v < 0 ? "down" : v > 0 ? "up" : ""), dec = finDec(o.rows);
  const sm = v => (v == null ? "" : `<small class="${tone(v)}">${finPct(v)}</small>`);
  const span = finWhen(o.from) + " ~ " + finWhen(o.to);
  const fig = (name, k) => `<figure><figcaption>${name} <small>${span}</small></figcaption>${finBars(o.rows.map(r => r[k]), 150, 54)}</figure>`;
  const body = o.rows.slice().reverse().map(r => `<tr><td>${finWhen(r.end)}${r.derived ? "*" : ""}</td><td>${finAmt(r.rev, dec)}${sm(r.revChg)}</td><td class="${tone(r.op)}">${finAmt(r.op, dec)}</td><td class="${tone(r.ni)}">${finAmt(r.ni, dec)}${sm(r.niChg)}</td><td class="${tone(r.nm)}">${r.nm == null ? "–" : finMpc(finMarRound(r.nm))}</td></tr>`).join("");
  const a = o.rows[0], b = o.rows[o.rows.length - 1];
  const sum = `<p class="cosoon fintrs">${finWhen(o.from)} → ${finWhen(o.to)} 분기(합 ${o.n}개): 4분기 합 매출 <b>${finAmt(a.rev, dec)}억 → ${finAmt(b.rev, dec)}억 달러</b>${o.revTotal == null ? "" : ` <b class="${tone(o.revTotal)}">${finPct(o.revTotal)}</b>`}</p>`;
  const anyStar = o.rows.some(r => r.derived);
  return head + sum
    + `<div class="finfigs">${fig("4분기 합 매출", "rev")}${fig("4분기 합 순이익", "ni")}</div>`
    + `<div class="tbl fintbl fintr"><table aria-label="최근 4분기 합 흐름"><thead><tr><th>끝난 달</th><th>매출</th><th>영업이익</th><th>순이익</th><th>순이익률</th></tr></thead><tbody class="num">${body}</tbody></table></div>`
    + `<p class="foot">각 줄 = 그 분기와 바로 앞 3개 분기, 모두 4개 분기의 값을 더한 것(위 '최근 4분기' 칸과 같은 셈, 맨 위 줄이 그 값)입니다. 한 분기 값은 계절에 따라 오르내리지만 4개 분기 합은 그 영향이 빠져 큰 흐름을 보기 쉽습니다. 4개 분기가 이어지지 않거나 값이 빠지면 그 줄은 '–'. 작은 % 는 바로 앞 분기의 4분기 합 대비 변화이고, 앞 값이 0 이하(적자)이면 계산하지 않습니다. 순이익률 = 4분기 합 순이익 ÷ 4분기 합 매출 × 100. 금액 단위 억 달러, SEC 공시 값.${anyStar ? " * 는 '연간 − 앞의 3개 분기'로 계산한 분기가 든 합입니다." : ""} 회사가 낸 숫자를 더한 것이며 전망 · 평가 · 추천이 아닙니다.</p>`;
}
if (typeof module !== "undefined") Object.assign(module.exports, { finTtmRollOf, finTtmRollSection });
// ── 매출 성장 빨라짐 · 느려짐 (2027-01-01 09:31 개발 작업, 로드맵 P 보강): 분기마다 매출 1년 전 대비 % 가 앞 분기보다 커졌는지 ──
// 계산만(회사 SEC 분기 값 그대로): 앞 분기 대비 = 이 분기 매출 ÷ 바로 앞 분기 매출 − 1(끝난 날 간격 80~100일, 앞 값 > 0).
// 1년 전 대비 = finYoy(분기, i, "rev")(끝난 날이 365일 전 ±20일, 1년 전 값 > 0). 빨라짐 · 느려짐(%p) = 이 분기 1년 전 대비 − 바로 앞 분기 1년 전 대비
// (두 분기 모두 1년 전 대비가 있고 간격 80~100일일 때만, 소수 첫째 자리로 반올림). |차이| < FIN_ACC_FLAT %p 면 "거의 같음".
// 이익이 매출보다 = 영업이익 1년 전 대비 − 매출 1년 전 대비(%p, 1년 전 영업이익이 0 이하면 계산 안 함). 전망이 아니라 지난 분기끼리 견준 것이다.
const FIN_ACC_FLAT = 0.5;
function finAccelOf(quarters) {
  const Q = Array.isArray(quarters) ? quarters : [], r1 = v => (v == null || !isFinite(v) ? null : Math.round(v * 10) / 10);
  const near = (a, b) => { const g = (Date.parse(a.end) - Date.parse(b.end)) / FIN_DAY; return g >= 80 && g <= 100; };
  const rows = Q.map((r, i) => {
    const p = i ? Q[i - 1] : null, d = r.derived || [];
    const qoq = p && near(r, p) && r.rev != null && p.rev != null && p.rev > 0 ? (r.rev / p.rev - 1) * 100 : null;
    return { end: r.end, rev: r.rev, qoq: r1(qoq), yoy: r1(finYoy(Q, i, "rev")), opYoy: r1(finYoy(Q, i, "op")), derived: d.indexOf("rev") >= 0 || d.indexOf("op") >= 0 };
  });
  rows.forEach((x, i) => {
    const p = i ? rows[i - 1] : null;
    x.acc = p && x.yoy != null && p.yoy != null && near(Q[i], Q[i - 1]) ? r1(x.yoy - p.yoy) : null;
    x.dir = x.acc == null ? "" : Math.abs(x.acc) < FIN_ACC_FLAT ? "flat" : x.acc > 0 ? "up" : "down";
    x.lev = x.opYoy != null && x.yoy != null ? r1(x.opYoy - x.yoy) : null;
  });
  const withAcc = rows.filter(x => x.acc != null), last = rows.slice().reverse().find(x => x.yoy != null) || null;
  return { rows, last, nYoy: rows.filter(x => x.yoy != null).length, nAcc: withAcc.length,
    up: withAcc.filter(x => x.dir === "up").length, down: withAcc.filter(x => x.dir === "down").length, flat: withAcc.filter(x => x.dir === "flat").length };
}
const FIN_ACC_DIR = { up: "빨라짐", down: "느려짐", flat: "거의 같음" };
// 재무 칸 안 "매출 성장 빨라짐 · 느려짐" 묶음(HTML 글자). 분기 · 연간 고르기와 상관없이 분기 값으로만 셈
function finAccelSection(f) {
  const Q = f && Array.isArray(f.quarters) ? f.quarters : []; if (Q.length < 5) return "";
  const o = finAccelOf(Q), head = `<h3 class="etfh finmh">매출 성장 빨라짐 · 느려짐 <small>분기 · 1년 전 대비 % 의 변화</small></h3>`;
  if (o.nYoy < 2) return head + `<p class="cosoon">1년 전 같은 분기와 견줄 수 있는 분기가 ${o.nYoy}개뿐이라(필요 2개) 빨라졌는지 셈하지 않았습니다.</p>`;
  const tone = v => (v == null ? "" : v < 0 ? "down" : v > 0 ? "up" : "");
  const pp = v => (v == null ? "–" : finMpp(v));
  const L = o.last, P = o.rows[o.rows.indexOf(L) - 1];
  const sum = `<p class="cosoon finacs">가장 최근 분기(${finWhen(L.end)}) 매출 1년 전 대비 <b class="${tone(L.yoy)}">${finPct(L.yoy)}</b>`
    + (L.acc == null ? "" : ` — 앞 분기(${finWhen(P.end)} ${finPct(P.yoy)})보다 <b class="${L.dir === "flat" ? "" : tone(L.acc)}">${FIN_ACC_DIR[L.dir]} ${finMpp(L.acc)}</b>`)
    + (o.nAcc ? `<br><small>견준 ${o.nAcc}개 분기: 빨라짐 ${o.up} · 느려짐 ${o.down} · 거의 같음 ${o.flat}</small>` : "") + `</p>`;
  const body = o.rows.filter(x => x.yoy != null).reverse().map(x => `<tr><td>${finWhen(x.end)}${x.derived ? "*" : ""}</td>`
    + `<td class="${tone(x.qoq)}">${finPct(x.qoq)}</td>`
    + `<td class="${tone(x.yoy)}">${finPct(x.yoy)}${x.acc == null ? "" : `<small class="${x.dir === "flat" ? "" : tone(x.acc)}">${FIN_ACC_DIR[x.dir]} ${finMpp(x.acc)}</small>`}</td>`
    + `<td class="${tone(x.lev)}">${x.opYoy == null ? "–" : finPct(x.opYoy)}${x.lev == null ? "" : `<small class="${tone(x.lev)}">매출보다 ${pp(x.lev)}</small>`}</td></tr>`).join("");
  const anyStar = o.rows.some(x => x.derived), noOp = o.rows.every(x => x.opYoy == null);
  return head + sum
    + `<div class="tbl fintbl finac"><table aria-label="매출 성장 빨라짐 느려짐"><thead><tr><th>끝난 달</th><th>매출 앞 분기 대비</th><th>매출 1년 전 대비</th><th>영업이익 1년 전 대비</th></tr></thead><tbody class="num">${body}</tbody></table></div>`
    + `<p class="foot">'앞 분기 대비'는 바로 앞 분기 매출과의 변화로 계절(연말 대목 등)에 따라 크게 오르내립니다. '1년 전 대비'는 1년 전 같은 분기와의 변화(위 분기 표의 작은 % 와 같은 셈, 소수 첫째 자리)이고, 그 아래 작은 글 '빨라짐 · 느려짐'은 이 분기 1년 전 대비 % 에서 바로 앞 분기 1년 전 대비 % 를 뺀 차이(%p)입니다 — 차이가 ${FIN_ACC_FLAT}%p 보다 작으면 '거의 같음'. `
    + `'매출보다'는 영업이익 1년 전 대비 % − 매출 1년 전 대비 %(%p)로, + 면 이익이 매출보다 빨리 늘었다는 뜻입니다. 1년 전 값이 0 이하(적자)이거나 분기가 이어지지 않으면 '–'.${noOp ? " 이 회사는 영업이익을 SEC 자료에 내지 않아 그 칸이 비어 있습니다." : ""}${anyStar ? " * 는 '연간 − 앞의 3개 분기'로 계산한 값이 든 분기입니다." : ""} 분기가 ${Q.length}개뿐이라 견준 횟수가 적습니다. SEC 공시 값을 나눗셈한 것이며 앞으로의 실적 전망 · 평가 · 추천이 아닙니다.</p>`;
}
if (typeof module !== "undefined") Object.assign(module.exports, { finAccelOf, finAccelSection, FIN_ACC_FLAT });
// ── 영업이익 중 순이익으로 남은 몫 (2027-01-01 09:50 개발 작업, 로드맵 P 보강): 분기마다 순이익 ÷ 영업이익, 순이익 − 영업이익(영업 밖 손익 · 세금 합) ──
// 계산만(회사 SEC 분기 값 그대로): 남은 몫 = 순이익 ÷ 영업이익 × 100(영업이익 > 0 일 때만, 소수 첫째 자리). 차이 = 순이익 − 영업이익(달러).
// 차이에는 이자 수입 · 비용, 투자 평가 손익, 법인세 등이 함께 들어 있어 SEC 의 이 세 값만으로는 나눠 볼 수 없다. 전망 · 평가가 아니다.
// "보통과 다름" = 남은 몫이 견줄 수 있는 분기들의 가운데 값과 FIN_NOP_JUMP %p 이상 차이(분기 4개 이상일 때만). 최근 4분기 합은 finTtm 과 같은 셈.
const FIN_NOP_JUMP = 20;
function finNopOf(quarters) {
  const Q = Array.isArray(quarters) ? quarters : [], r1 = v => (v == null || !isFinite(v) ? null : Math.round(v * 10) / 10);
  const rows = Q.map(r => {
    const d = r.derived || [], ok = r.op != null && r.ni != null && isFinite(r.op) && isFinite(r.ni);
    return { end: r.end, op: r.op, ni: r.ni, gap: ok ? r.ni - r.op : null, keep: ok && r.op > 0 ? r1(r.ni / r.op * 100) : null, derived: d.indexOf("op") >= 0 || d.indexOf("ni") >= 0 };
  });
  const ks = rows.map(x => x.keep).filter(v => v != null).sort((a, b) => a - b), n = ks.length;
  const med = n ? r1(n % 2 ? ks[(n - 1) / 2] : (ks[n / 2 - 1] + ks[n / 2]) / 2) : null;
  rows.forEach(x => { x.odd = n >= 4 && x.keep != null && Math.abs(x.keep - med) >= FIN_NOP_JUMP; });
  const tOp = finTtm(Q, "op"), tNi = finTtm(Q, "ni");
  const ttm = tOp && tNi ? { op: tOp.val, ni: tNi.val, gap: tNi.val - tOp.val, keep: tOp.val > 0 ? r1(tNi.val / tOp.val * 100) : null, derived: !!(tOp.derived || tNi.derived) } : null;
  return { rows, n, med, ttm, over: rows.filter(x => x.keep != null && x.keep > 100).length, odd: rows.filter(x => x.odd).length, lossOp: rows.filter(x => x.op != null && x.op <= 0).length };
}
// 재무 칸 안 "영업이익 중 순이익으로 남은 몫" 묶음(HTML 글자). 분기 · 연간 고르기와 상관없이 분기 값으로만 셈
function finNopSection(f) {
  const Q = f && Array.isArray(f.quarters) ? f.quarters : []; if (!Q.length) return "";
  const head = `<h3 class="etfh finmh">영업이익 중 순이익으로 남은 몫 <small>분기 · 순이익 ÷ 영업이익</small></h3>`;
  if (Q.every(r => r.op == null)) return head + `<p class="cosoon">이 회사는 영업이익을 SEC 자료에 내지 않아 견줄 수 없습니다.</p>`;
  const o = finNopOf(Q);
  if (!o.n) return head + `<p class="cosoon">영업이익이 0 보다 큰 분기가 없어(영업 적자) 남은 몫을 셈하지 않았습니다.</p>`;
  const tone = v => (v == null ? "" : v < 0 ? "down" : v > 0 ? "up" : ""), dec = finDec(o.rows.map(x => ({ rev: x.gap, op: x.op, ni: x.ni })));
  const sg = v => (v == null ? "–" : (v > 0 ? "+" : "") + finAmt(v, dec));
  const T = o.ttm, L = o.rows.slice().reverse().find(x => x.keep != null);
  const sum = `<p class="cosoon finnops">`
    + (T && T.keep != null ? `최근 4분기 합: 영업이익 ${finAmt(T.op, dec)}억 → 순이익 ${finAmt(T.ni, dec)}억 달러, 남은 몫 <b>${finMpc(T.keep)}</b> (차이 <b class="${tone(T.gap)}">${sg(T.gap)}억</b>)${T.derived ? "*" : ""}<br>` : "")
    + `가장 최근 분기(${finWhen(L.end)}) <b>${finMpc(L.keep)}</b> · ${o.n}개 분기 가운데 값 ${finMpc(o.med)}`
    + `<br><small>순이익이 영업이익보다 큰 분기 ${o.over}개${o.n >= 4 ? ` · 가운데 값과 ${FIN_NOP_JUMP}%p 넘게 다른 분기 ${o.odd}개${o.odd * 2 > o.n ? "(절반 넘게 — 분기마다 크게 흔들려 가운데 값이 잘 대표하지 못함)" : ""}` : ""}${o.lossOp ? ` · 영업 적자 분기 ${o.lossOp}개(몫 셈 안 함)` : ""}</small></p>`;
  const body = o.rows.slice().reverse().map(x => `<tr><td>${finWhen(x.end)}${x.derived ? "*" : ""}</td>`
    + `<td class="${tone(x.op)}">${finAmt(x.op, dec)}</td><td class="${tone(x.ni)}">${finAmt(x.ni, dec)}</td>`
    + `<td class="${tone(x.gap)}">${sg(x.gap)}</td>`
    + `<td>${x.keep == null ? "–" : finMpc(x.keep)}${x.odd ? `<small class="finodd">보통과 다름</small>` : x.keep != null && x.keep > 100 ? `<small>영업보다 큼</small>` : ""}</td></tr>`).join("");
  const anyStar = o.rows.some(x => x.derived) || (T && T.derived);
  return head + sum
    + `<div class="tbl fintbl finnop"><table aria-label="영업이익 중 순이익으로 남은 몫"><thead><tr><th>끝난 달</th><th>영업이익</th><th>순이익</th><th>차이</th><th>남은 몫</th></tr></thead><tbody class="num">${body}</tbody></table></div>`
    + `<p class="foot">남은 몫 = 순이익 ÷ 영업이익 × 100(소수 첫째 자리), 차이 = 순이익 − 영업이익(억 달러)입니다. 영업이익은 본업에서 번 돈이고, 순이익은 여기에 이자 수입 · 비용, 갖고 있는 주식 · 투자의 평가 손익 같은 영업 밖 손익을 더하고 법인세를 뺀 값입니다. 그래서 보통은 남은 몫이 100% 보다 작고(세금만큼), 100% 를 넘으면 영업 밖에서 번 돈이 세금보다 컸다는 뜻입니다. `
    + `무엇 때문인지(이자 · 투자 평가 · 세금 · 일회성 항목)는 이 세 값만으로 나눠 볼 수 없어 공시 원문(10-Q · 10-K 손익계산서)을 봐야 합니다. '보통과 다름'은 남은 몫이 ${o.n}개 분기 가운데 값(${finMpc(o.med)})과 ${FIN_NOP_JUMP}%p 이상 다른 분기(분기 4개 이상일 때만)로, 좋고 나쁨을 뜻하지 않습니다. 영업이익이 0 이하인 분기는 몫을 셈하지 않습니다.`
    + `${anyStar ? " * 는 '연간 − 앞의 3개 분기'로 계산한 값이 든 분기(또는 합)입니다." : ""} SEC 공시 값을 빼고 나눈 것이며 전망 · 평가 · 추천이 아닙니다.</p>`;
}
if (typeof module !== "undefined") Object.assign(module.exports, { finNopOf, finNopSection, FIN_NOP_JUMP });
// ── 주가와 최근 4분기 이익 견준 배수(PER) 흐름 (2027-01-01 11:10 개발 작업, 로드맵 P 보강) ──
// 계산만: 분기마다 그 분기가 끝난 날(또는 그 앞 7일 안 마지막 거래일)의 저장 종가 ÷ 그 분기까지 최근 4분기 EPS 합(finTtm 과 같은 규칙 — 분기가 이어지지 않거나 '기준 다름'(eps_old)이면 셈 안 함).
// 맨 위 "지금" 줄 = 가장 최근 확정 종가 ÷ 가장 최근 4분기 EPS 합(비교 탭 fincmp.js 의 PER 과 같은 셈). EPS 합이 0 이하면 "적자(배수 없음)".
// 마지막 공시 분기 뒤에 주식 분할이 있으면(index.json 의 splits) 저장 종가는 분할 조정, EPS 는 옛 기준이라 배수를 내지 않는다(fincmp.js 와 같은 규칙).
// 분기 끝 날에는 그 분기 실적이 아직 공시 전이다 — 뒤에서 본 숫자다. 배수가 높다 · 낮다는 평가 · 추천이 아니다.
function finPerOf(quarters, rows, splits) {
  const Q = Array.isArray(quarters) ? quarters : [], R = (Array.isArray(rows) ? rows : []).filter(r => r && !r.live && r.c > 0 && r.d), r1 = v => Math.round(v * 10) / 10;
  if (!Q.length || !R.length) return null;
  const lq = Q[Q.length - 1], split = (Array.isArray(splits) ? splits : []).some(s => s && s.date && s.date > lq.end);
  const pxAt = end => { let a = null; for (const r of R) { if (r.d <= end) a = r; else break; } return a && Date.parse(end) - Date.parse(a.d) <= 7 * FIN_DAY ? a : null; };
  const noWhy = L => (L.some(r => r.eps_old) ? "분할 전 기준 섞임" : L.some(r => r.eps == null) ? "EPS 빠진 분기" : "분기 안 이어짐");   // finTtm 이 null 인 까닭
  const one = (eps, px, day, end, L) => {
    const x = { end, day: px ? day : null, px: px || null, eps: eps ? eps.val : null, derived: !!(eps && eps.derived), per: null, why: "" };
    if (!eps) x.why = noWhy(L); else if (!px) x.why = "주가 저장 전"; else if (eps.val <= 0) x.why = "적자"; else x.per = r1(px / eps.val);
    return x;
  };
  const pts = [];
  for (let i = 3; i < Q.length; i++) { const e = finTtm(Q.slice(0, i + 1), "eps"), p = pxAt(Q[i].end); pts.push(one(e, p && p.c, p && p.d, Q[i].end, Q.slice(i - 3, i + 1))); }
  const last = R[R.length - 1], now = one(finTtm(Q, "eps"), last.c, last.d, lq.end, Q.slice(-4));
  const ks = pts.map(x => x.per).filter(v => v != null).sort((a, b) => a - b), n = ks.length;
  const med = n ? r1(n % 2 ? ks[(n - 1) / 2] : (ks[n / 2 - 1] + ks[n / 2]) / 2) : null;
  pts.forEach((x, i) => { const b = i ? pts[i - 1] : null; x.chg = b && b.per != null && x.per != null ? r1(x.per - b.per) : null; });
  return { split, pts, now, n, med, lo: n ? ks[0] : null, hi: n ? ks[n - 1] : null };
}
// 재무 칸 안 "주가와 최근 4분기 이익 견준 배수" 묶음(HTML 글자). rows = 저장 일봉(books[sym].rows), splits = index.json 의 그 종목 splits
function finPerSection(f, rows, splits) {
  const Q = f && Array.isArray(f.quarters) ? f.quarters : []; if (Q.length < 4) return "";
  const head = `<h3 class="etfh finmh">주가와 최근 4분기 이익 견준 배수 <small>PER · 종가 ÷ 4분기 EPS 합</small></h3>`;
  const o = finPerOf(Q, rows, splits);
  if (!o) return head + `<p class="cosoon">이 종목의 저장된 일봉이 없어 배수를 셈하지 않았습니다.</p>`;
  if (o.split) return head + `<p class="cosoon">가장 최근 공시 분기 뒤에 주식 분할이 있어(종가는 분할 조정, EPS 는 분할 전 기준) 배수를 셈하지 않았습니다. 다음 분기 공시 뒤에 다시 보입니다.</p>`;
  const bx = v => (v == null ? "–" : v.toFixed(1) + "배"), px = v => (v == null ? "–" : "$" + v.toFixed(2)), dd = d => (d ? d.slice(5).replace("-", "/") : "");
  const N = o.now, sg = v => (v == null ? "" : `<small class="${v < 0 ? "down" : v > 0 ? "up" : ""}">${v > 0 ? "+" : v < 0 ? "\u2212" : ""}${Math.abs(v).toFixed(1)}</small>`);
  const sum = `<p class="cosoon finpers">지금(${dd(N.day)} 종가 ${px(N.px)} ÷ 최근 4분기 EPS 합 ${finEps(N.eps)}${N.derived ? "*" : ""}): <b>${N.per != null ? bx(N.per) : N.why === "적자" ? "적자(배수 없음)" : "셈 안 함(" + N.why + ")"}</b>`
    + (o.n ? `<br><small>아래 분기 끝 ${o.n}개 가운데 값 ${bx(o.med)} · 가장 낮음 ${bx(o.lo)} · 가장 높음 ${bx(o.hi)}${o.n < 4 ? " · 분기가 적어 흐름으로 보기 어려움" : ""}</small>` : `<br><small>분기 끝 배수는 셈할 수 있는 분기가 없습니다(표의 까닭 칸).</small>`) + `</p>`;
  const body = o.pts.slice().reverse().map(x => `<tr><td>${finWhen(x.end)}${x.derived ? "*" : ""}</td><td>${x.px == null ? "–" : px(x.px) + `<small>${dd(x.day)}</small>`}</td><td class="${x.eps != null && x.eps < 0 ? "down" : ""}">${finEps(x.eps)}</td>`
    + `<td>${x.per != null ? bx(x.per) + sg(x.chg) : `<span class="conone">${x.why}</span>`}</td></tr>`).join("");
  const anyStar = o.pts.some(x => x.derived) || N.derived;
  return head + sum
    + `<div class="tbl fintbl finper"><table aria-label="주가와 최근 4분기 이익 견준 배수"><thead><tr><th>끝난 달</th><th>분기 끝 종가</th><th>4분기 EPS 합</th><th>배수</th></tr></thead><tbody class="num">${body}</tbody></table></div>`
    + `<p class="foot">배수(PER) = 종가 ÷ 그 분기까지 최근 4분기 희석 EPS 합(소수 첫째 자리)으로, 주가가 1년치 주당 이익의 몇 배인지입니다. 분기 끝 종가는 그 분기가 끝난 날(쉬는 날이면 그 앞 7일 안 마지막 거래일)의 저장 종가이고, 작은 ± 는 바로 앞 분기 배수와의 차이입니다. 분기가 끝난 날에는 그 분기 실적이 아직 공시 전이었으므로, 지금 돌아보고 맞춰 본 숫자입니다. `
    + `종가는 분할 조정 · 배당 미조정, EPS 는 SEC 공시 값입니다. 4분기가 이어지지 않거나 분할 전 기준('기준 다름') EPS 가 섞이면, 또는 EPS 합이 0 이하(적자)면 배수를 셈하지 않습니다. 같은 셈이 비교 탭 '재무 견주기 → 주가와 견주기'의 PER 입니다.${anyStar ? " * 는 '연간 − 앞의 3개 분기'로 계산한 EPS 가 든 합(주식 수가 변하면 어림값)입니다." : ""} 배수가 높거나 낮다는 것은 싸다 · 비싸다는 평가가 아니며 전망 · 추천이 아닙니다.</p>`;
}
if (typeof module !== "undefined") Object.assign(module.exports, { finPerOf, finPerSection });
// ── 회사 전체 값과 최근 4분기 매출 견준 배수(PSR) 흐름 (2027-01-01 11:31 개발 작업, 로드맵 P 보강) ──
// 계산만: 분기마다 그 분기 끝 날(또는 그 앞 7일 안 마지막 거래일)의 저장 종가 × 그 분기 주식 수 ÷ 그 분기까지 최근 4분기 매출 합(finTtm(…, "rev")).
// 주식 수 = finShareRange(순이익 ÷ (희석 EPS ± 0.005))의 가운데 — "주식 수 흐름"(finSharesOf)과 같은 규칙으로, 어림 폭(hi ÷ lo)이 FIN_SHR_SHARP 넘거나 '기준 다름'(eps_old) · 연간에서 빼서 만든 분기(derived)면 쓰지 않는다.
// 배수의 어림 폭 = 주식 수 lo · hi 로 각각 셈한 값. 적자 분기도 순이익 ÷ EPS 로 주식 수는 되짚을 수 있다(매출 배수는 적자와 상관없음).
// 맨 위 "지금" 줄 = 가장 최근 확정 종가 × 최근 4분기 가운데 되짚을 수 있는 가장 최근 분기 주식 수 ÷ 최근 4분기 매출(비교 탭 fincmp.js 의 PSR 과 같은 셈 — 단 그쪽은 주식 수를 못 구하면 시가총액으로 되짚음).
// 마지막 공시 분기 뒤 주식 분할이 있으면 배수를 내지 않는다(finPerOf · fincmp.js 와 같은 규칙). 배수가 높다 · 낮다는 평가 · 추천이 아니다.
function finPsrOf(quarters, rows, splits) {
  const Q = Array.isArray(quarters) ? quarters : [], R = (Array.isArray(rows) ? rows : []).filter(r => r && !r.live && r.c > 0 && r.d), r2 = v => Math.round(v * 100) / 100;
  if (!Q.length || !R.length) return null;
  const lq = Q[Q.length - 1], split = (Array.isArray(splits) ? splits : []).some(s => s && s.date && s.date > lq.end);
  const pxAt = end => { let a = null; for (const r of R) { if (r.d <= end) a = r; else break; } return a && Date.parse(end) - Date.parse(a.d) <= 7 * FIN_DAY ? a : null; };
  const shOf = r => { const I = finShareRange(r), der = (r.derived || []).indexOf("eps") >= 0 || (r.derived || []).indexOf("ni") >= 0;
    if (!r || r.eps == null || r.ni == null) return { why: "주식 수 못 구함(EPS · 순이익 빠짐)" };
    if (r.eps_old) return { why: "분할 전 기준 EPS" };
    if (der) return { why: "연간에서 빼서 만든 분기" };
    if (!I || I === "bad" || !(I.hi / I.lo <= FIN_SHR_SHARP)) return { why: "주식 수 어림 폭 큼" };
    return { lo: I.lo, hi: I.hi, mid: (I.lo + I.hi) / 2 }; };
  const noRev = L => (L.some(r => r.rev == null) ? "매출 빠진 분기" : "분기 안 이어짐");
  const one = (rev, px, day, end, q, L) => {
    const x = { end, day: px ? day : null, px: px || null, rev: rev ? rev.val : null, derived: !!(rev && rev.derived), sh: null, psr: null, lo: null, hi: null, why: "" };
    const S = shOf(q); if (S.mid) x.sh = S.mid;
    if (!rev) x.why = noRev(L); else if (!(rev.val > 0)) x.why = "매출 합 0 이하"; else if (!S.mid) x.why = S.why; else if (!px) x.why = "주가 저장 전";
    else { x.psr = r2(px * S.mid / rev.val); x.lo = r2(px * S.lo / rev.val); x.hi = r2(px * S.hi / rev.val); }
    return x;
  };
  const pts = [];
  for (let i = 3; i < Q.length; i++) { const e = finTtm(Q.slice(0, i + 1), "rev"), p = pxAt(Q[i].end); pts.push(one(e, p && p.c, p && p.d, Q[i].end, Q[i], Q.slice(i - 3, i + 1))); }
  const L4 = Q.slice(-4), sq = L4.slice().reverse().find(r => shOf(r).mid) || lq;   // "지금" 주식 수 = 최근 4분기 가운데 되짚을 수 있는 가장 최근 분기(fincmp.js fncShares 와 같은 규칙)
  const last = R[R.length - 1], now = one(finTtm(Q, "rev"), last.c, last.d, lq.end, sq, L4); now.shEnd = sq.end;
  const ks = pts.map(x => x.psr).filter(v => v != null).sort((a, b) => a - b), n = ks.length;
  const med = n ? r2(n % 2 ? ks[(n - 1) / 2] : (ks[n / 2 - 1] + ks[n / 2]) / 2) : null;
  pts.forEach((x, i) => { const b = i ? pts[i - 1] : null; x.chg = b && b.psr != null && x.psr != null ? r2(x.psr - b.psr) : null; });
  return { split, pts, now, n, med, lo: n ? ks[0] : null, hi: n ? ks[n - 1] : null };
}
// 재무 칸 안 "회사 전체 값과 최근 4분기 매출 견준 배수" 묶음(HTML 글자). rows = 저장 일봉(books[sym].rows), splits = index.json 의 그 종목 splits
function finPsrSection(f, rows, splits) {
  const Q = f && Array.isArray(f.quarters) ? f.quarters : []; if (Q.length < 4) return "";
  const head = `<h3 class="etfh finmh">회사 전체 값과 최근 4분기 매출 견준 배수 <small>PSR · 종가 × 주식 수 ÷ 4분기 매출 합</small></h3>`;
  const o = finPsrOf(Q, rows, splits);
  if (!o) return head + `<p class="cosoon">이 종목의 저장된 일봉이 없어 배수를 셈하지 않았습니다.</p>`;
  if (o.split) return head + `<p class="cosoon">가장 최근 공시 분기 뒤에 주식 분할이 있어(종가는 분할 조정, 주식 수는 분할 전 기준) 배수를 셈하지 않았습니다. 다음 분기 공시 뒤에 다시 보입니다.</p>`;
  const bx = v => (v == null ? "–" : v.toFixed(2) + "배"), px = v => (v == null ? "–" : "$" + v.toFixed(2)), dd = d => (d ? d.slice(5).replace("-", "/") : "");
  const amt = v => (v == null ? "–" : finAmt(v, finDec([{ rev: v }])) + "억");
  const N = o.now, sg = v => (v == null ? "" : `<small class="${v < 0 ? "down" : v > 0 ? "up" : ""}">${v > 0 ? "+" : v < 0 ? "\u2212" : ""}${Math.abs(v).toFixed(2)}</small>`);
  const rg = x => (x.lo != null && x.hi != null && x.lo !== x.hi ? `<small>${x.lo.toFixed(2)}~${x.hi.toFixed(2)}</small>` : "");
  const sum = `<p class="cosoon finpsrs">지금(${dd(N.day)} 종가 ${px(N.px)} × 주식 수 ${N.sh ? finShrN(N.sh) + "억 주" + (N.shEnd && N.shEnd !== Q[Q.length - 1].end ? "(" + finWhen(N.shEnd) + " 분기)" : "") : "–"} ÷ 최근 4분기 매출 ${amt(N.rev)}${N.derived ? "*" : ""}): <b>${N.psr != null ? bx(N.psr) : "셈 안 함(" + N.why + ")"}</b>${N.psr != null ? " " + rg(N) : ""}`
    + (o.n ? `<br><small>아래 분기 끝 ${o.n}개 가운데 값 ${bx(o.med)} · 가장 낮음 ${bx(o.lo)} · 가장 높음 ${bx(o.hi)}${o.n < 4 ? " · 분기가 적어 흐름으로 보기 어려움" : ""}</small>` : `<br><small>분기 끝 배수는 셈할 수 있는 분기가 없습니다(표의 까닭 칸).</small>`) + `</p>`;
  const body = o.pts.slice().reverse().map(x => `<tr><td>${finWhen(x.end)}${x.derived ? "*" : ""}</td><td>${x.px == null ? "–" : px(x.px) + `<small>${dd(x.day)}</small>`}</td><td>${amt(x.rev)}</td>`
    + `<td>${x.psr != null ? bx(x.psr) + sg(x.chg) + rg(x) : `<span class="conone">${x.why}</span>`}</td></tr>`).join("");
  const anyStar = o.pts.some(x => x.derived) || N.derived;
  return head + sum
    + `<div class="tbl fintbl finpsr"><table aria-label="회사 전체 값과 최근 4분기 매출 견준 배수"><thead><tr><th>끝난 달</th><th>분기 끝 종가</th><th>4분기 매출 합</th><th>배수</th></tr></thead><tbody class="num">${body}</tbody></table></div>`
    + `<p class="foot">배수(PSR) = 회사 전체 값(종가 × 그 분기 주식 수) ÷ 그 분기까지 최근 4분기 매출 합(소수 둘째 자리)으로, 회사 전체 값이 1년치 매출의 몇 배인지입니다. 이익이 아니라 매출로 견주므로 적자 회사도 셈할 수 있습니다. 주식 수는 그 분기 순이익 ÷ 희석 EPS 로 되짚은 어림값이라(위 '주식 수 흐름'과 같은 규칙) 작은 회색 범위(EPS 반올림 폭)만큼 어긋날 수 있고, 어림 폭이 ±${((FIN_SHR_SHARP - 1) / 2 * 100).toFixed(0)}% 넘는 분기 · 분할 전 기준 · 연간에서 빼서 만든 분기는 셈하지 않습니다. 분기 끝 종가는 그 분기가 끝난 날(쉬는 날이면 그 앞 7일 안 마지막 거래일)의 저장 종가, 작은 ± 는 바로 앞 분기 배수와의 차이입니다. 분기가 끝난 날에는 그 분기 실적이 아직 공시 전이었으므로 지금 돌아보고 맞춰 본 숫자입니다. `
    + `종가는 분할 조정 · 배당 미조정, 매출 · 순이익 · EPS 는 SEC 공시 값(금액 단위 억 달러)입니다. '지금' 줄은 최근 4분기 가운데 주식 수를 되짚을 수 있는 가장 최근 분기의 주식 수를 씁니다(가장 최근 분기가 아니면 괄호에 그 분기). 비교 탭 '재무 견주기 → 주가와 견주기'의 PSR 도 같은 셈이지만, 그쪽은 주식 수 어림 폭을 조금 더 넓게(±2.5%) 받아 다른 분기의 주식 수를 쓰면 몇 % 다를 수 있습니다.${anyStar ? " * 는 '연간 − 앞의 3개 분기'로 계산한 매출이 든 합입니다." : ""} 배수가 높거나 낮다는 것은 싸다 · 비싸다는 평가가 아니며 전망 · 추천이 아닙니다.</p>`;
}
if (typeof module !== "undefined") Object.assign(module.exports, { finPsrOf, finPsrSection });
// ── 주가 변화를 이익 · 배수로 나눠 보기 (2027-01-01 11:50 개발 작업, 로드맵 P 보강) ──
// 계산만: finPerOf 의 분기 끝 점(종가 · 최근 4분기 EPS 합 · PER)과 "지금" 점을 이어, 두 점 사이 주가 변화를
//   (1 + 주가 변화) = (1 + 4분기 EPS 합 변화) × (1 + 배수 변화) 로 나눈다. 배수 변화는 반올림 전 값(종가 ÷ EPS 합)으로 셈한다.
// 두 점 모두 EPS 합이 0 보다 커야(배수가 있어야) 나눈다. 바로 이웃한 분기 끝끼리(80~100일)만 한 줄로, 그 밖에 "1년 전 분기 끝 → 지금" · "처음 → 지금" 두 줄을 맨 위에 둔다.
// 더 큰 쪽 = |ln(1+이익 변화)| 와 |ln(1+배수 변화)| 중 큰 쪽(둘 차이가 FIN_PDEC_EVEN 배 안이면 "비슷함"). 어느 쪽이 좋다 · 나쁘다는 평가 · 전망 · 추천이 아니다.
const FIN_PDEC_EVEN = 1.25;
function finPdecSpan(a, b, label) {
  if (!a || !b || a.per == null || b.per == null || !(a.eps > 0) || !(b.eps > 0) || !(a.px > 0) || !(b.px > 0)) return null;
  const r1 = v => Math.round(v * 10) / 10, p = b.px / a.px - 1, e = b.eps / a.eps - 1, m = (1 + p) / (1 + e) - 1;
  const le = Math.abs(Math.log(1 + e)), lm = Math.abs(Math.log(1 + m));
  const big = Math.max(le, lm) < 0.005 ? "거의 안 변함" : le >= lm * FIN_PDEC_EVEN ? "이익" : lm >= le * FIN_PDEC_EVEN ? "배수" : "비슷함";
  return { label, from: a.day || a.end, to: b.day || b.end, fromEnd: a.end, toEnd: b.end, px0: a.px, px1: b.px, eps0: a.eps, eps1: b.eps, per0: a.px / a.eps, per1: b.px / b.eps,
    price: r1(p * 100), eps: r1(e * 100), mult: r1(m * 100), big, derived: !!(a.derived || b.derived) };
}
function finPdecOf(quarters, rows, splits) {
  const o = finPerOf(quarters, rows, splits); if (!o) return null;
  if (o.split) return { split: true, spans: [], tops: [] };
  const P = o.pts, N = Object.assign({}, o.now, { isNow: true }), spans = [];
  for (let i = 1; i < P.length; i++) {
    const g = (Date.parse(P[i].end) - Date.parse(P[i - 1].end)) / FIN_DAY;
    if (g < 80 || g > 100) continue;
    const s = finPdecSpan(P[i - 1], P[i], "q"); if (s) spans.push(s);
  }
  const lastP = P.length ? P[P.length - 1] : null, s2 = finPdecSpan(lastP, N, "now"); if (s2) spans.push(s2);
  const ok = P.filter(x => x.per != null), tops = [];
  const yr = P.length >= 5 ? P[P.length - 5] : null;   // 가장 최근 분기 끝의 4분기 전(1년 전) 분기 끝
  const t1 = finPdecSpan(yr, N, "year"); if (t1) tops.push(t1);
  const first = ok.length ? ok[0] : null;
  if (first && (!yr || first.end !== yr.end)) { const t2 = finPdecSpan(first, N, "all"); if (t2) tops.push(t2); }
  return { split: false, spans, tops, now: N, nValid: ok.length, yrWhy: yr ? (yr.per == null ? yr.why : "") : "분기 끝 점이 5개보다 적음" };
}
// 재무 칸 안 "주가 변화를 이익 · 배수로 나눠 보기" 묶음(HTML 글자). rows = 저장 일봉, splits = index.json 의 그 종목 splits
function finPdecSection(f, rows, splits) {
  const Q = f && Array.isArray(f.quarters) ? f.quarters : []; if (Q.length < 5) return "";
  const head = `<h3 class="etfh finmh">주가 변화를 이익 · 배수로 나눠 보기 <small>주가 = 4분기 EPS 합 × PER</small></h3>`;
  const o = finPdecOf(Q, rows, splits);
  if (!o) return head + `<p class="cosoon">이 종목의 저장된 일봉이 없어 나눠 보지 않았습니다.</p>`;
  if (o.split) return head + `<p class="cosoon">가장 최근 공시 분기 뒤에 주식 분할이 있어(종가는 분할 조정, EPS 는 분할 전 기준) 나눠 보지 않았습니다. 다음 분기 공시 뒤에 다시 보입니다.</p>`;
  if (!o.spans.length && !o.tops.length) return head + `<p class="cosoon">배수(PER)가 있는 점이 둘 이상 이어지지 않아 나눠 볼 수 없습니다. 적자(4분기 EPS 합 0 이하)이거나 주가 저장 전 · 분할 전 기준 EPS 가 섞인 분기뿐입니다(위 '주가와 최근 4분기 이익 견준 배수' 표의 까닭 칸).</p>`;
  const tone = v => (v == null ? "" : v < 0 ? "down" : v > 0 ? "up" : ""), pc = v => `<span class="${tone(v)}">${finPct(v)}</span>`;
  const dd = d => (d ? d.slice(2).replace(/-/g, ".") : ""), nm = s => (s.label === "now" ? finWhen(s.fromEnd) + " 끝 → 지금" : s.label === "year" ? "1년 전 분기 끝(" + finWhen(s.fromEnd) + ") → 지금" : s.label === "all" ? "처음(" + finWhen(s.fromEnd) + ") → 지금" : finWhen(s.fromEnd) + " → " + finWhen(s.toEnd));
  const bigTxt = s => (s.big === "이익" ? "이익 쪽이 더 큼" : s.big === "배수" ? "배수 쪽이 더 큼" : s.big);
  const line = s => `<b>${nm(s)}</b>${s.derived ? "*" : ""}: 주가 ${pc(s.price)} = 이익 ${pc(s.eps)} × 배수 ${pc(s.mult)} <small>(${bigTxt(s)} · 배수 ${s.per0.toFixed(1)} → ${s.per1.toFixed(1)}배)</small>`;
  const sum = o.tops.length ? `<p class="cosoon finpdecs">${o.tops.map(line).join("<br>")}</p>` : `<p class="cosoon finpdecs"><small>1년 전 분기 끝 → 지금은 셈하지 않았습니다(${o.yrWhy || "배수 없음"}).</small></p>`;
  const cnt = k => o.spans.filter(s => s.big === k).length;
  const sum2 = o.spans.length ? `<p class="cosoon"><small>아래 ${o.spans.length}개 구간 가운데 이익 쪽이 더 큼 ${cnt("이익")} · 배수 쪽이 더 큼 ${cnt("배수")} · 비슷함 ${cnt("비슷함")}${cnt("거의 안 변함") ? " · 거의 안 변함 " + cnt("거의 안 변함") : ""}${o.spans.length < 4 ? " · 구간이 적어 흐름으로 보기 어려움" : ""}</small></p>` : "";
  const nmT = s => finWhen(s.fromEnd) + "→<br>" + (s.label === "now" ? "지금" : finWhen(s.toEnd));
  const body = o.spans.slice().reverse().map(s => `<tr><td title="${dd(s.from)} ~ ${dd(s.to)} 종가">${nmT(s)}${s.derived ? "*" : ""}</td><td>${pc(s.price)}</td><td>${pc(s.eps)}</td><td>${pc(s.mult)}<small>${s.per0.toFixed(1)}→${s.per1.toFixed(1)}</small></td><td>${s.big === "이익" ? "이익" : s.big === "배수" ? "배수" : s.big}</td></tr>`).join("");
  const anyStar = o.spans.concat(o.tops).some(s => s.derived);
  return head + sum + sum2
    + (body ? `<div class="tbl fintbl finpdec"><table aria-label="주가 변화를 이익 · 배수로 나눠 보기"><thead><tr><th>구간</th><th>주가</th><th>이익</th><th>배수</th><th>더 큰 쪽</th></tr></thead><tbody class="num">${body}</tbody></table></div>` : "")
    + `<p class="foot">주가는 '최근 4분기 EPS 합(이익) × 배수(PER)'이므로, 두 때 사이 주가 변화는 (1 + 주가 변화) = (1 + 이익 변화) × (1 + 배수 변화)로 나눠집니다. 예: 이익 +25% 에 배수 +20% 면 주가 1.25 × 1.20 = 1.50, +50% 입니다. 이익 변화 = 4분기 EPS 합이 늘어난 몫(회사가 번 돈 쪽), 배수 변화 = 같은 이익에 시장이 매긴 값이 달라진 몫(기대 · 분위기 쪽)입니다. `
    + `점은 위 '주가와 최근 4분기 이익 견준 배수' 표와 같은 분기 끝 종가 · EPS 합이고(구간 칸의 25.10 등은 분기가 끝난 달, 실제 종가 날짜는 그 표에 있음), 지금은 가장 최근 확정 종가입니다(가장 최근 분기 끝 뒤로는 새 실적이 없어 이익 변화가 0 이고 배수만 변합니다). 배수 변화는 표의 반올림 전 값으로 셈해 표의 배수끼리 나눈 값과 조금 다를 수 있습니다. `
    + `두 점 모두 EPS 합이 0 보다 커야 나눌 수 있어, 적자 · 주가 저장 전 · 분할 전 기준 EPS 가 섞인 점은 빠집니다. '더 큰 쪽'은 두 변화의 크기(로그로 잰 값)를 견준 것으로, ${FIN_PDEC_EVEN}배 안이면 '비슷함'입니다. 분기 끝 날에는 그 분기 실적이 공시 전이었으므로 지금 돌아보고 맞춰 본 숫자입니다.${anyStar ? " * 는 '연간 − 앞의 3개 분기'로 계산한 EPS 가 든 구간입니다." : ""} 어느 쪽이 컸는지는 지난 일의 나눔일 뿐 좋다 · 나쁘다는 평가 · 전망 · 추천이 아닙니다.</p>`;
}
if (typeof module !== "undefined") Object.assign(module.exports, { finPdecSpan, finPdecOf, finPdecSection, FIN_PDEC_EVEN });
// ── 이익 수익률과 미국 10년 국채 금리 견줌 (2027-01-01 12:10 개발 작업, 로드맵 P 보강) ──
// 계산만: data/macro.json 의 10년 국채 수익률(y10)이 있는 날마다, 그날 저장 종가(같은 날짜 행만)와
//   "그날보다 앞선 날에 SEC 에 접수(filed)됐거나 분기 끝에서 FIN_EY_LAG 일이 지난 분기"만으로 만든 최근 4분기 EPS 합(finTtm 과 같은 규칙)으로 이익 수익률 = EPS 합 ÷ 종가 × 100 을 셈하고,
//   차이 = 이익 수익률 − 10년 금리(%p) 를 낸다. 접수일 기준이라 그날 아직 나오지 않은 실적은 쓰지 않는다(뒤에서 본 숫자 아님).
// 그날까지 쓴 마지막 분기 뒤에 주식 분할이 있고 그 분할이 그날 이전이면(종가는 분할 조정, EPS 는 옛 기준) 그날은 셈하지 않는다.
// 이익 수익률은 PER 의 뒤집은 값(1 ÷ PER)이다. 금리보다 높다 · 낮다는 싸다 · 비싸다는 평가나 전망 · 추천이 아니다.
const FIN_EY_LAG = 90;   // 분기 끝 뒤 이 날 수가 지나면 공시됐다고 본다(미국 10-Q 마감 40~45일 · 10-K 60~90일 — 가장 늦은 마감). 파일의 filed 는 "가장 최근 접수"라 처음 공시일보다 늦을 수 있어 둘 중 이른 쪽을 쓴다
const CO_MACRO = { state: "idle", d: null };   // state = "idle" | "loading" | "ok" | "failed", d = data/macro.json
async function coLoadMacro() {
  if (CO_MACRO.state !== "idle") return;
  CO_MACRO.state = "loading";
  try {
    const res = await fetch("data/macro.json"); if (!res.ok) throw new Error("no file");
    const j = await res.json(); if (!j || !Array.isArray(j.y10)) throw new Error("bad file");
    CO_MACRO.d = j; CO_MACRO.state = "ok";
  } catch (e) { CO_MACRO.state = "failed"; }
  if (typeof currentTab !== "undefined" && currentTab === "explore" && typeof X !== "undefined" && X.mode === "company" && CO.sym && typeof paintCompany === "function") paintCompany();
}
function finEyOf(quarters, rows, splits, y10) {
  const Q = (Array.isArray(quarters) ? quarters : []).filter(q => q && q.end);
  const R = (Array.isArray(rows) ? rows : []).filter(r => r && !r.live && r.c > 0 && r.d);
  const Y = (Array.isArray(y10) ? y10 : []).filter(y => y && y.d && typeof y.v === "number" && isFinite(y.v)).slice().sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0));
  if (!Q.length || !R.length || !Y.length) return null;
  const byDay = new Map(R.map(r => [r.d, r])), SP = (Array.isArray(splits) ? splits : []).filter(s => s && s.date).map(s => s.date);
  const r2 = v => Math.round(v * 100) / 100, pts = []; let miss = 0;
  for (const y of Y) {
    const row = byDay.get(y.d); if (!row) { miss++; continue; }
    const known = Q.filter(q => (q.filed && q.filed < y.d) || Date.parse(y.d) - Date.parse(q.end) > FIN_EY_LAG * FIN_DAY), t = finTtm(known, "eps"), lq = known.length ? known[known.length - 1] : null;
    const x = { d: y.d, px: row.c, y: y.v, eps: t ? t.val : null, qEnd: lq ? lq.end : null, derived: !!(t && t.derived), ey: null, gap: null, why: "" };
    if (!t) x.why = known.length < 4 ? "접수된 분기 4개 안 됨" : known.slice(-4).some(q => q.eps_old) ? "분할 전 기준 섞임" : known.slice(-4).some(q => q.eps == null) ? "EPS 빠진 분기" : "분기 안 이어짐";
    else if (SP.some(s => s > lq.end && s <= y.d)) x.why = "분할 뒤(EPS 옛 기준)";
    else if (!(t.val > 0)) x.why = "적자";
    else { x.ey = r2(t.val / row.c * 100); x.gap = r2(t.val / row.c * 100 - y.v); }
    pts.push(x);
  }
  pts.forEach((x, i) => { x.newQ = i > 0 && x.qEnd !== pts[i - 1].qEnd; });
  const ok = pts.filter(x => x.gap != null), n = ok.length;
  const gs = ok.map(x => x.gap).sort((a, b) => a - b);
  const med = n ? r2(n % 2 ? gs[(n - 1) / 2] : (gs[n / 2 - 1] + gs[n / 2]) / 2) : null;
  const lo = n ? ok.reduce((a, b) => (b.gap < a.gap ? b : a)) : null, hi = n ? ok.reduce((a, b) => (b.gap > a.gap ? b : a)) : null;
  return { pts, n, miss, med, lo, hi, above: ok.filter(x => x.gap > 0).length, first: n ? ok[0] : null, last: n ? ok[n - 1] : null, lastPt: pts.length ? pts[pts.length - 1] : null,
    yFrom: Y[0].d, yTo: Y[Y.length - 1].d, rowLast: R[R.length - 1].d };
}
// 재무 칸 안 "이익 수익률과 미국 10년 국채 금리" 묶음(HTML 글자). rows = 저장 일봉, splits = index.json 의 그 종목 splits
function finEySection(f, rows, splits) {
  const Q = f && Array.isArray(f.quarters) ? f.quarters : []; if (Q.length < 4) return "";
  const head = `<h3 class="etfh finmh">이익 수익률과 미국 10년 국채 금리 <small>4분기 EPS 합 ÷ 종가 vs 10년물</small></h3>`;
  if (CO_MACRO.state === "idle") { coLoadMacro(); return head + `<p class="cosoon">금리 자료를 불러오는 중…</p>`; }
  if (CO_MACRO.state === "loading") return head + `<p class="cosoon">금리 자료를 불러오는 중…</p>`;
  if (CO_MACRO.state === "failed") return head + `<p class="cosoon">금리 자료 파일(data/macro.json)을 읽지 못해 견주지 않았습니다.</p>`;
  const M = CO_MACRO.d, o = finEyOf(Q, rows, splits, M.y10);
  if (!o) return head + `<p class="cosoon">이 종목의 저장된 일봉 또는 금리 자료가 없어 견주지 않았습니다.</p>`;
  const dd = d => (d ? d.slice(5).replace("-", "/") : ""), pc2 = v => (v == null ? "–" : v.toFixed(2) + "%");
  const gp = v => (v == null ? "–" : `<span class="${v < 0 ? "down" : v > 0 ? "up" : ""}">${v > 0 ? "+" : v < 0 ? "\u2212" : ""}${Math.abs(v).toFixed(2)}%p</span>`);
  const src = `금리 출처: ${esc(M.source || "–")} · ${esc(M.collected_at_kst || "–")} 한국시간에 받음.`;
  if (!o.n) {
    const w = o.lastPt ? o.lastPt.why : "같은 날짜의 종가 없음";
    return head + `<p class="cosoon finey">금리 자료가 있는 ${dd(o.yFrom)}~${dd(o.yTo)} 동안 이익 수익률을 셈할 수 있는 날이 없습니다(${esc(w)}). 적자 회사는 이익 수익률이 없습니다.</p><p class="foot">${src}</p>`;
  }
  const L = o.last;
  const sum = `<p class="cosoon finey">${dd(L.d)}: 이익 수익률 <b>${pc2(L.ey)}</b> <small>(EPS 합 ${finEps(L.eps)}${L.derived ? "*" : ""} ÷ 종가 $${L.px.toFixed(2)})</small> · 10년 국채 <b>${pc2(L.y)}</b> → 차이 <b>${gp(L.gap)}</b>`
    + `<br><small>${dd(o.first.d)}~${dd(L.d)} 거래일 ${o.n}일: 차이 가운데 ${gp(o.med)} · 가장 작음 ${gp(o.lo.gap)}(${dd(o.lo.d)}) · 가장 큼 ${gp(o.hi.gap)}(${dd(o.hi.d)}) · 이익 수익률이 금리보다 높은 날 ${o.above}일${o.n < 20 ? " · 날이 적어 흐름으로 보기 어려움" : ""}</small>`
    + (L.d < o.rowLast ? `<br><small>금리 자료가 ${dd(o.yTo)}까지라 그 뒤 종가(${dd(o.rowLast)}까지)는 견주지 않았습니다.</small>` : "") + `</p>`;
  // 표: 처음 · 새 분기 실적이 접수된 다음 거래일 · 약 10거래일마다 · 마지막
  const ok = o.pts.filter(x => x.gap != null || x.why), pick = ok.filter((x, i) => i === 0 || i === ok.length - 1 || x.newQ || i % 10 === 0);
  const body = pick.slice().reverse().map(x => `<tr><td>${dd(x.d)}${x.newQ ? "<small>새 분기</small>" : ""}</td><td>$${x.px.toFixed(2)}</td><td>${finEps(x.eps)}${x.derived ? "*" : ""}</td>`
    + (x.gap != null ? `<td>${pc2(x.ey)}</td><td>${pc2(x.y)}</td><td>${gp(x.gap)}</td>` : `<td colspan="3"><span class="conone">${esc(x.why)}</span></td>`) + `</tr>`).join("");
  const anyStar = pick.some(x => x.derived) || L.derived;
  return head + sum
    + `<div class="tbl fintbl finey"><table aria-label="이익 수익률과 미국 10년 국채 금리"><thead><tr><th>날</th><th>종가</th><th>EPS 합</th><th>이익<br>수익률</th><th>10년<br>금리</th><th>차이</th></tr></thead><tbody class="num">${body}</tbody></table></div>`
    + `<p class="foot">이익 수익률 = 최근 4분기 희석 EPS 합 ÷ 종가 × 100 으로, 위 배수(PER)를 뒤집은 값입니다(PER 20배 = 5%). 주가 1달러에 1년 동안 회사가 번 주당 이익이 몇 센트인지를 뜻하고, 같은 날의 미국 10년 국채 수익률과 나란히 놓아 차이(%p)를 적었습니다. `
    + `EPS 합은 그날 이미 공시됐다고 확실히 말할 수 있는 분기만으로 만듭니다 — 파일에 적힌 SEC 접수일 다음 날부터, 또는 분기가 끝나고 ${FIN_EY_LAG}일(미국 공시 마감 가운데 가장 늦은 것)이 지난 날부터. 실제 발표는 이보다 빠를 수 있어 EPS 합이 늦게 바뀔 수는 있어도, 그날 몰랐던 실적을 미리 쓰지는 않습니다('새 분기' = 그날부터 EPS 합이 바뀜). 표는 처음 · 마지막 · 새 분기 날과 약 10거래일마다 한 줄씩만 보이고, 위 요약은 모든 거래일로 셈했습니다. `
    + `종가는 분할 조정 · 배당 미조정 저장 종가(같은 날짜가 있는 날만${o.miss ? ", 종가 없는 금리 날 " + o.miss + "일 뺌" : ""}), 적자 · 분할 전 기준 EPS · 분기 안 이어짐 · 분할 뒤 날은 셈하지 않습니다.${anyStar ? " * 는 '연간 − 앞의 3개 분기'로 계산한 EPS 가 든 합입니다." : ""} `
    + `주식의 이익은 해마다 바뀌고 회사가 다 나눠 주지 않으며 국채는 만기까지 정해진 이자를 주므로 두 숫자는 성격이 다릅니다. 차이가 크다 · 작다는 싸다 · 비싸다는 평가가 아니며 전망 · 추천이 아닙니다. ${src}</p>`;
}
if (typeof module !== "undefined") Object.assign(module.exports, { finEyOf, finEySection, coLoadMacro, CO_MACRO, FIN_EY_LAG });
// ── 최근 1년 배당이 이익에서 차지한 몫(배당 성향 흐름) (2027-01-01 12:31 개발 작업, 로드맵 P 보강) ──
// 계산만: 분기 끝마다 (그 날 − 365일, 그 날] 안에 배당락일(ex)이 든 주당 배당금 합 ÷ 그 분기까지 최근 4분기 희석 EPS 합(finTtm) × 100.
// 배당금은 data/dividends.json(Alpha Vantage DIVIDENDS, 회사가 발표한 배당만, 분할 조정 안 함) 그대로. 창 안에 주식 분할이 끼면(배당 · EPS 기준이 다를 수 있음) 셈하지 않는다.
// 배당 기록의 가장 오래된 배당락일이 창 시작보다 FIN_PAY_COVER 일 넘게 늦으면(기록 시작 전이 창에 들어감) "배당 기록 모자람"으로 두고 0 으로 치지 않는다.
// "지금" = 마지막 저장 종가 날까지 1년 배당 ÷ 가장 최근 4분기 EPS 합. 높다 · 낮다는 평가나 전망 · 추천이 아니다.
const FIN_PAY_COVER = 100;   // 분기 배당 회사라면 창 시작 뒤 100일 안에 배당락이 한 번은 있어야 기록이 창을 덮는다고 본다
const CO_DIVS = { state: "idle", d: null };   // state = "idle" | "loading" | "ok" | "failed", d = data/dividends.json
async function coLoadDivs() {
  if (CO_DIVS.state !== "idle") return;
  CO_DIVS.state = "loading";
  try {
    const res = await fetch("data/dividends.json"); if (!res.ok) throw new Error("no file");
    const j = await res.json(); if (!j || !j.symbols || typeof j.symbols !== "object") throw new Error("bad file");
    CO_DIVS.d = j; CO_DIVS.state = "ok";
  } catch (e) { CO_DIVS.state = "failed"; }
  if (typeof currentTab !== "undefined" && currentTab === "explore" && typeof X !== "undefined" && X.mode === "company" && CO.sym && typeof paintCompany === "function") paintCompany();
}
// quarters · hist(배당 목록 [{ex, amount}]) · splits(["YYYY-MM-DD"] 또는 [{date}]) · nowDay(마지막 저장 종가 날, 없으면 null)
// → null | {pts:[{end, from, div, cnt, eps, derived, pay, why}], now, first(가장 오래된 배당락일), n, med, lo, hi}
function finPayOf(quarters, hist, splits, nowDay) {
  const Q = (Array.isArray(quarters) ? quarters : []).filter(q => q && q.end);
  const H = (Array.isArray(hist) ? hist : []).filter(h => h && h.ex && typeof h.amount === "number" && isFinite(h.amount) && h.amount > 0);
  if (Q.length < 4 || !H.length) return null;
  const SP = (Array.isArray(splits) ? splits : []).map(x => (typeof x === "string" ? x : x && x.date)).filter(Boolean);
  const first = H.map(h => h.ex).sort()[0], day = t => new Date(t).toISOString().slice(0, 10);
  const r1 = v => Math.round(v * 10) / 10, r4 = v => Math.round(v * 10000) / 10000;
  const one = (end, t) => {
    const from = day(Date.parse(end) - 365 * FIN_DAY), inW = H.filter(h => h.ex > from && h.ex <= end);
    const x = { end, from, div: r4(inW.reduce((a, h) => a + h.amount, 0)), cnt: inW.length, eps: t ? t.val : null, derived: !!(t && t.derived), pay: null, why: "" };
    if ((Date.parse(first) - Date.parse(from)) / FIN_DAY > FIN_PAY_COVER) x.why = "배당 기록 모자람";
    else if (SP.some(s => s > from && s <= end)) x.why = "분할 낀 기간";
    else if (!t) x.why = "EPS 합 없음";
    else if (!(t.val > 0)) x.why = "적자";
    else x.pay = r1(x.div / t.val * 100);
    return x;
  };
  const pts = [];
  for (let i = 3; i < Q.length; i++) pts.push(one(Q[i].end, finTtm(Q.slice(0, i + 1), "eps")));
  const lastQ = Q[Q.length - 1], now = nowDay && nowDay > lastQ.end ? one(nowDay, finTtm(Q, "eps")) : null;
  if (now && SP.some(s => s > lastQ.end && s <= nowDay)) { now.pay = null; now.why = "마지막 분기 뒤 분할"; }
  const ok = pts.filter(x => x.pay != null), n = ok.length, v = ok.map(x => x.pay).sort((a, b) => a - b);
  const med = n ? r1(n % 2 ? v[(n - 1) / 2] : (v[n / 2 - 1] + v[n / 2]) / 2) : null;
  return { pts, now, first, n, med, lo: n ? v[0] : null, hi: n ? v[n - 1] : null };
}
// 재무 칸 안 "최근 1년 배당이 이익에서 차지한 몫" 묶음(HTML 글자). rows = 저장 일봉, splits = index.json 의 그 종목 splits
function finPaySection(f, rows, splits) {
  const Q = f && Array.isArray(f.quarters) ? f.quarters : []; if (Q.length < 4) return "";
  const head = `<h3 class="etfh finmh">최근 1년 배당이 이익에서 차지한 몫 <small>1년 주당 배당 합 ÷ 4분기 EPS 합</small></h3>`;
  if (CO_DIVS.state === "idle") { coLoadDivs(); return head + `<p class="cosoon">배당 자료를 불러오는 중…</p>`; }
  if (CO_DIVS.state === "loading") return head + `<p class="cosoon">배당 자료를 불러오는 중…</p>`;
  if (CO_DIVS.state === "failed") return head + `<p class="cosoon">배당 자료 파일(data/dividends.json)을 읽지 못해 셈하지 않았습니다.</p>`;
  const D = CO_DIVS.d, sym = f.sym, rec = sym && D.symbols[sym];
  const src = `배당 출처: ${esc(rec && rec.source || "Alpha Vantage DIVIDENDS")} · ${esc(rec && rec.fetched_kst || D.updated_at_kst || "–")} 한국시간에 받음.`;
  if (!rec) {
    const none = Array.isArray(D.checked_none) && D.checked_none.indexOf(sym) >= 0, unk = Array.isArray(D.unchecked) && D.unchecked.indexOf(sym) >= 0;
    return head + `<p class="cosoon finpay">${none ? "배당 기록을 찾아봤지만 이 회사가 발표한 배당이 없습니다(배당을 주지 않음, 몫 0%). 그래서 표는 만들지 않았습니다." : unk ? "이 종목의 배당 기록은 아직 확인하지 못해 셈하지 않았습니다." : "이 종목의 배당 기록이 배당 자료 파일에 없어 셈하지 않았습니다."}</p><p class="foot">${src}</p>`;
  }
  const R = (Array.isArray(rows) ? rows : []).filter(r => r && !r.live && r.c > 0 && r.d), nowDay = R.length ? R[R.length - 1].d : null;
  const o = finPayOf(Q, rec.history, splits, nowDay);
  if (!o) return head + `<p class="cosoon finpay">배당 기록 또는 분기 재무 값이 모자라 셈하지 않았습니다.</p><p class="foot">${src}</p>`;
  const dd = d => (d ? d.slice(2, 7).replace("-", ".") : ""), md = d => (d ? d.slice(5).replace("-", "/") : "");
  const pc = v => (v == null ? "–" : v.toFixed(1) + "%"), dv = v => "$" + (v < 1 ? v.toFixed(4).replace(/0+$/, "").replace(/\.$/, ".0") : v.toFixed(2));
  const N = o.now, L = o.pts[o.pts.length - 1];
  const top = N && N.pay != null ? `${md(N.end)}까지 1년: 배당 ${dv(N.div)}(${N.cnt}번) ÷ EPS 합 ${finEps(N.eps)}${N.derived ? "*" : ""} = <b>${pc(N.pay)}</b>`
    : L && L.pay != null ? `${dd(L.end)} 분기 끝까지 1년: 배당 ${dv(L.div)}(${L.cnt}번) ÷ EPS 합 ${finEps(L.eps)}${L.derived ? "*" : ""} = <b>${pc(L.pay)}</b>`
    : `지금 몫은 셈하지 못했습니다(${esc((N && N.why) || (L && L.why) || "–")}).`;
  const sum = `<p class="cosoon finpay">${top}`
    + (o.n ? `<br><small>분기 끝 ${o.n}번: 가운데 ${pc(o.med)} · 가장 낮음 ${pc(o.lo)} · 높음 ${pc(o.hi)}${o.n < 4 ? " · 점이 적어 흐름으로 보기 어려움" : ""}</small>` : "")
    + (N && N.pay != null && o.med != null ? `<br><small>지금 몫은 분기 끝 가운데보다 ${Math.abs(r1p(N.pay - o.med)).toFixed(1)}%p ${N.pay >= o.med ? "높음" : "낮음"}</small>` : "") + `</p>`;
  const list = (N ? [Object.assign({ now: true }, N)] : []).concat(o.pts.slice().reverse());
  const body = list.map(x => `<tr><td>${x.now ? "지금<small>" + md(x.end) + "</small>" : dd(x.end)}</td><td>${dv(x.div)}<small>${x.cnt}번</small></td><td>${finEps(x.eps)}${x.derived ? "*" : ""}</td>`
    + (x.pay != null ? `<td>${pc(x.pay)}</td>` : `<td><span class="conone">${esc(x.why)}</span></td>`) + `</tr>`).join("");
  const anyStar = list.some(x => x.derived);
  return head + sum
    + `<div class="tbl fintbl finpay"><table aria-label="최근 1년 배당이 이익에서 차지한 몫"><thead><tr><th>끝난 달</th><th>1년 배당</th><th>EPS 합</th><th>몫</th></tr></thead><tbody class="num">${body}</tbody></table></div>`
    + `<p class="foot">몫(배당 성향) = 그 날까지 1년(365일) 안에 배당락일이 든 주당 배당금 합 ÷ 그 분기까지 최근 4분기 희석 EPS 합 × 100 입니다. 회사가 1년 동안 주당 번 이익 가운데 얼마를 배당으로 나눠 줬는지를 뜻합니다(예: EPS 합 $4 · 배당 $1 → 25%). `
    + `배당금은 회사가 발표한 것만(다음 배당은 어림하지 않음), 배당락일 기준으로 셉니다. 배당 기록이 ${md(o.first)}(${o.first.slice(0, 4)}년)부터라 그보다 ${FIN_PAY_COVER}일 넘게 앞선 기간이 창에 들어가는 분기는 '배당 기록 모자람'으로 둡니다. 적자 · EPS 합 없음 · 주식 분할이 낀 기간은 셈하지 않습니다.${anyStar ? " * 는 '연간 − 앞의 3개 분기'로 계산한 EPS 가 든 합입니다." : ""} `
    + `EPS 는 회계상 이익이라 실제 배당을 주는 현금(현금흐름)과 다를 수 있고, 100% 넘으면 그 기간 이익보다 배당을 더 줬다는 뜻입니다. 높다 · 낮다는 좋다 · 나쁘다는 평가가 아니며 전망 · 추천이 아닙니다. ${src} 재무: ${esc(f.source || "SEC EDGAR")}.</p>`;
}
const r1p = v => Math.round(v * 10) / 10;
if (typeof module !== "undefined") Object.assign(module.exports, { finPayOf, finPaySection, coLoadDivs, CO_DIVS, FIN_PAY_COVER });
// ── 늘어난 매출 중 영업이익으로 남은 몫 (2027-01-01 12:50 개발 작업, 로드맵 P 보강): 1년 전 같은 기간과 견줘 매출이 늘어난(줄어든) 만큼 영업이익은 얼마나 늘었나(줄었나) ──
// 계산만(회사 SEC 값 그대로): 몫 = (영업이익 − 1년 전 영업이익) ÷ (매출 − 1년 전 매출) × 100(소수 첫째). 1년 전 = 끝 날짜가 365일 전 ±20일인 같은 종류 기간(finYoy 와 같은 규칙).
// 매출 변화가 1년 전 매출의 FIN_INC_MIN% 보다 작으면 나눗셈이 크게 튀어 셈하지 않는다("매출 변화 작음"). 매출이 줄어든 때는 "줄어든 매출 중 영업이익이 줄어든 몫"으로 읽는다.
// 같은 줄의 영업이익률(이 기간 · 1년 전)과 함께 보인다: 매출이 늘었을 때 몫 > 1년 전 영업이익률 이면 이익률이 올라간 것(수학적으로 같음). 전망 · 평가가 아니다.
const FIN_INC_MIN = 1;
function finIncRow(a, b) {
  const r1 = v => Math.round(v * 10) / 10, d = [].concat(a.derived || [], b.derived || []);
  const x = { end: a.end, from: b.end, dRev: null, dOp: null, inc: null, mNow: null, mThen: null, down: false, why: "", derived: d.indexOf("rev") >= 0 || d.indexOf("op") >= 0 };
  if (a.rev == null || b.rev == null || a.op == null || b.op == null) { x.why = "값 빠짐"; return x; }
  x.dRev = a.rev - b.rev; x.dOp = a.op - b.op; x.down = x.dRev < 0;
  x.mNow = a.rev > 0 ? r1(a.op / a.rev * 100) : null; x.mThen = b.rev > 0 ? r1(b.op / b.rev * 100) : null;
  if (!(b.rev > 0)) x.why = "1년 전 매출 없음";
  else if (Math.abs(x.dRev) < b.rev * FIN_INC_MIN / 100) x.why = "매출 변화 작음";
  else x.inc = r1(x.dOp / x.dRev * 100);
  return x;
}
function finIncOf(quarters, annual) {
  const pairs = L => {
    const out = [];
    (Array.isArray(L) ? L : []).forEach(a => {
      const t = Date.parse(a.end) - 365 * FIN_DAY, b = L.find(r => r !== a && Math.abs(Date.parse(r.end) - t) <= 20 * FIN_DAY);
      if (b) out.push(finIncRow(a, b));
    });
    return out;
  };
  const Q = Array.isArray(quarters) ? quarters : [], q = pairs(Q), a = pairs(annual);
  let ttm = null;
  if (Q.length >= 8) {
    const n0 = { rev: finTtm(Q, "rev"), op: finTtm(Q, "op") }, P = Q.slice(0, Q.length - 4), n1 = { rev: finTtm(P, "rev"), op: finTtm(P, "op") };
    if (n0.rev && n0.op && n1.rev && n1.op && Math.abs((Date.parse(n0.rev.end) - Date.parse(n1.rev.end)) / FIN_DAY - 365) <= 20) {
      ttm = finIncRow({ end: n0.rev.end, rev: n0.rev.val, op: n0.op.val, derived: n0.rev.derived || n0.op.derived ? ["rev"] : [] },
        { end: n1.rev.end, rev: n1.rev.val, op: n1.op.val, derived: n1.rev.derived || n1.op.derived ? ["rev"] : [] });
    }
  }
  const ok = q.filter(x => x.inc != null);
  return { q, a, ttm, nq: ok.length, above: ok.filter(x => !x.down && x.mThen != null && x.inc > x.mThen).length, upN: ok.filter(x => !x.down).length };
}
// 재무 칸 안 "늘어난 매출 중 영업이익으로 남은 몫" 묶음(HTML 글자)
function finIncSection(f) {
  const Q = f && Array.isArray(f.quarters) ? f.quarters : [], A = f && Array.isArray(f.annual) ? f.annual : [];
  if (Q.length < 5 && A.length < 2) return "";
  const head = `<h3 class="etfh finmh">늘어난 매출 중 영업이익으로 남은 몫 <small>1년 전 대비 · 영업이익 변화 ÷ 매출 변화</small></h3>`;
  if (Q.concat(A).every(r => r.op == null)) return head + `<p class="cosoon">이 회사는 영업이익을 SEC 자료에 내지 않아 견줄 수 없습니다.</p>`;
  const o = finIncOf(Q, A);
  if (!o.q.length && !o.a.length) return head + `<p class="cosoon">1년 전 같은 기간과 짝지을 수 있는 분기 · 연도가 없어 셈하지 않았습니다.</p>`;
  const tone = v => (v == null ? "" : v < 0 ? "down" : v > 0 ? "up" : ""), dec = finDec(Q.concat(A));
  const sg = v => (v == null ? "–" : (v > 0 ? "+" : "") + finAmt(v, dec));
  const word = x => (x.down ? "줄어든 매출 중 영업이익이 줄어든 몫" : "늘어난 매출 중 영업이익으로 남은 몫");
  const T = o.ttm;
  const top = T && T.inc != null
    ? `최근 4분기 합(${finWhen(T.from)} → ${finWhen(T.end)} 끝): 매출 <b class="${tone(T.dRev)}">${sg(T.dRev)}억</b> · 영업이익 <b class="${tone(T.dOp)}">${sg(T.dOp)}억</b> 달러${T.derived ? "*" : ""} → ${word(T)} <b>${finMpc(T.inc)}</b>`
      + `<br><small>같은 4분기 영업이익률 ${finMpc(T.mNow)} · 1년 전 4분기 ${finMpc(T.mThen)}${!T.down && T.mThen != null ? (T.inc > T.mThen ? " — 몫이 1년 전 이익률보다 커서 이익률이 올라감" : T.inc < T.mThen ? " — 몫이 1년 전 이익률보다 작아 이익률이 내려감" : "") : ""}</small>`
    : T ? `최근 4분기 합은 셈하지 않았습니다(${esc(T.why)}).` : `최근 4분기 합과 그 1년 전 4분기 합이 모두 이어지지 않아(분기 8개 필요) 합으로는 셈하지 않았습니다.`;
  const sum = `<p class="cosoon fincs">${top}${o.nq ? `<br><small>분기 ${o.nq}번 견줌: 매출이 는 ${o.upN}번 중 몫이 1년 전 이익률보다 큰 때 ${o.above}번</small>` : ""}</p>`;
  const rowHtml = x => `<tr><td>${finWhen(x.end)}${x.derived ? "*" : ""}<small>← ${finWhen(x.from)}</small></td>`
    + `<td class="${tone(x.dRev)}">${sg(x.dRev)}</td><td class="${tone(x.dOp)}">${sg(x.dOp)}</td>`
    + (x.inc != null ? `<td>${finMpc(x.inc)}${x.down ? `<small>매출 줄어든 때</small>` : ""}</td>` : `<td><span class="conone">${esc(x.why)}</span></td>`)
    + `<td>${finMpc(x.mNow)}<small>1년 전 ${finMpc(x.mThen)}</small></td></tr>`;
  const tbl = (L, label) => L.length ? `<div class="tbl fintbl fininc"><table aria-label="${label}"><thead><tr><th>끝난 달</th><th>매출 변화</th><th>영업이익 변화</th><th>몫</th><th>영업이익률</th></tr></thead><tbody class="num">${L.slice().reverse().map(rowHtml).join("")}</tbody></table></div>` : "";
  const anyStar = o.q.concat(o.a).some(x => x.derived) || (T && T.derived);
  return head + sum
    + (o.q.length ? `<p class="foot">분기 — 1년 전 같은 분기와 견줌</p>` + tbl(o.q, "분기 늘어난 매출 중 영업이익으로 남은 몫") : "")
    + (o.a.length ? `<p class="foot">연간 — 앞 회계연도와 견줌</p>` + tbl(o.a, "연간 늘어난 매출 중 영업이익으로 남은 몫") : "")
    + `<p class="foot">몫 = (이 기간 영업이익 − 1년 전 영업이익) ÷ (이 기간 매출 − 1년 전 매출) × 100(소수 첫째)입니다. 예: 매출이 100억 늘고 영업이익이 40억 늘면 40% — 새로 번 매출 1달러 가운데 40센트가 영업이익으로 남았다는 뜻입니다. 변화 금액 단위는 억 달러이고 '←' 뒤는 견준 1년 전 기간이 끝난 해·달입니다. `
    + `매출이 늘었을 때 몫이 1년 전 영업이익률보다 크면 영업이익률이 올라간 것이고, 작으면 내려간 것입니다(같은 뜻의 다른 표현). 매출이 줄어든 때의 몫은 '줄어든 매출 중 영업이익이 줄어든 몫'입니다. 매출 변화가 1년 전 매출의 ${FIN_INC_MIN}% 보다 작으면 나눗셈 값이 크게 튀어 '매출 변화 작음'으로 두고, 100% 넘거나 0 보다 작은 몫은 비용이 매출과 따로 움직였다는 뜻입니다(일회성 비용 · 환입 등은 이 값만으로 가려낼 수 없음). `
    + `${anyStar ? "* 는 '연간 − 앞의 3개 분기'로 계산한 값이 든 기간입니다. " : ""}SEC 공시 값을 빼고 나눈 것이며 앞으로의 실적 전망 · 평가 · 추천이 아닙니다.</p>`;
}
if (typeof module !== "undefined") Object.assign(module.exports, { finIncRow, finIncOf, finIncSection, FIN_INC_MIN });
// ── 이익 변화를 매출 · 이익률로 나눠 보기 (2027-01-01 13:10 개발 작업, 로드맵 P 보강): 1년 전 같은 기간보다 영업이익 · 순이익이 변한 것이 매출이 늘어서인지, 이익률이 바뀌어서인지 ──
// 계산만(회사 SEC 값 그대로): (1 + 이익 변화) = (1 + 매출 변화) × (1 + 이익률 변화). 이익률 변화는 '이익률이 1년 전의 몇 배가 됐나 − 1'(%p 차이가 아님).
// 두 기간 모두 이익이 0 보다 크고 매출이 0 보다 커야 나눌 수 있다(적자가 낀 기간은 "적자 낀 기간"). 1년 전 = 끝 날짜가 365일 전 ±20일인 같은 종류 기간(finYoy 와 같은 규칙).
// 더 큰 쪽 = |ln(1+매출 변화)| 와 |ln(1+이익률 변화)| 중 큰 쪽(FIN_MIX_EVEN 배 안이면 "비슷함", 둘 다 0.5% 안이면 "거의 안 변함"). 좋다 · 나쁘다 평가 · 전망이 아니다.
const FIN_MIX_EVEN = 1.25;
function finMixRow(a, b, key) {
  const r1 = v => Math.round(v * 10) / 10, d = [].concat(a.derived || [], b.derived || []);
  const x = { end: a.end, from: b.end, key, g: null, gRev: null, gMar: null, m0: null, m1: null, big: "", why: "", derived: d.indexOf("rev") >= 0 || d.indexOf(key) >= 0 };
  if (a.rev == null || b.rev == null || a[key] == null || b[key] == null) { x.why = "값 빠짐"; return x; }
  if (!(a.rev > 0) || !(b.rev > 0)) { x.why = "매출 없음"; return x; }
  x.m0 = r1(b[key] / b.rev * 100); x.m1 = r1(a[key] / a.rev * 100);
  if (!(a[key] > 0) || !(b[key] > 0)) { x.why = "적자 낀 기간"; return x; }
  const gr = a.rev / b.rev - 1, gm = (a[key] / a.rev) / (b[key] / b.rev) - 1, g = a[key] / b[key] - 1;
  const lr = Math.abs(Math.log(1 + gr)), lm = Math.abs(Math.log(1 + gm));
  x.g = r1(g * 100); x.gRev = r1(gr * 100); x.gMar = r1(gm * 100);
  x.big = Math.max(lr, lm) < 0.005 ? "거의 안 변함" : lr >= lm * FIN_MIX_EVEN ? "매출" : lm >= lr * FIN_MIX_EVEN ? "이익률" : "비슷함";
  return x;
}
function finMixOf(quarters, annual) {
  const Q = Array.isArray(quarters) ? quarters : [], A = Array.isArray(annual) ? annual : [];
  const pairs = L => {
    const out = [];
    L.forEach(a => {
      const t = Date.parse(a.end) - 365 * FIN_DAY, b = L.find(r => r !== a && Math.abs(Date.parse(r.end) - t) <= 20 * FIN_DAY);
      if (b) out.push({ end: a.end, from: b.end, op: finMixRow(a, b, "op"), ni: finMixRow(a, b, "ni") });
    });
    return out;
  };
  let ttm = null;
  if (Q.length >= 8) {
    const P = Q.slice(0, Q.length - 4), t0 = k => finTtm(Q, k), t1 = k => finTtm(P, k);
    const r0 = t0("rev"), r1 = t1("rev");
    if (r0 && r1 && Math.abs((Date.parse(r0.end) - Date.parse(r1.end)) / FIN_DAY - 365) <= 20) {
      const mk = (T, R) => { const o = { end: R.end, rev: R.val, derived: R.derived ? ["rev"] : [] }; ["op", "ni"].forEach(k => { const v = T(k); o[k] = v ? v.val : null; if (v && v.derived) o.derived.push(k); }); return o; };
      const a = mk(t0, r0), b = mk(t1, r1);
      ttm = { end: a.end, from: b.end, fromStart: P[P.length - 4].start, start: Q[Q.length - 4].start, op: finMixRow(a, b, "op"), ni: finMixRow(a, b, "ni") };
    }
  }
  const q = pairs(Q), an = pairs(A), cnt = k => { const L = q.map(p => p[k]).filter(x => x.g != null); return { n: L.length, rev: L.filter(x => x.big === "매출").length, mar: L.filter(x => x.big === "이익률").length }; };
  return { q, a: an, ttm, cnt: { op: cnt("op"), ni: cnt("ni") } };
}
// 재무 칸 안 "이익 변화를 매출 · 이익률로 나눠 보기" 묶음(HTML 글자)
function finMixSection(f) {
  const Q = f && Array.isArray(f.quarters) ? f.quarters : [], A = f && Array.isArray(f.annual) ? f.annual : [];
  if (Q.length < 5 && A.length < 2) return "";
  const head = `<h3 class="etfh finmh">이익 변화를 매출 · 이익률로 나눠 보기 <small>1년 전 대비 · 이익 변화 = 매출 변화 × 이익률 변화</small></h3>`;
  const o = finMixOf(Q, A);
  if (!o.q.length && !o.a.length && !o.ttm) return head + `<p class="cosoon">1년 전 같은 기간과 짝지을 수 있는 분기 · 연도가 없어 셈하지 않았습니다.</p>`;
  const noOp = Q.concat(A).every(r => r.op == null);
  const tone = v => (v == null ? "" : v < 0 ? "down" : v > 0 ? "up" : "");
  const pc = v => `<b class="${tone(v)}">${finPct(v)}</b>`;
  const line = (x, name) => x.g != null
    ? `${name} ${pc(x.g)} = 매출 ${pc(x.gRev)} × ${name}률 ${pc(x.gMar)}(${finMpc(x.m0)} → ${finMpc(x.m1)}) · 더 큰 쪽 <b>${esc(x.big)}</b>`
    : `${name}: <span class="conone">${esc(x.why)}</span>${x.m0 != null ? ` <small>(${name}률 ${finMpc(x.m0)} → ${finMpc(x.m1)})</small>` : ""}`;
  const T = o.ttm;
  const top = T
    ? `최근 4분기 합(${finWhen(T.end)} 끝) vs 1년 전 4분기 합(${finWhen(T.from)} 끝)${T.op.derived || T.ni.derived ? "*" : ""}<br>${noOp ? "" : line(T.op, "영업이익") + "<br>"}${line(T.ni, "순이익")}`
    : `최근 4분기 합과 그 1년 전 4분기 합이 모두 이어지지 않아(분기 8개 필요) 합으로는 셈하지 않았습니다.`;
  const cnt = (c, name) => c.n ? `${name} ${c.n}번 중 매출 쪽이 큰 때 ${c.rev}번 · 이익률 쪽이 큰 때 ${c.mar}번` : "";
  const cs = [noOp ? "" : cnt(o.cnt.op, "영업이익"), cnt(o.cnt.ni, "순이익")].filter(Boolean).join(" / ");
  const sum = `<p class="cosoon fincs finmix">${top}${cs ? `<br><small>분기 견줌: ${cs}</small>` : ""}</p>`;
  const cell = x => x.g != null
    ? `<td><span class="${tone(x.g)}">${finPct(x.g)}</span><small>매출 ${finPct(x.gRev)}</small><small>× 이익률 ${finPct(x.gMar)}</small><small>더 큰 쪽 ${esc(x.big)}</small></td>`
    : `<td><span class="conone">${esc(x.why)}</span>${x.m0 != null ? `<small>이익률 ${finMpc(x.m0)} → ${finMpc(x.m1)}</small>` : ""}</td>`;
  const rowHtml = p => `<tr><td>${finWhen(p.end)}${p.op.derived || p.ni.derived ? "*" : ""}<small>← ${finWhen(p.from)}</small></td>${noOp ? "" : cell(p.op)}${cell(p.ni)}</tr>`;
  const tbl = (L, label) => L.length ? `<div class="tbl fintbl finmix"><table aria-label="${label}"><thead><tr><th>끝난 달</th>${noOp ? "" : "<th>영업이익 변화</th>"}<th>순이익 변화</th></tr></thead><tbody class="num">${L.slice().reverse().map(rowHtml).join("")}</tbody></table></div>` : "";
  const anyStar = o.q.concat(o.a).some(p => p.op.derived || p.ni.derived) || (T && (T.op.derived || T.ni.derived));
  return head + sum
    + (o.q.length ? `<p class="foot">분기 — 1년 전 같은 분기와 견줌</p>` + tbl(o.q, "분기 이익 변화 나눔") : "")
    + (o.a.length ? `<p class="foot">연간 — 앞 회계연도와 견줌</p>` + tbl(o.a, "연간 이익 변화 나눔") : "")
    + `<p class="foot">(1 + 이익 변화) = (1 + 매출 변화) × (1 + 이익률 변화)로 나눈 것입니다. 예: 매출이 +50%, 영업이익률이 10% → 12%(1년 전의 1.2배, +20%)이면 영업이익은 1.5 × 1.2 = 1.8배, +80%입니다. 그래서 두 % 를 더하면 이익 변화와 맞지 않고 곱해야 맞습니다. 이익률 변화는 %p 차이가 아니라 '1년 전 이익률의 몇 배가 됐나'입니다. '←' 뒤는 견준 1년 전 기간이 끝난 해·달입니다. `
    + `두 기간 모두 이익이 0 보다 커야 나눌 수 있어 적자가 낀 기간은 '적자 낀 기간'으로 둡니다. '더 큰 쪽'은 두 변화의 크기(로그로 잰 값)를 견준 것으로, ${FIN_MIX_EVEN}배 안이면 '비슷함'입니다. 순이익률 변화에는 이자 · 세금 · 일회성 손익도 섞여 있어 이 값만으로 까닭을 가려낼 수 없습니다.${noOp ? " 이 회사는 영업이익을 SEC 자료에 내지 않아 순이익만 보입니다." : ""} `
    + `${anyStar ? "* 는 '연간 − 앞의 3개 분기'로 계산한 값이 든 기간입니다. " : ""}SEC 공시 값을 나눈 것이며 지난 일의 나눔일 뿐 좋다 · 나쁘다는 평가 · 전망 · 추천이 아닙니다.</p>`;
}
if (typeof module !== "undefined") Object.assign(module.exports, { finMixRow, finMixOf, finMixSection, FIN_MIX_EVEN });
// ── 2027-01-01 13:31 개발 작업: 재무 칸 "분기마다 매출 크기 — 계절 차이 보기" ──
// ① 회계연도 안 몫: 연간 매출(SEC)이 있고 그 해 4분기가 모두 있는 해만, 분기 매출 ÷ 연간 매출.
// ② 추세 뺀 계절 지수: 분기 매출 ÷ 앞뒤 2분기씩 중심 이동평균(2×4, 양 끝 분기는 절반 무게). 앞뒤 2분기가 이어져 있어야(끝 날짜 간격 80~100일) 셈한다.
// 몇 번째 분기인지는 그 분기 끝 날짜가 든 회계연도(연간 자료 start~end)의 시작부터 몇 달째인지로 정하고, 마지막 연간 자료 뒤 분기는 마지막 회계연도 끝에서 91.31일씩 세어 정한다.
const FIN_SEA_EVEN = 0.06;   // 계절 지수 가장 큰 − 가장 작은 값이 이보다 작으면 "분기마다 차이 작음"
const FIN_SEA_MEAN = 0.03;   // 네 분기 지수의 평균이 1 에서 이만큼 넘게 벗어나면 추세가 빨라지거나 꺾여 지수가 흔들렸을 수 있다는 안내
function finSeaPos(end, annual) {
  const A = (Array.isArray(annual) ? annual : []).filter(a => a && a.start && a.end).slice().sort((x, y) => Date.parse(x.end) - Date.parse(y.end));
  const e = Date.parse(end);
  if (!isFinite(e) || !A.length) return null;
  const a = A.find(r => e >= Date.parse(r.start) - 7 * FIN_DAY && e <= Date.parse(r.end) + 7 * FIN_DAY);
  if (a) {
    const p = Math.round((e - Date.parse(a.start)) / FIN_DAY / 91.31);
    return p >= 1 && p <= 4 ? { pos: p, fy: a.end, done: true } : null;
  }
  const last = A[A.length - 1], k = Math.round((e - Date.parse(last.end)) / FIN_DAY / 91.31);
  if (k < 1) return null;
  return { pos: ((k - 1) % 4) + 1, fy: null, done: false };
}
function finSeaOf(quarters, annual) {
  const Q = (Array.isArray(quarters) ? quarters : []).slice().sort((x, y) => Date.parse(x.end) - Date.parse(y.end));
  const A = Array.isArray(annual) ? annual : [];
  const r4 = v => Math.round(v * 1000) / 1000;
  const rows = Q.map(q => { const p = finSeaPos(q.end, A); return { end: q.end, rev: q.rev == null ? null : q.rev, pos: p ? p.pos : null, fy: p ? p.fy : null, derived: (q.derived || []).indexOf("rev") >= 0, cma: null, idx: null }; });
  const gap = (i, j) => { const d = (Date.parse(rows[j].end) - Date.parse(rows[i].end)) / FIN_DAY; return d >= 80 && d <= 100; };
  for (let i = 2; i + 2 < rows.length; i++) {
    let ok = true;
    for (let j = i - 2; j < i + 2; j++) if (!gap(j, j + 1)) ok = false;
    for (let j = i - 2; j <= i + 2; j++) if (!(rows[j].rev > 0)) ok = false;
    if (!ok) continue;
    const c = (0.5 * rows[i - 2].rev + rows[i - 1].rev + rows[i].rev + rows[i + 1].rev + 0.5 * rows[i + 2].rev) / 4;
    rows[i].cma = c; rows[i].idx = r4(rows[i].rev / c);
  }
  // 회계연도 안 몫
  const years = [];
  A.forEach(a => {
    if (!(a.rev > 0)) return;
    const inY = rows.filter(r => r.fy === a.end && r.pos != null);
    const by = [1, 2, 3, 4].map(p => inY.find(r => r.pos === p) || null);
    if (by.some(r => !r || r.rev == null)) return;
    const sh = by.map(r => Math.round(r.rev / a.rev * 1000) / 10);
    const sum = by.reduce((t, r) => t + r.rev, 0);
    years.push({ fy: a.end, start: a.start, rev: a.rev, q: by.map(r => ({ end: r.end, rev: r.rev, share: Math.round(r.rev / a.rev * 1000) / 10, derived: r.derived })), top: sh.indexOf(Math.max(...sh)) + 1, low: sh.indexOf(Math.min(...sh)) + 1, spread: Math.round((Math.max(...sh) - Math.min(...sh)) * 10) / 10, sumOk: Math.abs(sum / a.rev - 1) <= 0.005 });
  });
  // 계절 지수 — 위치별 (보통 한 번씩)
  const pos = [1, 2, 3, 4].map(p => { const L = rows.filter(r => r.pos === p && r.idx != null); return { pos: p, n: L.length, idx: L.length ? r4(L.reduce((t, r) => t + r.idx, 0) / L.length) : null, ends: L.map(r => r.end) }; });
  const got = pos.filter(p => p.idx != null);
  let verdict = null;
  if (got.length === 4) {
    const mx = got.reduce((a, b) => (b.idx > a.idx ? b : a)), mn = got.reduce((a, b) => (b.idx < a.idx ? b : a));
    const w = r4(mx.idx - mn.idx);
    const mean = r4(got.reduce((t, p) => t + p.idx, 0) / 4);
    verdict = { hi: mx.pos, lo: mn.pos, width: w, even: w < FIN_SEA_EVEN, mean, shaky: Math.abs(mean - 1) > FIN_SEA_MEAN };
  }
  return { rows, years, pos, verdict };
}
// 재무 칸 안 "분기마다 매출 크기 — 계절 차이 보기" 묶음(HTML 글자)
function finSeaSection(f) {
  const Q = f && Array.isArray(f.quarters) ? f.quarters : [], A = f && Array.isArray(f.annual) ? f.annual : [];
  if (Q.length < 4 || !A.length) return "";
  const head = `<h3 class="etfh finseah">분기마다 매출 크기 — 계절 차이 보기 <small>회계연도 안 몫 · 추세 뺀 계절 지수</small></h3>`;
  const o = finSeaOf(Q, A);
  if (!o.years.length && !o.pos.some(p => p.idx != null)) return head + `<p class="cosoon">분기 네 개가 모두 든 회계연도도, 앞뒤 2분기가 이어진 분기도 없어 셈하지 않았습니다.</p>`;
  const dec = finDec(Q), x3 = v => (v == null ? "–" : v.toFixed(3));
  const V = o.verdict;
  const idxLine = o.pos.map(p => `${p.pos}분기 <b>${x3(p.idx)}</b>`).join(" · ");
  const vText = !V ? "네 분기 모두의 지수가 나오지 않아 견주지 않았습니다."
    : V.even ? `가장 큰 분기와 작은 분기의 차이 ${V.width.toFixed(3)} — 분기마다 차이 작음(${FIN_SEA_EVEN} 미만)`
    : `${V.hi}분기가 가장 크고 ${V.lo}분기가 가장 작음(차이 ${V.width.toFixed(3)})`;
  const yr = o.years.length ? o.years[o.years.length - 1] : null;
  const yText = yr ? `<br>회계연도(${finWhen(yr.fy)} 끝) 안 몫: ${yr.q.map((q, i) => `${i + 1}분기 ${q.share.toFixed(1)}%`).join(" · ")} — 가장 큰 ${yr.top}분기 · 작은 ${yr.low}분기(차이 ${yr.spread.toFixed(1)}%p)` : "";
  const shaky = V && V.shaky ? `<br><small class="conone">네 지수의 평균이 ${V.mean.toFixed(3)}로 1 에서 ${FIN_SEA_MEAN} 넘게 벗어남 — 이 기간 매출 추세가 빨라지거나 꺾여 지수가 흔들렸을 수 있습니다(계절 차이로 읽기 어려움).</small>` : "";
  const sum = `<p class="cosoon fincs finsea">추세 뺀 계절 지수(1.000 = 그 무렵 보통 분기): ${idxLine}<br><small>${esc(vText)}</small>${shaky}${yText}</p>`;
  const yTbl = o.years.length ? `<p class="foot">회계연도 안 몫 — 그 해 매출 중 각 분기가 낸 몫</p><div class="tbl fintbl finsea"><table aria-label="회계연도 안 분기 매출 몫"><thead><tr><th>회계연도 끝</th><th>1분기</th><th>2분기</th><th>3분기</th><th>4분기</th></tr></thead><tbody class="num">`
    + o.years.slice().reverse().map(y => `<tr><td>${finWhen(y.fy)}${y.q.some(q => q.derived) ? "*" : ""}<small>매출 ${finAmt(y.rev, dec)}억$</small></td>${y.q.map((q, i) => `<td>${i + 1 === y.top ? "<b>" : ""}${q.share.toFixed(1)}%${i + 1 === y.top ? "</b>" : ""}<small>${finWhen(q.end)} · ${finAmt(q.rev, dec)}</small></td>`).join("")}</tr>`).join("")
    + `</tbody></table></div>` : `<p class="foot">분기 네 개가 모두 든 회계연도가 없어 '회계연도 안 몫'은 셈하지 않았습니다.</p>`;
  const iRows = o.rows.filter(r => r.idx != null);
  const iTbl = iRows.length ? `<p class="foot">계절 지수 — 분기 매출 ÷ 앞뒤 2분기씩 중심 이동평균</p><div class="tbl fintbl finsea"><table aria-label="분기 계절 지수"><thead><tr><th>끝난 달</th><th>몇 분기</th><th>매출(억$)</th><th>중심 평균</th><th>지수</th></tr></thead><tbody class="num">`
    + iRows.slice().reverse().map(r => `<tr><td>${finWhen(r.end)}${r.derived ? "*" : ""}</td><td>${r.pos == null ? "–" : r.pos + "분기"}</td><td>${finAmt(r.rev, dec)}</td><td>${finAmt(r.cma, dec)}</td><td><b>${x3(r.idx)}</b></td></tr>`).join("")
    + `</tbody></table></div>` : "";
  const anyStar = o.rows.some(r => r.derived && (r.idx != null || o.years.some(y => y.q.some(q => q.end === r.end))));
  const once = o.pos.every(p => p.n <= 1);
  return head + sum + yTbl + iTbl
    + `<p class="foot">'몇 분기'는 회사 회계연도(SEC 연간 자료의 시작 ~ 끝) 안에서 몇 번째 분기인지입니다(달력 분기와 다를 수 있음). 회계연도 안 몫은 빨리 크는 회사일수록 뒤 분기 몫이 커 보여 계절 차이와 성장이 섞입니다. `
    + `그래서 계절 지수는 그 분기 앞뒤 2분기씩(양 끝은 절반 무게) 다섯 분기의 평균으로 나눠 꾸준한 추세를 덜어 낸 값입니다. 예: 매출 100 · 100 · 120 · 100 · 100 이면 가운데 분기 지수는 120 ÷ 105 = 1.143. `
    + `${once ? "분기 자료가 8개뿐이라 분기마다 지수를 한 번씩만 잰 것이어서, 그 해의 일(신제품 · 일회성 매출)과 해마다 되풀이되는 계절 차이를 가려낼 수 없습니다. " : ""}추세가 갑자기 꺾이거나 빨라진 때는 이 지수도 흔들립니다. `
    + `${anyStar ? "* 는 '연간 − 앞의 3개 분기'로 계산한 분기가 든 줄입니다. " : ""}SEC 공시 매출을 나눈 것이며 지난 일의 정리일 뿐 전망 · 평가 · 추천이 아닙니다.</p>`;
}
if (typeof module !== "undefined") Object.assign(module.exports, { finSeaPos, finSeaOf, finSeaSection, FIN_SEA_EVEN, FIN_SEA_MEAN });
// ── 2027-01-01 13:50 개발 작업: 재무 칸 "가장 최근 기간은 지난 기간들 중 어디쯤" ──
// 분기(최근 8개) · 연간(최근 5개) 각각에서 가장 최근 기간의 매출 · 영업이익 · 순이익 · EPS · 영업이익률이 그 목록 안에서 몇 번째로 큰지(1 = 가장 큼),
// 가장 큰 · 작은 기간과 그 값, 가장 큰 값보다 몇 % 아래인지(두 값 모두 0 보다 클 때만)를 센다. 같은 값은 같은 순위(자기보다 큰 값 수 + 1).
// EPS 는 주식 수 기준이 다른 기간(eps_old — 분할 전 값 등)을 빼고 센다. 영업이익률 = 영업이익 ÷ 매출 × 100(매출 0 이하 · 값 없음 빼고, 소수 첫째 자리 반올림 뒤 견줌).
const FIN_RANK_KEYS = [["rev", "매출"], ["op", "영업이익"], ["ni", "순이익"], ["eps", "EPS"], ["om", "영업이익률"]];
function finRankOf(rows) {
  const R = (Array.isArray(rows) ? rows : []).slice().sort((x, y) => Date.parse(x.end) - Date.parse(y.end));
  if (!R.length) return null;
  const last = R[R.length - 1];
  const val = (r, k) => {
    if (k === "om") { const m = finMargin(r.op, r.rev); return m == null ? null : Math.round(m * 10) / 10; }
    if (k === "eps" && r.eps_old) return null;
    return r[k] == null || !isFinite(r[k]) ? null : r[k];
  };
  const out = FIN_RANK_KEYS.map(([k, name]) => {
    const L = R.map(r => ({ end: r.end, v: val(r, k), derived: k !== "om" && (r.derived || []).indexOf(k) >= 0 })).filter(x => x.v != null);
    const me = L.find(x => x.end === last.end) || null;
    if (!me || L.length < 2) return { key: k, name, n: L.length, v: me ? me.v : null, rank: null, why: !me ? "가장 최근 기간 값 없음" : "견줄 기간 모자람" };
    const hi = L.reduce((a, b) => (b.v > a.v ? b : a)), lo = L.reduce((a, b) => (b.v < a.v ? b : a));
    const rank = 1 + L.filter(x => x.v > me.v).length;
    const off = me.v > 0 && hi.v > 0 && k !== "om" ? Math.round((me.v / hi.v - 1) * 1000) / 10 : null;
    const offP = k === "om" ? Math.round((me.v - hi.v) * 10) / 10 : null;
    return { key: k, name, n: L.length, v: me.v, derived: me.derived, rank, top: rank === 1, bottom: rank !== 1 && !L.some(x => x.v < me.v), hi: { end: hi.end, v: hi.v }, lo: { end: lo.end, v: lo.v }, off, offP, why: "" };
  });
  return { end: last.end, n: R.length, first: R[0].end, items: out };
}
// 재무 칸 안 "가장 최근 기간은 지난 기간들 중 어디쯤" 묶음(HTML 글자)
function finRankSection(f) {
  const Q = f && Array.isArray(f.quarters) ? f.quarters : [], A = f && Array.isArray(f.annual) ? f.annual : [];
  if (Q.length < 2 && A.length < 2) return "";
  const head = `<h3 class="etfh finrankh">가장 최근 기간은 지난 기간들 중 어디쯤 <small>몇 번째로 큰가 · 가장 큰 · 작은 기간</small></h3>`;
  const oq = Q.length >= 2 ? finRankOf(Q) : null, oa = A.length >= 2 ? finRankOf(A) : null;
  const dec = finDec(Q.concat(A));
  const show = (k, v) => (v == null ? "–" : k === "eps" ? finEps(v) : k === "om" ? finMpc(v) : finAmt(v, dec) + "억$");
  const line = o => {
    const top = o.items.filter(x => x.top).map(x => x.name + (x.v < 0 ? "(적자 가장 작음)" : "")), bot = o.items.filter(x => x.bottom).map(x => x.name + (x.v < 0 ? "(적자 가장 큼)" : ""));
    return (top.length ? `가장 큼: <b>${top.join(" · ")}</b>` : "가장 큰 항목 없음") + (bot.length ? ` · 가장 작음: <b>${bot.join(" · ")}</b>` : "");
  };
  const sumP = (o, label) => `${label}(${finWhen(o.end)} 끝, ${o.n}개 중): ${line(o)}`;
  const parts = [oq ? sumP(oq, "분기") : "", oa ? sumP(oa, "연간") : ""].filter(Boolean);
  const sum = `<p class="cosoon fincs finrank">${parts.join("<br>")}</p>`;
  const tbl = (o, label) => `<p class="foot">${label} — 가장 최근 ${label === "분기" ? "분기" : "회계연도"}(${finWhen(o.end)} 끝)를 ${finWhen(o.first)} ~ ${finWhen(o.end)} ${o.n}개 기간과 견줌</p><div class="tbl fintbl finrank"><table aria-label="${label} 가장 최근 기간 순위"><thead><tr><th>항목</th><th>최근 값</th><th>순위</th><th>가장 큰 기간</th><th>가장 작은 기간</th></tr></thead><tbody class="num">`
    + o.items.map(x => x.rank == null
      ? `<tr><td>${x.name}</td><td>${show(x.key, x.v)}</td><td colspan="3"><span class="conone">${esc(x.why)}</span></td></tr>`
      : `<tr><td>${x.name}</td><td>${show(x.key, x.v)}${x.derived ? "*" : ""}</td><td>${x.top ? "<b>" : ""}${x.rank} / ${x.n}${x.top ? "</b>" : ""}<small>${x.top ? (x.v < 0 ? "가장 큼(적자 가장 작음)" : "가장 큼") : x.bottom ? (x.v < 0 ? "가장 작음(적자 가장 큼)" : "가장 작음") : x.off != null ? "가장 큰 값보다 " + finPct(x.off) : x.offP != null ? "가장 큰 값보다 " + finMpp(x.offP) : ""}</small></td><td>${finWhen(x.hi.end)}<small>${show(x.key, x.hi.v)}</small></td><td>${finWhen(x.lo.end)}<small>${show(x.key, x.lo.v)}</small></td></tr>`).join("")
    + `</tbody></table></div>`;
  const anyStar = [oq, oa].some(o => o && o.items.some(x => x.derived && x.rank != null));
  const anyOld = Q.concat(A).some(r => r.eps_old);
  return head + sum + (oq ? tbl(oq, "분기") : "") + (oa ? tbl(oa, "연간") : "")
    + `<p class="foot">순위는 표에 있는 기간(분기 최근 ${FIN_Q}개 · 연간 최근 ${FIN_A}개) 안에서 가장 최근 값보다 큰 값이 몇 개인지 + 1 입니다(1 = 그 기간들 중 가장 큼, 같은 값은 같은 순위). 분기 값은 계절에 따라 달라지는 회사가 있어(위 '계절 차이 보기') 순위가 낮아도 1년 전 같은 분기보다는 클 수 있습니다. `
    + `'가장 큰 값보다 −x%'는 가장 최근 값 ÷ 가장 큰 값 − 1 이며 두 값이 모두 0 보다 클 때만 셉니다. 영업이익률은 %p 차이로 적습니다. 적자(0 보다 작은 값)도 크기 순서대로 세어, 모두 적자인 때 '가장 큼'은 적자가 가장 작은 기간입니다. `
    + `${anyOld ? "EPS 는 주식 수 기준이 다른 기간(분할 전 값 등, 위 표 '기준 다름')을 빼고 셌습니다. " : ""}${anyStar ? "* 는 '연간 − 앞의 3개 분기'로 계산한 값입니다. " : ""}8개 · 5개 안의 순위일 뿐 그 전 기간은 보지 않았습니다. SEC 공시 값을 견준 것이며 지난 일의 정리일 뿐 전망 · 평가 · 추천이 아닙니다.</p>`;
}
if (typeof module !== "undefined") Object.assign(module.exports, { finRankOf, finRankSection, FIN_RANK_KEYS });
// ── EPS 변화를 순이익 · 주식 수로 나눠 보기 (2027-01-01 14:10 개발 작업, 로드맵 P 보강) ──
// (1 + EPS 변화) = (1 + 순이익 변화) ÷ (1 + 주식 수 변화). 주식 수 = 순이익 ÷ 희석 EPS 로 되짚은 어림값(finSharesOf 와 같은 생각).
// 주식 수가 줄면(자사주 매입) EPS 가 순이익보다 더 늘고, 늘면(주식 보상 · 발행) 덜 는다. '주식 수 몫' = (1 + EPS 변화) ÷ (1 + 순이익 변화) − 1.
// 두 기간 모두 순이익 > 0 · EPS > 0 이고 EPS 기준이 같을 때(eps_old 아님)만. EPS 가 센트로 반올림돼 있어 주식 수 변화가
// 반올림 폭(0.005 ÷ EPS 두 기간 합) 안이면 "반올림 폭 안 — 구분 어려움". 짝 = 끝 날짜 365일 전 ±20일(finYoy 와 같은 규칙).
const FIN_EPD_HALF = 0.005;
function finEpdRow(a, b) {
  const r1 = v => Math.round(v * 10) / 10, d = [].concat(a.derived || [], b.derived || []);
  const x = { end: a.end, from: b.end, g: null, gNi: null, gSh: null, fx: null, tol: null, dir: "", why: "", derived: d.indexOf("eps") >= 0 || d.indexOf("ni") >= 0 };
  if (a.eps == null || b.eps == null || a.ni == null || b.ni == null) { x.why = "값 빠짐"; return x; }
  if (a.eps_old || b.eps_old) { x.why = "EPS 기준 다름"; return x; }
  if (!(a.ni > 0) || !(b.ni > 0) || !(a.eps > 0) || !(b.eps > 0)) { x.why = "적자 낀 기간"; return x; }
  const g = a.eps / b.eps - 1, gn = a.ni / b.ni - 1, gs = (a.ni / a.eps) / (b.ni / b.eps) - 1, fx = (1 + g) / (1 + gn) - 1;
  const tol = FIN_EPD_HALF / a.eps + FIN_EPD_HALF / b.eps;
  x.g = r1(g * 100); x.gNi = r1(gn * 100); x.gSh = r1(gs * 100); x.fx = r1(fx * 100); x.tol = Math.round(tol * 1000) / 10;
  x.dir = Math.abs(gs) <= tol ? "flat" : gs < 0 ? "down" : "up";
  return x;
}
function finEpdOf(quarters, annual) {
  const Q = Array.isArray(quarters) ? quarters : [], A = Array.isArray(annual) ? annual : [];
  const pairs = L => {
    const out = [];
    L.forEach(a => {
      const t = Date.parse(a.end) - 365 * FIN_DAY, b = L.find(r => r !== a && Math.abs(Date.parse(r.end) - t) <= 20 * FIN_DAY);
      if (b) out.push(finEpdRow(a, b));
    });
    return out;
  };
  let ttm = null;
  if (Q.length >= 8) {
    const P = Q.slice(0, Q.length - 4), e0 = finTtm(Q, "eps"), e1 = finTtm(P, "eps"), n0 = finTtm(Q, "ni"), n1 = finTtm(P, "ni");
    if (e0 && e1 && n0 && n1 && Math.abs((Date.parse(e0.end) - Date.parse(e1.end)) / FIN_DAY - 365) <= 20) {
      const mk = (E, N) => ({ end: E.end, eps: E.val, ni: N.val, derived: [].concat(E.derived ? ["eps"] : [], N.derived ? ["ni"] : []) });
      ttm = finEpdRow(mk(e0, n0), mk(e1, n1));
      // 4분기 EPS 합의 반올림 폭은 분기 4개분
      if (ttm.g != null) { const tol = 4 * (FIN_EPD_HALF / e0.val + FIN_EPD_HALF / e1.val); ttm.tol = Math.round(tol * 1000) / 10; ttm.dir = Math.abs(ttm.gSh / 100) <= tol ? "flat" : ttm.gSh < 0 ? "down" : "up"; }
    } else if (Q.some(r => r.eps_old)) ttm = { why: "EPS 기준 다름" };
  }
  const q = pairs(Q), an = pairs(A), ok = q.filter(x => x.g != null);
  return { q, a: an, ttm, cnt: { n: ok.length, down: ok.filter(x => x.dir === "down").length, up: ok.filter(x => x.dir === "up").length, flat: ok.filter(x => x.dir === "flat").length } };
}
const FIN_EPD_DIR = { down: "주식 수 줄어 EPS 를 더 올림", up: "주식 수 늘어 EPS 를 덜 올림", flat: "주식 수 변화가 반올림 폭 안 — 구분 어려움" };
// 재무 칸 안 "EPS 변화를 순이익 · 주식 수로 나눠 보기" 묶음(HTML 글자)
function finEpdSection(f) {
  const Q = f && Array.isArray(f.quarters) ? f.quarters : [], A = f && Array.isArray(f.annual) ? f.annual : [];
  if (Q.length < 5 && A.length < 2) return "";
  const head = `<h3 class="etfh finepdh">EPS 변화를 순이익 · 주식 수로 나눠 보기 <small>1년 전 대비 · EPS 변화 = 순이익 변화 ÷ 주식 수 변화</small></h3>`;
  const o = finEpdOf(Q, A);
  if (!o.q.length && !o.a.length && !(o.ttm && o.ttm.g != null)) return head + `<p class="cosoon">1년 전 같은 기간과 짝지을 수 있고 순이익 · EPS 가 모두 0 보다 큰 분기 · 연도가 없어 셈하지 않았습니다(적자 · EPS 빠짐 · 분할 전 기준 EPS 는 나눌 수 없음).</p>`;
  const tone = v => (v == null ? "" : v < 0 ? "down" : v > 0 ? "up" : "");
  const pc = v => `<b class="${tone(v)}">${finPct(v)}</b>`;
  const T = o.ttm;
  const top = T && T.g != null
    ? `최근 4분기 합(${finWhen(T.end)} 끝) vs 1년 전 4분기 합(${finWhen(T.from)} 끝)${T.derived ? "*" : ""}<br>EPS ${pc(T.g)} = 순이익 ${pc(T.gNi)} ÷ 주식 수 ${pc(T.gSh)} · 주식 수 몫 ${pc(T.fx)}<br><b>${esc(FIN_EPD_DIR[T.dir])}</b> <small>(반올림 폭 ±${T.tol.toFixed(1)}%)</small>`
    : T && T.why ? `최근 4분기 합: <span class="conone">${esc(T.why)}</span> — 합으로는 나누지 않았습니다.`
    : `최근 4분기 합과 그 1년 전 4분기 합이 모두 이어지지 않아(분기 8개 필요) 합으로는 셈하지 않았습니다.`;
  const c = o.cnt;
  const sum = `<p class="cosoon fincs finepd">${top}${c.n ? `<br><small>분기 견줌 ${c.n}번: 주식 수 줄어듦 ${c.down}번 · 늘어남 ${c.up}번 · 구분 어려움 ${c.flat}번</small>` : ""}</p>`;
  const rowHtml = x => `<tr><td>${finWhen(x.end)}${x.derived ? "*" : ""}<small>← ${finWhen(x.from)}</small></td>`
    + (x.g != null
      ? `<td class="${tone(x.g)}">${finPct(x.g)}</td><td class="${tone(x.gNi)}">${finPct(x.gNi)}</td><td><span class="${tone(x.gSh)}">${finPct(x.gSh)}</span><small>${x.dir === "flat" ? "구분 어려움" : "±" + x.tol.toFixed(1) + "% 폭"}</small></td><td class="${tone(x.fx)}">${finPct(x.fx)}</td>`
      : `<td colspan="4"><span class="conone">${esc(x.why)}</span></td>`) + `</tr>`;
  const tbl = (L, label) => L.length ? `<div class="tbl fintbl finepd"><table aria-label="${label}"><thead><tr><th>끝난 달</th><th>EPS</th><th>순이익</th><th>주식 수</th><th>주식 수 몫</th></tr></thead><tbody class="num">${L.slice().reverse().map(rowHtml).join("")}</tbody></table></div>` : "";
  const anyStar = o.q.concat(o.a).some(x => x.derived) || (T && T.derived);
  return head + sum
    + (o.q.length ? `<p class="foot">분기 — 1년 전 같은 분기와 견줌</p>` + tbl(o.q, "분기 EPS 변화 나눔") : "")
    + (o.a.length ? `<p class="foot">연간 — 앞 회계연도와 견줌</p>` + tbl(o.a, "연간 EPS 변화 나눔") : "")
    + `<p class="foot">EPS(희석 주당순이익) = 순이익 ÷ 주식 수라서 (1 + EPS 변화) = (1 + 순이익 변화) ÷ (1 + 주식 수 변화)입니다. 예: 순이익 +10%, 주식 수 −5%(자사주 매입 등)이면 EPS 는 1.10 ÷ 0.95 = 1.158배, +15.8%이고 '주식 수 몫'은 +5.3%입니다. `
    + `주식 수는 회사가 낸 주식 수 표가 아니라 순이익 ÷ 희석 EPS 로 되짚은 어림값이라, EPS 가 센트로 반올림된 만큼(표의 '±% 폭') 어긋날 수 있고 그 폭 안의 변화는 '구분 어려움'으로 둡니다. 4분기 합은 분기 EPS 를 더한 값이라 폭을 4배로 잡았습니다. `
    + `두 기간 모두 순이익 · EPS 가 0 보다 커야 나눌 수 있어 적자가 낀 기간은 '적자 낀 기간', 분할 전 기준 EPS 가 낀 기간은 'EPS 기준 다름'으로 둡니다. '←' 뒤는 견준 1년 전 기간이 끝난 해·달입니다. `
    + `${anyStar ? "* 는 '연간 − 앞의 3개 분기'로 계산한 값이 든 기간입니다. " : ""}SEC 공시 값을 나눈 것이며 지난 일의 나눔일 뿐 좋다 · 나쁘다는 평가 · 전망 · 추천이 아닙니다.</p>`;
}
if (typeof module !== "undefined") Object.assign(module.exports, { finEpdRow, finEpdOf, finEpdSection, FIN_EPD_HALF, FIN_EPD_DIR });

// ── 재무 한눈 요약 (2027-01-01 14:31 개발 작업, 후보 5 · 9 · 로드맵 P 보강) ──
// 재무 칸 아래 작은 칸(h3)이 17개로 늘어 휴대폰에서는 모두 접혀 있다(cosub.js). 그 가운데 자주 보는 다섯 칸(15:11 부터 이익 수익률 · 배당 성향 두 칸 더해 일곱 칸)의 맨 위 숫자를 큰 칸(h2) 바로 아래 한 상자에 모아 늘 보이게 하고,
// 줄마다 "자세히" 단추로 그 작은 칸을 펼쳐 그 자리로 간다. 새 셈은 없다 — finTtm · finMargin · finEpdOf · finRankOf · finPerOf 를 그대로 불러 작은 칸과 같은 값이 나온다.
// 상자는 h3 가 아니라 div 라 cosub.js 가 접지 않는다. 평가 · 전망 · 추천 아님.
const FIN_SUM_GO = { grow: "이익 변화를 매출 · 이익률로 나눠 보기", mar: "기간별 이익률", eps: "EPS 변화를 순이익 · 주식 수로 나눠 보기", rank: "가장 최근 기간은 지난 기간들 중 어디쯤", per: "주가와 최근 4분기 이익 견준 배수",
  ey: "이익 수익률과 미국 10년 국채 금리", pay: "최근 1년 배당이 이익에서 차지한 몫" };   // 2027-01-01 15:11 ey · pay 두 줄 더함(finEyOf · finPayOf 그대로)
// 최근 4분기 합 vs 1년 전 4분기 합 한 항목 → {a, b, g(% 소수 첫째 | null), turn("흑자 전환" | "적자 전환" | "적자 이어짐" | ""), derived}. 두 합이 없거나 끝 날 차이가 365±20일 밖이면 null
function finSumYoy(quarters, key) {
  const Q = Array.isArray(quarters) ? quarters : []; if (Q.length < 8) return null;
  const t0 = finTtm(Q, key), t1 = finTtm(Q.slice(0, Q.length - 4), key);
  if (!t0 || !t1 || Math.abs((Date.parse(t0.end) - Date.parse(t1.end)) / FIN_DAY - 365) > 20) return null;
  const a = t0.val, b = t1.val, x = { a, b, end: t0.end, from: t1.end, g: null, turn: "", derived: !!(t0.derived || t1.derived) };
  if (b > 0 && a > 0) x.g = Math.round((a / b - 1) * 1000) / 10;
  else if (b > 0) x.turn = "적자 전환"; else if (a > 0) x.turn = "흑자 전환"; else x.turn = "적자 이어짐";
  return x;
}
// 요약 줄 자료. rows = 저장 일봉(없으면 PER 줄 빠짐), splits = index.json 의 그 종목 splits
// macro = data/macro.json(없으면 ey 줄 빠짐 — 아래 작은 칸이 불러오면 다시 그려짐), divs = data/dividends.json(없으면 pay 줄 빠짐). 둘을 안 주면 CO_MACRO · CO_DIVS 에서 읽음
function finSumOf(f, rows, splits, macro, divs) {
  const Q = f && Array.isArray(f.quarters) ? f.quarters : [], A = f && Array.isArray(f.annual) ? f.annual : [], r1 = v => Math.round(v * 10) / 10;
  if (!Q.length) return null;
  const out = { end: Q[Q.length - 1].end, lines: [] };
  // ① 매출 · 영업이익 · 순이익 (4분기 합, 1년 전 대비)
  const g = { rev: finSumYoy(Q, "rev"), op: finSumYoy(Q, "op"), ni: finSumYoy(Q, "ni") };
  if (g.rev) out.lines.push({ id: "grow", end: g.rev.end, from: g.rev.from, items: [["매출", g.rev], ["영업이익", g.op], ["순이익", g.ni]], derived: [g.rev, g.op, g.ni].some(x => x && x.derived) });
  else out.lines.push({ id: "grow", why: "최근 4분기 합과 그 1년 전 4분기 합이 모두 이어지지 않음(분기 8개 필요)" });
  // ② 이익률 (4분기 합 기준 1년 전 → 지금, %p)
  if (g.rev) {
    const m = (x, y) => { const v = finMargin(x, y); return v == null ? null : r1(v); };
    const it = [["영업이익률", g.op], ["순이익률", g.ni]].map(([n, x]) => { const m0 = x ? m(x.b, g.rev.b) : null, m1 = x ? m(x.a, g.rev.a) : null; return [n, m0, m1, m0 != null && m1 != null ? r1(m1 - m0) : null]; }).filter(x => x[1] != null && x[2] != null);
    out.lines.push(it.length ? { id: "mar", items: it } : { id: "mar", why: "영업이익 · 순이익 값이 없음" });
  }
  // ③ EPS 와 주식 수
  const e = finEpdOf(Q, A).ttm;
  if (e && e.g != null) out.lines.push({ id: "eps", g: e.g, gNi: e.gNi, gSh: e.gSh, dir: e.dir, tol: e.tol, derived: e.derived });
  else out.lines.push({ id: "eps", why: e && e.why ? e.why : "4분기 EPS 합을 1년 전과 견줄 수 없음" });
  // ④ 최근 분기 자리 (분기 N개 중 몇 번째로 큰가)
  const k = finRankOf(Q);
  if (k) { const pick = k.items.filter(x => (x.key === "rev" || x.key === "op" || x.key === "ni") && x.rank != null); out.lines.push(pick.length ? { id: "rank", end: k.end, items: pick.map(x => [x.name, x.rank, x.n, x.v < 0]) } : { id: "rank", why: "가장 최근 분기 값이 없음" }); }
  // ⑤ PER (지금 · 분기 끝 가운데)
  const R = Array.isArray(rows) ? rows.filter(r => r && !r.live && r.c > 0 && r.d) : [];
  if (R.length && Q.length >= 4) {
    const p = finPerOf(Q, R, splits);
    if (p && p.split) out.lines.push({ id: "per", why: "마지막 공시 분기 뒤 주식 분할이 있어 배수를 내지 않음" });
    else if (p && p.now.per != null) out.lines.push({ id: "per", per: p.now.per, day: p.now.day, med: p.med, lo: p.lo, hi: p.hi, n: p.n });
    else if (p) out.lines.push({ id: "per", why: p.now.why || "셈할 수 없음" });
  }
  // ⑥ 이익 수익률 vs 10년 국채 (2027-01-01 15:11 — finEyOf 의 마지막 날 · 가운데 그대로)
  const M = macro !== undefined ? macro : (typeof CO_MACRO !== "undefined" && CO_MACRO.state === "ok" ? CO_MACRO.d : null);
  if (M && Array.isArray(M.y10) && R.length && Q.length >= 4) {
    const y = finEyOf(Q, R, splits, M.y10);
    if (y && y.n) out.lines.push({ id: "ey", d: y.last.d, ey: y.last.ey, y: y.last.y, gap: y.last.gap, med: y.med, n: y.n, above: y.above });
    else if (y) out.lines.push({ id: "ey", why: (y.lastPt && y.lastPt.why) || "같은 날짜의 종가 없음" });
  }
  // ⑦ 배당 성향 (2027-01-01 15:11 — finPayOf 의 "지금" 또는 마지막 분기 끝 그대로)
  const D = divs !== undefined ? divs : (typeof CO_DIVS !== "undefined" && CO_DIVS.state === "ok" ? CO_DIVS.d : null);
  if (D && D.symbols && f.sym && Q.length >= 4) {
    const rec = D.symbols[f.sym];
    if (!rec) { if (Array.isArray(D.checked_none) && D.checked_none.indexOf(f.sym) >= 0) out.lines.push({ id: "pay", none: true }); }
    else {
      const o = finPayOf(Q, rec.history, splits, R.length ? R[R.length - 1].d : null), N = o && o.now, L = o && o.pts.length ? o.pts[o.pts.length - 1] : null;
      const x = N && N.pay != null ? N : L && L.pay != null ? L : null;
      if (x) out.lines.push({ id: "pay", pay: x.pay, div: x.div, cnt: x.cnt, eps: x.eps, end: x.end, now: x === N, med: o.med, n: o.n, derived: x.derived });
      else if (o) out.lines.push({ id: "pay", why: (N && N.why) || (L && L.why) || "셈할 수 없음" });
    }
  }
  return out;
}
// 재무 칸 큰 칸 바로 아래 "한눈 요약" 상자(HTML 글자)
function finSumSection(f, rows, splits) {
  const o = finSumOf(f, rows, splits); if (!o || !o.lines.length) return "";
  const tone = v => (v == null ? "" : v < 0 ? "down" : v > 0 ? "up" : "");
  const fm = v => (v < 0 ? "\u2212" : "") + Math.abs(v).toFixed(1) + "%";
  const pc = v => `<b class="${tone(v)}">${finPct(v)}</b>`, pp = v => `<b class="${tone(v)}">${v == null ? "–" : (v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(1)}%p</b>`;
  const txt = L => {
    if (L.why) return `<span class="conone">${esc(L.why)}</span>`;
    if (L.id === "grow") return L.items.map(([n, x]) => `${n} ${!x ? "–" : x.g != null ? pc(x.g) : `<b class="${x.turn === "흑자 전환" ? "up" : "down"}">${esc(x.turn)}</b>`}`).join(" · ") + `<small>최근 4분기 합(${finWhen(L.end)} 끝) vs 1년 전 4분기 합${L.derived ? " · * 든 분기 있음" : ""}</small>`;
    if (L.id === "mar") return L.items.map(([n, m0, m1, d]) => `${n} ${fm(m0)} → <b>${fm(m1)}</b> (${pp(d)})`).join("<br>") + `<small>4분기 합 기준 · 1년 전 → 지금</small>`;
    if (L.id === "eps") return `EPS ${pc(L.g)} = 순이익 ${pc(L.gNi)} ÷ 주식 수 ${pc(L.gSh)}<small>${esc(FIN_EPD_DIR[L.dir] || "")} · 반올림 폭 ±${L.tol.toFixed(1)}%</small>`;
    if (L.id === "rank") return L.items.map(([n, r, c, neg]) => `${n} ${c}개 분기 중 <b>${r}번째</b>${neg ? "(적자 — 1 이면 적자 가장 작음)" : ""}`).join(" · ") + `<small>${finWhen(L.end)} 끝 분기 · 1 = 가장 큼</small>`;
    if (L.id === "per") return `지금 <b>${L.per.toFixed(1)}배</b>${L.med != null ? ` · 분기 끝 ${L.n}번 가운데 ${L.med.toFixed(1)}배(${L.lo.toFixed(1)} ~ ${L.hi.toFixed(1)}배)` : ""}<small>${esc(L.day || "")} 확정 종가 ÷ 최근 4분기 EPS 합</small>`;
    if (L.id === "ey") { const g2 = v => `<b class="${tone(v)}">${v == null ? "–" : (v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(2)}%p</b>`; return `${L.ey.toFixed(2)}% vs 10년 국채 ${L.y.toFixed(2)}% → 차이 ${g2(L.gap)}<small>${esc(L.d)} · 거래일 ${L.n}일 차이 가운데 ${L.med == null ? "–" : (L.med < 0 ? "\u2212" : "+") + Math.abs(L.med).toFixed(2) + "%p"} · 금리보다 높은 날 ${L.above}일</small>`; }
    if (L.id === "pay") return L.none ? `배당 없음(0%)<small>배당 기록을 찾아봤지만 회사가 발표한 배당이 없음</small>`
      : `<b>${L.pay.toFixed(1)}%</b> = 1년 배당 $${L.div < 1 ? L.div.toFixed(4).replace(/0+$/, "").replace(/\.$/, ".0") : L.div.toFixed(2)}(${L.cnt}번) ÷ EPS 합 ${finEps(L.eps)}${L.derived ? "*" : ""}<small>${L.now ? esc(L.end) + "까지 1년" : finWhen(L.end) + " 분기 끝까지 1년"}${L.med != null ? ` · 분기 끝 ${L.n}번 가운데 ${L.med.toFixed(1)}%` : ""}</small>`;
    return "";
  };
  const name = { grow: "1년 전보다", mar: "이익률", eps: "EPS · 주식 수", rank: "최근 분기 자리", per: "PER", ey: "이익 수익률", pay: "배당 성향" };
  const li = o.lines.map(L => `<li><span class="finsumk">${name[L.id]}</span><span class="finsumv">${txt(L)}</span><button type="button" class="finsumgo" data-finsum="${L.id}" aria-label="${esc(FIN_SUM_GO[L.id])} 칸 펼쳐 보기">자세히</button></li>`).join("");
  return `<div class="finsum" role="group" aria-label="재무 한눈 요약"><p class="finsumh"><b>한눈 요약</b> <small>아래 작은 칸 맨 위 숫자 모음 · "자세히"를 누르면 그 칸이 펼쳐짐</small></p><ul>${li}</ul>`
    + `<p class="foot">위 표 · 아래 작은 칸과 같은 SEC 공시 값(이익 수익률은 금리 자료, 배당 성향은 배당 자료도)으로 같은 셈을 한 것입니다(새 셈 없음). 적자가 낀 기간은 증가율 대신 '흑자 · 적자 전환'으로 적습니다. 지난 숫자를 모은 것이며 좋다 · 나쁘다는 평가 · 전망 · 추천이 아닙니다.</p></div>`;
}
// "자세히" → 그 작은 칸 제목(h3)을 찾아 접혀 있으면 펼치고(cosub.js 머리글 누름과 같음) 바로가기 줄(cojump.js) 높이만큼 띄워 그 자리로 간다
function finSumGo(id) {
  const want = FIN_SUM_GO[id], box = typeof document !== "undefined" ? document.getElementById("xCoView") : null; if (!want || !box) return;
  const own = h => { let t = ""; h.childNodes.forEach(n => { if (n.nodeType === 3 || (n.nodeType === 1 && !/^(SMALL|BUTTON|A)$/.test(n.tagName))) t += n.textContent; }); return t.replace(/\s+/g, " ").trim(); };
  const h = Array.from(box.querySelectorAll("h3")).find(x => own(x) === want); if (!h) return;
  if (h.getAttribute("aria-expanded") === "false") h.click();
  const bar = document.getElementById("coJump"), off = bar && !bar.hidden ? bar.offsetHeight : 0;
  const y = Math.max(0, Math.round(scrollY + h.getBoundingClientRect().top - off - 6));
  try { scrollTo({ top: y, behavior: "smooth" }); } catch (e) { scrollTo(0, y); }
  try { h.focus({ preventScroll: true }); } catch (e) { /* 자리만 옮김 */ }
}
if (typeof module !== "undefined") Object.assign(module.exports, { FIN_SUM_GO, finSumYoy, finSumOf, finSumSection, finSumGo });


// 회사 소개 자료가 있는 종목(기본 자료 파일의 profiles 목록)만 그 종목 파일을 한 번 읽는다
async function loadProfile(sym) {
  const has = CO.basicState === "ok" && Array.isArray(CO.basic.profiles) && CO.basic.profiles.includes(sym);
  if (!has || CO.prof[sym]) return;
  CO.prof[sym] = "loading";
  try {
    const res = await fetch("data/company/" + encodeURIComponent(sym) + ".json"); if (!res.ok) throw new Error("no file");
    const d = await res.json(); if (!d || d.sym !== sym) throw new Error("bad file");
    CO.prof[sym] = d;
  } catch (e) { CO.prof[sym] = "failed"; }
  if (typeof currentTab !== "undefined" && currentTab === "explore" && X.mode === "company" && CO.sym === sym) paintCompany();
}

// 재무 자료가 있는 종목(기본 자료 파일의 fin 목록)만 그 종목 파일(data/company/<티커>_fin.json)을 한 번 읽는다
async function loadFin(sym) {
  const has = CO.basicState === "ok" && Array.isArray(CO.basic.fin) && CO.basic.fin.includes(sym);
  if (!has || CO.fin[sym]) return;
  CO.fin[sym] = "loading";
  try {
    const res = await fetch("data/company/" + encodeURIComponent(sym) + "_fin.json"); if (!res.ok) throw new Error("no file");
    const d = await res.json(); if (!d || d.sym !== sym || !Array.isArray(d.quarters) || !Array.isArray(d.annual)) throw new Error("bad file");
    CO.fin[sym] = d;
  } catch (e) { CO.fin[sym] = "failed"; }
  if (typeof currentTab !== "undefined" && currentTab === "explore" && X.mode === "company" && CO.sym === sym) paintCompany();
}
// 기업 정보 화면의 "재무" 칸(HTML 글자). 숫자는 파일의 값을 형식만 바꿔 적는다
function finSection(s, isEtf) {
  const head = sub => `<h2 class="dsh">재무${sub ? " <small>" + sub + "</small>" : ""}</h2>`;
  if (isEtf) return "";
  const f = CO.fin[s], has = CO.basicState === "ok" && Array.isArray(CO.basic.fin) && CO.basic.fin.includes(s);
  if (f === "loading" || (has && !f)) return head("") + `<p class="cosoon">재무 자료를 불러오는 중…</p>`;
  if (f === "failed") return head("") + `<p class="cosoon">재무 자료 파일을 읽지 못했습니다. 페이지를 다시 열어 주세요.</p>`;
  if (!f) return CO.basicState !== "ok" ? "" : head("") + `<p class="cosoon">이 종목의 재무 자료(매출·이익)는 아직 수집 전입니다. 지금은 ${(CO.basic.fin || []).length}개 종목(${esc((CO.basic.fin || []).join(" · "))})만 있습니다.</p>`;
  const q = f.quarters, mode = CO.finMode === "a" ? "a" : "q", rows = mode === "a" ? f.annual : q, dec = finDec(rows);
  if (!q.length && !f.annual.length) return head("") + `<p class="cosoon">SEC 공시에서 매출·이익 값을 찾지 못했습니다.</p>`;
  const cell = (k, v, tone = "") => `<div><dt>${k}</dt><dd class="num ${tone}">${v}</dd></div>`, tone = v => (v == null ? "" : v < 0 ? "down" : v > 0 ? "up" : "");
  const tRev = finTtm(q, "rev"), tOp = finTtm(q, "op"), tNi = finTtm(q, "ni"), tEps = finTtm(q, "eps"), li = q.length - 1, tdec = finDec([{ rev: tRev && tRev.val, op: tOp && tOp.val, ni: tNi && tNi.val }]);
  const amt = t => (t ? finAmt(t.val, tdec) + "억" + (t.derived ? "*" : "") : "–"), yRev = li >= 0 ? finYoy(q, li, "rev") : null, yEps = li >= 0 ? finYoy(q, li, "eps") : null;
  const mOp = finMargin(tOp && tOp.val, tRev && tRev.val), mNi = finMargin(tNi && tNi.val, tRev && tRev.val);
  const stats = `<dl class="stats finstats">${cell("최근 4분기 매출", amt(tRev))}${cell("최근 4분기 영업이익", amt(tOp), tone(tOp && tOp.val))}${cell("최근 4분기 순이익", amt(tNi), tone(tNi && tNi.val))}${cell("최근 4분기 EPS", tEps ? finEps(tEps.val) + (tEps.derived ? "*" : "") : "–", tone(tEps && tEps.val))}
    ${cell("영업이익률", mOp == null ? "–" : mOp.toFixed(1) + "%")}${cell("순이익률", mNi == null ? "–" : mNi.toFixed(1) + "%")}${cell("분기 매출 1년 전 대비", finPct(yRev), tone(yRev))}${cell("분기 EPS 1년 전 대비", finPct(yEps), tone(yEps))}</dl>`;
  const seg = `<div class="seg" role="group" aria-label="재무 기간"><button type="button" data-cofin="q" aria-pressed="${mode === "q"}">분기 ${q.length}개</button><button type="button" data-cofin="a" aria-pressed="${mode === "a"}">연간 ${f.annual.length}개</button></div>`;
  const span = rows.length ? finWhen(rows[0].end) + " ~ " + finWhen(rows[rows.length - 1].end) : "";
  const fig = (name, key) => `<figure><figcaption>${name} <small>${span}</small></figcaption>${finBars(rows.map(r => r[key]), 150, 54)}</figure>`;
  const star = (r, k) => ((r.derived || []).indexOf(k) >= 0 ? "*" : ""), yo = (i, k) => { const y = finYoy(rows, i, k); return y == null ? "" : `<small class="${tone(y)}">${finPct(y, 0)}</small>`; };
  const body = rows.map((r, i) => `<tr><td>${finWhen(r.end)}</td><td>${finAmt(r.rev, dec)}${star(r, "rev")}${yo(i, "rev")}</td><td class="${tone(r.op)}">${finAmt(r.op, dec)}${star(r, "op")}</td><td class="${tone(r.ni)}">${finAmt(r.ni, dec)}${star(r, "ni")}</td><td>${r.eps_old ? `<span class="conone">기준 다름</span>` : finEps(r.eps) + star(r, "eps") + yo(i, "eps")}</td></tr>`).reverse().join("");
  const anyStar = rows.some(r => r.derived && r.derived.length) || [tRev, tOp, tNi, tEps].some(t => t && t.derived), anyOld = rows.some(r => r.eps_old);
  const noOp = rows.length && rows.every(r => r.op == null);
  const table = rows.length ? `<div class="tbl fintbl"><table aria-label="${mode === "a" ? "연간" : "분기"} 재무"><thead><tr><th>끝난 달</th><th>매출</th><th>영업이익</th><th>순이익</th><th>EPS</th></tr></thead><tbody class="num">${body}</tbody></table></div>` : `<p class="cosoon">이 기간의 값이 없습니다.</p>`;
  const last = q.length ? q[li].end : f.annual.length ? f.annual[f.annual.length - 1].end : "";
  return head("SEC 공시 값 · 최근 분기 " + esc(last) + " 끝") + stats + seg
    + (rows.length ? `<div class="finfigs">${fig("매출", "rev")}${fig("순이익", "ni")}</div>` : "") + table
    + `<p class="foot">위 칸과 표의 금액 단위는 억 달러(미국 달러, 예: 1,832억 = 1,832억 달러), EPS 는 희석 주당순이익(달러)입니다. '끝난 달'은 그 ${mode === "a" ? "회계연도" : "회계 분기"}가 끝난 해·달(예: 26.12 = 2026년 12월)이고, 회사마다 회계연도가 달력과 다릅니다. 작은 % 는 1년 전 같은 기간 대비 증가율이며 1년 전 값이 0 이하이면 계산하지 않습니다. 최근 4분기 값은 가장 최근 분기 4개를 더한 것, 이익률은 그 합끼리 나눈 것입니다. 막대는 왼쪽이 오래된 기간, 맨 오른쪽(진한 색)이 가장 최근입니다.`
    + (anyStar ? " * 는 회사가 4분기를 따로 공시하지 않아 '연간 − 앞의 3개 분기'로 계산한 값입니다(EPS 는 분기마다 주식 수가 달라 어림값)." : "")
    + (anyOld ? " '기준 다름'은 그 기간의 주식 수(순이익 ÷ EPS)가 가장 최근 공시와 " + FIN_SHARE_JUMP + "배 넘게 어긋나(주식 분할 전 값 등) 지금 EPS 와 견줄 수 없어 적지 않은 것입니다." : "")
    + (f.tags && f.tags.ni && f.tags.ni[0] && f.tags.ni[0] !== "NetIncomeLoss" ? " 순이익은 이 회사가 최근까지 내는 항목(" + esc(f.tags.ni[0]) + ", 비지배지분 포함일 수 있음)의 값입니다." : "")
    + (noOp ? " 이 회사는 이 기간의 영업이익(OperatingIncomeLoss)을 SEC 자료에 내지 않아 비어 있습니다." : "")
    + ` 출처: ${esc(f.source || "SEC EDGAR")} · 가장 최근 공시 접수일 ${esc(f.latest_filed || "–")} · ${esc(f.collected_at_kst || "–")} 한국시간에 받음. 회사가 낸 숫자를 옮긴 것이며 전망·평가·추천이 아닙니다.</p>`
    + (() => { try { const bk = typeof books !== "undefined" && books[s] ? books[s] : null, mt = typeof indexInfo !== "undefined" && indexInfo && indexInfo.tickers ? indexInfo.tickers.find(t => t.sym === s) : null; return finSumSection(f, bk ? bk.rows : null, mt ? mt.splits : null); } catch (e) { return ""; } })()   // 2027-01-01 14:31 재무 한눈 요약
    + finMarginSection(rows, mode)
    + finCagrSection(f)   // 2027-01-01 07:31 연간 성장 속도
    + finSharesSection(f)   // 2027-01-01 07:50 주식 수 흐름
    + finTtmRollSection(f)   // 2027-01-01 08:10 최근 4분기 합 흐름
    + finAccelSection(f)   // 2027-01-01 09:31 매출 성장 빨라짐 · 느려짐
    + finNopSection(f)   // 2027-01-01 09:50 영업이익 중 순이익으로 남은 몫
    + (() => { try { const bk = typeof books !== "undefined" && books[s] ? books[s] : null, mt = typeof indexInfo !== "undefined" && indexInfo && indexInfo.tickers ? indexInfo.tickers.find(t => t.sym === s) : null; return finPerSection(f, bk ? bk.rows : null, mt ? mt.splits : null); } catch (e) { return ""; } })()   // 2027-01-01 11:10 주가와 최근 4분기 이익 견준 배수
    + (() => { try { const bk = typeof books !== "undefined" && books[s] ? books[s] : null, mt = typeof indexInfo !== "undefined" && indexInfo && indexInfo.tickers ? indexInfo.tickers.find(t => t.sym === s) : null; return finPsrSection(f, bk ? bk.rows : null, mt ? mt.splits : null); } catch (e) { return ""; } })()   // 2027-01-01 11:31 회사 전체 값과 최근 4분기 매출 견준 배수
    + (() => { try { const bk = typeof books !== "undefined" && books[s] ? books[s] : null, mt = typeof indexInfo !== "undefined" && indexInfo && indexInfo.tickers ? indexInfo.tickers.find(t => t.sym === s) : null; return finPdecSection(f, bk ? bk.rows : null, mt ? mt.splits : null); } catch (e) { return ""; } })()   // 2027-01-01 11:50 주가 변화를 이익 · 배수로 나눠 보기
    + (() => { try { const bk = typeof books !== "undefined" && books[s] ? books[s] : null, mt = typeof indexInfo !== "undefined" && indexInfo && indexInfo.tickers ? indexInfo.tickers.find(t => t.sym === s) : null; return finEySection(f, bk ? bk.rows : null, mt ? mt.splits : null); } catch (e) { return ""; } })()   // 2027-01-01 12:10 이익 수익률과 미국 10년 국채 금리
    + (() => { try { const bk = typeof books !== "undefined" && books[s] ? books[s] : null, mt = typeof indexInfo !== "undefined" && indexInfo && indexInfo.tickers ? indexInfo.tickers.find(t => t.sym === s) : null; return finPaySection(f, bk ? bk.rows : null, mt ? mt.splits : null); } catch (e) { return ""; } })()   // 2027-01-01 12:31 최근 1년 배당이 이익에서 차지한 몫
    + (() => { try { return finIncSection(f); } catch (e) { return ""; } })()   // 2027-01-01 12:50 늘어난 매출 중 영업이익으로 남은 몫
    + (() => { try { return finMixSection(f); } catch (e) { return ""; } })()   // 2027-01-01 13:10 이익 변화를 매출 · 이익률로 나눠 보기
    + (() => { try { return finSeaSection(f); } catch (e) { return ""; } })()   // 2027-01-01 13:31 분기마다 매출 크기 — 계절 차이 보기
    + (() => { try { return finRankSection(f); } catch (e) { return ""; } })()   // 2027-01-01 13:50 가장 최근 기간은 지난 기간들 중 어디쯤
    + (() => { try { return finEpdSection(f); } catch (e) { return ""; } })();   // 2027-01-01 14:10 EPS 변화를 순이익 · 주식 수로 나눠 보기
}

// ── ETF 구성 (2026-12-19 04:10 개발 작업, 로드맵 R): data/etf/<티커>.json 의 운용 방식·운용자산·총보수·상위 보유·섹터·나라 비중 ──
// 목록 파일 data/etf/index.json 의 list 에 있는 티커만 그 파일을 한 번 읽는다. 숫자는 파일 값을 형식만 바꿔 적고, 합계·나눔만 계산한다.
const ETF_STATE = { idx: null, idxState: "idle", d: {} };   // d[티커] = "loading" | "failed" | 자료
// 보유 항목 이름으로 종류를 나눈다: 스왑(파생 계약) / 현금·단기 국채 / 주식 등
function etfKind(name) {
  const n = String(name || "");
  if (/\bswap\b/i.test(n)) return "swap";
  if (/cash|treasur|trsry|govt|money market|t-bill/i.test(n)) return "cash";
  return "stock";
}
// 상위 보유 목록의 종류별 비중 합(%, 소수 둘째 자리). 음수 비중(빌린 현금)도 그대로 더한다
function etfMix(top) {
  const out = { swap: 0, cash: 0, stock: 0 };
  (top || []).forEach(h => { if (h && isFinite(h.w)) out[etfKind(h.name)] += h.w; });
  Object.keys(out).forEach(k => { out[k] = Math.round(out[k] * 100) / 100; });
  return out;
}
// 상위 n 개 비중 합(%). 값이 하나도 없으면 null
function etfTopSum(top, n) {
  const v = (top || []).slice(0, n).map(h => h && h.w).filter(w => w != null && isFinite(w));
  return v.length ? Math.round(v.reduce((a, b) => a + b, 0) * 100) / 100 : null;
}
// 막대 길이(%): 가장 큰 절댓값을 100 으로
function etfBarW(w, all) {
  const mx = Math.max(0, ...(all || []).map(x => Math.abs(x || 0)));
  return mx > 0 && isFinite(w) ? Math.max(1, Math.abs(w) / mx * 100) : 0;
}
// 달러 금액 → "4,673억 달러" / "3.05억 달러"
function etfUsd(v) {
  if (v == null || !isFinite(v)) return "–";
  const e = Math.abs(v) / 1e8, t = e.toLocaleString("en-US", { maximumFractionDigits: e >= 100 ? 0 : e >= 10 ? 1 : 2 });
  return (v < 0 ? "\u2212" : "") + t + "억 달러";
}
const etfPct = (w, dec = 2) => (w == null || !isFinite(w) ? "–" : (w < 0 ? "\u2212" : "") + Math.abs(w).toFixed(dec) + "%");
if (typeof module !== "undefined") Object.assign(module.exports, { etfKind, etfMix, etfTopSum, etfBarW, etfUsd, etfPct });

// ── ETF ↔ 종목 겹침 (2026-12-20 00:30 개발 작업, 로드맵 R): 보유 항목 이름을 시장 탐색 종목 목록(data/universe.json)의 회사 이름과 맞춰 티커를 붙인다 ──
// 계산만: 이름을 소문자·문장부호 없애기·끝의 Inc/Corp/Class A 같은 꼬리 떼기로 같은 모양("열쇠")으로 만든 뒤 똑같을 때만 같은 회사로 본다(비슷한 이름 추측 없음).
// 같은 열쇠의 종목이 여럿이면(예: Alphabet 의 GOOGL·GOOG) 이름 끝의 주식 종류(CL A·Class C)로 하나를 고르고(ETF_CLASS_SYM 표, 01:10), 못 고르면 모두 붙인다. 스왑·현금 항목에는 붙이지 않는다.
const ETF_NAME_TAIL = new Set(["inc", "incorporated", "corp", "corporation", "co", "company", "ltd", "limited", "plc", "sa", "nv", "ag", "class", "cl", "a", "b", "c"]);
function etfNameKey(name) {
  const w = String(name || "").toLowerCase().replace(/[&+]/g, " and ").replace(/[^a-z0-9 ]+/g, "").split(/\s+/).filter(Boolean);
  while (w.length > 1 && ETF_NAME_TAIL.has(w[w.length - 1])) w.pop();
  if (w.length > 1 && w[0] === "the") w.shift();
  return w.join(" ");
}
// 종목 목록 → 열쇠별 티커 목록(주식만)
function etfSymMap(items) {
  const m = new Map();
  (items || []).forEach(v => { if (!v || v.type === "etf" || !v.sym || !v.name) return; const k = etfNameKey(v.name); if (!k) return; if (!m.has(k)) m.set(k, []); if (!m.get(k).includes(v.sym)) m.get(k).push(v.sym); });
  return m;
}
// 보유 항목 하나의 티커 목록(못 맞추면 빈 배열)
// 2026-12-20 00:52: 출처 이름 글자가 목록과 달라 못 맞추는 항목은 자료 파일에 사람이 확인한 티커(h.sym, 이유는 h.sym_note)를 적을 수 있다 — 그 티커가 목록의 주식일 때만 쓴다
// 2026-12-20 01:10: 한 회사가 주식 종류(Class A·B·C)별로 티커가 따로 있는 경우(Alphabet GOOGL·GOOG 등) 보유 항목 이름 끝의 "CL A"·"Class C" 를 읽어 그 종류의 티커 하나만 붙인다.
// 종류 ↔ 티커는 아래 표(각 회사 공시의 주식 종류 이름, 사람이 확인)로만 정한다. 표에 없거나 이름에 종류가 없으면 예전처럼 같은 회사 티커를 모두 붙인다.
const ETF_CLASS_SYM = { "alphabet": { a: "GOOGL", c: "GOOG" }, "fox": { a: "FOXA", b: "FOX" }, "news": { a: "NWSA", b: "NWS" } };
function etfShareClass(name) {   // "ALPHABET INC CL C" → "c", "Fox Corp Class A" → "a", "News Corp-Cl B" → "b", 종류 표시 없음 → ""
  const w = String(name || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().split(" ");
  const n = w.length; if (n < 2) return "";
  const last = w[n - 1], prev = w[n - 2];
  if (/^[abc]$/.test(last) && (prev === "cl" || prev === "class")) return last;
  if (/^cl[abc]$/.test(last)) return last.slice(2);   // "CLA"·"CLC" 처럼 붙어 쓴 경우
  return "";
}
function etfHoldSyms(h, map) {
  if (!h || !map || etfKind(h.name) !== "stock") return [];
  if (h.sym) { for (const v of map.values()) if (v.includes(h.sym)) return [h.sym]; }
  const key = etfNameKey(h.name), list = (map.get(key) || []).slice();
  if (list.length > 1) { const c = etfShareClass(h.name), t = c && ETF_CLASS_SYM[key] ? ETF_CLASS_SYM[key][c] : ""; if (t && list.includes(t)) return [t]; }
  return list;
}
// 한 ETF 의 상위 보유 중 고른 티커들(내 관심종목)에 든 것: [{rank, name, w, syms}] + 비중 합
function etfWatchIn(d, map, watchSyms) {
  const ws = new Set(watchSyms || []), hits = [];
  ((d && d.top) || []).forEach(h => { const syms = etfHoldSyms(h, map).filter(x => ws.has(x)); if (syms.length) hits.push({ rank: h.rank, name: h.name, w: h.w, syms }); });
  const ok = hits.filter(h => isFinite(h.w));
  return { hits, sum: ok.length ? Math.round(ok.reduce((a, h) => a + h.w, 0) * 100) / 100 : null };
}
// 한 종목(sym)을 수집된 ETF 들이 상위 보유에 담고 있는지: [{etf, rank, w, of, total}] / 종목을 직접 담지 않는 ETF(스왑·현금 운용)는 따로
function etfHeldBy(sym, etfs, map) {
  const found = [], absent = [], noStock = [];
  Object.keys(etfs || {}).sort().forEach(t => {
    const d = etfs[t]; if (!d || typeof d !== "object" || !Array.isArray(d.top)) return;
    if (!d.top.some(h => etfKind(h.name) === "stock")) { noStock.push(t); return; }
    const h = d.top.find(x => etfHoldSyms(x, map).includes(sym));
    if (h) found.push({ etf: t, rank: h.rank, w: h.w, of: d.top.length, total: d.holdings_count ?? null }); else absent.push({ etf: t, of: d.top.length, total: d.holdings_count ?? null });
  });
  found.sort((a, b) => (b.w || 0) - (a.w || 0));
  return { found, absent, noStock };
}
if (typeof module !== "undefined") Object.assign(module.exports, { etfNameKey, etfSymMap, etfShareClass, etfHoldSyms, etfWatchIn, etfHeldBy });
// ── ETF ↔ ETF 겹침 (2026-12-29 10:10 개발 작업, 로드맵 R): 이 ETF 의 비중 큰 보유 항목이 수집된 다른 ETF 에도 얼마나 들어 있는지 ──
// 계산만: 두 ETF 모두에서 티커 하나로 정해지는 주식 항목(etfHoldSyms 가 1개를 돌려준 것)만 쓴다. 같은 티커가 두 번 나오면 비중을 더한다.
// 겹치는 비중 = 공통 티커마다 min(이 ETF 비중, 저 ETF 비중)의 합(%). 두 ETF 모두 상위 몇 개만 알기 때문에 "적어도 이만큼"(하한)이다.
// 스왑·현금으로 운용해 종목을 직접 담지 않는 ETF 는 셈하지 않고 따로 돌려준다. 이름이 비슷하다고 같은 회사로 추측하지 않는다(티커를 못 붙인 항목은 개수만 센다).
function etfOvlWeights(d, map) {   // → {w: Map(티커 → 비중 합), unk: 티커를 못 붙인 주식 항목 수, n: 주식 항목 수}
  const w = new Map(); let unk = 0, n = 0;
  ((d && d.top) || []).forEach(h => {
    if (!h || etfKind(h.name) !== "stock" || !(h.w > 0)) return; n++;
    const s = etfHoldSyms(h, map); if (s.length !== 1) { unk++; return; }
    w.set(s[0], Math.round(((w.get(s[0]) || 0) + h.w) * 100) / 100);
  });
  return { w, unk, n };
}
function etfOverlap(sym, etfs, map) {   // → {rows: [{etf, sum, common: [{sym, a, b}], of, total, unk}], noStock: [티커], base: {n, unk, of, total}} | null(이 ETF 가 주식을 직접 담지 않음)
  const d = etfs && etfs[sym]; if (!d || !Array.isArray(d.top)) return null;
  const A = etfOvlWeights(d, map); if (!A.n) return null;
  const rows = [], noStock = [];
  Object.keys(etfs).sort().forEach(t => {
    if (t === sym) return; const e = etfs[t]; if (!e || typeof e !== "object" || !Array.isArray(e.top)) return;
    const B = etfOvlWeights(e, map); if (!B.n) { noStock.push(t); return; }
    const common = [];
    A.w.forEach((a, s) => { if (B.w.has(s)) common.push({ sym: s, a, b: B.w.get(s) }); });
    common.sort((x, y) => Math.min(y.a, y.b) - Math.min(x.a, x.b) || (x.sym < y.sym ? -1 : 1));
    const sum = Math.round(common.reduce((z, c) => z + Math.min(c.a, c.b), 0) * 100) / 100;
    rows.push({ etf: t, sum, common, of: e.top.length, total: e.holdings_count ?? null, unk: B.unk });
  });
  rows.sort((x, y) => y.sum - x.sum || (x.etf < y.etf ? -1 : 1));
  return { rows, noStock, base: { n: A.n, unk: A.unk, of: d.top.length, total: d.holdings_count ?? null } };
}
if (typeof module !== "undefined") Object.assign(module.exports, { etfOvlWeights, etfOverlap });

async function loadEtf(sym) {
  if (ETF_STATE.idxState === "idle") {
    ETF_STATE.idxState = "loading";
    try { const r = await fetch("data/etf/index.json"); if (!r.ok) throw new Error("no file"); const j = await r.json(); if (!j || !Array.isArray(j.list)) throw new Error("bad file"); ETF_STATE.idx = j; ETF_STATE.idxState = "ok"; }
    catch (e) { ETF_STATE.idxState = "failed"; }
  }
  if (ETF_STATE.idxState !== "ok" || !ETF_STATE.idx.list.includes(sym) || ETF_STATE.d[sym]) { etfRepaint(sym); return; }
  ETF_STATE.d[sym] = "loading";
  try {
    const r = await fetch("data/etf/" + encodeURIComponent(sym) + ".json"); if (!r.ok) throw new Error("no file");
    const d = await r.json(); if (!d || d.sym !== sym || !Array.isArray(d.top)) throw new Error("bad file");
    ETF_STATE.d[sym] = d;
  } catch (e) { ETF_STATE.d[sym] = "failed"; }
  etfRepaint(sym);
}
function etfRepaint(sym) { if (typeof currentTab !== "undefined" && currentTab === "explore" && X.mode === "company" && CO.sym === sym) paintCompany(); }
// 주식의 기업 정보에서 "이 종목을 담은 ETF"를 보려고 목록의 ETF 파일을 모두 한 번씩 읽는다(지금 3개, 각 4KB 안팎). 다 읽으면 한 번 다시 그린다
async function loadEtfAll() {
  if (ETF_STATE.idxState === "idle") await loadEtf("");
  for (let i = 0; i < 100 && ETF_STATE.idxState === "loading"; i++) await new Promise(r => setTimeout(r, 100));   // loadEtf(티커)가 목록 파일을 읽는 중이면 끝날 때까지(최대 10초) 기다린다
  if (ETF_STATE.idxState !== "ok") { if (typeof currentTab !== "undefined" && currentTab === "explore" && X.mode === "company" && CO.sym) paintCompany(); return; }
  const need = ETF_STATE.idx.list.filter(t => !ETF_STATE.d[t]);
  if (!need.length) {   // 다른 곳(loadEtf)이 읽는 중인 파일만 남았으면 끝날 때까지 기다렸다가 한 번 다시 그린다
    for (let i = 0; i < 100 && ETF_STATE.idx.list.some(t => ETF_STATE.d[t] === "loading"); i++) await new Promise(r => setTimeout(r, 100));
    if (typeof currentTab !== "undefined" && currentTab === "explore" && X.mode === "company" && CO.sym) paintCompany();
    return;
  }
  need.forEach(t => { ETF_STATE.d[t] = "loading"; });
  await Promise.all(need.map(async t => {
    try { const r = await fetch("data/etf/" + encodeURIComponent(t) + ".json"); if (!r.ok) throw new Error("no file"); const d = await r.json(); if (!d || d.sym !== t || !Array.isArray(d.top)) throw new Error("bad file"); ETF_STATE.d[t] = d; }
    catch (e) { ETF_STATE.d[t] = "failed"; }
  }));
  if (typeof currentTab !== "undefined" && currentTab === "explore" && X.mode === "company" && CO.sym) paintCompany();
}
// 기업 정보 화면(주식)의 "이 종목을 담은 ETF" 칸
function etfHeldSection(s, isEtf) {
  if (isEtf || ETF_STATE.idxState === "failed") return "";
  const head = `<h2 class="dsh">이 종목을 담은 ETF <small>수집된 ETF ${ETF_STATE.idxState === "ok" ? ETF_STATE.idx.list.length : "?"}개의 비중 큰 보유 항목에서 찾음</small></h2>`;
  if (ETF_STATE.idxState !== "ok" || ETF_STATE.idx.list.some(t => ETF_STATE.d[t] === "loading" || !ETF_STATE.d[t])) return head + `<p class="cosoon">ETF 구성 자료를 불러오는 중…</p>`;
  if (!X.data) return head + `<p class="cosoon">${X.failed ? "종목 목록 파일을 읽지 못해 보유 항목 이름을 티커와 맞출 수 없습니다." : "종목 목록을 불러오는 중…"}</p>`;
  const etfs = {}; ETF_STATE.idx.list.forEach(t => { if (ETF_STATE.d[t] && typeof ETF_STATE.d[t] === "object") etfs[t] = ETF_STATE.d[t]; });
  const bad = ETF_STATE.idx.list.filter(t => ETF_STATE.d[t] === "failed");
  const r = etfHeldBy(s, etfs, etfSymMap(X.data.items));
  const rows = r.found.map(f => `<li><button type="button" data-co-open="${esc(f.etf)}"><span class="cpn"><b>${esc(f.etf)}</b><small>${esc(etfs[f.etf].name || "")}</small></span><span class="num">${etfPct(f.w)}</span><span class="etfrk num">${f.rank}위</span></button></li>`).join("");
  const miss = r.absent.length ? ` ${r.absent.map(a => esc(a.etf) + "는 비중 큰 " + a.of + "개 안에 없음" + (a.total ? "(전체 " + a.total + "개 중 나머지는 자료 없음)" : "")).join(", ")}.` : "";
  return head
    + (() => { try { return etfHeldSumSection(s, r.found); } catch (e) { return ""; } })()   // 2027-01-01 16:31 담은 ETF 한눈 요약
    + (rows ? `<ul class="copeers etfheld">${rows}</ul>` : `<p class="cosoon">수집된 ETF 의 비중 큰 보유 항목에 이 종목은 없습니다.</p>`)
    + `<p class="foot">비중은 그 ETF 자산 가운데 이 종목이 차지하는 몫(%)이고, 순위는 그 ETF 안에서의 크기 순서입니다.${miss}${r.noStock.length ? " " + esc(r.noStock.join("·")) + "는 스왑(파생 계약)·현금으로 운용해 종목을 직접 담지 않아 여기서 찾지 않았습니다." : ""}${bad.length ? " " + esc(bad.join("·")) + " 자료 파일은 읽지 못했습니다." : ""} 보유 항목 이름을 시장 탐색 종목 목록의 회사 이름과 글자가 같을 때만 맞췄습니다. 출처는 각 ETF 의 'ETF 구성' 칸과 같습니다(구성 기준일 미표시). ETF 를 누르면 그 ETF 의 기업 정보로 바뀝니다. 매수·매도 추천이 아닙니다.</p>`
    + (() => { try { return etfHeldMoveSection(s, r.found, etfs); } catch (e) { return ""; } })();   // 2027-01-01 16:10 담은 ETF 등락과 이 종목 몫
}

// "ETF 구성" 칸 맨 위 한 줄: 내 관심종목 중 이 ETF 의 비중 큰 보유 항목에 든 것과 그 비중 합(2026-12-20 00:30)
function etfWatchLine(d, smap, wsyms) {
  if (!d || !(d.top || []).some(h => etfKind(h.name) === "stock")) return "";
  if (!smap) return `<p class="cosoon etfwl">종목 목록을 불러오면 보유 항목에 티커와 내 관심종목 표시가 붙습니다.</p>`;
  const r = etfWatchIn(d, smap, wsyms);
  if (!r.hits.length) return `<p class="cosoon etfwl">내 관심종목 중 이 ${d.top.length}개 안에 든 종목은 없습니다.</p>`;
  return `<p class="cosoon etfwl"><b>내 관심종목 ${r.hits.length}개</b>가 이 ${d.top.length}개 안에 있습니다 — ${r.hits.map(h => esc(h.syms.join("·")) + " " + etfPct(h.w)).join(" · ")} <span class="num">(합 ${etfPct(r.sum)})</span></p>`;
}
// "ETF 구성" 칸 안 "다른 ETF 와 겹침"(2026-12-29 10:10). 다른 ETF 파일을 아직 읽는 중이면 그 안내, 이 ETF 가 주식을 직접 담지 않으면 그 까닭 한 줄
function etfOverlapSection(s, smap) {
  const head = `<h3 class="etfh">다른 ETF 와 겹침 <small>수집된 ETF 끼리 비중 큰 보유 항목으로 셈</small></h3>`;
  const d = ETF_STATE.d[s]; if (!d || typeof d !== "object") return "";
  if (!(d.top || []).some(h => etfKind(h.name) === "stock")) return head + `<p class="cosoon">이 ETF 는 스왑(파생 계약)·현금으로 운용해 종목을 직접 담지 않아 다른 ETF 와 겹침을 셀 수 없습니다.</p>`;
  if (ETF_STATE.idxState !== "ok" || ETF_STATE.idx.list.some(t => ETF_STATE.d[t] === "loading" || !ETF_STATE.d[t])) return head + `<p class="cosoon">다른 ETF 구성 자료를 불러오는 중…</p>`;
  if (!smap) return head + `<p class="cosoon">${X && X.failed ? "종목 목록 파일을 읽지 못해 보유 항목 이름을 티커와 맞출 수 없습니다." : "종목 목록을 불러오는 중…"}</p>`;
  const etfs = {}; ETF_STATE.idx.list.forEach(t => { if (ETF_STATE.d[t] && typeof ETF_STATE.d[t] === "object") etfs[t] = ETF_STATE.d[t]; });
  const bad = ETF_STATE.idx.list.filter(t => ETF_STATE.d[t] === "failed");
  const r = etfOverlap(s, etfs, smap); if (!r) return "";
  const rows = r.rows.map(x => {
    const list = x.common.length ? x.common.map(c => esc(c.sym) + " " + etfPct(c.a, 1) + "·" + etfPct(c.b, 1)).join(" · ") : "비중 큰 항목 중 겹치는 종목 없음";
    return `<li><button type="button" data-co-open="${esc(x.etf)}"><span class="cpn"><b>${esc(x.etf)}</b><small>${esc(etfs[x.etf].name || "")}</small></span><span class="num">${x.common.length ? "≥ " + etfPct(x.sum, 1) : "–"}</span><span class="etfrk num">${x.common.length}개</span></button><p class="etfovl">${list}</p></li>`;
  }).join("");
  const unk = r.base.unk ? ` 이 ETF 의 ${r.base.n}개 주식 항목 중 ${r.base.unk}개는 시장 탐색 목록(S&P 500 · 나스닥 100)에 없어 티커를 붙이지 못해 셈에서 뺐습니다(예: 해외 상장 · 비상장 회사).` : "";
  return head
    + (rows ? `<ul class="copeers etfheld">${rows}</ul>` : `<p class="cosoon">견줄 다른 ETF(주식을 직접 담은 것)가 없습니다.</p>`)
    + `<p class="foot">겹치는 비중 = 두 ETF 에 함께 든 종목마다 두 비중 중 작은 쪽을 더한 값입니다(이 ETF 자산 가운데 저 ETF 와 같은 종목 · 같은 몫으로 겹치는 부분). 둘 다 비중 큰 ${r.base.of}개 안팎만 알아 실제 겹침은 이보다 클 수 있어 "≥"로 적었습니다. 종목 뒤 숫자는 이 ETF 비중·저 ETF 비중입니다.${unk}${r.noStock.length ? " " + esc(r.noStock.join("·")) + "는 스왑·현금 운용이라 셈하지 않았습니다." : ""}${bad.length ? " " + esc(bad.join("·")) + " 자료 파일은 읽지 못했습니다." : ""} 구성 비교일 뿐 매수·매도 추천이 아닙니다.</p>`;
}
// 2026-12-31 23:52 개발 작업(목록 6 ETF 정보 · 로드맵 R): "섹터 비중"을 S&P 500(SPY) 섹터 비중과 견줌.
// a: 이 ETF 의 sectors [{name, w(%)}], b: SPY 의 sectors → null(둘 중 하나라도 없음) | {rows:[{name, w, spy, diff}], only:[{name, spy}]}
//   rows = 이 ETF 에 있는 섹터(파일 순서 그대로), spy = 같은 이름이 SPY 에 없으면 0, diff = w − spy(%p, 소수 둘째 자리)
//   only = SPY 에만 있는 섹터(이 ETF 는 0%) — SPY 비중 큰 순. 새 추정 없이 두 파일 값의 뺄셈만 한다.
function etfSecVsSpy(a, b) {
  const ok = l => Array.isArray(l) && l.some(x => x && x.name && isFinite(x.w));
  if (!ok(a) || !ok(b)) return null;
  const r2 = v => Math.round(v * 100) / 100, m = new Map();
  b.forEach(x => { if (x && x.name && isFinite(x.w)) m.set(String(x.name), Number(x.w)); });
  const seen = new Set(), rows = [];
  a.forEach(x => { if (!x || !x.name || !isFinite(x.w)) return; const n = String(x.name); seen.add(n); const spy = m.has(n) ? m.get(n) : 0; rows.push({ name: n, w: Number(x.w), spy, diff: r2(Number(x.w) - spy) }); });
  const only = [...m.entries()].filter(([n]) => !seen.has(n)).map(([name, spy]) => ({ name, spy })).sort((x, y) => y.spy - x.spy);
  return { rows, only };
}
// %p 글자: +19.40%p / −1.20%p / 0.00%p
function etfPp(v) { return !isFinite(v) ? "–" : (v > 0 ? "+" : v < 0 ? "\u2212" : "") + Math.abs(v).toFixed(2) + "%p"; }
if (typeof module !== "undefined") Object.assign(module.exports, { etfSecVsSpy, etfPp });
// "섹터 비중" 칸: SPY 자료가 있으면 줄마다 "SPY 34.60% · +19.40%p", 없으면(또는 SPY 자신) 예전 막대만
function etfSecSection(s, d) {
  const list = d && d.sectors; if (!list || !list.length) return "";
  const sp = ETF_STATE.d.SPY, cmp = s !== "SPY" && sp && typeof sp === "object" ? etfSecVsSpy(list, sp.sectors) : null;
  const ws = list.map(y => y.w);
  if (!cmp) return `<h3 class="etfh">섹터 비중</h3><ul class="etflist">${list.map(x => `<li><span class="etfn">${esc(x.name)}</span><span class="num">${etfPct(x.w)}</span><span class="sbar"><i style="width:${etfBarW(x.w, ws).toFixed(1)}%"></i></span></li>`).join("")}</ul>`;
  const tone = v => (v >= 5 ? " etfsvu" : v <= -5 ? " etfsvd" : "");
  const rows = cmp.rows.map(x => `<li><span class="etfn">${esc(x.name)}<small class="etfsv${tone(x.diff)}">SPY ${etfPct(x.spy)} · ${etfPp(x.diff)}</small></span><span class="num">${etfPct(x.w)}</span><span class="sbar"><i style="width:${etfBarW(x.w, ws).toFixed(1)}%"></i></span></li>`).join("");
  const only = cmp.only.length ? `<p class="cosoon etfsvo">이 ETF 에 없는 섹터(SPY 비중): ${cmp.only.map(o => esc(o.name) + " " + etfPct(o.spy)).join(" · ")}</p>` : "";
  return `<h3 class="etfh">섹터 비중 <small>S&amp;P 500(SPY)와 견줌</small></h3><ul class="etflist">${rows}</ul>${only}`
    + `<p class="foot">줄마다 작은 글자 = 같은 섹터의 SPY 비중과 차이(이 ETF − SPY, %p). 5%p 이상 많으면 파랑 · 적으면 노랑. 두 값 모두 ${esc(d.source || "–")} 자료이며 이 ETF ${esc(d.fetched_utc || "–")} UTC · SPY ${esc(sp.fetched_utc || "–")} UTC 받은 값이라 날짜가 다를 수 있습니다. 섹터 이름은 출처 분류(FMP) 그대로입니다. 구성 차이일 뿐 어느 쪽이 낫다는 뜻이 아닙니다.</p>`;
}
// 2027-01-01 00:10 개발 작업(목록 6 ETF 정보 · 로드맵 R): "나라 비중"도 S&P 500(SPY) 나라 비중과 견주고 "미국 밖 비중"을 한 줄로.
// list: 이 ETF 의 countries [{name, w(%)}] → null(값 없음) | {us, out, sum, exact}
//   us = "United States" 비중(없으면 0), sum = 파일에 적힌 나라 비중 합(소수 둘째 자리),
//   exact = sum 이 99~101% 안(파일이 나라 전체를 담음) → out = 100 − us, 아니면 out = 적힌 미국 밖 나라 합(실제는 이보다 클 수 있음)
function etfCtyOut(list) {
  if (!Array.isArray(list)) return null;
  const xs = list.filter(x => x && x.name && isFinite(x.w));
  if (!xs.length) return null;
  const r2 = v => Math.round(v * 100) / 100;
  const sum = r2(xs.reduce((a, x) => a + Number(x.w), 0));
  const u = xs.find(x => String(x.name) === "United States"), us = u ? Number(u.w) : 0;
  const exact = sum >= 99 && sum <= 101;
  const out = exact ? r2(100 - us) : r2(xs.filter(x => x !== u).reduce((a, x) => a + Number(x.w), 0));
  return { us, out, sum, exact };
}
if (typeof module !== "undefined") Object.assign(module.exports, { etfCtyOut });
// "나라 비중" 칸: 맨 위 "미국 밖 비중" 한 줄(SPY 값과 나란히) + SPY 자료가 있으면 줄마다 "SPY 0.27% · +4.35%p"(etfSecVsSpy 를 그대로 씀), 없으면(또는 SPY 자신) 예전 막대만
function etfCtySection(s, d) {
  const list = d && d.countries; if (!list || !list.length) return "";
  const sp = ETF_STATE.d.SPY, spOk = s !== "SPY" && sp && typeof sp === "object";
  const cmp = spOk ? etfSecVsSpy(list, sp.countries) : null;
  const ws = list.map(y => y.w), mine = etfCtyOut(list), spo = spOk ? etfCtyOut(sp.countries) : null;
  const outTxt = o => (o.exact ? "" : "≥ ") + etfPct(o.out);
  const outLine = mine ? `<p class="cosoon etfcyo">미국 밖 비중 <b class="num">${outTxt(mine)}</b>${spo ? ` <small>SPY ${outTxt(spo)}${mine.exact && spo.exact ? " · " + etfPp(Math.round((mine.out - spo.out) * 100) / 100) : ""}</small>` : ""}</p>` : "";
  const outNote = mine ? (mine.exact ? ` 미국 밖 비중 = 100% − 미국 비중(파일에 적힌 나라 합 ${etfPct(mine.sum)}).` : ` 파일에 적힌 나라 합이 ${etfPct(mine.sum)}라 미국 밖 비중은 적힌 나라만 더한 값이며 실제는 이보다 클 수 있어 "≥"로 적었습니다.`) : "";
  if (!cmp) return `<h3 class="etfh">나라 비중</h3>${outLine}<ul class="etflist">${list.map(x => `<li><span class="etfn">${esc(x.name)}</span><span class="num">${etfPct(x.w)}</span><span class="sbar"><i style="width:${etfBarW(x.w, ws).toFixed(1)}%"></i></span></li>`).join("")}</ul>` + (outNote ? `<p class="foot">${outNote.trim()} 나라는 출처가 회사마다 붙인 나라(FMP) 그대로입니다.</p>` : "");
  const tone = v => (v >= 5 ? " etfsvu" : v <= -5 ? " etfsvd" : "");
  const rows = cmp.rows.map(x => `<li><span class="etfn">${esc(x.name)}<small class="etfsv${tone(x.diff)}">SPY ${etfPct(x.spy)} · ${etfPp(x.diff)}</small></span><span class="num">${etfPct(x.w)}</span><span class="sbar"><i style="width:${etfBarW(x.w, ws).toFixed(1)}%"></i></span></li>`).join("");
  const only = cmp.only.length ? `<p class="cosoon etfsvo">이 ETF 목록에 없는 나라(SPY 비중): ${cmp.only.map(o => esc(o.name) + " " + etfPct(o.spy)).join(" · ")}</p>` : "";
  return `<h3 class="etfh">나라 비중 <small>S&amp;P 500(SPY)와 견줌</small></h3>${outLine}<ul class="etflist">${rows}</ul>${only}`
    + `<p class="foot">줄마다 작은 글자 = 같은 나라의 SPY 비중과 차이(이 ETF − SPY, %p). 5%p 이상 많으면 파랑 · 적으면 노랑.${outNote} 두 파일 모두 비중 큰 나라 몇 곳만 적혀 있어, 목록에 없는 나라는 0% 가 아니라 "적혀 있지 않음"일 수 있습니다. 두 값 모두 ${esc(d.source || "–")} 자료이며 이 ETF ${esc(d.fetched_utc || "–")} UTC · SPY ${esc(sp.fetched_utc || "–")} UTC 받은 값입니다. 나라는 출처가 회사마다 붙인 나라(FMP) 그대로입니다. 구성 차이일 뿐 어느 쪽이 낫다는 뜻이 아닙니다.</p>`;
}
// 2027-01-01 00:31 개발 작업(목록 6 ETF 정보 · 로드맵 R): "쏠림 정도" — 비중 큰 1 · 5 · 10개 합을 S&P 500(SPY)와 견줌.
// top: 이 ETF 의 top [{name, w}] → null(주식을 직접 담지 않음 · 값 없음) | {k:[{n, w}]} (n = 1 · 5 · 10, 항목이 n개보다 적으면 그 칸은 빠짐)
//   앞 n개가 모두 주식 항목(etfKind "stock")일 때만 센다 — 스왑 · 현금이 섞이면 회사 쏠림이 아니므로 null. 새 추정 없이 파일 값 덧셈만(etfTopSum).
const ETF_CONC_N = [1, 5, 10];
function etfConcOf(top) {
  if (!Array.isArray(top) || !top.length) return null;
  const k = [];
  ETF_CONC_N.forEach(n => {
    if (top.length < n) return;
    const head = top.slice(0, n);
    if (!head.every(h => h && isFinite(h.w) && etfKind(h.name) === "stock")) return;
    const w = etfTopSum(top, n); if (w != null) k.push({ n, w });
  });
  return k.length ? { k } : null;
}
if (typeof module !== "undefined") Object.assign(module.exports, { etfConcOf });
// "비중 큰 보유 항목" 아래 한 줄: "쏠림 정도 — 1위 15.18% · 5개 44.23% · 10개 67.70%" + SPY 자료가 있고 s ≠ SPY 면 각 칸 아래 "SPY 7.71% · +7.47%p"
function etfConcSection(s, d) {
  const mine = etfConcOf(d && d.top); if (!mine) return "";
  const sp = ETF_STATE.d.SPY, spc = s !== "SPY" && sp && typeof sp === "object" ? etfConcOf(sp.top) : null;
  const spMap = new Map(spc ? spc.k.map(x => [x.n, x.w]) : []);
  const lab = n => (n === 1 ? "1위 한 종목" : "상위 " + n + "개");
  const cells = mine.k.map(x => {
    const o = spMap.has(x.n) ? spMap.get(x.n) : null;
    const diff = o == null ? null : Math.round((x.w - o) * 100) / 100;
    const tone = diff == null ? "" : diff >= 5 ? " etfsvu" : diff <= -5 ? " etfsvd" : "";
    return `<div><dt>${lab(x.n)}</dt><dd><b class="num">${etfPct(x.w)}</b>${o == null ? "" : `<small class="etfsv${tone}">SPY ${etfPct(o)} · ${etfPp(diff)}</small>`}</dd></div>`;
  }).join("");
  const cnt = d.holdings_count != null ? ` 전체 보유 항목 수는 이 ETF ${d.holdings_count}개${spc && sp.holdings_count != null ? " · SPY " + sp.holdings_count + "개" : ""}입니다.` : "";
  return `<h3 class="etfh">쏠림 정도 <small>비중 큰 종목 몇 개에 몰려 있나${spc ? " · S&amp;P 500(SPY)와 견줌" : ""}</small></h3><dl class="rfacts cofacts etfcc">${cells}</dl>`
    + `<p class="foot">값 = 비중 큰 순서로 앞 n개 종목 비중을 더한 것입니다. 클수록 몇몇 회사 주가에 ETF 값이 크게 흔들립니다.${spc ? " 작은 글자 = 같은 칸의 SPY 값과 차이(이 ETF − SPY, %p), 5%p 이상 많으면 파랑 · 적으면 노랑." : ""}${cnt} 파일 값을 더했을 뿐 새 추정은 없습니다.</p>`;
}
// ── 상위 보유 종목의 산업 나눔(2027-01-01 02:31 개발 작업, 목록 6 ETF 정보 · 로드맵 R) ──
// "섹터 비중"은 출처(FMP)의 큰 묶음이라 SMH 처럼 "Technology 99.99%" 한 줄뿐인 ETF 는 반도체 설계 · 장비 · 소재 중 어디에 몰렸는지 알 수 없었다.
// 계산만: 비중 큰 보유 항목 중 티커가 붙는 주식(etfHoldSyms)마다 시장 탐색 목록(data/universe.json)의 GICS 산업 이름으로 묶어 비중을 더한다.
//   티커가 여럿 붙으면(같은 회사 주식 종류) 첫 티커의 산업을 쓴다(같은 회사라 산업이 같음). 티커를 못 붙이거나 산업이 비어 있으면 "산업 모름"에 더한다.
//   스왑 · 현금 항목은 세지 않는다. 주식 항목이 하나도 없으면 null. 위 목록 밖 보유 항목은 알 수 없으므로 셈에 없다(합 = 위 목록 주식 비중 합).
// top: [{name, w, sym?}] · map: etfSymMap · items: 목록 items → null | {rows:[{ind, sec, w, syms:[티커]}](비중 큰 순), unk:{w, n}, w(주식 비중 합), n(주식 항목 수)}
function etfIndOf(top, map, items) {
  if (!Array.isArray(top) || !map || !Array.isArray(items)) return null;
  const bySym = new Map(items.map(v => [v.sym, v])), g = new Map();
  let unkW = 0, unkN = 0, all = 0, n = 0;
  top.forEach(h => {
    if (!h || etfKind(h.name) !== "stock" || !(h.w > 0)) return;
    n++; all += h.w;
    const syms = etfHoldSyms(h, map), x = syms.length ? bySym.get(syms[0]) : null;
    if (!x || !x.industry) { unkW += h.w; unkN++; return; }
    if (!g.has(x.industry)) g.set(x.industry, { ind: x.industry, sec: x.sector || "", w: 0, syms: [] });
    const r = g.get(x.industry); r.w += h.w; syms.forEach(t => { if (!r.syms.includes(t)) r.syms.push(t); });
  });
  if (!n) return null;
  const r2 = v => Math.round(v * 100) / 100;
  const rows = [...g.values()].map(r => ({ ...r, w: r2(r.w) })).sort((a, b) => b.w - a.w || a.ind.localeCompare(b.ind));
  return { rows, unk: { w: r2(unkW), n: unkN }, w: r2(all), n };
}
if (typeof module !== "undefined") Object.assign(module.exports, { etfIndOf });
// 2027-01-01 03:10 개발 작업(목록 6 ETF 정보 · 로드맵 R): 산업 나눔을 S&P 500(SPY) 상위 보유의 같은 산업 비중과 견줌.
// m: 이 ETF 의 etfIndOf 결과, sm: SPY 의 etfIndOf 결과 → null(둘 중 하나라도 없음) | {rows:[{ind, w, spy, diff}], only:[{ind, spy}], spyW, spyN}
//   spy = SPY 상위 보유 주식 가운데 같은 산업 비중 합(없으면 0), diff = w − spy(%p, 소수 둘째 자리). only = SPY 상위에만 있는 산업(SPY 비중 큰 순).
//   "산업 모름" 묶음은 견주지 않는다. 두 ETF 모두 비중 큰 몇 곳만 알기 때문에 산업 전체 비중이 아니다(화면 꼬리 글에 적음).
function etfIndVsSpy(m, sm) {
  if (!m || !sm || !Array.isArray(m.rows) || !Array.isArray(sm.rows)) return null;
  const r2 = v => Math.round(v * 100) / 100, b = new Map(sm.rows.map(r => [r.ind, r.w]));
  const seen = new Set();
  const rows = m.rows.map(r => { seen.add(r.ind); const spy = b.has(r.ind) ? b.get(r.ind) : 0; return { ind: r.ind, w: r.w, spy, diff: r2(r.w - spy) }; });
  const only = sm.rows.filter(r => !seen.has(r.ind)).map(r => ({ ind: r.ind, spy: r.w })).sort((x, y) => y.spy - x.spy || x.ind.localeCompare(y.ind));
  return { rows, only, spyW: sm.w, spyN: sm.n };
}
if (typeof module !== "undefined") Object.assign(module.exports, { etfIndVsSpy });
// "쏠림 정도" 아래 칸: 산업마다 비중 합(막대) + 그 산업의 티커 단추, 맨 아래 "산업 모름" 줄과 꼬리 글
function etfIndSection(s, d, smap) {
  const u = typeof X !== "undefined" && X && X.data ? X.data : null;
  if (!d || !u) return "";
  const m = etfIndOf(d.top, smap, u.items); if (!m || !m.rows.length) return "";
  const ws = m.rows.map(r => r.w).concat(m.unk.w ? [m.unk.w] : []);
  const secNm = c => (typeof sectorName === "function" && sectorName(c)) || c || "";
  const sp = typeof ETF_STATE !== "undefined" && ETF_STATE.d ? ETF_STATE.d.SPY : null;
  const cmp = s !== "SPY" && sp && typeof sp === "object" ? etfIndVsSpy(m, etfIndOf(sp.top, smap, u.items)) : null;
  const cm = new Map(cmp ? cmp.rows.map(x => [x.ind, x]) : []);
  const tone = v => (v >= 5 ? " etfsvu" : v <= -5 ? " etfsvd" : "");
  const vs = r => { const x = cm.get(r.ind); return x ? `<small class="etfsv${tone(x.diff)}">SPY 상위 ${etfPct(x.spy)} · ${etfPp(x.diff)}</small>` : ""; };
  const rows = m.rows.map(r => `<li><span class="etfn"><b>${esc(r.ind)}</b><small class="etfsv">${esc(secNm(r.sec))} · ${r.syms.length}곳</small>${vs(r)}${r.syms.map(t => `<button type="button" class="etftk" data-co-open="${esc(t)}">${esc(t)}</button>`).join("")}</span><span class="num">${etfPct(r.w)}</span><span class="sbar"><i style="width:${etfBarW(r.w, ws).toFixed(1)}%"></i></span></li>`).join("");
  const unk = m.unk.n ? `<li><span class="etfn"><b>산업 모름</b><small class="etfsv">시장 탐색 목록에서 회사를 찾지 못함 · ${m.unk.n}곳</small></span><span class="num">${etfPct(m.unk.w)}</span><span class="sbar"><i style="width:${etfBarW(m.unk.w, ws).toFixed(1)}%;background:var(--soft)"></i></span></li>` : "";
  const rest = d.holdings_count != null && d.holdings_count > (d.top || []).length;
  const only = cmp && cmp.only.length ? `<p class="cosoon etfsvo">이 ETF 상위에 없는 산업(SPY 상위 비중): ${cmp.only.map(o => esc(o.ind) + " " + etfPct(o.spy)).join(" · ")}</p>` : "";
  const cmpFoot = cmp ? ` 줄마다 둘째 작은 글자 = SPY 의 비중 큰 보유 주식 ${cmp.spyN}곳(비중 합 ${etfPct(cmp.spyW)})을 같은 방법으로 묶었을 때 그 산업 비중과 차이(이 ETF − SPY, %p), 5%p 이상 많으면 파랑 · 적으면 노랑. SPY 도 위 몇 곳만 알기 때문에 S&amp;P 500 전체의 산업 비중이 아닙니다(SPY ${esc(sp.fetched_utc || "–")} UTC 받은 값).` : "";
  return `<h3 class="etfh">상위 보유 종목의 산업 나눔 <small>위 주식 ${m.n}곳(비중 합 ${etfPct(m.w)}) · GICS 산업${cmp ? " · SPY 상위와 견줌" : ""}</small></h3><ul class="etflist etfind">${rows}${unk}</ul>${only}`
    + `<p class="foot">위 "비중 큰 보유 항목" 가운데 주식만 시장 탐색 목록의 산업 분류(GICS 하위 산업, 영문 그대로 · ${esc(u.sector_as_of || "–")} 무렵 저장본)로 묶어 비중을 더했습니다. 위 "섹터 비중"(출처 FMP 분류)보다 잘게 나눈 것이라 두 분류가 꼭 맞지는 않습니다. 해외 회사(미국 상장 예탁증서 등)처럼 목록에 없는 회사는 "산업 모름"에 넣었습니다.${rest ? ` 전체 ${d.holdings_count}개 중 위 ${(d.top || []).length}개만 알기 때문에 나머지 보유의 산업은 셈에 없습니다.` : ""} 스왑 · 현금 항목은 세지 않았습니다.${cmpFoot} 구성 정보일 뿐 매수 · 매도 추천이 아닙니다.</p>`;
}
// ── 최근 1년 분배금 합 · NAV 대비(2027-01-01 00:52 개발 작업, 목록 6 ETF 정보 · 로드맵 R) ──
// "최근 분배금" 표는 줄만 있어 1년에 얼마를 받았는지, 시장 전체(SPY)보다 많은지 따로 셈해야 했다.
// 기간 = 자료를 받은 날(ref) 1년 앞 날짜 다음 날 ~ ref. 받은 날 뒤의 배당락(발표된 예정)은 넣지 않고 따로 적는다.
// 값 = 기간 안 주당 분배금 단순 합(세전, 재투자 무시). 비율 = 합 ÷ 같은 파일의 NAV × 100(NAV 기준일은 출처에 없음). 앞으로 받을 분배 추정 아님.
// 자료: data/etf_dividends.json(Alpha Vantage DIVIDENDS, 2025-01-01 이후 다 받음)에 그 티커가 있으면 그것, 없으면 ETF 파일의 dividends(목록이 짧을 수 있음).
// ETF 파일 목록이 기간 시작 전 기록을 하나도 갖고 있지 않으면 1년을 다 덮었는지 모르므로 full = false("적어도").
function etfYearAgo(day) {   // "2026-12-18" → "2025-12-18"(2월 29일은 2월 28일)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day || "")) return null;
  const y = +day.slice(0, 4) - 1, md = day.slice(5);
  const leap = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
  return y + "-" + (md === "02-29" && !leap ? "02-28" : md);
}
// list [{ex, amt}] · ref "YYYY-MM-DD" · coveredFrom(이 날짜부터는 빠짐없이 받았다는 날짜, 모르면 null)
//  → null | {sum, n, from, ref, full, hits:[{ex, amt}], later:[{ex, amt}]}
function etfDivYear(list, ref, coveredFrom) {
  const from = etfYearAgo(ref); if (!from || !Array.isArray(list)) return null;
  const ok = list.filter(x => x && /^\d{4}-\d{2}-\d{2}$/.test(x.ex || "") && isFinite(x.amt) && +x.amt > 0).map(x => ({ ex: x.ex, amt: +x.amt }));
  const hits = ok.filter(x => x.ex > from && x.ex <= ref).sort((a, b) => (a.ex < b.ex ? 1 : -1));
  const later = ok.filter(x => x.ex > ref).sort((a, b) => (a.ex < b.ex ? -1 : 1));
  const full = coveredFrom ? coveredFrom <= from : ok.some(x => x.ex <= from);
  const sum = Math.round(hits.reduce((a, x) => a + x.amt, 0) * 1e6) / 1e6;
  return { sum, n: hits.length, from, ref, full, hits, later };
}
// s · d(ETF 파일) · j(etf_dividends.json 또는 null) → null | {list, ref, coveredFrom, src}
function etfDivSrc(s, d, j) {
  const h = j && j.symbols && j.symbols[s] && Array.isArray(j.symbols[s].history) ? j.symbols[s] : null;
  if (h && h.history.length) {
    const m = /(\d{4}-\d{2}-\d{2})/.exec((j.basis || "") + " 2025-01-01");   // basis "2025-01-01 이후 배당락일만"
    return { list: h.history.map(x => ({ ex: x.ex, amt: x.amount })), ref: String(h.fetched_kst || j.updated_at_kst || "").slice(0, 10), coveredFrom: m ? m[1] : null, src: (h.source || "Alpha Vantage DIVIDENDS") + " · " + (h.fetched_kst || "–") + " 한국시간 받음" };
  }
  if (!d || !Array.isArray(d.dividends)) return null;
  return { list: d.dividends.map(x => ({ ex: x.ex, amt: x.amt })), ref: String(d.fetched_utc || "").slice(0, 10), coveredFrom: null, src: (d.source || "ETF 파일") + " · " + (d.fetched_utc || "–") + " UTC 받음" };
}
// 저장 일봉 메타(data/index.json)에 기간 안 분할이 적혀 있으면 그 날짜(금액이 분할 전후 섞임) — 없거나 모르면 ""
function etfDivSplitIn(s, from, ref) {
  const meta = typeof indexInfo !== "undefined" && indexInfo && Array.isArray(indexInfo.tickers) ? indexInfo.tickers.find(t => t.sym === s) : null;
  const sp = meta && Array.isArray(meta.splits) ? meta.splits.find(x => x && x.date > from && x.date <= ref) : null;
  return sp ? sp.date : "";
}
// r(etfDivYear) · nav → 비율(%, 소수 둘째) | null
function etfDivPct(r, nav) { return r && r.n && nav > 0 ? Math.round(r.sum / nav * 10000) / 100 : null; }
if (typeof module !== "undefined") Object.assign(module.exports, { etfYearAgo, etfDivYear, etfDivSrc, etfDivPct });
function etfDivYearSection(s, d) {
  const j = CO_SDIV.state === "ok" ? CO_SDIV.j : null;
  if (CO_SDIV.state === "idle") coSdivLoad();
  if (CO_SDIV.state === "loading") return `<h3 class="etfh">최근 1년 분배금</h3><p class="cosoon">분배금 기록을 읽는 중…</p>`;
  const src = etfDivSrc(s, d, j); if (!src) return "";
  const r = etfDivYear(src.list, src.ref, src.coveredFrom); if (!r) return "";
  const head = `<h3 class="etfh">최근 1년 분배금 <small>${esc(r.from.slice(2))} 다음 날 ~ ${esc(r.ref.slice(2))}, 주당 · 세전</small></h3>`;
  if (!r.n) return head + `<p class="cosoon">이 기간 배당락 기록이 ${r.full ? "없습니다" : "이 자료에 없습니다(목록이 짧아 1년을 다 덮었는지 모름)"}.</p><p class="foot">출처: ${esc(src.src)}.</p>`;
  const spl = etfDivSplitIn(s, r.from, r.ref);
  const pct = spl ? null : etfDivPct(r, d.nav);
  let spTxt = "";
  if (pct != null && s !== "SPY") {
    const sp = ETF_STATE.d.SPY, ss = sp && typeof sp === "object" ? etfDivSrc("SPY", sp, j) : null, sr = ss ? etfDivYear(ss.list, ss.ref, ss.coveredFrom) : null, sp2 = sr && sr.full ? etfDivPct(sr, sp.nav) : null;
    if (sp2 != null) spTxt = `<small class="etfsv">SPY ${etfPct(sp2)} · ${r.full ? "" : "적어도 "}${etfPp(Math.round((pct - sp2) * 100) / 100)}</small>`;
  }
  const at = r.full ? "" : "적어도 ";
  const facts = `<dl class="rfacts cofacts etfcc"><div><dt>분배금 합</dt><dd><b class="num">${at}$${r.sum.toFixed(4)}</b><small class="etfsv">${r.n}번 · ${r.hits.map(x => `<span style="white-space:nowrap">${esc(x.ex.slice(2))}</span>`).join(" · ")}</small></dd></div>`
    + `<div><dt>NAV 대비</dt><dd>${pct == null ? `<span class="cosoon">${spl ? esc(spl) + " 분할이 기간 안에 있어 내지 않음" : "NAV 가 없어 내지 않음"}</span>` : `<b class="num">${at}${etfPct(pct)}</b>${spTxt}`}</dd></div></dl>`;
  const later = r.later.length ? ` 받은 날 뒤 배당락 예정 ${r.later.length}번(${r.later.map(x => esc(x.ex) + " $" + x.amt.toFixed(4)).join(" · ")})은 넣지 않았습니다.` : "";
  return head + facts
    + `<p class="foot">NAV 대비 = 분배금 합 ÷ NAV $${d.nav != null ? Number(d.nav).toFixed(2) : "–"}(이 ETF 파일 값, 기준일 출처에 없음) × 100. 지난 분배 기준이며 앞으로 받을 분배를 추정하지 않습니다.${r.full ? "" : " 분배 목록이 짧아 1년을 다 덮었는지 확인하지 못해 \"적어도\"로 적었습니다."}${later}${spTxt ? " 작은 글자 = SPY 의 같은 값과 차이(SPY 도 자기 받은 날 기준 1년)." : ""} 출처: ${esc(src.src)}.</p>`;
}
// ── 총보수로 빠지는 돈 어림(2027-01-01 01:10 개발 작업, 목록 6 ETF 정보 · 로드맵 R) ──
// 총보수(1년, %)만 보면 실제로 얼마인지 감이 오지 않아, 정해 둔 금액을 넣고 펀드 값이 그대로라고 할 때 1년 · 10년 동안 보수로 빠지는 돈을 셈한다.
// 셈: n년 뒤 남는 돈 = 금액 × (1 − 보수)^n, 빠진 돈 합 = 금액 − 남는 돈. 값 변화 · 분배금 · 매매 비용 · 세금은 넣지 않는다(추정 아님, 단순 셈).
const ETF_FEE_AMT = 10000, ETF_FEE_YEARS = [1, 10];
function etfFeeCost(er, amt, years) {   // er = 총보수 %(0.35), amt = 달러, years = 정수 → null | {cost, left}(센트 반올림)
  if (er == null || !isFinite(er) || er < 0 || er >= 100 || !(amt > 0) || !(years >= 1)) return null;
  const left = amt * Math.pow(1 - er / 100, years);
  return { cost: Math.round((amt - left) * 100) / 100, left: Math.round(left * 100) / 100 };
}
function etfFeeUsd(v) { return "$" + Number(v).toLocaleString("en-US", { minimumFractionDigits: v < 1000 ? 2 : 0, maximumFractionDigits: v < 1000 ? 2 : 0 }); }
function etfFeeSection(s, d) {
  const er = d && d.expense_ratio; if (etfFeeCost(er, ETF_FEE_AMT, 1) == null) return "";
  const sp = s !== "SPY" && ETF_STATE.d.SPY && typeof ETF_STATE.d.SPY === "object" ? ETF_STATE.d.SPY.expense_ratio : null;
  const cells = ETF_FEE_YEARS.map(n => {
    const a = etfFeeCost(er, ETF_FEE_AMT, n), b = sp != null ? etfFeeCost(sp, ETF_FEE_AMT, n) : null;
    const df = b ? Math.round((a.cost - b.cost) * 100) / 100 : null;
    const sv = b ? `<small class="etfsv">SPY ${etfFeeUsd(b.cost)} · ${df > 0 ? "+" : df < 0 ? "\u2212" : ""}${etfFeeUsd(Math.abs(df))}</small>` : "";
    return `<div><dt>${n === 1 ? "1년" : n + "년 합"}</dt><dd><b class="num">${etfFeeUsd(a.cost)}</b>${sv}</dd></div>`;
  }).join("");
  const lev = d.leverage && d.leverage !== 1;
  return `<h3 class="etfh">총보수로 빠지는 돈 <small>${etfFeeUsd(ETF_FEE_AMT)} 넣고 값이 그대로라면 · 어림</small></h3><dl class="rfacts cofacts etfcc">${cells}</dl>`
    + `<p class="foot">셈: 남는 돈 = ${etfFeeUsd(ETF_FEE_AMT)} × (1 − 총보수 ${etfPct(er)})^년수, 빠진 돈 = 넣은 돈 − 남는 돈. 펀드 값 변화 · 분배금 · 매매 비용 · 세금은 넣지 않은 단순 셈이며, 보수는 펀드 값에서 날마다 조금씩 빠져 등락률에 이미 들어 있습니다(따로 내는 돈이 아님).${lev ? " 레버리지 ETF 는 총보수 말고도 스왑 · 차입 비용이 펀드 값에 따로 들 수 있어 이 셈보다 비용이 클 수 있습니다." : ""}${sp != null ? ` 작은 글자 = SPY(총보수 ${etfPct(sp)})의 같은 셈과 차이.` : ""} 총보수 출처: ${esc(d.source || "–")}.</p>`;
}
if (typeof module !== "undefined") Object.assign(module.exports, { etfFeeCost, etfFeeUsd });
// ── 거래 활발도 · 운용자산 대비 거래대금(2027-01-01 01:52 개발 작업, 목록 6 ETF 정보 · 로드맵 R) ──
// ETF 정보에는 운용자산만 있고 하루에 얼마나 사고팔리는지(사고팔기 쉬운지)는 시장 탐색 목록에서 따로 봐야 했다.
// 값 = 시세 요약(market_snapshot.json)의 그날 거래대금(dv_m, 종가 × 거래량 근사) · 20거래일 평균 거래량 × 그날 종가(어림),
// 운용자산 대비 % = 거래대금 ÷ 운용자산 × 100. 운용자산은 ETF 파일을 받은 날 값이라 시세 요약 날짜와 하루 이틀 다를 수 있다(어림, 예측 아님).
// q(시세 요약 한 종목) · aum(달러) → null | {dv, dv20, pct, pct20}  (dv · dv20 달러, pct 소수 둘째 자리)
function etfLiqOf(q, aum) {
  if (!q || q.check || !isFinite(aum) || aum <= 0) return null;
  const dv = q.dv_m != null && isFinite(q.dv_m) && q.dv_m >= 0 ? q.dv_m * 1e6 : null;
  const dv20 = q.v20 != null && q.c != null && isFinite(q.v20) && isFinite(q.c) && q.v20 >= 0 && q.c > 0 ? q.v20 * q.c : null;
  if (dv == null && dv20 == null) return null;
  const pc = v => (v == null ? null : Math.round(v / aum * 10000) / 100);
  return { dv, dv20, pct: pc(dv), pct20: pc(dv20) };
}
function etfLiqSection(s, d) {
  const snapOk = typeof X !== "undefined" && X.snapState === "ok" && X.snap && X.snap.items;
  if (!snapOk || !d) return "";
  const me = etfLiqOf(X.snap.items[s], d.aum); if (!me) return "";
  const sp = s !== "SPY" && ETF_STATE.d.SPY && typeof ETF_STATE.d.SPY === "object" ? etfLiqOf(X.snap.items.SPY, ETF_STATE.d.SPY.aum) : null;
  const ppTone = df => (df >= 5 ? " etfsvu" : df <= -5 ? " etfsvd" : "");
  const cell = (dt, v, o) => `<div><dt>${dt}</dt><dd><b class="num">${etfUsd(v)}</b>${sp && o != null ? `<small class="etfsv">SPY ${etfUsd(o)}</small>` : ""}</dd></div>`;
  const pcell = (dt, v, o) => { const df = v != null && o != null ? Math.round((v - o) * 100) / 100 : null;
    return `<div><dt>${dt}</dt><dd><b class="num">${etfPct(v)}</b>${sp && o != null ? `<small class="etfsv${df == null ? "" : ppTone(df)}">SPY ${etfPct(o)}${df == null ? "" : " · " + etfPp(df)}</small>` : ""}</dd></div>`; };
  const day = X.snap.as_of.slice(5).replace("-", "/");
  const cells = cell("그날 거래대금", me.dv, sp && sp.dv) + cell("20거래일 평균 어림", me.dv20, sp && sp.dv20)
    + pcell("운용자산 대비 (그날)", me.pct, sp && sp.pct) + pcell("운용자산 대비 (20일 평균)", me.pct20, sp && sp.pct20);
  return `<h3 class="etfh">거래 활발도 <small>${esc(day)} 종가 기준 · 하루에 얼마나 사고팔리나</small></h3><dl class="rfacts cofacts etfcc">${cells}</dl>`
    + `<p class="foot">그날 거래대금 = 시세 요약의 종가 × 거래량(근사, ${esc(day)}). 20거래일 평균 어림 = 직전 20거래일 평균 거래량 × 그날 종가. 운용자산 대비 = 거래대금 ÷ 운용자산(${etfUsd(d.aum)}, ETF 자료 ${esc(d.fetched_utc || "–")} UTC 받음) × 100 — 날짜가 서로 하루 이틀 달라 어림입니다. 거래대금이 클수록 보통 사고팔 때 호가 차이가 작지만, 실제 호가 차이(스프레드)는 이 화면에 없습니다.${sp ? " 작은 글자 = 같은 셈의 SPY 값(퍼센트 칸은 차이 %p, 5%p 이상 많으면 파랑 · 적으면 노랑)." : ""} 거래량은 Alpaca 통합(SIP) 집계라 다른 출처와 몇 % 다를 수 있습니다. 지난 거래 기록일 뿐 매수 · 매도 신호가 아닙니다.</p>`;
}
if (typeof module !== "undefined") Object.assign(module.exports, { etfLiqOf });
// ── 상위 보유 종목의 최근 움직임 · 어림 기여(2027-01-01 01:32 개발 작업, 목록 6 ETF 정보 · 로드맵 R) ──
// "비중 큰 보유 항목"은 비중만 있어, 최근 ETF 가 오르내린 것이 어느 회사 때문인지 차트를 하나씩 열어 봐야 했다.
// 값 = 시세 요약(market_snapshot.json)의 전일 · 5 · 21거래일 등락률을 옮겨 적고, 어림 기여 = 비중 × 등락률 ÷ 100(%p).
// 비중은 ETF 파일을 받은 날 값이라 기간 시작 때 비중과 다를 수 있고, 배당 · 환율 · 보수는 넣지 않은 단순 곱이다(어림, 예측 아님).
// 티커가 하나로 정해진 주식 항목만(etfHoldSyms 결과 1개), 시세 요약에 값이 있고 check(40% 이상 변동 확인 필요) 아닌 것만 쓴다.
const ETF_MV_K = [["chg", "전일"], ["r5", "5거래일"], ["r21", "21거래일"]];
// top(ETF 파일 top) · map(etfSymMap) · snap(시세 요약 items) → null | {rows:[{name, sym, w, v:{chg,r5,r21}, c:{…}}], sum:{k:{c, w, n}}, skip}
function etfMoveOf(top, map, snap) {
  if (!Array.isArray(top) || !map || !snap) return null;
  const rows = []; let skip = 0;
  top.forEach(h => {
    if (!h || etfKind(h.name) !== "stock" || !isFinite(h.w)) return;
    const syms = etfHoldSyms(h, map), q = syms.length === 1 ? snap[syms[0]] : null;
    if (!q || q.check) { skip++; return; }
    const v = {}, c = {};
    ETF_MV_K.forEach(([k]) => { const r = q[k]; v[k] = r != null && isFinite(r) ? r : null; c[k] = v[k] == null ? null : Math.round(h.w * v[k]) / 100; });
    rows.push({ name: h.name, sym: syms[0], w: h.w, v, c });
  });
  if (!rows.length) return null;
  const sum = {};
  ETF_MV_K.forEach(([k]) => { const ok = rows.filter(r => r.c[k] != null); sum[k] = ok.length ? { c: Math.round(ok.reduce((a, r) => a + r.c[k], 0) * 100) / 100, w: Math.round(ok.reduce((a, r) => a + r.w, 0) * 100) / 100, n: ok.length } : null; });
  return { rows, sum, skip };
}
function etfMvPc(v) { return v == null || !isFinite(v) ? "–" : (v > 0 ? "+" : v < 0 ? "\u2212" : "") + Math.abs(v).toFixed(2) + "%"; }
function etfMoveSection(s, d, smap) {
  const snapOk = typeof X !== "undefined" && X.snapState === "ok" && X.snap && X.snap.items;
  if (!snapOk || !d) return "";
  const m = etfMoveOf(d.top, smap, X.snap.items); if (!m) return "";
  const tone = v => (v > 0 ? "up" : v < 0 ? "down" : "");
  const cell = (v, c) => `<td class="num ${tone(v)}">${etfMvPc(v)}${c == null ? "" : `<small>≈ ${etfPp(c)}</small>`}</td>`;
  const body = m.rows.map(r => `<tr><td><button type="button" class="etftk" data-co-open="${esc(r.sym)}">${esc(r.sym)}</button><small>비중 ${etfPct(r.w)}</small></td>${ETF_MV_K.map(([k]) => cell(r.v[k], r.c[k])).join("")}</tr>`).join("");
  const me = X.snap.items[s] && !X.snap.items[s].check ? X.snap.items[s] : null;
  const sumRow = `<tr><td><b>위 ${m.rows.length}곳 합</b><small>어림 기여</small></td>${ETF_MV_K.map(([k]) => { const x = m.sum[k]; return `<td class="num ${x ? tone(x.c) : ""}"><b>${x ? etfPp(x.c) : "–"}</b>${x ? `<small>비중 ${etfPct(x.w)}</small>` : ""}</td>`; }).join("")}</tr>`;
  const meRow = me ? `<tr><td><b>${esc(s)} 자체</b><small>실제 등락률</small></td>${ETF_MV_K.map(([k]) => `<td class="num ${tone(me[k])}"><b>${etfMvPc(me[k])}</b></td>`).join("")}</tr>` : "";
  const day = X.snap.as_of.slice(5).replace("-", "/"), from = Object.values(X.snap.items).map(q => q && q.r21_from).find(Boolean);
  const lev = d.leverage && d.leverage !== 1;
  return `<h3 class="etfh">상위 보유 종목의 최근 움직임 <small>${esc(day)} 종가 기준 · 어림 기여</small></h3>`
    + `<div class="tbl fintbl etfmv"><table aria-label="상위 보유 종목 최근 등락률과 어림 기여"><thead><tr><th>종목</th>${ETF_MV_K.map(([, n]) => `<th>${n}</th>`).join("")}</tr></thead><tbody>${body}${sumRow}${meRow}</tbody></table></div>`
    + `<p class="foot">큰 글자 = 그 회사 주가 등락률(시세 요약, ${esc(day)} 종가${from ? ", 21거래일은 " + esc(from.slice(5).replace("-", "/")) + " 종가부터" : ""}). 작은 글자 ≈ 비중 × 등락률 ÷ 100 — ETF 값을 몇 %p 움직였을지 어림한 몫입니다. 비중은 ETF 자료를 받은 날(${esc(d.fetched_utc || "–")} UTC) 값이라 기간 시작 때와 다를 수 있고, 배당 · 환율 · 보수는 넣지 않았습니다. 그래서 합과 ETF 실제 등락률은 맞지 않는 것이 보통이며, 나머지 차이는 위 목록 밖 종목 몫과 어림 오차입니다.${m.skip ? ` 티커를 하나로 정하지 못했거나 시세 요약에 없는 ${m.skip}곳은 뺐습니다.` : ""}${lev ? " 레버리지 ETF 는 하루 배수로 움직여 이 단순 곱과 더 다릅니다." : ""} 지난 움직임일 뿐 앞으로의 등락이나 매수 · 매도 신호가 아닙니다.</p>`;
}
if (typeof module !== "undefined") Object.assign(module.exports, { etfMoveOf, etfMvPc });
// ── 이 종목을 담은 ETF 들의 최근 등락과 이 종목 어림 몫 (2027-01-01 16:10 개발 작업, 목록 6 ETF 정보 · 3 종목 비교 · 로드맵 O · R 보강) ──
// "이 종목을 담은 ETF" 목록은 비중 · 순위만 있어, 그 ETF 들이 최근 얼마나 움직였고 그중 이 종목이 몇 %p 를 보탰는지는 ETF 를 하나씩 열어 봐야 했다.
// 값 = 시세 요약(market_snapshot.json)의 ETF 자체 전일 · 5 · 21거래일 등락률, 이 종목 어림 몫 = 비중 × 이 종목 등락률 ÷ 100(%p — etfMoveOf 와 같은 셈),
// 나머지 = ETF 등락률 − 이 종목 몫(그 밖 보유 항목 몫 + 어림 오차). 비중은 ETF 파일을 받은 날 값, 배당 · 보수 · 환율 넣지 않은 단순 곱(어림, 예측 아님).
// 이 종목이나 ETF 가 시세 요약에 없거나 check(40% 이상 변동 확인 필요)면 그 줄 값 대신 까닭.
// found(etfHeldBy 의 found) · snap(시세 요약 items) · sym → {me, why, rows:[{etf, w, rank, e:{k}, c:{k}, rest:{k}, why}]}
function etfHeldMoveOf(sym, found, snap) {
  if (!Array.isArray(found) || !found.length || !snap) return null;
  const q = snap[sym], me = q && !q.check ? q : null;
  const why = !q ? "시세 요약에 없음" : q.check ? "확인 필요(40% 이상 변동)" : null;
  const rows = found.map(f => {
    const eq = snap[f.etf], row = { etf: f.etf, w: f.w, rank: f.rank, e: {}, c: {}, rest: {}, why: null };
    if (!eq) row.why = "ETF 가 시세 요약에 없음"; else if (eq.check) row.why = "ETF 확인 필요(40% 이상 변동)";
    ETF_MV_K.forEach(([k]) => {
      const e = eq && !eq.check && eq[k] != null && isFinite(eq[k]) ? eq[k] : null;
      const c = me && me[k] != null && isFinite(me[k]) && isFinite(f.w) ? Math.round(f.w * me[k]) / 100 : null;
      row.e[k] = e; row.c[k] = c; row.rest[k] = e != null && c != null ? Math.round((e - c) * 100) / 100 : null;
    });
    return row;
  });
  return { me, why, rows };
}
function etfHeldMoveSection(s, found, etfs) {
  const snapOk = typeof X !== "undefined" && X.snapState === "ok" && X.snap && X.snap.items;
  if (!Array.isArray(found) || !found.length) return "";
  const head = `<h3 class="etfh etfhmh">이 종목을 담은 ETF 들의 최근 등락과 이 종목 몫 <small>${snapOk ? esc(X.snap.as_of.slice(5).replace("-", "/")) + " 종가 기준 · 어림" : "시세 요약"}</small></h3>`;
  if (!snapOk) return head + `<p class="cosoon">${typeof X !== "undefined" && X.snapState === "failed" ? "시세 요약 파일을 읽지 못해 ETF 등락을 보일 수 없습니다." : "시세 요약을 불러오는 중…"}</p>`;
  const m = etfHeldMoveOf(s, found, X.snap.items); if (!m) return "";
  const tone = v => (v > 0 ? "up" : v < 0 ? "down" : "");
  const cell = (r, k) => r.why ? "" : `<td class="num ${tone(r.e[k])}">${etfMvPc(r.e[k])}${r.c[k] == null ? "" : `<small style="white-space:nowrap">≈ ${etfPp(r.c[k])}</small>`}${r.rest[k] == null ? "" : `<small style="white-space:nowrap;opacity:.7">${etfPp(r.rest[k])}</small>`}</td>`;
  const body = m.rows.map(r => `<tr><td><button type="button" class="etftk" data-co-open="${esc(r.etf)}">${esc(r.etf)}</button><small>비중 ${etfPct(r.w)} · ${r.rank}위</small></td>${r.why ? `<td colspan="${ETF_MV_K.length}"><span class="conone">${esc(r.why)}</span></td>` : ETF_MV_K.map(([k]) => cell(r, k)).join("")}</tr>`).join("");
  const meRow = m.me ? `<tr><td><b>${esc(s)} 자체</b><small>실제 등락률</small></td>${ETF_MV_K.map(([k]) => `<td class="num ${tone(m.me[k])}"><b>${etfMvPc(m.me[k])}</b></td>`).join("")}</tr>` : "";
  const lev = m.rows.filter(r => etfs && etfs[r.etf] && etfs[r.etf].leverage && etfs[r.etf].leverage !== 1).map(r => r.etf);
  const from = Object.values(X.snap.items).map(q => q && q.r21_from).find(Boolean), day = X.snap.as_of.slice(5).replace("-", "/");
  return head
    + (m.why ? `<p class="cosoon">${esc(s)} 값: <span class="conone">${esc(m.why)}</span> — ETF 등락만 보이고 이 종목 몫은 셈하지 않았습니다.</p>` : "")
    + `<p class="cosoon etfhml">칸마다 큰 글자 = ETF 등락률 · 가운데 "≈" = 이 종목(${esc(s)})이 보탠 어림 몫 · 아래 흐린 글자 = 나머지(그 밖 보유 항목 몫 + 어림 오차)</p>`
    + `<div class="tbl fintbl etfmv etfhm"><table aria-label="이 종목을 담은 ETF 들의 최근 등락률과 이 종목 어림 몫"><thead><tr><th>ETF</th>${ETF_MV_K.map(([, n]) => `<th>${n}</th>`).join("")}</tr></thead><tbody>${body}${meRow}</tbody></table></div>`
    + `<p class="foot">큰 글자 = 그 ETF 자체 등락률(시세 요약, ${esc(day)} 종가${from ? ", 21거래일은 " + esc(from.slice(5).replace("-", "/")) + " 종가부터" : ""}). "≈" = 비중 × ${esc(s)} 등락률 ÷ 100 — ETF 값을 몇 %p 움직였을지 어림한 몫(ETF 정보 "상위 보유 종목의 최근 움직임"과 같은 셈). 나머지 = ETF 등락률 − 이 종목 몫으로, 다른 보유 항목 몫과 어림 오차가 섞인 값입니다. 비중은 ETF 자료를 받은 날 값이라 기간 시작 때와 다를 수 있고, 배당 · 보수 · 환율은 넣지 않았습니다.${lev.length ? " " + esc(lev.join("·")) + "는 레버리지 ETF 라 하루 배수로 움직여 이 단순 곱과 더 다릅니다." : ""} 지난 움직임일 뿐 앞으로의 등락이나 매수 · 매도 신호가 아닙니다.</p>`;
}
if (typeof module !== "undefined") Object.assign(module.exports, { etfHeldMoveOf, etfHeldMoveSection });
// ── 이 종목을 담은 ETF 한눈 요약 (2027-01-01 16:31 개발 작업, 후보 6 · 9 · 로드맵 R 보강) ──
// "이 종목을 담은 ETF" 큰 칸(h2) 바로 아래 상자. ① 담은 곳 수 · 비중 가장 큰 곳 · 1위로 담은 곳 ② 기간(전일 · 5 · 21거래일)마다 이 종목 어림 몫이 가장 큰(절댓값) ETF 와 그 ETF 등락률.
// 새 셈 없음 — etfHeldBy 의 found(비중 · 순위)와 etfHeldMoveOf 의 c · e 를 그대로 고른다. "자세히" → 접힌 "최근 등락과 이 종목 몫" 칸을 펼쳐 그 자리로. 평가 · 전망 · 추천 아님.
const ETF_HSUM_GO = { mv: "이 종목을 담은 ETF 들의 최근 등락과 이 종목 몫" };
// sym · found([{etf, w, rank}]) · snap(시세 요약 items | null) → null | {n, top{etf,w,rank}, first[etf], lines:[{id:"held"}, {id:"mv", why?, k:{chg|r5|r21: null | {etf, e, c, w}}}]}
function etfHeldSumOf(sym, found, snap) {
  if (!Array.isArray(found) || !found.length) return null;
  let top = null; found.forEach(f => { if (isFinite(f.w) && (!top || f.w > top.w)) top = f; });
  const first = found.filter(f => f.rank === 1).map(f => f.etf);
  const out = { n: found.length, top: top ? { etf: top.etf, w: top.w, rank: top.rank } : null, first, lines: [{ id: "held" }] };
  if (!snap) return out;
  const m = etfHeldMoveOf(sym, found, snap); if (!m) return out;
  if (m.why) { out.lines.push({ id: "mv", why: m.why }); return out; }
  const k = {};
  ETF_MV_K.forEach(([key]) => {
    let best = null;
    m.rows.forEach(r => { if (r.why || r.c[key] == null || r.e[key] == null) return; if (!best || Math.abs(r.c[key]) > Math.abs(best.c)) best = { etf: r.etf, e: r.e[key], c: r.c[key], w: r.w }; });
    k[key] = best;
  });
  out.lines.push(ETF_MV_K.some(([key]) => k[key]) ? { id: "mv", k } : { id: "mv", why: "견줄 ETF 등락 값 없음" });
  return out;
}
function etfHeldSumSection(s, found) {
  const snap = typeof X !== "undefined" && X.snapState === "ok" && X.snap && X.snap.items ? X.snap.items : null;
  const o = etfHeldSumOf(s, found, snap); if (!o) return "";
  const tone = v => (v == null ? "" : v < 0 ? "down" : v > 0 ? "up" : "");
  const sv = t => `<small>${t}</small>`;
  const day = snap && X.snap.as_of ? esc(X.snap.as_of.slice(5).replace("-", "/")) + " 종가 기준" : "";
  const txt = L => {
    if (L.id === "held") return `<b>${o.n}곳</b>` + (o.top ? ` · 비중 가장 큰 곳 <b>${esc(o.top.etf)} ${etfPct(o.top.w)}</b>(${o.top.rank}위)` : "")
      + sv(o.first.length ? `이 종목이 가장 큰 보유 항목(1위)인 곳: ${o.first.map(esc).join(" · ")}` : "어느 ETF 에서도 가장 큰 보유 항목(1위)은 아님");
    if (L.why) return `<span class="conone">${esc(L.why)}</span>`;
    return ETF_MV_K.map(([key, nm]) => { const b = L.k[key]; return b ? `${nm} <b>${esc(b.etf)}</b> <span class="${tone(b.e)}">${etfMvPc(b.e)}</span> 중 ≈ <b class="${tone(b.c)}">${etfPp(b.c)}</b>` : `${nm} –`; }).join("<br>")
      + sv(`기간마다 이 종목 몫(비중 × 등락률 ÷ 100)이 가장 큰 곳 · ${day} · 어림`);
  };
  const name = { held: "담은 곳", mv: "이 종목 몫이 가장 큰 ETF" };
  const li = o.lines.map(L => `<li><span class="finsumk">${name[L.id]}</span><span class="finsumv">${txt(L)}</span>${ETF_HSUM_GO[L.id] ? `<button type="button" class="finsumgo" data-etfhsum="${L.id}" aria-label="${esc(ETF_HSUM_GO[L.id])} 칸 펼쳐 보기">자세히</button>` : ""}</li>`).join("");
  const wait = !snap ? (typeof X !== "undefined" && X.snapState === "failed" ? " 시세 요약 파일을 읽지 못해 몫 줄은 없습니다." : " 시세 요약을 읽는 중이면 몫 줄은 다 읽은 뒤 생깁니다.") : "";
  return `<div class="finsum etfhsum" role="group" aria-label="이 종목을 담은 ETF 한눈 요약"><p class="finsumh"><b>한눈 요약</b> <small>아래 목록 · 접힌 등락 칸 숫자 모음 · "자세히"를 누르면 그 칸이 펼쳐짐</small></p><ul>${li}</ul>`
    + `<p class="foot">아래 목록 · 등락 칸과 같은 값입니다(새 셈 없음). 비중은 ETF 자료를 받은 날 값이고 몫은 어림입니다.${wait} 지난 숫자를 모은 것이며 좋다 · 나쁘다는 평가 · 전망 · 매수 · 매도 추천이 아닙니다.</p></div>`;
}
function etfHsumGo(id) {
  const want = ETF_HSUM_GO[id], box = typeof document !== "undefined" ? document.getElementById("xCoView") : null; if (!want || !box) return;
  const own = h => { let t = ""; h.childNodes.forEach(n => { if (n.nodeType === 3 || (n.nodeType === 1 && !/^(SMALL|BUTTON|A)$/.test(n.tagName))) t += n.textContent; }); return t.replace(/\s+/g, " ").trim(); };
  const h = Array.from(box.querySelectorAll("h3")).find(x => own(x) === want); if (!h) return;
  if (h.getAttribute("aria-expanded") === "false") h.click();
  const bar = document.getElementById("coJump"), off = bar && !bar.hidden ? bar.offsetHeight : 0;
  const y = Math.max(0, Math.round(scrollY + h.getBoundingClientRect().top - off - 6));
  try { scrollTo({ top: y, behavior: "smooth" }); } catch (e) { scrollTo(0, y); }
  try { h.focus({ preventScroll: true }); } catch (e) { /* 자리만 옮김 */ }
}
if (typeof module !== "undefined" && module.exports) Object.assign(module.exports, { ETF_HSUM_GO, etfHeldSumOf, etfHeldSumSection, etfHsumGo });
// ── ETF 정보 한눈 요약 (2027-01-01 14:50 개발 작업, 후보 6 · 9 · 로드맵 R 보강) ──
// ETF 정보 아래 작은 칸(h3)이 많아 휴대폰에서는 접혀 있다(cosub.js). 자주 보는 여섯 칸의 맨 위 숫자를 기본 정보 바로 아래 한 상자에 모아 늘 보이게 하고,
// 줄마다 "자세히" 단추로 그 작은 칸을 펼쳐 그 자리로 간다. 새 셈은 없다 — 시세 요약 값 · etfConcOf · etfFeeCost · etfLiqOf · etfDivSrc/etfDivYear/etfDivPct · 섹터 파일 값을 그대로 쓴다.
// 상자는 재무 한눈 요약과 같은 꼴(class finsum — CSS 같이 씀)이고 h3 가 아니라 접히지 않는다. 평가 · 전망 · 추천 아님.
const ETF_SUM_GO = { move: "상위 보유 종목의 최근 움직임", conc: "쏠림 정도", fee: "총보수로 빠지는 돈", liq: "거래 활발도", div: "최근 1년 분배금", sec: "섹터 비중" };
// s · d(ETF 파일) · snap(시세 요약 {as_of, items} | null) · spy(SPY ETF 파일 | null) · divj(etf_dividends.json | null) · splitDay(기간 안 분할 날짜 찾기 함수 | null)
//  → null | {lines:[{id, …} | {id, why}]}
function etfSumOf(s, d, snap, spy, divj, splitDay) {
  if (!d || typeof d !== "object") return null;
  const sp = s !== "SPY" && spy && typeof spy === "object" ? spy : null, it = snap && snap.items ? snap.items : null, lines = [];
  // ① 이 ETF 자체 등락(시세 요약)
  const q = it ? it[s] : null;
  if (q && !q.check && ETF_MV_K.some(([k]) => q[k] != null && isFinite(q[k]))) {
    const o = sp && it.SPY && !it.SPY.check ? it.SPY : null;
    lines.push({ id: "move", day: snap.as_of || "", items: ETF_MV_K.map(([k, n]) => [n, q[k] != null && isFinite(q[k]) ? q[k] : null, o && o[k] != null && isFinite(o[k]) ? o[k] : null]) });
  } else if (it) lines.push({ id: "move", why: q && q.check ? "시세 요약에서 확인 필요로 표시된 종목(큰 변동)이라 옮겨 적지 않음" : "시세 요약에 이 ETF 값이 없음" });
  // ② 쏠림(가장 큰 n — 보통 상위 10개)
  const c = etfConcOf(d.top);
  if (c) { const x = c.k[c.k.length - 1], sc = sp ? etfConcOf(sp.top) : null, o = sc ? sc.k.find(y => y.n === x.n) : null; lines.push({ id: "conc", n: x.n, w: x.w, spy: o ? o.w : null }); }
  else if (Array.isArray(d.top) && d.top.length) lines.push({ id: "conc", why: "비중 큰 항목에 스왑 · 현금이 섞여 주식 쏠림을 내지 않음" });
  // ③ 총보수
  const f = etfFeeCost(d.expense_ratio, ETF_FEE_AMT, 1);
  if (f) lines.push({ id: "fee", er: d.expense_ratio, cost: f.cost, spy: sp && sp.expense_ratio != null && isFinite(sp.expense_ratio) ? sp.expense_ratio : null, lev: !!(d.leverage && d.leverage !== 1) });
  // ④ 거래 활발도(20거래일 평균 어림 · 운용자산 대비)
  if (it) {
    const l = etfLiqOf(q, d.aum);
    if (l) { const o = sp ? etfLiqOf(it.SPY, sp.aum) : null; lines.push({ id: "liq", day: snap.as_of || "", dv: l.dv, dv20: l.dv20, pct20: l.pct20, spy: o ? o.pct20 : null }); }
  }
  // ⑤ 최근 1년 분배금 NAV 대비
  const src = etfDivSrc(s, d, divj), r = src ? etfDivYear(src.list, src.ref, src.coveredFrom) : null;
  if (r) {
    const spl = r.n && typeof splitDay === "function" ? splitDay(s, r.from, r.ref) : "";
    if (!r.n) lines.push({ id: "div", n: 0, full: r.full });
    else if (spl) lines.push({ id: "div", why: spl + " 분할이 기간 안에 있어 NAV 대비를 내지 않음" });
    else { const pct = etfDivPct(r, d.nav); lines.push(pct == null ? { id: "div", why: "NAV 가 없어 내지 않음" } : { id: "div", n: r.n, sum: r.sum, pct, full: r.full }); }
  }
  // ⑥ 가장 큰 섹터
  const secs = Array.isArray(d.sectors) ? d.sectors.filter(x => x && x.name && isFinite(x.w)) : [];
  if (secs.length) {
    const top = secs.slice().sort((a, b) => b.w - a.w)[0], so = sp && Array.isArray(sp.sectors) ? sp.sectors.find(x => x && String(x.name) === String(top.name) && isFinite(x.w)) : null;
    lines.push({ id: "sec", name: String(top.name), w: Number(top.w), spy: sp ? (so ? Number(so.w) : 0) : null, n: secs.length });
  }
  return lines.length ? { lines } : null;
}
// ETF 정보 기본 정보 바로 아래 "한눈 요약" 상자(HTML 글자)
function etfSumSection(s, d) {
  const snap = typeof X !== "undefined" && X.snapState === "ok" && X.snap && X.snap.items ? X.snap : null;
  const spy = ETF_STATE.d.SPY && typeof ETF_STATE.d.SPY === "object" ? ETF_STATE.d.SPY : null;
  const divj = typeof CO_SDIV !== "undefined" && CO_SDIV.state === "ok" ? CO_SDIV.j : null;
  const o = etfSumOf(s, d, snap, spy, divj, typeof etfDivSplitIn === "function" ? etfDivSplitIn : null); if (!o) return "";
  const tone = v => (v == null ? "" : v < 0 ? "down" : v > 0 ? "up" : "");
  const sv = t => `<small>${t}</small>`, day = v => (v ? esc(String(v).slice(5).replace("-", "/")) : "");
  const txt = L => {
    if (L.why) return `<span class="conone">${esc(L.why)}</span>`;
    if (L.id === "move") return L.items.map(([n, v]) => `${n} <b class="${tone(v)}">${etfMvPc(v)}</b>`).join(" · ")
      + (L.items.some(x => x[2] != null) ? sv("SPY " + L.items.map(([n, , o]) => n + " " + etfMvPc(o)).join(" · ")) : "") + sv(`${day(L.day)} 종가 기준 · 이 ETF 자체 등락률`);
    if (L.id === "conc") return `${L.n === 1 ? "1위 한 종목" : "상위 " + L.n + "개"} 비중 합 <b>${etfPct(L.w)}</b>` + (L.spy != null ? sv(`SPY ${etfPct(L.spy)} · ${etfPp(Math.round((L.w - L.spy) * 100) / 100)}`) : "");
    if (L.id === "fee") return `총보수 <b>${etfPct(L.er)}</b> · ${etfFeeUsd(ETF_FEE_AMT)} 넣으면 1년 약 <b>${etfFeeUsd(L.cost)}</b>` + sv((L.spy != null ? `SPY 총보수 ${etfPct(L.spy)} · ` : "") + "값이 그대로라면 · 어림" + (L.lev ? " · 레버리지 ETF 는 스왑 · 차입 비용이 따로 들 수 있음" : ""));
    if (L.id === "liq") return `20거래일 평균 어림 <b>${etfUsd(L.dv20)}</b> · 운용자산 대비 <b>${etfPct(L.pct20)}</b>` + sv((L.spy != null ? `SPY 운용자산 대비 ${etfPct(L.spy)} · ` : "") + `${day(L.day)} 종가 기준 · 그날 ${etfUsd(L.dv)}`);
    if (L.id === "div") return !L.n ? `<span class="conone">최근 1년 배당락 기록 ${L.full ? "없음" : "이 자료에 없음(1년을 다 덮었는지 모름)"}</span>` : `NAV 대비 <b>${L.full ? "" : "적어도 "}${etfPct(L.pct)}</b> · 주당 $${L.sum.toFixed(4)}(${L.n}번)` + sv("지난 1년 배당락 기준 · 세전 · 앞으로 받을 분배 추정 아님");
    if (L.id === "sec") return `가장 큰 섹터 <b>${esc(L.name)} ${etfPct(L.w)}</b>` + sv((L.spy != null ? `SPY 같은 섹터 ${etfPct(L.spy)} · ${etfPp(Math.round((L.w - L.spy) * 100) / 100)} · ` : "") + `섹터 ${L.n}개로 나뉨(출처 분류)`);
    return "";
  };
  const name = { move: "최근 등락", conc: "쏠림", fee: "비용", liq: "거래 활발도", div: "분배금", sec: "섹터" };
  const li = o.lines.map(L => `<li><span class="finsumk">${name[L.id]}</span><span class="finsumv">${txt(L)}</span><button type="button" class="finsumgo" data-etfsum="${L.id}" aria-label="${esc(ETF_SUM_GO[L.id])} 칸 펼쳐 보기">자세히</button></li>`).join("");
  return `<div class="finsum etfsum" role="group" aria-label="ETF 한눈 요약"><p class="finsumh"><b>한눈 요약</b> <small>아래 작은 칸 맨 위 숫자 모음 · "자세히"를 누르면 그 칸이 펼쳐짐</small></p><ul>${li}</ul>`
    + `<p class="foot">위 기본 정보 · 아래 작은 칸과 같은 파일 값으로 같은 셈을 한 것입니다(새 셈 없음). 작은 글자의 SPY 는 S&amp;P 500 ETF 의 같은 값입니다. 지난 숫자를 모은 것이며 좋다 · 나쁘다는 평가 · 전망 · 매수 · 매도 추천이 아닙니다.</p></div>`;
}
// "자세히" → 그 작은 칸 제목(h3)을 찾아 접혀 있으면 펼치고 바로가기 줄 높이만큼 띄워 그 자리로 간다(finSumGo 와 같은 방식, 제목표만 다름)
function etfSumGo(id) {
  const want = ETF_SUM_GO[id], box = typeof document !== "undefined" ? document.getElementById("xCoView") : null; if (!want || !box) return;
  const own = h => { let t = ""; h.childNodes.forEach(n => { if (n.nodeType === 3 || (n.nodeType === 1 && !/^(SMALL|BUTTON|A)$/.test(n.tagName))) t += n.textContent; }); return t.replace(/\s+/g, " ").trim(); };
  const h = Array.from(box.querySelectorAll("h3")).find(x => own(x) === want); if (!h) return;
  if (h.getAttribute("aria-expanded") === "false") h.click();
  const bar = document.getElementById("coJump"), off = bar && !bar.hidden ? bar.offsetHeight : 0;
  const y = Math.max(0, Math.round(scrollY + h.getBoundingClientRect().top - off - 6));
  try { scrollTo({ top: y, behavior: "smooth" }); } catch (e) { scrollTo(0, y); }
  try { h.focus({ preventScroll: true }); } catch (e) { /* 자리만 옮김 */ }
}
if (typeof module !== "undefined") Object.assign(module.exports, { ETF_SUM_GO, etfSumOf, etfSumSection, etfSumGo });
// 기업 정보 화면의 "ETF 구성" 칸(HTML 글자). ETF 가 아니고 자료도 없으면 비운다
function etfSection(s, isEtf) {
  const d = ETF_STATE.d[s], listed = ETF_STATE.idxState === "ok" && ETF_STATE.idx.list.includes(s);
  const head = sub => `<h2 class="dsh">ETF 구성${sub ? " <small>" + sub + "</small>" : ""}</h2>`;
  if (!isEtf && !listed) return "";
  if (ETF_STATE.idxState === "loading" || ETF_STATE.idxState === "idle" || d === "loading" || (listed && !d)) return head("") + `<p class="cosoon">ETF 구성 자료를 불러오는 중…</p>`;
  if (ETF_STATE.idxState === "failed" || d === "failed") return head("") + `<p class="cosoon">ETF 구성 자료 파일을 읽지 못했습니다. 페이지를 다시 열어 주세요.</p>`;
  if (!d) return head("") + `<p class="cosoon">이 ETF 의 구성 종목·보수 자료는 아직 수집 전입니다. 지금은 ${ETF_STATE.idx.list.length}개(${esc(ETF_STATE.idx.list.join(" · "))})만 있습니다.</p>`;
  const fact = (k, v) => `<div><dt>${k}</dt><dd>${v}</dd></div>`;
  const lev = d.leverage && d.leverage !== 1;
  const kindTxt = lev ? `<b>하루 ${d.leverage}배 레버리지</b>` : "지수 추종";
  const shape = `<p class="cosoon etfnote${lev ? " warn" : ""}">${kindTxt} · 따라가는 대상: ${esc(d.target || "–")}<br><span>${esc(d.target_note || "")}</span></p>`;
  const facts = `<dl class="rfacts cofacts">${fact("운용사", esc(d.provider || "–"))}${fact("운용자산", `<b class="num">${etfUsd(d.aum)}</b>${etfAumNote(s, d)}`)}${fact("총보수(1년)", `<span class="num">${etfPct(d.expense_ratio)}</span> <small>운용자산 대비 해마다 빠지는 비용</small>`)}${fact("보유 항목 수", `<span class="num">${d.holdings_count ?? "–"}</span>개`)}${fact("상장일", `<span class="num">${esc(d.inception || "–")}</span>`)}${fact("거래소", esc(d.exchange || "–"))}${fact("NAV<br><small>순자산가치</small>", `<span class="num">$${d.nav != null ? d.nav.toFixed(2) : "–"}</span> <small>${esc(d.nav_note || "")}</small>`)}</dl>`;
  const top = d.top || [], ws = top.map(h => h.w), sum = etfTopSum(top, 10), mix = etfMix(top);
  const kname = { swap: "스왑", cash: "현금·단기채", stock: "주식" };
  const smap = X && X.data ? etfSymMap(X.data.items) : null, wsyms = typeof watchItems === "function" ? watchItems(order, W.docs).map(v => v.sym) : [], wset = new Set(wsyms);
  const rows = top.map(h => { const k = etfKind(h.name), neg = h.w < 0, hs = etfHoldSyms(h, smap);
    const tags = hs.map(t => wset.has(t) ? `<button type="button" class="etfme" data-co-open="${esc(t)}">${esc(t)} · 내 관심종목</button>` : `<button type="button" class="etftk" data-co-open="${esc(t)}">${esc(t)}</button>`).join("");
    return `<li><span class="etfn"><b>${esc(h.name)}</b>${k !== "stock" ? `<em class="etfk">${kname[k]}</em>` : ""}${tags}</span><span class="num${neg ? " down" : ""}">${etfPct(h.w)}</span><span class="sbar"><i style="width:${etfBarW(h.w, ws).toFixed(1)}%${neg ? ";background:var(--down)" : ""}"></i></span></li>`; }).join("");
  const mixTxt = Object.keys(kname).filter(k => mix[k] !== 0).map(k => kname[k] + " " + etfPct(mix[k])).join(" · ");
  const srcSum = d.top10_weight_src, sumNote = srcSum != null && sum != null && Math.abs(srcSum - sum) > 0.02 ? ` (출처 표기 ${etfPct(srcSum)}와 ${etfPct(Math.abs(srcSum - sum))} 차이 — 반올림 차이로 추정)` : "";
  const bars = (list, label) => list && list.length ? `<h3 class="etfh">${label}</h3><ul class="etflist">${list.map(x => `<li><span class="etfn">${esc(x.name)}</span><span class="num">${etfPct(x.w)}</span><span class="sbar"><i style="width:${etfBarW(x.w, list.map(y => y.w)).toFixed(1)}%"></i></span></li>`).join("")}</ul>` : "";
  const divs = (d.dividends || []).length ? `<h3 class="etfh">최근 분배금(배당) <small>주당, 달러</small></h3><div class="tbl fintbl"><table aria-label="최근 분배금"><thead><tr><th>배당락일</th><th>주당</th><th>지급일</th></tr></thead><tbody class="num">${d.dividends.map(v => `<tr><td>${esc(v.ex)}</td><td>$${Number(v.amt).toFixed(4)}</td><td>${esc(v.pay || "–")}</td></tr>`).join("")}</tbody></table></div>` : "";
  const checks = (d.checks || []).length ? `<h3 class="etfh">다른 출처와 대조 <small>${esc(d.checks_at_kst || "")}</small></h3><ul class="etfchk">${d.checks.map(c => `<li><b>${esc(c.what)}</b> — ${esc(c.other)} → <span>${esc(c.result)}</span></li>`).join("")}</ul>` : "";
  return head(esc(d.source || "") + " · " + esc(d.fetched_utc || "–") + " UTC 받음")
    + shape + facts + (() => { try { return etfSumSection(s, d); } catch (e) { return ""; } })()   // 2027-01-01 14:50 ETF 한눈 요약
    + etfFeeSection(s, d) + etfLiqSection(s, d)
    + `<h3 class="etfh">비중 큰 보유 항목 <small>전체 ${d.holdings_count ?? "?"}개 중 ${top.length}개</small></h3>${etfWatchLine(d, smap, wsyms)}<ul class="etflist">${rows}</ul>`
    + `<p class="foot">위 ${top.length}개 비중 합 <b class="num">${etfPct(sum)}</b>${sumNote}${mixTxt ? " · 종류별: " + mixTxt : ""}. ${mix.swap ? "스왑은 운용사가 은행과 맺은 파생 계약으로, 기초 지수 수익을 받기로 한 몫입니다(주식을 직접 들고 있는 것이 아님). " : ""}${top.some(h => h.w < 0) ? "음수 비중은 레버리지를 위해 빌린 돈(현금 마이너스)입니다. " : ""}막대는 가장 큰 항목을 100% 로 둔 길이입니다.</p>`
    + etfConcSection(s, d)
    + etfIndSection(s, d, smap)
    + etfMoveSection(s, d, smap)
    + etfOverlapSection(s, smap)
    + etfSecSection(s, d) + etfCtySection(s, d) + etfDivYearSection(s, d) + divs + checks
    + `<p class="foot">출처: ${esc(d.source || "–")} · ${esc(d.collected_at_kst || "–")} 한국시간에 받음. ${esc(d.asof_note || "")}.${etfAumNote(s, d) ? " 운용자산이 위 기본 정보와 다른 것은 두 출처가 값을 잰 날짜(어느 쪽도 기준일을 적지 않음)와 집계 방식이 다르기 때문으로 추정되며, 어느 값이 맞는지는 여기서 정하지 않습니다." : ""} 운용사·출처가 바꾸면 값이 달라질 수 있으며, 구성 정보일 뿐 매수·매도 추천이 아닙니다.</p>`;
}

// 운용자산 두 출처 맞대기: ETF 구성 파일(aum, 달러) ↔ 시장 탐색 목록(cap_b, 10억 달러 단위, etfdb 저장본).
// 어느 쪽이 맞다고 고르지 않고 차이만 보인다(고정 규칙 4절). pct = (구성 파일 − 목록) ÷ 목록 × 100, 소수 첫째 자리.
function etfAumCmp(aum, capB) {
  if (aum == null || capB == null || !isFinite(aum) || !isFinite(capB) || aum <= 0 || capB <= 0) return null;
  const other = capB * 1e9, diff = aum - other, pct = Math.round(diff / other * 1000) / 10;
  return { other, diff, pct, near: Math.abs(pct) < 1 };
}
// ETF 구성 칸 "운용자산" 값 아래에 붙는 작은 글(목록 값이 없으면 "")
function etfAumNote(s, d) {
  const u = typeof X !== "undefined" && X && X.data ? X.data : null, x = u && Array.isArray(u.items) ? u.items.find(v => v.sym === s) : null;
  const c = x ? etfAumCmp(d.aum, x.cap_b) : null;
  if (!c) return "";
  const src = (u.etf_source || "시장 탐색 목록").split(" ")[0] + (u.etf_seen_utc ? " " + u.etf_seen_utc.slice(5, 10).replace("-", "/") + " 저장본" : "");
  const gap = c.near ? "거의 같음(1% 안)" : (c.pct > 0 ? "+" : "\u2212") + Math.abs(c.pct).toFixed(1) + "% 차이";
  return `<br><small class="etfaum${c.near ? "" : " far"}">위 기본 정보(${esc(src)}) ${etfUsd(c.other)} · ${gap}</small>`;
}
if (typeof module !== "undefined") Object.assign(module.exports, { etfAumCmp });

// 본사·설립 연도 등 기본 자료 파일을 한 번만 읽는다
async function loadCompanyBasic() {
  if (CO.basicState === "ok" || CO.basicState === "loading") return;
  CO.basicState = "loading";
  try {
    const res = await fetch("data/company/index.json"); if (!res.ok) throw new Error("no file");
    const d = await res.json(); if (!d || typeof d.items !== "object") throw new Error("bad file");
    CO.basic = d; CO.basicState = "ok";
  } catch (e) { CO.basicState = "failed"; }
  if (CO.sym) { loadProfile(CO.sym); loadFin(CO.sym); }
  if (typeof currentTab !== "undefined" && currentTab === "explore" && X.mode === "company") paintCompany();
}
// 데이터 상태 패널(status.js)의 "기업 기본 정보" 줄
function coStatusText() {
  return CO.basicState === "ok" ? "회사 " + Object.keys(CO.basic.items).length + "곳 · 기준일 " + CO.basic.as_of + " · " + CO.basic.source + (Array.isArray(CO.basic.profiles) ? " / 회사 소개 " + CO.basic.profiles.length + "곳(stockanalysis.com)" : "")
    : CO.basicState === "failed" ? "자료 파일을 읽지 못했습니다" : "읽는 중…";
}

// 기업 정보 화면을 연다. 어느 탭에서 왔는지 기억해 "돌아가기"가 그 자리로 보낸다.
function openCompany(sym) {
  const fromCompany = currentTab === "explore" && X.mode === "company";
  if (!fromCompany) CO.from = currentTab === "explore" ? "explore-" + X.mode : currentTab;
  CO.sym = sym; CO.shown = CO_PEERS; CO.kindShown = CO_PEERS;
  loadCompanyBasic(); loadProfile(sym); loadFin(sym); loadEtf(sym); loadEtfAll();
  if (currentTab !== "explore") showTab("explore");
  exploreMode("company");
  scrollTo({ top: 0 });
}
// 기업 정보의 "← ○○로 돌아가기"(2026-12-27 개발 작업): 시장 탐색 밖의 어느 탭에서 열었든 그 탭 이름으로 적고 그 탭으로 돌아간다.
// 예전에는 차트·관심종목만 이름이 맞았고(비교·보고서는 "종목 목록으로"라고 적힌 채 그 탭으로 감), 렌즈·뉴스·일정에서 열면 시장 탐색 목록으로 갔다.
const CO_BACK_NAME = { chart: "차트로", watch: "관심종목으로", compare: "비교로", news: "뉴스로", lens: "렌즈로", calendar: "일정으로", report: "보고서로", "explore-sector": "섹터 비교로" };
function coBackTab(from) { return from && from !== "explore" && from.indexOf("explore-") !== 0 && Object.prototype.hasOwnProperty.call(CO_BACK_NAME, from) ? from : ""; }
function coBackLabel(from) { return Object.prototype.hasOwnProperty.call(CO_BACK_NAME, from || "") ? CO_BACK_NAME[from] : "종목 목록으로"; }
if (typeof module !== "undefined" && module.exports) Object.assign(module.exports, { coBackTab, coBackLabel });
function closeCompany() {
  const from = CO.from; CO.sym = null;
  const tab = coBackTab(from); if (tab) { X.mode = "list"; exploreMode("list"); showTab(tab); return; }
  exploreMode(from === "explore-sector" ? "sector" : "list");
}

// 분할 반영 표시(2026-12-19 개발 작업): 기업 정보 "저장된 시세" 칸의 등락률·기간 최고·최저가 분할 조정 가격임을 한 줄로.
//  app.js 의 splitInfoOf 를 그대로 쓰고, 값은 esc() 로 글자로만 넣는다. 자료가 없으면 빈 글자.
function coSplitLine(sym, rows) {
  if (typeof splitInfoOf !== "function") return "";
  const meta = typeof indexInfo !== "undefined" && indexInfo && indexInfo.tickers ? indexInfo.tickers.find(t => t.sym === sym) : null;
  const si = splitInfoOf(meta, rows);
  return `<p class="splitnote ${si.kind}">${si.kind === "split" ? "<b>분할 반영됨</b>" : ""}${esc(si.text)}</p>`;
}
// ── 같은 지수 ETF 견주기 (2026-12-26 23:51 개발 작업, 23:31 메모의 다음 후보 "같은 지수 ETF") ──
// ETF 종목 정보에서, 펀드 이름에 같은 지수(또는 금 · 비트코인 현물) 이름이 적힌 다른 ETF 를 운용자산 · 전일 대비 · 5 · 21거래일 등락률로 나란히 보인다.
// 묶음은 explore.js 의 xSameIdx(= etfkind.js ekIdxKey + 같은 종류)를 그대로 쓴다 — 새 규칙 없음. 값은 시세 요약(market_snapshot.json)을 옮겨 적을 뿐이다.
const CO_SAME_K = [["chg", "전일"], ["r5", "5거래일"], ["r21", "21거래일"]];
// sym · items(시장 탐색 목록) · snap(시세 요약 items 또는 null) → null(묶음 없음) 또는 {label, rows:[{sym, name, cap_b, q, me}], gap:{chg, r5, r21}, counted}
function coSameRows(sym, items, snap) {
  if (typeof xSameIdx !== "function" || !Array.isArray(items)) return null;
  let m = null; try { m = xSameIdx(items)[sym]; } catch (e) { m = null; }
  if (!m || !m.peers || !m.peers.length) return null;
  const want = new Set([sym].concat(m.peers));
  const rows = items.filter(x => want.has(x.sym)).map(x => {
    const q = snap && snap[x.sym] && !snap[x.sym].check ? snap[x.sym] : null;
    return { sym: x.sym, name: x.name || "", cap_b: x.cap_b == null ? null : x.cap_b, q, me: x.sym === sym };
  });
  rows.sort((a, b) => (b.cap_b == null ? -1 : b.cap_b) - (a.cap_b == null ? -1 : a.cap_b) || (a.sym < b.sym ? -1 : 1));
  const ok = rows.filter(r => r.q), gap = {};
  CO_SAME_K.forEach(([k]) => { const vs = ok.map(r => r.q[k]).filter(v => v != null && isFinite(v)); gap[k] = vs.length >= 2 ? Math.round((Math.max(...vs) - Math.min(...vs)) * 100) / 100 : null; });
  return { label: m.label, rows, gap, counted: ok.length };
}
// ── 같은 지수 ETF 견주기 · 분배금(배당락) 확인 (2026-12-27 01:31 개발 작업, 23:51 메모의 다음 후보 "ETF 분배금 지급 기준일 수집") ──
// data/etf_dividends.json(Alpha Vantage DIVIDENDS, 운용사가 발표한 분배만)으로, 표의 전일 · 5 · 21거래일 기간 (시작 종가 날짜, 기준일] 안에 배당락일이 낀 ETF 를 찾는다.
// 배당락일에는 분배금만큼 값이 내려가므로 그 ETF 의 등락률은 분배금만큼 낮게 나온다. "분배금 더해 본 값" = 등락률 + 주당 분배금 ÷ 기준일 종가 × 100(근사 — 재투자 · 세금 무시, 나눗수는 배당락 전날 종가가 아님).
const CO_SDIV = { state: "idle", j: null };
// 기준일 day 에서 n거래일 앞 날짜. T = {trading, shift}(status.js). 없으면 null
function coSdivFrom(day, n, T) { if (!T || typeof T.trading !== "function" || typeof T.shift !== "function" || !day) return null; let d = day, guard = 0; while (n > 0 && guard++ < 400) { d = T.shift(d, -1); if (T.trading(d)) n--; } return n > 0 ? null : d; }
// rows(coSameRows 의 rows) · asOf · j(etf_dividends.json) · T · r21From → {win:{chg,r5,r21: 시작 날짜}, per:{티커:{st:"ok"|"none"|"miss", hits:[{ex, amount, pc, keys}]}}, adj:{chg,r5,r21 분배금 더한 가장 큰 차이}, any}
function coSdivCheck(rows, asOf, j, T, r21From) {
  const win = { chg: coSdivFrom(asOf, 1, T), r5: coSdivFrom(asOf, 5, T), r21: r21From || coSdivFrom(asOf, 21, T) };
  const sy = j && j.symbols ? j.symbols : {}, none = new Set(j && Array.isArray(j.checked_none) ? j.checked_none : []), per = {}, adj = {};
  let any = false;
  (rows || []).forEach(r => {
    const h = sy[r.sym] && Array.isArray(sy[r.sym].history) ? sy[r.sym].history : null;
    if (!h) { per[r.sym] = { st: none.has(r.sym) ? "none" : "miss", hits: [] }; return; }
    const c = r.q && r.q.c > 0 ? r.q.c : null;
    const hits = h.filter(x => x && typeof x.ex === "string" && x.amount > 0 && win.r21 && x.ex > win.r21 && x.ex <= asOf).map(x => ({ ex: x.ex, amount: x.amount, pc: c ? Math.round(x.amount / c * 10000) / 100 : null, keys: CO_SAME_K.map(([k]) => k).filter(k => win[k] && x.ex > win[k]) }));
    if (hits.length) any = true; per[r.sym] = { st: "ok", hits };
  });
  CO_SAME_K.forEach(([k]) => {
    const vs = []; let fail = false;
    (rows || []).forEach(r => { const v = r.q ? r.q[k] : null; if (v == null || !isFinite(v)) return; const p = per[r.sym]; if (!p || p.st === "miss") { fail = true; return; } let add = 0; p.hits.forEach(x => { if (x.keys.indexOf(k) >= 0) { if (x.pc == null) fail = true; else add += x.pc; } }); vs.push(v + add); });
    adj[k] = !fail && win[k] && vs.length >= 2 ? Math.round((Math.max(...vs) - Math.min(...vs)) * 100) / 100 : null;
  });
  return { win, per, adj, any };
}
function coSdivLoad() {
  if (CO_SDIV.state !== "idle" || typeof fetch !== "function") return; CO_SDIV.state = "loading";
  fetch("data/etf_dividends.json").then(r => { if (!r.ok) throw new Error(String(r.status)); return r.json(); })
    .then(j => { if (!j || !j.symbols) throw new Error("모양"); CO_SDIV.j = j; CO_SDIV.state = "ok"; })
    .catch(() => { CO_SDIV.j = null; CO_SDIV.state = "failed"; })
    .then(() => { if (typeof paintCompany === "function") try { paintCompany(); } catch (e) { /* 다음에 그릴 때 보임 */ } });
}
// 화면 글(HTML). g = coSameRows 결과
function coSdivHtml(g) {
  if (typeof X === "undefined" || !X.snap || X.snapState !== "ok") return "";
  if (CO_SDIV.state === "idle") coSdivLoad();
  if (CO_SDIV.state === "loading") return `<p class="cosoon">분배금(배당락) 기록을 읽는 중…</p>`;
  if (CO_SDIV.state !== "ok") return `<p class="cosoon">분배금 기록 파일을 읽지 못해 기간 안 배당락일을 확인하지 못했습니다.</p>`;
  const T = typeof isTradingDay === "function" && typeof shiftDay === "function" ? { trading: isTradingDay, shift: shiftDay } : null;
  const ref = g.rows.map(r => r.q && r.q.r21_from).find(Boolean) || null;
  const o = coSdivCheck(g.rows, X.snap.as_of, CO_SDIV.j, T, ref);
  if (!o.win.r21) return `<p class="cosoon">거래일 달력을 읽지 못해 기간 안 배당락일을 확인하지 못했습니다.</p>`;
  const md = d => +d.slice(5, 7) + "/" + +d.slice(8, 10), nm = { chg: "전일", r5: "5거래일", r21: "21거래일" };
  const lines = g.rows.map(r => { const p = o.per[r.sym];
    if (p.st === "miss") return `<li><b>${esc(r.sym)}</b> 분배 기록 미수집</li>`;
    if (p.st === "none") return `<li><b>${esc(r.sym)}</b> 분배 기록 없음</li>`;
    if (!p.hits.length) return `<li><b>${esc(r.sym)}</b> 기간 안 배당락 없음</li>`;
    return p.hits.map(x => `<li><b>${esc(r.sym)}</b> ${md(x.ex)} 배당락 · 주당 ${x.amount.toFixed(x.amount < 1 ? 4 : 2)}달러${x.pc == null ? "" : ` <span class="num">(≈${x.pc.toFixed(2)}%)</span>`} → ${x.keys.length ? esc(x.keys.map(k => nm[k]).join(" · ")) + " 값에 들어감" : "표의 기간 밖"}</li>`).join(""); }).join("");
  const adjLine = o.any ? `<p class="cosoon cosamegap">분배금을 더해 본 가장 큰 차이(근사): ${CO_SAME_K.map(([k, n]) => n + " <b class=\"num\">" + (o.adj[k] == null ? "–" : o.adj[k].toFixed(2) + "%p") + "</b>").join(" · ")}</p>` : "";
  const src = CO_SDIV.j.updated_at_kst ? " 받은 때 " + esc(CO_SDIV.j.updated_at_kst) + "(한국시간)." : "";
  return `<div class="cosdiv"><p class="cosoon cosamegap">기간 안 분배금(배당락) 확인 <small>${md(o.win.r21)} 다음 날 ~ ${md(X.snap.as_of)}</small></p><ul>${lines}</ul>${adjLine}
    <p class="foot">${o.any ? "" : "이 기간에는 표의 ETF 에 배당락일이 끼지 않았습니다. "}배당락일에는 분배금만큼 값이 내려가 그 ETF 의 등락률이 낮게 나옵니다. "분배금을 더해 본" 값은 등락률에 주당 분배금 ÷ ${esc(X.snap.as_of)} 종가를 더한 근사값입니다(재투자 · 세금 · 정확한 배당락 전날 종가 무시). 출처 Alpha Vantage 분배 기록(운용사가 발표한 것만, 다음 분배는 추정하지 않음).${src}</p></div>`;
}
// ── 같은 지수 ETF 견주기 · 총보수 (2026-12-27 01:52 개발 작업, 01:31 메모의 다음 후보 "운용 보수(expense ratio) 칸 — 확인된 출처만") ──
// data/etf_fees.json(Bigdata.com ETF 요약, 원자료 FMP 의 Expense Ratio)로 묶음 ETF 의 1년 총보수를 낮은 순으로 나란히 보이고, 1만 달러를 1년 들고 있을 때의 비용(근사)을 적는다.
// 총보수는 펀드 값(NAV)에서 날마다 조금씩 빠지므로 표의 등락률에 이미 들어 있다 — 따로 빼지 않는다. 값이 없는 ETF 는 "미수집"으로 두고 지어내지 않는다.
const CO_SFEE = { state: "idle", j: null };
// rows(coSameRows 의 rows) · j(etf_fees.json) → {list:[{sym, er, me}](낮은 순), miss:[티커], lo, hi, gap, usdLo, usdHi}
function coSfeeRows(rows, j) {
  const sy = j && j.symbols ? j.symbols : {}, list = [], miss = [];
  (rows || []).forEach(r => { const v = sy[r.sym] ? sy[r.sym].er : null; if (typeof v === "number" && isFinite(v) && v >= 0 && v < 5) list.push({ sym: r.sym, er: v, me: !!r.me }); else miss.push(r.sym); });
  list.sort((a, b) => a.er - b.er || (a.sym < b.sym ? -1 : 1));
  if (!list.length) return { list, miss, lo: null, hi: null, gap: null, usdLo: null, usdHi: null };
  const lo = list[0].er, hi = list[list.length - 1].er, r2 = v => Math.round(v * 100) / 100;
  return { list, miss, lo, hi, gap: r2(hi - lo), usdLo: r2(lo * 100), usdHi: r2(hi * 100) };   // 1만 달러 × er% ÷ 100 = er × 100 달러
}
function coSfeeLoad() {
  if (CO_SFEE.state !== "idle" || typeof fetch !== "function") return; CO_SFEE.state = "loading";
  fetch("data/etf_fees.json").then(r => { if (!r.ok) throw new Error(String(r.status)); return r.json(); })
    .then(j => { if (!j || !j.symbols) throw new Error("모양"); CO_SFEE.j = j; CO_SFEE.state = "ok"; })
    .catch(() => { CO_SFEE.j = null; CO_SFEE.state = "failed"; })
    .then(() => { if (typeof paintCompany === "function") try { paintCompany(); } catch (e) { /* 다음에 그릴 때 보임 */ } });
}
function coSfeeUsd(v) { return v == null ? "–" : (v < 10 ? v.toFixed(v % 1 ? 1 : 0) : Math.round(v).toString()); }
// 화면 글(HTML). g = coSameRows 결과
function coSfeeHtml(g) {
  if (CO_SFEE.state === "idle") coSfeeLoad();
  if (CO_SFEE.state === "loading") return `<p class="cosoon">총보수 기록을 읽는 중…</p>`;
  if (CO_SFEE.state !== "ok") return `<p class="cosoon">총보수 기록 파일을 읽지 못해 총보수를 견주지 못했습니다.</p>`;
  const o = coSfeeRows(g.rows, CO_SFEE.j); if (!o.list.length) return `<p class="cosoon">이 묶음 ETF 의 총보수는 아직 수집 전입니다.</p>`;
  const items = o.list.map(x => `<span class="cosfi${x.me ? " me" : ""}">${esc(x.sym)} <b class="num">${x.er.toFixed(2)}%</b></span>`).join(" ");
  const range = o.list.length >= 2 ? `<span>1만 달러를 1년 들고 있으면 총보수 약 <b class="num">${coSfeeUsd(o.usdLo)}</b> ~ <b class="num">${coSfeeUsd(o.usdHi)}</b>달러(차이 ${o.gap.toFixed(2)}%p · 값이 그대로일 때의 근사).</span>` : "";
  const src = CO_SFEE.j.updated_at_kst ? " 받은 때 " + esc(CO_SFEE.j.updated_at_kst) + "(한국시간)." : "";
  return `<div class="cosfee"><p class="cosoon cosamegap">총보수(1년, 낮은 순) ${items}${range}</p>
    <p class="foot">총보수는 운용자산 대비 해마다 빠지는 비용으로, 펀드 값에서 날마다 조금씩 빠지므로 위 등락률에 이미 들어 있습니다(따로 빼지 않음).${o.list.length >= 2 ? " 21거래일 동안 쌓이는 총보수 차이는 1년 차이 × 21 ÷ 252 정도(이 묶음 약 " + (Math.round(o.gap * 21 / 252 * 1000) / 1000).toFixed(3) + "%p)라 표의 차이를 크게 설명하지는 못합니다." : ""} 낮은 순으로 적었을 뿐 추천 순위가 아닙니다.${o.miss.length ? " 총보수 미수집: " + esc(o.miss.join(" · ")) + "." : ""} 출처 Bigdata.com ETF 요약(원자료 FMP), 기준일은 출처에 따로 없음.${src}</p></div>`;
}
if (typeof module !== "undefined" && module.exports) Object.assign(module.exports, { coSfeeRows, coSfeeUsd });
function coSamePc(v) { return v == null || !isFinite(v) ? "–" : (v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(2) + "%"; }
function coSameSection(s, isEtf) {
  if (!isEtf || typeof X === "undefined" || !X.data) return "";
  const snapOk = X.snapState === "ok" && X.snap && X.snap.items;
  if (X.snapState === "idle" && typeof loadSnapshot === "function") { try { loadSnapshot(); } catch (e) {} }   // 다 읽히면 paintExplore → paintCompany 로 다시 그려진다
  const g = coSameRows(s, X.data.items, snapOk ? X.snap.items : null); if (!g) return "";
  const tone = v => (v == null ? "" : v < 0 ? "down" : v > 0 ? "up" : "");
  const body = g.rows.map(r => `<tr${r.me ? ' class="me"' : ""}><th scope="row">${r.me ? `<b>${esc(r.sym)}</b><small>지금 보는 ETF</small>` : `<button type="button" data-co-open="${esc(r.sym)}" title="${esc(r.name)}">${esc(r.sym)}</button>`}</th>`
    + `<td class="num">${r.cap_b == null ? "–" : capText(r.cap_b)}</td>`
    + CO_SAME_K.map(([k]) => { const v = r.q ? r.q[k] : null; return `<td class="num ${tone(v)}">${snapOk ? coSamePc(v) : "–"}</td>`; }).join("") + `</tr>`).join("");
  const gapLine = snapOk && g.counted >= 2
    ? `<p class="cosoon cosamegap">이 ${g.counted}개 사이 가장 큰 차이: ${CO_SAME_K.map(([k, n]) => n + " <b class=\"num\">" + (g.gap[k] == null ? "–" : g.gap[k].toFixed(2) + "%p") + "</b>").join(" · ")}${CO_SAME_K.some(([k]) => g.gap[k] != null && g.gap[k] > 0.1) ? "<span>같은 지수인데 0.1%p 넘게 벌어졌다면, 그 기간에 어느 ETF 의 분배금(배당) 지급 기준일이 끼었을 수 있습니다(아래 \"기간 안 분배금 확인\"에서 실제 배당락일을 봅니다 — 이 표의 등락률은 분배금을 반영하지 않음). 운용 보수 · 체결 시각 차이도 원인이 될 수 있습니다.</span>" : ""}</p>` : "";
  let divBlock = ""; try { divBlock = snapOk && g.counted >= 2 ? coSdivHtml(g) : ""; } catch (e) { divBlock = ""; }
  let feeBlock = ""; try { feeBlock = coSfeeHtml(g); } catch (e) { feeBlock = ""; }
  const state = snapOk ? "" : `<p class="cosoon">${X.snapState === "failed" ? "시세 요약 파일을 읽지 못해 등락률 칸은 비어 있습니다." : "시세 요약을 읽는 중…"}</p>`;
  const miss = snapOk ? g.rows.filter(r => !r.q).map(r => r.sym) : [];
  return `<h2 class="dsh">같은 지수 ETF 견주기 <small>${esc(g.label)} · ${g.rows.length}개 · 펀드 이름 기준</small></h2>
    <div class="tbl cosame"><table class="cosametbl"><thead><tr><th scope="col">ETF</th><th scope="col">운용자산</th>${CO_SAME_K.map(([, n]) => `<th scope="col">${n}</th>`).join("")}</tr></thead><tbody>${body}</tbody></table></div>
    ${gapLine}${divBlock}${feeBlock}${state}
    <p class="foot">펀드 정식 이름에 같은 지수(${esc(g.label)}) 이름이 적힌 ETF 를 묶은 것입니다(펀드 이름 기준 · 실제 추종 지수와 다를 수 있음). 운용자산 큰 순이며 추천 순위가 아닙니다.${snapOk ? " 등락률은 " + esc(X.snap.as_of) + " 종가를 전날 · 5거래일 · 21거래일 전 종가와 견준 값(분할 조정, 분배금 미반영), 출처 " + esc(X.snap.source || "Alpaca") + ". 값이 소수 둘째 자리까지라 0.02%p 안팎의 차이는 반올림 차이일 수 있고, 운용 보수 · 분배금 차이는 이 표에 들어 있지 않습니다." : ""}${miss.length ? " 시세 요약에 값이 없거나 따로 확인이 필요한 ETF(" + esc(miss.join(" · ")) + ")는 등락률을 비우고 차이 계산에서 뺐습니다." : ""} 다른 ETF 를 누르면 그 ETF 의 종목 정보로 바뀝니다.</p>`;
}
if (typeof module !== "undefined" && module.exports) Object.assign(module.exports, { coSameRows, coSdivFrom, coSdivCheck });

// 2027-01-01 03:31 같은 산업 회사들의 최근 등락 견줌(시세 요약 X.snap 의 chg · r5 · r21).
// 회사 한 곳은 한 번만 센다(uniqueCompanies 와 같은 규칙: 이름이 같으면 시가총액 큰 쪽, 단 지금 보는 종목의 회사는 그 종목 값).
// check(전일 대비 40% 이상이라 따로 확인 필요) · 값 없음은 뺀다. 센 회사가 CO_PMV_MIN 곳 미만인 기간은 null.
const CO_PMV_K = [["chg", "전일"], ["r5", "5거래일"], ["r21", "21거래일"]];
const CO_PMV_MIN = 3;
function coPmvR2(v) { return Math.round(v * 100) / 100; }
function coPeerMoveOf(list, sym, snap) {
  if (!Array.isArray(list) || !list.length || !snap) return null;
  const meX = list.find(v => v.sym === sym) || null, meKey = meX ? (meX.name || meX.sym) : null, best = {};
  list.forEach(x => {
    const k = x.name || x.sym, cur = best[k];
    if (meX && k === meKey) { best[k] = meX; return; }
    if (!cur || (x.cap_b || 0) > (cur.cap_b || 0)) best[k] = x;
  });
  const firms = Object.keys(best).map(k => best[k]), out = { n: firms.length, k: {} };
  let any = false;
  CO_PMV_K.forEach(([k]) => {
    const vals = firms.map(f => ({ sym: f.sym, cap: f.cap_b, v: snap[f.sym] && !snap[f.sym].check ? snap[f.sym][k] : null }))
      .filter(o => o.v != null && isFinite(o.v));
    if (vals.length < CO_PMV_MIN) { out.k[k] = null; return; }
    const a = vals.map(o => o.v).sort((p, q) => p - q), m = a.length >> 1;
    const med = coPmvR2(a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2);
    const wv = vals.filter(o => o.cap != null && o.cap > 0), wsum = wv.reduce((s, o) => s + o.cap, 0);
    const wavg = wsum > 0 ? coPmvR2(wv.reduce((s, o) => s + o.cap * o.v, 0) / wsum) : null;
    const byV = vals.slice().sort((p, q) => q.v - p.v || (p.sym < q.sym ? -1 : 1));
    const meO = meX ? vals.find(o => o.sym === sym) : null, me = meO ? meO.v : null;
    const others = vals.filter(o => o.sym !== sym);
    out.k[k] = { n: vals.length, med, wavg, hi: { sym: byV[0].sym, v: byV[0].v }, lo: { sym: byV[byV.length - 1].sym, v: byV[byV.length - 1].v },
      me, diff: me == null ? null : coPmvR2(me - med),
      above: me == null ? null : others.filter(o => o.v > me).length, below: me == null ? null : others.filter(o => o.v < me).length };
    any = true;
  });
  return any ? out : null;
}
function coPmvPc(v) { return v == null || !isFinite(v) ? "–" : (v < 0 ? "\u2212" : v > 0 ? "+" : "\u00b1") + Math.abs(v).toFixed(2) + "%"; }
function coPmvPp(v) { return v == null || !isFinite(v) ? "" : (v < 0 ? "\u2212" : v > 0 ? "+" : "\u00b1") + Math.abs(v).toFixed(2) + "%p"; }
function coPeerMoveSection(s, list) {
  if (typeof X === "undefined") return "";
  const snapOk = X.snapState === "ok" && X.snap && X.snap.items;
  if (X.snapState === "idle" && typeof loadSnapshot === "function") { try { loadSnapshot(); } catch (e) {} }   // 다 읽히면 다시 그려진다
  if (!snapOk) return X.snapState === "failed" ? `<p class="cosoon">시세 요약 파일을 읽지 못해 같은 산업 회사들의 등락 견줌은 비어 있습니다.</p>` : "";
  const o = coPeerMoveOf(list, s, X.snap.items); if (!o) return "";
  const tone = v => (v == null ? "" : v < 0 ? "down" : v > 0 ? "up" : "");
  const rows = CO_PMV_K.map(([k, nm]) => {
    const r = o.k[k];
    if (!r) return `<tr><td>${nm}</td><td colspan="3"><span class="conone">센 회사 ${CO_PMV_MIN}곳 미만</span></td></tr>`;
    const meCell = r.me == null ? "–" : `${coPmvPc(r.me)}<small class="${tone(r.diff)}">가운데보다 ${coPmvPp(r.diff)}</small><small>더 높은 곳 ${r.above} · 낮은 곳 ${r.below}</small>`;
    return `<tr><td>${nm}<small>${r.n}곳</small></td><td class="${tone(r.me)}">${meCell}</td><td class="${tone(r.med)}">${coPmvPc(r.med)}</td><td class="${tone(r.wavg)}">${coPmvPc(r.wavg)}</td></tr>`;
  }).join("");
  const ends = CO_PMV_K.filter(([k]) => o.k[k]).map(([k, nm]) => `${nm} <b>${esc(o.k[k].hi.sym)}</b> ${coPmvPc(o.k[k].hi.v)} / <b>${esc(o.k[k].lo.sym)}</b> ${coPmvPc(o.k[k].lo.v)}`).join(" · ");
  const day = X.snap.as_of.slice(5).replace("-", "/"), from = Object.values(X.snap.items).map(q => q && q.r21_from).find(Boolean);
  const meIn = list.some(v => v.sym === s);
  return `<h3 class="etfh copmvh">같은 산업 회사들의 최근 등락 <small>${o.n}곳 · ${esc(day)} 종가</small></h3>`
    + `<div class="tbl fintbl copmv"><table aria-label="같은 산업 회사들의 최근 등락 견줌"><thead><tr><th>기간</th><th>${esc(s)}</th><th>가운데 값</th><th>시가총액 가중</th></tr></thead><tbody class="num">${rows}</tbody></table></div>`
    + (ends ? `<p class="cosoon copmve">가장 높음 / 낮음: ${ends}</p>` : "")
    + `<p class="foot">같은 산업(위 목록) 회사들의 ${esc(X.snap.as_of)} 종가를 전날 · 5거래일 · 21거래일${from ? "(" + esc(from) + ")" : ""} 전 종가와 견준 등락률입니다(분할 조정, 배당 미반영). 출처 ${esc(X.snap.source || "Alpaca")}. 회사 한 곳은 한 번만 셌고(같은 회사의 다른 주식은 시가총액 큰 쪽), 전일 대비 40% 이상 움직여 따로 확인이 필요한 종목과 값이 없는 종목은 뺐습니다. "가운데 값"은 센 회사들을 줄 세운 가운데, "시가총액 가중"은 시가총액이 큰 회사에 더 무게를 준 평균입니다.${meIn ? "" : " " + esc(s) + " 은(는) 시장 탐색 목록에 없어 이 셈에 들지 않았습니다."} 지난 등락을 견준 것일 뿐 앞으로의 움직임이나 매수 · 매도 추천이 아니며 순위도 아닙니다.</p>`;
}
if (typeof module !== "undefined" && module.exports) Object.assign(module.exports, { coPmvR2, coPeerMoveOf, coPmvPc, coPmvPp });

// 2027-01-01 06:31 "같은 산업 종목" 목록 정렬(시가총액 큰 순 · 전일 · 5 · 21거래일 등락 높은 순 · 낮은 순).
// coPeerSortOf(list, key, snap) → {rows:[{x, v}], sorted, miss} — list 는 peersOf 결과(시가총액 큰 순), key 는 CO_PSORT 의 값.
// 등락 정렬: 값 = snap[sym][k](check · 값 없음 → null). 값 있는 종목은 값 순(같으면 시가총액 큰 순 · 티커 순), 값 없는 종목은 맨 뒤에 원래(시가총액) 순.
// key 가 "cap" 이거나 snap 이 없으면 원래 순서 그대로(sorted false). 회사 이름이 같은 종목(GOOGL · GOOG)도 줄마다 따로 셈(목록과 같음).
const CO_PSORT = [["cap", "시가총액 큰 순"], ["chg-d", "전일 등락 높은 순"], ["chg-a", "전일 등락 낮은 순"], ["r5-d", "5거래일 등락 높은 순"], ["r5-a", "5거래일 등락 낮은 순"], ["r21-d", "21거래일 등락 높은 순"], ["r21-a", "21거래일 등락 낮은 순"],
  ["dv-d", "그날 거래대금 큰 순"], ["dv-a", "그날 거래대금 작은 순"], ["vr-d", "평소 대비 거래량 많은 순"], ["vr-a", "평소 대비 거래량 적은 순"]];   // 2027-01-01 07:10 거래 활발도 정렬 4개 더함
function coPeerSortOf(list, key, snap) {
  const base = Array.isArray(list) ? list : [];
  const m = /^(chg|r5|r21|dv|vr)-(d|a)$/.exec(key || "");
  if (!m || !snap) return { rows: base.map(x => ({ x, v: null })), sorted: false, miss: 0, k: null };
  const k = m[1], dir = m[2] === "d" ? -1 : 1;
  const rows = base.map((x, i) => {
    const q = snap[x.sym], v = k === "dv" || k === "vr" ? coLiqVal(q, x, k)   // 거래대금(달러) · 거래량 배수 — 거래 활발도 칸과 같은 값(check · 음수 · 값 없음 → null)
      : q && !q.check && q[k] != null && isFinite(q[k]) ? q[k] : null;
    return { x, v, i };
  });
  const has = rows.filter(r => r.v != null).sort((a, b) => dir * (a.v - b.v) || a.i - b.i);
  const miss = rows.filter(r => r.v == null);
  return { rows: has.concat(miss).map(r => ({ x: r.x, v: r.v })), sorted: true, miss: miss.length, k };
}
function coPeerSortBar(v, max, k) {   // 등락 정렬일 때 막대: 가장 크게 움직인 종목(절댓값)을 100%. 거래대금 · 거래량 배수(k dv · vr)는 가장 큰 값을 100%, 색 없음
  if (v == null || !(max > 0)) return `<span class="sbar copsbar"><i style="width:0%"></i></span>`;
  const liq = k === "dv" || k === "vr";
  return `<span class="sbar copsbar${liq ? "" : v < 0 ? " down" : " up"}"><i style="width:${Math.max(1, Math.abs(v) / max * 100).toFixed(1)}%"></i></span>`;
}
// 2027-01-01 07:10 정렬된 줄의 오른쪽 숫자 칸 + 막대. k = coPeerSortOf 의 k(chg · r5 · r21 → 등락률 초록 · 빨강, dv → 거래대금, vr → 거래량 배수 "1.46배", 색 없음).
function coPeerSortCell(k, v, subHtml, max) {
  const liq = k === "dv" || k === "vr";
  const txt = liq ? (typeof coLiqTxt === "function" ? coLiqTxt(k, v) : String(v)) : coPmvPc(v);
  const cls = liq || v == null ? "" : v < 0 ? "down" : v > 0 ? "up" : "";
  return `<span class="num copsv"><b class="${cls}">${txt}</b><small>${subHtml}</small></span>${coPeerSortBar(v, max, k)}`;
}
// 꼬리 글 앞부분: 무엇 순인지. what = "종목" | "ETF", sub = 작은 글 이름("시가총액" | "운용자산"), eun · eul = 조사("은" · "을" | "는" · "를")
function coPeerSortFoot(k, what, sub, eun, eul) {
  eun = eun || "은"; eul = eul || "을";
  if (k === "dv") return `그날 거래대금(종가 × 거래량 근사값, 시세 요약 저장본, 따로 확인이 필요한 ${what} · 값 없는 ${what}${eun} 맨 뒤) 순으로 늘어놓은 것이며 추천 순위가 아닙니다. 막대는 이 묶음에서 거래대금이 가장 큰 ${what}${eul} 100% 로 둔 크기이고, 작은 글은 ${sub}입니다.`;
  if (k === "vr") return `평소 대비 거래량(그날 거래량 ÷ 직전 20거래일 평균, 1배 = 평소만큼, 시세 요약 저장본, 따로 확인이 필요한 ${what} · 값 없는 ${what}${eun} 맨 뒤) 순으로 늘어놓은 것이며 추천 순위가 아닙니다. 막대는 이 묶음에서 배수가 가장 큰 ${what}${eul} 100% 로 둔 크기이고, 작은 글은 ${sub}입니다. 거래량이 많았다는 것은 오르내림 방향을 뜻하지 않습니다.`;
  return null;
}
if (typeof module !== "undefined" && module.exports) Object.assign(module.exports, { CO_PSORT, coPeerSortOf, coPeerSortCell, coPeerSortFoot });

// 2027-01-01 03:50 같은 섹터 전체(주식) 회사들의 최근 등락 견줌 — 03:31 회차가 남긴 "같은 섹터 전체와도 견줌".
// secList = 같은 섹터 주식 전체(ETF 제외), indList = 같은 산업 목록(peersOf 결과). 셈은 coPeerMoveOf 를 그대로 두 번 쓴다(회사 한 번 · check 뺌 · 3곳 미만 null).
// 돌려주는 값 null | {n, k:{chg|r5|r21: null | {…coPeerMoveOf 칸, ind(산업 가운데 | null), indDiff(산업 가운데 − 섹터 가운데, 반올림한 값끼리)}}}
function coSecMoveOf(secList, indList, sym, snap) {
  const o = coPeerMoveOf(secList, sym, snap); if (!o) return null;
  const io = Array.isArray(indList) && indList.length ? coPeerMoveOf(indList, sym, snap) : null;
  CO_PMV_K.forEach(([k]) => {
    const r = o.k[k]; if (!r) return;
    const ir = io && io.k[k];
    r.ind = ir ? ir.med : null;
    r.indDiff = ir ? coPmvR2(ir.med - r.med) : null;
  });
  return o;
}
function coSecMoveSection(s, px, items, indList) {
  if (typeof X === "undefined" || !px || !px.sector || !Array.isArray(items)) return "";
  if (!(X.snapState === "ok" && X.snap && X.snap.items)) return "";   // 안내는 바로 위 산업 칸이 이미 보임
  const secList = items.filter(v => v.sector === px.sector && v.type !== "etf");
  const o = coSecMoveOf(secList, indList, s, X.snap.items); if (!o) return "";
  const tone = v => (v == null ? "" : v < 0 ? "down" : v > 0 ? "up" : "");
  const nm0 = (X.data && X.data.sectors && X.data.sectors[px.sector]) || px.sector;
  const rows = CO_PMV_K.map(([k, nm]) => {
    const r = o.k[k];
    if (!r) return `<tr><td>${nm}</td><td colspan="3"><span class="conone">센 회사 ${CO_PMV_MIN}곳 미만</span></td></tr>`;
    const meCell = r.me == null ? "–" : `${coPmvPc(r.me)}<small class="${tone(r.diff)}">섹터보다 ${coPmvPp(r.diff)}</small><small>더 높은 곳 ${r.above} · 낮은 곳 ${r.below}</small>`;
    const indCell = r.ind == null ? "–" : `${coPmvPc(r.ind)}<small class="${tone(r.indDiff)}">섹터보다 ${coPmvPp(r.indDiff)}</small>`;
    return `<tr><td>${nm}<small>${r.n}곳</small></td><td class="${tone(r.me)}">${meCell}</td><td class="${tone(r.ind)}">${indCell}</td><td class="${tone(r.med)}">${coPmvPc(r.med)}<small>가중 ${coPmvPc(r.wavg)}</small></td></tr>`;
  }).join("");
  return `<h3 class="etfh cosmvh">같은 섹터 회사들의 최근 등락 <small>${esc(nm0)} · ${o.n}곳 · ${esc(X.snap.as_of.slice(5).replace("-", "/"))} 종가</small></h3>`
    + `<div class="tbl fintbl copmv cosmv"><table aria-label="같은 섹터 회사들의 최근 등락 견줌"><thead><tr><th>기간</th><th>${esc(s)}</th><th>같은 산업 가운데</th><th>섹터 가운데</th></tr></thead><tbody class="num">${rows}</tbody></table></div>`
    + `<p class="foot">시장 탐색 목록에서 ${esc(nm0)} 섹터로 분류된 주식(ETF 제외) 전체를 위 산업 칸과 같은 방법으로 셌습니다(회사 한 곳 한 번, 따로 확인이 필요한 종목 · 값 없는 종목 뺌, 분할 조정, 배당 미반영). "섹터보다"는 섹터 가운데 값과의 차이(%p)입니다. "같은 산업 가운데"는 위 칸의 가운데 값입니다. "가중"은 시가총액 가중 평균입니다. 목록(S&amp;P 500 · 나스닥 100 중심)에 없는 회사는 섹터 셈에 들지 않습니다. 지난 등락을 견준 것일 뿐 앞으로의 움직임이나 매수 · 매도 추천이 아니며 순위도 아닙니다.</p>`;
}
if (typeof module !== "undefined" && module.exports) Object.assign(module.exports, { coSecMoveOf });
// 2027-01-01 20:51 같은 섹터 칸 아래 "섹터 ETF 와 견줌" — 이 종목의 전일 · 5 · 21거래일 등락을 그 섹터의 Select Sector SPDR ETF 와 S&P 500(SPY) 에 견줌(시세 요약 X.snap).
// 섹터 가운데 값(위 칸)은 목록 회사들의 가운데, 섹터 ETF 는 실제 펀드의 시가총액 가중 등락 — 둘은 다를 수 있다.
// coSecEtfOf(sector, sym, snap) → null(섹터 모름) | {etf, miss:true} | {etf, k:{chg|r5|r21: {me, e, spy, d(me − e), es(e − spy)}}}  (값 없으면 그 칸 null, check 인 종목은 값 없음으로 봄)
const CO_SEC_ETF = { IT: "XLK", FN: "XLF", EN: "XLE", HC: "XLV", IN: "XLI", CD: "XLY", CS: "XLP", MA: "XLB", UT: "XLU", RE: "XLRE", CM: "XLC" };
function coSecEtfOf(sector, sym, snap) {
  const etf = CO_SEC_ETF[sector]; if (!etf || !snap) return null;
  const q = t => (snap[t] && !snap[t].check ? snap[t] : null), eq = q(etf);
  if (!eq) return { etf, miss: true };
  const mq = q(sym), sq = sym === "SPY" ? null : q("SPY"), num = (o, k) => (o && typeof o[k] === "number" && isFinite(o[k]) ? o[k] : null), out = { etf, k: {} };
  CO_PMV_K.forEach(([k]) => {
    const me = num(mq, k), e = num(eq, k), spy = num(sq, k);
    out.k[k] = { me, e, spy, d: me != null && e != null ? coPmvR2(me - e) : null, es: e != null && spy != null ? coPmvR2(e - spy) : null };
  });
  return out;
}
function coSecEtfSection(s, px) {
  if (typeof X === "undefined" || !px || !px.sector) return "";
  if (!(X.snapState === "ok" && X.snap && X.snap.items)) return "";   // 안내는 위 산업 칸이 이미 보임
  const o = coSecEtfOf(px.sector, s, X.snap.items); if (!o) return "";
  const nm0 = (X.data && X.data.sectors && X.data.sectors[px.sector]) || px.sector;
  const head = `<h3 class="etfh cosetfh">섹터 ETF 와 견줌 <small>${esc(nm0)} · ${esc(o.etf)} · ${esc(X.snap.as_of.slice(5).replace("-", "/"))} 종가</small></h3>`;
  if (o.miss) return head + `<p class="cosoon cosetf">이 섹터의 대표 ETF(${esc(o.etf)})는 시세 요약(시장 탐색 목록, 운용자산 큰 ETF 100개) 안에 없어 견주지 못합니다. 섹터 ETF 시세가 있는 섹터: ${Object.keys(CO_SEC_ETF).filter(k => X.snap.items[CO_SEC_ETF[k]]).map(k => esc(CO_SEC_ETF[k])).join(" · ") || "없음"}.</p>`;
  const tone = v => (v == null ? "" : v < 0 ? "down" : v > 0 ? "up" : "");
  const rows = CO_PMV_K.map(([k, nm]) => {
    const r = o.k[k];
    const meCell = r.me == null ? "–" : `${coPmvPc(r.me)}` + (r.d == null ? "" : `<small class="${tone(r.d)}">ETF보다 ${coPmvPp(r.d)}</small>`);
    const eCell = r.e == null ? "–" : `${coPmvPc(r.e)}` + (r.es == null ? "" : `<small class="${tone(r.es)}">SPY보다 ${coPmvPp(r.es)}</small>`);
    return `<tr><td>${nm}</td><td class="${tone(r.me)}">${meCell}</td><td class="${tone(r.e)}">${eCell}</td><td class="${tone(r.spy)}">${coPmvPc(r.spy)}</td></tr>`;
  }).join("");
  const from = Object.values(X.snap.items).map(q => q && q.r21_from).find(Boolean);
  return head
    + `<div class="tbl fintbl copmv cosetf"><table aria-label="섹터 ETF 와 견준 최근 등락"><thead><tr><th>기간</th><th>${esc(s)}</th><th>${esc(o.etf)}</th><th>SPY</th></tr></thead><tbody class="num">${rows}</tbody></table></div>`
    + `<p class="foot">${esc(o.etf)} 는 ${esc(nm0)} 섹터의 Select Sector SPDR ETF 로, 섹터 회사들을 시가총액 가중으로 담은 실제 펀드입니다(위 칸 "섹터 가운데"는 목록 회사들의 가운데 값이라 다를 수 있음). "ETF보다"는 이 종목 − ${esc(o.etf)}, "SPY보다"는 ${esc(o.etf)} − SPY 의 차이(%p)입니다. 시세 요약 저장본의 종가 등락률(분할 조정 · 배당 · 분배금 미반영${from ? `, 21거래일은 ${esc(from.slice(5).replace("-", "/"))} 종가부터` : ""})이며, 값이 없거나 따로 확인이 필요한 종목은 "–" 입니다. 지난 등락을 견준 것일 뿐 앞으로의 움직임이나 매수 · 매도 추천이 아닙니다.</p>`;
}
if (typeof module !== "undefined" && module.exports) Object.assign(module.exports, { CO_SEC_ETF, coSecEtfOf });

// 2027-01-01 04:31 같은 섹터 회사들의 등락 흩어짐 그림 — 섹터 회사 하나하나가 어디에 있고 이 종목 · 같은 산업 회사가 그 안 어디쯤인지.
// 회사 고르기는 coPeerMoveOf 와 같은 규칙(이름 같으면 시가총액 큰 쪽, 지금 보는 종목의 회사는 그 종목 · check · 값 없음 뺌 · CO_PMV_MIN 미만 null).
// 사분위는 sectors.js secQuantile 과 같은 선형 보간(엑셀 QUARTILE.INC), 회사 CO_DIST_IQ_MIN(8) 곳 미만이면 q1 · q3 = null.
// coSecDistOf(secList, indList, sym, snap) → null | {n, k:{chg|r5|r21: null | {n, pts:[{sym, v, ind, me}](작은 값 앞), lo, hi, q1, med, q3, me}}}
const CO_DIST_IQ_MIN = 8;
function coDistQ(a, p) {   // a 는 이미 작은 값 앞으로 정렬된 숫자 배열
  if (!a.length) return null;
  const h = (a.length - 1) * p, lo = Math.floor(h), hi = Math.ceil(h);
  return a[lo] + (a[hi] - a[lo]) * (h - lo);
}
function coDistFirms(list, sym) {
  const meX = list.find(v => v.sym === sym) || null, meKey = meX ? (meX.name || meX.sym) : null, best = {};
  list.forEach(x => {
    const k = x.name || x.sym, cur = best[k];
    if (meX && k === meKey) { best[k] = meX; return; }
    if (!cur || (x.cap_b || 0) > (cur.cap_b || 0)) best[k] = x;
  });
  return Object.keys(best).map(k => best[k]);
}
function coSecDistOf(secList, indList, sym, snap) {
  if (!Array.isArray(secList) || !secList.length || !snap) return null;
  const firms = coDistFirms(secList, sym), indSet = {}, out = { n: firms.length, k: {} };
  (Array.isArray(indList) ? indList : []).forEach(v => { indSet[v.sym] = 1; });
  let any = false;
  CO_PMV_K.forEach(([k]) => {
    const pts = firms.map(f => ({ sym: f.sym, v: snap[f.sym] && !snap[f.sym].check ? snap[f.sym][k] : null, ind: !!indSet[f.sym] && f.sym !== sym, me: f.sym === sym }))
      .filter(o => o.v != null && isFinite(o.v)).sort((p, q) => p.v - q.v || (p.sym < q.sym ? -1 : 1));
    if (pts.length < CO_PMV_MIN) { out.k[k] = null; return; }
    const a = pts.map(o => o.v), iq = a.length >= CO_DIST_IQ_MIN, meO = pts.find(o => o.me);
    out.k[k] = { n: pts.length, pts, lo: a[0], hi: a[a.length - 1], med: coPmvR2(coDistQ(a, 0.5)),
      q1: iq ? coPmvR2(coDistQ(a, 0.25)) : null, q3: iq ? coPmvR2(coDistQ(a, 0.75)) : null, me: meO ? meO.v : null };
    any = true;
  });
  return any ? out : null;
}
// 한 기간의 흩어짐 그림(SVG 글). 가로 = 등락률(왼쪽 낮음), 0% 점선 · 가운데 절반 띠 · 가운데 값 선 · 회사마다 짧은 세로 금(같은 산업은 파랑) · 이 종목은 노란 동그라미.
function coDistSvg(r) {
  const W = 340, H = 40, L = 6, R = 6, y0 = 10, y1 = 30;
  let a = Math.min(r.lo, 0), b = Math.max(r.hi, 0);
  if (b - a < 1) { a -= 0.5; b += 0.5; }
  const xp = v => (L + (v - a) / (b - a) * (W - L - R)).toFixed(1);
  let g = `<line x1="${xp(0)}" x2="${xp(0)}" y1="3" y2="${H - 3}" stroke="var(--muted)" stroke-width="1" stroke-dasharray="2 2"/>`;
  if (r.q1 != null && r.q3 != null) g += `<rect x="${xp(r.q1)}" y="${y0 - 3}" width="${Math.max(1, xp(r.q3) - xp(r.q1)).toFixed(1)}" height="${y1 - y0 + 6}" fill="var(--line)" rx="3"/>`;
  g += `<line x1="${xp(r.med)}" x2="${xp(r.med)}" y1="${y0 - 5}" y2="${y1 + 5}" stroke="var(--ink)" stroke-width="2"/>`;
  r.pts.filter(p => !p.me && !p.ind).forEach(p => { g += `<line x1="${xp(p.v)}" x2="${xp(p.v)}" y1="${y0 + 3}" y2="${y1 - 3}" stroke="var(--soft)" stroke-opacity=".55" stroke-width="1.2"/>`; });
  r.pts.filter(p => p.ind).forEach(p => { g += `<line x1="${xp(p.v)}" x2="${xp(p.v)}" y1="${y0}" y2="${y1}" stroke="var(--ma20)" stroke-width="2"/>`; });
  if (r.me != null) g += `<circle cx="${xp(r.me)}" cy="${(y0 + y1) / 2}" r="5.5" fill="var(--ma5)" stroke="var(--bg)" stroke-width="2"/>`;
  return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">${g}</svg>`;
}
function coSecDistSection(s, px, items, indList) {
  if (typeof X === "undefined" || !px || !px.sector || !Array.isArray(items)) return "";
  if (!(X.snapState === "ok" && X.snap && X.snap.items)) return "";   // 안내는 위 산업 칸이 이미 보임
  const secList = items.filter(v => v.sector === px.sector && v.type !== "etf");
  const o = coSecDistOf(secList, indList, s, X.snap.items); if (!o) return "";
  const nm0 = (X.data && X.data.sectors && X.data.sectors[px.sector]) || px.sector;
  const f1 = v => (v < 0 ? "\u2212" : v > 0 ? "+" : "\u00b1") + Math.abs(v).toFixed(1) + "%";
  const hasInd = CO_PMV_K.some(([k]) => o.k[k] && o.k[k].pts.some(p => p.ind));
  const rows = CO_PMV_K.map(([k, nm]) => {
    const r = o.k[k];
    if (!r) return `<div class="codrow"><p class="codcap"><b>${nm}</b> <span class="conone">센 회사 ${CO_PMV_MIN}곳 미만</span></p></div>`;
    const cap = `<b>${nm}</b> ${r.n}곳 · 가운데 ${f1(r.med)}` + (r.q1 != null ? ` · 가운데 절반 ${f1(r.q1)} ~ ${f1(r.q3)}` : "")
      + (r.me != null ? ` · <span class="codme">${esc(s)} ${f1(r.me)}</span>` : "");
    const lab = `${nm} 등락률 흩어짐: 낮음 ${f1(r.lo)}, 가운데 ${f1(r.med)}, 높음 ${f1(r.hi)}` + (r.me != null ? `, ${s} ${f1(r.me)}` : "");
    return `<div class="codrow" role="img" aria-label="${esc(lab)}"><p class="codcap">${cap}</p>${coDistSvg(r)}<p class="codax"><span>${f1(Math.min(r.lo, 0))}</span><span>${f1(Math.max(r.hi, 0))}</span></p></div>`;
  }).join("");
  const key = `<p class="codkey"><span><i class="kme"></i>${esc(s)}</span>${hasInd ? '<span><i class="kind"></i>같은 산업</span>' : ""}<span><i class="koth"></i>섹터의 다른 회사</span><span><i class="kmed"></i>가운데 값</span><span><i class="kiq"></i>가운데 절반</span></p>`;
  return `<h3 class="etfh codh">섹터 안에서 어디쯤인가 <small>${esc(nm0)} · ${o.n}곳 · ${esc(X.snap.as_of.slice(5).replace("-", "/"))} 종가</small></h3>`
    + `<div class="codist">${key}${rows}</div>`
    + `<p class="foot">위 "같은 섹터 회사들의 최근 등락" 표와 같은 회사들(회사 한 곳 한 번, 따로 확인이 필요한 종목 · 값 없는 종목 뺌, 분할 조정, 배당 미반영)의 등락률을 한 줄에 늘어놓은 그림입니다. 세로 금 하나가 회사 하나이고, 왼쪽일수록 낮습니다. 점선은 0%, 굵은 흰 선은 가운데 값, 회색 띠는 가운데 절반(아래 25% ~ 위 25% 자리, 회사 ${CO_DIST_IQ_MIN}곳 미만이면 없음)입니다. 그림 양 끝 글은 가장 낮은 · 높은 값(0% 가 밖이면 0%)입니다. 지난 등락의 흩어짐일 뿐 앞으로의 움직임이나 매수 · 매도 추천이 아니며 순위도 아닙니다.</p>`;
}
if (typeof module !== "undefined" && module.exports) Object.assign(module.exports, { coDistQ, coSecDistOf, coDistSvg });

// 2027-01-01 04:50 같은 종류 ETF 들 사이에서 어디쯤인가(목록 6 ETF 정보 · 로드맵 R) — ETF 정보에는 "종류"(펀드 이름 기준) 글만 있고,
// 같은 종류 ETF 들이 요즘 얼마나 오르내렸고 이 ETF 가 그 무리 안쪽인지 끝 쪽인지는 시장 탐색 "ETF 종류별" 카드를 따로 봐야 했다.
// 묶음 = explore.js etfCat(x).id 가 같은 ETF(펀드 이름의 낱말 · 운용사 공식 분류 아님, 새 규칙 없음). 파랑 = 세부 구분(etfCat detail)이 이 ETF 와 같고 비어 있지 않은 ETF.
// ETF 는 펀드 하나하나가 따로이므로 이름으로 묶지 않는다(같은 지수 ETF 도 각각 셈). check · 값 없음 뺌 · CO_PMV_MIN 곳 미만 null · 사분위는 coDistQ(CO_DIST_IQ_MIN 곳 미만 q1 · q3 null).
// coKindDistOf(items, sym, snap) → null | {id, label, detail, n, k:{chg|r5|r21: null | {n, pts, lo, hi, q1, med, q3, me}}}  (pts 모양은 coSecDistOf 와 같아 coDistSvg 를 그대로 씀)
function coKindDistOf(items, sym, snap) {
  if (!Array.isArray(items) || !snap || typeof etfCat !== "function") return null;
  const meX = items.find(v => v && v.sym === sym && v.type === "etf"); if (!meX) return null;
  const c0 = etfCat(meX); if (!c0) return null;
  const list = items.filter(v => v && v.type === "etf").map(v => ({ x: v, c: etfCat(v) })).filter(o => o.c && o.c.id === c0.id);
  const out = { id: c0.id, label: c0.label, detail: c0.detail || "", n: list.length, k: {} };
  let any = false;
  CO_PMV_K.forEach(([k]) => {
    const pts = list.map(o => ({ sym: o.x.sym, v: snap[o.x.sym] && !snap[o.x.sym].check ? snap[o.x.sym][k] : null, ind: !!c0.detail && o.c.detail === c0.detail && o.x.sym !== sym, me: o.x.sym === sym }))
      .filter(o => o.v != null && isFinite(o.v)).sort((p, q) => p.v - q.v || (p.sym < q.sym ? -1 : 1));
    if (pts.length < CO_PMV_MIN) { out.k[k] = null; return; }
    const a = pts.map(o => o.v), iq = a.length >= CO_DIST_IQ_MIN, meO = pts.find(o => o.me);
    const lowN = meO ? pts.filter(o => o.v < meO.v).length : null, highN = meO ? pts.filter(o => o.v > meO.v).length : null;
    out.k[k] = { n: pts.length, pts, lo: a[0], hi: a[a.length - 1], med: coPmvR2(coDistQ(a, 0.5)),
      q1: iq ? coPmvR2(coDistQ(a, 0.25)) : null, q3: iq ? coPmvR2(coDistQ(a, 0.75)) : null, me: meO ? meO.v : null, lowN, highN };
    any = true;
  });
  return any ? out : null;
}
function coKindDistSection(s, isEtf) {
  if (!isEtf || typeof X === "undefined" || !X.data || !Array.isArray(X.data.items)) return "";
  if (!(X.snapState === "ok" && X.snap && X.snap.items)) return "";   // 시세 요약 안내는 위 "같은 지수 ETF 견주기" · 시장 탐색이 이미 보임
  const o = coKindDistOf(X.data.items, s, X.snap.items);
  if (!o) return "";
  const f1 = v => { const r = Math.round(v * 10) / 10; return (r < 0 ? "\u2212" : r > 0 ? "+" : "\u00b1") + Math.abs(r).toFixed(1) + "%"; };   // 반올림 뒤 0 이면 ±
  const hasInd = CO_PMV_K.some(([k]) => o.k[k] && o.k[k].pts.some(p => p.ind));
  const rows = CO_PMV_K.map(([k, nm]) => {
    const r = o.k[k];
    if (!r) return `<div class="codrow"><p class="codcap"><b>${nm}</b> <span class="conone">센 ETF ${CO_PMV_MIN}개 미만</span></p></div>`;
    const cap = `<b>${nm}</b> ${r.n}개 · 가운데 ${f1(r.med)}` + (r.q1 != null ? ` · 가운데 절반 ${f1(r.q1)} ~ ${f1(r.q3)}` : "")
      + (r.me != null ? ` · <span class="codme">${esc(s)} ${f1(r.me)}</span> <small>(더 낮은 ${r.lowN}개 · 더 높은 ${r.highN}개)</small>` : ` · <span class="conone">${esc(s)} 값 없음</span>`);
    const lab = `${nm} 등락률 흩어짐: 낮음 ${f1(r.lo)}, 가운데 ${f1(r.med)}, 높음 ${f1(r.hi)}` + (r.me != null ? `, ${s} ${f1(r.me)}` : "");
    return `<div class="codrow" role="img" aria-label="${esc(lab)}"><p class="codcap">${cap}</p>${coDistSvg(r)}<p class="codax"><span>${f1(Math.min(r.lo, 0))}</span><span>${f1(Math.max(r.hi, 0))}</span></p></div>`;
  }).join("");
  const key = `<p class="codkey"><span><i class="kme"></i>${esc(s)}</span>${hasInd ? `<span><i class="kind"></i>같은 세부 구분(${esc(o.detail)})</span>` : ""}<span><i class="koth"></i>같은 종류의 다른 ETF</span><span><i class="kmed"></i>가운데 값</span><span><i class="kiq"></i>가운데 절반</span></p>`;
  const lev = o.id === "lev" ? " 레버리지 · 인버스 ETF 는 배수와 방향(오름 · 내림에 거는 것)이 서로 달라 한 줄에 놓으면 크게 갈라집니다 — 흩어짐만 참고하세요." : "";
  return `<h2 class="dsh">같은 종류 ETF 들 사이에서 어디쯤인가 <small>${esc(o.label)} · ${o.n}개 · ${esc(X.snap.as_of.slice(5).replace("-", "/"))} 종가</small></h2>`
    + (() => { try { return coKsumSection(s); } catch (e) { return ""; } })()   // 2027-01-01 15:51 같은 종류 ETF 한눈 요약
    + `<div class="codist cokd">${key}${rows}</div>`
    + `<p class="foot">시장 탐색 목록의 ETF 가운데 펀드 정식 이름의 낱말로 같은 종류("${esc(o.label)}", 운용사 · 거래소 공식 분류 아님)로 나뉜 ETF 들의 전일 · 5거래일 · 21거래일 등락률(시세 요약 저장본, 분배금 미반영 · 따로 확인이 필요한 종목 · 값 없는 종목 뺌)을 한 줄에 늘어놓은 그림입니다. 세로 금 하나가 ETF 하나이고 왼쪽일수록 낮습니다. 같은 지수를 따르는 ETF 도 각각 셉니다. 점선은 0%, 굵은 흰 선은 가운데 값, 회색 띠는 가운데 절반(아래 25% ~ 위 25% 자리, ${CO_DIST_IQ_MIN}개 미만이면 없음), 양 끝 글은 가장 낮은 · 높은 값(0% 가 밖이면 0%)입니다.${lev} 지난 등락의 흩어짐일 뿐 앞으로의 움직임이나 매수 · 매도 추천이 아니며 순위도 아닙니다.</p>`;
}
if (typeof module !== "undefined" && module.exports) Object.assign(module.exports, { coKindDistOf });

// ── 같은 종류 ETF 한눈 요약 (2027-01-01 15:51 개발 작업, 후보 6 ETF 정보 · 9 모바일 사용성 · 로드맵 R 보강) ──
// 15:31 주식 "같은 산업 종목" 한눈 요약(coPsumSection)의 ETF 판. "같은 종류 ETF 들 사이에서 어디쯤인가" h2 바로 아래(흩어짐 그림 앞)에
// 그 그림 · 아래 접힌 작은 칸 두 개(거래 활발도 견줌 · 운용자산 크기로 본 자리)의 맨 위 숫자를 한 상자에 모은다. ETF 파일이 없는 ETF(목록 100개)에도 보인다.
// 새 셈은 없다 — coKindDistOf · coKindLiqOf · coKindCapOf 를 그대로 쓰고, 등락 차이만 coPeerMoveOf 와 같은 식(coPmvR2(me − 가운데))으로 적는다.
// 꼴은 class finsum(CSS 같이 씀). "자세히"는 그 칸 제목(h2 · h3)을 찾아 접혀 있으면 펼치고 그 자리로 간다. 평가 · 전망 · 추천 아님.
const CO_KSUM_GO = { kmv: "같은 종류 ETF 들 사이에서 어디쯤인가", kliq: "같은 종류 ETF 들과 거래 활발도 견줌", kcap: "운용자산 크기로 본 자리" };
// items(시장 탐색 목록 전체) · s · snap(시세 요약 items | null) → null | {label, lines:[{id, …} | {id, why}]}
function coKsumOf(items, s, snap) {
  if (!Array.isArray(items)) return null;
  const lines = []; let label = "";
  if (snap) {
    // ① 같은 종류와 등락(이 ETF vs 같은 종류 가운데)
    const d = coKindDistOf(items, s, snap);
    if (d) {
      label = d.label;
      const its = CO_PMV_K.map(([k, nm]) => { const r = d.k[k]; return r && r.me != null ? { nm, me: r.me, diff: coPmvR2(r.me - r.med), n: r.n, lowN: r.lowN, highN: r.highN } : { nm, me: null }; });
      if (its.some(x => x.me != null)) lines.push({ id: "kmv", n: Math.max(...CO_PMV_K.map(([k]) => (d.k[k] ? d.k[k].n : 0))), items: its });
      else if (snap[s] && snap[s].check) lines.push({ id: "kmv", why: "이 ETF 는 시세 요약에서 확인 필요(큰 변동)로 표시되어 견주지 않음" });
      else lines.push({ id: "kmv", why: "이 ETF 등락 값이 없어 견주지 않음" });
    }
    // ② 거래 활발도(평소 대비 거래량 · 그날 거래대금, 같은 종류 가운데)
    const l = coKindLiqOf(items, s, snap);
    if (l) {
      label = label || l.label;
      const vr = l.k.vr, dv = l.k.dv;
      if ((vr && vr.me != null) || (dv && dv.me != null))
        lines.push({ id: "kliq", vr: vr ? vr.me : null, dv: dv ? dv.me : null, med: vr ? vr.med : null, n: vr ? vr.n : 0, above: vr && vr.me != null ? vr.above : null, below: vr && vr.me != null ? vr.below : null });
    }
  }
  // ③ 운용자산 크기(같은 종류 운용자산 합에서 몫 · 순위)
  const c = coKindCapOf(items, s);
  if (c && c.all.share != null) {
    label = label || c.label;
    lines.push({ id: "kcap", share: c.all.share, n: c.all.n, rank: c.all.bigger + 1, detail: c.detail, det: c.det && c.det.share != null ? c.det.share : null, detN: c.det ? c.det.n : 0, detRank: c.det && c.det.share != null ? c.det.bigger + 1 : null });
  }
  return lines.length ? { label, lines } : null;
}
// "같은 종류 ETF 들 사이에서 어디쯤인가" h2 바로 아래 "한눈 요약" 상자(HTML 글자)
function coKsumSection(s) {
  if (typeof X === "undefined" || !X.data || !Array.isArray(X.data.items)) return "";
  const snap = X.snapState === "ok" && X.snap && X.snap.items ? X.snap.items : null;
  const o = coKsumOf(X.data.items, s, snap); if (!o) return "";
  const tone = v => (v == null ? "" : v < 0 ? "down" : v > 0 ? "up" : "");
  const sv = t => `<small>${t}</small>`;
  const day = snap && X.snap.as_of ? esc(X.snap.as_of.slice(5).replace("-", "/")) + " 종가 기준" : "";
  const txt = L => {
    if (L.why) return `<span class="conone">${esc(L.why)}</span>`;
    if (L.id === "kmv") return L.items.map(x => `${x.nm} <b class="${tone(x.me)}">${coPmvPc(x.me)}</b>`).join(" · ")
      + sv("같은 종류 가운데보다 " + L.items.map(x => x.me == null ? x.nm + " –" : `${x.nm} <span class="${tone(x.diff)}">${coPmvPp(x.diff)}</span>`).join(" · "))
      + sv(`${L.n}개 견줌 · ${day}`);
    if (L.id === "kliq") return `평소 대비 거래량 <b>${coLiqTxt("vr", L.vr)}</b> · 그날 거래대금 <b>${coLiqTxt("dv", L.dv)}</b>`
      + sv(L.med != null ? `같은 종류 가운데 ${coLiqTxt("vr", L.med)}(${L.n}개)${L.above != null ? " · 더 많은 ETF " + L.above + " · 적은 ETF " + L.below : ""}` : "같은 종류 견줌은 센 ETF 가 모자라 없음")
      + sv(`${day} · 1배 = 평소만큼, 방향을 뜻하지 않음`);
    if (L.id === "kcap") return `같은 종류 운용자산 합의 <b>${coCapPc(L.share)}</b>(${L.n}개 중 ${L.rank}번째로 큼)`
      + (L.det != null ? ` · 세부 구분 ${esc(L.detail)} 합의 <b>${coCapPc(L.det)}</b>(${L.detN}개 중 ${L.detRank}번째)` : "")
      + sv("시장 탐색 목록 운용자산 저장본(etfdb.com, 기준일 미표시) · ETF 하나하나 따로 셈");
    return "";
  };
  const name = { kmv: "같은 종류와 등락", kliq: "거래 활발도", kcap: "운용자산 크기" };
  const li = o.lines.map(L => `<li><span class="finsumk">${name[L.id]}</span><span class="finsumv">${txt(L)}</span><button type="button" class="finsumgo" data-coksum="${L.id}" aria-label="${esc(CO_KSUM_GO[L.id])} 칸으로 가기">자세히</button></li>`).join("");
  return `<div class="finsum coksum" role="group" aria-label="같은 종류 ETF 한눈 요약"><p class="finsumh"><b>한눈 요약</b> <small>아래 그림 · 견줌 칸 맨 위 숫자 모음 · "자세히"를 누르면 그 칸으로 감</small></p><ul>${li}</ul>`
    + `<p class="foot">아래 그림 · 견줌 칸과 같은 파일 값으로 같은 셈을 한 것입니다(새 셈 없음). 묶음은 펀드 정식 이름의 낱말 기준("${esc(o.label)}", 운용사 · 거래소 공식 분류 아님)이고, 등락은 분배금 미반영, 가운데 값은 따로 확인이 필요한 ETF · 값 없는 ETF 를 뺀 값입니다. 지난 숫자를 모은 것이며 좋다 · 나쁘다는 평가 · 전망 · 매수 · 매도 추천이 아닙니다.</p></div>`;
}
// "자세히" → 그 칸 제목(h2 · h3)을 찾아 접혀 있으면 펼치고 바로가기 줄 높이만큼 띄워 그 자리로 간다(coPsumGo 와 같은 방식, h2 도 찾음)
function coKsumGo(id) {
  const want = CO_KSUM_GO[id], box = typeof document !== "undefined" ? document.getElementById("xCoView") : null; if (!want || !box) return;
  const own = h => { let t = ""; h.childNodes.forEach(n => { if (n.nodeType === 3 || (n.nodeType === 1 && !/^(SMALL|BUTTON|A)$/.test(n.tagName))) t += n.textContent; }); return t.replace(/\s+/g, " ").trim(); };
  const h = Array.from(box.querySelectorAll("h2, h3")).find(x => own(x) === want); if (!h) return;
  if (h.getAttribute("aria-expanded") === "false") h.click();
  const bar = document.getElementById("coJump"), off = bar && !bar.hidden ? bar.offsetHeight : 0;
  const y = Math.max(0, Math.round(scrollY + h.getBoundingClientRect().top - off - 6));
  try { scrollTo({ top: y, behavior: "smooth" }); } catch (e) { scrollTo(0, y); }
  try { h.focus({ preventScroll: true }); } catch (e) { /* 자리만 옮김 */ }
}
if (typeof module !== "undefined" && module.exports) Object.assign(module.exports, { CO_KSUM_GO, coKsumOf, coKsumSection, coKsumGo });

// 2027-01-01 04:10 주식 거래 활발도 견줌(목록 3 종목 비교 · 로드맵 O) — 기업 정보에는 등락만 있고 그날 얼마나 사고팔렸는지(평소보다 많았나, 회사 크기에 비해 많나)는 시장 탐색 목록을 따로 봐야 했다.
// 값 = 시세 요약 X.snap 의 dv_m(그날 거래대금, 종가 × 거래량 근사, 백만 달러) · vr(그날 거래량 ÷ 직전 20거래일 평균) 과
// 시가총액 대비 거래대금 % = dv_m ÷ (cap_b × 1000) × 100(cap_b 는 시장 탐색 목록의 시가총액, 십억 달러 — 기준일이 시세 요약과 다름, 어림).
// 회사 한 곳 한 번(coPeerMoveOf 와 같은 규칙: 이름이 같으면 시가총액 큰 쪽, 지금 보는 종목의 회사는 그 종목) · check · 값 없음 뺌 · CO_PMV_MIN 곳 미만이면 null.
// coLiqOf(list, sym, snap) → null | {n, k:{dv|vr|turn: null | {n, med, me, above, below}}}  (dv 는 달러, vr 소수 둘째, turn 소수 셋째 — 가운데 값도 같은 자리로 반올림)
const CO_LIQ_K = [["dv", "그날 거래대금"], ["vr", "평소 대비 거래량"], ["turn", "시가총액 대비 거래대금"]];
function coLiqVal(q, x, k) {
  if (!q || q.check) return null;
  if (k === "dv") return q.dv_m != null && isFinite(q.dv_m) && q.dv_m >= 0 ? q.dv_m * 1e6 : null;
  if (k === "vr") return q.vr != null && isFinite(q.vr) && q.vr >= 0 ? q.vr : null;
  if (k === "turn") return q.dv_m != null && isFinite(q.dv_m) && q.dv_m >= 0 && x && x.cap_b > 0 ? Math.round(q.dv_m / (x.cap_b * 1000) * 100 * 1000) / 1000 : null;
  return null;
}
function coLiqRound(k, v) { return k === "dv" ? Math.round(v) : k === "vr" ? Math.round(v * 100) / 100 : Math.round(v * 1000) / 1000; }
function coLiqOf(list, sym, snap) {
  if (!Array.isArray(list) || !list.length || !snap) return null;
  const meX = list.find(v => v.sym === sym) || null, meKey = meX ? (meX.name || meX.sym) : null, best = {};
  list.forEach(x => {
    const k = x.name || x.sym, cur = best[k];
    if (meX && k === meKey) { best[k] = meX; return; }
    if (!cur || (x.cap_b || 0) > (cur.cap_b || 0)) best[k] = x;
  });
  const firms = Object.keys(best).map(k => best[k]), out = { n: firms.length, k: {} };
  let any = false;
  CO_LIQ_K.forEach(([k]) => {
    const vals = firms.map(f => ({ sym: f.sym, v: coLiqVal(snap[f.sym], f, k) })).filter(o => o.v != null);
    if (vals.length < CO_PMV_MIN) { out.k[k] = null; return; }
    const a = vals.map(o => o.v).sort((p, q) => p - q), m = a.length >> 1;
    const med = coLiqRound(k, a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2);
    const meO = meX ? vals.find(o => o.sym === sym) : null, me = meO ? meO.v : null, others = vals.filter(o => o.sym !== sym);
    out.k[k] = { n: vals.length, med, me, above: me == null ? null : others.filter(o => o.v > me).length, below: me == null ? null : others.filter(o => o.v < me).length };
    any = true;
  });
  return any ? out : null;
}
function coLiqTxt(k, v) {
  if (v == null || !isFinite(v)) return "–";
  if (k === "dv") return etfUsd(v);
  if (k === "vr") return v.toFixed(2) + "배";
  return v.toFixed(v < 0.1 ? 3 : 2) + "%";
}
function coLiqSection(s, px, items, indList) {
  if (typeof X === "undefined" || !px || !Array.isArray(items)) return "";
  if (!(X.snapState === "ok" && X.snap && X.snap.items)) return "";   // 안내는 위 산업 칸이 이미 보임
  const q = X.snap.items[s];
  if (!q) return "";
  const io = Array.isArray(indList) && indList.length ? coLiqOf(indList, s, X.snap.items) : null;
  const secList = px.sector ? items.filter(v => v.sector === px.sector && v.type !== "etf") : [];
  const so = secList.length ? coLiqOf(secList, s, X.snap.items) : null;
  const meX = items.find(v => v.sym === s) || px;
  const mine = {}; CO_LIQ_K.forEach(([k]) => { mine[k] = coLiqVal(q, meX, k); });
  if (CO_LIQ_K.every(([k]) => mine[k] == null)) return "";
  const nm0 = (X.data && X.data.sectors && X.data.sectors[px.sector]) || px.sector || "";
  const cmp = (o, k) => { const r = o && o.k[k]; if (!r) return `<span class="conone">센 회사 ${CO_PMV_MIN}곳 미만</span>`;
    return `${coLiqTxt(k, r.med)}<small>${r.n}곳</small>${r.me == null ? "" : "<small>큰 곳 " + r.above + " · 작은 곳 " + r.below + "</small>"}`; };
  const rows = CO_LIQ_K.map(([k, nm]) => `<tr><td>${nm}</td><td>${coLiqTxt(k, mine[k])}</td><td>${io ? cmp(io, k) : "–"}</td><td>${so ? cmp(so, k) : "–"}</td></tr>`).join("");
  const day = X.snap.as_of.slice(5).replace("-", "/");
  return `<h3 class="etfh coliqh">거래가 얼마나 활발했나 <small>${esc(day)} 종가 기준 · 같은 산업 · 섹터와 견줌</small></h3>`
    + `<div class="tbl fintbl copmv cosmv coliq"><table aria-label="거래 활발도 견줌"><thead><tr><th>항목</th><th>${esc(s)}</th><th>같은 산업 가운데</th><th>${nm0 ? esc(nm0) + " " : "섹터 "}가운데</th></tr></thead><tbody class="num">${rows}</tbody></table></div>`
    + `<p class="foot">그날 거래대금 = 시세 요약의 ${esc(X.snap.as_of)} 종가 × 거래량(근사). 평소 대비 거래량 = 그날 거래량 ÷ 직전 20거래일 평균 거래량(1배보다 크면 평소보다 많이 거래됨). 시가총액 대비 거래대금 = 그날 거래대금 ÷ 시장 탐색 목록의 시가총액 × 100 — 시가총액은 목록을 만든 날 값이라 날짜가 달라 어림입니다. 가운데 값은 위 등락 칸과 같은 방법으로 셌습니다(회사 한 곳 한 번, 따로 확인이 필요한 종목 · 값 없는 종목 뺌). "큰 곳 · 작은 곳"은 그 묶음에서 이 종목보다 값이 큰 · 작은 회사 수입니다. 출처 ${esc(X.snap.source || "Alpaca")}, 거래량은 통합(SIP) 집계라 다른 출처와 몇 % 다를 수 있습니다. 지난 거래 기록을 견준 것일 뿐 매수 · 매도 신호나 순위가 아닙니다.</p>`;
}
if (typeof module !== "undefined" && module.exports) Object.assign(module.exports, { coLiqVal, coLiqOf, coLiqTxt });

// 2027-01-01 05:31 회사 크기 나눔 — 같은 산업 · 섹터 시가총액 합에서 이 종목(회사)이 차지하는 몫, 가운데 회사 크기, 큰 회사 쏠림.
// 회사 고르기는 coDistFirms(이름 같으면 시가총액 큰 쪽, 지금 보는 종목의 회사는 그 종목). 시가총액(cap_b, 십억 달러)이 없는 회사는 셈에서 뺀다.
// CO_PMV_MIN(3)곳 미만이면 null. 시가총액은 시장 탐색 목록 저장본 값(기준일 asof), 시세 요약과 무관.
// coCapShareOf(list, sym) → null | {n, total, me(이 종목 시가총액 | null), share(% | null), med, bigger, smaller, top3(큰 3곳 몫 %), half(큰 회사부터 더해 50% 가 되는 회사 수), top:[{sym, cap}](큰 3곳)}
const CO_CAP_TOP = 3;
function coCapShareOf(list, sym) {
  if (!Array.isArray(list) || !list.length) return null;
  const firms = coDistFirms(list, sym).filter(f => f.cap_b != null && isFinite(f.cap_b) && f.cap_b > 0)
    .sort((a, b) => b.cap_b - a.cap_b || (a.sym < b.sym ? -1 : 1));
  if (firms.length < CO_PMV_MIN) return null;
  const total = firms.reduce((t, f) => t + f.cap_b, 0), meF = firms.find(f => f.sym === sym) || null;
  const a = firms.map(f => f.cap_b).slice().sort((p, q) => p - q);
  let acc = 0, half = 0;
  for (const f of firms) { acc += f.cap_b; half++; if (acc >= total / 2) break; }
  const r1 = v => Math.round(v * 10) / 10;
  return {
    n: firms.length, total: r1(total), me: meF ? meF.cap_b : null,
    share: meF ? Math.round(meF.cap_b / total * 10000) / 100 : null,
    med: r1(coDistQ(a, 0.5)),
    bigger: meF ? firms.filter(f => f.cap_b > meF.cap_b).length : null,
    smaller: meF ? firms.filter(f => f.cap_b < meF.cap_b).length : null,
    top3: Math.round(firms.slice(0, CO_CAP_TOP).reduce((t, f) => t + f.cap_b, 0) / total * 10000) / 100,
    half, top: firms.slice(0, CO_CAP_TOP).map(f => ({ sym: f.sym, cap: f.cap_b }))
  };
}
function coCapPc(v) { return v == null ? "–" : (v >= 10 ? v.toFixed(1) : v.toFixed(2)) + "%"; }
function coCapSection(s, px, items, indList) {
  if (!px || !px.sector || !Array.isArray(items) || typeof capText !== "function") return "";
  const secList = items.filter(v => v.sector === px.sector && v.type !== "etf");
  const so = coCapShareOf(secList, s); if (!so) return "";
  const io = Array.isArray(indList) && indList.length ? coCapShareOf(indList, s) : null;
  const nm0 = (typeof X !== "undefined" && X.data && X.data.sectors && X.data.sectors[px.sector]) || px.sector;
  const indOfSec = io ? Math.round(io.total / so.total * 10000) / 100 : null;
  const bar = (o, lab) => o.share == null ? "" : `<span class="cocapbar" role="img" aria-label="${esc(lab)} 시가총액 합 가운데 ${esc(s)} ${coCapPc(o.share)}"><i style="width:${Math.max(0.6, Math.min(100, o.share)).toFixed(1)}%"></i></span>`;
  const row = (o, lab) => {
    if (!o) return `<tr><td>${lab}</td><td colspan="3"><span class="conone">시가총액을 아는 회사 ${CO_PMV_MIN}곳 미만</span></td></tr>`;
    const meCell = o.share == null ? "–" : `${coCapPc(o.share)}${bar(o, lab)}<small>더 큰 곳 ${o.bigger} · 작은 곳 ${o.smaller}</small>`;
    return `<tr><td>${lab}<small>${o.n}곳</small><small>합 ${capText(o.total)}</small></td><td>${meCell}</td><td>${capText(o.med)}</td>`
      + `<td>${coCapPc(o.top3)}<small>${o.top.map(t => esc(t.sym)).join(" · ")}</small><small>절반까지 ${o.half}곳</small></td></tr>`;
  };
  const meX = items.find(v => v.sym === s);
  const asof = meX && meX.asof ? meX.asof : null;
  const indLine = indOfSec == null ? "" : `<p class="cosoon cocapind">같은 산업(${esc(px.industry || "")}) ${io.n}곳의 시가총액 합은 ${esc(nm0)} 섹터 합의 <b class="num">${coCapPc(indOfSec)}</b>입니다.</p>`;
  return `<h3 class="etfh cocaph">회사 크기로 본 자리 <small>시가총액 · ${asof ? esc(asof.slice(5).replace("-", "/")) + " 무렵 저장본" : "목록 저장본"}</small></h3>`
    + `<div class="tbl fintbl copmv cosmv cocap"><table aria-label="같은 산업 · 섹터 시가총액 나눔"><thead><tr><th>묶음</th><th>${esc(s)} 몫</th><th>가운데 회사 크기</th><th>큰 ${CO_CAP_TOP}곳 몫</th></tr></thead><tbody class="num">${row(io, "같은 산업")}${row(so, esc(nm0) + " 섹터")}</tbody></table></div>`
    + indLine
    + `<p class="foot">시장 탐색 목록(S&amp;P 500 · 나스닥 100 중심, 출처 stockanalysis.com 저장본 2026-12-10 ~ 12-11)의 시가총액으로 셌습니다. 회사 한 곳은 한 번만 셌고(같은 회사의 다른 주식은 빼고, 지금 보는 종목은 그 종목 값), 시가총액이 없는 회사는 뺐습니다. "몫"은 묶음 시가총액 합 가운데 이 종목 회사가 차지하는 비율, "가운데 회사 크기"는 회사들을 크기로 줄 세운 가운데 값, "큰 ${CO_CAP_TOP}곳 몫"은 가장 큰 ${CO_CAP_TOP}곳의 합이 차지하는 비율, "절반까지"는 큰 회사부터 더해 합의 절반이 되는 회사 수(작을수록 소수 회사에 쏠림)입니다. 목록에 없는 회사는 들지 않아 실제 산업 · 섹터 전체와 다릅니다. 회사 크기를 나눠 본 것일 뿐 매수 · 매도 추천이 아니며 순위도 아닙니다.</p>`;
}
if (typeof module !== "undefined" && module.exports) Object.assign(module.exports, { coCapShareOf, coCapPc });

// ── 같은 산업 · 섹터 한눈 요약 (2027-01-01 15:31 개발 작업, 후보 3 종목 비교 · 9 모바일 사용성 · 로드맵 O 보강) ──
// "같은 산업 종목" 아래 견줌 작은 칸(h3) 네 개는 휴대폰에서 접혀 있다(cosub.js). 그 네 칸의 맨 위 숫자를 h2 바로 아래 한 상자에 모으고,
// 줄마다 "자세히"로 그 칸을 펼쳐 그 자리로 간다. 새 셈은 없다 — coPeerMoveOf · coSecMoveOf · coLiqOf/coLiqVal · coCapShareOf 를 그대로 쓴다.
// 꼴은 재무 · ETF 한눈 요약과 같은 class finsum(CSS 같이 씀). 평가 · 전망 · 추천 아님.
const CO_PSUM_GO = { pmv: "같은 산업 회사들의 최근 등락", smv: "같은 섹터 회사들의 최근 등락", liq: "거래가 얼마나 활발했나", cap: "회사 크기로 본 자리" };
// s · px(목록의 이 종목 줄) · items(시장 탐색 목록 전체) · indList(같은 산업 목록) · snap(시세 요약 items | null)
//  → null | {lines:[{id, …} | {id, why}]}
function coPsumOf(s, px, items, indList, snap) {
  if (!px || !Array.isArray(items)) return null;
  const lines = [], ind = Array.isArray(indList) ? indList : [];
  const secList = px.sector ? items.filter(v => v.sector === px.sector && v.type !== "etf") : [];
  const per = o => CO_PMV_K.map(([k, nm]) => { const r = o && o.k[k]; return r && r.me != null ? { nm, me: r.me, diff: r.diff, n: r.n, above: r.above } : { nm, me: null }; });
  if (snap) {
    // ① 같은 산업 등락(이 종목 vs 산업 가운데)
    if (ind.length > 1) {
      const o = coPeerMoveOf(ind, s, snap), p = per(o);
      if (p.some(x => x.me != null)) lines.push({ id: "pmv", n: o.n, items: p });
      else if (snap[s] && snap[s].check) lines.push({ id: "pmv", why: "이 종목은 시세 요약에서 확인 필요(큰 변동)로 표시되어 견주지 않음" });
      else if (o) lines.push({ id: "pmv", why: "이 종목 등락 값이 없어 견주지 않음" });
    }
    // ② 같은 섹터 등락(이 종목 vs 섹터 가운데)
    if (secList.length) {
      const o = coSecMoveOf(secList, ind, s, snap), p = per(o);
      if (p.some(x => x.me != null)) lines.push({ id: "smv", n: o.n, items: p });
    }
    // ③ 거래 활발도(평소 대비 거래량 · 그날 거래대금, 같은 산업 가운데)
    const q = snap[s];
    if (q) {
      const meX = items.find(v => v.sym === s) || px, vr = coLiqVal(q, meX, "vr"), dv = coLiqVal(q, meX, "dv");
      if (vr != null || dv != null) {
        const io = ind.length > 1 ? coLiqOf(ind, s, snap) : null, r = io && io.k.vr;
        lines.push({ id: "liq", vr, dv, med: r ? r.med : null, n: r ? r.n : 0, above: r && r.me != null ? r.above : null, below: r && r.me != null ? r.below : null });
      }
    }
  }
  // ④ 회사 크기(같은 산업 · 섹터 시가총액 합에서 몫)
  const so = secList.length ? coCapShareOf(secList, s) : null;
  if (so && so.share != null) {
    const io = ind.length ? coCapShareOf(ind, s) : null;
    lines.push({ id: "cap", sec: so.share, secN: so.n, secRank: so.bigger + 1, ind: io && io.share != null ? io.share : null, indN: io ? io.n : 0, indRank: io && io.share != null ? io.bigger + 1 : null });
  }
  return lines.length ? { lines } : null;
}
// "같은 산업 종목" h2 바로 아래 "한눈 요약" 상자(HTML 글자)
function coPsumSection(s, px, items, indList) {
  if (!px) return "";
  const snap = typeof X !== "undefined" && X.snapState === "ok" && X.snap && X.snap.items ? X.snap.items : null;
  const o = coPsumOf(s, px, items, indList, snap); if (!o) return "";
  const tone = v => (v == null ? "" : v < 0 ? "down" : v > 0 ? "up" : "");
  const sv = t => `<small>${t}</small>`;
  const day = snap && X.snap.as_of ? esc(X.snap.as_of.slice(5).replace("-", "/")) + " 종가 기준" : "";
  const nm0 = (typeof X !== "undefined" && X.data && X.data.sectors && X.data.sectors[px.sector]) || px.sector || "섹터";
  const mv = (L, who) => L.items.map(x => `${x.nm} <b class="${tone(x.me)}">${coPmvPc(x.me)}</b>`).join(" · ")
    + sv(`${who} 가운데보다 ` + L.items.map(x => x.me == null ? x.nm + " –" : `${x.nm} <span class="${tone(x.diff)}">${coPmvPp(x.diff)}</span>`).join(" · "))
    + sv(`${L.n}곳 견줌 · ${day}`);
  const txt = L => {
    if (L.why) return `<span class="conone">${esc(L.why)}</span>`;
    if (L.id === "pmv") return mv(L, "같은 산업");
    if (L.id === "smv") return mv(L, esc(nm0) + " 섹터");
    if (L.id === "liq") return `평소 대비 거래량 <b>${coLiqTxt("vr", L.vr)}</b> · 그날 거래대금 <b>${coLiqTxt("dv", L.dv)}</b>`
      + sv(L.med != null ? `같은 산업 가운데 ${coLiqTxt("vr", L.med)}(${L.n}곳)${L.above != null ? " · 더 많은 곳 " + L.above + " · 적은 곳 " + L.below : ""}` : "같은 산업 견줌은 센 회사가 모자라 없음")
      + sv(`${day} · 1배 = 평소만큼, 방향을 뜻하지 않음`);
    if (L.id === "cap") return (L.ind != null ? `같은 산업 시가총액 합의 <b>${coCapPc(L.ind)}</b>(${L.indN}곳 중 ${L.indRank}번째로 큼) · ` : "")
      + `${esc(nm0)} 섹터 합의 <b>${coCapPc(L.sec)}</b>(${L.secN}곳 중 ${L.secRank}번째)` + sv("시장 탐색 목록 시가총액 저장본 · 회사 한 곳 한 번");
    return "";
  };
  const name = { pmv: "같은 산업과 등락", smv: "같은 섹터와 등락", liq: "거래 활발도", cap: "회사 크기" };
  const li = o.lines.map(L => `<li><span class="finsumk">${name[L.id]}</span><span class="finsumv">${txt(L)}</span><button type="button" class="finsumgo" data-copsum="${L.id}" aria-label="${esc(CO_PSUM_GO[L.id])} 칸 펼쳐 보기">자세히</button></li>`).join("");
  const wait = !snap && typeof X !== "undefined" && X.snapState !== "failed" ? " 시세 요약을 읽는 중이면 등락 · 거래 줄은 다 읽은 뒤 생깁니다." : (!snap ? " 시세 요약 파일을 읽지 못해 등락 · 거래 줄은 비어 있습니다." : "");
  return `<div class="finsum copsum" role="group" aria-label="같은 산업 · 섹터 한눈 요약"><p class="finsumh"><b>한눈 요약</b> <small>아래 견줌 칸 맨 위 숫자 모음 · "자세히"를 누르면 그 칸이 펼쳐짐</small></p><ul>${li}</ul>`
    + `<p class="foot">아래 견줌 칸과 같은 파일 값으로 같은 셈을 한 것입니다(새 셈 없음). 등락은 분할 조정 · 배당 미반영, 가운데 값은 회사 한 곳 한 번 · 따로 확인이 필요한 종목을 뺀 값입니다.${wait} 지난 숫자를 모은 것이며 좋다 · 나쁘다는 평가 · 전망 · 매수 · 매도 추천이 아닙니다.</p></div>`;
}
// "자세히" → 그 작은 칸 제목(h3)을 찾아 접혀 있으면 펼치고 바로가기 줄 높이만큼 띄워 그 자리로 간다(etfSumGo 와 같은 방식, 제목표만 다름)
function coPsumGo(id) {
  const want = CO_PSUM_GO[id], box = typeof document !== "undefined" ? document.getElementById("xCoView") : null; if (!want || !box) return;
  const own = h => { let t = ""; h.childNodes.forEach(n => { if (n.nodeType === 3 || (n.nodeType === 1 && !/^(SMALL|BUTTON|A)$/.test(n.tagName))) t += n.textContent; }); return t.replace(/\s+/g, " ").trim(); };
  const h = Array.from(box.querySelectorAll("h3")).find(x => own(x) === want); if (!h) return;
  if (h.getAttribute("aria-expanded") === "false") h.click();
  const bar = document.getElementById("coJump"), off = bar && !bar.hidden ? bar.offsetHeight : 0;
  const y = Math.max(0, Math.round(scrollY + h.getBoundingClientRect().top - off - 6));
  try { scrollTo({ top: y, behavior: "smooth" }); } catch (e) { scrollTo(0, y); }
  try { h.focus({ preventScroll: true }); } catch (e) { /* 자리만 옮김 */ }
}
if (typeof module !== "undefined" && module.exports) Object.assign(module.exports, { CO_PSUM_GO, coPsumOf, coPsumSection, coPsumGo });

// 2027-01-01 05:10 같은 종류 ETF 들 사이 거래 활발도(목록 6 ETF 정보 · 로드맵 R) — 01:52 "거래 활발도"는 ETF 파일이 있는 6개만, SPY 하고만 견줘,
// 시장 탐색 목록의 다른 ETF(100개)는 같은 종류 ETF 들보다 많이 · 적게 사고팔렸는지 알 수 없었다.
// 묶음 = 04:50 coKindDistOf 와 같음(explore.js etfCat(x).id 같음, ETF 는 하나하나 따로 셈 — 이름으로 묶지 않음), 세부 구분 = etfCat detail 이 비지 않고 같음.
// 값 = coLiqVal 그대로(dv = dv_m × 1e6 달러 · vr = 시세 요약 vr · turn = dv_m ÷ (cap_b × 1000) × 100 — ETF 의 cap_b 는 목록의 운용자산, 기준일 다름 · 어림).
// 가운데 값 = 정렬 뒤 가운데(짝수면 두 값 평균, coLiqOf 와 같음) → coLiqRound. check · 값 없음 뺌 · CO_PMV_MIN 개 미만이면 null.
// coKindLiqOf(items, sym, snap) → null | {id, label, detail, n, nd, k:{dv|vr|turn: null | {n, med, me, above, below, d: null | {n, med}}}}
function coKindLiqMed(k, a) { const b = a.slice().sort((p, q) => p - q), m = b.length >> 1; return coLiqRound(k, b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2); }
function coKindLiqOf(items, sym, snap) {
  if (!Array.isArray(items) || !snap || typeof etfCat !== "function") return null;
  const meX = items.find(v => v && v.sym === sym && v.type === "etf"); if (!meX) return null;
  const c0 = etfCat(meX); if (!c0) return null;
  const list = items.filter(v => v && v.type === "etf").map(v => ({ x: v, c: etfCat(v) })).filter(o => o.c && o.c.id === c0.id);
  const dl = c0.detail ? list.filter(o => o.c.detail === c0.detail) : [];
  const out = { id: c0.id, label: c0.label, detail: c0.detail || "", n: list.length, nd: dl.length, k: {} };
  let any = false;
  CO_LIQ_K.forEach(([k]) => {
    const vals = list.map(o => ({ sym: o.x.sym, v: coLiqVal(snap[o.x.sym], o.x, k) })).filter(o => o.v != null);
    if (vals.length < CO_PMV_MIN) { out.k[k] = null; return; }
    const meO = vals.find(o => o.sym === sym), me = meO ? meO.v : null, others = vals.filter(o => o.sym !== sym);
    const dv = dl.map(o => coLiqVal(snap[o.x.sym], o.x, k)).filter(v => v != null);
    out.k[k] = { n: vals.length, med: coKindLiqMed(k, vals.map(o => o.v)), me,
      above: me == null ? null : others.filter(o => o.v > me).length, below: me == null ? null : others.filter(o => o.v < me).length,
      d: dv.length >= CO_PMV_MIN ? { n: dv.length, med: coKindLiqMed(k, dv) } : null };
    any = true;
  });
  return any ? out : null;
}
function coKindLiqSection(s, isEtf) {
  if (!isEtf || typeof X === "undefined" || !X.data || !Array.isArray(X.data.items)) return "";
  if (!(X.snapState === "ok" && X.snap && X.snap.items)) return "";
  const o = coKindLiqOf(X.data.items, s, X.snap.items);
  if (!o || CO_LIQ_K.every(([k]) => !o.k[k] || o.k[k].me == null)) return "";
  const hasD = CO_LIQ_K.some(([k]) => o.k[k] && o.k[k].d);
  const nmOf = (k, nm) => (k === "turn" ? "운용자산 대비 거래대금" : nm);
  const rows = CO_LIQ_K.map(([k, nm]) => {
    const r = o.k[k];
    if (!r) return `<tr><td>${nmOf(k, nm)}</td><td>–</td><td><span class="conone">센 ETF ${CO_PMV_MIN}개 미만</span></td>${hasD ? "<td>–</td>" : ""}</tr>`;
    const kc = `${coLiqTxt(k, r.med)}<small>${r.n}개</small>${r.me == null ? "" : "<small>큰 " + r.above + " · 작은 " + r.below + "</small>"}`;
    const dc = !hasD ? "" : `<td>${r.d ? coLiqTxt(k, r.d.med) + "<small>" + r.d.n + "개</small>" : `<span class="conone">${CO_PMV_MIN}개 미만</span>`}</td>`;
    return `<tr><td>${nmOf(k, nm)}</td><td>${coLiqTxt(k, r.me)}</td><td>${kc}</td>${dc}</tr>`;
  }).join("");
  const day = X.snap.as_of.slice(5).replace("-", "/");
  return `<h3 class="etfh cokliqh">같은 종류 ETF 들과 거래 활발도 견줌 <small>${esc(o.label)} · ${o.n}개${hasD ? " · 세부 구분 " + esc(o.detail) + " " + o.nd + "개" : ""} · ${esc(day)} 종가</small></h3>`
    + `<div class="tbl fintbl copmv cosmv coliq cokliq"><table aria-label="같은 종류 ETF 거래 활발도 견줌"><thead><tr><th>항목</th><th>${esc(s)}</th><th>같은 종류 가운데</th>${hasD ? `<th>세부 구분 가운데</th>` : ""}</tr></thead><tbody class="num">${rows}</tbody></table></div>`
    + `<p class="foot">묶음은 위 "같은 종류 ETF 들 사이에서 어디쯤인가"와 같습니다(펀드 정식 이름의 낱말 기준, 운용사 · 거래소 공식 분류 아님, 같은 지수 ETF 도 각각 셈). 그날 거래대금 = 시세 요약의 ${esc(X.snap.as_of)} 종가 × 거래량(근사). 평소 대비 거래량 = 그날 거래량 ÷ 직전 20거래일 평균. 운용자산 대비 거래대금 = 그날 거래대금 ÷ 시장 탐색 목록의 운용자산 × 100 — 운용자산은 목록을 만든 날 값이라 날짜가 달라 어림입니다. "큰 · 작은"은 같은 종류에서 이 ETF 보다 값이 큰 · 작은 ETF 수입니다. 세부 구분 = 같은 종류 안에서 이름으로 더 나눈 무리(이 ETF 포함, 3개 이상일 때만)(따로 확인이 필요한 종목 · 값 없는 종목 뺌). 출처 ${esc(X.snap.source || "Alpaca")}. 호가 차이(스프레드)는 이 화면에 없습니다. 지난 거래 기록을 견준 것일 뿐 매수 · 매도 신호나 순위가 아닙니다.</p>`;
}
if (typeof module !== "undefined" && module.exports) Object.assign(module.exports, { coKindLiqMed, coKindLiqOf });

// 2027-01-01 05:50 같은 종류 ETF 들 사이 운용자산 크기(목록 6 ETF 정보 · 로드맵 R) — 05:31 "회사 크기로 본 자리"는 주식만(같은 산업 · 섹터 시가총액),
// ETF 는 기본 정보의 "수집된 ETF 100개 중 N번째"뿐이라 같은 종류 ETF 들 안에서 이 ETF 가 운용자산의 얼마만큼을 차지하고 몇몇 큰 ETF 에 쏠렸는지 알 수 없었다.
// 묶음 = 04:50 coKindDistOf 와 같음(explore.js etfCat(x).id 같음, ETF 는 하나하나 따로 셈 — 이름으로 묶지 않음), 세부 구분 = etfCat detail 이 비지 않고 같음(이 ETF 포함).
// 셈 = coCapShareOf 와 같은 뜻(cap_b = 목록의 운용자산, 없거나 0 이하 뺌, CO_PMV_MIN 개 미만 null, 가운데 coDistQ 0.5, half = 큰 것부터 더해 합의 절반 이상까지 개수, 큰 CO_CAP_TOP 개 몫).
// coKindCapOf(items, sym) → null | {id, label, detail, all: coKindCapStat, det: coKindCapStat | null}
// coKindCapStat(list, sym) → null | {n, total, me, share, med, bigger, smaller, top3, half, top:[{sym, cap}]}
function coKindCapStat(list, sym) {
  const fs = (Array.isArray(list) ? list : []).filter(f => f && f.cap_b != null && isFinite(f.cap_b) && f.cap_b > 0)
    .sort((a, b) => b.cap_b - a.cap_b || (a.sym < b.sym ? -1 : 1));
  if (fs.length < CO_PMV_MIN) return null;
  const total = fs.reduce((t, f) => t + f.cap_b, 0), meF = fs.find(f => f.sym === sym) || null;
  const a = fs.map(f => f.cap_b).slice().sort((p, q) => p - q);
  let acc = 0, half = 0;
  for (const f of fs) { acc += f.cap_b; half++; if (acc >= total / 2) break; }
  const r1 = v => Math.round(v * 10) / 10, pc = v => Math.round(v / total * 10000) / 100;
  return {
    n: fs.length, total: r1(total), me: meF ? meF.cap_b : null, share: meF ? pc(meF.cap_b) : null,
    med: r1(coDistQ(a, 0.5)),
    bigger: meF ? fs.filter(f => f.cap_b > meF.cap_b).length : null,
    smaller: meF ? fs.filter(f => f.cap_b < meF.cap_b).length : null,
    top3: pc(fs.slice(0, CO_CAP_TOP).reduce((t, f) => t + f.cap_b, 0)),
    half, top: fs.slice(0, CO_CAP_TOP).map(f => ({ sym: f.sym, cap: f.cap_b }))
  };
}
function coKindCapOf(items, sym) {
  if (!Array.isArray(items) || typeof etfCat !== "function") return null;
  const meX = items.find(v => v && v.sym === sym && v.type === "etf"); if (!meX) return null;
  const c0 = etfCat(meX); if (!c0) return null;
  const list = items.filter(v => v && v.type === "etf").map(v => ({ x: v, c: etfCat(v) })).filter(o => o.c && o.c.id === c0.id);
  const all = coKindCapStat(list.map(o => o.x), sym); if (!all) return null;
  const det = c0.detail ? coKindCapStat(list.filter(o => o.c.detail === c0.detail).map(o => o.x), sym) : null;
  return { id: c0.id, label: c0.label, detail: c0.detail || "", all, det };
}
function coKindCapSection(s, isEtf) {
  if (!isEtf || typeof X === "undefined" || !X.data || !Array.isArray(X.data.items) || typeof capText !== "function") return "";
  const o = coKindCapOf(X.data.items, s);
  if (!o || o.all.share == null) return "";
  const bar = (r, lab) => r.share == null ? "" : `<span class="cocapbar" role="img" aria-label="${esc(lab)} 운용자산 합 가운데 ${esc(s)} ${coCapPc(r.share)}"><i style="width:${Math.max(0.6, Math.min(100, r.share)).toFixed(1)}%"></i></span>`;
  const row = (r, lab) => {
    if (!r) return `<tr><td>${lab}</td><td colspan="3"><span class="conone">운용자산을 아는 ETF ${CO_PMV_MIN}개 미만</span></td></tr>`;
    const meCell = r.share == null ? "–" : `${coCapPc(r.share)}${bar(r, lab)}<small>더 큰 ETF ${r.bigger} · 작은 ETF ${r.smaller}</small>`;
    return `<tr><td>${lab}<small>${r.n}개</small><small>합 ${capText(r.total)}</small></td><td>${meCell}</td><td>${capText(r.med)}</td>`
      + `<td>${coCapPc(r.top3)}<small>${r.top.map(t => esc(t.sym)).join(" · ")}</small><small>절반까지 ${r.half}개</small></td></tr>`;
  };
  const meX = X.data.items.find(v => v.sym === s), asof = meX && meX.asof ? meX.asof : null;
  const detRow = o.detail ? row(o.det, "세부 구분 " + esc(o.detail)) : "";
  const detLine = o.det ? `<p class="cosoon cocapind">세부 구분(${esc(o.detail)}) ${o.det.n}개의 운용자산 합은 ${esc(o.label)} 종류 합의 <b class="num">${coCapPc(Math.round(o.det.total / o.all.total * 10000) / 100)}</b>입니다.</p>` : "";
  return `<h3 class="etfh cokcaph">운용자산 크기로 본 자리 <small>${esc(o.label)} · ${o.all.n}개 · ${asof ? esc(asof.slice(5).replace("-", "/")) + " 기준" : "etfdb.com 저장본 · 기준일 미표시"}</small></h3>`
    + `<div class="tbl fintbl copmv cosmv cocap cokcap"><table aria-label="같은 종류 ETF 운용자산 나눔"><thead><tr><th>묶음</th><th>${esc(s)} 몫</th><th>가운데 ETF 크기</th><th>큰 ${CO_CAP_TOP}개 몫</th></tr></thead><tbody class="num">${row(o.all, "같은 종류 " + esc(o.label))}${detRow}</tbody></table></div>`
    + detLine
    + `<p class="foot">묶음은 위 "같은 종류 ETF 들 사이에서 어디쯤인가"와 같습니다(펀드 정식 이름의 낱말 기준, 운용사 · 거래소 공식 분류 아님, 같은 지수를 따르는 ETF 도 각각 셈). 운용자산은 시장 탐색 목록(운용자산 큰 ETF 100개, 출처 etfdb.com 저장본 — 출처에 운용자산 기준일이 적혀 있지 않음)의 값이라 지금과 다르고, 운용자산을 모르는 ETF 는 뺐습니다. "몫"은 묶음 운용자산 합 가운데 이 ETF 가 차지하는 비율, "가운데 ETF 크기"는 ETF 들을 크기로 줄 세운 가운데 값, "큰 ${CO_CAP_TOP}개 몫"은 가장 큰 ${CO_CAP_TOP}개의 합이 차지하는 비율, "절반까지"는 큰 ETF 부터 더해 합의 절반이 되는 개수(작을수록 소수 ETF 에 쏠림)입니다. 목록에 없는 ETF 는 들지 않아 실제 시장 전체와 다릅니다. 운용자산 크기를 나눠 본 것일 뿐 매수 · 매도 추천이 아니며 순위도 아닙니다.</p>`;
}
if (typeof module !== "undefined" && module.exports) Object.assign(module.exports, { coKindCapStat, coKindCapOf });
// 2027-01-01 06:50 ETF "같은 종류 ETF" 목록(주식의 "같은 산업 종목" 목록에 맞춘 ETF 판). 묶음은 coKindDistOf 와 같음(explore.js etfCat id, 펀드 이름 기준).
// coKindListOf(items, sym) → null | {id, label, detail, list:[x] 운용자산 큰 순(운용자산 없음은 맨 뒤 · 같으면 티커 순), det(같은 세부 구분 개수, 이 ETF 포함)}
// 이 ETF 말고 같은 종류가 하나도 없으면 null. 정렬은 coPeerSortOf(06:31) 를 그대로 쓰고, 고른 값은 CO.kindSort(새로 고치면 처음으로).
function coKindListOf(items, sym) {
  if (!Array.isArray(items) || typeof etfCat !== "function") return null;
  const meX = items.find(v => v && v.sym === sym && v.type === "etf"); if (!meX) return null;
  const c0 = etfCat(meX); if (!c0) return null;
  const list = items.filter(v => v && v.type === "etf" && (etfCat(v) || {}).id === c0.id)
    .sort((a, b) => (b.cap_b == null ? -1 : b.cap_b) - (a.cap_b == null ? -1 : a.cap_b) || (a.sym < b.sym ? -1 : 1));
  if (list.length < 2) return null;
  const det = c0.detail ? list.filter(v => (etfCat(v) || {}).detail === c0.detail).length : 0;
  return { id: c0.id, label: c0.label, detail: c0.detail || "", list, det };
}
function coKindListSection(s, isEtf) {
  if (!isEtf || typeof X === "undefined" || !X.data || !Array.isArray(X.data.items) || typeof capText !== "function") return "";
  const o = coKindListOf(X.data.items, s); if (!o) return "";
  const key = CO.kindSort || "cap", snap = X.snapState === "ok" && X.snap && X.snap.items ? X.snap.items : null;
  if (key !== "cap" && !snap && X.snapState === "idle" && typeof loadSnapshot === "function") { try { loadSnapshot(); } catch (e) {} }
  const ps = coPeerSortOf(o.list, key, snap), slist = ps.rows.map(r => r.x), pv = {};
  ps.rows.forEach(r => { pv[r.x.sym] = r.v; });
  const pmax = ps.sorted ? Math.max(0, ...ps.rows.filter(r => r.v != null).map(r => Math.abs(r.v))) : 0;
  const max = Math.max(...o.list.map(v => v.cap_b || 0)) || 1;
  const opt = CO_PSORT.map(([v, t]) => [v, v === "cap" ? "운용자산 큰 순" : t]);
  const nm = (opt.find(p => p[0] === key) || opt[0])[1];
  const note = key === "cap" ? "" : !ps.sorted
    ? (X.snapState === "failed" ? "시세 요약 파일을 읽지 못해 운용자산 큰 순으로 보입니다." : "시세 요약을 읽는 중이라 잠시 운용자산 큰 순으로 보입니다.")
    : `${esc(nm)}${X.snap && X.snap.as_of ? " · " + esc(X.snap.as_of) + " 종가" : ""}${ps.miss ? ` · 값 없는 ${ps.miss}개는 맨 뒤` : ""}`;
  const sel = `<div class="xsort copsort"><label>정렬 <select data-co-ksort="1" aria-label="같은 종류 ETF 정렬">${opt.map(([v, t]) => `<option value="${v}"${v === key ? " selected" : ""}>${t}</option>`).join("")}</select></label>${note ? `<small>${note}</small>` : ""}</div>`;
  const shown = CO.kindShown || CO_PEERS, me = slist.findIndex(v => v.sym === s);
  let show = slist.slice(0, shown); if (me >= shown) show = show.concat(slist[me]);   // 지금 보는 ETF 는 항상 보이게
  const capT = v => v.cap_b == null ? "운용자산 –" : capText(v.cap_b);
  const sub = v => { const c = etfCat(v), d = c && c.detail ? c.detail : ""; return (d && d !== o.detail ? esc(d) + " · " : "") + esc(v.name || ""); };
  const rows = show.map(v => `<li><button type="button" data-co-open="${esc(v.sym)}"${v.sym === s ? ' class="me" aria-current="true"' : ""}>
      <span class="cpn"><b>${esc(v.sym)}</b><small>${sub(v)}</small></span>${ps.sorted
        ? coPeerSortCell(ps.k, pv[v.sym], capT(v), pmax)
        : `<span class="num">${capT(v)}</span><span class="sbar"><i style="width:${Math.max(1, (v.cap_b || 0) / max * 100).toFixed(1)}%"></i></span>`}</button></li>`).join("");
  const more = o.list.length > shown ? `<div class="xacts coacts"><button type="button" class="wbtn" data-co="kmore">${Math.min(10, o.list.length - shown)}개 더 보기</button></div>` : "";
  const detTxt = o.detail ? ` · 세부 구분 ${esc(o.detail)} ${o.det}개` : "";
  return `<h2 class="dsh">같은 종류 ETF <small>${esc(o.label)} · ${o.list.length}개${detTxt}</small></h2>
    ${sel}
    <ul class="copeers cokls">${rows}</ul>
    ${more}
    <p class="foot">묶음은 위 "같은 종류 ETF 들 사이에서 어디쯤인가"와 같습니다(펀드 정식 이름의 낱말 기준, 운용사 · 거래소 공식 분류 아님). 작은 글은 펀드 이름이고, 지금 보는 ETF 와 세부 구분이 다르면 그 세부 구분을 이름 앞에 적었습니다. ${ps.sorted ? (coPeerSortFoot(ps.k, "ETF", "운용자산", "는", "를") || `고른 기간의 등락률(시세 요약 저장본, 분할 조정 · 분배금 미반영, 따로 확인이 필요한 ETF · 값 없는 ETF 는 맨 뒤) 순이며 추천 순위가 아닙니다. 막대는 이 묶음에서 가장 크게 움직인 ETF(오름 · 내림 상관없이)를 100% 로 둔 크기이고, 작은 글 아래 숫자는 운용자산입니다.`) : `운용자산 큰 순이며 추천 순위가 아닙니다. 막대는 이 묶음에서 가장 큰 ETF 를 100% 로 둔 크기입니다.`} 운용자산 출처 ${esc(X.data.etf_source || "–")}${X.data.etf_seen_utc ? " (" + esc(X.data.etf_seen_utc) + " UTC 저장본)" : ""}. ${o.id === "lev" ? "레버리지 · 인버스 ETF 는 배수와 방향이 서로 달라 등락률을 그대로 견주기 어렵습니다. " : ""}ETF 를 누르면 그 ETF 의 종목 정보로 바뀝니다.</p>`;
}
if (typeof module !== "undefined" && module.exports) Object.assign(module.exports, { coKindListOf });

function paintCompany() {
  const box = $("xCoView"); if (!box || !CO.sym) return;
  const s = CO.sym, u = X.data, ow = typeof clsOwnOf === "function" ? clsOwnOf(u, s) : null, x = u ? u.items.find(v => v.sym === s) : null, b = books[s];
  const name = (x && x.name) || (b && b.name) || "", isEtf = (x && x.type === "etf") || (b && b.type === "etf");
  const listed = new Set(watchItems(order, W.docs).map(v => v.sym)).has(s);
  const fact = (k, v) => `<div><dt>${k}</dt><dd>${v}</dd></div>`, none = `<span class="conone">확인된 자료 없음</span>`;
  const acts = (b ? `<button type="button" class="wbtn on" data-co="chart">차트 열기</button>` : "")
    + (listed ? `<span class="xin">관심종목에 있음</span>` : `<button type="button" class="wbtn" data-co="add"${canEdit() && !W.busy ? "" : " disabled"}>관심종목에 추가</button>`);

  // ── 기본 정보 ──
  let facts = fact("종류", isEtf ? "ETF (상장지수펀드)" + (typeof etfCatText === "function" && x ? " · " + esc(etfCatText(x)) + " (펀드 이름 기준)" : "") : "주식"), basicFoot = "";
  if (x) {
    const xEtf = x.type === "etf";   // ETF 는 ETF 끼리(운용자산), 주식은 주식끼리(시가총액) 크기를 견준다
    const firms = uniqueCompanies(u.items.filter(v => (v.type === "etf") === xEtf)), all = capRank(firms, x), sec = x.sector ? capRank(firms.filter(f => f.sector === x.sector), x) : null;
    const day = x.asof ? " <small>" + x.asof.slice(5).replace("-", "/") + " 기준</small>" : "";
    if (xEtf) facts += fact("운용자산", x.cap_b == null ? none : `<b class="num">${capText(x.cap_b)}</b>${day || " <small>기준일 미표시</small>"}`)
      + (all ? fact("운용자산 크기", `수집된 ETF ${all.total}개 중 <b class="num">${all.rank}</b>번째`) : "")
      + fact("ETF 종류·구성 종목", ETF_STATE.idxState === "ok" && ETF_STATE.idx.list.includes(s) ? "아래 'ETF 구성' 칸" : none);
    else facts += fact("섹터", x.sector ? esc(sectorName(x.sector) || x.sector) : none)
      + fact("산업", x.industry ? esc(x.industry) : none)
      + fact("속한 지수", esc(indexText(x)) || none)
      + fact("시가총액", x.cap_b == null ? none : `<b class="num">${capText(x.cap_b)}</b>${day}`)
      + (all ? fact("시가총액 크기", `수집된 회사 ${all.total}곳 중 <b class="num">${all.rank}</b>번째` + (sec ? ` · ${esc(sectorName(x.sector))} ${sec.total}곳 중 <b class="num">${sec.rank}</b>번째` : "")) : "");
  } else if (u && ow) {   // 목록 밖이지만 섹터·산업을 확인해 둔 내 종목
    facts += fact("섹터", esc(sectorName(ow.sector) || ow.sector)) + fact("산업", ow.industry ? esc(ow.industry) : none)
      + fact("시가총액", none + " <small>— 시장 탐색 목록에 없는 종목</small>");
  } else if (u) {
    facts += fact("분류·시가총액", `시장 탐색 목록(수집된 ${u.items.length}개)에 없는 종목이라 섹터·산업·시가총액 자료가 없습니다.`);
  } else {
    facts += fact("분류·시가총액", X.failed ? "종목 목록 파일을 읽지 못했습니다." : "종목 목록을 불러오는 중…");
  }
  if (CO.basicState === "ok") {
    const c = CO.basic.items[s];
    if (c) {
      facts += fact("본사", c.hq ? esc(c.hq) : none) + fact("설립", c.founded ? esc(c.founded) : none)
        + fact("S&amp;P 500 편입", c.added ? `<span class="num">${esc(c.added)}</span>` : none)
        + fact("SEC 등록번호", c.cik ? `<span class="num">${esc(c.cik)}</span> <small>(CIK)</small>` : none);
    } else if (!isEtf) {
      facts += fact("본사·설립", none + ` <small>— 지금은 S&amp;P 500 구성 종목 ${Object.keys(CO.basic.items).length}곳만 확보</small>`);
    }
    basicFoot = "본사·설립 연도·편입일·SEC 등록번호 출처: " + CO.basic.source + " (" + CO.basic.as_of + " 저장본, 영문 표기 그대로). 설립 연도의 괄호는 출처에 적힌 전신 회사의 연도입니다. ";
  } else {
    facts += fact("본사·설립", CO.basicState === "failed" ? "자료 파일을 읽지 못했습니다." : "불러오는 중…");
  }
  if (x && u && x.type === "etf") basicFoot = "운용자산 출처: " + (u.etf_source || "–") + (u.etf_seen_utc ? " (" + u.etf_seen_utc + " UTC 저장본)" : "") + ". 운용자산 크기 순서는 수집된 ETF 안에서의 크기 비교일 뿐 추천 순위가 아닙니다.";
  else if (x && u) basicFoot += "섹터·산업 출처: " + (u.sector_source || "–") + ". 시가총액 출처: " + (u.source || "–") + ". 시가총액 크기 순서는 수집된 종목 안에서의 크기 비교일 뿐 추천 순위가 아닙니다.";

  // ── 회사 소개 (거래소·상장일·직원 수·홈페이지·사업 요약) ──
  let intro = "";
  const pf = CO.prof[s], hasProf = CO.basicState === "ok" && Array.isArray(CO.basic.profiles) && CO.basic.profiles.includes(s);
  if (pf && typeof pf === "object") {
    intro = `<h2 class="dsh">회사 소개</h2>
      ${pf.summary_ko ? `<p class="cosoon cointro">${esc(pf.summary_ko)}</p>` : ""}
      <dl class="rfacts cofacts">${profileFacts(pf).map(([k, v]) => fact(k, v == null ? none
        : k === "공식 홈페이지" ? `<a href="${esc(v)}" target="_blank" rel="noopener noreferrer" style="color:inherit;text-decoration:underline">${esc(v.replace(/^https:\/\/(www\.)?/, ""))}</a>` : esc(v))).join("")}</dl>
      <p class="foot">출처: ${esc(pf.source || "–")} (${esc(pf.seen_kst || "–")} 확인). 사업 설명은 출처의 회사 설명을 읽고 짧게 정리한 글이며 투자 의견이 아닙니다. 직원 수는 출처에 적힌 시점의 값입니다.</p>`;
  } else if (hasProf) {
    intro = `<h2 class="dsh">회사 소개</h2><p class="cosoon">${pf === "failed" ? "회사 소개 자료를 읽지 못했습니다." : "불러오는 중…"}</p>`;
  } else if (CO.basicState === "ok" && !isEtf) {
    intro = `<h2 class="dsh">회사 소개</h2><p class="cosoon">이 종목의 거래소·상장일·사업 요약은 아직 수집 전입니다. 지금은 ${CO.basic.profiles ? CO.basic.profiles.length : 0}개 종목(${esc((CO.basic.profiles || []).join(" · "))})만 있습니다.</p>`;
  }

  // ── 저장된 시세 ──
  let price;
  if (b) {
    const p = priceFacts(b.rows), cell = (k, v, tone = "") => `<div><dt>${k}</dt><dd class="num ${tone}">${v}</dd></div>`;
    const pc = (k, v) => cell(k, v == null ? "–" : signed(v), v == null ? "" : v < 0 ? "down" : "up");
    const px = v => "$" + v.toFixed(v >= 100 ? 0 : 2), lag = typeof lagOf === "function" ? lagOf(s) : 0;
    let yf = null; try { yf = coYearFacts(b.rows); } catch (e) { yf = null; }   // 2027-01-01 16:50 올해 들어 · 1년
    let rk = null; try { rk = coRiskFacts(b.rows); } catch (e) { rk = null; }   // 2027-01-01 17:10 흔들림 · 낙폭
    let ma = null; try { ma = coMaFacts(b.rows); } catch (e) { ma = null; }   // 2027-01-01 17:50 이동평균 대비
    let dy = null; try { dy = coDayFacts(b.rows); } catch (e) { dy = null; }   // 2027-01-01 18:11 하루 등락 나눔
    let vf = null; try { vf = coVolFacts(b.rows); } catch (e) { vf = null; }   // 2027-01-01 18:33 거래량 흐름
    let sk = null; try { sk = coStreakFacts(b.rows); } catch (e) { sk = null; }   // 2027-01-01 18:50 연속 오른 · 내린 날
    let mo = null; try { mo = coMonthFacts(b.rows); } catch (e) { mo = null; }   // 2027-01-01 19:10 달마다 등락
    let gp = null; try { gp = coGapFacts(b.rows); } catch (e) { gp = null; }   // 2027-01-01 19:31 하루 폭 · 시초 갭
    let dw = null; try { dw = coDrawFacts(b.rows); } catch (e) { dw = null; }   // 2027-01-01 21:50 고점 아래 · 회복
    let bt = null; try { const sr = s !== "SPY" ? coBetaSpy() : null; bt = sr ? coBetaFacts(b.rows, sr) : null; } catch (e) { bt = null; }   // 2027-01-01 17:31 SPY 대비 베타 · 상관
    let rl = null; try { const sr = s !== "SPY" ? coBetaSpy() : null; rl = sr ? coRelFacts(b.rows, sr) : null; } catch (e) { rl = null; }   // 2027-01-01 20:10 SPY 보다 더 · 덜 오른 정도
    const rlp = v => v == null ? "–" : (v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(2) + "%p";
    let ud = null; try { const sr = s !== "SPY" ? coBetaSpy() : null; ud = sr ? coUdFacts(b.rows, sr) : null; } catch (e) { ud = null; }   // 2027-01-01 21:10 SPY 가 오른 날 · 내린 날
    const udc = (k, o) => cell(k, o && o.n ? signed(o.a) + " <small>SPY " + signed(o.b) + "</small>" : "–", o && o.n ? (o.a < 0 ? "down" : "up") : "");
    const udHtml = !ud ? "" : ud.why ? `<h3 class="etfh cogrp">S&amp;P 500(SPY)가 오른 날 · 내린 날</h3><p class="cosoon coud">${esc(ud.why)}</p>`
      : `<h3 class="etfh cogrp">S&amp;P 500(SPY)가 오른 날 · 내린 날</h3><dl class="stats cogrpdl coud">${udc("SPY 오른 날(" + ud.up.n + "번) 평균", ud.up) + udc("SPY 내린 날(" + ud.dn.n + "번) 평균", ud.dn) + cell("포착률 오른 날/내린 날", (ud.up.cap == null ? "–" : Math.round(ud.up.cap)) + "/" + (ud.dn.cap == null ? "–" : Math.round(ud.dn.cap)) + "%") + udc("SPY " + String(CO_UD_BIG).replace("-", "\u2212") + "% 이하(" + ud.big.n + "번) 평균", ud.big)}</dl>`
        + `<p class="foot coud">${ud.full ? "1년" : "저장된 " + ud.cnt + "거래일"}(${esc(ud.from)} 다음 날 ~ ${esc(ud.to)}) 동안 S&amp;P 500 ETF(SPY) 종가가 전날보다 오른 날 · 내린 날로 나눠, 그날들 이 종목 하루 등락률의 단순 평균을 적었습니다(작은 글 = 같은 날들 SPY 평균). 포착률 = 이 종목 평균 ÷ SPY 평균 × 100 — 오른 날 100%보다 크면 시장이 오를 때 더 올랐고, 내린 날 100%보다 작으면 시장이 내릴 때 덜 내렸다는 뜻(음수면 반대로 움직임).${ud.up.n ? " SPY 오른 날 중 이 종목도 오른 날 " + ud.up.same + "/" + ud.up.n + "." : ""}${ud.dn.n ? " SPY 내린 날 중 이 종목도 내린 날 " + ud.dn.same + "/" + ud.dn.n + "." : ""}${ud.big.n ? " SPY " + String(CO_UD_BIG).replace("-", "\u2212") + "% 이하 날 중 이 종목도 내린 날 " + ud.big.same + "/" + ud.big.n + "." : " 이 기간 SPY 가 " + String(CO_UD_BIG).replace("-", "\u2212") + "% 이하로 내린 날은 없었습니다."} 두 종목에 함께 있는 날짜만 썼습니다.${ud.lagMkt ? " SPY 저장 시세가 이 종목보다 짧아 " + esc(ud.last) + "까지만 셌습니다." : ""} 종가 기준 · 배당 미반영 · 지나간 움직임이며 앞으로도 같다는 뜻이 아니고, 매수 · 매도 추천이 아닙니다.</p>`;
    let tt = null, ts = null; try { ts = coTotSrc(s); if (ts.st === "ok") { const mt = typeof indexInfo !== "undefined" && indexInfo && indexInfo.tickers ? indexInfo.tickers.find(t => t.sym === s) : null; tt = coTotFacts(b.rows, ts.hist, mt ? mt.splits : null, ts.coverFrom); } } catch (e) { tt = null; }   // 2027-01-01 20:31 배당 더한 등락
    const tc = w => cell((w.n === 252 ? "1년" : w.n + "거래일") + " 배당 더함", w.tr == null ? "–" : signed(w.tr), w.tr == null ? "" : w.tr < 0 ? "down" : "up");
    const tY = tt ? tt.w[tt.w.length - 1] : null;
    const totHtml = !ts || ts.st === "unk" ? "" : ts.st === "wait" ? `<h3 class="etfh cogrp">배당 더한 등락</h3><p class="cosoon cotot">배당 자료를 불러오는 중…</p>`
      : !tt ? "" : `<h3 class="etfh cogrp">배당 더한 등락</h3><dl class="stats cogrpdl">${tt.w.map(tc).join("") + cell("1년 배당이 더한 몫", tY.tr == null ? "–" : rlp(tY.add), tY.tr != null && tY.add > 0 ? "up" : "") + cell("1년 배당 합", tY.tr == null ? "–" : ts.none ? "없음" : "$" + tY.sum.toFixed(tY.sum < 1 ? 4 : 2) + " · " + tY.cnt + "번" + (tt.yld != null ? " (" + tt.yld.toFixed(2) + "%)" : ""))}</dl>`
        + `<p class="foot cotot">배당 더함 = 그 기간 배당락일마다 받은 배당을 그날 종가로 다시 샀다고 친 등락률(세금 · 수수료 없음). 위 다른 칸은 모두 배당을 뺀 종가 등락입니다.${tt.w.map(w => w.tr != null ? " · " + (w.n === 252 ? "1년" : w.n + "거래일") + " " + esc(w.from) + "~" + esc(w.to) + " 종가만 " + signed(w.pr) + " → 배당 더함 " + signed(w.tr) + "(배당 " + w.cnt + "번)" : " · " + esc(w.why)).join("")}.${ts.none ? " 이 종목은 확인한 기록에 배당이 없어 두 값이 같습니다." : " 1년 배당 합의 괄호는 마지막 종가 대비 몫(지난 1년 값이며 앞으로 같은 배당을 준다는 뜻이 아님)."} 배당은 회사 · 운용사가 발표한 것만, 배당락일 기준, 분할 조정 안 한 금액이라 창 안에 분할이 끼면 셈하지 않습니다. 지나간 값이며 전망 · 추천이 아닙니다. 배당 출처: ${ts.src}.</p>`;
    const rc = w => cell((w.n === 252 ? "1년" : w.n + "거래일") + " SPY 대비", rlp(w.gap), w.gap == null ? "" : w.gap < 0 ? "down" : "up");
    const bc = w => w && w.beta != null ? cell(w.n === 252 ? "1년 베타(SPY)" : w.n + "거래일 베타(SPY)", w.beta.toFixed(2)) + cell(w.n === 252 ? "1년 상관(SPY)" : w.n + "거래일 상관(SPY)", w.corr.toFixed(2)) : cell((w && w.n === 252 ? "1년" : (w ? w.n : 60) + "거래일") + " 베타(SPY)", "–") + cell((w && w.n === 252 ? "1년" : (w ? w.n : 60) + "거래일") + " 상관(SPY)", "–");
    const vc = (k, v) => cell(k, v == null ? "–" : v.toFixed(1) + "%");
    price = `<div class="coprice"><span class="num"><b>${money(p.close)}</b><small>${p.day} 종가${lag > 0 ? " · " + lag + "거래일 늦음" : ""}</small></span>${sparkline(b.rows.slice(-60).map(v => v.c), 132, 40)}</div>
      ${coSplitLine(s, b.rows)}
      <dl class="stats">${pc("전일 대비", p.d1)}${pc("5거래일", p.d5)}${pc("22거래일", p.m1)}${pc("63거래일", p.m3)}
        ${cell("기간 최고", px(p.hi) + " · " + day(p.hiDay))}${cell("기간 최저", px(p.lo) + " · " + day(p.loDay))}
        ${cell("최고가 대비", signed(p.fromHi), p.fromHi < 0 ? "down" : "up")}${cell("평균 거래량", vol(Math.round(p.avgVol)))}</dl>
      <p class="foot">저장된 일별 시세 ${p.from} ~ ${p.day} (${p.n}거래일)로 계산한 값입니다. 22거래일은 약 1개월, 63거래일은 약 3개월. 기간 최고·최저는 저장된 기간 전체, 평균 거래량은 최근 ${p.avgDays}거래일. 작은 그림은 최근 60거래일 종가. 최고·최저는 장중 고가·저가 기준. 출처: ${esc(source || "–")}. 실시간이 아니며, 지나간 기간의 등락률은 앞으로의 수익을 뜻하지 않습니다.</p>
      ${(() => { try { return coPrSumSection({ yf, rk, rl, bt, ma, tt, dw, ud, mo, sk, vf, dy, gp }); } catch (e) { return ""; } })()}
      ${yf ? `<h3 class="etfh cogrp">올해 들어 · 1년 범위</h3><dl class="stats cogrpdl">${pc(yf.year + "년 들어", yf.ytd) + pc("252거래일", yf.y1) + (yf.hi1 != null ? cell("1년 최고가 대비", signed(yf.fromHi1), yf.fromHi1 < 0 ? "down" : "up") + cell("1년 범위 위치", yf.pos1 == null ? "–" : Math.round(yf.pos1) + "%") : cell("1년 최고가 대비", "–") + cell("1년 범위 위치", "–"))}</dl>` : ""}
      ${yf ? `<p class="foot coyear">${yf.ytd != null ? esc(yf.year) + "년 들어 = " + day(yf.base.d) + " 종가 " + money(yf.base.c) + " 대비." : esc(yf.ytdWhy) + "."}${yf.hi1 != null ? " 1년(최근 " + CO_YEAR_N + "거래일, " + esc(yf.from1) + "부터) 최고 " + px(yf.hi1) + " · " + day(yf.hi1Day) + ", 최저 " + px(yf.lo1) + " · " + day(yf.lo1Day) + " — 범위 위치 0%는 1년 최저, 100%는 1년 최고(장중 고가 · 저가 기준)." : " " + esc(yf.y1Why) + "."}</p>` : ""}
      ${rk ? `<h3 class="etfh cogrp">흔들림 · 낙폭</h3><dl class="stats cogrpdl">${vc("21거래일 변동성", rk.v21) + vc("63거래일 변동성", rk.v63) + (rk.mdd != null ? pc("1년 최대 낙폭", rk.mdd) + pc("1년 최대 하루 하락", rk.worst) : cell("1년 최대 낙폭", "–") + cell("1년 최대 하루 하락", "–"))}</dl>` : ""}
      ${rk ? `<p class="foot corisk">변동성 = 최근 21 · 63거래일 일간 종가 수익률(로그)의 표준편차 × √252(1년 기준으로 늘린 값, 클수록 하루하루 크게 흔들림).${rk.mdd != null ? (rk.mdd < 0 ? " 1년 최대 낙폭 = " + esc(rk.mddPk) + " 종가 " + money(rk.mddPkC) + " → " + esc(rk.mddTr) + " 종가 " + money(rk.mddTrC) + (rk.rec ? "(그 뒤 고점 종가 회복)" : "(아직 그 고점 종가 아래)") + "." : " 최근 1년 동안 종가가 앞선 최고 종가 밑으로 내려간 적 없음.") + (rk.worst != null ? " 1년 최대 하루 하락 = " + esc(rk.worstDay) + "." : "") : " " + esc(rk.yWhy) + "."} 종가 기준 · 지나간 움직임이며 앞으로의 흔들림을 뜻하지 않습니다.</p>` : ""}
      ${dw ? (dw.why ? `<h3 class="etfh cogrp">고점 아래 · 회복</h3><p class="cosoon codraw">${esc(dw.why)}</p>` : `<h3 class="etfh cogrp">고점 아래 · 회복</h3><dl class="stats cogrpdl codraw">${cell("지금 고점 아래", dw.cur.under ? dw.cur.under + "거래일째 · " + signed(dw.cur.dd) : "오늘이 1년 고점", dw.cur.under ? "down" : "up") + cell("다시 고점까지", dw.cur.under ? "+" + dw.cur.need.toFixed(2) + "% 필요" : "–") + cell("1년 −" + CO_DRAW_BIG + "% 넘은 하락", dw.big.n + "번 · 회복 " + dw.big.rec) + cell("가장 긴 고점 아래", dw.long ? dw.long.len + "거래일 · " + (dw.long.done ? "회복" : "진행 중") : "없음", dw.long && !dw.long.done ? "down" : "")}</dl>`
        + `<p class="foot codraw">고점 = 최근 ${CO_YEAR_N}거래일(${esc(dw.from1)}~${esc(dw.to1)}) 안에서 그날까지의 최고 종가(그 앞 고점은 셈하지 않음). ${dw.cur.under ? "지금 고점 = " + esc(dw.cur.pkD) + " 종가 " + money(dw.cur.pkC) + " — 그다음 날부터 " + dw.cur.under + "거래일 동안 그 종가 아래. 다시 고점까지 = 고점 종가 ÷ 마지막 종가 − 1(내린 %보다 올라야 할 %가 큼)." : "마지막 날 종가가 1년 창 안에서 가장 높습니다."} 고점 아래로 내려갔다 고점 종가 이상으로 돌아오기까지를 한 번으로 세면 1년에 ${dw.cnt}번.${dw.big.n ? " 그중 고점보다 " + CO_DRAW_BIG + "% 넘게 빠진 때: " + dw.big.list.map(e => esc(e.pkD) + " → 저점 " + esc(e.trD) + " " + signed(e.depth) + (e.done ? " → " + esc(e.endD) + " 회복(" + e.len + "거래일)" : " · 아직 회복 전")).join(" / ") + "." + (dw.big.avgRec != null ? " 회복한 때 평균 " + Math.round(dw.big.avgRec) + "거래일." : "") : " 고점보다 " + CO_DRAW_BIG + "% 넘게 빠진 때는 없었습니다."}${dw.long ? " 가장 긴 고점 아래 = " + esc(dw.long.pkD) + "부터 " + dw.long.len + "거래일" + (dw.long.done ? "(" + esc(dw.long.endD) + " 회복)" : "(지금까지, 아직 회복 전)") + "." : ""}${dw.startPk ? " 지금 고점이 창 첫날이라 실제 고점은 더 앞일 수 있습니다." : ""} 종가 기준 · 배당 미반영 · 지나간 값이며 앞으로를 뜻하지 않습니다.</p>`) : ""}
      ${bt ? `<h3 class="etfh cogrp">S&amp;P 500(SPY) 대비 베타 · 상관</h3><dl class="stats cogrpdl">${bt.w.map(bc).join("")}</dl>` : ""}
      ${bt ? `<p class="foot cobeta">베타 = S&amp;P 500 ETF(SPY)가 하루 1% 움직일 때 이 종목이 평균 몇 % 움직였는지(1보다 크면 시장보다 크게, 음수면 반대로). 상관 = 같은 방향으로 움직인 정도(1 = 늘 같은 방향, 0 = 관계 없음, −1 = 늘 반대). 두 종목에 함께 있는 날짜의 일간 종가 수익률로 계산${bt.w.map(w => w.beta != null ? " · " + (w.n === 252 ? "1년" : w.n + "거래일") + " " + esc(w.from) + "~" + esc(w.to) : " · " + (w.n === 252 ? "1년" : w.n + "거래일") + ": " + esc(w.why)).join("")}.${bt.lagMkt ? " SPY 저장 시세가 이 종목보다 늦어 " + esc(bt.last) + "까지만 썼습니다." : ""} 지나간 관계이며 앞으로도 같다는 뜻이 아닙니다.</p>` : ""}
      ${rl ? `<h3 class="etfh cogrp">S&amp;P 500(SPY)보다 더 · 덜 오른 정도</h3><dl class="stats cogrpdl">${rl.w.map(rc).join("") + cell("1년 SPY보다 나은 날", rl.beat == null ? "–" : rl.beat + "/" + rl.cnt + " · " + Math.round(rl.beat / rl.cnt * 100) + "%")}</dl>` : ""}
      ${rl ? `<p class="foot corel">SPY 대비 = 같은 기간 이 종목 등락률 − S&amp;P 500 ETF(SPY) 등락률(%p, +면 SPY 보다 더 오르거나 덜 내림, −면 덜 오르거나 더 내림). 두 종목에 함께 있는 날짜의 종가로 계산${rl.w.map(w => w.gap != null ? " · " + (w.n === 252 ? "1년" : w.n + "거래일") + " " + esc(w.from) + "~" + esc(w.to) + " 이 종목 " + signed(w.a) + " · SPY " + signed(w.b) : " · " + esc(w.why)).join("")}.${rl.beat != null ? " 나은 날 = " + esc(rl.from1) + " 다음 날부터 " + rl.cnt + "거래일 중 하루 등락률이 SPY 보다 높았던 날(같으면 세지 않음)." : " " + esc(rl.beatWhy) + "."}${rl.lagMkt ? " SPY 저장 시세가 이 종목보다 늦어 " + esc(rl.last) + "까지만 썼습니다." : ""} 배당 미반영 · 지나간 값이며 앞으로도 같다는 뜻이 아닙니다.</p>` : ""}
      ${udHtml}
      ${totHtml}
      ${ma ? `<h3 class="etfh cogrp">이동평균(50 · 200거래일) 대비</h3><dl class="stats cogrpdl">${pc("50거래일 평균 대비", ma.d50) + pc("200거래일 평균 대비", ma.d200) + cell("200거래일 평균 " + (ma.above == null ? "위 · 아래" : ma.above ? "위" : "아래"), ma.run == null ? "–" : ma.run + (ma.runCap ? "+" : "") + "거래일째", ma.above == null ? "" : ma.above ? "up" : "down") + pc("50 · 200 평균 차이", ma.x)}</dl>` : ""}
      ${ma ? `<p class="foot coma">평균 대비 = 마지막 종가가 최근 50 · 200거래일 종가 평균${ma.ma50 ? "(" + money(ma.ma50) + (ma.ma200 ? " · " + money(ma.ma200) : "") + ")" : ""}보다 몇 % 위(+) · 아래(−)인지.${ma.run != null ? " " + esc(ma.runFrom) + "부터 " + ma.run + (ma.runCap ? "거래일 넘게" : "거래일") + " 연속 종가가 그날의 200거래일 평균 " + (ma.above ? "위(같거나 높음)" : "아래") + "에 있었습니다" + (ma.runCap ? "(저장 기간이 짧아 더 앞은 셀 수 없음)" : "") + "." : " " + esc(ma.why) + "."} 50 · 200 평균 차이 = 50거래일 평균 ÷ 200거래일 평균 − 1. 종가 단순 평균 · 지나간 값이며 앞으로의 방향을 뜻하지 않습니다.</p>` : ""}
      ${dy ? `<h3 class="etfh cogrp">1년 하루 등락 나눔</h3><dl class="stats cogrpdl">${cell("1년 오른 날", dy.upPct == null ? "–" : dy.up + "일 · " + Math.round(dy.upPct) + "%") + pc("오른 날 평균", dy.avgUp) + pc("내린 날 평균", dy.avgDn) + pc("1년 최대 하루 상승", dy.best)}</dl>` : ""}
      ${dy ? `<p class="foot coday">${dy.cnt ? "하루 등락 나눔 = 최근 " + CO_YEAR_N + "거래일(" + esc(dy.from1) + "~" + esc(dy.to1) + ")의 전날 종가 대비 " + dy.cnt + "번 중 오른 날 " + dy.up + " · 내린 날 " + dy.dn + " · 같은 날(보합) " + dy.flat + (dy.skip ? " · 셈하지 않은 날 " + dy.skip : "") + ". 오른 날 · 내린 날 평균 = 그날들 등락률의 단순 평균." + (dy.best != null ? " 1년 최대 하루 상승 = " + esc(dy.bestDay) + "." : "") : esc(dy.why || "셈할 날 없음") + "."} 종가 기준 · 지나간 움직임이며 다음 날 방향을 뜻하지 않습니다.</p>` : ""}
      ${vf ? `<h3 class="etfh cogrp">거래량 흐름</h3><dl class="stats cogrpdl">${cell("마지막 날 거래량(50일 평균 대비)", vf.r50 == null ? "–" : vf.r50.toFixed(2) + "배") + cell("20거래일 ÷ 1년 평균 거래량", vf.r20y == null ? "–" : vf.r20y.toFixed(2) + "배") + cell("1년 최대 거래량 날", vf.maxDay ? day(vf.maxDay) + " · " + signed(vf.maxD) : "–", vf.maxDay ? (vf.maxD < 0 ? "down" : "up") : "") + cell("거래량 상위 " + CO_VOL_TOP + "일 중 오른 날", vf.topN ? vf.topUp + "/" + vf.topN : "–")}</dl>` : ""}
      ${vf ? `<p class="foot covol">거래량 흐름 = ${vf.r50 != null ? esc(vf.lastD) + " 거래량 " + vol(vf.lastV) + " ÷ 그 앞 " + CO_VOL_N + "거래일 평균 " + vol(Math.round(vf.avg50)) + "(1배보다 크면 평소보다 많이 거래됨)." : esc(vf.why50 || "마지막 날 거래량 없음") + "."}${vf.avgY != null ? " 20거래일 ÷ 1년 평균 = 최근 20거래일 평균 ÷ 최근 " + CO_YEAR_N + "거래일(" + esc(vf.from1) + "~" + esc(vf.to1) + ") 평균 " + vol(Math.round(vf.avgY)) + "." + (vf.maxDay ? " 1년 최대 거래량 = " + esc(vf.maxDay) + " " + vol(vf.maxV) + "(그날 종가 등락률). 거래량 상위 " + vf.topN + "일 중 오른 날 " + vf.topUp + " · 내린 날 " + vf.topDn + " · 그 " + vf.topN + "일 등락률 평균 " + signed(vf.topAvg) + "." : "") : " " + esc(vf.yWhy) + "."} 거래량은 분할 비율로 조정된 값. 종가 기준 · 지나간 움직임이며 앞으로의 방향을 뜻하지 않습니다.</p>` : ""}
      ${sk ? `<h3 class="etfh cogrp">연속 오른 · 내린 날</h3><dl class="stats cogrpdl">${cell("지금 연속", sk.dir === "flat" ? "보합(0일)" : (sk.dir === "up" ? "오른 날 " : "내린 날 ") + sk.cur + (sk.curCap ? "+" : "") + "일째", sk.dir === "up" ? "up" : sk.dir === "down" ? "down" : "") + (sk.from1 ? cell("1년 최장 연속 상승", sk.upMax ? sk.upMax.n + "일 · " + signed(sk.upMax.pct) : "–", sk.upMax ? "up" : "") + cell("1년 최장 연속 하락", sk.dnMax ? sk.dnMax.n + "일 · " + signed(sk.dnMax.pct) : "–", sk.dnMax ? "down" : "") + cell(CO_STK_MIN + "일 이상 연속 하락(1년)", sk.dn3 + "번") : cell("1년 최장 연속 상승", "–") + cell("1년 최장 연속 하락", "–") + cell(CO_STK_MIN + "일 이상 연속 하락(1년)", "–"))}</dl>` : ""}
      ${sk ? `<p class="foot costk">연속 = 종가가 전날보다 오른(내린) 날이 끊기지 않고 이어진 거래일 수(같은 종가인 날은 끊김).${sk.cur ? " 지금 연속은 " + esc(sk.curFrom) + "부터" + (sk.curCap ? "(저장 기간 처음부터라 더 길 수 있음)" : "") + ", 그동안 " + signed(sk.curPct) + "." : " 마지막 날 종가가 전날과 같아 지금 연속 없음."}${sk.from1 ? " 1년 = 최근 " + CO_YEAR_N + "거래일(" + esc(sk.from1) + "~" + esc(sk.to1) + ")." + (sk.upMax ? " 최장 상승 " + esc(sk.upMax.from) + "~" + esc(sk.upMax.to) + "." : "") + (sk.dnMax ? " 최장 하락 " + esc(sk.dnMax.from) + "~" + esc(sk.dnMax.to) + "." : "") + " %는 연속 시작 전날 종가 → 끝날 종가. " + CO_STK_MIN + "일 이상 연속 상승은 " + sk.up3 + "번." : " " + esc(sk.yWhy) + "."} 종가 기준 · 지나간 움직임이며 다음 날 방향을 뜻하지 않습니다.</p>` : ""}
      ${mo ? `<h3 class="etfh cogrp">달마다 등락</h3><dl class="stats cogrpdl">${pc(mo.cur ? Number(mo.cur.slice(5)) + "월 들어" : "이번 달 들어", mo.mtd) + cell("최근 " + (mo.best ? mo.n : CO_MON_N) + "개월 중 오른 달", mo.best ? mo.up + "/" + mo.n : "–") + cell("가장 좋았던 달", mo.best ? esc(mo.best.m.replace("-", ".")) + " · " + signed(mo.best.pct) : "–", mo.best ? (mo.best.pct < 0 ? "down" : "up") : "") + cell("가장 나빴던 달", mo.worst ? esc(mo.worst.m.replace("-", ".")) + " · " + signed(mo.worst.pct) : "–", mo.worst ? (mo.worst.pct < 0 ? "down" : "up") : "")}</dl>` : ""}
      ${mo ? `<p class="foot comon">달 등락률 = 그 달 마지막 거래일 종가 ÷ 앞 달 마지막 거래일 종가 − 1.${mo.mtd != null ? " " + esc(mo.cur) + " 들어 = " + day(mo.base.d) + " 종가 " + money(mo.base.c) + " → " + day(mo.lastD) + " 종가(이 달이 아직 끝나지 않았을 수 있음)." : " " + esc(mo.mtdWhy || "이번 달 값 없음") + "."}${mo.best ? " 최근 " + mo.n + "개월 = " + esc(mo.from) + "~" + esc(mo.to) + "(마지막 달은 빼고 끝난 달만) · 오른 달 " + mo.up + " · 내린 달 " + mo.dn + " · 달 평균 " + signed(mo.avg) + "." : " " + esc(mo.why || "끝난 달 모자람") + "."} 종가 기준 · 배당 미반영 · 지나간 움직임이며 다음 달 방향을 뜻하지 않습니다.</p>` : ""}
      ${gp ? `<h3 class="etfh cogrp">하루 폭 · 시초 갭</h3><dl class="stats cogrpdl">${vc("20거래일 평균 하루 폭", gp.rng20) + vc("1년 평균 하루 폭", gp.from1 ? gp.rng1 : null) + cell("±" + CO_GAP_MIN + "% 이상 시초 갭(1년)", gp.from1 ? "위 " + gp.gu + " · 아래 " + gp.gd + "번" : "–") + cell("1년 가장 큰 갭", gp.big ? day(gp.big.d) + " · " + signed(gp.big.pct) : "–", gp.big ? (gp.big.pct < 0 ? "down" : "up") : "")}</dl>` : ""}
      ${gp ? `<p class="foot cogap">하루 폭 = (그날 고가 − 저가) ÷ 전날 종가(클수록 하루 안에서 크게 오르내림). 시초 갭 = 그날 시가 ÷ 전날 종가 − 1 — 장이 열리기 전 · 밤사이 움직임이 반영된 값.${gp.rng20 != null ? " 20거래일 평균 = 최근 " + gp.n20 + "거래일 평균." : " " + esc(gp.why20 || "20거래일 값 없음") + "."}${gp.from1 ? " 1년 = 최근 " + CO_YEAR_N + "거래일(" + esc(gp.from1) + "~" + esc(gp.to1) + ") " + gp.cnt + "번" + (gp.skip ? "(시가 · 고가 · 저가가 비어 셈하지 않은 날 " + gp.skip + ")" : "") + ". 갭 위 " + gp.gu + "번 중 같은 날 전날 종가까지 내려온 날 " + gp.fu + ", 갭 아래 " + gp.gd + "번 중 같은 날 전날 종가까지 올라온 날 " + gp.fd + "." + (gp.big ? " 가장 큰 갭 = " + esc(gp.big.d) + "." : "") : " " + esc(gp.yWhy) + "."} 분할 조정 일봉 · 지나간 움직임이며 다음 날 움직임을 뜻하지 않습니다.</p>` : ""}`;
  } else {
    price = `<p class="cosoon">저장된 일별 시세가 없는 종목입니다. ${listed ? (W.store === "db" ? "관심종목에 넣어 두었으므로 다음 자동 업데이트(최대 1시간) 때 시세를 찾아 채웁니다." : "이 기기에만 저장되어 있어 자동 업데이트가 이 종목을 알 수 없습니다.")
      : "관심종목에 추가하면 다음 자동 업데이트(최대 1시간) 때 시세를 찾아 채웁니다."}</p>`;
  }

  // ── 같은 산업 종목 ── (목록 밖 종목 ow 는 이 줄 목록에 넣지 않고, 같은 산업의 다른 종목만 보인다)
  let peers = "";
  if (x || ow) {
    const px = x || ow, list = peersOf(u.items, px);
    if (list.length > (x ? 1 : 0)) {
      const max = Math.max(...list.map(v => v.cap_b || 0)) || 1;
      // 2027-01-01 06:31 정렬(coPeerSortOf) — 등락 정렬은 시세 요약(market_snapshot.json)이 읽혔을 때만
      const psKey = CO.peerSort || "cap", psSnap = typeof X !== "undefined" && X.snapState === "ok" && X.snap && X.snap.items ? X.snap.items : null;
      if (psKey !== "cap" && !psSnap && typeof X !== "undefined" && X.snapState === "idle" && typeof loadSnapshot === "function") { try { loadSnapshot(); } catch (e) {} }
      const ps = coPeerSortOf(list, psKey, psSnap), slist = ps.rows.map(r => r.x), pv = {};
      ps.rows.forEach(r => { pv[r.x.sym] = r.v; });
      const pmax = ps.sorted ? Math.max(0, ...ps.rows.filter(r => r.v != null).map(r => Math.abs(r.v))) : 0;
      const psNm = (CO_PSORT.find(o => o[0] === psKey) || CO_PSORT[0])[1];
      const psNote = psKey === "cap" ? "" : !ps.sorted
        ? (typeof X !== "undefined" && X.snapState === "failed" ? "시세 요약 파일을 읽지 못해 시가총액 큰 순으로 보입니다." : "시세 요약을 읽는 중이라 잠시 시가총액 큰 순으로 보입니다.")
        : `${esc(psNm)}${typeof X !== "undefined" && X.snap && X.snap.as_of ? " · " + esc(X.snap.as_of) + " 종가" : ""}${ps.miss ? ` · 값 없는 ${ps.miss}개는 맨 뒤` : ""}`;
      const psSel = `<div class="xsort copsort"><label>정렬 <select data-co-sort="1" aria-label="같은 산업 종목 정렬">${CO_PSORT.map(([v, t]) => `<option value="${v}"${v === psKey ? " selected" : ""}>${t}</option>`).join("")}</select></label>${psNote ? `<small>${psNote}</small>` : ""}</div>`;
      const me = slist.findIndex(v => v.sym === s);
      let show = slist.slice(0, CO.shown); if (me >= CO.shown) show = show.concat(slist[me]);   // 지금 보는 종목은 항상 보이게
      peers = `<h2 class="dsh">같은 산업 종목 <small>${esc(px.industry)} · ${list.length}개</small></h2>
        ${(() => { try { return coPsumSection(s, px, u.items, list); } catch (e) { return ""; } })()}
        ${psSel}
        <ul class="copeers">${show.map(v => `<li><button type="button" data-co-open="${esc(v.sym)}"${v.sym === s ? ' class="me" aria-current="true"' : ""}>
          <span class="cpn"><b>${esc(v.sym)}</b><small>${esc(v.name || "")}</small></span>${ps.sorted
            ? coPeerSortCell(ps.k, pv[v.sym], capText(v.cap_b), pmax)
            : `<span class="num">${capText(v.cap_b)}</span><span class="sbar"><i style="width:${Math.max(1, (v.cap_b || 0) / max * 100).toFixed(1)}%"></i></span>`}</button></li>`).join("")}</ul>
        <div class="xacts coacts">${list.length > CO.shown ? `<button type="button" class="wbtn" data-co="more">${Math.min(10, list.length - CO.shown)}개 더 보기</button>` : ""}<button type="button" class="wbtn" data-co="ind">시장 탐색에서 이 산업만 보기</button></div>
        <p class="foot">${ps.sorted ? (coPeerSortFoot(ps.k, "종목", "시가총액") || `고른 기간의 등락률(시세 요약 저장본, 분할 조정 · 배당 미반영, 따로 확인이 필요한 종목 · 값 없는 종목은 맨 뒤) 순으로 늘어놓은 것이며 추천 순위가 아닙니다. 막대는 이 산업에서 가장 크게 움직인 종목(오름 · 내림 상관없이)을 100% 로 둔 크기이고, 작은 글은 시가총액입니다.`) : `시가총액 큰 순으로 늘어놓은 것이며 추천 순위가 아닙니다. 막대는 이 산업에서 가장 큰 종목을 100% 로 둔 크기입니다.`}${x ? "" : " " + esc(s) + " 은(는) 시장 탐색 목록에 없고 시가총액을 확인하지 않아 이 줄에 없습니다."} 종목을 누르면 그 종목의 기업 정보로 바뀝니다.</p>`;
      try { peers += coPeerMoveSection(s, list); } catch (e) {}
      try { peers += coSecMoveSection(s, px, u.items, list); } catch (e) {}   // 2027-01-01 03:50 같은 섹터 전체
      try { peers += coSecEtfSection(s, px); } catch (e) {}   // 2027-01-01 20:51 섹터 ETF 와 견줌
      try { peers += coSecDistSection(s, px, u.items, list); } catch (e) {}   // 2027-01-01 04:31 섹터 안 흩어짐 그림
      try { peers += coLiqSection(s, px, u.items, list); } catch (e) {}   // 2027-01-01 04:10 거래 활발도 견줌
      try { peers += coCapSection(s, px, u.items, list); } catch (e) {}   // 2027-01-01 05:31 회사 크기 나눔
    } else if (px.industry) {
      peers = `<h2 class="dsh">같은 산업 종목</h2><p class="cosoon">수집된 ${u.items.length}개 안에는 같은 산업(${esc(px.industry)})의 다른 종목이 없습니다.</p>`;
      try { peers += coPsumSection(s, px, u.items, list); } catch (e) {}   // 2027-01-01 15:31 같은 산업 · 섹터 한눈 요약
      try { peers += coSecMoveSection(s, px, u.items, list); } catch (e) {}   // 2027-01-01 03:50 산업에 혼자여도 섹터 견줌은 보임
      try { peers += coSecEtfSection(s, px); } catch (e) {}   // 2027-01-01 20:51 섹터 ETF 와 견줌
      try { peers += coSecDistSection(s, px, u.items, list); } catch (e) {}   // 2027-01-01 04:31 섹터 안 흩어짐 그림
      try { peers += coLiqSection(s, px, u.items, list); } catch (e) {}   // 2027-01-01 04:10 거래 활발도 견줌
      try { peers += coCapSection(s, px, u.items, list); } catch (e) {}   // 2027-01-01 05:31 회사 크기 나눔
    }
  }
  const back = coBackLabel(CO.from);
  box.innerHTML = `<button type="button" class="wbtn" data-co="back">← ${back} 돌아가기</button>
    <section class="cohead"><span class="wname"><b>${esc(s)}</b>${isEtf ? "<em>ETF</em>" : ""}<small>${esc(name)}</small></span><div class="xacts">${acts}</div></section>
    <p class="wmsg" role="status">${esc(X.msg)}</p>
    <h2 class="dsh">기본 정보</h2>
    <dl class="rfacts cofacts">${facts}</dl>
    <p class="foot">${basicFoot}</p>
    ${(() => { try { return coSameSection(s, isEtf); } catch (e) { return ""; } })()}
    ${(() => { try { return coKindDistSection(s, isEtf); } catch (e) { return ""; } })()}
    ${(() => { try { return coKindLiqSection(s, isEtf); } catch (e) { return ""; } })()}
    ${(() => { try { return coKindCapSection(s, isEtf); } catch (e) { return ""; } })()}
    ${(() => { try { return coKindListSection(s, isEtf); } catch (e) { return ""; } })()}
    ${intro}
    <h2 class="dsh">저장된 시세</h2>
    ${price}
    ${finSection(s, isEtf)}
    ${etfSection(s, isEtf)}
    ${etfHeldSection(s, isEtf)}
    ${peers}
    <p class="foot">실적 발표 일정은 '일정' 탭에서 봅니다.</p>`;
}

if (typeof document !== "undefined") {   // 아래는 화면에 연결하는 부분 (node 테스트에서는 건너뜀)
  $("xCoView").addEventListener("click", e => {
    const open = e.target.closest("button[data-co-open]");
    if (open) { if (open.dataset.coOpen !== CO.sym) { X.msg = ""; openCompany(open.dataset.coOpen); } return; }
    const fm = e.target.closest("button[data-cofin]");
    if (fm) { CO.finMode = fm.dataset.cofin === "a" ? "a" : "q"; paintCompany(); return; }
    const fsg = e.target.closest("button[data-finsum]");   // 2027-01-01 14:31 재무 한눈 요약 "자세히"
    if (fsg) { finSumGo(fsg.dataset.finsum); return; }
    const esg = e.target.closest("button[data-etfsum]");   // 2027-01-01 14:50 ETF 한눈 요약 "자세히"
    if (esg) { etfSumGo(esg.dataset.etfsum); return; }
    const prg = e.target.closest("button[data-coprsum]");   // 2027-01-01 21:31 저장된 시세 한눈 요약 "자세히"
    if (prg) { coPrSumGo(prg.dataset.coprsum); return; }
    const prm = e.target.closest("button[data-coprmore]");   // 2027-01-01 23:10 저장된 시세 한눈 요약 "더 보기 · 접기"
    if (prm) { coPrSumToggle(prm); return; }
    const csg = e.target.closest("button[data-copsum]");   // 2027-01-01 15:31 같은 산업 · 섹터 한눈 요약 "자세히"
    if (csg) { coPsumGo(csg.dataset.copsum); return; }
    const ksg = e.target.closest("button[data-coksum]");   // 2027-01-01 15:51 같은 종류 ETF 한눈 요약 "자세히"
    if (ksg) { coKsumGo(ksg.dataset.coksum); return; }
    const hsg = e.target.closest("button[data-etfhsum]");   // 2027-01-01 16:31 담은 ETF 한눈 요약 "자세히"
    if (hsg) { etfHsumGo(hsg.dataset.etfhsum); return; }
    const b = e.target.closest("button[data-co]"); if (!b) return;
    const act = b.dataset.co, x = X.data ? X.data.items.find(v => v.sym === CO.sym) : null;
    if (act === "back") { X.msg = ""; closeCompany(); }
    else if (act === "chart") { const sym = CO.sym; X.msg = ""; CO.sym = null; X.mode = "list"; exploreMode("list"); openChart(sym); }
    else if (act === "more") { CO.shown += 10; paintCompany(); }
    else if (act === "kmore") { CO.kindShown = (CO.kindShown || CO_PEERS) + 10; paintCompany(); }   // 2027-01-01 06:50 같은 종류 ETF
    else if (act === "ind" && (x || clsOwnOf(X.data, CO.sym))) { const c = x || clsOwnOf(X.data, CO.sym); CO.sym = null; exploreShow(c.sector, c.industry); }
    else if (act === "add") {
      const keep = $("watchAdd").value;   // 관심종목 탭에 쓰던 입력은 건드리지 않는다
      Promise.resolve(watchAdd(CO.sym)).then(() => { $("watchAdd").value = keep; X.msg = W.msg; paintCompany(); });
    }
  });
  $("xCoView").addEventListener("change", e => {   // 2027-01-01 06:31 같은 산업 종목 정렬
    const sel = e.target.closest("select[data-co-sort]"); if (!sel) return;
    CO.peerSort = CO_PSORT.some(o => o[0] === sel.value) ? sel.value : "cap"; paintCompany();
    try { const n = $("xCoView").querySelector("select[data-co-sort]"); if (n) n.focus({ preventScroll: true }); } catch (e2) {}
  });
  $("xCoView").addEventListener("change", e => {   // 2027-01-01 06:50 같은 종류 ETF 정렬
    const sel = e.target.closest("select[data-co-ksort]"); if (!sel) return;
    CO.kindSort = CO_PSORT.some(o => o[0] === sel.value) ? sel.value : "cap"; paintCompany();
    try { const n = $("xCoView").querySelector("select[data-co-ksort]"); if (n) n.focus({ preventScroll: true }); } catch (e2) {}
  });
  $("coBtn").addEventListener("click", () => { if (state.sym) { X.msg = ""; openCompany(state.sym); } });
  const finCss = document.createElement("style");   // 재무 칸 모양(index.html 은 그대로 둔다)
  /* 2026-12-19 20:31 개발 작업: 아티팩트 서비스가 페이지를 바깥 틀로 감싸 index.html 의 <style> 이 body 안(이 head 규칙보다 뒤)에 놓인다.
     그래서 같은 세기의 .tbl th{padding:0}·.tbl td·.tbl th:first-child{width:27%}·.cosoon{color:soft} 가 이겨 재무·분배금 표 머리줄 여백 0, 첫 칸 27%, ETF 안내 글자가 흐리게 보였다.
     선택자를 한 단계 세게(.tbl.fintbl · .cosoon.etfnote) 해 순서와 상관없이 원래 뜻대로 보이게 한다. */
  finCss.textContent = "#xCoView .seg{align-self:flex-start}.finstats dd{white-space:nowrap}.finfigs{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.finfigs figure{margin:0;background:var(--panel);border-radius:14px;padding:10px 12px;display:flex;flex-direction:column;gap:6px;min-width:0}"
    + ".finfigs figcaption{font-size:12.5px;color:var(--soft)}.finfigs figcaption small{font-size:11px;color:var(--muted)}.finfigs svg{width:100%;height:54px}"
    + ".tbl.fintbl th{padding:9px 8px 9px 2px;font-size:12px;color:var(--soft);white-space:nowrap}.tbl.fintbl td{padding:9px 8px 9px 2px;font-size:12.5px;vertical-align:top}.tbl.fintbl th:first-child,.tbl.fintbl td:first-child{text-align:left;padding-left:12px;width:17%}"
    + ".fintbl td small{display:block;font-size:10.5px;color:var(--muted)}.fintbl td small.up,.fintbl td.up{color:var(--up)}.fintbl td small.down,.fintbl td.down{color:var(--down)}.finmh{margin:14px 0 -2px}.tbl.fintbl.finmar th:first-child,.tbl.fintbl.finmar td:first-child{width:30%}.fintbl .conone{font-family:var(--body);font-size:11px}"
    + ".cosoon.etfnote,.etfnote{font-size:13.5px;color:var(--ink)}.etfnote span{color:var(--soft);font-size:12.5px}.etfnote.warn{border-left:3px solid var(--ma5)}.etfh{margin:6px 0 -8px;font-size:14px;font-weight:600}.etfh small{font-size:12px;font-weight:400;color:var(--muted)}"
    + ".etflist{list-style:none;margin:0;padding:0;background:var(--panel);border-radius:14px;overflow:hidden}.etflist li{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:6px 10px;align-items:center;padding:10px 14px;border-bottom:1px solid var(--line);font-size:13px}.etflist li:last-child{border-bottom:0}"
    + ".etflist .etfn{display:flex;flex-wrap:wrap;align-items:baseline;gap:2px 6px;min-width:0;overflow-wrap:anywhere}.etflist .etfn b{font-weight:500}.etflist .num{white-space:nowrap}.etflist .sbar{grid-column:1/-1;margin:0;height:4px}"
    + ".etfk{font-style:normal;font-size:10.5px;color:var(--bg);background:var(--soft);border-radius:4px;padding:1px 5px}.etfchk{margin:0;padding:12px 14px 12px 30px;background:var(--panel);border-radius:14px;font-size:12.5px;color:var(--soft);display:flex;flex-direction:column;gap:6px}.etfchk b{color:var(--ink);font-weight:500}.etfchk span{color:var(--ink)}"
    // 2026-12-20 00:30 ETF ↔ 종목 겹침: 보유 항목 옆 티커 단추·관심종목 표시, 맨 위 한 줄, "이 종목을 담은 ETF" 줄(순위 칸이 하나 더라 3칸)
    + ".etflist .etfn button.etftk,.etflist .etfn button.etfme{font:inherit;font-size:11.5px;line-height:1;min-height:36px;padding:0 10px;border-radius:8px;border:1px solid var(--line);background:transparent;color:var(--soft);cursor:pointer}"
    + ".etflist .etfn button.etfme{border-color:var(--accent,#7fb2ff);color:var(--ink);background:rgba(127,178,255,.14)}.cosoon.etfwl{font-size:13px;color:var(--ink);padding:11px 14px}.cosoon.etfwl b{font-weight:600}"
    + ".copeers.etfheld button{grid-template-columns:minmax(0,1fr) auto auto;min-height:44px}.copeers.etfheld .etfrk{font-size:12px;color:var(--soft);white-space:nowrap}.copeers.etfheld .etfovl{margin:2px 10px 8px;font-size:12px;line-height:1.5;color:var(--soft);overflow-wrap:anywhere}"
    // 2026-12-31 23:52 섹터 비중 SPY 견줌(etfSecSection)
    + ".etflist .etfn small.etfsv{display:block;width:100%;font-size:11.5px;color:var(--soft);font-variant-numeric:tabular-nums}.etflist .etfn small.etfsvu{color:var(--ma20)}.etflist .etfn small.etfsvd{color:var(--ma5)}.cosoon.etfsvo{font-size:12.5px;color:var(--soft);padding:10px 14px}"
    // 2027-01-01 00:10 나라 비중 미국 밖 한 줄(etfCtySection)
    + ".cosoon.etfcyo{font-size:13.5px;padding:10px 14px}.cosoon.etfcyo small{color:var(--soft);font-size:12px;margin-left:4px}"
    + ".etfcc dd{display:flex;flex-direction:column;align-items:flex-start;gap:2px}.etfcc dd small.etfsv{font-size:11.5px;color:var(--soft);font-variant-numeric:tabular-nums}.etfcc dd small.etfsvu{color:var(--ma20)}.etfcc dd small.etfsvd{color:var(--ma5)}.tbl.fintbl.etfmv th:first-child,.tbl.fintbl.etfmv td:first-child{width:31%}.etfmv td .etftk{margin:0}.cofacts small.etfaum{font-size:11.5px;color:var(--soft);font-variant-numeric:tabular-nums}.cofacts small.etfaum.far{color:var(--ma5)}"
    // 2027-01-01 03:31 같은 산업 회사들의 최근 등락(coPeerMoveSection)
    + ".tbl.fintbl.copmv th:first-child,.tbl.fintbl.copmv td:first-child{width:22%}.tbl.fintbl.copmv td small{white-space:nowrap}.cosoon.copmve{font-size:12.5px;line-height:1.6}.cosoon.copmve b{font-weight:600}"
    // 2027-01-01 03:50 같은 섹터 회사들의 최근 등락(coSecMoveSection)
    + ".tbl.fintbl.copmv.cosmv td small{display:block;white-space:normal;word-break:keep-all}"
    // 2027-01-01 20:51 섹터 ETF 와 견줌(coSecEtfSection)
    + ".tbl.fintbl.copmv.cosetf td small{display:block;white-space:normal;word-break:keep-all}.cosoon.cosetf{font-size:12.5px;line-height:1.6}"
    // 2027-01-01 14:31 재무 한눈 요약(finSumSection)
    + ".finsum{margin:10px 0 6px;padding:10px 12px;border:1px solid var(--line);border-radius:12px;background:var(--panel)}.finsum .finsumh{margin:0 0 4px;font-size:13.5px}.finsum .finsumh small{display:block;font-size:11.5px;color:var(--soft);font-weight:400}"
    + ".finsum ul{list-style:none;margin:0;padding:0}.finsum li{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:2px 8px;align-items:start;padding:8px 0;border-top:1px solid var(--line);font-size:13px;line-height:1.55;font-variant-numeric:tabular-nums}"
    + ".finsum .finsumk{grid-column:1/-1;font-size:11.5px;color:var(--soft)}.finsum .finsumv{min-width:0;word-break:keep-all}.finsum .finsumv b{font-weight:600}.finsum .finsumv small{display:block;font-size:11.5px;color:var(--soft)}"
    + ".finsum button.finsumgo{font:inherit;font-size:12px;color:var(--text);background:none;border:1px solid var(--line);border-radius:999px;padding:4px 11px;min-height:32px;cursor:pointer;white-space:nowrap}.finsum .foot{margin:6px 0 0}"
    // 2027-01-01 23:10 저장된 시세 한눈 요약 접기
    + ".finsum.coprsum:not(.coprop) li.coprx{display:none}.finsum button.coprmore{display:block;width:100%;margin:2px 0 0;font:inherit;font-size:12.5px;color:var(--text);background:none;border:1px dashed var(--line);border-radius:10px;padding:7px 10px;min-height:40px;cursor:pointer}"
    // 2027-01-01 04:31 섹터 안에서 어디쯤인가(coSecDistSection)
    + ".codist{margin:6px 0 4px;padding:10px 12px;border:1px solid var(--line);border-radius:12px;background:var(--panel)}.codist .codrow{margin:8px 0 10px}.codist svg{display:block;width:100%;height:40px}"
    + ".codist .codcap{margin:0 0 3px;font-size:12.5px;line-height:1.5;color:var(--soft);font-variant-numeric:tabular-nums}.codist .codcap b{color:var(--ink);font-weight:600}.codist .codme{color:var(--ma5);white-space:nowrap}"
    + ".codist .codax{display:flex;justify-content:space-between;margin:1px 0 0;font-size:11px;color:var(--muted);font-variant-numeric:tabular-nums}"
    + ".codist .codkey{display:flex;flex-wrap:wrap;gap:4px 12px;margin:0 0 2px;font-size:11.5px;color:var(--soft)}.codist .codkey span{display:inline-flex;align-items:center;gap:5px;white-space:nowrap}.codist .codkey i{display:inline-block}"
    + ".codist i.kme{width:10px;height:10px;border-radius:50%;background:var(--ma5)}.codist i.kind{width:3px;height:12px;background:var(--ma20)}.codist i.koth{width:2px;height:10px;background:var(--soft);opacity:.6}.codist i.kmed{width:3px;height:14px;background:var(--ink)}.codist i.kiq{width:14px;height:10px;border-radius:3px;background:var(--line);border:1px solid var(--muted)}"
    // 2027-01-01 05:31 회사 크기로 본 자리(coCapSection)
    + ".cocapbar{display:block;height:6px;margin:4px 0 2px;border-radius:3px;background:var(--line);overflow:hidden}.cocapbar i{display:block;height:100%;background:var(--ma5)}.cosoon.cocapind{font-size:12.5px;line-height:1.6}"
    // 2027-01-01 06:31 같은 산업 종목 정렬(coPeerSortOf)
    // 2027-01-01 07:31 연간 성장 속도(finCagrSection)
    + ".tbl.fintbl.fincg th:first-child,.tbl.fintbl.fincg td:first-child{width:30%}.tbl.fintbl.fincg th{white-space:normal}"
    // 2027-01-01 07:50 주식 수 흐름(finSharesSection)
    + ".cosoon.finshrs{font-size:12.5px;line-height:1.6}.cosoon.finshrs b{font-weight:600}.cosoon.finshrs b.up{color:var(--up)}.cosoon.finshrs b.down{color:var(--down)}.cosoon.finshrs small{color:var(--soft)}.tbl.fintbl.finshr th{white-space:normal}"
    // 2027-01-01 09:50 영업이익 중 순이익으로 남은 몫(finNopSection)
    + ".cosoon.finnops{font-size:12.5px;line-height:1.6}.cosoon.finnops b{font-weight:600}.cosoon.finnops b.up{color:var(--up)}.cosoon.finnops b.down{color:var(--down)}.cosoon.finnops small{color:var(--soft)}.tbl.fintbl.finnop th{white-space:normal}.tbl.fintbl.finnop td small{display:block;font-size:11px;color:var(--soft)}.tbl.fintbl.finnop td small.finodd{color:var(--ma5);font-weight:600}"
    // 2027-01-01 09:31 매출 성장 빨라짐 · 느려짐(finAccelSection)
    + ".cosoon.finacs{font-size:12.5px;line-height:1.6}.cosoon.finacs b{font-weight:600}.cosoon.finacs b.up{color:var(--up)}.cosoon.finacs b.down{color:var(--down)}.cosoon.finacs small{color:var(--soft)}.tbl.fintbl.finac th{white-space:normal}.tbl.fintbl.finac td small.up{color:var(--up)}.tbl.fintbl.finac td small.down{color:var(--down)}"
    // 2027-01-01 08:10 최근 4분기 합 흐름(finTtmRollSection)
    + ".cosoon.fintrs{font-size:12.5px;line-height:1.6}.cosoon.fintrs b{font-weight:600}.cosoon.fintrs b.up{color:var(--up)}.cosoon.fintrs b.down{color:var(--down)}.tbl.fintbl.fintr th{white-space:normal}"
    + ".xsort.copsort{margin:2px 0 8px}.xsort.copsort small{font-size:11.5px;color:var(--soft);white-space:normal}.copeers .num.copsv{display:flex;flex-direction:column;align-items:flex-end;gap:1px}"
    + ".copeers .num.copsv b{font-weight:600}.copeers .num.copsv b.up{color:var(--up)}.copeers .num.copsv b.down{color:var(--down)}.copeers .num.copsv small{font-size:11px;color:var(--muted)}"
    + ".copeers .sbar.copsbar.up i{background:var(--up)}.copeers .sbar.copsbar.down i{background:var(--down)}"
    // 2026-12-26 23:51 같은 지수 ETF 견주기 표(.tbl 기본 규칙보다 한 단계 세게)
    + ".tbl.cosame table.cosametbl th,.tbl.cosame table.cosametbl td{padding:9px 8px 9px 2px;font-size:12.5px;white-space:nowrap}.tbl.cosame table.cosametbl thead th{font-size:11.5px;color:var(--soft);font-weight:500}"
    + ".tbl.cosame table.cosametbl th:first-child{text-align:left;padding-left:12px;width:23%}.tbl.cosame table.cosametbl tbody th button{font:inherit;font-weight:600;min-height:36px;padding:0 8px;margin-left:-8px;border:0;background:transparent;color:var(--ink);text-decoration:underline;cursor:pointer}"
    + ".tbl.cosame table.cosametbl tbody th small{display:block;font-size:10px;color:var(--muted);font-weight:400}.tbl.cosame tr.me{background:rgba(127,178,255,.10)}.tbl.cosame td.up{color:var(--up)}.tbl.cosame td.down{color:var(--down)}"
    + ".cosoon.cosamegap{font-size:13px;color:var(--ink)}.cosoon.cosamegap span{display:block;margin-top:4px;font-size:12px;color:var(--soft)}"
    + ".cosdiv{margin-top:6px}.cosdiv .cosamegap small{font-size:11.5px;color:var(--soft);font-weight:400;margin-left:4px}.cosdiv ul{margin:4px 0 6px;padding-left:18px;font-size:12.5px;line-height:1.6;color:var(--ink);overflow-wrap:anywhere}.cosdiv ul li b{font-weight:600}"
    + ".cosfee{margin-top:6px}.cosfee .cosoon.cosamegap span.cosfi{display:inline-block;white-space:nowrap;margin:2px 10px 0 0;font-size:12.5px;color:var(--ink)}.cosfee .cosoon.cosamegap span.cosfi.me{color:var(--accent,#7fb2ff);font-weight:600}.cosfee .cosfi b{font-weight:600}";
  document.head.appendChild(finCss);
}
