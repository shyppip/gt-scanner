// daygrid.js — 비교 탭 "날마다 등락" 표 (2026-12-23 개발 작업, 로드맵 J).
// 관심종목을 줄로, 거래일 5일(또는 10일)을 칸으로 놓아 같은 날 무엇이 오르고 내렸는지 한 화면에서 본다. 오른쪽 끝은 그 기간 전체 등락. ◀ ▶ 로 그 거래일 수만큼 앞뒤로 넘긴다.
// 칸을 누르면 그 줄 바로 아래에 그 종목 그날의 종가 · 평소의 몇 배 · 거래량 · 같은 날 QQQ · 있던 일이 나온다. 날짜 머리글을 누르면 그날 등락 순으로 줄을 세운다(좋고 나쁨의 순위가 아님).
// 날마다 등락 · 평소 크기 · 거래량 배수 · 색 단계 · 있던 일은 차트 탭 "날마다 등락 달력"(daycal.js)의 dclDays · dclLevel · dclEvents 를 그대로 쓴다 — 두 화면 값이 늘 같다. 여기에 따로 계산을 만들지 않는다.
// 색 진하기는 줄마다 그 종목 자신의 평소 크기가 기준이다(변동이 큰 종목의 5%와 작은 종목의 5%는 색이 다르다). 숫자는 그대로 견주면 된다.
// 저장된 확정 일봉만 쓴다(장중 봉은 뺌). 커넥터 · db 는 쓰지 않고, localStorage 에는 5 · 10 고르기만 적는다. 글자는 textContent 로만 넣는다. 지난 기록일 뿐 — 예측 · 확률 · 점수 · 매수·매도 판단을 만들지 않는다.
// daycal.js · compare.js · rkrcmp.js 다음에 불러온다. dgrDates · dgrPage · dgrBackOf · dgrRow · dgrSort · dgrCount 는 node 로 테스트할 수 있다(dclRows · dclDays · dclLevel 이 전역에 있어야 함).
// 2026-12-23 22:3x: "5거래일 · 10거래일" 고르기(DGR_NS, 이 기기 localStorage DGR_KEY 에 기억). 좁은 화면(DGR_MQ)의 10일 보기는 칸이 좁아 소수점 없이 반올림해 적고(dgrShort), 날짜는 일만 · 달은 처음과 바뀌는 날에만 적는다. 계산은 5일 보기와 같다.
const DGR_N = 5, DGR_NS = [5, 10], DGR_KEY = "cmp-dgr-n", DGR_MQ = "(max-width:699px)";
// 저장된 글자 → 5 | 10. 모르는 값이면 5
function dgrPickN(v) { const n = Number(v); return DGR_NS.includes(n) ? n : DGR_N; }
// 좁은 칸에 넣을 글: 소수점 없이 반올림, 부호 붙임. 반올림해 0 이면 부호 없이 "0"
function dgrShort(v) { const s = Math.abs(v).toFixed(0); return (s === "0" ? "" : v < 0 ? "\u2212" : "+") + s; }
// 날짜들 → 칸마다 {week: 앞 칸과 다른 주(월~일)에 듦, month: 처음 칸이거나 앞 칸과 달이 다름}. 첫 칸의 week 은 false
function dgrMarks(days) {
  const wk = d => Math.floor((Date.parse(d + "T00:00:00Z") / 86400000 + 3) / 7);   // 1970-01-01 은 목요일 → +3 이면 월요일에 바뀐다
  return days.map((d, i) => ({ week: i > 0 && wk(d) !== wk(days[i - 1]), month: i === 0 || d.slice(0, 7) !== days[i - 1].slice(0, 7) }));
}
// [일봉 배열, …] → 한 종목이라도 하루 등락이 있는 거래일 모두(오래된 날이 앞, 겹침 없음). 종목마다 저장된 첫날은 전날 종가가 없어 뺀다
function dgrDates(list) { const s = new Set(); list.forEach(rows => dclRows(rows).slice(1).forEach(x => s.add(x.d))); return [...s].sort(); }
// n = 한 묶음의 거래일 수(없으면 5). back = 끝에서 몇 번째 묶음인지(0 = 마지막 묶음). 범위를 넘으면 끝에 맞춘다 → {back, max, days(오래된 날이 앞), before(이 묶음 바로 앞 거래일 | null)}
function dgrPage(dates, back, n = DGR_N) {
  const max = Math.max(0, Math.ceil(dates.length / n) - 1), b = Math.min(max, Math.max(0, Math.floor(Number(back)) || 0)), z = dates.length - b * n, a = Math.max(0, z - n);
  return { back: b, max, days: dates.slice(a, z), before: a > 0 ? dates[a - 1] : null };
}
// 그 날짜가 든 묶음 번호. 없는 날이면 0
function dgrBackOf(dates, d, n = DGR_N) { const i = dates.indexOf(d); return i < 0 ? 0 : Math.floor((dates.length - 1 - i) / n); }
// D = dclDays(rows) → 한 줄 {sym, med, cells[{d, r, lv}], sum(묶음 전체 등락 % | null), up(모두 오름), down(모두 내림)}
// sum = 마지막 날 종가 ÷ 첫날의 전날 종가 − 1. 하루라도 값이 없으면 세지 않는다(날 수가 다른 값을 나란히 놓지 않으려고)
function dgrRow(sym, D, days) {
  const cells = days.map(d => { const x = D.by[d]; return { d, r: x ? x.r : null, lv: x ? dclLevel(x.r, D.med) : 0 }; }), full = days.length > 0 && cells.every(c => c.r != null);
  return { sym, med: D.med, cells, sum: full ? (D.by[days[days.length - 1]].x.c / D.by[days[0]].prev - 1) * 100 : null, up: full && cells.every(c => c.r > 0), down: full && cells.every(c => c.r < 0) };
}
// key = "order" | "sum" | 날짜. 값이 없는 줄은 늘 맨 아래, 같은 값이면 내 순서. 입력은 바꾸지 않는다
function dgrSort(rows, key, dir) {
  if (key === "order") return rows.slice();
  const val = x => { if (key === "sum") return x.sum; const c = x.cells.find(y => y.d === key); return c ? c.r : null; };
  return rows.map((x, i) => ({ x, i, v: val(x) })).sort((a, b) => (a.v == null) - (b.v == null) || (a.v == null ? 0 : (a.v - b.v) * dir) || a.i - b.i).map(o => o.x);
}
// 날마다 [{d, up, down, n(값이 있는 종목 수)}]
function dgrCount(rows, days) { return days.map((d, i) => { const v = rows.map(x => x.cells[i].r).filter(r => r != null); return { d, up: v.filter(r => r > 0).length, down: v.filter(r => r < 0).length, n: v.length }; }); }
if (typeof module !== "undefined") module.exports = { DGR_N, DGR_NS, DGR_KEY, dgrPickN, dgrShort, dgrMarks, dgrDates, dgrPage, dgrBackOf, dgrRow, dgrSort, dgrCount };

