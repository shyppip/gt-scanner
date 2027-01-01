// hcalexport.js — 관심종목 탭 "내 보유 손익 달력" 카드의 "이 달 종목마다" 셈과 "손익 달력 내보내기" (2026-12-25 개발 작업). bvsexport.js(비교 내보내기)와 같은 모양.
// holdcal.js 가 그리는 날마다의 결과(hcaLog · hcaNow, 원화면 hcaWon 을 거친 것)를 달마다 · 종목마다 더하거나 글 / 표(CSV)로 옮긴다. 새 셈법 · 순위 · 추천은 없다. 저장하는 것도 없다.
// hcxSyms: 달마다 종목 몫 = 그 달 날마다의 parts[].usd 합. 모든 종목을 더하면 그 달 합과 같다(가진 것이 없던 날 · 환율을 모르는 날은 둘 다에서 빠짐).
// holdcal.js 의 paint 가 카드를 새로 그릴 때마다 hcxPaint(놓을 자리, 자료)를 부른다. 보기(산 기록 · 지금 주식 수)와 돈(달러 · 원화)은 카드에서 고른 것을 따라간다. days 의 모양을 바꾸면 여기도 고칠 것.
// 2026-12-25 10시쯤: 시장 몫 · 반도체만의 몫 · 종목 몫도 담는다(hcalpart.js 가 나눈 값 PT 를 더하기만 함, 여기서 따로 셈하지 않음). 글은 "시장 몫도 넣기"로 끌 수 있고, 표(CSV)는 맨 뒤 칸에 늘 들어간다.
//   한 줄에 적힌 몫들을 더하면 그 줄의 손익과 끝자리까지 같다(hcxCut: 반올림 나머지를 가장 큰 몫에 붙임). SOXX 를 못 읽으면 semi_extra_part 는 빈칸, 아직 읽는 중이면 다섯 칸 모두 빈칸(0 으로 적지 않음).
// holdcal.js 앞에 불러온다. 커넥터 · db 를 부르지 않는다. 글자는 textContent · value 로만. hcxSyms · hcxYears · hcxCut · hcxText 는 node 로 테스트할 수 있다.
const HCX_FMTS = [["text", "글"], ["csv", "표(CSV)"]], HCX_SPANS = [["mon", "달마다"], ["sym", "달마다 종목별"], ["day", "날마다"]];
const HCX_PART = ["market_part", "semi_extra_part", "own_part", "trade_part", "unsplit_part"];   // 시장 · 반도체만 · 종목 · 사고판 영향 · 못 나눈 몫
const HCX_MON = ["month_us", "view", "currency", "gain", "gain_pct", "up_days", "down_days", "counted_days", "best_date", "best_gain", "worst_date", "worst_gain", "price_part", "fx_part", "no_fx_days", "last_date_us", "dividend_gross", ...HCX_PART];
const HCX_SYM = ["month_us", "view", "currency", "ticker", "gain", "bought", "sold", "dividend_gross", "fx_part", ...HCX_PART, "semi_weak"];
const HCX_DAY = ["date_us", "view", "currency", "gain", "gain_pct", "close_value", "bought", "sold", "price_part", "fx_part", "usdkrw_prev", "usdkrw", "note", "events", "ex_dividends", "dividend_gross", ...HCX_PART];
// 날마다의 줄 → [{sym, usd, buy, sell}] 몫의 크기가 큰 것부터(같으면 티커 순)
function hcxSyms(days) {
  const m = new Map(); days.forEach(x => { if (x.pct == null) return; x.parts.forEach(q => { const o = m.get(q.sym) || { sym: q.sym, usd: 0, buy: 0, sell: 0 }; o.usd += q.usd; o.buy += q.buy; o.sell += q.sell; m.set(q.sym, o); }); });
  return [...m.values()].sort((a, b) => Math.abs(b.usd) - Math.abs(a.usd) || (a.sym < b.sym ? -1 : 1));
}
// 달마다의 줄 → 해마다 [{y, usd}]. %는 더할 수 없어 넣지 않는다
function hcxYears(M) { const out = []; M.forEach(m => { if (!m.n) return; const y = m.ym.slice(0, 4), z = out[out.length - 1]; if (z && z.y === y) z.usd += m.usd; else out.push({ y, usd: m.usd }); }); return out; }
// a = hcpSum 의 한 줄(몫마다 합), usd = 그 줄의 손익, k = 소수 자리 → 같은 자리로 맞춘 {mkt, chip, own, trade, none, fx}. 여섯을 더하면 맞춘 손익과 같다
function hcxCut(a, usd, k) {
  const dec = v => +v.toFixed(k) + 0, r = {}, K = ["mkt", "chip", "own", "trade", "none"]; K.forEach(x => { r[x] = dec(a[x]); }); r.fx = dec(a.fx);
  const top = K.reduce((p, x) => (Math.abs(a[x]) > Math.abs(a[p]) ? x : p)); r[top] = dec(r[top] + dec(usd) - r.fx - K.reduce((s, x) => s + r[x], 0)); return r;
}
// d = {days, M: hcaMonths 결과, mode "log"|"now", won 원화인지, cur 카드에 보이는 달, gone 뺀 종목 글 [], late 뒤로 미룬 기록 수, part [{sym, d}] 도중부터 든 종목, fxEnd, ev = hceMap 결과 또는 null, dv = hcdMap 결과 또는 null(못 읽었으면 그 칸을 비움), pt = {map: hcpMap 결과(days 와 같은 줄 순서), tri 셋으로 나눴는지, sum: hcpSum} 또는 null}, o = {fmt, span, now, cut 글에 몫을 넣을지}
function hcxText(d, o) {
  const { days, M, mode, won, cur } = d; if (!days || !days.length) return "";
  const k = won ? 0 : 2, dec = v => +v.toFixed(k) + 0, p2 = v => +v.toFixed(2) + 0, of = ym => days.filter(x => x.d.slice(0, 7) === ym), end = days[days.length - 1].d, sum = (L, f) => L.reduce((a, x) => a + f(x), 0), both = (n, w) => { const a = dec(n), b = dec(w); return [+(a - b).toFixed(k) + 0, b]; };
  const buyOf = x => sum(x.parts, q => q.buy), sellOf = x => sum(x.parts, q => q.sell);
  // 일정 · 배당(2026-12-25 08:39): 배당은 세금 떼기 전이고 gain 에는 들어 있지 않다
  const evs = x => (d.ev && d.ev.get(x.d) || []).map(e => e.t), dvs = x => (d.dv && d.dv.map.get(x.d) || []), dvOf = (L, sym) => (d.dv ? sum(L, x => sum(dvs(x).filter(e => !sym || e.sym === sym), e => e.usd)) : null), cell = v => (v == null ? null : dec(v)), dayX = x => [d.ev ? evs(x).join(" / ") : null, d.dv ? dvs(x).map(e => e.sym).join(" / ") : null, cell(dvOf([x]))];
  // 몫(2026-12-25): L 의 날들을 더한 것.
  const no6 = new Map(d.pt ? days.map((x, i) => [x.d, i]) : []), sumOf = L => (d.pt ? d.pt.sum(L.map(x => d.pt.map[no6.get(x.d)]).filter(Boolean)) : null), cutOf = (S, usd, fx) => (S ? hcxCut(Object.assign({}, S.all || S, fx == null ? null : { fx }), usd, k) : null);   // fx = 그 줄의 fx_part 칸과 같은 값(0.5원 경계에서 1원 어긋나지 않게)
  const part = c => (c ? [c.mkt, d.pt.tri ? c.chip : null, c.own, c.trade, c.none] : [null, null, null, null, null]);
  if (o.fmt === "csv") {
    const tag = [mode === "log" ? "산 기록대로" : "지금 주식 수로", won ? "KRW" : "USD"], out = [];
    if (o.span === "mon") { out.push(HCX_MON); M.forEach(m => { const L = of(m.ym), no = L.filter(x => x.nofx).length, w = m.n && won ? both(m.usd, sum(L, x => x.fxw || 0)) : [null, null]; out.push([m.ym, ...tag].concat(m.n ? [dec(m.usd), p2(m.pct), m.up, m.down, m.n, m.best.d, dec(m.best.usd), m.worst.d, dec(m.worst.usd), ...w] : [null, null, 0, 0, 0, null, null, null, null, null, null], no, L[L.length - 1].d, cell(dvOf(L)), part(m.n ? cutOf(sumOf(L), m.usd, won ? sum(L, x => x.fxw || 0) : null) : null))); }); }
    else if (o.span === "sym") { out.push(HCX_SYM); M.forEach(m => { const L = of(m.ym), S = sumOf(L); hcxSyms(L).forEach(x => { const s = S && S.syms.find(y => y.sym === x.sym), c = cutOf(s, x.usd); out.push([m.ym, ...tag, x.sym, dec(x.usd), dec(x.buy), dec(x.sell), cell(dvOf(L, x.sym)), won && c ? c.fx : null, ...part(c), c && d.pt.tri && s.cut ? (s.weak ? "Y" : "N") : null]); }); }); }
    else { out.push(HCX_DAY); days.forEach(x => { if (x.pct == null) { out.push([x.d, ...tag, null, null, null, null, null, null, null, null, null, x.nofx ? "환율 없음" : "가진 것 없음", ...dayX(x), ...part(null)]); return; } const w = won ? both(x.usd, x.fxw) : [null, null]; out.push([x.d, ...tag, dec(x.usd), p2(x.pct), dec(x.v), dec(buyOf(x)), dec(sellOf(x)), ...w, won && x.f0 ? p2(x.f0) : null, won ? p2(x.f1) : null, "", ...dayX(x), ...part(cutOf(sumOf([x]), x.usd, won ? x.fxw : null))]); }); }
    return out.map(a => a.map(watchCsvCell).join(",")).join("\n");
  }
  const z2 = n => String(n).padStart(2, "0"), t = new Date(o.now + 9 * 3600000), nf = (v, n) => Math.abs(v).toLocaleString("en-US", { minimumFractionDigits: n, maximumFractionDigits: n });
  const cash = v => (won ? nf(v, 0) + "원" : "$" + nf(v, 2)), gain = v => (Math.abs(v) < (won ? 0.5 : 0.005) ? cash(0) : (v < 0 ? "-" : "+") + cash(v)), pct = v => (Math.abs(v) < 0.05 ? "0.0" : (v < 0 ? "-" : "+") + nf(v, 1)) + "%";
  // 글에 넣는 몫 한 줄. 아주 작은 사고판 영향 · 못 나눈 몫은 줄이 길어져 뺀다. withFx = 환율 몫도 이 줄에 적을지(달마다 줄에는 이미 있음)
  let weak = false; const cutLine = (S, usd, head, withFx, fx) => { const c = o.cut && cutOf(S, usd, fx), few = won ? 0.5 : 0.005; if (!c) return []; if (d.pt.tri && S.weak && S.cut) weak = true;
    return [head + "시장 몫 " + gain(c.mkt) + (d.pt.tri ? " · 반도체만의 몫 " + gain(c.chip) + (S.weak && S.cut ? "(관련 약함)" : "") : "") + " · 종목 몫 " + gain(c.own) + (Math.abs(c.trade) >= few ? " · 사고판 영향 " + gain(c.trade) : "") + (won && withFx && Math.abs(c.fx) >= few ? " · 환율 몫 " + gain(c.fx) : "") + (Math.abs(c.none) >= few ? " · 못 나눈 몫 " + gain(c.none) : "")]; };
  const L = ["내 보유 손익 달력 (" + (mode === "log" ? "산 기록 · 판 기록대로" : "지금 주식 수를 그대로 갖고 있었다면") + ", " + (won ? "원화" : "달러") + ")", days[0].d + " ~ " + end + "(미국 날짜) 종가 기준 · " + t.getUTCFullYear() + "/" + (t.getUTCMonth() + 1) + "/" + t.getUTCDate() + " " + z2(t.getUTCHours()) + ":" + z2(t.getUTCMinutes()) + " 한국시간에 만듦", ""];
  if (mode === "now") L.push("실제로 번 돈이 아니라, 지금 주식 수를 그날들에도 그대로 갖고 있었다고 놓은 값입니다.", "");
  const have = M.filter(m => m.n).reverse();
  if (o.span === "mon") {
    const Y = hcxYears(M).reverse(); if (Y.length > 1) { L.push("■ 해마다 합"); Y.forEach(y => L.push("- " + y.y + "년 " + gain(y.usd))); L.push(""); }
    const live = days.filter(x => x.pct != null), T = cutLine(sumOf(live), sum(live, x => x.usd), "- ", true); if (T.length && have.length > 1) L.push("■ 셈한 기간 전부 " + gain(sum(live, x => x.usd)) + ", 나눠 보면", ...T, "");
    L.push("■ 달마다"); have.forEach(m => { const w = won ? both(m.usd, sum(of(m.ym), x => x.fxw || 0)) : null; L.push("- " + m.ym + " " + gain(m.usd) + " (" + pct(m.pct) + ") · 번 날 " + m.up + " · 잃은 날 " + m.down + (w ? " · 주가 몫 " + gain(w[0]) + " · 환율 몫 " + gain(w[1]) : "") + (dvOf(of(m.ym)) > 0 ? " · 배당 " + cash(dvOf(of(m.ym))) + "(합에 없음)" : ""), ...cutLine(sumOf(of(m.ym)), m.usd, "  나누면 ", false, won ? sum(of(m.ym), x => x.fxw || 0) : null)); });
  } else if (o.span === "sym") have.forEach((m, i) => { if (i) L.push(""); L.push("■ " + m.ym + " " + gain(m.usd)); const S = o.cut ? sumOf(of(m.ym)) : null; hcxSyms(of(m.ym)).forEach(x => L.push("- " + x.sym + " " + gain(x.usd), ...cutLine(S && S.syms.find(y => y.sym === x.sym), x.usd, "  나누면 ", true))); });
  else { const c = of(cur), m = M.find(x => x.ym === cur); L.push("■ " + cur + " 날마다" + (m && m.n ? " · 합 " + gain(m.usd) + " (" + pct(m.pct) + ")" : "")); c.forEach(x => { const b = buyOf(x), s = sellOf(x); L.push("- " + x.d + " " + (x.pct == null ? (x.nofx ? "환율 없음" : "가진 것 없음") : gain(x.usd) + " (" + pct(x.pct) + ")" + (b > 0.005 ? " · " + cash(b) + " 삼" : "") + (s > 0.005 ? " · " + cash(s) + " 팖" : "")) + evs(x).map(t => " · " + t).join("") + dvs(x).map(e => " · " + e.sym + " 배당락(배당 " + cash(e.usd) + ")").join(""), ...(x.pct == null ? [] : cutLine(sumOf([x]), x.usd, "  나누면 ", true, won ? x.fxw : null))); }); }
  L.push(""); const no = days.filter(x => x.nofx).length;
  if (d.gone.length) L.push("뺀 종목: " + d.gone.join(", "));
  if (d.part.length) L.push("도중부터 든 종목: " + d.part.map(x => x.sym + "(" + x.d + " 부터)").join(", "));
  if (no) L.push("환율이 없어 뺀 날 " + no + "일은 합에도 들어 있지 않습니다(저장된 환율은 " + d.fxEnd + " 까지).");
  if (d.dv && d.dv.map.size && o.span !== "sym") L.push("배당은 배당락일 앞 종가 때 들고 있던 주식 수에 주당 배당금을 곱한 값(세금 떼기 전)이고, 손익과 합에는 넣지 않았습니다.");
  if (d.dv && d.dv.unk.length && o.span !== "sym") L.push("배당 자료가 없는 종목: " + d.dv.unk.join(", "));
  if (o.cut && d.pt) {
    L.push("시장 몫은 나스닥 100(QQQ)과 함께 움직인 만큼, " + (d.pt.tri ? "반도체만의 몫은 반도체 ETF(SOXX)가 나스닥과 따로 움직인 만큼을 따라간 것, " : "") + "종목 몫은 그 나머지입니다. 그날 앞 60거래일로 잰 베타로 나눈 산수일 뿐 움직인 원인은 아닙니다.");
    if (!d.pt.tri) L.push("SOXX 종가를 읽지 못해 반도체만의 몫은 종목 몫에 섞여 있습니다.");
    if (weak) L.push("'관련 약함'은 그 종목이 반도체만의 움직임을 따라갔다고 말하기 어려웠다는 뜻이라, 그 몫은 뜻이 약합니다.");
  }
  if (d.late) L.push(end + " 뒤의 산 기록 · 판 기록 " + d.late + "건은 넣지 않았습니다.");
  L.push("저장된 확정 종가(분할 조정)로 셈했고 배당 · 수수료 · 세금" + (won ? "은 넣지 않았습니다. 원화는 하루하루를 그날 환율(Twelve Data USD/KRW 일봉 종가)로 바꾼 값입니다." : " · 환율은 넣지 않았습니다."), "지난 기록일 뿐이며 앞으로를 뜻하지 않습니다.", "본 데이터는 실시간이 아닐 수 있으며, 투자 판단을 위한 매수·매도 추천이 아닙니다.");
  return L.join("\n");
}
// 2027-01-02 03:50 개발 작업: "앱으로 보내기"(휴대폰 공유 창). 공유 창 제목 — "내 보유 손익 달력" · 담을 것 · 돈(원화 · 달러) · 표(CSV)면 그 표시.
// HCX_SPANS 에 없는 담을 것은 그 칸 빠짐. buyexport.js bxpShareTitle 과 같은 모양(그 파일이 없어도 돌게 따로 둠)
function hcxShareTitle(span, fmt, won) {
  const hit = HCX_SPANS.find(x => x[0] === span), parts = ["내 보유 손익 달력"];
  if (hit) parts.push(hit[1]);
  if (won === true) parts.push("원화"); else if (won === false) parts.push("달러");
  if (fmt === "csv") parts.push("표(CSV)");
  return parts.join(" · ");
}
// 공유 결과: err 없으면 "ok" · AbortError(공유 창 닫음) "cancel" · 그 밖(막힌 곳 · 공유 기능 없음) "copy". buyexport.js bxpShareOutcome 과 같은 규칙
function hcxShareOutcome(err) {
  if (err == null) return "ok";
  const n = typeof err === "string" ? err : err && err.name;
  return n === "AbortError" ? "cancel" : "copy";
}
if (typeof module !== "undefined") module.exports = { HCX_FMTS, HCX_SPANS, HCX_MON, HCX_SYM, HCX_DAY, HCX_PART, hcxSyms, hcxYears, hcxCut, hcxText, hcxShareTitle, hcxShareOutcome };

