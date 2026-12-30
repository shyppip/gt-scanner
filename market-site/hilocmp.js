// hilocmp.js — 비교 탭 "신고가 · 신저가" 표 (2026-12-22 11:50 개발 작업).
// 관심종목마다 마지막 종가가 직전 3개월·1년 최고 종가에서 몇 % 떨어져 있는지, 그동안 신고가·신저가가 몇 번 나왔고 마지막이 언제였는지,
// 신고가(또는 신저가) 날 종가에서 N(1·5·20)거래일 뒤까지 등락의 가운데 값을 같은 종목 "모든 날"의 값과 나란히 한 표로 견준다.
// 계산은 차트 탭 "신고가 · 신저가 뒤 움직임" 칸과 같은 hilTable(hilo.js) — 두 화면 값이 늘 같다. 가격은 저장된 확정 일봉. 커넥터는 부르지 않는다.
// 지난 기록을 센 것일 뿐 — 신고가·신저가를 신호로 쓰지 않고, 방향·확률·예측·점수·매수·매도 판단을 만들지 않는다. 글자는 textContent 로만 넣는다.
// hilo.js(+ volspike.js)·compare.js(cmpScope*·cmpColor·cddGoTo)·volcmp.js 다음에 불러온다. hlcRow·hlcSort·hlcCount 는 node 로 테스트할 수 있다.
const HLC_KEYS = ["order", "fromHi", "cnt", "med", "base"], HLC_NKEY = "cmp-hil-n", HLC_HKEY = "cmp-hil-h", HLC_KKEY = "cmp-hil-k", HLC_NMIN = 10;
const HLC_KINDS = [["신고가 날", 1], ["신저가 날", -1]];
// T = hilTable(rows, n) 결과, h = 1·5·20 중 하나, k = 1(신고가 날) 또는 −1(신저가 날)
function hlcRow(sym, T, h, k) {
  const j = (T.base || []).findIndex(x => x.h === h), P = j < 0 ? null : (k < 0 ? T.lo : T.hi)[j], B = j < 0 ? null : T.base[j];
  const D = T.days || [], mine = D.filter(x => x.k === k), last = mine.length ? mine[mine.length - 1] : null, R = T.R || [], L = R.length - 1, N = T.now;
  return { sym, T, h, k, P, B, have: R.length, ready: !!N && R.length > T.n + 1,
    fromHi: N ? N.fromHi : null, fromLo: N ? N.fromLo : null,
    nHi: D.filter(x => x.k > 0).length, nLo: D.filter(x => x.k < 0).length, cnt: N ? mine.length : null,
    med: P && P.sp.n ? P.sp.med : null, base: B && B.sp.n ? B.sp.med : null, gap: P && P.sp.n && B && B.sp.n ? P.sp.med - B.sp.med : null,
    lastDay: last, ago: last ? L - last.i : null, date: R.length ? R[L].d : null };
}
// 값으로 줄을 세운다. 값이 없는 줄은 늘 맨 아래, 입력은 바꾸지 않는다. 같은 값이면 내 순서
function hlcSort(rows, key, dir) {
  if (key === "order") return rows.slice();
  return rows.map((x, i) => ({ x, i, v: x[key] })).sort((a, b) => (a.v == null) - (b.v == null) || (a.v == null ? 0 : (a.v - b.v) * dir) || a.i - b.i).map(o => o.x);
}
// 화면의 한 자리(0.05%p) 반올림 기준으로 고른 날 뒤 가운데 값이 모든 날보다 높았던·낮았던·거의 같았던 종목, 겹침 없는 날이 nmin 번 이상인 종목,
// 마지막 종가가 기간 최고 종가와 같은(0.05% 안) 종목·최저 종가와 같은 종목
function hlcCount(rows, nmin) {
  const L = rows.filter(x => x.gap != null), s = v => (v >= 0.05 ? 1 : v <= -0.05 ? -1 : 0), pick = q => L.filter(x => s(x.gap) === q).map(x => x.sym);
  return { n: L.length, hi: pick(1), lo: pick(-1), same: pick(0), enough: rows.filter(x => x.P && x.P.apart.n >= (nmin || HLC_NMIN)).map(x => x.sym),
    atHi: rows.filter(x => x.ready && x.fromHi != null && x.fromHi > -0.05).map(x => x.sym), atLo: rows.filter(x => x.ready && x.fromLo != null && x.fromLo < 0.05).map(x => x.sym) };
}
// 2026-12-30 18:50 개발 작업: 표 내보내기(cmpexport.js kind "hlc")에 넘길 줄 — hlcRow 결과에서 값만 옮긴다(새 계산 없음). ready = 직전 N거래일 최고·최저를 셀 수 있음
function hlcPack(x) {
  const T = x.T || {}, N = T.now, P = x.P, B = x.B, ap = P ? P.apart : null, L = x.lastDay;
  return { sym: x.sym, date: x.date, have: x.have, ready: x.ready, h: x.h, k: x.k, total: T.total || 0,
    fromHi: x.fromHi, fromLo: x.fromLo, hi: N ? N.hi : null, hiD: N ? N.hiD : null, lo: N ? N.lo : null, loD: N ? N.loD : null, c: N ? N.c : null,
    nHi: x.nHi, nLo: x.nLo, cnt: x.cnt, lastD: L ? L.d : null, ago: x.ago,
    med: x.med, mean: P && P.sp.n ? P.sp.mean : null, spN: P ? P.sp.n : 0, ratio: P && P.sp.n ? P.sp.ratio : null, wait: P ? P.wait : 0,
    allMed: x.base, allN: B ? B.sp.n : 0, allRatio: B && B.sp.n ? B.sp.ratio : null, gap: x.gap,
    apN: ap ? ap.n : 0, apRatio: ap && ap.n ? ap.ratio : null, ci: P && P.ci ? [P.ci[0], P.ci[1]] : null };
}
if (typeof module !== "undefined") module.exports = { HLC_KEYS, hlcRow, hlcSort, hlcCount, hlcPack };

