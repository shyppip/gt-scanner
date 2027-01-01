// buyexport.js — 관심종목 탭 "산 기록 · 평균 단가" 카드 안 "산 기록 내보내기" (2026-12-24 개발 작업). sellexport.js(판 기록 내보내기)의 짝.
// 적어 둔 산 기록을 글 / 표(CSV)로 만들어 복사한다. "산 것 하나씩"은 적은 그대로와 분할을 반영한 값, "종목별 평균"은 buylog.js 의 bylCalc 결과를 반올림만 한 값이라 화면과 같아야 한다. 새 셈법 · 추천은 없고 저장하는 것도 없다.
// buylog.js 의 paint 가 바뀔 때마다 bxpPaint(놓을 자리, 다음 칸, 자료)를 부른다. 자료가 null 이면(기록 없음 · 환율 기다리는 중) 숨긴다.
// 지금 가격과의 차이는 때마다 바뀌는 값이라 처음에는 넣지 않는다. 2026-12-24 12:0x: "지금 가격으로 본 손익 · 본전도 넣기"를 켜면(기억하지 않음) 글과 표 끝에 더한다. 끄면 예전과 글자까지 같다.
// buylog.js 앞에 불러온다. 커넥터·db 를 부르지 않는다. 글자는 textContent · value 로만. bxpText 는 node 로 테스트할 수 있다.
const BXP_FMTS = [["text", "글"], ["csv", "표(CSV)"]], BXP_SPANS = [["each", "산 것 하나씩"], ["sym", "종목별 평균만"]];
const BXP_HEAD = ["date_us", "ticker", "qty", "price_usd", "amount_usd", "fx", "fx_basis", "amount_krw", "split_ratio_after", "qty_split_adj", "price_split_adj", "split_check", "qty_left_split_adj", "left_basis"];
const BXP_SYM = ["ticker", "qty_left", "avg_price_usd", "cost_left_usd", "avg_buy_fx", "cost_left_krw", "buy_count", "qty_bought", "sell_count", "qty_sold", "qty_oversold", "note", "method"];
// 2026-12-24 06:0x: "산 것 하나씩" 표 끝에 남은 주 수(분할 반영)와 그 근거 두 칸. d.left(x) → bylEach 의 left(null 이면 정하지 못함, 빈칸). 되읽기(buyimport.js)는 칸 이름으로 찾으므로 그대로 된다
// 지금 가격으로 본 값의 표 칸(켰을 때만 끝에 붙는다). 앞의 칸 이름과 겹치지 않아야 되읽기(buyimport.js)가 그대로 된다
const BXP_NOW = ["now_price_usd", "now_price_basis", "gain_usd", "gain_krw", "net_gain_usd", "net_gain_krw", "even_price_usd", "even_krw_price_usd", "even_krw_fx", "now_fx", "now_fx_date", "cost_rates"];
// 한 줄(남은 q 주, 산 가격 p — 둘 다 분할 반영, f 살 때 환율 또는 null)을 지금 가격으로 본 값 → {c, name, g 손익, won 원화 손익, net 비용 뺀 손익, netWon, even 본전 가격, epx 원화 본전 주가, efx 원화 본전 환율} 또는 null. 셈은 buylog.js 의 것을 그대로 부른다
// N = {px(티커) → {px, name} 또는 null, fx [날짜, 원] 또는 null, z {b, f, s} 또는 null(비용 넣지 않음)}
function bxpNowOf(N, sym, q, p, f) {
  const c = N.px(sym); if (!c || !(c.px > 0) || !(q > 1e-7) || !(p > 0)) return null;
  const F = N.fx ? N.fx[1] : null, w = bylKrw(q, p, c.px, f, F), k = N.z ? bylCost(q, p, c.px, N.z, f, F) : null, e = bylEvenWon(q, p, c.px, N.z, f, F);
  return { c: c.px, name: c.name, g: q * (c.px - p), won: w ? w.won : null, net: k ? k.net : null, netWon: k ? k.won : null, even: k ? k.even : null, epx: e ? e.px : null, efx: e ? e.fx : null };
}
// 적어 둔 비율 → "살 때 0.25% · 팔 때 0.25% · 환전 1%"
function bxpRates(z) { const t = v => +v.toFixed(4) + "%"; return "살 때 " + t(z.b) + " · 팔 때 " + t(z.f) + " · 환전 " + t(z.s); }
// d = {rows: bylClean 결과, R: bylCalc 결과, split(x) → 산 날 뒤 분할 비율의 곱, unk(x) → 분할 여부를 알 수 없는 기록인지, fxOn(날짜) → 저장 환율 또는 null, how? "fifo" 면 먼저 산 것부터 뺀 셈, now? 지금 가격 자료(위 N)}, o = {fmt, span, now, live 지금 가격으로 본 값도 넣을지}
function bxpText(d, o) {
  const { rows, R } = d; if (!rows.length) return "";
  const dec = (v, k) => (v == null || !isFinite(v) ? null : +v.toFixed(k) + 0), int = v => (v == null || !isFinite(v) ? null : Math.round(v) + 0), each = o.span !== "sym", fifo = d.how === "fifo", N = o.live && d.now ? d.now : null;
  const tail = (sym, q, p, f) => { if (!N) return []; const k = bxpNowOf(N, sym, q, p, f); return !k ? BXP_NOW.map(() => null) : [dec(k.c, 4), k.name, dec(k.g, 2), int(k.won), dec(k.net, 2), int(k.netWon), dec(k.even, 4), dec(k.epx, 4), dec(k.efx, 2), N.fx ? dec(N.fx[1], 2) : null, N.fx ? N.fx[0] : null, N.z ? bxpRates(N.z) : "넣지 않음"]; };
  const left = x => { const v = d.left ? d.left(x) : null, r = R.find(y => y.sym === x.sym) || {}; return [dec(v, 6), v == null ? (r.over ? "판 주 수가 더 많아 셈 안 함" : "이동평균은 정하지 않음") : !r.m ? "판 것 없음" : fifo ? "먼저 산 것부터" : "모두 팖"]; };
  const why = r => [r.over ? "판 주 수가 산 것보다 많음" : "", r.k ? "주식 분할 반영" : "", r.early ? "첫 산 날보다 앞선 판 기록 " + r.early + "건 안 씀" : "", r.noFx ? "환율 모르는 산 기록 " + r.noFx + "건" : ""].filter(Boolean).join("; ");
  if (o.fmt === "csv") {
    const out = each ? [N ? BXP_HEAD.concat(BXP_NOW) : BXP_HEAD].concat(rows.map(x => {
      const f = x.f || d.fxOn(x.d) || null, k = d.split(x);
      return [x.d, x.sym, x.q, x.p, dec(x.q * x.p, 2), dec(f, 2), x.f ? "적어 넣음" : f ? "저장된 종가" : "없음", f ? int(x.q * x.p * f) : null, dec(k, 6), dec(x.q * k, 6), dec(x.p / k, 6), k === 1 && d.unk(x) ? "분할 여부 모름" : "확인됨"].concat(left(x), tail(x.sym, d.left ? d.left(x) : null, x.p / k, f));
    })) : [N ? BXP_SYM.concat(BXP_NOW) : BXP_SYM].concat(R.map(r => {
      const ok = r.qty > 0; return [r.sym, dec(r.qty, 6), ok ? dec(r.avg, 6) : null, ok ? dec(r.qty * r.avg, 2) : null, ok ? dec(r.fx, 2) : null, ok && r.fx ? int(r.qty * r.avg * r.fx) : null, r.n, dec(r.bought, 6), r.m, dec(r.sold, 6), dec(r.over, 6), why(r), fifo ? "먼저 산 것부터" : "이동평균"].concat(tail(r.sym, ok && !r.over ? r.qty : 0, r.avg, r.fx));
    }));
    return out.map(a => a.map(watchCsvCell).join(",")).join("\n");
  }
  const p = n => String(n).padStart(2, "0"), t = new Date(o.now + 9 * 3600000), nf = (v, a, z) => v.toLocaleString("en-US", { minimumFractionDigits: a, maximumFractionDigits: z });
  const sh = v => nf(v, 0, 6) + "주", usd = v => "$" + nf(v, 2, 4), sum = v => "$" + nf(v, 2, 2), won = v => nf(Math.round(v), 0, 0) + "원", rate = v => nf(v, 0, 2) + "원";
  const L = ["산 기록 · 평균 단가", "산 것 " + rows.length + "건 · " + R.length + "종목 · " + t.getUTCFullYear() + "/" + (t.getUTCMonth() + 1) + "/" + t.getUTCDate() + " " + p(t.getUTCHours()) + ":" + p(t.getUTCMinutes()) + " 한국시간에 만듦"];
  let stored = 0, none = 0, unk = 0;
  const sg = v => (Math.abs(v) < 0.005 ? "" : v < 0 ? "\u2212" : "+") + "$" + nf(Math.abs(v), 2, 2), sw = v => { const n = Math.round(v); return (!n ? "" : n < 0 ? "\u2212" : "+") + nf(Math.abs(n), 0, 0) + "원"; };
  // 지금 가격으로 본 한 줄. 본전 가격은 비용을 넣을 때만, 원화 본전은 살 때 환율을 알 때만
  const nowLine = k => "손익 " + sg(k.g) + (k.won != null ? "(원화 " + sw(k.won) + ")" : "") + (k.net != null ? " · 비용 빼면 " + sg(k.net) + (k.netWon != null ? "(원화 " + sw(k.netWon) + ")" : "") + " · 본전 가격 " + sum(k.even) : "") + (k.epx != null ? " · 원화 본전 주가 " + sum(k.epx) + " 또는 환율 " + rate(k.efx) : "");
  const S = { n: 0, g: 0, wn: 0, won: 0, net: 0, netWon: 0, miss: [] };
  if (N) {
    R.forEach(r => { if (!(r.qty > 0) || r.over) { if (r.over) S.miss.push(r.sym); return; } const k = bxpNowOf(N, r.sym, r.qty, r.avg, r.fx); if (!k) { S.miss.push(r.sym); return; } S.n++; S.g += k.g; S.net += k.net || 0; if (k.won != null) { S.wn++; S.won += k.won; S.netWon += k.netWon || 0; } });
    if (S.n) { const w = v => (S.wn ? "(원화 " + sw(v) + (S.wn < S.n ? ", 환율을 아는 " + S.wn + "종목만" : "") + ")" : ""); L.push("지금 가격으로 보면 " + S.n + "종목 합쳐서 손익 " + sg(S.g) + w(S.won) + (N.z ? " · 비용 빼면 " + sg(S.net) + w(S.netWon) : "")); }
    if (S.miss.length) L.push("지금 가격으로 셈하지 못한 종목: " + S.miss.join(", "));
  }
  R.forEach(r => {
    L.push("", "■ " + r.sym + " · " + (r.qty > 0 ? sh(r.qty) + " 남음 · 평균 " + usd(r.avg) : "남은 주식 없음"));
    if (r.qty > 0) L.push("남은 것의 산 돈 " + sum(r.qty * r.avg) + (r.fx ? " · " + won(r.qty * r.avg * r.fx) + " · 살 때 평균 환율 " + rate(r.fx) : " · 환율을 모르는 기록이 있어 원화는 셈하지 못함"));
    const kr = N && r.qty > 0 && !r.over ? bxpNowOf(N, r.sym, r.qty, r.avg, r.fx) : null; if (kr) L.push(kr.name + " " + usd(kr.c) + "로 보면 " + nowLine(kr));
    L.push("산 것 " + r.n + "건 " + sh(r.bought) + (r.m ? " · 판 것 " + r.m + "건 " + sh(r.sold) + "를 뺌" : ""));
    if (r.k) L.push("그 뒤의 주식 분할을 반영함(가격은 나누고 주 수는 곱함)");
    if (r.over) L.push("주의: 판 주 수가 산 것보다 " + sh(r.over) + " 많습니다. 빠진 산 기록이 있는지 확인해 주세요.");
    if (r.early) L.push("첫 산 날보다 앞선 판 기록 " + r.early + "건은 쓰지 않음");
    rows.filter(x => x.sym === r.sym).forEach(x => {
      const f = x.f || d.fxOn(x.d) || null, k = d.split(x), u = k === 1 && d.unk(x); if (!f) none++; else if (!x.f) stored++; if (u) unk++; if (!each) return;
      L.push("- " + x.d + " " + sh(x.q) + " · " + usd(x.p) + " · " + sum(x.q * x.p) + (f ? " · 환율 " + rate(f) + (x.f ? "" : "(저장된 값)") + " · " + won(x.q * x.p * f) : " · 환율 없음") + (k !== 1 ? " · 분할을 반영하면 " + sh(+(x.q * k).toFixed(6)) + " " + usd(x.p / k) : "") + (fifo && r.m && !r.over ? " · 남은 것 " + sh(+((r.lots.find(y => y.id === x.id) || { q: 0 }).q).toFixed(6)) : ""));
      const kx = N && !r.over && r.n > 1 ? bxpNowOf(N, x.sym, d.left ? d.left(x) : null, x.p / k, f) : null; if (kx) L.push("  지금 " + nowLine(kx));
    });
  });
  L.push("");
  if (stored) L.push("환율을 비운 " + stored + "건은 data/usdkrw.json 의 그날 종가(쉬는 날은 앞의 날)를 썼습니다. 실제 환전 환율과 다릅니다.");
  if (none) L.push("환율을 모르는 기록이 " + none + "건 있습니다.");
  if (unk) L.push("산 날 뒤의 주식 분할 여부를 저장된 자료로 알 수 없는 기록이 " + unk + "건 있습니다.");
  if (N && S.n) L.push("지금 가격으로 본 값은 종목마다 적은 가격" + (N.fx ? "과 저장된 " + N.fx[0] + " 환율 " + rate(N.fx[1]) + "으로" : "으로") + " 남은 것을 모두 판다고 놓은 셈이며 세금은 빼지 않았습니다. " + (N.z ? "비용은 " + bxpRates(N.z) + "를 모든 기록에 똑같이 썼습니다." : "수수료와 환전 비용은 넣지 않았습니다.") + " 본전은 비용이나 낸 원화를 되찾는 값이며 목표가나 예측이 아닙니다.");
  L.push((fifo ? "평균 단가는 판 주 수를 먼저 산 것부터 빼고 남은 것만으로 셈했습니다. 증권사가 이동평균으로 셈하면" : "평균 단가는 이동평균(팔면 평균 단가는 그대로 두고 주 수만 줄임)으로 셈했습니다. 증권사가 먼저 산 것부터 판 것으로 치면") + " 값이 다를 수 있습니다. " + (N && N.z ? "평균 단가에는 수수료와 배당을 넣지 않았습니다." : "수수료와 배당은 넣지 않았습니다."),
    "직접 적은 숫자로 셈만 한 값이며 세무 자문이 아닙니다. 산 날은 미국 날짜입니다.", "본 데이터는 실시간이 아닐 수 있으며, 투자 판단을 위한 매수·매도 추천이 아닙니다.");
  return L.join("\n");
}
// 2027-01-02 03:31 개발 작업: "앱으로 보내기"(휴대폰 공유 창). 공유 창 제목 — "내 산 기록" · 담을 것 · 건수 · 종목 수.
// 예: "내 산 기록 · 산 것 하나씩 · 12건 · 3종목" / "내 산 기록 · 종목별 평균 · 3종목" / 0 이나 숫자 아님은 그 칸 빠짐
function bxpShareTitle(span, nRows, nSym) {
  const k = v => Number.isFinite(v) && v > 0 ? Math.floor(v) : 0, r = k(nRows), m = k(nSym), parts = ["내 산 기록", span === "sym" ? "종목별 평균" : "산 것 하나씩"];
  if (r && span !== "sym") parts.push(r + "건");
  if (m) parts.push(m + "종목");
  return parts.join(" · ");
}
// 공유 결과: err 없으면 "ok" · AbortError(공유 창 닫음) "cancel" · 그 밖(막힌 곳 · 공유 기능 없음) "copy". etfexport.js etfxShareOutcome 과 같은 규칙(그 파일이 없어도 돌게 따로 둠)
function bxpShareOutcome(err) {
  if (err == null) return "ok";
  const n = typeof err === "string" ? err : err && err.name;
  return n === "AbortError" ? "cancel" : "copy";
}
if (typeof module !== "undefined") module.exports = { BXP_FMTS, BXP_SPANS, BXP_HEAD, BXP_SYM, BXP_NOW, bxpNowOf, bxpRates, bxpText, bxpShareTitle, bxpShareOutcome };

