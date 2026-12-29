// lens.js — "렌즈" 탭 (2026-12-18, 사용자 요청: 받은 개념서 "The Ultimate Five Lenses"의 앱 구현 노트를 화면으로 옮긴다).
// 그 문서의 계산식과 기준값을 그대로 계산해 "값 + 문서 기준 충족 여부"만 보여 준다. 문서의 글·도표는 옮기지 않는다. 매수·매도 권유, 예측, 주문 기능은 만들지 않는다.
// 자료: Stock Relay 커넥터(Alpaca 무료)의 일봉 300개·주봉 170개(분할 조정), data/events.json(실적 예정일), 뉴스 탭의 기사 목록. 재무·거시·옵션 자료는 없어 그 칸은 "자료 없음"으로 적는다.
// 문서에 식이 없는 부분은 이 파일이 정한 해석이며 화면에 "해석"이라고 적는다(국면 판정의 '평평' 기준, 흐름의 상승지속·하락지속 조건).
// calendar.js 다음에 불러온다. rtParseAlpaca 는 intraday.js 의 것. ls* 함수는 node 로 테스트할 수 있다.
function lsSma(a, n) { const o = []; let s = 0; for (let i = 0; i < a.length; i++) { s += a[i]; if (i >= n) s -= a[i - n]; o.push(i >= n - 1 ? s / n : null); } return o; }
// Wilder 평활(첫 n개 단순평균을 씨앗으로) — 문서 부록 C 의 표준 정의
function lsWilder(a, n) { const o = []; let v = null, s = 0; for (let i = 0; i < a.length; i++) { if (i < n) { s += a[i]; v = i === n - 1 ? s / n : null; } else v = (v * (n - 1) + a[i]) / n; o.push(v); } return o; }
function lsRsi(rows, n) { const up = [], dn = []; for (let i = 1; i < rows.length; i++) { const d = rows[i].c - rows[i - 1].c; up.push(d > 0 ? d : 0); dn.push(d < 0 ? -d : 0); } if (up.length < n) return null; const u = lsWilder(up, n), d = lsWilder(dn, n), a = u[u.length - 1], b = d[d.length - 1]; return b === 0 ? 100 : 100 - 100 / (1 + a / b); }
function lsAtr(rows, n) { const tr = []; for (let i = 1; i < rows.length; i++) { const r = rows[i], p = rows[i - 1].c; tr.push(Math.max(r.h - r.l, Math.abs(r.h - p), Math.abs(r.l - p))); } if (tr.length < n) return null; const w = lsWilder(tr, n); return w[w.length - 1]; }
// 스윙 고점·저점: 앞뒤 k봉보다 높거나 낮은 봉 (문서 제15장, 기본 k=5)
function lsSwings(rows, k) { const hi = [], lo = []; for (let i = k; i < rows.length - k; i++) { let h = true, l = true; for (let j = i - k; j <= i + k; j++) { if (j === i) continue; if (rows[j].h >= rows[i].h) h = false; if (rows[j].l <= rows[i].l) l = false; } if (h) hi.push({ i, p: rows[i].h }); if (l) lo.push({ i, p: rows[i].l }); } return { hi, lo }; }
// 제6장: 주봉 30주선·4주 기울기·이격·HH/HL → 국면 1~4. '평평' = 4주 기울기가 30주선의 1% 미만(이 파일의 해석)
function lsStage(weekly) {
  if (!weekly || weekly.length < 36) return null;
  const c = weekly.map(r => r.c), ma = lsSma(c, 30), t = c.length - 1, slope = ma[t] - ma[t - 4], rel = slope / ma[t], ext = (c[t] - ma[t]) / ma[t], flat = Math.abs(rel) < 0.006;
  const sw = lsSwings(weekly.slice(-60), 3), asc = a => a.length >= 3 ? a.slice(-3).every((x, i, s) => !i || x.p > s[i - 1].p) : null, hh = asc(sw.hi), hl = asc(sw.lo);
  let before = 0; for (let i = t - 1; i >= 34 && !before; i--) { const r = (ma[i] - ma[i - 4]) / ma[i]; if (Math.abs(r) >= 0.006) before = r > 0 ? 1 : -1; }
  let stage, why;
  if (flat) { stage = before > 0 ? 3 : 1; why = "30주선이 평평하고 그 전 방향이 " + (before > 0 ? "상승" : before < 0 ? "하락" : "불분명"); }
  else if (rel > 0) { stage = c[t] >= ma[t] ? 2 : 3; why = "30주선 상향, 주가가 선 " + (c[t] >= ma[t] ? "위" : "아래(전환 의심)"); }
  else { stage = c[t] < ma[t] ? 4 : 1; why = "30주선 하향, 주가가 선 " + (c[t] < ma[t] ? "아래" : "위(전환 의심)"); }
  const pos = stage !== 2 ? null : ext < 0.09 ? "초반" : ext <= 0.15 ? "중반" : "후반";
  return { stage, pos, flat, before, why, ma30: ma[t], slopePct: rel * 100, extPct: ext * 100, hhhl: hh == null || hl == null ? null : hh && hl, close: c[t] };
}
// 제11·12장: 거래량 배수·몸통 비율·노력과 결과, 상승봉/하락봉 거래량 비율과 흐름
function lsVolume(daily) {
  if (!daily || daily.length < 60) return null;
  const v = daily.map(r => r.v), m50 = lsSma(v, 50), m20 = lsSma(v, 20), n = daily.length, tags = [];
  for (let i = n - 5; i < n; i++) { const r = daily[i], vr = m50[i] ? r.v / m50[i] : null, rng = r.h - r.l, body = rng > 0 ? Math.abs(r.c - r.o) / rng : 0, chg = (r.c / daily[i - 1].c - 1) * 100;
    let tag = "해당 없음"; if (vr != null) { if (vr > 1.8 && body < 0.3) tag = "노력>결과 (거래량 큰데 몸통 작음)"; else if (vr > 1.4 && body > 0.6) tag = "조화 (" + (r.c >= r.o ? "상승" : "하락") + ", 거래량·몸통 모두 큼)"; else if (vr < 0.8 && Math.abs(chg) > 3) tag = "노력<결과 (거래량 적은데 " + (chg > 0 ? "급등" : "급락") + ")"; }
    tags.push({ day: r.t.slice(5, 10).replace("-", "/"), vr, body, chg, tag, closePos: rng > 0 ? (r.c - r.l) / rng : null }); }
  let up = 0, dn = 0; for (let i = n - 20; i < n; i++) { if (daily[i].c >= daily[i].o) up += daily[i].v; else dn += daily[i].v; }
  const ad = dn > 0 ? up / dn : null, chg20 = (daily[n - 1].c / daily[n - 21].c - 1) * 100, volUp = m20[n - 1] > m20[n - 21];
  let flow = "중립"; if (ad != null) { if (Math.abs(chg20) < 5 && ad > 1.2 && volUp) flow = "매집"; else if (chg20 > 0 && ad < 0.85) flow = "분산"; else if (chg20 > 0 && ad >= 1) flow = "상승지속(해석)"; else if (chg20 < 0 && ad < 1) flow = "하락지속(해석)"; }
  return { tags, last: tags[tags.length - 1], ad, chg20, volUp, flow };
}
// 제3장: 발표 전 30일 수익률, 20일 평균 대비 거래량
function lsPreRun(daily) {
  if (!daily || daily.length < 25) return null;
  const n = daily.length, last = daily[n - 1], cut = Date.parse(last.t.slice(0, 10)) - 30 * 86400000; let base = daily[0];
  for (let i = n - 1; i >= 0; i--) if (Date.parse(daily[i].t.slice(0, 10)) <= cut) { base = daily[i]; break; }
  const m20 = lsSma(daily.map(r => r.v), 20)[n - 1];
  return { pre: (last.c / base.c - 1) * 100, vr20: m20 ? last.v / m20 : null, day: last.t.slice(0, 10) };
}
// 제13장: 가격대별 거래량(최근 120봉, 36칸, 봉의 [저가,고가]에 균등 배분) → POC, Value Area 70%
function lsProfile(daily, bars, bins) {
  const d = (daily || []).slice(-(bars || 120)); if (d.length < 30) return null; const nb = bins || 36;
  const lo = Math.min(...d.map(r => r.l)), hi = Math.max(...d.map(r => r.h)), w = (hi - lo) / nb; if (!(w > 0)) return null; const b = new Array(nb).fill(0);
  d.forEach(r => { const a = Math.max(0, Math.min(nb - 1, Math.floor((r.l - lo) / w))), z = Math.max(0, Math.min(nb - 1, Math.floor((r.h - lo) / w))), each = r.v / (z - a + 1); for (let i = a; i <= z; i++) b[i] += each; });
  let poc = 0; b.forEach((x, i) => { if (x > b[poc]) poc = i; }); const total = b.reduce((s, x) => s + x, 0); let a = poc, z = poc, acc = b[poc];
  while (acc < total * 0.7 && (a > 0 || z < nb - 1)) { const dn = a > 0 ? b[a - 1] : -1, up = z < nb - 1 ? b[z + 1] : -1; if (up >= dn) { z++; acc += b[z]; } else { a--; acc += b[a]; } }
  const mid = i => lo + w * (i + 0.5), px = d[d.length - 1].c;
  const loc = (cmp) => b.map((x, i) => ({ p: mid(i), v: x, i })).filter(o => o.i > 0 && o.i < nb - 1 && cmp(o.v, b[o.i - 1]) && cmp(o.v, b[o.i + 1]));
  const hvn = loc((x, y) => x > y).sort((p, q) => q.v - p.v).slice(0, 3).map(o => o.p).sort((p, q) => p - q), lvn = loc((x, y) => x < y).sort((p, q) => p.v - q.v).slice(0, 3).map(o => o.p).sort((p, q) => p - q);
  return { hvn, lvn, poc: mid(poc), val: lo + w * a, vah: lo + w * (z + 1), inside: px >= lo + w * a && px <= lo + w * (z + 1), bars: d.length, bins: nb, lo, hi };
}
// 제15장: 스윙 고·저점을 ATR×0.5 안에서 묶어 구간(Zone)을 만들고, 구간·매물대·이동평균선이 ±1.5% 안에 몇 개 겹치는지 센다
function lsZones(daily, prof) {
  if (!daily || daily.length < 80) return null;
  const d = daily.slice(-250), atr = lsAtr(d, 14), sw = lsSwings(d, 5), pts = sw.hi.concat(sw.lo).map(x => x.p).sort((a, b) => a - b), px = d[d.length - 1].c; if (!atr) return null;
  const zones = []; let cur = []; pts.forEach(p => { if (cur.length && p - cur[cur.length - 1] > atr * 0.5) { zones.push(cur); cur = []; } cur.push(p); }); if (cur.length) zones.push(cur);
  const c = daily.map(r => r.c), last = a => a[a.length - 1], lv = [];
  [[60, "60일선"], [120, "120일선"], [200, "200일선"]].forEach(([n, name]) => { const v = last(lsSma(c, n)); if (v) lv.push({ p: v, name }); });
  const f = lsFib(daily, 120); if (f) f.levels.forEach(x => lv.push({ p: x.p, name: "피보나치 " + x.r }));
  if (prof) { (prof.hvn || []).forEach(p => { if (Math.abs(p / prof.poc - 1) > 0.001) lv.push({ p, name: "고밀도 매물대(HVN)" }); }); lv.push({ p: prof.poc, name: "매물대 중심(POC)" }, { p: prof.vah, name: "매물대 상단(VAH)" }, { p: prof.val, name: "매물대 하단(VAL)" }); }
  const out = zones.filter(z => z.length >= 2).map(z => { const lo = z[0], hi = z[z.length - 1], mid = (lo + hi) / 2, near = [...new Set(lv.filter(x => x.p >= lo * 0.985 && x.p <= hi * 1.015).map(x => x.name))];
    return { lo, hi, touches: z.length, reasons: ["스윙 고·저점 " + z.length + "회"].concat(near), count: 1 + near.length, side: mid < px ? "below" : "above", dist: (mid / px - 1) * 100 }; });
  const pick = s => out.filter(z => z.side === s).sort((a, b) => b.count - a.count || Math.abs(a.dist) - Math.abs(b.dist)).slice(0, 3).sort((a, b) => Math.abs(a.dist) - Math.abs(b.dist));
  return { atr, below: pick("below"), above: pick("above"), price: px, all: out, fib: f };
}
// 제24장: 1회 리스크 한도, 수량, 손익비
function lsSize(equity, riskPct, entry, stop, target) {
  if (!(equity > 0) || !(riskPct > 0) || !(entry > 0) || !(stop > 0) || !(entry > stop)) return null;
  const budget = equity * riskPct / 100, per = entry - stop, qty = Math.floor(budget / per), rr = target > entry ? (target - entry) / per : null;
  return { budget, qty, maxLoss: qty * per, cost: qty * entry, rr, stopPct: (stop / entry - 1) * 100 };
}
// ── 기업(문서 제1장): SEC 공시 자료(XBRL companyconcept)의 frame 값으로 계산 ──
// 답 {ok,status,body:"{units:{USD:[{start,end,val,frame,…}]}}"} → { q: {"CY2026Q3": {val,end}}, y: {"CY2025": {val,end}}, i: {"CY2026Q3I": {val,end}} }
function lsFrames(payload) {
  const js = v => { if (v && typeof v === "object") return v; try { return JSON.parse(String(v)); } catch (e) { return null; } };
  let o = js(payload); if (!o) return null; if (typeof o.body === "string") { if (o.status !== 200) return null; o = js(o.body); if (!o) return null; }
  const u = o.units && o.units[Object.keys(o.units)[0]]; if (!Array.isArray(u)) return null; const out = { q: {}, y: {}, i: {} };
  u.forEach(x => { if (!x || typeof x.frame !== "string" || !isFinite(+x.val)) return; const k = /^CY\d{4}Q\dI$/.test(x.frame) ? "i" : /^CY\d{4}Q\d$/.test(x.frame) ? "q" : /^CY\d{4}$/.test(x.frame) ? "y" : ""; if (k) out[k][x.frame] = { val: +x.val, end: x.end }; });
  return out;
}
// 분기 값 목록(기간 기준). SEC 의 달력 틀(frame)에는 회계 4분기 단독 값이 없는 회사가 많다 — 원자료의 기간(start~end)으로 분기(80~100일)와 연간(340~380일)을 직접 고르고,
// 한 회계연도 안에 분기가 앞의 3개만 있으면 4분기 = 연간 − 3개 분기 로 채운다(derived:true). 같은 기간이 여러 번 공시됐으면 가장 나중에 낸 값(정정 반영)을 쓴다
function lsQuarters(payload) {
  const js = v => { if (v && typeof v === "object") return v; try { return JSON.parse(String(v)); } catch (e) { return null; } };
  let o = js(payload); if (!o) return []; if (typeof o.body === "string") { if (o.status !== 200) return []; o = js(o.body); if (!o) return []; }
  const u = o.units && o.units[Object.keys(o.units)[0]]; if (!Array.isArray(u)) return []; const by = {}, D = 86400000;
  u.forEach(x => { if (!x || !x.start || !x.end || !isFinite(+x.val)) return; const k = x.start + "|" + x.end; if (!by[k] || String(x.filed || "") > String(by[k].filed || "")) by[k] = { start: x.start, end: x.end, val: +x.val, filed: x.filed || "" }; });
  const all = Object.values(by).map(x => Object.assign(x, { days: (Date.parse(x.end) - Date.parse(x.start)) / D + 1 })), Q = all.filter(x => x.days >= 80 && x.days <= 100), A = all.filter(x => x.days >= 340 && x.days <= 380), out = {};
  Q.forEach(q => { out[q.end] = { start: q.start, end: q.end, val: q.val, derived: false }; });
  A.forEach(a => { const inside = Q.filter(q => Date.parse(q.start) >= Date.parse(a.start) - 4 * D && Date.parse(q.end) <= Date.parse(a.end) + 4 * D).sort((p, q) => (p.end < q.end ? -1 : 1)); if (inside.length !== 3 || out[a.end]) return;
    const last = inside[2], gap = (Date.parse(a.end) - Date.parse(last.end)) / D, lead = (Date.parse(inside[0].start) - Date.parse(a.start)) / D; if (gap < 80 || gap > 100 || Math.abs(lead) > 4) return;
    out[a.end] = { start: new Date(Date.parse(last.end) + D).toISOString().slice(0, 10), end: a.end, val: a.val - inside.reduce((t, q) => t + q.val, 0), derived: true }; });
  return Object.values(out).sort((p, q) => (p.end < q.end ? -1 : 1));
}
// 가장 최근 분기와 1년 전 같은 분기(끝 날짜가 365일 전 ±20일)의 증가율
function lsYoyQ(qs) { if (!qs || !qs.length) return null; const a = qs[qs.length - 1], t = Date.parse(a.end) - 365 * 86400000, b = qs.find(x => Math.abs(Date.parse(x.end) - t) <= 20 * 86400000); return { frame: a.end.slice(0, 7) + " 끝 분기" + (a.derived ? "(연간 − 3개 분기)" : ""), end: a.end, now: a.val, prev: b ? b.val : null, pct: b && b.val > 0 ? (a.val / b.val - 1) * 100 : null, derived: a.derived }; }
// 최근 4개 분기의 합(TTM). 분기가 이어져 있지 않으면(끝 날짜 간격 80~100일이 아니면) 계산하지 않는다
function lsTtm(qs) { if (!qs || qs.length < 4) return null; const l = qs.slice(-4); for (let i = 1; i < 4; i++) { const d = (Date.parse(l[i].end) - Date.parse(l[i - 1].end)) / 86400000; if (d < 80 || d > 100) return null; } return { val: l.reduce((t, q) => t + q.val, 0), end: l[3].end, from: l[0].start, derived: l.some(q => q.derived) }; }
// 다음 실적일이 확정되지 않았을 때 보여 줄 과거 사실. dates = [{date:"YYYY-MM-DD", when}] (SEC 8-K 항목 2.02, 최신이 앞)
// 다음 날짜를 짐작하지 않는다 — 가장 최근 발표일과 '1년 전 같은 분기' 발표일(오늘로부터 1년 뒤 기준 ±45일 안에 있었던 것)만 돌려준다
function lsEarnHint(dates, today) {
  if (!Array.isArray(dates) || !dates.length || !today) return null; const t = Date.parse(today), D = 86400000, past = dates.filter(d => Date.parse(d.date) <= t).sort((a, b) => (a.date < b.date ? 1 : -1)); if (!past.length) return null;
  const last = past[0], since = Math.round((t - Date.parse(last.date)) / D), nextLike = Date.parse(last.date) + 91 * D, ya = past.find(d => Math.abs(Date.parse(d.date) + 365 * D - nextLike) <= 45 * D && d.date !== last.date) || null;
  return { last, since, yearAgo: ya };
}
const lsLast = m => { const k = Object.keys(m || {}).sort(); return k.length ? k[k.length - 1] : null; };
const lsPrevYear = f => f.replace(/^CY(\d{4})/, (_, y) => "CY" + (+y - 1));
// 가장 최근 값과 1년 전 같은 분기(또는 전년) 값의 증가율(%). 1년 전 값이 0 이하이면 계산하지 않는다
function lsYoy(m) { const a = lsLast(m); if (!a) return null; const b = m[lsPrevYear(a)]; return { frame: a, end: m[a].end, now: m[a].val, prev: b ? b.val : null, pct: b && b.val > 0 ? (m[a].val / b.val - 1) * 100 : null }; }
// F = { eps, rev, ni, ocf, capex, shares, equity } (각각 lsFrames 결과 또는 null)
function lsFund(F) {
  const g = k => F && F[k] ? F[k] : { q: {}, y: {}, i: {} }, out = {};
  const newer = (a, b) => (a && (!b || String(a.end) >= String(b.end)) ? a : b);   // 기간으로 고른 분기(4분기 계산 포함)가 달력 틀 값보다 최근이면 그쪽을 쓴다
  out.epsQ = newer(lsYoyQ(g("eps").qs), lsYoy(g("eps").q)); out.epsY = lsYoy(g("eps").y); out.revQ = newer(lsYoyQ(g("rev").qs), lsYoy(g("rev").q)); out.sharesQ = lsYoy(g("shares").q);
  out.ttmEps = lsTtm(g("eps").qs); out.ttmNi = lsTtm(g("ni").qs); out.ttmRev = lsTtm(g("rev").qs);
  const yr = lsLast(g("ni").y), ni = yr ? g("ni").y[yr].val : null, ocf = yr && g("ocf").y[yr] ? g("ocf").y[yr].val : null, cap = yr && g("capex").y[yr] ? g("capex").y[yr].val : null;
  out.year = yr; out.ni = ni; out.fcf = ocf != null && cap != null ? ocf - cap : null; out.fcfConv = out.fcf != null && ni > 0 ? out.fcf / ni : null;
  const ei = lsLast(g("equity").i), eq = ei ? g("equity").i[ei].val : null; out.roe = ni != null && eq > 0 ? ni / eq * 100 : null; out.equityEnd = ei ? g("equity").i[ei].end : null; out.F = F;
  return out;
}
// ── 옵션(문서 제20·23장): Alpaca 무료(indicative) 옵션 스냅샷 ──
function lsNcdf(x) { const t = 1 / (1 + 0.2316419 * Math.abs(x)), d = 0.3989423 * Math.exp(-x * x / 2), p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return x > 0 ? 1 - p : p; }
// OCC 기호 "MU261228C00800000" → { exp:"2026-12-28", type:"C", strike:800 }
function lsOcc(sym) { const m = /^([A-Z.]{1,6})(\d{2})(\d{2})(\d{2})([CP])(\d{8})$/.exec(sym || ""); return m ? { root: m[1], exp: "20" + m[2] + "-" + m[3] + "-" + m[4], type: m[5], strike: +m[6] / 1000 } : null; }
// 스냅샷 답 → 가장 가까운 만기(오늘+7일 이후)의 등가격(ATM) 콜·풋. px = 기초자산 가격, now = ms
function lsOptions(payload, px, now) {
  const js = v => { if (v && typeof v === "object") return v; try { return JSON.parse(String(v)); } catch (e) { return null; } };
  let o = js(payload); if (!o) return null; if (typeof o.body === "string") { if (o.status !== 200) return { err: "Alpaca 응답 " + o.status }; o = js(o.body); if (!o) return null; }
  const snaps = o.snapshots || {}, rows = [];
  Object.keys(snaps).forEach(k => { const c = lsOcc(k), s = snaps[k]; if (!c || !s) return; const q = s.latestQuote || {}, bid = +q.bp, ask = +q.ap, mid = bid > 0 && ask > 0 ? (bid + ask) / 2 : 0;
    rows.push(Object.assign(c, { mid, bid, ask, spread: mid ? (ask - bid) / mid : null, iv: s.impliedVolatility != null ? +s.impliedVolatility : null, delta: s.greeks && s.greeks.delta != null ? +s.greeks.delta : null, theta: s.greeks && s.greeks.theta != null ? +s.greeks.theta : null, at: q.t ? Date.parse(q.t) : 0 })); });
  if (!rows.length) return { err: "옵션 호가가 없습니다" };
  const exps = [...new Set(rows.map(r => r.exp))].sort(), min = new Date(now + 7 * 86400000).toISOString().slice(0, 10), exp = exps.find(e => e >= min) || exps[exps.length - 1], set = rows.filter(r => r.exp === exp);
  const strikes = [...new Set(set.map(r => r.strike))].filter(k => set.some(r => r.strike === k && r.type === "C" && r.mid) && set.some(r => r.strike === k && r.type === "P" && r.mid)).sort((a, b) => Math.abs(a - px) - Math.abs(b - px));
  if (!strikes.length) return { err: "콜·풋 호가가 함께 있는 행사가가 없습니다", exp };
  const K = strikes[0], call = set.find(r => r.strike === K && r.type === "C"), put = set.find(r => r.strike === K && r.type === "P"), dte = Math.max(1, Math.round((Date.parse(exp) - now) / 86400000)), T = dte / 365;
  const straddle = call.mid + put.mid, nd2 = sig => { if (!(sig > 0)) return null; const d1 = (Math.log(px / K) + (0.04 + sig * sig / 2) * T) / (sig * Math.sqrt(T)); return lsNcdf(d1 - sig * Math.sqrt(T)); };
  return { exp, dte, strike: K, call, put, straddle, movePct: straddle / px * 100, nd2Call: nd2(call.iv), at: Math.max(call.at, put.at), count: rows.length };
}

