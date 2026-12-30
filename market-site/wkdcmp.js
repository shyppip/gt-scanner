// wkdcmp.js — 비교 탭 "요일별 하루 등락" 표 (2026-12-22 개발 작업).
// 관심종목마다 요일(월~금)별 오른 날 비율을 한 표로 견주고, 그 종목의 요일 전체 비율과 95% 윌슨 구간으로 구분되는 칸을 노란색으로 표시한다.
// 계산은 차트 탭 칸과 같은 wkdStats·wkdVerdict(weekday.js), 하루 등락은 mvReturns(movesize.js), 가격은 저장된 확정 일봉. 커넥터는 부르지 않는다.
// 지난 기록을 요일로 나눠 센 것일 뿐 — 다음 요일의 방향·확률·예측·점수·매수·매도 판단을 만들지 않는다. 글자는 textContent 로만 넣는다.
// weekday.js·compare.js(cmpScope*·cddGoTo)·stkcmp.js 다음에 불러온다. wkcRow·wkcSort·wkcCount 는 node 로 테스트할 수 있다.
const WKC_KEYS = ["order", "d1", "d2", "d3", "d4", "d5", "all"];
// S = wkdStats 결과 또는 null(표본 부족), days = 센 거래일 수
function wkcRow(sym, S, days) {
  const r = { sym, days, S };
  [1, 2, 3, 4, 5].forEach(i => { r["d" + i] = S && S.days[i].n ? S.days[i].ratio * 100 : null; r["v" + i] = S ? wkdVerdict(S.days[i], S.all) : "few"; });
  r.all = S && S.all.n ? S.all.ratio * 100 : null;
  return r;
}
// 값으로 줄을 세운다. 값이 없는 줄은 늘 맨 아래, 입력은 바꾸지 않는다. 같은 값이면 내 순서
function wkcSort(rows, key, dir) {
  if (key === "order") return rows.slice();
  return rows.map((x, i) => ({ x, i, v: x[key] })).sort((a, b) => (a.v == null) - (b.v == null) || (a.v == null ? 0 : (a.v - b.v) * dir) || a.i - b.i).map(o => o.x);
}
// 센 칸 수(종목 × 요일, 표본 부족 제외)·구간 밖 칸·요일마다 자기 전체보다 오른 날 비율이 높았던·낮았던 종목 수
function wkcCount(rows) {
  const L = rows.filter(x => x.S), out = { n: L.length, cells: 0, diff: [], hi: [0, 0, 0, 0, 0, 0], lo: [0, 0, 0, 0, 0, 0] };
  L.forEach(x => [1, 2, 3, 4, 5].forEach(i => {
    const v = x["v" + i]; if (v === "few") return; out.cells++;
    if (v === "diff") out.diff.push({ sym: x.sym, i, ratio: x["d" + i] });
    if (x["d" + i] > x.all) out.hi[i]++; else if (x["d" + i] < x.all) out.lo[i]++;
  }));
  return out;
}
// 2026-12-30 18:10 개발 작업: 내보내기(cmpexport.js kind "wkc")에 넘길 값만 옮긴다 — 계산 없음. 비율은 0~1, 평균은 %
function wkcPack(x) {
  const S = x.S, D = s => ({ n: s.n, up: s.up, ratio: s.ratio, mean: s.mean, ci: s.ci ? [s.ci.lo, s.ci.hi] : null });
  return { sym: x.sym, date: x.to || null, from: x.from || null, days: x.days, few: !S,
    wd: S ? [1, 2, 3, 4, 5].map(i => Object.assign(D(S.days[i]), { v: x["v" + i] })) : null, all: S ? D(S.all) : null };
}
if (typeof module !== "undefined") module.exports = { WKC_KEYS, wkcRow, wkcSort, wkcCount, wkcPack };

