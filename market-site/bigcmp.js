// bigcmp.js — 비교 탭 "크게 오른 날 · 내린 날 뒤 견주기" 표 (2026-12-29 13:51 개발 작업).
// 차트 탭 "크게 오른 날 · 내린 날 뒤" 칸(bigmove.js)의 짝. 관심종목마다 하루 등락이 그 종목 평소 흔들림(그날을 뺀 직전 60거래일 하루 등락률 표준편차)의
// 2배 이상 내린 날(또는 오른 날)이 센 기간에 몇 번 있었는지, 그날 종가에서 1 · 5 · 20거래일 뒤 등락의 가운데 값을 같은 종목 "모든 날"과 나란히 한 표로 견준다.
// 계산은 bigmove.js 의 bmvTable · bmvEarnSet 그대로(새 기준 없음) — 차트 탭 칸과 값이 늘 같다. 60일 · 2배는 bigmove.js 의 고정값(BMV_W · BMV_K).
// 실적 발표 날 빼기도 bigmove.js 와 같은 뜻(data/earn_days.json, window.emvDays — 빼기를 고를 때만 받음, 기록 없는 종목 · ETF 는 그대로).
// 가격은 저장된 확정 일봉. 커넥터 · db 는 부르지 않는다. 글자는 textContent 로만 넣는다.
// 지난 기록을 센 것일 뿐 — 신호 · 확률 · 예측 · 점수 · 매수 · 매도 판단을 만들지 않는다. 머리글 정렬은 값 순서일 뿐 순위가 아니다.
// index.html 에서 cmpcdl.js 다음(bigmove.js · rsizone.js · compare.js 보다 뒤)에 불러온다. bgcRow · bgcSort · bgcCount 는 node 로 테스트할 수 있다.
// 종목 이름을 누르면 그 종목 차트 탭의 "크게 오른 날 · 내린 날 뒤" 칸으로 가고(quickfind.js qfGo), 그 칸의 기간 · 쪽 · 발표 날 버튼을 이 표와 같게 눌러 맞춘다(bigmove.js 는 고치지 않음).
// 2026-12-29 15:10: "일봉 · 주봉(끝난 주)" 고르기 — 주봉이면 bigmove.js bmvWkTable(끝난 주만, 직전 26주 흔들림의 2배, 1 · 4주 뒤) 그대로 종목마다 셈(차트 탭 주봉 판과 같은 값).
// 주봉에서는 센 기간 · 실적 발표 날 빼기를 쓰지 않는다(차트 탭 주봉 판과 같음 — 저장된 끝난 주 전체, 발표가 낀 주도 셈). 덜 끝난 마지막 주는 빼고 그렇다고 적는다.
const BGC_KEY = "cmp-bmv-v1", BGC_SORTS = ["order", "z", "cnt", "med", "base"];
// sym, T = bmvTable 결과(일봉, T.R) 또는 bmvWkTable 결과(끝난 주봉, T.W), side "dn"|"up", h = 며칠 뒤(일봉 1 · 5 · 20, 주봉 1 · 4주) → 한 줄
function bgcRow(sym, T, side, h) {
  if (!T || !T.ok) return { sym, T, ok: false, have: T ? T.n : 0, z: null, cnt: null, med: null, base: null, gap: null, date: null };
  const R = T.R || T.W, HL = T.R ? (typeof BMV_HS !== "undefined" ? BMV_HS : [1, 5, 20]) : (typeof BMV_WK_HS !== "undefined" ? BMV_WK_HS : [1, 4]);
  const Q = T[side === "up" ? "up" : "dn"], j = Math.max(0, HL.indexOf(h)), H = Q.hs[j], B = T.base[j], L = R.length - 1;
  return { sym, T, Q, H, B, ok: true, have: R.length, total: T.total, z: T.now.z, r: T.now.r, sd: T.now.sd, cnt: Q.idx.length, cut: Q.cut || 0,
    med: H.sp.n ? H.sp.med : null, base: B.n ? B.med : null, gap: H.sp.n && B.n ? H.sp.med - B.med : null,
    lastDay: Q.last == null ? null : R[Q.last].d, ago: Q.last == null ? null : L - Q.last, date: R[L].d };
}
// 값으로 줄을 세운다. 값이 없는 줄은 늘 맨 아래, 입력은 바꾸지 않는다. 같은 값이면 내 순서
function bgcSort(rows, key, dir) {
  if (key === "order" || BGC_SORTS.indexOf(key) < 0) return rows.slice();
  return rows.map((x, i) => ({ x, i, v: x[key] })).sort((a, b) => (a.v == null) - (b.v == null) || (a.v == null ? 0 : (a.v - b.v) * dir) || a.i - b.i).map(o => o.x);
}
// 화면 한 자리(0.05%p) 반올림 기준으로 그런 날 뒤 가운데 값이 모든 날보다 높았던 · 낮았던 · 거의 같았던 종목, 겹침 없는 날이 nmin 번 이상인 종목,
// 마지막 거래일이 고른 쪽(크게 내린 · 오른 날)인 종목. k = 배수 기준(기본 2)
function bgcCount(rows, side, nmin, k) {
  const K = k || 2, L = rows.filter(x => x.ok && x.gap != null), s = v => (v >= 0.05 ? 1 : v <= -0.05 ? -1 : 0), pick = q => L.filter(x => s(x.gap) === q).map(x => x.sym);
  return { n: L.length, hi: pick(1), lo: pick(-1), same: pick(0), enough: rows.filter(x => x.ok && x.H && x.H.apart.n >= (nmin || 10)).map(x => x.sym),
    now: rows.filter(x => x.ok && x.z != null && (side === "up" ? x.z >= K : x.z <= -K)).map(x => x.sym) };
}
if (typeof module !== "undefined") module.exports = { BGC_SORTS, bgcRow, bgcSort, bgcCount };

