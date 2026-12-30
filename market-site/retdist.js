// retdist.js — 차트 탭 "등락 분포 — 어디까지가 흔했나" 칸 (2026-12-23 개발 작업).
// 저장된 확정 일봉 종가로 하루(또는 5·20거래일) 등락률을 모아, 그 값들이 어디에 얼마나 몰려 있었는지 센다.
// 보이는 것: 가운데 절반·열에 아홉이 든 범위(분위수), 마지막 등락이 그 가운데 어디쯤인지, 오름·내림 방향을 나눈 구간별 날 수 막대,
//           분위수 표(아래 1% ~ 위 1%), 가장 크게 오른·내린 날, 평균에서 표준편차의 2배·3배 넘게 벗어난 날 수와 종 모양(정규분포)이라면 나왔을 날 수.
// movesize.js("오늘 움직임, 평소와 견주면")는 크기(절댓값)만 센다 — 이 칸은 오름·내림을 나눠 분포 전체를 본다.
// 지난 기록을 세기만 한다 — 다음 날 방향·확률·예측·점수·매수·매도 판단을 만들지 않는다. 커넥터는 부르지 않는다. 글자는 textContent 로만 넣는다.
// 2026-12-30 06:10: 끝 5% 평균(기대 손실 · ES) 한 줄(rtdTail · #chartRtdTail) — 아래 5% · 위 5% 분위수 너머 값들의 평균.
// 2026-12-30 13:31: 끝 5% 평균에 묶어 다시 뽑은 범위(블록 부트스트랩, rtdTailBoot · rtdTailBootOf · #chartRtdTailBoot) — 지난 한 시기 안에서 그 평균이 얼마나 흔들릴 수 있었는지.
// 2026-12-30: 치우침(왜도)·꼬리 두께(초과 첨도) 한 줄(rtdShape) — 하루 등락일 때만 표준오차 2배 기준으로 판단 말을 붙임.
// ytdview.js 다음에 불러온다. rtdRets·rtdWindow·rtdQuant·rtdStep·rtdBins·rtdStats·rtdPlace·rtdTail 는 node 로 테스트할 수 있다.
const RTD_SPANS = [["1년", 252], ["전체", 0]], RTD_HS = [[1, "하루"], [5, "5거래일"], [20, "20거래일"]], RTD_MIN = 60;   // 표시용 관습값(60개 미만이면 세지 않음)
const RTD_STEPS = [0.25, 0.5, 0.75, 1, 1.5, 2, 2.5, 3, 4, 5, 7.5, 10, 15, 20, 25, 50], RTD_HALF = 6, RTD_CORE = 4;   // 막대 한 칸의 폭 후보(%p). 0 을 가운데 두고 양쪽 6칸 + 그 밖 1칸씩 = 14칸, 아래 5% ~ 위 5% 범위가 양쪽 4칸 안에 들게 폭을 고른다
const RTD_QS = [1, 5, 25, 50, 75, 95, 99], RTD_N2 = 0.0455003, RTD_N3 = 0.0026998;   // 정규분포에서 평균 ± 표준편차 2배·3배 밖에 놓일 비율
// 확정 일봉 → h 거래일 등락률 [{d(끝 날), from(시작 날), r(%)}] (오래된 날이 앞). 확정 전 봉(live)과 이상한 값은 뺀다. h > 1 이면 하루씩 옮겨 가며 세므로 서로 겹친다
function rtdRets(rows, h) {
  const H = h > 0 ? Math.floor(h) : 1, R = (Array.isArray(rows) ? rows : []).filter(x => x && !x.live && typeof x.d === "string" && isFinite(x.c) && x.c > 0), out = [];
  for (let i = H; i < R.length; i++) out.push({ d: R[i].d, from: R[i - H].d, r: (R[i].c / R[i - H].c - 1) * 100 });
  return out;
}
// 최근 n 개(0 = 전부)
function rtdWindow(rets, n) { const R = Array.isArray(rets) ? rets : []; return n ? R.slice(-n) : R.slice(); }
// 분위수(0~100). 작은 순으로 줄 세운 값 사이를 곧게 이어 읽는다(흔히 쓰는 선형 보간, numpy 기본과 같음)
function rtdQuant(sorted, p) {
  const n = sorted.length; if (!n) return null;
  const x = (n - 1) * Math.min(100, Math.max(0, p)) / 100, i = Math.floor(x), f = x - i;
  return i + 1 < n ? sorted[i] + (sorted[i + 1] - sorted[i]) * f : sorted[n - 1];
}
// 막대 한 칸의 폭: 아래 5% ~ 위 5% 범위를 양쪽 4칸으로 덮는 가장 작은 후보(그 밖 2칸씩은 양 끝 몫)
function rtdStep(lo, hi) {
  const need = Math.max(Math.abs(lo), Math.abs(hi)) / RTD_CORE;
  return RTD_STEPS.find(s => s >= need - 1e-9) || RTD_STEPS[RTD_STEPS.length - 1];
}
// 구간별 개수. 칸 = [lo, hi) — 아래 값은 들고 위 값은 안 든다(0.00% 는 "0 ~ +한 칸"에 든다). 맨 끝 두 칸은 그 밖 전부(lo·hi 가 null)
function rtdBins(vals, step) {
  const K = RTD_HALF, bins = [];
  for (let k = -K - 1; k <= K; k++) bins.push({ lo: k < -K ? null : k * step, hi: k >= K ? null : (k + 1) * step, n: 0 });
  vals.forEach(v => { if (!isFinite(v)) return; const k = Math.floor(v / step + 1e-9); bins[Math.min(2 * K + 1, Math.max(0, k + K + 1))].n++; });
  return bins;
}
// rets = [{d, from, r}] → 요약. 표준편차는 표본 표준편차(n − 1 로 나눔)
function rtdStats(rets) {
  const L = (Array.isArray(rets) ? rets : []).filter(x => x && isFinite(x.r)), n = L.length; if (!n) return null;
  const v = L.map(x => x.r), s = v.slice().sort((a, b) => a - b), mean = v.reduce((a, b) => a + b, 0) / n;
  const sd = n > 1 ? Math.sqrt(v.reduce((a, b) => a + (b - mean) * (b - mean), 0) / (n - 1)) : 0;
  const up = L.filter(x => x.r > 0), dn = L.filter(x => x.r < 0), avg = a => (a.length ? a.reduce((t, x) => t + x.r, 0) / a.length : null);
  const q = {}; RTD_QS.forEach(p => { q[p] = rtdQuant(s, p); });
  const out2 = sd > 0 ? L.filter(x => Math.abs(x.r - mean) > 2 * sd) : [], out3 = sd > 0 ? L.filter(x => Math.abs(x.r - mean) > 3 * sd) : [];
  const step = rtdStep(q[5], q[95]);
  return { n, mean, sd, q, step, bins: rtdBins(v, step), min: L.reduce((a, x) => (x.r < a.r ? x : a)), max: L.reduce((a, x) => (x.r > a.r ? x : a)),
    nUp: up.length, nDown: dn.length, nFlat: n - up.length - dn.length, avgUp: avg(up), avgDown: avg(dn),
    t2: out2.length, t2dn: out2.filter(x => x.r < mean).length, t3: out3.length, t3dn: out3.filter(x => x.r < mean).length, e2: n * RTD_N2, e3: n * RTD_N3 };
}
// 치우침(왜도)·꼬리 두께(초과 첨도) (2026-12-30 03:53 개발 작업). 표본 보정 공식(G1·G2)과, 서로 독립인 정규분포 표본이라 가정한 표준오차(SES·SEK).
// 큰 값 하나가 숫자를 크게 흔드므로, 평균에서 가장 먼 값 1개를 뺀 값(g1x·g2x)도 함께 낸다. 값 배열(%)만 받는다. n < 8 이면 null
function rtdShape(vals) {
  const v = (Array.isArray(vals) ? vals : []).filter(x => typeof x === "number" && isFinite(x)), n = v.length; if (n < 8) return null;
  const mom = a => { const m = a.length, mu = a.reduce((t, x) => t + x, 0) / m; let m2 = 0, m3 = 0, m4 = 0; a.forEach(x => { const d = x - mu; m2 += d * d; m3 += d * d * d; m4 += d * d * d * d; }); m2 /= m; m3 /= m; m4 /= m;
    if (!(m2 > 0)) return null; const g1 = m3 / Math.pow(m2, 1.5), g2 = m4 / (m2 * m2) - 3;
    return { mu, G1: Math.sqrt(m * (m - 1)) / (m - 2) * g1, G2: (m - 1) / ((m - 2) * (m - 3)) * ((m + 1) * g2 + 6) }; };
  const A = mom(v); if (!A) return null;
  let far = 0; v.forEach((x, i) => { if (Math.abs(x - A.mu) > Math.abs(v[far] - A.mu)) far = i; });
  const B = mom(v.filter((x, i) => i !== far));
  const ses = Math.sqrt(6 * n * (n - 1) / ((n - 2) * (n + 1) * (n + 3))), sek = 2 * ses * Math.sqrt((n * n - 1) / ((n - 3) * (n + 5)));
  return { n, skew: A.G1, kurt: A.G2, ses, sek, far: v[far], skewX: B ? B.G1 : null, kurtX: B ? B.G2 : null };
}
// 끝 5% 평균(2026-12-30 06:10 개발 작업, 기대 손실 · ES 라 부르는 값). 값 배열(%) → 아래 끝: 아래 p% 분위수 이하인 값들의 평균, 위 끝: 위 p% 분위수 이상인 값들의 평균.
// 분위수는 rtdQuant(선형 보간)와 같은 값을 쓰고, 경계와 같은 값은 끝에 넣는다. 끝에 든 값이 RTD_TAIL_MIN 개 미만이면 그쪽 평균은 null(표본 부족)
const RTD_TAIL_P = 5, RTD_TAIL_MIN = 10;
function rtdTail(vals, p = RTD_TAIL_P, min = RTD_TAIL_MIN) {
  const v = (Array.isArray(vals) ? vals : []).filter(x => typeof x === "number" && isFinite(x)), n = v.length; if (!n) return null;
  const s = v.slice().sort((a, b) => a - b), qlo = rtdQuant(s, p), qhi = rtdQuant(s, 100 - p);
  const lo = s.filter(x => x <= qlo), hi = s.filter(x => x >= qhi), avg = a => a.reduce((t, x) => t + x, 0) / a.length;
  return { n, p, qlo, qhi, nLo: lo.length, nHi: hi.length, esLo: lo.length >= min ? avg(lo) : null, esHi: hi.length >= min ? avg(hi) : null, worst: s[0], best: s[n - 1] };
}
// 끝 5% 평균의 묶어 다시 뽑은 범위(2026-12-30 13:31 개발 작업, 규칙 7-6 블록 부트스트랩).
// 등락 값들을 이어진 RTD_BOOT_BLOCK(20)개씩 묶음으로 다시 뽑아(이동 블록, 복원 추출) 같은 길이의 가짜 기록을 RTD_BOOT(1,000)벌 만들고, 벌마다 rtdTail 과 같은 셈으로 끝 5% 평균을 다시 잰다.
// 그 값들의 아래 2.5% ~ 위 2.5% 를 범위로 삼는다(rtdQuant 와 같은 선형 보간). 5·20거래일 등락은 서로 겹치므로 묶음을 max(20, 2 × h)로 늘린다(겹친 덩어리를 자르지 않게).
// 끝에 든 값이 RTD_TAIL_MIN 개 미만인 벌은 셀 수 없음 — 셀 수 있던 벌이 RTD_BOOT_OK(90%) 미만이면 그쪽 범위는 null. 묶음이 RTD_BOOT_BLOCKS(5)개에 못 미치는 짧은 기록이면 null.
// 씨앗은 첫 날 · 끝 날 · 개수 · h 글자로 정해(rtdSeed = FNV-1a, rtdRand = mulberry32 — riskret.js rkrSeed · rkrRand 와 같은 셈) 같은 기록이면 늘 같은 값이 나온다.
const RTD_BOOT_BLOCK = 20, RTD_BOOT = 1000, RTD_BOOT_BLOCKS = 5, RTD_BOOT_OK = 0.9;
function rtdSeed(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function rtdRand(seed) { let a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
// vals = 등락 값(%, 오래된 것이 앞), block = 묶음 길이, B = 벌 수, seed = 32비트 씨앗 → {block, B, usedLo, usedHi, loA, loB(아래 끝 평균의 범위), hiA, hiB(위 끝 평균의 범위)} | null
function rtdTailBoot(vals, block, B, seed, p = RTD_TAIL_P, min = RTD_TAIL_MIN) {
  const v = (Array.isArray(vals) ? vals : []).filter(x => typeof x === "number" && isFinite(x)), n = v.length, L = Math.max(1, Math.floor(block || RTD_BOOT_BLOCK)), times = B || RTD_BOOT;
  if (n < RTD_BOOT_BLOCKS * L) return null;
  const rnd = rtdRand(seed >>> 0), starts = n - L + 1, x = new Array(n), lo = [], hi = [];
  for (let k = 0; k < times; k++) {
    let m = 0; while (m < n) { const s0 = Math.floor(rnd() * starts); for (let j = 0; j < L && m < n; j++) x[m++] = v[s0 + j]; }
    const T = rtdTail(x, p, min); if (T && T.esLo != null) lo.push(T.esLo); if (T && T.esHi != null) hi.push(T.esHi);
  }
  const num = (a, b) => a - b; lo.sort(num); hi.sort(num); const ok = times * RTD_BOOT_OK;
  return { block: L, B: times, usedLo: lo.length, usedHi: hi.length, loA: lo.length >= ok ? rtdQuant(lo, 2.5) : null, loB: lo.length >= ok ? rtdQuant(lo, 97.5) : null,
    hiA: hi.length >= ok ? rtdQuant(hi, 2.5) : null, hiB: hi.length >= ok ? rtdQuant(hi, 97.5) : null };
}
// rets = rtdWindow 결과 [{d, from, r}], h = 등락 길이 → rtdTailBoot(같은 물음은 한 번만 센다 — 그릴 때마다 다시 뽑지 않음)
const rtdTailBootMemo = new Map();
function rtdTailBootOf(rets, h) {
  const R = (Array.isArray(rets) ? rets : []).filter(x => x && isFinite(x.r)), n = R.length; if (!n) return null;
  const H = h > 0 ? Math.floor(h) : 1, range = R[0].d + "|" + R[n - 1].d + "|" + n + "|h" + H, key = range + "|" + R[n - 1].r;
  if (rtdTailBootMemo.has(key)) return rtdTailBootMemo.get(key);
  const out = rtdTailBoot(R.map(x => x.r), Math.max(RTD_BOOT_BLOCK, 2 * H), RTD_BOOT, rtdSeed(range));
  if (rtdTailBootMemo.size > 100) rtdTailBootMemo.clear(); rtdTailBootMemo.set(key, out); return out;
}
// 값 v 가 다른 값들(자기 자신 1개는 뺌) 가운데 어디인지: 더 낮았던 개수·더 높았던 개수·같은 개수, 아래에서 몇 %(같은 값은 절반씩)
function rtdPlace(rets, v) {
  const L = (Array.isArray(rets) ? rets : []).filter(x => x && isFinite(x.r)); let below = 0, above = 0, same = -1;
  L.forEach(x => { if (x.r < v) below++; else if (x.r > v) above++; else same++; });
  if (same < 0) same = 0; const m = below + above + same;
  return { below, above, same, others: m, pct: m ? (below + same / 2) / m * 100 : null };
}
if (typeof module !== "undefined") module.exports = { rtdRets, rtdWindow, rtdQuant, rtdStep, rtdBins, rtdStats, rtdPlace, rtdShape, rtdTail, rtdTailBoot, rtdTailBootOf, rtdSeed, rtdRand, RTD_BOOT_BLOCK, RTD_BOOT, RTD_BOOT_BLOCKS, RTD_BOOT_OK, RTD_TAIL_P, RTD_TAIL_MIN, RTD_MIN, RTD_HALF, RTD_STEPS };

if (typeof document !== "undefined" && typeof window !== "undefined") (function () {
  let span = 252, hz = 1;
  try { const v = localStorage.getItem("chart-rtd-n"); if (v != null && RTD_SPANS.some(x => String(x[1]) === v)) span = +v;
    const w = localStorage.getItem("chart-rtd-h"); if (w != null && RTD_HS.some(x => String(x[0]) === w)) hz = +w; } catch (e) { /* 기본 1년·하루 */ }
  const pct = (v, d) => (Math.abs(v) < 0.5 * Math.pow(10, -(d == null ? 1 : d)) ? "" : v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(d == null ? 1 : d) + "%", ymd = d => d.slice(2).replace(/-/g, "/");
  const num = v => String(+Math.abs(v).toFixed(2)), edge = v => (v < 0 ? "\u2212" : v > 0 ? "+" : "") + num(v) + "%";
  const add = (to, tag, text, c) => { const x = document.createElement(tag); if (c) x.className = c; if (text != null) x.textContent = text; to.appendChild(x); return x; };
  function make() {
    const st = document.createElement("style");
    st.textContent = "#chartRtd{align-items:stretch}#chartRtd .seg{align-self:flex-start;background:var(--bg);flex-wrap:wrap}#chartRtd .seg button{min-height:40px}#chartRtd .rtdsegs{display:flex;flex-wrap:wrap;gap:6px 8px}#chartRtd .rtdbig{font-size:15px;color:var(--ink);font-weight:500}#chartRtd #chartRtdGo{align-self:flex-start}"
      + "#chartRtd .rtdb{display:flex;flex-direction:column;gap:4px;margin:4px 0}#chartRtd .rtdr{display:grid;grid-template-columns:104px minmax(0,1fr) 34px;gap:8px;align-items:center;font-size:12.5px;color:var(--soft)}"
      + "#chartRtd .rtdr .num{text-align:right;white-space:nowrap}#chartRtd .rtdt{height:12px;border-radius:4px;background:var(--bg);overflow:hidden}#chartRtd .rtdt i{display:block;height:100%;border-radius:4px}"
      + "#chartRtd .rtdt i.up{background:var(--up)}#chartRtd .rtdt i.down{background:var(--down)}#chartRtd .rtdr.me{color:var(--ink);font-weight:600}#chartRtd .rtdr.me .rtdt{outline:2px solid var(--ma20);outline-offset:1px}"
      + "#chartRtd .rtdz{border-top:1px dashed var(--line);margin:2px 0}#chartRtd .rtdq{display:grid;grid-template-columns:repeat(auto-fit,minmax(74px,1fr));gap:6px;margin:4px 0}"
      + "#chartRtd .rtdq div{background:var(--bg);border-radius:8px;padding:6px 8px;display:flex;flex-direction:column;gap:2px;min-width:0}#chartRtd .rtdq span{font-size:11.5px;color:var(--muted)}#chartRtd .rtdq b{font-size:13px;font-weight:600}";
    document.head.appendChild(st);
    const box = document.createElement("section"); box.id = "chartRtd"; box.className = "cdd"; box.setAttribute("aria-label", "등락 분포");
    box.addEventListener("click", e => { const b = e.target.closest("button[data-rtn],button[data-rth]"); if (!b) return;
      if (b.dataset.rtn != null) { span = +b.dataset.rtn; try { localStorage.setItem("chart-rtd-n", String(span)); } catch (x) {} }
      else { hz = +b.dataset.rth; try { localStorage.setItem("chart-rtd-h", String(hz)); } catch (x) {} }
      const q = b.dataset.rtn != null ? '[data-rtn="' + span + '"]' : '[data-rth="' + hz + '"]';
      paint(); const f = box.querySelector(q); if (f) f.focus({ preventScroll: true }); });
    return box;
  }
  function paint() {
    if (typeof books === "undefined" || typeof state === "undefined") return;
    const after = ["chartYtd", "chartMcx", "chartBdz", "chartRsz", "chartWky", "chartDrg", "chartVrl", "chartRsl", "chartBst", "chartDfp", "chartEcm", "chartRch", "chartDsp", "chartLev", "chartHold", "chartHil", "chartDd"].map(i => document.getElementById(i)).find(Boolean); if (!after || !after.parentNode) return;
    const box = document.getElementById("chartRtd") || make(); if (after.nextElementSibling !== box) after.after(box);
    const sym = state.sym, b = sym ? books[sym] : null; if (!b || !b.rows) { box.hidden = true; return; }
    box.hidden = false; box.textContent = ""; add(box, "b", "등락 분포 — 어디까지가 흔했나 · " + sym);
    const hname = (RTD_HS.find(x => x[0] === hz) || RTD_HS[0])[1], all = rtdRets(b.rows, hz), W = rtdWindow(all, span);
    const segs = add(box, "div", null, "rtdsegs");
    const s1 = add(segs, "div", null, "seg"); s1.setAttribute("role", "group"); s1.setAttribute("aria-label", "센 기간");
    RTD_SPANS.forEach(([t, n]) => { const x = add(s1, "button", t); x.type = "button"; x.dataset.rtn = String(n); x.setAttribute("aria-pressed", String(n === span)); });
    const s2 = add(segs, "div", null, "seg"); s2.setAttribute("role", "group"); s2.setAttribute("aria-label", "등락을 재는 길이");
    RTD_HS.forEach(([h, t]) => { const x = add(s2, "button", t); x.type = "button"; x.dataset.rth = String(h); x.setAttribute("aria-pressed", String(h === hz)); });
    if (W.length < RTD_MIN) { add(box, "p", "표본 부족: " + hname + " 등락을 " + W.length + "개밖에 셀 수 없습니다(" + RTD_MIN + "개 이상이어야 셉니다).", "cddw"); return; }
    const S = rtdStats(W), last = W[W.length - 1], P = rtdPlace(W, last.r), Q = S.q;
    add(box, "p", hname + " 등락의 절반은 " + pct(Q[25]) + " ~ " + pct(Q[75]) + ", 열에 아홉은 " + pct(Q[5]) + " ~ " + pct(Q[95]) + " 사이였습니다.", "rtdbig");
    const lp = add(box, "p", (hz > 1 ? "마지막 " + hname + "(" + ymd(last.from) + " → " + ymd(last.d) + " 종가) " : "마지막 거래일(" + ymd(last.d) + ") "));
    add(lp, "span", pct(last.r, 2), "num " + (last.r < 0 ? "down" : last.r > 0 ? "up" : ""));
    lp.appendChild(document.createTextNode(" — 다른 " + P.others + "개 가운데 이보다 낮았던 것 " + P.below + "개 · 높았던 것 " + P.above + "개" + (P.same ? " · 같은 것 " + P.same + "개" : "") + "(아래에서 " + P.pct.toFixed(0) + "% 자리)."));
    add(box, "p", "가장 크게 내린 " + (hz > 1 ? "구간 " : "날 ") + ymd(S.min.d) + " " + pct(S.min.r) + " · 가장 크게 오른 " + (hz > 1 ? "구간 " : "날 ") + ymd(S.max.d) + " " + pct(S.max.r) + (hz > 1 ? "(끝 날 기준)." : "."));
    add(box, "p", "오른 것 " + S.nUp + "개(평균 " + (S.avgUp == null ? "—" : pct(S.avgUp, 2)) + ") · 내린 것 " + S.nDown + "개(평균 " + (S.avgDown == null ? "—" : pct(S.avgDown, 2)) + ")" + (S.nFlat ? " · 보합 " + S.nFlat + "개" : "")
      + ". 전체 평균 " + pct(S.mean, 2) + ", 가운데 값 " + pct(Q[50], 2) + ".", "cddq");
    if (span && W.length < span) add(box, "p", "시세가 짧아 " + W.length + "개만 셌습니다.", "cddw");
    if (hz > 1) add(box, "p", hname + " 등락은 하루씩 옮겨 가며 센 것이라 서로 겹칩니다(겹치지 않게 세면 약 " + Math.floor(W.length / hz) + "개). 개수가 많아 보여도 서로 다른 정보는 그만큼뿐입니다.", "cddw");
    // 구간별 막대 — 위가 가장 크게 오른 쪽
    const wrap = add(box, "div", null, "rtdb"), top = Math.max(1, ...S.bins.map(x => x.n)), st = S.step;
    const meK = Math.min(2 * RTD_HALF + 1, Math.max(0, Math.floor(last.r / st + 1e-9) + RTD_HALF + 1));
    for (let k = S.bins.length - 1; k >= 0; k--) {
      const B = S.bins[k], isUp = B.lo != null && B.lo >= 0, r = add(wrap, "div", null, "rtdr" + (k === meK ? " me" : ""));
      add(r, "span", B.lo == null ? edge(B.hi) + " 미만" : B.hi == null ? edge(B.lo) + " 이상" : (B.lo === 0 ? "0%" : edge(B.lo)) + " ~ " + (B.hi === 0 ? "0%" : edge(B.hi)), "num");
      const t = add(r, "div", null, "rtdt"); t.setAttribute("aria-hidden", "true"); add(t, "i", null, isUp ? "up" : "down").style.width = (B.n / top * 100).toFixed(1) + "%";
      add(r, "span", String(B.n), "num");
      if (k === RTD_HALF + 1) { const z = add(wrap, "div", null, "rtdz"); z.setAttribute("aria-hidden", "true"); }
    }
    // 분위수 표
    const qb = add(box, "div", null, "rtdq"); qb.setAttribute("role", "group"); qb.setAttribute("aria-label", "분위수");
    [[1, "아래 1%"], [5, "아래 5%"], [25, "아래 25%"], [50, "가운데"], [75, "위 25%"], [95, "위 5%"], [99, "위 1%"]].forEach(([p, t]) => { const c = add(qb, "div"); add(c, "span", t); add(c, "b", pct(Q[p], 2), "num"); });
    // 2026-12-30 06:10 개발 작업: 끝 5% 평균(기대 손실) — "아래 5%" 는 경계일 뿐이라, 그 너머로 갔던 날들이 평균 얼마였는지 한 줄
    { const T = rtdTail(W.map(x => x.r)); if (T) { const u = hz > 1 ? "구간" : "날", tp = add(box, "p", null, "cddq"); tp.id = "chartRtdTail";
      const side = (es, q, k, word, bad) => es == null ? word + " 끝 " + T.p + "%(" + k + "개)는 표본 부족이라 평균을 적지 않음"
        : word + " 끝 " + T.p + "% " + u + " " + k + "개 평균 " + pct(es, 2) + "(경계 " + pct(q, 2) + "보다 " + Math.abs(es - q).toFixed(2) + "%p 더 " + bad + ")";
      tp.textContent = "끝 5% 평균(기대 손실): " + side(T.esLo, T.qlo, T.nLo, "가장 나빴던", "내림") + " · " + side(T.esHi, T.qhi, T.nHi, "가장 좋았던", "오름") + ".";
      // 2026-12-30 13:31 개발 작업: 그 평균의 묶어 다시 뽑은 범위(rtdTailBootOf) — 끝에 든 값이 십여 개뿐이라 한두 날에 크게 흔들리는지 보인다
      if (T.esLo != null || T.esHi != null) { const K = rtdTailBootOf(W, hz), bp = add(box, "p", null, "cddq"); bp.id = "chartRtdTailBoot";
        const rg = (a, b) => (a == null || b == null ? "범위 못 셈" : pct(a, 2) + " ~ " + pct(b, 2));
        bp.textContent = !K ? "묶어 다시 뽑은 범위: 기록이 짧아 세지 않음(" + Math.max(RTD_BOOT_BLOCK, 2 * hz) + "개 묶음이 " + RTD_BOOT_BLOCKS + "개 넘게 들어야 셈)."
          : "묶어 다시 뽑은 범위(가운데 95%): 나빴던 끝 평균 " + (T.esLo == null ? "—" : rg(K.loA, K.loB)) + " · 좋았던 끝 평균 " + (T.esHi == null ? "—" : rg(K.hiA, K.hiB)) + (hz > 1 ? " (묶음 " + K.block + "개)." : "."); } } }
    add(box, "p", "평균에서 표준편차(" + S.sd.toFixed(2) + "%p)의 2배 넘게 벗어난 것 " + S.t2 + "개(내림 쪽 " + S.t2dn + " · 오름 쪽 " + (S.t2 - S.t2dn) + ") — 종 모양(정규분포)이었다면 약 " + S.e2.toFixed(1) + "개. 3배 넘게는 " + S.t3 + "개(내림 쪽 " + S.t3dn + " · 오름 쪽 " + (S.t3 - S.t3dn) + ") — 정규분포라면 약 " + S.e3.toFixed(1) + "개."
      + (hz > 1 ? " 겹쳐 센 값이라 큰 움직임 하나가 여러 번 세어집니다." : ""), "cddq");
    // 2026-12-30 03:53 개발 작업: 치우침(왜도)·꼬리 두께(초과 첨도) 한 줄 — 위 "2배·3배" 개수를 한 숫자로 줄인 참고 값
    { const K = rtdShape(W.map(x => x.r)); if (K) {
      const f2 = v => (v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(2), ind = hz === 1;
      const sw = !ind ? "" : Math.abs(K.skew) < 2 * K.ses ? "한쪽으로 치우쳤다고 말하기 어려움" : K.skew < 0 ? "내림 쪽 꼬리가 더 긺" : "오름 쪽 꼬리가 더 긺";
      const kw = !ind ? "" : K.kurt > 2 * K.sek ? "종 모양보다 양 끝이 두꺼움(큰 움직임이 더 잦았음)" : K.kurt < -2 * K.sek ? "종 모양보다 양 끝이 얇음" : "종 모양과 다르다고 말하기 어려움";
      const flip = K.skewX != null && Math.sign(K.skewX) !== Math.sign(K.skew) && Math.abs(K.skew) >= 0.05;
      const kp = add(box, "p", "치우침(왜도) " + f2(K.skew) + " · 꼬리 두께(초과 첨도) " + f2(K.kurt) + (ind ? " — " + sw + ", " + kw + "." : "."), "cddq"); kp.id = "chartRtdShape";
      add(box, "p", "평균에서 가장 먼 " + (hz > 1 ? "구간" : "날") + " 1개(" + pct(K.far, 2) + ")를 빼면 치우침 " + (K.skewX == null ? "—" : f2(K.skewX)) + " · 꼬리 두께 " + (K.kurtX == null ? "—" : f2(K.kurtX)) + (flip ? " — 그 하나 때문에 치우침 방향이 바뀝니다." : ".")
        + (ind ? " 판단 기준: 값이 표준오차(치우침 " + K.ses.toFixed(2) + " · 꼬리 " + K.sek.toFixed(2) + ")의 2배를 넘을 때만 \"치우침 · 두꺼움\"으로 적음(날마다 서로 독립이라는 가정)." : " " + hname + " 등락은 서로 겹쳐 세어 표준오차를 믿기 어려우므로 \"치우쳤다 · 두껍다\"는 판단을 적지 않습니다."), flip || !ind ? "cddw" : "cddq");
    } }
    if (typeof cmp !== "undefined" && typeof order !== "undefined" && Array.isArray(order) && order.length > 1) { const go = add(box, "button", "비교 탭에서 관심종목 전체와 보기", "wbtn"); go.type = "button"; go.id = "chartRtdGo"; go.dataset.n = String(span); go.dataset.h = String(hz); }   // 누르면 distcmp.js 가 비교 탭 "분포" 표를 같은 기간·길이로 연다(2026-12-23)
    add(box, "small", (hz > 1 ? hname + " 등락 = " + hz + "거래일 전 종가 대비 그날 종가. " : "하루 등락 = 전일 종가 대비 그날 종가(정규장 종가끼리). ")
      + "\"아래 5%\" = 스무 번에 한 번꼴로 이 값보다 더 내렸다는 뜻(분위수, 값 사이는 곧게 이어 읽음). 막대 = 구간별 개수(한 칸 " + num(st) + "%p, 아래 값은 들고 위 값은 안 듦 — 0.00% 는 \"0% ~\" 칸), 점선 = 0%, 파란 테두리 = 마지막 값이 든 칸. "
      + "끝 5% 평균(기대 손실) = 아래 5% 값 이하였던 것들만 모은 평균 — \"스무 번에 한 번 나쁜 때가 오면 평균 이만큼\"이라는 지난 기록(위 끝은 거꾸로). " + "묶어 다시 뽑은 범위 = 이어진 " + RTD_BOOT_BLOCK + "개(5 · 20거래일은 그 2배와 견줘 큰 쪽)씩 묶음으로 같은 길이의 기록을 " + RTD_BOOT.toLocaleString("en-US") + "번 다시 만들어 끝 5% 평균을 다시 잰 값의 가운데 95%(블록 부트스트랩) — 같은 시기 안에서도 그만큼 달라질 수 있었다는 뜻이고, 끝에 든 값이 십여 개뿐이라 넓게 나오며, 겪지 않은 장세는 담지 못합니다. "
      + "표준편차의 2배·3배 비교는 실제 등락이 종 모양보다 양 끝이 두꺼운지 보는 참고 값입니다. 치우침 = 0 이면 좌우 대칭, 음수면 크게 내린 쪽 꼬리가 더 긺. 꼬리 두께 = 종 모양이면 0, 클수록 아주 큰 움직임이 더 잦음(둘 다 표본 보정값, 큰 값 하나에 크게 흔들림). "
      + "센 것 " + W.length + "개(" + W[0].d + " ~ " + last.d + "), 저장된 확정 일봉 종가(분할 조정, 배당 미반영) 기준이라 받아 둔 지금 가격은 넣지 않았습니다. "
      + "지난 기록을 센 것일 뿐 앞으로의 등락 범위나 확률이 아니며, 매수·매도 추천이 아닙니다.");
  }
  window.paintChartRtd = paint;
  // 2026-12-28 09:11 개발 작업: 비교 탭 표 종목 이름을 누를 때 표의 기간을 이 칸에도 맞춘다(cmpgo.js CGO_PRE → distcmp.js dscGoPre — 기간과 며칠 뒤(하루 · 5 · 20거래일) 둘 다). 같은 값이면 아무것도 안 함
  window.rtdSetPick = (n, h) => { const a = +n, b = +h; let ch = false;
    if (n != null && n !== "" && RTD_SPANS.some(x => x[1] === a) && a !== span) { span = a; ch = true; try { localStorage.setItem("chart-rtd-n", String(span)); } catch (e) { /* 기억만 못 함 */ } }
    if (h != null && h !== "" && RTD_HS.some(x => x[0] === b) && b !== hz) { hz = b; ch = true; try { localStorage.setItem("chart-rtd-h", String(hz)); } catch (e) { /* 기억만 못 함 */ } }
    if (ch) { try { paint(); } catch (e) { /* 다음에 그릴 때 맞춰짐 */ } } };
  // app.js 의 render() 가 부르는 paintChartMon(ytdview.js 까지 감싼 것) 뒤에 이어서 그린다
  if (typeof window.paintChartMon === "function") { const prev = window.paintChartMon; window.paintChartMon = function () { try { prev(); } finally { try { paint(); } catch (e) { /* 이 칸이 실패해도 차트는 그대로 */ } } }; }
})();
