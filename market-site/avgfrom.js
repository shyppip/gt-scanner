// avgfrom.js — 차트 탭 "그날부터 거래된 평균 가격" 칸 (2026-12-25 개발 작업). 흔히 앵커드 VWAP(anchored VWAP)이라 부르는 셈이다.
// 고른 날부터 마지막 저장 일봉까지 거래된 가격을 거래량으로 가중해 평균한다: Σ(하루 대표 가격 × 거래량) ÷ Σ거래량, 하루 대표 가격 = (고가 + 저가 + 종가) ÷ 3.
// 분봉이 아니라 일봉으로 셈한 어림이다. 거래된 가격의 평균일 뿐, 지금 들고 있는 사람들의 평균 단가가 아니다(이미 판 사람도 들어 있다).
// 시작 날: 올해 첫 거래일 · 지난 실적 발표가 종가에 처음 반영된 날 · 지난 252거래일의 최고가 날 · 최저가 날 · 거래량이 가장 많던 날 · 직접 고른 날.
// 최고가 · 최저가 날은 지나고 나서야 알 수 있는 날이다. "이 가격 근처에서 멈춘다"는 말은 avfAfter 로 지난 기록을 세어 본다(아래). 예측 · 점수 · 순위 · 매수·매도 판단을 만들지 않는다.
// 2026-12-31 14:31: "장세를 나눠 보면" 표의 시장 장세를 SPY 200일선으로(volside.js vsdMktPick · nextday.js NXDS.spy, 못 읽으면 QQQ) + 표 아래 설명 한 줄.
// 커넥터를 부르지 않고 글자는 textContent 로만 넣는다. divview.js 바로 뒤에 불러온다. 검증 셈은 volside.js 의 vsdTest · vsdGrp · vsdReg, ATR 은 indicators.js 의 atrOf 를 그대로 부른다. avfRows · avfLine · avfStarts · avfSum 은 node 로 테스트할 수 있다.
// "실적 발표가 낀 날을 빼면"(2026-12-25): 결과 기간(그날 다음 날 ~ h 거래일 뒤) 안에 그 종목의 발표가 종가에 처음 반영되는 날이 있으면 뺀다. 새 셈법 없이 volside.js vsdEarn · sqzview.js sqzEarnMarks · sqzEarnSplit 을 부른다. 시작 날 · 평균 가격 · 자리는 빼기 전 그대로다.
const AVF_YEAR = 252, AVF_KINDS = [["ytd", "올해 첫날"], ["earn", "지난 실적"], ["hi", "1년 최고가"], ["lo", "1년 최저가"], ["vol", "거래량 최대"], ["day", "날짜 고르기"]];
const avfPick = v => (AVF_KINDS.some(k => k[0] === v) ? v : "ytd");
const avfRows = rows => (Array.isArray(rows) ? rows : []).filter(x => x && !x.live && typeof x.d === "string" && [x.h, x.l, x.c, x.v].every(v => isFinite(v) && v > 0));
// i 번째 날부터 날마다의 평균 가격 → 길이 R.length - i 의 배열
function avfLine(R, i) { let a = 0, b = 0; return R.slice(i).map(x => { a += (x.h + x.l + x.c) / 3 * x.v; b += x.v; return a / b; }); }
// 시작 날 후보 → {ytd, earn, hi, lo, vol, day} 자리 또는 null. earn = 실적 발표 목록(earn_days.json 의 days), day = 고른 날(그날이 휴장이면 다음 거래일)
// ytd 는 저장 기간이 해 바뀜을 포함할 때만(앞해 일봉이 있어야 "올해 첫 거래일"인지 안다). 같은 값이 여럿이면 가장 최근 날
function avfStarts(R, earn, day) {
  const n = R.length, o = { ytd: null, earn: null, hi: null, lo: null, vol: null, day: null }; if (!n) return o;
  const y = R[n - 1].d.slice(0, 4), j = R.findIndex(x => x.d.slice(0, 4) === y); if (j > 0) o.ytd = j;
  (Array.isArray(earn) ? earn : []).forEach(e => { if (!e || e.d < R[0].d) return; const i = R.findIndex(x => (e.when === "after" ? x.d > e.d : x.d >= e.d)); if (i > 0 && (o.earn == null || i > o.earn)) o.earn = i; });
  for (let i = Math.max(0, n - AVF_YEAR); i < n; i++) { if (o.hi == null || R[i].h >= R[o.hi].h) o.hi = i; if (o.lo == null || R[i].l <= R[o.lo].l) o.lo = i; if (o.vol == null || R[i].v >= R[o.vol].v) o.vol = i; }
  if (typeof day === "string" && day >= R[0].d) { const i = R.findIndex(x => x.d >= day); if (i >= 0) o.day = i; }
  return o;
}
// 발표는 났지만 저장 일봉에 아직 반영되지 않은 가장 이른 발표 날 또는 null(이때 "지난 실적"은 그 앞 발표에서 시작한다)
const avfWait = (R, earn) => (Array.isArray(earn) ? earn : []).filter(e => e && R.length && (e.when === "after" ? e.d >= R[R.length - 1].d : e.d > R[R.length - 1].d)).map(e => e.d).sort()[0] || null;
// 시작 자리 i → {i, d, n 거래일 수, avg 평균 가격, gap 종가와의 거리 %, above 종가가 그날의 평균보다 위였던 날 수, run 지금 쪽이 이어진 거래일 수, side 1|-1|0, L 날마다의 평균}
function avfSum(R, i) {
  if (i == null || !R[i]) return null; const L = avfLine(R, i), n = L.length, sg = k => Math.sign(R[i + k].c - L[k]), side = sg(n - 1); let run = 0; for (let k = n - 1; k >= 0 && sg(k) === side; k--) run++;
  return { i, d: R[i].d, n, avg: L[n - 1], gap: (R[i + n - 1].c / L[n - 1] - 1) * 100, above: L.filter((v, k) => sg(k) > 0).length, run, side, L };
}
// ── 평균 가격 가까이에 있던 날 뒤, 실제로 달랐나 (고정 규칙 7절) ──
// 날마다 t 일까지의 일봉 · t 일까지 종가에 반영된 발표만으로 시작 날을 다시 정한다(최고가 · 최저가 · 거래량 최대도 그날까지의 1년). 직접 고른 날은 결과를 알고 고른 날이라 검증하지 않는다.
// z: hi 평균 가격이 바로 아래(종가가 ATR 1배 안에서 위 또는 같음) · lo 바로 위 · fa 종가가 멀리 위 · fb 멀리 아래. 60일 · 5일 · ATR 1배는 결과를 보기 전에 정한 값 — 결과를 보고 바꾸지 말 것(고정 규칙 7-9).
const AVF_HS = [5, 20], AVF_MIN = 60, AVF_AGE = 5, AVF_NEAR = 1;
// → vsdTest 에 그대로 넣는 모양 [{s, t, d, e 결과가 나온 날, i 시작 자리, avg, z, r h 거래일 뒤 종가 등락 %, y 올랐으면 1}]
function avfAfter(rows, k, h, earn, s) {
  const R = avfRows(rows), A = atrOf(R), out = []; if (k === "day" || !AVF_KINDS.some(x => x[0] === k)) return out;
  const P = [0], Q = [0]; R.forEach((x, i) => { P.push(P[i] + (x.h + x.l + x.c) / 3 * x.v); Q.push(Q[i] + x.v); });
  for (let t = AVF_MIN; t + h < R.length; t++) {
    const i = avfStarts(R.slice(0, t + 1), earn, "")[k]; if (i == null || t - i < AVF_AGE || !(A[t] > 0)) continue;
    const avg = (P[t + 1] - P[i]) / (Q[t + 1] - Q[i]), c = R[t].c, near = Math.abs(c - avg) <= AVF_NEAR * A[t], r = (R[t + h].c / c - 1) * 100;
    out.push({ s: s || "", t, d: R[t].d, e: R[t + h].d, i, avg, z: near ? (c >= avg ? "hi" : "lo") : c > avg ? "fa" : "fb", r, y: r > 0 ? 1 : 0 });
  }
  return out;
}
if (typeof module !== "undefined") module.exports = { AVF_HS, AVF_MIN, AVF_AGE, avfAfter, AVF_YEAR, AVF_KINDS, avfPick, avfRows, avfLine, avfStarts, avfWait, avfSum };