// ── 보완(문서 재대조 2026-12-18) ──
// 제15장: 피보나치 되돌림 0.382/0.5/0.618 — 최근 n봉의 최고·최저 사이. 저점이 먼저면 고점에서 내려 재고, 고점이 먼저면 저점에서 올려 잰다
function lsFib(daily, n) {
  const d = (daily || []).slice(-(n || 120)); if (d.length < 30) return null; let hi = 0, lo = 0; d.forEach((r, i) => { if (r.h > d[hi].h) hi = i; if (r.l < d[lo].l) lo = i; });
  const H = d[hi].h, Lw = d[lo].l, up = lo < hi; if (!(H > Lw)) return null;
  return { hi: H, lo: Lw, up, levels: [0.382, 0.5, 0.618].map(r => ({ r, p: up ? H - (H - Lw) * r : Lw + (H - Lw) * r })) };
}
// 제18장: EMA(첫 값으로 시작), MACD = EMA12 − EMA26, 시그널 EMA9
function lsEma(a, n) { const k = 2 / (n + 1), o = []; let v = null; a.forEach(x => { v = v == null ? x : x * k + v * (1 - k); o.push(v); }); return o; }
function lsMacd(c) { if (!c || c.length < 35) return null; const e12 = lsEma(c, 12), e26 = lsEma(c, 26), m = c.map((_, i) => e12[i] - e26[i]), sig = lsEma(m, 9), t = c.length - 1; return { macd: m[t], signal: sig[t] }; }
// ADX(14): +DM/−DM/TR 을 Wilder 평활 → DI → DX → DX 를 다시 Wilder 평활(시드는 첫 n개의 단순평균)
function lsAdx(rows, n) {
  if (!rows || rows.length < n * 2 + 2) return null; const pdm = [], mdm = [], tr = [];
  for (let i = 1; i < rows.length; i++) { const r = rows[i], p = rows[i - 1], up = r.h - p.h, dn = p.l - r.l; pdm.push(up > dn && up > 0 ? up : 0); mdm.push(dn > up && dn > 0 ? dn : 0); tr.push(Math.max(r.h - r.l, Math.abs(r.h - p.c), Math.abs(r.l - p.c))); }
  const sp = lsWilder(pdm, n), sm = lsWilder(mdm, n), st = lsWilder(tr, n), dx = [];
  for (let i = 0; i < tr.length; i++) { if (st[i] == null || !(st[i] > 0)) continue; const pdi = 100 * sp[i] / st[i], mdi = 100 * sm[i] / st[i]; dx.push(pdi + mdi > 0 ? 100 * Math.abs(pdi - mdi) / (pdi + mdi) : 0); }
  if (dx.length < n) return null; const a = lsWilder(dx, n), t = tr.length - 1; return { adx: a[a.length - 1], pdi: 100 * sp[t] / st[t], mdi: 100 * sm[t] / st[t] };
}
// 제18장 출력: 층별 판정(층당 지표 하나)
function lsLayers(daily) {
  if (!daily || daily.length < 60) return null; const c = daily.map(r => r.c), t = c.length - 1, n = c.length >= 200 ? 200 : c.length >= 120 ? 120 : 60, ma = lsSma(c, n)[t], rsi = lsRsi(daily, 14), m = lsMacd(c), a = lsAdx(daily, 14);
  return { maN: n, ma, price: c[t] >= ma ? "위" : "아래", rsi, momentum: rsi == null ? null : rsi >= 70 ? "과열" : rsi <= 30 ? "침체" : "중립", macd: m, direction: m ? (m.macd > 0 ? "상승" : "하락") : null, adx: a, strength: a ? (a.adx >= 25 ? "추세" : "횡보") : null };
}
// 제16장: 망치형·상승 장악형 + 자리(구간 안) + 거래량 1.5배(50일 평균 대비)
function lsCandle(daily, zones) {
  if (!daily || daily.length < 52) return null; const n = daily.length, r = daily[n - 1], p = daily[n - 2], body = Math.abs(r.c - r.o);
  const hammer = body > 0 && (Math.min(r.o, r.c) - r.l) >= 2 * body && (r.h - Math.max(r.o, r.c)) <= 0.3 * body, engulf = r.c > r.o && p.c < p.o && r.c >= p.o && r.o <= p.c;
  const m50 = lsSma(daily.map(x => x.v), 50)[n - 1], vr = m50 ? r.v / m50 : null, z = (zones || []).find(q => r.l <= q.hi && r.h >= q.lo) || null;
  return { hammer, engulf, pattern: hammer ? "망치형" : engulf ? "상승 장악형" : null, inZone: !!z, zone: z, vr, valid: (hammer || engulf) && !!z && vr != null && vr >= 1.5, day: r.t.slice(0, 10) };
}
// 제24장: 손절 후보 넷 → 진입가에 가장 가까운 것. 단 −3% 이내면 차순위
function lsStops(entry, atr, zones, pivot) {
  if (!(entry > 0)) return null; const c = [];
  const z = (zones || []).filter(q => q.lo < entry).sort((a, b) => b.lo - a.lo)[0]; if (z) c.push({ name: "구조적(지지 구간 하단 " + (Math.round(z.lo * 100) / 100) + " 아래)", p: z.lo });
  if (atr > 0) c.push({ name: "변동성(진입가 − 1.5×ATR14)", p: entry - 1.5 * atr }); c.push({ name: "고정 비율(−8%)", p: entry * 0.92 }); if (pivot > 0 && pivot * 0.95 < entry) c.push({ name: "돌파(피봇 −5%)", p: pivot * 0.95 });
  c.forEach(x => { x.pct = (x.p / entry - 1) * 100; }); c.sort((a, b) => b.p - a.p); const pick = c.find(x => x.pct < -3) || c[c.length - 1]; return { list: c, pick };
}
// 제8장: 구조 기반 목표 = 직전 최고치 + (직전 최고치 − 직후 최저치), 숫자 기반 = 진입가 × 1.20~1.25
function lsTargets(daily, entry) {
  const d = (daily || []).slice(-120); if (d.length < 30) return null; let hi = 0; d.forEach((r, i) => { if (r.h > d[hi].h) hi = i; }); let lo = null; for (let i = hi + 1; i < d.length; i++) if (lo == null || d[i].l < lo) lo = d[i].l;
  return { high: d[hi].h, highDay: d[hi].t.slice(0, 10), lowAfter: lo, struct: lo != null ? d[hi].h + (d[hi].h - lo) : null, num: entry > 0 ? [entry * 1.2, entry * 1.25] : null };
}
// 제8장: 매도 4단계. st = lsStage 결과, vol = lsVolume 결과
function lsSell(st, daily, vol) {
  if (!st || !daily || daily.length < 40) return null; const sw = lsSwings(daily.slice(-120), 5).hi, a = sw[sw.length - 1], b = sw[sw.length - 2], px = daily[daily.length - 1].c;
  const w1 = st.flat && st.before > 0, w2 = !!(a && b && a.p < b.p && px < a.p), c3 = !!(vol && (vol.flow === "분산" || vol.tags.some(t => t.vr > 1.4 && t.body > 0.6 && t.chg < 0))), c4 = st.close < st.ma30 && st.slopePct < 0;
  return { w1, w2, c3, c4, level: c4 ? "확정④" : c3 ? "확정③" : w2 ? "경고②" : w1 ? "경고①" : "정상", lastHigh: a ? a.p : null, prevHigh: b ? b.p : null };
}
// 제7장: 돌파 = 종가 > 피봇 AND 거래량 ≥ 50일 평균×1.4, 매수 가능 구간 = 피봇 ~ 피봇×1.05
function lsPivot(daily, pivot) {
  if (!(pivot > 0) || !daily || daily.length < 52) return null; const n = daily.length, r = daily[n - 1], m50 = lsSma(daily.map(x => x.v), 50)[n - 1], vr = m50 ? r.v / m50 : null;
  return { top: pivot * 1.05, breakout: r.c > pivot && vr != null && vr >= 1.4, above: r.c > pivot, vr, buyable: r.c >= pivot && r.c <= pivot * 1.05, leftPct: (pivot * 1.05 / r.c - 1) * 100 };
}
// 제1장 보완: 실질 EPS(SBC 차감), Rule of 40, 8분기 EPS, 통과·미달 목록. F 는 lsFund 와 같은 입력에 sbc 추가
function lsFundMore(F, base, px) {
  const g = k => F && F[k] ? F[k] : { q: {}, y: {}, i: {} }, yr = base && base.year, out = { fails: [], checked: 0 };
  const y = (k) => (yr && g(k).y[yr] ? g(k).y[yr].val : null), ni = y("ni"), sbc = y("sbc"), sh = y("shares"), rev = y("rev"), prevRev = yr && g("rev").y[lsPrevYear(yr)] ? g("rev").y[lsPrevYear(yr)].val : null, eps = y("eps");
  out.realEps = ni != null && sbc != null && sh > 0 ? (ni - sbc) / sh : null; out.eps = eps; out.sbcShare = ni > 0 && sbc != null ? sbc / ni * 100 : null;
  out.revGrowthY = rev != null && prevRev > 0 ? (rev / prevRev - 1) * 100 : null; out.fcfMargin = base && base.fcf != null && rev > 0 ? base.fcf / rev * 100 : null; out.rule40 = out.revGrowthY != null && out.fcfMargin != null ? out.revGrowthY + out.fcfMargin : null;
  out.per = px > 0 && eps > 0 ? px / eps : null;
  const qs = g("eps").qs || []; out.eps8 = qs.length >= 4 ? qs.slice(-8).map(q => ({ f: q.end.slice(2, 7), v: q.val, derived: q.derived })) : Object.keys(g("eps").q).sort().slice(-8).map(k => ({ f: k.replace("CY", ""), v: g("eps").q[k].val }));
  out.ttm = base && base.ttmEps ? base.ttmEps : null; out.perTtm = out.ttm && out.ttm.val > 0 && px > 0 ? px / out.ttm.val : null; out.netMarginTtm = base && base.ttmNi && base.ttmRev && base.ttmRev.val > 0 ? base.ttmNi.val / base.ttmRev.val * 100 : null;
  const chk = (name, v, pass) => { if (v == null) return; out.checked++; if (!pass) out.fails.push(name); };
  if (base) { chk("분기 EPS +25%", base.epsQ && base.epsQ.pct, base.epsQ && base.epsQ.pct >= 25); chk("연 EPS +25%", base.epsY && base.epsY.pct, base.epsY && base.epsY.pct >= 25); chk("ROE 17%", base.roe, base.roe >= 17); chk("매출 증가", base.revQ && base.revQ.pct, base.revQ && base.revQ.pct > 0); chk("희석률 5% 미만", base.sharesQ && base.sharesQ.pct, base.sharesQ && base.sharesQ.pct < 5); chk("FCF 전환율 0.8", base.fcfConv, base.fcfConv >= 0.8); }
  out.pass = out.checked >= 4 ? out.fails.length === 0 : null; return out;
}
// 제21장: 콜 매수 점검 — 만기 45일 이상 중 가장 가까운 만기, 델타 0.60~0.75 중 0.675 에 가장 가까운 콜
// 2026-12-29 09:31 개발 작업: ⑥ 옵션 칸이 결과를 못 받았을 때의 글 — 예전엔 저장 모드(커넥터 없음 · 실패)에서 "대기 중"(설명 없음)에 멈췄다.
// state: L.optState, optErr: L.opt && L.opt.err, saved: 저장 일봉으로 계산 중인지(L.saved), noConn: 이 화면에 커넥터 자체가 없는지 → {v, note, warn}
function lsOptWait(state, optErr, saved, noConn) {
  if (state === "loading") return { v: "불러오는 중…", note: "Alpaca 옵션 호가를 받는 중입니다(몇 초).", warn: false };
  if (state === "ok" && optErr) return { v: "없음", note: optErr + " (옵션이 없는 종목일 수 있습니다)", warn: false };
  if (state === "bad") return { v: "받지 못함", note: "커넥터(Stock Relay)로 옵션 호가를 받지 못했습니다. '다시 계산'을 누르면 다시 받습니다.", warn: true };
  if (saved && noConn) return { v: "받지 않음", note: "이 화면에는 커넥터가 없어 옵션 호가를 받지 않습니다(옵션 칸은 저장본이 없습니다). Claude 앱에서 열면 받습니다.", warn: false };
  if (saved) return { v: "받지 못함", note: "커넥터로 일봉부터 받지 못해 옵션 호가도 받지 않았습니다 — 이 탭 위 안내 줄에 이유가 있습니다. 옵션 칸은 저장본이 없습니다.", warn: true };
  return { v: "대기 중", note: "일봉 계산이 끝나면 옵션 호가를 받습니다.", warn: false };
}
function lsLongCall(payload, px, atr20, now) {
  const js = v => { if (v && typeof v === "object") return v; try { return JSON.parse(String(v)); } catch (e) { return null; } };
  let o = js(payload); if (!o) return null; if (typeof o.body === "string") { if (o.status !== 200) return { err: "Alpaca 응답 " + o.status }; o = js(o.body); if (!o) return null; }
  const rows = []; Object.keys(o.snapshots || {}).forEach(k => { const c = lsOcc(k), s = o.snapshots[k]; if (!c || c.type !== "C" || !s || !s.greeks || s.greeks.delta == null) return; const q = s.latestQuote || {}, mid = +q.bp > 0 && +q.ap > 0 ? (+q.bp + +q.ap) / 2 : 0; if (!mid) return;
    rows.push(Object.assign(c, { mid, delta: +s.greeks.delta, theta: s.greeks.theta != null ? +s.greeks.theta : null, iv: s.impliedVolatility != null ? +s.impliedVolatility : null, dte: Math.round((Date.parse(c.exp) - now) / 86400000) })); });
  const ok = rows.filter(r => r.dte >= 45 && r.delta >= 0.6 && r.delta <= 0.75); if (!ok.length) return { err: "만기 45일 이상·델타 0.60~0.75 인 콜 호가가 없습니다" };
  const exp = ok.map(r => r.exp).sort()[0], c = ok.filter(r => r.exp === exp).sort((a, b) => Math.abs(a.delta - 0.675) - Math.abs(b.delta - 0.675))[0];
  const bePct = (c.strike + c.mid - px) / px * 100, beAtrDays = atr20 > 0 ? bePct / 100 * px / atr20 : null;
  return { exp, dte: c.dte, strike: c.strike, mid: c.mid, delta: c.delta, theta: c.theta, iv: c.iv, bePct, beAtrDays, thetaPctDay: c.theta != null ? c.theta / c.mid * 100 : null, thetaTotal: c.theta != null ? c.theta * c.dte : null, cost: c.mid * 100 };
}
// 제4장: 금리 국면 = 정책금리 방향 × 신용스프레드 방향. M = data/macro.json, ratio = HYG÷IEF 일별 값(오래된 것부터)
function lsMacro(M, ratio) {
  if (!M || !Array.isArray(M.fed_funds) || M.fed_funds.length < 4) return null; const ff = M.fed_funds, now = ff[0].v, was = ff[3].v, d = now - was, dir = d > 0.1 ? "인상" : d < -0.1 ? "인하" : "동결";
  let cr = null, crPct = null; if (ratio && ratio.length > 61) { const a = ratio[ratio.length - 1], b = ratio[ratio.length - 61]; crPct = (a / b - 1) * 100; cr = crPct < -1 ? "확대" : crPct > 1 ? "축소" : "보합"; }
  const phase = dir === "인상" ? "인상" : dir === "동결" ? "동결" : cr === "축소" ? "인하 후기" : cr === "확대" ? "인하 초기" : cr ? "인하(초기·후기 구분 안 됨)" : "인하(신용 자료 없음)";
  const y10 = M.y10 && M.y10[0], y2 = M.y2 && M.y2[0];
  return { ffNow: now, ffWas: was, ffDay: ff[0].d, dir, credit: cr, creditPct: crPct, phase, y10: y10 ? y10.v : null, y10Day: y10 ? y10.d : null, y2: y2 ? y2.v : null, curve: y10 && y2 ? y10.v - y2.v : null };
}
// 2026-12-29 08:31 개발 작업: 저장 모드(커넥터 없음 · 실패)의 ⑦ 금리 국면용 — data/macro.json 의 각 줄을 종목 저장 일봉 마지막 날(last) 이하만 남긴 사본.
// 최신이 맨 앞인 순서는 그대로, d 가 "YYYY-MM-DD" 꼴이 아니거나 v 가 숫자가 아닌 줄은 뺌. 입력이 이상하면 null. 원본은 바꾸지 않는다.
function lsMacroCut(M, last) {
  if (!M || typeof M !== "object") return null; const ok = r => r && /^\d{4}-\d{2}-\d{2}$/.test(String(r.d)) && isFinite(+r.v) && r.v !== null && r.v !== "" && (!last || String(r.d) <= last), out = Object.assign({}, M);
  ["fed_funds", "y10", "y2"].forEach(k => { out[k] = Array.isArray(M[k]) ? M[k].filter(ok).map(r => ({ d: String(r.d), v: +r.v })) : []; });
  return out;
}
// 접은 카드의 한 줄 요약(2026-12-24 개발 작업): 카드마다 결론에 가까운 줄을 골라 둔다. [원래 줄 이름, 요약에 쓸 짧은 이름]. 앞에서부터 있는 것 LS_SUM_MAX 개까지
const LS_SUM_MAX = 3, LS_SUM = {
  "⓪": [["종합", "기업 기준"], ["분기 EPS 증가율(1년 전 같은 분기 대비)", "분기 EPS"], ["분기 매출 증가율", "분기 매출"]],
  "①": [["다음 실적 발표", "다음 실적"], ["최근 30일 수익률", "30일"]],
  "②": [["주봉 국면", "주봉"], ["매도 단계(문서 제8장)", "매도 단계"]],
  "③": [["마지막 봉 거래량 ÷ 50일 평균", "거래량"], ["흐름", "흐름"]],
  "④": [["마지막 종가", "종가"], ["매물대 중심(POC)", "매물대 중심"], ["② 모멘텀층 RSI(14, Wilder)", "RSI"], ["RSI(14, Wilder)", "RSI"]],
  "⑤": [["수량", "수량"], ["최대 손실액", "최대 손실"], ["손익비", "손익비"], ["손절 후보(문서 규칙으로 고른 값)", "손절 후보"], ["목표 후보", "목표 후보"]],
  "⑥": [["기준 만기·행사가", ""], ["예상 변동폭", "예상 변동폭"], ["내재변동성(IV)", "IV"]],
  "⑦": [["금리 국면", "금리 국면"], ["미 국채 10년 · 2년", "국채 10년 · 2년"]],
  "⑧": [["IV Rank", "IV Rank"], ["IV Percentile", "IV Percentile"]],
  "⑨": [["콜 ÷ 풋 거래량", "콜 ÷ 풋 거래량"], ["A 후보", "A 후보"]],
  "⑩": [["가장 최근 실적 발표", "최근 발표"], ["과거 실적일 평균 변동", "평균 변동"], ["예상 ÷ 과거", "예상 ÷ 과거"]],
  "⑪": [["PER(최근 4개 분기 합)", "PER"], ["PER", "PER"], ["자기 이력 백분위", "이력 백분위"], ["PEG(과거 성장률 기준)", "PEG"]],
  "⑫": [["손잡이 달린 컵 후보", "컵 후보"], ["피봇 후보", "피봇"], ["상대강도 선(종목 ÷ SPY)", "SPY 대비 13주"]],
  "⑬": [["마지막 거래일 상승 · 하락", "상승 · 하락"], ["상승-하락선 20일 변화", "20일 변화"]],
  "⑭": [["ISM PMI 제조업 · 서비스업", "PMI 제조 · 서비스"], ["원/달러", "원/달러"]],
  "⑮": [["규칙 준수율", "규칙 준수"], ["기대값", "기대값"]],
  "⑯": [["최대 손실", "최대 손실"], ["스트레스 판정", "스트레스"]],
  "⑰": [["세후 배당", "세후 배당"], ["해외주식 양도세(직접투자)", "양도세"], ["ISA 납입 한도", "ISA"], ["연금저축·IRP 세액공제 한도", "연금"]] };
