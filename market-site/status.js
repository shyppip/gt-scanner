// 데이터 상태: 저장된 시세가 얼마나 최신인지 사실대로 보여 준다.
//  - 맨 위 "데이터 상태" 버튼: 지금 미국 동부시간·한국시간, 장 상태, 가장 최근에 끝난 거래일, 종목별 마지막 시세일과 늦은 거래일 수, 다른 자료의 기준일·출처.
//  - 차트 탭: 지금 보는 종목의 시세가 늦으면 종목 줄 아래에 알림.
// 장 시간과 휴장일은 뉴욕증권거래소(NYSE)가 발표한 2026~2028년 일정(nyse.com "Holidays & Trading Hours")을 옮겨 둔 것이다.
// 여기 숫자는 날짜 계산일 뿐이며 시세를 새로 만들거나 추정하지 않는다.
const US_HOLIDAYS = new Set([
  "2026-01-01", "2026-01-19", "2026-02-16", "2026-04-03", "2026-05-25", "2026-06-19", "2026-07-03", "2026-09-07", "2026-11-26", "2026-12-25",
  "2027-01-01", "2027-01-18", "2027-02-15", "2027-03-26", "2027-05-31", "2027-06-18", "2027-07-05", "2027-09-06", "2027-11-25", "2027-12-24",
  "2028-01-17", "2028-02-21", "2028-04-14", "2028-05-29", "2028-06-19", "2028-07-04", "2028-09-04", "2028-11-23", "2028-12-25"
]);
const US_EARLY_CLOSE = new Set(["2026-11-27", "2026-12-24", "2027-11-26", "2028-07-03", "2028-11-24"]);   // 오후 1시(동부)에 일찍 끝나는 날
const CALENDAR_UNTIL = "2028-12-31";   // 이 날짜 뒤로는 휴장일 목록이 없어 주말만 가려낸다
const DOW_KO = ["일", "월", "화", "수", "목", "금", "토"];

// ── 계산만 하는 함수 (node 로 따로 테스트한다) ──
const ymdOf = dt => dt.getUTCFullYear() + "-" + String(dt.getUTCMonth() + 1).padStart(2, "0") + "-" + String(dt.getUTCDate()).padStart(2, "0");
const dateOf = ymd => new Date(ymd + "T00:00:00Z");
const dowOf = ymd => dateOf(ymd).getUTCDay();
const shiftDay = (ymd, n) => { const d = dateOf(ymd); d.setUTCDate(d.getUTCDate() + n); return ymdOf(d); };
const isTradingDay = ymd => { const w = dowOf(ymd); return w !== 0 && w !== 6 && !US_HOLIDAYS.has(ymd); };
const closeMinute = ymd => (US_EARLY_CLOSE.has(ymd) ? 13 * 60 : 16 * 60);

