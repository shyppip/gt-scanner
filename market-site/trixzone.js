// trixzone.js — 차트 탭 "TRIX 가 0 을 넘은 날 뒤 움직임" 칸 (2027-01-02 23:10 개발 작업, 후보 1·3 분석 기능의 새 지표).
// TRIX — 트레이딩뷰 기본 지표(길이 18)와 같은 셈:
//   L(i) = ln(종가), E1 = L 의 18일 지수이동평균(EMA), E2 = E1 의 18일 EMA, E3 = E2 의 18일 EMA,
//   TRIX(i) = 10000 × (E3(i) − E3(i − 1)). (로그 종가를 세 번 고르게 한 선의 하루 변화 × 10000 — 대략 "하루 0.01% 단위" 기울기)
//   EMA 는 트레이딩뷰 ta.ema 처럼 첫 값을 앞 18개의 단순 평균으로 두고, 그다음부터 α = 2 ÷ (18 + 1) 로 잇는다.
//   그래서 첫 TRIX 는 3 × 17 + 1 = 52번째 날(인덱스 52)부터 나온다. 트레이딩뷰는 더 긴 기록에서 시작하므로 기록 맨 앞 얼마 동안은 값이 조금 다를 수 있다(EMA 가 앞 값을 기억하기 때문).
//   날짜 i 의 값은 i 일까지의 종가만으로 정해진다(node 누출 테스트, 고정 규칙 7-1).
// "0 위로 올라선 날" = 그날 TRIX > 0 이고 전날 ≤ 0, "0 아래로 내려선 날" = 그날 TRIX < 0 이고 전날 ≥ 0.
//   그날 종가에서 5·10·20거래일 뒤 종가까지 등락과 움직인 폭(절댓값)을 같은 기간 "모든 날"과 견준다(chopzone.js · vtxzone.js 와 같은 틀).
// MACD 칸(macdx.js) · ROC 칸(roczone.js) · 이동평균 칸과 생각이 비슷하고 같은 종가 기록에서 나와 서로 겹친다(고정 규칙 8) — 따로 센 근거로 보지 않는다.
// 서로 N거래일 이상 떨어진 날만 남긴 "겹침 없이" 비율에만 95% 윌슨 구간을 붙이고, 10번 미만이면 "표본 부족"(고정 규칙 7-4·7-5).
// 18 · 0 선은 트레이딩뷰 기본값을 그대로 쓴 것 — 결과를 보고 바꾸지 않는다(고정 규칙 7-9).
// 지난 기록을 센 것일 뿐 — 신호·확률·예측·점수·순위·매수·매도 판단을 만들지 않는다. 커넥터·db 는 부르지 않는다(고른 기간·쪽만 localStorage "chart-trx"). 글자는 textContent 로만 넣는다.
// chopzone.js 다음에 불러온다(#chartChp 바로 뒤에 놓음). trxRows·trxEma·trxLine·trxZone·trxDays·trxFwd·trxApart·trxWilson·trxMed·trxSum·trxTable 은 node 로 테스트할 수 있다(다른 파일이 필요 없음).
const TRX_N = 18, TRX_HS = [5, 10, 20], TRX_SPANS = [["1년", 252], ["전체", 0]], TRX_NMIN = 10, TRX_LIST = 6;   // 표시용 값
// 확정 일봉 중 종가가 있는 날만(오래된 날이 앞)
const trxRows = rows => (Array.isArray(rows) ? rows : []).filter(x => x && !x.live && typeof x.d === "string" && isFinite(x.c) && x.c > 0);
// 트레이딩뷰 ta.ema 와 같은 EMA: null 이 아닌 값이 n 개 모인 날 첫 값 = 그 n 개 단순 평균, 그 뒤 α = 2/(n+1). 값이 없는 날은 null
function trxEma(src, n) {
  const out = src.map(() => null), a = 2 / (n + 1); let prev = null, cnt = 0, sum = 0;
  for (let i = 0; i < src.length; i++) {
    const v = src[i]; if (v == null) continue;
    if (prev == null) { cnt++; sum += v; if (cnt >= n) { let s = 0; for (let j = i - n + 1; j <= i; j++) s += src[j]; prev = s / n; out[i] = prev; } continue; }
    prev = a * v + (1 - a) * prev; out[i] = prev;
  }
  return out;
}
// 날마다 TRIX 값 — 앞 날이 모자라면 null
function trxLine(R, n) {
  const N = n || TRX_N, e3 = trxEma(trxEma(trxEma(R.map(x => Math.log(x.c)), N), N), N);
  return e3.map((v, i) => (i > 0 && v != null && e3[i - 1] != null ? 10000 * (v - e3[i - 1]) : null));
}
// 그날 자리 1(0 위) · −1(0 아래) · 0(정확히 0), 값이 없으면 null
const trxZone = (L, i) => (i < 0 || L[i] == null ? null : L[i] > 0 ? 1 : L[i] < 0 ? -1 : 0);
// side "up" = 0 위로 올라선 날(그날 > 0, 전날 ≤ 0), "down" = 0 아래로 내려선 날(그날 < 0, 전날 ≥ 0). from 보다 앞 날은 세지 않음. 전날 값이 없으면 세지 않음
function trxDays(L, side, from) { const out = [], k = side === "up" ? 1 : -1; for (let i = Math.max(1, from || 0); i < L.length; i++) { const q = trxZone(L, i), p = trxZone(L, i - 1); if (q !== k || p == null || p === k) continue; out.push(i); } return out; }
function trxFwd(R, idx, h) { return idx.filter(i => i + h < R.length).map(i => (R[i + h].c / R[i].c - 1) * 100); }
function trxApart(idx, h) { const out = []; idx.forEach(i => { if (!out.length || i - out[out.length - 1] >= h) out.push(i); }); return out; }
function trxWilson(k, n, z) {
  if (!n) return null; const Z = z || 1.96, p = k / n, d = 1 + Z * Z / n, c = (p + Z * Z / (2 * n)) / d, w = Z * Math.sqrt(p * (1 - p) / n + Z * Z / (4 * n * n)) / d;
  return [Math.max(0, c - w), Math.min(1, c + w)];
}
const trxMed = a => { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
// n · 오른 수 · 오른 비율 · 가운데 · 평균 · 움직인 폭(절댓값) 가운데
function trxSum(a) { const n = a.length, up = a.filter(v => v > 0).length; return { n, up, ratio: n ? up / n : null, med: trxMed(a), mean: n ? a.reduce((s, v) => s + v, 0) / n : null, amed: trxMed(a.map(Math.abs)) }; }
// 한 종목 · 기간 한 벌. span = 최근 거래일 수(0 = 전부)
function trxTable(rows, span) {
  const R = trxRows(rows), w0 = 3 * (TRX_N - 1) + 2, need = w0 + 3; if (R.length < need) return { ok: false, R, n: R.length, need };
  const L = trxLine(R), E = R.length - 1, now = L[E]; if (now == null) return { ok: false, R, n: R.length, need };
  const from = span ? Math.max(w0, R.length - span) : w0;
  const all = []; for (let i = from; i <= E; i++) all.push(i);
  const zone = trxZone(L, E); let run = 0; for (let i = E; i >= 0 && trxZone(L, i) === zone; i--) run++;
  const inUp = all.filter(i => trxZone(L, i) === 1).length, inDn = all.filter(i => trxZone(L, i) === -1).length;
  const side = s => {
    const idx = trxDays(L, s, from), last = idx.length ? idx[idx.length - 1] : null;
    return { idx, last, since: last == null ? null : E - last, after: last == null || last === E ? null : (R[E].c / R[last].c - 1) * 100,
      hs: TRX_HS.map(h => { const ap = trxApart(idx.filter(i => i + h < R.length), h), as = trxSum(trxFwd(R, ap, h));
        return { h, sp: trxSum(trxFwd(R, idx, h)), apart: as, ci: as.n >= TRX_NMIN ? trxWilson(as.up, as.n) : null, wait: idx.filter(i => i + h >= R.length).length }; }) };
  };
  return { ok: true, R, L, from, total: all.length, c: R[E].c, v: now, prev: L[E - 1] == null ? null : L[E - 1], zone, run, inUp, inDn,
    up: side("up"), down: side("down"), base: TRX_HS.map(h => trxSum(trxFwd(R, all, h))) };
}
if (typeof module !== "undefined") module.exports = { TRX_N, TRX_HS, TRX_NMIN, trxRows, trxEma, trxLine, trxZone, trxDays, trxFwd, trxApart, trxWilson, trxMed, trxSum, trxTable };

if (typeof document !== "undefined" && typeof window !== "undefined") (function () {
  const KEY = "chart-trx"; let span = 252, side = "up";
  try { const t = localStorage.getItem(KEY), v = /^\d+\|(up|down)$/.test(t || "") ? t.split("|") : []; if (TRX_SPANS.some(x => String(x[1]) === v[0])) span = +v[0]; if (v[1]) side = v[1]; } catch (e) { /* 기본 1년 · 0 위로 올라선 날 */ }
  const pct = v => (v == null ? "–" : (Math.abs(v) < 0.05 ? "" : v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(1) + "%");
  const apc = v => (v == null ? "–" : v.toFixed(1) + "%");
  const tone = v => (v == null || Math.abs(v) < 0.05 ? "" : v > 0 ? "up" : "down"), ymd = d => d.slice(2).replace(/-/g, "/"), per = r => (r == null ? "–" : Math.round(r * 100) + "%");
  const v2 = v => (v == null ? "–" : (v < 0 ? "\u2212" : v > 0 ? "+" : "") + Math.abs(v).toFixed(2));
  const add = (to, tag, text, c) => { const x = document.createElement(tag); if (c) x.className = c; if (text != null) x.textContent = text; to.appendChild(x); return x; };
  const SIDES = [["0 위로 올라선 날", "up"], ["0 아래로 내려선 날", "down"]];
  const where = z => (z === 1 ? "0 위" : z === -1 ? "0 아래" : "정확히 0");
  function make() {
    const st = document.createElement("style"), B = "#chartTrx";
    st.textContent = B + "{align-items:stretch}" + B + " .trxbig{font-size:15px;color:var(--ink);font-weight:500}" + B + " .trxsegs{display:flex;flex-wrap:wrap;gap:8px}" + B + " .seg{align-self:flex-start;background:var(--bg);flex-wrap:wrap}" + B + " .seg button{min-height:40px;padding:6px 12px}"
      + B + " svg.trxpic{width:100%;height:auto;display:block;margin:6px 0 2px}" + B + " .trxkey{font-size:11px;color:var(--muted)}"
      + B + " table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:12.5px;margin:4px 0}" + B + " th," + B + " td{padding:7px 2px;text-align:right;border-bottom:1px solid var(--line);font-weight:500;vertical-align:top;overflow-wrap:anywhere}"
      + B + " thead th{font-size:11.5px;color:var(--soft)}" + B + " th:first-child{text-align:left;width:22%}" + B + " td small," + B + " th small{display:block;font-family:var(--body);font-size:10.5px;font-weight:400;color:var(--muted);line-height:1.35}" + B + " td.trxm{font-weight:600}"
      + B + " tr[data-on] th{color:var(--ink);font-weight:700}" + B + " details summary{min-height:40px;display:flex;align-items:center;cursor:pointer;color:var(--soft)}" + B + " details summary::before{content:\"▸\";margin-right:6px}" + B + " details[open] summary::before{content:\"▾\"}";
    document.head.appendChild(st);
    const box = document.createElement("section"); box.id = "chartTrx"; box.className = "cdd"; box.setAttribute("aria-label", "TRIX 가 0 을 넘은 날 뒤 움직임");
    box.addEventListener("click", e => {
      const n = e.target.closest("button[data-trxn]"), s = e.target.closest("button[data-trxs]"); if (!n && !s) return;
      if (n) span = +n.dataset.trxn; else side = s.dataset.trxs;
      try { localStorage.setItem(KEY, span + "|" + side); } catch (x) { /* 기억만 못 함 */ }
      paint(); const f = box.querySelector(n ? '[data-trxn="' + span + '"]' : '[data-trxs="' + side + '"]'); if (f) f.focus({ preventScroll: true });
    });
    return box;
  }
  const segOf = (to, label, list, cur, key) => { const g = add(to, "div", null, "seg"); g.setAttribute("role", "group"); g.setAttribute("aria-label", label);
    list.forEach(([t, v]) => { const x = add(g, "button", t); x.type = "button"; x.dataset[key] = String(v); x.setAttribute("aria-pressed", String(v === cur)); }); };
  // 최근 60거래일 TRIX 선 + 0 점선 + 넘은 날 동그라미
  function pic(to, T) {
    const Ls = T.L, R = T.R, E = R.length - 1, a = Math.max(T.from, E - 59), W = 340, H = 120, NS = "http://www.w3.org/2000/svg";
    let m = 0; for (let i = a; i <= E; i++) if (Ls[i] != null && Math.abs(Ls[i]) > m) m = Math.abs(Ls[i]); m = m > 0 ? m * 1.1 : 1;
    const n = E - a + 1, x = i => 4 + (n > 1 ? (i - a) / (n - 1) : 0.5) * (W - 8), y = v => 10 + (m - v) / (2 * m) * (H - 20);
    const svg = document.createElementNS(NS, "svg"); svg.setAttribute("viewBox", "0 0 " + W + " " + H); svg.setAttribute("class", "trxpic"); svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", "최근 " + n + "거래일 TRIX 선"); to.appendChild(svg);
    const l = document.createElementNS(NS, "line"); l.setAttribute("x1", "4"); l.setAttribute("x2", String(W - 4)); l.setAttribute("y1", y(0).toFixed(1)); l.setAttribute("y2", y(0).toFixed(1));
    l.setAttribute("stroke", "var(--muted, #888)"); l.setAttribute("stroke-width", "1"); l.setAttribute("stroke-dasharray", "3 3"); svg.appendChild(l);
    const pl = document.createElementNS(NS, "polyline"); let pts = ""; for (let i = a; i <= E; i++) { if (Ls[i] == null) continue; pts += x(i).toFixed(1) + "," + y(Ls[i]).toFixed(1) + " "; }
    pl.setAttribute("points", pts.trim()); pl.setAttribute("fill", "none"); pl.setAttribute("stroke", "var(--ink, #333)"); pl.setAttribute("stroke-width", "1.6"); svg.appendChild(pl);
    [["up", "var(--accent, #3b6fd8)"], ["down", "var(--warn, #c98a00)"]].forEach(([s, col]) => T[s].idx.filter(i => i >= a).forEach(i => { const c = document.createElementNS(NS, "circle");
      c.setAttribute("cx", x(i).toFixed(1)); c.setAttribute("cy", y(Ls[i]).toFixed(1)); c.setAttribute("r", "3.2"); c.setAttribute("fill", "none"); c.setAttribute("stroke", col); c.setAttribute("stroke-width", "1.8"); svg.appendChild(c); }));
    add(to, "p", "선 = TRIX, 점선 = 0. 파랑 동그라미 = 0 위로 올라선 날, 노랑 동그라미 = 0 아래로 내려선 날. "
      + ymd(R[a].d) + " ~ " + ymd(R[E].d) + " (세로 " + v2(-m) + " ~ " + v2(m) + ").", "trxkey");
  }
  function paint() {
    if (typeof books === "undefined" || typeof state === "undefined") return;
    const after = ["chartChp", "chartVtx", "chartDch", "chartSpt", "chartHak", "chartIch", "chartRoc", "chartObv", "chartCmf", "chartKlt", "chartAro", "chartCcz", "chartSkz", "chartPsr", "chartMfz", "chartRsz", "chartWky", "chartDrg", "chartVrl", "chartRsl", "chartBst", "chartDd"].map(i => document.getElementById(i)).find(x => x && x.parentNode); if (!after) return;
    const box = document.getElementById("chartTrx") || make(); if (after.nextElementSibling !== box) after.after(box);
    const sym = state.sym, b = sym ? books[sym] : null; if (!b || !b.rows) { box.hidden = true; box.textContent = ""; return; }
    const T = trxTable(b.rows, span); box.hidden = false; box.textContent = ""; add(box, "b", "TRIX 가 0 을 넘은 날 뒤 · " + sym);
    if (!T.ok) { add(box, "p", "기록이 모자랍니다", "trxbig"); add(box, "p", "종가가 있는 저장 일봉이 " + T.n + "일뿐이라 TRIX 를 아직 셀 수 없습니다(" + T.need + "일 이상일 때 셉니다 — 18일 평균을 세 번 거듭하기 때문).", "cddw"); return; }
    const R = T.R, E = R.length - 1;
    const big = add(box, "p", "TRIX(18) " + v2(T.v) + " — ", "trxbig"); add(big, "span", where(T.zone)); add(big, "span", " " + T.run + "거래일째");
    add(box, "p", ymd(R[E].d) + " — TRIX " + v2(T.v) + (T.prev != null ? "(전날 " + v2(T.prev) + ")" : "") + ". "
      + "로그 종가를 18일 지수이동평균으로 세 번 고르게 한 선이 하루에 얼마나 변했는지(× 10000)입니다. 0 위면 그 고른 선이 오르는 중, 0 아래면 내리는 중이라는 뜻이며, 세 번 고르게 해서 느리게 움직입니다. 지난 일봉으로 센 것일 뿐 앞으로의 움직임이 아닙니다.");
    pic(box, T);
    const nU = T.up.idx.length, nD = T.down.idx.length;
    add(box, "p", (span && T.total === span ? "최근 1년" : span ? "저장된 기록 전체(1년보다 짧음)" : "저장된 전체") + "(" + ymd(R[T.from].d) + " ~ " + ymd(R[E].d) + ", " + T.total + "거래일) 동안 0 위 " + T.inUp + "일 · 0 아래 " + T.inDn + "일, "
      + "0 위로 올라선 날 " + nU + "번 · 0 아래로 내려선 날 " + nD + "번.");
    const w = add(box, "div", null, "trxsegs"); segOf(w, "센 기간", TRX_SPANS, span, "trxn"); segOf(w, "넘은 쪽", SIDES, side, "trxs");
    const Z = T[side], lab = side === "up" ? "0 위로 올라선 날" : "0 아래로 내려선 날";
    if (!Z.idx.length) add(box, "p", "이 기간에는 " + lab + "이 없었습니다. 견줄 기록이 없어 아래에는 모든 날의 움직임만 적습니다.", "cddw");
    else add(box, "p", "가장 최근 " + lab + ": " + ymd(R[Z.last].d) + (Z.since ? " — 그 뒤 " + Z.since + "거래일 동안 " + pct(Z.after) + "(" + ymd(R[E].d) + " 종가까지)." : " — 마지막 거래일입니다."), "cddn");
    const t = add(box, "table"); t.setAttribute("aria-label", lab + "과 모든 날의 며칠 뒤 등락 · 움직인 폭");
    const hr = add(add(t, "thead"), "tr"); [["뒤", ""], [side === "up" ? "0 위 선 날" : "0 아래 선 날", "가운데 · 폭"], ["오른 비율", "겹침 없이"], ["모든 날", "가운데 · 폭"]].forEach(([a, c]) => { const th = add(hr, "th", a); th.scope = "col"; if (c) add(th, "small", c); });
    const tb = add(t, "tbody");
    Z.hs.forEach((x, j) => {
      const tr = add(tb, "tr"), th = add(tr, "th", x.h + "거래일"); th.scope = "row"; add(th, "small", x.sp.n + "번" + (x.wait ? " · 대기 " + x.wait : ""));
      const a = add(tr, "td", pct(x.sp.med), "num trxm " + tone(x.sp.med)); add(a, "small", x.sp.n ? "폭 " + apc(x.sp.amed) : "기록 없음");
      const r = add(tr, "td", per(x.sp.ratio), "num"); add(r, "small", !x.sp.n ? "" : x.apart.n < TRX_NMIN ? "표본 부족(" + x.apart.n + "번)" : per(x.apart.ratio) + " (" + per(x.ci[0]) + "~" + per(x.ci[1]) + ")");
      const base = T.base[j], c = add(tr, "td", pct(base.med), "num " + tone(base.med)); add(c, "small", "폭 " + apc(base.amed) + " · 오른 " + per(base.ratio));
    });
    const few = Z.hs.filter(x => x.sp.n && x.apart.n < TRX_NMIN);
    if (few.length) add(box, "p", few.map(x => x.h + "거래일").join("·") + "은 서로 겹치지 않는 날이 " + TRX_NMIN + "번이 안 돼 구간을 계산하지 않았습니다(표본 부족). 이 표만으로 높다·낮다를 말하기 어렵습니다.", "cddw");
    const ok = Z.hs.filter(x => x.ci && x.ci[0] <= 0.5 && x.ci[1] >= 0.5);
    if (ok.length) add(box, "p", ok.map(x => x.h + "거래일").join("·") + "은 겹침 없이 센 오른 비율의 95% 구간에 50% 가 들어 있어 반반과 구별되지 않습니다.", "cddw");
    if (Z.idx.length) {
      const dt = add(box, "details"); add(dt, "summary", "최근 " + lab + " (" + Math.min(TRX_LIST, Z.idx.length) + "번)");
      const t2 = add(dt, "table"); t2.setAttribute("aria-label", "최근 " + lab);
      const h2 = add(add(t2, "thead"), "tr"); [["날", ""], ["TRIX", "그날"], ["5일 뒤", ""], ["20일 뒤", ""]].forEach(([a, c]) => { const th = add(h2, "th", a); th.scope = "col"; if (c) add(th, "small", c); });
      const tb2 = add(t2, "tbody");
      Z.idx.slice(-TRX_LIST).reverse().forEach(i => { const tr = add(tb2, "tr"), th = add(tr, "th", ymd(R[i].d), "num"); th.scope = "row";
        const cc = add(tr, "td", v2(T.L[i]), "num"); add(cc, "small", "종가 " + (R[i].c >= 100 ? R[i].c.toFixed(2) : R[i].c.toFixed(3)));
        [5, 20].forEach(h => { const f = i + h < R.length ? (R[i + h].c / R[i].c - 1) * 100 : null; add(tr, "td", f == null ? "아직" : pct(f), "num " + tone(f)); }); });
    }
    const list = typeof stripOrder === "function" ? stripOrder().filter(s => books[s] && books[s].rows) : [];
    if (list.length > 1) {
      const dl = add(box, "details"); add(dl, "summary", "관심종목을 같은 기간으로 세면 (" + list.length + "종목)");
      const t3 = add(dl, "table"); t3.setAttribute("aria-label", "관심종목마다 지금 TRIX 와 0 을 넘은 횟수");
      const h3 = add(add(t3, "thead"), "tr"); [["종목", "거래일"], ["지금", "값"], ["자리", "며칠째"], ["넘은 날", "0↑ · 0↓"]].forEach(([a, c]) => { const th = add(h3, "th", a); th.scope = "col"; if (c) add(th, "small", c); });
      const tb3 = add(t3, "tbody"); let diff = false;
      list.forEach(s => { const Q = s === sym ? T : trxTable(books[s].rows, span), tr = add(tb3, "tr"), th = add(tr, "th", s); th.scope = "row"; if (s === sym) tr.dataset.on = "1";
        if (!Q.ok) { add(th, "small", (Q.n != null ? Q.n : Q.R.length) + "일"); add(tr, "td", "기록 부족", "").colSpan = 3; diff = true; return; }
        if (Q.total !== T.total) diff = true; add(th, "small", Q.total + "일");
        add(tr, "td", v2(Q.v), "num");
        const z = add(tr, "td", where(Q.zone), "num"); add(z, "small", Q.run + "일째");
        const k = add(tr, "td", Q.up.idx.length + " · " + Q.down.idx.length, "num"); const lastI = Math.max(Q.up.last == null ? -1 : Q.up.last, Q.down.last == null ? -1 : Q.down.last);
        if (lastI >= 0) add(k, "small", "최근 " + (lastI === Q.up.last ? "0↑" : "0↓") + " " + ymd(Q.R[lastI].d)); });
      add(dl, "p", "관심종목 목록 순서 그대로이며 순위가 아닙니다." + (diff ? " 거래일 수가 다른 종목은 기록이 짧아 지나온 시기가 다릅니다." : ""));
    }
    add(box, "small", "TRIX(트레이딩뷰 기본값 길이 " + TRX_N + "): 종가의 자연로그를 " + TRX_N + "일 지수이동평균으로 세 번 거듭 고르게 한 선(첫 값 = 앞 " + TRX_N + "개 단순 평균, 그 뒤 α = 2 ÷ " + (TRX_N + 1) + ")의 하루 변화 × 10000. "
      + "0 위로 올라선 날 = 그날 TRIX 가 0 보다 크고 전날은 0 이하이던 날, 0 아래로 내려선 날 = 그날 0 보다 작고 전날은 0 이상이던 날. 값은 그날까지의 종가만으로 셉니다(트레이딩뷰는 더 긴 기록에서 평균을 시작하므로 기록 맨 앞 얼마 동안은 값이 조금 다를 수 있음). "
      + "MACD 칸 · ROC 칸 · 이동평균 칸과 생각이 비슷하고 같은 종가 기록에서 나와 서로 겹치므로 따로 센 근거가 아닙니다. 세 번 고르게 한 선이라 늦게 움직여, 0 을 넘은 날은 이미 가격이 꽤 움직인 뒤인 때가 많습니다. "
      + "N거래일 뒤 = 그날 종가에서 N거래일 뒤 종가까지의 등락, 모든 날 = 센 기간의 모든 날에서 같은 N거래일 뒤 등락(견줄 기준). \"오른 비율\" 아래 작은 글씨 = 서로 N거래일 이상 떨어진 날만 남겨 센 비율과 95% 윌슨 구간(" + TRX_NMIN + "번 이상일 때만). 대기 = 아직 N거래일이 안 지난 날. "
      + "저장된 확정 일봉(분할 조정, 배당 미반영) " + R[0].d + " ~ " + R[E].d + " 기준이며 1년 = 최근 252거래일. 지난 기록을 센 것일 뿐 앞으로의 방향이나 확률이 아니며, 매수·매도 추천이 아닙니다.");
  }
  window.paintChartTrx = paint;
  if (typeof window.paintChartMon === "function") { const prev = window.paintChartMon; window.paintChartMon = function () { try { prev(); } finally { try { paint(); } catch (e) { /* 이 칸이 실패해도 차트는 그대로 */ } } }; }
})();
