// dfpcmp.js — 비교 탭 "고점에서 떨어진 뒤 견주기" 표 (2026-12-31 개발 작업).
// 관심종목(또는 위에서 고른 종목)마다 고른 폭(−5 · −10 · −15 · −20 · −30%)으로, 지금 고점에서 얼마나 떨어져 있는지, 저장된 기록 안에서 그 폭 이상 떨어진 횟수,
// 그 뒤 더 떨어진 폭 · 고점을 되찾기까지 걸린 거래일 · 1개월(21거래일) 뒤 등락을 한 표로 견주고, 머리글로 줄을 세운다.
// 계산은 차트 탭 "고점에서 떨어진 뒤" 칸과 같은 dfpCalc(dropfrom.js)를 그대로 부른다 — 새 셈법 없음. 가격은 저장된 확정 일봉(분할 조정, 배당 미반영). 커넥터는 부르지 않는다.
// 번수가 적어(대개 10번 미만) 가운데 값만 보이고 "표본 부족"을 적는다(고정 규칙 7-5·7-10). 지난 기록을 센 것일 뿐 — 신호 · 확률 · 예측 · 점수 · 매수 · 매도 판단을 만들지 않는다.
// 글자는 textContent 로만 넣는다. dropfrom.js · compare.js(cmpScope* · cmpDdPct · cddGoTo) · nxdcmp.js 다음에 불러온다. dfcRow · dfcSort · dfcCount 는 node 로 테스트할 수 있다.
const DFC_COLS = { now: "지금 고점 대비", n: "떨어진 횟수", down: "그 뒤 더 하락(가운데)", back: "되찾기까지(가운데)", f21: "1개월 뒤(가운데)" };
// T = dfpCalc(rows, cut) 결과. 정렬에 쓰는 값만 꺼내 둔다(계산 없음). open = 마지막 하락이 아직 고점을 되찾지 못함(그 하락의 떨어진 날 · 며칠째)
function dfcRow(sym, T) {
  if (!T || !T.ok) return { sym, ok: false, len: T ? T.len : 0 };
  const last = T.list.length ? T.list[T.list.length - 1] : null, open = last && last.back == null ? { d: last.d, wait: last.wait, fall: last.fall } : null, F = T.f[0] || { n: 0, med: null };
  return { sym, ok: true, T, len: T.len, from: T.from, to: T.last.d, now: T.now, n: T.n, done: T.done, down: T.n ? T.down : null, worst: T.worst, back: T.done ? T.back : null, backMax: T.backMax,
    f21: F.n ? F.med : null, f21n: F.n, f21up: F.n ? F.up : 0, f21base: F.base == null ? null : F.base, open };
}
// 값으로 줄을 세운다. 값이 없는 줄(표본 없음 · 셀 수 없음)은 늘 맨 아래, 입력은 바꾸지 않는다. 같은 값이면 내 순서
function dfcSort(rows, key, dir) {
  if (key === "order" || !DFC_COLS[key]) return rows.slice();
  return rows.map((x, i) => ({ x, i, v: x.ok ? x[key] : null })).sort((a, b) => (a.v == null) - (b.v == null) || (a.v == null ? 0 : (a.v - b.v) * dir) || a.i - b.i).map(o => o.x);
}
// 요약: 지금 그 폭 이상 떨어져 있는 종목, 마지막 종가가 고점인 종목, 한 번도 그 폭만큼 떨어진 적 없는 종목, 표본 부족(1~9번) 종목, 기록 길이가 서로 다른지
function dfcCount(rows, cut, nmin) {
  const L = rows.filter(x => x.ok), pick = f => L.filter(f).map(x => x.sym), lens = new Set(L.map(x => x.len));
  return { n: L.length, deep: pick(x => x.now <= -cut + 1e-9), top: pick(x => x.now > -0.05), never: pick(x => x.n === 0), thin: pick(x => x.n > 0 && x.n < (nmin || 10)),
    open: pick(x => !!x.open), last: L.map(x => x.to).sort().pop() || null, diffLen: lens.size > 1 };
}
// 2026-12-31 06:50 개발 작업: 표 내보내기(cmpexport.js kind "dfc"). 화면 줄(dfcRow 결과)에서 값만 옮김 — 새 계산 없음.
function dfcPack(x) {
  if (!x || !x.ok) return { sym: x ? x.sym : "", ok: false, len: x ? x.len || 0 : 0 };
  return { sym: x.sym, ok: true, len: x.len, from: x.from, to: x.to, peakD: x.T && x.T.peak ? x.T.peak.d : null, now: x.now, n: x.n, done: x.done, down: x.down, worst: x.worst, back: x.back, backMax: x.backMax,
    f21: x.f21, f21n: x.f21n, f21up: x.f21up, f21base: x.f21base, open: x.open ? { d: x.open.d, wait: x.open.wait, fall: x.open.fall } : null };
}
// 지금 정렬 이름(내보내기 글 머리에)
function dfcSortName(key, dir) { const n = DFC_COLS[key]; return n && key !== "order" ? n + (dir > 0 ? " 작은 순" : " 큰 순") : "내 순서"; }
if (typeof module !== "undefined") module.exports = { DFC_COLS, dfcRow, dfcSort, dfcCount, dfcPack, dfcSortName };

