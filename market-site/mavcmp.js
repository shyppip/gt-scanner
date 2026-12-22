// mavcmp.js — 비교 탭 "이동평균선과의 거리" 표 (2026-12-22 개발 작업).
// 관심종목마다 마지막 종가가 20·50·200일선보다 몇 % 위·아래인지, 같은 쪽에 며칠째인지, 50일선이 200일선보다 몇 % 위·아래이고 마지막으로 엇갈린 날을 한 표로 견준다.
// 계산은 차트 탭 "이동평균선과의 거리" 칸과 같은 mavLine·mavCross(mav.js) — 두 화면 값이 늘 같다. 가격은 저장된 확정 일봉. 커넥터는 부르지 않는다.
// 지난 기록을 잰 것일 뿐 — 선 넘기(골든·데드크로스)를 신호로 쓰지 않고, 방향·확률·예측·점수·매수·매도 판단을 만들지 않는다. 글자는 textContent 로만 넣는다.
// mav.js·compare.js(cmpScope*·cddGoTo)·gapcmp.js 다음에 불러온다. mvcRow·mvcSort·mvcCount 는 node 로 테스트할 수 있다.
const MVC_KEYS = ["order", "d20", "d50", "d200", "x"];
// lines = MAV_LINES 순서의 mavLine 결과, X = mavCross(rows, 50, 200) 결과
function mvcRow(sym, lines, X) {
  const r = { sym, lines, X, have: lines.length ? lines[0].have : 0, x: X && X.ready ? X.gap : null };
  lines.forEach(L => { r["d" + L.n] = L.ready ? L.dist : null; });
  r.date = (lines.filter(L => L.ready).pop() || {}).date || null;
  return r;
}
// 값으로 줄을 세운다. 값이 없는 줄은 늘 맨 아래, 입력은 바꾸지 않는다. 같은 값이면 내 순서
function mvcSort(rows, key, dir) {
  if (key === "order") return rows.slice();
  return rows.map((x, i) => ({ x, i, v: x[key] })).sort((a, b) => (a.v == null) - (b.v == null) || (a.v == null ? 0 : (a.v - b.v) * dir) || a.i - b.i).map(o => o.x);
}
// 선마다 센 종목 수·선 위·선 아래 종목, 50일선이 200일선 위·아래인 종목
function mvcCount(rows, ns) {
  const out = {};
  (ns || [20, 50, 200]).forEach(n => { const L = rows.map(r => ({ sym: r.sym, l: r.lines.find(q => q.n === n) })).filter(o => o.l && o.l.ready);
    out[n] = { n: L.length, up: L.filter(o => o.l.side > 0).map(o => o.sym), down: L.filter(o => o.l.side < 0).map(o => o.sym) }; });
  const X = rows.filter(r => r.X && r.X.ready);
  out.x = { n: X.length, up: X.filter(r => r.X.side > 0).map(r => r.sym), down: X.filter(r => r.X.side < 0).map(r => r.sym) };
  return out;
}
if (typeof module !== "undefined") module.exports = { MVC_KEYS, mvcRow, mvcSort, mvcCount };

