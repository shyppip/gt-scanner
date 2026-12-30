// krwcmp.js — 비교 탭 맨 아래 "원화로 보면" 표 (2026-12-22 개발 작업).
// 관심종목마다 같은 기간의 달러 등락률과 원화 기준 등락률, 그 차이(환율 때문에 달라진 폭), 1주가 몇 원인지를 한 표로 견준다.
// 계산은 차트 탭 칸과 같은 krwAlign·krwSplit·krwMerge(krwview.js), 환율은 data/usdkrw.json + 차트 탭 "지금 환율 받기"로 받아 둔 날, 가격은 저장된 확정 일봉. 커넥터는 부르지 않는다.
// 지난 기록과 셈일 뿐이다 — 환율·주가 예측, 환전 시점, 점수, 매수·매도 판단을 만들지 않는다. 글자는 textContent 로만 넣는다.
// krwview.js·compare.js(cmpScope*·cmpDdPct·cddGoTo) 다음에 불러온다. krcRow·krcSort·krcBase·krcFlip·krcWon·krcPack 은 node 로 테스트할 수 있다.
// list = krwAlign 결과(오래된 날이 앞), split = krwSplit(list, n) 결과 또는 null
function krcRow(sym, list, split) {
  const b = list.length ? list[list.length - 1] : null;
  return { sym, days: list.length, last: b ? b.d : null, f: b ? b.f : null, usd: b ? b.c : null, won: b ? b.c * b.f : null, stock: split ? split.stock : null, krw: split ? split.krw : null, diff: split ? split.krw - split.stock : null, r: split };
}
// 값(부호 그대로)으로 줄을 세운다. 값이 없는 줄은 늘 맨 아래, 입력은 바꾸지 않는다
function krcSort(rows, key, dir) {
  if (key === "order") return rows.slice();
  return rows.map((x, i) => ({ x, i, v: x[key] })).sort((a, b) => (a.v == null) - (b.v == null) || (a.v == null ? 0 : (a.v - b.v) * dir) || a.i - b.i).map(o => o.x);
}
// 가장 많은 종목이 쓰는 기간(시작·끝 날짜)과 그 환율. 없으면 null
function krcBase(rows) {
  const n = {}; let best = null;
  rows.forEach(x => { if (!x.r) return; const k = x.r.from + x.r.to; n[k] = (n[k] || 0) + 1; if (!best || n[k] > n[best.from + best.to]) best = x.r; });
  return best;
}
// 화면에 보이는 한 자리 반올림으로도 방향이 갈리는 종목만: 달러로는 오르고 원화로는 내린 것(down), 그 반대(up)
function krcFlip(rows) {
  const s = v => (v >= 0.05 ? 1 : v <= -0.05 ? -1 : 0), L = rows.filter(x => x.r);
  return { down: L.filter(x => s(x.stock) > 0 && s(x.krw) < 0).map(x => x.sym), up: L.filter(x => s(x.stock) < 0 && s(x.krw) > 0).map(x => x.sym) };
}
function krcWon(v) { return v == null ? "–" : v < 99995 ? Math.round(v).toLocaleString("en-US") + "원" : (v / 10000).toFixed(1) + "만원"; }
// 2026-12-30 20:50 개발 작업: 표 내보내기(cmpexport.js kind "krc")에 넘길 줄 — krcRow 결과(krwview.js krwAlign · krwSplit 셈)에서 값만 옮긴다(새 계산 없음).
// ok = 이 기간 등락을 셀 수 있음. odd = 시작 · 끝 날짜가 가장 많은 종목의 기간(base)과 다름. late = 환율 자료가 끝나 그 뒤 시세를 빼고 셈
const KRC_COLS = { stock: "주가(달러)", krw: "원화 기준", diff: "차이(환율 때문)", won: "1주 원화 값" };
function krcPack(x, base, late) {
  const r = x.r, ok = !!r;
  return { sym: x.sym, ok, days: x.days, last: x.last, f: x.f, usd: x.usd, won: x.won, from: ok ? r.from : null, to: ok ? r.to : null,
    stock: ok ? x.stock : null, fx: ok ? r.fx : null, krw: ok ? x.krw : null, diff: ok ? x.diff : null, f0: ok ? r.f0 : null, f1: ok ? r.f1 : null,
    odd: !!(ok && base && (r.from !== base.from || r.to !== base.to)), late: !!late };
}
if (typeof module !== "undefined") module.exports = { krcRow, krcSort, krcBase, krcFlip, krcWon, KRC_COLS, krcPack };

