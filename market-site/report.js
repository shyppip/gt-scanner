// 보고서 탭: Google Drive 의 "미국 증시 테마 모멘텀 브리핑" 요약 파일을 옮겨 둔 data/report.json 을 그대로 보여 준다.
// 여기서는 브리핑에 적힌 내용만 옮긴다. 새 점수·순위·해석을 만들지 않는다.
// 브리핑에 적힌 종목 기준가는 briefBase(app.js)에 넣어 차트 탭이 "브리핑 기준가" 점선으로 그린다.
const R = { data: null, state: "loading", uni: null, uniTried: false };   // state: loading | ok | empty | failed · uni: 시장 탐색 목록(data/universe.json) 티커 Set(2026-12-31 23:10)

// "regular_close 2026-12-16 16:00 ET (stockanalysis.com)" → "2026-12-16 16:00 ET 정규장 종가 (stockanalysis.com)"
function baselineLabel(text) {
  const t = String(text || "").trim();
  if (t.indexOf("regular_close ") === 0) return t.slice(14).replace(/ \(/, " 정규장 종가 (");
  return t.indexOf("close ") === 0 ? t.slice(6).replace(/ \(/, " 종가 (") : t;   // "close 2026-12-17 (GuruFocus …)" → "2026-12-17 종가 (GuruFocus …)"
}

// 2026-12-30 02:50 개발 작업: 옮겨 둔 브리핑이 얼마나 오래됐나. fetched = "YYYY-MM-DD HH:MM"(한국시간), now = ms.
// 돌려주는 것: { h: 지난 시간, days: 지난 날 수(내림), text: "35분 전" · "5시간 전" · "12일 전", stale: RPT_STALE_H 시간 넘게 안 바뀜 } 또는 읽을 수 없으면 null.
// 브리핑은 하루 한 번 나오고 주말에는 쉬므로 금요일 아침 → 월요일 아침(72시간)까지는 오래됐다고 하지 않는다. 미래 시각(기기 시계 어긋남)은 0 으로 본다.
const RPT_STALE_H = 84;
function reportAge(fetched, now) {
  const m = typeof fetched === "string" && /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})$/.exec(fetched.trim()); if (!m || !isFinite(now)) return null;
  const t = Date.parse(m[1] + "-" + m[2] + "-" + m[3] + "T" + m[4] + ":" + m[5] + ":00+09:00"); if (!isFinite(t)) return null;
  const min = Math.max(0, Math.floor((now - t) / 60000)), h = min / 60, days = Math.floor(min / 1440);
  const text = min < 60 ? min + "분 전" : min < 48 * 60 ? Math.floor(min / 60) + "시간 전" : days + "일 전";
  return { h, days, text, stale: h > RPT_STALE_H };
}
// 2026-12-31 23:10 개발 작업: 종목 후보 카드에 "기업 정보" 줄 — 시장 탐색 목록(618종목)에 있는 종목이면 "○○ 정보" 단추(button.ntick data-rptco)를 달아
//  누르면 openCompany(company.js)로 기업 정보(재무 · 회사 소개 · 같은 산업)가 열리고 "← 보고서로 돌아가기"로 돌아온다. 목록에 없으면(NET 등) 줄을 그리지 않는다.
//  sym · inUni(목록에 있고 openCompany 가 있음) → 줄 HTML 또는 "". 티커는 esc() 로 글자로만 넣는다.
function rptCoRow(sym, inUni) {
  const t = typeof sym === "string" ? sym.trim() : ""; if (!t || !inUni) return "";
  return `<div class="rcorow"><dt>기업 정보</dt><dd><button type="button" class="ntick" data-rptco="${esc(t)}" title="${esc(t)} 기업 정보 열기">${esc(t)} 정보</button></dd></div>`;
}
// 2026-12-31 23:31 개발 작업: "테마 순위" 줄마다 "대표 ETF" 줄 — 브리핑 detail 끝 "… / ETF SMH" 의 티커가 시장 탐색 목록에 있으면
//  "SMH 정보" 단추(button.ntick data-rptco, 종목 후보 카드와 같은 클릭 처리)를 달아 누르면 openCompany 로 ETF 정보(구성 · 보수 · 운용자산)가 열린다.
//  목록에 없는 ETF(ITB · IGV 등)는 줄을 그리지 않는다. 티커 찾기는 rptetf.js rteEtfOf 와 같은 규칙(그 함수는 IIFE 안이라 따로 둠).
function rptEtfOf(detail) { const m = /\bETF\s+([A-Z]{2,5})\b/.exec(String(detail || "")); return m ? m[1] : null; }
function rptThCoRow(etf, inUni) {
  const t = typeof etf === "string" ? etf.trim() : ""; if (!t || !inUni) return "";
  return `<div class="rthco"><span>대표 ETF</span><button type="button" class="ntick" data-rptco="${esc(t)}" title="${esc(t)} 종목 정보 열기">${esc(t)} 정보</button></div>`;
}
if (typeof module !== "undefined") module.exports = { baselineLabel, reportAge, rptCoRow, rptEtfOf, rptThCoRow };
if (typeof document !== "undefined") { const st = document.createElement("style"); st.textContent = ".rbanner span.rstale{color:var(--ma5)}.rfacts .rcorow dd{display:flex;align-items:center}.rthco{display:flex;align-items:center;gap:8px;margin-top:6px;font-size:12px;color:var(--soft)}"; document.head.appendChild(st); }   // 오래된 브리핑 경고 색(news.js 의 .nstale 과 같은 색)

