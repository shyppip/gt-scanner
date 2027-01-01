// ── ETF 종류별 비교 (2026-12-26 21:10 개발 작업, 로드맵 S 섹터·테마 비교 + K ETF 의 종류) ──
// 시장 탐색 → "섹터 비교" 보기 맨 위 "섹터별 / 테마별 / ETF 종류별" 의 셋째 버튼.
// 수집된 ETF 100개(universe.json, 출처 etfdb 운용자산 상위 100)를 explore.js 의 etfCat(펀드 이름 기준)으로 나눠,
// 종류마다 운용자산 합 · 5거래일 · 21거래일 · 전일 대비 등락률(운용자산 가중 평균 · 가운데 값 · 오름/내림 수)을 보인다.
// 값은 market_snapshot.json(r5 · r21 · chg)을 그대로 쓴다. 저장하는 것은 없다.
// 레버리지 · 인버스는 오르는 쪽(Bull)과 내리는 쪽(Bear) · 배수가 섞여 평균이 뜻이 없으므로 평균을 내지 않고 종목별 값만 보인다.
// 운용사 공식 분류가 아니라 펀드 이름 기준이며, 과거 등락의 집계일 뿐 앞으로의 움직임 · 추천을 뜻하지 않는다.
const EK = { sort: "aum", open: "", dedupe: false, msort: "aum" };   // msort: 펼친 ETF 줄 정렬(17:50)
const EK_SORTS = [["aum", "운용자산 합 큰 순"], ["n", "ETF 많은 순"], ["r5", "5거래일(가중) 높은 순"], ["r5-asc", "5거래일(가중) 낮은 순"], ["r21", "21거래일(가중) 높은 순"], ["r21-asc", "21거래일(가중) 낮은 순"]];
const EK_NOAVG = { lev: true };   // 평균을 내지 않는 종류
// 시세 요약이 있을 때만 고를 수 있는 정렬(2026-12-29 17:10 거래대금 정렬 2개 더함 — 앞 6개 순서 · 뜻은 그대로)
EK_SORTS.push(["dvsh", "거래대금 비중 큰 순(하루)"], ["vrmed", "거래량 배수(가운데 값) 큰 순"]);
const EK_SNAP_SORTS = { r5: 1, "r5-asc": 1, r21: 1, "r21-asc": 1, dvsh: 1, vrmed: 1 };
// 2026-12-31 19:31 개발 작업(로드맵 S — sectors.js 19:10 "가운데 절반 폭" 정렬의 짝): 종류 안 ETF 등락률 가운데 절반 폭(q3 − q1, %p) 넓은 순 · 좁은 순.
// 폭은 ekAgg 가 붙인 q1 · q3(ETF 8개 미만이면 null)을 그대로 뺀 값 — 카드 줄의 "폭"과 같다. 폭이 없는 종류(ETF 8개 미만 · 레버리지 등)는 늘 맨 뒤. 새 시세 계산 · 저장 없음.
const EK_IQR_SORTS = [["iqr5w", "5거래일 가운데 절반 폭 넓은 순(ETF 마다 갈림)"], ["iqr5n", "5거래일 가운데 절반 폭 좁은 순(함께 움직임)"], ["iqr21w", "21거래일 가운데 절반 폭 넓은 순(ETF 마다 갈림)"], ["iqr21n", "21거래일 가운데 절반 폭 좁은 순(함께 움직임)"]];
EK_IQR_SORTS.forEach(o => { EK_SORTS.push(o); EK_SNAP_SORTS[o[0]] = 1; });
function ekIqrWidth(r, k) {
  const q = r && r.ret && r.ret[k];
  if (!q || q.q1 == null || q.q3 == null || !isFinite(q.q1) || !isFinite(q.q3)) return null;
  return q.q3 - q.q1;
}
// by = "iqr5w" | "iqr5n" | "iqr21w" | "iqr21n" → {k, wide} | null(폭 정렬이 아님)
function ekIqrSortOf(by) {
  const m = /^iqr(5|21)(w|n)$/.exec(String(by || ""));
  return m ? { k: "r" + m[1], wide: m[2] === "w" } : null;
}

// 값 하나의 묶음 집계: [{w, v}] → {wavg, median, up, down, n}. v 가 없는 것은 미리 뺀다.
function ekAgg(pairs) {
  const ok = pairs.filter(p => p.v != null && isFinite(p.v));
  if (!ok.length) return null;
  const ws = ok.filter(p => p.w != null && isFinite(p.w) && p.w > 0), wsum = ws.reduce((s, p) => s + p.w, 0);
  const vs = ok.map(p => p.v).sort((a, b) => a - b), m = vs.length >> 1;
  return {
    wavg: wsum > 0 ? ws.reduce((s, p) => s + p.w * p.v, 0) / wsum : null,
    median: vs.length % 2 ? vs[m] : (vs[m - 1] + vs[m]) / 2,
    up: ok.filter(p => p.v > 0).length, down: ok.filter(p => p.v < 0).length, n: ok.length,
    ...ekIqr(vs)   // 2026-12-31 18:31: 가운데 절반(ETF EK_IQR_MIN 개 미만이면 null)
  };
}
// ── 가운데 절반 (2026-12-31 18:31 개발 작업, 로드맵 S — 섹터 · 테마 카드의 "가운데 절반"(sectors.js 17:12)과 짝) ──
// 종류 안 ETF 등락률의 아래 25% ~ 위 25% 자리(사분위 범위). 셈은 sectors.js 의 secQuantile 을 그대로 쓰고(선형 보간, p=0.5 면 가운데 값과 같음),
// 섹터와 같은 기준 SEC_IQR_MIN(8) 개 미만이면 null. 운용자산 무게는 주지 않는다(ETF 하나 = 한 표). "같은 지수 ETF 한 번만 세기"를 켜면 묶음 대표 하나만 센다.
// 폭이 좁으면 그 종류 ETF 들이 함께 움직였고 넓으면 갈렸다는 뜻 — 지난 등락의 흩어짐일 뿐 앞으로의 범위가 아니다.
const EK_IQR_MIN = 8;
function ekIqr(vals) {
  const min = typeof SEC_IQR_MIN === "number" ? SEC_IQR_MIN : EK_IQR_MIN;
  if (typeof secQuantile !== "function" || !vals || vals.length < min) return { q1: null, q3: null };
  return { q1: secQuantile(vals, 0.25), q3: secQuantile(vals, 0.75) };
}
const EK_IQR_NOTE = " '가운데 절반'은 그 종류 ETF 등락률을 작은 것부터 늘어놓았을 때 아래 25% ~ 위 25% 자리 사이(사분위 범위, 운용자산 무게 없이 ETF 하나를 한 번씩)로, 폭이 좁으면 ETF 들이 함께 움직였고 넓으면 갈렸다는 뜻입니다(ETF 8개 미만인 종류는 적지 않음). 지난 등락의 흩어짐일 뿐 앞으로의 범위가 아닙니다.";
const ekIqrText = q => (typeof secIqrText === "function" ? secIqrText(q) : "");
// ── 같은 지수 ETF 한 번만 세기 (2026-12-26 23:13 개발 작업, 22:50 · 21:10 메모의 다음 후보) ──
// 펀드 정식 이름에 같은 지수(또는 같은 자산) 이름이 적힌 ETF 를 한 묶음으로 본다. 이름 기준이라 실제 추종 지수와 다를 수 있다(화면에 적음).
// 애매한 이름(예: "Core MSCI EAFE" — IEFA 는 EAFE IMI, EFA 는 EAFE 라 다른 지수)은 일부러 묶지 않는다. 규칙에 없으면 묶지 않는다(지어내지 않음).
const EKD_RULES = [
  ["sp500", "S&P 500", n => /S&P 500/i.test(n) && !/Equal Weight|Growth|Value|Ultra|Short|Bull|Bear|[23]x/i.test(n)],
  ["sp500g", "S&P 500 성장", n => /S&P 500 Growth/i.test(n)],
  ["sp500v", "S&P 500 가치", n => /S&P 500 Value/i.test(n)],
  ["ndx", "나스닥 100", n => /\bQQQ\b|NASDAQ[- ]?100/i.test(n) && !/Premium|Income|Ultra|Short|Bull|Bear|[23]x/i.test(n)],
  ["r1000g", "러셀 1000 성장", n => /Russell 1000 Growth/i.test(n)],
  ["r1000v", "러셀 1000 가치", n => /Russell 1000 Value/i.test(n)],
  ["r2000", "러셀 2000", n => /Russell 2000/i.test(n) && !/Growth|Value|Ultra|Short|[23]x/i.test(n)],
  ["gold", "금 현물", n => /\bGold\b/i.test(n) && !/Miners?|Ultra|Short|[23]x/i.test(n)],
  ["btc", "비트코인 현물", n => /\bBitcoin\b/i.test(n) && !/Strategy|Futures|Ultra|Short|[23]x/i.test(n)]
];
function ekIdxKey(x) {
  const n = String((x && x.name) || ""); if (!n) return null;
  for (const [key, label, ok] of EKD_RULES) if (ok(n)) return { key, label };
  return null;
}
// use: [{x, q}] (운용자산 큰 순) → {use: 묶음마다 한 줄(값은 운용자산이 가장 큰 ETF, 무게 w 는 묶음 운용자산 합), groups: [{key, label, rep, syms}]}
// 2개 이상 모인 묶음만 합친다. 시세가 없는 ETF 는 처음부터 use 에 없으므로 묶음에도 없다.
function ekDedupe(use) {
  const by = {}, order = [];
  (use || []).forEach(o => {
    const k = ekIdxKey(o.x), id = k ? k.key : "\u0000" + o.x.sym;
    if (!by[id]) { by[id] = { k, list: [] }; order.push(id); }
    by[id].list.push(o);
  });
  const out = [], groups = [];
  order.forEach(id => {
    const g = by[id];
    if (!g.k || g.list.length < 2) { g.list.forEach(o => out.push(o)); return; }
    const list = g.list.slice().sort((a, b) => (b.x.cap_b || 0) - (a.x.cap_b || 0) || String(a.x.sym).localeCompare(String(b.x.sym)));
    const w = list.reduce((s, o) => s + (o.x.cap_b > 0 ? o.x.cap_b : 0), 0);
    out.push({ x: list[0].x, q: list[0].q, w: w > 0 ? w : null });
    groups.push({ key: g.k.key, label: g.k.label, rep: list[0].x.sym, syms: list.map(o => o.x.sym) });
  });
  return { use: out, groups };
}
// items: universe 의 items(주식 섞여도 됨), snap: 시세 요약 items(없으면 null), opt: {dedupe: 같은 지수 ETF 한 번만 세기}
// → {rows: [{id, label, n, aum, aumMiss, members, details:[{t,n}], ret:{r5,r21,chg}|null, noavg, miss, check}], etfs, aum}
function ekStats(items, snap, opt) {
  const etfs = (items || []).filter(x => typeof isEtf === "function" && isEtf(x));
  const by = {};
  etfs.forEach(x => {
    const c = etfCat(x); if (!c) return;
    const r = by[c.id] || (by[c.id] = { id: c.id, label: c.label, members: [], details: {} });
    r.members.push(Object.assign({}, x, { detail: c.detail }));
    const d = c.detail || "세부 구분 없음"; r.details[d] = (r.details[d] || 0) + 1;
  });
  const order = ETF_CATS.concat([ETF_CAT_NONE]).map(c => c.id);
  const rows = order.filter(id => by[id]).map(id => {
    const r = by[id];
    r.members.sort((a, b) => (b.cap_b || 0) - (a.cap_b || 0) || String(a.sym).localeCompare(String(b.sym)));
    r.n = r.members.length;
    r.aum = r.members.reduce((s, x) => s + (x.cap_b > 0 ? x.cap_b : 0), 0);
    r.aumMiss = r.members.filter(x => !(x.cap_b > 0)).length;
    r.details = Object.keys(r.details).map(t => ({ t, n: r.details[t] })).sort((a, b) => b.n - a.n || a.t.localeCompare(b.t));
    r.noavg = !!EK_NOAVG[id];
    r.ret = null; r.miss = 0; r.check = 0; r.dups = [];
    if (snap) {
      const use = [];
      r.members.forEach(x => { const q = snap[x.sym]; if (!q) r.miss++; else if (q.check) r.check++; else use.push({ x, q }); });
      if (!r.noavg) {
        let agg = use;
        if (opt && opt.dedupe) { const d = ekDedupe(use); agg = d.use; r.dups = d.groups; }
        const pick = k => ekAgg(agg.map(o => ({ w: o.w !== undefined ? o.w : o.x.cap_b, v: o.q[k] })));
        r.ret = { r5: pick("r5"), r21: pick("r21"), chg: pick("chg") };
      }
    }
    return r;
  });
  return { rows, etfs: etfs.length, aum: rows.reduce((s, r) => s + r.aum, 0) };
}
function ekSort(rows, by) {
  const iq = ekIqrSortOf(by);   // 가운데 절반 폭 정렬(19:31)
  if (iq) return rows.slice().sort((a, b) => {
    const va = ekIqrWidth(a, iq.k), vb = ekIqrWidth(b, iq.k);
    if (va == null && vb == null) return a.n === b.n ? 0 : b.n - a.n;
    if (va == null) return 1; if (vb == null) return -1;   // 폭 없는 종류는 늘 맨 뒤
    return iq.wide ? vb - va : va - vb;
  });
  const key = String(by || "aum"), asc = /-asc$/.test(key), k = key.replace(/-asc$/, "");
  const val = r => (k === "aum" ? r.aum : k === "n" ? r.n
    : k === "dvsh" ? (r.vol && r.vol.dvShare != null ? r.vol.dvShare : null) : k === "vrmed" ? (r.vol && r.vol.vrMed != null ? r.vol.vrMed : null)
    : r.ret && r.ret[k] && r.ret[k].wavg != null ? r.ret[k].wavg : null);
  return rows.slice().sort((a, b) => {
    const va = val(a), vb = val(b);
    if (va == null && vb == null) return a.n === b.n ? 0 : b.n - a.n;
    if (va == null) return 1; if (vb == null) return -1;   // 값 없는 종류(레버리지 등)는 늘 맨 뒤
    return asc ? va - vb : vb - va;
  });
}
const ekPc = v => { if (v == null || !isFinite(v)) return "–"; const r = Math.round(v * 10) / 10; return (r < 0 ? "\u2212" : r > 0 ? "+" : "") + Math.abs(r).toFixed(1) + "%"; };   // 반올림한 값으로 부호(−0.0% 없음)
const ekTone = v => { const r = v == null || !isFinite(v) ? 0 : Math.round(v * 10) / 10; return r < 0 ? "down" : r > 0 ? "up" : ""; };

