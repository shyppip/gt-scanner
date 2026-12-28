// mavcmp.js — 비교 탭 "이동평균선과의 거리" 표 (2026-12-22 개발 작업).
// 관심종목마다 마지막 종가가 20·50·200일선보다 몇 % 위·아래인지, 같은 쪽에 며칠째인지, 50일선이 200일선보다 몇 % 위·아래이고 마지막으로 엇갈린 날을 한 표로 견준다.
// 계산은 차트 탭 "이동평균선과의 거리" 칸과 같은 mavLine·mavCross(mav.js) — 두 화면 값이 늘 같다. 가격은 저장된 확정 일봉. 커넥터는 부르지 않는다.
// 지난 기록을 잰 것일 뿐 — 선 넘기(골든·데드크로스)를 신호로 쓰지 않고, 방향·확률·예측·점수·매수·매도 판단을 만들지 않는다. 글자는 textContent 로만 넣는다.
// 2026-12-25: 보기 고르기 "지금 거리 | 선을 넘은 횟수". 넘은 횟수 보기는 차트 탭 "종가가 선을 넘은 날 뒤"와 같은 mavAfter(mav.js, 셈은 macdx.js 의 mcx… 함수)로
//   종목마다 고른 선을 고른 쪽으로 넘은 횟수, 3거래일 안에 되돌아간 횟수, 이어진 날과 그 사이 등락의 가운데 값을 견준다. 끝나지 않은 것은 되돌아간 셈에서 뺀다.
// 2026-12-25: 그린 줄을 고른 보기 그대로 cmpexport.js 의 "평균선 표 내보내기"(kind "mav")로 넘긴다(give). 표를 못 그리면 빈 줄을 넘겨 단추를 숨긴다.
// mav.js·compare.js(cmpScope*·cddGoTo)·gapcmp.js 다음에 불러온다. mvcRow·mvcSort·mvcCount·mvcView·mvcXRow·mvcXSum 은 node 로 테스트할 수 있다.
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
const MVC_VKEY = "cmp-mav-view", MVC_XMIN = 10;   // 끝난 것이 10번 미만이면 비율 대신 "표본 부족"(고정 규칙 7-5 와 같은 수)
// 기억한 글자("now|20|up|252" · "x|50|dn|0") → {view, n, side, span}. 모르는 글자는 지금 거리 · 20일선 · 위로 · 1년
function mvcView(t) {
  const a = typeof t === "string" ? t.split("|") : [], ok = a.length === 4 && (a[0] === "now" || a[0] === "x") && ["20", "50", "200"].indexOf(a[1]) >= 0 && (a[2] === "up" || a[2] === "dn") && (a[3] === "252" || a[3] === "0");
  return ok ? { view: a[0], n: +a[1], side: a[2], span: +a[3] } : { view: "now", n: 20, side: "up", span: 252 };
}
// T = mavAfter(rows, n, span, F) 결과 → 넘은 횟수 표 한 줄. 선이 없으면 값은 모두 null
//   run = 마지막으로 넘은 날을 1일째로 센 거래일 수, runS = 줄 세우기용(위 = +, 아래 = −) · cnt = 고른 쪽으로 넘은 횟수, other = 반대쪽 · done = 끝난 횟수, back = 그 가운데 3거래일 안에 되돌아간 횟수, rate = back ÷ done
//   days · ret = 끝난 것의 이어진 거래일 · 종가 등락(%) 가운데 값 · open = 아직 이어지는 것이 있는지
function mvcXRow(sym, T, side) {
  if (!T || !T.ok) return { sym, ok: false, have: T ? T.have : 0, need: T ? T.need : null, runS: null, cnt: null, rate: null, days: null, ret: null };
  const Z = T[side], O = T[side === "up" ? "dn" : "up"], G = Z.seg, L = T.R.length - 1;
  return { sym, ok: true, total: T.total, from: T.R[T.from].d, date: T.R[L].d, state: T.state, run: T.run, runS: T.run == null || T.state === "flat" ? null : T.state === "up" ? T.run : -T.run, lastD: T.lastX ? T.R[T.lastX.i].d : null, lastK: T.lastX ? T.lastX.k : null,
    cnt: Z.idx.length, other: O.idx.length, done: G.n, back: G.short, rate: G.n ? G.short / G.n : null, days: G.n ? G.days : null, ret: G.n ? G.ret.med : null, open: Z.segs.some(s => s.open) };
}
// 종목을 합친 끝난 횟수와 되돌아간 횟수
function mvcXSum(rows) { const R = rows.filter(r => r.ok); return { n: R.length, cnt: R.reduce((a, r) => a + r.cnt, 0), done: R.reduce((a, r) => a + r.done, 0), back: R.reduce((a, r) => a + r.back, 0) }; }
if (typeof module !== "undefined") module.exports = { MVC_KEYS, mvcRow, mvcSort, mvcCount, MVC_VKEY, MVC_XMIN, mvcView, mvcXRow, mvcXSum };

