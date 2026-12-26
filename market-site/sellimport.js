// sellimport.js — 관심종목 탭 "판 기록 · 확정 손익" 카드 안 "여러 건 붙여 넣기" (2026-12-24 개발 작업). buyimport.js(산 기록 붙여 넣기)의 짝.
// 한 줄에 한 건씩 적은 글, 표에서 복사한 줄(탭 · 쉼표), "판 기록 내보내기"의 표(CSV)를 읽는다. 줄마다 읽은 결과를 먼저 보이고, 사람이 단추를 눌러야 들어가며 한 번 되돌릴 수 있다.
// 수의 순서는 주 수 → 판 가격 → 산 단가 → 살 때 환율 → 판 날 환율. "매수단가" · "살때" · "판날" 같은 이름이나 "주" · "$" · "원"이 붙으면 그 뜻으로 읽는다. 뜻이 둘 이상인 줄은 짐작하지 않고 빼며 까닭을 적는다.
// 산 단가를 비우면 "산 기록"(buylog.js bylAt, 고른 셈법)에서 그날 팔기 직전 값을 채우고 그렇게 적는다. 거기서도 모르면 넣지 않는다 — 지금 보유 칸의 평균 단가로 대신하지 않는다(예전에 판 것의 산 단가가 아닐 수 있다).
// 이미 있는 기록(티커 · 날 · 주 수 · 판 가격이 같음. 날은 판 날이나 결제일 가운데 하나만 같아도 됨)은 있는 개수만큼 뺀다.
// 12월 ~ 1월 초에 판 것은 사람이 고를 때만 한국 결제일로 바꾼다(window.stlDay, settleday.js). 바꾼 기록은 selllog.js 와 같이 d = 결제일, t = 판 날.
// 기록은 slgClean 을 거쳐 localStorage "sell-log-v1"(SLG_KEY)에 넣고 storage 이벤트로 알린다. 커넥터 · db · 외부로 보내지 않는다. 글자는 textContent 로만.
// buyimport.js(bimSplit · bimCells · bimNum · bimDay · bimOdd) · selllog.js 다음에 불러온다. smpParse · smpPick · smpRows · smpFill 은 node 로 테스트할 수 있다.
const SMP_WHY = {
  date: "판 날(연 · 월 · 일)을 찾지 못했습니다", dates: "날짜가 둘 이상입니다. 판 날만 남겨 주세요", future: "아직 오지 않은 날짜입니다", buy: "산 것으로 보입니다. 위 \"산 기록\"의 \"여러 건 붙여 넣기\"에 넣어 주세요",
  s: "판 가격(달러)을 찾지 못했습니다", zero: "주 수나 가격이 0입니다", arrow: "화살표가 있는 글은 앞뒤가 산 값인지 판 값인지 알 수 없습니다. \"판 기록 내보내기\"는 표(CSV)로 복사해 넣어 주세요",
  one: "산 단가인지 환율인지 알 수 없습니다. 환율이면 \"살때 1400\"이나 \"판날 1400\"처럼 적어 주세요", fx1: "환율이 살 때 것인지 판 날 것인지 알 수 없습니다. \"살때 1400\"이나 \"판날 1400\"처럼 적어 주세요",
  cost: "산 단가가 없고 \"산 기록\"에서도 알 수 없습니다. 판 가격 다음에 산 단가를 적어 주세요"
};
const SMP_LABEL = { "수량": "q", "주수": "q", "매도수량": "q", "체결수량": "q", "가격": "s", "체결가": "s", "체결단가": "s", "매도가": "s", "매도가격": "s", "매도단가": "s", "판가격": "s", "판단가": "s", "매수가": "b", "매수가격": "b", "매수단가": "b", "매입가": "b", "매입단가": "b", "산가격": "b", "산단가": "b", "산평균단가": "b", "평균단가": "b", "평단": "b", "평단가": "b",
  "살때": "bf", "살때환율": "bf", "매수환율": "bf", "판날": "sf", "판날환율": "sf", "팔때": "sf", "팔때환율": "sf", "매도환율": "sf", "환율": "f", "qty": "q", "price": "s", "fx": "f" };
