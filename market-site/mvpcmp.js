// mvpcmp.js — 비교 탭 "시장 몫 · 종목 몫" 표 (2026-12-25 개발 작업).
// 관심종목마다 하루 등락률을 시장 몫(베타 × 그날 QQQ 등락률)과 종목 몫(나머지)으로 나눠 한 표로 견준다. 차트 탭 "오늘 움직임, 시장 몫과 종목 몫"과 같은 함수(movesize.js mvpCalc·mvpLive, betaroll.js btrPair·btrStat) — 셈을 이 파일에 따로 만들지 않는다.
// 날: 최근 5거래일 가운데 고른다. 받아 둔 지금 가격이 종목과 QQQ 모두에 있으면 "오늘"도 고를 수 있다(watchnow.js 가 받아 둔 값만 읽음 — 커넥터를 새로 부르지 않는다). 고르지 않으면 "오늘"이 있을 때 오늘, 없으면 마지막 거래일.
// 베타는 늘 그날 앞 60거래일로만 잰다(뒷날 자료를 쓰지 않음). 고른 날은 기억하지 않는다(날짜가 날마다 바뀌므로).
// "5일 합"(2026-12-25): 최근 5거래일을 한 묶음으로 본다. 날마다 나눈 몫에 그날 앞까지 불어난(줄어든) 금액을 곱해 더한다 — 그래야 두 몫의 합이 실제 5거래일 등락률과 꼭 같다. 단순히 % 를 더하지 않는다. "오늘"은 넣지 않는다(확정 종가만).
// 나눈 값은 산수일 뿐 원인이 아니다 — 업종 전체가 움직인 몫도 종목 몫에 들어간다. 예측·점수·순위·매수·매도 판단을 만들지 않는다. 글자는 textContent 로만 넣는다.
// 기준 고르기(2026-12-25): QQQ · SOXX(반도체 ETF). 고른 기준은 movesize.js 의 mvpRef 가 기억하고 차트 탭 칸과 함께 쓴다. SOXX 면 "시장 몫"을 "반도체 몫"으로 적는다(셈은 같음).
// "셋으로"(2026-12-25): 시장 몫 · 반도체만의 몫 · 종목 몫. 셈은 movesize.js mvpTri(짝에 c 가 있으면 mvpOne 이 부름). 칸이 좁아 "평소의 몇 배"는 종목 몫 아래에 작게 적는다.
// movesize.js·betaroll.js·compare.js(cmpScope*·cmpColor·cddGoTo)·daygrid.js 다음에 불러온다. mpcDates·mpcRow·mpcSum·mpcSort·mpcCount 는 node 로 테스트할 수 있다.
const MPC_KEYS = ["order", "a", "mkt", "chip", "own", "times"], MPC_DAYS = 5, MPC_BIG = 2;
// 종목마다의 하루 등락 묶음(btrPair 결과) 목록 → 고를 수 있는 날(최신이 앞, k개까지)
function mpcDates(list, k) { const s = {}; list.forEach(P => P.forEach(x => { s[x.d] = 1; })); return Object.keys(s).sort().reverse().slice(0, k); }
// 한 종목 한 날. pairs = btrPair(종목, QQQ), day = "YYYY-MM-DD", live = {a, b, day}(비율, 지금 가격으로 볼 때만), calc = mvpCalc, stat = btrStat
// → {sym, ok, why("none" 그날 일봉 없음 | "few" 베타를 잴 날 모자람), n(그날 앞 거래일 수), a·b·mkt·own(%), beta, bLo, bHi, times, med(%), ge, past}
function mpcRow(sym, pairs, day, live, calc, stat) {
  const r = { sym, ok: false, why: "none", n: 0, a: null, b: null, mkt: null, own: null, beta: null, bLo: null, bHi: null, times: null, med: null, ge: null, past: 0, c: null, chip: null, cBeta: null, weak: false };
  const x = live || pairs.find(p => p.d === day); if (!x) return r;
  const d = live ? live.day : day, P = pairs.filter(p => p.d < d), C = calc(P, x.a, x.b, stat, x.c); r.n = P.length;
  if (!C) { r.why = "few"; return r; }
  return Object.assign(r, { ok: true, why: "", a: C.a * 100, b: C.b * 100, mkt: C.mkt * 100, own: C.own * 100, beta: C.beta, bLo: C.bLo, bHi: C.bHi, times: C.few ? null : C.times, med: C.few ? null : C.med * 100, ge: C.few ? null : C.ge, past: C.n }, C.chip == null ? null : { c: C.c * 100, chip: C.chip * 100, cBeta: C.cBeta, weak: C.weak });
}
// 한 종목 여러 날 묶음. dates = 이어지는 거래일(오래된 날이 앞), one = mvpOne, stat = btrStat, mid = mvMed(가운데 값), M = MVP
// 묶음 등락 = (1+a1)(1+a2)… − 1 = Σ a_t × 그날 앞까지의 배수 → a_t 를 시장 몫과 종목 몫으로 갈라 같은 배수를 곱해 더한다(합이 꼭 맞음). 베타는 날마다 그날 앞 M.win 거래일.
// 평소 = 이 묶음이 시작되기 전에 끝난 같은 길이 묶음들(많으면 M.win 개, 하루씩 밀어 서로 겹침)의 종목 몫 크기의 가운데 값. M.few 개 미만이면 "표본 부족"(times null)
function mpcSum(sym, pairs, dates, one, stat, mid, M) {
  const k = dates.length, r = Object.assign(mpcRow(sym, [], "", null), { bMin: null, bMax: null }), i0 = pairs.findIndex(p => p.d === dates[0]);
  if (!k || i0 < 0 || dates.some((d, j) => !pairs[i0 + j] || pairs[i0 + j].d !== d)) return r;
  r.n = i0; const memo = {}, day = t => (t in memo ? memo[t] : (memo[t] = one(pairs.slice(0, t), pairs[t].a, pairs[t].b, stat, pairs[t].c)));
  const tri = pairs[i0].c != null, run = s => { let g = 1, q = 1, h = 1, mkt = 0, own = 0, chip = 0; const bs = [], cs = []; for (let t = s; t < s + k; t++) { const o = day(t); if (!o) return null; mkt += o.mkt * g; own += o.own * g; if (tri) { chip += o.chip * g; h *= 1 + o.c; cs.push(o.cBeta); } g *= 1 + o.a; q *= 1 + o.b; bs.push(o.beta); } return { a: g - 1, b: q - 1, c: h - 1, mkt, own, chip, bs, cs }; };
  const C = run(i0); if (!C) { r.why = "few"; return r; }
  const past = []; for (let s = Math.max(M.win, i0 - k + 1 - M.win); s + k <= i0; s++) { const o = run(s); if (o) past.push(Math.abs(o.own)); }
  const ok = past.length >= M.few, med = ok ? mid(past) : null, x = Math.abs(C.own);
  return Object.assign(r, { ok: true, why: "", a: C.a * 100, b: C.b * 100, mkt: C.mkt * 100, own: C.own * 100, beta: C.bs.reduce((u, v) => u + v, 0) / k, bMin: Math.min(...C.bs), bMax: Math.max(...C.bs), times: med > 0 ? x / med : null, med: ok ? med * 100 : null, ge: ok ? past.filter(v => v >= x).length : null, past: past.length }, tri ? { c: C.c * 100, chip: C.chip * 100, cBeta: C.cs.reduce((u, v) => u + v, 0) / k, weak: !!day(i0 + k - 1).weak } : null);
}
// 값으로 줄을 세운다. 값이 없는 줄은 늘 맨 아래, 입력은 바꾸지 않는다. 같은 값이면 내 순서
function mpcSort(rows, key, dir) {
  if (key === "order" || MPC_KEYS.indexOf(key) < 0) return rows.slice();
  return rows.map((x, i) => ({ x, i, v: x[key] })).sort((p, q) => (p.v == null) - (q.v == null) || (p.v == null ? 0 : (p.v - q.v) * dir) || p.i - q.i).map(o => o.x);
}
// 요약: 종목 몫의 크기가 시장 몫보다 큰 종목(own)·아닌 종목(mkt), 종목 몫이 평소의 MPC_BIG 배 이상인 종목(big), 등락과 종목 몫의 방향이 다른 종목(anti), 나누지 못한 종목(skip)
function mpcCount(rows) {
  const L = rows.filter(x => x.ok), big = v => Math.abs(v), pick = f => L.filter(f).map(x => x.sym);
  return { n: L.length, own: pick(x => big(x.own) > big(x.mkt)), mkt: pick(x => big(x.own) <= big(x.mkt)), big: pick(x => x.times != null && x.times >= MPC_BIG), anti: pick(x => x.a * x.own < 0), skip: rows.filter(x => !x.ok).map(x => x.sym) };
}
// 셋으로 나눈 줄에서 크기가 가장 큰 몫별 종목 {mkt, chip, own}(크기가 같으면 앞의 것)
function mpcTop(rows) { const r = { mkt: [], chip: [], own: [] }; rows.filter(x => x.ok && x.chip != null).forEach(x => { r[["mkt", "chip", "own"].reduce((p, k) => (Math.abs(x[k]) > Math.abs(x[p]) ? k : p))].push(x.sym); }); return r; }
if (typeof module !== "undefined") module.exports = { MPC_KEYS, MPC_DAYS, MPC_BIG, mpcDates, mpcRow, mpcSum, mpcSort, mpcCount, mpcTop };