// ── 총보수 칸 (2026-12-27 02:10 개발 작업, 01:52 메모의 다음 후보 "ETF 종류별 보기에 총보수 칸") ──
// 확인된 출처의 값만 쓴다: data/etf_fees.json(같은 지수 묶음 15개) + data/etf/<티커>.json 의 expense_ratio(ETF 구성 칸이 있는 것).
// 값이 없는 ETF 는 "미수집"으로 센다. 일부만 모였으므로 종류별 평균은 내지 않고, 확인된 ETF 의 범위(가장 낮은 ~ 높은)만 보인다.
const EKF = { state: "idle", m: {} };   // m[티커] = {er: %, src: "fees" | "etf"}
async function ekfLoad() {
  if (EKF.state !== "idle") return; EKF.state = "loading";
  const m = {};
  try { const r = await fetch("data/etf_fees.json"); if (r.ok) { const j = await r.json(); Object.entries((j && j.symbols) || {}).forEach(([s, v]) => { if (v && typeof v.er === "number" && isFinite(v.er)) m[s] = { er: v.er, src: "fees" }; }); } } catch (e) { /* 파일 없음 → 아래 목록만 */ }
  try {
    const r = await fetch("data/etf/index.json"); const j = r.ok ? await r.json() : null;
    const list = j && Array.isArray(j.list) ? j.list.filter(s => !m[s]) : [];
    await Promise.all(list.map(async s => { try { const q = await fetch("data/etf/" + encodeURIComponent(s) + ".json"); if (!q.ok) return; const d = await q.json(); if (d && d.sym === s && typeof d.expense_ratio === "number" && isFinite(d.expense_ratio)) m[s] = { er: d.expense_ratio, src: "etf" }; } catch (e) { /* 그 ETF 만 미수집 */ } }));
  } catch (e) { /* 목록 없음 */ }
  EKF.m = m; EKF.state = Object.keys(m).length ? "ok" : "failed";
  const box = typeof document !== "undefined" && document.getElementById("ekBox"); if (box && !box.hidden) ekPaint(true);
}
const ekfPct = v => (v == null || !isFinite(v) ? "–" : (Math.round(v * 100) / 100).toFixed(2) + "%");
// members(종류 안 ETF) → {known: [{sym, er}] 낮은 순(같으면 티커 순), n 전체, lo, hi}
function ekfOf(members, m) {
  m = m || {}; const known = (members || []).filter(x => m[x.sym]).map(x => ({ sym: x.sym, er: m[x.sym].er }))
    .sort((a, b) => a.er - b.er || (a.sym < b.sym ? -1 : a.sym > b.sym ? 1 : 0));
  return { known, n: (members || []).length, lo: known.length ? known[0].er : null, hi: known.length ? known[known.length - 1].er : null };
}
// 카드 한 줄(HTML). 확인된 값이 없으면 "미수집" 한 줄.
function ekfLine(r) {
  if (EKF.state === "idle" || EKF.state === "loading") return `<div class="stop ekfee"><small>총보수 읽는 중…</small></div>`;
  const f = ekfOf(r.members, EKF.m);
  if (!f.known.length) return `<div class="stop ekfee"><small>총보수(1년): 아직 수집 안 함 (이 종류 ETF ${f.n}개)</small></div>`;
  const show = f.known.slice(0, 6).map(k => `<span><b>${esc(k.sym)}</b> <span class="num">${ekfPct(k.er)}</span></span>`).join("");
  return `<div class="stop ekfee"><small>총보수(1년, 낮은 순 · 확인된 ${f.known.length} / ${f.n}개${f.known.length > 6 ? " · 앞 6개만" : ""})</small>${show}`
    + (f.known.length > 1 ? `<span><small>범위 ${ekfPct(f.lo)} ~ ${ekfPct(f.hi)} · 1만 달러 1년 약 ${Math.round(f.lo * 100)} ~ ${Math.round(f.hi * 100)}달러</small></span>` : "")
    + (f.known.length < f.n ? `<span><small>나머지 ${f.n - f.known.length}개 미수집(평균 내지 않음)</small></span>` : "") + `</div>`;
}

