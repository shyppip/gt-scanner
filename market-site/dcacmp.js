// dcacmp.js — 비교 탭 "매달 나눠 샀다면" 표 (2026-12-22 개발 작업).
// 관심종목마다 달마다 첫 거래일에 같은 돈을 나눠 넣은 결과, 같은 돈을 첫날 한 번에 넣은 결과, 그 차이, 넣은 돈 대비 가장 낮았던 날을 한 표로 견준다.
// 계산은 차트 탭 칸과 같은 dcaPlan(dcaview.js), 가격은 저장된 확정 일봉. 커넥터는 부르지 않는다.
// 지난 기록을 셈한 것일 뿐이다 — 어느 방법·종목이 낫다는 추천, 점수, 예측을 만들지 않는다. 글자는 textContent 로만 넣는다.
// dcaview.js·compare.js(cmpScope*·cmpDdPct·cddGoTo)·krwcmp.js 다음에 불러온다. dccRow·dccSort·dccBase·dccCount 는 node 로 테스트할 수 있다.
// p = dcaPlan(rows, n) 결과 또는 null, have = 그 종목의 달 첫 거래일 수
function dccRow(sym, p, have) {
  return { sym, have, p, dca: p ? p.dca : null, one: p ? p.one : null, diff: p ? p.dca - p.one : null, low: p ? p.dcaLow.v : null };
}
// 값(부호 그대로)으로 줄을 세운다. 값이 없는 줄은 늘 맨 아래, 입력은 바꾸지 않는다
function dccSort(rows, key, dir) {
  if (key === "order") return rows.slice();
  return rows.map((x, i) => ({ x, i, v: x[key] })).sort((a, b) => (a.v == null) - (b.v == null) || (a.v == null ? 0 : (a.v - b.v) * dir) || a.i - b.i).map(o => o.x);
}
// 가장 많은 종목이 쓰는 기간(첫 산 날·마지막 날·횟수). 없으면 null
function dccBase(rows) {
  const n = {}, k = p => p.from + p.to; let best = null;
  rows.forEach(x => { if (!x.p) return; n[k(x.p)] = (n[k(x.p)] || 0) + 1; if (!best || n[k(x.p)] > n[k(best)]) best = x.p; });
  return best;
}
// 화면에 보이는 한 자리 반올림 기준으로 나눠 산 쪽이 높았던·낮았던·거의 같았던 종목, 가장 낮았던 날의 손실이 나눠 산 쪽에서 더 얕았던 종목 수
function dccCount(rows) {
  const L = rows.filter(x => x.p), s = v => (v >= 0.05 ? 1 : v <= -0.05 ? -1 : 0), pick = q => L.filter(x => s(x.diff) === q).map(x => x.sym);
  return { n: L.length, up: pick(1), down: pick(-1), same: pick(0), shallow: L.filter(x => s(x.p.dcaLow.v - x.p.oneLow.v) > 0).length };
}
// 2026-12-30 19:31 개발 작업: 표 내보내기(cmpexport.js kind "dcc")에 넘길 줄 — dccRow 결과(dcaPlan 셈)에서 값만 옮긴다(새 계산 없음). 계산 못 한 줄(p 없음)은 값이 모두 null.
// odd = 이 종목의 기간(첫 산 날 · 마지막 날)이 가장 많은 종목이 쓰는 기간과 다름(화면 요약에서 빠지는 종목)
const DCC_COLS = { dca: "매달 나눠 샀다면", one: "한 번에 샀다면", diff: "차이", low: "가장 낮던 날" };
function dccPack(x, base) {
  const p = x.p;
  return { sym: x.sym, have: x.have, ok: !!p, n: p ? p.n : null, from: p ? p.from : null, to: p ? p.to : null, last: p ? p.last : null, avg: p ? p.avg : null,
    first: p ? p.buys[0].c : null, dca: x.dca, one: x.one, diff: x.diff, low: x.low, lowD: p ? p.dcaLow.d : null, oneLow: p ? p.oneLow.v : null, oneLowD: p ? p.oneLow.d : null,
    odd: !!(p && base && (p.from !== base.from || p.to !== base.to)) };
}
if (typeof module !== "undefined") module.exports = { DCC_COLS, dccRow, dccSort, dccBase, dccCount, dccPack };

