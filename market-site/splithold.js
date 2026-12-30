// splithold.js — 관심종목 탭 "내 보유 한눈에" 카드 맨 위의 "주식 분할 반영" 안내와 단추 (2026-12-24 개발 작업).
// 문제: 주식이 분할 · 병합되면 적어 둔 평균 단가 · 주식 수는 앞 기준 그대로라, 지금 가격과 곱하면 평가 금액 · 손익 · 비중이 몇 배씩 틀린다(4대 1 분할이면 −75%쯤으로 보인다).
// 방법: ① 종목마다 지금 값이 언제 적혔는지(미국 날짜)를 기억한다("hold-basis-v1"). ② 그날 바로 앞 거래일의 종가를 원값 · 분할 조정 값 두 벌로 받아 비율이 1 이 아니면 그 뒤에 분할이 있었던 것이다(고정 규칙 3-5).
//       ③ 그런 종목만 날짜별로 다시 받아 분할 첫날과 비율을 찾는다. data/index.json 의 splits 도 함께 본다. ④ 단추를 누르면 평균 단가 ÷ 비율, 주식 수 × 비율로 바꾼다(넣은 돈은 그대로).
// 스스로 값을 바꾸지 않는다(눌러야 바뀌고 되돌릴 수 있다). 비율이 깔끔하게 떨어지지 않으면 단추 없이 알리기만 한다. 셈만 한다 — 사고팔라는 말 · 예측은 만들지 않는다(고정 규칙 1-6). 글자는 textContent 로만.
// 커넥터: 이미 선언된 Stock Relay alpaca_probe 만. 오늘 적은 값은 확인하지 않고, 나머지도 SPH_EVERY 에 한 번(종목을 묶어 보통 2번 호출). splitday.js · avgcalc.js 다음, holdsum.js 바로 뒤에 불러온다.
// 다른 js 가 쓰는 것: window.sphPx(저장 종가가 분할 앞 값이면 맞춰 줌 — holdsum · avgcalc · holdgoal), window.sphWait(평균 단가 계산기의 한 줄), window.sphStamp(mybackup.js 가 되살린 값의 날짜를 알려 줌), window.sphScan(splitline.js).
const SPH_KEY = "hold-basis-v1", SPH_GOT = "hold-splits-v1", SPH_EVERY = 3 * 3600000, SPH_AGAIN = 10 * 60000;
// 비율 다듬기: 원값 ÷ 조정 값 → { k, ok }. 분할은 정수비(3대 2 처럼 분모 10 까지)라 가까운 정수비로 맞추고, 멀면 ok: false
function sphRatio(x) {
  if (!(x > 0)) return { k: 1, ok: false }; const up = x >= 1, v = up ? x : 1 / x;
  for (let den = 1; den <= (v >= 10 ? 1 : 10); den++) { const n = Math.round(v * den); if (Math.abs(n / den / v - 1) <= 0.003 && Math.abs(v * den - n) <= 0.2 && n > den) return { k: up ? n / den : den / n, ok: true }; }
  return { k: Math.round(x * 1e6) / 1e6, ok: false };
}
const sphTol = r => 0.02 + 0.006 / r.raw + 0.006 / r.adj;   // 센트 반올림 때문에 비율이 흔들릴 수 있는 폭(싼 주식일수록 넓다)
// rows = [{d, raw, adj}](옛날이 앞) → day 바로 앞 거래일(day 는 넣지 않음) 뒤로 분할이 있었는지: true | false | null(자료 없음)
function sphMoved(rows, day) { const r = (rows || []).filter(x => x.d < day).pop(); return r ? Math.abs(r.raw / r.adj - 1) > sphTol(r) : null; }
// 날짜별 비율이 바뀌는 자리마다 분할 1건 → { list: [{date 분할 첫날, ratio, ok}], wait: 마지막 날까지 비율이 1 이 아님(분할 첫날 일봉이 아직 없음) }
function sphFind(rows) {
  const S = []; (rows || []).forEach(r => { const s = S[S.length - 1], k = r.raw / r.adj; if (s && Math.abs(k / (s.a / s.b) - 1) <= sphTol(r)) { s.a += r.raw; s.b += r.adj; s.r = r; } else S.push({ d: r.d, a: r.raw, b: r.adj, r }); });
  const list = []; for (let i = 1; i < S.length; i++) { const q = sphRatio((S[i - 1].a / S[i - 1].b) / (S[i].a / S[i].b)); list.push({ date: S[i].d, ratio: q.k, ok: q.ok }); }
  const z = S[S.length - 1]; return { list, wait: !!z && Math.abs(z.a / z.b - 1) > sphTol(z.r) };
}
// 적은 값 {avg, qty, buy, add, goal}(글자)과 비율 → 바꾼 글자. 가격은 나누고 주식 수는 곱한다. num = avcNum
function sphTurn(o, k, num) {
  const out = {}, t = v => String(+v.toFixed(6)); Object.keys(o || {}).forEach(f => { const v = num(o[f]); out[f] = v > 0 ? t(f === "qty" || f === "add" ? v * k : v / k) : o[f]; }); return out;
}
// st = {v, d, ok}, L = 알려진 분할 → 아직 반영하지 않은 분할. 적은 날과 분할 첫날이 같으면(어느 기준인지 모름) 확인했다고 한 것(ok)만 뺀다
function sphWaitList(st, L) { return st ? (L || []).filter(z => z && z.ratio > 0 && z.date >= st.d && !(st.ok && z.date <= st.ok)) : []; }
// 두 출처의 분할을 합친다. 날짜가 같거나 5일 안이고 비율이 같으면 한 건으로 본다(앞의 것을 남긴다)
function sphJoin(a, b) { const near = (x, y) => Math.abs(Date.parse(x.date) - Date.parse(y.date)) <= 5 * 86400000 && Math.abs(x.ratio / y.ratio - 1) < 0.01; const out = (a || []).slice(); (b || []).forEach(z => { if (!out.some(x => near(x, z))) out.push(z); }); return out.sort((x, y) => (x.date < y.date ? -1 : 1)); }
// 2026-12-30 15:31 개발 작업(후보 12 · 실패 안내 통일): 분할 확인이 실패하면 예전에는 아무 말 없이 10분 뒤 다시 받기만 했다. 이제 까닭을 다른 카드의 커넥터 안내(ui.js connWhy · connNone · connBad)와 같은 형식으로 보인다.
// sphWhyText(kind, e, raw): kind = "none"(커넥터 없음 · Claude 앱 밖) · "shape"(받은 값을 못 읽음, raw = 받은 값) · "old"(최근 일봉이 오지 않음) · "err"(오류 e). ui.js 가 없으면(node 테스트) 짧은 기본 글
function sphWhyText(kind, e, raw) {
  const S = "Stock Relay", w = "보유 종목의 주식 분할을 확인합니다";
  if (kind === "none") return typeof connNone === "function" ? connNone(S, w) : S + " 커넥터 · Claude 앱 밖에서 열림 — Claude 앱에서 이 화면을 열면 " + w + ".";
  if (kind === "old") return S + " 커넥터 · 최근 일봉이 오지 않음 — 10분 뒤에 다시 확인합니다.";
  if (kind === "shape") return typeof connBad === "function" ? connBad(S, raw, { what: "분할 확인용 일봉", again: "10분 뒤에" }) : S + " 커넥터 · 받은 값을 읽지 못함 — 10분 뒤에 다시 확인합니다.";
  return typeof connWhy === "function" ? connWhy(S, e, { again: "10분 뒤에" }) : S + " 커넥터 · 받지 못함(" + (e && e.code ? String(e.code).replace(/[<>&]/g, "").slice(0, 30) : "코드 없음") + ") — 10분 뒤에 다시 확인합니다.";
}
// fails = [{s 티커, why 까닭 글}] → 안내 한 칸 {title, text, tail} 또는 null. 종목은 8개까지 이름을 보이고 나머지는 "외 N개". 까닭이 여럿이면 가장 많은 것 + "(종목마다 까닭이 다름)"
function sphFailNote(fails) {
  const F = (fails || []).filter(x => x && x.s); if (!F.length) return null;
  const n = {}; F.forEach(x => { const w = String(x.why || sphWhyText("err")).replace(/[<>&]/g, ""); n[w] = (n[w] || 0) + 1; });
  const W = Object.keys(n).sort((a, b) => n[b] - n[a]), ss = F.map(x => x.s);
  return { title: "주식 분할 확인 못 함 · " + ss.slice(0, 8).join(", ") + (ss.length > 8 ? " 외 " + (ss.length - 8) + "개" : ""), text: W[0] + (W.length > 1 ? " (종목마다 까닭이 다름)" : ""),
    tail: "적어 둔 뒤 분할이 없었다면 아래 평가 금액 · 손익은 그대로 맞습니다. 확인되면 이 안내는 사라집니다." };
}
if (typeof module !== "undefined") module.exports = { sphRatio, sphMoved, sphFind, sphTurn, sphWaitList, sphJoin, sphWhyText, sphFailNote };

