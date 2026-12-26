// trailcmp.js — 비교 탭 "고점에서 떨어지면 팔았다면" 표 (2026-12-25 개발 작업).
// 관심종목마다 같은 규칙(산 뒤 가장 높았던 종가에서 N% 떨어지면 팔기)을 지난 저장 일봉에 대 본 결과를 한 표로 나란히 놓는다. 두 보기가 있다:
//   "지난 기록" — 팔았다면 · 그대로 들었다면(가운데 값과 가장 나빴던 때), 팔린 날 비율, 내림을 피한 날 · 오름을 놓친 날.
//   "지금 대 보면" — 최근 고점(종가) · 거기서 N% 아래 가격 · 마지막 종가가 고점에서 얼마나 내려왔는지.
//   "내가 산 날부터"(2026-12-25 13시) — 산 기록이 있는 종목만, 지금 들고 있는 것을 처음 산 날부터의 고점으로 본 자리와 평균 단가(trailview.js trlHold · trlMine). 기간 단추는 쓰지 않아 감춘다.
//   "지금 대 보면" · "내가 산 날부터"는 견줄 가격을 "마지막 종가" · "지금 가격"에서 고른다(2026-12-25 13시 20분, trailview.js trlLiveOf). 지금 가격은 watchnow.js 가 받는다 — 이 표를 지금 가격으로 보는 동안만 1분마다(window.cddWantNow 를 감쌈). 기억하지 않는다.
//   "내가 산 날부터"에도 폭이 그 종목 하루 폭의 몇 배인지를 붙인다(2026-12-25 14시 30분, trlWide — 늘 마지막 저장 종가 기준).
// 셈은 차트 탭 "고점에서 떨어지면 팔았다면" 칸과 같은 함수(trailview.js trlCalc · trlNow · trlPick) — 여기서 따로 셈하지 않는다.
// 고른 폭 · 기간은 차트 탭 칸과 함께 쓴다(localStorage "chart-trail", 백업은 mybackup.js BAK_PICKS 에 이미 있음).
// "지난 기록"에는 결과 순으로 줄 세우기를 두지 않는다(종목 순위처럼 보이지 않게 — 고정 규칙 8). 늘 내 순서다. 저장 기간이 다른 종목은 노란 글로 알린다.
// 2026-12-25 18시 40분: 그린 줄을 고른 보기 그대로 cmpexport.js 의 "따라 팔기 표 내보내기"(kind "trl")로 넘긴다(give). 표를 못 그리면 give(null) 로 단추를 숨긴다.
// 확률 · 점수 · 손절가 권유 · 매수 · 매도 판단을 만들지 않는다. 저장된 확정 일봉만 쓰고 커넥터 · db 를 부르지 않는다. 글자는 textContent 로만 넣는다.
// trailview.js · compare.js(cmpScope* · cmpColor · cddGoTo) · flipcmp.js 다음에 불러온다. trcRow · trcSum 은 node 로 테스트할 수 있다(trlCalc · trlNow 가 전역에 있어야 한다).
const TRC_KEY = "chart-trail";
// 종목 하나 → {sym, T: trlCalc 결과, N: trlNow 결과 | null, X: trlWide 결과 | null(폭이 하루 폭의 몇 배인지), d 마지막 날, last 종가, gap 고점에서 마지막 종가까지 %, room 마지막 종가에서 파는 가격까지 %(0 이상이면 이미 그 아래)}
function trcRow(sym, rows, w, h) {
  const R = rchRows(rows), end = R[R.length - 1] || null, N = end ? trlNow(R, h, w) : null;
  return { sym, T: trlCalc(rows, w, h), N, d: end ? end.d : null, last: end ? end.c : null, X: end ? trlWide(R, h) : null, gap: N ? (end.c / N.top - 1) * 100 : null, room: N ? (N.line / end.c - 1) * 100 : null };
}
// 요약: 가장 늦은 마지막 날(day), 셀 수 있는 종목(ok) · 없는 종목(few), 가장 흔한 시작일(from)과 다른 종목(odd), 마지막 날이 다른 종목(late),
// 가운데 값이 규칙 쪽이 높은 · 그대로가 높은 · 같은 종목 수, 겹치지 않는 기간이 모자란 종목(thin), 마지막 종가가 이미 파는 가격 이하인 종목(below)
function trcSum(L) {
  const ok = L.filter(r => r.T.ok), S = L.filter(r => r.N), day = S.map(r => r.d).sort().pop() || null, cnt = {}; ok.forEach(r => { cnt[r.T.from] = (cnt[r.T.from] || 0) + 1; });
  const from = Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a] || (a < b ? -1 : 1))[0] || null, dif = r => r.T.rule.med - r.T.hold.med, names = A => A.map(r => r.sym);
  return { day, from, ok: names(ok), few: names(L.filter(r => !r.T.ok)), odd: ok.filter(r => r.T.from !== from).map(r => ({ sym: r.sym, from: r.T.from })), late: S.filter(r => r.d !== day).map(r => ({ sym: r.sym, d: r.d })),
    more: names(ok.filter(r => dif(r) >= 0.05)), less: names(ok.filter(r => dif(r) <= -0.05)), same: names(ok.filter(r => Math.abs(dif(r)) < 0.05)), thin: names(ok.filter(r => !r.T.apart.ci)), below: names(S.filter(r => r.d === day && r.last <= r.N.line)) };
}
if (typeof module !== "undefined") module.exports = { TRC_KEY, trcRow, trcSum };

