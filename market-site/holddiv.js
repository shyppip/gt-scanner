// holddiv.js — 관심종목 탭 "내 보유로 받는 배당" 카드 (2026-12-22 개발 작업).
// 지금 보유 주식 수에 최근 1년에 나온 주당 배당금(data/dividends.json, 회사가 발표한 것만)을 곱해: 1년 합(세전·미국 15% 뗀 뒤·원화), 종목별 몫, 배당락 달별 금액, 이미 발표된 다가오는 배당을 셈한다.
// "지난 1년과 똑같이 나온다면"이라는 어림일 뿐 앞으로의 배당 예측이 아니다. 배당이 많은 종목을 권하거나 줄 세워 추천하지 않는다(고정 규칙 1-6). 커넥터는 부르지 않는다. 글자는 textContent 로만.
// 보유 값은 holdsum.js 의 hsmGet 만, 최근 1년 배당 고르기는 calendar.js 의 calDivSummary 만 쓴다(일정 탭 배당 카드와 같은 값). holdrisk.js 다음, status.js 앞에 불러온다. hdvdCalc·hdvdDay 는 node 로 테스트할 수 있다.
const HDVD_TAX = 0.15;   // 미국에서 떼는 배당 세금(한미 조세조약 일반 주식 배당). 금융소득이 많은 사람의 국내 종합과세는 셈하지 않는다
const hdvdDay = now => new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date(now));   // 미국 동부 날짜 YYYY-MM-DD
// hold = hsmCalc 의 rows([{sym, qty, value, cost}]), div = dividends.json, splitsOf(sym) → 분할 기록, firstOf(sym) → 저장 일봉 첫날
function hdvdCalc(hold, div, splitsOf, firstOf, now) {
  const SUM = typeof calDivSummary === "function" ? calDivSummary : require("./calendar.js").calDivSummary, D = /^\d{4}-\d{2}-\d{2}$/;
  const today = hdvdDay(now), S = new Map(SUM(div, splitsOf, now).map(r => [r.sym, r])), zero = div && Array.isArray(div.checked_none) ? div.checked_none : [];
  const rows = [], none = [], unk = [], skip = [], soon = [], months = {}, got = new Set();
  hold.forEach(x => {
    const r = S.get(x.sym); if (!r) { (zero.includes(x.sym) ? none : unk).push(x.sym); return; }
    got.add(r.source + " " + r.fetched);
    const splits = typeof splitsOf === "function" ? splitsOf(x.sym) : [];
    div.symbols[x.sym].history.forEach(h => {   // 다가오는 것: 배당락 전이거나, 배당락은 지났고 지급일이 남은 것
      if (!h || !D.test(h.ex) || !(h.amount > 0) || splits.some(s => s && s.date > h.ex)) return;   // 배당락 뒤 분할이 있으면 지금 주식 수를 곱할 수 없다
      const pay = h.pay && D.test(h.pay) ? h.pay : null, ahead = h.ex > today;
      if (ahead || (pay && pay >= today)) soon.push({ sym: x.sym, ex: h.ex, pay, ps: h.amount, qty: x.qty, usd: h.amount * x.qty, ahead });
    });
    if (r.sum12 == null && !r.splitIn) { none.push(x.sym); return; }
    const first = firstOf(x.sym);
    if (r.splitIn || !first || first > r.yearAgo) { skip.push({ sym: x.sym, why: r.splitIn ? "1년 안에 주식 분할" : "일봉이 짧아 분할 확인 못 함" }); return; }
    r.year.forEach(h => { const m = h.ex.slice(0, 7); months[m] = (months[m] || 0) + h.amount * x.qty; });
    rows.push({ sym: x.sym, qty: x.qty, ps: r.sum12, n: r.n12, usd: r.sum12 * x.qty, onNow: r.sum12 * x.qty / x.value * 100, onCost: r.sum12 * x.qty / x.cost * 100 });
  });
  const usd = rows.reduce((s, x) => s + x.usd, 0), value = hold.reduce((s, x) => s + x.value, 0);
  soon.sort((a, b) => { const k = v => (v.ahead ? v.ex : v.pay); return k(a) < k(b) ? -1 : k(a) > k(b) ? 1 : 0; });
  const list = [], [y, m] = today.split("-").map(Number), ym = i => new Date(Date.UTC(y, m - 1 - i, 1)).toISOString().slice(0, 7), old = Object.keys(months).sort()[0] || "";
  for (let i = 23; i >= 0; i--) { const t = ym(i); if (i < 12 || (old && t >= old)) list.push({ m: t, usd: months[t] || 0 }); }   // 열두 달, 더 앞선 달의 배당이 셈에 들면 그 달부터
  return { today, rows, none, unk, skip, soon, months: list, usd, net: usd * (1 - HDVD_TAX), value, pct: value > 0 ? usd / value * 100 : null, src: [...got] };
}
if (typeof module !== "undefined") module.exports = { HDVD_TAX, hdvdDay, hdvdCalc };

