// earncmp.js — 비교 탭 맨 아래 "실적 발표 때 움직임" 표 (2026-12-22 개발 작업).
// 관심종목 주식마다 지난 실적 발표 바로 다음 정규장에서 보통 몇 % 움직였는지(크기의 가운데 값), 평소 하루의 몇 배인지, 최근·가장 큰 움직임을 한 표로 견준다.
// 계산은 차트 탭 칸과 같은 emvMoves·emvSummary(earnmove.js), 발표일은 data/earn_days.json, 가격은 저장된 확정 일봉. 커넥터는 부르지 않는다.
// 지난 일을 적기만 한다 — 다음 발표의 방향·폭 예측, 점수, 매수·매도 판단을 만들지 않는다. 글자는 textContent 로만 넣는다.
// compare.js(cmpScope*·cmpDdPct·cddGoTo)·earnmove.js 다음에 불러온다. emcRow·emcSort·emcFlow·emcFlowSort 는 node 로 테스트할 수 있다.
// "앞뒤 흐름" 보기(2026-12-25): 발표 앞 N거래일 · 직후 하루 · 뒤 N거래일을 종목마다 한 줄로. 셈은 차트 탭 "발표 앞뒤 흐름"과 같은 epaEvents·epaMed(earnpath.js)를 그대로 부른다.
// 2026-12-28 10:50: 찾기(quickfind.js QF_AFTER)의 "실적 발표 앞뒤 흐름"도 같은 자리로 — window.emcLandFlow(sym). 새 계산 없음.
// 2026-12-28 10:31: "앞뒤 흐름" 보기에서 종목 이름을 누르면 차트 탭 칸 맨 위가 아니라 그 안 "발표 앞뒤 흐름"(#chartEpa)으로 내려가 2초 테두리(emcLandAt · emcLand). 새 계산 없음.
// moves = emvMoves 결과(최신이 앞), sum = emvSummary 결과
function emcRow(sym, moves, sum) {
  const done = moves.filter(x => !x.wait), wait = moves.filter(x => x.wait);
  return { sym, n: sum.n, up: sum.up, down: sum.down, med: sum.med, times: sum.times, usual: sum.usual, last: done[0] || null, top: sum.top, wait: wait.length ? wait[0].d : null };
}
// 크기(절댓값)로 줄을 세운다. 값이 없는 줄은 늘 맨 아래, 입력은 바꾸지 않는다
function emcSort(list, key, dir) {
  if (key === "order") return list.slice();
  const val = x => (key === "last" || key === "top" ? (x[key] ? Math.abs(x[key].move) : null) : x[key]);
  return list.map((x, i) => ({ x, i, v: val(x) })).sort((a, b) => (a.v == null) - (b.v == null) || (a.v == null ? 0 : (a.v - b.v) * dir) || a.i - b.i).map(o => o.x);
}
// ev = epaEvents 결과(최신이 앞), rows = 오래된 날이 앞인 일봉, mkt = 뺄 종목(QQQ)의 일봉 또는 null, mid = 가운데 값 함수(epaMed)
// → V: 칸마다 {v 가운데 값, up 오른 번수, m 번수}, last: 가장 최근 발표의 세 값. 뒤 N거래일이 아직 안 지났으면 so = 발표 뒤 첫 종가에서 마지막 저장 종가까지, days = 그 거래일 수
function emcFlow(sym, ev, rows, mkt, mid) {
  const V = {}; ["pre", "move", "post"].forEach(k => { const L = ev.map(e => e[k]).filter(v => v != null); V[k] = { v: mid(L), up: L.filter(v => v > 0).length, m: L.length }; });
  let last = null; const e = ev[0];
  if (e) {
    last = { d: e.d, pre: e.pre, move: e.move, post: e.post, so: null, days: 0 };
    if (e.post == null) {
      const A = rows.filter(x => x && !x.live && x.c > 0), i = A.findIndex(x => x.d === e.day), z = A.length - 1; last.days = i < 0 ? 0 : z - i;
      if (last.days > 0) { const r = A[z].c / A[i].c - 1, at = d => { const x = mkt && mkt.find(o => o.d === d && !o.live); return x ? x.c : null; }, a = at(A[i].d), b = at(A[z].d); last.so = !mkt ? r * 100 : a > 0 && b > 0 ? (r - (b / a - 1)) * 100 : null; }
    }
  }
  return { sym, n: ev.length, V, last };
}
// 부호가 있는 값 그대로 줄을 세운다(오른 쪽 → 내린 쪽). 뒤 N거래일을 못 채운 "지금까지" 값은 기간이 달라 견주지 않고 맨 아래로
function emcFlowSort(list, key, dir, recent) {
  if (key === "order") return list.slice();
  const val = x => (recent ? (x.last ? x.last[key] : null) : x.V[key].v);
  return list.map((x, i) => ({ x, i, v: val(x) })).sort((a, b) => (a.v == null) - (b.v == null) || (a.v == null ? 0 : (a.v - b.v) * dir) || a.i - b.i).map(o => o.x);
}
// 2026-12-28 10:31: "발표 앞뒤 흐름" 윗변(top, 화면 기준)을 따라오는 줄(bar 높이) 바로 아래 6px 에 놓을 스크롤 값 → 숫자 | null(이미 거기면 · 값이 이상하면)
function emcLandAt(top, bar, y, max) {
  if (![top, bar, y, max].every(v => typeof v === "number" && isFinite(v))) return null;
  const to = Math.max(0, Math.min(Math.max(0, max), Math.round(y + top - bar - 6)));
  return Math.abs(to - y) < 4 ? null : to;
}
if (typeof module !== "undefined") module.exports = { emcRow, emcSort, emcFlow, emcFlowSort, emcLandAt };

