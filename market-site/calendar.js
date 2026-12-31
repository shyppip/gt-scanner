// calendar.js — "일정" 탭 (2026-12-18, 사용자 요청: 세이브 앱의 투자 캘린더 같은 기능).
// data/events.json 을 읽어 앞으로의 경제 지표·연준 회의·실적 발표·휴장일을 날짜순으로 보여 준다. 예측·추천은 만들지 않는다.
// 날짜·시각은 미국 동부 기준으로 저장하고, 화면에는 한국시간으로 바꿔 적는다(rtEtMs 는 intraday.js 의 것). 글자는 textContent 로만 넣는다.
// 계산만 하는 calKst·calPick 은 node 로 테스트할 수 있다.
const CAL_KINDS = { econ: "경제 지표", fed: "연준", earn: "실적", div: "배당", holiday: "휴장" };   // div(배당)는 2026-12-19 21:31 개발 작업 — data/dividends.json
// 미국 동부 날짜·시각 → 한국시간 글자. etMs: (글자) => UTC 밀리초
function calKst(date, timeEt, etMs) {
  const wd = ["일", "월", "화", "수", "목", "금", "토"], p = n => String(n).padStart(2, "0");
  if (!timeEt) { const d = new Date(date + "T12:00:00Z"); return { day: (d.getUTCMonth() + 1) + "/" + d.getUTCDate() + "(" + wd[d.getUTCDay()] + ")", time: "", ms: Date.parse(date + "T12:00:00Z"), us: true }; }
  const ms = etMs(date + " " + timeEt); if (!isFinite(ms)) return calKst(date, null, etMs);
  const k = new Date(ms + 9 * 3600000);
  return { day: (k.getUTCMonth() + 1) + "/" + k.getUTCDate() + "(" + wd[k.getUTCDay()] + ")", time: p(k.getUTCHours()) + ":" + p(k.getUTCMinutes()), ms, us: false };
}
// 일정 카드 티커 단추(2026-12-31 22:31 개발 작업 — 목록 9 · 로드맵 J): 저장된 일봉이 있으면 "○○ 차트"(예전 그대로),
//  없지만 시장 탐색 목록(data/universe.json)에 있는 종목이면 "○○ 정보" 단추 → 기업 정보(company.js openCompany, "← 일정으로" 돌아옴).
//  둘 다 아니면 예전처럼 흐린 글자. sym · hasBook · inUni(참/거짓) → {kind:"chart"|"co"|"off"|"", text}
function calTickAct(sym, hasBook, inUni) {
  const s = typeof sym === "string" ? sym.trim() : ""; if (!s) return { kind: "", text: "" };
  if (hasBook) return { kind: "chart", text: s + " 차트" };
  if (inUni) return { kind: "co", text: s + " 정보" };
  return { kind: "off", text: s };
}
// 거르기: kind("all" 또는 종류), mine(관심종목 실적만), 지난 일정은 뺀다(하루 여유)
function calPick(items, kind, mine, watch, now) {
  const w = new Set(watch || []), day = new Date(now - 30 * 3600000).toISOString().slice(0, 10);
  return (Array.isArray(items) ? items : []).filter(it => it && typeof it.date === "string" && it.date >= day && typeof it.title === "string" && CAL_KINDS[it.kind])
    .filter(it => kind === "all" || it.kind === kind).filter(it => !mine || (it.kind !== "earn" && it.kind !== "div") || w.has(it.sym));
}
// 증시 영향 중요도(별 1~5). 결과를 예측하는 값이 아니라 "보통 시장 전체가 얼마나 크게 반응하는 종류의 일정인가"를 이 화면이 정한 규칙으로 매긴 것.
// 경제 지표·연준은 일정 이름으로, 실적은 회사 시가총액(capB, 10억 달러)으로, 휴장은 거래가 없거나 짧다는 점만 반영한다. 규칙은 화면 아래 '별 기준'에 그대로 적는다
const CAL_RULES = [
  [5, "fed", /금리 결정|FOMC 회의/, "연준 금리 결정"], [5, "econ", /CPI|소비자물가/, "소비자물가(CPI)"], [5, "econ", /고용보고서|비농업/, "고용보고서"],
  [4, "econ", /PCE/, "PCE 물가"], [4, "econ", /GDP.*(속보|1차)/, "GDP 속보치"], [4, "fed", /의장.*(기자회견|증언)|잭슨홀/, "연준 의장 회견·증언"],
  [3, "econ", /PPI|생산자물가/, "생산자물가(PPI)"], [3, "econ", /소매판매/, "소매판매"], [3, "econ", /ISM|PMI/, "ISM 제조업·서비스업"], [3, "fed", /의사록/, "FOMC 의사록"],
  [2, "econ", /GDP/, "GDP 잠정·확정치"], [2, "econ", /고용비용|실업수당|JOLTS|구인/, "고용비용·실업수당·구인"], [2, "fed", /연설|발언/, "연준 인사 발언"], [1, "holiday", /조기 폐장/, "조기 폐장(오후 1시 마감)"], [2, "holiday", /휴장/, "휴장일(거래 없음)"],
  [1, "econ", /무역수지|주택|내구재|소비자심리|산업생산/, "무역·주택·내구재 등"], [1, "div", /배당/, "개별 종목 배당락·지급(시장 전체 영향 작음)"]];
const CAL_CAP = [[1000, 5, "시가총액 1조 달러 이상"], [300, 4, "3,000억 달러 이상"], [100, 3, "1,000억 달러 이상"], [20, 2, "200억 달러 이상"], [0, 1, "200억 달러 미만"]];
function calStars(it, capB) {
  if (!it) return { n: 1, why: "" };
  if (it.kind === "earn") { const c = +capB; if (!(capB > 0)) return { n: 2, why: "시가총액 자료 없음 — 기본값 2(시장 탐색 목록 밖 종목)" }; for (const [min, n, why] of CAL_CAP) if (c >= min) return { n, why: why + " ($" + Math.round(c).toLocaleString("en-US") + "B)" }; return { n: 1, why: CAL_CAP[4][2] }; }
  const t = String(it.title || "") + " " + String(it.note || ""); for (const [n, kind, re, why] of CAL_RULES) if (it.kind === kind && re.test(t)) return { n, why };
  return { n: it.kind === "fed" ? 3 : it.kind === "holiday" ? 1 : 2, why: "그 밖의 " + (CAL_KINDS[it.kind] || "일정") };
}
const calStarText = n => "★★★★★".slice(0, n) + "☆☆☆☆☆".slice(0, 5 - n);

