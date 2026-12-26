// hearn.js — 관심종목 탭 "내 보유의 다음 실적" 카드 (2026-12-24 개발 작업).
// 보유 종목마다 다음 실적 발표 예정일(data/events.json)과, 지난 발표 직후 하루에 보통 얼마나 움직였는지(earnmove.js 의 emvMoves · emvSummary — 차트 · 비교 탭 "실적 발표 때 움직임"과 늘 같은 값)를 지금 보유 금액에 곱해 달러 · 원화로 보여 준다.
// 지난 크기를 금액으로 바꿔 적기만 한다 — 다음 발표의 방향 · 폭 예측, 점수, 매수 · 매도 추천을 만들지 않는다(고정 규칙 1-6). 종목별 금액은 서로 더하지 않는다(발표 날도 방향도 다름).
// 예정 목록에 날짜가 없으면 지난 발표 사이 간격(가운데 값)으로 "몇 월 초 · 중순 · 하순쯤"만 어림한다. 회사가 알린 날짜가 아니라고 함께 적는다.
// 보유 값은 holdsum.js 의 hsmGet 만 읽고 커넥터는 부르지 않는다. 글자는 textContent 로만. holdcheck.js 다음, holddiv.js 앞에 불러온다. hernNext · hernGuess · hernOne · hernCalc · hernEtf 는 node 로 테스트할 수 있다.
// 2026-12-24 20:34 회차: 보유 ETF 속 큰 회사의 발표(hernEtf). 자료는 data/etf/<티커>.json 의 비중 큰 10개(company.js 의 loadEtfAll · etfSymMap · etfHoldSyms). 모르는 몫을 채우지 않는다.
const HERN_SOON = 30, HERN_GAP = [60, 125], HERN_OLD_DAYS = 100;   // 표시용 관습값: "앞으로 30일" · 분기 간격으로 볼 날수 · 발표일 자료가 오래됐다고 알릴 날수
const hernDay = now => new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date(now));   // 미국 동부 날짜 YYYY-MM-DD
const hernDiff = (a, b) => Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 86400000);
// 예정 목록에서 그 종목의 가장 가까운 실적 발표. last(이미 끝난 마지막 발표일)와 같거나 앞선 예정은 뺀다
function hernNext(events, sym, today, last) {
  return (Array.isArray(events) ? events : []).filter(e => e && e.kind === "earn" && e.sym === sym && /^\d{4}-\d{2}-\d{2}$/.test(e.date) && e.date >= today && !(last && e.date <= last)).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))[0] || null;
}
// 지난 발표일들(순서 무관)의 간격 가운데 값으로 다음 때를 어림. 분기 간격이 3개 이상 있어야 하고, 어림한 날이 이미 지났으면 null
function hernGuess(days, today) {
  const D = [...new Set((days || []).map(x => x && x.d).filter(Boolean))].sort(), G = [];
  for (let i = 1; i < D.length; i++) { const g = hernDiff(D[i - 1], D[i]); if (g >= HERN_GAP[0] && g <= HERN_GAP[1]) G.push(g); }
  if (G.length < 3) return null; G.sort((a, b) => a - b);
  const mid = G.length % 2 ? G[G.length >> 1] : (G[G.length / 2 - 1] + G[G.length / 2]) / 2, d = new Date(Date.parse(D[D.length - 1] + "T00:00:00Z") + Math.round(mid) * 86400000).toISOString().slice(0, 10);
  return d < today ? null : { d, gap: mid, part: +d.slice(8, 10) <= 10 ? "초" : +d.slice(8, 10) <= 20 ? "중순" : "하순" };
}
// 스왑으로 운용해 속을 못 여는 ETF 가운데, 같은 지수를 주식으로 직접 담는 ETF 의 비중을 빌려 볼 수 있는 것. 두 자료 파일의 target 이 같은 지수일 때만 넣는다(SOXL · SOXX = NYSE 반도체 지수)
const HERN_SAME = { SOXL: "SOXX" }, HERN_TWIN = { GOOG: "GOOGL" }, HERN_ETF_SHOW = 5, HERN_NAME = [[/^taiwan semiconductor/i, "TSM"]];   // TWIN: 같은 회사의 다른 주식 종류는 한 줄로, SHOW: 처음에 보일 줄 수, NAME: 종목 목록(universe.json)에 없는 회사의 티커
// 종목 하나의 다음 발표와 지난 발표 직후 하루 크기
function hernOne(sym, items, events, rowsOf, today) {
  const node = typeof emvMoves !== "function", M = node ? require("./earnmove.js") : { emvMoves, emvSummary }, RET = typeof mvReturns === "function" ? mvReturns : node ? require("./movesize.js").mvReturns : () => [];
  const days = items && Object.prototype.hasOwnProperty.call(items, sym) && Array.isArray(items[sym].days) ? items[sym].days : [], R = rowsOf(sym) || [], L = M.emvMoves(days, R), S = M.emvSummary(L, RET(R)), last = days.reduce((m, d) => (d.d > m ? d.d : m), "");
  const ev = hernNext(events, sym, today, last), guess = ev ? null : hernGuess(days, today);
  return { date: ev ? ev.date : null, when: ev ? ev.when || "" : "", left: ev ? hernDiff(today, ev.date) : null, guess, last, S, wait: L.filter(d => d.wait).map(d => d.d) };
}
const hernKey = r => (r.date ? "0" + r.date : r.guess ? "1" + r.guess.d : "2");
// 보유 ETF 속 회사마다 내 몫(달러) = ETF 보유 금액 × 하루 목표 배수 × 비중. etfs = {티커: data/etf 자료}, symsOf(보유 항목) → 티커 배열
function hernEtf(hold, etfs, symsOf, items, events, rowsOf, now) {
  const today = hernDay(now), at = new Map(), open = [], shut = [], total = hold.reduce((s, x) => s + x.value, 0), own = k => (Object.prototype.hasOwnProperty.call(etfs, k) ? etfs[k] : null);
  hold.forEach(x => {
    const d = own(x.sym); if (!d) return;
    const k = d.leverage > 0 ? d.leverage : 1, src = HERN_SAME[x.sym] || x.sym, D = own(src); const lost = []; let n = 0, known = 0;
    (D && (D.leverage || 1) === 1 ? D.top || [] : []).forEach(h => {
      const nm = HERN_NAME.find(z => z[0].test(h.name || "")); let s = nm ? [nm[1]] : [...new Set(symsOf(h).map(t => HERN_TWIN[t] || t))]; if (!(h.w > 0)) return; if (s.length !== 1) { lost.push(h.name); return; } s = s[0];   // 회사 하나로 정해지는 항목만
      const usd = x.value * k * h.w / 100, r = at.get(s) || { sym: s, exp: 0, via: [] }, v = r.via.find(z => z.etf === x.sym); n++; known += h.w; r.exp += usd;
      if (v) { v.w += h.w; v.usd += usd; } else r.via.push({ etf: x.sym, src, k, w: h.w, usd }); at.set(s, r);
    });
    if (n) open.push({ sym: x.sym, src, k, n, known, lost }); else shut.push(x.sym);
  });
  const all = [...at.values()].map(r => { const o = hernOne(r.sym, items, events, rowsOf, today); return { ...r, date: o.date, when: o.when, left: o.left, guess: o.guess, n: o.S.n, med: o.S.med, usd: o.S.med == null ? null : r.exp * o.S.med / 100, direct: hold.some(x => (HERN_TWIN[x.sym] || x.sym) === r.sym) }; });
  all.sort((a, b) => (hernKey(a) < hernKey(b) ? -1 : hernKey(a) > hernKey(b) ? 1 : b.exp - a.exp));
  const rows = all.filter(r => r.date || r.guess), soon = rows.filter(r => r.left != null && r.left <= HERN_SOON), soonUsd = soon.reduce((s, r) => s + r.exp, 0);
  return { today, rows, none: all.filter(r => !r.date && !r.guess), open, shut, soon, soonUsd, soonPct: total ? soonUsd / total * 100 : 0 };
}
// hold = hsmCalc 의 rows([{sym, value, w}]), items = earn_days.json 의 items, rowsOf(sym) → 저장 일봉(옛날이 앞), kindOf(sym) → "etf"|"stock"|null
function hernCalc(hold, items, events, rowsOf, kindOf, now) {
  const today = hernDay(now), rows = [], etf = [];
  hold.forEach(x => {
    if (kindOf(x.sym) === "etf") { etf.push(x.sym); return; }
    const o = hernOne(x.sym, items, events, rowsOf, today), S = o.S;
    rows.push({ sym: x.sym, value: x.value, w: x.w, date: o.date, when: o.when, left: o.left, guess: o.guess, last: o.last, n: S.n, up: S.up, down: S.down, med: S.med, times: S.times, top: S.top,
      usd: S.med == null ? null : x.value * S.med / 100, topUsd: S.top ? x.value * S.top.move / 100 : null, wait: o.wait });
  });
  rows.sort((a, b) => (hernKey(a) < hernKey(b) ? -1 : hernKey(a) > hernKey(b) ? 1 : b.value - a.value));
  const soon = rows.filter(r => r.left != null && r.left <= HERN_SOON);
  return { today, rows, etf, soon, soonW: soon.reduce((s, r) => s + r.w, 0) };
}
if (typeof module !== "undefined") module.exports = { hernDay, hernDiff, hernNext, hernGuess, hernOne, hernCalc, hernEtf };