if (typeof document !== "undefined" && typeof onShow !== "undefined") (function () {
  const S0 = { key: "order", dir: -1, cut: 10 }, KEY = "cmp-dfp-cut", CUTS = typeof DFP_CUTS !== "undefined" ? DFP_CUTS : [5, 10, 15, 20, 30], NMIN = typeof DFP_NMIN !== "undefined" ? DFP_NMIN : 10;
  try { const v = +localStorage.getItem(KEY); if (CUTS.includes(v)) S0.cut = v; } catch (e) { /* 기본 10% */ }
  const make = (tag, text, cls) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; return x; };
  const $id = id => document.getElementById(id), ymd = d => d.slice(2).replace(/-/g, "/"), tone = v => (v == null || Math.abs(v) < 0.05 ? "" : v > 0 ? "up" : "down");
  const pct = v => (typeof cmpDdPct === "function" ? cmpDdPct(v) : v == null ? "–" : (v < 0 ? "\u2212" : v > 0 ? "+" : "") + Math.abs(v).toFixed(1) + "%");
  const dd = v => (v == null ? "–" : (v % 1 ? v.toFixed(1) : v) + "일");
  function setCut(v) { if (!CUTS.includes(v)) return; S0.cut = v; try { localStorage.setItem(KEY, String(v)); } catch (e) { /* 기억 못 해도 동작 */ } }
  function box() {
    let b = $id("cmpDfpBox");
    if (!b) {
      if (!$id("cmpFoot")) return null;
      b = make("section"); b.id = "cmpDfpBox"; b.setAttribute("aria-label", "고점에서 떨어진 뒤 견주기");
      const st = make("style"), T = "#cmpDfpTable";
      st.textContent = "#cmpDfpBox{display:flex;flex-direction:column;gap:10px}#cmpDfpBox .dsh{margin:8px 0 -2px;font-size:15px}#cmpDfpCut{align-self:flex-start;flex-wrap:wrap;max-width:100%}#cmpDfpCut button{min-height:36px}"
        + T + " th," + T + " td{white-space:nowrap}" + T + " thead th{padding:0;vertical-align:bottom}" + T + " thead th:first-child{width:19%}"
        + T + " thead th button{width:100%;min-height:44px;padding:9px 6px 9px 2px;font-size:11.5px;line-height:1.3;text-align:right;color:var(--soft);white-space:normal;word-break:keep-all}" + T + " thead th:first-child button{text-align:left;padding-left:12px}"
        + T + " thead th button span," + T + " thead th button small{display:block}" + T + " thead th button small{font-size:10.5px;font-weight:400;color:var(--muted)}" + T + " thead th[aria-sort] button span{color:var(--ink);font-weight:600}"
        + T + " tbody th{vertical-align:top}" + T + " tbody th .go{padding:9px 2px 9px 12px}" + T + " td{padding:9px 6px 9px 0;font-size:12.5px;vertical-align:top}" + T + " td.dfcb{font-weight:600}"
        + T + " td small{display:block;white-space:normal;font-family:var(--body);font-size:10.5px;font-weight:400;color:var(--muted);line-height:1.35}" + T + " td.soft{color:var(--muted);font-family:var(--body);font-size:12px;white-space:normal}" + T + " td small.dfcw{color:var(--ma5)}"
        + "@media (max-width:379px){" + T + " tbody th .go{padding-left:8px;gap:4px;font-size:12px}" + T + " thead th:first-child button{padding-left:8px}" + T + " td{padding-right:4px;font-size:11.5px}" + T + " td small{font-size:10px}}";
      b.appendChild(st);
      b.appendChild(make("h2", "고점에서 떨어진 뒤 (지난 기록)", "dsh"));
      const seg = make("div", null, "seg"); seg.id = "cmpDfpCut"; seg.setAttribute("role", "group"); seg.setAttribute("aria-label", "고점에서 떨어진 폭");
      CUTS.forEach(v => { const x = make("button", "\u2212" + v + "%"); x.type = "button"; x.dataset.dfcc = String(v); seg.appendChild(x); }); b.appendChild(seg);
      b.appendChild(cmpScopeSeg("cmpDfpScope", "고점에서 떨어진 뒤"));
      const put = (tag, id, cls) => { const x = make(tag, null, cls); x.id = id; b.appendChild(x); return x; };
      put("p", "cmpDfpSum", "foot").setAttribute("role", "status");
      const t = make("table"); t.id = "cmpDfpTable"; t.setAttribute("aria-label", "종목별 고점에서 떨어진 뒤 움직임"); put("div", "cmpDfpWrap", "tbl").appendChild(t);
      put("p", "cmpDfpFoot", "foot");
      b.addEventListener("click", e => {
        const c = e.target.closest("button[data-dfcc]"), s = e.target.closest("button[data-dfcs]"), o = e.target.closest("button[data-dfco]");
        if (c) { setCut(+c.dataset.dfcc); paint(); const f = b.querySelector('[data-dfcc="' + c.dataset.dfcc + '"]'); if (f) f.focus({ preventScroll: true }); }
        else if (s) { const k = s.dataset.dfcs; if (k !== "order" && S0.key === k) S0.dir *= -1; else { S0.key = k; S0.dir = -1; } paint(); const f = b.querySelector('[data-dfcs="' + k + '"]'); if (f) f.focus({ preventScroll: true }); }
        else if (o) openChart(o.dataset.dfco);
      });
    }
    const a = ["cmpNxdBox", "cmpBmvBox", "cmpCdlBox", "cmpAdxBox", "cmpTgdBox", "cmpAvxBox", "cmpTrlBox", "cmpFlpBox", "cmpMpcBox", "cmpDgrBox", "cmpRkrBox", "cmpStkBox", "cmpDcaBox", "cmpKrwBox", "cmpEmBox", "cmpUdBox", "cmpMonBox", "cmpDdBox", "cmpRelBox", "cmp24Box", "cmpFoot"].map($id).find(Boolean);   // 비교 탭 맨 아래
    if (a && b.previousElementSibling !== a) a.after(b);
    return b;
  }
  function paint() {
    if (typeof cmp === "undefined" || !cmp.ready || typeof dfpCalc !== "function" || !box()) return;
    try { cmpScopePaint(); } catch (e) { /* 범위 버튼 글자만 못 맞춤 */ }
    document.querySelectorAll("#cmpDfpCut button").forEach(x => x.setAttribute("aria-pressed", String(+x.dataset.dfcc === S0.cut)));
    const t = $id("cmpDfpTable"), sum = $id("cmpDfpSum"), wrap = $id("cmpDfpWrap"), foot = $id("cmpDfpFoot"); t.textContent = ""; foot.textContent = ""; wrap.hidden = true;
    const give = info => { try { if (typeof cmpExpGive === "function") cmpExpGive("dfc", info); } catch (e) { /* 내보내기만 못 함 */ } }, none = () => give({ scope: "", sort: "", rows: [], dfc: null });   // 2026-12-31 06:50: 표 내보내기
    const syms = cmpScopeNow(); if (!syms.length) { sum.textContent = cmpScope === "picked" ? CMP_SCOPE_EMPTY : "계산할 수 있는 종목이 없습니다."; none(); return; }
    const cut = S0.cut, X = "\u2212" + cut + "%", rows = syms.map(s => dfcRow(s, dfpCalc(books[s].rows, cut)));
    wrap.hidden = false;
    const hr = make("tr");
    [["order", "종목", ""], ["now", "지금", "고점 대비"], ["n", X + " 이상", "떨어진 횟수"], ["down", "그 뒤", "더 하락"], ["back", "되찾기", "거래일"], ["f21", "1개월 뒤", "가운데"]].forEach(h => {
      const th = make("th"), bt = make("button"), on = S0.key === h[0] && h[0] !== "order"; th.scope = "col"; bt.type = "button"; bt.dataset.dfcs = h[0];
      bt.appendChild(make("span", h[1] + (on ? (S0.dir > 0 ? " ▲" : " ▼") : ""))); if (h[2]) bt.appendChild(make("small", h[2]));
      bt.setAttribute("aria-label", h[0] === "order" ? "내 순서로 되돌리기" : DFC_COLS[h[0]] + " 순으로 정렬"); if (on) th.setAttribute("aria-sort", S0.dir > 0 ? "ascending" : "descending");
      th.appendChild(bt); hr.appendChild(th); });
    t.appendChild(make("thead")).appendChild(hr); const tb = t.appendChild(make("tbody"));
    dfcSort(rows, S0.key, S0.dir).forEach(x => {
      const tr = make("tr"), th = make("th"), go = make("button", null, "go"); th.scope = "row"; go.type = "button"; go.dataset.dfco = x.sym;
      const dot = make("i"); dot.style.background = cmpColor(x.sym); go.appendChild(dot); go.appendChild(document.createTextNode(x.sym)); th.appendChild(go); tr.appendChild(th); tb.appendChild(tr);
      if (!x.ok) { const td = make("td", "셀 수 없음: 저장된 확정 일봉 " + x.len + "일", "soft"); td.colSpan = 5; tr.appendChild(td); return; }
      const cell = (text, small, cls, smCls) => { const td = make("td", text, "num " + (cls || "")); [].concat(small || []).forEach(m => td.appendChild(make("small", m, smCls))); tr.appendChild(td); };
      cell(x.now > -0.05 ? "고점" : pct(x.now), x.open ? ["못 되찾음 " + x.open.wait + "일째"] : x.now > -0.05 ? ymd(x.to) + " 종가" : "고점 " + ymd(x.T.peak.d), "dfcb " + tone(x.now));
      cell(x.n + "번", x.n ? (x.n < NMIN ? ["되찾음 " + x.done + "번", "표본 부족"] : "되찾음 " + x.done + "번") : "없음", "", x.n && x.n < NMIN ? "dfcw" : "");
      if (!x.n) { cell("–"); cell("–"); cell("–"); return; }
      cell(x.down > -0.05 ? "없음" : pct(x.down), "최대 " + pct(x.worst), tone(x.down));
      cell(x.done ? dd(x.back) : "아직", x.done ? "최대 " + dd(x.backMax) : "");
      cell(x.f21 == null ? "아직" : pct(x.f21), x.f21n ? [x.f21n + "번 중 " + x.f21up + "번 오름", "아무 날 " + pct(x.f21base)] : "", tone(x.f21));
    });
    const sorted = dfcSort(rows, S0.key, S0.dir), C = dfcCount(rows, cut, NMIN);
    if (!C.n) sum.textContent = "셀 수 있는 종목이 없습니다.";
    else sum.textContent = (C.last ? ymd(C.last) + " 종가 기준 " : "") + (C.deep.length ? "지금 고점에서 " + cut + "% 이상 떨어져 있는 종목 " + C.deep.length + "개(" + C.deep.join(", ") + ")" : "지금 고점에서 " + cut + "% 이상 떨어져 있는 종목은 없습니다")
      + (C.top.length ? ", 마지막 종가가 고점인 종목 " + C.top.length + "개(" + C.top.join(", ") + ")" : "") + ". "
      + (C.never.length ? "저장된 기록 안에서 " + X + "만큼 떨어진 적이 없는 종목: " + C.never.join(", ") + ". " : "")
      + (C.thin.length ? "횟수가 " + NMIN + "번 미만이라 표본이 부족한 종목: " + C.thin.join(", ") + "." : "");
    const odd = rows.filter(x => x.ok && C.last && x.to !== C.last);
    foot.textContent = (odd.length ? "마지막 거래일이 다른 종목: " + odd.map(x => x.sym + " " + ymd(x.to)).join(", ") + ". " : "")
      + (C.diffLen ? "저장된 기록 길이가 종목마다 달라(" + rows.filter(x => x.ok).map(x => x.sym + " " + x.len + "일").join(", ") + ") 지나온 시기가 다르므로 그대로 견주기 어렵습니다. " : "")
      + "못 되찾음 N일째 = 마지막으로 " + cut + "% 넘게 떨어진 날부터 지금까지 종가가 아직 고점에 닿지 않은 거래일 수. 고점 = 그날까지 저장된 종가 가운데 가장 높은 값(저장된 기록 " + (rows.find(x => x.ok) || {}).from + " 무렵부터라 그 전에 더 높은 값이 있었다면 알 수 없음). 떨어진 날 = 종가가 고점에서 처음으로 " + cut + "% 이상 낮아진 날이며, 종가로 고점을 되찾은 뒤에야 다음 번을 셉니다. "
      + "그 뒤 더 하락 = 떨어진 날 종가에서 되찾기 전 가장 낮은 종가까지(가운데 값 · 최대), 되찾기 = 떨어진 날에서 종가가 고점 이상이 된 날까지 거래일(이미 되찾은 것만 센 가운데 값이라 아직 못 되찾은 하락이 있으면 실제보다 짧게 보임), "
      + "1개월 뒤 = 떨어진 날 종가에서 21거래일 뒤 종가까지 등락의 가운데 값(아무 날 = 기록 안 모든 날에서 21거래일 뒤 등락의 가운데 값). 계산은 차트 탭 \"고점에서 떨어진 뒤\" 칸과 같습니다. "
      + "가격: 저장된 확정 일봉 종가(분할 조정, 배당 미반영)라 받아 둔 지금 가격은 넣지 않았습니다. 머리글을 누르면 그 값 순으로 줄을 세웁니다(좋고 나쁨의 순위가 아님). 이 기간의 시장 흐름이 그대로 담긴 지난 기록일 뿐 앞으로도 되찾는다는 뜻이 아니며, 매수·매도 추천이 아닙니다.";
    if (!C.n) { none(); return; }
    give({ scope: typeof cmpScopeName === "function" ? cmpScopeName() : "", sort: dfcSortName(S0.key, S0.dir), rows: sorted.map(dfcPack),
      dfc: { cut, nmin: NMIN, h: 21, last: C.last, diffLen: C.diffLen, sum: sum.textContent } });
  }
  const later = () => { if (currentTab === "compare") { try { paint(); } catch (e) { /* 이 표가 실패해도 다른 표는 그대로 둔다 */ } } };
  const prev = onShow.compare; onShow.compare = function () { if (prev) prev(); later(); };
  // 2026-12-31 07:10 개발 작업: 차트 탭 "고점에서 떨어진 뒤" 칸의 #chartDfpGo(data-cut = 그 칸에서 고른 폭)를 누르면 같은 폭으로 이 표를 연다
  document.addEventListener("click", e => { if (!e.target.closest) return; const go = e.target.closest("#chartDfpGo");
    if (e.target.closest("[data-cscope],#cmpPick")) setTimeout(later, 0);
    else if (go) { setCut(+go.dataset.cut); if (typeof showTab === "function") showTab("compare"); if (typeof cddGoTo === "function") cddGoTo("cmpDfpBox"); } }, true);   // 누른 버튼이 다시 그려지며 사라지므로 먼저(capture) 듣는다
  document.addEventListener("books-ready", () => setTimeout(later, 0));
  // 2026-12-31 07:31 개발 작업: 종목 이름을 눌러 차트 칸으로 갈 때(cmpgo.js CGO_MAP dfco · CGO_PRE) 표에서 고른 폭을 차트 칸(dropfrom.js)에도 맞춤
  window.dfcGoPre = () => { if (typeof window.dfpSetCut === "function") window.dfpSetCut(S0.cut); };
})();
