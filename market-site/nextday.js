// nextday.js — 차트 탭 "오른 날 · 내린 날 다음 날" 칸 (2026-12-29 19:13 개발 작업, 후보 1 "가능성 보기"류의 통계 검증 칸).
// 질문: 이 종목은 하루 등락이 다음 날에도 같은 쪽으로 "이어지는" 편이었나, 반대로 "되돌아가는" 편이었나, 아니면 둘 다 아니었나(구분 안 됨).
// 저장된 확정 일봉 종가(분할 조정, 배당 미반영)의 하루 등락(전일 종가 → 그날 종가)만 쓴다. 커넥터 · db 는 부르지 않는다. 글자는 textContent 로만 넣는다.
// 보이는 것
//   ① 오른 날 다음 날 · 내린 날 다음 날 · 모든 날(기준선): 다음 날 오른 비율(95% 윌슨 구간, 10번 이상일 때만)과 다음 날 평균 등락
//   ② 자기상관(1 ~ 5거래일 간격): ρ_j = Σ e_t·e_{t−j} ÷ Σ e_t² (e = 등락 − 기간 평균). 어림 범위는 하루하루 흔들림 크기가 달라도 되는 셈
//      (이분산 강건 표준오차 √(Σ e_t²·e_{t−j}²) ÷ Σ e_t² — Lo · MacKinlay 1988 의 δ(j) 와 같은 것). |ρ| < 1.96 × 표준오차면 "0 과 구분 안 됨".
//   ③ 분산비 VR(5) = (겹치는 5거래일 등락의 분산 ÷ 5) ÷ 하루 등락의 분산. 1 보다 크면 5일 단위로 더 크게(이어짐), 작으면 덜(되돌림).
//      검정값 z* = (VR − 1) ÷ √θ, θ = Σ_{j=1}^{4} [2(5 − j) ÷ 5]² · δ(j)(Lo · MacKinlay 1988 의 이분산 강건 판).
//   ④ 같은 날짜 범위의 QQQ(나스닥 100 추종 ETF) 1거래일 자기상관 — 견줄 기준.
// 지킬 것: 지난 기록을 센 것일 뿐 다음 날 방향 · 확률 · 예측 · 점수 · 순위 · 매수 · 매도 판단이 아니다. 5개 간격을 한꺼번에 보면 우연히 하나쯤 범위를 넘을 수 있음을 적는다.
//   기간(1년 · 전체), 간격 5, 1.96 은 관습값으로 고정(고정 규칙 7-9). 비율은 표본 10번 미만이면 "표본 부족"(7-5), 범위에 50% 가 들면 "정확하다 · 예측력" 같은 말 금지(7-10).
// 2026-12-29 19:50: 칸 아래 "비교 탭에서 관심종목 전체와 보기" 단추(#chartNxdGo, data-n = 기간) — nxdcmp.js 가 듣고 비교 탭 "다음 날 이어짐 · 되돌림" 표를 같은 기간으로 연다(nxdcmp.js 의 nxcCount 가 없으면 단추 없음).
// 2026-12-29 20:10: 표 아래 "시장 국면별로 나눠 보기"(접어 둠) — 조건이 된 날(오른 날 · 내린 날)의 SPY(없으면 QQQ, 고정 규칙 7-8) 종가가 그날까지의 200거래일 평균 위인지 아래인지로 나눠 ① 표를 다시 센다
// 2026-12-29 20:50: 그 칸 맨 아래 "200일선 위 날만 · 200일선 아래 날만" 단추(.nxdrgo, data-n = 기간 · data-g = hi|lo) — nxdcmp.js 가 듣고 비교 탭 표를 같은 기간 · 같은 국면으로 연다.
//   (nxdMkt · nxdCondReg, 앞을 보지 않음 — odds.js odRegime 과 같은 200일 방식). 200일이 쌓이기 전 날은 "빠짐"으로 센다. 국면 기준(200일)도 관습값 고정.
// 2026-12-29 21:10: 그 아래 "흔들림 국면별로 나눠 보기"(접어 둠) — 조건이 된 날 SPY(없으면 QQQ) 최근 20거래일 변동성이 그날까지 1년(252거래일) 중앙값보다 큰지(nxdVolMkt). 21:31: 그 칸에도 비교 탭 단추(.nxdrgo data-g = vhi|vlo).
// 2026-12-31 13:31: 국면 기준 SPY 를 books 에 없을 때 data/SPY.csv 에서 한 번 읽음(nxdSpyCsv · nxdSpyLoad · nxdMktPick · NXDS) — 그동안 SPY 가 books 에 없어 늘 QQQ 로 나뉘었음. 읽기 실패면 예전처럼 QQQ.
// movesize.js(mvReturns) · bigmove.js 다음에 불러온다. nxdWilson · nxdCut · nxdCond · nxdAcf · nxdVr · nxdSame · nxdWord 는 node 로 테스트할 수 있다.
const NXD_SPANS = [["1년", 252], ["전체", 0]], NXD_MIN = 60, NXD_LAGS = 5, NXD_Q = 5, NXD_WMIN = 10, NXD_Z = 1.96;
// 95% 윌슨 구간(k / n). n 이 NXD_WMIN 보다 작으면 null
function nxdWilson(k, n) {
  if (!(n >= NXD_WMIN) || !(k >= 0) || k > n) return null;
  const z = NXD_Z, p = k / n, d = 1 + z * z / n, c = (p + z * z / (2 * n)) / d, h = z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / d;
  return { lo: Math.max(0, c - h) * 100, hi: Math.min(1, c + h) * 100 };
}
// rets = [{d, r(%)}](오래된 날이 앞) → 최근 n 개(0 = 전부)와 잘렸는지
function nxdCut(rets, n) {
  const R = (Array.isArray(rets) ? rets : []).filter(x => x && typeof x.d === "string" && isFinite(x.r)), W = n ? R.slice(-n) : R.slice();
  return { rets: W, cut: W.length < R.length };
}
// 오른 날(r > 0) · 내린 날(r < 0) 다음 날을 센다. 보합인 날은 어느 쪽에도 넣지 않는다(다음 날 보합은 "오르지 않음"으로 셈)
// all = 기준선: 둘째 날부터의 모든 날(오른 날 · 내린 날 다음 날과 같은 날들 + 보합 다음 날)
function nxdCond(rets) {
  const R = Array.isArray(rets) ? rets : [], mk = () => ({ n: 0, up: 0, sum: 0 }), up = mk(), down = mk(), all = mk();
  for (let i = 1; i < R.length; i++) {
    const p = R[i - 1].r, x = R[i].r, put = o => { o.n++; if (x > 0) o.up++; o.sum += x; };
    put(all); if (p > 0) put(up); else if (p < 0) put(down);
  }
  const fin = o => ({ n: o.n, up: o.up, ratio: o.n ? o.up / o.n * 100 : null, mean: o.n ? o.sum / o.n : null, ci: nxdWilson(o.up, o.n) });
  return { up: fin(up), down: fin(down), all: fin(all) };
}
// 자기상관 1 ~ L 간격과 이분산 강건 표준오차. 분산이 0 이거나 등락이 L + 2 개보다 적으면 null
function nxdAcf(rets, L) {
  const x = (Array.isArray(rets) ? rets : []).map(o => o.r).filter(isFinite), T = x.length;
  if (T < L + 2) return null;
  const mu = x.reduce((s, v) => s + v, 0) / T, e = x.map(v => v - mu), ss = e.reduce((s, v) => s + v * v, 0);
  if (!(ss > 0)) return null;
  const out = [];
  for (let j = 1; j <= L; j++) {
    let num = 0, q = 0; for (let t = j; t < T; t++) { num += e[t] * e[t - j]; q += e[t] * e[t] * e[t - j] * e[t - j]; }
    const se = Math.sqrt(q) / ss, rho = num / ss;
    out.push({ lag: j, rho, se, z: se > 0 ? rho / se : null, delta: T * q / (ss * ss) });
  }
  return { T, mu, list: out };
}
// 분산비 VR(q) (겹치는 q 일 합) 과 이분산 강건 z*. acf = nxdAcf(rets, q − 1) 의 결과(δ(j) 를 다시 씀)
function nxdVr(rets, q, acf) {
  const x = (Array.isArray(rets) ? rets : []).map(o => o.r).filter(isFinite), T = x.length;
  if (!(q >= 2) || T < q * 4 || !acf || acf.list.length < q - 1) return null;
  const mu = x.reduce((s, v) => s + v, 0) / T, s1 = x.reduce((s, v) => s + (v - mu) * (v - mu), 0) / T;
  if (!(s1 > 0)) return null;
  let sq = 0, run = 0, m = 0;
  for (let t = 0; t < T; t++) { run += x[t]; if (t >= q) run -= x[t - q]; if (t >= q - 1) { sq += (run - q * mu) * (run - q * mu); m++; } }
  const vr = sq / (m * q) / s1;
  let th = 0; for (let j = 1; j < q; j++) th += Math.pow(2 * (q - j) / q, 2) * acf.list[j - 1].delta / T;
  return { q, vr, theta: th, z: th > 0 ? (vr - 1) / Math.sqrt(th) : null, m };
}
// 두 등락 목록에서 같은 날짜만(b 를 a 의 날짜 범위 · 날짜에 맞춤) — QQQ 기준선용
function nxdSame(a, b) {
  const set = Object.create(null); (Array.isArray(a) ? a : []).forEach(o => { set[o.d] = 1; });
  return (Array.isArray(b) ? b : []).filter(o => set[o.d]);
}
// 시장 국면: SPY(또는 QQQ) 일봉 rows([{d, c}], 오래된 날이 앞) → {날짜: true(종가 > 그날까지 200거래일 평균) | false}. 200일이 안 되는 앞쪽 날은 넣지 않는다. rows 가 200개 이하면 null
const NXD_MA = 200;
function nxdMkt(rows) {
  const R = (Array.isArray(rows) ? rows : []).filter(x => x && !x.live && typeof x.d === "string" && isFinite(x.c) && x.c > 0);
  if (R.length < NXD_MA) return null;
  const m = Object.create(null); let sum = 0;
  R.forEach((r, i) => { sum += r.c; if (i >= NXD_MA) sum -= R[i - NXD_MA].c; if (i >= NXD_MA - 1) m[r.d] = r.c > sum / NXD_MA; });
  return m;
}
// 흔들림 국면(2026-12-29 21:10, 고정 규칙 7-8 "최근 20일 변동성 상·하위"): rows([{d, c}], 오래된 날이 앞) → {날짜: true(그날까지 20거래일 실현변동성이
//   그날까지 252거래일(지난 1년) 동안의 20일 변동성 중앙값보다 큼) | false}. 그날까지의 값만 쓴다(앞을 보지 않음). 셀 수 있는 날이 없으면 null
const NXD_VD = 20, NXD_VY = 252;
function nxdVolMkt(rows) {
  const R = (Array.isArray(rows) ? rows : []).filter(x => x && !x.live && typeof x.d === "string" && isFinite(x.c) && x.c > 0);
  if (R.length < NXD_VD + NXD_VY) return null;
  const vol = [];   // vol[i] = R[i] 까지 20개 하루 등락(%)의 표본 표준편차(R[i−20] → R[i])
  for (let i = NXD_VD; i < R.length; i++) {
    let s = 0, s2 = 0; for (let k = i - NXD_VD + 1; k <= i; k++) { const r = (R[k].c / R[k - 1].c - 1) * 100; s += r; s2 += r * r; }
    vol[i] = Math.sqrt(Math.max(0, (s2 - s * s / NXD_VD) / (NXD_VD - 1)));
  }
  const m = Object.create(null);
  for (let i = NXD_VD + NXD_VY - 1; i < R.length; i++) {
    const w = vol.slice(i - NXD_VY + 1, i + 1).sort((a, b) => a - b), med = (w[(NXD_VY - 1) >> 1] + w[NXD_VY >> 1]) / 2;
    m[R[i].d] = vol[i] > med;
  }
  return m;
}
// 2026-12-31 13:31: 시장 국면 기준 SPY 를 저장 일봉 data/SPY.csv 에서 한 번만 읽는다. SPY 는 관심종목 목록(index.json)에 없어 books 에 없고,
//   그래서 그동안 국면 칸 · 비교 탭 표가 늘 QQQ 로 나뉘었다(odds.js odSpyLoad 와 같은 파일 · 같은 읽기 규칙, 그쪽은 함수 안이라 따로 둠).
//   "date,open,high,low,close,volume"(새 날이 위) → [{d, c}] 오래된 날이 앞. 날짜 · 종가가 이상한 줄은 건너뜀
function nxdSpyCsv(text) {
  const out = [];
  String(text == null ? "" : text).split(/\r?\n/).forEach((ln, i) => { const f = ln.split(","); if (!i || f.length < 5 || !/^\d{4}-\d{2}-\d{2}$/.test(f[0])) return; const c = +f[4]; if (isFinite(c) && c > 0) out.push({ d: f[0], c }); });
  return out.sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0));
}
const NXDS = { spy: null, st: "", wait: [] };   // st: "" 안 읽음 · "loading" · "ok" · "failed". wait = 다 읽으면 다시 그릴 함수(칸마다 한 번)
function nxdSpyLoad(again) {
  if (typeof again === "function" && NXDS.wait.indexOf(again) < 0) NXDS.wait.push(again);
  if (NXDS.st || typeof fetch !== "function") return; NXDS.st = "loading";
  fetch("data/SPY.csv", { cache: "no-store" }).then(r => { if (!r.ok) throw new Error(String(r.status)); return r.text(); }).then(tx => {
    const r = nxdSpyCsv(tx); NXDS.spy = r.length > NXD_MA ? r : null; NXDS.st = NXDS.spy ? "ok" : "failed";
    if (NXDS.spy) NXDS.wait.forEach(f => { try { f(); } catch (e) { /* 그 칸만 못 다시 그림 */ } });
  }).catch(() => { NXDS.st = "failed"; });
}
// 국면 기준 종목 고르기(고정 규칙 7-8): SPY(books 에 있으면 그것, 없으면 읽어 둔 data/SPY.csv) → 안 되면 QQQ. make(rows) 가 null 이 아닌 첫 종목.
//   → {sym, map} | null. make = nxdMkt(200일선) 또는 nxdVolMkt(흔들림)
function nxdMktPick(bk, make, spyRows) {
  const B = bk || {};
  for (const s of ["SPY", "QQQ"]) {
    const r = B[s] && B[s].rows ? B[s].rows : s === "SPY" ? spyRows : null, m = Array.isArray(r) ? make(r) : null;
    if (m) return { sym: s, map: m };
  }
  return null;
}
// 국면별 nxdCond: 짝(전날 → 다음 날)을 전날(조건이 된 날)의 국면으로 나눈다. mkt[전날] 이 없으면 na 로 센다
function nxdCondReg(rets, mkt) {
  const R = Array.isArray(rets) ? rets : [], mk = () => ({ up: { n: 0, up: 0, sum: 0 }, down: { n: 0, up: 0, sum: 0 }, all: { n: 0, up: 0, sum: 0 } }), G = { hi: mk(), lo: mk() };
  let na = 0;
  for (let i = 1; i < R.length; i++) {
    const p = R[i - 1].r, x = R[i].r, g = mkt ? mkt[R[i - 1].d] : undefined;
    if (g !== true && g !== false) { na++; continue; }
    const o = G[g ? "hi" : "lo"], put = q => { q.n++; if (x > 0) q.up++; q.sum += x; };
    put(o.all); if (p > 0) put(o.up); else if (p < 0) put(o.down);
  }
  const fin = o => ({ n: o.n, up: o.up, ratio: o.n ? o.up / o.n * 100 : null, mean: o.n ? o.sum / o.n : null, ci: nxdWilson(o.up, o.n) });
  const F = o => ({ up: fin(o.up), down: fin(o.down), all: fin(o.all) });
  return { hi: F(G.hi), lo: F(G.lo), na };
}
// 자기상관 한 칸 → "이어지는 쪽" | "되돌아가는 쪽" | "0 과 구분 안 됨"
function nxdWord(o) {
  if (!o || o.z == null) return "셀 수 없음";
  return Math.abs(o.z) < NXD_Z ? "0 과 구분 안 됨" : o.rho > 0 ? "이어지는 쪽" : "되돌아가는 쪽";
}
if (typeof module !== "undefined") module.exports = { nxdSpyCsv, nxdMktPick, NXDS, NXD_SPANS, NXD_LAGS, NXD_Q, NXD_Z, NXD_MA, NXD_VD, NXD_VY, nxdMkt, nxdVolMkt, nxdCondReg, nxdWilson, nxdCut, nxdCond, nxdAcf, nxdVr, nxdSame, nxdWord };

