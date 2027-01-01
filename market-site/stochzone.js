// stochzone.js — 차트 탭 "스토캐스틱이 20 · 80 선을 벗어난 날 뒤 움직임" 칸 (2027-01-02 06:51 개발 작업, 후보 1·3 분석 기능의 새 지표).
// 스토캐스틱 슬로우 14·3·3(차트의 스토캐스틱 칸 · indicators.js stochOf 와 같은 셈)의 %K 가
//   "20 아래(과매도 구간)에 있다가 20 위로 올라온 날"과 "80 위(과매수 구간)에 있다가 80 아래로 내려온 날"을 찾아,
//   그날 종가에서 5·10·20거래일 뒤 종가까지 몇 % 움직였는지를 같은 기간 "모든 날"의 같은 거래일 수 뒤 움직임과 나란히 견준다(sarzone.js · mfizone.js · rsizone.js 와 같은 틀).
// 셈: 빠른 %K = (종가 − 14일 최저가) ÷ (14일 최고가 − 14일 최저가) × 100(최고 = 최저면 50), %K = 빠른 %K 의 3일 평균, %D = %K 의 3일 평균.
//   14 · 3 · 3 과 20 · 80 은 관습값으로 고정(결과를 보고 바꾸지 않는다, 고정 규칙 7-9).
// 날짜 i 의 %K 는 i 일까지의 고가 · 저가 · 종가만으로 셈한다(뒤의 날을 쓰지 않음 — node 누출 테스트, 고정 규칙 7-1).
// 서로 N거래일 이상 떨어진 날만 남긴 "겹침 없이" 비율에만 95% 윌슨 구간을 붙이고, 10번 미만이면 "표본 부족"(고정 규칙 7-4·7-5).
// 스토캐스틱은 RSI · MFI · 볼린저 밴드와 같은 가격 기록에서 나와 서로 겹친다(고정 규칙 8) — 따로 센 근거로 보지 않는다.
// 지난 기록을 센 것일 뿐 — 신호·확률·예측·점수·순위·매수·매도 판단을 만들지 않는다. 커넥터·db 는 부르지 않는다(고른 기간·쪽만 localStorage "chart-skz"). 글자는 textContent 로만 넣는다.
// sarzone.js 다음에 불러온다(#chartPsr 바로 뒤에 놓음). skzRows·skzK·skzDays·skzFwd·skzApart·skzWilson·skzMed·skzSum·skzTable 은 node 로 테스트할 수 있다.
const SKZ_N = 14, SKZ_SM = 3, SKZ_DN = 3, SKZ_LO = 20, SKZ_HI = 80, SKZ_HS = [5, 10, 20], SKZ_SPANS = [["1년", 252], ["전체", 0]], SKZ_NMIN = 10, SKZ_LIST = 6;   // 관습값 · 표시용 값
// 확정 일봉 중 고가 · 저가 · 종가가 모두 있는 날만(오래된 날이 앞)
const skzRows = rows => (Array.isArray(rows) ? rows : []).filter(x => x && !x.live && typeof x.d === "string" && isFinite(x.c) && x.c > 0 && isFinite(x.h) && isFinite(x.l) && x.h > 0 && x.l > 0 && x.h >= x.l);
// n개 이동평균(앞에 null 이 있으면 그 칸을 건너뜀 — 모두 값이 있을 때만)
function skzAvg(a, n) { return a.map((v, i) => { if (i < n - 1) return null; let s = 0; for (let k = i - n + 1; k <= i; k++) { if (a[k] == null) return null; s += a[k]; } return s / n; }); }
// 날마다 {k: 슬로우 %K, d: %D} (값이 아직 없으면 null)
function skzK(R, n, sm, dn) {
  const N = n || SKZ_N, fast = R.map((r, i) => { if (i < N - 1) return null; let hi = -Infinity, lo = Infinity;
    for (let k = i - N + 1; k <= i; k++) { hi = Math.max(hi, R[k].h); lo = Math.min(lo, R[k].l); } return hi === lo ? 50 : (r.c - lo) / (hi - lo) * 100; });
  const k = skzAvg(fast, sm || SKZ_SM), d = skzAvg(k, dn || SKZ_DN);
  return { k, d };
}
// side "up" = 전날 %K ≤ 20 이고 그날 %K > 20, "down" = 전날 %K ≥ 80 이고 그날 %K < 80
function skzDays(K, side, from) { const out = []; for (let i = Math.max(1, from || 0); i < K.length; i++) { const a = K[i - 1], b = K[i]; if (a == null || b == null) continue;
  if (side === "up" ? a <= SKZ_LO && b > SKZ_LO : a >= SKZ_HI && b < SKZ_HI) out.push(i); } return out; }