if (typeof document !== "undefined" && typeof window !== "undefined") (function () {
  const form = document.getElementById("watchForm"); if (!form || typeof books === "undefined" || typeof window.hsmGet !== "function" || typeof window.emvDays !== "function" || typeof emvSummary !== "function") return;
  const KEY = "watch-earn-open", B = "#hern"; let open = window.innerWidth >= 820, painted = "", state = "idle", ed = null, ev = null, fx = null, asked = false, more = false;
  try { const v = localStorage.getItem(KEY); if (v != null) open = v === "1"; } catch (e) { /* 기억 못 해도 동작 */ }
  const st = document.createElement("style");
  st.textContent = B + "{background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:6px 14px 12px;display:flex;flex-direction:column;gap:8px}" + B + "[hidden]{display:none}"
    + B + " .heh{display:flex;align-items:center;justify-content:space-between;gap:10px;min-height:40px;width:100%;padding:0;text-align:left;font-size:15px;font-weight:600}" + B + " .heh i{flex:0 0 auto;font-style:normal;font-size:12px;font-weight:400;color:var(--soft);border:1px solid var(--line);border-radius:999px;padding:4px 11px}"
    + B + " .heout{display:flex;flex-direction:column;gap:8px}" + B + " p{margin:0;font-size:13px;color:var(--soft);overflow-wrap:anywhere}" + B + " p b{font-weight:600;color:var(--ink)}" + B + " p.hew{color:var(--ma5)}" + B + " .hef{font-size:11.5px;color:var(--muted)}"
    + B + " ul{list-style:none;margin:0;padding:0;border-top:1px solid var(--line)}" + B + " li{border-bottom:1px solid var(--line)}" + B + " li button{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:2px 12px;align-items:baseline;width:100%;padding:9px 0;text-align:left;font-size:13.5px}"
    + B + " li b{font-weight:600}" + B + " li small{font-size:12px;color:var(--soft);overflow-wrap:anywhere}" + B + " li .her{text-align:right;font-weight:600}" + B + " li small.hea{grid-column:1/-1;color:var(--muted)}"
    + B + " h3{margin:8px 0 0;font-size:13.5px;font-weight:600}" + B + " li .hei{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:2px 12px;align-items:baseline;padding:9px 0;font-size:13.5px}" + B + " .hem{align-self:flex-start;min-height:40px;padding:0 14px;font-size:13px;border:1px solid var(--line);border-radius:999px}";
  document.head.appendChild(st);
  const el = (to, tag, cls, text) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; to.appendChild(x); return x; };
  const usd = v => "$" + Math.abs(v).toLocaleString("en-US", { maximumFractionDigits: Math.abs(v) < 100 ? 2 : 0 }), won = v => Math.round(Math.abs(v)).toLocaleString("en-US") + "원", sg = v => (v < 0 ? "\u2212" : "+"), md = d => (+d.slice(5, 7)) + "/" + (+d.slice(8, 10)), ymd = d => d.slice(2).replace(/-/g, "/");
  const dow = d => "일월화수목금토"[new Date(d + "T00:00:00Z").getUTCDay()], left = n => (n === 0 ? "미국 오늘" : n + "일 뒤"), whenT = w => (w === "post" ? "장 마감 뒤" : w === "pre" ? "개장 전" : "시간 미정");
  const kindOf = s => (books[s] && books[s].type) || null, rowsOf = s => (books[s] && books[s].rows) || [];
  const box = document.createElement("section"); box.id = "hern"; box.setAttribute("aria-label", "내 보유의 다음 실적"); box.hidden = true; form.before(box);
  const head = el(box, "button", "heh", "내 보유의 다음 실적"), arrow = el(head, "i"), out = el(box, "div", "heout"); head.type = "button";
  async function load() {
    state = "loading";
    const a = window.emvDays().then(j => { ed = j; }).catch(() => { ed = null; });
    const b = fetch("data/events.json", { cache: "no-store" }).then(r => { if (!r.ok) throw new Error(String(r.status)); return r.json(); }).then(j => { ev = j && Array.isArray(j.items) ? j : null; }).catch(() => { ev = null; });
    await Promise.all([a, b]); state = "ok"; safe();
  }
  // 보유 ETF 의 구성 자료: none(ETF 없음 · 자료 없는 ETF) | wait | bad(읽지 못함) | ok. holdmix.js 와 같은 자료를 같은 길로 읽는다
  function etfNow(H) {
    if (typeof loadEtfAll !== "function" || typeof ETF_STATE === "undefined" || typeof etfHoldSyms !== "function" || !H.rows.some(x => kindOf(x.sym) === "etf")) return { state: "none" };
    if (!asked) { asked = true; loadEtfAll().then(safe, safe); }
    const S = ETF_STATE.idxState, uni = typeof X !== "undefined" && X.data ? X.data.items : null; if (S === "failed" || (!uni && typeof X !== "undefined" && X.failed)) return { state: "bad" };
    if (S !== "ok" || !uni) return { state: "wait" };
    const held = H.rows.map(x => x.sym).filter(s => ETF_STATE.idx.list.includes(s)), need = [...new Set(held.concat(held.map(s => HERN_SAME[s]).filter(Boolean)))]; if (!held.length) return { state: "none" };
    if (need.some(s => !ETF_STATE.d[s] || ETF_STATE.d[s] === "loading")) return { state: "wait" };
    const etfs = {}; need.forEach(s => { if (ETF_STATE.d[s] !== "failed") etfs[s] = ETF_STATE.d[s]; });
    if (!held.some(s => etfs[s])) return { state: "bad" };
    return { state: "ok", etfs, uni, no: H.rows.map(x => x.sym).filter(s => kindOf(s) === "etf" && !held.includes(s)), bad: held.filter(s => !etfs[s] || (HERN_SAME[s] && !etfs[HERN_SAME[s]])) };
  }
  const dateT = r => (r.date ? md(r.date) + "(" + dow(r.date) + ") " + whenT(r.when) + " · " + left(r.left) : "날짜 미정 · 지난 간격이면 " + (+r.guess.d.slice(5, 7)) + "월 " + r.guess.part + "쯤");
  const etfSee = (H, E, now) => { const map = etfSymMap(E.uni); return hernEtf(H.rows, E.etfs, h => etfHoldSyms(h, map), ed ? ed.items : null, ev ? ev.items : [], rowsOf, now); };
  function etfPart(E, Z) {
    el(out, "h3", "", "보유 ETF 속 회사의 발표");
    if (E.state === "wait") { el(out, "p", "", "ETF 구성 자료를 불러오는 중…"); return; }
    if (E.state === "bad") { el(out, "p", "hew", "ETF 구성 자료를 읽지 못해 속에 든 회사의 발표를 보이지 못합니다. 화면을 다시 열어 주세요."); return; }
    const names = L => L.map(r => r.sym + " " + usd(r.exp)).join(" · ");
    if (Z.open.length) {
      if (ev) el(out, "p", "", Z.soon.length ? "앞으로 " + HERN_SOON + "일 안에 발표가 잡힌 곳: " + Z.soon.map(r => r.sym).join(", ") + ". 내 몫은 모두 " + usd(Z.soonUsd) + "(보유 전체의 " + Z.soonPct.toFixed(1) + "% 크기)." : "앞으로 " + HERN_SOON + "일 안에 발표가 잡힌 곳은 비중 큰 회사 가운데 없습니다.");
      const L = more ? Z.rows : Z.rows.slice(0, HERN_ETF_SHOW);
      if (L.length) { const u = el(out, "ul"); u.setAttribute("aria-label", "보유 ETF 속 회사, 발표가 가까운 순");
        L.forEach(r => { const can = rowsOf(r.sym).length > 0, li = el(u, "li"), b = el(li, can ? "button" : "div", can ? "" : "hei"); if (can) { b.type = "button"; b.dataset.hern = r.sym; b.setAttribute("aria-label", r.sym + " 차트 탭에서 열기"); }
          el(b, "b", "", r.sym); el(b, "span", "num her", "내 몫 " + usd(r.exp)); el(b, "small", "num", dateT(r)); el(b, "small", "num her", r.usd == null ? "" : "보통 ±" + usd(r.usd)).style.fontWeight = "400";
          el(b, "small", "num hea", r.via.map(v => v.etf + " 속 " + usd(v.usd) + "(비중 " + v.w.toFixed(1) + "%" + (v.k !== 1 ? " × " + v.k + "배" : "") + ")").join(" + ") + (r.direct ? " · 직접 가진 주식은 따로" : "")); }); }
      if (Z.rows.length > HERN_ETF_SHOW) { const m = el(out, "button", "hem", more ? "가까운 " + HERN_ETF_SHOW + "개만 보기" : "나머지 " + (Z.rows.length - HERN_ETF_SHOW) + "개 더 보기"); m.type = "button"; m.dataset.hernmore = "1"; m.setAttribute("aria-expanded", String(more)); }
      if (Z.none.length) el(out, "p", "", "발표 날짜를 아직 모르는 곳: " + names(Z.none) + ".");
      el(out, "p", "", "아는 범위: " + Z.open.map(o => o.sym + " 비중 큰 " + o.n + "개(" + (o.src !== o.sym ? "스왑이라 같은 지수를 담는 " + o.src + "의 비중을 씀, " : "") + "자산의 " + o.known.toFixed(0) + "%" + (o.lost.length ? ", 티커를 못 맞춰 뺀 항목 " + o.lost.join(" · ") : "") + ")").join(", ") + ". 나머지 회사의 발표는 여기 없습니다.");
    }
    if (Z.shut.length) el(out, "p", "", Z.shut.join(", ") + ": 스왑(파생 계약)으로 운용하거나 구성 자료를 읽지 못해 속 회사를 알 수 없습니다.");
    const no = E.no; if (no.length) el(out, "p", "", "구성 자료를 모으지 않은 ETF: " + no.join(", "));
    const got = Z.open.map(o => E.etfs[o.src].collected_at_kst).filter(Boolean).sort()[0];
    if (Z.open.length) el(out, "p", "hef", "내 몫 = ETF 보유 금액 × 하루 목표 배수 × 그 회사 비중. \"보통 ±\"는 그 회사가 지난 발표 직후처럼 움직일 때 ETF 를 거쳐 오는 크기이고, 발표 기록을 모은 회사만 나옵니다. 다른 회사가 함께 움직이는 몫은 들어 있지 않습니다. 배수는 하루 기준입니다. ETF 구성: " + (E.etfs[Z.open[0].src].source || "출처 미표시") + (got ? ", " + got + " 한국시간에 받음(구성 기준일은 출처에 없음)" : "") + ".");
  }
  function paint() {
    const H = window.hsmGet(); if (!H || !H.rows.length) { box.hidden = true; painted = ""; return; }
    const only = H.rows.every(x => kindOf(x.sym) === "etf"), E = etfNow(H);
    const Z = E.state === "ok" ? etfSee(H, E, Date.now()) : null;
    if (only && (E.state === "none" || E.state === "wait" || (Z && !Z.open.length && !E.bad.length))) { box.hidden = true; painted = ""; return; }   // ETF 만 갖고 있고 속을 열 자료가 없으면 보일 발표가 없다
    box.hidden = false; if (state === "idle") load();
    const now = Date.now(), key = JSON.stringify([open, state, E.state, more, fx, hernDay(now), H.miss, H.rows.map(x => { const r = rowsOf(x.sym); return [x.sym, Math.round(x.value), kindOf(x.sym), r.length, r.length ? r[r.length - 1].d : ""]; })]); if (key === painted) return; painted = key;
    head.setAttribute("aria-expanded", String(open)); arrow.textContent = open ? "접기" : "펼치기";
    const had = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.hern : ""; out.textContent = "";
    if (state !== "ok") { el(out, "p", "", "실적 일정을 불러오는 중…"); return; }
    if (!ed) el(out, "p", "hew", "지난 발표일 파일(data/earn_days.json)을 읽지 못해 움직인 크기를 셈하지 못했습니다. 화면을 다시 열어 주세요.");
    if (!ev) el(out, "p", "hew", "일정 파일(data/events.json)을 읽지 못해 예정일을 모릅니다. 화면을 다시 열어 주세요.");
    const R = hernCalc(H.rows, ed ? ed.items : null, ev ? ev.items : [], rowsOf, kindOf, now), p = el(out, "p"), bold = t => el(p, "b", "num", t), say = t => p.appendChild(document.createTextNode(t)), F = R.rows.find(r => r.date);
    if (F) {
      say("날짜가 잡힌 것 가운데 가장 가까운 발표는 "); bold(F.sym + " " + md(F.date) + "(" + dow(F.date) + ")"); say(" · " + left(F.left) + ".");
      if (F.usd != null) { say(" 지난 발표 직후 하루의 보통 크기(±" + F.med.toFixed(1) + "%)를 지금 보유에 대 보면 "); bold("±" + usd(F.usd)); say((fx ? "(약 " + won(F.usd * fx[1]) + ")" : "") + "입니다."); }
    } else if (only) { const c = Z && Z.rows.find(r => r.date); if (c) { say("보유 ETF 속 큰 회사 가운데 가장 가까운 발표는 "); bold(c.sym + " " + md(c.date) + "(" + dow(c.date) + ")"); say(" · " + left(c.left) + ". 내 몫은 "); bold(usd(c.exp)); say("입니다."); } else say("ETF 는 자기 실적 발표가 없습니다. 속에 든 큰 회사의 발표를 봅니다."); }
    else if (ev) say("보유 종목 가운데 실적 발표 날짜가 예정 목록에 잡힌 것이 아직 없습니다.");
    if (!p.firstChild) p.remove();
    if (!open) return;
    if (ev && !only) el(out, "p", "", R.soon.length ? "앞으로 " + HERN_SOON + "일 안에 발표가 잡힌 보유: " + R.soon.length + "개(" + R.soon.map(r => r.sym).join(", ") + "), 보유 전체의 " + R.soonW.toFixed(1) + "%." : "앞으로 " + HERN_SOON + "일 안에 발표가 잡힌 보유는 없습니다.");
    const u = only ? null : el(out, "ul"); if (u) u.setAttribute("aria-label", "발표가 가까운 순 보유 종목");
    R.rows.forEach(r => {
      const b = el(el(u, "li"), "button"); b.type = "button"; b.dataset.hern = r.sym; b.setAttribute("aria-label", r.sym + " 실적 발표 때 움직임, 차트 탭에서 열기");
      el(b, "b", "", r.sym); el(b, "span", "num her", r.usd == null ? "크기 자료 없음" : "±" + usd(r.usd));
      el(b, "small", "num", r.date ? md(r.date) + "(" + dow(r.date) + ") " + whenT(r.when) + " · " + left(r.left) : r.guess ? "날짜 미정 · 지난 간격이면 " + (+r.guess.d.slice(5, 7)) + "월 " + r.guess.part + "쯤" : ev ? "날짜 미정" : "예정일 확인 못 함");
      el(b, "small", "num her", r.usd == null ? "" : fx ? "약 " + won(r.usd * fx[1]) : "").style.fontWeight = "400";
      if (r.n) el(b, "small", "num hea", "보통 ±" + r.med.toFixed(1) + "%" + (r.times == null ? "" : "(평소 하루의 " + r.times.toFixed(1) + "배)") + " · " + r.n + "번 중 오름 " + r.up + " 내림 " + r.down + " · 가장 컸던 때 " + ymd(r.top.d) + " 발표 뒤 " + sg(r.top.move) + Math.abs(r.top.move).toFixed(1) + "% = " + sg(r.topUsd) + usd(r.topUsd));
      if (r.wait.length) el(b, "small", "num hea", ymd(r.wait[0]) + " 발표 뒤 종가는 아직 저장되지 않아 빠졌습니다.");
    });
    const few = R.rows.filter(r => r.n && r.n < 10);
    if (few.length) el(out, "p", "hew", "종목마다 발표가 " + Math.min(...few.map(r => r.n)) + (few.some(r => r.n !== few[0].n) ? "~" + Math.max(...few.map(r => r.n)) : "") + "번뿐이라 표본이 적습니다. 다음 발표가 이만큼 움직인다는 뜻이 아니고, 더 크게 움직일 수도 있습니다.");
    if (R.etf.length && !only) el(out, "p", "", "ETF 는 자기 실적 발표가 없어 위 목록에서 뺐습니다: " + R.etf.join(", ") + ". 속에 든 회사의 발표에는 함께 움직입니다.");
    if (E.state !== "none") etfPart(E, Z);
    if (H.miss.length) el(out, "p", "hew", "가격을 몰라 뺀 종목: " + H.miss.join(", "));
    const m = ed && ed.collected_at_kst || "", age = m ? (now - Date.parse(m.replace(" ", "T") + ":00+09:00")) / 86400000 : 0;
    if (age > HERN_OLD_DAYS) el(out, "p", "hew", "지난 발표일을 확인한 지 " + Math.floor(age) + "일이 지나 그 뒤의 발표가 빠져 있을 수 있습니다.");
    el(out, "p", "hef", (only ? "" : "±금액 = 지금 보유 금액 × 지난 발표 직후 하루 크기(오름 · 내림 구분 없음)의 가운데 값. 발표 날도 방향도 달라 종목끼리 더하지 않았습니다. ") + "예정일은 미국 날짜이고 회사가 확정하기 전 날짜가 섞여 있어 바뀔 수 있습니다"
      + (ev && ev.updated_at_kst ? "(일정 " + ev.updated_at_kst + " 한국시간 기준)" : "") + ". \"지난 간격이면\"은 지난 발표 사이 날수로 어림한 때이며 회사가 알린 날짜가 아닙니다. 지난 발표일: SEC 8-K 접수 시각" + (m ? "(" + m + " 확인)" : "") + ", 가격: 저장된 확정 일봉(분할 조정, 배당 미반영). "
      + (fx ? "원화는 " + fx[0] + " 환율 " + fx[1].toLocaleString("en-US") + "원 기준. " : "") + "종목을 누르면 차트 탭에서 발표마다의 기록을 볼 수 있습니다. 예측이나 매수·매도 추천이 아닙니다.");
    if (had) { const f = [...out.querySelectorAll("[data-hern]")].find(z => z.dataset.hern === had); if (f) f.focus({ preventScroll: true }); }
  }
  const safe = () => { try { paint(); } catch (e) { /* 이 카드가 실패해도 목록은 그대로 */ } };
  head.addEventListener("click", () => { open = !open; try { localStorage.setItem(KEY, open ? "1" : "0"); } catch (e) { /* 기억만 못 함 */ } safe(); });
  out.addEventListener("click", e => { if (e.target.closest("[data-hernmore]")) { more = !more; safe(); const m = out.querySelector("[data-hernmore]"); if (m) m.focus({ preventScroll: true }); return; } const b = e.target.closest("[data-hern]"); if (b) openChart(b.dataset.hern); });
  document.addEventListener("input", e => { if (e.target.dataset && e.target.dataset.hss) safe(); });
  if (typeof renderWatch === "function") { const w0 = renderWatch; renderWatch = function () { const v = w0.apply(this, arguments); safe(); return v; }; }
  const prev = onShow.watch; onShow.watch = function () { if (prev) prev(); safe(); };
  if (typeof window.krwFxFile === "function") window.krwFxFile().then(j => { const L = window.krwFxRows(j), x = L[L.length - 1]; if (x && x[1] > 0) { fx = x; safe(); } }).catch(() => {});
  setInterval(() => { if (!document.hidden && currentTab === "watch") safe(); }, 3000);
  document.addEventListener("books-ready", safe);
})();
