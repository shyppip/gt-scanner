// glance.js — 차트 탭 "한눈에 보기" 카드 (2026-12-20 02:12 개발 작업, 2026-12-18 사용자 요청 "차트 탭 맨 위 한눈에 보기 — 분석 자료로 쓰고 싶다").
// 종목 이름 바로 아래에 ① 기간 등락(1개월·3개월·1년, 1년 최고가 대비) ② 실적(SEC 공시: 최근 4분기 매출·순이익·EPS, 1년 전 4분기 대비)
// ③ 다음 일정(그 종목 실적 발표·배당락, 다음 FOMC — D-며칠) ④ 내 브리핑에 그 종목이 있으면 역할·촉매·다음 일정을 한 카드에 모은다.
// 이미 있는 파일(저장 일봉, data/company/<티커>_fin.json, data/events.json, data/dividends.json, report.js 의 R)만 읽는다 — 커넥터 호출 없음.
// 숫자는 저장된 값을 옮기거나 나눗셈만 한다. 점수·예측·매수·매도 판단은 넣지 않는다(고정 규칙 1-6, 8절). 글자는 모두 textContent 로 넣는다.
// 계산만 하는 glPeriods·glTtmYoy·glFinFacts·glDays·glNext·glWeekday·glBriefDue 는 node 로 require 해서 테스트할 수 있다(finTtm 은 company.js 의 것).
// 카드 맨 아래 "이 종목 요약 복사"는 symcopy.js 가 끼운다(paint 가 window.sycGive 를 부름, 2026-12-25).
// 폭 820px 미만에서는 처음에 핵심 네 줄(glShort)만 보이고 "펼치기"를 누르면 전부 보인다. 고른 것은 "glance-shut"("1" 접힘 | "0" 펼침)에 기억(2026-12-26).
// app.js·company.js·report.js 다음, status.js·ui.js 앞에서 불러온다. "1년 범위" 줄은 뒤에 불러오는 wrange.js 의 wrRange·wrPos 를 그릴 때 찾아 쓴다(없으면 그 줄만 빠짐). render(app.js)를 감싸 종목이 바뀔 때마다 다시 그린다.
const GL_N = { m1: 22, m3: 63, y1: 252 };   // 거래일 수: 1개월·3개월·1년 (company.js priceFacts 의 22·63 과 같은 기준)