let bxpPaint = () => {};
if (typeof document !== "undefined") (() => {
  const mk = (tag, id, cls, text) => { const e = document.createElement(tag); if (id) e.id = id; if (cls) e.className = cls; if (text != null) e.textContent = text; if (tag === "button") e.type = "button"; return e; };
  const css = mk("style"); css.textContent = "#bxpBox>.wbtn{align-self:flex-start}#bxpBox .seg button{min-height:40px}#bxpBox .bxpa{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px}#bxpBox .wxpanel{background:var(--bg)}#bxpBox textarea{overflow-wrap:anywhere}"; document.head.appendChild(css);
  const SHUT = "산 기록 내보내기 ▾", box = mk("section", "bxpBox", "wxbox"), btn = mk("button", "bxpBtn", "wbtn", SHUT), panel = mk("div", "bxpPanel", "wxpanel");
  box.setAttribute("aria-label", "산 기록 내보내기"); box.hidden = true; panel.hidden = true; btn.setAttribute("aria-expanded", "false"); btn.setAttribute("aria-controls", "bxpPanel");
  let fmt = "text", span = "each", live = false, D = null, at = 0;
  const say = mk("span", "bxpState", "wqstate"); say.setAttribute("role", "status");
  const seg = (label, opts, get, put) => { const g = mk("div", "", "seg"); g.setAttribute("role", "group"); g.setAttribute("aria-label", label);
    opts.forEach(([v, w]) => { const b = mk("button", "", "", w); b.dataset.bxp = v; b.setAttribute("aria-pressed", String(v === get())); b.addEventListener("click", () => { put(v); [...g.children].forEach(c => c.setAttribute("aria-pressed", String(c === b))); at = Date.now(); fill(); }); g.appendChild(b); }); return g; };
  const ta = mk("textarea", "bxpText"); ta.readOnly = true; ta.rows = 9; ta.spellcheck = false; ta.setAttribute("aria-label", "내보낼 글");
  const acts = mk("div", "", "bxpa"), copy = mk("button", "bxpCopy", "wbtn on", "복사"), share = mk("button", "bxpShare", "wbtn", "앱으로 보내기"), note = mk("p", "bxpNote", "wqnote");
  const lb = mk("label", "bxpLive", "byfee"), chk = mk("input"); chk.type = "checkbox"; lb.append(chk, mk("span", "", "", "지금 가격으로 본 손익 · 본전도 넣기"));
  chk.addEventListener("change", () => { live = chk.checked; at = Date.now(); fill(); });
  share.hidden = typeof navigator === "undefined" || typeof navigator.share !== "function";   // 공유 기능이 없는 브라우저(대개 PC)에서는 숨김
  acts.append(copy, share, say); panel.append(seg("형식", BXP_FMTS, () => fmt, v => { fmt = v; }), seg("담을 것", BXP_SPANS, () => span, v => { span = v; }), lb, ta, acts, note); box.append(btn, panel);

  function fill() {
    if (panel.hidden || !D) return;
    lb.hidden = !D.now; const on = live && !!D.now, t = bxpText(D, { fmt, span, now: at, live: on }), each = span === "each";
    if (ta.value !== t) { ta.value = t; ta.scrollTop = 0; say.textContent = ""; }
    ta.style.whiteSpace = fmt === "csv" ? "pre" : "pre-wrap"; copy.disabled = !t; share.disabled = !t;
    note.textContent = (fmt === "csv" ? "표 프로그램에 붙여 넣을 때. 한 줄에 " + (each ? "산 것 한 건" : "한 종목") + ", 없는 값은 빈칸" : each ? "종목마다 평균 단가와 산 것 한 건씩을 적은 글" : "종목마다 평균 단가만 적은 글") + (on ? ". 남은 것을 지금 가격에 모두 판다고 놓은 손익을 더했고, 하나씩 나눌 수 없는 것은 빠집니다. " + (D.now.z ? "수수료와 환전 비용도 뺐습니다." : "비용까지 빼려면 아래 \"수수료 · 환전 비용까지 빼 보기\"를 켜고 비율을 적어 주세요.") : ". 지금 가격과의 차이는 빠집니다.") + " 되살리기용이 아니니 휴대폰을 바꿀 때는 아래 \"적어 둔 값 백업\"을 쓰세요.";
  }
  bxpPaint = (parent, next, d) => {
    if (box.parentNode !== parent) parent.insertBefore(box, next);
    D = d; box.hidden = !d; if (!d) return; at = Date.now(); fill();
  };
  btn.addEventListener("click", () => { panel.hidden = !panel.hidden; btn.setAttribute("aria-expanded", String(!panel.hidden)); btn.textContent = panel.hidden ? SHUT : "산 기록 내보내기 접기 ▴"; say.textContent = ""; at = Date.now(); fill(); });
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
  // 앱으로 보내기(2027-01-02 03:31): 글상자와 같은 글(고른 형식 · 담을 것 · 지금 가격 넣기 그대로)을 휴대폰 공유 창으로. 닫으면 취소 알림만, 막히면 같은 글을 대신 복사
  share.addEventListener("click", async () => {
    const t = ta.value; if (!t) { say.textContent = "보낼 글이 없습니다."; say.className = "wqstate warn"; return; }
    let err = null;
    try { if (typeof navigator.share !== "function") throw new Error("no share"); await navigator.share({ title: bxpShareTitle(span, D && D.rows ? D.rows.length : 0, D && D.R ? D.R.length : 0), text: t }); } catch (x) { err = x || new Error("share failed"); }
    const r = bxpShareOutcome(err);
    if (r === "ok") { say.textContent = "공유 창으로 보냈습니다(고른 앱에서 확인해 주세요)."; say.className = "wqstate ok"; return; }
    if (r === "cancel") { say.textContent = "보내기를 취소했습니다."; say.className = "wqstate"; return; }
    const ok = await copyText(t);
    say.textContent = ok ? "이 화면에서는 앱으로 보내기가 막혀 대신 복사했습니다. 붙여 넣으면 됩니다." : "앱으로 보내기와 자동 복사가 모두 막혔습니다. 글상자를 길게 눌러 ‘전체 선택 → 복사’ 해 주세요."; say.className = "wqstate " + (ok ? "ok" : "warn");
  });
})();
