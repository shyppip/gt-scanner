// 렌즈 탭 보완 2 — 받은 개념서(다섯 렌즈)의 앱 구현 노트 중 lens.js 에 없던 것.
// 내재변동성 이력(IV Rank·Percentile), 미결제약정, 옵션 체결 흐름, 실적일 변동폭, PER 이력·동종업계, 패턴 후보, 시장 폭, 매매 기록, 보유 종목, 옵션 매도 스트레스, 절세 계좌.
// 계산 함수는 화면 없이 node 로 시험할 수 있다. 모든 값은 문서의 식과 기준을 계산한 것이며 매수·매도 추천이 아니다.

// ── 옵션 값(블랙-숄즈, 배당 없음 가정 — 미국식 옵션에는 근사) ──
function l2Ncdf(x) { const t = 1 / (1 + 0.2316419 * Math.abs(x)), d = 0.3989423 * Math.exp(-x * x / 2), p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return x > 0 ? 1 - p : p; }
function l2Bs(S, K, T, r, sig, type) {
  if (!(T > 0) || !(sig > 0)) return Math.max(0, type === "P" ? K - S : S - K);
  const d1 = (Math.log(S / K) + (r + sig * sig / 2) * T) / (sig * Math.sqrt(T)), d2 = d1 - sig * Math.sqrt(T);
  return type === "P" ? K * Math.exp(-r * T) * l2Ncdf(-d2) - S * l2Ncdf(-d1) : S * l2Ncdf(d1) - K * Math.exp(-r * T) * l2Ncdf(d2);
}
// 옵션 값에서 내재변동성을 거꾸로 구한다(이분법). 값이 내재가치보다 작거나 풀 수 없으면 null
function l2Iv(price, S, K, T, r, type) {
  if (!(price > 0) || !(S > 0) || !(K > 0) || !(T > 0)) return null; const intr = Math.max(0, type === "P" ? K * Math.exp(-r * T) - S : S - K * Math.exp(-r * T)); if (price <= intr + 1e-6) return null;
  let lo = 0.01, hi = 6; if (l2Bs(S, K, T, r, hi, type) < price) return null;
  for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (l2Bs(S, K, T, r, m, type) > price) hi = m; else lo = m; } return (lo + hi) / 2;
}
// ── IV 이력: 지난 1년의 월물(셋째 금요일 만기) 등가격 콜 일봉으로 날마다 IV 를 다시 계산한다 ──
function l2ThirdFriday(y, m) { const d = new Date(Date.UTC(y, m, 1)), first = (5 - d.getUTCDay() + 7) % 7 + 1; return new Date(Date.UTC(y, m, first + 14)).toISOString().slice(0, 10); }
function l2Step(px) { return px < 5 ? 0.5 : px < 25 ? 1 : px < 200 ? 5 : px < 1000 ? 10 : 50; }
function l2Occ(root, exp, type, strike) { return root + exp.slice(2, 4) + exp.slice(5, 7) + exp.slice(8, 10) + type + String(Math.round(strike * 1000)).padStart(8, "0"); }
// daily = [{t:"YYYY-MM-DD…", c}] 오래된 것부터. 만기마다 '만기 35일 전 종가' 둘레의 행사가 5개를 후보로 만든다
function l2IvPlan(sym, daily, now) {
  if (!daily || daily.length < 60) return []; const t0 = new Date(now), out = [], closeAt = day => { let c = null; for (let i = daily.length - 1; i >= 0; i--) if (daily[i].t.slice(0, 10) <= day) { c = daily[i].c; break; } return c; };
  const today = new Date(now).toISOString().slice(0, 10);
  for (let k = -12; k <= 2; k++) { const dt = new Date(Date.UTC(t0.getUTCFullYear(), t0.getUTCMonth() + k, 1)), exp = l2ThirdFriday(dt.getUTCFullYear(), dt.getUTCMonth()), set = new Set();
    [50, 43, 36, 29, 22].forEach(back => { const ref = new Date(Date.parse(exp) - back * 86400000).toISOString().slice(0, 10); if (ref > today) { const px = daily[daily.length - 1].c, st = l2Step(px), mid = Math.round(px / st) * st; [-1, 0, 1].forEach(j => set.add(mid + j * st)); return; } const px = closeAt(ref); if (px > 0) { const st = l2Step(px); set.add(Math.round(px / st) * st); } });
    if (new Date(Date.parse(exp) - 50 * 86400000).toISOString().slice(0, 10) > today || !set.size) continue;
    out.push({ exp, from: new Date(Date.parse(exp) - 55 * 86400000).toISOString().slice(0, 10), syms: (() => { const v = [...set].filter(x => x > 0).sort((p, q) => p - q), lo = v[0], hi = v[v.length - 1], st = l2Step(hi), gap = Math.max(st, Math.ceil((hi - lo) / 8 / st) * st), all = new Set(v); for (let x = lo; x <= hi + 1e-9; x += gap) all.add(Math.round(x / st) * st); return [...all].sort((p, q) => p - q).slice(0, 12).map(x => l2Occ(sym, exp, "C", x)); })() }); }
  return out;
}
// bars = { OCC기호: [{t,c,v}] }. 날마다 만기까지 20~50일 남은 월물 중 종가에 가장 가까운 행사가의 콜 종가로 IV 를 구한다
function l2IvSeries(bars, daily, r) {
  const byDay = {}; Object.keys(bars || {}).forEach(k => { const m = /^([A-Z.]{1,6})(\d{2})(\d{2})(\d{2})C(\d{8})$/.exec(k); if (!m) return; const exp = "20" + m[2] + "-" + m[3] + "-" + m[4], K = +m[5] / 1000;
    (bars[k] || []).forEach(b => { const d = String(b.t).slice(0, 10); (byDay[d] = byDay[d] || []).push({ exp, K, c: +b.c, v: +b.v || 0 }); }); });
  const out = []; (daily || []).forEach(row => { const d = row.t.slice(0, 10), list = byDay[d]; if (!list) return; let best = null;
    list.forEach(o => { const dte = (Date.parse(o.exp) - Date.parse(d)) / 86400000; if (dte < 20 || dte > 50 || !(o.c > 0)) return; const score = Math.abs(o.K / row.c - 1) + Math.abs(dte - 35) / 1000; if (!best || score < best.score) best = { o, dte, score }; });
    if (!best || Math.abs(best.o.K / row.c - 1) > 0.08) return; const iv = l2Iv(best.o.c, row.c, best.o.K, best.dte / 365, r == null ? 0.04 : r, "C"); if (iv != null && iv < 5) out.push({ d, iv, K: best.o.K, dte: Math.round(best.dte) }); });
  return out;
}
// 문서 제20장: IV Rank = (현재 − 1년 최저) ÷ (1년 최고 − 1년 최저) × 100, IV Percentile = 1년 중 현재보다 낮았던 날의 비율
function l2IvRank(series, cur) {
  if (!series || series.length < 40) return null; const v = series.map(x => x.iv), now = cur != null ? cur : v[v.length - 1], mn = Math.min(...v), mx = Math.max(...v); if (!(mx > mn)) return null;
  const rank = Math.max(0, Math.min(100, (now - mn) / (mx - mn) * 100)), pct = v.filter(x => x < now).length / v.length * 100;
  return { cur: now, min: mn, max: mx, rank, pct, n: v.length, from: series[0].d, to: series[series.length - 1].d, gap: Math.abs(rank - pct) };
}
// 문서 도표 63: 방향 전망 × IV Rank 로 고르는 전략
const L2_MATRIX = { "강세": ["롱콜(45일 이상) / 콜 데빗 스프레드", "풋 크레딧 스프레드 / 현금담보 풋매도"], "완만·보합": ["캘린더 스프레드", "커버드콜 / 풋 크레딧 스프레드"], "박스권": ["(수익 원천 부족 — 관망)", "아이언 콘도르"], "약세": ["롱풋 / 베어 풋 스프레드", "콜 크레딧 스프레드"], "큰 변동·방향 모름": ["롱 스트래들 / 스트랭글", "비대칭 버터플라이(비용 절감형)"], "보유주식 헤지": ["프로텍티브 풋", "칼라(보호풋 + 커버드콜)"] };
function l2Matrix(rank) { const col = rank == null ? null : rank < 30 ? 0 : rank > 50 ? 1 : -1; return { col, zone: col === 0 ? "IV Rank 30 미만 — 옵션이 싸다(매수 전략)" : col === 1 ? "IV Rank 50 초과 — 옵션이 비싸다(매도 전략)" : col === -1 ? "IV Rank 30~50 — 중립(방향 전략 또는 관망)" : null, rows: Object.keys(L2_MATRIX).map(k => ({ view: k, pick: col == null || col < 0 ? L2_MATRIX[k].join("  |  ") : L2_MATRIX[k][col] })) }; }
// ── 실적일: SEC 제출 목록에서 8-K 항목 2.02(실적 발표)만 고른다 ──
function l2EarnDates(payload) {
  const js = v => { if (v && typeof v === "object") return v; try { return JSON.parse(String(v)); } catch (e) { return null; } };
  let o = js(payload); if (!o) return null; if (typeof o.body === "string") { if (o.status !== 200) return null; o = js(o.body); if (!o) return null; }
  const r = o.filings && o.filings.recent; if (!r || !Array.isArray(r.form)) return null; const out = [];
  for (let i = 0; i < r.form.length; i++) { if (r.form[i] !== "8-K" || !/(^|,)2\.02(,|$)/.test(String(r.items[i] || ""))) continue; const acc = Date.parse(r.acceptanceDateTime[i]); if (!isFinite(acc)) continue;
    const et = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }).formatToParts(new Date(acc)).reduce((a, p) => (a[p.type] = p.value, a), {});
    const hm = (+et.hour % 24) * 60 + +et.minute; out.push({ date: et.year + "-" + et.month + "-" + et.day, when: hm >= 960 ? "after" : hm < 570 ? "before" : "during" }); }
  return { dates: out, sic: o.sicDescription || "", name: o.name || "" };
}
// SEC 2.02 공시에는 분기 실적이 아닌 것(TSLA 인도량, CRWD 구조조정)도 섞인다. 사람이 확인한 발표일(data/earn_days.json 의 한 종목 항목)이 있으면 그것만 남긴다.
// 확인한 날(checked, YYYY-MM-DD)보다 새 공시는 아직 확인 전이라 그대로 두고, 가장 오래된 확인일보다 옛 공시는 섞임이 확인된 종목(left_out)만 뺀다.
function l2EarnClean(dates, item, checked) {
  const K = item && Array.isArray(item.days) ? item.days.map(x => x.d) : []; if (!Array.isArray(dates) || !K.length) return { dates: dates || [], cut: 0 };
  const ok = new Set(K), old = K.reduce((a, b) => (a < b ? a : b)), out = dates.filter(e => ok.has(e.date) || e.date > checked || (e.date < old && !item.left_out));
  return { dates: out, cut: dates.filter(e => e.date >= old && e.date <= checked && !ok.has(e.date)).length };
}
// 실적일의 실제 변동: 장 마감 뒤 발표면 다음 거래일 종가 ÷ 발표일 종가, 그 밖에는 발표일 종가 ÷ 전 거래일 종가
function l2EarnMoves(dates, daily, max) {
  const idx = {}; (daily || []).forEach((r, i) => { idx[r.t.slice(0, 10)] = i; }); const out = [];
  (dates || []).forEach(e => { let i = idx[e.date]; if (i == null) return; const a = e.when === "after" ? i : i - 1, b = a + 1; if (a < 0 || b >= daily.length) return; out.push({ date: e.date, when: e.when, move: (daily[b].c / daily[a].c - 1) * 100, gap: (daily[b].o / daily[a].c - 1) * 100, pre30: a >= 21 ? (daily[a].c / daily[a - 21].c - 1) * 100 : null, post5: b + 4 < daily.length ? (daily[b + 4].c / daily[b].c - 1) * 100 : null }); });
  const list = out.slice(0, max || 8), abs = list.map(x => Math.abs(x.move)); return { list, avgAbs: abs.length ? abs.reduce((s, x) => s + x, 0) / abs.length : null, n: list.length };
}
// 문서 제23장: 예상 변동폭 ÷ 과거 실적일 평균 변동폭. 1.2 초과 = 옵션이 과거보다 비싸다, 0.8 미만 = 싸다
function l2EmVsHist(emPct, hist) { if (!(emPct > 0) || !hist || !(hist.avgAbs > 0) || hist.n < 4) return null; const r = emPct / hist.avgAbs; return { ratio: r, verdict: r > 1.2 ? "과거 대비 비쌈 — 문서: 매도 계열 우위" : r < 0.8 ? "과거 대비 쌈 — 문서: 매수 계열 우위" : "과거와 비슷" }; }
// IV 가 줄었을 때(문서 기본: −40%) 등가격 스트래들 값이 얼마가 되는가. 주가는 그대로, 하루 지남
function l2Crush(S, K, dte, ivC, ivP, cut) { if (!(ivC > 0)) return null; const T0 = dte / 365, T1 = Math.max(0.5, dte - 1) / 365, p = ivP > 0 ? ivP : ivC, k = 1 - (cut == null ? 0.4 : cut), v0 = l2Bs(S, K, T0, 0.04, ivC, "C") + l2Bs(S, K, T0, 0.04, p, "P"), v1 = l2Bs(S, K, T1, 0.04, ivC * k, "C") + l2Bs(S, K, T1, 0.04, p * k, "P"); return { before: v0, after: v1, lossPct: (v1 / v0 - 1) * 100 }; }
// ── 밸류에이션(제2장): 직전 회계연도 EPS(공시된 날 이후에만 씀)로 주마다 PER 을 만들어 자기 이력의 백분위를 본다 ──
function l2AnnualEps(payload) {
  const js = v => { if (v && typeof v === "object") return v; try { return JSON.parse(String(v)); } catch (e) { return null; } };
  let o = js(payload); if (!o) return []; if (typeof o.body === "string") { if (o.status !== 200) return []; o = js(o.body); if (!o) return []; }
  const u = o.units && o.units[Object.keys(o.units)[0]]; if (!Array.isArray(u)) return []; const by = {};
  u.forEach(x => { if (!x || !x.start || !x.end || !x.filed || !isFinite(+x.val)) return; const days = (Date.parse(x.end) - Date.parse(x.start)) / 86400000; if (days < 340 || days > 380) return; if (!by[x.end] || x.filed < by[x.end].filed) by[x.end] = { end: x.end, val: +x.val, filed: x.filed }; });
  return Object.values(by).sort((a, b) => (a.end < b.end ? -1 : 1));
}
function l2PerHistory(annual, weekly, px) {
  if (!annual || annual.length < 2 || !weekly || weekly.length < 52) return null; const ser = [];
  weekly.forEach(w => { const d = w.t.slice(0, 10); let e = null; for (let i = annual.length - 1; i >= 0; i--) if (annual[i].filed <= d) { e = annual[i]; break; } if (e && e.val > 0) ser.push(w.c / e.val); });
  const last = annual[annual.length - 1]; if (ser.length < 52 || !(last.val > 0) || !(px > 0)) return { cur: last.val > 0 && px > 0 ? px / last.val : null, n: ser.length, pct: null, eps: last.val, epsEnd: last.end };
  const cur = px / last.val, s = ser.slice().sort((a, b) => a - b), q = p => s[Math.min(s.length - 1, Math.floor(p * s.length))];
  return { cur, pct: s.filter(x => x < cur).length / s.length * 100, lo: s[0], hi: s[s.length - 1], med: q(0.5), n: ser.length, years: ser.length / 52, eps: last.val, epsEnd: last.end };
}
// 동종업계: peers = [{sym, eps, px}] → PER 중앙값과 이 종목의 위치
function l2PeerPer(peers, sym, myPer) { const v = (peers || []).filter(p => p.sym !== sym && p.eps > 0 && p.px > 0).map(p => ({ sym: p.sym, per: p.px / p.eps })).filter(p => p.per < 500).sort((a, b) => a.per - b.per); if (v.length < 3) return { n: v.length, med: null }; const med = v.length % 2 ? v[(v.length - 1) / 2].per : (v[v.length / 2 - 1].per + v[v.length / 2].per) / 2; return { n: v.length, med, pct: myPer > 0 ? v.filter(p => p.per < myPer).length / v.length * 100 : null, list: v }; }
// 유형 분류(제2장) — 문서에 숫자 기준이 없어 이 화면이 정한 규칙. 사용자가 고르면 그 값을 쓴다
function l2Type(m) {
  if (!m) return null; if (m.ni != null && m.ni <= 0) return "턴어라운드"; if (m.revGrowthY != null && m.revGrowthY >= 20) return "고성장 기술주"; if (m.payout != null && m.payout >= 40) return "배당·인컴형";
  if (m.cyclical) return "경기민감·순환주"; if (m.roe != null && m.roe >= 17 && m.fcfMargin != null && m.fcfMargin >= 10) return "퀄리티 복리기업"; return null;
}
const L2_TYPES = { "고성장 기술주": ["매출 성장률(전년 대비)", "Rule of 40", "희석 주식 수 증가율"], "퀄리티 복리기업": ["ROE(ROIC 대신)", "FCF 마진", "FCF 전환율"], "경기민감·순환주": ["PER 의 자기 이력 위치(낮을 때가 고점일 수 있음)", "매출 성장률 방향", "30주선 국면"], "배당·인컴형": ["배당성향", "FCF 로 배당을 덮는 배수", "희석 주식 수 증가율"], "턴어라운드": ["순이익이 흑자로 돌아섰는가", "영업현금흐름", "희석 주식 수 증가율"] };
// ── 패턴(제16·17장) — 문서 값 고정, 후보만 제시 ──
// 컵: 선행 상승 30% 이상, 7주 이상, 깊이 12~33%, 좌우 고점 차 5% 이내. 손잡이: 깊이 ≤ 컵 깊이의 1/3, 1~2주, 평균 거래량 < 컵 구간 평균
function l2Cup(weekly) {
  const w = weekly || [], n = w.length; if (n < 40) return null; let best = null;
  for (let L = Math.max(20, n - 70); L < n - 7; L++) { let isHi = true; for (let j = Math.max(0, L - 4); j <= Math.min(n - 1, L + 4); j++) if (j !== L && w[j].h > w[L].h) { isHi = false; break; } if (!isHi) continue;
    let lo0 = Infinity; for (let j = Math.max(0, L - 26); j < L; j++) lo0 = Math.min(lo0, w[j].l); const prior = (w[L].h / lo0 - 1) * 100; if (prior < 30) continue;
    for (let R = L + 7; R < n; R++) { if (Math.abs(w[R].h / w[L].h - 1) > 0.05) continue; let lo = Infinity, over = false, volSum = 0; for (let j = L + 1; j < R; j++) { lo = Math.min(lo, w[j].l); if (w[j].h > w[L].h * 1.05) over = true; } if (over) continue; for (let j = L; j <= R; j++) volSum += w[j].v;
      const depth = (1 - lo / w[L].h) * 100; if (depth < 12 || depth > 33) continue; const after = n - 1 - R; if (after > 3) continue;
      let handle = null; if (after >= 1 && after <= 2) { let hl = Infinity, hv = 0; for (let j = R + 1; j < n; j++) { hl = Math.min(hl, w[j].l); hv += w[j].v; } const hd = (1 - hl / w[R].h) * 100; handle = { weeks: after, depth: hd, okDepth: hd <= depth / 3, okVol: hv / after < volSum / (R - L + 1) }; }
      const c = { left: w[L].t.slice(0, 10), right: w[R].t.slice(0, 10), weeks: R - L, depth, prior, leftHigh: w[L].h, rightHigh: w[R].h, handle, pivot: handle ? Math.max(...w.slice(R, n).map(x => x.h)) : w[R].h }; if (!best || c.right > best.right || (c.right === best.right && c.weeks > best.weeks)) best = c; } }
  return best;
}
// 바닥 횟수: 2단계가 시작된 뒤(주가가 오르는 30주선 위로 올라선 주) 고점에서 12% 이상 내렸다가 그 고점을 다시 넘은 횟수 + 진행 중인 조정
function l2BaseCount(weekly, lsSma) {
  const w = weekly || [], n = w.length; if (n < 40) return null; const c = w.map(r => r.c), ma = lsSma(c, 30); let start = null;
  for (let i = n - 1; i >= 34; i--) { const up = ma[i] != null && ma[i - 4] != null && ma[i] > ma[i - 4] && c[i] > ma[i]; if (!up) { start = i + 1; break; } } if (start == null) start = 34; if (start >= n) return { count: 0, since: null, open: false };
  let peak = w[start].h, low = peak, count = 0, inBase = false; for (let i = start; i < n; i++) { if (w[i].h > peak) { if (inBase) { count++; inBase = false; } peak = w[i].h; low = peak; } else { low = Math.min(low, w[i].l); if (!inBase && (1 - low / peak) * 100 >= 12) inBase = true; } }
  return { count: count + (inBase ? 1 : 0), since: w[start].t.slice(0, 10), open: inBase };
}
// 다이버전스: 확정된 스윙(k=5) 두 개의 가격과 RSI 방향을 비교. 일반 = 추세 반전 쪽, 히든 = 추세 지속 쪽
function l2Diverge(daily, rsiArr, lsSwings) {
  if (!daily || daily.length < 60 || !rsiArr) return null; const d = daily.slice(-120), off = daily.length - d.length, sw = lsSwings(d, 5), out = [];
  const two = (arr, kind) => { if (arr.length < 2) return; const a = arr[arr.length - 2], b = arr[arr.length - 1], ra = rsiArr[off + a.i], rb = rsiArr[off + b.i]; if (ra == null || rb == null) return; const dp = b.p - a.p, dr = rb - ra;
    if (kind === "lo") { if (dp < 0 && dr > 0) out.push({ type: "일반 상승 다이버전스", note: "가격 저점은 낮아졌는데 RSI 저점은 높아짐", day: d[b.i].t.slice(0, 10) }); else if (dp > 0 && dr < 0) out.push({ type: "히든 상승 다이버전스", note: "가격 저점은 높아졌는데 RSI 저점은 낮아짐", day: d[b.i].t.slice(0, 10) }); }
    else { if (dp > 0 && dr < 0) out.push({ type: "일반 하락 다이버전스", note: "가격 고점은 높아졌는데 RSI 고점은 낮아짐", day: d[b.i].t.slice(0, 10) }); else if (dp < 0 && dr > 0) out.push({ type: "히든 하락 다이버전스", note: "가격 고점은 낮아졌는데 RSI 고점은 높아짐", day: d[b.i].t.slice(0, 10) }); } };
  two(sw.lo, "lo"); two(sw.hi, "hi"); return out;
}
// RSI 전체 배열(Wilder) — lens.js 의 lsRsi 는 마지막 값만 준다
function l2RsiArr(rows, n) { const out = new Array(rows.length).fill(null); let au = 0, ad = 0; for (let i = 1; i < rows.length; i++) { const d = rows[i].c - rows[i - 1].c, u = d > 0 ? d : 0, dn = d < 0 ? -d : 0; if (i <= n) { au += u; ad += dn; if (i === n) { au /= n; ad /= n; out[i] = ad === 0 ? 100 : 100 - 100 / (1 + au / ad); } } else { au = (au * (n - 1) + u) / n; ad = (ad * (n - 1) + dn) / n; out[i] = ad === 0 ? 100 : 100 - 100 / (1 + au / ad); } } return out; }
// 상대강도 선(제6장): 종목 ÷ 지수(주봉). 13주 전보다 높고 주가가 52주 최고의 5% 안이면 문서의 '자금 유입' 조건
function l2Rs(weekly, mkt) {
  if (!weekly || !mkt || weekly.length < 30 || mkt.length < 30) return null; const m = {}; mkt.forEach(r => { m[r.t.slice(0, 10)] = r.c; }); const rs = weekly.filter(r => m[r.t.slice(0, 10)]).map(r => ({ d: r.t.slice(0, 10), v: r.c / m[r.t.slice(0, 10)], h: r.h, c: r.c })); if (rs.length < 30) return null;
  const t = rs.length - 1, back = rs[Math.max(0, t - 13)].v, hi52 = Math.max(...rs.slice(-52).map(x => x.h)), up = rs[t].v > back, near = rs[t].c >= hi52 * 0.95; return { chg13: (rs[t].v / back - 1) * 100, up, nearHigh: near, hi52, pass: up && near };
}
// ── 시장 폭(제6장) ──
// 팔로스루 데이: 최근 저점 뒤 4~7거래일째에 지수 +1.5% 이상 + 거래량이 전날보다 많음. 그 뒤 저점이 깨지면 무효
function l2FollowThrough(daily) {
  const d = (daily || []).slice(-60), n = d.length; if (n < 30) return null; let lo = 0; for (let i = 1; i < n; i++) if (d[i].l <= d[lo].l) lo = i; let ft = null;
  for (let i = lo + 4; i <= Math.min(n - 1, lo + 7); i++) { const chg = (d[i].c / d[i - 1].c - 1) * 100; if (chg >= 1.5 && d[i].v > d[i - 1].v) { ft = { day: d[i].t.slice(0, 10), chg, n: i - lo }; break; } }
  return { lowDay: d[lo].t.slice(0, 10), low: d[lo].l, daysSince: n - 1 - lo, ft, drop: (d[lo].l / Math.max(...d.slice(0, lo + 1).map(x => x.h)) - 1) * 100 };
}
// 상승-하락선: bars = {종목: [{t,c}]} → 날마다 (오른 종목 수 − 내린 종목 수)의 누적
function l2AdLine(bars) {
  const byDay = {}; Object.keys(bars || {}).forEach(s => { const b = bars[s] || []; for (let i = 1; i < b.length; i++) { const d = String(b[i].t).slice(0, 10), o = byDay[d] = byDay[d] || { adv: 0, dec: 0 }; if (b[i].c > b[i - 1].c) o.adv++; else if (b[i].c < b[i - 1].c) o.dec++; } });
  let cum = 0; return Object.keys(byDay).sort().map(d => { cum += byDay[d].adv - byDay[d].dec; return { d, adv: byDay[d].adv, dec: byDay[d].dec, line: cum }; });
}
// 지수와 A/D 선의 괴리: 지수는 최근 20일 최고 부근인데 A/D 선은 그렇지 못하면 문서의 '소수 대형주만 끌고 가는 후반부'
function l2AdDiverge(ad, idx) { if (!ad || ad.length < 25 || !idx || idx.length < 25) return null; const a = ad.slice(-20), i = idx.slice(-20), aHi = Math.max(...a.map(x => x.line)), iHi = Math.max(...i.map(x => x.h)), aNow = a[a.length - 1].line, iNow = i[i.length - 1].c, aLo = Math.min(...a.map(x => x.line));
  const idxNear = iNow >= iHi * 0.99, adNear = aHi > aLo ? (aNow - aLo) / (aHi - aLo) >= 0.8 : true; return { idxNear, adNear, diverge: idxNear && !adNear, chg20: aNow - ad[ad.length - 21].line }; }
