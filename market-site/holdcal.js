// holdcal.js — 관심종목 탭 "내 보유 손익 달력" 카드 (2026-12-25 개발 작업, 로드맵 J).
// 한 달을 월~금 달력에 놓고, 내 보유 전체가 그날 하루 얼마를 벌고 잃었는지(달러 · %)를 날마다 보인다. 오른쪽 끝은 그 주 합, 위는 그 달 합, 아래는 달마다 합.
// 보기 둘(localStorage "watch-holdcal-mode"): "log" = "산 기록" · "판 기록"의 실제 날과 주 수대로 / "now" = 지금 주식 수를 그날들에도 그대로 갖고 있었다고 놓은 것(실제로 번 돈이 아님). 산 기록이 없으면 "now"만.
//   log: 하루 손익 = 그날 (보유 금액 + 받은 돈 − 산 돈) − 전날의 같은 값. 산 날은 산 가격 → 종가, 판 날은 전날 종가 → 판 가격이 들어간다. 모두 더하면 buybench.js 표의 "내 기록 손익"과 같다
//        하루 % = 손익 ÷ (전날 보유 금액 + 그날 산 돈). buybench.js 의 bvsPath 와 같은 셈
//   now: 하루 손익 = Σ 지금 주식 수 × (그날 종가 − 전날 종가). 분할 조정 일봉이라 지금 주식 수를 그대로 곱한다
// 종목 빼기 · 분할 · 쉬는 날 · 늦은 기록 처리는 bvsCalc(buybench.js) 결과(list · steps)를 그대로 쓴다. 그 모양을 바꾸면 hcaLog 도 고칠 것. 달력 모양과 색 단계는 daycal.js 의 dclWeeks · dclLevel.
// 저장 종가로만 셈한다(지금 가격 · 배당 · 수수료 · 세금 · 환율 없음). 지난 기록일 뿐 — 예측·점수·매수·매도 판단을 만들지 않는다(고정 규칙 1-6). 커넥터·db 를 부르지 않는다. 글자는 textContent 로만.
// 2026-12-25 07:0x: "달러로 · 원화로"(localStorage "watch-holdcal-unit"). 원화는 hcaWon 이 위 결과(days)를 날마다 그날 환율(data/usdkrw.json, krwview.js 가 읽음)로 바꾼 것이다.
//   원화 하루 손익 = 그날 달러 손익 × 그날 환율(주가 몫) + 전날 보유 금액 × (그날 환율 − 전날 환율)(환율 몫). 사고판 돈은 그날 환율로 바꾼 것으로 놓는다(산 기록에 적은 환율은 쓰지 않음)
//   그날이나 전날 환율이 없으면 지어내지 않고 그날을 비우고(nofx) 합에서 뺀다. 환율 파일을 못 읽으면 달러로 보인다
// 2026-12-25 07:5x: "이 달 종목마다"(hcxSyms, 그 달 날마다의 종목 몫을 더한 것)와 "손익 달력 내보내기"(hcxPaint) — 둘 다 hcalexport.js.
// 2026-12-25 08:2x: "큰 일정이 있던 날"(달력의 ◆ 표 · 날짜를 눌렀을 때 그날 있던 일 · 일정이 있던 날과 없던 날 견주기) — hcalevt.js(hceKey · hceNow · hceDay · hcePaint · hceClick). 그 파일이 없어도 달력은 그대로 나온다.
// 2026-12-25 08:39: "배당락이 있던 날"(달력의 ○ 표 · 그날 몫의 배당 · 배당까지 더하면) — hcaldiv.js(hcdKey · hcdNow · hcdDay · hcdPaint). 달력의 손익과 합에는 배당을 넣지 않는다.
// 2026-12-25 09:5x: "시장 몫과 종목 몫"(보이는 달 · 셈한 기간의 손익을 시장 · 반도체만 · 종목 몫으로 나눔, 누른 날의 몫) — hcalpart.js(hcpKey · hcpNow · hcpDay · hcpPaint, 내보내기에는 hcpOut).
// hcalevt.js · hcaldiv.js · hcalpart.js · hcalexport.js · buybench.js 다음, watchjump.js 앞에 불러온다. hcaWon · hcaFx · hcaCellWon · hcaLog · hcaNow · hcaMonths · hcaCell 은 node 로 테스트할 수 있다.
const HCA_KEY = "watch-holdcal-mode", HCA_UNIT = "watch-holdcal-unit", HCA_GAP = 4, HCA_DAYS = 252, HCA_MON = 12;   // DAYS = "지금 주식 수로" 볼 때 거슬러 가는 거래일, MON = 아래 표에 보일 달 수
// R = bvsCalc 결과 → [{d, usd, pct | null(가진 것도 산 것도 없던 날), v 그날 종가 보유 금액, parts: [{sym, usd, buy, sell}]}] 옛날이 앞
function hcaLog(R, barOf) {
  if (!R || !R.ok) return []; const bar = barOf || (typeof bvsBar === "function" ? bvsBar : require("./buybench.js").bvsBar), first = R.line[0].d, old = {}; let pv = 0;
  return R.line.map(({ d }) => {
    const parts = []; let v = 0, usd = 0, bought = 0;
    R.list.forEach(o => {
      let s = null; for (const t of o.steps) { if (t.d <= d || d === first && t.d === R.from) s = t; else break; } if (!s) return;
      const b = s.q > 0 ? bar(o.R, d, 9) : null, val = b ? s.q * b.c : 0, net = val + s.got - s.paid, p = old[o.sym] || { net: 0, paid: 0, got: 0, val: 0 }, x = { sym: o.sym, prev: p.val, usd: net - p.net, buy: s.paid - p.paid, sell: s.got - p.got };
      if (val > 0 || p.val > 0 || x.buy > 0 || x.sell > 0) parts.push(x); v += val; usd += x.usd; bought += x.buy; old[o.sym] = { net, paid: s.paid, got: s.got, val };
    });
    const den = pv + bought; pv = v; return { d, usd, pct: den > 0 ? usd / den * 100 : null, v, parts };
  });
}
// list = [{sym, qty}] 지금 보유, rowsOf(sym) → 일봉(옛날이 앞) → {days(위와 같은 모양), none: [일봉 없는 종목], late: [{sym, d}] 기간 도중부터 들어간 종목, end}
function hcaNow(list, rowsOf, max) {
  const none = [], L = []; list.forEach(x => { if (!(x.qty > 0)) return; const r = (Array.isArray(rowsOf(x.sym)) ? rowsOf(x.sym) : []).filter(y => y && !y.live && typeof y.d === "string" && isFinite(y.c) && y.c > 0); if (r.length < 2) none.push(x.sym); else L.push({ sym: x.sym, qty: x.qty, r, at: new Map(r.map(y => [y.d, y.c])) }); });
  if (!L.length) return { days: [], none, late: [], end: null };
  const end = L.reduce((m, x) => (x.r[x.r.length - 1].d < m ? x.r[x.r.length - 1].d : m), "9999"), D = [...new Set(L.flatMap(x => x.r.map(y => y.d)))].filter(d => d <= end).sort().slice(-(max + 1)), days = [];
  for (let i = 1; i < D.length; i++) {
    const parts = []; let v = 0, base = 0, usd = 0;
    L.forEach(x => { const a = x.at.get(D[i - 1]), b = x.at.get(D[i]); if (!(a > 0 && b > 0)) return; const u = x.qty * (b - a); parts.push({ sym: x.sym, prev: x.qty * a, usd: u, buy: 0, sell: 0 }); usd += u; base += x.qty * a; v += x.qty * b; });
    days.push({ d: D[i], p0: D[i - 1], usd, pct: base > 0 ? usd / base * 100 : null, v, parts });
  }
  return { days, none, late: L.filter(x => D.length > 1 && x.r[0].d > D[0]).map(x => ({ sym: x.sym, d: x.r[1].d })), end };
}
// 달마다 [{ym, usd, pct(하루 %를 이어 곱함), up, down, best, worst}] 옛날이 앞. 가진 것이 없던 날(pct null)은 세지 않는다
function hcaMonths(days) {
  const out = []; days.forEach(x => {
    const ym = x.d.slice(0, 7); let m = out[out.length - 1]; if (!m || m.ym !== ym) { m = { ym, usd: 0, k: 1, up: 0, down: 0, n: 0, best: null, worst: null }; out.push(m); }
    if (x.pct == null) return; m.usd += x.usd; m.k *= 1 + x.pct / 100; m.n++; if (x.usd >= 0.005) m.up++; else if (x.usd <= -0.005) m.down++;
    if (!m.best || x.usd > m.best.usd) m.best = x; if (!m.worst || x.usd < m.worst.usd) m.worst = x;
  });
  return out.map(({ k, ...m }) => ({ ...m, pct: (k - 1) * 100 }));
}
// 달력 칸에 들어갈 짧은 달러 글자. 1만 달러부터는 k(천 달러)
function hcaCell(v) { const a = Math.abs(v), s = v < 0 ? "\u2212$" : "+$"; if (a < 0.5) return "$0"; return s + (a < 9999.5 ? Math.round(a).toLocaleString("en-US") : a < 99950 ? (a / 1000).toFixed(1) + "k" : Math.round(a / 1000).toLocaleString("en-US") + "k"); }
// 그날 환율 찾기. fx = [[날짜, 1달러당 원]] 옛날이 앞. 그날 값이 없으면 앞 HCA_GAP 일 안의 값을 쓰되, 뒤에 더 새 환율이 있을 때만(환율 쪽만 쉰 날). 저장된 마지막 환율 뒤의 날은 null
function hcaFx(fx) {
  const F = (Array.isArray(fx) ? fx : []).filter(x => x && typeof x[0] === "string" && x[1] > 0), at = new Map(F.map(x => [x[0], x[1]])), end = F.length ? F[F.length - 1][0] : "";
  return d => { if (at.has(d)) return at.get(d); if (!(d < end)) return null; let p = null; for (const x of F) { if (x[0] < d) p = x; else break; } return p && (Date.parse(d) - Date.parse(p[0])) / 864e5 <= HCA_GAP ? p[1] : null; };
}
// hcaLog · hcaNow 의 days → 같은 모양의 원화 days. 더 붙는 것: px 주가 몫 · fxw 환율 몫 · f0 전날 환율 · f1 그날 환율 · was 그날 달러 손익 / 환율을 모르는 날은 nofx: true, pct: null
function hcaWon(days, fx) {
  const at = hcaFx(fx); let pd = null;
  return days.map(x => {
    const v0 = x.parts.reduce((a, q) => a + q.prev, 0), f1 = at(x.d), q0 = x.p0 || pd, f0 = q0 ? at(q0) : null, idle = x.pct == null; pd = x.d;
    // p0(앞 거래일)는 hcaNow 만 적어 준다. hcaLog 는 첫날에 전날 보유가 없으므로 앞줄의 날짜면 된다
    if (idle || !f1 || v0 > 0 && !f0) return { d: x.d, usd: 0, pct: null, v: f1 ? x.v * f1 : 0, parts: [], nofx: !idle };
    const g = v0 > 0 ? f1 - f0 : 0, parts = x.parts.map(q => ({ sym: q.sym, prev: q.prev * (f0 || f1), usd: q.usd * f1 + q.prev * g, buy: q.buy * f1, sell: q.sell * f1 })), px = x.usd * f1, fxw = v0 * g, den = v0 * (f0 || f1) + x.parts.reduce((a, q) => a + q.buy, 0) * f1;
    return { d: x.d, usd: px + fxw, pct: den > 0 ? (px + fxw) / den * 100 : null, v: x.v * f1, parts, px, fxw, f0: v0 > 0 ? f0 : null, f1, was: x.usd };
  });
}
// 달력 칸에 들어갈 짧은 원화 글자. 1만 원부터는 만, 1억 원부터는 억
function hcaCellWon(v) { const a = Math.abs(v), s = v < 0 ? "\u2212" : "+"; if (a < 0.5) return "0"; return s + (a < 9999.5 ? Math.round(a).toLocaleString("en-US") : a < 999500 ? (a / 1e4).toFixed(1) + "만" : a < 99995000 ? Math.round(a / 1e4).toLocaleString("en-US") + "만" : (a / 1e8).toFixed(1) + "억"); }
if (typeof module !== "undefined") module.exports = { HCA_KEY, HCA_UNIT, HCA_DAYS, hcaFx, hcaWon, hcaCellWon, hcaLog, hcaNow, hcaMonths, hcaCell };

