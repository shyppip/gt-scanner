// hazone.js — 차트 탭 "하이킨아시 봉 색이 바뀐 날 뒤 움직임" 칸 (2027-01-02 16:31 개발 작업, 후보 1·3 분석 기능의 새 지표).
// 하이킨아시(Heikin-Ashi) 봉:
//   HA 종가 = (그날 시가 + 고가 + 저가 + 종가) ÷ 4,
//   HA 시가 = (전날 HA 시가 + 전날 HA 종가) ÷ 2 — 첫날만 (시가 + 종가) ÷ 2,
//   HA 고가 = 고가 · HA 시가 · HA 종가 중 가장 큰 값, HA 저가 = 저가 · HA 시가 · HA 종가 중 가장 작은 값.
//   HA 종가 > HA 시가 = 초록 봉, < = 빨강 봉, 같으면 색 없음(트레이딩뷰 "Heikin Ashi" 봉과 같은 셈).
//   HA 시가가 전날 값을 이어 받으므로 날짜 i 의 봉은 i 일까지의 일봉만으로 정해진다(뒤의 날을 쓰지 않음 — node 누출 테스트, 고정 규칙 7-1).
//   첫날 값에서 시작한 차이는 하루마다 절반으로 줄어들므로 처음 HAK_WARM(10)거래일은 색이 바뀐 날로 세지 않는다.
// "빨강에서 초록으로 바뀐 날"(전날 빨강, 그날 초록)과 "초록에서 빨강으로 바뀐 날"(전날 초록, 그날 빨강)을 찾아,
//   그날 종가(실제 종가)에서 5·10·20거래일 뒤 종가까지 몇 % 움직였는지를 같은 기간 "모든 날"의 같은 거래일 수 뒤 움직임과 나란히 견준다(roczone.js · ichzone.js 와 같은 틀).
// 지금 봉의 색 · 며칠째 · 아래(초록) 또는 위(빨강) 꼬리가 없는지도 사실로만 적는다.
// 이동평균(mav.js) · 캔들(candle.js) · SAR(sarzone.js) 칸과 같은 가격 기록에서 나와 서로 겹친다(고정 규칙 8) — 따로 센 근거로 보지 않는다.
// 서로 N거래일 이상 떨어진 날만 남긴 "겹침 없이" 비율에만 95% 윌슨 구간을 붙이고, 10번 미만이면 "표본 부족"(고정 규칙 7-4·7-5).
// 셈법에 고를 값(기간 수)이 없다. 10 은 시작값 영향을 줄이는 표시용 값으로 고정(결과를 보고 바꾸지 않는다, 고정 규칙 7-9).
// 지난 기록을 센 것일 뿐 — 신호·확률·예측·점수·순위·매수·매도 판단을 만들지 않는다. 커넥터·db 는 부르지 않는다(고른 기간·쪽만 localStorage "chart-hak"). 글자는 textContent 로만 넣는다.
// ichzone.js 다음에 불러온다(#chartIch 바로 뒤에 놓음). hakRows·hakBars·hakColor·hakDays·hakFwd·hakApart·hakWilson·hakMed·hakSum·hakTable 은 node 로 테스트할 수 있다.
const HAK_WARM = 10, HAK_HS = [5, 10, 20], HAK_SPANS = [["1년", 252], ["전체", 0]], HAK_NMIN = 10, HAK_LIST = 6;   // 표시용 값
// 확정 일봉 중 시가 · 고가 · 저가 · 종가가 모두 있는 날만(오래된 날이 앞)
const hakRows = rows => (Array.isArray(rows) ? rows : []).filter(x => x && !x.live && typeof x.d === "string" && [x.o, x.h, x.l, x.c].every(v => isFinite(v) && v > 0) && x.h >= x.l);
// 날마다 하이킨아시 봉 {o, h, l, c, k: 1 초록 | −1 빨강 | 0 같음}. 아주 작은 차이(값의 1e−9 배 미만)는 같음으로
function hakBars(R) {
  const out = []; let po = null, pc = null;
  R.forEach((r, i) => {
    const c = (r.o + r.h + r.l + r.c) / 4, o = i === 0 ? (r.o + r.c) / 2 : (po + pc) / 2, d = c - o;
    const k = Math.abs(d) < Math.abs(c) * 1e-9 ? 0 : d > 0 ? 1 : -1;
    out.push({ o, h: Math.max(r.h, o, c), l: Math.min(r.l, o, c), c, k }); po = o; pc = c;
  });
  return out;
}
const hakColor = k => (k === 1 ? "green" : k === -1 ? "red" : k === 0 ? "flat" : "");
// side "up" = 빨강 → 초록으로 바뀐 날, "down" = 초록 → 빨강. from 보다 앞 날과 처음 HAK_WARM 일은 세지 않음
function hakDays(B, side, from) { const out = []; for (let i = Math.max(HAK_WARM, 1, from || 0); i < B.length; i++) { const p = B[i - 1].k, q = B[i].k;
  if (side === "up" ? p === -1 && q === 1 : p === 1 && q === -1) out.push(i); } return out; }
