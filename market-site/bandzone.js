// bandzone.js — 차트 탭 "볼린저 밴드 밖에서 끝난 날 뒤 움직임" 칸 (2026-12-22 개발 작업).
// 볼린저 밴드(20일 종가 평균 ± 표준편차 2배, 차트의 밴드와 같은 셈 — app.js bands 와 같은 값)에서 지금 종가가 어디쯤인지,
// 밴드 폭이 그 종목의 예전보다 넓은지 좁은지를 보이고, 종가가 상단 위·하단 아래에서 끝난 날을 찾아
// 그날 종가에서 5·10·20거래일 뒤 종가까지 몇 % 움직였는지를 같은 기간 "모든 날"의 같은 거래일 수 뒤 움직임과 나란히 견준다.
// "상단을 넘으면 되돌아온다 · 하단을 깨면 반등한다"는 흔한 말이 이 종목의 지난 기록에서는 어땠는지를 그대로 세어 보이는 칸이다.
// 그날의 밴드는 그날까지의 종가 20개만으로 셈한다(뒤의 날을 쓰지 않음). 20일·2배는 널리 쓰는 관습값으로 고정이며 결과를 보고 바꾸지 않는다(고정 규칙 7-9).
// 지난 기록을 센 것일 뿐 — 신호·확률·예측·점수·매수·매도 판단을 만들지 않는다. 커넥터·db 는 부르지 않는다. 글자는 textContent 로만 넣는다.
// 2026-12-27 19:51: 관심종목 표 아래 "비교 탭에서 관심종목 전체와 보기" 단추(#chartBdzGo, data-n = 고른 기간) — 누르면 zonecmp.js 가 비교 탭 "RSI · 볼린저 밴드" 표를 같은 기간으로 연다.
// 2026-12-27 19:31: window.bdzSetPick(n, side) — 비교 탭 "RSI · 볼린저 밴드" 표에서 이 칸으로 올 때 기간(252 | 0)과 쪽을 맞춘다(zonecmp.js #cmpZonBdz).
// 2026-12-23: 주봉 볼린저 밴드 한 줄(bdzWeek — 일봉을 월~금 한 주로 묶어(timeframe.js weeklyOf) 같은 20·2배 밴드를 주 단위로 센 값. 주 종가가 20주 밴드의 어디쯤인지·그 구간 몇 주째인지·밴드 폭).
// rsizone.js 다음에 불러온다. bdzRows·bdzBands·bdzDays·bdzRuns·bdzFwd·bdzApart·bdzWilson·bdzSum·bdzTable·bdzWkSnap·bdzWeek 은 node 로 테스트할 수 있다.
const BDZ_N = 20, BDZ_K = 2, BDZ_HS = [5, 10, 20], BDZ_SPANS = [["1년", 252], ["전체", 0]], BDZ_NMIN = 10, BDZ_LIST = 6;   // 표시용 관습값
const bdzRows = rows => (Array.isArray(rows) ? rows : []).filter(x => x && !x.live && typeof x.d === "string" && isFinite(x.c) && x.c > 0);
// 확정 일봉(오래된 날이 앞) → 날마다 {m(20일 평균), up(상단), dn(하단), pb(하단 0 ~ 상단 1 사이 위치), w(밴드 폭 % = (상단 − 하단) ÷ 평균)}. 앞의 19일은 null
// 표준편차는 20개 종가를 20 으로 나눈 값(app.js bands 와 같음). 20일 종가가 모두 같으면(폭 0) pb 는 null
function bdzBands(R, n, k) {
  const N = n || BDZ_N, K = k || BDZ_K, out = R.map(() => null);
  for (let i = N - 1; i < R.length; i++) {
    let s = 0; for (let j = i - N + 1; j <= i; j++) s += R[j].c; const m = s / N;
    let q = 0; for (let j = i - N + 1; j <= i; j++) q += (R[j].c - m) * (R[j].c - m); const sd = Math.sqrt(q / N), up = m + K * sd, dn = m - K * sd;
    out[i] = { m, up, dn, pb: up > dn ? (R[i].c - dn) / (up - dn) : null, w: (up - dn) / m * 100 };
  }
  return out;
}
// side "up" = 종가가 상단보다 위, "dn" = 종가가 하단보다 아래에서 끝난 날의 위치(from 부터). 정확히 선 위에 있는 날은 밖으로 세지 않는다
function bdzDays(R, B, side, from) { const out = []; for (let i = Math.max(0, from || 0); i < R.length; i++) { const b = B[i]; if (!b) continue; if (side === "up" ? R[i].c > b.up : R[i].c < b.dn) out.push(i); } return out; }
// 이어진 날들을 한 묶음으로: [{a(첫 위치), b(마지막 위치), n(거래일 수)}]
function bdzRuns(idx) { const out = []; idx.forEach(i => { const L = out[out.length - 1]; if (L && i === L.b + 1) { L.b = i; L.n++; } else out.push({ a: i, b: i, n: 1 }); }); return out; }
// 고른 날들(idx)의 h 거래일 뒤 등락 %. 아직 h 일이 안 지난 날은 뺀다
function bdzFwd(R, idx, h) { return idx.filter(i => i + h < R.length).map(i => (R[i + h].c / R[i].c - 1) * 100); }
// 서로 겹치지 않게: 앞에서부터 고른 날과 h 거래일 이상 떨어진 날만 남긴다
function bdzApart(idx, h) { const out = []; idx.forEach(i => { if (!out.length || i - out[out.length - 1] >= h) out.push(i); }); return out; }
// 윌슨 95% 구간 [아래, 위](0~1)
function bdzWilson(k, n, z) {
  if (!n) return null; const Z = z || 1.96, p = k / n, d = 1 + Z * Z / n, c = (p + Z * Z / (2 * n)) / d, w = Z * Math.sqrt(p * (1 - p) / n + Z * Z / (4 * n * n)) / d;
  return [Math.max(0, c - w), Math.min(1, c + w)];
}
const bdzMed = a => { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
// 값 목록 → {n, up(오른 수), ratio, med, mean}
function bdzSum(a) { const n = a.length, up = a.filter(v => v > 0).length; return { n, up, ratio: n ? up / n : null, med: bdzMed(a), mean: n ? a.reduce((s, v) => s + v, 0) / n : null }; }
// 한 종목·기간 한 벌. span = 최근 거래일 수(0 = 밴드를 셀 수 있는 날 전부)
function bdzTable(rows, span) {
  const R = bdzRows(rows), first = BDZ_N - 1, L = R.length - 1;
  if (R.length < BDZ_N + 1) return { ok: false, R, n: R.length, need: BDZ_N + 1 };
  const B = bdzBands(R), from = span ? Math.max(first, R.length - span) : first, all = []; for (let i = from; i <= L; i++) all.push(i);
  const now = B[L], ws = all.map(i => B[i].w), wMax = Math.max(...ws), wMin = Math.min(...ws), side = k => {
    const idx = bdzDays(R, B, k, from), runs = bdzRuns(idx), last = idx.length ? idx[idx.length - 1] : null;
    return { idx, runs, last, since: last == null ? null : L - last, after: last == null || last === L ? null : (R[L].c / R[last].c - 1) * 100,
      hs: BDZ_HS.map(h => { const ap = bdzApart(idx.filter(i => i + h < R.length), h), as = bdzSum(bdzFwd(R, ap, h));
        return { h, sp: bdzSum(bdzFwd(R, idx, h)), apart: as, ci: as.n >= BDZ_NMIN ? bdzWilson(as.up, as.n) : null, wait: idx.filter(i => i + h >= R.length).length }; }) };
  };
  return { ok: true, R, B, from, total: all.length, now, zone: R[L].c > now.up ? "up" : R[L].c < now.dn ? "dn" : "in", narrower: ws.slice(0, -1).filter(v => v < now.w).length, wMed: bdzMed(ws), wMax, wMin,
    wMaxD: R[all[ws.indexOf(wMax)]].d, wMinD: R[all[ws.indexOf(wMin)]].d, up: side("up"), dn: side("dn"), base: BDZ_HS.map(h => bdzSum(bdzFwd(R, all, h))) };
}
const BDZ_WK_NEED = BDZ_N;   // 주봉 20개부터(bdzBands 가 값을 내는 가장 짧은 길이 — 일봉 밴드와 같은 조건)
// 주봉(오래된 주가 앞, 저마다 {d, c, days}) → 마지막 주의 주봉 볼린저 밴드 한 벌. c = 그 주 종가, m·up·dn·pb·w = bdzBands 와 같은 뜻(20주 평균·상단·하단·밴드 안 위치·밴드 폭 %),
// zone = "up"(상단 위)|"dn"(하단 아래)|"in", prevPb = 한 주 전 위치(없으면 null), run = 지금 구간에 이어서 머문 주 수(마지막 주 포함), whole = 밴드를 셀 수 있는 첫 주부터 줄곧 그 구간,
// weeks = 밴드를 셀 수 있는 주 수(마지막 주 포함), narrower = 그 앞 주들 가운데 지금보다 밴드 폭이 좁았던 주 수, d = 그 주의 마지막 거래일, days = 그 주의 거래일 수
function bdzWkSnap(W) {
  if (!Array.isArray(W) || W.length < BDZ_WK_NEED) return null;
  const B = bdzBands(W), L = W.length - 1, b = B[L], first = BDZ_N - 1; if (!b) return null;
  const zone = i => (W[i].c > B[i].up ? "up" : W[i].c < B[i].dn ? "dn" : "in"), z = zone(L);
  let run = 1; for (let i = L - 1; i >= first && zone(i) === z; i--) run++;
  let narrower = 0; for (let i = first; i < L; i++) if (B[i].w < b.w) narrower++;
  return { c: W[L].c, m: b.m, up: b.up, dn: b.dn, pb: b.pb, w: b.w, zone: z, prevPb: L - 1 >= first ? B[L - 1].pb : null, run, whole: run === L - first + 1, weeks: L - first + 1, narrower, d: W[L].d, days: W[L].days };
}
// 일봉 rows → 주봉 볼린저 밴드. wf = 일봉을 주봉으로 묶는 함수(없으면 timeframe.js 의 weeklyOf). now = 저장된 마지막 주까지, done = 끝난 주까지만 센 값
// partial = 마지막 주가 아직 덜 끝났을 수 있음(거래일 5일 미만이고 마지막 거래일이 금요일 전 — rsizone.js rszWeek · macdx.js mcxWeek 와 같은 판정)
function bdzWeek(rows, wf) {
  const R = bdzRows(rows), f = typeof wf === "function" ? wf : typeof weeklyOf === "function" ? weeklyOf : null;
  if (!f) return { ok: false, why: "nofn", n: 0, need: BDZ_WK_NEED, partial: false };
  const W = f(R), n = W.length, last = n ? W[n - 1] : null, partial = !!last && last.days < 5 && new Date(last.d + "T00:00:00Z").getUTCDay() < 5, now = bdzWkSnap(W);
  if (!now) return { ok: false, why: "short", n, need: BDZ_WK_NEED, partial };
  return { ok: true, n, need: BDZ_WK_NEED, partial, now, done: partial ? bdzWkSnap(W.slice(0, -1)) : now };
}
if (typeof module !== "undefined") module.exports = { BDZ_WK_NEED, bdzWkSnap, bdzWeek, BDZ_N, BDZ_K, BDZ_HS, BDZ_NMIN, bdzRows, bdzBands, bdzDays, bdzRuns, bdzFwd, bdzApart, bdzWilson, bdzMed, bdzSum, bdzTable };

if (typeof document !== "undefined" && typeof window !== "undefined") (function () {
  const KEY = "chart-bdz"; let span = 252, side = "up";
  try { const t = localStorage.getItem(KEY), v = /^\d+\|(up|dn)$/.test(t || "") ? t.split("|") : []; if (BDZ_SPANS.some(x => String(x[1]) === v[0])) span = +v[0]; if (v[1]) side = v[1]; } catch (e) { /* 기본 1년 · 상단 위 */ }
  const pct = v => (v == null ? "–" : (Math.abs(v) < 0.05 ? "" : v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(1) + "%");
  const tone = v => (v == null || Math.abs(v) < 0.05 ? "" : v > 0 ? "up" : "down"), ymd = d => d.slice(2).replace(/-/g, "/"), per = r => (r == null ? "–" : Math.round(r * 100) + "%");
  const usd = v => "$" + v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const add = (to, tag, text, c) => { const x = document.createElement(tag); if (c) x.className = c; if (text != null) x.textContent = text; to.appendChild(x); return x; };
  const SIDES = [["상단 위에서 끝난 날", "up"], ["하단 아래에서 끝난 날", "dn"]];
  // 지금 위치를 말로: 밴드 안이면 "하단에서 62% 지점", 밖이면 "상단 위"·"하단 아래"
  const where = (zone, pb) => (zone === "up" ? "상단 위" : zone === "dn" ? "하단 아래" : pb == null ? "밴드 폭 0" : "밴드 안 " + Math.round(pb * 100) + "%");
  function make() {
    const st = document.createElement("style"), B = "#chartBdz";
    st.textContent = B + "{align-items:stretch}" + B + " .wbtn{align-self:flex-start}" + B + " .bdzbig{font-size:15px;color:var(--ink);font-weight:500}" + B + " .bdzsegs{display:flex;flex-wrap:wrap;gap:8px}" + B + " .seg{align-self:flex-start;background:var(--bg);flex-wrap:wrap}" + B + " .seg button{min-height:40px;padding:6px 12px}"
      + B + " .bdzbar{position:relative;height:14px;border-radius:7px;margin:14px 0 32px;background:linear-gradient(to right,rgba(127,178,255,.32) 0 15%,var(--bg) 15% 85%,rgba(127,178,255,.32) 85% 100%);border:1px solid var(--line)}"
      + B + " .bdzbar i{position:absolute;top:-5px;bottom:-5px;width:3px;margin-left:-1.5px;border-radius:2px;background:var(--ink)}" + B + " .bdzbar span{position:absolute;top:17px;font-size:10.5px;line-height:1.3;color:var(--muted);transform:translateX(-50%);text-align:center;white-space:nowrap}"
      + B + " .bdzh{font-size:13px;color:var(--ink);font-weight:600;margin-top:6px}" + B + " table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:12.5px;margin:4px 0}" + B + " th," + B + " td{padding:7px 2px;text-align:right;border-bottom:1px solid var(--line);font-weight:500;vertical-align:top;overflow-wrap:anywhere}"
      + B + " thead th{font-size:11.5px;color:var(--soft)}" + B + " th:first-child{text-align:left;width:22%}" + B + " td small," + B + " th small{display:block;font-family:var(--body);font-size:10.5px;font-weight:400;color:var(--muted);line-height:1.35}" + B + " td.bdzm{font-weight:600}"
      + B + " tr[data-on] th{color:var(--ink);font-weight:700}" + B + " details summary{min-height:40px;display:flex;align-items:center;cursor:pointer;color:var(--soft)}" + B + " details summary::before{content:\"▸\";margin-right:6px}" + B + " details[open] summary::before{content:\"▾\"}";
    document.head.appendChild(st);
    const box = document.createElement("section"); box.id = "chartBdz"; box.className = "cdd"; box.setAttribute("aria-label", "볼린저 밴드 밖에서 끝난 날 뒤 움직임");
    box.addEventListener("click", e => {
      const n = e.target.closest("button[data-bdzn]"), s = e.target.closest("button[data-bdzs]"); if (!n && !s) return;
      if (n) span = +n.dataset.bdzn; else side = s.dataset.bdzs;
      try { localStorage.setItem(KEY, span + "|" + side); } catch (x) { /* 기억만 못 함 */ }
      paint(); const f = box.querySelector(n ? '[data-bdzn="' + span + '"]' : '[data-bdzs="' + side + '"]'); if (f) f.focus({ preventScroll: true });
    });
    return box;
  }
  const segOf = (to, label, list, cur, key) => { const g = add(to, "div", null, "seg"); g.setAttribute("role", "group"); g.setAttribute("aria-label", label);
    list.forEach(([t, v]) => { const x = add(g, "button", t); x.type = "button"; x.dataset[key] = String(v); x.setAttribute("aria-pressed", String(v === cur)); }); };
  function paint() {
    if (typeof books === "undefined" || typeof state === "undefined") return;
    const after = ["chartRsz", "chartWky", "chartDrg", "chartVrl", "chartRsl", "chartBst", "chartDfp", "chartEcm", "chartRch", "chartDsp", "chartLev", "chartHold", "chartHil", "chartDd"].map(i => document.getElementById(i)).find(Boolean); if (!after || !after.parentNode) return;
    const box = document.getElementById("chartBdz") || make(); if (after.nextElementSibling !== box) after.after(box);
    const sym = state.sym, b = sym ? books[sym] : null; if (!b || !b.rows) { box.hidden = true; box.textContent = ""; return; }
    const T = bdzTable(b.rows, span); box.hidden = false; box.textContent = ""; add(box, "b", "볼린저 밴드 밖에서 끝난 날 뒤 · " + sym);
    if (!T.ok) { add(box, "p", "기록이 모자랍니다", "bdzbig"); add(box, "p", "저장 일봉이 " + T.n + "일뿐이라 " + BDZ_N + "일 밴드를 아직 셀 수 없습니다(" + T.need + "일 이상일 때 셉니다).", "cddw"); return; }
    const R = T.R, L = R.length - 1, N = T.now, c = R[L].c;
    const big = add(box, "p", "지금 종가는 ", "bdzbig"); add(big, "span", T.zone === "in" ? (N.pb == null ? "밴드 폭 0" : "밴드 안") : where(T.zone), "num");
    if (T.zone === "in" && N.pb != null) big.appendChild(document.createTextNode(" · 하단에서 상단까지의 " + Math.round(N.pb * 100) + "% 지점"));
    else if (T.zone === "up") big.appendChild(document.createTextNode(" · 상단보다 " + pct((c / N.up - 1) * 100)));
    else if (T.zone === "dn") big.appendChild(document.createTextNode(" · 하단보다 " + pct((c / N.dn - 1) * 100)));
    const bar = add(box, "div", null, "bdzbar"), pos = N.pb == null ? 50 : Math.max(1.5, Math.min(98.5, 15 + N.pb * 70)); bar.setAttribute("role", "img");
    bar.setAttribute("aria-label", "하단 " + usd(N.dn) + ", 20일 평균 " + usd(N.m) + ", 상단 " + usd(N.up) + " 사이에서 지금 종가 " + usd(c)); add(bar, "i").style.left = pos.toFixed(1) + "%";
    [[15, "하단", N.dn], [50, "20일 평균", N.m], [85, "상단", N.up]].forEach(([x, t, v]) => { const s = add(bar, "span", t); s.style.left = x + "%"; s.appendChild(document.createElement("br")); s.appendChild(document.createTextNode(usd(v))); });
    add(box, "p", ymd(R[L].d) + " 종가 " + usd(c) + " 기준. 밴드 폭(상단 − 하단, 20일 평균 대비) " + N.w.toFixed(1) + "% — " + (span && T.total === span ? "최근 1년" : span ? "저장된 기록 전체(1년보다 짧음)" : "저장된 전체") + "(" + ymd(R[T.from].d) + " ~ " + ymd(R[L].d) + ", " + T.total + "거래일) 가운데 지금보다 폭이 좁았던 날은 " + T.narrower + "/" + (T.total - 1) + "일, 가운데 값 " + T.wMed.toFixed(1)
      + "%, 가장 넓었던 날 " + ymd(T.wMaxD) + " " + T.wMax.toFixed(1) + "% · 가장 좁았던 날 " + ymd(T.wMinD) + " " + T.wMin.toFixed(1) + "%.");
    { const K = bdzWeek(b.rows), wk = add(box, "p", null, "cddn"); wk.id = "chartBdzWk";
      if (!K.ok) wk.textContent = "주봉으로 보면 — " + (K.why === "nofn" ? "주봉을 만들지 못해 셀 수 없습니다." : "저장된 주봉이 " + K.n + "개뿐이라 " + BDZ_N + "주 밴드는 아직 셀 수 없습니다(" + K.need + "주부터).");
      else { const W = K.now, ws = (z, pb) => (z === "up" ? "상단 위" : z === "dn" ? "하단 아래" : pb == null ? "밴드 폭 0" : "밴드 안 " + Math.round(pb * 100) + "%"), zn = z => (z === "up" ? "상단 위" : z === "dn" ? "하단 아래" : "밴드 안");
        wk.appendChild(document.createTextNode("주봉으로 보면 — " + BDZ_N + "주 밴드에서 주 종가는 ")); add(wk, "span", ws(W.zone, W.pb), "num");
        wk.appendChild(document.createTextNode((W.zone === "up" ? "(상단보다 " + pct((W.c / W.up - 1) * 100) + ")" : W.zone === "dn" ? "(하단보다 " + pct((W.c / W.dn - 1) * 100) + ")" : "") + " · 하단 " + usd(W.dn) + " · " + BDZ_N + "주 평균 " + usd(W.m) + " · 상단 " + usd(W.up)
          + "(" + ymd(W.d) + "에 끝난 주" + (W.prevPb == null ? "" : ", 한 주 전 위치 " + Math.round(W.prevPb * 100) + "%") + ") · " + (W.whole ? "셀 수 있는 " + W.run + "주 내내 " + zn(W.zone) : zn(W.zone) + " " + W.run + "주째") + ". "
          + "주봉 밴드 폭 " + W.w.toFixed(1) + "%" + (W.weeks > 1 ? " — 앞선 " + (W.weeks - 1) + "주 가운데 지금보다 좁았던 주 " + W.narrower + "주. " : ". ")
          + (K.partial ? "이 주는 아직 덜 끝났을 수 있어(" + W.days + "거래일) 주가 끝나면 값이 바뀔 수 있습니다" + (K.done ? " — 끝난 주까지만 세면 " + ws(K.done.zone, K.done.pb) + ". " : ". ") : "")
          + (W.zone === T.zone ? "일봉 밴드(" + where(T.zone, N.pb) + ")와 같은 구간입니다." : "일봉 밴드에서는 " + where(T.zone, N.pb) + "로 주봉과 구간이 다릅니다."))); } }
    const cnt = k => T[k].idx.length + "일(" + T[k].runs.length + "묶음)", out = T.up.idx.length + T.dn.idx.length;
    add(box, "p", "종가가 상단 위에서 끝난 날 " + cnt("up") + " · 하단 아래에서 끝난 날 " + cnt("dn") + " — 합쳐 " + T.total + "거래일의 " + (out / T.total * 100).toFixed(1) + "%. 묶음 = 그런 날이 하루도 끊기지 않고 이어진 덩어리.");
    const w = add(box, "div", null, "bdzsegs"); segOf(w, "센 기간", BDZ_SPANS, span, "bdzn"); segOf(w, "밴드의 어느 쪽", SIDES, side, "bdzs");
    const Z = T[side], lab = side === "up" ? "상단 위에서 끝난 날" : "하단 아래에서 끝난 날", edge = i => (side === "up" ? T.B[i].up : T.B[i].dn);
    if (!Z.idx.length) add(box, "p", "이 기간에는 종가가 " + lab + "이 없었습니다. 견줄 기록이 없어 아래에는 모든 날의 움직임만 적습니다.", "cddw");
    else add(box, "p", "가장 최근 " + lab + ": " + ymd(R[Z.last].d) + " (종가 " + usd(R[Z.last].c) + ", " + (side === "up" ? "상단 " : "하단 ") + usd(edge(Z.last)) + ")" + (Z.since ? " — 그 뒤 " + Z.since + "거래일 동안 " + pct(Z.after) + "(" + ymd(R[L].d) + " 종가까지)." : " — 마지막 거래일입니다."), "cddn");
    const t = add(box, "table"); t.setAttribute("aria-label", lab + "과 모든 날의 며칠 뒤 등락");
    const hr = add(add(t, "thead"), "tr"); [["뒤", ""], [side === "up" ? "상단 위인 날" : "하단 아래인 날", "가운데 값"], ["오른 비율", "겹침 없이"], ["모든 날", "가운데 · 오른"]].forEach(([a, s]) => { const th = add(hr, "th", a); th.scope = "col"; if (s) add(th, "small", s); });
    const tb = add(t, "tbody");
    Z.hs.forEach((x, j) => {
      const tr = add(tb, "tr"), th = add(tr, "th", x.h + "거래일"); th.scope = "row"; add(th, "small", x.sp.n + "번" + (x.wait ? " · 대기 " + x.wait : ""));
      const a = add(tr, "td", pct(x.sp.med), "num bdzm " + tone(x.sp.med)); add(a, "small", x.sp.n ? "평균 " + pct(x.sp.mean) : "기록 없음");
      const r = add(tr, "td", per(x.sp.ratio), "num"); add(r, "small", !x.sp.n ? "" : x.apart.n < BDZ_NMIN ? "표본 부족(" + x.apart.n + "번)" : per(x.apart.ratio) + " (" + per(x.ci[0]) + "~" + per(x.ci[1]) + ")");
      const base = T.base[j], d = add(tr, "td", pct(base.med), "num " + tone(base.med)); add(d, "small", "오른 " + per(base.ratio) + " · " + base.n + "번");
    });
    const few = Z.hs.filter(x => x.sp.n && x.apart.n < BDZ_NMIN);
    if (few.length) add(box, "p", few.map(x => x.h + "거래일").join("·") + "은 서로 겹치지 않는 날이 " + BDZ_NMIN + "번이 안 돼 구간을 계산하지 않았습니다(표본 부족). 이 표만으로 높다·낮다를 말하기 어렵습니다.", "cddw");
    if (Z.idx.length) {
      const dt = add(box, "details"); add(dt, "summary", "최근 묶음 (" + Math.min(BDZ_LIST, Z.runs.length) + "개)");
      const t2 = add(dt, "table"); t2.setAttribute("aria-label", "최근 " + lab + " 묶음");
      const h2 = add(add(t2, "thead"), "tr"); [["첫날", "이어진 날"], [side === "up" ? "상단보다 가장 위" : "하단보다 가장 아래", "종가 기준"], ["첫날 뒤 5일", ""], ["첫날 뒤 20일", ""]].forEach(([a, s]) => { const th = add(h2, "th", a); th.scope = "col"; if (s) add(th, "small", s); });
      const tb2 = add(t2, "tbody");
      Z.runs.slice(-BDZ_LIST).reverse().forEach(u => { const tr = add(tb2, "tr"), th = add(tr, "th", ymd(R[u.a].d), "num"); th.scope = "row"; add(th, "small", u.n + "거래일"); let ex = 0; for (let i = u.a; i <= u.b; i++) { const g = (R[i].c / edge(i) - 1) * 100; ex = side === "up" ? Math.max(ex, g) : Math.min(ex, g); }
        add(tr, "td", pct(ex), "num"); [5, 20].forEach(h => { const f = u.a + h < R.length ? (R[u.a + h].c / R[u.a].c - 1) * 100 : null; add(tr, "td", f == null ? "아직" : pct(f), "num " + tone(f)); }); });
    }
    const list = typeof stripOrder === "function" ? stripOrder().filter(s => books[s] && books[s].rows) : [];
    if (list.length > 1) {
      add(box, "p", "관심종목을 같은 기간으로 세면", "bdzh"); const t3 = add(box, "table"); t3.setAttribute("aria-label", "관심종목마다 지금 밴드 안 위치와 밴드 밖에서 끝난 날 수");
      const h3 = add(add(t3, "thead"), "tr"); [["종목", "거래일"], ["지금 위치", "밴드 폭"], ["상단 위", "날 · 묶음"], ["하단 아래", "날 · 묶음"]].forEach(([a, s]) => { const th = add(h3, "th", a); th.scope = "col"; if (s) add(th, "small", s); });
      const tb3 = add(t3, "tbody"); let diff = false;
      list.forEach(s => { const Q = s === sym ? T : bdzTable(books[s].rows, span), tr = add(tb3, "tr"), th = add(tr, "th", s); th.scope = "row"; if (s === sym) tr.dataset.on = "1";
        if (!Q.ok) { add(th, "small", Q.n + "일"); add(tr, "td", "기록 부족", "").colSpan = 3; diff = true; return; }
        if (Q.total !== T.total) diff = true; add(th, "small", Q.total + "일"); const p = add(tr, "td", where(Q.zone, Q.now.pb).replace("밴드 안 ", ""), Q.zone === "in" ? "num" : ""); add(p, "small", "폭 " + Q.now.w.toFixed(1) + "%");
        ["up", "dn"].forEach(k => add(tr, "td", Q[k].idx.length + " · " + Q[k].runs.length, "num")); });
      add(box, "p", "지금 위치의 % = 하단(0%)에서 상단(100%)까지 가운데 종가가 있는 곳. 관심종목 목록 순서 그대로이며 순위가 아닙니다." + (diff ? " 거래일 수가 다른 종목은 기록이 짧아 지나온 시기가 다릅니다." : ""));
      if (typeof zncFromChart === "function") { const go = add(box, "button", "비교 탭에서 관심종목 전체와 보기", "wbtn"); go.type = "button"; go.id = "chartBdzGo"; go.dataset.n = String(span); }   // 누르면 zonecmp.js 가 비교 탭 "RSI · 볼린저 밴드" 표를 같은 기간(1년 · 전체) · 밴드 안 위치 높은 순으로 연다(2026-12-27 19:51)
    }
    add(box, "small", "볼린저 밴드 = 최근 " + BDZ_N + "거래일 종가의 평균(가운데 선)에서 위아래로 표준편차의 " + BDZ_K + "배만큼 떨어진 두 선(차트의 \"볼린저 밴드\"와 같은 셈). 그날의 밴드는 그날까지의 종가만으로 셈합니다. " + BDZ_N + "일·" + BDZ_K + "배는 널리 쓰는 관습값으로 고정했으며 이 종목에 맞춰 고른 값이 아닙니다. "
      + "밴드 폭 = (상단 − 하단) ÷ 20일 평균 — 최근 20일 종가가 출렁일수록 넓어집니다. N거래일 뒤 = 그날 종가에서 N거래일 뒤 종가까지의 등락, 모든 날 = 센 기간의 모든 날에서 같은 N거래일 뒤 등락(견줄 기준). "
      + "\"오른 비율\" 아래 작은 글씨 = 서로 N거래일 이상 떨어진 날만 남겨 센 비율과 95% 윌슨 구간(" + BDZ_NMIN + "번 이상일 때만). 밴드 밖에서 끝난 날은 며칠씩 이어져 나오므로 겹친 날끼리는 서로 독립이 아닙니다. 대기 = 아직 N거래일이 안 지난 날. "
      + "주봉 밴드 = 일봉을 월~금 한 주로 묶은 주 종가 " + BDZ_N + "개로 같은 방식으로 센 밴드이며 기간 버튼(1년·전체)과 상관없이 저장된 기록 전체로 셉니다(기록이 짧아 다른 차트의 주봉 밴드와 주 수가 다를 수 있음). 장중에만 밴드를 넘고 종가는 안에서 끝난 날은 세지 않았습니다. 저장된 확정 일봉(분할 조정, 배당 미반영) " + R[0].d + " ~ " + R[L].d + " 기준이며 1년 = 최근 252거래일. "
      + "지난 기록을 센 것일 뿐 앞으로의 방향이나 확률이 아니며, 매수·매도 추천이 아닙니다.");
  }
  window.paintChartBdz = paint;
  // 2026-12-27 19:31: 비교 탭 "RSI · 볼린저 밴드" 표의 "차트 탭에서 자세히"(zonecmp.js #cmpZonBdz)가 같은 기간으로 이 칸을 열도록 기간(252 | 0)과, 주면 쪽("up" | "dn")을 바꾼다(둘 다 같으면 그대로)
  window.bdzSetPick = (v, w) => { const n = +v, k = w === "up" || w === "dn" ? w : side; if (!BDZ_SPANS.some(x => x[1] === n) || (n === span && k === side)) return; span = n; side = k;
    try { localStorage.setItem(KEY, span + "|" + side); } catch (e) { /* 기억만 못 함 */ } try { paint(); } catch (e) { /* 다음에 그릴 때 맞춰짐 */ } };
  if (typeof window.paintChartMon === "function") { const prev = window.paintChartMon; window.paintChartMon = function () { try { prev(); } finally { try { paint(); } catch (e) { /* 이 칸이 실패해도 차트는 그대로 */ } } }; }
})();
