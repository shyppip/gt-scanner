// watchcopy.js — 관심종목 탭 목록 아래 "관심종목 한 번에 요약" (2026-12-25 개발 작업, symcopy.js ★ 메모의 후보).
// 관심종목 여러 개의 등락 · 1년 범위 위치 · 이동평균선 · RSI · MACD · 다음 일정을 글 하나로 모아 복사한다. 종목 하나를 자세히 보는 글은 symcopy.js.
// 새 셈법은 없다. symcopy.js sycRows · sycBack · sycUsd, glance.js glRange · glNext · glDays · glWeekday, flipview.js flpState, indicators.js volAvgOf, cmpexport.js cxpPct · cxpFill · cxpSource, trailview.js trlLiveOf, xexport.js XEX_FOOT 를 부른다.
// 확정 일봉만 쓴다(live 행 제외). 지금 가격은 이미 받아 둔 값만 "자세히"에 한 줄 넣고 지표에는 넣지 않는다. 종목은 늘 내 순서다 — 줄 세우기 · 점수 · 추천 · 예측은 만들지 않는다(고정 규칙 1-6, 8절).
// ETF 는 펀드 이름 기준 종류(glance.js glEtfKind)를 "자세히" 머리 줄과 글 끝 한 줄에 적는다(2026-12-27).
// ETF 총보수(explore.js xFeeOf = etfkind.js EKF, 확인된 출처만)도 "자세히" 머리 줄과 글 끝 한 줄에 적는다(2026-12-27 04:50). 파일은 watch.js watchFeeEnsure 가 읽는다.
// 평균 단가 · 주식 수 · 손익 · 메모는 넣지 않는다. 묶음을 골라 보고 있으면 그 묶음만 담고 묶음 이름이 글에 들어간다. 커넥터 호출 0, 저장하는 값 0.
// 크게 오른 · 내린 날 한 마디(2026-12-29 16:10)는 bigmove.js bmvZ · bmvDays(그 파일이 앞에 불러와짐 — 없으면 그 줄만 빠짐).
// 다음 날 이어짐 · 되돌림 한 마디(2026-12-29 23:31)는 nextday.js nxdCut · nxdAcf · nxdCond · nxdWord + movesize.js mvReturns(앞에 불러와짐 — 없으면 그 줄만 빠짐).
// 등락 분포 한 마디(2026-12-30 05:31)는 retdist.js rtdRets · rtdWindow · rtdStats · rtdPlace · rtdShape(앞에 불러와짐 — 없으면 그 줄만 빠짐).
// 낙폭 깊이·길이 한 마디(2026-12-30 09:50, wacRkr)는 riskret.js rkrRows · rkrCut · rkrStats · rkrUw(최근 1년, 앞에 불러와짐 — 없으면 그 줄만 빠짐).
// 마틴 비율 한 마디(2026-12-30 11:31, wacRkrMartinTxt)는 riskret.js rkrMartin(S, U)을 그대로 부른다(없으면 그 말만 빠짐). 새 셈 없음.
// 그 한 마디의 묶어 다시 뽑은 범위(2026-12-30 13:10, wacRkrBoot · wacRkrBootTxt · wacRkrBootNote)는 riskret.js rkrBootOf · rkrZero 를 그대로 부른다(없으면 범위 말만 빠지고 "오차 범위는 세지 않아" 문장 그대로).
// MFI 한 마디(2026-12-30 22:50, wacMfz)는 mfizone.js mfzTable(최근 1년)을 그대로 부른다(없으면 그 줄만 빠짐). 80 · 20 · 14 는 mfizone.js 값 그대로 — 새 기준 없음.
// 밤사이 갭 한 마디(2026-12-31 16:31, wacGap)는 gap.js gpsDays · gpsStats(최근 1년)를 그대로 부른다(없으면 그 줄만 빠짐). 1% · 60 · 10 은 gap.js 값 그대로 — 새 기준 없음.
// symcopy.js 다음에 불러온다. wacOne · wacText 는 node 로 테스트할 수 있다(전역 함수들을 먼저 넣어 줄 것).
const WAC_SPANS = [["5거래일", 5], ["1개월", 22], ["3개월", 63], ["1년", 252]], WAC_LATE = 4;
const WAC_ASK = "아래는 내 관심종목의 값이야. 이 값만 근거로 정리해 줘. ① 함께 움직인 종목과 따로 움직인 종목 ② 눈에 띄는 사실(1년 범위 끝에 가까움, 이동평균선 위아래가 엇갈림 등) ③ 가까운 일정 ④ 더 확인할 것 순서로 짧게. 기준일이 오래됐으면 먼저 알려 주고, 사실과 추정을 구분해 줘. 종목 순위, 매수·매도 결론, 가격 예측은 빼 줘.";
// 한 종목의 값. 일봉이 2개보다 적으면 null
function wacOne(rows) {
  const R = sycRows(rows), n = R.length; if (n < 2) return null;
  const z = R[n - 1], S = flpState(R.map(r => r.c)), va = volAvgOf(R)[n - 1];
  return { n, d: z.d, c: z.c, big: wacBig(R), nxd: wacNxd(R), rtd: wacRtd(R), rkr: wacRkr(R), mfz: wacMfz(R), gap: wacGap(R), day: (z.c / R[n - 2].c - 1) * 100, back: WAC_SPANS.map(([, k]) => { const b = sycBack(R, k, null); return b ? b.pct : null; }), G: glRange(R), S, vol: va > 0 && z.v > 0 ? z.v / va : null };
}
// ETF 종류 글(2026-12-27 개발 작업): x.kind = glance.js glEtfKind 결과 | null. 나눔 규칙은 explore.js etfCat 한 곳 — 새 규칙 없음
const wacKindOf = x => (x && x.kind && x.kind.text ? String(x.kind.text) : "");
function wacKindNote(A) {
  const seen = new Set(), parts = []; let lev = false;
  (A || []).forEach(a => { const x = a && a.x, t = wacKindOf(x); if (!t || seen.has(x.sym)) return; seen.add(x.sym); parts.push(x.sym + " " + t); if (x.kind.id === "lev") lev = true; });
  if (!parts.length) return "";
  return "ETF 종류(펀드 이름의 낱말로 나눔 · 운용사 공식 분류 아님): " + parts.join(" / ") + "." + (lev ? " 레버리지 · 인버스 ETF 는 며칠 넘게 들고 있으면 수익률이 '기초 지수 등락 × 배수'와 달라질 수 있음." : "");
}
// ETF 총보수 글(2026-12-27 04:50 개발 작업): x.fee = explore.js xFeeOf 결과 {er, cost} | null. 값은 etfkind.js EKF(확인된 출처만) — 새 수집 · 새 계산 없음
// 1만 달러당 1년 비용 = 10000 × 총보수% ÷ 100. 값이 없으면 "미수집"으로 세고 0 으로 쓰지 않는다. state = EKF.state("idle" · "loading" · "ok" · "failed")
function wacFeeOne(f) {   // → "0.18%(1만 달러당 1년 약 18달러)" | ""
  if (!f || typeof f.er !== "number" || !isFinite(f.er) || f.er < 0) return "";
  const cost = typeof f.cost === "number" && isFinite(f.cost) ? f.cost : Math.round(f.er * 10000) / 100;
  return (Math.round(f.er * 100) / 100).toFixed(2) + "%(1만 달러당 1년 약 " + (cost >= 10 || Number.isInteger(cost) ? String(Math.round(cost)) : cost.toFixed(1)) + "달러)";
}
function wacFeeNote(A, state) {
  const seen = new Set(), etf = [];
  (A || []).forEach(a => { const x = a && a.x; if (!x || !x.etf || seen.has(x.sym)) return; seen.add(x.sym); etf.push(x); });
  if (!etf.length) return "";
  if (state === "idle" || state === "loading") return "총보수: 파일을 읽는 중이라 아직 빠짐(다 읽으면 글이 다시 채워짐).";
  if (state !== "ok") return "총보수: 파일을 읽지 못해 빠짐.";
  const k = etf.filter(x => wacFeeOne(x.fee));
  if (!k.length) return "총보수: ETF " + etf.length + "개 모두 미수집.";
  return "총보수(1년, 확인된 출처 값만): " + k.map(x => x.sym + " " + wacFeeOne(x.fee)).join(" · ") + " (ETF " + etf.length + "개 가운데 " + k.length + "개 확인" + (k.length < etf.length ? " · 나머지 " + (etf.length - k.length) + "개는 미수집" : "") + "). 출처 Bigdata.com ETF 요약(원자료 FMP) · 운용사 공식 공시와 대조 전 · 기준일 출처에 없음 · 총보수는 위 등락률에 이미 들어 있음(따로 빼지 않음).";
}
// 내 브리핑 같은 테마 ETF 글(2026-12-28 16:31 개발 작업): x.te = glance.js glThemeEtf 값(관심종목 탭 종목 줄 watchte.js · 차트 탭 "한눈에 보기"와 같은 값) | null.
// 값은 보고서 탭 "테마 ETF 움직임 받기"로 이미 받은 것(rptetf.js rteGot)만 — 새로 부르는 일 · 새 셈 없음. chg · q · own 은 비율(0.045 = +4.5%)
// → "" | {ok:true, short, long} | {ok:false, long}
function wacTe(T, sym) {
  if (!T || !T.etf) return "";
  if (T.need) return { ok: false, long: "같은 테마 ETF " + T.etf + " 움직임은 아직 받지 않음 — 보고서 탭 '테마 ETF 움직임 받기'를 누른 뒤 다시 복사" };
  if (T.why) return { ok: false, long: "같은 테마 ETF " + T.etf + (T.why === "rows" ? ": 받은 일봉에 없음" : ": 브리핑 기준일 일봉이 없어 셈하지 않음") };
  // 2026-12-28 19:31 개발 작업: 기준일 뒤 일봉이 아직 없으면(T.none, glance.js glThemeEtf) "0.0% (0거래일)" 대신 등락 없이 한 줄(symcopy.js sycThemeEtf · 보고서 탭 파란 줄과 같은 뜻)
  if (T.none) return { ok: false, none: true, long: "같은 테마 ETF " + T.etf + (T.rank ? "(테마 순위 " + T.rank + "위)" : "") + ": "
    + (typeof T.day === "string" && /^\d{4}-\d{2}-\d{2}$/.test(T.day) ? +T.day.slice(5, 7) + "/" + +T.day.slice(8, 10) + " 종가" + (typeof T.base === "number" && isFinite(T.base) ? " " + sycUsd(T.base) : "") + " · " : "")
    + "기준일 뒤 일봉 아직 없음(등락 셈하지 않음)" + (T.oldH ? " · " + T.oldH + "시간 전에 받은 값" : "") };
  if (typeof T.chg !== "number" || !isFinite(T.chg)) return "";
  const p = v => cxpPct(v * 100, 1), md = d => (typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d) ? +d.slice(5, 7) + "/" + +d.slice(8, 10) : "");
  const q = typeof T.q === "number" && isFinite(T.q), own = typeof T.own === "number" && isFinite(T.own);
  const span = md(T.day) && md(T.lastDay) ? md(T.day) + " 종가 → " + md(T.lastDay) + " 종가 " : "브리핑 뒤 ";
  return { ok: true, short: "테마 ETF " + T.etf + " 브리핑 뒤 " + p(T.chg),
    long: "같은 테마 ETF " + T.etf + (T.rank ? "(테마 순위 " + T.rank + "위)" : "") + " " + span + p(T.chg) + " (" + T.n + "거래일" + (T.oldH ? " · " + T.oldH + "시간 전에 받은 값" : "") + ")" + (q ? " · 같은 구간 QQQ " + p(T.q) : "") + (own ? " · " + sym + " " + p(T.own) + " (ETF 와 차이 " + cxpPct((T.own - T.chg) * 100, 1).replace("%", "%p") + ")" : "") };
}
function wacTeNote(A, briefDay) {
  const t = (A || []).filter(a => a && a.x && a.x.te);
  if (!t.length) return "";
  const md = typeof briefDay === "string" && /^\d{4}-\d{2}-\d{2}$/.test(briefDay) ? " " + +briefDay.slice(5, 7) + "/" + +briefDay.slice(8, 10) : "";
  const R = t.map(a => wacTe(a.x.te, a.x.sym)), wait = R.filter(r => !r.ok && !r.none).length, nd = R.filter(r => r.none).length;   // nd: 19:31 — 기준일 뒤 일봉 없음은 따로 셈
  return "테마 ETF = 내 브리핑" + md + "에서 그 종목이 속한 테마의 ETF. 브리핑 기준일 종가 → 보고서 탭에서 받은 Stock Relay 일봉 마지막 종가(종가 기준 · 실시간 아님 · 지난 움직임일 뿐)" + (wait ? ". " + wait + "개 종목은 아직 셈하지 못함(보고서 탭 '테마 ETF 움직임 받기' 뒤 다시 복사)" : "")
    + (nd ? ". " + nd + "개 종목은 테마 ETF 의 기준일 뒤 일봉이 아직 없음(다음 거래일이 끝난 뒤 다시 받으면 셈함)" : "");
}
// 크게 오른 날 · 내린 날 한 마디(2026-12-29 16:10 개발 작업, 15:50 메모의 다음 후보): bigmove.js bmvZ · bmvDays 를 그대로 불러
// 마지막 날 하루 등락이 평소 흔들림(그날을 뺀 직전 60거래일 하루 등락률 표준편차)의 몇 배인지, 최근 1년(모자라면 셀 수 있는 날 전부) 크게 오른 · 내린 날 수.
// 차트 탭 "크게 오른 날 · 내린 날 뒤" 칸 · symcopy.js sycBmv 와 같은 기준(60일 · 2배 고정, 새 기준 없음). 그 뒤 움직임 · 확률 · 신호는 넣지 않는다(종목 하나 글에만).
// R = 확정 일봉(sycRows 결과) → null(bigmove.js 없음) | {ok:false, n, need} | {ok:true, d, r, sd, z, up, dn, total, full}
const WAC_BIG_SPAN = 252;
function wacBig(R) {
  if (typeof bmvZ !== "function" || typeof bmvDays !== "function" || typeof BMV_W === "undefined") return null;
  const D = (R || []).filter(x => x && isFinite(x.c) && x.c > 0), first = BMV_W + 1, L = D.length - 1;
  if (D.length < first + 1) return { ok: false, n: D.length, need: first + 1 };
  const Z = bmvZ(D), N = Z[L], from = Math.max(first, D.length - WAC_BIG_SPAN);
  if (!N || N.z == null) return { ok: false, n: D.length, need: first + 1 };
  return { ok: true, d: D[L].d, r: N.r, sd: N.sd, z: N.z, up: bmvDays(Z, "up", from).length, dn: bmvDays(Z, "dn", from).length, total: L - from + 1, full: L - from + 1 === WAC_BIG_SPAN };
}
const wacBigX = z => (z < 0 ? "\u2212" : "+") + Math.abs(z).toFixed(1) + "배";
const wacBigKind = z => (z >= BMV_K ? "크게 오른 날" : z <= -BMV_K ? "크게 내린 날" : "평소 범위");
// 한 줄씩: 크게 오른 · 내린 날일 때만 짧게(줄이 길어지지 않게) → "" | "크게 내린 날(평소의 −3.2배)"
function wacBigShort(B) { return B && B.ok && Math.abs(B.z) >= BMV_K ? wacBigKind(B.z) + "(평소의 " + wacBigX(B.z) + ")" : ""; }
// 자세히: 늘 한 줄 → "" | 글
function wacBigLong(B) {
  if (!B) return "";
  if (!B.ok) return "평소 흔들림: 저장 일봉이 " + B.n + "일뿐이라 셀 수 없음(" + B.need + "일 이상일 때 셈)";
  return "하루 등락은 평소 흔들림(±" + B.sd.toFixed(2) + "%)의 " + wacBigX(B.z) + " — " + wacBigKind(B.z) + " · " + (B.full ? "최근 1년" : "저장된 " + B.total + "거래일") + " 크게 오른 날 " + B.up + "일 · 크게 내린 날 " + B.dn + "일";
}
// 글 끝 한 줄. A = wacText 의 종목 값 배열(a.big)
function wacBigNote(A, long) {
  const k = (A || []).filter(a => a && a.big), ok = k.filter(a => a.big.ok);
  if (!k.length) return "";
  const shy = k.length - ok.length, hit = ok.filter(a => Math.abs(a.big.z) >= BMV_K).length;
  return "평소 흔들림 = 그날을 뺀 직전 " + BMV_W + "거래일 하루 등락률의 표준편차. 하루 등락이 그 " + BMV_K + "배 이상이면 크게 오른 · 내린 날(차트 탭 '크게 오른 날 · 내린 날 뒤' 칸과 같은 기준 · 지난 기록을 센 것일 뿐 신호 아님)"
    + (long ? "" : ". 한 줄씩 글에는 마지막 날이 크게 오른 · 내린 날인 종목에만 적음(" + ok.length + "개 가운데 " + hit + "개)")
    + (shy ? ". " + shy + "개 종목은 저장 일봉이 모자라 셈하지 않음" : "");
}
const wacSide = (c, m) => (m == null ? "–" : c > m ? "위" : c < m ? "아래" : "같음");
// 2026-12-29 23:31 개발 작업: 하루 등락이 다음 날로 이어졌는지 · 되돌았는지(최근 1년 1거래일 자기상관). 차트 탭 "오른 날 · 내린 날 다음 날" 칸 ·
// symcopy.js sycNxd 와 같은 셈(nextday.js nxdAcf · nxdWord · nxdCond, 기준 NXD_MIN · NXD_Z 그대로 — 새 기준 없음). 국면 나누기 · 분산비는 종목 하나 글에만.
// R = 확정 일봉(sycRows 결과) → null(nextday.js · movesize.js 없음) | {ok:false, n, need} | {ok:true, from, to, T, full, rho, se, word, up, all}
const WAC_NXD_SPAN = 252;
function wacNxd(R) {
  if (typeof nxdCut !== "function" || typeof nxdAcf !== "function" || typeof nxdCond !== "function" || typeof nxdWord !== "function" || typeof mvReturns !== "function") return null;
  const X = nxdCut(mvReturns(R || []), WAC_NXD_SPAN).rets;
  if (X.length < NXD_MIN) return { ok: false, n: X.length, need: NXD_MIN };
  const A = nxdAcf(X, 1), a = A && A.list[0]; if (!a || a.z == null) return { ok: false, n: X.length, need: NXD_MIN };
  const C = nxdCond(X);
  return { ok: true, from: X[0].d, to: X[X.length - 1].d, T: X.length, full: X.length === WAC_NXD_SPAN, rho: a.rho, se: a.se, word: nxdWord(a), up: C.up, all: C.all };
}
const wacNxdRho = v => (v < 0 ? "\u2212" : v > 0 ? "+" : "") + Math.abs(v).toFixed(2);
const wacNxdHit = N => !!(N && N.ok && (N.word === "이어지는 쪽" || N.word === "되돌아가는 쪽"));
// 한 줄씩: 0 과 구분될 때만 짧게 → "" | "지난 1년 다음 날 되돌아가는 쪽(자기상관 −0.14)"
function wacNxdShort(N) { return wacNxdHit(N) ? (N.full ? "지난 1년" : "저장된 " + N.T + "거래일") + " 다음 날 " + N.word + "(자기상관 " + wacNxdRho(N.rho) + ")" : ""; }
// 자세히: 늘 한 줄 → "" | 글
function wacNxdLong(N) {
  if (!N) return "";
  if (!N.ok) return "다음 날 이어짐 · 되돌림: 센 거래일이 " + N.n + "일뿐이라 셀 수 없음(" + N.need + "일 이상일 때 셈)";
  const r = o => (o && o.n >= NXD_WMIN && o.ratio != null ? o.ratio.toFixed(1) + "%(" + o.n + "번)" : o && o.n ? "표본 부족(" + o.n + "번)" : "없음");
  return "다음 날 이어짐 · 되돌림(" + (N.full ? "최근 1년" : "저장된 " + N.T + "거래일") + "): 1거래일 자기상관 " + wacNxdRho(N.rho) + " (0 과 구분되는 크기 ±" + (NXD_Z * N.se).toFixed(2) + ") — "
    + (N.word === "0 과 구분 안 됨" ? "어느 쪽이라 하기 어려움" : N.word) + " · 오른 날 다음 날 오른 비율 " + r(N.up) + " · 모든 날 " + r(N.all);
}
// 글 끝 한 줄. A = wacText 의 종목 값 배열(a.nxd)
function wacNxdNote(A, long) {
  const k = (A || []).filter(a => a && a.nxd), ok = k.filter(a => a.nxd.ok);
  if (!k.length) return "";
  const shy = k.length - ok.length, hit = ok.filter(a => wacNxdHit(a.nxd)).length;
  return "다음 날 이어짐 · 되돌림 = 최근 1년 하루 등락률의 1거래일 자기상관(+ 이어지는 쪽 · − 되돌아가는 쪽). 0 과 구분되는 크기(±1.96 × 표준오차) 안이면 어느 쪽이라 하기 어려움(차트 탭 '오른 날 · 내린 날 다음 날' 칸과 같은 기준 · 지난 기록을 센 것일 뿐 다음 날 방향 · 확률 · 예측 아님)"
    + (long ? "" : ". 한 줄씩 글에는 0 과 구분되는 종목에만 적음(" + ok.length + "개 가운데 " + hit + "개)")
    + (shy ? ". " + shy + "개 종목은 센 거래일이 모자라 셈하지 않음" : "");
}
// 2026-12-30 05:31 개발 작업(05:11 메모의 이어 할 후보): 종목마다 등락 분포 한 마디 — 최근 1년 하루 등락의 열에 아홉 범위 · 마지막 날 자리 ·
// 치우침(왜도) · 꼬리 두께(초과 첨도)와 가장 먼 1개를 뺀 치우침. 차트 탭 "등락 분포" 칸 · symcopy.js sycRtd 와 같은 함수 · 같은 판단 기준(표준오차 2배, 같은 flip 조건) — 새 셈 없음.
// R = 확정 일봉(sycRows 결과) → null(retdist.js 없음) | {ok:false, n, need} | {ok:true, T, full, from, to, q5, q95, last, place, skew, kurt, ses, sek, far, skewX, kurtX, sw, kw, flip}
const WAC_RTD_SPAN = 252;
function wacRtd(R) {
  if (typeof rtdRets !== "function" || typeof rtdWindow !== "function" || typeof rtdStats !== "function" || typeof rtdPlace !== "function" || typeof rtdShape !== "function") return null;
  const MIN = typeof RTD_MIN === "number" ? RTD_MIN : 60, W = rtdWindow(rtdRets(R || [], 1), WAC_RTD_SPAN);
  if (W.length < MIN) return { ok: false, n: W.length, need: MIN };
  const S = rtdStats(W), last = W[W.length - 1], K = rtdShape(W.map(x => x.r));
  if (!S || !K) return { ok: false, n: W.length, need: MIN };
  const sw = Math.abs(K.skew) < 2 * K.ses ? 0 : K.skew < 0 ? -1 : 1, kw = K.kurt > 2 * K.sek ? 1 : K.kurt < -2 * K.sek ? -1 : 0;
  const flip = K.skewX != null && Math.sign(K.skewX) !== Math.sign(K.skew) && Math.abs(K.skew) >= 0.05;
  return { ok: true, T: W.length, full: W.length === WAC_RTD_SPAN, from: W[0].d, to: last.d, q5: S.q[5], q95: S.q[95], last: last.r, place: rtdPlace(W, last.r).pct,
    skew: K.skew, kurt: K.kurt, ses: K.ses, sek: K.sek, far: K.far, skewX: K.skewX, kurtX: K.kurtX, sw, kw, flip, tail: wacRtdTail(W) };
}
// 2026-12-30 07:50 개발 작업(07:31 메모의 이어 할 후보): 끝 5% 평균(기대 손실) — retdist.js rtdTail(5% · 10개 이상) 결과를 그대로 옮김, 새 셈 없음.
// W = rtdWindow 결과 → null(rtdTail 없음 · 값 없음) | {p, min, qlo, qhi, nLo, nHi, esLo, esHi}  (esLo · esHi 는 끝 값이 min 개 미만이면 null)
function wacRtdTail(W) {
  if (typeof rtdTail !== "function") return null;
  const T = rtdTail((Array.isArray(W) ? W : []).map(x => x.r)); if (!T) return null;
  const out = { p: T.p, min: typeof RTD_TAIL_MIN === "number" ? RTD_TAIL_MIN : 10, qlo: T.qlo, qhi: T.qhi, nLo: T.nLo, nHi: T.nHi, esLo: T.esLo, esHi: T.esHi, boot: null };
  // 2026-12-30 14:51 개발 작업(14:31 기록의 이어 할 후보): 묶어 다시 뽑은 범위 — retdist.js rtdTailBootOf(W, 1) 그대로(같은 씨앗 · 메모라 차트 탭 · 비교 탭 · 이 종목 요약 복사와 같은 값). 새 셈 없음.
  if ((T.esLo != null || T.esHi != null) && typeof rtdTailBootOf === "function") { try { out.boot = rtdTailBootOf(W, 1) || null; } catch (e) { out.boot = null; } }
  return out;
}
// 범위 조각: K = rtdTailBootOf 결과, lo = 내림 쪽이면 true → "" (범위 없음) | " · 범위 a% ~ b%" | " · 범위 못 셈"
function wacRtdTailBoot(K, lo) {
  if (!K) return "";
  const a = lo ? K.loA : K.hiA, b = lo ? K.loB : K.hiB, f2 = v => (v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(2) + "%";
  return typeof a === "number" && isFinite(a) && typeof b === "number" && isFinite(b) ? " · 범위 " + f2(a) + " ~ " + f2(b) : " · 범위 못 셈";
}
// 자세히 글에 붙는 한 조각 → "" | " · 끝 5% 평균 내림 쪽 −6.45%(13개 · 경계보다 2.04%p 더) · 오름 쪽 +7.86%(13개 · 경계보다 4.00%p 더)"
function wacRtdTailPart(T) {
  if (!T) return "";
  const f2 = v => (v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(2) + "%";
  const side = (es, n, q, lo) => es == null ? "표본 부족(" + n + "개)" : f2(es) + "(" + n + "개 · 경계보다 " + Math.abs(es - q).toFixed(2) + "%p 더" + wacRtdTailBoot(T.boot, lo) + ")";
  return " · 끝 " + T.p + "% 평균 내림 쪽 " + side(T.esLo, T.nLo, T.qlo, true) + " · 오름 쪽 " + side(T.esHi, T.nHi, T.qhi, false);
}
const wacRtdF2 = v => (v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(2);
const WAC_RTD_SW = { "-1": "내림 쪽 꼬리가 더 긺", "0": "한쪽으로 치우쳤다고 말하기 어려움", "1": "오름 쪽 꼬리가 더 긺" };
const WAC_RTD_KW = { "-1": "종 모양보다 양 끝이 얇음", "0": "종 모양과 다르다고 말하기 어려움", "1": "종 모양보다 양 끝이 두꺼움" };
// 한 줄씩: 치우침이 표준오차 2배를 넘을 때만 짧게 → "" | "등락 분포 오름 쪽 꼬리가 더 긺(치우침 +2.82 · 가장 먼 1개 빼면 −0.26)"
function wacRtdShort(K) { return K && K.ok && K.sw ? "등락 분포 " + WAC_RTD_SW[K.sw] + "(치우침 " + wacRtdF2(K.skew) + (K.flip ? " · 가장 먼 1개 빼면 " + wacRtdF2(K.skewX) : "") + ")" : ""; }
// 자세히: 늘 한 줄 → "" | 글. P = cxpPct
function wacRtdLong(K, P) {
  if (!K) return "";
  if (!K.ok) return "등락 분포: 하루 등락이 " + K.n + "개뿐이라 셀 수 없음(" + K.need + "개 이상일 때 셈)";
  return "등락 분포(" + (K.full ? "최근 1년" : "저장된 " + K.T + "거래일") + " 하루): 열에 아홉 " + P(K.q5, 2) + " ~ " + P(K.q95, 2) + " · 마지막 날 " + P(K.last, 2) + "(아래에서 " + K.place.toFixed(0) + "% 자리)"
    + " · 치우침 " + wacRtdF2(K.skew) + " · 꼬리 두께 " + wacRtdF2(K.kurt) + " — " + WAC_RTD_SW[K.sw] + ", " + WAC_RTD_KW[K.kw]
    + " · 가장 먼 날 1개(" + P(K.far, 2) + ") 빼면 치우침 " + (K.skewX == null ? "—" : wacRtdF2(K.skewX)) + " · 꼬리 " + (K.kurtX == null ? "—" : wacRtdF2(K.kurtX)) + (K.flip ? "(방향 바뀜 — 그 하루에 끌린 숫자)" : "")
    + wacRtdTailPart(K.tail);   // 2026-12-30 07:50: 끝 5% 평균
}
// ── 낙폭 깊이·길이 한 마디(2026-12-30 09:50 개발 작업, 09:31 메모의 이어 할 후보) ──
// riskret.js rkrStats · rkrUw 를 늘 최근 1년(252 하루 등락)으로 그대로 불러 최대 낙폭 · 울서 지수 · 고점 아래 머문 날 · 가장 긴 구간을 옮긴다. 새 셈 · 새 기준 없음(symcopy.js sycRkr 와 같은 값).
// R = 확정 일봉(sycRows 결과) → null(riskret.js 없음) | {ok:false, n, need} | {ok:true, n, full, from, to, mdd, mddFrom, mddTo, vol, ulcer, under, share, run, runFrom, runTo, open}
const WAC_RKR_SPAN = 252;
function wacRkr(R) {
  if (typeof rkrRows !== "function" || typeof rkrCut !== "function" || typeof rkrStats !== "function" || typeof rkrUw !== "function") return null;
  const MIN = typeof RKR_MIN === "number" ? RKR_MIN : 60, X = rkrCut(rkrRows(R || []), WAC_RKR_SPAN), S = rkrStats(X), U = rkrUw(X);
  if (!S || !U || S.n < MIN) return { ok: false, n: S ? S.n : 0, need: MIN };
  return { ok: true, n: S.n, full: S.n === WAC_RKR_SPAN, from: S.from, to: S.to, mdd: S.mdd, mddFrom: S.mddFrom, mddTo: S.mddTo, vol: S.vol,
    ulcer: U.ulcer, under: U.under, share: U.share, run: U.run, runFrom: U.runFrom, runTo: U.runTo, open: U.open,
    martin: typeof rkrMartin === "function" ? rkrMartin(S, U) : undefined,   // 2026-12-30 11:31: 마틴 비율(null = 울서 0, undefined = riskret.js 에 함수 없음)
    ...wacRkrBoot(X) };   // 2026-12-30 13:10: 마틴 비율의 묶어 다시 뽑은 범위(mLo · mHi · mZ)
}
// 마틴 비율의 묶어 다시 뽑은 범위(2026-12-30 13:10 개발 작업, 12:50 메모의 이어 할 후보). riskret.js rkrBootOf 를 그대로 부른다 — 씨앗이 날짜 범위로 정해지므로
// 차트 탭 칸 · 비교 탭 표 · 내보내기 · "이 종목 요약 복사"와 같은 값(짝 없이 불러도 다시 뽑는 자리가 같아 이 종목 범위는 같다). 새 셈 · 새 기준 없음.
// 0 판정은 rkrZero(lo, hi, RKR_NEAR_M) 그대로. riskret.js 가 옛 것이거나(함수 · 칸 없음) 범위를 못 세면 {mLo:null, mHi:null, mZ:null}
function wacRkrBoot(X) {
  const none = { mLo: null, mHi: null, mZ: null };
  if (typeof rkrBootOf !== "function" || !X || X.length < 2) return none;
  let B = null; try { B = rkrBootOf("wac" + X[0].c, X, null); } catch (e) { B = null; }
  if (!B || typeof B.mLo !== "number" || typeof B.mHi !== "number" || !isFinite(B.mLo) || !isFinite(B.mHi)) return none;
  const z = typeof rkrZero === "function" ? rkrZero(B.mLo, B.mHi, typeof RKR_NEAR_M === "number" ? RKR_NEAR_M : 0.3) : null;
  return { mLo: B.mLo, mHi: B.mHi, mZ: z };
}
const wacSg2 = v => (Math.abs(v) < 0.005 ? "" : v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(2);
// 범위 → 글. "" | "−2.34 ~ +8.14(0 포함)" | "+0.20 ~ +3.10(끝이 0 에 바짝 붙음)" | "+1.20 ~ +9.00". 마틴 값이 수일 때만
// short = true 면 괄호 없이 " · 0 포함" · " · 끝이 0 에 바짝" (한 줄씩 글은 이미 괄호 안이라)
function wacRkrBootTxt(K, short) {
  if (!K || !K.ok || typeof K.martin !== "number" || !isFinite(K.martin) || typeof K.mLo !== "number" || typeof K.mHi !== "number") return "";
  return wacSg2(K.mLo) + " ~ " + wacSg2(K.mHi) + (K.mZ === "in" ? (short ? " · 0 포함" : "(0 포함)") : K.mZ === "near" ? (short ? " · 끝이 0 에 바짝" : "(끝이 0 에 바짝 붙음)") : "");
}
// 마틴 비율 값 → 글(2026-12-30 11:31 개발 작업). 부호 · 소수 둘째 자리는 symcopy.js sycRkrMartin · cmpexport.js cxpRkrMartinLine 과 같게.
// undefined(함수 없음) → "" · null 이고 울서 0 → "–(고점 아래로 간 날 없음)" · null 이고 울서 > 0 → ""
function wacRkrMartinTxt(K) {
  if (!K || !K.ok || K.martin === undefined) return "";
  const v = K.martin; if (typeof v === "number" && isFinite(v)) return (Math.abs(v) < 0.005 ? "" : v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(2);
  return K.ulcer > 0 ? "" : "–(고점 아래로 간 날 없음)";
}
// 한 줄씩 → "" | "울서 15.47%(고점 아래 92% · 깊이 1에 −0.72)"
function wacRkrShort(K) { if (!K || !K.ok) return ""; const m = wacRkrMartinTxt(K), b = wacRkrBootTxt(K, true), mm = m && m.charAt(0) !== "–" ? " · 깊이 1에 " + m + (b ? ", 묶음 범위 " + b : "") : ""; return "울서 " + K.ulcer.toFixed(2) + "%(고점 아래 " + Math.round(K.share) + "%" + mm + ")"; }
// 자세히: 늘 한 줄 → "" | 글. P = cxpPct
function wacRkrLong(K, P) {
  if (!K) return "";
  if (!K.ok) return "낙폭 깊이·길이: 하루 등락이 " + K.n + "개뿐이라 셀 수 없음(" + K.need + "개 이상일 때 셈)";
  return "낙폭(" + (K.full ? "최근 1년" : "저장된 " + K.n + "거래일") + "): 최대 낙폭 " + P(K.mdd) + (K.mdd < 0 ? "(" + K.mddFrom + " → " + K.mddTo + ")" : "")
    + " · 낙폭 깊이·길이(울서 지수) " + K.ulcer.toFixed(2) + "% · 고점 아래 머문 날 " + K.under + " / " + K.n + "일(" + Math.round(K.share) + "%)"
    + (K.run ? " · 가장 길게 " + K.run + "거래일(" + K.runFrom + " 고점부터 " + (K.open ? "기간 끝까지 아직 못 되찾음" : K.runTo + "까지") + ")" : " · 날마다 고점에서 마침")
    + (wacRkrMartinTxt(K) ? " · 낙폭 깊이 1 만큼에(마틴 비율 방식) " + wacRkrMartinTxt(K) + (wacRkrBootTxt(K) ? " · 묶어 다시 뽑은 범위 " + wacRkrBootTxt(K) : "") : "");
}
// 글 끝 한 줄
function wacRkrNote(A, long) {
  const k = (A || []).filter(a => a && a.rkr), ok = k.filter(a => a.rkr.ok);
  if (!k.length) return "";
  const open = ok.filter(a => a.rkr.open).length, shy = k.length - ok.length;
  return "울서 지수(낙폭 깊이·길이) = 최근 1년 날마다 그때까지의 최고 종가 대비 낙폭(%)을 제곱해 평균한 값의 제곱근(깊이 빠질수록 · 오래 머물수록 커짐) · 고점 아래 % = 고점보다 낮게 마친 날의 비율 · 고점은 센 기간 첫날부터만 봄 · 고점과 같게 마치면 되찾은 것으로 셈(차트 탭 '수익과 흔들림을 함께 보면' 칸과 같은 셈 · 지난 기록의 모양일 뿐 앞으로의 위험 · 예측 아님)"
    + (ok.length ? ". " + ok.length + "개 가운데 가장 긴 고점 아래 구간이 기간 끝까지 이어진(아직 못 되찾은) 종목 " + open + "개" : "")
    + (ok.some(a => typeof a.rkr.martin === "number") ? ". 낙폭 깊이 1 만큼에(마틴 비율 방식, " + (long ? "" : "한 줄씩 글은 '깊이 1에', ") + "흔히 울서 성과 지수) = 같은 1년 하루 평균 등락 × 252 ÷ 울서 지수(무위험 금리 0% · 차트 탭 '수익과 흔들림을 함께 보면' 칸 · 비교 탭 표와 같은 셈)"
      + wacRkrBootNote(ok) : "")
    + (shy ? ". " + shy + "개 종목은 하루 등락이 모자라 셈하지 않음" : "");
}
// 마틴 범위 설명(2026-12-30 13:10). ok = 셈한 종목들. 범위가 하나도 없으면 예전 문장("오차 범위는 세지 않아 …") 그대로
function wacRkrBootNote(ok) {
  const num = ok.filter(a => typeof a.rkr.martin === "number" && isFinite(a.rkr.martin)), has = num.filter(a => wacRkrBootTxt(a.rkr));
  if (!has.length) return " · 오차 범위는 세지 않아 종목 사이 차이가 우연인지 가릴 수 없음";
  const zn = has.filter(a => a.rkr.mZ === "in" || a.rkr.mZ === "near").length, near = typeof RKR_NEAR_M === "number" ? RKR_NEAR_M : 0.3;
  return ". 묶음 범위(묶어 다시 뽑은 범위) = 하루 등락을 20거래일씩 묶어 1,000번 다시 뽑아 종가 길 · 울서 지수를 다시 잰 값의 가운데 95%(차트 탭 칸과 같은 씨앗이라 같은 값 · 값이 위로 길게 늘어져 위 끝은 난수에 따라 1 안팎 흔들림)"
    + " · 0 이 들었거나 끝이 0 에서 " + near + " 안쪽이면 이 기간 값이 0 보다 크다 · 작다고 가릴 수 없음 — 그런 종목 " + zn + "개 / 범위를 센 " + has.length + "개"
    + (num.length > has.length ? "(" + (num.length - has.length) + "개는 하루 등락이 100개 미만이거나 못 세어 범위 없음)" : "")
    + " · 종목 사이 차이의 범위는 세지 않아 두 종목 값 차이가 우연인지는 이 글로 가릴 수 없음(차트 탭 칸에 QQQ 와의 차이 범위만 있음) · 지난 한 시기를 다시 뽑은 것이라 겪지 않은 장세는 담지 못함";
}
// MFI 한 마디(2026-12-30 22:50 개발 작업, 22:31 메모의 남은 후보 ⑤). 차트 탭 "MFI(거래량 넣은 RSI)가 높았던 날 · 낮았던 날 뒤" 칸 · symcopy.js sycMfz 와 같은 함수
// (mfizone.js mfzTable, 늘 최근 1년)로 지금 MFI 14 · 구간 · 1년 안 위치 · 80 이상 / 20 이하였던 날 수와 가장 최근 날만 옮긴다. 그날 뒤 등락은 차트 탭 칸 · 이 종목 요약 복사에만(글이 길어지지 않게).
// R = 확정 일봉(sycRows 결과, mfzRows 가 고가 · 저가 · 거래량 있는 날만 다시 거름) → null(mfizone.js 없음) | {ok:false, n, need, flat} | {ok:true, now, zone, full, total, from, to, below, med, hi, lo, hiLast, loLast, zeroV}
const WAC_MFZ_SPAN = 252;
function wacMfz(R) {
  if (typeof mfzTable !== "function") return null;
  let T = null; try { T = mfzTable(R || [], WAC_MFZ_SPAN); } catch (e) { return null; }
  if (!T || !T.ok) return { ok: false, n: T ? T.n : 0, need: T ? T.need : 16, flat: !!(T && T.flat) };
  const D = T.R, L = D.length - 1, last = Q => (Q.last == null ? null : { d: D[Q.last].d, v: T.S[Q.last], since: Q.since });
  return { ok: true, now: T.now, zone: T.zone, full: T.total === WAC_MFZ_SPAN, total: T.total, from: D[T.from].d, to: D[L].d, below: T.below, med: T.med,
    hi: T.hi.idx.length, lo: T.lo.idx.length, hiLast: last(T.hi), loLast: last(T.lo), zeroV: T.zeroV };
}
const wacMfzHi = () => (typeof MFZ_HI === "number" ? MFZ_HI : 80), wacMfzLo = () => (typeof MFZ_LO === "number" ? MFZ_LO : 20);
const wacMfzZone = z => (z === "hi" ? wacMfzHi() + " 이상" : z === "lo" ? wacMfzLo() + " 이하" : wacMfzLo() + "과 " + wacMfzHi() + " 사이");
// 한 줄씩: 80 이상 · 20 이하일 때만 → "" | "MFI 82.3(80 이상)"
function wacMfzShort(M) { return M && M.ok && (M.zone === "hi" || M.zone === "lo") ? "MFI " + M.now.toFixed(1) + "(" + wacMfzZone(M.zone) + ")" : ""; }
// 자세히: 늘 한 줄 → "" | 글
function wacMfzLong(M) {
  if (!M) return "";
  if (!M.ok) return "MFI 14: " + (M.flat ? "최근 14거래일 대표 가격이 오르지도 내리지도 않았거나 거래량이 0 이라 셀 수 없음" : "저장 일봉(고가 · 저가 · 거래량 있는 날)이 " + M.n + "일뿐이라 셀 수 없음(" + M.need + "일 이상일 때 셈)");
  const w = (k, n, x) => "MFI " + k + " " + n + "일" + (x ? "(가장 최근 " + x.d + (x.since ? ", " + x.since + "거래일 전" : ", 마지막 거래일") + ")" : "");
  return "MFI 14(" + (M.full ? "최근 1년" : "저장된 " + M.total + "거래일") + "): 지금 " + M.now.toFixed(1) + "(" + wacMfzZone(M.zone) + ") · 다른 " + (M.total - 1) + "일 가운데 이보다 낮았던 날 " + M.below + "일 · 가운데 값 " + M.med.toFixed(1)
    + " · " + w(wacMfzHi() + " 이상", M.hi, M.hiLast) + " · " + w(wacMfzLo() + " 이하", M.lo, M.loLast) + (M.zeroV ? " · 거래량 0 인 날 " + M.zeroV + "일" : "");
}
// 글 끝 한 줄. A = wacText 의 종목 값 배열(a.mfz)
function wacMfzNote(A, long) {
  const k = (A || []).filter(a => a && a.mfz), ok = k.filter(a => a.mfz.ok);
  if (!k.length) return "";
  const shy = k.length - ok.length, hit = ok.filter(a => a.mfz.zone !== "mid").length;
  return "MFI 14(자금 흐름 지수) = 대표 가격((고가 + 저가 + 종가) ÷ 3) × 거래량을 전날보다 오른 날 · 내린 날로 나눠 14일 합으로 견준 0 ~ 100 값 · " + wacMfzHi() + " · " + wacMfzLo() + " 은 흔히 쓰는 관습값(차트 탭 'MFI(거래량 넣은 RSI)…' 칸과 같은 셈 · 확정 일봉 · 지금 가격 안 넣음)"
    + " · RSI 와 같은 가격 기록에서 나와 서로 겹침(따로 센 근거 아님) · 그날 뒤 등락은 차트 탭 칸 · 이 종목 요약 복사에 · 지난 기록을 센 것일 뿐 신호 · 확률 · 예측 아님"
    + (long ? "" : ". 한 줄씩 글에는 " + wacMfzHi() + " 이상 · " + wacMfzLo() + " 이하인 종목에만 적음(" + ok.length + "개 가운데 " + hit + "개)")
    + (shy ? ". " + shy + "개 종목은 일봉이 모자라거나 셀 수 없어 셈하지 않음" : "");
}
// 밤사이 갭 · 갭 메움 한 마디(2026-12-31 16:31 개발 작업, 16:10 메모의 이어 할 후보). 차트 탭 "밤사이 갭 · 갭 메움" 칸 · symcopy.js sycGap 과 같은 함수
// (gap.js gpsDays · gpsStats, 늘 최근 1년 252거래일 · GPS_MIN 60 · GPS_BIG 1% · GPS_NMIN 10 그대로)로 마지막 거래일 갭 · 그날 메움, 누적 등락의 밤사이 · 장중 몫,
// 1% 이상 갭 상승 · 하락의 그날 메움 비율(95% 윌슨, 10일 미만 "표본 부족")만 옮긴다. 시장 장세별 나눔은 이 종목 요약 복사 · 차트 탭 칸에만(글이 길어지지 않게). 새 셈 · 새 기준 없음.
// R = 확정 일봉(sycRows 결과, gpsDays 가 시가 · 고가 · 저가 있는 날만 다시 거름) → null(gap.js 없음) | {ok:false, n, need} | {ok:true, T, full, from, to, big, last:{d, gap, fill, intra}, night, inday, total, bigUp, bigDown}
const WAC_GAP_SPAN = 252;
function wacGap(R) {
  if (typeof gpsDays !== "function" || typeof gpsStats !== "function") return null;
  const MIN = typeof GPS_MIN === "number" ? GPS_MIN : 60, BIG = typeof GPS_BIG === "number" ? GPS_BIG : 1;
  let D; try { D = gpsDays(R || []).slice(-WAC_GAP_SPAN); } catch (e) { return null; }
  if (D.length < MIN) return { ok: false, n: D.length, need: MIN };
  const S = gpsStats(D, BIG), L = D[D.length - 1];
  return { ok: true, T: D.length, full: D.length === WAC_GAP_SPAN, from: D[0].d, to: L.d, big: BIG, last: { d: L.d, gap: L.gap, fill: L.fill, intra: L.intra },
    night: S.night, inday: S.inday, total: S.total, bigUp: S.bigUp, bigDown: S.bigDown };
}
// 갭 묶음 한 칸 → "70일 중 23일 메움 33%(95% 윌슨 23~44%)" | "8일 중 3일 메움 38%(표본 부족)" | "없음"
function wacGapCell(g) {
  if (!g || !g.n) return "없음";
  return g.n + "일 중 " + g.fill + "일 메움 " + (g.ratio * 100).toFixed(0) + "%" + (g.ci ? "(95% 윌슨 " + (g.ci.lo * 100).toFixed(0) + "~" + (g.ci.hi * 100).toFixed(0) + "%)" : "(표본 부족)");
}
const wacGapF2 = v => (v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(2) + "%";
const wacGapFill = f => (f == null ? "갭 없음" : f ? "그날 메움" : "그날 안 메움");
// 한 줄씩: 마지막 거래일 갭이 1% 이상일 때만 → "" | "마지막 날 갭 상승 +1.82% · 그날 안 메움(1년 1% 이상 갭 상승 70일 중 23일 메움)"
function wacGapShort(G) {
  if (!G || !G.ok || !(Math.abs(G.last.gap) >= G.big)) return "";
  const up = G.last.gap > 0, g = up ? G.bigUp : G.bigDown;
  return "마지막 날 갭 " + (up ? "상승 " : "하락 ") + wacGapF2(G.last.gap) + " · " + wacGapFill(G.last.fill)
    + (g && g.n ? "(" + (G.full ? "1년" : G.T + "거래일") + " " + G.big + "% 이상 갭 " + (up ? "상승" : "하락") + " " + g.n + "일 중 " + g.fill + "일 메움)" : "");
}
// 자세히: 늘 한 줄 → "" | 글
function wacGapLong(G) {
  if (!G) return "";
  if (!G.ok) return "밤사이 갭: 시가 있는 거래일이 " + G.n + "일뿐이라 셀 수 없음(" + G.need + "일 이상일 때 셈)";
  return "밤사이 갭(" + (G.full ? "최근 1년" : "저장된 " + G.T + "거래일") + "): 마지막 날(" + G.last.d + ") 시가 갭 " + wacGapF2(G.last.gap) + " · " + wacGapFill(G.last.fill)
    + " · 누적 등락 " + wacGapF2(G.total) + " = 밤사이만 " + wacGapF2(G.night) + " × 장중만 " + wacGapF2(G.inday)
    + " · " + G.big + "% 이상 갭 상승 " + wacGapCell(G.bigUp) + " · 하락 " + wacGapCell(G.bigDown);
}
// 글 끝 한 줄. A = wacText 의 종목 값 배열(a.gap)
function wacGapNote(A, long) {
  const k = (A || []).filter(a => a && a.gap), ok = k.filter(a => a.gap.ok);
  if (!k.length) return "";
  const shy = k.length - ok.length, hit = ok.filter(a => wacGapShort(a.gap)).length, big = ok.length ? ok[0].gap.big : (typeof GPS_BIG === "number" ? GPS_BIG : 1);
  return "밤사이 갭 = 그날 시가 ÷ 앞 거래일 종가 − 1 · 갭 메움 = 그날 일봉 저가(갭 상승) · 고가(갭 하락)가 앞 거래일 종가에 닿음(몇 시에 닿았는지는 모름) · 밤사이 몫 × 장중 몫 = 누적 등락(복리)"
    + " · 95% 윌슨 구간은 칸이 10일 이상일 때만 · 차트 탭 '밤사이 갭 · 갭 메움' 칸과 같은 셈(최근 1년 · 확정 일봉 · 분할 조정 · 배당 미반영) · 시장 장세별 나눔은 차트 탭 칸 · 이 종목 요약 복사에 · 지난 기록을 센 것일 뿐 다음 갭 · 메움의 확률 · 예측 아님"
    + (long ? "" : ". 한 줄씩 글에는 마지막 거래일 갭이 " + big + "% 이상인 종목에만 적음(" + ok.length + "개 가운데 " + hit + "개)")
    + (shy ? ". " + shy + "개 종목은 거래일이 모자라 셈하지 않음" : "");
}
// 글 끝 한 줄. A = wacText 의 종목 값 배열(a.rtd)
function wacRtdNote(A, long) {
  const k = (A || []).filter(a => a && a.rtd), ok = k.filter(a => a.rtd.ok);
  if (!k.length) return "";
  const shy = k.length - ok.length, sk = ok.filter(a => a.rtd.sw).length, fat = ok.filter(a => a.rtd.kw > 0).length, fl = ok.filter(a => a.rtd.flip).map(a => a.x.sym);
  return "등락 분포 = 최근 1년 하루 등락률(확정 종가). 치우침(왜도) 0 = 좌우 대칭 · 음수면 내림 쪽 꼬리가 긺, 꼬리 두께(초과 첨도) 종 모양 = 0 · 클수록 아주 큰 움직임이 잦았음. 값이 표준오차의 2배를 넘을 때만 판단 말을 붙임(차트 탭 '등락 분포' 칸과 같은 기준 · 날마다 독립인 종 모양 가정이라 두꺼운 꼬리 자료에선 표준오차가 작게 나올 수 있음 · 지난 기록을 센 것일 뿐 앞으로의 범위 · 확률 · 예측 아님)"
    + ". " + ok.length + "개 가운데 치우침 판단 " + sk + "개 · 양 끝이 두꺼움 " + fat + "개" + (fl.length ? " · 가장 먼 1개만 빼도 치우침 방향이 바뀜: " + fl.join(", ") : "")
    + (long && ok.some(a => a.rtd.tail) ? ". 끝 5% 평균(기대 손실) = 하루 등락이 아래 5% 경계 이하였던 날들만 모은 평균(오름 쪽은 위 5% 경계 이상 날들) · 경계보다 몇 %p 더 갔나도 적음 · 끝 값이 " + ((ok.find(a => a.rtd.tail) || {}).rtd.tail.min) + "개 미만이면 표본 부족 · 지난 기록의 평균일 뿐 앞으로의 손실 크기 아님(차트 탭 '등락 분포' 칸과 같은 셈)"
      + (ok.some(a => a.rtd.tail && a.rtd.tail.boot) ? (() => { const B = ok.find(a => a.rtd.tail && a.rtd.tail.boot).rtd.tail.boot;
        return ". 끝 5% 평균 옆 \"범위\" = 하루 등락을 " + B.block + "거래일씩 이어진 묶음으로 " + B.B.toLocaleString("en-US") + "번 다시 뽑아 끝 5% 평균을 다시 잰 값의 가운데 95%(블록 부트스트랩 · 차트 탭과 같은 씨앗이라 같은 값) — 끝에 든 값이 십여 개뿐이라 이만큼 흔들릴 수 있었다는 뜻 · 지난 한 시기를 다시 뽑은 것이라 겪지 않은 장세는 담지 못함 · 종목 사이 차이의 범위는 세지 않음 · 앞으로의 손실 범위 아님"; })() : "") : "")
    + (long ? "" : ". 한 줄씩 글에는 치우침 판단이 붙은 종목에만 적음")
    + (shy ? ". " + shy + "개 종목은 하루 등락이 모자라 셈하지 않음" : "");
}
// o = {list [{sym, name, etf, rows, te(glThemeEtf 값 | null), fee(xFeeOf 결과 | null), live(trlLiveOf 결과 | null), next(glNext 결과 | null), base}] (내 순서), none [일봉이 없는 티커], group(묶음 이름 | ""), q(QQQ 일봉 | null), today(미국 동부 날짜), kst(ms → 글자), fed(날짜 | ""), evOk, divOk, source, long, ask, feeState(EKF.state), briefDay(report.json date_kst)}
function wacText(o) {
  const P = (v, k = 1) => cxpPct(v, k), L = [], none = (o.none || []).slice(), A = [];
  (o.list || []).forEach(x => { const v = wacOne(x.rows); if (v) A.push(Object.assign({ x }, v)); else none.push(x.sym); });
  if (!A.length) return "";
  const day = A.reduce((m, a) => (a.d > m ? a.d : m), ""), late = glDays(day, o.today), off = a => (a.d === day ? "" : " (" + a.d + " 종가)");
  const D = d => { const k = glDays(o.today, d); return d.slice(5) + "(" + glWeekday(d) + (k === 0 ? ", 오늘)" : ", " + k + "일 뒤)"); };
  if (o.ask) L.push(WAC_ASK, "");
  L.push("내 관심종목 " + A.length + "개 요약" + (o.group ? " — 묶음 ‘" + o.group + "’" : ""), "기준: " + day + " 확정 종가 · 실시간 아님 · 내 순서대로(순위 아님)");
  if (late > WAC_LATE) L.push("주의: 저장된 종가가 오늘(미국 " + o.today + ")보다 " + late + "일 앞선 것. 아래 등락 · 지표는 모두 그날까지의 값");
  const q = o.q ? wacOne(o.q) : null, spans = b => WAC_SPANS.map(([t], i) => t + " " + P(b[i])).join(" · ");
  if (q && !A.some(a => a.x.sym === "QQQ")) L.push("견줄 값 QQQ" + (q.d === day ? "" : " (" + q.d + " 종가)") + ": 하루 " + P(q.day) + " · " + spans(q.back));
  L.push("");
  const sch = N => { const s = []; if (N && N.earn) s.push("실적 발표 " + D(N.earn.date)); if (N && N.divUp) s.push("배당락 " + D(N.divUp.ex)); return s; };
  A.forEach(a => {
    const c = a.c, S = a.S, G = a.G, ma = [20, 50, 200].map(k => wacSide(c, S.ma[k])).join("/"), pos = G ? (G.full ? "1년 범위 " : "저장된 " + G.span + "거래일 범위 ") + G.pos.toFixed(0) + "%" : "";
    const te = wacTe(a.x.te, a.x.sym);
    if (!o.long) { L.push([a.x.sym + " " + sycUsd(c) + off(a), "하루 " + P(a.day), WAC_SPANS.slice(0, 2).map(([t], i) => t + " " + P(a.back[i])).join(" · "), pos, "20/50/200일선 " + ma, S.rsi == null ? "" : "RSI " + S.rsi.toFixed(0), wacBigShort(a.big), wacNxdShort(a.nxd), wacRtdShort(a.rtd), wacRkrShort(a.rkr), wacMfzShort(a.mfz), wacGapShort(a.gap)].concat(sch(a.x.next), te && te.ok ? [te.short] : []).filter(Boolean).join(" · ")); return; }
    L.push("[" + a.x.sym + "] " + (a.x.name || "") + (a.x.etf ? " (ETF" + (wacKindOf(a.x) ? " · " + wacKindOf(a.x) : "") + (o.feeState === "ok" && wacFeeOne(a.x.fee) ? " · 총보수 " + (Math.round(a.x.fee.er * 100) / 100).toFixed(2) + "%" : "") + ")" : ""), "종가 " + sycUsd(c) + off(a) + " · 하루 " + P(a.day, 2) + (a.vol == null ? "" : " · 거래량은 앞 20거래일 평균의 " + a.vol.toFixed(2) + "배"));
    const bl = wacBigLong(a.big); if (bl) L.push(bl);   // 2026-12-29 16:10: 평소 흔들림의 몇 배(bigmove.js 기준)
    const nl = wacNxdLong(a.nxd); if (nl) L.push(nl);   // 2026-12-29 23:31: 다음 날 이어짐 · 되돌림(nextday.js 기준)
    const rl = wacRtdLong(a.rtd, P); if (rl) L.push(rl);   // 2026-12-30 05:31: 등락 분포 · 치우침 · 꼬리 두께(retdist.js 기준)
    const kl = wacRkrLong(a.rkr, P); if (kl) L.push(kl);   // 2026-12-30 09:50: 최대 낙폭 · 울서 지수 · 고점 아래 머문 날(riskret.js 기준)
    const ml = wacMfzLong(a.mfz); if (ml) L.push(ml);   // 2026-12-30 22:50: MFI 14 지금 값 · 1년 안 자리 · 80 이상 / 20 이하 날 수(mfizone.js 기준)
    const gl = wacGapLong(a.gap); if (gl) L.push(gl);   // 2026-12-31 16:31: 밤사이 갭 · 그날 메움 · 밤사이 · 장중 몫(gap.js 기준)
    const v = a.x.live; if (v && !v.why) L.push("지금 가격 " + sycUsd(v.px) + " (" + o.kst(v.at) + " 한국시간, " + (v.live ? "실시간 참고 호가" : "15분 늦은 체결가") + ") · 종가보다 " + P((v.px / c - 1) * 100, 2));
    L.push(spans(a.back)); if (G) L.push(pos + " · 최고가 대비 " + P(G.fromHi) + " · 최저가 대비 " + P(G.fromLo));
    L.push("20/50/200일선 " + ma + (S.rsi == null ? "" : " · RSI 14 " + S.rsi.toFixed(1)) + (S.sig == null ? "" : " · MACD 는 신호선 " + wacSide(S.macd, S.sig) + ", 0선 " + wacSide(S.macd, 0)));
    const s = sch(a.x.next); if (s.length) L.push(s.join(" · "));
    if (te) L.push("내 브리핑: " + te.long);
    L.push("");
  });
  if (!o.long) L.push("");
  if (o.fed) L.push("다음 FOMC 금리 결정 " + D(o.fed));
  L.push(o.evOk ? "일정은 미국 날짜이고 바뀔 수 있음. 실적 발표가 안 적힌 종목은 일정 목록에 없는 것" : "일정 자료를 읽지 못해 실적 발표 · FOMC 는 빠짐"); if (!o.divOk) L.push("배당 자료를 읽지 못해 배당락은 빠짐");
  const kn = wacKindNote(A); if (kn) L.push(kn);
  const fn = wacFeeNote(A, o.feeState); if (fn) L.push(fn);
  const tn = wacTeNote(A, o.briefDay); if (tn) L.push(tn);
  const bn = wacBigNote(A, o.long); if (bn) L.push(bn);
  const nn = wacNxdNote(A, o.long); if (nn) L.push(nn);
  const rn = wacRtdNote(A, o.long); if (rn) L.push(rn);
  const kn2 = wacRkrNote(A, o.long); if (kn2) L.push(kn2);
  const mn = wacMfzNote(A, o.long); if (mn) L.push(mn);
  const gn = wacGapNote(A, o.long); if (gn) L.push(gn);
  if (none.length) L.push("저장 일봉이 없어 뺀 종목: " + none.join(", "));
  L.push("범위 % = 장중 최저가 0% ~ 최고가 100% 사이 종가의 자리. 위/아래 = 종가가 그 이동평균선보다 위인지. – = 저장 일봉이 모자람", "1개월 22 · 3개월 63 · 1년 252거래일 전 종가와 견줌. 분할 조정, 배당 미반영");
  const w = cxpFill(A.map(a => ({ sym: a.x.sym, base: a.x.base || null }))); if (w) L.push(w);
  if (o.source) L.push("일봉 출처: " + o.source);
  L.push(XEX_FOOT);
  return L.join("\n");
}
// 2027-01-02 01:10 개발 작업: "앱으로 보내기"(휴대폰 공유 창). 공유 창 제목 — "관심종목 요약 · 반도체 · 8종목" / 묶음 없으면 "관심종목 요약 · 8종목" / 0종목 "관심종목 요약"
function wacShareTitle(group, n) {
  const g = String(group == null ? "" : group).replace(/\s+/g, " ").trim(), k = Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
  return "관심종목 요약" + (g ? " · " + g : "") + (k ? " · " + k + "종목" : "");
}
// 공유 결과: err 없으면 "ok" · AbortError(공유 창 닫음) "cancel" · 그 밖(막힌 곳 · 공유 기능 없음) "copy". symcopy.js sycShareOutcome 과 같은 규칙(그 파일이 없어도 돌게 따로 둠)
function wacShareOutcome(err) {
  if (err == null) return "ok";
  const n = typeof err === "string" ? err : err && err.name;
  return n === "AbortError" ? "cancel" : "copy";
}
if (typeof module !== "undefined") module.exports = { WAC_SPANS, WAC_ASK, wacOne, wacSide, wacKindOf, wacKindNote, wacFeeOne, wacFeeNote, wacTe, wacTeNote, WAC_BIG_SPAN, wacBig, wacBigShort, wacBigLong, wacBigNote, WAC_NXD_SPAN, wacNxd, wacNxdShort, wacNxdLong, wacNxdNote, WAC_RTD_SPAN, wacRtd, wacRtdTail, wacRtdTailBoot, wacRtdTailPart, wacRtdShort, wacRtdLong, wacRtdNote, WAC_RKR_SPAN, wacRkr, wacRkrBoot, wacRkrBootTxt, wacRkrBootNote, wacRkrMartinTxt, wacRkrShort, wacRkrLong, wacRkrNote, WAC_MFZ_SPAN, wacMfz, wacMfzShort, wacMfzLong, wacMfzNote, WAC_GAP_SPAN, wacGap, wacGapCell, wacGapShort, wacGapLong, wacGapNote, wacText, wacShareTitle, wacShareOutcome };

if (typeof document !== "undefined") (() => {
  const after = document.getElementById("watchList"); if (!after || typeof books === "undefined" || typeof watchItems !== "function") return;
  const mk = (tag, id, cls, text) => { const e = document.createElement(tag); if (id) e.id = id; if (cls) e.className = cls; if (text != null) e.textContent = text; if (tag === "button") e.type = "button"; return e; };
  // 칸 모양(.wxbox · .wxpanel · .cxpbox)은 cmpexport.js 의 것을 그대로 쓴다
  const SHUT = "관심종목 한 번에 요약 ▾", box = mk("section", "wacBox", "wxbox cxpbox"), btn = mk("button", "wacBtn", "wbtn", SHUT), panel = mk("div", "wacPanel", "wxpanel");
  box.setAttribute("aria-label", "관심종목 한 번에 요약"); panel.hidden = true; btn.setAttribute("aria-expanded", "false"); btn.setAttribute("aria-controls", "wacPanel");
  const ta = mk("textarea", "wacText"), acts = mk("div", "", "cxpa"), copy = mk("button", "wacCopy", "wbtn on", "복사"), share = mk("button", "wacShare", "wbtn", "앱으로 보내기"), say = mk("span", "wacState", "wqstate"), note = mk("p", "wacNote", "wqnote");
  ta.readOnly = true; ta.rows = 12; ta.spellcheck = false; ta.style.whiteSpace = "pre-wrap"; ta.setAttribute("aria-label", "복사할 관심종목 요약 글"); say.setAttribute("role", "status");
  const opt = { long: false, ask: false }, E = { state: "idle", ev: null, div: null };
  const seg = (key, label, items) => { const s = mk("div", "", "seg"); s.setAttribute("role", "group"); s.setAttribute("aria-label", label);
    items.forEach(([v, w]) => { const b = mk("button", "", "", w); b.setAttribute("aria-pressed", String(opt[key] === v)); b.addEventListener("click", () => { opt[key] = v; [...s.children].forEach(c => c.setAttribute("aria-pressed", String(c === b))); fill(); }); s.appendChild(b); }); return s; };
  share.hidden = typeof navigator === "undefined" || typeof navigator.share !== "function"; acts.append(copy, share, say); panel.append(seg("long", "길이", [[false, "한 줄씩"], [true, "자세히"]]), seg("ask", "담을 것", [[false, "값만"], [true, "질문도 붙이기"]]), ta, acts, note); box.append(btn, panel); after.after(box);
  const kst = ms => new Date(ms + 9 * 3600000).toISOString().slice(0, 16).replace("T", " ");
  const etDay = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  async function load() {
    if (E.state === "loading" || E.state === "ok") return; E.state = "loading";
    const get = async p => { try { const r = await fetch(p, { cache: "no-store" }); return r.ok ? await r.json() : null; } catch (e) { return null; } };
    [E.ev, E.div] = await Promise.all([get("data/events.json"), get("data/dividends.json")]); E.state = E.ev && E.div ? "ok" : "failed"; fill();
  }
  const feeOf = (sym, b) => { try { return b && b.type === "etf" && typeof xFeeOf === "function" ? xFeeOf(sym) : null; } catch (e) { return null; } };
  const feeSt = () => (typeof EKF !== "undefined" && EKF ? EKF.state : "failed");
  const kindOf = (sym, b) => { try { return typeof glEtfKind === "function" ? glEtfKind(sym, b, typeof X !== "undefined" && X && X.data && Array.isArray(X.data.items) ? X.data.items : null, typeof etfCat === "function" ? etfCat : null) : null; } catch (e) { return null; } };
  // 내 브리핑 같은 테마 ETF(watchte.js · glance.js 와 같은 값). 브리핑에 없는 종목 · 브리핑을 못 읽음 → null
  const teOf = (sym, rows) => { try {
    if (typeof R === "undefined" || R.state !== "ok" || !R.data || !Array.isArray(R.data.stocks) || typeof glThemeEtf !== "function") return null;
    const s = R.data.stocks.find(x => x && x.ticker === sym); if (!s) return null;
    return glThemeEtf(s, R.data.themes, typeof window.rteGot === "function" ? window.rteGot() : null, window.RTE || null, sym, rows, Date.now());
  } catch (e) { return null; } };
  let cur = { group: "", n: 0 };   // 공유 창 제목용(마지막으로 채운 묶음 · 종목 수)
  function fill() {
    if (panel.hidden) return;
    if (typeof watchReady !== "undefined" && !watchReady || E.state === "loading") { ta.value = ""; copy.disabled = true; share.disabled = true; note.textContent = "자료를 불러오는 중…"; return; }
    const g = W.grpView || "", all = watchGroupFilter(watchItems(order, W.docs), g).map(x => x.sym), has = all.filter(s => books[s] && books[s].rows), today = etDay(), metas = (typeof indexInfo !== "undefined" && indexInfo && indexInfo.tickers) || [];
    const list = has.map(sym => { const b = books[sym], R = sycRows(b.rows), end = R[R.length - 1]; let live = null; try { live = end ? window.trlLiveOf(sym, end, end.c, 10) : null; } catch (e) { live = null; }
      return { sym, name: b.name, etf: b.type === "etf", rows: R, live, next: glNext(E.ev, E.div, sym, today), kind: kindOf(sym, b), fee: feeOf(sym, b), base: typeof window.dyfBaseDay === "function" ? window.dyfBaseDay(sym) : null, te: teOf(sym, b.rows) }; });
    try { if (typeof watchFeeEnsure === "function") watchFeeEnsure(has); } catch (e) { /* 총보수 줄만 빠짐 */ }   // 다 읽으면 renderWatch → again → 이 글이 다시 채워짐
    const fed = glNext(E.ev, E.div, "", today).fed;
    const t = wacText({ list, none: all.filter(s => !has.includes(s)), group: g === WATCH_GROUP_NONE ? "묶음 없음" : g, q: books.QQQ ? books.QQQ.rows : null, today, kst, fed: fed ? fed.date : "", evOk: !!E.ev, divOk: !!E.div, source: cxpSource(metas, has), long: opt.long, ask: opt.ask, feeState: feeSt(), briefDay: typeof R !== "undefined" && R.data ? R.data.date_kst : "" });
    if (ta.value !== t) { ta.value = t; ta.scrollTop = 0; say.textContent = ""; }
    copy.disabled = !t; share.disabled = !t; cur = { group: g === WATCH_GROUP_NONE ? "묶음 없음" : g, n: has.length };
    note.textContent = t ? (opt.ask ? "맨 앞에 Claude 에게 물을 말이 붙습니다. 대화에 붙여 넣으면 됩니다. " : "") + (g ? "지금 고른 묶음만 담았습니다. " : "") + "내 평균 단가 · 주식 수 · 손익 · 메모는 들어가지 않습니다. 종목은 내 순서대로이며 순위가 아닙니다." : "담을 종목이 없습니다. 저장 일봉이 있는 종목만 담을 수 있습니다.";
  }
  const toggle = open => { panel.hidden = !open; btn.setAttribute("aria-expanded", String(open)); btn.textContent = open ? "관심종목 요약 접기 ▴" : SHUT; say.textContent = ""; if (open) { load(); fill(); } };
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
  // 앱으로 보내기(2027-01-02 01:10): 글상자와 같은 글을 휴대폰 공유 창으로. 닫으면 취소 알림만, 막히면 같은 글을 대신 복사
  share.addEventListener("click", async () => {
    const t = ta.value; if (!t) { say.textContent = "보낼 글이 없습니다."; say.className = "wqstate warn"; return; }
    let err = null;
    try { if (typeof navigator.share !== "function") throw new Error("no share"); await navigator.share({ title: wacShareTitle(cur.group, cur.n), text: t }); } catch (x) { err = x || new Error("share failed"); }
    const r = wacShareOutcome(err);
    if (r === "ok") { say.textContent = "공유 창으로 보냈습니다(고른 앱에서 확인해 주세요)."; say.className = "wqstate ok"; return; }
    if (r === "cancel") { say.textContent = "보내기를 취소했습니다."; say.className = "wqstate"; return; }
    const ok = await copyText(t);
    say.textContent = ok ? "이 화면에서는 앱으로 보내기가 막혀 대신 복사했습니다. 붙여 넣으면 됩니다." : "앱으로 보내기와 자동 복사가 모두 막혔습니다. 글상자를 길게 눌러 ‘전체 선택 → 복사’ 해 주세요."; say.className = "wqstate " + (ok ? "ok" : "warn");
  });
  // 종목을 넣고 빼거나 묶음을 바꾸면 글도 다시 만든다(글을 손으로 고르는 동안은 그대로 둔다)
  // 자리: 목록 바로 아래. 백업 카드(mybackup.js)는 가져오기 칸(#wiBox)이 없으면 목록 바로 뒤를 지키므로, 그 칸이 생긴 뒤에만 옮긴다(서로 밀어내지 않게)
  const seat = () => { if (document.getElementById("wiBox") && after.nextElementSibling !== box) after.after(box); };
  const again = () => { seat(); if (document.activeElement !== ta) try { fill(); } catch (e) { console.log("watchcopy", e); } };
  if (typeof renderWatch === "function") { const w0 = renderWatch; renderWatch = function () { const v = w0.apply(this, arguments); again(); return v; }; }
  document.addEventListener("books-ready", again);
  // 찾기(quickfind.js x:watchcopy)
  window.wacOpen = () => { if (panel.hidden) toggle(true); return box; };
})();