// 기간 등락(%)과 최근 1년(252거래일, 모자라면 저장된 전체) 최고가 대비. rows = 오래된 날이 앞인 일봉
function glPeriods(rows) {
  if (!Array.isArray(rows) || rows.length < 2) return null;
  const L = rows.length - 1, last = rows[L], over = n => (L >= n && rows[L - n].c > 0 ? (last.c / rows[L - n].c - 1) * 100 : null);
  const from = Math.max(0, rows.length - GL_N.y1);
  let hi = rows[from]; for (let i = from; i < rows.length; i++) if (rows[i].h >= hi.h) hi = rows[i];
  return { day: last.d, close: last.c, m1: over(GL_N.m1), m3: over(GL_N.m3), y1: over(GL_N.y1),
    hi: hi.h, hiDay: hi.d, fromHi: hi.h > 0 ? (last.c / hi.h - 1) * 100 : null, hiSpan: rows.length - from, full: rows.length - from >= GL_N.y1 };
}
// 최근 4분기 합이 그 앞 4분기 합보다 몇 % 늘었는지. 앞 4분기 합이 0 이하이거나 이어지지 않으면 null
function glTtmYoy(qs, key, ttm) {
  const f = ttm || (typeof finTtm === "function" ? finTtm : null); if (!f || !Array.isArray(qs) || qs.length < 8) return null;
  const now = f(qs, key), before = f(qs.slice(0, -4), key);
  if (!now || !before || before.val <= 0) return null;
  const gap = (Date.parse(now.end) - Date.parse(before.end)) / 86400000; if (gap < 340 || gap > 390) return null;   // 정확히 1년 앞의 4분기여야 한다
  return (now.val / before.val - 1) * 100;
}
// 재무 파일 → 카드에 쓸 값. f = data/company/<티커>_fin.json
function glFinFacts(f, ttm) {
  const t = ttm || (typeof finTtm === "function" ? finTtm : null);
  if (!f || !Array.isArray(f.quarters) || !t) return null;
  const q = f.quarters, rev = t(q, "rev"), ni = t(q, "ni"), eps = t(q, "eps"), lastQ = q.length ? q[q.length - 1] : null;
  return { rev, ni, eps, revYoy: glTtmYoy(q, "rev", t), niYoy: glTtmYoy(q, "ni", t), epsYoy: glTtmYoy(q, "eps", t),
    lastEnd: lastQ ? lastQ.end : "", filed: f.latest_filed || "", epsOld: !!(lastQ && lastQ.eps_old) || (!eps && q.slice(-4).some(r => r.eps_old)),
    derived: [rev, ni, eps].some(x => x && x.derived) };
}
// 두 날짜(YYYY-MM-DD) 사이 날 수(b − a)
function glDays(a, b) { return Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 86400000); }
const glWeekday = d => "일월화수목금토"[new Date(d + "T00:00:00Z").getUTCDay()];
// 내 브리핑의 "다음 일정" 글에 날짜가 지났는지 · 며칠 남았는지 붙이기(2026-12-27 15:50 개발 작업). 셈은 rptdue.js 의 RPD(rpdParts · rpdSay)를 그대로 쓴다.
// "12/23 PCE · 1/5 고용 · 수출 정책 후속" → "12/23 PCE [지남 · 4일 전] · 1/5 고용 [9일 뒤] · 수출 정책 후속"(날짜 없는 조각은 그대로). baseDay = 브리핑 날짜(date_kst), today = 미국 동부 날짜.
// RPD 가 없거나 날짜 있는 조각이 하나도 없으면 원래 글 그대로. 브리핑 글을 옮길 뿐 새 일정 · 해석을 만들지 않는다.
function glBriefDue(text, baseDay, today, rpd) {
  const t = String(text || "");
  if (!rpd || typeof rpd.rpdParts !== "function" || typeof rpd.rpdSay !== "function" || !today) return t;
  const ps = rpd.rpdParts(t, baseDay, today);
  if (!ps.some(p => p.day && p.diff != null)) return t;
  return ps.map(p => p.day && p.diff != null ? p.text + " [" + rpd.rpdSay(p).say + "]" : p.text).join(" · ");
}
// 같은 테마 ETF 의 브리핑 뒤 움직임(2026-12-28 15:31 개발 작업): "내 브리핑" 줄 아래에 그 종목 테마의 ETF(보고서 탭 "테마 ETF 움직임 받기"로 이미 받은 값,
//   rptetf.js 의 window.rteGot · window.RTE)가 브리핑 기준일 종가 → 받은 마지막 일봉 종가 몇 % · 같은 구간 QQQ · 같은 구간 이 종목(저장 일봉 종가끼리)을 한 줄로.
//   새로 부르는 일 없음. 셈은 보고서 탭 파란 줄과 같은 rteMove · rteBench. 이 종목 등락은 저장 일봉에 기준일 · ETF 마지막 날 종가가 둘 다 있을 때만.
// b: report.json 종목, themes: report.json themes, got: rteGot() 값 | null, E: RTE | null, sym, rows: 이 종목 저장 일봉([{d,c}]), now(ms)
// → null(테마 · ETF 못 찾음 · ETF 가 이 종목 자신 · E 없음) | {etf, rank, need:true} | {etf, rank, why:"rows"|"day", day} | {etf, rank, day, lastDay, n, chg, q, own, at, oldH}
const GL_TE_OLD = 6 * 3600000;
function glThemeEtf(b, themes, got, E, sym, rows, now) {
  if (!b || !b.theme || !Array.isArray(themes) || !E || typeof E.rteEtfOf !== "function" || typeof E.rteMove !== "function") return null;
  const t = themes.find(x => x && x.name === b.theme); if (!t) return null;
  const etf = E.rteEtfOf(t.detail); if (!etf || etf === sym) return null;
  const rank = t.rank != null ? t.rank : null;
  if (!got || !got.rows || !got.day) return { etf, rank, need: true };
  const X = E.rteMove(got.rows[etf], got.day);
  if (!X.ok) return { etf, rank, why: X.why, day: got.day };
  const q = X.n > 0 && etf !== "QQQ" && typeof E.rteBench === "function" ? E.rteBench(got.rows.QQQ, got.day, X.lastDay) : null;
  const own = X.n > 0 && sym !== "QQQ" && typeof E.rteBench === "function" && Array.isArray(rows) ? E.rteBench(rows, got.day, X.lastDay) : null;
  const oldH = now > 0 && got.at > 0 && now - got.at > GL_TE_OLD ? Math.floor((now - got.at) / 3600000) : 0;
  // 2026-12-28 19:10 개발 작업: 기준일 뒤 일봉이 없으면(n 0) none:true · base(기준일 종가) — "0.0% · 0거래일"이 "안 움직였다"로 읽히지 않게(rptetf.js rteNone 과 같은 기준)
  return { etf, rank, day: got.day, lastDay: X.lastDay, n: X.n, chg: X.chg, q, own, at: got.at, oldH, none: X.n === 0, base: X.base };
}
// 접은 한 줄(2026-12-28 15:51 개발 작업): 390px 에서 6줄이던 테마 ETF 줄을 처음엔 짧게. "자세히"를 누르면 지금까지의 긴 줄.
// T: glThemeEtf 값 → null(T 없음 · need · why — 이때는 원래 안내 글 그대로) | [[글, 숫자(색·부호용) | null], …]
function glTeShort(T, sym) {
  if (!T || T.need || T.why || !isFinite(T.chg)) return null;
  if (T.none) return [["같은 테마 ETF " + T.etf + " 브리핑 뒤 \u2014 (기준일 뒤 일봉 아직 없음" + (T.oldH ? " · " + T.oldH + "시간 전 값" : "") + ")", null]];   // 19:10: 등락 셈하지 않음
  const out = [["같은 테마 ETF " + T.etf + " 브리핑 뒤 ", null], [T.chg, T.chg]];
  if (T.q != null && isFinite(T.q)) out.push([" · QQQ ", null], [T.q, T.q]);
  if (T.own != null && isFinite(T.own)) out.push([" · " + sym + " ", null], [T.own, T.own]);
  out.push([" (" + T.n + "거래일" + (T.oldH ? " · " + T.oldH + "시간 전 값" : "") + ")", null]);
  return out;
}
// 다음 일정: 이 종목의 실적 발표(events.json kind earn), 다음 배당락(dividends.json, 회사가 발표한 것만), 다음 FOMC(kind fed). today = 미국 동부 날짜
function glNext(events, div, sym, today) {
  const items = events && Array.isArray(events.items) ? events.items : [];
  const first = ok => items.filter(x => x && typeof x.date === "string" && x.date >= today && ok(x)).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))[0] || null;
  const earn = first(x => x.kind === "earn" && x.sym === sym), fed = first(x => x.kind === "fed");
  const s = div && div.symbols && div.symbols[sym], hist = s && Array.isArray(s.history) ? s.history.filter(h => h && h.ex && h.amount > 0) : [];
  const up = hist.filter(h => h.ex >= today).sort((a, b) => (a.ex < b.ex ? -1 : 1))[0] || null, last = hist.filter(h => h.ex < today).sort((a, b) => (a.ex < b.ex ? 1 : -1))[0] || null;
  const checked = !!s || (div && Array.isArray(div.checked_none) && div.checked_none.indexOf(sym) >= 0);
  return { earn, fed, divUp: up, divLast: last, divChecked: checked, divNone: !!(div && Array.isArray(div.checked_none) && div.checked_none.indexOf(sym) >= 0) };
}
// 1년 범위 안 위치(2026-12-20 04:31 개발 작업): wrange.js 의 wrRange·wrPos 를 그대로 써서 관심종목 탭 "1년 범위" 막대와 같은 값을 낸다.
// 기준가 = 저장된 마지막 확정 종가(버튼으로 붙인 확정 전 봉은 wrRange 가 뺀다). fns 는 테스트용(node 에서 wrange.js 를 require 해 넘김)
function glRange(rows, fns) {
  const rg = fns && fns.wrRange || (typeof wrRange === "function" ? wrRange : null), ps = fns && fns.wrPos || (typeof wrPos === "function" ? wrPos : null);
  if (!rg || !ps) return null;
  const R = rg(rows); if (!R) return null; const P = ps(R, R.last); if (!P || P.pos == null) return null;
  return { lo: R.lo, loDay: R.loDay, hi: R.hi, hiDay: R.hiDay, span: R.span, full: R.full, ref: R.last, refDay: R.lastDay, pos: P.pos, bar: P.bar, fromLo: P.fromLo, fromHi: P.fromHi };
}
// 지금 가격 기준 위치(2026-12-20 04:50 개발 작업): watchnow.js 가 이미 받아 둔 지금 가격 g({price, at, live}) 가 있으면
// 같은 1년 범위(G 의 최저·최고) 안 위치를 한 번 더 계산한다. 커넥터를 새로 부르지 않는다. 범위 밖이면 side 가 above/below, bar 는 0~100 에 자름.
// 지금 가격이 없거나(null), 값이 이상하거나(0 이하·시각 없음), 6시간보다 오래된 값이면 null(종가 기준 줄만 보인다).
function glRangeNow(G, g, now, fns) {
  const ps = fns && fns.wrPos || (typeof wrPos === "function" ? wrPos : null);
  if (!ps || !G || !g || !(g.price > 0) || !isFinite(g.at)) return null;
  if (isFinite(now) && now - g.at > 6 * 3600000) return null;
  const P = ps({ lo: G.lo, hi: G.hi }, g.price); if (!P || P.pos == null) return null;
  return { ref: g.price, at: g.at, live: !!g.live, pos: P.pos, bar: P.bar, fromLo: P.fromLo, fromHi: P.fromHi, side: P.side, move: P.pos - G.pos };
}
// 접힌 카드의 핵심 네 줄(2026-12-26 개발 작업): 펼친 카드가 쓰는 값(P · G · 지금 위치 n · 실적 F · 다음 일정 N)을 옮기기만 한다. 새 셈 없음.
// 글 조각은 [글, 색칠할 값 | null]. fin = "ok" | "loading" | "failed" | "none" | "etf", ev · div = "ok" | "loading" | "failed" | "idle", today = 미국 동부 날짜
// 다음 일정은 실적 발표 · 배당락 · FOMC 가운데 가까운 것 2개. 읽지 못한 자료는 "못 읽음"이라고 적는다(없는 것처럼 보이지 않게 — 고정 규칙 10절).
function glShort(d) {
  const pct = v => (v == null || !isFinite(v) ? "–" : (v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(1) + "%"), md = x => (+x.slice(5, 7)) + "/" + (+x.slice(8, 10)), out = [];
  const P = d.P, G = d.G, F = d.F, N = d.N;
  if (P) out.push({ name: "등락", parts: [["1개월 ", null], [pct(P.m1), P.m1], [" · 3개월 ", null], [pct(P.m3), P.m3], [" · 1년 ", null], [pct(P.y1), P.y1]] });
  if (G) out.push({ name: G.full ? "1년 범위" : "저장 범위", parts: [["위치 " + G.pos.toFixed(0) + "%" + (d.n ? "(지금 " + d.n.pos.toFixed(0) + "%)" : "") + " · 최고가 대비 ", null], [pct(P ? P.fromHi : G.fromHi), P ? P.fromHi : G.fromHi]] });
  if (d.fin === "ok" && F && (F.rev || F.ni)) {
    const ni = F.niYoy != null ? [["순이익 ", null], [pct(F.niYoy), F.niYoy]] : F.ni ? [["순이익 " + (F.ni.val < 0 ? "적자" : "흑자"), null]] : [["순이익 –", null]];
    out.push({ name: "실적", parts: [["1년 전보다 매출 ", null], [pct(F.revYoy), F.revYoy], [" · ", null]].concat(ni) });
  } else if (d.fin === "etf" && d.kind && (d.kind.text || d.kind.label)) out.push({ name: "종류", parts: [[((d.kind.text || "").length <= 16 ? d.kind.text : d.kind.label || d.kind.text) + " (이름 기준)" + (d.fee && d.fee.short ? d.fee.short : ""), null]] });
  else if (d.fin !== "etf") out.push({ name: "실적", parts: [[d.fin === "loading" ? "불러오는 중…" : d.fin === "failed" ? "실적 자료를 못 읽음" : d.fin === "none" ? "SEC 자료 수집 전" : "이어진 4개 분기 값 없음", null]] });
  const wait = d.ev === "loading" || d.ev === "idle" || d.div === "loading" || d.div === "idle", list = [], miss = [];
  if (wait) out.push({ name: "다음 일정", parts: [["불러오는 중…", null]] });
  else {
    if (N && N.earn && d.fin !== "etf") list.push([N.earn.date, "실적"]); if (N && N.divUp) list.push([N.divUp.ex, "배당락"]); if (N && N.fed) list.push([N.fed.date, "FOMC"]);
    list.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
    if (d.ev === "failed") miss.push("일정 파일을 못 읽음"); else if (N && !N.earn && d.fin !== "etf") miss.push("실적일 미정");
    if (d.div === "failed") miss.push("배당 자료를 못 읽음");
    const t = list.slice(0, 2).map(x => { const k = glDays(d.today, x[0]); return x[1] + " " + md(x[0]) + "(" + (k === 0 ? "오늘" : "D-\u2060" + k) + ")"; }).concat(miss);
    out.push({ name: "다음 일정", parts: [[t.length ? t.join(" · ") : "목록에 없음", null]] });
  }
  return out;
}
// 접을지: 이번에 찾아옴(visit) → 펼침 > 사용자가 고른 것 > 처음 모습(폭 820px 미만이면 접힘, 넓으면 펼침)
function glShutOf(visit, saved, narrow) { return visit ? false : saved === "1" ? true : saved === "0" ? false : !!narrow; }
// 이름과 값이 다른 줄로 갈라지지 않게(2026-12-26 18:10 개발 작업, 로드맵 J): 글 조각 [글, 값] 목록을 " · " 자리에서 토막으로 나눈다.
// 토막 하나 = "1년 " + "−22.5%" 처럼 이름과 값. 화면은 토막마다 한 덩어리(inline-block)로 그리고 토막 사이 " · " 에서만 줄을 바꾼다.
// 값 조각(둘째 칸이 null · "" 가 아닌 것)은 나누지 않는다. 빈 글 조각은 버린다. 새 셈 없음 — 글을 묶기만 한다.
function glSegs(parts) {
  const segs = []; let cur = [];
  (parts || []).forEach(([t, v]) => {
    t = t == null ? "" : String(t);
    if (v != null && v !== "") { cur.push([t, v]); return; }
    t.split(" \u00b7 ").forEach((bit, i) => { if (i > 0) { if (cur.length) segs.push(cur); cur = []; } if (bit) cur.push([bit, v]); });
  });
  if (cur.length) segs.push(cur);
  return segs;
}
// ETF 종류 한 줄(2026-12-26 21:51 개발 작업): explore.js 의 etfCat 을 그대로 쓴다(나눔 규칙은 explore.js 한 곳). 새 셈 없음.
// items = 시장 탐색 목록(X.data.items), b = books[sym](이름은 data/index.json), cat = etfCat 함수. 주식 · 못 나눔 · etfCat 없음이면 null(지어내지 않음).
function glEtfKind(sym, b, items, cat) {
  if (typeof cat !== "function") return null;
  let x = null; try { x = Array.isArray(items) ? items.find(v => v && v.sym === sym && v.type === "etf") : null; } catch (e) { x = null; }
  if (!x && !(b && b.type === "etf")) return null;
  let c = null; try { c = cat(x || { type: "etf", name: (b && b.name) || "" }); } catch (e) { c = null; }
  if (!c || c.id === "none" || !c.label) return null;
  return { id: c.id, label: c.label, detail: c.detail || "", text: c.label + (c.detail ? " \u00b7 " + c.detail : ""), name: x ? x.name || "" : (b && b.name) || "" };
}
// ETF 총보수(2026-12-27 05:31 개발 작업): 값은 explore.js xFeeOf(= etfkind.js EKF, 확인된 출처만). 새 수집·새 셈 없음(1만 달러당 비용은 xFeeOf 의 cost).
// f = xFeeOf 결과 | null, state = EKF.state. → {main, note, short} | null(주식이면 부르지 않음). 빈칸을 0 으로 쓰지 않는다.
const GL_FEE_SRC = "출처 Bigdata.com ETF 요약(원자료 FMP) · 운용사 공식 공시와 대조 전 · 기준일 출처에 없음 · 위 등락률에 이미 들어 있음(따로 빼지 않음)";
function glFeePct(er) { return Math.abs(er * 100 - Math.round(er * 100)) < 1e-9 ? er.toFixed(2) : String(Math.round(er * 1000) / 1000); }   // 0.18 → "0.18", 0.095 → "0.095"
function glFee(f, state) {
  if (state === "idle" || state === "loading") return { main: "총보수 읽는 중…", note: "", short: "" };
  if (state !== "ok") return { main: "총보수 파일을 읽지 못함", note: "", short: "" };
  if (!f || typeof f.er !== "number" || !isFinite(f.er) || f.er < 0) return { main: "총보수 미수집", note: "확인된 출처 값이 없어 비워 둠", short: "" };
  const cost = typeof f.cost === "number" && isFinite(f.cost) ? f.cost : Math.round(f.er * 10000) / 100, p = glFeePct(f.er);
  return { main: "총보수(1년) " + p + "% · 1만 달러당 1년 약 " + (cost >= 10 || Number.isInteger(cost) ? String(Math.round(cost)) : cost.toFixed(1)) + "달러", note: GL_FEE_SRC, short: " · 보수 " + p + "%" };
}
if (typeof module !== "undefined") module.exports = { glBriefDue, glEtfKind, glFee, glFeePct, GL_FEE_SRC, glShort, glShutOf, glSegs, GL_N, glPeriods, glTtmYoy, glFinFacts, glDays, glNext, glWeekday, glRange, glRangeNow, glThemeEtf, GL_TE_OLD, glTeShort };

if (typeof document !== "undefined") (function () {
  const hero = document.querySelector("#view-chart .hero"); if (!hero || typeof books === "undefined") return;
  const st = document.createElement("style");
  st.textContent = ".glance{background:var(--panel);border:1px solid var(--line);border-radius:16px;padding:12px 14px;display:flex;flex-direction:column;gap:8px}"
    + ".glance .glhead{display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%;min-height:36px;text-align:left}"
    + ".glance .glhead b{font-size:15px;font-weight:600}.glance .glhead small{font-size:12px;color:var(--muted);font-weight:400;margin-left:6px}"
    + ".glance .glhead i{font-style:normal;flex:0 0 auto;font-size:12px;color:var(--muted);border:1px solid var(--line);border-radius:999px;padding:3px 10px}"
    + ".glance.shut .glbody{display:none}.glance .glbody{display:flex;flex-direction:column;gap:0}"
    + ".glrow{display:grid;grid-template-columns:76px minmax(0,1fr);gap:4px 10px;padding:8px 0;border-top:1px dashed var(--line);font-size:13px}"
    + ".glrow dt{color:var(--muted);margin:0}.glrow dd{margin:0;display:flex;flex-direction:column;gap:2px;min-width:0;overflow-wrap:anywhere}"
    + ".glrow .gll{color:var(--ink)}.glrow .gll b{font-weight:600}.glrow .gls{font-size:12px;color:var(--soft)}.glrow .glw{color:var(--ma5)}"
    + ".glrow .up{color:var(--up)}.glrow .down{color:var(--down)}.glance .glfoot{margin:0;font-size:11.5px;color:var(--muted)}"
    + ".glance .glgo{align-self:flex-start}"
    + ".glrow .glbar{position:relative;height:6px;border-radius:3px;background:var(--bg);margin:6px 6px 4px}"
    + ".glrow .glbar em{position:absolute;top:50%;width:12px;height:12px;margin:-6px 0 0 -6px;border-radius:50%;background:var(--ink);border:2px solid var(--panel)}"
    + ".glrow .glends{display:flex;justify-content:space-between;gap:8px;font-size:11.5px;color:var(--muted)}.glrow .glends span:last-child{text-align:right}"
    + ".glrow .glbar i.glnow{position:absolute;top:50%;width:14px;height:14px;margin:-7px 0 0 -7px;border-radius:50%;background:transparent;border:2.5px solid var(--ma20);box-sizing:border-box}"
    + ".glrow .glnowt{color:var(--ma20)}"
    + ".glance .glkey{display:grid;grid-template-columns:auto minmax(0,1fr);gap:4px 12px;margin:0;font-size:13.5px;line-height:1.5}.glance .glkey dt{color:var(--soft);white-space:nowrap}.glance .glkey dd{margin:0;min-width:0;word-break:keep-all;overflow-wrap:anywhere}.glance .glkey b{font-weight:600}"
    + ".glance .glnb{display:inline-block;max-width:100%;vertical-align:top}.glrow .glnb{word-break:keep-all}"
    + ".glrow .glte b{font-weight:600}.glrow .glte b.up{color:var(--up)}.glrow .glte b.down{color:var(--down)}"
    + ".glrow .glteb{font:inherit;font-size:12px;color:var(--ink);background:transparent;border:1px solid var(--line);border-radius:999px;padding:2px 12px;min-height:40px;margin-left:2px;cursor:pointer;white-space:nowrap}";   // 15:51 테마 ETF 줄 접기   // 18:10: 이름+값 한 덩어리(glSegs)
  document.head.appendChild(st);
  const box = document.createElement("section"); box.className = "glance"; box.id = "glance"; box.setAttribute("aria-label", "한눈에 보기");
  hero.parentNode.insertBefore(box, hero.nextSibling);
  const GL = { fin: {}, ev: null, evState: "idle", div: null, divState: "idle" };
  const el = (tag, cls, text) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; return x; };
  const pct = v => (v == null || !isFinite(v) ? "–" : (v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(1) + "%");
  const tone = v => (v == null ? "" : v < 0 ? "down" : v > 0 ? "up" : "");
  const md = d => (+d.slice(5, 7)) + "/" + (+d.slice(8, 10));
  const usd = v => "$" + v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const kstHm = ms => { const k = new Date(ms + 9 * 3600000), p2 = n => String(n).padStart(2, "0"); return p2(k.getUTCHours()) + ":" + p2(k.getUTCMinutes()); };
  const etToday = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  const isEtf = sym => { try { const t = indexInfo && indexInfo.tickers ? indexInfo.tickers.find(x => x.sym === sym) : null; if (t && t.type) return t.type === "etf"; } catch (e) {}
    try { const u = typeof X !== "undefined" && X.items ? X.items.find(x => x.sym === sym) : null; if (u) return u.type === "etf"; } catch (e) {} return null; };
  // 총보수: EKF 가 idle 이면 ETF 카드를 그릴 때 한 번만 읽고(ekfLoad), 다 읽으면 카드만 다시 그린다(2026-12-27 05:31)
  let feeWait = false;
  // etfkind.js 는 뒤에 불러오므로 페이지를 다 읽기 전에는 EKF 가 없어도 '읽는 중'으로 본다
  const feeOf = sym => { let st = typeof EKF !== "undefined" && EKF ? EKF.state : document.readyState !== "complete" ? "idle" : "failed", f = null; try { f = typeof xFeeOf === "function" ? xFeeOf(sym) : null; } catch (e) { f = null; }
    if ((st === "idle" || st === "loading") && !feeWait && typeof ekfLoad === "function") { feeWait = true; (async () => {
      try { if (EKF.state === "idle") await ekfLoad(); let n = 0; while (EKF.state === "loading" && n++ < 100) await new Promise(r => setTimeout(r, 200)); } catch (e) { /* 총보수 줄만 '읽지 못함' */ }
      if (document.activeElement && document.activeElement.id === "sycText") { feeWait = false; return; }
      try { paint(); } catch (e) {} })(); }
    if (typeof ekfLoad !== "function" && document.readyState === "complete" && (st === "idle" || st === "loading")) st = "failed";
    return glFee(f, st); };
  const kindOf = (sym, b) => { try { return glEtfKind(sym, b, typeof X !== "undefined" && X.data && Array.isArray(X.data.items) ? X.data.items : null, typeof etfCat === "function" ? etfCat : null); } catch (e) { return null; } };
  // 휴대폰에서는 처음에 핵심 네 줄만 보여 실시간 차트가 가까이 온다(2026-12-26). 고른 것이 있으면 그대로 따른다
  const narrow = typeof matchMedia === "function" ? matchMedia("(max-width:819.98px)") : null; let saved = null, visit = false; try { saved = localStorage.getItem("glance-shut"); } catch (e) {}
  const isShut = () => glShutOf(visit, saved, narrow && narrow.matches);
  let teOpen = false; try { teOpen = localStorage.getItem("glance-te-open") === "1"; } catch (e) {}

  async function getJson(path, key) {
    if (GL[key + "State"] !== "idle") return;
    GL[key + "State"] = "loading";
    try { const r = await fetch(path); if (!r.ok) throw new Error(String(r.status)); GL[key] = await r.json(); GL[key + "State"] = "ok"; } catch (e) { GL[key + "State"] = "failed"; }
    paint();
  }
  async function getFin(sym) {
    if (GL.fin[sym]) return; GL.fin[sym] = "loading";
    try { const r = await fetch("data/company/" + encodeURIComponent(sym) + "_fin.json");
      if (r.status === 404) GL.fin[sym] = "none"; else if (!r.ok) GL.fin[sym] = "failed";
      else { const d = await r.json(); GL.fin[sym] = d && d.sym === sym && Array.isArray(d.quarters) ? d : "failed"; } } catch (e) { GL.fin[sym] = "failed"; }
    if (typeof state !== "undefined" && state.sym === sym) paint();
  }
  // 한 줄: 이름 칸(dt) + 값 줄 여러 개(dd). parts = [[글자, 클래스], …] 또는 글자
  // 글 조각을 glSegs 토막으로 묶어 그린다. tone(v) 가 값 → 색 class(없으면 null · "" → 그냥 글)
  function glPut(host, parts, tone) {
    glSegs(parts).forEach((seg, i) => {
      if (i > 0) host.appendChild(document.createTextNode(" \u00b7 "));
      const nb = el("span", "glnb"); seg.forEach(([t, v]) => { const c = v == null || v === "" ? null : tone(v); if (v == null || v === "") nb.appendChild(document.createTextNode(t)); else nb.appendChild(el("b", c || "", t)); }); host.appendChild(nb);
    });
  }
  // 이미 그린 줄(글 + <b>)을 glSegs 토막으로 다시 묶는다. 글과 굵은 글·색은 그대로(18:10)
  function glRegroup(sp) {
    const parts = [...sp.childNodes].map(n => (n.nodeType === 3 ? [n.textContent, ""] : [n.textContent, "b:" + (n.className || "")]));
    sp.textContent = ""; glPut(sp, parts, c => c.slice(2));
  }
  // 2026-12-30 03:10 개발 작업: "내 브리핑" 칸 끝 줄에 브리핑을 가져온 뒤 지난 시간("12일 전")과, 오래됐으면 노란 알림 한 줄.
  // 셈은 report.js 의 reportAge(fetched_at_kst, now) · RPT_STALE_H(84시간) 그대로 — 보고서 탭 맨 위 칸과 같은 글. reportAge 가 없거나 시각을 못 읽으면 예전 글 그대로.
  // d = report.json 값, now = ms. 돌려주는 것: row() 에 넣을 줄 1~2개.
  function glBriefAge(d, now) {
    let A = null; try { A = typeof reportAge === "function" ? reportAge(d && d.fetched_at_kst, now) : null; } catch (e) { A = null; }
    const out = [{ cls: "gls", text: "내 브리핑(" + (d && d.date_kst) + ") 내용을 옮김" + (A ? " · " + A.text + "에 가져옴" : "") + " · 전체는 보고서 탭" }];
    if (A && A.stale) out.push({ cls: "gls glw", text: "이 브리핑은 " + A.text + "에 가져온 뒤로 바뀌지 않았습니다 — 역할 · 촉매 · 다음 일정이 지금과 다를 수 있으니 원문(내 Google Drive)의 최신 요약을 확인해 주세요." });
    return out;
  }
  function row(dl, name, lines) {
    const d = el("div", "glrow"); d.appendChild(el("dt", "", name)); const dd = el("dd");
    lines.forEach(l => { if (!l) return; if (l.node) { dd.appendChild(l.node); return; } const p = el("span", l.cls || "gll"); if (l.parts) glPut(p, l.parts, c => c); else p.appendChild(document.createTextNode(l.text)); dd.appendChild(p); });
    d.appendChild(dd); dl.appendChild(d);
  }
  // 15:31 개발 작업: "내 브리핑" 칸의 같은 테마 ETF 한 줄(glThemeEtf). 받기 전이면 받는 곳 안내.
  function glTeLine(s, sym, rows) {
    let T = null;
    try { T = glThemeEtf(s, R.data.themes, typeof window.rteGot === "function" ? window.rteGot() : null, window.RTE || null, sym, rows, Date.now()); } catch (e) { return null; }
    if (!T) return null;
    const head = "같은 테마 ETF " + T.etf + (T.rank != null ? "(테마 순위 " + T.rank + "위)" : "") + ": ";
    if (T.need) {   // 2026-12-28 18:10 개발 작업: 안내 글 옆 "받으러 가기" 단추(watchte.js wteGoLoad 와 같은 동작 — 보고서 탭 받기 단추로 내려 줄 뿐 누르지 않음)
      const w = el("span", "gls glte"); w.appendChild(document.createTextNode(head + "보고서 탭 \"테마 ETF 움직임 받기\"를 누르면 브리핑 뒤 움직임이 여기에도 보입니다(아직 받지 않음) "));
      const g = el("button", "glteb", "받으러 가기"); g.type = "button"; g.dataset.glteload = "1"; g.setAttribute("aria-label", "보고서 탭의 테마 ETF 움직임 받기 단추로 가기"); w.appendChild(g);
      return { node: w };
    }
    if (T.why) return { cls: "gls", text: head + (T.why === "rows" ? "받은 일봉에 이 ETF 가 없음" : "브리핑 기준일(" + md(T.day) + ") 일봉이 없어 셈하지 않음") };
    const k = new Date(T.at + 9 * 3600000), p2 = n => String(n).padStart(2, "0"), when = p2(k.getUTCMonth() + 1) + "/" + p2(k.getUTCDate()) + " " + p2(k.getUTCHours()) + ":" + p2(k.getUTCMinutes());
    const parts = T.none   // 19:10 개발 작업: 기준일 뒤 일봉 없음 → 등락 대신 "—"와 한 줄(보고서 탭 파란 줄과 같은 뜻)
      ? [[head + "\u2014 · $" + (+T.base).toFixed(2) + "(" + md(T.day) + " 기준일 종가) · 그 뒤 일봉 아직 없음 — 다음 거래일이 끝난 뒤 보고서 탭에서 다시 받으면 셈합니다", ""]]
      : [[head + md(T.day) + " 종가 → " + md(T.lastDay) + " 종가 ", ""], [pct(T.chg * 100), tone(T.chg)], [" · 기준일 뒤 " + T.n + "거래일", ""]];
    if (T.q != null) parts.push([" · 같은 구간 QQQ ", ""], [pct(T.q * 100), tone(T.q)]);
    if (T.own != null) parts.push([" · " + sym + " ", ""], [pct(T.own * 100), tone(T.own)], [" (저장 종가끼리 · ETF 와 차이 " + (Math.abs(T.own - T.chg) < 0.0005 ? "0.0" : (T.own > T.chg ? "+" : "\u2212") + Math.abs((T.own - T.chg) * 100).toFixed(1)) + "%p)", ""]);
    else if (T.n > 0) parts.push([" · " + sym + " 저장 일봉에 " + md(T.lastDay) + " 종가가 없어 견주지 않음", ""]);
    parts.push([" · 보고서 탭에서 받은 값(" + when + " 한국시간, Stock Relay 일봉 · 20분 넘게 늦은 값)" + (T.oldH ? " · " + T.oldH + "시간 전 값" : ""), ""]);
    // 15:51: 처음엔 짧은 한 줄 + "자세히" 단추. 연 상태는 이 기기에 기억(glance-te-open)
    const S = glTeShort(T, sym); if (!S) return { cls: "gls", parts };
    const wrap = el("span", "gls glte"), line = el("span", "gltes");
    if (teOpen) glPut(line, parts, c => c);
    else S.forEach(([t, v]) => { if (typeof t === "number") line.appendChild(el("b", tone(v), pct(t * 100))); else line.appendChild(document.createTextNode(t)); });
    const btn = el("button", "glteb", teOpen ? "접기 \u25b4" : "자세히 \u25be"); btn.type = "button"; btn.dataset.glte = "1"; btn.setAttribute("aria-expanded", teOpen ? "true" : "false");
    wrap.appendChild(line); wrap.appendChild(document.createTextNode(" ")); wrap.appendChild(btn);
    return { node: wrap };
  }
  // 18:10: "받으러 가기" — 보고서 탭으로 옮긴 뒤 rptetf.js 의 받기 단추를 찾아 화면 가운데로(절대 click() 하지 않음: Stock Relay 는 사람이 누를 때만)
  function glGoLoad() {
    if (typeof showTab === "function") showTab("report");
    let n = 0;
    const look = () => {
      const b = document.querySelector('#view-report button[data-rte="load"]');
      if (b && b.offsetParent !== null) { try { b.scrollIntoView({ block: "center" }); } catch (x) { b.scrollIntoView(); } try { b.focus({ preventScroll: true }); } catch (x) {} return; }
      if (++n < 20) setTimeout(look, 150); else scrollTo({ top: 0 });   // 3초 안에 없으면 보고서 탭 맨 위
    };
    look();
  }
  function paint() {
    const sym = typeof state !== "undefined" ? state.sym : null, b = sym ? books[sym] : null;
    const shut = isShut(); box.textContent = ""; box.classList.toggle("shut", shut);
    if (!b || !b.rows) { box.hidden = true; return; } box.hidden = false;
    const P = glPeriods(b.rows), today = etToday();
    const head = el("button", "glhead"); head.type = "button"; head.setAttribute("aria-expanded", String(!shut));
    const ht = el("span"); ht.appendChild(el("b", "", "한눈에 보기")); ht.appendChild(el("small", "", sym + " · " + (P ? md(P.day) + " 종가 기준" : ""))); head.appendChild(ht);
    head.appendChild(el("i", "", shut ? "펼치기" : "접기")); box.appendChild(head);
    const body = el("div", "glbody"), dl = el("dl", ""); dl.style.margin = "0"; body.appendChild(dl);

    // ① 기간 등락
    if (P) row(dl, "기간 등락", [
      { parts: [["1개월 ", ""], [pct(P.m1), tone(P.m1)], [" · 3개월 ", ""], [pct(P.m3), tone(P.m3)], [" · 1년 ", ""], [pct(P.y1), tone(P.y1)]] },
      { parts: [[(P.full ? "1년" : "저장된 " + P.hiSpan + "거래일") + " 최고가 대비 ", ""], [pct(P.fromHi), tone(P.fromHi)]] },
      { cls: "gls", text: "최고가 " + usd(P.hi) + "(" + md(P.hiDay) + " 장중) · 22·63·252거래일 전 종가와 견줌 · 분할 조정, 배당 미반영" + (P.y1 == null ? " · 저장 일봉이 1년 미만이라 1년 등락은 –" : "") }]);

    // ①-2 1년 범위 안 위치 (wrange.js 와 같은 계산, 관심종목 탭 "1년 범위" 막대와 같은 값)
    const G = glRange(b.rows);
    if (G) {
      const d = el("div", "glrow"); d.appendChild(el("dt", "", G.full ? "1년 범위" : "저장 범위")); const dd = el("dd");
      const l1 = el("span", "gll"); l1.appendChild(document.createTextNode("위치 ")); l1.appendChild(el("b", "", G.pos.toFixed(0) + "%"));
      l1.appendChild(document.createTextNode(" (0% 최저 · 100% 최고) · 최저가 대비 ")); l1.appendChild(el("b", tone(G.fromLo), pct(G.fromLo))); glRegroup(l1); dd.appendChild(l1);
      const bar = el("div", "glbar"); bar.setAttribute("aria-hidden", "true"); const dot = el("em"); dot.style.left = G.bar.toFixed(1) + "%"; bar.appendChild(dot); dd.appendChild(bar);
      const ends = el("div", "glends"); ends.appendChild(el("span", "", "최저 " + usd(G.lo) + " (" + G.loDay.slice(2, 4) + "." + md(G.loDay).replace("/", ".") + ")")); ends.appendChild(el("span", "", "최고 " + usd(G.hi) + " (" + G.hiDay.slice(2, 4) + "." + md(G.hiDay).replace("/", ".") + ")")); dd.appendChild(ends);
      // 지금 가격(watchnow.js 가 받아 둔 값)이 있으면 같은 범위 안 위치를 한 줄 더 + 막대에 파란 고리
      let gn = null; try { gn = glRangeNow(G, typeof window.watchNowGet === "function" ? window.watchNowGet(sym) : null, Date.now()); } catch (e) { gn = null; }
      GL.nowKey = sym + "|" + (gn ? gn.at + "|" + gn.ref : "");
      if (gn) {
        const ring = el("i", "glnow"); ring.style.left = gn.bar.toFixed(1) + "%"; bar.appendChild(ring);
        const l2 = el("span", "gll"); l2.appendChild(document.createTextNode("지금 " + usd(gn.ref) + " 기준 위치 ")); l2.appendChild(el("b", "glnowt", gn.pos.toFixed(0) + "%"));
        l2.appendChild(document.createTextNode(gn.side === "above" ? " (1년 최고가 위) · 최고가 대비 " : gn.side === "below" ? " (1년 최저가 아래) · 최저가 대비 " : " · 종가 기준보다 " + (gn.move < 0 ? "\u2212" : "+") + Math.abs(gn.move).toFixed(0) + "%p · 최저가 대비 "));
        const v = gn.side === "above" ? gn.fromHi : gn.fromLo; l2.appendChild(el("b", tone(v), pct(v))); glRegroup(l2);
        dd.insertBefore(l2, bar);
      }
      dd.appendChild(el("span", "gls", md(G.refDay) + " 종가가 " + (G.full ? "최근 1년(252거래일)" : "저장된 " + G.span + "거래일") + " 장중 최저가~최고가 사이 어디쯤인지(흰 점)" + (gn ? " · 파란 고리 = 지금 가격 " + kstHm(gn.at) + " 한국시간(" + (gn.live ? "실시간 참고 호가" : "15분 늦은 체결가") + ", 관심종목·차트 탭을 보는 동안 1분마다 받는 값)" : "") + " · 관심종목 탭 막대와 같은 계산 · 예측·신호 아님"));
      d.appendChild(dd); dl.appendChild(d);
    }

    // ② 실적
    const etf = isEtf(sym);
    const kind = etf === true ? kindOf(sym, b) : null;
    const fee = etf === true ? feeOf(sym) : null;
    if (kind) row(dl, "종류", [{ parts: [[kind.text, "b"]] },
      kind.id === "lev" ? { cls: "gls", text: "며칠 넘게 들고 있으면 수익률이 '기초 지수 등락 × 배수'와 달라질 수 있음" } : null,
      { cls: "gls", text: "펀드 이름(" + (kind.name || sym) + ")의 낱말로 나눔 · 운용사 공식 분류 아님" },
      fee ? { cls: "gll glfee", text: fee.main } : null, fee && fee.note ? { cls: "gls", text: fee.note } : null]);
    else if (fee) row(dl, "총보수", [{ cls: "gll glfee", text: fee.main }, fee.note ? { cls: "gls", text: fee.note } : null]);
    if (etf === true) row(dl, "실적", [{ cls: "gls", text: "ETF 라 회사 실적이 없습니다 — 구성은 '기업 정보 보기' → ETF 구성." }]);
    else {
      const f = GL.fin[sym]; if (!f) getFin(sym);
      if (!f || f === "loading") row(dl, "실적", [{ cls: "gls", text: "실적 자료를 불러오는 중…" }]);
      else if (f === "failed") row(dl, "실적", [{ cls: "gls glw", text: "실적 자료 파일을 읽지 못했습니다 — 페이지를 다시 열면 다시 읽습니다." }]);
      else if (f === "none") row(dl, "실적", [{ cls: "gls", text: "이 종목의 SEC 실적 자료는 아직 수집 전입니다(관심종목 주식 8곳만 있음)." }]);
      else {
        const F = glFinFacts(f), amt = t => (t ? (t.val < 0 ? "\u2212$" : "$") + (Math.abs(t.val) / 1e8).toLocaleString("en-US", { maximumFractionDigits: Math.abs(t.val) >= 1e11 ? 0 : 1 }) + "억" + (t.derived ? "*" : "") : "–");
        if (!F || (!F.rev && !F.ni)) row(dl, "실적", [{ cls: "gls", text: "SEC 공시에서 이어진 4개 분기 값을 찾지 못했습니다 — '기업 정보 보기' → 재무에서 분기별 값을 보세요." }]);
        else row(dl, "실적", [
          { parts: [["최근 4분기 매출 ", ""], [amt(F.rev), ""], [" (1년 전 4분기보다 ", ""], [pct(F.revYoy), tone(F.revYoy)], [")", ""]] },
          { parts: [["순이익 ", ""], [amt(F.ni), tone(F.ni && F.ni.val)], [" · EPS ", ""], [F.eps ? (F.eps.val < 0 ? "\u2212$" : "$") + Math.abs(F.eps.val).toFixed(2) + (F.eps.derived ? "*" : "") : F.epsOld ? "기준 다름" : "–", tone(F.eps && F.eps.val)], [F.epsYoy != null ? " (1년 전 대비 " + pct(F.epsYoy) + ")" : "", ""]] },
          { cls: "gls", text: "SEC 공시 값(억 달러) · 마지막 분기 " + (F.lastEnd ? F.lastEnd.slice(2, 7).replace("-", ".") + " 끝" : "–") + " · " + (F.filed ? md(F.filed) + " 공시" : "공시일 –")
            + (F.derived ? " · * 는 연간 − 3개 분기로 계산" : "") + (F.epsOld && !F.eps ? " · EPS 는 분할 전후 기준이 달라 합하지 않음" : "") }]);
      }
    }

    // ③ 다음 일정
    if (GL.evState === "idle") getJson("data/events.json", "ev");
    if (GL.divState === "idle") getJson("data/dividends.json", "div");
    if (GL.evState === "loading" || GL.divState === "loading") row(dl, "다음 일정", [{ cls: "gls", text: "일정 자료를 불러오는 중…" }]);
    else {
      const N = glNext(GL.ev, GL.div, sym, today), dd = d => { const n = glDays(today, d); return n === 0 ? "오늘" : "D-" + n; }, lines = [];
      if (GL.evState === "failed") lines.push({ cls: "gls glw", text: "일정 파일(data/events.json)을 읽지 못했습니다." });
      else if (etf !== true) lines.push(N.earn ? { parts: [["실적 발표 ", ""], [md(N.earn.date) + "(" + glWeekday(N.earn.date) + ")", ""], [(N.earn.when === "pre" ? " 장 전" : N.earn.when === "post" ? " 장 후" : "") + " · " + dd(N.earn.date) + " · 예정일(바뀔 수 있음)", ""]] }
        : { cls: "gls", text: "다음 실적 발표일: 일정 목록에 아직 없음(회사 미발표 또는 미수집)" });
      if (GL.divState === "ok") {
        if (N.divUp) lines.push({ parts: [["배당락 ", ""], [md(N.divUp.ex), ""], [" · 주당 $" + N.divUp.amount + " · " + dd(N.divUp.ex) + (N.divUp.pay ? " · 지급 " + md(N.divUp.pay) : "") + " (회사 발표)", ""]] });
        else if (N.divLast) lines.push({ cls: "gls", text: "다음 배당락: 아직 발표 없음 · 최근 배당락 " + N.divLast.ex + " 주당 $" + N.divLast.amount });
        else if (N.divNone) lines.push({ cls: "gls", text: "배당: 최근 배당 기록 없음(확인함)" });
        else if (!N.divChecked) lines.push({ cls: "gls", text: "배당: 이 종목의 배당 자료는 아직 수집 전" });
      }
      if (N.fed) lines.push({ parts: [["다음 FOMC 금리 결정 ", ""], [md(N.fed.date) + "(" + glWeekday(N.fed.date) + ")", ""], [" · " + dd(N.fed.date), ""]] });
      lines.push({ cls: "gls", text: "미국 동부 날짜 · 오늘(미국 " + md(today) + ") 기준 D-며칠 · 일정 탭 자료" + (GL.ev && GL.ev.updated_at_kst ? "(" + GL.ev.updated_at_kst.slice(5).replace("-", "/") + " 갱신)" : "") });
      row(dl, "다음 일정", lines);
    }

    // ④ 내 브리핑(report.js 의 R) — 그 종목이 있을 때만
    try { const s = typeof R !== "undefined" && R.state === "ok" ? R.data.stocks.find(x => x.ticker === sym) : null;
      if (s) row(dl, "내 브리핑", [
        { parts: [[String(s.role || "–"), ""], [s.theme ? " · " + s.theme : "", ""]] },
        s.catalyst ? { cls: "gls", text: "촉매: " + s.catalyst } : null,
        s.next_event ? { cls: "gls", text: "다음 일정: " + glBriefDue(s.next_event, R.data.date_kst, today, window.RPD) } : null,
        glTeLine(s, sym, b.rows),
        ...glBriefAge(R.data, Date.now())]); } catch (e) {}

    const go = el("button", "wbtn glgo", "기업 정보에서 재무·회사 소개 더 보기"); go.type = "button"; go.dataset.glgo = "1"; body.appendChild(go);
    // "이 종목 요약 복사"(symcopy.js) — 위에서 읽은 자료를 그대로 넘긴다
    if (typeof window.sycGive === "function") try {
      const f = GL.fin[sym], br = typeof R !== "undefined" && R.state === "ok" ? R.data.stocks.find(x => x.ticker === sym) : null, done = GL.evState === "ok" && GL.divState !== "loading";
      window.sycGive(body, go, { sym, etf: etf === true, today, fin: f && typeof f === "object" ? { state: "ok", F: glFinFacts(f) } : { state: f || "loading" }, next: done ? glNext(GL.ev, GL.div, sym, today) : null, brief: br || null, briefDay: br ? R.data.date_kst : "" });
    } catch (e) { console.log("symcopy", e); }
    body.appendChild(el("p", "glfoot", "저장된 자료를 모은 요약입니다(실시간 아님). 점수나 예측이 아니며 매수·매도 판단이 아닙니다."));
    if (shut) try {
      const f = GL.fin[sym], ok = f && typeof f === "object", F = ok ? glFinFacts(f) : null, G1 = glRange(b.rows), n = G1 ? glRangeNow(G1, typeof window.watchNowGet === "function" ? window.watchNowGet(sym) : null, Date.now()) : null;
      const key = el("dl", "glkey");
      glShort({ P, G: G1, n, F, fin: etf === true ? "etf" : ok ? "ok" : f || "loading", kind: etf === true ? kindOf(sym, b) : null, fee: etf === true ? feeOf(sym) : null, N: glNext(GL.ev, GL.div, sym, today), ev: GL.evState, div: GL.divState, today }).forEach(x => {
        key.appendChild(el("dt", "", x.name)); const dd = el("dd"); glPut(dd, x.parts, tone); key.appendChild(dd); });
      box.appendChild(key);
      box.appendChild(el("p", "glfoot", "저장된 자료(실시간 아님)" + (F && F.lastEnd ? " · 실적은 SEC 공시 " + F.lastEnd.slice(2, 7).replace("-", ".") + " 끝 분기까지 4분기 합" : "") + " · 일정은 미국 날짜 · 예측 아님"));
    } catch (e) { console.log("glance short", e); }
    box.appendChild(body);
  }
  box.addEventListener("click", e => {
    if (e.target.closest(".glhead")) { saved = isShut() ? "0" : "1"; visit = false; try { localStorage.setItem("glance-shut", saved); } catch (x) {} paint(); const h = box.querySelector(".glhead"); if (h) h.focus({ preventScroll: true }); return; }
    if (e.target.closest("[data-glteload]")) { glGoLoad(); return; }
    if (e.target.closest("[data-glte]")) { teOpen = !teOpen; try { localStorage.setItem("glance-te-open", teOpen ? "1" : "0"); } catch (x) {} paint(); const t = box.querySelector("[data-glte]"); if (t) t.focus({ preventScroll: true }); return; }
    if (e.target.closest("[data-glgo]") && state.sym && typeof openCompany === "function") { if (typeof X !== "undefined") X.msg = ""; openCompany(state.sym); }
  });
  window.paintGlance = paint;
  window.glanceReveal = () => { if (isShut()) { visit = true; paint(); } };   // 찾기로 카드 안을 찾아올 때 이번에만 펼친다(기억하지 않음)
  if (narrow && narrow.addEventListener) narrow.addEventListener("change", () => { if (saved === null && !visit) paint(); });
  // watchnow.js 가 새 지금 가격을 받으면(1분마다) 차트 탭을 보는 동안 이 카드만 다시 그린다(값이 바뀌었을 때만)
  setInterval(() => { try {
    if (document.activeElement && document.activeElement.id === "sycText") return;   // 요약 글을 손으로 고르는 동안에는 다시 그리지 않는다
    if (document.hidden || typeof currentTab === "undefined" || currentTab !== "chart" || typeof window.watchNowGet !== "function" || box.hidden) return;
    const sym = state.sym, g = sym ? window.watchNowGet(sym) : null, key = sym + "|" + (g && g.price > 0 && isFinite(g.at) ? g.at + "|" + g.price : "");
    if (GL.nowKey !== undefined && key !== GL.nowKey && (g || GL.nowKey.split("|")[1])) paint();
  } catch (e) {} }, 3000);
  if (typeof render === "function") { const r0 = render; render = function () { const v = r0.apply(this, arguments); try { paint(); } catch (e) { console.log("glance", e); } return v; }; }
  document.addEventListener("books-ready", () => { try { paint(); } catch (e) {} });
  window.addEventListener("load", () => { try { if (!feeWait && state.sym && isEtf(state.sym) === true) paint(); } catch (e) {} });   // 뒤에 불러온 etfkind.js 가 준비되면 총보수 줄을 채운다
  try { paint(); } catch (e) {}
})();
