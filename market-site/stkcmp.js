// stkcmp.js — 비교 탭 "연속 오른 날 · 내린 날" 표 (2026-12-22 개발 작업).
// 관심종목마다 마지막 거래일 기준 지금 며칠 연속 오르거나 내렸는지, 이 기간에 그만큼 이상 이어진 횟수, 가장 길었던 연속 오름·내림을 한 표로 견준다.
// 계산은 차트 탭 칸과 같은 stkWindow·stkRuns·stkStats(streak.js), 하루 등락은 mvReturns(movesize.js), 가격은 저장된 확정 일봉. 커넥터는 부르지 않는다.
// 지난 기록을 세기만 한다 — 다음 날 방향·확률·예측·점수·매수·매도 판단을 만들지 않는다. 글자는 textContent 로만 넣는다.
// streak.js·compare.js(cmpScope*·cmpDdPct·cddGoTo)·dcacmp.js 다음에 불러온다. stcRow·stcSort·stcCount 는 node 로 테스트할 수 있다.
// S = stkStats 결과 또는 null(표본 부족), days = 센 거래일 수
function stcRow(sym, S, days) {
  if (!S) return { sym, days, S: null, now: null, ge: null, up: null, down: null };
  const N = S.now;
  return { sym, days, S, now: N.dir * N.n, ge: N.dir ? S.ge : null, up: S.longUp ? S.longUp.n : null, down: S.longDown ? S.longDown.n : null };
}
// 값(부호 그대로)으로 줄을 세운다. 값이 없는 줄은 늘 맨 아래, 입력은 바꾸지 않는다. 같은 값이면 내 순서
function stcSort(rows, key, dir) {
  if (key === "order") return rows.slice();
  return rows.map((x, i) => ({ x, i, v: x[key] })).sort((a, b) => (a.v == null) - (b.v == null) || (a.v == null ? 0 : (a.v - b.v) * dir) || a.i - b.i).map(o => o.x);
}
// 지금 연속 오름·내림·보합 종목, 지금 연속이 그 기간에 가장 긴(같은 방향 끝난 연속 중 이만큼 이상이 0번) 종목
function stcCount(rows) {
  const L = rows.filter(x => x.S), pick = f => L.filter(f).map(x => x.sym);
  return { n: L.length, up: pick(x => x.now > 0), down: pick(x => x.now < 0), flat: pick(x => x.now === 0), record: pick(x => x.now !== 0 && x.ge === 0) };
}
// 2026-12-30 20:10 개발 작업: 표 내보내기(cmpexport.js kind "stc")에 넘길 줄 — stcRow 결과(streak.js stkStats 셈)에서 값만 옮긴다(새 계산 없음). 표본 부족 줄(ok 아님)은 값이 모두 null.
// odd = 지금 연속의 마지막 날이 표의 가장 늦은 날(last)과 다름. live = 가장 긴 연속이 지금 이어지는 연속 그 자체(아직 끝나지 않음)
const STC_COLS = { now: "지금 연속", ge: "그 이상 이어진 횟수", up: "가장 긴 연속 오름", down: "가장 긴 연속 내림" };
function stcPack(x, last) {
  const S = x.S, ok = !!S, N = ok ? S.now : null, L = (R, k) => (ok && R ? R[k] : null);
  return { sym: x.sym, ok, days: x.days, from: x.from || null, cut: !!x.cut, to: ok ? N.to : null,
    dir: ok ? N.dir : null, n: ok ? N.n : null, nowFrom: ok ? N.from : null, cum: ok && N.dir ? N.cum : null,
    ge: ok && N.dir ? S.ge : null, total: ok && N.dir ? S.total : null, lastGeTo: ok && N.dir && S.lastGe ? S.lastGe.to : null, lastGeN: ok && N.dir && S.lastGe ? S.lastGe.n : null,
    upN: L(S && S.longUp, "n"), upFrom: L(S && S.longUp, "from"), upTo: L(S && S.longUp, "to"), upCum: L(S && S.longUp, "cum"), upLive: ok && !!S.longUp && S.longUp === N,
    downN: L(S && S.longDown, "n"), downFrom: L(S && S.longDown, "from"), downTo: L(S && S.longDown, "to"), downCum: L(S && S.longDown, "cum"), downLive: ok && !!S.longDown && S.longDown === N,
    nUp: ok ? S.nUp : null, nDown: ok ? S.nDown : null, flat: ok ? S.flat : null, odd: !!(ok && last && N.to !== last) };
}
if (typeof module !== "undefined") module.exports = { stcRow, stcSort, stcCount, STC_COLS, stcPack };

