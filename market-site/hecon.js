// hecon.js — 관심종목 탭 "경제 발표 날, 내 보유" 카드 (2026-12-24 개발 작업).
// 물가(CPI · PCE) · 고용 · 연준(FOMC) 발표가 있던 날들에 지금 보유를 그대로 들고 있었다면 전체가 하루에 얼마나 움직였는지 달러 · 원화로 보여 주고, 다음 발표가 언제인지(한국시간) 알려 준다.
// 실적(hearn.js)과 달리 발표 날이 모든 종목에 같으므로 종목마다의 움직임을 날마다 더한다(서로 상쇄되는 몫까지 들어감). 셈은 차트 탭 "경제 발표 날 움직임"(ecomove.js 의 ecmStats · ecmVerdict · ecmNext)을 그대로 쓴다.
// 지난 크기를 금액으로 바꿔 적기만 한다 — 다음 발표의 방향 · 폭 예측, 점수, 매수 · 매도 추천을 만들지 않는다(고정 규칙 1-6).
// 보유 값은 holdsum.js 의 hsmGet 만 읽고 커넥터는 부르지 않는다. 글자는 textContent 로만. hearn.js 다음, holddiv.js 앞에 불러온다. hcnRows · hcnCalc · hcnLeft 는 node 로 테스트할 수 있다.
const HCN_SHOW = 6;   // 펼쳤을 때 보이는 지난 발표 수(표시용)
// 보유 전체를 한 종목처럼 본 일봉. 날마다의 등락 = 종목 등락을 지금 금액 비중으로 더한 것. 모든 종목이 가진 날만 쓴다
function hcnRows(L) {
  if (!L.length) return [];
  const M = L.map(x => new Map(x.R.map(r => [r.d, r.c]))), D = L[0].R.map(r => r.d).filter(d => M.every(m => m.has(d))), V = L.reduce((s, x) => s + x.value, 0); let c = 100;
  return D.map((d, i) => { if (i) c *= 1 + L.reduce((s, x, j) => s + x.value / V * (M[j].get(d) / M[j].get(D[i - 1]) - 1), 0); return { d, c }; });
}
// hold = hsmGet().rows. 기록이 짧아 발표가 min 번이 안 되는 종목은 빼고 셈한다(모두 짧으면 모두 넣고 "표본 부족"으로 둔다)
function hcnCalc(hold, kinds, rowsOf, H) {
  H = H || { ECM_KINDS, ecmMoves, ecmStats, min: ECM_NMIN };
  const all = hold.filter(x => x.value > 0).map(x => ({ sym: x.sym, value: x.value, R: (rowsOf(x.sym) || []).filter(r => r && !r.live && typeof r.d === "string" && r.c > 0) })), V = all.reduce((s, x) => s + x.value, 0);
  const some = all.filter(x => x.R.length > 1), long = some.filter(x => H.ECM_KINDS.every(([k]) => H.ecmMoves(kinds[k].items, x.R).length >= H.min)), L = long.length ? long : some, out = all.filter(x => !L.includes(x));
  if (!L.length) return { ok: false, out: out.map(x => x.sym) };
  const value = L.reduce((s, x) => s + x.value, 0), rows = hcnRows(L), S = H.ecmStats(kinds, rows), res = {};
  const at = L.map(x => new Map(x.R.map(r => [r.d, r.c]))), prev = new Map(rows.map((r, i) => [r.d, i ? rows[i - 1].d : ""]));
  const parts = day => L.map((x, j) => ({ sym: x.sym, usd: x.value * (at[j].get(day) / at[j].get(prev.get(day)) - 1) }));
  H.ECM_KINDS.forEach(([k]) => { const K = S.kinds[k], list = K.list.map(x => ({ d: x.d, ref: x.ref, day: x.day, r: x.r, usd: value * x.r / 100 })), low = list.reduce((a, x) => (!a || x.usd < a.usd ? x : a), null), high = list.reduce((a, x) => (!a || x.usd > a.usd ? x : a), null);
    res[k] = Object.assign({}, K, { list, usd: K.med == null ? null : value * K.med / 100, low: low && Object.assign({}, low, { most: parts(low.day).sort((a, b) => a.usd - b.usd)[0] }), high: high && Object.assign({}, high, { most: parts(high.day).sort((a, b) => b.usd - a.usd)[0] }) }); });
  return { ok: true, value, syms: L.map(x => x.sym), out: out.map(x => x.sym), outW: V ? (V - value) / V * 100 : 0, usual: S.usual, usualUsd: S.usual == null ? null : value * S.usual / 100, usualDays: S.usualDays, kinds: res, from: rows.length ? rows[0].d : "", to: rows.length ? rows[rows.length - 1].d : "" };
}
// 한국 날짜로 며칠 뒤인가
function hcnLeft(now, t) { const day = x => Math.floor((x + 9 * 3600000) / 86400000); return day(t) - day(now); }
if (typeof module !== "undefined") module.exports = { hcnRows, hcnCalc, hcnLeft };

