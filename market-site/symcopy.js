// symcopy.js — 차트 탭 "한눈에 보기" 카드 안 "이 종목 요약 복사" (2026-12-25 개발 작업).
// 보고 있는 종목 하나의 값(종가 · 지금 가격 · 기간 등락 · QQQ 와 견주기 · 1년 범위 · 이동평균선 · RSI · MACD · 볼린저 밴드 · ATR · 거래량 · 실적 · 다음 일정 · 옵션 시장 · 뉴스 분위기 · 내 브리핑)을 글 하나로 모아 복사한다. 메모나 Claude 대화에 붙여 넣을 때 쓴다.
// 새 셈법은 없다. 이미 있는 함수를 부른다 — glance.js glRange · glNext · glDays · glWeekday, flipview.js flpState, indicators.js atrOf · volAvgOf, volroll.js vrlSeries, cmpexport.js cxpPct · cxpFill · cxpSource, 안내 문구 XEX_FOOT(xexport.js).
// 확정된 일봉만 쓴다(live 행 제외). 지금 가격은 watchnow.js 가 이미 받아 둔 값을 trailview.js trlLiveOf 의 규칙(6시간 안 · 마지막 종가 뒤 · 분할 의심 없음)으로 거른 것만 한 줄 넣고, 지표는 지금 가격으로 다시 셈하지 않는다.
// ETF 는 이름 줄 아래에 종류 한 줄(glance.js glEtfKind, 2026-12-26 22:11) — "운용사 공식 분류 아님" 글과 함께.
// 그 아래 총보수 한 줄(2026-12-27 05:10, sycFee): 값은 explore.js xFeeOf(= etfkind.js EKF, 확인된 출처만). 파일은 ETF 요약을 펼칠 때 한 번만 읽고(sycFeeEnsure), 다 읽으면 글을 다시 채운다.
// 캔들 모양 묶음(2026-12-28 02:10 개발 작업, sycCdl): candle.js 의 cdlTable · cdlShape 를 그대로 불러 마지막 봉 모양 · 그 모양 뒤 5거래일(최근 1년) · 최근 30거래일에 나온 모양 수를 적는다. 모양 기준 · 셈은 candle.js 그대로(새 정의 없음).
// 주봉 뒤 1 · 4주 한 줄(2026-12-28 05:31 개발 작업, sycCdlWkFwd): 주봉 한 줄 바로 다음에 candle.js cdlWkFwd(끝난 주 전체)로 마지막 끝난 주 모양이 나온 주 뒤 1주 · 4주 등락을 적는다(차트 탭 "주봉 모양이 나온 주 뒤 1 · 4주" 표와 같은 값, 새 기준 없음).
// 주봉 캔들 한 줄(2026-12-28 03:10 개발 작업, sycCdlWk): 캔들 묶음의 "최근 N거래일에 나온 모양" 다음에 candle.js cdlWeek 의 이번 주 · 끝난 주 모양과 끝난 주 최근 52주 모양별 번 수를 한 줄로 적는다(차트 탭 #chartCdlWk 와 같은 값).
// 크게 오른 날 · 내린 날 뒤 묶음(2026-12-29 15:50 개발 작업, sycBmv): 캔들 묶음 다음 칸. bigmove.js bmvTable(최근 1년 · 발표 날 포함) · bmvWkTable(끝난 주) 결과를 글로만 옮김(새 기준 없음).
// 수익과 흔들림 묶음(2026-12-30 09:31 개발 작업, sycRkr): 등락 분포 칸 다음. riskret.js rkrStats · rkrUw(최근 1년) 결과를 글로만 옮김(새 기준 없음).
// MFI 묶음(2026-12-30 22:31 개발 작업, sycMfz): 수익과 흔들림 칸 다음. mfizone.js mfzTable(최근 1년) 결과를 글로만 옮김(새 기준 없음).
// 밤사이 갭 묶음(2026-12-31 16:10 개발 작업, sycGap): 다음 날 칸 다음. gap.js gpsDays · gpsStats · gpsRegime(최근 1년, 시장 장세는 SPY → 없으면 QQQ 200일선, volside.js vsdMktPick) 결과를 글로만 옮김(새 기준 없음).
// 등락 분포 묶음(2026-12-30 05:11 개발 작업, sycRtd): 다음 날 칸 다음. retdist.js rtdRets · rtdStats · rtdPlace · rtdShape(최근 1년) 결과를 글로만 옮김(새 기준 없음).
// 다음 날 묶음(2026-12-29 23:11 개발 작업, sycNxd): 크게 오른 날 칸 다음. nextday.js nxdCond · nxdAcf · nxdVr · nxdMkt · nxdVolMkt · nxdCondReg(최근 1년) 결과를 글로만 옮김(새 기준 없음).
// 같은 테마 ETF 줄(2026-12-28 14:50 개발 작업, sycThemeEtf): "내 브리핑" 칸 끝에 보고서 탭에서 이미 받은 테마 ETF 일봉(rptetf.js window.rteGot)으로 기준일 뒤 등락 · 같은 구간 QQQ · 이 종목과 차이. 받기 전이면 받는 곳 안내 한 줄.
// 평균 단가 · 주식 수 · 손익 · 메모 같은 내 보유 값은 넣지 않는다(다른 곳에 붙여 넣는 글이라서). 점수 · 추천 · 예측도 만들지 않는다(고정 규칙 1-6).
// 옵션 시장 · 뉴스 분위기(2026-12-25 20시대 개발 작업)는 odds.js 의 window.odds.give 가 넘기는, 그 화면이 이미 받아 둔 값이다. 고정 규칙 6-6 에 걸리면(정규장 밖이라 호가가 오래됨 · 가까운 계약 없음) 확률 대신 "판단 불가(이유)"를 적는다.
// "질문도 붙이기"는 글 맨 앞에 Claude 에게 물을 말을 더할 뿐, 이 화면이 Claude 를 부르지는 않는다. 커넥터 호출 0, 저장하는 값 0.
// glance.js 의 paint 가 카드를 다시 그릴 때마다 window.sycGive(카드 몸통, 자료)를 부른다. sycText · sycBack 은 node 로 테스트할 수 있다(전역 함수들을 먼저 넣어 줄 것).
const SYC_SPANS = [["5거래일", 5], ["1개월(22거래일)", 22], ["3개월(63거래일)", 63], ["1년(252거래일)", 252]];
const SYC_ASK = "아래 값만 근거로 이 종목의 지금 상태를 정리해 줘. ① 확인된 사실 ② 서로 어긋나는 점 ③ 더 확인할 것 순서로 짧게. 기준일이 오래됐으면 먼저 알려 주고, 사실과 추정을 구분해 줘. 매수·매도 결론과 가격 예측은 빼 줘.";
const sycRows = rows => (Array.isArray(rows) ? rows : []).filter(x => x && !x.live && typeof x.d === "string" && isFinite(x.c) && x.c > 0);
// n 거래일 전 종가 대비 등락 %와 그 시작 날. 같은 두 날의 QQQ 종가가 둘 다 있을 때만 QQQ 등락 q 도
function sycBack(R, n, Q) {
  const L = R.length - 1; if (L < n) return null;
  const a = R[L - n], z = R[L], at = d => { const x = Q && Q.find(r => r.d === d); return x ? x.c : null; }, qa = at(a.d), qz = at(z.d);
  return { from: a.d, pct: (z.c / a.c - 1) * 100, q: qa && qz ? (qz / qa - 1) * 100 : null };
}
const sycUsd = v => (v < 0 ? "\u2212$" : "$") + Math.abs(v).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const sycEok = t => (t.val < 0 ? "\u2212$" : "$") + (Math.abs(t.val) / 1e8).toLocaleString("en-US", { maximumFractionDigits: Math.abs(t.val) >= 1e11 ? 0 : 1 }) + "억";
// 옵션 확률을 적을 수 없는 이유(고정 규칙 6-6). 적어도 되면 "" — op = odds.js give().op
function sycOpStop(op) {
  const R = op.res, C = R.cmp || {}, g = C.dg || {};
  if (!(R.S > 0) || R.up == null) return "기준가나 확률 값이 없음";
  if (R.days <= 5) return "만기가 5일 안";
  if (!R.St) return "기준가 체결 시각을 모름(저장 종가)";
  if (op.F && op.F.off) return "정규장 밖 — 기준가가 계산 때보다 " + op.F.lagAgo + " 전 체결";
  if (C.atmK == null || Math.abs(C.atmK / R.S - 1) > 0.05) return "기준가 ±5% 안에 쓸 계약이 없음";
  if (g.p == null) return g.why || "콜 가격 차이로 견줄 수 없음";
  return g.n < 5 ? "쓸 수 있는 계약이 5개 미만" : "";
}
// 옵션 시장 줄들. (가) 호가 범위 (나) 스큐 영향 (다) 통계적 신뢰구간 없음을 나눠 적는다(고정 규칙 6-1)
function sycOpt(op) {
  if (!op) return ["아직 읽지 못함"]; const R = op.res, L = [], p = v => (v * 100).toFixed(0) + "%";
  if (op.state === "busy") return ["옵션 값을 아직 받지 못함"]; if (op.state === "err" || !R) return ["옵션 값을 받지 못함"];
  const C = R.cmp || {}, g = C.dg || {}, V = C.verdict, why = sycOpStop(op);
  L.push(R.exp + " 만기(" + R.days + "일 뒤) 콜옵션 · 기준가 " + sycUsd(R.S) + "(" + op.F.fr.replace(/^기준가 /, "") + ", 한국시간)");
  if (why) L.push("위에 있을 확률: 판단 불가(" + why + ")");
  else {
    L.push("만기 때 기준가보다 위에 있을 위험중립 확률: 가운데 IV 하나로 " + p(R.up) + (C.upLo != null ? "(호가 범위 " + (C.upLo * 100).toFixed(1) + "~" + (C.upHi * 100).toFixed(1) + "%)" : "") + (C.upSkew != null ? " · IV 기울기(스큐) 반영 " + p(C.upSkew) : "") + " · 콜 가격 차이로 " + p(g.p) + "(호가 범위 " + p(g.lo) + "~" + p(g.hi) + ")");
    if (V) L.push("두 계산의 차이: " + (V.kind === "noise" ? "호가 폭 안이라 구분 불가" : V.kind === "skew" ? "스큐 영향" : "설명 안 됨 — 판단 보류") + (V.warn ? " · 10%p 넘게 달라 덜 믿을 만함" : "") + (g.breaks > 0 ? " · 호가 잡음 큼" : "") + (g.hi - g.lo > 0.5 ? " · 콜 가격 차이의 호가 범위가 50%p 를 넘어 그 값은 근거가 약함" : ""));
    L.push("80% 범위" + (R.est ? "(일부 추정)" : "") + ": " + sycUsd(R.lo80) + " ~ " + sycUsd(R.hi80));
  }
  L.push("옵션 변동성(IV) " + p(R.iv) + (op.rv != null ? " · 최근 20거래일 실제 변동성(RV) " + p(op.rv) : ""));
  L.push(op.evOk ? (op.ev.length ? "만기 전 큰 일정: " + op.ev.join(", ") : "만기 전 큰 일정: 일정 목록에 없음") : "만기 전 큰 일정: 일정 자료를 읽지 못함");
  if (op.F.stale && !why) L.push("주의: " + op.F.why.map(x => x.replace(/\(종목을.*\)$/, "")).join(" · "));
  L.push((why ? "" : "위험중립 확률은 실제 확률과 다를 수 있음 · 호가 범위는 신뢰구간이 아님 · 통계적 신뢰구간 없음(시장 가격 기반 값) · ") + "금리 4% · 배당 0 가정" + " · Alpaca 참고 호가(indicative)");
  return L;
}
// 뉴스 분위기 줄들. mood = odds.js give().mood
function sycMood(m, etf) {
  if (!m || m.kind === "loading") return ["불러오는 중 — 잠시 뒤 다시 복사"]; if (m.kind === "fail") return ["자료를 읽지 못함"];
  if (m.kind !== "ok" || !m.T) return [etf ? "ETF 는 자료를 모으지 않음" : "이 종목은 자료 없음"];
  const T = m.T, s = v => (v > 0 ? "+" : v < 0 ? "\u2212" : "") + Math.abs(v).toFixed(2), N = Array.isArray(T.news) ? T.news : [], one = x => String(x == null ? "" : x).replace(/\s+/g, " ").trim(), L = [];
  if (m.F.stale) L.push("주의: 오래된 자료(" + m.F.fr + "). 지금 분위기와 다를 수 있음");
  L.push("기사 어조 " + s(T.cur) + "(" + m.tone + ", \u22121 부정 ~ +1 긍정)" + (typeof T.base === "number" ? " · 1주 평균 " + s(T.base) : "") + (m.vol ? " · 보도량 " + m.vol : ""));
  if (T.summary_ko) L.push("요약: " + one(T.summary_ko));
  [["긍정 기사", n => n.sent > 0], ["부정 기사", n => n.sent < 0]].forEach(([k, f]) => N.filter(f).slice(0, 2).forEach(n => L.push(k + " " + s(n.sent) + ": " + one(n.title) + " (" + one(n.src) + ", " + one(n.date) + ")")));
  L.push("출처: Bigdata.com 감성 보고서 · " + m.F.fr + "(한국시간)");
  return L;
}
// ETF 종류 줄(2026-12-26 22:11 개발 작업): glance.js glEtfKind 결과 k 를 그대로 글로 옮긴다(나눔 규칙은 explore.js etfCat 한 곳). k 가 없으면 [] — 지어내지 않음
function sycKind(k) {
  if (!k || !k.text) return [];
  const L = ["ETF 종류: " + k.text + " (펀드 이름" + (k.name ? "(" + k.name + ")" : "") + "의 낱말로 나눔 · 운용사 공식 분류 아님)"];
  if (k.id === "lev") L.push("레버리지 · 인버스 ETF 는 며칠 넘게 들고 있으면 수익률이 '기초 지수 등락 × 배수'와 달라질 수 있음");
  return L;
}
// ETF 총보수 줄(2026-12-27 05:10 개발 작업): f = explore.js xFeeOf 결과 {er, cost} | null, state = EKF.state("idle" · "loading" · "ok" · "failed").
// 1만 달러당 1년 비용 = 10000 × 총보수% ÷ 100. 값이 없으면 "미수집" — 0 으로 쓰지 않음. 새 수집 · 새 계산 없음
function sycFee(f, state) {
  if (state === "idle" || state === "loading") return ["총보수: 파일을 읽는 중이라 아직 빠짐(다 읽으면 글이 다시 채워짐)"];
  if (state !== "ok") return ["총보수: 파일을 읽지 못해 빠짐"];
  if (!f || typeof f.er !== "number" || !isFinite(f.er) || f.er < 0) return ["총보수: 미수집(확인된 출처 값이 없음)"];
  const cost = typeof f.cost === "number" && isFinite(f.cost) ? f.cost : Math.round(f.er * 10000) / 100;
  const pct = Math.abs(f.er * 100 - Math.round(f.er * 100)) < 1e-9 ? f.er.toFixed(2) : String(Math.round(f.er * 1000) / 1000);   // 0.18 → "0.18", 0.095 → "0.095"(반올림해 다른 값처럼 보이지 않게)
  return ["총보수(1년): " + pct + "% · 1만 달러를 1년 들고 있으면 약 " + (cost >= 10 || Number.isInteger(cost) ? String(Math.round(cost)) : cost.toFixed(1)) + "달러 (출처 Bigdata.com ETF 요약(원자료 FMP) · 운용사 공식 공시와 대조 전 · 기준일 출처에 없음 · 아래 등락률에 이미 들어 있음(따로 빼지 않음))"];
}
// 주봉 뒤 1 · 4주 한 줄(2026-12-28 05:31 개발 작업) — candle.js cdlWeek(마지막 끝난 주 모양) · cdlWkFwd(끝난 주 전체) 결과를 글로만 옮긴다. P = 등락 글자 함수. 계산을 못 부르면 null(줄 안 씀)
function sycCdlWkFwd(R, P) {
  if (typeof cdlWeek !== "function" || typeof cdlWkFwd !== "function" || typeof CDL_KINDS === "undefined") return null;
  let K, F; try { K = cdlWeek(R); F = cdlWkFwd(R); } catch (e) { return null; }
  if (!K || !K.ok || !F || !F.ok) return null;   // 주가 모자라면 위 주봉 한 줄이 이미 까닭을 적음
  const pr = r => Math.round(r * 100) + "%", ks = K.done ? K.done.k : [], h1 = F.hs[0], h2 = F.hs[1];
  const base = h => (F.base[h] && F.base[h].n ? "모든 끝난 주 " + h + "주 뒤 가운데 " + P(F.base[h].med) + " · 오른 비율 " + pr(F.base[h].ratio) + " (" + F.base[h].n + "번)" : "모든 끝난 주 " + h + "주 뒤: 기록 없음");
  const head = "주봉 뒤 움직임(끝난 주 " + F.weeks + "주 전체 · " + F.from + "~" + F.to + "): ";
  if (!K.done) return head + base(h1);
  if (!ks.length) return head + "마지막 끝난 주(" + K.done.d0 + "~" + K.done.d + ")는 다섯 모양 아님 · " + base(h1);
  const part = ks.map(k => { const w = F.rows.find(x => x.key === k); if (!w) return null; const nm = w.name, one = h => { const a = w.sp[h];
      return a && a.n ? h + "주 뒤 가운데 " + P(a.med) + " · 오른 비율 " + pr(a.ratio) + " (" + a.n + "번" + (w.wait[h] ? ", 대기 " + w.wait[h] : "") + ")" : h + "주 뒤 지난 기록 없음" + (w.wait[h] ? "(대기 " + w.wait[h] + ")" : ""); };
    const ap = w.apart[h1], ci = w.ci[h1];
    return nm + "(" + w.n + "주) " + one(h1) + (ci ? " · 겹침 없는 " + ap.n + "번 오른 비율 95% 구간 " + pr(ci[0]) + "~" + pr(ci[1]) : " · 겹침 없는 주 " + (ap ? ap.n : 0) + "번이라 표본 부족") + " / " + one(h2); }).filter(Boolean);
  return head + "마지막 끝난 주 모양 " + part.join(" ; ") + " · " + base(h1);
}
// 주봉 캔들 한 줄(2026-12-28 03:10 개발 작업) — candle.js cdlWeek 결과를 글로만 옮긴다(새 기준 없음). cdlWeek 가 없으면 null(줄 안 씀)
function sycCdlWk(R) {
  if (typeof cdlWeek !== "function" || typeof CDL_KINDS === "undefined") return null;
  let K; try { K = cdlWeek(R); } catch (e) { return null; }
  if (!K || !K.ok) return "주봉(월~금 한 주): " + (K && K.why === "short" ? "저장된 주가 " + K.n + "주뿐이라 셀 수 없음" : "주봉을 만드는 계산을 불러오지 못함");
  const nm = k => (CDL_KINDS.find(x => x[0] === k) || [k, k])[1], pr = r => Math.round(r * 100) + "%";
  const one = (w, tag) => tag + " " + w.d0 + "~" + w.d + " · " + w.days + "거래일: " + (w.k.length ? w.k.map(nm).join(" · ") : "다섯 모양 아님")
    + (w.s ? " (몸통 " + pr(w.s.bodyR) + " · 위꼬리 " + pr(w.s.upR) + " · 아래꼬리 " + pr(w.s.dnR) + ", " + (w.up > 0 ? "양봉" : w.up < 0 ? "음봉" : "시가 = 종가") + ")" : "");
  const parts = [one(K.now, K.partial ? "이번 주(아직 안 끝남)" : "마지막 주")]; if (K.partial && K.done) parts.push(one(K.done, "끝난 주"));
  return "주봉(월~금 한 주로 묶음): " + parts.join(" / ") + " · 끝난 주 최근 " + K.weeks + "주 중 " + CDL_KINDS.map(([k, n]) => n + " " + K.cnt[k]).join(" · ") + "번";
}
// o = {sym, name, etf, kind(glEtfKind 결과 | null), rows, q(QQQ 일봉 | null), today(미국 동부 날짜), live(trlLiveOf 결과 | null), kst(ms → 글자), odds(odds.js give 결과 | null), fin{state "ok|none|failed|loading|etf", F glFinFacts}, fee(xFeeOf 결과 | null), feeState(EKF.state | 없으면 줄 없음), next(glNext 결과 | null), brief(report.js 의 한 종목 | null), briefDay, base(이어 붙인 종목의 저장본 마지막 날 | null), source, ask}
// 캔들 모양 묶음 — candle.js(cdlTable · cdlShape · CDL_KINDS)가 있을 때만. 차트 탭 칸과 같은 기준, 기간은 1년(252거래일) · 5거래일 뒤로 고정
const SYC_CDL_SPAN = 252, SYC_CDL_H = 5, SYC_CDL_RECENT = 30;
function sycCdl(R, P) {
  if (typeof cdlTable !== "function" || typeof cdlShape !== "function" || typeof CDL_KINDS === "undefined") return ["캔들 모양 계산을 불러오지 못함"];
  const T = cdlTable(R, SYC_CDL_SPAN, SYC_CDL_H), C = T.R; if (C.length < 2) return ["시가 · 고가 · 저가가 있는 일봉이 모자람"];
  const z = C[C.length - 1], s = cdlShape(z), last = T.days.length ? T.days[T.days.length - 1] : null, nm = k => (CDL_KINDS.find(x => x[0] === k) || [k, k])[1], ks = last && last.i === C.length - 1 ? last.k : [], L = [];
  const pr = r => Math.round(r * 100) + "%";
  if (!s) L.push("마지막 봉(" + z.d + "): 고가 · 저가가 시가 · 종가와 맞지 않아 모양을 셀 수 없음");
  else L.push("마지막 봉(" + z.d + "): " + (ks.length ? ks.map(nm).join(" · ") : "정해 둔 다섯 모양 아님") + " · 하루 폭 대비 몸통 " + pr(s.bodyR) + " · 위꼬리 " + pr(s.upR) + " · 아래꼬리 " + pr(s.dnR));
  ks.forEach(k => { const w = T.rows.find(x => x.key === k); if (!w) return; const a = w.sp, b = T.base;
    if (!a.n) return L.push(nm(k) + " 뒤 " + SYC_CDL_H + "거래일(최근 1년): 지난 기록 없음" + (w.wait ? " · 아직 " + SYC_CDL_H + "거래일이 안 지난 날 " + w.wait + "번" : ""));
    L.push(nm(k) + " 뒤 " + SYC_CDL_H + "거래일(최근 1년): 가운데 " + P(a.med) + " · 오른 비율 " + pr(a.ratio) + " (" + a.n + "번" + (w.wait ? ", 대기 " + w.wait : "") + ")" + (b.n ? " · 모든 날 가운데 " + P(b.med) + " (" + b.n + "번)" : "")
      + (w.ci ? " · 겹침 없는 " + w.apart.n + "번의 오른 비율 95% 구간 " + pr(w.ci[0]) + "~" + pr(w.ci[1]) : " · 겹침 없는 날 " + w.apart.n + "번이라 표본 부족")); });
  const from = Math.max(1, C.length - SYC_CDL_RECENT), cnt = {}; for (let i = from; i < C.length; i++) cdlKinds(C[i], C[i - 1]).forEach(k => { cnt[k] = (cnt[k] || 0) + 1; });
  const got = CDL_KINDS.filter(x => cnt[x[0]]).map(x => x[1] + " " + cnt[x[0]] + "번");
  L.push("최근 " + (C.length - from) + "거래일에 나온 모양: " + (got.length ? got.join(" · ") : "다섯 모양 없음"));
  { const w = sycCdlWk(R); if (w) L.push(w); }   // 주봉 한 줄(2026-12-28 03:10)
  { const w = sycCdlWkFwd(R, P); if (w) L.push(w); }   // 주봉 뒤 1 · 4주 한 줄(2026-12-28 05:31)
  L.push("기준은 차트 탭 “캔들 모양이 이랬던 날 뒤” 칸과 같음(도지 = 몸통이 하루 폭의 10% 이하 등, 앞뒤 흐름은 안 따짐) · 지난 기록을 센 것일 뿐 신호 · 예측 아님");
  return L;
}
// 2026-12-28 12:10 개발 작업: "내 브리핑" 줄에 브리핑 기준가 대비 등락(저장 마지막 확정 종가 · 같은 구간 QQQ · 지금 가격). 보고서 탭 rptmove.js · rptnow.js 와 같은 셈(단순 비율).
// b: report.json 종목 {baseline_price, baseline_time}, R: sycRows 결과, live: trlLiveOf 값({px, at, live} | {why} | null), q: QQQ sycRows 결과 | null, sym
// → null(기준가 없음) 또는 {base, day, last, lastDay, chg, n, early, q(같은 구간 QQQ 비율|null), now(지금 가격 대비 비율|null)} — 비율은 0.05 = 5%
// 크게 오른 날 · 내린 날 뒤 묶음(2026-12-29 15:50 개발 작업, sycBmv): bigmove.js 의 bmvTable(최근 1년 · 실적 발표 날 포함) · bmvWkTable(끝난 주 전체)을 그대로 불러
// 마지막 날 · 마지막 끝난 주가 평소 흔들림의 몇 배인지, 크게 오른 · 내린 날(주) 수, 그 뒤 1 · 5 · 20거래일(1 · 4주) 가운데 값과 모든 날(주) 가운데 값을 적는다.
// 차트 탭 "크게 오른 날 · 내린 날 뒤" 칸과 같은 값(60일 · 26주 · 2배 고정, 새 기준 없음). 화면에서 고른 기간 · 쪽 · 발표 날 빼기는 따르지 않고 늘 1년 · 양쪽 · 포함으로 적는다(글에 밝힘).
const SYC_BMV_SPAN = 252;
function sycBmv(R, P) {
  if (typeof bmvTable !== "function" || typeof rszFwd !== "function") return ["크게 오른 날 · 내린 날 계산을 불러오지 못함"];
  const T = bmvTable(R, SYC_BMV_SPAN), pr = r => (r == null ? "–" : Math.round(r * 100) + "%"), zx = z => (z == null ? "–" : (z < 0 ? "\u2212" : "+") + Math.abs(z).toFixed(1) + "배");
  if (!T.ok) return ["저장 일봉이 " + T.n + "일뿐이라 평소 흔들림(직전 " + BMV_W + "거래일)을 셀 수 없음(" + T.need + "일 이상일 때 셈)"];
  const D = T.R, L = D.length - 1, N = T.now, out = [], kind = z => (z == null ? "" : z >= BMV_K ? " — 크게 오른 날" : z <= -BMV_K ? " — 크게 내린 날" : " — 평소 범위");
  out.push("마지막 날(" + D[L].d + ") 하루 " + P(N.r) + " · 평소 흔들림(직전 " + BMV_W + "거래일 하루 등락률 표준편차 ±" + N.sd.toFixed(2) + "%)의 " + zx(N.z) + kind(N.z));
  out.push((T.total === SYC_BMV_SPAN ? "최근 1년" : "저장된 기록 전체(1년보다 짧음)") + "(" + D[T.from].d + " ~ " + D[L].d + ", " + T.total + "거래일): 크게 오른 날 " + T.up.idx.length + "일 · 크게 내린 날 " + T.dn.idx.length + "일(하루 등락이 평소의 " + BMV_K + "배 이상)");
  const one = (Q, lab, hs, base, unit, rows, Z) => {
    if (!Q.idx.length) return out.push(lab + ": 이 기간에 없음 · 모든 " + (unit === "주" ? "주" : "날") + " " + hs.map((h, j) => h + unit + " 뒤 " + P(base[j].med)).join(" · "));
    const last = rows[Q.last], when = unit === "주" ? last.d0 + "~" + last.d : last.d;
    out.push(lab + " " + Q.idx.length + (unit === "주" ? "주" : "일") + " · 가장 최근 " + when + "(" + P(Z[Q.last].r) + " · " + zx(Z[Q.last].z) + ")" + (Q.since ? " → 그 뒤 " + Q.since + unit + " " + P(Q.after) : " → 마지막 " + (unit === "주" ? "끝난 주" : "거래일")));
    Q.hs.forEach((x, j) => out.push("   " + x.h + unit + " 뒤: 가운데 " + P(x.sp.med) + " · 오른 비율 " + pr(x.sp.ratio) + " (" + x.sp.n + "번" + (x.wait ? ", 대기 " + x.wait : "") + ")"
      + (!x.sp.n ? "" : x.apart.n < BMV_NMIN ? " · 표본 부족(겹침 없이 " + x.apart.n + "번)" : " · 겹침 없이 " + pr(x.apart.ratio) + "(95% 윌슨 " + pr(x.ci[0]) + "~" + pr(x.ci[1]) + ")")
      + " · 모든 " + (unit === "주" ? "주" : "날") + " 가운데 " + P(base[j].med) + " · 오른 " + pr(base[j].ratio) + " (" + base[j].n + "번)"));
  };
  one(T.dn, "크게 내린 날", BMV_HS, T.base, "거래일", D, T.Z); one(T.up, "크게 오른 날", BMV_HS, T.base, "거래일", D, T.Z);
  const W = typeof bmvWkTable === "function" ? bmvWkTable(R) : null;
  if (!W) out.push("주봉: 계산을 불러오지 못함");
  else if (!W.ok) out.push("주봉: " + (W.nofn ? "주봉을 만드는 함수를 읽지 못함" : "끝난 주가 " + W.n + "주뿐이라 셀 수 없음(" + W.need + "주 이상일 때 셈)"));
  else {
    const WW = W.W, WL = WW.length - 1;
    out.push("주봉(끝난 주 " + W.total + "주, 직전 " + BMV_WK_W + "주 주간 등락률 표준편차 기준): 마지막 끝난 주 " + WW[WL].d0 + "~" + WW[WL].d + " " + P(W.now.r) + " · " + zx(W.now.z) + kind(W.now.z).replace("날", "주")
      + (W.cut ? " · 덜 끝난 " + W.cut.d0 + "~" + W.cut.d + "(" + W.cut.days + "거래일)는 뺌" : ""));
    one(W.dn, "크게 내린 주", BMV_WK_HS, W.base, "주", WW, W.Z); one(W.up, "크게 오른 주", BMV_WK_HS, W.base, "주", WW, W.Z);
  }
  out.push("기준은 차트 탭 “크게 오른 날 · 내린 날 뒤” 칸과 같음(" + BMV_W + "거래일 · " + BMV_WK_W + "주 · " + BMV_K + "배 고정, 이 글은 늘 최근 1년 · 실적 발표 날 포함 · 주봉은 저장된 끝난 주 전체) · 크게 움직인 날은 몰려 나와 서로 독립이 아님 · 지난 기록을 센 것일 뿐 신호 · 확률 · 예측 아님");
  return out;
}
// 다음 날 묶음(2026-12-29 23:11 개발 작업, sycNxd): 차트 탭 "오른 날 · 내린 날 다음 날" 칸과 같은 함수(nextday.js)로 늘 최근 1년(252거래일) 값을 글로 옮긴다.
// 1거래일 자기상관 · 판정, 오른 날 · 내린 날 · 모든 날(기준선) 다음 날 오른 비율(95% 윌슨, 10번 미만 "표본 부족") · 평균, 분산비 VR(5) · 검정값, 같은 날짜 QQQ 자기상관,
// 시장 국면(SPY — books 에 없으면 nextday.js 가 읽은 data/SPY.csv(2026-12-31 13:50), 없으면 QQQ 200일선 위 · 아래)과 흔들림 국면(최근 20일 변동성 큼 · 작음)별 비율. 화면에서 고른 기간 · 펼침은 따르지 않는다(글에 밝힘).
// R: sycRows 결과, P: cxpPct, spy · q: SPY · QQQ 일봉 rows | null, sym: 이 종목. → 글 줄 배열
const SYC_NXD_SPAN = 252;
function sycNxd(R, P, spy, q, sym) {
  if (typeof nxdCond !== "function" || typeof nxdAcf !== "function" || typeof mvReturns !== "function") return ["다음 날 계산을 불러오지 못함"];
  const W = nxdCut(mvReturns(R), SYC_NXD_SPAN), X = W.rets;
  if (X.length < NXD_MIN) return ["표본 부족: 센 거래일이 " + X.length + "일뿐(" + NXD_MIN + "일 이상일 때 셈)"];
  const C = nxdCond(X), A = nxdAcf(X, NXD_LAGS), V = nxdVr(X, NXD_Q, A), a1 = A && A.list[0], out = [];
  const sg2 = v => (v < 0 ? "\u2212" : v > 0 ? "+" : "") + Math.abs(v).toFixed(2), w1 = nxdWord(a1);
  out.push((X.length === SYC_NXD_SPAN ? "최근 1년" : "저장된 기록 전체(1년보다 짧음)") + "(" + X[0].d + " ~ " + X[X.length - 1].d + ", " + X.length + "거래일): 하루 등락이 다음 날로 "
    + (w1 === "0 과 구분 안 됨" ? "이어졌다고도 되돌았다고도 하기 어려움" : w1 === "이어지는 쪽" ? "이어지는 쪽이었음" : w1 === "되돌아가는 쪽" ? "되돌아가는 쪽이었음" : "셀 수 없음")
    + (a1 ? " (1거래일 자기상관 " + sg2(a1.rho) + ", 0 과 구분되는 크기 ±" + (NXD_Z * a1.se).toFixed(2) + ")" : ""));
  const cell = (o, base) => o.n < NXD_WMIN ? (o.n ? "표본 부족(" + o.n + "번)" : "없음")
    : o.ratio.toFixed(1) + "% (" + o.n + "번" + (o.ci ? ", 95% 윌슨 " + o.ci.lo.toFixed(0) + "~" + o.ci.hi.toFixed(0) + "%" : "") + ")"
      + (base == null || !o.ci ? "" : o.ci.lo <= base && base <= o.ci.hi ? " · 기준선 안" : " · 기준선 밖");
  [["오른 날 다음 날", C.up, C.all.ratio], ["내린 날 다음 날", C.down, C.all.ratio], ["모든 날 다음 날(기준선)", C.all, null]].forEach(([t, o, b]) =>
    out.push("   " + t + ": 오른 비율 " + cell(o, b) + (o.mean == null ? "" : " · 평균 " + P(o.mean, 2))));
  if (V) out.push("분산비 VR(5) " + V.vr.toFixed(2) + " · 검정값 " + (V.z == null ? "–" : sg2(V.z)) + " → "
    + (V.z == null ? "셀 수 없음" : Math.abs(V.z) < NXD_Z ? "1 과 구분 어려움" : V.vr > 1 ? "1 보다 큼(5거래일 단위로 더 크게 움직임 = 이어짐 쪽)" : "1 보다 작음(5거래일 단위로 덜 움직임 = 되돌림 쪽)"));
  if (sym !== "QQQ" && q) {
    const Q = nxdSame(X, mvReturns(q)), QA = Q.length >= NXD_MIN ? nxdAcf(Q, 1) : null;
    if (QA) out.push("견줄 기준 QQQ(같은 날짜 " + Q.length + "거래일): 1거래일 자기상관 " + sg2(QA.list[0].rho) + " (±" + (NXD_Z * QA.list[0].se).toFixed(2) + ") — " + nxdWord(QA.list[0]));
  }
  const reg = (mk, name, labs) => {
    if (!mk || typeof nxdCondReg !== "function") return;
    const G = nxdCondReg(X, mk);
    labs.forEach(([k, lab]) => { const g = G[k];
      out.push(name + " " + lab + " 날 뒤: 오른 날 다음 날 " + cell(g.up, g.all.ratio) + " · 내린 날 다음 날 " + cell(g.down, g.all.ratio) + " · 그 국면 모든 날 " + cell(g.all, null)); });
    if (G.na) out.push("   (" + name + " 국면을 정할 수 없는 " + G.na + "번은 빠짐)");
  };
  const mOf = f => [["SPY", spy], ["QQQ", q]].map(([k, r]) => [k, r && typeof f === "function" ? f(r) : null]).find(x => x[1]);
  const M = mOf(typeof nxdMkt === "function" ? nxdMkt : null); if (M) reg(M[1], M[0], [["hi", "200일선 위인"], ["lo", "200일선 아래인"]]);
  const Vm = mOf(typeof nxdVolMkt === "function" ? nxdVolMkt : null); if (Vm) reg(Vm[1], Vm[0], [["hi", "최근 20일 변동성이 1년 중앙값보다 큰"], ["lo", "최근 20일 변동성이 1년 중앙값 이하인"]]);
  out.push("기준은 차트 탭 “오른 날 · 내린 날 다음 날” 칸과 같음(이 글은 늘 최근 1년 · 확정 종가 · 분할 조정 · 배당 미반영, 국면은 전날 기준 · 그날까지의 값만) · 국면을 나누면 표본이 줄어 차이가 우연일 수 있고 두 국면은 서로 독립된 근거가 아님 · 지난 기록을 센 것일 뿐 다음 날 방향 · 확률 · 예측 아님");
  return out;
}
// 밤사이 갭 묶음(2026-12-31 16:10 개발 작업, sycGap): 차트 탭 "밤사이 갭 · 갭 메움" 칸과 같은 함수(gap.js gpsDays · gpsStats · gpsRegime)로 늘 최근 1년(252거래일) 값을 글로 옮긴다.
// 마지막 거래일 시가 갭과 그날 메움, 누적 등락의 밤사이 · 장중 몫, 갭 종류별 그날 메움 비율(95% 윌슨, 10일 미만 "표본 부족") · 장중 평균,
// 그리고 갭 난 날의 앞 거래일 SPY(없으면 QQQ) 종가가 200거래일 평균 위 · 아래인지로 나눈 메움 비율. 화면에서 고른 기간(1년 · 전체)은 따르지 않는다(글에 밝힘).
// R: sycRows 결과, P: cxpPct, spy · q: SPY · QQQ 일봉 rows | null. → 글 줄 배열. 새 셈 없음(gap.js 를 바꾸면 이 글도 같이 맞는다)
const SYC_GAP_SPAN = 252;
function sycGapCell(g) {
  if (!g || !g.n) return "없음";
  return g.n + "일 중 " + g.fill + "일 메움 " + (g.ratio * 100).toFixed(0) + "%" + (g.ci ? "(95% 윌슨 " + (g.ci.lo * 100).toFixed(0) + "~" + (g.ci.hi * 100).toFixed(0) + "%)" : "(표본 부족)");
}
function sycGap(R, P, spy, q) {
  if (typeof gpsDays !== "function" || typeof gpsStats !== "function") return ["밤사이 갭 계산을 불러오지 못함"];
  const MIN = typeof GPS_MIN === "number" ? GPS_MIN : 60, BIG = typeof GPS_BIG === "number" ? GPS_BIG : 1, all = gpsDays(R), D = all.slice(-SYC_GAP_SPAN);
  if (D.length < MIN) return ["표본 부족: 센 거래일이 " + D.length + "일뿐(" + MIN + "일 이상일 때 셈)"];
  const S = gpsStats(D, BIG), L = D[D.length - 1], out = [], IN = g => (g && g.intra != null ? " · 장중 평균 " + P(g.intra, 2) : "");
  out.push((D.length === SYC_GAP_SPAN ? "최근 1년" : "저장된 기록 전체(1년보다 짧음)") + "(" + D[0].d + " ~ " + L.d + ", " + D.length + "거래일): 마지막 거래일 시가 갭 " + P(L.gap, 2)
    + "(전일 종가 " + sycUsd(L.pc) + " → 시가 " + sycUsd(L.o) + ") · " + (L.fill == null ? "갭 없음" : L.fill ? "그날 전일 종가까지 돌아와 메움" : "그날 메우지 않음") + " · 시가→종가 " + P(L.intra, 2));
  out.push("누적 등락 " + P(S.total) + " = 밤사이(전일 종가→시가)만 " + P(S.night) + " × 장중(시가→종가)만 " + P(S.inday) + (S.medAbs != null ? " · 갭 크기 가운데 값 ±" + S.medAbs.toFixed(2) + "%" : ""));
  [[BIG + "% 이상 갭 상승", S.bigUp], [BIG + "% 이상 갭 하락", S.bigDown], ["모든 갭 상승", S.up], ["모든 갭 하락", S.down]].forEach(([t, g]) => out.push("   " + t + ": " + sycGapCell(g) + IN(g)));
  let mk = null; try { mk = typeof vsdMktPick === "function" ? vsdMktPick({ QQQ: { rows: Array.isArray(q) ? q : null } }, Array.isArray(spy) ? spy : null) : null; } catch (e) { mk = null; }
  if (!mk || typeof gpsRegime !== "function") out.push("시장 장세별: 장세 기준(SPY · QQQ) 저장 일봉이 200거래일 넘게 없어 나누지 않음");
  else {
    const G = gpsRegime(D, mk.rows, 200, BIG);
    out.push("시장 장세별(갭 난 날의 앞 거래일 " + mk.sym + " 종가가 200거래일 평균 위 · 아래" + (mk.sym === "QQQ" ? " — SPY 일봉을 못 읽어 QQQ 로 대신함" : "") + "):");
    [["hi", "위"], ["lo", "아래"]].forEach(([k, t]) => {
      out.push("   " + t + " · 갭 상승 " + sycGapCell(G[k].up) + IN(G[k].up) + " / " + t + " · 갭 하락 " + sycGapCell(G[k].down) + IN(G[k].down));
      out.push("      " + BIG + "% 이상만: 상승 " + sycGapCell(G[k].bigUp) + " · 하락 " + sycGapCell(G[k].bigDown));
    });
    if (G.none) out.push("   앞 거래일까지 " + mk.sym + " 일봉이 200개가 안 돼 장세를 정할 수 없던 갭 날 " + G.none + "일은 뺌");
  }
  out.push("기준은 차트 탭 “밤사이 갭 · 갭 메움” 칸과 같음(이 글은 늘 최근 1년 · 확정 일봉 · 분할 조정 · 배당 미반영, 갭 메움 = 그날 일봉 고가 · 저가로만 판정, 장세는 갭 전에 알 수 있는 앞 거래일 값만) · 장세로 나누면 칸이 작아져 차이가 우연일 수 있음 · 지난 기록을 센 것일 뿐 다음 날 갭 · 메움의 확률 · 예측 아님");
  return out;
}
// 등락 분포 묶음(2026-12-30 05:11 개발 작업, sycRtd): 차트 탭 "등락 분포 — 어디까지가 흔했나" 칸과 같은 함수(retdist.js rtdRets · rtdWindow · rtdStats · rtdPlace · rtdShape)로
// 늘 최근 1년(252개) 하루 등락의 분위수 · 마지막 날 자리 · 가장 큰 날 · 표준편차 2배 · 3배 밖 개수 · 치우침(왜도) · 꼬리 두께(초과 첨도)와 가장 먼 1개를 뺀 값,
// 그리고 5 · 20거래일 등락의 절반 · 열에 아홉 범위를 글로 옮긴다. 판단 말(치우침 · 두꺼움)은 화면과 같은 기준(표준오차 2배, 하루 등락만). 화면에서 고른 기간 · 길이는 따르지 않는다(글에 밝힘).
// R: sycRows 결과, P: cxpPct. → 글 줄 배열. 새 셈 없음(retdist.js 를 바꾸면 이 글도 같이 맞는다)
const SYC_RTD_SPAN = 252;
function sycRtd(R, P) {
  if (typeof rtdRets !== "function" || typeof rtdStats !== "function" || typeof rtdPlace !== "function" || typeof rtdWindow !== "function") return ["등락 분포 계산을 불러오지 못함"];
  const MIN = typeof RTD_MIN === "number" ? RTD_MIN : 60, W = rtdWindow(rtdRets(R, 1), SYC_RTD_SPAN);
  if (W.length < MIN) return ["표본 부족: 하루 등락을 " + W.length + "개밖에 셀 수 없음(" + MIN + "개 이상일 때 셈)"];
  const S = rtdStats(W), Q = S.q, last = W[W.length - 1], Pl = rtdPlace(W, last.r), f2 = v => (v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(2), out = [];
  out.push((W.length === SYC_RTD_SPAN ? "최근 1년" : "저장된 기록 전체(1년보다 짧음)") + "(" + W[0].d + " ~ " + last.d + ", 하루 등락 " + W.length + "개): 절반은 " + P(Q[25], 2) + " ~ " + P(Q[75], 2)
    + " · 열에 아홉은 " + P(Q[5], 2) + " ~ " + P(Q[95], 2) + " · 아래 1% " + P(Q[1], 2) + " · 위 1% " + P(Q[99], 2) + " · 가운데 값 " + P(Q[50], 2));
  out.push("마지막 거래일(" + last.d + ") " + P(last.r, 2) + " — 다른 " + Pl.others + "개 가운데 이보다 낮았던 것 " + Pl.below + "개 · 높았던 것 " + Pl.above + "개(아래에서 " + Pl.pct.toFixed(0) + "% 자리)");
  out.push("가장 크게 내린 날 " + S.min.d + " " + P(S.min.r, 2) + " · 가장 크게 오른 날 " + S.max.d + " " + P(S.max.r, 2) + " · 오른 날 " + S.nUp + " · 내린 날 " + S.nDown + (S.nFlat ? " · 보합 " + S.nFlat : ""));
  out.push("평균에서 표준편차(" + S.sd.toFixed(2) + "%p)의 2배 넘게 벗어난 날 " + S.t2 + "개(내림 쪽 " + S.t2dn + ") · 종 모양(정규분포)이면 약 " + S.e2.toFixed(1) + "개 / 3배 넘게 " + S.t3 + "개(내림 쪽 " + S.t3dn + ") · 정규분포면 약 " + S.e3.toFixed(1) + "개");
  out.push(...sycRtdTail(W));   // 2026-12-30 07:10: 끝 5% 평균(retdist.js rtdTail 그대로)
  const K = typeof rtdShape === "function" ? rtdShape(W.map(x => x.r)) : null;
  if (!K) out.push("치우침 · 꼬리 두께: 셀 수 없음");
  else {
    const sw = Math.abs(K.skew) < 2 * K.ses ? "한쪽으로 치우쳤다고 말하기 어려움" : K.skew < 0 ? "내림 쪽 꼬리가 더 긺" : "오름 쪽 꼬리가 더 긺";
    const kw = K.kurt > 2 * K.sek ? "종 모양보다 양 끝이 두꺼움(큰 움직임이 더 잦았음)" : K.kurt < -2 * K.sek ? "종 모양보다 양 끝이 얇음" : "종 모양과 다르다고 말하기 어려움";
    const flip = K.skewX != null && Math.sign(K.skewX) !== Math.sign(K.skew) && Math.abs(K.skew) >= 0.05;
    out.push("치우침(왜도) " + f2(K.skew) + " · 꼬리 두께(초과 첨도) " + f2(K.kurt) + " — " + sw + ", " + kw + " (표준오차 치우침 " + K.ses.toFixed(2) + " · 꼬리 " + K.sek.toFixed(2) + ", 2배를 넘을 때만 판단 말을 붙임)");
    out.push("   평균에서 가장 먼 날 1개(" + P(K.far, 2) + ")를 빼면 치우침 " + (K.skewX == null ? "—" : f2(K.skewX)) + " · 꼬리 두께 " + (K.kurtX == null ? "—" : f2(K.kurtX)) + (flip ? " — 그 하나 때문에 치우침 방향이 바뀜(그 하루에 끌린 숫자)" : ""));
  }
  [[5, "5거래일"], [20, "20거래일"]].forEach(([h, t]) => { const X = rtdWindow(rtdRets(R, h), SYC_RTD_SPAN);
    if (X.length < MIN) return out.push(t + " 등락: 표본 부족(" + X.length + "개)");
    const T = rtdStats(X); out.push(t + " 등락(" + X.length + "개, 하루씩 옮겨 겹쳐 셈): 절반은 " + P(T.q[25], 2) + " ~ " + P(T.q[75], 2) + " · 열에 아홉은 " + P(T.q[5], 2) + " ~ " + P(T.q[95], 2)
      + " · 마지막(" + X[X.length - 1].from + " → " + X[X.length - 1].d + ") " + P(X[X.length - 1].r, 2)); });
  out.push("기준은 차트 탭 “등락 분포” 칸과 같음(이 글은 늘 최근 1년 · 하루 · 5 · 20거래일, 확정 종가 · 분할 조정 · 배당 미반영, 지금 가격 안 넣음) · 표준오차는 날마다 서로 독립인 종 모양을 가정해 두꺼운 꼬리 자료에선 작게 나올 수 있음 · 5 · 20거래일은 겹쳐 세어 판단 말을 붙이지 않음 · 지난 기록을 센 것일 뿐 앞으로의 범위 · 확률 · 예측 아님");
  return out;
}
// 수익과 흔들림 묶음(2026-12-30 09:31 개발 작업, sycRkr): 등락 분포 칸 다음. riskret.js rkrRows · rkrCut · rkrSame · rkrStats · rkrUw(늘 최근 1년)를 그대로 불러
// 기간 등락 · 변동성 · 최대 낙폭과 낙폭 깊이·길이(울서 지수) · 고점 아래 머문 날 · 가장 길게 이어진 구간을 적고, QQQ 가 같은 날짜 범위로 있으면 같은 값을 한 줄 더. 새 셈 없음.
// R: sycRows 결과, Q: QQQ 일봉(없으면 null), P: cxpPct, sym: 종목. → 글 줄 배열. 화면에서 고른 기간(6개월 · 1년 · 전체)은 따르지 않는다(글에 밝힘)
const SYC_RKR_SPAN = 252;
function sycRkr(R, Q, P, sym) {
  if (typeof rkrCut !== "function" || typeof rkrStats !== "function" || typeof rkrUw !== "function" || typeof rkrRows !== "function") return ["수익과 흔들림 계산을 불러오지 못함"];
  const MIN = typeof RKR_MIN === "number" ? RKR_MIN : 60, REF = typeof RKR_REF === "string" ? RKR_REF : "QQQ", X = rkrCut(rkrRows(R), SYC_RKR_SPAN), S = rkrStats(X);
  if (!S || S.n < MIN) return ["표본 부족: 하루 등락을 " + (S ? S.n : 0) + "개밖에 셀 수 없음(" + MIN + "개 이상일 때 셈)"];
  const v = x => x.toFixed(1) + "%", uw = U => !U ? "낙폭 깊이·길이: 셀 수 없음" : "낙폭 깊이·길이(울서 지수) " + U.ulcer.toFixed(2) + "% · 고점 아래 머문 날 " + U.under + " / " + U.n + "일(" + Math.round(U.share) + "%)"
    + (U.run ? " · 가장 길게 " + U.run + "거래일(" + U.runFrom + " 고점부터 " + (U.open ? "기간 끝까지 아직 못 되찾음" : U.runTo + "까지") + ")" : " · 날마다 고점에서 마침");
  const line = (t, A) => t + " 기간 등락 " + P(A.total) + " · 변동성(1년 치) " + v(A.vol) + " · 최대 낙폭 " + P(A.mdd) + (A.mdd < 0 ? "(" + A.mddFrom + " → " + A.mddTo + ")" : "");
  // 2026-12-30 12:50 개발 작업: 마틴 비율 줄에 묶어 다시 뽑은 범위(차트 탭과 같은 rkrBootOf — 같은 날짜 범위의 씨앗이라 같은 값). QQQ 가 같은 날짜로 있으면 함께 뽑아 그 범위도
  const rb = sym !== REF && Q ? rkrSame(rkrRows(Q), S.from, S.to) : null, T = rb ? rkrStats(rb) : null, Tok = !!(T && T.from === S.from && T.to === S.to && T.n >= MIN);
  let BT = null; try { BT = typeof rkrBootOf === "function" ? rkrBootOf(sym + (Tok ? ">" + REF : ""), X, Tok ? rb : null) : null; } catch (e) { BT = null; }
  const U0 = rkrUw(X), out = [line((S.n === SYC_RKR_SPAN ? "최근 1년" : "저장된 기록 전체(1년보다 짧음)") + "(" + S.from + " ~ " + S.to + ", 하루 등락 " + S.n + "개):", S), uw(U0)], m0 = sycRkrMartin(S, U0, BT ? { lo: BT.mLo, hi: BT.mHi } : null);
  if (m0) out.push(m0);
  if (sym !== REF && Q) {
    if (Tok) { const U1 = rkrUw(rb), m1 = sycRkrMartin(T, U1, BT ? { lo: BT.mLo2, hi: BT.mHi2 } : null); out.push(line("같은 날짜 범위의 " + REF + ":", T), "   " + REF + " " + uw(U1)); if (m1) out.push("   " + REF + " " + m1); }
    else out.push(REF + " 일봉이 같은 날짜 범위로 없어 나란히 적지 않음"); }
  out.push("기준은 차트 탭 “수익과 흔들림을 함께 보면” 칸과 같음(이 글은 늘 최근 1년, 확정 종가 · 분할 조정 · 배당 미반영, 지금 가격 안 넣음) · 울서 지수 = 날마다 그때까지의 최고 종가 대비 낙폭(%)을 제곱해 평균한 값의 제곱근(깊이 빠질수록 · 오래 머물수록 커짐) · 고점은 센 기간 첫날부터만 봄 · 고점과 같게 마치면 되찾은 것으로 셈 · 지난 기록의 모양일 뿐 앞으로의 위험 · 예측 아님");
  if (m0) out.push("낙폭 깊이 1 만큼에(마틴 비율 방식) = (하루 평균 등락 × 252) ÷ 울서 지수, 무위험 금리 0% · 고점 아래로 간 날이 없으면 – · “묶어 다시 뽑은 범위” = 하루 등락을 20거래일씩 묶어 1,000번 다시 뽑아 종가 길 · 울서 지수를 다시 잰 값의 가운데 95%(차트 탭과 같은 씨앗이라 같은 값, 위 끝은 난수에 따라 1 안팎 흔들림) · 0 이 들었거나 끝이 0 에서 " + (typeof RKR_NEAR_M === "number" ? RKR_NEAR_M : 0.3) + " 안쪽이면 이 기간 값이 0 보다 크다 · 작다고 가릴 수 없음 · 범위가 없으면 하루 등락이 100개 미만이거나 못 센 것 · " + (sym !== REF ? REF + " 와의" : "다른 종목과의") + " 차이 범위는 이 글에 적지 않음(차트 탭 칸에 있음) · 지난 기록의 비율일 뿐 앞으로의 수익 · 위험 아님");
  return out;
}
// 마틴 비율 한 줄(2026-12-30 11:10 개발 작업, sycRkrMartin): riskret.js rkrMartin(S, U)을 그대로 불러 글 한 줄로. 새 셈 없음.
// S: rkrStats 결과, U: rkrUw 결과. rkrMartin 이 없으면 "" (줄을 붙이지 않음). 울서 0(날마다 고점에서 마침)이면 "–(고점 아래로 간 날 없음)".
// 부호 · 소수 둘째 자리는 비교 탭 내보내기(cmpexport.js cxpRkrMartinLine)와 같게.
// 2026-12-30 12:50: 셋째 인자 B = {lo, hi}(rkrBootOf 의 mLo · mHi 또는 mLo2 · mHi2)가 둘 다 수이면 " · 묶어 다시 뽑은 범위 lo ~ hi(0 포함 / 끝이 0 에 바짝 붙음)"를 붙임.
// 0 판정은 riskret.js rkrZero(lo, hi, RKR_NEAR_M) 그대로(차트 탭 · 비교 탭 · 내보내기와 같은 문턱). B 가 없거나 값이 null 이면 예전 글 그대로.
const sycSg2 = v => (Math.abs(v) < 0.005 ? "" : v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(2);
function sycRkrMartin(S, U, B) {
  if (typeof rkrMartin !== "function" || !S || !U) return "";
  const v = rkrMartin(S, U), num = typeof v === "number" && isFinite(v);
  if (!num && U.ulcer > 0) return "";
  const ok = num && B && typeof B.lo === "number" && isFinite(B.lo) && typeof B.hi === "number" && isFinite(B.hi);
  const z = ok && typeof rkrZero === "function" ? rkrZero(B.lo, B.hi, typeof RKR_NEAR_M === "number" ? RKR_NEAR_M : 0.3) : null;
  return "낙폭 깊이 1 만큼에(마틴 비율 방식) " + (num ? sycSg2(v) : "–(고점 아래로 간 날 없음)")
    + (ok ? " · 묶어 다시 뽑은 범위 " + sycSg2(B.lo) + " ~ " + sycSg2(B.hi) + (z === "in" ? "(0 포함)" : z === "near" ? "(끝이 0 에 바짝 붙음)" : "") : "");
}
// MFI 묶음(2026-12-30 22:31 개발 작업, sycMfz): 수익과 흔들림 칸 다음. 차트 탭 "MFI(거래량 넣은 RSI)가 높았던 날 · 낮았던 날 뒤" 칸과 같은 함수(mfizone.js mfzTable, 늘 최근 1년)로
// 지금 MFI 14 와 그 구간(80 이상 · 20 이하 · 사이), 1년 안 위치(낮았던 날 수 · 가운데 · 최고 · 최저), 80 이상 · 20 이하였던 날 수 · 가장 최근 날과 그 뒤 등락,
// 그날 뒤 5 · 10 · 20거래일 가운데 값 · 오른 비율(겹침 없이 10번 이상이면 95% 윌슨, 아니면 "표본 부족")과 모든 날(기준선) 값을 글로만 옮긴다. 80 · 20 · 14 는 mfizone.js 그대로(새 기준 없음).
// R: sycRows 결과(고가 · 저가 · 거래량이 있는 날만 mfzRows 가 다시 거름), P: cxpPct. → 글 줄 배열. 화면에서 고른 기간(1년 · 전체) · 펼침은 따르지 않는다(글에 밝힘)
const SYC_MFZ_SPAN = 252;
function sycMfz(R, P) {
  if (typeof mfzTable !== "function") return ["MFI 계산을 불러오지 못함"];
  const T = mfzTable(R, SYC_MFZ_SPAN), HI = typeof MFZ_HI === "number" ? MFZ_HI : 80, LO = typeof MFZ_LO === "number" ? MFZ_LO : 20, NM = typeof MFZ_NMIN === "number" ? MFZ_NMIN : 10;
  if (!T.ok) return [T.flat ? "셀 수 없음: 최근 14거래일 대표 가격이 오르지도 내리지도 않았거나 거래량이 0" : "저장 일봉(고가 · 저가 · 거래량 있는 날)이 " + T.n + "일뿐이라 셀 수 없음(" + T.need + "일 이상일 때 셈)"];
  const D = T.R, L = D.length - 1, pr = r => (r == null ? "–" : Math.round(r * 100) + "%"), out = [];
  const zw = T.zone === "hi" ? " (" + HI + " 이상)" : T.zone === "lo" ? " (" + LO + " 이하)" : " (" + LO + "과 " + HI + " 사이)";
  out.push((T.total === SYC_MFZ_SPAN ? "최근 1년" : "저장된 기록 전체(1년보다 짧음)") + "(" + D[T.from].d + " ~ " + D[L].d + ", " + T.total + "거래일): 지금 MFI 14 " + T.now.toFixed(1) + zw
    + " · 다른 " + (T.total - 1) + "일 가운데 이보다 낮았던 날 " + T.below + "일 · 가운데 값 " + T.med.toFixed(1) + " · 최고 " + T.max.toFixed(1) + "(" + T.maxD + ") · 최저 " + T.min.toFixed(1) + "(" + T.minD + ")"
    + (T.zeroV ? " · 거래량 0 인 날 " + T.zeroV + "일" : ""));
  const one = (Q, lab) => {
    if (!Q.idx.length) return out.push(lab + ": 이 기간에 없음 · 모든 날 " + T.base.map((b, j) => Q.hs[j].h + "거래일 뒤 " + P(b.med)).join(" · "));
    out.push(lab + " " + Q.idx.length + "일(이어진 묶음 " + Q.runs.length + "번) · 가장 최근 " + D[Q.last].d + "(MFI " + T.S[Q.last].toFixed(1) + ")" + (Q.since ? " → 그 뒤 " + Q.since + "거래일 " + P(Q.after) : " → 마지막 거래일"));
    Q.hs.forEach((x, j) => out.push("   " + x.h + "거래일 뒤: 가운데 " + P(x.sp.med) + " · 오른 비율 " + pr(x.sp.ratio) + " (" + x.sp.n + "번" + (x.wait ? ", 대기 " + x.wait : "") + ")"
      + (!x.sp.n ? "" : x.apart.n < NM ? " · 표본 부족(겹침 없이 " + x.apart.n + "번)" : " · 겹침 없이 " + pr(x.apart.ratio) + "(95% 윌슨 " + pr(x.ci[0]) + "~" + pr(x.ci[1]) + ")")
      + " · 모든 날 가운데 " + P(T.base[j].med) + " · 오른 " + pr(T.base[j].ratio) + " (" + T.base[j].n + "번)"));
  };
  one(T.hi, "MFI " + HI + " 이상이었던 날"); one(T.lo, "MFI " + LO + " 이하였던 날");
  out.push("기준은 차트 탭 “MFI(거래량 넣은 RSI)…” 칸과 같음(14일 · " + HI + " · " + LO + " 관습값 고정, 이 글은 늘 최근 1년 · 확정 일봉 · 분할 조정 · 배당 미반영, 지금 가격 안 넣음) · 그날 MFI 는 그날까지의 일봉만으로 셈 · RSI 와 같은 가격 기록에서 나와 서로 겹침(따로 센 근거 아님) · 높은 날은 몰려 나와 서로 독립이 아님 · 지난 기록을 센 것일 뿐 신호 · 확률 · 예측 아님");
  return out;
}
// 끝 5% 평균 한 줄(2026-12-30 07:10 개발 작업, sycRtdTail): 차트 탭 "등락 분포" 칸의 #chartRtdTail 줄과 같은 함수(retdist.js rtdTail, 5% · 10개 이상)로
// 아래 · 위 5% 경계 너머 날들의 평균과 경계와의 차이를 글로 옮김. W: rtdWindow 결과([{d, r}]). → 글 줄 배열. 새 기준 없음
// 2026-12-30 14:31 개발 작업: 쪽마다 "다시 뽑은 범위 a% ~ b%"(retdist.js rtdTailBootOf(W, 1) 그대로 — 같은 씨앗 · 메모라 차트 탭 #chartRtdTailBoot · 비교 탭 표 · 분포 내보내기와 같은 값).
// 범위를 셀 수 있던 쪽이 하나라도 있으면 범위 뜻 · 한계 한 줄을 더 붙임. 함수가 없거나 기록이 짧으면(묶음 5개 미만) 범위 글 없음, 셀 수 없던 쪽은 ", 범위 못 셈".
function sycRtdBoot(W) {
  if (typeof rtdTailBootOf !== "function") return null;
  try { return rtdTailBootOf(Array.isArray(W) ? W : [], 1); } catch (e) { return null; }
}
function sycRtdTail(W) {
  if (typeof rtdTail !== "function") return ["끝 5% 평균: 계산을 불러오지 못함"];
  const T = rtdTail((Array.isArray(W) ? W : []).map(x => x.r)); if (!T) return ["끝 5% 평균: 셀 수 없음"];
  const MIN = typeof RTD_TAIL_MIN === "number" ? RTD_TAIL_MIN : 10, f2 = v => (v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(2) + "%";
  const K = (T.esLo != null || T.esHi != null) ? sycRtdBoot(W) : null;
  const bt = lo => { if (!K) return ""; const a = lo ? K.loA : K.hiA, b = lo ? K.loB : K.hiB;
    return typeof a === "number" && isFinite(a) && typeof b === "number" && isFinite(b) ? ", 다시 뽑은 범위 " + f2(a) + " ~ " + f2(b) : ", 범위 못 셈"; };
  const side = (es, n, q, lo) => es == null ? "표본 부족(끝 " + n + "개, " + MIN + "개 이상일 때 셈)"
    : n + "개 평균 " + f2(es) + "(경계 " + f2(q) + "보다 " + Math.abs(es - q).toFixed(2) + "%p 더 " + (lo ? "내림" : "오름") + bt(lo) + ")";
  const out = ["끝 " + T.p + "% 평균(기대 손실): 가장 나빴던 끝 " + T.p + "% 날 " + side(T.esLo, T.nLo, T.qlo, true) + " · 가장 좋았던 끝 " + T.p + "% 날 " + side(T.esHi, T.nHi, T.qhi, false)
    + " — 경계 너머로 갔던 날들의 평균일 뿐 앞으로의 손실 크기 아님"];
  if (K) out.push("   다시 뽑은 범위 = 하루 등락을 " + K.block + "거래일씩 이어진 묶음으로 " + K.B.toLocaleString("en-US") + "번 다시 뽑아 끝 5% 평균을 다시 잰 값의 가운데 95%(차트 탭 “등락 분포” 칸과 같은 씨앗이라 같은 값) · 끝에 든 값이 십여 개뿐이라 이만큼 흔들릴 수 있었다는 뜻 · 지난 한 시기를 다시 뽑은 것이라 겪지 않은 장세는 담지 못함 · 앞으로의 손실 범위 아님");
  return out;
}
function sycBriefMove(b, R, live, q, sym) {
  const base = b && b.baseline_price, m = /(\d{4}-\d{2}-\d{2})/.exec(String((b && b.baseline_time) || ""));
  if (!(typeof base === "number" && base > 0 && isFinite(base)) || !m || !Array.isArray(R) || !R.length) return null;
  const day = m[1], z = R[R.length - 1], early = R[0].d > day, n = R.filter(r => r.d > day).length;
  const closeOn = (rows, d) => { const r = Array.isArray(rows) ? rows.find(x => x.d === d) : null; return r && r.c > 0 ? r.c : null; };
  const qa = sym === "QQQ" ? null : closeOn(q, day), qb = sym === "QQQ" ? null : closeOn(q, z.d);
  return { base, day, last: z.c, lastDay: z.d, chg: z.c / base - 1, n, early, q: qa && qb && n > 0 ? qb / qa - 1 : null,
    now: live && !live.why && live.px > 0 ? live.px / base - 1 : null, nowAt: live && !live.why ? live.at : null, nowLive: !!(live && live.live) };
}
// sycBriefMove 결과 → 글 줄들. P = (퍼센트 값, 소수 자리) → 글, usd = 달러 글, kst = ms → "YYYY-MM-DD HH:MM"
function sycBriefLines(M, P, usd, kst) {
  if (!M) return [];
  const md = d => +d.slice(5, 7) + "/" + +d.slice(8, 10), L = [];
  if (M.early) L.push("브리핑 기준가 " + usd(M.base) + "(" + md(M.day) + ") · 저장 일봉이 그 뒤에 시작해 기준가 대비는 셈하지 않음");
  else if (!M.n) L.push("브리핑 기준가 " + usd(M.base) + "(" + md(M.day) + ") · 그 뒤 저장된 확정 종가가 아직 없음(기준일 뒤 0거래일)");
  else L.push("브리핑 기준가 " + usd(M.base) + "(" + md(M.day) + ") → 마지막 확정 종가 " + usd(M.last) + "(" + md(M.lastDay) + ") " + P(M.chg * 100) + " · 기준일 뒤 " + M.n + "거래일" + (M.q != null ? " · 같은 구간 QQQ " + P(M.q * 100) : ""));
  if (M.now != null) L.push("지금 가격으로 보면 브리핑 기준가 대비 " + P(M.now * 100) + " (" + kst(M.nowAt) + " 한국시간, " + (M.nowLive ? "실시간 참고 호가" : "15분 늦은 체결가") + ")" + (Math.abs(M.now) >= 0.5 ? " · 50% 넘게 달라 주식 분할 여부 확인 필요" : ""));
  return L;
}
// 2026-12-28 14:50 개발 작업: "내 브리핑" 칸 끝에 그 종목 테마의 ETF(보고서 탭 "테마 ETF 움직임 받기"로 이미 받은 값) 브리핑 기준일 뒤 등락 한 줄.
// 새로 부르는 일 없음 — rptetf.js 의 window.rteGot() 값과 window.RTE(rteEtfOf · rteMove · rteBench · rtePct · rtePp)를 그대로 씀(보고서 탭 파란 줄과 같은 셈).
// b: report.json 종목, themes: report.json themes, got: rteGot() 값({rows, day, at} | null), E: RTE | null, sym, now(ms), M: sycBriefMove 결과 | null
// → 줄 배열(테마 · ETF 를 못 찾음 · ETF 가 그 종목 자신 · E 없음 → [])
const SYC_TE_KEEP = 6 * 3600000;
function sycThemeEtf(b, themes, got, E, sym, now, M) {
  if (!b || !b.theme || !Array.isArray(themes) || !E || typeof E.rteEtfOf !== "function") return [];
  const t = themes.find(x => x && x.name === b.theme); if (!t) return [];
  const etf = E.rteEtfOf(t.detail); if (!etf || etf === sym) return [];
  const md = d => +d.slice(5, 7) + "/" + +d.slice(8, 10), head = "같은 테마 ETF " + etf + "(테마 순위 " + (t.rank != null ? t.rank : "–") + "위)";
  if (!got || !got.rows || !got.day) return [head + ": 보고서 탭 \"테마 ETF 움직임 받기\"를 누른 뒤 다시 복사하면 들어감(아직 받지 않음)"];
  const X = E.rteMove(got.rows[etf], got.day);
  if (!X.ok) return [head + ": " + (X.why === "rows" ? "받은 일봉에 이 ETF 가 없음" : "브리핑 기준일(" + md(got.day) + ") 일봉이 없어 셈하지 않음")];
  const k = new Date(got.at + 9 * 3600000), p2 = n => String(n).padStart(2, "0"), when = p2(k.getUTCMonth() + 1) + "/" + p2(k.getUTCDate()) + " " + p2(k.getUTCHours()) + ":" + p2(k.getUTCMinutes());
  const when2 = "   보고서 탭에서 받은 값(" + when + " 한국시간, Stock Relay 일봉 · 분할 반영 · 20분 넘게 늦은 값)" + (now > 0 && now - got.at > SYC_TE_KEEP ? " · " + Math.floor((now - got.at) / 3600000) + "시간 전에 받은 값이라 그 뒤 움직임은 빠짐" : "");
  // 2026-12-28 19:10 개발 작업: 기준일 뒤 일봉 없음(n 0) → "0.0% · 기준일 뒤 0거래일" 대신 등락 셈하지 않음(rptetf.js rteText 와 같은 뜻)
  if (X.n === 0) return [head + ": " + md(got.day) + " 종가 " + sycUsd(X.base) + " · 기준일 뒤 일봉 아직 없음(등락 셈하지 않음)", when2];
  let L = head + ": " + md(got.day) + " 종가 → " + md(X.lastDay) + " 종가 " + E.rtePct(X.chg) + " · 기준일 뒤 " + X.n + "거래일";
  if (X.n > 0) { const q = E.rteBench(got.rows.QQQ, got.day, X.lastDay); if (q != null) L += " · 같은 구간 QQQ " + E.rtePct(q); }
  const out = [L];
  if (M && !M.early && M.n > 0 && M.day === got.day && M.lastDay === X.lastDay) out.push("   같은 구간 " + sym + " " + E.rtePct(M.chg) + " · ETF 와 차이 " + E.rtePp(M.chg - X.chg) + "(두 등락률을 뺀 값)");
  else if (M && M.n > 0) out.push("   " + sym + " 줄과 마지막 날이 달라(" + sym + " " + md(M.lastDay) + " · ETF " + md(X.lastDay) + ") 차이는 셈하지 않음");
  out.push(when2);
  return out;
}
function sycText(o) {
  const R = sycRows(o.rows); if (R.length < 2) return "";
  const n = R.length, z = R[n - 1], C = R.map(r => r.c), S = flpState(C), P = (v, k = 1) => cxpPct(v, k), L = [], head = t => L.push("", "[" + t + "]"), gap = p => P((z.c / p - 1) * 100);
  if (o.ask) L.push(SYC_ASK, "");
  L.push(o.sym + (o.name ? " " + o.name : "") + (o.etf ? " (ETF)" : "") + " — 종목 요약", "마지막 확정 종가 " + sycUsd(z.c) + " (" + z.d + ") · 하루 " + P((z.c / C[n - 2] - 1) * 100, 2) + " · 실시간 아님");
  if (o.etf) L.push(...sycKind(o.kind));
  if (o.etf && o.feeState) L.push(...sycFee(o.fee, o.feeState));
  const late = glDays(z.d, o.today); if (late > 4) L.push("주의: 저장된 종가가 오늘(미국 " + o.today + ")보다 " + late + "일 앞선 것. 아래 등락 · 지표는 모두 " + z.d + "까지의 값");
  if (o.live && o.live.why) L.push("지금 가격은 뺌 — " + o.live.why);
  else if (o.live) L.push("지금 가격 " + sycUsd(o.live.px) + " (" + o.kst(o.live.at) + " 한국시간, " + (o.live.live ? "실시간 참고 호가" : "15분 늦은 체결가") + ") · 위 종가보다 " + P((o.live.px / z.c - 1) * 100, 2) + " · 아래 지표에는 넣지 않음");

  head("기간 등락"); let qn = false;
  SYC_SPANS.forEach(([t, k]) => { const b = sycBack(R, k, o.sym === "QQQ" ? null : sycRows(o.q)); if (!b) return L.push(t + ": 저장 일봉이 모자람");
    if (b.q != null) qn = true; L.push(t + " " + P(b.pct) + (b.q != null ? " · 같은 기간 QQQ " + P(b.q) + " · 차이 " + P(b.pct - b.q).replace("%", "%p") : "") + " (" + b.from + " 종가부터)"); });
  const G = glRange(R);
  if (G) L.push((G.full ? "1년(252거래일)" : "저장된 " + G.span + "거래일") + " 장중 범위 " + sycUsd(G.lo) + "(" + G.loDay + ") ~ " + sycUsd(G.hi) + "(" + G.hiDay + ") · 최고가 대비 " + P(G.fromHi) + " · 최저가 대비 " + P(G.fromLo) + " · 범위 안 위치 " + G.pos.toFixed(0) + "%");

  head("이동평균선 · 지표");
  L.push([20, 50, 200].map(k => k + "일선 " + (S.ma[k] == null ? "일봉 모자람" : sycUsd(S.ma[k]) + "(종가가 " + gap(S.ma[k]) + ")")).join(" · "));
  if (S.rsi != null) L.push("RSI 14: " + S.rsi.toFixed(1) + (S.rsi >= 70 ? " (70 이상)" : S.rsi <= 30 ? " (30 이하)" : " (30과 70 사이)"));
  if (S.macd != null) L.push("MACD 12·26·9: " + S.macd.toFixed(2).replace("-", "\u2212") + " · 신호선 " + S.sig.toFixed(2).replace("-", "\u2212") + " → 신호선 " + (S.macd > S.sig ? "위" : "아래") + ", 0선 " + (S.macd > 0 ? "위" : "아래"));
  if (S.up != null) L.push("볼린저 밴드 20·2: " + sycUsd(S.dn) + " ~ " + sycUsd(S.up) + " · 종가는 " + (z.c > S.up ? "위 밴드 밖" : z.c < S.dn ? "아래 밴드 밖" : "밴드 안"));
  const at = atrOf(R)[n - 1], va = volAvgOf(R)[n - 1], V = vrlSeries(R, 20), v = V[V.length - 1];
  if (at != null) L.push("ATR 14(하루 폭): " + sycUsd(at) + " · 종가의 " + (at / z.c * 100).toFixed(1) + "%");
  if (v) L.push("최근 20거래일 변동성(연환산): " + v.v.toFixed(0) + "%");
  if (va > 0 && z.v > 0) L.push("거래량: " + z.v.toLocaleString("en-US") + "주 · 앞 20거래일 평균의 " + (z.v / va).toFixed(2) + "배");

  head("캔들 모양(시가 · 고가 · 저가 · 종가)"); L.push(...sycCdl(R, P));
  head("크게 오른 날 · 내린 날 뒤"); L.push(...sycBmv(R, P));   // 2026-12-29 15:50: bigmove.js bmvTable · bmvWkTable 그대로
  head("오른 날 · 내린 날 다음 날"); L.push(...sycNxd(R, P, o.spy ? sycRows(o.spy) : null, o.q ? sycRows(o.q) : null, o.sym));   // 2026-12-29 23:11: nextday.js 그대로
  head("밤사이 갭 · 갭 메움(지난 기록)"); L.push(...sycGap(R, P, o.spy ? sycRows(o.spy) : null, o.q ? sycRows(o.q) : null));   // 2026-12-31 16:10: gap.js gpsStats · gpsRegime 그대로
  head("등락 분포(지난 기록)"); L.push(...sycRtd(R, P));   // 2026-12-30 05:11: retdist.js 그대로
  head("수익과 흔들림(지난 기록)"); L.push(...sycRkr(R, o.q ? sycRows(o.q) : null, P, o.sym));   // 2026-12-30 09:31: riskret.js rkrStats · rkrUw 그대로
  head("MFI(거래량 넣은 RSI)가 높았던 날 · 낮았던 날 뒤"); L.push(...sycMfz(R, P));   // 2026-12-30 22:31: mfizone.js mfzTable 그대로

  head("실적"); const f = o.fin || {}, F = f.F;
  if (o.etf) L.push("ETF 라 회사 실적이 없음");
  else if (f.state === "ok" && F && (F.rev || F.ni || F.eps)) {
    const y = q => (q == null ? "" : "(1년 전 4분기보다 " + P(q) + ")"), a = [];
    if (F.rev) a.push("매출 " + sycEok(F.rev) + y(F.revYoy)); if (F.ni) a.push("순이익 " + sycEok(F.ni) + y(F.niYoy)); if (F.eps) a.push("EPS " + sycUsd(F.eps.val) + y(F.epsYoy)); else if (F.epsOld) a.push("EPS 는 분할 앞뒤 기준이 달라 뺌");
    L.push("최근 4분기 합: " + a.join(" · "), "SEC 공시 값(억 달러) · 마지막 분기 끝 " + (F.lastEnd || "–") + " · 공시일 " + (F.filed || "–") + (F.derived ? " · 일부 분기는 연간에서 3개 분기를 빼서 구함" : ""));
  } else L.push(f.state === "none" ? "SEC 실적 자료 수집 전" : f.state === "loading" ? "불러오는 중 — 잠시 뒤 다시 복사" : "실적 자료를 읽지 못함");

  head("다음 일정(미국 날짜)"); const N = o.next, D = d => { const k = glDays(o.today, d); return d + "(" + glWeekday(d) + (k === 0 ? ", 오늘)" : ", " + k + "일 뒤)"); };
  if (!N) L.push("일정 자료를 읽지 못함");
  else {
    if (!o.etf) L.push(N.earn ? "실적 발표 " + D(N.earn.date) + (N.earn.when === "pre" ? " 장 전" : N.earn.when === "post" ? " 장 후" : "") + " · 예정일이라 바뀔 수 있음" : "실적 발표일: 일정 목록에 없음");
    if (N.divUp) L.push("배당락 " + D(N.divUp.ex) + " · 주당 $" + N.divUp.amount); else if (N.divLast) L.push("다음 배당락: 발표 없음 · 최근 " + N.divLast.ex + " 주당 $" + N.divLast.amount); else if (N.divNone) L.push("배당: 최근 기록 없음"); else if (!N.divChecked) L.push("배당: 확인하지 못함");
    if (N.fed) L.push("FOMC 금리 결정 " + D(N.fed.date));
  }
  head("옵션 시장"); L.push(...sycOpt(o.odds && o.odds.op)); head("뉴스 분위기"); L.push(...sycMood(o.odds && o.odds.mood, o.etf));
  const b = o.brief; if (b) { head("내 브리핑(" + (o.briefDay || "날짜 없음") + ")"); L.push(...sycBriefAge(o.briefAge)); [[null, [b.role, b.theme].filter(Boolean).join(" · ")], ["촉매", b.catalyst], ["다음 일정", typeof glBriefDue === "function" && typeof window !== "undefined" ? glBriefDue(b.next_event, o.briefDay, o.today, window.RPD) : b.next_event]].forEach(([k, t]) => { if (t) L.push((k ? k + ": " : "") + t); });
    const BM = sycBriefMove(b, R, o.live, o.q ? sycRows(o.q) : null, o.sym);
    L.push(...sycBriefLines(BM, P, sycUsd, o.kst || (ms => new Date(ms + 9 * 3600000).toISOString().slice(0, 16).replace("T", " "))));
    if (o.te) L.push(...sycThemeEtf(b, o.te.themes, o.te.got, o.te.E, o.sym, o.te.now, BM)); }

  L.push("", "일봉 " + n + "개 · 분할 조정, 배당 미반영 · 지표는 정규장 종가로 셈" + (qn ? " · QQQ 차이는 두 등락률을 뺀 값" : ""));
  const w = cxpFill([{ sym: o.sym, base: o.base || null }]); if (w) L.push(w);
  if (o.source) L.push("일봉 출처: " + o.source);
  L.push(XEX_FOOT);
  return L.join("\n");
}
// 2026-12-30 03:31 개발 작업: "내 브리핑" 칸 맨 앞에 브리핑을 가져온 뒤 지난 시간과, 오래됐으면 알림 한 줄.
// A = report.js 의 reportAge(fetched_at_kst, now) 결과 | null(시각을 못 읽음 → 줄 없음, 예전 글 그대로). 기준(84시간)은 report.js RPT_STALE_H 그대로.
// 붙여 넣은 글을 읽는 쪽(Claude 대화 등)이 11일 전 브리핑을 오늘 것으로 읽지 않게 하려는 것.
function sycBriefAge(A) {
  if (!A || typeof A.text !== "string") return [];
  const L = ["가져온 때: " + A.text + (A.fetched ? "(" + A.fetched + " 한국시간)" : "")];
  if (A.stale) L.push("주의: 이 브리핑은 " + A.text + "에 가져온 뒤로 바뀌지 않음 — 역할 · 촉매 · 다음 일정이 지금과 다를 수 있음(원문 최신 요약 확인 필요)");
  return L;
}
// 2027-01-02 00:31 개발 작업: "앱으로 보내기"(휴대폰 공유 창). 공유 창 제목 — "NVDA 종목 요약" / 티커 없으면 "종목 요약"
function sycShareTitle(sym) {
  const s = String(sym == null ? "" : sym).replace(/\s+/g, " ").trim();
  return (s ? s + " " : "") + "종목 요약";
}
// 공유 결과: err 없으면 "ok" · AbortError(공유 창 닫음) "cancel" · 그 밖(막힌 곳 · 공유 기능 없음) "copy". sumcopy.js sumShareOutcome 과 같은 규칙(그 파일이 없어도 돌게 따로 둠)
function sycShareOutcome(err) {
  if (err == null) return "ok";
  const n = typeof err === "string" ? err : err && err.name;
  return n === "AbortError" ? "cancel" : "copy";
}
if (typeof module !== "undefined") module.exports = { SYC_SPANS, SYC_ASK, sycKind, sycFee, sycRows, sycBack, sycOpStop, sycOpt, sycMood, sycCdl, sycCdlWk, sycCdlWkFwd, SYC_BMV_SPAN, sycBmv, SYC_NXD_SPAN, sycNxd, SYC_GAP_SPAN, sycGap, sycGapCell, SYC_RTD_SPAN, sycRtd, sycRtdTail, sycRtdBoot, SYC_RKR_SPAN, sycRkr, sycRkrMartin, SYC_MFZ_SPAN, sycMfz, sycSg2, sycBriefMove, sycBriefLines, sycBriefAge, sycThemeEtf, SYC_TE_KEEP, sycText, sycShareTitle, sycShareOutcome };

if (typeof document !== "undefined") (() => {
  const mk = (tag, id, cls, text) => { const e = document.createElement(tag); if (id) e.id = id; if (cls) e.className = cls; if (text != null) e.textContent = text; if (tag === "button") e.type = "button"; return e; };
  // 칸 모양(.wxbox · .wxpanel · .cxpbox)은 cmpexport.js 의 것을 그대로 쓴다
  const css = mk("style"); css.textContent = "#sycBox{padding:8px 0;border-top:1px dashed var(--line)}#sycBox .wxpanel{background:var(--bg)}#sycBox textarea{background:var(--panel)}"; document.head.appendChild(css);
  const box = mk("section", "sycBox", "wxbox cxpbox"), btn = mk("button", "sycBtn", "wbtn", "이 종목 요약 복사 ▾"), panel = mk("div", "sycPanel", "wxpanel");
  box.setAttribute("aria-label", "이 종목 요약 복사"); panel.hidden = true; btn.setAttribute("aria-expanded", "false"); btn.setAttribute("aria-controls", "sycPanel");
  const seg = mk("div", "", "seg"), say = mk("span", "sycState", "wqstate"), ta = mk("textarea", "sycText"), acts = mk("div", "", "cxpa"), copy = mk("button", "sycCopy", "wbtn on", "복사"), share = mk("button", "sycShare", "wbtn", "앱으로 보내기"), note = mk("p", "sycNote", "wqnote");
  seg.setAttribute("role", "group"); seg.setAttribute("aria-label", "담을 것"); say.setAttribute("role", "status"); ta.readOnly = true; ta.rows = 11; ta.spellcheck = false; ta.style.whiteSpace = "pre-wrap"; ta.setAttribute("aria-label", "복사할 요약 글");
  let ask = false, now = null;
  [[false, "값만"], [true, "질문도 붙이기"]].forEach(([v, w]) => { const b = mk("button", "", "", w); b.setAttribute("aria-pressed", String(v === ask)); b.addEventListener("click", () => { ask = v; [...seg.children].forEach(c => c.setAttribute("aria-pressed", String(c === b))); fill(); }); seg.appendChild(b); });
  share.hidden = typeof navigator === "undefined" || typeof navigator.share !== "function"; acts.append(copy, share, say); panel.append(seg, ta, acts, note); box.append(btn, panel);
  // report.js 의 전역 R(브리핑). fill 안에서는 R 이 저장 일봉 이름이라 밖에서 읽는다.
  const sycRepThemes = () => (typeof R !== "undefined" && R && R.state === "ok" && R.data && Array.isArray(R.data.themes) ? R.data.themes : null);
  const kst = ms => new Date(ms + 9 * 3600000).toISOString().slice(0, 16).replace("T", " ");
  // 브리핑을 가져온 시각(report.json fetched_at_kst)의 나이. reportAge 가 없거나 못 읽으면 null.
  const sycRepAge = () => { try { const f = typeof R !== "undefined" && R && R.state === "ok" && R.data ? R.data.fetched_at_kst : null; const A = typeof reportAge === "function" ? reportAge(f, Date.now()) : null; return A ? Object.assign({ fetched: String(f).trim() }, A) : null; } catch (e) { return null; } };
  // 2026-12-31 13:50 개발 작업: [오른 날 · 내린 날 다음 날] 묶음의 시장 국면 기준 SPY. SPY 는 관심종목 목록에 없어 books 에 없으므로
  //   nextday.js 가 data/SPY.csv 를 한 번 읽어 둔 NXDS.spy 를 쓴다(차트 탭 칸 · 비교 탭 표와 같은 SPY). 아직 안 읽었으면 읽기를 부탁하고 다 읽으면 again(=fill) 으로 글을 다시 채움.
  //   books 에 SPY 가 있으면 그것, 못 읽으면 null(예전처럼 QQQ 로 나눔).
  const sycSpyRows = again => {
    if (books.SPY && books.SPY.rows) return books.SPY.rows;
    try { if (typeof NXDS === "undefined") return null; if (!NXDS.st && typeof nxdSpyLoad === "function") nxdSpyLoad(again); return Array.isArray(NXDS.spy) ? NXDS.spy : null; } catch (e) { return null; }
  };
  function fill() {
    if (panel.hidden || !now) return;
    const b = books[now.sym]; if (!b) return;
    const R = sycRows(b.rows), end = R[R.length - 1], metas = (typeof indexInfo !== "undefined" && indexInfo && indexInfo.tickers) || [];
    let live = null; try { live = window.trlLiveOf(now.sym, end, end.c, 10); } catch (e) { live = null; }
    let kind = null; try { kind = now.etf && typeof window.glEtfKind === "function" ? window.glEtfKind(now.sym, b, typeof X !== "undefined" && X.data && Array.isArray(X.data.items) ? X.data.items : null, typeof etfCat === "function" ? etfCat : null) : null; } catch (e) { kind = null; }
    let fee = null, feeState = ""; if (now.etf) { feeState = typeof EKF !== "undefined" && EKF ? EKF.state : "failed"; try { fee = typeof xFeeOf === "function" ? xFeeOf(now.sym) : null; } catch (e) { fee = null; } sycFeeEnsure(); }
    let od = null; try { od = window.odds && window.odds.give ? window.odds.give(now.sym) : null; } catch (e) { od = null; }
    const t = sycText({ odds: od, sym: now.sym, name: b.name, etf: now.etf, kind, rows: R, q: books.QQQ ? books.QQQ.rows : null, spy: sycSpyRows(fill), today: now.today, live, kst, fin: now.fin, fee, feeState, next: now.next, brief: now.brief, briefDay: now.briefDay, briefAge: now.brief ? sycRepAge() : null,
      te: now.brief ? (() => { try { return { themes: sycRepThemes(), got: typeof window.rteGot === "function" ? window.rteGot() : null, E: window.RTE || null, now: Date.now() }; } catch (e) { return null; } })() : null,
      base: typeof window.dyfBaseDay === "function" ? window.dyfBaseDay(now.sym) : null, source: cxpSource(metas, [now.sym]), ask });
    if (ta.value !== t) { ta.value = t; ta.scrollTop = 0; say.textContent = ""; }
    note.textContent = (ask ? "맨 앞에 Claude 에게 물을 말이 붙습니다. 대화에 붙여 넣으면 됩니다. " : "") + "내 평균 단가 · 주식 수 · 손익 · 메모는 들어가지 않습니다" + (now.brief ? "(내 브리핑 내용은 들어감)" : "") + ". 기준일과 출처가 글에 함께 들어갑니다.";
  }
  // 총보수 파일(etfkind.js ekfLoad)은 ETF 요약을 펼쳤을 때 한 번만 읽고, 다 읽으면 글을 다시 채운다(실패해도 총보수 줄만 "읽지 못해")
  let feeWait = false;
  function sycFeeEnsure() {
    if (feeWait || typeof EKF === "undefined" || typeof ekfLoad !== "function" || (EKF.state !== "idle" && EKF.state !== "loading")) return;
    feeWait = true;
    (async () => {
      try { if (EKF.state === "idle") await ekfLoad(); let n = 0; while (EKF.state === "loading" && n++ < 100) await new Promise(r => setTimeout(r, 200)); } catch (e) { /* 총보수 줄만 빠짐 */ }
      feeWait = false; if (document.activeElement !== ta) try { fill(); } catch (e) {}
    })();
  }
  const toggle = open => { panel.hidden = !open; btn.setAttribute("aria-expanded", String(open)); btn.textContent = open ? "이 종목 요약 접기 ▴" : "이 종목 요약 복사 ▾"; say.textContent = ""; fill(); };
  btn.addEventListener("click", () => toggle(panel.hidden));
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
  // 앱으로 보내기(2027-01-02 00:31): 글상자와 같은 글을 휴대폰 공유 창으로. 닫으면 취소 알림만, 막히면 같은 글을 대신 복사
  share.addEventListener("click", async () => {
    const t = ta.value; if (!t) { say.textContent = "보낼 글이 없습니다."; say.className = "wqstate warn"; return; }
    let err = null;
    try { if (typeof navigator.share !== "function") throw new Error("no share"); await navigator.share({ title: sycShareTitle(now && now.sym), text: t }); } catch (x) { err = x || new Error("share failed"); }
    const r = sycShareOutcome(err);
    if (r === "ok") { say.textContent = "공유 창으로 보냈습니다(고른 앱에서 확인해 주세요)."; say.className = "wqstate ok"; return; }
    if (r === "cancel") { say.textContent = "보내기를 취소했습니다."; say.className = "wqstate"; return; }
    const ok = await copyText(t);
    say.textContent = ok ? "이 화면에서는 앱으로 보내기가 막혀 대신 복사했습니다. 붙여 넣으면 됩니다." : "앱으로 보내기와 자동 복사가 모두 막혔습니다. 글상자를 길게 눌러 ‘전체 선택 → 복사’ 해 주세요."; say.className = "wqstate " + (ok ? "ok" : "warn");
  });
  // glance.js paint → 카드 몸통에 이 칸을 다시 끼운다(칸은 하나를 계속 써서 펼친 상태가 남는다). before = 이 요소 앞에 놓는다
  window.sycGive = (body, before, d) => { now = d; body.insertBefore(box, before); fill(); };
  // odds.js 가 옵션 · 뉴스 분위기 값을 새로 그린 뒤 부른다. 글상자를 손으로 고르는 동안에는 바꾸지 않는다
  window.sycFresh = () => { if (document.activeElement !== ta) fill(); };
  // 찾기(quickfind.js x:symcopy): 카드가 접혀 있으면 펴고, 이 칸도 편다
  window.sycOpen = () => { if (typeof window.glanceReveal === "function") window.glanceReveal(); if (!box.isConnected) return null; if (panel.hidden) toggle(true); return box; };
  try { if (typeof window.paintGlance === "function") window.paintGlance(); } catch (e) { /* 자료가 오면 그때 그린다 */ }
})();
