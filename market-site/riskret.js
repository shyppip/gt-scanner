// riskret.js — 차트 탭 "수익과 흔들림을 함께 보면" 칸 (2026-12-23 개발 작업).
// 저장된 확정 일봉 종가로 기간 등락·변동성·내린 날만의 흔들림·최대 낙폭을 한 번에 세고,
// "흔들림 1 만큼에 등락이 얼마였나"(샤프 비율 방식, 무위험 금리 0% 가정)·"내린 쪽 흔들림 1 만큼에"(소르티노 방식)·"최대 낙폭 1 만큼에"를 QQQ 와 같은 날짜 범위로 나란히 보인다.
// 비율에는 어림 오차 범위(날마다의 등락이 서로 독립이라고 본 표준오차, Lo 2002 의 식)를 함께 적어, 범위에 0 이 들면 "0 과 구분되지 않음"으로 보인다.
// 지난 기록을 세기만 한다 — 앞으로의 수익·확률·예측·점수·순위·매수·매도 판단을 만들지 않는다. 커넥터는 부르지 않는다. 글자는 textContent 로만 넣는다.
// retdist.js 다음에 불러온다. rkrRows·rkrCut·rkrSame·rkrStats 는 node 로 테스트할 수 있다.
const RKR_SPANS = [["6개월", 126], ["1년", 252], ["전체", 0]], RKR_MIN = 60, RKR_YEAR = 252, RKR_REF = "QQQ";   // 표시용 관습값(하루 등락 60개 미만이면 세지 않음, 1년 = 252거래일)
// 확정 일봉만(오래된 날이 앞). 확정 전 봉(live)과 이상한 값은 뺀다
function rkrRows(rows) { return (Array.isArray(rows) ? rows : []).filter(x => x && !x.live && typeof x.d === "string" && isFinite(x.c) && x.c > 0); }
// 최근 n 개의 하루 등락을 셀 수 있게 종가 n + 1 개를 자른다(0 = 전부)
function rkrCut(R, n) { return n ? R.slice(-(n + 1)) : R.slice(); }
// 다른 종목 일봉에서 같은 날짜 범위(from ~ to, 양 끝 포함)만
function rkrSame(R, from, to) { return R.filter(x => x.d >= from && x.d <= to); }
// 종가 묶음 → 요약. 등락·변동성·낙폭은 %, 비율은 배수. 표준편차는 표본 표준편차(n − 1), 내린 쪽 흔들림은 0% 를 기준으로 내린 날만 제곱해 전체 날 수로 나눈다(오른 날은 0 으로 셈)
function rkrStats(R) {
  const n = R.length - 1; if (n < 2) return null;
  const r = []; for (let i = 1; i <= n; i++) r.push(R[i].c / R[i - 1].c - 1);
  const mean = r.reduce((a, b) => a + b, 0) / n, sd = Math.sqrt(r.reduce((a, b) => a + (b - mean) * (b - mean), 0) / (n - 1));
  const dsd = Math.sqrt(r.reduce((a, b) => a + (b < 0 ? b * b : 0), 0) / n), nDown = r.filter(x => x < 0).length;
  let peak = R[0], mdd = 0, mPeak = R[0], mLow = R[0];
  for (let i = 1; i <= n; i++) { if (R[i].c > peak.c) peak = R[i]; const dd = R[i].c / peak.c - 1; if (dd < mdd) { mdd = dd; mPeak = peak; mLow = R[i]; } }
  const total = R[n].c / R[0].c - 1, years = n / RKR_YEAR, cagr = years >= 1 ? Math.pow(1 + total, 1 / years) - 1 : null;
  const annMean = mean * RKR_YEAR, vol = sd * Math.sqrt(RKR_YEAR), dvol = dsd * Math.sqrt(RKR_YEAR);
  const sd1 = sd > 0 ? mean / sd : null, sharpe = sd1 == null ? null : sd1 * Math.sqrt(RKR_YEAR);
  const se = sd1 == null ? null : Math.sqrt((1 + 0.5 * sd1 * sd1) / n) * Math.sqrt(RKR_YEAR);   // 하루 비율의 표준오차 √((1 + S²/2)/n) 를 1년 치로
  return { n, from: R[0].d, to: R[n].d, c0: R[0].c, c1: R[n].c, total: total * 100, cagr: cagr == null ? null : cagr * 100, annMean: annMean * 100, vol: vol * 100, dvol: dvol * 100, nDown,
    sharpe, se, lo: sharpe == null ? null : sharpe - 1.96 * se, hi: sharpe == null ? null : sharpe + 1.96 * se,
    sortino: dvol > 0 ? annMean / dvol : null, mdd: mdd * 100, mddFrom: mPeak.d, mddTo: mLow.d, perMdd: mdd < 0 ? total / -mdd : null };
}
// ── 고점 아래 머문 깊이와 길이(2026-12-30 08:10 개발 작업) ──
// rkrUw(R): R(확정 일봉, rkrCut 결과)의 첫 종가부터 그날까지의 최고 종가를 고점으로 삼아, 날마다 고점 대비 낙폭 dd(%, 0 이하)를 잰다(첫날은 세지 않음 — 등락 수 n 과 같은 날들).
// ulcer = √(dd² 의 평균) — 흔히 울서 지수(Ulcer Index)라 부르는 셈. 최대 낙폭은 가장 깊은 한 점만 보지만, 이 값은 얼마나 깊이 · 얼마나 오래 고점 아래 있었는지를 함께 담는다.
// under = 고점보다 낮게 마친 날 수, run = 고점 아래로 이어진 가장 긴 구간(거래일, 그 구간의 고점 날 → 마지막 날, 기간 끝까지 못 되찾았으면 open = true).
// 지난 기록의 모양일 뿐이며 앞으로의 위험을 말해 주지 않는다. rkrStats 는 그대로 두고 따로 센다(rkrcmp.js 값이 바뀌지 않게).
function rkrUw(R) {
  if (!Array.isArray(R) || R.length < 3) return null;
  const n = R.length - 1; let peak = R[0], sq = 0, under = 0, cur = 0, curFrom = null, best = 0, bFrom = null, bTo = null;
  for (let i = 1; i <= n; i++) {
    if (R[i].c >= peak.c) { peak = R[i]; cur = 0; curFrom = null; continue; }   // 고점과 같거나 넘으면 되찾은 것
    const dd = (R[i].c / peak.c - 1) * 100; sq += dd * dd; under++;
    if (!cur) curFrom = peak.d; cur++;
    if (cur > best) { best = cur; bFrom = curFrom; bTo = R[i].d; }
  }
  const open = cur > 0 && cur === best && bFrom === curFrom;   // 가장 긴 구간이 기간 끝까지 이어짐(아직 못 되찾음)
  return { n, ulcer: Math.sqrt(sq / n), under, share: under / n * 100, run: best, runFrom: bFrom, runTo: bTo, open, now: cur };
}
// ── 낙폭 깊이 1 만큼에(2026-12-30 10:10 개발 작업) ──
// rkrMartin(S, U): rkrStats 의 1년 치 평균 등락(annMean, %) ÷ rkrUw 의 울서 지수(ulcer, %) — 흔히 마틴 비율(울서 성과 지수, UPI)이라 부르는 셈.
// 분자는 "흔들림 1 만큼에" · "내린 쪽 1 만큼에"와 같고(무위험 금리 0%), 분모만 고점 아래 깊이 · 길이로 바꾼 것. 울서 지수가 0(날마다 고점에서 마침)이면 셀 수 없어 null.
// 지난 기록의 비율일 뿐이며 앞으로의 수익 · 위험을 말해 주지 않는다. 표본 오차 범위는 아직 없다(식 · 다시 뽑기 모두 하지 않음 — 화면에 밝힘).
function rkrMartin(S, U) { if (!S || !U || !isFinite(S.annMean) || !isFinite(U.ulcer) || !(U.ulcer > 0)) return null; return S.annMean / U.ulcer; }
// ── 블록 부트스트랩 범위(2026-12-23 10:31 개발 작업, 고정 규칙 7-6) ──
// 하루 등락을 RKR_BLOCK(20)거래일씩 이어진 묶음으로 다시 뽑아(이동 블록, 복원 추출) 같은 길이의 가짜 기록을 RKR_BOOT(1,000)개 만들고, 그 "흔들림 1 만큼에" 값의 아래 2.5% ~ 위 2.5% 를 범위로 삼는다.
// 날마다 독립이라고 본 식(Lo 2002)과 달리, 묶음 안에서 며칠씩 이어지는 흐름·흔들림 몰림을 그대로 둔 채 잰다. 20거래일·1,000회는 표시용 관습값이며 결과를 보고 바꾸지 않는다(규칙 7-9).
// 뽑는 순서는 날짜 범위(from|to|n)로 정한 씨앗에서 나와, 같은 범위면 언제 그려도 같은 값이고 날짜 범위가 같은 두 종목은 "같은 날"을 함께 뽑는다(짝지은 차이를 셀 수 있음).
// 묶음이 RKR_BOOT_BLOCKS(5)개에 못 미치는 짧은 기록(하루 등락 100개 미만)은 다시 뽑아도 거의 같은 벌만 나와 세지 않는다.
// 다시 뽑기는 난수라 씨앗에 따라 범위 끝이 흔들린다 — MU 1년(252개)으로 씨앗 40개를 바꿔 보니 끝값의 표준편차가 0.04 ~ 0.11 이었다(2026-12-23 잰 값).
// 그래서 범위가 0 을 벗어나도 끝이 0 에서 RKR_NEAR(0.2, 그 흔들림의 2배쯤) 안쪽이면 "0 에 바짝 붙음"으로 따로 적고, 구분된다고 말하지 않는다(규칙 7-10).
const RKR_BLOCK = 20, RKR_BOOT = 1000, RKR_BOOT_BLOCKS = 5, RKR_NEAR = 0.2;
// 소르티노 방식("내린 쪽 1 만큼에")의 묶음 범위(2026-12-23 11:00 개발 작업): 같은 벌(같은 날)로 함께 센다. 분모가 내린 날만의 흔들림이라 값의 크기가 샤프 방식보다 크고 끝값의 난수 흔들림도 그만큼 크다
// — MU 1년(252개)으로 씨앗 40개를 바꿔 보니 끝값의 표준편차가 0.11 ~ 0.24 이었다(2026-12-23 잰 값). 그래서 "바짝 붙음" 문턱을 따로 RKR_NEAR_S(0.5, 그 흔들림의 2배쯤)로 둔다. 결과를 보고 바꾸지 않는다(규칙 7-9).
// 다시 뽑은 벌에 내린 날이 하나도 없으면 그 벌은 셀 수 없다(null) — 셀 수 있었던 벌이 RKR_BOOT_OK(90%)에 못 미치면 범위를 내지 않는다.
const RKR_NEAR_S = 0.5, RKR_BOOT_OK = 0.9;
// 마틴 방식("낙폭 깊이 1 만큼에")의 묶음 범위(2026-12-30 11:51 개발 작업): 같은 벌(같은 날)로 함께 센다 — 다시 뽑은 등락으로 종가 길을 다시 만들어 울서 지수를 다시 잰다(rkrMartinOf).
// 값이 한쪽(위)으로 길게 늘어져, 1년(252개) 범위의 위 끝은 씨앗에 따라 많이 흔들리고 아래 끝은 덜 흔들린다 — 씨앗 40개를 바꿔 보니 아래 끝 표준편차 MU 0.14 · NVDA 0.06 · QQQ 0.05, 위 끝 MU 1.43 · NVDA 0.69 · QQQ 1.02(2026-12-30 잰 값).
// 0 에 가까운 쪽은 이 셋 모두 아래 끝이라 "바짝 붙음" 문턱을 RKR_NEAR_M(0.3, 아래 끝 흔들림의 2배쯤)으로 둔다. 결과를 보고 바꾸지 않는다(규칙 7-9).
const RKR_NEAR_M = 0.3;
// 범위와 0 의 사이: "in" = 0 이 듦 · "near" = 벗어났지만 끝이 0 에서 RKR_NEAR 안쪽 · "out" = 그보다 멀리 벗어남 · null = 범위 없음
function rkrZero(lo, hi, near) { if (lo == null || hi == null) return null; if (lo <= 0 && hi >= 0) return "in"; return Math.min(Math.abs(lo), Math.abs(hi)) < (near == null ? RKR_NEAR : near) ? "near" : "out"; }
function rkrRets(R) { const r = []; for (let i = 1; i < R.length; i++) r.push(R[i].c / R[i - 1].c - 1); return r; }
// 글자 → 32비트 씨앗(FNV-1a), 씨앗 → 0 이상 1 미만 난수(mulberry32)
function rkrSeed(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function rkrRand(seed) { let a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
// 하루 등락 묶음 → "흔들림 1 만큼에"(rkrStats 의 sharpe 와 같은 셈). 흔들림이 0 이면 null
function rkrSharpeOf(r) { const n = r.length; if (n < 2) return null; let m = 0; for (let i = 0; i < n; i++) m += r[i]; m /= n; let v = 0; for (let i = 0; i < n; i++) v += (r[i] - m) * (r[i] - m); const sd = Math.sqrt(v / (n - 1)); return sd > 0 ? m / sd * Math.sqrt(RKR_YEAR) : null; }
// 하루 등락 묶음 → "내린 쪽 1 만큼에"(rkrStats 의 sortino 와 같은 셈: 하루 평균 × 252 ÷ (√(내린 날 등락² 합 ÷ 전체 날 수) × √252)). 내린 날이 없으면 null
function rkrSortinoOf(r) { const n = r.length; if (n < 2) return null; let m = 0, q = 0; for (let i = 0; i < n; i++) { m += r[i]; if (r[i] < 0) q += r[i] * r[i]; } m /= n; const dsd = Math.sqrt(q / n); return dsd > 0 ? m / dsd * Math.sqrt(RKR_YEAR) : null; }
// 하루 등락 묶음 → "낙폭 깊이 1 만큼에"(마틴 비율 방식, 2026-12-30 11:51 개발 작업). 등락을 1 에서부터 차례로 곱해 종가 길을 다시 만든 뒤
// rkrUw 와 같은 셈(첫 값을 첫 고점으로, 고점과 같거나 넘으면 되찾음, 낙폭² 합 ÷ 날 수의 √)으로 울서 지수를 재고, (하루 평균 × 252 × 100) ÷ 울서 지수. 원래 등락을 넣으면 rkrMartin(rkrStats, rkrUw) 와 같은 값. 울서 0 이면 null
function rkrMartinOf(r) { const n = r.length; if (n < 2) return null; let m = 0, c = 1, peak = 1, sq = 0; for (let i = 0; i < n; i++) { m += r[i]; c *= 1 + r[i]; if (c >= peak) peak = c; else { const dd = (c / peak - 1) * 100; sq += dd * dd; } } m /= n; const u = Math.sqrt(sq / n); return u > 0 ? m * RKR_YEAR * 100 / u : null; }
// 정렬된 값의 분위수(선형 보간 — numpy percentile 기본과 같음)
function rkrQ(sorted, q) { const n = sorted.length; if (!n) return null; const p = (n - 1) * q, i = Math.floor(p), f = p - i; return i + 1 < n ? sorted[i] + (sorted[i + 1] - sorted[i]) * f : sorted[i]; }
// 다시 뽑은 한 벌의 자리(index) — 길이 n, 묶음 L 개씩. 시작 자리는 0 ~ n − L 가운데 고르게
function rkrBootIdx(n, L, rnd) { const idx = [], starts = n - L + 1; while (idx.length < n) { const s = Math.floor(rnd() * starts); for (let j = 0; j < L && idx.length < n; j++) idx.push(s + j); } return idx; }
// r = 하루 등락, r2 = 같은 날짜의 다른 종목 하루 등락(없으면 null). 돌려주는 값: lo·hi(r 의 범위), used(셀 수 있었던 벌 수),
// r2 가 있고 길이가 같으면 lo2·hi2(r2 의 범위)·dLo·dHi(r − r2 차이의 범위)·dUsed. 표본이 묶음 RKR_BOOT_BLOCKS 개에 못 미치면 null
// 소르티노 방식도 같은 벌로 함께 센다: sLo·sHi·sUsed, 짝이 있으면 sLo2·sHi2·sdLo·sdHi·sdUsed(셀 수 있었던 벌이 RKR_BOOT_OK 에 못 미치면 그 범위는 null). 난수를 더 쓰지 않으므로 샤프 방식 범위는 예전 값 그대로다
function rkrBoot(r, r2, block, B, seed) {
  const n = r.length, L = Math.min(block || RKR_BLOCK, n), times = B || RKR_BOOT; if (n < RKR_BOOT_BLOCKS * (block || RKR_BLOCK)) return null;
  const pair = Array.isArray(r2) && r2.length === n, rnd = rkrRand(seed >>> 0), a = [], b = [], d = [], sa = [], sb = [], sd = [], ma = [], mb = [], md = [], x = new Array(n), y = pair ? new Array(n) : null;
  for (let k = 0; k < times; k++) {
    const idx = rkrBootIdx(n, L, rnd); for (let i = 0; i < n; i++) { x[i] = r[idx[i]]; if (pair) y[i] = r2[idx[i]]; }
    const s1 = rkrSharpeOf(x), s2 = pair ? rkrSharpeOf(y) : null; if (s1 != null) a.push(s1); if (s2 != null) b.push(s2); if (s1 != null && s2 != null) d.push(s1 - s2);
    const t1 = rkrSortinoOf(x), t2 = pair ? rkrSortinoOf(y) : null; if (t1 != null) sa.push(t1); if (t2 != null) sb.push(t2); if (t1 != null && t2 != null) sd.push(t1 - t2);
    const u1 = rkrMartinOf(x), u2 = pair ? rkrMartinOf(y) : null; if (u1 != null) ma.push(u1); if (u2 != null) mb.push(u2); if (u1 != null && u2 != null) md.push(u1 - u2);   // 마틴 방식(2026-12-30 11:51) — 난수를 더 쓰지 않음
  }
  const num = (p, q) => p - q; a.sort(num); b.sort(num); d.sort(num); sa.sort(num); sb.sort(num); sd.sort(num); ma.sort(num); mb.sort(num); md.sort(num);
  const out = { block: L, B: times, used: a.length, lo: rkrQ(a, 0.025), hi: rkrQ(a, 0.975), lo2: null, hi2: null, dLo: null, dHi: null, dUsed: 0 };
  if (pair) { out.lo2 = rkrQ(b, 0.025); out.hi2 = rkrQ(b, 0.975); out.dLo = rkrQ(d, 0.025); out.dHi = rkrQ(d, 0.975); out.dUsed = d.length; }
  const okN = times * RKR_BOOT_OK, sOk = sa.length >= okN;
  out.sUsed = sa.length; out.sLo = sOk ? rkrQ(sa, 0.025) : null; out.sHi = sOk ? rkrQ(sa, 0.975) : null; out.sLo2 = null; out.sHi2 = null; out.sdLo = null; out.sdHi = null; out.sdUsed = 0;
  if (pair) { if (sb.length >= okN) { out.sLo2 = rkrQ(sb, 0.025); out.sHi2 = rkrQ(sb, 0.975); } if (sd.length >= okN) { out.sdLo = rkrQ(sd, 0.025); out.sdHi = rkrQ(sd, 0.975); } out.sdUsed = sd.length; }
  const mOk = ma.length >= okN;   // 마틴 방식 범위(2026-12-30 11:51): 울서 0 인 벌은 셀 수 없음 — 셀 수 있었던 벌이 RKR_BOOT_OK 에 못 미치면 null
  out.mUsed = ma.length; out.mLo = mOk ? rkrQ(ma, 0.025) : null; out.mHi = mOk ? rkrQ(ma, 0.975) : null; out.mLo2 = null; out.mHi2 = null; out.mdLo = null; out.mdHi = null; out.mdUsed = 0;
  if (pair) { if (mb.length >= okN) { out.mLo2 = rkrQ(mb, 0.025); out.mHi2 = rkrQ(mb, 0.975); } if (md.length >= okN) { out.mdLo = rkrQ(md, 0.025); out.mdHi = rkrQ(md, 0.975); } out.mdUsed = md.length; }
  return out;
}
// 종가 묶음 R(rkrCut 을 거친 것)과 견줄 종가 묶음 R2(같은 날짜 범위, 없으면 null) → rkrBoot. 같은 물음은 한 번만 센다(render 때마다 다시 뽑지 않음)
const rkrBootMemo = new Map();
function rkrBootOf(tag, R, R2) {
  const n = R.length - 1; if (n < 2) return null;
  const range = R[0].d + "|" + R[n].d + "|" + n, key = tag + "|" + range + "|" + R[n].c + (R2 ? "|" + R2.length + "|" + R2[R2.length - 1].c : "");
  if (rkrBootMemo.has(key)) return rkrBootMemo.get(key);
  const v = rkrBoot(rkrRets(R), R2 && R2.length === R.length ? rkrRets(R2) : null, RKR_BLOCK, RKR_BOOT, rkrSeed(range));
  if (rkrBootMemo.size > 200) rkrBootMemo.clear(); rkrBootMemo.set(key, v); return v;
}
if (typeof module !== "undefined") module.exports = { rkrUw, rkrMartin, rkrRows, rkrCut, rkrSame, rkrStats, RKR_MIN, RKR_YEAR, RKR_SPANS, RKR_BLOCK, RKR_BOOT, RKR_BOOT_BLOCKS, RKR_NEAR, RKR_NEAR_S, RKR_NEAR_M, RKR_BOOT_OK, rkrZero, rkrRets, rkrSeed, rkrRand, rkrSharpeOf, rkrSortinoOf, rkrMartinOf, rkrQ, rkrBootIdx, rkrBoot, rkrBootOf };

if (typeof document !== "undefined" && typeof window !== "undefined") (function () {
  let span = 252;
  try { const v = localStorage.getItem("chart-rkr-n"); if (v != null && RKR_SPANS.some(x => String(x[1]) === v)) span = +v; } catch (e) { /* 기본 1년 */ }
  const pct = (v, d) => (v == null ? "—" : (Math.abs(v) < 0.5 * Math.pow(10, -(d == null ? 1 : d)) ? "" : v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(d == null ? 1 : d) + "%");
  const plain = v => (v == null ? "—" : Math.abs(v).toFixed(1) + "%"), ymd = d => d.slice(2).replace(/-/g, "/");
  const rat = v => (v == null ? "—" : (Math.abs(v) < 0.005 ? "" : v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(2));
  const add = (to, tag, text, c) => { const x = document.createElement(tag); if (c) x.className = c; if (text != null) x.textContent = text; to.appendChild(x); return x; };
  function make() {
    const st = document.createElement("style");
    st.textContent = "#chartRkr{align-items:stretch}#chartRkr .seg{align-self:flex-start;background:var(--bg);flex-wrap:wrap}#chartRkr .seg button{min-height:40px}#chartRkr .rkrbig{font-size:15px;color:var(--ink);font-weight:500}"
      + "#chartRkr .rkrg{display:grid;grid-template-columns:minmax(0,1.5fr) minmax(0,1fr) minmax(0,1fr);gap:0 8px;font-size:13px;margin:4px 0}#chartRkr .rkrg>*{padding:8px 0;border-bottom:1px solid var(--line);min-width:0}"
      + "#chartRkr .rkrg .h{font-size:12px;color:var(--muted);font-weight:600}#chartRkr .rkrg .k{color:var(--soft);display:flex;flex-direction:column;gap:2px}#chartRkr .rkrg .k small{font-size:11.5px;color:var(--muted)}"
      + "#chartRkr .rkrg .v{text-align:right;display:flex;flex-direction:column;gap:2px;align-items:flex-end;font-weight:600;color:var(--ink)}#chartRkr .rkrg .v small{font-size:11.5px;color:var(--muted);font-weight:400}#chartRkr .rkrg .v .up{color:var(--up)}#chartRkr .rkrg .v .down{color:var(--down)}#chartRkr .rkrg .v small.rkrbt{white-space:nowrap}";
    document.head.appendChild(st);
    const box = document.createElement("section"); box.id = "chartRkr"; box.className = "cdd"; box.setAttribute("aria-label", "수익과 흔들림");
    box.addEventListener("click", e => { const b = e.target.closest("button[data-rkn]"); if (!b) return;
      span = +b.dataset.rkn; try { localStorage.setItem("chart-rkr-n", String(span)); } catch (x) {}
      paint(); const f = box.querySelector('[data-rkn="' + span + '"]'); if (f) f.focus({ preventScroll: true }); });
    return box;
  }
  // 비율 칸: 값 + 어림 범위
  function ratio(cell, S) {
    add(cell, "span", rat(S.sharpe), "num " + (S.sharpe == null ? "" : S.sharpe < 0 ? "down" : S.sharpe > 0 ? "up" : ""));
    if (S.sharpe != null) add(cell, "small", rat(S.lo) + " ~ " + rat(S.hi));
    if (S.sharpe != null && S.bt && S.bt.lo != null) { add(cell, "small", "묶어 뽑으면", "rkrbt"); add(cell, "small", rat(S.bt.lo) + " ~ " + rat(S.bt.hi), "rkrbt"); }   // 블록 부트스트랩 범위(2026-12-23 10:31)
  }
  function paint() {
    if (typeof books === "undefined" || typeof state === "undefined") return;
    const after = ["chartRtd", "chartYtd", "chartMcx", "chartBdz", "chartRsz", "chartWky", "chartDrg", "chartVrl", "chartRsl", "chartBst", "chartDfp", "chartEcm", "chartRch", "chartDsp", "chartLev", "chartHold", "chartHil", "chartDd"].map(i => document.getElementById(i)).find(Boolean); if (!after || !after.parentNode) return;
    const box = document.getElementById("chartRkr") || make(); if (after.nextElementSibling !== box) after.after(box);
    const sym = state.sym, b = sym ? books[sym] : null; if (!b || !b.rows) { box.hidden = true; return; }
    box.hidden = false; box.textContent = ""; add(box, "b", "수익과 흔들림을 함께 보면 · " + sym);
    const s1 = add(box, "div", null, "seg"); s1.setAttribute("role", "group"); s1.setAttribute("aria-label", "센 기간");
    RKR_SPANS.forEach(([t, n]) => { const x = add(s1, "button", t); x.type = "button"; x.dataset.rkn = String(n); x.setAttribute("aria-pressed", String(n === span)); });
    const R = rkrCut(rkrRows(b.rows), span), S = rkrStats(R);
    if (!S || S.n < RKR_MIN) { add(box, "p", "표본 부족: 하루 등락을 " + (S ? S.n : 0) + "개밖에 셀 수 없습니다(" + RKR_MIN + "개 이상이어야 셉니다).", "cddw"); return; }
    const rb = sym !== RKR_REF && books[RKR_REF] && books[RKR_REF].rows ? rkrSame(rkrRows(books[RKR_REF].rows), S.from, S.to) : null;
    let Q = rb ? rkrStats(rb) : null; if (Q && (Q.from !== S.from || Q.to !== S.to || Q.n < RKR_MIN)) Q = null;   // 날짜 범위가 다르면 나란히 놓지 않는다
    // 블록 부트스트랩: QQQ 가 같은 날짜로 있으면 같은 날을 함께 뽑아 차이의 범위까지 센다(2026-12-23 10:31)
    let BT = null; try { BT = rkrBootOf(sym + (Q ? ">" + RKR_REF : ""), R, Q ? rb : null); } catch (e) { BT = null; }
    S.bt = BT && BT.lo != null ? { lo: BT.lo, hi: BT.hi } : null; if (Q) Q.bt = BT && BT.lo2 != null ? { lo: BT.lo2, hi: BT.hi2 } : null;
    S.sbt = BT && BT.sLo != null ? { lo: BT.sLo, hi: BT.sHi } : null; if (Q) Q.sbt = BT && BT.sLo2 != null ? { lo: BT.sLo2, hi: BT.sHi2 } : null;   // 소르티노 방식의 묶음 범위(2026-12-23 11:00)
    S.mbt = BT && BT.mLo != null ? { lo: BT.mLo, hi: BT.mHi } : null; if (Q) Q.mbt = BT && BT.mLo2 != null ? { lo: BT.mLo2, hi: BT.mHi2 } : null;   // 마틴 방식의 묶음 범위(2026-12-30 11:51)
    S.uw = rkrUw(R); if (Q) Q.uw = rkrUw(rb); const mS = rkrMartin(S, S.uw), mQ = Q ? rkrMartin(Q, Q.uw) : null;
    add(box, "p", ymd(S.from) + " → " + ymd(S.to) + " 종가 " + pct(S.total) + ", 그동안 변동성 " + plain(S.vol) + "(1년 치로 바꾼 값), 가장 깊었던 낙폭 " + pct(S.mdd) + ".", "rkrbig");
    if (S.sharpe != null) {
      const zero = S.lo <= 0 && S.hi >= 0;
      add(box, "p", "흔들림 1 만큼에 등락 " + rat(S.sharpe) + " (어림 범위 " + rat(S.lo) + " ~ " + rat(S.hi) + ")" + (zero ? " — 범위에 0 이 들어 있어, 이 기간만으로는 0 과 구분되지 않습니다." : " — 범위가 0 을 벗어나 있습니다(이 기간에 한한 이야기입니다)."), zero ? "cddw" : "cddq");
    }
    const nearTxt = " — 범위가 0 을 벗어났지만 끝이 0 에 바짝 붙어 있어(" + RKR_NEAR + " 안쪽 — 다시 뽑을 때마다 그만큼은 달라집니다) 구분된다고 말하기 어렵습니다.";
    if (S.sharpe != null && S.bt) {
      const bz = rkrZero(S.bt.lo, S.bt.hi), fz = S.lo <= 0 && S.hi >= 0;
      const p = add(box, "p", RKR_BLOCK + "거래일씩 묶어 " + RKR_BOOT.toLocaleString("en-US") + "번 다시 뽑은 범위(블록 부트스트랩) " + rat(S.bt.lo) + " ~ " + rat(S.bt.hi) + (bz === "in" ? " — 이 범위에도 0 이 들어 있습니다." : bz === "near" ? nearTxt : " — 이 범위는 0 을 벗어나 있습니다(이 기간에 한한 이야기입니다).")
        + (bz === "out" && fz ? " 위 어림 범위와 결론이 달라, 0 과 구분된다고 말하기 어렵습니다." : bz === "in" && !fz ? " 위 어림 범위와 결론이 달라, 0 과 구분된다고 말하기 어렵습니다." : ""), bz !== "out" || fz ? "cddw" : "cddq"); p.id = "chartRkrBoot";
    } else if (S.sharpe != null) add(box, "p", "묶어 다시 뽑은 범위(블록 부트스트랩)는 하루 등락이 " + (RKR_BOOT_BLOCKS * RKR_BLOCK) + "개 이상일 때만 셉니다.", "cddq").id = "chartRkrBoot";
    if (S.sortino != null && S.sbt) {   // 소르티노 방식도 같은 벌로 다시 뽑은 범위(2026-12-23 11:00)
      const sz = rkrZero(S.sbt.lo, S.sbt.hi, RKR_NEAR_S), bz0 = S.bt ? rkrZero(S.bt.lo, S.bt.hi) : null, differ = bz0 != null && (sz === "out") !== (bz0 === "out");
      const nearS = " — 범위가 0 을 벗어났지만 끝이 0 에 바짝 붙어 있어(" + RKR_NEAR_S + " 안쪽 — 다시 뽑을 때마다 그만큼은 달라집니다) 구분된다고 말하기 어렵습니다.";
      add(box, "p", "내린 쪽 1 만큼에(소르티노 방식) " + rat(S.sortino) + " — 같은 방법으로 다시 뽑은 범위 " + rat(S.sbt.lo) + " ~ " + rat(S.sbt.hi) + (sz === "in" ? " — 이 범위에도 0 이 들어 있습니다." : sz === "near" ? nearS : " — 이 범위는 0 을 벗어나 있습니다(이 기간에 한한 이야기입니다).")
        + (differ ? " 위 \"흔들림 1 만큼에\" 범위와 결론이 달라, 0 과 구분된다고 말하기 어렵습니다." : ""), sz !== "out" || differ ? "cddw" : "cddq").id = "chartRkrBootS";
    }
    if (mS != null && S.mbt) {   // 마틴 방식도 같은 벌로 다시 뽑은 범위(2026-12-30 11:51)
      const mz = rkrZero(S.mbt.lo, S.mbt.hi, RKR_NEAR_M);
      add(box, "p", "낙폭 깊이 1 만큼에(마틴 비율 방식) " + rat(mS) + " — 같은 방법으로 다시 뽑은 범위 " + rat(S.mbt.lo) + " ~ " + rat(S.mbt.hi) + (mz === "in" ? " — 이 범위에도 0 이 들어 있습니다." : mz === "near" ? " — 범위가 0 을 벗어났지만 끝이 0 에 바짝 붙어 있어(" + RKR_NEAR_M + " 안쪽 — 다시 뽑을 때마다 그만큼은 달라집니다) 구분된다고 말하기 어렵습니다." : " — 이 범위는 0 을 벗어나 있습니다(이 기간에 한한 이야기입니다).")
        + " 위쪽 끝은 다시 뽑을 때마다 크게 달라질 수 있습니다.", mz !== "out" ? "cddw" : "cddq").id = "chartRkrBootM";
    } else if (mS != null && BT) add(box, "p", "낙폭 깊이 1 만큼에(마틴 비율 방식)는 다시 뽑은 벌 가운데 고점 아래로 간 날이 없는 벌이 많아 범위를 세지 않았습니다.", "cddq").id = "chartRkrBootM";
    if (span && S.n < span) add(box, "p", "시세가 짧아 하루 등락 " + S.n + "개만 셌습니다.", "cddw");
    const g = add(box, "div", null, "rkrg"); g.setAttribute("role", "table"); g.setAttribute("aria-label", "수익과 흔들림 표");
    const row = (k, sub, fn) => { const c = add(g, "div", k, "k"); if (sub) add(c, "small", sub); const v = add(g, "div", null, "v"); fn(v, S); const w = add(g, "div", null, "v"); if (Q) fn(w, Q); else add(w, "span", sym === RKR_REF ? "" : "—"); };
    add(g, "div", "", "h"); add(g, "div", sym, "h").style.textAlign = "right"; add(g, "div", Q ? RKR_REF : "", "h").style.textAlign = "right";
    const col = v => "num " + (v == null ? "" : v < 0 ? "down" : v > 0 ? "up" : "");
    row("기간 등락", "첫 종가 → 마지막 종가", (c, X) => { add(c, "span", pct(X.total), col(X.total)); if (X.cagr != null && X.n > RKR_YEAR) add(c, "small", "1년에 " + pct(X.cagr) + " 꼴"); });
    row("변동성", "하루 등락의 표준편차 × √252", (c, X) => add(c, "span", plain(X.vol), "num"));
    row("내린 쪽 흔들림", "내린 날만 셈(오른 날은 0)", (c, X) => { add(c, "span", plain(X.dvol), "num"); add(c, "small", "내린 날 " + X.nDown + " / " + X.n); });
    row("최대 낙폭", "기간 안 고점 → 저점", (c, X) => { add(c, "span", pct(X.mdd), col(X.mdd)); if (X.mdd < 0) add(c, "small", ymd(X.mddFrom) + " → " + ymd(X.mddTo)); });
    row("흔들림 1 만큼에", "샤프 비율 방식 · 아래는 어림 범위와 묶어 다시 뽑은 범위", ratio);
    row("내린 쪽 1 만큼에", "소르티노 방식 · 아래는 묶어 다시 뽑은 범위", (c, X) => { add(c, "span", rat(X.sortino), col(X.sortino)); if (X.sortino != null && X.sbt) { add(c, "small", "묶어 뽑으면", "rkrbt"); add(c, "small", rat(X.sbt.lo) + " ~ " + rat(X.sbt.hi), "rkrbt"); } });
    row("낙폭 1 만큼에", "기간 등락 ÷ 최대 낙폭", (c, X) => add(c, "span", rat(X.perMdd), col(X.perMdd)));
    // 2026-12-30 08:10: 고점 아래 머문 깊이 · 길이(rkrUw). QQQ 도 같은 날짜 범위(rb)로 센다(11:51 부터 위에서 미리 셈).
    row("낙폭 깊이 · 길이", "울서 지수 · 고점 대비 낙폭² 평균의 √", (c, X) => { if (!X.uw) { add(c, "span", "—"); return; } add(c, "span", plain(X.uw.ulcer), "num"); });
    row("고점 아래 머문 날", "아래는 가장 길게(최장) 이어진 구간 — 그 고점 날 · 마지막 날", (c, X) => { const u = X.uw; if (!u) { add(c, "span", "—"); return; }
      add(c, "span", u.under + " / " + u.n + "일", "num"); add(c, "small", Math.round(u.share) + "%");
      if (u.run) { add(c, "small", "최장 " + u.run + "거래일"); add(c, "small", ymd(u.runFrom) + " 고점부터"); add(c, "small", u.open ? "아직 못 되찾음" : ymd(u.runTo) + "까지"); } });
    // 2026-12-30 10:10: 낙폭 깊이 1 만큼에(마틴 비율 방식) = 1년 치 평균 등락 ÷ 울서 지수
    row("낙폭 깊이 1 만큼에", "마틴 비율 방식 · (하루 평균 × 252) ÷ 울서 지수 · 아래는 묶어 다시 뽑은 범위", (c, X) => { const m = rkrMartin(X, X.uw); add(c, "span", rat(m), col(m)); if (m == null && X.uw && !(X.uw.ulcer > 0)) add(c, "small", "고점 아래로 간 날 없음");
      if (m != null && X.mbt) { add(c, "small", "묶어 뽑으면", "rkrbt"); add(c, "small", rat(X.mbt.lo) + " ~ " + rat(X.mbt.hi), "rkrbt"); } else if (m != null) add(c, "small", "범위 없음"); });
    if (Q && S.sharpe != null && Q.sharpe != null) {
      const apart = S.lo > Q.hi || S.hi < Q.lo;
      add(box, "p", "같은 날짜 범위의 " + RKR_REF + " 는 " + rat(Q.sharpe) + " (" + rat(Q.lo) + " ~ " + rat(Q.hi) + "). " + (apart ? "두 어림 범위가 겹치지 않습니다." : "두 어림 범위가 겹쳐, 어느 쪽이 높았다고 말하기 어렵습니다."), "cddq");
      if (BT && BT.dLo != null) { const dz = rkrZero(BT.dLo, BT.dHi);
        const p = add(box, "p", "같은 날을 함께 다시 뽑아 잰 차이(" + sym + " − " + RKR_REF + ") " + rat(S.sharpe - Q.sharpe) + " (범위 " + rat(BT.dLo) + " ~ " + rat(BT.dHi) + ")" + (dz === "in" ? " — 범위에 0 이 들어, 이 기간에 어느 쪽이 높았다고 말하기 어렵습니다." : dz === "near" ? nearTxt : " — 범위가 0 을 벗어나 있습니다(이 기간에 한한 이야기이며 앞으로도 그렇다는 뜻이 아닙니다)."), dz === "out" ? "cddq" : "cddw"); p.id = "chartRkrBootD"; }
      if (BT && BT.sdLo != null && S.sortino != null && Q.sortino != null) { const dz = rkrZero(BT.sdLo, BT.sdHi, RKR_NEAR_S);
        if (BT && BT.mdLo != null && mS != null && mQ != null) { const dz = rkrZero(BT.mdLo, BT.mdHi, RKR_NEAR_M);   // 마틴 방식 차이(2026-12-30 11:51)
        add(box, "p", "마틴 비율 방식으로 잰 차이(" + sym + " − " + RKR_REF + ") " + rat(mS - mQ) + " (범위 " + rat(BT.mdLo) + " ~ " + rat(BT.mdHi) + ")" + (dz === "in" ? " — 범위에 0 이 들어, 이 기간에 어느 쪽이 높았다고 말하기 어렵습니다." : dz === "near" ? " — 범위가 0 을 벗어났지만 끝이 0 에 바짝 붙어 있어(" + RKR_NEAR_M + " 안쪽) 구분된다고 말하기 어렵습니다." : " — 범위가 0 을 벗어나 있습니다(이 기간에 한한 이야기이며 앞으로도 그렇다는 뜻이 아닙니다)."), dz === "out" ? "cddq" : "cddw").id = "chartRkrBootMD"; }
        add(box, "p", "소르티노 방식으로 잰 차이(" + sym + " − " + RKR_REF + ") " + rat(S.sortino - Q.sortino) + " (범위 " + rat(BT.sdLo) + " ~ " + rat(BT.sdHi) + ")" + (dz === "in" ? " — 범위에 0 이 들어, 이 기간에 어느 쪽이 높았다고 말하기 어렵습니다." : dz === "near" ? " — 범위가 0 을 벗어났지만 끝이 0 에 바짝 붙어 있어(" + RKR_NEAR_S + " 안쪽) 구분된다고 말하기 어렵습니다." : " — 범위가 0 을 벗어나 있습니다(이 기간에 한한 이야기이며 앞으로도 그렇다는 뜻이 아닙니다)."), dz === "out" ? "cddq" : "cddw").id = "chartRkrBootSD"; }
    } else if (sym !== RKR_REF && !Q) add(box, "p", RKR_REF + " 일봉이 같은 날짜 범위로 없어 나란히 놓지 않았습니다.", "cddw");
    if (typeof cmp !== "undefined" && typeof order !== "undefined" && Array.isArray(order) && order.length > 1) { const go = add(box, "button", "비교 탭에서 관심종목 전체와 보기", "wbtn"); go.type = "button"; go.id = "chartRkrGo"; go.dataset.n = String(span); go.style.alignSelf = "flex-start"; }   // 누르면 rkrcmp.js 가 비교 탭 "수익·흔들림" 표를 같은 기간으로 연다(2026-12-23)
    add(box, "small", "변동성 = 하루 등락률(전일 종가 대비)의 표본 표준편차 × √252. 내린 쪽 흔들림 = 0% 아래로 내린 날의 등락만 제곱해 전체 날 수로 나눈 뒤 √ · × √252. "
      + "\"흔들림 1 만큼에\" = (하루 평균 등락 × 252) ÷ 변동성 — 흔히 샤프 비율이라 부르는 셈법이며 무위험 금리는 0% 로 두었습니다. \"내린 쪽 1 만큼에\" = 같은 분자 ÷ 내린 쪽 흔들림(소르티노 방식). "
      + "\"낙폭 1 만큼에\" = 기간 등락 ÷ 최대 낙폭의 크기(1년 치로 바꾸지 않음). "
      + "\"낙폭 깊이 · 길이\" = 날마다 그때까지의 최고 종가 대비 낙폭(%)을 제곱해 평균 낸 뒤 √ — 흔히 울서 지수라 부르며, 가장 깊은 한 점만 보는 최대 낙폭과 달리 얼마나 깊이 · 오래 고점 아래 있었는지를 함께 담습니다(0 = 날마다 고점에서 마침). \"고점 아래 머문 날\" = 그때까지의 최고 종가보다 낮게 마친 날 수, 가장 길게 = 고점 아래로 이어진 가장 긴 거래일 수(고점은 센 기간 첫날부터만 봅니다 — 그 전 고점은 모름). \"낙폭 깊이 1 만큼에\" = (하루 평균 등락 × 252) ÷ 울서 지수 — 흔히 마틴 비율(울서 성과 지수)이라 부르며, 같은 등락을 얻는 동안 고점 아래에 얼마나 깊이 · 오래 있었는지로 나눈 값입니다(무위험 금리 0%, 울서 지수가 0 이면 셀 수 없음). 이 비율은 식으로 잰 어림 범위가 없고, 아래 \"묶어 뽑으면\" 범위만 적습니다(다시 뽑은 등락으로 종가 길을 다시 만들어 울서 지수까지 다시 잼). 이 범위는 위로 길게 늘어져 위쪽 끝이 다시 뽑을 때마다 1 안팎 달라질 수 있고, 0 에서 " + RKR_NEAR_M + " 안쪽이면 벗어났다고 적지 않습니다. 범위가 없으면 두 종목의 값 차이가 우연인지 가릴 수 없습니다. 어림 범위 = 값 ± 1.96 × 표준오차, 표준오차 = √((1 + 하루 비율² ÷ 2) ÷ 날 수) × √252 — 날마다의 등락이 서로 독립이라고 본 어림이라 실제 불확실성은 더 클 수 있습니다. "
      + "1년 남짓한 기록으로는 이 범위가 넓어 종목 사이 크고 작음을 가리기 어렵습니다. "
      + "\"묶어 뽑으면\" 범위(블록 부트스트랩) = 하루 등락을 " + RKR_BLOCK + "거래일씩 이어진 묶음으로 다시 뽑아 같은 길이의 기록 " + RKR_BOOT.toLocaleString("en-US") + "개를 만들고 그 값들의 아래 2.5% ~ 위 2.5% 를 잡은 것 — 며칠씩 이어지는 흐름과 흔들림 몰림을 묶음 안에 그대로 둔 채 잽니다(" + RKR_BLOCK + "거래일·" + RKR_BOOT.toLocaleString("en-US") + "번은 정해 둔 관습값). "
      + RKR_REF + " 와의 차이는 두 종목의 같은 날을 함께 뽑아 잰 것이라, 둘이 같이 움직인 만큼은 범위에서 빠집니다. 다시 뽑기는 난수를 써서 범위 끝이 0.1 안팎 달라질 수 있어(같은 날짜 범위면 늘 같은 값이 나오게 고정해 둠), 끝이 0 에서 " + RKR_NEAR + " 안쪽이면 벗어났다고 적지 않습니다. "
      + "\"내린 쪽 1 만큼에\"(소르티노 방식)도 같은 벌(같은 날)로 다시 뽑아 범위를 적습니다 — 식으로 잰 어림 범위는 없고, 값이 더 크게 나오는 만큼 끝값도 더 흔들려 0 에서 " + RKR_NEAR_S + " 안쪽이면 벗어났다고 적지 않습니다. 이 범위도 지난 한 시기 안에서 다시 뽑은 것이라 겪지 않은 장세는 담지 못합니다. "
      + "센 것 하루 등락 " + S.n + "개(" + S.from + " ~ " + S.to + "), 저장된 확정 일봉 종가(분할 조정, 배당 미반영) 기준이라 배당을 주는 종목은 등락이 그만큼 낮게 잡히고, 받아 둔 지금 가격은 넣지 않았습니다. "
      + "지난 기록을 센 것일 뿐 앞으로의 수익이나 위험을 말해 주지 않으며, 매수·매도 추천이 아닙니다.");
  }
  window.paintChartRkr = paint;
  // 2026-12-28 09:31: 비교 탭 수익·흔들림 표 종목 이름을 누를 때 표의 기간(126 | 252 | 0)을 이 칸에도 맞춘다(rkrcmp.js rkcGoPre ← cmpgo.js CGO_PRE)
  window.rkrSetSpan = v => { const n = v == null || v === "" ? NaN : +v; if (!RKR_SPANS.some(x => x[1] === n) || n === span) return; span = n; try { localStorage.setItem("chart-rkr-n", String(span)); } catch (e) { /* 기억만 못 함 */ } try { paint(); } catch (e) { /* 다음에 그릴 때 맞춰짐 */ } };
  // app.js 의 render() 가 부르는 paintChartMon(retdist.js 까지 감싼 것) 뒤에 이어서 그린다
  if (typeof window.paintChartMon === "function") { const prev = window.paintChartMon; window.paintChartMon = function () { try { prev(); } finally { try { paint(); } catch (e) { /* 이 칸이 실패해도 차트는 그대로 */ } } }; }
})();
