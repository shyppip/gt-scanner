// watchsum.js — 관심종목 탭 맨 위 "관심종목 모아보기" 카드 (2026-12-22 13:10 개발 작업, 2026-12-26 03:16 "적은 뒤 닿은 내 가격선", 03:5x "저장 일봉 뒤 닿은 내 가격선" 더함).
// 관심종목이 10개를 넘어 줄을 다 내려 봐야 했던 것을 줄인다: 정해 둔 조건에 든 종목만 묶음별 단추로 모아 보이고, 누르면 그 종목 차트가 열린다.
// 묶음 = 저장 일봉 뒤 지금까지 닿은 내 가격선(watchPlNow) · 적은 뒤 닿은 내 가격선(최근 10거래일, pricelines.js 의 watchPlSince) · 평소의 2배 이상 움직임 · 1년 최고가 5% 안 · 1년 최저가 5% 안 · 내 가격선 3% 안 · 14일 안의 내 종목 실적·배당락 · 7일 안의 시장 일정.
// 값은 새로 계산하지 않는다: watchMoveGet(watchmove.js)·watchRangeGet(wrange.js)·watchPlDist(pricelines.js)·lagOf(status.js)·calStars(calendar.js)를 읽는다. 일정은 data/events.json·data/dividends.json. 커넥터를 새로 부르지 않는다.
// 조건은 "눈에 띄는 사실"을 고르는 표시용 숫자일 뿐이다 — 신호·점수·순위·예측·매수·매도 판단이 아니다(고정 규칙 1-6, 8절). 종목은 늘 내 순서로 놓는다. 글자는 모두 textContent.
// 2026-12-31 12:50 개발 작업: "200일선 위 · 아래" 한 줄과 "200일선 아래" 묶음 — 값은 watch.js 의 watchMa200Obj(확정 종가 마지막 200개 단순 평균)를 읽기만 한다(x.ma). 200일선은 흔한 기준일 뿐 신호·예측이 아니다.
// watchfold.js 다음, status.js 앞에서 불러온다. 계산만 하는 wsmDays·wsmBuild·wsmEvents·wsmBasis 는 node 로 테스트할 수 있다.
const WSM = { times: 2, near: 5, line: 3, mine: 14, market: 7, stars: 3 };
const wsmDays = (a, b) => Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 86400000);
// list = [{ sym, M: watchMoveGet, R: watchRangeGet, pl: watchPlDist }] (내 순서). 값이 없는 종목은 그 묶음에서 빠지고 miss 로 센다.
// 장이 쉬어 지금 가격이 하나도 없고, 받아 둔 마지막 거래일 하루(M.bar, watchmove.js wmvBar)가 있으면 가장 최근 그 날짜의 종목으로만 센다 — 다른 날의 등락을 섞지 않으려고(빠진 종목은 old, 2026-12-26)
// 지금 가격을 받은 종목이 하나라도 있으면 등락률 셈은 그 종목들로만 한다 — 며칠 전 종가의 하루 등락을 오늘 움직임과 섞지 않으려고(빠진 종목은 old)
// 받아 둔 마지막 거래일 가운데 가장 최근 날짜(없으면 "")
const wsmBarDay = L => L.reduce((d, x) => (x.M && x.M.bar && x.M.d > d ? x.M.d : d), "");
function wsmBuild(list) {
  const L = Array.isArray(list) ? list : [], o = { n: L.length, up: 0, down: 0, flat: 0, miss: [], old: [], big: [], hi: [], lo: [], line: [], lines: 0, ext: [], short: [], top: null, maUp: [], maDn: [], maNa: [], maTo: "", maMixed: false }, live = L.some(x => x.M && x.M.now), day = live ? "" : wsmBarDay(L); o.day = day;
  L.forEach(x => {
    const M = x.M, R = x.R;
    if (!M || !isFinite(M.r)) o.miss.push(x.sym);
    else if ((live && !M.now) || (day && M.d !== day)) o.old.push(x.sym);
    else {
      if (M.r >= 0.005) o.up++; else if (M.r <= -0.005) o.down++; else o.flat++;   // 화면에 보이는 두 자리 반올림 기준
      if (!o.top || Math.abs(M.r) > Math.abs(o.top.r)) o.top = { sym: x.sym, r: M.r };
      if (M.now && !M.whole) o.ext.push(x.sym);                                    // 시간외 몫만이라 하루 전체인 평소와 견주지 않는다
      else if (M.short || M.times == null) o.short.push(x.sym);
      else if (M.times >= WSM.times) o.big.push({ sym: x.sym, r: M.r, times: M.times });
    }
    if (R && R.fromHi >= -WSM.near) o.hi.push({ sym: x.sym, v: R.fromHi, span: R.full ? 0 : R.span });
    if (R && R.fromLo <= WSM.near) o.lo.push({ sym: x.sym, v: R.fromLo, span: R.full ? 0 : R.span });
    if (x.ma && isFinite(x.ma.dist) && typeof x.ma.to === "string") {                // 200일선 거리(확정 종가). 0 은 위 · 아래 어디에도 넣지 않는다
      if (o.maTo && x.ma.to !== o.maTo) o.maMixed = true; if (x.ma.to > o.maTo) o.maTo = x.ma.to;
      if (x.ma.dist > 0) o.maUp.push({ sym: x.sym, v: x.ma.dist }); else if (x.ma.dist < 0) o.maDn.push({ sym: x.sym, v: x.ma.dist });
    } else if ("ma" in x) o.maNa.push(x.sym);                                          // 확정 일봉 200개 미만 등
    if (x.pl != null && isFinite(x.pl)) { o.lines++; if (Math.abs(x.pl) <= WSM.line) o.line.push({ sym: x.sym, v: x.pl }); }
  });
  return o;
}
// today = 미국 동부 날짜. mine = 내 종목 실적·배당락(배당락은 회사가 발표한 것만), market = 별 WSM.stars 개 이상인 지표·연준 + 휴장·조기 폐장. 날짜 순
function wsmEvents(ev, div, syms, today, starsOf) {
  const items = (ev && Array.isArray(ev.items) ? ev.items : []).filter(x => x && typeof x.date === "string" && typeof x.title === "string"), left = d => wsmDays(today, d), byDay = (a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0);
  const ok = (d, n) => { const k = left(d); return k >= 0 && k <= n; }, has = new Set(syms), mine = [], market = [];
  items.forEach(x => {
    if (x.kind === "earn") { if (has.has(x.sym) && ok(x.date, WSM.mine)) mine.push({ sym: x.sym, d: x.date, left: left(x.date), what: "실적" }); }
    else if (ok(x.date, WSM.market) && (x.kind === "holiday" || ((x.kind === "econ" || x.kind === "fed") && starsOf(x) >= WSM.stars))) market.push({ d: x.date, left: left(x.date), t: x.title });
  });
  syms.forEach(s => { const h = div && div.symbols && div.symbols[s]; (h && Array.isArray(h.history) ? h.history : []).forEach(q => { if (q && q.ex && q.amount > 0 && ok(q.ex, WSM.mine)) mine.push({ sym: s, d: q.ex, left: left(q.ex), what: "배당락" }); }); });
  return { mine: mine.sort(byDay), market: market.sort(byDay) };
}
// 등락률이 무엇을 기준으로 한 값인지. hm(ms) → "13:20"
function wsmBasis(list, hm) {
  const now = list.filter(x => x.M && x.M.now), old = list.filter(x => x.M && !x.M.now), md = d => (+d.slice(5, 7)) + "/" + (+d.slice(8, 10)), days = [...new Set(old.map(x => x.M.d))].sort(), out = [];
  const day = now.length ? "" : wsmBarDay(list); if (day) return "마지막 거래일 " + md(day) + "(" + "일월화수목금토"[new Date(day + "T00:00:00Z").getUTCDay()] + ", 미국 날짜) 하루 · 정규장 종가 ÷ 앞 거래일 종가 · " + list.filter(x => x.M && x.M.d === day).length + "개";
  if (now.length) out.push("지금 가격 " + now.length + "개(가장 최근 " + hm(Math.max(...now.map(x => x.M.at))) + " 한국시간" + (now.some(x => !x.M.live) ? ", 15분 늦은 체결가 포함" : ", 실시간 참고 호가") + ")");
  if (old.length) out.push("저장 종가 " + old.length + "개(" + (days.length > 1 ? md(days[0]) + "~" : "") + md(days[days.length - 1]) + ")");
  return out.length > 1 ? out[0] + "만 셈" : out.join("");
}
// 200일선 한 줄 글. S = wsmBuild 결과 → "" (센 종목 없음) 또는 "12/17 확정 종가 기준 200일선 위 7 · 아래 4 · 200거래일 안 됨 1"
function wsmMaLine(S) {
  if (!S || !(S.maUp.length + S.maDn.length)) return "";
  const md = d => (+d.slice(5, 7)) + "/" + (+d.slice(8, 10));
  return (S.maTo ? md(S.maTo) + (S.maMixed ? "까지(종목마다 마지막 날 다름)" : "") + " 확정 종가 기준 " : "") + "200일선 위 " + S.maUp.length + " · 아래 " + S.maDn.length + (S.maNa.length ? " · 200거래일 안 됨 " + S.maNa.length : "");
}
if (typeof module !== "undefined") module.exports = { WSM, wsmDays, wsmBarDay, wsmBuild, wsmEvents, wsmBasis, wsmMaLine };

