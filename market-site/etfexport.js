// etfexport.js — ETF 정보(시장 탐색 "종목 정보") "ETF 구성" 칸의 "구성 표 내보내기" (2027-01-01 09:10 개발 작업, 후보 6 ETF 정보 · 로드맵 R 보강).
// 까닭: "비중 큰 보유 항목" · 섹터 비중 · 나라 비중은 화면에서만 볼 수 있어, 메모 · 표 프로그램(엑셀 · 구글 시트)에 옮기려면 손으로 베껴야 했다.
//       기업 정보 "재무 표 내보내기"(coexport.js)는 주식 재무만이고, ETF 구성은 내보낼 곳이 없었다.
// 하는 일: 보유 항목 목록 아래 안내 글(p.foot) 다음에 "구성 표 내보내기 ▾" 단추를 두고, 펼치면 형식(글 · 표 CSV) · 범위(보유 항목 · 섹터 · 나라까지)를 골라
//   그 ETF 의 구성 파일 값(company.js 가 읽어 둔 ETF_STATE.d[티커] 그대로)을 글로 만들어 복사한다.
//   글: 화면과 같은 운용자산(억 달러) · 총보수 · 비중(%) 글. 보유 항목에 붙는 티커는 company.js etfHoldSyms(이름 맞추기, 화면 단추와 같음)를 그대로 씀.
//   CSV: 한 줄에 한 항목(section = holding | sector | country), 비중은 파일 값 그대로(%), 시가(mv)는 달러 원값, 없는 칸은 빈칸.
//   새 계산은 비중 합(company.js etfTopSum)과 종류(스왑 · 현금 · 주식, company.js etfKind)뿐이고, 전망 · 평가 · 추천은 없다. 저장하는 것도 없다.
// 화면에 붙이는 법: #xCoView 의 바로 아래 자식이 바뀌면(company.js 의 innerHTML 다시 그리기) h3.etfh "비중 큰 보유 항목" 다음 ul.etflist 다음 p.foot 뒤에 상자를 다시 넣는다.
//   ui.js 가 p.foot 뒤에 붙이는 "자세히 ▾"(button.uimore)가 있으면 그 뒤에 넣는다(coexport.js 와 같은 까닭). h2 · h3 가 없어 바로가기 줄 · 두 단 나눔에는 영향이 없다.
//   같은 ETF 면 펼침 · 형식 · 범위를 그대로 지키고, ETF 가 바뀌면 접는다. index.html 에서 coexport.js 다음에 둔다. etfxText 는 node 로 테스트할 수 있다.
const ETFX_FMTS = [["text", "글"], ["csv", "표(CSV)"]];
const ETFX_SPANS = [["top", "보유 항목"], ["all", "섹터 · 나라까지"]];
const ETFX_FOOT = "본 데이터는 실시간이 아닐 수 있으며, 투자 판단을 위한 매수·매도 추천이 아닙니다.";
const ETFX_KIND = { swap: "스왑", cash: "현금·단기채", stock: "주식" };
function etfxCell(v) {
  if (typeof watchCsvCell === "function") return watchCsvCell(v);
  if (v == null) return "";
  if (typeof v === "number") return Number.isFinite(v) ? String(v) : "";
  let t = String(v).replace(/\r\n?/g, "\n");
  if (/^[=+\-@\t]/.test(t)) t = "'" + t;
  return /[",\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t;
}
// d = ETF 구성 파일(data/etf/<티커>.json), smap = etfSymMap(목록) 또는 null → 보유 항목 줄 [{rank, name, w, mv, kind, syms}]
function etfxRows(d, smap) {
  const top = d && Array.isArray(d.top) ? d.top : [];
  return top.filter(h => h && h.name != null).map((h, i) => ({
    rank: h.rank != null ? h.rank : i + 1, name: String(h.name), w: h.w != null && isFinite(h.w) ? h.w : null,
    mv: h.mv != null && isFinite(h.mv) ? h.mv : null, kind: etfKind(h.name),
    syms: smap && typeof etfHoldSyms === "function" ? etfHoldSyms(h, smap) : []
  }));
}
// o = {fmt:"text"|"csv", span:"top"|"all", smap, now(ms)}
function etfxText(d, o) {
  if (!d || typeof d !== "object" || !d.sym) return "";
  const rows = etfxRows(d, o.smap);
  if (!rows.length) return "";
  const all = o.span === "all", secs = all && Array.isArray(d.sectors) ? d.sectors.filter(x => x && x.name != null) : [], ctys = all && Array.isArray(d.countries) ? d.countries.filter(x => x && x.name != null) : [];
  const src = d.source || "–";
  if (o.fmt === "csv") {
    const out = [["etf", "section", "rank", "name", "ticker", "kind", "weight_pct", "market_value_usd", "holdings_count", "source", "fetched_utc"]];
    rows.forEach(r => out.push([d.sym, "holding", r.rank, r.name, r.syms.join(" ") || null, r.kind, r.w, r.mv, d.holdings_count ?? null, src, d.fetched_utc || null]));
    secs.forEach((x, i) => out.push([d.sym, "sector", i + 1, x.name, null, null, x.w ?? null, null, null, src, d.fetched_utc || null]));
    ctys.forEach((x, i) => out.push([d.sym, "country", i + 1, x.name, null, null, x.w ?? null, null, null, src, d.fetched_utc || null]));
    return out.map(a => a.map(etfxCell).join(",")).join("\n");
  }
  const p = n => String(n).padStart(2, "0"), t = new Date((o.now || Date.now()) + 9 * 3600000);
  const lev = d.leverage && d.leverage !== 1;
  const L = [d.sym + (d.name ? " " + d.name : "") + " — ETF 구성(비중 큰 보유 항목" + (all ? " · 섹터 · 나라 비중" : "") + ")",
    (t.getUTCMonth() + 1) + "/" + t.getUTCDate() + " " + p(t.getUTCHours()) + ":" + p(t.getUTCMinutes()) + " 한국시간에 만듦",
    "운용사 " + (d.provider || "–") + " · 운용자산 " + etfUsd(d.aum) + " · 총보수(1년) " + etfPct(d.expense_ratio) + " · 보유 항목 수 " + (d.holdings_count ?? "–") + "개" + (lev ? " · 하루 " + d.leverage + "배 레버리지" : "")
      + (d.target ? " · 따라가는 대상: " + d.target : "")];
  L.push("", "■ 비중 큰 보유 항목 " + rows.length + "개" + (d.holdings_count != null ? " (전체 " + d.holdings_count + "개 중)" : ""));
  rows.forEach(r => L.push(r.rank + ". " + r.name + (r.syms.length ? " (" + r.syms.join(" · ") + ")" : "") + (r.kind !== "stock" ? " [" + ETFX_KIND[r.kind] + "]" : "") + " " + etfPct(r.w)));
  const sum = etfTopSum(d.top, rows.length);
  L.push("→ " + rows.length + "개 비중 합 " + etfPct(sum) + (d.top10_weight_src != null ? " (출처 표기 상위 10개 합 " + etfPct(d.top10_weight_src) + ")" : ""));
  if (all) {
    L.push("", "■ 섹터 비중" + (secs.length ? "" : " — 자료 없음"));
    secs.forEach(x => L.push("- " + x.name + " " + etfPct(x.w)));
    L.push("", "■ 나라 비중" + (ctys.length ? "" : " — 자료 없음"));
    ctys.forEach(x => L.push("- " + x.name + " " + etfPct(x.w)));
  }
  L.push("", "괄호 안 티커는 보유 항목 이름을 시장 탐색 종목 목록의 회사 이름과 똑같을 때만 붙인 것입니다(못 맞추면 비움)."
    + (rows.some(r => r.w != null && r.w < 0) ? " 음수 비중은 레버리지를 위해 빌린 돈(현금 마이너스)입니다." : "")
    + (rows.some(r => r.kind === "swap") ? " 스왑은 운용사가 은행과 맺은 파생 계약으로, 주식을 직접 들고 있는 것이 아닙니다." : ""));
  L.push("출처: " + src + " · " + (d.fetched_utc || "–") + " UTC 받음" + (d.collected_at_kst ? "(" + d.collected_at_kst + " 한국시간)" : "") + ". " + (d.asof_note ? d.asof_note + ". " : "") + "구성 정보를 옮긴 것이며 전망·평가·추천이 아닙니다.", ETFX_FOOT);
  return L.join("\n");
}
// 2027-01-02 02:50 개발 작업: "앱으로 보내기"(휴대폰 공유 창). 공유 창 제목 — 티커 · ETF 이름 · "구성 표" · 범위 · 보유 항목 수.
// 예: "QQQ Invesco QQQ Trust 구성 표 · 보유 항목 10개" / "SPY 구성 표 · 섹터 · 나라까지 · 보유 항목 10개" / 0 개면 개수 빠짐, 티커가 없으면 "ETF 구성 표"
function etfxShareTitle(sym, name, span, n) {
  const c = v => String(v == null ? "" : v).replace(/\s+/g, " ").trim(), k = Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
  const head = [c(sym), c(name)].filter(Boolean).join(" "), parts = [head ? head + " 구성 표" : "ETF 구성 표"];
  if (span === "all") parts.push("섹터 · 나라까지");
  if (k) parts.push("보유 항목 " + k + "개");
  return parts.join(" · ");
}
// 공유 결과: err 없으면 "ok" · AbortError(공유 창 닫음) "cancel" · 그 밖(막힌 곳 · 공유 기능 없음) "copy". coexport.js coexShareOutcome 과 같은 규칙(그 파일이 없어도 돌게 따로 둠)
function etfxShareOutcome(err) {
  if (err == null) return "ok";
  const n = typeof err === "string" ? err : err && err.name;
  return n === "AbortError" ? "cancel" : "copy";
}
if (typeof module !== "undefined") module.exports = { ETFX_FMTS, ETFX_SPANS, etfxRows, etfxText, etfxCell, etfxShareTitle, etfxShareOutcome };

if (typeof document !== "undefined") (() => {
  const view = document.getElementById("xCoView");
  if (!view || typeof CO === "undefined" || typeof ETF_STATE === "undefined") return;
  const mk = (tag, id, cls, text) => { const e = document.createElement(tag); if (id) e.id = id; if (cls) e.className = cls; if (text != null) e.textContent = text; if (tag === "button") e.type = "button"; return e; };
  const css = mk("style", "etfxStyle"); css.textContent = "#etfxBox{display:flex;flex-direction:column;gap:10px;min-width:0;margin:4px 0 8px}#etfxBox>.wbtn{align-self:flex-start}#etfxPanel{display:flex;flex-direction:column;gap:10px;min-width:0}#etfxPanel[hidden]{display:none}#etfxBox .seg{align-self:flex-start;flex-wrap:wrap}#etfxBox .seg button{min-height:40px}#etfxBox textarea{width:100%;box-sizing:border-box;font:12px/1.5 ui-monospace,monospace;min-height:150px}#etfxBox .etfxa{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px}#etfxBox p{overflow-wrap:anywhere}";
  document.head.appendChild(css);
  const LBL = "구성 표 내보내기";
  const box = mk("section", "etfxBox", "wxbox"), btn = mk("button", "etfxBtn", "wbtn", LBL + " ▾"), panel = mk("div", "etfxPanel", "wxpanel");
  box.setAttribute("aria-label", LBL); panel.hidden = true; btn.setAttribute("aria-expanded", "false"); btn.setAttribute("aria-controls", "etfxPanel");
  let fmt = "text", span = "top", sym = null;
  const say = mk("span", "etfxState", "wqstate"); say.setAttribute("role", "status");
  const seg = (label, opts, get, put) => { const g = mk("div", "", "seg"); g.setAttribute("role", "group"); g.setAttribute("aria-label", label);
    opts.forEach(([v, w]) => { const b = mk("button", "", "", w); b.dataset.v = v; b.setAttribute("aria-pressed", String(v === get())); b.addEventListener("click", () => { put(v); [...g.children].forEach(c => c.setAttribute("aria-pressed", String(c === b))); say.textContent = ""; fill(); }); g.appendChild(b); });
    return g; };
  const ta = mk("textarea", "etfxText"); ta.readOnly = true; ta.rows = 9; ta.spellcheck = false; ta.setAttribute("aria-label", "내보낼 ETF 구성 글");
  const acts = mk("div", "", "etfxa"), copy = mk("button", "etfxCopy", "wbtn on", "복사"), share = mk("button", "etfxShare", "wbtn", "앱으로 보내기"), note = mk("p", "etfxNote", "wqnote");
  share.hidden = typeof navigator === "undefined" || typeof navigator.share !== "function";   // 공유 기능이 없는 브라우저(대개 PC)에서는 숨김
  acts.append(copy, share, say);
  panel.append(seg("형식", ETFX_FMTS, () => fmt, v => { fmt = v; }), seg("범위", ETFX_SPANS, () => span, v => { span = v; }), ta, acts, note);
  box.append(btn, panel);
  const dOf = () => { const d = CO.sym && ETF_STATE.d ? ETF_STATE.d[CO.sym] : null; return d && typeof d === "object" && Array.isArray(d.top) ? d : null; };
  const smapOf = () => { try { return typeof X !== "undefined" && X.data && Array.isArray(X.data.items) && typeof etfSymMap === "function" ? etfSymMap(X.data.items) : null; } catch (e) { return null; } };
  function fill() {
    if (panel.hidden) return;
    const d = dOf(), t = d ? etfxText(d, { fmt, span, smap: smapOf(), now: Date.now() }) : "";
    if (ta.value !== t) { ta.value = t; ta.scrollTop = 0; say.textContent = ""; }
    ta.style.whiteSpace = fmt === "csv" ? "pre" : "pre-wrap"; ta.hidden = !t; copy.disabled = !t; share.disabled = !t;
    const n = d ? d.top.length : 0, ns = d && Array.isArray(d.sectors) ? d.sectors.length : 0, nc = d && Array.isArray(d.countries) ? d.countries.length : 0;
    note.textContent = !t ? "내보낼 구성 값이 없습니다."
      : "보유 항목 " + n + "개" + (span === "all" ? " · 섹터 " + ns + "개 · 나라 " + nc + "개" : "")
        + (fmt === "csv" ? " · 표 프로그램에 붙여 넣을 때. 한 줄에 한 항목(section 칸: holding 보유 · sector 섹터 · country 나라), 비중은 %, 시가는 달러 원값, 없는 칸은 빈칸" : " · 화면과 같은 % 글. 기본 정보 · 출처 · 받은 시각이 함께 들어감");
  }
  function place() {
    const d = dOf();
    let foot = null;
    if (d) {
      const h = [...view.querySelectorAll("h3.etfh")].find(e => /^비중 큰 보유 항목/.test((e.textContent || "").trim()));
      let e = h ? h.nextElementSibling : null;
      while (e && !(e.tagName === "UL" && e.classList.contains("etflist")) && !/^H[23]$/.test(e.tagName)) e = e.nextElementSibling;
      if (e && e.tagName === "UL") { const f = e.nextElementSibling; foot = f && f.classList.contains("foot") ? f : e; }
    }
    if (!foot) { if (box.isConnected) box.remove(); return; }
    if (sym !== d.sym) { sym = d.sym; panel.hidden = true; btn.setAttribute("aria-expanded", "false"); btn.textContent = LBL + " ▾"; say.textContent = ""; ta.value = ""; }
    const ex = foot.nextElementSibling, anchor = ex && ex.classList.contains("uimore") ? ex : foot;
    if (anchor.nextElementSibling !== box) anchor.after(box);
    fill();
  }
  let busy = false;
  const mo = new MutationObserver(() => { if (busy) return; busy = true; try { place(); } catch (e) { /* 내보내기 단추만 빠짐 */ } busy = false; mo.takeRecords(); });
  mo.observe(view, { childList: true });
  btn.addEventListener("click", () => { panel.hidden = !panel.hidden; btn.setAttribute("aria-expanded", String(!panel.hidden)); btn.textContent = panel.hidden ? LBL + " ▾" : LBL + " 접기 ▴"; say.textContent = ""; fill(); });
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
  // 앱으로 보내기(2027-01-02 02:50): 글상자와 같은 글(고른 형식 · 범위 그대로)을 휴대폰 공유 창으로. 닫으면 취소 알림만, 막히면 같은 글을 대신 복사
  share.addEventListener("click", async () => {
    const t = ta.value; if (!t) { say.textContent = "보낼 글이 없습니다."; say.className = "wqstate warn"; return; }
    const d = dOf(); let err = null;
    try { if (typeof navigator.share !== "function") throw new Error("no share"); await navigator.share({ title: etfxShareTitle(d ? d.sym : "", d ? d.name : "", span, d ? d.top.length : 0), text: t }); } catch (x) { err = x || new Error("share failed"); }
    const r = etfxShareOutcome(err);
    if (r === "ok") { say.textContent = "공유 창으로 보냈습니다(고른 앱에서 확인해 주세요)."; say.className = "wqstate ok"; return; }
    if (r === "cancel") { say.textContent = "보내기를 취소했습니다."; say.className = "wqstate"; return; }
    const ok = await copyText(t);
    say.textContent = ok ? "이 화면에서는 앱으로 보내기가 막혀 대신 복사했습니다. 붙여 넣으면 됩니다." : "앱으로 보내기와 자동 복사가 모두 막혔습니다. 글상자를 길게 눌러 ‘전체 선택 → 복사’ 해 주세요."; say.className = "wqstate " + (ok ? "ok" : "warn");
  });
  try { place(); } catch (e) { /* 처음에는 화면이 비어 있음 */ }
})();