if (typeof document !== "undefined" && typeof onShow !== "undefined") (function () {
  const S = { state: "idle", data: null, key: "order", dir: -1, n: 252 }, KEY = "krwcmp-n";
  try { const v = +localStorage.getItem(KEY); if (KRW_SPANS.some(x => x[1] === v)) S.n = v; } catch (e) { /* 기본 1년 */ }
  const make = (tag, text, cls) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; return x; };
  const $id = id => document.getElementById(id), ymd = d => d.slice(2).replace(/-/g, "/"), tone = v => (v < 0 ? "down" : v > 0 ? "up" : "");
  const rate = v => v.toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + "원", name = n => KRW_SPANS.find(x => x[1] === n)[0];
  function setSpan(n) { if (!KRW_SPANS.some(x => x[1] === n)) return; S.n = n; try { localStorage.setItem(KEY, String(n)); } catch (e) { /* 기억 못 해도 동작 */ } }
  function box() {
    let b = $id("cmpKrwBox");
    if (!b) {
      if (!$id("cmpFoot")) return null;
      b = make("section"); b.id = "cmpKrwBox"; b.setAttribute("aria-label", "원화로 보면 견주기");
      const st = make("style"), T = "#cmpKrwTable";
      st.textContent = "#cmpKrwBox{display:flex;flex-direction:column;gap:10px}#cmpKrwBox .dsh{margin:8px 0 -2px;font-size:15px}#cmpKrwSpan{align-self:flex-start}#cmpKrwSpan button{min-height:36px}#cmpKrwFlip{color:var(--ma5)}#cmpKrwFlip:empty{display:none}"
        + T + " th," + T + " td{white-space:nowrap}" + T + " thead th{padding:0;vertical-align:bottom}" + T + " thead th:first-child{width:21%}"
        + T + " thead th button{width:100%;min-height:44px;padding:9px 8px 9px 2px;font-size:11.5px;line-height:1.3;text-align:right;color:var(--soft);white-space:normal}" + T + " thead th:first-child button{text-align:left;padding-left:12px}"
        + T + " thead th button span," + T + " thead th button small{display:block}" + T + " thead th button small{font-size:10.5px;font-weight:400;color:var(--muted)}" + T + " thead th[aria-sort] button span{color:var(--ink);font-weight:600}"
        + T + " tbody th .go{padding:11px 2px 11px 12px}" + T + " td{padding:11px 8px 11px 0;font-size:12.5px}" + T + " td.krcb{font-weight:600}" + T + " td.soft{color:var(--muted);font-family:var(--body);font-size:12px;white-space:normal}"
        + "@media (max-width:379px){" + T + " tbody th .go{padding-left:8px;gap:4px;font-size:12px}" + T + " thead th:first-child button{padding-left:8px}" + T + " td{padding-right:6px;font-size:11.5px}}";   // 폭 360px 휴대폰에서 티커·"115.3만원"이 칸을 넘지 않게
      b.appendChild(st);
      b.appendChild(make("h2", "원화로 보면 (지난 기간)", "dsh"));
      const seg = make("div", null, "seg"); seg.id = "cmpKrwSpan"; seg.setAttribute("role", "group"); seg.setAttribute("aria-label", "원화로 보면 계산 기간");
      KRW_SPANS.forEach(([t, n]) => { const x = make("button", t); x.type = "button"; x.dataset.krcn = String(n); seg.appendChild(x); }); b.appendChild(seg);
      b.appendChild(cmpScopeSeg("cmpKrwScope", "원화로 보면"));
      const put = (tag, id, cls) => { const x = make(tag, null, cls); x.id = id; b.appendChild(x); return x; };
      put("p", "cmpKrwSum", "foot").setAttribute("role", "status"); put("p", "cmpKrwFlip", "foot");
      const t = make("table"); t.id = "cmpKrwTable"; t.setAttribute("aria-label", "종목별 달러 등락률과 원화 기준 등락률"); put("div", "cmpKrwWrap", "tbl").appendChild(t);
      put("p", "cmpKrwFoot", "foot");
      b.addEventListener("click", e => {
        const n = e.target.closest("button[data-krcn]"), s = e.target.closest("button[data-krcs]"), o = e.target.closest("button[data-krco]");
        if (n) { setSpan(+n.dataset.krcn); paint(); }
        else if (s) { const k = s.dataset.krcs; if (k !== "order" && S.key === k) S.dir *= -1; else { S.key = k; S.dir = -1; } paint(); const f = b.querySelector('[data-krcs="' + k + '"]'); if (f) f.focus({ preventScroll: true }); }
        else if (o) openChart(o.dataset.krco);
      });
    }
    const a = ["cmpEmBox", "cmpUdBox", "cmpMonBox", "cmpDdBox", "cmpRelBox", "cmp24Box", "cmpFoot"].map($id).find(Boolean);   // 비교 탭 맨 아래
    if (a && b.previousElementSibling !== a) a.after(b);
    return b;
  }
  async function load() {
    S.state = "loading";
    try { S.data = await window.krwFxFile(); S.state = "ok"; } catch (e) { S.state = "failed"; }
    if (currentTab === "compare") paint();
  }
  const give = info => { try { if (typeof cmpExpGive === "function") cmpExpGive("krc", info); } catch (e) { /* 내보내기만 못 함 */ } };   // 2026-12-30 20:50: 표 내보내기
  const krcSortName = () => (S.key === "order" || !KRC_COLS[S.key] ? "내 순서" : KRC_COLS[S.key] + (S.dir < 0 ? " 큰 순" : " 작은 순"));
  const none = () => give({ scope: "", sort: "", rows: [], krc: null });
  function paint() {
    if (typeof cmp === "undefined" || !cmp.ready || !box()) return;
    if (S.state === "idle") load();
    try { cmpScopePaint(); } catch (e) { /* 범위 버튼 글자만 못 맞춤 */ }
    document.querySelectorAll("#cmpKrwSpan button").forEach(x => x.setAttribute("aria-pressed", String(+x.dataset.krcn === S.n)));
    const t = $id("cmpKrwTable"), sum = $id("cmpKrwSum"), flip = $id("cmpKrwFlip"), wrap = $id("cmpKrwWrap"), foot = $id("cmpKrwFoot"); t.textContent = ""; foot.textContent = ""; flip.textContent = ""; wrap.hidden = true;
    if (S.state === "loading") { sum.textContent = "환율을 불러오는 중…"; none(); return; }
    if (S.state === "failed") { sum.textContent = "환율 파일(data/usdkrw.json)을 읽지 못했습니다. 페이지를 다시 열어 주세요."; none(); return; }
    const syms = cmpScopeNow(); if (!syms.length) { sum.textContent = cmpScope === "picked" ? CMP_SCOPE_EMPTY : "계산할 수 있는 종목이 없습니다."; none(); return; }
    const fx = window.krwFxRows(S.data), rows = syms.map(s => { const A = krwAlign(books[s].rows, fx); return krcRow(s, A, krwSplit(A, S.n)); }), base = krcBase(rows);
    wrap.hidden = false;
    const hr = make("tr");
    [["order", "종목", ""], ["stock", "주가", "달러"], ["krw", "원화", "기준"], ["diff", "차이", "환율 때문"], ["won", "1주", "원화 값"]].forEach(h => {
      const th = make("th"), bt = make("button"), on = S.key === h[0] && h[0] !== "order"; th.scope = "col"; bt.type = "button"; bt.dataset.krcs = h[0];
      bt.appendChild(make("span", h[1] + (on ? (S.dir > 0 ? " ▲" : " ▼") : ""))); if (h[2]) bt.appendChild(make("small", h[2]));
      bt.setAttribute("aria-label", h[0] === "order" ? "내 순서로 되돌리기" : h[1] + " " + h[2] + " 순으로 정렬"); if (on) th.setAttribute("aria-sort", S.dir > 0 ? "ascending" : "descending");
      th.appendChild(bt); hr.appendChild(th); });
    t.appendChild(make("thead")).appendChild(hr); const tb = t.appendChild(make("tbody"));
    const sorted = krcSort(rows, S.key, S.dir);
    sorted.forEach(x => {
      const tr = make("tr"), th = make("th"), go = make("button", null, "go"); th.scope = "row"; go.type = "button"; go.dataset.krco = x.sym;
      const dot = make("i"); dot.style.background = cmpColor(x.sym); go.appendChild(dot); go.appendChild(document.createTextNode(x.sym)); th.appendChild(go); tr.appendChild(th); tb.appendChild(tr);
      if (x.r) { tr.appendChild(make("td", cmpDdPct(x.stock), "num " + tone(x.stock))); tr.appendChild(make("td", cmpDdPct(x.krw), "num krcb " + tone(x.krw))); tr.appendChild(make("td", cmpDdPct(x.diff).replace("%", "%p"), "num")); }
      else { const td = make("td", x.days ? "시세 " + x.days + "거래일뿐이라 계산 못 함" : "날짜가 맞는 환율 없음", "soft"); td.colSpan = 3; tr.appendChild(td); }
      tr.appendChild(make("td", krcWon(x.won), "num"));
    });
    if (!base) { sum.textContent = name(S.n) + " 등락을 계산할 수 있는 종목이 없습니다. 더 짧은 기간을 눌러 보세요."; }
    else {
      sum.textContent = "최근 " + name(S.n) + "(" + ymd(base.from) + " → " + ymd(base.to) + ") 1달러 " + rate(base.f0) + " → " + rate(base.f1) + ", 환율만 " + cmpDdPct(base.fx) + ". "
        + (Math.abs(base.fx) < 0.05 ? "환율 영향이 거의 없었습니다." : base.fx < 0 ? "달러 값이 내려 원화로 산 사람의 등락률은 달러 등락률보다 낮습니다." : "달러 값이 올라 원화로 산 사람의 등락률은 달러 등락률보다 높습니다.");
      const F = krcFlip(rows); flip.textContent = [F.down.length ? "달러로는 올랐지만 원화로는 내린 종목: " + F.down.join(", ") + "." : "", F.up.length ? "달러로는 내렸지만 원화로는 오른 종목: " + F.up.join(", ") + "." : ""].filter(Boolean).join(" ");
    }
    const odd = base ? rows.filter(x => x.r && (x.r.from !== base.from || x.r.to !== base.to)) : [], late = syms.filter((s, i) => { const L = books[s].rows.filter(r => !r.live).pop(), A = krwAlign(books[s].rows, fx).pop(); return L && A && L.d > A.d; });
    foot.textContent = (odd.length ? "기간이 다른 종목: " + odd.map(x => x.sym + " " + ymd(x.r.from) + " → " + ymd(x.r.to)).join(", ") + ". " : "")
      + (late.length ? "환율 자료가 " + ymd(fx[fx.length - 1][0]) + "까지라 그 뒤 시세는 빼고 계산한 종목: " + late.join(", ") + ". " : "")
      + "원화 기준 = (1 + 주가 등락률) × (1 + 환율 변화) − 1. 차이 = 원화 기준 − 주가(많이 오른 종목일수록 같은 환율에도 %p 차이가 커집니다). 1주 = 마지막 저장 종가 × 그날 환율(지금 가격 아님). 기간은 " + S.n + "거래일 전 종가와 견줌. 환전 수수료·세금·배당은 넣지 않았습니다. "
      + "환율: " + (S.data.source || "출처 미확인") + "(" + (S.data.collected_at_kst || "시각 미확인") + " 한국시간 저장), 가격: 저장된 확정 일봉(분할 조정, 배당 미반영). 머리글을 누르면 그 값 순으로 줄을 세웁니다(좋고 나쁨의 순위가 아님). 지난 기록을 셈한 것일 뿐 환율·주가 예측이나 매수·매도 추천이 아닙니다.";
    const F = base ? krcFlip(rows) : { down: [], up: [] };
    give({ scope: cmpScopeName(), sort: krcSortName(), rows: sorted.map(x => krcPack(x, base, late.includes(x.sym))),
      krc: { n: S.n, spanName: name(S.n), base: base ? { from: base.from, to: base.to, f0: base.f0, f1: base.f1, fx: base.fx } : null, fxLast: fx.length ? fx[fx.length - 1][0] : null,
        fxSource: S.data.source || "", fxAt: S.data.collected_at_kst || "", down: F.down, up: F.up, sum: sum.textContent } });
  }
  const later = () => { if (currentTab === "compare") { try { paint(); } catch (e) { /* 이 표가 실패해도 다른 표는 그대로 둔다 */ } } };
  const prev = onShow.compare; onShow.compare = function () { if (prev) prev(); later(); };
  document.addEventListener("click", e => { if (!e.target.closest) return; const go = e.target.closest("#chartKrwGo");
    if (e.target.closest("[data-cscope],#cmpPick")) setTimeout(later, 0); else if (go) { setSpan(+go.dataset.n); showTab("compare"); cddGoTo("cmpKrwBox"); } }, true);   // 누른 버튼이 다시 그려지며 사라지므로 먼저(capture) 듣는다
  document.addEventListener("books-ready", () => setTimeout(later, 0));
  window.krcGoPre = () => { if (typeof window.krwSetSpan === "function") window.krwSetSpan(S.n); };   // 2026-12-28 10:12: 종목 이름 → 차트 탭 "원화로 보면" 칸을 표의 기간으로(cmpgo.js CGO_PRE)
})();