if (typeof document !== "undefined" && typeof onShow !== "undefined") (function () {
  const S0 = { key: "order", dir: -1, n: 252 }, KEY = "cmp-stk-n";
  try { const v = localStorage.getItem(KEY); if (v != null && STK_SPANS.some(x => String(x[1]) === v)) S0.n = +v; } catch (e) { /* 기본 1년 */ }
  const make = (tag, text, cls) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; return x; };
  const $id = id => document.getElementById(id), ymd = d => d.slice(2).replace(/-/g, "/"), tone = d => (d > 0 ? "up" : d < 0 ? "down" : "");
  function setSpan(n) { if (!STK_SPANS.some(x => x[1] === n)) return; S0.n = n; try { localStorage.setItem(KEY, String(n)); } catch (e) { /* 기억 못 해도 동작 */ } }
  function box() {
    let b = $id("cmpStkBox");
    if (!b) {
      if (!$id("cmpFoot")) return null;
      b = make("section"); b.id = "cmpStkBox"; b.setAttribute("aria-label", "연속 오른 날 내린 날 견주기");
      const st = make("style"), T = "#cmpStkTable";
      st.textContent = "#cmpStkBox{display:flex;flex-direction:column;gap:10px}#cmpStkBox .dsh{margin:8px 0 -2px;font-size:15px}#cmpStkSpan{align-self:flex-start}#cmpStkSpan button{min-height:36px}"
        + T + " th," + T + " td{white-space:nowrap}" + T + " thead th{padding:0;vertical-align:bottom}" + T + " thead th:first-child{width:21%}"
        + T + " thead th button{width:100%;min-height:44px;padding:9px 8px 9px 2px;font-size:11.5px;line-height:1.3;text-align:right;color:var(--soft);white-space:normal;word-break:keep-all}" + T + " thead th:first-child button{text-align:left;padding-left:12px}"
        + T + " thead th button span," + T + " thead th button small{display:block}" + T + " thead th button small{font-size:10.5px;font-weight:400;color:var(--muted)}" + T + " thead th[aria-sort] button span{color:var(--ink);font-weight:600}"
        + T + " tbody th{vertical-align:top}" + T + " tbody th .go{padding:9px 2px 9px 12px}" + T + " td{padding:9px 8px 9px 0;font-size:12.5px;vertical-align:top}" + T + " td.stcb{font-weight:600}"
        + T + " td small{display:block;white-space:normal;font-family:var(--body);font-size:10.5px;font-weight:400;color:var(--muted);line-height:1.35}" + T + " td.soft{color:var(--muted);font-family:var(--body);font-size:12px;white-space:normal}" + T + " td.stcrec small{color:var(--ma5)}"
        + "@media (max-width:379px){" + T + " tbody th .go{padding-left:8px;gap:4px;font-size:12px}" + T + " thead th:first-child button{padding-left:8px}" + T + " td{padding-right:6px;font-size:11.5px}" + T + " td small{font-size:10px}}";
      b.appendChild(st);
      b.appendChild(make("h2", "연속 오른 날 · 내린 날 (지난 기록)", "dsh"));
      const seg = make("div", null, "seg"); seg.id = "cmpStkSpan"; seg.setAttribute("role", "group"); seg.setAttribute("aria-label", "센 기간");
      STK_SPANS.forEach(([t, n]) => { const x = make("button", t); x.type = "button"; x.dataset.stcn = String(n); seg.appendChild(x); }); b.appendChild(seg);
      b.appendChild(cmpScopeSeg("cmpStkScope", "연속 오른 날 내린 날"));
      const put = (tag, id, cls) => { const x = make(tag, null, cls); x.id = id; b.appendChild(x); return x; };
      put("p", "cmpStkSum", "foot").setAttribute("role", "status");
      const t = make("table"); t.id = "cmpStkTable"; t.setAttribute("aria-label", "종목별 지금 연속과 가장 길었던 연속"); put("div", "cmpStkWrap", "tbl").appendChild(t);
      put("p", "cmpStkFoot", "foot");
      b.addEventListener("click", e => {
        const n = e.target.closest("button[data-stcn]"), s = e.target.closest("button[data-stcs]"), o = e.target.closest("button[data-stco]");
        if (n) { setSpan(+n.dataset.stcn); paint(); const f = b.querySelector('[data-stcn="' + n.dataset.stcn + '"]'); if (f) f.focus({ preventScroll: true }); }
        else if (s) { const k = s.dataset.stcs; if (k !== "order" && S0.key === k) S0.dir *= -1; else { S0.key = k; S0.dir = -1; } paint(); const f = b.querySelector('[data-stcs="' + k + '"]'); if (f) f.focus({ preventScroll: true }); }
        else if (o) openChart(o.dataset.stco);
      });
    }
    const a = ["cmpDcaBox", "cmpKrwBox", "cmpEmBox", "cmpUdBox", "cmpMonBox", "cmpDdBox", "cmpRelBox", "cmp24Box", "cmpFoot"].map($id).find(Boolean);   // 비교 탭 맨 아래
    if (a && b.previousElementSibling !== a) a.after(b);
    return b;
  }
  const give = info => { try { if (typeof cmpExpGive === "function") cmpExpGive("stc", info); } catch (e) { /* 내보내기만 못 함 */ } };
  const stcSortName = () => (S0.key === "order" || !STC_COLS[S0.key] ? "내 순서" : STC_COLS[S0.key] + (S0.dir < 0 ? " 큰 순" : " 작은 순"));
  function paint() {
    if (typeof cmp === "undefined" || !cmp.ready || !box()) return;
    try { cmpScopePaint(); } catch (e) { /* 범위 버튼 글자만 못 맞춤 */ }
    document.querySelectorAll("#cmpStkSpan button").forEach(x => x.setAttribute("aria-pressed", String(+x.dataset.stcn === S0.n)));
    const t = $id("cmpStkTable"), sum = $id("cmpStkSum"), wrap = $id("cmpStkWrap"), foot = $id("cmpStkFoot"); t.textContent = ""; foot.textContent = ""; wrap.hidden = true;
    const syms = cmpScopeNow(); if (!syms.length) { sum.textContent = cmpScope === "picked" ? CMP_SCOPE_EMPTY : "계산할 수 있는 종목이 없습니다."; give({ rows: [] }); return; }
    const rows = syms.map(s => { const W = stkWindow(mvReturns(books[s].rows), S0.n); const r = stcRow(s, W.rets.length < STK_MIN ? null : stkStats(stkRuns(W.rets)), W.rets.length); r.cut = W.cut; r.from = W.rets.length ? W.rets[0].d : null; return r; });
    wrap.hidden = false;
    const hr = make("tr");
    [["order", "종목", ""], ["now", "지금", "연속 · 누적"], ["ge", "그 이상", "끝난 것 중"], ["up", "가장 긴", "연속 오름"], ["down", "가장 긴", "연속 내림"]].forEach(h => {
      const th = make("th"), bt = make("button"), on = S0.key === h[0] && h[0] !== "order"; th.scope = "col"; bt.type = "button"; bt.dataset.stcs = h[0];
      bt.appendChild(make("span", h[1] + (on ? (S0.dir > 0 ? " ▲" : " ▼") : ""))); if (h[2]) bt.appendChild(make("small", h[2]));
      bt.setAttribute("aria-label", h[0] === "order" ? "내 순서로 되돌리기" : h[1] + " " + h[2] + " 순으로 정렬"); if (on) th.setAttribute("aria-sort", S0.dir > 0 ? "ascending" : "descending");
      th.appendChild(bt); hr.appendChild(th); });
    t.appendChild(make("thead")).appendChild(hr); const tb = t.appendChild(make("tbody"));
    const sorted = stcSort(rows, S0.key, S0.dir);
    sorted.forEach(x => {
      const tr = make("tr"), th = make("th"), go = make("button", null, "go"); th.scope = "row"; go.type = "button"; go.dataset.stco = x.sym;
      const dot = make("i"); dot.style.background = cmpColor(x.sym); go.appendChild(dot); go.appendChild(document.createTextNode(x.sym)); th.appendChild(go); tr.appendChild(th); tb.appendChild(tr);
      if (!x.S) { const td = make("td", "표본 부족: 센 거래일 " + x.days + "일(" + STK_MIN + "일 이상이어야 셈)", "soft"); td.colSpan = 4; tr.appendChild(td); return; }
      const N = x.S.now, cell = (text, small, cls) => { const td = make("td", text, "num " + (cls || "")); [].concat(small || []).forEach(m => td.appendChild(make("small", m))); tr.appendChild(td); };
      cell(N.dir ? N.n + "일 " + (N.dir > 0 ? "오름" : "내림") : "보합", N.dir ? cmpDdPct(N.cum) : ymd(N.to), "stcb " + tone(N.dir));
      if (!N.dir) cell("–", "보합은 세지 않음");
      else cell(x.S.ge + "/" + x.S.total + "번", x.S.ge ? ["최근", ymd(x.S.lastGe.to)] : "이 기간 가장 긺", x.S.ge ? "" : "stcrec");
      const lg = L => (L ? [L.n + "일", [L === N ? "진행 중" : ymd(L.to), cmpDdPct(L.cum)]] : ["–", "없음"]);
      const u = lg(x.S.longUp), d = lg(x.S.longDown); cell(u[0], u[1], "up"); cell(d[0], d[1], "down");
    });
    const C = stcCount(rows), last = rows.filter(x => x.S).map(x => x.S.now.to).sort().pop();
    if (!C.n) sum.textContent = "이 기간으로 셀 수 있는 종목이 없습니다(" + STK_MIN + "거래일 미만).";
    else sum.textContent = (last ? ymd(last) + " 종가 기준 " : "") + [C.up.length ? "연속으로 오르는 중 " + C.up.length + "개" : "", C.down.length ? "연속으로 내리는 중 " + C.down.length + "개" : "", C.flat.length ? "보합 " + C.flat.length + "개" : ""].filter(Boolean).join(", ") + ". "
      + (C.record.length ? "지금 연속이 센 기간 안에서 가장 긴 종목: " + C.record.join(", ") + "." : "지금 연속이 센 기간 안에서 가장 긴 종목은 없습니다.");
    const odd = rows.filter(x => x.S && last && x.S.now.to !== last), cut = rows.filter(x => x.S && S0.n && x.days < S0.n);
    foot.textContent = (odd.length ? "마지막 거래일이 다른 종목: " + odd.map(x => x.sym + " " + ymd(x.S.now.to)).join(", ") + ". " : "")
      + (cut.length ? "시세가 짧아 " + cut.map(x => x.sym + " " + x.days + "일").join(", ") + "만 셌습니다. " : "")
      + "하루 = 전일 종가 대비 그날 종가(정규장 종가끼리), 같은 방향이 이어진 날 수를 한 묶음으로 세고 보합(0.00%)인 날은 연속을 끊습니다. 지금 = 마지막 거래일까지 이어지는 연속(작은 글씨는 그동안 누적 등락률), "
      + "그 이상 = 이 기간에 끝난 같은 방향 연속 중 지금 길이 이상 이어진 횟수/전체 횟수(지금 것은 아직 끝나지 않아 빼고 셈), 가장 긴 = 끝난 날(지금 이어지는 연속이면 진행 중)과 그동안 누적 등락률. 센 기간의 첫 묶음은 그 앞에서 이어졌을 수 있습니다. "
      + "가격: 저장된 확정 일봉 종가(분할 조정, 배당 미반영)라 받아 둔 지금 가격은 넣지 않았습니다. 머리글을 누르면 그 값 순으로 줄을 세웁니다(지금 = 오름은 +, 내림은 −로 셈. 좋고 나쁨의 순위가 아님). 지난 기록을 센 것일 뿐 다음 날의 방향·확률이 아니며 매수·매도 추천이 아닙니다.";
    const sp = (STK_SPANS.find(x => x[1] === S0.n) || [String(S0.n)])[0];
    give({ scope: cmpScopeName(), sort: stcSortName(), rows: sorted.map(x => stcPack(x, last)),
      stc: { n: S0.n, spanName: sp, min: STK_MIN, last: last || null, sum: sum.textContent } });
  }
  const later = () => { if (currentTab === "compare") { try { paint(); } catch (e) { /* 이 표가 실패해도 다른 표는 그대로 둔다 */ } } };
  const prev = onShow.compare; onShow.compare = function () { if (prev) prev(); later(); };
  document.addEventListener("click", e => { if (!e.target.closest) return; const go = e.target.closest("#chartStkGo");
    if (e.target.closest("[data-cscope],#cmpPick")) setTimeout(later, 0); else if (go) { setSpan(+go.dataset.n); showTab("compare"); cddGoTo("cmpStkBox"); } }, true);   // 누른 버튼이 다시 그려지며 사라지므로 먼저(capture) 듣는다
  document.addEventListener("books-ready", () => setTimeout(later, 0));
  // 2026-12-28 09:11: 종목 이름을 눌러 차트 칸으로 갈 때(cmpgo.js CGO_PRE) 표의 기간을 차트 칸(streak.js)에도 맞춤
  window.stcGoPre = () => { if (typeof window.stkSetSpan === "function") window.stkSetSpan(S0.n); };
})();