// 어떤 순간을 주어진 시간대의 달력 날짜·시각으로 바꾼다 → { ymd, min(자정부터 분), dow }
function zoneParts(date, timeZone) {
  const parts = {};
  new Intl.DateTimeFormat("en-US", { timeZone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" })
    .formatToParts(date).forEach(p => { parts[p.type] = p.value; });
  const ymd = parts.year + "-" + parts.month + "-" + parts.day;
  return { ymd, min: (+parts.hour % 24) * 60 + +parts.minute, dow: dowOf(ymd) };
}
// 미국 동부시간 기준 장 상태: holiday(주말·휴장일) | pre(프리마켓 04:00~09:30) | regular(정규장) | after(애프터마켓 ~20:00) | closed(그 밖의 시간)
function sessionOf(ymd, min) {
  if (!isTradingDay(ymd)) return "holiday";
  const close = closeMinute(ymd);
  if (min < 4 * 60) return "closed";
  if (min < 9 * 60 + 30) return "pre";
  if (min < close) return "regular";
  if (min < (close === 16 * 60 ? 20 * 60 : 17 * 60)) return "after";
  return "closed";
}
// 정규장이 끝난(= 일봉이 확정된) 가장 최근 거래일
function lastCompleteDay(ymd, min) {
  let d = ymd;
  if (!isTradingDay(d) || min < closeMinute(d)) d = shiftDay(d, -1);
  while (!isTradingDay(d)) d = shiftDay(d, -1);
  return d;
}
// from 다음 날부터 to 까지의 거래일 수 (from 이 to 와 같거나 뒤면 0)
function tradingDaysBetween(from, to) {
  let n = 0;
  for (let d = shiftDay(from, 1); d <= to; d = shiftDay(d, 1)) if (isTradingDay(d)) n++;
  return n;
}
const SESSION_KO = { holiday: "휴장일(주말·공휴일)", pre: "프리마켓(정규장 열리기 전)", regular: "정규장 열림", after: "애프터마켓(정규장 마감 후)", closed: "장 닫힘" };
const clockText = p => p.ymd.slice(5).replace("-", "/") + "(" + DOW_KO[p.dow] + ") " + String(Math.floor(p.min / 60)).padStart(2, "0") + ":" + String(p.min % 60).padStart(2, "0");
// 종목별 마지막 시세일 → 늦은 거래일 수. lasts: [{ sym, last }] → [{ sym, last, lag }]
function lagRows(lasts, target) { return lasts.map(x => ({ sym: x.sym, last: x.last, lag: tradingDaysBetween(x.last, target) })); }
function lagText(lag) { return lag <= 0 ? "최신" : lag + "거래일 늦음"; }
// 한 줄 요약: "시세 8종목 · 최신 2 · 늦음 6"
function lagSummary(rows) {
  const late = rows.filter(r => r.lag > 0).length;
  if (!rows.length) return "저장된 시세 없음";
  if (!late) return "시세 " + rows.length + "종목 모두 최신";
  return "시세 " + rows.length + "종목 · 최신 " + (rows.length - late) + " · 늦음 " + late;
}
// 가장 흔한 마지막 시세일 (비교 탭이 처음 고를 종목을 정할 때 쓴다). 같은 수면 더 최근 날짜.
function commonLastDay(lasts) {
  const count = {}; lasts.forEach(x => { count[x.last] = (count[x.last] || 0) + 1; });
  return Object.keys(count).sort((a, b) => count[b] - count[a] || (a < b ? 1 : -1))[0] || null;
}
// 가격 기준 한 줄(data/index.json 의 basis·splits·last_check — 고정 규칙 3·4절). 기록이 없는 종목은 "미확인"으로 센다.
//  예: "분할 조정 · 배당 미조정 · 11종목 대조 2026-12-19 02:55(Alpaca 분할 조정 일봉, 종가 차이 최대 0.01) · 분할 기록: CRWD 2026-07-02 4:1"
//  새 전역 이름을 만들지 않으려고(다른 js 와 이름이 겹치면 그 파일 전체가 안 돈다) 기존 함수 lagSummary 의 속성으로 둔다: lagSummary.basisText(info), lagSummary.ratioText(r)
lagSummary.ratioText = function (r) { const f = x => String(Math.round(x * 100) / 100); return r >= 1 ? f(r) + ":1" : "1:" + f(1 / r); };
lagSummary.basisText = function (info) {
  const ts = (info && info.tickers) || [], done = ts.filter(t => t.basis && t.last_check && t.last_check.at_kst);
  if (!done.length) return "기준 기록 없음";
  const same = done.every(t => t.basis === "split-adjusted, dividends not adjusted");
  const oldest = done.map(t => t.last_check.at_kst).sort()[0], worst = Math.max.apply(null, done.map(t => +t.last_check.max_close_diff || 0));
  const withs = [...new Set(done.map(t => t.last_check.compared_with).filter(Boolean))].join(" / ");
  const splits = [];
  done.forEach(t => (t.splits || []).forEach(s => splits.push(t.sym + " " + s.date + " " + lagSummary.ratioText(+s.ratio))));
  const noSplitCheck = done.filter(t => t.last_check.split_check !== "raw÷split 확인").length;
  return (same ? "분할 조정 · 배당 미조정" : "종목마다 기준이 다름") + " · " + done.length + "종목 대조 " + oldest + "(" + (withs || "대조 자료 기록 없음") + ", 종가 차이 최대 " + worst.toFixed(2) + ")"
    + (ts.length > done.length ? " · 미확인 " + (ts.length - done.length) + "종목" : "")
    + (noSplitCheck ? " · 분할 미확인 " + noSplitCheck + "종목" : "")
    + " · 분할 기록: " + (splits.length ? splits.join(", ") : "저장 기간 안에 없음");
};
if (typeof module !== "undefined") module.exports = { zoneParts, sessionOf, lastCompleteDay, tradingDaysBetween, isTradingDay, shiftDay, lagRows, lagText, lagSummary, commonLastDay, clockText, closeMinute, basisStatusText: lagSummary.basisText, splitRatioText: lagSummary.ratioText };

// ── 화면 ──
const DS = { open: false, uni: null, uniState: "idle", timer: null };
const lastOf = sym => { const r = books[sym].rows; return r[r.length - 1].d; };
function marketNow() {
  const now = new Date(), et = zoneParts(now, "America/New_York"), kst = zoneParts(now, "Asia/Seoul");
  return { et, kst, session: sessionOf(et.ymd, et.min), target: lastCompleteDay(et.ymd, et.min), known: et.ymd <= CALENDAR_UNTIL };
}
// 다른 파일이 쓰는 값: 그 종목 시세가 최신 확정 거래일보다 몇 거래일 늦은지
function lagOf(sym) { return books[sym] ? tradingDaysBetween(lastOf(sym), marketNow().target) : null; }

async function loadStatusUniverse() {   // 시장 탐색 목록의 기준일 (펼칠 때 한 번만 읽는다)
  if (DS.uniState !== "idle") return;
  DS.uniState = "loading";
  try { const res = await fetch("data/universe.json"); if (!res.ok) throw new Error("no file"); DS.uni = await res.json(); DS.uniState = "ok"; }
  catch (e) { DS.uniState = "failed"; }
  paintStatus();
}
function paintStatus() {
  const btn = $("dsBtn"); if (!btn || !order.length) return;
  const m = marketNow(), rows = lagRows(order.map(s => ({ sym: s, last: lastOf(s) })), m.target), late = rows.filter(r => r.lag > 0).length;
  btn.hidden = false;
  btn.className = "dsbtn " + (late ? "warn" : "ok");
  btn.setAttribute("aria-expanded", String(DS.open));
  $("dsSum").textContent = "데이터 상태 · " + lagSummary(rows);
  $("dsArrow").textContent = DS.open ? "접기 ▴" : "자세히 ▾";
  const box = $("dsPanel"); box.hidden = !DS.open;
  if (!DS.open) return;
  const info = typeof indexInfo === "object" && indexInfo ? indexInfo : {}, seen = {};
  (info.tickers || []).forEach(t => { seen[t.sym] = t; });
  const table = rows.map(r => {
    const t = seen[r.sym] || {};
    return `<tr><th scope="row"><button type="button" class="go" data-open="${r.sym}">${r.sym}${books[r.sym].type === "etf" ? "<em>ETF</em>" : ""}</button></th>
      <td class="num">${r.last.slice(5).replace("-", "/")}</td><td class="${r.lag > 1 ? "late" : r.lag === 1 ? "soft" : "up"}">${lagText(r.lag)}</td><td class="num soft">${t.seen ? esc(t.seen) : "–"}</td></tr>`;
  }).join("");
  const uni = DS.uniState === "ok" ? "종목 " + DS.uni.items.length + "개" + (DS.uni.items.some(x => x.type === "etf") ? "(ETF " + DS.uni.items.filter(x => x.type === "etf").length + "개 포함)" : "") + " · 시가총액 기준일 " + (typeof asOfText === "function" ? asOfText(DS.uni) : DS.uni.as_of)
    : DS.uniState === "failed" ? "목록 파일을 읽지 못했습니다" : "읽는 중…";
  const rep = typeof R === "object" && R.state === "ok" ? R.data.date_kst + " 브리핑 · 가져온 시각 " + R.data.fetched_at_kst + " (한국시간)"
    : typeof R === "object" && R.state === "loading" ? "읽는 중…" : "옮겨 둔 브리핑 없음";
  box.innerHTML = `
    <dl class="dsfacts">
      <div><dt>미국 동부시간</dt><dd><b class="num">${clockText(m.et)}</b> · ${SESSION_KO[m.session]}</dd></div>
      <div><dt>한국시간</dt><dd><b class="num">${clockText(m.kst)}</b></dd></div>
      <div><dt>최신 확정 거래일</dt><dd><b class="num">${m.target}</b> (${DOW_KO[dowOf(m.target)]}) — 정규장이 끝나 일봉이 정해진 가장 최근 날${m.known ? "" : " · 이 날짜부터는 휴장일 목록이 없어 주말만 뺐습니다"}</dd></div>
      <div><dt>자동 업데이트</dt><dd>${info.checked_at_kst ? "마지막 확인 <b class=\"num\">" + esc(info.checked_at_kst) + "</b> (한국시간) · 매시간 다시 확인" : "확인 시각 기록 없음"}</dd></div>
    </dl>
    <h2 class="dsh">종목별 일별 시세</h2>
    <div class="tbl"><table class="dstable" aria-label="종목별 시세 기준일">
      <thead><tr><th scope="col">종목</th><th scope="col">마지막 시세일</th><th scope="col">상태</th><th scope="col">출처 저장본</th></tr></thead><tbody>${table}</tbody></table></div>
    <p class="foot">"늦음"은 마지막 시세일부터 최신 확정 거래일까지 빠져 있는 거래일 수입니다. "출처 저장본"은 자동 업데이트가 마지막으로 읽은 출처 페이지가 저장된 날짜(세계표준시)입니다. 출처 페이지가 옛 저장본으로만 열리면 새 시세를 넣지 않고 기다립니다 — 빈 날을 짐작으로 채우지 않습니다. 장중 값은 확정 일봉으로 저장하지 않습니다.</p>
    <h2 class="dsh">다른 자료</h2>
    <dl class="dsfacts">
      <div><dt>일별 시세 출처</dt><dd>${esc(info.source || source || "–")}</dd></div>
      <div><dt>가격 기준</dt><dd>${esc(lagSummary.basisText(info))}</dd></div>
      <div><dt>시장 탐색 목록</dt><dd>${esc(uni)}</dd></div>
      <div><dt>시장 탐색 주가·거래량 요약</dt><dd>${esc(typeof snapStatusText === "function" ? snapStatusText() : "–")}</dd></div>
      <div><dt>기업 기본 정보</dt><dd>${esc(typeof coStatusText === "function" ? coStatusText() : "–")}</dd></div>
      <div><dt>뉴스</dt><dd>${esc(typeof newsStatusText === "function" ? newsStatusText() : "–")}</dd></div>
      <div><dt>보고서</dt><dd>${esc(rep)}</dd></div>
      <div><dt>장 시간·휴장일</dt><dd>뉴욕증권거래소 발표 일정(2026~2028년). 프리마켓 04:00~09:30, 정규장 09:30~16:00, 애프터마켓 16:00~20:00 (미국 동부시간)</dd></div>
    </dl>
    <p class="foot">이 화면의 모든 시세는 저장된 일별 종가이며 실시간이 아닙니다.</p>`;
}
// 차트 탭: 지금 보는 종목의 시세가 늦으면 알린다 (app.js 의 render 가 부른다)
function paintLag() {
  const box = $("lagNote"); if (!box || !state.sym || !books[state.sym]) return;
  const m = marketNow(), last = lastOf(state.sym), lag = tradingDaysBetween(last, m.target);
  box.textContent = lag > 1 ? state.sym + " 시세는 " + last + " 에서 멈춰 있습니다 — 최신 확정 거래일(" + m.target + ")보다 " + lag + "거래일 늦음. 출처 페이지가 그 뒤 값을 아직 보여 주지 않아 넣지 못했습니다."
    : lag === 1 ? state.sym + " 시세는 " + last + " 까지입니다 — " + m.target + " 일봉은 다음 자동 업데이트 때 확인합니다." : "";
}

$("dsBtn").addEventListener("click", () => {
  DS.open = !DS.open;
  clearInterval(DS.timer); DS.timer = null;
  if (DS.open) { loadStatusUniverse(); if (typeof loadCompanyBasic === "function") loadCompanyBasic().then(paintStatus); DS.timer = setInterval(paintStatus, 60000); }   // 펼쳐 둔 동안 시각을 1분마다 고친다
  paintStatus();
});
// 표의 종목을 누르면 차트가 열린다 — compare.js 의 [data-open] 처리(문서 전체)가 맡는다
document.addEventListener("books-ready", () => { paintStatus(); paintLag(); setTimeout(paintStatus, 1500); });   // 보고서 파일이 조금 늦게 읽히므로 한 번 더 그린다
