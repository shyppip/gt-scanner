// stopzone.js — 차트 탭 "여러 번 멈췄던 가격대" 칸 (2026-12-25 개발 작업). 흔히 "지지선 · 저항선"이라 부르는 것이다.
// 지난 1년에 주가가 오르다 꺾이거나 내리다 돌아선 가격이 두 번 이상 모인 곳을 찾아 보이고, 그 가까이에 있던 날 뒤가 실제로 달랐는지 지난 기록으로 확인한다.
// 돌아선 날 = 그날 고가(저가)가 앞뒤 5거래일을 합친 11일 가운데 가장 높은(낮은) 날. 뒤 5거래일이 지나야 알 수 있으므로 날짜 t 에는 t − 5 일까지의 것만 쓴다(고정 규칙 7-1).
// 가격대 = 돌아선 가격을 낮은 것부터 묶되 한 묶음의 폭이 그날 ATR 14 의 절반을 넘지 않게, 2번 이상 모인 것만. 가까이 = 종가에서 가격대 가장자리까지 ATR 1배 안.
// 5일 · 252일 · 2번 · 절반 · 1배는 결과를 보기 전에 정한 값 — 결과를 보고 바꾸지 말 것(고정 규칙 7-9).
// 2026-12-31 14:31: "장세를 나눠 보면" 표의 시장 장세를 SPY 200일선으로(volside.js vsdMktPick · nextday.js NXDS.spy, 못 읽으면 QQQ) + 표 아래 설명 한 줄.
// 검증 셈(시기 수 · 윌슨 · 블록 부트스트랩 · 앞뒤 절반 · 장세)은 volside.js 의 vsdTest · vsdGrp · vsdReg, ATR 은 indicators.js 의 atrOf 를 그대로 부른다 → 그 함수들을 바꾸면 이 칸도 함께 바뀐다.
// 지난 가격을 모은 것일 뿐 — 목표주가 · 손절선 · 예측 · 점수 · 매수·매도 판단을 만들지 않는다. 커넥터를 부르지 않고 글자는 textContent 로만 넣는다.
// "실적 발표가 낀 때를 빼면": 결과 기간(그날 다음 날 ~ h 거래일 뒤) 안에 그 종목의 실적 발표가 종가에 처음 반영되는 날이 있으면 뺀다. 나누는 셈은 volside.js 의 vsdEarn 과 sqzview.js 의 sqzEarnMarks · sqzEarnSplit, 발표일은 earnmove.js 의 window.emvDays 를 같이 쓴다. 가격대와 그날 자리는 빼기 전 그대로다.
// sqzview.js 바로 뒤에 불러온다. stzTurns · stzZones · stzNear · stzNow · stzAfter 는 node 로 테스트할 수 있다(atrOf · vsd… 가 전역에 있어야 한다).
const STZ_HS = [5, 20], STZ_K = 5, STZ_YEAR = 252, STZ_MIN = 60, STZ_TIMES = 2, STZ_WIDE = 0.5, STZ_NEAR = 1;
const stzPick = v => (STZ_HS.includes(+v) ? +v : 5);
const stzRows = rows => (Array.isArray(rows) ? rows : []).filter(x => x && !x.live && typeof x.d === "string" && [x.h, x.l, x.c].every(v => isFinite(v) && v > 0));
// 돌아선 날 → [{i, p, k: "hi" 오르다 꺾임 | "lo" 내리다 돌아섬}] 날짜 순. 같은 값이 이어지면 먼저 온 날 하나만
function stzTurns(R) {
  const out = []; for (let i = STZ_K; i + STZ_K < R.length; i++) {
    let hi = true, lo = true; for (let j = i - STZ_K; j <= i + STZ_K; j++) { if (j === i) continue; if (j < i ? R[j].h >= R[i].h : R[j].h > R[i].h) hi = false; if (j < i ? R[j].l <= R[i].l : R[j].l < R[i].l) lo = false; }
    if (hi) out.push({ i, p: R[i].h, k: "hi" }); if (lo) out.push({ i, p: R[i].l, k: "lo" });
  } return out;
}
// t 일에 알 수 있는 가격대 → [{lo, hi, n, nh 꺾인 횟수, nl 돌아선 횟수, last 마지막으로 돌아선 날의 자리}] 낮은 것부터
function stzZones(turns, t, atr) {
  if (!(atr > 0)) return []; const P = turns.filter(x => x.i + STZ_K <= t && x.i > t - STZ_YEAR).sort((a, b) => a.p - b.p || a.i - b.i), G = []; let c = null;
  P.forEach(x => { if (c && x.p - c[0].p <= STZ_WIDE * atr) c.push(x); else G.push(c = [x]); });
  return G.filter(g => g.length >= STZ_TIMES).map(g => ({ lo: g[0].p, hi: g[g.length - 1].p, n: g.length, nh: g.filter(x => x.k === "hi").length, nl: g.filter(x => x.k === "lo").length, last: Math.max(...g.map(x => x.i)) }));
}
// 종가 c 와 가격대 → {z, dn 바로 아래 가격대, up 바로 위 가격대, at 종가가 든 가격대} z: hi 가까이 아래에만 있음 · lo 가까이 위에만 있음 · both 둘 다 · in 가격대 안 · none 가까이에 없음
function stzNear(Z, c, atr) {
  const at = Z.find(z => z.lo <= c && c <= z.hi) || null, dn = Z.filter(z => z.hi < c).pop() || null, up = Z.find(z => z.lo > c) || null, a = !!dn && c - dn.hi <= STZ_NEAR * atr, b = !!up && up.lo - c <= STZ_NEAR * atr;
  return { z: at ? "in" : a && b ? "both" : a ? "hi" : b ? "lo" : "none", dn, up, at };
}
// 마지막 날 → {R, atr, Z, near} 또는 null(일봉 60일 미만이거나 ATR 없음)
function stzNow(rows) { const R = stzRows(rows), L = R.length - 1; if (L < STZ_MIN) return null; const a = atrOf(R)[L]; if (!(a > 0)) return null; const Z = stzZones(stzTurns(R), L, a); return { R, atr: a, Z, near: stzNear(Z, R[L].c, a) }; }
// 날마다 그날 자리 z 와 h 거래일 뒤 종가 등락 %. vsdTest 에 그대로 넣는 모양 → [{s, t, d, e, z, r, y}]
function stzAfter(rows, h, s) {
  const R = stzRows(rows), T = stzTurns(R), A = atrOf(R), out = [];
  for (let t = STZ_MIN; t + h < R.length; t++) { if (!(A[t] > 0)) continue; const r = (R[t + h].c / R[t].c - 1) * 100; out.push({ s: s || "", t, d: R[t].d, e: R[t + h].d, z: stzNear(stzZones(T, t, A[t]), R[t].c, A[t]).z, r, y: r > 0 ? 1 : 0 }); }
  return out;
}
if (typeof module !== "undefined") module.exports = { STZ_HS, STZ_K, STZ_MIN, stzPick, stzRows, stzTurns, stzZones, stzNear, stzNow, stzAfter };