if (typeof document !== "undefined" && typeof onShow !== "undefined") (function () {
  const S = { back: 0, n: DGR_N, last: null, key: "order", dir: -1, sel: null }, F = { started: false, earn: null, econ: null, div: null, bad: [] };
  const make = (tag, text, cls) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; return x; };
  const $id = id => document.getElementById(id), md = d => +d.slice(5, 7) + "/" + +d.slice(8), dow = d => "일월화수목금토"[new Date(d + "T00:00:00Z").getUTCDay()];
  const pct = (v, n = 1) => { const s = Math.abs(v).toFixed(n); return (+s === 0 ? "" : v < 0 ? "\u2212" : "+") + s + "%"; }, tone = v => (v > 0 ? "up" : v < 0 ? "down" : "");
  const usd = v => "$" + v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  try { S.n = dgrPickN(localStorage.getItem(DGR_KEY)); } catch (e) { /* 기본 5거래일 */ }
  const mq = typeof matchMedia === "function" ? matchMedia(DGR_MQ) : null, tight = () => S.n > DGR_N && !!(mq && mq.matches);
  function load() {
    F.started = true;
    const get = async (u, ok) => { const r = await fetch(u); if (!r.ok) throw new Error(String(r.status)); const j = await r.json(); if (!ok(j)) throw new Error("모양"); return j; };
    if (typeof window.emvDays === "function") window.emvDays().then(j => { F.earn = j.items; }).catch(() => { F.bad.push("실적"); }).then(later); else F.bad.push("실적");
    get("data/econ_days.json", j => j && j.kinds).then(j => { F.econ = j.kinds; }).catch(() => { F.bad.push("경제 발표"); }).then(later);
    get("data/dividends.json", j => j && j.symbols).then(j => { F.div = j.symbols; }).catch(() => { F.bad.push("배당"); }).then(later);
  }
  const eventsOf = (sym, d) => dclEvents(d, { earn: F.earn && F.earn[sym] && F.earn[sym].days, div: F.div && F.div[sym] && F.div[sym].history });
  function box() {
    let b = $id("cmpDgrBox");
    if (!b) {
      if (!$id("cmpFoot")) return null;
      b = make("section"); b.id = "cmpDgrBox"; b.setAttribute("aria-label", "날마다 등락 견주기");
      const st = make("style"), T = "#cmpDgrTable", B = "#cmpDgrBox";
      st.textContent = B + "{display:flex;flex-direction:column;gap:10px}" + B + " .dgrh{margin:8px 0 -2px;font-size:15px}"
        + B + " .dgrn{display:grid;grid-template-columns:44px minmax(0,1fr) 44px;gap:8px;align-items:center}" + B + " .dgrn .wbtn{min-height:44px;width:44px;padding:0;margin:0}" + B + " .dgrn .wbtn:disabled{opacity:.35}" + B + " .dgrn p{margin:0;text-align:center;font-size:14px;font-weight:600;color:var(--ink)}"
        + T + " thead th{padding:0;vertical-align:bottom}" + T + " thead th:first-child{width:19%}" + T + " thead th button{width:100%;min-height:44px;padding:8px 2px;font-size:12px;line-height:1.3;text-align:center;color:var(--soft);white-space:normal}" + T + " thead th:first-child button{text-align:left;padding-left:12px}"
        + T + " thead th button span," + T + " thead th button small{display:block}" + T + " thead th button small{font-size:11px;font-weight:400;color:var(--muted)}" + T + " thead th[aria-sort] button span{color:var(--ink);font-weight:600}"
        + T + " tbody th .go{padding:9px 0 9px 10px;gap:5px;min-height:44px}" + T + " td{padding:2px;text-align:center;font-size:12px}" + T + " td.dgrsum{padding:2px 8px 2px 2px;text-align:right}" + T + " td.up{color:var(--up)}" + T + " td.down{color:var(--down)}"
        + T + " .dgrc{width:100%;min-height:44px;padding:2px 0;border:0;border-radius:8px;background:transparent;color:var(--ink);font-family:var(--num);font-size:12px;font-variant-numeric:tabular-nums;position:relative;white-space:nowrap}" + T + " .dgrc[aria-pressed=true]{outline:2px solid var(--ma20);outline-offset:-1px}" + T + " td.dgrx{padding:4px 8px 10px;text-align:left;font-size:13px}" + T + " td.none{color:var(--muted)}"
        + T + " tfoot th," + T + " tfoot td{border-top:1px solid var(--line);border-bottom:0;padding:9px 2px;font-size:12px;color:var(--soft)}" + T + " tfoot th{padding-left:12px;font-weight:400}"
        + B + " .d1u{background:rgba(55,211,154,.13)}" + B + " .d2u{background:rgba(55,211,154,.29)}" + B + " .d3u{background:rgba(55,211,154,.48)}" + B + " .d1d{background:rgba(255,122,122,.13)}" + B + " .d2d{background:rgba(255,122,122,.29)}" + B + " .d3d{background:rgba(255,122,122,.46)}"
        + B + " .dgrm{position:absolute;top:4px;right:4px;display:flex;gap:2px}" + B + " s{width:6px;height:6px;border-radius:50%;display:inline-block;text-decoration:none}" + B + " s.earn{background:var(--ma5)}" + B + " s.econ{background:var(--ma20)}" + B + " s.div{background:var(--vwap)}" + T + " thead s{margin-left:3px;vertical-align:middle}"
        + B + " .dgrl{display:flex;flex-wrap:wrap;gap:4px 12px;font-size:12px;color:var(--soft)}" + B + " .dgrl span{display:inline-flex;align-items:center;gap:5px}" + B + " .dgrl u{width:14px;height:12px;border-radius:3px;display:inline-block;text-decoration:none}"
        + B + " .dgrd{border:1px solid var(--line);border-radius:10px;padding:10px 12px;background:var(--bg);display:flex;flex-direction:column;gap:4px;font-size:13px;color:var(--soft)}" + B + " .dgrd strong{font-size:14px;color:var(--ink)}" + B + " .dgrd p{margin:0}" + B + " .dgrd div{display:flex;justify-content:space-between;gap:10px}" + B + " .dgrd div span:last-child{text-align:right;color:var(--ink)}" + B + " .dgrd .up," + B + " .dgrd div span.up:last-child{color:var(--up)}" + B + " .dgrd .down," + B + " .dgrd div span.down:last-child{color:var(--down)}" + B + " .dgrd .wbtn{align-self:flex-start;margin-top:4px}"
        + T + " .dgrw{border-left:1px solid var(--line)}"
        + T + ".dgr10 thead th:first-child{width:16%}" + T + ".dgr10 thead th:last-child{width:10%}"
        + T + ".dgrt{table-layout:fixed}" + T + ".dgrt thead th:first-child{width:62px}" + T + ".dgrt thead th:last-child{width:42px}" + T + ".dgrt thead th button{padding:8px 0;font-size:11px}" + T + ".dgrt thead th button small{font-size:10px;white-space:nowrap}" + T + ".dgrt thead th:first-child button{padding-left:8px}" + T + ".dgrt thead s{width:5px;height:5px;margin-left:1px}"
        + T + ".dgrt tbody th .go{padding-left:6px;gap:4px;font-size:12px}" + T + ".dgrt td{padding:2px 1px}" + T + ".dgrt .dgrc{font-size:11px;border-radius:6px}" + T + ".dgrt td.dgrsum{padding:2px 5px 2px 0;font-size:11px}" + T + ".dgrt .dgrm{top:3px;right:0;left:0;justify-content:center}" + T + ".dgrt .dgrm s{width:5px;height:5px}" + T + ".dgrt tfoot th{padding-left:8px;font-size:11px}" + T + ".dgrt tfoot td{padding:9px 0;font-size:10px}" + T + ".dgrt td.dgrx{padding:4px 6px 10px}"
        + "@media (max-width:379px){" + T + " tbody th .go{padding-left:8px;gap:4px;font-size:12px}" + T + " thead th:first-child button," + T + " tfoot th{padding-left:8px}" + T + " .dgrc," + T + " td{font-size:11px}" + T + " td.dgrsum{padding-right:4px}}";
      b.appendChild(st); b.appendChild(make("h2", "날마다 등락 (지난 기록)", "dgrh")); b.appendChild(cmpScopeSeg("cmpDgrScope", "날마다 등락"));
      const seg = make("div", null, "seg cmpscope"); seg.id = "cmpDgrNs"; seg.setAttribute("role", "group"); seg.setAttribute("aria-label", "한 번에 볼 거래일 수"); DGR_NS.forEach(n => { const x = make("button", n + "거래일"); x.type = "button"; x.dataset.dgrk = n; seg.appendChild(x); }); b.appendChild(seg);
      const put = (tag, id, cls) => { const x = make(tag, null, cls); x.id = id; b.appendChild(x); return x; };
      put("p", "cmpDgrSum", "foot").setAttribute("role", "status");
      const nav = put("div", "cmpDgrNav", "dgrn"), bt = (t, dir, lab) => { const x = make("button", t, "wbtn"); x.type = "button"; x.dataset.dgrn = dir; x.setAttribute("aria-label", lab); nav.appendChild(x); };
      bt("◀", "1", "앞 5거래일"); const span = make("p"); span.id = "cmpDgrSpan"; nav.appendChild(span); bt("▶", "-1", "뒤 5거래일");
      const t = make("table"); t.id = "cmpDgrTable"; put("div", "cmpDgrWrap", "tbl").appendChild(t);
      put("div", "cmpDgrKey", "dgrl"); put("p", "cmpDgrFoot", "foot");
      const K = $idIn(b, "cmpDgrKey"); [["d1u", "d1d", "평소보다 작음"], ["d2u", "d2d", "평소의 1~2배"], ["d3u", "d3d", "2배 이상"]].forEach(([u, d, x]) => { const s = make("span"); s.appendChild(make("u", null, u)); s.appendChild(make("u", null, d)); s.appendChild(document.createTextNode(x)); K.appendChild(s); });
      [["earn", "실적"], ["econ", "물가·고용·연준"], ["div", "배당락"]].forEach(([k, x]) => { const s = make("span"); s.appendChild(make("s", null, k)); s.appendChild(document.createTextNode(x)); K.appendChild(s); });
      b.addEventListener("click", e => {
        const q = a => e.target.closest("button[" + a + "]"), n = q("data-dgrn"), s = q("data-dgrs"), c = q("data-dgrc"), o = q("data-dgro"), k = q("data-dgrk"); let f = "";
        if (n) { S.back += +n.dataset.dgrn; S.sel = null; if (S.key !== "sum") S.key = "order"; f = '[data-dgrn="' + n.dataset.dgrn + '"]'; }
        else if (s) { const k = s.dataset.dgrs; if (k !== "order" && S.key === k) S.dir *= -1; else { S.key = k; S.dir = -1; } f = '[data-dgrs="' + k + '"]'; }
        else if (c) { const v = c.dataset.dgrc; S.sel = S.sel === v ? null : v; f = '[data-dgrc="' + v + '"]'; }
        else if (k) {   // 보던 마지막 날이 든 묶음을 그대로 연다
          const nn = dgrPickN(k.dataset.dgrk), syms = cmpScopeNow(); if (nn !== S.n && S.back > 0 && S.last) S.back = dgrBackOf(dgrDates(syms.map(x => books[x].rows)), S.sel ? S.sel.split("|")[1] : S.last, nn);
          S.n = nn; try { localStorage.setItem(DGR_KEY, String(nn)); } catch (e2) { /* 기억 못 해도 동작 */ } f = '[data-dgrk="' + nn + '"]';
        }
        else { if (o) openChart(o.dataset.dgro); return; }
        paint(); const g = b.querySelector(f); if (g && !g.disabled) g.focus({ preventScroll: true });
      });
    }
    const a = ["cmpRkrBox", "cmpRtdBox", "cmpVrlBox", "cmpMcxBox", "cmpDrgBox", "cmpWkyBox", "cmpYtdBox", "cmpZonBox", "cmpRelBox", "cmpFoot"].map($id).find(Boolean);   // 비교 탭 맨 아래
    if (a && b.previousElementSibling !== a) a.after(b);
    return b;
  }
  const $idIn = (b, id) => b.querySelector("#" + id);
  function detail(to, D) {
    const [sym, d] = S.sel.split("|"), x = D[sym] && D[sym].by[d]; if (!x) return;
    const row = (k, v, c) => { const r = make("div"); r.appendChild(make("span", k)); r.appendChild(make("span", v, "num" + (c ? " " + c : ""))); to.appendChild(r); };
    const h = make("strong", sym + " · " + d + "(" + dow(d) + ") "); if (x.r != null) h.appendChild(make("span", pct(x.r, 2), tone(x.r))); to.appendChild(h);
    row("종가", (x.prev ? usd(x.prev) + " → " : "") + usd(x.x.c)); row("저가 ~ 고가", usd(x.x.l) + " ~ " + usd(x.x.h));
    if (x.r != null && D[sym].med > 0) row("평소 하루 등락(" + D[sym].med.toFixed(2) + "%)의", (Math.abs(x.r) / D[sym].med).toFixed(1) + "배");
    if (x.vx != null) row("거래량, 직전 20일 평균의", x.vx.toFixed(1) + "배");
    if (sym !== "QQQ" && books.QQQ && books.QQQ.rows) { const q = dclDays(books.QQQ.rows).by[d]; if (q && q.r != null) row("같은 날 QQQ", pct(q.r, 2), tone(q.r)); }
    eventsOf(sym, d).concat(dclEvents(d, { econ: F.econ })).forEach(e => to.appendChild(make("p", "· " + e.t)));
    const go = make("button", sym + " 차트 열기", "wbtn"); go.type = "button"; go.dataset.dgro = sym; to.appendChild(go);
  }
  function paint() {
    if (typeof cmp === "undefined" || !cmp.ready || typeof dclDays !== "function" || !box()) return;
    if (!F.started) load();
    try { cmpScopePaint(); } catch (e) { /* 범위 버튼 글자만 못 맞춤 */ }
    const t = $id("cmpDgrTable"), sum = $id("cmpDgrSum"), foot = $id("cmpDgrFoot"), parts = ["cmpDgrWrap", "cmpDgrKey"].map($id), nav = $id("cmpDgrNav");
    t.textContent = ""; foot.textContent = ""; const hide = v => { parts.forEach(x => { x.hidden = v; x.style.display = v ? "none" : ""; }); nav.style.display = v ? "none" : ""; }; hide(true);
    const syms = cmpScopeNow(); if (!syms.length) { sum.textContent = cmpScope === "picked" ? CMP_SCOPE_EMPTY : "계산할 수 있는 종목이 없습니다."; return; }
    const dates = dgrDates(syms.map(s => books[s].rows)), P = dgrPage(dates, S.back, S.n), days = P.days; S.back = P.back; if (!days.length) { sum.textContent = "저장된 일봉이 없습니다."; return; }
    const D = {}; syms.forEach(s => { D[s] = dclDays(books[s].rows); });
    if (S.sel) { const [a, d] = S.sel.split("|"); if (!D[a] || !D[a].by[d] || !days.includes(d)) S.sel = null; }
    if (S.key !== "order" && S.key !== "sum" && !days.includes(S.key)) S.key = "order";
    hide(false); const rows = syms.map(s => dgrRow(s, D[s], days)), C = dgrCount(rows, days), z = days[days.length - 1], tt = tight(), mk = dgrMarks(days), many = S.n > DGR_N, wkc = i => (many && mk[i].week ? "dgrw" : ""); S.last = z;
    t.className = many ? "dgr10" + (tt ? " dgrt" : "") : ""; document.querySelectorAll("#cmpDgrNs [data-dgrk]").forEach(x => x.setAttribute("aria-pressed", String(+x.dataset.dgrk === S.n)));
    nav.querySelector('[data-dgrn="1"]').setAttribute("aria-label", "앞 " + S.n + "거래일"); nav.querySelector('[data-dgrn="-1"]').setAttribute("aria-label", "뒤 " + S.n + "거래일");
    $id("cmpDgrSpan").textContent = (days[0].slice(0, 4) !== z.slice(0, 4) ? days[0].slice(0, 4) + "/" : z.slice(0, 4) + "년 ") + md(days[0]) + " ~ " + (days[0].slice(0, 4) !== z.slice(0, 4) ? z.slice(0, 4) + "/" : "") + md(z);
    nav.querySelector('[data-dgrn="1"]').disabled = P.back >= P.max; nav.querySelector('[data-dgrn="-1"]').disabled = P.back <= 0;
    t.setAttribute("aria-label", "종목별 " + days.length + "거래일 동안 날마다 등락과 전체 등락");
    const hr = make("tr"), headB = (k, a, small, lab) => { const th = make("th"), bt = make("button"), on = S.key === k && k !== "order"; th.scope = "col"; bt.type = "button"; bt.dataset.dgrs = k; const s = make("span", a + (on ? (S.dir > 0 ? " ▲" : " ▼") : "")); bt.appendChild(s); if (small) bt.appendChild(make("small", small)); bt.setAttribute("aria-label", lab); if (on) th.setAttribute("aria-sort", S.dir > 0 ? "ascending" : "descending"); th.appendChild(bt); hr.appendChild(th); return bt; };
    headB("order", "종목", "내 순서", "내 순서로 되돌리기");
    days.forEach((d, i) => { const ev = dclEvents(d, { econ: F.econ }), bt = headB(d, tt ? (mk[i].month ? +d.slice(5, 7) + "/" : "") + +d.slice(8) : md(d), dow(d), md(d) + " 등락 순으로 정렬" + (ev.length ? ", " + ev.map(e => e.t).join(", ") : "")); if (ev.length) { bt.lastChild.appendChild(make("s", null, "econ")); bt.title = ev.map(e => e.t).join(" · "); } if (wkc(i)) bt.parentNode.className = "dgrw"; });
    headB("sum", days.length + "일", "전체", days.length + "일 전체 등락 순으로 정렬");
    t.appendChild(make("thead")).appendChild(hr); const tb = t.appendChild(make("tbody"));
    dgrSort(rows, S.key, S.dir).forEach(x => {
      const tr = make("tr"), th = make("th"), go = make("button", null, "go"); th.scope = "row"; go.type = "button"; go.dataset.dgro = x.sym; const dot = make("i"); dot.style.background = cmpColor(x.sym); go.appendChild(dot); go.appendChild(document.createTextNode(x.sym)); th.appendChild(go); tr.appendChild(th);
      x.cells.forEach((c, i) => {
        if (c.r == null) { const td = make("td", "–", ("none " + wkc(i)).trim()); td.title = "저장된 값 없음"; tr.appendChild(td); return; }
        const td = make("td", null, wkc(i)), b = make("button", tt ? dgrShort(c.r) : pct(c.r).replace("%", ""), "dgrc" + (c.lv ? " d" + c.lv + (c.r > 0 ? "u" : "d") : "")), id = x.sym + "|" + c.d, ev = eventsOf(x.sym, c.d); b.type = "button"; b.dataset.dgrc = id; b.setAttribute("aria-pressed", String(S.sel === id));
        b.setAttribute("aria-label", x.sym + " " + md(c.d) + " " + pct(c.r, 2) + (ev.length ? ", " + ev.map(e => e.t).join(", ") : "")); if (ev.length) { const m = make("span", null, "dgrm"); [...new Set(ev.map(e => e.k))].forEach(k => m.appendChild(make("s", null, k))); b.appendChild(m); }
        td.appendChild(b); tr.appendChild(td);
      });
      tr.appendChild(make("td", x.sum == null ? "–" : pct(x.sum).replace("%", ""), "num dgrsum " + (x.sum == null ? "none" : tone(x.sum)))); tb.appendChild(tr);
      if (S.sel && S.sel.split("|")[0] === x.sym) { const r = make("tr"), td = make("td", null, "dgrx"), o = make("div", null, "dgrd"); o.id = "cmpDgrDay"; td.colSpan = days.length + 2; td.appendChild(o); r.appendChild(td); tb.appendChild(r); detail(o, D); }   // 누른 칸 바로 아래 — 표 밑에 두면 휴대폰에서 안 보인다
    });
    const fr = make("tr"), fh = make("th", "오름"); fh.scope = "row"; fr.appendChild(fh); C.forEach((c, i) => { const td = make("td", c.n ? (tt ? String(c.up) : c.up + "/" + c.n) : "–", ("num " + wkc(i)).trim()); td.title = "오른 종목 " + c.up + " · 내린 종목 " + c.down + " / " + c.n; fr.appendChild(td); }); fr.appendChild(make("td", "")); t.appendChild(make("tfoot")).appendChild(fr);
    try {   // 표 내보내기(cmpexport.js) — 방금 그린 줄을 그대로 넘긴다
      if (typeof cmpExpGive === "function") cmpExpGive("day", { scope: cmpScopeName(), days, sort: S.key === "order" ? "내 순서" : (S.key === "sum" ? days.length + "일 전체" : md(S.key)) + " 등락 " + (S.dir < 0 ? "높은" : "낮은") + " 순",
        rows: dgrSort(rows, S.key, S.dir).map(x => ({ sym: x.sym, date: z, med: x.med, sum: x.sum, cells: x.cells })) });
    } catch (e) { /* 내보내기 칸이 실패해도 표는 그대로 둔다 */ }
    const nm = L => L.length + "개" + (L.length ? "(" + L.join("·") + ")" : ""), last = C[C.length - 1], gone = rows.filter(x => x.sum == null).map(x => x.sym);
    sum.textContent = md(z) + "에 오른 종목 " + last.up + "개 · 내린 종목 " + last.down + "개 / " + last.n + "개. " + days.length + "거래일 내내 오른 종목 " + nm(rows.filter(x => x.up).map(x => x.sym)) + " · 내내 내린 종목 " + nm(rows.filter(x => x.down).map(x => x.sym)) + "." + (gone.length ? " 값이 없는 날이 있어 전체 등락을 비운 종목: " + gone.join("·") + "." : "");
    foot.textContent = "단위는 %입니다. " + (tt ? "화면이 좁아 날마다 칸은 소수점 없이 반올림해 적었습니다(칸을 누르면 소수 둘째 자리까지). 날짜는 일만 적고 달은 바뀔 때만, 맨 아래 줄은 오른 종목 수만 적습니다. " : "") + (many ? "세로줄은 주가 바뀌는 곳입니다. " : "") + "칸 = 그날 종가 ÷ 전날 종가 − 1(정규장 종가끼리), 오른쪽 끝 = 마지막 날 종가 ÷ 첫날의 전날 종가 − 1. 맨 아래 \"오름\" = 그날 오른 종목 수" + (tt ? "" : " / 값이 있는 종목 수") + ". 칸을 누르면 그날 자세한 값이, 날짜를 누르면 그날 등락 순 줄 세우기가 됩니다(좋고 나쁨의 순위가 아님). "
      + "색 진하기는 줄마다 그 종목 자신의 평소 하루 등락 크기(저장된 모든 날의 가운데 값)가 기준이라, 숫자가 같아도 종목마다 색이 다를 수 있습니다. 차트 탭 \"날마다 등락 달력\"과 같은 계산입니다. "
      + "가격: 저장된 확정 일봉(" + dates[dates.length - 1] + "까지, 분할 조정, 배당 미반영). 날짜는 미국 거래일입니다. 실적 발표일 SEC, 경제 발표일 미국 노동통계국·경제분석국·연준, 배당락일 Alpha Vantage — 점이 없다고 다른 소식이 없었다는 뜻은 아닙니다. "
      + (F.bad.length ? F.bad.join(" · ") + " 날짜 파일을 읽지 못해 그 점은 빠져 있습니다. " : "") + "종목끼리 같이 움직여 \"오른 종목 수\"는 서로 독립인 셈이 아닙니다. 지난 기록일 뿐이며 매수·매도 추천이 아닙니다.";
  }
  const later = () => { if (currentTab === "compare") { try { paint(); } catch (e) { /* 이 표가 실패해도 다른 표는 그대로 둔다 */ } } };
  const prev = onShow.compare; onShow.compare = function () { if (prev) prev(); later(); };
  document.addEventListener("click", e => { if (!e.target.closest) return; const go = e.target.closest("#chartDclGo");
    if (e.target.closest("[data-cscope],#cmpPick")) setTimeout(later, 0);
    else if (go) { const d = go.dataset.d, syms = cmpScopeNow(); S.back = dgrBackOf(dgrDates(syms.map(s => books[s].rows)), d, S.n); S.sel = go.dataset.sym + "|" + d; showTab("compare"); cddGoTo("cmpDgrBox"); } }, true);   // 누른 버튼이 다시 그려지며 사라지므로 먼저(capture) 듣는다
  document.addEventListener("books-ready", () => setTimeout(later, 0));
  if (mq && mq.addEventListener) mq.addEventListener("change", () => { if (S.n > DGR_N) later(); });   // 휴대폰을 눕히면 소수점까지 보이는 모양으로
})();
