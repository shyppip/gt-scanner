// sellexport.js — 관심종목 탭 "판 기록 · 확정 손익" 카드 안 "판 기록 내보내기" (2026-12-24 개발 작업). calexport.js(일정 내보내기)의 짝.
// 적어 둔 판 기록을 고른 해(또는 모든 해)만큼 글 / 표(CSV)로 만들어 복사한다. 손익 · 세금 · 비용은 selllog.js 의 slgCalc · slgCost 결과를 반올림만 한 값이라 화면과 같아야 한다. 새 계산 · 추천은 없고 저장하는 것도 없다.
// selllog.js 의 paint 가 바뀔 때마다 slxPaint(놓을 자리, 다음 칸, 자료)를 부른다. 자료가 null 이면(기록 없음 · 환율 기다리는 중) 숨긴다. "팔고 난 뒤 지금까지도 넣기"를 켜면 selllog.js 의 after(slgAfter 결과와 QQQ 견주기 vs — 카드에서 고른 견줄 종목)를 함께 적는다(처음 값은 끔, 기억하지 않음).
// selllog.js 앞에 불러온다. 커넥터·db 를 부르지 않는다. 글자는 textContent · value 로만. slxText 는 node 로 테스트할 수 있다.
const SLX_FMTS = [["text", "글"], ["csv", "표(CSV)"]];
const SLX_HEAD = ["date", "ticker", "qty", "buy_price_usd", "sell_price_usd", "buy_fx", "buy_fx_basis", "sell_fx", "sell_fx_basis", "buy_amount_krw", "sell_amount_krw", "pnl_usd", "pnl_pct", "pnl_krw", "trade_date_us"];
const SLX_COST = ["fee_krw", "fx_cost_krw", "pnl_after_cost_krw"];
const SLX_AFTER = ["after_price_usd", "after_basis", "after_pct", "after_usd", "after_low_usd", "after_low_date", "after_high_usd", "after_high_date", "after_days", "after_split_ratio"];
// 같은 기간 QQQ 와 견준 칸(selllog.js slgVs). own = 이 종목(판 가격부터), qqq = QQQ(판 날 종가부터), 둘 다 qqq_end 종가까지
const SLX_VS = ["after_qqq_end", "after_qqq_own_pct", "after_qqq_pct", "after_qqq_usd"];
// 견줄 종목을 바꾸면 칸 이름의 qqq 자리에 그 티커가 들어간다(예: after_soxl_pct)
function slxVsHead(base) { return !base || base === "QQQ" ? SLX_VS : SLX_VS.map(k => k.replace("qqq", base.toLowerCase().replace(/[^a-z0-9]/g, "_"))); }
// 견준 가격의 이름. 받은 지금 가격은 받은 때(한국시간), 저장 종가는 그 날짜
function slxBasis(A) { return A.why ? (A.why === "wait" ? "판 뒤 종가가 아직 없음" : "시세 없음") : A.now ? "지금 가격(" + new Date(A.at + 9 * 3600000).toISOString().slice(0, 16).replace("T", " ") + " 한국시간에 받음)" : A.d + " 종가"; }
// Y = [{year, R: slgCalc 결과, C: slgCost 결과 또는 null}] 화면처럼 최근 해가 앞. o = {fmt, cost: 비용 빼 보기를 켰고 비율이 있는지, rates: {b, f, s} 또는 null, T, now, after: {기록 id: slgAfter 결과} 또는 없음, base: 견줄 종목(없으면 QQQ), baseName: 그 이름, lev: 레버리지 배수 또는 0}
function slxText(Y, o) {
  const V = Y.filter(y => y.R.n); if (!V.length) return ""; const vb = o.base || "QQQ", jo = (a, b) => (/[LMNR]$/.test(vb) ? a : b);
  const dec = (v, k) => (v == null || !isFinite(v) ? null : +v.toFixed(k) + 0), int = v => (v == null || !isFinite(v) ? null : Math.round(v) + 0);
  if (o.fmt === "csv") {
    const out = [SLX_HEAD.concat(o.cost ? SLX_COST : [], o.after ? SLX_AFTER.concat(slxVsHead(o.base)) : [])];
    V.forEach(y => y.R.L.forEach(x => {
      const k = y.C && y.C.by[x.id], a = [x.d, x.sym, x.q, x.b, x.s, dec(x.bf, 2), x.bf ? (x.guess ? "판 날 환율로 대신" : "적어 넣음") : "없음", dec(x.sf, 2), x.sf ? (x.sfTyped ? "직접 적음" : "저장된 종가") : "없음",
        x.bf ? int(x.q * x.b * x.bf) : null, x.sf ? int(x.q * x.s * x.sf) : null, dec(x.usd, 2), dec(x.pct, 2), int(x.won), x.t || null];
      const A = o.after && o.after[x.id], z = !o.after ? [] : !A || A.why ? [null, A ? slxBasis(A) : null].concat(SLX_AFTER.slice(2).map(() => null)) : [dec(A.px, 4), slxBasis(A), dec(A.pct, 2), dec(A.usd, 2), A.lo ? dec(A.lo.c, 4) : null, A.lo ? A.lo.d : null, A.hi ? dec(A.hi.c, 4) : null, A.hi ? A.hi.d : null, A.days, dec(A.k, 6)], W = A && A.vs && !A.vs.why ? A.vs : null; if (o.after) z.push(...(W ? [W.end, dec(W.own, 2), dec(W.base, 2), dec(W.baseUsd, 2)] : [null, null, null, null]));
      out.push(a.concat(o.cost ? (k ? [int(k.fee), int(k.ex), int(k.net)] : [null, null, null]) : [], z));
    }));
    return out.map(a => a.map(watchCsvCell).join(",")).join("\n");
  }
  const p = n => String(n).padStart(2, "0"), t = new Date(o.now + 9 * 3600000), nf = (v, a, z) => Math.abs(v).toLocaleString("en-US", { minimumFractionDigits: a, maximumFractionDigits: z });
  const won = v => (Math.round(v) < 0 ? "\u2212" : "") + nf(Math.round(v), 0, 0) + "원", gain = v => (Math.round(v) > 0 ? "+" : "") + won(v), usd = v => (Math.abs(v) < 0.005 ? "$0" : (v < 0 ? "\u2212" : "+") + "$" + nf(v, 2, 2)), pct = v => (Math.abs(v) < 0.05 ? "" : v < 0 ? "\u2212" : "+") + nf(v, 1, 1) + "%", r4 = v => +v.toFixed(4) + "%";
  const L = ["판 기록 · 확정 손익 — " + (V.length > 1 ? V[V.length - 1].year + "~" + V[0].year + "년" : V[0].year + "년"), "모두 " + V.reduce((s, y) => s + y.R.n, 0) + "건 · " + t.getUTCFullYear() + "/" + (t.getUTCMonth() + 1) + "/" + t.getUTCDate() + " " + p(t.getUTCHours()) + ":" + p(t.getUTCMinutes()) + " 한국시간에 만듦"];
  V.forEach(({ year, R, C }) => {
    const known = R.noFx < R.n; L.push("", "■ " + year + "년 · " + R.n + "건", "확정 손익: " + usd(R.usd) + (known ? " · " + gain(R.won) + (R.noFx ? " (원화는 환율을 아는 " + (R.n - R.noFx) + "건만)" : "") : " · 원화는 환율이 없어 셈하지 못함"));
    if (known) L.push("원화로 이익 " + R.up + "건 · 손실 " + R.down + "건");
    if (known && R.tax != null) L.push("1년 기본공제에서 남은 몫 " + won(R.left) + " · 어림 세금 " + won(R.tax));
    if (C) { L.push("비용까지 빼면: " + gain(C.net) + " (매매수수료 " + won(C.fee) + " · 환전 비용 " + won(C.ex) + ")"); if (C.tax != null) L.push("수수료를 뺀 차익으로 어림 세금 " + won(C.tax) + " · 비용과 세금까지 빼면 " + gain(C.real)); }
    if (R.by.length > 1) L.push("종목별" + (C ? "(비용을 빼기 전)" : "") + ": " + R.by.map(x => x.sym + " " + gain(x.won)).join(", "));
    if (o.after) {
      const S = slgAfterSum(R.L.map(x => o.after[x.id] || { why: "none" }));
      if (S.n) L.push("팔고 난 뒤 지금까지: 판 가격보다 높음 " + S.up + "건 · 낮음 " + S.down + "건 · 팔지 않고 그대로 뒀을 때와의 차이 " + usd(S.usd) + (S.miss ? " (판 뒤 가격이 없는 " + S.miss + "건은 뺌)" : ""));
      else L.push("팔고 난 뒤 지금까지: 판 날 뒤의 가격이 없어 셈하지 못함");
      const W = slgVsSum(R.L.map(x => (o.after[x.id] || {}).vs));
      if (W.n) L.push("같은 기간 " + vb + " " + jo("과", "와") + " 견주면(" + W.n + "건, " + (W.end[0] === W.end[1] ? "" : W.end[0] + " ~ ") + W.end[1] + " 종가까지): 그대로 뒀다면 " + usd(W.ownUsd) + " (" + pct(W.own) + ") · 판 날 그 돈으로 " + vb + " " + jo("을", "를") + " 샀다면 " + usd(W.baseUsd) + " (" + pct(W.base) + ") · " + vb + " 보다 높음 " + W.up + "건 · 낮음 " + W.down + "건" + (W.few ? " · 20거래일이 안 된 " + W.few + "건은 며칠의 우연으로도 크게 바뀜" : ""));
    }
    R.L.forEach(x => {
      const k = C && C.by[x.id]; L.push("- " + x.d + (x.t ? " 결제(미국 " + x.t + "에 팜)" : "") + " " + x.sym + " " + x.q.toLocaleString("en-US", { maximumFractionDigits: 6 }) + "주 · $" + nf(x.b, 2, 4) + " → $" + nf(x.s, 2, 4) + " · " + usd(x.usd) + " (" + pct(x.pct) + ")" + (x.won == null ? " · 환율 없음" : " · " + gain(x.won) + " · 환율 " + (x.guess ? "살 때 모름" : nf(x.bf, 0, 2)) + " → " + nf(x.sf, 0, 2)) + (k ? " · 비용까지 빼면 " + gain(k.net) : ""));
      const A = o.after && o.after[x.id];
      if (A) L.push("  판 뒤: " + (A.why ? slxBasis(A) : slxBasis(A) + " $" + nf(A.px, 2, 4) + ", 판 가격보다 " + pct(A.pct) + " (" + usd(A.usd) + ")" + (A.days > 1 ? " · 그동안 종가 $" + nf(A.lo.c, 2, 4) + "(" + A.lo.d + ") ~ $" + nf(A.hi.c, 2, 4) + "(" + A.hi.d + "), " + A.days + "거래일" : "") + (A.k !== 1 ? " · 판 뒤 주식 분할을 반영해 $" + nf(A.s, 2, 4) + ", " + A.q.toLocaleString("en-US", { maximumFractionDigits: 6 }) + "주로 바꿔 견줌" : "")));
      const W = A && A.vs; if (W && !W.why) L.push("  같은 기간(" + W.end + " 종가까지): 이 종목 " + pct(W.own) + " · " + vb + " " + pct(W.base) + " (차이 " + pct(W.diff) + "p)");
    });
  });
  const noFx = V.reduce((s, y) => s + y.R.noFx, 0), guess = V.reduce((s, y) => s + y.R.guess, 0); L.push("");
  if (noFx) L.push("환율을 모르는 " + noFx + "건은 원화 합계와 세금에서 뺐습니다.");
  if (guess) L.push("살 때 환율을 적지 않은 " + guess + "건은 판 날 환율로 셈했습니다. 실제 세금은 살 때와 팔 때 환율을 따로 씁니다.");
  if (o.after) L.push("\"판 뒤\"의 차이가 +이면 그대로 뒀을 때 평가 금액이 더 크고, \u2212이면 판 금액이 더 큽니다. 지나고 나서 본 값이며 앞으로의 움직임을 뜻하지 않습니다. 배당, 환율, 세금, 비용, 판 돈을 다시 쓴 결과는 넣지 않았습니다. " + vb + (o.baseName && vb !== "QQQ" ? "(" + o.baseName + ") " : " ") + jo("은", "는") + " 판 날 종가부터 셈했습니다." + (vb === "QQQ" ? "" : " 지나고 나서 많이 오른 종목을 골라 견주면 판 것은 늘 아쉬워 보입니다." + (o.lev ? " " + vb + " " + jo("은", "는") + " 하루 등락의 " + o.lev + "배를 좇는 레버리지 ETF 라 흔들림이 훨씬 큽니다." : "")));
  if (o.cost && o.rates) L.push("비용은 지금 적어 둔 비율(살 때 " + r4(o.rates.b) + " · 팔 때 " + r4(o.rates.f) + " · 환전 " + r4(o.rates.s) + ")을 모든 기록에 똑같이 쓴 어림값입니다.");
  else L.push("수수료와 환전 비용은 빼지 않았습니다.");
  L.push("직접 적은 숫자로 셈만 한 어림값이며 세무 자문이 아닙니다. 신고에는 증권사가 주는 양도소득 자료를 쓰세요." + (o.T ? " 세율 " + Math.round(o.T.rate * 1000) / 10 + "% · 공제 " + won(o.T.free) + "은 어느 해든 지금 값입니다." : "") + " 해는 적은 날짜로 나눴습니다(세금은 결제되는 날의 해). 배당과 국내주식 손익은 넣지 않았습니다.",
    "환율 출처: 적어 넣은 값(산 기록의 평균 환율로 채운 것 포함), 비운 것은 data/usdkrw.json 의 그날 종가(쉬는 날은 앞의 날).", "본 데이터는 실시간이 아닐 수 있으며, 투자 판단을 위한 매수·매도 추천이 아닙니다.");
  return L.join("\n");
}
// 2027-01-02 03:31 개발 작업: "앱으로 보내기"(휴대폰 공유 창). 공유 창 제목 — "내 판 기록" · 해 · 건수.
// 예: "내 판 기록 · 2026년 · 5건" / "내 판 기록 · 모든 해(2025~2026년) · 8건" / 한 해만 있으면 "모든 해(2026년)" / 0 이나 숫자 아님은 그 칸 빠짐
function slxShareTitle(span, year, years, n) {
  const yr = v => v != null && String(v).trim() !== "" && Number.isFinite(+v) && +v > 0 ? Math.floor(+v) : null, k = Number.isFinite(n) && n > 0 ? Math.floor(n) : 0, parts = ["내 판 기록"];
  if (span === "all") { const ys = (Array.isArray(years) ? years : []).map(yr).filter(v => v != null).sort((a, b) => a - b); parts.push(!ys.length ? "모든 해" : "모든 해(" + (ys[0] === ys[ys.length - 1] ? ys[0] : ys[0] + "~" + ys[ys.length - 1]) + "년)"); }
  else if (yr(year) != null) parts.push(yr(year) + "년");
  if (k) parts.push(k + "건");
  return parts.join(" · ");
}
// 공유 결과: err 없으면 "ok" · AbortError(공유 창 닫음) "cancel" · 그 밖(막힌 곳 · 공유 기능 없음) "copy". buyexport.js bxpShareOutcome 과 같은 규칙(그 파일이 없어도 돌게 따로 둠)
function slxShareOutcome(err) {
  if (err == null) return "ok";
  const n = typeof err === "string" ? err : err && err.name;
  return n === "AbortError" ? "cancel" : "copy";
}
if (typeof module !== "undefined") module.exports = { SLX_FMTS, SLX_HEAD, SLX_COST, SLX_AFTER, slxVsHead, slxBasis, slxText, slxShareTitle, slxShareOutcome };