// ── 시장이 본 확률 (2026-12-18 사용자 요청) — Kalshi 예측 시장 공개 시세를 Stock Relay 커넥터(kx: 경로)로 받는다. 읽기 전용, 키·가입 없음.
// 가격 $0.82 = 시장 참가자들이 매긴 확률 약 82%. 확률은 매수·매도 호가의 중간값(호가 차이가 0.10 넘게 벌어지면 마지막 체결가).
const KX_SERIES = [["fed", "KXFEDDECISION", "금리 결정"], ["cpi", "KXCPI", "CPI 전월 대비"], ["cpi", "KXCPIYOY", "CPI 전년 대비"], ["jobs", "KXPAYROLLS", "비농업 일자리"]];
const KX_FED = { C26: "0.25%p 넘게 인하", C25: "0.25%p 인하", H0: "동결", H25: "0.25%p 인상", H26: "0.25%p 넘게 인상" };
function kxP(m) {
  const b = +m.yes_bid_dollars || 0, a = +m.yes_ask_dollars || 0, l = +m.last_price_dollars || 0;
  if (a > 0 && a - b <= 0.10) return (a + b) / 2; return l > 0 ? l : (a + b) / 2;
}
function kxPrev(m) { const b = +m.pb || 0, a = +m.pa || 0; return a > 0 ? (a + b) / 2 : null; }   // 하루 전 호가 중간값
function kxEtDay(iso) { return new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date(iso)); }
function kxExclusive(markets) {   // 서로 겹치지 않는 결과(금리 결정): 합이 100% 가 되게 맞춘다
  const r = markets.map(m => ({ key: String(m.ticker).split("-").pop(), label: KX_FED[String(m.ticker).split("-").pop()] || m.yes_sub_title, p: kxP(m) })), t = r.reduce((s, x) => s + x.p, 0) || 1;
  return r.map(x => ({ ...x, p: x.p / t })).sort((x, y) => y.p - x.p);
}
function kxLadder(markets) {   // "X 넘을까" 사다리: 기준값 순으로 줄 세우고, 위로 갈수록 확률이 커지지 않게 다듬은 뒤 50% 지점을 찾는다
  const r = markets.map(m => ({ x: m.floor_strike != null ? +m.floor_strike : parseFloat(String(m.ticker).split("-T").pop()), p: kxP(m) })).filter(v => isFinite(v.x)).sort((a, b) => a.x - b.x);
  for (let i = 1; i < r.length; i++) r[i].p = Math.min(r[i].p, r[i - 1].p);
  let med = null;
  for (let i = 1; i < r.length; i++) if (r[i - 1].p >= 0.5 && r[i].p < 0.5) { const a = r[i - 1], b = r[i]; med = a.x + (a.p - 0.5) / ((a.p - b.p) || 1) * (b.x - a.x); break; }
  const key = r.filter(v => v.p >= 0.05 && v.p <= 0.95), pick = key.length > 5 ? key.filter((v, i) => i % Math.ceil(key.length / 5) === 0) : key;
  return { steps: r, med, show: pick };
}
// ── 값이 앞 낱말과 떨어지지 않게(2026-12-26 19:10 개발 작업, 로드맵 J) — "기준일 2026-12-28" · "주당 $0.65" · "배당수익률 1.23%" 처럼
// 짧은 낱말(6자 이하) + 띄어쓰기 + 값(날짜 · $ · % 숫자, 뒤 조사 2자까지)과 괄호 날짜 "(2026-10-14)과"를 span.calnb(줄 안 바꿈)로 감싼다. 글자(textContent)는 그대로.
// 알림 글(.calnote)은 한글을 띄어쓰기에서 꺾는다(keep-all, 긴 낱말은 anywhere 로 잘림).
const CAL_GLUE = /[가-힣A-Za-z]{1,6} (?:\d{4}-\d{2}-\d{2}[가-힣]{0,2}|\$[\d.,]+|[+\u2212-]?[\d.,]+%)|\(\d{4}-\d{2}-\d{2}\)[가-힣]{0,3}/g;
function calGlue(node) {
  if (!node || typeof document === "undefined") return node;
  [...node.childNodes].forEach(t => {
    if (t.nodeType !== 3) return;
    const s = t.data; CAL_GLUE.lastIndex = 0; if (!CAL_GLUE.test(s)) return; CAL_GLUE.lastIndex = 0;
    const f = document.createDocumentFragment(); let at = 0, m;
    while ((m = CAL_GLUE.exec(s))) {
      if (m.index > at) f.appendChild(document.createTextNode(s.slice(at, m.index)));
      const sp = document.createElement("span"); sp.className = "calnb"; sp.textContent = m[0]; f.appendChild(sp); at = m.index + m[0].length;
    }
    if (at < s.length) f.appendChild(document.createTextNode(s.slice(at)));
    node.replaceChild(f, t);
  });
  return node;
}
// ── 배당 일정 (2026-12-19 21:31 개발 작업, 로드맵 Q "배당 일정") — data/dividends.json(회사가 발표한 배당만, 추정 없음)을 일정 줄로 바꾼다.
// 배당락일(ex) 줄: 앞으로 올 것만. 지급일(pay) 줄: 배당락일이 이미 지났고 지급일이 앞으로 올 때만(같은 배당을 두 번 세지 않게).
// 금액은 공급자가 준 주당 금액 그대로(분할 조정 안 함). 직전 배당과 견줄 때는 두 날짜 사이에 index.json 의 분할 기록이 있으면 견주지 않는다.
const calDivUsd = a => "$" + (Math.abs(a * 100 - Math.round(a * 100)) < 1e-6 ? a.toFixed(2) : String(+a.toFixed(5)));   // 센트 단위면 2자리, 아니면 받은 자릿수(최대 5)
function calDivPrev(hist, i, splits) {   // hist[i] 바로 앞(더 오래된) 배당과 견준 글자. 분할이 사이에 끼면 견주지 않는다
  const a = hist[i], b = hist[i + 1]; if (!a || !b || !(b.amount > 0)) return "";
  if ((splits || []).some(sp => sp && sp.date > b.ex && sp.date <= a.ex)) return "직전 배당(" + b.ex + ")과는 사이에 주식 분할이 있어 견주지 않음";
  const d = a.amount - b.amount, pct = d / b.amount * 100;
  return Math.abs(d) < 1e-9 ? "직전 배당(" + b.ex + ")과 같은 금액" : "직전 배당 " + calDivUsd(b.amount) + "(" + b.ex + ")보다 " + (d > 0 ? "+" : "\u2212") + Math.abs(pct).toFixed(1) + "%";
}
function calDivEvents(div, splitsOf, now) {
  const day = new Date(now - 30 * 3600000).toISOString().slice(0, 10), out = [], D = /^\d{4}-\d{2}-\d{2}$/;
  const syms = div && div.symbols && typeof div.symbols === "object" ? div.symbols : {};
  Object.keys(syms).sort().forEach(sym => {
    const s = syms[sym], hist = (s && Array.isArray(s.history) ? s.history : []).filter(h => h && D.test(h.ex) && h.amount > 0).sort((a, b) => a.ex < b.ex ? 1 : -1);
    const splits = typeof splitsOf === "function" ? splitsOf(sym) : [], src = (s.source || "출처 미확인") + " · " + (s.fetched_kst || "–") + " 받음";
    hist.forEach((h, i) => {
      const more = [h.pay && D.test(h.pay) ? "지급일 " + h.pay : "지급일 미확인", h.record ? "기준일 " + h.record : "", h.declared ? "발표 " + h.declared : "발표일 미확인"].filter(Boolean).join(" · ");
      const prev = calDivPrev(hist, i, splits);
      if (h.ex >= day) out.push({ date: h.ex, time_et: null, when: "", kind: "div", sym, div: "ex", amount: h.amount,
        title: sym + " 배당락일 — 주당 " + calDivUsd(h.amount),
        note: "이 날 전 거래일 장 마감까지 갖고 있던 주식에 배당이 나옵니다(이 날 산 주식은 받지 못함). " + more + (prev ? " · " + prev : ""), src });
      else if (h.pay && D.test(h.pay) && h.pay >= day) out.push({ date: h.pay, time_et: null, when: "", kind: "div", sym, div: "pay", amount: h.amount,
        title: sym + " 배당 지급일 — 주당 " + calDivUsd(h.amount),
        note: "배당락일 " + h.ex + "에 확정된 배당이 지급되는 날(증권사 입금은 하루 이틀 늦을 수 있음)." + (prev ? " " + prev : ""), src });
    });
  });
  return out;
}
// 종목별 요약: 최근 배당 · 다음 배당(발표된 것만) · 최근 1년 배당 횟수와 합(분할이 1년 안에 있으면 합을 내지 않음)
function calDivSummary(div, splitsOf, now) {
  const today = new Date(now).toISOString().slice(0, 10), yearAgo = new Date(now - 365 * 86400000).toISOString().slice(0, 10), D = /^\d{4}-\d{2}-\d{2}$/;
  const syms = div && div.symbols && typeof div.symbols === "object" ? div.symbols : {};
  return Object.keys(syms).sort().map(sym => {
    const s = syms[sym], hist = (s && Array.isArray(s.history) ? s.history : []).filter(h => h && D.test(h.ex) && h.amount > 0).sort((a, b) => a.ex < b.ex ? 1 : -1);
    const past = hist.filter(h => h.ex < today), next = hist.filter(h => h.ex >= today).pop() || null, last = past[0] || null;
    // 배당락일은 해마다 며칠씩 움직여, 365일 창에 분기 배당이 5번 또는 3번만 들어오는 날이 있다(예: AVGO 2025-12-22·2026-12-21) → 마지막 배당락일(1년 안)에서 거꾸로 350일 안의 것을 센다(2026-12-22)
    const from = last ? new Date(Date.parse(last.ex) - 350 * 86400000).toISOString().slice(0, 10) : "", yr = last && last.ex >= yearAgo ? past.filter(h => h.ex > from) : [], since = yr.length && yr[yr.length - 1].ex < yearAgo ? yr[yr.length - 1].ex : yearAgo, splits = typeof splitsOf === "function" ? splitsOf(sym) : [];
    const splitIn = splits.some(sp => sp && sp.date >= since && sp.date <= today);
    const sum = yr.length && !splitIn ? Math.round(yr.reduce((t, h) => t + h.amount, 0) * 100000) / 100000 : null;
    return { sym, next, last, n12: yr.length, year: yr, sum12: sum, splitIn, yearAgo: since, source: s.source || "", fetched: s.fetched_kst || "" };
  });
}
// 과거 1년 배당수익률(2026-12-19 21:50 개발 작업) = 최근 1년 배당 합 ÷ 저장된 마지막 종가. 세전, 지난 배당 기준(앞으로 받을 배당 추정 아님).
// 쓸 수 있는 조건: ① 1년 합이 있음(1년 안 분할 없음 — calDivSummary) ② 종가가 있음 ③ 저장 일봉이 1년 전보다 앞에서 시작(그래야 index.json 분할 기록이 1년을 덮음).
// 분할이 1년 안에 없으면 분할 조정 종가 = 그날 실제 종가이고 배당도 같은 주식 기준이라 섞이지 않는다.
function calDivYield(sum12, close, firstDay, yearAgo) {
  if (sum12 == null) return null;
  if (!(close > 0)) return { why: "저장된 종가가 없어 배당수익률을 내지 않음" };
  if (!firstDay || !yearAgo || firstDay > yearAgo) return { why: "저장 일봉이 1년이 안 돼 분할 여부를 다 확인하지 못해 배당수익률을 내지 않음" };
  return { pct: sum12 / close * 100 };
}
// ── 한 달 달력(2026-12-22 16:31 개발 작업, 로드맵 Q) — 계산만 하는 함수 ──
// 일정 하나의 달력 칸 = 목록의 날짜 머리와 같은 날: 시각이 있는 일정은 한국 날짜, 시각이 없는 일정(실적·휴장·배당)은 미국 날짜. ms 는 calKst 의 값
// 2026-12-30 02:10 개발 작업: 날짜 머리의 "오늘 · 내일 · n일 뒤". 예전에는 모든 일정을 한국 날짜로 견주고 0 이하를 다 "오늘"이라 해서,
// 미국 날짜 일정(실적·배당·휴장)이 한국 새벽에 하루 앞당겨지고(미국 12/31 이 한국 12/30 새벽에 "내일"), 지난 일정(어제 배당락 등)도 "오늘"로 보였다.
// 이제 미국 날짜 일정(k.us)은 미국 동부 오늘과, 시각이 있는 일정은 한국 오늘과 견주고, 지난 날은 "어제 · 지남" / "n일 전 · 지남".
function calDayRel(k, now) {
  if (!k || !isFinite(k.ms) || !isFinite(now)) return { text: "", past: false, days: NaN };
  let a, b;
  if (k.us) { a = new Date(k.ms).toISOString().slice(0, 10); try { b = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date(now)); } catch (e) { b = new Date(now - 5 * 3600000).toISOString().slice(0, 10); } }
  else { a = calMonthDay(k.ms); b = calMonthDay(now); }
  const days = Math.round((Date.parse(a + "T00:00:00Z") - Date.parse(b + "T00:00:00Z")) / 86400000);
  if (!isFinite(days)) return { text: "", past: false, days: NaN };
  return { days, past: days < 0, text: days < -1 ? (-days) + "일 전 · 지남" : days === -1 ? "어제 · 지남" : days === 0 ? "오늘" : days === 1 ? "내일" : days + "일 뒤" };
}
function calMonthDay(ms) { return new Date(ms + 9 * 3600000).toISOString().slice(0, 10); }
// "2026-12" 에 n 달을 더한 달
function calMonthAdd(ym, n) { const t = +ym.slice(0, 4) * 12 + +ym.slice(5, 7) - 1 + n; return Math.floor(t / 12) + "-" + String(t % 12 + 1).padStart(2, "0"); }
// 일요일부터 시작하는 주 단위 칸. 그 달이 아닌 자리는 null
function calMonthGrid(ym) {
  const y = +ym.slice(0, 4), m = +ym.slice(5, 7), lead = new Date(Date.UTC(y, m - 1, 1)).getUTCDay(), n = new Date(Date.UTC(y, m, 0)).getUTCDate(), cells = Array(lead).fill(null);
  for (let d = 1; d <= n; d++) cells.push(ym + "-" + String(d).padStart(2, "0"));
  while (cells.length % 7) cells.push(null);
  const weeks = []; for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7)); return weeks;
}
// 처음 골라 둘 날: 그 달에서 오늘이나 그 뒤로 일정이 있는 첫날(없으면 "")
function calMonthPick(days, ym, today) { return days.filter(d => d.slice(0, 7) === ym && d >= today).sort()[0] || ""; }
if (typeof module !== "undefined") module.exports = { calMonthDay, calMonthAdd, calMonthGrid, calMonthPick, calKst, calPick, calStars, calStarText, CAL_RULES, CAL_CAP, kxP, kxPrev, kxEtDay, kxExclusive, kxLadder, KX_SERIES, calDivEvents, calDivSummary, calDivPrev, calDivUsd, calDivYield, calTickAct };

