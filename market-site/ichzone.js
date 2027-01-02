// ichzone.js — 차트 탭 "일목 구름 위 · 아래로 나간 날 뒤 움직임" 칸 (2027-01-02 15:10 개발 작업, 후보 1·3 분석 기능의 새 지표).
// 일목균형표(Ichimoku) 구름:
//   전환선 = 최근 9거래일 (최고가 + 최저가) ÷ 2, 기준선 = 최근 26거래일 (최고가 + 최저가) ÷ 2,
//   선행스팬 A = (전환선 + 기준선) ÷ 2, 선행스팬 B = 최근 52거래일 (최고가 + 최저가) ÷ 2.
//   두 선행스팬은 셈한 날보다 25거래일 뒤의 자리에 그린다(트레이딩뷰 기본 "Ichimoku Cloud" 9 · 26 · 52 · 변위 26 = 25칸 밀어 그림과 같게).
//   그래서 날짜 i 의 구름은 i−25 일까지의 고가 · 저가로 이미 정해져 있다(뒤의 날을 쓰지 않음 — node 누출 테스트, 고정 규칙 7-1).
//   구름 윗변 = 두 선행스팬 중 높은 값, 아랫변 = 낮은 값. 종가 > 윗변 = 구름 위, 종가 < 아랫변 = 구름 아래, 그 사이 = 구름 안.
// "구름 위로 나간 날"(전날 구름 위가 아니었고 그날 구름 위)과 "구름 아래로 나간 날"(전날 구름 아래가 아니었고 그날 구름 아래)을 찾아,
//   그날 종가에서 5·10·20거래일 뒤 종가까지 몇 % 움직였는지를 같은 기간 "모든 날"의 같은 거래일 수 뒤 움직임과 나란히 견준다(roczone.js · obvzone.js 와 같은 틀).
// 9 · 26 · 52 · 25 는 관습값으로 고정(결과를 보고 바꾸지 않는다, 고정 규칙 7-9).
// 이동평균(mav.js) · 켈트너(keltzone.js) · 신고가(hilo.js) 칸과 같은 가격 기록에서 나와 서로 겹친다(고정 규칙 8) — 따로 센 근거로 보지 않는다.
// 서로 N거래일 이상 떨어진 날만 남긴 "겹침 없이" 비율에만 95% 윌슨 구간을 붙이고, 10번 미만이면 "표본 부족"(고정 규칙 7-4·7-5).
// 지난 기록을 센 것일 뿐 — 신호·확률·예측·점수·순위·매수·매도 판단을 만들지 않는다. 커넥터·db 는 부르지 않는다(고른 기간·쪽만 localStorage "chart-ich"). 글자는 textContent 로만 넣는다.
// roczone.js 다음에 불러온다(#chartRoc 바로 뒤에 놓음). ichRows·ichMid·ichCloud·ichZone·ichDays·ichFwd·ichApart·ichWilson·ichMed·ichSum·ichTable 은 node 로 테스트할 수 있다.
const ICH_T = 9, ICH_K = 26, ICH_B = 52, ICH_SHIFT = 25, ICH_HS = [5, 10, 20], ICH_SPANS = [["1년", 252], ["전체", 0]], ICH_NMIN = 10, ICH_LIST = 6;   // 관습값 · 표시용 값
// 확정 일봉 중 고가 · 저가 · 종가가 모두 있는 날만(오래된 날이 앞)
const ichRows = rows => (Array.isArray(rows) ? rows : []).filter(x => x && !x.live && typeof x.d === "string" && isFinite(x.c) && x.c > 0 && isFinite(x.h) && isFinite(x.l) && x.h > 0 && x.l > 0 && x.h >= x.l);
// 날마다 최근 n거래일 (최고가 + 최저가) ÷ 2. 앞 n−1 일은 null
function ichMid(R, n) { return R.map((r, i) => { if (i < n - 1) return null; let hi = -Infinity, lo = Infinity; for (let k = i - n + 1; k <= i; k++) { if (R[k].h > hi) hi = R[k].h; if (R[k].l < lo) lo = R[k].l; } return (hi + lo) / 2; }); }
// 날마다 {a: 그날 자리의 선행스팬 A, b: 선행스팬 B, top, bot} — 값은 i−shift 일에 셈한 것. 없으면 null
function ichCloud(R, o) {
  const p = o || {}, T = ichMid(R, p.t || ICH_T), K = ichMid(R, p.k || ICH_K), B = ichMid(R, p.b || ICH_B), S = p.shift == null ? ICH_SHIFT : p.shift;
  return R.map((r, i) => { const j = i - S; if (j < 0 || T[j] == null || K[j] == null || B[j] == null) return null; const a = (T[j] + K[j]) / 2, b = B[j];
    return { a, b, top: Math.max(a, b), bot: Math.min(a, b) }; });
}
// "above" 구름 위 · "below" 구름 아래 · "in" 구름 안 · "" 구름 없음
const ichZone = (c, k) => (!k ? "" : c > k.top ? "above" : c < k.bot ? "below" : "in");
// side "up" = 전날 구름 위가 아니었고 그날 구름 위, "down" = 전날 구름 아래가 아니었고 그날 구름 아래(전날 · 그날 모두 구름이 있을 때만)
function ichDays(Z, side, from) { const out = [], want = side === "up" ? "above" : "below"; for (let i = Math.max(1, from || 0); i < Z.length; i++) { const p = Z[i - 1], q = Z[i]; if (!p || !q) continue;
  if (q === want && p !== want) out.push(i); } return out; }
