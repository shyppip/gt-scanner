// sarzone.js — 차트 탭 "파라볼릭 SAR 이 뒤집힌 날 뒤 움직임" 칸 (2027-01-02 06:32 개발 작업, 후보 1·3 분석 기능의 새 지표).
// 파라볼릭 SAR(Stop And Reverse, 와일더)은 추세를 따라 따라붙는 점이다. 오름 쪽일 때는 주가 아래에서, 내림 쪽일 때는 주가 위에서 날마다 주가 쪽으로 다가가고,
// 그날 저가(오름 쪽) · 고가(내림 쪽)가 그 점을 건드리면 방향이 뒤집힌다. 이 칸은 "뒤집힌 날"을 찾아 그날 종가에서 5·10·20거래일 뒤 종가까지 몇 % 움직였는지를
// 같은 기간 "모든 날"의 같은 거래일 수 뒤 움직임과 나란히 견준다(mfizone.js · rsizone.js 와 같은 틀).
// 셈(와일더 관습값, 고정 — 결과를 보고 바꾸지 않는다, 고정 규칙 7-9): 가속 계수 AF 는 0.02 에서 시작해 새 극값(EP)이 나올 때마다 0.02 씩 늘고 0.2 에서 멈춘다.
//   다음 날 SAR = 오늘 SAR + AF × (EP − 오늘 SAR). 오름 쪽이면 직전 두 날의 저가보다 높을 수 없고, 내림 쪽이면 직전 두 날의 고가보다 낮을 수 없다.
//   뒤집히면 새 SAR = 그때까지의 EP, EP = 그날 저가(고가), AF = 0.02. 첫 방향은 둘째 날 종가가 첫날 종가 이상이면 오름 쪽으로 정한다.
//   처음 PSZ_WARM(10)거래일은 값이 자리 잡는 동안이라 뒤집힌 날로 세지 않는다.
// 날짜 i 의 방향 · 뒤집힘은 i 일까지의 고가 · 저가만으로 정해진다(뒤의 날을 쓰지 않음 — node 누출 테스트, 고정 규칙 7-1).
// 서로 N거래일 이상 떨어진 날만 남긴 "겹침 없이" 비율에만 95% 윌슨 구간을 붙이고, 10번 미만이면 "표본 부족"(고정 규칙 7-4·7-5).
// SAR 은 이동평균 · ADX 와 같은 가격 기록에서 나와 서로 겹친다(고정 규칙 8) — 따로 센 근거로 보지 않는다.
// 지난 기록을 센 것일 뿐 — 신호·확률·예측·점수·순위·매수·매도 판단을 만들지 않는다. 커넥터·db 는 부르지 않는다(고른 기간·쪽만 localStorage "chart-psz"). 글자는 textContent 로만 넣는다.
// mfizone.js 다음에 불러온다(#chartMfz 바로 뒤에 놓음). pszRows·pszSar·pszDays·pszFwd·pszApart·pszWilson·pszMed·pszSum·pszTable 은 node 로 테스트할 수 있다.
const PSZ_AF0 = 0.02, PSZ_AFSTEP = 0.02, PSZ_AFMAX = 0.2, PSZ_WARM = 10, PSZ_HS = [5, 10, 20], PSZ_SPANS = [["1년", 252], ["전체", 0]], PSZ_NMIN = 10, PSZ_LIST = 6;   // 와일더 관습값 · 표시용 값
// 확정 일봉 중 고가 · 저가 · 종가가 모두 있는 날만(오래된 날이 앞)
const pszRows = rows => (Array.isArray(rows) ? rows : []).filter(x => x && !x.live && typeof x.d === "string" && isFinite(x.c) && x.c > 0 && isFinite(x.h) && isFinite(x.l) && x.h > 0 && x.l > 0 && x.h >= x.l);
// 날마다 → {sar: 그날 쓰인 SAR(그 전날까지로 셈), dir: 그날 끝난 뒤 방향(1 오름 · −1 내림), flip: 그날 뒤집혔으면 새 방향(1 · −1), 아니면 0}, next: 다음 거래일에 쓸 SAR
function pszSar(R, af0, step, amax) {
  const A0 = af0 || PSZ_AF0, ST = step || PSZ_AFSTEP, AM = amax || PSZ_AFMAX, out = R.map(() => ({ sar: null, dir: 0, flip: 0 }));
  if (R.length < 3) return { pts: out, next: null };
  let up = R[1].c >= R[0].c, sar = up ? Math.min(R[0].l, R[1].l) : Math.max(R[0].h, R[1].h), ep = up ? Math.max(R[0].h, R[1].h) : Math.min(R[0].l, R[1].l), af = A0;
  out[1].dir = up ? 1 : -1;
  for (let i = 2; i < R.length; i++) {
    let s = sar + af * (ep - sar);
    s = up ? Math.min(s, R[i - 1].l, R[i - 2].l) : Math.max(s, R[i - 1].h, R[i - 2].h);
    out[i].sar = s;
    if (up ? R[i].l < s : R[i].h > s) {   // 건드림 → 뒤집힘
      up = !up; sar = ep; ep = up ? R[i].h : R[i].l; af = A0; out[i].flip = up ? 1 : -1;
      sar = up ? Math.min(sar, R[i].l, R[i - 1].l) : Math.max(sar, R[i].h, R[i - 1].h);
    } else {
      sar = s; if (up ? R[i].h > ep : R[i].l < ep) { ep = up ? R[i].h : R[i].l; af = Math.min(AM, af + ST); }
    }
    out[i].dir = up ? 1 : -1;
  }
  const L = R.length - 1; let nx = sar + af * (ep - sar);   // 뒤집힌 날이어도 다음 날은 새 SAR 에서 한 걸음 다가간 값(TA-Lib 과 같음)
  nx = up ? Math.min(nx, R[L].l, R[L - 1].l) : Math.max(nx, R[L].h, R[L - 1].h);
  return { pts: out, next: nx, up, ep, af };
}
function pszDays(P, side, from) { const k = side === "up" ? 1 : -1, out = []; for (let i = Math.max(PSZ_WARM, from || 0); i < P.length; i++) if (P[i].flip === k) out.push(i); return out; }
function pszFwd(R, idx, h) { return idx.filter(i => i + h < R.length).map(i => (R[i + h].c / R[i].c - 1) * 100); }
function pszApart(idx, h) { const out = []; idx.forEach(i => { if (!out.length || i - out[out.length - 1] >= h) out.push(i); }); return out; }
function pszWilson(k, n, z) {
  if (!n) return null; const Z = z || 1.96, p = k / n, d = 1 + Z * Z / n, c = (p + Z * Z / (2 * n)) / d, w = Z * Math.sqrt(p * (1 - p) / n + Z * Z / (4 * n * n)) / d;
  return [Math.max(0, c - w), Math.min(1, c + w)];
}
const pszMed = a => { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
function pszSum(a) { const n = a.length, up = a.filter(v => v > 0).length; return { n, up, ratio: n ? up / n : null, med: pszMed(a), mean: n ? a.reduce((s, v) => s + v, 0) / n : null }; }
// 한 종목 · 기간 한 벌. span = 최근 거래일 수(0 = 전부). SAR 자체는 늘 저장된 첫날부터 이어 셈한다
function pszTable(rows, span) {
  const R = pszRows(rows), need = PSZ_WARM + 2; if (R.length < need) return { ok: false, R, n: R.length, need };
  const Q = pszSar(R), P = Q.pts, L = R.length - 1, from = span ? Math.max(PSZ_WARM, R.length - span) : PSZ_WARM;
  const all = []; for (let i = from; i <= L; i++) all.push(i);
  let run = 0; for (let i = L; i >= 1 && P[i].dir === P[L].dir; i--) { run++; if (P[i].flip) break; }
  const upDays = all.filter(i => P[i].dir === 1).length, side = k => {
    const idx = pszDays(P, k, from), last = idx.length ? idx[idx.length - 1] : null;
    return { idx, last, since: last == null ? null : L - last, after: last == null || last === L ? null : (R[L].c / R[last].c - 1) * 100,
      hs: PSZ_HS.map(h => { const ap = pszApart(idx.filter(i => i + h < R.length), h), as = pszSum(pszFwd(R, ap, h));
        return { h, sp: pszSum(pszFwd(R, idx, h)), apart: as, ci: as.n >= PSZ_NMIN ? pszWilson(as.up, as.n) : null, wait: idx.filter(i => i + h >= R.length).length }; }) };
  };
  return { ok: true, R, P, from, total: all.length, dir: P[L].dir, run, next: Q.next, gap: (R[L].c - Q.next) / R[L].c * 100, upDays,
    up: side("up"), down: side("down"), base: PSZ_HS.map(h => pszSum(pszFwd(R, all, h))) };
}
if (typeof module !== "undefined") module.exports = { PSZ_AF0, PSZ_AFSTEP, PSZ_AFMAX, PSZ_WARM, PSZ_HS, PSZ_NMIN, pszRows, pszSar, pszDays, pszFwd, pszApart, pszWilson, pszMed, pszSum, pszTable };

if (typeof document !== "undefined" && typeof window !== "undefined") (function () {
  const KEY = "chart-psz"; let span = 252, side = "up";
  try { const t = localStorage.getItem(KEY), v = /^\d+\|(up|down)$/.test(t || "") ? t.split("|") : []; if (PSZ_SPANS.some(x => String(x[1]) === v[0])) span = +v[0]; if (v[1]) side = v[1]; } catch (e) { /* 기본 1년 · 오름 쪽으로 뒤집힌 날 */ }
  const pct = v => (v == null ? "–" : (Math.abs(v) < 0.05 ? "" : v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(1) + "%");
  const tone = v => (v == null || Math.abs(v) < 0.05 ? "" : v > 0 ? "up" : "down"), ymd = d => d.slice(2).replace(/-/g, "/"), per = r => (r == null ? "–" : Math.round(r * 100) + "%");
  const money = v => (v >= 100 ? v.toFixed(2) : v >= 1 ? v.toFixed(3) : v.toPrecision(3));
  const add = (to, tag, text, c) => { const x = document.createElement(tag); if (c) x.className = c; if (text != null) x.textContent = text; to.appendChild(x); return x; };
  const SIDES = [["오름 쪽으로 뒤집힌 날", "up"], ["내림 쪽으로 뒤집힌 날", "down"]], dirName = d => (d === 1 ? "오름 쪽(SAR 이 주가 아래)" : "내림 쪽(SAR 이 주가 위)");
  function make() {
    const st = document.createElement("style"), B = "#chartPsr";
    st.textContent = B + "{align-items:stretch}" + B + " .pszbig{font-size:15px;color:var(--ink);font-weight:500}" + B + " .pszsegs{display:flex;flex-wrap:wrap;gap:8px}" + B + " .seg{align-self:flex-start;background:var(--bg);flex-wrap:wrap}" + B + " .seg button{min-height:40px;padding:6px 12px}"
      + B + " svg.pszpic{width:100%;height:auto;display:block;margin:6px 0 2px}" + B + " .pszkey{font-size:11px;color:var(--muted)}"
      + B + " table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:12.5px;margin:4px 0}" + B + " th," + B + " td{padding:7px 2px;text-align:right;border-bottom:1px solid var(--line);font-weight:500;vertical-align:top;overflow-wrap:anywhere}"
      + B + " thead th{font-size:11.5px;color:var(--soft)}" + B + " th:first-child{text-align:left;width:22%}" + B + " td small," + B + " th small{display:block;font-family:var(--body);font-size:10.5px;font-weight:400;color:var(--muted);line-height:1.35}" + B + " td.pszm{font-weight:600}"
      + B + " tr[data-on] th{color:var(--ink);font-weight:700}" + B + " details summary{min-height:40px;display:flex;align-items:center;cursor:pointer;color:var(--soft)}" + B + " details summary::before{content:\"▸\";margin-right:6px}" + B + " details[open] summary::before{content:\"▾\"}";
    document.head.appendChild(st);
    const box = document.createElement("section"); box.id = "chartPsr"; box.className = "cdd"; box.setAttribute("aria-label", "파라볼릭 SAR 이 뒤집힌 날 뒤 움직임");
    box.addEventListener("click", e => {
      const n = e.target.closest("button[data-pszn]"), s = e.target.closest("button[data-pszs]"); if (!n && !s) return;
      if (n) span = +n.dataset.pszn; else side = s.dataset.pszs;
      try { localStorage.setItem(KEY, span + "|" + side); } catch (x) { /* 기억만 못 함 */ }
      paint(); const f = box.querySelector(n ? '[data-pszn="' + span + '"]' : '[data-pszs="' + side + '"]'); if (f) f.focus({ preventScroll: true });
    });
    return box;
  }
  const segOf = (to, label, list, cur, key) => { const g = add(to, "div", null, "seg"); g.setAttribute("role", "group"); g.setAttribute("aria-label", label);
    list.forEach(([t, v]) => { const x = add(g, "button", t); x.type = "button"; x.dataset[key] = String(v); x.setAttribute("aria-pressed", String(v === cur)); }); };
  // 최근 60거래일 종가 선 + SAR 점(오름 쪽 초록 · 내림 쪽 빨강) 작은 그림
  function pic(to, T) {
    const R = T.R, P = T.P, L = R.length - 1, a = Math.max(2, L - 59), W = 340, H = 110, NS = "http://www.w3.org/2000/svg";
    let lo = Infinity, hi = -Infinity; for (let i = a; i <= L; i++) { lo = Math.min(lo, R[i].l, P[i].sar == null ? Infinity : P[i].sar); hi = Math.max(hi, R[i].h, P[i].sar == null ? -Infinity : P[i].sar); }
    if (!(hi > lo)) return; const x = i => 4 + (i - a) / Math.max(1, L - a) * (W - 8), y = v => 6 + (hi - v) / (hi - lo) * (H - 12);
    const svg = document.createElementNS(NS, "svg"); svg.setAttribute("viewBox", "0 0 " + W + " " + H); svg.setAttribute("class", "pszpic"); svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", "최근 " + (L - a + 1) + "거래일 종가와 파라볼릭 SAR 점"); to.appendChild(svg);
    const pl = document.createElementNS(NS, "polyline"); let pts = ""; for (let i = a; i <= L; i++) pts += x(i).toFixed(1) + "," + y(R[i].c).toFixed(1) + " ";
    pl.setAttribute("points", pts.trim()); pl.setAttribute("fill", "none"); pl.setAttribute("stroke", "var(--ink)"); pl.setAttribute("stroke-width", "1.5"); svg.appendChild(pl);
    for (let i = a; i <= L; i++) { if (P[i].sar == null) continue; const c = document.createElementNS(NS, "circle"), d = P[i].flip ? -P[i].flip : P[i].dir;   // 그날 쓰인 점은 뒤집히기 전 방향
      c.setAttribute("cx", x(i).toFixed(1)); c.setAttribute("cy", y(P[i].sar).toFixed(1)); c.setAttribute("r", "1.8"); c.setAttribute("fill", d === 1 ? "var(--up, #2e9e6a)" : "var(--down, #d9534f)"); svg.appendChild(c); }
    add(to, "p", "검은 선 = 종가 · 점 = 그날 쓰인 SAR(초록 = 오름 쪽, 주가 아래 · 빨강 = 내림 쪽, 주가 위). " + ymd(R[a].d) + " ~ " + ymd(R[L].d) + ".", "pszkey");
  }
  function paint() {
    if (typeof books === "undefined" || typeof state === "undefined") return;
    const after = ["chartMfz", "chartRsz", "chartWky", "chartDrg", "chartVrl", "chartRsl", "chartBst", "chartDd"].map(i => document.getElementById(i)).find(x => x && x.parentNode); if (!after) return;
    const box = document.getElementById("chartPsr") || make(); if (after.nextElementSibling !== box) after.after(box);
    const sym = state.sym, b = sym ? books[sym] : null; if (!b || !b.rows) { box.hidden = true; box.textContent = ""; return; }
    const T = pszTable(b.rows, span); box.hidden = false; box.textContent = ""; add(box, "b", "파라볼릭 SAR 이 뒤집힌 날 뒤 · " + sym);
    if (!T.ok) { add(box, "p", "기록이 모자랍니다", "pszbig"); add(box, "p", "고가 · 저가 · 종가가 모두 있는 저장 일봉이 " + T.n + "일뿐이라 SAR 을 아직 셀 수 없습니다(" + T.need + "일 이상일 때 셉니다).", "cddw"); return; }
    const R = T.R, L = R.length - 1, big = add(box, "p", "지금 " + dirName(T.dir) + " · ", "pszbig"); add(big, "span", T.run + "거래일째", "num");
    add(box, "p", ymd(R[L].d) + " 종가 " + money(R[L].c) + " · 다음 거래일에 쓸 SAR " + money(T.next) + " (종가에서 " + pct(-T.gap) + " 떨어진 자리" + (T.dir === 1 ? ", 저가가 이 아래로 내려가면 내림 쪽으로 뒤집힘)" : ", 고가가 이 위로 올라가면 오름 쪽으로 뒤집힘)") + ".");
    pic(box, T);
    const nU = T.up.idx.length, nD = T.down.idx.length;
    add(box, "p", (span && T.total === span ? "최근 1년" : span ? "저장된 기록 전체(1년보다 짧음)" : "저장된 전체") + "(" + ymd(R[T.from].d) + " ~ " + ymd(R[L].d) + ", " + T.total + "거래일) 동안 오름 쪽이었던 날 " + T.upDays + "일 · 내림 쪽 " + (T.total - T.upDays) + "일, 뒤집힌 날은 오름 쪽으로 " + nU + "번 · 내림 쪽으로 " + nD + "번"
      + (nU + nD ? "(한 번 뒤집히면 평균 " + (T.total / (nU + nD)).toFixed(1) + "거래일 이어짐)" : "") + ".");
    const w = add(box, "div", null, "pszsegs"); segOf(w, "센 기간", PSZ_SPANS, span, "pszn"); segOf(w, "뒤집힌 쪽", SIDES, side, "pszs");
    const Z = T[side], lab = side === "up" ? "오름 쪽으로 뒤집힌 날" : "내림 쪽으로 뒤집힌 날";
    if (!Z.idx.length) add(box, "p", "이 기간에는 " + lab + "이 없었습니다. 견줄 기록이 없어 아래에는 모든 날의 움직임만 적습니다.", "cddw");
    else add(box, "p", "가장 최근 " + lab + ": " + ymd(R[Z.last].d) + (Z.since ? " — 그 뒤 " + Z.since + "거래일 동안 " + pct(Z.after) + "(" + ymd(R[L].d) + " 종가까지)." : " — 마지막 거래일입니다."), "cddn");
    const t = add(box, "table"); t.setAttribute("aria-label", lab + "과 모든 날의 며칠 뒤 등락");
    const hr = add(add(t, "thead"), "tr"); [["뒤", ""], [side === "up" ? "오름 쪽 전환" : "내림 쪽 전환", "가운데 값"], ["오른 비율", "겹침 없이"], ["모든 날", "가운데 · 오른"]].forEach(([a, c]) => { const th = add(hr, "th", a); th.scope = "col"; if (c) add(th, "small", c); });
    const tb = add(t, "tbody");
    Z.hs.forEach((x, j) => {
      const tr = add(tb, "tr"), th = add(tr, "th", x.h + "거래일"); th.scope = "row"; add(th, "small", x.sp.n + "번" + (x.wait ? " · 대기 " + x.wait : ""));
      const a = add(tr, "td", pct(x.sp.med), "num pszm " + tone(x.sp.med)); add(a, "small", x.sp.n ? "평균 " + pct(x.sp.mean) : "기록 없음");
      const r = add(tr, "td", per(x.sp.ratio), "num"); add(r, "small", !x.sp.n ? "" : x.apart.n < PSZ_NMIN ? "표본 부족(" + x.apart.n + "번)" : per(x.apart.ratio) + " (" + per(x.ci[0]) + "~" + per(x.ci[1]) + ")");
      const base = T.base[j], c = add(tr, "td", pct(base.med), "num " + tone(base.med)); add(c, "small", "오른 " + per(base.ratio) + " · " + base.n + "번");
    });
    const few = Z.hs.filter(x => x.sp.n && x.apart.n < PSZ_NMIN);
    if (few.length) add(box, "p", few.map(x => x.h + "거래일").join("·") + "은 서로 겹치지 않는 날이 " + PSZ_NMIN + "번이 안 돼 구간을 계산하지 않았습니다(표본 부족). 이 표만으로 높다·낮다를 말하기 어렵습니다.", "cddw");
    if (Z.idx.length) {
      const dt = add(box, "details"); add(dt, "summary", "최근 " + lab + " (" + Math.min(PSZ_LIST, Z.idx.length) + "번)");
      const t2 = add(dt, "table"); t2.setAttribute("aria-label", "최근 " + lab);
      const h2 = add(add(t2, "thead"), "tr"); [["날", "이어진 날"], ["그날 종가", ""], ["5일 뒤", ""], ["20일 뒤", ""]].forEach(([a, c]) => { const th = add(h2, "th", a); th.scope = "col"; if (c) add(th, "small", c); });
      const tb2 = add(t2, "tbody");
      Z.idx.slice(-PSZ_LIST).reverse().forEach(i => { const tr = add(tb2, "tr"), th = add(tr, "th", ymd(R[i].d), "num"); th.scope = "row";
        let k = i + 1; while (k <= L && !T.P[k].flip) k++; add(th, "small", (k - i) + "거래일" + (k > L ? " · 지금도" : ""));
        add(tr, "td", money(R[i].c), "num"); [5, 20].forEach(h => { const f = i + h < R.length ? (R[i + h].c / R[i].c - 1) * 100 : null; add(tr, "td", f == null ? "아직" : pct(f), "num " + tone(f)); }); });
    }
    const list = typeof stripOrder === "function" ? stripOrder().filter(s => books[s] && books[s].rows) : [];
    if (list.length > 1) {
      const dl = add(box, "details"); add(dl, "summary", "관심종목을 같은 기간으로 세면 (" + list.length + "종목)");
      const t3 = add(dl, "table"); t3.setAttribute("aria-label", "관심종목마다 지금 SAR 방향과 뒤집힌 횟수");
      const h3 = add(add(t3, "thead"), "tr"); [["종목", "거래일"], ["지금 방향", "며칠째"], ["오름 쪽 전환", "번"], ["내림 쪽 전환", "번"]].forEach(([a, c]) => { const th = add(h3, "th", a); th.scope = "col"; if (c) add(th, "small", c); });
      const tb3 = add(t3, "tbody"); let diff = false;
      list.forEach(s => { const Q = s === sym ? T : pszTable(books[s].rows, span), tr = add(tb3, "tr"), th = add(tr, "th", s); th.scope = "row"; if (s === sym) tr.dataset.on = "1";
        if (!Q.ok) { add(th, "small", Q.n + "일"); add(tr, "td", "기록 부족", "").colSpan = 3; diff = true; return; }
        if (Q.total !== T.total) diff = true; add(th, "small", Q.total + "일"); const v = add(tr, "td", Q.dir === 1 ? "오름 쪽" : "내림 쪽", "num " + (Q.dir === 1 ? "up" : "down")); add(v, "small", Q.run + "거래일째");
        add(tr, "td", String(Q.up.idx.length), "num"); add(tr, "td", String(Q.down.idx.length), "num"); });
      add(dl, "p", "관심종목 목록 순서 그대로이며 순위가 아닙니다." + (diff ? " 거래일 수가 다른 종목은 기록이 짧아 지나온 시기가 다릅니다." : ""));
    }
    add(box, "small", "파라볼릭 SAR(와일더) = 추세를 따라 날마다 주가 쪽으로 다가가는 점. 다음 날 SAR = 오늘 SAR + AF × (EP − 오늘 SAR), EP = 지금 방향에서 가장 높은 고가(오름 쪽) · 가장 낮은 저가(내림 쪽), AF = " + PSZ_AF0 + "에서 시작해 새 EP 마다 " + PSZ_AFSTEP + "씩, 최대 " + PSZ_AFMAX + ". "
      + "오름 쪽 SAR 은 직전 두 날 저가보다 높을 수 없고(내림 쪽은 고가보다 낮을 수 없음), 그날 저가(고가)가 SAR 을 건드리면 방향이 뒤집힙니다. 첫 방향은 둘째 날 종가로 정하고 처음 " + PSZ_WARM + "거래일은 세지 않습니다. 다른 차트는 시작 날이 달라 SAR 값이 조금 다를 수 있습니다. "
      + "그날의 방향은 그날까지의 일봉만으로 정합니다. 관습값(0.02 · 0.2)으로 고정했으며 이 종목에 맞춰 고른 값이 아닙니다. SAR 은 이동평균 · ADX 와 같은 가격 기록에서 나와 서로 겹치므로 따로 센 근거가 아닙니다. "
      + "N거래일 뒤 = 그날 종가에서 N거래일 뒤 종가까지의 등락, 모든 날 = 센 기간의 모든 날에서 같은 N거래일 뒤 등락(견줄 기준). \"오른 비율\" 아래 작은 글씨 = 서로 N거래일 이상 떨어진 날만 남겨 센 비율과 95% 윌슨 구간(" + PSZ_NMIN + "번 이상일 때만). 대기 = 아직 N거래일이 안 지난 날. "
      + "저장된 확정 일봉(분할 조정, 배당 미반영) " + R[0].d + " ~ " + R[L].d + " 기준이며 1년 = 최근 252거래일. 지난 기록을 센 것일 뿐 앞으로의 방향이나 확률이 아니며, 매수·매도 추천이 아닙니다.");
  }
  window.paintChartPsr = paint;
  if (typeof window.paintChartMon === "function") { const prev = window.paintChartMon; window.paintChartMon = function () { try { prev(); } finally { try { paint(); } catch (e) { /* 이 칸이 실패해도 차트는 그대로 */ } } }; }
})();
