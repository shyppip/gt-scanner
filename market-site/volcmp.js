// volcmp.js — 비교 탭 "거래량 많았던 날 뒤 움직임" 표 (2026-12-22 개발 작업).
// 관심종목마다 거래량이 직전 20거래일 평균의 2배 이상이었던 날이 몇 번이었는지, 그날 종가에서 N(1·5·20)거래일 뒤까지의 등락 가운데 값을
// 같은 기간 "모든 날"의 N거래일 뒤 가운데 값과 나란히, 그리고 가장 최근 거래량 많았던 날을 한 표로 견준다.
// 계산은 차트 탭 "거래량 많았던 날 뒤 움직임" 칸과 같은 vspTable(volspike.js) — 두 화면 값이 늘 같다. 가격은 저장된 확정 일봉. 커넥터는 부르지 않는다.
// 지난 기록을 센 것일 뿐 — 거래량 많은 날을 신호로 쓰지 않고, 방향·확률·예측·점수·매수·매도 판단을 만들지 않는다. 글자는 textContent 로만 넣는다.
// volspike.js·compare.js(cmpScope*·cmpColor·cddGoTo)·mavcmp.js 다음에 불러온다. vscRow·vscSort·vscCount 는 node 로 테스트할 수 있다.
const VSC_KEYS = ["order", "n", "med", "base", "last"], VSC_KEY = "cmp-vsp-n", VSC_HKEY = "cmp-vsp-h";
// T = vspTable(rows, span, "all") 결과, h = 1·5·20 중 하나
function vscRow(sym, T, h) {
  const H = T.hs.find(x => x.h === h) || null, D = T.days, last = D.length ? D[D.length - 1] : null, R = T.R;
  return { sym, T, H, h, have: R.length, n: D.length, up: D.filter(x => x.dir > 0).length, down: D.filter(x => x.dir < 0).length,
    med: H && H.sp.n ? H.sp.med : null, base: H && H.base.n ? H.base.med : null, gap: H && H.sp.n && H.base.n ? H.sp.med - H.base.med : null,
    lastDay: last, last: last ? Date.parse(last.d + "T00:00:00Z") : null, ago: last ? R.length - 1 - last.i : null, date: R.length ? R[R.length - 1].d : null };
}
// 값으로 줄을 세운다. 값이 없는 줄은 늘 맨 아래, 입력은 바꾸지 않는다. 같은 값이면 내 순서
function vscSort(rows, key, dir) {
  if (key === "order") return rows.slice();
  return rows.map((x, i) => ({ x, i, v: x[key] })).sort((a, b) => (a.v == null) - (b.v == null) || (a.v == null ? 0 : (a.v - b.v) * dir) || a.i - b.i).map(o => o.x);
}
// 화면의 한 자리(0.05%p) 반올림 기준으로 거래량 많은 날 뒤 가운데 값이 모든 날보다 높았던·낮았던·거의 같았던 종목, 겹침 없는 날이 10번 이상인 종목
function vscCount(rows, nmin) {
  const L = rows.filter(x => x.gap != null), s = v => (v >= 0.05 ? 1 : v <= -0.05 ? -1 : 0), pick = q => L.filter(x => s(x.gap) === q).map(x => x.sym);
  return { n: L.length, hi: pick(1), lo: pick(-1), same: pick(0), enough: rows.filter(x => x.H && x.H.apart.n >= (nmin || 10)).map(x => x.sym) };
}
// 2026-12-30 17:31 개발 작업: 표 내보내기(cmpexport.js kind "vsp")에 넘길 줄 — vscRow 결과에서 값만 옮긴다(새 계산 없음). few = 직전 평균을 아직 못 셈
function vscPack(x) {
  const H = x.H, L = x.lastDay, ap = H ? H.apart : null;
  return { sym: x.sym, date: x.date, have: x.have, few: x.have <= VSP_AVG + 1, n: x.n, up: x.up, down: x.down, h: x.h,
    med: x.med, mean: H && H.sp.n ? H.sp.mean : null, spN: H ? H.sp.n : 0, ratio: H && H.sp.n ? H.sp.ratio : null, wait: H ? H.wait : 0,
    allMed: x.base, allN: H ? H.base.n : 0, allRatio: H && H.base.n ? H.base.ratio : null, gap: x.gap,
    apN: ap ? ap.n : 0, apRatio: ap && ap.n ? ap.ratio : null, ci: H && H.ci ? [H.ci[0], H.ci[1]] : null,
    lastD: L ? L.d : null, lastX: L ? L.x : null, lastR: L ? L.r : null, ago: x.ago };
}
if (typeof module !== "undefined") module.exports = { VSC_KEYS, vscRow, vscSort, vscCount, vscPack };