function skzFwd(R, idx, h) { return idx.filter(i => i + h < R.length).map(i => (R[i + h].c / R[i].c - 1) * 100); }
function skzApart(idx, h) { const out = []; idx.forEach(i => { if (!out.length || i - out[out.length - 1] >= h) out.push(i); }); return out; }
function skzWilson(k, n, z) {
  if (!n) return null; const Z = z || 1.96, p = k / n, d = 1 + Z * Z / n, c = (p + Z * Z / (2 * n)) / d, w = Z * Math.sqrt(p * (1 - p) / n + Z * Z / (4 * n * n)) / d;
  return [Math.max(0, c - w), Math.min(1, c + w)];
}
const skzMed = a => { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
function skzSum(a) { const n = a.length, up = a.filter(v => v > 0).length; return { n, up, ratio: n ? up / n : null, med: skzMed(a), mean: n ? a.reduce((s, v) => s + v, 0) / n : null }; }
const skzZone = v => (v == null ? "" : v >= SKZ_HI ? "hi" : v <= SKZ_LO ? "lo" : "mid");
// 한 종목 · 기간 한 벌. span = 최근 거래일 수(0 = 전부)
function skzTable(rows, span) {
  const R = skzRows(rows), warm = SKZ_N + SKZ_SM - 1, need = warm + 2; if (R.length < need) return { ok: false, R, n: R.length, need };
  const Q = skzK(R), K = Q.k, L = R.length - 1, from = span ? Math.max(warm, R.length - span) : warm;
  const all = []; for (let i = from; i <= L; i++) all.push(i);
  const zn = skzZone(K[L]); let run = 0; for (let i = L; i >= 0 && K[i] != null && skzZone(K[i]) === zn; i--) run++;
  const hiDays = all.filter(i => K[i] >= SKZ_HI).length, loDays = all.filter(i => K[i] <= SKZ_LO).length, side = s => {
    const idx = skzDays(K, s, from), last = idx.length ? idx[idx.length - 1] : null;
    return { idx, last, since: last == null ? null : L - last, after: last == null || last === L ? null : (R[L].c / R[last].c - 1) * 100,
      hs: SKZ_HS.map(h => { const ap = skzApart(idx.filter(i => i + h < R.length), h), as = skzSum(skzFwd(R, ap, h));
        return { h, sp: skzSum(skzFwd(R, idx, h)), apart: as, ci: as.n >= SKZ_NMIN ? skzWilson(as.up, as.n) : null, wait: idx.filter(i => i + h >= R.length).length }; }) };
  };
  return { ok: true, R, K, D: Q.d, from, total: all.length, k: K[L], d: Q.d[L], zone: zn, run, hiDays, loDays,
    up: side("up"), down: side("down"), base: SKZ_HS.map(h => skzSum(skzFwd(R, all, h))) };
}
if (typeof module !== "undefined") module.exports = { SKZ_N, SKZ_SM, SKZ_DN, SKZ_LO, SKZ_HI, SKZ_HS, SKZ_NMIN, skzRows, skzAvg, skzK, skzDays, skzFwd, skzApart, skzWilson, skzMed, skzSum, skzZone, skzTable };

if (typeof document !== "undefined" && typeof window !== "undefined") (function () {
  const KEY = "chart-skz"; let span = 252, side = "up";
  try { const t = localStorage.getItem(KEY), v = /^\d+\|(up|down)$/.test(t || "") ? t.split("|") : []; if (SKZ_SPANS.some(x => String(x[1]) === v[0])) span = +v[0]; if (v[1]) side = v[1]; } catch (e) { /* 기본 1년 · 20 위로 올라온 날 */ }
  const pct = v => (v == null ? "–" : (Math.abs(v) < 0.05 ? "" : v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(1) + "%");
  const tone = v => (v == null || Math.abs(v) < 0.05 ? "" : v > 0 ? "up" : "down"), ymd = d => d.slice(2).replace(/-/g, "/"), per = r => (r == null ? "–" : Math.round(r * 100) + "%");
  const money = v => (v >= 100 ? v.toFixed(2) : v >= 1 ? v.toFixed(3) : v.toPrecision(3));
  const add = (to, tag, text, c) => { const x = document.createElement(tag); if (c) x.className = c; if (text != null) x.textContent = text; to.appendChild(x); return x; };
  const SIDES = [["20 위로 올라온 날", "up"], ["80 아래로 내려온 날", "down"]];
  const zoneName = z => (z === "hi" ? "80 이상(과매수 구간)" : z === "lo" ? "20 이하(과매도 구간)" : "20~80 사이(가운데)");
  function make() {
    const st = document.createElement("style"), B = "#chartSkz";
    st.textContent = B + "{align-items:stretch}" + B + " .skzbig{font-size:15px;color:var(--ink);font-weight:500}" + B + " .skzsegs{display:flex;flex-wrap:wrap;gap:8px}" + B + " .seg{align-self:flex-start;background:var(--bg);flex-wrap:wrap}" + B + " .seg button{min-height:40px;padding:6px 12px}"
      + B + " svg.skzpic{width:100%;height:auto;display:block;margin:6px 0 2px}" + B + " .skzkey{font-size:11px;color:var(--muted)}"
      + B + " table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:12.5px;margin:4px 0}" + B + " th," + B + " td{padding:7px 2px;text-align:right;border-bottom:1px solid var(--line);font-weight:500;vertical-align:top;overflow-wrap:anywhere}"
      + B + " thead th{font-size:11.5px;color:var(--soft)}" + B + " th:first-child{text-align:left;width:22%}" + B + " td small," + B + " th small{display:block;font-family:var(--body);font-size:10.5px;font-weight:400;color:var(--muted);line-height:1.35}" + B + " td.skzm{font-weight:600}"
      + B + " tr[data-on] th{color:var(--ink);font-weight:700}" + B + " details summary{min-height:40px;display:flex;align-items:center;cursor:pointer;color:var(--soft)}" + B + " details summary::before{content:\"▸\";margin-right:6px}" + B + " details[open] summary::before{content:\"▾\"}";
    document.head.appendChild(st);
    const box = document.createElement("section"); box.id = "chartSkz"; box.className = "cdd"; box.setAttribute("aria-label", "스토캐스틱이 20 · 80 선을 벗어난 날 뒤 움직임");
    box.addEventListener("click", e => {
      const n = e.target.closest("button[data-skzn]"), s = e.target.closest("button[data-skzs]"); if (!n && !s) return;
      if (n) span = +n.dataset.skzn; else side = s.dataset.skzs;
      try { localStorage.setItem(KEY, span + "|" + side); } catch (x) { /* 기억만 못 함 */ }
      paint(); const f = box.querySelector(n ? '[data-skzn="' + span + '"]' : '[data-skzs="' + side + '"]'); if (f) f.focus({ preventScroll: true });
    });
    return box;
  }
  const segOf = (to, label, list, cur, key) => { const g = add(to, "div", null, "seg"); g.setAttribute("role", "group"); g.setAttribute("aria-label", label);
    list.forEach(([t, v]) => { const x = add(g, "button", t); x.type = "button"; x.dataset[key] = String(v); x.setAttribute("aria-pressed", String(v === cur)); }); };
  // 최근 60거래일 %K(진한 선) · %D(옅은 선) + 80 · 20 점선 작은 그림
  function pic(to, T) {
    const K = T.K, D = T.D, R = T.R, L = R.length - 1, a = Math.max(0, L - 59), W = 340, H = 100, NS = "http://www.w3.org/2000/svg";
    const x = i => 4 + (i - a) / Math.max(1, L - a) * (W - 30), y = v => 6 + (100 - v) / 100 * (H - 12);
    const svg = document.createElementNS(NS, "svg"); svg.setAttribute("viewBox", "0 0 " + W + " " + H); svg.setAttribute("class", "skzpic"); svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", "최근 " + (L - a + 1) + "거래일 스토캐스틱 %K 와 %D"); to.appendChild(svg);
    [SKZ_HI, SKZ_LO].forEach(v => { const ln = document.createElementNS(NS, "line"); ln.setAttribute("x1", "4"); ln.setAttribute("x2", String(W - 26)); ln.setAttribute("y1", y(v).toFixed(1)); ln.setAttribute("y2", y(v).toFixed(1));
      ln.setAttribute("stroke", "var(--muted)"); ln.setAttribute("stroke-dasharray", "4 4"); ln.setAttribute("stroke-width", "1"); svg.appendChild(ln);
      const tx = document.createElementNS(NS, "text"); tx.setAttribute("x", String(W - 22)); tx.setAttribute("y", (y(v) + 4).toFixed(1)); tx.setAttribute("font-size", "11"); tx.setAttribute("fill", "var(--muted)"); tx.textContent = String(v); svg.appendChild(tx); });
    [[D, "var(--muted)", "1.2"], [K, "var(--ink)", "1.6"]].forEach(([S, col, wd]) => { let pts = ""; for (let i = a; i <= L; i++) if (S[i] != null) pts += x(i).toFixed(1) + "," + y(S[i]).toFixed(1) + " ";
      if (!pts) return; const pl = document.createElementNS(NS, "polyline"); pl.setAttribute("points", pts.trim()); pl.setAttribute("fill", "none"); pl.setAttribute("stroke", col); pl.setAttribute("stroke-width", wd); svg.appendChild(pl); });
    [["up", "var(--up, #2e9e6a)"], ["down", "var(--down, #d9534f)"]].forEach(([s, col]) => T[s].idx.filter(i => i >= a).forEach(i => { const c = document.createElementNS(NS, "circle");
      c.setAttribute("cx", x(i).toFixed(1)); c.setAttribute("cy", y(K[i]).toFixed(1)); c.setAttribute("r", "3"); c.setAttribute("fill", col); svg.appendChild(c); }));
    add(to, "p", "진한 선 = %K · 옅은 선 = %D · 점선 = 80 · 20. 초록 점 = 20 위로 올라온 날, 빨강 점 = 80 아래로 내려온 날. " + ymd(R[a].d) + " ~ " + ymd(R[L].d) + ".", "skzkey");
  }
  function paint() {
    if (typeof books === "undefined" || typeof state === "undefined") return;
    const after = ["chartPsr", "chartMfz", "chartRsz", "chartWky", "chartDrg", "chartVrl", "chartRsl", "chartBst", "chartDd"].map(i => document.getElementById(i)).find(x => x && x.parentNode); if (!after) return;
    const box = document.getElementById("chartSkz") || make(); if (after.nextElementSibling !== box) after.after(box);
    const sym = state.sym, b = sym ? books[sym] : null; if (!b || !b.rows) { box.hidden = true; box.textContent = ""; return; }
    const T = skzTable(b.rows, span); box.hidden = false; box.textContent = ""; add(box, "b", "스토캐스틱이 20 · 80 을 벗어난 날 뒤 · " + sym);
    if (!T.ok) { add(box, "p", "기록이 모자랍니다", "skzbig"); add(box, "p", "고가 · 저가 · 종가가 모두 있는 저장 일봉이 " + T.n + "일뿐이라 스토캐스틱을 아직 셀 수 없습니다(" + T.need + "일 이상일 때 셉니다).", "cddw"); return; }
    const R = T.R, L = R.length - 1, big = add(box, "p", "지금 %K " + T.k.toFixed(1) + " · " + zoneName(T.zone) + " · ", "skzbig"); add(big, "span", T.run + "거래일째", "num");
    add(box, "p", ymd(R[L].d) + " 종가 " + money(R[L].c) + " 기준 %K " + T.k.toFixed(1) + " · %D " + (T.d == null ? "–" : T.d.toFixed(1)) + (T.d == null ? "" : T.k >= T.d ? " (%K 가 %D 위)" : " (%K 가 %D 아래)") + ".");
    pic(box, T);
    const nU = T.up.idx.length, nD = T.down.idx.length;
    add(box, "p", (span && T.total === span ? "최근 1년" : span ? "저장된 기록 전체(1년보다 짧음)" : "저장된 전체") + "(" + ymd(R[T.from].d) + " ~ " + ymd(R[L].d) + ", " + T.total + "거래일) 동안 %K 가 80 이상이었던 날 " + T.hiDays + "일 · 20 이하 " + T.loDays + "일, "
      + "20 위로 올라온 날 " + nU + "번 · 80 아래로 내려온 날 " + nD + "번.");
    const w = add(box, "div", null, "skzsegs"); segOf(w, "센 기간", SKZ_SPANS, span, "skzn"); segOf(w, "벗어난 쪽", SIDES, side, "skzs");
    const Z = T[side], lab = side === "up" ? "20 아래에서 20 위로 올라온 날" : "80 위에서 80 아래로 내려온 날";
    if (!Z.idx.length) add(box, "p", "이 기간에는 " + lab + "이 없었습니다. 견줄 기록이 없어 아래에는 모든 날의 움직임만 적습니다.", "cddw");
    else add(box, "p", "가장 최근 " + lab + ": " + ymd(R[Z.last].d) + (Z.since ? " — 그 뒤 " + Z.since + "거래일 동안 " + pct(Z.after) + "(" + ymd(R[L].d) + " 종가까지)." : " — 마지막 거래일입니다."), "cddn");
    const t = add(box, "table"); t.setAttribute("aria-label", lab + "과 모든 날의 며칠 뒤 등락");
    const hr = add(add(t, "thead"), "tr"); [["뒤", ""], [side === "up" ? "20 위로" : "80 아래로", "가운데 값"], ["오른 비율", "겹침 없이"], ["모든 날", "가운데 · 오른"]].forEach(([a, c]) => { const th = add(hr, "th", a); th.scope = "col"; if (c) add(th, "small", c); });
    const tb = add(t, "tbody");
    Z.hs.forEach((x, j) => {
      const tr = add(tb, "tr"), th = add(tr, "th", x.h + "거래일"); th.scope = "row"; add(th, "small", x.sp.n + "번" + (x.wait ? " · 대기 " + x.wait : ""));
      const a = add(tr, "td", pct(x.sp.med), "num skzm " + tone(x.sp.med)); add(a, "small", x.sp.n ? "평균 " + pct(x.sp.mean) : "기록 없음");
      const r = add(tr, "td", per(x.sp.ratio), "num"); add(r, "small", !x.sp.n ? "" : x.apart.n < SKZ_NMIN ? "표본 부족(" + x.apart.n + "번)" : per(x.apart.ratio) + " (" + per(x.ci[0]) + "~" + per(x.ci[1]) + ")");
      const base = T.base[j], c = add(tr, "td", pct(base.med), "num " + tone(base.med)); add(c, "small", "오른 " + per(base.ratio) + " · " + base.n + "번");
    });
    const few = Z.hs.filter(x => x.sp.n && x.apart.n < SKZ_NMIN);
    if (few.length) add(box, "p", few.map(x => x.h + "거래일").join("·") + "은 서로 겹치지 않는 날이 " + SKZ_NMIN + "번이 안 돼 구간을 계산하지 않았습니다(표본 부족). 이 표만으로 높다·낮다를 말하기 어렵습니다.", "cddw");
    if (Z.idx.length) {
      const dt = add(box, "details"); add(dt, "summary", "최근 " + lab + " (" + Math.min(SKZ_LIST, Z.idx.length) + "번)");
      const t2 = add(dt, "table"); t2.setAttribute("aria-label", "최근 " + lab);
      const h2 = add(add(t2, "thead"), "tr"); [["날", "그날 %K"], ["그날 종가", ""], ["5일 뒤", ""], ["20일 뒤", ""]].forEach(([a, c]) => { const th = add(h2, "th", a); th.scope = "col"; if (c) add(th, "small", c); });
      const tb2 = add(t2, "tbody");
      Z.idx.slice(-SKZ_LIST).reverse().forEach(i => { const tr = add(tb2, "tr"), th = add(tr, "th", ymd(R[i].d), "num"); th.scope = "row"; add(th, "small", "%K " + T.K[i].toFixed(0) + " (전날 " + T.K[i - 1].toFixed(0) + ")");
        add(tr, "td", money(R[i].c), "num"); [5, 20].forEach(h => { const f = i + h < R.length ? (R[i + h].c / R[i].c - 1) * 100 : null; add(tr, "td", f == null ? "아직" : pct(f), "num " + tone(f)); }); });
    }
    const list = typeof stripOrder === "function" ? stripOrder().filter(s => books[s] && books[s].rows) : [];
    if (list.length > 1) {
      const dl = add(box, "details"); add(dl, "summary", "관심종목을 같은 기간으로 세면 (" + list.length + "종목)");
      const t3 = add(dl, "table"); t3.setAttribute("aria-label", "관심종목마다 지금 스토캐스틱과 벗어난 횟수");
      const h3 = add(add(t3, "thead"), "tr"); [["종목", "거래일"], ["지금 %K", "구간 · 며칠째"], ["20 위로", "번"], ["80 아래로", "번"]].forEach(([a, c]) => { const th = add(h3, "th", a); th.scope = "col"; if (c) add(th, "small", c); });
      const tb3 = add(t3, "tbody"); let diff = false;
      list.forEach(s => { const Q = s === sym ? T : skzTable(books[s].rows, span), tr = add(tb3, "tr"), th = add(tr, "th", s); th.scope = "row"; if (s === sym) tr.dataset.on = "1";
        if (!Q.ok) { add(th, "small", Q.n + "일"); add(tr, "td", "기록 부족", "").colSpan = 3; diff = true; return; }
        if (Q.total !== T.total) diff = true; add(th, "small", Q.total + "일"); const v = add(tr, "td", Q.k.toFixed(1), "num"); add(v, "small", (Q.zone === "hi" ? "80 이상" : Q.zone === "lo" ? "20 이하" : "가운데") + " · " + Q.run + "일째");
        add(tr, "td", String(Q.up.idx.length), "num"); add(tr, "td", String(Q.down.idx.length), "num"); });
      add(dl, "p", "관심종목 목록 순서 그대로이며 순위가 아닙니다." + (diff ? " 거래일 수가 다른 종목은 기록이 짧아 지나온 시기가 다릅니다." : ""));
    }
    add(box, "small", "스토캐스틱 슬로우 " + SKZ_N + "·" + SKZ_SM + "·" + SKZ_DN + " = 차트 탭 스토캐스틱 칸과 같은 셈. 빠른 %K = (종가 − " + SKZ_N + "일 최저가) ÷ (" + SKZ_N + "일 최고가 − " + SKZ_N + "일 최저가) × 100, %K = 빠른 %K 의 " + SKZ_SM + "일 평균, %D = %K 의 " + SKZ_DN + "일 평균. "
      + "20 위로 올라온 날 = 전날 %K 가 20 이하이고 그날 %K 가 20 보다 큰 날, 80 아래로 내려온 날 = 전날 %K 가 80 이상이고 그날 80 보다 작은 날. 그날의 %K 는 그날까지의 일봉만으로 셉니다. "
      + "14 · 3 · 3 과 20 · 80 은 관습값으로 고정했으며 이 종목에 맞춰 고른 값이 아닙니다. 스토캐스틱은 RSI · MFI · 볼린저 밴드와 같은 가격 기록에서 나와 서로 겹치므로 따로 센 근거가 아닙니다. "
      + "N거래일 뒤 = 그날 종가에서 N거래일 뒤 종가까지의 등락, 모든 날 = 센 기간의 모든 날에서 같은 N거래일 뒤 등락(견줄 기준). \"오른 비율\" 아래 작은 글씨 = 서로 N거래일 이상 떨어진 날만 남겨 센 비율과 95% 윌슨 구간(" + SKZ_NMIN + "번 이상일 때만). 대기 = 아직 N거래일이 안 지난 날. "
      + "저장된 확정 일봉(분할 조정, 배당 미반영) " + R[0].d + " ~ " + R[L].d + " 기준이며 1년 = 최근 252거래일. 지난 기록을 센 것일 뿐 앞으로의 방향이나 확률이 아니며, 매수·매도 추천이 아닙니다.");
  }
  window.paintChartSkz = paint;
  if (typeof window.paintChartMon === "function") { const prev = window.paintChartMon; window.paintChartMon = function () { try { prev(); } finally { try { paint(); } catch (e) { /* 이 칸이 실패해도 차트는 그대로 */ } } }; }
})();
