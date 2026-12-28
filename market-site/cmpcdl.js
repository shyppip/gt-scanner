// cmpcdl.js — 비교 탭 "캔들 모양 견주기" 표 (2026-12-28 01:10 개발 작업).
// 관심종목마다 고른 캔들 모양(도지 · 긴 아래꼬리 · 긴 위꼬리 · 상승 장악형 · 하락 장악형)이 센 기간에 몇 번 나왔는지,
// 그날 종가에서 N(1 · 5 · 20)거래일 뒤까지 등락의 가운데 값을 같은 기간 "모든 날"과 나란히, 그리고 마지막 봉의 모양을 한 표로 견준다.
// 계산은 차트 탭 "캔들 모양이 이랬던 날 뒤" 칸과 같은 cdlTable · cdlDays(candle.js) — 두 화면 값이 늘 같다. 모양 기준도 candle.js 그대로(고정).
// 가격은 저장된 확정 일봉. 커넥터 · db 는 부르지 않는다. 글자는 textContent 로만 넣는다.
// 지난 기록을 센 것일 뿐 — 모양을 신호로 쓰지 않고, 방향 · 확률 · 예측 · 점수 · 매수 · 매도 판단을 만들지 않는다. 머리글 정렬은 값 순서일 뿐 순위가 아니다.
// candle.js · compare.js(cmpScope* · cmpColor · cddGoTo) · adxcmp.js 다음에, cmpseen.js 앞에 불러온다.
// 차트 탭 칸의 "비교 탭에서 관심종목 전체와 보기" 단추(candle.js #chartCdlGo, data-n = 기간 · data-h = 며칠 뒤 · data-k = 마지막 봉 첫 모양)를 누르면 같은 기간 · 며칠 뒤 · 모양으로 연다.
// 차트 탭 캔들 칸 "주봉 모양이 나온 주 뒤" 표 아래 "주봉으로 보기" 단추(candle.js #chartCdlWkGo, data-n = 기간(0 전체) · data-wh = 몇 주 뒤 · data-k = 마지막 끝난 주 첫 모양)를 누르면 주봉으로 연다(2026-12-28 05:10).
// cdcRow · cdcSort · cdcCount 는 node 로 테스트할 수 있다.
// 2026-12-28 02:50 회차: "마지막 봉" 칸 맨 아래에 주봉 모양 한 줄(cdcWkCell — candle.js cdlWeek 그대로, 저장된 마지막 주의 모양 기호, 덜 끝난 주는 *, 고른 모양이면 굵게) + 요약 글에 "이번 주 주봉이 고른 모양인 종목".
// 2026-12-28 03:31 회차: "캔들 표 내보내기"에도 주봉 값을 넘긴다(cdcWkGive — cdlWeek 결과를 글 · CSV 용으로 옮겨 담기만, 새 기준 없음).
// 2026-12-28 04:50 회차: "일봉 · 주봉" 고르기 — 주봉이면 끝난 주(월~금)만으로 같은 표(나온 주 · 1 · 4주 뒤 · 모든 주 · 마지막 끝난 주). cdcWkTable 이 cdlTable 과 같은 모양을 돌려줘서 cdcRow · cdcSort · cdcCount 를 그대로 씀.
//   셈은 candle.js cdlWkFwd(차트 탭 "주봉 모양이 나온 주 뒤 1 · 4주" 표)와 같음(전체 기간이면 값이 똑같음). 1년 = 최근 52주.
// 2026-12-28 01:50 회차: 그린 표를 cmpexport.js "캔들 표 내보내기"(cmpExpGive("cdl", …))에 넘긴다 — 화면 정렬 · 범위 · 모양 · 기간 그대로, 새 계산 없음(give).
// 2026-12-28 06:31 회차: 표의 종목 이름을 누르면 차트 탭 맨 위가 아니라 그 종목의 "캔들 모양이 이랬던 날 뒤" 칸으로 간다(quickfind.js qfGo, adxcmp · macdcmp 와 같은 길).
//   일봉이면 그 칸의 "센 기간 · 며칠 뒤"를 이 표와 같게 그 칸의 단추를 대신 눌러 맞추고, 주봉이면 "주봉 모양이 나온 주 뒤" 표(#chartCdlWf)를 펼친다(cdcChartPick). candle.js 는 고치지 않음.
//   비교 탭으로 돌아오기는 tabback.js "← 비교 탭" 그대로. qfGo 가 없으면 예전처럼 openChart.
// 이 표의 설정 S → 차트 탭 캔들 칸에서 맞출 값. spans = CDL_SPANS 의 값들, hs = CDL_HS. 차트 칸에 없는 값이면 null(그 칸 설정 그대로)
function cdcChartPick(S, spans, hs) {
  if (!S) return { span: null, h: null, wk: false };
  if (S.tf === "w") return { span: null, h: null, wk: true };
  return { span: spans.indexOf(S.n) >= 0 ? S.n : null, h: hs.indexOf(S.h) >= 0 ? S.h : null, wk: false };
}
const CDC_KEY = "cmp-cdl-v1", CDC_SORTS = ["order", "n", "med", "base", "ago"];
// sym, T = cdlTable(rows, span, h) 결과, kind = CDL_KINDS 의 key 하나, lastK = 마지막 봉의 모양 목록
function cdcRow(sym, T, kind, lastK) {
  const K = T.rows.find(x => x.key === kind) || null, R = T.R, li = K && K.idx.length ? K.idx[K.idx.length - 1] : null;
  return { sym, T, K, kind, have: R.length, n: K ? K.n : 0, lastK: Array.isArray(lastK) ? lastK : [],
    med: K && K.sp.n ? K.sp.med : null, base: T.base.n ? T.base.med : null, gap: K && K.sp.n && T.base.n ? K.sp.med - T.base.med : null,
    lastDay: li == null ? null : R[li].d, ago: li == null ? null : R.length - 1 - li, date: R.length ? R[R.length - 1].d : null };
}
// 값으로 줄을 세운다. 값이 없는 줄은 늘 맨 아래, 입력은 바꾸지 않는다. 같은 값이면 내 순서
function cdcSort(rows, key, dir) {
  if (key === "order" || CDC_SORTS.indexOf(key) < 0) return rows.slice();
  return rows.map((x, i) => ({ x, i, v: x[key] })).sort((a, b) => (a.v == null) - (b.v == null) || (a.v == null ? 0 : (a.v - b.v) * dir) || a.i - b.i).map(o => o.x);
}
// 화면 한 자리(0.05%p) 반올림 기준으로 그 모양 뒤 가운데 값이 모든 날보다 높았던 · 낮았던 · 거의 같았던 종목, 겹침 없는 날이 nmin 번 이상인 종목, 마지막 봉이 그 모양인 종목
function cdcCount(rows, nmin) {
  const L = rows.filter(x => x.gap != null), s = v => (v >= 0.05 ? 1 : v <= -0.05 ? -1 : 0), pick = q => L.filter(x => s(x.gap) === q).map(x => x.sym);
  return { n: L.length, hi: pick(1), lo: pick(-1), same: pick(0), enough: rows.filter(x => x.K && x.K.apart.n >= (nmin || 10)).map(x => x.sym),
    now: rows.filter(x => x.lastK.indexOf(x.kind) >= 0).map(x => x.sym) };
}
// K = candle.js cdlWeek(rows) 결과, mark = 모양 → 기호, kind = 고른 모양 → 칸에 넣을 주봉 한 줄 {t, on(고른 모양이 마지막 주에 있음), tip}
// 마지막 주 = 저장된 마지막 주(덜 끝났으면 * — 주말까지 바뀔 수 있음). 모양이 없으면 "–". 새 기준 없음(candle.js 다섯 모양 그대로)
function cdcWkCell(K, mark, kind) {
  if (!K || !K.ok) return { t: "주봉 –", on: false, tip: K && K.why === "nofn" ? "주봉을 만드는 계산을 불러오지 못함" : "저장된 주가 모자라 주봉 모양을 셀 수 없음" };
  const w = K.now, M = mark || {}, k = Array.isArray(w.k) ? w.k : [], ds = (w.d0 || "").slice(5).replace("-", "/") + "~" + (w.d || "").slice(5).replace("-", "/");
  return { t: "주봉 " + (k.length ? k.map(x => M[x] || x).join("") : "–") + (K.partial ? "*" : ""), on: k.indexOf(kind) >= 0,
    tip: (K.partial ? "이번 주(아직 안 끝남, " : "마지막 주(") + ds + " · " + w.days + "거래일)" };
}
// 내보내기용(2026-12-28 03:31): cdlWeek 결과를 이름 · 날짜만 옮긴다. K 가 없으면 null(내보내기에 주봉 칸을 비움)
function cdcWkGive(K, name, kind) {
  if (!K) return null;
  if (!K.ok) return { ok: false, why: K.why || "short", n: K.n || 0 };
  const w = K.now, k = Array.isArray(w.k) ? w.k : [], nm = typeof name === "function" ? name : x => x;
  return { ok: true, partial: !!K.partial, d0: w.d0 || null, d: w.d || null, days: w.days, pats: k.map(nm), on: k.indexOf(kind) >= 0 };
}
// 주봉 기준 표(2026-12-28 04:50): 일봉 rows → cdlTable 과 같은 모양 {R(끝난 주봉), weekly, partial, from, days, total, h, base, rows[]}.
// 덜 끝난 마지막 주(cdlWeek · cdlWkFwd 와 같은 판정: 5거래일 미만이고 금요일 전 끝)는 뺀다. span = 최근 끝난 주 수(0 = 전부), h = 몇 주 뒤(1 · 4).
const CDC_WK_HS = [1, 4], CDC_WK_SPAN = 52;
function cdcWkTable(rows, span, h, wf) {
  const f = typeof wf === "function" ? wf : typeof weeklyOf === "function" ? weeklyOf : null, H = CDC_WK_HS.indexOf(h) >= 0 ? h : 1;
  let W = f ? f(cdlRows(rows)) : [], partial = false;
  if (W.length) { const z = W[W.length - 1]; partial = z.days < 5 && new Date(z.d + "T00:00:00Z").getUTCDay() < 5; if (partial) W = W.slice(0, -1); }
  const from = span ? Math.max(1, W.length - span) : 1, D = cdlDays(W).filter(x => x.i >= from), all = D.map(x => x.i);
  return { R: W, weekly: true, nofn: !f, partial, from, days: D, total: D.length, h: H, base: cdlSum(cdlFwd(W, all, H)),
    rows: CDL_KINDS.map(([key, name]) => {
      const idx = D.filter(x => x.k.includes(key)).map(x => x.i), sp = cdlSum(cdlFwd(W, idx, H)), ap = cdlApart(idx.filter(i => i + H < W.length), H), as = cdlSum(cdlFwd(W, ap, H));
      return { key, name, n: idx.length, idx, sp, apart: as, ci: as.n >= CDL_NMIN ? cdlWilson(as.up, as.n) : null, wait: idx.filter(i => i + H >= W.length).length };
    }) };
}
if (typeof module !== "undefined") module.exports = { cdcChartPick, CDC_SORTS, cdcRow, cdcSort, cdcCount, cdcWkCell, cdcWkGive, cdcWkTable, CDC_WK_HS, CDC_WK_SPAN };