if (typeof document !== "undefined" && typeof window !== "undefined") (function () {
  const form = document.getElementById("watchForm"); if (!form || typeof books === "undefined" || typeof window.hsmGet !== "function" || typeof ecmStats !== "function") return;
  const KEY = "watch-econ-open", B = "#hecn"; let open = window.innerWidth >= 820, painted = "", state = "idle", ed = null, fx = null, pick = "";
  try { const v = localStorage.getItem(KEY); if (v != null) open = v === "1"; } catch (e) { /* 기억 못 해도 동작 */ }
  const st = document.createElement("style");
  st.textContent = B + "{background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:6px 14px 12px;display:flex;flex-direction:column;gap:8px}" + B + "[hidden]{display:none}"
    + B + " .hch{display:flex;align-items:center;justify-content:space-between;gap:10px;min-height:40px;width:100%;padding:0;text-align:left;font-size:15px;font-weight:600}" + B + " .hch i{flex:0 0 auto;font-style:normal;font-size:12px;font-weight:400;color:var(--soft);border:1px solid var(--line);border-radius:999px;padding:4px 11px}"
    + B + " .hcout{display:flex;flex-direction:column;gap:8px}" + B + " p{margin:0;font-size:13px;color:var(--soft);overflow-wrap:anywhere}" + B + " p b{font-weight:600;color:var(--ink)}" + B + " p.hcw{color:var(--ma5)}" + B + " .hcf{font-size:11.5px;color:var(--muted)}" + B + " .up{color:var(--up)}" + B + " .down{color:var(--down)}"
    + B + " ul{list-style:none;margin:0;padding:0;border-top:1px solid var(--line)}" + B + " li{border-bottom:1px solid var(--line)}" + B + " li>button{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:2px 12px;align-items:baseline;width:100%;padding:9px 0;text-align:left;font-size:13.5px}"
    + B + " li b{font-weight:600}" + B + " small{font-size:12px;color:var(--soft);overflow-wrap:anywhere}" + B + " .hcr{text-align:right;font-weight:600}" + B + " small.hcr{font-weight:400}" + B + " small.hca{grid-column:1/-1;color:var(--muted)}"
    + B + " .hcd{display:grid;grid-template-columns:minmax(0,1fr) auto auto;gap:5px 12px;padding:2px 0 10px;font-size:13px}" + B + " .hcd span{text-align:right}" + B + " .hcd span:nth-child(3n+1){text-align:left;color:var(--soft)}" + B + " .hcd small{grid-column:1/-1}";
  document.head.appendChild(st);
  const el = (to, tag, cls, text) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; to.appendChild(x); return x; };
  const usd = v => "$" + Math.abs(v).toLocaleString("en-US", { maximumFractionDigits: Math.abs(v) < 100 ? 2 : 0 }), won = v => Math.round(Math.abs(v)).toLocaleString("en-US") + "원", sg = v => (v < 0 ? "\u2212" : "+"), ymd = d => d.slice(2).replace(/-/g, "/"), pct = v => sg(v) + Math.abs(v).toFixed(1) + "%";
  const left = n => (n === 0 ? "오늘" : n === 1 ? "내일" : n + "일 뒤"), rowsOf = s => (books[s] && books[s].rows) || [];
  const box = document.createElement("section"); box.id = "hecn"; box.setAttribute("aria-label", "경제 발표 날, 내 보유"); box.hidden = true; form.before(box);
  const head = el(box, "button", "hch", "경제 발표 날, 내 보유"), arrow = el(head, "i"), out = el(box, "div", "hcout"); head.type = "button";
  async function load() {
    state = "loading";
    try { const r = await fetch("data/econ_days.json"); if (!r.ok) throw new Error(String(r.status)); const j = ecmFill(await r.json()); if (!j || !j.kinds || !ECM_KINDS.every(([k]) => j.kinds[k] && Array.isArray(j.kinds[k].items))) throw new Error("모양"); ed = j; state = "ok"; }
    catch (e) { state = "failed"; }
    safe();
  }
  function paint() {
    const H = window.hsmGet(); if (!H || !H.rows.length) { box.hidden = true; painted = ""; return; }
    box.hidden = false; if (state === "idle") load();
    const now = Date.now(), N = state === "ok" ? ECM_KINDS.map(([k, t]) => ({ k, t, next: ecmNext(ed.kinds[k], now) })) : [];
    const key = JSON.stringify([open, state, fx, pick, hcnLeft(0, now), N.map(x => x.next && x.next.t), H.miss, H.rows.map(x => { const r = rowsOf(x.sym); return [x.sym, Math.round(x.value), r.length, r.length ? r[r.length - 1].d : ""]; })]); if (key === painted) return; painted = key;
    head.setAttribute("aria-expanded", String(open)); arrow.textContent = open ? "접기" : "펼치기";
    const had = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.hecn : ""; out.textContent = "";
    if (state === "failed") { el(out, "p", "hcw", "발표일 파일(data/econ_days.json)을 읽지 못했습니다. 화면을 다시 열어 주세요."); return; }
    if (state !== "ok") { el(out, "p", "", "발표 일정을 불러오는 중…"); return; }
    const R = hcnCalc(H.rows, ed.kinds, rowsOf); N.sort((a, b) => (a.next ? a.next.t : Infinity) - (b.next ? b.next.t : Infinity));
    const p = el(out, "p"), bold = t => el(p, "b", "num", t), say = t => p.appendChild(document.createTextNode(t)), F = N[0];
    if (F.next) { say("가장 가까운 발표는 "); bold(F.t + " " + ecmKst(F.next.t)); say(" 한국시간 · " + left(hcnLeft(now, F.next.t)) + "."); } else say("다음 발표 날짜가 아직 자료에 없습니다.");
    if (!R.ok) { el(out, "p", "hcw", "보유 종목의 저장된 일봉이 없어 지난 발표 날의 움직임을 셈하지 못했습니다."); return; }
    if (F.next && R.kinds[F.k].usd != null) { const K = R.kinds[F.k]; say(" 지난 " + F.t + " 날의 보통 크기(±" + K.med.toFixed(1) + "%)를 지금 보유에 대 보면 "); bold("±" + usd(K.usd)); say((fx ? "(약 " + won(K.usd * fx[1]) + ")" : "") + "입니다."); }
    if (!open) return;
    if (R.usualUsd != null) el(out, "p", "", "네 가지 발표가 없던 평소 하루는 보통 ±" + usd(R.usualUsd) + "(±" + R.usual.toFixed(1) + "%)였습니다.");
    const u = el(out, "ul"); u.setAttribute("aria-label", "발표가 가까운 순");
    N.forEach(x => {
      const K = R.kinds[x.k], on = pick === x.k, li = el(u, "li"), b = el(li, "button"); b.type = "button"; b.dataset.hecn = x.k; b.setAttribute("aria-expanded", String(on));
      el(b, "b", "", x.t); el(b, "span", "num hcr", K.usd == null ? "기록 없음" : "±" + usd(K.usd));
      el(b, "small", "num", x.next ? ecmKst(x.next.t) + " · " + left(hcnLeft(now, x.next.t)) : "다음 날짜 모름"); el(b, "small", "num hcr", K.usd != null && fx ? "약 " + won(K.usd * fx[1]) : "");
      if (!K.n) return;
      const V = ecmVerdict(K);
      el(b, "small", "num hca", "보통 ±" + K.med.toFixed(1) + "%" + (K.times == null ? "" : "(평소 하루의 " + K.times.toFixed(1) + "배)") + " · " + K.n + "번 중 오름 " + K.up + " 내림 " + K.down + (V === "few" ? " · 표본 부족" : V === "same" ? " · 평소보다 크다고 말하기 어려움" : V === "more" ? " · 이 기록에서는 평소보다 큰 날이 많음" : V === "less" ? " · 이 기록에서는 평소보다 작은 날이 많음" : "") + (on ? " · 닫기" : " · 눌러서 지난 기록"));
      if (!on) return;
      const g = el(li, "div", "hcd");
      K.list.slice(-HCN_SHOW).reverse().forEach(z => { const c = z.usd < 0 ? "down" : "up"; el(g, "span", "num", ymd(z.d)); el(g, "span", "num " + c, pct(z.r)); el(g, "span", "num " + c, sg(z.usd) + usd(z.usd)); });
      const edge = (t, z) => el(g, "small", "num", t + " " + ymd(z.d) + " " + sg(z.usd) + usd(z.usd) + "(" + pct(z.r) + ")" + (R.syms.length > 1 ? " · 몫이 가장 큰 종목 " + z.most.sym + " " + sg(z.most.usd) + usd(z.most.usd) : ""));
      if (K.low.usd < 0) edge("가장 크게 내린 날", K.low); if (K.high.usd > 0) edge("가장 크게 오른 날", K.high);
    });
    if (had) { const f = [...out.querySelectorAll("[data-hecn]")].find(z => z.dataset.hecn === had); if (f) f.focus({ preventScroll: true }); }
    if (R.out.length) el(out, "p", "hcw", "저장된 기록이 짧아 셈에서 뺀 종목: " + R.out.join(", ") + "(보유의 " + R.outW.toFixed(1) + "%). 실제로는 이 종목의 움직임이 더해집니다.");
    if (H.miss.length) el(out, "p", "hcw", "가격을 몰라 뺀 종목: " + H.miss.join(", "));
    el(out, "p", "hcf", "±금액 = 지금 보유 금액 " + usd(R.value) + " × 발표 날 하루 크기(오름 · 내림 구분 없음)의 가운데 값. 지금 들고 있는 금액 그대로 그날들을 지났다고 보고 종목마다의 움직임을 더했으며, 실제로 그때 번 돈이 아닙니다. 하루 = 전 거래일 종가에서 발표 날 종가까지이고(쉬는 날 발표면 다음 거래일), 그날의 다른 뉴스 영향도 섞여 있습니다. 다음 발표에는 더 크게 움직일 수도 있습니다. 발표일: 미국 노동통계국 · 연준("
      + (ed.collected_at_kst || "시각 미확인") + " 한국시간 확인, 2027년 연준 날짜는 잠정)과 경제분석국(" + (ed.kinds.pce.collected_at_kst || "시각 미확인") + " 확인) 공식 일정, 가격: 저장된 확정 일봉 " + ymd(R.from) + " ~ " + ymd(R.to) + "(분할 조정, 배당 미반영). " + (fx ? "원화는 " + fx[0] + " 환율 " + fx[1].toLocaleString("en-US") + "원 기준. " : "") + "예측이나 매수·매도 추천이 아닙니다.");
  }
  const safe = () => { try { paint(); } catch (e) { /* 이 카드가 실패해도 목록은 그대로 */ } };
  head.addEventListener("click", () => { open = !open; try { localStorage.setItem(KEY, open ? "1" : "0"); } catch (e) { /* 기억만 못 함 */ } safe(); });
  out.addEventListener("click", e => { const b = e.target.closest("[data-hecn]"); if (b) { pick = pick === b.dataset.hecn ? "" : b.dataset.hecn; safe(); } });
  document.addEventListener("input", e => { if (e.target.dataset && e.target.dataset.hss) safe(); });
  if (typeof renderWatch === "function") { const w0 = renderWatch; renderWatch = function () { const v = w0.apply(this, arguments); safe(); return v; }; }
  const prev = onShow.watch; onShow.watch = function () { if (prev) prev(); safe(); };
  if (typeof window.krwFxFile === "function") window.krwFxFile().then(j => { const L = window.krwFxRows(j), x = L[L.length - 1]; if (x && x[1] > 0) { fx = x; safe(); } }).catch(() => {});
  setInterval(() => { if (!document.hidden && currentTab === "watch") safe(); }, 3000);
  document.addEventListener("books-ready", safe);
})();
