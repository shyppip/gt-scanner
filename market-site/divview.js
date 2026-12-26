// divview.js — 차트 탭 "가격과 RSI 가 엇갈린 뒤(다이버전스)" 칸 (2026-12-25 개발 작업).
// "저점은 낮아졌는데 RSI 저점은 높아지면(상승 다이버전스) 곧 오른다", "고점은 높아졌는데 RSI 고점은 낮아지면(하락 다이버전스) 곧 내린다"는 흔한 말을 지난 기록에 대 본다.
// 저점 · 고점 = stopzone.js 의 stzTurns(앞뒤 5거래일을 합친 11일 가운데 가장 낮은 저가 · 가장 높은 고가). 뒤 5거래일이 지나야 알 수 있으므로 "확인된 날" = 그날 + 5거래일이고, 뒤 움직임은 확인된 날 종가부터 센다(고정 규칙 7-1).
// 견주는 것은 바로 이어진 저점 둘(고점 둘)이고 사이가 60거래일을 넘으면 견주지 않는다. RSI 는 app.js 의 rsi14 를 그 저점 · 고점 날에 읽는다(렌즈 탭의 다이버전스 줄과 같은 5일 · RSI 14).
// 견줄 상대 = 똑같이 저점이 낮아졌지만 RSI 저점도 함께 낮아진 때(고점은 반대). 그래야 "주가가 내려서"가 아니라 "엇갈려서"인지를 볼 수 있다.
// 히든 다이버전스(저점은 높아졌는데 RSI 저점은 낮아짐, 고점은 반대)도 같은 셈으로 본다(kind "hid"). 견줄 상대 = 똑같이 저점이 높아졌고 RSI 저점도 함께 높아진 때(고점은 반대).
// 5일 · 60일 · RSI 14 는 결과를 보기 전에 정한 값 — 결과를 보고 바꾸지 말 것(고정 규칙 7-9).
// 검증 셈(시기 수 · 윌슨 · 블록 부트스트랩 · 앞뒤 절반)은 volside.js 의 vsdTest 를 그대로 부른다. z "hi" = 엇갈림, "lo" = 함께 감, gap = 엇갈림 − 함께 감. 엇갈림이 없던 날도 "none" 으로 함께 넘겨야 묶음(블록)이 달력대로 나뉜다.
// "실적 발표가 낀 때를 빼면": 결과 기간(확인된 날 다음 날 ~ h 거래일 뒤) 안에 그 종목의 실적 발표가 종가에 처음 반영되는 날이 있으면 뺀다. 새 셈법 없이 volside.js vsdEarn · sqzview.js sqzEarnMarks · sqzEarnSplit 을 부르고, 발표일은 earnmove.js 의 window.emvDays(받는 것은 한 번)를 같이 쓴다. 저점 · 고점을 만들 때 낀 발표는 빼지 않는다.
// 지난 기록을 센 것일 뿐 — 예측 · 점수 · 순위 · 매수·매도 판단을 만들지 않는다. 커넥터를 부르지 않고 글자는 textContent 로만 넣는다.
// stopzone.js 바로 뒤에 불러온다. dvwPairs · dvwAfter · dvwLast 는 node 로 테스트할 수 있다(stzRows · stzTurns · rsi14 · vsd… 가 전역에 있어야 한다).
const DVW_HS = [5, 20], DVW_GAP = 60, DVW_MIN = 60, DVW_K = 5, DVW_KINDS = { div: ["div", "same"], hid: ["hid", "hsame"] };
const dvwPick = v => (DVW_HS.includes(+v) ? +v : 5), dvwKind = v => (v === "hid" ? "hid" : "div");
// 바로 이어진 저점 둘 · 고점 둘 → [{k "lo"|"hi", a, b (stzTurns 의 {i, p}), ra, rb 그날 RSI, t 확인된 날의 자리, z}] 확인된 날짜 순
// z: div 일반 다이버전스 · same 저점이 낮아지고(고점이 높아지고) RSI 도 함께 감 · hid 히든(저점은 높아졌는데 RSI 저점은 낮아짐, 고점은 반대) · hsame 저점이 높아지고(고점이 낮아지고) RSI 도 함께 감 · rest 그 밖(같은 값)
function dvwPairs(R) {
  const T = stzTurns(R), rs = rsi14(R), out = [];
  ["lo", "hi"].forEach(k => { const g = T.filter(x => x.k === k), s = k === "lo" ? 1 : -1; for (let j = 1; j < g.length; j++) { const a = g[j - 1], b = g[j], ra = rs[a.i], rb = rs[b.i]; if (b.i - a.i > DVW_GAP || ra == null || rb == null) continue;
    const dp = (b.p - a.p) * s, dr = (rb - ra) * s; out.push({ k, a, b, ra, rb, t: b.i + DVW_K, z: dp < 0 ? (dr > 0 ? "div" : "same") : dp > 0 && dr < 0 ? "hid" : dp > 0 && dr > 0 ? "hsame" : "rest" }); } });
  return out.sort((x, y) => x.t - y.t || (x.k < y.k ? 1 : -1));
}
// 마지막 일봉까지 알 수 있는 것 → {R, rs, P 모든 쌍, lo 가장 최근 저점 쌍, hi 가장 최근 고점 쌍} 또는 null(일봉 60일 이하)
function dvwLast(rows) { const R = stzRows(rows); if (R.length <= DVW_MIN) return null; const P = dvwPairs(R), g = k => P.filter(x => x.k === k).pop() || null; return { R, rs: rsi14(R), P, lo: g("lo"), hi: g("hi") }; }
// 날마다 그날 확인된 것 z(hi 엇갈림 · lo 함께 감 · none 없음)와 h 거래일 뒤 종가 등락 %. vsdTest 에 그대로 넣는 모양. kind "div"(처음 값) 일반 · "hid" 히든
function dvwAfter(rows, h, s, k, kind) {
  const R = stzRows(rows), at = {}, out = [], [on, off] = DVW_KINDS[dvwKind(kind)]; dvwPairs(R).forEach(x => { if (x.k === k) at[x.t] = x.z; });
  for (let t = DVW_MIN; t + h < R.length; t++) { const r = (R[t + h].c / R[t].c - 1) * 100; out.push({ s: s || "", t, d: R[t].d, e: R[t + h].d, z: at[t] === on ? "hi" : at[t] === off ? "lo" : "none", r, y: r > 0 ? 1 : 0 }); }
  return out;
}
if (typeof module !== "undefined") module.exports = { DVW_HS, DVW_MIN, dvwPick, dvwKind, dvwPairs, dvwLast, dvwAfter };

