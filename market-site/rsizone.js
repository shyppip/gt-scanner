// rsizone.js — 차트 탭 "RSI 가 높았던 날 · 낮았던 날 뒤 움직임" 칸 (2026-12-22 개발 작업).
// RSI 14(차트의 RSI 와 같은 Wilder 방식, app.js rsi14 와 같은 값)가 70 이상이었던 날·30 이하였던 날을 찾고,
// 그날 종가에서 5·10·20거래일 뒤 종가까지 몇 % 움직였는지를 같은 기간 "모든 날"의 같은 거래일 수 뒤 움직임과 나란히 견준다.
// "70 넘으면 내린다 · 30 밑이면 오른다"는 흔한 말이 이 종목의 지난 기록에서는 어땠는지를 그대로 세어 보이는 칸이다.
// 그날의 RSI 는 그날까지의 종가만으로 셈한다(뒤의 날을 쓰지 않음). 70·30 은 널리 쓰는 관습값으로 고정이며 결과를 보고 바꾸지 않는다(고정 규칙 7-9).
// 지난 기록을 센 것일 뿐 — 신호·확률·예측·점수·매수·매도 판단을 만들지 않는다. 커넥터·db 는 부르지 않는다. 글자는 textContent 로만 넣는다.
// 2026-12-27 19:31: window.rszSetPick(n, side) — 비교 탭 "RSI · 볼린저 밴드" 표에서 이 칸으로 올 때 기간(252 | 0)과 쪽을 맞춘다(zonecmp.js #cmpZonRsz).
// 2026-12-27 19:51: 관심종목 표 아래 "비교 탭에서 관심종목 전체와 보기" 단추(#chartRszGo, data-n = 고른 기간) — 누르면 zonecmp.js 가 비교 탭 "RSI · 볼린저 밴드" 표를 같은 기간으로 연다(macdx.js #chartMcxGo 와 같은 방식).
// 2026-12-23: 주봉 RSI 한 줄과 관심종목 표 "주봉 RSI" 칸(rszWeek — 일봉을 월~금 한 주로 묶어(timeframe.js weeklyOf) 같은 RSI 14 를 주 단위로 센 값).
// weekret.js 다음에 불러온다. rszRows·rszRsi·rszDays·rszRuns·rszFwd·rszApart·rszWilson·rszSum·rszTable·rszZone·rszWkSnap·rszWeek 은 node 로 테스트할 수 있다.
const RSZ_N = 14, RSZ_HI = 70, RSZ_LO = 30, RSZ_HS = [5, 10, 20], RSZ_SPANS = [["1년", 252], ["전체", 0]], RSZ_NMIN = 10, RSZ_LIST = 6;   // 표시용 관습값
const rszRows = rows => (Array.isArray(rows) ? rows : []).filter(x => x && !x.live && typeof x.d === "string" && isFinite(x.c) && x.c > 0);
// 확정 일봉(오래된 날이 앞) → 날마다 RSI 14(Wilder). 앞의 14일은 null. 일봉이 16일보다 적으면 모두 null (app.js rsi14 와 같은 셈)
function rszRsi(R, n) {
  const N = n || RSZ_N, out = R.map(() => null); if (R.length < N + 2) return out; let g = 0, l = 0;
  for (let i = 1; i <= N; i++) { const d = R[i].c - R[i - 1].c; if (d > 0) g += d; else l -= d; } g /= N; l /= N;
  out[N] = l === 0 ? 100 : 100 - 100 / (1 + g / l);
  for (let i = N + 1; i < R.length; i++) { const d = R[i].c - R[i - 1].c; g = (g * (N - 1) + Math.max(d, 0)) / N; l = (l * (N - 1) + Math.max(-d, 0)) / N; out[i] = l === 0 ? 100 : 100 - 100 / (1 + g / l); }
  return out;
}
// side "hi" = RSI 가 RSZ_HI 이상, "lo" = RSZ_LO 이하인 날의 위치(from 부터)
function rszDays(S, side, from) { const out = []; for (let i = Math.max(0, from || 0); i < S.length; i++) { const v = S[i]; if (v == null) continue; if (side === "hi" ? v >= RSZ_HI : v <= RSZ_LO) out.push(i); } return out; }
// 이어진 날들을 한 묶음으로: [{a(첫 위치), b(마지막 위치), n(거래일 수)}]
function rszRuns(idx) { const out = []; idx.forEach(i => { const L = out[out.length - 1]; if (L && i === L.b + 1) { L.b = i; L.n++; } else out.push({ a: i, b: i, n: 1 }); }); return out; }
// 고른 날들(idx)의 h 거래일 뒤 등락 %. 아직 h 일이 안 지난 날은 뺀다
function rszFwd(R, idx, h) { return idx.filter(i => i + h < R.length).map(i => (R[i + h].c / R[i].c - 1) * 100); }
// 서로 겹치지 않게: 앞에서부터 고른 날과 h 거래일 이상 떨어진 날만 남긴다
function rszApart(idx, h) { const out = []; idx.forEach(i => { if (!out.length || i - out[out.length - 1] >= h) out.push(i); }); return out; }
// 윌슨 95% 구간 [아래, 위](0~1)
function rszWilson(k, n, z) {
  if (!n) return null; const Z = z || 1.96, p = k / n, d = 1 + Z * Z / n, c = (p + Z * Z / (2 * n)) / d, w = Z * Math.sqrt(p * (1 - p) / n + Z * Z / (4 * n * n)) / d;
  return [Math.max(0, c - w), Math.min(1, c + w)];
}
const rszMed = a => { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
// 값 목록 → {n, up(오른 수), ratio, med, mean}
function rszSum(a) { const n = a.length, up = a.filter(v => v > 0).length; return { n, up, ratio: n ? up / n : null, med: rszMed(a), mean: n ? a.reduce((s, v) => s + v, 0) / n : null }; }
// 한 종목·기간 한 벌. span = 최근 거래일 수(0 = RSI 를 셀 수 있는 날 전부). RSI 자체는 늘 저장된 첫날부터 이어 셈한다
function rszTable(rows, span) {
  const R = rszRows(rows), S = rszRsi(R), first = RSZ_N, from = span ? Math.max(first, R.length - span) : first, L = R.length - 1;
  if (R.length < RSZ_N + 2) return { ok: false, R, n: R.length, need: RSZ_N + 2 };
  const all = []; for (let i = from; i <= L; i++) all.push(i);
  const vals = all.map(i => S[i]), now = S[L], side = k => {
    const idx = rszDays(S, k, from), runs = rszRuns(idx), last = idx.length ? idx[idx.length - 1] : null;
    return { idx, runs, last, since: last == null ? null : L - last, after: last == null || last === L ? null : (R[L].c / R[last].c - 1) * 100,
      hs: RSZ_HS.map(h => { const ap = rszApart(idx.filter(i => i + h < R.length), h), as = rszSum(rszFwd(R, ap, h));
        return { h, sp: rszSum(rszFwd(R, idx, h)), apart: as, ci: as.n >= RSZ_NMIN ? rszWilson(as.up, as.n) : null, wait: idx.filter(i => i + h >= R.length).length }; }) };
  };
  return { ok: true, R, S, from, total: all.length, now, zone: now >= RSZ_HI ? "hi" : now <= RSZ_LO ? "lo" : "mid", below: vals.slice(0, -1).filter(v => v < now).length, med: rszMed(vals), max: Math.max(...vals), min: Math.min(...vals),
    maxD: R[all[vals.indexOf(Math.max(...vals))]].d, minD: R[all[vals.indexOf(Math.min(...vals))]].d, hi: side("hi"), lo: side("lo"), base: RSZ_HS.map(h => rszSum(rszFwd(R, all, h))) };
}
// RSI 값 → 구간 이름("hi" = RSZ_HI 이상, "lo" = RSZ_LO 이하, "mid" = 그 사이, 값이 없으면 null). 일봉 칸의 구간 나눔과 같은 경계
function rszZone(v) { return v == null || !isFinite(v) ? null : v >= RSZ_HI ? "hi" : v <= RSZ_LO ? "lo" : "mid"; }
const RSZ_WK_NEED = RSZ_N + 2;   // 주봉 16개부터(rszRsi 가 값을 내는 가장 짧은 길이 — 일봉과 같은 조건)
// 주봉(오래된 주가 앞, 저마다 {d, c, days}) → 마지막 주의 주봉 RSI 한 벌. v = 값, zone = 구간, prev = 한 주 전 값(없으면 null),
// run = 지금 구간에 이어서 머문 주 수(마지막 주 포함), whole = RSI 를 셀 수 있는 첫 주부터 줄곧 그 구간이었음, d = 그 주의 마지막 거래일, days = 그 주의 거래일 수
function rszWkSnap(W) {
  if (!Array.isArray(W) || W.length < RSZ_WK_NEED) return null;
  const S = rszRsi(W), L = W.length - 1, v = S[L], z = rszZone(v); if (z == null) return null;
  let run = 1; for (let i = L - 1; i >= RSZ_N && rszZone(S[i]) === z; i--) run++;
  return { v, zone: z, prev: S[L - 1], run, whole: run === L - RSZ_N + 1, d: W[L].d, days: W[L].days };
}
// 일봉 rows → 주봉 RSI. wf = 일봉을 주봉으로 묶는 함수(없으면 timeframe.js 의 weeklyOf). now = 저장된 마지막 주까지, done = 끝난 주까지만 센 값
// partial = 마지막 주가 아직 덜 끝났을 수 있음(거래일 5일 미만이고 마지막 거래일이 금요일 전 — macdx.js mcxWeek 와 같은 판정)
function rszWeek(rows, wf) {
  const R = rszRows(rows), f = typeof wf === "function" ? wf : typeof weeklyOf === "function" ? weeklyOf : null;
  if (!f) return { ok: false, why: "nofn", n: 0, need: RSZ_WK_NEED, partial: false };
  const W = f(R), n = W.length, last = n ? W[n - 1] : null, partial = !!last && last.days < 5 && new Date(last.d + "T00:00:00Z").getUTCDay() < 5, now = rszWkSnap(W);
  if (!now) return { ok: false, why: "short", n, need: RSZ_WK_NEED, partial };
  return { ok: true, n, need: RSZ_WK_NEED, partial, now, done: partial ? rszWkSnap(W.slice(0, -1)) : now };
}
if (typeof module !== "undefined") module.exports = { RSZ_WK_NEED, rszZone, rszWkSnap, rszWeek, RSZ_N, RSZ_HI, RSZ_LO, RSZ_HS, rszRows, rszRsi, rszDays, rszRuns, rszFwd, rszApart, rszWilson, rszMed, rszSum, rszTable };

if (typeof document !== "undefined" && typeof window !== "undefined") (function () {
  const KEY = "chart-rsz"; let span = 252, side = "hi";
  try { const t = localStorage.getItem(KEY), v = /^\d+\|(hi|lo)$/.test(t || "") ? t.split("|") : []; if (RSZ_SPANS.some(x => String(x[1]) === v[0])) span = +v[0]; if (v[1]) side = v[1]; } catch (e) { /* 기본 1년 · 70 이상 */ }
  const pct = v => (v == null ? "–" : (Math.abs(v) < 0.05 ? "" : v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(1) + "%");
  const tone = v => (v == null || Math.abs(v) < 0.05 ? "" : v > 0 ? "up" : "down"), ymd = d => d.slice(2).replace(/-/g, "/"), per = r => (r == null ? "–" : Math.round(r * 100) + "%");
  const add = (to, tag, text, c) => { const x = document.createElement(tag); if (c) x.className = c; if (text != null) x.textContent = text; to.appendChild(x); return x; };
  const SIDES = [[RSZ_HI + " 이상인 날", "hi"], [RSZ_LO + " 이하인 날", "lo"]], zoneName = z => (z === "hi" ? RSZ_HI + " 이상(높은 쪽)" : z === "lo" ? RSZ_LO + " 이하(낮은 쪽)" : RSZ_LO + "~" + RSZ_HI + " 사이");
  function make() {
    const st = document.createElement("style"), B = "#chartRsz";
    st.textContent = B + "{align-items:stretch}" + B + " .wbtn{align-self:flex-start}" + B + " .rszbig{font-size:15px;color:var(--ink);font-weight:500}" + B + " .rszsegs{display:flex;flex-wrap:wrap;gap:8px}" + B + " .seg{align-self:flex-start;background:var(--bg);flex-wrap:wrap}" + B + " .seg button{min-height:40px;padding:6px 12px}"
      + B + " .rszbar{position:relative;height:14px;border-radius:7px;margin:14px 0 18px;background:linear-gradient(to right,rgba(127,178,255,.32) 0 30%,var(--bg) 30% 70%,rgba(127,178,255,.32) 70% 100%);border:1px solid var(--line)}"
      + B + " .rszbar i{position:absolute;top:-5px;bottom:-5px;width:3px;margin-left:-1.5px;border-radius:2px;background:var(--ink)}" + B + " .rszbar span{position:absolute;top:17px;font-size:10.5px;color:var(--muted);transform:translateX(-50%)}"
      + B + " .rszh{font-size:13px;color:var(--ink);font-weight:600;margin-top:6px}" + B + " table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:12.5px;margin:4px 0}" + B + " th," + B + " td{padding:7px 2px;text-align:right;border-bottom:1px solid var(--line);font-weight:500;vertical-align:top;overflow-wrap:anywhere}"
      + B + " thead th{font-size:11.5px;color:var(--soft)}" + B + " th:first-child{text-align:left;width:22%}" + B + " td small," + B + " th small{display:block;font-family:var(--body);font-size:10.5px;font-weight:400;color:var(--muted);line-height:1.35}" + B + " td.rszm{font-weight:600}"
      + B + " tr[data-on] th{color:var(--ink);font-weight:700}" + B + " details summary{min-height:40px;display:flex;align-items:center;cursor:pointer;color:var(--soft)}" + B + " details summary::before{content:\"▸\";margin-right:6px}" + B + " details[open] summary::before{content:\"▾\"}";
    document.head.appendChild(st);
    const box = document.createElement("section"); box.id = "chartRsz"; box.className = "cdd"; box.setAttribute("aria-label", "RSI 가 높았던 날 · 낮았던 날 뒤 움직임");
    box.addEventListener("click", e => {
      const n = e.target.closest("button[data-rszn]"), s = e.target.closest("button[data-rszs]"); if (!n && !s) return;
      if (n) span = +n.dataset.rszn; else side = s.dataset.rszs;
      try { localStorage.setItem(KEY, span + "|" + side); } catch (x) { /* 기억만 못 함 */ }
      paint(); const f = box.querySelector(n ? '[data-rszn="' + span + '"]' : '[data-rszs="' + side + '"]'); if (f) f.focus({ preventScroll: true });
    });
    return box;
  }
  const segOf = (to, label, list, cur, key) => { const g = add(to, "div", null, "seg"); g.setAttribute("role", "group"); g.setAttribute("aria-label", label);
    list.forEach(([t, v]) => { const x = add(g, "button", t); x.type = "button"; x.dataset[key] = String(v); x.setAttribute("aria-pressed", String(v === cur)); }); };
  function paint() {
    if (typeof books === "undefined" || typeof state === "undefined") return;
    const after = ["chartWky", "chartDrg", "chartVrl", "chartRsl", "chartBst", "chartDfp", "chartEcm", "chartRch", "chartDsp", "chartLev", "chartHold", "chartHil", "chartDd"].map(i => document.getElementById(i)).find(Boolean); if (!after || !after.parentNode) return;
    const box = document.getElementById("chartRsz") || make(); if (after.nextElementSibling !== box) after.after(box);
    const sym = state.sym, b = sym ? books[sym] : null; if (!b || !b.rows) { box.hidden = true; box.textContent = ""; return; }
    const T = rszTable(b.rows, span); box.hidden = false; box.textContent = ""; add(box, "b", "RSI 가 높았던 날 · 낮았던 날 뒤 · " + sym);
    if (!T.ok) { add(box, "p", "기록이 모자랍니다", "rszbig"); add(box, "p", "저장 일봉이 " + T.n + "일뿐이라 RSI " + RSZ_N + "를 아직 셀 수 없습니다(" + T.need + "일 이상일 때 셉니다).", "cddw"); return; }
    const R = T.R, L = R.length - 1, big = add(box, "p", "지금 RSI " + RSZ_N + " ", "rszbig"); add(big, "span", T.now.toFixed(1), "num"); big.appendChild(document.createTextNode(" · " + zoneName(T.zone)));
    const bar = add(box, "div", null, "rszbar"); bar.setAttribute("role", "img"); bar.setAttribute("aria-label", "RSI 0부터 100 사이에서 지금 " + T.now.toFixed(1)); add(bar, "i").style.left = Math.max(0, Math.min(100, T.now)).toFixed(1) + "%";
    [[0, "0"], [30, "30"], [70, "70"], [100, "100"]].forEach(([x, t]) => { add(bar, "span", t).style.left = (x === 0 ? 2 : x === 100 ? 97 : x) + "%"; });
    add(box, "p", ymd(R[L].d) + " 종가 기준. " + (span && T.total === span ? "최근 1년" : span ? "저장된 기록 전체(1년보다 짧음)" : "저장된 전체") + "(" + ymd(R[T.from].d) + " ~ " + ymd(R[L].d) + ", " + T.total + "거래일) 가운데 지금보다 RSI 가 낮았던 날은 " + T.below + "/" + (T.total - 1) + "일, 가운데 값 " + T.med.toFixed(1)
      + ", 가장 높았던 날 " + ymd(T.maxD) + " " + T.max.toFixed(1) + " · 가장 낮았던 날 " + ymd(T.minD) + " " + T.min.toFixed(1) + ".");
    { const K = rszWeek(b.rows), wk = add(box, "p", null, "cddn"); wk.id = "chartRszWk";
      if (!K.ok) wk.textContent = "주봉으로 보면 — " + (K.why === "nofn" ? "주봉을 만들지 못해 셀 수 없습니다." : "저장된 주봉이 " + K.n + "개뿐이라 주봉 RSI " + RSZ_N + "는 아직 셀 수 없습니다(" + K.need + "주부터).");
      else { const W = K.now, zs = z => (z === "hi" ? RSZ_HI + " 이상" : z === "lo" ? RSZ_LO + " 이하" : RSZ_LO + "~" + RSZ_HI + " 사이");
        wk.appendChild(document.createTextNode("주봉으로 보면 — 주봉 RSI " + RSZ_N + " 는 ")); add(wk, "span", W.v.toFixed(1), "num");
        wk.appendChild(document.createTextNode(" · " + zs(W.zone) + "(" + ymd(W.d) + "에 끝난 주" + (W.prev == null ? "" : ", 한 주 전 " + W.prev.toFixed(1)) + ") · " + (W.whole ? "셀 수 있는 " + W.run + "주 내내 이 구간" : "이 구간 " + W.run + "주째") + ". "
          + (K.partial ? "이 주는 아직 덜 끝났을 수 있어(" + W.days + "거래일) 주가 끝나면 값이 바뀔 수 있습니다" + (K.done ? " — 끝난 주까지만 세면 " + K.done.v.toFixed(1) + " · " + zs(K.done.zone) + ". " : ". ") : "")
          + (W.zone === T.zone ? "일봉 RSI(" + T.now.toFixed(1) + ")와 같은 구간입니다." : "일봉 RSI 는 " + T.now.toFixed(1) + "(" + zs(T.zone) + ")로 주봉과 구간이 다릅니다."))); } }
    const cnt = k => T[k].idx.length + "일(" + T[k].runs.length + "묶음)";
    add(box, "p", "RSI " + RSZ_HI + " 이상이었던 날 " + cnt("hi") + " · " + RSZ_LO + " 이하였던 날 " + cnt("lo") + ". 묶음 = 그런 날이 하루도 끊기지 않고 이어진 덩어리.");
    const w = add(box, "div", null, "rszsegs"); segOf(w, "센 기간", RSZ_SPANS, span, "rszn"); segOf(w, "RSI 구간", SIDES, side, "rszs");
    const Z = T[side], lab = side === "hi" ? "RSI " + RSZ_HI + " 이상인 날" : "RSI " + RSZ_LO + " 이하인 날";
    if (!Z.idx.length) add(box, "p", "이 기간에는 " + lab + "이 없었습니다. 견줄 기록이 없어 아래에는 모든 날의 움직임만 적습니다.", "cddw");
    else add(box, "p", "가장 최근 " + lab + ": " + ymd(R[Z.last].d) + " (RSI " + T.S[Z.last].toFixed(1) + ")" + (Z.since ? " — 그 뒤 " + Z.since + "거래일 동안 " + pct(Z.after) + "(" + ymd(R[L].d) + " 종가까지)." : " — 마지막 거래일입니다."), "cddn");
    const t = add(box, "table"); t.setAttribute("aria-label", lab + "과 모든 날의 며칠 뒤 등락");
    const hr = add(add(t, "thead"), "tr"); [["뒤", ""], [side === "hi" ? RSZ_HI + " 이상인 날" : RSZ_LO + " 이하인 날", "가운데 값"], ["오른 비율", "겹침 없이"], ["모든 날", "가운데 · 오른"]].forEach(([a, c]) => { const th = add(hr, "th", a); th.scope = "col"; if (c) add(th, "small", c); });
    const tb = add(t, "tbody");
    Z.hs.forEach((x, j) => {
      const tr = add(tb, "tr"), th = add(tr, "th", x.h + "거래일"); th.scope = "row"; add(th, "small", x.sp.n + "번" + (x.wait ? " · 대기 " + x.wait : ""));
      const a = add(tr, "td", pct(x.sp.med), "num rszm " + tone(x.sp.med)); add(a, "small", x.sp.n ? "평균 " + pct(x.sp.mean) : "기록 없음");
      const r = add(tr, "td", per(x.sp.ratio), "num"); add(r, "small", !x.sp.n ? "" : x.apart.n < RSZ_NMIN ? "표본 부족(" + x.apart.n + "번)" : per(x.apart.ratio) + " (" + per(x.ci[0]) + "~" + per(x.ci[1]) + ")");
      const base = T.base[j], c = add(tr, "td", pct(base.med), "num " + tone(base.med)); add(c, "small", "오른 " + per(base.ratio) + " · " + base.n + "번");
    });
    const few = Z.hs.filter(x => x.sp.n && x.apart.n < RSZ_NMIN);
    if (few.length) add(box, "p", few.map(x => x.h + "거래일").join("·") + "은 서로 겹치지 않는 날이 " + RSZ_NMIN + "번이 안 돼 구간을 계산하지 않았습니다(표본 부족). 이 표만으로 높다·낮다를 말하기 어렵습니다.", "cddw");
    if (Z.idx.length) {
      const dt = add(box, "details"); add(dt, "summary", "최근 묶음 (" + Math.min(RSZ_LIST, Z.runs.length) + "개)");
      const t2 = add(dt, "table"); t2.setAttribute("aria-label", "최근 " + lab + " 묶음");
      const h2 = add(add(t2, "thead"), "tr"); [["첫날", "이어진 날"], [side === "hi" ? "가장 높은 RSI" : "가장 낮은 RSI", ""], ["첫날 뒤 5일", ""], ["첫날 뒤 20일", ""]].forEach(([a, c]) => { const th = add(h2, "th", a); th.scope = "col"; if (c) add(th, "small", c); });
      const tb2 = add(t2, "tbody");
      Z.runs.slice(-RSZ_LIST).reverse().forEach(u => { const tr = add(tb2, "tr"), th = add(tr, "th", ymd(R[u.a].d), "num"); th.scope = "row"; add(th, "small", u.n + "거래일"); let ex = T.S[u.a]; for (let i = u.a; i <= u.b; i++) ex = side === "hi" ? Math.max(ex, T.S[i]) : Math.min(ex, T.S[i]);
        add(tr, "td", ex.toFixed(1), "num"); [5, 20].forEach(h => { const f = u.a + h < R.length ? (R[u.a + h].c / R[u.a].c - 1) * 100 : null; add(tr, "td", f == null ? "아직" : pct(f), "num " + tone(f)); }); });
    }
    const list = typeof stripOrder === "function" ? stripOrder().filter(s => books[s] && books[s].rows) : [];
    if (list.length > 1) {
      add(box, "p", "관심종목을 같은 기간으로 세면", "rszh"); const t3 = add(box, "table"); t3.setAttribute("aria-label", "관심종목마다 지금 RSI 와 구간에 든 날 수");
      const h3 = add(add(t3, "thead"), "tr"); [["종목", "거래일"], ["지금 RSI", ""], ["주봉 RSI", "몇 주째"], [RSZ_HI + " 이상", "날 · 묶음"], [RSZ_LO + " 이하", "날 · 묶음"]].forEach(([a, c]) => { const th = add(h3, "th", a); th.scope = "col"; if (c) add(th, "small", c); });
      const tb3 = add(t3, "tbody"); let diff = false;
      list.forEach(s => { const Q = s === sym ? T : rszTable(books[s].rows, span), tr = add(tb3, "tr"), th = add(tr, "th", s); th.scope = "row"; if (s === sym) tr.dataset.on = "1";
        if (!Q.ok) { add(th, "small", Q.n + "일"); add(tr, "td", "기록 부족", "").colSpan = 4; diff = true; return; }
        if (Q.total !== T.total) diff = true; add(th, "small", Q.total + "일"); add(tr, "td", Q.now.toFixed(1), "num");
        { const K = rszWeek(books[s].rows), w = add(tr, "td", K.ok ? K.now.v.toFixed(1) : "–", K.ok ? "num" : ""); if (K.ok && K.now.zone !== "mid") add(w, "small", K.now.zone === "hi" ? RSZ_HI + " 이상" : RSZ_LO + " 이하"); add(w, "small", !K.ok ? K.need + "주부터" : K.now.run + "주째"); }
        ["hi", "lo"].forEach(k => add(tr, "td", Q[k].idx.length + " · " + Q[k].runs.length, "num")); });
      add(box, "p", "관심종목 목록 순서 그대로이며 순위가 아닙니다." + (diff ? " 거래일 수가 다른 종목은 기록이 짧아 지나온 시기가 다릅니다." : ""));
      if (typeof zncFromChart === "function") { const go = add(box, "button", "비교 탭에서 관심종목 전체와 보기", "wbtn"); go.type = "button"; go.id = "chartRszGo"; go.dataset.n = String(span); }   // 누르면 zonecmp.js 가 비교 탭 "RSI · 볼린저 밴드" 표를 같은 기간(1년 · 전체) · 지금 RSI 높은 순으로 연다(2026-12-27 19:51)
    }
    add(box, "small", "RSI " + RSZ_N + " = 최근 오른 폭과 내린 폭을 견준 0~100 값(Wilder 방식, 차트의 RSI 와 같은 셈). 그날의 RSI 는 그날까지의 종가만으로 셈합니다. " + RSZ_HI + "·" + RSZ_LO + " 은 널리 쓰는 관습값으로 고정했으며 이 종목에 맞춰 고른 값이 아닙니다. "
      + "N거래일 뒤 = 그날 종가에서 N거래일 뒤 종가까지의 등락, 모든 날 = 센 기간의 모든 날에서 같은 N거래일 뒤 등락(견줄 기준). \"오른 비율\" 아래 작은 글씨 = 서로 N거래일 이상 떨어진 날만 남겨 센 비율과 95% 윌슨 구간(" + RSZ_NMIN + "번 이상일 때만). "
      + "RSI 가 높은 날·낮은 날은 며칠씩 이어져 나오므로 겹친 날끼리는 서로 독립이 아닙니다. 대기 = 아직 N거래일이 안 지난 날. 저장된 확정 일봉(분할 조정, 배당 미반영) " + R[0].d + " ~ " + R[L].d + " 기준이며 1년 = 최근 252거래일. "
      + "주봉 RSI = 월~금 한 주의 마지막 종가로 같은 RSI " + RSZ_N + " 를 주 단위로 센 값(차트의 \"주봉\"과 같은 봉, 주봉 " + RSZ_WK_NEED + "개 이상일 때). \"N주째\" = 주봉 RSI 가 지금 구간(" + RSZ_HI + " 이상 · " + RSZ_LO + " 이하 · 그 사이)에 이어서 머문 주 수. 아직 끝나지 않은 주는 그 주 마지막으로 저장된 종가로 세므로 주가 끝나면 값이 바뀔 수 있고, 저장된 기록이 짧아 더 긴 기록으로 셈하는 다른 차트의 주봉 RSI 와 값이 조금 다를 수 있습니다. "
      + "지난 기록을 센 것일 뿐 앞으로의 방향이나 확률이 아니며, 매수·매도 추천이 아닙니다.");
  }
  window.paintChartRsz = paint;
  // 2026-12-27 19:31: 비교 탭 "RSI · 볼린저 밴드" 표의 "차트 탭에서 자세히"(zonecmp.js #cmpZonRsz)가 같은 기간으로 이 칸을 열도록 기간(252 | 0)과, 주면 쪽("hi" | "lo")을 바꾼다(둘 다 같으면 그대로)
  window.rszSetPick = (v, w) => { const n = +v, k = w === "hi" || w === "lo" ? w : side; if (!RSZ_SPANS.some(x => x[1] === n) || (n === span && k === side)) return; span = n; side = k;
    try { localStorage.setItem(KEY, span + "|" + side); } catch (e) { /* 기억만 못 함 */ } try { paint(); } catch (e) { /* 다음에 그릴 때 맞춰짐 */ } };
  if (typeof window.paintChartMon === "function") { const prev = window.paintChartMon; window.paintChartMon = function () { try { prev(); } finally { try { paint(); } catch (e) { /* 이 칸이 실패해도 차트는 그대로 */ } } }; }
})();