if (typeof document !== "undefined" && typeof window !== "undefined") (function () {
  const KEY = "chart-avf", NS = "http://www.w3.org/2000/svg", B = "#chartAvf"; let kind = "ytd", day = "", h = 5; const TM = new Map(); const E = { st: "idle", j: null };
  const read = () => { try { kind = avfPick(localStorage.getItem(KEY)); } catch (e) { /* 처음 값으로 */ } }; read();
  // 실적 발표일은 처음 그릴 때 한 번 받고(earnmove.js 와 같이 씀), 받으면 이 칸만 다시 그린다
  function loadEarn() { if (E.st !== "idle") return; if (typeof window.emvDays !== "function") { E.st = "bad"; return; } E.st = "wait"; window.emvDays().then(j => { E.j = j; E.st = "ok"; }, () => { E.st = "bad"; }).then(() => { try { draw2(); } catch (e) { /* 다음에 그릴 때 */ } }); }
  const earnOf = s => { const it = E.j && Object.prototype.hasOwnProperty.call(E.j.items, s) ? E.j.items[s] : null; return it ? it.days : null; };
  const add = (to, tag, text, c) => { const x = document.createElement(tag); if (c) x.className = c; if (text != null) x.textContent = text; to.appendChild(x); return x; };
  const usd = v => "$" + v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }), ymd = d => d.slice(2).replace(/-/g, "/");
  const pct = v => { const t = Math.abs(v).toFixed(1); return (t === "0.0" ? "" : v > 0 ? "+" : "\u2212") + t + "%"; }, tone = v => "num " + (Math.abs(v) < 0.05 ? "" : v > 0 ? "up" : "down");
  const nameOf = k => AVF_KINDS.find(x => x[0] === k)[1], sideOf = x => (x.side > 0 ? "위" : x.side < 0 ? "아래" : "같음");
  const fromOf = k => (k === "day" ? "고른 날" : k === "ytd" || k === "earn" ? nameOf(k) : nameOf(k) + " 날");
  // 그 시작 날이 없을 때의 까닭
  const why = (k, s) => k === "ytd" ? "올해 첫 거래일이 저장된 기간 밖" : k === "earn" ? (E.st === "bad" ? "발표일 파일을 읽지 못함" : E.st !== "ok" ? "발표일 받는 중" : books[s] && books[s].type === "etf" ? "ETF 라 실적 발표 없음" : "저장된 기간에 아는 발표 없음") : k === "day" ? (day ? "그날 일봉 없음" : "날짜를 아직 안 고름") : "기록 없음";
  function make() {
    const st = document.createElement("style");
    st.textContent = B + "{align-items:stretch}" + B + " .avb{font-size:15px;color:var(--ink);font-weight:500}" + B + " .avh{font-size:13px;color:var(--ink);font-weight:600;margin-top:6px}" + B + " .avk{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}" + B + " .avk button{min-height:40px;padding:6px 4px;border:1px solid var(--line);border-radius:8px;background:var(--bg);color:var(--soft);font:inherit;font-size:13px;cursor:pointer}" + B + " .avk button[aria-pressed=\"true\"]{border-color:var(--ink);color:var(--ink);font-weight:700}"
      + B + " .avd{display:flex;align-items:center;gap:8px;font-size:13px;color:var(--soft)}" + B + " .avd input{min-height:40px;font-size:16px;padding:4px 8px;border:1px solid var(--line);border-radius:8px;background:var(--bg);color:var(--ink);min-width:0}" + B + " svg{display:block;width:100%;height:auto}" + B + " .avl{display:flex;justify-content:space-between;gap:8px;font-size:12.5px}"
      + B + " table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:13px}" + B + " th," + B + " td{padding:7px 2px;text-align:right;border-bottom:1px solid var(--line);font-weight:500;vertical-align:top;overflow-wrap:anywhere}" + B + " thead th{font-size:12px;color:var(--soft)}" + B + " tr[data-on] th," + B + " tr[data-on] td{color:var(--ink);font-weight:700}" + B + " tr[data-on] td.up{color:var(--up)}" + B + " tr[data-on] td.down{color:var(--down)}"
      + B + " .seg{align-self:flex-start;background:var(--bg);max-width:100%}" + B + " .seg button{min-height:40px;padding:6px 12px}" + B + " th:first-child{text-align:left;width:34%}" + B + " .ave th:first-child{width:25%}" + B + " td small," + B + " th small{display:block;font-family:var(--body);font-size:10.5px;font-weight:400;color:var(--muted);line-height:1.35}"
      + B + " th," + B + " td{word-break:keep-all}";   // 2026-12-26 17:52: 390px 에서 "바로 아래에 있|던 날" · "관심종목 합쳐|서"처럼 낱말 가운데서 줄이 꺾이던 것 → 띄어쓰기에서 꺾음(넘치면 overflow-wrap:anywhere 가 그대로 자름)
    document.head.appendChild(st);
    const box = document.createElement("section"); box.id = "chartAvf"; box.className = "cdd"; box.setAttribute("aria-label", "그날부터 거래된 평균 가격");
    box.addEventListener("click", e => { const v = e.target.closest("button[data-avh]"); if (v) { h = +v.dataset.avh === 20 ? 20 : 5; paint(); const f = box.querySelector('[data-avh="' + h + '"]'); if (f) f.focus({ preventScroll: true }); return; } const b = e.target.closest("button[data-avk]"); if (!b) return; kind = avfPick(b.dataset.avk); try { localStorage.setItem(KEY, kind); } catch (x) { /* 기억만 못 함 */ } draw2(); const f = box.querySelector('[data-avk="' + kind + '"]'); if (f) f.focus({ preventScroll: true }); });
    box.addEventListener("change", e => { if (e.target.id !== "avfDay") return; day = /^\d{4}-\d{2}-\d{2}$/.test(e.target.value) ? e.target.value : ""; draw2(); const f = document.getElementById("avfDay"); if (f) f.focus({ preventScroll: true }); });
    return box;
  }
  const table = (box, label, heads) => { const t = add(box, "table"); t.setAttribute("aria-label", label); const hr = add(add(t, "thead"), "tr"); heads.forEach(h => { add(hr, "th", h).scope = "col"; }); return add(t, "tbody"); };
  // 종가(실선)와 시작 날부터의 평균 가격(굵은 선). 시작 날보다 조금 앞부터 그린다
  function draw(to, R, X, sym) {
    const s0 = Math.max(0, X.i - Math.max(5, Math.round(X.n * 0.15))), A = R.slice(s0), n = A.length, W = 340, L = 46, Rr = 8, x = i => L + (W - L - Rr) * i / Math.max(1, n - 1), V = A.map(r => r.c).concat(X.L), hi = Math.max(...V), lo = Math.min(...V), y = q => 10 + 130 * (hi - q) / (hi - lo || 1);
    const s = document.createElementNS(NS, "svg"), el = (tag, at, text) => { const o = document.createElementNS(NS, tag); Object.keys(at).forEach(k => o.setAttribute(k, at[k])); if (text != null) o.textContent = text; s.appendChild(o); };
    s.setAttribute("viewBox", "0 0 " + W + " 150"); s.setAttribute("role", "img"); s.setAttribute("aria-label", sym + " 종가와 " + X.d + "부터 거래된 평균 가격");
    const $ = p => "$" + (p >= 1000 ? Math.round(p).toLocaleString("en-US") : p.toFixed(p >= 100 ? 0 : 1)); [hi, lo].forEach(v => el("text", { x: L - 4, y: y(v) + 3.5, "text-anchor": "end", "font-size": 10.5, fill: "var(--muted)" }, $(v)));
    const k = X.i - s0; el("line", { x1: x(k), x2: x(k), y1: 6, y2: 144, stroke: "var(--muted)", "stroke-dasharray": "3 3", "stroke-width": 1 });
    el("polyline", { points: A.map((r, i) => x(i).toFixed(1) + "," + y(r.c).toFixed(1)).join(" "), fill: "none", stroke: "var(--soft)", "stroke-width": 1.3, "stroke-linejoin": "round" });
    el("polyline", { points: X.L.map((v, i) => x(k + i).toFixed(1) + "," + y(v).toFixed(1)).join(" "), fill: "none", stroke: "var(--ink)", "stroke-width": 2.6, "stroke-linejoin": "round" });
    if (X.n === 1) el("circle", { cx: x(k), cy: y(X.avg), r: 3, fill: "var(--ink)" });
    to.appendChild(s); const f = add(to, "div", null, "avl"); add(f, "small", ymd(A[0].d)); add(f, "small", ymd(A[n - 1].d));
    add(to, "p", "가는 선 = 종가, 굵은 선 = " + ymd(X.d) + "(세로 점선)부터 거래된 평균 가격.", "cddq");
  }
  // 지난 기록으로 확인. 셈한 것은 종목 · 시작 날 · 기간 · 마지막 일봉마다 기억해, 종목을 바꿔도 다시 셈하지 않는다
  function after(box, sym, list) {
    if (typeof vsdTest !== "function" || typeof vsdReg !== "function" || typeof atrOf !== "function") return;
    // 장세 기준(2026-12-31 14:31): volside.js 와 같게 SPY 200일선. SPY 는 books 에 없어 nextday.js 가 읽은 data/SPY.csv(NXDS.spy), 못 읽으면 예전처럼 QQQ. 다 읽으면 이 칸을 다시 그림
    let spy = null; try { if (typeof NXDS !== "undefined" && NXDS) { if (typeof nxdSpyLoad === "function") nxdSpyLoad(paint); spy = Array.isArray(NXDS.spy) ? NXDS.spy : null; } } catch (e) { spy = null; }
    const mk = typeof vsdMktPick === "function" ? vsdMktPick(books, spy) : null, mkRows = mk ? mk.rows : (books.QQQ && books.QQQ.rows || []), mkSym = mk ? mk.sym : undefined, mkTag = mk ? mk.sym + ":" + mk.rows.length + ":" + mk.rows[mk.rows.length - 1].d : "-";
    add(box, "p", "이 가격 가까이에 있던 날 뒤, 실제로 달랐나", "avh").id = "avfTest";
    if (kind === "day") { add(box, "p", "직접 고른 날은 이미 지난 차트를 보고 고른 날이라 검증하지 않습니다. 위에서 다른 시작 날을 고르면 볼 수 있습니다."); return; }
    if (kind === "earn" && E.st !== "ok") { add(box, "p", E.st === "bad" ? "실적 발표일 파일을 읽지 못해 확인하지 못했습니다. 페이지를 다시 열어 주세요." : "실적 발표일을 받는 중입니다.", "cddw"); return; }
    const NM = 10, r0 = v => Math.round(v * 100) + "%", pp = v => (v > 0 ? "+" : v < 0 ? "\u2212" : "") + Math.abs(v * 100).toFixed(1) + "%p", syms = list.includes(sym) ? list : [sym].concat(list);
    const keyOf = s => { const L = books[s].rows[0], M = books[s].rows[books[s].rows.length - 1]; return [s, kind, h, books[s].rows.length, L && L.d, L && L.c, M && M.d, M && M.c, !!E.j].join(":"); }, once = (k, f) => { if (!TM.has(k)) { if (TM.size > 200) TM.clear(); TM.set(k, f()); } return TM.get(k); };
    const daysOf = s => once("d" + keyOf(s), () => avfAfter(books[s].rows, kind, h, earnOf(s), s)), full = g => Object.assign(vsdTest(g, h), { fa: vsdGrp(g.filter(x => x.z === "fa"), h), fb: vsdGrp(g.filter(x => x.z === "fb"), h) });
    const mine = daysOf(sym), used = syms.filter(s => daysOf(s).length), me = mine.length ? once("m" + keyOf(sym), () => full(mine)) : null;
    const all = used.length > 1 ? once("a" + mkTag + "|" + used.map(keyOf).join("|"), () => { const g = [].concat(...used.map(daysOf)); return { T: full(g), reg: vsdReg(g, s => books[s].rows, mkRows, h, mkSym) }; }) : null;
    const g = add(box, "div", null, "seg"); g.setAttribute("role", "group"); g.setAttribute("aria-label", "뒤로 볼 기간"); AVF_HS.forEach(v => { const x = add(g, "button", v + "거래일 뒤"); x.type = "button"; x.dataset.avh = String(v); x.setAttribute("aria-pressed", String(v === h)); });
    if (!me && !all) { add(box, "p", "셀 수 있는 날이 없어 확인할 수 없습니다(표본 부족).", "cddw"); return; }
    add(box, "p", "흔히 이 가격이 바로 아래에 있으면 받쳐 주고, 바로 위에 있으면 막는다고들 합니다. 그 말이 맞다면 바로 아래에 있던 날 뒤가 더 자주 올랐어야 합니다.");
    const verdict = (who, X) => { if (X.word === "few") return who + ": 서로 겹치지 않는 시기가 바로 아래에 있던 쪽 " + X.hi.ds + "번 · 바로 위에 있던 쪽 " + X.lo.ds + "번뿐이라 차이를 말할 수 없습니다(표본 부족).";
      return who + ": " + h + "거래일 뒤 오른 비율이 평균 가격이 바로 아래에 있던 날 " + r0(X.hi.up) + ", 바로 위에 있던 날 " + r0(X.lo.up) + "입니다. 아래 \u2212 위 " + pp(X.gap) + " (95% 구간 " + pp(X.ci[0]) + " ~ " + pp(X.ci[1]) + "). "
        + (X.word === "none" ? "구간에 0이 들어 있어 차이가 있다고 말할 수 없습니다." : X.word === "flip" ? "앞 절반과 뒤 절반의 기록이 같은 쪽이 아니어서 믿기 어렵습니다." : "이 기록에서는 " + (X.gap > 0 ? "바로 아래에 있던 날 뒤가" : "흔한 말과 반대로 바로 위에 있던 날 뒤가") + " 더 자주 올랐습니다. 앞으로도 그렇다는 뜻은 아닙니다.")
        + (X.front != null && X.back != null ? " 앞 절반 " + pp(X.front) + ", 뒤 절반 " + pp(X.back) + "." : ""); };
    if (all) add(box, "p", verdict("관심종목 " + used.length + "개", all.T)); if (me) add(box, "p", verdict(sym, me)); else add(box, "p", sym + ": 셀 수 있는 날이 없습니다(" + (kind === "earn" && books[sym].type === "etf" ? "ETF 라 실적 발표 없음" : "표본 부족") + ").", "cddw");
    const cols = [[sym, me]].concat(all ? [["관심종목 " + used.length + "개", all.T]] : []), tb = table(box, nameOf(kind) + "부터의 평균 가격 가까이에 있던 날 " + h + "거래일 뒤 오른 비율", ["평균 가격의 자리"].concat(cols.map(c => c[0])));
    [["hi", "바로 아래에 있음", "종가가 살짝 위"], ["lo", "바로 위에 있음", "종가가 살짝 아래"], ["fa", "멀리 아래에 있음", "종가가 한참 위"], ["fb", "멀리 위에 있음", "종가가 한참 아래"], ["all", "모든 날", "견줄 기준"]].forEach(([z, a, c]) => { const tr = add(tb, "tr"), th = add(tr, "th", a); th.scope = "row"; add(th, "small", c);
      cols.forEach(([, X]) => { const G = X && X[z], td = add(tr, "td", G && G.n ? r0(G.up) : "\u2013", "num"); if (!G || !G.n) return; add(td, "small", G.n.toLocaleString("en-US") + "일"); add(td, "small", "가운데 값 " + pct(G.med)); add(td, "small", "안 겹치게 " + G.an + "번"); add(td, "small", G.ds < NM ? "표본 부족" : r0(G.aup) + (G.ci ? " (" + r0(G.ci[0]) + "~" + r0(G.ci[1]) + ")" : "")); }); });
    try { earnPart(box, sym, me, all, mine, used, daysOf, keyOf, once, verdict); } catch (e) { add(box, "p", "실적 발표를 빼고 다시 세다 오류가 나서 이 부분은 보이지 않습니다.", "cddw"); }
    if (all) { add(box, "p", "장세를 나눠 보면 (관심종목 합쳐서)", "avh"); const b2 = table(box, "장세별로 오른 비율", ["그날 장세", "바로 아래에 있던 날", "바로 위에 있던 날"]);
      all.reg.forEach(x => { const tr = add(b2, "tr"); add(tr, "th", x.k).scope = "row"; [x.hi, x.lo].forEach(G => { const few = !G.n || G.ds < NM, td = add(tr, "td", few ? "표본 부족" : r0(G.up), few ? "" : "num"); add(td, "small", G.n.toLocaleString("en-US") + "일 · 시기 " + G.ds + "번"); }); });
      add(box, "small", "시장 장세 = 그날 " + (mkSym === "SPY" ? "SPY(S&P 500 추종 ETF, 저장 일봉)" : "QQQ(나스닥 100 추종 ETF — SPY 저장 일봉(data/SPY.csv)을 아직 못 읽어 대신 씀)") + " 종가가 그날까지 200거래일 평균보다 위인지 · 아래인지(그날까지의 자료만). 200거래일이 안 되는 앞쪽 날은 위 · 아래 어디에도 넣지 않았습니다. 흔들림 = 그 종목 최근 20거래일 변동성이 그 앞 날들의 가운데 값보다 큰지 · 작은지.", "cddq"); }
    const X = all ? all.T : me; add(box, "small", ymd(X.d0) + " ~ " + ymd(X.d1) + "의 날마다, 그날까지의 일봉과 발표만으로 시작 날과 평균 가격을 다시 셈하고 그 " + h + "거래일 뒤 종가를 봤습니다. 바로 = 종가와의 거리가 그날 ATR 14(하루 폭) 1배 안. 시작 날에서 " + AVF_AGE + "거래일이 안 지난 날은 뺐습니다. 이 기준은 결과를 보기 전에 정했습니다. 관심종목은 같은 날 함께 움직이는 일이 많아 합쳐도 서로 독립이 아닙니다. 안 겹치게 = 종목마다 결과 기간이 겹치지 않게 고른 날, 시기 = 종목이 달라도 같은 때는 한 번으로 센 수(" + NM + "번이 안 되면 표본 부족). 95% 구간은 날짜를 " + h + "일씩 묶어 1,000번 다시 뽑은 값입니다. 시작 날과 기간을 바꿔 가며 여러 번 보면 우연히 차이가 나 보이는 때가 생깁니다. 지금 고른 관심종목의 기록이라 다른 종목에도 맞는다고 볼 수 없습니다.");
  }
  // 발표 자리(avfAfter 의 t 와 같은 avfRows 순서). ETF 는 자기 발표가 없어 빈 목록, 발표일을 모으지 않은 주식은 null(셈에서 뺌)
  const marksOf = s => { const d = earnOf(s); return d ? sqzEarnMarks(d, avfRows(books[s].rows)) : books[s].type === "etf" ? [] : null; };
  // 실적 발표가 낀 날을 빼고 같은 검증을 한 번 더(stopzone.js · divview.js 의 같은 칸과 짝)
  function earnPart(box, sym, me, all, mine, used, daysOf, keyOf, once, verdict) {
    if (typeof vsdEarn !== "function" || typeof sqzEarnSplit !== "function" || typeof sqzEarnMarks !== "function" || E.st === "wait" || E.st === "idle") return;
    const head = () => { add(box, "p", "실적 발표가 낀 날을 빼면", "avh").id = "avfEarn"; };
    if (E.st !== "ok") { head(); add(box, "p", "실적 발표일 파일(data/earn_days.json)을 읽지 못해 나눠 보지 못했습니다. 페이지를 다시 열어 주세요.", "cddw"); return; }
    const mineY = me ? once("x" + keyOf(sym), () => vsdEarn(mine, sqzEarnSplit, marksOf, h)) : null, Y = all ? once("y" + used.map(keyOf).join("|"), () => vsdEarn([].concat(...used.map(daysOf)), sqzEarnSplit, marksOf, h)) : mineY;
    if (!Y) return;   // ETF 만 있거나 발표일을 아는 종목이 없음
    const NM = 10, r0 = v => Math.round(v * 100) + "%", pp = v => (v > 0 ? "+" : v < 0 ? "\u2212" : "") + Math.abs(v * 100).toFixed(1) + "%p", who = all ? "관심종목 합쳐서" : sym, O = Y.out;
    const edge = X => (X.word === "yes" && Math.min(Math.abs(X.ci[0]), Math.abs(X.ci[1])) < 0.02 ? " 구간 끝이 0에 아주 가까워, 다시 뽑으면 0이 들어갈 수도 있습니다." : "");
    head(); add(box, "p", "실적 발표가 나오면 주가가 평균 가격과 상관없이 크게 움직이기도 합니다. 그래서 뒤 " + h + "거래일 안에 발표가 낀 날을 빼고 다시 셌습니다.");
    add(box, "p", verdict(who + "(발표 뺌)", O) + edge(O) + (Y.raw.gap == null ? "" : " 빼기 전에는 아래 \u2212 위가 " + pp(Y.raw.gap) + "였습니다."));
    if (all && mineY) add(box, "p", verdict(sym + "(발표 뺌)", mineY.out) + edge(mineY.out));
    const tb = table(box, "실적 발표가 낀 날을 빼기 전과 뺀 뒤, " + h + "거래일 뒤 오른 비율", [who, "바로 아래에 있던 날", "바로 위에 있던 날", "모든 날"]); tb.parentNode.className = "ave";
    [["빼기 전", Y.raw], ["발표 뺌", O], ["발표 낀 날만", Y.inn]].forEach(([t, X]) => { const tr = add(tb, "tr"), th = add(tr, "th", t); th.scope = "row"; if (X === O) tr.dataset.on = "1";
      ["hi", "lo", "all"].forEach(z => { const G = X[z], few = !G.n || G.ds < NM, td = add(tr, "td", !G.n ? "없음" : few ? "표본 부족" : r0(G.up), few ? "" : "num"); if (G.n) { add(td, "small", G.n.toLocaleString("en-US") + "일"); add(td, "small", "시기 " + G.ds + "번"); } }); });
    add(box, "p", "빼기 전과 뺀 뒤의 차이가 우연인지는 셈하지 않아 \"발표 때문\"이라고 말할 수 없습니다.", "cddq");
    add(box, "p", "마감 뒤에 나온 발표는 다음 거래일에 반영된 것으로 봅니다. 뺀 것은 뒤 기간뿐이라 시작 날과 평균 가격은 그대로입니다. ETF 는 자기 발표가 없어 빼는 날이 없습니다."
      + (Y.no.length ? " 발표일을 모으지 않은 " + Y.no.join(" · ") + "는 이 표에서 뺐습니다." : "") + " 발표일: SEC 8-K 접수 시각(" + (E.j.collected_at_kst || "시각 미확인") + " 한국시간 확인).", "cddq");
  }
  function paint() {
    if (typeof books === "undefined" || typeof state === "undefined") return;
    const prevEl = ["chartDvw", "chartStz", "chartSqz", "chartVsd", "chartTrl", "chartFlp", "chartFee", "chartDcl", "chartVsp", "chartDd"].map(i => document.getElementById(i)).find(Boolean); if (!prevEl || !prevEl.parentNode) return;
    loadEarn();
    const box = document.getElementById("chartAvf") || make(); if (prevEl.nextElementSibling !== box) prevEl.after(box);
    const sym = state.sym, b = sym ? books[sym] : null; if (!b || !b.rows) { box.hidden = true; box.textContent = ""; return; }
    box.hidden = false; box.textContent = ""; add(box, "b", "그날부터 거래된 평균 가격 · " + sym);
    const R = avfRows(b.rows); if (R.length < 2) { add(box, "p", "저장 일봉이 모자라 셈하지 않았습니다.", "cddw"); return; }
    const S = avfStarts(R, earnOf(sym), day), X = avfSum(R, S[kind]), last = R[R.length - 1];
    if (X) add(box, "p", ymd(X.d) + "부터 거래된 평균 가격은 " + usd(X.avg) + " 입니다. " + ymd(last.d) + " 종가 " + usd(last.c) + " 는 " + (X.side ? "그보다 " + pct(X.gap).replace(/^[+\u2212]/, "") + " " + (X.side > 0 ? "높습니다." : "낮습니다.") : "그 값과 같습니다."), "avb");
    else add(box, "p", nameOf(kind) + ": " + why(kind, sym) + ".", "avb");
    add(box, "p", "시작할 날을 고르면 그날부터 마지막 저장 일봉까지 거래된 가격을 거래량으로 가중해 평균합니다. 거래가 많았던 가격일수록 크게 칩니다. 흔히 앵커드 VWAP 이라 부릅니다.");
    const g = add(box, "div", null, "avk"); g.setAttribute("role", "group"); g.setAttribute("aria-label", "시작할 날"); AVF_KINDS.forEach(([k, t]) => { const q = add(g, "button", t); q.type = "button"; q.dataset.avk = k; q.setAttribute("aria-pressed", String(k === kind)); });
    if (kind === "day") { const l = add(box, "label", "시작 날짜", "avd"), i = add(l, "input"); i.type = "date"; i.id = "avfDay"; i.min = R[0].d; i.max = last.d; i.value = day; add(box, "p", "쉬는 날을 고르면 그 다음 거래일부터 셉니다. 고른 날짜는 이 화면을 닫으면 지워집니다.", "cddq"); }
    if (X) { draw(box, R, X, sym);
      add(box, "p", X.n + "거래일 가운데 " + X.above + "일은 종가가 그날까지의 평균보다 위에서 끝났습니다. " + (X.side ? "마지막 종가까지 " + X.run + "거래일째 " + sideOf(X) + "입니다." : ""));
      add(box, "p", "이 선은 위 실시간 차트 아래 \"그날부터 평균 가격\"의 \"차트에 보이기\"로 차트 위에 겹쳐 볼 수 있습니다.", "cddq"); }
    const late = avfWait(R, earnOf(sym)); if (late && kind === "earn") add(box, "p", ymd(late) + " 에 나온 새 발표는 저장 일봉에 아직 반영되지 않아, 그 앞 발표부터 셌습니다.", "cddw");
    add(box, "p", sym + " 의 시작 날마다", "avh"); const tb = table(box, sym + " 의 시작 날마다 거래된 평균 가격과 종가까지의 거리", ["시작한 날", "평균 가격", "종가는"]);
    AVF_KINDS.forEach(([k, t]) => { if (k === "day" && !day) return; const x = avfSum(R, S[k]), tr = add(tb, "tr"), th = add(tr, "th", t); th.scope = "row"; if (k === kind) tr.dataset.on = "1"; if (!x) { const td = add(tr, "td", why(k, sym)); td.colSpan = 2; return; }
      add(th, "small", ymd(x.d)); add(add(tr, "td", usd(x.avg), "num"), "small", x.n + "거래일"); add(add(tr, "td", pct(x.gap), tone(x.gap)), "small", x.side ? x.run + "거래일째 " + sideOf(x) : "같음"); });
    const list = typeof stripOrder === "function" ? stripOrder().filter(s => books[s] && books[s].rows) : [];
    if (list.length > 1 && !(kind === "day" && !day)) { add(box, "p", "내 관심종목은 (" + fromOf(kind) + "부터)", "avh"); const t2 = table(box, "관심종목마다 " + fromOf(kind) + "부터 거래된 평균 가격과 종가까지의 거리", ["종목", "평균 가격", "종가는"]);
      list.forEach(s => { const Q = avfRows(books[s].rows), tr = add(t2, "tr"), th = add(tr, "th", s); th.scope = "row"; if (s === sym) tr.dataset.on = "1"; const x = Q.length > 1 ? avfSum(Q, avfStarts(Q, earnOf(s), day)[kind]) : null; if (!x) { const td = add(tr, "td", Q.length > 1 ? why(kind, s) : "기록 부족"); td.colSpan = 2; return; }
        add(th, "small", ymd(x.d) + "부터"); if (kind === "earn" && avfWait(Q, earnOf(s))) add(th, "small", "새 발표 반영 전"); const e = Q[Q.length - 1]; if (e.d !== last.d) add(th, "small", ymd(e.d) + " 종가 기준"); add(add(tr, "td", usd(x.avg), "num"), "small", x.n + "거래일"); add(add(tr, "td", pct(x.gap), tone(x.gap)), "small", x.side ? x.run + "거래일째 " + sideOf(x) : "같음"); });
      add(box, "p", "관심종목 목록 순서 그대로이며 순위가 아닙니다.", "cddq"); const go = add(box, "button", "비교 탭에서 시작 날 5가지를 한 표로 보기", "wbtn"); go.type = "button"; go.id = "chartAvfGo"; }   // 누르면 avgcmp.js 가 연다(2026-12-25)
    add(box, "p", "거래된 가격의 평균이지, 지금 들고 있는 사람들의 평균 단가가 아닙니다. 이미 판 사람의 거래도 들어 있습니다.", "cddw");
    try { after(box, sym, list); } catch (e) { add(box, "p", "지난 기록을 확인하다 오류가 나서 이 부분은 보이지 않습니다.", "cddw"); }
    add(box, "small", "하루 대표 가격 = (고가 + 저가 + 종가) ÷ 3 으로 셈한 어림이라, 체결마다 셈한 값과 조금 다릅니다. 1년 = 지난 " + AVF_YEAR + "거래일(저장된 기간이 더 짧으면 그만큼)이고 최고가 · 최저가는 장중 가격입니다. 최고가 · 최저가 날은 지나고 나서야 알 수 있는 날입니다. 지난 실적 = 발표가 종가에 처음 반영된 거래일(SEC 8-K 접수 시각 기준). 저장된 확정 일봉(분할 조정, 배당 미반영) " + last.d + " 종가까지이며 지금 가격은 넣지 않았습니다. 지난 기록을 셈한 것일 뿐 예측이나 매수·매도 추천이 아닙니다.");
  }
  // 실시간 차트의 선(avgline.js)이 쓰는 길: 같은 셈 · 같은 시작 날을 넘기고, 시작 날을 바꾸면 이 칸도 함께 바꾼다
  window.avfGive = sym => { const b = typeof books !== "undefined" ? books[sym] : null; if (!b || !b.rows) return null; loadEarn(); const R = avfRows(b.rows); if (R.length < 2) return null; const X = avfSum(R, avfStarts(R, earnOf(sym), day)[kind]); return { R, X, kind, day, why: X ? "" : nameOf(kind) + ": " + why(kind, sym), late: kind === "earn" ? avfWait(R, earnOf(sym)) : null }; };
  window.avfSet = k => { kind = avfPick(k); try { localStorage.setItem(KEY, kind); } catch (x) { /* 기억만 못 함 */ } draw2(); };
  const draw2 = () => { try { paint(); } finally { if (typeof window.avlFresh === "function") window.avlFresh(); } };
  window.paintChartAvf = paint;
  addEventListener("storage", e => { if (e.key !== null && e.key !== KEY) return; read(); const box = document.getElementById("chartAvf"); if (box && !box.hidden) { try { draw2(); } catch (x) { /* 다음에 그릴 때 */ } } });   // 백업 되살리기
  if (typeof window.paintChartMon === "function") { const prev = window.paintChartMon; window.paintChartMon = function () { try { prev(); } finally { try { paint(); } catch (e) { /* 이 칸이 실패해도 차트는 그대로 */ } } }; }
})();