// ── ETF 종류별 거래대금 · 거래량 몰림 (2026-12-29 17:10 개발 작업, 16:40 · 16:51 섹터 · 테마 줄의 짝, 후보 6 · 7) ──
// market_snapshot.json 의 같은 거래일 하루치 dv_m(종가 × 거래량 근사, 백만 달러) · vr(거래량 ÷ 직전 20거래일 평균)만 쓴다. 셈은 sectors.js 의 sectorVolume 그대로(check · 값 없음은 뺌, 2배 기준 SEC_VOL_HOT).
// 분모 = 수집 ETF 전체(100개) 거래대금. tilt = 거래대금 비중 ÷ 운용자산 비중(종류 운용자산 합 ÷ 전체 운용자산 합). turn(하루 회전율, %) = 센 ETF 거래대금 합 ÷ 같은 ETF 운용자산 합.
// 거래대금은 실제로 거래된 돈이라 "같은 지수 ETF 한 번만 세기"와 상관없이 ETF 마다 더한다. 하루치 집계일 뿐 돈이 들어오거나 나간 방향 · 신호 · 추천이 아니다.
function ekVolOne(members, snapItems) {
  const v = typeof sectorVolume === "function" ? sectorVolume(members || [], snapItems) : null; if (!v) return null;
  let dv = 0, aum = 0;
  (members || []).forEach(x => { const q = snapItems[x.sym]; if (q && !q.check && q.dv_m >= 0 && isFinite(q.dv_m) && x.cap_b > 0) { dv += q.dv_m; aum += x.cap_b * 1000; } });
  v.turn = aum > 0 ? dv / aum * 100 : null; return v;
}
// rows(ekStats 의 rows)마다 r.vol 을 채우고 전체 값을 돌려준다. 시세 요약이 없거나 sectors.js 가 없으면 null(줄마다 vol = null).
function ekVolAll(rows, snapItems) {
  (rows || []).forEach(r => { r.vol = null; });
  if (!snapItems || typeof sectorVolume !== "function") return null;
  const mem = []; (rows || []).forEach(r => (r.members || []).forEach(x => mem.push(x)));
  const all = ekVolOne(mem, snapItems); if (!all) return null;
  const aumAll = (rows || []).reduce((s, r) => s + (r.aum > 0 ? r.aum : 0), 0);
  (rows || []).forEach(r => { const v = ekVolOne(r.members, snapItems); if (v) { v.dvShare = all.dv > 0 ? v.dv / all.dv * 100 : null; const as = aumAll > 0 && r.aum > 0 ? r.aum / aumAll * 100 : null; v.tilt = v.dvShare != null && as ? v.dvShare / as : null; v.dvTop = ekDvTop(r.members, snapItems); } r.vol = v; });
  return all;
}
const ekDv = m => (typeof secDvText === "function" ? secDvText(m) : typeof capText === "function" ? capText(m / 1000) : "$" + (m / 1000).toFixed(1) + "B");
const ekTurnText = t => (t == null || !isFinite(t) ? "–" : (t >= 10 ? t.toFixed(0) : t >= 1 ? t.toFixed(1) : t.toFixed(2)) + "%");
function ekVolLine(v, day) {
  if (!v) return `<div class="sret"><span>거래대금 <b>값 없음</b></span></div>`;
  const sh = v.dvShare != null ? ` · 전체 ETF 의 <b class="num">${v.dvShare.toFixed(1)}%</b>` : "", tl = v.tilt != null ? ` <small>(운용자산 비중의 ${v.tilt.toFixed(2)}배)</small>` : "";
  return `<div class="sret svol ekvol"><span>${esc(day || "")} 거래대금 <b class="num">${ekDv(v.dv)}</b>${sh}${tl}</span>`
    + `<span>하루 회전율 <b class="num">${ekTurnText(v.turn)}</b> <small>(거래대금 ÷ 운용자산)</small> · 거래량 배수 가운데 <b class="num">${v.vrMed != null ? v.vrMed.toFixed(2) + "배" : "–"}</b> · <small>평소 2배 이상 ${v.hot}개${v.miss ? " · 값 없음 " + v.miss : ""}</small></span></div>`;
}
// ── ETF 하나씩 거래대금 · 회전율 (2026-12-29 17:31 개발 작업, 17:10 메모 "아직 없는 것" — 펼친 ETF 줄 · ETF 별 CSV) ──
// x = universe 의 ETF, q = 시세 요약 한 줄, kindDv = 그 종류의 거래대금 합(백만 달러, ekVolOne 의 dv). check · 값 없음이면 null.
// dv(백만 달러) · share(종류 거래대금 중 %) · turn(하루 회전율 % = dv ÷ 운용자산) · vr(거래량 ÷ 직전 20거래일 평균). 하루치 · 방향 아님.
function ekEtfVol(x, q, kindDv) {
  if (!x || !q || q.check || !(q.dv_m >= 0) || !isFinite(q.dv_m)) return null;
  const dv = q.dv_m;
  return { dv, share: kindDv > 0 ? dv / kindDv * 100 : null, turn: x.cap_b > 0 ? dv / (x.cap_b * 1000) * 100 : null, vr: q.vr != null && isFinite(q.vr) ? q.vr : null };
}
function ekEtfVolText(e) {
  return !e ? "" : "거래대금 " + ekDv(e.dv) + (e.share != null ? " (종류의 " + e.share.toFixed(1) + "%)" : "") + " · 회전율 " + ekTurnText(e.turn) + " · 거래량 " + (e.vr != null ? e.vr.toFixed(2) + "배" : "–");
}
const EK_VOL_NOTE = " 거래대금 줄: 같은 거래일 하루의 종가 × 거래량(근사)을 ETF 마다 더한 값입니다('같은 지수 ETF 한 번만 세기'와 상관없이 모두 셈). '운용자산 비중의 몇 배'는 이 종류가 수집 ETF 전체 거래대금에서 차지한 비율을 운용자산에서 차지한 비율로 나눈 값(1배보다 크면 크기에 비해 그날 거래가 많았음), '하루 회전율'은 거래대금 ÷ 운용자산(레버리지 · 인버스처럼 짧게 사고파는 ETF 는 크게 나옵니다)입니다. 거래량 배수는 그날 거래량 ÷ 직전 20거래일 평균의 가운데 값, '평소 2배 이상'은 그 배수가 2 이상인 ETF 수입니다. 하루치 거래를 센 것일 뿐 돈이 들어오거나 나간 방향(설정 · 환매), 앞으로의 움직임을 뜻하지 않습니다.";
// ── 그날 거래대금이 큰 ETF (2026-12-29 18:51 개발 작업, 18:31 ★ 메모 "아직 없는 것" — 섹터 · 테마 카드 sdvtop 줄의 ETF 종류 짝) ──
// 새 셈 없음: sectors.js 의 sectorDvTop(종류 ETF, 시세 요약) 그대로 — 큰 순 3개 · 같으면 티커 순 · check · 값 없음 뺌 · % = 이 종류 거래대금 중 비중. 하루치 · 순위 · 추천 아님.
const EK_DVTOP_NOTE = " '그날 거래대금이 큰 ETF'는 그 종류 안에서 같은 날 거래대금(종가 × 거래량 근사)이 큰 ETF 3개와 종류 거래대금 중 비중입니다(하루치 · 순위 · 추천 아님).";
function ekDvTop(members, snapItems) {
  if (!snapItems || typeof sectorDvTop !== "function") return [];
  try { return sectorDvTop(members || [], snapItems, 3) || []; } catch (e) { return []; }
}
// 카드 한 줄(r.vol.dvTop 이 있을 때만). 단추는 ETF 가 2개 이상일 때만 — 누르면 그 종류를 펼치고 "거래대금 큰 순(하루)" 정렬(EK.msort = "dv")
function ekDvTopLine(r) {
  const top = r && r.vol && r.vol.dvTop; if (!top || !top.length) return "";
  const rows = top.map(v => `<span class="smvp"><button type="button" class="smvb" data-smvco="${esc(v.sym)}" title="${esc(v.sym)} 종목 정보">${esc(v.sym)}</button> ${esc(ekDv(v.dv))}${v.pct != null ? ` <small>${v.pct.toFixed(0)}%</small>` : ""}</span>`).join("");   // 21:51 티커 단추(누르면 종목 정보 — sectors.js #xSecView data-smvco 처리)
  const go = r.members && r.members.length > 1 ? `<button type="button" class="wbtn ekdvgo" data-ekdvgo="${esc(r.id)}" aria-label="${esc(r.label)} ETF 를 거래대금 큰 순으로 펼치기">거래대금 큰 순으로 ETF 펼치기</button>` : "";
  return `<div class="stop ekdvt smv"><small>그날 거래대금이 큰 ETF (% = 이 종류 거래대금 중 비중)</small>${rows}${go}</div>`;
}
// 글 한 줄 · CSV 9칸([티커, 백만 달러, %]×3, 모자라면 빈칸)
const ekDvTopText = top => !top || !top.length ? "" : top.map(v => v.sym + " " + ekDv(v.dv) + (v.pct != null ? "(" + v.pct.toFixed(0) + "%)" : "")).join(" · ");
function ekDvTopCells(top) {
  const a = []; for (let i = 0; i < 3; i++) { const v = top && top[i]; a.push(v ? v.sym : null, v ? ekxR2(v.dv) : null, v && v.pct != null ? ekxR2(v.pct) : null); } return a;
}