if (typeof document !== "undefined" && typeof onShow !== "undefined") (function () {
  const S0 = { key: "order", dir: -1 }, S1 = { key: "order", dir: -1 };   // 보기마다 줄 세운 값
  let V = mvcView(null); try { V = mvcView(localStorage.getItem(MVC_VKEY)); } catch (e) { /* 기본값 */ }
  const keep = () => { try { localStorage.setItem(MVC_VKEY, [V.view, V.n, V.side, V.span].join("|")); } catch (e) { /* 이번에만 */ } };
  const crossOk = () => typeof mavAfter === "function" && typeof mcxCross === "function" && typeof mcxSegs === "function" && typeof mcxSum === "function" && typeof mcxFwd === "function" && typeof mcxApart === "function" && typeof mcxWilson === "function" && typeof mcxMed === "function";
  const make = (tag, text, cls) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; return x; };
  const $id = id => document.getElementById(id), ymd = d => d.slice(2).replace(/-/g, "/");
  const pct = v => (Math.abs(v) < 0.05 ? "" : v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(1) + "%", tone = v => (Math.abs(v) < 0.05 ? "" : v < 0 ? "down" : "up");
  function box() {
    let b = $id("cmpMavBox");
    if (!b) {
      if (!$id("cmpFoot")) return null;
      b = make("section"); b.id = "cmpMavBox"; b.setAttribute("aria-label", "이동평균선과의 거리 견주기");
      const st = make("style"), T = "#cmpMavTable", seg = (id, label, list, key) => { const g = make("div", null, "seg"); g.id = id; g.setAttribute("role", "group"); g.setAttribute("aria-label", label);
        list.forEach(([t, v]) => { const x = make("button", t); x.type = "button"; x.dataset[key] = String(v); g.appendChild(x); }); return g; };
      st.textContent = "#cmpMavBox{display:flex;flex-direction:column;gap:10px}#cmpMavBox .dsh{margin:8px 0 -2px;font-size:15px}#cmpMavView{align-self:flex-start}#cmpMavPick{display:flex;flex-wrap:wrap;gap:8px}#cmpMavPick[hidden],#cmpMavView[hidden]{display:none}#cmpMavView button,#cmpMavPick button{min-height:40px}"
        + T + " th," + T + " td{white-space:nowrap}" + T + " thead th{padding:0;vertical-align:bottom}" + T + " thead th:first-child{width:19%}"
        + T + " thead th button{width:100%;min-height:44px;padding:9px 6px 9px 0;font-size:11.5px;line-height:1.3;text-align:right;color:var(--soft);white-space:normal;word-break:keep-all}" + T + " thead th:first-child button{text-align:left;padding-left:12px}"
        + T + " thead th button span," + T + " thead th button small{display:block}" + T + " thead th button small{font-size:10.5px;font-weight:400;color:var(--muted)}" + T + " thead th[aria-sort] button span{color:var(--ink);font-weight:600}"
        + T + " tbody th{vertical-align:top}" + T + " tbody th .go{padding:9px 2px 9px 12px}" + T + " td{padding:9px 6px 9px 0;font-size:12.5px;vertical-align:top}" + T + " td.mvcx{border-left:1px solid var(--line)}"
        + T + " td small{display:block;font-family:var(--body);font-size:10px;font-weight:400;color:var(--muted);line-height:1.35;white-space:normal;word-break:keep-all}" + T + " td.mvcno{color:var(--muted);font-family:var(--body);font-size:11px;white-space:normal}" + T + " td.soft{color:var(--muted);font-family:var(--body);font-size:12px;white-space:normal}"
        + "@media (max-width:379px){" + T + " tbody th .go{padding-left:8px;gap:4px;font-size:12px}" + T + " thead th:first-child button{padding-left:8px}" + T + " td{padding-right:4px;font-size:11.5px}" + T + " td small{font-size:9.5px}" + T + " thead th button{padding-right:4px}}"
        + "@media (min-width:380px) and (max-width:389.98px){" + T + " tbody th .go{padding-left:10px}" + T + " thead th:first-child button{padding-left:10px}" + "}";   // 2026-12-29 03:50: 380~389px 에서 CRWD 단추 글이 첫 칸(19%)보다 1px 넓던 것 — 그 폭에서만 왼쪽 여백 12 → 10px
      b.appendChild(st);
      b.appendChild(make("h2", "이동평균선과의 거리 (마지막 종가)", "dsh"));
      b.appendChild(cmpScopeSeg("cmpMavScope", "이동평균선과의 거리"));
      const put = (tag, id, cls) => { const x = make(tag, null, cls); x.id = id; b.appendChild(x); return x; };
      b.appendChild(seg("cmpMavView", "이 표에서 볼 것", [["지금 거리", "now"], ["선을 넘은 횟수", "x"]], "mvcv"));
      const pk = put("div", "cmpMavPick"); pk.appendChild(seg("cmpMavN", "넘은 선", MAV_LINES.map(n => [n + "일선", n]), "mvcn")); pk.appendChild(seg("cmpMavSide", "어느 쪽으로 넘은 날", [["위로", "up"], ["아래로", "dn"]], "mvck")); pk.appendChild(seg("cmpMavSpan", "넘은 횟수를 셀 기간", [["1년", 252], ["전체", 0]], "mvcp"));
      put("p", "cmpMavSum", "foot").setAttribute("role", "status");
      const t = make("table"); t.id = "cmpMavTable"; t.setAttribute("aria-label", "종목별 20·50·200일선과의 거리와 50일선 대 200일선"); put("div", "cmpMavWrap", "tbl").appendChild(t);
      put("p", "cmpMavFoot", "foot");
      b.addEventListener("click", e => {
        const s = e.target.closest("button[data-mvcs]"), o = e.target.closest("button[data-mvco]"), v = e.target.closest("button[data-mvcv],button[data-mvcn],button[data-mvck],button[data-mvcp]");
        if (v) { const D = v.dataset; if (D.mvcv) V.view = D.mvcv; else if (D.mvcn) V.n = +D.mvcn; else if (D.mvck) V.side = D.mvck; else V.span = +D.mvcp; keep(); paint(); }
        else if (s) { const k = s.dataset.mvcs, S = V.view === "x" && crossOk() ? S1 : S0; if (k !== "order" && S.key === k) S.dir *= -1; else { S.key = k; S.dir = -1; } paint(); const f = b.querySelector('[data-mvcs="' + k + '"]'); if (f) f.focus({ preventScroll: true }); }
        else if (o) openChart(o.dataset.mvco);
      });
    }
    const a = ["cmpGapBox", "cmpWkdBox", "cmpStkBox", "cmpDcaBox", "cmpKrwBox", "cmpEmBox", "cmpUdBox", "cmpMonBox", "cmpDdBox", "cmpRelBox", "cmp24Box", "cmpFoot"].map($id).find(Boolean);   // 비교 탭 맨 아래
    if (a && b.previousElementSibling !== a) a.after(b);
    return b;
  }
  const head = (t, S, list) => { const hr = make("tr"); list.forEach(h => {
    const th = make("th"), bt = make("button"), on = S.key === h[0] && h[0] !== "order"; th.scope = "col"; bt.type = "button"; bt.dataset.mvcs = h[0];
    bt.appendChild(make("span", h[1] + (on ? (S.dir > 0 ? " ▲" : " ▼") : ""))); if (h[2]) bt.appendChild(make("small", h[2]));
    bt.setAttribute("aria-label", h[0] === "order" ? "내 순서로 되돌리기" : h[1] + " " + h[2] + " 순으로 정렬"); if (on) th.setAttribute("aria-sort", S.dir > 0 ? "ascending" : "descending");
    th.appendChild(bt); hr.appendChild(th); }); t.appendChild(make("thead")).appendChild(hr); };
  const give = (rows, S, names) => { try { if (typeof cmpExpGive === "function") cmpExpGive("mav", !rows ? { rows: [] } : { scope: cmpScopeName(), sort: S.key === "order" ? "내 순서" : (Array.isArray(names[S.key]) ? names[S.key][S.dir < 0 ? 0 : 1] : names[S.key] + (S.dir < 0 ? " 높은" : " 낮은")) + " 순", rows: mvcSort(rows, S.key, S.dir), mav: { view: S === S1 ? "x" : "now", n: V.n, side: V.side, span: V.span, short: MAV_SHORT, min: MVC_XMIN } }); } catch (e) { /* 내보내기 칸이 실패해도 표는 그대로 */ } };
  // "선을 넘은 횟수" 보기
  function paintX(syms, t, sum, foot) {
    const F = { mcxCross, mcxSegs, mcxSum, mcxFwd, mcxApart, mcxWilson, mcxMed }, LN = V.n + "일선", up = V.side === "up", to = up ? "위로" : "아래로", opp = up ? "아래로" : "위로";
    const rows = syms.map(s => mvcXRow(s, mavAfter(books[s].rows, V.n, V.span, F), V.side)), one = v => (Math.round(v * 10) / 10).toString();
    head(t, S1, [["order", "종목", ""], ["runS", "지금", LN], ["cnt", "넘은 횟수", to], ["rate", "되돌아감", MAV_SHORT + "일 안"], ["days", "이어진 날", "가운데 값"]]);
    const tb = t.appendChild(make("tbody"));
    mvcSort(rows, S1.key, S1.dir).forEach(x => {
      const tr = make("tr"), th = make("th"), go = make("button", null, "go"); th.scope = "row"; go.type = "button"; go.dataset.mvco = x.sym;
      const dot = make("i"); dot.style.background = cmpColor(x.sym); go.appendChild(dot); go.appendChild(document.createTextNode(x.sym)); th.appendChild(go); tr.appendChild(th); tb.appendChild(tr);
      if (!x.ok) { const td = make("td", "저장 일봉이 " + x.have + "일뿐이라 " + LN + "을 넘은 날을 아직 셀 수 없음(" + x.need + "일 이상)", "soft"); td.colSpan = 4; tr.appendChild(td); return; }
      const cell = (text, small, cls) => { const td = make("td", text, "num" + (cls ? " " + cls : "")); if (small) td.appendChild(make("small", small)); tr.appendChild(td); return td; };
      cell(x.state === "flat" ? "같음" : x.state === "up" ? "위" : "아래", x.run == null ? "넘은 적 없음" : x.run + "일째", x.state === "up" ? "up" : x.state === "dn" ? "down" : "").title = x.lastD ? ymd(x.lastD) + "에 " + (x.lastK === "up" ? "위로" : "아래로") + " 넘음(그날이 1일째)" : "저장된 기록에서 넘은 적 없음";
      cell(x.cnt + "번", opp + " " + x.other + "번").title = ymd(x.from) + " ~ " + ymd(x.date) + " " + x.total + "거래일";
      if (x.done) cell(x.back + " / " + x.done, x.done >= MVC_XMIN ? Math.round(x.rate * 100) + "%" : "표본 부족").title = "끝난 " + x.done + "번 가운데 " + x.back + "번이 " + MAV_SHORT + "거래일 안에 " + opp + " 다시 넘음" + (x.open ? ". 지금 이어지는 1번은 뺌" : "");
      else cell("–", x.open ? "진행 중" : "없음", "mvcno");
      if (x.done) { const td = cell(one(x.days) + "일", null), sm = make("small", "등락 "); sm.appendChild(make("span", pct(x.ret), tone(x.ret))); td.appendChild(sm); }
      else cell("–", null, "mvcno");
    });
    const A = mvcXSum(rows), last = rows.filter(x => x.ok).map(x => x.date).sort().pop(), odd = rows.filter(x => x.ok && x.date !== last), most = Math.max(0, ...rows.filter(x => x.ok).map(x => x.total)), short = rows.filter(x => x.ok && x.total < most);
    sum.textContent = !A.n ? LN + "을 넘은 날을 셀 수 있는 종목이 없습니다(" + (V.n + 1) + "거래일 미만)."
      : ymd(last) + " 종가까지 " + (V.span ? "최근 1년" : "저장된 전체 기간") + ", " + LN + "을 " + to + " 넘은 날은 " + A.n + "종목 합쳐 " + A.cnt + "번. "
        + (A.done ? "그 가운데 끝난 " + A.done + "번 중 " + A.back + "번(" + Math.round(A.back / A.done * 100) + "%)은 " + MAV_SHORT + "거래일 안에 " + opp + " 되돌아갔습니다." : "아직 끝난 것이 없습니다.");
    foot.textContent = (odd.length ? "마지막 거래일이 다른 종목: " + odd.map(x => x.sym + " " + ymd(x.date)).join(", ") + ". " : "")
      + (short.length ? "센 날이 짧아 횟수를 그대로 견주기 어려운 종목: " + short.map(x => x.sym + " " + x.total + "일").join(", ") + "(긴 종목은 " + most + "일). " : "")
      + "넘은 날 = 종가가 그날의 " + LN + " 반대쪽으로 처음 간 날(그날까지의 종가만으로 셈, 차트 탭 \"종가가 선을 넘은 날 뒤\"와 같은 계산). 되돌아감 = " + MAV_SHORT + "거래일 안에 " + opp + " 다시 넘은 횟수 / 끝난 횟수. 이어진 날 = 다시 넘을 때까지 걸린 거래일, 등락 = 그 사이 종가 등락(둘 다 가운데 값). 아직 이어지는 것은 두 칸에서 뺐습니다. 끝을 \"다시 넘은 날\"로 정했으므로 등락은 " + (up ? "낮게" : "높게") + " 나오기 쉽습니다(이 선을 따라 사고팔았을 때의 성적이 아님). "
      + "\"표본 부족\"은 끝난 것이 " + MVC_XMIN + "번이 안 된다는 뜻입니다. 종목끼리 같은 날 함께 넘는 일이 많아 합친 횟수는 서로 독립이 아닙니다. "
      + "가격: 저장된 확정 일봉 종가(분할 조정, 배당 미반영), 수수료·세금은 넣지 않았습니다. 머리글을 누르면 그 값 순으로 줄을 세웁니다(좋고 나쁨의 순위가 아님). 지난 기록을 센 것일 뿐 신호나 앞으로의 확률이 아니며 매수·매도 추천이 아닙니다.";
    give(rows, S1, { runS: ["지금 " + LN + " 위에 오래 있은", "지금 " + LN + " 아래에 오래 있은"], cnt: ["넘은 횟수 많은", "넘은 횟수 적은"], rate: "되돌아간 비율", days: ["이어진 날 긴", "이어진 날 짧은"] });
  }
  function paint() {
    if (typeof cmp === "undefined" || !cmp.ready || !box()) return;
    try { cmpScopePaint(); } catch (e) { /* 범위 버튼 글자만 못 맞춤 */ }
    const t = $id("cmpMavTable"), sum = $id("cmpMavSum"), wrap = $id("cmpMavWrap"), foot = $id("cmpMavFoot"); t.textContent = ""; foot.textContent = ""; wrap.hidden = true;
    const can = crossOk(), cross = can && V.view === "x"; $id("cmpMavView").hidden = !can; $id("cmpMavPick").hidden = !cross;
    [["#cmpMavView", "mvcv", cross ? "x" : "now"], ["#cmpMavN", "mvcn", V.n], ["#cmpMavSide", "mvck", V.side], ["#cmpMavSpan", "mvcp", V.span]].forEach(q => document.querySelectorAll(q[0] + " button").forEach(x => x.setAttribute("aria-pressed", String(x.dataset[q[1]] === String(q[2])))));
    t.setAttribute("aria-label", cross ? "종목별 " + V.n + "일선을 넘은 횟수와 되돌아간 횟수" : "종목별 20·50·200일선과의 거리와 50일선 대 200일선");
    const syms = cmpScopeNow(); if (!syms.length) { give(null); sum.textContent = cmpScope === "picked" ? CMP_SCOPE_EMPTY : "계산할 수 있는 종목이 없습니다."; return; }
    if (cross) { wrap.hidden = false; paintX(syms, t, sum, foot); return; }
    const rows = syms.map(s => mvcRow(s, MAV_LINES.map(n => mavLine(books[s].rows, n, 0)), mavCross(books[s].rows, 50, 200)));
    wrap.hidden = false;
    head(t, S0, [["order", "종목", ""], ["d20", "20일선", "거리"], ["d50", "50일선", "거리"], ["d200", "200일선", "거리"], ["x", "50일선", "대 200일선"]]); const tb = t.appendChild(make("tbody"));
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
    give(rows, S0, { d20: "20일선 거리", d50: "50일선 거리", d200: "200일선 거리", x: "50일선 대 200일선" });
  }
  const later = () => { if (currentTab === "compare") { try { paint(); } catch (e) { /* 이 표가 실패해도 다른 표는 그대로 둔다 */ } } };
  const prev = onShow.compare; onShow.compare = function () { if (prev) prev(); later(); };
  document.addEventListener("click", e => { if (!e.target.closest) return;
    if (e.target.closest("[data-cscope],#cmpPick")) setTimeout(later, 0); else if (e.target.closest("#chartMavGo,#chartMavXGo")) { const g = e.target.closest("#chartMavXGo"); if (g) V = mvcView(g.dataset.v); else V.view = "now"; keep(); showTab("compare"); cddGoTo("cmpMavBox"); } }, true);   // 누른 버튼이 다시 그려지며 사라지므로 먼저(capture) 듣는다
  document.addEventListener("books-ready", () => setTimeout(later, 0));
  // 2026-12-28 09:51: cmpgo.js 가 종목 이름을 눌러 차트 칸으로 보내기 직전에 부름 — "선을 넘은 횟수" 보기면 센 기간 · 넘은 선 · 쪽을 짝 칸에도 맞춘다.
  //   "지금 거리" 보기는 표가 기간을 고르지 않으므로(거리는 기간과 상관없음) 칸을 그대로 둔다
  window.mvcGoPre = () => { if (V.view === "x" && crossOk() && typeof window.mavSetPick === "function") window.mavSetPick(V.span, V.n, V.side); };
})();
