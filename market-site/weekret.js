// weekret.js — 차트 탭 "한 주 단위로 보면" 칸 (2026-12-22 개발 작업).
// 다른 칸은 하루(전날 종가 → 오늘 종가)나 한 달 단위로 센다. 이 칸은 저장 일봉을 달력의 한 주(월~금)로 묶어
// "지난주에 얼마 움직였나, 그 종목의 평소 한 주와 견주면 큰 편인가"를 센다.
//   한 주 등락(%) = (그 주 마지막 거래일 종가 ÷ 바로 앞 주 마지막 거래일 종가 − 1) × 100
// 끝난 주 = 그 주의 금요일 종가가 저장돼 있거나, 그 뒤의 주가 이미 저장된 주(휴장으로 목요일에 끝난 주 포함).
// 저장된 마지막 주가 금요일까지 오지 않았으면 "진행 중인 주"로 따로 적고 셈(가운데 값·주 수)에는 넣지 않는다.
// 함께 보이는 것: 기간(6개월 26주·1년 52주·전체) 가운데 값·평균, 오른 주·내린 주 수, 가장 크게 오른 주·내린 주, 등락 크기별 주 수, 최근 8주 막대, 이어진 주 수, 관심종목 표.
// 주마다 그 주와 앞 주의 종가만 쓴다(뒤의 주를 보지 않음). 지난 기록을 센 것일 뿐이다 — 방향·확률·예측·점수·순위·매수·매도 판단을 만들지 않는다.
// 커넥터·db 를 부르지 않는다(고른 기간만 localStorage "chart-wky"). 글자는 textContent 로만 넣는다.
// dayrange.js 다음에 불러온다. wkyRows·wkyMonday·wkyWeeks·wkyMed·wkyBins·wkyCalc 는 node 로 테스트할 수 있다.
const WKY_SPANS = [26, 52, 0], WKY_MIN = 8, WKY_EDGES = [-10, -5, -2, 0, 2, 5, 10], WKY_LIST = 8, WKY_EPS = 1e-9;   // 표시용 관습값: 끝난 주 8개 미만이면 세지 않음, 등락 구간 경계(%)
const wkyRows = rows => (Array.isArray(rows) ? rows : []).filter(x => x && !x.live && typeof x.d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(x.d) && isFinite(x.c) && x.c > 0);
// 그 날짜가 속한 주의 월요일(YYYY-MM-DD)과 요일(1 = 월 … 5 = 금)
function wkyMonday(d) { const t = new Date(d + "T00:00:00Z"), w = (t.getUTCDay() + 6) % 7; t.setUTCDate(t.getUTCDate() - w); return { k: t.toISOString().slice(0, 10), w: w + 1 }; }
// 확정 일봉(오래된 날이 앞) → 주마다 {k(월요일), d0(첫 거래일), d(마지막 거래일), c(마지막 종가), days(거래일 수), prev(앞 주 마지막 종가, 첫 주는 null), r(한 주 등락 %, 첫 주는 null), done(끝난 주인지)}
function wkyWeeks(rows) {
  const R = wkyRows(rows), out = []; let key = null;
  R.forEach(x => { const m = wkyMonday(x.d), w = out[out.length - 1];
    if (m.k !== key) { key = m.k; out.push({ k: m.k, d0: x.d, d: x.d, c: x.c, days: 1, wd: m.w }); return; }
    w.d = x.d; w.c = x.c; w.days += 1; w.wd = m.w; });
  out.forEach((w, i) => { w.prev = i ? out[i - 1].c : null; w.r = i ? (w.c / out[i - 1].c - 1) * 100 : null; w.done = i < out.length - 1 || w.wd >= 5; });
  return out;
}
function wkyMed(a) { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; }
// 등락 크기별 주 수: [~−10), [−10~−5), [−5~−2), [−2~0), [0~2), [2~5), [5~10), [10~) — 경계 값은 위 구간에 넣는다
function wkyBins(rs) { const out = WKY_EDGES.map(() => 0).concat(0); rs.forEach(r => { let k = 0; while (k < WKY_EDGES.length && r >= WKY_EDGES[k] - WKY_EPS) k++; out[k]++; }); return out; }
// 한 종목·기간 span(끝난 주 수, 0 = 전체). 등락을 잴 수 있는 끝난 주가 WKY_MIN 개 미만이면 ok:false
function wkyCalc(rows, span) {
  const W = wkyWeeks(rows), D = W.filter(w => w.done && w.r != null), S = span > 0 ? D.slice(-span) : D, n = S.length, tail = W.length ? W[W.length - 1] : null, live = tail && !tail.done && tail.r != null ? tail : null;
  if (n < WKY_MIN) return { ok: false, n, need: WKY_MIN, live };
  const rs = S.map(w => w.r), ab = rs.map(Math.abs), last = S[n - 1], med = wkyMed(rs), amed = wkyMed(ab), mean = rs.reduce((a, b) => a + b, 0) / n;
  const up = rs.filter(r => r > WKY_EPS).length, down = rs.filter(r => r < -WKY_EPS).length; let hi = 0, lo = 0, smaller = 0, bigger = 0, run = 0;
  for (let i = 1; i < n; i++) { if (rs[i] > rs[hi]) hi = i; if (rs[i] < rs[lo]) lo = i; }   // 같은 값이면 앞선 주
  for (let i = 0; i < n - 1; i++) { if (ab[i] < ab[n - 1] - WKY_EPS) smaller++; else if (ab[i] > ab[n - 1] + WKY_EPS) bigger++; }
  const sg = r => (r > WKY_EPS ? 1 : r < -WKY_EPS ? -1 : 0), s0 = sg(rs[n - 1]); if (s0) { for (let i = n - 1; i >= 0 && sg(rs[i]) === s0; i--) run++; }   // 마지막 끝난 주와 같은 방향으로 이어진 주 수(고른 기간 안에서)
  return { ok: true, span, n, full: span > 0 && n === span, from: S[0].d0, to: last.d, last, med, amed, mean, up, down, flat: n - up - down, best: S[hi], worst: S[lo],
    times: amed > 0 ? Math.abs(last.r) / amed : null, smaller, bigger, others: n - 1, run, dir: s0, bins: wkyBins(rs), recent: S.slice(-WKY_LIST), short: S.filter(w => w.days < 5).length, live };
}
if (typeof module !== "undefined") module.exports = { WKY_SPANS, WKY_MIN, WKY_EDGES, WKY_LIST, wkyRows, wkyMonday, wkyWeeks, wkyMed, wkyBins, wkyCalc };