let slxPaint = () => {};
if (typeof document !== "undefined") (() => {
  const mk = (tag, id, cls, text) => { const e = document.createElement(tag); if (id) e.id = id; if (cls) e.className = cls; if (text != null) e.textContent = text; if (tag === "button") e.type = "button"; return e; };
  const css = mk("style"); css.textContent = "#slxBox>.wbtn{align-self:flex-start}#slxBox .seg button{min-height:40px}#slxBox .slxa{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px}#slxBox .wxpanel{background:var(--bg)}#slxBox textarea{overflow-wrap:anywhere}#slxBox #slxLive{display:flex;align-items:center;gap:8px;min-height:44px;font-size:13px;cursor:pointer}#slxBox #slxLive input{width:20px;height:20px;min-height:0;margin:0;padding:0;flex:0 0 auto;accent-color:var(--ma20)}"; document.head.appendChild(css);
  const SHUT = "판 기록 내보내기 ▾", box = mk("section", "slxBox", "wxbox"), btn = mk("button", "slxBtn", "wbtn", SHUT), panel = mk("div", "slxPanel", "wxpanel");
  box.setAttribute("aria-label", "판 기록 내보내기"); box.hidden = true; panel.hidden = true; btn.setAttribute("aria-expanded", "false"); btn.setAttribute("aria-controls", "slxPanel");
  let fmt = "text", span = "year", live = false, D = null, at = 0, N = 0, NY = [];   // N · NY: 글상자에 든 판 기록 건수 · 기록이 있는 해(공유 창 제목용)
  const say = mk("span", "slxState", "wqstate"); say.setAttribute("role", "status");
  const seg = (label, opts, get, put) => { const g = mk("div", "", "seg"); g.setAttribute("role", "group"); g.setAttribute("aria-label", label);
    opts.forEach(([v, w]) => { const b = mk("button", "", "", w); b.dataset.slx = v; b.setAttribute("aria-pressed", String(v === get())); b.addEventListener("click", () => { put(v); [...g.children].forEach(c => c.setAttribute("aria-pressed", String(c === b))); at = Date.now(); fill(); }); g.appendChild(b); }); return g; };
  const spans = seg("어느 해", [["year", "고른 해"], ["all", "모든 해"]], () => span, v => { span = v; }), yb = spans.firstChild;
  const ta = mk("textarea", "slxText"); ta.readOnly = true; ta.rows = 9; ta.spellcheck = false; ta.setAttribute("aria-label", "내보낼 글");
  const acts = mk("div", "", "slxa"), copy = mk("button", "slxCopy", "wbtn on", "복사"), share = mk("button", "slxShare", "wbtn", "앱으로 보내기"), note = mk("p", "slxNote", "wqnote");
  const lb = mk("label", "slxLive"), chk = mk("input"); chk.type = "checkbox"; lb.append(chk, mk("span", "", "", "팔고 난 뒤 지금까지도 넣기"));
  chk.addEventListener("change", () => { live = chk.checked; at = Date.now(); fill(); });
  share.hidden = typeof navigator === "undefined" || typeof navigator.share !== "function";   // 공유 기능이 없는 브라우저(대개 PC)에서는 숨김
  acts.append(copy, share, say); panel.append(seg("형식", SLX_FMTS, () => fmt, v => { fmt = v; }), spans, lb, ta, acts, note); box.append(btn, panel);

  function fill() {
    if (panel.hidden || !D) return;
    const typed = {}; D.rows.forEach(x => { if (x.sf) typed[x.id] = 1; });
    const years = span === "all" ? D.years : [D.year], c = D.F && !D.F.none && !D.F.bad ? D.F.c : null;
    const Y = years.map(year => { const R = slgCalc(D.rows, year, D.fxOn, D.T); R.L.forEach(x => { x.sfTyped = !!typed[x.id]; }); return { year, R, C: c && R.noFx < R.n ? slgCost(R.L, c, D.T) : null }; });
    lb.hidden = !D.after; let AF = null; if (live && D.after) { AF = {}; Y.forEach(y => y.R.L.forEach(x => { AF[x.id] = D.after(x); })); }
    const t = slxText(Y, { fmt, cost: !!c, rates: c, T: D.T, now: at, after: AF, base: D.base, baseName: D.baseName, lev: D.base && D.base !== "QQQ" && typeof bvsLev === "function" ? bvsLev(D.baseName) : 0 }), n = Y.reduce((s, y) => s + y.R.n, 0);
    if (ta.value !== t) { ta.value = t; ta.scrollTop = 0; say.textContent = ""; }
    ta.style.whiteSpace = fmt === "csv" ? "pre" : "pre-wrap"; ta.hidden = !t; copy.disabled = !t; share.disabled = !t; N = n; NY = Y.filter(y => y.R.n > 0).map(y => y.year);
    note.textContent = !t ? D.year + "년에 판 기록이 없습니다. 다른 해나 \"모든 해\"를 골라 보세요."
      : n + "건 · " + (fmt === "csv" ? "표 프로그램에 붙여 넣을 때. 한 줄에 한 건, 없는 값은 빈칸" : "해마다 합계와 한 건씩을 적은 글") + (c ? " · 비용까지 뺀 값도 들어감" : " · 위 \"비용까지 빼 보기\"를 켜면 비용을 뺀 값도 들어감") + (AF ? " · 판 뒤 지금까지의 차이도 들어감" : "") + ". 되살리기용이 아니니 휴대폰을 바꿀 때는 아래 \"적어 둔 값 백업\"을 쓰세요.";
  }
  // d = {rows, year, years, fxOn, T, F, after: 기록 → slgAfter 결과, base · baseName: 견줄 종목} 또는 null
  slxPaint = (parent, next, d) => {
    if (box.parentNode !== parent) parent.insertBefore(box, next);
    D = d; box.hidden = !d; if (!d) return; yb.textContent = d.year + "년"; at = Date.now(); fill();
  };
  btn.addEventListener("click", () => { panel.hidden = !panel.hidden; btn.setAttribute("aria-expanded", String(!panel.hidden)); btn.textContent = panel.hidden ? SHUT : "판 기록 내보내기 접기 ▴"; say.textContent = ""; at = Date.now(); fill(); });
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
  // 앱으로 보내기(2027-01-02 03:31): 글상자와 같은 글(고른 형식 · 해 · 판 뒤 넣기 그대로)을 휴대폰 공유 창으로. 닫으면 취소 알림만, 막히면 같은 글을 대신 복사
  share.addEventListener("click", async () => {
    const t = ta.value; if (!t) { say.textContent = "보낼 글이 없습니다."; say.className = "wqstate warn"; return; }
    let err = null;
    try { if (typeof navigator.share !== "function") throw new Error("no share"); await navigator.share({ title: slxShareTitle(span, D ? D.year : null, NY, N), text: t }); } catch (x) { err = x || new Error("share failed"); }
    const r = slxShareOutcome(err);
    if (r === "ok") { say.textContent = "공유 창으로 보냈습니다(고른 앱에서 확인해 주세요)."; say.className = "wqstate ok"; return; }
    if (r === "cancel") { say.textContent = "보내기를 취소했습니다."; say.className = "wqstate"; return; }
    const ok = await copyText(t);
    say.textContent = ok ? "이 화면에서는 앱으로 보내기가 막혀 대신 복사했습니다. 붙여 넣으면 됩니다." : "앱으로 보내기와 자동 복사가 모두 막혔습니다. 글상자를 길게 눌러 ‘전체 선택 → 복사’ 해 주세요."; say.className = "wqstate " + (ok ? "ok" : "warn");
  });
})();
