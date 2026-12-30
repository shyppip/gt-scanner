// ytdcmp.js — 비교 탭 "올해 들어 · 분기별" 표 (2026-12-23 개발 작업).
// 관심종목마다 ① "올해" 보기: 올해 들어 등락(흔히 YTD 라고 부르는 값) · 같은 기간 QQQ 와의 차이(%p) · 올해 안에서 가장 깊었던 낙폭과 지금 올해 고점에서의 거리,
// ② "분기마다" 보기: 최근 네 분기(1~3·4~6·7~9·10~12월)의 등락을 한 표로 견준다. 머리글을 누르면 그 값 순으로 줄을 세운다(좋고 나쁨의 순위가 아님).
// 계산은 차트 탭 "올해 들어 · 분기별로 보면" 칸과 같은 함수(ytdview.js ytvCalc) — 두 화면 값이 늘 같다. 가격은 저장된 확정 일봉. 커넥터·db 는 부르지 않는다.
// QQQ 와의 차이는 두 등락의 뺄셈(%p)이며, 기준일(작년 마지막 거래일)과 마지막 시세일이 QQQ 와 같은 종목만 센다(다르면 "기준일 다름").
// 지난 기록을 센 것일 뿐 — 남은 기간의 방향·확률·예측·점수·매수·매도 판단을 만들지 않는다. 글자는 textContent 로만 넣는다.
// ytdview.js·compare.js(cmpScope*·cmpColor·cddGoTo)·zonecmp.js 다음에 불러온다. ytcQKeys·ytcRow·ytcSort·ytcCount·ytcQCount 는 node 로 테스트할 수 있다.
// 2026-12-30 17:10 개발 작업: 표를 그릴 때마다 화면의 줄(정렬 · 범위 · 보기 그대로)을 cmpexport.js 의 "ytd" 로 넘긴다 → 표 아래 "올해 · 분기 표 내보내기"(글 · CSV). 새 계산은 없다(ytcPack).
const YTC_KEYS = ["order", "r", "diff", "mdd", "q0", "q1", "q2", "q3"], YTC_VKEY = "cmp-ytd-view", YTC_VIEWS = [["올해", "y"], ["분기마다", "q"]], YTC_BASE = "QQQ", YTC_NQ = 4, YTC_EPS = 0.05;
// 마지막 분기 이름("2026-Q4")에서 거꾸로 n개 → 오래된 분기가 앞 ["2026-Q1", …, "2026-Q4"]
function ytcQKeys(last, n) {
  const m = /^(\d{4})-Q([1-4])$/.exec(String(last || "")); if (!m) return [];
  let y = +m[1], q = +m[2]; const out = [];
  for (let i = 0; i < n; i++) { out.unshift(y + "-Q" + q); q--; if (q < 1) { q = 4; y--; } }
  return out;
}
// T = ytvCalc 결과, yKey = 볼 해("2026"), qKeys = 볼 분기들, B = 기준 종목의 같은 해 묶음(ytvPeriods 의 한 칸) 또는 null → 표 한 줄
// diff 는 기준과 기준일·마지막 날이 모두 같을 때만(같은 두 날 사이의 등락끼리만 뺀다)
function ytcRow(sym, T, yKey, qKeys, B) {
  const r = { sym, ok: !!(T && T.ok), to: T && T.ok ? T.to : null, y: null, r: null, whole: false, mdd: null, fromHi: null, diff: null, same: false, isBase: false, q: [] };
  (qKeys || []).forEach((k, i) => { r["q" + i] = null; r.q.push(null); });
  if (!r.ok) return r;
  const y = T.years.find(p => p.k === yKey) || null;
  if (y) { r.y = y; r.r = y.r; r.whole = y.whole; r.mdd = y.mddA ? y.mdd : 0; r.fromHi = (T.close / y.hiC - 1) * 100;
    if (B && y.whole && B.whole && y.baseD === B.baseD && y.d === B.d) { r.same = true; r.diff = y.r - B.r; } }
  (qKeys || []).forEach((k, i) => { const p = T.quarters.find(x => x.k === k) || null; r.q[i] = p; r["q" + i] = p ? p.r : null; });
  return r;
}
// 값으로 줄을 세운다. 값이 없는 줄은 늘 맨 아래, 입력은 바꾸지 않는다. 같은 값이면 내 순서
function ytcSort(rows, key, dir) {
  if (key === "order" || YTC_KEYS.indexOf(key) < 0) return rows.slice();
  return rows.map((x, i) => ({ x, i, v: x[key] })).sort((a, b) => (a.v == null) - (b.v == null) || (a.v == null ? 0 : (a.v - b.v) * dir) || a.i - b.i).map(o => o.x);
}
const ytcMid = a => { const s = a.slice().sort((x, y) => x - y), n = s.length; return n ? (n % 2 ? s[n >> 1] : (s[n / 2 - 1] + s[n / 2]) / 2) : null; };
// "올해" 보기 요약: 센 종목 수, 오른·내린·그대로(±0.05% 안), 가운데 값, 온전하지 않은(기록이 해 중간에 시작된) 종목, 기준보다 더 오른·덜 오른 종목 수(기준 종목 자신은 뺌)
function ytcCount(rows, baseSym) {
  const L = rows.filter(x => x.r != null), C = { n: L.length, up: 0, down: 0, flat: 0, med: ytcMid(L.map(x => x.r)), part: L.filter(x => !x.whole).map(x => x.sym), cmp: 0, beat: [], lag: [], off: [] };
  L.forEach(x => { if (x.r > YTC_EPS) C.up++; else if (x.r < -YTC_EPS) C.down++; else C.flat++;
    if (x.sym === baseSym) return;
    if (x.diff == null) { C.off.push(x.sym); return; }
    C.cmp++; if (x.diff > YTC_EPS) C.beat.push(x.sym); else if (x.diff < -YTC_EPS) C.lag.push(x.sym); });
  return C;
}
// "분기마다" 보기 요약: 분기 칸마다 오른·내린 종목 수, 그리고 마지막 분기를 뺀 앞 분기들이 모두 온전히(앞 분기 종가부터) 저장된 종목 가운데 그 분기들에 모두 오른·모두 내린 종목
function ytcQCount(rows, nq) {
  const cols = []; for (let i = 0; i < nq; i++) { const L = rows.filter(x => x["q" + i] != null); cols.push({ n: L.length, up: L.filter(x => x["q" + i] > YTC_EPS).length, down: L.filter(x => x["q" + i] < -YTC_EPS).length }); }
  const full = rows.filter(x => { for (let i = 0; i < nq - 1; i++) { const p = x.q[i]; if (!p || !p.whole || p.last) return false; } return nq > 1; });
  const every = f => full.filter(x => { for (let i = 0; i < nq - 1; i++) if (!f(x["q" + i])) return false; return true; }).map(x => x.sym);
  return { cols, full: full.length, allUp: every(v => v > YTC_EPS), allDown: every(v => v < -YTC_EPS) };
}
// 내보내기로 넘길 줄: ytcRow 결과에서 글 · CSV 에 쓰는 값만 옮긴다(계산하지 않음). date = 마지막 시세일(내보내기의 "이어 붙인 날" 안내에 씀)
function ytcPack(x) {
  return { sym: x.sym, date: x.to, ok: x.ok, isBase: x.isBase, r: x.r, whole: x.whole, diff: x.diff, mdd: x.mdd, fromHi: x.fromHi, y: x.y, q: x.q.slice() };
}
if (typeof module !== "undefined") module.exports = { YTC_KEYS, YTC_VIEWS, YTC_BASE, YTC_NQ, ytcQKeys, ytcRow, ytcSort, ytcMid, ytcCount, ytcQCount, ytcPack };

