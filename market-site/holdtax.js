// holdtax.js — 관심종목 탭 "내 보유를 지금 판다면 세금은" 카드 (2026-12-22 개발 작업).
// 적어 둔 보유(평균 단가·주식 수)를 지금 가격에 모두 팔았다고 놓고 한국의 해외주식 양도소득세를 어림한다: (올해 이미 확정한 손익 + 이번 차익 − 연 250만 원) × 22%.
// 차익은 원화로 셈한다(판 값 × 지금 환율 − 산 값 × 살 때 환율). 살 때 환율을 안 적으면 지금 환율로 대신하고 그렇게 적는다.
// 셈만 한다 — 팔라거나 공제를 채우라는 말, 절세 방법 추천은 만들지 않는다(고정 규칙 1-6). 세무 자문이 아니다. 커넥터는 부르지 않는다. 글자는 textContent 로만.
// 세율·공제는 data/tax_kr.json, 보유 값은 holdsum.js 의 hsmGet 만 쓴다. 적은 값은 이 기기(localStorage "hold-tax-v1")에만 남는다. holddiv.js 다음, status.js 앞에 불러온다. htxNum·htxCalc 는 node 로 테스트할 수 있다.
// 적은 글자 → 수, 비었으면 null, 못 읽거나 범위 밖이면 NaN. 손익 칸만 음수를 받는다
function htxNum(t, min, max) {
  const s = String(t == null ? "" : t).replace(/[,\s]/g, "").replace(/^[\u2212\u2013]/, "-"); if (!s) return null;
  return /^[+-]?(\d+\.?\d*|\.\d+)$/.test(s) && +s >= min && +s <= max ? +s : NaN;
}
// hold = hsmCalc 의 rows([{sym, value, cost}] 달러), done = 올해 이미 확정한 손익(원), fx = 지금 환율, buyFx = 살 때 환율(없으면 null), T = {rate, free}
// add = 팔아서 늘어나는 세금(손실이면 음수 — 이미 확정한 이익과 합쳐져 줄어든다)
function htxCalc(hold, done, fx, buyFx, T) {
  if (!hold.length || !(fx > 0) || !(T.rate > 0) || !(T.free >= 0)) return null;
  const tax = g => Math.max(0, g - T.free) * T.rate, base = tax(done), b = buyFx > 0 ? buyFx : fx;
  const one = (value, cost) => { const got = value * fx, gain = got - cost * b, all = tax(done + gain); return { got, gain, add: all - base, all, net: got - (all - base) }; };
  const sum = k => hold.reduce((s, x) => s + x[k], 0), R = one(sum("value"), sum("cost"));
  return Object.assign(R, { done, base, over: Math.max(0, done + R.gain - T.free), left: Math.min(T.free, Math.max(0, T.free - done)), rows: hold.map(x => Object.assign({ sym: x.sym }, one(x.value, x.cost))) });
}
if (typeof module !== "undefined") module.exports = { htxNum, htxCalc };