if (typeof document !== "undefined" && typeof onShow !== "undefined") (function () {
  const S = { key: "order", dir: -1, day: null }; let seen = "";   // day = null(저절로) | "live" | "sum" | 날짜
  const make = (tag, text, cls) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; return x; };
  const $id = id => document.getElementById(id), md = d => d.slice(5).replace("-", "/"), pct = v => (v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(2) + "%", tone = v => "num " + (v < 0 ? "down" : v > 0 ? "up" : ""), names = L => (L.length ? "(" + L.join("·") + ")" : "");
  const now = s => { try { return typeof window.watchNowGet === "function" ? window.watchNowGet(s) : null; } catch (e) { return null; } };
  const etDay = ms => { try { return new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(ms)); } catch (e) { return ""; } };
  const hm = ms => { const k = new Date(ms + 9 * 3600000), p = n => String(n).padStart(2, "0"); return p(k.getUTCHours()) + ":" + p(k.getUTCMinutes()); };
  const syms0 = () => cmpScopeNow().filter(s => s !== MVP.ref && !mvpRef.refs().includes(s)), keyOf = () => mvpRef.pick() + "," + syms0().concat(mvpRef.refs()).map(s => { const g = now(s); return g && Date.now() - g.at <= MV_KEEP ? s + g.at + "|" + g.price : ""; }).join(",");
  const liveOf = s => { const g = now(s), q = now(mvpRef.now()), c = mvpRef.tri() ? now(MVP.chip) : null; return mvpLive(g, q, Date.now(), etDay) || (mvpRef.tri() && mvpLive(g, c, Date.now(), etDay)) ? null : { a: g.pct / 100, b: q.pct / 100, c: c ? c.pct / 100 : null, day: etDay(g.at), at: g.at, rt: !!g.live }; };
  function box() {
    let b = $id("cmpMpcBox");
    if (!b) {
      if (!$id("cmpFoot")) return null;
      b = make("section"); b.id = "cmpMpcBox"; b.setAttribute("aria-label", "시장 몫과 종목 몫 견주기");
      const st = make("style"), T = "#cmpMpcTable";
      st.textContent = "#cmpMpcBox{display:flex;flex-direction:column;gap:10px}#cmpMpcBox .dsh{margin:8px 0 -2px;font-size:15px}#cmpMpcDay{align-self:flex-start;flex-wrap:wrap}#cmpMpcRef{display:flex}#cmpMpcRef button{min-height:36px}#cmpMpcDay button{min-height:36px}@media (max-width:430px){#cmpMpcDay{border-radius:22px}#cmpMpcDay button{padding-left:8px;padding-right:8px}}"
        + "#view-compare.ui2col>#cmpMpcBox{grid-column:1/-1;grid-row:51}"   // 넓은 화면 2단: "날마다 등락"(ui.js 50번째 줄) 아래 가로 전체
        + T + "{table-layout:fixed;width:100%}" + T + " th," + T + " td{white-space:nowrap}" + T + " thead th{padding:0;vertical-align:bottom}" + T + " thead th:first-child{width:23%}"
        + T + " thead th button{width:100%;min-height:44px;padding:9px 6px 9px 0;font-size:11.5px;line-height:1.3;text-align:right;color:var(--soft);white-space:normal;word-break:keep-all}" + T + " thead th:first-child button{text-align:left;padding-left:12px}"
        + T + " thead th button span," + T + " thead th button small{display:block}" + T + " thead th button small{font-size:10.5px;font-weight:400;color:var(--muted)}" + T + " thead th[aria-sort] button span{color:var(--ink);font-weight:600}"
        + T + " tbody th{vertical-align:top}" + T + " tbody th .go{padding:9px 2px 0 12px}" + T + " tbody th small{display:block;padding:0 2px 9px 29px;font-size:10.5px;font-weight:400;color:var(--muted);text-align:left}"
        + T + " td{padding:9px 6px 9px 0;font-size:12.5px;vertical-align:top}" + T + " td small{display:block;font-family:var(--body);font-size:10.5px;font-weight:400;color:var(--muted);line-height:1.4;white-space:normal;word-break:keep-all}"
        + T + " td.mpcbig{color:var(--ma5)}" + T + " td small.mpcbig{color:var(--ma5)}" + T + " td.soft{color:var(--muted);font-family:var(--body);font-size:12px;white-space:normal}"
        + "@media (max-width:379px){" + T + " tbody th .go{padding-left:8px;gap:4px;font-size:12px}" + T + " tbody th small{padding-left:22px}" + T + " thead th:first-child button{padding-left:8px}" + T + " td{padding-right:4px;font-size:11.5px}" + T + " td small{font-size:10px}" + T + " thead th button{padding-right:4px}}";
      b.appendChild(st);
      b.appendChild(make("h2", "시장 몫 · 종목 몫", "dsh"));
      const g = make("div", null, "seg"); g.id = "cmpMpcDay"; g.setAttribute("role", "group"); g.setAttribute("aria-label", "나눌 날"); const rf = make("div"); rf.id = "cmpMpcRef"; b.appendChild(rf); b.appendChild(g);
      b.appendChild(cmpScopeSeg("cmpMpcScope", "시장 몫과 종목 몫"));
      const put = (tag, id, cls) => { const x = make(tag, null, cls); x.id = id; b.appendChild(x); return x; };
      put("p", "cmpMpcSum", "foot").setAttribute("role", "status");
      const t = make("table"); t.id = "cmpMpcTable"; put("div", "cmpMpcWrap", "tbl").appendChild(t);
      put("p", "cmpMpcFoot", "foot");
      b.addEventListener("click", e => {
        const r = e.target.closest("button[data-mvpb]"); if (r) { mvpRef.set(r.dataset.mvpb); const f = b.querySelector('[data-mvpb="' + mvpRef.pick() + '"]'); if (f) f.focus({ preventScroll: true }); return; }
        const d = e.target.closest("button[data-mpcd]"), s = e.target.closest("button[data-mpcs]"), o = e.target.closest("button[data-mpco]");
        if (d) { S.day = d.dataset.mpcd; paint(); }
        else if (s) { const k = s.dataset.mpcs; if (k !== "order" && S.key === k) S.dir *= -1; else { S.key = k; S.dir = -1; } paint(); }
        else if (o) openChart(o.dataset.mpco);
      });
    }
    const a = ["cmpDgrBox", "cmpRkrBox", "cmpRtdBox", "cmpVrlBox", "cmpMcxBox", "cmpRelBox", "cmpFoot"].map($id).find(Boolean);   // 비교 탭 맨 아래
    if (a && b.previousElementSibling !== a) a.after(b);
    return b;
  }
  // 내보내기 칸(cmpexport.js, kind "mvp")에 정렬한 줄을 넘긴다. 표를 못 그렸으면 빈 줄을 넘겨 칸을 숨긴다(2026-12-25)
  const give = info => { try { if (typeof cmpExpGive === "function") cmpExpGive("mvp", info || { rows: [] }); } catch (e) { /* 내보내기 칸이 실패해도 표는 그대로 */ } };
  function draw() {
    try { cmpScopePaint(); } catch (e) { /* 범위 버튼 글자만 못 맞춤 */ }
    const t = $id("cmpMpcTable"), sum = $id("cmpMpcSum"), wrap = $id("cmpMpcWrap"), foot = $id("cmpMpcFoot"), seg = $id("cmpMpcDay"); t.textContent = ""; foot.textContent = ""; seg.textContent = ""; wrap.hidden = true; seg.hidden = true;
    seen = keyOf(); const R = mvpRef.now(), W = mvpWord(R), chip = R === MVP.chip, tri = mvpRef.tri(), T3 = "반도체만의 몫", rf = $id("cmpMpcRef"); rf.textContent = ""; rf.appendChild(mvpRef.seg());
    const Q = books[MVP.ref], syms = syms0(); if (!Q || !Q.rows) { sum.textContent = "QQQ 일봉이 없어 나눌 수 없습니다."; return; }
    if (S.key === (tri ? "times" : "chip")) S.key = "order";   // 지금 보기에 없는 칸으로 줄을 세우고 있었으면 내 순서로
    const CR = tri ? mvpRef.rows(MVP.chip) : null, RR = tri && !CR.length ? CR : mvpRef.rows(R); if (!RR.length) { sum.textContent = mvpRef.state() === "bad" ? "SOXX 종가를 읽지 못했습니다. '" + (tri ? "셋으로" : "반도체(SOXX)") + "' 단추를 다시 누르면 다시 읽습니다." : "SOXX 종가를 읽는 중입니다."; return; }
    if (!syms.length) { sum.textContent = cmpScope === "picked" && !cmpScopeNow().length ? CMP_SCOPE_EMPTY : mvpRef.refs().join(" · ") + " 말고 나눌 종목이 없습니다."; return; }
    const pairs = {}, lv = {}; syms.forEach(s => { pairs[s] = tri ? mvpTriPairs(books[s].rows, RR, CR, btrPair) : btrPair(books[s].rows, RR); lv[s] = liveOf(s); });
    const dates = mpcDates(syms.map(s => pairs[s]), MPC_DAYS), any = syms.some(s => lv[s]); if (!dates.length) { sum.textContent = R + " 와 날짜가 겹치는 일봉이 없습니다."; return; }
    const span = dates.length === MPC_DAYS ? dates.slice().reverse() : null;   // "5일 합"에 넣을 날(오래된 날이 앞). 5일이 안 되면 단추를 내지 않는다
    if (S.day && !(S.day === "live" ? any : S.day === "sum" ? span : dates.includes(S.day))) S.day = null;
    const day = S.day || (any ? "live" : dates[0]), live = day === "live", all5 = day === "sum";
    seg.hidden = false; (any ? [["live", "오늘"]] : []).concat(dates.map(d => [d, md(d)]), span ? [["sum", MPC_DAYS + "일 합"]] : []).forEach(([v, n]) => { const x = make("button", n); x.type = "button"; x.dataset.mpcd = v; x.setAttribute("aria-pressed", String(v === day)); seg.appendChild(x); });
    const none = { sym: "", ok: false, why: "live", n: 0 }, rows = syms.map(s => all5 ? mpcSum(s, pairs[s], span, mvpOne, btrStat, mvMed, MVP) : (live && !lv[s] ? Object.assign({}, none, { sym: s }) : mpcRow(s, pairs[s], day, live ? lv[s] : null, mvpCalc, btrStat))), C = mpcCount(rows);
    wrap.hidden = false; t.setAttribute("aria-label", (live ? "오늘" : all5 ? "최근 " + MPC_DAYS + "거래일" : day) + " 종목별 등락률, " + W + (tri ? ", " + T3 : "") + ", 종목 몫, 종목 몫이 평소의 몇 배인지");
    const cols = [["order", "종목", ""], ["a", "등락", live ? "전일 대비" : all5 ? MPC_DAYS + "거래일" : "하루"], ["mkt", W, all5 ? "날마다 더함" : "베타×" + R], ["own", "종목 몫", "나머지"], ["times", "종목 몫", "평소의 몇 배"]], hr = make("tr"); if (tri) cols.splice(3, 2, ["chip", T3, all5 ? "날마다 더함" : "SOXX 따로"], ["own", "종목 몫", "나머지"]);
    cols.forEach(h => { const th = make("th"), bt = make("button"), on = S.key === h[0] && h[0] !== "order"; th.scope = "col"; bt.type = "button"; bt.dataset.mpcs = h[0];
      bt.appendChild(make("span", h[1] + (on ? (S.dir > 0 ? " ▲" : " ▼") : ""))); if (h[2]) bt.appendChild(make("small", h[2]));
      bt.setAttribute("aria-label", h[0] === "order" ? "내 순서로 되돌리기" : h[1] + " " + h[2] + " 순으로 정렬"); if (on) th.setAttribute("aria-sort", S.dir > 0 ? "ascending" : "descending"); th.appendChild(bt); hr.appendChild(th); });
    t.appendChild(make("thead")).appendChild(hr); const tb = t.appendChild(make("tbody"));
    const sorted = mpcSort(rows, S.key, S.dir); sorted.forEach(x => {
      const tr = make("tr"), th = make("th"), go = make("button", null, "go"); th.scope = "row"; go.type = "button"; go.dataset.mpco = x.sym;
      const dot = make("i"); dot.style.background = cmpColor(x.sym); go.appendChild(dot); go.appendChild(document.createTextNode(x.sym)); th.appendChild(go); th.appendChild(make("small", x.ok ? "베타 " + x.beta.toFixed(2) : "\u00a0")); tr.appendChild(th); tb.appendChild(tr);
      if (!x.ok) { const td = make("td", x.why === "live" ? "지금 가격이 없거나 " + mvpRef.refs().join(" · ") + " 와 잰 때가 달라 나누지 않음" : x.why === "few" ? "표본 부족: " + (all5 ? "첫날" : "그날") + " 앞 거래일이 " + x.n + "일뿐(" + MVP.win + "일부터)" : (all5 ? "5거래일 가운데 일봉이 없는 날이 있음" : "그날 일봉이 없음"), "soft"); td.colSpan = cols.length - 1; tr.appendChild(td); return; }
      tr.appendChild(make("td", pct(x.a), tone(x.a)));
      const m = make("td", pct(x.mkt), tone(x.mkt)); if (x.bLo != null) m.title = "베타 " + x.beta.toFixed(2) + "(어림 범위 " + x.bLo.toFixed(2) + " ~ " + x.bHi.toFixed(2) + ") × " + R + " " + pct(x.b); else if (all5) m.title = "날마다 다시 잰 베타 " + x.bMin.toFixed(2) + " ~ " + x.bMax.toFixed(2); tr.appendChild(m);
      if (tri) {
        const c = make("td", pct(x.chip), tone(x.chip)); c.appendChild(make("small", x.weak ? "관련 약함" : "베타 " + x.cBeta.toFixed(2))); c.title = "반도체 베타 " + x.cBeta.toFixed(2) + (all5 ? "(" + MPC_DAYS + "일 평균)" : "") + (x.weak ? ", 어림 범위에 0이 들어 있음" : ""); tr.appendChild(c);
        const o = make("td", pct(x.own), tone(x.own)); o.appendChild(make("small", x.times == null ? "표본 부족" : "평소의 " + x.times.toFixed(1) + "배", x.times != null && x.times >= MPC_BIG ? "mpcbig" : "")); if (x.med != null) o.title = "평소 ±" + x.med.toFixed(2) + "%"; tr.appendChild(o); return;
      }
      tr.appendChild(make("td", pct(x.own), tone(x.own)));
      const k = make("td", x.times == null ? "–" : x.times.toFixed(1) + "배", "num" + (x.times != null && x.times >= MPC_BIG ? " mpcbig" : "")); k.appendChild(make("small", x.med == null ? "표본 부족" : "평소 ±" + x.med.toFixed(2) + "%")); if (x.ge != null) k.title = "앞선 " + x.past + (all5 ? "개 묶음(서로 겹침) 중" : "거래일 중") + " 이만큼 이상이던 " + (all5 ? "묶음 " + x.ge + "개" : "날 " + x.ge + "일"); tr.appendChild(k);
    });
    const top = mpcTop(rows), q = rows.find(x => x.ok), at = live ? syms.filter(s => lv[s]).map(s => lv[s].at) : [];
    sum.textContent = !C.n ? (all5 ? "이 기간을 나눌 수 있는 종목이 없습니다." : "이날 나눌 수 있는 종목이 없습니다.") : (live ? "오늘" : all5 ? md(span[0]) + " ~ " + md(dates[0]) + " " + MPC_DAYS + "거래일" : md(day)) + " " + R + " " + pct(q.b) + (tri ? " · SOXX " + pct(q.c) + ". 가장 큰 몫이 " + W + "인 종목 " + top.mkt.length + "개" + names(top.mkt) + " · " + T3 + "인 종목 " + top.chip.length + "개" + names(top.chip) + " · 종목 몫인 종목 " + top.own.length + "개" + names(top.own) : ". 종목 몫이 " + W + "보다 큰 종목 " + C.own.length + "개" + names(C.own) + " · " + W + "이 같거나 더 큰 종목 " + C.mkt.length + "개" + names(C.mkt)) + ". 종목 몫이 평소의 " + MPC_BIG + "배 이상인 종목 " + C.big.length + "개" + names(C.big) + "."
      + (C.anti.length ? " 등락과 종목 몫의 방향이 반대인 종목 " + C.anti.length + "개" + names(C.anti) + "." : "") + (C.skip.length ? " 나누지 못한 종목: " + C.skip.join("·") + "." : "");
    const end = tri ? mvpRef.late(CR) : chip ? mvpRef.late(RR) : "", noRef = tri ? "QQQ 와 SOXX 는 기준이라 이 표에 없습니다." : chip ? "SOXX 는 기준이고 QQQ 는 다른 기준이라 이 표에 없습니다." : "QQQ 는 기준이라 이 표에 없습니다.";
    foot.textContent = (end ? "SOXX 종가가 " + end + "까지라 그 뒤 거래일은 고를 수 없습니다. 맨 위 '이어 보기'를 누르면 SOXX 도 함께 받습니다. " : "") + (tri ? T3 + " = SOXX 등락률에서 나스닥과 함께 움직인 몫을 뺀 \"따로 움직인 만큼\" × 반도체 베타. " + W + "은 '나스닥(QQQ)'으로 볼 때와 같고, 그때의 종목 몫을 한 번 더 나눈 것입니다. \"관련 약함\" = 반도체 베타의 어림 범위에 0이 들어 있어 반도체를 따라갔다고 말하기 어려움" + (all5 ? "(마지막 날 기준)" : "") + ". " : "") + (all5 ? "날마다 " + W + "(베타 × 그날 " + R + " 등락률)" + (tri ? ", " + T3 + ", 종목 몫(나머지)으로" : "과 종목 몫(나머지)으로") + " 나눈 뒤, 그날까지 불어나거나 줄어든 금액에 맞춰 더했습니다. 그래서 " + (tri ? "세" : "두") + " 몫을 더하면 실제 " + MPC_DAYS + "거래일 등락률과 같고, 하루 % 를 그냥 더한 값과는 조금 다릅니다. " + noRef + " 베타는 날마다 그날 앞 " + MVP.win + "거래일로 다시 재고, 표에는 " + MPC_DAYS + "일 평균을 적습니다. \"평소\" = 이 기간보다 먼저 끝난 " + MPC_DAYS + "거래일 묶음(많으면 " + MVP.win + "개)에서 같은 방법으로 구한 종목 몫 크기의 가운데 값(" + MPC_BIG + "배 이상은 노랗게, " + MVP.few + "개 미만이면 표본 부족). 묶음은 하루씩 밀어 만들어 서로 겹치므로, 겹치지 않게 세면 " + Math.floor((MVP.win + MPC_DAYS - 1) / MPC_DAYS) + "개쯤뿐입니다. 오늘 값은 넣지 않습니다. "
      : W + " = 베타 × 그날 " + R + " 등락률, 종목 몫 = 등락률에서 " + (tri ? "앞의 두 몫을" : W + "을") + " 뺀 나머지. " + noRef + " 베타는 그날 앞 " + MVP.win + "거래일로만 잽니다. \"평소\" = 앞선 날(많으면 " + MVP.win + "거래일)마다 같은 방법으로 구한 종목 몫 크기의 가운데 값(" + MPC_BIG + "배 이상은 노랗게, " + MVP.few + "일 미만이면 표본 부족). ")
      + (tri ? "반도체가 아닌 종목에서는 반도체만의 몫의 뜻이 약합니다. " : chip ? "SOXX 와 함께 움직인 몫을 떼어 낸 것이라 나스닥 전체가 움직인 몫도 반도체 몫에 섞여 있고, 반도체가 아닌 종목에서는 뜻이 약합니다. " : "반도체처럼 업종 전체가 움직인 몫도 종목 몫에 들어갑니다. ") + "레버리지 ETF 는 베타가 커서 " + W + "도 크게 나옵니다. 같은 업종 종목은 함께 움직이므로 \"N개\"는 서로 독립인 셈이 아닙니다. 나눈 값은 산수일 뿐 움직인 원인이 아닙니다. "
      + (live ? "오늘 값 = " + hm(Math.min(...at)) + (Math.max(...at) - Math.min(...at) >= 60000 ? " ~ " + hm(Math.max(...at)) : "") + " 한국시간에 받아 둔 " + (syms.every(s => !lv[s] || lv[s].rt) ? "실시간 참고 호가" : syms.some(s => lv[s] && lv[s].rt) ? "가격(실시간 참고 호가와 15분 늦은 체결가가 섞임)" : "15분 늦은 체결가") + "(전일 종가 대비)라 마감 때 달라질 수 있습니다. 지난날과 베타는 " : "\"오늘\" 단추는 종목과 " + mvpRef.refs().join(" · ") + " 의 지금 가격(전일 종가 대비)이 함께 있을 때만 나옵니다. 가격: ")
      + "저장된 확정 일봉 종가(분할 조정, 배당 미반영, 마지막 " + dates[0] + ")입니다. " + (all5 ? "하루하루의 나눔은 차트 탭 \"시장 몫과 종목 몫\"과 같은 계산입니다." : "차트 탭 \"시장 몫과 종목 몫\"과 같은 계산입니다.") + " 머리글을 누르면 그 값 순으로 줄을 세웁니다(좋고 나쁨의 순위가 아님). 지난 기록을 나눈 것일 뿐 앞으로의 방향을 뜻하지 않으며 매수·매도 추천이 아닙니다.";
    const ch = cols.find(h => h[0] === S.key), lq = live ? syms.map(s => lv[s]).find(Boolean) : null;
    give({ scope: cmpScopeName(), sort: S.key === "order" ? "내 순서" : (S.key === "times" ? "종목 몫이 평소의 몇 배인지" : ch[1]) + " " + (S.dir < 0 ? "높은" : "낮은") + " 순", rows: sorted.map(x => Object.assign({}, x, { at: live && lv[x.sym] ? lv[x.sym].at : null, rt: !!(live && lv[x.sym] && lv[x.sym].rt) })),
      mv: { ref: R, tri, c: tri && q ? q.c : null, mode: live ? "live" : all5 ? "sum" : "day", day: live ? lq.day : all5 ? dates[0] : day, days: all5 ? span : null, q: q ? q.b : null, win: MVP.win, few: MVP.few } });
    return true;
  }
  function paint() {
    if (typeof cmp === "undefined" || !cmp.ready || typeof mvpCalc !== "function" || typeof btrPair !== "function") return;
    const b = box(); if (!b) return;
    const f = b.contains(document.activeElement) ? document.activeElement : null, k = f && ["mpcd", "mpcs", "mpco", "mvpb"].find(n => f.dataset[n]), v = k && f.dataset[k];   // 다시 그려도 누르던 버튼에 초점을 돌려준다
    if (!draw()) give(null);
    if (k) { const g = [...b.querySelectorAll("button[data-" + k + "]")].find(x => x.dataset[k] === v); if (g) g.focus({ preventScroll: true }); }
  }
  const later = () => { if (currentTab === "compare") { try { paint(); } catch (e) { /* 이 표가 실패해도 다른 표는 그대로 둔다 */ } } };
  mvpRef.on(later);
  const prev = onShow.compare; onShow.compare = function () { if (prev) prev(); later(); };
  document.addEventListener("click", e => { if (!e.target.closest) return;
    if (e.target.closest("[data-cscope],#cmpPick")) setTimeout(later, 0); else if (e.target.closest("#chartMvGo")) { S.day = null; showTab("compare"); cddGoTo("cmpMpcBox"); } }, true);
  document.addEventListener("books-ready", () => setTimeout(later, 0));
  // 지금 가격이 새로 오면(1분마다) 이 표만 다시 그린다
  setInterval(() => { try { if (!document.hidden && currentTab === "compare" && $id("cmpMpcBox") && keyOf() !== seen) later(); } catch (e) {} }, 3000);
})();
