// sqzview.js — 차트 탭 "잠잠했던 뒤, 크게 움직였나" 칸 (2026-12-25 개발 작업).
// "볼린저 밴드가 좁아지면 곧 크게 움직인다"는 흔한 말을 이 종목과 관심종목의 지난 기록에 대 본다. 지금 밴드 폭이 지난 1년 가운데 어디쯤이고 며칠째 좁은지도 보인다.
// 밴드 폭 % = (상단 − 하단) ÷ 20일 평균 — bandzone.js bdzBands 의 w 그대로다(따로 셈하지 않는다).
// 고정 규칙 7절: 날짜 t 의 좁음 · 넓음과 "평소 폭"은 t 일까지 끝난 자료만으로 정한다. 기준 4분의 1은 결과를 보기 전에 정한 값 — 결과를 보고 바꾸지 말 것.
// "평소 폭" = 그날까지 결과가 이미 나온 앞선 60 ~ 251일의 h 거래일 등락 크기(부호 뺀 값)의 가운데 값. 종목마다 흔들리는 크기가 달라 이것으로 나눠야 합쳐 볼 수 있다.
// 2026-12-31 14:31: "장세를 나눠 보면" 표의 시장 장세를 SPY 200일선으로(volside.js vsdMktPick · nextday.js NXDS.spy, 못 읽으면 QQQ) + 표 아래 설명 한 줄.
// 검증 셈(겹치지 않는 표본 · 시기 수 · 윌슨 · 블록 부트스트랩 · 앞뒤 절반 · 장세)은 volside.js 의 vsdTest · vsdReg 를 그대로 부른다 → 그 함수들을 바꾸면 이 칸도 함께 바뀐다.
// 크기만 본다 — 방향 신호 · 확률 예측 · 점수 · 순위 · 매수·매도 판단을 만들지 않는다. 커넥터를 부르지 않고 글자는 textContent 로만 넣는다.
// "실적 발표가 낀 때를 빼면": 결과 기간(그날 다음 날 ~ h 거래일 뒤) 안에 그 종목의 실적 발표가 종가에 처음 반영되는 날이 있으면 뺀다. 발표일은 earnmove.js 의 window.emvDays(data/earn_days.json)를 같이 쓴다. 폭의 위치 · 평소 크기는 그대로 둔다.
// volside.js 바로 뒤에 불러온다. sqzEarnMarks · sqzEarnIn · sqzEarnSplit · sqzPos · sqzNow · sqzAfter · sqzDir · sqzRuns 는 node 로 테스트할 수 있다(bdzRows · bdzBands · vsdMed 가 전역에 있어야 한다).
const SQZ_HS = [5, 20], SQZ_CUT = 4, SQZ_YEAR = 252, SQZ_MIN = 60;
const sqzPick = v => (SQZ_HS.includes(+v) ? +v : 5);
// 날마다의 밴드 폭 배열 W(없으면 null) → i 번째 날의 폭이 "그 앞" 최근 251거래일(적어도 60일) 가운데 어디쯤인지 {m 견준 날 수, k 더 좁았던 날 수, pos, z} 또는 null
// z: 아래 4분의 1 lo(좁음), 위 4분의 1 hi(넓음), 아니면 mid. 경계인 날이 소수 반올림으로 빠지지 않게 정수로 견준다
function sqzPos(W, i) {
  if (W[i] == null) return null; let m = 0, k = 0; for (let j = Math.max(0, i - SQZ_YEAR + 1); j < i; j++) if (W[j] != null) { m++; if (W[j] < W[i]) k++; }
  return m < SQZ_MIN ? null : { m, k, pos: k / m, z: k * SQZ_CUT <= m ? "lo" : k * SQZ_CUT >= m * (SQZ_CUT - 1) ? "hi" : "mid" };
}
const sqzWidths = R => bdzBands(R).map(b => (b ? b.w : null));
// 마지막 날의 모습 → {R, w 폭 %, p(sqzPos 또는 null), run 지금 구간(z)에 이어서 머문 거래일 수, open 셀 수 있는 첫날부터 줄곧이면 true, hist [{d, w}] 최근 252일} 또는 null
function sqzNow(rows) {
  const R = bdzRows(rows), W = sqzWidths(R), L = R.length - 1; if (L < 0 || W[L] == null) return null;
  const p = sqzPos(W, L); let run = 0, open = false; if (p) for (let i = L; i >= 0; i--) { const q = sqzPos(W, i); if (!q) { open = true; break; } if (q.z !== p.z) break; run++; }
  const hist = []; for (let i = Math.max(0, L - SQZ_YEAR + 1); i <= L; i++) if (W[i] != null) hist.push({ d: R[i].d, w: W[i] });
  return { R, w: W[L], p, run, open, hist };
}
// 날마다: 그날 폭의 위치 z 와 h 거래일 뒤 등락 크기. base = 그날까지 결과가 나온 앞선 등락 크기의 가운데 값, r = 크기 ÷ base(평소의 몇 배), y = 평소보다 컸으면 1, g = 부호 있는 등락 %
// 결과가 아직 안 나온 날 · 견줄 날이 60일이 안 되는 날은 뺀다 → [{s, t, d, e, z, g, a, base, r, y}]
function sqzAfter(rows, h, s) {
  const R = bdzRows(rows), W = sqzWidths(R), G = R.map((x, i) => (i + h < R.length ? (R[i + h].c / x.c - 1) * 100 : null)), out = [];
  // past = 최근 1년의 앞선 등락 크기를 줄 세운 목록. 날마다 새로 줄 세우지 않고 새 날을 끼워 넣고 1년이 지난 날을 뺀다. 가운데 값은 vsdMed 와 같다(2026-12-25 속도 개선)
  const past = [], at = v => { let a = 0, b = past.length; while (a < b) { const c = (a + b) >> 1; if (past[c] < v) a = c + 1; else b = c; } return a; };
  for (let i = 0; i + h < R.length; i++) {
    if (i >= h) { const v = Math.abs(G[i - h]); past.splice(at(v), 0, v); }   // j + h <= i: 결과가 그날까지 이미 나온 것만
    if (i >= SQZ_YEAR && i - SQZ_YEAR + h <= i - 1) past.splice(at(Math.abs(G[i - SQZ_YEAR])), 1);
    const p = sqzPos(W, i); if (!p) continue; const m = past.length;
    if (m < SQZ_MIN) continue; const base = m % 2 ? past[(m - 1) / 2] : (past[m / 2 - 1] + past[m / 2]) / 2, a = Math.abs(G[i]); if (!(base > 0)) continue;
    out.push({ s: s || "", t: i, d: R[i].d, e: R[i + h].d, z: p.z, g: G[i], a, base, r: a / base, y: a > base ? 1 : 0 });
  }
  return out;
}
// 좁았던 날 뒤 오른 비율과 모든 날 뒤 오른 비율(방향도 알려 주는지 보려고) → {n, up, ds 시기 수, all}
function sqzDir(res) { const L = res.filter(x => x.z === "lo"), u = a => (a.length ? a.filter(x => x.g > 0).length / a.length : null); return { n: L.length, up: u(L), ds: vsdTimes(L), all: u(res) }; }
// 좁았던 날이 이어진 묶음(최근 것이 앞) → [{d0, d1, n 거래일 수, g 첫날부터 h 거래일 뒤 등락 %(아직이면 null), r 평소의 몇 배(없으면 null), live 마지막 날까지 이어지는 중}]
function sqzRuns(rows, h) {
  const R = bdzRows(rows), W = sqzWidths(R), by = new Map(sqzAfter(rows, h).map(x => [x.t, x])), out = []; let c = null;
  for (let i = 0; i < R.length; i++) { const p = sqzPos(W, i); if (p && p.z === "lo") { if (c && c.b === i - 1) { c.b = i; c.n++; } else out.push(c = { a: i, b: i, n: 1 }); } }
  return out.map(x => ({ d0: R[x.a].d, d1: R[x.b].d, n: x.n, g: x.a + h < R.length ? (R[x.a + h].c / R[x.a].c - 1) * 100 : null, r: by.has(x.a) ? by.get(x.a).r : null, live: x.b === R.length - 1 })).reverse();
}
// 실적 발표가 종가에 처음 반영되는 날의 자리(bdzRows 순서). 마감 뒤 발표 = 발표일 다음 거래일, 개장 전 · 장중 = 발표일(쉬는 날이면 그다음 거래일). 저장 일봉 밖이면 없음
function sqzEarnMarks(days, rows) {
  const R = bdzRows(rows), out = []; (Array.isArray(days) ? days : []).forEach(e => { if (!R.length || e.d < R[0].d) return; const i = R.findIndex(x => (e.when === "after" ? x.d > e.d : x.d >= e.d)); if (i > 0) out.push(i); }); return out.sort((a, b) => a - b);
}
const sqzEarnIn = (marks, t, h) => marks.some(m => m > t && m <= t + h);
// res = sqzAfter 를 모은 것, marksOf(s) = 그 종목의 자리 배열(ETF 는 빈 배열, 발표일을 모르면 null) → {known 발표일을 아는 종목만, out 발표가 끼지 않은 것, inn 발표가 낀 것, no [발표일을 모르는 종목]}
function sqzEarnSplit(res, marksOf, h) {
  const M = {}, K = {}; [...new Set(res.map(x => x.s))].forEach(s => { M[s] = marksOf(s); if (!M[s]) K[s] = 1; });
  const known = res.filter(x => M[x.s]), hit = x => sqzEarnIn(M[x.s], x.t, h); return { known, out: known.filter(x => !hit(x)), inn: known.filter(hit), no: Object.keys(K) };
}
if (typeof module !== "undefined") module.exports = { sqzEarnMarks, sqzEarnIn, sqzEarnSplit, SQZ_HS, SQZ_CUT, SQZ_MIN, sqzPick, sqzPos, sqzWidths, sqzNow, sqzAfter, sqzDir, sqzRuns };