if (typeof document !== "undefined" && typeof window !== "undefined") (function () {
  if (typeof window.avcMap !== "function" || typeof spdRows !== "function") return;
  const read = k => { try { const o = JSON.parse(localStorage.getItem(k)); return o && typeof o === "object" && !Array.isArray(o) ? o : {}; } catch (e) { return {}; } }, keep = (k, o) => { try { localStorage.setItem(k, JSON.stringify(o)); } catch (e) { /* 이 화면을 닫을 때까지만 기억 */ } };
  const DAY = /^20\d{2}-\d{2}-\d{2}$/, us = ms => new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(ms == null ? Date.now() : ms));
  let B = read(SPH_KEY), G = read(SPH_GOT), busy = false, done = null, painted = "", noMcp = "";   // noMcp = 커넥터가 없을 때 까닭 글(connNone 형식) const old = {};   // B[티커] = {v 적은 값, d 적은 날, ok?}, G[티커] = {at, from, list, wait, bad}
  const val = o => (avcNum((o || {}).avg) > 0 && avcNum((o || {}).qty) > 0 ? avcNum(o.avg) + "|" + avcNum(o.qty) : ""), good = b => b && typeof b === "object" && typeof b.v === "string" && DAY.test(b.d || "");
  const idx = s => { const m = typeof indexInfo !== "undefined" && indexInfo && indexInfo.tickers ? indexInfo.tickers.find(t => t.sym === s) : null; return ((m && m.splits) || []).filter(z => z && DAY.test(z.date || "") && z.ratio > 0).map(z => ({ date: z.date, ratio: +z.ratio, ok: true })); };
  const mine = s => (G[s] && Array.isArray(G[s].list) ? G[s].list : []).filter(z => z && DAY.test(z.date || "") && z.ratio > 0), all = s => sphJoin(idx(s), mine(s)), wait = s => (good(B[s]) && B[s].v === val(window.avcMap()[s]) ? sphWaitList(B[s], all(s)) : []);
  // 값이 바뀐 종목에 오늘 날짜를 적는다. 전에 있던 값으로 돌아오면(되돌리기) 그때의 날짜를 다시 쓴다
  function sync() {
    const M = window.avcMap(), day = us(); let hit = false;
    Object.keys(M).forEach(s => { const v = val(M[s]); if (!v) return; if (good(B[s]) && B[s].v === v) return;
      if (good(B[s])) old[s + "|" + B[s].v] = B[s]; const b = old[s + "|" + v] || { v, d: day }; if (!b.ok && b.d === day && all(s).some(z => z.date === day)) b.ok = day; B[s] = b; hit = true; });
    Object.keys(B).forEach(s => { if (!val(M[s])) { if (good(B[s])) old[s + "|" + B[s].v] = B[s]; delete B[s]; hit = true; } }); if (hit) keep(SPH_KEY, B);
  }
  window.sphStamp = (syms, day) => { sync(); (syms || []).forEach(s => { if (good(B[s]) && DAY.test(day || "") && day < B[s].d) B[s] = { v: B[s].v, d: day }; }); keep(SPH_KEY, B); look(); paint(); };
  // 저장 종가(last = {d, c})가 분할 앞 값인데 보유 값은 이미 반영했으면 종가를 맞춘다. index.json 에 적힌 분할은 저장 일봉도 이미 조정돼 있다
  window.sphPx = (s, last) => { if (!last) return null; const W = wait(s), I = idx(s); return mine(s).filter(z => z.date > last.d && z.ok && !W.includes(z) && sphJoin(I, [z]).length > I.length).reduce((c, z) => c / z.ratio, last.c); };
  window.sphWait = s => { const L = wait(s); return L.length ? "적어 둔 평균 단가와 주식 수는 " + L.map(z => md(z.date) + " " + spdName(z.ratio)).join(", ") + " 앞의 값일 수 있습니다. 관심종목 탭 \"내 보유 한눈에\"에서 단추로 바로잡을 수 있습니다." : ""; };
  const md = d => +d.slice(5, 7) + "/" + +d.slice(8, 10), back = (d, n) => new Date(Date.parse(d + "T00:00:00Z") - n * 86400000).toISOString().slice(0, 10);
  const pay = r => (r && typeof r.payload === "string" && r.payload ? r.payload : r && Array.isArray(r.content) ? (r.content.filter(c => c && typeof c.text === "string").map(c => c.text).join("\n") || r.payload) : r && r.payload !== undefined ? r.payload : r);
  async function bars(mcp, ss, from, to) {
    const base = "/v2/stocks/bars?symbols=" + ss.map(encodeURIComponent).join(",") + "&timeframe=1Day&start=" + from + "&end=" + to + "&feed=sip&limit=10000&adjustment=";
    const two = await Promise.all(["raw", "split"].map(a => mcp.callTool("Stock Relay", "alpaca_probe", { symbol: base + a }))), R = spdRows(pay(two[0]), pay(two[1]));
    if (!R) throw { sphShape: true, raw: pay(two[0]) };   // 답은 왔는데 읽지 못함 → scan 이 connBad 형식 까닭으로 바꾼다
    return R;
  }
  // at = {티커: 적은 날} → {티커: {from, list 적은 날 뒤의 분할, wait 분할 첫날 일봉이 아직 없음, bad 받지 못함}}. was(티커) = 전에 찾아 둔 분할. splitline.js(내 가격선)도 함께 쓴다
  async function scan(mcp, at, was) {
    const out = {}, end = new Date(Date.now() - 20 * 60000).toISOString().slice(0, 19) + "Z", S = Object.keys(at).sort((a, b) => (at[a] < at[b] ? -1 : 1)), sets = []; S.forEach(s => { const g = sets[sets.length - 1]; if (g && Date.parse(at[s]) - Date.parse(g.from) <= 20 * 86400000 && g.ss.length < 20) { g.ss.push(s); g.to = at[s]; } else sets.push({ from: at[s], to: at[s], ss: [s] }); });
    for (const g of sets) {
      let R = null, why = ""; const whyOf = e => (e && e.sphShape ? sphWhyText("shape", null, e.raw) : sphWhyText("err", e));
      try { R = await bars(mcp, g.ss, back(g.from, 10), back(g.to, 1)); } catch (e) { R = null; why = whyOf(e); }
      const put = (s, o) => { out[s] = Object.assign({ at: Date.now(), from: at[s], list: was(s), wait: false }, o); }, hot = [];
      g.ss.forEach(s => { const m = R ? sphMoved(R[s], at[s]) : null; if (m) hot.push(s); else put(s, m === false ? { list: was(s).filter(z => z.date < at[s]) } : { bad: true, why: why || sphWhyText("old") }); });
      for (const s of hot) { let r = null, w = ""; try { r = await bars(mcp, [s], back(at[s], 10), end); } catch (e) { r = null; w = whyOf(e); } const rows = r && r[s], last = rows && rows[rows.length - 1]; if (!last || Date.parse(end) - Date.parse(last.d) > 8 * 86400000) { put(s, { bad: true, why: w || sphWhyText("old") }); continue; } const f = sphFind(rows); put(s, { list: sphJoin(was(s).filter(z => z.date < back(at[s], 10)), f.list), wait: f.wait }); }
    }
    return out;
  }
  window.sphScan = scan;
  // 확인할 때가 된 종목만 받는다
  async function look() {
    if (busy || document.hidden) return; const day = us(), now = Date.now(), need = Object.keys(B).filter(s => good(B[s]) && B[s].d < day && /^[A-Z][A-Z0-9.\-]{0,9}$/.test(s) && !(G[s] && G[s].from === B[s].d && now - G[s].at < (G[s].bad ? SPH_AGAIN : SPH_EVERY))); if (!need.length) return;
    busy = true;
    try {
      const mcp = window.claude && window.claude.use ? await window.claude.use("mcp") : null;
      if (!mcp) { if (!noMcp) { noMcp = sphWhyText("none"); paint(); } return; } noMcp = "";
      const at = {}; need.forEach(s => { at[s] = B[s].d; }); Object.assign(G, await scan(mcp, at, mine));
      keep(SPH_GOT, G);
    } finally { busy = false; }
    try { if (typeof renderWatch === "function") renderWatch(); } catch (e) { /* 다음 그리기 때 */ } paint();
  }
  const el = (to, tag, cls, text) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; to.appendChild(x); return x; };
  const usd = v => "$" + v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 4 }), sh = v => v.toLocaleString("en-US", { maximumFractionDigits: 6 }) + "주";
  const st = document.createElement("style"); st.textContent = "#sph{display:flex;flex-direction:column;gap:8px}#sph:empty{display:none}#sph .spb{border:1px solid var(--ma5);border-radius:10px;padding:10px 12px;display:flex;flex-direction:column;gap:6px}#sph .spb b{font-size:14px;font-weight:600;color:var(--ink)}#sph .spr{font-size:14px;color:var(--ink)}#sph .spg{display:flex;flex-wrap:wrap;gap:8px;margin-top:2px}#sph .spn{font-size:11.5px;color:var(--muted)}"; document.head.appendChild(st);
  // 바꾸기 · 되돌리기: avgcalc.js 와 같은 길로만 적고, 펼쳐 둔 "보유 적기" 칸도 맞춘다
  function put(s, o) { AVC_F.forEach(f => { if (((window.avcMap()[s] || {})[f] || "") !== (o[f] || "")) window.avcSet(s, f, o[f] || ""); }); document.querySelectorAll("#hsm [data-hss]").forEach(i => { if (i.dataset.hss === s) i.value = o[i.dataset.hsf] || ""; }); sync(); again(); }
  const again = () => { try { if (typeof renderWatch === "function") renderWatch(); } catch (e) { /* 값은 이미 들어갔다 */ } paint(); };
  function paint() {
    const card = document.getElementById("hsm"); if (!card) return; let box = document.getElementById("sph"); if (!box) { box = document.createElement("div"); box.id = "sph"; box.setAttribute("aria-live", "polite"); box.addEventListener("click", press); card.firstElementChild.after(box); }
    const M = window.avcMap(), L = Object.keys(B).map(s => ({ s, W: wait(s) })).filter(x => x.W.length), hot = Object.keys(B).filter(s => G[s] && G[s].wait && G[s].from === B[s].d && !wait(s).length), day = us(), inL = s => L.some(x => x.s === s),
      fail = sphFailNote(noMcp ? Object.keys(B).filter(s => good(B[s]) && B[s].d < day && !inL(s) && !(G[s] && G[s].from === B[s].d && !G[s].bad)).map(s => ({ s, why: noMcp }))
        : Object.keys(B).filter(s => good(B[s]) && !inL(s) && G[s] && G[s].bad && G[s].from === B[s].d).map(s => ({ s, why: G[s].why }))),
      key = JSON.stringify([L, L.map(x => M[x.s]), hot, done && done.s, fail]); if (key === painted && box.childNodes.length === (L.length + (done ? 1 : 0) + hot.length + (fail ? 1 : 0))) return; painted = key; box.textContent = "";
    if (done) { const d = el(box, "div", "spb"); el(d, "b", "", done.s + " 분할을 반영했습니다"); el(d, "p", "", done.say); const u = el(el(d, "div", "spg"), "button", "wbtn", "되돌리기"); u.type = "button"; u.dataset.spun = done.s; }
    L.forEach(({ s, W }) => {
      const k = W.reduce((m, z) => m * z.ratio, 1), sure = W.every(z => z.ok), o = M[s], n = sphTurn({ avg: o.avg, qty: o.qty }, k, avcNum), d = el(box, "div", "spb"), same = W.some(z => z.date === B[s].d);
      el(d, "b", "", s + " · " + W.map(z => md(z.date) + " " + (z.ok ? spdName(z.ratio) : "분할 또는 병합")).join(", "));
      if (!sure) { el(d, "p", "", "적어 둔 값 뒤에 주식 분할이 있었지만 비율을 정확히 읽지 못했습니다. 증권사 앱의 평균 단가와 주식 수로 고쳐 적어 주세요. 그 전까지 아래 손익은 맞지 않습니다."); }
      else {
        el(d, "p", "", same ? "분할 첫날에 적은 값이라 어느 기준인지 알 수 없습니다. 증권사 앱과 견줘 골라 주세요." : "적어 둔 값이 분할 앞 기준이라 지금 가격으로 셈한 평가 금액과 손익이 맞지 않습니다.");
        el(d, "p", "num spr", "평균 단가 " + usd(avcNum(o.avg)) + " → " + usd(+n.avg)); el(d, "p", "num spr", "주식 수 " + sh(avcNum(o.qty)) + " → " + sh(+n.qty)); el(d, "p", "", "넣은 돈은 " + usd(Math.round(avcNum(o.avg) * avcNum(o.qty) * 100) / 100) + " 그대로입니다." + (k < 1 && Math.abs(+n.qty - Math.round(+n.qty)) > 1e-6 ? " 병합하고 남는 1주 미만은 증권사가 현금으로 줄 수 있으니 증권사 앱의 주식 수를 확인해 주세요." : ""));
      }
      const g = el(d, "div", "spg"), b = (t, f) => { const x = el(g, "button", "wbtn", t); x.type = "button"; x.dataset[f] = s; x.setAttribute("aria-label", s + " " + t); }; if (sure) b("분할 반영하기", "spgo"); b("이미 맞게 적음", "spok");
    });
    hot.forEach(s => { el(el(box, "div", "spb"), "p", "", s + " 은 주식 분할이 진행 중으로 보입니다. 분할 첫날 거래가 시작되면 여기서 바로잡을 수 있습니다."); });
    if (fail) { const d = el(box, "div", "spb"); d.dataset.spfail = "1"; el(d, "b", "", fail.title); el(d, "p", "", fail.text); el(d, "p", "spn", fail.tail); }
  }
  // #sph 에 바로 달고 위로 넘기지 않는다: 카드(holdsum.js)가 안쪽 .wbtn 을 모두 "보유 적기" 단추로 여기기 때문이다
  function press(e) {
    const b = e.target.closest && e.target.closest("button"); if (!b) return; e.stopPropagation(); const D = b.dataset, M = window.avcMap();
    if (D.spgo) { const s = D.spgo, W = wait(s); if (!W.length || !W.every(z => z.ok)) return; const was = Object.assign({}, M[s]), n = sphTurn(was, W.reduce((m, z) => m * z.ratio, 1), avcNum); sync(); const stamp = B[s]; old[s + "|" + val(n)] = { v: val(n), d: us(), ok: W[W.length - 1].date > us() ? W[W.length - 1].date : us() };
      done = { s, was, stamp, say: "평균 단가 " + usd(avcNum(was.avg)) + " → " + usd(+n.avg) + ", 주식 수 " + sh(avcNum(was.qty)) + " → " + sh(+n.qty) + (was.buy || was.goal || was.add ? ". 평균 단가 계산기에 적은 나머지 칸도 같은 비율로 바꿨습니다." : "") + " 산 기록 카드의 값은 바꾸지 않았습니다." }; put(s, n); }
    else if (D.spok) { sync(); if (B[D.spok]) { B[D.spok] = { v: B[D.spok].v, d: us(), ok: us() }; keep(SPH_KEY, B); } if (done && done.s === D.spok) done = null; again(); }
    else if (D.spun && done) { const x = done; done = null; old[x.s + "|" + val(x.was)] = x.stamp; put(x.s, x.was); }
    const f = document.querySelector("#sph button"); if (f) f.focus({ preventScroll: true });
  }
  const tick = () => { try { if (typeof watchReady === "undefined" || watchReady) { sync(); paint(); look().catch(() => {}); } } catch (e) { /* 이 안내가 실패해도 카드는 그대로 */ } };
  setInterval(() => { if (!document.hidden) tick(); }, 3000); setTimeout(tick, 1200);
  document.addEventListener("input", e => { const d = e.target.dataset; if (d && (d.hss || d.avc)) setTimeout(() => { try { if (done && done.s === (d.hss || (typeof state !== "undefined" ? state.sym : ""))) done = null; sync(); paint(); } catch (x) { /* 다음 확인 때 */ } }, 0); });
  if (typeof onShow !== "undefined") { const p = onShow.watch; onShow.watch = function () { if (p) p(); tick(); }; }
})();