if (typeof document !== "undefined" && typeof window !== "undefined") (function () {
  const KEY = "chart-nxd-n";
  let regOpen = false, volOpen = false;   // "시장 국면별" · "흔들림 국면별" 접기 상태(다시 그려도 유지, 저장하지 않음)
  let span = 252; try { const v = localStorage.getItem(KEY); if (v != null && NXD_SPANS.some(x => String(x[1]) === v)) span = +v; } catch (e) { /* 기본 1년 */ }
  const add = (to, tag, text, c) => { const x = document.createElement(tag); if (c) x.className = c; if (text != null) x.textContent = text; to.appendChild(x); return x; };
  const pct = v => (Math.abs(v) < 0.005 ? "" : v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(2) + "%", tone = v => (Math.abs(v) < 0.005 ? "" : v < 0 ? "down" : "up");
  const sg2 = v => (v < 0 ? "\u2212" : v > 0 ? "+" : "") + Math.abs(v).toFixed(2), ymd = d => d.slice(2).replace(/-/g, "/");
  function make() {
    const st = document.createElement("style"), B = "#chartNxd";
    st.textContent = B + "{align-items:stretch}" + B + " .seg{align-self:flex-start;background:var(--bg)}" + B + " .seg button{min-height:40px}" + B + " .nxbig{font-size:15px;color:var(--ink);font-weight:500}"
      + B + " .nxt{display:grid;grid-template-columns:minmax(0,1.25fr) minmax(0,1fr) minmax(0,0.8fr);gap:4px 8px;font-size:12.5px;color:var(--soft);align-items:start}"
      + B + " .nxt .h{font-size:11.5px;color:var(--muted)}" + B + " .nxt .num{text-align:right;font-variant-numeric:tabular-nums}" + B + " .nxt small{display:block;font-size:10.5px;color:var(--muted);line-height:1.35}" + B + " .nxt .base{color:var(--ink);font-weight:600}"
      + B + " .nxa{display:flex;flex-direction:column;gap:5px;margin:2px 0}" + B + " .nxr{display:grid;grid-template-columns:46px minmax(0,1fr) 58px;gap:8px;align-items:center;font-size:12px;color:var(--soft)}"
      + B + " .nxr .num{text-align:right;font-variant-numeric:tabular-nums}" + B + " .nxbar{position:relative;height:14px;border-radius:4px;background:var(--bg);overflow:hidden}"
      + B + " .nxbar .band{position:absolute;top:0;bottom:0;background:var(--line)}" + B + " .nxbar .mid{position:absolute;top:0;bottom:0;left:50%;width:1px;background:var(--muted)}"
      + B + " .nxbar i{position:absolute;top:3px;bottom:3px;border-radius:2px}" + B + " .nxbar i.up{background:var(--up)}" + B + " .nxbar i.down{background:var(--down)}" + B + " .nxbar i.flat{background:var(--muted)}"
      + B + " .nxr.out .num{color:var(--ink);font-weight:600}"
      + B + " details.nxreg{border:1px solid var(--line);border-radius:10px;padding:6px 10px}" + B + " details.nxreg summary{cursor:pointer;font-size:13px;color:var(--ink);min-height:32px;display:flex;align-items:center}"
      + B + " .nxrgo{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:6px 0 4px}" + B + " .nxrgo .cddq{margin:0;flex-basis:100%}" + B + " .nxrgo .wbtn{white-space:normal}"
      + B + " .nxg{display:grid;grid-template-columns:minmax(0,1.05fr) repeat(3,minmax(0,1fr));gap:4px 6px;font-size:12px;color:var(--soft);align-items:start;margin-top:6px}"
      + B + " .nxg .h{font-size:11px;color:var(--muted);line-height:1.3}" + B + " .nxg .num{text-align:right;font-variant-numeric:tabular-nums}" + B + " .nxg small{display:block;font-size:10.5px;color:var(--muted);line-height:1.35}"
      + "@media (max-width:359.98px){" + B + " .nxg{gap:4px 4px;font-size:11px}" + B + " .nxt{gap:4px 5px;font-size:11.5px}" + B + " .nxr{grid-template-columns:40px minmax(0,1fr) 52px;gap:6px;font-size:11.5px}}";
    document.head.appendChild(st);
    const box = document.createElement("section"); box.id = "chartNxd"; box.className = "cdd"; box.setAttribute("aria-label", "오른 날 내린 날 다음 날");
    box.addEventListener("click", e => { const b = e.target.closest("button[data-nxdn]"); if (!b) return; span = +b.dataset.nxdn; try { localStorage.setItem(KEY, String(span)); } catch (x) { /* 기억만 못 함 */ }
      paint(); const f = box.querySelector('[data-nxdn="' + span + '"]'); if (f) f.focus({ preventScroll: true }); });
    return box;
  }
  function paint() {
    if (typeof books === "undefined" || typeof state === "undefined" || typeof mvReturns !== "function") return;
    const prevEl = ["chartBmv", "chartCdl", "chartAdx", "chartAvf", "chartDd"].map(i => document.getElementById(i)).find(Boolean); if (!prevEl || !prevEl.parentNode) return;
    const box = document.getElementById("chartNxd") || make(); if (prevEl.nextElementSibling !== box) prevEl.after(box);
    const sym = state.sym, b = sym ? books[sym] : null; if (!b || !b.rows) { box.hidden = true; box.textContent = ""; return; }
    box.hidden = false; box.textContent = ""; add(box, "b", "오른 날 · 내린 날 다음 날 · " + sym);
    const seg = add(box, "div", null, "seg"); seg.setAttribute("role", "group"); seg.setAttribute("aria-label", "센 기간");
    NXD_SPANS.forEach(([t, n]) => { const x = add(seg, "button", t); x.type = "button"; x.dataset.nxdn = String(n); x.setAttribute("aria-pressed", String(n === span)); });
    const W = nxdCut(mvReturns(b.rows), span), R = W.rets;
    if (R.length < NXD_MIN) { add(box, "p", "표본 부족: 센 거래일이 " + R.length + "일뿐입니다(" + NXD_MIN + "일 이상이어야 셉니다).", "cddw"); return; }
    const C = nxdCond(R), A = nxdAcf(R, NXD_LAGS), V = nxdVr(R, NXD_Q, A), a1 = A && A.list[0];
    const big = add(box, "p", "하루 등락이 다음 날로 ", "nxbig");
    const w1 = nxdWord(a1); add(big, "span", w1 === "0 과 구분 안 됨" ? "이어졌다고도 되돌았다고도 하기 어려움" : w1 === "이어지는 쪽" ? "이어지는 쪽이었음" : w1 === "되돌아가는 쪽" ? "되돌아가는 쪽이었음" : "셀 수 없음");
    big.appendChild(document.createTextNode(a1 ? " (1거래일 자기상관 " + sg2(a1.rho) + ", 0 과 구분되는 크기 ±" + (NXD_Z * a1.se).toFixed(2) + ")" : ""));
    // ① 표: 다음 날 오른 비율 · 평균
    const t = add(box, "div", null, "nxt"); t.setAttribute("aria-label", "오른 날 내린 날 다음 날 오른 비율과 평균 등락");
    ["그 다음 날", "오른 비율", "평균 등락"].forEach((h, i) => add(t, "span", h, "h" + (i ? " num" : "")));
    const line = (name, o, base) => {
      const c0 = add(t, "span", name, base ? "base" : null); add(c0, "small", o.n + "번");
      const c1 = add(t, "span", o.ratio == null ? "—" : o.ratio.toFixed(1) + "%", "num");
      add(c1, "small", o.ci ? o.ci.lo.toFixed(0) + "~" + o.ci.hi.toFixed(0) + "%" : o.n ? "표본 부족" : "");
      if (!base && o.ci && C.all.ratio != null) { const inb = o.ci.lo <= C.all.ratio && C.all.ratio <= o.ci.hi; add(c1, "small", inb ? "기준선이 범위 안" : "기준선 밖"); }
      add(t, "span", o.mean == null ? "—" : pct(o.mean), "num" + (o.mean == null ? "" : " " + tone(o.mean)));
    };
    line("오른 날 다음 날", C.up); line("내린 날 다음 날", C.down); line("모든 날 (기준선)", C.all, true);
    // ①-2 시장 국면별(접어 둠, 2026-12-29 20:10): 조건이 된 날의 SPY(없으면 QQQ) 가 200일 평균 위 · 아래
    nxdSpyLoad(paint); const MP = nxdMktPick(books, nxdMkt, NXDS.spy), mSym = MP ? MP.sym : undefined, mkt = MP ? MP.map : null;   // 고정 규칙 7-8: SPY 200일선(books 에 없으면 data/SPY.csv, 2026-12-31 13:31), SPY 가 없으면 QQQ
    if (mkt) {
      const G = nxdCondReg(R, mkt), dt = add(box, "details", null, "nxreg"); dt.open = regOpen;
      dt.addEventListener("toggle", () => { regOpen = dt.open; });
      add(dt, "summary", "시장 국면별로 나눠 보기 (" + mSym + " 200일선 위 · 아래)");
      const g = add(dt, "div", null, "nxg"); g.setAttribute("aria-label", "시장 국면별 다음 날 오른 비율");
      ["전날 국면", "오른 날 다음 날", "내린 날 다음 날", "모든 날 다음 날"].forEach((h, i) => add(g, "span", h, "h" + (i ? " num" : "")));
      const cell = (o, base) => {
        const c = add(g, "span", o.n < NXD_WMIN ? (o.n ? "표본 부족" : "—") : o.ratio.toFixed(1) + "%", "num");
        add(c, "small", o.n + "번"); if (o.n >= NXD_WMIN && o.mean != null) add(c, "small", "평균 " + pct(o.mean));
        if (o.ci) add(c, "small", o.ci.lo.toFixed(0) + "~" + o.ci.hi.toFixed(0) + "%");
        if (!base && o.ci && G[o._g].all.ratio != null) add(c, "small", o.ci.lo <= G[o._g].all.ratio && G[o._g].all.ratio <= o.ci.hi ? "기준선 안" : "기준선 밖");
      };
      [["hi", mSym + " 200일선 위"], ["lo", mSym + " 200일선 아래"]].forEach(([k, name]) => {
        const q = G[k]; add(g, "span", name, "base");
        q.up._g = q.down._g = k; cell(q.up); cell(q.down); cell(q.all, true);
      });
      add(dt, "p", "칸 = 다음 날 오른 비율 · 번 수 · 다음 날 평균 등락 · 95% 윌슨 구간 · 그 국면 \"모든 날\"(기준선)이 구간 안인지. 같은 국면 안에서 오른 날 · 내린 날 다음 날을 그 국면의 \"모든 날\"과 견줍니다. 국면 = 조건이 된 날(전날) " + mSym + "(" + (mSym === "SPY" ? "S&P 500 추종 ETF" : "나스닥 100 추종 ETF — SPY 시세가 없어 대신 씀") + ") 종가가 그날까지 200거래일 평균보다 위인지 아래인지 — 그날까지의 값만 씁니다(앞을 보지 않음)."
        + (G.na ? " " + mSym + " 200일이 쌓이기 전 또는 " + mSym + " 날짜가 없는 " + G.na + "번은 빠짐." : "") + " 한 국면이 " + NXD_WMIN + "번 미만이면 \"표본 부족\". 국면을 나누면 표본이 줄어 범위가 넓어지고, 두 국면 차이가 우연일 수도 있습니다. 200일은 관습값으로 고정했습니다.", "cddq");
      if (typeof nxcCount === "function") {   // 2026-12-29 20:50: 이 국면 그대로 비교 탭 표로(nxdcmp.js 가 .nxdrgo 를 듣고 기간 · 국면을 맞춤)
        const gw = add(dt, "div", null, "nxrgo"); gw.setAttribute("aria-label", "비교 탭에서 국면을 골라 관심종목 전체와 보기");
        add(gw, "span", "비교 탭에서 관심종목 전체와 — ", "cddq");
        [["hi", "200일선 위 날만"], ["lo", "200일선 아래 날만"]].forEach(([k, name]) => {
          const b = add(gw, "button", name, "wbtn nxdrgo"); b.type = "button"; b.dataset.n = String(span); b.dataset.g = k;
          b.setAttribute("aria-label", "비교 탭 다음 날 표를 전날 " + mSym + " " + name.replace(" 날만", "") + "인 날만으로 보기");
        });
      }
    }
    // ①-3 흔들림 국면별(접어 둠, 2026-12-29 21:10): 조건이 된 날의 SPY(없으면 QQQ) 최근 20일 변동성이 지난 1년 중앙값보다 큰지 · 작은지(고정 규칙 7-8)
    const VP = nxdMktPick(books, nxdVolMkt, NXDS.spy), vSym = VP ? VP.sym : undefined, vmk = VP ? VP.map : null;   // 같은 SPY 읽기(2026-12-31 13:31)
    if (vmk) {
      const G = nxdCondReg(R, vmk), dt = add(box, "details", null, "nxreg"); dt.open = volOpen;
      dt.addEventListener("toggle", () => { volOpen = dt.open; });
      add(dt, "summary", "흔들림 국면별로 나눠 보기 (" + vSym + " 최근 20일 변동성 큼 · 작음)");
      const g = add(dt, "div", null, "nxg"); g.setAttribute("aria-label", "흔들림 국면별 다음 날 오른 비율");
      ["전날 국면", "오른 날 다음 날", "내린 날 다음 날", "모든 날 다음 날"].forEach((h, i) => add(g, "span", h, "h" + (i ? " num" : "")));
      const cell = (o, base, k) => {
        const c = add(g, "span", o.n < NXD_WMIN ? (o.n ? "표본 부족" : "—") : o.ratio.toFixed(1) + "%", "num");
        add(c, "small", o.n + "번"); if (o.n >= NXD_WMIN && o.mean != null) add(c, "small", "평균 " + pct(o.mean));
        if (o.ci) add(c, "small", o.ci.lo.toFixed(0) + "~" + o.ci.hi.toFixed(0) + "%");
        if (!base && o.ci && G[k].all.ratio != null) add(c, "small", o.ci.lo <= G[k].all.ratio && G[k].all.ratio <= o.ci.hi ? "기준선 안" : "기준선 밖");
      };
      [["hi", "흔들림 큼"], ["lo", "흔들림 작음"]].forEach(([k, name]) => {
        const q = G[k]; add(g, "span", name, "base"); cell(q.up, false, k); cell(q.down, false, k); cell(q.all, true, k);
      });
      add(dt, "p", "국면 = 조건이 된 날(전날)까지 " + vSym + " 최근 " + NXD_VD + "거래일 하루 등락의 표준편차가, 그날까지 " + NXD_VY + "거래일(약 1년) 동안 같은 값들의 중앙값보다 크면 \"흔들림 큼\", 아니면 \"흔들림 작음\" — 그날까지의 값만 씁니다(앞을 보지 않음). 칸 읽는 법은 위 200일선 칸과 같습니다."
        + (G.na ? " " + vSym + " 시세가 " + (NXD_VD + NXD_VY) + "거래일 쌓이기 전 또는 날짜가 없는 " + G.na + "번은 빠짐." : "") + " 한 국면이 " + NXD_WMIN + "번 미만이면 \"표본 부족\". 20일 · 1년 · 중앙값은 관습값으로 고정했고, 200일선 국면과 겹치는 날이 많아 서로 독립된 근거가 아닙니다.", "cddq");
      if (typeof nxcCount === "function" && typeof NXC_REGS !== "undefined" && NXC_REGS.some(x => x[1] === "vhi")) {   // 2026-12-29 21:31: 이 흔들림 국면 그대로 비교 탭 표로(nxdcmp.js 가 .nxdrgo 의 data-g = vhi|vlo 를 듣고 맞춤)
        const gw = add(dt, "div", null, "nxrgo"); gw.setAttribute("aria-label", "비교 탭에서 흔들림 국면을 골라 관심종목 전체와 보기");
        add(gw, "span", "비교 탭에서 관심종목 전체와 — ", "cddq");
        [["vhi", "흔들림 큰 날만"], ["vlo", "흔들림 작은 날만"]].forEach(([k, name]) => {
          const b = add(gw, "button", name, "wbtn nxdrgo"); b.type = "button"; b.dataset.n = String(span); b.dataset.g = k;
          b.setAttribute("aria-label", "비교 탭 다음 날 표를 전날 " + vSym + " 최근 20일 변동성이 " + (k === "vhi" ? "컸던" : "작았던") + " 날만으로 보기");
        });
      }
    }
    // ② 자기상관 막대 1 ~ 5거래일
    if (A) {
      add(box, "p", "간격별 자기상관 — 막대가 회색 띠(0 과 구분 안 되는 범위)를 넘으면 그 간격에서 이어짐(+) · 되돌림(−)이 우연으로 보기엔 컸다는 뜻입니다.", "cddq");
      const wrap = add(box, "div", null, "nxa"), top = Math.max(0.1, ...A.list.map(o => Math.max(Math.abs(o.rho), NXD_Z * o.se))) * 1.15;
      A.list.forEach(o => {
        const band = NXD_Z * o.se, out = Math.abs(o.rho) >= band, r = add(wrap, "div", null, "nxr" + (out ? " out" : ""));
        add(r, "span", o.lag + "거래일", "num");
        const bar = add(r, "div", null, "nxbar"); bar.setAttribute("aria-hidden", "true");
        const bd = add(bar, "span", null, "band"); bd.style.left = (50 - band / top * 50).toFixed(2) + "%"; bd.style.width = (band / top * 100).toFixed(2) + "%";
        add(bar, "span", null, "mid");
        const w = Math.abs(o.rho) / top * 50, i = add(bar, "i", null, out ? (o.rho > 0 ? "up" : "down") : "flat");
        i.style.left = (o.rho >= 0 ? 50 : 50 - w).toFixed(2) + "%"; i.style.width = Math.max(0.6, w).toFixed(2) + "%";
        add(r, "span", sg2(o.rho), "num").title = nxdWord(o) + " (±" + band.toFixed(2) + ")";
      });
      const outs = A.list.filter(o => Math.abs(o.rho) >= NXD_Z * o.se);
      add(box, "p", outs.length ? "범위를 넘은 간격: " + outs.map(o => o.lag + "거래일(" + (o.rho > 0 ? "이어짐" : "되돌림") + ")").join(" · ") + ". 간격 " + NXD_LAGS + "개를 한꺼번에 보면 아무 경향이 없어도 하나쯤은 우연히 넘을 수 있습니다(서로 독립이라면 4 ~ 5번 중 1번꼴)."
        : "간격 1 ~ " + NXD_LAGS + "거래일 모두 0 과 구분되지 않습니다.", outs.length ? "cddw" : null);
    }
    // ③ 분산비
    if (V) add(box, "p", "5거래일로 묶어 보면: 분산비 " + V.vr.toFixed(2) + " (1 이면 하루 흔들림을 그대로 쌓은 크기" + (V.z == null ? ")" : ", 검정값 " + sg2(V.z) + " → " + (Math.abs(V.z) < NXD_Z ? "1 과 구분 안 됨)" : V.vr > 1 ? "1 보다 큼 — 5일 단위로 더 크게 움직였음)" : "1 보다 작음 — 5일 단위로 되돌아가 덜 움직였음)")) + ".");
    // ④ QQQ 기준
    if (sym !== "QQQ" && books.QQQ && books.QQQ.rows) {
      const Q = nxdSame(R, mvReturns(books.QQQ.rows)), QA = Q.length >= NXD_MIN ? nxdAcf(Q, 1) : null;
      if (QA) add(box, "p", "견줄 기준 QQQ(같은 날짜 " + Q.length + "거래일): 1거래일 자기상관 " + sg2(QA.list[0].rho) + " (±" + (NXD_Z * QA.list[0].se).toFixed(2) + ") — " + nxdWord(QA.list[0]) + ".", "cddq");
    }
    if (typeof nxcCount === "function") { const go = add(box, "button", "비교 탭에서 관심종목 전체와 보기", "wbtn"); go.type = "button"; go.id = "chartNxdGo"; go.dataset.n = String(span); }   // 누르면 nxdcmp.js 가 같은 기간으로 비교 탭 표를 연다(2026-12-29 19:50)
    if (span && R.length < span) add(box, "p", "시세가 짧아 " + R.length + "거래일만 셌습니다.", "cddw");
    add(box, "small", "하루 등락 = 전일 종가 → 그날 종가(정규장 종가끼리). 센 날 " + R[0].d + " ~ " + R[R.length - 1].d + "(" + ymd(R[R.length - 1].d) + " 종가까지), 저장된 확정 일봉 종가(분할 조정, 배당 미반영) 기준이라 받아 둔 지금 가격은 넣지 않았습니다. "
      + "오른 비율 아래 작은 글씨 = 95% 윌슨 구간(" + NXD_WMIN + "번 이상일 때만)과 기준선(모든 날)이 그 범위 안인지. 날마다 이어진 날들이라 서로 완전히 독립은 아닙니다. 다음 날 보합(0.00%)은 \"오르지 않음\"으로 셌습니다. "
      + "자기상관 = 하루 등락(기간 평균을 뺀 값)과 j 거래일 전 등락이 같은 쪽이었던 정도(+1 늘 같은 쪽, −1 늘 반대). 회색 띠 = ±1.96 × 표준오차 — 하루하루 흔들림 크기가 달라도 되는 셈(Lo · MacKinlay 1988). "
      + "분산비 = 겹치는 5거래일 등락의 분산 ÷ (5 × 하루 등락의 분산). 기간 · 간격 · 1.96 은 관습값으로 고정했으며 이 종목에 맞춰 고른 값이 아닙니다. "
      + "지난 기록을 센 것일 뿐 다음 날의 방향이나 확률이 아니며, 매수 · 매도 추천이 아닙니다.");
  }
  window.paintChartNxd = paint;
  // app.js 의 render() 가 부르는 paintChartMon(앞 파일들이 감싼 것) 뒤에 이어서 그린다
  if (typeof window.paintChartMon === "function") { const prev = window.paintChartMon; window.paintChartMon = function () { try { prev(); } finally { try { paint(); } catch (e) { /* 이 칸이 실패해도 차트는 그대로 */ } } }; }
})();