if (typeof document !== "undefined" && typeof window !== "undefined") (function () {
  const near = document.getElementById("hrk") || document.getElementById("hblog"); if (!near || typeof books === "undefined" || typeof bvsCalc !== "function" || typeof dclWeeks !== "function" || typeof onShow === "undefined") return;
  const KEY = "watch-holdcal-open", B = "#hcal"; let open = window.innerWidth >= 820, painted = "", ym = null, sel = null, forced = null, unit = "usd", fxJ = null, fxBad = false, fxWait = false;
  try { const v = localStorage.getItem(KEY); if (v != null) open = v === "1"; if (localStorage.getItem(HCA_UNIT) === "krw") unit = "krw"; } catch (e) { /* 기억 못 해도 동작 */ }
  const st = document.createElement("style");
  st.textContent = B + "{background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:6px 14px 12px;display:flex;flex-direction:column;gap:8px}" + B + "[hidden]{display:none}"
    + B + " .cah{display:flex;align-items:center;justify-content:space-between;gap:10px;min-height:40px;width:100%;padding:0;text-align:left;font-size:15px;font-weight:600}" + B + " .cah i{flex:0 0 auto;font-style:normal;font-size:12px;font-weight:400;color:var(--soft);border:1px solid var(--line);border-radius:999px;padding:4px 11px}"
    + B + " .caout{display:flex;flex-direction:column;gap:8px}" + B + " p{margin:0;font-size:13px;color:var(--soft);overflow-wrap:anywhere}" + B + " p b{font-weight:600;color:var(--ink);white-space:nowrap}" + B + " .up," + B + " p b.up{color:var(--up)}" + B + " .down," + B + " p b.down{color:var(--down)}" + B + " .caw{color:var(--ma5)}" + B + " .caf{font-size:11.5px;color:var(--muted)}" + B + " h3{margin:6px 0 0;font-size:13px;font-weight:600}"
    + B + " .cam{display:grid;grid-template-columns:1fr 1fr;gap:6px}" + B + " .cam button{min-height:44px;border:1px solid var(--line);border-radius:10px;font-size:13px;padding:4px 6px}" + B + " .cam button[aria-pressed=true]{background:var(--ink);color:var(--bg);border-color:var(--ink);font-weight:600}"
    + B + " .can{display:grid;grid-template-columns:44px minmax(0,1fr) 44px;gap:8px;align-items:center}" + B + " .can button{min-height:44px;width:44px;padding:0;border:1px solid var(--line);border-radius:10px}" + B + " .can button:disabled{opacity:.35}" + B + " .cat{text-align:center;font-size:15px;font-weight:600}" + B + " .cat small{display:block;font-size:12px;font-weight:400;color:var(--soft);word-break:keep-all}"
    + B + " .cag{display:grid;grid-template-columns:repeat(5,minmax(0,1fr)) minmax(0,1fr);gap:3px}" + B + " .cahd{font-size:12px;color:var(--muted);text-align:center}"
    + B + " .cac{min-height:58px;border:1px solid var(--line);border-radius:8px;background:var(--bg);color:var(--ink);padding:3px 0;font:inherit;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;min-width:0;position:relative}" + B + " button.cac{cursor:pointer}"
    + B + " .cac i{font-style:normal;font-size:11px;color:var(--soft);line-height:1.2}" + B + " .cac b{font-family:var(--num);font-size:11.5px;letter-spacing:-.03em;font-weight:600;line-height:1.25;white-space:nowrap}" + B + " .cac em{font-style:normal;font-size:10.5px;color:var(--soft);line-height:1.2}" + B + " .cac.none{border-color:transparent;background:transparent}" + B + " .cac.wk{background:transparent}"
    + B + " .c1u{background:rgba(55,211,154,.13)}" + B + " .c2u{background:rgba(55,211,154,.29)}" + B + " .c3u{background:rgba(55,211,154,.48)}" + B + " .c1d{background:rgba(255,122,122,.13)}" + B + " .c2d{background:rgba(255,122,122,.29)}" + B + " .c3d{background:rgba(255,122,122,.46)}"
    + B + " .cac[aria-pressed=true]{outline:2px solid var(--ma20);outline-offset:1px}" + B + " .cac s," + B + " .cal s{width:6px;height:6px;border-radius:50%;background:var(--ma5);text-decoration:none;display:inline-block}" + B + " .cac s{position:absolute;top:4px;right:4px}"
    + B + " .cal{display:flex;flex-wrap:wrap;gap:4px 12px;font-size:12px;color:var(--soft)}" + B + " .cal span{display:inline-flex;align-items:center;gap:5px}" + B + " .cal u{width:14px;height:12px;border-radius:3px;text-decoration:none}"
    + B + " .cad{border:1px solid var(--line);border-radius:10px;padding:10px 12px;background:var(--bg);display:flex;flex-direction:column;gap:4px;font-size:13px;color:var(--soft)}" + B + " .cad strong{font-size:14px;color:var(--ink)}" + B + " .cad strong .up{color:var(--up)}" + B + " .car{display:flex;justify-content:space-between;gap:10px}" + B + " .car span:last-child{text-align:right}"
    + B + " .cas>div{display:grid;grid-template-columns:52px minmax(0,1fr) auto;gap:8px;align-items:center;min-height:28px;font-size:13px}" + B + " .cas i{height:8px}" + B + " .cas u{display:block;height:8px;min-width:2px;border-radius:4px;text-decoration:none}" + B + " .cas u.u{background:var(--up)}" + B + " .cas u.d{background:var(--down)}"
    + B + " .caq{display:flex;flex-direction:column}" + B + " .caq button{display:grid;grid-template-columns:72px minmax(0,1fr) auto;gap:8px;align-items:center;min-height:44px;padding:4px 0;border-bottom:1px solid var(--line);font-size:13px;text-align:left}" + B + " .caq button[aria-current]{font-weight:600}" + B + " .caq small{font-size:12px;font-weight:400;color:var(--soft)}" + B + " .caq span:last-child{text-align:right}"
    + B + " button:focus-visible{outline:2px solid var(--ma20);outline-offset:1px}";
  document.head.appendChild(st);
  const el = (to, tag, cls, text) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; to.appendChild(x); return x; }, btn = (to, cls, text) => { const x = el(to, "button", cls, text); x.type = "button"; return x; };
  let W1 = false;   // 이번에 그리는 것이 원화인지(paint 가 정함)
  const usd = v => W1 ? Math.round(Math.abs(v)).toLocaleString("en-US") + "원" : "$" + Math.abs(v).toLocaleString("en-US", { minimumFractionDigits: Math.abs(v) < 1000 ? 2 : 0, maximumFractionDigits: Math.abs(v) < 1000 ? 2 : 0 }), sg = v => (v < 0 ? "\u2212" : "+"), gain = v => (Math.abs(v) < (W1 ? 0.5 : 0.005) ? (W1 ? "0원" : "$0") : sg(v) + usd(v)), pct = (v, n) => { const s = Math.abs(v).toFixed(n == null ? 1 : n); return (+s === 0 ? "" : sg(v)) + s + "%"; }, tone = v => (Math.abs(v) < 0.005 ? "" : v > 0 ? "up" : "down");
  const won2 = v => v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + "원";
  const DOW = "일월화수목금토", say = d => (+d.slice(5, 7)) + "월 " + (+d.slice(8)) + "일(" + DOW[new Date(d + "T00:00:00Z").getUTCDay()] + ")", md = d => (+d.slice(5, 7)) + "/" + (+d.slice(8)), mon = m => (+m.slice(0, 4)) + "년 " + (+m.slice(5)) + "월", isOpen = d => (typeof isTradingDay === "function" ? isTradingDay(d) : true);
  const box = document.createElement("section"); box.id = "hcal"; box.setAttribute("aria-label", "내 보유 손익 달력"); box.hidden = true; near.after(box);
  const head = btn(box, "cah"), title = el(head, "span", "", "내 보유 손익 달력"), arrow = el(head, "i"), out = el(box, "div", "caout"); title.id = "hcalTitle";
  const load = (k, f) => { try { return f(JSON.parse(localStorage.getItem(k))); } catch (e) { return []; } }, rowsOf = s => (books[s] || {}).rows;
  const splitsOf = s => { const m = typeof indexInfo !== "undefined" && indexInfo && indexInfo.tickers ? indexInfo.tickers.find(t => t.sym === s) : null; return m && m.splits; };
  const WHY = { none: "저장 일봉 없음", old: "저장 일봉이 시작되기 전에 산 기록이 있음", young: "저장 일봉이 시작되기 전에 산 기록이 있음", over: "산 것보다 많이 팖", gap: "그날의 종가 없음" };
  // 환율은 "원화로"를 고른 뒤에만 읽는다(같은 파일을 쓰는 다른 카드와 한 번만). 실패하면 달러로 보이고, 단추를 다시 누르면 다시 읽는다
  function needFx() { if (fxJ || fxWait || fxBad) return; if (typeof window.krwFxFile !== "function" || typeof window.krwFxRows !== "function") { fxBad = true; return; } fxWait = true; window.krwFxFile().then(j => { fxJ = j; }, () => { fxBad = true; }).then(() => { fxWait = false; safe(); }); }
  function paint() {
    const buys = load(BYL_KEY, bylClean), sells = load("sell-log-v1", slgClean); let H = null; try { H = typeof window.hsmGet === "function" ? window.hsmGet() : null; } catch (e) { /* 산 기록만으로 그린다 */ }
    const hold = (H && H.rows ? H.rows : []).filter(x => x.qty > 0).map(x => ({ sym: x.sym, qty: x.qty })); if (!Object.keys(books).length || !buys.length && !hold.length) { box.hidden = true; painted = ""; return; }
    let want = forced; try { want = localStorage.getItem(HCA_KEY) || forced; } catch (e) { /* 이번 화면에서 고른 값만 */ }
    const mode = !buys.length ? "now" : !hold.length ? "log" : want === "now" ? "now" : "log", syms = [...new Set(buys.map(x => x.sym).concat(hold.map(x => x.sym), "QQQ"))];
    if (unit === "krw") needFx(); const fx = unit === "krw" && fxJ ? window.krwFxRows(fxJ) : null, fz = fx ? fx[fx.length - 1] : null; W1 = !!fx;
    const key = JSON.stringify([open, typeof hceKey === "function" && hceKey(open, safe), typeof hcdKey === "function" && hcdKey(open, safe), typeof hcpKey === "function" && hcpKey(open, safe), mode, unit, fxBad, fx && [fx.length, fz], ym, sel, buys, sells, hold, syms.map(s => { const r = rowsOf(s) || [], z = r[r.length - 1] || {}; return [r.length, z.d, z.c, splitsOf(s)]; })]); box.hidden = false; if (key === painted) return; painted = key;
    head.setAttribute("aria-expanded", String(open)); arrow.textContent = open ? "접기" : "펼치기"; out.textContent = "";
    const R = mode === "log" ? bvsCalc(buys, sells, splitsOf, rowsOf, rowsOf("QQQ")) : null, N = mode === "now" ? hcaNow(hold, rowsOf, HCA_DAYS) : null, raw = R ? hcaLog(R) : N.days, days = fx ? hcaWon(raw, fx) : raw, M = hcaMonths(days), text = (p, t) => p.appendChild(document.createTextNode(t)), bold = (p, v, more) => el(p, "b", "num " + tone(v), gain(v) + (more || ""));
    if (open && buys.length && hold.length) { const g = el(out, "div", "cam"); g.setAttribute("role", "group"); g.setAttribute("aria-label", "무엇으로 셈할지"); [["log", "산 기록대로"], ["now", "지금 주식 수로"]].forEach(([k, t]) => { const b = btn(g, "", t); b.dataset.cam = k; b.setAttribute("aria-pressed", String(k === mode)); }); }
    if (open) { const g = el(out, "div", "cam"); g.setAttribute("role", "group"); g.setAttribute("aria-label", "어느 돈으로 볼지"); [["usd", "달러로"], ["krw", "원화로"]].forEach(([k, t]) => { const b = btn(g, "", t); b.dataset.cau = k; b.setAttribute("aria-pressed", String(k === unit)); }); }
    if (unit === "krw" && !fx) el(out, "p", "caw", fxBad ? "환율 자료를 읽지 못해 달러로 보입니다. \"원화로\"를 다시 누르면 다시 읽습니다." : "환율을 읽는 중입니다. 그동안 달러로 보입니다.");
    const gone = R ? R.skip.map(x => x.sym + "(" + WHY[x.why] + ")") : N.none.map(s => s + "(저장 일봉 없음)");
    if (!days.length) { el(out, "p", "", R && R.why === "late" ? "산 기록이 모두 저장된 마지막 종가(" + md(R.end) + ") 뒤의 것이라 아직 셈할 수 없습니다. 화면 위 \"빠진 거래일 이어 보기\"를 켜면 그 뒤 날짜까지 셈합니다." : "저장 일봉으로 셈할 수 있는 종목이 없습니다."); if (gone.length) el(out, "p", "caw", "뺀 종목: " + gone.join(", ")); return; }
    const by = new Map(days.map(x => [x.d, x])), z = days[days.length - 1], at0 = M.findIndex(x => x.ym === ym), at = at0 < 0 ? M.length - 1 : at0, m = M[at], cur = m.ym, p = el(out, "p");
    text(p, "마지막 저장 거래일 " + say(z.d) + " 하루 "); if (z.pct == null) text(p, z.nofx ? "환율 없음" : "가진 것 없음"); else bold(p, z.usd, " (" + pct(z.pct) + ")"); text(p, ", " + (+z.d.slice(5, 7)) + "월 들어 "); bold(p, M[M.length - 1].usd); text(p, mode === "now" ? " — 지금 주식 수를 그대로 갖고 있었다면." : "입니다.");
    if (!open) return;
    if (mode === "now") el(out, "p", "caw", "실제로 번 돈이 아니라, 지금 주식 수를 그날들에도 그대로 갖고 있었다고 놓은 값입니다." + (buys.length ? "" : " 아래 \"산 기록\"에 산 날과 가격을 적으면 실제 기록대로 볼 수 있습니다."));
    const EV = typeof hceNow === "function" ? hceNow(days) : null, DV = typeof hcdNow === "function" ? hcdNow(raw, days, rowsOf, splitsOf) : null, PT = typeof hcpNow === "function" ? hcpNow(raw, days, rowsOf) : null; let mark = false, ring = false;
    const inM = days.filter(x => x.d.slice(0, 7) === cur), nav = el(out, "div", "can"), go = (to, t, lab) => { const b = btn(nav, "", t); b.setAttribute("aria-label", lab); b.dataset.dir = t; if (to) b.dataset.cay = to.ym; else b.disabled = true; };
    go(M[at - 1], "◀", "앞 달"); const T = el(nav, "div", "cat", mon(cur)); T.setAttribute("aria-live", "polite"); const s = el(T, "small"); if (m.n) { el(s, "span", "num " + tone(m.usd), gain(m.usd) + " (" + pct(m.pct) + ")"); text(s, " · 번 날 " + m.up + " · 잃은 날 " + m.down); } else text(s, inM.some(x => x.nofx) ? "환율이 없어 셈하지 못함" : "가진 것이 없던 달"); go(M[at + 1], "▶", "다음 달");
    const A = days.filter(x => x.pct != null).map(x => Math.abs(x.pct)).sort((a, b) => a - b), h = A.length >> 1, med = A.length ? (A.length % 2 ? A[h] : (A[h - 1] + A[h]) / 2) : 0;
    const day = sel && sel.slice(0, 7) === cur && by.get(sel) || inM[inM.length - 1], g = el(out, "div", "cag"); let kilo = false, dot = false; ["월", "화", "수", "목", "금", "한 주"].forEach(t => el(g, "div", "cahd", t));
    const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" }), cell = v => { const t = W1 ? hcaCellWon(v) : hcaCell(v); if (t.endsWith("k")) kilo = true; return t; };
    dclWeeks(cur, [], isOpen).forEach(w => {
      w.days.forEach(d => {
        if (!d) { el(g, "div", "cac none"); return; } const x = by.get(d), on = x && x.pct != null, lv = on ? dclLevel(x.pct, med) : 0, c = x ? btn(g, "cac" + (lv ? " c" + lv + (x.usd > 0 ? "u" : "d") : "")) : el(g, "div", "cac"); el(c, "i", "", String(+d.slice(8)));
        if (!x) { el(c, "em", "", !isOpen(d) ? "휴장" : d > today ? "" : d > z.d ? "저장 전" : "–"); return; }
        const tr = x.parts.some(q => q.buy > 0.005 || q.sell > 0.005); c.dataset.cad = d; c.setAttribute("aria-pressed", String(x === day)); if (x.nofx) el(c, "em", "", "환율 없음"); else el(c, "b", "", on ? cell(x.usd) : "–"); if (on) el(c, "em", "num", pct(x.pct)); if (tr) { dot = true; el(c, "s"); } const ev = EV && EV.get(d); if (ev) { mark = true; el(c, "q"); } const dv = DV && DV.map.get(d); if (dv) { ring = true; el(c, "var"); }
        c.setAttribute("aria-label", say(d) + " " + (on ? gain(x.usd) + ", " + pct(x.pct, 2) : x.nofx ? "환율 없음" : "가진 것 없음") + (tr ? ", 사거나 판 날" : "") + (ev ? ", " + ev.map(e => e.t).join(", ") : "") + (dv ? ", " + dv.map(e => e.sym + " 배당락").join(", ") : ""));
      });
      const fri = new Date(Date.parse(w.mon) + 4 * 864e5).toISOString().slice(0, 10), W = days.filter(x => x.d >= w.mon && x.d <= fri && x.pct != null), c = el(g, "div", "cac wk"); if (W.length) { const u = W.reduce((a, x) => a + x.usd, 0); el(c, "b", tone(u), cell(u)); } else el(c, "em", "", "–");
    });
    const lg = el(out, "div", "cal"); [["1", "평소보다 작음"], ["2", "평소의 1~2배"], ["3", "2배 이상"]].forEach(([k, t]) => { const q = el(lg, "span"); el(q, "u", "c" + k + "u"); el(q, "u", "c" + k + "d"); text(q, t); }); if (dot) { const q = el(lg, "span"); el(q, "s"); text(q, "사거나 판 날"); } if (mark) { const q = el(lg, "span"); el(q, "q"); text(q, "큰 일정이 있던 날"); } if (ring) { const q = el(lg, "span"); el(q, "var"); text(q, "배당락일"); } if (kilo) el(lg, "span", "", "k = 1,000달러"); if (W1) el(lg, "span", "", "단위 원");
    if (day) {
      const o = el(out, "div", "cad"); o.id = "hcalDay"; const t = el(o, "strong", "", say(day.d) + " "); if (day.pct != null) el(t, "span", "num " + tone(day.usd), gain(day.usd) + " (" + pct(day.pct, 2) + ")"); else text(t, day.nofx ? "환율이 없어 셈하지 못함" : "가진 것 없음");
      const row = (k, v, c) => { const r = el(o, "div", "car"); el(r, "span", "", k); el(r, "span", "num " + (c || ""), v); };
      if (typeof hceDay === "function") hceDay(o, EV, day.d, row); if (typeof hcdDay === "function") hcdDay(DV, day.d, row, gain);
      day.parts.slice().sort((a, b) => Math.abs(b.usd) - Math.abs(a.usd)).forEach(q => row(q.sym + (q.buy > 0.005 ? " · " + usd(q.buy) + " 삼" : "") + (q.sell > 0.005 ? " · " + usd(q.sell) + " 팖" : ""), gain(q.usd), tone(q.usd)));
      if (typeof hcpDay === "function") hcpDay(PT, days, day.d, row, gain, tone, W1);
      if (W1 && day.pct != null) { const n = Math.round(day.usd), k = Math.round(day.fxw); row("주가가 바뀐 몫", gain(n - k), tone(n - k)); row("환율이 바뀐 몫", day.f0 ? gain(k) : "없음(처음 산 날)", day.f0 ? tone(k) : ""); row("환율(1달러)", (day.f0 ? won2(day.f0) + " → " : "") + won2(day.f1)); }
      if (day.pct != null) row("그날 종가 보유 금액", usd(day.v));
    }
    if (W1 && m.n) {
      const L = inM.filter(x => x.pct != null), n = Math.round(m.usd), k = Math.round(L.reduce((a, x) => a + x.fxw, 0)), flip = L.filter(x => Math.abs(x.was) >= 0.005 && Math.abs(x.usd) >= 0.5 && x.was > 0 !== x.usd > 0), q = el(out, "p"); q.id = "hcalFx";
      text(q, "이 달 원화 손익 가운데 주가 몫 "); bold(q, n - k); text(q, ", 환율 몫 "); bold(q, k); text(q, "."); if (flip.length) text(q, " 달러와 원화의 방향이 달랐던 날 " + flip.length + "일(" + flip.slice(0, 4).map(x => md(x.d)).join(", ") + (flip.length > 4 ? " 등" : "") + ").");
    }
    if (m.n > 1 && m.best.usd > 0.005 && m.worst.usd < -0.005) { const q = el(out, "p"); text(q, "이 달 가장 많이 번 날 " + md(m.best.d) + " "); bold(q, m.best.usd); text(q, ", 가장 많이 잃은 날 " + md(m.worst.d) + " "); bold(q, m.worst.usd); }
    if (m.n && typeof hcxSyms === "function") {
      const L = hcxSyms(inM), top = L.reduce((a, x) => Math.max(a, Math.abs(x.usd)), 0); if (L.length > 1) { el(out, "h3", "", "이 달 종목마다"); const q = el(out, "div", "cas"); q.id = "hcalSyms"; L.forEach(x => { const r = el(q, "div"); el(r, "span", "", x.sym); const w = el(el(r, "i"), "u", x.usd > 0 ? "u" : "d"); w.style.width = (top > 0 ? Math.abs(x.usd) / top * 100 : 0) + "%"; el(r, "span", "num " + tone(x.usd), gain(x.usd)); }); }
    }
    if (M.length > 1) { el(out, "h3", "", "달마다"); const q = el(out, "div", "caq"); M.slice(-HCA_MON).reverse().forEach(x => { const b = btn(q); b.dataset.cay = x.ym; if (x.ym === cur) b.setAttribute("aria-current", "true"); el(b, "span", "num", x.ym.slice(2).replace("-", "년 ").replace(/ 0/, " ") + "월"); el(b, "small", "", x.n ? "번 날 " + x.up + " · 잃은 날 " + x.down : "가진 것 없음"); el(b, "span", "num " + tone(x.usd), x.n ? gain(x.usd) + " (" + pct(x.pct) + ")" : "–"); }); }
    if (typeof hcpPaint === "function") hcpPaint(out, days, PT, cur, { gain, tone, cell: W1 ? hcaCellWon : hcaCell, mode, won: W1 });
    if (typeof hcePaint === "function") hcePaint(out, days, EV, { gain, pct, tone, mode });
    if (typeof hcdPaint === "function") hcdPaint(out, days, DV, cur, { gain, tone, mode, won: W1 });
    if (typeof hcxPaint === "function") hcxPaint(out, { days, M, mode, won: W1, cur, gone, late: R ? R.late : 0, part: N ? N.late : [], fxEnd: fz ? fz[0] : null, ev: EV, dv: DV, pt: typeof hcpOut === "function" ? hcpOut(PT) : null });
    { const no = days.filter(x => x.nofx); if (no.length) el(out, "p", "caw", "환율이 없어 뺀 날 " + no.length + "일(" + md(no[0].d) + (no.length > 1 ? " ~ " + md(no[no.length - 1].d) : "") + "). 저장된 환율은 " + md(fx[0][0]) + "(" + fx[0][0].slice(0, 4) + "년) ~ " + md(fz[0]) + " 것이고, 뺀 날은 합에도 들어 있지 않습니다."); }
    if (R && R.late) el(out, "p", "caw", md(R.end) + " 뒤의 산 기록 · 판 기록 " + R.late + "건은 아직 넣지 않았습니다. 화면 위 \"빠진 거래일 이어 보기\"를 켜면 그 뒤 날짜까지 셈합니다.");
    if (R && R.odd.length) el(out, "p", "caw", "산 가격이 그날의 저가~고가에서 크게 벗어난 기록이 있습니다: " + R.odd.slice(0, 5).map(x => x.sym + " " + md(x.d)).join(", ") + (R.odd.length > 5 ? " 외 " + (R.odd.length - 5) + "건" : "") + ". 산 날이나 가격이 다르면 그날 손익이 실제보다 크게 나옵니다.");
    if (N && N.late.length) el(out, "p", "caw", N.late.map(x => x.sym + " 은(는) " + x.d.slice(2).replace(/-/g, "/")).join(", ") + " 부터만 들어 있습니다(그 앞은 저장 일봉 없음).");
    if (gone.length) el(out, "p", "caw", "뺀 종목: " + gone.join(", "));
    el(out, "p", "caf", (mode === "log" ? "산 날은 산 가격에서 그날 종가까지, 판 날은 전날 종가에서 판 가격까지를 그날 손익으로 넣었습니다. 모든 날을 더하면 산 기록 전체의 손익이 됩니다. " : "") + "하루 %는 전날 보유 금액" + (mode === "log" ? "에 그날 산 돈을 더한 것" : "") + "에 견준 값입니다. 색 진하기는 내 보유의 평소 하루 등락 크기(가운데 값 " + med.toFixed(2) + "%)가 기준입니다. 한 주 합은 달이 바뀌는 주면 다른 달의 날도 넣습니다. 날짜는 미국 거래일, 가격은 저장된 확정 종가(" + z.d + " 까지, 분할 조정)이며 배당 · 수수료 · 세금" + (W1 ? "은 넣지 않았습니다. 원화는 하루하루를 그날 환율(Twelve Data USD/KRW 일봉 종가, " + fz[0] + " 까지)로 바꾼 값입니다. 환율의 하루 마감은 미국 장 마감과 몇 시간 다릅니다. 사고판 돈도 그날 환율로 바꾼 것으로 놓았으므로, 직접 적은 환율로 셈하는 다른 카드의 원화 손익과 다를 수 있습니다." : " · 환율은 넣지 않았습니다.") + " 지난 기록일 뿐 앞으로를 뜻하지 않으며 매수·매도 추천이 아닙니다.");
  }
  const safe = () => { try { paint(); } catch (e) { /* 이 카드가 실패해도 목록은 그대로 */ } };
  head.addEventListener("click", () => { open = !open; try { localStorage.setItem(KEY, open ? "1" : "0"); } catch (e) { /* 기억만 못 함 */ } safe(); });
  out.addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b) return; const D = b.dataset; let k = "";
    const h = typeof window.hceClick === "function" ? window.hceClick(b) : null; if (h && h.day) { sel = h.day; ym = h.day.slice(0, 7); safe(); const c = out.querySelector('[data-cad="' + h.day + '"]'); if (c) { c.scrollIntoView({ block: "center" }); c.focus({ preventScroll: true }); } return; }
    if (h) { safe(); const f = out.querySelector(h.find); if (f) f.focus({ preventScroll: true }); return; }
    if (D.cam) { forced = D.cam; try { localStorage.setItem(HCA_KEY, D.cam); } catch (x) { /* 이번 화면에서만 */ } k = '[data-cam="' + D.cam + '"]'; } else if (D.cau) { unit = D.cau; fxBad = false; try { localStorage.setItem(HCA_UNIT, unit); } catch (x) { /* 이번 화면에서만 */ } k = '[data-cau="' + unit + '"]'; } else if (D.cay) { ym = D.cay; sel = null; k = D.dir ? '[data-dir="' + D.dir + '"]' : '.caq [data-cay="' + D.cay + '"]'; } else if (D.cad) { sel = D.cad; ym = D.cad.slice(0, 7); k = '[data-cad="' + D.cad + '"]'; } else return;
    safe(); const f = out.querySelector(k); if (f && !f.disabled) f.focus({ preventScroll: true });
  });
  // 기록이 바뀌면(같은 화면에서 넣기 · 지우기는 저장 뒤에) 따라간다
  const soon = () => setTimeout(safe, 0); ["hblog", "hslog"].forEach(id => { const x = document.getElementById(id); if (x) ["submit", "click"].forEach(n => x.addEventListener(n, soon)); });
  const prev = onShow.watch; onShow.watch = function () { if (prev) prev(); safe(); };
  setInterval(() => { if (!document.hidden && currentTab === "watch") safe(); }, 3000);
  document.addEventListener("books-ready", safe); safe();
})();
