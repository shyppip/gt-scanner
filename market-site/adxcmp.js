// adxcmp.js — 비교 탭 "ADX 추세 세기" 표 (2026-12-27 개발 작업).
// 관심종목마다 지금 ADX 14(Wilder)와 구간(강한 오름 · 강한 내림 · 추세 약함 · 그 사이), 그 구간 며칠째인지, +DI − −DI 차이, 5거래일 전보다 ADX 가 세졌는지 약해졌는지,
// 주봉 ADX(값 · 구간 · 몇 주째), 고른 기간에 구간마다 머문 날의 몫을 한 표로 견준다. 머리글을 누르면 그 값 순으로 줄을 세운다(좋고 나쁨의 순위가 아님).
// 계산은 차트 탭 "추세가 강했던 날 · 약했던 날 뒤 (ADX)" 칸과 같은 함수(adxzone.js adzTable · adzWeek · adzWkCell) — 두 화면 값이 늘 같다. 이 파일에 ADX 셈을 따로 만들지 않는다.
// 25 · 20 · 14 · 5거래일 전은 널리 쓰는 관습값으로 고정이며 결과를 보고 바꾸지 않는다(고정 규칙 7-9). 가격은 저장된 확정 일봉. 커넥터 · db 는 부르지 않는다.
// 지금 상태를 잰 것일 뿐 — 신호 · 확률 · 예측 · 점수 · 매수 · 매도 판단을 만들지 않는다. 글자는 textContent 로만 넣는다.
// 2026-12-27 17:50 회차: 표를 그릴 때마다 cmpExpGive("adx", …)로 넘겨 표 아래 "ADX 표 내보내기"(cmpexport.js)가 글 · CSV 로 옮겨 적는다.
// 2026-12-27 18:10: 차트 탭 ADX 칸 "비교 탭에서 관심종목 전체와 보기" 단추(#chartAdxGo)를 받아 같은 기간으로 이 표를 연다(macdcmp.js #chartMcxGo 와 같은 방식).
// 2026-12-27 18:51: 표 아래 "차트 탭 ADX 칸에서 보기" — 종목을 고르고 누르면 그 종목 차트의 ADX 칸이 같은 기간으로 열린다(adcPickSym · #cmpAdxGoSel · #cmpAdxChart, quickfind.js qfGo · adxzone.js adzSetSpan).
// adxzone.js · compare.js(cmpScope* · cmpColor · cddGoTo) · togcmp.js 다음에 불러온다. adcSpan · adcRow · adcSort · adcCount 는 node 로 테스트할 수 있다.
const ADC_KEYS = ["order", "adx", "di", "ch", "wk", "strong"], ADC_NKEY = "cmp-adx-span", ADC_SPANS = [[252, "1년"], [0, "전체"]], ADC_FLAT = 0.05;
const ADC_ZN = { up: "강한 오름", dn: "강한 내림", weak: "추세 약함", mid: "그 사이" };
// 2026-12-27 18:51: "차트 탭 ADX 칸에서 보기" 고르기 칸의 처음 값 — 전에 고른 종목이 표에 있으면 그것, 아니면 표 맨 위(지금 정렬) 종목, 없으면 ""
function adcPickSym(list, prev) { const a = Array.isArray(list) ? list.filter(x => typeof x === "string" && x) : []; return a.indexOf(prev) >= 0 ? prev : a[0] || ""; }
// 저장된 글자 · 버튼 값 → 고를 수 있는 기간(252 · 0). 모르는 값은 1년
function adcSpan(v) { const n = Number(v); return v !== null && v !== "" && v !== undefined && ADC_SPANS.some(x => x[0] === n) ? n : 252; }
// T = adzTable(rows, span) 결과, K = adzWeek(rows) 결과(없어도 됨 — 없으면 주봉 칸은 "못 셈"), span = 고른 기간 → 표 한 줄. 기록이 모자라면(T.ok 아님) 값은 모두 null
//   adx · pdi · mdi = 마지막 거래일 값, zone = 구간, run = 그 구간에 이어서 머문 거래일 수(센 기간 첫날까지만 셈 — cut 이면 그 앞은 모름)
//   di = +DI − −DI(+ 면 오름 쪽이 위), prev5 = 5거래일 전 ADX, ch = adx − prev5(없으면 null), chK = "up"(세짐) | "dn"(약해짐) | "flat"(±0.05 안)
//   nUp · nDn · nWeak · nMid = 센 기간에 구간마다 머문 날 수, strong = (nUp + nDn) ÷ total × 100(강한 추세 날의 몫 %), weakP = nWeak ÷ total × 100
//   wk = 주봉 ADX 값(못 세면 null), wkZone · wkRun · wkPart = 주봉 구간 · 몇 주째 · 마지막 주가 덜 끝났을 수 있음, wkSub = adzWkCell 의 작은 글 줄, wkDiff = 일봉과 주봉 구간이 다름(둘 다 셀 때)
function adcRow(sym, T, span, K) {
  const r = { sym, ok: !!(T && T.ok), n: T ? (T.ok ? T.total : T.n) : 0, need: T && T.need ? T.need : 30, full: false, to: null, c: null, adx: null, pdi: null, mdi: null, zone: null, run: null, cut: false,
    di: null, prev5: null, ch: null, chK: null, nUp: null, nDn: null, nWeak: null, nMid: null, strong: null, weakP: null, total: 0,
    wk: null, wkZone: null, wkRun: null, wkPart: false, wkSub: [], wkDiff: false };
  const C = typeof adzWkCell === "function" ? adzWkCell(K) : { v: "–", sub: ["못 셈"] };
  r.wkSub = C.sub; if (K && K.ok && K.now) { r.wk = K.now.adx; r.wkZone = K.now.zone; r.wkRun = K.now.run; r.wkPart = !!K.partial; }
  if (!r.ok) return r;
  const L = T.R.length - 1;
  r.full = !span || T.total === span; r.to = T.R[L].d; r.c = T.R[L].c; r.adx = T.now; r.pdi = T.pdi; r.mdi = T.mdi; r.zone = T.zone; r.run = T.run; r.cut = L - T.run + 1 <= T.from;
  r.di = T.pdi - T.mdi; r.prev5 = T.prev5; r.ch = T.prev5 == null ? null : T.now - T.prev5; r.chK = r.ch == null ? null : Math.abs(r.ch) < ADC_FLAT ? "flat" : r.ch > 0 ? "up" : "dn";
  r.total = T.total; r.nUp = T.up.idx.length; r.nDn = T.dn.idx.length; r.nWeak = T.weak.idx.length; r.nMid = T.total - r.nUp - r.nDn - r.nWeak;
  r.strong = T.total ? (r.nUp + r.nDn) / T.total * 100 : null; r.weakP = T.total ? r.nWeak / T.total * 100 : null;
  r.wkDiff = r.wkZone != null && r.zone != null && r.wkZone !== r.zone;
  return r;
}
// 값으로 줄을 세운다. 값이 없는 줄은 늘 맨 아래, 입력은 바꾸지 않는다. 같은 값이면 내 순서
function adcSort(rows, key, dir) {
  if (key === "order" || ADC_KEYS.indexOf(key) < 0) return rows.slice();
  return rows.map((x, i) => ({ x, i, v: x[key] })).sort((a, b) => (a.v == null) - (b.v == null) || (a.v == null ? 0 : (a.v - b.v) * dir) || a.i - b.i).map(o => o.x);
}
// 요약: 마지막 거래일이 가장 늦은 날(k)인 종목만 세어 구간마다 종목(up · dn · weak · mid), 그날 구간이 바뀐 종목(fresh = run 1),
// 5거래일 전보다 ADX 가 세진(chUp) · 약해진(chDn) 종목, 일봉과 주봉 구간이 다른 종목(wkDiff), 마지막 거래일이 다른 종목(odd), 기록이 모자란 종목(few)
function adcCount(rows) {
  const L = rows.filter(x => x.ok), k = L.map(x => x.to).sort().pop() || null, S = L.filter(x => x.to === k), pick = f => S.filter(f).map(x => x.sym);
  return { n: L.length, k, day: S.length, up: pick(x => x.zone === "up"), dn: pick(x => x.zone === "dn"), weak: pick(x => x.zone === "weak"), mid: pick(x => x.zone === "mid"),
    fresh: pick(x => x.run === 1), chUp: pick(x => x.chK === "up"), chDn: pick(x => x.chK === "dn"), wkDiff: pick(x => x.wkDiff),
    odd: L.filter(x => x.to !== k).map(x => x.sym), few: rows.filter(x => !x.ok).map(x => x.sym) };
}
// 2026-12-27 20:11: 차트 탭 단추("비교 탭에서 관심종목 전체와 보기")로 왔을 때 표에서 표시할 "보던 종목" — from 이 줄 목록(syms)에 있으면 그 티커, 없거나 비면 ""
function adcFromMark(from, syms) { return typeof from === "string" && from !== "" && Array.isArray(syms) && syms.indexOf(from) >= 0 ? from : ""; }
// 요약 끝에 덧붙일 글: 표에 있으면 그 줄을 표시했다는 말, 지금 범위(관심종목 · 고른 종목) 밖이면 표에 없다는 말, 온 종목이 없으면 ""
function adcFromSay(from, mark) { if (typeof from !== "string" || !from) return ""; return mark ? " 차트에서 보던 " + from + " 줄을 옅은 바탕 · 왼쪽 세로줄로 표시했습니다." : " 차트에서 보던 " + from + " 은(는) 지금 범위의 표에 없습니다(범위를 '관심종목 전체'로 바꾸거나 관심종목에 넣으면 보입니다)."; }
if (typeof module !== "undefined") module.exports = { adcFromMark, adcFromSay, adcPickSym, ADC_KEYS, ADC_SPANS, ADC_ZN, adcSpan, adcRow, adcSort, adcCount };