let hcxPaint = () => {};
if (typeof document !== "undefined") (() => {
  const mk = (tag, id, cls, text) => { const e = document.createElement(tag); if (id) e.id = id; if (cls) e.className = cls; if (text != null) e.textContent = text; if (tag === "button") e.type = "button"; return e; };
  const css = mk("style"); css.textContent = "#hcxBox>.wbtn{align-self:flex-start}#hcxBox .seg button{min-height:40px}#hcxCutB{align-self:flex-start;min-height:40px}#hcxCutB[hidden]{display:none}#hcxBox .hcxa{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px}#hcxBox .wxpanel{background:var(--bg)}#hcxBox textarea{overflow-wrap:anywhere}"; document.head.appendChild(css);
  const SHUT = "손익 달력 내보내기 ▾", box = mk("section", "hcxBox", "wxbox"), btn = mk("button", "hcxBtn", "wbtn", SHUT), panel = mk("div", "hcxPanel", "wxpanel");
  box.setAttribute("aria-label", "손익 달력 내보내기"); panel.hidden = true; btn.setAttribute("aria-expanded", "false"); btn.setAttribute("aria-controls", "hcxPanel");
  let fmt = "text", span = "mon", cut = true, D = null, at = 0;
  const say = mk("span", "hcxState", "wqstate"); say.setAttribute("role", "status");
  const seg = (label, opts, get, put) => { const g = mk("div", "", "seg"); g.setAttribute("role", "group"); g.setAttribute("aria-label", label);
    opts.forEach(([v, w]) => { const b = mk("button", "", "", w); b.dataset.hcx = v; b.setAttribute("aria-pressed", String(v === get())); b.addEventListener("click", () => { put(v); [...g.children].forEach(c => c.setAttribute("aria-pressed", String(c === b))); at = Date.now(); fill(); }); g.appendChild(b); }); return g; };
  const ta = mk("textarea", "hcxText"); ta.readOnly = true; ta.rows = 9; ta.spellcheck = false; ta.setAttribute("aria-label", "내보낼 글");
  const cutB = mk("button", "hcxCutB", "wbtn", "시장 몫 · 종목 몫도 넣기"); cutB.addEventListener("click", () => { cut = !cut; at = Date.now(); fill(); });
  const acts = mk("div", "", "hcxa"), copy = mk("button", "hcxCopy", "wbtn on", "복사"), share = mk("button", "hcxShare", "wbtn", "앱으로 보내기"), note = mk("p", "hcxNote", "wqnote");
  share.hidden = typeof navigator === "undefined" || typeof navigator.share !== "function";   // 공유 기능이 없는 브라우저(대개 PC)에서는 숨김
  acts.append(copy, share, say); panel.append(seg("형식", HCX_FMTS, () => fmt, v => { fmt = v; }), seg("담을 것", HCX_SPANS, () => span, v => { span = v; }), cutB, ta, acts, note); box.append(btn, panel);
  const WHAT = { text: { mon: "달마다 합과 해마다 합을 적은 글", sym: "달마다 종목별 몫을 적은 글", day: "위 달력에 보이는 달의 날마다 손익만 적은 글. 다른 날은 표(CSV)에 모두 있습니다" }, csv: { mon: "표 프로그램에 붙여 넣을 때. 한 줄에 한 달", sym: "표 프로그램에 붙여 넣을 때. 한 줄에 한 달의 한 종목", day: "표 프로그램에 붙여 넣을 때. 한 줄에 하루(셈한 날 전부)" } };
  function fill() {
    if (panel.hidden || !D) return;
    cutB.hidden = fmt === "csv"; cutB.setAttribute("aria-pressed", String(cut)); cutB.classList.toggle("on", cut);
    const t = hcxText(D, { fmt, span, now: at, cut }); if (ta.value !== t) { ta.value = t; ta.scrollTop = 0; say.textContent = ""; }
    ta.style.whiteSpace = fmt === "csv" ? "pre" : "pre-wrap"; copy.disabled = !t; share.disabled = !t;
    note.textContent = WHAT[fmt][span] + (D.pt ? fmt === "csv" ? ". 시장 몫 · 종목 몫은 맨 뒤 칸에 있습니다" : "" : ". 시장 몫 · 종목 몫은 SOXX 종가를 읽은 뒤에 들어갑니다") + ". 카드 위에서 고른 보기와 돈(" + (D.mode === "log" ? "산 기록대로" : "지금 주식 수로") + " · " + (D.won ? "원화" : "달러") + ")를 따릅니다. 내 손익이 그대로 들어가니 다른 사람에게 보낼 때 확인하세요.";
  }
  hcxPaint = (parent, d) => { parent.appendChild(box); D = d; at = Date.now(); fill(); };
  btn.addEventListener("click", () => { panel.hidden = !panel.hidden; btn.setAttribute("aria-expanded", String(!panel.hidden)); btn.textContent = panel.hidden ? SHUT : "손익 달력 내보내기 접기 ▴"; say.textContent = ""; at = Date.now(); fill(); });
  // 복사 도우미(복사 단추 · 보내기가 막혔을 때 함께 씀)
  const copyText = async t => {
    let ok = false;
    try { if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(t); ok = true; } } catch (e) { ok = false; }
    if (!ok) { try { ta.focus({ preventScroll: true }); ta.select(); ta.setSelectionRange(0, t.length); ok = !!document.execCommand("copy"); } catch (e) { ok = false; } }
    return ok;
  };
  copy.addEventListener("click", async () => {
    const t = ta.value; if (!t) return;
    const ok = await copyText(t);
    say.textContent = ok ? "복사했습니다. 붙여 넣으면 됩니다." : "자동 복사가 막혔습니다. 글상자를 길게 눌러 ‘전체 선택 → 복사’ 해 주세요."; say.className = "wqstate " + (ok ? "ok" : "warn");
  });
  // 앱으로 보내기(2027-01-02 03:50): 글상자와 같은 글(고른 형식 · 담을 것 그대로)을 휴대폰 공유 창으로. 닫으면 취소 알림만, 막히면 같은 글을 대신 복사
  share.addEventListener("click", async () => {
    const t = ta.value; if (!t) { say.textContent = "보낼 글이 없습니다."; say.className = "wqstate warn"; return; }
    let err = null;
    try { if (typeof navigator.share !== "function") throw new Error("no share"); await navigator.share({ title: hcxShareTitle(span, fmt, D ? D.won : null), text: t }); } catch (x) { err = x || new Error("share failed"); }
    const r = hcxShareOutcome(err);
    if (r === "ok") { say.textContent = "공유 창으로 보냈습니다(고른 앱에서 확인해 주세요)."; say.className = "wqstate ok"; return; }
    if (r === "cancel") { say.textContent = "보내기를 취소했습니다."; say.className = "wqstate"; return; }
    const ok = await copyText(t);
    say.textContent = ok ? "이 화면에서는 앱으로 보내기가 막혀 대신 복사했습니다. 붙여 넣으면 됩니다." : "앱으로 보내기와 자동 복사가 모두 막혔습니다. 글상자를 길게 눌러 ‘전체 선택 → 복사’ 해 주세요."; say.className = "wqstate " + (ok ? "ok" : "warn");
  });
})();
