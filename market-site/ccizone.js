// ccizone.js — 차트 탭 "CCI 가 +100 · −100 선을 되돌아 넘은 날 뒤 움직임" 칸 (2027-01-02 07:15 개발 작업, 후보 1·3 분석 기능의 새 지표).
// CCI 20(램버트 Commodity Channel Index)이
//   "−100 아래에 있다가 −100 위로 올라온 날"과 "+100 위에 있다가 +100 아래로 내려온 날"을 찾아,
//   그날 종가에서 5·10·20거래일 뒤 종가까지 몇 % 움직였는지를 같은 기간 "모든 날"의 같은 거래일 수 뒤 움직임과 나란히 견준다(stochzone.js · sarzone.js · rsizone.js 와 같은 틀).
// 셈: 대표 가격 TP = (고가 + 저가 + 종가) ÷ 3, SMA = TP 의 20일 평균, MD = 그 20일 동안 |TP − SMA| 의 평균,
//   CCI = (TP − SMA) ÷ (0.015 × MD)(MD = 0 이면 0). 20 · 0.015 · ±100 은 관습값으로 고정(결과를 보고 바꾸지 않는다, 고정 규칙 7-9).
// 날짜 i 의 CCI 는 i 일까지의 고가 · 저가 · 종가만으로 셈한다(뒤의 날을 쓰지 않음 — node 누출 테스트, 고정 규칙 7-1).
// 서로 N거래일 이상 떨어진 날만 남긴 "겹침 없이" 비율에만 95% 윌슨 구간을 붙이고, 10번 미만이면 "표본 부족"(고정 규칙 7-4·7-5).
// CCI 는 스토캐스틱 · RSI · MFI · 볼린저 밴드와 같은 가격 기록에서 나와 서로 겹친다(고정 규칙 8) — 따로 센 근거로 보지 않는다.
// 지난 기록을 센 것일 뿐 — 신호·확률·예측·점수·순위·매수·매도 판단을 만들지 않는다. 커넥터·db 는 부르지 않는다(고른 기간·쪽만 localStorage "chart-ccz"). 글자는 textContent 로만 넣는다.
// stochzone.js 다음에 불러온다(#chartSkz 바로 뒤에 놓음). cczRows·cczCci·cczDays·cczFwd·cczApart·cczWilson·cczMed·cczSum·cczTable 은 node 로 테스트할 수 있다.
const CCZ_N = 20, CCZ_C = 0.015, CCZ_LV = 100, CCZ_HS = [5, 10, 20], CCZ_SPANS = [["1년", 252], ["전체", 0]], CCZ_NMIN = 10, CCZ_LIST = 6;   // 관습값 · 표시용 값
// 확정 일봉 중 고가 · 저가 · 종가가 모두 있는 날만(오래된 날이 앞)
const cczRows = rows => (Array.isArray(rows) ? rows : []).filter(x => x && !x.live && typeof x.d === "string" && isFinite(x.c) && x.c > 0 && isFinite(x.h) && isFinite(x.l) && x.h > 0 && x.l > 0 && x.h >= x.l);
// 날마다 CCI (값이 아직 없으면 null)
function cczCci(R, n) {
  const N = n || CCZ_N, tp = R.map(r => (r.h + r.l + r.c) / 3);
  return tp.map((v, i) => { if (i < N - 1) return null; let s = 0; for (let k = i - N + 1; k <= i; k++) s += tp[k]; const m = s / N;
    let md = 0; for (let k = i - N + 1; k <= i; k++) md += Math.abs(tp[k] - m); md /= N; return md === 0 ? 0 : (v - m) / (CCZ_C * md); });
}
// side "up" = 전날 CCI ≤ −100 이고 그날 CCI > −100, "down" = 전날 CCI ≥ +100 이고 그날 CCI < +100
function cczDays(C, side, from) { const out = []; for (let i = Math.max(1, from || 0); i < C.length; i++) { const a = C[i - 1], b = C[i]; if (a == null || b == null) continue;
  if (side === "up" ? a <= -CCZ_LV && b > -CCZ_LV : a >= CCZ_LV && b < CCZ_LV) out.push(i); } return out; }
