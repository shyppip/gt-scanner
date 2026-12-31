// volside.js — 차트 탭 "거래량은 어느 쪽에 실렸나" 칸 (2026-12-25 개발 작업).
// 최근 20 · 60 · 120거래일의 거래량을 "전날보다 오른 날"과 "내린 날"로 나눠 어느 쪽에 더 실렸는지, 그 몫이 이 종목의 지난 1년과 견줘 어디쯤인지 보인다.
// 오른 날 · 내린 날은 종가를 전날 종가와 견준 것이다(렌즈 ③ 의 "상승봉 ÷ 하락봉"은 그날 시가와 견준 20봉 값이라 서로 다르다). 전날과 종가가 같은 날의 거래량은 어느 쪽에도 넣지 않는다.
// 지난 거래를 나눠 센 것일 뿐 — 신호 · 확률 · 예측 · 점수 · 매수·매도 판단을 만들지 않는다. 커넥터를 부르지 않고 글자는 textContent 로만 넣는다.
// "이 몫이 높았던 날 · 낮았던 날 뒤"는 고정 규칙 7절대로 그날까지의 자료만으로 높고 낮음을 정하고 그 뒤 h 거래일을 센 검증이다(기준 3분의 1은 결과를 보기 전에 정한 값 — 결과를 보고 바꾸지 말 것).
// "실적 발표가 낀 때를 빼면": 결과 기간(그날 다음 날 ~ h 거래일 뒤) 안에 그 종목의 실적 발표가 종가에 처음 반영되는 날이 있으면 뺀다. 나누는 셈은 sqzview.js 의 sqzEarnMarks · sqzEarnSplit, 발표일은 earnmove.js 의 window.emvDays 를 같이 쓴다. 몫의 위치(높음 · 낮음)는 빼기 전 그대로다.
// 2026-12-31 14:10: "장세를 나눠 보면" 표의 시장 장세를 SPY 200일선으로(vsdMktPick · vsdMktRows — books 에 SPY 가 없으면 nextday.js 가 읽은 data/SPY.csv, 못 읽으면 예전처럼 QQQ). 표 아래 설명에 어느 종목인지 적음.
// trailview.js 바로 뒤에 불러온다. vsdRows · vsdOne · vsdHist · vsdCalc · vsdAfter · vsdEarn · vsdTest · vsdReg 는 node 로 테스트할 수 있다.
const VSD_NS = [20, 60, 120], VSD_YEAR = 252, VSD_HMIN = 60;
const vsdPick = v => (VSD_NS.includes(+v) ? +v : 60);
const vsdRows = rows => (Array.isArray(rows) ? rows : []).filter(x => x && !x.live && typeof x.d === "string" && isFinite(x.c) && x.c > 0 && isFinite(x.v) && x.v >= 0);
// i 번째 날로 끝나는 n 거래일. 등락에는 그 앞날 종가가 필요하므로 i >= n 일 때만 셈한다
// → {n, up 오른 날 거래량 합, dn, nu 오른 날 수, nd, flat, share 오른 날 몫(0~1), ratio 하루 평균(오른 날 ÷ 내린 날), chg 그 기간 주가 등락 %, top 거래량이 가장 많았던 날, topShare} 또는 null
function vsdOne(R, i, n) {
  if (i < n || i >= R.length) return null; let up = 0, dn = 0, nu = 0, nd = 0, flat = 0, top = null;
  for (let k = i - n + 1; k <= i; k++) {
    const r = R[k].c - R[k - 1].c; if (r > 0) { up += R[k].v; nu++; } else if (r < 0) { dn += R[k].v; nd++; } else { flat++; continue; }
    if (!top || R[k].v > top.v) top = { d: R[k].d, v: R[k].v, dir: r > 0 ? 1 : -1 };
  }
  const all = up + dn; if (!(all > 0)) return null;
  return { n, up, dn, nu, nd, flat, share: up / all, ratio: nu && nd && dn > 0 ? (up / nu) / (dn / nd) : null, chg: (R[i].c / R[i - n].c - 1) * 100, top, topShare: top.v / all };
}
// 마지막 날까지 최근 252거래일, 날마다 그날로 끝나는 n 거래일의 오른 날 몫 → [{d, s}]
function vsdHist(R, n) { const out = []; for (let i = Math.max(n, R.length - VSD_YEAR); i < R.length; i++) { const x = vsdOne(R, i, n); if (x) out.push({ d: R[i].d, s: x.share }); } return out; }
// → {R, now, hist, below 지금 몫보다 낮았던 날의 비율(60일이 안 되면 null), lo, hi} 또는 null(거래일이 모자람)
function vsdCalc(rows, n) {
  const R = vsdRows(rows), now = vsdOne(R, R.length - 1, n); if (!now) return null;
  const hist = vsdHist(R, n), past = hist.slice(0, -1), S = hist.map(x => x.s);
  return { R, now, hist, below: past.length < VSD_HMIN ? null : past.filter(x => x.s < now.share).length / past.length, lo: Math.min(...S), hi: Math.max(...S) };
}
// ── 이 몫이 높았던 날 · 낮았던 날 뒤 (고정 규칙 7절) ──
const VSD_HS = [5, 20], VSD_CUT = 3, VSD_NMIN = 10, VSD_BOOT = 1000;
// 날마다: 그날 몫이 "그 앞" 최근 251거래일(적어도 60일) 몫 가운데 어디쯤인지 pos → 위 3분의 1(VSD_CUT = 3)이면 hi, 아래 3분의 1이면 lo, 아니면 mid. 딱 경계인 날이 소수 반올림으로 빠지지 않게 정수로 견준다. r = h 거래일 뒤 종가 등락 %. 결과가 아직 안 나온 날은 뺀다
// → [{s 종목, t, d, e 결과가 나온 날, pos, z, r, y 올랐으면 1}]
function vsdAfter(rows, n, h, s) {
  const R = vsdRows(rows), S = R.map((_, i) => { const x = vsdOne(R, i, n); return x ? x.share : null; }), out = [];
  for (let i = n; i + h < R.length; i++) {
    if (S[i] == null) continue; let m = 0, k = 0; for (let j = Math.max(n, i - VSD_YEAR + 1); j < i; j++) if (S[j] != null) { m++; if (S[j] < S[i]) k++; }
    if (m < VSD_HMIN) continue; const pos = k / m, r = (R[i + h].c / R[i].c - 1) * 100;
    out.push({ s: s || "", t: i, d: R[i].d, e: R[i + h].d, pos, z: k * VSD_CUT >= m * (VSD_CUT - 1) ? "hi" : k * VSD_CUT <= m ? "lo" : "mid", r, y: r > 0 ? 1 : 0 });
  }
  return out;
}
function vsdRng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function vsdWilson(k, m, z = 1.96) { const p = k / m, den = 1 + z * z / m, c = (p + z * z / (2 * m)) / den, w = z * Math.sqrt(p * (1 - p) / m + z * z / (4 * m * m)) / den; return [c - w, c + w]; }
// 숫자 배열(Float64Array)의 정렬은 견줌 함수를 부르지 않아 몇 배 빠르다. 값은 같다(2026-12-25 속도 개선)
const vsdMed = a => { const s = Float64Array.from(a).sort(), m = s.length; return !m ? null : m % 2 ? s[(m - 1) / 2] : (s[m / 2 - 1] + s[m / 2]) / 2; };
// 서로 h 거래일 넘게 떨어진 것만(종목마다 따로). 결과 기간이 겹치지 않는다
function vsdApart(g, h) { const last = {}, out = []; g.forEach(x => { if (!(x.s in last) || x.t - last[x.s] >= h) { out.push(x); last[x.s] = x.t; } }); return out; }
// 결과 기간이 서로 겹치지 않는 시기 수. 여러 종목을 합쳐도 같은 때는 한 번으로 센다(종목 수만큼 부풀지 않게)
function vsdTimes(g) { let end = "", k = 0; g.map(x => [x.d, x.e]).sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0)).forEach(([d, e]) => { if (d >= end) { k++; end = e; } }); return k; }
function vsdGrp(g, h) {
  const n = g.length; if (!n) return { n: 0, up: null, med: null, an: 0, ds: 0, aup: null, ci: null };
  const A = vsdApart(g, h), k = A.reduce((s, x) => s + x.y, 0), one = g.every(x => x.s === g[0].s);
  return { n, up: g.reduce((s, x) => s + x.y, 0) / n, med: vsdMed(g.map(x => x.r)), an: A.length, ds: vsdTimes(g), aup: k / A.length, ci: one && A.length >= VSD_NMIN ? vsdWilson(k, A.length) : null };   // 여러 종목을 합치면 서로 독립이 아니라 윌슨 구간을 내지 않는다
}
const vsdGap = g => { const H = g.filter(x => x.z === "hi"), L = g.filter(x => x.z === "lo"), u = a => a.reduce((s, x) => s + x.y, 0) / a.length; return H.length && L.length ? u(H) - u(L) : null; };
// 높은 쪽 뒤 오른 비율 − 낮은 쪽 뒤 오른 비율의 95% 구간. 날짜를 h 일 묶음째 다시 뽑는다(같은 날의 여러 종목은 늘 함께 뽑혀 서로 닮은 정도가 살아 있다). 씨앗 고정
function vsdBoot(res, h, B = VSD_BOOT, seed = 20261225) {
  const by = new Map(); res.forEach(x => { let o = by.get(x.d); if (!o) by.set(x.d, o = [0, 0, 0, 0]); if (x.z === "hi") { o[0]++; o[1] += x.y; } else if (x.z === "lo") { o[2]++; o[3] += x.y; } });
  const D = [...by.keys()].sort().map(d => by.get(d)), n = D.length; if (n < 30 || n < 3 * h) return null; const rnd = vsdRng(seed), out = [];
  // 앞에서부터 더한 합(누적합)을 먼저 만들어 묶음 하나를 뺄셈 한 번으로 더한다. 모두 정수라 하루씩 더한 것과 딱 같고, 난수를 쓰는 차례도 같다(2026-12-25 속도 개선)
  const Q = [0, 1, 2, 3].map(k => { const a = new Float64Array(n + 1); for (let i = 0; i < n; i++) a[i + 1] = a[i] + D[i][k]; return a; }), [q0, q1, q2, q3] = Q;
  for (let b = 0; b < B; b++) { let a0 = 0, a1 = 0, b0 = 0, b1 = 0, c = 0; while (c < n) { const p = Math.floor(rnd() * (n - h + 1)), e = p + Math.min(h, n - c); a0 += q0[e] - q0[p]; a1 += q1[e] - q1[p]; b0 += q2[e] - q2[p]; b1 += q3[e] - q3[p]; c += e - p; } if (a0 && b0) out.push(a1 / a0 - b1 / b0); }
  if (out.length < B * 0.9) return null; out.sort((x, y) => x - y); const q = p => { const i = p * (out.length - 1), l = Math.floor(i), u = Math.ceil(i); return out[l] + (out[u] - out[l]) * (i - l); }; return [q(0.025), q(0.975)];
}
// → {hi, lo, all, gap, ci, front, back, word} word: few 표본 부족 · none 구간에 0 이 들어 있음 · flip 앞뒤 절반이 엇갈림 · yes 둘 다 통과
function vsdTest(res, h) {
  const g = z => res.filter(x => x.z === z), hi = vsdGrp(g("hi"), h), lo = vsdGrp(g("lo"), h), all = vsdGrp(res, h), gap = vsdGap(res), D = [...new Set(res.map(x => x.d))].sort(), cut = D[Math.floor(D.length / 2)];
  const front = vsdGap(res.filter(x => x.e <= cut)), back = vsdGap(res.filter(x => x.d >= cut)), few = Math.min(hi.ds, lo.ds) < VSD_NMIN, ci = few ? null : vsdBoot(res, h);
  return { hi, lo, all, gap, ci, front, back, cut, d0: D[0], d1: D[D.length - 1], word: few || !ci ? "few" : ci[0] <= 0 && ci[1] >= 0 ? "none" : front == null || back == null || front * gap <= 0 || back * gap <= 0 ? "flip" : "yes" };
}
// 국면별: 시장 = 그날 mSym(SPY, 없으면 QQQ — 고정 규칙 7-8) 종가가 그날까지 200일 평균 위/아래, 흔들림 = 그 종목 20일 변동성이 그 앞 값들의 가운데 값보다 큼/작음. 둘 다 그날까지의 자료만
//   mSym 을 주지 않으면 예전처럼 "QQQ"(avgfrom.js · sqzview.js · stopzone.js 는 아직 books.QQQ 를 줌). 시장 일봉은 거래량이 없어도 됨(data/SPY.csv 는 {d, c} 만 있음 — vsdMktRows)
function vsdReg(res, rowsOf, mktRows, h, mSym) {
  const ms = typeof mSym === "string" && mSym ? mSym : "QQQ", M = {}, q = vsdMktRows(mktRows); let sum = 0; q.forEach((x, i) => { sum += x.c; if (i >= 200) sum -= q[i - 200].c; if (i >= 199) M[x.d] = x.c > sum / 200; });
  const V = {}; [...new Set(res.map(x => x.s))].forEach(s => { const R = vsdRows(rowsOf(s)), rv = R.map((_, i) => { if (i < 20) return null; const l = []; for (let k = i - 19; k <= i; k++) l.push(Math.log(R[k].c / R[k - 1].c)); const m = l.reduce((a, b) => a + b, 0) / 20; return Math.sqrt(l.reduce((a, b) => a + (b - m) ** 2, 0) / 19); });
    // md[i] = rv[20..i) 의 가운데 값. 날마다 다시 줄 세우지 않고, 줄 세운 목록에 하루씩 끼워 넣는다. 값은 vsdMed(rv.slice(20, i)) 와 같다(2026-12-25 속도 개선)
    const md = [], L = []; for (let i = 20; i < rv.length; i++) { const m = L.length; md[i] = m < VSD_HMIN ? null : m % 2 ? L[(m - 1) / 2] : (L[m / 2 - 1] + L[m / 2]) / 2; let a = 0, b = m; while (a < b) { const c = (a + b) >> 1; if (L[c] <= rv[i]) a = c + 1; else b = c; } L.splice(a, 0, rv[i]); }
    V[s] = i => (md[i] == null || rv[i] == null ? null : rv[i] > md[i]); });
  const vol = new Map(res.map(x => [x, V[x.s](x.t)])), cell = f => { const g = res.filter(f); return { hi: vsdGrp(g.filter(x => x.z === "hi"), h), lo: vsdGrp(g.filter(x => x.z === "lo"), h) }; };
  return [[ms + " 200일선 위", x => M[x.d] === true], [ms + " 200일선 아래", x => M[x.d] === false], ["많이 흔들릴 때", x => vol.get(x) === true], ["덜 흔들릴 때", x => vol.get(x) === false]].map(([k, f]) => Object.assign({ k }, cell(f)));
}
// 2026-12-31 14:10: 장세 기준 시장 일봉 — 확정 종가만(실시간 줄 · 이상한 값 빼고), 거래량은 보지 않음. 오래된 날이 앞
function vsdMktRows(rows) { return (Array.isArray(rows) ? rows : []).filter(x => x && !x.live && typeof x.d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(x.d) && isFinite(x.c) && x.c > 0).slice().sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0)); }
// 2026-12-31 14:10: 장세 기준 종목 고르기(고정 규칙 7-8) — SPY(books 에 있으면 그것, 없으면 nextday.js 가 읽어 둔 data/SPY.csv = spyRows) → 안 되면 QQQ.
//   200일 평균을 낼 만큼(201일 이상) 있어야 고름. → {sym, rows} | null
function vsdMktPick(bk, spyRows) {
  const B = bk || {};
  for (const s of ["SPY", "QQQ"]) { const r = vsdMktRows(B[s] && B[s].rows ? B[s].rows : s === "SPY" ? spyRows : null); if (r.length > 200) return { sym: s, rows: r }; }
  return null;
}
// 실적 발표가 낀 때를 뺀 검증 → {raw 발표일을 아는 종목만으로 빼기 전, out 뺀 뒤(둘 다 vsdTest), inn 발표가 낀 때만 {hi, lo, all}, no [발표일을 모르는 종목]} 또는 null(뺄 것이 없거나 남는 것이 없음)
// split = sqzview.js 의 sqzEarnSplit, marksOf(s) = 그 종목의 발표 자리(vsdRows 순서)
function vsdEarn(res, split, marksOf, h) {
  const c = split(res, marksOf, h); if (!c.inn.length || !c.out.length) return null; const g = z => vsdGrp(z ? c.inn.filter(x => x.z === z) : c.inn, h);
  return { raw: vsdTest(c.known, h), out: vsdTest(c.out, h), inn: { hi: g("hi"), lo: g("lo"), all: g("") }, no: c.no };
}
// 셈한 것을 이름표(key)로 기억한다. 오래 안 쓴 것부터 버린다. 관심종목을 합친 셈은 어느 종목을 보든 같으므로 이름표에서 고른 종목을 빼면 종목을 바꿔도 다시 쓰인다(sqzview.js · stopzone.js 도 쓴다)
function vsdCache(max) { const m = new Map(); return (key, make) => { let v; if (m.has(key)) { v = m.get(key); m.delete(key); } else v = make(); m.set(key, v); while (m.size > max) m.delete(m.keys().next().value); return v; }; }
if (typeof module !== "undefined") module.exports = { vsdMktRows, vsdMktPick, vsdCache, vsdEarn, vsdMed, VSD_NS, vsdPick, vsdRows, vsdOne, vsdHist, vsdCalc, vsdAfter, vsdApart, vsdTimes, vsdGrp, vsdGap, vsdBoot, vsdTest, vsdReg, vsdWilson };

