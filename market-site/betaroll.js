// betaroll.js — 차트 탭 "QQQ 와 함께 움직인 정도, 예전과 견주면" 칸 (2026-12-23 개발 작업, 후보 3 "종목 비교"의 다음 걸음).
// 비교 탭 "시장·섹터와 견주기"의 베타·상관계수는 "지금 한 숫자"뿐이라, 그 종목이 요즘 들어 시장(QQQ)을 더 따라가는지 덜 따라가는지는 보이지 않는다.
// 이 칸은 날마다 "그날까지 최근 w 거래일(60·120)의 하루 등락"만으로 베타·상관계수를 다시 재어 선으로 그리고, 마지막 날의 값이 고른 기간(6개월·1년·전체) 안에서 어디쯤인지 센다.
//   베타 = cov(종목, QQQ) ÷ var(QQQ), 상관계수 = cov ÷ (표준편차 × 표준편차) — compare.js cmpStatsOf 와 같은 셈법, 날마다 다시 잴 뿐이다.
//   하루 등락은 두 종목이 함께 가진 날짜만 이어 붙여 센다(한쪽에만 있는 날은 건너뛴다).
// 함께 보이는 것: 지금 베타와 어림 범위(값 ± 1.96 × 표준오차), 지금 상관계수와 "0 과 구분하기 어려운 크기"(2 ÷ √n), 기간 가운데 값·가장 높았던 날·낮았던 날, 지금보다 낮았던 날 수, 한 달 전 값,
//   QQQ 가 오른 날과 내린 날을 나눠 본 평균 등락(오른 날 몇 배 · 내린 날 몇 배), 관심종목 표.
// 날짜 t 의 값은 t 일까지 끝난 종가만 쓴다(뒤의 날을 보지 않음). 이웃한 날의 값은 같은 날들을 대부분 함께 쓰므로 서로 독립이 아니다 → 확률·검정을 만들지 않는다.
// 지난 기록을 다시 잰 것일 뿐이다 — 신호·예측·점수·순위·매수·매도 판단을 만들지 않는다.
// 커넥터·db 를 부르지 않는다(고른 창·기간·선만 localStorage "chart-btr"). 글자는 textContent 로만 넣는다.
// (2026-12-23 13:3x 개발 작업) 묶어 다시 뽑은 범위(블록 부트스트랩, 고정 규칙 7-6): 지금 베타·상관계수를 잰 w 개 하루 등락을 BTR_BLOCK(5)거래일씩 이어진 묶음으로
//   두 종목의 같은 날을 함께 다시 뽑아(이동 블록, 복원 추출) 같은 길이의 가짜 기록을 BTR_BOOT(1,000)개 만들고, 그 베타·상관계수의 아래 2.5% ~ 위 2.5% 를 범위로 삼는다.
//   "값 ± 1.96 × 표준오차"는 하루 등락이 서로 독립이고 흔들림이 고르다고 놓은 어림이라, 흔들림이 몰려 나오는 실제 기록에서는 좁게 나오기 쉽다 — 그래서 둘을 나란히 보인다.
//   난수는 날짜 범위·창에서 만든 씨앗으로 정해져 같은 화면은 늘 같은 범위가 나온다(Math.random 을 쓰지 않음). 이것도 "이 w 일"의 불확실성일 뿐 앞날의 범위가 아니다.
// (2026-12-23 13:58 개발 작업) 기준 종목 고르기: 기준은 기본 QQQ 이고, 칸 안 "기준 종목" 고르기로 일봉이 저장된 다른 관심종목을 기준으로 삼을 수 있다(기기 저장 "chart-btr-ref", QQQ 면 지움).
//   고른 기준이 지금 연 종목이거나 일봉이 없으면 그 화면에서만 QQQ 로 잰다(btrRefPick). 기준을 바꿔도 셈법·난수·고정값은 그대로다 — 기준 자리(b)에 놓는 종목만 달라진다.
//   종목과 기준을 맞바꾸면 상관계수는 같고 베타는 달라진다(두 베타의 곱 = 상관계수²) → 맞바꾼 베타 btrSwap 을 함께 보인다.
// (2026-12-23 14:4x 개발 작업) 관심종목 베타 표 아래에 "관심종목마다 오른 날 · 내린 날 배수" 표(#chartBtrSides): 종목마다 오른 날 배수 · 내린 날 배수 · 차이와 묶어 다시 뽑은 범위(btrSideDiff · btrSideCount — btrCalc 가 이미 센 side · sideBoot 를 읽기만 한다).
// (2026-12-23 14:1x 개발 작업) "오른 날 · 내린 날 배수"에도 묶어 다시 뽑은 범위(고정 규칙 7-6): 표에 쓴 하루 등락(선에 그려진 날짜 범위)을 BTR_BLOCK(5)거래일씩 묶어 BTR_BOOT(1,000)번 다시 뽑고,
//   벌마다 오른 날 배수 · 내린 날 배수 · 그 차이(오른 날 − 내린 날)를 다시 재어 아래 2.5% ~ 위 2.5% 를 범위로 삼는다(btrSideBoot · btrSideBootOf). 한쪽 날 수가 BTR_SIDE_MIN 에 못 미친 벌은 세지 않는다.
//   차이의 범위에 0 이 들어 있으면 "어느 쪽 배수가 더 컸다고 말하기 어렵습니다"로 알린다. 새 고정값은 없다(BTR_BLOCK · BTR_BOOT · BTR_BOOT_BLOCKS · BTR_BOOT_OK · BTR_SIDE_MIN 그대로).
// riskret.js 다음에 불러온다. btrSideBoot·btrSideBootOf 도 node 로 테스트할 수 있다. btrRefOk·btrRefPick·btrSwap 도 node 로 테스트할 수 있다. btrRows·btrPair·btrStat·btrSeries·btrMed·btrSide·btrCalc·btrSeed·btrRand·btrQ·btrBootIdx·btrBoot·btrBootOf 는 node 로 테스트할 수 있다.
const BTR_WINS = [60, 120], BTR_SPANS = [126, 252, 0], BTR_KINDS = ["beta", "corr"], BTR_MIN = 20, BTR_AGO = 21, BTR_SIDE_MIN = 10, BTR_REF = "QQQ", BTR_EPS = 1e-12, BTR_BLOCK = 5, BTR_BOOT = 1000, BTR_BOOT_BLOCKS = 4, BTR_BOOT_OK = 0.9, BTR_REF_KEY = "chart-btr-ref";
const btrRows = rows => (Array.isArray(rows) ? rows : []).filter(x => x && !x.live && typeof x.d === "string" && isFinite(x.c) && x.c > 0);
// 두 종목의 확정 일봉(오래된 날이 앞) → 함께 가진 날짜의 하루 등락 [{d, a(종목), b(기준)}] (비율)
function btrPair(rowsA, rowsB) {
  const A = btrRows(rowsA), cb = {}; btrRows(rowsB).forEach(r => { cb[r.d] = r.c; });
  const C = A.filter(r => cb[r.d] != null).sort((x, y) => (x.d < y.d ? -1 : x.d > y.d ? 1 : 0)), out = [];
  for (let i = 1; i < C.length; i++) out.push({ d: C[i].d, a: C[i].c / C[i - 1].c - 1, b: cb[C[i].d] / cb[C[i - 1].d] - 1 });
  return out;
}
// 하루 등락 묶음 P[from..to) → {n, beta, corr, se(베타의 표준오차 어림), ma, mb}. 기준의 분산이 0 이면 beta·corr null
function btrStat(P, from, to) {
  const s = from == null ? 0 : from, e = to == null ? P.length : to, n = e - s; if (n < 2) return { n, beta: null, corr: null, se: null };
  let ma = 0, mb = 0; for (let i = s; i < e; i++) { ma += P[i].a; mb += P[i].b; } ma /= n; mb /= n;
  let sab = 0, saa = 0, sbb = 0; for (let i = s; i < e; i++) { const x = P[i].a - ma, y = P[i].b - mb; sab += x * y; saa += x * x; sbb += y * y; }
  const beta = sbb > 0 ? sab / sbb : null, corr = saa > 0 && sbb > 0 ? sab / Math.sqrt(saa * sbb) : null;
  // 직선 맞춤(종목 = 절편 + 베타 × 기준)의 남은 흔들림으로 잰 베타의 표준오차: √((1 − corr²) ÷ (n − 2)) × 표준편차(종목) ÷ 표준편차(기준)
  const se = corr != null && n > 2 ? Math.sqrt(Math.max(0, 1 - corr * corr) / (n - 2)) * Math.sqrt(saa / sbb) : null;
  return { n, beta, corr, se, ma, mb };
}
// 날마다 그날까지 win 개 하루 등락으로 잰 값 [{d, beta, corr}] — 하루 등락이 win 개 쌓인 날부터. 값이 안 나오는 날(분산 0)은 뺀다
function btrSeries(P, win) {
  const out = [];
  for (let i = win; i <= P.length; i++) { const s = btrStat(P, i - win, i); if (s.beta != null && s.corr != null) out.push({ d: P[i - 1].d, beta: s.beta, corr: s.corr }); }
  return out;
}
function btrMed(a) { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; }
// 기준이 오른 날 · 내린 날로 나눈 평균 하루 등락: {up: {n, a, b, times}, down: {…}, flat} — a·b 는 비율의 평균, times = a ÷ b(기준 평균이 0 이면 null)
function btrSide(P) {
  const mk = () => ({ n: 0, a: 0, b: 0, times: null }), up = mk(), down = mk(); let flat = 0;
  P.forEach(x => { const g = x.b > 0 ? up : x.b < 0 ? down : null; if (!g) { flat++; return; } g.n++; g.a += x.a; g.b += x.b; });
  [up, down].forEach(g => { if (g.n) { g.a /= g.n; g.b /= g.n; g.times = g.b !== 0 ? g.a / g.b : null; } else { g.a = null; g.b = null; } });
  return { up, down, flat };
}
// 글자 → 32비트 씨앗(FNV-1a), 씨앗 → 0 이상 1 미만 난수(mulberry32) — riskret.js 의 rkrSeed·rkrRand 와 같은 방식(그 파일에 기대지 않도록 따로 둔다)
function btrSeed(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function btrRand(seed) { let a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
// 오름차순으로 줄 세운 값의 q 분위(이웃한 두 값 사이는 직선으로 — numpy 기본과 같음)
function btrQ(sorted, q) { const n = sorted.length; if (!n) return null; const h = (n - 1) * q, i = Math.floor(h), j = Math.min(n - 1, i + 1); return sorted[i] + (sorted[j] - sorted[i]) * (h - i); }
// 길이 n 의 자리 번호를 길이 L 묶음(시작 자리는 0 ~ n − L 에서 고르게)으로 이어 붙여 n 개 만든다(마지막 묶음은 잘라 냄)
function btrBootIdx(n, L, rnd) { const idx = [], starts = n - L + 1; while (idx.length < n) { const s = Math.floor(rnd() * starts); for (let j = 0; j < L && idx.length < n; j++) idx.push(s + j); } return idx; }
// 하루 등락 묶음 P[from..to) 를 block 거래일씩 묶어 B 번 다시 뽑은 베타·상관계수의 95% 범위 → {block, B, used, bLo, bHi, cLo, cHi}.
// 두 종목의 같은 날을 함께 뽑는다(짝을 깨지 않음). 묶음이 BTR_BOOT_BLOCKS 개에 못 미치거나, 셀 수 있었던 벌(분산이 0 이 아닌 벌)이 BTR_BOOT_OK 에 못 미치면 null
function btrBoot(P, from, to, block, B, seed) {
  const s = from == null ? 0 : from, e = to == null ? P.length : to, n = e - s, L0 = block || BTR_BLOCK, times = B || BTR_BOOT; if (n < BTR_BOOT_BLOCKS * L0) return null;
  const L = Math.min(L0, n), rnd = btrRand(seed >>> 0), bs = [], cs = [];
  for (let k = 0; k < times; k++) {
    const idx = btrBootIdx(n, L, rnd); let ma = 0, mb = 0; for (let i = 0; i < n; i++) { const x = P[s + idx[i]]; ma += x.a; mb += x.b; } ma /= n; mb /= n;
    let sab = 0, saa = 0, sbb = 0; for (let i = 0; i < n; i++) { const x = P[s + idx[i]], u = x.a - ma, v = x.b - mb; sab += u * v; saa += u * u; sbb += v * v; }
    if (saa > 0 && sbb > 0) { bs.push(sab / sbb); cs.push(sab / Math.sqrt(saa * sbb)); }
  }
  if (bs.length < times * BTR_BOOT_OK) return null;
  bs.sort((x, y) => x - y); cs.sort((x, y) => x - y);
  return { block: L, B: times, used: bs.length, bLo: btrQ(bs, 0.025), bHi: btrQ(bs, 0.975), cLo: btrQ(cs, 0.025), cHi: btrQ(cs, 0.975) };
}
// 마지막 win 개 하루 등락의 범위. 씨앗은 날짜 범위·창으로 정한다(같은 물음은 한 번만 센다 — 그릴 때마다 다시 뽑지 않음). 값이 다른 종목은 열쇠가 달라 섞이지 않는다
const btrBootMemo = new Map();
function btrBootOf(P, win) {
  if (!Array.isArray(P) || P.length < win || win < 2) return null;
  const s = P.length - win, tag = P[s].d + "|" + P[P.length - 1].d + "|" + win, st = btrStat(P, s, P.length), key = tag + "|" + st.beta + "|" + st.corr;
  if (btrBootMemo.has(key)) return btrBootMemo.get(key);
  const v = btrBoot(P, s, P.length, BTR_BLOCK, BTR_BOOT, btrSeed(tag));
  if (btrBootMemo.size > 200) btrBootMemo.clear(); btrBootMemo.set(key, v); return v;
}
// 하루 등락 묶음 P[from..to) 를 block 거래일씩 묶어 B 번 다시 뽑아, 벌마다 btrSide 와 같은 셈(기준이 오른 날 · 내린 날의 평균끼리 나눈 배수)을 다시 잰 95% 범위
//   → {block, B, used, n, uLo, uHi(오른 날 배수), dLo, dHi(내린 날 배수), xLo, xHi(오른 날 배수 − 내린 날 배수)}. 두 종목의 같은 날을 함께 뽑는다.
// 벌 안에서 오른 날 또는 내린 날이 BTR_SIDE_MIN 일에 못 미치면 그 벌은 세지 않는다. 묶음이 BTR_BOOT_BLOCKS 개에 못 미치거나 센 벌이 BTR_BOOT_OK 에 못 미치면 null
function btrSideBoot(P, from, to, block, B, seed) {
  const s = from == null ? 0 : from, e = to == null ? P.length : to, n = e - s, L0 = block || BTR_BLOCK, times = B || BTR_BOOT; if (n < BTR_BOOT_BLOCKS * L0) return null;
  const L = Math.min(L0, n), rnd = btrRand(seed >>> 0), us = [], ds = [], xs = [];
  for (let k = 0; k < times; k++) {
    const idx = btrBootIdx(n, L, rnd); let un = 0, ua = 0, ub = 0, dn = 0, da = 0, db = 0;
    for (let i = 0; i < n; i++) { const x = P[s + idx[i]]; if (x.b > 0) { un++; ua += x.a; ub += x.b; } else if (x.b < 0) { dn++; da += x.a; db += x.b; } }
    if (un < BTR_SIDE_MIN || dn < BTR_SIDE_MIN) continue;
    const u = ua / ub, d = da / db; us.push(u); ds.push(d); xs.push(u - d);   // 평균끼리 나눈 값 = 합끼리 나눈 값(날 수가 약분됨)
  }
  if (us.length < times * BTR_BOOT_OK) return null;
  us.sort((x, y) => x - y); ds.sort((x, y) => x - y); xs.sort((x, y) => x - y);
  return { block: L, B: times, used: us.length, n, uLo: btrQ(us, 0.025), uHi: btrQ(us, 0.975), dLo: btrQ(ds, 0.025), dHi: btrQ(ds, 0.975), xLo: btrQ(xs, 0.025), xHi: btrQ(xs, 0.975) };
}
// 하루 등락 묶음 P 전체(표에 쓴 범위)의 오른 날 · 내린 날 배수 범위. 씨앗은 날짜 범위로 정한다("첫날|끝날|side"). 원래 기록에서 한쪽이 BTR_SIDE_MIN 일 미만이면 세지 않는다(null)
const btrSideMemo = new Map();
function btrSideBootOf(P) {
  if (!Array.isArray(P) || P.length < 2) return null;
  const sd = btrSide(P); if (sd.up.n < BTR_SIDE_MIN || sd.down.n < BTR_SIDE_MIN || sd.up.times == null || sd.down.times == null) return null;
  const tag = P[0].d + "|" + P[P.length - 1].d + "|side", key = tag + "|" + P.length + "|" + sd.up.times + "|" + sd.down.times;
  if (btrSideMemo.has(key)) return btrSideMemo.get(key);
  const v = btrSideBoot(P, 0, P.length, BTR_BLOCK, BTR_BOOT, btrSeed(tag));
  if (btrSideMemo.size > 200) btrSideMemo.clear(); btrSideMemo.set(key, v); return v;
}
// (2026-12-23 14:4x 개발 작업) 관심종목마다 "오른 날 · 내린 날 배수" 표(#chartBtrSides)에 쓰는 값. btrCalc 결과 Q 의 side · sideBoot 만 읽는다(새 셈 · 새 난수 · 새 고정값 없음).
//   → null(Q 가 없거나 ok 아님) · {few: true, un, dn}(한쪽 날 수가 BTR_SIDE_MIN 미만이거나 배수를 못 셈) · {un, dn, u, d, x, uLo, uHi, dLo, dHi, lo, hi, zero}(u · d = 오른 날 · 내린 날 배수, x = u − d, 범위 값들은 못 세면 null, zero = 차이 범위에 0 이 들었는지 — 범위가 없으면 null)
function btrSideDiff(Q) {
  if (!Q || !Q.ok || !Q.side) return null;
  const U = Q.side.up, D = Q.side.down; if (!U || !D) return null; if (U.n < BTR_SIDE_MIN || D.n < BTR_SIDE_MIN || U.times == null || D.times == null) return { few: true, un: U.n, dn: D.n };
  const Z = Q.sideBoot, R = { un: U.n, dn: D.n, u: U.times, d: D.times, x: U.times - D.times, uLo: null, uHi: null, dLo: null, dHi: null, lo: null, hi: null, zero: null };
  if (!Z || Z.xLo == null || Z.xHi == null) return R;
  R.uLo = Z.uLo; R.uHi = Z.uHi; R.dLo = Z.dLo; R.dHi = Z.dHi; R.lo = Z.xLo; R.hi = Z.xHi; R.zero = Z.xLo <= 0 && Z.xHi >= 0; return R;
}
// 여러 종목의 btrSideDiff 값 목록 → {all: 범위를 센 종목 수, out: 범위가 0 을 벗어난 종목 수, few: 표본 부족 종목 수}. 순위 · 점수가 아니라 "몇 종목이 그랬나"만 센다
function btrSideCount(list) {
  const r = { all: 0, out: 0, few: 0 }; (Array.isArray(list) ? list : []).forEach(v => { if (!v) return; if (v.few) { r.few++; return; } if (v.zero == null) return; r.all++; if (!v.zero) r.out++; }); return r;
}
// 한 종목(rowsA)과 기준(rowsB) · 창 win · 기간 span(잰 값의 개수, 0 = 전체) · 선으로 볼 것 kind("beta" | "corr"). 잰 값이 BTR_MIN 개 미만이면 ok:false
function btrCalc(rowsA, rowsB, win, span, kind) {
  const K = kind === "corr" ? "corr" : "beta", P = btrPair(rowsA, rowsB), A = btrSeries(P, win), S = span > 0 ? A.slice(-span) : A, n = S.length;
  if (n < BTR_MIN) return { ok: false, n, need: BTR_MIN, win, pairs: P.length };
  const v = S.map(x => x[K]), now = v[n - 1], med = btrMed(v); let hi = 0, lo = 0, below = 0, above = 0;
  for (let i = 0; i < n; i++) { if (v[i] > v[hi] + BTR_EPS) hi = i; if (v[i] < v[lo] - BTR_EPS) lo = i; }   // 같은 값(셈 오차 안)이면 앞선 날
  for (let i = 0; i < n - 1; i++) { if (v[i] < now - BTR_EPS) below++; else if (v[i] > now + BTR_EPS) above++; }
  const ago = n - 1 - BTR_AGO >= 0 ? S[n - 1 - BTR_AGO] : null, last = btrStat(P, P.length - win, P.length);
  let boot = null; try { boot = btrBootOf(P, win); } catch (e) { boot = null; }   // 범위를 못 세어도 나머지 값은 그대로
  const i0 = P.findIndex(x => x.d === S[0].d), PS = P.slice(i0), side = btrSide(PS);   // 선에 그려진 날짜 범위의 하루 등락만
  let sideBoot = null; try { sideBoot = btrSideBootOf(PS); } catch (e) { sideBoot = null; }   // 범위를 못 세어도 표는 그대로
  return { ok: true, kind: K, win, span, n, full: span > 0 && n === span, from: S[0].d, to: S[n - 1].d, winFrom: P[P.length - win].d, now, med, diff: now - med,
    beta: last.beta, corr: last.corr, se: last.se, bLo: last.se != null ? last.beta - 1.96 * last.se : null, bHi: last.se != null ? last.beta + 1.96 * last.se : null, noise: 2 / Math.sqrt(win), boot,
    hi: { d: S[hi].d, v: v[hi], ago: n - 1 - hi }, lo: { d: S[lo].d, v: v[lo], ago: n - 1 - lo }, below, above, same: n - 1 - below - above, others: n - 1,
    ago: ago ? { d: ago.d, v: ago[K], diff: now - ago[K] } : null, side, sideBoot, sideN: P.length - i0, line: v, days: S.map(x => x.d) };
}
// 기준 종목 이름으로 쓸 수 있는 글자인지(대문자로 시작, 대문자·숫자·점·줄표, 10자 이하)
function btrRefOk(s) { return typeof s === "string" && /^[A-Z][A-Z0-9.\-]{0,9}$/.test(s); }
// 고른 기준 want · 지금 연 종목 sym · 일봉이 있는 종목 목록 list · 기본 기준 def → 이 화면에서 쓸 기준. want 가 목록에 있고 sym 이 아니면 want, 아니면 def(같은 조건), 둘 다 안 되면 null
function btrRefPick(want, sym, list, def) { const L = Array.isArray(list) ? list : [], ok = x => btrRefOk(x) && x !== sym && L.includes(x); return ok(want) ? want : ok(def) ? def : null; }
// 종목과 기준을 맞바꿨을 때의 베타 = 상관계수² ÷ 베타 (cov ÷ var(종목)). 베타가 0 이거나 값이 없으면 null
function btrSwap(beta, corr) { return beta != null && corr != null && isFinite(beta) && isFinite(corr) && Math.abs(beta) > BTR_EPS ? corr * corr / beta : null; }
if (typeof module !== "undefined") module.exports = { BTR_REF_KEY, btrRefOk, btrRefPick, btrSwap, BTR_WINS, BTR_SPANS, BTR_KINDS, BTR_MIN, BTR_AGO, BTR_SIDE_MIN, BTR_REF, btrRows, btrPair, btrStat, btrSeries, btrMed, btrSide, btrCalc, BTR_BLOCK, BTR_BOOT, BTR_BOOT_BLOCKS, BTR_BOOT_OK, btrSeed, btrRand, btrQ, btrBootIdx, btrBoot, btrBootOf, btrSideBoot, btrSideBootOf, btrSideDiff, btrSideCount };

if (typeof document !== "undefined" && typeof window !== "undefined") (function () {
  const KEY = "chart-btr"; let win = 60, span = 252, kind = "beta", want = "", REF = BTR_REF;
  try { const r = localStorage.getItem(BTR_REF_KEY) || ""; if (btrRefOk(r)) want = r; } catch (e) { /* 기본 기준 */ }
  try { const t = localStorage.getItem(KEY) || "", m = /^(\d+)\|(\d+)\|(beta|corr)$/.exec(t); if (m) { if (BTR_WINS.includes(+m[1])) win = +m[1]; if (BTR_SPANS.includes(+m[2])) span = +m[2]; kind = m[3]; } } catch (e) { /* 기본 60일 · 1년 · 베타 */ }
  const add = (to, tag, text, c) => { const x = document.createElement(tag); if (c) x.className = c; if (text != null) x.textContent = text; to.appendChild(x); return x; };
  const f2 = v => (v == null ? "–" : (v < 0 && Math.abs(v) >= 0.005 ? "\u2212" : "") + Math.abs(v).toFixed(2)), sg = v => (v == null ? "–" : (Math.abs(v) < 0.005 ? "" : v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(2));
  const pc = v => (v == null ? "–" : (Math.abs(v) < 0.005 ? "" : v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(2) + "%"), ymd = d => d.slice(2).replace(/-/g, "/");
  const spanName = v => (v === 126 ? "6개월" : v === 252 ? "1년" : "전체"), kName = k => (k === "corr" ? "상관계수" : "베타"), kv = (k, v) => (k === "corr" ? sg(v) : f2(v));
  function picture(T, sym) {
    const W = 320, H = 132, P = 8, NS = "http://www.w3.org/2000/svg", v = T.line, base = T.kind === "corr" ? 0 : 1; let lo = Math.min(...v), hi = Math.max(...v);
    if (base >= lo - (hi - lo) * 0.6 - 0.05 && base <= hi + (hi - lo) * 0.6 + 0.05) { lo = Math.min(lo, base); hi = Math.max(hi, base); }   // 기준선(베타 1 · 상관 0)이 가까우면 함께 보인다
    const y = q => P + (hi - q) / (hi - lo || 1) * (H - 2 * P), x = i => (v.length > 1 ? i / (v.length - 1) * W : W / 2), inb = base >= lo && base <= hi;
    const svg = document.createElementNS(NS, "svg"), put = (t, o) => { const e = document.createElementNS(NS, t); Object.keys(o).forEach(k => e.setAttribute(k, o[k])); svg.appendChild(e); };
    svg.setAttribute("viewBox", "0 0 " + W + " " + H); svg.setAttribute("preserveAspectRatio", "none"); svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", sym + " 의 " + REF + " 대비 " + T.win + "일 " + kName(T.kind) + " 선 그림. " + ymd(T.from) + " 부터 " + ymd(T.to) + " 까지, 마지막 날 " + kv(T.kind, T.now) + ", 가운데 값 " + kv(T.kind, T.med) + ". 값은 아래 글과 같습니다");
    if (inb) put("line", { x1: 0, x2: W, y1: y(base), y2: y(base), stroke: "var(--line)", "stroke-width": 1, "vector-effect": "non-scaling-stroke" });
    put("line", { x1: 0, x2: W, y1: y(T.med), y2: y(T.med), stroke: "var(--muted)", "stroke-width": 1, "stroke-dasharray": "3 3", "vector-effect": "non-scaling-stroke" });
    put("polyline", { points: v.map((q, i) => x(i).toFixed(1) + "," + y(q).toFixed(1)).join(" "), fill: "none", stroke: "var(--ma20)", "stroke-width": 1.8, "stroke-linejoin": "round", "vector-effect": "non-scaling-stroke" });
    return { svg, inb };
  }
  function make() {
    const st = document.createElement("style"), B = "#chartBtr";
    st.textContent = B + "{align-items:stretch}" + B + " .btrbig{font-size:15px;color:var(--ink);font-weight:500}" + B + " .btrsegs{display:flex;flex-wrap:wrap;gap:8px}" + B + " .seg{align-self:flex-start;background:var(--bg);flex-wrap:wrap}" + B + " .seg button{min-height:40px;padding:6px 12px}"
      + B + " svg{display:block;width:100%;height:132px;margin-top:4px}" + B + " .btrl{display:flex;flex-wrap:wrap;gap:2px 14px;font-size:12.5px;color:var(--soft)}" + B + " .btrl i{display:inline-block;width:12px;height:3px;border-radius:2px;margin-right:5px;vertical-align:middle;background:var(--ma20)}"
      + B + " .btrl i.dash{height:0;border-top:1px dashed var(--muted);background:none;border-radius:0}" + B + " .btrl i.base{height:0;border-top:1px solid var(--line);background:none;border-radius:0}"
      + B + " .btrref{display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px;font-size:13px;color:var(--soft)}" + B + " .btrref select{flex:0 1 190px;min-width:0;min-height:44px;font:inherit;font-size:16px;color:var(--ink);background:var(--panel);border:1px solid var(--line);border-radius:10px;padding:8px 10px}" + B + " .btrref select:focus-visible{outline:2px solid var(--ma20);outline-offset:1px}"
      + B + " .btrax{display:flex;justify-content:space-between;gap:6px;font-size:11.5px;color:var(--muted)}"
      + B + " .btrh{font-size:13px;color:var(--ink);font-weight:600;margin-top:6px}" + B + " table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:12.5px}" + B + " th," + B + " td{padding:8px 2px;text-align:right;border-bottom:1px solid var(--line);font-weight:500;vertical-align:top;overflow-wrap:anywhere}"
      + B + " thead th{font-size:11.5px;color:var(--soft)}" + B + " th:first-child{text-align:left;width:26%}" + B + " tr[data-on] th{color:var(--ink);font-weight:700}" + B + " td.soft{color:var(--muted);font-family:var(--body)}"
      + B + " td small," + B + " th small{display:block;font-family:var(--body);font-size:10.5px;font-weight:400;color:var(--muted);line-height:1.35}";
    document.head.appendChild(st);
    const box = document.createElement("section"); box.id = "chartBtr"; box.className = "cdd"; box.setAttribute("aria-label", REF + " 와 함께 움직인 정도, 예전과 견주면");
    box.addEventListener("click", e => {
      const a = e.target.closest("button[data-btrwin]"), b = e.target.closest("button[data-btrspan]"), c = e.target.closest("button[data-btrkind]"); if (!a && !b && !c) return;
      if (a) win = +a.dataset.btrwin; else if (b) span = +b.dataset.btrspan; else kind = c.dataset.btrkind === "corr" ? "corr" : "beta";
      try { localStorage.setItem(KEY, win + "|" + span + "|" + kind); } catch (x) { /* 기억만 못 함 */ }
      paint(); const f = box.querySelector(a ? '[data-btrwin="' + win + '"]' : b ? '[data-btrspan="' + span + '"]' : '[data-btrkind="' + kind + '"]'); if (f) f.focus({ preventScroll: true });
    });
    box.addEventListener("change", e => {
      const s = e.target.closest && e.target.closest("select[data-btrref]"); if (!s) return; want = btrRefOk(s.value) ? s.value : "";
      try { if (want && want !== BTR_REF) localStorage.setItem(BTR_REF_KEY, want); else localStorage.removeItem(BTR_REF_KEY); } catch (x) { /* 기억만 못 함 */ }
      paint(); const f = box.querySelector("select[data-btrref]"); if (f) f.focus({ preventScroll: true });
    });
    return box;
  }
  // 기준으로 삼을 수 있는 종목: 기본 기준(QQQ) + 관심종목 가운데 확정 일봉이 2개 이상인 것(목록 순서 그대로, 겹침 없이)
  function refList() {
    const out = [], push = s => { if (btrRefOk(s) && !out.includes(s) && books[s] && books[s].rows && btrRows(books[s].rows).length >= 2) out.push(s); };
    push(BTR_REF); (typeof stripOrder === "function" ? stripOrder() : []).forEach(push); return out;
  }
  // "기준 종목" 고르기 한 줄. 지금 연 종목은 목록에서 뺀다. 쓸 기준이 없으면(cur null) "고르기"가 골라진 채로 보인다
  function refSel(box, cand, sym, cur) {
    const w = add(box, "div", null, "btrref"), lb = add(w, "label", "기준 종목"), x = add(w, "select"); x.id = "chartBtrRef"; lb.htmlFor = "chartBtrRef"; x.dataset.btrref = "1";
    if (!cur) { const o = add(x, "option", "고르기"); o.value = ""; }
    cand.filter(s => s !== sym).forEach(s => { const o = add(x, "option", s === BTR_REF ? s + " (기본)" : s); o.value = s; });
    x.value = cur || ""; if (x.options.length < 2 && cur) x.disabled = true;
    if (want && want !== cur) add(w, "span", "고른 기준 " + want + (want === sym ? " 는 지금 연 종목이라 " : " 는 일봉이 없어 ") + (cur ? cur + " 로 잽니다." : "잴 수 없습니다."));
    return w;
  }
  // 묶어 다시 뽑은 범위 한 문단(id chartBtrBoot). 범위에 1(베타) · 0(상관계수) · 기간 가운데 값이 들어 있으면 노란 글씨로 "말하기 어렵습니다"
  function bootLine(box, T, sym, per, near) {
    const Z = T.boot;
    if (!Z) { add(box, "p", "묶어 다시 뽑은 범위(블록 부트스트랩)는 이번에는 세지 못했습니다 — 위 어림 범위만 보입니다.", "cddq").id = "chartBtrBoot"; return; }
    const w0 = T.bHi != null && T.bLo != null ? T.bHi - T.bLo : null, w1 = Z.bHi - Z.bLo, r = w0 > 0 ? w1 / w0 : null, one = Z.bLo <= 1 && Z.bHi >= 1, zero = Z.cLo <= 0 && Z.cHi >= 0;
    const mLo = T.kind === "corr" ? Z.cLo : Z.bLo, mHi = T.kind === "corr" ? Z.cHi : Z.bHi, medIn = T.med >= mLo && T.med <= mHi;
    let t = "하루 등락 " + T.win + "개를 " + Z.block + "거래일씩 묶어 " + Z.B.toLocaleString("en-US") + "번 다시 뽑은 범위(블록 부트스트랩): 베타 " + f2(Z.bLo) + " ~ " + f2(Z.bHi) + " · 상관계수 " + sg(Z.cLo) + " ~ " + sg(Z.cHi) + ".";
    if (r != null) t += r >= 1.15 ? " 위 어림 범위보다 " + r.toFixed(1) + "배 넓습니다 — 크게 움직인 며칠이나 몰려 나온 흔들림이 있으면 이렇게 벌어집니다(어림 범위는 그런 날이 없다고 놓은 값)." : r <= 0.87 ? " 위 어림 범위보다 좁습니다(" + r.toFixed(1) + "배)." : " 위 어림 범위와 폭이 비슷합니다.";
    t += one ? " 베타 범위에 1 이 들어 있어, 이 " + T.win + "일에 " + REF + " 보다 크게(또는 작게) 움직였다고 말하기 어렵습니다." : Z.bLo > 1 ? " 베타 범위가 1 보다 위에 있습니다 — 이 " + T.win + "일에는 " + REF + " 보다 크게 움직였습니다." : " 베타 범위가 1 보다 아래에 있습니다 — 이 " + T.win + "일에는 " + REF + " 보다 작게 움직였습니다.";
    if (zero) t += " 상관계수 범위에 0 이 들어 있어, 함께 움직였다고 말하기 어렵습니다.";
    if (!near) t += medIn ? " " + per + " " + kName(T.kind) + " 가운데 값 " + kv(T.kind, T.med) + " 도 이 범위 안이라, 요즘이 예전과 달라졌다고 말하기는 어렵습니다." : " " + per + " " + kName(T.kind) + " 가운데 값 " + kv(T.kind, T.med) + " 은 이 범위 밖입니다(가운데 값 쪽의 흔들림은 세지 않았습니다).";
    add(box, "p", t, one || zero || (!near && medIn) ? "cddw" : "cddq").id = "chartBtrBoot";
  }
  // 오른 날 · 내린 날 배수의 묶어 다시 뽑은 범위 한 문단(p#chartBtrSideBoot). 차이의 범위에 0 이 들어 있으면 노란 글씨
  function sideLine(box, T, U, D) {
    const Z = T.sideBoot;
    if (!Z) { add(box, "p", "오른 날 · 내린 날 배수의 묶어 다시 뽑은 범위는 이번에는 세지 못했습니다 — 위 표의 평균만 보입니다.", "cddq").id = "chartBtrSideBoot"; return; }
    const x = U.times - D.times, zero = Z.xLo <= 0 && Z.xHi >= 0, said = Math.abs(x) >= 0.1;
    let t = "하루 등락 " + Z.n + "개를 " + Z.block + "거래일씩 묶어 " + Z.B.toLocaleString("en-US") + "번 다시 뽑은 범위(블록 부트스트랩): 오른 날 배수 " + f2(Z.uLo) + " ~ " + f2(Z.uHi) + " · 내린 날 배수 " + f2(Z.dLo) + " ~ " + f2(Z.dHi)
      + " · 두 배수의 차이(오른 날 − 내린 날) " + sg(x) + ", 범위 " + sg(Z.xLo) + " ~ " + sg(Z.xHi) + ".";
    t += zero ? (said ? " 차이의 범위에 0 이 들어 있어, 이 기간에 어느 쪽 배수가 더 컸다고 말하기 어렵습니다." : " 차이의 범위에 0 이 들어 있습니다 — 두 배수가 비슷했다는 위 문장과 어긋나지 않습니다.")
      : (x > 0 ? " 차이의 범위가 0 보다 위에 있습니다 — 이 기간에는 오른 날 쪽 배수가 더 컸습니다." : " 차이의 범위가 0 보다 아래에 있습니다 — 이 기간에는 내린 날 쪽 배수가 더 컸습니다.") + (said ? "" : " 다만 차이는 0.1 보다 작습니다.");
    if (Z.used < Z.B) t += " " + Z.B.toLocaleString("en-US") + "벌 가운데 한쪽 날 수가 " + BTR_SIDE_MIN + "일에 못 미친 " + (Z.B - Z.used) + "벌은 뺐습니다.";
    t += " 이 기간에 한한 범위이며, 앞으로 오를 때 · 내릴 때 얼마나 움직일지를 말해 주지 않습니다.";
    add(box, "p", t, zero && said ? "cddw" : "cddq").id = "chartBtrSideBoot";
  }
  function segs(box, cand, sym) {
    refSel(box, cand, sym, REF);
    const w = add(box, "div", null, "btrsegs"), grp = (label, list, key, cur, name) => { const g = add(w, "div", null, "seg"); g.setAttribute("role", "group"); g.setAttribute("aria-label", label);
      list.forEach(v => { const x = add(g, "button", name(v)); x.type = "button"; x.dataset[key] = String(v); x.setAttribute("aria-pressed", String(v === cur)); }); };
    grp("선으로 볼 것", BTR_KINDS, "btrkind", kind, kName); grp("재는 날 수", BTR_WINS, "btrwin", win, v => "최근 " + v + "일로 재기"); grp("견줄 기간", BTR_SPANS, "btrspan", span, spanName);
  }
  function paint() {
    if (typeof books === "undefined" || typeof state === "undefined") return;
    const after = ["chartRkr", "chartRtd", "chartYtd", "chartMcx", "chartBdz", "chartRsz", "chartWky", "chartDrg", "chartVrl", "chartRsl", "chartBst", "chartDfp", "chartEcm", "chartRch", "chartDsp", "chartLev", "chartHold", "chartHil", "chartDd"].map(i => document.getElementById(i)).find(Boolean); if (!after || !after.parentNode) return;
    const box = document.getElementById("chartBtr") || make(); if (after.nextElementSibling !== box) after.after(box);
    const sym = state.sym, b = sym ? books[sym] : null; if (!b || !b.rows || btrRows(b.rows).length < 2) { box.hidden = true; box.textContent = ""; return; }
    const cand = refList(); REF = btrRefPick(want, sym, cand, BTR_REF); const RN = REF || BTR_REF;
    box.hidden = false; box.textContent = ""; box.setAttribute("aria-label", RN + " 와 함께 움직인 정도, 예전과 견주면"); add(box, "b", RN + " 와 함께 움직인 정도, 예전과 견주면 · " + sym);
    if (!REF && sym === BTR_REF) { add(box, "p", "기준 종목입니다", "btrbig"); add(box, "p", "이 칸은 다른 종목이 " + BTR_REF + "(나스닥 100 ETF)와 얼마나 함께 움직였는지를 잽니다. " + BTR_REF + " 자신은 베타 1 · 상관계수 1 이라 견줄 것이 없습니다 — 다른 종목을 열거나, 아래에서 기준 종목을 고르면 " + BTR_REF + " 가 그 종목과 함께 움직인 정도가 보입니다."); if (cand.some(s => s !== sym)) refSel(box, cand, sym, null); return; }
    if (!REF) { add(box, "p", "기준 시세 없음", "btrbig"); add(box, "p", "시장 기준으로 쓰는 " + BTR_REF + " 일봉이 저장돼 있지 않아 잴 수 없습니다." + (cand.some(s => s !== sym) ? " 아래에서 다른 기준 종목을 고를 수 있습니다." : ""), "cddw"); if (cand.some(s => s !== sym)) refSel(box, cand, sym, null); return; }
    const ref = books[REF];
    const T = btrCalc(b.rows, ref.rows, win, span, kind);
    if (!T.ok) {
      add(box, "p", "기록이 모자랍니다", "btrbig"); add(box, "p", REF + " 와 함께 가진 하루 등락이 " + T.pairs + "개라 " + win + "일로 잰 날이 " + T.n + "일뿐입니다(" + T.need + "일 이상일 때 견줍니다)." + (win > BTR_WINS[0] ? " \"최근 " + BTR_WINS[0] + "일로 재기\"를 골라 보세요." : ""));
      segs(box, cand, sym); return;
    }
    const per = T.full ? "최근 " + spanName(span) : span ? "기록 전체(" + spanName(span) + "보다 짧음)" : "저장된 전체", big = add(box, "p", null, "btrbig");
    big.appendChild(document.createTextNode("지금 베타 ")); add(big, "span", f2(T.beta), "num"); big.appendChild(document.createTextNode(" · 상관계수 ")); add(big, "span", sg(T.corr), "num");
    big.appendChild(document.createTextNode(" · " + per + " " + kName(kind) + " 가운데 값 ")); add(big, "span", kv(kind, T.med), "num");
    const near = Math.abs(T.diff) < (kind === "corr" ? 0.05 : 0.1);
    add(box, "p", ymd(T.winFrom) + " ~ " + ymd(T.to) + " 하루 등락 " + win + "개로 재면, " + REF + " 가 하루 1% 움직인 날 " + sym + " 는 평균 " + f2(T.beta) + "% 같은 쪽으로 움직였습니다(베타 " + f2(T.beta) + ", 어림 범위 " + f2(T.bLo) + " ~ " + f2(T.bHi) + "). 두 종목이 같은 방향으로 움직인 정도(상관계수)는 " + sg(T.corr)
      + (Math.abs(T.corr) <= T.noise ? " — 크기가 " + T.noise.toFixed(2) + " 이하라 0 과 구분하기 어렵습니다(어림 눈금)." : "입니다.")
      + " " + per + "(" + ymd(T.from) + " ~ " + ymd(T.to) + ", 잰 날 " + T.n + "일)의 " + kName(kind) + " 가운데 값 " + kv(kind, T.med) + " 과 견주면 " + (near ? "요즘도 비슷합니다." : T.diff > 0 ? "요즘이 더 높습니다(" + sg(T.diff) + ")." : "요즘이 더 낮습니다(" + sg(T.diff) + ")."));
    bootLine(box, T, sym, per, near);
    if (REF !== BTR_REF) { const sw = btrSwap(T.beta, T.corr);
      add(box, "p", "기준을 " + BTR_REF + " 대신 " + REF + " 로 바꿔 잰 값입니다 — 시장 대비 베타가 아니라 \"" + REF + " 가 하루 1% 움직인 날 " + sym + " 는 평균 몇 % 움직였나\"입니다. 종목과 기준을 맞바꾸면 상관계수는 그대로이고 베타는 달라집니다"
        + (sw != null ? "(" + sym + " 가 1% 움직인 날 " + REF + " 는 평균 " + f2(sw) + "% — 두 베타를 곱하면 상관계수의 제곱)." : ".") + " 어느 쪽이 다른 쪽을 움직였다는 뜻은 아닙니다.", "cddq").id = "chartBtrSwap"; }
    segs(box, cand, sym);
    const pic = picture(T, sym), lg = add(box, "div", null, "btrl"), s1 = add(lg, "span"); add(s1, "i"); s1.appendChild(document.createTextNode(win + "일 " + kName(kind))); const s2 = add(lg, "span"); add(s2, "i", null, "dash"); s2.appendChild(document.createTextNode("가운데 값 " + kv(kind, T.med)));
    if (pic.inb) { const s3 = add(lg, "span"); add(s3, "i", null, "base"); s3.appendChild(document.createTextNode(kind === "corr" ? "0 (관계 없음)" : "1 (" + REF + " 와 같은 크기)")); }
    box.appendChild(pic.svg);
    const ax = add(box, "div", null, "btrax num"); add(ax, "span", ymd(T.from)); add(ax, "span", "가장 높음 " + kv(kind, T.hi.v) + " · 가장 낮음 " + kv(kind, T.lo.v)); add(ax, "span", ymd(T.to));
    add(box, "p", kName(kind) + "가 가장 높았던 때는 " + ymd(T.hi.d) + "(" + kv(kind, T.hi.v) + ")" + (T.hi.ago === 0 ? " — 마지막 날이 이 기간에서 가장 높습니다." : ", " + T.hi.ago + "거래일 전입니다.")
      + " 가장 낮았던 때는 " + ymd(T.lo.d) + "(" + kv(kind, T.lo.v) + ")" + (T.lo.ago === 0 ? " — 마지막 날이 이 기간에서 가장 낮습니다." : ", " + T.lo.ago + "거래일 전입니다.")
      + " 마지막 날을 뺀 " + T.others + "일 가운데 지금보다 낮았던 날 " + T.below + "일(" + (T.below / T.others * 100).toFixed(0) + "%) · 높았던 날 " + T.above + "일" + (T.same ? " · 같았던 날 " + T.same + "일" : "") + "."
      + (T.ago ? " 한 달(" + BTR_AGO + "거래일) 전 " + ymd(T.ago.d) + "에는 " + kv(kind, T.ago.v) + "였습니다(" + (Math.abs(T.ago.diff) < 0.005 ? "지금과 같음" : "그 뒤 " + sg(T.ago.diff)) + ")." : ""));
    // QQQ 가 오른 날 · 내린 날로 나눠 보면
    add(box, "p", REF + " 가 오른 날 · 내린 날로 나눠 보면", "btrh");
    const tbl = (label, heads) => { const t = add(box, "table"); t.setAttribute("aria-label", label); const hr = add(add(t, "thead"), "tr"); heads.forEach(([h, s]) => { const th = add(hr, "th", h); th.scope = "col"; if (s) add(th, "small", s); }); return add(t, "tbody"); };
    const t1 = tbl(REF + " 가 오른 날과 내린 날의 평균 하루 등락", [["그날 " + REF, "날 수"], [REF, "평균 하루 등락"], [sym, "평균 하루 등락"], ["몇 배", sym + " ÷ " + REF]]); let few = false;
    const SB = T.sideBoot;
    [["오른 날", T.side.up], ["내린 날", T.side.down]].forEach(([name, g]) => { const tr = add(t1, "tr"), th = add(tr, "th", name); th.scope = "row"; add(th, "small", g.n + "일");
      if (g.n < BTR_SIDE_MIN) { const c = add(tr, "td", "표본 부족", "soft"); c.colSpan = 3; few = true; return; }
      add(tr, "td", pc(g.b * 100), "num"); add(tr, "td", pc(g.a * 100), "num"); const ct = add(tr, "td", g.times == null ? "–" : f2(g.times) + "배", "num"); if (SB && g.times != null) add(ct, "small", name === "오른 날" ? f2(SB.uLo) + " ~ " + f2(SB.uHi) : f2(SB.dLo) + " ~ " + f2(SB.dHi)); });
    const U = T.side.up, D = T.side.down, both = U.n >= BTR_SIDE_MIN && D.n >= BTR_SIDE_MIN && U.times != null && D.times != null;
    add(box, "p", ymd(T.from) + " ~ " + ymd(T.to) + " 하루 등락 " + T.sideN + "개를 그날 " + REF + " 가 올랐는지 내렸는지로만 나눈 평균입니다" + (T.side.flat ? "(" + REF + " 가 제자리였던 " + T.side.flat + "일은 뺌)" : "") + ". "
      + (both ? (Math.abs(U.times - D.times) < 0.1 ? "오른 날과 내린 날의 배수가 비슷했습니다." : U.times > D.times ? "이 기간에는 오른 날 쪽 배수가 더 컸습니다." : "이 기간에는 내린 날 쪽 배수가 더 컸습니다.") + " 평균끼리 나눈 값이라 큰 하루 이틀에 크게 바뀝니다." : "")
      + (few ? " 날 수가 " + BTR_SIDE_MIN + "일보다 적은 쪽은 세지 않았습니다." : ""), "cddq");
    if (both) sideLine(box, T, U, D);
    const list = typeof stripOrder === "function" ? stripOrder().filter(s => s !== REF && books[s] && books[s].rows) : [];
    if (list.length > 1) {
      add(box, "p", "관심종목을 같은 " + win + "일 · " + spanName(span) + "로 재면", "btrh"); const t2 = tbl("관심종목마다 " + REF + " 대비 베타와 상관계수", [["종목", "잰 날"], ["베타", "지금 · 뽑은 범위"], ["상관계수", "지금 · 뽑은 범위"], [kName(kind), "가운데 값"]]); let diff = false; const sides = [];
      list.forEach(s => { const Q = s === sym ? T : btrCalc(books[s].rows, ref.rows, win, span, kind), tr = add(t2, "tr"), th = add(tr, "th", s); th.scope = "row"; if (s === sym) tr.dataset.on = "1"; add(th, "small", Q.n + "일");
        if (!Q.ok) { const c = add(tr, "td", "기록 부족", "soft"); c.colSpan = 3; diff = true; sides.push([s, null]); return; }
        if (Q.n !== T.n || Q.to !== T.to) diff = true; const cb = add(tr, "td", f2(Q.beta), "num"), cc = add(tr, "td", sg(Q.corr), "num"); add(tr, "td", kv(kind, Q.med), "num");
        if (Q.boot) { add(cb, "small", f2(Q.boot.bLo) + " ~ " + f2(Q.boot.bHi)); add(cc, "small", sg(Q.boot.cLo) + " ~ " + sg(Q.boot.cHi)); }
        sides.push([s, btrSideDiff(Q)]); });
      add(box, "p", "관심종목 목록 순서 그대로이며 순위가 아닙니다. 레버리지 ETF 는 따라가는 지수의 배수만큼 베타가 크게 나옵니다. 작은 글씨는 묶어 다시 뽑은 범위이며, 두 종목의 범위가 겹치면 어느 쪽 베타가 더 크다고 말하기 어렵습니다." + (diff ? " 잰 날 수가 다른 종목은 기록이 짧아 지나온 시기가 다릅니다." : ""), "cddq");
      // (14:4x) 관심종목마다 오른 날 · 내린 날 배수와 그 차이 — 위 표와 같은 종목 · 같은 순서. 값은 btrCalc 가 이미 센 side · sideBoot 를 읽기만 한다
      add(box, "p", "관심종목마다 " + REF + " 가 오른 날 · 내린 날 배수", "btrh").id = "chartBtrSidesH"; const t3 = tbl("관심종목마다 " + REF + " 가 오른 날 배수와 내린 날 배수, 그 차이", [["종목", "오른 · 내린 날"], ["오른 날", "몇 배 · 뽑은 범위"], ["내린 날", "몇 배 · 뽑은 범위"], ["차이", "오른−내린 · 범위"]]);
      t3.parentNode.id = "chartBtrSides";
      sides.forEach(([s, V]) => { const tr = add(t3, "tr"), th = add(tr, "th", s); th.scope = "row"; if (s === sym) tr.dataset.on = "1"; tr.dataset.btrside = !V ? "none" : V.few ? "few" : V.zero == null ? "noboot" : V.zero ? "zero" : "out";
        if (!V) { add(th, "small", "–"); add(tr, "td", "기록 부족", "soft").colSpan = 3; return; }
        add(th, "small", V.un + "일 · " + V.dn + "일"); if (V.few) { add(tr, "td", "표본 부족(한쪽이 " + BTR_SIDE_MIN + "일 미만)", "soft").colSpan = 3; return; }
        const cu = add(tr, "td", f2(V.u), "num"), cd = add(tr, "td", f2(V.d), "num"), cx = add(tr, "td", sg(V.x), "num");
        if (V.lo != null) { add(cu, "small", f2(V.uLo) + " ~ " + f2(V.uHi)); add(cd, "small", f2(V.dLo) + " ~ " + f2(V.dHi)); add(cx, "small", sg(V.lo) + " ~ " + sg(V.hi)); } });
      const SC = btrSideCount(sides.map(x => x[1]));
      add(box, "p", "배수 = 그날들의 평균 하루 등락을 " + REF + " 의 평균 하루 등락으로 나눈 값, 차이 = 오른 날 배수 − 내린 날 배수. 작은 글씨는 5거래일씩 묶어 다시 뽑은 범위이며, 차이의 범위에 0 이 들어 있으면 그 종목은 어느 쪽 배수가 더 컸다고 말하기 어렵습니다"
        + (SC.all ? "(범위를 센 " + SC.all + "종목 가운데 0 을 벗어난 종목 " + SC.out + "개" + (SC.few ? " · 표본 부족 " + SC.few + "개" : "") + ")." : ".")
        + " 목록 순서 그대로이며 순위가 아닙니다. 이 기간에 한한 이야기이며, 앞으로 오를 때 · 내릴 때 얼마나 움직일지를 말해 주지 않습니다.", "cddq").id = "chartBtrSidesNote";
    }
    add(box, "small", "그날의 값 = 그날까지 최근 " + win + "거래일 하루 등락(종가 ÷ 전날 종가 − 1)으로 잰 베타(함께 움직인 크기 ÷ " + REF + " 의 흔들림)와 상관계수(+1 늘 같은 방향 · 0 관계 없음 · −1 반대 방향). 비교 탭 \"시장·섹터와 견주기\"와 같은 셈법을 날마다 다시 잰 값이며, 그날 뒤의 가격은 쓰지 않았습니다. "
      + "베타의 어림 범위는 값 ± 1.96 × 표준오차(하루 등락이 서로 독립이라고 놓은 어림)이고, 상관계수의 \"0 과 구분하기 어려운 크기\"는 2 ÷ √" + win + " ≈ " + T.noise.toFixed(2) + " 입니다 — 엄밀한 검정이 아니라 읽을 때의 눈금입니다. "
      + "묶어 다시 뽑은 범위(블록 부트스트랩)는 그 " + win + "개 하루 등락을 " + BTR_BLOCK + "거래일씩 이어진 묶음으로, 두 종목의 같은 날을 함께 " + BTR_BOOT.toLocaleString("en-US") + "번 다시 뽑아 잰 값의 아래 2.5% ~ 위 2.5% 입니다(오른 날 · 내린 날 배수의 범위는 표에 쓴 하루 등락 전체를 같은 방식으로 다시 뽑아 잰 값) — 며칠씩 이어지는 흔들림을 어림 범위보다 덜 놓치지만, 이것도 \"이 " + win + "일\"에 대한 범위일 뿐 앞날의 범위가 아닙니다. "
      + "이웃한 날의 값은 같은 날들을 대부분 함께 쓰므로 선이 천천히 움직이고, \"낮았던 날 수\"는 서로 독립인 표본이 아닙니다(확률로 읽지 않습니다). 두 종목이 함께 가진 날짜만 세며 종가만 보아 장중 움직임은 빠집니다. "
      + "가격: 저장된 확정 일봉 " + btrRows(b.rows)[0].d + " ~ " + T.to + "(분할 조정, 배당 미반영). 지난 기록을 다시 잰 것일 뿐 앞으로도 그만큼 함께 움직인다는 뜻이 아니며, 매수·매도 추천이 아닙니다.");
  }
  window.paintChartBtr = paint;
  if (typeof window.paintChartMon === "function") { const prev = window.paintChartMon; window.paintChartMon = function () { try { prev(); } finally { try { paint(); } catch (e) { /* 이 칸이 실패해도 차트는 그대로 */ } } }; }
})();
