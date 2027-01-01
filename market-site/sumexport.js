// sumexport.js — 관심종목 탭 "판 것과 남은 것, 모두 합치면" 카드 안 "합계 내보내기" (2026-12-24 개발 작업). bvsexport.js(비교 내보내기)와 같은 모양.
// symsum.js 의 tsmCalc 결과와 symdiv.js 의 tdvCalc · tdvYears 결과를 글 / 표(CSV)로 만들어 복사한다. 값은 화면의 것을 반올림만 했고 새 셈법 · 순위 · 추천은 없다. 저장하는 것도 없다.
//   담을 것: "종목별 손익"(판 것 · 남은 것 · 합계 · 받은 배당까지), "배당 하나씩", "해마다 배당". 뒤의 둘은 받은(또는 지급 전인) 배당이 있을 때만 고를 수 있다
//   모르는 값은 0 이 아니라 빈칸이다: 배당 자료를 확인하지 못한 종목, 산 기록이 없는 종목("보유 칸"), 환율을 모르는 종목의 원화. 배당 기록이 없다고 확인된 종목만 0 이다
// 2026-12-24: "수수료 · 환전 비용까지 빼 보기"(symcost.js)를 켜 두면 "종목별 손익"에 비용 값(SXP_COST 네 칸, note 앞)이 더해진다. 끄면 예전과 같다.
// symsum.js 의 paint 가 카드를 새로 그릴 때마다 sxpPaint(놓을 자리, 자료)를 부른다. symsum.js 앞에 불러온다. 커넥터 · db 를 부르지 않는다. 글자는 textContent · value 로만. sxpText 는 node 로 테스트할 수 있다.
const SXP_FMTS = [["text", "글"], ["csv", "표(CSV)"]], SXP_SPANS = [["sym", "종목별 손익"], ["div", "배당 하나씩"], ["year", "해마다 배당"]];
const SXP_SYM = ["ticker", "source", "sold_gain_usd", "sold_count", "left_gain_usd", "qty_left_split_adj", "avg_cost_usd", "price_usd", "price_basis", "total_gain_usd", "total_gain_krw", "div_count", "div_gross_usd", "div_net_usd", "div_net_krw", "total_with_div_usd", "total_with_div_krw", "note"];
const SXP_COST = ["cost_so_far_usd", "cost_if_sold_now_usd", "total_after_cost_usd", "total_after_cost_krw"];
const SXP_DIV = ["ticker", "ex_date_us", "pay_date_us", "status", "qty", "per_share_usd", "gross_usd", "us_tax_usd", "net_usd", "net_krw"];
const SXP_YEAR = ["year_us", "count", "gross_usd", "us_tax_usd", "net_usd", "gross_krw", "net_krw", "net_usd_by_ticker", "note"];
// 반올림은 화면과 같은 toLocaleString 으로 한다(toFixed 는 5.015 같은 값에서 1센트가 달라진다)
// 이 종목의 받은 배당. 모르면 null, 배당이 없다고 확인된 종목은 0
function sxpDivOf(V, o) {
  if (!V || o.src !== "log") return null;
  const x = V.list.find(v => v.sym === o.sym); if (x) return x;
  return V.none.includes(o.sym) ? { n: 0, usd: 0, net: 0, won: 0, lost: null } : null;
}
// d = {R: tsmCalc 결과, D: {state "ok"|"loading"|"failed"|"none", V, G}, names {티커: 가격 이름}, fx [날짜, 환율] 또는 null, fifo, C: scfPaint 결과 {C, c, blank, keep} 또는 null}, o = {fmt, span, now}
function sxpText(d, o) {
  const { R } = d, V = d.D && d.D.state === "ok" ? d.D.V : null, G = V ? d.D.G : [], S = R.sum; if (!R.list.length) return "";
  const dec = (v, k) => (v == null ? null : +v.toLocaleString("en-US", { maximumFractionDigits: k, useGrouping: false }) + 0), two = v => dec(v, 2), tax = x => dec(two(x.usd) - two(x.net), 2), plus = (a, b) => (a == null || b == null ? null : a + b);
  const cut = x => (x.why === "over" ? "산 것보다 많이 팖" : "가격을 모름"), wonAll = S.wonN === R.list.length ? S.won : null, dark = V ? R.list.filter(x => !sxpDivOf(V, x)).map(x => x.sym) : [];
  const items = V ? V.list.reduce((a, x) => a.concat(x.items.map(i => Object.assign({ sym: x.sym }, i)), x.wait.map(i => Object.assign({ sym: x.sym, wait: true }, i))), []) : [], sold = R.list.some(x => x.sold != null), left = R.list.some(x => x.left != null);
  const early = R.list.filter(x => x.early).map(x => x.sym), lost = V ? V.list.filter(x => x.lost) : [];
  const K = d.C || null, costOf = x => K.C.list.find(y => y.sym === x.sym), pct = v => +v.toFixed(4) + "%";
  if (o.fmt === "csv") {
    let out;
    if (o.span === "div") out = [SXP_DIV].concat(items.map(x => [x.sym, x.ex, x.pay, x.wait ? "지급 전(합계에 없음)" : x.pay ? "지급일 지남" : "지급일 미확인", dec(x.q, 6), x.ps, dec(x.usd, 2), tax(x), dec(x.net, 2), dec(x.won, 0)]));
    else if (o.span === "year") out = [SXP_YEAR].concat(G.map(g => [g.y, g.n, dec(g.usd, 2), tax(g), dec(g.net, 2), dec(g.wonUsd, 0), dec(g.won, 0), g.syms.map(x => x.sym + " " + two(x.net)).join(" / "),
      [g.edge.length ? "해가 달라질 수 있음: " + g.edge.map(x => x.sym + " " + (x.pay || x.ex)).join(" ") : "", g.part.length ? "빠진 배당이 있을 수 있음: " + g.part.join(" ") : ""].filter(Boolean).join(" · ")]));
    else {
      out = [SXP_SYM, ["합계", "", sold ? dec(S.sold, 2) : null, R.list.reduce((t, x) => t + x.n, 0), left ? dec(S.left, 2) : null, null, null, null, "", dec(S.all, 2), dec(wonAll, 0)].concat(V ? [V.sum.n, dec(V.sum.usd, 2), dec(V.sum.net, 2), dec(V.sum.won, 0), dec(S.all + V.sum.net, 2), dec(plus(wonAll, V.sum.won), 0)] : [null, null, null, null, null, null], [dark.length ? "배당을 모르는 종목(배당 0 으로 더함): " + dark.join(" ") : "", R.skip.length ? "뺀 종목 있음" : ""].filter(Boolean).join(" · "))];
      R.list.forEach(x => { const v = sxpDivOf(V, x);
        out.push([x.sym, x.src === "log" ? "산 기록" : "보유 칸", dec(x.sold, 2), x.n, dec(x.left, 2), dec(x.qty, 6), x.left == null ? null : dec(x.avg, 4), x.left == null ? null : dec(x.px, 2), x.left == null ? "" : d.names[x.sym] || "", dec(x.sum, 2), dec(x.won, 0)].concat(v ? [v.n, dec(v.usd, 2), dec(v.net, 2), dec(v.won, 0), dec(x.sum + v.net, 2), dec(plus(x.won, v.won), 0)] : [null, null, null, null, null, null],
          [x.gap ? "판 기록의 산 단가가 산 기록과 다름" : "", x.early ? "첫 산 기록보다 먼저 판 것 " + x.early + "건" : "", v && v.lost ? v.lost + " 앞의 배당은 빠져 있을 수 있음" : "", V && !v ? "배당 모름" : ""].filter(Boolean).join(" · "))); });
      R.skip.forEach(x => out.push([x.sym].concat(SXP_SYM.slice(1, -1).map(() => null), "뺀 종목: " + cut(x))));
      if (K) { const cells = x => (x ? [dec(x.past, 2), dec(x.next, 2), dec(x.net, 2), dec(x.won, 0)] : [null, null, null, null]); out = out.map((r, i) => r.slice(0, -1).concat(i === 0 ? SXP_COST : cells(i === 1 ? K.C.sum : i - 2 < R.list.length ? costOf(R.list[i - 2]) : null), r.slice(-1))); }
    }
    return out.map(a => a.map(watchCsvCell).join(",")).join("\n");
  }
  const p = n => String(n).padStart(2, "0"), t = new Date(o.now + 9 * 3600000), nf = (v, k) => Math.abs(v).toLocaleString("en-US", { minimumFractionDigits: k, maximumFractionDigits: k }), num = v => v.toLocaleString("en-US", { maximumFractionDigits: 4 });
  const usd = v => "$" + nf(v, 2), gain = v => (Math.abs(v) < 0.005 ? "$0" : (v < 0 ? "-" : "+") + usd(v)), won = v => (Math.round(v) ? (v < 0 ? "-" : "+") : "") + nf(Math.round(v), 0) + "원", krw = v => (v == null ? "" : " (" + won(v) + ")");
  const L = [o.span === "div" ? "기록으로 셈한 받은 배당, 하나씩" : o.span === "year" ? "기록으로 셈한 받은 배당, 해마다" : "판 것과 남은 것, 모두 합친 손익", t.getUTCFullYear() + "/" + (t.getUTCMonth() + 1) + "/" + t.getUTCDate() + " " + p(t.getUTCHours()) + ":" + p(t.getUTCMinutes()) + " 한국시간에 만듦", ""];
  if (o.span === "sym") {
    if (sold) L.push("이미 판 것 " + gain(S.sold)); if (left) L.push("아직 들고 있는 것 " + gain(S.left)); L.push("합계 " + gain(S.all) + krw(wonAll));
    if (V && V.sum.n) L.push("받은 배당 " + gain(V.sum.net) + " (미국 세금 15% 뗀 뒤)", "배당까지 더하면 " + gain(S.all + V.sum.net) + krw(plus(wonAll, V.sum.won)));
    if (K) L.push("수수료 · 환전 비용 " + usd(K.C.sum.past) + (left ? " + 남은 것을 지금 모두 판다면 " + usd(K.C.sum.next) : ""), "비용을 빼면 " + gain(K.C.sum.net) + krw(K.C.sum.won) + (V && V.sum.n ? " · 배당까지 더하면 " + gain(K.C.sum.net + V.sum.net) : ""));
    L.push("", "■ 종목마다");
    R.list.forEach(x => { const v = sxpDivOf(V, x); L.push("- " + x.sym + (x.src === "hold" && x.left != null ? " (보유 칸)" : "") + " · " + [x.sold == null ? "" : "판 것 " + gain(x.sold) + " " + x.n + "건", x.left == null ? "" : "남은 것 " + gain(x.left) + " " + num(x.qty) + "주", "합계 " + gain(x.sum) + krw(x.won), v && v.n ? "배당까지 " + gain(x.sum + v.net) : "", K ? "비용 빼면 " + gain(costOf(x).net) : ""].filter(Boolean).join(" · ")); });
    L.push(""); const H = R.list.filter(x => x.left != null);
    if (H.length) L.push("남은 것을 셈한 가격: " + H.map(x => x.sym + " " + usd(x.px) + "(" + (d.names[x.sym] || "기준 모름") + ")").join(", "));
    if (R.skip.length) L.push("뺀 종목(합계에 없음): " + R.skip.map(x => x.sym + "(" + cut(x) + ")").join(", "));
    const gap = R.list.filter(x => x.gap); if (gap.length) L.push("판 기록의 산 단가가 산 기록과 달라 산 기록으로 셈한 종목: " + gap.map(x => x.sym).join(", "));
    if (early.length) L.push("첫 산 기록보다 먼저 판 몫은 판 기록에 적힌 산 단가로 셈한 종목: " + early.join(", "));
    if (R.list.some(x => x.src === "hold" && x.left != null)) L.push("\"보유 칸\"은 산 기록이 없어 적어 둔 주 수와 평균 단가로 셈한 종목입니다. 판 뒤에 주 수를 줄여 적지 않았다면 이미 판 것이 한 번 더 셈해집니다.");
    const N = R.list.filter(x => x.won == null).map(x => x.sym); if (N.length) L.push("원화를 비운 종목(환율을 모름): " + N.join(", "));
    if (N.length < R.list.length) L.push("원화는 살 때와 팔 때 환율로 셈했고" + (left && d.fx ? ", 남은 것은 저장된 " + d.fx[0] + " 환율 " + num(d.fx[1]) + "원으로 바꿨습니다." : ", 적지 않은 환율은 그날의 저장된 값입니다."));
    L.push("판 것과 남은 것을 나눈 셈법: " + (d.fifo ? "먼저 산 것부터" : "이동평균") + ". " + (K ? "판 것 · 남은 것 · 합계 · 배당까지는 수수료를 빼지 않은 값이고, 세금은 어디에도 넣지 않았습니다." : "수수료 · 세금은 넣지 않았습니다."));
    if (K) L.push("비용은 살 때 수수료 " + pct(K.c.b) + " · 팔 때 수수료 " + pct(K.c.f) + " · 환전 한 번에 " + pct(K.c.s) + "를 모든 기록에 똑같이 쓰고, 사고팔 때마다 환전했다고 보고 셈했습니다." + (K.blank.length ? " 비어 있어 0%로 놓은 칸: " + K.blank.join(", ") + "." : ""));
    if (K && K.keep) L.push("판 돈을 달러로 두고 다시 샀다고 보면(판 돈 " + usd(K.keep.used) + " 다시 씀) 환전 비용은 " + usd(K.keep.ex) + " 대신 " + usd(K.keep.exKeep) + ", 비용을 뺀 합계는 " + gain(K.keep.netKeep) + "입니다.");
    if (!V) L.push(d.D && d.D.state === "none" ? "산 기록이 없어 배당은 셈하지 않았습니다." : "배당 자료를 아직 읽지 못해 배당은 넣지 않았습니다.");
  } else {
    const day = i => (i.pay ? i.pay + " 지급" : "지급일 미확인") + "(배당락 " + i.ex + ")", W = items.filter(i => i.wait);
    L.push("모두 " + V.sum.n + "번 · 받은 것 " + usd(V.sum.net) + krw(V.sum.n ? V.sum.won : null) + " · 떼기 전 " + usd(V.sum.usd), "");
    if (o.span === "div") items.filter(i => !i.wait).forEach(i => L.push("- " + i.sym + " " + day(i) + " · " + num(i.q) + "주 × $" + i.ps + " · 받은 것 " + usd(i.net)));
    else G.forEach(g => { L.push("■ " + g.y + "년 · " + g.n + "번", "- 떼기 전 " + usd(g.usd) + " · 미국 세금 " + usd(tax(g)) + " · 받은 것 " + usd(g.net) + (g.won == null ? " (원화 모름)" : krw(g.won)), "- " + g.syms.map(x => x.sym + " " + usd(x.net)).join(" · "));
      if (g.edge.length) L.push("- 해가 달라질 수 있는 것: " + g.edge.map(x => x.sym + " " + (x.pay ? x.pay + " 지급" : x.ex + " 배당락, 지급일 미확인")).join(", ")); if (g.part.length) L.push("- 배당이 빠져 있을 수 있는 종목: " + g.part.join(", ")); });
    L.push(""); if (W.length) L.push("아직 지급 전이라 넣지 않은 것: " + W.map(i => i.sym + " " + usd(i.net) + " " + day(i)).join(", "));
    if (o.span === "year") L.push("미국 지급일(모르면 배당락일)의 해로 나눴습니다. 한국 증권사에 들어온 날과 다를 수 있습니다.");
  }
  if (V) {
    if (dark.length) L.push("배당을 셈하지 않은 종목(산 기록이나 배당 자료가 없음): " + dark.join(", "));
    if (lost.length) L.push("자료가 시작되기 전에 사서 앞의 배당이 빠져 있을 수 있는 종목: " + lost.map(x => x.sym + "(" + x.lost + " 배당락부터 있음)").join(", "));
    if (o.span !== "sym" && early.length) L.push("첫 산 기록보다 먼저 판 주식의 배당이 빠진 종목: " + early.join(", "));
    if (V.sum.n || o.span !== "sym") L.push("배당은 배당락일 전날까지 갖고 있던 주 수로 셈한 값이며 실제로 입금된 금액의 기록이 아닙니다. 세금 신고에는 증권사의 배당 내역을 쓰세요." + (V.src.length ? " 배당 출처: " + V.src.join(" / ") + " 한국시간 받음." : ""));
  }
  L.push("지난 기록의 셈입니다. 본 데이터는 실시간이 아닐 수 있으며, 투자 판단을 위한 매수·매도 추천이 아닙니다.");
  return L.join("\n");
}
// 2027-01-02 03:50 개발 작업: "앱으로 보내기"(휴대폰 공유 창). 공유 창 제목 — "판 것과 남은 것 합계" · 담을 것 · 표(CSV)면 그 표시.
// SXP_SPANS 에 없는 담을 것은 그 칸 빠짐. buyexport.js bxpShareTitle 과 같은 모양(그 파일이 없어도 돌게 따로 둠)
function sxpShareTitle(span, fmt) {
  const hit = SXP_SPANS.find(x => x[0] === span), parts = ["판 것과 남은 것 합계"];
  if (hit) parts.push(hit[1]);
  if (fmt === "csv") parts.push("표(CSV)");
  return parts.join(" · ");
}
// 공유 결과: err 없으면 "ok" · AbortError(공유 창 닫음) "cancel" · 그 밖(막힌 곳 · 공유 기능 없음) "copy". buyexport.js bxpShareOutcome 과 같은 규칙
function sxpShareOutcome(err) {
  if (err == null) return "ok";
  const n = typeof err === "string" ? err : err && err.name;
  return n === "AbortError" ? "cancel" : "copy";
}
if (typeof module !== "undefined") module.exports = { SXP_FMTS, SXP_SPANS, SXP_SYM, SXP_COST, SXP_DIV, SXP_YEAR, sxpDivOf, sxpText, sxpShareTitle, sxpShareOutcome };