if (typeof document !== "undefined" && typeof onShow !== "undefined") (function () {
  let now = false, own = false, lv = false, lvKey = ""; const memo = {};
  const make = (tag, text, cls) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; return x; };
  const $id = id => document.getElementById(id), usd = v => "$" + v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }), ymd = d => d.slice(2).replace(/-/g, "/"), per = r => Math.round(r * 100) + "%", DN = w => "\u2212" + w + "%";
  const pct = v => { const t = Math.abs(v).toFixed(1); return (t === "0.0" ? "" : v > 0 ? "+" : "\u2212") + t + "%"; }, tone = v => (Math.abs(v) < 0.05 ? "" : v > 0 ? "up" : "down");
  const pick = () => { try { return trlPick(localStorage.getItem(TRC_KEY)); } catch (e) { return pick.v || trlPick(null); } };
  function save(P) { pick.v = P; try { localStorage.setItem(TRC_KEY, P.w + "|" + P.h); } catch (e) { return; } dispatchEvent(new StorageEvent("storage", { key: TRC_KEY })); }   // 차트 탭 칸(trailview.js)도 같은 값으로 다시 그린다
  function box() {
    let b = $id("cmpTrlBox");
    if (!b) {
      if (!$id("cmpFoot")) return null;
      b = make("section"); b.id = "cmpTrlBox"; b.setAttribute("aria-label", "고점에서 떨어지면 팔았다면 견주기");
      const st = make("style"), T = "#cmpTrlTable";
      st.textContent = "#cmpTrlBox{display:flex;flex-direction:column;gap:10px}#cmpTrlBox .dsh{margin:8px 0 -2px;font-size:15px}#cmpTrlBox .trl{margin:0 0 -4px;font-size:13px;color:var(--soft)}#cmpTrlBox .trg{align-self:flex-start;max-width:100%}#cmpTrlBox .trg button{min-height:40px;padding:6px 12px}#cmpTrlNow{display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px;font-size:13px;color:var(--soft)}#cmpTrlNow[hidden]{display:none}#cmpTrlNow span{flex:1 1 180px;min-width:0;overflow-wrap:anywhere}#cmpTrlNow span.warn{color:var(--ma5)}#cmpTrlNow button{min-height:40px}"
        + "#view-compare.ui2col>#cmpTrlBox{grid-column:1/-1;grid-row:53}"   // 넓은 화면 2단: "바뀔 값"(flipcmp.js 52번째 줄) 아래 가로 전체
        + T + "{table-layout:fixed;width:100%}" + T + " thead th{padding:9px 7px 9px 0;font-size:11.5px;line-height:1.3;text-align:right;vertical-align:bottom;color:var(--soft);white-space:normal;word-break:keep-all}" + T + " thead th:first-child{width:25%;text-align:left;padding-left:12px}" + T + " thead th small{display:block;font-size:10.5px;font-weight:400;color:var(--muted)}"
        + T + " tbody th{vertical-align:top}" + T + " tbody th .go{padding:9px 2px 0 12px}" + T + " tbody th small{display:block;padding:0 2px 9px 29px;font-size:10.5px;font-weight:400;color:var(--muted);text-align:left}" + T + " tbody th small.tco{color:var(--ma5)}" + T + " tbody th small+small{margin-top:-7px}"
        + T + " td{padding:9px 7px 9px 0;font-size:12.5px;vertical-align:top;white-space:nowrap}" + T + " td small{display:block;font-family:var(--body);font-size:10.5px;font-weight:400;color:var(--muted);line-height:1.45;white-space:normal;word-break:keep-all}" + T + " td small.tco{color:var(--ma5)}" + T + " td.soft{color:var(--muted);font-family:var(--body);font-size:12px;white-space:normal}"
        + "@media (max-width:379px){" + T + " tbody th .go{padding-left:8px;gap:4px;font-size:12px}" + T + " tbody th small{padding-left:22px}" + T + " thead th:first-child{padding-left:8px}" + T + " td," + T + " thead th{padding-right:5px}" + T + " td{font-size:11.5px}}";
      b.appendChild(st); b.appendChild(make("h2", "고점에서 떨어지면 팔았다면", "dsh"));
      const seg = (name, key, L, show) => { if (show) b.appendChild(make("p", name, "trl")); const g = make("div", null, "seg trg"); g.setAttribute("role", "group"); g.setAttribute("aria-label", name); L.forEach(([t, v]) => { const x = make("button", t); x.type = "button"; x.dataset[key] = String(v); g.appendChild(x); }); b.appendChild(g); };
      seg("보기", "trcv", [["지난 기록", "past"], ["지금 대 보면", "now"], ["내가 산 날부터", "mine"]]); seg("견줄 가격", "trcp", [["마지막 종가", "close"], ["지금 가격", "live"]]);
      { const d = make("div"); d.id = "cmpTrlNow"; d.hidden = true; const m = make("span"), g = make("button", "지금 새로 받기", "wbtn"); m.id = "cmpTrlNowState"; m.setAttribute("role", "status"); g.type = "button"; g.id = "cmpTrlNowBtn"; d.appendChild(m); d.appendChild(g); b.appendChild(d); }
      seg("산 뒤 가장 높았던 종가에서 이만큼 떨어지면 팔기", "trcw", TRL_WS.map(w => [DN(w), w]), true); seg("지켜본 기간", "trch", TRL_HS, true);
      b.appendChild(cmpScopeSeg("cmpTrlScope", "고점에서 떨어지면 팔았다면"));
      const put = (tag, id, cls) => { const x = make(tag, null, cls); x.id = id; b.appendChild(x); return x; };
      put("p", "cmpTrlSum", "foot").setAttribute("role", "status"); { const o = put("p", "cmpTrlWarn", "foot"); o.style.color = "var(--ma5)"; }
      const t = make("table"); t.id = "cmpTrlTable"; put("div", "cmpTrlWrap", "tbl").appendChild(t); put("p", "cmpTrlFoot", "foot");
      b.addEventListener("click", e => {
        const x = e.target.closest("button"); if (!x) return; const D = x.dataset, P = pick();
        if (D.trcv) { now = D.trcv === "now"; own = D.trcv === "mine"; paint(); ask(); } else if (D.trcp) { lv = D.trcp === "live"; paint(); ask(); } else if (x.id === "cmpTrlNowBtn") { if (typeof window.watchNowLoad === "function") window.watchNowLoad(); bar(); } else if (D.trcw) { save({ w: +D.trcw, h: P.h }); paint(); } else if (D.trch) { save({ w: P.w, h: +D.trch }); paint(); } else if (D.trco) openChart(D.trco);
      });
    }
    const a = ["cmpFlpBox", "cmpMpcBox", "cmpDgrBox", "cmpRkrBox", "cmpFoot"].map($id).find(Boolean);   // 비교 탭 맨 아래
    if (a && b.previousElementSibling !== a) a.after(b);
    return b;
  }
  // 지금 가격으로 볼 때: 받는 일은 watchnow.js(1분이 지났을 때만). 받은 시각 · 실패 이유 줄은 "낙폭·변동성" 표와 같은 글(compare.js cddNowBar)
  const want = () => lv && (now || own), ask = () => { if (want() && typeof window.watchNowTick === "function") window.watchNowTick(); bar(); };
  { const w0 = window.cddWantNow; window.cddWantNow = () => want() || (typeof w0 === "function" && w0() === true); }
  const keyOf = () => (want() ? cmpScopeNow().map(cddKeyOf).join(",") : "");
  function bar() {
    const d = $id("cmpTrlNow"); if (!d) return; d.hidden = !want(); if (d.hidden) return;
    const st = typeof window.watchNowState === "function" ? window.watchNowState() : null, r = cddNowBar(st, Date.now()), m = $id("cmpTrlNowState"); if (m.textContent !== r.text) m.textContent = r.text; m.classList.toggle("warn", r.warn); $id("cmpTrlNowBtn").disabled = !st || st.busy;
  }
  // 한 줄에 쓸 가격: {px, gap, room, under, tag 종목 칸 아래 글, bad 노란 글인지, next}. 지금 가격이 없으면 마지막 종가로 두고 그렇게 적는다
  function seen(s, end, top, w) {
    const line = top * (1 - w / 100), c = { px: end.c, gap: (end.c / top - 1) * 100, room: (line / end.c - 1) * 100, under: end.c <= line, tag: "", bad: false, next: null, live: false }; if (!lv) return c;
    const r = window.trlLiveOf(s, end, top, w); if (!r || r.why) return Object.assign(c, { tag: r ? "분할 확인 필요, 종가" : "종가", bad: true });
    return Object.assign(c, { px: r.px, gap: r.gap, room: r.room, under: r.under, tag: cddHm(r.at) + (r.live ? " 호가" : " 지연"), next: r.next, live: true, at: r.at, hogi: r.live });
  }
  const give = (rows, P, view, text) => { try { if (typeof cmpExpGive === "function") cmpExpGive("trl", !rows ? { rows: [] } : { scope: cmpScopeName(), sort: "내 순서", rows, trl: { view, w: P.w, h: P.h, hn: TRL_HS.find(x => x[1] === P.h)[0], live: lv && view !== "past", warn: text } }); } catch (e) { /* 내보내기만 못 함 */ } };
  // 같은 자료 · 같은 폭 · 같은 기간이면 다시 셈하지 않는다
  function rowOf(sym, P) { const L = books[sym].rows, e = L[L.length - 1] || {}, a = L[0] || {}, k = [P.w, P.h, L.length, a.d, a.c, e.d, e.c, !!e.live].join("|"), m = memo[sym] || (memo[sym] = {}); if (m.rows !== L) { m.rows = L; m.v = {}; } return m.v[k] || (m.v[k] = trcRow(sym, L, P.w, P.h)); }
  function paint() {
    if (typeof cmp === "undefined" || !cmp.ready || typeof trlCalc !== "function" || !box()) return;
    try { cmpScopePaint(); } catch (e) { /* 범위 버튼 글자만 못 맞춤 */ }
    const P = pick(), hn = TRL_HS.find(x => x[1] === P.h)[0], b = $id("cmpTrlBox"), t = $id("cmpTrlTable"), sum = $id("cmpTrlSum"), warn = $id("cmpTrlWarn"), wrap = $id("cmpTrlWrap"), foot = $id("cmpTrlFoot"), press = (q, k, v) => b.querySelectorAll(q).forEach(x => x.setAttribute("aria-pressed", String(x.dataset[k] === String(v))));
    press("[data-trcv]", "trcv", own ? "mine" : now ? "now" : "past"); press("[data-trcw]", "trcw", P.w); press("[data-trch]", "trch", P.h); press("[data-trcp]", "trcp", lv ? "live" : "close"); b.querySelector("[data-trcp]").parentNode.hidden = !(now || own); bar(); lvKey = keyOf(); t.textContent = ""; foot.textContent = ""; warn.textContent = ""; warn.hidden = true; wrap.hidden = true;
    { const g = b.querySelector("[data-trch]").parentNode; g.hidden = own; g.previousElementSibling.hidden = own; }   // 산 날부터 볼 때는 기간이 쓰이지 않는다
    const syms = cmpScopeNow(); if (!syms.length) { give(null); sum.textContent = cmpScope === "picked" ? CMP_SCOPE_EMPTY : "계산할 수 있는 종목이 없습니다."; return; }
    if (own) { mine(syms, P, t, sum, warn, wrap, foot); return; }
    const L = syms.map(s => rowOf(s, P)), C = trcSum(L), V = {}; wrap.hidden = false; if (now) L.forEach(r => { if (r.N) V[r.sym] = seen(r.sym, { d: r.d, c: r.last }, r.N.top, P.w); });
    t.setAttribute("aria-label", now ? "종목별 최근 " + P.h + "거래일의 가장 높은 종가와 거기서 " + P.w + "% 아래 가격, " + (lv ? "지금 가격" : "마지막 종가") + "의 자리" : "종목별로 고점에서 " + P.w + "% 떨어지면 팔았을 때와 " + hn + " 동안 그대로 들었을 때");
    const cols = now ? [["종목", lv ? "지금 가격" : "마지막 종가"], ["최근 고점", P.h + "거래일 종가"], [DN(P.w) + " 가격", "폭 ÷ 하루 폭"], ["고점에서 지금", "파는 가격까지"]] : [["종목", "산 날 수"], ["팔았다면", "가운데 값"], ["그대로", "가운데 값"], ["팔린 날", "걸린 거래일"], ["피함", "놓침"]];
    const hr = make("tr"); cols.forEach(c => { const th = make("th", c[0]); th.scope = "col"; th.appendChild(make("small", c[1])); hr.appendChild(th); }); t.appendChild(make("thead")).appendChild(hr);
    const tb = t.appendChild(make("tbody")), cell = (tr, v, c, notes) => { const td = make("td", v, "num" + (c ? " " + c : "")); (notes || []).forEach(n => td.appendChild(make("small", n[0], n[1] || ""))); tr.appendChild(td); };
    L.forEach(r => {
      const tr = make("tr"), th = make("th"), go = make("button", null, "go"), dot = make("i"), T = r.T; th.scope = "row"; go.type = "button"; go.dataset.trco = r.sym; dot.style.background = cmpColor(r.sym); go.appendChild(dot); go.appendChild(document.createTextNode(r.sym)); th.appendChild(go);
      th.appendChild(make("small", now ? (r.last == null ? "–" : usd(V[r.sym].px)) : T.ok ? T.n + "일" : "–")); if (now ? r.d && r.d !== C.day : T.ok && T.from !== C.from) th.appendChild(make("small", now ? ymd(r.d) + " 종가" : ymd(T.from).slice(0, 5) + "부터", "tco")); if (now && r.N && V[r.sym].tag) th.appendChild(make("small", V[r.sym].tag, V[r.sym].bad ? "tco" : "")); tr.appendChild(th); tb.appendChild(tr);
      const say = m => { const td = make("td", m, "soft"); td.colSpan = cols.length - 1; tr.appendChild(td); };
      if (now) {
        if (!r.N || r.N.n < P.h) { say("저장된 날이 모자람(" + (r.N ? r.N.n : 0) + "거래일)"); return; }
        cell(tr, usd(r.N.top), "", [[ymd(r.N.d)]]); const v = V[r.sym]; cell(tr, usd(r.N.line), "", (r.X ? [["하루 폭의 " + r.X.rows.find(x => x.w === P.w).x.toFixed(1) + "배"]] : []).concat(v.next ? [["이대로 마감하면 " + usd(v.next)]] : [])); cell(tr, pct(v.gap), tone(v.gap), [v.under ? ["이미 그 아래", "tco"] : [pct(v.room) + " 남음"]]); return;
      }
      if (!T.ok) { say("표본 부족: 저장 일봉이 " + T.len + "거래일뿐"); return; }
      cell(tr, pct(T.rule.med), tone(T.rule.med), [["최악 " + pct(T.rule.low)]]); cell(tr, pct(T.hold.med), tone(T.hold.med), [["최악 " + pct(T.hold.low)]]);
      cell(tr, per(T.sold / T.n), "", [[T.sold ? +T.days.toFixed(1) + "일" : "–"]]); cell(tr, per(T.less / T.n), "", [["놓침 " + per(T.miss / T.n)]]);
    });
    const br = A => (A.length ? "(" + A.join("·") + ")" : ""), W = [];
    if (now) {
      const got = L.filter(r => r.N && V[r.sym].live), low = lv ? got.filter(r => V[r.sym].under && r.N.n >= P.h).map(r => r.sym) : C.below.filter(s => L.find(r => r.sym === s).N.n >= P.h), none = lv ? L.filter(r => r.N && !V[r.sym].live).map(r => r.sym) : [];
      sum.textContent = !C.day ? "저장된 종가가 없습니다." : lv && !got.length ? none1(syms) + ymd(C.day) + " 종가로 보입니다." : "최근 고점보다 " + P.w + "% 이상 낮은 종목 " + low.length + "개" + br(low) + ". " + (lv ? "지금 가격(마감 전 값) 기준이고," : ymd(C.day) + " 종가 기준이고,") + " 내가 산 날부터의 고점이 아니라 최근 " + P.h + "거래일의 가장 높은 종가와 견준 것입니다.";
      if (lv && got.length && none.length) W.push("지금 가격이 없어 종가로 보이는 종목: " + none.join("·") + "(위 셈에서 뺌).");
      if (C.late.length && !lv) W.push("마지막 날이 다른 종목(" + C.late.map(x => x.sym + " " + ymd(x.d)).join("·") + ")은 위 셈에서 뺐습니다.");
      const old = stale(C.day); if (old) W.push(old);
    } else {
      sum.textContent = !C.ok.length ? "산 날이 " + TRL_MIN + "일 이상인 종목이 없습니다." : "고점에서 " + DN(P.w) + "에 팔기, 산 뒤 " + hn + ". 가운데 값이 그대로 든 쪽이 더 높았던 종목 " + C.less.length + "개" + br(C.less) + ", 판 쪽이 더 높았던 종목 " + C.more.length + "개" + br(C.more) + (C.same.length ? ", 거의 같은 종목 " + C.same.length + "개" + br(C.same) : "") + "입니다.";
      if (C.thin.length) W.push("표본 부족: 서로 겹치지 않는 " + hn + "이 " + TRL_NMIN + "번이 안 되는 종목" + (C.thin.length === C.ok.length ? "뿐입니다" : " — " + C.thin.join("·")) + ". 한두 번의 큰 흐름에 좌우된 값입니다.");
      if (C.odd.length) W.push("저장된 기간이 다른 종목(" + C.odd.map(x => x.sym + " " + ymd(x.from) + "부터").join("·") + ")은 겪은 장이 달라 다른 종목과 바로 견줄 수 없습니다.");
      if (C.few.length) W.push("셀 수 없는 종목: " + C.few.join("·") + ".");
    }
    warn.textContent = W.join(" "); warn.hidden = !W.length;
    give(L.filter(r => r.d).map(r => { if (!now) return { sym: r.sym, date: r.d, T: r.T }; const few = !r.N || r.N.n < P.h ? (r.N ? r.N.n : 0) : null; return { sym: r.sym, date: r.d, few, top: r.N && r.N.top, topD: r.N && r.N.d, line: r.N && r.N.line, v: V[r.sym], x: r.X ? r.X.rows.find(q => q.w === P.w).x : null, own: null }; }), P, now ? "now" : "past", W.join(" "));
    foot.textContent = (now ? "최근 고점 = 저장된 최근 " + P.h + "거래일(마지막 날 포함)의 가장 높은 종가. " + DN(P.w) + " 가격 = 그 고점에서 " + P.w + "% 아래. 하루 폭의 몇 배 = " + P.w + "%를 그 종목의 요즘 하루 폭(ATR 14 ÷ 마지막 종가)으로 나눈 값으로, 작을수록 평소 움직임만으로도 닿기 쉬운 폭입니다(좋고 나쁨이 아님). 남음 = " + (lv ? "지금 가격" : "마지막 종가") + "이 그 가격에 닿으려면 더 움직여야 하는 만큼. 이 가격은 목표가도 손절 권유도 아닙니다. " + LIVE()
      : "저장된 날마다 그날 종가에 샀다고 놓고, 전날까지의 가장 높은 종가에서 " + P.w + "% 아래에 닿으면 판 것으로 셈합니다(시가가 이미 그 아래면 시가에). 판 뒤에는 기간 끝까지 현금으로 둡니다. 최악 = 가장 나빴던 산 날의 결과. 팔린 날 = " + hn + " 안에 팔린 산 날의 비율, 그 아래는 팔릴 때까지 걸린 거래일의 가운데 값. 피함 = 기간 끝이 판 가격보다 낮았던 날, 놓침 = 더 높았던 날(모두 산 날 전체 가운데). 하루 차이로 산 날끼리는 기간이 거의 겹쳐 서로 독립이 아니고, 종목끼리도 함께 움직여 독립이 아닙니다. 수수료·세금·환율·배당은 넣지 않았습니다. 크게 오른 종목은 덜 팔수록, 크게 내린 종목은 빨리 팔수록 좋아 보이는 것이 당연해서, 이 표로 종목이나 폭을 고를 수는 없습니다. ")
      + "저장된 확정 일봉(분할 조정, 배당 미반영" + (C.day ? ", " + ymd(C.day) + "까지" : "") + ")으로 셈했고 줄은 내 순서 그대로입니다. 고른 폭과 기간은 차트 탭 \"따라 팔기\" 칸과 함께 바뀌고, 종목 이름을 누르면 그 종목의 차트가 열립니다. 지난 기록일 뿐 앞으로의 결과가 아니며 매수·매도 추천이 아닙니다.";
  }
  // 쓸 수 있는 지금 가격이 하나도 없는 까닭: 받았지만 묵은 값(장이 쉬는 때) · 아직 못 받음
  const none1 = A => (A.some(s => { const g = window.watchNowGet ? window.watchNowGet(s) : null; return g && Date.now() - g.at > TRL_KEEP; }) ? "마지막으로 거래된 지 6시간이 넘어(장이 쉬는 때) 지금 가격으로 쓰지 않고 " : "쓸 수 있는 지금 가격이 아직 없어 ");
  const LIVE = () => (lv ? "지금 가격은 마감 전 값이라 고점에는 넣지 않았습니다. 시각은 한국시간이고 '지연'은 15분 늦은 체결가, '호가'는 실시간 참고 호가입니다(출처: Stock Relay 커넥터의 Alpaca). " : "");
  // 저장된 마지막 날 뒤로 빠진 거래일이 있으면 알리는 글(없으면 "")
  function stale(day) {
    const n = window.trlGone(day);
    return n ? "저장된 종가가 " + ymd(day) + "까지라 그 뒤 " + n + "거래일이 빠져 있습니다. 지금의 고점과 가격은 이와 다를 수 있습니다." : "";
  }
  function mine(syms, P, t, sum, warn, wrap, foot) {
    const big = v => (v >= 1000 ? "$" + Math.round(v).toLocaleString("en-US") : usd(v));   // 다섯 칸이라 1,000달러가 넘으면 센트를 뺀다(좁은 화면에서 옆 칸과 붙지 않게)
    const W = [], L = [], why = [], late = [], cut = [];
    syms.forEach(s => { const R = rchRows(books[s].rows), end = R[R.length - 1], H = end ? window.trlHold(s, end) : null; if (!H) return; if (H.why) { why.push(s + "(" + H.why + ")"); return; } const M = trlMine(R, H.d, P.w); if (!M) { late.push(s); return; } if (M.cut) cut.push(s); const X = trlWide(R, P.h); L.push({ s, end, H, M, v: seen(s, end, M.top, P.w), x: X ? X.rows.find(q => q.w === P.w).x : null }); });
    if (why.length) W.push("셈하지 않은 종목: " + why.join(", ") + "."); if (late.length) W.push("산 날 뒤 저장된 종가가 아직 없는 종목: " + late.join("·") + "."); if (cut.length) W.push("산 날이 저장된 첫날보다 앞인 종목(" + cut.join("·") + ")은 저장된 첫날부터 세어 실제 고점이 더 높을 수 있습니다.");
    const day = L.map(r => r.end.d).sort().pop(), got = L.filter(r => r.v.live), use = lv && got.length ? got : L, under = use.filter(r => r.v.under).map(r => r.s), none = lv && got.length ? L.filter(r => !r.v.live).map(r => r.s) : []; if (none.length) W.push("지금 가격이 없어 종가로 보이는 종목: " + none.join("·") + "(위 셈에서 뺌)."); { const old = stale(day); if (old) W.unshift(old); }
    sum.textContent = L.length ? "산 기록이 있고 지금 들고 있는 " + use.length + "종목 가운데, 산 뒤 고점보다 " + P.w + "% 이상 낮은 종목은 " + under.length + "개" + (under.length ? "(" + under.join("·") + ")" : "") + "입니다. " + (!lv ? ymd(day) + " 종가 기준입니다." : got.length ? "지금 가격(마감 전 값) 기준입니다." : none1(L.map(r => r.s)) + ymd(day) + " 종가로 보입니다.")
      : why.length || late.length ? "산 기록은 있지만 지금 셈할 수 있는 종목이 없습니다." : "이 범위에 산 기록이 남아 있는 종목이 없습니다. 관심종목 탭 \"산 기록\"에 산 날과 가격을 적으면 여기에 나옵니다.";
    warn.textContent = W.join(" "); warn.hidden = !W.length; if (!L.length) { give(null); return; } wrap.hidden = false;
    give(L.map(({ s, end, H, M, v, x }) => ({ sym: s, date: end.d, few: null, top: M.top, topD: M.d, line: M.line, v, x, own: { d: H.d, g: (M.line / H.avg - 1) * 100, hit: M.hit } })), P, "mine", W.join(" "));
    t.setAttribute("aria-label", "종목별 내가 산 날부터의 가장 높은 종가와 거기서 " + P.w + "% 아래 가격");
    const hr = make("tr"); [["종목", "처음 산 날"], ["산 뒤 고점", "종가"], [DN(P.w) + " 가격", "평균 단가와"], ["고점에서 지금", "그 가격까지"], ["처음 닿은 날", "그때 가격"]].forEach(c => { const th = make("th", c[0]); th.scope = "col"; th.appendChild(make("small", c[1])); hr.appendChild(th); }); t.appendChild(make("thead")).appendChild(hr);
    const tb = t.appendChild(make("tbody")), cell = (tr, v, c, n, nc) => { const td = make("td", v, "num" + (c ? " " + c : "")); if (n) td.appendChild(make("small", n, nc || "")); tr.appendChild(td); };
    L.forEach(({ s, end, H, M, v, x }) => {
      const tr = make("tr"), th = make("th"), go = make("button", null, "go"), dot = make("i"), g = (M.line / H.avg - 1) * 100; th.scope = "row"; go.type = "button"; go.dataset.trco = s; dot.style.background = cmpColor(s); go.appendChild(dot); go.appendChild(document.createTextNode(s)); th.appendChild(go);
      th.appendChild(make("small", ymd(H.d))); if (end.d !== day) th.appendChild(make("small", ymd(end.d) + " 종가", "tco")); if (lv) { th.appendChild(make("small", big(v.px))); th.appendChild(make("small", v.tag, v.bad ? "tco" : "")); } tr.appendChild(th); tb.appendChild(tr);
      cell(tr, big(M.top), "", ymd(M.d)); cell(tr, big(M.line), "", pct(g)); tr.lastChild.appendChild(make("small", x == null ? "하루 폭 –" : "하루 폭의 " + x.toFixed(1) + "배")); cell(tr, pct(v.gap), tone(v.gap), v.under ? "이미 그 아래" : pct(v.room) + " 남음", v.under ? "tco" : ""); cell(tr, M.hit ? ymd(M.hit.d) : "없음", "", M.hit ? big(M.hit.px) : "");
    });
    foot.textContent = LIVE() + "산 뒤 고점 = 지금 들고 있는 것을 처음 산 날(모두 판 뒤 다시 샀으면 다시 산 날)부터 마지막 저장일까지의 가장 높은 종가. 산 가격이 아니라 그날 종가부터 견줍니다. " + DN(P.w) + " 가격 아래의 %는 그 가격이 내 평균 단가보다 얼마나 위 · 아래인지입니다(수수료 · 환전 비용은 넣지 않음). 하루 폭의 몇 배 = " + P.w + "%를 그 종목의 요즘 하루 폭(ATR 14 ÷ 마지막 종가)으로 나눈 값으로, 작을수록 평소 움직임만으로도 닿기 쉬운 폭입니다(좋고 나쁨이 아님, 지금 가격을 골라도 마지막 저장 종가 기준). 처음 닿은 날 = 이 규칙대로였다면 팔렸을 첫날과 그 가격이며, 지금도 들고 있으므로 고점은 그 뒤로도 계속 셉니다. 저장된 확정 일봉(분할 조정, 배당 미반영, " + ymd(day) + "까지)과 이 기기에 적은 산 기록 · 판 기록으로 셈했고 줄은 내 순서 그대로입니다. 1,000달러가 넘는 값은 센트를 뺐습니다. 이 가격은 목표가도 손절 권유도 아니며 매수·매도 추천이 아닙니다.";
  }
  setInterval(() => {   // 지금 가격이 새로 왔을 때만 표를 다시 그린다(누른 종목의 초점은 되돌림)
    if (document.hidden || typeof currentTab === "undefined" || currentTab !== "compare" || !want() || !$id("cmpTrlTable")) return; bar(); if (keyOf() === lvKey) return;
    const a = document.activeElement, f = a && a.dataset ? a.dataset.trco : ""; try { paint(); } catch (e) { lvKey = keyOf(); } if (f) { const x = $id("cmpTrlTable").querySelector('[data-trco="' + f + '"]'); if (x) x.focus({ preventScroll: true }); }
  }, 3000);
  const later = () => { if (currentTab === "compare") { try { paint(); } catch (e) { /* 이 표가 실패해도 다른 표는 그대로 둔다 */ } } };
  const prev = onShow.compare; onShow.compare = function () { if (prev) prev(); later(); };
  document.addEventListener("click", e => { if (!e.target.closest) return;
    if (e.target.closest("[data-cscope],#cmpPick")) setTimeout(later, 0); else if (e.target.closest("#chartTrlGo")) { showTab("compare"); later(); cddGoTo("cmpTrlBox"); } }, true);
  document.addEventListener("books-ready", () => setTimeout(later, 0));
  addEventListener("storage", e => { if (e.key === null || [TRC_KEY, "buy-log-v1", "sell-log-v1", "buy-log-how"].includes(e.key)) later(); });   // 백업 되살리기
})();