const SMP_SKIP = new Set(["매도", "판", "팖", "팔았음", "판것", "체결", "티커", "종목", "SELL", "SOLD", "AT", "@", "·", "-", "–", "/", "|", "*"]);
// 값이 갖춰졌는지 본다. V = {q, s, b, bf, sf}(없으면 null). b 가 없어도 받고 뒤에서 산 기록으로 채운다
function smpMake(sym, d, V, max, t) {
  const no = why => ({ ok: false, why }); if (d > max) return no("future"); if (V.q == null) return no("q"); if (V.s == null) return no("s");
  if (![V.q, V.s].concat(V.b == null ? [] : V.b).every(v => v >= 1e-9 && v <= 1e9)) return no("zero"); if (["bf", "sf"].some(k => V[k] != null && !(V[k] >= 500 && V[k] <= 5000))) return no("fx");
  const o = { ok: true, sym, d, q: V.q, s: V.s }; ["b", "bf", "sf"].forEach(k => { if (V[k] != null) o[k] = V[k]; }); if (t) o.t = t; return o;
}
// 자유롭게 적은 한 줄
function smpLine(raw, max) {
  const no = (why, at) => Object.assign({ ok: false, why }, at ? { at } : {});
  if (/→|->|=>/.test(raw)) return no("arrow");
  const s = raw.replace(/(살|팔)\s+때/g, "$1때").replace(/(판|산)\s+(날|가격|단가|것)/g, "$1$2").replace(/(산)?\s*평균\s+단가/g, " $1평균단가").replace(/(살때|팔때|판날|매수|매도)\s+환율/g, "$1환율").replace(/(매수|매도|매입|체결)\s+(단가|가격|수량)/g, "$1$2");
  if (/매수(?!가|단가|환율)|샀|산날|산것|(^|[^A-Za-z])(buy|bought)(?![A-Za-z])/i.test(s)) return no("buy");
  const P = bimSplit(s); if (P.why) return no(P.why, P.at);
  const V = { q: null, s: null, b: null, bf: null, sf: null }, free = [], usd = [], fx = [], syms = []; let want = "";
  for (const t of P.T) {
    if (t === "\u0001") { want = ""; continue; } const c = t.replace(/^@(?=.)/, ""), lab = SMP_LABEL[c.toLowerCase()]; if (lab) { want = lab; continue; }
    const m = /^([$₩]?)([\d.,]*\d[\d.,]*)(주|원|달러|usd|krw)?$/i.exec(c);
    if (m) {
      const v = bimNum(m[2]), u = (m[3] || "").toLowerCase(); if (v == null) return no("num", t);
      const kind = u === "주" ? "q" : m[1] === "$" || u === "달러" || u === "usd" ? "$" : m[1] === "₩" || u === "원" || u === "krw" ? "f" : "", w = want; want = "";
      // 이름과 단위가 서로 어긋나면(예: "매도가 1400원") 읽지 않는다
      if (w && kind && !(kind === "q" ? w === "q" : kind === "$" ? w === "s" || w === "b" : w === "f" || w === "bf" || w === "sf")) return no("num", t);
      const k = w && w !== "f" ? w : kind || w; if (k === "$") usd.push(v); else if (k === "f") fx.push(v); else if (!k) free.push(v); else if (V[k] != null) return no("twice", t); else V[k] = v; continue;
    }
    if (SMP_SKIP.has(c.toUpperCase())) continue;
    if (/^[A-Za-z][A-Za-z0-9.\-]{0,9}$/.test(c)) { if (!["USD", "KRW"].includes(c.toUpperCase())) syms.push(c.toUpperCase()); continue; }
    return /\d/.test(c) && !/[가-힣A-Za-z]/.test(c) ? no("num", t) : no("word", t);
  }
  const fill = (L, K) => L.every(v => { const k = K.find(x => V[x] == null); if (k) V[k] = v; return !!k; }), typed = V.b != null || usd.length > 1;
  if (!fill(usd, ["s", "b"])) return no("many"); if (fx.length === 1 && V.bf == null && V.sf == null) return no("fx1"); if (!fill(fx, ["bf", "sf"])) return no("many");
  const n = free.length; if (!fill(free, ["q", "s", "b", "bf", "sf"])) return no("many");
  // 단위 없이 맨 끝에 온 산 단가가 환율로도 보이면(500~5,000 이고 판 가격의 3배 넘음) 짐작하지 않는다
  if (n && !typed && V.b != null && V.bf == null && V.b >= 500 && V.b <= 5000 && V.b > V.s * 3) return no("one");
  const S = [...new Set(syms)]; if (!S.length) return no("sym"); if (S.length > 1) return no("syms", S.slice(0, 3).join(" · "));
  return smpMake(S[0], P.d, V, max);
}
// 붙여 넣은 글 → {items: [{n 줄 번호, raw, ok, sym, d, q, s, b?, bf?, sf?, t? | why, at?}], big}. max = 이 날까지의 기록만 받는다(결제일일 수 있어 오늘보다 며칠 뒤까지)
function smpParse(text, max) {
  const T = String(text || ""); if (T.length > BIM_LEN) return { items: [], big: true };
  const items = []; let H = null, sep = ",", buy = false;
  T.replace(/^\ufeff/, "").replace(/\u00a0/g, " ").split(/\r\n|\r|\n/).forEach((raw, i) => {
    if (!raw.trim()) return; const put = o => { items.push(Object.assign({ n: i + 1, raw: raw.trim().slice(0, 80) }, o)); }, low = raw.toLowerCase();
    if (/(^|[,\t"])ticker(["\t,]|$)/.test(low)) {   // 이 화면에서 내보낸 표의 첫 줄
      sep = raw.includes("\t") ? "\t" : ","; const h = bimCells(low.trim(), sep); H = null; buy = false;
      if (["date", "ticker", "qty", "buy_price_usd", "sell_price_usd"].every(k => h.includes(k))) { H = h; return; } if (h.includes("price_usd") || h.includes("qty_left")) { buy = true; return; }
    }
    if (buy) return put({ ok: false, why: "buy" }); if (!H) return put(smpLine(raw, max));
    const c = bimCells(raw.replace(/^ +| +$/g, ""), sep), g = k => { const j = H.indexOf(k); return j < 0 ? "" : (c[j] || "").trim(); }, day = k => { const m = /^(20\d{2})[-./](\d{1,2})[-./](\d{1,2})\.?$/.exec(g(k)); return m ? bimDay(+m[1], +m[2], +m[3]) || 0 : null; };
    const d = day("date"), t = day("trade_date_us"), sym = g("ticker").toUpperCase(); if (d === 0 || t === 0) return put({ ok: false, why: "badday" }); if (!d) return put({ ok: false, why: "date" }); if (!/^[A-Z][A-Z0-9.\-]{0,9}$/.test(sym)) return put({ ok: false, why: "sym" });
    // 저장된 종가나 판 날 환율로 대신한 환율은 적은 값이 아니므로 비워 둔다
    const V = {}, bad = [["q", "qty"], ["s", "sell_price_usd"], ["b", "buy_price_usd"], ["bf", "buy_fx", "적어 넣음"], ["sf", "sell_fx", "직접 적음"]].find(([k, name, only]) => { const x = g(name); V[k] = x && (!only || H.indexOf(name + "_basis") < 0 || g(name + "_basis") === only) ? bimNum(x) : undefined; return V[k] === null; });
    if (bad) return put({ ok: false, why: "num", at: g(bad[1]) }); put(smpMake(sym, d, V, max, t && t < d ? t : ""));
  });
  return { items, big: false };
}
// 이미 있는 기록과 겹치는 것(있는 개수만큼)에 dup, 글 안에서 되풀이된 것에 again → 새로 넣을 것. 날이 똑같은 것부터 짝을 짓는다
function smpPick(items, rows) {
  const L = items.filter(x => x.ok), used = new Set(), seen = new Set(), days = x => (x.t ? [x.d, x.t] : [x.d]);
  L.forEach(x => { x.dup = false; x.again = false; });
  [(x, r) => x.d === r.d && (x.t || "") === (r.t || ""), (x, r) => (!x.t || !r.t) && days(x).some(d => days(r).includes(d))].forEach(same => L.forEach(x => { if (x.dup) return; const r = rows.find(y => !used.has(y.id) && y.sym === x.sym && y.q === x.q && y.s === x.s && same(x, y)); if (r) { used.add(r.id); x.dup = true; } }));
  return L.filter(x => { if (x.dup) return false; const k = [x.sym, x.t || x.d, x.q, x.s].join("|"); x.again = seen.has(k); seen.add(k); return true; });
}
// 새로 넣을 것 → 기록 모양(b 는 비어 있을 수 있음). 같은 날 판 것의 앞뒤가 남도록 id 를 준다(최근 것이 위인 글이면 아래부터). conv(판 날) → 결제일 또는 "" (바꾸지 않음)
function smpRows(list, now, conv) {
  const down = list.length > 1 && (list[0].t || list[0].d) > (list[list.length - 1].t || list[list.length - 1].d), z = now.toString(36);
  return list.map((x, i) => { const o = { id: z + "z" + (down ? list.length - 1 - i : i).toString(36).padStart(3, "0"), sym: x.sym, d: x.d, q: x.q, s: x.s }, to = x.t ? "" : conv(x.d); ["b", "bf", "sf", "t"].forEach(k => { if (x[k] != null) o[k] = x[k]; }); if (to && to > x.d) { o.t = x.d; o.d = to; } return o; });
}
// 산 단가가 빈 것을 산 기록 값으로 채운 사본. at(기록) → bylAt 결과 또는 null. from = 채웠음, over = 산 기록에 남은 것보다 많이 팖(채우지 않음)
// 살 때 환율은 산 단가까지 함께 채울 때만, 적은 것이 없으면 넣는다
function smpFill(R, at) {
  return R.map(x => {
    const r = at(x), o = Object.assign({}, x), good = !!r && !r.over && r.qty > 0 && x.q <= r.qty + 1e-6, b = good && r.avg > 0 ? +r.avg.toFixed(4) : 0, f = r && r.fx ? +r.fx.toFixed(2) : 0;
    if (r && !good) o.over = true; if (x.b == null && b > 0) { o.b = b; o.from = true; if (o.bf == null && f >= 500 && f <= 5000) o.bf = f; } return o;
  });
}
if (typeof module !== "undefined") module.exports = { SMP_WHY, smpLine, smpParse, smpPick, smpRows, smpFill };

