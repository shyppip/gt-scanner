// xfresh.js — 시장 탐색 탭 "최신 거래일 종가로 보기" (2026-12-26 개발 작업, 로드맵 N · S).
// 시세 요약(data/market_snapshot.json)이 최신 확정 거래일보다 늦을 때, 목록의 모든 종목 일봉을 Stock Relay(Alpaca SIP, 분할 조정)에서 받아 같은 셈으로 "이 화면에서만" 새 요약을 만든다.
// 만든 요약은 X.snap 에 들어가므로 종목 목록 · 거르기 · 정렬 · 찾은 종목 한눈에 · 섹터 비교 · 시장 지도 · 내보내기가 모두 그 날짜로 바뀐다. 저장 파일 · db 는 바꾸지 않는다.
// 비교 탭 "시장·섹터와 견주기"의 섹터 대비 두 칸도 같은 요약을 쓴다(2026-12-26 08:52 회차). 그 칸은 시장 탐색 탭을 열지 않아도 cmpRel(compare.js)이 읽은 저장본으로 따로 움직이고, 단추 줄(#xfrc)은 표 바로 위에 하나 더 있다. 받는 일과 기억하는 값은 하나를 함께 쓴다.
// 셈(저장 요약의 fields 와 같음): chg 전 거래일 종가 대비, r5 · r21 은 5 · 21거래일 전 종가 대비(%), v20 직전 20거래일 평균 거래량, vr = v ÷ v20, dv_m 종가 × 거래량(백만 달러). 40% 이상 움직이면 check.
//   날짜는 거래일 달력(status.js)으로 고정한다: 기준일 봉이 없는 종목은 넣지 않고(옛 값과 섞지 않는다), 앞 날짜 봉이 비면 그 값만 비운다. 추정해서 채우지 않는다. 값을 받은 종목이 목록의 90% 에 못 미치면 바꾸지 않는다.
// 부르는 때: 단추를 누를 때만(XFR_CHUNK 종목씩, 한 번에 2개씩 11번 안팎). 스스로 다시 받지 않는다. 만든 요약은 기기(localStorage "market-fresh-v1")에 남아 다음에 열 때 이어 쓰고, 저장 요약이 더 새로워지면 지운다.
// 한 번에 받기(2026-12-26 13:51 회차): 위 요약이 끝나면 "시장 폭"(breadth.js) · "섹터 · 테마별 폭"(secbreadth.js)도 늦어 있을 때 같은 날짜까지 함께 잇는다(widen). 이미 받은 일봉을 넘기므로 창에서 빠질 날만 더 받는다. 폭을 못 이어도 위 요약은 그대로 바뀐다. 시장 탐색 목록을 아직 읽지 않았으면(비교 탭에서만 누름) 하지 않는다.
// 관심종목 일봉까지(2026-12-26 14:11 회차): 위가 끝나면 관심종목 일봉(dayfill.js "이어 보기")도 늦어 있을 때 함께 잇는다(books). 거꾸로 맨 위 "시장 탐색까지 모두" 단추는 window.xfrShare.run 으로 이 파일의 받기를 부른다(시장 탐색 탭을 열지 않았어도 목록을 먼저 읽는다). 진행은 "xfrpaint" 로 알린다.
// explore.js · status.js · pricebasis.js · ui.js 다음, index.html 맨 끝에 불러온다. xfrFrom · xfrRow · xfrBuild · xfrSame 은 node 로 테스트한다.
const XFR_KEY = "market-fresh-v1", XFR_CHUNK = 60, XFR_MIN = 0.9, XFR_WAIT = 30;
// 기준일에서 n거래일 앞의 날짜. T = {trading(ymd), shift(ymd, n)}
function xfrFrom(day, n, T) { let d = day; while (n > 0) { d = T.shift(d, -1); if (T.trading(d)) n--; } return d; }
// 한 종목: by = Map(날짜 → {c, v}), D = 거래일 22개(기준일이 맨 앞, 하루씩 앞으로) → 저장 요약과 같은 모양의 한 줄 또는 null(기준일 봉 없음)
function xfrRow(by, D) {
  const r2 = x => Math.round((x + Number.EPSILON) * 100) / 100, at = i => by.get(D[i]) || null, z = at(0); if (!z) return null;
  const o = { c: r2(z.c), v: Math.round(z.v), dv_m: Math.round(z.c * z.v / 1e5) / 10 }, pct = i => { const p = at(i); return p ? r2((o.c / r2(p.c) - 1) * 100) : null; };
  const put = (k, v) => { if (v != null && isFinite(v)) o[k] = v; }; if (at(1)) o.pc = r2(at(1).c); put("chg", pct(1)); put("r5", pct(5)); put("r21", pct(21)); if (o.r21 != null) o.r21_from = D[21];
  const V = D.slice(1, 21).map(d => by.get(d)); if (V.every(Boolean)) { o.v20 = Math.round(V.reduce((t, x) => t + x.v, 0) / 20); if (o.v20 > 0) put("vr", r2(o.v / o.v20)); }
  if (o.chg != null && Math.abs(o.chg) >= 40) o.check = true; return o;
}
// got = {티커: [{d, c, v}]} → {items, miss 기준일 값이 없는 티커}
function xfrBuild(syms, got, day, T) {
  const D = [day]; while (D.length < 22) D.push(xfrFrom(D[D.length - 1], 1, T)); const items = {}, miss = [];
  syms.forEach(s => { const by = new Map((got[s] || []).filter(r => r.c > 0 && r.v > 0).map(r => [r.d, r])), o = xfrRow(by, D); if (o) items[s] = o; else miss.push(s); }); return { items, miss };
}
// 저장 요약과 같은 날짜의 종가를 견준다 → {n 견준 수, diff 0.01 넘게 다른 티커}. 다르면 그 뒤에 분할이 있었거나 공급자가 값을 고친 것이다(새 요약은 모두 새로 받은 값이라 섞이지 않는다)
function xfrSame(old, got) {
  const out = { n: 0, diff: [] }; Object.keys(old.items).forEach(s => { const r = (got[s] || []).find(x => x.d === old.as_of); if (!r) return; out.n++; if (Math.abs(r.c - old.items[s].c) > 0.0101) out.diff.push(s); }); return out;
}
if (typeof module !== "undefined") module.exports = { xfrFrom, xfrRow, xfrBuild, xfrSame };