if (typeof document !== "undefined" && typeof window !== "undefined") (function () {
  const KEY = "chart-sqz", NS = "http://www.w3.org/2000/svg", NMIN = 10; let h = 5; const keep = vsdCache(36); const E = { st: "idle", j: null };
  // 실적 발표일은 처음 그릴 때 한 번 받고, 받으면 이 칸만 다시 그린다. 실패하면 그렇다고 적는다
  function loadEarn() { if (E.st !== "idle") return; if (typeof window.emvDays !== "function") { E.st = "bad"; return; } E.st = "wait"; window.emvDays().then(j => { E.j = j; E.st = "ok"; }, () => { E.st = "bad"; }).then(() => { try { paint(); } catch (e) { /* 다음에 그릴 때 */ } }); }
  const marksOf = s => { if (!E.j) return null; const it = Object.prototype.hasOwnProperty.call(E.j.items, s) ? E.j.items[s] : null; return it ? sqzEarnMarks(it.days, books[s].rows) : books[s].type === "etf" ? [] : null; };
  const read = () => { try { h = sqzPick(localStorage.getItem(KEY)); } catch (e) { /* 처음 값으로 */ } }; read();
  const add = (to, tag, text, c) => { const x = document.createElement(tag); if (c) x.className = c; if (text != null) x.textContent = text; to.appendChild(x); return x; };
  const pct = v => { const t = Math.abs(v).toFixed(1); return (t === "0.0" ? "" : v > 0 ? "+" : "\u2212") + t + "%"; }, tone = v => "num " + (Math.abs(v) < 0.05 ? "" : v > 0 ? "up" : "down");
  const ymd = d => d.slice(2).replace(/-/g, "/"), wd = v => v.toFixed(1) + "%", r0 = v => Math.round(v * 100) + "%", pp = v => (v > 0 ? "+" : v < 0 ? "\u2212" : "") + Math.abs(v * 100).toFixed(1) + "%p", x1 = v => v.toFixed(1) + "배";
  const NAME = { lo: "좁음", mid: "보통", hi: "넓음" };
  function make() {
    const st = document.createElement("style"), B = "#chartSqz";
    st.textContent = B + "{align-items:stretch}" + B + " .sqbig{font-size:15px;color:var(--ink);font-weight:500}" + B + " .sqh{font-size:13px;color:var(--ink);font-weight:600;margin-top:6px}" + B + " .seg{align-self:flex-start;background:var(--bg);max-width:100%}" + B + " .seg button{min-height:40px;padding:6px 12px}"
      + B + " .sqlg{display:flex;justify-content:space-between;gap:8px;font-size:12.5px}" + B + " svg{display:block;width:100%;height:auto}" + B + " table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:13px}" + B + " th," + B + " td{padding:7px 2px;text-align:right;border-bottom:1px solid var(--line);font-weight:500;vertical-align:top;overflow-wrap:anywhere}"
      + B + " thead th{font-size:12px;color:var(--soft)}" + B + " tr[data-on] th{color:var(--ink);font-weight:700}" + B + " th:first-child{text-align:left;width:27%}" + B + " td small," + B + " th small{display:block;font-family:var(--body);font-size:10.5px;font-weight:400;color:var(--muted);line-height:1.35}";
    document.head.appendChild(st);
    const box = document.createElement("section"); box.id = "chartSqz"; box.className = "cdd"; box.setAttribute("aria-label", "잠잠했던 뒤, 크게 움직였나");
    box.addEventListener("click", e => { const k = e.target.closest("button[data-sqzh]"); if (!k) return; h = sqzPick(k.dataset.sqzh); try { localStorage.setItem(KEY, String(h)); } catch (x) { /* 기억만 못 함 */ } paint(); const f = box.querySelector('[data-sqzh="' + h + '"]'); if (f) f.focus({ preventScroll: true }); });
    return box;
  }
  const table = (box, label, heads) => { const t = add(box, "table"); t.setAttribute("aria-label", label); const hr = add(add(t, "thead"), "tr"); heads.forEach(([a, c]) => { const x = add(hr, "th", a); x.scope = "col"; if (c) add(x, "small", c); }); return add(t, "tbody"); };
  // 지난 1년 밴드 폭 선. 점선 = 지금 폭
  function line(to, T) {
    const W = 340, H = 96, L = 34, Rr = 6, P = 10, A = T.hist, v = A.map(x => x.w), lo = Math.min(...v), hi = Math.max(...v), x = i => L + (W - L - Rr) * i / Math.max(1, A.length - 1), y = q => P + (H - 2 * P) * (hi - q) / (hi - lo || 1);
    const s = document.createElementNS(NS, "svg"), el = (tag, at, text) => { const o = document.createElementNS(NS, tag); Object.keys(at).forEach(k => o.setAttribute(k, at[k])); if (text != null) o.textContent = text; s.appendChild(o); };
    s.setAttribute("viewBox", "0 0 " + W + " " + H); s.setAttribute("role", "img"); s.setAttribute("aria-label", "지난 " + A.length + "거래일의 볼린저 밴드 폭. 가장 좁을 때 " + wd(lo) + ", 가장 넓을 때 " + wd(hi) + ", 지금 " + wd(T.w));
    const tx = { "font-size": 10.5, fill: "var(--muted)", "text-anchor": "end", x: L - 4 };
    el("line", { x1: L, x2: W - Rr, y1: y(T.w), y2: y(T.w), stroke: "var(--muted)", "stroke-dasharray": "3 3", "stroke-width": 1 });
    [hi, lo].forEach(q => el("text", Object.assign({ y: y(q) + 3.5 }, tx), Math.round(q) + "%"));
    el("polyline", { points: v.map((q, i) => x(i).toFixed(1) + "," + y(q).toFixed(1)).join(" "), fill: "none", stroke: "var(--ink)", "stroke-width": 1.6, "stroke-linejoin": "round" });
    el("circle", { cx: x(A.length - 1), cy: y(T.w), r: 3.5, fill: "var(--ink)" }); to.appendChild(s);
    const g = add(to, "div", null, "sqlg"); add(g, "small", ymd(A[0].d)); add(g, "small", "점선 = 지금 폭"); add(g, "small", ymd(A[A.length - 1].d));
  }
  // 이 종목과 관심종목 전체를 나란히. 셈은 종목 · 기간 · 마지막 날이 같으면 다시 하지 않는다
  function after(box, sym, list) {
    // 장세 기준(2026-12-31 14:31): volside.js 와 같게 SPY 200일선. SPY 는 books 에 없어 nextday.js 가 읽은 data/SPY.csv(NXDS.spy), 못 읽으면 예전처럼 QQQ. 다 읽으면 이 칸을 다시 그림
    let spy = null; try { if (typeof NXDS !== "undefined" && NXDS) { if (typeof nxdSpyLoad === "function") nxdSpyLoad(paint); spy = Array.isArray(NXDS.spy) ? NXDS.spy : null; } } catch (e) { spy = null; }
    const mk = typeof vsdMktPick === "function" ? vsdMktPick(books, spy) : null, mkRows = mk ? mk.rows : (books.QQQ && books.QQQ.rows || []), mkSym = mk ? mk.sym : undefined, mkTag = mk ? mk.sym + ":" + mk.rows.length + ":" + mk.rows[mk.rows.length - 1].d : "-";
    const syms = list.includes(sym) ? list : [sym].concat(list), last = s => bdzRows(books[s].rows).slice(-1)[0] || {}, key = [h, E.st, books.QQQ ? books.QQQ.rows.length : 0, mkTag].concat(syms.map(s => s + ":" + books[s].rows.length + ":" + last(s).d + ":" + last(s).c)).join("|");
    const q = books.QQQ && books.QQQ.rows, ok = E.st === "ok", res = keep("r|" + key, () => syms.map(s => sqzAfter(books[s].rows, h, s))), me = res[syms.indexOf(sym)], used = syms.filter((_, i) => res[i].length), many = used.length > 1;
    const both = c => !!c && c.inn.length > 0 && c.out.length > 0, earnOf = g => { const c = ok ? sqzEarnSplit(g, marksOf, h) : null; return both(c) ? { raw: vsdTest(c.known, h), out: vsdTest(c.out, h), inn: ["lo", "hi", "all"].reduce((o, z) => { o[z] = vsdGrp(z === "all" ? c.inn : c.inn.filter(x => x.z === z), h); return o; }, {}), no: c.no } : null; };
    const A = !many ? {} : keep("a|" + key, () => { const all = [].concat(...res); return { earn: earnOf(all), all: vsdTest(all, h), dir: sqzDir(all), reg: vsdReg(all, s => books[s].rows, mkRows, h, mkSym) }; });
    const O = keep("m|" + sym + "|" + key, () => ({ earn: me.length ? earnOf(me) : null, me: me.length ? vsdTest(me, h) : null, dir: sqzDir(me) }));
    const e0 = many ? A.earn : O.earn, M = { earn: e0 ? Object.assign({}, e0, { me: many && O.earn ? O.earn.out : null }) : null, me: O.me, all: A.all || null, dir: many ? A.dir : O.dir, used, reg: A.reg || null };
    add(box, "p", "좁았던 날 뒤, 평소보다 크게 움직였나", "sqh");
    const g = add(box, "div", null, "seg"); g.setAttribute("role", "group"); g.setAttribute("aria-label", "뒤로 볼 기간"); SQZ_HS.forEach(v => { const x = add(g, "button", v + "거래일 뒤"); x.type = "button"; x.dataset.sqzh = String(v); x.setAttribute("aria-pressed", String(v === h)); });
    if (!M.me && !M.all) { add(box, "p", "저장 일봉이 모자라 검증할 수 없습니다(표본 부족).", "cddw"); return; }
    // vsdTest 의 gap 은 넓은 쪽 − 좁은 쪽이다
    const verdict = (who, X) => { if (X.word === "few") return who + ": 서로 겹치지 않는 시기가 좁은 쪽 " + X.lo.ds + "번 · 넓은 쪽 " + X.hi.ds + "번뿐이라 차이를 말할 수 없습니다(표본 부족).";
      const c = who + ": 평소보다 크게 움직인 비율이 좁았던 날 뒤 " + r0(X.lo.up) + ", 넓었던 날 뒤 " + r0(X.hi.up) + "입니다. 좁은 쪽 − 넓은 쪽 " + pp(-X.gap) + " (95% 구간 " + pp(-X.ci[1]) + " ~ " + pp(-X.ci[0]) + "). ";
      return c + (X.word === "none" ? "구간에 0이 들어 있어 차이가 있다고 말할 수 없습니다." : X.word === "flip" ? "앞 절반과 뒤 절반의 기록이 같은 쪽이 아니어서 믿기 어렵습니다." : X.gap > 0 ? "이 기록에서는 좁았던 날 뒤가 오히려 덜 움직였습니다. 앞으로도 그렇다는 뜻은 아닙니다." : "이 기록에서는 좁았던 날 뒤가 더 크게 움직였습니다. 앞으로도 그렇다는 뜻은 아닙니다.")
        + (X.front != null && X.back != null ? " 앞 절반 " + pp(-X.front) + ", 뒤 절반 " + pp(-X.back) + "." : ""); };
    if (M.all) add(box, "p", verdict("관심종목 전체", M.all)); if (M.me) add(box, "p", verdict(sym, M.me)); else add(box, "p", sym + "는 저장 일봉이 모자라 따로 검증할 수 없습니다(표본 부족).", "cddw");
    const cols = [[sym, M.me], ["관심종목 " + M.used.length + "개 합쳐서", M.all]].filter(c => c[1] || c[0] === sym);
    const tb = table(box, "밴드 폭이 좁았던 날과 넓었던 날 " + h + "거래일 뒤에 평소보다 크게 움직인 비율", [["그날 밴드 폭", ""]].concat(cols.map(c => [c[0], "평소보다 크게 움직인 비율"])));
    [["lo", "좁음", "아래 4분의 1"], ["hi", "넓음", "위 4분의 1"], ["all", "모든 날", "견줄 기준"]].forEach(([z, a, c]) => { const tr = add(tb, "tr"), th = add(tr, "th", a); th.scope = "row"; add(th, "small", c);
      cols.forEach(([, X]) => { const G = X && X[z], td = add(tr, "td", G && G.n ? r0(G.up) : "–", "num"); if (!G || !G.n) return; add(td, "small", "크기 " + x1(G.med) + " · " + G.n.toLocaleString("en-US") + "일"); add(td, "small", "안 겹치게 " + G.an + "번" + (G.ds < NMIN ? " 표본 부족" : " " + r0(G.aup) + (G.ci ? " (" + r0(G.ci[0]) + "~" + r0(G.ci[1]) + ")" : ""))); }); });
    const D = M.dir; if (D.n) add(box, "p", "방향: " + (M.all ? "관심종목을 합쳐 " : "") + "좁았던 날 뒤 오른 비율은 " + r0(D.up) + ", 모든 날 뒤는 " + r0(D.all) + "입니다" + (D.ds < NMIN ? "(시기 " + D.ds + "번 — 표본 부족)" : "") + ". 밴드 폭은 크기만 재는 값이라 어느 쪽으로 움직일지는 담고 있지 않습니다.");
    earnPart(box, sym, M, verdict);
    if (M.reg) { add(box, "p", "장세를 나눠 보면 (관심종목 합쳐서)", "sqh"); const b2 = table(box, "장세별로 평소보다 크게 움직인 비율", [["그날 장세", ""], ["좁았던 날 뒤", ""], ["넓었던 날 뒤", ""]]);
      M.reg.forEach(x => { const tr = add(b2, "tr"); add(tr, "th", x.k).scope = "row"; [x.lo, x.hi].forEach(G => { const few = G.ds < NMIN, td = add(tr, "td", few ? "표본 부족" : r0(G.up), few ? "" : "num"); add(td, "small", G.n.toLocaleString("en-US") + "일 · 시기 " + G.ds + "번"); }); });
      add(box, "small", "시장 장세 = 그날 " + (mkSym === "SPY" ? "SPY(S&P 500 추종 ETF, 저장 일봉)" : "QQQ(나스닥 100 추종 ETF — SPY 저장 일봉(data/SPY.csv)을 아직 못 읽어 대신 씀)") + " 종가가 그날까지 200거래일 평균보다 위인지 · 아래인지(그날까지의 자료만). 200거래일이 안 되는 앞쪽 날은 위 · 아래 어디에도 넣지 않았습니다. 흔들림 = 그 종목 최근 20거래일 변동성이 그 앞 날들의 가운데 값보다 큰지 · 작은지.", "cddq"); }
    const X = M.all || M.me; add(box, "small", ymd(X.d0) + " ~ " + ymd(X.d1) + "의 날마다, 그날까지의 자료만으로 폭의 위치(앞선 60 ~ 251거래일과 견줌)와 평소 크기를 정하고 그 " + h + "거래일 뒤 종가를 봤습니다. 크기 N배 = 평소 크기와 견준 값의 가운데 값, 평소 크기 = 그날까지 결과가 나온 앞선 " + h + "거래일 등락 크기의 가운데 값. 뒤로 갈수록 등락이 커진 때에는 모든 날도 50%를 넘으므로 \"모든 날\" 줄과 견줘 보세요. 4분의 1이라는 기준은 결과를 보기 전에 정했습니다. "
      + "관심종목은 같은 날 함께 움직이는 일이 많아 합쳐도 서로 독립이 아닙니다. 안 겹치게 = 종목마다 결과 기간이 겹치지 않게 고른 날, 시기 = 종목이 달라도 같은 때는 한 번으로 센 수(" + NMIN + "번이 안 되면 표본 부족). 95% 구간은 날짜를 " + h + "일씩 묶어 1,000번 다시 뽑은 값입니다. 기간을 바꿔 가며 여러 번 보면 우연히 차이가 나 보이는 때가 생깁니다. 지금 고른 관심종목의 기록이라 다른 종목에도 맞는다고 볼 수 없습니다.");
  }
  // 실적 발표가 낀 때를 빼고 같은 검증을 한 번 더
  function earnPart(box, sym, M, verdict) {
    const Y = M.earn, who = M.all ? "관심종목 전체" : sym; if (E.st === "wait" || E.st === "idle") return;
    if (E.st === "ok" && !Y) return;   // ETF 만 있거나 발표일을 모르는 종목뿐
    add(box, "p", "실적 발표가 낀 때를 빼면", "sqh").id = "sqzEarn";
    if (!Y) { add(box, "p", "실적 발표일 파일(data/earn_days.json)을 읽지 못해 나눠 보지 못했습니다. 페이지를 다시 열어 주세요.", "cddw"); return; }
    add(box, "p", "실적 발표는 원래 크게 움직이는 날이라, 밴드 폭 때문인지 발표 때문인지 섞여 보일 수 있습니다. 그래서 뒤 " + h + "거래일 안에 발표가 낀 날을 빼고 다시 셌습니다.");
    add(box, "p", verdict(who + "(발표 뺌)", Y.out) + (Y.raw.gap == null ? "" : " 빼기 전에는 좁은 쪽 − 넓은 쪽이 " + pp(-Y.raw.gap) + "였습니다."));
    if (Y.me) add(box, "p", verdict(sym + "(발표 뺌)", Y.me));
    const tb = table(box, "실적 발표가 낀 때를 빼기 전과 뺀 뒤, 평소보다 크게 움직인 비율", [["구분", M.all ? "관심종목 합쳐서" : sym], ["좁았던 뒤", ""], ["넓었던 뒤", ""], ["모든 날 뒤", ""]]);
    [["빼기 전", Y.raw], ["발표 뺌", Y.out], ["발표 낀 때만", Y.inn]].forEach(([a, X]) => { const tr = add(tb, "tr"); add(tr, "th", a).scope = "row"; ["lo", "hi", "all"].forEach(z => { const G = X[z], few = !G.n || G.ds < NMIN, td = add(tr, "td", few ? "표본 부족" : r0(G.up), few ? "" : "num"); add(td, "small", G.n.toLocaleString("en-US") + "일"); add(td, "small", "시기 " + G.ds + "번"); }); });
    add(box, "small", "발표가 낀 때 = 그날 뒤 " + h + "거래일 안에 그 종목의 실적이 종가에 처음 반영된 날이 있는 것(마감 뒤 발표는 다음 거래일). 폭의 위치와 평소 크기는 빼기 전과 같은 값입니다. 빼기 전과 뺀 뒤의 차이가 우연인지는 따로 검증하지 않았습니다. ETF 는 자기 실적 발표가 없어 빼는 날이 없습니다."
      + (Y.no.length ? " 발표일을 모으지 않은 " + Y.no.join(" · ") + "는 이 표에서 뺐습니다." : "") + " 발표일: SEC 8-K 접수 시각(" + (E.j.collected_at_kst || "시각 미확인") + " 한국시간 확인).");
  }
  function paint() {
    loadEarn();
    if (typeof books === "undefined" || typeof state === "undefined" || typeof bdzBands !== "function" || typeof vsdTest !== "function") return;
    const prevEl = ["chartVsd", "chartTrl", "chartFlp", "chartFee", "chartDcl", "chartVsp", "chartDd"].map(i => document.getElementById(i)).find(Boolean); if (!prevEl || !prevEl.parentNode) return;
    const box = document.getElementById("chartSqz") || make(); if (prevEl.nextElementSibling !== box) prevEl.after(box);
    const sym = state.sym, b = sym ? books[sym] : null; if (!b || !b.rows) { box.hidden = true; box.textContent = ""; return; }
    box.hidden = false; box.textContent = ""; add(box, "b", "잠잠했던 뒤, 크게 움직였나 · " + sym);
    const T = sqzNow(b.rows); if (!T) { add(box, "p", "저장 일봉이 " + bdzRows(b.rows).length + "일뿐이라 20일 밴드를 셀 수 없습니다.", "cddw"); return; }
    const end = T.R[T.R.length - 1].d, p = T.p;
    if (!p) { add(box, "p", "지금 밴드 폭 " + wd(T.w), "sqbig"); add(box, "p", "견줄 날이 " + (T.hist.length - 1) + "일뿐이라(" + SQZ_MIN + "일부터) 좁은지 넓은지 정하지 않았습니다.", "cddw"); }
    else {
      add(box, "p", "지금 밴드 폭 " + wd(T.w) + " · " + (p.z === "lo" ? "이 종목치고 좁습니다(잠잠함)" : p.z === "hi" ? "이 종목치고 넓습니다(출렁임)" : "이 종목의 보통 폭입니다"), "sqbig");
      add(box, "p", "앞선 " + p.m + "거래일 가운데 지금보다 좁았던 날은 " + p.k + "일(" + r0(p.pos) + ")입니다. \"" + NAME[p.z] + "\" 상태는 " + ymd(end) + "까지 " + T.run + "거래일째" + (T.open ? "(셀 수 있는 첫날부터 줄곧)" : "") + "입니다.");
    }
    add(box, "p", "볼린저 밴드 폭은 최근 20일 종가가 얼마나 흩어졌는지입니다. \"밴드가 좁아지면 곧 크게 움직인다\"는 말이 흔한데, 아래에서 지난 기록으로 확인해 봅니다.");
    if (T.hist.length > 1) line(box, T);
    const list = typeof stripOrder === "function" ? stripOrder().filter(s => books[s] && books[s].rows) : [];
    after(box, sym, list);
    const Q = sqzRuns(b.rows, h), ek = E.st === "ok" ? marksOf(sym) || [] : [], at = new Map(T.R.map((x, i) => [x.d, i]));
    if (Q.length) { add(box, "p", sym + " 의 최근 좁았던 때", "sqh"); const tb = table(box, sym + " 의 밴드 폭이 좁았던 때와 그 뒤 움직임", [["좁아진 날", "이어진 날 수"], [h + "거래일 뒤", "좁아진 날부터"], ["크기", "평소 견줘"]]);
      Q.slice(0, 5).forEach(x => { const tr = add(tb, "tr"), th = add(tr, "th", ymd(x.d0)); th.scope = "row"; add(th, "small", x.n + "거래일" + (x.live ? " · 이어지는 중" : "")); add(tr, "td", x.g == null ? "아직" : pct(x.g), x.g == null ? "" : tone(x.g)); const z = add(tr, "td", x.r == null ? "–" : x1(x.r), "num"); if (x.g != null && sqzEarnIn(ek, at.get(x.d0), h)) add(z, "small", "실적 발표 낌"); });
      if (Q.length > 5) add(box, "p", "모두 " + Q.length + "번 가운데 최근 5번입니다. 하루 이틀 벗어났다 돌아오면 따로 셉니다.", "cddq"); }
    if (list.length > 1) { add(box, "p", "내 관심종목은 지금", "sqh"); const tb = table(box, "관심종목마다 지금 볼린저 밴드 폭", [["종목", ""], ["밴드 폭", ""], ["더 좁았던 날", "앞선 1년"], ["상태", "이어진 날"]]);
      list.forEach(s => { const N = s === sym ? T : sqzNow(books[s].rows), tr = add(tb, "tr"), th = add(tr, "th", s); th.scope = "row"; if (s === sym) tr.dataset.on = "1"; if (!N) { for (let i = 0; i < 3; i++) add(tr, "td", "–", "num"); return; }
        const e = N.R[N.R.length - 1].d; if (e !== end) add(th, "small", ymd(e)); add(tr, "td", wd(N.w), "num"); if (!N.p) { add(tr, "td", "기록 부족"); add(tr, "td", "–", "num"); return; } add(tr, "td", r0(N.p.pos), "num"); add(add(tr, "td", NAME[N.p.z]), "small", N.run + "거래일째"); });
      add(box, "p", "관심종목 목록 순서 그대로이며 순위가 아닙니다.", "cddq"); }
    add(box, "small", "밴드 폭 = (상단 − 하단) ÷ 20일 평균, 상단 · 하단은 20일 평균 ± 표준편차 2배. \"실적 발표가 낀 때를 빼면\" 말고는 발표가 낀 날도 함께 셌습니다. 저장된 확정 일봉(분할 조정, 배당 미반영) " + end + " 종가까지 기준입니다. 지난 기록을 센 것일 뿐 예측이나 매수·매도 추천이 아닙니다.");
  }
  window.paintChartSqz = paint;
  addEventListener("storage", e => { if (e.key !== null && e.key !== KEY) return; read(); const box = document.getElementById("chartSqz"); if (box && !box.hidden) { try { paint(); } catch (x) { /* 다음에 그릴 때 */ } } });   // 백업 되살리기
  if (typeof window.paintChartMon === "function") { const prev = window.paintChartMon; window.paintChartMon = function () { try { prev(); } finally { try { paint(); } catch (e) { /* 이 칸이 실패해도 차트는 그대로 */ } } }; }
})();