// ── 종류 안에서 많이 오른 · 내린 ETF (2026-12-31 20:31 개발 작업, 후보 7 · 로드맵 S — 섹터 · 테마 카드 "많이 오른 · 내린 회사"(sectors.js 19:50)의 ETF 종류 짝) ──
// 시세 요약(market_snapshot.json)의 r5 · r21 로 종류 안 ETF(40% 넘게 움직여 확인 중(check)인 ETF · 값 없는 ETF 뺌)를 등락률 순으로 늘어놓아
// 오른 ETF 위 EK_MV_TOP(3)개, 내린 ETF 아래 3개를 고른다. 0% 는 어느 쪽에도 넣지 않는다. 같은 값이면 티커 알파벳 순.
// '같은 지수 ETF 한 번만 세기'가 켜져 있으면 묶음(r.dups)의 대표 ETF 만 남긴다(SPY · VOO · IVV 가 한 줄에 거의 같은 값으로 겹치지 않게).
// 레버리지 · 인버스 종류도 ETF 하나씩의 등락률이라 그대로 적는다(평균은 내지 않음). 지난 등락을 옮긴 것일 뿐 추천 · 순위 · 앞으로의 움직임이 아니다.
const EK_MV_TOP = 3;
function ekMoveTop(members, snapItems, key, skip, k) {
  if (!snapItems) return null;
  const got = [], kk = k == null ? EK_MV_TOP : k, no = skip || {};
  (members || []).forEach(x => { if (!x || no[x.sym]) return; const q = snapItems[x.sym], v = q && !q.check ? q[key] : null; if (v == null || !isFinite(v)) return; got.push({ sym: x.sym, v: +v }); });
  if (!got.length) return null;
  const by = (a, b) => (a.sym < b.sym ? -1 : a.sym > b.sym ? 1 : 0);
  const up = got.filter(x => x.v > 0).sort((a, b) => b.v - a.v || by(a, b)).slice(0, kk);
  const dn = got.filter(x => x.v < 0).sort((a, b) => a.v - b.v || by(a, b)).slice(0, kk);
  return { up, dn, n: got.length };
}
// r: ekStats 의 한 줄(members · dups) → {r5, r21} | null
function ekMovesOf(r, snapItems) {
  if (!r || !snapItems) return null;
  const skip = {}; (r.dups || []).forEach(g => (g.syms || []).slice(1).forEach(s => { skip[s] = 1; }));
  const a = ekMoveTop(r.members, snapItems, "r5", skip), b = ekMoveTop(r.members, snapItems, "r21", skip);
  return a || b ? { r5: a, r21: b } : null;
}
function ekMoveLine(mv, day) {
  if (!mv || (!mv.r5 && !mv.r21)) return "";
  const pc = v => (v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(1) + "%";
  const part = (lab, xs, cls) => !xs || !xs.length ? `<span class="smvr"><small>${lab}</small> 없음</span>`
    : `<span class="smvr"><small>${lab}</small> ` + xs.map(x => `<span class="smvp"><button type="button" class="smvb" data-smvco="${esc(x.sym)}" title="${esc(x.sym)} 종목 정보">${esc(x.sym)}</button> <b class="num ${cls}">${pc(x.v)}</b></span>`).join(" · ") + `</span>`;   // 21:31 티커 단추 → 종목 정보(sectors.js 의 #xSecView 듣기)
  const per = (lab, m) => !m ? "" : part(lab + " 오름", m.up, "up") + part(lab + " 내림", m.dn, "down");
  return `<div class="stop smv ekmv"><small>많이 오른 · 내린 ETF${day ? " (" + esc(day) + " 종가 기준)" : ""}</small>${per("5거래일", mv.r5)}${per("21거래일", mv.r21)}</div>`;
}
const EK_MV_NOTE = " '많이 오른 · 내린 ETF'는 그 종류 ETF(확인 중인 ETF 뺌, '같은 지수 ETF 한 번만 세기'가 켜져 있으면 묶음의 대표만)를 5거래일 · 21거래일 등락률 순으로 늘어놓아 오른 ETF 위 3개, 내린 ETF 아래 3개를 적은 것으로(0%는 넣지 않음), 지난 등락을 옮긴 것일 뿐 추천이나 앞으로의 움직임이 아닙니다. 티커를 누르면 그 ETF 종목 정보가 열립니다.";

// ── 펼친 ETF 줄 정렬 (2026-12-29 17:50 개발 작업, 17:31 ★ 메모의 남은 후보) ──
// 새 계산은 없다 — ekEtfVol(17:31) · 시세 요약의 r5 · r21 을 크기 순으로 늘어놓을 뿐이다. 값이 없는 ETF 는 맨 뒤(원래 순서 그대로).
const EK_MSORTS = [["aum", "운용자산 큰 순", 0], ["dv", "거래대금 큰 순(하루)", 1], ["turn", "회전율 큰 순(하루)", 1], ["vr", "거래량 배수 큰 순", 1], ["r5", "5거래일 높은 순", 0], ["r21", "21거래일 높은 순", 0]];
// members = 종류의 ETF 줄(운용자산 순), items = 시세 요약 items | null, kindDv = 종류 거래대금(r.vol.dv) | null, by = EK_MSORTS 값
function ekMemSort(members, items, kindDv, by) {
  const list = (members || []).slice();
  if (!by || by === "aum") return list.sort((a, b) => (b.cap_b || 0) - (a.cap_b || 0));
  const val = x => {
    const q = items ? items[x.sym] : null;
    if (by === "r5" || by === "r21") return q && !q.check && q[by] != null && isFinite(q[by]) ? q[by] : null;
    const e = ekEtfVol(x, q, kindDv); return e && e[by] != null && isFinite(e[by]) ? e[by] : null;
  };
  return list.map((x, i) => ({ x, i, v: val(x) })).sort((a, b) => a.v == null ? (b.v == null ? a.i - b.i : 1) : b.v == null ? -1 : (b.v - a.v) || (a.i - b.i)).map(o => o.x);
}
function ekMemSortRow(r, snapOk) {
  const opts = EK_MSORTS.filter(o => snapOk && (!o[2] || r.vol));
  if (opts.length < 2 || !r.members || r.members.length < 2) return "";   // ETF 가 하나뿐이면 정렬할 것이 없음
  if (!opts.some(o => o[0] === EK.msort)) EK.msort = "aum";
  return `<div class="xsort ekms"><label>ETF 정렬 <select data-ekms="1">${opts.map(([v, t]) => `<option value="${v}"${v === EK.msort ? " selected" : ""}>${t}</option>`).join("")}</select></label><small>값이 없는 ETF 는 맨 뒤 · 하루치 · 순위 아님</small></div>`;
}
function ekCard(r, snapOk, ref) {
  const id = esc(r.id), opened = EK.open === r.id;
  const line = (lab, q, refv) => !q ? `<span>${lab} <b>값 없음</b></span>`
    : `<span>${lab} <b class="num ${ekTone(q.wavg)}">${ekPc(q.wavg)}</b> <small>가중</small> · <b class="num ${ekTone(q.median)}">${ekPc(q.median)}</b> <small>가운데</small> · <small>오름 ${q.up} · 내림 ${q.down}${lab !== "전일 대비" && ekIqrText(q) ? " · " + ekIqrText(q) : ""}</small>`
      + (refv != null && q.wavg != null ? ` <small>· <span class="eknb">SPY 대비 ${ekPc(q.wavg - refv).replace("%", "%p")}</span></small>` : "") + `</span>`;
  let ret = "";
  if (snapOk && r.noavg) ret = `<div class="sret"><span><small>오르는 쪽 · 내리는 쪽 · 배수가 섞여 있어 평균을 내지 않습니다. 아래 "ETF 펼치기"에서 하나씩 보세요.</small></span></div>`;
  else if (snapOk && r.ret) ret = `<div class="sret">${line("5거래일", r.ret.r5, ref && ref.r5)}${line("21거래일", r.ret.r21, ref && ref.r21)}${line("전일 대비", r.ret.chg, null)}`
    + (r.miss || r.check ? `<span><small>${r.miss ? "시세 요약 없음 " + r.miss + "개" : ""}${r.miss && r.check ? " · " : ""}${r.check ? "큰 변동이라 확인 중 " + r.check + "개 뺌" : ""}</small></span>` : "") + `</div>`;
  const det = r.details.map(d => `<span>${esc(d.t)} <b>${d.n}</b></span>`).join("");
  const dup = !(snapOk && r.dups && r.dups.length) ? "" : `<div class="stop ekdup"><small>같은 지수로 묶어 한 번만 셈 (펀드 이름 기준 · 굵은 글이 값을 쓴 ETF)</small>`
    + r.dups.map(g => `<span>${esc(g.label)} <b>${esc(g.rep)}</b> ← ${g.syms.slice(1).map(esc).join(" · ")}</span>`).join("") + `</div>`;
  const top = r.members.slice(0, 3).map(x => `<span class="smvp"><button type="button" class="smvb" data-smvco="${esc(x.sym)}" title="${esc(x.sym)} 종목 정보">${esc(x.sym)}</button> ${capText(x.cap_b)}</span>`).join("");   // 22:10 티커 단추(누르면 종목 정보 — sectors.js #xSecView data-smvco 처리)
  const mem = !opened ? "" : ekMemSortRow(r, snapOk) + `<ul class="sinds tmem">` + ekMemSort(r.members, snapOk ? X.snap.items : null, r.vol ? r.vol.dv : null, snapOk ? EK.msort : "aum").map(x => {
    const q = snapOk ? X.snap.items[x.sym] : null;
    const nums = !snapOk ? capText(x.cap_b) : !q ? "시세 요약 없음" : q.check ? "큰 변동이라 확인 중"
      : `5일 <b class="${ekTone(q.r5)}">${ekPc(q.r5)}</b> · 21일 <b class="${ekTone(q.r21)}">${ekPc(q.r21)}</b>`;
    const ev = snapOk && r.vol ? ekEtfVol(x, q, r.vol.dv) : null;   // 17:31 ETF 하나씩 거래대금 줄(종류 거래대금 셈이 있을 때만)
    const vtx = ev ? `<small class="ekfm ekev"><span>거래대금 ${esc(ekDv(ev.dv))}${ev.share != null ? " (종류의 " + ev.share.toFixed(1) + "%)" : ""}</span><span>회전율 ${esc(ekTurnText(ev.turn))} · 거래량 ${ev.vr != null ? ev.vr.toFixed(2) + "배" : "–"}</span></small>` : "";   // 좁은 칸이라 두 줄(글 · CSV 는 ekEtfVolText 한 줄)
    const fee = EKF.m[x.sym] ? `<small class="ekfm">총보수 ${ekfPct(EKF.m[x.sym].er)}</small>` : "";
    return `<li><button type="button" data-ekco="${esc(x.sym)}"><span class="sin"><b>${esc(x.sym)}</b><small>${esc((x.detail ? x.detail + " · " : "") + (x.name || ""))}</small></span><span class="num">${nums}${vtx}${fee}</span></button></li>`;
  }).join("") + `</ul>`;
  return `<li class="scard">
    <div class="shead"><b>${esc(r.label)}</b><span class="num"><b>${capText(r.aum)}</b><small>ETF ${r.n}개</small></span></div>
    ${ret}${snapOk && r.vol !== undefined ? ekVolLine(r.vol, X.snap && X.snap.as_of ? X.snap.as_of.slice(5).replace("-", "/") : "") + ekDvTopLine(r) : ""}${snapOk && r.mv ? ekMoveLine(r.mv, X.snap && X.snap.as_of ? X.snap.as_of.slice(5).replace("-", "/") : "") : ""}${dup}${ekfLine(r)}
    <div class="stop"><small>세부 구분 (펀드 이름 기준 · 숫자는 ETF 수)</small>${det}</div>
    <div class="stop smv"><small>운용자산이 큰 ETF</small>${top}</div>
    <div class="xacts"><button type="button" class="wbtn" data-ekopen="${id}" aria-expanded="${opened}">${opened ? "ETF 접기" : "ETF 펼치기 (" + r.n + ")"}</button>
      <button type="button" class="wbtn" data-eklist="${id}">종목 목록에서 보기</button></div>
    ${mem}</li>`;
}
function ensureEkBox() {
  const pane = document.getElementById("xSecView"); if (!pane) return null;
  let box = document.getElementById("ekBox"); if (box) return box;
  box = document.createElement("div"); box.className = "xpane"; box.id = "ekBox"; box.hidden = true;
  box.innerHTML = `<p class="lead" id="ekSum"></p>
    <div class="xsort" id="ekSortRow"><span>ETF 종류는 펀드 이름에 든 낱말로 나눈 것입니다.</span><label for="ekSort">정렬 <select id="ekSort"></select></label><label class="ekdl" for="ekDedupe"><input type="checkbox" id="ekDedupe"> 같은 지수 ETF 한 번만 세기</label></div>
    <ul class="wlist" id="ekList"></ul><p class="foot" id="ekFoot"></p>`;
  pane.appendChild(box);
  document.getElementById("ekSort").addEventListener("change", e => { EK.sort = e.target.value; ekPaint(true); });
  document.getElementById("ekDedupe").addEventListener("change", e => { EK.dedupe = !!e.target.checked; ekPaint(true); });
  document.getElementById("ekList").addEventListener("change", e => {   // 펼친 ETF 줄 정렬(17:50)
    const m = e.target.closest("select[data-ekms]"); if (m) { EK.msort = m.value; ekPaint(true); }
  });
  document.getElementById("ekList").addEventListener("click", e => {
    const o = e.target.closest("button[data-ekopen]");
    if (o) { EK.open = EK.open === o.dataset.ekopen ? "" : o.dataset.ekopen; ekPaint(true); return; }
    const g = e.target.closest("button[data-ekdvgo]");   // 18:51 그날 거래대금이 큰 ETF → 펼치고 거래대금 큰 순
    if (g) { EK.open = g.dataset.ekdvgo; EK.msort = "dv"; ekPaint(true); const s = document.querySelector('#ekList select[data-ekms]'); if (s && s.scrollIntoView) s.scrollIntoView({ block: "nearest" }); return; }
    const l = e.target.closest("button[data-eklist]");
    if (l && typeof exploreShow === "function") {   // 시장 탐색 목록을 "ETF · 그 종류"로 거른다(explore.js 의 "etf:<종류>")
      exploreShow("all", "all"); X.idx = "etf:" + l.dataset.eklist;
      const sel = document.getElementById("xIdx"); if (sel) sel.value = X.idx;
      paintExplore(); return;
    }
    const c = e.target.closest("button[data-ekco]");
    if (c && typeof openCompany === "function") openCompany(c.dataset.ekco);
  });
  return box;
}
const EKD_NOTE_OFF = "같은 지수를 따르는 ETF(VOO · SPY · IVV 등)는 따로 셉니다(위 '같은 지수 ETF 한 번만 세기'를 켜면 한 번만 셉니다).";
const EKD_NOTE_ON = "'같은 지수 ETF 한 번만 세기'가 켜져 있습니다: 펀드 이름에 같은 지수 이름(S&P 500 · 나스닥 100 · 러셀 1000 성장 등)이나 금 · 비트코인 현물이 적힌 ETF 끼리 묶어, 운용자산이 가장 큰 ETF 의 등락률을 한 번만 쓰고 무게는 묶음 운용자산 합으로 줍니다(가중 평균은 거의 그대로, 가운데 값 · 오름/내림 수 · 센 개수가 달라짐). 이름 기준이라 실제 추종 지수와 다를 수 있고, 이름이 애매하면(예: IEFA · EFA) 묶지 않습니다.";
// on: 지금 보기가 "ETF 종류별"인지. sectors.js 의 paintThemes 가 부른다.
function ekPaint(on) {
  const pane = document.getElementById("xSecView"), box = ensureEkBox(); if (!pane || !box) return;
  pane.classList.toggle("ekOn", !!on); box.hidden = !on;
  if (!on || typeof X === "undefined" || !X.data) return;
  if (EKF.state === "idle") ekfLoad();   // 총보수 파일은 처음 열 때 한 번만 읽고, 다 읽으면 다시 그린다
  const snapOk = X.snapState === "ok" && X.snap && X.snap.items;
  const st = ekStats(X.data.items, snapOk ? X.snap.items : null, { dedupe: !!(snapOk && EK.dedupe) });
  let vAll = null; try { vAll = snapOk ? ekVolAll(st.rows, X.snap.items) : null; } catch (e) { vAll = null; }   // 거래대금 줄(17:10) — 실패해도 카드는 그대로
  if (!vAll) st.rows.forEach(r => { delete r.vol; });
  st.rows.forEach(r => { try { r.mv = snapOk ? ekMovesOf(r, X.snap.items) : null; } catch (e) { r.mv = null; } });   // 많이 오른 · 내린 ETF(20:31) — 실패해도 카드는 그대로
  const dd = document.getElementById("ekDedupe"); if (dd) { dd.checked = !!EK.dedupe; dd.closest("label").hidden = !snapOk; }   // 시세 요약이 없으면 수익률이 없어 뜻이 없음
  const nDup = st.rows.reduce((s, r) => s + (r.dups ? r.dups.length : 0), 0);
  const sel = document.getElementById("ekSort"), opts = EK_SORTS.filter(o => snapOk ? (vAll || !/^(dvsh|vrmed)$/.test(o[0])) : !EK_SNAP_SORTS[o[0]]);
  if (sel.options.length !== opts.length) { sel.textContent = ""; opts.forEach(([v, t]) => { const op = document.createElement("option"); op.value = v; op.textContent = t; sel.appendChild(op); }); }
  if (!opts.some(o => o[0] === EK.sort)) EK.sort = "aum";
  sel.value = EK.sort;
  const spy = snapOk ? X.snap.items.SPY : null, ref = spy && !spy.check ? { r5: spy.r5, r21: spy.r21 } : null;
  const sum = document.getElementById("ekSum"), list = document.getElementById("ekList"), foot = document.getElementById("ekFoot");
  if (!st.etfs) { sum.textContent = "수집된 목록에 ETF 가 없습니다."; list.innerHTML = ""; foot.textContent = ""; return; }
  sum.textContent = "수집된 ETF " + st.etfs + "개(운용자산 상위 100)를 종류 " + st.rows.length + "가지로 나눴습니다(펀드 이름 기준) · 운용자산 합 " + capText(st.aum)
    + (snapOk ? " · " + X.snap.as_of.slice(5).replace("-", "/") + " 종가 기준" + (ref ? ", SPY 5거래일 " + ekPc(ref.r5) + " · 21거래일 " + ekPc(ref.r21) : "")
      + (EK.dedupe ? " · 같은 지수 ETF 는 한 번만 셈(" + nDup + "묶음)" : "") + (vAll ? " · 같은 날 수집 ETF 전체 거래대금 " + ekDv(vAll.dv) : "") : "");
  const sorted = ekSort(st.rows, EK.sort);
  list.innerHTML = sorted.map(r => ekCard(r, !!snapOk, ref)).join("");
  try { if (typeof ekxPaint === "function") { const op = sel.selectedOptions[0]; ekxPaint(sorted, { st, ref, snapOk: !!snapOk, sort: op ? op.textContent : "", dedupe: !!(snapOk && EK.dedupe) }); } } catch (e) { /* 내보내기 칸만 비고 카드는 그대로 */ }   // ETF 종류별 표 내보내기(아래)
  const D = X.data;
  foot.textContent = "ETF 종류는 운용사 · 거래소의 공식 분류가 아니라 출처(" + (D.etf_source || "etfdb") + ")에 적힌 펀드 정식 이름에 든 낱말로 나눈 것입니다(이름으로 못 나누면 '이름으로 못 나눔'). "
    + "운용자산은 같은 출처의 " + (D.etf_seen_utc ? D.etf_seen_utc + " UTC " : "") + "저장본 값이며 기준일은 출처에 적혀 있지 않습니다. 운용자산 100위 밖의 ETF(SOXL 등)는 들어 있지 않습니다. "
    + (snapOk ? "기간 수익률: " + X.snap.as_of + " 종가를 5거래일 · 21거래일 전 종가와 견준 값(분할 조정, 분배금 미반영), 출처는 시세 요약(" + (X.snap.source || "Alpaca") + "). "
      + "'가중'은 ETF 마다 운용자산으로 무게를 준 평균, '가운데'는 ETF 들의 가운데 값, 'SPY 대비'는 가중 평균에서 SPY 의 같은 기간 등락률을 뺀 값(%p)입니다. " + (EK.dedupe ? EKD_NOTE_ON : EKD_NOTE_OFF) + (st.rows.some(r => r.ret && (ekIqrText(r.ret.r5) || ekIqrText(r.ret.r21))) ? EK_IQR_NOTE : "") + (vAll ? EK_VOL_NOTE + EK_DVTOP_NOTE : "") + (st.rows.some(r => r.mv) ? EK_MV_NOTE : "") + " "
      + "레버리지 · 인버스는 평균을 내지 않습니다. 40% 넘게 움직여 확인 중인 ETF 는 뺍니다. 과거 등락의 집계일 뿐 앞으로의 움직임을 말해 주지 않으며 매수 · 매도 추천이 아닙니다."
      : (X.snapState === "failed" ? "시세 요약 파일을 읽지 못해 기간 수익률은 보이지 않습니다." : "기간 수익률은 시세 요약을 읽으면 함께 보입니다."))
    + (EKF.state === "ok" ? " 총보수(1년): 확인된 출처 값만 — 같은 지수 묶음 15개는 data/etf_fees.json(Bigdata.com ETF 요약, 원자료 FMP, 2026-12-26 UTC 받음), 그 밖은 ETF 구성 칸 파일(같은 출처, 2026-12-19 UTC 받음). 기준일은 출처에 없고, 운용사 공식 공시와 대조하지 않았습니다. 수집하지 않은 ETF 가 많아 종류별 평균은 내지 않습니다. 총보수는 등락률에 이미 들어 있습니다(따로 빼지 않음)."
      : EKF.state === "failed" ? " 총보수 파일을 읽지 못해 총보수 줄은 '미수집'으로 보입니다." : "")
    + " ETF 를 누르면 종목 정보 화면이, '종목 목록에서 보기'를 누르면 그 종류 ETF 만 거른 종목 목록이 열립니다.";
}
if (typeof document !== "undefined") { const st = document.createElement("style");
  st.textContent = "#xSecView.ekOn>:not(#sView):not(#ekBox){display:none!important}#ekList .eknb{white-space:nowrap}#ekSortRow .ekdl{display:inline-flex;align-items:center;gap:6px;min-height:40px}#ekSortRow .ekdl[hidden]{display:none}#ekDedupe{width:20px;height:20px}#ekList .stop span{overflow-wrap:anywhere}#ekList .ekfm{display:block;font-weight:400}#ekList .ekev{overflow-wrap:anywhere;white-space:normal;width:0;min-width:100%;text-align:right}#ekList .ekev>span{display:block}#ekList .ekms{margin:6px 0 2px;gap:4px 10px;flex-wrap:wrap}#ekList .ekms select{min-height:40px;max-width:100%}#ekList .ekdvt .ekdvgo{flex-basis:100%;margin-top:2px}"
    + "@media (min-width:820px){#ekList{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px 12px;align-items:start}}";
  document.head.appendChild(st); }
// ── ETF 종류별 표 내보내기 (2026-12-26 22:50 개발 작업, 로드맵 S · 21:10 메모의 다음 후보 "비교 표 내보내기에 ETF 종류별 표") ──
// "ETF 종류별" 보기의 카드를 지금 정렬 그대로 글 / 종류 표(CSV) / ETF 별 표(CSV)로 만들어 복사한다.
// 새 계산은 없다 — ekPaint 가 그린 ekStats · ekSort 값과 시세 요약(market_snapshot.json)의 r5 · r21 · chg 를 옮겨 적을 뿐이다. 저장하는 것은 없다.
// 섹터별 · 테마별의 "비교 표 내보내기"(secexport.js)는 ETF 종류별 보기에서 숨겨지므로(ekOn) 이 칸이 그 자리를 맡는다. CSV 칸 모양은 watchCsvCell(watch.js)을 그대로 쓴다.
const EKX_FMTS = [["text", "글"], ["csv", "종류 표(CSV)"], ["etf", "ETF 별 표(CSV)"]];
const EKX_K = [["r5", "5거래일", "d5"], ["r21", "21거래일", "d21"], ["chg", "전일 대비", "d1"]];
const ekxR2 = v => (v != null && isFinite(v) ? Math.round(v * 100) / 100 : null);
function ekxCell(v) {
  if (typeof watchCsvCell === "function") return watchCsvCell(v);
  if (v == null) return ""; if (typeof v === "number") return isFinite(v) ? String(v) : "";
  let t = String(v).replace(/\r\n?/g, "\n"); if (/^[=+\-@\t]/.test(t)) t = "'" + t;
  return /[",\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t;
}
const ekxCsv = out => out.map(a => a.map(ekxCell).join(",")).join("\n");
const ekxPp = v => ekPc(v).replace("%", "%p");
// ── 내보내기의 가운데 절반 (2026-12-31 18:50 개발 작업, 18:31 회차 남은 일 — 카드의 "가운데 절반"을 글 · CSV 로 옮김) ──
// 새 계산은 없다 — ekAgg 가 붙인 q1 · q3(ekIqr, ETF 8개 미만이면 null)을 옮겨 적는다. CSV 는 기존 열 위치를 지키려고 맨 뒤 6열.
// 섹터 · 테마 내보내기(secexport.js sexpIqrCells · sexpIqrLine)와 같은 열 이름 · 같은 꼴.
const EKX_IQR_HEAD = ["d5_middle_half_low_pct", "d5_middle_half_high_pct", "d5_middle_half_width_pp", "d21_middle_half_low_pct", "d21_middle_half_high_pct", "d21_middle_half_width_pp"];
function ekxIqrCells(ret) {
  const a = [];
  ["r5", "r21"].forEach(k => { const q = ret && ret[k], ok = !!(q && q.q1 != null && q.q3 != null && isFinite(q.q1) && isFinite(q.q3)); a.push(ok ? ekxR2(q.q1) : null, ok ? ekxR2(q.q3) : null, ok ? ekxR2(q.q3 - q.q1) : null); });
  return a;
}
function ekxIqrLine(ret) {
  if (!ret) return "";
  return [["r5", "5거래일"], ["r21", "21거래일"]].map(([k, w]) => { const t = ekIqrText(ret[k]); return t ? w + " " + t : ""; }).filter(Boolean).join(" · ");
}
// ── 내보내기 글의 많이 오른 · 내린 ETF (2026-12-31 20:50 개발 작업, 20:31 회차 남은 일 — 카드 줄(ekMoveLine)을 글로 옮김) ──
// 새 계산은 없다 — ekPaint 가 붙인 r.mv(ekMovesOf)를 옮겨 적는다. CSV 는 열을 늘리지 않는다(섹터 내보내기 secexport.js sexpMvLine 과 같은 꼴).
function ekxMvLine(mv) {
  if (!mv || (!mv.r5 && !mv.r21)) return "";
  const pc = v => (v < 0 ? "\u2212" : v > 0 ? "+" : "") + Math.abs(v).toFixed(1) + "%";
  const one = xs => (!xs || !xs.length ? "없음" : xs.map(x => x.sym + " " + pc(x.v)).join(" · "));
  return [["r5", "5거래일"], ["r21", "21거래일"]].map(([k, w]) => { const m = mv[k]; return m ? w + " 오름 " + one(m.up) + " / 내림 " + one(m.dn) : ""; }).filter(Boolean).join(" · ");
}
// ETF 하나의 시세 상태: [상태, 값 묶음 | null]
function ekxQ(snap, sym) { const q = snap && snap[sym]; return !snap ? ["no_snapshot", null] : !q ? ["no_quote", null] : q.check ? ["check", null] : ["ok", q]; }
// rows = ekSort 로 정렬한 종류 줄(ekStats 의 rows), fmt = "text" | "csv" | "etf"
// o = {snap 시세 요약 items | null, asOf 종가 기준일 | null, ref {r5, r21} SPY | null, sort 정렬 이름, etfs, aum, etfSource, seen 운용자산 저장 시각(UTC), snapSource}
function ekxText(rows, fmt, o) {
  if (!rows || !rows.length) return "";
  o = o || {}; const S = o.snap || null, has = !!(S && o.asOf), ref = o.ref || null;
  if (fmt === "csv") {
    const head = ["kind_id", "kind_by_fund_name", "etfs", "aum_busd", "aum_missing", "details", "largest"];
    EKX_K.forEach(k => head.push(k[2] + "_aumweighted_pct", k[2] + "_median_pct", k[2] + "_up", k[2] + "_down", k[2] + "_counted"));
    head.push("d5_vs_spy_pp", "d21_vs_spy_pp", "no_average", "price_missing", "check_excluded", "close_date");
    const hv = has && rows.some(r => r.vol !== undefined);   // 거래대금 칸(17:10): close_date 다음, 시세 요약 · 거래대금 셈이 있을 때만
    if (hv) head.push("day_dollar_volume_musd", "dollar_volume_share_pct", "dollar_volume_vs_aum_share_x", "day_turnover_pct", "volume_ratio_median", "etfs_volume_ge2x", "volume_etfs", "volume_missing");
    if (hv) head.push("dv_top1_ticker", "dv_top1_musd", "dv_top1_share_pct", "dv_top2_ticker", "dv_top2_musd", "dv_top2_share_pct", "dv_top3_ticker", "dv_top3_musd", "dv_top3_share_pct");   // 18:51 그날 거래대금이 큰 ETF(종류 안 %)
    if (o.dedupe) head.push("same_index_merged_by_fund_name");   // 켰을 때만 맨 끝에 한 칸(앞 칸 순서는 그대로)
    head.push.apply(head, EKX_IQR_HEAD);   // 18:50 가운데 절반 6칸 — 맨 뒤(앞 칸 순서 그대로)
    const out = [head];
    rows.forEach(r => {
      const a = [r.id, r.label, r.n, ekxR2(r.aum), r.aumMiss, r.details.map(d => d.t + " " + d.n).join(" / "), r.members.slice(0, 3).map(x => x.sym).join(" ")];
      EKX_K.forEach(k => { const q = has && r.ret ? r.ret[k[0]] : null; a.push.apply(a, q ? [ekxR2(q.wavg), ekxR2(q.median), q.up, q.down, q.n] : [null, null, null, null, null]); });
      const dv = k => { const q = has && r.ret ? r.ret[k] : null; return q && q.wavg != null && ref && ref[k] != null ? ekxR2(q.wavg - ref[k]) : null; };
      a.push(dv("r5"), dv("r21"), r.noavg ? "yes" : "no", has ? r.miss : null, has ? r.check : null, has ? o.asOf : null);
      if (hv) { const v = r.vol; a.push.apply(a, v ? [ekxR2(v.dv), ekxR2(v.dvShare), ekxR2(v.tilt), ekxR2(v.turn), ekxR2(v.vrMed), v.hot, v.n, v.miss] : [null, null, null, null, null, null, null, null]); a.push.apply(a, ekDvTopCells(v ? v.dvTop : null)); }
      if (o.dedupe) a.push((r.dups || []).map(g => g.label + ": " + g.syms.join(" ")).join(" / ") || null);
      a.push.apply(a, ekxIqrCells(has ? r.ret : null));
      out.push(a);
    });
    return ekxCsv(out);
  }
  if (fmt === "etf") {
    const out = [["kind_id", "kind_by_fund_name", "detail", "symbol", "name", "aum_busd", "d1_pct", "d5_pct", "d21_pct", "close_date", "price_status", "expense_ratio_pct"]];   // 총보수는 맨 끝 칸(02:10 추가, 미수집은 빈칸)
    const hv = has && rows.some(r => r.vol !== undefined);   // 17:31: 거래대금 4칸을 총보수 칸 뒤에(앞 12칸 순서 그대로), 시세 요약 · 거래대금 셈이 있을 때만
    if (hv) out[0].push("day_dollar_volume_musd", "dollar_volume_share_of_kind_pct", "day_turnover_pct", "volume_ratio");
    rows.forEach(r => r.members.forEach(x => {
      const [st, q] = ekxQ(S, x.sym);
      const a = [r.id, r.label, x.detail || null, x.sym, x.name || null, ekxR2(x.cap_b > 0 ? x.cap_b : null), q ? ekxR2(q.chg) : null, q ? ekxR2(q.r5) : null, q ? ekxR2(q.r21) : null, q ? o.asOf : null, st, o.fees && o.fees[x.sym] ? o.fees[x.sym].er : null];
      if (hv) { const e = r.vol ? ekEtfVol(x, q, r.vol.dv) : null; a.push.apply(a, e ? [ekxR2(e.dv), ekxR2(e.share), ekxR2(e.turn), ekxR2(e.vr)] : [null, null, null, null]); }
      out.push(a);
    }));
    return ekxCsv(out);
  }
  const L = ["미국 ETF 종류별 비교 — " + (o.sort || "운용자산 합 큰 순"),
    "수집된 ETF " + o.etfs + "개(운용자산 상위 100) · 종류 " + rows.length + "가지(펀드 이름 기준) · 운용자산 합 " + capText(o.aum) + " · " + (has ? o.asOf + " 종가 기준 · 실시간 아님" : "시세 요약 없음(수익률 빠짐)")];
  if (has && ref) L.push("SPY 같은 기간: 5거래일 " + ekPc(ref.r5) + " · 21거래일 " + ekPc(ref.r21));
  L.push("");
  rows.forEach((r, i) => {
    L.push((i + 1) + ". " + r.label + " — ETF " + r.n + "개 · 운용자산 합 " + capText(r.aum) + (r.aumMiss ? " (운용자산 모름 " + r.aumMiss + "개)" : ""));
    if (has && r.noavg) {
      L.push("   오르는 쪽 · 내리는 쪽 · 배수가 섞여 평균을 내지 않음. ETF 별:");
      r.members.forEach(x => { const [st, q] = ekxQ(S, x.sym); const e = q && r.vol ? ekEtfVol(x, q, r.vol.dv) : null; L.push("   - " + x.sym + (q ? " 5거래일 " + ekPc(q.r5) + " · 21거래일 " + ekPc(q.r21) + (e ? " · " + ekEtfVolText(e) : "") : st === "check" ? " 큰 변동이라 확인 중" : " 시세 요약 없음")); });
    } else if (has && r.ret) {
      L.push("   " + EKX_K.map(k => { const q = r.ret[k[0]]; return !q ? k[1] + " 값 없음" : k[1] + " " + ekPc(q.wavg) + "(가운데 " + ekPc(q.median) + ", 오름 " + q.up + " · 내림 " + q.down + (k[0] !== "chg" && ref && ref[k[0]] != null && q.wavg != null ? ", SPY 대비 " + ekxPp(q.wavg - ref[k[0]]) : "") + ")"; }).join(" · "));
      const iq = ekxIqrLine(r.ret); if (iq) L.push("   " + iq);
      if (o.dedupe && r.dups && r.dups.length) L.push("   같은 지수로 묶어 한 번만 셈: " + r.dups.map(g => g.label + " " + g.rep + "(" + g.syms.slice(1).join(" · ") + " 함께)").join(" / "));
      if (r.miss || r.check) L.push("   " + [r.miss ? "시세 요약 없음 " + r.miss + "개" : "", r.check ? "큰 변동이라 확인 중 " + r.check + "개 뺌" : ""].filter(Boolean).join(" · "));
    }
    const mvl = has ? ekxMvLine(r.mv) : ""; if (mvl) L.push("   많이 오른 · 내린 ETF " + mvl);   // 20:50
    if (has && r.vol) { const v = r.vol; L.push("   거래대금 " + ekDv(v.dv) + (v.dvShare != null ? " · 전체 ETF 의 " + v.dvShare.toFixed(1) + "%" : "") + (v.tilt != null ? " (운용자산 비중의 " + v.tilt.toFixed(2) + "배)" : "") + " · 하루 회전율 " + ekTurnText(v.turn) + " · 거래량 배수 가운데 " + (v.vrMed != null ? v.vrMed.toFixed(2) + "배" : "–") + " · 평소 2배 이상 " + v.hot + "개" + (v.miss ? " · 값 없음 " + v.miss + "개" : "")); const tt = ekDvTopText(v.dvTop); if (tt) L.push("   그날 거래대금이 큰 ETF " + tt); }
    else if (has && r.vol === null) L.push("   거래대금 값 없음");
    L.push("   세부(숫자는 ETF 수): " + r.details.map(d => d.t + " " + d.n).join(", "));
    if (o.fees) { const f = ekfOf(r.members, o.fees); L.push("   총보수(1년, 확인된 " + f.known.length + " / " + f.n + "개): " + (f.known.length ? f.known.map(k => k.sym + " " + ekfPct(k.er)).join(" · ") : "아직 수집 안 됨")); }
    L.push("   운용자산 큰 ETF: " + r.members.slice(0, 3).map(x => x.sym + " " + capText(x.cap_b)).join(" · "));
  });
  L.push("");
  L.push("ETF 종류는 운용사 · 거래소의 공식 분류가 아니라 펀드 정식 이름에 든 낱말로 나눈 것입니다.");
  if (has) L.push("수익률: " + o.asOf + " 종가를 5거래일 · 21거래일 · 하루 전 종가와 견준 값(분할 조정, 분배금 미반영). '가중'은 운용자산으로 무게를 준 평균, '가운데'는 ETF 들의 가운데 값, 'SPY 대비'는 가중 평균 − SPY 같은 기간 등락률(%p). " + (o.dedupe ? "같은 지수 ETF 는 한 번만 셌습니다(펀드 이름 기준 묶음 · 운용자산이 가장 큰 ETF 의 값, 무게는 묶음 운용자산 합). " : "같은 지수를 따르는 ETF(VOO · SPY · IVV 등)는 따로 셉니다. ") + "40% 넘게 움직여 확인 중인 ETF 는 뺍니다.");
  if (has && rows.some(r => !r.noavg && ekxIqrLine(r.ret))) L.push(EK_IQR_NOTE.trim());
  if (has && rows.some(r => ekxMvLine(r.mv))) L.push(EK_MV_NOTE.trim());   // 20:50
  if (has && rows.some(r => r.vol)) L.push("거래대금: " + o.asOf + " 하루의 종가 × 거래량(근사)을 ETF 마다 더한 값(같은 지수 ETF 도 모두 셈). '운용자산 비중의 몇 배' = 수집 ETF 전체 거래대금 중 비율 ÷ 운용자산 중 비율, '하루 회전율' = 거래대금 ÷ 운용자산, 거래량 배수 = 그날 거래량 ÷ 직전 20거래일 평균의 가운데 값. '그날 거래대금이 큰 ETF'는 종류 안 거래대금 큰 3개(% = 종류 거래대금 중 비중). 하루치 거래일 뿐 돈의 들고 남(설정 · 환매) · 앞으로의 움직임을 뜻하지 않으며 순위 · 추천이 아닙니다.");
  if (o.fees) L.push("총보수: 확인된 출처 값만(Bigdata.com ETF 요약, 원자료 FMP · 기준일 출처에 없음 · 운용사 공시와 대조 안 함). 미수집 ETF 가 많아 평균을 내지 않습니다.");
  L.push("과거 등락의 집계일 뿐 앞으로의 움직임을 뜻하지 않습니다. 순서는 고른 정렬일 뿐 추천 순위가 아닙니다.");
  L.push("운용자산 출처: " + (o.etfSource || "etfdb") + (o.seen ? " " + o.seen + " UTC 저장본(기준일은 출처에 적혀 있지 않음)" : ""));
  if (has && o.snapSource) L.push("종가 출처: " + String(o.snapSource).split(" — ")[0]);
  L.push(typeof XEX_FOOT !== "undefined" ? XEX_FOOT : "본 데이터는 실시간이 아닐 수 있으며, 투자 판단을 위한 매수·매도 추천이 아닙니다.");
  return L.join("\n");
}
// 2027-01-02 04:10 개발 작업: "앱으로 보내기"(휴대폰 공유 창). 공유 창 제목 — "ETF 종류별 표" · 고른 형식(글이면 빠짐) · 종류 N가지 / ETF N개 · 같은 지수 한 번만이면 그 표시.
// EKX_FMTS 에 없는 형식 · 0 · 숫자 아님은 그 칸 빠짐. bvsexport.js bxvShareTitle 과 같은 모양
function ekxShareTitle(fmt, n, dedupe) {
  const hit = EKX_FMTS.find(x => x[0] === fmt), parts = ["ETF 종류별 표"], k = Math.floor(Number(n));
  if (hit && fmt !== "text") parts.push(hit[1]);
  if (hit && isFinite(k) && k > 0) parts.push(fmt === "etf" ? "ETF " + k + "개" : "종류 " + k + "가지");
  if (dedupe === true) parts.push("같은 지수 한 번만");
  return parts.join(" · ");
}
// 공유 결과: err 없으면 "ok" · AbortError(공유 창 닫음) "cancel" · 그 밖(막힌 곳 · 공유 기능 없음) "copy". bvsexport.js bxvShareOutcome 과 같은 규칙
function ekxShareOutcome(err) {
  if (err == null) return "ok";
  const nm = typeof err === "string" ? err : err && err.name;
  return nm === "AbortError" ? "cancel" : "copy";
}
let ekxPaint = () => {};
if (typeof document !== "undefined") (() => {
  const mk = (tag, id, cls, text) => { const e = document.createElement(tag); if (id) e.id = id; if (cls) e.className = cls; if (text != null) e.textContent = text; if (tag === "button") e.type = "button"; return e; };
  const css = mk("style"); css.textContent = "#ekxBox{display:flex;flex-direction:column;gap:8px;margin:0 0 10px}#ekxBox>.wbtn{align-self:flex-start}#ekxBox .seg{flex-wrap:wrap}#ekxBox .seg button{min-height:40px}#ekxBox .ekxa{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px}#ekxBox p{overflow-wrap:anywhere}#ekxBox textarea{width:100%;box-sizing:border-box;font-size:13px}"; document.head.appendChild(css);
  const SHUT = "ETF 종류별 표 내보내기 ▾", box = mk("section", "ekxBox", "wxbox"), btn = mk("button", "ekxBtn", "wbtn", SHUT), panel = mk("div", "ekxPanel", "wxpanel");
  box.setAttribute("aria-label", "ETF 종류별 표 내보내기"); panel.hidden = true; btn.setAttribute("aria-expanded", "false"); btn.setAttribute("aria-controls", "ekxPanel");
  let fmt = "text", now = null;
  const seg = mk("div", "", "seg"); seg.setAttribute("role", "group"); seg.setAttribute("aria-label", "내보낼 모양");
  EKX_FMTS.forEach(([v, w]) => { const b = mk("button", "", "", w); b.dataset.ekxf = v; b.setAttribute("aria-pressed", String(v === fmt)); b.addEventListener("click", () => { fmt = v; [...seg.children].forEach(c => c.setAttribute("aria-pressed", String(c === b))); fill(); }); seg.appendChild(b); });
  const ta = mk("textarea", "ekxText"); ta.readOnly = true; ta.rows = 9; ta.spellcheck = false; ta.setAttribute("aria-label", "내보낼 글");
  const acts = mk("div", "", "ekxa"), copy = mk("button", "ekxCopy", "wbtn on", "복사"), share = mk("button", "ekxShare", "wbtn", "앱으로 보내기"), say = mk("span", "ekxState", "wqstate"), note = mk("p", "ekxNote", "wqnote"); say.setAttribute("role", "status");
  share.hidden = typeof navigator === "undefined" || typeof navigator.share !== "function";   // 공유 기능이 없는 브라우저(대개 PC)에서는 숨김
  acts.append(copy, share, say); panel.append(seg, ta, acts, note); box.append(btn, panel);
  function fill() {
    if (panel.hidden || !now) return;
    const D = (typeof X !== "undefined" && X.data) || {}, snap = now.snapOk ? X.snap : null;
    const t = ekxText(now.rows, fmt, { snap: snap ? snap.items : null, asOf: snap ? snap.as_of : null, ref: now.ref, sort: now.sort, etfs: now.st.etfs, aum: now.st.aum, etfSource: D.etf_source || "etfdb", seen: D.etf_seen_utc || "", snapSource: snap ? snap.source : "", dedupe: !!now.dedupe, fees: EKF.state === "ok" ? EKF.m : null });
    if (ta.value !== t) { ta.value = t; ta.scrollTop = 0; say.textContent = ""; }
    ta.style.whiteSpace = fmt === "text" ? "pre-wrap" : "pre"; copy.disabled = !t; share.disabled = !t;
    const n = fmt === "etf" ? now.rows.reduce((s, r) => s + r.n, 0) : now.rows.length;
    note.textContent = "지금 정렬 그대로 " + (fmt === "etf" ? "ETF " + n + "개(종류 차례 · 종류 안은 운용자산 큰 순)" : "종류 " + n + "가지") + " · "
      + (snap ? snap.as_of + " 종가 기준 · 실시간 아님" : "시세 요약이 없어 수익률은 빠짐")
      + (fmt === "text" ? " · 기준일 · 출처가 글에 함께 들어감" : " · 표 프로그램에 붙여 넣을 때. 수익률은 %, 운용자산은 10억 달러, 없는 값은 빈칸" + (fmt === "etf" ? ", price_status: ok 값 있음 · no_quote 시세 요약 없음 · check 큰 변동이라 확인 중, expense_ratio_pct = 총보수(%, 미수집은 빈칸)" + (snap && now.rows.some(r => r.vol !== undefined) ? ", 그 뒤 거래대금 4칸: 하루 거래대금(백만 달러) · 종류 안 비중(%) · 하루 회전율(% = 거래대금 ÷ 운용자산) · 거래량 배수(직전 20거래일 평균 대비)" : "") : ", 레버리지 · 인버스는 no_average = yes(평균 칸 빈칸), 맨 뒤 middle_half 6칸 = 가운데 절반(ETF 등락률 아래 25% · 위 25% · 폭, ETF 8개 미만 종류는 빈칸)" + (snap && now.rows.some(r => r.vol) ? ", 거래대금 8칸 뒤 dv_top1~3 = 그날 거래대금이 큰 ETF(티커 · 백만 달러 · 종류 거래대금 중 %, 하루치 · 순위 아님)" : "")))
      + " · 종류는 펀드 이름 기준(운용사 공식 분류 아님)";
  }
  btn.addEventListener("click", () => { panel.hidden = !panel.hidden; btn.setAttribute("aria-expanded", String(!panel.hidden)); btn.textContent = panel.hidden ? SHUT : "ETF 종류별 표 내보내기 접기 ▴"; say.textContent = ""; fill(); });
  // 복사 도우미(복사 단추 · 보내기가 막혔을 때 함께 씀)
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
  // 앱으로 보내기(2027-01-02 04:10): 글상자와 같은 글(고른 형식 · 정렬 그대로)을 휴대폰 공유 창으로. 닫으면 취소 알림만, 막히면 같은 글을 대신 복사
  share.addEventListener("click", async () => {
    const t = ta.value; if (!t) { say.textContent = "보낼 글이 없습니다."; say.className = "wqstate warn"; return; }
    const n = !now ? 0 : fmt === "etf" ? now.rows.reduce((s, r) => s + r.n, 0) : now.rows.length;
    let err = null;
    try { if (typeof navigator.share !== "function") throw new Error("no share"); await navigator.share({ title: ekxShareTitle(fmt, n, !!(now && now.dedupe)), text: t }); } catch (x) { err = x || new Error("share failed"); }
    const r = ekxShareOutcome(err);
    if (r === "ok") { say.textContent = "공유 창으로 보냈습니다(고른 앱에서 확인해 주세요)."; say.className = "wqstate ok"; return; }
    if (r === "cancel") { say.textContent = "보내기를 취소했습니다."; say.className = "wqstate"; return; }
    const ok = await copyText(t);
    say.textContent = ok ? "이 화면에서는 앱으로 보내기가 막혀 대신 복사했습니다. 붙여 넣으면 됩니다." : "앱으로 보내기와 자동 복사가 모두 막혔습니다. 글상자를 길게 눌러 ‘전체 선택 → 복사’ 해 주세요."; say.className = "wqstate " + (ok ? "ok" : "warn");
  });
  ekxPaint = (rows, info) => {
    now = Object.assign({ rows }, info);
    const list = document.getElementById("ekList"); if (list && box.nextElementSibling !== list) list.before(box);
    box.hidden = !rows.length; fill();
  };
})();
if (typeof module !== "undefined") module.exports = { ekAgg, ekStats, ekSort, ekxText, EKX_FMTS, ekIdxKey, ekDedupe, EKD_RULES, ekfOf, ekfPct, ekVolAll, ekVolOne, ekTurnText, ekEtfVol, ekEtfVolText, EK_SORTS, EK_SNAP_SORTS, ekMemSort, EK_MSORTS, ekDvTop, ekDvTopText, ekDvTopCells, ekIqr, ekIqrText, EK_IQR_MIN, ekxIqrCells, ekxIqrLine, EKX_IQR_HEAD, EK_IQR_SORTS, ekIqrWidth, ekIqrSortOf, ekMoveTop, ekMovesOf, ekMoveLine, EK_MV_TOP, EK_MV_NOTE, ekxMvLine, ekxShareTitle, ekxShareOutcome };