if (typeof document !== "undefined" && typeof onShow !== "undefined") (function () {
  const S = { key: "order", dir: -1, view: "y" };
  try { const v = localStorage.getItem(YTC_VKEY); if (YTC_VIEWS.some(x => x[1] === v)) S.view = v; } catch (e) { /* 기본 "올해" */ }
  const make = (tag, text, cls) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; return x; };
  const $id = id => document.getElementById(id), ymd = d => d.slice(2).replace(/-/g, "/"), md = d => +d.slice(5, 7) + "/" + +d.slice(8, 10);
  const n1 = v => Math.abs(v).toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const pct = v => (v == null ? "–" : (Math.abs(v) < YTC_EPS ? "" : v < 0 ? "\u2212" : "+") + n1(v) + "%"), pp = v => (Math.abs(v) < YTC_EPS ? "같음" : (v < 0 ? "\u2212" : "+") + n1(v) + "%p");
  const tone = v => (v == null || Math.abs(v) < YTC_EPS ? "" : v > 0 ? "up" : "down"), names = L => (L.length ? "(" + L.join("·") + ")" : "");
  const yName = k => k.slice(2, 4) + "년", qName = k => k.slice(2, 4) + "년 " + k.slice(6) + "분기";
  function box() {
    let b = $id("cmpYtdBox");
    if (!b) {
      if (!$id("cmpFoot")) return null;
      b = make("section"); b.id = "cmpYtdBox"; b.setAttribute("aria-label", "올해 들어 등락과 분기별 등락 견주기");
      const st = make("style"), T = "#cmpYtdTable";
      st.textContent = "#cmpYtdBox{display:flex;flex-direction:column;gap:10px}#cmpYtdBox .dsh{margin:8px 0 -2px;font-size:15px}#cmpYtdView{align-self:flex-start}#cmpYtdView button{min-height:36px}"
        + T + " th," + T + " td{white-space:nowrap}" + T + " thead th{padding:0;vertical-align:bottom}" + T + " thead th:first-child{width:21%}" + T + ".ytcq thead th:first-child{width:20%}"
        + T + " thead th button{width:100%;min-height:44px;padding:9px 8px 9px 0;font-size:11.5px;line-height:1.3;text-align:right;color:var(--soft);white-space:normal;word-break:keep-all}" + T + " thead th:first-child button{text-align:left;padding-left:12px}"
        + T + " thead th button span," + T + " thead th button small{display:block}" + T + " thead th button small{font-size:10.5px;font-weight:400;color:var(--muted)}" + T + " thead th[aria-sort] button span{color:var(--ink);font-weight:600}"
        + T + " tbody th{vertical-align:top}" + T + " tbody th .go{padding:9px 2px 9px 12px}" + T + " td{padding:9px 8px 9px 0;font-size:13px;vertical-align:top}" + T + ".ytcq td{font-size:12.5px;padding-right:6px}" + T + ".ytcq thead th button{padding-right:6px}"
        + T + " td small{display:block;font-family:var(--body);font-size:10.5px;font-weight:400;color:var(--muted);line-height:1.4;white-space:normal;word-break:keep-all}" + T + " td small.ytcpart{color:var(--ma5)}"
        + T + " tr[data-base] th .go{color:var(--soft)}" + T + " td.ytcno{color:var(--muted)}" + T + " td.soft{color:var(--muted);font-family:var(--body);font-size:12px;white-space:normal}"
        + "@media (max-width:379px){" + T + " tbody th .go{padding-left:8px;gap:4px;font-size:12px}" + T + " thead th:first-child button{padding-left:8px}" + T + " td{padding-right:5px;font-size:12px}" + T + ".ytcq td{font-size:11.5px;padding-right:4px}" + T + " td small{font-size:10px}" + T + " thead th button{padding-right:5px}}";
      b.appendChild(st);
      b.appendChild(make("h2", "올해 들어 · 분기별 (지난 기록)", "dsh"));
      const g = make("div", null, "seg"); g.id = "cmpYtdView"; g.setAttribute("role", "group"); g.setAttribute("aria-label", "볼 것");
      YTC_VIEWS.forEach(([t, v]) => { const x = make("button", t); x.type = "button"; x.dataset.ytcv = v; g.appendChild(x); }); b.appendChild(g);
      b.appendChild(cmpScopeSeg("cmpYtdScope", "올해 들어 · 분기별"));
      const put = (tag, id, cls) => { const x = make(tag, null, cls); x.id = id; b.appendChild(x); return x; };
      put("p", "cmpYtdSum", "foot").setAttribute("role", "status");
      const t = make("table"); t.id = "cmpYtdTable"; put("div", "cmpYtdWrap", "tbl").appendChild(t);
      put("p", "cmpYtdFoot", "foot");
      b.addEventListener("click", e => {
        const v = e.target.closest("button[data-ytcv]"), s = e.target.closest("button[data-ytcs]"), o = e.target.closest("button[data-ytco]");
        if (v) { setView(v.dataset.ytcv); paint(); const f = b.querySelector('[data-ytcv="' + S.view + '"]'); if (f) f.focus({ preventScroll: true }); }
        else if (s) { const k = s.dataset.ytcs; if (k !== "order" && S.key === k) S.dir *= -1; else { S.key = k; S.dir = -1; } paint(); const f = b.querySelector('[data-ytcs="' + k + '"]'); if (f) f.focus({ preventScroll: true }); }
        else if (o) openChart(o.dataset.ytco);
      });
    }
    const a = ["cmpZonBox", "cmpFinBox", "cmpMixBox", "cmpHoldBox", "cmpHilBox", "cmpVspBox", "cmpMavBox", "cmpGapBox", "cmpWkdBox", "cmpStkBox", "cmpDcaBox", "cmpKrwBox", "cmpEmBox", "cmpUdBox", "cmpMonBox", "cmpDdBox", "cmpRelBox", "cmp24Box", "cmpFoot"].map($id).find(Boolean);   // 비교 탭 맨 아래
    if (a && b.previousElementSibling !== a) a.after(b);
    return b;
  }
  // 표 내보내기(cmpexport.js "ytd")에 화면 그대로 넘긴다. 실패해도 표는 그대로 둔다
  const give = info => { try { if (typeof cmpExpGive === "function") cmpExpGive("ytd", info); } catch (e) { /* 내보내기만 못 함 */ } };
  const sortName = (cols, lab) => { if (S.key === "order") return "내 순서"; const i = cols.findIndex(h => h[0] === S.key); return i < 0 ? "내 순서" : (lab ? lab(i) : cols[i][1]) + (S.dir < 0 ? " 높은 순" : " 낮은 순"); };
  function setView(v) { if (!YTC_VIEWS.some(x => x[1] === v) || v === S.view) return; S.view = v; S.key = "order"; S.dir = -1; try { localStorage.setItem(YTC_VKEY, v); } catch (e) { /* 기억만 못 함 */ } }
  function head(t, cols) {
    const hr = make("tr");
    cols.forEach(h => { const th = make("th"), bt = make("button"), on = S.key === h[0] && h[0] !== "order"; th.scope = "col"; bt.type = "button"; bt.dataset.ytcs = h[0];
      bt.appendChild(make("span", h[1] + (on ? (S.dir > 0 ? " ▲" : " ▼") : ""))); if (h[2]) bt.appendChild(make("small", h[2]));
      bt.setAttribute("aria-label", h[0] === "order" ? "내 순서로 되돌리기" : h[1] + " " + (h[2] || "") + " 순으로 정렬"); if (on) th.setAttribute("aria-sort", S.dir > 0 ? "ascending" : "descending");
      th.appendChild(bt); hr.appendChild(th); });
    t.appendChild(make("thead")).appendChild(hr); return t.appendChild(make("tbody"));
  }
  function line(tb, x, base) {
    const tr = make("tr"), th = make("th"), go = make("button", null, "go"); th.scope = "row"; go.type = "button"; go.dataset.ytco = x.sym;
    const dot = make("i"); dot.style.background = cmpColor(x.sym); go.appendChild(dot); go.appendChild(document.createTextNode(x.sym)); th.appendChild(go); tr.appendChild(th); tb.appendChild(tr);
    if (base && x.sym === base) tr.dataset.base = "1";
    return tr;
  }
  function paint() {
    if (typeof cmp === "undefined" || !cmp.ready || typeof ytvCalc !== "function" || !box()) return;
    try { cmpScopePaint(); } catch (e) { /* 범위 버튼 글자만 못 맞춤 */ }
    document.querySelectorAll("#cmpYtdView button").forEach(x => x.setAttribute("aria-pressed", String(x.dataset.ytcv === S.view)));
    const t = $id("cmpYtdTable"), sum = $id("cmpYtdSum"), wrap = $id("cmpYtdWrap"), foot = $id("cmpYtdFoot"); t.textContent = ""; foot.textContent = ""; wrap.hidden = true; t.className = S.view === "q" ? "ytcq" : "";
    const syms = cmpScopeNow(); if (!syms.length) { sum.textContent = cmpScope === "picked" ? CMP_SCOPE_EMPTY : "계산할 수 있는 종목이 없습니다."; give({ rows: [] }); return; }
    const calc = {}; syms.forEach(s => { calc[s] = ytvCalc(books[s].rows); });
    const okSyms = syms.filter(s => calc[s].ok), last = okSyms.map(s => calc[s].to).sort().pop();
    if (!last) { sum.textContent = "저장 일봉이 2일 미만이라 셀 수 있는 종목이 없습니다."; give({ rows: [] }); return; }
    const yKey = ytvKey(last, "y"), qKeys = ytcQKeys(ytvKey(last, "q"), YTC_NQ);
    // 기준(QQQ)은 표에 보일 종목 범위와 상관없이 저장 일봉이 있으면 쓴다
    const bT = books[YTC_BASE] && books[YTC_BASE].rows ? (calc[YTC_BASE] || ytvCalc(books[YTC_BASE].rows)) : null, B = bT && bT.ok ? (bT.years.find(p => p.k === yKey) || null) : null;
    const rows = syms.map(s => { const r = ytcRow(s, calc[s], yKey, qKeys, B); r.isBase = s === YTC_BASE; return r; });
    const now = yKey === String(new Date(Date.now() - 5 * 3600e3).getUTCFullYear()), yl = now ? "올해" : yName(yKey), odd = rows.filter(x => x.to && x.to !== last);
    wrap.hidden = false;
    if (S.view === "y") {
      t.setAttribute("aria-label", "종목별 " + yl + " 들어 등락, " + YTC_BASE + " 와의 차이, " + yl + " 안에서 가장 깊었던 낙폭");
      const cols = [["order", "종목", ""], ["r", yl + " 들어", "기준일"]]; if (B) cols.push(["diff", YTC_BASE + " 대비", "등락 차이"]); cols.push(["mdd", yl + " 낙폭", "지금 고점에서"]);
      const tb = head(t, cols);
      const sorted = ytcSort(rows, S.key, S.dir);
      sorted.forEach(x => {
        const tr = line(tb, x, B ? YTC_BASE : "");
        if (x.r == null) { const td = make("td", x.ok ? yName(yKey) + " 시세가 저장돼 있지 않음(마지막 시세일 " + ymd(x.to) + ")" : "저장 일봉이 2일 미만이라 셀 수 없음", "soft"); td.colSpan = cols.length - 1; tr.appendChild(td); return; }
        const a = make("td", pct(x.r), "num " + tone(x.r)); a.appendChild(make("small", x.whole ? ymd(x.y.baseD) + " 종가" : md(x.y.d0) + " 부터", x.whole ? "" : "ytcpart"));
        a.title = "$" + x.y.base.toFixed(2) + " (" + x.y.baseD + ") → $" + x.y.c.toFixed(2) + " (" + x.y.d + ")"; tr.appendChild(a);
        if (B) { const d = x.isBase ? make("td", "기준", "ytcno") : x.diff == null ? make("td", "–", "num ytcno") : make("td", pp(x.diff), "num " + tone(x.diff));
          d.appendChild(make("small", x.isBase ? "견주는 쪽" : x.diff == null ? "기준일 다름" : YTC_BASE + " " + pct(B.r))); tr.appendChild(d); }
        const m = make("td", x.y.mddA ? pct(x.mdd) : "없음", "num" + (x.y.mddA ? " down" : "")); m.appendChild(make("small", "지금 " + pct(x.fromHi)));
        m.title = x.y.mddA ? x.y.mddA + " 종가에서 " + x.y.mddB + " 종가까지 · " + yl + " 가장 높은 종가 $" + x.y.hiC.toFixed(2) + " (" + x.y.hiD + ")" : yl + " 가장 높은 종가 $" + x.y.hiC.toFixed(2) + " (" + x.y.hiD + ")"; tr.appendChild(m);
      });
      const C = ytcCount(rows, B ? YTC_BASE : "");
      if (!C.n) sum.textContent = yName(yKey) + " 시세가 저장된 종목이 없습니다.";
      else sum.textContent = ymd(last) + " 종가까지 " + yl + " 들어 오른 종목 " + C.up + "개 · 내린 종목 " + C.down + "개" + (C.flat ? " · 그대로 " + C.flat + "개" : "") + " / " + C.n + "개, 가운데 값 " + pct(C.med) + "."
        + (B ? " " + YTC_BASE + "(" + pct(B.r) + ")" + (C.cmp ? "보다 더 오른 종목 " + C.beat.length + "개" + names(C.beat) + " · 덜 오른 종목 " + C.lag.length + "개" + names(C.lag) + " / " + C.cmp + "개." : "와 같은 두 날로 견줄 종목이 없습니다.") : "")
        + (C.part.length ? " \"부터\"가 붙은 종목(" + C.part.join("·") + ")은 기록이 해 중간에 시작돼 온전한 " + yl + " 값이 아닙니다." : "");
      foot.textContent = (odd.length ? "마지막 거래일이 다른 종목: " + odd.map(x => x.sym + " " + ymd(x.to)).join(", ") + ". " : "")
        + yl + " 들어 = " + (now ? "작년" : "앞 해") + " 마지막 거래일 종가에서 저장된 마지막 종가까지의 등락(흔히 YTD 라고 부르는 값), 작은 글씨 = 그 기준일. "
        + (B ? YTC_BASE + " 대비 = 그 종목 등락 − " + YTC_BASE + " 등락(뺄셈, %p). 기준일과 마지막 시세일이 " + YTC_BASE + " 와 같은 종목만 세며 다르면 \"기준일 다름\"으로 둡니다. " : YTC_BASE + " 시세가 저장돼 있지 않아 견주는 칸은 뺐습니다. ")
        + yl + " 낙폭 = " + yl + " 안에서 종가가 그때까지의 가장 높은 값(시작 기준 종가 포함)에서 가장 많이 내려온 폭, \"지금\" = 마지막 종가가 " + yl + " 가장 높은 종가보다 얼마나 아래인지(장중 고가·저가는 쓰지 않음). 칸을 길게 누르거나 마우스를 올리면 가격과 날짜가 보입니다. "
        + "레버리지 ETF 는 따라가는 지수보다 크게 나옵니다. 차트 탭 \"올해\" 칸과 같은 계산입니다. 가격: 저장된 확정 일봉 종가(분할 조정, 배당 미반영 — 배당을 받은 종목은 실제 수익이 이보다 조금 큽니다)라 받아 둔 지금 가격은 넣지 않았습니다. 달러 기준이며 환율·수수료·세금은 넣지 않았습니다. "
        + "종목끼리 같이 움직여 \"N개\"는 서로 독립인 셈이 아닙니다. 머리글을 누르면 그 값 순으로 줄을 세웁니다(좋고 나쁨의 순위가 아님). 지난 기록을 센 것일 뿐 남은 기간의 방향을 뜻하지 않으며 매수·매도 추천이 아닙니다.";
      give({ scope: cmpScopeName(), sort: sortName(cols), rows: sorted.map(ytcPack), ytd: { view: "y", yKey, yl, now, last, base: YTC_BASE, B: B ? { r: B.r, baseD: B.baseD, d: B.d } : null, qKeys, sum: sum.textContent } });
      return;
    }
    // 분기마다
    t.setAttribute("aria-label", "종목별 최근 " + qKeys.length + "분기 등락");
    const cols = [["order", "종목", ""]].concat(qKeys.map((k, i) => ["q" + i, k.slice(6) + "분기", i === qKeys.length - 1 ? md(last) + " 까지" : yName(k)]));
    const tb = head(t, cols);
    const sorted = ytcSort(rows, S.key, S.dir);
    sorted.forEach(x => {
      const tr = line(tb, x, "");
      if (!x.ok) { const td = make("td", "저장 일봉이 2일 미만이라 셀 수 없음", "soft"); td.colSpan = cols.length - 1; tr.appendChild(td); return; }
      x.q.forEach(p => {
        if (!p) { const td = make("td", "–", "num ytcno"); td.appendChild(make("small", "기록 없음")); tr.appendChild(td); return; }
        const td = make("td", pct(p.r), "num " + tone(p.r)), e = [p.whole ? "" : md(p.d0) + " 부터", p.last && p.d !== last ? md(p.d) + " 까지" : ""].filter(Boolean).join(" · ");
        if (e) td.appendChild(make("small", e, "ytcpart")); td.title = "$" + p.base.toFixed(2) + " (" + p.baseD + ") → $" + p.c.toFixed(2) + " (" + p.d + ") · 거래일 " + p.days + "일"; tr.appendChild(td);
      });
    });
    const Q = ytcQCount(rows, qKeys.length), L = Q.cols[qKeys.length - 1], prevN = qKeys.length - 1;
    sum.textContent = qName(qKeys[qKeys.length - 1]) + "(" + ymd(last) + " 종가까지) 오른 종목 " + L.up + "개 · 내린 종목 " + L.down + "개 / " + L.n + "개. "
      + (Q.full ? "앞선 " + prevN + "분기(" + qName(qKeys[0]) + " ~ " + qName(qKeys[prevN - 1]) + ")가 모두 온전히 저장된 " + Q.full + "개 가운데 " + prevN + "분기 모두 오른 종목 " + Q.allUp.length + "개" + names(Q.allUp) + " · 모두 내린 종목 " + Q.allDown.length + "개" + names(Q.allDown) + "."
        : "앞선 " + prevN + "분기가 모두 온전히 저장된 종목이 없습니다.");
    foot.textContent = (odd.length ? "마지막 거래일이 다른 종목: " + odd.map(x => x.sym + " " + ymd(x.to)).join(", ") + ". " : "")
      + "분기 = 1~3월·4~6월·7~9월·10~12월, 분기 등락 = 앞 분기 마지막 거래일 종가에서 그 분기 마지막 종가까지. 맨 오른쪽 분기는 끝났는지 알 수 없어 \"까지\"로 적었고, \"부터\"가 붙은 칸은 기록이 분기 중간에 시작돼 온전한 석 달이 아닙니다(요약의 \"모두 오른\" 셈에 넣지 않음). "
      + "칸을 길게 누르거나 마우스를 올리면 가격·날짜·거래일 수가 보입니다. 레버리지 ETF 는 따라가는 지수보다 크게 나옵니다. 차트 탭 \"올해\" 칸의 분기별 막대와 같은 계산입니다. "
      + "가격: 저장된 확정 일봉 종가(분할 조정, 배당 미반영)라 받아 둔 지금 가격은 넣지 않았습니다. 달러 기준이며 환율·수수료·세금은 넣지 않았습니다. 분기가 " + prevN + "~" + qKeys.length + "개뿐이라 표본이 매우 적고, 종목끼리 같이 움직여 \"N개\"는 서로 독립인 셈이 아닙니다. "
      + "머리글을 누르면 그 값 순으로 줄을 세웁니다(좋고 나쁨의 순위가 아님). 지난 기록을 센 것일 뿐 다음 분기의 방향을 뜻하지 않으며 매수·매도 추천이 아닙니다.";
    give({ scope: cmpScopeName(), sort: sortName(cols, i => qName(qKeys[i - 1])), rows: sorted.map(ytcPack), ytd: { view: "q", yKey, yl, now, last, base: YTC_BASE, B: null, qKeys, sum: sum.textContent } });
  }
  const later = () => { if (currentTab === "compare") { try { paint(); } catch (e) { /* 이 표가 실패해도 다른 표는 그대로 둔다 */ } } };
  const prev = onShow.compare; onShow.compare = function () { if (prev) prev(); later(); };
  document.addEventListener("click", e => { if (!e.target.closest) return;
    if (e.target.closest("[data-cscope],#cmpPick")) setTimeout(later, 0); else if (e.target.closest("#chartYtdGo")) { showTab("compare"); cddGoTo("cmpYtdBox"); } }, true);   // 누른 버튼이 다시 그려지며 사라지므로 먼저(capture) 듣는다
  document.addEventListener("books-ready", () => setTimeout(later, 0));
})();