if (typeof document !== "undefined" && typeof onShow !== "undefined" && typeof cdlTable === "function") (function () {
  const S = { key: "order", dir: -1, kind: "doji", n: 252, h: 5, tf: "d", wh: 1 };   // tf = "d" 일봉 · "w" 주봉(끝난 주), wh = 주봉일 때 몇 주 뒤
  const okKind = k => CDL_KINDS.some(x => x[0] === k), okN = n => CDL_SPANS.some(x => x[1] === n), okH = h => CDL_HS.indexOf(h) >= 0;
  try { const v = (localStorage.getItem(CDC_KEY) || "").split("|"); if (okKind(v[0])) S.kind = v[0]; if (v[1] != null && v[1] !== "" && okN(+v[1])) S.n = +v[1]; if (okH(+v[2])) S.h = +v[2]; if (v[3] === "w") S.tf = "w"; if (CDC_WK_HS.indexOf(+v[4]) >= 0) S.wh = +v[4]; } catch (e) { /* 기본 도지 · 1년 · 5거래일 */ }
  const save = () => { try { localStorage.setItem(CDC_KEY, S.kind + "|" + S.n + "|" + S.h + "|" + S.tf + "|" + S.wh); } catch (e) { /* 기억 못 해도 동작 */ } };
  const make = (tag, text, cls) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; return x; };
  const $id = id => document.getElementById(id), ymd = d => d.slice(2).replace(/-/g, "/");
  const pct = v => (v == null ? "–" : (Math.abs(v) < 0.05 ? "" : v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(1) + "%"), tone = v => (v == null || Math.abs(v) < 0.05 ? "" : v < 0 ? "down" : "up");
  const per = r => (r == null ? "–" : Math.round(r * 100) + "%");
  const MARK = { doji: "+", hammer: "▲", star: "▼", bull: "⇑", bear: "⇓" }, nameOf = k => (CDL_KINDS.find(x => x[0] === k) || [k, k])[1];
  function box() {
    let b = $id("cmpCdlBox");
    if (!b) {
      if (!$id("cmpFoot")) return null;
      b = make("section"); b.id = "cmpCdlBox"; b.setAttribute("aria-label", "캔들 모양 견주기");
      const st = make("style"), T = "#cmpCdlTable";
      st.textContent = "#cmpCdlBox{display:flex;flex-direction:column;gap:10px}#cmpCdlBox .dsh{margin:8px 0 -2px;font-size:15px}#cmpCdlBox .seg{align-self:flex-start;flex-wrap:wrap}#cmpCdlBox .seg button{min-height:40px}#cmpCdlBox .cdcsegs{display:flex;flex-wrap:wrap;gap:8px}"
        + "#cmpCdlBox .cdck{display:inline-block;min-width:1.1em;text-align:center;color:var(--vwap)}"
        + T + " th," + T + " td{white-space:nowrap}" + T + " thead th{padding:0;vertical-align:bottom}" + T + " thead th:first-child{width:19%}"
        + T + " thead th button{width:100%;min-height:44px;padding:9px 6px 9px 0;font-size:11.5px;line-height:1.3;text-align:right;color:var(--soft);white-space:normal;word-break:keep-all}" + T + " thead th:first-child button{text-align:left;padding-left:12px}"
        + T + " thead th button span," + T + " thead th button small{display:block}" + T + " thead th button small{font-size:10.5px;font-weight:400;color:var(--muted)}" + T + " thead th[aria-sort] button span{color:var(--ink);font-weight:600}"
        + T + " tbody th{vertical-align:top}" + T + " tbody th .go{padding:9px 2px 9px 12px}" + T + " td{padding:9px 6px 9px 0;font-size:12.5px;vertical-align:top}" + T + " td.cdcm{font-weight:600}"
        + T + " td small{display:block;font-family:var(--body);font-size:11px;font-weight:400;color:var(--muted);line-height:1.35;white-space:normal;word-break:keep-all}" + T + " td.soft{color:var(--muted);font-family:var(--body);font-size:12px;white-space:normal}"
        + T + " tbody tr[data-cdcnow] td.cdcl{color:var(--ink);font-weight:700}" + T + " td small.cdcwk{color:var(--soft)}" + T + " td small.cdcwk[data-on]{color:var(--ink);font-weight:700}"
        + "@media (max-width:379px){" + T + " tbody th .go{padding-left:8px;gap:4px;font-size:12px}" + T + " thead th:first-child button{padding-left:8px}" + T + " td{padding-right:4px;font-size:11.5px}" + T + " td small{font-size:10.5px}" + T + " thead th button{padding-right:4px}}"
        + "@media (min-width:380px) and (max-width:389.98px){" + T + " tbody th .go{padding-left:10px}" + T + " thead th:first-child button{padding-left:10px}" + "}";   // 2026-12-29 03:50: 380~389px 에서 CRWD 단추 글이 첫 칸(19%)보다 1px 넓던 것 — 그 폭에서만 왼쪽 여백 12 → 10px
      b.appendChild(st);
      b.appendChild(make("h2", "캔들 모양이 나온 날 뒤 (지난 기간)", "dsh"));
      const segs = make("div", null, "cdcsegs");
      const seg = (id, label, list, key) => { const g = make("div", null, "seg"); g.id = id; g.setAttribute("role", "group"); g.setAttribute("aria-label", label);
        list.forEach(([t, v]) => { const x = make("button", t); x.type = "button"; x.dataset[key] = String(v); g.appendChild(x); }); segs.appendChild(g); };
      seg("cmpCdlTf", "일봉 · 주봉", [["일봉", "d"], ["주봉(끝난 주)", "w"]], "cdctf");
      seg("cmpCdlKind", "캔들 모양", CDL_KINDS.map(x => [MARK[x[0]] + " " + x[1], x[0]]), "cdck");
      seg("cmpCdlSpan", "센 기간", CDL_SPANS, "cdcn");
      seg("cmpCdlH", "며칠 뒤", CDL_HS.map(h => [h + "일 뒤", h]), "cdch");
      seg("cmpCdlWh", "몇 주 뒤", CDC_WK_HS.map(h => [h + "주 뒤", h]), "cdcwh");
      b.appendChild(segs);
      b.appendChild(cmpScopeSeg("cmpCdlScope", "캔들 모양 견주기"));
      const put = (tag, id, cls) => { const x = make(tag, null, cls); x.id = id; b.appendChild(x); return x; };
      put("p", "cmpCdlSum", "foot").setAttribute("role", "status");
      const t = make("table"); t.id = "cmpCdlTable"; t.setAttribute("aria-label", "종목별 고른 캔들 모양이 나온 날 수와 며칠 뒤 등락, 모든 날과 견주기"); put("div", "cmpCdlWrap", "tbl").appendChild(t);
      put("p", "cmpCdlFoot", "foot");
      b.addEventListener("click", e => {
        const tfb = e.target.closest("button[data-cdctf]"), whb = e.target.closest("button[data-cdcwh]"), k = e.target.closest("button[data-cdck]"), n = e.target.closest("button[data-cdcn]"), hb = e.target.closest("button[data-cdch]"), s = e.target.closest("button[data-cdcs]"), o = e.target.closest("button[data-cdco]");
        if (tfb && (tfb.dataset.cdctf === "d" || tfb.dataset.cdctf === "w")) { S.tf = tfb.dataset.cdctf; save(); paint(); }
        else if (whb && CDC_WK_HS.indexOf(+whb.dataset.cdcwh) >= 0) { S.wh = +whb.dataset.cdcwh; save(); paint(); }
        else if (k && okKind(k.dataset.cdck)) { S.kind = k.dataset.cdck; save(); paint(); }
        else if (n && okN(+n.dataset.cdcn)) { S.n = +n.dataset.cdcn; save(); paint(); }
        else if (hb && okH(+hb.dataset.cdch)) { S.h = +hb.dataset.cdch; save(); paint(); }
        else if (s) { const key = s.dataset.cdcs; if (key !== "order" && S.key === key) S.dir *= -1; else { S.key = key; S.dir = -1; } paint(); const f = b.querySelector('[data-cdcs="' + key + '"]'); if (f) f.focus({ preventScroll: true }); }
        else if (o) toChart(o.dataset.cdco);
      });
    }
    const a = ["cmpAdxBox", "cmpTgdBox", "cmpAvxBox", "cmpTrlBox", "cmpFlpBox", "cmpMpcBox", "cmpDgrBox", "cmpFoot"].map($id).find(Boolean);   // 비교 탭 맨 아래(ADX 표 다음)
    if (a && b.previousElementSibling !== a) a.after(b);
    return b;
  }
  // 종목 이름 → 그 종목 차트 탭의 캔들 칸(2026-12-28 06:31). 그 칸이 이 종목으로 다시 그려지면(제목 끝 " · 종목") 기간 · 며칠 뒤를 그 칸 단추로 맞추고(이미 같으면 안 누름),
  // 주봉이면 주봉 표를 펼친다. 칸이 늦게 한 번 더 그려져도 맞도록 1.5초 동안 지켜보고, 사람이 화면을 만지거나 3초가 지나면 그만
  let goRun = 0;
  function toChart(sym) {
    if (typeof window.qfGo !== "function") { openChart(sym); return; }
    const want = cdcChartPick(S, CDL_SPANS.map(x => x[1]), CDL_HS), t0 = Date.now(), me = ++goRun, ev = ["wheel", "touchstart", "keydown", "pointerdown"];
    let okAt = 0; const quit = () => { if (goRun === me) goRun++; }, off = () => ev.forEach(n => removeEventListener(n, quit));
    window.qfGo(sym + ">chart:캔들 모양이 이랬던 날 뒤");
    setTimeout(() => ev.forEach(n => addEventListener(n, quit, { passive: true })), 0);   // 지금 누른 손길은 세지 않는다
    const step = () => {
      if (goRun !== me || Date.now() - t0 > 3000 || okAt && Date.now() - okAt > 1500 || currentTab !== "chart") return off();
      const cb = typeof state !== "undefined" && state.sym === sym ? $id("chartCdl") : null, ttl = cb && cb.firstElementChild;
      if (cb && ttl && (ttl.textContent || "").endsWith(" · " + sym) && cb.querySelector("button[data-cdn]")) {
        try {
          const press = (k, v) => { if (v == null) return; const x = cb.querySelector("button[data-" + k + '="' + v + '"]'); if (x && x.getAttribute("aria-pressed") !== "true") x.click(); };
          press("cdn", want.span); press("cdh", want.h);
          if (want.wk) { const d = $id("chartCdlWf"); if (d && !d.open) d.open = true; }
        } catch (e) { /* 맞추기만 못 함 — 칸은 열려 있음 */ }
        if (!okAt) okAt = Date.now();
      }
      setTimeout(step, 120);
    };
    setTimeout(step, 0);
  }
  function paint() {
    if (typeof cmp === "undefined" || !cmp.ready || !box()) return;
    try { cmpScopePaint(); } catch (e) { /* 범위 버튼 글자만 못 맞춤 */ }
    document.querySelectorAll("#cmpCdlKind button").forEach(x => x.setAttribute("aria-pressed", String(x.dataset.cdck === S.kind)));
    document.querySelectorAll("#cmpCdlSpan button").forEach(x => x.setAttribute("aria-pressed", String(+x.dataset.cdcn === S.n)));
    document.querySelectorAll("#cmpCdlH button").forEach(x => x.setAttribute("aria-pressed", String(+x.dataset.cdch === S.h)));
    const wk = S.tf === "w", U = wk ? { u: "주", bar: "주", rest: "끝난 주" } : { u: "일", bar: "날", rest: "날" };   // 주봉(끝난 주) 기준이면 글자의 "일 · 날"을 "주"로
    document.querySelectorAll("#cmpCdlTf button").forEach(x => x.setAttribute("aria-pressed", String(x.dataset.cdctf === S.tf)));
    document.querySelectorAll("#cmpCdlWh button").forEach(x => x.setAttribute("aria-pressed", String(+x.dataset.cdcwh === S.wh)));
    { const a = $id("cmpCdlH"), c = $id("cmpCdlWh"); if (a) a.hidden = wk; if (c) c.hidden = !wk; }
    const t = $id("cmpCdlTable"), sum = $id("cmpCdlSum"), wrap = $id("cmpCdlWrap"), foot = $id("cmpCdlFoot"); t.textContent = ""; foot.textContent = ""; wrap.hidden = true;
    const syms = cmpScopeNow().filter(s => books[s] && books[s].rows); if (!syms.length) { sum.textContent = cmpScope === "picked" ? CMP_SCOPE_EMPTY : "계산할 수 있는 종목이 없습니다."; give(null); return; }
    const h = wk ? S.wh : S.h, kn = nameOf(S.kind);
    const rows = syms.map(s => { const T = wk ? cdcWkTable(books[s].rows, S.n ? CDC_WK_SPAN : 0, h) : cdlTable(books[s].rows, S.n, h), R = T.R, lk = R.length >= 2 ? cdlDays(R.slice(-2)).pop().k : [], o = cdcRow(s, T, S.kind, lk);
      try { const WK = typeof cdlWeek === "function" ? cdlWeek(books[s].rows) : null; o.wk = WK ? cdcWkCell(WK, MARK, S.kind) : null; o.wkG = WK ? cdcWkGive(WK, nameOf, S.kind) : null; } catch (e) { o.wk = null; o.wkG = null; }   // 주봉 한 줄(2026-12-28 02:50) — 실패해도 표는 그대로
      return o; });
    wrap.hidden = false;
    const hr = make("tr");
    [["order", "종목", ""], ["n", "나온 " + U.bar, "몇 번"], ["med", h + U.u + " 뒤", "그 모양 뒤"], ["base", h + U.u + " 뒤", "모든 " + U.bar], ["ago", wk ? "마지막 주" : "마지막 봉", "최근 나온 " + U.bar]].forEach(c => {
      const th = make("th"), bt = make("button"), on = S.key === c[0] && c[0] !== "order"; th.scope = "col"; bt.type = "button"; bt.dataset.cdcs = c[0];
      bt.appendChild(make("span", c[1] + (on ? (S.dir > 0 ? " ▲" : " ▼") : ""))); if (c[2]) bt.appendChild(make("small", c[2]));
      bt.setAttribute("aria-label", c[0] === "order" ? "내 순서로 되돌리기" : c[0] === "ago" ? (wk ? "최근 나온 주가 몇 주 전인지 순으로 정렬" : "최근 나온 날이 몇 거래일 전인지 순으로 정렬") : c[1] + " " + c[2] + " 순으로 정렬"); if (on) th.setAttribute("aria-sort", S.dir > 0 ? "ascending" : "descending");
      th.appendChild(bt); hr.appendChild(th); });
    t.appendChild(make("thead")).appendChild(hr); const tb = t.appendChild(make("tbody"));
    cdcSort(rows, S.key, S.dir).forEach(x => {
      const tr = make("tr"), th = make("th"), go = make("button", null, "go"); th.scope = "row"; go.type = "button"; go.dataset.cdco = x.sym; go.setAttribute("aria-label", x.sym + " 차트 탭 캔들 칸에서 보기");
      const dot = make("i"); dot.style.background = cmpColor(x.sym); go.appendChild(dot); go.appendChild(document.createTextNode(x.sym)); th.appendChild(go); tr.appendChild(th); tb.appendChild(tr);
      if (x.have < 3) { const td = make("td", wk ? (x.T.nofn ? "주봉을 만드는 계산을 불러오지 못함" : "끝난 주봉이 " + x.have + "주뿐이라 셀 수 없음") : "시가 · 고가 · 저가 · 종가가 모두 있는 저장 일봉이 " + x.have + "일뿐이라 셀 수 없음", "soft"); td.colSpan = 4; tr.appendChild(td); return; }
      const cell = (text, small, cls, title) => { const td = make("td", text, "num " + (cls || "")); if (small) td.appendChild(make("small", small)); if (title) td.title = title; tr.appendChild(td); return td; };
      const K = x.K, ap = K.apart;
      cell(x.n + "번", K.wait ? "대기 " + K.wait : x.n ? "" : "없음");
      if (x.med == null) cell("–", x.n ? "아직 " + h + (wk ? "주" : "거래일") + " 안 지남" : "", "");
      else cell(pct(x.med), "오른 " + per(K.sp.ratio) + (ap.n < CDL_NMIN ? " · 표본 부족" : ""), "cdcm " + tone(x.med),
        K.sp.n + "번, 평균 " + pct(K.sp.mean) + (ap.n >= CDL_NMIN && K.ci ? ", 겹침 없이 " + ap.n + "번 오른 " + per(ap.ratio) + " (95% " + per(K.ci[0]) + "~" + per(K.ci[1]) + ")" : ", 겹침 없는 " + U.bar + " " + ap.n + "번 — 구간 계산 안 함"));
      cell(pct(x.base), "오른 " + per(x.T.base.ratio), tone(x.base), x.T.base.n + "번 중");
      const lt = x.lastK.length ? x.lastK.map(k => MARK[k]).join("") : "–";
      const td = cell(lt, x.lastDay ? ymd(x.lastDay) : "센 기간에 없음", "cdcl",
        (x.lastK.length ? (wk ? "마지막 끝난 주 " : "마지막 봉 ") + (x.date ? ymd(x.date) : "") + ": " + x.lastK.map(nameOf).join(" · ") : (wk ? "마지막 끝난 주" : "마지막 봉") + "은 정해 둔 다섯 모양 아님") + (x.lastDay ? ". " + kn + " 최근 " + ymd(x.lastDay) : ""));
      if (x.lastDay) td.appendChild(make("small", x.ago ? x.ago + (wk ? "주 전" : "거래일 전") : wk ? "마지막 주" : "마지막 봉"));
      if (x.wk && !wk) { const w = td.appendChild(make("small", x.wk.t, "cdcwk")); if (x.wk.on) w.dataset.on = "1"; td.title += ". 주봉 " + x.wk.tip + ": " + x.wk.t.replace(/^주봉 /, ""); }
      td.setAttribute("aria-label", (x.lastK.length ? (wk ? "마지막 끝난 주 " : "마지막 봉 ") + x.lastK.map(nameOf).join(" · ") : (wk ? "마지막 끝난 주" : "마지막 봉") + " 정해 둔 모양 아님") + ", " + kn + (x.lastDay ? " 최근 " + ymd(x.lastDay) : " 센 기간에 없음")
        + (x.wk && !wk ? ", 주봉 " + x.wk.tip + " " + (x.wk.t === "주봉 –" || x.wk.t === "주봉 –*" ? "정해 둔 모양 아님" : x.wk.t.replace(/^주봉 /, "")) : ""));
      if (x.lastK.indexOf(S.kind) >= 0) tr.dataset.cdcnow = "1";
    });
    const C = cdcCount(rows, CDL_NMIN), last = rows.map(x => x.date).filter(Boolean).sort().pop(), tot = rows.reduce((s, x) => s + x.n, 0);
    const part = (l, w) => (l.length ? w + " " + l.length + "개" : "");
    const hu = h + (wk ? "주" : "거래일");
    let msg = (wk ? "주봉(끝난 주) · " : "") + (S.n ? (wk ? "최근 52주" : "최근 1년") : "저장 전체") + " " + kn + " 모두 " + tot + "번. ";
    if (!C.n) msg += hu + " 뒤를 셀 수 있는 " + kn + "이 나온 종목이 없습니다.";
    else msg += hu + " 뒤 가운데 값이 같은 종목의 모든 " + U.rest + "보다 " + [part(C.hi, "높았던 종목"), part(C.lo, "낮았던 종목"), part(C.same, "거의 같았던 종목")].filter(Boolean).join(", ") + " / " + C.n + "개. "
      + (C.enough.length ? "서로 겹치지 않는 " + (wk ? "주가 " : "날이 ") + CDL_NMIN + "번 이상인 종목은 " + C.enough.length + "개뿐이라" : "어느 종목도 서로 겹치지 않는 " + (wk ? "주가 " : "날이 ") + CDL_NMIN + "번이 안 돼") + " 차이는 우연일 수 있습니다.";
    if (C.now.length) msg += (wk ? " 마지막 끝난 주가 " : " 마지막 봉이 ") + kn + "인 종목: " + C.now.join(" · ") + ".";
    if (!wk) { const wn = rows.filter(x => x.wk && x.wk.on).map(x => x.sym + (x.wk.t.slice(-1) === "*" ? "*" : "")); if (wn.length) msg += " 저장된 마지막 주의 주봉이 " + kn + "인 종목: " + wn.join(" · ") + "."; }
    sum.textContent = msg;
    give(rows, C, last, tot);
    const odd = rows.filter(x => x.date && last && x.date !== last);
    foot.textContent = (odd.length ? (wk ? "마지막 끝난 주가 다른 종목: " : "마지막 거래일이 다른 종목: ") + odd.map(x => x.sym + " " + ymd(x.date)).join(", ") + ". " : "")
      + (wk ? "주봉(끝난 주) 기준: 저장된 일봉을 월~금 한 주로 묶어, 끝난 주만 셉니다 — 모양도, 뒤 등락의 끝 주도 다 끝난 주이고 덜 끝난 이번 주는 넣지 않습니다(차트 탭 캔들 칸 \"주봉 모양이 나온 주 뒤 1 · 4주\" 표와 같은 셈, 전체 기간이면 값이 같음). "
        + "아래 글의 \"그날 · 전날 · 하루 폭\"은 \"그 주 · 전 주 · 한 주 폭\"으로, \"" + h + "일 · 거래일\"은 \"" + h + "주\"로, \"모든 날\"은 \"모든 끝난 주\"로 읽습니다. " + h + "주 뒤 = 그 주 마지막 종가에서 " + h + "주 뒤 주의 마지막 종가까지, 1년 = 최근 52주, 마지막 끝난 주 칸 날짜 = 그 주의 마지막 거래일. " : "")
      + "모양 정의는 차트 탭 \"캔들 모양이 이랬던 날 뒤\" 칸과 같음(그날 봉만, 장악형은 전날 봉까지): 도지 = 몸통 ≤ 하루 폭의 10%, 긴 아래꼬리 = 아래꼬리 ≥ 몸통의 2배 · 위꼬리 ≤ 몸통, 긴 위꼬리 = 그 반대, 상승 · 하락 장악형 = 전날과 반대 색 봉의 몸통이 전날 몸통을 감쌈. 앞뒤 흐름은 따지지 않음. "
      + h + "일 뒤 = 그날 종가에서 " + h + "거래일 뒤 종가까지 등락의 가운데 값, 모든 날 = 같은 기간 모든 날의 같은 값(견줄 기준). 작은 글씨 오른 % = 그 뒤 오른 비율, 표본 부족 = 서로 " + h + "거래일 이상 떨어진 날이 " + CDL_NMIN + "번이 안 됨, 대기 = 아직 " + h + "거래일이 안 지난 날. "
      + "마지막 봉 = 맨 끝 확정 봉의 모양 기호(+ 도지 · ▲ 긴 아래꼬리 · ▼ 긴 위꼬리 · ⇑ 상승 장악형 · ⇓ 하락 장악형, 고른 모양이면 굵게), 아래 작은 글씨 = 고른 모양이 가장 최근 나온 날, 맨 아래 \"주봉\" = 일봉을 월~금 한 주로 묶은 저장된 마지막 주 봉의 모양 기호(같은 다섯 기준, – = 다섯 모양 아님, * = 아직 덜 끝난 주라 주말까지 바뀔 수 있음, 고른 모양이면 굵게 — 차트 탭 캔들 칸의 주봉 줄과 같은 셈). 칸을 길게 누르거나 마우스를 올리면 평균 · 95% 구간. "
      + "가격: 저장된 확정 일봉(분할 조정, 배당 미반영)" + (last ? " " + ymd(last) + "까지" : "") + ", 1년 = 최근 252거래일. 시가 · 고가 · 저가는 공급자 기준이라 다른 곳의 캔들과 조금 다를 수 있고, 종목끼리 같이 움직여 서로 독립인 셈이 아닙니다. "
      + "종목 이름을 누르면 그 종목 차트 탭의 \"캔들 모양이 이랬던 날 뒤\" 칸으로 가고, " + (wk ? "\"주봉 모양이 나온 주 뒤\" 표가 펼쳐집니다" : "그 칸의 센 기간 · 며칠 뒤가 이 표와 같게 맞춰집니다") + "(왼쪽 아래 \"← 비교 탭\"으로 돌아옴). "
      + "머리글을 누르면 그 값 순으로 줄을 세웁니다(좋고 나쁨의 순위가 아님). 지난 기록을 센 것일 뿐 앞으로의 방향이나 확률이 아니며 매수·매도 추천이 아닙니다.";
  }
  // 2026-12-28 01:50 회차: cmpexport.js "캔들 표 내보내기"에 넘긴다. 이름이 겹치지 않게(base · kind 는 내보내기 쪽이 다른 뜻으로 씀) 값만 옮겨 담는다. 내보내기 칸이 실패해도 표는 그대로
  function give(rows, C, last, tot) {
    try {
      if (typeof cmpExpGive !== "function") return;
      if (!rows) { cmpExpGive("cdl", { rows: [] }); return; }
      const wk = S.tf === "w", gh = wk ? S.wh : S.h, gu = wk ? "주" : "일";
      const hd = { n: wk ? "나온 주" : "나온 날", med: gh + gu + " 뒤 그 모양 뒤", base: gh + gu + " 뒤 모든 " + (wk ? "주" : "날"), ago: wk ? "최근 나온 주" : "최근 나온 날" }[S.key];
      cmpExpGive("cdl", { scope: cmpScopeName(), sort: S.key === "order" || !hd ? "내 순서" : hd + (S.dir < 0 ? " 높은 순" : " 낮은 순"),
        rows: cdcSort(rows, S.key, S.dir).map(x => { const K = x.K, ok = x.have >= 3 && !!K;
          return { sym: x.sym, date: x.date, have: x.have, ok, n: x.n, wait: ok ? K.wait : null, med: x.med, mean: ok && K.sp.n ? K.sp.mean : null, upR: ok && K.sp.n ? K.sp.ratio : null, spN: ok ? K.sp.n : 0,
            allMed: x.T.base.n ? x.T.base.med : null, allUp: x.T.base.n ? x.T.base.ratio : null, allN: x.T.base.n, gap: x.gap, apN: ok ? K.apart.n : 0, apUp: ok && K.apart.n ? K.apart.ratio : null, ci: ok && K.ci ? K.ci.slice() : null,
            lastN: x.lastK.map(nameOf), lastDay: x.lastDay, ago: x.ago, wk: wk ? null : x.wkG || null }; }),
        cdl: { tf: wk ? "w" : "d", kind: S.kind, kindName: nameOf(S.kind), span: wk ? (S.n ? CDC_WK_SPAN : 0) : S.n, spanName: S.n ? (wk ? "최근 52주" : "최근 1년") : "저장 전체", h: gh, nmin: CDL_NMIN, last: last || null, tot, hi: C.hi, lo: C.lo, same: C.same, cn: C.n, enough: C.enough, now: C.now, wkNow: wk ? [] : rows.filter(x => x.wkG && x.wkG.ok && x.wkG.on).map(x => x.sym + (x.wkG.partial ? "*" : "")) } });
    } catch (e) { /* 내보내기 칸만 못 채움 */ }
  }
  const later = () => { if (currentTab === "compare") { try { paint(); } catch (e) { /* 이 표가 실패해도 다른 표는 그대로 둔다 */ } } };
  const prev = onShow.compare; onShow.compare = function () { if (prev) prev(); later(); };
  document.addEventListener("click", e => { if (!e.target.closest) return; const go = e.target.closest("#chartCdlGo"), wgo = e.target.closest("#chartCdlWkGo");
    if (e.target.closest("[data-cscope],#cmpPick")) setTimeout(later, 0);
    else if (wgo) { S.tf = "w"; if (okN(+wgo.dataset.n)) S.n = +wgo.dataset.n; if (CDC_WK_HS.indexOf(+wgo.dataset.wh) >= 0) S.wh = +wgo.dataset.wh; if (okKind(wgo.dataset.k)) S.kind = wgo.dataset.k; save(); showTab("compare"); cddGoTo("cmpCdlBox"); }   // 차트 탭 주봉 표 아래 단추(2026-12-28 05:10)
    else if (go) { S.tf = "d"; if (okN(+go.dataset.n)) S.n = +go.dataset.n; if (okH(+go.dataset.h)) S.h = +go.dataset.h; if (okKind(go.dataset.k)) S.kind = go.dataset.k; save(); showTab("compare"); cddGoTo("cmpCdlBox"); } }, true);   // 누른 단추가 다시 그려지며 사라지므로 먼저(capture) 듣는다
  document.addEventListener("books-ready", () => setTimeout(later, 0));
})();
