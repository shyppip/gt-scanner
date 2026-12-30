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
// 2026-12-29 08:50 개발 작업: 저장 모드(커넥터 없음 · SEC 공시 목록 받기 실패)의 실적일 — data/earn_days.json 의 한 종목 항목(사람이 확인한 8-K 2.02 분기 실적 발표일)을
// l2EarnDates 와 같은 모양 [{date, when}](최신이 앞)으로 바꾼다. 날짜 형식이 아니거나 when 이 after · before · during 이 아닌 줄은 버린다. 같은 날은 한 번만. 쓸 줄이 없으면 null
// ⑪ 칸에서 회사 재무가 없는 종목(2026-12-29 09:50 개발 작업): fundState 가 "nocik"(SEC 등록번호 없음 — ETF · 목록 밖 종목)이면
// PER 칸 아래 까닭 한 줄을 돌려준다(예전엔 "대상 아님"만 보이고 까닭이 비었고, 그 아래 "동종업계 비교 불가 · 기업 유형 분류 안 됨"이 회사 주식처럼 보였음). 그 밖이면 null.
function l2PerNa(state) {
  if (state !== "nocik") return null;
  return "ETF 이거나 SEC 재무 목록에 없는 종목이라 회사 EPS 가 없습니다 — PER · 자기 이력 백분위 · PEG · 동종업계 PER · 기업 유형은 회사 주식에만 계산합니다. ETF 는 구성 종목을 각각 렌즈로 보세요";
}
// 옵션 칸(⑧ · ⑨)이 비었을 때 보일 말(2026-12-29 09:10 개발 작업): 받지 못함(커넥터 실패) · 받지 않음(커넥터 없음) · 계산 중 · 정말 자료 없음을 나눈다.
// 예전엔 커넥터가 실패해도 "옵션이 없거나 거래가 드문 종목"으로 보였고, 커넥터가 없으면 "불러오는 중…"이 끝나지 않았다.
// state: M.ivState / M.flowState, err: M.cerr.iv / M.cerr.flow, noConn: 이 화면에 커넥터가 없음, kind: "iv" | "flow"
function l2OptWait(state, err, noConn, kind) {
  const none = kind === "iv" ? { v: "계산 불가", note: "1년치 옵션 일봉이 40일보다 적습니다(옵션이 없거나 거래가 드문 종목)." } : { v: "없음", note: "옵션이 없거나 오늘 거래가 없는 종목입니다." };
  if (err) return { v: "받지 못함", note: "커넥터로 " + (kind === "iv" ? "옵션 일봉 1년치를" : "옵션 호가 · 미결제약정을") + " 받지 못해 계산하지 않았습니다 — 이 탭 위 '받지 못한 칸' 줄에 이유가 있습니다. 옵션 자료는 저장본이 없습니다.", warn: true };
  if (state === "ok") return none;
  if (noConn) return { v: "받지 않음", note: "이 화면에는 커넥터가 없어 옵션 자료를 받지 않습니다(옵션 칸은 저장본이 없습니다). Claude 앱에서 열면 받습니다.", warn: false };
  return { v: "불러오는 중…", note: kind === "iv" ? "옵션 일봉 1년치를 받는 중입니다(처음 한 번만 오래 걸림)." : "" };
}
function l2EarnFromDays(item) {
  if (!item || !Array.isArray(item.days)) return null; const seen = new Set(), out = [];
  item.days.forEach(x => { if (!x || !/^\d{4}-\d{2}-\d{2}$/.test(String(x.d)) || !isFinite(Date.parse(x.d)) || !/^(after|before|during)$/.test(String(x.when)) || seen.has(x.d)) return; seen.add(x.d); out.push({ date: x.d, when: x.when }); });
  out.sort((a, b) => (a.date < b.date ? 1 : -1)); return out.length ? { dates: out, cut: 0 } : null;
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
// 저장된 SEC 재무 파일(data/company/<티커>_fin.json)의 연간 희석 EPS → l2AnnualEps 와 같은 모양 [{end, val, filed, est}]
// 저장본의 filed 는 그 값을 다시 실은 최근 공시일이라(처음 공시일 아님) 그대로 쓰면 과거 주에 EPS 가 없음.
// 그래서 "쓸 수 있게 된 날" = min(filed, 회계연도 끝 + 90일)로 잡는다(10-K 마감 기한이 회계연도 끝 뒤 60~90일 — 늦게 낸 해는 미리 씀이 될 수 있어 화면에 적음).
// 주식 수 기준이 다른 eps_old 는 빼고, 가장 최근 회계연도에 EPS 가 없으면 옛 해로 대신하지 않고 [] (lens.js lsFundSaved 와 같은 규칙)
function l2AnnualEpsSaved(fin) {
  if (!fin || !Array.isArray(fin.annual)) return []; const D = 86400000, iso = ms => new Date(ms).toISOString().slice(0, 10);
  const all = fin.annual.filter(x => x && typeof x.end === "string" && isFinite(Date.parse(x.end))).sort((a, b) => (a.end < b.end ? -1 : 1)); if (!all.length) return [];
  const ok = x => x.eps != null && x.eps !== "" && isFinite(+x.eps) && !x.eps_old && typeof x.start === "string" && (Date.parse(x.end) - Date.parse(x.start)) / D >= 340 && (Date.parse(x.end) - Date.parse(x.start)) / D <= 380;
  if (!ok(all[all.length - 1])) return [];
  return all.filter(ok).map(x => { const lim = iso(Date.parse(x.end) + 90 * D), f = typeof x.filed === "string" && x.filed && x.filed < lim ? x.filed : lim; return { end: x.end, val: +x.eps, filed: f, est: f === lim }; });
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
// 동종업계 회사 하나씩(2026-12-27 11:50 개발 작업, 11:31 메모의 다음 후보): l2PeerPer 와 같은 규칙(EPS·종가 양수, PER 500 미만)으로 PER 낮은 순 목록 +
//   이 종목(me:true)을 제 PER 자리에 끼워 넣음 + 빠진 회사와 까닭. 반환 {rows:[{sym, per, eps, px, me}], out:[{sym, why}]}. node 로 시험 가능.
function l2PeerList(peers, sym, myPer, myEps, myPx) {
  const rows = [], out = [];
  (peers || []).forEach(p => { if (!p || p.sym === sym) return; const e = p.eps, c = p.px;
    if (e == null || !isFinite(e)) out.push({ sym: p.sym, why: "EPS 없음" }); else if (e <= 0) out.push({ sym: p.sym, why: "적자(EPS 0 이하)" });
    else if (c == null || !(c > 0)) out.push({ sym: p.sym, why: "종가 없음" }); else if (c / e >= 500) out.push({ sym: p.sym, why: "PER 500배 이상" });
    else rows.push({ sym: p.sym, per: c / e, eps: e, px: c, me: false }); });
  if (myPer > 0) rows.push({ sym, per: myPer, eps: myEps > 0 ? myEps : null, px: myPx > 0 ? myPx : null, me: true });
  rows.sort((a, b) => a.per - b.per || (a.me ? -1 : b.me ? 1 : 0));
  return { rows, out };
}
// 동종업계 목록 줄의 단추(2026-12-27 12:10 개발 작업, 11:50 메모의 다음 후보): 다른 회사 줄마다 "기업 정보"(시장 탐색 → 기업 정보, 시장 탐색 목록 회사는 모두 열림),
//   저장된 시세가 있는 회사면 "차트 열기"도. 이 종목 줄은 단추 없음. 반환 [{k:"co"|"chart", sym, label}]. node 로 시험 가능.
function l2PeerActs(sym, me, hasChart, canCo) {
  if (me || !sym) return [];
  const a = []; if (canCo) a.push({ k: "co", sym, label: "기업 정보" }); if (hasChart) a.push({ k: "chart", sym, label: "차트 열기" }); return a;
}
// 동종업계 목록 한 줄 글(2026-12-27 12:31 개발 작업, 12:10 메모의 다음 후보 — 휴대폰에서 줄마다 단추 줄이 생겨 길어지던 것을 한 줄로):
//   티커는 단추(기업 정보)로 앞에 따로 두고, 나머지 값만 짧게 "PER 10.4배 · EPS 14.21 · $148.21"(이 종목 표시는 티커 칸 아래 작은 글). fmt = 숫자 꼴(없으면 toFixed(2)). node 로 시험 가능.
function l2PeerInfo(r, fmt) {
  if (!r || !(r.per > 0)) return "";
  const f = typeof fmt === "function" ? fmt : v => v.toFixed(2);
  return "PER " + r.per.toFixed(1) + "배 · EPS " + (r.eps == null ? "–" : f(r.eps)) + " · " + (r.px == null ? "–" : "$" + f(r.px));
}
// 저장 모드 동종업계(2026-12-27 11:31 개발 작업, 10:50 메모의 다음 후보): 커넥터 없이 data/universe.json(같은 산업) · data/peers_eps.json(회사별 직전 회계연도 희석 EPS)
//   · data/market_snapshot.json(같은 거래일 확정 종가 c)로 l2PeerPer 가 받는 [{sym, eps, px}] 를 만든다. 커넥터 경로와 같은 규칙: ETF 빼고, 같은 산업 앞 40개, 4곳 미만이면 rows [].
//   반환 {industry, sector, rows, saved:true, pxAsOf, epsAt} — 화면에 "저장된 종가 · 지금 시세 아님"을 적는 데 쓴다. node 로 시험 가능.
function l2PeersSaved(uni, peerEps, snap, sym) {
  const me = (uni || []).find(x => x && x.sym === sym), base = { industry: me ? me.industry || null : null, sector: me ? me.sector || null : null, rows: [], saved: true, pxAsOf: snap && snap.as_of ? String(snap.as_of) : "", epsAt: peerEps && peerEps.collected_at_kst ? String(peerEps.collected_at_kst).slice(0, 10) : "" };
  if (!me || !me.industry) return base;
  const list = uni.filter(x => x && x.type !== "etf" && x.industry === me.industry).map(x => x.sym).slice(0, 40);
  if (list.length < 4) return base;
  const E = peerEps && peerEps.items ? peerEps.items : {}, P = snap && snap.items ? snap.items : {}, has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  base.rows = list.map(t => { const e = has(E, t) && E[t] ? +E[t].eps : NaN, c = has(P, t) && P[t] ? +P[t].c : NaN; return { sym: t, eps: isFinite(e) ? e : null, px: isFinite(c) && c > 0 ? c : null }; });
  return base;
}
// 커넥터 경로 동종업계 종가 실패 시 저장본 대체(2026-12-27 12:50 개발 작업, 12:31 메모의 다음 후보): live = 커넥터로 만든 {industry, sector, rows} 또는 null(받기 실패).
//   종가가 있는 회사가 4곳 이상이면 live 그대로. 아니면 l2PeersSaved 로 바꾸고 fallback:true · why(까닭 글) · liveN(커넥터로 종가 받은 곳 수)을 붙인다.
//   저장본도 종가 있는 곳이 4곳 미만이면 live 를 그대로(null 이면 null) 돌려줌. node 로 시험 가능.
function l2PeersPick(live, uni, peerEps, snap, sym, why) {
  const priced = o => o && Array.isArray(o.rows) ? o.rows.filter(r => r && r.px != null && +r.px > 0).length : 0, n = priced(live);
  if (live && live.rows && live.rows.length && n >= 4) return live;
  if (live && live.rows && !live.rows.length) return live;   // 같은 산업 4곳 미만 — 저장본도 같은 규칙이라 바꿀 것 없음
  const sv = peerEps && snap ? l2PeersSaved(uni, peerEps, snap, sym) : null;
  if (!sv || !sv.rows.length || priced(sv) < 4) return live;   // 저장본도 모자라면 예전 그대로(null 이면 줄 없음 · "받지 못한 칸"에만)
  sv.saved = false; sv.fallback = true; sv.liveN = n; sv.why = why ? String(why) : (live ? "종가를 받은 회사가 " + n + "곳뿐" : "받기 실패");
  return sv;
}
// 동종업계 PER 설명 끝에 붙는 출처 글(중앙값 줄 · 목록 아래 글 공통). kind "row" | "foot"
function l2PeerSrcNote(peers, kind) {
  if (!peers) return "";
  if (peers.fallback) return kind === "row" ? " — 커넥터로 다른 회사 종가를 받지 못해(" + (peers.why || "받기 실패") + ") 저장본으로 대신함: 다른 회사는 " + (peers.pxAsOf || "?") + " 확정 종가(시장 탐색 저장본) · " + (peers.epsAt || "?") + " 받은 SEC EPS, 이 종목은 커넥터로 받은 최근 종가(날짜가 다를 수 있음)"
    : "커넥터로 다른 회사 종가를 받지 못해(" + (peers.why || "받기 실패") + ") 다른 회사 종가는 " + (peers.pxAsOf || "?") + " 확정 종가(저장본)로 대신했습니다. 이 종목은 커넥터로 받은 최근 종가라 날짜가 다를 수 있습니다. ";
  if (peers.saved) return kind === "row" ? " — 저장 모드: 다른 회사는 " + (peers.pxAsOf || "?") + " 확정 종가(시장 탐색 저장본) · " + (peers.epsAt || "?") + " 받은 SEC EPS, 이 종목은 저장된 일봉 종가(지금 시세 아님)"
    : "다른 회사 종가는 " + (peers.pxAsOf || "?") + " 확정 종가(저장본), 이 종목은 저장된 일봉 종가 — 지금 시세가 아닙니다. ";
  return kind === "row" ? "" : "다른 회사 종가는 Stock Relay 지연 시세의 마지막 일봉 종가입니다. ";
}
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
// 2026-12-29 07:50 개발 작업: 저장 모드(커넥터로 봉을 못 받음)용 상승-하락선 — data/breadth.json 의 rows([날짜, 오른 수, 내린 수, …])에서 cut 날짜 이하만 누적. l2AdLine 과 같은 {d, adv, dec, line} 모양. 못 읽는 줄은 건너뜀
function l2AdFromBreadth(rows, cut) {
  let cum = 0; return (Array.isArray(rows) ? rows : []).filter(r => Array.isArray(r) && /^\d{4}-\d{2}-\d{2}$/.test(r[0]) && isFinite(r[1]) && isFinite(r[2]) && (!cut || r[0] <= cut)).slice().sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0)).map(r => { cum += +r[1] - +r[2]; return { d: r[0], adv: +r[1], dec: +r[2], line: cum }; });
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
// ── ⑰ "올해 …" 칸의 연도 구분(2026-12-24 개발 작업) ──
// "l2-tax" 에 적은 해(year)를 함께 저장한다. year 가 없는 값은 이 기능 전에 적은 것이고, 이 화면은 2026-12 에 만들어졌으므로 2026년 값으로 본다.
// 해가 바뀌어도 지난해 값을 스스로 지우지 않는다. "새로 적기"를 누르면 "l2-tax-prev"({연도: {칸: 값}}, 최근 3개 해)로 옮긴다. mybackup.js 도 함께 쓴다.
const L2_TAX_Y = ["dividend", "otherFin", "gain", "isaPaid", "pensionPaid"], L2_TAX_PREV = "l2-tax-prev", L2_TAX_BORN = 2026;
const l2KrYear = ms => +new Date(ms + 9 * 3600000).toISOString().slice(0, 4);
// 저장된 값이 몇 년 것인지 → {year, stale(지난해 이전 값인지)}. "올해" 칸이 모두 비어 있으면 지금 해로 본다
function l2TaxYear(T, now) {
  const o = T && typeof T === "object" ? T : {}; if (!L2_TAX_Y.some(k => o[k] != null && String(o[k]).trim() !== "")) return { year: now, stale: false };
  const y = Number.isInteger(o.year) && o.year >= 2000 ? o.year : L2_TAX_BORN; return y < now ? { year: y, stale: true } : { year: now, stale: false };
}
// 지난해 값을 따로 옮기고 "올해" 칸을 비운다 → {tax, prev}. 평가액 · 매입액은 해와 상관없어 그대로 둔다. 지난해 값이 아니면 그대로 돌려준다
function l2TaxRoll(T, P, now) {
  const w = l2TaxYear(T, now), tax = Object.assign({}, T, { year: now }), prev = P && typeof P === "object" && !Array.isArray(P) ? Object.assign({}, P) : {}; if (!w.stale) return { tax, prev };
  const old = {}; L2_TAX_Y.forEach(k => { if (tax[k] != null && String(tax[k]).trim() !== "") old[k] = String(tax[k]); tax[k] = ""; }); prev[w.year] = old;
  Object.keys(prev).filter(y => /^\d{4}$/.test(y)).sort().slice(0, -3).forEach(y => { delete prev[y]; }); return { tax, prev };
}
// 저장된 ⑰ 값에서 y 년의 해외주식 실현 차익(원) 또는 null. 읽기만 한다 — 관심종목 탭 세금 카드(holdtax.js)가 두 곳에 적은 값을 견줄 때도 쓴다(2026-12-24 21:3x)
function l2GainOf(T, P, y, now) {
  const w = l2TaxYear(T, now), p = P && typeof P === "object" ? P[y] : null, t = w.year === +y ? (T || {}).gain : p && typeof p === "object" ? p.gain : null, s = t == null ? "" : String(t).trim();
  return s !== "" && isFinite(+s) ? +s : null;
}
// ── ⑰ "올해 해외주식 실현 차익"을 관심종목 탭 "판 기록"에서 가져오기(2026-12-24 개발 작업) ──
// 셈은 selllog.js 의 slgCalc · slgCost 를 그대로 쓴다(S 로 받음). 그 카드의 "수수료 · 환전 비용까지 빼 보기"가 켜져 있고 비율을 읽을 수 있으면 매매수수료를 뺀 합계(gain), 아니면 빼지 않은 합계 — 그 카드의 "이 합계 넣기"와 같은 값이다.
// → {n 그 해 건수, used 원화로 셈한 건수, noFx 환율이 없어 뺀 건수, guess 살 때 환율을 몰라 판 날 환율로 셈한 건수, fee 수수료를 뺐는지, sum 원(정수) 또는 null}
function l2TaxSold(rows, year, fxOn, F, S) {
  const R = S.calc(rows, year, fxOn, null), used = R.n - R.noFx, C = used && F && !F.none && !F.bad ? S.cost(R.L, F.c, null) : null;
  return { n: R.n, used, noFx: R.noFx, guess: R.guess, fee: !!C, sum: used ? Math.round(C ? C.gain : R.won) : null };
}
// ── ⑰ "올해 받을 배당"을 관심종목 탭 "산 기록"과 data/dividends.json 으로 셈하기(2026-12-24 개발 작업) ──
// 주 수를 되짚는 셈은 symdiv.js 의 tdvCalc 를 그대로 쓴다(calc 로 받음). 해는 미국 지급일(모르면 배당락일)로 나눈다 — "해마다 나눠 보기"(tdvYears)와 같다.
// 칸이 "세전" 원화라 미국 세금을 떼기 전 값이다. 배당락이 아직 안 온 것도 회사가 발표했으면 지금 주 수로 넣는다. 발표하지 않은 배당은 추정하지 않는다.
// fxOf(날짜) → {f 환율, est 지급 전이거나 저장된 환율이 없어 최근 환율로 셈했는지} 또는 null. today = 미국 날짜, wait = tdvCalc 의 TDV_WAIT, edge = TDV_EDGE("12-25")
// → {items [{sym, ex, pay, ps, q, usd, won 또는 null, est, ahead 아직 지급 전}](지급일순), sum 원(정수) 또는 null, noFx, est, ahead {n, won}, edge [그해 끝 지급이라 한국 입금이 다음 해일 수 있는 것], prev [지난해 끝 지급이라 올해 들어왔을 수 있는 것], later [지급일을 몰라 넣지 않은 것], none, unk, lost [자료가 잘려 빠졌을 수 있는 종목], src}
function l2TaxDiv(buys, sells, div, splitsOf, fxOf, year, today, calc, wait, edge) {
  const y = String(year), end = y + "-12-31", V = calc(buys, sells, [...new Set(buys.map(x => x.sym))].sort(), div, splitsOf, () => null, end, 0), items = [], prev = [], later = [];
  V.list.forEach(o => {
    o.items.concat(o.wait).forEach(x => {
      const d = x.pay || x.ex, z = { sym: o.sym, ex: x.ex, pay: x.pay, ps: x.ps, q: x.q, usd: x.usd };
      if (d.slice(0, 4) === String(year - 1) && x.pay && x.pay.slice(5) >= edge) prev.push(z);
      if (d.slice(0, 4) !== y) return; if (!x.pay && o.wait.includes(x)) { later.push(z); return; }
      const F = fxOf(d); z.ahead = x.pay ? x.pay > today : (Date.parse(today) - Date.parse(x.ex)) / 86400000 < wait; z.won = F ? x.usd * F.f : null; z.est = !!(F && F.est); items.push(z);
    });
  });
  items.sort((a, b) => ((a.pay || a.ex) < (b.pay || b.ex) ? -1 : (a.pay || a.ex) > (b.pay || b.ex) ? 1 : a.sym < b.sym ? -1 : 1));
  const ok = items.filter(x => x.won != null), add = L => L.reduce((t, x) => t + x.won, 0), A = ok.filter(x => x.ahead);
  return { items, sum: ok.length ? Math.round(add(ok)) : null, noFx: items.length - ok.length, est: ok.filter(x => x.est).length, ahead: { n: A.length, won: Math.round(add(A)) }, edge: ok.filter(x => x.pay && x.pay.slice(5) >= edge), prev, later, none: V.none, unk: V.unk, lost: V.list.filter(o => o.lost && o.lost.slice(0, 4) >= y).map(o => o.sym), src: V.src };
}
// ── ⑰ "배당 자산 평가액 · 매입액"을 관심종목 탭 "내 보유 한눈에"에서 가져오기(2026-12-24 개발 작업) ──
// 넣는 종목: 지금 보유 가운데 최근 365일 안에 배당락이 있었거나 다음 배당이 발표된 종목(data/dividends.json). 배당이 없는 종목까지 넣으면 배당률이 낮아 보여서 뺀다.
// hold = holdsum.js hsmCalc 의 rows(달러), recs = buylog.js bylCalc 결과, same = bylSame. 평가액 = 달러 평가 금액 × 지금 환율(fxNow).
// 매입액 = 평균 단가 × 주 수 × 살 때 환율. 살 때 환율은 ① 산 기록(보유 값과 같고 환율을 다 알 때) ② "지금 모두 판다면 세금은" 카드에 적은 살 때 환율(fxTyped) ③ 둘 다 없으면 지금 환율(how "now" — 화면에 반드시 알린다)
// → {items [{sym, value, cost, fx, how "rec" | "typed" | "now"}](평가액 큰 순), balance 원 · cost 원(정수) 또는 null, none 배당이 없어 뺀 것, unk 배당 자료를 확인하지 못해 뺀 것}
function l2TaxAsset(hold, div, recs, fxNow, fxTyped, today, same) {
  const from = new Date(Date.parse(today) - 365 * 86400000).toISOString().slice(0, 10), S = div.symbols, zero = Array.isArray(div.checked_none) ? div.checked_none : [], items = [], none = [], unk = [];
  hold.forEach(h => {
    const d = Object.prototype.hasOwnProperty.call(S, h.sym) ? S[h.sym] : null; if (!d || !Array.isArray(d.history)) { (zero.includes(h.sym) ? none : unk).push(h.sym); return; }
    if (!d.history.some(x => x && x.amount > 0 && typeof x.ex === "string" && x.ex >= from)) { none.push(h.sym); return; }
    const r = recs.find(x => x.sym === h.sym), rec = !!r && !r.over && r.fx > 0 && same(h, r), how = rec ? "rec" : fxTyped > 0 ? "typed" : "now", fx = rec ? r.fx : how === "typed" ? fxTyped : fxNow;
    items.push({ sym: h.sym, value: h.value * fxNow, cost: h.cost * fx, fx, how });
  });
  items.sort((a, b) => b.value - a.value || (a.sym < b.sym ? -1 : 1)); const add = k => (items.length ? Math.round(items.reduce((t, x) => t + x[k], 0)) : null);
  return { items, balance: add("value"), cost: add("cost"), none, unk };
}
// 커넥터 실패 안내(2026-12-19 13:51 개발 작업): 칸마다 기록한 커넥터 오류를 같은 안내끼리 묶어 한 줄씩 만든다.
// cerr = { 칸 이름: {server, code, message} }, names = { 칸 이름: 화면 이름 }(이 순서대로), why = ui.js 의 connWhy(없으면 짧은 예전 문구).
// 2026-12-19 18:11 개발 작업: x.relay(ui.js connRelay 가 돌려준 {why, raw, status?, msg?})가 있으면 relayWhy(= connRelayWhy)로 "받은 값을 읽지 못함·응답 코드 N·서버가 거절함" 한 줄을 만든다. x.what = 무엇을 받으려 했는지.
function l2ConnGroups(cerr, names, why, relayWhy) {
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
  return groups;
}
// 짧은 글(short = topbar.js tpbShort)이 같은 묶음끼리 한 줄로(2026-12-26 16:32 회차): 여덟 칸이 모두 호출 한도에 걸려도 한 줄. texts = 줄이지 않은 까닭들
function l2ConnMerge(groups, short) { const out = [], at = {}; groups.forEach(g => { const k = short(g.text); if (at[k] == null) { at[k] = out.length; out.push({ parts: [], texts: [] }); } const o = out[at[k]]; o.parts.push(...g.parts); o.texts.push(g.text); }); return out; }
// 같은 실패 안내 두 번 줄이기(2026-12-27 14:10 개발 작업): 렌즈 맨 위 "받지 못한 칸: … — 〈까닭〉" 줄과 바로 아래 봉(일봉 · 주봉) 실패 줄(lens.js tpbLine "lens")이 같은 짧은 글이면
//  아래 줄의 짧은 글만 L2_DUP_SAY 로 바꾼다("까닭 보기" · 다시 계산 단추 · 줄이지 않은 글은 그대로). 앞 "받지 못한 칸: … — " · 끝 마침표 · 띄어쓰기만 무시하고 비교, 받는 중 글은 같다고 보지 않는다.
const L2_DUP_SAY = "일봉 · 주봉도 위와 같은 까닭으로 받지 못했습니다";
function l2DupWhy(mainSay, shorts) {
  const n = t => String(t == null ? "" : t).replace(/^받지 못한 칸: .*? — /, "").replace(/[.\s]+$/, "").replace(/\s+/g, " ").trim();
  const a = n(mainSay); if (!a || /받는 중|불러오는 중|계산하는 중|아직 받지 않았/.test(a)) return false;
  return (Array.isArray(shorts) ? shorts : [shorts]).some(x => n(x) === a);
}
function l2ConnLines(cerr, names, why, relayWhy) { return l2ConnGroups(cerr, names, why, relayWhy).map(g => "받지 못한 칸: " + g.parts.join(" · ") + " — " + g.text); }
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
// 저장 파일 data/usdkrw.json 의 rows([["YYYY-MM-DD", 원], …], 옛날이 위) → M.fx 모양 [{d, c}](새 날이 위). 날짜 · 값이 이상한 줄은 빼고, 같은 날은 뒤 줄 — 08:10 개발 작업
function l2FxFromFile(rows) {
  if (!Array.isArray(rows)) return [];
  const by = {};
  rows.forEach(r => { if (!Array.isArray(r)) return; const d = String(r[0] == null ? "" : r[0]).slice(0, 10), c = +r[1]; if (/^\d{4}-\d\d-\d\d$/.test(d) && isFinite(c) && c > 0) by[d] = c; });
  return Object.keys(by).sort().reverse().map(d => ({ d, c: by[d] }));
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
/* 렌즈 ⑮ 매매 기록 저장(db lens_trades) 실패 까닭을 다른 카드의 안내와 같은 형식으로(2026-12-30 16:51 개발 작업, 후보 12 · 16:31 기록의 이어 할 후보).
   l2TradeWhy(e, where, phase) → "매매 기록 저장소 · 〈상태〉 — 〈할 일〉" 한 줄. 코드 뜻은 watch.js watchDbWhy 와 같은 db 오류 코드 표를 따른다.
   where === "local": 이 기기(브라우저) 저장소 실패. phase: "read" 읽기 · "save" 저장(이 기기로 대신 저장했음) · "drop" 지우기(화면에서만 빠짐).
   e.message 가 "t" 이면 lens2.js 가 건 시간 초과(읽기 10초). 글자는 el() 의 textContent 로만 넣는다. */
const L2_TRADE_DB = "매매 기록 저장소";
function l2TradeCode(e) { return e == null ? "" : typeof e === "string" ? e : e.code ? String(e.code) : e.message === "t" ? "timeout" : ""; }
function l2TradeWhy(e, where, phase) {
  if (where === "local") return "이 기기(브라우저) 저장소 · 쓰지 못함 — 브라우저 저장 공간이 가득 찼거나 사생활 보호(시크릿) 창일 수 있습니다. 지금 적은 기록은 이 화면을 닫으면 사라집니다.";
  const c = l2TradeCode(e), msg = e && typeof e === "object" && e.message && e.message !== "t" ? String(e.message).replace(/\s+/g, " ").slice(0, 70) : "";
  const after = phase === "read" ? "내 계정의 기록 대신 이 기기에 저장된 기록을 보여 줍니다." : phase === "drop" ? "화면에서만 빠졌고 내 계정에는 남아 있어, 다시 열면 다시 보입니다." : "이 기록은 이 기기에만 저장했고, 이 화면에서는 뒤의 기록도 이 기기에 저장합니다.";
  let state, fix;
  if (c === "invalid_argument" || c === "transform_error") { state = "저장을 받아 주지 않음"; fix = "보기 전용으로 공유받은 화면이면 쓸 수 없습니다."; }
  else if (c === "resource_exhausted") { state = "너무 자주 저장해 잠시 쉼"; fix = "1분쯤 뒤 이 화면을 새로 열어 주세요."; }
  else if (c === "quota_exceeded") { state = "저장 공간이 가득 참" + (msg ? "(" + msg + ")" : ""); fix = "다시 해도 같습니다. 오래된 기록을 지운 뒤 이 화면을 새로 열면 내 계정에 다시 저장됩니다."; }
  else if (c === "revoked" || c === "not_granted" || c === "capability_disabled" || c === "capability_removed") { state = "이 화면에서 연결이 끊김"; fix = "이 화면을 새로 열면 다시 연결합니다."; }
  else if (c === "unavailable") { state = "잠시 응답 없음"; fix = phase === "read" ? "이 화면을 새로 열면 다시 읽습니다." : "한 번 더 시도했지만 안 됐습니다."; }
  else if (c === "timeout") { state = "10초 안에 답이 없음"; fix = "이 화면을 새로 열면 다시 읽습니다."; }
  else { state = "잠시 응답 없음(" + (c || "코드 없음") + ")"; fix = "잠시 뒤 이 화면을 새로 열어 주세요."; }
  return L2_TRADE_DB + " · " + state + " — " + fix + " " + after;
}
// unavailable 만 짧게 쉬었다가 한 번 더(set · delete 는 같은 값을 두 번 써도 결과가 같다). 다른 코드는 그대로 던진다.
async function l2TradeRetry(job, wait) {
  try { return await job(); } catch (e) { if (l2TradeCode(e) !== "unavailable") throw e; await new Promise(r => setTimeout(r, wait == null ? 800 : wait)); return await job(); }
}
if (typeof module !== "undefined") module.exports = { L2_TRADE_DB, l2TradeCode, l2TradeWhy, l2TradeRetry, l2PerNa, l2OptWait, l2EarnFromDays, l2DupWhy, L2_DUP_SAY, l2PeersPick, l2PeerSrcNote, l2PeerList, l2PeerActs, l2PeerInfo, l2PeersSaved, l2GainOf, l2TaxAsset, l2TaxDiv, l2TaxSold, l2ConnLines, l2ConnGroups, l2ConnMerge, l2Ncdf, l2Bs, l2Iv, l2ThirdFriday, l2Step, l2Occ, l2IvPlan, l2IvSeries, l2IvRank, l2Matrix, L2_MATRIX, l2EarnDates, l2EarnClean, l2EarnMoves, l2EmVsHist, l2Crush, l2AnnualEps, l2AnnualEpsSaved, l2PerHistory, l2PeerPer, l2Type, L2_TYPES, l2Cup, l2BaseCount, l2Diverge, l2RsiArr, l2Rs, l2FollowThrough, l2AdLine, l2AdFromBreadth, l2AdDiverge, l2Session, l2Journal, l2Corr, l2Portfolio, l2Fx, l2SellStress, l2Tax, l2TaxYear, l2TaxRoll, L2_TAX_Y, l2KrYear, l2CleanMsg, l2AvEarnParse, l2FxParse, l2FxFromFile };

// ───────────────────────── 화면 ─────────────────────────
(function () {
  if (typeof document === "undefined" || typeof window === "undefined") return;
  const SERVER = "Stock Relay", AV = "Alpha Vantage MCP Server", TD = "Twelve Data";
  const M = { sym: null, step: "", iv: null, ivState: "", oi: null, flow: null, flowState: "", earn: null, earnState: "", av: null, peers: null, peersState: "", mktD: null, ad: null, adState: "", fx: null, fxSaved: null, trades: null, tradesState: "", px: {}, rets: null, tax: null, db: null, pending: false, cerr: {}, cstop: {} };
  const read = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }, write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };
  const day = () => new Date(Date.now() - 14 * 3600000).toISOString().slice(0, 10), js = v => { if (v && typeof v === "object") return v; try { return JSON.parse(String(v)); } catch (e) { return null; } };
  const body = p => { let o = js(p); if (!o) return null; if (typeof o.body === "string") { if (o.status !== 200) return null; o = js(o.body); } return o; };
  const typing = () => { const a = document.activeElement, box = document.getElementById("lensBody"); return !!(a && box && box.contains(a) && /^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName)); };
  // 글자를 넣는 중에는 화면을 다시 그리지 않는다(입력 칸이 사라지지 않게). 입력이 끝나면 그린다
  function soft() { const X = window.LENS; if (!X) return; if (typing()) { M.pending = true; return; } M.pending = false; X.render(); }
  // 2026-12-29 08:50 개발 작업: data/earn_days.json 으로 M.earn 채우기(저장 모드 · SEC 공시 목록 받기 실패 때). M.earnSaved = {asOf, src, n} — ⑩ 칸에 "저장본으로 셈" 줄. 파일이 없거나 종목이 없으면 M.earnSavedNone = 까닭
  async function earnFromFile(sym) {
    M.earnSaved = null; M.earnSavedNone = "";
    try { if (typeof window.emvDays !== "function") throw new Error("earnmove.js 없음"); const E = await window.emvDays(); if (M.sym !== sym) return;
      const g = E && E.items && Object.prototype.hasOwnProperty.call(E.items, sym) ? l2EarnFromDays(E.items[sym]) : null;
      if (g) { M.earn = g; M.earnSaved = { asOf: String(E.collected_at_kst || ""), src: String(E.source || ""), n: g.dates.length }; } else M.earnSavedNone = "data/earn_days.json 에 이 종목의 확인된 발표일이 없습니다";
    } catch (e) { if (M.sym === sym) M.earnSavedNone = "data/earn_days.json 을 읽지 못했습니다"; }
    if (M.sym !== sym) return; window.LENS.L.earnHist = M.earn && M.earn.dates ? M.earn.dates : null; M.earnState = "ok";
  }
  // 원/달러를 저장 파일로 채운다(M.fxSaved 에 출처 · 수집 시각). 한 번 실패하면 다시 읽지 않는다 — 08:10 개발 작업
  async function fxFromFile() { if (M.fx || M.fxBadFile || typeof window.krwFxFile !== "function") return; try { const j = await window.krwFxFile(), rows = l2FxFromFile(typeof window.krwFxRows === "function" ? window.krwFxRows(j) : j.rows); if (rows.length) { M.fx = rows; M.fxSaved = { last: rows[0].d, src: j.source ? String(j.source) : "", at: j.collected_at_kst ? String(j.collected_at_kst) : "" }; } else M.fxBadFile = true; } catch (e) { M.fxBadFile = true; } }
  // 진입 기록 · 원화 손익에 쓰는 '지금 환율' — 저장본(며칠 전 값)이면 쓰지 않는다
  const fxLive = () => M.fx && M.fx[0] && !M.fxSaved ? M.fx[0].c : null;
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
      if (M.sym !== sym) { X.L.earnHist = null; X.L.earnSince = null; Object.assign(M, { sym, iv: null, ivState: "", oi: null, flow: null, flowState: "", earn: null, earnState: "", earnSaved: null, earnSavedNone: "", noConn: false, av: null, peers: null, peersState: "", cstop: {}, cerr: {}, adState: M.cerr.ad ? "" : M.adState }); }   // 커넥터 실패 기록은 종목을 바꾸면 비우고 다시 받는다(시장 폭도 실패했던 경우만 다시)
      if (!M.tax) { try { const r = await fetch("data/tax_kr.json"); if (r.ok) M.tax = await r.json(); } catch (e) {} }
      if (M.trades == null) await loadTrades();
      // 4′) 저장 모드(lens.js useSaved — 커넥터로 봉을 못 받음)에서는 동종업계 PER 을 저장 파일로(l2PeersSaved). 커넥터 경로의 4) 는 peersState 가 차 있어 건너뜀
      if (L.saved && !M.peersState) { M.peersState = "loading"; try { if (!M.uni) { const r = await fetch("data/universe.json"); if (r.ok) M.uni = (await r.json()).items || []; } if (!M.peerEps) { const r = await fetch("data/peers_eps.json"); if (r.ok) M.peerEps = await r.json(); } if (!M.snapSaved) { const r = await fetch("data/market_snapshot.json"); if (r.ok) M.snapSaved = await r.json(); }
          if (M.sym !== sym) return; M.peers = M.peerEps && M.snapSaved ? l2PeersSaved(M.uni, M.peerEps, M.snapSaved, sym) : null; } catch (e) { M.peers = null; } M.peersState = "ok"; soft(); }
      // 4″) 저장 모드의 시장 폭(⑬): 커넥터 대신 data/SPY.csv(lens.js lsSpyCsv · lsFromSaved) + data/breadth.json(점검 작업이 모은 518종목 상승 · 하락 수). 종목 저장 일봉의 마지막 날까지만 — 07:50 개발 작업
      if (L.saved && !(M.adSaved && M.adSaved.cut === L.saved.last) && typeof lsSpyCsv === "function" && typeof lsFromSaved === "function") { M.step = "시장 폭(저장본)"; soft(); const cut = L.saved.last; let d = null, b = null;
        try { const r = await fetch("data/SPY.csv", { cache: "no-store" }); if (r.ok) { const s = lsFromSaved(lsSpyCsv(await r.text()).filter(x => x.d <= cut)); if (s) d = s.daily.slice(-130); } } catch (e) {}
        try { const r = await fetch("data/breadth.json", { cache: "no-store" }); if (r.ok) b = await r.json(); } catch (e) {}
        if (!fresh()) return; const dLast = d && d.length ? d[d.length - 1].t.slice(0, 10) : "", ad = b ? l2AdFromBreadth(b.rows, dLast || cut).slice(-45) : [];
        M.mktD = d; M.ad = ad.length ? ad : null; M.adN = b && b.total ? b.total : null; M.adSaved = { cut, spyLast: dLast, adLast: M.ad ? M.ad[M.ad.length - 1].d : "", asOf: b && b.as_of ? String(b.as_of) : "", src: b && b.source ? String(b.source) : "" }; delete M.cerr.ad; M.adState = "ok"; }
      // 4⁗) 저장 모드의 실적일(① · ⑩): 커넥터 대신 data/earn_days.json(earnmove.js emvDays). 커넥터 경로의 2) 는 earnState 가 차 있어 건너뜀 — 08:50 개발 작업
      if (L.saved && !M.earnState) { M.earnState = "loading"; M.step = "실적 발표일(저장본)"; soft(); await earnFromFile(sym); if (!fresh()) return; }
      // 4‴) 저장 모드의 환율(⑭): 커넥터 대신 data/usdkrw.json(krwview.js krwFxFile · krwFxRows). 커넥터 경로의 5) 가 실패했을 때도 아래에서 같은 함수로 — 08:10 개발 작업
      if (L.saved && !m && !M.fx) await fxFromFile();
      M.noConn = !m;   // 09:10 개발 작업: 옵션 칸이 "불러오는 중…"에 멈추지 않게(l2OptWait)
      if (!m) { M.step = ""; soft(); return; }   // 09:10: 커넥터가 없을 때도 저장본(① · ⑩ · ⑭)을 채운 뒤 한 번 다시 그림 — 예전엔 "보완 자료를 받는 중…"에 멈춰 보였음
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
        if (!M.earn && M.cerr.earn) { await earnFromFile(sym); if (!fresh()) return; }   // 08:50 개발 작업: SEC 공시 목록을 못 받았으면 확인된 발표일 저장본으로
        if (!fresh()) return; L.earnHist = M.earn && M.earn.dates ? M.earn.dates : null; M.earnState = "ok"; M.pending = false; X.render(); }
      // 3) 미결제약정 + 오늘 거래가 많은 옵션(체결 흐름)
      if (!M.flowState) { M.flowState = "loading"; M.step = "옵션 미결제약정·거래량"; try { const d0 = new Date(Date.now() + 1 * 86400000).toISOString().slice(0, 10), d1 = new Date(Date.now() + 92 * 86400000).toISOString().slice(0, 10), lo = (px * 0.85).toFixed(2), hi = (px * 1.25).toFixed(2), snaps = {}, oi = {};
          let tok = ""; for (let i = 0; i < 3; i++) { const o = rb(await relay(m, "/v1beta1/options/snapshots/" + encodeURIComponent(sym) + "?feed=indicative&strike_price_gte=" + lo + "&strike_price_lte=" + hi + "&expiration_date_gte=" + d0 + "&expiration_date_lte=" + d1 + "&limit=400" + (tok ? "&page_token=" + encodeURIComponent(tok) : "")), "snapshots", "옵션 호가·거래량"); if (!o) break; Object.assign(snaps, o.snapshots || {}); tok = o.next_page_token || ""; if (!tok) break; }
          tok = ""; for (let i = 0; i < 3; i++) { const o = rb(await relay(m, "oc:?underlying_symbols=" + encodeURIComponent(sym) + "&strike_price_gte=" + lo + "&strike_price_lte=" + hi + "&expiration_date_gte=" + d0 + "&expiration_date_lte=" + d1 + "&limit=1000" + (tok ? "&page_token=" + encodeURIComponent(tok) : "")), "option_contracts", "옵션 미결제약정"); if (!o) break; (o.option_contracts || []).forEach(c => { oi[c.symbol] = { oi: c.open_interest == null ? null : +c.open_interest, day: c.open_interest_date }; }); tok = o.next_page_token || ""; if (!tok) break; }
          if (!fresh()) return; M.oi = oi; M.flow = flowRows(snaps, oi, px); } catch (e) { M.flow = null; cfail("flow", SERVER, e); } M.flowState = "ok"; soft(); }
      // 4) 동종업계 PER
      if (!M.peersState) { M.peersState = "loading"; M.step = "동종업계"; try { if (!M.uni) { const r = await fetch("data/universe.json"); if (r.ok) M.uni = (await r.json()).items || []; } if (!M.peerEps) { const r = await fetch("data/peers_eps.json"); if (r.ok) M.peerEps = await r.json(); }
          const me = (M.uni || []).find(x => x.sym === sym), list = me && me.industry ? M.uni.filter(x => x.type !== "etf" && x.industry === me.industry).map(x => x.sym).slice(0, 40) : [];
          if (list.length >= 4 && M.peerEps) { const o = rb(await relay(m, "/v2/stocks/snapshots?symbols=" + list.join(",") + "&feed=delayed_sip"), "", "동종업계 종가"); if (!fresh()) return; M.peers = { industry: me.industry, sector: me.sector, rows: list.map(t => ({ sym: t, eps: M.peerEps.items[t] ? M.peerEps.items[t].eps : null, px: o && o[t] && o[t].dailyBar ? +o[t].dailyBar.c : null })) }; } else M.peers = { industry: me ? me.industry : null, sector: me ? me.sector : null, rows: [] }; } catch (e) { M.peers = null; M.peersWhy = "받기 실패" + (e && e.code ? " · " + String(e.code).slice(0, 30) : ""); cfail("peers", SERVER, e); }
        // 4-2) 종가를 받은 회사가 4곳 미만이면 저장본(시장 탐색 스냅샷)으로 대신(l2PeersPick) — 12:50 개발 작업
        try { if (M.peerEps && (!M.peers || (M.peers.rows.length && M.peers.rows.filter(r => r.px != null && r.px > 0).length < 4))) { if (!M.snapSaved) { const r = await fetch("data/market_snapshot.json"); if (r.ok) M.snapSaved = await r.json(); } if (!fresh()) return; if (M.snapSaved) M.peers = l2PeersPick(M.peers, M.uni, M.peerEps, M.snapSaved, sym, M.peersWhy || ""); } } catch (e) { /* 저장본도 못 읽으면 예전처럼 */ }
        M.peersWhy = ""; M.peersState = "ok"; soft(); }
      // 5) 환율(하루 한 번)
      if (!M.fx && !M.cerr.fx) { const c = read("l2-fx", null); if (c && c.day === day()) M.fx = c.v; else { try { const g = l2FxParse(payOf(await m.callTool(TD, "get_time_series", { symbol: "USD/KRW", interval: "1day", outputsize: 400 }))); if (g.rows) { M.fx = g.rows; delete M.cerr.fx; write("l2-fx", { day: day(), v: g.rows }); } else { const e = new Error("relay " + g.err.why); e.code = "relay_" + g.err.why; e.relay = g.err; e.relayWhat = "원/달러 일봉"; throw e; } } catch (e) { cfail("fx", TD, e); } } if (!M.fx && M.cerr.fx) await fxFromFile(); soft(); }   // 저장본으로 대신해도 '받지 못한 칸' 기록은 남긴다(08:10). 못 읽은 값이면 "받지 못한 칸"에 알리고, 종목을 바꿀 때까지 다시 부르지 않는다(18:31)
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
    if (M.db && typeof M.db.collection === "function") { try { const snap = await Promise.race([M.db.collection("lens_trades").get(), new Promise((_, rej) => setTimeout(() => rej(new Error("t")), 10000))]); M.trades = (snap.docs || []).map(x => Object.assign({}, x.data(), { id: x.id })); M.where = "db"; M.tradeMsg = ""; } catch (e) { M.trades = read("l2-trades", []); M.where = "local"; M.tradeMsg = "매매 기록을 읽지 못했습니다. " + l2TradeWhy(e, "db", "read"); } } else { M.trades = read("l2-trades", []); M.where = "local"; }
    M.trades.sort((a, b) => (b.opened || 0) - (a.opened || 0)); M.tradesState = "ok"; }
  async function saveTrade(t) { const i = M.trades.findIndex(x => x.id === t.id); if (i >= 0) M.trades[i] = t; else M.trades.unshift(t); if (M.where === "db") { try { const o = Object.assign({}, t); delete o.id; await l2TradeRetry(() => M.db.doc("lens_trades/" + t.id).set(o)); M.tradeMsg = ""; } catch (e) { M.where = "local"; M.tradeMsg = "저장하지 못했습니다. " + l2TradeWhy(e, "db", "save"); } } if (M.where !== "db" && !write("l2-trades", M.trades)) M.tradeMsg = "저장하지 못했습니다. " + l2TradeWhy(null, "local"); }
  async function dropTrade(id) { M.trades = M.trades.filter(x => x.id !== id); if (M.where === "db") { try { await l2TradeRetry(() => M.db.doc("lens_trades/" + id).delete()); M.tradeMsg = ""; } catch (e) { M.tradeMsg = "기록을 지우지 못했습니다. " + l2TradeWhy(e, "db", "drop"); } } else if (!write("l2-trades", M.trades)) M.tradeMsg = "기록을 지우지 못했습니다. " + l2TradeWhy(null, "local"); }
  async function loadHoldings(m) { const open = (M.trades || []).filter(t => !(t.exit > 0)), syms = [...new Set(open.map(t => t.sym))].filter(t => /^[A-Z.]{1,6}$/.test(t)); if (!syms.length || !m) { M.rets = {}; return; } const key = syms.join(","); if (M.holdKey === key + day()) return;
    try { const o = rb(await relay(m, "/v2/stocks/bars?symbols=" + key + "&timeframe=1Day&feed=sip&limit=10000&adjustment=split&start=" + new Date(Date.now() - 190 * 86400000).toISOString().slice(0, 19) + "Z"), "bars", "보유 종목 일봉"); M.rets = {}; if (o && o.bars) syms.forEach(s => { const b = (o.bars[s] || []).slice(-121); if (b.length) { M.px[s] = +b[b.length - 1].c; M.rets[s] = b.slice(1).map((x, i) => x.c / b[i].c - 1); } }); M.holdKey = key + day(); delete M.cerr.hold; } catch (e) { cfail("hold", SERVER, e); } }
  // "다시 받기"(2026-12-26 16:32 회차): 받지 못한 칸만 "아직 안 받음"으로 되돌리고 more 를 다시 부른다. 이미 받은 칸은 다시 받지 않는다
  const L2_REDO = { iv: "ivState", earn: "earnState", av: "earnState", flow: "flowState", peers: "peersState", ad: "adState" };
  function redo() { if (M.busy || !M.sym) return; const k = Object.keys(M.cerr); if (!k.length) return; k.forEach(x => { if (L2_REDO[x]) M[L2_REDO[x]] = ""; }); if (M.cerr.earn && window.LENS && window.LENS.L.cikFound) delete window.LENS.L.cikFound[M.sym]; M.cerr = {}; M.cstop = {}; more(M.sym); soft(); }
  const fxOn = d => { if (!M.fx || !M.fx.length) return null; for (const r of M.fx) if (r.d <= d) return r.c; return M.fx[M.fx.length - 1].c; };
  // ── 그리기: lens.js 가 카드를 다 그린 뒤 이 함수를 부른다 ──
  window.lensMore = function (C) {
    const X = window.LENS, L = X.L, { el, row, f2, pc, x1, ok } = X, card = C.card, sym = C.sym, d = L.daily, w = L.weekly || [], px = C.px, st = C.st;
    if (M.sym !== sym || (!M.busy && !M.noConn && (!M.ivState || !M.adState))) setTimeout(() => more(sym), 0);   // 09:10: 커넥터 없음(M.noConn)이면 같은 종목에서 다시 부르지 않음(다시 그림 → 다시 부름 되풀이 막기)
    const inp = (form, group, k, name, val, type) => { const lab = el("label", "", name), i = el("input"); i.type = type || "number"; if (i.type === "number") { i.inputMode = "decimal"; i.step = "any"; } i.value = val == null ? "" : val; i.dataset[group] = k; lab.appendChild(i); form.appendChild(lab); return i; };
    const sel = (form, group, k, name, opts, val) => { const lab = el("label", "", name), s = el("select"); opts.forEach(o => { const e = el("option", "", Array.isArray(o) ? o[1] : o); e.value = Array.isArray(o) ? o[0] : o; s.appendChild(e); }); s.value = val == null ? "" : val; s.dataset[group] = k; lab.appendChild(s); form.appendChild(lab); return s; };
    let c;
    if (M.step) box().insertBefore(el("p", "foot", "보완 자료를 받는 중: " + M.step + "…"), box().children[2] || null);
    { const cl = l2ConnGroups(M.cerr, L2_PART, typeof connWhy === "function" ? connWhy : null, typeof connRelayWhy === "function" ? connRelayWhy : null); if (cl.length) { const n = el("div", "l2conn"); n.setAttribute("role", "status"); n.style.cssText = "display:flex;flex-direction:column;gap:6px"; if (typeof tpbLine === "function") { const mg = l2ConnMerge(cl, tpbShort); mg.forEach((g, i) => n.appendChild(tpbLine("lens2-" + i, g.texts, "", "받지 못한 칸: " + g.parts.join(" · ") + " — ", redo))); const mb = box().querySelector('button[data-tpb="lens"]'), mh = mb && mb.closest(".tpbfold"); if (mh && mh.tpbF && l2DupWhy(mh.tpbF.say.textContent, mg.map(g => tpbShort(g.texts[0])))) { const at = mg.findIndex(g => l2DupWhy(mh.tpbF.say.textContent, tpbShort(g.texts[0]))), row = n.children[at]; if (row) n.appendChild(row); /* 같은 까닭 줄을 맨 아래로 옮겨 "위와 같은"이 바로 위 줄을 가리키게 */ mh.tpbF.say.textContent = L2_DUP_SAY; mh.classList.add("l2dup"); } } else cl.forEach(g => n.appendChild(el("p", "notice", "받지 못한 칸: " + g.parts.join(" · ") + " — " + g.text))); box().insertBefore(n, box().children[2] || null); } }   // 커넥터 실패 안내(2026-12-19 13:51)
    // ⑧ 변동성 환경 — IV Rank
    const rk = M.iv && M.iv.length ? l2IvRank(M.iv) : null, mx = l2Matrix(rk ? rk.rank : null);
    c = card("⑧ 변동성 환경 — 옵션이 싼가 비싼가", "문서 제20장·도표 63: IV Rank = (현재 − 1년 최저) ÷ (1년 최고 − 1년 최저), IV Percentile = 1년 중 지금보다 낮았던 날의 비율. 30 미만은 매수 전략, 50 초과는 매도 전략.");
    if (rk) { row(c, "IV Rank", rk.rank.toFixed(0), mx.zone, rk.rank > 50 ? "warn" : ""); row(c, "IV Percentile", rk.pct.toFixed(0), rk.gap > 20 ? "문서 기준: 두 값의 차이 20 초과 — 지표 괴리 경고(과거에 한 번 크게 튄 적이 있는지 확인)" : "두 값의 차이 " + rk.gap.toFixed(0) + " (20 이하)", rk.gap > 20 ? "warn" : "");
      row(c, "등가격 콜 IV", (rk.cur * 100).toFixed(0) + "%", "1년 범위 " + (rk.min * 100).toFixed(0) + "% ~ " + (rk.max * 100).toFixed(0) + "% · " + rk.n + "거래일 (" + rk.from + " ~ " + rk.to + ")");
      const view = st ? (st.stage === 2 ? "강세" : st.stage === 4 ? "약세" : st.flat ? "박스권" : "완만·보합") : null; if (view) row(c, "국면에 맞는 칸(도표 63)", view, mx.rows.find(r => r.view === view).pick + " — 주봉 국면을 방향 전망으로 바꿔 읽은 것(이 화면이 정한 대응)");
      const ul = el("ul", "ltags"); mx.rows.forEach(r => ul.appendChild(el("li", "", r.view + " → " + r.pick))); c.appendChild(ul);
      c.appendChild(el("p", "foot", "계산 방법: 지난 1년의 월물(셋째 금요일 만기) 가운데 만기까지 20~50일 남고 그날 종가에 가장 가까운 행사가의 콜 종가(일봉)에서 IV 를 거꾸로 계산(무위험금리 4%, 배당 없음 가정). 증권사 화면의 IV Rank 와 값이 다를 수 있습니다. 전략 이름은 문서의 표를 옮긴 것이며 추천이 아닙니다.")); }
    else { const w = l2OptWait(M.ivState, M.cerr.iv, M.noConn, "iv"); row(c, "IV Rank", w.v, w.note, w.warn ? "warn" : ""); }   // 09:10: 받지 못함 · 받지 않음을 "옵션 없음"과 나눔
    L.tool = rk ? { rank: rk.rank, zone: mx.zone } : null; L.ivRank = rk ? rk.rank : null;
    // ⑨ 미결제약정·체결 흐름
    c = card("⑨ 옵션 미결제약정과 체결 흐름", "문서 제14·20장: 미결제약정(OI) 100 미만은 체결 위험. 등급 A = 외가격 · 만기 30~90일 · 매도호가 체결 · 거래량이 OI 의 3배 이상. 진입 신호가 아니라 포지션 크기 가중치(A ×1.3)로만 쓴다.");
    if (M.flow && M.flow.top.length) { const o = L.opt && !L.opt.err ? L.opt : null, oiOf = (t, K, exp) => { const k = l2Occ(sym, exp, t, K), v = M.oi && M.oi[k]; return v && v.oi != null ? v.oi : null; };
      if (o) { const a = oiOf("C", o.strike, o.exp), b = oiOf("P", o.strike, o.exp); row(c, "등가격 콜 · 풋 OI", (a == null ? "–" : a) + " · " + (b == null ? "–" : b), o.exp.slice(5).replace("-", "/") + " 만기 " + f2(o.strike) + ((a != null && a < 100) || (b != null && b < 100) ? " · 문서 기준: 100 미만 — 체결 위험 경고" : " · 문서 기준: 100 이상"), (a != null && a < 100) || (b != null && b < 100) ? "warn" : ""); }
      row(c, "콜 ÷ 풋 거래량", M.flow.putV ? (M.flow.callV / M.flow.putV).toFixed(2) : "–", M.flow.day + " · 콜 " + M.flow.callV.toLocaleString("en-US") + " · 풋 " + M.flow.putV.toLocaleString("en-US") + " (행사가 −15%~+25%, 만기 92일 이내 " + M.flow.n + "개 계약)");
      const ul = el("ul", "ltags"); M.flow.top.forEach(r => ul.appendChild(el("li", "", r.exp.slice(5).replace("-", "/") + " " + f2(r.K) + (r.type === "C" ? " 콜" : " 풋") + " · 거래 " + r.v.toLocaleString("en-US") + " · OI " + (r.oi == null ? "–" : r.oi.toLocaleString("en-US")) + (r.volOi != null ? " (" + r.volOi.toFixed(1) + "배)" : "") + " · " + (r.side === "ask" ? "매도호가 체결" : r.side === "bid" ? "매수호가 체결" : r.side === "mid" ? "중간 체결(방향 미상)" : "체결 방향 자료 없음") + " · " + (r.otm ? "외가격" : "내가격") + " " + r.dte + "일 · 등급 " + r.grade))); c.appendChild(ul);
      const A = M.flow.all.filter(r => r.grade === "A 후보"); row(c, "A 후보", A.length + "개", A.length ? A.slice(0, 3).map(r => r.exp.slice(5).replace("-", "/") + " " + f2(r.K) + (r.type === "C" ? "콜" : "풋")).join(", ") + " — 단일 대형 체결인지는 확인하지 못함" : "조건에 맞는 계약 없음 → 가중치 ×1.0");
      c.appendChild(el("p", "foot", "OI 는 다음 날 갱신되므로 당일 판정은 잠정입니다. 체결 방향은 마지막 체결 1건과 마지막 호가를 견준 것이라 하루 전체를 대표하지 않습니다. 등급 B(여러 만기 누적)·C(콜·풋 동시 + 주식 동반)는 체결 전체 기록이 있어야 해 판정하지 않습니다.")); }
    else { const w = l2OptWait(M.flowState, M.cerr.flow, M.noConn, "flow"); row(c, "옵션 거래 자료", w.v, w.note, w.warn ? "warn" : ""); }
    // ⑩ 실적
    c = card("⑩ 실적 — 예상 변동폭과 실제 변동", "문서 제3·23장: 예상 변동폭 ÷ 과거 실적일 평균 변동폭이 1.2 초과면 옵션이 과거보다 비싸고 0.8 미만이면 싸다. 실적 뒤에는 IV 가 꺼진다(기본 가정 −40%).");
    const mv = M.earn && M.earn.dates ? l2EarnMoves(M.earn.dates, d, 8) : null;
    if (M.earnSaved && mv && mv.n) row(c, "저장본으로 셈", "확인된 발표일 " + M.earnSaved.n + "개", "커넥터로 SEC 공시 목록을 받지 못해 저장 파일로 셉니다 — data/earn_days.json(" + (M.earnSaved.src || "출처 표시 없음") + ", 수집 " + (M.earnSaved.asOf || "–") + ") · 변동은 저장 일봉" + (L.saved ? "(" + L.saved.last + " 까지)" : "") + " 기준. 예상 EPS · 서프라이즈(Alpha Vantage)는 받지 않음");
    if (mv && mv.n) { const last = M.earn.dates[0], since = last ? Math.round((Date.parse(day()) - Date.parse(last.date)) / 86400000) : null;
      row(c, "가장 최근 실적 발표", last.date.slice(5).replace("-", "/") + " (" + (last.when === "after" ? "장 마감 뒤" : last.when === "before" ? "개장 전" : "장중") + ")", since != null ? since + "일 전 · 자료: SEC 8-K 항목 2.02" + (mv.list[0] && mv.list[0].date !== last.date ? " · 이 발표 뒤 종가가 아직 없어 아래 표에는 빠짐" : "") : "");
      row(c, "과거 실적일 평균 변동", "±" + mv.avgAbs.toFixed(1) + "%", "최근 " + mv.n + "회 절댓값 평균(발표 뒤 첫 종가 기준)" + (M.earn.cut ? " · 분기 실적으로 확인되지 않은 2.02 공시 " + M.earn.cut + "건은 뺌" : ""));
      const o = L.opt && !L.opt.err ? L.opt : null, ev = o ? l2EmVsHist(o.movePct, mv) : null; if (ev) row(c, "예상 ÷ 과거", ev.ratio.toFixed(2), "예상 변동폭 ±" + o.movePct.toFixed(1) + "% (" + o.exp.slice(5).replace("-", "/") + " 만기 스트래들) · " + ev.verdict + (since != null && since < 30 ? " · 방금 실적이 지나간 뒤라 다음 실적 전에 다시 볼 값" : ""), ev.ratio > 1.2 ? "warn" : "");
      const cr = o && o.call.iv ? l2Crush(px, o.strike, o.dte, o.call.iv, o.put.iv || o.call.iv) : null; if (cr) row(c, "IV −40% 일 때 스트래들", pc(cr.lossPct), "주가가 그대로이고 IV 만 40% 줄면 $" + f2(cr.before) + " → $" + f2(cr.after) + " (이론값). 양매수는 예상 변동폭을 넘게 움직여야 이익", "warn");
      const ul = el("ul", "ltags"); mv.list.forEach(x => { const a = (M.av || []).find(q => q.d === x.date); ul.appendChild(el("li", "", x.date + " · 발표 뒤 " + pc(x.move) + " (시가 갭 " + pc(x.gap) + ")" + (x.pre30 != null ? " · 발표 전 약 30일 " + pc(x.pre30) : "") + (x.post5 != null ? " · 그 뒤 4거래일 " + pc(x.post5) : "") + (a && isFinite(a.sp) ? " · EPS " + a.eps + " / 예상 " + a.est + " (" + pc(a.sp) + ")" : ""))); }); c.appendChild(ul);
      c.appendChild(el("p", "foot", (M.av ? "예상 EPS·서프라이즈: Alpha Vantage(무료, 하루 25회 한도 — 종목마다 7일 보관). " : M.cerr.av ? "예상 EPS·서프라이즈를 받지 못했습니다 — 이 탭 위 '받지 못한 칸' 줄에 이유가 있습니다. " : M.earnSaved ? "예상 EPS·서프라이즈는 받지 않았습니다 — 실적일을 저장본으로 셀 때는 Alpha Vantage 를 부르지 않습니다(커넥터가 되는 Claude 앱에서 받습니다). " : "예상 EPS·서프라이즈는 아직 없습니다 — 'Alpha Vantage 접근 허용' 창이 뜨면 허용을 한 번 눌러야 받습니다(무료, 하루 25회 한도). ") + "다음 실적 예정일은 일정 탭 자료를 씁니다. 멀티레그 주문은 다리별로 따로 체결될 수 있습니다.")); }
    else row(c, "실적 발표일", M.earnState === "ok" ? "자료 없음" : "불러오는 중…", M.earnState === "ok" ? (M.earnSavedNone ? M.earnSavedNone + " — 저장 모드에서는 이 파일만 봅니다(ETF 는 실적 발표가 없습니다)." : "SEC 에 8-K 실적 공시가 없는 종목입니다(ETF 등).") : "");
    // ⑪ 배수와 유형
    c = card("⑪ 배수와 유형 — 지금 값이 자기 이력의 어디인가", "문서 제2장: 절대값이 아니라 위치로 본다. 자기 이력 백분위 · 동종업계 백분위 · PEG · 유형별 지표 3개.");
    const svA = !L.rawEps && L.fundState === "saved" && L.finSaved, ann = L.rawEps ? l2AnnualEps(L.rawEps) : svA ? l2AnnualEpsSaved(L.finSaved) : [], ph = ann.length ? l2PerHistory(ann, w, px) : null, fm = C.fm, base = L.fund;
    if (ph && ph.cur) { row(c, "PER", ph.cur.toFixed(1) + "배", "종가 ÷ 직전 회계연도 희석 EPS " + f2(ph.eps) + " (" + ph.epsEnd + " 끝)" + (svA ? " — 저장된 SEC 값 · 저장된 일봉 종가(지금 시세 아님)" : ""));
      if (fm && fm.perTtm) row(c, "PER(최근 4개 분기 합)", fm.perTtm.toFixed(1) + "배", "TTM EPS " + f2(fm.ttm.val) + " (" + fm.ttm.end + " 까지) — 회계연도 값과 섞지 않도록 따로 표시");
      if (ph.pct != null) row(c, "자기 이력 백분위", ph.pct.toFixed(0) + "%", "최근 " + ph.years.toFixed(1) + "년 주봉 " + ph.n + "개 중 지금보다 낮았던 비율 · 범위 " + ph.lo.toFixed(1) + " ~ " + ph.hi.toFixed(1) + " · 중앙값 " + ph.med.toFixed(1) + " (적자였던 해는 빠짐)" + (svA ? " · 저장 모드: 각 해 EPS 는 '회계연도 끝 + 90일'(10-K 마감 기한) 또는 그보다 이른 저장 공시일부터 씀 — 실제 첫 공시일이 아니라 추정" : ""));
      else if (svA) row(c, "자기 이력 백분위", "표본 부족", "저장된 일봉 주봉 " + w.length + "개 중 그때 쓸 수 있던 양수 EPS 로 만든 PER 이 " + ph.n + "주뿐입니다(52주 이상 필요)");
      const g = base && base.epsY && base.epsY.pct > 0 ? base.epsY.pct : null; row(c, "PEG(과거 성장률 기준)", g ? (ph.cur / g).toFixed(2) : "계산 불가", g ? "PER ÷ 연 EPS 증가율 " + g.toFixed(0) + "% — 문서의 PEG 는 '예상' 성장률을 쓰지만 예상치 자료는 유료라 지난 1년 실적을 썼습니다. 성장률이 유지된다는 보장은 없습니다" : "연 EPS 증가율이 없거나 0 이하"); }
    else row(c, "PER", L.fundState === "ok" || L.fundState === "saved" ? "계산 불가" : L.fundState === "nocik" || L.fundState === "savednone" ? "대상 아님" : "불러오는 중…", L.fundState === "ok" ? "직전 회계연도 EPS 가 0 이하이거나 자료가 없습니다" : L.fundState === "saved" ? "저장된 SEC 값에서 직전 회계연도 희석 EPS 가 0 이하이거나 없거나(견줄 수 없는 옛 기준 EPS 는 뺌), 연간 값이 2개 미만이거나 저장된 주봉이 52개 미만입니다" : L.fundState === "savednone" ? "커넥터가 없고 이 종목의 저장된 SEC 재무 파일도 없습니다" : l2PerNa(L.fundState) || "");
    if (M.peers && M.peers.rows && M.peers.rows.length && ph && ph.cur) { const pp = l2PeerPer(M.peers.rows, sym, ph.cur); if (pp.med != null) row(c, "동종업계 PER 중앙값", pp.med.toFixed(1) + "배", M.peers.industry + " " + pp.n + "곳(S&P 500 안) · 이 종목은 그중 " + (pp.pct == null ? "–" : pp.pct.toFixed(0) + "% 위치") + " · 회사별 직전 회계연도 EPS 기준(분할 미조정 값이 섞일 수 있음)" + l2PeerSrcNote(M.peers, "row")); else row(c, "동종업계 PER", "비교 불가", "같은 산업에서 EPS 가 양수인 회사가 3곳 미만");
      // 회사 하나씩 펼쳐 보기(l2PeerList) — 펼침 상태는 M.peerOpen 에 기억(다시 그려도 유지)
      { const pl = l2PeerList(M.peers.rows, sym, ph.cur, ph.eps, px), n = pl.rows.filter(r => !r.me).length; if (n || pl.out.length) { const D = el("details", "l2peer"); D.open = M.peerOpen === sym; D.addEventListener("toggle", () => { if (D.isConnected) M.peerOpen = D.open ? sym : ""; });
        D.appendChild(el("summary", "", "같은 산업 회사 " + (n + pl.out.length) + "곳 하나씩 보기 (PER 낮은 순)")); const ul = el("ul", "ltags");
        const canCo = typeof openCompany === "function", bk = typeof books !== "undefined" && books ? books : {}; let nChart = 0;
        // 한 줄 = 순번 · 티커 단추(기업 정보) · 값 · "차트" 단추(저장 시세 있을 때) — 12:31 개발 작업(예전: 글 한 줄 + 단추 한 줄)
        const tick = (sym, me) => { const acts = l2PeerActs(sym, me, false, canCo); if (!acts.length) { const t = el("span", "l2peerS", sym); if (me) t.appendChild(el("small", "", "이 종목")); return t; } const t = el("button", "wbtn l2peerS", sym); t.type = "button"; t.dataset.l2pa = "co"; t.dataset.sym = sym; t.setAttribute("aria-label", sym + " 기업 정보"); return t; };
        ul.className = "ltags l2peerL";
        pl.rows.forEach((r, i) => { const li = el("li", r.me ? "l2peerMe" : ""); li.appendChild(el("span", "l2peerN", String(i + 1))); li.appendChild(tick(r.sym, r.me)); li.appendChild(el("span", "l2peerT", l2PeerInfo(r, f2)));
          const ch = l2PeerActs(r.sym, r.me, !!bk[r.sym], false); if (ch.length) { const b = el("button", "wbtn l2peerC", "차트"); b.type = "button"; b.dataset.l2pa = "chart"; b.dataset.sym = r.sym; b.setAttribute("aria-label", r.sym + " 차트 열기"); li.appendChild(b); nChart++; }
          ul.appendChild(li); }); D.appendChild(ul);
        if (canCo) D.appendChild(el("p", "foot", "티커 단추를 누르면 시장 탐색의 기업 정보 화면이 열립니다(\"← 렌즈로 돌아가기\"로 이 칸에 돌아옴). \"차트\" 단추는 이 화면에 저장된 시세가 있는 회사에만 붙습니다" + (nChart ? "" : " — 이 목록에는 없습니다") + "."));
        if (pl.out.length) { const o = el("p", "foot l2peerO"); o.appendChild(document.createTextNode("중앙값 계산에서 빠진 회사: ")); pl.out.forEach(x => { const w = el("span", "l2peerOx"); w.appendChild(tick(x.sym, false)); w.appendChild(document.createTextNode(" " + x.why)); o.appendChild(w); }); D.appendChild(o); }
        D.appendChild(el("p", "foot", "PER = 종가 ÷ 직전 회계연도 희석 EPS. " + l2PeerSrcNote(M.peers, "foot") + "분할 전 EPS 가 섞이면 PER 이 실제와 크게 다를 수 있습니다. 순서는 싸고 비쌈의 판단이나 추천이 아닙니다."));
        c.appendChild(D); } } }
    else if (M.peersState === "ok" && !l2PerNa(L.fundState)) row(c, "동종업계 PER", "비교 불가", "시장 탐색 목록(S&P 500)에 없는 종목이거나 같은 산업 회사가 4곳 미만");
    { const cyc = M.peers && /^(Energy|Materials|Industrials)$/i.test(String(M.peers.sector || "")) || (M.peers && /Semiconductor|Steel|Oil|Mining|Chemical|Airline|Automobile|Homebuilding/i.test(String(M.peers.industry || "")));
      const auto = l2Type({ ni: base ? base.ni : null, revGrowthY: fm ? fm.revGrowthY : null, roe: base ? base.roe : null, fcfMargin: fm ? fm.fcfMargin : null, payout: L.payout, cyclical: cyc }), saved = read("l2-type", {})[sym] || "", type = saved || auto;
      if (l2PerNa(L.fundState) && !saved) { /* ETF · 목록 밖: 기업 유형 고르기를 감춤(직접 골라 둔 값이 있으면 그대로 보임) — 09:50 개발 작업 */ } else {
      const f = el("div", "lform"); sel(f, "type", sym, "기업 유형(직접 고르기)", [["", "자동: " + (auto || "분류 안 됨")]].concat(Object.keys(L2_TYPES)), saved); c.appendChild(f);
      if (type) row(c, "이 유형에서 볼 지표 3개", type, L2_TYPES[type].join(" · ") + (saved ? "" : " — 자동 분류는 이 화면이 정한 규칙(매출 성장 20% 이상 → 고성장, 순이익 적자 → 턴어라운드, 배당성향 40% 이상 → 배당형, 업종 → 경기민감, ROE 17%·FCF 마진 10% → 퀄리티)"));
      if (L.payout != null) row(c, "배당성향", L.payout.toFixed(0) + "%", "배당 지급액 ÷ 순이익(직전 회계연도)"); } }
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
      const sv = M.adSaved && L.saved ? M.adSaved : null; if (sv) row(c, "저장본으로 셈", sv.adLast || "자료 없음", "커넥터로 받지 못해 저장 파일로 셉니다 — 상승 · 하락 수 data/breadth.json(" + (sv.src || "출처 표시 없음") + ", 자료 끝 " + (sv.asOf || "–") + ") · SPY data/SPY.csv(" + (sv.spyLast || "없음") + " 까지). 종목 저장 일봉 마지막 날(" + sv.cut + ") 뒤는 뺌");
      if (last) { row(c, "마지막 거래일 상승 · 하락", last.adv + " · " + last.dec, last.d + (sv ? " · S&P 500 + 나스닥 100 종목 " + (M.adN || "") + "개 기준(지금 구성 종목)" : " · S&P 500 종목 " + (M.adN || "") + "개 기준")); row(c, "상승-하락선 20일 변화", (dvg && dvg.chg20 >= 0 ? "+" : "") + (dvg ? dvg.chg20 : "–"), dvg ? "SPY 는 20일 최고 부근 " + (dvg.idxNear ? "예" : "아니오") + " · A/D 선은 20일 범위 상단 " + (dvg.adNear ? "예" : "아니오") + (dvg.diverge ? " · 문서: 지수만 오르는 괴리" : "") : "", dvg && dvg.diverge ? "warn" : ""); }
      else row(c, "상승-하락선", M.adState === "ok" ? "받지 못함" : "불러오는 중…", M.adState === "ok" ? "" : "S&P 500 종목 일봉을 받는 중입니다(하루 한 번, 수십 초).");
      if (ft) row(c, "팔로스루 데이", ft.ft ? ft.ft.day + " (+" + ft.ft.chg.toFixed(1) + "%, " + ft.ft.n + "일째)" : "없음", "SPY 최근 60일 저점 " + ft.lowDay + " (고점 대비 " + pc(ft.drop) + ") · 그 뒤 " + ft.daysSince + "거래일 · 문서: 실패율이 있는 빠른 신호");
      L.mktMore = { diverge: dvg ? dvg.diverge : null, ft: ft && ft.ft ? ft.ft.day : null }; }
    // ⑭ 경기·환율
    c = card("⑭ 경기와 환율", "문서 제4장: 섹터 사이클 좌표와 원화 기준 손익. 원화 수익률 = (1 + 주가 수익률)(1 + 환율 변화) − 1.");
    { const p = L.macro && L.macro.pmi; if (p) row(c, "ISM PMI 제조업 · 서비스업", p.mfg + " · " + p.svc, p.month + " · 50 위는 확장 · 출처 " + p.source + " (하루 한 번 저장한 값)"); else row(c, "ISM PMI", "자료 없음", "data/macro.json 에 pmi 값이 없습니다");
      if (M.fx && M.fx.length) { const a = M.fx[0], b = M.fx.find(r => r.d <= new Date(Date.parse(a.d) - 30 * 86400000).toISOString().slice(0, 10)); const sv = M.fxSaved; row(c, "원/달러", a.c.toFixed(1), a.d + (b ? " · 30일 전 " + b.c.toFixed(1) + " (" + pc((a.c / b.c - 1) * 100) + ")" : "") + (sv ? " · 저장본 data/usdkrw.json(" + (sv.src || "Twelve Data") + (sv.at ? ", 수집 " + sv.at : "") + ") — 커넥터로 받지 못해 저장 파일로 보입니다. 보유 종목 줄의 원화 손익과 진입 기록의 환율에는 쓰지 않습니다" : " · 출처 Twelve Data")); } else if (M.cerr.fx || M.fxBadFile) row(c, "원/달러", "받지 못함", M.cerr.fx ? "이 탭 위 '받지 못한 칸' 줄에 이유가 있습니다" + (M.fxBadFile ? " · 저장본 data/usdkrw.json 도 읽지 못했습니다" : "") : "커넥터 없이 저장본 data/usdkrw.json 을 읽으려 했으나 읽지 못했습니다", "warn"); else row(c, "원/달러", "불러오는 중…", ""); }
    // ⑮ 매매 기록
    c = card("⑮ 매매 기록 — 규칙을 지켰는가", "문서 제5·8·9·19장: 수익률보다 규칙 준수율을 먼저 본다. 감정 태그 한 단어, 손절 주문 여부, 진입 시간대를 기록하고 R(손절 거리의 몇 배를 벌었나)로 성적을 낸다.");
    { const S = read("lens-size", {}), f = el("div", "lform"), entry = +S.entry || px, stops = X.lsStops(entry, C.atr, C.zn ? C.zn.all : [], +S.pivot), stop = +S.stop || (stops ? stops.pick.p : entry * 0.92), sz = X.lsSize(+S.equity, +S.risk || 2, entry, stop, +S.target);
      inp(f, "tr", "entry", "진입가", f2(entry).replace(/,/g, "")); inp(f, "tr", "stop", "손절가", f2(stop).replace(/,/g, "")); inp(f, "tr", "target", "목표가", S.target || ""); inp(f, "tr", "qty", "수량", sz ? sz.qty : "");
      sel(f, "tr", "emotion", "지금 감정(한 단어)", ["확신", "무덤덤", "조급", "만회", "불안", "흥분"], "무덤덤"); sel(f, "tr", "tool", "도구", ["현물", "옵션 매수", "옵션 매도", "스프레드"], "현물");
      sel(f, "tr", "stopSet", "손절 주문을 함께 넣었나", [["y", "예"], ["n", "아니오"]], "y"); inp(f, "tr", "why", "무효 조건(한 줄)", "", "text"); c.appendChild(f);
      const g = (L.gate && L.gate.rows ? L.gate.rows : []).map(r => ({ n: r[0], p: r[1] })), fails = g.filter(x => x.p === false).map(x => x.n);
      const b = el("button", "wbtn", sym + " 진입 기록"); b.type = "button"; b.dataset.l2 = "add"; c.appendChild(b);
      c.appendChild(el("p", "foot", "기록하면 지금의 규칙서 점검 결과가 함께 저장됩니다" + (fails.length ? " — 지금 미달: " + fails.join(", ") + " (기록은 되지만 '게이트 건너뜀'으로 표시)" : " — 지금 미달 없음") + ". 진입 시간대(미국 동부 기준)와 그날 환율도 자동으로 붙습니다. 실제 주문은 넣지 않습니다. 저장 위치: " + (M.where === "db" ? "내 계정(다른 기기에서도 보임)" : M.where === "local" ? "이 기기" : "확인 중")));
      if (M.tradeMsg) { const n = el("p", "", M.tradeMsg); n.setAttribute("role", "status"); n.style.cssText = "border:1px solid var(--ma5);border-radius:10px;padding:8px 10px;margin:6px 0;font-size:13px;line-height:1.5;color:var(--ink);overflow-wrap:anywhere";   /* foot 이 아니라 접히지 않음(ui.js 2줄 접기) */ c.appendChild(n); }
      const open = (M.trades || []).filter(t => !(t.exit > 0)), done = (M.trades || []).filter(t => t.exit > 0);
      if (open.length || done.length) c.dataset.lead = [open.length ? "보유 중 " + open.length + "건" : "", done.length ? "청산 " + done.length + "건" : ""].filter(Boolean).join(" · ");   // 접힌 카드의 요약 맨 앞
      if (open.length) { c.appendChild(el("p", "lsub", "보유 중 " + open.length + "건")); open.forEach(t => { const now = t.sym === sym ? px : M.px[t.sym], R = now > 0 && t.entry > t.stop ? (now - t.entry) / (t.entry - t.stop) : null, wk = Math.floor((Date.now() - t.opened) / (7 * 86400000)), fx = l2Fx(t.entry, now, t.fx, fxLive());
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
    { const T = Object.assign({ dividend: "", otherFin: "", balance: "", cost: "", gain: "", isaPaid: "", pensionPaid: "" }, read("l2-tax", {})), f = el("div", "lform"), yr = el("div", "l2yr"); yr.id = "l2TaxYr"; c.appendChild(yr); [["dividend", "올해 받을 배당(원)"], ["otherFin", "그 밖의 이자·배당(원)"], ["balance", "배당 자산 평가액(원)"], ["cost", "배당 자산 매입액(원)"], ["gain", "올해 해외주식 실현 차익(원)"], ["isaPaid", "올해 ISA 납입(원)"], ["pensionPaid", "올해 연금저축·IRP 납입(원)"]].forEach(([k, n]) => inp(f, "tax", k, n, T[k])); c.appendChild(f); const dv = el("div", "l2yr l2ys"); dv.id = "l2TaxDiv"; c.appendChild(dv); M.dvBad = false; const as = el("div", "l2yr l2ys"); as.id = "l2TaxAsset"; c.appendChild(as); const sold = el("div", "l2yr l2ys"); sold.id = "l2TaxSold"; c.appendChild(sold); M.sfxBad = false; const same = el("div", "l2yr l2ys"); same.id = "l2TaxSame"; same.hidden = true; c.appendChild(same);
      const out = el("div", "lout"); out.id = "l2TaxOut"; c.appendChild(out); const old = el("div", "l2yr"); old.id = "l2TaxOld"; c.appendChild(old); paintTax(); }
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
  { const st = document.createElement("style"); st.textContent = ".lform select{width:100%;min-height:44px;padding:8px 10px;border-radius:10px;border:1px solid var(--line);background:var(--bg,#0b1220);color:inherit;font:inherit}.lform input[type=text]{width:100%}.lbtns{display:flex;gap:8px;flex-wrap:wrap}.lbtns .wbtn{min-height:44px}.l2yr{font-size:13px;color:var(--soft)}.l2yr p{margin:0}.l2yr.on{display:flex;flex-direction:column;gap:8px;padding:12px;border:1px solid var(--ma5);border-radius:10px}.l2yr.on b{color:var(--ma5);font-size:15px}.l2yr summary{min-height:44px;display:flex;align-items:center;cursor:pointer;color:var(--ink)}.l2yr summary::before{content:\"▸\";margin-right:6px}.l2yr details[open] summary::before{content:\"▾\"}.l2yr .lrow{margin-bottom:8px}.l2ys{display:flex;flex-direction:column;align-items:flex-start;gap:8px;padding:12px;border:1px solid var(--line);border-radius:10px}.l2ys[hidden]{display:none}.l2ys b{font-size:15px;font-weight:600;color:var(--ink)}.l2ys b.up{color:var(--up)}.l2ys b.down{color:var(--down)}.l2ys .wbtn{min-height:44px;white-space:normal;text-align:left}.l2peer{margin:4px 0 8px}.l2peer summary{min-height:44px;display:flex;align-items:center;cursor:pointer;color:var(--ink)}.l2peer summary::before{content:\"▸\";margin-right:6px}.l2peer[open] summary::before{content:\"▾\"}.l2peer li.l2peerMe{color:var(--ink);font-weight:600}.l2peer .foot{margin-top:6px}.l2peer li{display:flex;flex-wrap:wrap;align-items:center;gap:4px 8px}.l2peer .l2peerA{display:inline-flex;flex-wrap:wrap;gap:6px}.l2peer .l2peerA .wbtn{min-height:40px;padding:4px 10px;font-size:12.5px}.l2peer ul.l2peerL{padding-left:0;list-style:none}.l2peer ul.l2peerL li{display:grid;grid-template-columns:20px 62px minmax(0,1fr) auto;align-items:center;gap:6px;padding:2px 0;border-bottom:1px solid var(--line)}.l2peer .l2peerN{font-size:12px;opacity:.7;text-align:right}.l2peer .l2peerS{min-height:40px;padding:2px 4px;font-size:13px;font-weight:600;text-align:center;overflow-wrap:anywhere}.l2peer span.l2peerS{display:flex;flex-direction:column;align-items:center;justify-content:center;line-height:1.15}.l2peer span.l2peerS small{font-size:10.5px;font-weight:400;opacity:.8}.l2peer .l2peerT{font-size:12.5px;line-height:1.35;overflow-wrap:anywhere}.l2peer .l2peerC{min-height:40px;padding:2px 10px;font-size:12.5px}.l2peer .l2peerO{display:flex;flex-wrap:wrap;align-items:center;gap:6px}.l2peer .l2peerOx{display:inline-flex;align-items:center;gap:4px}.l2peer .l2peerO .l2peerS{min-width:56px}"; document.head.appendChild(st); }
  function line(out, k, val, note, tone) { const X = window.LENS, e = X.el("div", "lrow"); e.appendChild(X.el("span", "lk", k)); e.appendChild(X.el("b", "num" + (tone ? " " + tone : ""), val)); if (note) e.appendChild(X.el("i", "", note)); out.appendChild(e); }
  function vals(group) { const v = {}; box().querySelectorAll("[data-" + group + "]").forEach(i => { v[i.dataset[group]] = i.value; }); return v; }
  function paintSell() { sellRows(); if (window.LENS.sumOf) window.LENS.sumOf(document.getElementById("l2SellOut")); }   // 접힌 카드의 요약 줄도 같이 고친다
  function sellRows() { const X = window.LENS, out = document.getElementById("l2SellOut"); if (!out) return; const v = vals("sell"); write("l2-sell", v); out.textContent = ""; const L = X.L, px = L.daily[L.daily.length - 1].c, S = read("lens-size", {}), iv = +v.iv > 0 ? +v.iv / 100 : L.opt && !L.opt.err && L.opt.call.iv ? L.opt.call.iv : null;
    const r = iv ? l2SellStress({ kind: v.kind, px, short: v.short, long: v.long, credit: v.credit, contracts: v.contracts, dte: v.dte, iv, equity: S.equity }) : null; if (!r) { out.appendChild(X.el("p", "foot", "매도 행사가와 받는 프리미엄을 넣으면 계산합니다(스프레드는 매수 행사가도)." + (iv ? "" : " IV 값이 없어 IV 칸도 채워야 합니다."))); return; }
    line(out, "최대 손실", r.infinite ? "무한" : "$" + X.f2(r.maxLoss), r.infinite ? "네이키드 콜 — 문서: 개인 투자자에게 권하지 않는다" : v.kind === "cc" ? "주가가 0 이 될 때(주식 100주 × 계약 수 보유 가정)" : v.kind === "csp" || v.kind === "np" ? "주가가 0 이 될 때" + (r.cash ? " · 배정 대금 $" + X.f2(r.cash) + " 을 실제로 들고 있어야 함" : "") : "두 행사가 차이 − 받은 프리미엄", "down");
    line(out, "받는 프리미엄", "$" + X.f2(r.credit), "이 금액이 최대 이익"); r.scenarios.forEach(s => line(out, "주가 " + (s.move > 0 ? "+" : "") + s.move + "% · IV " + s.ivx + "배", (s.pnl >= 0 ? "+$" : "−$") + X.f2(Math.abs(s.pnl)), "하루 뒤 이론 손익(지금 IV " + (iv * 100).toFixed(0) + "%)", s.pnl < 0 ? "down" : ""));
    line(out, "스트레스 판정", r.breach == null ? "순자산 필요" : r.breach ? "초과 — 계약 수를 줄일 것" : "한도 안", r.breach == null ? "⑤ 칸에 계좌 순자산을 넣으면 최악 손실을 순자산의 50%와 견줍니다" : "최악 손실 $" + X.f2(-r.worst) + " vs 순자산의 50% $" + X.f2(+S.equity * 0.5) + " · 증권사 증거금 규정은 반영하지 않음", r.breach ? "warn" : ""); }
  // "올해" 칸이 몇 년 값인지 알리고(지난해 값이면 고르는 단추 둘), 옮겨 둔 지난해 값을 아래에 보인다
  function paintTaxYear(W) { const X = window.LENS, h = document.getElementById("l2TaxYr"), old = document.getElementById("l2TaxOld"), ny = l2KrYear(Date.now()), won = n => Math.round(n).toLocaleString("ko-KR") + "원"; if (!h || !old) return;
    box().querySelectorAll("[data-tax]").forEach(i => { const t = i.parentNode.firstChild; if (!L2_TAX_Y.includes(i.dataset.tax) || !t || t.nodeType !== 3) return; const n = i.dataset.name || (i.dataset.name = t.nodeValue), s = W.stale ? n.replace("올해", W.year + "년") : n; if (t.nodeValue !== s) t.nodeValue = s; });
    const P = read(L2_TAX_PREV, {}) || {}, key = JSON.stringify([W, ny, P, !!M.tax]); if (h.dataset.key === key) return; h.dataset.key = key; h.textContent = ""; h.className = "l2yr" + (W.stale ? " on" : "");
    if (W.stale) { h.appendChild(X.el("b", "", W.year + "년에 적은 값입니다")); h.appendChild(X.el("p", "", "지금은 " + ny + "년입니다. 아래 계산은 " + W.year + "년 값으로 본 것이며, 공제와 한도는 해마다 새로 셉니다.")); const d = X.el("div", "lbtns"); [["roll", ny + "년 값 새로 적기"], ["keep", "이 값을 " + ny + "년 값으로 쓰기"]].forEach(([k, n]) => { const b = X.el("button", "wbtn", n); b.type = "button"; b.dataset.l2yr = k; d.appendChild(b); }); h.appendChild(d); h.appendChild(X.el("p", "", "새로 적기를 누르면 " + W.year + "년 값은 지우지 않고 이 카드 맨 아래로 옮깁니다. 평가액과 매입액은 그대로 둡니다.")); }
    else h.appendChild(X.el("p", "", "올해 칸은 " + ny + "년 값으로 저장합니다. 해가 바뀌면 여기에서 알려 줍니다."));
    old.textContent = "";
    Object.keys(P).filter(y => /^\d{4}$/.test(y) && P[y] && typeof P[y] === "object").sort().reverse().forEach(y => { const p = P[y], D = X.el("details"), nm = { dividend: "받은 배당", otherFin: "그 밖의 이자·배당", gain: "해외주식 실현 차익", isaPaid: "ISA 납입", pensionPaid: "연금저축·IRP 납입" }; D.open = M.taxOld === y; D.addEventListener("toggle", () => { if (D.isConnected) M.taxOld = D.open ? y : ""; }); D.appendChild(X.el("summary", "", y + "년에 적은 값 보기"));
      L2_TAX_Y.forEach(k => { if (p[k] != null && String(p[k]).trim() !== "" && isFinite(+p[k])) line(D, nm[k], won(+p[k]), ""); }); if (+p.gain > 0 && M.tax) line(D, "해외주식 양도세", won(l2Tax(M.tax, p).gainTax), "(차익 − 250만원 공제) × 22% · 지금 설정 파일의 세율로 셈한 값 · 세무 자문이 아닙니다"); old.appendChild(D); }); }
  // 배당 자료와 환율을 한 번만 읽는다(배당 칸 · 배당 자산 칸이 함께 쓴다). 다 읽거나 실패하면 다시 그린다
  function taxLoad() { if (M.dvf && M.dfx || M.dvBad || M.dvAsk) return; M.dvAsk = true; Promise.all([fetch("data/dividends.json", { cache: "no-store" }).then(r => { if (!r.ok) throw new Error(String(r.status)); return r.json(); }), window.krwFxFile()]).then(([j, f]) => { if (!j || !j.symbols || typeof j.symbols !== "object") throw new Error("모양"); M.dvf = j; M.dfx = f; }).catch(() => { M.dvBad = true; }).then(() => { M.dvAsk = false; paintTax(); }); }
  // "산 기록"으로 셈한 올해 배당(세전)을 보이고, 누를 때만 칸에 넣는다. 지난해 값이 남아 있는 동안에는 숨긴다
  function paintTaxDiv(W) { const X = window.LENS, h = document.getElementById("l2TaxDiv"), i = box().querySelector('[data-tax="dividend"]'); if (!h || !i) return;
    if (W.stale || typeof bylClean !== "function" || typeof slgClean !== "function" || typeof tdvCalc !== "function" || typeof hdvdDay !== "function" || typeof HDVD_TAX !== "number" || typeof dspFx !== "function" || typeof window.krwFxFile !== "function") { h.hidden = true; h.dataset.key = ""; return; } h.hidden = false;
    const buys = bylClean(read(BYL_KEY, [])), sells = slgClean(read(SLG_KEY, [])), today = hdvdDay(Date.now()), won = n => Math.round(n).toLocaleString("ko-KR") + "원", day = d => (+d.slice(5, 7)) + "/" + (+d.slice(8, 10));
    if (buys.length) taxLoad();
    const ready = M.dvf && M.dfx, fx = ready ? window.krwFxRows(M.dfx) : [], last = fx.length ? fx[fx.length - 1] : null, splitsOf = s => { const m = typeof indexInfo !== "undefined" && indexInfo && indexInfo.tickers ? indexInfo.tickers.find(t => t.sym === s) : null; return m && m.splits; };
    const fxOf = d => { const f = d <= today ? dspFx(fx, d) : null; return f ? { f, est: false } : last && d > last[0] ? { f: last[1], est: true } : null; };
    const R = buys.length && ready ? l2TaxDiv(buys, sells, M.dvf, splitsOf, fxOf, W.year, today, tdvCalc, TDV_WAIT, TDV_EDGE) : null; M.divRes = R; const cur = i.value.trim() === "" ? null : +i.value, same = !!R && R.sum != null && cur != null && Math.abs(cur - R.sum) < 1, back = same && M.divBack && M.divBack.sum === R.sum ? M.divBack.v : null;
    let typed = []; try { const H = typeof window.hsmGet === "function" ? window.hsmGet() : null; if (H) typed = H.rows.map(x => x.sym).concat(H.miss || []).filter(s => !buys.some(b => b.sym === s)); } catch (e) { /* 이름을 못 적을 뿐 */ }
    const key = JSON.stringify([W.year, today, buys.length, M.dvBad, R, last, cur, back, typed]); if (h.dataset.key === key) return; h.dataset.key = key; h.textContent = "";
    const p = t => { const e = X.el("p", "", t); h.appendChild(e); return e; }, btn = (k, t, on) => { const b = X.el("button", "wbtn" + (on ? " on" : ""), t); b.type = "button"; b.dataset.l2yd = k; h.appendChild(b); }, go = t => { if (typeof window.qfGo === "function") btn("go", t); }, names = L => L.map(x => x.sym + "(" + (x.pay ? day(x.pay) + " 지급" : day(x.ex) + " 배당락") + ")").join(", ");
    const tail = () => { if (R.later.length) p("지급일을 몰라 넣지 않은 배당: " + names(R.later) + "."); if (R.unk.length) p("배당 자료를 확인하지 못해 넣지 않은 종목: " + R.unk.join(", ") + "."); if (typed.length) p("산 기록이 없어 셈하지 않은 종목: " + typed.join(", ") + "."); if (R.prev.length) p(names(R.prev) + "는 " + (W.year - 1) + "년 배당으로 보고 뺐습니다. 한국 계좌에 " + W.year + "년에 들어왔다면 더해 주세요."); };
    if (!buys.length) { p("관심종목 탭의 \"산 기록\"에 산 것을 적어 두면 올해 배당을 셈해 여기에 바로 넣을 수 있습니다."); go("산 기록 적으러 가기"); return; }
    if (!R) { p(M.dvBad ? "배당이나 환율 자료를 읽지 못했습니다. 화면을 다시 열어 주세요." : "올해 배당을 셈할 자료를 불러오는 중입니다."); return; }
    if (!R.items.length) { p("\"산 기록\"으로 보면 " + W.year + "년에 지급됐거나 지급이 발표된 배당이 없습니다."); tail(); return; }
    if (R.sum == null) { p("\"산 기록\"의 " + W.year + "년 배당 " + R.items.length + "번은 환율이 없어 원화로 셈하지 못했습니다."); tail(); return; }
    const a = p("\"산 기록\"으로 셈한 " + W.year + "년 배당 " + (R.items.length - R.noFx) + "번은 세전 "); a.appendChild(X.el("b", "", won(R.sum))); a.appendChild(document.createTextNode("입니다. 미국 세금 15%를 떼면 " + won(R.sum * (1 - HDVD_TAX)) + "입니다."));
    if (R.ahead.n) p("이 가운데 " + R.ahead.n + "번, " + won(R.ahead.won) + "은 아직 지급 전입니다." + (R.items.some(x => x.ahead && x.ex >= today) ? " 배당락일까지 지금 주 수를 그대로 갖고 있다고 봤습니다." : ""));
    if (R.est) p(R.est + "번은 지급일 환율이 아직 없어 " + day(last[0]) + " 환율 " + last[1].toLocaleString("ko-KR") + "원으로 셈했습니다."); if (R.noFx) p(R.noFx + "번은 그날 환율이 없어 뺐습니다.");
    if (R.edge.length) p(names(R.edge) + "는 한국 계좌에 " + (W.year + 1) + "년에 들어올 수 있습니다. 그렇다면 빼고 적어 주세요.");
    if (R.lost.length) p("옛 배당 자료가 잘려 빠진 것이 있을 수 있는 종목: " + R.lost.join(", ") + "."); tail();
    if (same) { p("위 \"올해 받을 배당\" 칸에 이 값이 들어 있습니다."); if (back != null) btn("back", back === "" ? "넣기 전으로 되돌리기" : "전에 적은 " + won(+back) + "으로 되돌리기"); }
    else { if (cur != null) p("위 칸에는 " + won(cur) + "이 적혀 있습니다."); btn("fill", cur == null ? "배당 칸에 넣기" : "이 값으로 바꾸기", true); h.lastChild.dataset.sum = String(R.sum); }
    const D = X.el("details"); D.style.alignSelf = "stretch"; D.open = !!M.divOpen; D.addEventListener("toggle", () => { if (D.isConnected) M.divOpen = D.open; }); D.appendChild(X.el("summary", "", "배당 하나씩 보기")); h.appendChild(D);
    R.items.forEach(x => line(D, x.sym + " · " + (x.pay ? day(x.pay) + (x.ahead ? " 지급 예정" : " 지급") : day(x.ex) + " 배당락"), x.won == null ? "환율 없음" : won(x.won), x.q.toLocaleString("en-US", { maximumFractionDigits: 4 }) + "주 × 주당 $" + x.ps + " = $" + X.f2(x.usd) + (x.pay ? "" : " · 지급일 미확인")));
    p("실제 입금 기록이 아니라 산 기록과 주당 배당금으로 셈한 값입니다. 회사가 아직 발표하지 않은 배당은 넣지 않았습니다. 아래 \"세후 배당\"은 15.4%로 셈하므로 미국 배당의 15%와 조금 다릅니다. 배당 출처: " + R.src.join(" / ") + " 한국시간 받음."); }
  document.addEventListener("click", e => { const b = e.target && e.target.closest ? e.target.closest("[data-l2yd]") : null; if (!b) return; const k = b.dataset.l2yd, i = box().querySelector('[data-tax="dividend"]');
    if (k === "go") { if (typeof window.qfGo === "function") window.qfGo("watch:산 기록 · 평균 단가"); return; } if (!i) return;
    if (k === "fill") { M.divBack = { v: i.value.trim(), sum: +b.dataset.sum }; i.value = b.dataset.sum; } else if (k === "back" && M.divBack) { i.value = M.divBack.v; M.divBack = null; } else return;
    paintTax(); const n = document.querySelector("#l2TaxDiv button"); if (n) n.focus({ preventScroll: true }); });
  // 지금 보유 가운데 배당이 있는 종목의 평가액 · 매입액(원화)을 보이고, 누를 때만 두 칸에 함께 넣는다. 지난해 값이 남아 있는 동안에는 숨긴다
  function paintTaxAsset(W) { const X = window.LENS, h = document.getElementById("l2TaxAsset"), iB = box().querySelector('[data-tax="balance"]'), iC = box().querySelector('[data-tax="cost"]'); if (!h || !iB || !iC) return;
    if (W.stale || typeof window.hsmGet !== "function" || typeof hdvdDay !== "function" || typeof bylClean !== "function" || typeof bylCalc !== "function" || typeof bylSame !== "function" || typeof bylHow !== "function" || typeof slgClean !== "function" || typeof dspFx !== "function" || typeof window.krwFxFile !== "function") { h.hidden = true; h.dataset.key = ""; return; } h.hidden = false;
    let H = null; try { H = window.hsmGet(); } catch (e) { /* 아래에서 기다린다고 적는다 */ } const today = hdvdDay(Date.now()), won = n => Math.round(n).toLocaleString("ko-KR") + "원", day = d => (+d.slice(5, 7)) + "/" + (+d.slice(8, 10)), has = !!H && H.rows.length > 0; if (has) taxLoad();
    const ready = has && M.dvf && M.dfx, fx = ready ? window.krwFxRows(M.dfx) : [], last = fx.length ? fx[fx.length - 1] : null; let typed = null; try { const t = typeof window.htxGet === "function" ? window.htxGet().buy : null; if (t > 0) typed = t; } catch (e) { /* 적은 환율 없이 셈한다 */ }
    const splitsOf = s => { const m = typeof indexInfo !== "undefined" && indexInfo && indexInfo.tickers ? indexInfo.tickers.find(t => t.sym === s) : null; return m && m.splits; };
    const R = ready && last && last[1] > 0 ? l2TaxAsset(H.rows, M.dvf, bylCalc(bylClean(read(BYL_KEY, [])), slgClean(read(SLG_KEY, [])), splitsOf, d => dspFx(fx, d), bylHow()), last[1], typed, today, bylSame) : null;
    const num = i => (i.value.trim() === "" ? null : +i.value), cb = num(iB), cc = num(iC), near = (a, b) => a != null && b != null && Math.abs(a - b) < 1, same = !!R && near(cb, R.balance) && near(cc, R.cost), back = same && M.assetBack && M.assetBack.sum === R.balance + "|" + R.cost ? M.assetBack : null;
    const D = M.divRes, gone = R && D ? D.items.filter(x => x.won != null && !R.items.some(y => y.sym === x.sym)) : [], fresh = R && D ? R.items.filter(y => !D.items.some(x => x.sym === y.sym)).map(y => y.sym) : [];
    const key = JSON.stringify([!!H, has, H && H.miss, M.dvBad, !!ready, R, last, cb, cc, back, gone.map(x => [x.sym, x.won]), fresh]); if (h.dataset.key === key) return; h.dataset.key = key; h.textContent = "";
    const p = t => { const e = X.el("p", "", t); h.appendChild(e); return e; }, btn = (k, t, on) => { const b = X.el("button", "wbtn" + (on ? " on" : ""), t); b.type = "button"; b.dataset.l2ya = k; h.appendChild(b); }, go = t => { if (typeof window.qfGo === "function") btn("go", t); }, uniq = L => [...new Set(L)].join(", ");
    if (!H) { p("내 보유를 불러오는 중입니다."); return; }
    if (!has) { p(H.miss.length ? "가격을 몰라 평가액을 셈하지 못했습니다: " + H.miss.join(", ") + "." : "관심종목 탭의 \"내 보유 한눈에\"에 평균 단가와 주식 수를 적어 두면 배당 자산 평가액과 매입액을 여기에 바로 넣을 수 있습니다."); go(H.miss.length ? "내 보유 보러 가기" : "내 보유 적으러 가기"); return; }
    if (!R) { p(M.dvBad || ready ? "배당이나 환율 자료를 읽지 못했습니다. 화면을 다시 열어 주세요." : "배당 자산을 셈할 자료를 불러오는 중입니다."); return; }
    const tail = () => { if (R.none.length) p("최근 1년 배당이 없어 뺀 종목: " + R.none.join(", ") + "."); if (R.unk.length) p("배당 자료를 확인하지 못해 뺀 종목: " + R.unk.join(", ") + "."); if (H.miss.length) p("가격을 몰라 뺀 종목: " + H.miss.join(", ") + "."); };
    if (!R.items.length) { p("\"내 보유 한눈에\"에 최근 1년 배당이 있었던 종목이 없습니다."); tail(); return; }
    const a = p("\"내 보유 한눈에\"에서 배당이 있는 " + R.items.length + "종목은 평가액 "); a.appendChild(X.el("b", "", won(R.balance))); a.appendChild(document.createTextNode(", 매입액 ")); a.appendChild(X.el("b", "", won(R.cost))); a.appendChild(document.createTextNode("입니다."));
    const by = k => R.items.filter(x => x.how === k).map(x => x.sym), now = by("now"), ty = by("typed");
    if (ty.length) p("매입액에 \"지금 모두 판다면 세금은\" 카드에 적은 살 때 환율 " + typed.toLocaleString("ko-KR") + "원을 쓴 종목: " + ty.join(", ") + "."); if (now.length) p("살 때 환율을 몰라 매입액도 지금 환율로 셈한 종목: " + now.join(", ") + ". 실제로 낸 원화와 다를 수 있습니다.");
    tail();
    if (gone.length) p("올해 배당에는 이 자산에 없는 " + uniq(gone.map(x => x.sym)) + "의 배당 " + won(gone.reduce((t, x) => t + x.won, 0)) + "이 들어 있어, 아래 배당률이 높게 나올 수 있습니다."); if (fresh.length) p("\"산 기록\"으로 셈한 올해 배당에 없는 종목: " + fresh.join(", ") + ". 아래 배당률이 낮게 나올 수 있습니다.");
    if (same) { p("위 평가액과 매입액 칸에 이 값이 들어 있습니다."); if (back) btn("back", back.b === "" && back.c === "" ? "넣기 전으로 되돌리기" : "전에 적은 값으로 되돌리기"); }
    else { if (cb != null || cc != null) p("위 칸에는 평가액 " + (cb == null ? "빈칸" : won(cb)) + ", 매입액 " + (cc == null ? "빈칸" : won(cc)) + "이 적혀 있습니다. 가격이나 환율이 바뀌어도 달라집니다."); btn("fill", cb == null && cc == null ? "평가액 · 매입액 칸에 넣기" : "이 값으로 바꾸기", true); h.lastChild.dataset.b = String(R.balance); h.lastChild.dataset.c = String(R.cost); }
    const T = X.el("details"); T.style.alignSelf = "stretch"; T.open = !!M.assetOpen; T.addEventListener("toggle", () => { if (T.isConnected) M.assetOpen = T.open; }); T.appendChild(X.el("summary", "", "종목 하나씩 보기")); h.appendChild(T);
    R.items.forEach(x => { const r = H.rows.find(y => y.sym === x.sym); line(T, x.sym + " · " + r.qty.toLocaleString("en-US", { maximumFractionDigits: 4 }) + "주", won(x.value), "$" + X.f2(r.px) + " × " + last[1].toLocaleString("ko-KR") + "원 · 매입액 " + won(x.cost) + " = 평균 단가 $" + X.f2(r.avg) + " × " + (Math.round(x.fx * 100) / 100).toLocaleString("ko-KR") + "원" + (x.how === "now" ? "(지금 환율)" : "")); });
    p("평가액은 \"내 보유 한눈에\"와 같은 가격(받은 지금 가격, 없으면 가장 최근 종가)에 " + day(last[0]) + " 환율 " + last[1].toLocaleString("ko-KR") + "원을 곱한 값입니다. 수수료는 넣지 않았습니다. 지금 주 수로 셈하므로 올해 사고판 것이 있으면 아래 배당률은 어림입니다."); }
  document.addEventListener("click", e => { const b = e.target && e.target.closest ? e.target.closest("[data-l2ya]") : null; if (!b) return; const k = b.dataset.l2ya, iB = box().querySelector('[data-tax="balance"]'), iC = box().querySelector('[data-tax="cost"]');
    if (k === "go") { if (typeof window.qfGo === "function") window.qfGo("watch:내 보유 한눈에"); return; } if (!iB || !iC) return;
    if (k === "fill") { M.assetBack = { b: iB.value.trim(), c: iC.value.trim(), sum: b.dataset.b + "|" + b.dataset.c }; iB.value = b.dataset.b; iC.value = b.dataset.c; } else if (k === "back" && M.assetBack) { iB.value = M.assetBack.b; iC.value = M.assetBack.c; M.assetBack = null; } else return;
    paintTax(); const n = document.querySelector("#l2TaxAsset button"); if (n) n.focus({ preventScroll: true }); });
  document.addEventListener("books-ready", () => setTimeout(paintTax, 0));   // 저장 종가를 읽기 전에 열었으면 다시 그린다
  // "판 기록"의 올해 확정 손익을 보이고, 누를 때만 칸에 넣는다(스스로 바꾸지 않는다). 지난해 값이 남아 있는 동안에는 위 안내의 단추를 먼저 고르게 숨긴다
  function paintTaxSold(W) { const X = window.LENS, h = document.getElementById("l2TaxSold"), i = box().querySelector('[data-tax="gain"]'); if (!h || !i) return;
    if (W.stale || typeof slgClean !== "function" || typeof slgCalc !== "function" || typeof slgCost !== "function" || typeof dspFx !== "function" || typeof window.krwFxFile !== "function") { h.hidden = true; h.dataset.key = ""; return; } h.hidden = false;
    const rows = slgClean(read(SLG_KEY, [])), mine = rows.filter(x => x.d.startsWith(String(W.year))), sign = n => (n < 0 ? "\u2212" : n > 0 ? "+" : "") + Math.abs(n).toLocaleString("ko-KR") + "원";
    if (mine.length && !M.sfx && !M.sfxBad && !M.sfxAsk) { M.sfxAsk = true; window.krwFxFile().then(j => { M.sfx = j; }).catch(() => { M.sfxBad = true; }).then(() => { M.sfxAsk = false; paintTax(); }); }
    let F = null; try { if (localStorage.getItem(SLG_FEE) === "1" && typeof window.slpRates === "function") F = window.slpRates(); } catch (e) { /* 수수료를 빼지 않은 셈 */ }
    const fx = M.sfx ? window.krwFxRows(M.sfx) : null, wait = mine.length && !fx && !M.sfxBad, R = mine.length && !wait ? l2TaxSold(rows, W.year, d => dspFx(fx, d), F, { calc: slgCalc, cost: slgCost }) : null;
    const cur = i.value.trim() === "" ? null : +i.value, same = !!R && R.sum != null && cur != null && Math.abs(cur - R.sum) < 1, back = same && M.soldBack && M.soldBack.sum === R.sum ? M.soldBack.v : null;
    const key = JSON.stringify([W.year, rows.length, wait, R, cur, back]); if (h.dataset.key === key) return; h.dataset.key = key; h.textContent = "";
    const p = t => { const e = X.el("p", "", t); h.appendChild(e); return e; }, btn = (k, t, on) => { const b = X.el("button", "wbtn" + (on ? " on" : ""), t); b.type = "button"; b.dataset.l2ys = k; h.appendChild(b); };
    if (!rows.length) { p("관심종목 탭의 \"판 기록\"에 판 것을 적어 두면 올해 실현 차익을 여기에 바로 넣을 수 있습니다."); if (typeof window.qfGo === "function") btn("go", "판 기록 적으러 가기"); return; }
    if (!mine.length) { p("\"판 기록\"에 " + W.year + "년에 판 것이 없습니다."); return; } if (wait) { p("\"판 기록\"을 원화로 셈할 환율을 불러오는 중입니다."); return; }
    if (R.sum == null) { p("\"판 기록\"의 " + W.year + "년 " + R.n + "건은 환율이 없어 원화로 셈하지 못했습니다. \"판 기록\"에서 판 날 환율을 적어 주세요."); if (typeof window.qfGo === "function") btn("go", "판 기록 보러 가기"); return; }
    const a = p("\"판 기록\"의 " + W.year + "년 " + R.used + "건 확정 손익은 "); a.appendChild(X.el("b", R.sum < 0 ? "down" : R.sum > 0 ? "up" : "", sign(R.sum))); a.appendChild(document.createTextNode("입니다. " + (R.fee ? "매매수수료를 뺀 값입니다." : "수수료는 빼지 않았습니다.")));
    if (R.noFx) p(R.noFx + "건은 그날 환율이 없어 뺐습니다."); if (R.guess) p(R.guess + "건은 살 때 환율을 적지 않아 판 날 환율로 셈했습니다. 실제 세금과 다를 수 있습니다.");
    if (same) { p("위 \"올해 해외주식 실현 차익\" 칸에 이 값이 들어 있습니다."); if (back != null) btn("back", back === "" ? "넣기 전으로 되돌리기" : "전에 적은 " + sign(Math.round(+back)) + "으로 되돌리기"); }
    else { if (cur != null) p("위 칸에는 " + sign(Math.round(cur)) + "이 적혀 있습니다."); btn("fill", cur == null ? "실현 차익 칸에 넣기" : "이 값으로 바꾸기", true); h.lastChild.dataset.sum = String(R.sum); }
    p("\"판 기록\"에 적은 것만 더했습니다. 적지 않은 판매가 있으면 더해 주세요."); }
  document.addEventListener("click", e => { const b = e.target && e.target.closest ? e.target.closest("[data-l2ys]") : null; if (!b) return; const k = b.dataset.l2ys, i = box().querySelector('[data-tax="gain"]');
    if (k === "go") { if (typeof window.qfGo === "function") window.qfGo("watch:판 기록 · 확정 손익"); return; } if (!i) return;
    if (k === "fill") { M.soldBack = { v: i.value.trim(), sum: +b.dataset.sum }; i.value = b.dataset.sum; } else if (k === "back" && M.soldBack) { i.value = M.soldBack.v; M.soldBack = null; } else return;
    paintTax(); const n = document.querySelector("#l2TaxSold button"); if (n) n.focus({ preventScroll: true }); });
  // 관심종목 탭 "지금 모두 판다면 세금은" 카드에도 같은 해의 확정 손익을 적는다. 두 값이 다르면 알리고, 누를 때만 이 칸을 바꾼다(그 카드는 바꾸지 않는다). 견줌은 holdtax.js 의 htxMatch
  function paintTaxSame(W) { const X = window.LENS, h = document.getElementById("l2TaxSame"), i = box().querySelector('[data-tax="gain"]'); if (!h || !i) return; const hide = () => { h.hidden = true; h.dataset.key = ""; };
    if (typeof htxMatch !== "function" || typeof window.htxGet !== "function" || typeof window.htxOldAt !== "function") return hide();
    let card = null; if (W.stale) { const o = window.htxOldAt(W.year); card = o.bad ? null : o.won; } else card = window.htxGet().done; if (typeof card !== "number" || !isFinite(card)) card = null;
    const cur = i.value.trim() === "" || !isFinite(+i.value) ? null : +i.value, T = M.tax ? { rate: M.tax.rates.overseas_gain, free: M.tax.thresholds.overseas_gain_deduction } : null, R = card == null ? null : htxMatch(card, cur, T), back = M.sameBack && i.value.trim() === M.sameBack.put ? M.sameBack.v : null;
    if (!(R && (R.kind === "diff" || R.kind === "card")) && back == null) return hide(); h.hidden = false;
    const key = JSON.stringify([W, card, cur, back, !!T]); if (h.dataset.key === key) return; h.dataset.key = key; h.textContent = "";
    const won = n => Math.round(n).toLocaleString("ko-KR").replace("-", "\u2212") + "원", p = t => { const e = X.el("p", "", t); h.appendChild(e); return e; }, btn = (k, t) => { const b = X.el("button", "wbtn", t); b.type = "button"; b.dataset.l2yc = k; h.appendChild(b); return b; };
    if (R && (R.kind === "diff" || R.kind === "card")) {
      const a = p("관심종목 탭 \"지금 모두 판다면 세금은\" 카드에는 " + W.year + "년 확정 손익이 "); a.appendChild(X.el("b", card < 0 ? "down" : card > 0 ? "up" : "", (card > 0 ? "+" : "") + won(card))); a.appendChild(document.createTextNode("으로 적혀 있습니다" + (R.kind === "card" ? "." : ". 위 실현 차익 칸과 " + won(R.gap) + " 다릅니다.")));
      if (R.kind === "diff") p((!T ? "" : Math.round(R.cardTax) === Math.round(R.lensTax) ? "어느 쪽이든 양도세 어림은 " + won(R.lensTax) + "으로 같습니다. " : "양도세 어림도 이 칸은 " + won(R.lensTax) + ", 그 카드는 " + won(R.cardTax) + "으로 갈립니다. ") + "어느 쪽이 맞는지는 \"판 기록\" 합계나 증권사 내역으로 확인해 주세요.");
      btn("take", R.kind === "card" ? "그 값을 실현 차익 칸에 넣기" : "이 칸을 그 값으로 바꾸기").dataset.sum = String(Math.round(card)); const g = document.getElementById("htx"); if (g && !g.hidden && typeof window.qfGo === "function") btn("go", "그 카드 고치러 가기"); }
    else p("관심종목 탭 세금 카드의 " + W.year + "년 값을 넣었습니다.");
    if (back != null) btn("back", back === "" ? "넣기 전으로 되돌리기" : "전에 적은 " + won(+back) + "으로 되돌리기"); }
  document.addEventListener("click", e => { const b = e.target && e.target.closest ? e.target.closest("[data-l2yc]") : null; if (!b) return; const k = b.dataset.l2yc, i = box().querySelector('[data-tax="gain"]');
    if (k === "go") { window.qfGo("watch:지금 모두 판다면 세금은"); return; } if (!i) return;
    if (k === "take") { M.sameBack = { v: i.value.trim(), put: b.dataset.sum }; i.value = b.dataset.sum; } else if (k === "back" && M.sameBack) { i.value = M.sameBack.v; M.sameBack = null; } else return;
    paintTax(); const n = document.querySelector("#l2TaxSame button"); (n || i).focus({ preventScroll: true }); });
  document.addEventListener("click", e => { const b = e.target && e.target.closest ? e.target.closest("[data-l2yr]") : null; if (!b) return; const ny = l2KrYear(Date.now()), T = Object.assign({}, vals("tax"), { year: read("l2-tax", {}).year });
    if (b.dataset.l2yr === "roll") { const r = l2TaxRoll(T, read(L2_TAX_PREV, {}), ny); write(L2_TAX_PREV, r.prev); if (JSON.stringify(read(L2_TAX_PREV, {})) !== JSON.stringify(r.prev)) return; /* 옮겨 적지 못했으면 칸을 비우지 않는다 */ write("l2-tax", r.tax); box().querySelectorAll("[data-tax]").forEach(i => { if (L2_TAX_Y.includes(i.dataset.tax)) i.value = r.tax[i.dataset.tax] || ""; }); }
    else write("l2-tax", Object.assign(T, { year: ny })); paintTax(); });
  function paintTax() { taxRows(); if (window.LENS.sumOf) window.LENS.sumOf(document.getElementById("l2TaxOut")); }
  function taxRows() { const X = window.LENS, out = document.getElementById("l2TaxOut"); if (!out) return; const v = vals("tax"), W = l2TaxYear(Object.assign({}, v, { year: read("l2-tax", {}).year }), l2KrYear(Date.now())); write("l2-tax", Object.assign({}, v, { year: W.year })); paintTaxYear(W); M.divRes = null; paintTaxDiv(W); paintTaxAsset(W); paintTaxSold(W); paintTaxSame(W); out.textContent = ""; if (!M.tax) { out.appendChild(X.el("p", "foot", "세율 설정 파일을 불러오는 중입니다.")); return; } const r = l2Tax(M.tax, v), won = n => Math.round(n).toLocaleString("ko-KR") + "원";
    if (!(+v.dividend > 0) && !+v.gain && !(+v.isaPaid > 0) && !(+v.pensionPaid > 0)) { out.appendChild(X.el("p", "foot", "숫자를 넣으면 세후 금액과 문턱까지 남은 거리를 계산합니다. 입력값은 이 기기에만 저장됩니다.")); return; }
    if (+v.dividend > 0) { line(out, "세후 배당", won(r.afterTax), "세전 " + won(+v.dividend) + " − 원천징수 15.4% " + won(r.dividendTax) + (r.yieldAfter != null ? " · 세후 배당률 " + r.yieldAfter.toFixed(2) + "%" : "") + (r.yoc != null ? " · 매입가 대비(YOC) " + r.yoc.toFixed(2) + "%" : ""));
      line(out, "건보 피부양자 문턱까지", r.toHealth > 0 ? won(r.toHealth) + " 남음" : won(-r.toHealth) + " 초과", "금융소득 1,000만원 초과 시 전액 합산(문서 값) · 재산·다른 소득 요건은 따로 확인", r.toHealth <= 0 ? "warn" : ""); line(out, "금융소득종합과세 문턱까지", r.toComprehensive > 0 ? won(r.toComprehensive) + " 남음" : won(-r.toComprehensive) + " 초과", "연 2,000만원 초과분은 다른 소득과 합산 누진", r.toComprehensive <= 0 ? "warn" : ""); }
    if (+v.gain > 0) line(out, "해외주식 양도세(직접투자)", won(r.gainTax), "(차익 − 250만원 공제) × 22% · 같은 차익이 ISA 안이면 (차익 − 200만원) × 9.9% = " + won(r.gainIsa) + " (ISA 는 국내 상장 상품만 담을 수 있음)");
    else if (+v.gain < 0) line(out, "해외주식 양도세(직접투자)", "0원", "올해 확정한 손익이 손실이라 낼 양도세가 없습니다");
    line(out, "ISA 납입 한도", r.isaLeft >= 0 ? won(r.isaLeft) + " 남음" : "한도 초과", "연 2,000만원"); line(out, "연금저축·IRP 세액공제 한도", r.pensionLeft >= 0 ? won(r.pensionLeft) + " 남음" : "한도 초과", "연 900만원 · 중도 인출 시 기타소득세 16.5%");
    out.appendChild(X.el("p", "foot", "출처: " + M.tax.source + ". " + M.tax.note)); }
  document.addEventListener("input", e => { const t = e.target; if (!t || !t.dataset) return; if (t.dataset.sell != null) paintSell(); else if (t.dataset.tax != null) paintTax(); });
  document.addEventListener("change", e => { const t = e.target; if (!t || !t.dataset) return; if (t.dataset.type != null) { const o = read("l2-type", {}); if (t.value) o[t.dataset.type] = t.value; else delete o[t.dataset.type]; write("l2-type", o); M.pending = false; window.LENS.render(); } else if (t.dataset.sell != null) paintSell(); });
  // 동종업계 목록 단추(l2PeerActs): 기업 정보 → openCompany(company.js, 돌아가기는 렌즈로), 차트 열기 → openChart(tabs.js)
  document.addEventListener("click", e => { const b = e.target && e.target.closest ? e.target.closest("button[data-l2pa]") : null; if (!b) return; const s = b.dataset.sym; if (!s) return;
    if (b.dataset.l2pa === "co" && typeof openCompany === "function") openCompany(s); else if (b.dataset.l2pa === "chart" && typeof openChart === "function") openChart(s); });
  document.addEventListener("click", async e => { const b = e.target.closest ? e.target.closest("button[data-l2]") : null; if (!b) return; const X = window.LENS, L = X.L, act = b.dataset.l2; b.disabled = true;
    try { if (act === "add") { const v = vals("tr"), entry = +v.entry, stop = +v.stop; if (!(entry > 0) || !(stop > 0) || !(stop < entry) || !(+v.qty > 0)) { b.textContent = "진입가 > 손절가, 수량을 확인해 주세요"; setTimeout(() => { b.disabled = false; b.textContent = L.sym + " 진입 기록"; }, 2500); return; }
        const rows = (L.gate && L.gate.rows ? L.gate.rows : []), rr = +v.target > entry ? (+v.target - entry) / (entry - stop) : null, fails = rows.filter(r => r[1] === false).map(r => r[0]).concat(rr != null && rr < 2 ? ["7. 크기"] : []), now = Date.now();
        await saveTrade({ id: "t" + now.toString(36), sym: L.sym, entry, stop, target: +v.target || null, qty: +v.qty, opened: now, session: l2Session(now), emotion: v.emotion, tool: v.tool, stopSet: v.stopSet === "y", why: String(v.why || "").slice(0, 120), gatesOk: fails.length === 0, skipped: fails.length > 0, fails, rr, fx: fxLive(), ivRank: L.ivRank == null ? null : Math.round(L.ivRank) }); M.holdKey = ""; const m = await mcp(); await loadHoldings(m); }
      else if (act === "close") { const id = b.dataset.id, t = M.trades.find(x => x.id === id), v = vals("cl" + id); if (!t || !(+v.exit > 0)) { b.disabled = false; return; } await saveTrade(Object.assign({}, t, { exit: +v.exit, closed: Date.now(), reason: v.reason, stopHit: v.kept !== "na", stopKept: v.kept === "y" })); }
      else if (act === "del") { if (b.dataset.sure !== "1") { b.dataset.sure = "1"; b.textContent = "한 번 더 누르면 지웁니다"; b.disabled = false; return; } await dropTrade(b.dataset.id); }
      M.pending = false; X.render(); } catch (err) { b.disabled = false; } });
  if (window.LENS) window.LENS.render();
})();