// ── 매매 기록(제5·8·9·19장) ──
function l2Session(ms) { const p = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour: "2-digit", minute: "2-digit", hour12: false, weekday: "short" }).formatToParts(new Date(ms)).reduce((a, x) => (a[x.type] = x.value, a), {}), m = (+p.hour % 24) * 60 + +p.minute;
  if (p.weekday === "Sat" || p.weekday === "Sun") return "장외"; return m < 240 || m >= 1200 ? "야간" : m < 570 ? "프리마켓" : m < 600 ? "개장 30분" : m < 690 ? "오전" : m < 810 ? "점심" : m < 900 ? "오후" : m < 960 ? "마감 60분" : "애프터마켓"; }
// trades = [{entry, stop, exit?, qty, gatesOk, skipped, stopSet, emotion, session, stopHit, stopKept, reason}]
function l2Journal(trades) {
  const t = trades || [], done = t.filter(x => x.exit > 0 && x.entry > 0 && x.stop > 0 && x.entry > x.stop).map(x => Object.assign({}, x, { R: (x.exit - x.entry) / (x.entry - x.stop) })), avg = a => (a.length ? a.reduce((s, x) => s + x.R, 0) / a.length : null);
  const group = key => { const g = {}; done.forEach(x => { const k = x[key] || "미기록"; (g[k] = g[k] || []).push(x); }); return Object.keys(g).map(k => ({ k, n: g[k].length, exp: avg(g[k]), win: g[k].filter(x => x.R > 0).length / g[k].length * 100 })).sort((a, b) => b.n - a.n); };
  const hit = t.filter(x => x.stopHit);
  return { n: t.length, closed: done.length, compliance: t.length ? t.filter(x => x.gatesOk && !x.skipped).length / t.length * 100 : null, stopSetRate: t.length ? t.filter(x => x.stopSet).length / t.length * 100 : null, stopKeptRate: hit.length ? hit.filter(x => x.stopKept).length / hit.length * 100 : null, stopHits: hit.length,
    expectancy: avg(done), winRate: done.length ? done.filter(x => x.R > 0).length / done.length * 100 : null, byEmotion: group("emotion"), bySession: group("session"), byReason: group("reason"), skip: { yes: avg(done.filter(x => x.skipped)), no: avg(done.filter(x => !x.skipped)), nYes: done.filter(x => x.skipped).length, nNo: done.filter(x => !x.skipped).length } };
}
// ── 보유 종목(제24장): 상관행렬, 유효 종목 수, 테마 노출 ──
function l2Corr(a, b) { const n = Math.min(a.length, b.length); if (n < 20) return null; const x = a.slice(-n), y = b.slice(-n), mx = x.reduce((s, v) => s + v, 0) / n, my = y.reduce((s, v) => s + v, 0) / n; let sxy = 0, sx = 0, sy = 0; for (let i = 0; i < n; i++) { sxy += (x[i] - mx) * (y[i] - my); sx += (x[i] - mx) ** 2; sy += (y[i] - my) ** 2; } return sx > 0 && sy > 0 ? sxy / Math.sqrt(sx * sy) : null; }
// pos = [{sym, value}], rets = {sym: [일별 수익률]}, equity = 계좌 순자산. 상관 0.6 초과로 이어진 종목을 한 테마로 묶는다
function l2Portfolio(pos, rets, equity, force) {
  const p = (pos || []).filter(x => x.value > 0), n = p.length; if (!n) return null; const tot = p.reduce((s, x) => s + x.value, 0), w = p.map(x => x.value / tot), rho = p.map((a, i) => p.map((b, j) => (i === j ? 1 : force != null ? force : (rets[a.sym] && rets[b.sym] ? l2Corr(rets[a.sym], rets[b.sym]) : null))));
  let den = 0, missing = 0; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const r = rho[i][j]; if (r == null) { missing++; den += i === j ? w[i] * w[j] : 0; } else den += w[i] * w[j] * r; }
  const seen = new Array(n).fill(-1), themes = []; for (let i = 0; i < n; i++) { if (seen[i] >= 0) continue; const q = [i], g = []; seen[i] = themes.length; while (q.length) { const a = q.pop(); g.push(a); for (let b = 0; b < n; b++) if (seen[b] < 0 && rho[a][b] != null && rho[a][b] > 0.6) { seen[b] = themes.length; q.push(b); } } themes.push(g); }
  const base = equity > 0 ? equity : tot; return { n, effN: den > 0 ? 1 / den : null, missing: missing / 2, pairs: p.flatMap((a, i) => p.slice(i + 1).map((b, k) => ({ a: a.sym, b: b.sym, r: rho[i][i + 1 + k] }))), themes: themes.map(g => ({ syms: g.map(i => p[i].sym), pct: g.reduce((s, i) => s + p[i].value, 0) / base * 100 })).sort((a, b) => b.pct - a.pct), invested: tot / base * 100 };
}
// 제4장: 원화 기준 수익률 분해. fx_effect = (1 + r_stock)(1 + r_fx) − 1
function l2Fx(entry, now, fxEntry, fxNow) { if (!(entry > 0) || !(now > 0) || !(fxEntry > 0) || !(fxNow > 0)) return null; const rs = now / entry - 1, rf = fxNow / fxEntry - 1; return { stock: rs * 100, fx: rf * 100, krw: ((1 + rs) * (1 + rf) - 1) * 100 }; }
// ── 옵션 매도 스트레스(제22장): 주가 ±25%, IV × 2.5 ──
// kind: "cc"(커버드콜) "csp"(현금담보 풋) "pcs"(풋 크레딧 스프레드) "ccs"(콜 크레딧 스프레드) "np"(네이키드 풋) "nc"(네이키드 콜)
function l2SellStress(o) {
  const S = +o.px, K = +o.short, K2 = +o.long, cr = +o.credit, n = +o.contracts || 1, dte = +o.dte || 30, iv = +o.iv || 0.5, m = 100 * n; if (!(S > 0) || !(K > 0) || !(cr >= 0)) return null; const put = o.kind === "csp" || o.kind === "pcs" || o.kind === "np", spread = o.kind === "pcs" || o.kind === "ccs";
  if (spread && !(K2 > 0)) return null; const T = Math.max(1, dte - 1) / 365, val = (s, v) => { const sh = l2Bs(s, K, T, 0.04, v, put ? "P" : "C"), lg = spread ? l2Bs(s, K2, T, 0.04, v, put ? "P" : "C") : 0; return sh - lg; };
  const pnl = (s, v) => (cr - val(s, v)) * m + (o.kind === "cc" ? (s - S) * m : 0), sc = [[-25, 2.5], [-25, 1], [25, 2.5], [25, 1]].map(([d, k]) => ({ move: d, ivx: k, pnl: pnl(S * (1 + d / 100), iv * k) }));
  const maxLoss = spread ? (Math.abs(K - K2) - cr) * m : o.kind === "csp" || o.kind === "np" ? (K - cr) * m : o.kind === "cc" ? (S - cr) * m : null, worst = Math.min(...sc.map(x => x.pnl));
  return { credit: cr * m, maxLoss, infinite: o.kind === "nc", scenarios: sc, worst, breach: +o.equity > 0 ? -worst > +o.equity * 0.5 : null, cash: o.kind === "csp" ? K * m : null };
}
// ── 절세 계좌(제10장): 세율·한도는 data/tax_kr.json 에서 읽는다(문서에 적힌 값, 적용 시작일 포함) ──
function l2Tax(cfg, o) {
  if (!cfg || !o) return null; const r = cfg.rates, div = +o.dividend || 0, other = +o.otherFin || 0, fin = div + other, gain = +o.gain || 0;
  const out = { dividendTax: div * r.dividend_withholding, afterTax: div * (1 - r.dividend_withholding), yieldAfter: +o.balance > 0 ? div * (1 - r.dividend_withholding) / +o.balance * 100 : null, yoc: +o.cost > 0 ? div / +o.cost * 100 : null,
    toHealth: cfg.thresholds.health_dependent_financial - fin, toComprehensive: cfg.thresholds.comprehensive_financial - fin, gainTax: Math.max(0, gain - cfg.thresholds.overseas_gain_deduction) * r.overseas_gain, isaLeft: cfg.limits.isa_annual - (+o.isaPaid || 0), pensionLeft: cfg.limits.pension_credit_annual - (+o.pensionPaid || 0) };
  out.gainIsa = Math.max(0, gain - cfg.thresholds.isa_tax_free) * r.isa_excess; return out;
}
// 커넥터 실패 안내(2026-12-19 13:51 개발 작업): 칸마다 기록한 커넥터 오류를 같은 안내끼리 묶어 한 줄씩 만든다.
// cerr = { 칸 이름: {server, code, message} }, names = { 칸 이름: 화면 이름 }(이 순서대로), why = ui.js 의 connWhy(없으면 짧은 예전 문구).
// 2026-12-19 18:11 개발 작업: x.relay(ui.js connRelay 가 돌려준 {why, raw, status?, msg?})가 있으면 relayWhy(= connRelayWhy)로 "받은 값을 읽지 못함·응답 코드 N·서버가 거절함" 한 줄을 만든다. x.what = 무엇을 받으려 했는지.
function l2ConnLines(cerr, names, why, relayWhy) {
  const groups = [], at = {};
  Object.keys(names || {}).forEach(k => {
    const x = cerr && cerr[k]; if (!x || !x.code) return;
    // 렌즈는 실패한 칸을 1분마다 다시 부르지 않고 종목을 바꾸거나 화면을 다시 열 때 다시 받으므로, "잠시 뒤 다시 받습니다"를 사실대로 바꾼다
    const again = "종목을 바꾸거나 화면을 다시 열면";
    const text = (x.relay && typeof relayWhy === "function" ? relayWhy(x.server, x.relay, { what: x.what || "", again }) : x.relay ? String(x.server || "커넥터") + " 커넥터 · 받은 값을 읽지 못함(" + x.code + ")" : typeof why === "function" ? why(x.server, { code: x.code, message: x.message || "" }, { again: "종목을 바꾸거나 화면을 다시 열면" }) : String(x.server || "커넥터") + " 커넥터 · 받지 못함(" + x.code + ")")
      .replace(/ — (1분쯤 뒤 다시 받습니다|잠시 뒤 다시 받습니다)\.$/, " — 종목을 바꾸거나 화면을 다시 열면 다시 받습니다.");
    if (at[text] == null) { at[text] = groups.length; groups.push({ text, parts: [] }); }
    groups[at[text]].parts.push(names[k]);
  });
  return groups.map(g => "받지 못한 칸: " + g.parts.join(" · ") + " — " + g.text);
}
// 2026-12-19 18:31 개발 작업(18:11 회차 남은 일 ②): Alpha Vantage EARNINGS·Twelve Data 환율 값을 풀고, 못 쓰는 값이면 ui.js connRelay 와 같은 모양({ok:false, why, raw, msg?})으로 돌려준다.
// 예전엔 못 읽는 값이면 조용히 넘어가 "실적 서프라이즈"는 빈칸, "원/달러"는 계속 "불러오는 중…"으로 남았다.
// l2AvEarnParse(payload) → {q:[{d,eps,est,sp}] 최대 8개} | {err}. AV 는 한도에 걸리면 {"Information": "…"} 나 {"Note": "…"} 를 돌려준다.
// l2FxParse(payload) → {rows:[{d,c}] 최신이 앞} | {err}. Twelve Data 는 "datetime;open;high;low;close" 줄 글자, 실패하면 "Error: …" 글자(2026-12-19 18:31 실제 호출로 두 모양 확인).
function l2CleanMsg(t) { return String(t == null ? "" : t).replace(/\*\*/g, "").replace(/https?:\/\/\S+/g, "").replace(/\s+/g, " ").replace(/[<>&]/g, "").replace(/[A-Za-z0-9_\-]{25,}/g, m => "…(" + m.length + "자)").trim().slice(0, 60); }
function l2AvEarnParse(payload) {
  const raw = payload; let o = raw;
  if (typeof o === "string") { try { o = JSON.parse(o); } catch (e) { return { err: { ok: false, why: "json", raw } }; } }
  if (!o || typeof o !== "object" || Array.isArray(o)) return { err: { ok: false, why: "shape", raw } };
  const note = ["Information", "Note", "Error Message"].map(k => typeof o[k] === "string" ? o[k] : "").find(Boolean);
  if (note) return { err: { ok: false, why: "refused", raw, msg: /rate limit|requests per day|per minute|frequency|premium/i.test(note) ? "무료 한도(하루 25회) 초과 또는 너무 빠른 호출" : l2CleanMsg(note) } };
  if (!Array.isArray(o.quarterlyEarnings)) return { err: { ok: false, why: "shape", raw } };
  return { q: o.quarterlyEarnings.slice(0, 8).map(x => ({ d: x.reportedDate, eps: +x.reportedEPS, est: +x.estimatedEPS, sp: +x.surprisePercentage })) };
}
function l2FxParse(payload) {
  const raw = payload, t = typeof raw === "string" ? raw : raw == null ? "" : (() => { try { return JSON.stringify(raw); } catch (e) { return ""; } })();
  if (/^\s*Error\b/i.test(t)) return { err: { ok: false, why: "refused", raw, msg: l2CleanMsg(t.replace(/^\s*Error:?\s*/i, "")) } };
  const rows = t.split(/\r?\n/).map(x => x.split(";")).filter(a => /^\d{4}-\d\d-\d\d/.test(a[0]) && +a[4] > 0).map(a => ({ d: a[0].slice(0, 10), c: +a[4] }));
  if (rows.length) return { rows };
  let o = null; try { o = JSON.parse(t); } catch (e) {}
  if (o && typeof o === "object" && (o.status === "error" || o.code >= 400)) return { err: { ok: false, why: "refused", raw, msg: l2CleanMsg(o.message || "") } };
  return { err: { ok: false, why: !t.trim() ? "shape" : o ? "shape" : "json", raw } };
}
if (typeof module !== "undefined") module.exports = { l2ConnLines, l2Ncdf, l2Bs, l2Iv, l2ThirdFriday, l2Step, l2Occ, l2IvPlan, l2IvSeries, l2IvRank, l2Matrix, L2_MATRIX, l2EarnDates, l2EarnClean, l2EarnMoves, l2EmVsHist, l2Crush, l2AnnualEps, l2PerHistory, l2PeerPer, l2Type, L2_TYPES, l2Cup, l2BaseCount, l2Diverge, l2RsiArr, l2Rs, l2FollowThrough, l2AdLine, l2AdDiverge, l2Session, l2Journal, l2Corr, l2Portfolio, l2Fx, l2SellStress, l2Tax, l2CleanMsg, l2AvEarnParse, l2FxParse };

