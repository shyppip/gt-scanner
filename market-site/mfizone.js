// mfizone.js — 차트 탭 "MFI(거래량을 함께 본 RSI)가 높았던 날 · 낮았던 날 뒤 움직임" 칸 (2026-12-30 21:31 개발 작업, 후보 1·3 분석 기능의 새 지표).
// RSI 는 종가만 보지만, MFI(Money Flow Index, 자금 흐름 지수) 14 는 그날의 대표 가격((고가 + 저가 + 종가) ÷ 3)에 거래량을 곱한 "돈의 흐름"으로
// 최근 14거래일 동안 대표 가격이 오른 날의 흐름 합과 내린 날의 흐름 합을 견준 0~100 값이다. MFI = 100 − 100 ÷ (1 + 오른 날 흐름 합 ÷ 내린 날 흐름 합).
//   대표 가격이 전날과 같은 날은 어느 쪽에도 넣지 않는다. 14일 동안 내린 날 흐름이 0 이면 100, 오른 날·내린 날 흐름이 모두 0 이면 값을 내지 않는다(null).
// 80 이상이었던 날 · 20 이하였던 날을 찾고, 그날 종가에서 5·10·20거래일 뒤 종가까지 몇 % 움직였는지를 같은 기간 "모든 날"의 같은 거래일 수 뒤 움직임과 나란히 견준다(rsizone.js 와 같은 틀).
// 그날의 MFI 는 그날까지의 일봉만으로 셈한다(뒤의 날을 쓰지 않음 — mfzLeak 테스트). 80·20 은 널리 쓰는 관습값으로 고정이며 결과를 보고 바꾸지 않는다(고정 규칙 7-9).
// 서로 N거래일 이상 떨어진 날만 남긴 "겹침 없이" 비율에만 95% 윌슨 구간을 붙이고, 10번 미만이면 "표본 부족"(고정 규칙 7-4·7-5).
// 같은 날의 RSI 14(rsizone.js rszRsi 가 있으면 그 값)와 구간이 같은지 함께 적는다 — 두 값은 같은 가격 기록에서 나와 서로 겹친다(고정 규칙 8).
// 지난 기록을 센 것일 뿐 — 신호·확률·예측·점수·순위·매수·매도 판단을 만들지 않는다. 커넥터·db 는 부르지 않는다(고른 기간·쪽만 localStorage "chart-mfz"). 글자는 textContent 로만 넣는다.
// rsizone.js 다음에 불러온다(#chartRsz 바로 뒤에 놓음). mfzRows·mfzTp·mfzMfi·mfzDays·mfzRuns·mfzFwd·mfzApart·mfzWilson·mfzMed·mfzSum·mfzZone·mfzTable 은 node 로 테스트할 수 있다.
const MFZ_N = 14, MFZ_HI = 80, MFZ_LO = 20, MFZ_HS = [5, 10, 20], MFZ_SPANS = [["1년", 252], ["전체", 0]], MFZ_NMIN = 10, MFZ_LIST = 6;   // 표시용 관습값
// 확정 일봉 중 고가 · 저가 · 종가 · 거래량이 모두 있는 날만(오래된 날이 앞)
const mfzRows = rows => (Array.isArray(rows) ? rows : []).filter(x => x && !x.live && typeof x.d === "string" && isFinite(x.c) && x.c > 0 && isFinite(x.h) && isFinite(x.l) && x.h > 0 && x.l > 0 && isFinite(x.v) && x.v >= 0);
const mfzTp = r => (r.h + r.l + r.c) / 3;
// 날마다 MFI 14. 첫 14일은 null(흐름은 전날이 있어야 셈) — i 번째 값은 i−13 ~ i 날의 흐름(각각 전날 대표 가격과 견줌)
function mfzMfi(R, n) {
  const N = n || MFZ_N, out = R.map(() => null); if (R.length < N + 1) return out;
  const pos = R.map(() => 0), neg = R.map(() => 0);
  for (let i = 1; i < R.length; i++) { const t = mfzTp(R[i]), p = mfzTp(R[i - 1]), f = t * R[i].v; if (t > p) pos[i] = f; else if (t < p) neg[i] = f; }
  for (let i = N; i < R.length; i++) { let P = 0, Q = 0; for (let j = i - N + 1; j <= i; j++) { P += pos[j]; Q += neg[j]; }
    out[i] = Q === 0 ? (P === 0 ? null : 100) : 100 - 100 / (1 + P / Q); }
  return out;
}
function mfzDays(S, side, from) { const out = []; for (let i = Math.max(0, from || 0); i < S.length; i++) { const v = S[i]; if (v == null) continue; if (side === "hi" ? v >= MFZ_HI : v <= MFZ_LO) out.push(i); } return out; }
function mfzRuns(idx) { const out = []; idx.forEach(i => { const L = out[out.length - 1]; if (L && i === L.b + 1) { L.b = i; L.n++; } else out.push({ a: i, b: i, n: 1 }); }); return out; }
function mfzFwd(R, idx, h) { return idx.filter(i => i + h < R.length).map(i => (R[i + h].c / R[i].c - 1) * 100); }
function mfzApart(idx, h) { const out = []; idx.forEach(i => { if (!out.length || i - out[out.length - 1] >= h) out.push(i); }); return out; }
function mfzWilson(k, n, z) {
  if (!n) return null; const Z = z || 1.96, p = k / n, d = 1 + Z * Z / n, c = (p + Z * Z / (2 * n)) / d, w = Z * Math.sqrt(p * (1 - p) / n + Z * Z / (4 * n * n)) / d;
  return [Math.max(0, c - w), Math.min(1, c + w)];
}
const mfzMed = a => { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
function mfzSum(a) { const n = a.length, up = a.filter(v => v > 0).length; return { n, up, ratio: n ? up / n : null, med: mfzMed(a), mean: n ? a.reduce((s, v) => s + v, 0) / n : null }; }
function mfzZone(v) { return v == null || !isFinite(v) ? null : v >= MFZ_HI ? "hi" : v <= MFZ_LO ? "lo" : "mid"; }
// 한 종목 · 기간 한 벌. span = 최근 거래일 수(0 = MFI 를 셀 수 있는 날 전부). MFI 자체는 늘 저장된 첫날부터 이어 셈한다
function mfzTable(rows, span) {
  const R = mfzRows(rows); if (R.length < MFZ_N + 2) return { ok: false, R, n: R.length, need: MFZ_N + 2 };
  const S = mfzMfi(R), L = R.length - 1, from = span ? Math.max(MFZ_N, R.length - span) : MFZ_N;
  const all = []; for (let i = from; i <= L; i++) if (S[i] != null) all.push(i);
  if (S[L] == null || all.length < 2) return { ok: false, R, n: R.length, need: MFZ_N + 2, flat: true };
  const vals = all.map(i => S[i]), now = S[L], mx = Math.max(...vals), mn = Math.min(...vals), side = k => {
    const idx = mfzDays(S, k, from), runs = mfzRuns(idx), last = idx.length ? idx[idx.length - 1] : null;
    return { idx, runs, last, since: last == null ? null : L - last, after: last == null || last === L ? null : (R[L].c / R[last].c - 1) * 100,
      hs: MFZ_HS.map(h => { const ap = mfzApart(idx.filter(i => i + h < R.length), h), as = mfzSum(mfzFwd(R, ap, h));
        return { h, sp: mfzSum(mfzFwd(R, idx, h)), apart: as, ci: as.n >= MFZ_NMIN ? mfzWilson(as.up, as.n) : null, wait: idx.filter(i => i + h >= R.length).length }; }) };
  };
  return { ok: true, R, S, from, total: all.length, now, zone: mfzZone(now), below: vals.slice(0, -1).filter(v => v < now).length, med: mfzMed(vals), max: mx, min: mn,
    maxD: R[all[vals.indexOf(mx)]].d, minD: R[all[vals.indexOf(mn)]].d, zeroV: R.slice(from).filter(r => r.v === 0).length, hi: side("hi"), lo: side("lo"), base: MFZ_HS.map(h => mfzSum(mfzFwd(R, all, h))) };
}
if (typeof module !== "undefined") module.exports = { MFZ_N, MFZ_HI, MFZ_LO, MFZ_HS, MFZ_NMIN, mfzRows, mfzTp, mfzMfi, mfzDays, mfzRuns, mfzFwd, mfzApart, mfzWilson, mfzMed, mfzSum, mfzZone, mfzTable };

if (typeof document !== "undefined" && typeof window !== "undefined") (function () {
  const KEY = "chart-mfz"; let span = 252, side = "hi";
  try { const t = localStorage.getItem(KEY), v = /^\d+\|(hi|lo)$/.test(t || "") ? t.split("|") : []; if (MFZ_SPANS.some(x => String(x[1]) === v[0])) span = +v[0]; if (v[1]) side = v[1]; } catch (e) { /* 기본 1년 · 80 이상 */ }
  const pct = v => (v == null ? "–" : (Math.abs(v) < 0.05 ? "" : v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(1) + "%");
  const tone = v => (v == null || Math.abs(v) < 0.05 ? "" : v > 0 ? "up" : "down"), ymd = d => d.slice(2).replace(/-/g, "/"), per = r => (r == null ? "–" : Math.round(r * 100) + "%");
  const add = (to, tag, text, c) => { const x = document.createElement(tag); if (c) x.className = c; if (text != null) x.textContent = text; to.appendChild(x); return x; };
  const SIDES = [[MFZ_HI + " 이상인 날", "hi"], [MFZ_LO + " 이하인 날", "lo"]], zoneName = z => (z === "hi" ? MFZ_HI + " 이상(높은 쪽)" : z === "lo" ? MFZ_LO + " 이하(낮은 쪽)" : MFZ_LO + "~" + MFZ_HI + " 사이");
  function make() {
    const st = document.createElement("style"), B = "#chartMfz";
    st.textContent = B + "{align-items:stretch}" + B + " .wbtn{align-self:flex-start}" + B + " .mfzbig{font-size:15px;color:var(--ink);font-weight:500}" + B + " .mfzsegs{display:flex;flex-wrap:wrap;gap:8px}" + B + " .seg{align-self:flex-start;background:var(--bg);flex-wrap:wrap}" + B + " .seg button{min-height:40px;padding:6px 12px}"
      + B + " .mfzbar{position:relative;height:14px;border-radius:7px;margin:14px 0 18px;background:linear-gradient(to right,rgba(127,178,255,.32) 0 20%,var(--bg) 20% 80%,rgba(127,178,255,.32) 80% 100%);border:1px solid var(--line)}"
      + B + " .mfzbar i{position:absolute;top:-5px;bottom:-5px;width:3px;margin-left:-1.5px;border-radius:2px;background:var(--ink)}" + B + " .mfzbar span{position:absolute;top:17px;font-size:10.5px;color:var(--muted);transform:translateX(-50%)}"
      + B + " .mfzh{font-size:13px;color:var(--ink);font-weight:600;margin-top:6px}" + B + " table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:12.5px;margin:4px 0}" + B + " th," + B + " td{padding:7px 2px;text-align:right;border-bottom:1px solid var(--line);font-weight:500;vertical-align:top;overflow-wrap:anywhere}"
      + B + " thead th{font-size:11.5px;color:var(--soft)}" + B + " th:first-child{text-align:left;width:22%}" + B + " td small," + B + " th small{display:block;font-family:var(--body);font-size:10.5px;font-weight:400;color:var(--muted);line-height:1.35}" + B + " td.mfzm{font-weight:600}"
      + B + " tr[data-on] th{color:var(--ink);font-weight:700}" + B + " details summary{min-height:40px;display:flex;align-items:center;cursor:pointer;color:var(--soft)}" + B + " details summary::before{content:\"▸\";margin-right:6px}" + B + " details[open] summary::before{content:\"▾\"}";
    document.head.appendChild(st);
    const box = document.createElement("section"); box.id = "chartMfz"; box.className = "cdd"; box.setAttribute("aria-label", "MFI 가 높았던 날 · 낮았던 날 뒤 움직임");
    box.addEventListener("click", e => {
      const n = e.target.closest("button[data-mfzn]"), s = e.target.closest("button[data-mfzs]"); if (!n && !s) return;
      if (n) span = +n.dataset.mfzn; else side = s.dataset.mfzs;
      try { localStorage.setItem(KEY, span + "|" + side); } catch (x) { /* 기억만 못 함 */ }
      paint(); const f = box.querySelector(n ? '[data-mfzn="' + span + '"]' : '[data-mfzs="' + side + '"]'); if (f) f.focus({ preventScroll: true });
    });
    return box;
  }
  const segOf = (to, label, list, cur, key) => { const g = add(to, "div", null, "seg"); g.setAttribute("role", "group"); g.setAttribute("aria-label", label);
    list.forEach(([t, v]) => { const x = add(g, "button", t); x.type = "button"; x.dataset[key] = String(v); x.setAttribute("aria-pressed", String(v === cur)); }); };
  function paint() {
    if (typeof books === "undefined" || typeof state === "undefined") return;
    const after = ["chartRsz", "chartWky", "chartDrg", "chartVrl", "chartRsl", "chartBst", "chartDd"].map(i => document.getElementById(i)).find(x => x && x.parentNode); if (!after) return;
    const box = document.getElementById("chartMfz") || make(); if (after.nextElementSibling !== box) after.after(box);
    const sym = state.sym, b = sym ? books[sym] : null; if (!b || !b.rows) { box.hidden = true; box.textContent = ""; return; }
    const T = mfzTable(b.rows, span); box.hidden = false; box.textContent = ""; add(box, "b", "MFI(거래량 넣은 RSI)가 높았던 날 · 낮았던 날 뒤 · " + sym);
    if (!T.ok) { add(box, "p", "기록이 모자랍니다", "mfzbig"); add(box, "p", T.flat ? "최근 " + MFZ_N + "거래일 동안 대표 가격이 오르거나 내린 날이 없어 MFI 를 셀 수 없습니다." : "고가 · 저가 · 거래량이 모두 있는 저장 일봉이 " + T.n + "일뿐이라 MFI " + MFZ_N + "를 아직 셀 수 없습니다(" + T.need + "일 이상일 때 셉니다).", "cddw"); return; }
    const R = T.R, L = R.length - 1, big = add(box, "p", "지금 MFI " + MFZ_N + " ", "mfzbig"); add(big, "span", T.now.toFixed(1), "num"); big.appendChild(document.createTextNode(" · " + zoneName(T.zone)));
    const bar = add(box, "div", null, "mfzbar"); bar.setAttribute("role", "img"); bar.setAttribute("aria-label", "MFI 0부터 100 사이에서 지금 " + T.now.toFixed(1)); add(bar, "i").style.left = Math.max(0, Math.min(100, T.now)).toFixed(1) + "%";
    [[0, "0"], [20, "20"], [80, "80"], [100, "100"]].forEach(([x, t]) => { add(bar, "span", t).style.left = (x === 0 ? 2 : x === 100 ? 97 : x) + "%"; });
    add(box, "p", ymd(R[L].d) + " 일봉 기준. " + (span && T.total === span ? "최근 1년" : span ? "저장된 기록 전체(1년보다 짧음)" : "저장된 전체") + "(" + ymd(R[T.from].d) + " ~ " + ymd(R[L].d) + ", " + T.total + "거래일) 가운데 지금보다 MFI 가 낮았던 날은 " + T.below + "/" + (T.total - 1) + "일, 가운데 값 " + T.med.toFixed(1)
      + ", 가장 높았던 날 " + ymd(T.maxD) + " " + T.max.toFixed(1) + " · 가장 낮았던 날 " + ymd(T.minD) + " " + T.min.toFixed(1) + "." + (T.zeroV ? " 거래량 0 인 날 " + T.zeroV + "일은 흐름 0 으로 셌습니다." : ""));
    if (typeof rszRsi === "function" && typeof rszRows === "function") {   // 같은 날 RSI 14(rsizone.js) — 같은 가격 기록에서 나온 값이라 서로 겹침
      const RR = rszRows(b.rows), SR = rszRsi(RR), rv = RR.length && RR[RR.length - 1].d === R[L].d ? SR[RR.length - 1] : null;
      if (rv != null) { const rz = rv >= 70 ? "70 이상" : rv <= 30 ? "30 이하" : "30~70 사이", same = (T.zone === "hi" && rv >= 70) || (T.zone === "lo" && rv <= 30) || (T.zone === "mid" && rv > 30 && rv < 70);
        add(box, "p", "같은 날 RSI 14 는 " + rv.toFixed(1) + "(" + rz + ") — " + (same ? "두 값이 같은 쪽 구간입니다." : "MFI 와 구간이 다릅니다(거래량이 실린 날의 방향이 종가만 본 흐름과 달랐다는 뜻일 뿐, 신호가 아닙니다).") + " 둘 다 같은 가격 기록에서 나와 서로 겹치므로 따로 센 근거가 아닙니다.", "cddn"); }
    }
    const cnt = k => T[k].idx.length + "일(" + T[k].runs.length + "묶음)";
    add(box, "p", "MFI " + MFZ_HI + " 이상이었던 날 " + cnt("hi") + " · " + MFZ_LO + " 이하였던 날 " + cnt("lo") + ". 묶음 = 그런 날이 하루도 끊기지 않고 이어진 덩어리.");
    const w = add(box, "div", null, "mfzsegs"); segOf(w, "센 기간", MFZ_SPANS, span, "mfzn"); segOf(w, "MFI 구간", SIDES, side, "mfzs");
    const Z = T[side], lab = side === "hi" ? "MFI " + MFZ_HI + " 이상인 날" : "MFI " + MFZ_LO + " 이하인 날";
    if (!Z.idx.length) add(box, "p", "이 기간에는 " + lab + "이 없었습니다. 견줄 기록이 없어 아래에는 모든 날의 움직임만 적습니다.", "cddw");
    else add(box, "p", "가장 최근 " + lab + ": " + ymd(R[Z.last].d) + " (MFI " + T.S[Z.last].toFixed(1) + ")" + (Z.since ? " — 그 뒤 " + Z.since + "거래일 동안 " + pct(Z.after) + "(" + ymd(R[L].d) + " 종가까지)." : " — 마지막 거래일입니다."), "cddn");
    const t = add(box, "table"); t.setAttribute("aria-label", lab + "과 모든 날의 며칠 뒤 등락");
    const hr = add(add(t, "thead"), "tr"); [["뒤", ""], [side === "hi" ? MFZ_HI + " 이상인 날" : MFZ_LO + " 이하인 날", "가운데 값"], ["오른 비율", "겹침 없이"], ["모든 날", "가운데 · 오른"]].forEach(([a, c]) => { const th = add(hr, "th", a); th.scope = "col"; if (c) add(th, "small", c); });
    const tb = add(t, "tbody");
    Z.hs.forEach((x, j) => {
      const tr = add(tb, "tr"), th = add(tr, "th", x.h + "거래일"); th.scope = "row"; add(th, "small", x.sp.n + "번" + (x.wait ? " · 대기 " + x.wait : ""));
      const a = add(tr, "td", pct(x.sp.med), "num mfzm " + tone(x.sp.med)); add(a, "small", x.sp.n ? "평균 " + pct(x.sp.mean) : "기록 없음");
      const r = add(tr, "td", per(x.sp.ratio), "num"); add(r, "small", !x.sp.n ? "" : x.apart.n < MFZ_NMIN ? "표본 부족(" + x.apart.n + "번)" : per(x.apart.ratio) + " (" + per(x.ci[0]) + "~" + per(x.ci[1]) + ")");
      const base = T.base[j], c = add(tr, "td", pct(base.med), "num " + tone(base.med)); add(c, "small", "오른 " + per(base.ratio) + " · " + base.n + "번");
    });
    const few = Z.hs.filter(x => x.sp.n && x.apart.n < MFZ_NMIN);
    if (few.length) add(box, "p", few.map(x => x.h + "거래일").join("·") + "은 서로 겹치지 않는 날이 " + MFZ_NMIN + "번이 안 돼 구간을 계산하지 않았습니다(표본 부족). 이 표만으로 높다·낮다를 말하기 어렵습니다.", "cddw");
    if (Z.idx.length) {
      const dt = add(box, "details"); add(dt, "summary", "최근 묶음 (" + Math.min(MFZ_LIST, Z.runs.length) + "개)");
      const t2 = add(dt, "table"); t2.setAttribute("aria-label", "최근 " + lab + " 묶음");
      const h2 = add(add(t2, "thead"), "tr"); [["첫날", "이어진 날"], [side === "hi" ? "가장 높은 MFI" : "가장 낮은 MFI", ""], ["첫날 뒤 5일", ""], ["첫날 뒤 20일", ""]].forEach(([a, c]) => { const th = add(h2, "th", a); th.scope = "col"; if (c) add(th, "small", c); });
      const tb2 = add(t2, "tbody");
      Z.runs.slice(-MFZ_LIST).reverse().forEach(u => { const tr = add(tb2, "tr"), th = add(tr, "th", ymd(R[u.a].d), "num"); th.scope = "row"; add(th, "small", u.n + "거래일"); let ex = T.S[u.a]; for (let i = u.a; i <= u.b; i++) ex = side === "hi" ? Math.max(ex, T.S[i]) : Math.min(ex, T.S[i]);
        add(tr, "td", ex.toFixed(1), "num"); [5, 20].forEach(h => { const f = u.a + h < R.length ? (R[u.a + h].c / R[u.a].c - 1) * 100 : null; add(tr, "td", f == null ? "아직" : pct(f), "num " + tone(f)); }); });
    }
    const list = typeof stripOrder === "function" ? stripOrder().filter(s => books[s] && books[s].rows) : [];
    if (list.length > 1) {
      const dl = add(box, "details"); add(dl, "summary", "관심종목을 같은 기간으로 세면 (" + list.length + "종목)");
      const t3 = add(dl, "table"); t3.setAttribute("aria-label", "관심종목마다 지금 MFI 와 구간에 든 날 수");
      const h3 = add(add(t3, "thead"), "tr"); [["종목", "거래일"], ["지금 MFI", ""], [MFZ_HI + " 이상", "날 · 묶음"], [MFZ_LO + " 이하", "날 · 묶음"]].forEach(([a, c]) => { const th = add(h3, "th", a); th.scope = "col"; if (c) add(th, "small", c); });
      const tb3 = add(t3, "tbody"); let diff = false;
      list.forEach(s => { const Q = s === sym ? T : mfzTable(books[s].rows, span), tr = add(tb3, "tr"), th = add(tr, "th", s); th.scope = "row"; if (s === sym) tr.dataset.on = "1";
        if (!Q.ok) { add(th, "small", Q.n + "일"); add(tr, "td", "기록 부족", "").colSpan = 3; diff = true; return; }
        if (Q.total !== T.total) diff = true; add(th, "small", Q.total + "일"); const v = add(tr, "td", Q.now.toFixed(1), "num"); if (Q.zone !== "mid") add(v, "small", Q.zone === "hi" ? MFZ_HI + " 이상" : MFZ_LO + " 이하");
        ["hi", "lo"].forEach(k => add(tr, "td", Q[k].idx.length + " · " + Q[k].runs.length, "num")); });
      add(dl, "p", "관심종목 목록 순서 그대로이며 순위가 아닙니다." + (diff ? " 거래일 수가 다른 종목은 기록이 짧아 지나온 시기가 다릅니다." : ""));
    }
    add(box, "small", "MFI " + MFZ_N + " (자금 흐름 지수) = 대표 가격((고가 + 저가 + 종가) ÷ 3) × 거래량을 그날의 흐름으로 보고, 최근 " + MFZ_N + "거래일 중 대표 가격이 전날보다 오른 날의 흐름 합과 내린 날의 흐름 합을 견준 0~100 값 = 100 − 100 ÷ (1 + 오른 날 합 ÷ 내린 날 합). "
      + "그날의 MFI 는 그날까지의 일봉만으로 셈합니다. " + MFZ_HI + "·" + MFZ_LO + " 은 널리 쓰는 관습값으로 고정했으며 이 종목에 맞춰 고른 값이 아닙니다. "
      + "N거래일 뒤 = 그날 종가에서 N거래일 뒤 종가까지의 등락, 모든 날 = 센 기간의 모든 날에서 같은 N거래일 뒤 등락(견줄 기준). \"오른 비율\" 아래 작은 글씨 = 서로 N거래일 이상 떨어진 날만 남겨 센 비율과 95% 윌슨 구간(" + MFZ_NMIN + "번 이상일 때만). "
      + "MFI 가 높은 날·낮은 날은 며칠씩 이어져 나오므로 겹친 날끼리는 서로 독립이 아닙니다. 대기 = 아직 N거래일이 안 지난 날. 거래량은 저장 일봉에 적힌 값이며, 다른 차트는 거래량 집계 범위가 달라 MFI 가 조금 다를 수 있습니다. "
      + "저장된 확정 일봉(분할 조정, 배당 미반영) " + R[0].d + " ~ " + R[L].d + " 기준이며 1년 = 최근 252거래일. 지난 기록을 센 것일 뿐 앞으로의 방향이나 확률이 아니며, 매수·매도 추천이 아닙니다.");
  }
  window.paintChartMfz = paint;
  if (typeof window.paintChartMon === "function") { const prev = window.paintChartMon; window.paintChartMon = function () { try { prev(); } finally { try { paint(); } catch (e) { /* 이 칸이 실패해도 차트는 그대로 */ } } }; }
})();
