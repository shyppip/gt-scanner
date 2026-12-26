// avgcmp.js — 비교 탭 "그날부터 거래된 평균 가격" 표 (2026-12-25 개발 작업). 차트 탭 "그날부터" 칸(avgfrom.js)의 짝이다.
// 차트 탭은 시작 날을 하나씩 고르지만, 이 표는 관심종목마다 시작 날 5가지(올해 첫날 · 지난 실적 · 1년 최고가 · 최저가 · 거래량 최대)를 나란히 본다.
// 새 셈법은 없다: 시작 날 · 평균 · 거리 · 며칠째는 avgfrom.js 의 avfRows · avfStarts · avfSum · avfWait 를 그대로 부른다. 그 함수를 바꾸면 이 표도 바뀐다.
// "날짜 고르기"는 넣지 않는다(그 날짜는 차트 탭에서 보는 동안만 있는 값). 지지 · 저항 · 목표주가 같은 말을 붙이지 않고, 예측 · 점수 · 순위 · 매수·매도 판단을 만들지 않는다.
// 커넥터를 부르지 않고 저장하는 값도 없다. 글자는 textContent 로만 넣는다. trailcmp.js 바로 뒤에 불러온다. avxRow · avxSort · avxCount 는 node 로 테스트할 수 있다.
const AVX_KINDS = [["ytd", "올해 첫날"], ["earn", "지난 실적"], ["hi", "1년 최고가"], ["lo", "1년 최저가"], ["vol", "거래량 최대"]], AVX_AGE = 5;   // 시작한 지 5거래일이 안 된 칸은 "N일치"라고 적고 all · none 에서 뺀다(종가와 거의 같을 수밖에 없다)
// F = {avfRows, avfStarts, avfSum, avfWait} → {sym, ok, n, d 마지막 날, last 마지막 종가, wait 아직 반영 안 된 발표 날, c: {시작 날: {d, n, avg, gap, run, side} 또는 null}}
function avxRow(sym, rows, earn, F) {
  const R = F.avfRows(rows), e = R[R.length - 1], o = { sym, ok: R.length > 1, n: R.length, d: e ? e.d : null, last: e ? e.c : null, wait: null, c: {} }; if (!o.ok) return o;
  const S = F.avfStarts(R, earn, ""); o.wait = F.avfWait(R, earn);
  AVX_KINDS.forEach(([k]) => { const x = F.avfSum(R, S[k]); o.c[k] = x ? { d: x.d, n: x.n, avg: x.avg, gap: x.gap, run: x.run, side: x.side } : null; });
  return o;
}
// 칸 아래 시작 날 글자(2026-12-26 17:31 개발 작업): 월/일만 적고, 마지막 날과 해가 다르면 연도를 그 아래 따로 한 줄로 적는다(390px 에서 "25/12/19"가 옆 칸에 붙던 것).
// d · ref = "YYYY-MM-DD" → [월/일, 연도 글자 또는 null]. 한 해 전이면 "작년", 그보다 앞이면 "’24년"처럼. 모양이 이상하면 받은 글자 그대로
function avxDay(d, ref) {
  if (!/^\d{4}-\d\d-\d\d$/.test(d || "")) return [String(d == null ? "" : d), null];
  const m = d.slice(5).replace("-", "/"), y = +d.slice(0, 4), ry = /^\d{4}/.test(ref || "") ? +ref.slice(0, 4) : y;
  return y === ry ? [m, null] : [m, ry - y === 1 ? "작년" : "\u2019" + d.slice(2, 4) + "년"];
}
// key: "order" 내 순서 | 시작 날. view 가 "run" 이면 위로 이어진 날(+)·아래로 이어진 날(−), 아니면 거리로 줄 세운다. 값이 없는 종목은 늘 맨 아래
function avxSort(list, key, dir, view) {
  if (key === "order") return list.slice(); const v = r => { const x = r.c[key]; return !x ? null : view === "run" ? x.side * x.run : x.gap; };
  return list.map((r, i) => [r, v(r), i]).sort((a, b) => (a[1] == null || b[1] == null ? (a[1] == null) - (b[1] == null) || a[2] - b[2] : (a[1] - b[1]) * dir || a[2] - b[2])).map(x => x[0]);
}
// 가장 많은 종목의 마지막 날에 맞춘 종목만 센다 → {day, n, odd, few, k: {시작 날: {got, up}}, all 다 위, none 다 아래}. all · none 은 5거래일 이상 된 시작 날이 3가지 이상일 때만
function avxCount(list) {
  const ok = list.filter(r => r.ok), m = {}; ok.forEach(r => { m[r.d] = (m[r.d] || 0) + 1; }); const day = Object.keys(m).sort((a, b) => m[b] - m[a] || (a < b ? 1 : -1))[0] || null, L = ok.filter(r => r.d === day);
  const o = { day, n: L.length, odd: ok.filter(r => r.d !== day).map(r => r.sym), few: list.filter(r => !r.ok).map(r => r.sym), k: {}, all: [], none: [] };
  AVX_KINDS.forEach(([k]) => { const G = L.filter(r => r.c[k]); o.k[k] = { got: G.length, up: G.filter(r => r.c[k].side > 0).length }; });
  L.forEach(r => { const G = AVX_KINDS.map(([k]) => r.c[k]).filter(x => x && x.n >= AVX_AGE); if (G.length < 3) return; if (G.every(x => x.side > 0)) o.all.push(r.sym); else if (G.every(x => x.side < 0)) o.none.push(r.sym); });
  return o;
}
if (typeof module !== "undefined") module.exports = { AVX_AGE, AVX_KINDS, avxRow, avxSort, avxCount };