// ───────────────────────── 화면 ─────────────────────────
(function () {
  if (typeof document === "undefined" || typeof window === "undefined") return;
  const SERVER = "Stock Relay", AV = "Alpha Vantage MCP Server", TD = "Twelve Data";
  const M = { sym: null, step: "", iv: null, ivState: "", oi: null, flow: null, flowState: "", earn: null, earnState: "", av: null, peers: null, peersState: "", mktD: null, ad: null, adState: "", fx: null, trades: null, tradesState: "", px: {}, rets: null, tax: null, db: null, pending: false, cerr: {}, cstop: {} };
  const read = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }, write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  const day = () => new Date(Date.now() - 14 * 3600000).toISOString().slice(0, 10), js = v => { if (v && typeof v === "object") return v; try { return JSON.parse(String(v)); } catch (e) { return null; } };
  const body = p => { let o = js(p); if (!o) return null; if (typeof o.body === "string") { if (o.status !== 200) return null; o = js(o.body); } return o; };
  const typing = () => { const a = document.activeElement, box = document.getElementById("lensBody"); return !!(a && box && box.contains(a) && /^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName)); };
  // 글자를 넣는 중에는 화면을 다시 그리지 않는다(입력 칸이 사라지지 않게). 입력이 끝나면 그린다
  function soft() { const X = window.LENS; if (!X) return; if (typing()) { M.pending = true; return; } M.pending = false; X.render(); }
  document.addEventListener("focusout", () => { if (M.pending) setTimeout(() => { if (M.pending && !typing()) soft(); }, 150); });
  async function mcp() { try { return window.claude && window.claude.use ? await window.claude.use("mcp") : null; } catch (e) { return null; } }
  const payOf = r => (r && typeof r.payload === "string" && r.payload ? r.payload : r && Array.isArray(r.content) ? (r.content.filter(c => c && typeof c.text === "string").map(c => c.text).join("\n") || r.payload) : r && r.payload !== undefined ? r.payload : r);
  // 커넥터 실패 기록(2026-12-19 13:51): 사용자가 무언가 해야 풀리는 실패(연결 안 됨·거절 등)면 그 종목의 나머지 Stock Relay 호출은 부르지 않고 같은 오류로 넘긴다(허용 창이 여러 번 뜨지 않게)
  const L2_PART = { iv: "⑧ IV 1년 이력", earn: "실적 발표일", av: "실적 서프라이즈(Alpha Vantage)", flow: "옵션 미결제약정·거래량", peers: "동종업계 PER", fx: "원/달러 환율", ad: "시장 폭", hold: "보유 종목 시세" };
  function cfail(part, server, e) { const c = e && e.code ? String(e.code) : ""; if (!c) return; M.cerr[part] = { server, code: c, message: e && e.message && e.message !== "l2-stopped" && !e.relay ? String(e.message) : "", relay: e && e.relay ? e.relay : null, what: e && e.relayWhat ? e.relayWhat : "" };
    if (typeof connStop === "function" ? connStop(c) : /not_connected|reauth|denied|not_in_manifest|approval_required|policy|cancel|not_granted|selection_required/.test(c)) M.cstop[server] = M.cerr[part]; }
  async function relay(m, path) { const st = M.cstop[SERVER]; if (st) { const e = new Error("l2-stopped"); e.code = st.code; throw e; } return payOf(await m.callTool(SERVER, "alpaca_probe", { symbol: path })); }
  // 받은 값 풀기(2026-12-19 18:11 개발 작업, 17:52 회차 남은 일 ①): ui.js 의 connRelay 로 풀고, 못 쓰는 값(JSON 아님·응답 코드 200 아님·서버 거절·필요한 칸 없음)이면
  // e.code="relay_<종류>", e.relay, e.relayWhat 을 단 오류를 던진다 → 각 칸의 catch 가 cfail 로 기록 → l2ConnLines 가 한 형식 안내로 보인다. 예전엔 조용히 빈 값(null)이 되어 "자료 없음"처럼 보였다.
  // connRelay 가 없으면(ui.js 없음) 예전 body() 그대로.
  function rb(p, key, what) { if (typeof connRelay !== "function") return body(p); const g = connRelay(p, key); if (g.ok) return g.body; const e = new Error("relay " + g.why); e.code = "relay_" + g.why; e.relay = g; e.relayWhat = what || ""; throw e; }
  const safeEnd = () => new Date(Date.now() - 20 * 60000).toISOString().slice(0, 19) + "Z";
  // ── 자료 받기: 한 종목에 대해 차례로. 무거운 것은 하루 한 번만 받고 이 기기에 저장한다 ──
  async function more(sym) {
    const X = window.LENS; if (!X || !X.L.daily || M.busy) return; M.busy = true; const L = X.L, m = await mcp(), fresh = () => X.L.sym === sym && typeof state !== "undefined" && state.sym === sym;
    try {
      if (M.sym !== sym) { X.L.earnHist = null; X.L.earnSince = null; Object.assign(M, { sym, iv: null, ivState: "", oi: null, flow: null, flowState: "", earn: null, earnState: "", av: null, peers: null, peersState: "", cstop: {}, cerr: {}, adState: M.cerr.ad ? "" : M.adState }); }   // 커넥터 실패 기록은 종목을 바꾸면 비우고 다시 받는다(시장 폭도 실패했던 경우만 다시)
      if (!M.tax) { try { const r = await fetch("data/tax_kr.json"); if (r.ok) M.tax = await r.json(); } catch (e) {} }
      if (M.trades == null) await loadTrades();
      if (!m) { M.step = ""; return; }
      const d = L.daily.map(r => ({ t: r.t, o: r.o, h: r.h, l: r.l, c: r.c, v: r.v })), px = d[d.length - 1].c;
      // 1) IV 이력
      if (!M.ivState) { M.ivState = "loading"; M.step = "내재변동성 1년 이력"; soft(); const key = "l2-iv-" + sym, c = read(key, null);
        if (c && c.day === day() && Array.isArray(c.s)) M.iv = c.s; else { try { const plan = l2IvPlan(sym, d, Date.now()), bars = {}; for (let g = 0; g < plan.length; g += 5) { const part = plan.slice(g, g + 5), end = part[part.length - 1].exp + "T23:59:00Z", o = rb(await relay(m, "/v1beta1/options/bars?symbols=" + part.flatMap(p => p.syms).join(",") + "&timeframe=1Day&start=" + part[0].from + "T00:00:00Z&end=" + (end < safeEnd() ? end : safeEnd()) + "&limit=10000"), "bars", "옵션 일봉"); if (!fresh()) return; if (o && o.bars) Object.assign(bars, o.bars); }
            M.iv = l2IvSeries(bars, d).map(x => ({ d: x.d, iv: Math.round(x.iv * 10000) / 10000 })); write(key, { day: day(), s: M.iv }); } catch (e) { M.iv = []; cfail("iv", SERVER, e); } }
        M.ivState = "ok"; soft(); }
      // 2) 실적일(SEC 8-K 2.02) + 실적 서프라이즈(Alpha Vantage, 7일 보관)
      if (!M.earnState) { M.earnState = "loading"; M.step = "실적 발표일"; if (!L.cik) { try { const r = await fetch("data/company/index.json"); if (r.ok) L.cik = (await r.json()).items || {}; } catch (e) {} } const it = L.cik && L.cik[sym]; L.cikFound = L.cikFound || {};
        if (!(it && it.cik) && L.cikFound[sym] === undefined) { try { const j = js(rb(await relay(m, "cik:" + sym), "", "회사 번호(CIK)")); L.cikFound[sym] = j && j.cik ? String(j.cik) : null; } catch (e) { L.cikFound[sym] = null; cfail("earn", SERVER, e); } }
        const cik = (it && it.cik ? String(it.cik) : L.cikFound[sym] || "").replace(/\D/g, "").padStart(10, "0");
        if (/[1-9]/.test(cik)) { const key = "l2-earn-" + sym, c = read(key, null); if (c && c.day === day()) M.earn = c.v; else { try { const raw = await relay(m, "sec:/submissions/CIK" + cik + ".json"); rb(raw, "", "SEC 공시 목록"); M.earn = l2EarnDates(raw); if (M.earn) write(key, { day: day(), v: M.earn }); } catch (e) { M.earn = null; cfail("earn", SERVER, e); } } }
        if (M.earn && M.earn.dates && typeof window.emvDays === "function") { try { const E = await window.emvDays(), g = l2EarnClean(M.earn.dates, Object.prototype.hasOwnProperty.call(E.items, sym) ? E.items[sym] : null, String(E.collected_at_kst || "").slice(0, 10)); M.earn = Object.assign({}, M.earn, { dates: g.dates, cut: g.cut }); } catch (e) { /* 확인한 발표일을 못 읽으면 예전처럼 2.02 공시 전부 */ } }
        const ka = "l2-av-" + sym, ca = read(ka, null); if (ca && Date.now() - ca.at < 7 * 86400000) M.av = ca.v;
        else if (M.earn) { M.avAsk = true; m.callTool(AV, "EARNINGS", { symbol: sym }).then(r => { const g = l2AvEarnParse(payOf(r)), q = g.q || null; if (q) { write(ka, { at: Date.now(), v: q }); if (M.sym === sym) { M.av = q; delete M.cerr.av; soft(); } } else if (M.sym === sym) { const e = new Error("relay " + g.err.why); e.code = "relay_" + g.err.why; e.relay = g.err; e.relayWhat = "실적 서프라이즈"; cfail("av", AV, e); soft(); } }).catch(e => { if (M.sym === sym) { cfail("av", AV, e); soft(); } }); }   // 허용 창이 뜨면 답을 기다리는 동안 나머지 계산이 멈추지 않게 따로 돌린다
        if (!fresh()) return; L.earnHist = M.earn && M.earn.dates ? M.earn.dates : null; M.earnState = "ok"; M.pending = false; X.render(); }
      // 3) 미결제약정 + 오늘 거래가 많은 옵션(체결 흐름)
      if (!M.flowState) { M.flowState = "loading"; M.step = "옵션 미결제약정·거래량"; try { const d0 = new Date(Date.now() + 1 * 86400000).toISOString().slice(0, 10), d1 = new Date(Date.now() + 92 * 86400000).toISOString().slice(0, 10), lo = (px * 0.85).toFixed(2), hi = (px * 1.25).toFixed(2), snaps = {}, oi = {};
          let tok = ""; for (let i = 0; i < 3; i++) { const o = rb(await relay(m, "/v1beta1/options/snapshots/" + encodeURIComponent(sym) + "?feed=indicative&strike_price_gte=" + lo + "&strike_price_lte=" + hi + "&expiration_date_gte=" + d0 + "&expiration_date_lte=" + d1 + "&limit=400" + (tok ? "&page_token=" + encodeURIComponent(tok) : "")), "snapshots", "옵션 호가·거래량"); if (!o) break; Object.assign(snaps, o.snapshots || {}); tok = o.next_page_token || ""; if (!tok) break; }
          tok = ""; for (let i = 0; i < 3; i++) { const o = rb(await relay(m, "oc:?underlying_symbols=" + encodeURIComponent(sym) + "&strike_price_gte=" + lo + "&strike_price_lte=" + hi + "&expiration_date_gte=" + d0 + "&expiration_date_lte=" + d1 + "&limit=1000" + (tok ? "&page_token=" + encodeURIComponent(tok) : "")), "option_contracts", "옵션 미결제약정"); if (!o) break; (o.option_contracts || []).forEach(c => { oi[c.symbol] = { oi: c.open_interest == null ? null : +c.open_interest, day: c.open_interest_date }; }); tok = o.next_page_token || ""; if (!tok) break; }
          if (!fresh()) return; M.oi = oi; M.flow = flowRows(snaps, oi, px); } catch (e) { M.flow = null; cfail("flow", SERVER, e); } M.flowState = "ok"; soft(); }
      // 4) 동종업계 PER
      if (!M.peersState) { M.peersState = "loading"; M.step = "동종업계"; try { if (!M.uni) { const r = await fetch("data/universe.json"); if (r.ok) M.uni = (await r.json()).items || []; } if (!M.peerEps) { const r = await fetch("data/peers_eps.json"); if (r.ok) M.peerEps = await r.json(); }
          const me = (M.uni || []).find(x => x.sym === sym), list = me && me.industry ? M.uni.filter(x => x.type !== "etf" && x.industry === me.industry).map(x => x.sym).slice(0, 40) : [];
          if (list.length >= 4 && M.peerEps) { const o = rb(await relay(m, "/v2/stocks/snapshots?symbols=" + list.join(",") + "&feed=delayed_sip"), "", "동종업계 종가"); if (!fresh()) return; M.peers = { industry: me.industry, sector: me.sector, rows: list.map(t => ({ sym: t, eps: M.peerEps.items[t] ? M.peerEps.items[t].eps : null, px: o && o[t] && o[t].dailyBar ? +o[t].dailyBar.c : null })) }; } else M.peers = { industry: me ? me.industry : null, sector: me ? me.sector : null, rows: [] }; } catch (e) { M.peers = null; cfail("peers", SERVER, e); } M.peersState = "ok"; soft(); }
      // 5) 환율(하루 한 번)
      if (!M.fx && !M.cerr.fx) { const c = read("l2-fx", null); if (c && c.day === day()) M.fx = c.v; else { try { const g = l2FxParse(payOf(await m.callTool(TD, "get_time_series", { symbol: "USD/KRW", interval: "1day", outputsize: 400 }))); if (g.rows) { M.fx = g.rows; delete M.cerr.fx; write("l2-fx", { day: day(), v: g.rows }); } else { const e = new Error("relay " + g.err.why); e.code = "relay_" + g.err.why; e.relay = g.err; e.relayWhat = "원/달러 일봉"; throw e; } } catch (e) { cfail("fx", TD, e); } } soft(); }   // 못 읽은 값이면 "받지 못한 칸"에 알리고, 종목을 바꿀 때까지 다시 부르지 않는다(18:31)
      // 6) 보유 종목 시세·상관
      await loadHoldings(m);
      // 7) 시장 폭: SPY 일봉 + S&P 500 종목 상승-하락선(하루 한 번, 호출 6번)
      if (!M.adState) { M.adState = "loading"; M.step = "시장 폭(상승-하락선)"; soft(); try { M.mktD = (await X.bars(m, "SPY", "1Day", 130, 200)); const c = read("l2-ad", null), lastDay = M.mktD.length ? M.mktD[M.mktD.length - 1].t.slice(0, 10) : "";
          if (c && c.day === lastDay && Array.isArray(c.v)) M.ad = c.v; else { if (!M.uni) { const r = await fetch("data/universe.json"); if (r.ok) M.uni = (await r.json()).items || []; } const syms = (M.uni || []).filter(x => x.type !== "etf" && Array.isArray(x.idx) && x.idx.indexOf("sp500") >= 0).map(x => x.sym).filter(t => /^[A-Z]{1,5}$/.test(t)), all = {}, start = new Date(Date.now() - 75 * 86400000).toISOString().slice(0, 19) + "Z";
            for (let i = 0; i < syms.length; i += 80) { const o = rb(await relay(m, "/v2/stocks/bars?symbols=" + syms.slice(i, i + 80).join(",") + "&timeframe=1Day&feed=sip&limit=10000&adjustment=split&start=" + start), "bars", "시장 폭용 500종목 일봉"); if (o && o.bars) Object.assign(all, o.bars); M.step = "시장 폭 " + Math.min(syms.length, i + 80) + "/" + syms.length; soft(); }
            M.ad = l2AdLine(all).slice(-45); M.adN = Object.keys(all).length; if (M.ad.length > 20) write("l2-ad", { day: lastDay, v: M.ad, n: M.adN }); } if (c && c.n && !M.adN) M.adN = c.n; } catch (e) { M.ad = null; cfail("ad", SERVER, e); } M.adState = "ok"; }
      M.step = ""; soft();
    } finally { M.busy = false; }
  }
  // 옵션 체결 흐름(제14장): 오늘 거래량이 많은 계약 10개. 마지막 체결 1건이 매도호가 쪽인지 매수호가 쪽인지로 방향을 본다(잠정)
  function flowRows(snaps, oi, px) {
    const rows = [], now = Date.now(); let callV = 0, putV = 0, lastT = "";
    Object.keys(snaps).forEach(k => { const m = /^([A-Z.]{1,6})(\d{2})(\d{2})(\d{2})([CP])(\d{8})$/.exec(k), s = snaps[k]; if (!m || !s || !s.dailyBar) return; if (s.dailyBar.t > lastT) lastT = s.dailyBar.t; });
    Object.keys(snaps).forEach(k => { const m = /^([A-Z.]{1,6})(\d{2})(\d{2})(\d{2})([CP])(\d{8})$/.exec(k), s = snaps[k]; if (!m || !s || !s.dailyBar || s.dailyBar.t !== lastT) return; const exp = "20" + m[2] + "-" + m[3] + "-" + m[4], K = +m[6] / 1000, type = m[5], v = +s.dailyBar.v || 0, q = s.latestQuote || {}, t = s.latestTrade || {}, o = oi[k] || {};
      if (type === "C") callV += v; else putV += v; const dte = Math.round((Date.parse(exp) - now) / 86400000), otm = type === "C" ? K > px : K < px, side = !(t.p > 0) || !(q.ap > 0) || !(q.bp > 0) ? null : t.p >= q.ap ? "ask" : t.p <= q.bp ? "bid" : "mid", volOi = o.oi > 0 ? v / o.oi : null, prem = (+s.dailyBar.vw || +t.p || 0) * v * 100;
      let grade = "–"; if (dte < 7 || (t.p > 0 && t.p < 0.1)) grade = "D"; else if (otm && dte >= 30 && dte <= 90 && side === "ask" && volOi != null && volOi >= 3) grade = "A 후보";
      rows.push({ k, exp, K, type, v, oi: o.oi == null ? null : o.oi, oiDay: o.day || null, volOi, side, dte, otm, prem, grade }); });
    rows.sort((a, b) => b.v - a.v); return { day: lastT.slice(0, 10), top: rows.slice(0, 10), callV, putV, n: rows.length, all: rows };
  }
  // ── 매매 기록 저장: 계정 저장소(db)가 되면 거기에, 안 되면 이 기기에 ──
  async function loadTrades() { M.tradesState = "loading"; try { M.db = window.claude && window.claude.use ? await Promise.race([window.claude.use("db"), new Promise(r => setTimeout(() => r(null), 8000))]) : null; } catch (e) { M.db = null; }
    if (M.db && typeof M.db.collection === "function") { try { const snap = await Promise.race([M.db.collection("lens_trades").get(), new Promise((_, rej) => setTimeout(() => rej(new Error("t")), 10000))]); M.trades = (snap.docs || []).map(x => Object.assign({}, x.data(), { id: x.id })); M.where = "db"; } catch (e) { M.trades = read("l2-trades", []); M.where = "local"; } } else { M.trades = read("l2-trades", []); M.where = "local"; }
    M.trades.sort((a, b) => (b.opened || 0) - (a.opened || 0)); M.tradesState = "ok"; }
  async function saveTrade(t) { const i = M.trades.findIndex(x => x.id === t.id); if (i >= 0) M.trades[i] = t; else M.trades.unshift(t); if (M.where === "db") { try { const o = Object.assign({}, t); delete o.id; await M.db.doc("lens_trades/" + t.id).set(o); } catch (e) { M.where = "local"; } } if (M.where !== "db") write("l2-trades", M.trades); }
  async function dropTrade(id) { M.trades = M.trades.filter(x => x.id !== id); if (M.where === "db") { try { await M.db.doc("lens_trades/" + id).delete(); } catch (e) {} } else write("l2-trades", M.trades); }
  async function loadHoldings(m) { const open = (M.trades || []).filter(t => !(t.exit > 0)), syms = [...new Set(open.map(t => t.sym))].filter(t => /^[A-Z.]{1,6}$/.test(t)); if (!syms.length || !m) { M.rets = {}; return; } const key = syms.join(","); if (M.holdKey === key + day()) return;
    try { const o = rb(await relay(m, "/v2/stocks/bars?symbols=" + key + "&timeframe=1Day&feed=sip&limit=10000&adjustment=split&start=" + new Date(Date.now() - 190 * 86400000).toISOString().slice(0, 19) + "Z"), "bars", "보유 종목 일봉"); M.rets = {}; if (o && o.bars) syms.forEach(s => { const b = (o.bars[s] || []).slice(-121); if (b.length) { M.px[s] = +b[b.length - 1].c; M.rets[s] = b.slice(1).map((x, i) => x.c / b[i].c - 1); } }); M.holdKey = key + day(); delete M.cerr.hold; } catch (e) { cfail("hold", SERVER, e); } }
  const fxOn = d => { if (!M.fx || !M.fx.length) return null; for (const r of M.fx) if (r.d <= d) return r.c; return M.fx[M.fx.length - 1].c; };
  // ── 그리기: lens.js 가 카드를 다 그린 뒤 이 함수를 부른다 ──
  window.lensMore = function (C) {
    const X = window.LENS, L = X.L, { el, row, f2, pc, x1, ok } = X, card = C.card, sym = C.sym, d = L.daily, w = L.weekly || [], px = C.px, st = C.st;
    if (M.sym !== sym || (!M.busy && (!M.ivState || !M.adState))) setTimeout(() => more(sym), 0);
    const inp = (form, group, k, name, val, type) => { const lab = el("label", "", name), i = el("input"); i.type = type || "number"; if (i.type === "number") { i.inputMode = "decimal"; i.step = "any"; } i.value = val == null ? "" : val; i.dataset[group] = k; lab.appendChild(i); form.appendChild(lab); return i; };
    const sel = (form, group, k, name, opts, val) => { const lab = el("label", "", name), s = el("select"); opts.forEach(o => { const e = el("option", "", Array.isArray(o) ? o[1] : o); e.value = Array.isArray(o) ? o[0] : o; s.appendChild(e); }); s.value = val == null ? "" : val; s.dataset[group] = k; lab.appendChild(s); form.appendChild(lab); return s; };
    let c;
    if (M.step) box().insertBefore(el("p", "foot", "보완 자료를 받는 중: " + M.step + "…"), box().children[2] || null);
    { const cl = l2ConnLines(M.cerr, L2_PART, typeof connWhy === "function" ? connWhy : null, typeof connRelayWhy === "function" ? connRelayWhy : null); if (cl.length) { const n = el("div", "l2conn"); n.setAttribute("role", "status"); n.style.cssText = "display:flex;flex-direction:column;gap:6px"; cl.forEach(t => n.appendChild(el("p", "notice", t))); box().insertBefore(n, box().children[2] || null); } }   // 커넥터 실패 안내(2026-12-19 13:51)
    // ⑧ 변동성 환경 — IV Rank
    const rk = M.iv && M.iv.length ? l2IvRank(M.iv) : null, mx = l2Matrix(rk ? rk.rank : null);
    c = card("⑧ 변동성 환경 — 옵션이 싼가 비싼가", "문서 제20장·도표 63: IV Rank = (현재 − 1년 최저) ÷ (1년 최고 − 1년 최저), IV Percentile = 1년 중 지금보다 낮았던 날의 비율. 30 미만은 매수 전략, 50 초과는 매도 전략.");
    if (rk) { row(c, "IV Rank", rk.rank.toFixed(0), mx.zone, rk.rank > 50 ? "warn" : ""); row(c, "IV Percentile", rk.pct.toFixed(0), rk.gap > 20 ? "문서 기준: 두 값의 차이 20 초과 — 지표 괴리 경고(과거에 한 번 크게 튄 적이 있는지 확인)" : "두 값의 차이 " + rk.gap.toFixed(0) + " (20 이하)", rk.gap > 20 ? "warn" : "");
      row(c, "등가격 콜 IV", (rk.cur * 100).toFixed(0) + "%", "1년 범위 " + (rk.min * 100).toFixed(0) + "% ~ " + (rk.max * 100).toFixed(0) + "% · " + rk.n + "거래일 (" + rk.from + " ~ " + rk.to + ")");
      const view = st ? (st.stage === 2 ? "강세" : st.stage === 4 ? "약세" : st.flat ? "박스권" : "완만·보합") : null; if (view) row(c, "국면에 맞는 칸(도표 63)", view, mx.rows.find(r => r.view === view).pick + " — 주봉 국면을 방향 전망으로 바꿔 읽은 것(이 화면이 정한 대응)");
      const ul = el("ul", "ltags"); mx.rows.forEach(r => ul.appendChild(el("li", "", r.view + " → " + r.pick))); c.appendChild(ul);
      c.appendChild(el("p", "foot", "계산 방법: 지난 1년의 월물(셋째 금요일 만기) 가운데 만기까지 20~50일 남고 그날 종가에 가장 가까운 행사가의 콜 종가(일봉)에서 IV 를 거꾸로 계산(무위험금리 4%, 배당 없음 가정). 증권사 화면의 IV Rank 와 값이 다를 수 있습니다. 전략 이름은 문서의 표를 옮긴 것이며 추천이 아닙니다.")); }
    else row(c, "IV Rank", M.ivState === "ok" ? "계산 불가" : "불러오는 중…", M.ivState === "ok" ? "1년치 옵션 일봉이 40일보다 적습니다(옵션이 없거나 거래가 드문 종목)." : "옵션 일봉 1년치를 받는 중입니다(처음 한 번만 오래 걸림).");
    L.tool = rk ? { rank: rk.rank, zone: mx.zone } : null; L.ivRank = rk ? rk.rank : null;
    // ⑨ 미결제약정·체결 흐름
    c = card("⑨ 옵션 미결제약정과 체결 흐름", "문서 제14·20장: 미결제약정(OI) 100 미만은 체결 위험. 등급 A = 외가격 · 만기 30~90일 · 매도호가 체결 · 거래량이 OI 의 3배 이상. 진입 신호가 아니라 포지션 크기 가중치(A ×1.3)로만 쓴다.");
    if (M.flow && M.flow.top.length) { const o = L.opt && !L.opt.err ? L.opt : null, oiOf = (t, K, exp) => { const k = l2Occ(sym, exp, t, K), v = M.oi && M.oi[k]; return v && v.oi != null ? v.oi : null; };
      if (o) { const a = oiOf("C", o.strike, o.exp), b = oiOf("P", o.strike, o.exp); row(c, "등가격 콜 · 풋 OI", (a == null ? "–" : a) + " · " + (b == null ? "–" : b), o.exp.slice(5).replace("-", "/") + " 만기 " + f2(o.strike) + ((a != null && a < 100) || (b != null && b < 100) ? " · 문서 기준: 100 미만 — 체결 위험 경고" : " · 문서 기준: 100 이상"), (a != null && a < 100) || (b != null && b < 100) ? "warn" : ""); }
      row(c, "콜 ÷ 풋 거래량", M.flow.putV ? (M.flow.callV / M.flow.putV).toFixed(2) : "–", M.flow.day + " · 콜 " + M.flow.callV.toLocaleString("en-US") + " · 풋 " + M.flow.putV.toLocaleString("en-US") + " (행사가 −15%~+25%, 만기 92일 이내 " + M.flow.n + "개 계약)");
      const ul = el("ul", "ltags"); M.flow.top.forEach(r => ul.appendChild(el("li", "", r.exp.slice(5).replace("-", "/") + " " + f2(r.K) + (r.type === "C" ? " 콜" : " 풋") + " · 거래 " + r.v.toLocaleString("en-US") + " · OI " + (r.oi == null ? "–" : r.oi.toLocaleString("en-US")) + (r.volOi != null ? " (" + r.volOi.toFixed(1) + "배)" : "") + " · " + (r.side === "ask" ? "매도호가 체결" : r.side === "bid" ? "매수호가 체결" : r.side === "mid" ? "중간 체결(방향 미상)" : "체결 방향 자료 없음") + " · " + (r.otm ? "외가격" : "내가격") + " " + r.dte + "일 · 등급 " + r.grade))); c.appendChild(ul);
      const A = M.flow.all.filter(r => r.grade === "A 후보"); row(c, "A 후보", A.length + "개", A.length ? A.slice(0, 3).map(r => r.exp.slice(5).replace("-", "/") + " " + f2(r.K) + (r.type === "C" ? "콜" : "풋")).join(", ") + " — 단일 대형 체결인지는 확인하지 못함" : "조건에 맞는 계약 없음 → 가중치 ×1.0");
      c.appendChild(el("p", "foot", "OI 는 다음 날 갱신되므로 당일 판정은 잠정입니다. 체결 방향은 마지막 체결 1건과 마지막 호가를 견준 것이라 하루 전체를 대표하지 않습니다. 등급 B(여러 만기 누적)·C(콜·풋 동시 + 주식 동반)는 체결 전체 기록이 있어야 해 판정하지 않습니다.")); }
    else row(c, "옵션 거래 자료", M.flowState === "ok" ? "없음" : "불러오는 중…", M.flowState === "ok" ? "옵션이 없거나 오늘 거래가 없는 종목입니다." : "");
    // ⑩ 실적
    c = card("⑩ 실적 — 예상 변동폭과 실제 변동", "문서 제3·23장: 예상 변동폭 ÷ 과거 실적일 평균 변동폭이 1.2 초과면 옵션이 과거보다 비싸고 0.8 미만이면 싸다. 실적 뒤에는 IV 가 꺼진다(기본 가정 −40%).");
    const mv = M.earn && M.earn.dates ? l2EarnMoves(M.earn.dates, d, 8) : null;
    if (mv && mv.n) { const last = M.earn.dates[0], since = last ? Math.round((Date.parse(day()) - Date.parse(last.date)) / 86400000) : null;
      row(c, "가장 최근 실적 발표", last.date.slice(5).replace("-", "/") + " (" + (last.when === "after" ? "장 마감 뒤" : last.when === "before" ? "개장 전" : "장중") + ")", since != null ? since + "일 전 · 자료: SEC 8-K 항목 2.02" + (mv.list[0] && mv.list[0].date !== last.date ? " · 이 발표 뒤 종가가 아직 없어 아래 표에는 빠짐" : "") : "");
      row(c, "과거 실적일 평균 변동", "±" + mv.avgAbs.toFixed(1) + "%", "최근 " + mv.n + "회 절댓값 평균(발표 뒤 첫 종가 기준)" + (M.earn.cut ? " · 분기 실적으로 확인되지 않은 2.02 공시 " + M.earn.cut + "건은 뺌" : ""));
      const o = L.opt && !L.opt.err ? L.opt : null, ev = o ? l2EmVsHist(o.movePct, mv) : null; if (ev) row(c, "예상 ÷ 과거", ev.ratio.toFixed(2), "예상 변동폭 ±" + o.movePct.toFixed(1) + "% (" + o.exp.slice(5).replace("-", "/") + " 만기 스트래들) · " + ev.verdict + (since != null && since < 30 ? " · 방금 실적이 지나간 뒤라 다음 실적 전에 다시 볼 값" : ""), ev.ratio > 1.2 ? "warn" : "");
      const cr = o && o.call.iv ? l2Crush(px, o.strike, o.dte, o.call.iv, o.put.iv || o.call.iv) : null; if (cr) row(c, "IV −40% 일 때 스트래들", pc(cr.lossPct), "주가가 그대로이고 IV 만 40% 줄면 $" + f2(cr.before) + " → $" + f2(cr.after) + " (이론값). 양매수는 예상 변동폭을 넘게 움직여야 이익", "warn");
      const ul = el("ul", "ltags"); mv.list.forEach(x => { const a = (M.av || []).find(q => q.d === x.date); ul.appendChild(el("li", "", x.date + " · 발표 뒤 " + pc(x.move) + " (시가 갭 " + pc(x.gap) + ")" + (x.pre30 != null ? " · 발표 전 약 30일 " + pc(x.pre30) : "") + (x.post5 != null ? " · 그 뒤 4거래일 " + pc(x.post5) : "") + (a && isFinite(a.sp) ? " · EPS " + a.eps + " / 예상 " + a.est + " (" + pc(a.sp) + ")" : ""))); }); c.appendChild(ul);
      c.appendChild(el("p", "foot", (M.av ? "예상 EPS·서프라이즈: Alpha Vantage(무료, 하루 25회 한도 — 종목마다 7일 보관). " : M.cerr.av ? "예상 EPS·서프라이즈를 받지 못했습니다 — 이 탭 위 '받지 못한 칸' 줄에 이유가 있습니다. " : "예상 EPS·서프라이즈는 아직 없습니다 — 'Alpha Vantage 접근 허용' 창이 뜨면 허용을 한 번 눌러야 받습니다(무료, 하루 25회 한도). ") + "다음 실적 예정일은 일정 탭 자료를 씁니다. 멀티레그 주문은 다리별로 따로 체결될 수 있습니다.")); }
    else row(c, "실적 발표일", M.earnState === "ok" ? "자료 없음" : "불러오는 중…", M.earnState === "ok" ? "SEC 에 8-K 실적 공시가 없는 종목입니다(ETF 등)." : "");
    // ⑪ 배수와 유형
    c = card("⑪ 배수와 유형 — 지금 값이 자기 이력의 어디인가", "문서 제2장: 절대값이 아니라 위치로 본다. 자기 이력 백분위 · 동종업계 백분위 · PEG · 유형별 지표 3개.");
    const ann = L.rawEps ? l2AnnualEps(L.rawEps) : [], ph = ann.length ? l2PerHistory(ann, w, px) : null, fm = C.fm, base = L.fund;
    if (ph && ph.cur) { row(c, "PER", ph.cur.toFixed(1) + "배", "종가 ÷ 직전 회계연도 희석 EPS " + f2(ph.eps) + " (" + ph.epsEnd + " 끝)");
      if (fm && fm.perTtm) row(c, "PER(최근 4개 분기 합)", fm.perTtm.toFixed(1) + "배", "TTM EPS " + f2(fm.ttm.val) + " (" + fm.ttm.end + " 까지) — 회계연도 값과 섞지 않도록 따로 표시");
      if (ph.pct != null) row(c, "자기 이력 백분위", ph.pct.toFixed(0) + "%", "최근 " + ph.years.toFixed(1) + "년 주봉 " + ph.n + "개 중 지금보다 낮았던 비율 · 범위 " + ph.lo.toFixed(1) + " ~ " + ph.hi.toFixed(1) + " · 중앙값 " + ph.med.toFixed(1) + " (적자였던 해는 빠짐)");
      const g = base && base.epsY && base.epsY.pct > 0 ? base.epsY.pct : null; row(c, "PEG(과거 성장률 기준)", g ? (ph.cur / g).toFixed(2) : "계산 불가", g ? "PER ÷ 연 EPS 증가율 " + g.toFixed(0) + "% — 문서의 PEG 는 '예상' 성장률을 쓰지만 예상치 자료는 유료라 지난 1년 실적을 썼습니다. 성장률이 유지된다는 보장은 없습니다" : "연 EPS 증가율이 없거나 0 이하"); }
    else row(c, "PER", L.fundState === "ok" ? "계산 불가" : L.fundState === "nocik" ? "대상 아님" : "불러오는 중…", L.fundState === "ok" ? "직전 회계연도 EPS 가 0 이하이거나 자료가 없습니다" : "");
    if (M.peers && M.peers.rows && M.peers.rows.length && ph && ph.cur) { const pp = l2PeerPer(M.peers.rows, sym, ph.cur); if (pp.med != null) row(c, "동종업계 PER 중앙값", pp.med.toFixed(1) + "배", M.peers.industry + " " + pp.n + "곳(S&P 500 안) · 이 종목은 그중 " + (pp.pct == null ? "–" : pp.pct.toFixed(0) + "% 위치") + " · 회사별 직전 회계연도 EPS 기준(분할 미조정 값이 섞일 수 있음)"); else row(c, "동종업계 PER", "비교 불가", "같은 산업에서 EPS 가 양수인 회사가 3곳 미만"); }
    else if (M.peersState === "ok") row(c, "동종업계 PER", "비교 불가", "시장 탐색 목록(S&P 500)에 없는 종목이거나 같은 산업 회사가 4곳 미만");
    { const cyc = M.peers && /^(Energy|Materials|Industrials)$/i.test(String(M.peers.sector || "")) || (M.peers && /Semiconductor|Steel|Oil|Mining|Chemical|Airline|Automobile|Homebuilding/i.test(String(M.peers.industry || "")));
      const auto = l2Type({ ni: base ? base.ni : null, revGrowthY: fm ? fm.revGrowthY : null, roe: base ? base.roe : null, fcfMargin: fm ? fm.fcfMargin : null, payout: L.payout, cyclical: cyc }), saved = read("l2-type", {})[sym] || "", type = saved || auto;
      const f = el("div", "lform"); sel(f, "type", sym, "기업 유형(직접 고르기)", [["", "자동: " + (auto || "분류 안 됨")]].concat(Object.keys(L2_TYPES)), saved); c.appendChild(f);
      if (type) row(c, "이 유형에서 볼 지표 3개", type, L2_TYPES[type].join(" · ") + (saved ? "" : " — 자동 분류는 이 화면이 정한 규칙(매출 성장 20% 이상 → 고성장, 순이익 적자 → 턴어라운드, 배당성향 40% 이상 → 배당형, 업종 → 경기민감, ROE 17%·FCF 마진 10% → 퀄리티)"));
      if (L.payout != null) row(c, "배당성향", L.payout.toFixed(0) + "%", "배당 지급액 ÷ 순이익(직전 회계연도)"); }
    // ⑫ 패턴
    c = card("⑫ 패턴 후보 — 사람이 확정", "문서 제16·17장: 자동 탐지는 오탐이 많아 후보만 보여 준다. 컵 = 선행 상승 30% 이상 · 7주 이상 · 깊이 12~33% · 좌우 고점 차 5% 이내. 3번째 바닥부터 경고.");
    { const cup = l2Cup(w), bc = l2BaseCount(w, X.lsSma), dv = l2Diverge(d, l2RsiArr(d, 14), X.lsSwings), rs = l2Rs(w, L.mkt);
      if (cup) { row(c, "손잡이 달린 컵 후보", cup.left + " ~ " + cup.right, cup.weeks + "주 · 깊이 " + cup.depth.toFixed(0) + "% · 선행 상승 " + cup.prior.toFixed(0) + "% · 좌 " + f2(cup.leftHigh) + " / 우 " + f2(cup.rightHigh));
        row(c, "손잡이", cup.handle ? cup.handle.weeks + "주 · 깊이 " + cup.handle.depth.toFixed(1) + "%" : "아직 없음", cup.handle ? ok(cup.handle.okDepth && cup.handle.okVol, "깊이 1/3 이내 · 거래량 줄어듦", (cup.handle.okDepth ? "" : "깊이 초과 ") + (cup.handle.okVol ? "" : "거래량 안 줄어듦")) : "우측 고점 뒤 1~2주 눌림이 생기면 표시");
        row(c, "피봇 후보", f2(cup.pivot), "이 값을 ⑤ 칸의 '피봇가'에 넣으면 돌파 조건(종가 + 거래량 1.4배)과 매수 가능 구간을 계산합니다"); }
      else row(c, "손잡이 달린 컵 후보", "없음", "최근 주봉에서 문서의 네 조건을 함께 만족하는 모양이 없습니다");
      if (bc) row(c, "바닥 횟수", bc.since ? bc.count + "번째" + (bc.open ? " (진행 중)" : "") : "2단계 아님", bc.since ? bc.since + " 2단계 시작 뒤 고점에서 12% 이상 눌린 횟수(이 화면이 정한 세는 법) · " + ok(bc.count < 3, "1~2번째", "3번째 이상 — 문서: 후기 바닥 경고") : "주가가 오르는 30주선 위에 있지 않아 세지 않습니다", bc.count >= 3 ? "warn" : "");
      row(c, "다이버전스(RSI)", dv && dv.length ? dv.map(x => x.type).join(", ") : "없음", dv && dv.length ? dv.map(x => x.note + " (" + x.day + ")").join(" · ") + " — 스윙이 확정된 뒤(5봉 지연)에만 판정" : "확정된 최근 스윙 두 개에서 가격과 RSI 방향이 같습니다");
      if (rs) row(c, "상대강도 선(종목 ÷ SPY)", pc(rs.chg13), "13주 전 대비 · 52주 최고의 5% 안 " + (rs.nearHigh ? "예" : "아니오") + " · " + ok(rs.pass, "선 상승 + 신고가 부근", "조건 미충족")); L.baseCount = bc && bc.since ? bc.count : null; }
    // ⑬ 시장 폭
    c = card("⑬ 시장 폭 — 지수만 오르는가", "문서 제6장: 상승-하락선(A/D)이 지수를 못 따라오면 소수 대형주만 끄는 후반부. 팔로스루 데이 = 저점 뒤 4~7일째 지수 +1.5% 이상 + 거래량 증가.");
    { const ft = M.mktD ? l2FollowThrough(M.mktD) : null, dvg = M.ad && M.mktD ? l2AdDiverge(M.ad, M.mktD) : null, last = M.ad && M.ad.length ? M.ad[M.ad.length - 1] : null;
      if (last) { row(c, "마지막 거래일 상승 · 하락", last.adv + " · " + last.dec, last.d + " · S&P 500 종목 " + (M.adN || "") + "개 기준"); row(c, "상승-하락선 20일 변화", (dvg && dvg.chg20 >= 0 ? "+" : "") + (dvg ? dvg.chg20 : "–"), dvg ? "SPY 는 20일 최고 부근 " + (dvg.idxNear ? "예" : "아니오") + " · A/D 선은 20일 범위 상단 " + (dvg.adNear ? "예" : "아니오") + (dvg.diverge ? " · 문서: 지수만 오르는 괴리" : "") : "", dvg && dvg.diverge ? "warn" : ""); }
      else row(c, "상승-하락선", M.adState === "ok" ? "받지 못함" : "불러오는 중…", M.adState === "ok" ? "" : "S&P 500 종목 일봉을 받는 중입니다(하루 한 번, 수십 초).");
      if (ft) row(c, "팔로스루 데이", ft.ft ? ft.ft.day + " (+" + ft.ft.chg.toFixed(1) + "%, " + ft.ft.n + "일째)" : "없음", "SPY 최근 60일 저점 " + ft.lowDay + " (고점 대비 " + pc(ft.drop) + ") · 그 뒤 " + ft.daysSince + "거래일 · 문서: 실패율이 있는 빠른 신호");
      L.mktMore = { diverge: dvg ? dvg.diverge : null, ft: ft && ft.ft ? ft.ft.day : null }; }
    // ⑭ 경기·환율
    c = card("⑭ 경기와 환율", "문서 제4장: 섹터 사이클 좌표와 원화 기준 손익. 원화 수익률 = (1 + 주가 수익률)(1 + 환율 변화) − 1.");
    { const p = L.macro && L.macro.pmi; if (p) row(c, "ISM PMI 제조업 · 서비스업", p.mfg + " · " + p.svc, p.month + " · 50 위는 확장 · 출처 " + p.source + " (하루 한 번 저장한 값)"); else row(c, "ISM PMI", "자료 없음", "data/macro.json 에 pmi 값이 없습니다");
      if (M.fx && M.fx.length) { const a = M.fx[0], b = M.fx.find(r => r.d <= new Date(Date.parse(a.d) - 30 * 86400000).toISOString().slice(0, 10)); row(c, "원/달러", a.c.toFixed(1), a.d + (b ? " · 30일 전 " + b.c.toFixed(1) + " (" + pc((a.c / b.c - 1) * 100) + ")" : "") + " · 출처 Twelve Data"); } else if (M.cerr.fx) row(c, "원/달러", "받지 못함", "이 탭 위 '받지 못한 칸' 줄에 이유가 있습니다", "warn"); else row(c, "원/달러", "불러오는 중…", ""); }
    // ⑮ 매매 기록
    c = card("⑮ 매매 기록 — 규칙을 지켰는가", "문서 제5·8·9·19장: 수익률보다 규칙 준수율을 먼저 본다. 감정 태그 한 단어, 손절 주문 여부, 진입 시간대를 기록하고 R(손절 거리의 몇 배를 벌었나)로 성적을 낸다.");
    { const S = read("lens-size", {}), f = el("div", "lform"), entry = +S.entry || px, stops = X.lsStops(entry, C.atr, C.zn ? C.zn.all : [], +S.pivot), stop = +S.stop || (stops ? stops.pick.p : entry * 0.92), sz = X.lsSize(+S.equity, +S.risk || 2, entry, stop, +S.target);
      inp(f, "tr", "entry", "진입가", f2(entry).replace(/,/g, "")); inp(f, "tr", "stop", "손절가", f2(stop).replace(/,/g, "")); inp(f, "tr", "target", "목표가", S.target || ""); inp(f, "tr", "qty", "수량", sz ? sz.qty : "");
      sel(f, "tr", "emotion", "지금 감정(한 단어)", ["확신", "무덤덤", "조급", "만회", "불안", "흥분"], "무덤덤"); sel(f, "tr", "tool", "도구", ["현물", "옵션 매수", "옵션 매도", "스프레드"], "현물");
      sel(f, "tr", "stopSet", "손절 주문을 함께 넣었나", [["y", "예"], ["n", "아니오"]], "y"); inp(f, "tr", "why", "무효 조건(한 줄)", "", "text"); c.appendChild(f);
      const g = (L.gate && L.gate.rows ? L.gate.rows : []).map(r => ({ n: r[0], p: r[1] })), fails = g.filter(x => x.p === false).map(x => x.n);
      const b = el("button", "wbtn", sym + " 진입 기록"); b.type = "button"; b.dataset.l2 = "add"; c.appendChild(b);
      c.appendChild(el("p", "foot", "기록하면 지금의 규칙서 점검 결과가 함께 저장됩니다" + (fails.length ? " — 지금 미달: " + fails.join(", ") + " (기록은 되지만 '게이트 건너뜀'으로 표시)" : " — 지금 미달 없음") + ". 진입 시간대(미국 동부 기준)와 그날 환율도 자동으로 붙습니다. 실제 주문은 넣지 않습니다. 저장 위치: " + (M.where === "db" ? "내 계정(다른 기기에서도 보임)" : M.where === "local" ? "이 기기" : "확인 중")));
      const open = (M.trades || []).filter(t => !(t.exit > 0)), done = (M.trades || []).filter(t => t.exit > 0);
      if (open.length) { c.appendChild(el("p", "lsub", "보유 중 " + open.length + "건")); open.forEach(t => { const now = t.sym === sym ? px : M.px[t.sym], R = now > 0 && t.entry > t.stop ? (now - t.entry) / (t.entry - t.stop) : null, wk = Math.floor((Date.now() - t.opened) / (7 * 86400000)), fx = l2Fx(t.entry, now, t.fx, M.fx && M.fx[0] ? M.fx[0].c : null);
          row(c, t.sym + " · " + new Date(t.opened + 9 * 3600000).toISOString().slice(5, 10).replace("-", "/") + " 진입 " + f2(t.entry), now > 0 ? pc((now / t.entry - 1) * 100) + (R != null ? " (" + (R >= 0 ? "+" : "") + R.toFixed(1) + "R)" : "") : "시세 없음", "손절 " + f2(t.stop) + (t.target > 0 ? " · 목표 " + f2(t.target) : "") + " · " + t.qty + "주 · " + wk + "주째 · " + t.session + " · " + t.emotion + (t.skipped ? " · 게이트 건너뜀" : "") + (now > 0 && now <= t.stop ? " · 손절선 아래 — 문서: 예외 없이 나온다" : "") + (fx ? " · 원화 기준 " + pc(fx.krw) + " (주가 " + pc(fx.stock) + ", 환율 " + pc(fx.fx) + ")" : ""), now > 0 && now <= t.stop ? "warn" : "");
          const ff = el("div", "lform"); inp(ff, "cl" + t.id, "exit", "청산가", now > 0 ? f2(now).replace(/,/g, "") : ""); sel(ff, "cl" + t.id, "reason", "청산 사유", ["① 목표 도달", "② 손절", "③ 추세 이탈(매도 신호)", "④ 시간 손절"], "① 목표 도달"); sel(ff, "cl" + t.id, "kept", "손절선에 닿았을 때", [["na", "닿지 않았음"], ["y", "닿았고 지켰음"], ["n", "닿았지만 안 지켰음"]], "na"); c.appendChild(ff);
          const b1 = el("button", "wbtn", "청산 기록"); b1.type = "button"; b1.dataset.l2 = "close"; b1.dataset.id = t.id; const b2 = el("button", "wbtn", "기록 지우기"); b2.type = "button"; b2.dataset.l2 = "del"; b2.dataset.id = t.id; const bw = el("div", "lbtns"); bw.appendChild(b1); bw.appendChild(b2); c.appendChild(bw); }); }
      const J = l2Journal(M.trades || []); if (J.n) { c.appendChild(el("p", "lsub", "성적표 — 기록 " + J.n + "건 · 청산 " + J.closed + "건"));
        row(c, "규칙 준수율", J.compliance == null ? "–" : J.compliance.toFixed(0) + "%", "규칙서 미달 없이 들어간 매매 ÷ 전체"); row(c, "손절 설정률", J.stopSetRate.toFixed(0) + "%", "진입과 함께 손절 주문을 넣은 비율"); row(c, "손절 이행률", J.stopKeptRate == null ? "–" : J.stopKeptRate.toFixed(0) + "%", J.stopHits ? "손절선에 닿은 " + J.stopHits + "건 중 지킨 비율 — 문서: 100% 가 아니면 다른 숫자는 의미가 없다" : "손절선에 닿은 매매가 아직 없습니다", J.stopKeptRate != null && J.stopKeptRate < 100 ? "warn" : "");
        if (J.closed) { row(c, "기대값", (J.expectancy >= 0 ? "+" : "") + J.expectancy.toFixed(2) + "R", "승률 " + J.winRate.toFixed(0) + "% · 청산 " + J.closed + "건 평균" + (J.closed < 20 ? " · 문서: 20회는 쌓여야 의미" : "")); const line = (name, arr) => { if (arr.length) row(c, name, arr.map(x => x.k + " " + (x.exp >= 0 ? "+" : "") + x.exp.toFixed(1) + "R(" + x.n + ")").join(" · ")); }; line("감정 태그별", J.byEmotion); line("시간대별", J.bySession); line("청산 사유별", J.byReason);
          if (J.skip.nYes) row(c, "게이트 건너뛴 매매", (J.skip.yes >= 0 ? "+" : "") + J.skip.yes.toFixed(2) + "R (" + J.skip.nYes + "건)", "지킨 매매 " + (J.skip.no == null ? "–" : (J.skip.no >= 0 ? "+" : "") + J.skip.no.toFixed(2) + "R (" + J.skip.nNo + "건)")); } }
      if (done.length) { const ul = el("ul", "ltags"); done.slice(0, 8).forEach(t => ul.appendChild(el("li", "", t.sym + " " + f2(t.entry) + " → " + f2(t.exit) + " · " + ((t.exit - t.entry) / (t.entry - t.stop) >= 0 ? "+" : "") + ((t.exit - t.entry) / (t.entry - t.stop)).toFixed(1) + "R · " + (t.reason || "") + " · " + t.emotion))); c.appendChild(ul); }
      // 보유 종목 상관·테마
      if (open.length >= 1) { const pos = open.map(t => ({ sym: t.sym, value: (t.sym === sym ? px : M.px[t.sym] || t.entry) * t.qty })), by = {}; pos.forEach(p => { by[p.sym] = (by[p.sym] || 0) + p.value; }); const P = Object.keys(by).map(k => ({ sym: k, value: by[k] })), pf = l2Portfolio(P, M.rets || {}, +S.equity), stress = l2Portfolio(P, M.rets || {}, +S.equity, 0.9);
        if (pf) { c.appendChild(el("p", "lsub", "보유 종목 상관과 테마 노출(문서 제24장)")); row(c, "유효 종목 수", pf.effN == null ? "–" : pf.effN.toFixed(1) + " / " + pf.n, "상관을 감안하면 사실상 몇 종목인가 · 위기 가정(상관 0.9) " + (stress.effN == null ? "–" : stress.effN.toFixed(1)) + (pf.missing ? " · 시세가 없어 상관을 못 구한 쌍 " + pf.missing + "개" : ""));
          const t0 = pf.themes[0]; row(c, "가장 큰 테마 노출", t0.pct.toFixed(0) + "%", t0.syms.join(", ") + " (상관 0.6 초과로 묶음) · " + (+S.equity > 0 ? "순자산 대비" : "보유 합계 대비(⑤ 칸에 순자산을 넣으면 순자산 대비)") + " · " + ok(t0.pct <= 30, "30% 이하", "30% 초과"), t0.pct > 30 ? "warn" : "");
          if (pf.pairs.length) { const ul = el("ul", "ltags"); pf.pairs.slice(0, 10).forEach(x => ul.appendChild(el("li", "", x.a + " – " + x.b + " · 상관 " + (x.r == null ? "–" : x.r.toFixed(2)) + " (최근 120거래일)"))); c.appendChild(ul); } L.theme = t0.pct; } } else L.theme = null; }
    // ⑯ 옵션 매도 스트레스
    c = card("⑯ 옵션 매도 — 최악의 경우", "문서 제22장: 승률이 아니라 최대 손실을 먼저 본다. 스트레스 = 주가 ±25% · IV 2.5배. 손실이 순자산의 50%를 넘으면 계약 수를 줄인다. 네이키드 콜의 최대 손실은 '무한'.");
    { const Z = Object.assign({ kind: "pcs", contracts: "1", short: "", long: "", credit: "", dte: "30", iv: "" }, read("l2-sell", {})), f = el("div", "lform"); sel(f, "sell", "kind", "전략", [["cc", "커버드콜"], ["csp", "현금담보 풋매도"], ["pcs", "풋 크레딧 스프레드"], ["ccs", "콜 크레딧 스프레드"], ["np", "네이키드 풋"], ["nc", "네이키드 콜"]], Z.kind);
      inp(f, "sell", "contracts", "계약 수", Z.contracts); inp(f, "sell", "short", "매도 행사가", Z.short); inp(f, "sell", "long", "매수 행사가(스프레드)", Z.long); inp(f, "sell", "credit", "받는 프리미엄(1주당 $)", Z.credit); inp(f, "sell", "dte", "만기까지 일수", Z.dte); inp(f, "sell", "iv", "IV(%) — 비우면 지금 값", Z.iv); c.appendChild(f);
      const out = el("div", "lout"); out.id = "l2SellOut"; c.appendChild(out); paintSell(); }
    // ⑰ 절세 계좌
    c = card("⑰ 세후로 보기 — 계좌와 문턱(한국)", "문서 제10장: 설계 기준은 세전이 아니라 세후. 세율·한도는 문서에 적힌 값(설정 파일)이며 개정될 수 있다. 세무 자문이 아니다.");
    { const T = Object.assign({ dividend: "", otherFin: "", balance: "", cost: "", gain: "", isaPaid: "", pensionPaid: "" }, read("l2-tax", {})), f = el("div", "lform"); [["dividend", "올해 받을 배당(원)"], ["otherFin", "그 밖의 이자·배당(원)"], ["balance", "배당 자산 평가액(원)"], ["cost", "배당 자산 매입액(원)"], ["gain", "올해 해외주식 실현 차익(원)"], ["isaPaid", "올해 ISA 납입(원)"], ["pensionPaid", "올해 연금저축·IRP 납입(원)"]].forEach(([k, n]) => inp(f, "tax", k, n, T[k])); c.appendChild(f);
      const out = el("div", "lout"); out.id = "l2TaxOut"; c.appendChild(out); paintTax(); }
    // 남은 것
    c = card("자료가 없어 넣지 못한 것", null);
    ["예상 EPS·매출(컨센서스) 기반 Forward PER·PEG — 쓸 수 있는 무료 자료가 없어 지난 실적 기준 값으로 대신했습니다.", "옵션 체결 전체 기록이 필요한 등급 B·C, 단일 대형 체결 여부, 롤 묶기(제14장) — 무료 자료는 계약별 하루 합계와 마지막 체결만 줍니다.", "섹터별 PMI·하이일드 OAS 원자료(제4장) — 제조업·서비스업 PMI 와 HYG÷IEF 로 대신했습니다.", "휴대폰 알림(무효 조건 도달·실적 7일 전) — 이 화면은 열려 있을 때만 계산합니다. 대신 규칙서 점검표와 보유 종목 줄에 경고로 표시합니다."].forEach(t => c.appendChild(el("p", "foot", t)));
    // 규칙서 0·3·6·7단계에 보완 값 반영
    if (L.gate && L.gate.rows) { const R = L.gate.rows, set = (name, fn) => { const r = R.find(x => x[0] === name); if (r) fn(r); };
      set("0. 시장", r => { if (L.mktMore && L.mktMore.diverge != null && !/A\/D/.test(r[2])) r[2] += " · A/D 선 괴리 " + (L.mktMore.diverge ? "있음" : "없음") + " · 팔로스루 " + (L.mktMore.ft || "없음"); });
      set("3. 타이밍", r => { if (L.baseCount != null && !/번째 바닥$/.test(r[2])) { r[2] = r[2].replace(" · 몇 번째 바닥인지는 자동으로 세지 않음", "") + " · " + L.baseCount + "번째 바닥"; if (r[1] === true && L.baseCount >= 3) r[1] = false; } });
      set("6. 도구", r => { if (L.tool) { r[1] = true; r[2] = "현물은 IV 와 무관 · 옵션을 쓴다면 IV Rank " + L.tool.rank.toFixed(0) + " → " + L.tool.zone + " (⑧ 칸의 표)"; } });
      L.themeNote = L.theme != null ? "테마 노출 " + L.theme.toFixed(0) + "% (30% 기준)" : "보유 기록이 없어 테마 노출 0%"; L.themeFail = L.theme != null && L.theme > 30; if (X.paintGate) X.paintGate(); }
    if (X.fold) setTimeout(X.fold, 0);
  };
  const box = () => document.getElementById("lensBody");
  { const st = document.createElement("style"); st.textContent = ".lform select{width:100%;min-height:44px;padding:8px 10px;border-radius:10px;border:1px solid var(--line);background:var(--bg,#0b1220);color:inherit;font:inherit}.lform input[type=text]{width:100%}.lbtns{display:flex;gap:8px;flex-wrap:wrap}.lbtns .wbtn{min-height:44px}"; document.head.appendChild(st); }
  function line(out, k, val, note, tone) { const X = window.LENS, e = X.el("div", "lrow"); e.appendChild(X.el("span", "lk", k)); e.appendChild(X.el("b", "num" + (tone ? " " + tone : ""), val)); if (note) e.appendChild(X.el("i", "", note)); out.appendChild(e); }
  function vals(group) { const v = {}; box().querySelectorAll("[data-" + group + "]").forEach(i => { v[i.dataset[group]] = i.value; }); return v; }
  function paintSell() { const X = window.LENS, out = document.getElementById("l2SellOut"); if (!out) return; const v = vals("sell"); write("l2-sell", v); out.textContent = ""; const L = X.L, px = L.daily[L.daily.length - 1].c, S = read("lens-size", {}), iv = +v.iv > 0 ? +v.iv / 100 : L.opt && !L.opt.err && L.opt.call.iv ? L.opt.call.iv : null;
    const r = iv ? l2SellStress({ kind: v.kind, px, short: v.short, long: v.long, credit: v.credit, contracts: v.contracts, dte: v.dte, iv, equity: S.equity }) : null; if (!r) { out.appendChild(X.el("p", "foot", "매도 행사가와 받는 프리미엄을 넣으면 계산합니다(스프레드는 매수 행사가도)." + (iv ? "" : " IV 값이 없어 IV 칸도 채워야 합니다."))); return; }
    line(out, "최대 손실", r.infinite ? "무한" : "$" + X.f2(r.maxLoss), r.infinite ? "네이키드 콜 — 문서: 개인 투자자에게 권하지 않는다" : v.kind === "cc" ? "주가가 0 이 될 때(주식 100주 × 계약 수 보유 가정)" : v.kind === "csp" || v.kind === "np" ? "주가가 0 이 될 때" + (r.cash ? " · 배정 대금 $" + X.f2(r.cash) + " 을 실제로 들고 있어야 함" : "") : "두 행사가 차이 − 받은 프리미엄", "down");
    line(out, "받는 프리미엄", "$" + X.f2(r.credit), "이 금액이 최대 이익"); r.scenarios.forEach(s => line(out, "주가 " + (s.move > 0 ? "+" : "") + s.move + "% · IV " + s.ivx + "배", (s.pnl >= 0 ? "+$" : "−$") + X.f2(Math.abs(s.pnl)), "하루 뒤 이론 손익(지금 IV " + (iv * 100).toFixed(0) + "%)", s.pnl < 0 ? "down" : ""));
    line(out, "스트레스 판정", r.breach == null ? "순자산 필요" : r.breach ? "초과 — 계약 수를 줄일 것" : "한도 안", r.breach == null ? "⑤ 칸에 계좌 순자산을 넣으면 최악 손실을 순자산의 50%와 견줍니다" : "최악 손실 $" + X.f2(-r.worst) + " vs 순자산의 50% $" + X.f2(+S.equity * 0.5) + " · 증권사 증거금 규정은 반영하지 않음", r.breach ? "warn" : ""); }
  function paintTax() { const X = window.LENS, out = document.getElementById("l2TaxOut"); if (!out) return; const v = vals("tax"); write("l2-tax", v); out.textContent = ""; if (!M.tax) { out.appendChild(X.el("p", "foot", "세율 설정 파일을 불러오는 중입니다.")); return; } const r = l2Tax(M.tax, v), won = n => Math.round(n).toLocaleString("ko-KR") + "원";
    if (!(+v.dividend > 0) && !(+v.gain > 0) && !(+v.isaPaid > 0) && !(+v.pensionPaid > 0)) { out.appendChild(X.el("p", "foot", "숫자를 넣으면 세후 금액과 문턱까지 남은 거리를 계산합니다. 입력값은 이 기기에만 저장됩니다.")); return; }
    if (+v.dividend > 0) { line(out, "세후 배당", won(r.afterTax), "세전 " + won(+v.dividend) + " − 원천징수 15.4% " + won(r.dividendTax) + (r.yieldAfter != null ? " · 세후 배당률 " + r.yieldAfter.toFixed(2) + "%" : "") + (r.yoc != null ? " · 매입가 대비(YOC) " + r.yoc.toFixed(2) + "%" : ""));
      line(out, "건보 피부양자 문턱까지", r.toHealth > 0 ? won(r.toHealth) + " 남음" : won(-r.toHealth) + " 초과", "금융소득 1,000만원 초과 시 전액 합산(문서 값) · 재산·다른 소득 요건은 따로 확인", r.toHealth <= 0 ? "warn" : ""); line(out, "금융소득종합과세 문턱까지", r.toComprehensive > 0 ? won(r.toComprehensive) + " 남음" : won(-r.toComprehensive) + " 초과", "연 2,000만원 초과분은 다른 소득과 합산 누진", r.toComprehensive <= 0 ? "warn" : ""); }
    if (+v.gain > 0) line(out, "해외주식 양도세(직접투자)", won(r.gainTax), "(차익 − 250만원 공제) × 22% · 같은 차익이 ISA 안이면 (차익 − 200만원) × 9.9% = " + won(r.gainIsa) + " (ISA 는 국내 상장 상품만 담을 수 있음)");
    line(out, "ISA 납입 한도", r.isaLeft >= 0 ? won(r.isaLeft) + " 남음" : "한도 초과", "연 2,000만원"); line(out, "연금저축·IRP 세액공제 한도", r.pensionLeft >= 0 ? won(r.pensionLeft) + " 남음" : "한도 초과", "연 900만원 · 중도 인출 시 기타소득세 16.5%");
    out.appendChild(X.el("p", "foot", "출처: " + M.tax.source + ". " + M.tax.note)); }
  document.addEventListener("input", e => { const t = e.target; if (!t || !t.dataset) return; if (t.dataset.sell != null) paintSell(); else if (t.dataset.tax != null) paintTax(); });
  document.addEventListener("change", e => { const t = e.target; if (!t || !t.dataset) return; if (t.dataset.type != null) { const o = read("l2-type", {}); if (t.value) o[t.dataset.type] = t.value; else delete o[t.dataset.type]; write("l2-type", o); M.pending = false; window.LENS.render(); } else if (t.dataset.sell != null) paintSell(); });
  document.addEventListener("click", async e => { const b = e.target.closest ? e.target.closest("button[data-l2]") : null; if (!b) return; const X = window.LENS, L = X.L, act = b.dataset.l2; b.disabled = true;
    try { if (act === "add") { const v = vals("tr"), entry = +v.entry, stop = +v.stop; if (!(entry > 0) || !(stop > 0) || !(stop < entry) || !(+v.qty > 0)) { b.textContent = "진입가 > 손절가, 수량을 확인해 주세요"; setTimeout(() => { b.disabled = false; b.textContent = L.sym + " 진입 기록"; }, 2500); return; }
        const rows = (L.gate && L.gate.rows ? L.gate.rows : []), rr = +v.target > entry ? (+v.target - entry) / (entry - stop) : null, fails = rows.filter(r => r[1] === false).map(r => r[0]).concat(rr != null && rr < 2 ? ["7. 크기"] : []), now = Date.now();
        await saveTrade({ id: "t" + now.toString(36), sym: L.sym, entry, stop, target: +v.target || null, qty: +v.qty, opened: now, session: l2Session(now), emotion: v.emotion, tool: v.tool, stopSet: v.stopSet === "y", why: String(v.why || "").slice(0, 120), gatesOk: fails.length === 0, skipped: fails.length > 0, fails, rr, fx: M.fx && M.fx[0] ? M.fx[0].c : null, ivRank: L.ivRank == null ? null : Math.round(L.ivRank) }); M.holdKey = ""; const m = await mcp(); await loadHoldings(m); }
      else if (act === "close") { const id = b.dataset.id, t = M.trades.find(x => x.id === id), v = vals("cl" + id); if (!t || !(+v.exit > 0)) { b.disabled = false; return; } await saveTrade(Object.assign({}, t, { exit: +v.exit, closed: Date.now(), reason: v.reason, stopHit: v.kept !== "na", stopKept: v.kept === "y" })); }
      else if (act === "del") { if (b.dataset.sure !== "1") { b.dataset.sure = "1"; b.textContent = "한 번 더 누르면 지웁니다"; b.disabled = false; return; } await dropTrade(b.dataset.id); }
      M.pending = false; X.render(); } catch (err) { b.disabled = false; } });
  if (window.LENS) window.LENS.render();
})();
