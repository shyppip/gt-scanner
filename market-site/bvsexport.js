// bvsexport.js — 관심종목 탭 "같은 돈으로 … 샀다면" 카드 안 "비교 내보내기" (2026-12-24 개발 작업). buyexport.js(산 기록 내보내기)와 같은 모양.
// buybench.js 의 bvsCalc 결과를 글 / 표(CSV)로 만들어 복사한다. "종목별 요약"은 합계와 종목마다의 손익, "날마다의 손익"은 그림의 두 선이다. 값은 화면의 것을 반올림만 했고 새 셈법 · 순위 · 추천은 없다. 저장하는 것도 없다.
// buybench.js 의 paint 가 카드를 새로 그릴 때마다 bxvPaint(놓을 자리, 다음 칸, 자료)를 부른다. 자료가 null 이면(접힘 · 견줄 기록 없음) 숨긴다. 고른 종목이 바뀌면 글도 따라간다.
// buybench.js 앞에 불러온다. 커넥터·db 를 부르지 않는다. 글자는 textContent · value 로만. bxvText · bxvMonths 는 node 로 테스트할 수 있다.
const BXV_FMTS = [["text", "글"], ["csv", "표(CSV)"]], BXV_SPANS = [["sym", "종목별 요약"], ["day", "날마다의 손익"]];
const BXV_SYM = ["ticker", "paid_usd", "my_received_usd", "my_left_value_usd", "my_gain_usd", "my_gain_pct", "bench", "bench_received_usd", "bench_left_value_usd", "bench_gain_usd", "bench_gain_pct", "diff_pct_point", "buy_count", "sell_count", "qty_left_split_adj", "as_of_us", "note"];
const BXV_DAY = ["date_us", "my_gain_usd", "bench", "bench_gain_usd", "diff_usd"];
// 날마다의 줄에서 달마다 마지막 거래일만(마지막 달은 셈이 끝난 날)
function bxvMonths(line) { return line.filter((x, i) => i === line.length - 1 || line[i + 1].d.slice(0, 7) !== x.d.slice(0, 7)); }
// d = {R: bvsCalc 결과(ok), base 견줄 종목, name 그 이름, josa 을/를, lev 레버리지 배수 또는 0, gone: [{sym, why 까닭 글}]}, o = {fmt, span, now}
function bxvText(d, o) {
  const { R, base } = d; if (!R || !R.ok) return "";
  const dec = (v, k) => +v.toFixed(k) + 0, pack = x => { const m = x.got + x.val - x.paid, b = x.bGot + x.bVal - x.paid; return { m, b, mp: m / x.paid * 100, bp: b / x.paid * 100 }; }, T = pack(R.sum), day = o.span === "day";
  const tot = k => R.list.reduce((s, x) => s + x[k], 0), odd = s => R.odd.filter(x => x.sym === s).map(x => x.d);
  if (o.fmt === "csv") {
    const row = (sym, x, n, m, q, note) => { const g = pack(x); return [sym, dec(x.paid, 2), dec(x.got, 2), dec(x.val, 2), dec(g.m, 2), dec(g.mp, 2), base, dec(x.bGot, 2), dec(x.bVal, 2), dec(g.b, 2), dec(g.bp, 2), dec(g.mp - g.bp, 2), n, m, q, R.end, note]; };
    const out = day ? [BXV_DAY].concat(R.line.map(x => [x.d, dec(x.me, 2), base, dec(x.base, 2), dec(x.me - x.base, 2)]))
      : [BXV_SYM, row("합계", R.sum, tot("n"), tot("m"), null, R.late ? "기준일 뒤 기록 " + R.late + "건 뺌" : "")].concat(R.list.map(x => { const w = odd(x.sym); return row(x.sym, x, x.n, x.m, dec(x.qty, 6), w.length ? "산 가격이 그날 가격 범위를 벗어남: " + w.join(" ") : ""); }),
        d.gone.map(x => [x.sym].concat(BXV_SYM.slice(1, -1).map(() => null), "뺀 종목: " + x.why)));
    return out.map(a => a.map(watchCsvCell).join(",")).join("\n");
  }
  const p = n => String(n).padStart(2, "0"), t = new Date(o.now + 9 * 3600000), nf = (v, k) => Math.abs(v).toLocaleString("en-US", { minimumFractionDigits: k, maximumFractionDigits: k });
  const usd = v => "$" + nf(v, 2), gain = v => (Math.abs(v) < 0.005 ? "$0" : (v < 0 ? "-" : "+") + usd(v)), pct = (v, u) => (Math.abs(v) < 0.05 ? "0.0" : (v < 0 ? "-" : "+") + nf(v, 1)) + (u || "%");
  const L = ["같은 날 같은 돈으로 " + base + " " + (d.josa || "를") + " 샀다면" + (d.name ? " (" + d.name + ")" : ""), R.from + " ~ " + R.end + "(미국 날짜) 종가 기준 · " + t.getUTCFullYear() + "/" + (t.getUTCMonth() + 1) + "/" + t.getUTCDate() + " " + p(t.getUTCHours()) + ":" + p(t.getUTCMinutes()) + " 한국시간에 만듦", "",
    "산 돈 " + usd(R.sum.paid), "내 기록 " + pct(T.mp) + " (" + gain(T.m) + ")", base + " " + pct(T.bp) + " (" + gain(T.b) + ")", "차이 " + pct(T.mp - T.bp, "%p"), ""];
  if (day) { L.push("■ 달마다 마지막 거래일의 손익(내 기록 / " + base + ")"); bxvMonths(R.line).forEach(x => L.push("- " + x.d + " " + gain(x.me) + " / " + gain(x.base))); }
  else { L.push("■ 종목마다(내 기록 / " + base + " / 차이)"); R.list.forEach(x => { const g = pack(x); L.push("- " + x.sym + (x.qty > 0 ? "" : " (다 팖)") + " · 산 돈 " + usd(x.paid) + " · " + pct(g.mp) + " (" + gain(g.m) + ") / " + pct(g.bp) + " (" + gain(g.b) + ") / " + pct(g.mp - g.bp, "%p")); }); }
  L.push("");
  if (d.gone.length) L.push("뺀 종목: " + d.gone.map(x => x.sym + "(" + x.why + ")").join(", "));
  if (R.late) L.push(R.end + " 뒤의 기록 " + R.late + "건은 양쪽 모두에서 뺐습니다.");
  if (R.odd.length) L.push("산 가격이 그날 가격 범위를 벗어난 기록이 " + R.odd.length + "건 있습니다. 평균 단가 한 줄로 적었다면 이 견주기가 맞지 않습니다.");
  if (R.days < BXV_FEW) L.push("첫 산 날부터 " + R.days + "거래일밖에 지나지 않아 우연으로도 차이가 크게 바뀝니다.");
  if (d.lev) L.push(base + " 종목은 하루 등락의 " + d.lev + "배를 좇는 레버리지 ETF 라 흔들림이 훨씬 큽니다. 손익만으로 나란히 볼 수 없습니다.");
  if (base !== "QQQ") L.push("지나고 나서 많이 오른 종목을 골라 견주면 내 기록은 늘 못나 보입니다.");
  L.push("판 날에는 판 비율만큼 " + base + " 도 그날 종가에 판 것으로 놓았습니다. 저장 일봉(분할 조정)으로 셈했고 배당 · 수수료 · 세금 · 환율은 양쪽 모두 넣지 않았습니다.", "지난 기록일 뿐이며 앞으로 어느 쪽이 더 낫다는 뜻이 아닙니다.", "본 데이터는 실시간이 아닐 수 있으며, 투자 판단을 위한 매수·매도 추천이 아닙니다.");
  return L.join("\n");
}
const BXV_FEW = 20;   // buybench.js 의 BVS_FEW 와 같은 값
// 2027-01-02 03:50 개발 작업: "앱으로 보내기"(휴대폰 공유 창). 공유 창 제목 — "같은 돈으로 샀다면 비교" · 담을 것 · 표(CSV)면 그 표시.
// BXV_SPANS 에 없는 담을 것은 그 칸 빠짐. buyexport.js bxpShareTitle 과 같은 모양(그 파일이 없어도 돌게 따로 둠)
function bxvShareTitle(span, fmt) {
  const hit = BXV_SPANS.find(x => x[0] === span), parts = ["같은 돈으로 샀다면 비교"];
  if (hit) parts.push(hit[1]);
  if (fmt === "csv") parts.push("표(CSV)");
  return parts.join(" · ");
}
// 공유 결과: err 없으면 "ok" · AbortError(공유 창 닫음) "cancel" · 그 밖(막힌 곳 · 공유 기능 없음) "copy". buyexport.js bxpShareOutcome 과 같은 규칙
function bxvShareOutcome(err) {
  if (err == null) return "ok";
  const n = typeof err === "string" ? err : err && err.name;
  return n === "AbortError" ? "cancel" : "copy";
}
if (typeof module !== "undefined") module.exports = { BXV_FMTS, BXV_SPANS, BXV_SYM, BXV_DAY, BXV_FEW, bxvMonths, bxvText, bxvShareTitle, bxvShareOutcome };

