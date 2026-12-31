// 시장 탐색 탭의 "섹터 비교": 수집된 종목을 섹터별로 묶어 종목 수와 시가총액 합을 견준다.
// 저장된 목록(data/universe.json)의 값만 쓴다. 크기 비교일 뿐 유망도나 추천 순위가 아니다.
// 주식 종류가 둘인 회사(GOOGL·GOOG 처럼 회사명이 같은 티커)는 두 줄 모두 회사 전체 시가총액이 적혀 있어,
// 합계에서는 회사명 기준으로 한 번만(큰 값) 센다. 종목 수는 티커 수 그대로다.
// 계산만 하는 함수(uniqueCompanies, medianOf, sectorStats, sortSectors)는 node 로 따로 테스트할 수 있다.

// 회사명이 같은 줄은 시가총액이 가장 큰 한 줄만 남긴다
function uniqueCompanies(items) {
  const best = {};
  items.forEach(x => {
    const k = x.name || x.sym, cur = best[k];
    if (!cur || (x.cap_b || 0) > (cur.cap_b || 0)) best[k] = x;
  });
  return Object.keys(best).map(k => best[k]);
}
// 가운데 값 (짝수 개면 가운데 두 값의 평균). 빈 목록이면 null
function medianOf(nums) {
  const a = nums.filter(v => v != null && isFinite(v)).sort((p, q) => p - q);
  if (!a.length) return null;
  const m = a.length >> 1;
  return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
}
// 섹터별 통계: { total: 전체 시가총액 합(회사 한 번씩), companies: 회사 수, rows: [...] }
// row = { id 섹터 코드("none"=분류 미확인), n 티커 수, firms 회사 수, cap 시가총액 합, share 전체에서 차지하는 비율(%),
//         median 회사 시가총액 가운데 값, top [시가총액 큰 회사 3곳], inds [{id 산업, n 티커 수, cap 합}] 시가총액 합 큰 순 }
function sectorStats(items) {
  const groups = {};
  items.forEach(x => { const k = x.sector || "none"; (groups[k] = groups[k] || []).push(x); });
  const all = uniqueCompanies(items), total = all.reduce((s, x) => s + (x.cap_b || 0), 0);
  const rows = Object.keys(groups).map(id => {
    const list = groups[id], firms = uniqueCompanies(list), cap = firms.reduce((s, x) => s + (x.cap_b || 0), 0);
    const byInd = {};
    list.forEach(x => { if (!x.industry) return; const g = byInd[x.industry] = byInd[x.industry] || []; g.push(x); });
    const inds = Object.keys(byInd).map(k => ({ id: k, n: byInd[k].length, cap: uniqueCompanies(byInd[k]).reduce((s, x) => s + (x.cap_b || 0), 0) }))
      .sort((a, b) => b.cap - a.cap || (a.id < b.id ? -1 : 1));
    const top = firms.slice().sort((a, b) => (b.cap_b || 0) - (a.cap_b || 0) || (a.sym < b.sym ? -1 : 1)).slice(0, 3);
    return { id, n: list.length, firms: firms.length, cap, share: total ? cap / total * 100 : 0, median: medianOf(firms.map(x => x.cap_b)), top, inds };
  });
  return { total, companies: all.length, rows };
}
// ── 섹터별 기간 수익률 (2026-12-19 개발 작업 추가) ──
// snapItems = data/market_snapshot.json 의 items(티커 → {r5, r21, check …}). key = "r5" | "r21" (5·21거래일 전 종가 대비 %).
// 회사 한 번씩(uniqueCompanies) 센다. 40% 넘는 큰 변동이라 확인 중(check)인 종목과 값이 없는 종목은 뺀다(빠진 수를 따로 센다).
// 결과 { n 센 회사 수, miss 뺀 수, median 가운데 값, wavg 시가총액 가중 평균(가중치 = universe.json 의 cap_b), up 오른 회사 수, down 내린 회사 수 }.
// 셀 회사가 없으면 null. 과거 등락의 집계일 뿐 유망도·추천 순위가 아니다.
function sectorReturn(items, snapItems, key) {
  if (!snapItems) return null;
  let n = 0, miss = 0, up = 0, down = 0, wsum = 0, wv = 0; const vals = [];
  uniqueCompanies(items).forEach(x => {
    const r = snapItems[x.sym], v = r && !r.check ? r[key] : null;
    if (v == null || !isFinite(v)) { miss++; return; }
    n++; vals.push(v); if (v > 0) up++; else if (v < 0) down++;
    const w = x.cap_b > 0 ? x.cap_b : 0; wsum += w; wv += w * v;
  });
  if (!n) return null;
  const iq = vals.length >= SEC_IQR_MIN;   // 2026-12-31 17:10: 가운데 절반 범위(secQuantile)
  return { n, miss, median: medianOf(vals), wavg: wsum ? wv / wsum : null, up, down, q1: iq ? secQuantile(vals, 0.25) : null, q3: iq ? secQuantile(vals, 0.75) : null };
}
// ── 섹터 · 테마 안 흩어짐: 가운데 절반 범위 (2026-12-31 17:10 개발 작업 추가, 후보 7 섹터 · 테마 비교) ──
// sectorReturn 이 센 회사 등락률(같은 회사 한 번씩 · check 뺌)의 아래 사분위(25%) ~ 위 사분위(75%). 선형 보간(엑셀 QUARTILE.INC · R type 7 과 같음),
// p = 0.5 이면 medianOf 와 같은 값. 회사가 SEC_IQR_MIN(8) 개 미만이면 범위를 보이지 않는다(q1 · q3 = null). 폭이 좁으면 함께 움직였고 넓으면 회사마다 갈렸다는 뜻 — 지난 등락의 흩어짐일 뿐 앞으로의 범위가 아니다.
const SEC_IQR_MIN = 8;
const SEC_IQR_NOTE = " '가운데 절반'은 회사 등락률을 작은 것부터 늘어놓았을 때 아래 25% ~ 위 25% 자리 사이(사분위 범위)로, 폭이 좁으면 회사들이 함께 움직였고 넓으면 회사마다 갈렸다는 뜻입니다(회사 8곳 미만이면 적지 않음).";
function secQuantile(nums, p) {
  const a = nums.filter(v => v != null && isFinite(v)).sort((x, y) => x - y);
  if (!a.length) return null;
  const h = (a.length - 1) * p, lo = Math.floor(h), hi = Math.ceil(h);
  return a[lo] + (a[hi] - a[lo]) * (h - lo);
}
// "가운데 절반 −8.1 ~ +2.3% (폭 10.4%p)" | "" — 카드 글
function secIqrText(q) {
  if (!q || q.q1 == null || q.q3 == null) return "";
  const f = v => (v < 0 ? "\u2212" : v > 0 ? "+" : "") + Math.abs(v).toFixed(1);
  return "가운데 절반 " + f(q.q1) + " ~ " + f(q.q3) + "% (폭 " + (q.q3 - q.q1).toFixed(1) + "%p)";
}
// 섹터 통계 줄마다 ret = { r5, r21 } 을 붙이고, 전체(수집된 주식 모두) 값도 돌려준다
function sectorReturnsAll(items, snapItems) {
  const groups = {};
  items.forEach(x => { const k = x.sector || "none"; (groups[k] = groups[k] || []).push(x); });
  const by = {}; Object.keys(groups).forEach(id => { by[id] = { r5: sectorReturn(groups[id], snapItems, "r5"), r21: sectorReturn(groups[id], snapItems, "r21") }; });
  return { by, all: { r5: sectorReturn(items, snapItems, "r5"), r21: sectorReturn(items, snapItems, "r21") } };
}
// ── 섹터 전체 대비 (2026-12-31 17:50 개발 작업 추가, 후보 3 · 7 섹터 대비 상대강도) ──
// secRelOf(ret 섹터 {r5, r21}, all 수집 주식 전체 {r5, r21}) → { r5, r21 } = 섹터 가중 수익률 − 전체 가중 수익률(%p). 어느 한쪽 값이 없으면 그 칸 null.
// 테마 카드의 "수집 주식 전체 대비"(themeStats 의 rel)와 같은 셈. 지난 등락의 차이일 뿐 앞으로의 강약을 뜻하지 않는다.
const SEC_REL_NOTE = " '전체 대비'는 섹터의 가중 수익률에서 수집 주식 전체의 가중 수익률을 뺀 값(%p)으로, +면 그 기간 전체보다 더 올랐거나 덜 내렸다는 뜻입니다.";
function secRelOf(ret, all) {
  const one = k => (ret && ret[k] && ret[k].wavg != null && isFinite(ret[k].wavg) && all && all[k] && all[k].wavg != null && isFinite(all[k].wavg) ? ret[k].wavg - all[k].wavg : null);
  return { r5: one("r5"), r21: one("r21") };
}
// ── 섹터별 거래대금 · 거래량 몰림 (2026-12-29 16:40 개발 작업 추가, 후보 7 섹터 · 테마 비교) ──
// snapItems = market_snapshot.json 의 items. 같은 거래일(as_of) 하루치 dv_m(거래대금 근사, 백만 달러 = 종가 × 거래량)과 vr(거래량 ÷ 직전 20거래일 평균)만 쓴다.
// 거래대금은 실제로 거래된 돈이라 주식 종류가 둘인 회사(GOOGL · GOOG)도 티커마다 더한다(회사 한 번씩이 아님). 40% 넘는 큰 변동이라 확인 중(check)인 종목과 값이 없는 종목은 뺀다(miss).
// 결과 { n 센 티커 수, miss 뺀 수, dv 거래대금 합(백만 달러), vrMed 거래량 배수 가운데 값, hot 평소의 2배 이상(vr ≥ 2) 티커 수 } | null. 과거 하루 거래의 집계일 뿐 신호 · 추천이 아니다.
const SEC_VOL_HOT = 2;   // 거래량 배수 기준(차트 탭 "평균의 2배 이상인 날" · 시장 탐색 거래량 배수와 같은 2배)
function sectorVolume(items, snapItems) {
  if (!snapItems) return null;
  let n = 0, miss = 0, dv = 0, hot = 0; const vrs = [];
  (items || []).forEach(x => {
    const r = x && snapItems[x.sym]; if (!r || r.check || !(r.dv_m >= 0) || !isFinite(r.dv_m)) { miss++; return; }
    n++; dv += r.dv_m; if (r.vr != null && isFinite(r.vr)) { vrs.push(r.vr); if (r.vr >= SEC_VOL_HOT) hot++; }
  });
  if (!n) return null;
  return { n, miss, dv, vrMed: vrs.length ? medianOf(vrs) : null, hot };
}
// 섹터 줄마다 vol 을 붙이고 dvShare(전체 거래대금에서 차지하는 %) · tilt(거래대금 비중 ÷ 시가총액 비중)를 채운다. 전체 값을 돌려준다
function sectorVolumeAll(stocks, rows, snapItems) {
  const all = sectorVolume(stocks, snapItems); if (!all) return null;
  const groups = {}; (stocks || []).forEach(x => { const k = x.sector || "none"; (groups[k] = groups[k] || []).push(x); });
  (rows || []).forEach(r => { r.dvTop = sectorDvTop(groups[r.id] || [], snapItems); const v = sectorVolume(groups[r.id] || [], snapItems); if (v) { v.dvShare = all.dv > 0 ? v.dv / all.dv * 100 : null; v.tilt = v.dvShare != null && r.share > 0 ? v.dvShare / r.share : null; } r.vol = v; });
  return all;
}
// 테마 줄마다 vol 을 붙인다(2026-12-29 16:51 개발 작업, 16:40 섹터 줄의 짝). 전체 = 수집 주식 전체(섹터 줄과 같은 분모).
// tilt = 거래대금 비중 ÷ 시가총액 비중(테마 시가총액 합 r.cap ÷ 수집 주식 전체 회사 시가총액 합 totalCap). 테마끼리 겹치는 종목이 있어도 각 테마에서 따로 센다
function themeVolumeAll(stocks, rows, snapItems, totalCap) {
  const all = sectorVolume(stocks, snapItems); if (!all) return null;
  (rows || []).forEach(r => { r.dvTop = sectorDvTop(r.members || [], snapItems); const v = sectorVolume(r.members || [], snapItems); if (v) { v.dvShare = all.dv > 0 ? v.dv / all.dv * 100 : null; const cs = totalCap > 0 && r.cap > 0 ? r.cap / totalCap * 100 : null; v.tilt = v.dvShare != null && cs ? v.dvShare / cs : null; } r.vol = v; });
  return all;
}
const secDvText = m => (typeof capText === "function" ? capText(m / 1000) : "$" + (m / 1000).toFixed(1) + "B");   // 백만 달러 → 시가총액과 같은 모양
function secVolLine(v, day) {
  if (!v) return `<div class="sret"><span>거래대금 <b>값 없음</b></span></div>`;
  const sh = v.dvShare != null ? ` · 전체의 <b class="num">${v.dvShare.toFixed(1)}%</b>` : "", tl = v.tilt != null ? ` <small>(시가총액 비중의 ${v.tilt.toFixed(2)}배)</small>` : "";
  return `<div class="sret svol"><span>${esc(day || "")} 거래대금 <b class="num">${secDvText(v.dv)}</b>${sh}${tl}</span>`
    + `<span>거래량 배수 가운데 <b class="num">${v.vrMed != null ? v.vrMed.toFixed(2) + "배" : "–"}</b> · <small>평소 2배 이상 ${v.hot}개${v.miss ? " · 값 없음 " + v.miss : ""}</small></span></div>`;
}
const SEC_VOL_NOTE = " 거래대금 줄: 같은 거래일 하루의 종가 × 거래량(근사)을 티커마다 더한 값이고(주식 종류가 둘인 회사도 둘 다 셈), '시가총액 비중의 몇 배'는 이 섹터가 거래대금에서 차지한 비율을 시가총액에서 차지한 비율로 나눈 값입니다(1배보다 크면 크기에 비해 그날 거래가 많았음). 거래량 배수는 그날 거래량 ÷ 직전 20거래일 평균의 가운데 값, '평소 2배 이상'은 그 배수가 2 이상인 티커 수입니다. 하루치 거래를 센 것일 뿐 돈이 들어오거나 나간 방향, 앞으로의 움직임을 뜻하지 않습니다.";
// ── 섹터 · 테마 카드 "그날 거래대금이 큰 종목" 줄 + 거래대금 큰 순 목록 바로가기 (2026-12-29 18:10 개발 작업, 16:40 거래대금 줄의 짝) ──
// 거래대금 줄과 같은 값(market_snapshot.json 의 dv_m, 같은 거래일 하루)만 쓴다. check 종목 · 값 없는 종목은 뺀다. 티커마다 센다(거래대금 줄과 같음).
// 결과 [{ sym, dv 백만 달러, pct 이 묶음 거래대금 합에서 차지하는 % }] — 큰 순, 같으면 티커 순. 하루치 값을 늘어놓은 것일 뿐 순위 · 추천이 아니다.
const SEC_DV_TOP = 3;
function sectorDvTop(items, snapItems, k) {
  if (!snapItems) return [];
  const got = []; let tot = 0;
  (items || []).forEach(x => { const r = x && snapItems[x.sym]; if (!r || r.check || !(r.dv_m >= 0) || !isFinite(r.dv_m)) return; got.push({ sym: x.sym, dv: r.dv_m }); tot += r.dv_m; });
  got.sort((a, b) => b.dv - a.dv || (a.sym < b.sym ? -1 : a.sym > b.sym ? 1 : 0));
  return got.slice(0, k == null ? SEC_DV_TOP : k).map(v => ({ sym: v.sym, dv: v.dv, pct: tot > 0 ? v.dv / tot * 100 : null }));
}
function secDvTopLine(top, kind, id, name) {
  if (!top || !top.length) return "";
  const rows = top.map(v => `<span class="smvp"><button type="button" class="smvb" data-smvco="${esc(v.sym)}" title="${esc(v.sym)} 기업 정보">${esc(v.sym)}</button> ${secDvText(v.dv)}${v.pct != null ? ` <small>${v.pct.toFixed(0)}%</small>` : ""}</span>`).join("");   // 21:51 티커 단추(21:31 smvb 와 같은 꼴 · 같은 처리)
  return `<div class="stop sdvtop smv"><small>그날 거래대금이 큰 종목 (% = 이 묶음 거래대금 중 비중)</small>${rows}`
    + `<button type="button" class="wbtn sdvgo" data-sdv="${kind}" data-sid="${esc(id)}" aria-label="${esc(name)} 종목을 거래대금 큰 순으로 보기">거래대금 큰 순으로 종목 보기</button></div>`;
}
// 2026-12-31 22:10 개발 작업: 섹터 · 테마 카드 "시가총액이 큰 회사" · "이 테마에 든 내 관심종목" 줄의 티커도 같은 단추(div 에 smv 클래스) — 누르면 기업 정보. 값은 그대로.
// 2026-12-31 21:51 개발 작업: 이 줄의 티커도 단추(button.smvb data-smvco, div 에 smv 클래스) — 누르면 기업 정보(company.js openCompany). 클릭은 #xSecView 의 data-smvco 처리(21:31)가 받는다. 거래대금 · % 값은 그대로.
// 단추 → 그 섹터(테마) 종목 목록을 "거래대금 큰 순"으로 연다(explore.js 의 SNAP_SORTS "dv-desc" — 시세 요약이 있을 때만 그 정렬이 있다)
function secDvGo(kind, id) {
  if (kind === "theme") { const t = (THEME.list || []).find(v => v.id === id); if (!t || typeof exploreShowTheme !== "function") return; exploreShowTheme(t); }
  else { if (typeof exploreShow !== "function") return; exploreShow(id, "all"); }
  const sel = $("xSort");
  if (sel && sel.querySelector('option[value="dv-desc"]')) { X.sort = "dv-desc"; sel.value = "dv-desc"; }
  paintExplore(); $("xMode").scrollIntoView({ block: "start" });
}
// ── 섹터 · 테마 안에서 많이 오른 · 내린 회사 (2026-12-31 19:50 개발 작업 추가, 후보 7 섹터 · 테마 비교 / 로드맵 S) ──
// 시세 요약(market_snapshot.json)의 r5 · r21 로, 묶음 안 회사(같은 회사 한 번씩 = uniqueCompanies · 40% 넘게 움직여 확인 중(check)인 종목 · 값 없는 종목 뺌 — sectorReturn 과 같은 거름)를
// 등락률 순으로 늘어놓아 오른 회사 가운데 위 SEC_MV_TOP(3)곳, 내린 회사 가운데 아래 3곳을 고른다. 0% 인 회사는 어느 쪽에도 넣지 않는다. 같은 값이면 티커 알파벳 순.
// 지난 등락을 옮겨 적은 것일 뿐 추천 · 순위 · 앞으로의 움직임이 아니다. 계산 함수(secMoveTop · secMovesOf)는 node 로 테스트할 수 있다.
const SEC_MV_TOP = 3;
function secMoveTop(items, snapItems, key, k) {
  if (!snapItems) return null;
  const got = [], kk = k == null ? SEC_MV_TOP : k;
  uniqueCompanies(items || []).forEach(x => { const r = snapItems[x.sym], v = r && !r.check ? r[key] : null; if (v == null || !isFinite(v)) return; got.push({ sym: x.sym, v: +v }); });
  if (!got.length) return null;
  const by = (a, b) => (a.sym < b.sym ? -1 : a.sym > b.sym ? 1 : 0);
  const up = got.filter(x => x.v > 0).sort((a, b) => b.v - a.v || by(a, b)).slice(0, kk);
  const dn = got.filter(x => x.v < 0).sort((a, b) => a.v - b.v || by(a, b)).slice(0, kk);
  return { up, dn, n: got.length };
}
function secMovesOf(items, snapItems) { return snapItems ? { r5: secMoveTop(items, snapItems, "r5"), r21: secMoveTop(items, snapItems, "r21") } : null; }
function secMoveLine(mv, day) {
  if (!mv || (!mv.r5 && !mv.r21)) return "";
  const pc = v => (v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(1) + "%";
  const part = (lab, xs, cls) => !xs || !xs.length ? `<span class="smvr"><small>${lab}</small> 없음</span>`
    : `<span class="smvr"><small>${lab}</small> ` + xs.map(x => `<span class="smvp"><button type="button" class="smvb" data-smvco="${esc(x.sym)}" title="${esc(x.sym)} 기업 정보">${esc(x.sym)}</button> <b class="num ${cls}">${pc(x.v)}</b></span>`).join(" · ") + `</span>`;
  const per = (lab, m) => !m ? "" : part(lab + " 오름", m.up, "up") + part(lab + " 내림", m.dn, "down");
  return `<div class="stop smv"><small>많이 오른 · 내린 회사${day ? " (" + esc(day) + " 종가 기준)" : ""}</small>${per("5거래일", mv.r5)}${per("21거래일", mv.r21)}</div>`;
}
// 2026-12-31 21:31 개발 작업: 티커가 단추(button.smvb data-smvco)가 되어 누르면 그 회사 기업 정보(company.js openCompany)가 열린다.
//  ETF 종류 카드(etfkind.js ekMoveLine)도 같은 단추를 쓰고, 누름은 아래 #xSecView 공통 듣기에서 받는다. "← 섹터 비교로" 로 돌아온다.
const SEC_MV_NOTE = " '많이 오른 · 내린 회사'는 이 묶음 회사(같은 회사 한 번 · 확인 중인 종목 뺌)를 5거래일 · 21거래일 등락률 순으로 늘어놓아 오른 회사 위 3곳, 내린 회사 아래 3곳을 적은 것으로(0%는 넣지 않음), 지난 등락을 옮긴 것일 뿐 추천이나 앞으로의 움직임이 아닙니다. 티커를 누르면 그 회사 기업 정보가 열립니다.";
// 정렬: "cap" 시가총액 합 큰 순, "n" 종목 많은 순, "median" 가운데 값 큰 순,
// "r5w"/"r21w" 5·21거래일 시가총액 가중 수익률 높은 순("-asc" 가 붙으면 낮은 순, 값이 없으면 맨 뒤). 분류 미확인은 늘 맨 끝.
function sortSectors(rows, by) {
  const fs = flowSort(by) || secIqrSort(by);
  if (fs) return rows.slice().sort((a, b) => (a.id === "none") - (b.id === "none") || fs(a, b) || (a.id < b.id ? -1 : 1));
  const rk = /^(r5|r21)w(-asc)?$/.exec(by || "");
  if (rk) {
    const v = r => (r.ret && r.ret[rk[1]] && r.ret[rk[1]].wavg != null ? r.ret[rk[1]].wavg : null), dir = rk[2] ? 1 : -1;
    return rows.slice().sort((a, b) => (a.id === "none") - (b.id === "none") || (v(a) == null) - (v(b) == null) || ((v(a) || 0) - (v(b) || 0)) * dir || (a.id < b.id ? -1 : 1));
  }
  if (by === "dvsh" || by === "vrmed") {   // 거래대금 비중 큰 순 · 거래량 배수 가운데 값 큰 순(2026-12-29 16:40). 값이 없으면 뒤로
    const v = r => (!r.vol ? null : by === "dvsh" ? r.vol.dvShare : r.vol.vrMed);
    return rows.slice().sort((a, b) => (a.id === "none") - (b.id === "none") || (v(a) == null) - (v(b) == null) || (v(b) || 0) - (v(a) || 0) || (a.id < b.id ? -1 : 1));
  }
  const val = r => (by === "n" ? r.n : by === "median" ? (r.median || 0) : r.cap);
  return rows.slice().sort((a, b) => (a.id === "none") - (b.id === "none") || val(b) - val(a) || (a.id < b.id ? -1 : 1));
}
// ── 등락 흐름 종목 수 (2026-12-23 19시 개발 작업 추가) ──
// 섹터·테마 카드에 "모두 오름 · 모두 내림 · 21일 내림 5일 오름 · 21일 오름 5일 내림" 종목 수를 붙인다. 묶는 기준과 세는 함수는 explore.js 의
// EXPLORE_FLOWS · exploreFlowCounts 를 그대로 쓴다(여기에 새 기준 없음). 누르면 열리는 종목 목록과 같아야 하므로 회사가 아니라 티커 수로 센다.
// flowShare(f, id) → 견줄 수 있는 종목(all − miss) 가운데 그 흐름인 종목의 비율(%) | null
function flowShare(f, id) { const n = f ? f.all - f.miss : 0; return n > 0 && f[id] != null ? f[id] / n * 100 : null; }
// 정렬 "up3p" 모두 오름 비율 큰 순, "dn3p" 모두 내림 비율 큰 순. 비율이 없으면 뒤로. 정렬이 이 둘이 아니면 null
// ── 가운데 절반 폭으로 정렬 (2026-12-31 19:10 개발 작업, 후보 7 섹터 · 테마 비교 — 17:12 "가운데 절반"의 짝) ──
// "iqr5"/"iqr21" 5·21거래일 가운데 절반 폭(q3 − q1, %p) 넓은 순(회사마다 많이 갈린 묶음 먼저), "-asc" 가 붙으면 좁은 순(함께 움직인 묶음 먼저).
// 회사가 SEC_IQR_MIN(8) 개 미만이라 폭이 없는 묶음은 늘 뒤로. 정렬이 이 넷이 아니면 null. 흩어짐을 견준 것일 뿐 순위 · 추천이 아니다.
const SEC_IQR_SORTS = [["iqr5", "5거래일 가운데 절반 폭 넓은 순(회사마다 갈림)"], ["iqr5-asc", "5거래일 가운데 절반 폭 좁은 순(함께 움직임)"],
  ["iqr21", "21거래일 가운데 절반 폭 넓은 순(회사마다 갈림)"], ["iqr21-asc", "21거래일 가운데 절반 폭 좁은 순(함께 움직임)"]];
function secIqrWidth(r, k) { const q = r && r.ret && r.ret[k]; return q && q.q1 != null && q.q3 != null && isFinite(q.q1) && isFinite(q.q3) ? q.q3 - q.q1 : null; }
function secIqrSort(by) {
  const m = /^iqr(5|21)(-asc)?$/.exec(by || ""); if (!m) return null;
  const k = "r" + m[1], dir = m[2] ? 1 : -1;
  return (a, b) => { const x = secIqrWidth(a, k), y = secIqrWidth(b, k); return (x == null) - (y == null) || ((x || 0) - (y || 0)) * dir; };
}
function flowSort(by) {
  const m = /^(up3|dn3)p$/.exec(by || ""); if (!m) return null;
  return (a, b) => { const x = flowShare(a.flow, m[1]), y = flowShare(b.flow, m[1]); return (x == null) - (y == null) || (y || 0) - (x || 0); };
}
// ── 테마별 묶음 (2026-12-19 09:40 개발 작업 추가, 로드맵 S) ──
// 테마 = data/themes.json 에 적힌 "GICS 산업 이름 묶음". 종목을 하나씩 고르지 않고 universe.json 의 industry 값으로만 묶는다.
// cleanThemes(d) → [{id, name, industries:[…]}] | null (형식이 틀린 줄은 버린다. 한 줄도 없으면 null)
function cleanThemes(d) {
  if (!d || !Array.isArray(d.themes)) return null;
  const out = [], ids = {};
  d.themes.forEach(t => {
    if (!t || typeof t.id !== "string" || !/^[a-z0-9_-]{1,24}$/.test(t.id) || ids[t.id] || typeof t.name !== "string" || !t.name || !Array.isArray(t.industries)) return;
    const inds = t.industries.filter((k, i, a) => typeof k === "string" && k && a.indexOf(k) === i);
    if (!inds.length) return;
    ids[t.id] = true; out.push({ id: t.id, name: t.name, industries: inds });
  });
  return out.length ? out : null;
}
// themeStats(items 주식 목록, snapItems 시세 요약(없으면 null), themes) → { all:{r5,r21}|null, covered 테마에 묶인 티커 수, rows:[…] }
// row = { id, name, order 정의 순서, n 티커 수, firms 회사 수, cap 시가총액 합(회사 한 번씩), inds [{id 산업, n 티커 수}],
//         ret {r5, r21}(sectorReturn 과 같은 꼴) | null, rel {r5, r21} = 테마 가중 수익률 − 수집 주식 전체 가중 수익률(%p, 못 구하면 null),
//         top 시가총액 큰 회사 3곳, members 티커 전부(시가총액 큰 순) }
function themeStats(items, snapItems, themes) {
  const all = snapItems ? { r5: sectorReturn(items, snapItems, "r5"), r21: sectorReturn(items, snapItems, "r21") } : null;
  const used = {};
  const rows = (themes || []).map((t, i) => {
    const set = {}; t.industries.forEach(k => { set[k] = 0; });
    const list = items.filter(x => { if (!x.industry || !(x.industry in set)) return false; set[x.industry]++; used[x.sym] = true; return true; });
    const firms = uniqueCompanies(list), cap = firms.reduce((s, x) => s + (x.cap_b || 0), 0);
    const byCap = (a, b) => (b.cap_b || 0) - (a.cap_b || 0) || (a.sym < b.sym ? -1 : 1);
    const ret = snapItems ? { r5: sectorReturn(list, snapItems, "r5"), r21: sectorReturn(list, snapItems, "r21") } : null;
    const rel = k => (ret && ret[k] && ret[k].wavg != null && all && all[k] && all[k].wavg != null ? ret[k].wavg - all[k].wavg : null);
    return { id: t.id, name: t.name, order: i, n: list.length, firms: firms.length, cap, inds: t.industries.map(k => ({ id: k, n: set[k] })),
      ret, rel: { r5: rel("r5"), r21: rel("r21") }, top: firms.slice().sort(byCap).slice(0, 3), members: list.slice().sort(byCap) };
  });
  return { all, covered: Object.keys(used).length, rows };
}
// 테마에 들지 않은 종목(2026-12-19 21:15 개발 작업 추가) — themeLeftover(items 주식 목록, themes) →
//   { inds:[{id 산업, sector 섹터 코드, n 티커 수, cap 시가총액 합}] (종목 많은 순), none:{n, top:[티커 3개]} 분류(산업) 없는 주식, n 모두 }
function themeLeftover(items, themes) {
  const inT = {}; (themes || []).forEach(t => t.industries.forEach(k => { inT[k] = true; }));
  const m = {}, none = [];
  items.forEach(x => {
    if (!x.industry) { none.push(x); return; }
    if (inT[x.industry]) return;
    const r = m[x.industry] || (m[x.industry] = { id: x.industry, sector: x.sector || "none", n: 0, cap: 0 });
    r.n++; r.cap += x.cap_b || 0;
  });
  const inds = Object.keys(m).map(k => m[k]).sort((a, b) => b.n - a.n || b.cap - a.cap || (a.id < b.id ? -1 : 1));
  const byCap = (a, b) => (b.cap_b || 0) - (a.cap_b || 0) || (a.sym < b.sym ? -1 : 1);
  return { inds, none: { n: none.length, top: none.slice().sort(byCap).slice(0, 3).map(x => x.sym) }, n: inds.reduce((s, r) => s + r.n, 0) + none.length };
}
// 정렬: "def" 정의 순서, "n" 종목 많은 순, "cap" 시가총액 합 큰 순, "r5w"/"r21w"(+"-asc") 가중 수익률 높은(낮은) 순 — 값이 없으면 맨 뒤
function sortThemes(rows, by) {
  const fs = flowSort(by) || secIqrSort(by);
  if (fs) return rows.slice().sort((a, b) => fs(a, b) || a.order - b.order);
  const rk = /^(r5|r21)w(-asc)?$/.exec(by || "");
  if (rk) {
    const v = r => (r.ret && r.ret[rk[1]] && r.ret[rk[1]].wavg != null ? r.ret[rk[1]].wavg : null), dir = rk[2] ? 1 : -1;
    return rows.slice().sort((a, b) => (v(a) == null) - (v(b) == null) || ((v(a) || 0) - (v(b) || 0)) * dir || a.order - b.order);
  }
  if (by === "dvsh" || by === "vrmed") {   // 거래대금 비중 · 거래량 배수 가운데 값 큰 순(2026-12-29 16:51 — 전에는 고를 수만 있고 기본 순서로 보였음). 값이 없으면 뒤로
    const v = r => (!r.vol ? null : by === "dvsh" ? r.vol.dvShare : r.vol.vrMed);
    return rows.slice().sort((a, b) => (v(a) == null) - (v(b) == null) || (v(b) || 0) - (v(a) || 0) || a.order - b.order);
  }
  if (by === "n") return rows.slice().sort((a, b) => b.n - a.n || a.order - b.order);
  if (by === "cap") return rows.slice().sort((a, b) => b.cap - a.cap || a.order - b.order);
  return rows.slice().sort((a, b) => a.order - b.order);
}
if (typeof module !== "undefined") module.exports = { uniqueCompanies, medianOf, sectorStats, sortSectors, sectorReturn, sectorReturnsAll, cleanThemes, themeStats, sortThemes, themeLeftover, flowShare, flowSort, sectorVolume, sectorVolumeAll, themeVolumeAll, SEC_VOL_HOT, sectorDvTop, SEC_DV_TOP, SEC_IQR_MIN, SEC_IQR_NOTE, secQuantile, secIqrText, SEC_REL_NOTE, secRelOf, SEC_IQR_SORTS, secIqrWidth, secIqrSort, SEC_MV_TOP, secMoveTop, secMovesOf, secMoveLine, SEC_MV_NOTE };
const SEC_RET_SORTS = [["r5w", "5거래일 수익률(시가총액 가중) 높은 순"], ["r5w-asc", "5거래일 수익률(시가총액 가중) 낮은 순"], ["r21w", "21거래일 수익률(시가총액 가중) 높은 순"], ["r21w-asc", "21거래일 수익률(시가총액 가중) 낮은 순"],
  ["up3p", "모두 오른 종목 비율 큰 순"], ["dn3p", "모두 내린 종목 비율 큰 순"], ["dvsh", "거래대금 비중 큰 순(하루)"], ["vrmed", "거래량 배수(가운데 값) 큰 순"]].concat(SEC_IQR_SORTS);   // 19:10 가운데 절반 폭 정렬 4개

const SEC = { sort: "cap", open: "" };   // open = 산업별 내역을 펼친 섹터 코드

// 카드 안 "등락 흐름" 칸. kind = "sector" | "theme". 막대 = 모두 오름 / 그 밖 / 모두 내림. 단추를 누르면 그 종목만 거른 목록이 열린다(secFlowGo)
function secFlowBox(f, kind, id, name) {
  if (!f || typeof EXPLORE_FLOWS === "undefined") return "";
  const n = f.all - f.miss; if (n <= 0) return `<div class="sflow"><small>등락 흐름 · 견줄 값 없음</small></div>`;
  const up = flowShare(f, "up3"), dn = flowShare(f, "dn3");
  const btn = EXPLORE_FLOWS.filter(v => v.ok).map(v => `<button type="button" data-sflow="${v.id}" data-skind="${kind}" data-sid="${esc(id)}"${f[v.id] ? "" : " disabled"} aria-label="${esc(name)} ${v.label} ${f[v.id]}개 종목 보기"><span>${v.label}</span><b class="num">${f[v.id]}</b></button>`).join("");
  return `<div class="sflow"><small>등락 흐름 · 견준 종목 ${n}개 가운데 모두 오름 ${up.toFixed(0)}% · 모두 내림 ${dn.toFixed(0)}%${f.miss ? " · 값 없음 " + f.miss + "개" : ""}</small>
      <i class="sfbar" aria-hidden="true"><i class="u" style="width:${up.toFixed(1)}%"></i><i class="d" style="width:${dn.toFixed(1)}%"></i></i>
      <div class="sfbtns">${btn}</div></div>`;
}
// 단추 → 그 섹터(테마)와 흐름으로 거른 종목 목록
function secFlowGo(kind, id, flow) {
  if (kind === "theme") { const t = (THEME.list || []).find(v => v.id === id); if (!t) return; exploreShowTheme(t); } else exploreShow(id, "all");
  X.flow = flow; paintExplore(); $("xMode").scrollIntoView({ block: "start" });
}
const SEC_FLOW_NOTE = " 등락 흐름: '모두'는 하루 · 5거래일 · 21거래일 등락률이 모두 같은 방향인 종목이고, 나머지 두 묶음은 하루 등락을 보지 않습니다. 네 묶음을 더해도 전체가 되지 않을 수 있습니다. 누르면 열리는 목록과 맞도록 회사가 아니라 티커로 셉니다(수익률 줄의 '오름 · 내림'은 회사 수). 지난 등락을 방향으로 묶은 것일 뿐 앞으로의 방향을 뜻하지 않습니다.";
function sectorCard(r, maxCap) {
  const name = r.id === "none" ? "분류 미확인" : (sectorName(r.id) || r.id), id = esc(r.id), opened = SEC.open === r.id;
  const w = maxCap ? Math.max(1.5, r.cap / maxCap * 100) : 0;
  const top = r.top.map(x => `<span class="smvp"><button type="button" class="smvb" data-smvco="${esc(x.sym)}" title="${esc(x.sym)} 기업 정보">${esc(x.sym)}</button> ${capText(x.cap_b)}</span>`).join("");   // 22:10 티커 단추(21:31 smvb 와 같은 꼴 · #xSecView data-smvco 처리)
  const pc = v => (v == null ? "–" : (v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(1) + "%"), tone = v => (v == null ? "" : v < 0 ? "down" : v > 0 ? "up" : "");
  const retLine = (lab, q) => !q ? `<span>${lab} <b>값 없음</b></span>`
    : `<span>${lab} <b class="num ${tone(q.wavg)}">${pc(q.wavg)}</b> <small>가중</small> · <b class="num ${tone(q.median)}">${pc(q.median)}</b> <small>가운데</small> · <small>오름 ${q.up} · 내림 ${q.down}${q.miss ? " · 값 없음 " + q.miss : ""}${secIqrText(q) ? " · " + secIqrText(q) : ""}</small></span>`;
  const pp = v => (v == null ? "–" : (v < 0 ? "\u2212" : v > 0 ? "+" : "") + Math.abs(v).toFixed(1) + "%p");   // 2026-12-31 17:50 전체 대비
  const rel = r.rel && (r.rel.r5 != null || r.rel.r21 != null) ? `
      <span>수집 주식 전체 대비 <small>5거래일</small> <b class="num ${tone(r.rel.r5)}">${pp(r.rel.r5)}</b> · <small>21거래일</small> <b class="num ${tone(r.rel.r21)}">${pp(r.rel.r21)}</b></span>` : "";
  const ret = r.ret ? `<div class="sret">${retLine("5거래일", r.ret.r5)}${retLine("21거래일", r.ret.r21)}${rel}</div>` : "";
  const maxInd = r.inds.length ? r.inds[0].cap : 0;
  const inds = !opened ? "" : `<ul class="sinds">` + r.inds.map(v =>
    `<li><button type="button" data-sind="${esc(v.id)}" data-ssec="${id}"><span class="sin">${esc(v.id)}<small>${v.n}개</small></span><span class="num">${capText(v.cap)}</span>
      <i class="sbar"><i style="width:${(maxInd ? Math.max(1.5, v.cap / maxInd * 100) : 0).toFixed(1)}%"></i></i></button></li>`).join("") + `</ul>`;
  return `<li class="scard">
    <div class="shead"><b>${esc(name)}</b><span class="num"><b>${capText(r.cap)}</b><small>${r.share.toFixed(1)}%</small></span></div>
    <i class="sbar"><i style="width:${w.toFixed(1)}%"></i></i>
    <div class="smeta"><span>종목 <b>${r.n}개</b></span><span>회사 시가총액 가운데 값 <b class="num">${capText(r.median)}</b></span></div>
    ${ret}
    ${r.vol !== undefined ? secVolLine(r.vol, r.volDay) : ""}
    ${r.vol !== undefined ? secDvTopLine(r.dvTop, "sector", r.id, name) : ""}
    ${r.mv ? secMoveLine(r.mv, r.volDay || "") : ""}
    ${secFlowBox(r.flow, "sector", r.id, name)}
    <div class="stop smv"><small>시가총액이 큰 회사</small>${top}</div>
    <div class="xacts">${r.inds.length ? `<button type="button" class="wbtn" data-sopen="${id}" aria-expanded="${opened}">${opened ? "산업별 접기" : "산업별 보기 (" + r.inds.length + ")"}</button>` : ""}
      <button type="button" class="wbtn" data-slist="${id}">이 섹터 종목 보기</button></div>
    ${inds}</li>`;
}
function paintSectors() {
  const box = $("sList"); if (!box || !X.data) return;
  const stocks = typeof stocksOf === "function" ? stocksOf(X.data.items) : X.data.items, nEtf = X.data.items.length - stocks.length;   // ETF 는 섹터가 없어 뺀다
  const st = sectorStats(stocks), snapOk = typeof X.snapState === "string" && X.snapState === "ok" && X.snap && X.snap.items;
  fillSecSort(!!snapOk);
  const rets = snapOk ? sectorReturnsAll(stocks, X.snap.items) : null;
  if (rets) st.rows.forEach(r => { r.ret = rets.by[r.id] || null; r.rel = r.ret ? secRelOf(r.ret, rets.all) : null; });
  if (snapOk && typeof exploreFlowCounts === "function") st.rows.forEach(r => { r.flow = exploreFlowCounts(stocks.filter(x => (x.sector || "none") === r.id), X.snap.items); });
  const vAll = snapOk ? sectorVolumeAll(stocks, st.rows, X.snap.items) : null;   // 거래대금 · 거래량 몰림(2026-12-29 16:40)
  if (vAll) st.rows.forEach(r => { r.volDay = X.snap.as_of.slice(5).replace("-", "/"); });
  if (snapOk) { const g = {}; stocks.forEach(x => { const k = x.sector || "none"; (g[k] = g[k] || []).push(x); }); st.rows.forEach(r => { r.mv = secMovesOf(g[r.id] || [], X.snap.items); if (!r.volDay) r.volDay = X.snap.as_of.slice(5).replace("-", "/"); }); }   // 많이 오른 · 내린 회사(2026-12-31 19:50)
  const rows = sortSectors(st.rows, SEC.sort);
  const maxCap = rows.reduce((m, r) => Math.max(m, r.cap), 0);
  const allTxt = q => (q && q.wavg != null ? (q.wavg < 0 ? "\u2212" : "+") + Math.abs(q.wavg).toFixed(1) + "%" : "–");
  $("sSum").textContent = "수집된 주식 " + stocks.length + "개(회사 " + st.companies + "곳)의 시가총액 합 " + capText(st.total) + " · 기준일 " + asOfText(X.data)
    + (rets ? " · 전체 시가총액 가중 수익률 5거래일 " + allTxt(rets.all.r5) + ", 21거래일 " + allTxt(rets.all.r21) + " (" + X.snap.as_of.slice(5).replace("-", "/") + " 종가 기준)" : "")
    + (vAll ? " · 같은 날 거래대금 합 " + secDvText(vAll.dv) + "(" + vAll.n + "개 티커)" : "");
  box.innerHTML = rows.map(r => sectorCard(r, maxCap)).join("");
  $("sFoot").textContent = "막대는 섹터별 시가총액 합의 크기를 견준 것이고, %는 수집된 종목 전체 합에서 차지하는 비율입니다. 주식 종류가 둘인 회사(GOOGL·GOOG 등)는 합계에서 한 번만 셉니다. "
    + "저장된 값으로 크기를 견준 것일 뿐 유망도나 추천 순위가 아니며, 수집된 주식 " + stocks.length + "개 밖의 종목은 들어 있지 않습니다." + (nEtf ? " ETF " + nEtf + "개는 섹터 분류가 없어 이 비교에서 뺐습니다." : "")
    + (rets ? " 기간 수익률: " + X.snap.as_of + " 종가를 5거래일·21거래일 전 종가와 견준 값(분할 조정, 배당 미반영)이며 출처는 시세 요약(" + (X.snap.source || "Alpaca") + ")입니다. "
      + "'가중'은 회사마다 시가총액(시장 탐색 목록의 값, 기준일 " + asOfText(X.data) + ")으로 무게를 준 평균, '가운데'는 회사들의 가운데 값입니다. 주식 종류가 둘인 회사는 한 번만 세고, 40% 넘게 움직여 확인 중인 종목은 뺍니다. 과거 등락의 집계일 뿐 앞으로의 움직임을 말해 주지 않습니다." + SEC_MV_NOTE + SEC_REL_NOTE + SEC_IQR_NOTE + SEC_FLOW_NOTE + (vAll ? SEC_VOL_NOTE : "")
      : (X.snapState === "failed" ? " 시세 요약 파일을 읽지 못해 섹터별 기간 수익률은 보이지 않습니다." : " 섹터별 기간 수익률은 시세 요약을 읽으면 함께 보입니다."));
  if (THEME.view !== "theme" && typeof secExpPaint === "function") secExpPaint("sector", rows, { all: rets ? rets.all : null, stocks: stocks.length, left: 0 });   // 비교 표 내보내기(secexport.js)
  paintThemes();   // 섹터별 / 테마별 전환(아래 "테마별 묶음 화면")
}
// 정렬 상자에 기간 수익률 정렬을 더하거나 뺀다 (index.html 은 그대로)
function fillSecSort(ok) {
  const sel = $("sSort"); if (!sel) return;
  const have = sel.querySelector("option[data-sret]");
  if (ok && !have) SEC_RET_SORTS.forEach(([v, t]) => { const o = document.createElement("option"); o.value = v; o.textContent = t; o.dataset.sret = "1"; sel.appendChild(o); });
  if (!ok) { sel.querySelectorAll("option[data-sret]").forEach(o => o.remove()); if (SEC_RET_SORTS.some(v => v[0] === SEC.sort)) SEC.sort = "cap"; }
  if (sel.value !== SEC.sort) sel.value = SEC.sort;
}
if (typeof document !== "undefined") { const st = document.createElement("style");
  st.textContent = ".sret{display:flex;flex-direction:column;gap:2px;padding:0 14px;font-size:12px;color:var(--soft)}.sret b{font-weight:600}.sret small{font-size:11.5px;color:var(--muted)}.sret .up{color:var(--up)}.sret .down{color:var(--down)}.svol small{white-space:nowrap}.sdvtop .sdvgo{flex-basis:100%;margin-top:2px}"
    + ".smv .smvb{font:inherit;font-weight:600;color:var(--ma20);background:none;border:1px solid var(--line);border-radius:8px;padding:2px 8px;margin:2px 0;min-height:32px;min-width:44px;display:inline-flex;align-items:center;justify-content:center;line-height:1.2;cursor:pointer;vertical-align:middle}.smv .smvp{display:inline-block;white-space:nowrap}"
    + ".sflow{display:flex;flex-direction:column;gap:6px;padding:0 14px}.sflow small{font-size:11.5px;color:var(--muted)}.sfbar{display:flex;justify-content:space-between;height:6px;border-radius:3px;overflow:hidden;background:var(--line)}.sfbar i{display:block;height:100%}.sfbar .u{background:var(--up)}.sfbar .d{background:var(--down)}"
    + ".sfbtns{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}.sfbtns button{display:flex;justify-content:space-between;align-items:center;gap:6px;min-height:44px;padding:6px 10px;border:1px solid var(--line);border-radius:10px;font-size:12px;color:var(--soft);text-align:left}.sfbtns b{font-weight:600;font-size:13px;color:var(--ink)}.sfbtns button:disabled{opacity:.45}";
  document.head.appendChild(st); }

if (typeof document !== "undefined") {
  $("sSort").addEventListener("change", e => { SEC.sort = e.target.value; paintSectors(); });
  $("xSecView").addEventListener("click", e => { const b = e.target.closest("button[data-sflow]"); if (b) { secFlowGo(b.dataset.skind, b.dataset.sid, b.dataset.sflow); return; }
    const mv = e.target.closest("button[data-smvco]"); if (mv) { if (typeof openCompany === "function") openCompany(mv.dataset.smvco); return; }   // 많이 오른 · 내린 회사 · ETF 티커(21:31)
    const g = e.target.closest("button[data-sdv]"); if (g) secDvGo(g.dataset.sdv, g.dataset.sid); });   // 섹터 · 테마 카드 공통
  $("sList").addEventListener("click", e => {
    const open = e.target.closest("button[data-sopen]");
    if (open) { SEC.open = SEC.open === open.dataset.sopen ? "" : open.dataset.sopen; paintSectors(); return; }
    const ind = e.target.closest("button[data-sind]");
    if (ind) { exploreShow(ind.dataset.ssec, ind.dataset.sind); return; }
    const list = e.target.closest("button[data-slist]");
    if (list) exploreShow(list.dataset.slist, "all");
  });
}

// ── 테마별 묶음 화면 (2026-12-19 09:40 개발 작업 추가) ── "섹터 비교" 보기 맨 위의 "섹터별 / 테마별" 버튼. index.html 은 그대로 두고 칸을 여기서 만든다.
const THEME = { state: "idle", list: null, meta: null, sort: "def", open: "", view: "sector" };   // view = "sector" | "theme"
const THEME_SORTS = [["def", "기본 순서"], ["n", "종목 많은 순"], ["cap", "시가총액 합 큰 순"]];
async function loadThemes() {
  if (THEME.state !== "idle") return;
  THEME.state = "loading";
  try {
    const res = await fetch("data/themes.json"); if (!res.ok) throw new Error("no file");
    const d = await res.json(); THEME.list = cleanThemes(d); THEME.meta = d; THEME.state = THEME.list ? "ok" : "failed";
  } catch (e) { THEME.state = "failed"; THEME.list = null; }
  if (typeof X !== "undefined" && X.mode === "sector") paintSectors();
}
function ensureThemeBox() {
  const pane = $("xSecView"); if (!pane || $("tBox")) return;
  const seg = document.createElement("div"); seg.className = "seg"; seg.id = "sView"; seg.setAttribute("role", "group"); seg.setAttribute("aria-label", "묶는 기준");
  [["sector", "섹터별"], ["theme", "테마별"]].concat(typeof ekPaint === "function" ? [["etf", "ETF 종류별"]] : []).forEach(([v, t]) => { const b = document.createElement("button"); b.type = "button"; b.dataset.sview = v; b.textContent = t; seg.appendChild(b); });
  pane.insertBefore(seg, pane.firstChild);
  const box = document.createElement("div"); box.className = "xpane"; box.id = "tBox"; box.hidden = true;
  box.innerHTML = `<p class="lead" id="tSum"></p>
    <div class="xsort" id="tSortRow"><span>테마는 비슷한 산업을 묶은 것입니다.</span><label for="tSort">정렬 <select id="tSort"></select></label></div>
    <ul class="wlist" id="tList"></ul><p class="foot" id="tFoot"></p>`;
  pane.appendChild(box);
  seg.addEventListener("click", e => { const b = e.target.closest("button[data-sview]"); if (!b) return; THEME.view = b.dataset.sview === "theme" ? "theme" : b.dataset.sview === "etf" ? "etf" : "sector"; paintSectors(); });
  $("tSort").addEventListener("change", e => { THEME.sort = e.target.value; paintThemes(); });
  $("tList").addEventListener("click", e => {
    const open = e.target.closest("button[data-topen]");
    if (open) { THEME.open = THEME.open === open.dataset.topen ? "" : open.dataset.topen; paintThemes(); return; }
    const go = e.target.closest("button[data-tlist]");   // 종목 목록(거르기·정렬·관심종목 추가)으로 — explore.js 의 exploreShowTheme
    if (go) { const t = (THEME.list || []).find(v => v.id === go.dataset.tlist); if (t && typeof exploreShowTheme === "function") exploreShowTheme(t); return; }
    const li = e.target.closest("button[data-tind]");   // 테마에 들지 않은 산업 → 그 섹터·산업으로 거른 종목 목록
    if (li) { if (typeof exploreShow === "function") exploreShow(li.dataset.tsec || "all", li.dataset.tind === "*none" ? "all" : li.dataset.tind); return; }
    const co = e.target.closest("button[data-tco]");
    if (co && typeof openCompany === "function") openCompany(co.dataset.tco);
  });
}
function themeCard(r, snapItems, inWatch) {
  const id = esc(r.id), opened = THEME.open === r.id;
  const pc = v => (v == null ? "–" : (v < 0 ? "\u2212" : v > 0 ? "+" : "") + Math.abs(v).toFixed(1) + "%"), tone = v => (v == null ? "" : v < 0 ? "down" : v > 0 ? "up" : "");
  const pp = v => (v == null ? "–" : (v < 0 ? "\u2212" : v > 0 ? "+" : "") + Math.abs(v).toFixed(1) + "%p");
  const retLine = (lab, q) => !q ? `<span>${lab} <b>값 없음</b></span>`
    : `<span>${lab} <b class="num ${tone(q.wavg)}">${pc(q.wavg)}</b> <small>가중</small> · <b class="num ${tone(q.median)}">${pc(q.median)}</b> <small>가운데</small> · <small>오름 ${q.up} · 내림 ${q.down}${q.miss ? " · 값 없음 " + q.miss : ""}${secIqrText(q) ? " · " + secIqrText(q) : ""}</small></span>`;
  const ret = r.ret ? `<div class="sret">${retLine("5거래일", r.ret.r5)}${retLine("21거래일", r.ret.r21)}
      <span>수집 주식 전체 대비 <small>5거래일</small> <b class="num ${tone(r.rel.r5)}">${pp(r.rel.r5)}</b> · <small>21거래일</small> <b class="num ${tone(r.rel.r21)}">${pp(r.rel.r21)}</b></span></div>` : "";
  const inds = r.inds.map(v => `<span>${esc(v.id)} <b>${v.n}</b></span>`).join("");
  const top = r.top.map(x => `<span class="smvp"><button type="button" class="smvb" data-smvco="${esc(x.sym)}" title="${esc(x.sym)} 기업 정보">${esc(x.sym)}</button> ${capText(x.cap_b)}</span>`).join("");   // 22:10 티커 단추
  const mine = r.members.filter(x => inWatch.has(x.sym)).map(x => `<span class="smvp"><button type="button" class="smvb" data-smvco="${esc(x.sym)}" title="${esc(x.sym)} 기업 정보">${esc(x.sym)}</button></span>`).join("");   // 22:10 티커 단추
  const mem = !opened ? "" : `<ul class="sinds tmem">` + r.members.map(x => {
    const q = snapItems ? snapItems[x.sym] : null, chk = q && q.check;
    const nums = !snapItems ? capText(x.cap_b) : !q ? "시세 요약 없음" : chk ? "큰 변동이라 확인 중"
      : `5일 <b class="${tone(q.r5)}">${pc(q.r5)}</b> · 21일 <b class="${tone(q.r21)}">${pc(q.r21)}</b>`;
    return `<li><button type="button" data-tco="${esc(x.sym)}"><span class="sin"><b>${esc(x.sym)}</b><small>${esc(x.name || "")}</small></span><span class="num">${nums}</span></button></li>`;
  }).join("") + `</ul>`;
  return `<li class="scard">
    <div class="shead"><b>${esc(r.name)}</b><span class="num"><b>${capText(r.cap)}</b><small>종목 ${r.n}개</small></span></div>
    ${ret}
    ${r.vol !== undefined ? secVolLine(r.vol, r.volDay) : ""}
    ${r.vol !== undefined ? secDvTopLine(r.dvTop, "theme", r.id, r.name) : ""}
    ${r.mv ? secMoveLine(r.mv, r.volDay || "") : ""}
    ${secFlowBox(r.flow, "theme", r.id, r.name)}
    <div class="stop"><small>묶은 산업 (출처의 영문 표기 · 숫자는 종목 수)</small>${inds}</div>
    <div class="stop smv"><small>시가총액이 큰 회사</small>${top}</div>
    ${mine ? `<div class="stop smv"><small>이 테마에 든 내 관심종목</small>${mine}</div>` : ""}
    <div class="xacts"><button type="button" class="wbtn" data-topen="${id}" aria-expanded="${opened}">${opened ? "종목 접기" : "종목 펼치기 (" + r.n + ")"}</button>
      <button type="button" class="wbtn" data-tlist="${id}">종목 목록에서 보기</button></div>
    ${mem}</li>`;
}
// 맨 아래 "테마에 들지 않은 종목" 칸: 묶이지 않은 산업(누르면 그 산업 종목 목록)과 분류 미확인 주식 수
function themeLeftCard(lo, total) {
  if (!lo || !lo.n) return "";
  const pct = total ? Math.round(lo.n / total * 1000) / 10 : 0;
  const rows = lo.inds.map(r => `<li><button type="button" data-tind="${esc(r.id)}" data-tsec="${esc(r.sector)}"><span class="sin">${esc(r.id)}<small>${esc(r.sector === "none" ? "분류 미확인" : (typeof sectorName === "function" && sectorName(r.sector)) || r.sector)}</small></span><span class="num">${r.n}개 · ${capText(r.cap)}</span></button></li>`).join("")
    + (lo.none.n ? `<li><button type="button" data-tind="*none" data-tsec="none"><span class="sin">산업 분류가 없는 주식<small>${esc(lo.none.top.join(" · "))}${lo.none.n > 3 ? " 등" : ""}</small></span><span class="num">${lo.none.n}개</span></button></li>` : "");
  return `<li class="scard tleft">
    <div class="shead"><b>테마에 들지 않은 종목</b><span class="num"><b>${lo.n}개</b><small>${pct}%</small></span></div>
    <div class="stop"><small>어느 테마에도 넣지 않은 산업과, 출처 표에 산업이 적혀 있지 않은 주식(나스닥 100 에만 있는 종목·최근 편입 종목 등)입니다. 줄을 누르면 그 종목 목록이 열립니다.</small></div>
    <ul class="sinds">${rows}</ul></li>`;
}
function paintThemes() {
  ensureThemeBox();
  const theme = THEME.view === "theme", etf = THEME.view === "etf", pane = $("xSecView"); if (!pane) return;   // etf = "ETF 종류별"(etfkind.js)
  pane.querySelectorAll("#sView button").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.sview === THEME.view)));
  ["sSum", "sList", "sFoot"].forEach(k => { $(k).hidden = theme || etf; });
  const srow = $("sSort").closest(".xsort"); if (srow) srow.hidden = theme || etf;
  $("tBox").hidden = !theme;
  if (typeof ekPaint === "function") ekPaint(etf);
  if (!theme || !X.data) return;
  if (THEME.state === "idle") loadThemes();
  const sum = $("tSum"), box = $("tList"), foot = $("tFoot"), row = $("tSortRow");
  if (THEME.state !== "ok") {
    row.hidden = true; box.innerHTML = ""; foot.textContent = "";
    sum.textContent = THEME.state === "failed" ? "테마 묶음 정의 파일(data/themes.json)을 읽지 못했습니다. 잠시 뒤 탭을 다시 열어 주세요." : "테마 묶음을 읽는 중…";
    return;
  }
  const stocks = typeof stocksOf === "function" ? stocksOf(X.data.items) : X.data.items;
  const snapOk = X.snapState === "ok" && X.snap && X.snap.items, snapItems = snapOk ? X.snap.items : null;
  const st = themeStats(stocks, snapItems, THEME.list), shown = st.rows.filter(r => r.n > 0);
  if (snapItems && typeof exploreFlowCounts === "function") shown.forEach(r => { r.flow = exploreFlowCounts(r.members, snapItems); });
  const tvAll = snapItems ? themeVolumeAll(stocks, shown, snapItems, sectorStats(stocks).total) : null;   // 거래대금 · 거래량 몰림(2026-12-29 16:51)
  if (tvAll) shown.forEach(r => { r.volDay = X.snap.as_of.slice(5).replace("-", "/"); });
  if (snapItems) shown.forEach(r => { r.mv = secMovesOf(r.members || [], snapItems); if (!r.volDay) r.volDay = X.snap.as_of.slice(5).replace("-", "/"); });   // 많이 오른 · 내린 회사(2026-12-31 19:50)
  const lo = themeLeftover(stocks, THEME.list);   // 테마에 들지 않은 종목(맨 아래 칸)
  // 정렬 상자: 시세 요약이 있을 때만 수익률 정렬을 보인다
  const sel = $("tSort"), opts = THEME_SORTS.concat(snapOk ? SEC_RET_SORTS : []);
  if (sel.options.length !== opts.length) { sel.textContent = ""; opts.forEach(([v, t]) => { const o = document.createElement("option"); o.value = v; o.textContent = t; sel.appendChild(o); }); }
  if (!opts.some(o => o[0] === THEME.sort)) THEME.sort = "def";
  sel.value = THEME.sort; row.hidden = false;
  let inWatch = new Set();
  try { if (typeof watchItems === "function" && typeof order !== "undefined" && typeof W !== "undefined") inWatch = new Set(watchItems(order, W.docs).map(v => v.sym)); } catch (e) { inWatch = new Set(); }
  const allTxt = q => (q && q.wavg != null ? (q.wavg < 0 ? "\u2212" : "+") + Math.abs(q.wavg).toFixed(1) + "%" : "–");
  sum.textContent = "수집된 주식 " + stocks.length + "개 가운데 " + st.covered + "개를 테마 " + shown.length + "개로 묶었습니다(산업 이름 기준 · 분류 기준일 " + (X.data.sector_as_of || "미표시") + ")" + (lo.n ? " · 테마에 들지 않은 주식 " + lo.n + "개는 맨 아래 칸" : "")
    + (st.all ? " · 수집 주식 전체 시가총액 가중 수익률 5거래일 " + allTxt(st.all.r5) + ", 21거래일 " + allTxt(st.all.r21) + " (" + X.snap.as_of.slice(5).replace("-", "/") + " 종가 기준)" : "")
    + (tvAll ? " · 같은 날 수집 주식 전체 거래대금 " + secDvText(tvAll.dv) + "(" + tvAll.n + "개 티커)" : "");
  const sorted = sortThemes(shown, THEME.sort);
  if (typeof secExpPaint === "function") secExpPaint("theme", sorted, { all: st.all, stocks: stocks.length, left: lo.n });   // 비교 표 내보내기(secexport.js)
  box.innerHTML = sorted.map(r => themeCard(r, snapItems, inWatch)).join("") + themeLeftCard(lo, stocks.length);
  const m = THEME.meta || {};
  foot.textContent = (typeof m.basis === "string" ? m.basis + " " : "") + (typeof m.note === "string" ? m.note + " " : "")
    + (st.all ? "기간 수익률: " + X.snap.as_of + " 종가를 5거래일·21거래일 전 종가와 견준 값(분할 조정, 배당 미반영), 출처는 시세 요약(" + (X.snap.source || "Alpaca") + "). "
      + "'가중'은 회사 시가총액(시장 탐색 목록의 값, 기준일 " + asOfText(X.data) + ")으로 무게를 준 평균, '가운데'는 회사들의 가운데 값, '전체 대비'는 테마의 가중 수익률에서 수집 주식 전체의 가중 수익률을 뺀 값(%p)입니다. "
      + "주식 종류가 둘인 회사는 한 번만 세고, 40% 넘게 움직여 확인 중인 종목은 뺍니다. 과거 등락의 집계일 뿐 앞으로의 움직임을 말해 주지 않습니다." + SEC_IQR_NOTE + SEC_MV_NOTE + SEC_FLOW_NOTE + (tvAll ? SEC_VOL_NOTE.replace("이 섹터가", "이 테마가") + " 테마의 비중은 수집 주식 전체 거래대금 · 시가총액에서 차지하는 비율입니다." : "")
      : (X.snapState === "failed" ? "시세 요약 파일을 읽지 못해 기간 수익률은 보이지 않습니다." : "기간 수익률은 시세 요약을 읽으면 함께 보입니다."))
    + " 종목을 누르면 기업 정보 화면이 열립니다. '종목 목록에서 보기'를 누르면 그 테마의 산업으로 거른 종목 목록(정렬·시가총액 구간·관심종목에 추가)이 열립니다.";
}
if (typeof document !== "undefined") { const st = document.createElement("style");
  st.textContent = "#xSecView [hidden]{display:none!important}#sView{align-self:flex-start}#tList .stop span{overflow-wrap:anywhere}.smv .smvr{flex-basis:100%;overflow-wrap:anywhere}.smv .up{color:var(--up)}.smv .down{color:var(--down)}"
    + ".tmem button{min-height:44px}.tmem .sin{display:block;min-width:0;overflow:hidden}.tmem .sin b{display:block;font-weight:600}.tmem .sin small{display:block;margin-left:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}"
    + ".tmem .num b{font-weight:600}.tmem .up{color:var(--up)}.tmem .down{color:var(--down)}"
    + "#tList .tleft{border:1px dashed var(--line)}#tList .tleft .sinds button{min-height:44px}"
    + "@media (min-width:820px){#tList .tleft{grid-column:1/-1}#tList{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px 12px;align-items:start}}";
  document.head.appendChild(st); }
