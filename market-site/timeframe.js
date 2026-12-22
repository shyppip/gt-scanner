// 주봉 만들기와 "보이는 구간"(확대·이동) 계산 — 계산만 하는 함수들이라 화면 없이 따로 테스트할 수 있다.
// rows 는 오래된 날이 앞인 [{d,o,h,l,c,v}] 배열.

// 그 날짜가 속한 주의 월요일 날짜 (YYYY-MM-DD)
function weekStart(date) {
  const t = new Date(date + "T00:00:00Z");
  t.setUTCDate(t.getUTCDate() - (t.getUTCDay() + 6) % 7);
  return t.toISOString().slice(0, 10);
}

// 일봉 → 주봉. 한 주(월~금)의 첫 시가, 가장 높은 고가, 가장 낮은 저가, 마지막 종가, 거래량 합.
// d = 그 주의 마지막 거래일, d0 = 첫 거래일, days = 그 주에 들어 있는 거래일 수 (휴장이 끼었거나 아직 안 끝난 주는 5보다 작다)
function weeklyOf(rows) {
  const out = [];
  let key = null;
  rows.forEach(r => {
    const k = weekStart(r.d), w = out[out.length - 1];
    if (k !== key) { key = k; out.push({ d: r.d, d0: r.d, o: r.o, h: r.h, l: r.l, c: r.c, v: r.v, days: 1 }); return; }
    w.d = r.d; w.h = Math.max(w.h, r.h); w.l = Math.min(w.l, r.l); w.c = r.c; w.v += r.v; w.days += 1;
  });
  return out;
}

// 화면에 한 번에 보일 수 있는 가장 적은 봉 수
const MIN_BARS = 8;
const clampNum = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// 보이는 구간: total 개 중 n 개(0 이면 전부)를, 맨 끝(최신)에서 off 개만큼 과거로 옮긴 위치에서 본다.
// 돌려주는 값: start(포함) ~ end(제외), size = 보이는 봉 수, off = 실제로 적용된 이동량
function windowOf(total, n, off) {
  const size = n > 0 ? Math.min(n, total) : total;
  const shift = clampNum(Math.round(off) || 0, 0, total - size);
  return { start: total - shift - size, end: total - shift, size, off: shift };
}

// 확대(dir = 1)·축소(dir = -1) 한 번에 바뀌는 봉 수: 30% 씩
function zoomSize(total, size, dir) {
  const least = Math.min(MIN_BARS, total);
  const next = dir > 0 ? Math.floor(size * 0.7) : Math.ceil(size / 0.7);
  return clampNum(next === size ? size - dir : next, least, total);
}

// ◀ ▶ 한 번에 옮기는 봉 수: 보이는 구간의 4분의 1 (적어도 1개)
const panSize = size => Math.max(1, Math.round(size / 4));

if (typeof module !== "undefined") module.exports = { weekStart, weeklyOf, windowOf, zoomSize, panSize, MIN_BARS };
