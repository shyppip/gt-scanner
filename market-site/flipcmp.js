// flipcmp.js — 비교 탭 "다음 종가가 얼마면 지표가 바뀌나" 표 (2026-12-25 개발 작업).
// 관심종목마다 다음 거래일 종가가 얼마일 때 지표의 상태가 뒤집히는지 한 표로 견준다. 두 보기가 있다:
//   "가장 가까운 것" — 종목마다 아래로 · 위로 가장 가까운 경계와 그 뒤의 상태 · 거리(%).
//   지표 하나를 고르면 — 모든 종목을 그 지표의 경계 하나로: 지금 상태 · 경계 가격 · 거리(%) · 하루에 이보다 더 움직인 날 수.
// 계산은 차트 탭 "다음 종가가 얼마면 지표가 바뀌나" 칸과 같은 함수(flipview.js flpEdges·flpKind·flpOften) — 여기서 따로 셈하지 않는다.
// 경계는 "지금 선의 값"과 다르고(선이 다음 날 스스로 움직임), 그래서 종가가 그대로여도 바뀌는 것(keep)이 있다. keep 은 "넘으면 바뀜"으로 적지 않는다.
// 2026-12-25 11시 50분: "일봉 · 주봉" 고르기(flcWeekRow). 주봉의 셈은 차트 탭과 같은 flipview.js flpWeek 하나다 — 안 끝난 주는 앞 주까지의 주 종가 뒤에 그 주 마지막 종가를 붙인다. 1년 최고 · 최저는 주봉에 없다.
// 안 끝난 주의 "이대로면"은 마지막 종가를 그 주 종가로 본 상태이고, 앞 주와 달라지는 것(chg)은 노란 글로 따로 적는다(아직 정해진 것이 아님).
// 2026-12-25 12시 14분: 그린 줄을 고른 보기 그대로 cmpexport.js 의 "바뀔 값 표 내보내기"(kind "flp")로 넘긴다(give). 표를 못 그리면 give(null) 로 단추를 숨긴다.
// 예측이 아니라 산수다. 확률 · 점수 · 목표가 · 매수 · 매도 판단을 만들지 않는다. 저장된 확정 일봉만 쓰고 커넥터·db 를 부르지 않으며 저장하는 값도 없다. 글자는 textContent 로만 넣는다.
// flipview.js·compare.js(cmpScope*·cmpColor·cddGoTo)·mvpcmp.js 다음에 불러온다. flcRow·flcWeekRow·flcOne·flcSort·flcCount 는 node 로 테스트할 수 있다(flp* 함수가 전역에 있어야 한다).
// 2026-12-28 07:13: 종목 이름을 누르면 차트 탭 맨 위가 아니라 그 종목의 "다음 종가가 얼마면 지표가 바뀌나" 칸으로 바로 간다(flcChartTo → quickfind.js qfGo, cmpgo.js 와 같은 길).
//   일봉 · 주봉 맞춤(flipview.js flpSetBy)은 전과 같이 먼저 한다.
// 2026-12-28 07:52: "볼 경계"로 지표 하나(예: RSI 70)를 골라 둔 채 종목을 누르면, 차트 칸이 자리 잡은 뒤 그 칸 목록의 같은 지표 줄에 2초 테두리를 붙인다
//   (flcMarkKey → flipview.js flpMarkRow). 줄이 화면 밖이면 가운데로 한 번 옮긴다. "가장 가까운 것"이면 하지 않는다. 사람이 화면을 만지면 멈춘다.
//  (이어지는 줄은 07:13 메모 그대로) qfGo 가 없거나 그 종목 시세가 아직 없으면 예전처럼 openChart(차트 탭 맨 위).
const FLC_MIN = 20, FLC_NEAR = "near";   // FLC_MIN: 차트 탭 칸과 같이 저장된 거래일이 이보다 적으면 셈하지 않는다
const FLC_PICKS = [["near", "가장 가까운 것"], ["ma20", "20일선"], ["ma50", "50일선"], ["ma200", "200일선"], ["rsi70", "RSI 70"], ["rsi30", "RSI 30"], ["mcs", "MACD 신호선"], ["mcz", "MACD 0선"], ["bup", "볼린저 위 밴드"], ["bdn", "볼린저 아래 밴드"], ["yhi", "1년 최고 종가"], ["ylo", "1년 최저 종가"]];
const FLC_WMIN = 20;   // 주봉: 끝난 주가 이보다 적으면 셈하지 않고, 견줄 지난 주가 이보다 적으면 주 수를 세지 않는다(차트 탭 칸과 같음)
const flcPicks = wk => (wk ? FLC_PICKS.filter(p => p[0] !== "yhi" && p[0] !== "ylo").map(p => [p[0], p[1].replace(/^(\d+)일선/, "$1주선").replace(/^(RSI|MACD|볼린저)/, "주봉 $1")]) : FLC_PICKS);
// 종목 하나 → {sym, ok, n 거래일, d 마지막 날, last 종가, K: 경계 목록(높은 가격이 앞), up·dn: 넘으면(밑돌면) 바뀌는 가장 가까운 것 | null, keep: 종가가 그대로여도 바뀌는 것, miss, far}
function flcRow(sym, rows) {
  const R = flpRows(rows), C = R.map(x => x.c), n = C.length, r = { sym, ok: n >= FLC_MIN, n, d: n ? R[n - 1].d : null, last: n ? C[n - 1] : null, K: [], up: null, dn: null, keep: [], miss: [], far: [] };
  if (!r.ok) return r;
  const E = flpEdges(C); r.miss = E.miss; r.far = E.far;
  r.K = E.L.map(e => { const p = (e.x / r.last - 1) * 100; const w = flpKind(e, r.last); return Object.assign({ k: e.k, name: e.name, x: e.x, on: e.on, p, now: e.on ? e.hi : e.lo, often: flpOften(C, p, w.rise) }, w); });
  const F = r.K.filter(k => k.kind === "flip"); r.up = F.filter(k => k.rise).pop() || null; r.dn = F.filter(k => !k.rise)[0] || null; r.keep = r.K.filter(k => k.kind === "keep");
  return r;
}
// 주봉 줄 하나. W = flpWeek 의 결과(없으면 null). flcRow 와 같은 모양에 {wk, live 안 끝난 주인지, left 남은 거래일 수, end 셈하는 주의 마지막 거래일, chg 이대로 끝나면 앞 주와 달라지는 경계}를 더한다. n = 끝난 주 수
function flcWeekRow(sym, W) {
  const n = W ? W.base.length : 0, r = { sym, wk: true, ok: !!W && n >= FLC_WMIN, n, d: W ? W.d : null, last: W ? W.last : null, live: !!W && W.live, left: W ? W.left.length : 0, end: W ? W.end : null, K: [], up: null, dn: null, keep: [], chg: [], miss: [], far: [] };
  if (!r.ok) return r;
  r.miss = W.E.miss; r.far = W.E.far;
  r.K = W.E.L.map(e => { const p = (e.x / r.last - 1) * 100, w = flpKind(e, r.last); return Object.assign({ k: e.k, name: e.name, x: e.x, on: e.on, p, now: e.on ? e.hi : e.lo, often: { n: W.moves.length, k: W.moves.filter(v => (w.rise ? v > p : v < p)).length } }, w); });
  const F = r.K.filter(k => k.kind === "flip"); r.up = F.filter(k => k.rise).pop() || null; r.dn = F.filter(k => !k.rise)[0] || null; r.keep = r.K.filter(k => k.kind === "keep"); r.chg = r.K.filter(k => W.turn.includes(k.now));
  return r;
}
const flcFew = (e, wk) => e.often.n < (wk ? FLC_WMIN : FLP_MIN);
// 줄 하나에서 고른 경계 → {e 경계 | null, why "few"(날이 모자람) | "far"(하루로는 닿을 수 없음) | null}
function flcOne(r, key) {
  const e = r.K.find(k => k.k === key) || null; if (e) return { e, why: null };
  const name = (flcPicks(r.wk).find(p => p[0] === key) || ["", ""])[1]; return { e: null, why: r.ok && r.far.includes(name) ? "far" : "few" };
}
// 줄 세우기 값: 거리는 크기로(가까운 것부터), 없으면 null
function flcVal(r, sort, view) {
  if (sort === "up" || sort === "dn") return r[sort] ? Math.abs(r[sort].p) : null;
  const e = view === FLC_NEAR ? null : flcOne(r, view).e; if (!e) return null;
  return sort === "dist" ? Math.abs(e.p) : sort === "on" ? (e.on ? 1 : 0) : sort === "often" ? (flcFew(e, r.wk) ? null : e.often.k / e.often.n) : null;
}
function flcSort(rows, sort, dir, view) {
  if (!sort || sort === "order") return rows.slice();
  return rows.map((x, i) => ({ x, i, v: flcVal(x, sort, view) })).sort((a, b) => (a.v == null) - (b.v == null) || (a.v == null ? 0 : (a.v - b.v) * dir) || a.i - b.i).map(o => o.x);
}
// 요약: 가장 늦은 마지막 날(day), 그날이 아닌 종목(odd), 날이 모자란 종목(few), 종가가 그대로여도 바뀌는 것이 있는 종목(keep), 가장 가까운 위·아래 경계를 가진 줄(up·dn)
// 지표를 골랐으면 위쪽 상태(on)·아래쪽 상태(off)·그대로여도 바뀌는(turn) 종목. 마지막 날이 다른 종목은 견주기(keep·up·dn·on·off·turn)에서 뺀다
function flcCount(rows, view) {
  const L = rows.filter(r => r.ok), day = L.map(r => r.d).sort().pop() || null, S = L.filter(r => r.d === day), near = k => S.filter(r => r[k]).sort((a, b) => Math.abs(a[k].p) - Math.abs(b[k].p))[0] || null;
  const P = view === FLC_NEAR ? [] : S.map(r => ({ sym: r.sym, e: flcOne(r, view).e })).filter(o => o.e), names = f => P.filter(o => f(o.e)).map(o => o.sym);
  return { n: S.length, day, odd: L.filter(r => r.d !== day).map(r => r.sym), few: rows.filter(r => !r.ok).map(r => r.sym), keep: S.filter(r => r.keep.length).map(r => ({ sym: r.sym, words: r.keep.map(k => k.word) })), up: near("up"), dn: near("dn"),
    chg: S.filter(r => r.chg && r.chg.length).map(r => ({ sym: r.sym, words: r.chg.map(k => k.now) })), chgOne: S.filter(r => r.chg && r.chg.some(k => k.k === view)).map(r => r.sym),
    on: names(e => e.on), off: names(e => !e.on), turn: names(e => e.kind === "keep"), got: P.length, close: P.slice().sort((a, b) => Math.abs(a.e.p) - Math.abs(b.e.p))[0] || null };
}
// 종목 이름을 눌렀을 때 갈 곳: qfGo 에 넘길 글("티커>chart:칸 이름") | null(예전 길 openChart). 티커 모양이 아니거나 시세가 없으면(has false) null
const FLC_CARD = "다음 종가가 얼마면 지표가 바뀌나";
// 차트 칸에서 표시할 지표 이름표(flipview.js data-flk 와 같은 글) | null — "가장 가까운 것"이나 목록에 없는 값이면 null
function flcMarkKey(view) { return view !== FLC_NEAR && FLC_PICKS.some(p => p[0] === view) ? view : null; }
function flcChartTo(sym, has) {
  const t = String(sym == null ? "" : sym).trim().toUpperCase();
  return has && /^[A-Z0-9][A-Z0-9.\-]{0,9}$/.test(t) ? t + ">chart:" + FLC_CARD : null;
}
if (typeof module !== "undefined") module.exports = { FLC_MIN, FLC_NEAR, FLC_PICKS, FLC_WMIN, FLC_CARD, flcMarkKey, flcPicks, flcRow, flcWeekRow, flcOne, flcVal, flcSort, flcCount, flcChartTo };

