// xexport.js — 시장 탐색 탭 종목 목록 "목록 내보내기" (2026-12-23 개발 작업). 관심종목 탭 "목록 내보내기"(watch.js)의 짝.
// 지금 걸어 둔 조건 · 정렬 그대로의 목록을 글 / 표(CSV) / 티커만으로 만들어 복사한다. 기준일 · 출처 · 안내 문구가 글 안에 함께 들어간다.
// 새 계산·추천은 없다. 값은 data/universe.json(시가총액 · 운용자산)과 data/market_snapshot.json(종가 요약)에 적힌 그대로이고, 없는 값은 비운다.
// explore.js 의 paintExplore 가 목록을 그릴 때마다 xexPaint(거르고 정렬한 목록)을 부른다. 저장하는 것은 없다.
const XEX_FMTS = [["text", "글"], ["csv", "표(CSV)"], ["sym", "티커만"]];
const XEX_NS = [10, 30, 0];   // 위에서 몇 개. 0 = 모두
const XEX_FOOT = "본 데이터는 실시간이 아닐 수 있으며, 투자 판단을 위한 매수·매도 추천이 아닙니다.";
const xexNum = v => typeof v === "number" && isFinite(v);
// 총보수(1년) (2026-12-27 03:10 개발 작업, 02:50 메모의 다음 후보 "목록 내보내기 CSV 에 총보수 칸"). o.fee(sym) → {er, cost} | null 은 explore.js 의 xFeeOf(etfkind.js EKF — 확인된 출처만).
// 위에서 N개 안에 ETF 가 하나라도 있을 때만 CSV 맨 끝에 expense_ratio_pct 칸을 붙인다(주식만이면 예전 16칸 그대로 — 앞 칸 순서 그대로). 값이 없는 ETF 는 빈칸(지어내지 않음).
const XEX_FEE_SRC = "총보수 출처: Bigdata.com ETF 요약(원자료 FMP) · 운용사 공식 공시와 대조 전 · 기준일 출처에 없음 · 총보수는 등락률에 이미 들어 있음(따로 빼지 않음)";
function xexFeeOf(x, o) {   // → 총보수 % 숫자 | null
  if (!o || typeof o.fee !== "function" || !isEtf(x)) return null;
  const f = o.fee(x.sym); return f && xexNum(f.er) && f.er >= 0 ? f.er : null;
}
function xexFeePct(v) { return (Math.round(v * 100) / 100).toFixed(2) + "%"; }
// 글 끝 총보수 안내 한 줄(위에서 N개 안 ETF 기준). feeState: "ok" | "loading" | "idle" | "failed"
function xexFeeLine(top, o) {
  const etf = top.filter(isEtf); if (!etf.length) return "";
  const st = (o && o.feeState) || "ok";
  if (st === "failed") return "총보수: 파일을 읽지 못해 빠짐";
  if (st !== "ok") return "총보수: 파일을 읽는 중이라 아직 빠짐(잠시 뒤 글이 다시 채워짐)";
  const k = etf.filter(x => xexFeeOf(x, o) != null).length;
  return "총보수(1년): ETF " + etf.length + "개 가운데 " + k + "개 확인" + (k < etf.length ? " · 나머지 " + (etf.length - k) + "개는 미수집(빈칸)" : "") + ". " + XEX_FEE_SRC;
}
// list = 거르고 정렬한 종목 전부, o = {n, words, snap(없으면 null), sectors, source}
function xexText(list, fmt, o) {
  const top = o.n > 0 ? list.slice(0, o.n) : list, S = o.snap, row = x => (S && S.items[x.sym]) || null;
  if (!top.length) return "";
  if (fmt === "sym") return top.map(x => x.sym).join(", ");
  if (fmt === "csv") {
    const val = v => (xexNum(v) ? v : null);
    const feeCol = top.some(isEtf) && !!(o && typeof o.fee === "function");   // 총보수 칸은 ETF 가 있을 때만, 맨 끝에
    const out = [["ticker", "name", "type", "sector", "industry", "close_date", "close", "day_pct", "d5_pct", "d21_pct", "volume", "dollar_volume_musd", "volume_vs_20d", "cap_or_aum_busd", "cap_date", "note"].concat(feeCol ? ["expense_ratio_pct"] : [])];
    top.forEach(x => { const r = row(x); out.push([x.sym, x.name, isEtf(x) ? "ETF" : "주식", (o.sectors && o.sectors[x.sector]) || null, x.industry || null, r ? S.as_of : null]
      .concat(r ? [r.c, r.chg, r.r5, r.r21, r.v, r.dv_m, r.vr].map(val) : [null, null, null, null, null, null, null], [val(x.cap_b), x.asof || null, r && r.check ? "큰 변동이라 확인 중" : null], feeCol ? [xexFeeOf(x, o)] : [])); });
    return out.map(a => a.map(watchCsvCell).join(",")).join("\n");
  }
  const L = [(top.some(isEtf) ? (top.every(isEtf) ? "미국 ETF 목록" : "미국 주식 · ETF 목록") : "미국 주식 목록") + (o.words && o.words.length ? " — " + o.words.join(" · ") : ""),
    (top.length < list.length ? list.length + "개 가운데 위에서 " + top.length + "개" : "모두 " + list.length + "개") + " · " + (S ? S.as_of + " 종가 기준 · 실시간 아님" : "시세 요약 없음"), ""];
  const sum = typeof xstLines === "function" ? xstLines(list, S, medianOf, snapPct) : [];   // 찾은 종목 한눈에(xstat.js). "위에서 N개"여도 찾은 종목 전체로 센다
  if (sum.length && typeof xstGroupLines === "function") sum.push(...xstGroupLines(list, o.all, S, medianOf, o.sectors));   // 섹터(또는 산업)별 찾은 수
  if (sum.length && typeof xstVolLines === "function") sum.push(...xstVolLines(list, S, medianOf));   // 하루 거래량이 평소 이상인 수와 네 칸
  if (sum.length && typeof xstTurnLines === "function") sum.push(...xstTurnLines(list, S));   // 앞 16거래일 → 최근 5거래일 네 칸
  if (sum.length && typeof xstPullLines === "function" && typeof uniqueCompanies === "function") sum.push(...xstPullLines(list, S, medianOf, uniqueCompanies, snapPct));   // 시가총액으로 무게를 준 평균과 끌어올린 · 끌어내린 회사
  if (sum.length) L.push(...sum, "");
  top.forEach((x, i) => {
    const r = row(x), a = [];
    if (r) { a.push("$" + r.c.toFixed(2), "하루 " + snapPct(r.chg)); if (xexNum(r.r5)) a.push("5일 " + snapPct(r.r5)); if (xexNum(r.r21)) a.push("21일 " + snapPct(r.r21)); if (xexNum(r.vr)) a.push("거래량 평소의 " + r.vr.toFixed(1) + "배"); }
    if (xexNum(x.cap_b)) a.push((isEtf(x) ? "운용자산 " : "시총 ") + capText(x.cap_b) + "(" + (x.asof || "기준일 미표시") + ")");
    const er = xexFeeOf(x, o); if (er != null) a.push("총보수(1년) " + xexFeePct(er));
    if (r && r.check) a.push("큰 변동이라 확인 중");
    L.push((i + 1) + ". " + x.sym + " " + (x.name || ""), "   " + (a.join(" · ") || "값 없음"));
  });
  L.push("", (S ? "5일·21일은 거래일 기준. " : "") + "순서는 고른 정렬일 뿐 추천 순위가 아닙니다.");
  const feeLine = xexFeeLine(top, o); if (feeLine) L.push(feeLine);
  if (o.source) L.push("출처: " + o.source);
  L.push(XEX_FOOT);
  return L.join("\n");
}
// 2027-01-02 01:31 개발 작업: "앱으로 보내기"(휴대폰 공유 창). 공유 창 제목 — 조건 글(words) 앞 2개 + "외 N" · 담긴 종목 수.
// 예: "시장 탐색 목록 · 반도체 · 시가총액 큰 순 · 10종목" / 조건 없음 "시장 탐색 목록 · 30종목" / 0종목 "시장 탐색 목록"
function xexShareTitle(words, k) {
  const w = (Array.isArray(words) ? words : []).map(v => String(v == null ? "" : v).replace(/\s+/g, " ").trim()).filter(Boolean);
  const n = Number.isFinite(k) && k > 0 ? Math.floor(k) : 0;
  return "시장 탐색 목록" + (w.length ? " · " + w.slice(0, 2).join(" · ") + (w.length > 2 ? " 외 " + (w.length - 2) + "개 조건" : "") : "") + (n ? " · " + n + "종목" : "");
}
// 공유 결과: err 없으면 "ok" · AbortError(공유 창 닫음) "cancel" · 그 밖(막힌 곳 · 공유 기능 없음) "copy". watchcopy.js wacShareOutcome 과 같은 규칙(그 파일이 없어도 돌게 따로 둠)
function xexShareOutcome(err) {
  if (err == null) return "ok";
  const n = typeof err === "string" ? err : err && err.name;
  return n === "AbortError" ? "cancel" : "copy";
}
if (typeof module !== "undefined") module.exports = { XEX_FMTS, XEX_NS, XEX_FOOT, xexText, xexFeeOf, xexFeeLine, xexShareTitle, xexShareOutcome };