function cczFwd(R, idx, h) { return idx.filter(i => i + h < R.length).map(i => (R[i + h].c / R[i].c - 1) * 100); }
function cczApart(idx, h) { const out = []; idx.forEach(i => { if (!out.length || i - out[out.length - 1] >= h) out.push(i); }); return out; }
function cczWilson(k, n, z) {
  if (!n) return null; const Z = z || 1.96, p = k / n, d = 1 + Z * Z / n, c = (p + Z * Z / (2 * n)) / d, w = Z * Math.sqrt(p * (1 - p) / n + Z * Z / (4 * n * n)) / d;
  return [Math.max(0, c - w), Math.min(1, c + w)];
}
const cczMed = a => { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
function cczSum(a) { const n = a.length, up = a.filter(v => v > 0).length; return { n, up, ratio: n ? up / n : null, med: cczMed(a), mean: n ? a.reduce((s, v) => s + v, 0) / n : null }; }
const cczZone = v => (v == null ? "" : v >= CCZ_LV ? "hi" : v <= -CCZ_LV ? "lo" : "mid");
// 한 종목 · 기간 한 벌. span = 최근 거래일 수(0 = 전부)
function cczTable(rows, span) {
  const R = cczRows(rows), warm = CCZ_N - 1, need = warm + 2; if (R.length < need) return { ok: false, R, n: R.length, need };
  const C = cczCci(R), L = R.length - 1, from = span ? Math.max(warm, R.length - span) : warm;
  const all = []; for (let i = from; i <= L; i++) all.push(i);
  const zn = cczZone(C[L]); let run = 0; for (let i = L; i >= 0 && C[i] != null && cczZone(C[i]) === zn; i--) run++;
  const hiDays = all.filter(i => C[i] >= CCZ_LV).length, loDays = all.filter(i => C[i] <= -CCZ_LV).length, side = s => {
    const idx = cczDays(C, s, from), last = idx.length ? idx[idx.length - 1] : null;
    return { idx, last, since: last == null ? null : L - last, after: last == null || last === L ? null : (R[L].c / R[last].c - 1) * 100,
      hs: CCZ_HS.map(h => { const ap = cczApart(idx.filter(i => i + h < R.length), h), as = cczSum(cczFwd(R, ap, h));
        return { h, sp: cczSum(cczFwd(R, idx, h)), apart: as, ci: as.n >= CCZ_NMIN ? cczWilson(as.up, as.n) : null, wait: idx.filter(i => i + h >= R.length).length }; }) };
  };
  return { ok: true, R, C, from, total: all.length, v: C[L], zone: zn, run, hiDays, loDays,
    up: side("up"), down: side("down"), base: CCZ_HS.map(h => cczSum(cczFwd(R, all, h))) };
}
if (typeof module !== "undefined") module.exports = { CCZ_N, CCZ_C, CCZ_LV, CCZ_HS, CCZ_NMIN, cczRows, cczCci, cczDays, cczFwd, cczApart, cczWilson, cczMed, cczSum, cczZone, cczTable };

if (typeof document !== "undefined" && typeof window !== "undefined") (function () {
  const KEY = "chart-ccz"; let span = 252, side = "up";
  try { const t = localStorage.getItem(KEY), v = /^\d+\|(up|down)$/.test(t || "") ? t.split("|") : []; if (CCZ_SPANS.some(x => String(x[1]) === v[0])) span = +v[0]; if (v[1]) side = v[1]; } catch (e) { /* 기본 1년 · −100 위로 올라온 날 */ }
  const pct = v => (v == null ? "–" : (Math.abs(v) < 0.05 ? "" : v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(1) + "%");
  const sgn = v => (v < 0 ? "\u2212" : v > 0 ? "+" : "") + Math.abs(v).toFixed(0);
  const tone = v => (v == null || Math.abs(v) < 0.05 ? "" : v > 0 ? "up" : "down"), ymd = d => d.slice(2).replace(/-/g, "/"), per = r => (r == null ? "–" : Math.round(r * 100) + "%");
  const money = v => (v >= 100 ? v.toFixed(2) : v >= 1 ? v.toFixed(3) : v.toPrecision(3));
  const add = (to, tag, text, c) => { const x = document.createElement(tag); if (c) x.className = c; if (text != null) x.textContent = text; to.appendChild(x); return x; };
  const SIDES = [["\u2212100 위로 올라온 날", "up"], ["+100 아래로 내려온 날", "down"]];
  const zoneName = z => (z === "hi" ? "+100 이상(평균보다 크게 위)" : z === "lo" ? "\u2212100 이하(평균보다 크게 아래)" : "\u2212100~+100 사이(가운데)");
  function make() {
    const st = document.createElement("style"), B = "#chartCcz";
    st.textContent = B + "{align-items:stretch}" + B + " .cczbig{font-size:15px;color:var(--ink);font-weight:500}" + B + " .cczsegs{display:flex;flex-wrap:wrap;gap:8px}" + B + " .seg{align-self:flex-start;background:var(--bg);flex-wrap:wrap}" + B + " .seg button{min-height:40px;padding:6px 12px}"
      + B + " svg.cczpic{width:100%;height:auto;display:block;margin:6px 0 2px}" + B + " .cczkey{font-size:11px;color:var(--muted)}"
      + B + " table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:12.5px;margin:4px 0}" + B + " th," + B + " td{padding:7px 2px;text-align:right;border-bottom:1px solid var(--line);font-weight:500;vertical-align:top;overflow-wrap:anywhere}"
      + B + " thead th{font-size:11.5px;color:var(--soft)}" + B + " th:first-child{text-align:left;width:22%}" + B + " td small," + B + " th small{display:block;font-family:var(--body);font-size:10.5px;font-weight:400;color:var(--muted);line-height:1.35}" + B + " td.cczm{font-weight:600}"
      + B + " tr[data-on] th{color:var(--ink);font-weight:700}" + B + " details summary{min-height:40px;display:flex;align-items:center;cursor:pointer;color:var(--soft)}" + B + " details summary::before{content:\"▸\";margin-right:6px}" + B + " details[open] summary::before{content:\"▾\"}";
    document.head.appendChild(st);
    const box = document.createElement("section"); box.id = "chartCcz"; box.className = "cdd"; box.setAttribute("aria-label", "CCI 가 +100 · −100 선을 되돌아 넘은 날 뒤 움직임");
    box.addEventListener("click", e => {
      const n = e.target.closest("button[data-cczn]"), s = e.target.closest("button[data-cczs]"); if (!n && !s) return;
      if (n) span = +n.dataset.cczn; else side = s.dataset.cczs;
      try { localStorage.setItem(KEY, span + "|" + side); } catch (x) { /* 기억만 못 함 */ }
      paint(); const f = box.querySelector(n ? '[data-cczn="' + span + '"]' : '[data-cczs="' + side + '"]'); if (f) f.focus({ preventScroll: true });
    });
    return box;
  }
  const segOf = (to, label, list, cur, key) => { const g = add(to, "div", null, "seg"); g.setAttribute("role", "group"); g.setAttribute("aria-label", label);
    list.forEach(([t, v]) => { const x = add(g, "button", t); x.type = "button"; x.dataset[key] = String(v); x.setAttribute("aria-pressed", String(v === cur)); }); };
  // 최근 60거래일 CCI 선 + 0 · ±100 점선 작은 그림(세로 폭은 그 60일 값과 ±150 가운데 큰 쪽, 최대 ±400 에서 자름)
  function pic(to, T) {
    const C = T.C, R = T.R, L = R.length - 1, a = Math.max(0, L - 59), W = 340, H = 110, NS = "http://www.w3.org/2000/svg";
    let top = 150; for (let i = a; i <= L; i++) if (C[i] != null) top = Math.max(top, Math.abs(C[i])); top = Math.min(400, Math.ceil(top / 50) * 50);
    const clip = v => Math.max(-top, Math.min(top, v)), x = i => 4 + (i - a) / Math.max(1, L - a) * (W - 34), y = v => 6 + (top - clip(v)) / (2 * top) * (H - 12);
    const svg = document.createElementNS(NS, "svg"); svg.setAttribute("viewBox", "0 0 " + W + " " + H); svg.setAttribute("class", "cczpic"); svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", "최근 " + (L - a + 1) + "거래일 CCI " + CCZ_N); to.appendChild(svg);
    [[CCZ_LV, "4 4"], [0, "1 3"], [-CCZ_LV, "4 4"]].forEach(([v, dash]) => { const ln = document.createElementNS(NS, "line"); ln.setAttribute("x1", "4"); ln.setAttribute("x2", String(W - 30)); ln.setAttribute("y1", y(v).toFixed(1)); ln.setAttribute("y2", y(v).toFixed(1));
      ln.setAttribute("stroke", "var(--muted)"); ln.setAttribute("stroke-dasharray", dash); ln.setAttribute("stroke-width", "1"); svg.appendChild(ln);
      const tx = document.createElementNS(NS, "text"); tx.setAttribute("x", String(W - 27)); tx.setAttribute("y", (y(v) + 4).toFixed(1)); tx.setAttribute("font-size", "11"); tx.setAttribute("fill", "var(--muted)"); tx.textContent = v > 0 ? "+" + v : v < 0 ? "\u2212" + (-v) : "0"; svg.appendChild(tx); });
    let pts = ""; for (let i = a; i <= L; i++) if (C[i] != null) pts += x(i).toFixed(1) + "," + y(C[i]).toFixed(1) + " ";
    if (pts) { const pl = document.createElementNS(NS, "polyline"); pl.setAttribute("points", pts.trim()); pl.setAttribute("fill", "none"); pl.setAttribute("stroke", "var(--ink)"); pl.setAttribute("stroke-width", "1.6"); svg.appendChild(pl); }
    [["up", "var(--up, #2e9e6a)"], ["down", "var(--down, #d9534f)"]].forEach(([s, col]) => T[s].idx.filter(i => i >= a).forEach(i => { const c = document.createElementNS(NS, "circle");
      c.setAttribute("cx", x(i).toFixed(1)); c.setAttribute("cy", y(C[i]).toFixed(1)); c.setAttribute("r", "3"); c.setAttribute("fill", col); svg.appendChild(c); }));
    add(to, "p", "선 = CCI " + CCZ_N + " · 점선 = +100 · 0 · \u2212100" + (top < 400 ? "" : "(±400 밖은 가장자리에 붙여 그림)") + ". 초록 점 = \u2212100 위로 올라온 날, 빨강 점 = +100 아래로 내려온 날. " + ymd(R[a].d) + " ~ " + ymd(R[L].d) + ".", "cczkey");
  }
  function paint() {
    if (typeof books === "undefined" || typeof state === "undefined") return;
    const after = ["chartSkz", "chartPsr", "chartMfz", "chartRsz", "chartWky", "chartDrg", "chartVrl", "chartRsl", "chartBst", "chartDd"].map(i => document.getElementById(i)).find(x => x && x.parentNode); if (!after) return;
    const box = document.getElementById("chartCcz") || make(); if (after.nextElementSibling !== box) after.after(box);
    const sym = state.sym, b = sym ? books[sym] : null; if (!b || !b.rows) { box.hidden = true; box.textContent = ""; return; }
    const T = cczTable(b.rows, span); box.hidden = false; box.textContent = ""; add(box, "b", "CCI 가 \u00b1100 을 되돌아 넘은 날 뒤 · " + sym);
    if (!T.ok) { add(box, "p", "기록이 모자랍니다", "cczbig"); add(box, "p", "고가 · 저가 · 종가가 모두 있는 저장 일봉이 " + T.n + "일뿐이라 CCI 를 아직 셀 수 없습니다(" + T.need + "일 이상일 때 셉니다).", "cddw"); return; }
    const R = T.R, L = R.length - 1, big = add(box, "p", "지금 CCI " + sgn(T.v) + " · " + zoneName(T.zone) + " · ", "cczbig"); add(big, "span", T.run + "거래일째", "num");
    add(box, "p", ymd(R[L].d) + " 종가 " + money(R[L].c) + " 기준. CCI 는 그날 대표 가격(고가 · 저가 · 종가 평균)이 " + CCZ_N + "일 평균에서 평소 흔들림의 몇 배만큼 떨어졌는지를 나타냅니다(+100 · \u2212100 = 평소 흔들림의 약 1.5배).");
    pic(box, T);
    const nU = T.up.idx.length, nD = T.down.idx.length;
    add(box, "p", (span && T.total === span ? "최근 1년" : span ? "저장된 기록 전체(1년보다 짧음)" : "저장된 전체") + "(" + ymd(R[T.from].d) + " ~ " + ymd(R[L].d) + ", " + T.total + "거래일) 동안 CCI 가 +100 이상이었던 날 " + T.hiDays + "일 · \u2212100 이하 " + T.loDays + "일, "
      + "\u2212100 위로 올라온 날 " + nU + "번 · +100 아래로 내려온 날 " + nD + "번.");
    const w = add(box, "div", null, "cczsegs"); segOf(w, "센 기간", CCZ_SPANS, span, "cczn"); segOf(w, "넘은 쪽", SIDES, side, "cczs");
    const Z = T[side], lab = side === "up" ? "\u2212100 아래에서 \u2212100 위로 올라온 날" : "+100 위에서 +100 아래로 내려온 날";
    if (!Z.idx.length) add(box, "p", "이 기간에는 " + lab + "이 없었습니다. 견줄 기록이 없어 아래에는 모든 날의 움직임만 적습니다.", "cddw");
    else add(box, "p", "가장 최근 " + lab + ": " + ymd(R[Z.last].d) + (Z.since ? " — 그 뒤 " + Z.since + "거래일 동안 " + pct(Z.after) + "(" + ymd(R[L].d) + " 종가까지)." : " — 마지막 거래일입니다."), "cddn");
    const t = add(box, "table"); t.setAttribute("aria-label", lab + "과 모든 날의 며칠 뒤 등락");
    const hr = add(add(t, "thead"), "tr"); [["뒤", ""], [side === "up" ? "\u2212100 위로" : "+100 아래로", "가운데 값"], ["오른 비율", "겹침 없이"], ["모든 날", "가운데 · 오른"]].forEach(([a, c]) => { const th = add(hr, "th", a); th.scope = "col"; if (c) add(th, "small", c); });
    const tb = add(t, "tbody");
    Z.hs.forEach((x, j) => {
      const tr = add(tb, "tr"), th = add(tr, "th", x.h + "거래일"); th.scope = "row"; add(th, "small", x.sp.n + "번" + (x.wait ? " · 대기 " + x.wait : ""));
      const a = add(tr, "td", pct(x.sp.med), "num cczm " + tone(x.sp.med)); add(a, "small", x.sp.n ? "평균 " + pct(x.sp.mean) : "기록 없음");
      const r = add(tr, "td", per(x.sp.ratio), "num"); add(r, "small", !x.sp.n ? "" : x.apart.n < CCZ_NMIN ? "표본 부족(" + x.apart.n + "번)" : per(x.apart.ratio) + " (" + per(x.ci[0]) + "~" + per(x.ci[1]) + ")");
      const base = T.base[j], c = add(tr, "td", pct(base.med), "num " + tone(base.med)); add(c, "small", "오른 " + per(base.ratio) + " · " + base.n + "번");
    });
    const few = Z.hs.filter(x => x.sp.n && x.apart.n < CCZ_NMIN);
    if (few.length) add(box, "p", few.map(x => x.h + "거래일").join("·") + "은 서로 겹치지 않는 날이 " + CCZ_NMIN + "번이 안 돼 구간을 계산하지 않았습니다(표본 부족). 이 표만으로 높다·낮다를 말하기 어렵습니다.", "cddw");
    if (Z.idx.length) {
      const dt = add(box, "details"); add(dt, "summary", "최근 " + lab + " (" + Math.min(CCZ_LIST, Z.idx.length) + "번)");
      const t2 = add(dt, "table"); t2.setAttribute("aria-label", "최근 " + lab);
      const h2 = add(add(t2, "thead"), "tr"); [["날", "그날 CCI"], ["그날 종가", ""], ["5일 뒤", ""], ["20일 뒤", ""]].forEach(([a, c]) => { const th = add(h2, "th", a); th.scope = "col"; if (c) add(th, "small", c); });
      const tb2 = add(t2, "tbody");
      Z.idx.slice(-CCZ_LIST).reverse().forEach(i => { const tr = add(tb2, "tr"), th = add(tr, "th", ymd(R[i].d), "num"); th.scope = "row"; add(th, "small", "CCI " + sgn(T.C[i]) + " (전날 " + sgn(T.C[i - 1]) + ")");
        add(tr, "td", money(R[i].c), "num"); [5, 20].forEach(h => { const f = i + h < R.length ? (R[i + h].c / R[i].c - 1) * 100 : null; add(tr, "td", f == null ? "아직" : pct(f), "num " + tone(f)); }); });
    }
    const list = typeof stripOrder === "function" ? stripOrder().filter(s => books[s] && books[s].rows) : [];
    if (list.length > 1) {
      const dl = add(box, "details"); add(dl, "summary", "관심종목을 같은 기간으로 세면 (" + list.length + "종목)");
      const t3 = add(dl, "table"); t3.setAttribute("aria-label", "관심종목마다 지금 CCI 와 되돌아 넘은 횟수");
      const h3 = add(add(t3, "thead"), "tr"); [["종목", "거래일"], ["지금 CCI", "구간 · 며칠째"], ["\u2212100 위로", "번"], ["+100 아래로", "번"]].forEach(([a, c]) => { const th = add(h3, "th", a); th.scope = "col"; if (c) add(th, "small", c); });
      const tb3 = add(t3, "tbody"); let diff = false;
      list.forEach(s => { const Q = s === sym ? T : cczTable(books[s].rows, span), tr = add(tb3, "tr"), th = add(tr, "th", s); th.scope = "row"; if (s === sym) tr.dataset.on = "1";
        if (!Q.ok) { add(th, "small", Q.n + "일"); add(tr, "td", "기록 부족", "").colSpan = 3; diff = true; return; }
        if (Q.total !== T.total) diff = true; add(th, "small", Q.total + "일"); const v = add(tr, "td", sgn(Q.v), "num"); add(v, "small", (Q.zone === "hi" ? "+100 이상" : Q.zone === "lo" ? "\u2212100 이하" : "가운데") + " · " + Q.run + "일째");
        add(tr, "td", String(Q.up.idx.length), "num"); add(tr, "td", String(Q.down.idx.length), "num"); });
      add(dl, "p", "관심종목 목록 순서 그대로이며 순위가 아닙니다." + (diff ? " 거래일 수가 다른 종목은 기록이 짧아 지나온 시기가 다릅니다." : ""));
    }
    add(box, "small", "CCI " + CCZ_N + "(램버트) = (대표 가격 − 대표 가격의 " + CCZ_N + "일 평균) ÷ (" + CCZ_C + " × 그 " + CCZ_N + "일 동안 평균과 떨어진 폭의 평균). 대표 가격 = (고가 + 저가 + 종가) ÷ 3. "
      + "\u2212100 위로 올라온 날 = 전날 CCI 가 \u2212100 이하이고 그날 \u2212100 보다 큰 날, +100 아래로 내려온 날 = 전날 CCI 가 +100 이상이고 그날 +100 보다 작은 날. 그날의 CCI 는 그날까지의 일봉만으로 셉니다. "
      + CCZ_N + " · " + CCZ_C + " · \u00b1100 은 관습값으로 고정했으며 이 종목에 맞춰 고른 값이 아닙니다. CCI 는 스토캐스틱 · RSI · MFI · 볼린저 밴드와 같은 가격 기록에서 나와 서로 겹치므로 따로 센 근거가 아닙니다. "
      + "N거래일 뒤 = 그날 종가에서 N거래일 뒤 종가까지의 등락, 모든 날 = 센 기간의 모든 날에서 같은 N거래일 뒤 등락(견줄 기준). \"오른 비율\" 아래 작은 글씨 = 서로 N거래일 이상 떨어진 날만 남겨 센 비율과 95% 윌슨 구간(" + CCZ_NMIN + "번 이상일 때만). 대기 = 아직 N거래일이 안 지난 날. "
      + "저장된 확정 일봉(분할 조정, 배당 미반영) " + R[0].d + " ~ " + R[L].d + " 기준이며 1년 = 최근 252거래일. 지난 기록을 센 것일 뿐 앞으로의 방향이나 확률이 아니며, 매수·매도 추천이 아닙니다.");
  }
  window.paintChartCcz = paint;
  if (typeof window.paintChartMon === "function") { const prev = window.paintChartMon; window.paintChartMon = function () { try { prev(); } finally { try { paint(); } catch (e) { /* 이 칸이 실패해도 차트는 그대로 */ } } }; }
})();
