// mktmap.js — 시장 탐색 탭 "섹터 비교" 보기 맨 위 "시장 지도" 칸 (2026-12-23 개발 작업, 로드맵 S).
// 수집된 주식(S&P 500 + 나스닥 100)을 섹터별로 묶어 한 장의 지도로 그린다. 칸 크기 = 회사 시가총액, 칸 색 = 고른 기간의 등락(초록 오름 · 빨강 내림).
// 기간은 하루(전일 종가 대비) · 5거래일 · 21거래일. 섹터를 누르면 그 섹터만 크게 보고, 칸을 누르면 그 종목의 값이 아래에 나온다.
// 지도 아래에는 같은 내용을 숫자로 센 표(섹터마다 오른 회사 · 내린 회사 수와 시가총액 가중 등락)를 둔다 — 색을 못 보아도 읽을 수 있게.
//   크기: data/universe.json 의 cap_b(시가총액, 그 파일의 기준일). 색: data/market_snapshot.json 의 chg · r5 · r21(그 파일의 기준일 종가 기준).
//   주식 종류가 둘인 회사(GOOGL·GOOG)는 sectors.js 와 같이 한 번만(시가총액 큰 줄) 그린다. 40% 넘게 움직여 확인 중(check)인 종목·값 없는 종목은 회색 "값 없음"이며 수에 넣지 않는다.
// 저장된 지난 값을 그림으로 옮긴 것일 뿐이다 — 방향·확률·예측·점수·순위·매수·매도 판단을 만들지 않는다. 칸 순서는 시가총액 큰 순(배치 규칙)이며 순위가 아니다.
// 커넥터·db 를 부르지 않는다. 고른 기간·접힘만 이 기기에 남는다(localStorage "mkt-map-v1"). 글자는 textContent 로만 넣는다.
// company.js 다음에 불러온다(explore.js 의 X·stocksOf·capText·sectorName·exploreShow, sectors.js 의 paintSectors, company.js 의 openCompany 를 쓴다).
// 2026-12-23 01:30 회차: 내 관심종목 칸에 노란 테두리 + 지도 아래 "내 관심종목은 어디에" 표(종목 등락 · 그 섹터 가중 등락 · 차이 %p). 관심종목은 watch.js 의 watchItems 로 읽기만 한다(쓰지 않음).
// 2026-12-23 02:00 회차: "섹터별 지도 · 테마별 지도" 고르기. 테마별 = data/themes.json 의 산업 이름 묶음(sectors.js 의 THEME.list — 읽기만 한다)으로 같은 지도를 다시 묶는다. 테마에 들지 않은 종목은 맨 끝 한 묶음.
// 2026-12-23 02:10 회차: 색으로 볼 것에 "거래량"을 더함 — 칸 색 = 그날 거래량 ÷ 직전 20거래일 평균 거래량(시세 요약의 vr). 오름·내림(초록·빨강)과 헷갈리지 않게 파란색 한 가지로 그리고, 묶음마다 평소보다 많은·적은 회사 수와 가운데 값을 센다(mkmVolBuild).
// mkmThemeIndex·mkmFirms·mkmSquarify·mkmTone·mkmColor·mkmBuild·mkmLayout·mkmLabel·mkmClean·mkmWatch·mkmVolTone·mkmVolColor·mkmMid·mkmVolBuild 는 node 로 테스트할 수 있다.
// MKM_KEYS = [시세 요약 필드, 이름, 색이 가장 짙어지는 등락 폭(%) — 그림 눈금일 뿐 신호 기준값이 아니다]
const MKM_KEYS = [["chg", "하루", 4], ["r5", "5거래일", 8], ["r21", "21거래일", 12]], MKM_STORE = "mkt-map-v1", MKM_HEAD = 15, MKM_BYS = [["sector", "섹터별 지도", "섹터"], ["theme", "테마별 지도", "테마"]];
// MKM_VOL = [시세 요약 필드, 이름, 색이 가장 짙어지는 배수 — 그림 눈금일 뿐 신호 기준값이 아니다]. MKM_VOL_HI = "평소의 N배 이상"으로 따로 세는 배수(차트의 거래량 노란 점과 같은 2배 — 수만 센다)
const MKM_VOL = ["vr", "거래량", 3], MKM_VOL_HI = 2, MKM_VRGB = { hi: [38, 108, 214], low: [22, 32, 50] };
const MKM_RGB = { up: [20, 132, 92], down: [196, 62, 68], zero: [44, 62, 90], none: [30, 44, 66] }, MKM_WATCH = "#F2B84B";
// 회사명이 같은 줄은 시가총액이 가장 큰 한 줄만(sectors.js uniqueCompanies 와 같은 규칙). 시가총액이 0 이하·없음이면 뺀다
function mkmFirms(items) {
  const best = {}, order = [];
  (Array.isArray(items) ? items : []).forEach(x => {
    if (!x || typeof x.sym !== "string" || !(x.cap_b > 0)) return;
    const k = x.name || x.sym, cur = best[k]; if (!cur) order.push(k);
    if (!cur || x.cap_b > cur.cap_b) best[k] = x;
  });
  return order.map(k => best[k]);
}
// 값 목록 → 넓이가 값에 비례하는 사각형 목록(같은 순서, 값이 0 이하면 null). 큰 값부터 짧은 변을 따라 줄을 채우며 정사각형에 가깝게 놓는다(squarified treemap).
function mkmSquarify(vals, x, y, w, h) {
  const out = vals.map(() => null);
  const idx = vals.map((v, i) => i).filter(i => vals[i] > 0 && isFinite(vals[i])).sort((a, b) => vals[b] - vals[a] || a - b);
  const total = idx.reduce((s, i) => s + vals[i], 0); if (!(total > 0) || !(w > 0) || !(h > 0)) return out;
  const k = w * h / total; let i = 0;
  while (i < idx.length) {
    const side = Math.min(w, h), first = vals[idx[i]] * k; let sum = 0, worst = Infinity, n = 0;
    for (let j = i; j < idx.length; j++) {
      const a = vals[idx[j]] * k, s = sum + a, wv = Math.max(side * side * first / (s * s), s * s / (side * side * a));
      if (n && wv > worst) break;
      sum = s; worst = wv; n++;
    }
    const t = i + n >= idx.length ? Math.max(w >= h ? w : h, 0) : sum / side; let off = 0;   // 마지막 줄은 남은 자리를 모두 쓴다(소수 오차로 틈이 남지 않게)
    for (let j = i; j < i + n; j++) {
      const len = vals[idx[j]] * k / (sum / side);
      out[idx[j]] = w >= h ? { x, y: y + off, w: t, h: len } : { x: x + off, y, w: len, h: t }; off += len;
    }
    if (w >= h) { x += t; w -= t; } else { y += t; h -= t; }
    i += n;
  }
  return out;
}
// 등락(%) → −1 ~ +1 (cap % 에서 가장 짙다). 값이 없으면 null
function mkmTone(v, cap) { return v == null || !isFinite(v) || !(cap > 0) ? null : Math.max(-1, Math.min(1, v / cap)); }
// −1 ~ +1 → "rgb(r,g,b)". 0 은 남회색, null 은 더 어두운 회색
function mkmColor(t) {
  if (t == null) return "rgb(" + MKM_RGB.none.join(",") + ")";
  const to = t > 0 ? MKM_RGB.up : MKM_RGB.down, a = Math.pow(Math.abs(t), 0.7);
  return "rgb(" + MKM_RGB.zero.map((c, i) => Math.round(c + (to[i] - c) * a)).join(",") + ")";
}
// 거래량 배수 → −1 ~ +1. 1배(평소와 같음) = 0, cap 배 이상 = +1, 0배 = −1. 값이 없거나 음수면 null
function mkmVolTone(v, cap) { return v == null || !isFinite(v) || v < 0 || !(cap > 1) ? null : v >= 1 ? Math.min(1, (v - 1) / (cap - 1)) : v - 1; }
// −1 ~ +1 → "rgb(r,g,b)". 0 은 남회색, 위로는 파랑, 아래로는 더 어두운 남색, null 은 mkmColor 의 값 없음 색
function mkmVolColor(t) {
  if (t == null) return "rgb(" + MKM_RGB.none.join(",") + ")";
  const to = t > 0 ? MKM_VRGB.hi : MKM_VRGB.low, a = Math.pow(Math.abs(t), 0.7);
  return "rgb(" + MKM_RGB.zero.map((c, i) => Math.round(c + (to[i] - c) * a)).join(",") + ")";
}
// 수 목록의 가운데 값(짝수 개면 가운데 둘의 평균). 비었으면 null. 넣은 목록은 건드리지 않는다
function mkmMid(a) { const s = (Array.isArray(a) ? a : []).filter(v => v != null && isFinite(v)).slice().sort((x, y) => x - y), n = s.length; return n ? (n % 2 ? s[n >> 1] : (s[n / 2 - 1] + s[n / 2]) / 2) : null; }
// 주식 목록 + 시세 요약 → 거래량 배수(vr) 묶음. mkmBuild 와 같은 묶는 법·같은 순서(themes 를 주면 테마). 확인 중(check)·값 없음·음수는 값 없음(miss)
// { key:"vr", by, n, cap, hi(MKM_VOL_HI 배 이상), over(1배 초과), under(1배 미만), same(딱 1배), miss, med(회사 배수의 가운데 값 — 시가총액 무게 없음), groups:[{id, cap, n, hi, over, under, same, miss, med, wavg(= med, mkmWatch 가 읽는 자리), items:[{sym, name, cap, v|null, ind}]}] }
function mkmVolBuild(stocks, snapItems, themes) {
  const by = {}, order = [], tOf = mkmThemeIndex(themes), allv = [];
  mkmFirms(stocks).forEach(x => {
    const id = tOf ? (typeof x.industry === "string" && Object.prototype.hasOwnProperty.call(tOf, x.industry) ? tOf[x.industry] : "none") : (x.sector || "none"), r = snapItems ? snapItems[x.sym] : null, raw = r && !r.check ? r[MKM_VOL[0]] : null, v = raw == null || !isFinite(raw) || +raw < 0 ? null : +raw;
    if (!by[id]) { by[id] = { id, cap: 0, n: 0, hi: 0, over: 0, under: 0, same: 0, miss: 0, _v: [], items: [] }; order.push(id); }
    const g = by[id]; g.cap += x.cap_b; g.n++; g.items.push({ sym: x.sym, name: x.name || "", cap: x.cap_b, v, ind: x.industry || "" });
    if (v == null) g.miss++; else { if (v >= MKM_VOL_HI) g.hi++; if (v > 1) g.over++; else if (v < 1) g.under++; else g.same++; g._v.push(v); allv.push(v); }
  });
  const groups = order.map(id => by[id]), all = { key: MKM_VOL[0], by: tOf ? "theme" : "sector", n: 0, cap: 0, hi: 0, over: 0, under: 0, same: 0, miss: 0, med: mkmMid(allv), groups };
  groups.forEach(g => { g.items.sort((a, b) => b.cap - a.cap || (a.sym < b.sym ? -1 : 1)); g.med = mkmMid(g._v); g.wavg = g.med; delete g._v;
    ["n", "cap", "hi", "over", "under", "same", "miss"].forEach(f => { all[f] += g[f]; }); });
  groups.sort((a, b) => (a.id === "none") - (b.id === "none") || b.cap - a.cap || (a.id < b.id ? -1 : 1));
  return all;
}
// 테마 목록([{id, name, industries:[산업 이름]}]) → {산업 이름: 테마 id}. 같은 산업이 두 테마에 있으면 앞 테마. 쓸 수 있는 줄이 없으면 null
function mkmThemeIndex(themes) {
  if (!Array.isArray(themes)) return null; const map = {}; let n = 0;
  themes.forEach(t => { if (!t || typeof t.id !== "string" || !t.id || t.id === "none" || !Array.isArray(t.industries)) return;
    t.industries.forEach(k => { if (typeof k === "string" && k && !Object.prototype.hasOwnProperty.call(map, k)) { map[k] = t.id; n++; } }); });
  return n ? map : null;
}
// 주식 목록 + 시세 요약 → 섹터 묶음(themes 를 주면 테마 묶음 — 산업 이름이 어느 테마에도 없으면 "none"). key = "chg" | "r5" | "r21". 결과의 by = "sector" | "theme"
// { key, n(회사 수), cap, up, down, flat, miss, wavg(시가총액 가중 등락 %, 값 있는 회사만), groups:[{id, cap, n, up, down, flat, miss, wavg, items:[{sym, name, cap, v|null, ind}] 시가총액 큰 순}] 시가총액 합 큰 순("none" 은 맨 끝) }
function mkmBuild(stocks, snapItems, key, themes) {
  const by = {}, order = [], tOf = mkmThemeIndex(themes);
  mkmFirms(stocks).forEach(x => {
    const id = tOf ? (typeof x.industry === "string" && Object.prototype.hasOwnProperty.call(tOf, x.industry) ? tOf[x.industry] : "none") : (x.sector || "none"), r = snapItems ? snapItems[x.sym] : null, raw = r && !r.check ? r[key] : null, v = raw == null || !isFinite(raw) ? null : +raw;
    if (!by[id]) { by[id] = { id, cap: 0, n: 0, up: 0, down: 0, flat: 0, miss: 0, _w: 0, _wv: 0, items: [] }; order.push(id); }
    const g = by[id]; g.cap += x.cap_b; g.n++; g.items.push({ sym: x.sym, name: x.name || "", cap: x.cap_b, v, ind: x.industry || "" });
    if (v == null) g.miss++; else { if (v > 0) g.up++; else if (v < 0) g.down++; else g.flat++; g._w += x.cap_b; g._wv += x.cap_b * v; }
  });
  const groups = order.map(id => by[id]), all = { key, by: tOf ? "theme" : "sector", n: 0, cap: 0, up: 0, down: 0, flat: 0, miss: 0, wavg: null, groups }; let W = 0, WV = 0;
  groups.forEach(g => { g.items.sort((a, b) => b.cap - a.cap || (a.sym < b.sym ? -1 : 1)); g.wavg = g._w > 0 ? g._wv / g._w : null; W += g._w; WV += g._wv;
    ["n", "cap", "up", "down", "flat", "miss"].forEach(f => { all[f] += g[f]; }); delete g._w; delete g._wv; });
  all.wavg = W > 0 ? WV / W : null;
  groups.sort((a, b) => (a.id === "none") - (b.id === "none") || b.cap - a.cap || (a.id < b.id ? -1 : 1));
  return all;
}
// 묶음 → 그릴 사각형. focus 가 섹터 코드면 그 섹터만 W×H 에 가득, 아니면 섹터 사각형 안에 종목 칸(섹터가 충분히 크면 위에 이름 띠 MKM_HEAD px)
// { sectors:[{id, x, y, w, h, head(이름 띠 높이)}], tiles:[{sym, sec, x, y, w, h, v, cap}] }
function mkmLayout(build, W, H, focus) {
  const out = { sectors: [], tiles: [] }; if (!build || !(W > 0) || !(H > 0)) return out;
  const put = (g, x, y, w, h) => { mkmSquarify(g.items.map(t => t.cap), x, y, w, h).forEach((r, i) => { if (r) out.tiles.push({ sym: g.items[i].sym, sec: g.id, x: r.x, y: r.y, w: r.w, h: r.h, v: g.items[i].v, cap: g.items[i].cap }); }); };
  const one = focus ? build.groups.find(g => g.id === focus) : null;
  if (one) { out.sectors.push({ id: one.id, x: 0, y: 0, w: W, h: H, head: 0 }); put(one, 0, 0, W, H); return out; }
  mkmSquarify(build.groups.map(g => g.cap), 0, 0, W, H).forEach((r, i) => { if (!r) return; const g = build.groups[i], head = r.w >= 46 && r.h >= 44 ? MKM_HEAD : 0;
    out.sectors.push({ id: g.id, x: r.x, y: r.y, w: r.w, h: r.h, head }); put(g, r.x, r.y + head, r.w, r.h - head); });
  return out;
}
// 칸 크기 → 칸 안에 적을 것: "both"(티커 + 등락) | "sym"(티커만) | ""(안 적음)
function mkmLabel(w, h) { return w >= 40 && h >= 30 ? "both" : w >= 27 && h >= 13 ? "sym" : ""; }
// 관심종목 티커 목록 → 지도 위 자리. stocks = 주식 목록(mkmBuild 에 넣은 것), build = mkmBuild 결과
// { rows:[{sym, tile(지도에 그려진 칸의 티커 — 주식 종류가 둘인 회사는 다를 수 있다), sec, v(칸의 등락 %|null), secW(그 섹터 가중 등락 %|null), diff(v − secW, %p|null), cap, share(섹터 시가총액 가운데 몫 %), n(섹터 회사 수)}] 넣은 순서 그대로,
//   out:[지도에 없는 티커 — ETF·수집 목록 밖·시가총액 없음] }. 같은 티커가 두 번 오면 한 번만. 순위·점수는 만들지 않는다
function mkmWatch(stocks, build, syms) {
  const res = { rows: [], out: [] }; if (!build || !Array.isArray(build.groups)) return res;
  const kept = {}, alias = {}, at = {}, seen = {};
  mkmFirms(stocks).forEach(x => { kept[x.name || x.sym] = x.sym; });
  (Array.isArray(stocks) ? stocks : []).forEach(x => { if (x && typeof x.sym === "string" && x.cap_b > 0 && kept[x.name || x.sym]) alias[x.sym] = kept[x.name || x.sym]; });
  build.groups.forEach(g => g.items.forEach(t => { at[t.sym] = { g, t }; }));
  (Array.isArray(syms) ? syms : []).forEach(s => {
    if (typeof s !== "string" || seen[s]) return; seen[s] = 1;
    const hit = alias[s] ? at[alias[s]] : null; if (!hit) { res.out.push(s); return; }
    const g = hit.g, t = hit.t;
    res.rows.push({ sym: s, tile: t.sym, sec: g.id, v: t.v, secW: g.wavg, diff: t.v == null || g.wavg == null ? null : t.v - g.wavg, cap: t.cap, share: g.cap > 0 ? t.cap / g.cap * 100 : null, n: g.n });
  });
  return res;
}
// 저장된 글자 → {key("chg"|"r5"|"r21"|"vr"), open, by}. 못 읽으면 처음 값(하루, 펼침, 섹터별)
function mkmClean(text) {
  const out = { key: "chg", open: true, by: "sector" }; let j = null; try { j = JSON.parse(text); } catch (e) { return out; }
  if (!j || typeof j !== "object") return out;
  if (MKM_KEYS.some(k => k[0] === j.key) || j.key === MKM_VOL[0]) out.key = j.key; if (j.open === false) out.open = false; if (j.by === "theme") out.by = "theme";
  return out;
}
if (typeof module !== "undefined") module.exports = { MKM_KEYS, MKM_HEAD, mkmFirms, mkmSquarify, mkmTone, mkmColor, mkmBuild, mkmLayout, mkmLabel, mkmClean, mkmWatch, MKM_WATCH, MKM_BYS, mkmThemeIndex, MKM_VOL, MKM_VOL_HI, mkmVolTone, mkmVolColor, mkmMid, mkmVolBuild };