async function loadReport() {
  try {
    const res = await fetch("data/report.json");
    if (res.status === 404) { R.state = "empty"; }
    else if (!res.ok) { R.state = "failed"; }
    else {
      const d = await res.json();
      if (!d || !Array.isArray(d.themes) || !Array.isArray(d.stocks) || !(d.themes.length + d.stocks.length)) R.state = "empty";
      else { R.data = d; R.state = "ok"; }
    }
  } catch (e) { R.state = "failed"; }
  if (R.state === "ok") {
    R.data.stocks.forEach(s => { if (s.ticker && typeof s.baseline_price === "number" && s.baseline_price > 0) briefBase[s.ticker] = { price: s.baseline_price, when: baselineLabel(s.baseline_time), date: R.data.date_kst }; });
    if (state.sym) render();   // 차트 탭에 기준가 점선과 버튼을 반영
  }
  renderReport();
  if (R.state === "ok") loadRptUni();
}
// 2026-12-31 23:10: 시장 탐색 목록을 한 번만 읽어 R.uni 에 티커를 담고 다시 그린다(실패하면 조용히 예전 모양 — "기업 정보" 줄 없음).
async function loadRptUni() {
  if (R.uni || R.uniTried) return; R.uniTried = true;
  try { const r = await fetch("data/universe.json"); if (!r.ok) return; const u = await r.json(); const set = new Set(); (u && u.items || []).forEach(x => { if (x && x.sym) set.add(String(x.sym)); }); if (set.size) { R.uni = set; renderReport(); } } catch (e) {}
}