if (typeof document !== "undefined" && typeof window !== "undefined") (function () {
  const KEY = "chart-wky"; let span = 52;
  try { const v = +localStorage.getItem(KEY); if (localStorage.getItem(KEY) != null && WKY_SPANS.includes(v)) span = v; } catch (e) { /* 기본 1년 */ }
  const add = (to, tag, text, c) => { const x = document.createElement(tag); if (c) x.className = c; if (text != null) x.textContent = text; to.appendChild(x); return x; };
  const n1 = v => Math.abs(v).toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 }), pct = v => (v == null ? "–" : (Math.abs(v) < 0.05 ? "" : v < 0 ? "\u2212" : "+") + n1(v) + "%"), size = v => (v == null ? "–" : "±" + n1(v) + "%");
  const tone = v => (v == null || Math.abs(v) < 0.05 ? "" : v > 0 ? "up" : "down"), per = (a, b) => (b ? Math.round(a / b * 100) + "%" : "–");
  const usd = v => "$" + v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }), ymd = d => d.slice(2).replace(/-/g, "/"), md = d => d.slice(5).replace("-", "/"), spanName = v => (v === 26 ? "6개월" : v === 52 ? "1년" : "전체");
  const binName = k => (k === 0 ? "\u2212" + Math.abs(WKY_EDGES[0]) + "% 아래" : k === WKY_EDGES.length ? "+" + WKY_EDGES[k - 1] + "% 이상" : sgn(WKY_EDGES[k - 1]) + " ~ " + sgn(WKY_EDGES[k]) + "%"), sgn = v => (v < 0 ? "\u2212" + Math.abs(v) : v > 0 ? "+" + v : "0");
  const wk = w => md(w.d0) + "~" + md(w.d);
  function make() {
    const st = document.createElement("style"), B = "#chartWky";
    st.textContent = B + "{align-items:stretch}" + B + " .wbtn{align-self:flex-start}" + B + " .wkybig{font-size:15px;color:var(--ink);font-weight:500}" + B + " .seg{align-self:flex-start;background:var(--bg);flex-wrap:wrap}" + B + " .seg button{min-height:40px;padding:6px 14px}"
      + B + " .wkyh{font-size:13px;color:var(--ink);font-weight:600;margin-top:6px}"
      + B + " .wkyl{display:flex;flex-direction:column;gap:7px;margin:2px 0}" + B + " .wkyr{display:grid;grid-template-columns:86px minmax(0,1fr) 58px;gap:8px;align-items:center;font-size:12.5px;color:var(--soft)}" + B + " .wkyr>.num:last-child{text-align:right;font-weight:600}" + B + " .wkyr>.num:first-child{white-space:nowrap}"
      + B + " .wkyt{position:relative;height:12px;border-radius:4px;background:var(--bg);overflow:hidden}" + B + " .wkyt::after{content:\"\";position:absolute;left:50%;top:0;bottom:0;width:1px;background:var(--muted)}"
      + B + " .wkyt i{position:absolute;top:0;bottom:0}" + B + " .wkyt i.up{left:50%;background:var(--up)}" + B + " .wkyt i.down{right:50%;background:var(--down)}"
      + B + " .wkybins{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:5px 8px;align-items:center;font-size:12.5px;color:var(--soft)}" + B + " .wkybins span.t{white-space:nowrap}" + B + " .wkybins span.n{white-space:nowrap;text-align:right;color:var(--ink)}"
      + B + " .wkybins i{display:block;height:12px;border-radius:3px;background:var(--bg);overflow:hidden}" + B + " .wkybins i u{display:block;height:100%;border-radius:3px;background:var(--ma20)}" + B + " .wkybins i.on u{background:var(--ma5)}"
      + B + " table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:12.5px}" + B + " th," + B + " td{padding:8px 2px;text-align:right;border-bottom:1px solid var(--line);font-weight:500;vertical-align:top;overflow-wrap:anywhere}"
      + B + " thead th{font-size:11.5px;color:var(--soft)}" + B + " th:first-child{text-align:left;width:24%}" + B + " tr[data-on] th{color:var(--ink);font-weight:700}" + B + " td.soft{color:var(--muted);font-family:var(--body)}"
      + B + " td small," + B + " th small{display:block;font-family:var(--body);font-size:10.5px;font-weight:400;color:var(--muted);line-height:1.35}";
    document.head.appendChild(st);
    const box = document.createElement("section"); box.id = "chartWky"; box.className = "cdd"; box.setAttribute("aria-label", "한 주 단위로 보면");
    box.addEventListener("click", e => {
      const b = e.target.closest("button[data-wkyspan]"); if (!b) return; span = +b.dataset.wkyspan;
      try { localStorage.setItem(KEY, String(span)); } catch (x) { /* 기억만 못 함 */ }
      paint(); const f = box.querySelector('[data-wkyspan="' + span + '"]'); if (f) f.focus({ preventScroll: true });
    });
    return box;
  }
  function segs(box) { const g = add(box, "div", null, "seg"); g.setAttribute("role", "group"); g.setAttribute("aria-label", "셀 기간"); WKY_SPANS.forEach(v => { const x = add(g, "button", spanName(v)); x.type = "button"; x.dataset.wkyspan = String(v); x.setAttribute("aria-pressed", String(v === span)); }); }
  function liveLine(box, L) { if (L) add(box, "p", "진행 중인 주(" + wk(L) + ", " + L.days + "거래일째): 앞 주 종가 " + usd(L.prev) + " → " + ymd(L.d) + " 종가 " + usd(L.c) + ", 여기까지 " + pct(L.r) + ". 금요일 종가가 아직 저장되지 않아 아래 셈에는 넣지 않았습니다.", "cddn"); }
  function paint() {
    if (typeof books === "undefined" || typeof state === "undefined") return;
    const after = ["chartDrg", "chartVrl", "chartRsl", "chartBst", "chartDfp", "chartEcm", "chartRch", "chartDsp", "chartLev", "chartHold", "chartHil", "chartDd"].map(i => document.getElementById(i)).find(Boolean); if (!after || !after.parentNode) return;
    const box = document.getElementById("chartWky") || make(); if (after.nextElementSibling !== box) after.after(box);
    const sym = state.sym, b = sym ? books[sym] : null, R = b && b.rows ? wkyRows(b.rows) : []; if (R.length < 2) { box.hidden = true; box.textContent = ""; return; }
    const T = wkyCalc(b.rows, span); box.hidden = false; box.textContent = ""; add(box, "b", "한 주 단위로 보면 · " + sym);
    if (!T.ok) { add(box, "p", "기록이 모자랍니다", "wkybig"); add(box, "p", "저장된 일봉으로 등락을 잴 수 있는 끝난 주가 " + T.n + "주뿐이라 견주지 않았습니다(" + T.need + "주 이상일 때 셉니다)."); liveLine(box, T.live); segs(box); return; }
    const L = T.last, per0 = T.full ? "최근 " + spanName(span) : span ? "기록 전체(" + spanName(span) + "보다 짧음)" : "저장된 전체", big = add(box, "p", null, "wkybig");
    big.appendChild(document.createTextNode("마지막 끝난 주 ")); add(big, "span", pct(L.r), "num " + tone(L.r)); big.appendChild(document.createTextNode(" · 평소 한 주 ")); add(big, "span", size(T.amed), "num");
    if (T.times != null) { big.appendChild(document.createTextNode(" (평소의 ")); add(big, "span", T.times.toFixed(1) + "배", "num"); big.appendChild(document.createTextNode(")")); }
    add(box, "p", "마지막으로 끝난 주(" + wk(L) + ")에는 앞 주 종가 " + usd(L.prev) + "에서 " + ymd(L.d) + " 종가 " + usd(L.c) + "로 " + pct(L.r) + " 움직였습니다. " + per0 + "(" + ymd(T.from) + " ~ " + ymd(T.to) + ", 끝난 주 " + T.n + "주)의 한 주 등락 크기는 가운데 값 " + size(T.amed) + "입니다.");
    liveLine(box, T.live);
    segs(box);
    add(box, "p", T.n + "주 가운데 오른 주 " + T.up + "주(" + per(T.up, T.n) + ") · 내린 주 " + T.down + "주" + (T.flat ? " · 그대로인 주 " + T.flat + "주" : "") + ". 한 주 등락의 가운데 값 " + pct(T.med) + " · 평균 " + pct(T.mean) + "."
      + (T.dir ? " 마지막 끝난 주까지 " + (T.dir > 0 ? "오른" : "내린") + " 주가 " + T.run + "주 이어졌습니다." : ""));
    add(box, "p", "마지막 끝난 주를 뺀 " + T.others + "주 가운데 그 주보다 작게 움직인 주 " + T.smaller + "주(" + per(T.smaller, T.others) + ") · 크게 움직인 주 " + T.bigger + "주" + (T.others - T.smaller - T.bigger ? " · 같았던 주 " + (T.others - T.smaller - T.bigger) + "주" : "") + "(오름·내림 구분 없는 크기로 견줌).");
    add(box, "p", "가장 크게 오른 주 " + wk(T.best) + "(" + ymd(T.best.d).slice(0, 2) + "년) " + pct(T.best.r) + " · 가장 크게 내린 주 " + wk(T.worst) + "(" + ymd(T.worst.d).slice(0, 2) + "년) " + pct(T.worst.r) + ".");
    add(box, "p", "최근 " + T.recent.length + "주", "wkyh");
    const wrap = add(box, "div", null, "wkyl"), top = Math.max(1, ...T.recent.map(w => Math.abs(w.r)));
    T.recent.slice().reverse().forEach(w => { const r = add(wrap, "div", null, "wkyr"); add(r, "span", wk(w), "num"); const t = add(r, "div", null, "wkyt"); t.setAttribute("aria-hidden", "true"); const c = tone(w.r); if (c) add(t, "i", null, c).style.width = (Math.abs(w.r) / top * 50).toFixed(1) + "%"; add(r, "span", pct(w.r), "num " + c); });
    add(box, "p", "한 주 등락 크기별 주 수", "wkyh");
    const g = add(box, "div", null, "wkybins"), max = Math.max(...T.bins), mine = wkyBins([L.r]).indexOf(1); g.setAttribute("role", "img"); g.setAttribute("aria-label", "한 주 등락 크기별 주 수: " + T.bins.map((c, k) => binName(k) + " " + c + "주").join(", "));
    T.bins.forEach((c, k) => { add(g, "span", binName(k) + (k === mine ? " ◀" : ""), "t num"); const i = add(g, "i", null, k === mine ? "on" : ""); add(i, "u").style.width = (max ? c / max * 100 : 0).toFixed(1) + "%"; add(g, "span", c + "주 · " + per(c, T.n), "n num"); });
    add(box, "p", "◀ 는 마지막 끝난 주(" + wk(L) + ")가 든 구간입니다. 구간 경계 값은 위 구간에 넣었습니다." + (T.short ? " 휴장이 끼어 거래일이 5일보다 적었던 주 " + T.short + "주도 한 주로 셌습니다." : ""), "cddq");
    const list = typeof stripOrder === "function" ? stripOrder().filter(s => books[s] && books[s].rows) : [];
    if (list.length > 1) {
      add(box, "p", "관심종목을 같은 기간(" + spanName(span) + ")으로 세면", "wkyh"); const t = add(box, "table"); t.setAttribute("aria-label", "관심종목마다 마지막 끝난 주 등락과 평소 한 주 등락 크기");
      const hr = add(add(t, "thead"), "tr"); [["종목", "끝난 주"], ["마지막 주", "평소의 몇 배"], ["평소 한 주", "크기 가운데 값"], ["오른 주", "내린 주"]].forEach(([h, s]) => { const th = add(hr, "th", h); th.scope = "col"; add(th, "small", s); });
      const tb = add(t, "tbody"); let diff = false;
      list.forEach(s => { const Q = s === sym ? T : wkyCalc(books[s].rows, span), tr = add(tb, "tr"), th = add(tr, "th", s); th.scope = "row"; if (s === sym) tr.dataset.on = "1"; add(th, "small", Q.n + "주");
        if (!Q.ok) { const c = add(tr, "td", "기록 부족", "soft"); c.colSpan = 3; diff = true; return; }
        if (Q.n !== T.n || Q.to !== T.to) diff = true; const td = add(tr, "td", pct(Q.last.r), "num " + tone(Q.last.r)); add(td, "small", Q.times == null ? "–" : Q.times.toFixed(1) + "배"); add(tr, "td", size(Q.amed), "num"); const u = add(tr, "td", Q.up + "주", "num"); add(u, "small", "내린 주 " + Q.down + "주"); });
      add(box, "p", "관심종목 목록 순서 그대로이며 순위가 아닙니다. 레버리지 ETF 는 따라가는 지수보다 크게 나옵니다." + (diff ? " 끝난 주 수가 다른 종목은 기록이 짧아 지나온 시기가 다릅니다." : ""), "cddq");
      const go = add(box, "button", "비교 탭에서 관심종목 전체와 보기", "wbtn"); go.type = "button"; go.id = "chartWkyGo";   // 누르면 weekcmp.js 가 비교 탭 "한 주 단위" 표를 연다(2026-12-23)
    }
    add(box, "small", "한 주 등락 = 그 주 마지막 거래일 종가 ÷ 바로 앞 주 마지막 거래일 종가 − 1. 한 주는 달력의 월~금이며, 금요일 종가가 저장돼 있거나 그 뒤의 주가 저장된 주만 \"끝난 주\"로 셉니다. 평소 한 주 = 오름·내림 구분 없는 크기의 가운데 값. "
      + "오른 주·내린 주 수는 그 기간에 주가가 전체로 올랐는지 내렸는지를 따라가며, 다음 주의 방향을 뜻하지 않습니다. 가격: 저장된 확정 일봉 " + R[0].d + " ~ " + R[R.length - 1].d + "(분할 조정, 배당 미반영). 지난 기록을 센 것일 뿐 앞으로 한 주에 얼마나 움직일지를 뜻하지 않으며, 매수·매도 추천이 아닙니다.");
  }
  window.paintChartWky = paint;
  // 2026-12-28 09:51: 비교 탭 "한 주 단위" 표(weekcmp.js wycGoPre)가 종목 이름을 눌러 이 칸으로 보낼 때 표의 기간(1년)으로 맞춘다. 목록 밖 값 · 같은 값이면 아무것도 안 함
  window.wkySetSpan = v => { if (v == null || v === "") return; const n = +v; if (!WKY_SPANS.includes(n) || n === span) return; span = n; try { localStorage.setItem(KEY, String(span)); } catch (e) { /* 기억만 못 함 */ } try { paint(); } catch (e) { /* 다음에 그릴 때 맞춰짐 */ } };
  if (typeof window.paintChartMon === "function") { const prev = window.paintChartMon; window.paintChartMon = function () { try { prev(); } finally { try { paint(); } catch (e) { /* 이 칸이 실패해도 차트는 그대로 */ } } }; }
})();
