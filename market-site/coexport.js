// coexport.js — 기업 정보(시장 탐색 "종목 정보") "재무" 칸의 "재무 표 내보내기" (2027-01-01 08:51 개발 작업, 후보 5 기업 재무 화면 · 로드맵 P 보강).
// 까닭: 재무 칸의 분기 · 연간 표는 화면에서만 볼 수 있어, 메모 · 표 프로그램(엑셀 · 구글 시트)에 옮기려면 숫자를 손으로 베껴야 했다.
//       비교 탭 "실적 · 주가 배수 표 내보내기"(cxpFin)는 관심종목 여러 개를 한 줄씩 견주는 표라, 한 회사의 분기 · 연간 흐름 전체는 들어 있지 않다.
// 하는 일: 재무 칸 표 바로 아래 안내 글(p.foot) 다음에 "재무 표 내보내기 ▾" 단추를 두고, 펼치면 형식(글 · 표 CSV) · 기간(분기 · 연간 · 둘 다)을 골라
//   그 회사의 SEC 재무 값(company.js 가 읽어 둔 CO.fin[티커] 그대로)을 글로 만들어 복사한다.
//   글: 화면과 같은 억 달러 · 희석 EPS · 이익률 · 1년 전 대비(company.js 의 finAmt · finDec · finEps · finPct · finMargin · finYoy · finWhen 을 그대로 씀).
//   CSV: 달러 원값(SEC 가 낸 숫자 그대로) · 이익률 · 1년 전 대비는 소수 둘째 자리, 계산 안 되는 칸은 빈칸, 비고 칸에 '연간 − 3개 분기로 계산' · 'EPS 기준 다름'.
//   새 계산은 이익률(같은 기간 영업이익 · 순이익 ÷ 매출)과 1년 전 대비(company.js finYoy)뿐이고, 전망 · 평가 · 추천은 없다. 저장하는 것도 없다.
// 화면에 붙이는 법: #xCoView 의 바로 아래 자식이 바뀌면(company.js 의 innerHTML 다시 그리기) 재무 표(table[aria-label="분기 재무" | "연간 재무"]) 다음 p.foot 뒤에 상자를 다시 넣는다.
//   cowide.js(넓은 화면 두 단)가 먼저 칸을 단 상자로 옮긴 뒤에도 p.foot 바로 뒤에 넣으므로 같은 덩어리('재무')에 붙는다. h2 · h3 가 없어 바로가기 줄 · 두 단 나눔에는 영향이 없다.
//   ui.js 가 p.foot 뒤에 붙이는 "자세히 ▾" 단추가 있으면 그 뒤에 넣는다(2027-01-01 08:51 헤드리스에서 단추가 8개로 불어나는 것을 보고 고침).
//   같은 종목이면 펼침 · 형식 · 기간을 그대로 지킨다. index.html 에서 cowide.js 다음에 둔다. coexRows · coexText 는 node 로 테스트할 수 있다.
const COEX_FMTS = [["text", "글"], ["csv", "표(CSV)"]];
const COEX_SPANS = [["q", "분기"], ["a", "연간"], ["both", "둘 다"]];
const COEX_FOOT = "본 데이터는 실시간이 아닐 수 있으며, 투자 판단을 위한 매수·매도 추천이 아닙니다.";
const coexR2 = v => (v == null || !isFinite(v) ? null : Math.round(v * 100) / 100);
// CSV 한 칸 — watch.js 의 watchCsvCell 이 있으면 그것(같은 규칙), 없으면 같은 규칙으로
function coexCell(v) {
  if (typeof watchCsvCell === "function") return watchCsvCell(v);
  if (v == null) return "";
  if (typeof v === "number") return Number.isFinite(v) ? String(v) : "";
  let t = String(v).replace(/\r\n?/g, "\n");
  if (/^[=+\-@\t]/.test(t)) t = "'" + t;
  return /[",\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t;
}
// 한 기간 묶음(f.quarters 또는 f.annual, 오래된 것이 앞) → 내보낼 줄(오래된 것이 앞). om · nm = 이익률 %, yRev · yEps = 1년 전 대비 %
function coexRows(rows) {
  const r = Array.isArray(rows) ? rows : [];
  return r.map((x, i) => ({
    end: x.end, start: x.start || null, filed: x.filed || null,
    rev: x.rev == null ? null : x.rev, op: x.op == null ? null : x.op, ni: x.ni == null ? null : x.ni,
    eps: x.eps_old || x.eps == null ? null : x.eps, epsOld: !!x.eps_old, derived: (x.derived || []).slice(),
    om: finMargin(x.op, x.rev), nm: finMargin(x.ni, x.rev), yRev: finYoy(r, i, "rev"), yEps: finYoy(r, i, "eps")
  }));
}
// f = CO.fin[티커](finBuild 모양 + source · collected_at_kst), o = {fmt:"text"|"csv", span:"q"|"a"|"both", name, now(ms)}
function coexText(f, o) {
  if (!f || typeof f !== "object") return "";
  const sets = (o.span === "a" ? ["a"] : o.span === "both" ? ["q", "a"] : ["q"]).map(k => ({ k, rows: coexRows(k === "a" ? f.annual : f.quarters) })).filter(s => s.rows.length);
  if (!sets.length) return "";
  const KN = { rev: "매출", op: "영업이익", ni: "순이익", eps: "EPS" }, kw = k => (k === "a" ? "연간" : "분기");
  const noteOf = r => [r.derived.length ? "연간 − 앞의 3개 분기로 계산: " + r.derived.map(k => KN[k] || k).join("·") : "", r.epsOld ? "EPS 주식 수 기준 다름(분할 전 등) — 비움" : ""].filter(Boolean).join(" / ");
  if (o.fmt === "csv") {
    const out = [["ticker", "period", "fiscal_end", "fiscal_start", "revenue_usd", "operating_income_usd", "net_income_usd", "eps_diluted_usd", "operating_margin_pct", "net_margin_pct", "revenue_yoy_pct", "eps_yoy_pct", "note", "filed", "source"]];
    sets.forEach(s => s.rows.slice().reverse().forEach(r => out.push([f.sym, kw(s.k), r.end, r.start, r.rev, r.op, r.ni, r.eps, coexR2(r.om), coexR2(r.nm), coexR2(r.yRev), coexR2(r.yEps), noteOf(r) || null, r.filed, f.source || "SEC EDGAR"])));
    return out.map(a => a.map(coexCell).join(",")).join("\n");
  }
  const p = n => String(n).padStart(2, "0"), t = new Date((o.now || Date.now()) + 9 * 3600000);
  const L = [f.sym + (o.name ? " " + o.name : "") + " — 재무(SEC 공시 값) " + sets.map(s => kw(s.k)).join(" · "),
    (t.getUTCMonth() + 1) + "/" + t.getUTCDate() + " " + p(t.getUTCHours()) + ":" + p(t.getUTCMinutes()) + " 한국시간에 만듦 · 금액 억 달러 · EPS 희석 주당순이익(달러)"];
  sets.forEach(s => {
    const dec = finDec(s.rows), star = (r, k) => (r.derived.indexOf(k) >= 0 ? "*" : ""), y = v => (v == null ? "" : " (1년 전 대비 " + finPct(v, 0) + ")");
    L.push("", "■ " + kw(s.k) + " " + s.rows.length + "개 (최근이 위)");
    s.rows.slice().reverse().forEach(r => {
      L.push("- " + finWhen(r.end) + " 끝 · 매출 " + finAmt(r.rev, dec) + star(r, "rev") + y(r.yRev)
        + " · 영업이익 " + finAmt(r.op, dec) + star(r, "op") + (r.om == null ? "" : " (" + (r.om < 0 ? "\u2212" : "") + Math.abs(r.om).toFixed(1) + "%)")
        + " · 순이익 " + finAmt(r.ni, dec) + star(r, "ni") + (r.nm == null ? "" : " (" + (r.nm < 0 ? "\u2212" : "") + Math.abs(r.nm).toFixed(1) + "%)")
        + " · EPS " + (r.epsOld ? "기준 다름" : finEps(r.eps) + star(r, "eps") + y(r.yEps)));
    });
  });
  const any = sets.some(s => s.rows.some(r => r.derived.length)), old = sets.some(s => s.rows.some(r => r.epsOld));
  L.push("", "'끝'은 그 회계 기간이 끝난 해·달(26.12 = 2026년 12월)이고 회사마다 회계연도가 달력과 다릅니다. 괄호 안 % 는 같은 기간 매출 대비 이익률, '1년 전 대비'는 1년 전 같은 기간 대비(1년 전 값이 0 이하이면 적지 않음)입니다."
    + (any ? " * 는 회사가 4분기를 따로 내지 않아 '연간 − 앞의 3개 분기'로 계산한 값입니다(EPS 는 어림값)." : "")
    + (old ? " 'EPS 기준 다름'은 주식 수 기준이 지금과 달라(분할 전 등) 견줄 수 없어 적지 않은 것입니다." : ""));
  L.push("출처: " + (f.source || "SEC EDGAR") + " · 가장 최근 공시 접수일 " + (f.latest_filed || "–") + " · " + (f.collected_at_kst || "–") + " 한국시간에 받음. 회사가 낸 숫자를 옮긴 것이며 전망·평가·추천이 아닙니다.", COEX_FOOT);
  return L.join("\n");
}
// 2027-01-02 02:31 개발 작업: "앱으로 보내기"(휴대폰 공유 창). 공유 창 제목 — 티커 · 회사 이름 · "재무 표" · 기간별 개수.
// 예: "NVDA NVIDIA 재무 표 · 분기 8개" / "AAPL 재무 표 · 분기 8개 · 연간 5개" / 개수가 0 인 기간은 빠짐, 티커가 없으면 "재무 표"
function coexShareTitle(sym, name, span, nq, na) {
  const c = v => String(v == null ? "" : v).replace(/\s+/g, " ").trim(), k = v => (Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);
  const head = [c(sym), c(name)].filter(Boolean).join(" "), parts = [(head ? head + " " : "") + "재무 표"];
  if (span !== "a" && k(nq)) parts.push("분기 " + k(nq) + "개");
  if ((span === "a" || span === "both") && k(na)) parts.push("연간 " + k(na) + "개");
  return parts.join(" · ");
}
// 공유 결과: err 없으면 "ok" · AbortError(공유 창 닫음) "cancel" · 그 밖(막힌 곳 · 공유 기능 없음) "copy". calexport.js calexShareOutcome 과 같은 규칙(그 파일이 없어도 돌게 따로 둠)
function coexShareOutcome(err) {
  if (err == null) return "ok";
  const n = typeof err === "string" ? err : err && err.name;
  return n === "AbortError" ? "cancel" : "copy";
}
if (typeof module !== "undefined") module.exports = { COEX_FMTS, COEX_SPANS, coexRows, coexText, coexCell, coexShareTitle, coexShareOutcome };

if (typeof document !== "undefined") (() => {
  const view = document.getElementById("xCoView");
  if (!view || typeof CO === "undefined") return;
  const mk = (tag, id, cls, text) => { const e = document.createElement(tag); if (id) e.id = id; if (cls) e.className = cls; if (text != null) e.textContent = text; if (tag === "button") e.type = "button"; return e; };
  const css = mk("style", "coexStyle"); css.textContent = "#coexBox{display:flex;flex-direction:column;gap:10px;min-width:0}#coexBox>.wbtn{align-self:flex-start}#coexPanel{display:flex;flex-direction:column;gap:10px;min-width:0}#coexPanel[hidden]{display:none}#coexBox .seg{align-self:flex-start;flex-wrap:wrap}#coexBox .seg button{min-height:40px}#coexBox textarea{width:100%;box-sizing:border-box;font:12px/1.5 ui-monospace,monospace;min-height:150px}#coexBox .coexa{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px}#coexBox p{overflow-wrap:anywhere}";
  document.head.appendChild(css);
  const box = mk("section", "coexBox", "wxbox"), btn = mk("button", "coexBtn", "wbtn", "재무 표 내보내기 ▾"), panel = mk("div", "coexPanel", "wxpanel");
  box.setAttribute("aria-label", "재무 표 내보내기"); panel.hidden = true; btn.setAttribute("aria-expanded", "false"); btn.setAttribute("aria-controls", "coexPanel");
  let fmt = "text", span = "q", sym = null;
  const say = mk("span", "coexState", "wqstate"); say.setAttribute("role", "status");
  const segs = [];
  const seg = (label, opts, get, put) => { const g = mk("div", "", "seg"); g.setAttribute("role", "group"); g.setAttribute("aria-label", label);
    opts.forEach(([v, w]) => { const b = mk("button", "", "", w); b.dataset.v = v; b.setAttribute("aria-pressed", String(v === get())); b.addEventListener("click", () => { put(v); [...g.children].forEach(c => c.setAttribute("aria-pressed", String(c === b))); say.textContent = ""; fill(); }); g.appendChild(b); });
    segs.push([g, get]); return g; };
  const ta = mk("textarea", "coexText"); ta.readOnly = true; ta.rows = 9; ta.spellcheck = false; ta.setAttribute("aria-label", "내보낼 재무 글");
  const acts = mk("div", "", "coexa"), copy = mk("button", "coexCopy", "wbtn on", "복사"), share = mk("button", "coexShare", "wbtn", "앱으로 보내기"), note = mk("p", "coexNote", "wqnote");
  share.hidden = typeof navigator === "undefined" || typeof navigator.share !== "function";   // 공유 기능이 없는 브라우저(대개 PC)에서는 숨김
  acts.append(copy, share, say);
  panel.append(seg("형식", COEX_FMTS, () => fmt, v => { fmt = v; }), seg("기간", COEX_SPANS, () => span, v => { span = v; }), ta, acts, note);
  box.append(btn, panel);
  const finOf = () => { const f = CO.sym && CO.fin ? CO.fin[CO.sym] : null; return f && typeof f === "object" ? f : null; };
  const nameOf = s => { try { const u = typeof X !== "undefined" && X.data && Array.isArray(X.data.items) ? X.data.items : [], it = u.find(v => v && v.sym === s), b = typeof books !== "undefined" ? books[s] : null; return (it && it.name) || (b && b.name) || ""; } catch (e) { return ""; } };
  function fill() {
    if (panel.hidden) return;
    const f = finOf(), t = f ? coexText(f, { fmt, span, name: nameOf(f.sym), now: Date.now() }) : "";
    if (ta.value !== t) { ta.value = t; ta.scrollTop = 0; say.textContent = ""; }
    ta.style.whiteSpace = fmt === "csv" ? "pre" : "pre-wrap"; ta.hidden = !t; copy.disabled = !t; share.disabled = !t;
    const nq = f ? (f.quarters || []).length : 0, na = f ? (f.annual || []).length : 0;
    note.textContent = !t ? "이 기간에는 내보낼 재무 값이 없습니다. 기간을 바꿔 보세요."
      : (span === "q" ? "분기 " + nq + "개" : span === "a" ? "연간 " + na + "개" : "분기 " + nq + "개 · 연간 " + na + "개")
        + (fmt === "csv" ? " · 표 프로그램에 붙여 넣을 때. 금액은 달러 원값(SEC 값 그대로), 계산이 안 되는 칸은 빈칸, 맨 오른쪽에 공시 접수일 · 출처" : " · 화면 표와 같은 억 달러 글. 설명 · 출처 · 받은 시각이 함께 들어감")
        + " · 위 표의 분기 · 연간 단추와는 따로 고릅니다.";
  }
  function place() {
    const f = finOf(), tb = f ? view.querySelector('table[aria-label="분기 재무"], table[aria-label="연간 재무"]') : null;
    const wrap = tb ? tb.closest(".fintbl") : null;
    let foot = wrap ? wrap.nextElementSibling : null;
    if (!foot || !foot.classList.contains("foot")) foot = wrap;
    if (!foot) { if (box.isConnected) box.remove(); return; }
    if (sym !== f.sym) { sym = f.sym; panel.hidden = true; btn.setAttribute("aria-expanded", "false"); btn.textContent = "재무 표 내보내기 ▾"; say.textContent = ""; ta.value = ""; }
    // ui.js 가 긴 안내 글 바로 뒤에 "자세히 ▾"(button.uimore)를 붙이므로 그 단추 뒤에 둔다(안내 글 바로 뒤에 두면 ui.js 가 단추를 또 만든다)
    const ex = foot.nextElementSibling, anchor = ex && ex.classList.contains("uimore") ? ex : foot;
    if (anchor.nextElementSibling !== box) anchor.after(box);
    fill();
  }
  let busy = false;
  const mo = new MutationObserver(() => { if (busy) return; busy = true; try { place(); } catch (e) { /* 내보내기 단추만 빠짐 */ } busy = false; mo.takeRecords(); });
  mo.observe(view, { childList: true });
  btn.addEventListener("click", () => { panel.hidden = !panel.hidden; btn.setAttribute("aria-expanded", String(!panel.hidden)); btn.textContent = panel.hidden ? "재무 표 내보내기 ▾" : "재무 표 내보내기 접기 ▴"; say.textContent = ""; fill(); });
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
  // 앱으로 보내기(2027-01-02 02:31): 글상자와 같은 글(고른 형식 · 기간 그대로)을 휴대폰 공유 창으로. 닫으면 취소 알림만, 막히면 같은 글을 대신 복사
  share.addEventListener("click", async () => {
    const t = ta.value; if (!t) { say.textContent = "보낼 글이 없습니다."; say.className = "wqstate warn"; return; }
    const f = finOf(); let err = null;
    try { if (typeof navigator.share !== "function") throw new Error("no share"); await navigator.share({ title: coexShareTitle(f ? f.sym : "", f ? nameOf(f.sym) : "", span, f ? (f.quarters || []).length : 0, f ? (f.annual || []).length : 0), text: t }); } catch (x) { err = x || new Error("share failed"); }
    const r = coexShareOutcome(err);
    if (r === "ok") { say.textContent = "공유 창으로 보냈습니다(고른 앱에서 확인해 주세요)."; say.className = "wqstate ok"; return; }
    if (r === "cancel") { say.textContent = "보내기를 취소했습니다."; say.className = "wqstate"; return; }
    const ok = await copyText(t);
    say.textContent = ok ? "이 화면에서는 앱으로 보내기가 막혀 대신 복사했습니다. 붙여 넣으면 됩니다." : "앱으로 보내기와 자동 복사가 모두 막혔습니다. 글상자를 길게 눌러 ‘전체 선택 → 복사’ 해 주세요."; say.className = "wqstate " + (ok ? "ok" : "warn");
  });
  try { place(); } catch (e) { /* 처음에는 화면이 비어 있음 */ }
})();
