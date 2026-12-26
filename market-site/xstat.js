// xstat.js — 시장 탐색 탭 "찾은 종목 한눈에" (2026-12-26 개발 작업, 로드맵 S · J).
// 지금 걸린 조건으로 찾은 종목 전체(화면에 보이는 30개가 아니라 모두)가 하루 · 5거래일 · 21거래일 동안 몇 개 오르고 내렸는지, 가운데 값 · 가장 높은 것 · 낮은 것을 보인다.
// 값은 data/market_snapshot.json 의 chg · r5 · r21 그대로이고, 티커마다 한 번씩 센다(시가총액 가중 없음). 섹터 비교(sectors.js)는 회사 단위 · 주식만이라 수가 조금 다를 수 있다.
// "SPY 와 견주면"(xstBeat · xstRel)은 같은 기간 등락률에서 기준(XST_BASES 의 SPY · QQQ · SOXX 가운데 고른 것) 등락률을 뺀 차이(%p)일 뿐이고 베타(흔들림 크기)는 반영하지 않는다. 기준 자신은 세지 않는다.
// "어느 섹터에 많나"(xstGroups)는 찾은 종목의 섹터 · 산업별 수와, 목록 파일에 있는 그 섹터 종목 가운데 비율이다. 줄을 누르면 X.sector · X.ind 만 바꾼다.
// "거래량까지 함께 보면"(xstVol)은 하루 등락(chg)의 오름 · 내림을 거래량 배수(vr = 그날 거래량 ÷ 직전 20거래일 평균)가 1배 이상인지 미만인지로 나눈 네 칸이다. 거래량은 하루 값뿐이라 기간을 바꾸지 않는다.
// "어느 회사가 끌었나"(xstPull)는 찾은 주식(ETF 제외)을 시가총액으로 무게를 준 평균 등락률과, 회사마다 그 평균에 보탠 몫(%p = 무게 × 등락률)이다. 세는 법은 sectors.js 의 sectorReturn 과 같다(회사 한 번씩).
// "내 관심종목은 어디쯤"(xstMine)은 내 관심종목의 등락률이 찾은 종목(또는 그 가운데 같은 섹터 · 산업) 속에서 몇 곳보다 높고 낮은지 센 것이다. 줄은 늘 내 순서이고 등락 순으로 세우지 않는다. 시장 탐색 목록에 없는 내 종목(NET · RAM · SOXL 등)은 저장 일봉(books)에서 시세 요약과 같은 날짜 · 같은 셈으로 만든 값(xstOwn)을 쓴다.
// "흐름이 이어졌나, 바뀌었나"(xstTurn)는 21거래일을 겹치지 않는 두 토막(앞 16거래일 · 최근 5거래일)으로 나눈 네 칸이다. 앞 16거래일 = (1 + r21) ÷ (1 + r5) − 1 이라 새 자료가 필요 없다.
// 추천 · 점수 · 예측은 없다. 저장하는 값도 커넥터 호출도 없다. explore.js 의 paintExplore 가 목록을 그릴 때마다 xstPaint(거르고 정렬한 목록)을 부른다.
// sectors.js(medianOf) · explore.js(snapPct) 다음에 불러온다. xstStat · xstBins · xstLines 는 node 로 테스트할 수 있다.
const XST_KEYS = [["chg", "하루"], ["r5", "5거래일"], ["r21", "21거래일"]];
// 견줄 기준 [티커, 짧은 설명, 안내 글]. 첫째가 기본이고, 시세 요약에 값이 없는 기준은 단추가 나오지 않는다
const XST_BASES = [["SPY", "S&P 500 ETF", "SPY 는 S&P 500 지수를 따라가는 ETF 이고"], ["QQQ", "나스닥 100 ETF", "QQQ 는 나스닥 100 지수를 따라가는 ETF 이고"], ["SOXX", "반도체 ETF", "SOXX 는 미국에 상장된 반도체 회사를 담은 ETF 라 반도체 종목을 볼 때 맞는 기준이고"]];
// list = 거른 종목들, items = 시세 요약, key = 기간, med = 가운데 값 함수 → { n 센 수, miss 값 없음, check 확인 중이라 뺀 수, up, down, flat, median, hi · lo {sym, v} }
function xstStat(list, items, key, med) {
  const o = { n: 0, miss: 0, check: 0, up: 0, down: 0, flat: 0, median: null, hi: null, lo: null }, vals = [];
  list.forEach(x => {
    const r = items[x.sym], v = r && r[key];
    if (r && r.check) { o.check++; return; }
    if (typeof v !== "number" || !isFinite(v)) { o.miss++; return; }
    vals.push(v); if (v > 0) o.up++; else if (v < 0) o.down++; else o.flat++;
    if (!o.hi || v > o.hi.v) o.hi = { sym: x.sym, v }; if (!o.lo || v < o.lo.v) o.lo = { sym: x.sym, v };
  });
  o.n = vals.length; if (o.n) o.median = med(vals); return o;
}
// 그 종목 등락률 − 같은 기간 기준(base, 없으면 SPY) 등락률(%p, 소수 둘째 자리). 기준 자신 · 확인 중 · 값 없음이면 null
function xstRel(sym, items, key, base = "SPY") {
  const r = items[sym], b = items[base], ok = q => q && !q.check && typeof q[key] === "number" && isFinite(q[key]);
  return sym !== base && ok(r) && ok(b) ? Math.round((r[key] - b[key]) * 100) / 100 : null;
}
// 찾은 종목 가운데 기준보다 더 오른(덜 내린) 수 · 덜 오른(더 내린) 수 · 같은 수. 기준 값이 없거나 셀 종목이 없으면 null
function xstBeat(list, items, key, base) {
  const o = { n: 0, up: 0, down: 0, same: 0 };
  list.forEach(x => { const v = xstRel(x.sym, items, key, base); if (v == null) return; o.n++; if (v > 0) o.up++; else if (v < 0) o.down++; else o.same++; });
  return o.n ? o : null;
}
// "어디에 많나": 찾은 종목을 섹터별로 묶는다. 찾은 주식이 모두 한 섹터이고 ETF 가 없으면 그 안의 산업별로 묶는다.
// all = 목록 파일의 종목 전부(그 묶음에 원래 몇 개가 있는지 셈) → { by "sector" | "ind", sector, rows [{ id, n 찾은 수, of 전체 수, share, q xstStat 결과 }] }. 묶음이 없으면 rows 는 빈 배열
// id: 섹터 코드 · "none"(분류 미확인) · "etf" 또는 산업 이름("" = 산업 미확인). n 은 등락률이 없거나 확인 중인 종목도 센다(q 는 뺀다)
const XST_GSORT = [["n", "종목 수 순"], ["share", "비율 순"], ["med", "가운데 값 순"]];
function xstGroups(list, all, items, key, med, sort) {
  const etf = x => x.type === "etf", sec = x => (etf(x) ? "etf" : x.sector || "none"), S = new Set(list.map(sec)), one = S.size === 1 ? [...S][0] : "", ind = !!one && one !== "etf" && one !== "none";
  const id = x => (ind ? x.industry || "" : sec(x)), M = new Map(), T = new Map();
  all.forEach(x => { if (ind && sec(x) !== one) return; T.set(id(x), (T.get(id(x)) || 0) + 1); });
  list.forEach(x => { const k = id(x); if (!M.has(k)) M.set(k, []); M.get(k).push(x); });
  const rows = [...M].map(([k, a]) => { const of = Math.max(a.length, T.get(k) || 0); return { id: k, n: a.length, of, share: a.length / of, q: xstStat(a, items, key, med) }; });
  const m = r => (r.q.median == null ? -Infinity : r.q.median), cmp = (a, b) => (a === b ? 0 : b > a ? 1 : -1), tail = r => r.id === "none" || r.id === "";
  rows.sort((a, b) => tail(a) - tail(b) || (sort === "share" ? cmp(a.share, b.share) : sort === "med" ? cmp(m(a), m(b)) : 0) || b.n - a.n || (a.id < b.id ? -1 : 1));
  return { by: ind ? "ind" : "sector", sector: ind ? one : "", rows };
}
const xstGName = (g, id, names) => (g.by === "ind" ? id || "산업 미확인" : id === "etf" ? "ETF" : id === "none" ? "분류 미확인" : (names && names[id]) || id);
// "목록 내보내기" 글에 넣을 한 줄(종목 수 순, 12개까지). 묶음이 2개 미만이거나 모두 100%이면 빈 배열
function xstGroupLines(list, all, S, med, names) {
  if (!S || !Array.isArray(all) || list.length < 2) return [];
  const g = xstGroups(list, all, S.items, "chg", med, "n"); if (g.rows.length < 2 || g.rows.every(r => r.n === r.of)) return [];   // 조건이 없어 모두 100%이면 적지 않는다
  return ["- " + (g.by === "ind" ? "산업별" : "섹터별") + " 찾은 수/전체: " + g.rows.slice(0, 12).map(r => xstGName(g, r.id, names) + " " + r.n + "/" + r.of + "(" + Math.round(r.share * 100) + "%)").join(" · ") + (g.rows.length > 12 ? " · 그 밖 " + (g.rows.length - 12) + "묶음" : "")];
}
// 거래량까지 함께: 하루 오름 · 내림 × 거래량이 평소(직전 20거래일 평균) 이상 · 미만 → { n 센 수, miss 등락률이나 배수가 없음, check, flat 등락 0, more 평소 이상, big 2배 이상, med 배수의 가운데 값, cells 4칸 [{ up, hot, syms [{sym, v, vr}] }] }
// n = 네 칸의 합 + flat. 칸 순서: 오름·평소 이상, 오름·평소 미만, 내림·평소 이상, 내림·평소 미만. 칸 안은 배수가 큰 순. 셀 종목이 없으면 null
const XST_VCELLS = [["올랐고 거래량도 많음", true, true], ["올랐지만 거래량은 적음", true, false], ["내렸고 거래량도 많음", false, true], ["내렸지만 거래량은 적음", false, false]];
function xstVol(list, items, med) {
  const o = { n: 0, miss: 0, check: 0, flat: 0, more: 0, big: 0, med: null, cells: XST_VCELLS.map(([t, up, hot]) => ({ t, up, hot, syms: [] })) }, a = [], num = v => typeof v === "number" && isFinite(v);
  list.forEach(x => {
    const r = items[x.sym]; if (r && r.check) { o.check++; return; }
    if (!r || !num(r.chg) || !num(r.vr) || r.vr < 0) { o.miss++; return; }
    a.push(r.vr); if (r.vr >= 1) o.more++; if (r.vr >= 2) o.big++;
    if (r.chg === 0) { o.flat++; return; }
    o.cells[(r.chg > 0 ? 0 : 2) + (r.vr >= 1 ? 0 : 1)].syms.push({ sym: x.sym, v: r.chg, vr: r.vr });
  });
  o.n = a.length; if (!o.n) return null; o.med = med(a);
  o.cells.forEach(c => c.syms.sort((x, y) => y.vr - x.vr || (x.sym < y.sym ? -1 : 1))); return o;
}
const xstX = v => v.toFixed(2) + "배";
// "목록 내보내기" 글에 넣을 한 줄. 종목이 2개 미만이거나 셀 값이 없으면 빈 배열
function xstVolLines(list, S, med) {
  const q = S && list.length > 1 ? xstVol(list, S.items, med) : null; if (!q) return [];
  return ["- 하루 거래량(직전 20거래일 평균과 견줌): 평소 이상 " + q.more + "/" + q.n + "개(" + Math.round(q.more / q.n * 100) + "%) · 2배 이상 " + q.big + "개 · 가운데 " + xstX(q.med) + " · " + q.cells.map(c => c.t + " " + c.syms.length).join(" · ") + (q.miss ? " · 값 없음 " + q.miss : "")];
}
// 21거래일을 앞 16거래일과 최근 5거래일로 나눈 네 칸. r21 안에 r5 가 들어 있으므로 나눠서 겹치지 않게 한다.
// 저장된 값이 소수 둘째 자리라 앞 토막은 0.02%p 쯤 어긋날 수 있다. 그래서 소수 첫째 자리로 맞춰 0.0% 인 토막은 오름 · 내림 어느 쪽으로도 세지 않는다(flat)
const XST_TCELLS = [["계속 오름", true, true], ["오르다 내림", true, false], ["내리다 오름", false, true], ["계속 내림", false, false]];
const xstPrev = (r5, r21) => ((1 + r21 / 100) / (1 + r5 / 100) - 1) * 100;
const xstR1 = v => { const a = Math.round(Math.abs(v) * 10 + 1e-9) / 10; return a ? Math.sign(v) * a : 0; };
// → { n 센 수(그대로 포함), miss, check, flat, upPrev · dnPrev 앞 토막에 오른 · 내린 수(네 칸에 든 것만), cells [{ t, up 앞이 오름, now 최근이 오름, syms [{ sym, a 앞 16거래일, b 최근 5거래일 }] 최근 5거래일에 크게 움직인 순 }] }. 셀 값이 없으면 null
function xstTurn(list, items) {
  const o = { n: 0, miss: 0, check: 0, flat: 0, upPrev: 0, dnPrev: 0, cells: XST_TCELLS.map(([t, up, now]) => ({ t, up, now, syms: [] })) }, num = v => typeof v === "number" && isFinite(v);
  list.forEach(x => {
    const r = items[x.sym]; if (r && r.check) { o.check++; return; }
    if (!r || !num(r.r5) || !num(r.r21) || r.r5 <= -100 || r.r21 <= -100) { o.miss++; return; }
    o.n++; const a = xstR1(xstPrev(r.r5, r.r21)), b = xstR1(r.r5);
    if (!a || !b) { o.flat++; return; }
    if (a > 0) o.upPrev++; else o.dnPrev++;
    o.cells[(a > 0 ? 0 : 2) + (b > 0 ? 0 : 1)].syms.push({ sym: x.sym, a, b, m: Math.abs(r.r5) });
  });
  if (!o.n) return null;
  o.cells.forEach(c => c.syms.sort((x, y) => y.m - x.m || (x.sym < y.sym ? -1 : 1))); return o;
}
const xstP1 = v => (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(v).toFixed(1) + "%";
// "목록 내보내기" 글에 넣을 한 줄. 종목이 2개 미만이거나 셀 값이 없으면 빈 배열
function xstTurnLines(list, S) {
  const q = S && list.length > 1 ? xstTurn(list, S.items) : null; if (!q) return [];
  return ["- 앞 16거래일 → 최근 5거래일: " + q.cells.map(c => c.t + " " + c.syms.length).join(" · ") + (q.flat ? " · 0.0%라 뺌 " + q.flat : "") + (q.miss ? " · 값 없음 " + q.miss : "")];
}
// 시가총액으로 무게를 준 평균과 회사마다 보탠 몫: uniq = 회사 한 번씩 남기는 함수(sectors.js uniqueCompanies)
// → { n 센 회사 수, etf 뺀 ETF 수, miss 등락률이나 시가총액이 없음, check, wavg 가중 평균, median, rows [{ sym, v 등락률, w 무게(0~1), pp 보탠 몫(%p) }] 몫이 큰 순, up · dn 끌어올린 · 끌어내린 몫의 합 }. rows 의 pp 를 모두 더하면 wavg. 셀 회사가 2곳 미만이면 null
function xstPull(list, items, key, med, uniq) {
  const st = list.filter(x => x.type !== "etf"), o = { n: 0, etf: list.length - st.length, miss: 0, check: 0, wavg: 0, median: null, rows: [], up: 0, dn: 0 }, num = v => typeof v === "number" && isFinite(v);
  uniq(st).forEach(x => { const r = items[x.sym]; if (r && r.check) { o.check++; return; } if (!r || !num(r[key]) || !(num(x.cap_b) && x.cap_b > 0)) { o.miss++; return; } o.rows.push({ sym: x.sym, v: r[key], w: x.cap_b, pp: 0 }); });
  o.n = o.rows.length; if (o.n < 2) return null;
  const sum = o.rows.reduce((s, r) => s + r.w, 0); o.median = med(o.rows.map(r => r.v));
  o.rows.forEach(r => { r.w /= sum; r.pp = r.w * r.v; o.wavg += r.pp; if (r.pp > 0) o.up += r.pp; else o.dn += r.pp; });
  o.rows.sort((a, b) => b.pp - a.pp || (a.sym < b.sym ? -1 : 1)); return o;
}
const XST_PMIN = 0.005;   // 몫이 이보다 작으면(소수 둘째 자리에서 0.00) 회사 줄로 보이지 않는다. 회사 수와 합에는 들어간다
// 무게가 가장 큰 k곳을 뺀 나머지의 가중 평균과 그 k곳의 무게 합. 나머지가 없으면 null
function xstPullRest(o, k) {
  const a = o.rows.slice().sort((x, y) => y.w - x.w || (x.sym < y.sym ? -1 : 1)), big = a.slice(0, k), rest = a.slice(k), w = rest.reduce((s, r) => s + r.w, 0);
  return rest.length && w > 0 ? { syms: big.map(r => r.sym), share: big.reduce((s, r) => s + r.w, 0), wavg: rest.reduce((s, r) => s + r.pp, 0) / w, n: rest.length } : null;
}
// "목록 내보내기" 글에 넣을 줄(하루). 셀 회사가 2곳 미만이면 빈 배열
function xstPullLines(list, S, med, uniq, pct) {
  const o = S ? xstPull(list, S.items, "chg", med, uniq) : null; if (!o) return [];
  const say = a => a.map(r => r.sym + " " + xstPp(r.pp)).join(" · "), u = o.rows.filter(r => r.pp >= XST_PMIN).slice(0, 5), d = o.rows.filter(r => r.pp <= -XST_PMIN).slice(-5).reverse();
  return ["- 하루, 시가총액으로 무게를 준 평균(주식 " + o.n + "개 회사, 어림값): " + pct(o.wavg) + (u.length ? " · 끌어올린 곳 " + say(u) : "") + (d.length ? " · 끌어내린 곳 " + say(d) : "")];
}
const xstPp = v => (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(v).toFixed(2) + "%p";
// 등락 분포: 기간마다 고정한 경계(표시용 숫자, 좋고 나쁨의 기준이 아님). 0 을 가운데 두고 위아래가 같은 폭이다.
const XST_CUTS = { chg: [1, 3, 5], r5: [2, 5, 10], r21: [5, 10, 20] };
// → 칸 7개(많이 오른 쪽이 위) [{ t 이름, side 1 | 0 | -1, syms [{sym, v}] }]. 경계 값은 바깥 칸에 넣는다(+1.00% 는 "+1 ~ +3%"). 뺀 종목은 xstStat 과 같다
// rel 이 참이면 등락률 대신 기준(base)과의 차이(%p)로 나눈다(xstRel 이 null 인 종목은 뺌)
function xstBins(list, items, key, rel, base) {
  const [a, b, c] = XST_CUTS[key], B = [["+" + c + "% 이상", 1], ["+" + b + " ~ +" + c + "%", 1], ["+" + a + " ~ +" + b + "%", 1], ["±" + a + "% 안", 0], ["−" + a + " ~ −" + b + "%", -1], ["−" + b + " ~ −" + c + "%", -1], ["−" + c + "% 이하", -1]].map(([t, side]) => ({ t: rel ? t.replace("%", "%p") : t, side, syms: [] }));
  list.forEach(x => {
    const r = items[x.sym], v = rel ? xstRel(x.sym, items, key, base) : r && r[key]; if (!r || r.check || typeof v !== "number" || !isFinite(v)) return;
    const m = Math.abs(v), k = m >= c ? 3 : m >= b ? 2 : m >= a ? 1 : 0; B[v > 0 ? 3 - k : 3 + k].syms.push({ sym: x.sym, v });
  });
  B.forEach(q => q.syms.sort((x, y) => (q.side < 0 ? x.v - y.v : y.v - x.v) || (x.sym < y.sym ? -1 : 1))); return B;
}
// "목록 내보내기" 글에 넣을 줄들(xexport.js). 찾은 종목이 2개 미만이면 빈 배열
function xstLines(list, S, med, pct) {
  if (!S || list.length < 2) return [];
  const R = XST_KEYS.map(([k, t]) => [t, xstStat(list, S.items, k, med)]), chk = R[0][1].check;
  if (!R.some(([, q]) => q.n)) return [];
  return ["찾은 종목 " + list.length + "개 한눈에 (크기와 상관없이 하나씩 셈" + (chk ? ", 확인 중 " + chk + "개는 뺌" : "") + ")"].concat(R.filter(([, q]) => q.n).map(([t, q]) =>
    "- " + t + ": 오름 " + q.up + " · 내림 " + q.down + (q.flat ? " · 그대로 " + q.flat : "") + (q.miss ? " · 값 없음 " + q.miss : "") + " · 가운데 " + pct(q.median) + " · 가장 높음 " + q.hi.sym + " " + pct(q.hi.v) + " · 가장 낮음 " + q.lo.sym + " " + pct(q.lo.v)),
    ...XST_BASES.map(([b, name]) => { const q = S.items[b]; if (!q) return []; const B = XST_KEYS.map(([k, t]) => [t, xstBeat(list, S.items, k, b)]).filter(([, v]) => v);
      return ["- 같은 기간 " + b + "(" + name + "): " + XST_KEYS.map(([k, t]) => t + " " + pct(q[k])).join(" · ")].concat(B.length ? ["  " + b + " 보다 더 오르거나 덜 내린 종목: " + B.map(([t, v]) => t + " " + v.n + "개 중 " + v.up + "개(" + Math.round(v.up / v.n * 100) + "%)").join(" · ")] : []); }));
}
// 내 관심종목은 어디쯤: mine = 관심종목 티커(내 순서), all = 목록 파일의 종목 전부, by = "all" 찾은 종목 전체 | "sector" 그 가운데 같은 섹터 | "ind" 같은 산업(ETF 는 ETF 끼리)
// → { rows [{ sym, v 등락률, n 견준 다른 종목 수, hi 나보다 더 높은 수, lo 더 낮은 수, same, pos 0(가장 낮음)~1(가장 높음), peer 견준 무리 이름 재료 }], off 지금 조건에 없음, none 목록에 없음, bad 값 없음 · 확인 중 }
// 자기 자신은 세지 않는다. pos = (lo + same ÷ 2) ÷ n. 견줄 종목이 없으면 n 0 · pos null
// 목록 밖 종목은 own[티커] = { type, r 등락률 { chg, r5, r21 } | null, why } 를 쓰고 줄에 out: true 를 단다. 다른 종목의 견줄 무리에는 넣지 않는다
// xstOwn: rows = 오래된 날이 앞인 저장 일봉, day = 시세 요약의 거래일, from21 = 요약이 쓴 21거래일 전 날짜. 그날 행이 없으면 r null, 21거래일 전 날짜가 다르면 r21 만 null. 하루 40% 이상이면 요약처럼 확인 중으로 뺀다
function xstOwn(rows, day, from21) {
  const i = rows ? rows.findIndex(r => r.d === day) : -1; if (i < 1) return { r: null, why: "day" };
  const pc = n => (i >= n && rows[i - n].c > 0 ? Math.round((rows[i].c / rows[i - n].c - 1) * 10000) / 100 : null), chg = pc(1);
  if (chg != null && Math.abs(chg) >= 40) return { r: null, why: "check" };
  return { r: { chg, r5: pc(5), r21: i >= 21 && (!from21 || rows[i - 21].d === from21) ? pc(21) : null }, why: "" };
}
// 이름에 적힌 하루 배수(2X · 3X). 없으면 0
const xstLev = name => { const m = /\b(\d(?:\.\d+)?)X\b/i.exec(name || ""); return m && +m[1] > 1 ? +m[1] : 0; };
const XST_MBY = [["all", "찾은 종목"], ["sector", "같은 섹터"], ["ind", "같은 산업"]];
function xstMine(list, all, items, key, mine, by, own) {
  const o = { rows: [], off: [], none: [], bad: [] }, In = new Map(list.map(x => [x.sym, x])), U = new Set(all.map(x => x.sym)), etf = x => x.type === "etf";
  const val = s => { const r = items[s], v = r && !r.check ? r[key] : null; return typeof v === "number" && isFinite(v) ? v : null; };
  const id = x => (by === "all" ? "" : etf(x) ? "etf" : by === "ind" ? (x.industry ? "i:" + x.industry : null) : x.sector ? "s:" + x.sector : null);   // null = 분류 미확인이라 견줄 무리가 없음
  mine.forEach(s => {
    const w = !U.has(s) && own ? own[s] : null, x = In.get(s) || (w && { sym: s, type: w.type, sector: w.sector, industry: w.industry }); if (!x) { (U.has(s) ? o.off : o.none).push(s); return; }
    if (w && !w.r && w.why !== "check") { o.none.push(s); return; }
    const v = w ? (w.r && typeof w.r[key] === "number" ? w.r[key] : null) : val(s); if (v == null) { o.bad.push(s); return; }
    const k = id(x), q = { sym: s, v, n: 0, hi: 0, lo: 0, same: 0, pos: null, peer: x, out: !!w };
    if (k != null) list.forEach(y => { if (y.sym === s || id(y) !== k) return; const w = val(y.sym); if (w == null) return; q.n++; if (w > v) q.hi++; else if (w < v) q.lo++; else q.same++; });
    if (q.n) q.pos = (q.lo + q.same / 2) / q.n; o.rows.push(q);
  });
  return o;
}
if (typeof module !== "undefined") module.exports = { XST_MBY, xstOwn, xstLev, xstMine, XST_KEYS, XST_BASES, XST_CUTS, xstStat, xstRel, xstBeat, xstPp, xstBins, xstLines, XST_GSORT, xstGroups, xstGName, xstGroupLines, XST_VCELLS, xstVol, xstVolLines, XST_TCELLS, xstPrev, xstR1, xstTurn, xstTurnLines, xstPull, xstPullRest, xstPullLines };

let xstPaint = () => {};
if (typeof document !== "undefined") (() => {
  const count = document.getElementById("xCount"), at = count && count.closest(".xsort"); if (!at) return;
  const mk = (tag, id, cls, text) => { const e = document.createElement(tag); if (id) e.id = id; if (cls) e.className = cls; if (text != null) e.textContent = text; if (tag === "button") e.type = "button"; return e; };
  const css = document.createElement("style");
  css.textContent = "#xstBox{margin-top:-10px;display:flex;flex-direction:column;gap:8px;min-width:0}#xstBox[hidden],#xstMore[hidden]{display:none}"
    + "#xstBtn{display:flex;align-items:center;gap:4px 10px;flex-wrap:wrap;width:100%;min-height:40px;padding:8px 14px;text-align:left;font-size:13px;color:var(--soft);background:var(--panel);border:1px solid var(--line);border-radius:12px}"
    + "#xstBtn b{font-weight:600;color:var(--ink)}#xstBtn i{font-style:normal;margin-left:auto}#xstBtn:focus-visible{outline:2px solid var(--ma20);outline-offset:1px}"
    + "#xstMore{background:var(--panel);border:1px solid var(--line);border-radius:12px;padding:10px 14px;font-size:13px;min-width:0}"
    + "#xstMore table{width:100%;border-collapse:collapse}#xstMore th,#xstMore td{padding:7px 0 7px 6px;text-align:right;border-bottom:1px solid var(--line);font-weight:400;vertical-align:top}#xstMore th{color:var(--soft);font-size:12px}#xstMore th:first-child{text-align:left;padding-left:0}"
    + "#xstMore td small{display:block;font-size:11.5px;color:var(--soft)}#xstDist{margin-top:14px;display:flex;flex-direction:column;gap:6px;min-width:0}#xstDist .xsth{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}#xstBase{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-top:14px}#xstDist .seg button,#xstBase .seg button{min-height:40px}"
    + ".xstrow{display:grid;grid-template-columns:7.6em minmax(0,1fr) 2.6em;align-items:center;gap:8px;width:100%;min-height:40px;padding:2px 0;text-align:left;font-size:12.5px;color:var(--soft)}.xstrow:disabled{opacity:.55}.xstrow b{font-weight:600;text-align:right;color:var(--ink)}.xstrow[aria-expanded=true] span{color:var(--ink);font-weight:600}.xstrow i{display:block;height:14px;border-radius:0 4px 4px 0;background:var(--muted)}.xstrow i.u{background:var(--up)}.xstrow i.d{background:var(--down)}.xstrow:focus-visible{outline:2px solid var(--ma20);outline-offset:1px}"
    + ".xstin{display:flex;flex-wrap:wrap;gap:6px;padding:2px 0 8px}.xstin button{min-height:40px;padding:4px 10px;border:1px solid var(--line);border-radius:10px;font-size:12.5px;color:var(--ink)}.xstin button small{color:var(--soft);margin-left:5px;font-size:11.5px}"
    + "#xstSec{margin-top:16px;display:flex;flex-direction:column;gap:6px;min-width:0}#xstSec .xsth{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}#xstSec .seg{align-self:flex-start}#xstSec .seg button{min-height:40px}#xstSec>.wbtn{align-self:flex-start;min-height:40px}"
    + ".xstg{display:grid;grid-template-columns:minmax(0,1fr) 5.8em 7.8em;align-items:center;gap:2px 8px;width:100%;min-height:44px;padding:6px 0;text-align:left;font-size:13px;color:var(--ink);border-bottom:1px solid var(--line)}.xstg>span{min-width:0;overflow-wrap:anywhere}.xstg>b{font-weight:600;text-align:right}.xstg small{display:block;font-size:11.5px;font-weight:400;color:var(--soft)}.xstg i{display:block;height:5px;margin-top:5px;border-radius:3px;background:var(--line);overflow:hidden}.xstg i u{display:block;height:100%;background:var(--ma20)}.xstg:focus-visible{outline:2px solid var(--ma20);outline-offset:1px}"
    + "#xstVolBox,#xstTurnBox{margin-top:16px;display:flex;flex-direction:column;gap:6px;min-width:0}#xstMore .xstv4{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:8px}.xstv{display:flex;flex-direction:column;gap:3px;min-width:0;min-height:64px;padding:9px 11px;text-align:left;border:1px solid var(--line);border-radius:10px;font-size:12.5px;color:var(--soft)}.xstv b{font-size:16px;font-weight:600;color:var(--ink)}.xstv b small{margin-left:5px;font-size:11.5px;font-weight:400;color:var(--soft)}.xstv span{overflow-wrap:anywhere}.xstv.u{border-left:4px solid var(--up)}.xstv.d{border-left:4px solid var(--down)}.xstv:disabled{opacity:.55}.xstv[aria-expanded=true]{border-top-color:var(--ma20);border-right-color:var(--ma20);border-bottom-color:var(--ma20)}.xstv:focus-visible{outline:2px solid var(--ma20);outline-offset:1px}"
    + "#xstPullBox{margin-top:16px;display:flex;flex-direction:column;gap:6px;min-width:0}#xstPullBox .xsth{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}#xstPullBox .seg button{min-height:40px}#xstPullBox th{width:46%;word-break:keep-all}#xstPullBox td{overflow-wrap:anywhere}#xstPullBox>small{margin-top:6px;font-size:12px;color:var(--soft)}"
    + ".xstp{display:grid;grid-template-columns:3.7em minmax(0,1fr) 5.2em 5em;align-items:center;gap:8px;width:100%;min-height:40px;padding:2px 0;text-align:left;font-size:12.5px;color:var(--soft)}.xstp b{font-weight:600;color:var(--ink)}.xstp b.num,.xstp>span{text-align:right}.xstp i{display:block;height:12px;border-radius:0 4px 4px 0;background:var(--up)}.xstp i.d{background:var(--down)}.xstp:focus-visible{outline:2px solid var(--ma20);outline-offset:1px}"
    + "#xstMineBox{margin-top:16px;display:flex;flex-direction:column;gap:6px;min-width:0}#xstMineBox .xsth{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}#xstMineBox .seg{align-self:flex-start}#xstMineBox .seg button{min-height:40px}"
    + ".xstm{display:grid;grid-template-columns:3.7em minmax(0,1fr) 5em 6.2em;align-items:center;gap:2px 8px;width:100%;min-height:44px;padding:4px 0;text-align:left;font-size:12.5px;color:var(--soft);border-bottom:1px solid var(--line)}.xstm b{font-weight:600;color:var(--ink)}.xstm b.num,.xstm>span{text-align:right}.xstm>span{font-size:11.5px;line-height:1.45}.xstm>small{grid-column:2/-1;font-size:11.5px;overflow-wrap:anywhere}.xstm>span em{display:block;font-style:normal}.xstm i{display:block;position:relative;height:4px;margin:0 6px;border-radius:2px;background:var(--line)}.xstm i::before{content:\"\";position:absolute;left:50%;top:-4px;width:1px;height:12px;background:var(--muted)}.xstm i u{position:absolute;top:-4px;width:12px;height:12px;margin-left:-6px;border-radius:50%;background:var(--ma20)}.xstm:focus-visible{outline:2px solid var(--ma20);outline-offset:1px}"
    + "#xstMore p{margin:8px 0 0;font-size:12px;line-height:1.55;color:var(--soft);overflow-wrap:anywhere}";
  document.head.appendChild(css);
  const box = mk("div", "xstBox"), btn = mk("button", "xstBtn"), more = mk("div", "xstMore"); btn.setAttribute("aria-controls", "xstMore"); more.hidden = box.hidden = true; box.append(btn, more); at.after(box);
  let open = false, last = [], sig = "", per = "chg", pick = -1, all = false, rel = false, base = "SPY", gs = "n", gall = false, vp = -1, vall = false, tp = -1, tall = false, mby = "all";
  const cell = (tag, main, sub) => { const e = mk(tag, "", tag === "td" ? "num" : "", main); if (sub) e.appendChild(mk("small", "", "", sub)); return e; };
  const XST_SHOW = 24;   // 한 칸을 눌렀을 때 먼저 보이는 종목 수
  // 등락 분포: 기간을 고르면 칸 7개의 막대, 칸을 누르면 그 안의 종목(누르면 차트)
  function dist(S) {
    const w = mk("div", "xstDist"), head = mk("div", "", "xsth"), g = mk("div", "", "seg"), can = !!xstBeat(last, S.items, per, base), rr = rel && can, B = xstBins(last, S.items, per, rr, base), mx = Math.max(1, ...B.map(q => q.syms.length));
    g.setAttribute("role", "group"); g.setAttribute("aria-label", "분포를 볼 기간");
    XST_KEYS.forEach(([k, t]) => { const b = mk("button", "", "", t); b.dataset.xstper = k; b.setAttribute("aria-pressed", String(k === per)); g.appendChild(b); });
    head.append(mk("span", "", "", rr ? base + " 와의 차이 분포" : "등락 분포"), g); w.appendChild(head);
    if (can) {
      const g2 = mk("div", "", "seg"); g2.setAttribute("role", "group"); g2.setAttribute("aria-label", "분포에서 볼 값"); g2.style.alignSelf = "flex-start";
      [["0", "등락 그대로"], ["1", base + " 와의 차이"]].forEach(([v, t]) => { const b = mk("button", "", "", t); b.dataset.xstrel = v; b.setAttribute("aria-pressed", String((v === "1") === rr)); g2.appendChild(b); }); w.appendChild(g2);
    }
    B.forEach((q, i) => {
      const n = q.syms.length, on = n > 0 && i === pick, b = mk("button", "", "xstrow"), tr = mk("div"), bar = mk("i", "", q.side > 0 ? "u" : q.side < 0 ? "d" : "");
      b.dataset.xstbin = i; b.disabled = !n; b.setAttribute("aria-expanded", String(on)); b.setAttribute("aria-label", q.t + " " + n + "개" + (n ? ", 누르면 종목 보기" : ""));
      bar.style.width = (n ? Math.max(1.5, n / mx * 100) : 0) + "%"; tr.appendChild(bar); b.append(mk("span", "", "", q.t), tr, mk("b", "", "num", String(n))); w.appendChild(b);
      if (!on) return;
      const box2 = mk("div", "", "xstin"); q.syms.slice(0, all ? n : XST_SHOW).forEach(y => { const c = mk("button", "", "", y.sym); c.dataset.xstsym = y.sym; c.title = y.sym + " 차트 열기"; c.appendChild(mk("small", "", "", (rr ? xstPp : snapPct)(y.v))); box2.appendChild(c); });
      if (!all && n > XST_SHOW) { const c = mk("button", "", "", "나머지 " + (n - XST_SHOW) + "개 더 보기"); c.dataset.xstall = "1"; box2.appendChild(c); }
      w.appendChild(box2);
    });
    w.appendChild(mk("p", "", "", (rr ? "종목 등락률에서 같은 기간 " + base + " 등락률(" + snapPct(S.items[base][per]) + ")을 뺀 값(%p)입니다. 원래 크게 흔들리는 종목은 차이도 크게 나옵니다. " : "") + "막대를 누르면 그 칸의 종목이 나오고, 종목을 누르면 차트가 열립니다. 칸의 경계는 보기 좋게 나눈 숫자일 뿐 좋고 나쁨의 기준이 아닙니다."));
    return w;
  }
  // 내 관심종목은 어디쯤: 줄마다 등락률, 견준 종목 속 자리(왼쪽 = 낮음, 오른쪽 = 높음), 더 높은 · 낮은 종목 수. 줄은 내 순서 그대로, 누르면 차트
  const mineSyms = () => { try { return watchItems(order, W.docs).map(x => x.sym); } catch (e) { return typeof order !== "undefined" && Array.isArray(order) ? order.slice() : []; } };
  const owns = S => {   // 목록 밖 내 종목의 등락률(저장 일봉). 시세가 아직 없으면 빈 채로
    const o = {}, all = X.data && X.data.items; if (!all || typeof books === "undefined") return o;
    const U = new Set(all.map(x => x.sym)), ref = S.items.SPY || S.items.QQQ, from = ref && ref.r21_from;
    mineSyms().forEach(s => { const b = books[s], c = typeof clsOwnOf === "function" ? clsOwnOf(X.data, s) : null; if (b && !U.has(s)) o[s] = Object.assign({ type: b.type, sector: c ? c.sector : undefined, industry: c ? c.industry : undefined, lev: b.type === "etf" ? xstLev(b.name) : 0 }, xstOwn(b.rows, S.as_of, from)); }); return o;
  };
  function mines(S) {
    const all = X.data && X.data.items, my = mineSyms(); if (!all || !my.length) return null;
    const own = owns(S), q = xstMine(last, all, S.items, per, my, mby, own), w = mk("div", "xstMineBox"), head = mk("div", "", "xsth"), names = X.data.sectors || {};
    const seg = (label, opts, attr, cur) => { const e = mk("div", "", "seg"); e.setAttribute("role", "group"); e.setAttribute("aria-label", label); opts.forEach(([v, t]) => { const b = mk("button", "", "", t); b.dataset[attr] = v; b.setAttribute("aria-pressed", String(v === cur)); e.appendChild(b); }); return e; };
    head.appendChild(mk("span", "", "", "내 관심종목은 어디쯤")); w.appendChild(head);
    if (q.rows.length) { head.appendChild(seg("관심종목 자리를 볼 기간", XST_KEYS, "xstper", per)); w.appendChild(seg("무엇과 견줄지", XST_MBY, "xstmby", mby)); }
    else w.appendChild(mk("p", "", "", "지금 조건으로 찾은 종목 가운데 값을 견줄 수 있는 내 관심종목이 없습니다."));
    q.rows.forEach(r => {
      const b = mk("button", "", "xstm"), tr = mk("i"), c = mk("span", "", "num"), x = r.peer, lv = r.out ? own[r.sym].lev : 0, tag = r.out ? "목록 밖" + (lv ? " · 하루 " + lv + "배 ETF" : "") : "", g = mby === "all" ? "" : x.type === "etf" ? "ETF" : mby === "ind" ? x.industry || "산업 미확인" : names[x.sector] || x.sector || "분류 미확인";
      if (r.pos != null) { const u = mk("u"); u.style.left = r.pos * 100 + "%"; tr.appendChild(u); }
      if (r.n) c.append(mk("em", "", "", "더 높음 " + r.hi), mk("em", "", "", "더 낮음 " + r.lo)); else c.textContent = "견줄 종목 없음";
      const a = mk("div"); a.appendChild(tr);
      b.dataset.xstsym = r.sym; b.setAttribute("aria-label", r.sym + " " + snapPct(r.v) + (r.n ? ", " + (g ? g + " " : "") + "다른 " + r.n + "개 가운데 더 높은 종목 " + r.hi + "개, 더 낮은 종목 " + r.lo + "개" + (r.same ? ", 같은 종목 " + r.same + "개" : "") : ", 견줄 종목 없음") + (tag ? ", " + tag : "") + ". 누르면 차트 열기");
      b.append(mk("b", "", "", r.sym), a, mk("b", "", "num", snapPct(r.v)), c); if (g || tag) b.appendChild(mk("small", "", "", [g, g && r.n ? "다른 " + r.n + "개와 견줌" : "", tag].filter(Boolean).join(" · "))); w.appendChild(b);
    });
    const etc = [[q.off, "지금 조건에 들지 않은 내 종목"], [q.none, "시장 탐색 목록에 없고 " + S.as_of.slice(5).replace("-", "/") + " 일봉도 없는 내 종목"], [q.bad, "값이 없거나 확인 중인 내 종목"]].filter(([a]) => a.length).map(([a, t]) => t + ": " + a.join(" · ") + ".").join(" ");
    const out = q.rows.filter(r => r.out), lever = out.some(r => own[r.sym].lev);
    const note = out.length ? "\"목록 밖\"은 시장 탐색 목록에 없는 내 종목이라 저장 일봉의 같은 날짜(" + S.as_of.slice(5).replace("-", "/") + ") 종가로 셌고, 지금 조건에 맞는지는 따지지 않았습니다. " + (lever ? "하루 2배 · 3배 ETF 는 원래 크게 움직여 자리가 양 끝으로 가기 쉽습니다. " : "") : "";
    w.appendChild(mk("p", "", "", (q.rows.length ? "점이 오른쪽일수록 " + XST_KEYS.find(([k]) => k === per)[1] + " 등락률이 견준 종목들보다 높았고, 가운데 금은 절반 자리입니다. 줄은 관심종목의 내 순서 그대로입니다. 견준 것은 지금 조건으로 찾은 종목" + (mby === "all" ? "" : " 가운데 같은 " + (mby === "ind" ? "산업" : "섹터")) + "이고 자기 자신은 뺐습니다. 견줄 종목이 적으면 한두 개로도 자리가 크게 바뀝니다. 지난 자리일 뿐 앞으로를 뜻하지 않습니다. " : "") + note + etc));
    return w;
  }
  // 거래량까지 함께: 네 칸(누르면 그 칸의 종목, 거래량 배수가 큰 순)
  function vols(S) {
    const q = xstVol(last, S.items, medianOf); if (!q) return null;
    const w = mk("div", "xstVolBox"), g = mk("div", "", "xstv4"), day = S.as_of.slice(5).replace("-", "/");
    w.append(mk("span", "", "", "거래량까지 함께 보면 (" + day + " 하루)"), mk("p", "", "", "거래량이 평소 이상인 종목 " + q.more + "개(" + Math.round(q.more / q.n * 100) + "%) · 2배 이상 " + q.big + "개 · 가운데 값 " + xstX(q.med)), g);
    q.cells.forEach((c, i) => { const n = c.syms.length, on = n > 0 && i === vp, b = mk("button", "", "xstv " + (c.up ? "u" : "d")), h = mk("b", "", "num", n + "개"), pc = Math.round(n / q.n * 100) + "%";
      h.appendChild(mk("small", "", "", pc)); b.append(mk("span", "", "", c.t), h); b.dataset.xstvol = i; b.disabled = !n; b.setAttribute("aria-expanded", String(on)); b.setAttribute("aria-label", c.t + " " + n + "개, " + pc + (n ? ", 누르면 종목 보기" : "")); g.appendChild(b); });
    const c = q.cells[vp], n = c ? c.syms.length : 0;
    if (n) {
      w.appendChild(mk("small", "", "", c.t + " · 거래량 배수가 큰 순")); const box2 = mk("div", "", "xstin");
      c.syms.slice(0, vall ? n : XST_SHOW).forEach(y => { const e = mk("button", "", "", y.sym); e.dataset.xstsym = y.sym; e.title = y.sym + " 차트 열기"; e.appendChild(mk("small", "", "", snapPct(y.v) + " · " + xstX(y.vr))); box2.appendChild(e); });
      if (!vall && n > XST_SHOW) { const e = mk("button", "", "", "나머지 " + (n - XST_SHOW) + "개 더 보기"); e.dataset.xstvall = "1"; box2.appendChild(e); }
      w.appendChild(box2);
    }
    w.appendChild(mk("p", "", "", "평소 = 직전 20거래일 평균 거래량이고, 1배 이상이면 많음으로 셉니다. 칸을 누르면 종목이 나옵니다. 지수 정기 변경이나 옵션 만기처럼 시장 전체의 거래량이 함께 늘어나는 날도 있어, 거래량이 많다고 앞으로 그쪽으로 간다는 뜻은 아닙니다."
      + (q.flat ? " 등락이 0인 " + q.flat + "개는 네 칸에 없습니다." : "") + (q.miss ? " 거래량 값이 없는 " + q.miss + "개는 뺐습니다." : "")));
    return w;
  }
  // 흐름이 이어졌나, 바뀌었나: 앞 16거래일 × 최근 5거래일 네 칸(누르면 그 칸의 종목, 최근 5거래일에 크게 움직인 순)
  function turns(S) {
    const q = xstTurn(last, S.items); if (!q) return null;
    const w = mk("div", "xstTurnBox"), g = mk("div", "", "xstv4"), k = q.upPrev + q.dnPrev, N = q.cells.map(c => c.syms.length);
    const part = (t, n, all, u) => all ? t + " " + all + "개 가운데 " + n + "개(" + Math.round(n / all * 100) + "%)" + u : "";
    const say = [part("앞 16거래일에 오른", N[0], q.upPrev, "가 최근 5거래일에도 올랐고"), part("내린", N[2], q.dnPrev, "가 최근에는 올랐습니다")].filter(Boolean);
    w.append(mk("span", "", "", "흐름이 이어졌나, 바뀌었나 (21거래일을 둘로 나눔)"));
    if (say.length === 2) w.appendChild(mk("p", "", "", say.join(", ") + "."));
    w.appendChild(g);
    q.cells.forEach((c, i) => { const n = N[i], on = n > 0 && i === tp, b = mk("button", "", "xstv " + (c.now ? "u" : "d")), h = mk("b", "", "num", n + "개"), pc = (k ? Math.round(n / k * 100) : 0) + "%", sub = "앞 16일 " + (c.up ? "오름" : "내림") + " → 최근 5일 " + (c.now ? "오름" : "내림");
      h.appendChild(mk("small", "", "", pc)); b.append(mk("span", "", "", c.t), h, mk("small", "", "", sub)); b.dataset.xstturn = i; b.disabled = !n; b.setAttribute("aria-expanded", String(on)); b.setAttribute("aria-label", c.t + ", " + sub + ", " + n + "개, " + pc + (n ? ", 누르면 종목 보기" : "")); g.appendChild(b); });
    const c = q.cells[tp], n = c ? c.syms.length : 0;
    if (n) {
      w.appendChild(mk("small", "", "", c.t + " · 앞 16거래일 → 최근 5거래일 · 최근에 크게 움직인 순")); const box2 = mk("div", "", "xstin");
      c.syms.slice(0, tall ? n : XST_SHOW).forEach(y => { const e = mk("button", "", "", y.sym); e.dataset.xstsym = y.sym; e.title = y.sym + " 차트 열기"; e.appendChild(mk("small", "", "", xstP1(y.a) + " → " + xstP1(y.b))); box2.appendChild(e); });
      if (!tall && n > XST_SHOW) { const e = mk("button", "", "", "나머지 " + (n - XST_SHOW) + "개 더 보기"); e.dataset.xsttall = "1"; box2.appendChild(e); }
      w.appendChild(box2);
    }
    w.appendChild(mk("p", "", "", "21거래일 등락에는 최근 5거래일이 이미 들어 있어서, 겹치지 않게 앞 16거래일과 최근 5거래일로 나눠 셉니다. 칸을 누르면 종목이 나옵니다. 색 줄은 최근 5거래일의 방향입니다. 시장 전체가 함께 움직여도 한 칸에 몰리며, 흐름이 바뀌었다고 앞으로도 그쪽으로 간다는 뜻은 아닙니다."
      + (q.flat ? " 한쪽이 0.0%인 " + q.flat + "개는 네 칸에 없습니다." : "") + (q.miss ? " 값이 없는 " + q.miss + "개는 뺐습니다." : "") + (q.check ? " 확인 중인 " + q.check + "개도 뺐습니다." : "")));
    return w;
  }
  // 어느 회사가 끌었나: 시가총액으로 무게를 준 평균, 가장 큰 회사들을 뺀 평균, 보탠 몫이 큰 회사(누르면 차트)
  const XST_PSHOW = 5, XST_PBIG = 5;
  function pulls(S) {
    const o = typeof uniqueCompanies === "function" ? xstPull(last, S.items, per, medianOf, uniqueCompanies) : null; if (!o) return null;
    const w = mk("div", "xstPullBox"), head = mk("div", "", "xsth"), g = mk("div", "", "seg"), t = XST_KEYS.find(([k]) => k === per)[1], big = o.n > XST_PBIG * 2 ? xstPullRest(o, XST_PBIG) : null;
    g.setAttribute("role", "group"); g.setAttribute("aria-label", "끌어올린 회사를 볼 기간");
    XST_KEYS.forEach(([k, n]) => { const b = mk("button", "", "", n); b.dataset.xstper = k; b.setAttribute("aria-pressed", String(k === per)); g.appendChild(b); });
    head.append(mk("span", "", "", "어느 회사가 끌었나"), g); w.appendChild(head);
    const tb = mk("table"), line = (a, v, sub) => { const r = mk("tr"), c = mk("th", "", "", a); c.scope = "row"; r.append(c, cell("td", v, sub)); tb.appendChild(r); };
    line("시가총액으로 무게를 준 평균", snapPct(o.wavg), "주식 " + o.n + "개 회사");
    if (big) line("가장 큰 " + XST_PBIG + "곳을 빼면", snapPct(big.wavg), big.syms.join(" · ") + " (무게 " + Math.round(big.share * 100) + "%)");
    line("크기와 상관없이 가운데 값", snapPct(o.median)); w.appendChild(tb);
    const up = o.rows.filter(r => r.pp > 0), dn = o.rows.filter(r => r.pp < 0).reverse(), mx = Math.max(...o.rows.map(r => Math.abs(r.pp))) || 1;
    [["끌어올린 회사", up, o.up, ""], ["끌어내린 회사", dn, o.dn, "d"]].forEach(([name, a, sum, cls]) => {
      if (!a.length) return; const show = a.filter(r => Math.abs(r.pp) >= XST_PMIN).slice(0, XST_PSHOW);
      w.appendChild(mk("small", "", "", name + " " + a.length + "곳, 합쳐서 " + xstPp(sum) + (!show.length ? " · 저마다 0.01%p 에 못 미침" : show.length < a.length ? " · 몫이 큰 " + show.length + "곳" : "")));
      show.forEach(r => { const b = mk("button", "", "xstp"), tr = mk("div"), bar = mk("i", "", cls); bar.style.width = Math.max(1.5, Math.abs(r.pp) / mx * 100) + "%"; tr.appendChild(bar);
        b.dataset.xstsym = r.sym; b.setAttribute("aria-label", r.sym + ", 평균에 보탠 몫 " + xstPp(r.pp) + ", 등락 " + snapPct(r.v) + ", 무게 " + (r.w * 100).toFixed(1) + "%. 누르면 차트 열기");
        b.append(mk("b", "", "", r.sym), tr, mk("b", "", "num", xstPp(r.pp)), mk("span", "", "num", snapPct(r.v))); w.appendChild(b); });
    });
    w.appendChild(mk("p", "", "", "가운데 굵은 값은 그 회사가 위의 평균에 보탠 몫(%p = 무게 × " + t + " 등락률), 오른쪽은 그 회사의 등락률입니다. 큰 회사는 조금만 움직여도 몫이 큽니다. 무게는 시장 탐색 목록의 시가총액(기준일 " + asOfText(X.data) + ")이라 종가 날짜(" + S.as_of + ")와 달라 어림값이고, 지수가 실제로 쓰는 무게와도 다릅니다."
      + (o.etf ? " ETF " + o.etf + "개는 뺐습니다." : "") + (o.miss ? " 값이 없는 " + o.miss + "곳은 뺐습니다." : "") + (o.check ? " 확인 중인 " + o.check + "곳은 뺐습니다." : "") + " 주식 종류가 둘인 회사는 한 번만 셉니다."));
    return w;
  }
  // 어디에 많나: 찾은 종목의 섹터(한 섹터뿐이면 산업)별 수 · 전체 가운데 비율 · 가운데 값. 줄을 누르면 다른 조건은 그대로 두고 그 섹터 · 산업으로 좁힌다
  const XST_GSHOW = 13;
  function groups(S) {
    const all = X.data && X.data.items; if (!all) return null;
    const names = X.data.sectors, g = xstGroups(last, all, S.items, per, medianOf, gs), back = X.sector !== "all" || X.ind !== "all" || /^etf/.test(X.idx); if (g.rows.length < 2 && !back) return null;
    const w = mk("div", "xstSec"), head = mk("div", "", "xsth"), seg = (label, opts, attr, cur) => { const e = mk("div", "", "seg"); e.setAttribute("role", "group"); e.setAttribute("aria-label", label); opts.forEach(([v, t]) => { const b = mk("button", "", "", t); b.dataset[attr] = v; b.setAttribute("aria-pressed", String(v === cur)); e.appendChild(b); }); return e; };
    head.appendChild(mk("span", "", "", g.by === "ind" ? (names[g.sector] || g.sector) + " 안에서 어느 산업에 많나" : "어느 섹터에 많나")); w.appendChild(head);
    if (g.rows.length > 1) { head.appendChild(seg("등락을 볼 기간", XST_KEYS, "xstper", per)); w.appendChild(seg("섹터 순서", XST_GSORT, "xstgs", gs)); }
    if (back) { const b = mk("button", "", "wbtn", "← 모든 섹터로 넓히기"); b.dataset.xstwide = "1"; w.appendChild(b); }
    const full = g.rows.every(r => r.n === r.of);
    g.rows.slice(0, gall ? g.rows.length : XST_GSHOW).forEach(r => {
      const t = xstGName(g, r.id, names), pc = Math.round(r.share * 100), can = g.rows.length > 1 && !(g.by === "ind" && !r.id), b = mk(can ? "button" : "div", "", "xstg"), a = mk("span", "", "", t);
      if (can) { b.dataset.xstg = r.id; b.dataset.xstgby = g.by; b.setAttribute("aria-label", t + " " + r.n + "개, 전체 " + r.of + "개의 " + pc + "%, 오름 " + r.q.up + " 내림 " + r.q.down + ", 가운데 값 " + snapPct(r.q.median) + ". 누르면 이것만 보기"); }
      if (!full) { const tr = mk("i"), u = mk("u"); u.style.width = r.share * 100 + "%"; tr.appendChild(u); a.appendChild(tr); }
      const c1 = mk("b", "", "num", r.n + "개"), c2 = mk("b", "", "num", snapPct(r.q.median)); c1.appendChild(mk("small", "", "", full ? "전부" : r.of + "개의 " + pc + "%")); c2.appendChild(mk("small", "", "", "오름 " + r.q.up + " · 내림 " + r.q.down));
      b.append(a, c1, c2); w.appendChild(b);
    });
    if (!gall && g.rows.length > XST_GSHOW) { const b = mk("button", "", "wbtn", "나머지 " + (g.rows.length - XST_GSHOW) + "개 더 보기"); b.dataset.xstgall = "1"; w.appendChild(b); }
    w.appendChild(mk("p", "", "", "오른쪽 값은 " + XST_KEYS.find(([k]) => k === per)[1] + " 등락률의 가운데 값입니다. " + (full ? "" : "막대와 %는 수집된 목록에 있는 그 " + (g.by === "ind" ? "산업" : "섹터") + " 종목 가운데 지금 조건에 든 비율이라, 종목이 적은 곳은 한두 개로도 크게 바뀝니다. ") + (g.rows.length > 1 ? "줄을 누르면 다른 조건은 그대로 두고 그것만 봅니다." : "")));
    return w;
  }
  function paint() {
    const S = X.snapState === "ok" && X.snap ? X.snap : null, ok = !!S && last.length > 1;
    box.hidden = !ok; if (!ok) { sig = ""; return; }
    const R = XST_KEYS.map(([k, t]) => [t, xstStat(last, S.items, k, medianOf)]), d = R[0][1], day = S.as_of.slice(5).replace("-", "/");
    const bases = XST_BASES.filter(([b]) => XST_KEYS.some(([k]) => xstBeat(last, S.items, k, b)));
    if (bases.length && !bases.some(([b]) => b === base)) base = bases[0][0];   // 고른 기준의 값이 없으면 있는 것으로
    const k = JSON.stringify([open, S.as_of, R, per, pick, all, rel, base, bases.length, gs, gall, vp, vall, tp, tall, mby, open ? [mineSyms(), owns(S)] : 0, X.sector, X.ind, last.map(x => x.sym).sort().join()]); if (k === sig) return; sig = k;
    btn.textContent = ""; btn.setAttribute("aria-expanded", String(open));
    btn.append(mk("span", "", "", day + " 하루"), mk("b", "", "", "오름 " + d.up + " · 내림 " + d.down), mk("span", "", "", "가운데 " + snapPct(d.median)), mk("i", "", "", open ? "▴" : "▾"));
    more.hidden = !open; more.textContent = ""; if (!open) return;
    const tb = mk("table"), h = mk("tr"); ["기간", "오름 · 내림", "가운데 값", "가장 높음", "가장 낮음"].forEach(t => { const c = mk("th", "", "", t); c.scope = "col"; h.appendChild(c); }); tb.appendChild(h);
    R.forEach(([t, q]) => { const r = mk("tr"), c = mk("th", "", "", t); c.scope = "row"; r.appendChild(c);
      r.append(cell("td", q.up + " · " + q.down, q.flat ? "그대로 " + q.flat : ""), cell("td", snapPct(q.median)), cell("td", q.hi ? snapPct(q.hi.v) : "–", q.hi && q.hi.sym), cell("td", q.lo ? snapPct(q.lo.v) : "–", q.lo && q.lo.sym)); tb.appendChild(r); });
    more.appendChild(tb);
    const V = XST_KEYS.map(([kk, t]) => [t, xstBeat(last, S.items, kk, base), kk]).filter(([, q]) => q);
    if (V.length) {
      if (bases.length > 1) {
        const hb = mk("div", "xstBase"), g = mk("div", "", "seg"); g.setAttribute("role", "group"); g.setAttribute("aria-label", "견줄 기준");
        bases.forEach(([b, name]) => { const e = mk("button", "", "", b); e.dataset.xstbase = b; e.title = name; e.setAttribute("aria-label", b + ", " + name); e.setAttribute("aria-pressed", String(b === base)); g.appendChild(e); });
        hb.append(mk("span", "", "", "견줄 기준"), g); more.appendChild(hb);
      }
      const t2 = mk("table", "xstSpy"), h2 = mk("tr"); t2.style.marginTop = bases.length > 1 ? "4px" : "12px";
      [base + " 와 견주면", base, "더 오름 · 덜 내림", "덜 오름 · 더 내림"].forEach(t => { const c = mk("th", "", "", t); c.scope = "col"; h2.appendChild(c); }); t2.appendChild(h2);
      V.forEach(([t, q, kk]) => { const r = mk("tr"), c = mk("th", "", "", t); c.scope = "row"; r.appendChild(c);
        r.append(cell("td", snapPct(S.items[base][kk])), cell("td", q.up + "개", Math.round(q.up / q.n * 100) + "%"), cell("td", q.down + "개", q.same ? "같음 " + q.same : "")); t2.appendChild(r); });
      more.appendChild(t2);
    }
    more.appendChild(dist(S)); const mm = mines(S); if (mm) more.appendChild(mm); const vv = vols(S); if (vv) more.appendChild(vv); const tt = turns(S); if (tt) more.appendChild(tt); const pp = pulls(S); if (pp) more.appendChild(pp); const gg = groups(S); if (gg) more.appendChild(gg);
    const miss = R.filter(([, q]) => q.miss).map(([t, q]) => t + " " + q.miss + "개");
    more.appendChild(mk("p", "", "", (V.length ? XST_BASES.find(([b]) => b === base)[2] + ", 견줄 때 " + base + " 자신은 세지 않습니다. " : "")
      + S.as_of + " 종가 기준, 실시간 아님. 찾은 종목 " + last.length + "개를 크기와 상관없이 하나씩 셌습니다." + (miss.length ? " 값이 없어 뺀 종목: " + miss.join(" · ") + "." : "") + (d.check ? " 큰 변동이라 확인 중인 " + d.check + "개는 뺐습니다." : "")
      + " 지난 등락을 센 것이며 앞으로의 방향을 뜻하지 않습니다."));
  }
  const safe = () => { try { paint(); } catch (e) { box.hidden = true; } };
  let was = "";
  xstPaint = list => { last = Array.isArray(list) ? list : []; const k = last.map(x => x.sym).sort().join(); if (k !== was) { was = k; pick = vp = tp = -1; all = gall = vall = tall = false; } safe(); };   // 찾은 종목이 바뀌면 펼친 칸을 닫는다
  document.addEventListener("books-ready", safe);   // 목록 밖 내 종목은 저장 일봉이 있어야 셀 수 있다
  btn.addEventListener("click", () => { open = !open; safe(); });
  more.addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b) return; const D = b.dataset; let back = "";
    if (D.xstsym) { openChart(D.xstsym); return; }
    if (D.xstg != null || D.xstwide) {   // 섹터 · 산업으로 좁히기 / 넓히기: 다른 조건은 건드리지 않는다
      if (D.xstwide) { X.sector = X.ind = "all"; if (/^etf/.test(X.idx)) X.idx = "all"; }
      else if (D.xstgby === "ind") { const x = last.find(v => v.industry === D.xstg); X.sector = x ? x.sector : X.sector; X.ind = D.xstg; }
      else if (D.xstg === "etf") X.idx = "etf"; else { X.sector = D.xstg; X.ind = "all"; }
      X.shown = EXPLORE_PAGE; X.msg = ""; fillSectorPick(); paintExplore();
      const w = document.getElementById("xstSec"), f = w && w.querySelector("button"); if (w) w.scrollIntoView({ block: "nearest" }); if (f) f.focus({ preventScroll: true }); return;
    }
    const sec = b.closest("#xstSec,#xstPullBox,#xstMineBox");
    if (D.xstgs) { gs = D.xstgs; back = '[data-xstgs="' + gs + '"]'; }
    else if (D.xstmby) { mby = D.xstmby; back = '[data-xstmby="' + mby + '"]'; }
    else if (D.xstgall) { gall = true; back = "#xstSec .xstg"; }
    else if (D.xstper) { per = D.xstper; pick = -1; all = false; back = '[data-xstper="' + per + '"]'; }
    else if (D.xstbase) { base = D.xstbase; pick = -1; all = false; back = '[data-xstbase="' + base + '"]'; }
    else if (D.xstrel) { rel = D.xstrel === "1"; pick = -1; all = false; back = '[data-xstrel="' + D.xstrel + '"]'; }
    else if (D.xstbin) { const i = +D.xstbin; pick = pick === i ? -1 : i; all = false; back = '[data-xstbin="' + i + '"]'; }
    else if (D.xstvol) { const i = +D.xstvol; vp = vp === i ? -1 : i; vall = false; back = '[data-xstvol="' + i + '"]'; }
    else if (D.xstvall) { vall = true; back = '[data-xstvol="' + vp + '"]'; }
    else if (D.xstturn) { const i = +D.xstturn; tp = tp === i ? -1 : i; tall = false; back = '[data-xstturn="' + i + '"]'; }
    else if (D.xsttall) { tall = true; back = '[data-xstturn="' + tp + '"]'; }
    else if (D.xstall) { all = true; back = '[data-xstbin="' + pick + '"]'; } else return;
    safe(); const f = (sec && more.querySelector("#" + sec.id + " " + back)) || more.querySelector(back); if (f) f.focus({ preventScroll: true });
  });
})();