if (typeof document !== "undefined" && typeof onShow !== "undefined") (function () {
  const S = { key: "order", dir: -1, n: 252, h: 5 };
  try { const v = localStorage.getItem(VSC_KEY); if (v != null && VSP_SPANS.some(x => String(x[1]) === v)) S.n = +v; } catch (e) { /* 기본 1년 */ }
  try { const v = localStorage.getItem(VSC_HKEY); if (v != null && VSP_HS.some(x => String(x) === v)) S.h = +v; } catch (e) { /* 기본 5거래일 */ }
  const make = (tag, text, cls) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; return x; };
  const $id = id => document.getElementById(id), ymd = d => d.slice(2).replace(/-/g, "/");
  const pct = v => (v == null ? "–" : (Math.abs(v) < 0.05 ? "" : v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(1) + "%"), tone = v => (v == null || Math.abs(v) < 0.05 ? "" : v < 0 ? "down" : "up");
  const per = r => (r == null ? "–" : Math.round(r * 100) + "%");
  function setSpan(n) { if (!VSP_SPANS.some(x => x[1] === n)) return; S.n = n; try { localStorage.setItem(VSC_KEY, String(n)); } catch (e) { /* 기억 못 해도 동작 */ } }
  function setH(h) { if (!VSP_HS.includes(h)) return; S.h = h; try { localStorage.setItem(VSC_HKEY, String(h)); } catch (e) { /* 기억 못 해도 동작 */ } }
  function box() {
    let b = $id("cmpVspBox");
    if (!b) {
      if (!$id("cmpFoot")) return null;
      b = make("section"); b.id = "cmpVspBox"; b.setAttribute("aria-label", "거래량 많았던 날 뒤 움직임 견주기");
      const st = make("style"), T = "#cmpVspTable";
      st.textContent = "#cmpVspBox{display:flex;flex-direction:column;gap:10px}#cmpVspBox .dsh{margin:8px 0 -2px;font-size:15px}#cmpVspBox .seg{align-self:flex-start}#cmpVspBox .seg button{min-height:36px}#cmpVspBox .vscsegs{display:flex;flex-wrap:wrap;gap:8px}"
        + T + " th," + T + " td{white-space:nowrap}" + T + " thead th{padding:0;vertical-align:bottom}" + T + " thead th:first-child{width:19%}"
        + T + " thead th button{width:100%;min-height:44px;padding:9px 6px 9px 0;font-size:11.5px;line-height:1.3;text-align:right;color:var(--soft);white-space:normal;word-break:keep-all}" + T + " thead th:first-child button{text-align:left;padding-left:12px}"
        + T + " thead th button span," + T + " thead th button small{display:block}" + T + " thead th button small{font-size:10.5px;font-weight:400;color:var(--muted)}" + T + " thead th[aria-sort] button span{color:var(--ink);font-weight:600}"
        + T + " tbody th{vertical-align:top}" + T + " tbody th .go{padding:9px 2px 9px 12px}" + T + " td{padding:9px 6px 9px 0;font-size:12.5px;vertical-align:top}" + T + " td.vscm{font-weight:600}"
        + T + " td small{display:block;font-family:var(--body);font-size:11px;font-weight:400;color:var(--muted);line-height:1.35;white-space:normal;word-break:keep-all}" + T + " td.soft{color:var(--muted);font-family:var(--body);font-size:12px;white-space:normal}"
        + "@media (max-width:379px){" + T + " tbody th .go{padding-left:8px;gap:4px;font-size:12px}" + T + " thead th:first-child button{padding-left:8px}" + T + " td{padding-right:4px;font-size:11.5px}" + T + " td small{font-size:10.5px}" + T + " thead th button{padding-right:4px}}"
        + "@media (min-width:380px) and (max-width:389.98px){" + T + " tbody th .go{padding-left:10px}" + T + " thead th:first-child button{padding-left:10px}" + "}";   // 2026-12-29 03:50: 380~389px 에서 CRWD 단추 글이 첫 칸(19%)보다 1px 넓던 것 — 그 폭에서만 왼쪽 여백 12 → 10px
      b.appendChild(st);
      b.appendChild(make("h2", "거래량 많았던 날 뒤 움직임 (지난 기간)", "dsh"));
      const segs = make("div", null, "vscsegs");
      const seg = (id, label, list, key) => { const g = make("div", null, "seg"); g.id = id; g.setAttribute("role", "group"); g.setAttribute("aria-label", label);
        list.forEach(([t, v]) => { const x = make("button", t); x.type = "button"; x.dataset[key] = String(v); g.appendChild(x); }); segs.appendChild(g); };
      seg("cmpVspSpan", "센 기간", VSP_SPANS, "vscn");
      seg("cmpVspH", "며칠 뒤", VSP_HS.map(h => [h + "일 뒤", h]), "vsch");
      b.appendChild(segs);
      b.appendChild(cmpScopeSeg("cmpVspScope", "거래량 많았던 날 뒤 움직임"));
      const put = (tag, id, cls) => { const x = make(tag, null, cls); x.id = id; b.appendChild(x); return x; };
      put("p", "cmpVspSum", "foot").setAttribute("role", "status");
      const t = make("table"); t.id = "cmpVspTable"; t.setAttribute("aria-label", "종목별 거래량 많았던 날 수와 며칠 뒤 등락, 모든 날과 견주기"); put("div", "cmpVspWrap", "tbl").appendChild(t);
      put("p", "cmpVspFoot", "foot");
      b.addEventListener("click", e => {
        const n = e.target.closest("button[data-vscn]"), hb = e.target.closest("button[data-vsch]"), s = e.target.closest("button[data-vscs]"), o = e.target.closest("button[data-vsco]");
        if (n) { setSpan(+n.dataset.vscn); paint(); }
        else if (hb) { setH(+hb.dataset.vsch); paint(); }
        else if (s) { const k = s.dataset.vscs; if (k !== "order" && S.key === k) S.dir *= -1; else { S.key = k; S.dir = -1; } paint(); const f = b.querySelector('[data-vscs="' + k + '"]'); if (f) f.focus({ preventScroll: true }); }
        else if (o) openChart(o.dataset.vsco);
      });
    }
    const a = ["cmpMavBox", "cmpGapBox", "cmpWkdBox", "cmpStkBox", "cmpDcaBox", "cmpKrwBox", "cmpEmBox", "cmpUdBox", "cmpMonBox", "cmpDdBox", "cmpRelBox", "cmp24Box", "cmpFoot"].map($id).find(Boolean);   // 비교 탭 맨 아래
    if (a && b.previousElementSibling !== a) a.after(b);
    return b;
  }
  // 2026-12-30 17:31: 표 내보내기(cmpexport.js)로 지금 보이는 줄 · 정렬 · 범위를 넘김(없으면 내보내기만 빠짐)
  const give = info => { try { if (typeof cmpExpGive === "function") cmpExpGive("vsp", info); } catch (e) { /* 내보내기만 못 함 */ } };
  const VSC_COLS = { n: "많은 날 몇 번", med: "많은 날 뒤 가운데 값", base: "모든 날 가운데 값", last: "최근 많은 날" };
  const sortName = () => (S.key === "order" || !VSC_COLS[S.key] ? "내 순서" : VSC_COLS[S.key] + (S.key === "last" ? (S.dir < 0 ? " 최근 순" : " 오래된 순") : S.dir < 0 ? " 높은 순" : " 낮은 순"));
  function paint() {
    if (typeof cmp === "undefined" || !cmp.ready || !box()) return;
    try { cmpScopePaint(); } catch (e) { /* 범위 버튼 글자만 못 맞춤 */ }
    document.querySelectorAll("#cmpVspSpan button").forEach(x => x.setAttribute("aria-pressed", String(+x.dataset.vscn === S.n)));
    document.querySelectorAll("#cmpVspH button").forEach(x => x.setAttribute("aria-pressed", String(+x.dataset.vsch === S.h)));
    const t = $id("cmpVspTable"), sum = $id("cmpVspSum"), wrap = $id("cmpVspWrap"), foot = $id("cmpVspFoot"); t.textContent = ""; foot.textContent = ""; wrap.hidden = true;
    const syms = cmpScopeNow(); if (!syms.length) { sum.textContent = cmpScope === "picked" ? CMP_SCOPE_EMPTY : "계산할 수 있는 종목이 없습니다."; give({ rows: [] }); return; }
    const rows = syms.map(s => vscRow(s, vspTable(books[s].rows, S.n, "all"), S.h)), h = S.h, sorted = vscSort(rows, S.key, S.dir);
    wrap.hidden = false;
    const hr = make("tr");
    [["order", "종목", ""], ["n", "많은 날", "몇 번"], ["med", h + "일 뒤", "많은 날 뒤"], ["base", h + "일 뒤", "모든 날"], ["last", "최근", "많은 날"]].forEach(c => {
      const th = make("th"), bt = make("button"), on = S.key === c[0] && c[0] !== "order"; th.scope = "col"; bt.type = "button"; bt.dataset.vscs = c[0];
      bt.appendChild(make("span", c[1] + (on ? (S.dir > 0 ? " ▲" : " ▼") : ""))); if (c[2]) bt.appendChild(make("small", c[2]));
      bt.setAttribute("aria-label", c[0] === "order" ? "내 순서로 되돌리기" : c[1] + " " + c[2] + " 순으로 정렬"); if (on) th.setAttribute("aria-sort", S.dir > 0 ? "ascending" : "descending");
      th.appendChild(bt); hr.appendChild(th); });
    t.appendChild(make("thead")).appendChild(hr); const tb = t.appendChild(make("tbody"));
    sorted.forEach(x => {
      const tr = make("tr"), th = make("th"), go = make("button", null, "go"); th.scope = "row"; go.type = "button"; go.dataset.vsco = x.sym;
      const dot = make("i"); dot.style.background = cmpColor(x.sym); go.appendChild(dot); go.appendChild(document.createTextNode(x.sym)); th.appendChild(go); tr.appendChild(th); tb.appendChild(tr);
      if (x.have <= VSP_AVG + 1) { const td = make("td", "저장 일봉이 " + x.have + "일뿐이라 직전 " + VSP_AVG + "일 평균을 아직 못 셈", "soft"); td.colSpan = 4; tr.appendChild(td); return; }
      if (!x.n) { const td = make("td", "센 기간에 거래량 많았던 날 없음", "soft"); td.colSpan = 4; tr.appendChild(td); return; }
      const cell = (text, small, cls, title) => { const td = make("td", text, "num " + (cls || "")); if (small) td.appendChild(make("small", small)); if (title) td.title = title; tr.appendChild(td); };
      cell(x.n + "번", "오름 " + x.up + " · 내림 " + x.down);
      const H = x.H, ap = H.apart;
      cell(x.med == null ? "아직" : pct(x.med), x.med == null ? "대기 " + H.wait : "오른 " + per(H.sp.ratio) + (ap.n < VSP_NMIN ? " · 표본 부족" : ""), "vscm " + tone(x.med),
        H.sp.n + "번" + (H.wait ? "(대기 " + H.wait + ")" : "") + ", 평균 " + pct(H.sp.mean) + (ap.n >= VSP_NMIN && H.ci ? ", 겹침 없이 " + ap.n + "번 오른 " + per(ap.ratio) + " (95% " + per(H.ci[0]) + "~" + per(H.ci[1]) + ")" : ", 겹침 없는 날 " + ap.n + "번 — 구간 계산 안 함"));
      cell(pct(x.base), "오른 " + per(H.base.ratio), tone(x.base), H.base.n + "번 중");
      const L = x.lastDay; cell(L.x.toFixed(1) + "배", ymd(L.d) + " " + pct(L.r), "", "그날 등락 " + pct(L.r) + ", 그 뒤 " + x.ago + "거래일");
    });
    const C = vscCount(rows, VSP_NMIN), last = rows.map(x => x.date).filter(Boolean).sort().pop(), tot = rows.reduce((s, x) => s + x.n, 0);
    if (!C.n) sum.textContent = "센 기간에 " + h + "거래일 뒤를 셀 수 있는 거래량 많았던 날이 있는 종목이 없습니다.";
    else {
      const part = (l, w) => (l.length ? w + " " + l.length + "개" : "");
      sum.textContent = (S.n ? "최근 1년" : "저장 전체") + " 거래량 많았던 날 모두 " + tot + "번. " + h + "거래일 뒤 가운데 값이 같은 종목의 모든 날보다 "
        + [part(C.hi, "높았던 종목"), part(C.lo, "낮았던 종목"), part(C.same, "거의 같았던 종목")].filter(Boolean).join(", ") + " / " + C.n + "개. "
        + (C.enough.length ? "서로 겹치지 않는 날이 " + VSP_NMIN + "번 이상인 종목은 " + C.enough.length + "개뿐이라" : "어느 종목도 서로 겹치지 않는 날이 " + VSP_NMIN + "번이 안 돼") + " 차이는 우연일 수 있습니다.";
    }
    const odd = rows.filter(x => x.date && last && x.date !== last);
    foot.textContent = (odd.length ? "마지막 거래일이 다른 종목: " + odd.map(x => x.sym + " " + ymd(x.date)).join(", ") + ". " : "")
      + "거래량 많았던 날 = 그날 거래량이 그날을 뺀 직전 20거래일 평균의 2배 이상(차트 거래량의 노란 점, 차트 탭 \"거래량\" 칸과 같은 계산). " + h + "일 뒤 = 그날 종가에서 " + h + "거래일 뒤 종가까지 등락의 가운데 값, 모든 날 = 같은 기간 모든 날의 같은 값(견줄 기준). "
      + "작은 글씨 오른 % = 그 뒤 오른 비율, 표본 부족 = 서로 " + h + "거래일 이상 떨어진 날이 " + VSP_NMIN + "번이 안 됨. 최근 = 가장 최근 거래량 많았던 날의 평소 대비 배수와 그날 등락. 칸을 길게 누르거나 마우스를 올리면 평균·대기·95% 구간. "
      + "가격·거래량: 저장된 확정 일봉(분할 조정, 배당 미반영)" + (last ? " " + ymd(last) + "까지" : "") + ", 1년 = 최근 252거래일. 거래량 많은 날은 몰려 나오고 종목끼리 같이 움직여 서로 독립인 셈이 아닙니다. "
      + "머리글을 누르면 그 값 순으로 줄을 세웁니다(좋고 나쁨의 순위가 아님). 지난 기록을 센 것일 뿐 앞으로의 방향이나 확률이 아니며 매수·매도 추천이 아닙니다.";
    give({ scope: cmpScopeName(), sort: sortName(), rows: sorted.map(vscPack),
      vsp: { span: S.n, spanName: S.n ? "최근 1년" : "저장 전체", h, nmin: VSP_NMIN, avg: VSP_AVG, times: VSP_TIMES, last: last || null, sum: sum.textContent } });
  }
  const later = () => { if (currentTab === "compare") { try { paint(); } catch (e) { /* 이 표가 실패해도 다른 표는 그대로 둔다 */ } } };
  const prev = onShow.compare; onShow.compare = function () { if (prev) prev(); later(); };
  document.addEventListener("click", e => { if (!e.target.closest) return; const go = e.target.closest("#chartVspGo");
    if (e.target.closest("[data-cscope],#cmpPick")) setTimeout(later, 0); else if (go) { setSpan(+go.dataset.n); showTab("compare"); cddGoTo("cmpVspBox"); } }, true);   // 누른 버튼이 다시 그려지며 사라지므로 먼저(capture) 듣는다
  document.addEventListener("books-ready", () => setTimeout(later, 0));
  // 2026-12-28 08:50: cmpgo.js 가 종목 이름을 눌러 차트 칸으로 보내기 직전에 부름 — 이 표의 기간을 짝 칸에도 맞춘다(없으면 맞춤만 빠짐)
  window.vscGoPre = () => { if (typeof window.vspSetSpan === "function") window.vspSetSpan(S.n); };
})();