if (typeof document !== "undefined" && typeof window !== "undefined") (function () {
  const form = document.getElementById("watchForm"); if (!form || typeof books === "undefined" || typeof window.hsmGet !== "function") return;
  const KEY = "watch-tax-open", VAL = "hold-tax-v1", B = "#htx", year = () => new Date(Date.now() + 9 * 3600000).getUTCFullYear();   // 한국 날짜의 해
  let open = window.innerWidth >= 820, painted = "", state = "idle", cfg = null, fx = null, fxBad = false, saveOk = true, v = { done: "", fx: "" };
  try { const o = localStorage.getItem(KEY); if (o != null) open = o === "1"; } catch (e) { /* 기억 못 해도 동작 */ }
  // 확정한 손익은 해가 바뀌면 다시 0부터이므로 적은 해가 다르면 버린다
  try { const j = JSON.parse(localStorage.getItem(VAL)); if (j && typeof j === "object") { if (typeof j.fx === "string") v.fx = j.fx.slice(0, 12); if (typeof j.done === "string" && j.year === year()) v.done = j.done.slice(0, 14); } } catch (e) { /* 빈 칸으로 */ }
  const save = () => { try { localStorage.setItem(VAL, JSON.stringify({ year: year(), done: v.done, fx: v.fx })); saveOk = true; } catch (e) { saveOk = false; } };
  const st = document.createElement("style");
  st.textContent = B + "{background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:6px 14px 12px;display:flex;flex-direction:column;gap:8px}" + B + "[hidden]," + B + " [hidden]{display:none!important}"
    + B + " .hxh{display:flex;align-items:center;justify-content:space-between;gap:10px;min-height:40px;width:100%;padding:0;text-align:left;font-size:15px;font-weight:600}" + B + " .hxh i{flex:0 0 auto;font-style:normal;font-size:12px;font-weight:400;color:var(--soft);border:1px solid var(--line);border-radius:999px;padding:4px 11px}"
    + B + " .hxout{display:flex;flex-direction:column;gap:8px}" + B + " p{margin:0;font-size:13px;color:var(--soft);overflow-wrap:anywhere}" + B + " p b{font-weight:600;color:var(--ink)}" + B + " .hxw{color:var(--ma5)}" + B + " .hxf{font-size:11.5px;color:var(--muted)}" + B + " h3{margin:4px 0 0;font-size:13px;font-weight:600}"
    + B + " .hxin{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}" + B + " .hxin label{display:flex;flex-direction:column;justify-content:flex-end;gap:4px;font-size:12px;color:var(--soft);min-width:0}"
    + B + " input{font:inherit;font-size:16px;color:var(--ink);background:var(--bg);border:1px solid var(--line);border-radius:10px;padding:8px 10px;min-height:44px;width:100%;min-width:0}" + B + " input::placeholder{color:var(--muted)}" + B + " input:focus-visible{outline:2px solid var(--ma20);outline-offset:1px}" + B + " input[aria-invalid=true]{border-color:var(--ma5)}"
    + B + " dl," + B + " ul{list-style:none;margin:0;padding:0;border-top:1px solid var(--line)}" + B + " dl div," + B + " li{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:1px 12px;align-items:baseline;padding:8px 0;border-bottom:1px solid var(--line);font-size:13.5px}" + B + " dt{color:var(--soft)}" + B + " dd{margin:0;text-align:right}" + B + " .hxt dt," + B + " .hxt dd," + B + " li b{font-weight:600;color:var(--ink)}" + B + " li small{font-size:11.5px;color:var(--muted);overflow-wrap:anywhere}" + B + " li .hxr{text-align:right}";
  document.head.appendChild(st);
  const el = (to, tag, cls, text) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; to.appendChild(x); return x; };
  const won = n => (Math.round(n) < 0 ? "\u2212" : "") + Math.abs(Math.round(n)).toLocaleString("en-US") + "원", gain = n => (Math.round(n) > 0 ? "+" : "") + won(n), tone = n => (Math.round(n) > 0 ? "up" : Math.round(n) < 0 ? "down" : "");
  const box = document.createElement("section"); box.id = "htx"; box.setAttribute("aria-label", "내 보유를 지금 판다면 세금은"); box.hidden = true; form.before(box);
  const head = el(box, "button", "hxh", "지금 모두 판다면 세금은"), arrow = el(head, "i"), top = el(box, "div", "hxout"), inp = el(box, "div", "hxin"), out = el(box, "div", "hxout"); head.type = "button"; top.setAttribute("aria-live", "polite");
  const field = (k, label, ph) => { const l = el(inp, "label", "", label), i = el(l, "input"); i.type = "text"; i.inputMode = k === "fx" ? "decimal" : "text"; i.autocomplete = "off"; i.maxLength = k === "fx" ? 12 : 14; i.placeholder = ph; i.dataset.htx = k; i.value = v[k]; return i; };
  const iDone = field("done", "올해 이미 확정한 해외주식 손익 (만 원)", "없으면 비움, 손실은 -50"), iFx = field("fx", "살 때 평균 환율 (원, 모르면 비움)", "");
  async function load() {
    state = "loading";
    try { const r = await fetch("data/tax_kr.json", { cache: "no-store" }); if (!r.ok) throw new Error(String(r.status)); const j = await r.json(), rate = j && j.rates && j.rates.overseas_gain, free = j && j.thresholds && j.thresholds.overseas_gain_deduction; if (!(rate > 0 && rate < 1) || !(free >= 0)) throw new Error("모양"); cfg = { rate, free, src: j.overseas_gain_check || "" }; state = "ok"; } catch (e) { state = "failed"; }
    safe();
  }
  function paint() {
    const H = window.hsmGet(); if (!H || !H.rows.length) { box.hidden = true; painted = ""; return; }
    box.hidden = false; if (state === "idle") load();
    const key = JSON.stringify([open, state, fx, fxBad, v, saveOk, year(), H.miss, H.rows.map(x => [x.sym, x.qty, x.cost, Math.round(x.value * 100)])]); if (key === painted) return; painted = key;
    head.setAttribute("aria-expanded", String(open)); arrow.textContent = open ? "접기" : "펼치기"; top.textContent = ""; out.textContent = "";
    const d = htxNum(v.done, -1e7, 1e7), b = htxNum(v.fx, 500, 5000); iDone.setAttribute("aria-invalid", String(Number.isNaN(d))); iFx.setAttribute("aria-invalid", String(Number.isNaN(b)));
    inp.hidden = !open || state !== "ok" || !fx;
    if (state === "failed") { el(top, "p", "hxw", "세율 자료(data/tax_kr.json)를 읽지 못했습니다. 화면을 다시 열어 주세요."); return; }
    if (fxBad) { el(top, "p", "hxw", "환율 자료(data/usdkrw.json)를 읽지 못해 원화로 셈할 수 없습니다. 화면을 다시 열어 주세요."); return; }
    if (state !== "ok" || !fx) { el(top, "p", "", "세율과 환율을 불러오는 중…"); return; }
    if (Number.isNaN(d) || Number.isNaN(b)) { el(top, "p", "hxw", "숫자를 다시 확인해 주세요. " + (Number.isNaN(d) ? "확정한 손익은 만 원 단위 숫자(손실은 앞에 -). " : "") + (Number.isNaN(b) ? "환율은 500~5,000 사이 숫자." : "")); return; }
    const R = htxCalc(H.rows, (d || 0) * 10000, fx[1], b, cfg), p = el(top, "p"), bold = (q, t, c) => el(q, "b", "num " + (c || ""), t), say = (q, t) => q.appendChild(document.createTextNode(t));
    if (!R) { el(top, "p", "hxw", "셈할 수 없습니다."); return; }
    const free = (cfg.free / 10000).toLocaleString("en-US") + "만 원", rate = Math.round(cfg.rate * 1000) / 10 + "%";
    say(p, "원화 차익 "); bold(p, gain(R.gain), tone(R.gain));
    if (Math.round(R.add) > 0) { say(p, " → 세금 약 "); bold(p, won(R.add)); say(p, R.base ? "이 늘어납니다." : "."); }
    else if (Math.round(R.add) < 0) { say(p, " → 이미 확정한 이익과 합쳐져 세금이 약 "); bold(p, won(-R.add)); say(p, " 줄어듭니다."); }
    else say(p, Math.round(R.gain) <= 0 ? " → 차익이 없어 늘어나는 세금이 없습니다." : " → 연 " + free + " 공제 안이라 늘어나는 세금이 없습니다.");
    if (!open) return;
    const L = el(out, "dl"), row = (k, t, c, cl) => { const x = el(L, "div", cl || ""); el(x, "dt", "", k); el(x, "dd", "num " + (c || ""), t); };
    if (R.done) row(year() + "년에 이미 확정한 손익", gain(R.done), tone(R.done));
    row("이번에 모두 팔면 생기는 차익", gain(R.gain), tone(R.gain)); row("1년 기본공제", won(-cfg.free)); row("세금을 매기는 금액", won(R.over));
    row("올해 세금 합 (" + rate + ")", won(R.all)); if (R.base) row("그중 이미 확정한 손익 몫", won(R.base));
    row("판 돈에서 늘어난 세금을 뺀 금액", "약 " + won(R.net), "", "hxt");
    el(out, "p", "", "판 돈은 약 " + won(R.got) + "입니다. " + (R.done >= cfg.free ? "올해 공제 " + free + "은 이미 확정한 이익으로 다 썼습니다." : "이미 확정한 손익만 놓고 보면 올해 공제는 " + won(R.left) + " 남아 있습니다."));
    if (R.rows.length > 1) {
      el(out, "h3", "", "그 종목 하나만 판다면"); const u = el(out, "ul");
      R.rows.forEach(x => { const li = el(u, "li"), a = Math.round(x.add); el(li, "b", "", x.sym); el(li, "span", "num hxr " + tone(x.gain), gain(x.gain)); el(li, "small", "", "판 돈 약 " + won(x.got)); el(li, "small", "num hxr", a > 0 ? "세금 " + won(a) : a < 0 ? "세금 " + won(-a) + " 줄어듦" : "늘어나는 세금 없음"); });
      el(out, "p", "", "공제는 1년에 한 번, 모든 종목을 합쳐서 빼므로 종목별 세금을 더해도 위 합계와 다릅니다.");
    }
    if (b == null) el(out, "p", "hxw", "살 때 환율을 적지 않아 지금 환율(" + fx[1].toLocaleString("en-US") + "원)로 셈했습니다. 실제 세금은 살 때와 팔 때 환율을 따로 쓰므로 달라집니다.");
    if (H.miss.length) el(out, "p", "hxw", "가격을 몰라 뺀 종목: " + H.miss.join(", "));
    el(out, "p", "", "어느 해 세금인지는 주문한 날이 아니라 결제되는 날로 정해져, 12월 말에 팔면 다음 해로 넘어갈 수 있습니다(마지막 날은 증권사에 확인).");
    el(out, "p", "hxf", "어림값이며 세무 자문이 아닙니다. 신고는 다음 해 5월에 합니다. 수수료, 국내주식 손익과의 합산, 종목마다 다른 환율은 넣지 않았고, 실제 산 값은 증권사 계산 방식에 따라 다를 수 있습니다. "
      + "환율: " + fx[0] + " " + fx[1].toLocaleString("en-US") + "원. " + (cfg.src ? "세율·공제: " + cfg.src + ". " : "") + "가격은 위 \"내 보유 한눈에\"와 같습니다. 적은 값은 " + (saveOk ? "이 기기에만 저장됩니다. " : "저장하지 못했습니다(화면을 닫으면 사라짐). ") + "매수·매도 추천이 아닙니다.");
  }
  const safe = () => { try { paint(); } catch (e) { /* 이 카드가 실패해도 목록은 그대로 */ } };
  head.addEventListener("click", () => { open = !open; try { localStorage.setItem(KEY, open ? "1" : "0"); } catch (e) { /* 기억만 못 함 */ } safe(); });
  inp.addEventListener("input", e => { const k = e.target.dataset.htx; if (k !== "done" && k !== "fx") return; v[k] = e.target.value; save(); safe(); });
  document.addEventListener("input", e => { if (e.target.dataset && e.target.dataset.hss) safe(); });
  if (typeof renderWatch === "function") { const w0 = renderWatch; renderWatch = function () { const r = w0.apply(this, arguments); safe(); return r; }; }
  const prev = onShow.watch; onShow.watch = function () { if (prev) prev(); safe(); };
  const noFx = () => { fxBad = true; safe(); };
  if (typeof window.krwFxFile === "function") window.krwFxFile().then(j => { const L = window.krwFxRows(j), x = L[L.length - 1]; if (x && x[1] > 0) { fx = x; iFx.placeholder = "예: " + Math.round(x[1]); safe(); } else noFx(); }).catch(noFx); else noFx();
  setInterval(() => { if (!document.hidden && currentTab === "watch") safe(); }, 3000);
  document.addEventListener("books-ready", safe);
})();