if (typeof document !== "undefined" && typeof onShow !== "undefined") (function () {
  const S = { view: "gap", key: "order", dir: 1 }, E = { st: "idle", j: null }, VIEWS = [["gap", "종가까지 거리"], ["avg", "평균 가격"], ["run", "며칠째"]];
  const make = (tag, text, cls) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; return x; };
  const $id = id => document.getElementById(id), usd = v => "$" + v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }), md = d => d.slice(5).replace("-", "/"), ymd = d => d.slice(2).replace(/-/g, "/");
  const short = v => "$" + (v >= 1000 ? Math.round(v).toLocaleString("en-US") : v.toFixed(v >= 100 ? 1 : 2));
  const pct = v => { const t = Math.abs(v).toFixed(1); return (t === "0.0" ? "" : v > 0 ? "+" : "\u2212") + t + "%"; }, tone = v => (Math.abs(v) < 0.05 ? "" : v > 0 ? "up" : "down");
  // 실적 발표일은 earnmove.js 와 같이 쓴다(받는 것은 한 번). 받으면 이 표만 다시 그린다
  function loadEarn() { if (E.st !== "idle") return; if (typeof window.emvDays !== "function") { E.st = "bad"; return; } E.st = "wait"; window.emvDays().then(j => { E.j = j; E.st = "ok"; }, () => { E.st = "bad"; }).then(later); }
  const earnOf = s => { const it = E.j && Object.prototype.hasOwnProperty.call(E.j.items, s) ? E.j.items[s] : null; return it ? it.days : null; };
  const why = (k, s) => (k === "ytd" ? "기간 밖" : k !== "earn" ? "없음" : E.st === "bad" ? "못 읽음" : E.st !== "ok" ? "받는 중" : books[s].type === "etf" ? "ETF" : "모름");
  function box() {
    let b = $id("cmpAvxBox");
    if (!b) {
      if (!$id("cmpFoot")) return null;
      b = make("section"); b.id = "cmpAvxBox"; b.setAttribute("aria-label", "그날부터 거래된 평균 가격 견주기");
      const st = make("style"), T = "#cmpAvxTable";
      st.textContent = "#cmpAvxBox{display:flex;flex-direction:column;gap:10px}#cmpAvxBox .dsh{margin:8px 0 -2px;font-size:15px}#cmpAvxBox .avxv{align-self:flex-start;max-width:100%}#cmpAvxBox .avxv button{min-height:40px;padding:6px 12px}"
        + "#view-compare.ui2col>#cmpAvxBox{grid-column:1/-1;grid-row:54}"   // 넓은 화면 2단: "고점에서 떨어지면 팔았다면"(trailcmp.js 53번째 줄) 아래 가로 전체
        + T + "{table-layout:fixed;width:100%}" + T + " thead th{padding:0;vertical-align:bottom}" + T + " thead th:first-child{width:21%}"
        + T + " thead th button{width:100%;min-height:44px;padding:9px 5px 9px 0;font-size:11.5px;line-height:1.3;text-align:right;color:var(--soft);white-space:normal;word-break:keep-all}" + T + " thead th:first-child button{text-align:left;padding-left:10px}" + T + " thead th[aria-sort] button{color:var(--ink);font-weight:600}"
        + T + " tbody th{vertical-align:top}" + T + " tbody th .go{padding:9px 0 0 10px;gap:5px;font-size:12.5px}" + T + " tbody th small{display:block;padding:0 0 9px 10px;font-size:10.5px;font-weight:400;color:var(--muted);text-align:left}" + T + " tbody th small.avxo{color:var(--ma5)}"
        + T + " td:last-child," + T + " thead th:last-child button{padding-right:9px!important}" + T + " td{padding:9px 5px 9px 0;font-size:12px;vertical-align:top;white-space:nowrap}" + T + " td small{display:block;font-size:10.5px;font-weight:400;color:var(--muted);line-height:1.5}" + T + " td small.avxo{color:var(--ma5);font-family:var(--body)}" + T + " td small.avxy{font-family:var(--body);opacity:.85}" + T + " td.soft{color:var(--muted);font-family:var(--body);font-size:11px;white-space:normal;word-break:keep-all}"
        + "@media (max-width:379px){" + T + " td{font-size:11px;padding-right:6px}" + T + " thead th:first-child{width:19%}" + T + " td small{font-size:10px;letter-spacing:-.3px}" + T + " thead th button{font-size:10.5px;padding-right:3px}" + T + " tbody th .go{padding-left:6px;font-size:11.5px}" + T + " tbody th small," + T + " thead th:first-child button{padding-left:6px}}";
      b.appendChild(st); b.appendChild(make("h2", "그날부터 거래된 평균 가격", "dsh"));
      const g = make("div", null, "seg avxv"); g.setAttribute("role", "group"); g.setAttribute("aria-label", "표에 보일 값"); VIEWS.forEach(([v, t]) => { const x = make("button", t); x.type = "button"; x.dataset.avxv = v; g.appendChild(x); }); b.appendChild(g);
      b.appendChild(cmpScopeSeg("cmpAvxScope", "그날부터 거래된 평균 가격"));
      const put = (tag, id, cls) => { const x = make(tag, null, cls); x.id = id; b.appendChild(x); return x; };
      put("p", "cmpAvxSum", "foot").setAttribute("role", "status"); { const o = put("p", "cmpAvxWarn", "foot"); o.style.color = "var(--ma5)"; o.hidden = true; }
      const t = make("table"); t.id = "cmpAvxTable"; put("div", "cmpAvxWrap", "tbl").appendChild(t); put("p", "cmpAvxFoot", "foot");
      b.addEventListener("click", e => { const x = e.target.closest("button"); if (!x) return; const D = x.dataset;
        if (D.avxv) { S.view = D.avxv; paint(); } else if (D.avxs) { const k = D.avxs; if (k === "order") { S.key = k; S.dir = 1; } else if (S.key === k) S.dir *= -1; else { S.key = k; S.dir = -1; } paint(); const f = b.querySelector('[data-avxs="' + k + '"]'); if (f) f.focus({ preventScroll: true }); } else if (D.avxo) openChart(D.avxo); });
    }
    const a = ["cmpTrlBox", "cmpFlpBox", "cmpMpcBox", "cmpDgrBox", "cmpFoot"].map($id).find(Boolean);   // 비교 탭 맨 아래
    if (a && b.previousElementSibling !== a) a.after(b);
    return b;
  }
  // 표 내보내기(cmpexport.js "avx")에 화면의 줄을 그대로 넘긴다
  const give = (rows, text) => { try { if (typeof cmpExpGive === "function") cmpExpGive("avx", !rows ? { rows: [] } : { scope: cmpScopeName(), sort: S.key === "order" ? "내 순서" : AVX_KINDS.find(x => x[0] === S.key)[1] + "부터의 " + (S.view === "run" ? "이어진 날" : "거리") + (S.dir < 0 ? " 높은 순" : " 낮은 순"), rows: avxSort(rows, S.key, S.dir, S.view).map(r => Object.assign({ date: r.d, why: Object.fromEntries(AVX_KINDS.map(([k]) => [k, why(k, r.sym)])) }, r)), avx: { view: S.view, kinds: AVX_KINDS, age: AVX_AGE, warn: text } }); } catch (e) { /* 내보내기 칸이 실패해도 표는 그대로 */ } };
  function paint() {
    if (typeof cmp === "undefined" || !cmp.ready || typeof avfSum !== "function" || !box()) return;
    try { cmpScopePaint(); } catch (e) { /* 범위 버튼 글자만 못 맞춤 */ }
    loadEarn(); const v = S.view, t = $id("cmpAvxTable"), sum = $id("cmpAvxSum"), warn = $id("cmpAvxWarn"), wrap = $id("cmpAvxWrap"), foot = $id("cmpAvxFoot");
    document.querySelectorAll("#cmpAvxBox [data-avxv]").forEach(x => x.setAttribute("aria-pressed", String(x.dataset.avxv === v))); t.textContent = ""; foot.textContent = ""; warn.textContent = ""; warn.hidden = true; wrap.hidden = true;
    const syms = cmpScopeNow(); if (!syms.length) { give(null); sum.textContent = cmpScope === "picked" ? CMP_SCOPE_EMPTY : "계산할 수 있는 종목이 없습니다."; return; }
    const F = { avfRows, avfStarts, avfSum, avfWait }, rows = syms.map(s => avxRow(s, books[s].rows, earnOf(s), F)), C = avxCount(rows); wrap.hidden = false;
    t.setAttribute("aria-label", "종목별로 시작 날 5가지부터 거래된 평균 가격과 마지막 종가 견주기 · " + VIEWS.find(x => x[0] === v)[1]);
    const hr = make("tr"); [["order", "종목"]].concat(AVX_KINDS).forEach(([k, n]) => { const th = make("th"), on = S.key === k && k !== "order", bt = make("button", n + (on ? (S.dir > 0 ? " ▲" : " ▼") : "")); th.scope = "col"; bt.type = "button"; bt.dataset.avxs = k; bt.setAttribute("aria-label", k === "order" ? "내 순서로 되돌리기" : n + "부터의 " + (v === "run" ? "이어진 날" : "거리") + " 순으로 줄 세우기"); if (on) th.setAttribute("aria-sort", S.dir > 0 ? "ascending" : "descending"); th.appendChild(bt); hr.appendChild(th); });
    t.appendChild(make("thead")).appendChild(hr); const tb = t.appendChild(make("tbody"));
    avxSort(rows, S.key, S.dir, v).forEach(r => {
      const tr = make("tr"), th = make("th"), go = make("button", null, "go"), dot = make("i"); th.scope = "row"; go.type = "button"; go.dataset.avxo = r.sym; dot.style.background = cmpColor(r.sym); go.appendChild(dot); go.appendChild(document.createTextNode(r.sym)); th.appendChild(go);
      th.appendChild(make("small", r.last == null ? "–" : short(r.last))); if (r.ok && r.d !== C.day) th.appendChild(make("small", md(r.d) + " 종가", "avxo")); tr.appendChild(th); tb.appendChild(tr);
      if (!r.ok) { const td = make("td", "저장 일봉이 모자람", "soft"); td.colSpan = AVX_KINDS.length; tr.appendChild(td); return; }
      AVX_KINDS.forEach(([k, n]) => { const x = r.c[k]; if (!x) { tr.appendChild(make("td", why(k, r.sym), "soft")); return; }
        const td = make("td", null, "num"); td.appendChild(v === "gap" ? make("span", pct(x.gap), tone(x.gap)) : v === "avg" ? make("span", short(x.avg)) : make("span", x.side ? (x.side > 0 ? "▲ " : "▼ ") + x.run + "일" : "같음", x.side > 0 ? "up" : x.side < 0 ? "down" : ""));
        { const [dm, dy] = avxDay(x.d, r.d); td.appendChild(make("small", dm)); if (dy) td.appendChild(make("small", dy, "avxy")); } if (x.n < AVX_AGE) td.appendChild(make("small", x.n + "일치뿐", "avxo")); td.title = n + "(" + ymd(x.d) + ")부터 " + x.n + "거래일 평균 " + usd(x.avg) + ", 종가는 " + pct(x.gap); tr.appendChild(td); });
    });
    if (!C.n) sum.textContent = "계산할 수 있는 종목이 없습니다.";
    else sum.textContent = md(C.day) + " 종가 기준. 종가가 그날부터의 평균보다 위인 종목: " + AVX_KINDS.filter(([k]) => C.k[k].got).map(([k, n]) => n + " " + C.k[k].got + "개 중 " + C.k[k].up + "개").join(", ") + "."
      + (C.all.length ? " 시작한 지 " + AVX_AGE + "거래일 이상 된 시작 날 모두에서 위: " + C.all.join("·") + "." : "") + (C.none.length ? " 모두에서 아래: " + C.none.join("·") + "." : "") + (C.odd.length ? " 마지막 날이 다른 종목(" + C.odd.join("·") + ")은 이 셈에서 뺐습니다." : "");
    const W = rows.filter(r => r.wait && r.c.earn).map(r => r.sym + "(" + md(r.wait) + ")"), bad = E.st === "bad"; if (W.length || bad) { warn.hidden = false; warn.textContent = bad ? "실적 발표일 파일을 읽지 못해 \"지난 실적\" 칸이 비어 있습니다. 페이지를 다시 열어 주세요." : "새 발표가 저장 일봉에 아직 반영되지 않아 그 앞 발표부터 센 종목: " + W.join(", ") + "."; }
    foot.textContent = "그날부터 마지막 저장 일봉까지 거래된 가격을 거래량으로 가중한 평균입니다(흔히 앵커드 VWAP). " + (v === "gap" ? "거리 = 마지막 종가가 그 평균보다 몇 % 위(+) · 아래(\u2212)인지. " : v === "avg" ? "큰 글자가 그 평균 가격, 종목 이름 아래가 마지막 종가입니다. " : "며칠째 = 종가가 그날까지의 평균보다 위(▲) · 아래(▼)에서 이어진 거래일 수. ") + "칸 아래 날짜는 셈을 시작한 날로, 종목마다 다릅니다(지난해 날이면 그 아래에 \"작년\"). 1년 = 지난 252거래일(저장된 기간이 더 짧으면 그만큼). 최고가 · 최저가 날은 지나고 나서야 알 수 있는 날입니다. "
      + "이 가격 가까이에서 주가가 멈추는지는 차트 탭 \"그날부터\" 칸에서 지난 기록으로 확인했고, 차이가 있다고 말할 수 없었습니다(2026-12-25 셈). 거래된 가격의 평균이지 지금 들고 있는 사람들의 평균 단가가 아닙니다. 하루 (고가 + 저가 + 종가) ÷ 3 으로 셈한 어림이고, 저장된 확정 일봉(분할 조정, 배당 미반영)만 썼으며 지금 가격은 넣지 않았습니다. 머리글을 누르면 그 칸의 " + (v === "run" ? "이어진 날" : "거리") + " 순으로 줄을 세웁니다(좋고 나쁨의 순위가 아님). 종목 이름을 누르면 차트 탭이 열립니다. 예측이나 매수·매도 추천이 아닙니다.";
    give(rows, warn.textContent);
  }
  const later = () => { if (currentTab === "compare") { try { paint(); } catch (e) { /* 이 표가 실패해도 다른 표는 그대로 둔다 */ } } };
  const prev = onShow.compare; onShow.compare = function () { if (prev) prev(); later(); };
  document.addEventListener("click", e => { if (!e.target.closest) return;
    if (e.target.closest("[data-cscope],#cmpPick")) setTimeout(later, 0); else if (e.target.closest("#chartAvfGo")) { showTab("compare"); later(); cddGoTo("cmpAvxBox"); } }, true);
  document.addEventListener("books-ready", () => setTimeout(later, 0));
})();
