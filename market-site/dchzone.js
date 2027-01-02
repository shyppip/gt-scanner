// dchzone.js — 차트 탭 "돈치안 채널을 뚫은 날 뒤 움직임" 칸 (2027-01-02 19:10 개발 작업, 후보 1·3 분석 기능의 새 지표).
// 돈치안 채널(Donchian Channel) — 트레이딩뷰 기본값(길이 20)과 같은 셈:
//   위 선 U(i) = i 일을 넣은 최근 20거래일 고가 가운데 가장 높은 값, 아래 선 D(i) = 같은 20거래일 저가 가운데 가장 낮은 값, 가운데 선 = (U + D) ÷ 2.
//   날짜 i 의 선은 i 일까지의 일봉만으로 정해진다(뒤의 날을 쓰지 않음 — node 누출 테스트, 고정 규칙 7-1).
// "위로 뚫은 날" = 그날 종가 > 전날 위 선(= 그날을 뺀 직전 20거래일 가장 높은 고가)이고, 전날은 그렇지 않았던 날(이어진 날은 첫날만 셈).
// "아래로 뚫은 날" = 그날 종가 < 전날 아래 선(직전 20거래일 가장 낮은 저가)이고, 전날은 그렇지 않았던 날.
//   그날 종가에서 5·10·20거래일 뒤 종가까지 몇 % 움직였는지를 같은 기간 "모든 날"의 같은 거래일 수 뒤 움직임과 나란히 견준다(sptzone.js · hazone.js 와 같은 틀).
// 지금 종가가 채널 안 어디쯤인지(아래 선 0% ~ 위 선 100%) · 채널 폭 % · 위 · 아래 선까지 거리도 사실로만 적는다.
// 신고가 · 신저가 칸(hilo.js, 종가 기준 63 · 252일) · 켈트너(keltzone.js) · 볼린저(bandzone.js) 칸과 같은 가격 기록에서 나와 서로 겹친다(고정 규칙 8) — 따로 센 근거로 보지 않는다.
// 서로 N거래일 이상 떨어진 날만 남긴 "겹침 없이" 비율에만 95% 윌슨 구간을 붙이고, 10번 미만이면 "표본 부족"(고정 규칙 7-4·7-5).
// 20 은 트레이딩뷰 기본값을 그대로 쓴 것 — 결과를 보고 바꾸지 않는다(고정 규칙 7-9).
// 지난 기록을 센 것일 뿐 — 신호·확률·예측·점수·순위·매수·매도 판단 · 손절선을 만들지 않는다. 커넥터·db 는 부르지 않는다(고른 기간·쪽만 localStorage "chart-dch"). 글자는 textContent 로만 넣는다.
// sptzone.js 다음에 불러온다(#chartSpt 바로 뒤에 놓음). dchRows·dchLine·dchDays·dchFwd·dchApart·dchWilson·dchMed·dchSum·dchTable 은 node 로 테스트할 수 있다(다른 파일이 필요 없음).
const DCH_N = 20, DCH_HS = [5, 10, 20], DCH_SPANS = [["1년", 252], ["전체", 0]], DCH_NMIN = 10, DCH_LIST = 6;   // 표시용 값
// 확정 일봉 중 고가 · 저가 · 종가가 모두 있는 날만(오래된 날이 앞)
const dchRows = rows => (Array.isArray(rows) ? rows : []).filter(x => x && !x.live && typeof x.d === "string" && [x.h, x.l, x.c].every(v => isFinite(v) && v > 0) && x.h >= x.l);
// 날마다 {u 위 선, d 아래 선, m 가운데 선} — 20거래일이 안 찬 앞날은 null
function dchLine(R, n) {
  const N = n || DCH_N, out = R.map(() => null);
  for (let i = N - 1; i < R.length; i++) { let u = -Infinity, d = Infinity; for (let j = i - N + 1; j <= i; j++) { if (R[j].h > u) u = R[j].h; if (R[j].l < d) d = R[j].l; } out[i] = { u, d, m: (u + d) / 2 }; }
  return out;
}
// 그날 종가가 전날 선 밖이면 1(위) · −1(아래) · 0(안), 전날 선이 없으면 null
const dchOut = (R, L, i) => (i < 1 || !L[i - 1] ? null : R[i].c > L[i - 1].u ? 1 : R[i].c < L[i - 1].d ? -1 : 0);
// side "up" = 위로 뚫은 첫날, "down" = 아래로 뚫은 첫날. from 보다 앞 날은 세지 않음
function dchDays(R, L, side, from) { const out = [], k = side === "up" ? 1 : -1; for (let i = Math.max(1, from || 0); i < R.length; i++) { const q = dchOut(R, L, i); if (q !== k) continue; if (dchOut(R, L, i - 1) === k) continue; out.push(i); } return out; }
function dchFwd(R, idx, h) { return idx.filter(i => i + h < R.length).map(i => (R[i + h].c / R[i].c - 1) * 100); }
function dchApart(idx, h) { const out = []; idx.forEach(i => { if (!out.length || i - out[out.length - 1] >= h) out.push(i); }); return out; }
function dchWilson(k, n, z) {
  if (!n) return null; const Z = z || 1.96, p = k / n, d = 1 + Z * Z / n, c = (p + Z * Z / (2 * n)) / d, w = Z * Math.sqrt(p * (1 - p) / n + Z * Z / (4 * n * n)) / d;
  return [Math.max(0, c - w), Math.min(1, c + w)];
}
const dchMed = a => { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
function dchSum(a) { const n = a.length, up = a.filter(v => v > 0).length; return { n, up, ratio: n ? up / n : null, med: dchMed(a), mean: n ? a.reduce((s, v) => s + v, 0) / n : null }; }
// 한 종목 · 기간 한 벌. span = 최근 거래일 수(0 = 전부)
function dchTable(rows, span) {
  const R = dchRows(rows), need = DCH_N + 2; if (R.length < need) return { ok: false, R, n: R.length, need };
  const L = dchLine(R), E = R.length - 1, now = L[E], w0 = DCH_N, from = span ? Math.max(w0, R.length - span) : w0;
  const all = []; for (let i = from; i <= E; i++) all.push(i);
  const pos = now.u > now.d ? (R[E].c - now.d) / (now.u - now.d) * 100 : null, width = (now.u - now.d) / now.m * 100;
  const out = dchOut(R, L, E); let run = 0; if (out) for (let i = E; i >= 1 && dchOut(R, L, i) === out; i--) run++;
  const inUp = all.filter(i => dchOut(R, L, i) === 1).length, inDown = all.filter(i => dchOut(R, L, i) === -1).length;
  const side = s => {
    const idx = dchDays(R, L, s, from), last = idx.length ? idx[idx.length - 1] : null;
    return { idx, last, since: last == null ? null : E - last, after: last == null || last === E ? null : (R[E].c / R[last].c - 1) * 100,
      hs: DCH_HS.map(h => { const ap = dchApart(idx.filter(i => i + h < R.length), h), as = dchSum(dchFwd(R, ap, h));
        return { h, sp: dchSum(dchFwd(R, idx, h)), apart: as, ci: as.n >= DCH_NMIN ? dchWilson(as.up, as.n) : null, wait: idx.filter(i => i + h >= R.length).length }; }) };
  };
  return { ok: true, R, L, from, total: all.length, c: R[E].c, u: now.u, d: now.d, m: now.m, pos, width, toU: (now.u / R[E].c - 1) * 100, toD: (now.d / R[E].c - 1) * 100,
    out, run, inUp, inDown, prevU: L[E - 1] ? L[E - 1].u : null, prevD: L[E - 1] ? L[E - 1].d : null,
    up: side("up"), down: side("down"), base: DCH_HS.map(h => dchSum(dchFwd(R, all, h))) };
}
if (typeof module !== "undefined") module.exports = { DCH_N, DCH_HS, DCH_NMIN, dchRows, dchLine, dchOut, dchDays, dchFwd, dchApart, dchWilson, dchMed, dchSum, dchTable };

if (typeof document !== "undefined" && typeof window !== "undefined") (function () {
  const KEY = "chart-dch"; let span = 252, side = "up";
  try { const t = localStorage.getItem(KEY), v = /^\d+\|(up|down)$/.test(t || "") ? t.split("|") : []; if (DCH_SPANS.some(x => String(x[1]) === v[0])) span = +v[0]; if (v[1]) side = v[1]; } catch (e) { /* 기본 1년 · 위로 뚫은 날 */ }
  const pct = v => (v == null ? "–" : (Math.abs(v) < 0.05 ? "" : v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(1) + "%");
  const tone = v => (v == null || Math.abs(v) < 0.05 ? "" : v > 0 ? "up" : "down"), ymd = d => d.slice(2).replace(/-/g, "/"), per = r => (r == null ? "–" : Math.round(r * 100) + "%");
  const money = v => (v == null ? "–" : v >= 100 ? v.toFixed(2) : v >= 1 ? v.toFixed(3) : v.toPrecision(3));
  const add = (to, tag, text, c) => { const x = document.createElement(tag); if (c) x.className = c; if (text != null) x.textContent = text; to.appendChild(x); return x; };
  const SIDES = [["위로 뚫은 날", "up"], ["아래로 뚫은 날", "down"]];
  const where = T => (T.out === 1 ? "채널 위로 나가 있음" : T.out === -1 ? "채널 아래로 나가 있음" : "채널 안");
  function make() {
    const st = document.createElement("style"), B = "#chartDch";
    st.textContent = B + "{align-items:stretch}" + B + " .dchbig{font-size:15px;color:var(--ink);font-weight:500}" + B + " .dchsegs{display:flex;flex-wrap:wrap;gap:8px}" + B + " .seg{align-self:flex-start;background:var(--bg);flex-wrap:wrap}" + B + " .seg button{min-height:40px;padding:6px 12px}"
      + B + " svg.dchpic{width:100%;height:auto;display:block;margin:6px 0 2px}" + B + " .dchkey{font-size:11px;color:var(--muted)}"
      + B + " .dchbar{position:relative;height:10px;border-radius:5px;background:var(--line);margin:6px 0 2px}" + B + " .dchbar i{position:absolute;top:-3px;width:4px;height:16px;border-radius:2px;background:var(--ink);transform:translateX(-2px)}"
      + B + " .dchends{display:flex;justify-content:space-between;font-size:11px;color:var(--muted)}"
      + B + " table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:12.5px;margin:4px 0}" + B + " th," + B + " td{padding:7px 2px;text-align:right;border-bottom:1px solid var(--line);font-weight:500;vertical-align:top;overflow-wrap:anywhere}"
      + B + " thead th{font-size:11.5px;color:var(--soft)}" + B + " th:first-child{text-align:left;width:22%}" + B + " td small," + B + " th small{display:block;font-family:var(--body);font-size:10.5px;font-weight:400;color:var(--muted);line-height:1.35}" + B + " td.dchm{font-weight:600}"
      + B + " tr[data-on] th{color:var(--ink);font-weight:700}" + B + " details summary{min-height:40px;display:flex;align-items:center;cursor:pointer;color:var(--soft)}" + B + " details summary::before{content:\"▸\";margin-right:6px}" + B + " details[open] summary::before{content:\"▾\"}";
    document.head.appendChild(st);
    const box = document.createElement("section"); box.id = "chartDch"; box.className = "cdd"; box.setAttribute("aria-label", "돈치안 채널을 뚫은 날 뒤 움직임");
    box.addEventListener("click", e => {
      const n = e.target.closest("button[data-dchn]"), s = e.target.closest("button[data-dchs]"); if (!n && !s) return;
      if (n) span = +n.dataset.dchn; else side = s.dataset.dchs;
      try { localStorage.setItem(KEY, span + "|" + side); } catch (x) { /* 기억만 못 함 */ }
      paint(); const f = box.querySelector(n ? '[data-dchn="' + span + '"]' : '[data-dchs="' + side + '"]'); if (f) f.focus({ preventScroll: true });
    });
    return box;
  }
  const segOf = (to, label, list, cur, key) => { const g = add(to, "div", null, "seg"); g.setAttribute("role", "group"); g.setAttribute("aria-label", label);
    list.forEach(([t, v]) => { const x = add(g, "button", t); x.type = "button"; x.dataset[key] = String(v); x.setAttribute("aria-pressed", String(v === cur)); }); };
  // 최근 60거래일 종가 선 + 위 · 아래 선 + 뚫은 날 동그라미
  function pic(to, T) {
    const Ls = T.L, R = T.R, E = R.length - 1, a = Math.max(DCH_N - 1, E - 59), W = 340, H = 130, NS = "http://www.w3.org/2000/svg";
    let lo = Infinity, hi = -Infinity; for (let i = a; i <= E; i++) { [R[i].c, Ls[i].u, Ls[i].d].forEach(v => { if (v < lo) lo = v; if (v > hi) hi = v; }); }
    if (!(hi > lo)) { hi = lo * 1.01 + 1e-9; }
    const n = E - a + 1, x = i => 4 + (n > 1 ? (i - a) / (n - 1) : 0.5) * (W - 8), y = v => 12 + (hi - v) / (hi - lo) * (H - 24);
    const svg = document.createElementNS(NS, "svg"); svg.setAttribute("viewBox", "0 0 " + W + " " + H); svg.setAttribute("class", "dchpic"); svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", "최근 " + n + "거래일 종가와 돈치안 채널 위 · 아래 선"); to.appendChild(svg);
    const line = (get, col, wd, dash) => { const pl = document.createElementNS(NS, "polyline"); let pts = ""; for (let i = a; i <= E; i++) pts += x(i).toFixed(1) + "," + y(get(i)).toFixed(1) + " ";
      pl.setAttribute("points", pts.trim()); pl.setAttribute("fill", "none"); pl.setAttribute("stroke", col); pl.setAttribute("stroke-width", wd); if (dash) pl.setAttribute("stroke-dasharray", dash); svg.appendChild(pl); };
    line(i => Ls[i].u, "var(--up, #2e9e6a)", "1.6"); line(i => Ls[i].d, "var(--down, #d9534f)", "1.6"); line(i => Ls[i].m, "var(--muted, #888)", "1", "3 3"); line(i => R[i].c, "var(--ink, #222)", "1.4");
    [["up", "var(--up, #2e9e6a)"], ["down", "var(--down, #d9534f)"]].forEach(([s, col]) => T[s].idx.filter(i => i >= a).forEach(i => { const c = document.createElementNS(NS, "circle");
      c.setAttribute("cx", x(i).toFixed(1)); c.setAttribute("cy", y(R[i].c).toFixed(1)); c.setAttribute("r", "3.2"); c.setAttribute("fill", "none"); c.setAttribute("stroke", col); c.setAttribute("stroke-width", "1.8"); svg.appendChild(c); }));
    add(to, "p", "검은 선 = 종가, 초록 선 = 위 선(20거래일 가장 높은 고가), 빨강 선 = 아래 선(20거래일 가장 낮은 저가), 점선 = 가운데 선. 초록 동그라미 = 위로 뚫은 날, 빨강 동그라미 = 아래로 뚫은 날. "
      + ymd(R[a].d) + " ~ " + ymd(R[E].d) + " (세로 " + money(lo) + " ~ " + money(hi) + ").", "dchkey");
  }
  function paint() {
    if (typeof books === "undefined" || typeof state === "undefined") return;
    const after = ["chartSpt", "chartHak", "chartIch", "chartRoc", "chartObv", "chartCmf", "chartKlt", "chartAro", "chartCcz", "chartSkz", "chartPsr", "chartMfz", "chartRsz", "chartWky", "chartDrg", "chartVrl", "chartRsl", "chartBst", "chartDd"].map(i => document.getElementById(i)).find(x => x && x.parentNode); if (!after) return;
    const box = document.getElementById("chartDch") || make(); if (after.nextElementSibling !== box) after.after(box);
    const sym = state.sym, b = sym ? books[sym] : null; if (!b || !b.rows) { box.hidden = true; box.textContent = ""; return; }
    const T = dchTable(b.rows, span); box.hidden = false; box.textContent = ""; add(box, "b", "돈치안 채널을 뚫은 날 뒤 · " + sym);
    if (!T.ok) { add(box, "p", "기록이 모자랍니다", "dchbig"); add(box, "p", "고가 · 저가 · 종가가 모두 있는 저장 일봉이 " + T.n + "일뿐이라 돈치안 채널을 뚫은 날을 아직 셀 수 없습니다(" + T.need + "일 이상일 때 셉니다).", "cddw"); return; }
    const R = T.R, E = R.length - 1;
    const big = add(box, "p", "돈치안 채널(20일) 안 " , "dchbig"); add(big, "span", T.pos == null ? "–" : Math.round(T.pos) + "%", "num"); add(big, "span", " 자리 · " + where(T) + (T.out ? " " + T.run + "거래일째" : ""));
    const bar = add(box, "div", null, "dchbar"); bar.setAttribute("aria-hidden", "true"); const mk = add(bar, "i"); mk.style.left = Math.max(0, Math.min(100, T.pos == null ? 50 : T.pos)) + "%";
    const ends = add(box, "div", null, "dchends"); add(ends, "span", "아래 선 " + money(T.d)); add(ends, "span", "가운데 " + money(T.m)); add(ends, "span", "위 선 " + money(T.u));
    add(box, "p", ymd(R[E].d) + " 종가 " + money(T.c) + " — 위 선까지 " + pct(T.toU) + " · 아래 선까지 " + pct(T.toD) + " · 채널 폭 " + T.width.toFixed(1) + "%(가운데 선 기준). "
      + "0% = 아래 선(최근 20거래일 가장 낮은 저가), 100% = 위 선(가장 높은 고가). 다음에 위로 뚫으려면 종가가 " + money(T.u) + "(오늘까지 20거래일 가장 높은 고가)를 넘어야 합니다. 선 값은 지난 일봉으로 센 것일 뿐 지지 · 저항 · 손절 가격이 아닙니다.");
    pic(box, T);
    const nU = T.up.idx.length, nD = T.down.idx.length;
    add(box, "p", (span && T.total === span ? "최근 1년" : span ? "저장된 기록 전체(1년보다 짧음)" : "저장된 전체") + "(" + ymd(R[T.from].d) + " ~ " + ymd(R[E].d) + ", " + T.total + "거래일) 동안 종가가 전날 위 선 위 " + T.inUp + "일 · 전날 아래 선 아래 " + T.inDown + "일, "
      + "위로 뚫은 첫날 " + nU + "번 · 아래로 뚫은 첫날 " + nD + "번.");
    const w = add(box, "div", null, "dchsegs"); segOf(w, "센 기간", DCH_SPANS, span, "dchn"); segOf(w, "뚫은 쪽", SIDES, side, "dchs");
    const Z = T[side], lab = side === "up" ? "돈치안 채널을 위로 뚫은 날" : "돈치안 채널을 아래로 뚫은 날";
    if (!Z.idx.length) add(box, "p", "이 기간에는 " + lab + "이 없었습니다. 견줄 기록이 없어 아래에는 모든 날의 움직임만 적습니다.", "cddw");
    else add(box, "p", "가장 최근 " + lab + ": " + ymd(R[Z.last].d) + (Z.since ? " — 그 뒤 " + Z.since + "거래일 동안 " + pct(Z.after) + "(" + ymd(R[E].d) + " 종가까지)." : " — 마지막 거래일입니다."), "cddn");
    const t = add(box, "table"); t.setAttribute("aria-label", lab + "과 모든 날의 며칠 뒤 등락");
    const hr = add(add(t, "thead"), "tr"); [["뒤", ""], [side === "up" ? "위로 뚫은 날" : "아래로 뚫은 날", "가운데 값"], ["오른 비율", "겹침 없이"], ["모든 날", "가운데 · 오른"]].forEach(([a, c]) => { const th = add(hr, "th", a); th.scope = "col"; if (c) add(th, "small", c); });
    const tb = add(t, "tbody");
    Z.hs.forEach((x, j) => {
      const tr = add(tb, "tr"), th = add(tr, "th", x.h + "거래일"); th.scope = "row"; add(th, "small", x.sp.n + "번" + (x.wait ? " · 대기 " + x.wait : ""));
      const a = add(tr, "td", pct(x.sp.med), "num dchm " + tone(x.sp.med)); add(a, "small", x.sp.n ? "평균 " + pct(x.sp.mean) : "기록 없음");
      const r = add(tr, "td", per(x.sp.ratio), "num"); add(r, "small", !x.sp.n ? "" : x.apart.n < DCH_NMIN ? "표본 부족(" + x.apart.n + "번)" : per(x.apart.ratio) + " (" + per(x.ci[0]) + "~" + per(x.ci[1]) + ")");
      const base = T.base[j], c = add(tr, "td", pct(base.med), "num " + tone(base.med)); add(c, "small", "오른 " + per(base.ratio) + " · " + base.n + "번");
    });
    const few = Z.hs.filter(x => x.sp.n && x.apart.n < DCH_NMIN);
    if (few.length) add(box, "p", few.map(x => x.h + "거래일").join("·") + "은 서로 겹치지 않는 날이 " + DCH_NMIN + "번이 안 돼 구간을 계산하지 않았습니다(표본 부족). 이 표만으로 높다·낮다를 말하기 어렵습니다.", "cddw");
    const ok = Z.hs.filter(x => x.ci && x.ci[0] <= 0.5 && x.ci[1] >= 0.5);
    if (ok.length) add(box, "p", ok.map(x => x.h + "거래일").join("·") + "은 겹침 없이 센 오른 비율의 95% 구간에 50% 가 들어 있어 반반과 구별되지 않습니다.", "cddw");
    if (Z.idx.length) {
      const dt = add(box, "details"); add(dt, "summary", "최근 " + lab + " (" + Math.min(DCH_LIST, Z.idx.length) + "번)");
      const t2 = add(dt, "table"); t2.setAttribute("aria-label", "최근 " + lab);
      const h2 = add(add(t2, "thead"), "tr"); [["날", ""], ["그날 종가", side === "up" ? "전날 위 선" : "전날 아래 선"], ["5일 뒤", ""], ["20일 뒤", ""]].forEach(([a, c]) => { const th = add(h2, "th", a); th.scope = "col"; if (c) add(th, "small", c); });
      const tb2 = add(t2, "tbody");
      Z.idx.slice(-DCH_LIST).reverse().forEach(i => { const tr = add(tb2, "tr"), th = add(tr, "th", ymd(R[i].d), "num"); th.scope = "row";
        const cc = add(tr, "td", money(R[i].c), "num"); add(cc, "small", money(side === "up" ? T.L[i - 1].u : T.L[i - 1].d));
        [5, 20].forEach(h => { const f = i + h < R.length ? (R[i + h].c / R[i].c - 1) * 100 : null; add(tr, "td", f == null ? "아직" : pct(f), "num " + tone(f)); }); });
    }
    const list = typeof stripOrder === "function" ? stripOrder().filter(s => books[s] && books[s].rows) : [];
    if (list.length > 1) {
      const dl = add(box, "details"); add(dl, "summary", "관심종목을 같은 기간으로 세면 (" + list.length + "종목)");
      const t3 = add(dl, "table"); t3.setAttribute("aria-label", "관심종목마다 지금 돈치안 채널 안 자리와 뚫은 횟수");
      const h3 = add(add(t3, "thead"), "tr"); [["종목", "거래일"], ["채널 안", "0 ~ 100%"], ["채널 폭", "가운데 기준"], ["뚫음", "위 · 아래"]].forEach(([a, c]) => { const th = add(h3, "th", a); th.scope = "col"; if (c) add(th, "small", c); });
      const tb3 = add(t3, "tbody"); let diff = false;
      list.forEach(s => { const Q = s === sym ? T : dchTable(books[s].rows, span), tr = add(tb3, "tr"), th = add(tr, "th", s); th.scope = "row"; if (s === sym) tr.dataset.on = "1";
        if (!Q.ok) { add(th, "small", (Q.n != null ? Q.n : Q.R.length) + "일"); add(tr, "td", "기록 부족", "").colSpan = 3; diff = true; return; }
        if (Q.total !== T.total) diff = true; add(th, "small", Q.total + "일");
        const v = add(tr, "td", Q.pos == null ? "–" : Math.round(Q.pos) + "%", "num " + (Q.out === 1 ? "up" : Q.out === -1 ? "down" : "")); add(v, "small", Q.out === 1 ? "위로 나감 " + Q.run + "일째" : Q.out === -1 ? "아래로 나감 " + Q.run + "일째" : "안");
        add(tr, "td", Q.width.toFixed(1) + "%", "num");
        const k = add(tr, "td", Q.up.idx.length + " · " + Q.down.idx.length, "num"); const lastI = Math.max(Q.up.last == null ? -1 : Q.up.last, Q.down.last == null ? -1 : Q.down.last);
        if (lastI >= 0) add(k, "small", "최근 " + (lastI === Q.up.last ? "위" : "아래") + " " + ymd(Q.R[lastI].d)); });
      add(dl, "p", "관심종목 목록 순서 그대로이며 순위가 아닙니다." + (diff ? " 거래일 수가 다른 종목은 기록이 짧아 지나온 시기가 다릅니다." : ""));
    }
    add(box, "small", "돈치안 채널(Donchian Channel, 트레이딩뷰 기본값 길이 " + DCH_N + "): 위 선 = 그날을 넣은 최근 " + DCH_N + "거래일 고가 가운데 가장 높은 값, 아래 선 = 같은 기간 저가 가운데 가장 낮은 값, 가운데 선 = (위 + 아래) ÷ 2. "
      + "위로 뚫은 날 = 종가가 전날 위 선(그날을 뺀 직전 " + DCH_N + "거래일 가장 높은 고가)보다 높고 전날은 그렇지 않았던 날, 아래로 뚫은 날 = 종가가 전날 아래 선보다 낮고 전날은 그렇지 않았던 날(며칠 이어지면 첫날만 셈). 선은 그날까지의 일봉만으로 셉니다. "
      + "신고가 · 신저가(종가 기준 63 · 252일) · 켈트너 · 볼린저 칸과 같은 가격 기록에서 나와 서로 겹치므로 따로 센 근거가 아닙니다. "
      + "N거래일 뒤 = 그날 종가에서 N거래일 뒤 종가까지의 등락, 모든 날 = 센 기간의 모든 날에서 같은 N거래일 뒤 등락(견줄 기준). \"오른 비율\" 아래 작은 글씨 = 서로 N거래일 이상 떨어진 날만 남겨 센 비율과 95% 윌슨 구간(" + DCH_NMIN + "번 이상일 때만). 대기 = 아직 N거래일이 안 지난 날. "
      + "저장된 확정 일봉(분할 조정, 배당 미반영) " + R[0].d + " ~ " + R[E].d + " 기준이며 1년 = 최근 252거래일. 지난 기록을 센 것일 뿐 앞으로의 방향이나 확률이 아니며, 매수·매도 추천이 아닙니다.");
  }
  window.paintChartDch = paint;
  if (typeof window.paintChartMon === "function") { const prev = window.paintChartMon; window.paintChartMon = function () { try { prev(); } finally { try { paint(); } catch (e) { /* 이 칸이 실패해도 차트는 그대로 */ } } }; }
})();