if (typeof document !== "undefined" && typeof onShow !== "undefined") (function () {
  const S = { wk: false, view: FLC_NEAR, key: "order", dir: 1 };
  const make = (tag, text, cls) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; return x; };
  const $id = id => document.getElementById(id), usd = v => "$" + v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }), md = d => d.slice(5).replace("-", "/");
  const pct = v => (Math.abs(v) < 0.05 ? "" : v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(1) + "%", tone = v => (Math.abs(v) < 0.05 ? "" : v > 0 ? "up" : "down"), names = L => (L.length ? "(" + L.join("·") + ")" : "");
  // 지금 상태를 짧게. on = 경계의 위쪽 상태
  const STATE = { bup: ["밴드 밖", "밴드 안"], bdn: ["밴드 안", "밴드 밖"], yhi: ["", "최고 아래"], ylo: ["최저 위", ""] }, state = e => (STATE[e.k] || ["위", "아래"])[e.on ? 0 : 1];
  function box() {
    let b = $id("cmpFlpBox");
    if (!b) {
      if (!$id("cmpFoot")) return null;
      b = make("section"); b.id = "cmpFlpBox"; b.setAttribute("aria-label", "다음 종가가 얼마면 지표가 바뀌나 견주기");
      const st = make("style"), T = "#cmpFlpTable";
      st.textContent = "#cmpFlpBox{display:flex;flex-direction:column;gap:10px}#cmpFlpBox .dsh{margin:8px 0 -2px;font-size:15px}"
        + "#cmpFlpBox .flcby{align-self:flex-start;max-width:100%}#cmpFlpBox .flcby button{min-height:40px;padding:6px 12px}#cmpFlpBox .flcp{display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px;font-size:13px;color:var(--soft)}#cmpFlpBox select{font:inherit;font-size:16px;color:var(--ink);background:var(--panel);border:1px solid var(--line);border-radius:10px;padding:8px 10px;min-height:44px;flex:1 1 180px;max-width:320px;min-width:0}#cmpFlpBox select:focus-visible{outline:2px solid var(--ma20);outline-offset:1px}"
        + "#view-compare.ui2col>#cmpFlpBox{grid-column:1/-1;grid-row:52}"   // 넓은 화면 2단: "시장 몫 · 종목 몫"(mvpcmp.js 51번째 줄) 아래 가로 전체
        + T + "{table-layout:fixed;width:100%}" + T + " thead th{padding:0;vertical-align:bottom}" + T + " thead th:first-child{width:25%}"
        + T + " thead th button{width:100%;min-height:44px;padding:9px 8px 9px 0;font-size:11.5px;line-height:1.3;text-align:right;color:var(--soft);white-space:normal;word-break:keep-all}" + T + " thead th:first-child button{text-align:left;padding-left:12px}"
        + T + " thead th button span," + T + " thead th button small{display:block}" + T + " thead th button small{font-size:10.5px;font-weight:400;color:var(--muted)}" + T + " thead th[aria-sort] button span{color:var(--ink);font-weight:600}"
        + T + " tbody th{vertical-align:top}" + T + " tbody th .go{padding:9px 2px 0 12px}" + T + " tbody th small{display:block;padding:0 2px 9px 29px;font-size:10.5px;font-weight:400;color:var(--muted);text-align:left}" + T + " tbody th small.flcodd{color:var(--ma5)}"
        + T + " td{padding:9px 8px 9px 0;font-size:12.5px;vertical-align:top;white-space:nowrap}" + T + " td small{display:block;font-family:var(--body);font-size:11px;font-weight:400;color:var(--muted);line-height:1.45;white-space:normal;word-break:keep-all}" + T + " td small.flcw{color:var(--ink)}" + T + " td small.flck{color:var(--ma5)}"
        + T + " td.soft{color:var(--muted);font-family:var(--body);font-size:12px;white-space:normal}"
        + "@media (max-width:379px){" + T + " tbody th .go{padding-left:8px;gap:4px;font-size:12px}" + T + " tbody th small{padding-left:22px}" + T + " thead th:first-child button{padding-left:8px}" + T + " td{padding-right:5px;font-size:11.5px}" + T + " td small{font-size:10.5px}" + T + " thead th button{padding-right:5px}}";
      b.appendChild(st);
      b.appendChild(make("h2", "다음 종가가 얼마면 지표가 바뀌나", "dsh"));
      const by = make("div", null, "seg flcby"); by.setAttribute("role", "group"); by.setAttribute("aria-label", "일봉 · 주봉");
      [["d", "일봉 (다음 거래일)"], ["w", "주봉 (한 주 마지막 종가)"]].forEach(([v, t]) => { const x = make("button", t); x.type = "button"; x.dataset.flcby = v; by.appendChild(x); }); b.appendChild(by);
      const lb = make("label", null, "flcp"), se = make("select"); lb.appendChild(make("span", "볼 경계")); se.id = "cmpFlpPick"; lb.appendChild(se); b.appendChild(lb);
      b.appendChild(cmpScopeSeg("cmpFlpScope", "바뀔 값"));
      const put = (tag, id, cls) => { const x = make(tag, null, cls); x.id = id; b.appendChild(x); return x; };
      put("p", "cmpFlpSum", "foot").setAttribute("role", "status");
      { const o = put("p", "cmpFlpOld", "foot"); o.style.color = "var(--ma5)"; o.hidden = true; }
      const t = make("table"); t.id = "cmpFlpTable"; put("div", "cmpFlpWrap", "tbl").appendChild(t);
      put("p", "cmpFlpFoot", "foot");
      se.addEventListener("change", () => { S.view = se.value; S.key = "order"; S.dir = 1; paint(); });
      b.addEventListener("click", e => {
        const s = e.target.closest("button[data-flcs]"), o = e.target.closest("button[data-flco]"), w = e.target.closest("button[data-flcby]");
        if (w) { setBy(w.dataset.flcby === "w"); paint(); }
        else if (s) { const k = s.dataset.flcs; if (k !== "order" && S.key === k) S.dir *= -1; else { S.key = k; S.dir = k === "on" ? -1 : 1; } paint(); const f = b.querySelector('[data-flcs="' + k + '"]'); if (f) f.focus({ preventScroll: true }); }
        else if (o) { if (typeof window.flpSetBy === "function") window.flpSetBy(S.wk ? "w" : "d");   // 차트 탭 "바뀔 값" 칸도 이 표와 같은 일봉 · 주봉으로
          const sym = o.dataset.flco, to = typeof window.qfGo === "function" ? flcChartTo(sym, typeof books === "undefined" || !!books[String(sym).trim().toUpperCase()]) : null;
          if (to) { try { window.qfGo(to); markRow(String(sym).trim().toUpperCase(), flcMarkKey(S.view)); } catch (x) { openChart(sym); } } else openChart(sym); }   // 차트 탭 "바뀔 값" 칸도 이 표와 같은 일봉 · 주봉으로
      });
    }
    const a = ["cmpMpcBox", "cmpDgrBox", "cmpRkrBox", "cmpRtdBox", "cmpVrlBox", "cmpMcxBox", "cmpRelBox", "cmpFoot"].map($id).find(Boolean);   // 비교 탭 맨 아래
    if (a && b.previousElementSibling !== a) a.after(b);
    return b;
  }
  // 차트 칸 목록에서 key 지표 줄 표시: 칸 윗변이 0.6초 그대로이거나(qfGo 가 자리 맞추기를 끝냄) 3초가 지나면, 줄이 화면 밖일 때만 가운데로 옮기고 2초 테두리.
  // 칸은 자료가 올 때 다시 그려지므로 테두리는 100ms 마다 다시 찾아 붙인다. 6초 안에 줄을 못 찾으면(그 지표를 셀 수 없는 종목) 아무것도 하지 않는다
  let markRun = 0;
  function markRow(sym, key) {
    const me = ++markRun; document.querySelectorAll("#chartFlp .flkhit").forEach(x => x.classList.remove("flkhit")); if (!key || typeof flpMarkRow !== "function") return;
    const t0 = Date.now(), ev = ["wheel", "touchstart", "keydown", "pointerdown"]; let at = 0, top = null, still = 0, stop = false;
    const quit = () => { stop = true; }; ev.forEach(n => addEventListener(n, quit, { passive: true }));
    const end = () => { ev.forEach(n => removeEventListener(n, quit)); document.querySelectorAll("#chartFlp .flkhit").forEach(x => x.classList.remove("flkhit")); };
    const step = () => {
      const now = Date.now(); if (me !== markRun || (stop && !at) || now - t0 > 6000 || (at && now - at > 2000) || currentTab !== "chart") return end();
      const box = $id("chartFlp"), r = flpMarkRow(box, key, sym);
      if (r && !at) { const y = box.getBoundingClientRect().top; if (top === null || Math.abs(y - top) > 1) { top = y; still = now; }
        if (now - still >= 600 || now - t0 > 3000) { at = now; const q = r.getBoundingClientRect(); if (!stop && (q.top < 70 || q.bottom > innerHeight - 70)) r.scrollIntoView({ block: "center" }); } }
      if (r && at && !r.classList.contains("flkhit")) r.classList.add("flkhit");
      setTimeout(step, 100);
    };
    setTimeout(step, 100);
  }
  // 일봉 ↔ 주봉. 고른 지표는 그대로 두되 주봉에 없는 것(1년 최고 · 최저)이면 "가장 가까운 것"으로
  function setBy(wk) { if (S.wk === wk) return; S.wk = wk; S.key = "order"; S.dir = 1; if (!flcPicks(wk).some(p => p[0] === S.view)) S.view = FLC_NEAR; }
  const weekOf = rows => (typeof flpWeek === "function" && typeof weeklyOf === "function" && typeof isTradingDay === "function" && typeof shiftDay === "function" ? flpWeek(rows, weeklyOf, isTradingDay, shiftDay) : null);
  const often = e => { const u = S.wk ? "주" : "일"; return flcFew(e, S.wk) ? "표본 부족" : e.often.n + u + " 중 " + e.often.k + u; };
  function nearCell(tr, e) {
    if (!e) { tr.appendChild(make("td", "없음", "soft")); return; }
    const td = make("td", null, "num"); td.appendChild(make("span", pct(e.p), tone(e.p))); td.appendChild(make("small", usd(e.x), "num")); td.appendChild(make("small", e.word, "flcw")); td.appendChild(make("small", often(e))); tr.appendChild(td);
  }
  const GN = { dn: "아래로", up: "위로", dist: "경계까지 거리", on: "상태", often: "더 움직인 횟수" };
  const give = (rows, W0, title, old) => { try { if (typeof cmpExpGive === "function") cmpExpGive("flp", !rows ? { rows: [] } : { scope: cmpScopeName(), sort: S.key === "order" ? "내 순서" : S.key === "on" ? (S.dir < 0 ? "위쪽 상태 먼저" : "아래쪽 상태 먼저") : GN[S.key] + (S.key === "often" ? (S.dir > 0 ? " 적은 순" : " 많은 순") : S.dir > 0 ? " 가까운 순" : " 먼 순"),
    rows: flcSort(rows, S.key, S.dir, S.view).map(r => Object.assign({ date: r.d }, r)), flp: { wk: S.wk, view: S.view, title, end: W0 ? W0.end : null, left: W0 ? W0.left : 0, live: !!W0 && W0.live, old, min: S.wk ? FLC_WMIN : FLP_MIN, need: S.wk ? FLC_WMIN : FLC_MIN } }); } catch (e) { /* 내보내기 칸이 실패해도 표는 그대로 */ } };
  function paint() {
    if (typeof cmp === "undefined" || !cmp.ready || typeof flpEdges !== "function" || !box()) return;
    try { cmpScopePaint(); } catch (e) { /* 범위 버튼 글자만 못 맞춤 */ }
    const near = S.view === FLC_NEAR, t = $id("cmpFlpTable"), sum = $id("cmpFlpSum"), wrap = $id("cmpFlpWrap"), foot = $id("cmpFlpFoot"), wk = S.wk, u = wk ? "주" : "일", picks = flcPicks(wk), title = picks.find(p => p[0] === S.view)[1], se = $id("cmpFlpPick");
    if (se.dataset.by !== (wk ? "w" : "d")) { se.dataset.by = wk ? "w" : "d"; se.textContent = ""; picks.forEach(([v, x]) => { const o = make("option", x); o.value = v; se.appendChild(o); }); } se.value = S.view; document.querySelectorAll("#cmpFlpBox [data-flcby]").forEach(x => x.setAttribute("aria-pressed", String((x.dataset.flcby === "w") === wk))); t.textContent = ""; foot.textContent = ""; wrap.hidden = true; $id("cmpFlpOld").hidden = true;
    const syms = cmpScopeNow(); if (!syms.length) { give(null); sum.textContent = cmpScope === "picked" ? CMP_SCOPE_EMPTY : "계산할 수 있는 종목이 없습니다."; return; }
    const rows = syms.map(s => (wk ? flcWeekRow(s, weekOf(books[s].rows)) : flcRow(s, books[s].rows))), C = flcCount(rows, S.view), W0 = wk ? rows.find(r => r.ok && r.d === C.day) || null : null, live = !!W0 && W0.live; wrap.hidden = false;
    t.setAttribute("aria-label", near ? "종목별로 " + (wk ? "그 주 마지막 종가가" : "다음 종가가") + " 아래로 · 위로 얼마나 움직이면 지표의 상태가 바뀌는지" : "종목별 " + title + "의 지금 상태, 경계 가격, 거리, 이보다 더 움직인 " + (wk ? "주 수" : "날 수"));
    const cols = near ? [["order", "종목", "마지막 종가"], ["dn", "아래로", "가장 가까운 경계"], ["up", "위로", "가장 가까운 경계"]] : [["order", "종목", "마지막 종가"], ["on", live ? "이대로면" : "지금", title], ["dist", "경계까지", wk ? "주 마지막 종가" : "다음 종가"], ["often", wk ? "더 움직인 주" : "더 움직인 날", wk ? "지난 52주" : "최근 1년"]];
    const hr = make("tr"); cols.forEach(h => { const th = make("th"), bt = make("button"), on = S.key === h[0] && h[0] !== "order"; th.scope = "col"; bt.type = "button"; bt.dataset.flcs = h[0];
      bt.appendChild(make("span", h[1] + (on ? (S.dir > 0 ? " ▲" : " ▼") : ""))); bt.appendChild(make("small", h[2])); bt.setAttribute("aria-label", h[0] === "order" ? "내 순서로 되돌리기" : h[1] + " " + h[2] + " 순으로 정렬"); if (on) th.setAttribute("aria-sort", S.dir > 0 ? "ascending" : "descending"); th.appendChild(bt); hr.appendChild(th); });
    t.appendChild(make("thead")).appendChild(hr); const tb = t.appendChild(make("tbody"));
    flcSort(rows, S.key, S.dir, S.view).forEach(x => {
      const tr = make("tr"), th = make("th"), go = make("button", null, "go"); th.scope = "row"; go.type = "button"; go.dataset.flco = x.sym; go.title = x.sym + " 차트 탭 “바뀔 값” 칸에서 보기";
      const dot = make("i"); dot.style.background = cmpColor(x.sym); go.appendChild(dot); go.appendChild(document.createTextNode(x.sym)); th.appendChild(go); th.appendChild(make("small", x.last == null ? "–" : usd(x.last))); if (x.ok && x.d !== C.day) th.appendChild(make("small", md(x.d) + " 종가", "flcodd")); if (near && x.keep.length) { const k = make("small", "그대로여도 " + x.keep.length + "개 바뀜", "flcodd"); k.title = x.keep.map(q => q.word).join(" · "); th.appendChild(k); } if (near && wk && x.chg.length) { const k = make("small", "이대로면 " + x.chg.length + "개 달라짐", "flcodd"); k.title = x.chg.map(q => q.now).join(" · "); th.appendChild(k); } tr.appendChild(th); tb.appendChild(tr);
      const say = m => { const td = make("td", m, "soft"); td.colSpan = cols.length - 1; tr.appendChild(td); };
      if (!x.ok) { say(wk ? "표본 부족: 끝난 주가 " + x.n + "개뿐(" + FLC_WMIN + "주부터)" : "표본 부족: 저장된 거래일이 " + x.n + "일뿐(" + FLC_MIN + "일부터)"); return; }
      if (near) { nearCell(tr, x.dn); nearCell(tr, x.up); return; }
      const o = flcOne(x, S.view), e = o.e; if (!e) { say(o.why === "far" ? (wk ? "한 주" : "하루") + " 만에는 닿을 수 없음" : wk ? "저장된 주가 모자람(끝난 주 " + x.n + "개)" : "저장된 날이 모자람(" + x.n + "거래일)"); return; }
      const s0 = make("td", state(e), "num"); if (wk && x.chg.some(q => q.k === e.k)) s0.appendChild(make("small", "앞 주와 달라짐", "flck")); tr.appendChild(s0); const d = make("td", null, "num"); d.appendChild(make("span", pct(e.p), tone(e.p))); d.appendChild(make("small", usd(e.x), "num")); d.appendChild(make("small", e.kind === "keep" ? "그대로여도 바뀜" : e.rise ? "넘으면 바뀜" : "밑돌면 바뀜", e.kind === "keep" ? "flck" : "")); d.title = e.kind === "keep" ? (e.rise ? "넘지 못하면 " : "밑돌지 않으면 ") + e.word : (e.rise ? "넘으면 " : "밑돌면 ") + e.word; tr.appendChild(d);
      const f = make("td", flcFew(e, wk) ? "–" : e.often.k + u, "num"); f.appendChild(make("small", flcFew(e, wk) ? "표본 부족" : e.often.n + u + " 중")); tr.appendChild(f);
    });
    const one = (r, k) => r.sym + " " + pct(r[k].p) + "(" + r[k].word + ")", w = S.view === "yhi" || S.view === "ylo" ? null : S.view === "bup" ? ["밖", "안"] : S.view === "bdn" ? ["안", "밖"] : ["위", "아래"];
    if (!C.n) sum.textContent = wk ? "끝난 주가 " + FLC_WMIN + "개 이상인 종목이 없습니다." : "저장된 거래일이 " + FLC_MIN + "일 이상인 종목이 없습니다.";
    else sum.textContent = md(C.day) + " 종가 기준" + (wk ? ", " + md(W0.end) + "에 끝나는 주" + (live ? "(남은 " + W0.left + "거래일)" : "") + "의 마지막 종가로 봅니다. " : ". ") + (near ? [C.dn && "아래로 가장 가까운 종목은 " + one(C.dn, "dn"), C.up && "위로 가장 가까운 종목은 " + one(C.up, "up")].filter(Boolean).join(", ") + "." + (C.keep.length ? " 종가가 그대로(0%)여도 바뀌는 것: " + C.keep.map(k => k.sym + " " + k.words.join(" · ")).join(", ") + "." : "") + (C.chg.length ? " 이대로 끝나면 앞 주와 달라지는 것: " + C.chg.map(k => k.sym + " " + k.words.join(" · ")).join(", ") + "." : "")
      : (!C.got ? title + " 경계를 셈할 수 있는 종목이 없습니다." : (w ? title + " " + w[0] + " " + C.on.length + "개" + names(C.on) + " · " + w[1] + " " + C.off.length + "개" + names(C.off) + "." : title + "에 가장 가까운 종목은 " + C.close.sym + " " + pct(C.close.e.p) + "(" + usd(C.close.e.x) + ").") + (C.turn.length ? " 종가가 그대로(0%)여도 바뀌는 종목: " + C.turn.join("·") + "." : "") + (C.chgOne.length ? " 이대로 끝나면 앞 주와 달라지는 종목: " + C.chgOne.join("·") + "." : "")))
      + (C.odd.length ? " 마지막 날이 다른 종목(" + C.odd.join("·") + ")은 이 셈에서 뺐습니다." : "") + (C.few.length ? (wk ? " 주가" : " 날이") + " 모자란 종목: " + C.few.join("·") + "." : "") + " 예측이 아니라 거꾸로 셈한 산수입니다.";
    const today = typeof zoneParts === "function" ? zoneParts(new Date(), "America/New_York").ymd : "", old = $id("cmpFlpOld"); old.hidden = !(W0 && today > W0.end);   // 미국 동부 날짜
    old.textContent = old.hidden ? "" : "오늘은 " + md(W0.end) + "에 끝나는 주도 이미 지난 뒤입니다. 저장된 종가가 " + md(C.day) + "까지라 그때 기준으로 셈한 값이고, 지금의 경계와 다릅니다.";
    give(rows, W0, title, old.textContent);
    if (wk) { foot.textContent = (near ? "아래로 · 위로 = 그 주 마지막 종가가 그 값을 밑돌거나 넘으면 주봉 지표의 상태가 바뀌는 경계 가운데 마지막 종가에서 가장 가까운 것. 보는 지표: 20·50·200주선, 주봉 RSI 70·30, 주봉 MACD 신호선·0선, 주봉 볼린저 밴드. 주가 모자란 지표는 그 종목에서 빠집니다. " : "경계까지 = 그 주 마지막 종가가 마지막 종가에서 이만큼 움직이면 " + title + "의 상태가 바뀌는 자리. ")
      + (live ? "저장된 종가로는 안 끝난 주라 주봉 상태는 아직 정해지지 않았습니다. \"이대로면\"은 마지막 종가 그대로 그 주가 끝난다고 본 것입니다. " : "")
      + "주 수 = 지난 52주에서 " + (live ? "그 주가 끝나기 " + W0.left + "거래일 전 종가부터 마지막 종가까지" : "앞 주 마지막 종가부터 그 주 마지막 종가까지") + " 같은 방향으로 이보다 더 움직인 주(지난 기록일 뿐 확률이 아님). 종목 이름을 누르면 그 종목 차트 탭의 \"바뀔 값\" 칸으로 바로 가고, 그 칸도 주봉으로 바뀌어 경계 전부를 볼 수 있습니다(같은 계산). 주봉은 월~금 한 주의 마지막 종가입니다. "
      + "저장된 확정 일봉 종가(분할 조정, 배당 미반영)로 셈했고 받아 둔 지금 가격은 넣지 않았습니다. 머리글을 누르면 가까운 순으로 줄을 세웁니다(좋고 나쁨의 순위가 아님). 여기 나온 가격은 목표가도 매수·매도 추천도 아닙니다."; return; }
    foot.textContent = (near ? "아래로 · 위로 = 다음 거래일 종가가 그 값을 밑돌거나 넘으면 지표의 상태가 바뀌는 경계 가운데 마지막 종가에서 가장 가까운 것. 보는 지표: 20·50·200일선, RSI 70·30, MACD 신호선·0선, 볼린저 밴드, 1년 최고·최저 종가. 날이 모자란 지표는 그 종목에서 빠집니다. "
      : "경계까지 = 다음 거래일 종가가 이만큼 움직이면 " + title + "의 상태가 바뀌는 자리. 선은 다음 날 스스로 움직여 경계는 지금 선의 값과 다르고, 그래서 종가가 그대로여도 바뀌는 종목이 있습니다. ")
      + "날 수 = 최근 " + FLP_YEAR + "거래일 가운데 하루에 같은 방향으로 이보다 더 움직인 날(지난 기록일 뿐 확률이 아님). 종목 이름을 누르면 그 종목 차트 탭의 \"바뀔 값\" 칸으로 바로 가서 경계 전부를 볼 수 있습니다(같은 계산). "
      + "저장된 확정 일봉 종가(분할 조정, 배당 미반영)로 셈했습니다. 이미 그 뒤 거래일이 지났다면 지금의 경계와 다릅니다. 받아 둔 지금 가격은 넣지 않았습니다. 머리글을 누르면 가까운 순으로 줄을 세웁니다(좋고 나쁨의 순위가 아님). 여기 나온 가격은 목표가도 매수·매도 추천도 아닙니다.";
  }
  const later = () => { if (currentTab === "compare") { try { paint(); } catch (e) { /* 이 표가 실패해도 다른 표는 그대로 둔다 */ } } };
  const prev = onShow.compare; onShow.compare = function () { if (prev) prev(); later(); };
  document.addEventListener("click", e => { if (!e.target.closest) return;
    if (e.target.closest("[data-cscope],#cmpPick")) setTimeout(later, 0); else if (e.target.closest("#chartFlpGo")) { setBy(!!document.querySelector('#chartFlp [data-flpby="w"][aria-pressed="true"]')); showTab("compare"); later(); cddGoTo("cmpFlpBox"); } }, true);
  document.addEventListener("books-ready", () => setTimeout(later, 0));
})();