// ── 기간 바로가기(2026-12-23 개발 작업) — 목록 보기에서 "이번 주 · 다음 주 · 달" 단추로 그 기간의 첫 날짜 머리로 내려간다. 계산만 하는 함수라 node 로 테스트할 수 있다
// 날짜 글자(yyyy-mm-dd)에 n 일을 더한 날짜 글자
function calJumpAdd(day, n) { return new Date(Date.parse(day + "T00:00:00Z") + n * 86400000).toISOString().slice(0, 10); }
// 그 날이 든 주(월요일 ~ 일요일)의 일요일
function calJumpSunday(day) { const w = new Date(day + "T00:00:00Z").getUTCDay(); return calJumpAdd(day, (7 - w) % 7); }
// days: [{ d: "yyyy-mm-dd"(화면 날짜 머리와 같은 날), big: 별 4개 이상인가 }], today: 오늘(한국 날짜)
// → [{ key: "w0"|"w1"|"m<yyyy-mm>", label, n(일정 수), big(별 4개 이상 수), first(그 기간 첫 날), last }] — 일정이 없는 기간은 뺀다
function calJumpGroups(days, today) {
  if (!Array.isArray(days) || !/^\d{4}-\d{2}-\d{2}$/.test(today || "")) return [];
  const s0 = calJumpSunday(today), s1 = calJumpAdd(s0, 7), out = [], at = {};
  days.filter(x => x && /^\d{4}-\d{2}-\d{2}$/.test(x.d || "")).slice().sort((a, b) => a.d < b.d ? -1 : a.d > b.d ? 1 : 0).forEach(x => {
    const ym = x.d.slice(0, 7), key = x.d <= s0 ? "w0" : x.d <= s1 ? "w1" : "m" + ym;
    let g = at[key];
    if (!g) { const m = +ym.slice(5, 7), far = ym.slice(0, 4) !== today.slice(0, 4) && ym >= calJumpAdd(today, 365).slice(0, 7);
      g = at[key] = { key, label: key === "w0" ? "이번 주" : key === "w1" ? "다음 주" : (far ? ym.slice(2, 4) + "년 " : "") + m + "월" + (ym <= s1.slice(0, 7) ? " 나머지" : ""), n: 0, big: 0, first: x.d, last: x.d }; out.push(g); }
    g.n++; if (x.big) g.big++; g.last = x.d;
  });
  return out;
}
// 단추 글(2026-12-28 개발 작업): "2월 29" 가 2월 29일처럼 읽혀서 "2월 · 29건" 으로 — 기간 이름과 일정 수 사이에 점, 수 뒤에 "건"
function calJumpText(g) { return g && g.label ? g.label + " · " + (Number(g.n) || 0) + "건" : ""; }
if (typeof document !== "undefined") (function () {
  const box = document.getElementById("calBody"); if (!box || typeof onShow === "undefined") return;
  const C = { data: null, state: "loading", kind: "all", mine: false, min: 1, caps: {}, uni: new Set(), rules: false, view: "list", ym: "", day: "" };
  try { if (localStorage.getItem("cal-view") === "month") C.view = "month"; } catch (e) { /* 저장소를 못 쓰면 목록부터 */ }
  // 시장이 본 확률(Kalshi) — 10분마다 한 번만 새로 받는다. 받은 값은 이 기기에 저장해 다음에 바로 보여 준다
  const K = { at: 0, ev: {}, busy: false, err: "", stop: false };   // stop: 연결 안 됨·거절처럼 사용자가 무언가 해야 풀리는 실패면 자동으로 다시 부르지 않는다("다시 받기" 버튼으로만)
  try { const sv = JSON.parse(localStorage.getItem("cal-kx") || "null"); if (sv && sv.at) { K.at = sv.at; K.ev = sv.ev || {}; } } catch (e) {}
  const kxPay = r => (r && typeof r.payload === "string" && r.payload ? r.payload : r && Array.isArray(r.content) ? r.content.filter(c => c && typeof c.text === "string").map(c => c.text).join("\n") : r && r.payload !== undefined ? r.payload : r);
  async function kxLoad(force) {
    if (K.busy || (!force && (K.stop || Date.now() - K.at < 10 * 60000 || Date.now() - (K.tryAt || 0) < 60000))) return; K.busy = true; K.tryAt = Date.now();
    try {
      const mcp = window.claude && window.claude.use ? await window.claude.use("mcp") : null; if (!mcp) { K.err = typeof connNone === "function" ? connNone("Stock Relay", "받습니다") : "Claude 앱에서 이 화면을 열면 받습니다."; K.stop = true; K.noApp = true; return; }
      const ev = {};
      for (const [, ser] of KX_SERIES) {
        const kr = await mcp.callTool("Stock Relay", "alpaca_probe", { symbol: "kx:/events?series_ticker=" + ser + "&status=open&with_nested_markets=true&limit=6" });
        let body;
        if (typeof connRelay === "function") { const g = connRelay(kr, "events"); if (!g.ok) { const er = new Error("relay " + g.why); er.relay = g; throw er; } body = g.body; }   // 2026-12-19 14:50: 못 읽은 값은 한 형식 안내로(아래 catch)
        else { let p = kxPay(kr); if (typeof p === "string") p = JSON.parse(p); body = typeof p.body === "string" ? JSON.parse(p.body) : p.body; }
        ev[ser] = (body && body.events || []).map(e => ({ t: e.event_ticker, m: (e.markets || []).map(m => ({ ticker: m.ticker, yes_sub_title: m.yes_sub_title, floor_strike: m.floor_strike, yes_bid_dollars: m.yes_bid_dollars, yes_ask_dollars: m.yes_ask_dollars, last_price_dollars: m.last_price_dollars, close_time: m.close_time, pb: m.previous_yes_bid_dollars, pa: m.previous_yes_ask_dollars, v24: m.volume_24h_fp })) }));
      }
      K.ev = ev; K.at = Date.now(); K.err = ""; K.stop = false; try { localStorage.setItem("cal-kx", JSON.stringify({ at: K.at, ev })); } catch (e) {} try { dispatchEvent(new Event("cal-kx")); } catch (e) {}
    } catch (e) {   // 2026-12-31 11:50 개발 작업: 코드가 없어도 connWhy 로(영어 원문 대신 같은 형식). 2026-12-19 13:51 개발 작업: 실패를 조용히 넘기지 않고 다른 카드와 같은 형식(ui.js 의 connWhy)으로 일정 탭에 보인다
      const code = e && e.code ? String(e.code) : "";
      K.err = e && e.relay && typeof connRelayWhy === "function" ? connRelayWhy("Stock Relay", e.relay, { what: "Kalshi 확률", again: "'다시 받기'를 누르거나 1분 뒤" }) : typeof connWhy === "function" ? connWhy("Stock Relay", e, { again: "'다시 받기'를 누르면" }) : "받지 못했습니다(" + (code || String(e && e.message || e).replace(/\s+/g, " ").slice(0, 60)) + "). 잠시 뒤 다시 받습니다.";
      if (code && (typeof connStop === "function" ? connStop(code) : /not_connected|reauth|denied|not_in_manifest|approval_required|policy|cancel|not_granted|selection_required/.test(code))) K.stop = true;
    }
    finally { K.busy = false; if (typeof currentTab !== "undefined" && currentTab === "calendar") render();
      // 잠시 응답 없음·도구 오류처럼 기다리면 풀릴 수 있는 실패는 일정 탭을 보고 있으면 1분 뒤 한 번 더 받는다(안내의 "잠시 뒤 다시 받습니다"가 사실이 되게)
      if (K.err && !K.stop) setTimeout(() => { if (typeof currentTab !== "undefined" && currentTab === "calendar" && !document.hidden) kxLoad(); }, 61000); }
  }
  function kxBox(it) {
    const t = String(it.title || ""), want = it.kind === "fed" && /금리 결정/.test(t) ? ["KXFEDDECISION"] : /CPI/.test(t) ? ["KXCPIYOY", "KXCPI"] : /고용보고서/.test(t) ? ["KXPAYROLLS"] : null;
    if (!want) return null;
    const found = want.map(ser => [ser, (K.ev[ser] || []).find(e => e.m.length && kxEtDay(e.m[0].close_time) === it.date)]).filter(x => x[1]);
    const box = el("div", "calmkt");
    if (!found.length) return null;   // 그 날짜의 예측 시장이 아직 안 열렸으면 아무것도 붙이지 않는다
    const hm = new Date(K.at + 9 * 3600000).toISOString().slice(11, 16);
    box.appendChild(el("p", "calmkth", "시장이 본 확률 · Kalshi 예측 시장 · " + hm + " 받음"));
    const bar = (label, p, d) => { const r = el("div", "calbar"); r.appendChild(el("span", "calbl", label)); const tr = el("span", "calbt"), f = el("i"); f.style.width = Math.max(1, Math.round(p * 100)) + "%"; tr.appendChild(f); r.appendChild(tr); const bb = el("b", "num", (p * 100).toFixed(0) + "%"); if (d != null && Math.abs(d) >= 0.005) { const sp = el("small", "", " " + (d > 0 ? "+" : "") + (d * 100).toFixed(0)); sp.style.color = d > 0 ? "var(--up)" : "var(--down)"; sp.style.fontWeight = "400"; bb.appendChild(sp); } r.appendChild(bb); return r; };
    for (const [ser, e] of found) {
      const name = KX_SERIES.find(x => x[1] === ser)[2];
      if (ser === "KXFEDDECISION") { const o = kxExclusive(e.m); box.appendChild(el("p", "calmkts", name + ": 가장 높은 쪽은 " + o[0].label + " " + (o[0].p * 100).toFixed(0) + "%")); const pv = e.m.map(m => kxPrev(m)), tp = pv.reduce((s2, x) => s2 + (x || 0), 0), prevOf = key => { const i = e.m.findIndex(m => String(m.ticker).split("-").pop() === key); return i >= 0 && pv[i] != null && tp > 0 ? pv[i] / tp : null; };
        o.filter(x => x.p >= 0.02).slice(0, 3).forEach(x => { const q = prevOf(x.key); box.appendChild(bar(x.label, x.p, q != null ? x.p - q : null)); });
        const spr = Math.max(...e.m.map(m => (+m.yes_ask_dollars || 0) - (+m.yes_bid_dollars || 0))), v24 = e.m.reduce((s2, m) => s2 + (+m.v24 || 0), 0);
        box.appendChild(el("p", "calmktn", "오른쪽 작은 숫자 = 하루 전보다 변한 %p · 호가 차이 최대 " + Math.round(spr * 100) + "¢ · 24시간 거래 " + Math.round(v24).toLocaleString("ko-KR") + "계약" + (spr > 0.05 ? " (호가가 벌어져 덜 정확할 수 있음)" : ""))); continue; }
      const L = kxLadder(e.m), jobs = ser === "KXPAYROLLS", fmt = v => jobs ? (v / 10000).toFixed(v % 10000 ? 1 : 0) + "만 명" : (v > 0 ? "+" : "") + v.toFixed(1) + "%";
      box.appendChild(el("p", "calmkts", name + (L.med != null ? ": 시장이 본 가운데 값 약 " + (jobs ? (L.med / 10000).toFixed(1) + "만 명" : L.med.toFixed(2) + "%") : "")));
      const pm = {}; e.m.forEach(m => { const x = m.floor_strike != null ? +m.floor_strike : parseFloat(String(m.ticker).split("-T").pop()); pm[x] = kxPrev(m); });
      L.show.forEach(v => box.appendChild(bar(fmt(v.x) + " 넘을 확률", v.p, pm[v.x] != null ? v.p - pm[v.x] : null)));
    }
    box.appendChild(el("p", "calmktn", "돈을 건 사람들의 가격을 확률로 읽은 값입니다. 실제 결과를 보장하지 않으며 매수·매도 판단이 아닙니다."));
    /* 2026-12-19 UI: 막대는 접어 두고 요약 한 줄만 보인다(누르면 펼침, 펼친 상태는 다시 그려도 유지) */
    const key = it.date + "|" + t, det = document.createElement("details"); det.className = "calmkt calfold"; det.open = KX_OPEN.has(key);
    det.addEventListener("toggle", () => { if (det.open) KX_OPEN.add(key); else KX_OPEN.delete(key); });
    const sm = document.createElement("summary"), heads = [...box.querySelectorAll(".calmkts")].map(x => x.textContent);
    sm.appendChild(el("span", "calsumt", heads.join(" · ") || "시장이 본 확률")); sm.appendChild(el("span", "calsumm", "Kalshi · " + hm + " 받음 · 막대 보기"));
    det.appendChild(sm); box.className = "calmktin"; det.appendChild(box);
    return det;
  }
  const KX_OPEN = new Set();
  { const y = document.createElement("style"); y.textContent = ".calcount{margin:-2px 0 0;font-size:12px;color:var(--soft)}.calkxerr{display:flex;flex-direction:column;align-items:flex-start;gap:6px}.calkxerr .tog{min-height:40px}.calfold{display:block}.calfold>summary{list-style:none;cursor:pointer;display:grid;gap:2px;min-height:40px;align-content:center}.calfold>summary::-webkit-details-marker{display:none}.calsumt{font-size:14px;font-weight:600}.calsumm{font-size:12px;color:var(--soft)}.calsumm::after{content:\" ▾\"}.calfold[open] .calsumm::after{content:\" ▴\"}.calmktin{display:grid;gap:6px;margin-top:8px}.calmktin .calmkth{display:none}.calmkt{margin-top:8px;padding:10px 12px;border-radius:12px;background:#13223A;display:grid;gap:6px}.calmkth{margin:0;font-size:12px;color:var(--soft)}.calmkts{margin:2px 0 0;font-size:14px;font-weight:600}.calmktn{margin:0;font-size:11px;color:var(--muted)}.calbar{display:grid;grid-template-columns:minmax(0,9em) 1fr 3.2em;align-items:center;gap:8px;font-size:13px}.calbl{color:var(--soft);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.calbt{height:8px;border-radius:4px;background:#2A3B55;overflow:hidden}.calbt i{display:block;height:100%;background:var(--ma20)}.calbar b{text-align:right;font-weight:600}.calitem.cal-div{border-left-color:var(--vwap)}.caldivl{list-style:none;margin:4px 0 0;padding:0;display:flex;flex-direction:column}.caldivr{border-top:1px dashed var(--line);padding:8px 0;display:flex;flex-direction:column;gap:4px}.caldivh{display:flex;flex-wrap:wrap;align-items:center;gap:4px 10px}.caldivh>b{font-size:14px}.caldivn{font-size:13px;color:var(--ink)}.caldivy{margin:0;font-size:13px;color:var(--ink)}.calnb{white-space:nowrap}.calnote{word-break:keep-all;overflow-wrap:anywhere}"; document.head.appendChild(y); }
  const el = (tag, cls, text) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; return x; };
  const etMs = s => (typeof rtEtMs === "function" ? rtEtMs(s) : NaN);
  const watch = () => { try { return watchItems(order, W.docs).map(x => x.sym); } catch (e) { try { return order.slice(); } catch (e2) { return []; } } };
  // 분할 기록: app.js 가 읽어 둔 data/index.json(indexInfo.tickers[].splits). 저장 일봉 기간 밖(그 전)의 분할은 기록에 없음 — ★ 메모 참고
  const splitsOf = sym => { try { const t = typeof indexInfo !== "undefined" && indexInfo && Array.isArray(indexInfo.tickers) ? indexInfo.tickers.find(x => x && x.sym === sym) : null; return t && Array.isArray(t.splits) ? t.splits : []; } catch (e) { return []; } };
  // 배당 보기의 맨 위 요약 카드: 종목별 최근·다음 배당, 최근 1년 횟수·합, 확인 안 한 종목
  function divCard(now) {
    const card = el("div", "calitem cal-div caldivsum"), rows = C.div ? calDivSummary(C.div, splitsOf, now) : [];
    card.appendChild(el("div", "caltitle", "관심종목 배당 한눈에"));
    if (!C.div) { card.appendChild(el("p", "notice", "배당 자료를 불러오지 못했습니다" + (C.divErr ? " (" + C.divErr + ")" : "") + ". 화면을 다시 열어 주세요.")); return card; }
    const ul = el("ul", "caldivl");
    rows.forEach(r => { const li = el("li", "caldivr"), h = el("div", "caldivh");
      const b = typeof books !== "undefined" && books[r.sym] ? el("button", "ntick", r.sym + " 차트") : el("b", "", r.sym); if (b.tagName === "BUTTON") { b.type = "button"; b.dataset.sym = r.sym; } h.appendChild(b);
      h.appendChild(calGlue(el("span", "caldivn num", r.next ? "다음 배당락 " + r.next.ex + " · 주당 " + calDivUsd(r.next.amount) : "다음 배당 아직 발표 안 됨"))); li.appendChild(h);
      li.appendChild(el("p", "calnote num", (r.last ? "최근 배당락 " + r.last.ex + " · 주당 " + calDivUsd(r.last.amount) : "지난 배당 기록 없음") + " · 최근 1년 " + r.n12 + "번" + (r.sum12 != null ? " · 합 " + calDivUsd(r.sum12) : r.splitIn ? " · 1년 안에 주식 분할이 있어 합을 내지 않음" : "")));
      if (r.sum12 != null) {   // 과거 1년 배당수익률 (calDivYield) — 종가는 app.js 의 저장 일봉(books)
        const bk = typeof books !== "undefined" && books[r.sym] && Array.isArray(books[r.sym].rows) && books[r.sym].rows.length ? books[r.sym].rows : null, lc = bk ? bk[bk.length - 1] : null;
        const y = calDivYield(r.sum12, lc ? lc.c : null, bk ? bk[0].d : "", r.yearAgo);
        if (y) li.appendChild(calGlue(el("p", "caldivy num", y.why ? y.why : "과거 1년 배당수익률 " + y.pct.toFixed(2) + "% — 합 " + calDivUsd(r.sum12) + " ÷ " + lc.d.slice(5).replace("-", "/") + " 종가 $" + lc.c.toFixed(2) + " (세전 · 지난 배당 기준)")));
      }
      ul.appendChild(li); });
    card.appendChild(ul);
    const un = Array.isArray(C.div.unchecked) ? C.div.unchecked : [];
    card.appendChild(el("p", "calwhy", "금액은 주당 배당금(공급자 값 그대로, 분할 조정 안 함)이고 세금 떼기 전입니다. 회사가 발표한 배당만 보이며 다음 배당을 추정하지 않습니다. 「과거 1년 배당수익률」은 최근 1년(배당락일 기준) 배당 합을 저장된 마지막 종가로 나눈 값이며, 1년 안에 주식 분할이 없고 저장 일봉이 1년을 덮을 때만 냅니다. 세전이고 지난 배당 기준이라 앞으로 받을 배당이나 수익을 뜻하지 않습니다."
      + (un.length ? " 배당 자료를 확인하지 않은 종목: " + un.join(", ") + "." : "") + (Array.isArray(C.div.checked_none) && C.div.checked_none.length ? " 확인했지만 배당 기록이 없는 종목: " + C.div.checked_none.join(", ") + "." : "") + " 출처·받은 시각: " + [...new Set(rows.map(r => r.source + " " + r.fetched))].join(" / ") + " 한국시간."));
    return card;
  }
  // 한 달 달력: 날짜 칸마다 종류별 점과 건수, 아래에는 고른 날의 일정(목록과 같은 줄). 거르기 버튼이 그대로 적용된다
  { const y = document.createElement("style"); y.textContent = "#calJump{display:flex;flex-direction:column;gap:6px}#calJump>p{margin:0;font-size:12px;color:var(--soft)}#calJump .nchips .tog{min-height:40px}#calJump .tog small{font-size:11.5px;color:var(--ma5);margin-left:4px}"
    + "#calBody .calday{scroll-margin-top:12px}#calBody .calday:focus{outline:none}#calBody .calday.calhit b{color:var(--ma5)}"; document.head.appendChild(y); }   // 2026-12-23 개발 작업: 기간 바로가기
  { const y = document.createElement("style"); y.textContent = "#calBody .calviewseg{align-self:flex-start}#calBody .calviewseg button{min-height:40px;padding:6px 18px}"
    + ".calmon{background:var(--panel);border-radius:16px;padding:10px 8px 12px;display:flex;flex-direction:column;gap:8px;width:100%;max-width:620px}.calmonh{display:flex;align-items:center;justify-content:space-between;gap:8px}.calmonh b{font-size:16px;font-weight:600}.calmonh button{min-width:44px;min-height:44px;border:1px solid var(--line);border-radius:999px;font-size:14px}.calmonh button:disabled{opacity:.35;cursor:default}"
    + ".calmong{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:3px}.calmong .calmonw{text-align:center;font-size:12px;color:var(--soft);padding:2px 0}"
    + ".calcell{position:relative;min-height:54px;padding:5px 0 4px;border-radius:10px;border:1px solid transparent;display:flex;flex-direction:column;align-items:center;gap:3px;font-size:14px;color:var(--muted)}button.calcell{background:var(--bg);color:var(--ink)}.calcell.today{border-color:var(--ma20)}button.calcell[aria-pressed=\"true\"]{background:var(--ink);color:var(--bg);font-weight:600}"
    + ".caldots{display:flex;justify-content:center;gap:3px;height:7px}.caldots i,.calmonk i{width:7px;height:7px;border-radius:50%;background:var(--soft);flex:0 0 auto}i.cd-econ{background:var(--ma20)}i.cd-fed{background:var(--ma5)}i.cd-earn{background:var(--up)}i.cd-div{background:var(--vwap)}.calcell small{font-size:11px;line-height:1.1;font-weight:400;color:var(--soft)}button.calcell[aria-pressed=\"true\"] small{color:var(--bg)}"
    + ".calmonk{display:flex;flex-wrap:wrap;gap:4px 12px;font-size:12px;color:var(--soft);padding:0 4px}.calmonk span{display:inline-flex;align-items:center;gap:5px}.calmon .foot{padding:0 4px}"; document.head.appendChild(y); }
  function monthBox(entries, now) {
    const today = calMonthDay(now), first = today.slice(0, 7), by = {}; entries.forEach(x => { const d = calMonthDay(x.k.ms); (by[d] = by[d] || []).push(x); });
    const days = Object.keys(by).sort(), end = (days[days.length - 1] || first).slice(0, 7), lastYm = end > first ? end : first;
    if (!C.ym || C.ym < first) { C.ym = first; C.day = ""; } if (C.ym > lastYm) { C.ym = lastYm; C.day = ""; }
    if (!C.day || C.day.slice(0, 7) !== C.ym || !by[C.day]) C.day = calMonthPick(days, C.ym, today);
    const wrap = el("section", "calmon"), h = el("div", "calmonh"), y = +C.ym.slice(0, 4), m = +C.ym.slice(5, 7); wrap.setAttribute("aria-label", "한 달 달력");
    const nav = (step, text, label, off) => { const b = el("button", "", text); b.type = "button"; b.dataset.calym = calMonthAdd(C.ym, step); b.dataset.calstep = String(step); b.setAttribute("aria-label", label); b.disabled = off; return b; };
    const t = el("b", "num", y + "년 " + m + "월"); t.setAttribute("aria-live", "polite");
    h.appendChild(nav(-1, "◀", "이전 달", C.ym <= first)); h.appendChild(t); h.appendChild(nav(1, "▶", "다음 달", C.ym >= lastYm)); wrap.appendChild(h);
    const g = el("div", "calmong"); ["일", "월", "화", "수", "목", "금", "토"].forEach(w => g.appendChild(el("span", "calmonw", w)));
    calMonthGrid(C.ym).forEach(week => week.forEach(d => {
      const ev = d ? by[d] : null, c = el(ev ? "button" : "span", "calcell" + (d === today ? " today" : "")); g.appendChild(c); if (!d) return;
      c.appendChild(el("span", "num", String(+d.slice(8)))); if (d === today) c.setAttribute("aria-current", "date"); if (!ev) return;
      const kinds = Object.keys(CAL_KINDS).filter(k => ev.some(x => x.it.kind === k)), dots = el("span", "caldots"); kinds.forEach(k => dots.appendChild(el("i", "cd-" + k))); c.appendChild(dots);
      c.appendChild(el("small", "num", (ev.some(x => calStars(x.it, C.caps[x.it.sym]).n === 5) ? "★" : "") + ev.length + "건"));
      c.type = "button"; c.dataset.calday = d; c.setAttribute("aria-pressed", String(d === C.day));
      c.setAttribute("aria-label", m + "월 " + +d.slice(8) + "일, " + kinds.map(k => CAL_KINDS[k] + " " + ev.filter(x => x.it.kind === k).length + "건").join(", "));
    }));
    wrap.appendChild(g);
    const key = el("div", "calmonk"); Object.keys(CAL_KINDS).forEach(k => { const s = el("span"); s.appendChild(el("i", "cd-" + k)); s.appendChild(document.createTextNode(CAL_KINDS[k])); key.appendChild(s); }); key.appendChild(el("span", "", "★ 중요도 5 일정 있음")); wrap.appendChild(key);
    wrap.appendChild(el("p", "foot", "날짜를 누르면 그날 일정이 아래에 나옵니다. 시각이 있는 일정은 한국 날짜, 시각이 없는 실적·휴장·배당은 미국 날짜 칸에 있습니다. 하루 넘게 지난 일정은 보이지 않습니다."));
    box.appendChild(wrap);
    if (C.day) return by[C.day];
    const next = days.find(d => d.slice(0, 7) > C.ym); box.appendChild(el("p", "foot", "이 달에는 조건에 맞는 남은 일정이 없습니다."));
    if (next) { const b = el("button", "tog", "다음 일정 " + +next.slice(5, 7) + "/" + +next.slice(8) + " 보기"); b.type = "button"; b.dataset.calym = next.slice(0, 7); box.appendChild(b); }
    return [];
  }
  async function load() {
    try { const res = await fetch("data/events.json?t=" + Date.now(), { cache: "no-store" }); if (!res.ok) { C.state = "failed"; return; }
      const d = await res.json(); if (!d || !Array.isArray(d.items)) { C.state = "failed"; return; } C.data = d; C.state = "ok";
    } catch (e) { C.state = "failed"; }
    try { const r = await fetch("data/dividends.json?t=" + Date.now(), { cache: "no-store" }); C.div = r.ok ? await r.json() : null; C.divErr = r.ok ? "" : "배당 파일 응답 코드 " + r.status; } catch (e) { C.div = null; C.divErr = "배당 파일을 읽지 못함"; }   /* 2026-12-19 21:31 개발 작업: 배당 일정 */
    try { const r = await fetch("data/universe.json"); if (r.ok) { const u = await r.json(); (u.items || []).forEach(x => { if (x && x.sym) C.uni.add(String(x.sym)); if (x && x.sym && x.cap_b != null) C.caps[x.sym] = +x.cap_b; }); } } catch (e) {}   /* 실적 별점용 시가총액 */
  }
  function render() {
    box.textContent = "";
    kxLoad();
    if (C.state === "loading") { box.appendChild(el("p", "foot", "일정을 불러오는 중…")); return; }
    if (C.state !== "ok") { box.appendChild(el("p", "foot", "일정 파일을 읽지 못했습니다. 화면을 다시 열어 주세요.")); return; }
    const now = Date.now(), items = C.data.items.concat(C.div ? calDivEvents(C.div, splitsOf, now) : []), all = calPick(items, "all", false, [], now), list = calPick(items, C.kind, C.mine, watch(), now).filter(it => calStars(it, C.caps[it.sym]).n >= C.min);
    const chips = el("div", "nchips"); chips.setAttribute("role", "group"); chips.setAttribute("aria-label", "일정 거르기");
    const chip = (key, text) => { const b = el("button", "tog" + (C.kind === key ? " on" : ""), text); b.type = "button"; b.dataset.kind = key; b.setAttribute("aria-pressed", String(C.kind === key)); chips.appendChild(b); };
    chip("all", "전체 " + all.length); Object.keys(CAL_KINDS).forEach(k => chip(k, CAL_KINDS[k] + " " + all.filter(it => it.kind === k).length));
    const m = el("button", "tog" + (C.mine ? " on" : ""), "실적·배당은 내 관심종목만"); m.type = "button"; m.dataset.mine = "1"; m.setAttribute("aria-pressed", String(C.mine)); chips.appendChild(m);
    box.appendChild(chips);
    { const cnt = el("p", "calcount", "표시 " + list.length + " / 전체 " + all.length); cnt.setAttribute("aria-live", "polite"); box.appendChild(cnt); }   /* 2026-12-19 UI: 거른 결과 개수 */
    if (K.err) { const w = el("div", "calkxerr"); w.setAttribute("role", "status");   /* 2026-12-19 13:51 개발 작업: Kalshi 확률을 못 받았을 때 이유와 할 일 */
      const kept = K.at ? " 아래 확률 막대는 " + new Date(K.at + 9 * 3600000).toISOString().slice(5, 16).replace("-", "/").replace("T", " ") + " 한국시간에 받은 값입니다." : "";
      w.appendChild(typeof tpbLine === "function" ? tpbLine("kx", [K.err, kept.trim()], "", "시장이 본 확률(Kalshi): ", K.noApp ? null : () => { K.stop = false; kxLoad(true); render(); }) : el("p", "notice", "시장이 본 확률(Kalshi): " + K.err + kept));   // 짧은 안내 + "까닭 보기"(topbar.js)
      if (K.busy && typeof tpbLine === "function") { const f = w.firstChild.tpbF; f.redo.disabled = true; f.redo.textContent = "받는 중…"; }
      if (!K.noApp && typeof tpbLine !== "function") { const rb = el("button", "tog", K.busy ? "받는 중…" : "다시 받기"); rb.type = "button"; rb.dataset.kx = "1"; rb.disabled = K.busy; w.appendChild(rb); } box.appendChild(w); }
    { const g = el("div", "nchips"); g.setAttribute("role", "group"); g.setAttribute("aria-label", "증시 영향 중요도로 거르기"); [[1, "중요도 전체"], [3, "★3 이상"], [4, "★4 이상"], [5, "★5만"]].forEach(([n, t]) => { const b = el("button", "tog" + (C.min === n ? " on" : ""), t); b.type = "button"; b.dataset.min = String(n); b.setAttribute("aria-pressed", String(C.min === n)); g.appendChild(b); }); box.appendChild(g); }
    if (C.kind === "div") box.appendChild(divCard(now));
    if (!list.length) { box.appendChild(el("p", "foot", "이 조건에 맞는 앞으로의 일정이 없습니다.")); }
    const entries = list.map(it => ({ it, k: calKst(it.date, it.time_et, etMs) })).sort((a, b) => a.k.ms - b.k.ms);
    { const g = el("div", "seg calviewseg"); g.setAttribute("role", "group"); g.setAttribute("aria-label", "일정 보기 방식"); [["list", "목록"], ["month", "달력"]].forEach(([v, t]) => { const b = el("button", "", t); b.type = "button"; b.dataset.calview = v; b.setAttribute("aria-pressed", String(C.view === v)); g.appendChild(b); }); box.appendChild(g); }
    if (typeof calexPaint === "function") calexPaint(box, entries, { stars: it => calStars(it, C.caps[it.sym]).n, updated: C.data.updated_at_kst,   // 2026-12-23 개발 작업: 일정 내보내기(calexport.js)
      words: [C.kind === "all" ? "전체" : CAL_KINDS[C.kind]].concat(C.mine ? "실적·배당은 내 관심종목만" : [], C.min === 5 ? "★5만" : C.min > 1 ? "★" + C.min + " 이상" : []) });
    if (C.view !== "month") {   // 2026-12-23 개발 작업: 기간 바로가기 — 기간이 둘 이상일 때만(하나뿐이면 내려갈 곳이 없다)
      const gs = calJumpGroups(entries.map(x => ({ d: calMonthDay(x.k.ms), big: calStars(x.it, C.caps[x.it.sym]).n >= 4 })), calMonthDay(now));
      if (gs.length >= 2) { const w = el("div", ""), g = el("div", "nchips"); w.id = "calJump"; g.setAttribute("role", "group"); g.setAttribute("aria-label", "기간 바로가기");
        w.appendChild(el("p", "", "기간 바로가기 — 누르면 그 기간의 첫 일정으로 내려갑니다. \"n건\"은 일정 수, ★ 는 그 가운데 별 4개 이상."));
        gs.forEach(x => { const b = el("button", "tog", calJumpText(x)); b.type = "button"; b.dataset.caljump = x.first; if (x.big) b.appendChild(el("small", "", "★" + x.big));
          b.setAttribute("aria-label", x.label + " 일정 " + x.n + "건" + (x.big ? ", 별 4개 이상 " + x.big + "건" : "") + " — " + x.first.slice(5).replace("-", "/") + " 부터"); g.appendChild(b); });
        w.appendChild(g); box.appendChild(w); }
    }
    const shown = C.view === "month" && list.length ? monthBox(entries, now) : entries;   // 달력이면 고른 날의 일정만 아래에
    let lastDay = "", ul = null;
    shown.forEach(({ it, k }) => {
      if (k.day !== lastDay) { lastDay = k.day; 
        const h = el("div", "calday"); h.dataset.caldayh = calMonthDay(k.ms); h.appendChild(el("b", "", k.day + (k.us ? " 미국 날짜" : ""))); { const r = calDayRel(k, now); const sp = el("span", r.past ? "calpast" : "", r.text); if (k.us) sp.title = "미국 동부 날짜 기준"; h.appendChild(sp); } box.appendChild(h); ul = el("ul", "callist"); box.appendChild(ul); }
      const li = el("li", "calitem cal-" + it.kind), top = el("div", "caltop");
      top.appendChild(el("span", "caltag", CAL_KINDS[it.kind]));
      const st = calStars(it, C.caps[it.sym]), sv = el("span", "calstar s" + st.n, calStarText(st.n)); sv.setAttribute("aria-label", "증시 영향 중요도 별 " + st.n + "개"); sv.title = st.why; top.appendChild(sv);
      top.appendChild(el("span", "caltime num", k.time ? k.time + " 한국시간" : it.kind === "earn" ? (it.when === "pre" ? "미국 장 시작 전" : it.when === "post" ? "미국 장 마감 후" : "시각 미정") : it.kind === "holiday" ? "하루 종일" : it.kind === "div" ? (it.div === "pay" ? "지급일 · 시각 없음" : "그날 장 시작부터 적용") : "시각 미정"));
      li.appendChild(top);
      const title = el("div", "caltitle", it.title);
      { const ta = calTickAct(it.sym, typeof books !== "undefined" && !!books[it.sym], C.uni.has(it.sym) && typeof openCompany === "function");   // 2026-12-31 22:31: 차트 없는 종목은 "○○ 정보"
        if (ta.kind === "chart" || ta.kind === "co") { const b = el("button", "ntick", ta.text); b.type = "button"; if (ta.kind === "chart") b.dataset.sym = it.sym; else { b.dataset.calco = it.sym; b.title = it.sym + " 기업 정보 열기"; } title.appendChild(document.createTextNode(" ")); title.appendChild(b); }
        else if (ta.kind === "off") title.appendChild(el("span", "ntick off", ta.text)); }
      li.appendChild(title);
      if (it.note) li.appendChild(calGlue(el("p", "calnote", it.note)));
      if (st.n >= 4 || it.kind === "earn") li.appendChild(el("p", "calwhy", "중요도 " + st.n + " · " + st.why));
      { const mk = kxBox(it); if (mk) li.appendChild(mk); }
      ul.appendChild(li);
    });
    { const rb = el("button", "tog" + (C.rules ? " on" : ""), C.rules ? "별 기준 접기" : "별 기준 보기"); rb.type = "button"; rb.dataset.rules = "1"; rb.setAttribute("aria-expanded", String(C.rules)); box.appendChild(rb);
      if (C.rules) { const ul = el("ul", "calrules"); for (let n = 5; n >= 1; n--) { const names = CAL_RULES.filter(r => r[0] === n).map(r => r[3]).concat(CAL_CAP.filter(c => c[1] === n).map(c => "실적: " + c[2])); ul.appendChild(el("li", "", calStarText(n) + "  " + names.join(" · "))); } box.appendChild(ul);
        box.appendChild(el("p", "foot", "별은 '보통 시장 전체가 얼마나 크게 반응하는 종류의 일정인가'를 이 화면이 정한 규칙으로 나눈 것입니다. 발표 결과나 주가 방향을 예측하지 않으며, 같은 일정이라도 그때 상황에 따라 반응은 크게 다를 수 있습니다. 실적의 별은 시가총액(시장 탐색 자료 기준)으로 매기며, 내 종목에는 그 회사 실적이 가장 중요할 수 있습니다.")); } }
    box.appendChild(el("p", "foot", "마지막 정리 " + (C.data.updated_at_kst || "–") + " 한국시간. " + (C.data.note || "") + " 출처: 미국 노동통계국·연준 공식 일정, Alpha Vantage 실적 일정. 일정은 바뀔 수 있고, 이 화면은 결과를 예측하거나 매수·매도를 권하지 않습니다."));
  }
  box.addEventListener("click", e => {
    const k = e.target.closest("button[data-kind]"); if (k) { C.kind = k.dataset.kind; render(); return; }
    if (e.target.closest("button[data-mine]")) { C.mine = !C.mine; render(); return; }
    const mn = e.target.closest("button[data-min]"); if (mn) { C.min = +mn.dataset.min || 1; render(); return; }
    if (e.target.closest("button[data-rules]")) { C.rules = !C.rules; render(); return; }
    if (e.target.closest("button[data-kx]")) { K.stop = false; kxLoad(true); render(); return; }
    // 다시 그리면 누른 버튼이 새로 만들어지므로 초점을 같은 자리로 돌려 놓는다
    const back = q => { const b = box.querySelector(q); if (b && !b.disabled) b.focus({ preventScroll: true }); };
    const cj = e.target.closest("button[data-caljump]");   // 2026-12-23 개발 작업: 기간 바로가기 — 다시 그리지 않고 그 날짜 머리로만 내려간다
    if (cj) { const h = box.querySelector('.calday[data-caldayh="' + cj.dataset.caljump + '"]'); if (!h) return;
      let calm = false; try { calm = matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e2) { /* 못 물으면 부드럽게 */ }
      h.tabIndex = -1; h.scrollIntoView({ block: "start", behavior: calm ? "auto" : "smooth" }); h.focus({ preventScroll: true });
      box.querySelectorAll(".calday.calhit").forEach(x => x.classList.remove("calhit")); h.classList.add("calhit"); setTimeout(() => h.classList.remove("calhit"), 2500); return; }
    const cv = e.target.closest("button[data-calview]"); if (cv) { C.view = cv.dataset.calview === "month" ? "month" : "list"; C.ym = C.day = ""; try { localStorage.setItem("cal-view", C.view); } catch (e2) { /* 이번에만 적용 */ } render(); back('[data-calview="' + C.view + '"]'); return; }
    const cy = e.target.closest("button[data-calym]"); if (cy) { C.ym = cy.dataset.calym; C.day = ""; render(); back('[data-calstep="' + (cy.dataset.calstep || "1") + '"]'); return; }
    const cd = e.target.closest("button[data-calday]"); if (cd) { C.day = cd.dataset.calday; render(); back('[data-calday="' + C.day + '"]'); return; }
    const co = e.target.closest("button[data-calco]"); if (co) { if (typeof openCompany === "function") { if (typeof X !== "undefined") X.msg = ""; openCompany(co.dataset.calco); } return; }   // 2026-12-31 22:31: 기업 정보
    const s = e.target.closest("button[data-sym]"); if (s && typeof openChart === "function") openChart(s.dataset.sym);
  });
  onShow.calendar = render;
  load().then(() => { if (typeof currentTab !== "undefined" && currentTab === "calendar") render(); });
  setTimeout(kxLoad, 4000);   // 차트 탭 "신호 모아보기"도 쓰도록 일정 탭을 안 열어도 한 번 받아 둔다
})();