function ichFwd(R, idx, h) { return idx.filter(i => i + h < R.length).map(i => (R[i + h].c / R[i].c - 1) * 100); }
function ichApart(idx, h) { const out = []; idx.forEach(i => { if (!out.length || i - out[out.length - 1] >= h) out.push(i); }); return out; }
function ichWilson(k, n, z) {
  if (!n) return null; const Z = z || 1.96, p = k / n, d = 1 + Z * Z / n, c = (p + Z * Z / (2 * n)) / d, w = Z * Math.sqrt(p * (1 - p) / n + Z * Z / (4 * n * n)) / d;
  return [Math.max(0, c - w), Math.min(1, c + w)];
}
const ichMed = a => { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
function ichSum(a) { const n = a.length, up = a.filter(v => v > 0).length; return { n, up, ratio: n ? up / n : null, med: ichMed(a), mean: n ? a.reduce((s, v) => s + v, 0) / n : null }; }
// 한 종목 · 기간 한 벌. span = 최근 거래일 수(0 = 전부)
function ichTable(rows, span) {
  const R = ichRows(rows), warm = ICH_B - 1 + ICH_SHIFT, need = warm + 2; if (R.length < need) return { ok: false, R, n: R.length, need };
  const C = ichCloud(R), Z = R.map((r, i) => ichZone(r.c, C[i])), L = R.length - 1, from = span ? Math.max(warm, R.length - span) : warm;
  const all = []; for (let i = from; i <= L; i++) all.push(i);
  const zn = Z[L]; let run = 0; for (let i = L; i >= 0 && Z[i] === zn; i--) run++;
  const cnt = z => all.filter(i => Z[i] === z).length;
  const side = s => {
    const idx = ichDays(Z, s, from), last = idx.length ? idx[idx.length - 1] : null;
    return { idx, last, since: last == null ? null : L - last, after: last == null || last === L ? null : (R[L].c / R[last].c - 1) * 100,
      hs: ICH_HS.map(h => { const ap = ichApart(idx.filter(i => i + h < R.length), h), as = ichSum(ichFwd(R, ap, h));
        return { h, sp: ichSum(ichFwd(R, idx, h)), apart: as, ci: as.n >= ICH_NMIN ? ichWilson(as.up, as.n) : null, wait: idx.filter(i => i + h >= R.length).length }; }) };
  };
  const k = C[L], c = R[L].c;
  return { ok: true, R, C, Z, from, total: all.length, c, top: k.top, bot: k.bot, a: k.a, b: k.b, thick: (k.top - k.bot) / c * 100,
    toTop: (c / k.top - 1) * 100, toBot: (c / k.bot - 1) * 100, zone: zn, run, aboveDays: cnt("above"), inDays: cnt("in"), belowDays: cnt("below"),
    up: side("up"), down: side("down"), base: ICH_HS.map(h => ichSum(ichFwd(R, all, h))) };
}
if (typeof module !== "undefined") module.exports = { ICH_T, ICH_K, ICH_B, ICH_SHIFT, ICH_HS, ICH_NMIN, ichRows, ichMid, ichCloud, ichZone, ichDays, ichFwd, ichApart, ichWilson, ichMed, ichSum, ichTable };

if (typeof document !== "undefined" && typeof window !== "undefined") (function () {
  const KEY = "chart-ich"; let span = 252, side = "up";
  try { const t = localStorage.getItem(KEY), v = /^\d+\|(up|down)$/.test(t || "") ? t.split("|") : []; if (ICH_SPANS.some(x => String(x[1]) === v[0])) span = +v[0]; if (v[1]) side = v[1]; } catch (e) { /* 기본 1년 · 위로 나간 날 */ }
  const pct = v => (v == null ? "–" : (Math.abs(v) < 0.05 ? "" : v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(1) + "%");
  const tone = v => (v == null || Math.abs(v) < 0.05 ? "" : v > 0 ? "up" : "down"), ymd = d => d.slice(2).replace(/-/g, "/"), per = r => (r == null ? "–" : Math.round(r * 100) + "%");
  const money = v => (v == null ? "–" : v >= 100 ? v.toFixed(2) : v >= 1 ? v.toFixed(3) : v.toPrecision(3));
  const add = (to, tag, text, c) => { const x = document.createElement(tag); if (c) x.className = c; if (text != null) x.textContent = text; to.appendChild(x); return x; };
  const SIDES = [["구름 위로 나간 날", "up"], ["구름 아래로 나간 날", "down"]];
  const zoneName = z => (z === "above" ? "종가가 일목 구름 위" : z === "below" ? "종가가 일목 구름 아래" : "종가가 일목 구름 안");
  const zoneShort = z => (z === "above" ? "위" : z === "below" ? "아래" : "안");
  function make() {
    const st = document.createElement("style"), B = "#chartIch";
    st.textContent = B + "{align-items:stretch}" + B + " .ichbig{font-size:15px;color:var(--ink);font-weight:500}" + B + " .ichsegs{display:flex;flex-wrap:wrap;gap:8px}" + B + " .seg{align-self:flex-start;background:var(--bg);flex-wrap:wrap}" + B + " .seg button{min-height:40px;padding:6px 12px}"
      + B + " svg.ichpic{width:100%;height:auto;display:block;margin:6px 0 2px}" + B + " .ichkey{font-size:11px;color:var(--muted)}"
      + B + " table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:12.5px;margin:4px 0}" + B + " th," + B + " td{padding:7px 2px;text-align:right;border-bottom:1px solid var(--line);font-weight:500;vertical-align:top;overflow-wrap:anywhere}"
      + B + " thead th{font-size:11.5px;color:var(--soft)}" + B + " th:first-child{text-align:left;width:22%}" + B + " td small," + B + " th small{display:block;font-family:var(--body);font-size:10.5px;font-weight:400;color:var(--muted);line-height:1.35}" + B + " td.ichm{font-weight:600}"
      + B + " tr[data-on] th{color:var(--ink);font-weight:700}" + B + " details summary{min-height:40px;display:flex;align-items:center;cursor:pointer;color:var(--soft)}" + B + " details summary::before{content:\"▸\";margin-right:6px}" + B + " details[open] summary::before{content:\"▾\"}";
    document.head.appendChild(st);
    const box = document.createElement("section"); box.id = "chartIch"; box.className = "cdd"; box.setAttribute("aria-label", "일목 구름 위 · 아래로 나간 날 뒤 움직임");
    box.addEventListener("click", e => {
      const n = e.target.closest("button[data-ichn]"), s = e.target.closest("button[data-ichs]"); if (!n && !s) return;
      if (n) span = +n.dataset.ichn; else side = s.dataset.ichs;
      try { localStorage.setItem(KEY, span + "|" + side); } catch (x) { /* 기억만 못 함 */ }
      paint(); const f = box.querySelector(n ? '[data-ichn="' + span + '"]' : '[data-ichs="' + side + '"]'); if (f) f.focus({ preventScroll: true });
    });
    return box;
  }
  const segOf = (to, label, list, cur, key) => { const g = add(to, "div", null, "seg"); g.setAttribute("role", "group"); g.setAttribute("aria-label", label);
    list.forEach(([t, v]) => { const x = add(g, "button", t); x.type = "button"; x.dataset[key] = String(v); x.setAttribute("aria-pressed", String(v === cur)); }); };
  // 최근 60거래일: 구름(두 선행스팬 사이, A ≥ B 초록 · A < B 빨강 옅게) + 종가 선 + 나간 날 동그라미
  function pic(to, T) {
    const R = T.R, C = T.C, L = R.length - 1, a = Math.max(T.from, L - 59), W = 340, H = 120, NS = "http://www.w3.org/2000/svg";
    let lo = Infinity, hi = -Infinity; for (let i = a; i <= L; i++) { const v = [R[i].c]; if (C[i]) v.push(C[i].top, C[i].bot); v.forEach(x => { if (x < lo) lo = x; if (x > hi) hi = x; }); }
    if (hi === lo) { hi += 1; lo -= 1; }
    const n = L - a + 1, x = i => 4 + (i - a) * (W - 8) / Math.max(1, n - 1), y = v => 6 + (hi - v) / (hi - lo) * (H - 12);
    const svg = document.createElementNS(NS, "svg"); svg.setAttribute("viewBox", "0 0 " + W + " " + H); svg.setAttribute("class", "ichpic"); svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", "최근 " + n + "거래일 종가와 일목 구름"); to.appendChild(svg);
    for (let i = a; i < L; i++) { const p = C[i], q = C[i + 1]; if (!p || !q) continue; const g = document.createElementNS(NS, "polygon");
      g.setAttribute("points", [[x(i), y(p.top)], [x(i + 1), y(q.top)], [x(i + 1), y(q.bot)], [x(i), y(p.bot)]].map(z => z[0].toFixed(1) + "," + z[1].toFixed(1)).join(" "));
      g.setAttribute("fill", p.a >= p.b ? "var(--up, #2e9e6a)" : "var(--down, #d9534f)"); g.setAttribute("opacity", "0.22"); svg.appendChild(g); }
    const pl = document.createElementNS(NS, "polyline"); const pts = []; for (let i = a; i <= L; i++) pts.push(x(i).toFixed(1) + "," + y(R[i].c).toFixed(1));
    pl.setAttribute("points", pts.join(" ")); pl.setAttribute("fill", "none"); pl.setAttribute("stroke", "var(--ink, #222)"); pl.setAttribute("stroke-width", "1.5"); svg.appendChild(pl);
    [["up", "var(--up, #2e9e6a)"], ["down", "var(--down, #d9534f)"]].forEach(([s, col]) => T[s].idx.filter(i => i >= a).forEach(i => { const c = document.createElementNS(NS, "circle");
      c.setAttribute("cx", x(i).toFixed(1)); c.setAttribute("cy", y(R[i].c).toFixed(1)); c.setAttribute("r", "3.5"); c.setAttribute("fill", "none"); c.setAttribute("stroke", col); c.setAttribute("stroke-width", "1.8"); svg.appendChild(c); }));
    add(to, "p", "선 = 종가, 옅은 띠 = 그날 자리의 일목 구름(선행스팬 A · B 사이, 초록 = A 가 B 위 · 빨강 = A 가 B 밑). 초록 동그라미 = 구름 위로 나간 날, 빨강 동그라미 = 구름 아래로 나간 날. "
      + ymd(R[a].d) + " ~ " + ymd(R[L].d) + " (세로 " + money(lo) + " ~ " + money(hi) + ").", "ichkey");
  }
  function paint() {
    if (typeof books === "undefined" || typeof state === "undefined") return;
    const after = ["chartRoc", "chartObv", "chartCmf", "chartKlt", "chartAro", "chartCcz", "chartSkz", "chartPsr", "chartMfz", "chartRsz", "chartWky", "chartDrg", "chartVrl", "chartRsl", "chartBst", "chartDd"].map(i => document.getElementById(i)).find(x => x && x.parentNode); if (!after) return;
    const box = document.getElementById("chartIch") || make(); if (after.nextElementSibling !== box) after.after(box);
    const sym = state.sym, b = sym ? books[sym] : null; if (!b || !b.rows) { box.hidden = true; box.textContent = ""; return; }
    const T = ichTable(b.rows, span); box.hidden = false; box.textContent = ""; add(box, "b", "일목 구름 위 · 아래로 나간 날 뒤 · " + sym);
    if (!T.ok) { add(box, "p", "기록이 모자랍니다", "ichbig"); add(box, "p", "고가 · 저가 · 종가가 있는 저장 일봉이 " + T.n + "일뿐이라 일목 구름을 아직 그릴 수 없습니다(구름은 " + ICH_B + "거래일 고가 · 저가를 " + ICH_SHIFT + "거래일 밀어 그리므로 " + T.need + "일 이상일 때 셉니다).", "cddw"); return; }
    const R = T.R, L = R.length - 1;
    const big = add(box, "p", zoneName(T.zone) + " · ", "ichbig"); add(big, "span", T.run + "거래일째", "num");
    add(box, "p", ymd(R[L].d) + " 종가 " + money(T.c) + " · 구름 윗변 " + money(T.top) + "(" + pct(T.toTop) + ") · 아랫변 " + money(T.bot) + "(" + pct(T.toBot) + "). "
      + "구름 두께 = 종가의 " + T.thick.toFixed(1) + "%, 선행스팬 A " + money(T.a) + (T.a >= T.b ? " ≥ " : " < ") + "B " + money(T.b) + ". 괄호 = 종가가 그 선보다 몇 % 위(+) · 아래(−)인지.");
    pic(box, T);
    const nU = T.up.idx.length, nD = T.down.idx.length;
    add(box, "p", (span && T.total === span ? "최근 1년" : span ? "저장된 기록 전체(1년보다 짧음)" : "저장된 전체") + "(" + ymd(R[T.from].d) + " ~ " + ymd(R[L].d) + ", " + T.total + "거래일) 동안 종가가 구름 위였던 날 " + T.aboveDays + "일 · 안 " + T.inDays + "일 · 아래 " + T.belowDays + "일, "
      + "구름 위로 나간 날 " + nU + "번 · 아래로 나간 날 " + nD + "번.");
    const w = add(box, "div", null, "ichsegs"); segOf(w, "센 기간", ICH_SPANS, span, "ichn"); segOf(w, "나간 쪽", SIDES, side, "ichs");
    const Z = T[side], lab = side === "up" ? "종가가 구름 위로 나간 날" : "종가가 구름 아래로 나간 날";
    if (!Z.idx.length) add(box, "p", "이 기간에는 " + lab + "이 없었습니다. 견줄 기록이 없어 아래에는 모든 날의 움직임만 적습니다.", "cddw");
    else add(box, "p", "가장 최근 " + lab + ": " + ymd(R[Z.last].d) + (Z.since ? " — 그 뒤 " + Z.since + "거래일 동안 " + pct(Z.after) + "(" + ymd(R[L].d) + " 종가까지)." : " — 마지막 거래일입니다."), "cddn");
    const t = add(box, "table"); t.setAttribute("aria-label", lab + "과 모든 날의 며칠 뒤 등락");
    const hr = add(add(t, "thead"), "tr"); [["뒤", ""], [side === "up" ? "위로 나간 날" : "아래로 나간 날", "가운데 값"], ["오른 비율", "겹침 없이"], ["모든 날", "가운데 · 오른"]].forEach(([a, c]) => { const th = add(hr, "th", a); th.scope = "col"; if (c) add(th, "small", c); });
    const tb = add(t, "tbody");
    Z.hs.forEach((x, j) => {
      const tr = add(tb, "tr"), th = add(tr, "th", x.h + "거래일"); th.scope = "row"; add(th, "small", x.sp.n + "번" + (x.wait ? " · 대기 " + x.wait : ""));
      const a = add(tr, "td", pct(x.sp.med), "num ichm " + tone(x.sp.med)); add(a, "small", x.sp.n ? "평균 " + pct(x.sp.mean) : "기록 없음");
      const r = add(tr, "td", per(x.sp.ratio), "num"); add(r, "small", !x.sp.n ? "" : x.apart.n < ICH_NMIN ? "표본 부족(" + x.apart.n + "번)" : per(x.apart.ratio) + " (" + per(x.ci[0]) + "~" + per(x.ci[1]) + ")");
      const base = T.base[j], c = add(tr, "td", pct(base.med), "num " + tone(base.med)); add(c, "small", "오른 " + per(base.ratio) + " · " + base.n + "번");
    });
    const few = Z.hs.filter(x => x.sp.n && x.apart.n < ICH_NMIN);
    if (few.length) add(box, "p", few.map(x => x.h + "거래일").join("·") + "은 서로 겹치지 않는 날이 " + ICH_NMIN + "번이 안 돼 구간을 계산하지 않았습니다(표본 부족). 이 표만으로 높다·낮다를 말하기 어렵습니다.", "cddw");
    const ok = Z.hs.filter(x => x.ci && x.ci[0] <= 0.5 && x.ci[1] >= 0.5);
    if (ok.length) add(box, "p", ok.map(x => x.h + "거래일").join("·") + "은 겹침 없이 센 오른 비율의 95% 구간에 50% 가 들어 있어 반반과 구별되지 않습니다.", "cddw");
    if (Z.idx.length) {
      const dt = add(box, "details"); add(dt, "summary", "최근 " + lab + " (" + Math.min(ICH_LIST, Z.idx.length) + "번)");
      const t2 = add(dt, "table"); t2.setAttribute("aria-label", "최근 " + lab);
      const h2 = add(add(t2, "thead"), "tr"); [["날", "구름 " + (side === "up" ? "윗변" : "아랫변")], ["그날 종가", ""], ["5일 뒤", ""], ["20일 뒤", ""]].forEach(([a, c]) => { const th = add(h2, "th", a); th.scope = "col"; if (c) add(th, "small", c); });
      const tb2 = add(t2, "tbody");
      Z.idx.slice(-ICH_LIST).reverse().forEach(i => { const tr = add(tb2, "tr"), th = add(tr, "th", ymd(R[i].d), "num"); th.scope = "row"; add(th, "small", money(side === "up" ? T.C[i].top : T.C[i].bot));
        add(tr, "td", money(R[i].c), "num"); [5, 20].forEach(h => { const f = i + h < R.length ? (R[i + h].c / R[i].c - 1) * 100 : null; add(tr, "td", f == null ? "아직" : pct(f), "num " + tone(f)); }); });
    }
    const list = typeof stripOrder === "function" ? stripOrder().filter(s => books[s] && books[s].rows) : [];
    if (list.length > 1) {
      const dl = add(box, "details"); add(dl, "summary", "관심종목을 같은 기간으로 세면 (" + list.length + "종목)");
      const t3 = add(dl, "table"); t3.setAttribute("aria-label", "관심종목마다 지금 구름 위치와 구름 밖으로 나간 횟수");
      const h3 = add(add(t3, "thead"), "tr"); [["종목", "거래일"], ["지금", "구름 · 며칠째"], ["위로 나간", "번"], ["아래로 나간", "번"]].forEach(([a, c]) => { const th = add(h3, "th", a); th.scope = "col"; if (c) add(th, "small", c); });
      const tb3 = add(t3, "tbody"); let diff = false;
      list.forEach(s => { const Q = s === sym ? T : ichTable(books[s].rows, span), tr = add(tb3, "tr"), th = add(tr, "th", s); th.scope = "row"; if (s === sym) tr.dataset.on = "1";
        if (!Q.ok) { add(th, "small", (Q.n != null ? Q.n : Q.R.length) + "일"); add(tr, "td", "기록 부족", "").colSpan = 3; diff = true; return; }
        if (Q.total !== T.total) diff = true; add(th, "small", Q.total + "일");
        const v = add(tr, "td", "구름 " + zoneShort(Q.zone), "num " + (Q.zone === "above" ? "up" : Q.zone === "below" ? "down" : "")); add(v, "small", Q.run + "일째 · 윗변 " + pct(Q.toTop));
        add(tr, "td", String(Q.up.idx.length), "num"); add(tr, "td", String(Q.down.idx.length), "num"); });
      add(dl, "p", "관심종목 목록 순서 그대로이며 순위가 아닙니다. \"윗변\" = 종가가 구름 윗변보다 몇 % 위(+) · 아래(−)인지." + (diff ? " 거래일 수가 다른 종목은 기록이 짧아 지나온 시기가 다릅니다." : ""));
    }
    add(box, "small", "일목 구름: 전환선 = " + ICH_T + "거래일 (최고가 + 최저가) ÷ 2, 기준선 = " + ICH_K + "거래일 같은 셈, 선행스팬 A = (전환선 + 기준선) ÷ 2, 선행스팬 B = " + ICH_B + "거래일 (최고가 + 최저가) ÷ 2. "
      + "두 선행스팬을 " + ICH_SHIFT + "거래일 뒤 자리에 그려(트레이딩뷰 기본과 같음) 그날의 구름은 " + ICH_SHIFT + "거래일 전까지의 고가 · 저가로 이미 정해져 있습니다. 구름 위 = 종가 > 두 스팬 중 높은 값, 아래 = 종가 < 낮은 값. "
      + "구름 위로 나간 날 = 전날 구름 위가 아니었고 그날 위, 아래로 나간 날 = 전날 아래가 아니었고 그날 아래. 후행스팬 · 전환선 / 기준선 엇갈림은 이 칸에서 세지 않습니다. "
      + ICH_T + " · " + ICH_K + " · " + ICH_B + " 는 관습값으로 고정했으며 이 종목에 맞춰 고른 값이 아닙니다. 이동평균 · 켈트너 · 신고가 칸과 같은 가격 기록에서 나와 서로 겹치므로 따로 센 근거가 아닙니다. "
      + "N거래일 뒤 = 그날 종가에서 N거래일 뒤 종가까지의 등락, 모든 날 = 센 기간의 모든 날에서 같은 N거래일 뒤 등락(견줄 기준). \"오른 비율\" 아래 작은 글씨 = 서로 N거래일 이상 떨어진 날만 남겨 센 비율과 95% 윌슨 구간(" + ICH_NMIN + "번 이상일 때만). 대기 = 아직 N거래일이 안 지난 날. "
      + "저장된 확정 일봉(분할 조정, 배당 미반영) " + R[0].d + " ~ " + R[L].d + " 기준이며 1년 = 최근 252거래일. 지난 기록을 센 것일 뿐 앞으로의 방향이나 확률이 아니며, 매수·매도 추천이 아닙니다.");
  }
  window.paintChartIch = paint;
  if (typeof window.paintChartMon === "function") { const prev = window.paintChartMon; window.paintChartMon = function () { try { prev(); } finally { try { paint(); } catch (e) { /* 이 칸이 실패해도 차트는 그대로 */ } } }; }
})();