if (typeof document !== "undefined" && typeof onShow !== "undefined") (function () {
  const S = { state: "idle", data: null, key: "order", dir: -1, view: "day", n: 10, net: false, recent: false, fkey: "order", fdir: -1 };
  const make = (tag, text, cls) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; return x; };
  const $id = id => document.getElementById(id), ymd = d => d.slice(2).replace(/-/g, "/"), tone = v => (v < 0 ? "down" : v > 0 ? "up" : "");
  function box() {
    let b = $id("cmpEmBox");
    if (!b) {
      if (!$id("cmpFoot")) return null;
      b = make("section"); b.id = "cmpEmBox"; b.setAttribute("aria-label", "실적 발표 때 움직임 견주기");
      const st = make("style"), T = "#cmpEmTable";
      st.textContent = "#cmpEmBox{display:flex;flex-direction:column;gap:10px}#cmpEmBox .dsh{margin:8px 0 -2px;font-size:15px}"
        + T + " th," + T + " td{white-space:nowrap}" + T + " thead th{padding:0;vertical-align:bottom}" + T + " thead th:first-child{width:27%}"
        + T + " thead th button{width:100%;min-height:44px;padding:9px 8px 9px 2px;font-size:11.5px;line-height:1.3;text-align:right;color:var(--soft);white-space:normal}" + T + " thead th:first-child button{text-align:left;padding-left:12px}"
        + T + " thead th button span," + T + " thead th button small{display:block}" + T + " thead th button small{font-size:10.5px;font-weight:400;color:var(--muted)}" + T + " thead th[aria-sort] button span{color:var(--ink);font-weight:600}"
        + T + " tbody th .go{padding:9px 2px 9px 12px;flex-wrap:wrap;row-gap:0}" + T + " tbody th .go small{flex-basis:100%;padding-left:17px;text-align:left;font-size:10.5px;font-weight:400;color:var(--muted)}"
        + T + " td{padding:9px 8px 9px 2px;font-size:13px;vertical-align:top}" + T + " td small{display:block;font-family:var(--body);font-size:10.5px;font-weight:400;color:var(--muted);line-height:1.35}" + T + " td.soft{color:var(--muted);font-family:var(--body);font-size:12px;white-space:normal}"
        + "#cmpEmBox .emcg{display:flex;flex-wrap:wrap;gap:8px}#cmpEmBox .emcg[hidden]{display:none}#cmpEmBox .emcg .seg button{min-height:40px;padding:6px 12px}"
        + "@media (max-width:379px){" + T + " tbody th .go{padding-left:8px;gap:4px}" + T + " tbody th .go small{padding-left:14px}" + T + " thead th:first-child button{padding-left:8px}}"
        + "@media (max-width:359.98px){" + T + " tbody th .go{padding-left:4px}" + T + " tbody th .go small{padding-left:10px;letter-spacing:-.02em}" + T + " thead th:first-child button{padding-left:4px}}"   // 2026-12-29 05:10: 340px 에서 첫 칸 "오름 3 · 내림 4" 줄이 칸보다 2.3px(320px 7.7px) 넓던 것
        + "@media (max-width:339.98px){" + T + " tbody th .go small{font-size:10px;letter-spacing:-.04em}" + T + " td{padding-right:5px}" + T + " td small{letter-spacing:-.03em}}";
      b.appendChild(st);
      b.appendChild(make("h2", "실적 발표 때 움직임 (지난 발표)", "dsh"));
      b.appendChild(cmpScopeSeg("cmpEmScope", "실적 발표 때 움직임"));
      const segs = (to, label, L, key) => { const g = make("div", null, "seg"); g.setAttribute("role", "group"); g.setAttribute("aria-label", label); L.forEach(([v, w]) => { const x = make("button", w); x.type = "button"; x.dataset[key] = v; g.appendChild(x); }); to.appendChild(g); };
      const g1 = make("div", null, "emcg"), g2 = make("div", null, "emcg"); g1.id = "cmpEmView"; g2.id = "cmpEmOpt"; b.appendChild(g1); b.appendChild(g2);
      segs(g1, "실적 발표 표 보기", [["day", "직후 하루"], ["flow", "앞뒤 흐름"]], "emview");
      segs(g2, "앞뒤로 볼 거래일", [["5", "5일"], ["10", "10일"], ["20", "20일"]], "emn"); segs(g2, "어느 발표를 볼지", [["0", "보통"], ["1", "최근 발표"]], "emrec"); segs(g2, "시장 움직임을 뺄지", [["0", "그대로"], ["1", "QQQ 를 빼고"]], "emnet");
      const put = (tag, id, cls) => { const x = make(tag, null, cls); x.id = id; b.appendChild(x); return x; };
      put("p", "cmpEmSum", "foot").setAttribute("role", "status");
      const t = make("table"); t.id = "cmpEmTable"; t.setAttribute("aria-label", "종목별 실적 발표 직후 하루의 움직임"); put("div", "cmpEmWrap", "tbl").appendChild(t);
      put("p", "cmpEmFoot", "foot");
      b.addEventListener("click", e => {
        const s = e.target.closest("button[data-emsort]"), o = e.target.closest("button[data-emopen]");
        const v = e.target.closest("button[data-emview],button[data-emn],button[data-emrec],button[data-emnet]"), fs = e.target.closest("button[data-emfsort]");
        if (v) { const D = v.dataset; if (D.emview) S.view = D.emview; else if (D.emn) S.n = +D.emn; else if (D.emrec) S.recent = D.emrec === "1"; else S.net = D.emnet === "1"; paint(); }
        else if (fs) { const k = fs.dataset.emfsort; if (k !== "order" && S.fkey === k) S.fdir *= -1; else { S.fkey = k; S.fdir = -1; } paint(); const f = b.querySelector('[data-emfsort="' + k + '"]'); if (f) f.focus({ preventScroll: true }); }
        else if (s) { const k = s.dataset.emsort; if (k !== "order" && S.key === k) S.dir *= -1; else { S.key = k; S.dir = -1; } paint(); const f = b.querySelector('[data-emsort="' + k + '"]'); if (f) f.focus({ preventScroll: true }); }
        else if (o) openChart(o.dataset.emopen);
      });
    }
    const a = ["cmpUdBox", "cmpMonBox", "cmpDdBox", "cmpRelBox", "cmp24Box", "cmpFoot"].map($id).find(Boolean);   // 비교 탭 맨 아래
    if (a && b.previousElementSibling !== a) a.after(b);
    return b;
  }
  async function load() {
    S.state = "loading";
    try { S.data = await window.emvDays(); S.state = "ok"; } catch (e) { S.state = "failed"; }
    if (currentTab === "compare") paint();
  }
  const flowOk = () => typeof epaEvents === "function" && typeof epaMed === "function";   // earnpath.js 가 없으면 "앞뒤 흐름"을 감춘다
  function marks() {
    const f = flowOk(), q = typeof books !== "undefined" && books.QQQ && books.QQQ.rows; if (!f) S.view = "day"; $id("cmpEmView").hidden = !f; $id("cmpEmOpt").hidden = S.view !== "flow"; $id("cmpEmBox").querySelector("[data-emnet]").parentNode.hidden = !q;
    const on = { emview: S.view, emn: String(S.n), emrec: S.recent ? "1" : "0", emnet: S.net ? "1" : "0" };
    Object.keys(on).forEach(k => $id("cmpEmBox").querySelectorAll("button[data-" + k + "]").forEach(x => x.setAttribute("aria-pressed", String(x.dataset[k] === on[k]))));
  }
  // 표 내보내기(cmpexport.js "emv")에 화면의 줄을 그대로 넘긴다
  const endOf = s => { const L = books[s].rows.filter(x => x && !x.live && x.c > 0); return L.length ? L[L.length - 1].d : null; }, waitOf = s => { const x = emvMoves(S.data.items[s].days, books[s].rows).find(o => o.wait); return x ? x.d : null; };
  const give = (list, none, sort) => { try { if (typeof cmpExpGive === "function") cmpExpGive("emv", !list ? { rows: [] } : { scope: cmpScopeName(), sort, rows: list.map(r => Object.assign({ date: endOf(r.sym) }, r, { wait: waitOf(r.sym) })), emv: { view: S.view, n: S.n, net: S.view === "flow" && S.net && !!(books.QQQ && books.QQQ.rows), recent: S.recent, none, at: S.data.collected_at_kst || "" } }); } catch (e) { /* 내보내기 칸이 실패해도 표는 그대로 */ } };
  function paintFlow(syms, none, t, sum, foot) {
    const n = S.n, q = S.net && books.QQQ && books.QQQ.rows ? books.QQQ.rows : null, R = syms.map(s => emcFlow(s, epaEvents(S.data.items[s].days, books[s].rows, n, q, s), books[s].rows, q, epaMed)), H = [["order", "종목", ""], ["pre", "앞 " + n + "일", ""], ["move", "직후", "하루"], ["post", "뒤 " + n + "일", ""]], hr = make("tr");
    H.forEach(h => {
      const th = make("th"), bt = make("button"), on = S.fkey === h[0] && h[0] !== "order"; th.scope = "col"; bt.type = "button"; bt.dataset.emfsort = h[0];
      bt.appendChild(make("span", h[1] + (on ? (S.fdir > 0 ? " ▲" : " ▼") : ""))); if (h[2]) bt.appendChild(make("small", h[2]));
      bt.setAttribute("aria-label", h[0] === "order" ? "내 순서로 되돌리기" : (h[1] + " " + h[2]).trim() + " 등락 순으로 정렬"); if (on) th.setAttribute("aria-sort", S.fdir > 0 ? "ascending" : "descending"); th.appendChild(bt); hr.appendChild(th); });
    t.appendChild(make("thead")).appendChild(hr); const tb = t.appendChild(make("tbody"));
    emcFlowSort(R, S.fkey, S.fdir, S.recent).forEach(x => {
      const tr = make("tr"), th = make("th"), go = make("button", null, "go"); th.scope = "row"; go.type = "button"; go.dataset.emopen = x.sym; const dot = make("i"); dot.style.background = cmpColor(x.sym); go.appendChild(dot); go.appendChild(document.createTextNode(x.sym));
      go.appendChild(make("small", !x.n ? "" : S.recent ? ymd(x.last.d) : "발표 " + x.n + "번")); th.appendChild(go); tr.appendChild(th); tb.appendChild(tr);
      if (!x.n) { const td = make("td", "저장된 일봉 기간 안에 견줄 발표 없음", "soft"); td.colSpan = 3; tr.appendChild(td); return; }
      const cell = (v, small) => { const td = make("td", cmpDdPct(v, 1), "num " + (v == null || Math.abs(v) < 0.05 ? "" : tone(v))); if (small) td.appendChild(make("small", small)); tr.appendChild(td); };
      ["pre", "move", "post"].forEach(k => { const L = x.last;
        if (!S.recent) cell(x.V[k].v, x.V[k].m ? (q ? "앞섬 " : "오름 ") + x.V[k].up + "/" + x.V[k].m : "일봉 모자람");
        else if (k === "post" && L.post == null) cell(L.so, L.days ? "아직 " + L.days + "일치" : "아직 없음"); else cell(L[k], L[k] == null ? "일봉 모자람" : ""); });
    });
    const Z = R.filter(x => x.n), one = k => Z.map(x => ({ s: x.sym, v: S.recent ? x.last[k] : x.V[k].v })).filter(x => x.v != null).sort((a, b) => b.v - a.v), P = one("post"), name = S.recent ? "가장 최근 발표 뒤 " : "발표 뒤 ";
    sum.textContent = (P.length > 1 ? name + n + "거래일의 " + (S.recent ? "등락" : "가운데 값") + "은 " + P[0].s + "(" + cmpDdPct(P[0].v, 1) + ")부터 " + P[P.length - 1].s + "(" + cmpDdPct(P[P.length - 1].v, 1) + ")까지. " : "")
      + (S.recent ? "발표 한 번의 기록이라 버릇이라고 말할 수 없습니다." : Z.every(x => x.n < 10) ? "종목마다 발표가 10번이 안 돼 버릇이라고 말할 수 없습니다(표본 부족)." : "");
    const wait = syms.map(s => [s, emvMoves(S.data.items[s].days, books[s].rows).find(x => x.wait)]).filter(x => x[1]), m = S.data.collected_at_kst || "", age = m ? Math.floor((Date.now() - Date.parse(m.replace(" ", "T") + ":00+09:00")) / 86400000) : 0;
    foot.textContent = (wait.length ? "발표 뒤 첫 종가가 아직 저장되지 않아 뺀 발표: " + wait.map(x => x[0] + " " + ymd(x[1].d)).join(", ") + ". " : "") + (none.length ? "표에 없는 종목(ETF 이거나 발표일을 아직 모으지 않음): " + none.join(", ") + ". " : "")
      + (age > 100 ? "발표일을 확인한 지 " + age + "일이 지나 그 뒤의 발표가 빠져 있을 수 있습니다. " : "")
      + "앞 = " + n + "거래일 전 종가에서 발표 직전 종가까지, 직후 하루 = 발표 직전 종가에서 발표 뒤 첫 종가까지, 뒤 = 그 첫 종가에서 " + n + "거래일 뒤 종가까지. " + (S.recent ? "\"아직 N일치\" = 그 첫 종가에서 마지막 저장 종가까지라 다른 종목과 기간이 다르고, 줄 세우기에서 뺍니다. " : "큰 글자 = 발표들의 가운데 값, " + (q ? "앞섬 3/7 = 7번 가운데 3번 QQQ 보다 나음. " : "오름 3/7 = 7번 가운데 3번 오름. "))
      + (q ? "QQQ 를 뺀 값은 같은 두 날짜의 등락률 차이입니다. " : "") + "발표일: SEC 8-K 접수 시각(" + (m || "시각 미확인") + " 한국시간 확인), 가격: 저장된 확정 일봉(분할 조정, 배당 미반영). 앞뒤 움직임에 관계가 있었는지는 차트 탭 \"발표 앞뒤 흐름\"에서 볼 수 있습니다. "
      + "머리글을 누르면 등락 순으로 줄을 세웁니다(좋고 나쁨의 순위가 아님). 지난 기록일 뿐 예측이나 매수·매도 추천이 아닙니다.";
    give(emcFlowSort(R, S.fkey, S.fdir, S.recent), none, S.fkey === "order" ? "내 순서" : H.find(h => h[0] === S.fkey).slice(1).join(" ").trim() + " 등락 " + (S.fdir < 0 ? "높은" : "낮은") + " 순");
  }
  function paint() {
    if (typeof cmp === "undefined" || !cmp.ready || !box()) return;
    if (S.state === "idle") load();
    marks(); $id("cmpEmTable").setAttribute("aria-label", S.view === "flow" ? "종목별 실적 발표 앞뒤 움직임" : "종목별 실적 발표 직후 하루의 움직임");
    try { cmpScopePaint(); } catch (e) { /* 범위 버튼 글자만 못 맞춤 */ }
    const t = $id("cmpEmTable"), sum = $id("cmpEmSum"), wrap = $id("cmpEmWrap"), foot = $id("cmpEmFoot"); t.textContent = ""; foot.textContent = ""; wrap.hidden = true;
    const syms = cmpScopeNow(), has = s => Object.prototype.hasOwnProperty.call(S.data.items, s); if (S.state !== "ok" || !syms.some(has)) give(null);   // 그릴 줄이 없으면 내보내기 단추도 숨긴다
    if (S.state === "loading") { sum.textContent = "실적 발표일을 불러오는 중…"; return; }
    if (S.state === "failed") { sum.textContent = "실적 발표일 파일(data/earn_days.json)을 읽지 못했습니다. 페이지를 다시 열어 주세요."; return; }
    const none = syms.filter(s => !has(s));
    if (!syms.length) { sum.textContent = cmpScope === "picked" ? CMP_SCOPE_EMPTY : "계산할 수 있는 종목이 없습니다."; return; }
    if (S.view === "flow" && syms.some(has)) { wrap.hidden = false; paintFlow(syms.filter(has), none, t, sum, foot); return; }
    const rows = syms.filter(has).map(s => { const m = emvMoves(S.data.items[s].days, books[s].rows); return emcRow(s, m, emvSummary(m, mvReturns(books[s].rows))); });
    if (!rows.length) { sum.textContent = "여기 있는 종목(" + none.join(", ") + ")은 ETF 이거나 발표일을 아직 모으지 않아 견줄 실적 발표가 없습니다."; return; }
    wrap.hidden = false;
    const hr = make("tr");
    [["order", "종목", ""], ["med", "보통", "직후 하루"], ["times", "평소의", "몇 배"], ["last", "최근", "발표 뒤"], ["top", "가장 큰", "움직임"]].forEach(h => {
      const th = make("th"), bt = make("button"), on = S.key === h[0] && h[0] !== "order"; th.scope = "col"; bt.type = "button"; bt.dataset.emsort = h[0];
      bt.appendChild(make("span", h[1] + (on ? (S.dir > 0 ? " ▲" : " ▼") : ""))); if (h[2]) bt.appendChild(make("small", h[2]));
      bt.setAttribute("aria-label", h[0] === "order" ? "내 순서로 되돌리기" : h[1] + " " + h[2] + " 크기 순으로 정렬"); if (on) th.setAttribute("aria-sort", S.dir > 0 ? "ascending" : "descending");
      th.appendChild(bt); hr.appendChild(th); });
    t.appendChild(make("thead")).appendChild(hr); const tb = t.appendChild(make("tbody"));
    emcSort(rows, S.key, S.dir).forEach(x => {
      const tr = make("tr"), th = make("th"), go = make("button", null, "go"); th.scope = "row"; go.type = "button"; go.dataset.emopen = x.sym;
      const dot = make("i"); dot.style.background = cmpColor(x.sym); go.appendChild(dot); go.appendChild(document.createTextNode(x.sym)); go.appendChild(make("small", x.n ? "오름 " + x.up + " · 내림 " + x.down : "")); th.appendChild(go); tr.appendChild(th); tb.appendChild(tr);
      if (!x.n) { const td = make("td", "저장된 일봉 기간 안에 견줄 발표 없음", "soft"); td.colSpan = 4; tr.appendChild(td); return; }
      const cell = (text, small, cls) => { const td = make("td", text, "num " + (cls || "")); td.appendChild(make("small", small)); tr.appendChild(td); };
      cell("±" + x.med.toFixed(1) + "%", "발표 " + x.n + "번");
      cell(x.times == null ? "–" : x.times.toFixed(1) + "배", x.usual == null ? "표본 부족" : "평소 ±" + x.usual.toFixed(1) + "%");
      cell(cmpDdPct(x.last.move, 1), ymd(x.last.d), tone(x.last.move)); cell(cmpDdPct(x.top.move, 1), ymd(x.top.d), tone(x.top.move));
    });
    const T = rows.filter(x => x.times != null), hi = emcSort(T, "times", -1)[0], lo = emcSort(T, "times", 1)[0], few = rows.every(x => x.n < 10);
    sum.textContent = (T.length > 1 ? "평소 하루보다 실적 발표 직후에 움직임이 가장 커졌던 종목은 " + hi.sym + "(" + hi.times.toFixed(1) + "배), 가장 덜 커졌던 종목은 " + lo.sym + "(" + lo.times.toFixed(1) + "배). " : "")
      + (few ? "종목마다 발표가 10번이 안 돼 표본이 적습니다." : "");
    const wait = rows.filter(x => x.wait), m = S.data.collected_at_kst || "", age = m ? Math.floor((Date.now() - Date.parse(m.replace(" ", "T") + ":00+09:00")) / 86400000) : 0;
    foot.textContent = (wait.length ? "발표 뒤 첫 종가가 아직 저장되지 않아 뺀 발표: " + wait.map(x => x.sym + " " + ymd(x.wait)).join(", ") + ". " : "")
      + (none.length ? "표에 없는 종목(ETF 이거나 발표일을 아직 모으지 않음): " + none.join(", ") + ". " : "") + (age > 100 ? "발표일을 확인한 지 " + age + "일이 지나 그 뒤의 발표가 빠져 있을 수 있습니다. " : "")
      + "움직임 = 발표 직전 정규장 종가에서 발표 뒤 첫 정규장 종가까지. 보통 = 오름·내림 구분 없는 크기의 가운데 값, 평소 = 최근 1년에서 발표 직후 날을 뺀 하루 등락률 크기의 가운데 값, 날짜 = 발표일(미국 동부). 발표일: SEC 8-K 접수 시각(" + (m || "시각 미확인") + " 한국시간 확인), 가격: 저장된 확정 일봉(분할 조정, 배당 미반영). "
      + "머리글을 누르면 크기 순으로 줄을 세웁니다(좋고 나쁨의 순위가 아님). 지난 기록일 뿐 다음 발표의 예측이나 매수·매도 추천이 아닙니다.";
    give(emcSort(rows, S.key, S.dir), none, S.key === "order" ? "내 순서" : { med: "보통 직후 하루", times: "평소의 몇 배", last: "최근 발표 뒤", top: "가장 큰 움직임" }[S.key] + " 크기 " + (S.dir < 0 ? "큰" : "작은") + " 순");
  }
  const later = () => { if (currentTab === "compare") { try { paint(); } catch (e) { /* 이 표가 실패해도 다른 표는 그대로 둔다 */ } } };
  const prev = onShow.compare; onShow.compare = function () { if (prev) prev(); later(); };
  document.addEventListener("click", e => { if (!e.target.closest) return; if (e.target.closest("[data-cscope],#cmpPick")) setTimeout(later, 0); else if (e.target.closest("#chartEmGo")) { showTab("compare"); cddGoTo("cmpEmBox"); } else if (e.target.closest("#chartEpaGo")) { const g = e.target.closest("#chartEpaGo"); S.view = "flow"; S.n = +g.dataset.n || S.n; S.net = g.dataset.net === "1"; showTab("compare"); cddGoTo("cmpEmBox"); } }, true);   // 누른 버튼이 다시 그려지며 사라지므로 먼저(capture) 듣는다
  document.addEventListener("books-ready", () => setTimeout(later, 0));
  // 2026-12-28 10:12: 종목 이름 → 차트 탭 "실적 발표 때 움직임" 칸. "앞뒤 흐름" 보기일 때만 그 칸 "발표 앞뒤 흐름"의 거래일 · QQQ 빼기를 표와 같게(cmpgo.js CGO_PRE). "직후 하루" 보기는 N 을 쓰지 않아 그대로 둔다
  window.emcGoPre = sym => { if (S.view !== "flow") return; if (typeof window.epaSetPick === "function") window.epaSetPick(S.n, !!S.net); emcLand(String(sym || "").trim().toUpperCase()); };
  // 2026-12-28 10:50: 찾기 창 "실적 발표 앞뒤 흐름"(quickfind.js QF_AFTER)이 바로가기 줄 "실적"을 누른 뒤 부른다 — 같은 emcLand 로 "발표 앞뒤 흐름"까지 내려간다. 그 부분이 지금 없으면 false(찾기 창이 칸 테두리를 대신 둔다)
  window.emcLandFlow = sym => { const s = String(sym || "").trim().toUpperCase(); if (!s) return false; emcLand(s); return !!$id("chartEpa"); };
  // 2026-12-28 10:31: qfGo 가 칸(#chartEm)을 화면 위로 맞춘 뒤(칸 윗변이 0.9초 그대로이거나 3.5초가 지나면 — ui.js jumpAim 이 0.6초 제자리 · 3초에 끝나므로 그 뒤) 그 안 "발표 앞뒤 흐름 · 종목"(#chartEpa)을 따라오는 줄 바로 아래로 한 번 옮기고 2초 테두리.
  // 칸은 자료가 올 때 다시 그려지므로 100ms 마다 다시 찾는다. 사람이 화면을 만지거나(wheel · touchstart · keydown · pointerdown) 7초가 지나면 그만둔다. 그 종목 "발표 앞뒤 흐름"이 없으면(발표일 · 시세 부족) 칸 맨 위 그대로
  let landRun = 0;
  { const st = document.createElement("style"); st.textContent = "#chartEpa.emchit{outline:2px solid var(--ma20);outline-offset:3px}"; document.head.appendChild(st); }
  function emcLand(sym) {
    const me = ++landRun, t0 = Date.now(), ev = ["wheel", "touchstart", "keydown", "pointerdown"]; let at = 0, top = null, still = 0, stop = false;
    const quit = () => { stop = true; }; ev.forEach(n => addEventListener(n, quit, { passive: true }));
    const clear = () => document.querySelectorAll("#chartEpa.emchit").forEach(x => x.classList.remove("emchit"));
    const end = () => { ev.forEach(n => removeEventListener(n, quit)); clear(); };
    const mine = () => { const b = $id("chartEpa"), h = b && b.firstElementChild; return b && h && sym && h.textContent.endsWith(" · " + sym) ? b : null; };
    const step = () => {
      const now = Date.now(); if (me !== landRun || (stop && !at) || now - t0 > 7000 || (at && now - at > 2000) || currentTab !== "chart") return end();
      const card = $id("chartEm"), b = mine();
      if (b && card && !at) { const y = card.getBoundingClientRect().top; if (top === null || Math.abs(y - top) > 1) { top = y; still = now; }
        if (now - still >= 900 || now - t0 > 3500) { at = now;
          const bar = ["uiJump", "cmpJump", "watchJump"].map($id).find(x => x && x.offsetHeight), to = emcLandAt(b.getBoundingClientRect().top, bar ? bar.offsetHeight : 0, scrollY, document.documentElement.scrollHeight - innerHeight);
          if (!stop && to != null) scrollTo({ top: to, behavior: "auto" }); } }
      if (b && at && !b.classList.contains("emchit")) { clear(); b.classList.add("emchit"); }
      setTimeout(step, 100);
    };
    setTimeout(step, 100);
  }
})();