if (typeof document !== "undefined") (function () {
  const mode = document.getElementById("xMode"); if (!mode || typeof X === "undefined" || typeof cleanSnapshot !== "function" || typeof lastCompleteDay !== "function" || typeof connRelay !== "function" || typeof pbFromAlpaca !== "function") return;
  const T = { trading: isTradingDay, shift: shiftDay }, F = { base: null, cbase: null, mine: null, busy: 0, all: 0, err: "", wid: "", day: "", wait: 0, open: 0 };   // base = 시장 탐색이 읽은 저장 요약, cbase = 비교 탭이 읽은 같은 파일, mine = 이 화면에서 만든 요약
  const md = d => +d.slice(5, 7) + "/" + +d.slice(8, 10), et = ms => zoneParts(new Date(ms), "America/New_York"), target = () => { const p = et(Date.now() - XFR_WAIT * 60000); return lastCompleteDay(p.ymd, p.min); };
  const drop = () => { try { localStorage.removeItem(XFR_KEY); } catch (e) { /* 기억만 못 함 */ } }, load = () => { try { return JSON.parse(localStorage.getItem(XFR_KEY)); } catch (e) { return null; } };
  const css = document.createElement("style"); css.textContent = ".xfr{display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px;padding:8px 12px;border:1px solid var(--line);border-radius:12px;font-size:13px;line-height:1.5}.xfr[hidden]{display:none}.xfr span{flex:1 1 170px;min-width:0;overflow-wrap:anywhere}.xfr .wbtn{flex:0 0 auto;min-height:40px}.xfr .wbtn:disabled{opacity:.6}.xfr small{flex:1 1 100%;font-size:12px;color:var(--soft);overflow-wrap:anywhere}.xfr small.bad{color:var(--ma5)}.xfr small:empty{display:none}.xfr span,.xfr small{word-break:keep-all}"; document.head.appendChild(css);   // keep-all: 한글은 띄어쓰기에서만 꺾음("5거래일이" 가 "5 / 거래일이"로 갈라지지 않게)
  const mk = (t, c) => { const e = document.createElement(t); if (c) e.className = c; return e; }, set = (e, t) => { if (e.textContent !== t) e.textContent = t; };
  // 단추 줄 하나: 시장 탐색 탭(#xfr)과 비교 탭 섹터 표 위(#xfrc)가 같은 모양이다
  function mkBar(id, name) {
    const b = { el: mk("section", "xfr"), say: mk("span"), btn: mk("button", "wbtn"), undo: mk("button", "wbtn"), sub: mk("small"), warn: mk("small", "bad") };
    b.el.id = id; b.el.hidden = true; b.el.setAttribute("aria-label", name); b.say.setAttribute("role", "status"); b.btn.type = b.undo.type = "button"; b.btn.id = id + "Get"; b.undo.id = id + "Undo"; b.undo.textContent = "저장본 보기";
    b.el.append(b.say, b.btn, b.undo, b.sub, b.warn); b.btn.addEventListener("click", get); b.undo.addEventListener("click", revert); return b;
  }
  const bar = mkBar("xfr", "최신 거래일 종가로 보기"), cbar = mkBar("xfrc", "섹터 대비를 최신 거래일 종가로 보기"); mode.after(bar.el);
  // 비교 탭이 읽은 자료(시장 탐색 탭을 열지 않았어도 쓴다)
  const cmpOk = () => typeof cmpRel !== "undefined" && cmpRel.state === "ok" && !!cmpRel.uni && !!cmpRel.snap, baseOf = () => F.base || F.cbase, itemsOf = () => (X.data ? X.data.items : cmpOk() ? cmpRel.uni.items : null);
  function use(s) {
    if (X.data && F.base) { X.snap = s || F.base; X.snapState = "ok"; try { fillSnapPick(); } catch (e) { /* 고르기 상자의 날짜만 옛 글자 */ } paintExplore(); if (typeof paintStatus === "function") try { paintStatus(); } catch (e) { /* 상태 패널만 옛 글자 */ } }
    if (cmpOk() && document.getElementById("cmpRelBox")) try { cmpRelRender(); } catch (e) { /* 비교 탭을 다시 열면 그린다 */ }
  }
  // "시장 폭" · "섹터 · 테마별 폭" 도 day 까지 잇는다. got = {티커: [{d, c, v}]} 는 from 부터 day 까지 이미 받은 일봉
  async function widen(got, from, day) {
    const B = window.brdShare, W = window.sbwShare; if (!X.data || !B || !W || !B.load || !W.load) return;
    F.wait = 1; F.wid = "\"시장 폭\" · \"섹터 · 테마별 폭\"도 살펴보는 중…"; paint();
    try {
      await Promise.all([B.load(), W.load()]); const b = B.late(day), w = W.late(day); if (!b && !w) { F.wid = ""; return; }
      const seed = { from, to: day, got }; F.wid = "\"시장 폭\" · \"섹터 · 테마별 폭\"도 " + md(day) + "까지 잇는 중…"; paint();
      if (w) await W.go(seed); else await B.get(seed); await B.wait();
      const left = [b && B.late(day) ? "시장 폭" : "", w && W.late(day) ? "섹터 · 테마별 폭" : ""].filter(Boolean), done = [b && !B.late(day) ? "시장 폭" : "", w && !W.late(day) ? "섹터 · 테마별 폭" : ""].filter(Boolean), q = L => L.map(x => "\"" + x + "\"").join(" · ");
      F.wid = (done.length ? q(done) + "도 " + md(day) + "까지 이었습니다(섹터 비교에서 봅니다)." : "") + (left.length ? (done.length ? " " : "") + q(left) + " 칸은 잇지 못했습니다. 섹터 비교의 그 칸에 있는 단추로 다시 받을 수 있습니다." : "");
    } catch (e) { F.wid = "\"시장 폭\" · \"섹터 · 테마별 폭\"은 잇지 못했습니다. 위 값은 그대로 쓸 수 있습니다."; } finally { F.wait = 0; paint(); }
  }
  // 관심종목 일봉(차트 · 비교 · 관심종목 탭)도 늦어 있으면 잇는다. 한 번만 부르고, 못 이어도 위 값은 그대로다
  async function books() {
    const D = window.dyfShare; if (!D || !D.late()) return;
    F.wait = 1; F.day = "관심종목 일봉도 잇는 중…"; paint();
    try { const r = await D.fill(); F.day = r.ok && !r.left ? "관심종목 일봉도 " + md(r.day) + "까지 이어, 차트 · 비교 · 관심종목 탭도 그날까지로 바뀌었습니다." : r.ok ? "관심종목 일봉은 일부만 이었습니다. 까닭은 맨 위 \"이어 보기\" 줄에 있습니다." : "관심종목 일봉은 잇지 못했습니다. 맨 위 \"이어 보기\"로 다시 받을 수 있습니다."; }
    catch (e) { F.day = "관심종목 일봉은 잇지 못했습니다. 맨 위 \"이어 보기\"로 다시 받을 수 있습니다."; } finally { F.wait = 0; paint(); }
  }
  function paintBar(b, ok, base, on, cmpTab) {
    const tg = ok ? target() : "", late = ok && (on ? F.mine.as_of : base.as_of) < tg;
    b.el.hidden = !ok || !(on || late || F.busy || F.err); if (b.el.hidden) return;
    b.btn.hidden = !late && !F.busy; b.btn.disabled = !!(F.busy || F.wait); b.undo.hidden = !on || !!F.busy; set(b.btn, F.busy ? "받는 중…" : md(tg) + " 종가 받기");
    if (F.busy) { set(b.say, "종목 " + F.all + "개의 일봉을 받는 중… " + Math.min(99, Math.floor(F.part / F.of * 100)) + "%"); set(b.sub, "다 받을 때까지 아래 값은 그대로입니다."); }
    else if (on) {
      const m = F.mine, k = zoneParts(new Date(m.at), "Asia/Seoul"), vol = et(m.at), early = US_EARLY_CLOSE.has(m.as_of);
      set(b.say, (cmpTab ? "섹터 대비 두 칸은 " : "") + md(m.as_of) + (cmpTab ? " 종가 기준" : " 종가로 보는 중") + " · " + m.n + "종목" + (late ? " (최신은 " + md(tg) + ")" : ""));
      set(b.sub, (F.wid && !cmpTab ? F.wid + " " : "") + (F.day ? F.day + " " : "") + "이 기기에서만 새로 셈한 값입니다. Alpaca SIP 일봉(분할 조정 · 배당 미반영), 한국시간 " + clockText(k) + " 받음." + (cmpTab ? " 베타 · 상관계수는 저장된 일봉 그대로라 기간이 다를 수 있습니다(표 아래에 적음)." : (early ? " " + md(m.as_of) + "은 오후 1시에 일찍 끝난 날이라 거래량과 거래량 배수가 평소보다 작게 나옵니다." : "") + (vol.ymd === m.as_of && vol.min < 1230 ? " 거래량은 시간외 거래가 끝나면 조금 늘 수 있습니다." : ""))
        + (m.miss.length ? " 그날 값이 없어 뺀 종목: " + m.miss.slice(0, 6).join(", ") + (m.miss.length > 6 ? " 외 " + (m.miss.length - 6) + "개" : "") + "." : "") + (m.diff.length ? " 저장본의 " + md(m.was) + " 종가와 다른 종목(그 뒤 분할이나 값 고침일 수 있음): " + m.diff.slice(0, 6).join(", ") + (m.diff.length > 6 ? " 외 " + (m.diff.length - 6) + "개" : "") + "." : ""));
    } else { set(b.say, late ? (cmpTab ? "섹터 대비 두 칸은 " : "아래 값은 ") + md(base.as_of) + " 종가입니다. 그 뒤 " + tradingDaysBetween(base.as_of, tg) + "거래일이 지났습니다." : ""); set(b.sub, late ? "누르면 " + md(tg) + " 종가로 " + (cmpTab ? "두 칸을 다시 셈하고, 시장 탐색 탭도 함께 바뀝니다" : "목록 · 섹터 비교 · 시장 지도와 비교 탭의 섹터 대비를 다시 셈합니다") + ". 데이터를 2~3MB 씁니다." + (X.data && window.sbwShare ? " \"시장 폭\" · \"섹터 · 테마별 폭\"도 늦어 있으면 함께 잇습니다(1MB쯤 더)." : "") + (window.dyfShare && window.dyfShare.late() ? " 관심종목 일봉도 함께 잇습니다." : "") : ""); }
    if (typeof tpbFold === "function") tpbFold(b.warn, F.err, "조금 뒤 다시 눌러 주세요"); else set(b.warn, F.err);   // 짧은 안내 + "까닭 보기"(topbar.js)
  }
  function paint() {
    try { paintBar(bar, !!(X.data && F.base && X.mode !== "company"), F.base, !!F.mine && X.snap === F.mine, false); } catch (e) { bar.el.hidden = true; }
    try { paintBar(cbar, !!(cmpOk() && F.cbase), F.cbase, !!F.mine && cmpRel.snap === F.mine, true); } catch (e) { cbar.el.hidden = true; }
    document.dispatchEvent(new Event("xfrpaint"));
  }
  async function get(ev, solo) {   // solo = 맨 위 단추가 불렀을 때(관심종목 일봉은 그쪽이 이미 받았다)
    const base = baseOf(), all = itemsOf(); if (F.busy || F.wait || !all || !base) return; F.wid = F.day = ""; let wide = null; const day = target(), syms = all.map(x => x.sym).filter(s => /^[A-Z][A-Z0-9.\-]{0,9}$/.test(s)), sets = [], got = {}; for (let i = 0; i < syms.length; i += XFR_CHUNK) sets.push(syms.slice(i, i + XFR_CHUNK));
    const again = "단추를 누르면", stop = t => { F.err = t; sets.length = 0; }; F.busy = 1; F.err = ""; F.all = syms.length; F.part = 0; F.of = sets.length; paint();
    try {
      const mcp = window.claude && window.claude.use ? await window.claude.use("mcp") : null; if (!mcp) { stop(connNone("Stock Relay", "최신 거래일 종가를 받습니다")); return; }
      const first = [xfrFrom(day, 21, T), base.as_of].sort()[0], end = new Date(Date.now() - 20 * 60000).toISOString().slice(0, 19) + "Z";
      const one = async ss => {
        const ask = () => mcp.callTool("Stock Relay", "alpaca_probe", { symbol: "/v2/stocks/bars?symbols=" + ss.map(encodeURIComponent).join(",") + "&timeframe=1Day&adjustment=split&feed=sip&limit=10000&sort=asc&start=" + first + "&end=" + end });
        let g = null, bad = null; for (let i = 0; i < 2; i++) { bad = null; try { g = connRelay(await ask(), "bars"); if (g.ok || g.status === 429) break; } catch (e) { bad = e; if (connStop(e)) break; } }   // 한 번만 다시 받는다(고정 규칙 10절). 한도 초과(429)면 다시 부르지 않는다
        if (bad) { stop(connWhy("Stock Relay", bad, { again })); return; } if (!g.ok) { stop(connRelayWhy("Stock Relay", g, { what: "시장 탐색 일봉", again })); return; }
        if (g.body.next_page_token) { stop("Stock Relay 답이 중간에 잘려 바꾸지 않았습니다. 단추를 다시 눌러 주세요."); return; }
        Object.keys(g.body.bars || {}).forEach(s => { if (Array.isArray(g.body.bars[s])) got[s] = pbFromAlpaca(g.body.bars[s]).filter(r => r.d <= day && r.c > 0 && r.v > 0).map(r => ({ d: r.d, c: pbR2(r.c), v: r.v })); }); F.part++; paint();
      };
      const run = async () => { while (sets.length) await one(sets.shift()); }; await Promise.all([run(), run()]); if (F.err) return;
      const B = xfrBuild(syms, got, day, T), n = Object.keys(B.items).length; if (n < syms.length * XFR_MIN) { stop(md(day) + " 값이 " + syms.length + "개 가운데 " + n + "개만 들어와 바꾸지 않았습니다. 조금 뒤 다시 눌러 주세요."); return; }
      const same = xfrSame(base, got), at = Date.now(), raw = { source: "Alpaca 무료 시세(통합 SIP 일봉, 분할 조정) — 이 기기에서 Stock Relay 로 받아 셈함", as_of: day, as_of_note: "모든 종목이 같은 미국 거래일 " + day + " 정규장 확정 일봉 기준. 실시간 아님.", collected_at_kst: ((k) => k.ymd + " " + clockText(k).slice(-5))(zoneParts(new Date(at), "Asia/Seoul")), note: base.note, items: B.items, miss: B.miss, diff: same.diff, was: base.as_of, at };
      try { localStorage.setItem(XFR_KEY, JSON.stringify(raw)); } catch (e) { drop(); /* 이 화면에서만 쓴다 */ }
      F.mine = cleanSnapshot(raw); use(F.mine); wide = first;
    } catch (e) { F.err = "새 값을 셈하지 못해 바꾸지 않았습니다. 단추를 다시 눌러 주세요."; } finally { F.busy = 0; paint(); }
    if (!wide) return; await widen(got, wide, day); if (!solo) await books();
  }
  // 맨 위 "빠진 거래일 이어 보기" 줄(dayfill.js)이 쓴다. asOf = 지금 화면의 요약 날짜(시장 탐색을 아직 열지 않았으면 기기에 남은 것, 모르면 "")
  window.xfrShare = {
    asOf: () => { if (X.snapState === "ok" && X.snap) return X.snap.as_of; const j = load(); return j && /^\d{4}-\d\d-\d\d$/.test(j.as_of || "") && j.as_of <= target() ? j.as_of : ""; },
    state: () => ({ busy: !!(F.busy || F.wait || F.open), pct: F.busy && F.of ? Math.min(99, Math.floor(F.part / F.of * 100)) : F.wait ? 100 : 0, err: F.err, wid: F.wid }),
    run: async () => {
      if (F.busy || F.wait || F.open) return; F.open = 1; F.err = ""; paint();
      try {
        if (!X.data && !X.loading) loadUniverse(); if (X.snapState === "idle") loadSnapshot();
        for (let i = 0; i < 200 && (X.loading || X.snapState === "loading"); i++) await new Promise(r => setTimeout(r, 100));
        if (X.data && X.snapState === "ok") back();
        if (!X.data || !baseOf()) { F.err = "시장 탐색 목록을 읽지 못해 받지 않았습니다. 화면을 새로 연 뒤 다시 눌러 주세요."; return; }
      } finally { F.open = 0; paint(); }
      if (X.snap.as_of < target()) await get(null, true);
    }
  };
  function revert() { drop(); F.mine = null; F.err = ""; F.wid = F.day = ""; use(null); paint(); }
  // 만들어 둔 요약이 저장본(base)보다 새로우면 돌려준다. 이 화면에서 받은 것이 먼저이고, 없으면 기기에 남은 것. 낡거나 틀리면 지운다
  function kept(base) {
    let m = F.mine; if (!m) { const j = load(); if (!j) return null; m = Array.isArray(j.miss) && Array.isArray(j.diff) && isFinite(j.at) && /^\d{4}-\d\d-\d\d$/.test(j.was || "") ? cleanSnapshot(j) : null; }
    if (!m || !(m.as_of > base.as_of) || m.as_of > target()) { drop(); F.mine = null; return null; } return F.mine = m;
  }
  // 저장 요약을 읽은 바로 뒤, 전에 만들어 둔 요약이 더 새로우면 이어 쓴다
  function back() {
    if (F.base || X.snapState !== "ok" || !X.snap) return; F.base = X.snap; const m = kept(F.base); if (!m) return;
    X.snap = m; try { fillSnapPick(); } catch (e) { /* 날짜 글자만 */ }
  }
  const p0 = paintExplore; paintExplore = function () { try { back(); } catch (e) { /* 저장본 그대로 */ } const r = p0.apply(this, arguments); paint(); return r; };
  if (typeof paintSectors === "function") { const s0 = paintSectors; paintSectors = function () { const r = s0.apply(this, arguments); paint(); return r; }; }
  // 비교 탭: 그리기 바로 앞에 쓸 요약을 고르고(저장본 F.cbase 는 따로 기억), 그린 뒤 섹터 표 바로 위에 단추 줄을 둔다
  if (typeof cmpRelRender === "function" && typeof cmpRel !== "undefined") {
    const c0 = cmpRelRender; cmpRelRender = function () {
      try { if (cmpOk()) { if (!F.cbase) F.cbase = cleanSnapshot(cmpRel.snap); if (F.cbase) cmpRel.snap = kept(F.cbase) || F.cbase; } } catch (e) { if (F.cbase) cmpRel.snap = F.cbase; }
      const r = c0.apply(this, arguments), t = document.getElementById("cmpRelTable"), w = t && t.closest(".tbl"); if (w && cbar.el.nextElementSibling !== w) w.before(cbar.el); paint(); return r;
    };
    if (cmpOk() && document.getElementById("cmpRelBox")) try { cmpRelRender(); } catch (e) { /* 다음에 그릴 때 */ }
  }
  if (X.data) paintExplore();
  document.dispatchEvent(new Event("xfrpaint"));   // 맨 위 줄이 이 파일보다 먼저 그려졌으면 "시장 탐색까지 모두" 단추가 빠져 있다
})();
