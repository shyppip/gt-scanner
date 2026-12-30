// holdcmp.js — 비교 탭 "들고 있었다면" 표 (2026-12-22 12:51 개발 작업).
// 관심종목마다 저장된 모든 날을 "그날 종가에 산 날"로 놓고 1·3·6개월(21·63·126거래일) 들고 있었을 때의 가운데 값 · 나쁜 쪽/좋은 쪽 10% · 도중 최대 하락 · 같은 날 산 QQQ 보다 높았던 비율을 한 표로 견준다.
// 계산은 차트 탭 칸과 같은 hdvTable(holdview.js) — 두 화면 값이 늘 같다. 가격은 저장된 확정 일봉. 커넥터는 부르지 않는다.
// 지난 기록을 센 것일 뿐 — 확률·예측·점수·매수·매도 판단을 만들지 않는다. 글자는 textContent 로만 넣는다.
// holdview.js·compare.js(cmpScope*·cmpColor·cddGoTo)·hilocmp.js 다음에 불러온다. hdcRow·hdcSort·hdcBase·hdcCount 는 node 로 테스트할 수 있다.
const HDC_KEY = "cmp-hold-h", HDC_BASE = "QQQ";
// T = hdvTable(rows, h, baseRows) 결과. 셀 수 없는 종목은 값이 모두 null
function hdcRow(sym, T) {
  const ok = !!(T && T.ok);
  return { sym, T, ok, med: ok ? T.med : null, q10: ok ? T.q10 : null, dip: ok ? T.dipMed : null, beat: ok && T.base ? T.base.beat : null, from: ok ? T.path[0].d : null, to: ok ? T.path[T.n - 1].e : null };
}
// 값으로 줄을 세운다. 값이 없는 줄은 늘 맨 아래, 입력은 바꾸지 않는다. 같은 값이면 내 순서
function hdcSort(rows, key, dir) {
  if (key === "order") return rows.slice();
  return rows.map((x, i) => ({ x, i, v: x[key] })).sort((a, b) => (a.v == null) - (b.v == null) || (a.v == null ? 0 : (a.v - b.v) * dir) || a.i - b.i).map(o => o.x);
}
// 가장 많은 종목이 쓰는 기간(첫 산 날·마지막 판 날). 같은 수면 먼저 나온 것, 없으면 null
function hdcBase(rows) {
  const n = new Map(); let best = null;
  rows.forEach(x => { if (!x.ok) return; const k = x.from + "|" + x.to; n.set(k, (n.get(k) || 0) + 1); });
  n.forEach((c, k) => { if (!best || c > best.c) best = { c, k }; });
  return best ? { from: best.k.split("|")[0], to: best.k.split("|")[1] } : null;
}
// 기간이 같은 종목끼리만 센다: 가운데 값이 0.05% 이상·이하, 나쁜 쪽 10% 도 0% 위, QQQ 보다 높았던 날이 절반을 넘은 종목. few = 겹치지 않는 기간이 모자란(윌슨 구간 없는) 종목
function hdcCount(rows, base) {
  const L = rows.filter(x => x.ok && base && x.from === base.from && x.to === base.to), Q = L.filter(x => x.beat != null), s = f => f.map(x => x.sym);
  return { n: L.length, up: s(L.filter(x => x.med >= 0.05)), down: s(L.filter(x => x.med <= -0.05)), safe: s(L.filter(x => x.q10 > 0)), qn: Q.length, beat: s(Q.filter(x => x.beat > 0.5)),
    odd: s(rows.filter(x => x.ok && !L.includes(x))), few: s(rows.filter(x => x.ok && !x.T.ci)) };
}
// 2026-12-30 20:31 개발 작업: 표 내보내기(cmpexport.js kind "hdc")에 넘길 줄 — hdcRow 결과(holdview.js hdvTable 셈)에서 값만 옮긴다(새 계산 없음). 셀 수 없는 줄(ok 아님)은 값이 모두 null.
// odd = 첫 산 날 · 마지막 판 날이 가장 많은 종목의 기간(base)과 다름(요약에서 빠짐). isBase = 이 줄이 견줄 기준(QQQ) 자신
const HDC_COLS = { med: "가운데 값", q10: "나쁜 쪽 10%", dip: "도중 하락", beat: HDC_BASE + "보다 높았던 날" };
function hdcPack(x, base) {
  const T = x.T, ok = !!x.ok, B = ok && T.base ? T.base : null;
  return { sym: x.sym, ok, len: T ? T.len : null, n: ok ? T.n : null, from: x.from, to: x.to,
    med: ok ? T.med : null, up: ok ? T.up : null, ratio: ok ? T.ratio : null, apN: ok ? T.apart.n : null, apUp: ok ? T.apart.up : null, ciLo: ok && T.ci ? T.ci[0] : null, ciHi: ok && T.ci ? T.ci[1] : null,
    q10: ok ? T.q10 : null, q90: ok ? T.q90 : null, worstD: ok ? T.worst.d : null, worstR: ok ? T.worst.r : null, bestD: ok ? T.best.d : null, bestR: ok ? T.best.r : null,
    dipMed: ok ? T.dipMed : null, dipWorst: ok ? T.dipWorst.dip : null, dipWorstD: ok ? T.dipWorst.d : null,
    isBase: x.sym === HDC_BASE, beat: B ? B.beat : null, baseMed: B ? B.med : null, baseN: B ? B.n : null,
    odd: !!(ok && base && (x.from !== base.from || x.to !== base.to)) };
}
if (typeof module !== "undefined") module.exports = { hdcRow, hdcSort, hdcBase, hdcCount, HDC_COLS, hdcPack };

