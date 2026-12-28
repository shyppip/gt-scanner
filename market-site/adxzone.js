// adxzone.js — 차트 탭 "추세가 강했던 날 · 약했던 날 뒤 움직임 (ADX)" 칸 (2026-12-27 개발 작업).
// ADX 14(Wilder 방식, 렌즈 탭 lens.js lsAdx 와 같은 셈 — 마지막 날 값이 같다)와 +DI · −DI 를 날마다 세어,
// ① ADX 25 이상 · +DI 가 위(오름 쪽 추세가 강함) ② ADX 25 이상 · −DI 가 위(내림 쪽 추세가 강함) ③ ADX 20 이하(추세가 약함) 인 날을 찾고,
// 그날 종가에서 5 · 10 · 20거래일 뒤 종가까지의 등락과 움직임 크기(절댓값)를 같은 기간 "모든 날"과 나란히 견준다.
// "ADX 가 높으면 추세가 이어진다 · 낮으면 횡보한다"는 흔한 말이 이 종목의 지난 기록에서는 어땠는지를 그대로 세어 보이는 칸이다.
// 그날의 ADX · DI 는 그날까지의 고가 · 저가 · 종가만으로 셈한다(뒤의 날을 쓰지 않음). 25 · 20 은 널리 쓰는 관습값으로 고정이며 결과를 보고 바꾸지 않는다(고정 규칙 7-9).
// 지난 기록을 센 것일 뿐 — 신호 · 확률 · 예측 · 점수 · 매수 · 매도 판단을 만들지 않는다. 커넥터 · db 는 부르지 않는다. 글자는 textContent 로만 넣는다.
// 2026-12-27 18:51: window.adzSetSpan(n) — 비교 탭 ADX 표에서 이 칸으로 올 때 기간(252 | 0)을 맞춘다(adxcmp.js #cmpAdxChart).
// 2026-12-27 18:10: 관심종목 표 아래 "비교 탭에서 관심종목 전체와 보기" 단추(#chartAdxGo, data-n = 고른 기간) — 누르면 adxcmp.js 가 비교 탭 "ADX 추세 세기" 표를 같은 기간으로 연다(macdx.js #chartMcxGo 와 같은 방식).
// 2026-12-27 16:50: 관심종목 표에 "주봉 ADX" 칸(adzWkCell — 종목마다 adzWeek 값 · 구간 · 몇 주째, 덜 끝난 주는 *).
// 2026-12-27 16:31: 주봉 ADX 한 줄(adzWeek — 일봉을 월~금 한 주로 묶어(timeframe.js weeklyOf) 같은 ADX 14 · +DI · −DI 를 주 단위로 센 값, rsizone.js rszWeek 와 같은 방식).
// avgfrom.js 다음에 불러온다(#chartAvf 바로 뒤에 칸을 둔다). adzRows · adzWilder · adzSeries · adzZone · adzDays · adzRuns · adzFwd · adzApart · adzWilson · adzSum · adzTable 은 node 로 테스트할 수 있다.
const ADZ_N = 14, ADZ_HI = 25, ADZ_LO = 20, ADZ_HS = [5, 10, 20], ADZ_SPANS = [["1년", 252], ["전체", 0]], ADZ_NMIN = 10, ADZ_LIST = 6;   // 표시용 관습값
const ADZ_SIDES = [["강한 오름 추세", "up"], ["강한 내림 추세", "dn"], ["추세 약함", "weak"]];
const adzRows = rows => (Array.isArray(rows) ? rows : []).filter(x => x && !x.live && typeof x.d === "string" && isFinite(x.c) && x.c > 0 && isFinite(x.h) && isFinite(x.l) && x.h >= x.l);
// Wilder 평활(첫 n개의 단순평균으로 시작, lens.js lsWilder 와 같은 셈). 앞 n−1 칸은 null
function adzWilder(a, n) { const o = []; let v = null, s = 0; for (let i = 0; i < a.length; i++) { if (i < n) { s += a[i]; v = i === n - 1 ? s / n : null; } else v = (v * (n - 1) + a[i]) / n; o.push(v); } return o; }
// 확정 일봉(오래된 날이 앞) → 날마다 {adx, pdi, mdi}(셀 수 없는 날은 null). 일봉 위치 i 의 값은 0~i 일의 봉만 쓴다
function adzSeries(R, n) {
  const N = n || ADZ_N, L = R.length, adx = new Array(L).fill(null), pdi = new Array(L).fill(null), mdi = new Array(L).fill(null);
  if (L < N * 2 + 2) return { adx, pdi, mdi };
  const pdm = [], mdm = [], tr = [];
  for (let i = 1; i < L; i++) { const r = R[i], p = R[i - 1], up = r.h - p.h, dn = p.l - r.l; pdm.push(up > dn && up > 0 ? up : 0); mdm.push(dn > up && dn > 0 ? dn : 0); tr.push(Math.max(r.h - r.l, Math.abs(r.h - p.c), Math.abs(r.l - p.c))); }
  const sp = adzWilder(pdm, N), sm = adzWilder(mdm, N), st = adzWilder(tr, N), dx = [], dxAt = [];
  for (let k = 0; k < tr.length; k++) { if (st[k] == null || !(st[k] > 0)) continue; const P = 100 * sp[k] / st[k], M = 100 * sm[k] / st[k]; pdi[k + 1] = P; mdi[k + 1] = M; dx.push(P + M > 0 ? 100 * Math.abs(P - M) / (P + M) : 0); dxAt.push(k + 1); }
  const a = adzWilder(dx, N); a.forEach((v, j) => { if (v != null) adx[dxAt[j]] = v; });
  return { adx, pdi, mdi };
}
// 한 날의 구간: "up"(ADX ≥ 25 · +DI > −DI) / "dn"(ADX ≥ 25 · −DI > +DI) / "weak"(ADX ≤ 20) / "mid"(그 사이, 또는 25 이상인데 두 DI 가 같음) / null(셀 수 없음)
function adzZone(adx, pdi, mdi) {
  if (adx == null || !isFinite(adx) || pdi == null || mdi == null) return null;
  if (adx >= ADZ_HI) return pdi > mdi ? "up" : mdi > pdi ? "dn" : "mid";
  return adx <= ADZ_LO ? "weak" : "mid";
}
function adzDays(S, side, from) { const out = []; for (let i = Math.max(0, from || 0); i < S.adx.length; i++) if (adzZone(S.adx[i], S.pdi[i], S.mdi[i]) === side) out.push(i); return out; }
// 이어진 날들을 한 묶음으로: [{a(첫 위치), b(마지막 위치), n(거래일 수)}]
function adzRuns(idx) { const out = []; idx.forEach(i => { const L = out[out.length - 1]; if (L && i === L.b + 1) { L.b = i; L.n++; } else out.push({ a: i, b: i, n: 1 }); }); return out; }
// 고른 날들(idx)의 h 거래일 뒤 등락 %. 아직 h 일이 안 지난 날은 뺀다
function adzFwd(R, idx, h) { return idx.filter(i => i + h < R.length).map(i => (R[i + h].c / R[i].c - 1) * 100); }
// 서로 겹치지 않게: 앞에서부터 고른 날과 h 거래일 이상 떨어진 날만 남긴다
function adzApart(idx, h) { const out = []; idx.forEach(i => { if (!out.length || i - out[out.length - 1] >= h) out.push(i); }); return out; }
// 윌슨 95% 구간 [아래, 위](0~1)
function adzWilson(k, n, z) {
  if (!n) return null; const Z = z || 1.96, p = k / n, d = 1 + Z * Z / n, c = (p + Z * Z / (2 * n)) / d, w = Z * Math.sqrt(p * (1 - p) / n + Z * Z / (4 * n * n)) / d;
  return [Math.max(0, c - w), Math.min(1, c + w)];
}
const adzMed = a => { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
// 값 목록 → {n, up(오른 수), ratio, med, mean, size(절댓값의 가운데 값)}
function adzSum(a) { const n = a.length, up = a.filter(v => v > 0).length; return { n, up, ratio: n ? up / n : null, med: adzMed(a), mean: n ? a.reduce((s, v) => s + v, 0) / n : null, size: adzMed(a.map(Math.abs)) }; }
// 한 종목 · 기간 한 벌. span = 최근 거래일 수(0 = ADX 를 셀 수 있는 날 전부). ADX 자체는 늘 저장된 첫날부터 이어 셈한다
function adzTable(rows, span) {
  const R = adzRows(rows), need = ADZ_N * 2 + 2;
  if (R.length < need) return { ok: false, R, n: R.length, need };
  const S = adzSeries(R), L = R.length - 1; let first = 0; while (first <= L && S.adx[first] == null) first++;
  if (first > L || S.adx[L] == null) return { ok: false, R, n: R.length, need };
  const from = span ? Math.max(first, R.length - span) : first, all = []; for (let i = from; i <= L; i++) all.push(i);
  const vals = all.map(i => S.adx[i]), now = S.adx[L], side = k => {
    const idx = adzDays(S, k, from), runs = adzRuns(idx), last = idx.length ? idx[idx.length - 1] : null;
    return { idx, runs, last, since: last == null ? null : L - last, after: last == null || last === L ? null : (R[L].c / R[last].c - 1) * 100,
      hs: ADZ_HS.map(h => { const ap = adzApart(idx.filter(i => i + h < R.length), h), as = adzSum(adzFwd(R, ap, h));
        return { h, sp: adzSum(adzFwd(R, idx, h)), apart: as, ci: as.n >= ADZ_NMIN ? adzWilson(as.up, as.n) : null, wait: idx.filter(i => i + h >= R.length).length }; }) };
  };
  let run = 1; const zNow = adzZone(now, S.pdi[L], S.mdi[L]); for (let i = L - 1; i >= from && adzZone(S.adx[i], S.pdi[i], S.mdi[i]) === zNow; i--) run++;
  const mx = Math.max(...vals), mn = Math.min(...vals);
  return { ok: true, R, S, from, total: all.length, now, pdi: S.pdi[L], mdi: S.mdi[L], zone: zNow, run, prev5: L - 5 >= from ? S.adx[L - 5] : null,
    below: vals.slice(0, -1).filter(v => v < now).length, med: adzMed(vals), max: mx, min: mn, maxD: R[all[vals.indexOf(mx)]].d, minD: R[all[vals.indexOf(mn)]].d,
    up: side("up"), dn: side("dn"), weak: side("weak"), base: ADZ_HS.map(h => adzSum(adzFwd(R, all, h))) };
}
const ADZ_WK_NEED = ADZ_N * 2 + 2;   // 주봉 30개부터(adzSeries 가 값을 내는 가장 짧은 길이 — 일봉과 같은 조건)
// 주봉(오래된 주가 앞, 저마다 {d, h, l, c, days}) → 마지막 주의 주봉 ADX 한 벌. adx · pdi · mdi = 값, zone = 구간, prev = 한 주 전 ADX(없으면 null),
// run = 지금 구간에 이어서 머문 주 수(마지막 주 포함), whole = ADX 를 셀 수 있는 첫 주부터 줄곧 그 구간이었음, d = 그 주의 마지막 거래일, days = 그 주의 거래일 수
function adzWkSnap(W) {
  const R = adzRows(W); if (R.length < ADZ_WK_NEED) return null;
  const S = adzSeries(R), L = R.length - 1, z = adzZone(S.adx[L], S.pdi[L], S.mdi[L]); if (z == null) return null;
  let first = 0; while (first <= L && S.adx[first] == null) first++;
  let run = 1; for (let i = L - 1; i >= first && adzZone(S.adx[i], S.pdi[i], S.mdi[i]) === z; i--) run++;
  return { adx: S.adx[L], pdi: S.pdi[L], mdi: S.mdi[L], zone: z, prev: S.adx[L - 1], run, whole: run === L - first + 1, d: R[L].d, days: R[L].days };
}
// 일봉 rows → 주봉 ADX. wf = 일봉을 주봉으로 묶는 함수(없으면 timeframe.js 의 weeklyOf). now = 저장된 마지막 주까지, done = 끝난 주까지만 센 값
// partial = 마지막 주가 아직 덜 끝났을 수 있음(거래일 5일 미만이고 마지막 거래일이 금요일 전 — rsizone.js rszWeek 와 같은 판정)
function adzWeek(rows, wf) {
  const R = adzRows(rows), f = typeof wf === "function" ? wf : typeof weeklyOf === "function" ? weeklyOf : null;
  if (!f) return { ok: false, why: "nofn", n: 0, need: ADZ_WK_NEED, partial: false };
  const W = f(R), n = W.length, last = n ? W[n - 1] : null, partial = !!last && last.days < 5 && new Date(last.d + "T00:00:00Z").getUTCDay() < 5, now = adzWkSnap(W);
  if (!now) return { ok: false, why: "short", n, need: ADZ_WK_NEED, partial };
  return { ok: true, n, need: ADZ_WK_NEED, partial, now, done: partial ? adzWkSnap(W.slice(0, -1)) : now };
}
// 관심종목 표 "주봉 ADX" 칸에 넣을 글: v = 큰 글(값 또는 "–"), sub = 작은 글 줄들(구간 짧은 이름 · 몇 주째 또는 "N주부터")
// 덜 끝난 주면 몇 주째 뒤에 "*"(표 아래 설명). 구간은 차트 칸과 같은 adzZone 결과(up · dn · weak · mid).
function adzWkCell(K) {
  if (!K || !K.ok) return { v: "–", sub: [K && K.why === "nofn" ? "셀 수 없음" : (K ? K.need : ADZ_WK_NEED) + "주부터"] };
  const W = K.now, z = W.zone === "up" ? "강한 오름" : W.zone === "dn" ? "강한 내림" : W.zone === "weak" ? "추세 약함" : "그 사이";
  return { v: W.adx.toFixed(1), sub: [z, W.run + "주째" + (K.partial ? "*" : "")] };
}
if (typeof module !== "undefined") module.exports = { adzWkCell, ADZ_WK_NEED, adzWkSnap, adzWeek, ADZ_N, ADZ_HI, ADZ_LO, ADZ_HS, adzRows, adzWilder, adzSeries, adzZone, adzDays, adzRuns, adzFwd, adzApart, adzWilson, adzMed, adzSum, adzTable };

if (typeof document !== "undefined" && typeof window !== "undefined") (function () {
  const KEY = "chart-adx"; let span = 252, side = "up";
  try { const t = localStorage.getItem(KEY), v = /^\d+\|(up|dn|weak)$/.test(t || "") ? t.split("|") : []; if (ADZ_SPANS.some(x => String(x[1]) === v[0])) span = +v[0]; if (v[1]) side = v[1]; } catch (e) { /* 기본 1년 · 강한 오름 추세 */ }
  const pct = v => (v == null ? "–" : (Math.abs(v) < 0.05 ? "" : v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(1) + "%"), abs = v => (v == null ? "–" : v.toFixed(1) + "%");
  const tone = v => (v == null || Math.abs(v) < 0.05 ? "" : v > 0 ? "up" : "down"), ymd = d => d.slice(2).replace(/-/g, "/"), per = r => (r == null ? "–" : Math.round(r * 100) + "%");
  const add = (to, tag, text, c) => { const x = document.createElement(tag); if (c) x.className = c; if (text != null) x.textContent = text; to.appendChild(x); return x; };
  const zoneName = z => (z === "up" ? "ADX " + ADZ_HI + " 이상 · +DI 가 위(오름 쪽 추세가 강함)" : z === "dn" ? "ADX " + ADZ_HI + " 이상 · −DI 가 위(내림 쪽 추세가 강함)" : z === "weak" ? "ADX " + ADZ_LO + " 이하(추세가 약함)" : "ADX " + ADZ_LO + "~" + ADZ_HI + " 사이(어느 쪽도 아님)");
  const sideLab = k => (k === "up" ? "강한 오름 추세인 날" : k === "dn" ? "강한 내림 추세인 날" : "추세가 약한 날");
  const BAR = 60;   // 막대 끝 = ADX 60(넘으면 끝에 붙임)
  function make() {
    const st = document.createElement("style"), B = "#chartAdx";
    st.textContent = B + "{align-items:stretch}" + B + " .wbtn{align-self:flex-start}" + B + " .adzbig{font-size:15px;color:var(--ink);font-weight:500}" + B + " .adzsegs{display:flex;flex-wrap:wrap;gap:8px}" + B + " .seg{align-self:flex-start;background:var(--bg);flex-wrap:wrap}" + B + " .seg button{min-height:40px;padding:6px 12px}"
      + B + " .adzbar{position:relative;height:14px;border-radius:7px;margin:14px 0 20px;background:linear-gradient(to right,var(--bg) 0 " + (ADZ_LO / BAR * 100).toFixed(2) + "%,rgba(127,178,255,.12) " + (ADZ_LO / BAR * 100).toFixed(2) + "% " + (ADZ_HI / BAR * 100).toFixed(2) + "%,rgba(127,178,255,.32) " + (ADZ_HI / BAR * 100).toFixed(2) + "% 100%);border:1px solid var(--line)}"
      + B + " .adzbar i{position:absolute;top:-5px;bottom:-5px;width:3px;margin-left:-1.5px;border-radius:2px;background:var(--ink)}" + B + " .adzbar span{position:absolute;top:17px;font-size:11px;color:var(--muted);transform:translateX(-50%)}"
      + B + " .adzh{font-size:13px;color:var(--ink);font-weight:600;margin-top:6px}" + B + " table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:12.5px;margin:4px 0}" + B + " th," + B + " td{padding:7px 2px;text-align:right;border-bottom:1px solid var(--line);font-weight:500;vertical-align:top;overflow-wrap:anywhere;word-break:keep-all}"
      + B + " thead th{font-size:11.5px;color:var(--soft)}" + B + " th:first-child{text-align:left;width:22%}" + B + " table.adzw th:first-child{width:17%}" + B + " td small," + B + " th small{display:block;font-family:var(--body);font-size:11px;font-weight:400;color:var(--muted);line-height:1.35}" + B + " td.adzm{font-weight:600}"
      + B + " table.adzw td{white-space:nowrap}" + "@media (max-width:359.98px){" + B + " table.adzw td{letter-spacing:-.02em}}" + "@media (max-width:339.98px){" + B + " table.adzw td{letter-spacing:-.06em}" + B + " table.adzw td small{font-size:10.5px}}" + B + " tr[data-on] th{color:var(--ink);font-weight:700}" + B + " details summary{min-height:40px;display:flex;align-items:center;cursor:pointer;color:var(--soft)}" + B + " details summary::before{content:\"▸\";margin-right:6px}" + B + " details[open] summary::before{content:\"▾\"}";
    document.head.appendChild(st);
    const box = document.createElement("section"); box.id = "chartAdx"; box.className = "cdd"; box.setAttribute("aria-label", "추세가 강했던 날 · 약했던 날 뒤 움직임 (ADX)");
    box.addEventListener("click", e => {
      const n = e.target.closest("button[data-adzn]"), s = e.target.closest("button[data-adzs]"); if (!n && !s) return;
      if (n) span = +n.dataset.adzn; else side = s.dataset.adzs;
      try { localStorage.setItem(KEY, span + "|" + side); } catch (x) { /* 기억만 못 함 */ }
      paint(); const f = box.querySelector(n ? '[data-adzn="' + span + '"]' : '[data-adzs="' + side + '"]'); if (f) f.focus({ preventScroll: true });
    });
    return box;
  }
  const segOf = (to, label, list, cur, key) => { const g = add(to, "div", null, "seg"); g.setAttribute("role", "group"); g.setAttribute("aria-label", label);
    list.forEach(([t, v]) => { const x = add(g, "button", t); x.type = "button"; x.dataset[key] = String(v); x.setAttribute("aria-pressed", String(v === cur)); }); };
  function paint() {
    if (typeof books === "undefined" || typeof state === "undefined") return;
    const prevEl = ["chartAvf", "chartDvw", "chartStz", "chartSqz", "chartVsd", "chartTrl", "chartFlp", "chartFee", "chartDcl", "chartMcx", "chartDd"].map(i => document.getElementById(i)).find(Boolean); if (!prevEl || !prevEl.parentNode) return;
    const box = document.getElementById("chartAdx") || make(); if (prevEl.nextElementSibling !== box) prevEl.after(box);
    const sym = state.sym, b = sym ? books[sym] : null; if (!b || !b.rows) { box.hidden = true; box.textContent = ""; return; }
    const T = adzTable(b.rows, span); box.hidden = false; box.textContent = ""; add(box, "b", "추세가 강했던 날 · 약했던 날 뒤 (ADX) · " + sym);
    if (!T.ok) { add(box, "p", "기록이 모자랍니다", "adzbig"); add(box, "p", "저장 일봉이 " + T.n + "일뿐이라 ADX " + ADZ_N + "를 아직 셀 수 없습니다(" + T.need + "일 이상일 때 셉니다).", "cddw"); return; }
    const R = T.R, L = R.length - 1, big = add(box, "p", "지금 ADX " + ADZ_N + " ", "adzbig"); add(big, "span", T.now.toFixed(1), "num");
    big.appendChild(document.createTextNode(" · +DI " + T.pdi.toFixed(1) + " · −DI " + T.mdi.toFixed(1)));
    add(box, "p", zoneName(T.zone) + " — 이 구간 " + T.run + "거래일째" + (T.prev5 == null ? "." : ", 5거래일 전 ADX " + T.prev5.toFixed(1) + (T.now > T.prev5 + 0.05 ? "보다 높아짐." : T.now < T.prev5 - 0.05 ? "보다 낮아짐." : "와 거의 같음.")), "cddn");
    const bar = add(box, "div", null, "adzbar"); bar.setAttribute("role", "img"); bar.setAttribute("aria-label", "ADX 0부터 " + BAR + " 사이에서 지금 " + T.now.toFixed(1)); add(bar, "i").style.left = (Math.max(0, Math.min(BAR, T.now)) / BAR * 100).toFixed(1) + "%";
    [[0, "0"], [ADZ_LO, String(ADZ_LO)], [ADZ_HI, String(ADZ_HI)], [BAR, BAR + "+"]].forEach(([x, t]) => { add(bar, "span", t).style.left = (x === 0 ? 2 : x === BAR ? 96 : x / BAR * 100) + "%"; });
    add(box, "p", ymd(R[L].d) + " 종가 기준. " + (span && T.total === span ? "최근 1년" : span ? "저장된 기록 전체(1년보다 짧음)" : "저장된 전체") + "(" + ymd(R[T.from].d) + " ~ " + ymd(R[L].d) + ", " + T.total + "거래일) 가운데 지금보다 ADX 가 낮았던 날은 " + T.below + "/" + (T.total - 1) + "일, 가운데 값 " + T.med.toFixed(1)
      + ", 가장 높았던 날 " + ymd(T.maxD) + " " + T.max.toFixed(1) + " · 가장 낮았던 날 " + ymd(T.minD) + " " + T.min.toFixed(1) + ".");
    { const K = adzWeek(b.rows), wk = add(box, "p", null, "cddn"); wk.id = "chartAdxWk";
      const zs = z => (z === "up" ? ADZ_HI + " 이상 · 오름 쪽" : z === "dn" ? ADZ_HI + " 이상 · 내림 쪽" : z === "weak" ? ADZ_LO + " 이하 · 추세 약함" : ADZ_LO + "~" + ADZ_HI + " 사이");
      if (!K.ok) wk.textContent = "주봉으로 보면 — " + (K.why === "nofn" ? "주봉을 만들지 못해 셀 수 없습니다." : "저장된 주봉이 " + K.n + "개뿐이라 주봉 ADX " + ADZ_N + "는 아직 셀 수 없습니다(" + K.need + "주부터).");
      else { const W = K.now; wk.appendChild(document.createTextNode("주봉으로 보면 — 주봉 ADX " + ADZ_N + " 는 ")); add(wk, "span", W.adx.toFixed(1), "num");
        wk.appendChild(document.createTextNode(" · +DI " + W.pdi.toFixed(1) + " · −DI " + W.mdi.toFixed(1) + " · " + zs(W.zone) + "(" + ymd(W.d) + "에 끝난 주" + (W.prev == null ? "" : ", 한 주 전 ADX " + W.prev.toFixed(1)) + ") · " + (W.whole ? "셀 수 있는 " + W.run + "주 내내 이 구간" : "이 구간 " + W.run + "주째") + ". "
          + (K.partial ? "이 주는 아직 덜 끝났을 수 있어(" + W.days + "거래일) 주가 끝나면 값이 바뀔 수 있습니다" + (K.done ? " — 끝난 주까지만 세면 " + K.done.adx.toFixed(1) + " · " + zs(K.done.zone) + ". " : ". ") : "")
          + (W.zone === T.zone ? "일봉 ADX(" + T.now.toFixed(1) + ")와 같은 구간입니다." : "일봉 ADX 는 " + T.now.toFixed(1) + "(" + zs(T.zone) + ")로 주봉과 구간이 다릅니다."))); } }
    const cnt = k => T[k].idx.length + "일(" + T[k].runs.length + "묶음)";
    add(box, "p", "강한 오름 추세 " + cnt("up") + " · 강한 내림 추세 " + cnt("dn") + " · 추세 약함 " + cnt("weak") + ". 묶음 = 그런 날이 하루도 끊기지 않고 이어진 덩어리.");
    const w = add(box, "div", null, "adzsegs"); segOf(w, "센 기간", ADZ_SPANS, span, "adzn"); segOf(w, "ADX 구간", ADZ_SIDES, side, "adzs");
    const Z = T[side], lab = sideLab(side);
    if (!Z.idx.length) add(box, "p", "이 기간에는 " + lab + "이 없었습니다. 견줄 기록이 없어 아래에는 모든 날의 움직임만 적습니다.", "cddw");
    else add(box, "p", "가장 최근 " + lab + ": " + ymd(R[Z.last].d) + " (ADX " + T.S.adx[Z.last].toFixed(1) + ")" + (Z.since ? " — 그 뒤 " + Z.since + "거래일 동안 " + pct(Z.after) + "(" + ymd(R[L].d) + " 종가까지)." : " — 마지막 거래일입니다."), "cddn");
    const t = add(box, "table"); t.setAttribute("aria-label", lab + "과 모든 날의 며칠 뒤 등락");
    const hr = add(add(t, "thead"), "tr"); [["뒤", ""], [side === "up" ? "강한 오름" : side === "dn" ? "강한 내림" : "추세 약함", "가운데 · 크기"], ["오른 비율", "겹침 없이"], ["모든 날", "가운데 · 크기"]].forEach(([a, c]) => { const th = add(hr, "th", a); th.scope = "col"; if (c) add(th, "small", c); });
    const tb = add(t, "tbody");
    Z.hs.forEach((x, j) => {
      const tr = add(tb, "tr"), th = add(tr, "th", x.h + "거래일"); th.scope = "row"; add(th, "small", x.sp.n + "번" + (x.wait ? " · 대기 " + x.wait : ""));
      const a = add(tr, "td", pct(x.sp.med), "num adzm " + tone(x.sp.med)); add(a, "small", x.sp.n ? "크기 " + abs(x.sp.size) : "기록 없음");
      const r = add(tr, "td", per(x.sp.ratio), "num"); add(r, "small", !x.sp.n ? "" : x.apart.n < ADZ_NMIN ? "표본 부족(" + x.apart.n + "번)" : per(x.apart.ratio) + " (" + per(x.ci[0]) + "~" + per(x.ci[1]) + ")");
      const base = T.base[j], c = add(tr, "td", pct(base.med), "num " + tone(base.med)); add(c, "small", "크기 " + abs(base.size) + " · 오른 " + per(base.ratio));
    });
    const few = Z.hs.filter(x => x.sp.n && x.apart.n < ADZ_NMIN);
    if (few.length) add(box, "p", few.map(x => x.h + "거래일").join("·") + "은 서로 겹치지 않는 날이 " + ADZ_NMIN + "번이 안 돼 구간을 계산하지 않았습니다(표본 부족). 이 표만으로 높다 · 낮다를 말하기 어렵습니다.", "cddw");
    if (Z.idx.length) {
      const dt = add(box, "details"); add(dt, "summary", "최근 묶음 (" + Math.min(ADZ_LIST, Z.runs.length) + "개)");
      const t2 = add(dt, "table"); t2.setAttribute("aria-label", "최근 " + lab + " 묶음");
      const h2 = add(add(t2, "thead"), "tr"); [["첫날", "이어진 날"], [side === "weak" ? "가장 낮은 ADX" : "가장 높은 ADX", ""], ["첫날 뒤 5일", ""], ["첫날 뒤 20일", ""]].forEach(([a, c]) => { const th = add(h2, "th", a); th.scope = "col"; if (c) add(th, "small", c); });
      const tb2 = add(t2, "tbody");
      Z.runs.slice(-ADZ_LIST).reverse().forEach(u => { const tr = add(tb2, "tr"), th = add(tr, "th", ymd(R[u.a].d), "num"); th.scope = "row"; add(th, "small", u.n + "거래일"); let ex = T.S.adx[u.a]; for (let i = u.a; i <= u.b; i++) ex = side === "weak" ? Math.min(ex, T.S.adx[i]) : Math.max(ex, T.S.adx[i]);
        add(tr, "td", ex.toFixed(1), "num"); [5, 20].forEach(h => { const f = u.a + h < R.length ? (R[u.a + h].c / R[u.a].c - 1) * 100 : null; add(tr, "td", f == null ? "아직" : pct(f), "num " + tone(f)); }); });
    }
    const list = typeof stripOrder === "function" ? stripOrder().filter(s => books[s] && books[s].rows) : [];
    if (list.length > 1) {
      add(box, "p", "관심종목을 같은 기간으로 세면", "adzh"); const t3 = add(box, "table", null, "adzw"); t3.setAttribute("aria-label", "관심종목마다 지금 ADX 와 구간에 든 날 수");
      const h3 = add(add(t3, "thead"), "tr"); [["종목", "거래일"], ["지금 ADX", "+DI · −DI"], ["주봉 ADX", "구간 · 몇 주째"], ["강한 오름", "날/묶음"], ["강한 내림", "날/묶음"], ["추세 약함", "날/묶음"]].forEach(([a, c]) => { const th = add(h3, "th", a); th.scope = "col"; if (c) add(th, "small", c); });
      const tb3 = add(t3, "tbody"); let diff = false;
      list.forEach(s => { const Q = s === sym ? T : adzTable(books[s].rows, span), tr = add(tb3, "tr"), th = add(tr, "th", s); th.scope = "row"; if (s === sym) tr.dataset.on = "1";
        if (!Q.ok) { add(th, "small", Q.n + "일"); add(tr, "td", "기록 부족", "").colSpan = 5; diff = true; return; }
        if (Q.total !== T.total) diff = true; add(th, "small", Q.total + "일"); const v = add(tr, "td", Q.now.toFixed(1), "num"); add(v, "small", Q.pdi.toFixed(0) + " · " + Q.mdi.toFixed(0));
        { const K = adzWeek(books[s].rows), c = adzWkCell(K), w = add(tr, "td", c.v, K.ok ? "num" : ""); c.sub.forEach(x => add(w, "small", x)); }
        ["up", "dn", "weak"].forEach(k => add(tr, "td", Q[k].idx.length + "/" + Q[k].runs.length, "num")); });
      add(box, "p", "관심종목 목록 순서 그대로이며 순위가 아닙니다." + (diff ? " 거래일 수가 다른 종목은 기록이 짧아 지나온 시기가 다릅니다." : "")
        + " 주봉 ADX 칸 = 위 \"주봉으로 보면\"과 같은 셈(구간 · 그 구간에 이어 머문 주 수), * = 마지막 주가 아직 덜 끝나 주가 끝나면 바뀔 수 있음.");
      if (typeof adcSpan === "function") { const go = add(box, "button", "비교 탭에서 관심종목 전체와 보기", "wbtn"); go.type = "button"; go.id = "chartAdxGo"; go.dataset.n = String(span); }   // 누르면 adxcmp.js 가 비교 탭 "ADX 추세 세기" 표를 같은 기간(1년 · 전체)으로 연다(2026-12-27 18:10)
    }
    add(box, "small", "ADX " + ADZ_N + " = 추세의 세기만 재는 0~100 값(방향은 재지 않음). +DI · −DI = 오름 쪽 · 내림 쪽 움직임의 세기로, 둘 중 큰 쪽이 그 추세의 방향입니다. Wilder 방식으로 셈하며 렌즈 탭 ④ 강도층의 ADX 와 같은 셈입니다. 그날의 값은 그날까지의 고가 · 저가 · 종가만으로 셈합니다. "
      + ADZ_HI + " 이상 = 추세가 강함, " + ADZ_LO + " 이하 = 추세가 약함은 널리 쓰는 관습값으로 고정했으며 이 종목에 맞춰 고른 값이 아닙니다. "
      + "N거래일 뒤 = 그날 종가에서 N거래일 뒤 종가까지의 등락, 크기 = 오르든 내리든 움직인 폭(절댓값)의 가운데 값, 모든 날 = 센 기간의 모든 날에서 같은 N거래일 뒤 등락(견줄 기준). \"오른 비율\" 아래 작은 글씨 = 서로 N거래일 이상 떨어진 날만 남겨 센 비율과 95% 윌슨 구간(" + ADZ_NMIN + "번 이상일 때만). "
      + "ADX 구간은 며칠씩 이어져 나오므로 겹친 날끼리는 서로 독립이 아닙니다. 대기 = 아직 N거래일이 안 지난 날. 저장된 확정 일봉(분할 조정, 배당 미반영) " + R[0].d + " ~ " + R[L].d + " 기준이며 1년 = 최근 252거래일. 기록이 짧아 더 긴 기록으로 셈하는 다른 차트의 ADX 와 값이 조금 다를 수 있습니다. "
      + "주봉 ADX = 월~금 한 주의 고가 · 저가 · 마지막 종가로 같은 ADX " + ADZ_N + " 를 주 단위로 센 값(차트의 \"주봉\"과 같은 봉, 주봉 " + ADZ_WK_NEED + "개 이상일 때). 아직 끝나지 않은 주는 그때까지 저장된 봉으로 세므로 주가 끝나면 값이 바뀔 수 있습니다. "
      + "지난 기록을 센 것일 뿐 앞으로의 방향이나 확률이 아니며, 매수 · 매도 추천이 아닙니다.");
  }
  window.paintChartAdx = paint;
  // 2026-12-27 18:51: 비교 탭 ADX 표의 "차트 탭 ADX 칸에서 보기"(adxcmp.js #cmpAdxChart)가 같은 기간으로 이 칸을 열도록 기간만 바꾼다(1년 · 전체가 아니면 그대로)
  window.adzSetSpan = v => { const n = +v; if (!ADZ_SPANS.some(x => x[1] === n) || n === span) return; span = n; try { localStorage.setItem(KEY, span + "|" + side); } catch (e) { /* 기억만 못 함 */ } try { paint(); } catch (e) { /* 다음에 그릴 때 맞춰짐 */ } };
  if (typeof window.paintChartMon === "function") { const prev = window.paintChartMon; window.paintChartMon = function () { try { prev(); } finally { try { paint(); } catch (e) { /* 이 칸이 실패해도 차트는 그대로 */ } } }; }
})();