let xexPaint = () => {};
if (typeof document !== "undefined") (() => {
  const msg = document.getElementById("xMsg"); if (!msg) return;
  const mk = (tag, id, cls, text) => { const e = document.createElement(tag); if (id) e.id = id; if (cls) e.className = cls; if (text != null) e.textContent = text; if (tag === "button") e.type = "button"; return e; };
  const css = mk("style"); css.textContent = "#xexBox{display:flex;flex-direction:column;gap:8px}#xexBox>.wbtn{align-self:flex-start}#xexBox[hidden],#xexPanel[hidden]{display:none}#xexBox .seg button{min-height:40px}#xexBox .xexa{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px}#xexBox p{overflow-wrap:anywhere}#xcpBar>#xexBtn{margin-left:auto;color:var(--ink)}#xcpBar>.xcpnote{order:3;flex:1 1 100%}#xcpBar>.xcpnote:empty{display:none}"; document.head.appendChild(css);
  const box = mk("section", "xexBox", "wxbox"), btn = mk("button", "xexBtn", "wbtn", "목록 내보내기 ▾"), panel = mk("div", "xexPanel", "wxpanel");
  box.setAttribute("aria-label", "찾은 종목 목록 내보내기"); box.hidden = panel.hidden = true; btn.setAttribute("aria-expanded", "false"); btn.setAttribute("aria-controls", "xexPanel");
  let fmt = "text", n = XEX_NS[0], list = [];
  const seg = (label, opts, get, put) => { const g = mk("div", "", "seg"); g.setAttribute("role", "group"); g.setAttribute("aria-label", label);
    opts.forEach(([v, w]) => { const b = mk("button", "", "", w); b.setAttribute("aria-pressed", String(v === get())); b.addEventListener("click", () => { put(v); [...g.children].forEach(c => c.setAttribute("aria-pressed", String(c === b))); say.textContent = ""; fill(); }); g.appendChild(b); }); return g; };
  const say = mk("span", "xexState", "wqstate"); say.setAttribute("role", "status");
  const ta = mk("textarea", "xexText"); ta.readOnly = true; ta.rows = 9; ta.spellcheck = false; ta.setAttribute("aria-label", "내보낼 글");
  const acts = mk("div", "", "xexa"), copy = mk("button", "xexCopy", "wbtn on", "복사"), share = mk("button", "xexShare", "wbtn", "앱으로 보내기"), note = mk("p", "xexNote", "wqnote");
  acts.append(copy, share, say);
  share.hidden = typeof navigator === "undefined" || typeof navigator.share !== "function";   // 공유 기능이 없는 브라우저(대개 PC)에서는 숨김
  let cur = { words: [], k: 0 };
  panel.append(seg("형식", XEX_FMTS, () => fmt, v => { fmt = v; }), seg("몇 개까지", XEX_NS.map(v => [v, v ? "위에서 " + v + "개" : "모두"]), () => n, v => { n = v; }), ta, acts, note);
  box.append(btn, panel); msg.before(box);
  // "보기 넓게 · 촘촘하게"(xcompact.js #xcpBar)와 단추를 한 줄에 둔다. 펼친 글상자는 그 줄 바로 아래에 나온다. xcompact.js 가 없으면 예전처럼 단추만 한 줄 (2026-12-26)
  const vbar = document.getElementById("xcpBar"); if (vbar) { vbar.appendChild(btn); box.prepend(vbar); }

  function fill() {
    if (panel.hidden) return;
    const u = X.data, S = X.snapState === "ok" ? X.snap : null, c = xsvPack(X);
    const words = c ? xsvWords(c, u.sectors, u.indexes) : []; if (c && !c.sort) words.push("시가총액 큰 순");
    const src = [S && S.source ? "종가·거래량 " + S.source.split(" — ")[0] : "", u.source ? "시가총액·운용자산 " + u.source : ""].filter(Boolean).join(" / ");
    const top = n ? list.slice(0, n) : list, hasEtf = top.some(isEtf);
    const feeState = typeof EKF !== "undefined" && EKF ? EKF.state : "failed", fee = typeof xFeeOf === "function" ? s => xFeeOf(s) : null;
    if (hasEtf && (feeState === "idle" || feeState === "loading") && typeof xFeeEnsure === "function") xFeeEnsure();   // 다 읽으면 paintExplore → 이 글이 다시 채워짐
    const t = xexText(list, fmt, { n, words, snap: S, sectors: u.sectors, all: u.items, source: src, fee, feeState });
    cur = { words, k: n ? Math.min(n, list.length) : list.length }; copy.disabled = share.disabled = !t;
    if (ta.value !== t) { ta.value = t; ta.scrollTop = 0; say.textContent = ""; }
    ta.style.whiteSpace = fmt === "csv" ? "pre" : "pre-wrap";
    const k = n ? Math.min(n, list.length) : list.length;
    note.textContent = "지금 조건 · 정렬 그대로 " + list.length + "개 가운데 " + k + "개 · " + (S ? S.as_of + " 종가 기준 · 실시간 아님" : "시세 요약이 없어 가격 · 등락률은 빠짐")
      + (fmt === "csv" ? " · 표 프로그램에 붙여 넣을 때. 등락률은 %, 거래대금은 백만 달러, 시가총액 · 운용자산은 10억 달러, 없는 값은 빈칸" + (hasEtf && fee ? " · 맨 끝 expense_ratio_pct = ETF 총보수(1년, %) — 확인된 ETF 만(미수집은 빈칸) · 운용사 공시와 대조 전" + (feeState !== "ok" ? (feeState === "failed" ? " · 지금은 파일을 읽지 못해 비어 있음" : " · 지금은 읽는 중") : "") : "") : fmt === "sym" ? " · 다른 앱의 관심종목이나 관심종목 탭 “목록 가져오기”에 붙여 넣을 때(기준일 · 출처는 안 들어감)" : " · 찾은 종목 전체의 오름 · 내림 수, 기준일 · 출처가 글에 함께 들어감");
  }
  xexPaint = l => { list = l; box.hidden = !l.length; fill(); };
  btn.addEventListener("click", () => { panel.hidden = !panel.hidden; btn.setAttribute("aria-expanded", String(!panel.hidden)); btn.textContent = panel.hidden ? "목록 내보내기 ▾" : "목록 내보내기 접기 ▴"; say.textContent = ""; fill(); });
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
  // 앱으로 보내기(2027-01-02 01:31): 글상자와 같은 글(고른 형식 그대로)을 휴대폰 공유 창으로. 닫으면 취소 알림만, 막히면 같은 글을 대신 복사
  share.addEventListener("click", async () => {
    const t = ta.value; if (!t) { say.textContent = "보낼 글이 없습니다."; say.className = "wqstate warn"; return; }
    let err = null;
    try { if (typeof navigator.share !== "function") throw new Error("no share"); await navigator.share({ title: xexShareTitle(cur.words, cur.k), text: t }); } catch (x) { err = x || new Error("share failed"); }
    const r = xexShareOutcome(err);
    if (r === "ok") { say.textContent = "공유 창으로 보냈습니다(고른 앱에서 확인해 주세요)."; say.className = "wqstate ok"; return; }
    if (r === "cancel") { say.textContent = "보내기를 취소했습니다."; say.className = "wqstate"; return; }
    const ok = await copyText(t);
    say.textContent = ok ? "이 화면에서는 앱으로 보내기가 막혀 대신 복사했습니다. 붙여 넣으면 됩니다." : "앱으로 보내기와 자동 복사가 모두 막혔습니다. 글상자를 길게 눌러 ‘전체 선택 → 복사’ 해 주세요."; say.className = "wqstate " + (ok ? "ok" : "warn");
  });
  if (X.data) paintExplore();
})();