function renderReport() {
  const box = $("reportBody");
  if (R.state === "loading") { box.innerHTML = '<div class="soon"><p>브리핑을 불러오는 중…</p></div>'; return; }
  if (R.state === "failed") { box.innerHTML = '<div class="soon"><span class="state">읽기 실패</span><p>브리핑 요약 파일을 읽지 못했습니다. 페이지를 다시 열어 주세요.</p></div>'; return; }
  if (R.state === "empty") { box.innerHTML = '<div class="soon"><span class="state">내용 없음</span><p>옮겨 둔 브리핑 요약이 아직 없습니다. 매시간 자동 업데이트가 Google Drive 의 최신 요약을 가져옵니다.</p></div>'; return; }
  const d = R.data, age = reportAge(d.fetched_at_kst, Date.now());
  const themes = d.themes.map(t => `<li class="rtheme">
      <div class="rhead"><span class="rrank num">${esc(t.rank)}</span><b>${esc(t.name)}</b></div>
      <div class="rtags"><span>브리핑 점수 <b class="num">${esc(t.score)}</b></span><span>브리핑 판정 <b>${esc(t.rating)}</b></span><span>${esc(t.group)}</span></div>
      <p class="rdetail">${esc(t.detail)}</p>${(() => { const e = rptEtfOf(t.detail); return rptThCoRow(e, !!e && !!R.uni && R.uni.has(e) && typeof openCompany === "function"); })()}</li>`).join("");
  const stocks = d.stocks.map(s => {
    const has = !!books[s.ticker], b = has ? books[s.ticker].rows : null, last = has ? b[b.length - 1] : null;
    const head = `<span class="rrank num">${esc(s.rank)}</span><b>${esc(s.ticker)}</b><small>${esc(s.name)}</small><span class="rrole">${esc(s.role)}</span>`;
    return `<li class="rstock">
      ${has ? `<button type="button" class="rhead rgo" data-sym="${esc(s.ticker)}" aria-label="${esc(s.ticker)} 차트 열기">${head}<i aria-hidden="true">차트 ›</i></button>` : `<div class="rhead">${head}</div>`}
      <dl class="rfacts">
        <div><dt>테마</dt><dd>${esc(s.theme)}</dd></div>
        ${rptCoRow(s.ticker, !!R.uni && R.uni.has(s.ticker) && typeof openCompany === "function")}
        <div><dt>브리핑 기준가</dt><dd><b class="num">${money(s.baseline_price)}</b> <span class="rwhen">${esc(baselineLabel(s.baseline_time))}</span></dd></div>
        ${has ? `<div><dt>이 화면의 시세</dt><dd><b class="num">${money(last.c)}</b> <span class="rwhen">${last.d} 종가 (저장된 일별 시세)</span></dd></div>` : `<div><dt>이 화면의 시세</dt><dd class="rwhen">이 종목의 시세는 아직 저장되어 있지 않습니다</dd></div>`}
        <div><dt>핵심 촉매</dt><dd>${esc(s.catalyst)}</dd></div>
        <div><dt>다음 일정</dt><dd>${esc(s.next_event)}</dd></div>
      </dl></li>`; }).join("");
  box.innerHTML = `<div class="rbanner"><b>내 브리핑 요약(${esc(d.date_kst)}) 그대로 옮긴 것</b>
      <span>출처: 내 Google Drive 의 「${esc(d.title)}」 요약 파일 ${esc(d.source_file)} · 가져온 시각 ${esc(d.fetched_at_kst)} KST${age ? " (" + esc(age.text) + ")" : ""}</span>${age && age.stale ? `
      <span class="rstale">이 요약은 ${esc(age.text)}에 가져온 뒤로 바뀌지 않았습니다. 그 뒤의 테마 순위 · 종목 후보 · 일정 변화는 여기에 없으니 원문(내 Google Drive)의 최신 요약을 확인해 주세요.</span>` : ""}</div>
    <h2 class="rh">테마 순위 <small>브리핑에 적힌 순서와 점수</small></h2><ol class="rlist">${themes}</ol>
    <h2 class="rh">종목 후보 <small>브리핑에 적힌 순서</small></h2><ol class="rlist">${stocks}</ol>
    <p class="foot">순위·점수·판정·촉매·일정은 모두 내 브리핑에 적힌 내용을 옮긴 것이며, 이 화면이 새로 계산하거나 보탠 것이 없습니다. "이 화면의 시세"만 저장된 일별 시세에서 가져온 값이고 브리핑 기준가와 기준일이 다를 수 있습니다. 브리핑의 무효화 조건·거시 지표·ETF 표는 옮기지 않았으니 원문에서 확인하세요.</p>`;
}

$("reportBody").addEventListener("click", e => {
  const co = e.target.closest("button[data-rptco]"); if (co) { if (typeof openCompany === "function") { if (typeof X !== "undefined") X.msg = ""; openCompany(co.dataset.rptco); } return; }   // 2026-12-31 23:10: 기업 정보
  const go = e.target.closest(".rgo"); if (go) openChart(go.dataset.sym); });
onShow.report = renderReport;
document.addEventListener("books-ready", () => { loadReport(); });
document.addEventListener("books-failed", () => { loadReport(); });