if (typeof document !== "undefined" && typeof onShow !== "undefined") (function () {
  const S = { key: "order", dir: -1, h: 63 };
  try { const v = localStorage.getItem(HDC_KEY); if (v != null && HDV_HS.some(x => String(x[1]) === v)) S.h = +v; } catch (e) { /* 기본 3개월 */ }
  const make = (tag, text, cls) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; return x; };
  const $id = id => document.getElementById(id), ymd = d => d.slice(2).replace(/-/g, "/"), per = r => Math.round(r * 100) + "%";
  const pct = v => (Math.abs(v) < 0.05 ? "" : v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(1) + "%", tone = v => (Math.abs(v) < 0.05 ? "" : v < 0 ? "down" : "up");
  function setHold(h) { if (!HDV_HS.some(x => x[1] === h)) return; S.h = h; try { localStorage.setItem(HDC_KEY, String(h)); } catch (e) { /* 기억 못 해도 동작 */ } }
  function box() {
    let b = $id("cmpHoldBox");
    if (!b) {
      if (!$id("cmpFoot")) return null;
      b = make("section"); b.id = "cmpHoldBox"; b.setAttribute("aria-label", "들고 있었다면 견주기");
      const st = make("style"), T = "#cmpHoldTable";
      st.textContent = "#cmpHoldBox{display:flex;flex-direction:column;gap:10px}#cmpHoldBox .dsh{margin:8px 0 -2px;font-size:15px}#cmpHoldH{align-self:flex-start}#cmpHoldH button{min-height:36px}"
        + T + " th," + T + " td{white-space:nowrap}" + T + " thead th{padding:0;vertical-align:bottom}" + T + " thead th:first-child{width:20%}"
        + T + " thead th button{width:100%;min-height:44px;padding:9px 6px 9px 0;font-size:11.5px;line-height:1.3;text-align:right;color:var(--soft);white-space:normal;word-break:keep-all}" + T + " thead th:first-child button{text-align:left;padding-left:12px}"
        + T + " thead th button span," + T + " thead th button small{display:block}" + T + " thead th button small{font-size:10.5px;font-weight:400;color:var(--muted)}" + T + " thead th[aria-sort] button span{color:var(--ink);font-weight:600}"
        + T + " tbody th{vertical-align:top}" + T + " tbody th .go{padding:9px 2px 9px 12px}" + T + " td{padding:9px 6px 9px 0;font-size:12.5px;vertical-align:top}" + T + " td.hdcm{font-weight:600}"
        + T + " td small{display:block;font-family:var(--body);font-size:10.5px;font-weight:400;color:var(--muted);line-height:1.35;white-space:normal;word-break:keep-all}" + T + " td.soft{color:var(--muted);font-family:var(--body);font-size:12px;white-space:normal}"
        + "@media (max-width:379px){" + T + " tbody th .go{padding-left:8px;gap:4px;font-size:12px}" + T + " thead th:first-child button{padding-left:8px}" + T + " td{padding-right:4px;font-size:11.5px}" + T + " td small{font-size:9.5px}" + T + " thead th button{padding-right:4px}}";
      b.appendChild(st);
      b.appendChild(make("h2", "들고 있었다면 (지난 기간)", "dsh"));
      const seg = make("div", null, "seg"); seg.id = "cmpHoldH"; seg.setAttribute("role", "group"); seg.setAttribute("aria-label", "들고 있은 기간");
      HDV_HS.forEach(([t, h]) => { const x = make("button", t); x.type = "button"; x.dataset.hdch = String(h); seg.appendChild(x); }); b.appendChild(seg);
      b.appendChild(cmpScopeSeg("cmpHoldScope", "들고 있었다면"));
      const put = (tag, id, cls) => { const x = make(tag, null, cls); x.id = id; b.appendChild(x); return x; };
      put("p", "cmpHoldSum", "foot").setAttribute("role", "status");
      const t = make("table"); t.id = "cmpHoldTable"; t.setAttribute("aria-label", "종목별로 산 날마다 들고 있었을 때 결과"); put("div", "cmpHoldWrap", "tbl").appendChild(t);
      put("p", "cmpHoldFoot", "foot");
      b.addEventListener("click", e => {
        const h = e.target.closest("button[data-hdch]"), s = e.target.closest("button[data-hdcs]"), o = e.target.closest("button[data-hdco]");
        if (h) { setHold(+h.dataset.hdch); paint(); }
        else if (s) { const k = s.dataset.hdcs; if (k !== "order" && S.key === k) S.dir *= -1; else { S.key = k; S.dir = -1; } paint(); const f = b.querySelector('[data-hdcs="' + k + '"]'); if (f) f.focus({ preventScroll: true }); }
        else if (o) openChart(o.dataset.hdco);
      });
    }
    const a = ["cmpHilBox", "cmpVspBox", "cmpMavBox", "cmpGapBox", "cmpWkdBox", "cmpStkBox", "cmpDcaBox", "cmpKrwBox", "cmpEmBox", "cmpUdBox", "cmpMonBox", "cmpDdBox", "cmpRelBox", "cmp24Box", "cmpFoot"].map($id).find(Boolean);   // 비교 탭 맨 아래
    if (a && b.previousElementSibling !== a) a.after(b);
    return b;
  }
  const give = info => { try { if (typeof cmpExpGive === "function") cmpExpGive("hdc", info); } catch (e) { /* 내보내기만 못 함 */ } };   // 2026-12-30 20:31: 표 내보내기
  const hdcSortName = () => (S.key === "order" || !HDC_COLS[S.key] ? "내 순서" : HDC_COLS[S.key] + (S.dir < 0 ? " 큰 순" : " 작은 순"));
  function paint() {
    if (typeof cmp === "undefined" || !cmp.ready || !box()) return;
    try { cmpScopePaint(); } catch (e) { /* 범위 버튼 글자만 못 맞춤 */ }
    document.querySelectorAll("#cmpHoldH button").forEach(x => x.setAttribute("aria-pressed", String(+x.dataset.hdch === S.h)));
    const t = $id("cmpHoldTable"), sum = $id("cmpHoldSum"), wrap = $id("cmpHoldWrap"), foot = $id("cmpHoldFoot"); t.textContent = ""; foot.textContent = ""; wrap.hidden = true;
    const syms = cmpScopeNow(); if (!syms.length) { sum.textContent = cmpScope === "picked" ? CMP_SCOPE_EMPTY : "계산할 수 있는 종목이 없습니다."; give({ scope: "", sort: "", rows: [], hdc: null }); return; }
    const lab = HDV_HS.find(x => x[1] === S.h)[0], q = books[HDC_BASE] && books[HDC_BASE].rows ? books[HDC_BASE].rows : null;
    const rows = syms.map(s => hdcRow(s, hdvTable(books[s].rows, S.h, s === HDC_BASE ? null : q))), base = hdcBase(rows), C = hdcCount(rows, base);
    wrap.hidden = false;
    const hr = make("tr");
    [["order", "종목", ""], ["med", "가운데 값", lab + " 뒤"], ["q10", "나쁜 쪽", "좋은 쪽 10%"], ["dip", "도중 하락", "가장 컸던 값"], ["beat", HDC_BASE + "보다", "높았던 날"]].forEach(c => {
      const th = make("th"), bt = make("button"), on = S.key === c[0] && c[0] !== "order"; th.scope = "col"; bt.type = "button"; bt.dataset.hdcs = c[0];
      bt.appendChild(make("span", c[1] + (on ? (S.dir > 0 ? " ▲" : " ▼") : ""))); if (c[2]) bt.appendChild(make("small", c[2]));
      bt.setAttribute("aria-label", c[0] === "order" ? "내 순서로 되돌리기" : c[0] === "q10" ? "나쁜 쪽 10% 값 순으로 정렬" : c[0] === "dip" ? "도중 하락 가운데 값 순으로 정렬" : c[1] + " " + c[2] + " 순으로 정렬"); if (on) th.setAttribute("aria-sort", S.dir > 0 ? "ascending" : "descending");
      th.appendChild(bt); hr.appendChild(th); });
    t.appendChild(make("thead")).appendChild(hr); const tb = t.appendChild(make("tbody"));
    const sorted = hdcSort(rows, S.key, S.dir);
    sorted.forEach(x => {
      const tr = make("tr"), th = make("th"), go = make("button", null, "go"), T = x.T; th.scope = "row"; go.type = "button"; go.dataset.hdco = x.sym;
      const dot = make("i"); dot.style.background = cmpColor(x.sym); go.appendChild(dot); go.appendChild(document.createTextNode(x.sym)); th.appendChild(go); tr.appendChild(th); tb.appendChild(tr);
      if (!x.ok) { const td = make("td", "저장 일봉이 " + T.len + "거래일뿐이라 " + lab + " 들고 있은 결과를 아직 셀 수 없음", "soft"); td.colSpan = 4; tr.appendChild(td); return; }
      const cell = (text, small, cls, title) => { const td = make("td", text, "num " + (cls || "")); if (small) td.appendChild(make("small", small)); if (title) td.title = title; tr.appendChild(td); };
      cell(pct(T.med), "오른 " + per(T.ratio), "hdcm " + tone(T.med), "산 날 " + T.n + "일 중 " + T.up + "일, 겹치지 않게 " + T.apart.up + "/" + T.apart.n + "번" + (T.ci ? " (95% " + per(T.ci[0]) + "~" + per(T.ci[1]) + ")" : " — 표본 부족"));
      cell(pct(T.q10), pct(T.q90), tone(T.q10), "가장 나빴던 산 날 " + ymd(T.worst.d) + " " + pct(T.worst.r) + ", 가장 좋았던 산 날 " + ymd(T.best.d) + " " + pct(T.best.r));
      cell(pct(T.dipMed), pct(T.dipWorst.dip), tone(T.dipMed), "가장 깊었던 경우: " + ymd(T.dipWorst.d) + "에 산 날");
      if (x.sym === HDC_BASE) cell("–", "기준", "soft"); else if (!T.base) cell("–", "견줄 값 없음", "soft"); else cell(per(T.base.beat), HDC_BASE + " " + pct(T.base.med), "", "산 날·판 날이 모두 있는 " + T.base.n + "일");
    });
    const list = a => (a.length ? a.length + "개(" + a.join("·") + ")" : "0개");
    if (!base) sum.textContent = lab + " 들고 있은 결과를 셀 수 있는 종목이 없습니다. 더 짧은 기간을 눌러 보세요.";
    else sum.textContent = lab + " 들고 있었을 때 가운데 값이 오른 종목 " + C.up.length + "개, 내린 종목 " + C.down.length + "개 / " + C.n + "개. 산 날이 나쁜 쪽 10%여도 올랐던 종목 " + list(C.safe) + "."
      + (C.qn ? " " + HDC_BASE + "보다 높았던 날이 절반을 넘은 종목 " + C.beat.length + "개 / " + C.qn + "개." : "") + (C.odd.length ? " (기간이 다른 " + C.odd.join("·") + " 은(는) 빼고 셈)" : "")
      + (C.few.length ? " 겹치지 않는 기간이 " + HDV_NMIN + "번이 안 되는 종목이 " + C.few.length + "개라 표본이 부족합니다." : "");
    const odd = rows.filter(x => C.odd.includes(x.sym));
    foot.textContent = (odd.length ? "기간이 다른 종목(그대로 견주면 안 됨): " + odd.map(x => x.sym + " " + ymd(x.from) + " → " + ymd(x.to)).join(", ") + ". " : "")
      + "저장된 날마다 그날 종가에 사서 " + S.h + "거래일(" + lab + ") 뒤 종가까지 들고 있었다고 놓고 센 값입니다(차트 탭 \"보유\" 칸과 같은 계산). 가운데 값 = 산 날의 절반이 이보다 높았던 등락, 작은 글씨 = 올라서 끝난 산 날 비율. "
      + "나쁜 쪽 = 산 날 열에 하나는 이보다 낮았던 값, 작은 글씨 좋은 쪽 = 열에 하나는 이보다 높았던 값. 도중 하락 = 들고 있는 동안 산 가격보다 가장 낮아진 종가의 가운데 값, 작은 글씨 = 가장 컸던 값(산 가격 아래로 안 갔으면 0%). "
      + HDC_BASE + "보다 = 같은 날 " + HDC_BASE + "를 사서 같은 날까지 들고 있은 것보다 높았던 산 날 비율, 작은 글씨 = " + HDC_BASE + "의 가운데 값. "
      + "하루 차이로 산 날끼리는 기간이 거의 겹치고 종목끼리도 같이 움직여 서로 독립인 셈이 아닙니다. 칸을 길게 누르거나 마우스를 올리면 산 날 수·날짜·95% 구간이 보입니다. "
      + "가격: 저장된 확정 일봉 종가(분할 조정, 배당 미반영)" + (base ? " " + ymd(base.from) + " → " + ymd(base.to) : "") + ". 수수료·환율·세금은 넣지 않았습니다. 머리글을 누르면 그 값 순으로 줄을 세웁니다(좋고 나쁨의 순위가 아님). 지난 기록을 센 것일 뿐 앞으로 오를 확률이 아니며 매수·매도 추천이 아닙니다.";
    give({ scope: cmpScopeName(), sort: hdcSortName(), rows: sorted.map(x => hdcPack(x, base)),
      hdc: { h: S.h, lab, base: base || null, q: HDC_BASE, nmin: HDV_NMIN, sum: sum.textContent } });
  }
  const later = () => { if (currentTab === "compare") { try { paint(); } catch (e) { /* 이 표가 실패해도 다른 표는 그대로 둔다 */ } } };
  const prev = onShow.compare; onShow.compare = function () { if (prev) prev(); later(); };
  document.addEventListener("click", e => { if (!e.target.closest) return; const go = e.target.closest("#chartHoldGo");
    if (e.target.closest("[data-cscope],#cmpPick")) setTimeout(later, 0); else if (go) { setHold(+go.dataset.n); showTab("compare"); cddGoTo("cmpHoldBox"); } }, true);   // 누른 버튼이 다시 그려지며 사라지므로 먼저(capture) 듣는다
  document.addEventListener("books-ready", () => setTimeout(later, 0));
  // 2026-12-28 09:31: 종목 이름을 누를 때 표의 보유 기간을 차트 칸에도(cmpgo.js CGO_PRE → holdview.js hdvSetHold)
  window.hdcGoPre = () => { if (typeof window.hdvSetHold === "function") window.hdvSetHold(S.h); };
})();