let bxvPaint = () => {};
if (typeof document !== "undefined") (() => {
  const mk = (tag, id, cls, text) => { const e = document.createElement(tag); if (id) e.id = id; if (cls) e.className = cls; if (text != null) e.textContent = text; if (tag === "button") e.type = "button"; return e; };
  const css = mk("style"); css.textContent = "#bxvBox>.wbtn{align-self:flex-start}#bxvBox .seg button{min-height:40px}#bxvBox .bxva{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px}#bxvBox .wxpanel{background:var(--bg)}#bxvBox textarea{overflow-wrap:anywhere}"; document.head.appendChild(css);
  const SHUT = "비교 내보내기 ▾", box = mk("section", "bxvBox", "wxbox"), btn = mk("button", "bxvBtn", "wbtn", SHUT), panel = mk("div", "bxvPanel", "wxpanel");
  box.setAttribute("aria-label", "비교 내보내기"); box.hidden = true; panel.hidden = true; btn.setAttribute("aria-expanded", "false"); btn.setAttribute("aria-controls", "bxvPanel");
  let fmt = "text", span = "sym", D = null, at = 0;
  const say = mk("span", "bxvState", "wqstate"); say.setAttribute("role", "status");
  const seg = (label, opts, get, put) => { const g = mk("div", "", "seg"); g.setAttribute("role", "group"); g.setAttribute("aria-label", label);
    opts.forEach(([v, w]) => { const b = mk("button", "", "", w); b.dataset.bxv = v; b.setAttribute("aria-pressed", String(v === get())); b.addEventListener("click", () => { put(v); [...g.children].forEach(c => c.setAttribute("aria-pressed", String(c === b))); at = Date.now(); fill(); }); g.appendChild(b); }); return g; };
  const ta = mk("textarea", "bxvText"); ta.readOnly = true; ta.rows = 9; ta.spellcheck = false; ta.setAttribute("aria-label", "내보낼 글");
  const acts = mk("div", "", "bxva"), copy = mk("button", "bxvCopy", "wbtn on", "복사"), share = mk("button", "bxvShare", "wbtn", "앱으로 보내기"), note = mk("p", "bxvNote", "wqnote");
  share.hidden = typeof navigator === "undefined" || typeof navigator.share !== "function";   // 공유 기능이 없는 브라우저(대개 PC)에서는 숨김
  acts.append(copy, share, say); panel.append(seg("형식", BXV_FMTS, () => fmt, v => { fmt = v; }), seg("담을 것", BXV_SPANS, () => span, v => { span = v; }), ta, acts, note); box.append(btn, panel);

  function fill() {
    if (panel.hidden || !D) return;
    const t = bxvText(D, { fmt, span, now: at }), day = span === "day";
    if (ta.value !== t) { ta.value = t; ta.scrollTop = 0; say.textContent = ""; }
    ta.style.whiteSpace = fmt === "csv" ? "pre" : "pre-wrap"; copy.disabled = !t; share.disabled = !t;
    note.textContent = (fmt === "csv" ? "표 프로그램에 붙여 넣을 때. 한 줄에 " + (day ? "하루(거래일 전부)" : "한 종목, 첫 줄은 합계") : day ? "달마다 마지막 거래일의 손익만 적은 글. 날마다의 값은 표(CSV)에 있습니다" : "합계와 종목마다의 차이를 적은 글") + ". 위에서 고른 견줄 종목 기준이며, 내가 산 돈이 그대로 들어가니 다른 사람에게 보낼 때 확인하세요.";
  }
  bxvPaint = (parent, next, d) => {
    if (box.parentNode !== parent || next) parent.insertBefore(box, next);
    D = d; box.hidden = !d; if (!d) return; at = Date.now(); fill();
  };
  btn.addEventListener("click", () => { panel.hidden = !panel.hidden; btn.setAttribute("aria-expanded", String(!panel.hidden)); btn.textContent = panel.hidden ? SHUT : "비교 내보내기 접기 ▴"; say.textContent = ""; at = Date.now(); fill(); });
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
    try { if (typeof navigator.share !== "function") throw new Error("no share"); await navigator.share({ title: bxvShareTitle(span, fmt), text: t }); } catch (x) { err = x || new Error("share failed"); }
    const r = bxvShareOutcome(err);
    if (r === "ok") { say.textContent = "공유 창으로 보냈습니다(고른 앱에서 확인해 주세요)."; say.className = "wqstate ok"; return; }
    if (r === "cancel") { say.textContent = "보내기를 취소했습니다."; say.className = "wqstate"; return; }
    const ok = await copyText(t);
    say.textContent = ok ? "이 화면에서는 앱으로 보내기가 막혀 대신 복사했습니다. 붙여 넣으면 됩니다." : "앱으로 보내기와 자동 복사가 모두 막혔습니다. 글상자를 길게 눌러 ‘전체 선택 → 복사’ 해 주세요."; say.className = "wqstate " + (ok ? "ok" : "warn");
  });
})();