if (typeof document !== "undefined" && typeof onShow !== "undefined" && typeof bmvTable === "function" && typeof rszFwd === "function") (function () {
  const SPANS = BMV_SPANS, HS = BMV_HS, S = { key: "order", dir: -1, n: 252, side: "dn", h: 5, ex: "in", tf: "d", wh: 1 };   // tf = "d" 일봉 · "w" 주봉(끝난 주), wh = 주봉일 때 몇 주 뒤
  const WHS = typeof BMV_WK_HS !== "undefined" ? BMV_WK_HS : [1, 4], okWh = h => WHS.indexOf(h) >= 0, wkOK = typeof bmvWkTable === "function";
  const okN = n => SPANS.some(x => x[1] === n), okH = h => HS.indexOf(h) >= 0;
  try { const v = (localStorage.getItem(BGC_KEY) || "").split("|"); if (v[0] !== "" && okN(+v[0])) S.n = +v[0]; if (v[1] === "up" || v[1] === "dn") S.side = v[1]; if (okH(+v[2])) S.h = +v[2]; if (v[3] === "ex") S.ex = "ex"; if (v[4] === "w" && wkOK) S.tf = "w"; if (okWh(+v[5])) S.wh = +v[5]; } catch (e) { /* 기본 1년 · 크게 내린 날 · 5거래일 · 발표 날 포함 */ }
  const save = () => { try { localStorage.setItem(BGC_KEY, S.n + "|" + S.side + "|" + S.h + "|" + S.ex + "|" + S.tf + "|" + S.wh); } catch (e) { /* 기억 못 해도 동작 */ } };
  const make = (tag, text, cls) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; return x; };
  const $id = id => document.getElementById(id), ymd = d => d.slice(2).replace(/-/g, "/");
  const pct = v => (v == null ? "–" : (Math.abs(v) < 0.05 ? "" : v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(1) + "%"), tone = v => (v == null || Math.abs(v) < 0.05 ? "" : v < 0 ? "down" : "up");
  const sg = v => (v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(1), per = r => (r == null ? "–" : Math.round(r * 100) + "%");
  const sideName = (k, wk) => (k === "up" ? "크게 오른 " : "크게 내린 ") + (wk ? "주" : "날");
  const ED = { state: "idle", data: null };   // 실적 발표일 — "발표 날 빼기"를 고를 때만 받는다(bigmove.js 와 같은 파일 · 같은 함수)
  function needEarn() {
    if (ED.state !== "idle") return; if (typeof window.emvDays !== "function") { ED.state = "failed"; return; }
    ED.state = "loading"; window.emvDays().then(j => { ED.data = j; ED.state = "ok"; }, () => { ED.state = "failed"; }).then(() => { try { later(); } catch (e) { /* 다음 그리기에 */ } });
  }
  const earnOf = (s, R) => (ED.state === "ok" && ED.data && ED.data.items && ED.data.items[s] ? bmvEarnSet(ED.data.items[s].days, R) : null);
  function box() {
    let b = $id("cmpBmvBox");
    if (!b) {
      if (!$id("cmpFoot")) return null;
      b = make("section"); b.id = "cmpBmvBox"; b.setAttribute("aria-label", "크게 오른 날 · 내린 날 뒤 견주기");
      const st = make("style"), T = "#cmpBmvTable";
      st.textContent = "#cmpBmvBox{display:flex;flex-direction:column;gap:10px}#cmpBmvBox .dsh{margin:8px 0 -2px;font-size:15px}#cmpBmvBox .seg{align-self:flex-start;flex-wrap:wrap}#cmpBmvBox .seg button{min-height:40px}#cmpBmvBox .bgcsegs{display:flex;flex-wrap:wrap;gap:8px}"
        + T + " th," + T + " td{white-space:nowrap}" + T + " thead th{padding:0;vertical-align:bottom}" + T + " thead th:first-child{width:19%}"
        + T + " thead th button{width:100%;min-height:44px;padding:9px 6px 9px 0;font-size:11.5px;line-height:1.3;text-align:right;color:var(--soft);white-space:normal;word-break:keep-all}" + T + " thead th:first-child button{text-align:left;padding-left:12px}"
        + T + " thead th button span," + T + " thead th button small{display:block}" + T + " thead th button small{font-size:10.5px;font-weight:400;color:var(--muted)}" + T + " thead th[aria-sort] button span{color:var(--ink);font-weight:600}"
        + T + " tbody th{vertical-align:top}" + T + " tbody th .go{padding:9px 2px 9px 12px}" + T + " td{padding:9px 6px 9px 0;font-size:12.5px;vertical-align:top}" + T + " td.bgcm{font-weight:600}"
        + T + " td small{display:block;font-family:var(--body);font-size:11px;font-weight:400;color:var(--muted);line-height:1.35;white-space:normal;word-break:keep-all}" + T + " td.soft{color:var(--muted);font-family:var(--body);font-size:12px;white-space:normal}"
        + T + " tbody tr[data-bgcnow] td.bgcz{color:var(--ink);font-weight:700}"
        + "@media (max-width:379px){" + T + " tbody th .go{padding-left:8px;gap:4px;font-size:12px}" + T + " thead th:first-child button{padding-left:8px}" + T + " td{padding-right:4px;font-size:11.5px}" + T + " td small{font-size:10.5px}" + T + " thead th button{padding-right:4px}}"
        + "@media (min-width:380px) and (max-width:389.98px){" + T + " tbody th .go{padding-left:10px}" + T + " thead th:first-child button{padding-left:10px}}"
        + "@media (min-width:820px) and (max-width:899.98px){" + T + " tbody th .go{padding-left:8px;gap:4px}" + T + " thead th:first-child button{padding-left:8px}}";   // zonecmp.js 12:31 과 같은 까닭(태블릿 폭에서 표가 좁아짐)
      b.appendChild(st);
      b.appendChild(make("h2", "크게 오른 날 · 내린 날 뒤 (지난 기간)", "dsh"));
      const segs = make("div", null, "bgcsegs");
      const seg = (id, label, list, key) => { const g = make("div", null, "seg"); g.id = id; g.setAttribute("role", "group"); g.setAttribute("aria-label", label);
        list.forEach(([t, v]) => { const x = make("button", t); x.type = "button"; x.dataset[key] = String(v); g.appendChild(x); }); segs.appendChild(g); };
      if (wkOK) seg("cmpBmvTf", "일봉 · 주봉", [["일봉", "d"], ["주봉(끝난 주)", "w"]], "bgctf");
      seg("cmpBmvSide", "어느 쪽", [["크게 내린 날", "dn"], ["크게 오른 날", "up"]], "bgcside");
      seg("cmpBmvSpan", "센 기간", SPANS, "bgcn");
      seg("cmpBmvH", "며칠 뒤", HS.map(h => [h + "일 뒤", h]), "bgch");
      if (wkOK) seg("cmpBmvWh", "몇 주 뒤", WHS.map(h => [h + "주 뒤", h]), "bgcwh");
      seg("cmpBmvEx", "실적 발표 날", [["발표 날 포함", "in"], ["발표 날 빼기", "ex"]], "bgcx");
      b.appendChild(segs);
      b.appendChild(cmpScopeSeg("cmpBmvScope", "크게 오른 날 · 내린 날 뒤 견주기"));
      const put = (tag, id, cls) => { const x = make(tag, null, cls); x.id = id; b.appendChild(x); return x; };
      put("p", "cmpBmvSum", "foot").setAttribute("role", "status");
      put("p", "cmpBmvEarn", "foot");
      const t = make("table"); t.id = "cmpBmvTable"; t.setAttribute("aria-label", "종목별 크게 오른 날 · 내린 날 수와 며칠 뒤 등락, 모든 날과 견주기"); put("div", "cmpBmvWrap", "tbl").appendChild(t);
      put("p", "cmpBmvFoot", "foot");
      b.addEventListener("click", e => {
        const tfb = e.target.closest("button[data-bgctf]"), whb = e.target.closest("button[data-bgcwh]"), sd = e.target.closest("button[data-bgcside]"), n = e.target.closest("button[data-bgcn]"), hb = e.target.closest("button[data-bgch]"), xb = e.target.closest("button[data-bgcx]"), s = e.target.closest("button[data-bgcs]"), o = e.target.closest("button[data-bgco]");
        if (tfb && (tfb.dataset.bgctf === "d" || tfb.dataset.bgctf === "w")) { S.tf = tfb.dataset.bgctf; save(); paint(); }
        else if (whb && okWh(+whb.dataset.bgcwh)) { S.wh = +whb.dataset.bgcwh; save(); paint(); }
        else if (sd && (sd.dataset.bgcside === "up" || sd.dataset.bgcside === "dn")) { S.side = sd.dataset.bgcside; save(); paint(); }
        else if (n && okN(+n.dataset.bgcn)) { S.n = +n.dataset.bgcn; save(); paint(); }
        else if (hb && okH(+hb.dataset.bgch)) { S.h = +hb.dataset.bgch; save(); paint(); }
        else if (xb && (xb.dataset.bgcx === "in" || xb.dataset.bgcx === "ex")) { S.ex = xb.dataset.bgcx; save(); paint(); }
        else if (s) { const key = s.dataset.bgcs; if (key !== "order" && S.key === key) S.dir *= -1; else { S.key = key; S.dir = -1; } paint(); const f = b.querySelector('[data-bgcs="' + key + '"]'); if (f) f.focus({ preventScroll: true }); }
        else if (o) toChart(o.dataset.bgco);
      });
    }
    const a = ["cmpCdlBox", "cmpAdxBox", "cmpTgdBox", "cmpAvxBox", "cmpTrlBox", "cmpFoot"].map($id).find(Boolean);   // 비교 탭 맨 아래(캔들 표 다음)
    if (a && b.previousElementSibling !== a) a.after(b);
    return b;
  }
  // 종목 이름 → 그 종목 차트 탭 "크게 오른 날 · 내린 날 뒤" 칸. 칸이 이 종목으로 다시 그려지면(제목 끝 " · 종목") 기간 · 쪽 · 발표 날을 그 칸 단추로 맞춘다(이미 같으면 안 누름).
  // 칸이 늦게 한 번 더 그려져도 맞도록 1.5초 동안 지켜보고, 사람이 화면을 만지거나 3초가 지나면 그만(cmpcdl.js toChart 와 같은 길)
  let goRun = 0;
  function toChart(sym) {
    if (typeof window.qfGo !== "function") { openChart(sym); return; }
    const t0 = Date.now(), me = ++goRun, ev = ["wheel", "touchstart", "keydown", "pointerdown"];
    let okAt = 0; const quit = () => { if (goRun === me) goRun++; }, off = () => ev.forEach(n => removeEventListener(n, quit));
    window.qfGo(sym + ">chart:크게 오른 날 · 내린 날 뒤");
    setTimeout(() => ev.forEach(n => addEventListener(n, quit, { passive: true })), 0);   // 지금 누른 손길은 세지 않는다
    const step = () => {
      if (goRun !== me || Date.now() - t0 > 3000 || okAt && Date.now() - okAt > 1500 || currentTab !== "chart") return off();
      const cb = typeof state !== "undefined" && state.sym === sym ? $id("chartBmv") : null, ttl = cb && cb.firstElementChild;
      if (cb && ttl && (ttl.textContent || "").endsWith(" · " + sym) && cb.querySelector("button[data-bmvn]")) {
        try {   // 누를 때마다 칸이 다시 그려지므로 하나씩, 매번 새로 찾는다
          const press = (k, v) => { const c = $id("chartBmv"), x = c && c.querySelector("button[data-" + k + '="' + v + '"]'); if (x && x.getAttribute("aria-pressed") !== "true") x.click(); };
          if (S.tf === "w") press("bmvs", S.side); else { press("bmvn", S.n); press("bmvs", S.side); press("bmvx", S.ex); }
          if (S.tf === "w") { const wf = $id("chartBmvWf"); if (wf && !wf.open) { wf.open = true; if (!okAt) try { wf.scrollIntoView({ block: "center" }); } catch (e2) { /* 펼치기만 */ } } }   // 주봉으로 보던 중이면 차트 칸의 주봉 판(bigmove.js #chartBmvWf)을 펼친다
        } catch (e) { /* 맞추기만 못 함 — 칸은 열려 있음 */ }
        if (!okAt) okAt = Date.now();
      }
      setTimeout(step, 120);
    };
    setTimeout(step, 0);
  }
  function paint() {
    if (typeof cmp === "undefined" || !cmp.ready || !box()) return;
    try { cmpScopePaint(); } catch (e) { /* 범위 버튼 글자만 못 맞춤 */ }
    document.querySelectorAll("#cmpBmvSide button").forEach(x => x.setAttribute("aria-pressed", String(x.dataset.bgcside === S.side)));
    document.querySelectorAll("#cmpBmvSpan button").forEach(x => x.setAttribute("aria-pressed", String(+x.dataset.bgcn === S.n)));
    document.querySelectorAll("#cmpBmvH button").forEach(x => x.setAttribute("aria-pressed", String(+x.dataset.bgch === S.h)));
    document.querySelectorAll("#cmpBmvEx button").forEach(x => x.setAttribute("aria-pressed", String(x.dataset.bgcx === S.ex)));
    const wk = S.tf === "w" && wkOK, U = wk ? { u: "주", t: "주", bar: "주", last: "마지막 주" } : { u: "일", t: "거래일", bar: "날", last: "마지막 날" };   // 머리글은 좁아 "마지막 주"(끝난 주만 셈은 위 안내 글에)   // 주봉이면 글자의 "일 · 거래일 · 날"을 "주"로
    document.querySelectorAll("#cmpBmvTf button").forEach(x => x.setAttribute("aria-pressed", String(x.dataset.bgctf === (wk ? "w" : "d"))));
    document.querySelectorAll("#cmpBmvSide button").forEach(x => { const t = sideName(x.dataset.bgcside, wk); if (x.textContent !== t) x.textContent = t; });
    document.querySelectorAll("#cmpBmvWh button").forEach(x => x.setAttribute("aria-pressed", String(+x.dataset.bgcwh === S.wh)));
    [["cmpBmvSpan", wk], ["cmpBmvH", wk], ["cmpBmvEx", wk], ["cmpBmvWh", !wk]].forEach(([id, hide]) => { const g = $id(id); if (g) g.hidden = hide; });   // 주봉은 센 기간 · 발표 날 빼기를 쓰지 않음(차트 탭 주봉 판과 같음)
    const t = $id("cmpBmvTable"), sum = $id("cmpBmvSum"), wrap = $id("cmpBmvWrap"), foot = $id("cmpBmvFoot"), en = $id("cmpBmvEarn"); t.textContent = ""; foot.textContent = ""; en.textContent = ""; en.hidden = true; wrap.hidden = true;
    const syms = cmpScopeNow().filter(s => books[s] && books[s].rows); if (!syms.length) { sum.textContent = cmpScope === "picked" ? CMP_SCOPE_EMPTY : "계산할 수 있는 종목이 없습니다."; give(null); return; }
    if (S.ex === "ex" && !wk) needEarn();
    const lab = sideName(S.side, wk), h = wk ? S.wh : S.h, skipped = [], noRec = [];
    const rows = wk ? syms.map(s => bgcRow(s, bmvWkTable(books[s].rows), S.side, h)) : syms.map(s => { const R0 = bmvRows(books[s].rows), E = S.ex === "ex" ? earnOf(s, R0) : null; if (S.ex === "ex" && ED.state === "ok") (E && E.first ? skipped : noRec).push(s);
      const o = bgcRow(s, bmvTable(books[s].rows, S.n, E && E.first ? E.set : null), S.side, h); o.E = E; return o; });
    if (wk) {   // 덜 끝난 마지막 주(이번 주)는 셈에서 뺐다고 적는다
      const cut = rows.filter(x => x.ok && x.T.cut), c0 = cut[0];
      if (cut.length) { en.hidden = false; en.textContent = "아직 덜 끝난 마지막 주" + (c0 ? "(" + ymd(c0.T.cut.d0) + "~" + ymd(c0.T.cut.d) + ", " + c0.T.cut.days + "거래일)" : "") + "는 빼고 끝난 주만 셌습니다" + (cut.length < rows.filter(x => x.ok).length ? ": " + cut.map(x => x.sym).join(" · ") + "." : "(모든 종목)."); }
    } else if (S.ex === "ex") {
      en.hidden = false;
      if (ED.state === "loading" || ED.state === "idle") en.textContent = "실적 발표일 파일을 읽는 중입니다 — 지금 표는 발표 날을 포함한 값입니다.";
      else if (ED.state === "failed") en.textContent = "실적 발표일 파일(data/earn_days.json)을 읽지 못해 발표 날을 빼지 못했습니다 — 아래 표는 발표 날을 포함한 값입니다. 페이지를 다시 열어 주세요.";
      else en.textContent = "실적 발표에 처음 반응한 날(장 마감 뒤 발표는 다음 거래일)을 " + lab + "에서 뺐습니다"
        + (skipped.length ? ": " + rows.filter(x => skipped.indexOf(x.sym) >= 0 && x.ok).map(x => x.sym + " " + x.cut + "일").join(" · ") + " 빠짐." : ".")
        + (noRec.length ? " 발표일 기록이 없어 그대로 센 종목: " + noRec.join(" · ") + "." : "") + " 발표 기록은 종목마다 2025-05 무렵부터라 그 전 발표 날(\"전체\" 기간의 앞부분)은 빼지 못했습니다.";
    }
    wrap.hidden = false;
    const hr = make("tr");
    [["order", "종목", ""], ["z", U.last, "평소의 몇 배"], ["cnt", lab.replace(" " + U.bar, ""), U.bar + " 수"], ["med", h + U.u + " 뒤", "그런 " + U.bar + " 뒤"], ["base", h + U.u + " 뒤", "모든 " + U.bar]].forEach(c => {
      const th = make("th"), bt = make("button"), on = S.key === c[0] && c[0] !== "order"; th.scope = "col"; bt.type = "button"; bt.dataset.bgcs = c[0];
      bt.appendChild(make("span", c[1] + (on ? (S.dir > 0 ? " ▲" : " ▼") : ""))); if (c[2]) bt.appendChild(make("small", c[2]));
      bt.setAttribute("aria-label", c[0] === "order" ? "내 순서로 되돌리기" : c[1] + " " + c[2] + " 순으로 정렬"); if (on) th.setAttribute("aria-sort", S.dir > 0 ? "ascending" : "descending");
      th.appendChild(bt); hr.appendChild(th); });
    t.appendChild(make("thead")).appendChild(hr); const tb = t.appendChild(make("tbody"));
    const sorted = bgcSort(rows, S.key, S.dir);
    sorted.forEach(x => {
      const tr = make("tr"), th = make("th"), go = make("button", null, "go"); th.scope = "row"; go.type = "button"; go.dataset.bgco = x.sym; go.setAttribute("aria-label", x.sym + " 차트 탭 크게 오른 날 · 내린 날 칸에서 보기");
      const dot = make("i"); dot.style.background = cmpColor(x.sym); go.appendChild(dot); go.appendChild(document.createTextNode(x.sym)); th.appendChild(go); tr.appendChild(th); tb.appendChild(tr);
      if (!x.ok) { const td = make("td", wk ? (x.T && x.T.nofn ? "주봉을 만드는 함수(timeframe.js)를 읽지 못해 셀 수 없음" : "끝난 주가 " + x.have + "주뿐이라 평소 흔들림(직전 " + BMV_WK_W + "주)을 셀 수 없음") : "저장 일봉이 " + x.have + "일뿐이라 평소 흔들림(직전 " + BMV_W + "거래일)을 셀 수 없음", "soft"); td.colSpan = 4; tr.appendChild(td); return; }
      const cell = (text, small, cls, title) => { const td = make("td", text, "num " + (cls || "")); if (small) td.appendChild(make("small", small)); if (title) td.title = title; tr.appendChild(td); return td; };
      cell(x.z == null ? "–" : sg(x.z) + "배", pct(x.r) + " · ±" + x.sd.toFixed(1), "bgcz " + tone(x.r), wk ? ymd(x.date) + "에 끝난 주 " + pct(x.r) + ", 평소 흔들림 ±" + x.sd.toFixed(2) + "% (직전 " + BMV_WK_W + "주)" : ymd(x.date) + " 하루 " + pct(x.r) + ", 평소 흔들림 ±" + x.sd.toFixed(2) + "% (직전 " + BMV_W + "거래일)");
      if (x.z != null && (S.side === "up" ? x.z >= BMV_K : x.z <= -BMV_K)) tr.dataset.bgcnow = "1";
      cell(x.cnt + U.u, x.lastDay ? "최근 " + ymd(x.lastDay) : "없음", "", x.total + (wk ? "주(끝난 주) 중" : "거래일 중") + (x.cut ? ", 실적 발표 날 " + x.cut + "일 뺌" : "") + (x.lastDay ? ", 가장 최근 " + ymd(x.lastDay) + (wk ? "에 끝난 주" : "") + " (" + x.ago + U.t + " 전)" : ""));
      const ap = x.H.apart;
      if (x.med == null) cell("–", x.cnt ? "아직 " + h + U.t + " 안 지남" : "", "");
      else cell(pct(x.med), "오른 " + per(x.H.sp.ratio) + (ap.n < BMV_NMIN ? " · 표본 부족" : ""), "bgcm " + tone(x.med),
        x.H.sp.n + "번" + (x.H.wait ? " (대기 " + x.H.wait + ")" : "") + ", 평균 " + pct(x.H.sp.mean) + (ap.n >= BMV_NMIN && x.H.ci ? ", 겹침 없이 " + ap.n + "번 오른 " + per(ap.ratio) + " (95% " + per(x.H.ci[0]) + "~" + per(x.H.ci[1]) + ")" : ", 겹침 없는 날 " + ap.n + "번 — 구간 계산 안 함"));
      cell(pct(x.base), "오른 " + per(x.B.ratio), tone(x.base), x.B.n + "번 중");
    });
    const C = bgcCount(rows, S.side, BMV_NMIN, BMV_K), ok = rows.filter(x => x.ok), last = ok.map(x => x.date).sort().pop(), tot = ok.reduce((s, x) => s + x.cnt, 0);
    if (wk) { paintWk(sorted, C, ok, last, tot, lab, h, sum, foot); return; }
    const part = (l, w) => (l.length ? w + " " + l.length + "개" : ""), sp = (SPANS.find(x => x[1] === S.n) || ["", 0])[0];
    let msg = (S.n ? "최근 " + sp : "저장 전체") + " " + lab + " 모두 " + tot + "일" + (S.ex === "ex" && ED.state === "ok" ? "(실적 발표 날 뺌)" : "") + ". ";
    if (!C.n) msg += h + "거래일 뒤를 셀 수 있는 " + lab + "이 있는 종목이 없습니다.";
    else msg += h + "거래일 뒤 가운데 값이 같은 종목의 모든 날보다 " + [part(C.hi, "높았던 종목"), part(C.lo, "낮았던 종목"), part(C.same, "거의 같았던 종목")].filter(Boolean).join(", ") + " / " + C.n + "개. "
      + (C.enough.length ? "서로 겹치지 않는 날이 " + BMV_NMIN + "번 이상인 종목은 " + C.enough.length + "개뿐이라" : "어느 종목도 서로 겹치지 않는 날이 " + BMV_NMIN + "번이 안 돼") + " 차이는 우연일 수 있습니다.";
    if (C.now.length) msg += " 마지막 거래일이 " + lab + "인 종목: " + C.now.join(" · ") + ".";
    sum.textContent = msg;
    const odd = ok.filter(x => last && x.date !== last), short = ok.filter(x => S.n && x.total < S.n);
    foot.textContent = (odd.length ? "마지막 거래일이 다른 종목: " + odd.map(x => x.sym + " " + ymd(x.date)).join(", ") + ". " : "") + (short.length ? "기록이 1년보다 짧은 종목: " + short.map(x => x.sym + " " + x.total + "거래일").join(", ") + ". " : "")
      + "평소 흔들림 = 그날을 뺀 직전 " + BMV_W + "거래일 하루 등락률의 표준편차, 하루 등락이 그 " + BMV_K + "배 이상이면 크게 오른 · 내린 날(" + BMV_W + "일 · " + BMV_K + "배는 관습값으로 고정, 종목에 맞춰 고른 값 아님). "
      + "마지막 날 = 맨 끝 거래일 하루 등락이 평소 흔들림의 몇 배인지(작은 글씨: 그날 등락 · 평소 흔들림 ±%, 고른 쪽이면 굵게). 날 수 아래 = 그런 날이 가장 최근 있었던 날. "
      + h + "일 뒤 = 그날 종가에서 " + h + "거래일 뒤 종가까지 등락의 가운데 값, 모든 날 = 같은 기간 모든 날의 같은 값(견줄 기준). 작은 글씨 오른 % = 그 뒤 오른 비율, 표본 부족 = 서로 " + h + "거래일 이상 떨어진 날이 " + BMV_NMIN + "번이 안 됨. 칸을 길게 누르거나 마우스를 올리면 평균 · 95% 윌슨 구간. "
      + "크게 움직인 날은 실적 발표 · 시장 전체 급변과 겹쳐 몰려 나오고 종목끼리도 같이 움직여 서로 독립이 아닙니다. 계산은 차트 탭 \"크게 오른 날 · 내린 날 뒤\" 칸과 같습니다. "
      + "가격: 저장된 확정 일봉(분할 조정, 배당 미반영)" + (last ? " " + ymd(last) + "까지" : "") + ", 1년 = 최근 252거래일. 종목 이름을 누르면 그 종목 차트 탭의 같은 칸으로 가고 기간 · 쪽 · 발표 날이 이 표와 같게 맞춰집니다(왼쪽 아래 \"← 비교 탭\"으로 돌아옴). "
      + "머리글을 누르면 그 값 순으로 줄을 세웁니다(좋고 나쁨의 순위가 아님). 지난 기록을 센 것일 뿐 앞으로의 방향이나 확률이 아니며 매수·매도 추천이 아닙니다.";
    give(sorted, C, last, tot, { skipped, noRec, odd: odd.map(x => x.sym + " " + x.date), short: short.map(x => x.sym + " " + x.total) });
  }
  // 주봉(끝난 주) 요약 · 끝 글 — 셈은 위 표와 같다(bgcRow · bgcCount), 글자만 "주"로. 2026-12-29 15:10
  function paintWk(sorted, C, ok, last, tot, lab, h, sum, foot) {
    const part = (l, w) => (l.length ? w + " " + l.length + "개" : "");
    let msg = "저장된 끝난 주 전체 " + lab + " 모두 " + tot + "주. ";
    if (!C.n) msg += h + "주 뒤를 셀 수 있는 " + lab + "가 있는 종목이 없습니다.";
    else msg += h + "주 뒤 가운데 값이 같은 종목의 모든 주보다 " + [part(C.hi, "높았던 종목"), part(C.lo, "낮았던 종목"), part(C.same, "거의 같았던 종목")].filter(Boolean).join(", ") + " / " + C.n + "개. "
      + (C.enough.length ? "서로 겹치지 않는 주가 " + BMV_NMIN + "번 이상인 종목은 " + C.enough.length + "개뿐이라" : "어느 종목도 서로 겹치지 않는 주가 " + BMV_NMIN + "번이 안 돼") + " 차이는 우연일 수 있습니다.";
    if (C.now.length) msg += " 마지막 끝난 주가 " + lab + "인 종목: " + C.now.join(" · ") + ".";
    sum.textContent = msg;
    const odd = ok.filter(x => last && x.date !== last);
    foot.textContent = (odd.length ? "마지막 끝난 주가 다른 종목: " + odd.map(x => x.sym + " " + ymd(x.date)).join(", ") + ". " : "")
      + "주봉 = 월~금 한 주로 묶은 봉, 주 등락 = 전 주 마지막 종가 → 그 주 마지막 종가. 평소 흔들림 = 그 주를 뺀 직전 " + BMV_WK_W + "주 주간 등락률의 표준편차, 그 " + BMV_K + "배 이상이면 크게 오른 · 내린 주(" + BMV_WK_W + "주 · " + BMV_K + "배는 관습값으로 고정, 종목에 맞춰 고른 값 아님). "
      + "마지막 끝난 주 = 맨 끝 끝난 주의 등락이 평소 흔들림의 몇 배인지(작은 글씨: 그 주 등락 · 평소 흔들림 ±%). 주 수 아래 = 그런 주가 가장 최근 끝난 날. "
      + h + "주 뒤 = 그 주 마지막 종가에서 " + h + "주 뒤 마지막 종가까지 등락의 가운데 값, 모든 주 = 저장된 끝난 주 전체의 같은 값(견줄 기준). 표본 부족 = 서로 " + h + "주 이상 떨어진 주가 " + BMV_NMIN + "번이 안 됨. "
      + "주봉은 저장된 끝난 주 전체만 셉니다(1년 · 전체 고르기와 실적 발표 날 빼기는 쓰지 않음 — 발표가 낀 주도 그대로 셈). 계산은 차트 탭 \"크게 오른 날 · 내린 날 뒤\" 칸의 \"주봉으로 보면\"과 같습니다. "
      + "가격: 저장된 확정 일봉(분할 조정, 배당 미반영)을 주로 묶음" + (last ? ", " + ymd(last) + "에 끝난 주까지" : "") + ". 종목 이름을 누르면 그 종목 차트 탭 칸의 주봉 판이 펼쳐집니다. "
      + "머리글을 누르면 그 값 순으로 줄을 세웁니다(좋고 나쁨의 순위가 아님). 지난 기록을 센 것일 뿐 앞으로의 방향이나 확률이 아니며 매수·매도 추천이 아닙니다.";
    const cut = ok.find(x => x.T.cut);
    give(sorted, C, last, tot, { skipped: [], noRec: [], odd: odd.map(x => x.sym + " " + x.date), short: [], wk: true, cutW: cut ? { from: cut.T.cut.d0, to: cut.T.cut.d, days: cut.T.cut.days, syms: ok.filter(x => x.T.cut).map(x => x.sym) } : null });
  }
  // 2026-12-29 14:31 회차: cmpexport.js "큰 등락 표 내보내기"(cmpExpGive("bmv", …))에 넘긴다 — 화면 정렬 · 범위 · 쪽 · 기간 · 며칠 뒤 · 발표 날 그대로, 새 계산 없음(값만 옮겨 담음).
  // 이름이 겹치지 않게(base · kind 는 내보내기 쪽이 다른 뜻으로 씀) allMed · allUp 으로 바꿔 담는다. 내보내기 칸이 실패해도 표는 그대로
  function give(rows, C, last, tot, X) {
    try {
      if (typeof cmpExpGive !== "function") return;
      if (!rows) { cmpExpGive("bmv", { rows: [] }); return; }
      const wk = !!(X && X.wk), h = wk ? S.wh : S.h, u = wk ? "주" : "일", bar = wk ? "주" : "날", sn = sideName(S.side, wk);
      const hd = { z: (wk ? "마지막 끝난 주" : "마지막 날") + " 평소의 몇 배", cnt: sn + " 수", med: h + u + " 뒤 그런 " + bar + " 뒤", base: h + u + " 뒤 모든 " + bar }[S.key];
      const exOn = !wk && S.ex === "ex" && ED.state === "ok";
      cmpExpGive("bmv", { scope: cmpScopeName(), sort: S.key === "order" || !hd ? "내 순서" : hd + (S.dir < 0 ? " 높은 순" : " 낮은 순"),
        rows: rows.map(x => { if (!x.ok) return { sym: x.sym, ok: false, have: x.have };
          const ap = x.H.apart;
          return { sym: x.sym, ok: true, date: x.date, total: x.total, have: x.have, z: x.z, r: x.r, sd: x.sd, cnt: x.cnt, cut: exOn ? x.cut : 0, lastDay: x.lastDay, ago: x.ago,
            med: x.med, mean: x.H.sp.n ? x.H.sp.mean : null, upR: x.H.sp.n ? x.H.sp.ratio : null, spN: x.H.sp.n, wait: x.H.wait || 0,
            allMed: x.base, allUp: x.B.n ? x.B.ratio : null, allN: x.B.n, gap: x.gap, apN: ap.n, apUp: ap.n ? ap.ratio : null, ci: ap.n >= BMV_NMIN && x.H.ci ? x.H.ci.slice() : null,
            now: x.z != null && (S.side === "up" ? x.z >= BMV_K : x.z <= -BMV_K) }; }),
        bmv: { tf: wk ? "w" : "d", cutW: wk ? X.cutW : null, side: S.side, sideName: sn, span: wk ? 0 : S.n, spanName: wk ? "저장된 끝난 주 전체" : S.n ? "최근 " + ((SPANS.find(x => x[1] === S.n) || [""])[0]) : "저장 전체", h, w: wk ? BMV_WK_W : BMV_W, k: BMV_K, nmin: BMV_NMIN,
          ex: wk ? "in" : S.ex, exState: !wk && S.ex === "ex" ? ED.state : "", skipped: exOn ? X.skipped.slice() : [], noRec: exOn ? X.noRec.slice() : [], last: last || null, tot,
          hi: C.hi, lo: C.lo, same: C.same, cn: C.n, enough: C.enough, now: C.now, odd: X.odd, short: X.short } });
    } catch (e) { /* 내보내기 칸만 못 채움 */ }
  }
  const later = () => { if (currentTab === "compare") { try { paint(); } catch (e) { /* 이 표가 실패해도 다른 표는 그대로 둔다 */ } } };
  const prev = onShow.compare; onShow.compare = function () { if (prev) prev(); later(); };
  document.addEventListener("click", e => { if (!e.target.closest) return; const go = e.target.closest("#chartBmvGo"), wgo = e.target.closest("#chartBmvWgo");
    if (e.target.closest("[data-cscope],#cmpPick")) setTimeout(later, 0);
    else if (go) { const n = +go.dataset.n; if (go.dataset.n !== "" && okN(n)) S.n = n; if (go.dataset.s === "up" || go.dataset.s === "dn") S.side = go.dataset.s; if (go.dataset.x === "in" || go.dataset.x === "ex") S.ex = go.dataset.x; S.tf = "d"; save();
      if (typeof showTab === "function") showTab("compare"); if (typeof cddGoTo === "function") cddGoTo("cmpBmvBox"); }
    else if (wgo) { if (wgo.dataset.s === "up" || wgo.dataset.s === "dn") S.side = wgo.dataset.s; if (wkOK) S.tf = "w"; save();   // 차트 탭 주봉 판의 단추(bigmove.js #chartBmvWgo, 2026-12-29 15:31): 같은 쪽 · 주봉(끝난 주)으로 연다. 기간 · 발표 날 · 며칠 뒤 · 몇 주 뒤는 이 표에 저장된 값 그대로(주봉은 기간 · 발표 날을 쓰지 않음)
      if (typeof showTab === "function") showTab("compare"); if (typeof cddGoTo === "function") cddGoTo("cmpBmvBox"); } }, true);   // 차트 탭 칸의 단추(bigmove.js #chartBmvGo): 같은 기간 · 쪽 · 발표 날로 이 표를 연다(며칠 뒤는 이 표에서 고른 값 그대로). 누른 단추가 다시 그려지며 사라지므로 먼저(capture) 듣는다(2026-12-29 14:10)
  document.addEventListener("books-ready", () => setTimeout(later, 0));
})();