let sxpPaint = () => {};
if (typeof document !== "undefined") (() => {
  const mk = (tag, id, cls, text) => { const e = document.createElement(tag); if (id) e.id = id; if (cls) e.className = cls; if (text != null) e.textContent = text; if (tag === "button") e.type = "button"; return e; };
  const css = mk("style"); css.textContent = "#sxpBox>.wbtn{align-self:flex-start}#sxpBox .seg button{min-height:40px}#sxpBox .sxpa{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px}#sxpBox .wxpanel{background:var(--bg)}#sxpBox textarea{overflow-wrap:anywhere}"; document.head.appendChild(css);
  const SHUT = "합계 내보내기 ▾", box = mk("section", "sxpBox", "wxbox"), btn = mk("button", "sxpBtn", "wbtn", SHUT), panel = mk("div", "sxpPanel", "wxpanel");
  box.setAttribute("aria-label", "합계 내보내기"); panel.hidden = true; btn.setAttribute("aria-expanded", "false"); btn.setAttribute("aria-controls", "sxpPanel");
  let fmt = "text", span = "sym", D = null, at = 0;
  const say = mk("span", "sxpState", "wqstate"); say.setAttribute("role", "status");
  const mark = (g, v) => [...g.children].forEach(c => c.setAttribute("aria-pressed", String(c.dataset.sxp === v)));
  const seg = (label, opts, get, put) => { const g = mk("div", "", "seg"); g.setAttribute("role", "group"); g.setAttribute("aria-label", label);
    opts.forEach(([v, w]) => { const b = mk("button", "", "", w); b.dataset.sxp = v; b.addEventListener("click", () => { put(v); mark(g, v); at = Date.now(); fill(); }); g.appendChild(b); }); mark(g, get()); return g; };
  const ta = mk("textarea", "sxpText"); ta.readOnly = true; ta.rows = 9; ta.spellcheck = false; ta.setAttribute("aria-label", "내보낼 글");
  const acts = mk("div", "", "sxpa"), copy = mk("button", "sxpCopy", "wbtn on", "복사"), share = mk("button", "sxpShare", "wbtn", "앱으로 보내기"), note = mk("p", "sxpNote", "wqnote"), spans = seg("담을 것", SXP_SPANS, () => span, v => { span = v; });
  share.hidden = typeof navigator === "undefined" || typeof navigator.share !== "function";   // 공유 기능이 없는 브라우저(대개 PC)에서는 숨김
  acts.append(copy, share, say); panel.append(seg("형식", SXP_FMTS, () => fmt, v => { fmt = v; }), spans, ta, acts, note); box.append(btn, panel);

  function fill() {
    if (panel.hidden || !D) return;
    const t = sxpText(D, { fmt, span, now: at });
    if (ta.value !== t) { ta.value = t; ta.scrollTop = 0; say.textContent = ""; }
    ta.style.whiteSpace = fmt === "csv" ? "pre" : "pre-wrap"; copy.disabled = !t; share.disabled = !t;
    note.textContent = (fmt === "csv" ? "표 프로그램에 붙여 넣을 때. 한 줄에 " + (span === "div" ? "배당 하나(지급 전인 것도 있으니 status 칸을 보세요)" : span === "year" ? "한 해" : "한 종목, 첫 줄은 합계") + ". 빈칸은 0 이 아니라 모르는 값입니다" : span === "sym" ? "합계와 종목마다의 손익을 적은 글" : "받은 배당을 적은 글") + ". 내 손익이 그대로 들어가니 다른 사람에게 보낼 때 확인하세요.";
  }
  sxpPaint = (parent, d) => {
    parent.appendChild(box); D = d;
    const V = d.D && d.D.state === "ok" ? d.D.V : null, any = !!V && V.list.some(x => x.n || x.wait.length), paid = !!V && V.sum.n > 0;
    spans.hidden = !any; spans.style.display = any ? "" : "none"; [...spans.children].forEach(b => { b.disabled = b.dataset.sxp === "year" && !paid; });
    if ((!any && span !== "sym") || (!paid && span === "year")) { span = "sym"; mark(spans, span); }
    at = Date.now(); fill();
  };
  btn.addEventListener("click", () => { panel.hidden = !panel.hidden; btn.setAttribute("aria-expanded", String(!panel.hidden)); btn.textContent = panel.hidden ? SHUT : "합계 내보내기 접기 ▴"; say.textContent = ""; at = Date.now(); fill(); });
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
    try { if (typeof navigator.share !== "function") throw new Error("no share"); await navigator.share({ title: sxpShareTitle(span, fmt), text: t }); } catch (x) { err = x || new Error("share failed"); }
    const r = sxpShareOutcome(err);
    if (r === "ok") { say.textContent = "공유 창으로 보냈습니다(고른 앱에서 확인해 주세요)."; say.className = "wqstate ok"; return; }
    if (r === "cancel") { say.textContent = "보내기를 취소했습니다."; say.className = "wqstate"; return; }
    const ok = await copyText(t);
    say.textContent = ok ? "이 화면에서는 앱으로 보내기가 막혀 대신 복사했습니다. 붙여 넣으면 됩니다." : "앱으로 보내기와 자동 복사가 모두 막혔습니다. 글상자를 길게 눌러 ‘전체 선택 → 복사’ 해 주세요."; say.className = "wqstate " + (ok ? "ok" : "warn");
  });
})();