if (typeof document !== "undefined") (function () {
  const form = document.getElementById("watchForm"); if (!form || typeof books === "undefined" || typeof watchItems !== "function") return;
  const KEY = "watch-sum-open", E = { state: "idle", ev: null, div: null, divBad: false }; let open = window.innerWidth >= 820, painted = "";   // 처음 모습은 cardfold.js 와 같은 기준(휴대폰은 접힘)
  try { const v = localStorage.getItem(KEY); if (v != null) open = v === "1"; } catch (e) { /* 기억 못 해도 동작 */ }
  const st = document.createElement("style");
  st.textContent = "#wsum{background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:6px 14px 12px;display:flex;flex-direction:column;gap:10px}#wsum[hidden]{display:none}"
    + "#wsum .wsh{display:flex;align-items:center;justify-content:space-between;gap:10px;min-height:40px;width:100%;padding:0;text-align:left;font-size:15px;font-weight:600}#wsum .wsh i{font-style:normal;font-size:12px;font-weight:400;color:var(--soft);border:1px solid var(--line);border-radius:999px;padding:4px 11px}"
    + "#wsum p{margin:0;font-size:13px;color:var(--soft)}#wsum .wsl{color:var(--ink);font-size:13.5px;margin-top:-6px}#wsum .wsf{font-size:11.5px;color:var(--muted)}#wsum .wsw{color:var(--ma5)}"
    + "#wsum .wsg{display:flex;flex-direction:column;gap:6px;border-top:1px dashed var(--line);padding-top:9px}#wsum .wsg>b{font-size:12.5px;font-weight:500;color:var(--soft)}"
    + "#wsum .wsc{display:flex;flex-wrap:wrap;gap:6px}#wsum .wsc button{min-height:40px;padding:6px 12px;border:1px solid var(--line);border-radius:999px;background:var(--bg);font-size:13px;display:inline-flex;align-items:center;gap:6px}#wsum .wsc button b{font-weight:600}#wsum .wsc small{font-size:11.5px;color:var(--soft)}"
    + "#wsum ul{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:4px}#wsum li{display:grid;grid-template-columns:auto minmax(0,1fr);gap:10px;font-size:13px}#wsum li .num{color:var(--soft);font-family:var(--body);white-space:nowrap;min-width:98px}";
  document.head.appendChild(st);
  const el = (tag, cls, text) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; return x; };
  const pct = (v, k) => (v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(k == null ? 1 : k) + "%", tone = v => (v < 0 ? "down" : v > 0 ? "up" : "");
  const hm = ms => { const k = new Date(ms + 9 * 3600000), p = n => String(n).padStart(2, "0"); return p(k.getUTCHours()) + ":" + p(k.getUTCMinutes()); };
  const ask = (fn, s) => { try { return typeof window[fn] === "function" ? window[fn](s) : null; } catch (e) { return null; } };
  const when = x => (+x.d.slice(5, 7)) + "/" + (+x.d.slice(8, 10)) + "(" + "일월화수목금토"[new Date(x.d + "T00:00:00Z").getUTCDay()] + ")" + (x.left ? " " + x.left + "일 뒤" : " 미국 오늘");
  const box = el("section"); box.id = "wsum"; box.setAttribute("aria-label", "관심종목 모아보기"); box.hidden = true; form.before(box);
  async function load() {
    if (E.state === "loading" || E.state === "ok") return; E.state = "loading";
    try { const r = await fetch("data/events.json", { cache: "no-store" }); if (!r.ok) throw new Error(String(r.status)); E.ev = await r.json(); E.state = "ok"; } catch (e) { E.state = "failed"; }
    try { const r = await fetch("data/dividends.json", { cache: "no-store" }); if (!r.ok) throw new Error(String(r.status)); E.div = await r.json(); E.divBad = false; } catch (e) { E.div = null; E.divBad = true; }
    paint();
  }
  function paint() {
    if (typeof watchReady !== "undefined" && !watchReady) return;
    const all = watchItems(order, W.docs).map(x => x.sym), syms = all.filter(s => books[s]); if (!syms.length) { box.hidden = true; return; }
    const list = syms.map(sym => ({ sym, M: ask("watchMoveGet", sym), R: ask("watchRangeGet", sym), pl: ask("watchPlDist", sym), ma: (() => { try { return typeof watchMa200Obj === "function" ? watchMa200Obj(books[sym].rows) : null; } catch (e) { return null; } })() })), S = wsmBuild(list), HIT = syms.flatMap(sym => (ask("watchPlSince", sym) || []).map(x => ({ sym, x, what: String(x.p) }))), HITN = syms.flatMap(sym => (ask("watchPlNow", sym) || []).map(x => ({ sym, x, what: "n" + x.p }))), DK = syms.reduce((n, sym) => n + (ask("watchPlUnknown", sym) || 0), 0);
    let today = "", late = []; try { today = marketNow().et.ymd; late = !S.day && S.up + S.down + S.flat > 0 && !list.some(x => x.M && x.M.now) ? syms.filter(s => lagOf(s) > 0) : []; } catch (e) { /* 날짜를 모르면 일정 묶음만 비운다 */ }
    const V = today && E.ev ? wsmEvents(E.ev, E.div, all, today, x => { try { return calStars(x, 0).n; } catch (e) { return 0; } }) : { mine: [], market: [] };
    let stale = ""; try { const Z = wnSpan(syms.map(s => ask("watchNowGet", s)), Date.now()); if (Z.n && Z.old === Z.n) stale = wnDay(Z.last); } catch (e) { /* 받은 값이 없는 것으로 본다 */ }   // 받았지만 주말 · 휴장이라 모두 6시간 넘은 값
    const key = JSON.stringify([open, S, HIT, HITN, DK, V, E.state, E.divBad, late, wsmBasis(list, hm), stale]); if (key === painted && !box.hidden) return; painted = key;
    const had = box.contains(document.activeElement) ? document.activeElement.dataset.wsk : ""; box.hidden = false; box.textContent = "";
    const h = el("button", "wsh", "관심종목 모아보기"); h.type = "button"; h.dataset.wsk = "head"; h.setAttribute("aria-expanded", String(open)); h.appendChild(el("i", "", open ? "접기" : "펼치기")); box.appendChild(h);
    const p = el("p", "wsl"); [["오름 ", S.up, "up"], [" · 내림 ", S.down, "down"]].forEach(([t, n, c]) => { p.appendChild(document.createTextNode(t)); p.appendChild(el("b", "num " + (n ? c : ""), String(n))); });
    p.appendChild(document.createTextNode((S.flat ? " · 그대로 " + S.flat : "") + (S.miss.length ? " · 값 없음 " + S.miss.length : "") + (S.old.length ? (S.day ? " · 그날 값 없음 " : " · 지금 가격 없음 ") + S.old.length : ""))); if (S.top) { p.appendChild(document.createTextNode(" · 가장 크게 " + S.top.sym + " ")); p.appendChild(el("b", "num " + tone(S.top.r), pct(S.top.r, 2))); }
    box.appendChild(p); box.appendChild(el("p", "wsf", "등락률 기준: " + wsmBasis(list, hm)));
    const maLine = wsmMaLine(S); if (maLine) box.appendChild(el("p", "wsf wsma", maLine + " (200거래일 단순 평균과 견줌 · 흔한 기준일 뿐 신호 아님)"));
    if (S.day) box.appendChild(el("p", "wsf", stale ? "장이 쉬어 새 거래가 없습니다(마지막 체결 " + stale + " 한국시간). 장이 다시 열리면 지금 가격으로 셉니다." : "지금 가격이 없어 마지막 거래일로 셉니다."));
    if (late.length) box.appendChild(el("p", "wsf wsw", (stale ? "장이 쉬어 새 거래가 없습니다(마지막 체결 " + stale + " 한국시간). 오름 · 내림은 " : "지금 가격을 아직 받지 못해 ") + "저장된 마지막 거래일의 등락률입니다(최신 거래일보다 늦음)"));
    if (!open) { const C = [["저장 일봉 뒤 닿은 내 가격선", HITN], ["적은 뒤 닿은 내 가격선", HIT], ["평소의 " + WSM.times + "배 이상", S.big], ["1년 최고가 근처", S.hi], ["1년 최저가 근처", S.lo], ["내 가격선 근처", S.line], ["실적·배당락", V.mine], ["시장 일정", V.market]].filter(x => x[1].length);
      box.appendChild(el("p", "", C.length ? C.map(x => x[0] + " " + x[1].length).join(" · ") : "지금 조건에 든 종목·일정 없음")); }
    if (open) {
      const none = [], group = (name, L, draw) => { if (!L.length) { none.push(name); return; } const g = el("div", "wsg"); g.appendChild(el("b", "", name)); const c = el("div", "wsc"); L.forEach(x => { const b = el("button"); b.type = "button"; b.dataset.wso = x.sym; b.dataset.wsk = name + x.sym + (x.what || ""); b.setAttribute("aria-label", x.sym + " 차트 열기"); b.appendChild(el("b", "", x.sym)); draw(b, x); c.appendChild(b); }); g.appendChild(c); box.appendChild(g); };
      const side = (b, x) => { b.appendChild(el("span", "num", pct(x.v))); if (x.span) b.appendChild(el("small", "", "저장 " + x.span + "일")); };
      if (HITN.length) group("저장 일봉 뒤 지금까지 닿은 내 가격선", HITN, (b, h) => { if (h.x.t) b.appendChild(el("span", "", h.x.t)); b.appendChild(el("span", "num", "$" + h.x.p.toFixed(h.x.p < 1 ? 4 : 2))); b.appendChild(el("small", "", (h.x.now ? h.x.now : (+h.x.day.slice(5, 7)) + "/" + (+h.x.day.slice(8, 10))) + (h.x.dir === "up" ? " 아래에서" : h.x.dir === "down" ? " 위에서" : ""))); });
      if (S.lines && (HIT.length || !DK)) group("적은 뒤 닿은 내 가격선(최근 " + (typeof PL_SINCE_DAYS === "number" ? PL_SINCE_DAYS : 10) + "거래일 일봉)", HIT, (b, h) => { if (h.x.t) b.appendChild(el("span", "", h.x.t)); b.appendChild(el("span", "num", "$" + h.x.p.toFixed(h.x.p < 1 ? 4 : 2))); b.appendChild(el("small", "", (+h.x.day.slice(5, 7)) + "/" + (+h.x.day.slice(8, 10)) + (h.x.dir === "up" ? " 아래에서" : h.x.dir === "down" ? " 위에서" : ""))); });
      if (S.lines && DK) box.appendChild(el("p", "", "내 가격선 " + DK + "개는 적은 뒤에 닿았는지 아직 모릅니다(적은 날 뒤의 확정 일봉이 없거나, 적은 날을 모르거나, 분할 앞 가격)."));
      group("평소의 " + WSM.times + "배 이상 움직임", S.big, (b, x) => { b.appendChild(el("span", "num " + tone(x.r), pct(x.r))); b.appendChild(el("small", "", x.times.toFixed(1) + "배")); });
      group("1년 최고가에서 " + WSM.near + "% 안", S.hi, side); group("1년 최저가에서 " + WSM.near + "% 안", S.lo, side);
      if (S.lines) group("내 가격선까지 " + WSM.line + "% 안", S.line, side);
      if (S.maUp.length + S.maDn.length) group("200일선 아래(확정 종가)", S.maDn, (b, x) => { b.appendChild(el("span", "num down", pct(x.v))); });
      if (E.state === "ok") {
        group(WSM.mine + "일 안에 내 종목 실적·배당락", V.mine, (b, x) => { b.appendChild(el("span", "", x.what)); b.appendChild(el("small", "num", when(x))); });
        if (V.market.length) { const g = el("div", "wsg"), u = el("ul"); g.appendChild(el("b", "", WSM.market + "일 안에 시장 일정 (미국 날짜)")); V.market.forEach(x => { const li = el("li"); li.appendChild(el("span", "num", when(x))); li.appendChild(el("span", "", x.t)); u.appendChild(li); }); g.appendChild(u); box.appendChild(g); } else none.push(WSM.market + "일 안에 시장 일정");
      } else box.appendChild(el("p", E.state === "failed" ? "wsw" : "", E.state === "failed" ? "일정 파일(data/events.json)을 읽지 못해 실적·시장 일정은 빠졌습니다." : "일정을 불러오는 중…"));
      if (none.length) box.appendChild(el("p", "", "지금 해당 없음: " + none.join(" / ")));
      box.appendChild(el("p", "wsf", (S.old.length ? (S.day ? "그날 값이 없어" : "지금 가격이 없어") + " 등락률 셈에서 뺀 종목: " + S.old.join(", ") + ". " : "") + (S.ext.length ? "시간외 몫만 받아 평소와 견주지 않은 종목: " + S.ext.join(", ") + ". " : "") + (S.short.length ? "표본이 적어 평소를 모르는 종목: " + S.short.join(", ") + ". " : "")
        + (E.divBad ? "배당 파일을 읽지 못해 배당락은 빠졌습니다. " : "") + "최고·최저가는 저장 일봉의 장중 값(분할 조정)과 견줍니다. " + (S.maUp.length + S.maDn.length ? "200일선 거리는 실시간 값을 뺀 확정 종가 ÷ 그날까지 200거래일 단순 평균 − 1 이며, 관심종목 정렬 \"200일선 아래로 먼 순\"과 같은 셈입니다. " : "") + (E.ev && E.ev.updated_at_kst ? "일정은 " + E.ev.updated_at_kst + " 확인분이며 바뀔 수 있고, 날짜가 안 잡힌 실적은 나오지 않습니다. " : "") + "조건에 든 종목을 내 순서대로 모은 것일 뿐 매수·매도 신호가 아닙니다."));
    }
    if (had) { const f = [...box.querySelectorAll("button")].find(b => b.dataset.wsk === had); if (f) f.focus({ preventScroll: true }); }
  }
  box.addEventListener("click", e => {
    const o = e.target.closest("button[data-wso]"); if (o) { openChart(o.dataset.wso); return; }
    if (e.target.closest(".wsh")) { open = !open; try { localStorage.setItem(KEY, open ? "1" : "0"); } catch (x) { /* 기억만 못 함 */ } paint(); }
  });
  const safe = () => { try { paint(); } catch (e) { /* 이 카드가 실패해도 목록은 그대로 */ } };
  window.paintWatchSum = safe;
  if (typeof renderWatch === "function") { const w0 = renderWatch; renderWatch = function () { const v = w0.apply(this, arguments); safe(); return v; }; }
  const prev = onShow.watch; onShow.watch = function () { if (prev) prev(); load(); safe(); };
  setInterval(() => { if (!document.hidden && currentTab === "watch") safe(); }, 3000);   // 지금 가격은 1분마다 온다(watchnow.js). 값이 같으면 다시 그리지 않는다
  document.addEventListener("books-ready", safe);
})();