if (typeof document !== "undefined" && typeof window !== "undefined") (function () {
  const form = document.getElementById("watchForm"); if (!form || typeof books === "undefined" || typeof window.hsmGet !== "function" || typeof calDivSummary !== "function") return;
  const KEY = "watch-div-open", B = "#hdvd"; let open = window.innerWidth >= 820, painted = "", state = "idle", div = null, fx = null;
  try { const v = localStorage.getItem(KEY); if (v != null) open = v === "1"; } catch (e) { /* 기억 못 해도 동작 */ }
  const st = document.createElement("style");
  st.textContent = B + "{background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:6px 14px 12px;display:flex;flex-direction:column;gap:8px}" + B + "[hidden]{display:none}"
    + B + " .hvh{display:flex;align-items:center;justify-content:space-between;gap:10px;min-height:40px;width:100%;padding:0;text-align:left;font-size:15px;font-weight:600}" + B + " .hvh i{flex:0 0 auto;font-style:normal;font-size:12px;font-weight:400;color:var(--soft);border:1px solid var(--line);border-radius:999px;padding:4px 11px}"
    + B + " .hvout{display:flex;flex-direction:column;gap:8px}" + B + " p{margin:0;font-size:13px;color:var(--soft);overflow-wrap:anywhere}" + B + " p b{font-weight:600;color:var(--ink)}" + B + " .hvw{color:var(--ma5)}" + B + " .hvf{font-size:11.5px;color:var(--muted)}" + B + " h3{margin:4px 0 0;font-size:13px;font-weight:600}"
    + B + " ul{list-style:none;margin:0;padding:0;border-top:1px solid var(--line)}" + B + " li{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:1px 12px;align-items:baseline;padding:8px 0;border-bottom:1px solid var(--line);font-size:13.5px}" + B + " li b{font-weight:600}" + B + " li small{font-size:11.5px;color:var(--muted);overflow-wrap:anywhere}" + B + " li .hvr{text-align:right}" + B + " li .hvl{grid-column:1/-1}"
    + B + " .hvm{display:flex;gap:4px;align-items:flex-end}" + B + " .hvm div{flex:1 1 0;min-width:0;display:flex;flex-direction:column;align-items:center;gap:3px;font-size:10.5px;color:var(--muted)}" + B + " .hvm i{display:block;width:100%;max-width:26px;border-radius:3px 3px 0 0;background:var(--ma20)}" + B + " .hvm i.z{background:var(--line)}";
  document.head.appendChild(st);
  const el = (to, tag, cls, text) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; to.appendChild(x); return x; };
  const usd = v => "$" + v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }), won = v => "약 " + Math.round(v).toLocaleString("en-US") + "원", pc = v => v.toFixed(2) + "%";
  const md = d => (+d.slice(5, 7)) + "/" + (+d.slice(8, 10)), sh = v => v.toLocaleString("en-US", { maximumFractionDigits: 4 }) + "주";
  const splitsOf = sym => { const t = typeof indexInfo !== "undefined" && indexInfo && Array.isArray(indexInfo.tickers) ? indexInfo.tickers.find(x => x && x.sym === sym) : null; return t && Array.isArray(t.splits) ? t.splits : []; };
  const firstOf = sym => { const b = books[sym]; return b && b.rows && b.rows.length ? b.rows[0].d : ""; };
  const box = document.createElement("section"); box.id = "hdvd"; box.setAttribute("aria-label", "내 보유로 받는 배당"); box.hidden = true; form.before(box);
  const head = el(box, "button", "hvh", "내 보유로 받는 배당"), arrow = el(head, "i"), out = el(box, "div", "hvout"); head.type = "button";
  async function load() {
    state = "loading";
    try { const r = await fetch("data/dividends.json", { cache: "no-store" }); if (!r.ok) throw new Error(String(r.status)); const j = await r.json(); if (!j || !j.symbols || typeof j.symbols !== "object") throw new Error("모양"); div = j; state = "ok"; } catch (e) { state = "failed"; }
    safe();
  }
  function paint() {
    const H = window.hsmGet(); if (!H || !H.rows.length) { box.hidden = true; painted = ""; return; }
    box.hidden = false; if (state === "idle") load();
    const key = JSON.stringify([open, state, fx, hdvdDay(Date.now()), H.miss, H.rows.map(x => [x.sym, x.qty, x.cost, Math.round(x.value * 100), firstOf(x.sym)])]); if (key === painted) return; painted = key;
    head.setAttribute("aria-expanded", String(open)); arrow.textContent = open ? "접기" : "펼치기"; out.textContent = "";
    if (state === "failed") { el(out, "p", "hvw", "배당 자료(data/dividends.json)를 읽지 못했습니다. 화면을 다시 열어 주세요."); return; }
    if (state !== "ok") { el(out, "p", "", "배당 자료를 불러오는 중…"); return; }
    const R = hdvdCalc(H.rows, div, splitsOf, firstOf, Date.now()), p = el(out, "p"), bold = (q, t) => el(q, "b", "num", t), say = (q, t) => q.appendChild(document.createTextNode(t));
    if (R.rows.length) { say(p, "최근 1년과 똑같이 나온다면 1년에 "); bold(p, usd(R.net)); say(p, (fx ? "(" + won(R.net * fx[1]) + ")" : "") + " — 미국 세금 15%를 뗀 뒤이며, 떼기 전 " + usd(R.usd) + "(보유 전체의 " + pc(R.pct) + ")입니다."); }
    else say(p, "보유 종목 중 최근 1년 배당을 셈할 수 있는 종목이 없습니다.");
    if (!open) return;
    if (R.soon.length) {
      el(out, "h3", "", "발표된 다가오는 배당 (세전)"); const u = el(out, "ul");
      R.soon.forEach(x => { const li = el(u, "li"); el(li, "b", "", x.sym); el(li, "span", "num hvr", usd(x.usd)); el(li, "small", "num", x.ahead ? md(x.ex) + " 배당락 · " + (x.pay ? md(x.pay) + " 지급" : "지급일 미확인") : md(x.pay) + " 지급 · 배당락 " + md(x.ex) + (x.ex === R.today ? "(미국 오늘)" : " 지남")); el(li, "small", "num hvr", sh(x.qty) + " × " + calDivUsd(x.ps)); });
      el(out, "p", "", "배당락일 전 거래일 장 마감까지 갖고 있던 주식만 받습니다. 산 날을 모르므로 지금 주식 수를 그때도 갖고 있다고 보고 셈했습니다.");
    }
    if (R.rows.length) {
      el(out, "h3", "", "종목별 최근 1년 (세전)"); const u = el(out, "ul");
      R.rows.forEach(x => { const li = el(u, "li"); el(li, "b", "", x.sym); el(li, "span", "num hvr", usd(x.usd)); el(li, "small", "num", sh(x.qty) + " × " + calDivUsd(x.ps) + " ·\u00a0" + x.n + "번"); el(li, "small", "num hvl", "지금 가격의 " + pc(x.onNow) + " · 내 단가의 " + pc(x.onCost)); });
      el(out, "h3", "", "배당락 달별 (세전)"); const top = Math.max(...R.months.map(x => x.usd)), g = el(out, "div", "hvm"); g.setAttribute("role", "img"); g.setAttribute("aria-label", R.months.filter(x => x.usd).map(x => x.m.replace("-", "년 ") + "월 " + usd(x.usd)).join(", "));
      R.months.forEach(x => { const c = el(g, "div"), i = el(c, "i", x.usd ? "" : "z"); i.style.height = (x.usd ? Math.max(4, Math.round(x.usd / top * 56)) : 2) + "px"; el(c, "span", "num", String(+x.m.slice(5))); });
      const T = R.months.filter(x => top - x.usd < 0.005); el(out, "p", "", "가장 많았던 달은 " + T.map(x => x.m.slice(2, 4) + "년 " + (+x.m.slice(5)) + "월").join("·") + (T.length > 1 ? " 각 " : " ") + usd(top) + ". 실제로 들어오는 날은 배당락보다 보통 며칠에서 몇 주 늦습니다.");
    }
    if (R.none.length) el(out, "p", "", "최근 1년 배당 기록이 없는 종목: " + R.none.join(", "));
    if (R.unk.length) el(out, "p", "hvw", "배당 자료를 아직 확인하지 못해 뺀 종목: " + R.unk.join(", "));
    if (R.skip.length) el(out, "p", "hvw", "1년 합에서 뺀 종목: " + R.skip.map(x => x.sym + "(" + x.why + ")").join(", "));
    if (H.miss.length) el(out, "p", "hvw", "가격을 몰라 뺀 종목: " + H.miss.join(", "));
    el(out, "p", "hvf", "지금 주식 수 × 최근 1년 주당 배당금이며, 실제로 받은 금액의 기록이 아닙니다. 회사가 배당을 늘리거나 줄이거나 멈출 수 있습니다. 세금은 미국에서 떼는 15%만 넣었고(한미 조세조약 기준), 이자·배당 등 금융소득이 연 2,000만 원을 넘으면 국내 세금이 더 있을 수 있습니다. "
      + (fx ? "원화는 " + fx[0] + " 환율 " + fx[1].toLocaleString("en-US") + "원 기준. " : "") + (R.src.length ? "배당 출처: " + R.src.join(" / ") + " 한국시간 받음(그 뒤 발표는 빠져 있음). " : "") + "예측이나 매수·매도 추천이 아닙니다.");
  }
  const safe = () => { try { paint(); } catch (e) { /* 이 카드가 실패해도 목록은 그대로 */ } };
  head.addEventListener("click", () => { open = !open; try { localStorage.setItem(KEY, open ? "1" : "0"); } catch (e) { /* 기억만 못 함 */ } safe(); });
  document.addEventListener("input", e => { if (e.target.dataset && e.target.dataset.hss) safe(); });
  if (typeof renderWatch === "function") { const w0 = renderWatch; renderWatch = function () { const v = w0.apply(this, arguments); safe(); return v; }; }
  const prev = onShow.watch; onShow.watch = function () { if (prev) prev(); safe(); };
  if (typeof window.krwFxFile === "function") window.krwFxFile().then(j => { const L = window.krwFxRows(j), x = L[L.length - 1]; if (x && x[1] > 0) { fx = x; safe(); } }).catch(() => {});
  setInterval(() => { if (!document.hidden && currentTab === "watch") safe(); }, 3000);
  document.addEventListener("books-ready", safe);
})();