if (typeof document !== "undefined" && typeof window !== "undefined") (() => {
  const host = document.querySelector("#hslog .sgin"), form = host && host.querySelector("form"); if (!form || typeof SLG_KEY !== "string" || typeof bimSplit !== "function" || typeof bylAt !== "function" || typeof dspFx !== "function") return;
  const el = (to, tag, cls, text) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; if (tag === "button") x.type = "button"; if (to) to.appendChild(x); return x; };
  const B = "#smpBox", css = el(document.head, "style"); css.textContent = B + ">.wbtn{align-self:flex-start}" + B + " .wxpanel{background:var(--bg)}" + B + " textarea{overflow-wrap:anywhere;white-space:pre-wrap;font-size:16px;text-transform:none}" + B + " .smpa{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px}" + B + " li b{overflow-wrap:anywhere}" + B + " li small.sgw{color:var(--ma5)}" + B + " .smpx{font-family:var(--num);color:var(--ink)}";
  const SHUT = "여러 건 붙여 넣기 ▾", box = el(null, "section", "wxbox"), top = el(box, "button", "wbtn", SHUT), panel = el(box, "div", "wxpanel"); box.id = "smpBox"; top.id = "smpBtn"; panel.id = "smpPanel"; panel.hidden = true;
  box.setAttribute("aria-label", "판 기록 여러 건 붙여 넣기"); top.setAttribute("aria-expanded", "false"); top.setAttribute("aria-controls", "smpPanel");
  el(panel, "p", "", "한 줄에 한 건씩, 티커 · 판 날 · 주 수 · 판 가격(달러) · 산 단가(달러) · 살 때 환율 · 판 날 환율 순서로 적거나 붙여 넣으세요. 산 단가부터는 비워도 되고, 비운 산 단가는 \"산 기록\"에서 채웁니다. 아래 \"판 기록 내보내기\"의 표(CSV)도 읽습니다.");
  const ta = el(panel, "textarea"); ta.id = "smpText"; ta.rows = 5; ta.spellcheck = false; ta.setAttribute("autocapitalize", "off"); ta.setAttribute("aria-label", "붙여 넣을 판 기록"); ta.placeholder = "MU 2026-07-10 12 150 110 1400\nNVDA 2026/8/3 3주 $180";
  const sum = el(panel, "p"), setL = el(panel, "label", "sgfee"), setI = el(setL, "input"), setT = el(setL, "span"), out = el(panel, "ul"), acts = el(panel, "div", "smpa"), go = el(acts, "button", "wbtn on"), more = el(acts, "button", "wbtn"), undo = el(acts, "button", "wbtn"), say = el(panel, "p");
  setI.type = "checkbox"; setI.id = "smpSet"; setL.hidden = true; go.id = "smpGo"; undo.id = "smpUndo"; more.id = "smpMore"; sum.id = "smpSum"; say.setAttribute("role", "status"); sum.setAttribute("aria-live", "polite"); out.setAttribute("aria-label", "읽은 결과");
  el(panel, "p", "sgf", "판 날은 미국 날짜입니다. 한국 시간으로 자정을 넘겨 판 것은 증권사 앱에 하루 뒤로 적혀 있을 수 있습니다. 넣기 전에 아래로 읽은 값이 맞는지 봐 주세요. 산 단가와 환율은 증권사마다 셈이 다를 수 있으니 세금에 쓸 값은 증권사에 확인해 주세요. 붙여 넣은 글은 이 기기 밖으로 보내지 않습니다.");
  form.nextElementSibling ? form.nextElementSibling.after(box) : host.appendChild(box);
  let all = false, last = null, ready = [], over = false, fx = null;
  const kst = () => new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10), maxDay = () => { const m = typeof window.stlMax === "function" ? window.stlMax() : null, k = kst(); return m && m > k ? m : k; };
  const get = (k, f) => { try { return f(JSON.parse(localStorage.getItem(k))); } catch (e) { return []; } }, load = () => get(SLG_KEY, slgClean);
  const sh = v => v.toLocaleString("en-US", { maximumFractionDigits: 6 }) + "주", usd = v => "$" + v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 4 }), won = v => v.toLocaleString("en-US", { maximumFractionDigits: 2 }) + "원", gain = v => (Math.abs(v) < 0.005 ? "$0" : (v < 0 ? "\u2212" : "+") + "$" + Math.abs(v).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
  const bars = s => { const b = typeof books !== "undefined" ? books[s] : null; return b && b.rows ? b.rows.filter(r => r && !r.live && r.c > 0) : []; };
  const splits = s => { const m = typeof indexInfo !== "undefined" && indexInfo && indexInfo.tickers ? indexInfo.tickers.find(t => t.sym === s) : null; return m && m.splits; };
  const settle = d => { if (d > kst() || typeof window.stlDay !== "function") return null; const s = window.stlDay(d); return s && s.kr ? s : null; };
  const store = rows => { try { localStorage.setItem(SLG_KEY, JSON.stringify(rows)); } catch (e) { return false; } dispatchEvent(new StorageEvent("storage", { key: SLG_KEY })); return true; };
  const tell = (t, good) => { say.textContent = t; say.className = good ? "sgok" : "sgw"; };
  function paint() {
    const { items, big } = smpParse(ta.value, maxDay()), rows = load(), pick = smpPick(items, rows), BL = get(BYL_KEY, bylClean), late = pick.filter(x => !x.t && settle(x.d)); out.textContent = "";
    setL.hidden = !late.length; setT.textContent = late.length + "건은 12월 ~ 1월 초에 판 것입니다. 적은 날이 판 날이면 눌러서 한국 결제일로 바꿔 넣기(이미 결제일이면 그대로)";
    const R = smpRows(pick, Date.now(), d => { const s = setI.checked && !setL.hidden ? settle(d) : null; return s ? s.kr : ""; }), sells = rows.concat(R);
    const F = smpFill(R, x => (BL.length ? bylAt(BL, sells, splits, d => dspFx(fx, d), x.sym, x.t || x.d, x.id, bylHow(), x.q) : null)); F.forEach((x, i) => { x.src = pick[i]; x.odd = bimOdd({ d: x.t || x.d, p: x.s }, bars(x.sym), bylSplit(splits(x.sym), x.t || x.d)); });
    const bad = items.filter(x => !x.ok), dup = items.filter(x => x.dup), none = F.filter(x => x.b == null), room = SLG_MAX - rows.length; ready = F.filter(x => x.b != null); over = ready.length > room;
    const odd = ready.filter(x => x.odd || x.over || x.src.again), good = ready.filter(x => !odd.includes(x)), show = all ? good : good.slice(0, BIM_SHOW);
    sum.className = big || over ? "sgw" : ""; sum.hidden = !big && !items.length;
    sum.textContent = big ? "글이 너무 깁니다. 나눠서 붙여 넣어 주세요." : "새로 넣을 것 " + ready.length + "건" + (dup.length ? " · 이미 있어 뺀 것 " + dup.length + "건" : "") + (none.length ? " · 산 단가를 몰라 뺀 것 " + none.length + "건" : "") + (bad.length ? " · 읽지 못한 줄 " + bad.length + "개" : "") + (over ? ". 기록은 " + SLG_MAX + "건까지라 " + Math.max(0, room) + "건만 더 넣을 수 있습니다. 줄을 줄여 주세요." : "");
    const miss = (x, why) => { const li = el(out, "li"); el(li, "small", "sgr smpx", x.n + "번째 줄: " + x.raw); el(li, "small", "sgr sgw", why); };
    bad.slice(0, BIM_BADS).forEach(x => miss(x, (SMP_WHY[x.why] || BIM_WHY[x.why]) + (x.at ? " (" + x.at + ")" : "") + "."));
    if (bad.length > BIM_BADS) el(el(out, "li"), "small", "sgr sgw", "읽지 못한 줄이 " + (bad.length - BIM_BADS) + "개 더 있습니다.");
    none.slice(0, BIM_BADS).forEach(x => miss(x.src, (x.over ? "\"산 기록\"에 이만큼 남아 있지 않아 산 단가를 채우지 못했습니다. 빠진 산 기록을 적거나 판 가격 다음에 산 단가를 적어 주세요" : SMP_WHY.cost) + "."));
    if (none.length > BIM_BADS) el(el(out, "li"), "small", "sgr sgw", "산 단가를 모르는 줄이 " + (none.length - BIM_BADS) + "개 더 있습니다.");
    const line = x => {
      const li = el(out, "li"), g = x.q * (x.s - x.b); el(li, "b", "", x.sym + " " + sh(x.q)); el(li, "span", "num sgv", gain(g)); el(li, "small", "num", x.d + (x.t ? " 결제" : "")); el(li, "small", "num sgv", "산 " + usd(x.b) + " · 판 " + usd(x.s));
      if (x.t) el(li, "small", "sgr", "미국 " + x.t + "에 팜"); el(li, "small", "sgr", (x.from ? (x.bf != null && x.src.bf == null ? "산 단가와 살 때 환율은" : "산 단가는") + " 산 기록에서 채움 · " : "") + "환율: 살 때 " + (x.bf != null ? won(x.bf) : "비움") + " · 판 날 " + (x.sf != null ? won(x.sf) : "비움")); return li;
    };
    odd.forEach(x => {
      const li = line(x); if (x.odd) el(li, "small", "sgr sgw", x.odd === "shut" ? "저장된 일봉에 없는 날입니다. 미국 장이 쉰 날이거나 한국 날짜 · 결제일일 수 있습니다." : "그날 거래된 가격 범위를 5% 넘게 벗어납니다. 주 수 · 판 가격 · 산 단가의 순서를 봐 주세요.");
      if (x.over) el(li, "small", "sgr sgw", "\"산 기록\"에 남은 것보다 많이 팔았습니다. 빠진 산 기록이 있는지 봐 주세요."); if (x.src.again) el(li, "small", "sgr sgw", "글 안에 똑같은 줄이 또 있습니다. 나눠 판 것이 맞으면 그대로 두세요.");
    });
    show.forEach(line); out.hidden = !out.children.length; more.hidden = good.length <= BIM_SHOW; more.textContent = all ? "줄여 보기" : "나머지 " + (good.length - BIM_SHOW) + "건도 보기";
    go.disabled = !ready.length || over; go.textContent = ready.length ? ready.length + "건 기록에 넣기" : "기록에 넣기"; undo.hidden = !last; undo.textContent = last ? "방금 넣은 " + last.length + "건 빼기" : "";
  }
  top.addEventListener("click", () => { panel.hidden = !panel.hidden; top.setAttribute("aria-expanded", String(!panel.hidden)); top.textContent = panel.hidden ? SHUT : "여러 건 붙여 넣기 접기 ▴"; if (!panel.hidden) paint(); });
  ta.addEventListener("input", () => { all = false; say.textContent = ""; paint(); });
  setI.addEventListener("change", paint);
  more.addEventListener("click", () => { all = !all; paint(); });
  go.addEventListener("click", () => {
    paint(); if (go.disabled) return; const ids = ready.map(x => x.id), years = [...new Set(ready.map(x => x.d.slice(0, 4)))].sort(); if (!store(slgClean(load().concat(ready)))) { tell("이 기기에 저장하지 못했습니다. 기록은 바뀌지 않았습니다.", false); return; }
    last = ids; const { items } = smpParse(ta.value, maxDay()), left = items.filter(x => !x.ok).length + smpPick(items, load()).length; if (!left) { ta.value = ""; setI.checked = false; } all = false; paint();
    tell(ids.length + "건을 기록에 넣었습니다(" + years.join(" · ") + "년)." + (left ? " 남은 줄은 고치면 이어서 넣을 수 있습니다(이미 넣은 줄은 다시 들어가지 않음)." : "") + " 내 보유의 주식 수는 바뀌지 않습니다.", true);
  });
  undo.addEventListener("click", () => { if (!last) return; const ids = new Set(last), rows = load(), rest = rows.filter(x => !ids.has(x.id)); if (!store(rest)) { tell("이 기기에 저장하지 못해 빼지 못했습니다.", false); return; } last = null; paint(); tell((rows.length - rest.length) + "건을 뺐습니다.", true); });
  addEventListener("storage", e => { if ([SLG_KEY, BYL_KEY, BYL_HOW].includes(e.key) && !panel.hidden) paint(); });
  document.addEventListener("books-ready", () => { if (!panel.hidden) paint(); });
  if (typeof window.krwFxFile === "function") window.krwFxFile().then(j => { fx = window.krwFxRows(j); if (!panel.hidden) paint(); }).catch(() => { /* 환율은 비워 둔다 */ });
  paint();
})();