if (typeof document !== "undefined" && typeof onShow !== "undefined") (function () {
  const S = { key: "order", dir: -1, n: 12 }, KEY = "cmp-dca-n";
  try { const v = localStorage.getItem(KEY); if (v != null && DCA_SPANS.some(x => String(x[1]) === v)) S.n = +v; } catch (e) { /* 기본 12번 */ }
  const make = (tag, text, cls) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; return x; };
  const $id = id => document.getElementById(id), ymd = d => d.slice(2).replace(/-/g, "/"), tone = v => (Math.abs(v) < 0.05 ? "" : v < 0 ? "down" : "up");
  const usd = v => "$" + v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  function setSpan(n) { if (!DCA_SPANS.some(x => x[1] === n)) return; S.n = n; try { localStorage.setItem(KEY, String(n)); } catch (e) { /* 기억 못 해도 동작 */ } }
  function box() {
    let b = $id("cmpDcaBox");
    if (!b) {
      if (!$id("cmpFoot")) return null;
      b = make("section"); b.id = "cmpDcaBox"; b.setAttribute("aria-label", "매달 나눠 샀다면 견주기");
      const st = make("style"), T = "#cmpDcaTable";
      st.textContent = "#cmpDcaBox{display:flex;flex-direction:column;gap:10px}#cmpDcaBox .dsh{margin:8px 0 -2px;font-size:15px}#cmpDcaSpan{align-self:flex-start}#cmpDcaSpan button{min-height:36px}"
        + T + " th," + T + " td{white-space:nowrap}" + T + " thead th{padding:0;vertical-align:bottom}" + T + " thead th:first-child{width:21%}"
        + T + " thead th button{width:100%;min-height:44px;padding:9px 8px 9px 2px;font-size:11.5px;line-height:1.3;text-align:right;color:var(--soft);white-space:normal}" + T + " thead th:first-child button{text-align:left;padding-left:12px}"
        + T + " thead th button span," + T + " thead th button small{display:block}" + T + " thead th button small{font-size:10.5px;font-weight:400;color:var(--muted)}" + T + " thead th[aria-sort] button span{color:var(--ink);font-weight:600}"
        + T + " tbody th{vertical-align:top}" + T + " tbody th .go{padding:9px 2px 9px 12px}" + T + " td{padding:9px 8px 9px 0;font-size:12.5px;vertical-align:top}" + T + " td.dccb{font-weight:600}" + T + " td small{display:block;font-size:10.5px;font-weight:400;color:var(--muted);line-height:1.35}" + T + " td.soft{color:var(--muted);font-family:var(--body);font-size:12px;white-space:normal}"
        + "@media (max-width:379px){" + T + " tbody th .go{padding-left:8px;gap:4px;font-size:12px}" + T + " thead th:first-child button{padding-left:8px}" + T + " td{padding-right:6px;font-size:11.5px}" + T + " td small{font-size:10px}}";
      b.appendChild(st);
      b.appendChild(make("h2", "매달 나눠 샀다면 (지난 기간)", "dsh"));
      const seg = make("div", null, "seg"); seg.id = "cmpDcaSpan"; seg.setAttribute("role", "group"); seg.setAttribute("aria-label", "나눠 산 횟수");
      DCA_SPANS.forEach(([t, n]) => { const x = make("button", t); x.type = "button"; x.dataset.dccn = String(n); seg.appendChild(x); }); b.appendChild(seg);
      b.appendChild(cmpScopeSeg("cmpDcaScope", "매달 나눠 샀다면"));
      const put = (tag, id, cls) => { const x = make(tag, null, cls); x.id = id; b.appendChild(x); return x; };
      put("p", "cmpDcaSum", "foot").setAttribute("role", "status");
      const t = make("table"); t.id = "cmpDcaTable"; t.setAttribute("aria-label", "종목별 매달 나눠 산 결과와 한 번에 산 결과"); put("div", "cmpDcaWrap", "tbl").appendChild(t);
      put("p", "cmpDcaFoot", "foot");
      b.addEventListener("click", e => {
        const n = e.target.closest("button[data-dccn]"), s = e.target.closest("button[data-dccs]"), o = e.target.closest("button[data-dcco]");
        if (n) { setSpan(+n.dataset.dccn); paint(); }
        else if (s) { const k = s.dataset.dccs; if (k !== "order" && S.key === k) S.dir *= -1; else { S.key = k; S.dir = -1; } paint(); const f = b.querySelector('[data-dccs="' + k + '"]'); if (f) f.focus({ preventScroll: true }); }
        else if (o) openChart(o.dataset.dcco);
      });
    }
    const a = ["cmpKrwBox", "cmpEmBox", "cmpUdBox", "cmpMonBox", "cmpDdBox", "cmpRelBox", "cmp24Box", "cmpFoot"].map($id).find(Boolean);   // 비교 탭 맨 아래
    if (a && b.previousElementSibling !== a) a.after(b);
    return b;
  }
  const give = info => { try { if (typeof cmpExpGive === "function") cmpExpGive("dcc", info); } catch (e) { /* 내보내기만 못 함 */ } };
  const dccSortName = () => (S.key === "order" || !DCC_COLS[S.key] ? "내 순서" : DCC_COLS[S.key] + (S.dir < 0 ? " 높은 순" : " 낮은 순"));
  function paint() {
    if (typeof cmp === "undefined" || !cmp.ready || !box()) return;
    try { cmpScopePaint(); } catch (e) { /* 범위 버튼 글자만 못 맞춤 */ }
    document.querySelectorAll("#cmpDcaSpan button").forEach(x => x.setAttribute("aria-pressed", String(+x.dataset.dccn === S.n)));
    const t = $id("cmpDcaTable"), sum = $id("cmpDcaSum"), wrap = $id("cmpDcaWrap"), foot = $id("cmpDcaFoot"); t.textContent = ""; foot.textContent = ""; wrap.hidden = true;
    const syms = cmpScopeNow(); if (!syms.length) { sum.textContent = cmpScope === "picked" ? CMP_SCOPE_EMPTY : "계산할 수 있는 종목이 없습니다."; give({ rows: [] }); return; }
    const rows = syms.map(s => dccRow(s, dcaPlan(books[s].rows, S.n), dcaBuys(books[s].rows.filter(r => !r.live && r.c > 0)).length)), base = dccBase(rows);
    wrap.hidden = false;
    const hr = make("tr");
    [["order", "종목", ""], ["dca", "매달", "나눠 샀다면"], ["one", "한 번에", "첫날 샀다면"], ["diff", "차이", "나눠 − 한 번"], ["low", "가장 낮던 날", "나눠 / 한 번"]].forEach(h => {
      const th = make("th"), bt = make("button"), on = S.key === h[0] && h[0] !== "order"; th.scope = "col"; bt.type = "button"; bt.dataset.dccs = h[0];
      bt.appendChild(make("span", h[1] + (on ? (S.dir > 0 ? " ▲" : " ▼") : ""))); if (h[2]) bt.appendChild(make("small", h[2]));
      bt.setAttribute("aria-label", h[0] === "order" ? "내 순서로 되돌리기" : h[1] + " " + h[2] + " 순으로 정렬"); if (on) th.setAttribute("aria-sort", S.dir > 0 ? "ascending" : "descending");
      th.appendChild(bt); hr.appendChild(th); });
    t.appendChild(make("thead")).appendChild(hr); const tb = t.appendChild(make("tbody"));
    const sorted = dccSort(rows, S.key, S.dir);
    sorted.forEach(x => {
      const tr = make("tr"), th = make("th"), go = make("button", null, "go"); th.scope = "row"; go.type = "button"; go.dataset.dcco = x.sym;
      const dot = make("i"); dot.style.background = cmpColor(x.sym); go.appendChild(dot); go.appendChild(document.createTextNode(x.sym)); th.appendChild(go); tr.appendChild(th); tb.appendChild(tr);
      if (!x.p) { const td = make("td", "달 첫 거래일이 " + x.have + "번뿐이라 계산 못 함", "soft"); td.colSpan = 4; tr.appendChild(td); return; }
      const cell = (text, small, cls) => { const td = make("td", text, "num " + (cls || "")); if (small) td.appendChild(make("small", small)); tr.appendChild(td); };
      cell(cmpDdPct(x.dca), usd(x.p.avg), "dccb " + tone(x.dca)); cell(cmpDdPct(x.one), usd(x.p.buys[0].c), tone(x.one));
      cell(cmpDdPct(x.diff).replace("%", "%p")); cell(cmpDdPct(x.low), cmpDdPct(x.p.oneLow.v), tone(x.low));
    });
    const isOdd = x => x.p.from !== base.from || x.p.to !== base.to, odd = base ? rows.filter(x => x.p && isOdd(x)) : [];
    if (!base) sum.textContent = "이 횟수로 계산할 수 있는 종목이 없습니다. 더 적은 횟수를 눌러 보세요.";
    else {
      const C = dccCount(rows.filter(x => x.p && !isOdd(x))), part = (l, w) => (l.length ? w + " " + l.length + "개" : "");
      sum.textContent = ymd(base.from) + "부터 " + base.n + "번 나눠 산 쪽이(" + ymd(base.to) + " 종가) 한 번에 산 쪽보다 " + [part(C.up, "높았던 종목"), part(C.down, "낮았던 종목"), part(C.same, "거의 같았던 종목")].filter(Boolean).join(", ") + ". "
        + "가장 낮았던 날의 손실은 " + C.n + "개 중 " + C.shallow + "개에서 나눠 산 쪽이 더 얕았습니다." + (odd.length ? " (기간이 다른 " + odd.map(x => x.sym).join(", ") + " 은(는) 빼고 셈)" : "");
    }
    foot.textContent = (odd.length ? "기간이 다른 종목: " + odd.map(x => x.sym + " " + ymd(x.p.from) + " → " + ymd(x.p.to) + "(" + x.p.n + "번)").join(", ") + ". " : "")
      + "모두 넣은 돈 대비 등락률이며 작은 글씨 금액은 산 가격(나눠 = 평균 단가, 한 번에 = 첫날 종가)입니다. 가장 낮던 날 = 기간 중 종가 기준으로 넣은 돈 대비 가장 낮았던 값(위 = 나눠, 아래 = 한 번에). "
      + "오르기만 한 기간에는 일찍 한 번에 넣은 쪽이, 내렸다가 오른 기간에는 나눠 산 쪽이 높게 나오기 쉬워 횟수를 바꾸면 결과도 달라집니다. 아직 넣지 않은 돈의 이자·수수료·환율·세금·배당은 넣지 않았고 소수점 주식을 살 수 있다고 봤습니다. "
      + "가격: 저장된 확정 일봉 종가(분할 조정, 배당 미반영). 머리글을 누르면 그 값 순으로 줄을 세웁니다(좋고 나쁨의 순위가 아님). 지난 기록을 셈한 것일 뿐 예측이나 매수·매도 추천이 아닙니다.";
    const spn = (DCA_SPANS.find(z => z[1] === S.n) || [String(S.n)])[0];
    give({ scope: cmpScopeName(), sort: dccSortName(), rows: sorted.map(x => dccPack(x, base)),
      dcc: { n: S.n, spanName: spn, min: typeof DCA_MIN !== "undefined" ? DCA_MIN : 3, base: base ? { from: base.from, to: base.to, n: base.n } : null, sum: sum.textContent } });
  }
  const later = () => { if (currentTab === "compare") { try { paint(); } catch (e) { /* 이 표가 실패해도 다른 표는 그대로 둔다 */ } } };
  const prev = onShow.compare; onShow.compare = function () { if (prev) prev(); later(); };
  document.addEventListener("click", e => { if (!e.target.closest) return; const go = e.target.closest("#chartDcaGo");
    if (e.target.closest("[data-cscope],#cmpPick")) setTimeout(later, 0); else if (go) { setSpan(+go.dataset.n); showTab("compare"); cddGoTo("cmpDcaBox"); } }, true);   // 누른 버튼이 다시 그려지며 사라지므로 먼저(capture) 듣는다
  document.addEventListener("books-ready", () => setTimeout(later, 0));
  // 2026-12-28 09:31: 종목 이름을 누를 때 표의 횟수를 차트 칸에도(cmpgo.js CGO_PRE → dcaview.js dcaSetSpan)
  window.dccGoPre = () => { if (typeof window.dcaSetSpan === "function") window.dcaSetSpan(S.n); };
})();