if (typeof document !== "undefined" && typeof onShow !== "undefined") (function () {
  const S0 = { key: "order", dir: -1, n: 252 }, KEY = "cmp-wkd-n";
  try { const v = localStorage.getItem(KEY); if (v != null && WKD_SPANS.some(x => String(x[1]) === v)) S0.n = +v; } catch (e) { /* 기본 1년 */ }
  const make = (tag, text, cls) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; return x; };
  const $id = id => document.getElementById(id), ymd = d => d.slice(2).replace(/-/g, "/");
  const pct = v => (Math.abs(v) < 0.005 ? "" : v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(2) + "%", tone = v => (v > 0 ? "up" : v < 0 ? "down" : "");
  const give = info => { try { if (typeof cmpExpGive === "function") cmpExpGive("wkc", info); } catch (e) { /* 내보내기만 못 함 */ } };
  const wkcSortName = () => (S0.key === "order" ? "내 순서" : (S0.key === "all" ? "전체" : WKD_NAMES[+S0.key.slice(1)] + "요일") + " 오른 날 비율 " + (S0.dir < 0 ? "높은 순" : "낮은 순"));
  function setSpan(n) { if (!WKD_SPANS.some(x => x[1] === n)) return; S0.n = n; try { localStorage.setItem(KEY, String(n)); } catch (e) { /* 기억 못 해도 동작 */ } }
  function box() {
    let b = $id("cmpWkdBox");
    if (!b) {
      if (!$id("cmpFoot")) return null;
      b = make("section"); b.id = "cmpWkdBox"; b.setAttribute("aria-label", "요일별 하루 등락 견주기");
      const st = make("style"), T = "#cmpWkdTable";
      st.textContent = "#cmpWkdBox{display:flex;flex-direction:column;gap:10px}#cmpWkdBox .dsh{margin:8px 0 -2px;font-size:15px}#cmpWkdSpan{align-self:flex-start}#cmpWkdSpan button{min-height:36px}"
        + T + " th," + T + " td{white-space:nowrap}" + T + " thead th{padding:0;vertical-align:bottom}" + T + " thead th:first-child{width:20%}" + T + " thead th:last-child{width:15%}"
        + T + " thead th button{width:100%;min-height:44px;padding:9px 6px 9px 0;font-size:11.5px;line-height:1.3;text-align:right;color:var(--soft);white-space:normal;word-break:keep-all}" + T + " thead th:first-child button{text-align:left;padding-left:12px}"
        + T + " thead th button span," + T + " thead th button small{display:block}" + T + " thead th button small{font-size:10.5px;font-weight:400;color:var(--muted)}" + T + " thead th[aria-sort] button span{color:var(--ink);font-weight:600}"
        + T + " tbody th{vertical-align:top}" + T + " tbody th .go{padding:9px 2px 9px 12px}" + T + " td{padding:9px 6px 9px 0;font-size:12.5px;vertical-align:top}" + T + " td.wkcall{font-weight:600;border-left:1px solid var(--line)}"
        + T + " td small{display:block;font-family:var(--body);font-size:10.5px;font-weight:400;color:var(--muted);line-height:1.35}" + T + " td.wkcdiff{color:var(--ma5);font-weight:600}" + T + " td.wkcdiff small{color:var(--ma5)}"
        + T + " td.wkcfew{color:var(--muted)}" + T + " td.soft{color:var(--muted);font-family:var(--body);font-size:12px;white-space:normal}"
        + "@media (max-width:379px){" + T + " tbody th .go{padding-left:8px;gap:4px;font-size:12px}" + T + " thead th:first-child button{padding-left:8px}" + T + " td{padding-right:4px;font-size:11.5px}" + T + " td small{font-size:9.5px}" + T + " thead th button{padding-right:4px}}";
      b.appendChild(st);
      b.appendChild(make("h2", "요일별 하루 등락 (지난 기록)", "dsh"));
      const seg = make("div", null, "seg"); seg.id = "cmpWkdSpan"; seg.setAttribute("role", "group"); seg.setAttribute("aria-label", "센 기간");
      WKD_SPANS.forEach(([t, n]) => { const x = make("button", t); x.type = "button"; x.dataset.wkcn = String(n); seg.appendChild(x); }); b.appendChild(seg);
      b.appendChild(cmpScopeSeg("cmpWkdScope", "요일별 하루 등락"));
      const put = (tag, id, cls) => { const x = make(tag, null, cls); x.id = id; b.appendChild(x); return x; };
      put("p", "cmpWkdSum", "foot").setAttribute("role", "status");
      const t = make("table"); t.id = "cmpWkdTable"; t.setAttribute("aria-label", "종목별 요일마다 오른 날 비율과 하루 평균"); put("div", "cmpWkdWrap", "tbl").appendChild(t);
      put("p", "cmpWkdFoot", "foot");
      b.addEventListener("click", e => {
        const n = e.target.closest("button[data-wkcn]"), s = e.target.closest("button[data-wkcs]"), o = e.target.closest("button[data-wkco]");
        if (n) { setSpan(+n.dataset.wkcn); paint(); const f = b.querySelector('[data-wkcn="' + n.dataset.wkcn + '"]'); if (f) f.focus({ preventScroll: true }); }
        else if (s) { const k = s.dataset.wkcs; if (k !== "order" && S0.key === k) S0.dir *= -1; else { S0.key = k; S0.dir = -1; } paint(); const f = b.querySelector('[data-wkcs="' + k + '"]'); if (f) f.focus({ preventScroll: true }); }
        else if (o) openChart(o.dataset.wkco);
      });
    }
    const a = ["cmpStkBox", "cmpDcaBox", "cmpKrwBox", "cmpEmBox", "cmpUdBox", "cmpMonBox", "cmpDdBox", "cmpRelBox", "cmp24Box", "cmpFoot"].map($id).find(Boolean);   // 비교 탭 맨 아래
    if (a && b.previousElementSibling !== a) a.after(b);
    return b;
  }
  function paint() {
    if (typeof cmp === "undefined" || !cmp.ready || !box()) return;
    try { cmpScopePaint(); } catch (e) { /* 범위 버튼 글자만 못 맞춤 */ }
    document.querySelectorAll("#cmpWkdSpan button").forEach(x => x.setAttribute("aria-pressed", String(+x.dataset.wkcn === S0.n)));
    const t = $id("cmpWkdTable"), sum = $id("cmpWkdSum"), wrap = $id("cmpWkdWrap"), foot = $id("cmpWkdFoot"); t.textContent = ""; foot.textContent = ""; wrap.hidden = true;
    const syms = cmpScopeNow(); if (!syms.length) { sum.textContent = cmpScope === "picked" ? CMP_SCOPE_EMPTY : "계산할 수 있는 종목이 없습니다."; give({ rows: [] }); return; }
    const rows = syms.map(s => { const all = mvReturns(books[s].rows), R = S0.n ? all.slice(-S0.n) : all; const r = wkcRow(s, R.length < WKD_MIN ? null : wkdStats(R), R.length); r.from = R.length ? R[0].d : null; r.to = R.length ? R[R.length - 1].d : null; return r; });
    wrap.hidden = false;
    const hr = make("tr");
    [["order", "종목", ""], ["d1", "월", ""], ["d2", "화", ""], ["d3", "수", ""], ["d4", "목", ""], ["d5", "금", ""], ["all", "전체", ""]].forEach(h => {
      const th = make("th"), bt = make("button"), on = S0.key === h[0] && h[0] !== "order"; th.scope = "col"; bt.type = "button"; bt.dataset.wkcs = h[0];
      bt.appendChild(make("span", h[1] + (on ? (S0.dir > 0 ? " ▲" : " ▼") : "")));
      bt.setAttribute("aria-label", h[0] === "order" ? "내 순서로 되돌리기" : h[1] + (h[0] === "all" ? "" : "요일") + " 오른 날 비율 순으로 정렬"); if (on) th.setAttribute("aria-sort", S0.dir > 0 ? "ascending" : "descending");
      th.appendChild(bt); hr.appendChild(th); });
    t.appendChild(make("thead")).appendChild(hr); const tb = t.appendChild(make("tbody"));
    const sorted = wkcSort(rows, S0.key, S0.dir);
    sorted.forEach(x => {
      const tr = make("tr"), th = make("th"), go = make("button", null, "go"); th.scope = "row"; go.type = "button"; go.dataset.wkco = x.sym;
      const dot = make("i"); dot.style.background = cmpColor(x.sym); go.appendChild(dot); go.appendChild(document.createTextNode(x.sym)); th.appendChild(go); tr.appendChild(th); tb.appendChild(tr);
      if (!x.S) { const td = make("td", "표본 부족: 센 거래일 " + x.days + "일(" + WKD_MIN + "일 이상이어야 셈)", "soft"); td.colSpan = 6; tr.appendChild(td); return; }
      [1, 2, 3, 4, 5].forEach(i => {
        const s = x.S.days[i], v = x["v" + i], td = make("td", s.n ? (s.ratio * 100).toFixed(0) + "%" : "—", "num" + (v === "diff" ? " wkcdiff" : v === "few" ? " wkcfew" : ""));
        td.appendChild(make("small", v === "few" ? "표본 부족" : pct(s.mean), v === "few" ? "" : tone(s.mean)));
        td.title = "날 수 " + s.n + (s.ci ? ", 95% 구간 " + (s.ci.lo * 100).toFixed(0) + "~" + (s.ci.hi * 100).toFixed(0) + "%" : ""); tr.appendChild(td);
      });
      const A = x.S.all, td = make("td", (A.ratio * 100).toFixed(0) + "%", "num wkcall"); td.appendChild(make("small", A.n + "일")); tr.appendChild(td);
    });
    const C = wkcCount(rows), last = rows.filter(x => x.S).map(x => x.to).sort().pop();
    if (!C.n) sum.textContent = "이 기간으로 셀 수 있는 종목이 없습니다(" + WKD_MIN + "거래일 미만).";
    else {
      const most = [1, 2, 3, 4, 5].reduce((a, i) => (C.hi[i] > C.hi[a] ? i : a), 1), least = [1, 2, 3, 4, 5].reduce((a, i) => (C.lo[i] > C.lo[a] ? i : a), 1), exp = C.cells * 0.05;
      sum.textContent = (last ? ymd(last) + " 종가까지 " : "") + C.n + "개 종목 × 5요일 = " + C.cells + "칸 중 오른 날 비율의 95% 구간이 그 종목 전체 비율을 비켜 간(노란) 칸은 " + C.diff.length + "칸"
        + (C.diff.length ? "(" + C.diff.map(d => d.sym + " " + WKD_NAMES[d.i]).join(", ") + ")" : "") + ". 아무 차이가 없어도 우연히 " + exp.toFixed(1) + "칸쯤은 이렇게 나올 수 있어"
        + (C.diff.length <= Math.ceil(exp * 2) ? " 요일에 따른 차이를 이 기록으로는 구분하기 어렵습니다." : " 그보다 많지만, 종목끼리 같이 움직여 서로 독립이 아니므로 요일 효과라고 단정할 수 없습니다.")
        + " 자기 전체보다 오른 날 비율이 높았던 종목이 가장 많은 요일은 " + WKD_NAMES[most] + "요일(" + C.hi[most] + "개), 낮았던 종목이 가장 많은 요일은 " + WKD_NAMES[least] + "요일(" + C.lo[least] + "개).";
    }
    const odd = rows.filter(x => x.S && last && x.to !== last), cut = rows.filter(x => x.S && S0.n && x.days < S0.n);
    foot.textContent = (odd.length ? "마지막 거래일이 다른 종목: " + odd.map(x => x.sym + " " + ymd(x.to)).join(", ") + ". " : "")
      + (cut.length ? "시세가 짧아 " + cut.map(x => x.sym + " " + x.days + "일").join(", ") + "만 셌습니다. " : "")
      + "큰 글씨 = 그 요일에 오른 날 비율(0.00% 보다 오른 날, 보합은 오르지 않은 날로 셈), 작은 글씨 = 그 요일 하루 평균 등락률, 전체 = 요일을 가리지 않은 오른 날 비율과 센 날 수. "
      + "노란 칸 = 그 요일 오른 날 비율의 95% 윌슨 구간에 그 종목 전체 비율이 들어가지 않음(하루끼리 겹치지 않는 표본, 요일 칸이 " + WKD_NMIN + "일 미만이면 표본 부족). 칸을 길게 누르거나 마우스를 올리면 날 수와 구간이 보입니다. "
      + "하루 = 전일 종가 대비 그날 종가(정규장 종가끼리), 요일 = 그 거래일의 미국 날짜라 월요일은 주말을 지난 등락입니다. 가격: 저장된 확정 일봉 종가(분할 조정, 배당 미반영)라 받아 둔 지금 가격은 넣지 않았습니다. "
      + "여러 종목을 합친 셈은 종목끼리 같이 움직여 서로 독립이 아닙니다. 머리글을 누르면 그 값 순으로 줄을 세웁니다(좋고 나쁨의 순위가 아님). 지난 기록을 요일로 나눠 센 것일 뿐 다음 요일의 방향·확률이 아니며 매수·매도 추천이 아닙니다.";
    const sp = WKD_SPANS.find(v => v[1] === S0.n);
    give({ scope: cmpScopeName(), sort: wkcSortName(), rows: sorted.map(wkcPack), wkc: { span: S0.n, spanName: sp ? sp[0] : String(S0.n), nmin: WKD_NMIN, min: WKD_MIN, last: last || null, sum: sum.textContent } });
  }
  const later = () => { if (currentTab === "compare") { try { paint(); } catch (e) { /* 이 표가 실패해도 다른 표는 그대로 둔다 */ } } };
  const prev = onShow.compare; onShow.compare = function () { if (prev) prev(); later(); };
  document.addEventListener("click", e => { if (!e.target.closest) return; const go = e.target.closest("#chartWkdGo");
    if (e.target.closest("[data-cscope],#cmpPick")) setTimeout(later, 0); else if (go) { setSpan(+go.dataset.n); showTab("compare"); cddGoTo("cmpWkdBox"); } }, true);   // 누른 버튼이 다시 그려지며 사라지므로 먼저(capture) 듣는다
  document.addEventListener("books-ready", () => setTimeout(later, 0));
  // 2026-12-28 09:11: 종목 이름을 눌러 차트 칸으로 갈 때(cmpgo.js CGO_PRE) 표의 기간을 차트 칸(weekday.js)에도 맞춤
  window.wkcGoPre = () => { if (typeof window.wkdSetSpan === "function") window.wkdSetSpan(S0.n); };
})();