if (typeof document !== "undefined" && typeof onShow !== "undefined") (function () {
  const S0 = { key: "order", dir: -1 };
  const make = (tag, text, cls) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; return x; };
  const $id = id => document.getElementById(id), ymd = d => d.slice(2).replace(/-/g, "/");
  const pct = v => (Math.abs(v) < 0.05 ? "" : v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(1) + "%", tone = v => (Math.abs(v) < 0.05 ? "" : v < 0 ? "down" : "up");
  function box() {
    let b = $id("cmpMavBox");
    if (!b) {
      if (!$id("cmpFoot")) return null;
      b = make("section"); b.id = "cmpMavBox"; b.setAttribute("aria-label", "이동평균선과의 거리 견주기");
      const st = make("style"), T = "#cmpMavTable";
      st.textContent = "#cmpMavBox{display:flex;flex-direction:column;gap:10px}#cmpMavBox .dsh{margin:8px 0 -2px;font-size:15px}"
        + T + " th," + T + " td{white-space:nowrap}" + T + " thead th{padding:0;vertical-align:bottom}" + T + " thead th:first-child{width:19%}"
        + T + " thead th button{width:100%;min-height:44px;padding:9px 6px 9px 0;font-size:11.5px;line-height:1.3;text-align:right;color:var(--soft);white-space:normal;word-break:keep-all}" + T + " thead th:first-child button{text-align:left;padding-left:12px}"
        + T + " thead th button span," + T + " thead th button small{display:block}" + T + " thead th button small{font-size:10.5px;font-weight:400;color:var(--muted)}" + T + " thead th[aria-sort] button span{color:var(--ink);font-weight:600}"
        + T + " tbody th{vertical-align:top}" + T + " tbody th .go{padding:9px 2px 9px 12px}" + T + " td{padding:9px 6px 9px 0;font-size:12.5px;vertical-align:top}" + T + " td.mvcx{border-left:1px solid var(--line)}"
        + T + " td small{display:block;font-family:var(--body);font-size:10px;font-weight:400;color:var(--muted);line-height:1.35;white-space:normal;word-break:keep-all}" + T + " td.mvcno{color:var(--muted);font-family:var(--body);font-size:11px;white-space:normal}" + T + " td.soft{color:var(--muted);font-family:var(--body);font-size:12px;white-space:normal}"
        + "@media (max-width:379px){" + T + " tbody th .go{padding-left:8px;gap:4px;font-size:12px}" + T + " thead th:first-child button{padding-left:8px}" + T + " td{padding-right:4px;font-size:11.5px}" + T + " td small{font-size:9.5px}" + T + " thead th button{padding-right:4px}}";
      b.appendChild(st);
      b.appendChild(make("h2", "이동평균선과의 거리 (마지막 종가)", "dsh"));
      b.appendChild(cmpScopeSeg("cmpMavScope", "이동평균선과의 거리"));
      const put = (tag, id, cls) => { const x = make(tag, null, cls); x.id = id; b.appendChild(x); return x; };
      put("p", "cmpMavSum", "foot").setAttribute("role", "status");
      const t = make("table"); t.id = "cmpMavTable"; t.setAttribute("aria-label", "종목별 20·50·200일선과의 거리와 50일선 대 200일선"); put("div", "cmpMavWrap", "tbl").appendChild(t);
      put("p", "cmpMavFoot", "foot");
      b.addEventListener("click", e => {
        const s = e.target.closest("button[data-mvcs]"), o = e.target.closest("button[data-mvco]");
        if (s) { const k = s.dataset.mvcs; if (k !== "order" && S0.key === k) S0.dir *= -1; else { S0.key = k; S0.dir = -1; } paint(); const f = b.querySelector('[data-mvcs="' + k + '"]'); if (f) f.focus({ preventScroll: true }); }
        else if (o) openChart(o.dataset.mvco);
      });
    }
    const a = ["cmpGapBox", "cmpWkdBox", "cmpStkBox", "cmpDcaBox", "cmpKrwBox", "cmpEmBox", "cmpUdBox", "cmpMonBox", "cmpDdBox", "cmpRelBox", "cmp24Box", "cmpFoot"].map($id).find(Boolean);   // 비교 탭 맨 아래
    if (a && b.previousElementSibling !== a) a.after(b);
    return b;
  }
  function paint() {
    if (typeof cmp === "undefined" || !cmp.ready || !box()) return;
    try { cmpScopePaint(); } catch (e) { /* 범위 버튼 글자만 못 맞춤 */ }
    const t = $id("cmpMavTable"), sum = $id("cmpMavSum"), wrap = $id("cmpMavWrap"), foot = $id("cmpMavFoot"); t.textContent = ""; foot.textContent = ""; wrap.hidden = true;
    const syms = cmpScopeNow(); if (!syms.length) { sum.textContent = cmpScope === "picked" ? CMP_SCOPE_EMPTY : "계산할 수 있는 종목이 없습니다."; return; }
    const rows = syms.map(s => mvcRow(s, MAV_LINES.map(n => mavLine(books[s].rows, n, 0)), mavCross(books[s].rows, 50, 200)));
    wrap.hidden = false;
    const hr = make("tr");
    [["order", "종목", ""], ["d20", "20일선", "거리"], ["d50", "50일선", "거리"], ["d200", "200일선", "거리"], ["x", "50일선", "대 200일선"]].forEach(h => {
      const th = make("th"), bt = make("button"), on = S0.key === h[0] && h[0] !== "order"; th.scope = "col"; bt.type = "button"; bt.dataset.mvcs = h[0];
      bt.appendChild(make("span", h[1] + (on ? (S0.dir > 0 ? " ▲" : " ▼") : ""))); if (h[2]) bt.appendChild(make("small", h[2]));
      bt.setAttribute("aria-label", h[0] === "order" ? "내 순서로 되돌리기" : h[1] + " " + h[2] + " 순으로 정렬"); if (on) th.setAttribute("aria-sort", S0.dir > 0 ? "ascending" : "descending");
      th.appendChild(bt); hr.appendChild(th); });
    t.appendChild(make("thead")).appendChild(hr); const tb = t.appendChild(make("tbody"));
    mvcSort(rows, S0.key, S0.dir).forEach(x => {
      const tr = make("tr"), th = make("th"), go = make("button", null, "go"); th.scope = "row"; go.type = "button"; go.dataset.mvco = x.sym;
      const dot = make("i"); dot.style.background = cmpColor(x.sym); go.appendChild(dot); go.appendChild(document.createTextNode(x.sym)); th.appendChild(go); tr.appendChild(th); tb.appendChild(tr);
      if (!x.lines.some(L => L.ready)) { const td = make("td", "저장 일봉이 " + x.have + "일뿐이라 " + MAV_LINES[0] + "일선도 아직 없음", "soft"); td.colSpan = 4; tr.appendChild(td); return; }
      x.lines.forEach(L => {
        if (!L.ready) { const td = make("td", L.n + "일 이상 쌓이면 표시", "num mvcno"); tr.appendChild(td); return; }
        const td = make("td", pct(L.dist), "num " + tone(L.dist));
        td.appendChild(make("small", L.side ? (L.side > 0 ? "위 " : "아래 ") + L.run + (L.runCut ? "일+" : "일째") : "선과 같음"));
        td.title = L.n + "일선 $" + L.ma.toFixed(2) + ", " + (L.side ? (L.side > 0 ? "위로 " : "아래로 ") + L.run + "일" + (L.runCut ? " 이상" : "째") + "(" + ymd(L.runFrom) + "부터)" : "선과 같은 값")
          + (L.slope != null ? ", 선 20일 변화 " + pct(L.slope) : "");
        tr.appendChild(td);
      });
      const X = x.X;
      if (!X.ready) { tr.appendChild(make("td", "200일선 없음", "num mvcx mvcno")); return; }
      const td = make("td", pct(X.gap), "num mvcx " + tone(X.gap));
      td.appendChild(make("small", X.last ? ymd(X.last.d) + (X.last.dir > 0 ? " 위로" : " 아래로") : "엇갈림 없음"));
      td.title = X.last ? "마지막으로 엇갈린 날 " + ymd(X.last.d) + "(50일선이 " + (X.last.dir > 0 ? "위로" : "아래로") + " 넘음, 그 뒤 " + X.since + "거래일), " + ymd(X.first) + " 이후 " + X.crosses.length + "번" : ymd(X.first) + " 이후 엇갈린 적 없음";
      tr.appendChild(td);
    });
    const C = mvcCount(rows, MAV_LINES), last = rows.map(x => x.date).filter(Boolean).sort().pop();
    if (!C[MAV_LINES[0]].n) sum.textContent = "선을 계산할 수 있는 종목이 없습니다(" + MAV_LINES[0] + "거래일 미만).";
    else {
      sum.textContent = (last ? ymd(last) + " 종가 기준 " : "") + MAV_LINES.filter(n => C[n].n).map(n => n + "일선 위 " + C[n].up.length + "개 / " + C[n].n + "개").join(" · ") + ". "
        + (C.x.n ? "50일선이 200일선보다 위인 종목 " + C.x.up.length + "개, 아래인 종목 " + C.x.down.length + "개" + (C.x.down.length && C.x.down.length <= 4 ? "(" + C.x.down.join(", ") + ")" : "") + "." : "");
    }
    const odd = rows.filter(x => x.date && last && x.date !== last), short = rows.filter(x => x.lines.some(L => !L.ready) && x.lines.some(L => L.ready));
    foot.textContent = (odd.length ? "마지막 거래일이 다른 종목: " + odd.map(x => x.sym + " " + ymd(x.date)).join(", ") + ". " : "")
      + (short.length ? "시세가 짧아 일부 선이 없는 종목: " + short.map(x => x.sym + " " + x.have + "일").join(", ") + ". " : "")
      + "N일선 = 그날까지 N거래일 종가의 단순 평균, 거리 = 마지막 종가 ÷ 선 − 1(차트 탭 \"이동평균선과의 거리\" 칸과 같은 계산). 작은 글씨 = 종가가 선의 같은 쪽에 이어서 있었던 거래일 수(\"일+\"는 선이 처음 생긴 날까지 이어짐). "
      + "마지막 칸 = 50일선이 200일선보다 몇 % 위·아래인지와 두 선이 마지막으로 엇갈린 날(흔히 골든·데드크로스라 부르지만 여기서는 날짜만 적고 신호로 쓰지 않음). 칸을 길게 누르거나 마우스를 올리면 선 값·시작한 날·선 20일 변화. "
      + "가격: 저장된 확정 일봉 종가(분할 조정, 배당 미반영)라 받아 둔 지금 가격은 넣지 않았습니다. 종목끼리 같이 움직여 \"선 위 N개\"는 서로 독립인 셈이 아닙니다. "
      + "머리글을 누르면 그 값 순으로 줄을 세웁니다(좋고 나쁨의 순위가 아님). 지난 기록을 잰 것일 뿐 앞으로의 방향이나 확률이 아니며 매수·매도 추천이 아닙니다.";
  }
  const later = () => { if (currentTab === "compare") { try { paint(); } catch (e) { /* 이 표가 실패해도 다른 표는 그대로 둔다 */ } } };
  const prev = onShow.compare; onShow.compare = function () { if (prev) prev(); later(); };
  document.addEventListener("click", e => { if (!e.target.closest) return;
    if (e.target.closest("[data-cscope],#cmpPick")) setTimeout(later, 0); else if (e.target.closest("#chartMavGo")) { showTab("compare"); cddGoTo("cmpMavBox"); } }, true);   // 누른 버튼이 다시 그려지며 사라지므로 먼저(capture) 듣는다
  document.addEventListener("books-ready", () => setTimeout(later, 0));
})();