if (typeof document !== "undefined" && typeof window !== "undefined") (function () {
  const KEY = "chart-stz", NS = "http://www.w3.org/2000/svg", NMIN = 10, SHOW = 3; let h = 5; const keep = vsdCache(36); const E = { st: "idle", j: null };
  // 실적 발표일은 처음 그릴 때 한 번 받고, 받으면 이 칸만 다시 그린다. 실패하면 그렇다고 적는다
  function loadEarn() { if (E.st !== "idle" || typeof window.emvDays !== "function" || typeof sqzEarnSplit !== "function" || typeof vsdEarn !== "function") return; E.st = "wait"; window.emvDays().then(j => { E.j = j; E.st = "ok"; }, () => { E.st = "bad"; }).then(() => { try { paint(); } catch (e) { /* 다음에 그릴 때 */ } }); }
  const marksOf = s => { if (!E.j) return null; const it = Object.prototype.hasOwnProperty.call(E.j.items, s) ? E.j.items[s] : null; return it ? sqzEarnMarks(it.days, stzRows(books[s].rows)) : books[s].type === "etf" ? [] : null; };
  const read = () => { try { h = stzPick(localStorage.getItem(KEY)); } catch (e) { /* 처음 값으로 */ } }; read();
  const add = (to, tag, text, c) => { const x = document.createElement(tag); if (c) x.className = c; if (text != null) x.textContent = text; to.appendChild(x); return x; };
  const usd = v => "$" + v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }), span = z => (z.hi - z.lo < 0.005 ? usd(z.lo) : usd(z.lo) + " ~ " + usd(z.hi));
  const pct = v => { const t = Math.abs(v).toFixed(1); return (t === "0.0" ? "" : v > 0 ? "+" : "\u2212") + t + "%"; }, ymd = d => d.slice(2).replace(/-/g, "/"), r0 = v => Math.round(v * 100) + "%", pp = v => (v > 0 ? "+" : v < 0 ? "\u2212" : "") + Math.abs(v * 100).toFixed(1) + "%p";
  const how = z => [z.nh ? "꺾임 " + z.nh : "", z.nl ? "돌아섬 " + z.nl : ""].filter(Boolean).join(" · ");
  function make() {
    const st = document.createElement("style"), B = "#chartStz";
    st.textContent = B + "{align-items:stretch}" + B + " .szbig{font-size:15px;color:var(--ink);font-weight:500}" + B + " .szh{font-size:13px;color:var(--ink);font-weight:600;margin-top:6px}" + B + " .seg{align-self:flex-start;background:var(--bg);max-width:100%}" + B + " .seg button{min-height:40px;padding:6px 12px}"
      + B + " .szlg{display:flex;justify-content:space-between;gap:8px;font-size:12.5px}" + B + " svg{display:block;width:100%;height:auto}" + B + " table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:13px}" + B + " th," + B + " td{padding:7px 2px;text-align:right;border-bottom:1px solid var(--line);font-weight:500;vertical-align:top;overflow-wrap:anywhere}"
      + B + " thead th{font-size:12px;color:var(--soft)}" + B + " tr[data-on] th," + B + " tr[data-on] td{color:var(--ink);font-weight:700}" + B + " th:first-child{text-align:left;width:34%}" + B + " .szea th:first-child{width:27%}" + B + " td small," + B + " th small{display:block;font-family:var(--body);font-size:10.5px;font-weight:400;color:var(--muted);line-height:1.35}";
    document.head.appendChild(st);
    const box = document.createElement("section"); box.id = "chartStz"; box.className = "cdd"; box.setAttribute("aria-label", "여러 번 멈췄던 가격대");
    box.addEventListener("click", e => { const k = e.target.closest("button[data-stzh]"); if (!k) return; h = stzPick(k.dataset.stzh); try { localStorage.setItem(KEY, String(h)); } catch (x) { /* 기억만 못 함 */ } paint(); const f = box.querySelector('[data-stzh="' + h + '"]'); if (f) f.focus({ preventScroll: true }); });
    return box;
  }
  const table = (box, label, heads) => { const t = add(box, "table"); t.setAttribute("aria-label", label); const hr = add(add(t, "thead"), "tr"); heads.forEach(([a, c]) => { const x = add(hr, "th", a); x.scope = "col"; if (c) add(x, "small", c); }); return add(t, "tbody"); };
  // 지난 1년 종가 선과 가격대 띠. 짙은 띠 = 지금 종가의 바로 위 · 바로 아래(또는 종가가 든) 가격대
  function draw(to, T, sym) {
    const A = T.R.slice(-STZ_YEAR), v = A.map(x => x.c), W = 340, H = 150, L = 46, Rr = 8, P = 10, lo = Math.min(...v, ...T.Z.map(z => z.lo)), hi = Math.max(...v, ...T.Z.map(z => z.hi)), x = i => L + (W - L - Rr) * i / Math.max(1, A.length - 1), y = q => P + (H - 2 * P) * (hi - q) / (hi - lo || 1), N = T.near, c = v[v.length - 1];
    const s = document.createElementNS(NS, "svg"), el = (tag, at, text) => { const o = document.createElementNS(NS, tag); Object.keys(at).forEach(k => o.setAttribute(k, at[k])); if (text != null) o.textContent = text; s.appendChild(o); };
    s.setAttribute("viewBox", "0 0 " + W + " " + H); s.setAttribute("role", "img"); s.setAttribute("aria-label", sym + " 지난 " + A.length + "거래일 종가와 여러 번 멈췄던 가격대 " + T.Z.length + "곳. 마지막 종가 " + usd(c));
    T.Z.forEach(z => { const on = z === N.dn || z === N.up || z === N.at, top = y(z.hi), t = Math.max(3, y(z.lo) - top); el("rect", { x: L, width: W - L - Rr, y: (top + y(z.lo)) / 2 - t / 2, height: t, fill: "var(--muted)", opacity: on ? 0.55 : 0.2 }); });
    el("polyline", { points: v.map((q, i) => x(i).toFixed(1) + "," + y(q).toFixed(1)).join(" "), fill: "none", stroke: "var(--ink)", "stroke-width": 1.6, "stroke-linejoin": "round" });
    el("circle", { cx: x(A.length - 1), cy: y(c), r: 3.5, fill: "var(--ink)" });
    const Q = [[c, "var(--ink)"], N.at ? null : N.up && [N.up.lo, "var(--muted)"], N.at ? null : N.dn && [N.dn.hi, "var(--muted)"]].filter(Boolean), used = [];   // 겹치는 이름표는 쓰지 않는다(값은 아래 표에 있다)
    Q.forEach(([p, f]) => { const q = Math.min(H - 4, Math.max(10, y(p) + 3.5)); if (used.some(u => Math.abs(u - q) < 12)) return; used.push(q); el("text", { x: L - 4, y: q, "text-anchor": "end", "font-size": 10.5, fill: f }, "$" + (p >= 1000 ? Math.round(p).toLocaleString("en-US") : p.toFixed(p >= 100 ? 0 : 1))); });
    to.appendChild(s); const g = add(to, "div", null, "szlg"); add(g, "small", ymd(A[0].d)); add(g, "small", "띠 = 멈췄던 가격대"); add(g, "small", ymd(A[A.length - 1].d));
  }
  function after(box, sym, list) {
    // 장세 기준(2026-12-31 14:31): volside.js 와 같게 SPY 200일선. SPY 는 books 에 없어 nextday.js 가 읽은 data/SPY.csv(NXDS.spy), 못 읽으면 예전처럼 QQQ. 다 읽으면 이 칸을 다시 그림
    let spy = null; try { if (typeof NXDS !== "undefined" && NXDS) { if (typeof nxdSpyLoad === "function") nxdSpyLoad(paint); spy = Array.isArray(NXDS.spy) ? NXDS.spy : null; } } catch (e) { spy = null; }
    const mk = typeof vsdMktPick === "function" ? vsdMktPick(books, spy) : null, mkRows = mk ? mk.rows : (books.QQQ && books.QQQ.rows || []), mkSym = mk ? mk.sym : undefined, mkTag = mk ? mk.sym + ":" + mk.rows.length + ":" + mk.rows[mk.rows.length - 1].d : "-";
    const syms = list.includes(sym) ? list : [sym].concat(list), last = s => stzRows(books[s].rows).slice(-1)[0] || {}, key = [h, E.st, books.QQQ ? books.QQQ.rows.length : 0, mkTag].concat(syms.map(s => s + ":" + books[s].rows.length + ":" + last(s).d + ":" + last(s).c)).join("|");
    const q = books.QQQ && books.QQQ.rows, ok = E.st === "ok", res = keep("r|" + key, () => syms.map(s => stzAfter(books[s].rows, h, s))), me = res[syms.indexOf(sym)], used = syms.filter((_, i) => res[i].length), many = used.length > 1;
    const full = g => Object.assign(vsdTest(g, h), { none: vsdGrp(g.filter(x => x.z === "none"), h), mix: vsdGrp(g.filter(x => x.z === "in" || x.z === "both"), h) });
    const A = !many ? {} : keep("a|" + key, () => { const all = [].concat(...res); return { earn: ok ? vsdEarn(all, sqzEarnSplit, marksOf, h) : null, all: full(all), reg: vsdReg(all, s => books[s].rows, mkRows, h, mkSym) }; });
    const O = !me.length ? {} : keep("m|" + sym + "|" + key, () => ({ earn: ok ? vsdEarn(me, sqzEarnSplit, marksOf, h) : null, me: full(me) }));
    const M = { earn: (many ? A.earn : O.earn) || null, earnMe: (many && O.earn) || null, me: O.me || null, all: A.all || null, used, reg: A.reg || null };
    add(box, "p", "그 가까이에 있던 날 뒤, 실제로 달랐나", "szh");
    const g = add(box, "div", null, "seg"); g.setAttribute("role", "group"); g.setAttribute("aria-label", "뒤로 볼 기간"); STZ_HS.forEach(v => { const x = add(g, "button", v + "거래일 뒤"); x.type = "button"; x.dataset.stzh = String(v); x.setAttribute("aria-pressed", String(v === h)); });
    if (!M.me && !M.all) { add(box, "p", "저장 일봉이 모자라 검증할 수 없습니다(표본 부족).", "cddw"); return; }
    const verdict = (who, X) => { if (X.word === "few") return who + ": 서로 겹치지 않는 시기가 아래에 있던 쪽 " + X.hi.ds + "번 · 위에 있던 쪽 " + X.lo.ds + "번뿐이라 차이를 말할 수 없습니다(표본 부족).";
      return who + ": " + h + "거래일 뒤 오른 비율이 멈췄던 가격대가 바로 아래에 있던 날 " + r0(X.hi.up) + ", 바로 위에 있던 날 " + r0(X.lo.up) + "입니다. 아래 − 위 " + pp(X.gap) + " (95% 구간 " + pp(X.ci[0]) + " ~ " + pp(X.ci[1]) + "). "
        + (X.word === "none" ? "구간에 0이 들어 있어 차이가 있다고 말할 수 없습니다." : X.word === "flip" ? "앞 절반과 뒤 절반의 기록이 같은 쪽이 아니어서 믿기 어렵습니다." : X.gap > 0 ? "이 기록에서는 아래에 있던 날 뒤가 더 자주 올랐습니다. 앞으로도 그렇다는 뜻은 아닙니다." : "이 기록에서는 흔한 말과 반대로 위에 있던 날 뒤가 더 자주 올랐습니다. 앞으로도 그렇다는 뜻은 아닙니다.")
        + (X.front != null && X.back != null ? " 앞 절반 " + pp(X.front) + ", 뒤 절반 " + pp(X.back) + "." : ""); };
    if (M.all) add(box, "p", verdict("관심종목 전체", M.all)); if (M.me) add(box, "p", verdict(sym, M.me)); else add(box, "p", sym + "는 저장 일봉이 모자라 따로 검증할 수 없습니다(표본 부족).", "cddw");
    const cols = [[sym, M.me], ["관심종목 " + M.used.length + "개 합쳐서", M.all]].filter(c => c[1] || c[0] === sym), tb = table(box, "멈췄던 가격대 가까이에 있던 날 " + h + "거래일 뒤 오른 비율", [["그날 종가의 자리", ""]].concat(cols.map(c => [c[0], "오른 비율"])));
    [["hi", "바로 아래에 있음", "흔히 지지선이라 함"], ["lo", "바로 위에 있음", "흔히 저항선이라 함"], ["mix", "위아래 모두 · 안", ""], ["none", "가까이에 없음", ""], ["all", "모든 날", "견줄 기준"]].forEach(([z, a, c]) => { const tr = add(tb, "tr"), th = add(tr, "th", a); th.scope = "row"; if (c) add(th, "small", c);
      cols.forEach(([, X]) => { const G = X && X[z], td = add(tr, "td", G && G.n ? r0(G.up) : "–", "num"); if (!G || !G.n) return; add(td, "small", "가운데 값 " + pct(G.med) + " · " + G.n.toLocaleString("en-US") + "일"); add(td, "small", "안 겹치게 " + G.an + "번" + (G.ds < NMIN ? " 표본 부족" : " " + r0(G.aup) + (G.ci ? " (" + r0(G.ci[0]) + "~" + r0(G.ci[1]) + ")" : ""))); }); });
    earnPart(box, sym, M, verdict);
    if (M.reg) { add(box, "p", "장세를 나눠 보면 (관심종목 합쳐서)", "szh"); const b2 = table(box, "장세별로 오른 비율", [["그날 장세", ""], ["바로 아래에 있던 날", ""], ["바로 위에 있던 날", ""]]);
      M.reg.forEach(x => { const tr = add(b2, "tr"); add(tr, "th", x.k).scope = "row"; [x.hi, x.lo].forEach(G => { const few = !G.n || G.ds < NMIN, td = add(tr, "td", few ? "표본 부족" : r0(G.up), few ? "" : "num"); add(td, "small", G.n.toLocaleString("en-US") + "일 · 시기 " + G.ds + "번"); }); });
      add(box, "small", "시장 장세 = 그날 " + (mkSym === "SPY" ? "SPY(S&P 500 추종 ETF, 저장 일봉)" : "QQQ(나스닥 100 추종 ETF — SPY 저장 일봉(data/SPY.csv)을 아직 못 읽어 대신 씀)") + " 종가가 그날까지 200거래일 평균보다 위인지 · 아래인지(그날까지의 자료만). 200거래일이 안 되는 앞쪽 날은 위 · 아래 어디에도 넣지 않았습니다. 흔들림 = 그 종목 최근 20거래일 변동성이 그 앞 날들의 가운데 값보다 큰지 · 작은지.", "cddq"); }
    const X = M.all || M.me; add(box, "small", ymd(X.d0) + " ~ " + ymd(X.d1) + "의 날마다, 그날까지 알 수 있던 가격대만으로 자리를 정하고 그 " + h + "거래일 뒤 종가를 봤습니다. 기준값(앞뒤 5거래일 · 2번 · ATR 절반 · ATR 1배)은 결과를 보기 전에 정했습니다. 관심종목은 같은 날 함께 움직이는 일이 많아 합쳐도 서로 독립이 아닙니다. 안 겹치게 = 종목마다 결과 기간이 겹치지 않게 고른 날, 시기 = 종목이 달라도 같은 때는 한 번으로 센 수(" + NMIN + "번이 안 되면 표본 부족). 95% 구간은 날짜를 " + h + "일씩 묶어 1,000번 다시 뽑은 값입니다. 기간을 바꿔 가며 여러 번 보면 우연히 차이가 나 보이는 때가 생깁니다. 지금 고른 관심종목의 기록이라 다른 종목에도 맞는다고 볼 수 없습니다.");
  }
  // 실적 발표가 낀 때를 빼고 같은 검증을 한 번 더
  function earnPart(box, sym, M, verdict) {
    const Y = M.earn; if (E.st === "wait" || E.st === "idle" || (E.st === "ok" && !Y)) return;   // 받는 중이거나, ETF 만 있거나, 발표일을 모르는 종목뿐
    add(box, "p", "실적 발표가 낀 때를 빼면", "szh").id = "stzEarn";
    if (!Y) { add(box, "p", "실적 발표일 파일(data/earn_days.json)을 읽지 못해 나눠 보지 못했습니다. 페이지를 다시 열어 주세요.", "cddw"); return; }
    add(box, "p", "실적 발표가 나오면 주가가 가격대를 한 번에 건너뛰기도 합니다. 그래서 뒤 " + h + "거래일 안에 발표가 낀 날을 빼고 다시 셌습니다.");
    add(box, "p", verdict((M.all ? "관심종목 전체" : sym) + "(발표 뺌)", Y.out) + (Y.raw.gap == null ? "" : " 빼기 전에는 아래 \u2212 위가 " + pp(Y.raw.gap) + "였습니다."));
    if (M.earnMe) add(box, "p", verdict(sym + "(발표 뺌)", M.earnMe.out));
    const tb = table(box, "실적 발표가 낀 때를 빼기 전과 뺀 뒤, " + h + "거래일 뒤 오른 비율", [["구분", M.all ? "관심종목 합쳐서" : sym], ["바로 아래", "에 있던 날"], ["바로 위", "에 있던 날"], ["모든 날", ""]]); tb.parentNode.className = "szea";
    [["빼기 전", Y.raw], ["발표 뺌", Y.out], ["발표 낀 때만", Y.inn]].forEach(([a, X]) => { const tr = add(tb, "tr"); add(tr, "th", a).scope = "row"; ["hi", "lo", "all"].forEach(z => { const G = X[z], few = !G.n || G.ds < NMIN, td = add(tr, "td", few ? "표본 부족" : r0(G.up), few ? "" : "num"); add(td, "small", G.n.toLocaleString("en-US") + "일"); add(td, "small", "시기 " + G.ds + "번"); }); });
    add(box, "small", "발표가 낀 때 = 그날 뒤 " + h + "거래일 안에 그 종목의 실적이 종가에 처음 반영된 날이 있는 것(마감 뒤 발표는 다음 거래일). 뺀 것은 뒤 기간뿐이라, 발표 날에 생긴 고점 · 저점은 가격대에 그대로 들어 있습니다. 빼기 전과 뺀 뒤의 차이가 우연인지는 따로 검증하지 않았습니다. ETF 는 자기 실적 발표가 없어 빼는 날이 없습니다."
      + (Y.no.length ? " 발표일을 모으지 않은 " + Y.no.join(" · ") + "는 이 표에서 뺐습니다." : "") + " 발표일: SEC 8-K 접수 시각(" + (E.j.collected_at_kst || "시각 미확인") + " 한국시간 확인).");
  }
  function paint() {
    loadEarn();
    if (typeof books === "undefined" || typeof state === "undefined" || typeof atrOf !== "function" || typeof vsdTest !== "function") return;
    const prevEl = ["chartSqz", "chartVsd", "chartTrl", "chartFlp", "chartFee", "chartDcl", "chartVsp", "chartDd"].map(i => document.getElementById(i)).find(Boolean); if (!prevEl || !prevEl.parentNode) return;
    const box = document.getElementById("chartStz") || make(); if (prevEl.nextElementSibling !== box) prevEl.after(box);
    const sym = state.sym, b = sym ? books[sym] : null; if (!b || !b.rows) { box.hidden = true; box.textContent = ""; return; }
    box.hidden = false; box.textContent = ""; add(box, "b", "여러 번 멈췄던 가격대 · " + sym);
    const T = stzNow(b.rows); if (!T) { add(box, "p", "저장 일봉이 " + stzRows(b.rows).length + "일뿐이라(" + (STZ_MIN + 1) + "일부터) 찾지 않았습니다.", "cddw"); return; }
    const L = T.R[T.R.length - 1], c = L.c, N = T.near, far = p => (p / c - 1) * 100, x1 = p => "하루 폭의 " + (Math.abs(p - c) / T.atr).toFixed(1) + "배";
    const say = (z, p, w) => w + " " + span(z) + " (" + pct(far(p)) + ", " + z.n + "번)";
    add(box, "p", N.at ? "지금 종가 " + usd(c) + "는 " + N.at.n + "번 멈췄던 가격대 " + span(N.at) + " 안에 있습니다" : "종가 " + usd(c) + " · " + [N.dn ? say(N.dn, N.dn.hi, "아래") : "아래에는 없음", N.up ? say(N.up, N.up.lo, "위") : "위에는 없음"].join(" · "), "szbig");
    add(box, "p", "오르다 꺾이거나 내리다 돌아선 가격이 지난 1년에 두 번 이상 모인 곳입니다. 흔히 아래쪽을 지지선, 위쪽을 저항선이라 부르며 \"거기서 또 멈춘다\"고들 합니다. 정말 그랬는지는 아래에서 확인합니다.");
    if (T.Z.length) draw(box, T, sym);
    const dn = T.Z.filter(z => z.hi < c).slice(-SHOW), up = T.Z.filter(z => z.lo > c).slice(0, SHOW), R = up.slice().reverse().map(z => [z, z.lo]).concat(N.at ? [[N.at, null]] : [[null, c]], dn.slice().reverse().map(z => [z, z.hi]));
    if (T.Z.length) { const tb = table(box, sym + " 의 여러 번 멈췄던 가격대", [["가격대", ""], ["종가에서", ""], ["멈춘 횟수", "마지막 날"]]);
      R.forEach(([z, p]) => { const tr = add(tb, "tr"); if (!z || p == null) tr.dataset.on = "1"; const th = add(tr, "th", z ? span(z) : usd(c)); th.scope = "row"; if (!z) { add(th, "small", "마지막 종가"); add(tr, "td", "–"); add(tr, "td", "–"); return; }
        const d = add(tr, "td", p == null ? "안에 있음" : pct(far(p)), p == null ? "" : "num"); if (p != null) add(d, "small", x1(p)); const n = add(tr, "td", z.n + "번", "num"); add(n, "small", how(z)); add(n, "small", ymd(T.R[z.last].d)); });
      const more = T.Z.length - dn.length - up.length - (N.at ? 1 : 0); add(box, "p", (more > 0 ? "가까운 것부터 위아래 " + SHOW + "곳씩이며, 더 먼 " + more + "곳은 그림에만 있습니다. " : "") + "꺾임 = 오르다 내려온 날의 고가, 돌아섬 = 내리다 올라온 날의 저가. 하루 폭 = ATR 14(" + usd(T.atr) + ").", "cddq"); }
    else add(box, "p", "지난 1년에 두 번 이상 멈춘 가격대가 없습니다.", "cddw");
    const list = typeof stripOrder === "function" ? stripOrder().filter(s => books[s] && books[s].rows) : []; after(box, sym, list);
    if (list.length > 1) { add(box, "p", "내 관심종목은 지금", "szh"); const tb = table(box, "관심종목마다 바로 아래와 바로 위의 멈췄던 가격대", [["종목", "마지막 종가"], ["바로 아래", ""], ["바로 위", ""]]);
      list.forEach(s => { const Q = s === sym ? T : stzNow(books[s].rows), tr = add(tb, "tr"), th = add(tr, "th", s); th.scope = "row"; if (s === sym) tr.dataset.on = "1"; if (!Q) { add(tr, "td", "기록 부족"); add(tr, "td", "–"); return; }
        const e = Q.R[Q.R.length - 1]; add(th, "small", usd(e.c) + (e.d !== L.d ? " · " + ymd(e.d) : "")); if (Q.near.at) add(th, "small", "가격대 안(" + Q.near.at.n + "번)");
        [[Q.near.dn, "hi"], [Q.near.up, "lo"]].forEach(([z, k]) => { const td = add(tr, "td", z ? usd(z[k]) : "없음", z ? "num" : ""); if (z) add(td, "small", pct((z[k] / e.c - 1) * 100) + " · " + z.n + "번"); }); });
      add(box, "p", "관심종목 목록 순서 그대로이며 순위가 아닙니다.", "cddq"); }
    add(box, "small", "돌아선 날은 그 뒤 5거래일이 지나야 알 수 있어 최근 5거래일의 고점 · 저점은 아직 들어 있지 않습니다. 저장된 확정 일봉(분할 조정, 배당 미반영) " + L.d + " 종가까지 기준입니다. 지난 가격을 모은 것일 뿐 목표주가 · 예측이나 매수·매도 추천이 아닙니다.");
  }
  window.paintChartStz = paint;
  addEventListener("storage", e => { if (e.key !== null && e.key !== KEY) return; read(); const box = document.getElementById("chartStz"); if (box && !box.hidden) { try { paint(); } catch (x) { /* 다음에 그릴 때 */ } } });   // 백업 되살리기
  if (typeof window.paintChartMon === "function") { const prev = window.paintChartMon; window.paintChartMon = function () { try { prev(); } finally { try { paint(); } catch (e) { /* 이 칸이 실패해도 차트는 그대로 */ } } }; }
})();