if (typeof document !== "undefined" && typeof window !== "undefined") (function () {
  const KEY = "chart-dvw", KEYZ = "chart-dvw-kind", NS = "http://www.w3.org/2000/svg", NMIN = 10, SHOW = 6, VIEW = 126; let h = 5, kind = "div"; const keep = vsdCache(160); const E = { st: "idle", j: null };
  // 실적 발표일은 처음 그릴 때 한 번 받고, 받으면 이 칸만 다시 그린다. 실패하면 그렇다고 적는다
  function loadEarn() { if (E.st !== "idle" || typeof window.emvDays !== "function" || typeof sqzEarnSplit !== "function" || typeof vsdEarn !== "function") return; E.st = "wait"; window.emvDays().then(j => { E.j = j; E.st = "ok"; }, () => { E.st = "bad"; }).then(() => { try { paint(); } catch (e) { /* 다음에 그릴 때 */ } }); }
  const marksOf = s => { if (!E.j) return null; const it = Object.prototype.hasOwnProperty.call(E.j.items, s) ? E.j.items[s] : null; return it ? sqzEarnMarks(it.days, stzRows(books[s].rows)) : books[s].type === "etf" ? [] : null; };
  const NAME = { lo: "상승 다이버전스", hi: "하락 다이버전스" }, TURN = { lo: "저점", hi: "고점" };
  const read = () => { try { h = dvwPick(localStorage.getItem(KEY)); kind = dvwKind(localStorage.getItem(KEYZ)); } catch (e) { /* 처음 값으로 */ } }; read();
  const add = (to, tag, text, c) => { const x = document.createElement(tag); if (c) x.className = c; if (text != null) x.textContent = text; to.appendChild(x); return x; };
  const usd = v => "$" + v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }), ymd = d => d.slice(2).replace(/-/g, "/"), r0 = v => Math.round(v * 100) + "%", pp = v => (v > 0 ? "+" : v < 0 ? "\u2212" : "") + Math.abs(v * 100).toFixed(1) + "%p";
  const pct = v => { const t = Math.abs(v).toFixed(1); return (t === "0.0" ? "" : v > 0 ? "+" : "\u2212") + t + "%"; }, tone = v => "num " + (Math.abs(v) < 0.05 ? "" : v > 0 ? "up" : "down");
  const what = x => (x.z === "div" ? NAME[x.k] : x.z === "hid" ? "히든 " + NAME[x.k] : "엇갈리지 않음");
  const move = (p, q, d) => (q.toFixed(d) === p.toFixed(d) ? "거의 같음" : q > p ? "높아짐" : "낮아짐");
  function make() {
    const st = document.createElement("style"), B = "#chartDvw";
    st.textContent = B + "{align-items:stretch}" + B + " .dwbig{font-size:15px;color:var(--ink);font-weight:500}" + B + " .dwh{font-size:13px;color:var(--ink);font-weight:600;margin-top:6px}" + B + " .seg{align-self:flex-start;background:var(--bg);max-width:100%}" + B + " .seg button{min-height:40px;padding:6px 12px}"
      + B + " .dwlg{display:flex;justify-content:space-between;gap:8px;font-size:12.5px}" + B + " svg{display:block;width:100%;height:auto}" + B + " table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:13px}" + B + " th," + B + " td{padding:7px 2px;text-align:right;border-bottom:1px solid var(--line);font-weight:500;vertical-align:top;overflow-wrap:anywhere}"
      + B + " thead th{font-size:12px;color:var(--soft)}" + B + " tr[data-on] th," + B + " tr[data-on] td{color:var(--ink);font-weight:700}" + B + " th:first-child{text-align:left;width:34%}" + B + " td small," + B + " th small{display:block;font-family:var(--body);font-size:10.5px;font-weight:400;color:var(--muted);line-height:1.35}";
    document.head.appendChild(st);
    const box = document.createElement("section"); box.id = "chartDvw"; box.className = "cdd"; box.setAttribute("aria-label", "가격과 RSI 가 엇갈린 뒤");
    box.addEventListener("click", e => { const k = e.target.closest("button[data-dvwh],button[data-dvwz]"); if (!k) return; const z = k.dataset.dvwz; if (z) kind = dvwKind(z); else h = dvwPick(k.dataset.dvwh); try { localStorage.setItem(z ? KEYZ : KEY, z ? kind : String(h)); } catch (x) { /* 기억만 못 함 */ } paint(); const f = box.querySelector(z ? '[data-dvwz="' + kind + '"]' : '[data-dvwh="' + h + '"]'); if (f) f.focus({ preventScroll: true }); });
    return box;
  }
  const table = (box, label, heads) => { const t = add(box, "table"); t.setAttribute("aria-label", label); const hr = add(add(t, "thead"), "tr"); heads.forEach(([a, c]) => { const x = add(hr, "th", a); x.scope = "col"; if (c) add(x, "small", c); }); return add(t, "tbody"); };
  // 위 = 종가, 아래 = RSI 14. 가장 최근 저점 둘 · 고점 둘을 같은 날짜끼리 이은 선. 엇갈린 쌍은 굵은 실선, 아니면 점선
  function draw(to, T, sym) {
    const s0 = Math.max(0, Math.min(T.R.length - VIEW, ...[T.lo, T.hi].filter(Boolean).map(x => x.a.i - 5))), A = T.R.slice(s0), G = T.rs.slice(s0), W = 340, L = 46, Rr = 8, n = A.length, x = i => L + (W - L - Rr) * i / Math.max(1, n - 1);
    const hi = Math.max(...A.map(r => r.h)), lo = Math.min(...A.map(r => r.l)), y = q => 10 + 112 * (hi - q) / (hi - lo || 1), g = G.filter(v => v != null), gh = Math.max(70, ...g), gl = Math.min(30, ...g), z = q => 142 + 62 * (gh - q) / (gh - gl);
    const s = document.createElementNS(NS, "svg"), el = (tag, at, text) => { const o = document.createElementNS(NS, tag); Object.keys(at).forEach(k => o.setAttribute(k, at[k])); if (text != null) o.textContent = text; s.appendChild(o); };
    s.setAttribute("viewBox", "0 0 " + W + " 214"); s.setAttribute("role", "img"); s.setAttribute("aria-label", sym + " 최근 " + n + "거래일 종가와 RSI, 가장 최근 저점 둘과 고점 둘을 이은 선");
    const tx = (q, t) => el("text", { x: L - 4, y: q + 3.5, "text-anchor": "end", "font-size": 10.5, fill: "var(--muted)" }, t), $ = p => "$" + (p >= 1000 ? Math.round(p).toLocaleString("en-US") : p.toFixed(p >= 100 ? 0 : 1));
    tx(y(hi), $(hi)); tx(y(lo), $(lo)); [70, 30].forEach(v => { el("line", { x1: L, x2: W - Rr, y1: z(v), y2: z(v), stroke: "var(--muted)", "stroke-dasharray": "3 3", "stroke-width": 1, opacity: 0.6 }); tx(z(v), String(v)); }); tx((z(70) + z(30)) / 2, "RSI");
    el("polyline", { points: A.map((r, i) => x(i).toFixed(1) + "," + y(r.c).toFixed(1)).join(" "), fill: "none", stroke: "var(--ink)", "stroke-width": 1.4, "stroke-linejoin": "round" });
    el("polyline", { points: G.map((v, i) => (v == null ? "" : x(i).toFixed(1) + "," + z(v).toFixed(1))).filter(Boolean).join(" "), fill: "none", stroke: "var(--soft)", "stroke-width": 1.4, "stroke-linejoin": "round" });
    [[T.lo, "var(--up)"], [T.hi, "var(--down)"]].forEach(([q, c]) => { if (!q) return; const on = q.z === "div" || q.z === "hid", i = q.a.i - s0, j = q.b.i - s0;
      [[y(q.a.p), y(q.b.p)], [z(q.ra), z(q.rb)]].forEach(([a, b]) => { el("line", Object.assign({ x1: x(i), y1: a, x2: x(j), y2: b, stroke: c, "stroke-width": on ? 2.4 : 1.4 }, on ? {} : { "stroke-dasharray": "4 3" })); el("circle", { cx: x(i), cy: a, r: 2.6, fill: c }); el("circle", { cx: x(j), cy: b, r: 2.6, fill: c }); }); });
    to.appendChild(s); const f = add(to, "div", null, "dwlg"); add(f, "small", ymd(A[0].d)); add(f, "small", ymd(A[n - 1].d));
    add(to, "p", "위 = 종가, 아래 = RSI 14. 색 선은 가장 최근 저점 둘(저가)과 고점 둘(고가)을 이은 것이고, 굵은 실선이면 엇갈림, 점선이면 엇갈리지 않음입니다.", "cddq");
  }
  function after(box, sym, list) {
    // 관심종목을 합친 셈은 고른 종목과 상관없으므로 기억해 두고 종목을 바꿔도 다시 쓴다(volside.js vsdCache, 2026-12-26). 이름표에 일봉 수 · 마지막 확정일 · 종가 · 발표일 상태가 들어 있어 자료가 바뀌면 다시 셈한다
    const syms = list.includes(sym) ? list : [sym].concat(list), last = s => stzRows(books[s].rows).slice(-1)[0] || {}, nameKey = s => s + ":" + books[s].rows.length + ":" + last(s).d + ":" + last(s).c, tail = "|" + h + "|" + kind + "|" + E.st, ok = E.st === "ok", M = {};
    ["lo", "hi"].forEach(k => { const one = s => keep("r" + k + nameKey(s) + tail, () => dvwAfter(books[s].rows, h, s, k, kind)), used = syms.filter(s => one(s).length), me = one(sym), many = used.length > 1, uk = k + used.map(nameKey).join("|") + tail;
      const all = many ? keep("a" + uk, () => { const g = [].concat(...used.map(one)); return { T: vsdTest(g, h), earn: ok ? vsdEarn(g, sqzEarnSplit, marksOf, h) : null }; }) : null;
      M[k] = { used: used.length, me: me.length ? keep("m" + k + nameKey(sym) + tail, () => vsdTest(me, h)) : null, all: all ? all.T : null, earn: all ? all.earn : ok && me.length ? keep("e" + k + nameKey(sym) + tail, () => vsdEarn(me, sqzEarnSplit, marksOf, h)) : null }; });
    add(box, "p", "엇갈린 뒤, 실제로 달랐나", "dwh");
    const hid = kind === "hid", gz = add(box, "div", null, "seg"); gz.setAttribute("role", "group"); gz.setAttribute("aria-label", "검증할 다이버전스"); [["div", "일반"], ["hid", "히든"]].forEach(([v, t]) => { const x = add(gz, "button", t); x.type = "button"; x.dataset.dvwz = v; x.setAttribute("aria-pressed", String(v === kind)); });
    const g = add(box, "div", null, "seg"); g.setAttribute("role", "group"); g.setAttribute("aria-label", "뒤로 볼 기간"); DVW_HS.forEach(v => { const x = add(g, "button", v + "거래일 뒤"); x.type = "button"; x.dataset.dvwh = String(v); x.setAttribute("aria-pressed", String(v === h)); });
    if (!M.lo.me && !M.lo.all) { add(box, "p", "저장 일봉이 모자라 검증할 수 없습니다(표본 부족).", "cddw"); return; }
    add(box, "p", (hid ? "히든 = 주가 저점은 높아졌는데 RSI 저점은 낮아짐(고점은 반대). 저점이 똑같이 높아졌어도(고점이 낮아졌어도)" : "저점이 똑같이 낮아졌어도(고점이 높아졌어도)") + " RSI 가 엇갈린 때와 함께 간 때로 나눠 견줍니다. 그래야 엇갈림 때문인지 볼 수 있습니다.");
    ["lo", "hi"].forEach(k => { const m = M[k], X = m.all || m.me, who = m.all ? "관심종목 전체" : sym, down = (k === "lo") !== hid, a = TURN[k] + "이 " + (down ? "낮아진" : "높아진"), same = "RSI " + TURN[k] + "도 함께 " + (down ? "낮아진" : "높아진") + " 때", name = (hid ? "히든 " : "") + NAME[k];
      add(box, "p", name + " (" + (hid ? (k === "lo" ? "흔히 오르던 쪽이 이어진다고 함" : "흔히 내리던 쪽이 이어진다고 함") : k === "lo" ? "흔히 오를 신호라 함" : "흔히 내릴 신호라 함") + ")", "dwh");
      const few = X.word === "few", good = k === "lo" ? X.gap > 0 : X.gap < 0;
      add(box, "p", few ? who + ": " + (X.hi.ds < NMIN || X.lo.ds < NMIN ? "서로 겹치지 않는 시기가 엇갈린 쪽 " + X.hi.ds + "번 · 함께 간 쪽 " + X.lo.ds + "번뿐이라" : "95% 구간을 셈할 만큼 자료가 모이지 않아") + " 차이를 말할 수 없습니다(표본 부족)."
        : who + ": " + a + " 때 가운데 " + h + "거래일 뒤 오른 비율이 엇갈린 때 " + r0(X.hi.up) + ", 함께 간 때 " + r0(X.lo.up) + "입니다. 차이 " + pp(X.gap) + " (95% 구간 " + pp(X.ci[0]) + " ~ " + pp(X.ci[1]) + "). "
          + (X.word === "none" ? "구간에 0이 들어 있어 차이가 있다고 말할 수 없습니다." : X.word === "flip" ? "앞 절반과 뒤 절반의 기록이 같은 쪽이 아니어서 믿기 어렵습니다." : (good ? "이 기록에서는 흔한 말과 같은 쪽이었습니다." : "이 기록에서는 흔한 말과 반대였습니다.") + " 다만 엇갈린 때가 " + X.hi.n + "번뿐이고 네 신호(일반 · 히든, 상승 · 하락)와 두 기간을 함께 보고 있어 우연일 수 있습니다." + (Math.min(Math.abs(X.ci[0]), Math.abs(X.ci[1])) < 0.02 ? " 구간 끝이 0에 아주 가까워, 다시 뽑으면 0이 들어갈 수도 있습니다." : "") + " 앞으로도 그렇다는 뜻은 아닙니다."));
      const cols = [[sym, m.me], ["관심종목 " + m.used + "개", m.all, "합쳐서 오른 비율"]].filter(c => c[1] || c[0] === sym), tb = table(box, name + " 뒤 " + h + "거래일 뒤 오른 비율", [[a + " 때", ""]].concat(cols.map(c => [c[0], c[2] || "오른 비율"])));
      [["hi", "엇갈린 때", name], ["lo", "함께 간 때", same], ["all", "모든 날", "견줄 기준"]].forEach(([z, t, c]) => { const tr = add(tb, "tr"), th = add(tr, "th", t); th.scope = "row"; add(th, "small", c);
        cols.forEach(([, Y]) => { const G = Y && Y[z], no = !G || !G.n, thin = !no && G.ds < NMIN, td = add(tr, "td", no ? "없음" : thin ? "표본 부족" : r0(G.up), no || thin ? "" : "num"); if (no) return; add(td, "small", "가운데 값 " + pct(G.med)); add(td, "small", G.n.toLocaleString("en-US") + (z === "all" ? "일" : "번") + " · 시기 " + G.ds + "번"); }); }); });
    earnPart(box, sym, M);
    const X = M.lo.all || M.lo.me; add(box, "small", ymd(X.d0) + " ~ " + ymd(X.d1) + "의 기록입니다. 저점 · 고점은 그 뒤 5거래일이 지나야 알 수 있어, 그 확인된 날 종가부터 " + h + "거래일 뒤를 셌습니다(저점 당일부터 세면 이미 오른 몫이 섞여 좋아 보입니다). 기준값(앞뒤 5거래일 · 60거래일 안 · RSI 14)은 결과를 보기 전에 정했습니다. 시기 = 종목이 달라도 같은 때는 한 번으로 센 수(" + NMIN + "번이 안 되면 표본 부족). 95% 구간은 날짜를 " + h + "일씩 묶어 1,000번 다시 뽑은 값입니다. 관심종목은 함께 움직이는 일이 많아 합쳐도 서로 독립이 아니고, 기간을 바꿔 가며 여러 번 보면 우연히 차이가 나 보이는 때가 생깁니다.");
  }
  // 빼기 전 · 발표 뺌 · 발표 낀 때만을 신호마다 한 표로. 발표가 낀 때만은 번수가 적어 구간을 셈하지 않는다
  function earnPart(box, sym, M) {
    if (E.st === "wait" || E.st === "idle" || (E.st === "ok" && !M.lo.earn && !M.hi.earn)) return;   // 받는 중이거나, ETF 만 있거나, 발표일을 모르는 종목뿐
    add(box, "p", "실적 발표가 낀 때를 빼면", "dwh").id = "dvwEarn";
    if (E.st !== "ok") { add(box, "p", "실적 발표일 파일(data/earn_days.json)을 읽지 못해 나눠 보지 못했습니다. 페이지를 다시 열어 주세요.", "cddw"); return; }
    add(box, "p", "실적 발표가 나오면 하루에 주가가 크게 움직이기도 해, 엇갈림과 상관없는 등락이 섞일 수 있습니다. 그래서 확인된 날 뒤 " + h + "거래일 안에 발표가 낀 때를 빼고 같은 셈을 다시 했습니다.");
    const no = new Set();
    ["lo", "hi"].forEach(k => { const Y = M[k].earn, name = (kind === "hid" ? "히든 " : "") + NAME[k], who = M[k].all ? "관심종목 합쳐서" : sym, good = Y && (k === "lo" ? Y.out.gap > 0 : Y.out.gap < 0); if (!Y) return; Y.no.forEach(s => no.add(s)); const O = Y.out;
      add(box, "p", name + "(" + who + "): " + (O.word === "few" ? (O.hi.ds < NMIN || O.lo.ds < NMIN ? "발표를 빼면 서로 겹치지 않는 시기가 엇갈린 쪽 " + O.hi.ds + "번 · 함께 간 쪽 " + O.lo.ds + "번뿐이라" : "95% 구간을 셈할 만큼 자료가 모이지 않아") + " 차이를 말할 수 없습니다(표본 부족)."
        : "발표를 뺀 차이 " + pp(O.gap) + " (95% 구간 " + pp(O.ci[0]) + " ~ " + pp(O.ci[1]) + "). " + (O.word === "none" ? "구간에 0이 들어 있어 차이가 있다고 말할 수 없습니다." : O.word === "flip" ? "앞 절반과 뒤 절반의 기록이 같은 쪽이 아니어서 믿기 어렵습니다." : (good ? "흔한 말과 같은 쪽" : "흔한 말과 반대쪽") + "이지만 엇갈린 때가 " + O.hi.n + "번뿐이고 여러 가지를 함께 보고 있어 우연일 수 있습니다." + (Math.min(Math.abs(O.ci[0]), Math.abs(O.ci[1])) < 0.02 ? " 구간 끝이 0에 아주 가까워, 다시 뽑으면 0이 들어갈 수도 있습니다." : ""))));
      const tb = table(box, name + ", 실적 발표가 낀 때를 빼기 전과 뺀 뒤 " + h + "거래일 뒤 오른 비율", [["구분", ""], ["엇갈린 때", ""], ["함께 간 때", ""]]);
      [["빼기 전", Y.raw], ["발표 뺌", O], ["발표 낀 때만", Y.inn]].forEach(([t, G]) => { const tr = add(tb, "tr"), th = add(tr, "th", t); th.scope = "row"; if (G === O) tr.dataset.on = "1";
        [G.hi, G.lo].forEach(g => { const thin = g.n && g.ds < NMIN, td = add(tr, "td", !g.n ? "없음" : thin ? "표본 부족" : r0(g.up), !g.n || thin ? "" : "num"); if (g.n) add(td, "small", g.n.toLocaleString("en-US") + "번 · 시기 " + g.ds + "번"); }); }); });
    add(box, "p", "저점 · 고점이 생기던 때에 낀 발표는 빼지 않았습니다. 빼기 전과 뺀 뒤의 차이가 우연인지는 셈하지 않아 \"발표 때문\"이라고 말할 수 없습니다." + (no.size ? " 발표일을 모으지 않은 " + [...no].join(" · ") + "는 이 표에서 뺐습니다." : "") + " 발표일: SEC 8-K 접수 시각(" + (E.j.collected_at_kst || "시각 미확인") + " 한국시간 확인).", "cddq");
  }
  const ago = (T, x) => { const n = T.R.length - 1 - x.t; return n === 0 ? "마지막 거래일에 확인" : n + "거래일 전에 확인"; };
  function paint() {
    if (typeof books === "undefined" || typeof state === "undefined" || typeof stzTurns !== "function" || typeof rsi14 !== "function" || typeof vsdTest !== "function") return;
    const prevEl = ["chartStz", "chartSqz", "chartVsd", "chartTrl", "chartFlp", "chartFee", "chartDcl", "chartVsp", "chartDd"].map(i => document.getElementById(i)).find(Boolean); if (!prevEl || !prevEl.parentNode) return;
    loadEarn();
    const box = document.getElementById("chartDvw") || make(); if (prevEl.nextElementSibling !== box) prevEl.after(box);
    const sym = state.sym, b = sym ? books[sym] : null; if (!b || !b.rows) { box.hidden = true; box.textContent = ""; return; }
    box.hidden = false; box.textContent = ""; add(box, "b", "가격과 RSI 가 엇갈린 뒤(다이버전스) · " + sym);
    const T = dvwLast(b.rows); if (!T) { add(box, "p", "저장 일봉이 " + stzRows(b.rows).length + "일뿐이라(" + (DVW_MIN + 1) + "일부터) 찾지 않았습니다.", "cddw"); return; }
    const L = T.R[T.R.length - 1], line = x => x ? what(x) : "견줄 짝 없음";
    add(box, "p", "최근 저점 둘: " + line(T.lo) + " · 최근 고점 둘: " + line(T.hi), "dwbig");
    add(box, "p", "주가 저점은 더 낮아졌는데 RSI 저점은 높아지면 상승 다이버전스, 주가 고점은 더 높아졌는데 RSI 고점은 낮아지면 하락 다이버전스라 부르며 \"곧 방향이 바뀐다\"고들 합니다. 정말 그랬는지는 아래에서 확인합니다.");
    if (T.lo || T.hi) { draw(box, T, sym);
      const tb = table(box, sym + " 의 가장 최근 저점 둘과 고점 둘", [["견준 두 날", ""], ["주가", ""], ["RSI 14", ""]]);
      [T.lo, T.hi].forEach(x => { if (!x) return; const tr = add(tb, "tr"), th = add(tr, "th", TURN[x.k] + " " + ymd(T.R[x.a.i].d).slice(3) + " → " + ymd(T.R[x.b.i].d).slice(3)); th.scope = "row"; add(th, "small", what(x)); add(th, "small", ago(T, x));
        const c = add(tr, "td", move(x.a.p, x.b.p, 2)); add(c, "small", usd(x.a.p)); add(c, "small", "→ " + usd(x.b.p)); const d = add(tr, "td", move(x.ra, x.rb, 1)); add(d, "small", x.ra.toFixed(1)); add(d, "small", "→ " + x.rb.toFixed(1)); });
      if ([T.lo, T.hi].some(x => x && x.z === "hid")) add(box, "p", "히든 = 주가 저점은 높아졌는데 RSI 저점은 낮아짐(고점은 반대). 흔히 가던 방향이 이어진다고 합니다. 정말 그랬는지는 아래에서 \"히든\"을 누르면 볼 수 있습니다.", "cddq"); }
    else add(box, "p", "60거래일 안에 이어진 저점 둘 · 고점 둘이 없습니다.", "cddw");
    const list = typeof stripOrder === "function" ? stripOrder().filter(s => books[s] && books[s].rows) : []; after(box, sym, list);
    const D = T.P.filter(x => x.z === kind && x.t >= DVW_MIN), Q = D.slice(-SHOW).reverse(), dn = kind === "hid" ? "히든 다이버전스" : "다이버전스(일반)"; add(box, "p", sym + " 의 최근 " + dn, "dwh");
    if (!Q.length) add(box, "p", "저장된 기간에 확인된 " + dn + "가 없습니다.");
    else { const tb = table(box, sym + " 의 최근 " + dn + "와 그 뒤 등락", [["확인된 날", ""], ["5거래일 뒤", ""], ["20거래일 뒤", ""]]);
      Q.forEach(x => { const tr = add(tb, "tr"), th = add(tr, "th", ymd(T.R[x.t].d)); th.scope = "row"; add(th, "small", what(x)); DVW_HS.forEach(n => { const e = T.R[x.t + n]; if (!e) { add(tr, "td", "아직"); return; } const r = (e.c / T.R[x.t].c - 1) * 100; add(tr, "td", pct(r), tone(r)); }); });
      add(box, "p", "모두 " + D.length + "번 가운데 최근 " + Q.length + "번입니다.", "cddq"); }
    if (list.length > 1) { add(box, "p", "내 관심종목은 지금", "dwh"); const tb = table(box, "관심종목마다 가장 최근 저점 둘과 고점 둘이 엇갈렸는지", [["종목", ""], ["저점 둘", ""], ["고점 둘", ""]]);
      list.forEach(s => { const Y = s === sym ? T : dvwLast(books[s].rows), tr = add(tb, "tr"), th = add(tr, "th", s); th.scope = "row"; if (s === sym) tr.dataset.on = "1"; if (!Y) { add(tr, "td", "기록 부족"); add(tr, "td", "–"); return; }
        const e = Y.R[Y.R.length - 1]; if (e.d !== L.d) add(th, "small", ymd(e.d) + " 기준"); [Y.lo, Y.hi].forEach(x => { const td = add(tr, "td", !x ? "짝 없음" : x.z === "div" ? "엇갈림" : x.z === "hid" ? "히든" : "아님"); if (x) add(td, "small", ago(Y, x)); }); });
      add(box, "p", "관심종목 목록 순서 그대로이며 순위가 아닙니다. 엇갈림 = 저점은 상승 다이버전스, 고점은 하락 다이버전스.", "cddq"); }
    add(box, "small", "저점 · 고점은 그 뒤 5거래일이 지나야 알 수 있어 최근 5거래일의 것은 아직 들어 있지 않습니다. 저장된 확정 일봉(분할 조정, 배당 미반영) " + L.d + " 종가까지 기준입니다. 지난 기록을 센 것일 뿐 예측이나 매수·매도 추천이 아닙니다.");
  }
  window.paintChartDvw = paint;
  addEventListener("storage", e => { if (e.key !== null && e.key !== KEY && e.key !== KEYZ) return; read(); const box = document.getElementById("chartDvw"); if (box && !box.hidden) { try { paint(); } catch (x) { /* 다음에 그릴 때 */ } } });   // 백업 되살리기
  if (typeof window.paintChartMon === "function") { const prev = window.paintChartMon; window.paintChartMon = function () { try { prev(); } finally { try { paint(); } catch (e) { /* 이 칸이 실패해도 차트는 그대로 */ } } }; }
})();
