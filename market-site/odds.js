// odds.js — 차트 탭 "가능성 보기" (2026-12-18, 사용자 요청: 토스의 '투자자 ○%가 수익' 점 그래프처럼 오를 가능성을 가시화. 투자 목적 아님).
// 두 그림 모두 저장된 일봉(data/<종목>.csv, 최대 411일)만으로 계산한다. 예측·매수·매도 권유가 아니라 과거 기록의 집계다.
//  ① 매물대 수익 분포: 최근 250거래일의 거래량을 그날 저가~고가에 고르게 나눠 가격대별로 쌓는다. 지금 가격보다 아래에서 거래된 몫 = "수익 구간(추정)".
//     실제 투자자 평단가가 아니다(그 자료는 증권사만 갖고 있다). 같은 주식이 여러 번 사고팔린 것도 그대로 센다.
//  ② 오를 가능성: 과거 날짜마다 h일(5·20·60) 뒤 종가 변화를 구한다. 지금과 비슷했던 날(RSI 14 가 ±10 이내, 20일선 위·아래가 같음)만 모아
//     몇 %가 올랐는지 센다. 비슷한 날이 15개보다 적으면 전체 날짜로 센다. 날짜 구간이 겹치므로 표본은 서로 독립이 아니다.
// lens.js 가 불러온다(index.html 은 건드리지 않는다). od* 함수는 node 로 테스트할 수 있다.
(function () {
  const H = [5, 20, 60], DOTS = 9;
  function odProfile(rows, px, n = 250, bins = 25) {
    const r = rows.slice(-n); if (r.length < 20) return null;
    const lo = Math.min(...r.map(x => x.l)), hi = Math.max(...r.map(x => x.h)), w = (hi - lo) / bins || 1, vol = new Array(bins).fill(0);
    let below = 0, total = 0;
    for (const x of r) {
      const v = x.v || 0, span = x.h - x.l; total += v;
      if (span <= 0) { vol[Math.min(bins - 1, Math.floor((x.c - lo) / w))] += v; if (x.c < px) below += v; continue; }
      below += v * Math.max(0, Math.min(1, (px - x.l) / span));
      for (let b = 0; b < bins; b++) { const a = lo + b * w, z = a + w, ov = Math.min(z, x.h) - Math.max(a, x.l); if (ov > 0) vol[b] += v * ov / span; }
    }
    return { lo, hi, w, vol, days: r.length, from: r[0].d, to: r[r.length - 1].d, profit: total ? below / total : 0 };
  }
  function odOdds(rows, rsi, ma20, h, upto) {   // upto: 그날까지의 자료만 쓰고 계산(과거 검증용). 없으면 마지막 날
    const c = rows.map(x => x.c), last = upto == null ? c.length - 1 : upto, rNow = rsi[last], above = c[last] >= (ma20[last] ?? c[last]);
    if ((last - 20 - h) / h < 4) return null;   // 겹치지 않는 구간이 4개도 안 되면 비율이 한 시기 이야기일 뿐이라 세지 않는다
    const all = [], sim = [];
    for (let i = 20; i + h <= last; i++) {
      const f = c[i + h] / c[i] - 1; all.push(f);
      if (rNow != null && rsi[i] != null && Math.abs(rsi[i] - rNow) <= 10 && (c[i] >= ma20[i]) === above) sim.push(f);
    }
    const use = sim.length >= 15 ? sim : all; if (use.length < 10) return null;
    const s = [...use].sort((a, b) => a - b), q = p => s[Math.min(s.length - 1, Math.floor(p * (s.length - 1)))];
    const up = use.filter(f => f > 0).length / use.length, upAll = all.length ? all.filter(f => f > 0).length / all.length : null;
    return { h, n: use.length, similar: use === sim, rsiNow: rNow, above, up, upAll, med: q(0.5), p10: q(0.1), p90: q(0.9), list: use };
  }
  // 과거 검증: 그날까지 알 수 있던 자료만으로 "비슷한 날 오른 비율"을 내고, h일 뒤 실제로 올랐는지 맞춰 본다(앞을 보지 않음)
  function odWalk(rows, rsi, ma20, h) {
    const c = rows.map(x => x.c), res = [];
    for (let t = 20 + 5 * h; t + h < c.length; t++) { const o = odOdds(rows, rsi, ma20, h, t); if (!o) continue; res.push({ p: o.up, y: c[t + h] > c[t] ? 1 : 0, t }); }
    if (res.length < 30) return null;
    const hit = res.filter(r => (r.p > 0.5) === (r.y === 1)).length / res.length, base = res.filter(r => r.y === 1).length / res.length;
    const strong = res.filter(r => r.p >= 0.6 || r.p <= 0.4), sHit = strong.length ? strong.filter(r => (r.p > 0.5) === (r.y === 1)).length / strong.length : null;
    const brier = res.reduce((s, r) => s + (r.p - r.y) ** 2, 0) / res.length, bBase = res.reduce((s, r) => s + (base - r.y) ** 2, 0) / res.length;
    // 겹치지 않게 h일마다 하나씩만 뽑아 다시 센 적중률 + 95% 윌슨 신뢰구간(표본이 적으면 구간이 넓다)
    const no = res.filter((_, i) => i % h === 0), k = no.filter(r => (r.p > 0.5) === (r.y === 1)).length, m = no.length, z = 1.96;
    const ph = m ? k / m : 0, den = 1 + z * z / m, ctr = (ph + z * z / (2 * m)) / den, half = m ? z * Math.sqrt(ph * (1 - ph) / m + z * z / (4 * m * m)) / den : 0;
    return { n: res.length, hit, base: Math.max(base, 1 - base), sN: strong.length, sHit, brier, bBase, nNo: m, hitNo: ph, ciLo: ctr - half, ciHi: ctr + half, res };
  }
  // ── 과거 검증 더 보기 (2026-12-19 개발 작업, 고정 규칙 7-5~7-8) ──
  // 적중 판정은 odWalk 와 같다: p > 0.5 를 '오를 쪽'으로 보고 h일 뒤 실제 방향과 맞춘다.
  const odHitOf = r => (r.p > 0.5) === (r.y === 1);
  function odRng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  // 블록 부트스트랩: 겹치는 표본을 길이 h 블록째로 다시 뽑아(이웃 날짜끼리 묶인 정도를 살린다) 적중률·브라이어 점수·(브라이어 − 기준선 브라이어)의 95% 구간. 씨앗을 고정해 같은 자료면 늘 같은 값
  function odBoot(res, h, B = 1000, seed = 20261219) {
    const n = res.length, L = Math.max(1, Math.min(h, n)); if (n < 30) return null;
    const rnd = odRng(seed), hits = [], brs = [], dif = [];
    for (let b = 0; b < B; b++) {
      let k = 0, br = 0, yy = 0, cnt = 0; const ys = [];
      while (cnt < n) { const s0 = Math.floor(rnd() * (n - L + 1)); for (let j = 0; j < L && cnt < n; j++, cnt++) { const r = res[s0 + j]; if (odHitOf(r)) k++; br += (r.p - r.y) ** 2; yy += r.y; ys.push(r.y); } }
      const bs = yy / n, bb = ys.reduce((a, y) => a + (bs - y) ** 2, 0) / n;
      hits.push(k / n); brs.push(br / n); dif.push(br / n - bb);
    }
    const q = (a, p) => { const s = a.slice().sort((x, y) => x - y), i = p * (s.length - 1), lo = Math.floor(i), hi = Math.ceil(i); return s[lo] + (s[hi] - s[lo]) * (i - lo); };
    return { B, L, hitLo: q(hits, 0.025), hitHi: q(hits, 0.975), brLo: q(brs, 0.025), brHi: q(brs, 0.975), dLo: q(dif, 0.025), dHi: q(dif, 0.975) };
  }
  // 보정표: '비슷한 날 오른 비율'(예측 확률) 구간별로 실제로 오른 비율. 30개 이상일 때만(7-7). 칸 표본 10개 미만은 표본 부족
  const OD_CAL = [[0, 0.4, "40% 미만"], [0.4, 0.5, "40~50%"], [0.5, 0.6, "50~60%"], [0.6, 1.0001, "60% 이상"]];
  function odCalib(res) {
    if (!res || res.length < 30) return null;
    return OD_CAL.map(([a, z, name]) => { const g = res.filter(r => r.p >= a && r.p < z), n = g.length;
      return { name, n, pMean: n ? g.reduce((s, r) => s + r.p, 0) / n : null, yRate: n ? g.reduce((s, r) => s + r.y, 0) / n : null, few: n < 10 }; });
  }
  // 겹치지 않게 고르기: 날짜 순으로 앞에서부터, 앞서 고른 날과 h일 이상 떨어진 것만
  function odSpaced(g, h) { const out = []; let lastT = -Infinity; g.slice().sort((a, b) => a.t - b.t).forEach(r => { if (r.t - lastT >= h) { out.push(r); lastT = r.t; } }); return out; }
  function odCell(g, h) {
    const n = g.length; if (!n) return { n: 0, few: true };
    const up = g.filter(r => r.y === 1).length / n, no = odSpaced(g, h), kNo = no.filter(odHitOf).length;
    return { n, hit: g.filter(odHitOf).length / n, base: Math.max(up, 1 - up), nNo: no.length, hitNo: no.length ? kNo / no.length : null, few: no.length < 10 };
  }
  // 국면 나누기(앞을 보지 않음): ① 시장 — 그날 SPY(없으면 QQQ, 고정 규칙 7-8) 종가가 그날까지의 200일 평균 위/아래
  //   (2026-12-31 12:10 개발 작업: 예전엔 SPY 자료가 없어 QQQ 만 썼음 → 저장 일봉에 SPY 가 생겨 SPY 우선, 쓴 종목은 reg.mSym)
  // ①-2 시장 흔들림(2026-12-31 12:10 개발 작업, 고정 규칙 7-8) — 그날 시장 종목(SPY/QQQ)의 20일 실현변동성이 그날 이전 날들의 20일 변동성 가운데 값보다 높은지(이전 값 60개 이상일 때만)
  // ② 변동성 — 그 종목의 그날 20일 실현변동성이 그날 이전 날들의 20일 변동성 가운데 값보다 높은지/낮은지(이전 값 60개 이상일 때만)
  // 일봉 rows([{d,c}], 오래된 날이 앞) → {날짜: true(그날 20일 변동성 > 그 이전 날들 20일 변동성 가운데 값) | false}. 이전 값 60개 미만인 날은 넣지 않음. 앞날 자료는 쓰지 않는다
  function odMktVolHi(mr) {
    if (!Array.isArray(mr) || mr.length < 81) return null;
    const out = {}, prev = [];
    for (let i = 20; i < mr.length; i++) {
      let s = 0, s2 = 0, ok = true;
      for (let k = i - 19; k <= i; k++) { if (!(mr[k].c > 0 && mr[k - 1].c > 0)) { ok = false; break; } const l = Math.log(mr[k].c / mr[k - 1].c); s += l; s2 += l * l; }
      if (!ok) continue;
      const m = s / 20, v = Math.sqrt(Math.max(0, (s2 - 20 * m * m) / 19) * 252);
      if (prev.length >= 60) { const q = prev.slice().sort((a, b) => a - b), md = q.length % 2 ? q[(q.length - 1) / 2] : (q[q.length / 2 - 1] + q[q.length / 2]) / 2; out[mr[i].d] = v > md; }
      prev.push(v);
    }
    return Object.keys(out).length ? out : null;
  }
  function odRegime(rows, res, h, mktRows, mSym) {
    if (!res || !res.length) return null;
    const c = rows.map(x => x.c), rv = c.map((_, i) => { if (i < 20) return null; let s = 0, s2 = 0; for (let k = i - 19; k <= i; k++) { const l = Math.log(c[k] / c[k - 1]); s += l; s2 += l * l; } const m = s / 20; return Math.sqrt(Math.max(0, (s2 - 20 * m * m) / 19) * 252); });
    const volHi = t => { const prev = rv.slice(0, t).filter(v => v != null); if (prev.length < 60 || rv[t] == null) return null; const s = prev.sort((a, b) => a - b), md = s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2; return rv[t] > md; };
    let mkt = null;
    if (Array.isArray(mktRows) && mktRows.length > 200) { mkt = {}; let sum = 0; mktRows.forEach((r, i) => { sum += r.c; if (i >= 200) sum -= mktRows[i - 200].c; if (i >= 199) mkt[r.d] = r.c > sum / 200; }); }
    const mv = odMktVolHi(mktRows);
    const tag = res.map(r => { const d = rows[r.t] ? rows[r.t].d : null; return { r, m: mkt && d in mkt ? mkt[d] : null, v: volHi(r.t), mv: mv && d in mv ? mv[d] : null }; });
    const pick = f => tag.filter(f).map(x => x.r);
    return { mSym: mSym || "QQQ", hasMv: !!mv, mvHi: odCell(pick(x => x.mv === true), h), mvLo: odCell(pick(x => x.mv === false), h), mvNa: tag.filter(x => x.mv == null).length,
      hasMkt: !!mkt, mUp: odCell(pick(x => x.m === true), h), mDn: odCell(pick(x => x.m === false), h), mNa: tag.filter(x => x.m == null).length,
      vHi: odCell(pick(x => x.v === true), h), vLo: odCell(pick(x => x.v === false), h), vNa: tag.filter(x => x.v == null).length };
  }
  // ── 앞 구간·뒤 구간 따로 보기 (2026-12-19 개발 작업, 고정 규칙 7-2·7-3·7-5) ──
  // 시험 목록을 날짜 순으로 반 나눈다. 앞 구간은 '결과 확인이 가운데 날(cut) 전에 끝난 것'만(r.t + h ≤ cut) — 앞 구간의 결과 기간이 뒤 구간과 겹치지 않게 사이의 h일은 뺀다.
  // 이 방식의 기준값(RSI ±10 · 비슷한 날 15개)은 고정이라 앞 구간에서 새로 고르는 값은 없다. 대신 '기준선이 고르는 쪽'을 앞 구간에서 정해 뒤 구간에 그대로 써 본다(baseF · bBaseF).
  function odWilson(k, m, z = 1.96) { if (!m) return null; const ph = k / m, den = 1 + z * z / m, ctr = (ph + z * z / (2 * m)) / den, half = z * Math.sqrt(ph * (1 - ph) / m + z * z / (4 * m * m)) / den; return { lo: ctr - half, hi: ctr + half }; }
  function odSeg(g, h) {
    const n = g.length; if (!n) return { n: 0, few: true };
    const up = g.reduce((s, r) => s + r.y, 0) / n, no = odSpaced(g, h), kNo = no.filter(odHitOf).length, wl = no.length >= 10 ? odWilson(kNo, no.length) : null;
    return { n, t0: g[0].t, t1: g[n - 1].t, up, hit: g.filter(odHitOf).length / n, base: Math.max(up, 1 - up), brier: g.reduce((s, r) => s + (r.p - r.y) ** 2, 0) / n, bBase: g.reduce((s, r) => s + (up - r.y) ** 2, 0) / n,
      nNo: no.length, hitNo: no.length ? kNo / no.length : null, ciLo: wl ? wl.lo : null, ciHi: wl ? wl.hi : null, few: n < 20 };
  }
  function odSplit(res, h) {
    if (!res || res.length < 60) return null;
    const s = res.slice().sort((a, b) => a.t - b.t), cut = s[Math.floor(s.length / 2)].t;
    const fr = s.filter(r => r.t + h <= cut), bk = s.filter(r => r.t >= cut), front = odSeg(fr, h), back = odSeg(bk, h);
    if (front.few || back.few) return { cut, gap: s.length - fr.length - bk.length, front, back, verdict: "few" };
    // 뒤 구간의 기준선을 앞 구간에서 정한다: 앞 구간에서 많이 나온 쪽을 뒤 구간 내내 골랐을 때의 적중률, 앞 구간의 오른 비율을 확률로 썼을 때의 브라이어 점수
    const fUp = front.up >= 0.5; back.baseF = bk.filter(r => (r.y === 1) === fUp).length / bk.length; back.bBaseF = bk.reduce((a, r) => a + (front.up - r.y) ** 2, 0) / bk.length; back.fUp = fUp;
    const okF = front.hit > front.base && front.brier < front.bBase, okB = back.hit > back.baseF && back.brier < back.bBaseF;
    return { cut, gap: s.length - fr.length - bk.length, front, back, verdict: okF && okB ? "both" : !okF && !okB ? "none" : okB ? "backOnly" : "frontOnly" };
  }
  // ── 검증 판정 하나로 모으기 (2026-12-19 09:11 개발 작업, 고정 규칙 7-5·7-6·7-2·7-10·8절) ──
  // 예전에는 '브라이어 < 기준선 × 0.98' 하나로 "검증 약함"을 정했다. 이제 세 가지를 모두 통과해야 '기준선보다 나음':
  //  ① 블록 부트스트랩의 (브라이어 − 기준선) 95% 구간 전체가 0보다 작음(boot.dHi < 0)
  //  ② 적중률 95% 구간에 50% 가 들어 있지 않음(동전 던지기와 구별됨)
  //  ③ 앞 구간·뒤 구간 모두 기준선보다 나음(sp.verdict === "both")
  // 하나라도 계산할 수 없으면(표본 부족) '판단 불가'가 아니라 "검증 약함 · 표본 부족"으로 둔다(나음이라고 말하지 않는다).
  // 결과: null(w 없음) 또는 {ok, tag, why:[이유 문자열], checks:{boot, coin, split}} — checks 의 값은 true(통과)·false(못 넘음)·null(계산 못 함)
  function odGrade(w, boot, sp) {
    if (!w) return null;
    const cB = boot ? boot.dHi < 0 : null, cC = boot ? !(boot.hitLo <= 0.5 && boot.hitHi >= 0.5) : null, cS = sp && sp.verdict !== "few" ? sp.verdict === "both" : null;
    const why = [];
    if (cB === false) why.push("브라이어가 기준선보다 낫다고 말할 수 없음");
    if (cC === false) why.push("적중률 구간에 50% 포함");
    if (cS === false) why.push(sp.verdict === "frontOnly" ? "뒤 구간에서 이어지지 않음" : sp.verdict === "backOnly" ? "앞 구간에서 기준선 못 넘음" : "앞·뒤 구간 모두 기준선 못 넘음");
    if (cB === null) why.push("부트스트랩 표본 부족");
    if (cS === null) why.push("앞·뒤 구간 나눌 표본 부족");
    const ok = cB === true && cC === true && cS === true;
    return { ok, tag: ok ? "검증에서 기준선보다 나음" : "검증 약함", why, checks: { boot: cB, coin: cC, split: cS } };
  }
  function odHist(list, bins = 20)   /* 짝수 — 0% 가 칸 경계가 되어 오른 날·내린 날이 한 기둥에 섞이지 않는다 */ {
    const s = [...list].sort((a, b) => a - b), lo = s[Math.floor(0.02 * (s.length - 1))], hi = s[Math.ceil(0.98 * (s.length - 1))];
    const m = Math.max(Math.abs(lo), Math.abs(hi)) || 0.01, w = 2 * m / bins, cnt = new Array(bins).fill(0);
    for (const f of list) cnt[Math.max(0, Math.min(bins - 1, Math.floor((f + m) / w)))]++;
    return { m, w, cnt };
  }
  // ③ 옵션 시장이 본 확률: 콜옵션마다 붙은 내재변동성(IV)으로 "만기 날 그 가격 위에 있을 확률" N(d2) 를 구한다(위험중립 확률 — 실제 확률과 다를 수 있다).
  function odN(x) { const t = 1 / (1 + 0.2316419 * Math.abs(x)), d = 0.3989423 * Math.exp(-x * x / 2), p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return x >= 0 ? 1 - p : p; }
  // ── 옵션 확률 계산 방법 견주기 (고정 규칙 6절, 2026-12-19 개발 작업) ──
  // 콜 가격(블랙-숄즈, 배당 0)과 그 가격에서 거꾸로 구한 IV(이분법). 가격이 이론 범위(내재가치 초과 ~ 주가 미만) 밖이면 null
  function odBsC(S, K, T, r, sig) { const sq = sig * Math.sqrt(T), d1 = (Math.log(S / K) + (r + sig * sig / 2) * T) / sq; return S * odN(d1) - K * Math.exp(-r * T) * odN(d1 - sq); }
  function odIvC(price, S, K, T, r) {
    if (!(price > 0) || !(S > 0) || !(K > 0) || !(T > 0)) return null;
    if (!(price > Math.max(0, S - K * Math.exp(-r * T)) + 1e-9) || !(price < S)) return null;
    let lo = 0.001, hi = 8; if (odBsC(S, K, T, r, hi) < price) return null;
    for (let i = 0; i < 70; i++) { const m = (lo + hi) / 2; if (odBsC(S, K, T, r, m) > price) hi = m; else lo = m; }
    return (lo + hi) / 2;
  }
  // ② 디지털(콜 가격 차이): 행사가 2칸 떨어진 쌍(K1 = i−1번째, K2 = i+1번째)으로 e^{rT}·(C(K1) − C(K2)) ÷ (K2 − K1) = 그 구간 가운데 가격 위에 있을 위험중립 확률(근사).
  //    바로 이웃한 쌍은 호가 잡음에 들쭉날쭉해서 쓰지 않는다(규칙 6-2 ②). 호가 범위(규칙 6-2 ③): 아래 = C_bid(K1) − C_ask(K2), 위 = C_ask(K1) − C_bid(K2). 0~1 로 자른다.
  //    breaks = 지금 가격 ±10% 안에서 이웃 쌍으로 계산했을 때 확률이 행사가가 오를수록 내려가지 않고 tol(2%p) 넘게 다시 오른 곳의 수(호가 잡음의 크기). stale = 호가 시각이 기준 시각과 30분 넘게 달라 뺀 계약 수.
  function odDig2(raw, S, T, r, refMs, tol = 0.02) {
    const all = (raw || []).filter(x => x && x.K > 0 && x.bid > 0 && x.ask >= x.bid).slice().sort((a, b) => a.K - b.K);
    const rows = all.filter(x => !(refMs > 0 && x.t > 0 && Math.abs(refMs - x.t) > 30 * 60000)), stale = all.length - rows.length, g = Math.exp(r * T), cl = v => Math.max(0, Math.min(1, v));
    const out = { p: null, lo: null, hi: null, k1: null, k2: null, pts: [], breaks: 0, stale, n: rows.length, why: "" };
    if (!(S > 0) || !(T > 0)) { out.why = "기준가 없음"; return out; }
    if (rows.length < 3) { out.why = stale > 0 && all.length >= 3 ? "호가가 기준가 시각과 30분 넘게 차이 남(장 밖 시간)" : "쓸 수 있는 행사가가 3개 미만"; return out; }
    const mid = x => (x.bid + x.ask) / 2;
    let prev = null; for (let i = 0; i + 1 < rows.length; i++) { const dk = rows[i + 1].K - rows[i].K; if (!(dk > 0)) continue; const d = g * (mid(rows[i]) - mid(rows[i + 1])) / dk; if (rows[i].K < S * 0.9 || rows[i + 1].K > S * 1.1) { prev = null; continue; } if (d < -tol || d > 1 + tol || (prev != null && d > prev + tol)) out.breaks++; prev = d; }
    for (let i = 1; i + 1 < rows.length; i++) { const a = rows[i - 1], b = rows[i + 1], dk = b.K - a.K; if (!(dk > 0)) continue;
      out.pts.push({ K: (a.K + b.K) / 2, k1: a.K, k2: b.K, p: cl(g * (mid(a) - mid(b)) / dk), lo: cl(g * (a.bid - b.ask) / dk), hi: cl(g * (a.ask - b.bid) / dk) }); }
    const P = out.pts; let j = -1; for (let i = 1; i < P.length; i++) if (P[i - 1].K <= S && P[i].K >= S) { j = i; break; }
    if (j < 0) { out.why = "지금 가격을 사이에 둔 행사가 쌍이 없음"; return out; }
    const a = P[j - 1], b = P[j], w = (S - a.K) / ((b.K - a.K) || 1), mix = k => a[k] + w * (b[k] - a[k]);
    out.p = mix("p"); out.lo = mix("lo"); out.hi = mix("hi"); out.k1 = Math.min(a.k1, b.k1); out.k2 = Math.max(a.k2, b.k2);
    return out;
  }
  // ②′ 다듬기(2026-12-19 09:50 개발 작업, 규칙 6-2 ②의 "콜 중간가를 행사가에 대해 단조·볼록하게 다듬은 뒤의 값").
  // odConvex(K, y, D): 행사가 K(오름차순, 서로 다름)와 값 y 를 받아, 아래 모양을 지키면서 y 와의 제곱 차이 합이 가장 작은 값 c 를 돌려준다(가중치 없음).
  //   ① 볼록: 이웃 기울기 s_i = (c_{i+1} − c_i) ÷ (K_{i+1} − K_i) 가 행사가가 오를수록 줄지 않는다  ② 단조: 마지막 기울기 ≤ 0  ③ 첫 기울기 ≥ −D (D = e^{−rT}, 확률이 100% 를 넘지 않게)  ④ 마지막 값 ≥ 0
  //   푸는 법: 힐드레스(Hildreth) 반복 — 조건을 하나씩 돌며 어긴 만큼만 그 조건의 수직 방향으로 옮기고(이미 옮긴 양은 기억해 되돌릴 수 있게) 더 안 움직일 때까지 되풀이. 조건이 모두 직선(반평면)이라 최소제곱 해로 모인다.
  //   돌려주는 값: { c, it(돈 횟수), ok(끝까지 모였는지), viol(남은 어김의 최댓값 — 기울기 단위) } 또는 null(3개 미만·행사가 순서 틀림)
  //   w(2026-12-19 10:11 개발 작업, 선택): 계약마다 가중치 배열(양수). 주면 Σ w_i·(c_i − y_i)² 를 가장 작게 한다 — z_i = √w_i·c_i 로 바꿔 같은 반복을 돌리고 되돌린다(조건 계수 a_k → a_k ÷ √w_k). 없으면 예전과 똑같다.
  function odConvex(K, y, D = 1, maxIt = 20000, eps = 1e-10, w = null) {
    const n = K ? K.length : 0; if (n < 3 || !y || y.length !== n) return null;
    for (let i = 0; i + 1 < n; i++) if (!(K[i + 1] > K[i])) return null;
    if (w != null && (!Array.isArray(w) || w.length !== n || !w.every(v => v > 0 && isFinite(v)))) return null;
    const sw = w ? w.map(Math.sqrt) : null;
    const h = i => K[i + 1] - K[i], cons = [{ ix: [0, 1], a: [1, -1], b: D * h(0) }];
    for (let i = 1; i < n - 1; i++) cons.push({ ix: [i - 1, i, i + 1], a: [-1 / h(i - 1), 1 / h(i - 1) + 1 / h(i), -1 / h(i)], b: 0 });
    cons.push({ ix: [n - 2, n - 1], a: [-1, 1], b: 0 }, { ix: [n - 1], a: [-1], b: 0 });
    if (sw) cons.forEach(q => { q.a = q.a.map((v, k) => v / sw[q.ix[k]]); });
    cons.forEach(q => { q.nn = q.a.reduce((t, v) => t + v * v, 0); q.lam = 0; });
    const c = sw ? y.map((v, i) => v * sw[i]) : y.slice(); let it = 0, ok = false;
    for (; it < maxIt; it++) {
      let mv = 0;
      for (const q of cons) { let v = -q.b; for (let k = 0; k < q.ix.length; k++) v += q.a[k] * c[q.ix[k]];
        const nl = Math.max(0, q.lam + v / q.nn), d = nl - q.lam; if (d !== 0) { for (let k = 0; k < q.ix.length; k++) c[q.ix[k]] -= d * q.a[k]; q.lam = nl; mv = Math.max(mv, Math.abs(d) * Math.sqrt(q.nn)); } }
      if (mv < eps) { ok = true; it++; break; }
    }
    if (sw) for (let i = 0; i < n; i++) c[i] /= sw[i];
    let viol = 0; for (let i = 0; i + 1 < n; i++) { const s = (c[i + 1] - c[i]) / h(i); if (i === 0) viol = Math.max(viol, -D - s); if (i === n - 2) viol = Math.max(viol, s); if (i > 0) viol = Math.max(viol, (c[i] - c[i - 1]) / h(i - 1) - s); }
    return { c, it, ok, viol: Math.max(0, viol) };
  }
  // odSmooth: 콜 계약 [{K,bid,ask,t}] 중 지금 가격 ±band(25%) 안의 중간가를 odConvex 로 다듬고, 다듬은 값의 이웃 쌍으로 디지털 확률 e^{rT}·(c_i − c_{i+1}) ÷ (K_{i+1} − K_i) 을 구한다.
  //   다듬은 뒤에는 이웃 쌍 확률이 행사가가 오를수록 절대 오르지 않으므로(볼록) 2칸 쌍이 아니라 이웃 쌍을 쓴다. 지금 가격 S 의 값은 S 를 사이에 둔 두 쌍(가운데 행사가 기준)을 직선으로 이은 값.
  //   돌려주는 값: { p, pts:[{K,p}](다듬은 뒤), rawPts:[{K,p}](다듬기 전 이웃 쌍 — 그림용, 0~1 로 자르지 않음), n, moved(가장 크게 고친 금액)·movedK(그 행사가), rms, outQ(고친 값이 매수~매도 호가 밖으로 0.005 넘게 나간 계약 수), stale, ok, why }
  //   거름은 odDig2 와 같다(bid > 0 · ask ≥ bid · 호가 시각이 기준 시각과 30분 넘게 다르면 뺌). 5개 미만이면 계산하지 않는다(규칙 6-6).
  //   weighted(2026-12-19 10:11 개발 작업, 선택): true 면 호가 폭이 넓은 계약일수록 덜 믿고 더 많이 고치게 가중치 w = 1 ÷ max(매도 − 매수, 0.01달러)² (평균 1로 맞춤)를 준다.
  //     호가 폭이 좁은 계약(지금 가격 근처)은 거의 그대로 두고, 폭이 넓은 깊은 내가격·외가격 계약을 주로 고친다. 결과에 wt: true 가 붙는다. 가중치 식은 이번에 정한 값(검증 안 됨).
  function odSmooth(raw, S, T, r, refMs, band = 0.25, weighted = false) {
    const all = (raw || []).filter(x => x && x.K > 0 && x.bid > 0 && x.ask >= x.bid).slice().sort((a, b) => a.K - b.K).filter((x, i, v) => i === 0 || x.K > v[i - 1].K);
    const live = all.filter(x => !(refMs > 0 && x.t > 0 && Math.abs(refMs - x.t) > 30 * 60000)), stale = all.length - live.length;
    const out = { p: null, pts: [], rawPts: [], n: 0, moved: null, movedK: null, rms: null, outQ: 0, stale, ok: false, why: "", wt: !!weighted };
    if (!(S > 0) || !(T > 0)) { out.why = "기준가 없음"; return out; }
    const rows = live.filter(x => x.K >= S * (1 - band) && x.K <= S * (1 + band)); out.n = rows.length;
    if (rows.length < 5) { out.why = stale > 0 && all.length >= 5 ? "호가가 기준가 시각과 30분 넘게 차이 남(장 밖 시간)" : "지금 가격 ±" + Math.round(band * 100) + "% 안에 쓸 수 있는 행사가가 5개 미만"; return out; }
    const K = rows.map(x => x.K), y = rows.map(x => (x.bid + x.ask) / 2), g = Math.exp(r * T);
    let wv = null; if (weighted) { wv = rows.map(x => 1 / Math.pow(Math.max(x.ask - x.bid, 0.01), 2)); const m = wv.reduce((a, v) => a + v, 0) / wv.length; wv = wv.map(v => v / m); }
    const fit = odConvex(K, y, 1 / g, 20000, 1e-10, wv);
    if (!fit) { out.why = "다듬기 계산을 할 수 없음"; return out; }
    out.ok = fit.ok; let ss = 0; out.moved = 0; out.movedK = K[0];
    fit.c.forEach((v, i) => { const d = Math.abs(v - y[i]); ss += d * d; if (d > out.moved) { out.moved = d; out.movedK = K[i]; } if (v < rows[i].bid - 0.005 || v > rows[i].ask + 0.005) out.outQ++; });
    out.rms = Math.sqrt(ss / K.length);
    for (let i = 0; i + 1 < K.length; i++) { const dk = K[i + 1] - K[i], km = (K[i] + K[i + 1]) / 2; out.pts.push({ K: km, p: Math.max(0, Math.min(1, g * (fit.c[i] - fit.c[i + 1]) / dk)) }); out.rawPts.push({ K: km, p: g * (y[i] - y[i + 1]) / dk }); }
    const P = out.pts; let j = -1; for (let i = 1; i < P.length; i++) if (P[i - 1].K <= S && P[i].K >= S) { j = i; break; }
    if (j < 0) { out.why = "지금 가격을 사이에 둔 행사가 쌍이 없음"; return out; }
    const a = P[j - 1], b = P[j]; out.p = a.p + (S - a.K) / ((b.K - a.K) || 1) * (b.p - a.p);
    if (!fit.ok) out.why = "다듬기가 끝까지 모이지 않음(값은 참고만)";
    return out;
  }
  // ①′ 스큐 반영 N(d2): K = S 에서 N(d2) − e^{rT}·vega·dIV/dK (규칙 6-2 ①). slope = 가운데 행사가 양옆 계약의 IV 기울기(행사가 1달러당). vega = S·√T·φ(d1)
  function odSkewUp(S, T, r, iv, slope) {
    if (!(S > 0) || !(T > 0) || !(iv > 0) || slope == null || !isFinite(slope)) return null;
    const sq = iv * Math.sqrt(T), d1 = (r + iv * iv / 2) * T / sq, vega = S * Math.sqrt(T) * Math.exp(-d1 * d1 / 2) / Math.sqrt(2 * Math.PI);
    return Math.max(0, Math.min(1, odN(d1 - sq) - Math.exp(r * T) * vega * slope));
  }
  // IV 기울기: 지금 가격 ±10% 안 계약들의 IV 를 행사가에 대해 최소제곱 직선으로 맞춘 기울기(4개 이상일 때). 양옆 두 계약만 쓰면 호가 잡음에 크게 흔들린다
  function odSlope(raw, S, band = 0.1) {
    const v = (raw || []).filter(x => x && x.iv > 0 && x.K >= S * (1 - band) && x.K <= S * (1 + band)); if (v.length < 4) return null;
    const mk = v.reduce((a, x) => a + x.K, 0) / v.length, mi = v.reduce((a, x) => a + x.iv, 0) / v.length, sxx = v.reduce((a, x) => a + (x.K - mk) ** 2, 0);
    return sxx > 0 ? v.reduce((a, x) => a + (x.K - mk) * (x.iv - mi), 0) / sxx : null;
  }
  // 규칙 6-3: ①(가운데 IV 하나)과 ②(콜 가격 차이)의 차이가 ②의 호가 범위 안이면 "구분 불가", 밖인데 스큐 반영값 ①′ 이 범위 안이면 "스큐 영향", 둘 다 아니면 "판단 보류". 10%p 넘게 다르면 warn
  function odVerdict(flat, skew, dg) {
    if (flat == null || !dg || dg.p == null) return null;
    const diff = dg.p - flat, inR = v => v != null && v >= dg.lo - 1e-9 && v <= dg.hi + 1e-9;
    return { diff, warn: Math.abs(diff) > 0.1, kind: inR(flat) ? "noise" : inR(skew) ? "skew" : "unknown" };
  }
  function odOpt(snaps, S, nowMs, r = 0.04, refMs = 0) {
    const by = {};
    for (const [occ, v] of Object.entries(snaps || {})) {
      const m = /^[A-Z.]+(\d{2})(\d{2})(\d{2})([CP])(\d{8})$/.exec(occ); if (!m || m[4] !== "C") continue;
      const iv = +(v && v.impliedVolatility), q = v && v.latestQuote || {}, bid = +q.bp || 0, ask = +q.ap || 0, mid = (bid + ask) / 2;
      const exp = "20" + m[1] + "-" + m[2] + "-" + m[3], K = +m[5] / 1000; (by[exp] = by[exp] || []).push({ K, iv, bid, ask, mid, t: Date.parse(q.t || "") || 0 });
    }
    // 호가 거름: 매수호가가 0 이거나 호가 차이가 중간값의 60% 를 넘는 계약은 뺀다(유동성이 얇아 IV·가격이 튀는 것)
    let dropped = 0;
    for (const e of Object.keys(by)) { const keep = by[e].filter(x => x.iv > 0.01 && x.iv < 5 && x.bid > 0 && x.ask > x.bid && (x.ask - x.bid) / x.mid <= 0.6); dropped += by[e].length - keep.length; by[e] = keep; }
    const pick = Object.keys(by).map(e => ({ e, n: by[e].length, d: (Date.parse(e + "T21:00:00Z") - nowMs) / 86400000 })).filter(x => x.n >= 5 && x.d > 5)
      .sort((a, b) => Math.abs(a.d - 30) - Math.abs(b.d - 30) || b.n - a.n)[0];
    if (!pick || !(S > 0)) return null;
    const T = pick.d / 365, raw = by[pick.e].sort((a, b) => a.K - b.K), pts = raw.map(({ K, iv }) => ({ K, iv, p: odN((Math.log(S / K) + (r - iv * iv / 2) * T) / (iv * Math.sqrt(T))) }));
    // 다른 계산법(콜 가격 기울기): 이웃 행사가 콜 중간가 차이 ÷ 행사가 차이 × e^{rT} ≈ 그 사이 가격 위에 있을 확률. 스큐(꼬리 위험)가 반영된다
    const dg = []; for (let i = 0; i + 1 < raw.length; i++) { const a = raw[i], b = raw[i + 1], dk = b.K - a.K; if (dk > 0) dg.push({ K: (a.K + b.K) / 2, p: Math.max(0, Math.min(1, Math.exp(r * T) * (a.mid - b.mid) / dk)) }); }
    for (let i = 1; i < dg.length; i++) dg[i].p = Math.min(dg[i].p, dg[i - 1].p);
    let upDg = null; for (let i = 1; i < dg.length; i++) if (dg[i - 1].K <= S && dg[i].K >= S) { const a = dg[i - 1], b = dg[i]; upDg = a.p + (S - a.K) / ((b.K - a.K) || 1) * (b.p - a.p); break; }
    for (let i = 1; i < pts.length; i++) pts[i].p = Math.min(pts[i].p, pts[i - 1].p);
    const at = q => { for (let i = 1; i < pts.length; i++) if (pts[i - 1].p >= q && pts[i].p < q) { const a = pts[i - 1], b = pts[i]; return a.K + (a.p - q) / ((a.p - b.p) || 1) * (b.K - a.K); } return null; };
    const atm = pts.reduce((b, x) => (Math.abs(x.K - S) < Math.abs(b.K - S) ? x : b), pts[0]);
    const ln = z => S * Math.exp((r - atm.iv * atm.iv / 2) * T + z * atm.iv * Math.sqrt(T));   // 행사가 범위를 벗어나면 가운데 IV 로 늘려 잡는다(추정 표시)
    const lo = at(0.9), hi = at(0.1);
    // 규칙 6절: 2칸 쌍 디지털·호가 범위, 가운데 계약의 매수·매도 호가에서 역산한 IV 로 본 N(d2) 범위, IV 기울기(스큐) 반영값, 판정
    const dg2 = odDig2(raw, S, T, r, refMs), ai = raw.findIndex(x => x.K === atm.K), an = raw[ai], nd = sig => sig > 0 ? odN((r - sig * sig / 2) * T / (sig * Math.sqrt(T))) : null;
    const ivB = an ? odIvC(an.bid, S, an.K, T, r) : null, ivA = an ? odIvC(an.ask, S, an.K, T, r) : null, upB = nd(ivB), upA = nd(ivA);
    const slope2 = ai > 0 && ai + 1 < raw.length ? (raw[ai + 1].iv - raw[ai - 1].iv) / (raw[ai + 1].K - raw[ai - 1].K) : null, slopeFit = odSlope(raw, S), slope = slopeFit != null ? slopeFit : slope2;
    const upFlat = pts.length ? nd(atm.iv) : null, upSkew = odSkewUp(S, T, r, atm.iv, slope);
    const cmp = { dg: dg2, upLo: upB != null && upA != null ? Math.min(upB, upA) : null, upHi: upB != null && upA != null ? Math.max(upB, upA) : null, ivBid: ivB, ivAsk: ivA, slope, slope2, slopeFit: slopeFit != null, upSkew, verdict: odVerdict(upFlat, upSkew, dg2), atmK: atm.K, sm: odSmooth(raw, S, T, r, refMs), smw: odSmooth(raw, S, T, r, refMs, 0.25, true) };
    return { exp: pick.e, days: Math.round(pick.d), S, pts, med: at(0.5) ?? ln(0), hi80: hi ?? ln(1.2816), lo80: lo ?? ln(-1.2816), est: lo == null || hi == null, upDg, cmp, dropped, iv: atm.iv, up: pts.length ? odN((r - atm.iv * atm.iv / 2) * T / (atm.iv * Math.sqrt(T))) : null };
  }
  // ── 꼬리 확률(2026-12-19 개발 작업, 고정 규칙 6절): 만기 때 지금 가격보다 크게(±10%·±20%) 벗어나 있을 위험중립 확률 ──
  // 규칙 6-5 에 따라 아래쪽은 OTM 풋(행사가 ≤ 지금 가격), 위쪽은 OTM 콜(행사가 ≥ 지금 가격)만 쓴다.
  // odDigAt: 한 종류(풋 또는 콜) 계약 [{K,bid,ask}] 에서 2칸 떨어진 쌍으로 가격 L 의 디지털 확률을 구한다.
  //   풋: e^{rT}·(P(K2) − P(K1)) ÷ (K2 − K1) = 만기 때 그 구간 가운데 가격 "아래"에 있을 확률. 호가 범위: 아래 = P_bid(K2) − P_ask(K1), 위 = P_ask(K2) − P_bid(K1)
  //   콜: e^{rT}·(C(K1) − C(K2)) ÷ (K2 − K1) = 그 가격 "위"에 있을 확률(odDig2 와 같은 식). 0~1 로 자른다. L 을 사이에 둔 두 점을 직선으로 잇는다.
  function odDigAt(rows, L, T, r, isPut) {
    const out = { p: null, lo: null, hi: null, k1: null, k2: null, n: 0, why: "" }, g = Math.exp(r * T), cl = v => Math.max(0, Math.min(1, v)), mid = x => (x.bid + x.ask) / 2;
    const v = (rows || []).filter(x => x && x.K > 0 && x.bid > 0 && x.ask >= x.bid).slice().sort((a, b) => a.K - b.K); out.n = v.length;
    if (!(L > 0) || !(T > 0)) { out.why = "기준가 없음"; return out; }
    if (v.length < 5) { out.why = "거른 뒤 계약이 5개 미만"; return out; }
    const P = []; for (let i = 1; i + 1 < v.length; i++) { const a = v[i - 1], b = v[i + 1], dk = b.K - a.K; if (!(dk > 0)) continue;
      P.push(isPut ? { K: (a.K + b.K) / 2, k1: a.K, k2: b.K, p: cl(g * (mid(b) - mid(a)) / dk), lo: cl(g * (b.bid - a.ask) / dk), hi: cl(g * (b.ask - a.bid) / dk) }
                   : { K: (a.K + b.K) / 2, k1: a.K, k2: b.K, p: cl(g * (mid(a) - mid(b)) / dk), lo: cl(g * (a.bid - b.ask) / dk), hi: cl(g * (a.ask - b.bid) / dk) }); }
    let j = -1; for (let i = 1; i < P.length; i++) if (P[i - 1].K <= L && P[i].K >= L) { j = i; break; }
    if (j < 0) { out.why = "그 가격을 사이에 둔 행사가 쌍이 없음"; return out; }
    const a = P[j - 1], b = P[j], k1 = Math.min(a.k1, b.k1), k2 = Math.max(a.k2, b.k2);
    if ((k2 - k1) / L > 0.12) { out.why = "그 가격 근처 행사가 간격이 넓음"; return out; }
    const w = (L - a.K) / ((b.K - a.K) || 1), mix = k => a[k] + w * (b[k] - a[k]);
    out.p = mix("p"); out.lo = mix("lo"); out.hi = mix("hi"); out.k1 = k1; out.k2 = k2;
    return out;
  }
  // odSmTail(2026-12-19 11:10 개발 작업, 규칙 6-2 ②의 "다듬은 뒤의 값"을 꼬리 확률에도): 한 종류(풋 또는 콜) 계약의 중간가를 odConvex 로 다듬은 뒤 이웃 쌍으로 가격 L 의 디지털 확률을 구한다.
  //   콜은 ②′ 와 같다(행사가가 오를수록 싸지고 볼록). 풋은 행사가가 오를수록 비싸지고 볼록하며 기울기 ≤ e^{−rT} 이므로, 행사가에 −1 을 곱해 뒤집으면 콜과 같은 모양이 되어 같은 odConvex 를 그대로 쓴다.
  //   p = 풋이면 만기 때 L "아래", 콜이면 L "위"에 있을 확률. 이웃 쌍 확률을 L 을 사이에 둔 두 점으로 직선으로 잇는다(그 두 쌍의 바깥 행사가 간격이 L 의 12% 넘으면 계산하지 않음 — odDigAt 과 같은 기준).
  //   반복 한도는 20만 바퀴(호가 폭이 아주 좁은 먼 외가격 콜이 섞이면 가중 풀이가 10만 바퀴 넘게 걸림 — 12-19 MU 콜 47개 실측 105,311바퀴·51ms).
  //   weighted: true 면 ②″ 와 같은 가중치 1 ÷ max(매도 − 매수, 0.01)² (평균 1로 맞춤). 돌려주는 값: { p, n, moved, movedK, outQ, ok, why, wt, k1, k2 }
  function odSmTail(rows, L, T, r, isPut, weighted = false) {
    const out = { p: null, n: 0, moved: null, movedK: null, outQ: 0, ok: false, why: "", wt: !!weighted, k1: null, k2: null }, mid = x => (x.bid + x.ask) / 2;
    const v = (rows || []).filter(x => x && x.K > 0 && x.bid > 0 && x.ask >= x.bid).slice().sort((a, b) => a.K - b.K).filter((x, i, a) => i === 0 || x.K > a[i - 1].K); out.n = v.length;
    if (!(L > 0) || !(T > 0)) { out.why = "기준가 없음"; return out; }
    if (v.length < 5) { out.why = "거른 뒤 계약이 5개 미만"; return out; }
    const seq = isPut ? v.slice().reverse() : v, X = seq.map(x => isPut ? -x.K : x.K), y = seq.map(mid), g = Math.exp(r * T);
    let wv = null; if (weighted) { wv = seq.map(x => 1 / Math.pow(Math.max(x.ask - x.bid, 0.01), 2)); const m = wv.reduce((a, w) => a + w, 0) / wv.length; wv = wv.map(w => w / m); }
    const fit = odConvex(X, y, 1 / g, 200000, 1e-10, wv); if (!fit) { out.why = "다듬기 계산을 할 수 없음"; return out; }
    out.ok = fit.ok; out.moved = 0; out.movedK = seq[0].K;
    fit.c.forEach((c, i) => { const d = Math.abs(c - y[i]); if (d > out.moved) { out.moved = d; out.movedK = seq[i].K; } if (c < seq[i].bid - 0.005 || c > seq[i].ask + 0.005) out.outQ++; });
    const P = []; for (let i = 0; i + 1 < seq.length; i++) { const a = seq[i], b = seq[i + 1]; P.push({ K: (a.K + b.K) / 2, lo: Math.min(a.K, b.K), hi: Math.max(a.K, b.K), p: Math.max(0, Math.min(1, g * (fit.c[i] - fit.c[i + 1]) / (X[i + 1] - X[i]))) }); }
    P.sort((a, b) => a.K - b.K);
    let j = -1; for (let i = 1; i < P.length; i++) if (P[i - 1].K <= L && P[i].K >= L) { j = i; break; }
    if (j < 0) { out.why = "그 가격을 사이에 둔 행사가 쌍이 없음"; return out; }
    const a = P[j - 1], b = P[j]; out.k1 = Math.min(a.lo, b.lo); out.k2 = Math.max(a.hi, b.hi);
    if ((out.k2 - out.k1) / L > 0.12) { out.why = "그 가격 근처 행사가 간격이 넓음"; return out; }
    out.p = a.p + (L - a.K) / ((b.K - a.K) || 1) * (b.p - a.p);
    if (!fit.ok) out.why = "다듬기가 끝까지 모이지 않음(값은 참고만)";
    return out;
  }
  // odTail: 옵션 스냅샷(풋·콜 섞여 있어도 됨)에서 만기 exp 의 꼬리 확률. 수준마다 세 값을 구한다(규칙 6-1·6-2·6-3).
  //   flat = 가운데 IV(atmIv) 하나로 본 로그정규 확률(평평한 곡선) / skew = 그 행사가의 IV 와 IV 기울기를 반영한 값(N(d2) ∓ e^{rT}·vega·dIV/dK) / dg = 풋·콜 가격 차이(odDigAt)와 호가 범위
  //   p 는 아래쪽이면 "그 가격 아래", 위쪽이면 "그 가격 위"에 있을 확률. verdict 는 odVerdict 그대로(구분 불가·스큐 영향·판단 보류).
  //   IV 는 받은 값이 없으면 중간가에서 거꾸로 구한다(풋은 풋-콜 패리티로 콜 값으로 바꿔서 — 미국형 조기행사 값은 반영하지 않음).
  function odTail(snaps, S, nowMs, r = 0.04, refMs = 0, exp, atmIv, fs = [-0.2, -0.1, 0.1, 0.2]) {
    if (!(S > 0) || !exp) return null;
    const days = (Date.parse(exp + "T21:00:00Z") - nowMs) / 86400000, T = days / 365; if (!(T > 0)) return null;
    const code = exp.slice(2).replace(/-/g, ""), side = { P: [], C: [] }, cut = { P: 0, C: 0 }, g = Math.exp(r * T), sT = Math.sqrt(T);
    for (const [occ, v] of Object.entries(snaps || {})) {
      const m = /^[A-Z.]+(\d{6})([CP])(\d{8})$/.exec(occ); if (!m || m[1] !== code) continue;
      const K = +m[3] / 1000, q = v && v.latestQuote || {}, bid = +q.bp || 0, ask = +q.ap || 0, mid = (bid + ask) / 2, t = Date.parse(q.t || "") || 0;
      if (m[2] === "P" ? K > S : K < S) continue;   // OTM 만
      if (!(bid > 0 && ask > bid && (ask - bid) / mid <= 0.6) || (refMs > 0 && t > 0 && Math.abs(refMs - t) > 30 * 60000)) { cut[m[2]]++; continue; }
      let iv = +(v && v.impliedVolatility); if (!(iv > 0.01 && iv < 5)) iv = odIvC(m[2] === "P" ? mid + S - K * Math.exp(-r * T) : mid, S, K, T, r) || 0;
      side[m[2]].push({ K, bid, ask, mid, iv, t });
    }
    side.P.sort((a, b) => a.K - b.K); side.C.sort((a, b) => a.K - b.K);
    const levels = fs.map(f => {
      const L = S * (1 + f), put = f < 0, rows = side[put ? "P" : "C"], dg = odDigAt(rows, L, T, r, put);
      const above = sig => sig > 0 ? odN((Math.log(S / L) + (r - sig * sig / 2) * T) / (sig * sT)) : null, a0 = above(atmIv), flat = a0 == null ? null : put ? 1 - a0 : a0;
      const wiv = rows.filter(x => x.iv > 0); let ivK = null;
      for (let i = 1; i < wiv.length; i++) if (wiv[i - 1].K <= L && wiv[i].K >= L) { const a = wiv[i - 1], b = wiv[i]; ivK = a.iv + (L - a.K) / ((b.K - a.K) || 1) * (b.iv - a.iv); break; }
      const slope = odSlope(rows, L, 0.1); let skew = null;
      if (ivK > 0 && slope != null && isFinite(slope)) { const sq = ivK * sT, d1 = (Math.log(S / L) + (r + ivK * ivK / 2) * T) / sq, vega = S * sT * Math.exp(-d1 * d1 / 2) / Math.sqrt(2 * Math.PI), up = odN(d1 - sq) - g * vega * slope; skew = Math.max(0, Math.min(1, put ? 1 - up : up)); }
      return { f, L, side: put ? "put" : "call", flat, ivK, slope, skew, dg, verdict: odVerdict(flat, skew, dg), sm: odSmTail(rows, L, T, r, put), smw: odSmTail(rows, L, T, r, put, true) };
    });
    return { exp, days: Math.round(days), T, S, atmIv: atmIv > 0 ? atmIv : null, nPut: side.P.length, nCall: side.C.length, cutPut: cut.P, cutCall: cut.C, levels };
  }
  // ── 만기별 IV 곡선(2026-12-19 06:10 개발 작업, 고정 규칙 6절) ──
  // odTerm: 콜 스냅샷(여러 만기)에서 만기마다 "지금 가격에서의 IV"를 구한다. 지금 가격 바로 아래·위 행사가 두 계약의 IV 를 직선으로 이어 S 자리 값을 읽는다.
  //   거름은 odOpt 와 같다(매수호가 > 0, 호가 차이 ≤ 중간값 60%, IV 1%~500%, 호가 시각이 refMs 와 30분 넘게 차이 나면 뺌). 받은 IV 가 없으면 중간가에서 거꾸로 구한다.
  //   ivLo·ivHi = 그 두 계약의 매수·매도 호가에서 거꾸로 구한 IV 로 같은 계산(호가 범위 — 통계적 신뢰구간 아님).
  //   만기 5일 이하·지금 가격 ±band 안 계약 3개 미만·양옆 행사가 없음 → skipped 에 사유. shape: 가장 가까운 만기와 가장 먼 만기 IV 차이가 2%p 넘으면 "up"(먼 만기가 높음)/"down"(가까운 만기가 높음), 아니면 "flat".
  //   bumps: 양옆 만기보다 IV 가 3%p 넘게 높은 만기(큰 일정이 그 만기 안에 들어 있을 때 흔히 생긴다 — 이유를 단정하지는 않는다).
  function odTerm(snaps, S, nowMs, r = 0.04, refMs = 0, band = 0.1) {
    if (!(S > 0)) return null;
    const by = {}; let dropped = 0;
    for (const [occ, v] of Object.entries(snaps || {})) {
      const m = /^[A-Z.]+(\d{2})(\d{2})(\d{2})C(\d{8})$/.exec(occ); if (!m) continue;
      const K = +m[4] / 1000; if (K < S * (1 - band) || K > S * (1 + band)) continue;
      const exp = "20" + m[1] + "-" + m[2] + "-" + m[3], T = (Date.parse(exp + "T21:00:00Z") - nowMs) / 86400000 / 365;
      const q = v && v.latestQuote || {}, bid = +q.bp || 0, ask = +q.ap || 0, mid = (bid + ask) / 2, t = Date.parse(q.t || "") || 0;
      if (!(bid > 0 && ask > bid && (ask - bid) / mid <= 0.6) || (refMs > 0 && t > 0 && Math.abs(refMs - t) > 30 * 60000)) { dropped++; continue; }
      let iv = +(v && v.impliedVolatility); if (!(iv > 0.01 && iv < 5)) iv = T > 0 ? odIvC(mid, S, K, T, r) || 0 : 0;
      if (!(iv > 0.01 && iv < 5)) { dropped++; continue; }
      (by[exp] = by[exp] || []).push({ K, bid, ask, iv });
    }
    const pts = [], skipped = [];
    for (const exp of Object.keys(by).sort()) {
      const days = (Date.parse(exp + "T21:00:00Z") - nowMs) / 86400000, T = days / 365, v = by[exp].sort((a, b) => a.K - b.K);
      if (!(days > 5)) { skipped.push({ exp, days: Math.round(days), why: "만기 5일 이하" }); continue; }
      if (v.length < 3) { skipped.push({ exp, days: Math.round(days), why: "쓸 수 있는 계약 3개 미만" }); continue; }
      let a = null, b = null; v.forEach(x => { if (x.K <= S) a = x; if (x.K >= S && !b) b = x; });
      if (!a || !b) { skipped.push({ exp, days: Math.round(days), why: "지금 가격 양옆 행사가 없음" }); continue; }
      const w = b.K > a.K ? (S - a.K) / (b.K - a.K) : 0, mix = (x, y) => x + w * (y - x);
      const aB = odIvC(a.bid, S, a.K, T, r), aA = odIvC(a.ask, S, a.K, T, r), bB = odIvC(b.bid, S, b.K, T, r), bA = odIvC(b.ask, S, b.K, T, r);
      const okR = aB != null && aA != null && bB != null && bA != null;
      pts.push({ exp, days: Math.round(days), iv: mix(a.iv, b.iv), ivLo: okR ? mix(aB, bB) : null, ivHi: okR ? mix(aA, bA) : null, k1: a.K, k2: b.K, n: v.length });
    }
    let shape = null; if (pts.length >= 2) { const d = pts[pts.length - 1].iv - pts[0].iv; shape = d > 0.02 ? "up" : d < -0.02 ? "down" : "flat"; }
    const bumps = pts.filter((p, i) => i > 0 && i + 1 < pts.length && p.iv - pts[i - 1].iv > 0.03 && p.iv - pts[i + 1].iv > 0.03).map(p => p.exp);
    return { S, pts, skipped, shape, bumps, dropped };
  }
  // 뉴스 분위기 카드의 상태(2026-12-19 15:30 개발 작업): 자료 파일을 읽는 중·읽기 실패·이 종목 자료 없음·자료가 오래됨을 구분한다.
  // sn = { data, tried, fail }, now = 지금(ms). 돌려주는 값: { kind: "ok"|"loading"|"fail"|"none", have: [자료 있는 종목], at: 받은 시각(ms, 모르면 0), ageH: 몇 시간 전(모르면 null), stale: 36시간 넘게 지났는지 }
  function odSnState(sn, sym, now) {
    const d = sn && sn.data, tk = d && d.tickers && typeof d.tickers === "object" ? d.tickers : null;
    const m = d && /^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2})$/.exec(String(d.collected_at_kst || "").trim()), at = m ? Date.parse(m[1] + "T" + m[2] + ":00+09:00") : 0;
    const ageH = at && isFinite(at) ? (now - at) / 3600000 : null, have = tk ? Object.keys(tk).filter(k => /^[A-Z][A-Z0-9.\-]{0,9}$/.test(k)).sort() : [];
    const base = { have, at: at || 0, ageH, stale: ageH != null && ageH > 36 };
    if (!tk) return Object.assign(base, { kind: sn && (sn.fail || (sn.tried && sn.done)) ? "fail" : "loading" });
    const T = tk[sym]; return Object.assign(base, { kind: T && typeof T.cur === "number" && Array.isArray(T.news) ? "ok" : "none" });
  }
  // 아래 셋은 화면 카드와 "이 종목 요약 복사"(symcopy.js)가 같은 기준을 쓰도록 paint 밖으로 옮긴 것(2026-12-25 개발 작업, 값은 그대로)
  const odSnTone = v => v >= 0.15 ? ["긍정", "var(--up)"] : v <= -0.35 ? ["강한 부정", "var(--down)"] : v <= -0.1 ? ["약간 부정", "var(--down)"] : ["중립", "var(--soft)"];
  const odSnVol = z => z >= 2 ? "평소보다 크게 많음" : z >= 1 ? "평소보다 많음" : z <= -1 ? "평소보다 적음" : "평소 수준";
  // 옵션 만기 전에 낀 큰 일정 글자들: ["실적 발표 3/18", "FOMC 1/27", …] (items = events.json 의 items, today · exp = "YYYY-MM-DD")
  const odEvts = (items, sym, today, exp) => (items || []).filter(e => e.date >= today && e.date <= exp && ((e.kind === "earn" && e.sym === sym) || e.kind === "fed" || (e.kind === "econ" && /CPI|고용보고서|PCE/.test(e.title || ""))))
    .map(e => (e.kind === "earn" ? "실적 발표" : e.kind === "fed" ? "FOMC" : /CPI/.test(e.title) ? "CPI" : /PCE/.test(e.title) ? "PCE" : "고용보고서") + " " + (+e.date.slice(5, 7)) + "/" + (+e.date.slice(8, 10)));
  // 신호 모아보기 "뉴스 분위기" 줄의 받은 시각 글자(2026-12-19 15:52 개발 작업): G = odSnState 결과.
  // 돌려주는 값: { fr: "12/19 02:00 받음 · 14시간 전", stale: 36시간 넘었는지 } — 받은 시각을 모르면 fr 은 "받은 시각 모름"
  function odSnFr(G) {
    if (!G || !G.at || !isFinite(G.at)) return { fr: "받은 시각 모름", stale: false };
    const k = new Date(G.at + 9 * 3600000).toISOString(), h = G.ageH;
    const age = h == null || h < 0 ? "" : h < 1 ? " · 1시간 안" : h < 48 ? " · " + Math.round(h) + "시간 전" : " · " + Math.round(h / 24) + "일 전";
    return { fr: (+k.slice(5, 7)) + "/" + (+k.slice(8, 10)) + " " + k.slice(11, 16) + " 받음" + age, stale: !!G.stale };
  }
  // 신호 모아보기 "다음 FOMC 확률" 줄의 받은 시각 글자(2026-12-19 16:10 개발 작업): at = 일정 탭이 Kalshi 값을 받은 시각(ms, 기기 저장 cal-kx 의 at),
  // closeIso = 그 시장이 닫히는 시각(회의 결정 시각 근처), now = 지금(ms). 기기에 남은 옛 값이 지금 값처럼 보이지 않게 한다.
  // 돌려주는 값: { fr: "12/19 15:40 받음 · 1시간 안", stale: 12시간 넘게 지났거나 회의가 이미 지났는지, past: 회의(시장 마감)가 지났는지 }
  // 12시간: 일정 탭은 보는 동안 10분마다 새로 받으므로(고정 규칙 5절) 반나절 넘게 안 바뀐 값은 일정 탭을 열지 않아 묵은 값이다.
  function odKxFr(at, closeIso, now) {
    const ok = typeof at === "number" && isFinite(at) && at > 0, ageH = ok ? (now - at) / 3600000 : null, cl = Date.parse(closeIso || ""), past = isFinite(cl) && cl < now;
    const F = odSnFr({ at: ok ? at : 0, ageH, stale: ageH != null && ageH > 12 });
    return { fr: F.fr, stale: F.stale || past, past };
  }
  // 신호 모아보기 "옵션 시장" 줄의 시각 글자(2026-12-19 16:31 개발 작업): 예전에는 늘 "15분 늦음"만 적어, 주말·밤처럼 기준가가 몇 시간~며칠 전 체결이어도
  // 지금 값처럼 보였다. at = 옵션 확률을 계산한 시각(ms, OP[sym].at), St = 기준가로 쓴 주식 체결 시각(ISO, delayed_sip — 정규장 중에는 약 15분 늦음), now = 지금(ms).
  // 돌려주는 값: { fr: "기준가 12/19 05:59 체결 · 16:35 계산", stale, why: [이유] }
  //  stale: ① 기준가 체결이 계산 시각보다 30분 넘게 앞섬(정규장 밖 — 고정 규칙 6-4·6-6 의 30분 기준) ② 계산한 지 15분 넘음(고정 규칙 5절 옵션 15분 주기)
  function odOpFr(at, St, now) {
    const okAt = typeof at === "number" && isFinite(at) && at > 0, t = Date.parse(St || ""), okT = isFinite(t) && t > 0;
    const k = ms => new Date(ms + 9 * 3600000).toISOString(), md = ms => { const x = k(ms); return (+x.slice(5, 7)) + "/" + (+x.slice(8, 10)) + " " + x.slice(11, 16); };
    const ago = m => m < 60 ? Math.round(m) + "분" : m < 48 * 60 ? Math.round(m / 60) + "시간" : Math.round(m / 1440) + "일";
    const why = [];
    const lag = okAt && okT ? (at - t) / 60000 : null, age = okAt ? (now - at) / 60000 : null;
    if (lag != null && lag > 30) why.push("기준가가 계산 때보다 " + ago(lag) + " 전 체결(정규장 밖)");
    if (age != null && age > 15) why.push("계산한 지 " + ago(age) + " 지남(종목을 다시 열면 새로 계산)");
    const calc = !okAt ? "계산 시각 모름" : (k(at).slice(0, 10) === k(now).slice(0, 10) ? k(at).slice(11, 16) : md(at)) + " 계산";
    // off·lagAgo(2026-12-19 16:50 개발 작업): 옵션 카드 본문의 기준가 문구가 "15분 늦음"/"정규장 밖 마지막 체결"을 고르는 데 쓴다.
    return { fr: (okT ? "기준가 " + md(t) + " 체결 · " : "기준가는 저장 종가 · ") + calc, stale: why.length > 0, why, off: lag != null && lag > 30, lagAgo: lag != null ? ago(lag) : "" };
  }
  // 옵션 카드 본문의 "지금" 낱말(2026-12-19 17:10 개발 작업): 기준가가 정규장 밖 마지막 체결(off)이거나 저장 종가(St 없음)인데도
  // 꼬리 확률·만기별 IV 곡선·제목이 "지금($804.30)"이라고 적어 지금 값처럼 보였다. F = odOpFr 결과(없으면 null), hasSt = 기준가 체결 시각이 있는지.
  // 돌려주는 값: { now: "지금"|"기준가", px: "지금 가격"|"기준가", vNote: 판정 '설명 안 되는 차이' 뒤에 붙일 괄호 글, off }
  function odOpWord(F, hasSt) {
    if (hasSt && F && F.off) return { now: "기준가", px: "기준가", off: true, vNote: "(기준가는 " + (F.lagAgo || "몇 시간") + " 전 정규장 밖 마지막 체결가라, 옵션 호가 시각과 달라 생기는 차이일 수 있어요)" };
    if (!hasSt) return { now: "기준가", px: "기준가", off: false, vNote: "(기준가는 저장 종가라, 옵션 호가 시각과 달라 생기는 차이일 수 있어요)" };
    return { now: "지금", px: "지금 가격", off: false, vNote: "(기준가는 15분 늦은 체결가, 옵션 호가는 그보다 새 값이라 생기는 차이일 수 있어요)" };
  }
  if (typeof module !== "undefined") { module.exports = { odSnTone, odSnVol, odEvts, odOpWord, odOpFr, odKxFr, odSnFr, odSnState, odGrade, odTerm, odPcr, odDigAt, odSmTail, odTail,  odProfile, odOdds, odWalk, odHist, odN, odOpt, odBsC, odIvC, odDig2, odConvex, odSmooth, odSlope, odSkewUp, odVerdict, odBoot, odCalib, odRegime, odSpaced, odCell, odRng, odSplit, odSeg, odWilson }; return; }

  const st = { h: 20 }, $ = id => document.getElementById(id);
  const SN = { data: null, tried: false };   // data/sentiment.json (Bigdata.com 뉴스 분위기, 하루 한 번 새로 씀)
  function snLoad() { if (SN.tried) return; SN.tried = true; fetch("data/sentiment.json", { cache: "no-store" }).then(r => r.ok ? r.json() : null).then(j => { SN.data = j && typeof j === "object" ? j : null; SN.fail = !SN.data; SN.done = true; try { paint(); } catch (e) {} }).catch(() => { SN.fail = true; SN.done = true; try { paint(); } catch (e) {} }); }   // 15:30: 실패도 기록해 카드에 알린다
  const EV = { items: null, tried: false };   // data/events.json — 옵션 만기 안에 낀 큰 일정을 찾는 데 쓴다
  function evLoad() { if (EV.tried) return; EV.tried = true; fetch("data/events.json", { cache: "no-store" }).then(r => r.ok ? r.json() : null).then(j => { EV.items = j && j.items || []; try { paint(); } catch (e) {} }).catch(() => {}); }
  function odRv(c, n = 20) { if (c.length < n + 1) return null; const l = []; for (let i = c.length - n; i < c.length; i++) l.push(Math.log(c[i] / c[i - 1])); const m = l.reduce((a, x) => a + x, 0) / n; return Math.sqrt(l.reduce((a, x) => a + (x - m) ** 2, 0) / (n - 1) * 252); }
  const WK = {};   // 과거 검증 결과(종목·기간별)
  const OP = {};   // 종목별 옵션 확률 { at, busy, tryAt, res, err }
  const opPay = r => (r && typeof r.payload === "string" && r.payload ? r.payload : r && Array.isArray(r.content) ? r.content.filter(c => c && typeof c.text === "string").map(c => c.text).join("\n") : r && r.payload !== undefined ? r.payload : r);
  // 2026-12-19 14:50 개발 작업: ui.js 의 connRelay 가 있으면 그것으로 풀고, 못 쓰는 값이면 e.relay(종류·원문)를 단 오류를 던져 아래 catch 가 한 형식 안내(connRelayWhy)로 보인다. key 를 주면 그 칸이 있어야 읽음
  const opBody = (r, key) => { if (typeof connRelay === "function") { const g = connRelay(r, key); if (g.ok) return g.body; const e = new Error("relay " + g.why); e.relay = g; throw e; } let p = opPay(r); if (typeof p === "string") p = JSON.parse(p); if (p && p.ok === false) throw new Error(p.error || "실패"); if (p && p.status && p.status !== 200) throw new Error("응답 " + p.status); return typeof p.body === "string" ? JSON.parse(p.body) : p.body; };
  /* 2026-12-31 11:31 개발 작업(후보 12): 코드 없는 실패도 한 형식 안내로. 옵션 카드 4곳(옵션 가격 · 풋옵션 · 만기별 IV · 풋·콜 비율)의 catch 가
     e.code 가 없으면 "받지 못했습니다(Failed to fetch)"처럼 영어 원문을 그대로 보였다(헤드리스 390px 웹사이트판에서 실제로 본 글).
     odWhy(server, e, opt) → 코드가 있으면 그 코드, 없으면 netcode.js netCodeOf 로 연결 실패("network" · "offline")를 알아내 ui.js connWhy 로 넘긴다.
     그래도 코드가 없으면 connWhy 의 "받지 못함(코드 없음: 글)" — 글은 < > & 를 지우고 25자 넘는 영숫자 덩어리(키·토큰일 수 있음)를 가린 70자.
     connWhy 가 없으면(ui.js 를 못 읽음) null → 부른 쪽이 예전 글을 쓴다. 계산 · 받는 순서는 그대로. */
  function odWhy(server, e, opt) {
    if (typeof connWhy !== "function") return null;
    let c = e && typeof e === "object" && e.code ? String(e.code) : "";
    if (!c && typeof netCodeOf === "function") { try { c = netCodeOf(e, typeof navigator !== "undefined" ? navigator.onLine : undefined) || ""; } catch (x) { c = ""; } }
    if (c) return connWhy(server, c, opt);
    const msg = String(e && typeof e === "object" ? e.message || "" : e == null ? "" : e).replace(/\s+/g, " ").replace(/[<>&]/g, "").replace(/[A-Za-z0-9_\-]{25,}/g, m => "…(" + m.length + "자)").trim().slice(0, 70);
    return connWhy(server, { code: "", message: msg }, opt);
  }
  async function opLoad(sym, close) {
    const o = OP[sym] = OP[sym] || {}; if (o.busy || Date.now() - (o.at || 0) < 15 * 60000 || Date.now() - (o.tryAt || 0) < 60000) return;
    o.busy = true; o.tryAt = Date.now();
    try {
      const mcp = window.claude && window.claude.use ? await window.claude.use("mcp") : null; if (!mcp) { o.err = typeof connNone === "function" ? connNone("Stock Relay", "옵션 확률을 계산합니다") : "Claude 앱에서 열면 계산합니다"; return; }
      const sp = opBody(await mcp.callTool("Stock Relay", "alpaca_probe", { symbol: "/v2/stocks/snapshots?symbols=" + encodeURIComponent(sym) + "&feed=delayed_sip" }));
      const sn = sp && sp[sym] || {}, S = +(sn.latestTrade && sn.latestTrade.p) || close, St = sn.latestTrade && sn.latestTrade.t;
      const d = n => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
      let snaps = {}, tok = "", pages = 0;
      do {
        const b = opBody(await mcp.callTool("Stock Relay", "alpaca_probe", { symbol: "/v1beta1/options/snapshots/" + encodeURIComponent(sym) + "?feed=indicative&type=call&expiration_date_gte=" + d(18) + "&expiration_date_lte=" + d(50) + "&strike_price_gte=" + (S * 0.55).toFixed(2) + "&strike_price_lte=" + (S * 1.6).toFixed(2) + "&limit=1000" + (tok ? "&page_token=" + encodeURIComponent(tok) : "") }), "snapshots");
        for (const [k, v] of Object.entries(b && b.snapshots || {})) if (k.startsWith(sym.replace(".", "")) && /^\d/.test(k.slice(sym.replace(".", "").length))) snaps[k] = v; tok = b && b.next_page_token || ""; pages++;
      } while (tok && pages < 3);
      o.res = odOpt(snaps, S, Date.now(), 0.04, St ? Date.parse(St) || 0 : 0); if (o.res) o.res.St = St; o.at = Date.now();
      // 꼬리 확률: 고른 만기의 OTM 풋을 한 번 더 받아(그 만기 하루만) 콜과 합쳐 계산한다. 풋을 못 받아도 위 카드는 그대로 보인다
      if (o.res) { try {
        let ptok = "", pp = 0; const all = Object.assign({}, snaps), base = sym.replace(".", "");
        do {
          const b = opBody(await mcp.callTool("Stock Relay", "alpaca_probe", { symbol: "/v1beta1/options/snapshots/" + encodeURIComponent(sym) + "?feed=indicative&type=put&expiration_date=" + o.res.exp + "&strike_price_gte=" + (S * 0.55).toFixed(2) + "&strike_price_lte=" + (S * 1.02).toFixed(2) + "&limit=1000" + (ptok ? "&page_token=" + encodeURIComponent(ptok) : "") }), "snapshots");
          for (const [k, v] of Object.entries(b && b.snapshots || {})) if (k.startsWith(base) && /^\d/.test(k.slice(base.length))) all[k] = v; ptok = b && b.next_page_token || ""; pp++;
        } while (ptok && pp < 2);
        o.res.tail = odTail(all, S, Date.now(), 0.04, St ? Date.parse(St) || 0 : 0, o.res.exp, o.res.iv); o.res.tailErr = "";
      } catch (e2) { o.res.tail = null; o.res.tailErr = e2 && e2.relay && typeof connRelayWhy === "function" ? connRelayWhy("Stock Relay", e2.relay, { what: "풋옵션 가격", again: "종목을 다시 열면" }) : (odWhy("Stock Relay", e2, { again: "종목을 다시 열면" }) || "풋옵션 가격을 받지 못했습니다(" + String(e2 && e2.message || e2).slice(0, 60) + ")"); } }
      // 만기별 IV 곡선: 6~200일 뒤 만기의 지금 가격 ±10% 콜을 한 번 더 받아(최대 2쪽) 위에서 받은 콜과 합쳐 만기마다 IV 를 구한다. 못 받아도 위 카드는 그대로
      if (o.res) { try {
        let ttok = "", tp = 0; const tall = Object.assign({}, snaps), tb = sym.replace(".", "");
        do {
          const b = opBody(await mcp.callTool("Stock Relay", "alpaca_probe", { symbol: "/v1beta1/options/snapshots/" + encodeURIComponent(sym) + "?feed=indicative&type=call&expiration_date_gte=" + d(6) + "&expiration_date_lte=" + d(200) + "&strike_price_gte=" + (S * 0.9).toFixed(2) + "&strike_price_lte=" + (S * 1.1).toFixed(2) + "&limit=1000" + (ttok ? "&page_token=" + encodeURIComponent(ttok) : "") }), "snapshots");
          for (const [k, v] of Object.entries(b && b.snapshots || {})) if (k.startsWith(tb) && /^\d/.test(k.slice(tb.length))) tall[k] = v; ttok = b && b.next_page_token || ""; tp++;
        } while (ttok && tp < 2);
        o.res.term = odTerm(tall, S, Date.now(), 0.04, St ? Date.parse(St) || 0 : 0); o.res.termErr = "";
      } catch (e3) { o.res.term = null; o.res.termErr = e3 && e3.relay && typeof connRelayWhy === "function" ? connRelayWhy("Stock Relay", e3.relay, { what: "만기별 옵션 가격", again: "종목을 다시 열면" }) : (odWhy("Stock Relay", e3, { again: "종목을 다시 열면" }) || "만기별 옵션 가격을 받지 못했습니다(" + String(e3 && e3.message || e3).slice(0, 60) + ")"); } }
      o.err = o.res ? "" : "옵션 거래가 적거나 없어 계산하지 못했습니다";
    } catch (e) { o.err = e && e.relay && typeof connRelayWhy === "function" ? connRelayWhy("Stock Relay", e.relay, { what: "옵션 가격", again: "종목을 다시 열면" }) : odWhy("Stock Relay", e, { again: "종목을 다시 열면" }) || "받지 못했습니다(" + String(e && e.message || e).slice(0, 60) + ")"; }   // 한 형식 안내(ui.js ⑦) — 코드만 넘긴다(커넥터가 준 글은 넣지 않음)
    finally { o.busy = false; try { if (typeof state !== "undefined" && state.sym === sym) paint(); } catch (e) {} }
  }
  /* 풋·콜 거래량·미결제약정 (Finance Toolkit 커넥터, 2026-12-19). 만기별 표 + "All" 합계 줄을 읽는다 */
  function odPcr(payload) {
    let p = payload; if (typeof p === "string") { try { p = JSON.parse(p); } catch (e) { return null; } }
    if (!p || !Array.isArray(p.columns) || !Array.isArray(p.rows)) return null;
    const ix = n => p.columns.indexOf(n), iE = ix("Expiration"), iD = ix("Days to Expiration"), iCV = ix("Call Volume"), iPV = ix("Put Volume"), iCO = ix("Call Open Interest"), iPO = ix("Put Open Interest");
    if (iE < 0 || iCV < 0 || iPV < 0 || iCO < 0 || iPO < 0) return null;
    const num = v => (typeof v === "number" && isFinite(v) && v >= 0 ? v : null);
    const rows = p.rows.map(r => ({ exp: String(r[iE]), days: iD >= 0 ? num(r[iD]) : null, cv: num(r[iCV]), pv: num(r[iPV]), co: num(r[iCO]), po: num(r[iPO]) })).filter(r => /^\d{4}-\d{2}-\d{2}$/.test(r.exp) && r.cv != null && r.pv != null && r.co != null && r.po != null);
    if (!rows.length) return null;
    const sum = k => rows.reduce((a, r) => a + r[k], 0), cv = sum("cv"), pv = sum("pv"), co = sum("co"), po = sum("po");   /* 합계는 "All" 줄을 믿지 않고 만기 줄을 직접 더한다 */
    const big = rows.reduce((b, r) => (r.co + r.po > b.co + b.po ? r : b), rows[0]);
    return { rows, cv, pv, co, po, volR: cv > 0 ? pv / cv : null, oiR: co > 0 ? po / co : null, big, from: rows[0].exp, to: rows[rows.length - 1].exp };
  }
  // 받은 값이 표 모양({columns, rows})으로는 읽혔는데 쓸 줄이 없으면 "자료 없음", 표 모양이 아니면 "읽지 못함"(2026-12-19 14:50)
  function odPcrEmpty(payload) { let p = payload; if (typeof p === "string") { try { p = JSON.parse(p); } catch (e) { return false; } } return !!(p && Array.isArray(p.columns) && Array.isArray(p.rows)); }
  const PC = {};   // 종목별 { at, busy, tryAt, res, err }
  async function pcLoad(sym) {
    const o = PC[sym] = PC[sym] || {}; if (o.busy || Date.now() - (o.at || 0) < 30 * 60000 || Date.now() - (o.tryAt || 0) < 5 * 60000) return;
    o.busy = true; o.tryAt = Date.now();
    try {
      const mcp = window.claude && window.claude.use ? await window.claude.use("mcp") : null; if (!mcp) { o.err = typeof connNone === "function" ? connNone("Finance Toolkit", "풋·콜 비율을 받습니다") : "Claude 앱에서 열면 받습니다"; return; }
      const r = await mcp.callTool("Finance Toolkit", "options", { indicator: "get_put_call_ratio", tickers: sym });
      o.res = odPcr(opPay(r)); o.at = Date.now(); o.err = o.res ? "" : odPcrEmpty(opPay(r)) || typeof connBad !== "function" ? "이 종목은 자료가 없습니다" : connBad("Finance Toolkit", opPay(r), { what: "풋·콜 비율", again: "30분 뒤 종목을 다시 열면" });
    } catch (e) { o.err = odWhy("Finance Toolkit", e, { again: "종목을 다시 열면" }) || "받지 못했습니다(" + String(e && (e.code || e.message) || e).slice(0, 50) + ")"; }
    finally { o.busy = false; try { if (typeof state !== "undefined" && state.sym === sym) paint(); } catch (e) {} }
  }
  const cnt = n => (n >= 1e6 ? (n / 1e6).toFixed(2) + "M" : n >= 1e3 ? (n / 1e3).toFixed(1) + "K" : String(Math.round(n)));
  function pcHtml(sym) {
    const esc = x => String(x).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
    const o = PC[sym] || {}, P = o.res, md = d => (+d.slice(5, 7)) + "/" + (+d.slice(8, 10));
    if (!P && odBad(o.err)) return odSlot("pc", o.err, "풋·콜 거래량·미결제약정: ", "onote");
    if (!P) return `<p class="onote${o.err ? " uierr" : ""}">풋·콜 거래량·미결제약정: ${esc(o.err || "받는 중…")}</p>`;   // uierr = 카드를 접어도 보이는 오류 줄(ui.js ④, 2026-12-19 15:10 개발 작업)
    const hm = new Date(o.at + 9 * 3600000).toISOString().slice(11, 16);
    return `<p class="osub" style="margin:0">풋·콜 거래량과 미결제약정 · 만기 ${md(P.from)}~${md(P.to)} ${P.rows.length}개 합계</p>
<dl class="orow"><div><dt>풋÷콜 거래량</dt><dd>${P.volR != null ? P.volR.toFixed(2) : "–"}</dd></div><div><dt>풋÷콜 미결제</dt><dd>${P.oiR != null ? P.oiR.toFixed(2) : "–"}</dd></div><div><dt>가장 많이 쌓인 만기</dt><dd>${md(P.big.exp)}</dd></div></dl>
<p class="onote">콜 거래 ${cnt(P.cv)} · 풋 거래 ${cnt(P.pv)} · 콜 미결제 ${cnt(P.co)} · 풋 미결제 ${cnt(P.po)}계약. 1보다 작으면 콜 쪽이 더 많다는 뜻이에요. 풋은 보험용으로도 많이 사기 때문에 이 비율만으로 방향을 알 수는 없어요. 출처: Finance Toolkit 커넥터(${hm} 한국시간 받음, 원자료 집계 시각은 제공되지 않음, 미결제약정은 보통 전 거래일 기준).</p>`;
  }
  const pctS = (x, d = 1) => (x >= 0 ? "+" : "") + (x * 100).toFixed(d) + "%", pc = x => (x * 100).toFixed(1) + "%";
  const money = x => "$" + (x >= 100 ? x.toFixed(2) : x >= 1 ? x.toFixed(2) : x.toFixed(3));
  const css = `.odds{background:var(--panel);border-radius:16px;padding:14px 14px 12px;margin:12px 0;display:grid;gap:10px}
.odds h3{margin:0;font-size:17px;line-height:1.35}.odds .osub{margin:0;font-size:12px;color:var(--soft)}
.odds svg{width:100%;height:auto;display:block}.odds .orow{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:1px;background:var(--line);border-radius:12px;overflow:hidden}
.odds .orow div{background:#13223A;padding:8px 10px}.odds .orow dt{font-size:12px;color:var(--soft)}.odds .orow dd{margin:2px 0 0;font:600 15px var(--num)}
.odds .ochips{display:flex;flex-wrap:wrap;gap:6px}.odds .ochips button{font:inherit;font-size:13px;color:var(--soft);background:transparent;border:1px solid var(--line);border-radius:999px;padding:5px 14px;min-height:40px;cursor:pointer}
.odds .ochips button[aria-pressed=true]{background:var(--ink);color:var(--bg);border-color:var(--ink)}.odds .onote{margin:0;font-size:11px;color:var(--muted);line-height:1.5}
.odds .oends{display:flex;justify-content:space-between;font-size:12px;color:var(--soft)}.odds .oends b{display:block;font:600 13px var(--num)}`;

  function dotsSvg(counts, colorOf, markX, markLabel) {   // 세로 점 기둥을 가운데 맞춰 쌓는다(토스 그림과 같은 짜임)
    const n = counts.length, W = 340, Hh = 150, gx = W / n, mx = Math.max(...counts) || 1, cy = 78, step = 13, r = Math.min(4.6, gx * 0.36);
    let s = `<svg viewBox="0 0 ${W} ${Hh}" role="img" aria-label="${markLabel}">`;
    counts.forEach((c, i) => {
      const k = c > 0 ? Math.max(1, Math.round(c / mx * DOTS)) : 0, x = gx * (i + 0.5);
      for (let j = 0; j < k; j++) s += `<circle cx="${x.toFixed(1)}" cy="${(cy + (j - (k - 1) / 2) * step).toFixed(1)}" r="${r.toFixed(1)}" fill="${colorOf(i)}"/>`;
    });
    if (markX != null) { const x = Math.max(2, Math.min(W - 2, markX * W)); s += `<line x1="${x}" x2="${x}" y1="14" y2="${Hh - 6}" stroke="#FFFFFF" stroke-opacity=".7" stroke-dasharray="2 3"/>`;
      const tx = Math.max(40, Math.min(W - 40, x)); s += `<rect x="${tx - 40}" y="0" width="80" height="17" rx="8.5" fill="#FFFFFF"/><text x="${tx}" y="12.5" text-anchor="middle" font-size="11" font-weight="600" fill="#0E1A2B" font-family="IBM Plex Sans KR,system-ui,sans-serif">${markLabel}</text>`; }
    return s + "</svg>";
  }
  // "검증 더 보기" — 블록 부트스트랩 구간·보정표·국면별 결과(접어 둠). 계산이 무거워 종목·기간별로 한 번만 한다
  const WX = {};
  // 같은 종목·기간이면 한 번만 계산(검증 더 보기 · 판정 줄 · 신호 모아보기가 함께 씀)
  // SPY 는 관심종목 목록(index.json)에 없을 수 있어 저장 일봉 data/SPY.csv 를 따로 한 번만 읽는다(lens.js 저장 모드와 같은 파일).
  // "date,open,high,low,close,volume"(새 날이 위) → [{d, c}] 오래된 날이 앞. 날짜 · 종가가 이상한 줄은 건너뜀
  function odSpyCsv(text) {
    const out = [];
    String(text == null ? "" : text).split(/\r?\n/).forEach((ln, i) => { const f = ln.split(","); if (!i || f.length < 5 || !/^\d{4}-\d{2}-\d{2}$/.test(f[0])) return; const c = +f[4]; if (isFinite(c) && c > 0) out.push({ d: f[0], c }); });
    return out.sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0));
  }
  const ODM = { spy: null, st: "" };   // st: "" 안 읽음 · "loading" · "ok" · "failed"
  function odSpyLoad() {
    if (ODM.st || typeof fetch !== "function") return; ODM.st = "loading";
    fetch("data/SPY.csv", { cache: "no-store" }).then(r => { if (!r.ok) throw new Error(String(r.status)); return r.text(); }).then(tx => {
      const r = odSpyCsv(tx); ODM.spy = r.length > 200 ? r : null; ODM.st = ODM.spy ? "ok" : "failed";
      if (!ODM.spy) return;
      Object.keys(WX).forEach(k => { delete WX[k]; });   // QQQ 로 센 국면 결과를 버리고 SPY 로 다시 센다
      const box = typeof document !== "undefined" ? document.getElementById("odds") : null, open = box && [...box.querySelectorAll("details")].some(d => d.open);
      if (box && !open) try { paint(); } catch (e) {}   // 펼쳐 둔 칸이 닫히지 않게, 펼친 것이 없을 때만 다시 그림
    }).catch(() => { ODM.st = "failed"; });
  }
  // 시장 국면 기준 종목: SPY(200일 넘게 있으면) → 없으면 QQQ(고정 규칙 7-8). 보고 있는 종목이 그 종목이면 지금 rows 를 씀
  function odMktPick(rows) {
    const bk = typeof books !== "undefined" ? books : {};
    odSpyLoad();
    for (const s of ["SPY", "QQQ"]) { const r = state.sym === s ? rows : bk[s] && bk[s].rows ? bk[s].rows : s === "SPY" ? ODM.spy : null; if (Array.isArray(r) && r.length > 200) return { sym: s, rows: r }; }
    const q = state.sym === "QQQ" ? rows : bk.QQQ ? bk.QQQ.rows : null;
    return { sym: "QQQ", rows: q };
  }
  function wxOf(rows, w, h) {
    const k = state.sym + ":" + h + ":" + rows.length;
    if (!(k in WX)) { const mk = odMktPick(rows);
      WX[k] = { boot: odBoot(w.res, h), cal: odCalib(w.res), reg: odRegime(rows, w.res, h, mk.rows, mk.sym), sp: odSplit(w.res, h) };
      WX[k].gr = odGrade(w, WX[k].boot, WX[k].sp); }
    return WX[k];
  }
  function moreHtml(rows, w, h) {
    const X = wxOf(rows, w, h), P = v => v == null ? "–" : (v * 100).toFixed(0) + "%", F = v => v.toFixed(3), td = "padding:5px 4px;text-align:right;border-top:1px solid var(--line)", th = "padding:4px;text-align:right;font-weight:400;color:var(--muted)";
    const parts = [];
    if (X.gr) { const G = X.gr, mk = v => v === true ? `<b style="color:var(--up)">통과</b>` : v === false ? `<b style="color:var(--down)">못 넘음</b>` : `<b style="color:var(--ma5)">표본 부족</b>`;
      parts.push(`<p class="osub" style="margin:0"><b style="color:var(--ink)">판정: ${G.ok ? `<span style="color:var(--up)">${G.tag}</span>` : `<span style="color:var(--down)">${G.tag}</span>`}</b> — 세 가지를 모두 넘어야 '나음'이라고 적어요<br>
① 불확실성 구간(브라이어 − 기준선 95% 구간이 모두 0 아래) ${mk(G.checks.boot)}<br>② 적중률 95% 구간에 50% 없음 ${mk(G.checks.coin)}<br>③ 앞 구간 · 뒤 구간 모두 기준선보다 나음 ${mk(G.checks.split)}</p>`); }
    if (X.boot) { const B = X.boot, inc = B.hitLo <= 0.5 && B.hitHi >= 0.5, better = B.dHi < 0;
      parts.push(`<p class="osub" style="margin:0"><b style="color:var(--ink)">전체 ${w.n}번의 불확실성</b> (블록 부트스트랩 ${B.B}회, 블록 ${B.L}일 — 겹치는 날짜를 묶음째 다시 뽑음)<br>
적중률 95% 구간 <b class="num">${P(B.hitLo)}~${P(B.hitHi)}</b>${inc ? ` <span style="color:var(--ma5)">· 50%가 들어 있어 동전 던지기와 구별 안 됨</span>` : ""}<br>
브라이어 점수 ${F(w.brier)} (95% 구간 ${F(B.brLo)}~${F(B.brHi)}) · 기준선 ${F(w.bBase)} — 낮을수록 좋음<br>
브라이어 − 기준선 95% 구간 <b class="num">${B.dLo > 0 ? "+" : ""}${F(B.dLo)}~${B.dHi > 0 ? "+" : ""}${F(B.dHi)}</b> → ${better ? `<span style="color:var(--up)">구간 전체가 0보다 작음(기준선보다 나음)</span>` : `<span style="color:var(--down)">0이 들어 있거나 위쪽 — 기준선보다 낫다고 말할 수 없음</span>`}</p>`); }
    if (X.cal) parts.push(`<p class="osub" style="margin:4px 0 0"><b style="color:var(--ink)">보정표</b> — 화면이 말한 '오른 비율'과 실제로 오른 비율(전체 ${w.n}번, 날짜 겹침)</p>
<table style="width:100%;border-collapse:collapse;font-size:12px"><thead><tr><th style="${th};text-align:left">말한 비율</th><th style="${th}">횟수</th><th style="${th}">말한 평균</th><th style="${th}">실제 오른 비율</th></tr></thead><tbody>${X.cal.map(c => `<tr><td style="${td};text-align:left;color:var(--soft)">${c.name}</td><td class="num" style="${td}">${c.n}</td><td class="num" style="${td}">${P(c.pMean)}</td><td class="num" style="${td}">${c.n ? P(c.yRate) + (c.few ? ` <span style="color:var(--ma5)">표본 부족</span>` : "") : "–"}</td></tr>`).join("")}</tbody></table>
<p class="onote">잘 맞는 방식이라면 '말한 평균'과 '실제 오른 비율'이 비슷해야 해요. 칸마다 10번 미만이면 표본 부족.</p>`);
    if (X.reg) { const R = X.reg, row = (name, c) => `<tr><td style="${td};text-align:left;color:var(--soft)">${name}</td><td class="num" style="${td}">${c.n}</td><td class="num" style="${td}">${c.n ? P(c.hit) : "–"}</td><td class="num" style="${td}">${c.n ? P(c.base) : "–"}</td><td class="num" style="${td}">${c.nNo ? (c.few ? `<span style="color:var(--ma5);white-space:nowrap">부족 ${c.nNo}번</span>` : P(c.hitNo) + " (" + c.nNo + ")") : "–"}</td></tr>`;
      parts.push(`<p class="osub" style="margin:4px 0 0"><b style="color:var(--ink)">시장 국면별</b> — 그날까지의 자료로만 국면을 나눔</p>
<table style="width:100%;border-collapse:collapse;font-size:12px"><thead><tr><th style="${th};text-align:left">국면</th><th style="${th}">횟수</th><th style="${th}">적중</th><th style="${th}">기준선</th><th style="${th}">안 겹침</th></tr></thead><tbody>
${R.hasMkt ? row(R.mSym + " 200일선 위", R.mUp) + row(R.mSym + " 200일선 아래", R.mDn) : ""}${R.hasMv ? row(R.mSym + " 흔들림 큼", R.mvHi) + row(R.mSym + " 흔들림 작음", R.mvLo) : ""}${row("이 종목 변동성 높음", R.vHi)}${row("이 종목 변동성 낮음", R.vLo)}</tbody></table>
<p class="onote">${R.hasMkt ? `시장 국면 = 그날 ${R.mSym === "SPY" ? "SPY(S&P 500 추종 ETF)" : "QQQ(나스닥 100 추종 ETF — SPY 저장 일봉(data/SPY.csv)을 쓰지 못해 대신 씀)"} 종가가 그날까지의 200거래일 평균 위인지${R.mNa ? ` · 200일이 쌓이기 전 ${R.mNa}번은 빠짐` : ""}. ` : "SPY · QQQ 저장 일봉이 200일이 안 되어 시장 국면은 나누지 못했어요. "}${R.hasMv ? `${R.mSym} 흔들림 큼/작음 = 그날 ${R.mSym} 20일 실제 변동성이 그 이전 날들의 가운데 값보다 높은지${R.mvNa ? ` · 이전 값이 모자란 ${R.mvNa}번은 빠짐` : ""}(시장 전체가 출렁인 때와 잠잠한 때). ` : ""}이 종목 변동성 높음/낮음 = 그날 이 종목의 20일 실제 변동성이 그 이전 날들의 가운데 값보다 높은지${R.vNa ? ` · 이전 값이 모자란 ${R.vNa}번은 빠짐` : ""}. 기준선 = 그 국면에서 늘 많이 나온 쪽만 골랐을 때. 안 겹침 = ${h}일 이상 떨어진 날만 센 적중률(괄호는 횟수, 10번 미만이면 "부족 N번" = 표본 부족).</p>`); }
    // 앞 구간·뒤 구간 따로(고정 규칙 7-2). 숫자와 저장된 날짜(YYYY-MM-DD)만 넣는다
    if (X.sp && X.sp.verdict !== "few") { const S = X.sp, dd = t => rows[t] ? rows[t].d.slice(2).replace(/-/g, "/") : "–", sg = v => (v > 0 ? "+" : v < 0 ? "\u2212" : "") + Math.abs(v).toFixed(3);
      const no = c => c.nNo ? (c.ciLo == null ? `<span style="color:var(--ma5);white-space:nowrap">부족 ${c.nNo}번</span>` : `${P(c.hitNo)} <span style="white-space:nowrap">(${P(c.ciLo)}~${P(c.ciHi)})</span>`) : "–";
      const row = (name, c, base, bb) => `<tr><td style="${td};text-align:left;color:var(--soft)">${name}</td><td class="num" style="${td}">${c.n}</td><td class="num" style="${td}">${P(c.hit)}</td><td class="num" style="${td}">${P(base)}</td><td class="num" style="${td};color:${c.brier - bb < 0 ? "var(--up)" : "var(--down)"}">${sg(c.brier - bb)}</td><td class="num" style="${td}">${no(c)}</td></tr>`;
      const V = { both: `<span style="color:var(--up)">두 구간 모두 기준선보다 나았어요</span> — 그래도 표본이 겹치니 위의 불확실성 구간을 함께 보세요`, none: `<span style="color:var(--down)">두 구간 모두 기준선보다 낫지 않았어요</span>`, frontOnly: `<span style="color:var(--ma5)">앞 구간에서만 기준선보다 나았어요 — 뒤 구간에서는 이어지지 않았어요</span>`, backOnly: `<span style="color:var(--ma5)">뒤 구간에서만 기준선보다 나았어요 — 구간마다 결과가 달라 한 시기 이야기일 수 있어요</span>` }[S.verdict];
      parts.push(`<p class="osub" style="margin:4px 0 0"><b style="color:var(--ink)">앞 구간 · 뒤 구간 따로</b> — 시험한 ${w.n}번을 날짜 순으로 반 나눔</p>
<table style="width:100%;border-collapse:collapse;font-size:12px"><thead><tr><th style="${th};text-align:left">구간</th><th style="${th}">횟수</th><th style="${th}">적중</th><th style="${th}">기준선</th><th style="${th}">브라이어 차</th><th style="${th}">안 겹침</th></tr></thead><tbody>
${row("앞", S.front, S.front.base, S.front.bBase)}${row("뒤", S.back, S.back.baseF, S.back.bBaseF)}</tbody></table>
<p class="osub" style="margin:0">→ ${V}</p>
<p class="onote">앞 = <span class="num">${dd(S.front.t0)}~${dd(S.front.t1)}</span>, 뒤 = <span class="num">${dd(S.back.t0)}~${dd(S.back.t1)}</span>${S.gap ? ` · 사이 ${S.gap}번은 앞 구간의 결과 기간이 뒤 구간과 겹쳐서 뺌` : ""}. 앞 구간 기준선 = 그 구간에서 늘 많이 나온 쪽. 뒤 구간 기준선 = <b>앞 구간에서 많이 나온 쪽(${S.back.fUp ? "오름" : "내림"})을 뒤 구간에도 그대로 골랐을 때</b>(${P(S.back.baseF)}) — 뒤 구간을 미리 보지 않고 정한 값이에요(뒤 구간에서 실제로 많이 나온 쪽은 ${P(S.back.base)}). 브라이어 차 = 브라이어 점수 − 기준선 브라이어(0보다 작아야 기준선보다 나음, 뒤 구간은 앞 구간의 오른 비율 ${P(S.front.up)}를 확률로 쓴 기준선). 안 겹침 = ${h}일 이상 떨어진 날만 센 적중률과 95% 윌슨 구간(10번 미만이면 "부족 N번"). 이 방식의 기준값(RSI ±10 · 비슷한 날 15개)은 고정이라 앞 구간에서 새로 고른 값은 없어요.</p>`); }
    else if (w.n) parts.push(`<p class="osub" style="margin:4px 0 0"><b style="color:var(--ink)">앞 구간 · 뒤 구간 따로</b> — ${X.sp ? "나눈 한쪽이 20번 미만이라" : `시험한 횟수가 ${w.n}번(60번 미만)이라`} 나누지 않았어요(표본 부족).</p>`);
    if (!parts.length) return "";
    return `<details style="border:1px solid var(--line);border-radius:10px;padding:8px 10px"><summary style="cursor:pointer;font-size:13px;color:var(--ink);min-height:28px">검증 더 보기 (불확실성 구간 · 보정표 · 국면별 · 앞뒤 구간)</summary><div style="display:grid;gap:8px;margin-top:8px">${parts.join("")}
<p class="onote">여러 종목을 합치면 서로 독립이 아니어서 이 표는 이 종목만 따로 봐요. 표본이 적거나 구간에 50%가 들어 있으면 '정확하다'고 할 수 없어요. 매수·매도 판단이 아닙니다.</p></div></details>`;
  }
  // 받지 못한 까닭 줄(2026-12-26 16:32 회차): 카드는 글자 틀로 그려지므로 자리(data-odf)만 두고, 그린 뒤 짧은 안내 + "까닭 보기" · "다시 받기"(topbar.js tpbLine)로 바꾼다. topbar.js 가 아직 없으면 예전 긴 글
  const odBad = t => /커넥터 · |받지 못했습니다|열면 (계산|받)/.test(String(t || "")), odF = {};
  function odSlot(id, text, pre, cls) { const h = x => String(x).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])); odF[id] = { text: String(text), pre }; return `<p class="${cls} uierr" style="margin:0" data-odf="${id}">${h(pre + text)}</p>`; }
  function odRedo(id, sym) { const o = OP[sym] || {}, p = PC[sym] || {}; if (id === "pc") { if (p.busy) return; p.err = ""; p.at = p.tryAt = 0; } else { if (o.busy) return; o.err = ""; o.at = o.tryAt = 0; } paint(); }   // paint 안의 opLoad · pcLoad 가 곧바로 다시 받는다
  function odSwap() { if (typeof tpbLine !== "function") return; const sym = state.sym, busy = (OP[sym] || {}).busy; document.querySelectorAll("#odds [data-odf]").forEach(e => { const id = e.dataset.odf, f = odF[id]; if (!f) return; const n = tpbLine("odds-" + sym + "-" + id, f.text, "", f.pre, () => odRedo(id, sym)); if (id !== "pc" && busy) { n.tpbF.redo.disabled = true; n.tpbF.redo.textContent = "받는 중…"; } e.replaceWith(n); }); }
  function paint() {
    const b = typeof books !== "undefined" && typeof state !== "undefined" && books[state.sym]; let box = $("odds");
    if (!box) { const anchor = $("stats"); if (!anchor) return; box = document.createElement("section"); box.className = "odds-wrap"; box.id = "odds"; anchor.parentNode.insertBefore(box, anchor);
      const y = document.createElement("style"); y.textContent = css; document.head.appendChild(y);
      box.addEventListener("click", e => { const t = e.target.closest("button[data-h]"); if (t) { st.h = +t.dataset.h; paint(); } }); }
    if (!b) { box.innerHTML = ""; return; }
    const rows = b.rows, last = rows[rows.length - 1], px = last.c, date = last.d.slice(5).replace("-", "/");
    const UP = "var(--up)", DN = "var(--down)", pf = odProfile(rows, px), out = [];
    if (pf) {
      const cut = (px - pf.lo) / (pf.hi - pf.lo);
      out.push(`<div class="odds" aria-label="매물대 수익 분포"><div><h3>최근 거래량의 ${pc(pf.profit)}가 지금보다 싸게 거래됐어요</h3>
<p class="osub">${state.sym} ${date} 종가 ${money(px)} 기준 · 최근 ${pf.days}거래일(${pf.from.slice(2).replace(/-/g, ".")}~) 거래량을 가격대별로 쌓은 그림</p></div>
${dotsSvg(pf.vol, i => (pf.lo + (i + 0.5) * pf.w < px ? UP : DN), cut, "지금 " + money(px))}
<div class="oends"><span>가장 싼 거래<b style="color:var(--up)">${money(pf.lo)}</b></span><span style="text-align:right">가장 비싼 거래<b style="color:var(--down)">${money(pf.hi)}</b></span></div>
<dl class="orow"><div><dt>본 기간</dt><dd>${pf.days}일</dd></div><div><dt><span style="color:var(--up)">●</span> 수익 구간</dt><dd style="color:var(--up)">${pc(pf.profit)}</dd></div><div><dt><span style="color:var(--down)">●</span> 손실 구간</dt><dd style="color:var(--down)">${pc(1 - pf.profit)}</dd></div></dl>
<p class="onote">실제 투자자 평단가가 아니라 거래량으로 만든 추정입니다(하루 거래량을 그날 저가~고가에 고르게 나눔). 초록 = 지금 가격보다 아래에서 거래된 몫, 빨강 = 위에서 거래된 몫.</p></div>`);
    }
    const od = odOdds(rows, b.rsi, b.ma20, st.h);
    const wk = (h) => { const k = state.sym + ":" + h + ":" + rows.length; if (!(k in WK)) WK[k] = odWalk(rows, b.rsi, b.ma20, h); return WK[k]; }, w = od ? wk(st.h) : null;
    const wLine = w ? `<p class="osub" style="margin:0;padding:8px 10px;border-radius:10px;background:#13223A"><b>이 방식이 과거에 맞았나?</b> 그날까지 알던 자료만으로 ${w.n}번 시험해 보니 '오를 쪽/내릴 쪽' 방향을 ${(w.hit * 100).toFixed(0)}% 맞혔어요. 날짜가 겹치지 않게 ${w.nNo}번만 세면 ${(w.hitNo * 100).toFixed(0)}%이고, 95% 범위는 ${(w.ciLo * 100).toFixed(0)}~${(w.ciHi * 100).toFixed(0)}%예요(이 범위에 50%가 들어 있으면 동전 던지기와 구별이 안 돼요). 늘 더 많이 나온 쪽만 고르면 ${(w.base * 100).toFixed(0)}%예요 → ${(() => { const G = wxOf(rows, w, st.h).gr; return G && G.ok ? "<span style=\"color:var(--up)\">검증 세 가지(불확실성 구간 · 50% 구별 · 앞뒤 구간)를 모두 넘었어요</span>" : "<span style=\"color:var(--down)\">검증 약함 — " + (G ? G.why.join(" · ") : "판단 불가") + ". 참고만 하세요</span>"; })()}.</p>` : "";
    const wMore = w ? moreHtml(rows, w, st.h) : "";
    const chips = `<div class="ochips" role="group" aria-label="기간">${H.map(h => `<button type="button" data-h="${h}" aria-pressed="${h === st.h}">${h}일 뒤</button>`).join("")}</div>`;
    if (od) {
      const hg = odHist(od.list), lo = px * (1 + od.p10), hi = px * (1 + od.p90);
      const who = od.similar ? `지금과 비슷했던 ${od.n}번` : `지난 ${od.n}번(비슷한 날이 적어 전체)`;
      out.push(`<div class="odds" aria-label="오를 가능성"><div><h3>${who} 중 ${pc(od.up)}가 ${od.h}일 뒤 올랐어요</h3>
<p class="osub">비슷함 = RSI ${od.rsiNow != null ? od.rsiNow.toFixed(0) : "–"}±10 · 20일선 ${od.above ? "위" : "아래"} · 저장된 ${rows.length}일 기록에서 셈</p></div>${chips}
${dotsSvg(hg.cnt, i => ((i + 0.5) * hg.w - hg.m > 0 ? UP : DN), 0.5, "0% (지금)")}
<div class="oends"><span>떨어진 쪽<b style="color:var(--down)">−${(hg.m * 100).toFixed(0)}%</b></span><span style="text-align:right">오른 쪽<b style="color:var(--up)">+${(hg.m * 100).toFixed(0)}%</b></span></div>
<dl class="orow"><div><dt>중간값</dt><dd>${pctS(od.med)}</dd></div><div><dt>10~90%</dt><dd>${pctS(od.p10, 0)}~${pctS(od.p90, 0)}</dd></div><div><dt>전체 기간</dt><dd>${od.upAll != null ? pc(od.upAll) : "–"}</dd></div></dl>
<p class="osub">10~90% = 결과를 줄 세웠을 때 가운데 80%. 가격으로는 ${money(lo)} ~ ${money(hi)}</p>
${wLine}
${wMore}
<p class="onote">전체 기간 = 비슷함을 따지지 않고 모든 날을 셌을 때 오른 비율. 과거 기록을 센 것이지 앞날을 맞히는 예측이 아닙니다. 날짜 구간이 겹쳐 실제 표본은 더 적은 셈이고, ${rows.length < 300 ? "이 종목은 기록이 짧아 " : ""}시장 국면이 바뀌면 비율도 크게 달라집니다. 매수·매도 판단이 아닙니다.</p></div>`);
    } else out.push(`<div class="odds"><h3>오를 가능성</h3>${chips}<p class="osub">${st.h}일 뒤를 셀 만큼 기록이 길지 않습니다(저장 ${rows.length}일 — ${st.h}일짜리 구간이 겹치지 않게 4번 이상 들어가야 셉니다).</p></div>`);
    { const o = OP[state.sym] || {}; opLoad(state.sym, px); const R = o.res;
      if (R) {
        const kst = t => { const k = new Date(Date.parse(t) + 9 * 3600000); return (k.getUTCMonth() + 1) + "/" + k.getUTCDate() + " " + String(k.getUTCHours()).padStart(2, "0") + ":" + String(k.getUTCMinutes()).padStart(2, "0"); };
        const ex0 = e => (+e.slice(5, 7)) + "/" + (+e.slice(8, 10));
        const OF = R.St ? odOpFr(o.at, R.St, Date.now()) : null, OW = odOpWord(OF, !!R.St), PX = t => OW.px === "지금 가격" || t == null ? t : String(t).replace(/지금 가격(을|이|은|과)?/g, (m, j) => "기준가" + (j ? { "을": "를", "이": "가", "은": "는", "과": "와" }[j] : ""));   // PX(17:31 개발 작업): 계산 함수가 돌려준 이유 글(why)의 "지금 가격"도 기준가가 지금 값이 아니면 "기준가"로   // 기준가가 지금 값인지(정규장 밖·저장 종가면 "지금" 대신 "기준가")
        evLoad(); const rv = odRv(rows.map(x => x.c)), today = new Date(Date.now() - 5 * 3600000).toISOString().slice(0, 10);
        const evTxt = odEvts(EV.items, state.sym, today, R.exp);
        const dgDiff = R.upDg != null ? Math.abs(R.upDg - R.up) : null;
        // 계산 방법 견주기(고정 규칙 6-1·6-3): (가) 호가 민감도 범위 (나) 스큐 영향 (다) 통계적 신뢰구간 없음 — 세 가지를 따로 보인다. 숫자만 넣는다
        const C = R.cmp || {}, G = C.dg || {}, V = C.verdict, p0 = v => (v * 100).toFixed(0) + "%", rg = (a, b) => a != null && b != null ? ` <span style="color:var(--muted)">호가 범위 ${(a * 100).toFixed(0)}~${(b * 100).toFixed(0)}%</span>` : "";
        const cRow = (k, v, sub) => `<div style="display:grid;grid-template-columns:1fr auto;gap:2px 10px;align-items:baseline;font-size:13px;border-top:1px dashed var(--line);padding-top:6px"><span style="color:var(--soft)">${k}</span><b class="num">${v}</b>${sub ? `<span style="grid-column:1/-1;font-size:12px;color:var(--muted)">${sub}</span>` : ""}</div>`;
        const vTxt = !V ? "" : V.kind === "noise" ? "호가 폭 안의 차이 — 두 계산을 구분할 수 없어요" : V.kind === "skew" ? "스큐 영향 — 행사가별 IV 기울기로 설명되는 차이예요" : "설명 안 되는 차이 — 판단 보류" + OW.vNote;
        // ②′ 다듬은 콜 가격(규칙 6-2 ②, 2026-12-19 09:50 개발 작업): 숫자만 넣는다. 그림 = 다듬기 전 이웃 쌍 확률(회색 점)과 다듬은 뒤(파란 선)
        const M = C.sm || {}, sg1 = v => (v >= 0 ? "+" : "−") + Math.abs(v).toFixed(1);
        const Mw = C.smw || {}, hasW = Mw.p != null && Array.isArray(Mw.pts) && Mw.pts.length > 1;   // ②″ 호가 폭 가중(2026-12-19 10:11 개발 작업)
        const smSvg = () => { const lo = R.S * 0.85, hi = R.S * 1.15, inB = x => x.K >= lo && x.K <= hi; let P = M.pts.filter(inB), Q = M.rawPts.filter(inB); if (P.length < 4) { P = M.pts; Q = M.rawPts; }
          const W = 320, H = 112, L = 34, Rt = 8, Tp = 8, B = 20, k0 = P[0].K, k1 = P[P.length - 1].K, X = k => L + (k - k0) / ((k1 - k0) || 1) * (W - L - Rt), Y = v => Tp + (1 - Math.max(-0.04, Math.min(1.04, v))) * (H - Tp - B), f1 = v => v.toFixed(1);
          const grid = [0, 0.5, 1].map(v => `<line x1="${L}" x2="${W - Rt}" y1="${f1(Y(v))}" y2="${f1(Y(v))}" stroke="#2A3B55" stroke-width="1"${v === 0.5 ? ' stroke-dasharray="3 3"' : ""}/><text x="${L - 4}" y="${f1(Y(v) + 3.5)}" text-anchor="end" font-size="10" fill="#8E9BB0">${v * 100}%</text>`).join("");
          const sx = R.S >= k0 && R.S <= k1 ? `<line x1="${f1(X(R.S))}" x2="${f1(X(R.S))}" y1="${Tp}" y2="${H - B}" stroke="#FFFFFF" stroke-width="1" stroke-dasharray="2 3" opacity=".7"/><text x="${f1(Math.min(W - Rt - 12, Math.max(L + 12, X(R.S))))}" y="${H - 6}" text-anchor="middle" font-size="10" fill="#FFFFFF">${OW.now}</text>` : "";
          const dots = Q.map(x => `<circle cx="${f1(X(x.K))}" cy="${f1(Y(x.p))}" r="2.3" fill="${x.p < -0.04 || x.p > 1.04 ? "none" : "#8E9BB0"}" stroke="#8E9BB0" stroke-width="1"/>`).join("");
          const line = `<polyline fill="none" stroke="#7FB2FF" stroke-width="2" stroke-linejoin="round" points="${P.map(x => f1(X(x.K)) + "," + f1(Y(x.p))).join(" ")}"/>`
            + (hasW ? `<polyline fill="none" stroke="#F2B84B" stroke-width="1.6" stroke-dasharray="4 3" stroke-linejoin="round" points="${Mw.pts.filter(x => x.K >= k0 - 1e-9 && x.K <= k1 + 1e-9).map(x => f1(X(x.K)) + "," + f1(Y(x.p))).join(" ")}"/>` : "");
          return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="행사가별 '그 가격 위에 있을 확률' — 다듬기 전 점과 다듬은 뒤 선" style="display:block;width:100%;height:auto;max-width:520px">${grid}${sx}${dots}${line}<text x="${L}" y="${H - 6}" font-size="10" fill="#8E9BB0">${money(k0)}</text><text x="${W - Rt}" y="${H - 6}" text-anchor="end" font-size="10" fill="#8E9BB0">${money(k1)}</text></svg>
<p class="osub" style="margin:0;font-size:11.5px">회색 점 = 다듬기 전(이웃한 행사가끼리 그대로 계산) · 파란 선 = 다듬은 뒤(행사가가 오를수록 내려가기만 함)${hasW ? " · 노란 점선 = 호가 폭까지 반영해 다듬은 뒤(②″)" : ""} · 세로 점선 = ${OW.px}${OW.now === "기준가" ? "(" + money(R.S) + ")" : ""}. 가로 = 행사가, 세로 = 만기 때 그 가격 위에 있을 위험중립 확률.</p>`; };
        const smHtml = M.p != null ? cRow("②′ 다듬은 콜 가격으로", p0(M.p), OW.px + " ±25% 안 콜 " + M.n + "개의 중간가를 '행사가가 오를수록 싸지고, 싸지는 폭은 점점 줄어든다'는 모양에 맞게 가장 조금만 고친 뒤 이웃한 행사가끼리 계산 · 가장 많이 고친 곳: 행사가 " + money(M.movedK) + " 계약 " + money(M.moved) + (G.p != null ? " · ② 와의 차이 " + sg1((M.p - G.p) * 100) + "%p(" + (M.p >= G.lo - 1e-9 && M.p <= G.hi + 1e-9 ? "② 의 호가 범위 안" : "② 의 호가 범위 밖") + ")" : "") + (M.why ? " · " + PX(M.why) : ""))
          + (hasW ? cRow("②″ 호가 폭까지 반영해 다듬으면", p0(Mw.p), "같은 계약을 다듬되, 매수·매도 호가 폭이 좁은 계약(" + OW.px + " 근처)은 덜 고치고 폭이 넓은 계약을 더 고침(가중치 = 1 ÷ 호가 폭²) · 가장 많이 고친 곳: 행사가 " + money(Mw.movedK) + " 계약 " + money(Mw.moved) + " · 호가 밖으로 나간 계약 " + Mw.outQ + "개(②′ 는 " + M.outQ + "개) · ②′ 와의 차이 " + sg1((Mw.p - M.p) * 100) + "%p" + (Mw.why ? " · " + PX(Mw.why) : "")) : Mw.why && Mw.p == null ? cRow("②″ 호가 폭까지 반영해 다듬으면", "판단 불가", PX(Mw.why)) : "")
          + smSvg() + (M.outQ > 0 ? `<p class="osub" style="margin:0;color:var(--ma5)">고친 값이 매수~매도 호가 밖으로 나간 계약이 ${M.n}개 중 ${M.outQ}개예요. 호가끼리 서로 안 맞는 곳이 있다는 뜻이라 ②′ 도 참고만 하세요.</p>` : "")
          : M.why ? cRow("②′ 다듬은 콜 가격으로", "판단 불가", PX(M.why)) : "";
        const cmpHtml = `<div aria-label="계산 방법 견주기" style="display:flex;flex-direction:column;gap:6px"><p class="osub" style="margin:0"><b style="color:var(--ink)">계산 방법 견주기</b> — 같은 질문(만기 때 ${OW.px}보다 위일 확률)을 다른 방법으로</p>
${cRow("① 가운데 IV 하나로", p0(R.up), "N(d2), 행사가 " + money(C.atmK != null ? C.atmK : R.S) + " 계약의 IV" + (C.upLo != null ? " · 그 계약의 매수·매도 호가에서 이 화면이 거꾸로 구한 IV " + (C.ivBid * 100).toFixed(1) + "~" + (C.ivAsk * 100).toFixed(1) + "%로는 " + (C.upLo * 100).toFixed(1) + "~" + (C.upHi * 100).toFixed(1) + "%(호가 범위)" + (Math.abs((C.ivBid + C.ivAsk) / 2 - R.iv) > 0.01 ? " — 받은 IV(" + (R.iv * 100).toFixed(1) + "%)와 다른 것은 기준가 시각·금리 가정 차이로 보여요" : "") : " · 호가 범위 계산 불가"))}
${C.upSkew != null ? cRow("①′ IV 기울기(스큐) 반영", p0(C.upSkew), (C.slopeFit ? OW.px + " ±10% 계약들의 IV 직선 기울기" : "가운데 계약 양옆의 IV 기울기") + " · 행사가가 100달러 오를 때 IV " + (C.slope * 100 * 100 >= 0 ? "+" : "−") + Math.abs(C.slope * 100 * 100).toFixed(1) + "%p · ① 과의 차이 " + ((C.upSkew - R.up) * 100 >= 0 ? "+" : "−") + Math.abs((C.upSkew - R.up) * 100).toFixed(1) + "%p") : ""}
${G.p != null ? cRow("② 콜 가격 차이로", p0(G.p), "행사가 " + money(G.k1) + "~" + money(G.k2) + " 사이, 2칸 떨어진 쌍 ·" + rg(G.lo, G.hi)) : cRow("② 콜 가격 차이로", "판단 불가", PX(G.why) || "계산할 수 없음")}
${smHtml}
${V ? `<p class="osub" style="margin:0;${V.warn ? "color:var(--down)" : ""}">판정: ${vTxt} (② − ① = ${(V.diff * 100 >= 0 ? "+" : "−") + Math.abs(V.diff * 100).toFixed(0)}%p)${V.warn ? " · 두 값이 10%p 넘게 달라요. 옵션 가격을 덜 믿을 만한 때예요." : ""}</p>` : ""}
${G.breaks > 0 ? `<p class="osub" style="margin:0;color:var(--ma5)">호가 잡음 큼: 이웃한 행사가끼리 계산하면 확률이 거꾸로 뛰는 곳이 ${G.breaks}군데 있어요. 그래서 2칸 떨어진 쌍만 썼어요.</p>` : ""}
${G.stale > 0 ? `<p class="osub" style="margin:0">호가 시각이 기준가와 30분 넘게 달라 뺀 계약 ${G.stale}개.</p>` : ""}
<p class="osub" style="margin:0">호가 범위는 옵션 값을 매수 호가로 보느냐 매도 호가로 보느냐에 따른 차이일 뿐, 통계적 신뢰구간이 아니에요. 통계적 신뢰구간 없음(시장 가격 기반 값). 금리 4%·배당 0 가정.</p></div>`;
        // 꼬리 확률(규칙 6절): 수준마다 ② 풋·콜 가격 차이(호가 범위) · ① 가운데 IV 하나 · ①′ IV 기울기 반영 · 판정. 숫자만 넣는다
        const TL = R.tail, p1 = v => (v * 100).toFixed(v < 0.0995 ? 1 : 0) + "%";
        const tailRow = x => { const dn = x.side === "put", G2 = x.dg || {}, V2 = x.verdict, col = dn ? "var(--down)" : "var(--up)", mx = Math.max(0.01, ...TL.levels.map(y => Math.max(y.flat || 0, y.dg && y.dg.p || 0))), bw = v => Math.max(1, Math.round(v / mx * 100));
          const vt = !V2 ? "" : V2.kind === "noise" ? "호가 폭 안의 차이(구분 불가)" : V2.kind === "skew" ? "스큐 영향" : "설명 안 되는 차이(판단 보류)";
          return `<div style="display:grid;grid-template-columns:1fr auto;gap:3px 10px;align-items:baseline;font-size:13px;border-top:1px dashed var(--line);padding-top:6px"><span style="color:var(--soft)">${Math.abs(x.f * 100).toFixed(0)}% 넘게 ${dn ? "내려" : "올라"} <span class="num">${money(x.L)}</span> ${dn ? "아래" : "위"}</span><b class="num" style="color:${G2.p != null ? col : "var(--muted)"}">${G2.p != null ? p1(G2.p) : "판단 불가"}</b>
<span style="grid-column:1/-1;display:grid;grid-template-columns:4.6em 1fr;gap:3px 8px;align-items:center;font-size:11.5px;color:var(--muted)">${G2.p != null ? `<span>가격 차이</span><span style="height:6px;border-radius:3px;background:#2A3B55;overflow:hidden"><i style="display:block;height:100%;width:${bw(G2.p)}%;background:${col}"></i></span>` : ""}${x.flat != null ? `<span>IV 하나</span><span style="height:6px;border-radius:3px;background:#2A3B55;overflow:hidden"><i style="display:block;height:100%;width:${bw(x.flat)}%;background:var(--muted)"></i></span>` : ""}</span>
<span style="grid-column:1/-1;font-size:12px;color:var(--muted)">${G2.p != null ? (dn ? "풋" : "콜") + " 행사가 " + money(G2.k1) + "~" + money(G2.k2) + " · 호가 범위 " + p1(G2.lo) + "~" + p1(G2.hi) : (PX(G2.why) || "계산할 수 없음")}${x.flat != null ? " · 가운데 IV 하나로는 " + p1(x.flat) : ""}${x.skew != null ? " · IV 기울기 반영 " + p1(x.skew) : ""}${x.ivK != null ? " · 그 행사가 IV " + (x.ivK * 100).toFixed(0) + "%" : ""}${vt ? " · 판정: " + vt : ""}</span>${smLine(x, G2)}</div>`; };
        // 다듬은 값(2026-12-19 11:10 개발 작업): 그 쪽 계약 가격을 이치에 맞는 모양으로 가장 조금만 고친 뒤 계산한 값(②′) · 호가 폭 가중(②″). 숫자만 넣는다
        const smLine = (x, G2) => { const a = x.sm || {}, b = x.smw || {}; if (a.p == null && b.p == null) return (a.why || b.why) ? `<span style="grid-column:1/-1;font-size:12px;color:var(--muted)">다듬은 값: 판단 불가(${PX(a.why || b.why)})</span>` : "";
          const inQ = v => G2.p != null && G2.lo != null ? (v >= G2.lo - 1e-9 && v <= G2.hi + 1e-9 ? "호가 범위 안" : "호가 범위 밖") : "";
          const one = (t, m) => m.p == null ? t + " 판단 불가(" + (PX(m.why) || "계산할 수 없음") + ")" : t + " " + p1(m.p) + (inQ(m.p) ? "(" + inQ(m.p) + ")" : "") + " · 호가 밖으로 고친 계약 " + m.outQ + "개" + (m.why ? " · " + PX(m.why) : "");
          return `<span style="grid-column:1/-1;font-size:12px;color:var(--soft)">${one("다듬으면", a)} / ${one("호가 폭 가중으로 다듬으면", b)}</span>`; };
        const tDn = TL && TL.levels.find(x => x.f === -0.1), tUp = TL && TL.levels.find(x => x.f === 0.1), tBoth = tDn && tUp && tDn.dg.p != null && tUp.dg.p != null;
        const tailHtml = TL ? `<div aria-label="꼬리 확률" style="display:flex;flex-direction:column;gap:6px"><p class="osub" style="margin:0"><b style="color:var(--ink)">꼬리 확률</b> — ${ex0(R.exp)} 만기 때 ${OW.now}(${money(R.S)})보다 크게 벗어나 있을 위험중립 확률(실제 확률과 다를 수 있음)</p>
${TL.levels.map(tailRow).join("")}
${tBoth ? `<p class="osub" style="margin:0">10% 넘게 내려 있을 확률 ${p1(tDn.dg.p)} · 10% 넘게 올라 있을 확률 ${p1(tUp.dg.p)}(가격 차이 기준). 둘의 크기 차이는 옵션 시장이 어느 쪽 보험료를 더 비싸게 매겼는지를 보여 줄 뿐, 방향 예측이 아니에요.</p>` : ""}
<p class="osub" style="margin:0">아래쪽은 외가격 풋 ${TL.nPut}개, 위쪽은 외가격 콜 ${TL.nCall}개로 계산(호가가 얇거나 오래돼 뺀 계약 풋 ${TL.cutPut}·콜 ${TL.cutCall}개). 큰 숫자 = 2칸 떨어진 행사가의 가격 차이로 본 값, 회색 막대 = 가운데 IV(${(R.iv * 100).toFixed(0)}%) 하나만 쓴 값. "다듬으면" = 그 쪽 계약 가격 전체를 가격 이치(행사가에 따라 한 방향으로만, 점점 완만하게 변함)에 맞게 가장 조금만 고친 뒤 이웃 행사가끼리 본 값, "호가 폭 가중" = 호가 폭이 좁은 계약은 덜 고친 값. 호가 범위는 통계적 신뢰구간이 아니에요. 통계적 신뢰구간 없음(시장 가격 기반 값). 금리 4%·배당 0 가정, 미국형 조기행사 값은 반영하지 않았어요.</p></div>` : R.tailErr ? odSlot("tail", R.tailErr, "꼬리 확률 — ", "osub") : "";
        // 만기별 IV 곡선(2026-12-19 06:10): 가로 = 만기까지 일수(제곱근 눈금 — 가까운 만기가 몰리지 않게), 세로 = 지금 가격에서의 IV. 점 = 받은 IV, 세로 막대 = 호가 범위, 점선 = 최근 20일 실제 변동성(RV)
        const TM = R.term, termHtml = TM && TM.pts.length ? (() => {
          const P = TM.pts, W = 320, H = 132, l = 34, rgt = 8, tp = 10, bt = 24, vals = [];
          P.forEach(p => { vals.push(p.iv); if (p.ivLo != null) vals.push(p.ivLo, p.ivHi); });
          const vMin = Math.min(...vals), vMax = Math.max(...vals), rvIn = rv != null && rv >= vMin - 0.1 && rv <= vMax + 0.1; if (rvIn) vals.push(rv);   // RV 가 IV 들과 10%p 넘게 떨어져 있으면 눈금에 넣지 않고 가장자리에 화살표로 적는다(곡선이 납작해지지 않게)
          let y0 = Math.min(...vals), y1 = Math.max(...vals); const pad = Math.max(0.02, (y1 - y0) * 0.12); y0 = Math.max(0, y0 - pad); y1 += pad;
          const dMax = Math.max(...P.map(p => p.days)), X = d => l + Math.sqrt(Math.max(0, d)) / Math.sqrt(dMax || 1) * (W - l - rgt), Y = v => tp + (y1 - v) / ((y1 - y0) || 1) * (H - tp - bt);
          const earn = (EV.items || []).filter(e => e.kind === "earn" && e.sym === state.sym && e.date >= today).map(e => e.date).sort()[0];
          const eIdx = earn ? P.findIndex(p => p.exp >= earn) : -1, bump = new Set(TM.bumps || []);
          const ticks = [y0 + (y1 - y0) * 0.15, (y0 + y1) / 2, y1 - (y1 - y0) * 0.15].map(v => `<line x1="${l}" x2="${W - rgt}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}" stroke="#2A3B55" stroke-width="1"/><text x="${l - 4}" y="${(Y(v) + 3.5).toFixed(1)}" fill="#8E9BB0" font-size="9.5" text-anchor="end">${(v * 100).toFixed(0)}%</text>`).join("");
          const xl = [0, P.findIndex(p => p.exp === R.exp), P.length - 1].filter((i, k, a) => i >= 0 && a.indexOf(i) === k).map(i => `<text x="${X(P[i].days).toFixed(1)}" y="${H - 8}" fill="#8E9BB0" font-size="9.5" text-anchor="${i === 0 ? "start" : i === P.length - 1 ? "end" : "middle"}">${ex0(P[i].exp)}</text>`).join("");
          const rvL = rvIn ? `<line x1="${l}" x2="${W - rgt}" y1="${Y(rv).toFixed(1)}" y2="${Y(rv).toFixed(1)}" stroke="#F2B84B" stroke-width="1.2" stroke-dasharray="4 3"/>` : "";
          const rngs = P.filter(p => p.ivLo != null).map(p => `<line x1="${X(p.days).toFixed(1)}" x2="${X(p.days).toFixed(1)}" y1="${Y(p.ivHi).toFixed(1)}" y2="${Y(p.ivLo).toFixed(1)}" stroke="#7FB2FF" stroke-opacity=".45" stroke-width="3" stroke-linecap="round"/>`).join("");
          const path = P.map((p, i) => (i ? "L" : "M") + X(p.days).toFixed(1) + " " + Y(p.iv).toFixed(1)).join(" ");
          const dots = P.map((p, i) => `<circle cx="${X(p.days).toFixed(1)}" cy="${Y(p.iv).toFixed(1)}" r="${p.exp === R.exp ? 4 : 2.8}" fill="${bump.has(p.exp) ? "#F2B84B" : "#FFFFFF"}"${p.exp === R.exp ? ' stroke="#7FB2FF" stroke-width="2"' : ""}/>${i === eIdx ? `<text x="${X(p.days).toFixed(1)}" y="${(Y(p.iv) - 8).toFixed(1)}" fill="#FFD48A" font-size="9.5" text-anchor="middle">실적</text>` : ""}`).join("");
          const svg = `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="만기별 내재변동성 곡선" style="display:block;max-width:100%">${ticks}${rvL}${rngs}<path d="${path}" fill="none" stroke="#FFFFFF" stroke-opacity=".7" stroke-width="1.5"/>${dots}${xl}</svg>`;
          const f = P[0], z = P[P.length - 1], sh = TM.shape === "up" ? "먼 만기 IV 가 가까운 만기보다 높아요(" + (f.iv * 100).toFixed(0) + "% → " + (z.iv * 100).toFixed(0) + "%)" : TM.shape === "down" ? "가까운 만기 IV 가 먼 만기보다 높아요(" + (f.iv * 100).toFixed(0) + "% → " + (z.iv * 100).toFixed(0) + "%) — 가까운 기간에 큰 움직임을 더 비싸게 매기고 있다는 뜻" : "만기가 달라도 IV 가 거의 같아요(" + (f.iv * 100).toFixed(0) + "% → " + (z.iv * 100).toFixed(0) + "%, 차이 2%p 이내)";
          const rows = P.map(p => `<tr><td style="text-align:left;padding:4px 6px 4px 0">${ex0(p.exp)}${p.exp === R.exp ? " ●" : ""}</td><td style="padding:4px 6px">${p.days}일</td><td style="padding:4px 6px;color:var(--ink)">${(p.iv * 100).toFixed(1)}%</td><td style="padding:4px 0 4px 6px">${p.ivLo != null ? (p.ivLo * 100).toFixed(1) + "~" + (p.ivHi * 100).toFixed(1) + "%" : "–"}</td></tr>`).join("");
          return `<div aria-label="만기별 IV 곡선" style="display:flex;flex-direction:column;gap:6px"><p class="osub" style="margin:0"><b style="color:var(--ink)">만기별 IV 곡선</b> — ${OW.px}(${money(TM.S)})에서의 옵션 변동성을 만기마다</p>
${svg}
<p class="osub" style="margin:0">흰 점 = 받은 IV(${OW.px} 양옆 행사가 두 계약을 이은 값) · 파란 막대 = 그 계약들의 매수·매도 호가에서 이 화면이 거꾸로 구한 IV 범위 · ${rv == null ? "최근 20일 실제 변동성(RV) 없음" : rvIn ? `<span style="color:var(--ma5)">노란 점선</span> = 최근 20일 실제 변동성(RV ${(rv * 100).toFixed(0)}%)` : `최근 20일 실제 변동성(RV ${(rv * 100).toFixed(0)}%)은 IV 들과 10%p 넘게 ${rv > vMax ? "높아" : "낮아"} 그림 밖이에요`} · 테두리 점(●) = 위 확률에 쓴 만기${(TM.bumps || []).length ? " · 노란 점 = 양옆 만기보다 IV 가 3%p 넘게 높은 만기" : ""}${eIdx >= 0 ? " · '실적' = " + state.sym + " 실적 발표(" + ex0(earn) + ")가 처음 들어가는 만기" : ""}. 가로 눈금은 일수의 제곱근이에요.</p>
<p class="osub" style="margin:0">${sh}.</p>
<details style="font-size:12px;color:var(--muted)"><summary style="cursor:pointer;min-height:28px;color:var(--soft)">만기별 숫자 보기 (${P.length}개${TM.skipped.length ? " · 뺀 만기 " + TM.skipped.length + "개" : ""})</summary><table class="num" style="width:100%;border-collapse:collapse;font-size:12px;text-align:right"><thead><tr><th style="text-align:left;font-weight:500;padding:4px 6px 4px 0">만기</th><th style="font-weight:500;padding:4px 6px">남은 일</th><th style="font-weight:500;padding:4px 6px">IV</th><th style="font-weight:500;padding:4px 0 4px 6px">호가 범위</th></tr></thead><tbody>${rows}</tbody></table>
${TM.skipped.length ? `<p class="osub" style="margin:4px 0 0">뺀 만기: ${TM.skipped.map(s => ex0(s.exp) + "(" + PX(s.why) + ")").join(", ")}</p>` : ""}<p class="osub" style="margin:4px 0 0">호가가 얇거나 오래돼 뺀 계약 ${TM.dropped}개. 받은 IV 가 호가 범위 밖이면 기준가 시각·금리 가정(4%, 배당 0) 차이로 보여요.</p></details>
<p class="osub" style="margin:0">IV 는 옵션 가격에 담긴 '앞으로의 흔들림' 값이고, 곡선 모양은 방향(오를지 내릴지)을 말해 주지 않아요. 호가 범위는 통계적 신뢰구간이 아니에요.</p></div>`; })()
          : R.termErr ? odSlot("term", R.termErr, "만기별 IV 곡선 — ", "osub")
          : TM ? `<p class="osub" style="margin:0"><b style="color:var(--ink)">만기별 IV 곡선</b> — 판단 불가(${TM.skipped.length ? TM.skipped.slice(0, 3).map(s => ex0(s.exp) + " " + PX(s.why)).join(", ") : "쓸 수 있는 만기 없음"})</p>` : "";
        const ex = (+R.exp.slice(5, 7)) + "/" + (+R.exp.slice(8, 10)), lv = [-0.15, -0.075, 0, 0.075, 0.15].map(f => R.pts.reduce((b, x) => (Math.abs(x.K - R.S * (1 + f)) < Math.abs(b.K - R.S * (1 + f)) ? x : b), R.pts[0])).filter((x, i, a) => a.findIndex(y => y.K === x.K) === i);
        const bars = lv.map(x => `<div style="display:grid;grid-template-columns:5.2em 1fr 3em;gap:8px;align-items:center;font-size:13px"><span class="num" style="color:var(--soft)">${money(x.K)}</span><span style="height:8px;border-radius:4px;background:#2A3B55;overflow:hidden"><i style="display:block;height:100%;width:${Math.max(1, Math.round(x.p * 100))}%;background:${x.K >= R.S ? "var(--up)" : "var(--ma20)"}"></i></span><b class="num" style="text-align:right">${(x.p * 100).toFixed(0)}%</b></div>`).join("");
        out.push(`<div class="odds" aria-label="옵션 시장이 본 확률"><div><h3>옵션 시장은 ${ex} 만기 때 ${OW.now}(${money(R.S)})보다 위에 있을 확률을 ${(R.up * 100).toFixed(0)}%로 봐요</h3>
<p class="osub">${state.sym} 콜옵션 ${R.pts.length}개(호가가 얇은 ${R.dropped}개 뺌)의 내재변동성 · 만기까지 ${R.days}일 · 가운데 IV ${(R.iv * 100).toFixed(0)}% · 기준가 ${R.St ? kst(R.St) + " 한국시간 " + (odOpFr((OP[state.sym] || {}).at, R.St, Date.now()).off ? "정규장 밖 마지막 체결" : "체결(15분 늦음)") : date + " 종가"}</p></div>${(() => { const F = R.St ? odOpFr((OP[state.sym] || {}).at, R.St, Date.now()) : null; return F && F.off ? `<p class="osub" style="margin:0;color:var(--ma5)">⚑ 기준가(${money(R.S)})는 계산 때보다 ${F.lagAgo} 전에 체결된 정규장 밖 마지막 가격이에요 — 그사이 시간외 가격이 움직였을 수 있고, 옵션 호가도 정규장이 열려야 새로 바뀌어요.</p>` : ""; })()}
${evTxt.length ? `<p class="osub" style="margin:0;padding:6px 10px;border-radius:10px;background:#3A2A12;color:#FFD48A">⚑ 만기 전에 큰 일정이 끼어 있어요: ${evTxt.join(", ")} — 발표 날 크게 움직일 가능성까지 옵션 값에 들어 있어요</p>` : ""}
<p class="osub" style="margin:0">각 가격 위에 있을 확률</p>${bars}
<dl class="orow"><div><dt>옵션 변동성(IV)</dt><dd>${(R.iv * 100).toFixed(0)}%</dd></div><div><dt>최근 20일 실제(RV)</dt><dd>${rv != null ? (rv * 100).toFixed(0) + "%" : "–"}</dd></div><div><dt>IV − RV</dt><dd style="color:${rv != null && R.iv - rv > 0.05 ? "var(--down)" : "var(--ink)"}">${rv != null ? ((R.iv - rv) * 100 > 0 ? "+" : "") + ((R.iv - rv) * 100).toFixed(0) + "%p" : "–"}</dd></div></dl>
<p class="osub" style="margin:0">${rv != null ? (R.iv > rv + 0.05 ? "옵션 시장이 최근 실제 움직임보다 더 크게 흔들릴 것으로 값을 매기고 있어요(보험료가 비싼 편). 이럴 때 아래 80% 범위는 실제보다 넓게 나오기 쉬워요." : R.iv < rv - 0.05 ? "옵션 시장이 최근 실제 움직임보다 덜 흔들릴 것으로 보고 있어요." : "옵션 변동성과 최근 실제 변동성이 비슷해요.") : ""}</p>
${cmpHtml}
${tailHtml}
${termHtml}
<dl class="orow"><div><dt>가운데 값</dt><dd>${money(R.med)}</dd></div><div><dt>80% 범위 아래${R.est ? " (추정)" : ""}</dt><dd>${money(R.lo80)}</dd></div><div><dt>80% 범위 위${R.est ? " (추정)" : ""}</dt><dd>${money(R.hi80)}</dd></div></dl>
${(pcLoad(state.sym), pcHtml(state.sym))}
<p class="onote">옵션 가격에 담긴 변동성으로 계산한 '위험중립 확률'입니다(Black-Scholes N(d2), 금리 4% 가정). 실제로 일어날 확률과 다를 수 있고, 옵션 호가는 Alpaca 무료 참고값(indicative)이라 증권사 화면과 조금 다릅니다. 매수·매도 판단이 아닙니다.</p></div>`);
      } else out.push(`<div class="odds"><h3>옵션 시장이 본 확률</h3>${odBad(o.err) ? odSlot("op", o.err, "", "osub") : `<p class="osub${o.err ? " uierr" : ""}">${o.err ? String(o.err).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])) : "옵션 가격을 받는 중…"}</p>`}</div>`);
    }
    { snLoad(); const G = odSnState(SN, state.sym, Date.now()), T = G.kind === "ok" ? SN.data.tickers[state.sym] : null;
      const snAge = G.ageH == null ? "" : G.ageH < 1 ? "1시간 안" : G.ageH < 48 ? Math.round(G.ageH) + "시간 전" : Math.round(G.ageH / 24) + "일 전";
      const snWhen = G.at ? new Date(G.at + 9 * 3600000).toISOString().slice(5, 16).replace("-", "/").replace("T", " ") + " 한국시간 받음" : "받은 시각 모름";
      if (!T) {   // 15:30: 예전에는 자료가 없거나 파일을 못 읽으면 카드가 통째로 사라져 이유를 알 수 없었다
        const line = G.kind === "loading" ? `<p class="osub">뉴스 분위기 자료를 불러오는 중…</p>`
          : G.kind === "fail" ? `<p class="osub uierr">뉴스 분위기 자료 파일(data/sentiment.json)을 읽지 못했습니다 — 페이지를 다시 열면 다시 읽습니다.</p>`
          : `<p class="osub uierr">${state.sym} 은(는) 아직 뉴스 분위기 자료가 없습니다 — 자료는 하루 한 번 관심종목 주식만 새로 씁니다(ETF 는 없음).</p><p class="onote">자료가 있는 종목: ${G.have.join(", ") || "없음"} · ${snWhen}${snAge ? "(" + snAge + ")" : ""} · 출처 Bigdata.com</p>`;
        out.push(`<div class="odds" aria-label="뉴스 분위기"><h3>뉴스 분위기</h3>${line}</div>`);
      }
      if (T) {
        const [tl, tc] = odSnTone(T.cur), pos = v => ((v + 1) / 2 * 100).toFixed(1), zl = odSnVol(T.att_z1m);
        const esc = x => String(x).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
        const item = n => `<li style="display:grid;grid-template-columns:3.2em 1fr;gap:8px;font-size:13px;line-height:1.4"><b class="num" style="color:${n.sent > 0 ? "var(--up)" : "var(--down)"}">${n.sent > 0 ? "+" : ""}${n.sent.toFixed(2)}</b><span>${n.url && /^https:\/\//.test(n.url) ? `<a href="${esc(n.url)}" target="_blank" rel="noopener" style="color:var(--ink)">${esc(n.title)}</a>` : esc(n.title)}<br><span style="color:var(--muted);font-size:11px">${esc(n.src)} · ${esc(n.date)}</span></span></li>`;
        const good = T.news.filter(n => n.sent > 0).slice(0, 3), bad = T.news.filter(n => n.sent < 0).slice(0, 3);
        out.push(`<div class="odds" aria-label="뉴스 분위기"><div><h3>뉴스 분위기는 지금 <span style="color:${tc}">${tl}</span>이에요 (${T.cur > 0 ? "+" : ""}${T.cur.toFixed(2)})</h3>
<p class="osub">${esc(T.summary_ko)}</p></div>
${G.stale ? `<p class="osub uierr" style="margin:0">⚑ ${snAge} 자료입니다(하루 한 번 새로 쓰는데 늦어짐) — 지금 분위기와 다를 수 있어요.</p>` : ""}
<div style="position:relative;height:28px;margin:4px 6px 0"><div style="position:absolute;top:11px;left:0;right:0;height:6px;border-radius:3px;background:linear-gradient(90deg,var(--down),#2A3B55 45%,#2A3B55 55%,var(--up))"></div>
<div title="1주 평균" style="position:absolute;top:6px;left:calc(${pos(T.base)}% - 1px);width:2px;height:16px;background:var(--soft)"></div>
<div title="지금" style="position:absolute;top:5px;left:calc(${pos(T.cur)}% - 9px);width:18px;height:18px;border-radius:50%;background:#FFFFFF;border:3px solid ${tc}"></div></div>
<div class="oends" style="margin-top:-4px"><span>−1 부정</span><span>0</span><span>+1 긍정</span></div>
<dl class="orow"><div><dt>1주 평균</dt><dd>${T.base > 0 ? "+" : ""}${T.base.toFixed(2)}</dd></div><div><dt>방향</dt><dd style="color:${T.mom > 0.02 ? "var(--up)" : T.mom < -0.02 ? "var(--down)" : "var(--ink)"}">${T.mom > 0.02 ? "좋아지는 중" : T.mom < -0.02 ? "나빠지는 중" : "그대로"}</dd></div><div><dt>보도량</dt><dd style="font-size:13px">${zl}</dd></div></dl>
${good.length ? `<p class="osub" style="margin:0;color:var(--up)">긍정 기사</p><ul style="margin:0;padding:0;list-style:none;display:grid;gap:8px">${good.map(item).join("")}</ul>` : ""}
${bad.length ? `<p class="osub" style="margin:0;color:var(--down)">부정 기사</p><ul style="margin:0;padding:0;list-style:none;display:grid;gap:8px">${bad.map(item).join("")}</ul>` : ""}
<p class="onote">출처: <a href="https://bigdata.com" target="_blank" rel="noopener" style="color:var(--soft)">Bigdata.com</a> 감성 보고서(최근 90일 뉴스, ${esc(SN.data.collected_at_kst)} 한국시간 받음). 점수는 기사 어조를 −1~+1 로 잰 값이고, 숫자는 기사별 어조예요. 매수·매도 판단이 아닙니다.</p></div>`);
      }
    }
    { // 신호 모아보기 — 위 카드들과 차트 탭 지표를 한 줄씩. 합쳐서 점수를 매기거나 예측하지 않고, 방향이 어떻게 섞였는지만 보여 준다
      const c = rows.map(x => x.c), L = c.length - 1, ma = n => L >= n - 1 ? c.slice(L - n + 1).reduce((a, x) => a + x, 0) / n : null, m20 = b.ma20[L], m20p = b.ma20[L - 5], m60 = ma(60), r = b.rsi[L];
      const dFr = date + " 종가";
      const sg = [], add = (g, name, dir, val, fr) => sg.push({ g, name, dir, val, fr });
      if (m20 != null && m60 != null) add(0, "추세", px > m20 && px > m60 ? 1 : px < m20 && px < m60 ? -1 : 0, "20일선 " + (px > m20 ? "위" : "아래") + " · 60일선 " + (px > m60 ? "위" : "아래"), dFr);
      if (m20 != null && m20p != null) { const sl = m20 / m20p - 1; add(0, "20일선 기울기", sl > 0.005 ? 1 : sl < -0.005 ? -1 : 0, "5일 전보다 " + pctS(sl), dFr); }
      if (r != null) add(0, "탄력(RSI 14)", r > 55 ? 1 : r < 45 ? -1 : 0, r.toFixed(0) + (r >= 70 ? " · 과열권" : r <= 30 ? " · 침체권" : ""), dFr);
      const o20 = odOdds(rows, b.rsi, b.ma20, 20), w20 = o20 ? wk(20) : null;
      if (o20) add(0, "과거 비슷한 날", o20.up > 0.55 ? 1 : o20.up < 0.45 ? -1 : 0, "20일 뒤 오른 비율 " + pc(o20.up) + (() => { const G = w20 ? wxOf(rows, w20, 20).gr : null; return !G ? " · 검증 판단 불가" : G.ok ? " · 검증 통과" : " · 검증 약함(" + G.why[0] + ")"; })(), dFr);
      const R = (OP[state.sym] || {}).res; if (R && R.up != null) { const OF = odOpFr((OP[state.sym] || {}).at, R.St, Date.now()); add(2, "옵션 시장", R.up >= 0.52 ? 1 : R.up <= 0.48 ? -1 : 0, (+R.exp.slice(5, 7)) + "/" + (+R.exp.slice(8, 10)) + " 만기 위에 있을 확률 " + (R.up * 100).toFixed(0) + "%", OF.stale ? "⚑ " + OF.fr + " — " + OF.why.join(" · ") : OF.fr); if (OF.stale) sg[sg.length - 1].old = 1; }   // 16:31: 기준가 체결 시각·계산 시각, 오래됐으면 ⚑
      if (pf) add(1, "매물대", pf.profit > 0.6 ? 1 : pf.profit < 0.4 ? -1 : 0, "아래서 거래된 몫 " + pc(pf.profit) + (pf.profit < 0.4 ? " · 위에 쌓인 매물 많음" : ""), dFr);
      { const G = odSnState(SN, state.sym, Date.now()), T = G.kind === "ok" ? SN.data.tickers[state.sym] : null;   // 15:52: 받은 지 36시간 넘은 자료면 ⚑ 와 노란 글자로 받은 날짜를 강조
        if (T) { const F = odSnFr(G); add(3, "뉴스 분위기", T.cur >= 0.1 ? 1 : T.cur <= -0.1 ? -1 : 0, (T.cur > 0 ? "+" : "") + T.cur.toFixed(2) + (T.mom > 0.02 ? " · 좋아지는 중" : T.mom < -0.02 ? " · 나빠지는 중" : ""), F.stale ? "⚑ " + F.fr + " — 오래된 자료" : F.fr); if (F.stale) sg[sg.length - 1].old = 1; } }
      try { const kx = JSON.parse(localStorage.getItem("cal-kx") || "null"), e = kx && kx.ev && kx.ev.KXFEDDECISION && kx.ev.KXFEDDECISION[0];
        if (e && typeof kxExclusive === "function") { const KF = odKxFr(kx.at, e.m[0] && e.m[0].close_time, Date.now()), x = kxExclusive(e.m), t = x[0], cut = /인하/.test(t.label), hike = /인상/.test(t.label); add(2, "다음 FOMC 확률", t.p > 0.5 ? (cut ? 1 : hike ? -1 : 0) : 0, t.label + " " + (t.p * 100).toFixed(0) + "% · " + kxEtDay(e.m[0].close_time).slice(5).replace(/^0/, "").replace("-0", "/").replace("-", "/"), (F => F.past ? "⚑ " + F.fr + " — 이미 지난 회의 값(일정 탭을 열면 새로 받음)" : F.stale ? "⚑ " + F.fr + " — 오래된 자료(일정 탭을 열면 새로 받음)" : F.fr)(KF)); if (KF.stale) sg[sg.length - 1].old = 1; } } catch (e) {}
      if (sg.length >= 3) {
        const nU = sg.filter(x => x.dir > 0).length, nD = sg.filter(x => x.dir < 0).length, nN = sg.length - nU - nD;
        const icon = d => d > 0 ? `<b style="color:var(--up)">▲</b>` : d < 0 ? `<b style="color:var(--down)">▼</b>` : `<b style="color:var(--muted)">–</b>`;
        out.unshift(`<div class="odds" aria-label="신호 모아보기"><div><h3>신호 ${sg.length}개(독립된 묶음 ${new Set(sg.map(x => x.g)).size}개) 중 오를 쪽 <span style="color:var(--up)">${nU}</span> · 내릴 쪽 <span style="color:var(--down)">${nD}</span> · 중립 ${nN}</h3>
<p class="osub">${state.sym} ${date} 종가 기준 지표와 아래 카드들을 한눈에 모았어요</p></div>
${sg.some(x => x.old) ? `<p class="osub" style="margin:0;color:var(--ma5)">⚑ 오래된 자료로 만든 신호 ${sg.filter(x => x.old).length}개가 섞여 있어요(⚑ 표시 줄) — 지금 상황과 다를 수 있어요.</p>` : ""}
<div style="display:flex;height:10px;border-radius:5px;overflow:hidden;background:#2A3B55"><i style="width:${nU / sg.length * 100}%;background:var(--up)"></i><i style="width:${nN / sg.length * 100}%;background:#4A5B75"></i><i style="width:${nD / sg.length * 100}%;background:var(--down)"></i></div>
${["가격·추세 (모두 같은 가격 기록에서 나온 신호라 서로 겹쳐요)", "수급·매물", "시장이 매긴 확률", "뉴스·분위기"].map((gn, gi) => { const L2 = sg.filter(x => x.g === gi); return L2.length ? `<p class="osub" style="margin:4px 0 0;font-weight:600;color:var(--ink)">${gn}</p><ul style="margin:0;padding:0;list-style:none;display:grid;gap:6px">${L2.map(x => `<li style="display:grid;grid-template-columns:1.2em 7.5em 1fr;gap:8px;font-size:13px;align-items:baseline">${icon(x.dir)}<span style="color:var(--soft)">${x.name}</span><span>${x.val}${x.fr ? ` <span style="color:${x.old ? "var(--ma5)" : "var(--muted)"};font-size:11px">· ${x.fr}</span>` : ""}</span></li>`).join("")}</ul>` : ""; }).join("")}
<p class="onote">신호 수는 방향이 어떻게 섞였는지 보여 줄 뿐, 더해서 앞날을 맞히는 점수가 아니에요. 신호마다 기준이 다르고(▲▼ 기준은 이 화면이 정한 값), 서로 겹치는 정보도 있어요. 매수·매도 판단이 아닙니다.</p></div>`);
      }
    }
    box.innerHTML = out.join(""); odSwap();
    try { if (typeof window.sycFresh === "function") window.sycFresh(); } catch (e) { /* 요약 글은 다음에 다시 만든다 */ }   // 옵션 · 뉴스 분위기 값이 새로 오면 "이 종목 요약 복사" 글도 새로
  }
  // "이 종목 요약 복사"(symcopy.js)가 읽는 값. 새로 받지 않고 이 화면이 이미 받아 둔 것만 넘긴다(커넥터 호출 0)
  function give(sym, now = Date.now()) {
    const o = OP[sym] || {}, R = o.res || null, b = typeof books !== "undefined" ? books[sym] : null, G = odSnState(SN, sym, now), T = G.kind === "ok" ? SN.data.tickers[sym] : null;
    return { op: { state: R ? "ok" : o.err ? "err" : "busy", res: R, F: R ? odOpFr(o.at, R.St, now) : null, rv: b ? odRv(b.rows.filter(x => !x.live).map(x => x.c)) : null, ev: R ? odEvts(EV.items, sym, new Date(now - 5 * 3600000).toISOString().slice(0, 10), R.exp) : [], evOk: !!EV.items },
      mood: { kind: G.kind, T, F: odSnFr(G), tone: T ? odSnTone(T.cur)[0] : "", vol: T && typeof T.att_z1m === "number" ? odSnVol(T.att_z1m) : "" } };
  }
  addEventListener("cal-kx", () => { try { paint(); } catch (e) {} });
  window.odds = { paint, give, odProfile, odOdds, odHist };
  if (typeof render === "function") { const r0 = render; render = function () { const v = r0.apply(this, arguments); try { paint(); } catch (e) { console.log("odds", e); } return v; }; }
  try { paint(); } catch (e) {}
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => { try { odSwap(); } catch (e) {} });   // 첫 그림은 topbar.js 보다 먼저라 그때 한 번 더
})();