if (typeof document !== "undefined" && typeof window !== "undefined") (function () {
  const KEY = "chart-vsd", NS = "http://www.w3.org/2000/svg"; let n = 60, h = 5; const keep = vsdCache(36); const E = { st: "idle", j: null };
  // 실적 발표일은 처음 그릴 때 한 번 받고, 받으면 이 칸만 다시 그린다. 실패하면 그렇다고 적는다
  function loadEarn() { if (E.st !== "idle" || typeof window.emvDays !== "function" || typeof sqzEarnSplit !== "function") return; E.st = "wait"; window.emvDays().then(j => { E.j = j; E.st = "ok"; }, () => { E.st = "bad"; }).then(() => { try { paint(); } catch (e) { /* 다음에 그릴 때 */ } }); }
  const marksOf = s => { if (!E.j) return null; const it = Object.prototype.hasOwnProperty.call(E.j.items, s) ? E.j.items[s] : null; return it ? sqzEarnMarks(it.days, vsdRows(books[s].rows)) : books[s].type === "etf" ? [] : null; };
  const read = () => { try { n = vsdPick(localStorage.getItem(KEY)); } catch (e) { /* 처음 값으로 */ } }; read();
  const add = (to, tag, text, c) => { const x = document.createElement(tag); if (c) x.className = c; if (text != null) x.textContent = text; to.appendChild(x); return x; };
  const pct = v => { const t = Math.abs(v).toFixed(1); return (t === "0.0" ? "" : v > 0 ? "+" : "\u2212") + t + "%"; }, tone = v => "num " + (Math.abs(v) < 0.05 ? "" : v > 0 ? "up" : "down");
  const per = s => (s * 100).toFixed(1) + "%", ymd = d => d.slice(2).replace(/-/g, "/"), big = v => (v >= 1e8 ? (v / 1e8).toFixed(2) + "억" : v >= 1e4 ? Math.round(v / 1e4).toLocaleString("en-US") + "만" : Math.round(v).toLocaleString("en-US")) + "주";
  const side = s => (s >= 0.505 ? "오른 날 쪽" : s <= 0.495 ? "내린 날 쪽" : "거의 반반");
  function make() {
    const st = document.createElement("style"), B = "#chartVsd";
    st.textContent = B + "{align-items:stretch}" + B + " .vdbig{font-size:15px;color:var(--ink);font-weight:500}" + B + " .vdh{font-size:13px;color:var(--ink);font-weight:600;margin-top:6px}" + B + " .seg{align-self:flex-start;background:var(--bg);max-width:100%}" + B + " .seg button{min-height:40px;padding:6px 12px}"
      + B + " .vdbar{display:flex;gap:2px;height:14px;border-radius:4px;overflow:hidden}" + B + " .vdbar i{display:block;min-width:1px;background:var(--up)}" + B + " .vdbar i+i{background:var(--down)}" + B + " .vdlg{display:flex;justify-content:space-between;gap:8px;font-size:12.5px}"
      + B + " svg{display:block;width:100%;height:auto}" + B + " table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:13px}" + B + " th," + B + " td{padding:7px 2px;text-align:right;border-bottom:1px solid var(--line);font-weight:500;vertical-align:top;overflow-wrap:anywhere}"
      + B + " thead th{font-size:12px;color:var(--soft)}" + B + " tr[data-on] th{color:var(--ink);font-weight:700}" + B + " th:first-child{text-align:left;width:22%}" + B + " .vdaft th:first-child{width:27%}" + B + " .vdaft td{padding-left:10px}" + B + " td small," + B + " th small{display:block;font-family:var(--body);font-size:10.5px;font-weight:400;color:var(--muted);line-height:1.35}";
    document.head.appendChild(st);
    const box = document.createElement("section"); box.id = "chartVsd"; box.className = "cdd"; box.setAttribute("aria-label", "거래량은 어느 쪽에 실렸나");
    box.addEventListener("click", e => { const k = e.target.closest("button[data-vsdh]"); if (k) { h = VSD_HS.includes(+k.dataset.vsdh) ? +k.dataset.vsdh : 5; paint(); const f = box.querySelector('[data-vsdh="' + h + '"]'); if (f) f.focus({ preventScroll: true }); return; }
      const b = e.target.closest("button[data-vsdn]"); if (!b) return; n = vsdPick(b.dataset.vsdn); try { localStorage.setItem(KEY, String(n)); } catch (x) { /* 기억만 못 함 */ } paint(); const f = box.querySelector('[data-vsdn="' + n + '"]'); if (f) f.focus({ preventScroll: true }); });
    return box;
  }
  // 지난 1년 동안 오른 날 몫이 움직인 선. 가운데 점선 = 50%
  function line(to, T) {
    const W = 340, H = 96, L = 34, Rr = 6, P = 10, H0 = T.hist, lo = Math.min(T.lo, 0.5) - 0.02, hi = Math.max(T.hi, 0.5) + 0.02, x = i => L + (W - L - Rr) * i / Math.max(1, H0.length - 1), y = s => P + (H - 2 * P) * (hi - s) / (hi - lo);
    const s = document.createElementNS(NS, "svg"), el = (tag, at, text) => { const o = document.createElementNS(NS, tag); Object.keys(at).forEach(k => o.setAttribute(k, at[k])); if (text != null) o.textContent = text; s.appendChild(o); return o; };
    s.setAttribute("viewBox", "0 0 " + W + " " + H); s.setAttribute("role", "img"); s.setAttribute("aria-label", "지난 " + H0.length + "거래일 동안 오른 날 거래량 몫. 가장 낮을 때 " + per(T.lo) + ", 가장 높을 때 " + per(T.hi) + ", 지금 " + per(T.now.share));
    const tx = { "font-size": 10.5, fill: "var(--muted)", "text-anchor": "end" };
    el("line", { x1: L, x2: W - Rr, y1: y(0.5), y2: y(0.5), stroke: "var(--muted)", "stroke-dasharray": "3 3", "stroke-width": 1 }); el("text", Object.assign({ x: L - 4, y: y(0.5) + 3.5 }, tx), "50%");
    [T.hi, T.lo].forEach(v => { if (Math.abs(y(v) - y(0.5)) > 13) el("text", Object.assign({ x: L - 4, y: y(v) + 3.5 }, tx), Math.round(v * 100) + "%"); });
    el("polyline", { points: H0.map((p, i) => x(i).toFixed(1) + "," + y(p.s).toFixed(1)).join(" "), fill: "none", stroke: "var(--ink)", "stroke-width": 1.6, "stroke-linejoin": "round" });
    el("circle", { cx: x(H0.length - 1), cy: y(T.now.share), r: 3.5, fill: "var(--ink)" }); to.appendChild(s);
    const g = add(to, "div", null, "vdlg"); add(g, "small", ymd(H0[0].d)); add(g, "small", ymd(H0[H0.length - 1].d));
  }
  // 이 몫이 높았던 날 · 낮았던 날 뒤: 이 종목과 관심종목 전체를 나란히. 셈은 종목 · 기간 · 마지막 날이 같으면 다시 하지 않는다
  function after(box, sym, list) {
    // 장세 기준(2026-12-31 14:10): SPY 는 관심종목 목록에 없어 books 에 없으므로 nextday.js 가 data/SPY.csv 를 읽어 둔 NXDS.spy 를 씀. 아직이면 읽기를 부탁하고 다 읽으면 이 칸을 다시 그림
    let spy = null; try { if (typeof NXDS !== "undefined" && NXDS) { if (typeof nxdSpyLoad === "function") nxdSpyLoad(paint); spy = Array.isArray(NXDS.spy) ? NXDS.spy : null; } } catch (e) { spy = null; }
    const mk = vsdMktPick(books, spy);
    const syms = list.includes(sym) ? list : [sym].concat(list), key = [n, h, E.st, mk ? mk.sym + ":" + mk.rows.length + ":" + mk.rows[mk.rows.length - 1].d : "-"].concat(syms.map(s => s + ":" + books[s].rows.length + ":" + (vsdRows(books[s].rows).slice(-1)[0] || {}).d + ":" + (vsdRows(books[s].rows).slice(-1)[0] || {}).c)).join("|");
    const ok = E.st === "ok", res = keep("r|" + key, () => syms.map(s => vsdAfter(books[s].rows, n, h, s))), me = res[syms.indexOf(sym)], used = syms.filter((_, i) => res[i].length), many = used.length > 1;
    const A = !many ? {} : keep("a|" + key, () => { const all = [].concat(...res); return { earn: ok ? vsdEarn(all, sqzEarnSplit, marksOf, h) : null, all: vsdTest(all, h), reg: mk ? vsdReg(all, s => books[s].rows, mk.rows, h, mk.sym) : null }; });
    const O = !me.length ? {} : keep("m|" + sym + "|" + key, () => ({ earn: ok ? vsdEarn(me, sqzEarnSplit, marksOf, h) : null, me: vsdTest(me, h) }));
    const M = { earn: (many ? A.earn : O.earn) || null, earnMe: (many && O.earn) || null, me: O.me || null, all: A.all || null, used, reg: A.reg || null };
    const pp = v => (v > 0 ? "+" : v < 0 ? "\u2212" : "") + Math.abs(v * 100).toFixed(1) + "%p", r0 = v => Math.round(v * 100) + "%";
    add(box, "p", "이 몫이 높았던 날 · 낮았던 날 뒤", "vdh");
    const g = add(box, "div", null, "seg"); g.setAttribute("role", "group"); g.setAttribute("aria-label", "뒤로 볼 기간"); VSD_HS.forEach(v => { const x = add(g, "button", v + "거래일 뒤"); x.type = "button"; x.dataset.vsdh = String(v); x.setAttribute("aria-pressed", String(v === h)); });
    if (!M.me && !M.all) { add(box, "p", "저장 일봉이 모자라 검증할 수 없습니다(표본 부족).", "cddw"); return; }
    const cols = [[sym, M.me], ["관심종목 " + M.used.length + "개 합쳐서", M.all]].filter(c => c[1] || c[0] === sym);
    const verdict = (who, X) => { const w = X.word; if (w === "few") return who + ": 서로 겹치지 않는 시기가 높은 쪽 " + X.hi.ds + "번 · 낮은 쪽 " + X.lo.ds + "번뿐이라 차이를 말할 수 없습니다(표본 부족).";
      const c = who + ": 높은 쪽 뒤 오른 비율이 낮은 쪽보다 " + pp(X.gap) + " (95% 구간 " + pp(X.ci[0]) + " ~ " + pp(X.ci[1]) + "). ";
      return c + (w === "none" ? "구간에 0이 들어 있어 차이가 있다고 말할 수 없습니다." : w === "flip" ? "앞 절반과 뒤 절반의 기록이 같은 쪽이 아니어서 믿기 어렵습니다." : "이 기록 안에서는 차이가 있었지만, 앞으로도 그렇다는 뜻은 아닙니다.") + (X.front != null && X.back != null ? " 앞 절반 " + pp(X.front) + ", 뒤 절반 " + pp(X.back) + "." : ""); };
    if (M.all) add(box, "p", verdict("관심종목 전체", M.all)); if (M.me) add(box, "p", verdict(sym, M.me) + (M.me.word === "yes" && M.all && M.all.word !== "yes" ? " 관심종목 전체에서는 그런 차이가 보이지 않으니 우연일 수 있습니다." : "")); else add(box, "p", sym + "는 저장 일봉이 모자라 따로 검증할 수 없습니다(표본 부족).", "cddw");
    const t = add(box, "table", null, "vdaft"); t.setAttribute("aria-label", "오른 날 몫이 높았던 날과 낮았던 날 " + h + "거래일 뒤에 오른 비율"); const hr = add(add(t, "thead"), "tr"); [["그날 몫", ""]].concat(cols.map(c => [c[0], h + "거래일 뒤 오른 비율"])).forEach(([a, c]) => { const x = add(hr, "th", a); x.scope = "col"; if (c) add(x, "small", c); });
    const tb = add(t, "tbody"); [["hi", "높은 쪽", "위 3분의 1"], ["lo", "낮은 쪽", "아래 3분의 1"], ["all", "모든 날", "견줄 기준"]].forEach(([z, a, c]) => { const tr = add(tb, "tr"), th = add(tr, "th", a); th.scope = "row"; add(th, "small", c);
      cols.forEach(([, X]) => { const G = X && X[z], td = add(tr, "td", G && G.n ? r0(G.up) : "–", "num"); if (!G || !G.n) return; add(td, "small", "가운데 " + pct(G.med) + " · " + G.n.toLocaleString("en-US") + "일"); add(td, "small", "안 겹치게 " + G.an + "번" + (G.ds < VSD_NMIN ? " 표본 부족" : " " + r0(G.aup) + (G.ci ? " (" + r0(G.ci[0]) + "~" + r0(G.ci[1]) + ")" : ""))); }); });
    earnPart(box, sym, M, verdict, pp, r0);
    if (M.reg) { add(box, "p", "장세를 나눠 보면 (관심종목 합쳐서)", "vdh"); const t2 = add(box, "table", null, "vdaft"); t2.setAttribute("aria-label", "장세별 오른 비율"); const h2 = add(add(t2, "thead"), "tr"); ["그날 장세", "높은 쪽 뒤", "낮은 쪽 뒤"].forEach(a => { add(h2, "th", a).scope = "col"; });
      const b2 = add(t2, "tbody"); M.reg.forEach(x => { const tr = add(b2, "tr"); add(tr, "th", x.k).scope = "row"; [x.hi, x.lo].forEach(G => { const td = add(tr, "td", G.ds < VSD_NMIN ? "표본 부족" : r0(G.up), G.ds < VSD_NMIN ? "" : "num"); add(td, "small", G.n.toLocaleString("en-US") + "일 · 시기 " + G.ds + "번"); }); });
      add(box, "small", "시장 장세 = 그날 " + (mk.sym === "SPY" ? "SPY(S&P 500 추종 ETF, 저장 일봉)" : "QQQ(나스닥 100 추종 ETF — SPY 저장 일봉(data/SPY.csv)을 아직 못 읽어 대신 씀)") + " 종가가 그날까지 200거래일 평균보다 위인지 · 아래인지(그날까지의 자료만). 200거래일이 안 되는 앞쪽 날은 위 · 아래 어디에도 넣지 않았습니다. 흔들림 = 그 종목 최근 20거래일 변동성이 그 앞 날들의 가운데 값보다 큰지 · 작은지."); }
    const X = M.all || M.me; add(box, "small", ymd(X.d0) + " ~ " + ymd(X.d1) + "의 날마다, 그날까지의 자료만으로 몫의 위치를 정하고(앞선 60 ~ 251거래일과 견줌) 그 " + h + "거래일 뒤 종가를 셌습니다. 3분의 1이라는 기준은 결과를 보기 전에 정했습니다. 관심종목은 같은 날 함께 움직이는 일이 많아 합쳐도 서로 독립이 아닙니다. 안 겹치게 = 종목마다 결과 기간이 겹치지 않게 고른 날, 시기 = 종목이 달라도 같은 때는 한 번으로 센 수(" + VSD_NMIN + "번이 안 되면 표본 부족). "
      + "95% 구간은 날짜를 " + h + "일씩 묶어 1,000번 다시 뽑은 값입니다. 기간 단추를 바꿔 가며 여러 번 보면 우연히 차이가 나 보이는 때가 생깁니다. 지금 고른 관심종목의 기록이라 다른 종목에도 맞는다고 볼 수 없습니다.");
  }
  // 실적 발표가 낀 때를 빼고 같은 검증을 한 번 더
  function earnPart(box, sym, M, verdict, pp, r0) {
    const Y = M.earn; if (E.st === "wait" || E.st === "idle" || (E.st === "ok" && !Y)) return;   // 받는 중이거나, ETF 만 있거나, 발표일을 모르는 종목뿐
    add(box, "p", "실적 발표가 낀 때를 빼면", "vdh").id = "vsdEarn";
    if (!Y) { add(box, "p", "실적 발표일 파일(data/earn_days.json)을 읽지 못해 나눠 보지 못했습니다. 페이지를 다시 열어 주세요.", "cddw"); return; }
    add(box, "p", "실적 발표 직후의 큰 등락이 섞이면 거래량 쏠림 뒤의 기록인지 발표 결과인지 가리기 어렵습니다. 그래서 뒤 " + h + "거래일 안에 발표가 낀 날을 빼고 다시 셌습니다.");
    add(box, "p", verdict((M.all ? "관심종목 전체" : sym) + "(발표 뺌)", Y.out) + (Y.raw.gap == null ? "" : " 빼기 전에는 높은 쪽 \u2212 낮은 쪽이 " + pp(Y.raw.gap) + "였습니다."));
    if (M.earnMe) add(box, "p", verdict(sym + "(발표 뺌)", M.earnMe.out));
    const t = add(box, "table", null, "vdaft"); t.setAttribute("aria-label", "실적 발표가 낀 때를 빼기 전과 뺀 뒤, " + h + "거래일 뒤에 오른 비율"); const hr = add(add(t, "thead"), "tr"); [["구분", M.all ? "관심종목 합쳐서" : sym], ["높은 쪽 뒤", ""], ["낮은 쪽 뒤", ""], ["모든 날 뒤", ""]].forEach(([a, c]) => { const x = add(hr, "th", a); x.scope = "col"; if (c) add(x, "small", c); });
    const tb = add(t, "tbody"); [["빼기 전", Y.raw], ["발표 뺌", Y.out], ["발표 낀 때만", Y.inn]].forEach(([a, X]) => { const tr = add(tb, "tr"); add(tr, "th", a).scope = "row"; ["hi", "lo", "all"].forEach(z => { const G = X[z], few = !G.n || G.ds < VSD_NMIN, td = add(tr, "td", few ? "표본 부족" : r0(G.up), few ? "" : "num"); add(td, "small", G.n.toLocaleString("en-US") + "일"); add(td, "small", "시기 " + G.ds + "번"); }); });
    add(box, "small", "발표가 낀 때 = 그날 뒤 " + h + "거래일 안에 그 종목의 실적이 종가에 처음 반영된 날이 있는 것(마감 뒤 발표는 다음 거래일). 뺀 것은 뒤 기간뿐이라, 몫을 세는 최근 " + n + "거래일 안에 있던 발표 날 거래량은 그대로 들어 있습니다. 빼기 전과 뺀 뒤의 차이가 우연인지는 따로 검증하지 않았습니다. ETF 는 자기 실적 발표가 없어 빼는 날이 없습니다."
      + (Y.no.length ? " 발표일을 모으지 않은 " + Y.no.join(" · ") + "는 이 표에서 뺐습니다." : "") + " 발표일: SEC 8-K 접수 시각(" + (E.j.collected_at_kst || "시각 미확인") + " 한국시간 확인).");
  }
  function paint() {
    loadEarn();
    if (typeof books === "undefined" || typeof state === "undefined") return;
    const prevEl = ["chartTrl", "chartFlp", "chartFee", "chartDcl", "chartVsp", "chartDd"].map(i => document.getElementById(i)).find(Boolean); if (!prevEl || !prevEl.parentNode) return;
    const box = document.getElementById("chartVsd") || make(); if (prevEl.nextElementSibling !== box) prevEl.after(box);
    const sym = state.sym, b = sym ? books[sym] : null; if (!b || !b.rows) { box.hidden = true; box.textContent = ""; return; }
    box.hidden = false; box.textContent = ""; add(box, "b", "거래량은 어느 쪽에 실렸나 · " + sym);
    const g = add(box, "div", null, "seg"); g.setAttribute("role", "group"); g.setAttribute("aria-label", "센 기간"); VSD_NS.forEach(v => { const x = add(g, "button", v + "거래일"); x.type = "button"; x.dataset.vsdn = String(v); x.setAttribute("aria-pressed", String(v === n)); });
    const T = vsdCalc(b.rows, n); if (!T) { add(box, "p", "저장 일봉이 " + vsdRows(b.rows).length + "일뿐이거나 거래량이 없어 " + n + "거래일을 셀 수 없습니다.", "cddw"); return; }
    const N = T.now, end = T.R[T.R.length - 1].d;
    add(box, "p", "최근 " + n + "거래일 거래량은 " + (side(N.share) === "거의 반반" ? "오른 날과 내린 날에 거의 반반이었습니다." : side(N.share) + "에 더 많았습니다."), "vdbig");
    const bar = add(box, "div", null, "vdbar"); bar.setAttribute("aria-hidden", "true"); [N.share, 1 - N.share].forEach(s => { add(bar, "i").style.flex = String(s) + " 1 0"; });
    const lg = add(box, "div", null, "vdlg"); add(lg, "span", "오른 날 " + N.nu + "일 · " + per(N.share), "num up"); add(lg, "span", "내린 날 " + N.nd + "일 · " + per(1 - N.share), "num down");
    if (N.ratio != null) add(box, "p", "하루 평균으로 보면 오른 날 " + big(N.up / N.nu) + ", 내린 날 " + big(N.dn / N.nd) + " — 오른 날이 내린 날의 " + N.ratio.toFixed(2) + "배. 날 수가 많아서 생긴 차이를 뺀 값입니다.");
    const p = add(box, "p", "같은 기간 주가는 "); add(p, "span", pct(N.chg), tone(N.chg)); p.appendChild(document.createTextNode("였습니다(" + ymd(end) + " 종가까지)." + (N.flat ? " 종가가 전날과 같았던 " + N.flat + "일은 뺐습니다." : "")));
    if (N.topShare >= 0.1) add(box, "p", "거래량이 가장 많았던 하루(" + ymd(N.top.d) + ", " + (N.top.dir > 0 ? "오른 날" : "내린 날") + ")가 전체의 " + per(N.topShare) + "입니다. 이 하루가 몫을 크게 움직였을 수 있습니다.", "cddw");
    add(box, "p", "지난 1년과 견주면", "vdh");
    if (T.below == null) add(box, "p", "견줄 날이 " + (T.hist.length - 1) + "일뿐이라(" + VSD_HMIN + "일부터) 위치를 셈하지 않았습니다.", "cddw");
    else { add(box, "p", "지난 " + (T.hist.length - 1) + "거래일 가운데 " + Math.round(T.below * 100) + "%의 날은 오른 날 몫이 지금보다 낮았습니다(가장 낮을 때 " + per(T.lo) + ", 가장 높을 때 " + per(T.hi) + ")."); line(box, T); }
    const list = typeof stripOrder === "function" ? stripOrder().filter(s => books[s] && books[s].rows) : [];
    if (list.length > 1) {
      add(box, "p", "내 관심종목 (" + n + "거래일)", "vdh"); const t = add(box, "table"); t.setAttribute("aria-label", "관심종목마다 오른 날과 내린 날에 실린 거래량");
      const hr = add(add(t, "thead"), "tr"); [["종목", ""], ["오른 날 몫", "오른 · 내린"], ["하루 평균", "오른 ÷ 내린"], ["1년 가운데", "더 낮던 날"], ["주가", "같은 기간"]].forEach(([a, c]) => { const th = add(hr, "th", a); th.scope = "col"; if (c) add(th, "small", c); });
      const tb = add(t, "tbody"); list.forEach(s => { const Q = s === sym ? T : vsdCalc(books[s].rows, n), tr = add(tb, "tr"); if (s === sym) tr.dataset.on = "1"; const th = add(tr, "th", s); th.scope = "row"; if (!Q) { for (let i = 0; i < 4; i++) add(tr, "td", "–", "num"); return; }
        const e = Q.R[Q.R.length - 1].d; if (e !== end) add(th, "small", ymd(e)); add(add(tr, "td", per(Q.now.share), "num"), "small", Q.now.nu + " · " + Q.now.nd + "일"); add(tr, "td", Q.now.ratio == null ? "–" : Q.now.ratio.toFixed(2) + "배", "num"); add(tr, "td", Q.below == null ? "표본 부족" : Math.round(Q.below * 100) + "%", Q.below == null ? "" : "num"); add(tr, "td", pct(Q.now.chg), tone(Q.now.chg)); });
    }
    after(box, sym, list);
    add(box, "small", "오른 날 · 내린 날 = 그날 종가가 전날 종가보다 높은 · 낮은 날. 오른 날 몫 = 오른 날 거래량 합 ÷ (오른 날 + 내린 날 거래량 합). 거래마다 사는 사람과 파는 사람이 늘 짝이 있으므로 \"돈이 들어왔다 · 나갔다\"는 뜻이 아닙니다. "
      + "1년 위치는 날마다 최근 " + n + "거래일을 새로 센 값끼리 견준 것이라 서로 많이 겹칩니다. 저장된 확정 일봉(분할 조정, 배당 미반영) " + end + "까지 기준이며, 정규장 밖 체결이 들어 있는지는 공급자 기준을 따릅니다. 예측이나 매수·매도 추천이 아닙니다.");
  }
  window.paintChartVsd = paint;
  addEventListener("storage", e => { if (e.key !== null && e.key !== KEY) return; read(); const box = document.getElementById("chartVsd"); if (box && !box.hidden) { try { paint(); } catch (x) { /* 다음에 그릴 때 */ } } });   // 백업 되살리기
  if (typeof window.paintChartMon === "function") { const prev = window.paintChartMon; window.paintChartMon = function () { try { prev(); } finally { try { paint(); } catch (e) { /* 이 칸이 실패해도 차트는 그대로 */ } } }; }
})();