if (typeof document !== "undefined" && typeof onShow !== "undefined") (function () {
  const S = { from: "", fromT: 0, key: "order", dir: -1, span: 252 };
  try { S.span = adcSpan(localStorage.getItem(ADC_NKEY)); } catch (e) { /* 기본 1년 */ }
  const make = (tag, text, cls) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; return x; };
  const $id = id => document.getElementById(id), ymd = d => d.slice(2).replace(/-/g, "/");
  const sg1 = v => (Math.abs(v) < ADC_FLAT ? "0.0" : (v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(1)), per = v => (v == null ? "–" : Math.round(v) + "%");
  const names = L => (L.length ? "(" + L.join("·") + ")" : ""), spanName = v => (ADC_SPANS.find(x => x[0] === v) || ADC_SPANS[0])[1];
  const CH = { up: "세짐", dn: "약해짐", flat: "그대로" };
  function box() {
    let b = $id("cmpAdxBox");
    if (!b) {
      if (!$id("cmpFoot")) return null;
      b = make("section"); b.id = "cmpAdxBox"; b.setAttribute("aria-label", "ADX 추세 세기 견주기");
      const st = make("style"), T = "#cmpAdxTable";
      st.textContent = T + " tbody tr[data-on]>*{background:rgba(128,128,128,.14)}" + T + " tbody tr[data-on]>th{box-shadow:inset 3px 0 0 var(--ma5)}" + "#cmpAdxBox{display:flex;flex-direction:column;gap:10px}#cmpAdxBox .dsh{margin:8px 0 -2px;font-size:15px}#cmpAdxSpan{align-self:flex-start;flex-wrap:wrap}#cmpAdxSpan button{min-height:40px}"
        + T + " th," + T + " td{white-space:nowrap}" + T + " thead th{padding:0;vertical-align:bottom}" + T + " thead th:first-child{width:19%}" + T + " thead th:nth-child(2){width:17%}"
        + T + " thead th button{width:100%;min-height:44px;padding:9px 6px 9px 0;font-size:11.5px;line-height:1.3;text-align:right;color:var(--soft);white-space:normal;word-break:keep-all}" + T + " thead th:first-child button{text-align:left;padding-left:12px}"
        + T + " thead th button span," + T + " thead th button small{display:block}" + T + " thead th button small{font-size:10.5px;font-weight:400;color:var(--muted)}" + T + " thead th[aria-sort] button span{color:var(--ink);font-weight:600}"
        + T + " tbody th{vertical-align:top}" + T + " tbody th .go{padding:9px 2px 0 12px}" + T + " tbody th small{display:block;padding:0 2px 9px 29px;font-size:10.5px;font-weight:400;color:var(--muted);text-align:left}" + T + " tbody th small.adcpart{color:var(--ma5)}"
        + T + " td{padding:9px 6px 9px 0;font-size:12.5px;vertical-align:top}"
        + T + " td small{display:block;font-family:var(--body);font-size:10.5px;font-weight:400;color:var(--muted);line-height:1.4;white-space:normal;word-break:keep-all}" + T + " td small.adcnew{color:var(--ma5)}"
        + T + " td.soft{color:var(--muted);font-family:var(--body);font-size:12px;white-space:normal}"
        + "#cmpAdxGo{display:flex;flex-wrap:wrap;align-items:center;gap:8px}#cmpAdxGo[hidden]{display:none}#cmpAdxGo label{font-size:12.5px;color:var(--soft)}#cmpAdxGo select{min-height:44px;min-width:96px;font:inherit;font-size:14px;color:var(--ink);background:var(--panel);border:1px solid var(--line);border-radius:10px;padding:6px 10px}#cmpAdxGo .wbtn{min-height:44px}"
        + "@media (max-width:379px){" + T + " tbody th .go{padding-left:8px;gap:4px;font-size:12px}" + T + " tbody th small{padding-left:22px}" + T + " thead th:first-child button{padding-left:8px}" + T + " td{padding-right:4px;font-size:11.5px}" + T + " td small{font-size:10px}" + T + " thead th button{padding-right:4px}}"
        + "@media (min-width:380px) and (max-width:389.98px){" + T + " tbody th .go{padding-left:10px}" + T + " thead th:first-child button{padding-left:10px}" + T + " tbody th small{padding-left:27px}" + "}";   // 2026-12-29 03:50: 380~389px 에서 CRWD 단추 글이 첫 칸(19%)보다 1px 넓던 것 — 그 폭에서만 왼쪽 여백 12 → 10px
      b.appendChild(st);
      b.appendChild(make("h2", "ADX 추세 세기 (지난 기록)", "dsh"));
      const g = make("div", null, "seg"); g.id = "cmpAdxSpan"; g.setAttribute("role", "group"); g.setAttribute("aria-label", "구간별 날 몫을 셀 기간");
      ADC_SPANS.forEach(([v, t]) => { const x = make("button", t); x.type = "button"; x.dataset.adcn = String(v); g.appendChild(x); }); b.appendChild(g);
      b.appendChild(cmpScopeSeg("cmpAdxScope", "ADX"));
      const put = (tag, id, cls) => { const x = make(tag, null, cls); x.id = id; b.appendChild(x); return x; };
      put("p", "cmpAdxSum", "foot").setAttribute("role", "status");
      const t = make("table"); t.id = "cmpAdxTable"; put("div", "cmpAdxWrap", "tbl").appendChild(t);
      // 2026-12-27 18:51: 한 종목을 골라 차트 탭 ADX 칸(같은 셈 · 구간 뒤 5 · 10 · 20거래일 움직임 표)으로 가는 줄
      const gz = put("div", "cmpAdxGo", "adcgo"), lb = make("label", "차트 탭 ADX 칸에서 자세히:"), sl = make("select"), bz = make("button", "보기 ›", "wbtn");
      sl.id = "cmpAdxGoSel"; lb.htmlFor = "cmpAdxGoSel"; bz.type = "button"; bz.id = "cmpAdxChart"; gz.appendChild(lb); gz.appendChild(sl); gz.appendChild(bz); gz.hidden = true;
      sl.addEventListener("change", () => { S.pick = sl.value; });
      put("p", "cmpAdxFoot", "foot");
      b.addEventListener("click", e => {
        const v = e.target.closest("button[data-adcn]"), s = e.target.closest("button[data-adcs]"), o = e.target.closest("button[data-adco]");
        if (v) { setSpan(v.dataset.adcn); paint(); const f = b.querySelector('[data-adcn="' + S.span + '"]'); if (f) f.focus({ preventScroll: true }); }
        else if (s) { const k = s.dataset.adcs; if (k !== "order" && S.key === k) S.dir *= -1; else { S.key = k; S.dir = -1; } paint(); const f = b.querySelector('[data-adcs="' + k + '"]'); if (f) f.focus({ preventScroll: true }); }
        else if (o) openChart(o.dataset.adco);
        else if (e.target.closest("#cmpAdxChart")) toChart();
      });
    }
    const a = ["cmpTgdBox", "cmpAvxBox", "cmpTrlBox", "cmpFlpBox", "cmpMpcBox", "cmpDgrBox", "cmpFoot"].map($id).find(Boolean);   // 비교 탭 맨 아래
    if (a && b.previousElementSibling !== a) a.after(b);
    return b;
  }
  // 2026-12-27 17:50 회차: 그린 표를 cmpexport.js "ADX 표 내보내기"에 넘긴다(화면 정렬 · 범위 · 기간 그대로, 새 계산 없음). 내보내기 칸이 실패해도 표는 그대로
  function give(P) {
    try {
      if (typeof cmpExpGive !== "function") return;
      if (!P) { cmpExpGive("adx", { rows: [] }); return; }
      const h = P.cols.find(c => c[0] === S.key);
      cmpExpGive("adx", { scope: cmpScopeName(), sort: S.key === "order" || !h ? "내 순서" : h[1] + (S.dir < 0 ? " 높은 순" : " 낮은 순"),
        rows: adcSort(P.rows, S.key, S.dir).map(x => Object.assign({}, x, { date: x.to })), adx: { span: S.span, spanName: P.sp, C: P.C, hi: ADZ_HI, lo: ADZ_LO } });
    } catch (e) { /* 내보내기 칸만 못 채움 */ }
  }
  // 고른 종목 차트의 ADX 칸을 이 표와 같은 기간으로 연다. 기능 찾기(quickfind.js qfGo)가 없으면 그 종목 차트 맨 위만 연다
  function fillGo(list) {
    const g = $id("cmpAdxGo"), sel = $id("cmpAdxGoSel"); if (!g || !sel) return;
    S.pick = adcPickSym(list, S.pick); sel.textContent = ""; g.hidden = !S.pick;
    list.forEach(sym => { const o = make("option", sym); o.value = sym; if (sym === S.pick) o.selected = true; sel.appendChild(o); });
  }
  function toChart() {
    const sel = $id("cmpAdxGoSel"), sym = sel && sel.value; if (!sym) return; S.pick = sym;
    try { if (typeof window.adzSetSpan === "function") window.adzSetSpan(S.span); } catch (e) { /* 기간만 못 맞춤 */ }
    if (typeof window.qfGo === "function") window.qfGo(sym + ">chart:추세가 강했던 날 · 약했던 날 뒤 (ADX)"); else openChart(sym);
  }
  // 2026-12-28 08:33: 표의 종목 이름을 누를 때(cmpgo.js CGO_PRE) 차트 탭 ADX 칸도 이 표와 같은 기간으로 — toChart 와 같은 맞춤
  window.adcGoPre = sym => { if (sym) S.pick = String(sym); if (typeof window.adzSetSpan === "function") window.adzSetSpan(S.span); };
  function setSpan(v) { const n = adcSpan(v); if (n === S.span) return; S.span = n; try { localStorage.setItem(ADC_NKEY, String(n)); } catch (e) { /* 기억만 못 함 */ } }
  function head(t, cols) {
    const hr = make("tr");
    cols.forEach(h => { const th = make("th"), bt = make("button"), on = S.key === h[0] && h[0] !== "order"; th.scope = "col"; bt.type = "button"; bt.dataset.adcs = h[0];
      bt.appendChild(make("span", h[1] + (on ? (S.dir > 0 ? " ▲" : " ▼") : ""))); if (h[2]) bt.appendChild(make("small", h[2]));
      bt.setAttribute("aria-label", h[0] === "order" ? "내 순서로 되돌리기" : h[1] + " " + (h[2] || "") + " 순으로 정렬"); if (on) th.setAttribute("aria-sort", S.dir > 0 ? "ascending" : "descending");
      th.appendChild(bt); hr.appendChild(th); });
    t.appendChild(make("thead")).appendChild(hr); return t.appendChild(make("tbody"));
  }
  function paint() {
    if (typeof cmp === "undefined" || !cmp.ready || typeof adzTable !== "function" || !box()) return;
    try { cmpScopePaint(); } catch (e) { /* 범위 버튼 글자만 못 맞춤 */ }
    document.querySelectorAll("#cmpAdxSpan button").forEach(x => x.setAttribute("aria-pressed", String(+x.dataset.adcn === S.span)));
    const t = $id("cmpAdxTable"), sum = $id("cmpAdxSum"), wrap = $id("cmpAdxWrap"), foot = $id("cmpAdxFoot"); t.textContent = ""; foot.textContent = ""; wrap.hidden = true;
    const syms = cmpScopeNow(); if (!syms.length) { fillGo([]); give(null); sum.textContent = cmpScope === "picked" ? CMP_SCOPE_EMPTY : "계산할 수 있는 종목이 없습니다."; return; }
    const rows = syms.map(s => adcRow(s, adzTable(books[s].rows, S.span), S.span, typeof adzWeek === "function" ? adzWeek(books[s].rows) : null)), C = adcCount(rows), sp = spanName(S.span);
    wrap.hidden = false; t.setAttribute("aria-label", "종목별 지금 ADX 와 구간 · 며칠째, +DI 와 −DI 의 차이, 5거래일 전보다 세졌는지, 주봉 ADX, 고른 기간에 강한 추세였던 날의 몫");
    const cols = [["order", "종목", "센 날"], ["adx", "지금 ADX", "구간 · 며칠째"], ["di", "DI 차이", "+DI − −DI"], ["ch", "5일 전보다", "ADX 변화"], ["wk", "주봉 ADX", "구간 · 몇 주째"], ["strong", "강한 추세", sp + " 중 날 몫"]];
    const tb = head(t, cols);
    const mark = adcFromMark(S.from, rows.map(r => r.sym));   // 차트 탭에서 보던 종목 줄(2026-12-27 20:11)
    adcSort(rows, S.key, S.dir).forEach(x => {
      const tr = make("tr"), th = make("th"), go = make("button", null, "go"); th.scope = "row"; go.type = "button"; go.dataset.adco = x.sym;
      if (x.sym === mark) { tr.dataset.on = "1"; go.title = "차트에서 보던 종목"; go.setAttribute("aria-label", x.sym + " — 차트에서 보던 종목, 차트 열기"); }
      const dot = make("i"); dot.style.background = cmpColor(x.sym); go.appendChild(dot); go.appendChild(document.createTextNode(x.sym)); th.appendChild(go); tr.appendChild(th); tb.appendChild(tr);
      th.appendChild(make("small", x.n + "일", x.ok && !x.full ? "adcpart" : ""));
      if (!x.ok) { const td = make("td", "저장된 일봉이 " + x.n + "거래일뿐이라 세지 않음(" + x.need + "거래일 이상일 때 셉니다)", "soft"); td.colSpan = cols.length - 1; tr.appendChild(td); return; }
      const off = x.to !== C.k;
      const a = make("td", x.adx.toFixed(1), "num"); a.appendChild(make("small", ADC_ZN[x.zone] || "–"));
      a.appendChild(make("small", (off ? ymd(x.to) + " · " : "") + (x.run === 1 ? "그날 바뀜" : x.run + "거래일째" + (x.cut ? "+" : "")), off || x.run === 1 ? "adcnew" : ""));
      a.title = x.to + " 종가 $" + x.c.toFixed(2) + " · ADX " + x.adx.toFixed(2) + " · +DI " + x.pdi.toFixed(2) + " · −DI " + x.mdi.toFixed(2); tr.appendChild(a);
      const d = make("td", sg1(x.di), "num"); d.appendChild(make("small", Math.abs(x.di) < ADC_FLAT ? "두 DI 같음" : x.di > 0 ? "오름 쪽 위" : "내림 쪽 위")); d.title = "+DI " + x.pdi.toFixed(1) + " · −DI " + x.mdi.toFixed(1); tr.appendChild(d);
      const c = make("td", x.ch == null ? "–" : sg1(x.ch), "num"); c.appendChild(make("small", x.ch == null ? "5일 전 값 없음" : CH[x.chK])); if (x.prev5 != null) c.title = "5거래일 전 ADX " + x.prev5.toFixed(1) + " → " + x.adx.toFixed(1); tr.appendChild(c);
      const w = make("td", x.wk == null ? "–" : x.wk.toFixed(1), "num"); x.wkSub.forEach(s => w.appendChild(make("small", s))); if (x.wkDiff) w.appendChild(make("small", "일봉과 다름")); tr.appendChild(w);
      const s = make("td", per(x.strong), "num"); s.appendChild(make("small", "오름 " + x.nUp + " · 내림 " + x.nDn)); s.appendChild(make("small", "약함 " + x.nWeak + " · 사이 " + x.nMid));
      s.title = x.total + "거래일 가운데 ADX " + ADZ_HI + " 이상 " + (x.nUp + x.nDn) + "일 · " + ADZ_LO + " 이하 " + x.nWeak + "일(" + per(x.weakP) + ")"; tr.appendChild(s);
    });
    fillGo(adcSort(rows, S.key, S.dir).filter(x => x.ok).map(x => x.sym));
    give({ rows, C, sp, cols });
    if (!C.n) sum.textContent = "저장된 일봉이 ADX 를 셀 만큼(" + (ADZ_N * 2 + 2) + "거래일) 쌓인 종목이 없습니다.";
    else sum.textContent = "마지막 거래일(" + ymd(C.k) + ") 기준 강한 오름 추세 " + C.up.length + "개" + names(C.up) + " · 강한 내림 추세 " + C.dn.length + "개" + names(C.dn) + " · 추세 약함 " + C.weak.length + "개" + names(C.weak) + " · 그 사이 " + C.mid.length + "개" + names(C.mid) + " / " + C.day + "개. "
      + (C.fresh.length ? "그날 구간이 바뀐 종목: " + C.fresh.join("·") + ". " : "그날 구간이 바뀐 종목은 없습니다. ")
      + "5거래일 전보다 ADX 가 세진 종목 " + C.chUp.length + "개" + names(C.chUp) + " · 약해진 종목 " + C.chDn.length + "개" + names(C.chDn) + "."
      + (C.wkDiff.length ? " 일봉과 주봉 구간이 다른 종목: " + C.wkDiff.join("·") + "." : "")
      + (C.odd.length ? " 마지막 거래일이 다른 종목(" + C.odd.join("·") + ")은 이 셈에서 뺐습니다." : "") + (C.few.length ? " 기록이 모자란 종목: " + C.few.join("·") + "." : "");
    foot.textContent = "ADX 14 = 고가 · 저가 · 종가로 센 추세의 세기(Wilder 방식, 방향은 따지지 않음), +DI · −DI = 오름 쪽 · 내림 쪽 움직임의 세기(차트 탭 \"ADX\" 칸 · 렌즈 탭 점검표와 같은 셈). "
      + "구간: 강한 오름 = ADX " + ADZ_HI + " 이상이고 +DI 가 위, 강한 내림 = ADX " + ADZ_HI + " 이상이고 −DI 가 위, 추세 약함 = ADX " + ADZ_LO + " 이하, 그 사이 = 나머지(" + ADZ_HI + " · " + ADZ_LO + " 는 널리 쓰는 관습값으로 고정). "
      + "\"N거래일째\" = 지금 구간에 이어서 머문 날 수(마지막 거래일에 구간이 바뀌었으면 \"그날 바뀜\"으로 노랗게, 센 기간 첫날부터 줄곧 그 구간이면 뒤에 \"+\"). "
      + "DI 차이 = +DI − −DI(+ 면 오름 쪽 움직임이 더 셈). 5일 전보다 = 지금 ADX − 5거래일 전 ADX(+ 면 추세가 세지는 중, − 면 약해지는 중 — 방향이 아니라 세기의 변화). "
      + "주봉 ADX = 같은 셈을 월~금 한 주 봉으로 한 값(차트 탭 \"ADX\" 칸 주봉 줄과 같음, 주봉 " + (typeof ADZ_WK_NEED === "number" ? ADZ_WK_NEED : 30) + "개 이상일 때, \"*\" = 마지막 주가 덜 끝나 주가 끝나면 바뀔 수 있음). 일봉과 구간이 다르면 \"일봉과 다름\"이 붙습니다. "
      + "강한 추세 날 = 고른 기간(" + sp + (S.span ? " = 최근 " + S.span + "거래일" : " = ADX 를 셀 수 있는 날 전부") + ")에 ADX " + ADZ_HI + " 이상이었던 날의 몫(아래 작은 글씨 = 구간마다 날 수) — 기간 버튼은 이 칸 · \"센 날\" · 며칠째의 상한만 바꿉니다. "
      + "종목 아래 날 수가 노랗게 적힌 종목은 기록이 고른 기간보다 짧아 지나온 시기가 다릅니다. ADX 는 처음 값을 평균으로 시작하므로 기록이 짧은 종목은 더 긴 기록으로 센 다른 차트의 값과 조금 다를 수 있습니다. "
      + "그 구간이었던 날 뒤 5 · 10 · 20거래일 움직임을 센 표는 차트 탭 \"ADX\" 칸에 있습니다(같은 계산). 가격: 저장된 확정 일봉(분할 조정, 배당 미반영)이라 받아 둔 지금 가격은 넣지 않았습니다. 종목끼리 같이 움직여 \"N개\"는 서로 독립인 셈이 아닙니다. "
      + "머리글을 누르면 그 값 순으로 줄을 세웁니다(좋고 나쁨의 순위가 아님). ADX 는 지난 가격으로 센 지금 상태일 뿐 앞으로의 방향을 뜻하지 않으며 매수 · 매도 추천이 아닙니다.";
    try { sum.textContent += adcFromSay(S.from, mark); } catch (e) { /* 덧붙임만 못 함 */ }
  }
  const later = () => { if (currentTab === "compare") { try { paint(); } catch (e) { /* 이 표가 실패해도 다른 표는 그대로 둔다 */ } } };
  const prev = onShow.compare; onShow.compare = function () { if (Date.now() - S.fromT > 4000) S.from = ""; if (prev) prev(); later(); };   // 단추로 온 때(4초 안, 한 번 누름에 탭 열기가 두 번 불릴 수 있음)만 "보던 종목"을 남기고, 탭을 그냥 열면 지움(2026-12-27 20:11)
  document.addEventListener("click", e => { if (!e.target.closest) return; const go = e.target.closest("#chartAdxGo");
    if (e.target.closest("[data-cscope],#cmpPick")) setTimeout(later, 0);
    else if (go) { S.from = (typeof state !== "undefined" && state && typeof state.sym === "string") ? state.sym : ""; S.fromT = Date.now(); if (S.from) S.pick = S.from; setSpan(go.dataset.n); if (typeof showTab === "function") showTab("compare"); if (typeof cddGoTo === "function") cddGoTo("cmpAdxBox"); } }, true);   // 차트 탭 ADX 칸의 단추(adxzone.js #chartAdxGo): 같은 기간으로 이 표를 연다. 누른 단추가 다시 그려지며 사라지므로 먼저(capture) 듣는다(2026-12-27 18:10)
  document.addEventListener("books-ready", () => setTimeout(later, 0));
})();