if (typeof document !== "undefined" && typeof onShow !== "undefined") (function () {
  const S = { key: "order", dir: -1, n: 252, h: 5, k: 1 };
  const load = (key, ok, f) => { try { const v = localStorage.getItem(key); if (v != null && ok(v)) f(+v); } catch (e) { /* 기본값 */ } };
  load(HLC_NKEY, v => HIL_LOOKS.some(x => String(x[1]) === v), v => { S.n = v; });
  load(HLC_HKEY, v => HIL_HS.some(x => String(x) === v), v => { S.h = v; });
  load(HLC_KKEY, v => HLC_KINDS.some(x => String(x[1]) === v), v => { S.k = v; });
  const make = (tag, text, cls) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; return x; };
  const $id = id => document.getElementById(id), ymd = d => d.slice(2).replace(/-/g, "/");
  const pct = v => (v == null ? "–" : (Math.abs(v) < 0.05 ? "" : v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(1) + "%"), tone = v => (v == null || Math.abs(v) < 0.05 ? "" : v < 0 ? "down" : "up");
  const per = r => (r == null ? "–" : Math.round(r * 100) + "%");
  const save = (key, v) => { try { localStorage.setItem(key, String(v)); } catch (e) { /* 기억 못 해도 동작 */ } };
  function setLook(n) { if (!HIL_LOOKS.some(x => x[1] === n)) return; S.n = n; save(HLC_NKEY, n); }
  function box() {
    let b = $id("cmpHilBox");
    if (!b) {
      if (!$id("cmpFoot")) return null;
      b = make("section"); b.id = "cmpHilBox"; b.setAttribute("aria-label", "신고가 · 신저가 견주기");
      const st = make("style"), T = "#cmpHilTable";
      st.textContent = "#cmpHilBox{display:flex;flex-direction:column;gap:10px}#cmpHilBox .dsh{margin:8px 0 -2px;font-size:15px}#cmpHilBox .seg button{min-height:36px}#cmpHilBox .hlcsegs{display:flex;flex-wrap:wrap;gap:8px}"
        + T + " th," + T + " td{white-space:nowrap}" + T + " thead th{padding:0;vertical-align:bottom}" + T + " thead th:first-child{width:19%}"
        + T + " thead th button{width:100%;min-height:44px;padding:9px 6px 9px 0;font-size:11.5px;line-height:1.3;text-align:right;color:var(--soft);white-space:normal;word-break:keep-all}" + T + " thead th:first-child button{text-align:left;padding-left:12px}"
        + T + " thead th button span," + T + " thead th button small{display:block}" + T + " thead th button small{font-size:10.5px;font-weight:400;color:var(--muted)}" + T + " thead th[aria-sort] button span{color:var(--ink);font-weight:600}"
        + T + " tbody th{vertical-align:top}" + T + " tbody th .go{padding:9px 2px 9px 12px}" + T + " td{padding:9px 6px 9px 0;font-size:12.5px;vertical-align:top}" + T + " td.hlcm{font-weight:600}"
        + T + " td small{display:block;font-family:var(--body);font-size:10px;font-weight:400;color:var(--muted);line-height:1.35;white-space:normal;word-break:keep-all}" + T + " td.soft{color:var(--muted);font-family:var(--body);font-size:12px;white-space:normal}"
        + "@media (max-width:379px){" + T + " tbody th .go{padding-left:8px;gap:4px;font-size:12px}" + T + " thead th:first-child button{padding-left:8px}" + T + " td{padding-right:4px;font-size:11.5px}" + T + " td small{font-size:9.5px}" + T + " thead th button{padding-right:4px}}"
        + "@media (min-width:380px) and (max-width:389.98px){" + T + " tbody th .go{padding-left:10px}" + T + " thead th:first-child button{padding-left:10px}" + "}";   // 2026-12-29 03:50: 380~389px 에서 CRWD 단추 글이 첫 칸(19%)보다 1px 넓던 것 — 그 폭에서만 왼쪽 여백 12 → 10px
      b.appendChild(st);
      b.appendChild(make("h2", "신고가 · 신저가 (지난 기간)", "dsh"));
      const segs = make("div", null, "hlcsegs");
      const seg = (id, label, list, key) => { const g = make("div", null, "seg"); g.id = id; g.setAttribute("role", "group"); g.setAttribute("aria-label", label);
        list.forEach(([t, v]) => { const x = make("button", t); x.type = "button"; x.dataset[key] = String(v); g.appendChild(x); }); segs.appendChild(g); };
      seg("cmpHilSpan", "견줄 기간", HIL_LOOKS.map(([t, v]) => [t + " 최고·최저", v]), "hlcn");
      seg("cmpHilKind", "어느 날 뒤", HLC_KINDS, "hlck");
      seg("cmpHilH", "며칠 뒤", HIL_HS.map(h => [h + "일 뒤", h]), "hlch");
      b.appendChild(segs);
      b.appendChild(cmpScopeSeg("cmpHilScope", "신고가 · 신저가"));
      const put = (tag, id, cls) => { const x = make(tag, null, cls); x.id = id; b.appendChild(x); return x; };
      put("p", "cmpHilSum", "foot").setAttribute("role", "status");
      const t = make("table"); t.id = "cmpHilTable"; t.setAttribute("aria-label", "종목별 최고 종가 대비 위치, 신고가·신저가 날 수와 며칠 뒤 등락, 모든 날과 견주기"); put("div", "cmpHilWrap", "tbl").appendChild(t);
      put("p", "cmpHilFoot", "foot");
      b.addEventListener("click", e => {
        const n = e.target.closest("button[data-hlcn]"), hb = e.target.closest("button[data-hlch]"), kb = e.target.closest("button[data-hlck]"), s = e.target.closest("button[data-hlcs]"), o = e.target.closest("button[data-hlco]");
        if (n) { setLook(+n.dataset.hlcn); paint(); }
        else if (hb) { S.h = +hb.dataset.hlch; save(HLC_HKEY, S.h); paint(); }
        else if (kb) { S.k = +kb.dataset.hlck; save(HLC_KKEY, S.k); paint(); }
        else if (s) { const k = s.dataset.hlcs; if (k !== "order" && S.key === k) S.dir *= -1; else { S.key = k; S.dir = -1; } paint(); const f = b.querySelector('[data-hlcs="' + k + '"]'); if (f) f.focus({ preventScroll: true }); }
        else if (o) openChart(o.dataset.hlco);
      });
    }
    const a = ["cmpVspBox", "cmpMavBox", "cmpGapBox", "cmpWkdBox", "cmpStkBox", "cmpDcaBox", "cmpKrwBox", "cmpEmBox", "cmpUdBox", "cmpMonBox", "cmpDdBox", "cmpRelBox", "cmp24Box", "cmpFoot"].map($id).find(Boolean);   // 비교 탭 맨 아래
    if (a && b.previousElementSibling !== a) a.after(b);
    return b;
  }
  // 2026-12-30 18:50: 표 내보내기(cmpexport.js)로 지금 보이는 줄 · 정렬 · 범위를 넘김(없으면 내보내기만 빠짐)
  const give = info => { try { if (typeof cmpExpGive === "function") cmpExpGive("hlc", info); } catch (e) { /* 내보내기만 못 함 */ } };
  const HLC_COLS = { fromHi: "최고 대비", cnt: "몇 번", med: "그날 뒤 가운데 값", base: "모든 날 가운데 값" };
  const hlcSortName = () => (S.key === "order" || !HLC_COLS[S.key] ? "내 순서" : HLC_COLS[S.key] + (S.dir < 0 ? " 높은 순" : " 낮은 순"));
  function paint() {
    if (typeof cmp === "undefined" || !cmp.ready || !box()) return;
    try { cmpScopePaint(); } catch (e) { /* 범위 버튼 글자만 못 맞춤 */ }
    const press = (sel, key, v) => document.querySelectorAll(sel).forEach(x => x.setAttribute("aria-pressed", String(+x.dataset[key] === v)));
    press("#cmpHilSpan button", "hlcn", S.n); press("#cmpHilH button", "hlch", S.h); press("#cmpHilKind button", "hlck", S.k);
    const t = $id("cmpHilTable"), sum = $id("cmpHilSum"), wrap = $id("cmpHilWrap"), foot = $id("cmpHilFoot"); t.textContent = ""; foot.textContent = ""; wrap.hidden = true;
    const syms = cmpScopeNow(); if (!syms.length) { sum.textContent = cmpScope === "picked" ? CMP_SCOPE_EMPTY : "계산할 수 있는 종목이 없습니다."; give({ rows: [] }); return; }
    const lab = HIL_LOOKS.find(x => x[1] === S.n)[0], kw = S.k > 0 ? "신고가" : "신저가", h = S.h;
    const rows = syms.map(s => hlcRow(s, hilTable(books[s].rows, S.n), h, S.k));
    wrap.hidden = false;
    const hr = make("tr");
    [["order", "종목", ""], ["fromHi", "최고 대비", lab + " 종가"], ["cnt", kw, "몇 번"], ["med", h + "일 뒤", kw + " 날 뒤"], ["base", h + "일 뒤", "모든 날"]].forEach(c => {
      const th = make("th"), bt = make("button"), on = S.key === c[0] && c[0] !== "order"; th.scope = "col"; bt.type = "button"; bt.dataset.hlcs = c[0];
      bt.appendChild(make("span", c[1] + (on ? (S.dir > 0 ? " ▲" : " ▼") : ""))); if (c[2]) bt.appendChild(make("small", c[2]));
      bt.setAttribute("aria-label", c[0] === "order" ? "내 순서로 되돌리기" : c[1] + " " + c[2] + " 순으로 정렬"); if (on) th.setAttribute("aria-sort", S.dir > 0 ? "ascending" : "descending");
      th.appendChild(bt); hr.appendChild(th); });
    t.appendChild(make("thead")).appendChild(hr); const tb = t.appendChild(make("tbody"));
    const sorted = hlcSort(rows, S.key, S.dir);
    sorted.forEach(x => {
      const tr = make("tr"), th = make("th"), go = make("button", null, "go"); th.scope = "row"; go.type = "button"; go.dataset.hlco = x.sym;
      const dot = make("i"); dot.style.background = cmpColor(x.sym); go.appendChild(dot); go.appendChild(document.createTextNode(x.sym)); th.appendChild(go); tr.appendChild(th); tb.appendChild(tr);
      if (!x.ready) { const td = make("td", "저장 일봉이 " + x.have + "거래일뿐이라 직전 " + S.n + "거래일(" + lab + ") 최고·최저 종가를 아직 셀 수 없음", "soft"); td.colSpan = 4; tr.appendChild(td); return; }
      const cell = (text, small, cls, title) => { const td = make("td", text, "num " + (cls || "")); if (small) td.appendChild(make("small", small)); if (title) td.title = title; tr.appendChild(td); };
      const N = x.T.now;
      cell(pct(x.fromHi), "최저 대비 " + pct(x.fromLo), tone(x.fromHi), "최고 $" + N.hi.toFixed(2) + " (" + ymd(N.hiD) + "), 최저 $" + N.lo.toFixed(2) + " (" + ymd(N.loD) + "), 마지막 $" + N.c.toFixed(2));
      const Ld = x.lastDay;
      cell(x.cnt + "번", Ld ? "마지막 " + ymd(Ld.d) + (x.ago ? "" : " (마지막 날)") : "센 기간에 없음", "", "신고가 " + x.nHi + "번 · 신저가 " + x.nLo + "번 / 센 " + x.T.total + "거래일" + (Ld ? ", 마지막 " + kw + " " + x.ago + "거래일 전" : ""));
      const P = x.P, ap = P.apart;
      if (!x.cnt) cell("–", "없음", "soft");
      else cell(x.med == null ? "아직" : pct(x.med), x.med == null ? "대기 " + P.wait : "오른 " + per(P.sp.ratio) + (ap.n < HLC_NMIN ? " · 표본 부족" : ""), "hlcm " + tone(x.med),
        P.sp.n + "번" + (P.wait ? "(대기 " + P.wait + ")" : "") + ", 평균 " + pct(P.sp.mean) + (ap.n >= HLC_NMIN && P.ci ? ", 겹침 없이 " + ap.n + "번 오른 " + per(ap.ratio) + " (95% " + per(P.ci[0]) + "~" + per(P.ci[1]) + ")" : ", 겹침 없는 날 " + ap.n + "번 — 구간 계산 안 함"));
      cell(pct(x.base), "오른 " + per(x.B.sp.ratio), tone(x.base), x.B.sp.n + "번 중");
    });
    const C = hlcCount(rows, HLC_NMIN), last = rows.map(x => x.date).filter(Boolean).sort().pop(), tot = rows.reduce((s, x) => s + (x.cnt || 0), 0), ok = rows.filter(x => x.ready).length;
    const part = (l, w) => (l.length ? w + " " + l.length + "개" : "");
    let msg = lab + " 최고 종가에 마지막 종가가 닿아 있는 종목 " + C.atHi.length + "개" + (C.atHi.length ? "(" + C.atHi.join("·") + ")" : "") + ", 최저 종가에 닿아 있는 종목 " + C.atLo.length + "개" + (C.atLo.length ? "(" + C.atLo.join("·") + ")" : "") + " / " + ok + "개. ";
    if (!C.n) msg += "센 기간에 " + h + "거래일 뒤를 셀 수 있는 " + kw + " 날이 있는 종목이 없습니다.";
    else msg += kw + " 날 모두 " + tot + "번. " + h + "거래일 뒤 가운데 값이 같은 종목의 모든 날보다 "
      + [part(C.hi, "높았던 종목"), part(C.lo, "낮았던 종목"), part(C.same, "거의 같았던 종목")].filter(Boolean).join(", ") + " / " + C.n + "개. "
      + (C.enough.length ? "서로 겹치지 않는 날이 " + HLC_NMIN + "번 이상인 종목은 " + C.enough.length + "개뿐이라" : "어느 종목도 서로 겹치지 않는 날이 " + HLC_NMIN + "번이 안 돼") + " 차이는 우연일 수 있습니다.";
    sum.textContent = msg;
    const odd = rows.filter(x => x.date && last && x.date !== last);
    foot.textContent = (odd.length ? "마지막 거래일이 다른 종목: " + odd.map(x => x.sym + " " + ymd(x.date)).join(", ") + ". " : "")
      + "최고 대비 = 마지막 종가가 최근 " + S.n + "거래일(" + lab + ", 마지막 날 포함) 가장 높은 종가에서 몇 % 아래인지(작은 글씨 = 가장 낮은 종가에서 몇 % 위). "
      + "신고가 = 그날 종가가 그날을 뺀 직전 " + S.n + "거래일의 가장 높은 종가보다 높았던 날, 신저가 = 가장 낮은 종가보다 낮았던 날(장중 고가·저가가 아니라 종가 기준, 차트 탭 \"신고가\" 칸과 같은 계산). "
      + h + "일 뒤 = 그날 종가에서 " + h + "거래일 뒤 종가까지 등락의 가운데 값, 모든 날 = 직전 " + S.n + "거래일이 모인 뒤 모든 날의 같은 값(견줄 기준). 작은 글씨 오른 % = 그 뒤 오른 비율, 표본 부족 = 서로 " + h + "거래일 이상 떨어진 날이 " + HLC_NMIN + "번이 안 됨. "
      + "칸을 길게 누르거나 마우스를 올리면 최고·최저 가격과 날짜, 평균·대기·95% 구간. 가격: 저장된 확정 일봉(분할 조정, 배당 미반영)" + (last ? " " + ymd(last) + "까지" : "") + ". "
      + "신고가·신저가는 몰려 나오고 종목끼리 같이 움직여 서로 독립인 셈이 아닙니다. 머리글을 누르면 그 값 순으로 줄을 세웁니다(좋고 나쁨의 순위가 아님). 지난 기록을 센 것일 뿐 앞으로의 방향이나 확률이 아니며 매수·매도 추천이 아닙니다.";
    give({ scope: cmpScopeName(), sort: hlcSortName(), rows: sorted.map(hlcPack),
      hlc: { span: S.n, spanName: lab, h, k: S.k, kw, nmin: HLC_NMIN, last: last || null, sum: sum.textContent } });
  }
  const later = () => { if (currentTab === "compare") { try { paint(); } catch (e) { /* 이 표가 실패해도 다른 표는 그대로 둔다 */ } } };
  const prev = onShow.compare; onShow.compare = function () { if (prev) prev(); later(); };
  document.addEventListener("click", e => { if (!e.target.closest) return; const go = e.target.closest("#chartHilGo");
    if (e.target.closest("[data-cscope],#cmpPick")) setTimeout(later, 0); else if (go) { setLook(+go.dataset.n); showTab("compare"); cddGoTo("cmpHilBox"); } }, true);   // 누른 버튼이 다시 그려지며 사라지므로 먼저(capture) 듣는다
  document.addEventListener("books-ready", () => setTimeout(later, 0));
  // 2026-12-28 08:50: cmpgo.js 가 종목 이름을 눌러 차트 칸으로 보내기 직전에 부름 — 이 표의 기간을 짝 칸에도 맞춘다(없으면 맞춤만 빠짐)
  window.hlcGoPre = () => { if (typeof window.hilSetLook === "function") window.hilSetLook(S.n); };
})();