if (typeof document !== "undefined" && typeof window !== "undefined") (function () {
  const NS = "http://www.w3.org/2000/svg", $id = id => document.getElementById(id);
  let S = { key: "chg", open: true, by: "sector" }; try { S = mkmClean(localStorage.getItem(MKM_STORE)); } catch (e) { /* 저장소를 못 쓰면 처음 값으로 */ }
  const save = () => { try { localStorage.setItem(MKM_STORE, JSON.stringify({ key: S.key, open: S.open, by: S.by })); } catch (e) { /* 기억만 못 함 */ } };
  let focus = "", pick = "", lastW = 0, wrows = [];
  // 관심종목 티커(읽기만). 아직 못 읽었으면 기본 목록(order), 그것도 없으면 빈 목록
  const watchSyms = () => { try { if (typeof watchItems === "function" && typeof W !== "undefined" && typeof order !== "undefined") return watchItems(order, W.docs).map(x => x.sym); } catch (e) { /* 아래 기본 목록으로 */ }
    try { return typeof order !== "undefined" && Array.isArray(order) ? order.slice() : []; } catch (e) { return []; } };
  const pp = v => (v == null || !isFinite(v) ? "–" : Math.abs(v) < 0.05 ? "같음" : (v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(1) + "%p");
  const add = (to, tag, text, c) => { const x = document.createElement(tag); if (c) x.className = c; if (text != null) x.textContent = text; to.appendChild(x); return x; };
  const svg = (to, tag, at) => { const x = document.createElementNS(NS, tag); Object.keys(at || {}).forEach(k => x.setAttribute(k, at[k])); if (to) to.appendChild(x); return x; };
  const pct = (v, d) => (v == null || !isFinite(v) ? "–" : (Math.abs(v) < (d === 2 ? 0.005 : 0.05) ? "" : v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(d == null ? 1 : d) + "%");
  const tone = v => (v == null || Math.abs(v) < 0.005 ? "" : v > 0 ? "up" : "down");
  const md = d => +d.slice(5, 7) + "/" + +d.slice(8, 10), sectorNm = id => (id === "none" ? "분류 미확인" : (typeof sectorName === "function" && sectorName(id)) || id);
  // 테마 묶음(sectors.js 의 THEME — 읽기만). 테마별을 골랐고 묶음 정의를 읽었을 때만 테마로 묶는다. 아니면 섹터별 그대로
  const themeState = () => { try { return typeof THEME !== "undefined" && THEME ? THEME.state : "none"; } catch (e) { return "none"; } };
  const themeList = () => { try { return S.by === "theme" && themeState() === "ok" && Array.isArray(THEME.list) && mkmThemeIndex(THEME.list) ? THEME.list : null; } catch (e) { return null; } };
  const themeNm = (id, list) => { if (id === "none") return "테마에 들지 않은 종목"; const t = list.find(x => x.id === id); return t && typeof t.name === "string" && t.name ? t.name : id; };
  let secName = sectorNm, word = "섹터";
  const keyOf = () => (S.key === MKM_VOL[0] ? MKM_VOL : MKM_KEYS.find(k => k[0] === S.key) || MKM_KEYS[0]), isVol = () => S.key === MKM_VOL[0];
  // 거래량 배수 글자: 칸 안(소수 한 자리) · 표(소수 두 자리) · 차이
  const x1 = v => (v == null || !isFinite(v) ? "–" : (v >= 9.95 ? v.toFixed(0) : v.toFixed(1)) + "배"), x2 = v => (v == null || !isFinite(v) ? "–" : v.toFixed(2) + "배");
  const xd = v => (v == null || !isFinite(v) ? "–" : Math.abs(v) < 0.005 ? "같음" : (v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(2) + "배"), shares = v => Math.round(v).toLocaleString("en-US") + "주";

  function make(pane) {
    const st = document.createElement("style"), B = "#mktMap";
    st.textContent = B + "{background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:12px 14px;display:flex;flex-direction:column;gap:8px;font-size:13px;min-width:0}"
      + B + " p{margin:0;color:var(--soft)}" + B + " .mkmtop{display:flex;align-items:center;justify-content:space-between;gap:10px}" + B + " .mkmtop b{font-size:16px;font-weight:600}"
      + B + " .mkmtop small{display:block;font-size:12px;font-weight:400;color:var(--muted)}" + B + " .mkmtop .wbtn{flex:0 0 auto}"
      + B + " .mkmbig{font-size:15px;color:var(--ink);font-weight:500}" + B + " .seg{align-self:flex-start;background:var(--bg);flex-wrap:wrap}" + B + " .seg button{min-height:40px;padding:6px 14px}"
      + B + " .mkmnav{display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px}" + B + " .mkmnav b{font-size:14px;font-weight:600;color:var(--ink)}"
      + B + " svg{display:block;width:100%;height:auto;border-radius:8px;background:var(--bg);touch-action:manipulation;-webkit-tap-highlight-color:transparent;cursor:pointer}"
      + B + " svg text{font-family:var(--num);fill:#fff;pointer-events:none}" + B + " svg text.mkmsec{font-family:var(--body);font-weight:600;fill:var(--soft)}" + B + " svg text.mkmdim{fill:var(--muted)}"
      + B + " .mkmpick{background:var(--bg);border-radius:10px;padding:10px 12px;display:flex;flex-direction:column;gap:6px}" + B + " .mkmpick b{font-size:15px;font-weight:600;color:var(--ink)}"
      + B + " .mkmpick .mkmacts{display:flex;flex-wrap:wrap;gap:8px}" + B + " .mkmleg{display:flex;align-items:center;gap:8px;font-size:11.5px;color:var(--muted)}"
      + B + " .mkmleg i{flex:1 1 auto;height:8px;border-radius:4px;max-width:220px}" + B + " .mkmh{font-size:13px;color:var(--ink);font-weight:600;margin-top:4px}"
      + B + " table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:12.5px}" + B + " th," + B + " td{padding:0;text-align:right;border-bottom:1px solid var(--line);font-weight:500;vertical-align:middle}"
      + B + " thead th{padding:7px 2px;font-size:11.5px;color:var(--soft)}" + B + " th:first-child{text-align:left;width:34%}" + B + " td{padding:8px 2px}" + B + " td small{display:block;font-family:var(--body);font-size:10.5px;color:var(--muted)}"
      + B + " tbody th button{width:100%;min-height:40px;padding:6px 2px;text-align:left;font-size:12.5px;font-weight:600;color:var(--ink);text-decoration:underline;text-decoration-color:var(--line);text-underline-offset:3px;overflow-wrap:anywhere}"
      + B + " tr[data-on] th button{color:var(--ma20)}" + B + " .mkmbar{display:flex;height:8px;border-radius:4px;overflow:hidden;background:var(--bg);margin-bottom:3px}"
      + B + " .mkmbar i{display:block;height:100%}" + B + " .mkmbar i.up{background:var(--up)}" + B + " .mkmbar i.down{background:var(--down)}" + B + " .mkmbar i.flat{background:var(--muted)}"
      + B + " table.mkmwt th:first-child{width:28%}" + B + " table.mkmwt th small{display:block;font-size:10.5px;font-weight:400;color:var(--muted);overflow-wrap:anywhere}" + B + " .mkmleg b{flex:0 0 auto;width:12px;height:12px;border:2px solid " + MKM_WATCH + ";border-radius:2px;margin-left:6px}"
      + B + " .mkmbar i.hi{background:#4C8DF0}" + B + " .mkmbar i.lo{background:#3A4B66}" + B + " p.mkmwarn{color:var(--ma5)}" + B + " .mkmfoot{font-size:12px;color:var(--muted)}" + B + ".mkmshut>*:not(.mkmtop):not(.mkmbig){display:none}";
    document.head.appendChild(st);
    const box = document.createElement("section"); box.id = "mktMap"; box.setAttribute("aria-label", "시장 지도");
    box.addEventListener("click", e => {
      const b = e.target.closest ? e.target.closest("[data-mkm]") : null;
      if (b) { const [k, v] = b.dataset.mkm.split(":");
        if (k === "fold") { S.open = !S.open; save(); }
        else if (k === "key") { S.key = v; save(); }
        else if (k === "by") { if (S.by === v) return; S.by = v === "theme" ? "theme" : "sector"; focus = ""; pick = ""; save(); }
        else if (k === "tlist") { const tl = themeList(), th = tl ? tl.find(x => x.id === v) : null; if (th && typeof exploreShowTheme === "function") exploreShowTheme(th); return; }
        else if (k === "sec") { focus = v; pick = ""; }
        else if (k === "all") { focus = ""; pick = ""; }
        else if (k === "w") { const r = wrows.find(x => x.sym === v); if (!r) return; focus = r.sec; pick = r.tile; }
        else if (k === "co") { if (typeof openCompany === "function") openCompany(v); return; }
        else if (k === "list") { if (typeof exploreShow === "function") exploreShow(v, "all"); return; }
        paint(true); if (k === "sec" || k === "w") { const s = box.querySelector("svg"); if (s && s.getBoundingClientRect().top < 0) s.scrollIntoView({ block: "start" }); }
        return; }
      const t = e.target.closest ? e.target.closest("[data-tile]") : null; if (!t) return;
      if (!focus) { focus = t.dataset.sec; pick = ""; } else pick = pick === t.dataset.tile ? "" : t.dataset.tile;
      paint(true);
    });
    pane.insertBefore(box, pane.firstChild);
    return box;
  }

  function draw(box, B, W, mine) {
    const H = Math.round(W >= 640 ? W * 0.6 : Math.max(320, Math.min(520, W * 1.2))), L = mkmLayout(B, W, H, focus), cap = keyOf()[2], vol = isVol(), fillOf = v => (vol ? mkmVolColor(mkmVolTone(v, cap)) : mkmColor(mkmTone(v, cap)));
    const s = svg(box, "svg", { viewBox: "0 0 " + W + " " + H, role: "img" });
    s.setAttribute("aria-label", (focus ? secName(focus) + " " + word + " " : word + "별 ") + "시장 지도. 칸 크기는 시가총액, 색은 " + (vol ? "거래량 배수(그날 거래량 ÷ 평소 거래량)" : keyOf()[1] + " 등락") + ". 같은 내용이 아래 표에 숫자로 있습니다.");
    const isMine = t => !!(mine && mine[t.sym]);
    L.tiles.filter(t => !isMine(t)).concat(L.tiles.filter(isMine)).forEach(t => {
      const g = svg(s, "g", { "data-tile": t.sym, "data-sec": t.sec }), on = pick === t.sym, my = isMine(t); if (my) g.setAttribute("data-mine", "1");
      // 내 관심종목 칸은 노란 테두리(칸 안쪽으로 1px 들여 그려 이웃 칸·섹터 띠에 덮이지 않게), 누른 칸은 흰 테두리
      if (my && !on) { const sw = Math.max(1, Math.min(2, t.w / 5, t.h / 5)), wd = Math.max(0, t.w - sw), ht = Math.max(0, t.h - sw);
        svg(g, "rect", { x: (t.x + sw / 2).toFixed(2), y: (t.y + sw / 2).toFixed(2), width: wd.toFixed(2), height: ht.toFixed(2), fill: fillOf(t.v), stroke: MKM_WATCH, "stroke-width": sw.toFixed(2) }); }
      else svg(g, "rect", { x: t.x.toFixed(2), y: t.y.toFixed(2), width: Math.max(0, t.w).toFixed(2), height: Math.max(0, t.h).toFixed(2), fill: fillOf(t.v), stroke: on ? "#fff" : "#0E1A2B", "stroke-width": on ? 2 : Math.min(1, t.w / 6, t.h / 6).toFixed(2) });
      const lab = mkmLabel(t.w, t.h); if (!lab) return;
      const fs = Math.max(8.5, Math.min(focus ? 15 : 13, t.w / (t.sym.length * 0.72 + 0.6), t.h * 0.62)), cx = (t.x + t.w / 2).toFixed(1), cy = t.y + t.h / 2;
      const a = svg(g, "text", { x: cx, y: (lab === "both" ? cy - 1 : cy + fs * 0.35).toFixed(1), "text-anchor": "middle", "font-size": fs.toFixed(1), "font-weight": 600 }); a.textContent = t.sym; if (t.v == null) a.setAttribute("class", "mkmdim");
      if (lab === "both") { const f2 = Math.max(8, Math.min(11.5, fs * 0.82, t.w / 4.6)), b = svg(g, "text", { x: cx, y: (cy + f2 + 1).toFixed(1), "text-anchor": "middle", "font-size": f2.toFixed(1) }); b.textContent = t.v == null ? "값 없음" : vol ? x1(t.v) : pct(t.v); if (t.v == null) b.setAttribute("class", "mkmdim"); }
    });
    if (!focus) L.sectors.forEach(r => {
      svg(s, "rect", { x: (r.x + 1).toFixed(2), y: (r.y + 1).toFixed(2), width: Math.max(0, r.w - 2).toFixed(2), height: Math.max(0, r.h - 2).toFixed(2), fill: "none", stroke: "#0E1A2B", "stroke-width": 2, "pointer-events": "none" });
      if (!r.head) return;
      svg(s, "rect", { x: (r.x + 1).toFixed(2), y: (r.y + 1).toFixed(2), width: Math.max(0, r.w - 2).toFixed(2), height: r.head, fill: "#0E1A2B", "data-tile": "", "data-sec": r.id });
      const name = secName(r.id), fit = Math.max(1, Math.floor((r.w - 8) / 11.5)), t = svg(s, "text", { x: (r.x + 5).toFixed(1), y: (r.y + 12).toFixed(1), "font-size": 11, class: "mkmsec" }); t.textContent = name.length > fit ? name.slice(0, Math.max(1, fit - 1)) + "…" : name;
    });
  }

  function paint(force) {
    const pane = $id("xSecView"); if (!pane || typeof X === "undefined" || !X.data) return;
    const box = $id("mktMap") || make(pane); if (pane.firstElementChild !== box) pane.insertBefore(box, pane.firstChild);
    const W = Math.floor(box.clientWidth - 28), ok = X.snapState === "ok" && X.snap && X.snap.items, ws = watchSyms();
    if (S.by === "theme" && themeState() === "idle" && typeof loadThemes === "function") { try { loadThemes(); } catch (e) { /* 못 읽으면 섹터별 그대로 */ } }   // 다 읽으면 loadThemes 가 섹터 비교를 다시 그려 이 지도도 다시 그려진다
    const TL = themeList(); secName = TL ? id => themeNm(id, TL) : sectorNm; word = TL ? "테마" : "섹터";
    const sig = [S.key, S.open, focus, pick, W, X.snapState, ok ? X.snap.as_of : "", ws.join(","), S.by, themeState()].join("|");
    if (!force && box.dataset.sig === sig) return;
    box.dataset.sig = sig; lastW = W; wrows = [];
    const stocks = typeof stocksOf === "function" ? stocksOf(X.data.items) : X.data.items;
    box.textContent = ""; box.classList.toggle("mkmshut", !S.open);
    const top = add(box, "div", null, "mkmtop"), title = add(top, "b", "시장 지도"), fold = add(top, "button", S.open ? "접기" : "펼치기", "wbtn"); fold.type = "button"; fold.dataset.mkm = "fold"; fold.setAttribute("aria-expanded", String(S.open));
    const big = add(box, "p", null, "mkmbig");
    if (!ok) { add(title, "small", "칸 크기 = 시가총액 · 칸 색 = 기간 등락"); big.textContent = X.snapState === "failed" ? "시세 요약 파일(data/market_snapshot.json)을 읽지 못해 지도를 그리지 못했습니다" : "시세 요약을 읽는 중…";
      if (X.snapState === "failed") add(box, "p", "잠시 뒤 탭을 다시 열어 주세요. 아래 섹터 비교(시가총액 크기)는 그대로 볼 수 있습니다."); return; }
    const K = keyOf(), vol = isVol(), B = vol ? mkmVolBuild(stocks, X.snap.items, TL) : mkmBuild(stocks, X.snap.items, K[0], TL), asof = X.snap.as_of;
    if (focus && !B.groups.some(g => g.id === focus)) { focus = ""; pick = ""; }
    add(title, "small", md(asof) + " 종가 기준 · 회사 " + B.n + "곳");
    if (vol) { big.appendChild(document.createTextNode("거래량 · 평소의 " + MKM_VOL_HI + "배 이상 " + B.hi + "곳 · 평소보다 많은 회사 " + B.over + " · 적은 회사 " + B.under + " · 가운데 값 ")); add(big, "span", x2(B.med), "num"); }
    else { big.appendChild(document.createTextNode(K[1] + " · 오른 회사 " + B.up + " · 내린 회사 " + B.down + " · 가중 ")); add(big, "span", pct(B.wavg), "num " + tone(B.wavg)); }
    const bys = add(box, "div", null, "seg"); bys.setAttribute("role", "group"); bys.setAttribute("aria-label", "지도를 묶는 법");
    MKM_BYS.forEach(k => { const b = add(bys, "button", k[1]); b.type = "button"; b.dataset.mkm = "by:" + k[0]; b.setAttribute("aria-pressed", String(k[0] === S.by)); });
    if (S.by === "theme" && !TL) add(box, "p", themeState() === "loading" || themeState() === "idle" ? "테마 묶음을 읽는 중… 그동안 섹터별로 보입니다." : "테마 묶음 정의 파일(data/themes.json)을 읽지 못해 섹터별로 보입니다. 잠시 뒤 탭을 다시 열어 주세요.", "mkmwarn").setAttribute("role", "status");
    else if (TL) { const tn = B.groups.filter(g => g.id !== "none").length, lo = B.groups.find(g => g.id === "none");
      add(box, "p", "산업 이름으로 묶은 테마 " + tn + "개" + (lo ? " · 테마에 들지 않은 회사 " + lo.n + "곳은 맨 끝 한 묶음" : "") + ". 이 화면이 정한 묶음이며 공식 분류가 아닙니다."); }
    const seg = add(box, "div", null, "seg"); seg.setAttribute("role", "group"); seg.setAttribute("aria-label", "색으로 볼 것 — 기간 등락 또는 거래량");
    MKM_KEYS.concat([MKM_VOL]).forEach(k => { const b = add(seg, "button", k[1]); b.type = "button"; b.dataset.mkm = "key:" + k[0]; b.setAttribute("aria-pressed", String(k[0] === K[0])); });
    if (vol) add(box, "p", "칸 색 = " + md(asof) + " 거래량 ÷ 그 직전 20거래일 평균 거래량. 파랄수록 평소보다 거래가 많았던 회사이며, 오름·내림과는 다른 값입니다.");
    const G = focus ? B.groups.find(g => g.id === focus) : null, nav = add(box, "div", null, "mkmnav");
    if (G) { const back = add(nav, "button", "← 전체 지도", "wbtn"); back.type = "button"; back.dataset.mkm = "all"; add(nav, "b", secName(G.id));
      if (vol) { const p = add(nav, "span", "회사 " + G.n + "곳 · " + MKM_VOL_HI + "배 이상 " + G.hi + " · 많은 " + G.over + " · 적은 " + G.under + " · 가운데 값 "); add(p, "span", x2(G.med), "num"); }
      else { const p = add(nav, "span", "회사 " + G.n + "곳 · 오른 " + G.up + " · 내린 " + G.down + " · 가중 "); add(p, "span", pct(G.wavg), "num " + tone(G.wavg)); } }
    else add(nav, "span", word + "를 누르면 그 " + word + "만 크게 봅니다.");
    const MW = mkmWatch(stocks, B, ws), mine = {}; wrows = MW.rows; MW.rows.forEach(r => { mine[r.tile] = 1; });
    if (W >= 200) draw(box, B, W, mine);
    if (G) {
      const it = pick ? G.items.find(t => t.sym === pick) : null, pk = add(box, "div", null, "mkmpick"); pk.setAttribute("aria-live", "polite");
      if (!it) add(pk, "p", "칸을 누르면 그 종목의 값이 여기에 나옵니다. 작은 칸은 티커가 적혀 있지 않습니다.");
      else { const r = X.snap.items[it.sym] || {}, hold = !!r.check;
        const h = add(pk, "p"); add(h, "b", it.sym); h.appendChild(document.createTextNode(" " + it.name));
        add(pk, "p", "시가총액 " + (typeof capText === "function" ? capText(it.cap) : it.cap + "B") + (it.ind ? " · " + it.ind : ""));
        const v = add(pk, "p"); if (hold) v.textContent = "전일 대비 40% 넘게 움직여 확인 중인 종목이라 등락을 싣지 않았습니다.";
        else MKM_KEYS.forEach((k, i) => { if (i) v.appendChild(document.createTextNode(" · ")); v.appendChild(document.createTextNode(k[1] + " ")); add(v, "span", pct(r[k[0]], 2), "num " + tone(r[k[0]])); });
        if (isFinite(r.v) && isFinite(r.v20) && r.v20 > 0) { const q = add(pk, "p", "거래량 " + shares(r.v) + " · 직전 20거래일 평균 " + shares(r.v20) + " · 평소의 "); add(q, "span", x2(isFinite(r.vr) ? +r.vr : r.v / r.v20), "num"); }
        if (isFinite(r.c)) add(pk, "p", md(asof) + " 종가 $" + r.c.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + (isFinite(r.pc) ? " · 전일 종가 $" + r.pc.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : ""));
        const ac = add(pk, "div", null, "mkmacts"), co = add(ac, "button", "기업 정보 보기", "wbtn on"); co.type = "button"; co.dataset.mkm = "co:" + it.sym; }
      if (!TL || G.id !== "none") { const ls = add(box, "button", secName(G.id) + " 종목을 목록에서 보기", "wbtn"); ls.type = "button"; ls.dataset.mkm = (TL ? "tlist:" : "list:") + G.id; ls.style.alignSelf = "flex-start"; }
    }
    const leg = add(box, "div", null, "mkmleg"); leg.setAttribute("aria-hidden", "true"); add(leg, "span", vol ? "평소보다 적음" : "\u2212" + K[2] + "% 이하");
    add(leg, "i").style.background = "linear-gradient(90deg," + [-1, -0.5, 0, 0.5, 1].map(t => (vol ? mkmVolColor(t) : mkmColor(t))).join(",") + ")"; add(leg, "span", vol ? "평소의 " + K[2] + "배 이상" : "+" + K[2] + "% 이상");
    if (MW.rows.length) { add(leg, "b"); add(leg, "span", "내 관심종목"); }
    // 내 관심종목은 어디에: 종목 등락 · 그 종목이 속한 섹터(테마별이면 테마)의 가중 등락 · 차이
    if (ws.length) {
      add(box, "p", "내 관심종목은 어디에 · " + K[1], "mkmh");
      if (!MW.rows.length) add(box, "p", "관심종목 가운데 이 지도에 있는 주식이 없습니다.");
      else {
        const wt = add(box, "table", null, "mkmwt"); wt.setAttribute("aria-label", vol ? "내 관심종목의 거래량 배수와 그 종목이 속한 " + word + " 회사들의 가운데 값" : "내 관심종목의 " + K[1] + " 등락과 그 종목이 속한 " + word + "의 가중 등락");
        const wh = add(add(wt, "thead"), "tr"); (vol ? ["종목", "거래량 배수", word + " 가운데 값", "차이"] : ["종목", "등락", word + " 가중", "차이"]).forEach(x => { add(wh, "th", x).scope = "col"; });
        const wb = add(wt, "tbody");
        MW.rows.forEach(r => { const tr = add(wb, "tr"), th = add(tr, "th"); th.scope = "row"; if (pick === r.tile && focus === r.sec) tr.dataset.on = "1";
          const b = add(th, "button", r.sym); b.type = "button"; b.dataset.mkm = "w:" + r.sym; b.setAttribute("aria-label", r.sym + " 칸을 지도에서 보기 — " + secName(r.sec) + (TL && r.sec === "none" ? "" : " " + word));
          add(th, "small", secName(r.sec) + (r.tile !== r.sym ? " · 지도에는 " + r.tile + " 칸" : ""));
          const c = add(tr, "td", r.v == null ? "값 없음" : vol ? x2(r.v) : pct(r.v), "num " + (vol ? "" : tone(r.v))); if (r.share != null) add(c, "small", (TL && r.sec === "none" ? "묶음" : word) + "의 " + (r.share < 0.05 ? "0.1% 미만" : r.share.toFixed(1) + "%"));
          const w = add(tr, "td", vol ? x2(r.secW) : pct(r.secW), "num " + (vol ? "" : tone(r.secW))); add(w, "small", "회사 " + r.n + "곳");
          add(tr, "td", vol ? xd(r.diff) : pp(r.diff), "num " + (vol || r.diff == null || Math.abs(r.diff) < 0.05 ? "" : r.diff > 0 ? "up" : "down")); });
        if (vol) add(box, "p", "티커를 누르면 지도에서 그 칸을 보여 줍니다. 거래량 배수 = " + md(asof) + " 거래량 ÷ 그 직전 20거래일 평균 거래량(1배 = 평소와 같음). 차이 = 종목 배수 − 그 " + word + " 회사들의 가운데 값(" + word + " 값에는 그 종목도 들어 있음). \"" + word + "의 N%\" = " + word + " 시가총액 가운데 그 회사 몫. 관심종목 목록 순서 그대로이며 순위가 아닙니다.", "mkmfoot");
        else add(box, "p", "티커를 누르면 지도에서 그 칸을 보여 줍니다. 차이 = 종목 등락 − 그 " + word + "의 시가총액 가중 등락(%p, " + word + " 값에는 그 종목도 들어 있음). \"" + word + "의 N%\" = " + word + " 시가총액 가운데 그 회사 몫. 관심종목 목록 순서 그대로이며 순위가 아닙니다.", "mkmfoot");
      }
      if (MW.out.length) add(box, "p", "지도에 없는 관심종목: " + MW.out.join(" · ") + " — ETF 이거나 수집된 주식 목록(S&P 500 + 나스닥 100)에 없는 종목입니다.", "mkmfoot");
    }
    // 같은 내용을 숫자로
    add(box, "p", (G ? "전체 " + word : word + "마다") + " 숫자로 보면 · " + K[1], "mkmh");
    const t = add(box, "table"); t.setAttribute("aria-label", vol ? word + "마다 거래량이 평소보다 많은 회사와 적은 회사 수, 거래량 배수의 가운데 값" : word + "마다 오른 회사와 내린 회사 수, 시가총액 가중 등락 — " + K[1]);
    const hr = add(add(t, "thead"), "tr"); (vol ? [word, "많은 · 적은 회사", "가운데 값"] : [word, "오른 · 내린 회사", "가중 등락"]).forEach(x => { add(hr, "th", x).scope = "col"; });
    const tb = add(t, "tbody");
    B.groups.forEach(g => { const tr = add(tb, "tr"), th = add(tr, "th"); th.scope = "row"; if (g.id === focus) tr.dataset.on = "1";
      const b = add(th, "button", secName(g.id)); b.type = "button"; b.dataset.mkm = "sec:" + g.id; b.setAttribute("aria-label", secName(g.id) + (TL && g.id === "none" ? "" : " " + word) + "만 지도에서 크게 보기");
      const c = add(tr, "td"), bar = add(c, "div", null, "mkmbar"); bar.setAttribute("aria-hidden", "true");
      if (vol) { const cv = g.over + g.under + g.same;
        if (cv) [["hi", g.over], ["flat", g.same], ["lo", g.under]].forEach(([k, n]) => { if (n) add(bar, "i", null, k).style.width = (n / cv * 100).toFixed(1) + "%"; });
        add(c, "span", g.over + " · " + g.under, "num"); add(c, "small", [MKM_VOL_HI + "배 이상 " + g.hi, g.same ? "같음 " + g.same : "", g.miss ? "값 없음 " + g.miss : ""].filter(Boolean).join(" · "));
        const w = add(tr, "td", x2(g.med), "num"); add(w, "small", "회사 " + g.n + "곳"); return; }
      const cnt = g.up + g.down + g.flat;
      if (cnt) [["up", g.up], ["flat", g.flat], ["down", g.down]].forEach(([k, n]) => { if (n) add(bar, "i", null, k).style.width = (n / cnt * 100).toFixed(1) + "%"; });
      add(c, "span", g.up + " · " + g.down, "num"); if (g.flat || g.miss) add(c, "small", [g.flat ? "그대로 " + g.flat : "", g.miss ? "값 없음 " + g.miss : ""].filter(Boolean).join(" · "));
      const w = add(tr, "td", pct(g.wavg), "num " + tone(g.wavg)); add(w, "small", "회사 " + g.n + "곳"); });
    const ua = typeof asOfText === "function" ? asOfText(X.data) : (X.data.as_of || "미확인");
    if (vol) add(box, "p", "칸 크기 = 회사 시가총액(시장 탐색 목록의 값, 기준일 " + ua + "), 칸 색 = " + asof + " 거래량 ÷ 그 직전 20거래일 평균 거래량(거래량 배수, 1배 = 평소와 같음). 색은 " + K[2] + "배에서 가장 짙어지는 그림 눈금일 뿐 기준값이 아닙니다. "
      + "\"" + MKM_VOL_HI + "배 이상\"은 차트의 거래량 노란 점과 같은 배수로 수만 센 것입니다. 가운데 값 = 회사들의 배수를 크기 순으로 세웠을 때 한가운데 값(시가총액 무게 없음). 주식 종류가 둘인 회사(GOOGL·GOOG 등)는 지도에 그려진 쪽의 거래량만 보고, 40% 넘게 움직여 확인 중이거나 값이 없는 종목은 회색이며 수에 넣지 않았습니다" + (B.miss ? "(" + B.miss + "곳)" : "") + ". "
      + (TL ? "테마 = 시장 탐색 목록에 적힌 산업 이름(GICS Sub-Industry)을 이 화면이 정한 규칙으로 묶은 것(data/themes.json, 한 산업은 한 테마에만)이며 공식 분류가 아닙니다. " : "")
      + "수집된 주식(S&P 500 + 나스닥 100) " + stocks.length + "개만 담겨 미국 시장 전체가 아니며 ETF 는 뺐습니다. 출처: 시세 요약(" + (X.snap.source ? String(X.snap.source).split(" — ")[0] : "Alpaca") + ", 실시간 아님). 거래량은 받은 시각과 집계 범위에 따라 출처마다 달라, 다른 출처로 셈한 배수와 10% 넘게 다른 종목도 있습니다. 칸 순서는 시가총액 큰 순으로 놓는 배치 규칙이며 순위가 아닙니다. 그날 거래가 평소보다 많았는지만 보여 줄 뿐 오름·내림이나 앞으로의 방향을 뜻하지 않으며, 매수·매도 추천이 아닙니다.", "mkmfoot");
    else add(box, "p", "칸 크기 = 회사 시가총액(시장 탐색 목록의 값, 기준일 " + ua + "), 칸 색 = " + asof + " 종가의 " + (K[0] === "chg" ? "전일 종가 대비 등락" : K[1] + " 전 종가 대비 등락") + "(분할 조정, 배당 미반영). 색은 ±" + K[2] + "% 에서 가장 짙어지는 그림 눈금일 뿐 기준값이 아닙니다. "
      + "가중 등락 = 회사마다 시가총액으로 무게를 준 평균. 주식 종류가 둘인 회사(GOOGL·GOOG 등)는 한 번만 그리고, 40% 넘게 움직여 확인 중이거나 값이 없는 종목은 회색이며 수에 넣지 않았습니다" + (B.miss ? "(" + B.miss + "곳)" : "") + ". "
      + (TL ? "테마 = 시장 탐색 목록에 적힌 산업 이름(GICS Sub-Industry)을 이 화면이 정한 규칙으로 묶은 것(data/themes.json, 한 산업은 한 테마에만)이며 공식 분류가 아닙니다. 종목을 하나씩 고른 것이 아니라 산업 이름으로만 묶었습니다. " : "")
      + "수집된 주식(S&P 500 + 나스닥 100) " + stocks.length + "개만 담겨 미국 시장 전체가 아니며 ETF 는 뺐습니다. 출처: 시세 요약(" + (X.snap.source ? String(X.snap.source).split(" — ")[0] : "Alpaca") + ", 실시간 아님). 칸 순서는 시가총액 큰 순으로 놓는 배치 규칙이며 순위가 아닙니다. 지난 등락을 그림으로 옮긴 것일 뿐 앞으로의 방향을 뜻하지 않으며, 매수·매도 추천이 아닙니다.", "mkmfoot");
  }
  window.paintMktMap = paint;
  // 섹터 비교 화면이 그려질 때마다(탭 열기·정렬·섹터별/테마별 전환·창 크기 변경) 함께 그린다. 값이 같으면 다시 그리지 않는다(누른 칸이 유지되게)
  if (typeof window.paintSectors === "function") { const prev = window.paintSectors; window.paintSectors = function () { try { return prev.apply(this, arguments); } finally { try { paint(false); } catch (e) { /* 지도가 실패해도 섹터 비교는 그대로 */ } } }; }
  addEventListener("resize", () => { const box = $id("mktMap"); if (!box || !box.offsetHeight) return; if (Math.floor(box.clientWidth - 28) !== lastW) { try { paint(false); } catch (e) {} } });
})();