function hakFwd(R, idx, h) { return idx.filter(i => i + h < R.length).map(i => (R[i + h].c / R[i].c - 1) * 100); }
function hakApart(idx, h) { const out = []; idx.forEach(i => { if (!out.length || i - out[out.length - 1] >= h) out.push(i); }); return out; }
function hakWilson(k, n, z) {
  if (!n) return null; const Z = z || 1.96, p = k / n, d = 1 + Z * Z / n, c = (p + Z * Z / (2 * n)) / d, w = Z * Math.sqrt(p * (1 - p) / n + Z * Z / (4 * n * n)) / d;
  return [Math.max(0, c - w), Math.min(1, c + w)];
}
const hakMed = a => { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
function hakSum(a) { const n = a.length, up = a.filter(v => v > 0).length; return { n, up, ratio: n ? up / n : null, med: hakMed(a), mean: n ? a.reduce((s, v) => s + v, 0) / n : null }; }
// 한 종목 · 기간 한 벌. span = 최근 거래일 수(0 = 전부)
function hakTable(rows, span) {
  const R = hakRows(rows), need = HAK_WARM + 2; if (R.length < need) return { ok: false, R, n: R.length, need };
  const B = hakBars(R), L = R.length - 1, from = span ? Math.max(HAK_WARM, R.length - span) : HAK_WARM;
  const all = []; for (let i = from; i <= L; i++) all.push(i);
  const k = B[L].k; let run = 0; for (let i = L; i >= 0 && B[i].k === k; i--) run++;
  const greenDays = all.filter(i => B[i].k === 1).length, redDays = all.filter(i => B[i].k === -1).length;
  const tol = Math.abs(B[L].c) * 1e-9, noTail = k === 1 ? Math.abs(B[L].l - B[L].o) <= tol : k === -1 ? Math.abs(B[L].h - B[L].o) <= tol : false;
  let tail = 0; for (let i = L; i >= from; i--) { const x = B[i], t = Math.abs(x.c) * 1e-9; if (x.k === k && k !== 0 && (k === 1 ? Math.abs(x.l - x.o) <= t : Math.abs(x.h - x.o) <= t)) tail++; else break; }
  const side = s => {
    const idx = hakDays(B, s, from), last = idx.length ? idx[idx.length - 1] : null;
    return { idx, last, since: last == null ? null : L - last, after: last == null || last === L ? null : (R[L].c / R[last].c - 1) * 100,
      hs: HAK_HS.map(h => { const ap = hakApart(idx.filter(i => i + h < R.length), h), as = hakSum(hakFwd(R, ap, h));
        return { h, sp: hakSum(hakFwd(R, idx, h)), apart: as, ci: as.n >= HAK_NMIN ? hakWilson(as.up, as.n) : null, wait: idx.filter(i => i + h >= R.length).length }; }) };
  };
  return { ok: true, R, B, from, total: all.length, c: R[L].c, ha: B[L], k, color: hakColor(k), run, noTail, tailRun: tail, greenDays, redDays,
    up: side("up"), down: side("down"), base: HAK_HS.map(h => hakSum(hakFwd(R, all, h))) };
}
if (typeof module !== "undefined") module.exports = { HAK_WARM, HAK_HS, HAK_NMIN, hakRows, hakBars, hakColor, hakDays, hakFwd, hakApart, hakWilson, hakMed, hakSum, hakTable };

if (typeof document !== "undefined" && typeof window !== "undefined") (function () {
  const KEY = "chart-hak"; let span = 252, side = "up";
  try { const t = localStorage.getItem(KEY), v = /^\d+\|(up|down)$/.test(t || "") ? t.split("|") : []; if (HAK_SPANS.some(x => String(x[1]) === v[0])) span = +v[0]; if (v[1]) side = v[1]; } catch (e) { /* 기본 1년 · 초록으로 바뀐 날 */ }
  const pct = v => (v == null ? "–" : (Math.abs(v) < 0.05 ? "" : v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(1) + "%");
  const tone = v => (v == null || Math.abs(v) < 0.05 ? "" : v > 0 ? "up" : "down"), ymd = d => d.slice(2).replace(/-/g, "/"), per = r => (r == null ? "–" : Math.round(r * 100) + "%");
  const money = v => (v == null ? "–" : v >= 100 ? v.toFixed(2) : v >= 1 ? v.toFixed(3) : v.toPrecision(3));
  const add = (to, tag, text, c) => { const x = document.createElement(tag); if (c) x.className = c; if (text != null) x.textContent = text; to.appendChild(x); return x; };
  const SIDES = [["초록으로 바뀐 날", "up"], ["빨강으로 바뀐 날", "down"]];
  const colorName = k => (k === 1 ? "하이킨아시 초록 봉(HA 종가 > HA 시가)" : k === -1 ? "하이킨아시 빨강 봉(HA 종가 < HA 시가)" : "하이킨아시 봉 색 없음(HA 종가 = HA 시가)");
  const colorShort = k => (k === 1 ? "초록" : k === -1 ? "빨강" : "같음");
  function make() {
    const st = document.createElement("style"), B = "#chartHak";
    st.textContent = B + "{align-items:stretch}" + B + " .hakbig{font-size:15px;color:var(--ink);font-weight:500}" + B + " .haksegs{display:flex;flex-wrap:wrap;gap:8px}" + B + " .seg{align-self:flex-start;background:var(--bg);flex-wrap:wrap}" + B + " .seg button{min-height:40px;padding:6px 12px}"
      + B + " svg.hakpic{width:100%;height:auto;display:block;margin:6px 0 2px}" + B + " .hakkey{font-size:11px;color:var(--muted)}"
      + B + " table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:12.5px;margin:4px 0}" + B + " th," + B + " td{padding:7px 2px;text-align:right;border-bottom:1px solid var(--line);font-weight:500;vertical-align:top;overflow-wrap:anywhere}"
      + B + " thead th{font-size:11.5px;color:var(--soft)}" + B + " th:first-child{text-align:left;width:22%}" + B + " td small," + B + " th small{display:block;font-family:var(--body);font-size:10.5px;font-weight:400;color:var(--muted);line-height:1.35}" + B + " td.hakm{font-weight:600}"
      + B + " tr[data-on] th{color:var(--ink);font-weight:700}" + B + " details summary{min-height:40px;display:flex;align-items:center;cursor:pointer;color:var(--soft)}" + B + " details summary::before{content:\"▸\";margin-right:6px}" + B + " details[open] summary::before{content:\"▾\"}";
    document.head.appendChild(st);
    const box = document.createElement("section"); box.id = "chartHak"; box.className = "cdd"; box.setAttribute("aria-label", "하이킨아시 봉 색이 바뀐 날 뒤 움직임");
    box.addEventListener("click", e => {
      const n = e.target.closest("button[data-hakn]"), s = e.target.closest("button[data-haks]"); if (!n && !s) return;
      if (n) span = +n.dataset.hakn; else side = s.dataset.haks;
      try { localStorage.setItem(KEY, span + "|" + side); } catch (x) { /* 기억만 못 함 */ }
      paint(); const f = box.querySelector(n ? '[data-hakn="' + span + '"]' : '[data-haks="' + side + '"]'); if (f) f.focus({ preventScroll: true });
    });
    return box;
  }
  const segOf = (to, label, list, cur, key) => { const g = add(to, "div", null, "seg"); g.setAttribute("role", "group"); g.setAttribute("aria-label", label);
    list.forEach(([t, v]) => { const x = add(g, "button", t); x.type = "button"; x.dataset[key] = String(v); x.setAttribute("aria-pressed", String(v === cur)); }); };
  // 최근 60거래일 하이킨아시 봉(초록 · 빨강) + 색이 바뀐 날 동그라미. 세로는 그 60일 HA 고가 · 저가 범위
  function pic(to, T) {
    const Bs = T.B, R = T.R, L = R.length - 1, a = Math.max(0, L - 59), W = 340, H = 130, NS = "http://www.w3.org/2000/svg";
    let lo = Infinity, hi = -Infinity; for (let i = a; i <= L; i++) { if (Bs[i].l < lo) lo = Bs[i].l; if (Bs[i].h > hi) hi = Bs[i].h; }
    if (!(hi > lo)) { hi = lo * 1.01 + 1e-9; }
    const n = L - a + 1, bw = (W - 8) / n, x = i => 4 + (i - a) * bw, y = v => 12 + (hi - v) / (hi - lo) * (H - 24);
    const svg = document.createElementNS(NS, "svg"); svg.setAttribute("viewBox", "0 0 " + W + " " + H); svg.setAttribute("class", "hakpic"); svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", "최근 " + n + "거래일 하이킨아시 봉(초록 = HA 종가가 HA 시가보다 높음, 빨강 = 낮음)"); to.appendChild(svg);
    for (let i = a; i <= L; i++) {
      const b = Bs[i], col = b.k === 1 ? "var(--up, #2e9e6a)" : b.k === -1 ? "var(--down, #d9534f)" : "var(--muted)", cx = x(i) + bw / 2;
      const w = document.createElementNS(NS, "line"); w.setAttribute("x1", cx.toFixed(1)); w.setAttribute("x2", cx.toFixed(1)); w.setAttribute("y1", y(b.h).toFixed(1)); w.setAttribute("y2", y(b.l).toFixed(1)); w.setAttribute("stroke", col); w.setAttribute("stroke-width", "1"); svg.appendChild(w);
      const top = y(Math.max(b.o, b.c)), bot = y(Math.min(b.o, b.c)), r = document.createElementNS(NS, "rect");
      r.setAttribute("x", (x(i) + bw * 0.15).toFixed(1)); r.setAttribute("width", Math.max(1, bw * 0.7).toFixed(1)); r.setAttribute("y", top.toFixed(1)); r.setAttribute("height", Math.max(0.8, bot - top).toFixed(1)); r.setAttribute("fill", col); svg.appendChild(r);
    }
    [["up", "var(--up, #2e9e6a)"], ["down", "var(--down, #d9534f)"]].forEach(([s, col]) => T[s].idx.filter(i => i >= a).forEach(i => { const c = document.createElementNS(NS, "circle");
      c.setAttribute("cx", (x(i) + bw / 2).toFixed(1)); c.setAttribute("cy", s === "up" ? String(H - 4) : "4"); c.setAttribute("r", "3"); c.setAttribute("fill", "none"); c.setAttribute("stroke", col); c.setAttribute("stroke-width", "1.8"); svg.appendChild(c); }));
    add(to, "p", "봉 = 그날 하이킨아시 봉(몸통 = HA 시가 ~ HA 종가, 선 = HA 고가 ~ 저가, 초록 = HA 종가가 HA 시가보다 높음 · 빨강 = 낮음). 아래쪽 초록 동그라미 = 빨강에서 초록으로 바뀐 날, 위쪽 빨강 동그라미 = 초록에서 빨강으로 바뀐 날. "
      + ymd(R[a].d) + " ~ " + ymd(R[L].d) + " (세로 " + money(lo) + " ~ " + money(hi) + "). 실제 가격 봉이 아니라 평균을 낸 봉입니다.", "hakkey");
  }
  function paint() {
    if (typeof books === "undefined" || typeof state === "undefined") return;
    const after = ["chartIch", "chartRoc", "chartObv", "chartCmf", "chartKlt", "chartAro", "chartCcz", "chartSkz", "chartPsr", "chartMfz", "chartRsz", "chartWky", "chartDrg", "chartVrl", "chartRsl", "chartBst", "chartDd"].map(i => document.getElementById(i)).find(x => x && x.parentNode); if (!after) return;
    const box = document.getElementById("chartHak") || make(); if (after.nextElementSibling !== box) after.after(box);
    const sym = state.sym, b = sym ? books[sym] : null; if (!b || !b.rows) { box.hidden = true; box.textContent = ""; return; }
    const T = hakTable(b.rows, span); box.hidden = false; box.textContent = ""; add(box, "b", "하이킨아시 봉 색이 바뀐 날 뒤 · " + sym);
    if (!T.ok) { add(box, "p", "기록이 모자랍니다", "hakbig"); add(box, "p", "시가 · 고가 · 저가 · 종가가 모두 있는 저장 일봉이 " + T.n + "일뿐이라 하이킨아시 봉 색이 바뀐 날을 아직 셀 수 없습니다(" + T.need + "일 이상일 때 셉니다).", "cddw"); return; }
    const R = T.R, L = R.length - 1, H = T.ha;
    const big = add(box, "p", colorName(T.k) + " · ", "hakbig"); add(big, "span", T.run + "거래일째", "num");
    add(box, "p", ymd(R[L].d) + " 하이킨아시 봉: HA 시가 " + money(H.o) + " · HA 종가 " + money(H.c) + " · HA 고가 " + money(H.h) + " · HA 저가 " + money(H.l) + " (실제 종가 " + money(T.c) + "). "
      + (T.k === 1 ? (T.noTail ? "아래 꼬리가 없는 초록 봉입니다(HA 저가 = HA 시가" + (T.tailRun > 1 ? ", 이런 봉 " + T.tailRun + "거래일째" : "") + ")." : "아래 꼬리가 있는 초록 봉입니다.")
        : T.k === -1 ? (T.noTail ? "위 꼬리가 없는 빨강 봉입니다(HA 고가 = HA 시가" + (T.tailRun > 1 ? ", 이런 봉 " + T.tailRun + "거래일째" : "") + ")." : "위 꼬리가 있는 빨강 봉입니다.") : "")
      + " 꼬리 이야기는 봉 모양을 적은 것일 뿐 힘의 크기나 앞날을 뜻하지 않습니다.");
    pic(box, T);
    const nU = T.up.idx.length, nD = T.down.idx.length;
    add(box, "p", (span && T.total === span ? "최근 1년" : span ? "저장된 기록 전체(1년보다 짧음)" : "저장된 전체") + "(" + ymd(R[T.from].d) + " ~ " + ymd(R[L].d) + ", " + T.total + "거래일) 동안 초록 봉 " + T.greenDays + "일 · 빨강 봉 " + T.redDays + "일, "
      + "빨강에서 초록으로 바뀐 날 " + nU + "번 · 초록에서 빨강으로 바뀐 날 " + nD + "번.");
    const w = add(box, "div", null, "haksegs"); segOf(w, "센 기간", HAK_SPANS, span, "hakn"); segOf(w, "바뀐 쪽", SIDES, side, "haks");
    const Z = T[side], lab = side === "up" ? "하이킨아시 봉이 빨강에서 초록으로 바뀐 날" : "하이킨아시 봉이 초록에서 빨강으로 바뀐 날";
    if (!Z.idx.length) add(box, "p", "이 기간에는 " + lab + "이 없었습니다. 견줄 기록이 없어 아래에는 모든 날의 움직임만 적습니다.", "cddw");
    else add(box, "p", "가장 최근 " + lab + ": " + ymd(R[Z.last].d) + (Z.since ? " — 그 뒤 " + Z.since + "거래일 동안 " + pct(Z.after) + "(" + ymd(R[L].d) + " 종가까지)." : " — 마지막 거래일입니다."), "cddn");
    const t = add(box, "table"); t.setAttribute("aria-label", lab + "과 모든 날의 며칠 뒤 등락");
    const hr = add(add(t, "thead"), "tr"); [["뒤", ""], [side === "up" ? "초록으로 바뀐 날" : "빨강으로 바뀐 날", "가운데 값"], ["오른 비율", "겹침 없이"], ["모든 날", "가운데 · 오른"]].forEach(([a, c]) => { const th = add(hr, "th", a); th.scope = "col"; if (c) add(th, "small", c); });
    const tb = add(t, "tbody");
    Z.hs.forEach((x, j) => {
      const tr = add(tb, "tr"), th = add(tr, "th", x.h + "거래일"); th.scope = "row"; add(th, "small", x.sp.n + "번" + (x.wait ? " · 대기 " + x.wait : ""));
      const a = add(tr, "td", pct(x.sp.med), "num hakm " + tone(x.sp.med)); add(a, "small", x.sp.n ? "평균 " + pct(x.sp.mean) : "기록 없음");
      const r = add(tr, "td", per(x.sp.ratio), "num"); add(r, "small", !x.sp.n ? "" : x.apart.n < HAK_NMIN ? "표본 부족(" + x.apart.n + "번)" : per(x.apart.ratio) + " (" + per(x.ci[0]) + "~" + per(x.ci[1]) + ")");
      const base = T.base[j], c = add(tr, "td", pct(base.med), "num " + tone(base.med)); add(c, "small", "오른 " + per(base.ratio) + " · " + base.n + "번");
    });
    const few = Z.hs.filter(x => x.sp.n && x.apart.n < HAK_NMIN);
    if (few.length) add(box, "p", few.map(x => x.h + "거래일").join("·") + "은 서로 겹치지 않는 날이 " + HAK_NMIN + "번이 안 돼 구간을 계산하지 않았습니다(표본 부족). 이 표만으로 높다·낮다를 말하기 어렵습니다.", "cddw");
    const ok = Z.hs.filter(x => x.ci && x.ci[0] <= 0.5 && x.ci[1] >= 0.5);
    if (ok.length) add(box, "p", ok.map(x => x.h + "거래일").join("·") + "은 겹침 없이 센 오른 비율의 95% 구간에 50% 가 들어 있어 반반과 구별되지 않습니다.", "cddw");
    if (Z.idx.length) {
      const dt = add(box, "details"); add(dt, "summary", "최근 " + lab + " (" + Math.min(HAK_LIST, Z.idx.length) + "번)");
      const t2 = add(dt, "table"); t2.setAttribute("aria-label", "최근 " + lab);
      const h2 = add(add(t2, "thead"), "tr"); [["날", "앞 색 며칠"], ["그날 종가", ""], ["5일 뒤", ""], ["20일 뒤", ""]].forEach(([a, c]) => { const th = add(h2, "th", a); th.scope = "col"; if (c) add(th, "small", c); });
      const tb2 = add(t2, "tbody");
      Z.idx.slice(-HAK_LIST).reverse().forEach(i => { const tr = add(tb2, "tr"), th = add(tr, "th", ymd(R[i].d), "num"); th.scope = "row";
        let k = 0; for (let j = i - 1; j >= 0 && T.B[j].k === T.B[i - 1].k; j--) k++; add(th, "small", colorShort(T.B[i - 1].k) + " " + k + "일");
        add(tr, "td", money(R[i].c), "num"); [5, 20].forEach(h => { const f = i + h < R.length ? (R[i + h].c / R[i].c - 1) * 100 : null; add(tr, "td", f == null ? "아직" : pct(f), "num " + tone(f)); }); });
    }
    const list = typeof stripOrder === "function" ? stripOrder().filter(s => books[s] && books[s].rows) : [];
    if (list.length > 1) {
      const dl = add(box, "details"); add(dl, "summary", "관심종목을 같은 기간으로 세면 (" + list.length + "종목)");
      const t3 = add(dl, "table"); t3.setAttribute("aria-label", "관심종목마다 지금 하이킨아시 봉 색과 바뀐 횟수");
      const h3 = add(add(t3, "thead"), "tr"); [["종목", "거래일"], ["지금 봉", "색 · 며칠째"], ["초록으로", "번"], ["빨강으로", "번"]].forEach(([a, c]) => { const th = add(h3, "th", a); th.scope = "col"; if (c) add(th, "small", c); });
      const tb3 = add(t3, "tbody"); let diff = false;
      list.forEach(s => { const Q = s === sym ? T : hakTable(books[s].rows, span), tr = add(tb3, "tr"), th = add(tr, "th", s); th.scope = "row"; if (s === sym) tr.dataset.on = "1";
        if (!Q.ok) { add(th, "small", (Q.n != null ? Q.n : Q.R.length) + "일"); add(tr, "td", "기록 부족", "").colSpan = 3; diff = true; return; }
        if (Q.total !== T.total) diff = true; add(th, "small", Q.total + "일"); const v = add(tr, "td", colorShort(Q.k), "num " + (Q.k === 1 ? "up" : Q.k === -1 ? "down" : "")); add(v, "small", Q.run + "일째" + (Q.noTail ? " · 꼬리 없음" : ""));
        add(tr, "td", String(Q.up.idx.length), "num"); add(tr, "td", String(Q.down.idx.length), "num"); });
      add(dl, "p", "관심종목 목록 순서 그대로이며 순위가 아닙니다." + (diff ? " 거래일 수가 다른 종목은 기록이 짧아 지나온 시기가 다릅니다." : ""));
    }
    add(box, "small", "하이킨아시(Heikin-Ashi) 봉: HA 종가 = (시가 + 고가 + 저가 + 종가) ÷ 4, HA 시가 = (전날 HA 시가 + 전날 HA 종가) ÷ 2(첫날은 (시가 + 종가) ÷ 2), HA 고가 · 저가 = 고가 · 저가와 HA 시가 · 종가 가운데 가장 큰 · 작은 값. "
      + "초록 = HA 종가 > HA 시가, 빨강 = HA 종가 < HA 시가. 초록으로 바뀐 날 = 전날 빨강이고 그날 초록, 빨강으로 바뀐 날 = 전날 초록이고 그날 빨강(색 없는 날이 끼면 세지 않음). "
      + "HA 시가가 전날 값을 이어 받아 봉 색은 며칠 늦게 바뀌는 편이며, 그날의 봉은 그날까지의 일봉만으로 셉니다. 저장된 첫날에서 시작한 값의 영향을 줄이려고 처음 " + HAK_WARM + "거래일은 세지 않습니다. "
      + "등락은 하이킨아시 값이 아니라 실제 종가로 셉니다. 이동평균 · 캔들 · SAR 칸과 같은 가격 기록에서 나와 서로 겹치므로 따로 센 근거가 아닙니다. "
      + "N거래일 뒤 = 그날 종가에서 N거래일 뒤 종가까지의 등락, 모든 날 = 센 기간의 모든 날에서 같은 N거래일 뒤 등락(견줄 기준). \"오른 비율\" 아래 작은 글씨 = 서로 N거래일 이상 떨어진 날만 남겨 센 비율과 95% 윌슨 구간(" + HAK_NMIN + "번 이상일 때만). 대기 = 아직 N거래일이 안 지난 날. "
      + "저장된 확정 일봉(분할 조정, 배당 미반영) " + R[0].d + " ~ " + R[L].d + " 기준이며 1년 = 최근 252거래일. 지난 기록을 센 것일 뿐 앞으로의 방향이나 확률이 아니며, 매수·매도 추천이 아닙니다.");
  }
  window.paintChartHak = paint;
  if (typeof window.paintChartMon === "function") { const prev = window.paintChartMon; window.paintChartMon = function () { try { prev(); } finally { try { paint(); } catch (e) { /* 이 칸이 실패해도 차트는 그대로 */ } } }; }
})();