// 줄이 하나도 없을 때(아직 적은 값이 없을 때) 보일 말
const LS_SUM_NONE = { "⑮": "아직 적은 매매가 없습니다", "⑯": "행사가와 프리미엄을 넣으면 계산합니다", "⑰": "금액을 넣으면 세후로 계산합니다" };
// id = 카드 제목 앞부분("⑰ 세후로 보기"), rows = [{k, v, warn}] 화면에 있는 줄. 돌려주는 값: items(보일 것) · warns(items 에 없는 주의 줄) · nWarn(주의 전체 수) · none(줄이 없을 때의 말)
function lsSumPick(id, rows) {
  const n = String(id || "").charAt(0), want = LS_SUM[n] || [], items = [], used = [], blank = v => !v || /^[–-]$/.test(v) || /넣으면/.test(v);
  want.forEach(([k, name]) => { const r = rows.find(x => x.k === k); if (!r || blank(r.v) || items.length >= LS_SUM_MAX || (name && items.some(i => i.k === name))) return; used.push(r); items.push({ k: name, v: n === "⑥" && !name ? r.v.split(" (")[0] : r.v, warn: !!r.warn }); });
  if (!items.length && !LS_SUM_NONE[n] && rows.length) { used.push(rows[0]); items.push({ k: rows[0].k, v: rows[0].v, warn: !!rows[0].warn }); }
  const w = rows.filter(r => r.warn); return { items, warns: w.filter(r => used.indexOf(r) < 0), nWarn: w.length, none: items.length ? "" : LS_SUM_NONE[n] || "" };
}
// 2026-12-27 10:10 개발 작업: 커넥터로 봉을 받지 못할 때(웹사이트 · Claude 앱 밖 · 커넥터 실패) 저장된 일봉(app.js 의 books[종목].rows = data/<종목>.csv, 분할 조정 · 배당 미조정)으로 대신 계산할 봉을 만든다.
// rows = [{d:"YYYY-MM-DD",o,h,l,c,v}] → null(30일 미만 · 형식 오류) 또는 { daily:[{t,o,h,l,c,v}], weekly:[…], first, last, n }. t 는 Alpaca 봉과 같은 "YYYY-MM-DD 00:00:00"(뉴욕 날짜), 주봉 t 는 그 주 월요일(Alpaca 1Week 와 같은 기준).
// 2026-12-29 07:31 개발 작업: data/SPY.csv("date,open,high,low,close,volume", 새 날이 위) → lsFromSaved 가 받는 [{d,o,h,l,c,v}]. 못 읽는 줄은 건너뜀
function lsSpyCsv(text) {
  const out = []; String(text == null ? "" : text).split(/\r?\n/).forEach((ln, i) => { const f = ln.split(","); if (!i || f.length < 6 || !/^\d{4}-\d{2}-\d{2}$/.test(f[0])) return; const o = +f[1], h = +f[2], l = +f[3], c = +f[4], v = +f[5]; if ([o, h, l, c].every(n => isFinite(n) && n > 0)) out.push({ d: f[0], o, h, l, c, v: isFinite(v) ? v : 0 }); });
  return out;
}
function lsFromSaved(rows) {
  if (!Array.isArray(rows)) return null;
  const ok = rows.filter(r => r && /^\d{4}-\d{2}-\d{2}$/.test(r.d) && [r.o, r.h, r.l, r.c].every(n => isFinite(n) && +n > 0)).slice().sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0));
  if (ok.length < 30) return null;
  const daily = ok.map(r => ({ t: r.d + " 00:00:00", o: +r.o, h: +r.h, l: +r.l, c: +r.c, v: +r.v || 0 })), weekly = [];
  let key = null;
  daily.forEach(r => {
    const t = new Date(r.t.slice(0, 10) + "T00:00:00Z"); t.setUTCDate(t.getUTCDate() - (t.getUTCDay() + 6) % 7);
    const k = t.toISOString().slice(0, 10), w = weekly[weekly.length - 1];
    if (k !== key) { key = k; weekly.push({ t: k + " 00:00:00", o: r.o, h: r.h, l: r.l, c: r.c, v: r.v }); return; }
    w.h = Math.max(w.h, r.h); w.l = Math.min(w.l, r.l); w.c = r.c; w.v += r.v;
  });
  return { daily, weekly, first: ok[0].d, last: ok[ok.length - 1].d, n: ok.length };
}
// 커넥터가 없을 때 저장된 SEC 값(data/company/<티커>_fin.json — company.js 의 finBuild 가 만든 분기 8개 · 연간 5개의 rev · ni · eps)을 lsFund 가 읽는 모양으로 바꾼다.
// eps_old(주식 수 기준이 달라 견줄 수 없는 EPS)와 빈 값은 뺀다. 가장 최근 회계연도에 값이 없는 항목은 연간 값을 통째로 비운다. 연간 값의 틀(CYyyyy)은 회계연도 가운데 날의 해(SEC 달력 틀과 같은 기준). 영업현금흐름 · 설비투자 · 주식 수 · 자기자본 · 주식보상비용은 저장본에 없어 비워 둔다
function lsFundSaved(fin) {
  if (!fin || !Array.isArray(fin.quarters) || !Array.isArray(fin.annual)) return null;
  const D = 86400000, F = {}; let any = false;
  ["eps", "rev", "ni"].forEach(k => {
    const keep = x => x && typeof x.end === "string" && typeof x.start === "string" && x[k] != null && isFinite(+x[k]) && !(k === "eps" && x.eps_old), der = x => Array.isArray(x.derived) && x.derived.indexOf(k) >= 0;
    const qs = fin.quarters.filter(keep).map(x => ({ start: x.start, end: x.end, val: +x[k], derived: der(x) })).sort((a, b) => (a.end < b.end ? -1 : 1)), y = {};
    const lastA = fin.annual.filter(x => x && typeof x.end === "string").sort((a, b) => (a.end < b.end ? 1 : -1))[0];   // 가장 최근 회계연도에 이 값이 없으면 연간 증가율을 옛 해로 내지 않는다(LEN 2025 회계연도 EPS 없음 → 2024 값으로 판정하지 않음)
    if (lastA && keep(lastA)) fin.annual.filter(keep).forEach(x => { const mid = new Date((Date.parse(x.start) + Date.parse(x.end)) / 2); if (isFinite(mid)) y["CY" + mid.getUTCFullYear()] = { val: +x[k], end: x.end }; });
    if (qs.length || Object.keys(y).length) any = true; F[k] = { q: {}, y, i: {}, qs };
  });
  ["ocf", "capex", "shares", "equity", "sbc"].forEach(k => { F[k] = null; });
  return any ? { F, filed: fin.latest_filed || "", at: fin.collected_at_kst || "", missing: ["ROE", "희석률", "FCF 전환율"] } : null;
}
if (typeof module !== "undefined") module.exports = { lsOptWait, lsFundSaved, lsFromSaved, lsSpyCsv, lsSumPick, LS_SUM, lsSma, lsWilder, lsRsi, lsAtr, lsSwings, lsStage, lsVolume, lsPreRun, lsProfile, lsZones, lsSize, lsEarnHint, lsFrames, lsQuarters, lsYoyQ, lsTtm, lsYoy, lsFund, lsNcdf, lsOcc, lsOptions, lsFib, lsEma, lsMacd, lsAdx, lsLayers, lsCandle, lsStops, lsTargets, lsSell, lsPivot, lsFundMore, lsLongCall, lsMacro, lsMacroCut };

