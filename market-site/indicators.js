// 추가 기술적 지표 계산 (계산만 하는 함수들 — 화면을 건드리지 않아 따로 테스트할 수 있다).
// rows 는 오래된 날이 앞인 [{d,o,h,l,c,v}] 배열. 값을 계산할 수 없는 앞부분은 null.
// 계산값을 보여 주기만 하며 매수·매도 판단이 아니다.

// 단순 평균: 값 배열의 최근 n개 평균 (null 이 섞인 구간은 null)
function smaOf(values, n) {
  return values.map((_, i) => {
    if (i < n - 1) return null;
    let sum = 0;
    for (let k = i - n + 1; k <= i; k++) { if (values[k] == null) return null; sum += values[k]; }
    return sum / n;
  });
}

// 스토캐스틱 슬로우 14·3·3
//  빠른 %K = (종가 − 14일 최저가) ÷ (14일 최고가 − 14일 최저가) × 100
//  %K(화면의 흰 선) = 빠른 %K 의 3일 평균, %D(노란 선) = %K 의 3일 평균
function stochOf(rows, n = 14, smooth = 3, dn = 3) {
  const fast = rows.map((r, i) => {
    if (i < n - 1) return null;
    let hi = -Infinity, lo = Infinity;
    for (let k = i - n + 1; k <= i; k++) { hi = Math.max(hi, rows[k].h); lo = Math.min(lo, rows[k].l); }
    return hi === lo ? 50 : (r.c - lo) / (hi - lo) * 100;
  });
  const k = smaOf(fast, smooth), d = smaOf(k, dn);
  return { k, d };
}

// ATR 14 (Wilder 방식): 하루 변동폭(TR)의 14일 평균. TR = max(고가−저가, |고가−전일 종가|, |저가−전일 종가|)
function atrOf(rows, n = 14) {
  const out = rows.map(() => null);
  if (rows.length < n + 1) return out;
  const tr = i => Math.max(rows[i].h - rows[i].l, Math.abs(rows[i].h - rows[i - 1].c), Math.abs(rows[i].l - rows[i - 1].c));
  let a = 0;
  for (let i = 1; i <= n; i++) a += tr(i);
  a /= n; out[n] = a;
  for (let i = n + 1; i < rows.length; i++) { a = (a * (n - 1) + tr(i)) / n; out[i] = a; }
  return out;
}

// 직전 20거래일 평균 거래량 (그날은 빼고 바로 앞 20일). 그날 거래량이 이 값의 2배 이상이면 "거래량 급증일"로 표시한다.
function volAvgOf(rows, n = 20) {
  return rows.map((_, i) => {
    if (i < n) return null;
    let sum = 0;
    for (let k = i - n; k < i; k++) sum += rows[k].v;
    return sum / n;
  });
}
const volSpike = (rows, avg, i, times = 2) => avg[i] != null && rows[i].v >= avg[i] * times;

// 주어진 구간에서 가장 높은 고가와 가장 낮은 저가의 위치 (같은 값이면 더 최근 날)
function extremesOf(rows) {
  let hi = 0, lo = 0;
  rows.forEach((r, i) => { if (r.h >= rows[hi].h) hi = i; if (r.l <= rows[lo].l) lo = i; });
  return { hi, lo };
}

if (typeof module !== "undefined") module.exports = { smaOf, stochOf, atrOf, volAvgOf, volSpike, extremesOf };