if (typeof document !== "undefined") (function () {
  const box = document.getElementById("lensBody"); if (!box || typeof onShow === "undefined") return;
  const SERVER = "Stock Relay", L = { sym: null, daily: null, weekly: null, busy: false, err: "", at: 0, ev: null, fund: null, fundState: "", opt: null, optState: "", cik: null, mkt: null, call: null, macro: null, ratio: null, macroState: "" };
  const el = (tag, cls, text) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; return x; };
  const read = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }, write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  const f2 = v => v == null || !isFinite(v) ? "–" : v >= 1000 ? v.toLocaleString("en-US", { maximumFractionDigits: 1 }) : v.toFixed(v < 10 ? 3 : 2), pc = v => v == null || !isFinite(v) ? "–" : (v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(1) + "%", x1 = v => v == null || !isFinite(v) ? "–" : v.toFixed(2) + "배";
  const kst = ms => { const k = new Date(ms + 9 * 3600000), p = n => String(n).padStart(2, "0"); return p(k.getUTCHours()) + ":" + p(k.getUTCMinutes()); };
  const kstDay = ms => { const k = new Date(ms + 9 * 3600000), p = n => String(n).padStart(2, "0"); return p(k.getUTCMonth() + 1) + "/" + p(k.getUTCDate()) + " " + p(k.getUTCHours()) + ":" + p(k.getUTCMinutes()); };
  const ok = (pass, yes, no) => (pass == null ? "판정 불가" : pass ? "문서 기준 충족 · " + yes : "문서 기준 미달 · " + no);
  function card(title, sub) { const c = el("section", "lcard"); c.appendChild(el("h3", "", title)); if (sub) c.appendChild(el("p", "lsub", sub)); box.appendChild(c); return c; }
  function row(c, k, v, note, tone) { const r = el("div", "lrow"); r.appendChild(el("span", "lk", k)); r.appendChild(el("b", "num" + (tone ? " " + tone : ""), v)); if (note) r.appendChild(el("i", "", note)); c.appendChild(r); }
  async function bars(mcp, sym, tf, limit, back) {
    const start = new Date(Date.now() - back * 86400000).toISOString().slice(0, 19) + "Z";
    const r = await mcp.callTool(SERVER, "alpaca_probe", { symbol: "/v2/stocks/bars?symbols=" + encodeURIComponent(sym) + "&timeframe=" + tf + "&feed=sip&limit=" + limit + "&sort=desc&start=" + start + "&adjustment=split" });
    const pay = r && typeof r.payload === "string" && r.payload ? r.payload : r && Array.isArray(r.content) ? (r.content.filter(c => c && typeof c.text === "string").map(c => c.text).join("\n") || r.payload) : r && r.payload !== undefined ? r.payload : r;
    const rows = typeof rtParseAlpaca === "function" ? rtParseAlpaca(pay, sym) : [];
    // 2026-12-19 14:50 개발 작업: 봉이 0개일 때 "받은 값을 못 읽음"(rows.relay)과 "읽었지만 자료 없음"(rows.empty)을 가른다(ui.js 의 connRelay)
    if (!rows.length && typeof connRelay === "function") { const g = connRelay(r, "bars"); if (g.ok) rows.empty = true; else rows.relay = g; }
    return rows;
  }
  async function load() {
    if (L.busy) return; if (typeof state === "undefined" || !state.sym) { clearTimeout(L.wait); if ((L.tries = (L.tries || 0) + 1) < 40) L.wait = setTimeout(load, 800); return; } L.tries = 0; const sym = state.sym; L.busy = true; L.err = ""; L.saved = null; L.noConn = false; if (L.sym !== sym) { L.sym = sym; L.daily = null; L.weekly = null; L.fund = null; L.fundState = ""; L.opt = null; L.optState = ""; L.call = null; L.rawEps = null; L.payout = null; } render();
    try {
      const mcp = window.claude && window.claude.use ? await window.claude.use("mcp") : null; L.noConn = !mcp; if (!mcp) { L.err = typeof connNone === "function" ? connNone("Stock Relay", "렌즈 값을 계산합니다") : "Claude 앱에서 이 화면을 열면 계산합니다."; return; }
      const d = await bars(mcp, sym, "1Day", 560, 830), w = await bars(mcp, sym, "1Week", 280, 1960); if (state.sym !== sym) return;
      if (!d.length) { L.err = d.relay && typeof connRelayWhy === "function" ? connRelayWhy(SERVER, d.relay, { what: "일봉", again: "'다시 계산'을 누르면" })
        : d.empty ? SERVER + " 커넥터 · 일봉 자료 없음 — " + sym + " 로 받은 일봉이 0개입니다(상장 전·거래 정지이거나 티커 표기가 다를 수 있음). '다시 계산'을 누르면 다시 받습니다."
        : "일봉을 받지 못했습니다. 잠시 뒤 '다시 계산'을 눌러 주세요."; return; } L.daily = d; L.weekly = w; L.at = Date.now();
      try { L.mkt = sym === "SPY" ? w : await bars(mcp, "SPY", "1Week", 280, 1960); } catch (e) { L.mkt = null; }
      if (!L.ev) { try { const res = await fetch("data/events.json?t=" + Date.now(), { cache: "no-store" }); if (res.ok) L.ev = (await res.json()).items || []; } catch (e) {} }
    } catch (e) { const c = e && e.code ? String(e.code) : ""; L.err = typeof connWhy === "function" && c ? connWhy("Stock Relay", e, { again: "'다시 계산'을 누르면" }) : c === "server_not_connected" ? "Stock Relay 커넥터가 연결돼 있지 않습니다." : /consent|denied|cancel|not_granted/.test(c) ? "허용하지 않아 계산하지 않았습니다. '다시 계산'을 누르면 다시 묻습니다." : "자료를 받지 못했습니다 (" + (c || "코드 없음") + ")."; }
    finally { L.busy = false; if (!L.daily && L.err && typeof state !== "undefined" && state.sym === sym) useSaved(sym); render(); }
    if (L.daily && state.sym === sym && !L.saved) extra(sym);
  }
  // 커넥터로 못 받았을 때 저장된 일봉으로 계산(받지 못한 까닭은 L.saved.why 로 그대로 보인다). 시장(SPY) 단계 · 재무 · 옵션은 커넥터가 있어야 해서 비워 둔다
  function useSaved(sym) {
    try {
      const b = typeof books !== "undefined" && books ? books[sym] : null, s = b ? lsFromSaved(b.rows) : null; if (!s) return;
      L.saved = { why: L.err, first: s.first, last: s.last, n: s.n }; L.daily = s.daily; L.weekly = s.weekly; L.mkt = null; L.err = ""; L.at = Date.now();
      L.mktSaved = null; if (sym === "SPY") { L.mkt = s.weekly; L.mktSaved = { last: s.last, n: s.n }; } else savedMkt(sym);   // 2026-12-29 07:31 개발 작업: 저장된 SPY 일봉으로 0단계(시장)
      if (!L.ev) fetch("data/events.json?t=" + Date.now(), { cache: "no-store" }).then(r => r.ok ? r.json() : null).then(j => { if (j && !L.ev) { L.ev = j.items || []; if (L.saved && state.sym === sym) render(); } }).catch(() => {});
      if (!L.fundState) savedFund(sym);
      if (!L.macroState && !L.macroFile && !L.macroFileBad) savedMacro(sym);   // 2026-12-29 08:31 개발 작업: ⑦ 금리 국면을 저장된 data/macro.json 으로
    } catch (e) { /* 저장 일봉도 못 쓰면 예전처럼 안내만 */ }
  }
  // 2026-12-29 07:31 개발 작업: 저장 모드의 시장(SPY) 단계 — data/SPY.csv(저장 일봉, 분할 조정 · 배당 미조정)를 주봉으로 묶어 L.mkt 에 넣는다.
  // 셈은 커넥터로 받은 SPY 주봉과 똑같이 lsStage 를 탄다(lens2.js 의 상대강도 l2Rs 도 같은 L.mkt 를 씀). 파일이 없거나 못 읽으면 예전처럼 "SPY 주봉 자료 없음".
  // 종목 저장 일봉의 마지막 날보다 뒤의 SPY 날은 버린다(종목과 같은 날까지만 견줌). 그 사이 커넥터로 받았으면(L.saved 가 비면) 아무것도 안 함.
  async function savedMkt(sym) {
    let rows = null;
    try { const r = await fetch("data/SPY.csv", { cache: "no-store" }); if (r.ok) rows = lsSpyCsv(await r.text()); } catch (e) {}
    if (state.sym !== sym || !L.saved || L.sym !== sym) return;
    const m = rows ? lsFromSaved(rows.filter(x => x.d <= L.saved.last)) : null;
    if (!m) return; L.mkt = m.weekly; L.mktSaved = { last: m.last, n: m.n }; render();
  }
  // 2026-12-29 08:31 개발 작업: 저장 모드의 ⑦ 금리 — 커넥터 길(extra)은 data/macro.json 과 HYG·IEF 일봉을 함께 받지만, 저장 모드에서는 extra 가 바로 끝나 "불러오는 중…"에 머물렀다.
  // 여기서는 data/macro.json 만 한 번 읽어 L.macroFile 에 둔다(L.macro · L.macroState 는 건드리지 않음 — 나중에 커넥터가 되면 extra 가 예전대로 받는다). 신용 방향(HYG÷IEF)은 저장본이 없어 비운다.
  async function savedMacro(sym) {
    let j = null; try { const r = await fetch("data/macro.json?t=" + Date.now(), { cache: "no-store" }); if (r.ok) j = await r.json(); } catch (e) {}
    if (j && typeof j === "object") L.macroFile = j; else L.macroFileBad = true;
    if (L.saved && state.sym === sym) render();
  }
  // 저장 모드의 재무: data/company/<티커>_fin.json 이 있으면 L.fundState = "saved"(커넥터로 받은 "ok" 와 구분 — lens2.js 의 ⑪ 은 "ok" 일 때만 원자료 EPS 를 기대한다).
  // 파일이 없으면 index.json 에 등록번호가 있는 회사는 "savednone"(재무는 커넥터 필요), 없으면 "nocik"(ETF · 목록 밖)
  async function savedFund(sym) {
    L.fundState = "loading"; render(); let fin = null, inIndex = false;
    try { const r = await fetch("data/company/" + encodeURIComponent(sym) + "_fin.json", { cache: "no-store" }); if (r.ok) fin = await r.json(); } catch (e) {}
    const sv = fin && fin.sym === sym ? lsFundSaved(fin) : null;
    if (!sv) { try { if (!L.cik) { const r = await fetch("data/company/index.json"); if (r.ok) L.cik = (await r.json()).items || {}; } inIndex = !!(L.cik && L.cik[sym] && L.cik[sym].cik); } catch (e) {} }
    if (state.sym !== sym || !L.saved) { if (state.sym === sym && L.fundState === "loading") L.fundState = ""; return; }   // 그 사이 커넥터로 받았으면 extra() 가 재무를 받게 비워 둔다
    if (sv) { L.fund = lsFund(sv.F); L.fundSaved = sv; L.finSaved = fin; L.fundState = "saved"; } else { L.fund = null; L.fundSaved = null; L.finSaved = null; L.fundState = inIndex ? "savednone" : "nocik"; }
    render();
  }
  const payOf = r => (r && typeof r.payload === "string" && r.payload ? r.payload : r && Array.isArray(r.content) ? (r.content.filter(c => c && typeof c.text === "string").map(c => c.text).join("\n") || r.payload) : r && r.payload !== undefined ? r.payload : r);
  // 재무(SEC)와 옵션(Alpaca)은 봉 계산을 먼저 보여 준 뒤 따로 받는다(호출이 여러 번이라 몇 초 걸린다)
  async function extra(sym) {
    let mcp = null; try { mcp = window.claude && window.claude.use ? await window.claude.use("mcp") : null; } catch (e) {} if (!mcp) return;
    const call = async path => payOf(await mcp.callTool(SERVER, "alpaca_probe", { symbol: path }));
    if (!L.macroState) { L.macroState = "loading";
      try { const res = await fetch("data/macro.json?t=" + Date.now(), { cache: "no-store" }); if (res.ok) L.macro = await res.json(); } catch (e) {}
      try { const p = await call("/v2/stocks/bars?symbols=HYG,IEF&timeframe=1Day&feed=sip&limit=260&sort=desc&adjustment=all&start=" + new Date(Date.now() - 180 * 86400000).toISOString().slice(0, 19) + "Z"); const h = rtParseAlpaca(p, "HYG"), i = rtParseAlpaca(p, "IEF"), m = {}; i.forEach(r => { m[r.t.slice(0, 10)] = r.c; }); L.ratio = h.filter(r => m[r.t.slice(0, 10)]).map(r => r.c / m[r.t.slice(0, 10)]); } catch (e) { L.ratio = null; }
      L.macroState = "ok"; render(); }
    if (!L.optState) { L.optState = "loading"; render();
      try { const px = L.daily[L.daily.length - 1].c, lo = (px * 0.96).toFixed(2), hi = (px * 1.04).toFixed(2), d0 = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10), d1 = new Date(Date.now() + 24 * 86400000).toISOString().slice(0, 10);
        const p = await call("/v1beta1/options/snapshots/" + encodeURIComponent(sym) + "?feed=indicative&strike_price_gte=" + lo + "&strike_price_lte=" + hi + "&expiration_date_gte=" + d0 + "&expiration_date_lte=" + d1 + "&limit=250");
        if (state.sym !== sym) return; L.opt = lsOptions(p, px, Date.now()); L.optState = L.opt ? "ok" : "bad";
        if (L.opt && !L.opt.err) { render(); try { const e0 = new Date(Date.now() + 45 * 86400000).toISOString().slice(0, 10), e1 = new Date(Date.now() + 110 * 86400000).toISOString().slice(0, 10), p2 = await call("/v1beta1/options/snapshots/" + encodeURIComponent(sym) + "?feed=indicative&type=call&strike_price_gte=" + (px * 0.8).toFixed(2) + "&strike_price_lte=" + px.toFixed(2) + "&expiration_date_gte=" + e0 + "&expiration_date_lte=" + e1 + "&limit=250"); if (state.sym !== sym) return; L.call = lsLongCall(p2, px, lsAtr(L.daily, 20), Date.now()); } catch (e) { L.call = null; } }
      } catch (e) { L.optState = "bad"; }
      render(); }
    if (!L.fundState) { L.fundState = "loading"; render();
      try {
        if (!L.cik) { try { const res = await fetch("data/company/index.json"); if (res.ok) L.cik = (await res.json()).items || {}; } catch (e) {} }
        const it = L.cik && L.cik[sym], cik = it && it.cik ? String(it.cik).replace(/\D/g, "").padStart(10, "0") : "";
        let cik2 = cik; if (!cik2) { L.cikFound = L.cikFound || {}; if (L.cikFound[sym] === undefined) { try { const j = JSON.parse(JSON.parse(String(await call("cik:" + sym))).body); L.cikFound[sym] = j && j.cik ? String(j.cik) : null; } catch (e) { L.cikFound[sym] = null; } } cik2 = L.cikFound[sym] || ""; }
        if (!cik2) { L.fundState = "nocik"; render(); return; }
        const tag = async t => { const p = await call("sec:/api/xbrl/companyconcept/CIK" + cik2 + "/us-gaap/" + t + ".json"); if (t === "EarningsPerShareDiluted") L.rawEps = p; const fr = lsFrames(p); if (fr) fr.qs = lsQuarters(p); return fr; }, F = {};
        F.eps = await tag("EarningsPerShareDiluted"); { const r1 = await tag("Revenues"), r2 = await tag("RevenueFromContractWithCustomerExcludingAssessedTax"), e = r => { const k = r && lsLast(r.q); return k ? r.q[k].end || "" : ""; }; F.rev = e(r2) > e(r1) ? r2 : r1; } /* 회사마다 매출 태그가 다르다 — 더 최근 분기가 있는 쪽을 쓴다(MU 의 Revenues 는 2018년에서 끝남) */
        F.ni = await tag("NetIncomeLoss"); F.ocf = await tag("NetCashProvidedByUsedInOperatingActivities"); F.capex = await tag("PaymentsToAcquirePropertyPlantAndEquipment");
        F.shares = await tag("WeightedAverageNumberOfDilutedSharesOutstanding"); F.equity = await tag("StockholdersEquity"); F.sbc = await tag("ShareBasedCompensation"); { const dv = await tag("PaymentsOfDividends"), yr = F.ni && lsLast(F.ni.y); L.payout = dv && yr && dv.y[yr] && F.ni.y[yr].val > 0 ? dv.y[yr].val / F.ni.y[yr].val * 100 : dv && yr && F.ni.y[yr].val > 0 ? 0 : null; }
        if (state.sym !== sym) return; L.fund = lsFund(F); L.fundState = F.eps || F.ni ? "ok" : "bad";
      } catch (e) { L.fundState = "bad"; }
      render(); }
  }
  function render() {
    box.textContent = ""; const sym = (typeof state !== "undefined" && state.sym) || "";
    const head = el("div", "lhead"); head.appendChild(el("b", "", sym + " · 다섯 렌즈 점검")); const again = el("button", "wbtn", L.busy ? "계산 중…" : "다시 계산"); again.type = "button"; again.id = "lensAgain"; again.disabled = L.busy; const allB = el("button", "wbtn", "모두 펼치기"); allB.type = "button"; allB.id = "lensAll"; head.appendChild(allB); head.appendChild(again); box.appendChild(head);
    box.appendChild(el("p", "foot", "받은 개념서의 계산식과 기준값을 그대로 계산한 결과입니다. '문서 기준 충족·미달'은 그 문서의 숫자와 비교한 것일 뿐이며, 매수·매도 추천이나 예측이 아닙니다. 봉 자료는 마지막 정규장 종가까지입니다(분할 조정)." + (L.at ? " " + kst(L.at) + " 한국시간에 계산." : "")));
    { const why = L.err || (L.saved && L.saved.why) || ""; if (why) box.appendChild(typeof tpbLine === "function" ? tpbLine("lens", why, "", "", anew) : el("p", "notice", why)); }   // 짧은 안내 + "까닭 보기"(topbar.js)
    if (L.saved) { const n = el("p", "notice lsaved"); n.id = "lensSaved"; n.textContent = "저장된 일봉으로 계산했습니다 — " + L.saved.first + " ~ " + L.saved.last + " 종가 " + L.saved.n + "거래일(분할 조정 · 지금 시세 아님). " + (L.mktSaved ? "시장(SPY) 단계는 저장된 SPY 일봉(" + L.mktSaved.last + " 까지)을 주봉으로 묶어 셈했고, 옵션 칸은 커넥터로 받아야 채워지고, 재무는" : "시장(SPY) 단계 · 옵션 칸은 커넥터로 받아야 채워지고, 재무는") + " 저장된 SEC 값이 있는 종목만 일부(매출 · 순이익 · EPS) 채웁니다. 커넥터가 되면 '다시 계산'으로 최신 봉을 받습니다."; box.appendChild(n); }   // 짧은 안내 + "까닭 보기"(topbar.js)
    if (!L.daily) { if (!L.err) box.appendChild(el("p", "foot", "일봉·주봉을 받아 계산하는 중입니다…")); return; }
    const d = L.daily, w = L.weekly || [], pre = lsPreRun(d), st = lsStage(w), vol = lsVolume(d), prof = lsProfile(d, 120, 36), zn = lsZones(d, prof), rsi = lsRsi(d, 14), atr = lsAtr(d, 14), px = d[d.length - 1].c, mst = L.mkt ? lsStage(L.mkt) : null, sell = lsSell(st, d, vol), lay = lsLayers(d), cdl = lsCandle(d, zn ? zn.all : []), fm = (L.fundState === "ok" || L.fundState === "saved") && L.fund ? lsFundMore(L.fund.F, L.fund, px) : null, macSv = !L.macro && L.saved && L.macroFile ? lsMacroCut(L.macroFile, L.saved.last) : null, mac = L.macro ? lsMacro(L.macro, L.ratio) : macSv ? lsMacro(macSv, null) : null;
    const gateBox = el("section", "lcard"); box.appendChild(gateBox);
    // ① 뉴스
    let c = card("① 뉴스 — 이 정보는 아직 유효한가", "문서 제3장: 실적 발표 7일 이내, 발표 전 30일 +20% 초과, 거래량 1.5배인데 가격 정체를 표시한다.");
    const today = new Date(Date.now() - 14 * 3600000).toISOString().slice(0, 10), ev = (L.ev || []).filter(x => x && x.kind === "earn" && x.sym === sym && x.date >= today).sort((a, b) => (a.date < b.date ? -1 : 1))[0];
    if (ev) { const days = Math.round((Date.parse(ev.date) - Date.parse(today)) / 86400000); row(c, "다음 실적 발표", ev.date.slice(5).replace("-", "/") + " (D−" + days + ")", days <= 7 ? "문서 기준: 7일 이내 — 실적 직전 구간" : "문서 기준: 7일 밖", days <= 7 ? "warn" : ""); }
    else { const h = lsEarnHint(L.earnHist, new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date())); /* 미국 동부 날짜 기준으로 며칠 지났는지 센다 */ if (h) { row(c, "다음 실적 발표", "회사 미확정", "회사가 아직 날짜를 발표하지 않았습니다(일정 탭·Alpha Vantage 에 없음)" + (h.last ? " · 가장 최근 발표 " + h.last.date + " (" + h.since + "일 전" + (h.since <= 7 ? " — 실적 직후 구간" : "") + ")" : "") + (h.yearAgo ? " · 1년 전 같은 분기 발표 " + h.yearAgo.date + " (과거 기록 — 올해 날짜 아님)" : "") + " · 자료: SEC 8-K 항목 2.02", h.since != null && h.since <= 7 ? "warn" : ""); L.earnSince = h.since; }
      else row(c, "다음 실적 발표", "일정 자료 없음", L.fundState === "nocik" ? "ETF 는 실적 발표가 없습니다" : "일정 탭 자료와 SEC 공시 기록에 없습니다(공시 기록은 렌즈 탭이 받는 중일 수 있습니다)"); }
    if (pre) { row(c, "최근 30일 수익률", pc(pre.pre), pre.pre > 20 ? "문서 기준: +20% 초과 — 선반영 표시" : "문서 기준: +20% 이하", pre.pre > 20 ? "warn" : ""); row(c, "거래량 ÷ 20일 평균", x1(pre.vr20), pre.vr20 > 1.5 ? "1.5배 초과" : "1.5배 이하"); }
    let dens = null; try { const cut = Date.now() - 7 * 86400000; dens = NW.data.items.filter(it => Array.isArray(it.tickers) && it.tickers.indexOf(sym) >= 0 && it.time_utc && Date.parse(it.time_utc) >= cut).length; } catch (e) {}
    row(c, "최근 7일 기사 수", dens == null ? "–" : dens + "건", "뉴스 탭에 모인 기사 기준(시각을 아는 기사만)");
    // ② 타이밍
    c = card("② 타이밍 — 지금 어느 국면인가", "문서 제6장: 주봉 30주 이동평균선의 방향과 주가의 위치로 1~4단계를 나눈다.");
    if (st) { row(c, "주봉 국면", st.stage + "단계 (" + ["", "바닥", "상승", "천장", "하락"][st.stage] + ")", st.why + " · '평평'은 4주 기울기 0.6% 미만(문서의 주당 0.15%)" + ((st.stage === 3 && st.slopePct > 0 && !st.flat) || (st.stage === 1 && st.slopePct < 0 && !st.flat) ? " · 선의 방향과 주가 위치가 엇갈린 경우는 문서에 식이 없어 이 화면이 정한 해석" : "")); row(c, "30주선", f2(st.ma30), "4주 기울기 " + pc(st.slopePct)); row(c, "30주선 대비 이격", pc(st.extPct), st.pos ? "2단계 " + st.pos + " (문서: 9% 미만 초반 · 9~15% 중반 · 15% 초과 후반)" : ""); row(c, "고점·저점이 함께 높아짐", st.hhhl == null ? "판정 불가" : st.hhhl ? "예" : "아니오", "최근 스윙 고점 3개와 저점 3개 기준"); }
    if (st) { row(c, "시장(SPY) 주봉 국면", mst ? mst.stage + "단계" + (mst.pos ? " " + mst.pos : "") : "자료 없음", mst ? "문서 규칙서 0단계: 지수가 2단계가 아니면 신규 진입 중단 · " + ok(mst.stage === 2, "2단계", "2단계 아님") + " · 상승-하락선·팔로스루 데이는 ⑬ 칸" + (L.mktSaved && L.saved ? " · 저장된 SPY 일봉 " + L.mktSaved.last + " 까지(지금 시세 아님)" : "") : "", mst && mst.stage !== 2 ? "warn" : "");
      if (sell) row(c, "매도 단계(문서 제8장)", sell.level, "경고① 30주선 평탄 " + (sell.w1 ? "예" : "아니오") + " · 경고② 고점 갱신 실패 " + (sell.w2 ? "예(" + f2(sell.prevHigh) + " → " + f2(sell.lastHigh) + ")" : "아니오") + " · 확정③ 대량 거래 하락 " + (sell.c3 ? "예" : "아니오") + " · 확정④ 30주선 하향 이탈 " + (sell.c4 ? "예" : "아니오"), sell.level !== "정상" ? "warn" : ""); }
    else row(c, "주봉 국면", "판정 불가", "주봉이 36개보다 적습니다(상장한 지 얼마 안 됐거나 자료 부족). 받은 주봉 " + w.length + "개");
    // ③ 거래량
    c = card("③ 거래량 — 이 움직임에 돈이 실렸는가", "문서 제11·12장: 거래량 ÷ 50일 평균, 봉의 몸통 비율, 최근 20봉의 상승봉·하락봉 거래량 비율.");
    if (vol) { const t = vol.last; row(c, "마지막 봉 거래량 ÷ 50일 평균", x1(t.vr), ok(t.vr == null ? null : t.vr >= 1.4, "1.4배 이상", "1.4배 미만")); row(c, "마지막 봉 판정", t.tag, t.day + " · 몸통 비율 " + (t.body * 100).toFixed(0) + "% · 전일 대비 " + pc(t.chg));
      row(c, "상승봉 ÷ 하락봉 거래량(20봉)", vol.ad == null ? "–" : vol.ad.toFixed(2), "20봉 가격 변화 " + pc(vol.chg20)); row(c, "흐름", vol.flow, "매집·분산은 문서의 식, '(해석)'이 붙은 것은 이 화면이 정한 조건");
      const ul = el("ul", "ltags"); vol.tags.forEach(x => ul.appendChild(el("li", "", x.day + " · " + x1(x.vr) + " · " + x.tag))); c.appendChild(ul); }
    else row(c, "거래량", "판정 불가", "일봉이 60개보다 적습니다");
    // ④ 차트
    c = card("④ 차트 — 어디가 중요한 가격인가", "문서 제13·15·18장: 가격대별 거래량, 스윙 고·저점 구간, 근거가 ±1.5% 안에 겹치는 개수.");
    row(c, "마지막 종가", f2(px), d[d.length - 1].t.slice(0, 10) + " 정규장");
    if (prof) { row(c, "매물대 중심(POC)", f2(prof.poc), "최근 " + prof.bars + "봉 · " + prof.bins + "칸 · 봉의 저가~고가에 균등 배분(VAP)"); row(c, "Value Area(거래량 70%)", f2(prof.val) + " ~ " + f2(prof.vah), "지금 가격은 그 " + (prof.inside ? "안" : "밖")); }
    if (prof) row(c, "고밀도(HVN) · 저밀도(LVN)", (prof.hvn.map(f2).join(", ") || "–") + " · " + (prof.lvn.map(f2).join(", ") || "–"), "이웃 칸보다 거래량이 많은/적은 칸 중 상위 3개(이 화면이 정한 방식). 문서: HVN 은 오래 머무는 곳, LVN 은 빠르게 지나는 곳");
    if (zn && zn.fib) row(c, "피보나치 되돌림", zn.fib.levels.map(x => x.r + " → " + f2(x.p)).join(" · "), "최근 120봉 최고 " + f2(zn.fib.hi) + " · 최저 " + f2(zn.fib.lo) + " 기준. 문서: 단독 사용 금지, 겹칠 때만 의미");
    if (lay) { row(c, "① 가격층", lay.maN + "일선 " + lay.price, lay.maN + "일선 " + f2(lay.ma)); row(c, "② 모멘텀층 RSI(14, Wilder)", (lay.rsi == null ? "–" : lay.rsi.toFixed(1)) + " · " + (lay.momentum || "–"), "70 이상 과열 · 30 이하 침체. 문서: 강한 추세에서 70 초과는 강함의 증거, 단독 역발상 금지"); row(c, "③ 방향층 MACD(12,26,9)", lay.macd ? f2(lay.macd.macd) + " · " + lay.direction : "–", lay.macd ? "0선 " + (lay.macd.macd > 0 ? "위" : "아래") + " · 시그널 " + f2(lay.macd.signal) : ""); row(c, "④ 강도층 ADX(14)", lay.adx ? lay.adx.adx.toFixed(1) + " · " + lay.strength : "–", "문서 기준: 25 이상에서만 추세추종 · " + (lay.adx ? ok(lay.adx.adx >= 25, "25 이상", "25 미만") : "")); }
    else row(c, "RSI(14, Wilder)", rsi == null ? "–" : rsi.toFixed(1));
    row(c, "ATR(14, Wilder)", f2(atr), atr ? "종가의 " + (atr / px * 100).toFixed(1) + "%" : "");
    if (cdl) row(c, "반응 캔들 3중 조건(제16장)", cdl.valid ? "충족" : "미충족", "모양 " + (cdl.pattern || "없음(망치형·상승 장악형 아님)") + " · 자리 " + (cdl.inZone ? "구간 안" : "구간 밖") + " · 거래량 " + x1(cdl.vr) + " (1.5배 기준) · " + cdl.day + " 봉");
    if (zn) { const list = (name, zs) => { const h = el("p", "lsub", name); c.appendChild(h); if (!zs.length) { c.appendChild(el("p", "foot", "두 번 이상 반응한 구간이 없습니다.")); return; } const ul = el("ul", "ltags"); zs.forEach(z => ul.appendChild(el("li", "", f2(z.lo) + " ~ " + f2(z.hi) + " (" + pc(z.dist) + ") · 근거 " + z.count + "개: " + z.reasons.join(", ") + (z.count >= 3 ? " · 문서 기준(3개 이상) 충족" : "")))); c.appendChild(ul); };
      list("지금 가격 아래 구간", zn.below); list("지금 가격 위 구간", zn.above); }
    // ⑤ 크기
    c = card("⑤ 크기 — 얼마나 걸 것인가", "문서 제24장: 1회 리스크 한도 = 순자산 × 2%(처음엔 1%), 수량 = 한도 ÷ (진입가 − 손절가), 손익비 2.0 이상.");
    const S = Object.assign({ equity: "", risk: "2", entry: "", stop: "", target: "", pivot: "" }, read("lens-size", {})), form = el("div", "lform");
    [["equity", "계좌 순자산($)"], ["risk", "1회 리스크(%)"], ["entry", "진입가"], ["stop", "손절가"], ["target", "목표가"], ["pivot", "피봇가(선택)"]].forEach(([k, name]) => { const lab = el("label", "", name), inp = el("input"); inp.type = "number"; inp.inputMode = "decimal"; inp.step = "any"; inp.value = S[k]; inp.dataset.size = k; lab.appendChild(inp); form.appendChild(lab); });
    c.appendChild(form); const out = el("div", "lout"); out.id = "lensSizeOut"; c.appendChild(out); c.appendChild(el("p", "foot", "입력한 숫자는 이 기기에만 저장됩니다. 진입가를 비우면 마지막 종가 " + f2(px) + ", 손절가를 비우면 아래 '손절 후보'에서 문서 규칙으로 고른 값을 씁니다. 계산 결과일 뿐 주문이 아닙니다."));
    paintSize(px);
    { const dte = ev ? Math.round((Date.parse(ev.date) - Date.parse(today)) / 86400000) : null, best = zn ? zn.below.concat(zn.above).filter(z => Math.abs(z.dist) <= 8).sort((a, b) => b.count - a.count)[0] : null, isEtf = L.fundState === "nocik";
      L.gate = { box: gateBox, rows: [
        ["0. 시장", mst ? mst.stage === 2 : null, mst ? "SPY 주봉 " + mst.stage + "단계" + (L.mktSaved && L.saved ? " (저장 일봉 " + L.mktSaved.last + " 까지)" : "") : "SPY 주봉 자료 없음"],
        ["1. 뉴스", pre ? !(pre.pre >= 20) && !(dte != null && dte <= 7) : null, pre ? "최근 30일 " + pc(pre.pre) + " (+20% 이상이면 보류)" + (dte != null ? " · 실적 D−" + dte + (dte <= 7 ? " (7일 이내)" : "") : L.earnSince != null ? " · 다음 실적일 회사 미확정(최근 발표 " + L.earnSince + "일 전)" : " · 실적 예정일 자료 없음") + " · 출처·숫자 확인은 사람이 할 일" : "자료 없음"],
        ["2. 기업", fm ? fm.pass : null, isEtf ? "ETF·목록 밖 종목 — 재무 기준 대상 아님" : fm ? (fm.pass == null ? "확인된 항목이 4개 미만" : fm.fails.length ? "미달: " + fm.fails.join(", ") : "확인한 " + fm.checked + "개 항목 모두 충족") : L.fundState === "savednone" ? "저장된 재무 자료 없음 — 재무는 커넥터 필요" : L.fundState === "loading" ? "재무 자료 불러오는 중" : "재무 자료 없음"].map((v, i) => (i === 2 && fm && L.fundState === "saved" ? v + " (저장된 SEC 값 · ROE · 희석률 · FCF 전환율 빠짐)" : v)),
        ["3. 타이밍", st ? st.stage === 2 && st.pos !== "후반" : null, st ? st.stage + "단계" + (st.pos ? " " + st.pos : "") + " (2단계 초·중반 기준) · 몇 번째 바닥인지는 자동으로 세지 않음" : "주봉 부족"],
        ["4. 거래량", vol && vol.last.vr != null ? vol.last.vr >= 1.4 : null, vol ? "마지막 봉 " + x1(vol.last.vr) + " (돌파일 1.4배 기준 — 돌파일이 아니면 참고만)" : "자료 부족"],
        ["5. 차트", zn ? !!(best && best.count >= 3) : null, best ? "현재가 ±8% 안에서 근거가 가장 많은 구간 " + f2(best.lo) + "~" + f2(best.hi) + " · 근거 " + best.count + "개 (3개 기준)" : "현재가 ±8% 안에 두 번 이상 반응한 구간 없음"],
        ["6. 도구", null, "IV Rank 가 없어 판정하지 못함(1년치 IV 기록 필요)"]] }; paintGate(); }
    // ⓪ 기업 (SEC 공시)
    c = card("⓪ 기업 — 이익이 실제로 늘고 있는가", "문서 제1장: 분기 EPS +25%, 연 EPS +25%, ROE 17%, 매출 동반 증가, 희석률 5% 미만, FCF 전환율 0.8 이상. 자료: 미국 증권거래위원회(SEC) 공시(XBRL).");
    if ((L.fundState === "ok" || L.fundState === "saved") && L.fund) { const F = L.fund, per = y => (y ? y.frame.replace("CY", "") + (y.end ? " (" + y.end + " 끝)" : "") : ""), g = (name, y, need, more) => { if (!y) { row(c, name, "자료 없음", L.fundState === "saved" ? "저장본에 이 항목이 없거나, 주식 수 기준이 바뀌어 견줄 수 없는 값이라 뺐습니다(커넥터로 받으면 채워질 수 있음)" : "SEC 자료에 이 항목의 분기·연간 값이 없습니다"); return; } if (y.end && Date.now() - Date.parse(y.end) > 400 * 86400000) { row(c, name, "최근 값 없음", "SEC 자료의 마지막 값이 " + y.end + " 로 오래되어 표시하지 않습니다"); return; } row(c, name, y.pct == null ? "계산 불가" : pc(y.pct), per(y) + " · 지금 " + f2(y.now) + (y.prev != null ? " / 1년 전 " + f2(y.prev) : " / 1년 전 값 없음") + (y.pct != null && need != null ? " · " + ok(more ? y.pct >= need : y.pct < need, more ? "+" + need + "% 이상" : need + "% 미만", more ? "+" + need + "% 미만" : need + "% 이상") : "")); };
      g("분기 EPS 증가율(1년 전 같은 분기 대비)", F.epsQ, 25, true); g("연 EPS 증가율", F.epsY, 25, true); g("분기 매출 증가율", F.revQ, 0, true); g("희석 주식 수 증가율", F.sharesQ, 5, false);
      row(c, "ROE", F.roe == null ? "계산 불가" : F.roe.toFixed(1) + "%", (F.year ? F.year.replace("CY", "") + "년 순이익 ÷ 자기자본" + (F.equityEnd ? "(" + F.equityEnd + ")" : "") : "") + (F.roe != null ? " · " + ok(F.roe >= 17, "17% 이상", "17% 미만") : ""));
      row(c, "FCF 전환율(FCF ÷ 순이익)", F.fcfConv == null ? "계산 불가" : F.fcfConv.toFixed(2), (F.year ? F.year.replace("CY", "") + "년 · FCF = 영업현금흐름 − 설비투자" : "") + (F.fcfConv != null ? " · " + ok(F.fcfConv >= 0.8, "0.8 이상", "0.8 미만") : ""));
      if (fm) { row(c, "Rule of 40", fm.rule40 == null ? "계산 불가" : fm.rule40.toFixed(1), fm.rule40 == null ? "연 매출 2개년 또는 FCF 값이 없습니다" : "연 매출 성장률 " + pc(fm.revGrowthY) + " + FCF 마진 " + fm.fcfMargin.toFixed(1) + "% · " + ok(fm.rule40 >= 40, "40 이상", "40 미만") + " · 문서: 고성장 기업 한정");
        row(c, "실질 EPS(주식보상비용 차감)", fm.realEps == null ? "계산 불가" : f2(fm.realEps), fm.realEps == null ? "주식보상비용 또는 연간 주식 수 값이 없습니다" : "공시 EPS " + f2(fm.eps) + " · 주식보상비용은 순이익의 " + fm.sbcShare.toFixed(1) + "%");
        row(c, "PER(종가 ÷ 최근 회계연도 EPS)", fm.per == null ? "계산 불가" : fm.per.toFixed(1) + "배", "자기 이력·동종업계 백분위와 PEG 는 ⑪ 칸");
        if (fm.ttm) row(c, "최근 4개 분기 합 EPS(TTM)", f2(fm.ttm.val), fm.ttm.from + " ~ " + fm.ttm.end + (fm.perTtm ? " · PER " + fm.perTtm.toFixed(1) + "배" : "") + (fm.netMarginTtm != null ? " · 순이익률 " + fm.netMarginTtm.toFixed(1) + "%" : "") + (fm.ttm.derived ? " · 4분기 값은 연간 − 3개 분기로 계산(EPS 는 주식 수가 변하면 근사)" : ""));
        if (fm.eps8.length) row(c, "분기 EPS 추세", fm.eps8.map(x => f2(x.v) + (x.derived ? "*" : "")).join(" → "), fm.eps8[0].f + " ~ " + fm.eps8[fm.eps8.length - 1].f + " (분기 끝 달)" + (fm.eps8.some(x => x.derived) ? " · * 는 연간 − 3개 분기로 계산한 4분기" : ""));
        row(c, "종합", fm.pass == null ? "판정 불가" : fm.pass ? "문서 기준 충족" : "미달 " + fm.fails.length + "개", fm.fails.length ? "미달: " + fm.fails.join(", ") : "확인한 항목 " + fm.checked + "개", fm.pass === false ? "warn" : ""); }
      if (L.fundState === "saved" && L.fundSaved) { const n = el("p", "notice lsaved"); n.id = "lensFundSaved"; n.textContent = "저장된 SEC 공시 값으로 계산했습니다 — 분기 8개 · 연간 5개의 매출 · 순이익 · 희석 EPS(마지막 공시 " + (L.fundSaved.filed || "–") + " · 받은 때 " + (L.fundSaved.at || "–") + " KST). " + L.fundSaved.missing.join(" · ") + "은 저장본에 없어 '계산 불가'로 두고 판정에서 뺍니다(커넥터로 받아야 채워짐). 주식 수 기준이 바뀌어 견줄 수 없는 EPS 는 뺐습니다."; c.appendChild(n); }
      c.appendChild(el("p", "foot", "분기 값은 공시의 기간(시작~끝 날짜)으로 직접 고르고, 4분기 단독 값이 없으면 연간 − 3개 분기로 계산합니다. 같은 기간이 여러 번 공시됐으면 나중 값(정정 반영)을 씁니다.")); }
    else if (L.fundState === "savednone") row(c, "재무 자료", "저장본 없음", "이 종목은 저장된 SEC 재무 파일이 없습니다. 재무는 커넥터(Stock Relay)로 받아야 채워집니다 — Claude 앱에서 '다시 계산'을 눌러 주세요.");
    else row(c, "재무 자료", L.fundState === "loading" ? "불러오는 중…" : L.fundState === "nocik" ? "대상 아님" : L.fundState === "bad" ? "받지 못함" : "대기 중", L.fundState === "nocik" ? "SEC 에서 이 티커의 회사 등록번호(CIK)를 찾지 못했습니다. ETF 는 재무제표가 없습니다." : L.fundState === "bad" ? "SEC 자료를 받지 못했습니다. '다시 계산'을 눌러 주세요." : "SEC 공시에서 7개 항목을 받는 중입니다(몇 초).");
    // ⑥ 옵션
    c = card("⑥ 옵션 — 시장이 예상하는 움직임", "문서 제20·23장: 등가격(ATM) 스트래들 ÷ 주가 = 예상 변동폭, 델타와 N(d2)는 다른 값, 호가 폭 10% 초과는 유동성 경고. 자료: Alpaca 무료 옵션 호가(참고용·지연).");
    if (L.optState === "ok" && L.opt && !L.opt.err) { const o = L.opt, sp = x => (x.spread == null ? "–" : (x.spread * 100).toFixed(0) + "%");
      row(c, "기준 만기·행사가", o.exp.slice(5).replace("-", "/") + " 만기 (" + o.dte + "일 뒤) · 행사가 " + f2(o.strike), "오늘부터 7일 뒤 이후 가장 가까운 만기, 종가에 가장 가까운 행사가");
      row(c, "스트래들(콜+풋 중간값)", "$" + f2(o.straddle), "콜 " + f2(o.call.mid) + " + 풋 " + f2(o.put.mid));
      row(c, "예상 변동폭", "±" + o.movePct.toFixed(1) + "%", "스트래들 ÷ 종가 — 만기까지 시장이 값에 반영한 움직임의 크기(방향 아님)");
      row(c, "내재변동성(IV)", (o.call.iv != null ? "콜 " + (o.call.iv * 100).toFixed(0) + "%" : "콜 –") + " · " + (o.put.iv != null ? "풋 " + (o.put.iv * 100).toFixed(0) + "%" : "풋 –"), "IV Rank·Percentile 은 ⑧ 칸(1년치 옵션 일봉으로 계산)");
      row(c, "콜 델타 / N(d2)", (o.call.delta != null ? o.call.delta.toFixed(2) : "–") + " / " + (o.nd2Call != null ? o.nd2Call.toFixed(2) : "–"), "델타는 행사 확률이 아닙니다. N(d2)는 무위험금리 4% 가정으로 계산한 근사값");
      row(c, "호가 폭", "콜 " + sp(o.call) + " · 풋 " + sp(o.put), (o.call.spread > 0.1 || o.put.spread > 0.1 ? "문서 기준: 10% 초과 — 유동성 경고" : "문서 기준: 10% 이하"), o.call.spread > 0.1 || o.put.spread > 0.1 ? "warn" : "");
      if (L.call && !L.call.err) { const k = L.call, b4 = [["주봉 2단계", st ? st.stage === 2 : null], ["IV Rank 30 미만", L.ivRank == null ? null : L.ivRank < 30], ["만기 45일 이상", k.dte >= 45], ["손익분기까지 ATR 10일 이내", k.beAtrDays == null ? null : k.beAtrDays <= 10]];
        c.appendChild(el("p", "lsub", "콜 매수 점검(문서 제21장) — 만기 45일 이상 · 델타 0.60~0.75"));
        row(c, "기준 콜", k.exp.slice(2).replace(/-/g, "/") + " 만기 (" + k.dte + "일) · 행사가 " + f2(k.strike), "델타 " + k.delta.toFixed(2) + " · 중간값 $" + f2(k.mid) + " · 1계약 $" + f2(k.cost) + " (최대 손실 = 이 금액 전부)");
        row(c, "손익분기까지", pc(k.bePct), "(행사가 + 프리미엄 − 종가) ÷ 종가" + (k.beAtrDays != null ? " · ATR(20) 기준 " + k.beAtrDays.toFixed(1) + "일치 움직임" : ""));
        row(c, "하루 시간가치 감소", k.thetaPctDay == null ? "–" : k.thetaPctDay.toFixed(2) + "%/일", k.theta == null ? "" : "세타 " + k.theta.toFixed(2) + " · 지금 속도 그대로면 만기까지 약 $" + f2(Math.abs(k.thetaTotal) * 100) + "/계약(실제로는 만기에 가까울수록 빨라짐)");
        row(c, "4장벽 게이트", b4.some(x => x[1] === false) ? "미달 있음" : b4.every(x => x[1] === true) ? "네 조건 충족" : "판정 불가 항목 있음", b4.map(x => x[0] + " " + (x[1] == null ? "판정 불가" : x[1] ? "충족" : "미달")).join(" · "), b4.some(x => x[1] === false) ? "warn" : ""); }
      else if (L.call && L.call.err) row(c, "콜 매수 점검(제21장)", "없음", L.call.err);
      c.appendChild(el("p", "foot", "호가 시각 " + (o.at ? kstDay(o.at) : "–") + " 한국시간. 무료 자료는 참고 호가라 실제 체결 가능한 값과 다를 수 있고, 장이 닫혀 있으면 마지막 장의 값입니다. 옵션은 원금 전부를 잃을 수 있습니다.")); }
    else { const ow = lsOptWait(L.optState, L.opt && L.opt.err, !!L.saved, !!L.noConn); row(c, "옵션 자료", ow.v, ow.note, ow.warn ? "warn" : ""); }
    // ⑦ 거시
    c = card("⑦ 거시 — 금리 국면", "문서 제4장: 국면 = 정책금리 방향 × 신용스프레드 방향. 자료: 연방기금금리·국채 수익률(Alpha Vantage, 하루 한 번 저장) · 신용은 HYG÷IEF 가격 비율로 대신 봄.");
    if (mac) { row(c, "금리 국면", mac.phase, "문서의 네 구간(인상 · 동결 · 인하 초기 · 인하 후기)"); row(c, "정책금리 방향", mac.dir, "연방기금금리 " + mac.ffNow.toFixed(2) + "% (" + mac.ffDay.slice(0, 7) + ") · 3개월 전 " + mac.ffWas.toFixed(2) + "% · ±0.10%p 넘으면 인상·인하로 봄(이 화면이 정한 기준)");
      row(c, "신용스프레드 방향(대체 지표)", mac.credit || "자료 없음", mac.creditPct == null ? (macSv ? "저장 모드 — HYG·IEF 일봉은 커넥터로 받아야 해서 비워 둡니다" : "HYG·IEF 일봉을 받지 못했습니다") : "HYG÷IEF 60거래일 변화 " + pc(mac.creditPct) + " · 비율이 1% 넘게 내리면 확대, 오르면 축소로 봄(하이일드 OAS 대신 쓴 이 화면의 방식)");
      if (mac.y10 != null) row(c, "미 국채 10년 · 2년", mac.y10.toFixed(2) + "% · " + (mac.y2 != null ? mac.y2.toFixed(2) + "%" : "–"), mac.y10Day + (mac.curve != null ? " · 10년 − 2년 " + (mac.curve >= 0 ? "+" : "") + mac.curve.toFixed(2) + "%p" : ""));
      if (macSv) { const n = el("p", "foot lmacsv"); n.textContent = "저장본 data/macro.json 으로 셈(출처: " + (macSv.source || "–") + ") — 커넥터로 받지 못해 저장 파일로 보입니다. 종목 저장 일봉 마지막 날(" + L.saved.last + ") 뒤의 값은 뺐습니다."; c.appendChild(n); }
      c.appendChild(el("p", "foot", "금리 자료 수집 " + ((L.macro || macSv).collected_at_kst || "–") + " 한국시간. 거시 지표는 발표가 늦고 나중에 고쳐질 수 있습니다. 환율과 PMI 는 ⑭ 칸.")); }
    else if (L.saved && !L.macroState) row(c, "금리 자료", L.macroFileBad ? "없음" : L.macroFile ? "판정 불가" : "불러오는 중…", L.macroFileBad ? "저장 모드 — data/macro.json 을 읽지 못했습니다" : L.macroFile ? "data/macro.json 에 연방기금금리가 4개월치 미만입니다" : "");
    else row(c, "금리 자료", L.macroState === "ok" ? "없음" : "불러오는 중…", L.macroState === "ok" ? "data/macro.json 이 없습니다" : "");
    setTimeout(fold, 0);
    if (window.lensMore) { try { window.lensMore({ card, sym, px, st, atr, zn, fm }); } catch (e) { box.appendChild(el("p", "notice", "보완 칸을 그리다 오류가 났습니다: " + String(e && e.message || e).slice(0, 120))); } }
    else {
    c = card("아직 계산하지 않는 것", null);
    ["기업 유형 분류·동종업계 비교·PEG·실적 서프라이즈 이력(제2장) — 컨센서스 자료가 없습니다.", "옵션 IV Rank·Percentile, 미결제약정(OI) 경고, 실적일 과거 변동폭 비교(제20·23장) — 과거 IV·OI·실적일 자료가 없습니다.", "옵션 체결 흐름 등급(제14장), 옵션 매도 증거금 스트레스(제22장) — 체결 스트림·포지션 자료가 없습니다.", "컵·손잡이 패턴 후보, 바닥 횟수, 다이버전스(제16·17장) — 문서도 자동 탐지는 오탐이 많다고 적어 만들지 않았습니다.", "매매 기록·규칙 준수율·세션별 성적, 상관 조정 종목 수·테마 노출(제5·8·9·24장) — 매매 기록과 보유 종목 입력 기능이 없습니다.", "절세 계좌·배당 세후 계산(제10장), 원화 기준 환율 기여(제4장) — 계좌 자료가 없습니다."].forEach(t => c.appendChild(el("p", "foot", t)));
    }
  }
  // 칸이 18개라 휴대폰에서 너무 길다 — 규칙서 점검표만 펼쳐 두고 나머지는 제목과 한 줄 요약만 보이게 접는다. 제목을 누르면 펼쳐지고, 고른 상태는 이 기기에 남는다
  // 접힌 카드의 요약 줄을 다시 쓴다. 자료가 늦게 와서 카드 안만 바뀌는 곳(⑤ · ⑯ · ⑰)은 lens2.js 와 paintSize 가 직접 부른다. "종목 하나씩 보기" 같은 접힌 표(details) 안의 줄은 요약에 쓰지 않는다
  function sumOf(node) {
    const sec = node && node.closest ? node.closest("section.lcard") : null; if (!sec || !sec.dataset.fold) return; const h = sec.querySelector("h3");
    let sum = sec.querySelector(":scope > .lsum"); if (!sum) { sum = el("p", "lsum"); h.insertAdjacentElement("afterend", sum); } sum.textContent = "";
    const rows = [...sec.querySelectorAll(".lrow")].filter(r => !r.closest("details")).map(r => { const k = r.querySelector(".lk"), v = r.querySelector("b"); return { k: k ? k.textContent : "", v: v ? v.textContent : "", warn: !!(v && v.classList.contains("warn")) }; });
    const g = lsSumPick(sec.dataset.fold, rows), bit = (k, v, warn) => { const x = el("span", "lsi"); if (k) x.appendChild(document.createTextNode(k + " ")); x.appendChild(el("b", warn ? "warn" : "", v)); return x; };
    if (sec.dataset.lead) sum.appendChild(bit("", sec.dataset.lead, false)); g.items.forEach(i => sum.appendChild(bit(i.k, i.v, i.warn))); if (!sum.childNodes.length && g.none) sum.appendChild(el("span", "lsi", g.none));
    if (g.warns.length) { const w = el("span", "lsw"); w.appendChild(el("b", "warn", "주의 " + g.nWarn + "개")); w.appendChild(document.createTextNode(" " + g.warns.slice(0, 2).map(r => r.k.replace(/\(문서[^)]*\)/, "") + " " + r.v).join(", ") + (g.warns.length > 2 ? " 외 " + (g.warns.length - 2) + "개" : ""))); sum.appendChild(w); }
  }
  function fold() {
    const open = read("lens-open", {}); box.querySelectorAll("section.lcard").forEach(sec => { const h = sec.querySelector("h3"); if (!h || sec === (L.gate && L.gate.box)) return; const id = h.textContent.split(" — ")[0].trim(); sec.dataset.fold = id;
      h.setAttribute("role", "button"); h.tabIndex = 0; const shut = !open[id]; sec.classList.toggle("shut", shut); h.setAttribute("aria-expanded", shut ? "false" : "true");
      sumOf(sec); });
    const all = box.querySelector("#lensAll"); if (all) { const any = box.querySelector("section.lcard.shut"); all.textContent = any ? "모두 펼치기" : "모두 접기"; }
  }
  function toggleFold(h) { const sec = h.closest("section.lcard"); if (!sec || !sec.dataset.fold) return; const open = read("lens-open", {}); if (sec.classList.contains("shut")) open[sec.dataset.fold] = 1; else delete open[sec.dataset.fold]; write("lens-open", open); fold(); }
  box.addEventListener("click", e => { const t = e.target.closest(".lcard.shut>.lsum"), h = t ? t.parentNode.querySelector("h3") : e.target.closest("h3[role=button]"); if (h) { toggleFold(h); return; } if (e.target.closest("#lensAll")) { const any = box.querySelector("section.lcard.shut"), open = {}; if (any) box.querySelectorAll("section.lcard[data-fold]").forEach(x => { open[x.dataset.fold] = 1; }); write("lens-open", open); fold(); } });
  box.addEventListener("keydown", e => { if ((e.key === "Enter" || e.key === " ") && e.target.matches && e.target.matches("h3[role=button]")) { e.preventDefault(); toggleFold(e.target); } });
  function paintSize(px) { sizeRows(px); sumOf(document.getElementById("lensSizeOut")); }
  function sizeRows(px) {
    const out = document.getElementById("lensSizeOut"); if (!out) return; const v = {}; box.querySelectorAll("input[data-size]").forEach(i => { v[i.dataset.size] = i.value; }); write("lens-size", v);
    const d = L.daily || [], last = px || (d.length ? d[d.length - 1].c : 0), entry = +v.entry || last, prof = lsProfile(d, 120, 36), zn = lsZones(d, prof), stops = lsStops(entry, lsAtr(d, 14), zn ? zn.all : [], +v.pivot), tg = lsTargets(d, entry), pv = lsPivot(d, +v.pivot);
    const stop = +v.stop || (stops ? stops.pick.p : entry * 0.92), r = lsSize(+v.equity, +v.risk, entry, stop, +v.target); out.textContent = "";
    const line = (k, val, note, tone) => { const e = el("div", "lrow"); e.appendChild(el("span", "lk", k)); e.appendChild(el("b", "num" + (tone ? " " + tone : ""), val)); if (note) e.appendChild(el("i", "", note)); out.appendChild(e); };
    if (stops) line("손절 후보(문서 규칙으로 고른 값)", f2(stops.pick.p) + " (" + pc(stops.pick.pct) + ")", stops.list.map(x => x.name + " " + f2(x.p) + " " + pc(x.pct)).join(" · ") + " — 진입가에 가장 가까운 것, 단 −3% 이내는 건너뜀");
    if (tg) line("목표 후보", (tg.num ? f2(tg.num[0]) + " ~ " + f2(tg.num[1]) : "–"), "숫자 기반 +20~25%" + (tg.struct ? " · 구조 기반 " + f2(tg.struct) + " = 최근 120봉 최고 " + f2(tg.high) + " + (최고 − 그 뒤 최저 " + f2(tg.lowAfter) + ")" : " · 구조 기반: 최고가 뒤 저점이 아직 없음"));
    if (pv) line("피봇 점검(제7장)", pv.breakout ? "돌파 조건 충족" : pv.above ? "피봇 위 · 거래량 미달" : "피봇 아래", "매수 가능 구간 " + f2(+v.pivot) + " ~ " + f2(pv.top) + " · 지금 종가는 " + (pv.buyable ? "구간 안(상단까지 " + pc(pv.leftPct) + ")" : pv.above ? "구간 위 — 문서: 추격 구간" : "구간 아래") + " · 거래량 " + x1(pv.vr) + " (1.4배 기준)", pv.above && !pv.buyable ? "warn" : "");
    L.rr = null;
    if (!r) { out.appendChild(el("p", "foot", "계좌 순자산을 넣으면 수량·최대 손실액을 계산합니다(진입가가 손절가보다 커야 합니다).")); paintGate(); return; }
    line("최대 손실액", "$" + f2(r.maxLoss), "1회 리스크 한도 $" + f2(r.budget) + " · 손절 " + f2(stop) + " 까지 " + pc(r.stopPct), "down"); line("수량", r.qty + "주", "매수 금액 $" + f2(r.cost) + (+v.equity > 0 ? " (순자산의 " + (r.cost / +v.equity * 100).toFixed(0) + "%)" : ""));
    L.rr = r.rr; line("손익비", r.rr == null ? "목표가를 넣으면 계산" : r.rr.toFixed(2), r.rr == null ? "" : r.rr >= 2 ? "문서 기준 충족 · 2.0 이상" : "문서 기준 미달 · 2.0 미만 — 문서 규칙: 진입하지 않는다", r.rr != null && r.rr < 2 ? "warn" : "");
    paintGate();
  }
  // 문서 제25장 '한 장짜리 규칙서'의 0~7단계를 위에서부터 순서대로 표시
  function paintGate() {
    const g = L.gate; if (!g || !g.box) return; const c = g.box; c.textContent = ""; c.appendChild(el("h3", "", "규칙서 점검 — 0~7단계")); c.appendChild(el("p", "lsub", "문서 제25장: 앞 단계가 막히면 그 자리에서 멈춘다. 아래는 문서의 숫자와 비교한 결과이며 매수·매도 추천이 아닙니다."));
    const rows = g.rows.concat([["7. 크기", L.rr == null ? null : L.rr >= 2, L.rr == null ? "⑤ 칸에 순자산·목표가를 넣으면 판정" : "손익비 " + L.rr.toFixed(2) + " (2.0 기준) · " + (L.themeNote || "테마 노출은 매매 기록(⑮ 칸)이 있어야 계산")]]); if (L.themeFail && rows[rows.length - 1][1] !== null) rows[rows.length - 1][1] = false; let stopAt = null;
    rows.forEach(([name, pass, note]) => { const e = el("div", "lrow"); e.appendChild(el("span", "lk", name)); e.appendChild(el("b", "num" + (pass === false ? " warn" : ""), pass == null ? "판정 불가" : pass ? "충족" : "미달")); e.appendChild(el("i", "", note)); c.appendChild(e); if (pass === false && !stopAt) stopAt = name; });
    c.appendChild(el("p", "foot", stopAt ? "문서의 순서대로면 '" + stopAt + "'에서 멈춥니다." : rows.some(x => x[1] == null) ? "미달은 없지만 판정하지 못한 단계가 있습니다." : "모든 단계가 문서 기준을 충족합니다."));
  }
  box.addEventListener("input", e => { if (e.target.closest("input[data-size]")) paintSize(); });
  function anew() { L.daily = null; L.fund = null; L.fundState = ""; L.opt = null; L.optState = ""; load(); }   // "다시 계산"과 실패 안내의 "다시 받기"가 같이 쓴다
  box.addEventListener("click", e => { if (e.target.closest("#lensAgain")) anew(); });
  window.LENS = { L, el, row, f2, pc, x1, ok, render, bars, lsStops, lsSize, lsSma, lsSwings, paintGate, fold, sumOf };
  { const sc = document.createElement("script"); sc.src = "lens2.js"; sc.onload = () => { if (L.daily) render(); }; document.head.appendChild(sc); }
  onShow.lens = function () { if (typeof state !== "undefined" && (state.sym !== L.sym || !L.daily) && !L.busy) load(); else render(); };
})();

/* 차트 탭 "가능성 보기"(odds.js)를 불러온다 — index.html 은 건드리지 않는다 */
{ const so = document.createElement("script"); so.src = "odds.js"; document.head.appendChild(so); }
