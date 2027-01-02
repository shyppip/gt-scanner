// cmpexport.js — 비교 탭 "표 내보내기" (2026-12-23 개발 작업). 시장 탐색의 "목록 내보내기"(xexport.js) · "비교 표 내보내기"(secexport.js)의 짝.
// "기간 등락률" 표(#cmpTable) 아래와 "날마다 등락" 표(#cmpDgrTable) 아래에 단추가 하나씩 있다. 지금 화면의 정렬 · 종목 범위 · 넘겨 본 5거래일 그대로 글 / 표(CSV)로 만들어 복사한다.
// 새 계산·추천은 없다 — compare.js renderCompare 와 daygrid.js paint 가 표를 그릴 때마다 cmpExpGive(kind, 정렬한 줄, 정보)로 넘긴 값을 옮겨 적고 반올림만 한다(글: 화면과 같은 자릿수, CSV: 소수 둘째 자리). 저장하는 것은 없다.
// 21:10 회차: "낙폭 · 변동성" 표(#cmpDdFoot 위)와 "월별 수익률" 표(#cmpMonFoot 위)에도 같은 단추. compare.js cmpDdRender · monthly.js cmpMonRender 가 "dd" · "mon" 으로 넘긴다.
// 21:55 회차: "실적 · 주가 배수" 표(#cmpFinFoot 위)에도 같은 단추. fincmp.js 가 "fin" 으로 넘기고, 고른 보기(벌이 · 주가와 견주기 · 분기별 흐름) 그대로 나온다.
// 22:12 회차: "시장·섹터와 견주기" 표(#cmpRelFoot 위)와 "수익과 흔들림" 표(두 종목 짝지어 보기 #cmpRkrPair 위)에도 같은 단추. compare.js cmpRelRender · rkrcmp.js paint 가 "rel" · "rkr" 로 넘긴다.
// 안내 문구 XEX_FOOT(xexport.js) · CSV 칸 watchCsvCell(watch.js)을 그대로 쓴다. 이어 붙인 거래일은 dayfill.js 의 dyfBaseDay 로 알아내 글에 밝힌다.
// 23:11 회차: "함께 움직인 정도(상관계수)" 표(#cmpCorrFoot 위)에도 같은 단추("corr"). 이 칸에만 "쌍 목록(CSV)" 모양이 하나 더 있다.
// 2026-12-25: "시장 몫 · 종목 몫" 표(#cmpMpcFoot 위)에도 같은 단추("mvp"). mvpcmp.js draw 가 고른 날(하루 · 오늘 · 5일 합) 그대로 넘긴다.
// 2026-12-25: "이동평균선과의 거리" 표(#cmpMavFoot 위)에도 같은 단추("mav"). mavcmp.js 가 고른 보기(지금 거리 · 선을 넘은 횟수) 그대로 넘긴다.
// 2026-12-25: "MACD" 표(#cmpMcxFoot 위, "mcx" — macdcmp.js 가 고른 신호선 · 0선 보기 그대로)와 "RSI · 볼린저 밴드" 표(#cmpZonFoot 위, "zon" — zonecmp.js)에도 같은 단추.
// 2027-01-02 07:51 개발 작업: "RSI · 밴드 표"("zon") 글 · CSV 에 종목마다 스토캐스틱 %K · CCI 20 · 파라볼릭 SAR 한 줄 · 15칸(같은 칸 아래 osccmp.js 작은 표와 같은 셈, cxpZonOscOf · cxpZonOscLine · cxpZonOscCsv).
// 2027-01-02 08:50 개발 작업: 같은 한 줄 · CSV 에 아룬 25 위 · 아래 선 · 어느 쪽이 위 · 며칠째(4칸 aroon_*)를 더함 — aroonzone.js aroTable 을 osccmp.js oscRow 다섯째 인자로 넘김(새 계산 없음). "가장 최근"도 아룬 엇갈린 날까지 견줌(osccmp.js 표와 같음).
// 2027-01-02 11:50 개발 작업: 같은 "zon" 글 · CSV 에 종목마다 차이킨 자금 흐름 CMF 20 한 줄 · 10칸(cmfzone.js cmfTable 을 그대로 부름, 새 계산 없음 — cxpZonCmfOf · cxpZonCmfLine · cxpZonCmfCsv). CSV 는 klt_* 뒤 · note 앞에 cmf_* 10칸.
// 2027-01-02 13:31 개발 작업: 같은 "zon" 글 · CSV 에 종목마다 거래량 누적 OBV 한 줄 · 12칸(obvzone.js obvTable 을 그대로 부름, 새 계산 없음 — cxpZonObvOf · cxpZonObvLine · cxpZonObvCsv). CSV obv_* 는 latest_any_* 뒤 · note 앞. "켈트너 · CMF 까지 보면 가장 최근" → "켈트너 · CMF · OBV 까지 보면 가장 최근"(oscLast 일곱 인자, 비교 탭 작은 표와 같음) — CSV latest_any_* 에 OBV 사건도 들어감(latest_cross_* 는 그대로).
// 2027-01-02 17:31 개발 작업: 같은 "zon" 글 · CSV 에 종목마다 하이킨아시 봉 한 줄 · 12칸(hazone.js hakTable 을 그대로 부름, 새 계산 없음 — cxpZonHakOf · cxpZonHakLine · cxpZonHakCsv, "가장 최근"에는 넣지 않음)
// 2027-01-02 18:50 개발 작업: 같은 "zon" 글 · CSV 에 종목마다 슈퍼트렌드 한 줄 · 12칸(sptzone.js sptTable 을 그대로 부름, 새 계산 없음 — cxpZonSptOf · cxpZonSptLine · cxpZonSptCsv, "가장 최근"에는 넣지 않음). CSV spt_* 는 hak_* 뒤 · note 앞.
// 2027-01-02 20:10 개발 작업: 같은 "zon" 글 · CSV 에 종목마다 돈치안 채널 한 줄 · 15칸(dchzone.js dchTable 을 그대로 부름, 새 계산 없음 — cxpZonDchOf · cxpZonDchLine · cxpZonDchCsv, "가장 최근"에는 넣지 않음). CSV dch_* 는 spt_* 뒤 · note 앞.
// 2027-01-02 21:31 개발 작업: 같은 "zon" 글 · CSV 에 종목마다 보텍스 VI+ · VI− 한 줄 · 11칸(vtxzone.js vtxTable 을 그대로 부름, 새 계산 없음 — cxpZonVtxOf · cxpZonVtxLine · cxpZonVtxCsv, "가장 최근"에는 넣지 않음). CSV vtx_* 는 dch_* 뒤 · note 앞.
// 2027-01-02 22:50 개발 작업: 같은 "zon" 글 · CSV 에 종목마다 초피니스 지수 한 줄 · 10칸(chopzone.js chzTable 을 그대로 부름, 새 계산 없음 — cxpZonChpOf · cxpZonChpLine · cxpZonChpCsv, "가장 최근"에는 넣지 않음). CSV chop_* 는 vtx_* 뒤 · note 앞.
// 2027-01-03 00:10 개발 작업: 같은 "zon" 글 · CSV 에 종목마다 TRIX 18 한 줄 · 10칸(trixzone.js trxTable 을 그대로 부름, 새 계산 없음 — cxpZonTrxOf · cxpZonTrxLine · cxpZonTrxCsv, "가장 최근"에는 넣지 않음). CSV trix_* 는 chop_* 뒤 · note 앞.
// 2027-01-03 01:31 개발 작업: 같은 "zon" 글 · CSV 에 종목마다 얼티밋 오실레이터(UO 7 · 14 · 28) 한 줄 · 10칸(uozone.js uozTable 을 그대로 부름, 새 계산 없음 — cxpZonUozOf · cxpZonUozLine · cxpZonUozCsv, "가장 최근"에는 넣지 않음). CSV uo_* 는 trix_* 뒤 · note 앞.
// 2027-01-02 16:10 개발 작업: 같은 "zon" 글 · CSV 에 종목마다 일목 구름 한 줄 · 14칸(ichzone.js ichTable 을 그대로 부름, 새 계산 없음 — cxpZonIchOf · cxpZonIchLine · cxpZonIchCsv, "가장 최근"에는 넣지 않음)
// 2027-01-02 14:50 개발 작업: 같은 "zon" 글 · CSV 에 종목마다 가격 변화율 ROC 12 한 줄 · 12칸(roczone.js rocTable 을 그대로 부름, 새 계산 없음 — cxpZonRocOf · cxpZonRocLine · cxpZonRocCsv). CSV roc_* 는 obv_* 뒤 · note 앞. ROC 는 "가장 최근"(latest_cross_* · latest_any_*)에 넣지 않음(osccmp.js 표와 같음).
// 2027-01-02 09:50 개발 작업: 같은 "zon" 글 · CSV 에 종목마다 켈트너 채널(20일 EMA ± 2 × ATR 10) 한 줄 · 11칸(keltzone.js kltTable 을 그대로 부름, 새 계산 없음 — cxpZonKltOf · cxpZonKltLine · cxpZonKltCsv). CSV 는 아룬 칸 뒤 · note 앞에 klt_* 11칸.
// 2026-12-30 23:31 개발 작업: "RSI · 밴드 표"("zon") 글 · CSV 에 종목마다 MFI 14 한 줄 · 9칸(같은 칸 아래 mfzcmp.js 작은 표와 같은 셈, cxpZonMfcOf · cxpZonMfcLine · cxpZonMfcCsv).
// 2026-12-25: "다음 종가가 얼마면 지표가 바뀌나" 표(#cmpFlpFoot 위, "flp" — flipcmp.js 가 고른 일봉 · 주봉과 경계 그대로)에도 같은 단추.
// 2026-12-25: "고점에서 떨어지면 팔았다면" 표(#cmpTrlFoot 위, "trl" — trailcmp.js 가 고른 보기 · 폭 · 기간 · 견줄 가격 그대로)에도 같은 단추.
// 2026-12-25: "실적 발표 때 움직임" 표(#cmpEmFoot 위, "emv" — earncmp.js) · "그날부터 거래된 평균 가격" 표(#cmpAvxFoot 위, "avx" — avgcmp.js) · "같은 날 함께 내린 정도" 표(#cmpTgdFoot 위, "tgd" — togcmp.js)에도 같은 단추. 고른 보기 그대로 넘긴다.
// 2026-12-27 17:50 회차: "ADX 추세 세기" 표(#cmpAdxFoot 위, "adx" — adxcmp.js 가 고른 기간 · 정렬 · 범위 그대로)에도 같은 단추.
// 2026-12-28 01:50 회차: "캔들 모양 견주기" 표(#cmpCdlFoot 위, "cdl" — cmpcdl.js 가 고른 모양 · 기간 · 며칠 뒤 · 정렬 · 범위 그대로)에도 같은 단추.
// 2026-12-29 14:31 회차: "크게 오른 날 · 내린 날 뒤 견주기" 표(#cmpBmvFoot 위, "bmv" — bigcmp.js 가 고른 쪽 · 기간 · 며칠 뒤 · 발표 날 · 정렬 · 범위 그대로)에도 같은 단추.
// 2026-12-29 22:50 회차: "다음 날 이어짐 · 되돌림" 표(#cmpNxdFoot 위, "nxd" — nxdcmp.js 가 고른 기간 · 국면 · 정렬 · 범위 그대로)에도 같은 단추.
// 2026-12-30 04:50 회차: "등락 분포 (지난 기록)" 표(#cmpRtdFoot 위, "dst" — distcmp.js 가 고른 길이 · 기간 · 정렬 · 범위 그대로, 치우침 · 꼬리 두께 포함)에도 같은 단추.
// 2026-12-30 17:10 회차: "올해 들어 · 분기별" 표(#cmpYtdFoot 위, "ytd" — ytdcmp.js 가 고른 보기(올해 · 분기마다) · 정렬 · 범위 그대로)에도 같은 단추.
// 2026-12-29 02:31 회차: "24시간 등락" 표(#cmp24Foot 위, "h24" — compare.js cmp24Render 가 받은 값 그대로)에도 같은 단추. 받기 전에는 단추가 숨는다.
const CXP_FMTS = [["text", "글"], ["csv", "표(CSV)"]];
const CXP_SPANS = [["d1", "1일"], ["d5", "5일"], ["m1", "1개월"], ["m3", "3개월"]];
const cxpNum = v => typeof v === "number" && isFinite(v);
const cxpR2 = v => (cxpNum(v) ? Number(v.toFixed(2)) + 0 : null);
function cxpPct(v, n) { if (!cxpNum(v)) return "–"; const s = Math.abs(v).toFixed(n); return (+s === 0 ? "" : v < 0 ? "\u2212" : "+") + s + "%"; }
// 저장본 뒤에 이어 붙인 날: rows[{sym, date(마지막 날), base(저장본 마지막 날 | null)}] → 안내 한 줄 | ""
function cxpFill(rows) {
  const g = {}; rows.forEach(r => { if (r.base) (g[r.base] = g[r.base] || []).push(r.sym); });
  const k = Object.keys(g).sort(); if (!k.length) return "";
  return "이 화면에서 이어 붙인 날이 들어 있음(Alpaca SIP 일봉, 분할 조정): " + k.map(d => d + " 뒤 — " + g[d].join("·")).join(" / ");
}
// ── 낙폭·변동성 표 · 월별 수익률 표 (2026-12-23 21:10 회차에 더함) ──
// rows[{sym, name, etf, date, base, dd(cmpDrawdown 결과), nw(cddNow 결과 | null), byNow(큰 숫자가 지금 가격 기준인지)}], o = {scope, sort, span(기간 이름), source}
// 숫자는 dd · nw 의 % 값을 그대로 쓰고 반올림만 한다. 지금 가격이 종가와 크게 다르면(nw.jump) 비운다.
function cxpDdCsv(rows) {
  const out = [["ticker", "name", "type", "from", "to", "return_days", "from_peak_close_pct", "from_peak_now_pct", "now_price_kst", "peak_date", "max_drawdown_pct", "mdd_peak_date", "mdd_trough_date", "recovered_date", "need_to_recover_pct", "volatility_annual_pct", "worst_day_pct", "worst_day_date", "best_day_pct", "best_day_date", "note"]];
  rows.forEach(r => {
    const d = r.dd, a = [r.sym, r.name || null, r.etf ? "ETF" : "주식", d.from, d.to, d.n];
    if (d.short) { out.push(a.concat(Array(14).fill(null), ["표본 부족"])); return; }
    const m = d.mdd, ok = r.nw && !r.nw.jump;
    out.push(a.concat([cxpR2(d.fromPeak), ok ? cxpR2(r.nw.fromPeak) : null, ok ? cxpKst(r.nw.at) : null, d.peak.d, m ? cxpR2(m.pct) : 0, m ? m.peakD : null, m ? m.troughD : null, m ? m.rec : null, m ? cxpR2(m.need) : null,
      cxpR2(d.vol), cxpR2(d.worst.pct), d.worst.d, cxpR2(d.best.pct), d.best.d, m && !m.rec ? "회복 전" : null]));
  });
  return out;
}
const cxpKst = ms => new Date(ms + 9 * 3600000).toISOString().slice(0, 16).replace("T", " ");
function cxpDdLines(rows, o) {
  const L = [], ok = rows.filter(r => !r.dd.short), cnt = {}, span = r => r.dd.from + " ~ " + r.dd.to;
  ok.forEach(r => { cnt[span(r)] = (cnt[span(r)] || 0) + 1; });
  const per = Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a]), main = per[0], now = ok.filter(r => r.byNow);
  L.push(o.scope + " 낙폭 · 변동성 — 최근 " + o.span, rows.length + "종목 · " + o.sort + (main ? " · " + main + (per.length > 1 ? "(기간이 다른 종목은 줄에 따로 적음)" : "") : "") + " · 정규장 종가 기준"
    + (now.length ? "(지금 가격 기준은 줄마다 따로 적음)" : " · 실시간 아님"), "");
  rows.forEach((r, i) => {
    const d = r.dd, top = (i + 1) + ". " + r.sym + (r.name ? " " + r.name : "") + (d.short || span(r) === main ? "" : " (" + span(r) + ")");
    if (d.short) { L.push(top, "   표본 부족 — 일간 수익률 " + d.n + "개"); return; }
    const m = d.mdd, close = "고점 대비 " + cxpPct(d.fromPeak, 1) + (d.fromPeak < 0 ? "(최고 종가 " + d.peak.d + ")" : "(기간 최고 종가)");
    L.push(top, "   " + (r.byNow ? "고점 대비 " + cxpPct(r.nw.fromPeak, 1) + "(지금 가격, " + cxpKst(r.nw.at) + " 한국시간 " + (r.nw.live ? "실시간 참고 호가" : "15분 늦은 체결가") + ") · 종가 기준 " + cxpPct(d.fromPeak, 1) : close),
      "   " + (m ? "최대 낙폭 " + cxpPct(m.pct, 1) + "(" + m.peakD + " → " + m.troughD + ", " + (m.rec ? m.rec + " 회복" : "회복 전 · 고점까지 " + cxpPct(m.need, 1)) + ")" : "최대 낙폭 없음"),
      "   변동성 연 " + d.vol.toFixed(0) + "% · 최악의 하루 " + cxpPct(d.worst.pct, 1) + "(" + d.worst.d + ")");
  });
  L.push("", "최대 낙폭 = 기간 안에서 앞선 최고 종가부터 그 뒤 가장 낮은 종가까지. 변동성 = 일간 수익률 표준편차 × √252. 종가만 보므로 장중 낙폭은 더 클 수 있음.");
  return L;
}
// rows[{sym, name, etf, date, base, beat, both, cells{ym: {ret(비율), partial, to}}}], o = {scope, sort, months[ym], med{ym: 비율|null}(가운데 값 줄이 화면에 있을 때만), source}
const cxpYm = (ym, all) => (all.length && all[0].slice(0, 4) !== all[all.length - 1].slice(0, 4) ? ym.slice(2, 4) + "년 " : "") + +ym.slice(5) + "월";
const cxpX100 = v => (cxpNum(v) ? v * 100 : null);
function cxpMonNote(r, months) {
  return months.filter(ym => r.cells[ym] && r.cells[ym].partial).map(ym => ym + (r.cells[ym].partial === "first" ? " 부분(달 중간부터)" : " " + +r.cells[ym].to.slice(8) + "일까지")).join(" / ");
}
function cxpMonCsv(rows, o) {
  const ref = rows.some(r => r.beat != null), out = [["ticker", "name", "type"].concat(o.months.map(m => m + "_pct"), ref ? ["beat_qqq_months", "compared_months"] : [], ["note"])];
  rows.forEach(r => out.push([r.sym, r.name || null, r.etf ? "ETF" : "주식"].concat(o.months.map(m => (r.cells[m] ? cxpR2(cxpX100(r.cells[m].ret)) : null)), ref ? (r.beat == null ? [null, null] : [r.beat, r.both]) : [], [cxpMonNote(r, o.months) || null])));
  return out;
}
function cxpMonLines(rows, o) {
  const M = o.months, L = [], nm = m => cxpYm(m, M), ends = [...new Set(rows.map(r => r.date))].sort();
  L.push(o.scope + " 월별 수익률 — " + M[0] + " ~ " + M[M.length - 1], rows.length + "종목 · " + o.sort + " · " + ends[ends.length - 1] + "까지의 정규장 종가 기준 · 실시간 아님", "");
  rows.forEach((r, i) => {
    L.push((i + 1) + ". " + r.sym + (r.name ? " " + r.name : "") + (r.both ? " — QQQ보다 나은 달 " + r.beat + "/" + r.both : ""),
      "   " + M.map(m => { const c = r.cells[m]; return nm(m) + " " + (c ? cxpPct(cxpX100(c.ret), 1) + (c.partial === "first" ? "(부분)" : c.partial ? "(" + +c.to.slice(8) + "일까지)" : "") : "–"); }).join(" · "));
  });
  if (o.med) L.push("가운데 값", "   " + M.map(m => nm(m) + " " + cxpPct(cxpX100(o.med[m]), 1)).join(" · "));
  L.push("", "달 수익률 = 그 달 마지막 종가 ÷ 앞 달 마지막 종가. '부분' = 시세가 그 달 중간부터 있어 첫 종가부터 잰 값." + (rows.some(r => r.both) ? " QQQ 견줌은 둘 다 완성된 달만 셈." : ""));
  return L;
}
// ── 실적 · 주가 배수 표 (2026-12-23 21:55 회차에 더함) ──
// rows = fincmp.js fncRow 결과 + {name, etf, base}, o = {view "earn|price|qtr", scope, sort, got(재무 자료 받은 날), left(빠진 종목 안내), source(일봉 출처)}. 새 계산 없음 — 옮겨 적고 반올림만 한다.
// 글의 자릿수는 화면(fincmp.js pct · rate · times · usd)과 같다: 100% 이상은 소수 없이, 돈은 억 달러. CSV 의 돈은 백만 달러.
const cxpFinPct = v => (!cxpNum(v) ? "–" : (Math.abs(v) < 0.05 ? "" : v < 0 ? "\u2212" : "+") + Math.abs(v).toLocaleString("en-US", { minimumFractionDigits: Math.abs(v) >= 100 ? 0 : 1, maximumFractionDigits: Math.abs(v) >= 100 ? 0 : 1 }) + "%");
const cxpFinRate = v => (!cxpNum(v) ? "–" : (v <= -0.05 ? "\u2212" : "") + Math.abs(v).toFixed(1) + "%");
const cxpFinX = v => (!cxpNum(v) ? "–" : v.toLocaleString("en-US", { minimumFractionDigits: v < 100 ? 1 : 0, maximumFractionDigits: v < 100 ? 1 : 0 }) + "배");
const cxpFinUsd = v => (!cxpNum(v) ? "–" : (v < 0 ? "\u2212" : "") + (Math.abs(v) / 1e8).toLocaleString("en-US", { maximumFractionDigits: Math.abs(v) < 1e10 ? 1 : 0 }) + "억 달러");
const cxpFinM = v => (cxpNum(v) ? cxpR2(v / 1e6) : null);
const cxpFinQ = r => [3, 2, 1, 0].map(i => r.qs[r.qs.length - 1 - i] || null);   // 3분기 전 ~ 최근
// 줄마다 붙는 까닭 · 주의(화면의 작은 글씨 · 길게 눌러 보는 설명에 있던 것)
function cxpFinNote(r, view, text) {   // text = 글에는 순이익 자리에 "흑자로"가 이미 있어 그 까닭을 겹쳐 적지 않는다
  const a = [];
  if (!r.ok) a.push("이어진 4개 분기 매출이 모두 있지 않음");
  if (r.newer) a.push(r.newer + " 발표 실적은 아직 안 들어 있음");
  if (!text && r.ok && view !== "qtr" && r.niYoy == null && r.niWhy) a.push("순이익 " + r.niWhy + "(앞 4분기 적자라 증감률 없음)");
  if (r.ok && view === "price") {
    if (r.loss) a.push("적자라 PER 없음"); if (r.split) a.push("마지막 공시 뒤 분할이 있어 배수 없음");
    else if ((r.per == null && !r.loss) || r.psr == null) a.push("주식 수를 몰라 비운 배수가 있음");
    if (r.per != null && r.perHow === "ni") a.push("PER 은 종가 × 주식 수 ÷ 순이익으로 셈한 근사값");
    if (r.psr != null && r.shares && r.shares.how === "cap") a.push("주식 수는 시가총액으로 되짚은 값");
  }
  if (view === "qtr") cxpFinQ(r).forEach(k => { if (k && k.wk) a.push(k.end + " 분기는 1년 전보다 " + Math.abs(k.wk) + "주 " + (k.wk > 0 ? "긺" : "짧음")); });
  return a.join(" / ");
}
function cxpFinCsv(rows, o) {
  const v = o.view, head = ["ticker", "name", "last_quarter_end"], P = ["q3_ago", "q2_ago", "q1_ago", "latest"];
  const col = { earn: ["revenue_4q_usd_m", "revenue_prev_4q_usd_m", "revenue_yoy_pct", "op_margin_pct", "op_margin_year_ago_pct", "net_margin_pct", "net_margin_year_ago_pct", "net_income_4q_usd_m", "net_income_prev_4q_usd_m", "net_income_yoy_pct"],
    price: ["price_date", "price", "per", "eps_4q", "psr", "revenue_4q_usd_m", "net_income_yoy_pct", "price_1y_pct"],
    qtr: [].concat(...P.map(p => ["end", "revenue_usd_m", "revenue_year_ago_usd_m", "revenue_yoy_pct", "net_income_usd_m", "net_margin_pct"].map(n => p + "_" + n))) }[v];
  return [head.concat(col, ["note"])].concat(rows.map(r => {
    let c;
    if (v === "qtr") c = [].concat(...cxpFinQ(r).map(k => (k ? [k.end, cxpFinM(k.rev), cxpFinM(k.rev0), cxpR2(k.yoy), cxpFinM(k.ni), cxpR2(k.nim)] : Array(6).fill(null))));
    else if (!r.ok) c = Array(col.length).fill(null);   // 화면도 이 줄은 셈하지 않는다
    else if (v === "earn") c = [cxpFinM(r.rev), cxpFinM(r.rev0), cxpR2(r.revYoy), cxpR2(r.opm), cxpR2(r.opm0), cxpR2(r.nim), cxpR2(r.nim0), cxpFinM(r.ni), cxpFinM(r.ni0), cxpR2(r.niYoy)];
    else c = [r.pxDay, cxpR2(r.px), cxpR2(r.per), r.perHow === "eps" ? cxpR2(r.eps) : null, cxpR2(r.psr), cxpFinM(r.rev), cxpR2(r.niYoy), cxpR2(r.px1y)];
    return [r.sym, r.name || null, r.end || null].concat(c, [cxpFinNote(r, v) || null]);
  }));
}
const CXP_FIN_NAMES = { earn: "벌이", price: "주가와 견주기", qtr: "분기별 흐름" };
function cxpFinLines(rows, o) {
  const v = o.view, L = [], ym = d => d.slice(2, 4) + "." + d.slice(5, 7), ds = [...new Set(rows.map(r => r.pxDay).filter(Boolean))].sort(), one = ds.length === 1;
  L.push(o.scope + " 실적 · 주가 배수 — " + CXP_FIN_NAMES[v], rows.length + "종목 · " + o.sort + " · 회사가 낸 지난 실적" + (v === "price" && ds.length ? " · 주가는 " + (one ? ds[0] : "줄마다 적은 날") + " 정규장 종가" : "") + " · 실시간 아님", "");
  rows.forEach((r, i) => {
    L.push((i + 1) + ". " + r.sym + (r.name ? " " + r.name : "") + (r.end ? " (~" + ym(r.end) + " 분기" + (v === "price" && !one && r.pxDay ? ", 종가 " + r.pxDay : "") + ")" : ""));
    const ni = "순이익 " + (r.niYoy != null ? cxpFinPct(r.niYoy) : r.niWhy || "–") + "(" + cxpFinUsd(r.ni) + ")";
    if (v === "qtr") { if (r.qs.some(k => k.yoy != null)) L.push("   " + cxpFinQ(r).filter(Boolean).map(k => ym(k.end) + " 매출 " + cxpFinPct(k.yoy) + " · 이익률 " + cxpFinRate(k.nim)).join(" → ")); }
    else if (r.ok && v === "earn") L.push("   매출 " + cxpFinPct(r.revYoy) + "(" + cxpFinUsd(r.rev) + ") · " + ni,
      "   영업이익률 " + cxpFinRate(r.opm) + "(1년 전 " + cxpFinRate(r.opm0) + ") · 순이익률 " + cxpFinRate(r.nim) + "(1년 전 " + cxpFinRate(r.nim0) + ")");
    else if (r.ok) L.push("   PER " + (r.loss ? "없음(적자)" : cxpFinX(r.per)) + " · PSR " + cxpFinX(r.psr) + " · " + ni + " · 주가 1년 " + cxpFinPct(r.px1y));
    const n = cxpFinNote(r, v, true); if (n) L.push("   * " + n);
  });
  L.push("", v === "qtr" ? "매출 % = 그 분기 매출이 1년 전 같은 분기보다 얼마나 늘었는지, 이익률 = 그 분기 순이익 ÷ 매출. 왼쪽이 오래된 분기."
    : v === "earn" ? "매출 · 순이익 % = 최근 4개 분기 합이 그 앞 4개 분기 합보다 얼마나 늘었는지. 이익률 = 최근 4분기 이익 ÷ 매출."
    : "PER = 종가 ÷ 최근 4분기 주당순이익, PSR = 종가 × 주식 수 ÷ 최근 4분기 매출. 주식 수는 되짚은 값이라 어긋날 수 있음. 주가 1년 = 365일 전 종가 대비.");
  L.push("회사마다 분기가 끝나는 달이 다름. 지난 실적일 뿐 예상이 아니며, 순서는 고른 정렬일 뿐 추천 순위가 아닙니다." + (o.left ? o.left : ""));
  if (v === "price") { L.push("가격 기준: 분할 조정, 배당 미반영."); const f = cxpFill(rows); if (f) L.push(f); }
  L.push("출처: 회사가 SEC 에 낸 공시 값(data.sec.gov" + (o.got ? ", " + o.got + " 받음" : "") + ")" + (v === "price" && o.source ? " · 주가 " + o.source : ""), XEX_FOOT);
  return L;
}
// ── 시장·섹터와 견주기 표 · 수익과 흔들림 표 (2026-12-23 22:12 회차에 더함) ──
// 새 계산 없음 — compare.js cmpRelRender 의 줄(p · bt · rel)과 rkrcmp.js rkcRow 결과를 옮겨 적고 반올림만 한다. 글의 자릿수는 화면(cmpNum · cmpPp / pct · rat)과 같다.
const cxpNumT = (v, d = 2) => (!cxpNum(v) ? "–" : (v < 0 ? "\u2212" : "") + Math.abs(v).toFixed(d));
const cxpPpT = v => (!cxpNum(v) ? "–" : (v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(1) + "%p");
// 줄들의 "첫날 ~ 끝날" 가운데 가장 많은 것(머리줄에 한 번만 적고, 다른 줄에만 따로 적는다)
function cxpMainSpan(list) { const c = {}; list.forEach(k => { c[k] = (c[k] || 0) + 1; }); return Object.keys(c).sort((a, b) => c[b] - c[a])[0] || ""; }
// rows[{sym, name, etf, base, p(cmpPairStats | null), bt(cmpRelBootOf | null), rel(cmpSectorRel | null), secName}], o = {sort, scope, n, ref("QQQ" | null = 시세 없음), sec{state, asOf, source, uniAsOf}, source}
function cxpRelNote(r, o) {
  const a = [], ok = r.p && !r.p.short;
  if (r.sym === o.ref) a.push("베타 · 상관계수의 기준 종목");
  else if (!o.ref) a.push("기준 종목 시세 없음");
  else if (r.p && r.p.short) a.push("표본 부족(수익률 " + r.p.n + "개)");
  else if (ok && r.p.n < o.n) a.push("수익률 " + r.p.n + "개만 씀");
  if (ok && !r.bt) a.push("범위 못 셈");
  if (o.sec.state === "ok" && r.rel && r.rel.out) a.push("섹터 값에는 들어 있지 않은 종목(저장 일봉으로 셈)");
  if (o.sec.state === "ok" && r.rel && r.rel.why) a.push("섹터 대비 없음(" + (r.etf ? "ETF" : r.rel.why) + ")");
  return a.join(" / ");
}
function cxpRelCsv(rows, o) {
  const ref = o.ref || "QQQ", out = [["ticker", "name", "type", "sector", "from", "to", "return_days", "beta_vs_" + ref, "beta_lo", "beta_hi", "corr_vs_" + ref, "corr_lo", "corr_hi", "vs_sector_5d_pp", "vs_sector_21d_pp", "sector_5d_pct", "sector_21d_pct", "sector_price_date", "note"]];
  rows.forEach(r => {
    const p = r.p && !r.p.short ? r.p : null, t = p && r.bt, s = r.rel && !r.rel.why ? r.rel : null;
    out.push([r.sym, r.name || null, r.etf ? "ETF" : "주식", r.secName || null, p ? p.from : null, p ? p.to : null, r.p ? r.p.n : null, p ? cxpR2(p.beta) : null, t ? cxpR2(t.bLo) : null, t ? cxpR2(t.bHi) : null,
      p ? cxpR2(p.corr) : null, t ? cxpR2(t.cLo) : null, t ? cxpR2(t.cHi) : null, s ? cxpR2(s.r5) : null, s ? cxpR2(s.r21) : null, s ? cxpR2(s.sec5) : null, s ? cxpR2(s.sec21) : null, s ? o.sec.asOf : null, cxpRelNote(r, o) || null]);
  });
  return out;
}
function cxpRelLines(rows, o) {
  const ref = o.ref || "QQQ", L = [], span = r => r.p.from + " ~ " + r.p.to, ok = rows.filter(r => r.p && !r.p.short), main = cxpMainSpan(ok.map(span)), S = o.sec;
  L.push(o.scope + " 시장 · 섹터와 견주기 — 최근 " + o.n + "일", rows.length + "종목 · " + o.sort + (main ? " · 베타 · 상관계수 " + main + (ok.some(r => span(r) !== main) ? "(기간이 다른 종목은 줄에 따로 적음)" : "") : "") + " · 정규장 종가 기준 · 실시간 아님", "");
  rows.forEach((r, i) => {
    const p = r.p && !r.p.short ? r.p : null, s = r.rel && !r.rel.why ? r.rel : null, t = r.bt, n = cxpRelNote(r, o), rg = (a, b) => (t ? "(" + cxpNumT(a) + " ~ " + cxpNumT(b) + ")" : "");
    L.push((i + 1) + ". " + r.sym + (r.name ? " " + r.name : "") + (r.secName ? " · " + r.secName : "") + (p && span(r) !== main ? " (" + span(r) + ")" : ""));
    if (p) L.push("   베타 " + cxpNumT(p.beta) + rg(t && t.bLo, t && t.bHi) + " · 상관계수 " + cxpNumT(p.corr) + rg(t && t.cLo, t && t.cHi));
    if (s) L.push("   섹터 대비 5일 " + cxpPpT(s.r5) + " · 21일 " + cxpPpT(s.r21));
    if (n) L.push("   * " + n);
  });
  L.push("", "베타 = " + ref + " 가 하루 1% 움직인 날 평균 몇 % 같은 쪽으로 움직였는지, 상관계수 = +1 늘 같은 방향 · 0 관계 없음 · \u22121 반대 방향."
    + (ok.some(r => r.bt) ? " 괄호 = 하루 등락을 5거래일씩 묶어 1,000번 다시 뽑은 범위(가운데 95%), 앞으로의 범위가 아님." + (o.n === 20 ? " 20일은 묶음이 4개뿐이라 범위가 거칢." : "") : ""));
  L.push(S.state === "ok" ? "섹터 대비 = 종목 등락률 \u2212 같은 섹터 회사들의 시가총액 가중 등락률(%p). " + (S.asOf || "–") + " 종가(" + (S.source || "–") + "), 섹터 분류 · 가중치 " + (S.uniAsOf || "–") + " 저장본."
    : S.state === "failed" ? "섹터 대비: 섹터 자료를 읽지 못해 뺐음." : "섹터 대비: 섹터 자료를 아직 불러오는 중이라 뺐음.");
  return L;
}
// rows = rkcRow 결과 + {name, etf, base, date, part(지나온 시기가 다름)}, o = {sort, scope, span(기간 이름), mode "sharpe|sortino", source}
function cxpRkrNote(r, mode) {
  if (!r.ok) return "표본 부족(하루 등락 " + r.n + "개)";
  const a = [], all = !mode, tell = (z, near, nm) => { if (z) a.push(nm + "묶음 범위" + (near ? "가 0 에 바짝 붙음" : "에 0 포함")); else if (z == null) a.push(nm + "묶음 범위 못 셈"); };   // mode 가 없으면(CSV) 두 셈법을 이름을 붙여 모두 적는다
  if (mode !== "sortino" && r.zero) a.push((all ? "샤프 " : "") + "어림 범위에 0 포함");
  if (mode !== "sortino") tell(r.bZero, r.bNear, all ? "샤프 " : "");
  if (mode !== "sharpe") tell(r.sZero, r.sNear, all ? "소르티노 " : "");
  if (all && r.martin != null && "mZero" in r) { if (r.mZero) a.push("마틴 묶음 범위" + (r.mNear ? "가 0 에 바짝 붙음" : "에 0 포함")); else if (r.mZero == null) a.push("마틴 묶음 범위 못 셈"); }   // 2026-12-30 12:31: CSV 에만(글은 마틴 줄 안에 적음). 옛 rkrcmp.js(mZero 칸 없음)면 적지 않음
  if (r.part) a.push("지나온 시기가 달라 나란히 견주기 어려움");
  return a.join(" / ");
}
function cxpRkrCsv(rows) {
  const out = [["ticker", "name", "type", "from", "to", "return_days", "return_pct", "return_annualized_pct", "volatility_annual_pct", "downside_vol_annual_pct", "max_drawdown_pct", "mdd_peak_date", "mdd_trough_date",
    "sharpe_rf0", "sharpe_approx_lo", "sharpe_approx_hi", "sharpe_boot_lo", "sharpe_boot_hi", "sortino_rf0", "sortino_boot_lo", "sortino_boot_hi", "note"]];
  rows.forEach(r => out.push([r.sym, r.name || null, r.etf ? "ETF" : "주식", r.from, r.to, r.n].concat([r.total, r.cagr, r.vol, r.dvol, r.mdd].map(cxpR2), r.mdd < 0 ? [r.mddFrom, r.mddTo] : [null, null],
    [r.sharpe, r.lo, r.hi, r.bLo, r.bHi, r.sortino, r.sLo, r.sHi].map(cxpR2), [cxpRkrNote(r) || null], cxpRkrUwCsv(r))));
  // 2026-12-30 08:51 회차: 맨 끝 7칸 = 고점 아래 머문 깊이 · 길이(rkrcmp.js rkcRow 의 ulcer · under · share · run · runFrom · runTo · open 을 옮겨 적기만 함). 앞 칸 순서는 그대로.
  out[0] = out[0].concat(["ulcer_index_pct", "under_peak_days", "under_peak_share_pct", "longest_under_days", "longest_under_peak_date", "longest_under_last_date", "longest_under_open"]);
  // 2026-12-30 10:50 회차: 그 뒤 1칸 = martin_ratio_rf0(rkcRow 의 martin = riskret.js rkrMartin 값 그대로, 울서 0 · 표본 부족이면 빈칸). 앞 칸 순서는 그대로.
  out[0].push("martin_ratio_rf0");
  rows.forEach((r, i) => out[i + 1].push(cxpRkrMartinCsv(r)));
  // 2026-12-30 12:31 회차: 그 뒤 2칸 = martin_boot_lo · martin_boot_hi(rkcRow 의 mLo · mHi = riskret.js rkrBootOf 값 그대로, 화면과 같은 씨앗). 못 셌으면 빈칸. 앞 칸 순서는 그대로.
  out[0].push("martin_boot_lo", "martin_boot_hi");
  rows.forEach((r, i) => out[i + 1].push(...cxpRkrMartinBootCsv(r)));
  return out;
}
// 2026-12-30 08:51 회차: 울서 지수 · 고점 아래 머문 날(rkcRow 값 그대로, 새 계산 없음). 값이 없으면(옛 rkrcmp.js · 표본 부족) 빈칸 7개 / 빈 글
function cxpRkrUwCsv(r) {
  if (!r || !r.ok || !cxpNum(r.ulcer)) return [null, null, null, null, null, null, null];
  return [cxpR2(r.ulcer), r.under, cxpR2(r.share), r.run, r.run ? r.runFrom : null, r.run ? r.runTo : null, r.run ? (r.open ? "yes" : "no") : null];
}
function cxpRkrUwLine(r) {
  if (!r || !r.ok || !cxpNum(r.ulcer)) return "";
  return "   낙폭 깊이·길이(울서 지수) " + r.ulcer.toFixed(2) + "% · 고점 아래 머문 날 " + r.under + " / " + r.n + "일(" + Math.round(r.share) + "%)"
    + (r.run ? " · 가장 길게 " + r.run + "거래일(" + r.runFrom + " 고점부터 " + (r.open ? "기간 끝까지 아직 못 되찾음" : r.runTo + "까지") + ")" : "");
}
// 2026-12-30 10:50 회차: 낙폭 깊이 1 만큼에(마틴 비율 방식) — rkcRow 의 r.martin(riskret.js rkrMartin) 을 옮겨 적기만 함(새 계산 없음). 옛 rkrcmp.js(martin 칸 없음)면 빈칸 / 빈 글.
function cxpRkrMartinCsv(r) { return r && r.ok && cxpNum(r.martin) ? cxpR2(r.martin) : null; }
// 2026-12-30 12:31 회차: 묶어 다시 뽑은 범위(rkcRow 의 mLo · mHi · mZero · mNear 를 옮겨 적기만 함). 마틴 값이 없거나 못 셌으면 빈칸 2개.
function cxpRkrMartinBootCsv(r) { return r && r.ok && cxpNum(r.martin) && cxpNum(r.mLo) && cxpNum(r.mHi) ? [cxpR2(r.mLo), cxpR2(r.mHi)] : [null, null]; }
const cxpRkrSg = v => (Math.abs(v) < 0.005 ? "" : v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(2);
function cxpRkrMartinLine(r) {
  if (!r || !r.ok || !cxpNum(r.ulcer) || !("martin" in r)) return "";
  const v = r.martin, has = "mLo" in r;   // 옛 rkrcmp.js(mLo 칸 없음)면 범위 글을 붙이지 않음
  const bt = !cxpNum(v) || !has ? "" : cxpNum(r.mLo) && cxpNum(r.mHi) ? " · 묶음 범위 " + cxpRkrSg(r.mLo) + " ~ " + cxpRkrSg(r.mHi) + (r.mNear ? "(끝이 0 에 바짝 붙음)" : r.mZero ? "(0 포함)" : "") : " · 묶음 범위 못 셈";
  return "   낙폭 깊이 1 만큼에(마틴 비율 방식) " + (cxpNum(v) ? cxpRkrSg(v) : "–(고점 아래로 간 날 없음)") + bt;
}
function cxpRkrLines(rows, o) {
  const L = [], so = o.mode === "sortino", ok = rows.filter(r => r.ok), span = r => r.from + " ~ " + r.to, main = cxpMainSpan(ok.map(span)), rat = v => (cxpNum(v) ? cxpPct(v, 2).slice(0, -1) : "–"), rg = (a, b) => rat(a) + " ~ " + rat(b);
  L.push(o.scope + " 수익과 흔들림 — " + o.span, rows.length + "종목 · " + o.sort + (main ? " · " + main + (ok.some(r => span(r) !== main) ? "(기간이 다른 종목은 줄에 따로 적음)" : "") : "") + " · 정규장 종가 기준 · 실시간 아님", "");
  rows.forEach((r, i) => {
    const n = cxpRkrNote(r, o.mode);
    L.push((i + 1) + ". " + r.sym + (r.name ? " " + r.name : "") + (r.ok && span(r) !== main ? " (" + span(r) + ")" : ""));
    if (r.ok) L.push("   기간 등락 " + cxpPct(r.total, 1) + (r.cagr != null ? "(1년에 " + cxpPct(r.cagr, 1) + " 꼴)" : "") + " · 변동성 " + r.vol.toFixed(1) + "%(내린 쪽 " + r.dvol.toFixed(1) + "%)",
      "   " + (r.mdd < 0 ? "최대 낙폭 " + cxpPct(r.mdd, 1) + "(" + r.mddFrom + " → " + r.mddTo + ")" : "최대 낙폭 없음"));
    if (r.ok && cxpRkrUwLine(r)) L.push(cxpRkrUwLine(r));
    if (r.ok && cxpRkrMartinLine(r)) L.push(cxpRkrMartinLine(r));
    if (r.ok) L.push(
      so ? "   내린 쪽 1에 " + rat(r.sortino) + (r.sLo != null ? " · 묶음 범위 " + rg(r.sLo, r.sHi) : "")
        : "   흔들림 1에 " + rat(r.sharpe) + (r.sharpe != null ? " · 어림 범위 " + rg(r.lo, r.hi) : "") + (r.bLo != null ? " · 묶음 범위 " + rg(r.bLo, r.bHi) : ""));
    if (n) L.push("   * " + n);
  });
  L.push("", "변동성 = 하루 등락률 표준편차 × √252, 내린 쪽 = 내린 날만 센 흔들림. " + (so ? "내린 쪽 1에 = (하루 평균 등락 × 252) ÷ 내린 쪽 흔들림(소르티노 방식)" : "흔들림 1에 = (하루 평균 등락 × 252) ÷ 변동성(샤프 비율 방식)") + ", 무위험 금리 0% 로 둠.",
    (so ? "" : "어림 범위 = 값 ± 1.96 × 표준오차. ") + "묶음 범위 = 하루 등락을 20거래일씩 묶어 1,000번 다시 뽑은 범위(가운데 95%). 범위에 0 이 들거나 바짝 붙으면 0 과 구분된다고 말하기 어려움.");
  if (ok.some(r => cxpNum(r.ulcer))) L.push("낙폭 깊이·길이(울서 지수) = 날마다 그때까지의 최고 종가 대비 낙폭(%)을 제곱해 평균한 값의 제곱근 — 깊이 빠질수록 · 오래 머물수록 커짐. 고점 아래 머문 날 = 그때까지의 최고 종가보다 낮게 마친 날(고점과 같으면 되찾은 것으로 셈). 고점은 센 기간 첫날부터만 봄. 지난 기록의 모양일 뿐 앞으로의 위험이 아님.");
  if (ok.some(r => cxpRkrMartinLine(r))) {
    const mb = ok.filter(r => cxpNum(r.martin) && cxpNum(r.mLo)), mz = mb.filter(r => r.mZero);   // 2026-12-30 12:31 회차: 범위를 셀 수 있었으면 범위 설명 · 0 이 든 종목 수(화면 rkcCount 와 같은 셈)
    L.push("낙폭 깊이 1 만큼에(마틴 비율 방식) = (하루 평균 등락 × 252) ÷ 울서 지수, 무위험 금리 0%. 고점 아래로 간 날이 없으면 –. "
      + (mb.length ? "묶음 범위 = 위와 같은 방식(20거래일씩 묶어 1,000번 다시 뽑은 범위, 가운데 95%) — 울서 지수가 작은 벌에서 값이 크게 튀어 위 끝이 길게 늘어지기 쉬움. 범위에 0 이 들었거나 끝이 0 에서 0.3 안쪽인 종목 " + mz.length + "개 / " + mb.length + "개 — 그런 종목은 값이 0 과 구분된다고 말하기 어려움. "
        : "오차 범위는 세지 않아 종목 사이 값 차이가 우연인지 가릴 수 없음. ")
      + "지난 기록의 비율일 뿐 앞으로의 수익 · 위험이 아님.");
  }
  return L;
}
// ── 함께 움직인 정도(상관계수) 표 (2026-12-23 23:11 회차에 더함) ──
// o.corr = { view "now" | "prev" | "diff", cm cmpCorrMatrix 결과, pv cmpCorrPrev 결과 | null, noise 0 과 구분하기 어려운 크기 }. 새 계산 없음 — 반올림과 줄 세우기만 한다.
// 표(CSV) = 화면과 같은 종목 × 종목(대각선 빈칸), 쌍 목록(CSV) = 쌍마다 한 줄(지금 · 직전 · 달라진 만큼을 보기와 상관없이 모두)
const CXP_CORR_NAMES = { now: "지금", prev: "직전 기간", diff: "달라진 만큼(지금 − 직전)" };
const cxpSg = v => { const t = cxpNumT(v); return !cxpNum(v) ? t : +v.toFixed(2) === 0 ? "0.00" : v > 0 ? "+" + t : t; };
const cxpCorrAt = (c, i, j) => { const M = c.view === "now" ? c.cm.m : c.pv ? (c.view === "prev" ? c.pv.prev : c.pv.diff) : null; return M ? M[i][j] : null; };
// 쌍마다 {a, b, x 고른 보기의 값, v 지금, p 직전, d 달라진 만큼, f 테두리(눈금보다 큰 변화)} — 고른 보기의 값이 큰 순, 값이 없는 쌍은 맨 뒤
function cxpCorrPairs(c) {
  const s = c.cm.syms, L = [];
  for (let i = 0; i < s.length; i++) for (let j = i + 1; j < s.length; j++) L.push({ a: s[i], b: s[j], x: cxpCorrAt(c, i, j), v: c.cm.m[i][j], p: c.pv ? c.pv.prev[i][j] : null, d: c.pv ? c.pv.diff[i][j] : null, f: !!c.pv && !!c.pv.flag[i][j] });
  return L.map((r, i) => [r, i]).sort((A, B) => { const a = A[0].x, b = B[0].x; return cxpNum(a) && cxpNum(b) ? b - a || A[1] - B[1] : cxpNum(a) ? -1 : cxpNum(b) ? 1 : A[1] - B[1]; }).map(z => z[0]);
}
function cxpCorrCsv(o) { const c = o.corr, s = c.cm.syms; return [["corr_" + c.view].concat(s)].concat(s.map((a, i) => [a].concat(s.map((_, j) => (i === j ? null : cxpR2(cxpCorrAt(c, i, j))))))); }
// 2026-12-27 01:11 회차: rows 를 넘기면(줄마다 r.etk = compare.js cmpEtfKind 결과) 나눈 ETF 가 하나라도 있을 때만 맨 끝에 etf_kind_a · etf_kind_b 두 칸(앞 칸 순서 그대로, 주식 · 못 나눔은 빈칸). rows 가 없거나 ETF 가 없으면 예전 12칸 그대로.
function cxpCorrPairCsv(o, rows) {
  const c = o.corr, m = c.cm, p = c.pv, km = cxpEtkMap(rows), on = Object.keys(km).length > 0;
  const head = ["ticker_a", "ticker_b", "corr_now", "corr_prev", "change", "big_change", "return_days", "now_from", "now_to", "prev_from", "prev_to", "note"];
  return [on ? head.concat(["etf_kind_a", "etf_kind_b"]) : head].concat(cxpCorrPairs(c).map(r => {
    const had = cxpNum(r.p), n = [];
    if (cxpNum(r.v) && Math.abs(r.v) <= c.noise) n.push("지금 값이 0 과 구분하기 어려운 크기"); if (!had) n.push("직전 기간 시세 모자람");
    const line = [r.a, r.b, cxpR2(r.v), cxpR2(r.p), cxpR2(r.d), had ? (r.f ? "Y" : "N") : null, m.n, m.from, m.to, had ? p.from : null, had ? p.to : null, n.join(" / ") || null];
    return on ? line.concat([km[r.a] || null, km[r.b] || null]) : line;
  }));
}
// 쌍 목록(CSV) 안내 글에 붙일 한 줄 — ETF 종류 칸이 붙을 때만(레버리지가 있으면 주의 한 줄 더). 없으면 "".
function cxpCorrKindNote(rows) {
  const km = cxpEtkMap(rows); if (!Object.keys(km).length) return "";
  const lev = (rows || []).some(r => r && r.etk && r.etk.id === "lev");
  return " · 맨 끝 두 칸 = 두 종목의 ETF 종류(펀드 이름의 낱말로 나눔 · 운용사 공식 분류 아님, 주식은 빈칸)" + (lev ? ". 레버리지 · 인버스 ETF 는 며칠 넘게 들고 있으면 수익률이 '기초 지수 등락 × 배수'와 달라질 수 있음" : "");
}
function cxpCorrLines(rows, o) {
  const c = o.corr, m = c.cm, p = c.pv, L = [], all = cxpCorrPairs(c), ok = all.filter(r => cxpNum(r.x)), df = c.view === "diff", now = c.view === "now";
  L.push(o.scope + " 함께 움직인 정도(상관계수) — " + CXP_CORR_NAMES[c.view], rows.length + "종목 " + ok.length + "쌍 · " + (df ? "많이 높아진 쌍부터" : "높은 쌍부터") + " · 정규장 종가 기준 · 실시간 아님",
    (c.view === "prev" ? "" : "지금 기간 " + m.from + " ~ " + m.to) + (now ? "" : (df ? " · " : "") + "직전 기간 " + p.from + " ~ " + p.to) + " · 일간 수익률 " + m.n + "개" + (df ? "씩(겹치지 않음)" : ""));
  if (df) L.push((ok.length > 1 ? ok.length + "쌍 평균 " : "직전 → 지금 ") + cxpNumT(p.avgPrev) + " → " + cxpNumT(p.avgNow));
  L.push("");
  ok.forEach((r, i) => L.push((i + 1) + ". " + r.a + "·" + r.b + " " + (df ? cxpSg(r.d) + " (" + cxpNumT(r.p) + " → " + cxpNumT(r.v) + ")" + (r.f ? " * 큰 변화" : "") : cxpNumT(+r.x.toFixed(2) === 0 ? 0 : r.x) + (Math.abs(r.x) <= c.noise ? " * 0 과 구분 어려움" : ""))));
  if (!now && p.no.length) L.push("", p.no.join("·") + " 은(는) 직전 기간 시세가 모자라 뺐음.");
  L.push("", df ? "큰 변화 = 약 95% 어림 눈금을 넘은 쌍(" + p.pairs + "쌍 중 " + p.marks + "쌍). 달라진 것이 없어도 100쌍에 5쌍쯤은 넘고, 크게 출렁인 며칠만으로도 넘을 수 있음."
    : "+1 = 늘 같은 방향, 0 = 관계 없음, \u22121 = 반대 방향. 크기가 약 " + c.noise.toFixed(2) + " 이하면 0 과 구분하기 어려움(어림 눈금).", "지난 기간의 계산값이며 앞으로도 같다는 뜻이 아님.");
  return L;
}
// ── 시장 몫 · 종목 몫 표 (2026-12-25 에 더함) ──
// 새 계산 없음 — mvpcmp.js mpcRow · mpcSum 의 줄을 옮겨 적고 반올림만 한다. o.mv = {mode("day" | "live" | "sum"), day, days(오래된 날이 앞), q(QQQ 등락 %), win, few, pairs(베타를 재는 날 수 등은 글에만)}
// rows[{sym, name, etf, base, ok, why, n, a, b, mkt, own, beta, bLo, bHi, bMin, bMax, times, med, ge, past, at(오늘 값을 받은 때 | null), rt(실시간 참고 호가인지)}]
// o.mv.ref = 나눈 기준(QQQ | SOXX, 없으면 QQQ). SOXX 면 "시장 몫"을 "반도체 몫"으로, CSV 의 기준 등락 칸 이름을 soxx_pct · soxx_part_pct 로 적는다(값의 뜻이 달라 이름을 나눔)
// o.mv.tri = 셋으로 나눔(ref 는 QQQ). CSV 는 market_part_pct 뒤에 soxx_pct · semi_extra_part_pct · semi_beta · semi_weak(1 = 어림 범위에 0이 듦)를 끼운다. o.mv.c = SOXX 등락 %
const cxpMvpRef = o => (o.mv.ref === "SOXX" ? "SOXX" : "QQQ"), cxpMvpWord = o => (cxpMvpRef(o) === "SOXX" ? "반도체 몫" : "시장 몫");
const cxpMvpAt = ms => (cxpNum(ms) ? new Date(ms + 9 * 3600000).toISOString().slice(0, 16).replace("T", " ") : null);
function cxpMvpNote(r, o) {
  const m = o.mv; if (r.ok) return r.times == null ? "평소와 견줄 표본 부족" : "";
  return r.why === "live" ? "지금 가격이 없거나 " + (m.tri ? "QQQ · SOXX" : cxpMvpRef(o)) + " 와 잰 때가 달라 나누지 않음" : r.why === "few" ? "표본 부족(앞 거래일 " + r.n + "일, " + m.win + "일부터 나눔)" : m.mode === "sum" ? "일봉이 없는 날이 있음" : "그날 일봉이 없음";
}
function cxpMvpCsv(rows, o) {
  const m = o.mv, out = [["ticker", "name", "type", "from", "to", "basis", "change_pct", ...(cxpMvpRef(o) === "SOXX" ? ["soxx_pct", "soxx_part_pct"] : ["qqq_pct", "market_part_pct"]), ...(m.tri ? ["soxx_pct", "semi_extra_part_pct", "semi_beta", "semi_weak"] : []), "own_part_pct", "beta", "beta_lo", "beta_hi", "usual_abs_own_pct", "own_vs_usual_times", "past_samples", "past_as_large", "price_time_kst", "note"]];
  rows.forEach(r => { const k = r.ok, us = k && r.times != null;
    out.push([r.sym, r.name || null, r.etf ? "ETF" : "주식", m.mode === "sum" ? m.days[0] : m.day, m.day, m.mode === "live" ? (r.at == null ? null : r.rt ? "실시간 참고 호가(미확정)" : "15분 늦은 체결가(미확정)") : "종가",
      k ? cxpR2(r.a) : null, k ? cxpR2(r.b) : null, k ? cxpR2(r.mkt) : null, ...(m.tri ? (k ? [cxpR2(r.c), cxpR2(r.chip), cxpR2(r.cBeta), r.weak ? 1 : 0] : [null, null, null, null]) : []), k ? cxpR2(r.own) : null, k ? cxpR2(r.beta) : null, k ? cxpR2(r.bLo) : null, k ? cxpR2(r.bHi) : null,
      us ? cxpR2(r.med) : null, us ? cxpR2(r.times) : null, k ? r.past : null, us ? r.ge : null, m.mode === "live" ? cxpMvpAt(r.at) : null, cxpMvpNote(r, o) || null]); });
  return out;
}
function cxpMvpLines(rows, o) {
  const m = o.mv, sum = m.mode === "sum", live = m.mode === "live", at = rows.map(r => r.at).filter(cxpNum), L = [], R = cxpMvpRef(o), W = cxpMvpWord(o);
  L.push(o.scope + " " + W + (m.tri ? " · 반도체만의 몫" : "") + " · 종목 몫 — " + (sum ? m.days[0] + " ~ " + m.day + "(" + m.days.length + "거래일 합)" : live ? "오늘(" + m.day + ")" : m.day),
    rows.length + "종목 · " + o.sort + (cxpNum(m.q) ? " · " + R + " " + cxpPct(m.q, 2) : "") + (m.tri && cxpNum(m.c) ? " · SOXX " + cxpPct(m.c, 2) : "") + (live ? " · 장중 · 시간외 값이라 마감 때 달라질 수 있음(미확정)" : " · 정규장 종가 기준 · 실시간 아님"), "");
  rows.forEach((r, i) => { const n = cxpMvpNote(r, o); L.push((i + 1) + ". " + r.sym + (r.name ? " " + r.name : "") + (r.ok ? " " + cxpPct(r.a, 2) : ""));
    if (r.ok) L.push("   " + W + " " + cxpPct(r.mkt, 2) + "(베타 " + cxpNumT(r.beta) + (sum ? " 평균" : "") + ")" + (m.tri ? " · 반도체만의 몫 " + cxpPct(r.chip, 2) + "(반도체 베타 " + cxpNumT(r.cBeta) + (r.weak ? ", 관련 약함" : "") + ")" : "") + " · 종목 몫 " + cxpPct(r.own, 2) + (r.times == null ? "" : " = 평소(\u00b1" + r.med.toFixed(2) + "%)의 " + r.times.toFixed(1) + "배"));
    if (n) L.push("   * " + n); });
  L.push("", sum ? "날마다 " + W + "(베타 × 그날 " + R + " 등락률)" + (m.tri ? " · 반도체만의 몫 · 종목 몫(나머지)으로" : "과 종목 몫(나머지)으로") + " 나눈 뒤 그날까지 불어나거나 줄어든 금액에 맞춰 더함. " + (m.tri ? "세" : "두") + " 몫의 합 = 실제 " + m.days.length + "거래일 등락률."
    : W + " = 베타 × 그날 " + R + " 등락률, 종목 몫 = 등락률에서 " + (m.tri ? "앞의 두 몫을" : W + "을") + " 뺀 나머지.");
  if (m.tri) L.push("반도체만의 몫 = SOXX 가 나스닥과 따로 움직인 만큼 × 반도체 베타. 관련 약함 = 그 베타의 어림 범위에 0이 들어 있음" + (sum ? "(마지막 날 기준)." : "."));
  L.push("베타는 " + (sum ? "날마다 " : "") + "그날 앞 " + m.win + "거래일로 잼. 평소 = " + (sum ? "이 기간보다 먼저 끝난 " + m.days.length + "거래일 묶음(하루씩 밀어 서로 겹침)" : "앞선 날(많으면 " + m.win + "거래일)") + "의 종목 몫 크기의 가운데 값(" + m.few + "개 미만이면 표본 부족).",
    (m.tri ? "반도체가 아닌 종목에서는 반도체만의 몫의 뜻이 약함." : R === "SOXX" ? "나스닥 전체가 움직인 몫도 반도체 몫에 섞여 있고, 반도체가 아닌 종목에서는 뜻이 약함." : "업종 전체가 움직인 몫도 종목 몫에 들어감.") + " 산수로 나눈 값일 뿐 움직인 원인이 아님.");
  if (live && at.length) { const lo = cxpMvpAt(Math.min(...at)), hi = cxpMvpAt(Math.max(...at)), k = rows.filter(r => r.at != null); L.push("오늘 값: " + lo + (hi !== lo ? " ~ " + hi : "") + " 한국시간에 받은 " + (k.every(r => r.rt) ? "실시간 참고 호가" : k.some(r => r.rt) ? "가격(실시간 참고 호가와 15분 늦은 체결가가 섞임)" : "15분 늦은 체결가") + ", 전일 종가 대비. 베타와 평소 값은 저장된 확정 종가."); }
  return L;
}
// ── 이동평균선과의 거리 표 (2026-12-25 04:31 회차에 더함) ──
// 새 계산 없음 — mavcmp.js mvcRow(지금 거리) · mvcXRow(선을 넘은 횟수)의 줄을 옮겨 적고 반올림만 한다. o.mav = {view "now" | "x", n, side "up" | "dn", span 252 | 0, short 되돌아감 거래일 수, min 비율을 적는 최소 횟수}
// 글의 자릿수는 화면(mavcmp.js pct)과 같은 소수 한 자리, CSV 는 소수 둘째 자리
const cxpMavDir = k => (k === "up" ? "위로" : "아래로");
function cxpMavNote(r, o, text) {   // text = 글에는 "이어지는 것은 뺌"을 아래 설명에 한 번만 적는다
  const m = o.mav;
  if (m.view === "x") return !r.ok ? "저장 일봉 " + r.have + "일(" + r.need + "일 이상이어야 셈)" : [r.done ? (r.done < m.min ? "표본 부족(끝난 것 " + r.done + "번)" : "") : r.cnt ? "아직 끝난 것이 없음" : "넘은 적 없음", r.open && !text ? "이어지는 1번은 되돌아감 · 이어진 날에서 뺌" : ""].filter(Boolean).join(" / ");
  const no = r.lines.filter(L => !L.ready).map(L => L.n + "일선");
  return no.length ? no.join(" · ") + " 없음(저장 일봉 " + r.have + "일)" : "";
}
function cxpMavCsv(rows, o) {
  const m = o.mav;
  if (m.view === "x") return [["ticker", "name", "type", "ma_days", "cross_side", "from", "to", "trading_days", "now_side", "now_side_days", "last_cross_date", "last_cross_side", "crosses", "opposite_crosses", "finished", "back_within_" + m.short + "d", "back_within_" + m.short + "d_pct", "median_days_until_back", "median_change_until_back_pct", "note"]]
    .concat(rows.map(r => [r.sym, r.name || null, r.etf ? "ETF" : "주식", m.n, cxpMavDir(m.side)].concat(!r.ok ? Array(14).fill(null) : [r.from, r.date, r.total, r.state === "flat" ? "같음" : r.state === "up" ? "위" : "아래", r.run, r.lastD, r.lastK ? cxpMavDir(r.lastK) : null, r.cnt, r.other, r.done, r.done ? r.back : null, r.done >= m.min ? cxpR2(r.rate * 100) : null, cxpR2(r.days), cxpR2(r.ret)], [cxpMavNote(r, o) || null])));
  const ns = rows[0].lines.map(L => L.n);
  return [["ticker", "name", "type", "price_date"].concat(...ns.map(n => ["ma" + n, "ma" + n + "_dist_pct", "ma" + n + "_side", "ma" + n + "_side_days", "ma" + n + "_side_since"]), ["ma50_vs_ma200_pct", "last_ma_cross_date", "last_ma_cross_side", "note"])]
    .concat(rows.map(r => [r.sym, r.name || null, r.etf ? "ETF" : "주식", r.date].concat(...r.lines.map(L => (!L.ready ? Array(5).fill(null) : [cxpR2(L.ma), cxpR2(L.dist), L.side ? (L.side > 0 ? "위" : "아래") : "같음", L.side ? L.run : null, L.side ? L.runFrom : null])),
      r.X && r.X.ready ? [cxpR2(r.X.gap), r.X.last ? r.X.last.d : null, r.X.last ? (r.X.last.dir > 0 ? "위로" : "아래로") : null] : [null, null, null],
      [[cxpMavNote(r, o)].concat(r.lines.filter(L => L.ready && L.side && L.runCut).map(L => L.n + "일선 날수는 선이 처음 생긴 날까지라 더 길 수 있음")).filter(Boolean).join(" / ") || null])));
}
function cxpMavLines(rows, o) {
  const m = o.mav, L = [], x = m.view === "x", ds = rows.map(r => r.date).filter(Boolean).sort(), last = ds[ds.length - 1], odd = r => (r.date && r.date !== last ? " (" + r.date + " 종가)" : "");
  const to = cxpMavDir(m.side), opp = cxpMavDir(m.side === "up" ? "dn" : "up");
  L.push(o.scope + (x ? " " + m.n + "일선을 " + to + " 넘은 횟수 — " + (m.span ? "최근 1년" : "저장된 전체 기간") : " 이동평균선과의 거리"), rows.length + "종목 · " + o.sort + (last ? " · " + last + (x ? "까지의" : "") + " 정규장 종가 기준" : "") + " · 실시간 아님", "");
  const most = Math.max(0, ...rows.filter(r => r.ok).map(r => r.total));
  rows.forEach((r, i) => {
    L.push((i + 1) + ". " + r.sym + (r.name ? " " + r.name : "") + odd(r) + (x && r.ok && r.total < most ? " (센 날 " + r.total + "일, 긴 종목은 " + most + "일)" : ""));
    if (x) {
      if (r.ok) { L.push("   지금 " + (r.state === "flat" ? "선과 같음" : r.state === "up" ? "선 위" : "선 아래") + (r.run == null ? "" : " " + r.run + "일째") + " · " + to + " " + r.cnt + "번 · " + opp + " " + r.other + "번");
        if (r.done) L.push("   " + m.short + "거래일 안에 되돌아감 " + r.back + " / " + r.done + (r.done >= m.min ? "(" + Math.round(r.rate * 100) + "%)" : "") + " · 이어진 날 " + (Math.round(r.days * 10) / 10) + "일 · 그 사이 등락 " + cxpPct(r.ret, 1) + "(가운데 값)"); }
    } else {
      const ok = r.lines.filter(q => q.ready);
      if (ok.length) L.push("   " + ok.map(q => q.n + "일선 " + cxpPct(q.dist, 1) + "(" + (q.side ? (q.side > 0 ? "위 " : "아래 ") + q.run + (q.runCut ? "일 이상" : "일째") : "선과 같음") + ")").join(" · "));
      if (r.X && r.X.ready) L.push("   50일선은 200일선보다 " + cxpPct(r.X.gap, 1) + (r.X.last ? " · 마지막으로 엇갈린 날 " + r.X.last.d + (r.X.last.dir > 0 ? " 위로" : " 아래로") : " · 엇갈린 적 없음"));
    }
    const n = cxpMavNote(r, o, true); if (n) L.push("   * " + n);
  });
  if (x) L.push("", "넘은 날 = 종가가 그날의 " + m.n + "일선 반대쪽으로 처음 간 날(그날이 1일째). 되돌아감 = " + m.short + "거래일 안에 " + opp + " 다시 넘은 횟수 / 끝난 횟수. 이어진 날 = 다시 넘을 때까지 걸린 거래일. 아직 이어지는 것은 뺐음.",
    "끝을 \"다시 넘은 날\"로 정했으므로 등락은 " + (m.side === "up" ? "낮게" : "높게") + " 나오기 쉬움(이 선을 따라 사고팔았을 때의 성적이 아님). 끝난 것이 " + m.min + "번 미만이면 표본 부족. 종목끼리 함께 움직여 서로 독립이 아님.");
  else L.push("", "N일선 = 그날까지 N거래일 종가의 단순 평균, 거리 = 마지막 종가 ÷ 선 \u2212 1. 괄호 = 종가가 선의 같은 쪽에 이어서 있었던 거래일 수.");
  L.push("지난 기록을 잰 것일 뿐 신호나 앞으로의 확률이 아님.");
  return L;
}
// ── MACD 표 · RSI · 볼린저 밴드 표 (2026-12-25 04:55 회차에 더함) ──
// 새 계산 없음 — macdcmp.js mccRow · zonecmp.js zncRow 의 줄을 옮겨 적고 반올림만 한다(글: 화면과 같은 자릿수, CSV: MACD 값만 소수 넷째 자리, 나머지는 둘째 자리).
// o.mcx = {by "sig" | "zero", span 252 | 0, need 세기 시작하는 일봉 수} · o.zon = {span 252 | 0, hi 70, lo 30, needR RSI 에 필요한 일봉 수, needB 밴드에 필요한 일봉 수}
const cxpR4 = v => (cxpNum(v) ? Number(v.toFixed(4)) + 0 : null), cxpUD = (v, flat) => (v === "up" ? "위" : v === "dn" ? "아래" : v === "flat" ? flat || "같음" : null);
const cxpSpanT = n => (n ? "최근 1년" : "저장된 전체 기간"), cxpLastD = rows => rows.map(r => r.date).filter(Boolean).sort().pop() || null;
const CXP_TREND = { "new": "그날 넘음", wide: "벌어지는 중", narrow: "좁혀지는 중", same: "그대로" };
const cxpTrend = (t, zr) => (zr && t === "wide" ? "멀어지는 중" : CXP_TREND[t] || null);
function cxpMcxNote(r, o) {
  const m = o.mcx; if (!r.ok) return "표본 부족(저장 일봉 " + r.n + "일, " + m.need + "일 이상이어야 셈)";
  return [m.span && !r.full ? "센 날이 " + r.n + "일뿐임" : "", r.wk == null ? "주봉 모자람(" + r.wkN + "개" + (r.wkNeed ? ", " + r.wkNeed + "개부터" : "") + ")" : "", r.wkFlip ? "덜 끝난 주 때문에 주봉 위 · 아래가 끝난 주(" + cxpUD(r.wkDone) + ")와 다름" : ""].filter(Boolean).join(" / ");
}
function cxpMcxCsv(rows, o) {
  const m = o.mcx;
  return [["ticker", "name", "type", "cross_basis", "price_date", "close", "macd", "signal", "now_side", "now_side_days", "macd_vs_signal", "macd_vs_zero", "weekly_side", "weekly_side_weeks", "weekly_last_day", "weekly_last_week_unfinished", "weekly_side_finished_weeks", "last_cross_date", "last_cross_side", "change_since_cross_pct", m.by === "zero" ? "macd_to_close_pct" : "macd_minus_signal_to_close_pct", "gap_trend", "days_counted", "crosses_up", "crosses_down", "note"]]
    .concat(rows.map(r => { const w = r.wk != null;
      return [r.sym, r.name || null, r.etf ? "ETF" : "주식", m.by === "zero" ? "0선" : "신호선"].concat(!r.ok ? Array(21).fill(null) : [r.date, cxpR2(r.c), cxpR4(r.line), cxpR4(r.sig), cxpUD(r.state), r.run, cxpUD(r.side), cxpUD(r.zero), cxpUD(r.wk), w ? r.wkRun : null, w ? r.wkD : null, w ? (r.wkPart ? "Y" : "N") : null, cxpUD(r.wkDone),
        r.lastD, r.lastK ? cxpMavDir(r.lastK) : null, cxpR2(r.after), cxpR2(r.gap), cxpTrend(r.trend, m.by === "zero"), r.n, r.upN, r.dnN], [cxpMcxNote(r, o) || null]); }));
}
function cxpMcxLines(rows, o) {
  const m = o.mcx, zr = m.by === "zero", LN = zr ? "0선" : "신호선", last = cxpLastD(rows), L = [];
  L.push(o.scope + " MACD — " + LN + " 기준", rows.length + "종목 · " + o.sort + (last ? " · " + last + " 정규장 종가 기준" : "") + " · 실시간 아님", "");
  rows.forEach((r, i) => {
    L.push((i + 1) + ". " + r.sym + (r.name ? " " + r.name : "") + (r.date && r.date !== last ? " (" + r.date + " 종가)" : ""));
    if (r.ok) {
      L.push("   " + (r.state === "flat" ? LN + "과 같음" : LN + " " + cxpUD(r.state)) + (r.run == null ? "(넘은 적 없음)" : r.run === 1 ? "(그날 넘음)" : " " + r.run + "거래일째") + " · " + (zr ? "0선과 거리 " : "차이 ") + cxpPct(r.gap, 2) + "(" + cxpTrend(r.trend, zr) + ") · " + (zr ? "신호선" : "0선") + " " + cxpUD(zr ? r.side : r.zero, "과 같음"));
      L.push("   " + (r.wk == null ? "" : "주봉 " + cxpUD(r.wk) + (r.wkRun == null ? "" : " " + r.wkRun + "주째") + (r.wkDiff ? "(일봉과 다름)" : "") + " · ") + (r.lastD && cxpNum(r.after) ? r.lastD + " " + cxpMavDir(r.lastK) + " 넘은 뒤 " + cxpPct(r.after, 1) + " · " : "") + "넘은 횟수 위로 " + r.upN + " · 아래로 " + r.dnN);
    }
    const n = cxpMcxNote(r, o); if (n) L.push("   * " + n);
  });
  L.push("", "MACD = 종가의 12일 지수이동평균 \u2212 26일 지수이동평균, 신호선 = MACD 의 9일 지수이동평균. " + (zr ? "0선과 거리 = MACD ÷ 종가." : "차이 = (MACD \u2212 신호선) ÷ 종가.") + " 넘은 날이 1일째(1주째).",
    "넘은 횟수는 " + cxpSpanT(m.span) + "(" + (zr ? "0선도 " : "") + "신호선을 셀 수 있는 날부터). 주봉은 월~금 한 주의 마지막 종가로 셈" + (rows.some(r => r.wkPart) ? " — 마지막 주가 덜 끝나 있으면 주가 끝날 때 바뀔 수 있음." : "."),
    "지난 종가로 셈한 상태일 뿐 신호나 앞으로의 방향이 아님. 종목끼리 함께 움직여 서로 독립이 아님.");
  return L;
}
const cxpZ = (v, hi, lo) => (v === "hi" ? hi + " 이상" : v === "lo" ? lo + " 이하" : v === "mid" ? lo + "~" + hi + " 사이" : null), cxpB = v => (v === "up" ? "상단 위" : v === "dn" ? "하단 아래" : v === "in" ? "밴드 안" : null);
function cxpZonNote(r, o) {
  const m = o.zon, a = [];
  if (r.rsi == null) a.push("RSI 표본 부족(저장 일봉 " + r.have + "일, " + m.needR + "일부터)");
  if (r.bzone == null) a.push("밴드 표본 부족(저장 일봉 " + r.have + "일, " + m.needB + "일부터)"); else if (r.pb == null) a.push("밴드 폭 0(종가가 모두 같음)");
  if (r.total != null && m.span && r.total < m.span) a.push("센 날이 " + r.total + "일뿐임");
  if (r.wk == null && r.wkN != null) a.push("주봉 RSI 없음(주봉 " + r.wkN + "개)"); if (r.bwZone == null && r.bwN != null) a.push("주봉 밴드 없음(주봉 " + r.bwN + "개)");
  if (r.wkFlip) a.push("덜 끝난 주 때문에 주봉 RSI 구간이 끝난 주(" + cxpZ(r.wkDoneZone, m.hi, m.lo) + ")와 다름"); if (r.bwFlip) a.push("덜 끝난 주 때문에 주봉 밴드 구간이 끝난 주(" + cxpB(r.bwDoneZone) + ")와 다름");
  return a.join(" / ");
}
const cxpZonRun = t => (t ? " " + t.n + (t.cut ? "일 이상" : "일째") : ""), cxpZonWk = (n, w) => " " + n + (w ? "주 이상" : "주째");
// 2026-12-30 23:31 개발 작업: "zon" 내보내기에 MFI 14 — 비교 탭 같은 칸 아래 작은 표(mfzcmp.js)와 같은 셈을 그대로 부른다(mfizone.js mfzTable · mfzcmp.js mfcRow · rsizone.js rszRows · rszRsi). 새 계산 없음.
// 기간은 위 RSI 표의 1년 · 전체(o.zon.span) 그대로. 함수가 없으면(파일을 못 불렀으면) null → 글 · CSV 의 MFI 칸만 비고 나머지는 그대로.
function cxpZonMfcOf(rows, span) {
  if (typeof mfzTable !== "function" || typeof mfcRow !== "function" || !Array.isArray(rows)) return null;
  try {
    const T = mfzTable(rows, span); let rsi = null;
    if (T && T.ok && typeof rszRows === "function" && typeof rszRsi === "function") { const RR = rszRows(rows), L = T.R[T.R.length - 1].d; if (RR.length && RR[RR.length - 1].d === L) { const v = rszRsi(RR)[RR.length - 1]; rsi = v == null ? null : v; } }
    return mfcRow("", T, rsi);
  } catch (e) { return null; }
}
const cxpMfcHi = () => (typeof MFC_HI !== "undefined" ? MFC_HI : 80), cxpMfcLo = () => (typeof MFC_LO !== "undefined" ? MFC_LO : 20);
const cxpMfcZ = z => cxpZ(z, cxpMfcHi(), cxpMfcLo());
// 글 한 줄(셀 수 없으면 까닭). x = mfcRow 결과 또는 없음
function cxpZonMfcLine(x) {
  if (!x) return null;
  if (x.mfi == null) return "   MFI 셀 수 없음(" + (x.flat ? "최근 14거래일 대표 가격이 오르거나 내린 날이 없음" : "고가 · 저가 · 거래량이 있는 저장 일봉 " + x.have + "일, " + (x.need || 16) + "일부터") + ")";
  return "   MFI " + x.mfi.toFixed(1) + "(" + cxpMfcZ(x.zone) + cxpZonRun(x.run) + ") · 더 낮았던 날 " + (x.pct == null ? "–" : Math.round(x.pct) + "%") + "(가운데 " + x.med.toFixed(1) + ") · " + cxpMfcHi() + " 이상 " + x.nHi + "일, " + cxpMfcLo() + " 이하 " + x.nLo + "일"
    + (x.same == null ? "" : " · 같은 날 RSI 와 " + (x.same ? "같은 쪽" : "구간 다름"));
}
function cxpZonCsv(rows, o) {
  const m = o.zon;
  return [["ticker", "name", "type", "price_date", "rsi14", "rsi_zone", "rsi_zone_days", "rsi_days_counted", "days_rsi_" + m.hi + "_or_more", "days_rsi_" + m.lo + "_or_less", "weekly_rsi14", "weekly_rsi_zone", "weekly_rsi_zone_weeks", "band_lower", "band_middle", "band_upper", "band_position_pct", "band_zone", "band_zone_days", "band_days_counted", "days_above_upper", "days_below_lower", "band_width_pct", "band_width_median_pct", "days_narrower_pct", "weekly_band_position_pct", "weekly_band_zone", "weekly_band_zone_weeks", "weekly_last_day", "weekly_last_week_unfinished", "mfi14", "mfi_zone", "mfi_zone_days", "mfi_days_lower_pct", "mfi_median", "mfi_days_counted", "days_mfi_" + cxpMfcHi() + "_or_more", "days_mfi_" + cxpMfcLo() + "_or_less", "mfi_rsi_same_side"].concat(CXP_OSC_COLS, CXP_KLT_COLS, CXP_CMF_COLS, CXP_OSC_ALL_COLS, CXP_OBV_COLS, CXP_ROC_COLS, CXP_ICH_COLS, CXP_HAK_COLS, CXP_SPT_COLS, CXP_DCH_COLS, CXP_VTX_COLS, CXP_CHP_COLS, CXP_TRX_COLS, CXP_UOZ_COLS, ["note"])]
    .concat(rows.map(r => { const q = r.rsi != null, b = r.bzone != null, w = r.wk != null, v = r.bwZone != null, N = b ? r.T.now : null, cut = [r.zrun && r.zrun.cut ? "RSI" : "", r.brun && r.brun.cut ? "밴드" : ""].filter(Boolean);
      return [r.sym, r.name || null, r.etf ? "ETF" : "주식", r.date, cxpR2(r.rsi), cxpZ(r.zone, m.hi, m.lo), r.zrun ? r.zrun.n : null, q ? r.Q.total : null, r.nHi, r.nLo, cxpR2(r.wk), cxpZ(r.wkZone, m.hi, m.lo), w ? r.wkRun : null,
        N ? cxpR2(N.dn) : null, N ? cxpR2(N.m) : null, N ? cxpR2(N.up) : null, cxpR2(r.pb), cxpB(r.bzone), r.brun ? r.brun.n : null, b ? r.total : null, r.nUp, r.nDn, cxpR2(r.w), cxpR2(r.wMed), cxpR2(r.wRank), cxpR2(r.bw), cxpB(r.bwZone), v ? r.bwRun : null,
        w ? r.wkD : v ? r.bwD : null, w ? (r.wkPart ? "Y" : "N") : v ? (r.bwPart ? "Y" : "N") : null].concat(cxpZonMfcCsv(r.mfc), cxpZonOscCsv(r.osc), cxpZonKltCsv(r.klt), cxpZonCmfCsv(r.cmf), cxpZonOscAllCsv(r.osc), cxpZonObvCsv(r.obv), cxpZonRocCsv(r.roc), cxpZonIchCsv(r.ich), cxpZonHakCsv(r.hak), cxpZonSptCsv(r.spt), cxpZonDchCsv(r.dch), cxpZonVtxCsv(r.vtx), cxpZonChpCsv(r.chp), cxpZonTrxCsv(r.trx), cxpZonUozCsv(r.uoz), [[cxpZonNote(r, o), cut.length ? cut.join(" · ") + " 이어진 날수는 센 기간 첫날부터라 더 길 수 있음" : "", r.mfc && r.mfc.run && r.mfc.run.cut ? "MFI 이어진 날수는 센 기간 첫날부터라 더 길 수 있음" : "", cxpZonMfcWhy(r.mfc), cxpZonOscWhy(r.osc), cxpZonKltWhy(r.klt), cxpZonCmfWhy(r.cmf), cxpZonObvWhy(r.obv), cxpZonRocWhy(r.roc), cxpZonIchWhy(r.ich), cxpZonHakWhy(r.hak), cxpZonSptWhy(r.spt), cxpZonDchWhy(r.dch), cxpZonVtxWhy(r.vtx), cxpZonChpWhy(r.chp), cxpZonTrxWhy(r.trx), cxpZonUozWhy(r.uoz)].filter(Boolean).join(" / ") || null]); }));
}
// CSV MFI 9칸(없으면 빈칸)과 셀 수 없는 까닭(note 에 덧붙임)
function cxpZonMfcCsv(x) {
  if (!x || x.mfi == null) return Array(9).fill(null);
  return [cxpR2(x.mfi), cxpMfcZ(x.zone), x.run ? x.run.n : null, cxpR2(x.pct), cxpR2(x.med), x.total, x.nHi, x.nLo, x.same == null ? null : x.same ? "Y" : "N"];
}
function cxpZonMfcWhy(x) { return x && x.mfi == null ? cxpZonMfcLine(x).trim() : ""; }
// 2027-01-02 07:51 개발 작업: "zon" 내보내기에 스토캐스틱 %K · CCI 20 · 파라볼릭 SAR — 같은 칸 아래 작은 표(osccmp.js)와 같은 셈을 그대로 부른다
// (stochzone.js skzTable · ccizone.js cczTable · sarzone.js pszTable · osccmp.js oscRow). 새 계산 없음. 기간은 위 RSI 표의 1년 · 전체(o.zon.span) 그대로.
// 함수가 없으면(파일을 못 불렀으면) null → 글 · CSV 의 이 칸만 비고 나머지는 그대로. 세 표 가운데 하나가 실패하면 그 지표 칸만 빈다(oscRow 와 같음).
function cxpZonOscOf(rows, span) {
  if (typeof oscRow !== "function" || !Array.isArray(rows)) return null;
  const one = f => { try { return typeof f === "function" ? f(rows, span) : null; } catch (e) { return null; } };
  try {
    const K = one(typeof skzTable === "function" ? skzTable : null), C = one(typeof cczTable === "function" ? cczTable : null), S = one(typeof pszTable === "function" ? pszTable : null),
      A = one(typeof aroTable === "function" ? aroTable : null);   // 2027-01-02 08:50: 아룬 25(aroonzone.js 가 없으면 null → 아룬 칸만 빔)
    const r = oscRow("", K, C, S, A);   // latest_cross_* 뜻은 그대로(%K · CCI · SAR · 아룬 사건만)
    // 2027-01-02 12:10 개발 작업: 비교 탭 작은 표(osccmp.js)의 "가장 최근"과 같게 켈트너 · CMF 사건까지 견준 것을 따로 lastAll 에 둔다(oscLast 여섯 인자 그대로, 새 셈 없음).
    // keltzone.js · cmfzone.js · oscLast 가 없으면 lastAll = null → 글의 덧붙임 · CSV latest_any_* 만 빔.
    r.lastAll = null;
    if (typeof oscLast === "function") { try { r.lastAll = oscLast(K, C, S, A, one(typeof kltTable === "function" ? kltTable : null), one(typeof cmfTable === "function" ? cmfTable : null), one(typeof obvTable === "function" ? obvTable : null)); } catch (e) { r.lastAll = null; } }   // 2027-01-02 13:31: OBV(obvzone.js)도 견줌
    return r;
  } catch (e) { return null; }
}
const CXP_OSC_EVT = { kup: "%K 20 위로", kdown: "%K 80 아래로", cup: "CCI \u2212100 위로", cdown: "CCI +100 아래로", sup: "SAR 오름 전환", sdown: "SAR 내림 전환", aup: "아룬 위 선이 위로", adown: "아룬 아래 선이 위로", xup: "켈트너 위 선 넘음", xdown: "켈트너 아래 선 뚫음", mup: "CMF 0 위로", mdown: "CMF 0 밑으로", oup: "OBV 평균선 위로", odown: "OBV 평균선 밑으로" };   // 2027-01-02 12:10: 켈트너 · CMF(osccmp.js OSC_EVT 와 같은 말)
const cxpOscEvt = id => (typeof OSC_EVT !== "undefined" && OSC_EVT[id]) || CXP_OSC_EVT[id] || id;
const cxpOscKz = z => (z === "hi" ? "80 이상" : z === "lo" ? "20 이하" : "20~80"), cxpOscCz = z => (z === "hi" ? "+100 이상" : z === "lo" ? "\u2212100 이하" : "±100 안");
const cxpOscAz = z => (z === "up" ? "위 선이 위" : z === "down" ? "아래 선이 위" : "같음");   // 2027-01-02 08:50: 아룬(osccmp.js 표와 같은 말)
const cxpOscS = v => (v > 0 ? "+" : v < 0 ? "\u2212" : "") + Math.abs(v).toFixed(1);
// 글 한 줄(셀 수 없으면 까닭). x = oscRow 결과 또는 없음
function cxpZonOscLine(x) {
  if (!x) return null;
  if (x.k == null && x.c == null && x.dir == null && x.au == null) return "   스토캐스틱 · CCI · SAR · 아룬 셀 수 없음(고가 · 저가가 있는 저장 일봉 " + x.have + "일" + (x.need ? ", " + x.need + "일부터" : "") + ")";
  const a = [];
  a.push(x.k == null ? "%K –" : "%K " + x.k.toFixed(1) + "(" + cxpOscKz(x.kz) + " " + x.krun + "일째)");
  a.push(x.c == null ? "CCI –" : "CCI " + cxpOscS(x.c) + "(" + cxpOscCz(x.cz) + " " + x.crun + "일째)");
  a.push(x.dir == null ? "SAR –" : "SAR " + (x.dir === 1 ? "오름" : "내림") + " " + x.srun + "일째(다음 " + (x.gap >= 0 ? "\u2212" : "+") + Math.abs(x.gap).toFixed(1) + "%)");
  if (x.au !== undefined) a.push(x.au == null ? "아룬 –" : "아룬 " + Math.round(x.au) + "·" + Math.round(x.ad) + "(" + cxpOscAz(x.az) + " " + x.arun + "일째)");   // 2027-01-02 08:50
  let t = "   " + a.join(" · ");
  if (x.last) t += " · 가장 최근 " + cxpOscEvt(x.last.id) + " " + cxpOscWhen(x.last);
  else if (x.total != null) t += " · 기간 안 넘은 · 뒤집힌 날 없음";
  if (cxpOscAllDiff(x)) t += " · 켈트너 · CMF · OBV 까지 보면 가장 최근 " + cxpOscEvt(x.lastAll.id) + " " + cxpOscWhen(x.lastAll);   // 2027-01-02 12:10: 비교 탭 작은 표의 "가장 최근"과 같은 것
  return t;
}
// 2027-01-02 12:10: 날짜 · 며칠 전 · 뒤 등락 글(위 "가장 최근"과 켈트너 · CMF 까지 본 것이 같은 꼴)
const cxpOscWhen = e => e.d + (e.since === 0 ? "(마지막 날)" : "(" + e.since + "거래일 전" + (e.after != null ? ", 뒤 " + cxpOscS(e.after) + "%" : "") + ")");
// 켈트너 · CMF 까지 본 "가장 최근"이 %K · CCI · SAR · 아룬만 본 것과 다를 때만 true(같은 사건이면 글에 두 번 쓰지 않음)
const cxpOscAllDiff = x => !!(x && x.lastAll && (!x.last || x.last.id !== x.lastAll.id || x.last.i !== x.lastAll.i));
const CXP_OSC_COLS = ["stoch_k", "stoch_d", "stoch_zone", "stoch_zone_days", "cci20", "cci_zone", "cci_zone_days", "sar_direction", "sar_direction_days", "sar_next", "sar_gap_pct", "latest_cross_event", "latest_cross_date", "latest_cross_days_ago", "latest_cross_after_pct", "aroon_up", "aroon_down", "aroon_side", "aroon_side_days"];
// CSV 19칸(없으면 빈칸. 2027-01-02 08:50 끝에 아룬 4칸 — 앞 15칸 차례는 그대로). sar_gap_pct: +는 다음 SAR 이 마지막 종가 아래(화면 "다음 −x%"), −는 위
function cxpZonOscCsv(x) {
  const out = Array(CXP_OSC_COLS.length).fill(null); if (!x) return out;
  if (x.k != null) { out[0] = cxpR2(x.k); out[1] = cxpR2(x.kd); out[2] = cxpOscKz(x.kz); out[3] = x.krun; }
  if (x.c != null) { out[4] = cxpR2(x.c); out[5] = cxpOscCz(x.cz); out[6] = x.crun; }
  if (x.dir != null) { out[7] = x.dir === 1 ? "오름" : "내림"; out[8] = x.srun; out[9] = cxpR2(x.next); out[10] = cxpR2(x.gap); }
  if (x.last) { out[11] = cxpOscEvt(x.last.id); out[12] = x.last.d; out[13] = x.last.since; out[14] = cxpR2(x.last.after); }
  if (x.au != null) { out[15] = cxpR2(x.au); out[16] = cxpR2(x.ad); out[17] = cxpOscAz(x.az); out[18] = x.arun; }
  return out;
}
// 2027-01-02 12:10 개발 작업: CSV 4칸 latest_any_* = 켈트너 · CMF 사건까지 견준 "가장 최근"(비교 탭 작은 표와 같음). 같은 사건이어도 채움. cmf_* 뒤 · note 앞
const CXP_OSC_ALL_COLS = ["latest_any_event", "latest_any_date", "latest_any_days_ago", "latest_any_after_pct"];
function cxpZonOscAllCsv(x) {
  const e = x && x.lastAll; if (!e) return Array(CXP_OSC_ALL_COLS.length).fill(null);
  return [cxpOscEvt(e.id), e.d, e.since, cxpR2(e.after)];
}
function cxpZonOscWhy(x) { return x && x.k == null && x.c == null && x.dir == null && x.au == null ? cxpZonOscLine(x).trim() : ""; }
// 2027-01-02 09:50 개발 작업: "zon" 내보내기에 켈트너 채널 — 차트 탭 "켈트너 채널 밖으로 나간 날 뒤" 칸(keltzone.js)과 같은 셈 kltTable(rows, span) 을 그대로 부른다. 새 계산 없음.
// 기간은 위 RSI 표의 1년 · 전체(o.zon.span) 그대로. keltzone.js 가 없거나 실패하면 null → 이 줄 · 칸만 빔.
function cxpZonKltOf(rows, span) {
  if (typeof kltTable !== "function" || !Array.isArray(rows)) return null;
  try { return kltTable(rows, span); } catch (e) { return null; }
}
const cxpKltZ = z => (z === "above" ? "위 선 위" : z === "below" ? "아래 선 밑" : z === "in" ? "채널 안" : "");
const cxpKltLast = (x, s) => { const a = x[s]; return a && a.last != null ? x.R[a.last].d : null; };
// 글 한 줄(셀 수 없으면 까닭). x = kltTable 결과 또는 없음
function cxpZonKltLine(x) {
  if (!x) return null;
  if (!x.ok) return "   켈트너 셀 수 없음(고가 · 저가가 있는 저장 일봉 " + x.n + "일, " + x.need + "일부터)";
  const p = v => (v == null ? "–" : (v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(1) + "%"), u = cxpKltLast(x, "up"), d = cxpKltLast(x, "down");
  return "   켈트너 " + cxpKltZ(x.zone) + " " + x.run + "일째(채널 안 자리 " + (x.pos == null ? "–" : Math.round(x.pos) + "%").replace("-", "\u2212") + ", 위 선까지 " + p(x.toUp) + " · 아래 선까지 " + p(x.toDn) + ")"
    + " · 위 선 넘은 날 " + x.up.idx.length + "번" + (u ? "(가장 최근 " + u + ")" : "") + " · 아래 선 뚫은 날 " + x.down.idx.length + "번" + (d ? "(가장 최근 " + d + ")" : "");
}
const CXP_KLT_COLS = ["klt_middle_ema20", "klt_atr10", "klt_upper", "klt_lower", "klt_position_pct", "klt_zone", "klt_zone_days", "klt_up_cross_count", "klt_up_cross_latest", "klt_down_cross_count", "klt_down_cross_latest"];
// CSV 11칸(없으면 빈칸)
function cxpZonKltCsv(x) {
  const out = Array(CXP_KLT_COLS.length).fill(null); if (!x || !x.ok) return out;
  out[0] = cxpR2(x.mid); out[1] = cxpR2(x.atr); out[2] = cxpR2(x.u); out[3] = cxpR2(x.d); out[4] = cxpR2(x.pos); out[5] = cxpKltZ(x.zone); out[6] = x.run;
  out[7] = x.up.idx.length; out[8] = cxpKltLast(x, "up"); out[9] = x.down.idx.length; out[10] = cxpKltLast(x, "down");
  return out;
}
function cxpZonKltWhy(x) { return x && !x.ok ? cxpZonKltLine(x).trim() : ""; }
// 2027-01-02 11:50 개발 작업: "zon" 내보내기에 차이킨 자금 흐름 CMF 20 — 차트 탭 "차이킨 자금 흐름(CMF)이 0 을 넘나든 날 뒤" 칸(cmfzone.js)과 같은 셈 cmfTable(rows, span) 을 그대로 부른다. 새 계산 없음.
// 기간은 위 RSI 표의 1년 · 전체(o.zon.span) 그대로(0 위 · 밑 날 수, 넘나든 날 횟수). 며칠째는 차트 칸 · osccmp.js 표와 같이 저장된 기록 전체에서 센다. cmfzone.js 가 없거나 실패하면 null → 이 줄 · 칸만 빔.
function cxpZonCmfOf(rows, span) {
  if (typeof cmfTable !== "function" || !Array.isArray(rows)) return null;
  try { return cmfTable(rows, span); } catch (e) { return null; }
}
const cxpCmfZ = z => (z === "plus" ? "0 위" : z === "minus" ? "0 밑" : z === "zero" ? "딱 0" : "");
const cxpCmfN = (v, k) => (cxpNum(v) ? (v < 0 ? "\u2212" : v > 0 ? "+" : "") + Math.abs(v).toFixed(k) : "–");   // 화면과 같이 −는 긴 빼기표
const cxpCmfR3 = v => (cxpNum(v) ? Number(v.toFixed(3)) + 0 : null);
const cxpCmfLast = (x, s) => { const a = x[s]; return a && a.last != null ? x.R[a.last].d : null; };
// 글 한 줄(셀 수 없으면 까닭). x = cmfTable 결과 또는 없음
function cxpZonCmfLine(x) {
  if (!x) return null;
  if (!x.ok) return "   CMF 셀 수 없음(고가 · 저가 · 거래량이 있는 저장 일봉 " + x.n + "일, " + x.need + "일부터)";
  if (x.cmf == null) return "   CMF 셀 수 없음(최근 20거래일 거래량 합이 0)";
  const u = cxpCmfLast(x, "up"), d = cxpCmfLast(x, "down");
  return "   CMF 20 " + cxpCmfN(x.cmf, 3) + "(" + cxpCmfZ(x.zone) + " " + x.run + "일째, 마지막 날 자리 값 " + cxpCmfN(x.mfm, 2) + ") · 0 위 " + x.plusDays + "일, 0 밑 " + x.minusDays + "일"
    + (x.lo != null && x.hi != null ? "(범위 " + cxpCmfN(x.lo, 2) + " ~ " + cxpCmfN(x.hi, 2) + ")" : "")
    + " · 0 위로 넘은 날 " + x.up.idx.length + "번" + (u ? "(가장 최근 " + u + ")" : "") + " · 0 밑으로 내려간 날 " + x.down.idx.length + "번" + (d ? "(가장 최근 " + d + ")" : "");
}
const CXP_CMF_COLS = ["cmf20", "cmf_last_day_mfm", "cmf_zone", "cmf_zone_days", "cmf_days_above0", "cmf_days_below0", "cmf_up_cross_count", "cmf_up_cross_latest", "cmf_down_cross_count", "cmf_down_cross_latest"];
// CSV 10칸(없으면 빈칸). cmf20 은 소수 셋째 자리(−1 ~ +1 이라 둘째 자리로는 0 근처가 뭉개짐), 자리 값은 둘째 자리
function cxpZonCmfCsv(x) {
  const out = Array(CXP_CMF_COLS.length).fill(null); if (!x || !x.ok || x.cmf == null) return out;
  out[0] = cxpCmfR3(x.cmf); out[1] = cxpR2(x.mfm); out[2] = cxpCmfZ(x.zone); out[3] = x.run; out[4] = x.plusDays; out[5] = x.minusDays;
  out[6] = x.up.idx.length; out[7] = cxpCmfLast(x, "up"); out[8] = x.down.idx.length; out[9] = cxpCmfLast(x, "down");
  return out;
}
function cxpZonCmfWhy(x) { return x && (!x.ok || x.cmf == null) ? cxpZonCmfLine(x).trim() : ""; }
// 2027-01-02 13:31 개발 작업: "zon" 내보내기에 거래량 누적 OBV — 차트 탭 "거래량 누적(OBV)이 20일 평균선을 넘나든 날 뒤" 칸(obvzone.js)과 같은 셈 obvTable(rows, span) 을 그대로 부른다. 새 계산 없음.
// 거리 = (OBV − 20일 평균선) ÷ 같은 20거래일 평균 거래량("날치"). 평균선 위 · 밑 날 수와 넘나든 날 횟수는 RSI 표의 1년 · 전체(o.zon.span) 기준, 며칠째는 저장된 기록 전체에서 센다(osccmp.js 표와 같음).
// 최근 20거래일 가격 % 와 OBV 변화(날치)가 반대면 "엇갈림"(사실만). obvzone.js 가 없거나 실패하면 null → 이 줄 · 칸만 빔.
function cxpZonObvOf(rows, span) {
  if (typeof obvTable !== "function" || !Array.isArray(rows)) return null;
  try { return obvTable(rows, span); } catch (e) { return null; }
}
const cxpObvZ = z => (z === "plus" ? "평균선 위" : z === "minus" ? "평균선 밑" : z === "zero" ? "평균선과 같음" : "");   // osccmp.js 표와 같은 말
const cxpObvG = v => (cxpNum(v) ? (Math.abs(v) < 0.05 ? "0.0" : (v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(1)) + "날치" : "–");
const cxpObvSp = s => (s === "apart" ? "엇갈림" : s === "same" ? "같은 쪽" : "");
const cxpObvLast = (x, s) => { const a = x[s]; return a && a.last != null ? x.R[a.last].d : null; };
// 글 한 줄(셀 수 없으면 까닭). x = obvTable 결과 또는 없음
function cxpZonObvLine(x) {
  if (!x) return null;
  if (!x.ok) return "   OBV 셀 수 없음(종가 · 거래량이 있는 저장 일봉 " + x.n + "일, " + x.need + "일부터)";
  if (x.gap == null || !x.zone) return "   OBV 셀 수 없음(최근 20거래일 평균 거래량이 0)";
  const u = cxpObvLast(x, "up"), d = cxpObvLast(x, "down");
  return "   OBV " + cxpObvZ(x.zone) + " " + x.run + "일째(평균선과 거리 " + cxpObvG(x.gap) + ")"
    + (x.px != null && x.ov != null ? " · 최근 20거래일 가격 " + cxpOscS(x.px) + "% · OBV 변화 " + cxpObvG(x.ov) + (x.split ? "(" + cxpObvSp(x.split) + ")" : "") : "")
    + " · 평균선 위 " + x.plusDays + "일, 밑 " + x.minusDays + "일"
    + " · 위로 넘은 날 " + x.up.idx.length + "번" + (u ? "(가장 최근 " + u + ")" : "") + " · 밑으로 내려간 날 " + x.down.idx.length + "번" + (d ? "(가장 최근 " + d + ")" : "");
}
const CXP_OBV_COLS = ["obv_gap_days_of_volume", "obv_zone", "obv_zone_days", "obv_price_20d_pct", "obv_change_20d_days_of_volume", "obv_price_vs_obv", "obv_days_above_avg", "obv_days_below_avg", "obv_up_cross_count", "obv_up_cross_latest", "obv_down_cross_count", "obv_down_cross_latest"];
// CSV 12칸(없으면 빈칸). 날치 · % 는 소수 둘째 자리. obv_price_vs_obv = 같은 쪽 / 엇갈림 / 빈칸(가격이 거의 그대로거나 OBV 변화 0)
function cxpZonObvCsv(x) {
  const out = Array(CXP_OBV_COLS.length).fill(null); if (!x || !x.ok || x.gap == null || !x.zone) return out;
  out[0] = cxpR2(x.gap); out[1] = cxpObvZ(x.zone); out[2] = x.run; out[3] = cxpR2(x.px); out[4] = cxpR2(x.ov); out[5] = cxpObvSp(x.split) || null; out[6] = x.plusDays; out[7] = x.minusDays;
  out[8] = x.up.idx.length; out[9] = cxpObvLast(x, "up"); out[10] = x.down.idx.length; out[11] = cxpObvLast(x, "down");
  return out;
}
function cxpZonObvWhy(x) { return x && (!x.ok || x.gap == null || !x.zone) ? cxpZonObvLine(x).trim() : ""; }
// 2027-01-02 14:50 개발 작업: "zon" 내보내기에 가격 변화율 ROC 12 — 차트 탭 "가격 변화율(ROC 12)이 0 을 넘나든 날 뒤" 칸(roczone.js)과 같은 셈 rocTable(rows, span) 을 그대로 부른다. 새 계산 없음.
// ROC 12 = 마지막 종가 ÷ 12거래일 전 종가 − 1(%). 0 위 · 밑 날 수 · 넘나든 날 횟수 · 센 기간 안 자리(지금보다 낮았던 날의 몫)는 RSI 표의 1년 · 전체(o.zon.span) 기준,
// 며칠째는 저장된 기록 전체에서 센다(osccmp.js 표와 같음). "가장 최근"(oscLast)에는 넣지 않는다(osccmp.js 와 같은 뜻). roczone.js 가 없거나 실패하면 null → 이 줄 · 칸만 빔.
function cxpZonRocOf(rows, span) {
  if (typeof rocTable !== "function" || !Array.isArray(rows)) return null;
  try { return rocTable(rows, span); } catch (e) { return null; }
}
const cxpRocZ = z => (z === "plus" ? "0 위" : z === "minus" ? "0 밑" : z === "zero" ? "0" : "");   // osccmp.js 표와 같은 말
const cxpRocLast = (x, s) => { const a = x[s]; return a && a.last != null ? x.R[a.last].d : null; };
// 글 한 줄(셀 수 없으면 까닭). x = rocTable 결과 또는 없음
function cxpZonRocLine(x) {
  if (!x) return null;
  if (!x.ok) return "   ROC 12 셀 수 없음(종가가 있는 저장 일봉 " + x.n + "일, " + x.need + "일부터)";
  if (x.roc == null || !x.zone) return "   ROC 12 셀 수 없음(값 없음)";
  const u = cxpRocLast(x, "up"), d = cxpRocLast(x, "down"), aft = a => (a.after != null ? ", 뒤 " + cxpOscS(a.after) + "%" : "");
  return "   ROC 12 " + cxpOscS(x.roc) + "%(" + cxpRocZ(x.zone) + " " + x.run + "일째 · 12거래일 전 " + x.baseD + " 종가 " + x.base12.toFixed(2) + " → " + x.c.toFixed(2) + ")"
    + (x.rank != null ? " · 지금보다 낮았던 날 " + Math.round(x.rank * 100) + "%" : "") + (x.lo != null && x.hi != null ? "(범위 " + cxpOscS(x.lo) + "% ~ " + cxpOscS(x.hi) + "%)" : "")
    + " · 0 위 " + x.plusDays + "일, 밑 " + x.minusDays + "일"
    + " · 위로 넘은 날 " + x.up.idx.length + "번" + (u ? "(가장 최근 " + u + aft(x.up) + ")" : "") + " · 밑으로 내려간 날 " + x.down.idx.length + "번" + (d ? "(가장 최근 " + d + aft(x.down) + ")" : "");
}
const CXP_ROC_COLS = ["roc12_pct", "roc_zone", "roc_zone_days", "roc_base_date", "roc_base_close", "roc_days_lower_pct", "roc_days_above_zero", "roc_days_below_zero", "roc_up_cross_count", "roc_up_cross_latest", "roc_down_cross_count", "roc_down_cross_latest"];
// CSV 12칸(없으면 빈칸). % 는 소수 둘째 자리. roc_days_lower_pct = 센 기간 안 ROC 가운데 지금보다 낮았던 날의 몫(%)
function cxpZonRocCsv(x) {
  const out = Array(CXP_ROC_COLS.length).fill(null); if (!x || !x.ok || x.roc == null || !x.zone) return out;
  out[0] = cxpR2(x.roc); out[1] = cxpRocZ(x.zone); out[2] = x.run; out[3] = x.baseD; out[4] = cxpR2(x.base12); out[5] = x.rank == null ? null : cxpR2(x.rank * 100); out[6] = x.plusDays; out[7] = x.minusDays;
  out[8] = x.up.idx.length; out[9] = cxpRocLast(x, "up"); out[10] = x.down.idx.length; out[11] = cxpRocLast(x, "down");
  return out;
}
function cxpZonRocWhy(x) { return x && (!x.ok || x.roc == null || !x.zone) ? cxpZonRocLine(x).trim() : ""; }
// 2027-01-02 16:10 개발 작업: "zon" 내보내기에 일목 구름 — 차트 탭 "일목 구름 위 · 아래로 나간 날 뒤" 칸(ichzone.js)과 같은 셈 ichTable(rows, span) 을 그대로 부른다. 새 계산 없음.
// 구름 = 선행스팬 A · B 사이(9 · 26 · 52, 25거래일 밀어 그림). 위 · 안 · 아래 날 수와 나간 날 횟수는 RSI 표의 1년 · 전체(o.zon.span) 기준, 며칠째는 저장된 기록 전체에서 센다(osccmp.js 표와 같음).
// "가장 최근"(oscLast)에는 넣지 않는다(osccmp.js 다섯째 칸 일목과 같은 뜻). ichzone.js 가 없거나 실패하면 null → 이 줄 · 칸만 빔.
function cxpZonIchOf(rows, span) {
  if (typeof ichTable !== "function" || !Array.isArray(rows)) return null;
  try { return ichTable(rows, span); } catch (e) { return null; }
}
const cxpIchZ = z => (z === "above" ? "구름 위" : z === "below" ? "구름 아래" : z === "in" ? "구름 안" : "");   // osccmp.js 표와 같은 말
const cxpIchLast = (x, s) => { const a = x[s]; return a && a.last != null ? x.R[a.last].d : null; };
const cxpIchOk = x => !!(x && x.ok && x.zone && isFinite(x.top) && isFinite(x.bot));
// 글 한 줄(셀 수 없으면 까닭). x = ichTable 결과 또는 없음
function cxpZonIchLine(x) {
  if (!x) return null;
  if (!x.ok) return "   일목 구름 셀 수 없음(고가 · 저가 · 종가가 있는 저장 일봉 " + x.n + "일, " + x.need + "일부터)";
  if (!cxpIchOk(x)) return "   일목 구름 셀 수 없음(값 없음)";
  const u = cxpIchLast(x, "up"), d = cxpIchLast(x, "down"), aft = a => (a.after != null ? ", 뒤 " + cxpOscS(a.after) + "%" : "");
  return "   일목 " + cxpIchZ(x.zone) + " " + x.run + "일째(종가 " + x.c.toFixed(2) + " · 윗변 " + x.top.toFixed(2) + " 대비 " + cxpOscS(x.toTop) + "% · 아랫변 " + x.bot.toFixed(2) + " 대비 " + cxpOscS(x.toBot) + "% · 두께 " + x.thick.toFixed(2) + "%)"
    + " · 위 " + x.aboveDays + "일, 안 " + x.inDays + "일, 아래 " + x.belowDays + "일"
    + " · 위로 나간 날 " + x.up.idx.length + "번" + (u ? "(가장 최근 " + u + aft(x.up) + ")" : "") + " · 아래로 나간 날 " + x.down.idx.length + "번" + (d ? "(가장 최근 " + d + aft(x.down) + ")" : "");
}
const CXP_ICH_COLS = ["ich_zone", "ich_zone_days", "ich_cloud_top", "ich_cloud_bottom", "ich_vs_top_pct", "ich_vs_bottom_pct", "ich_thickness_pct", "ich_days_above", "ich_days_in", "ich_days_below", "ich_up_exit_count", "ich_up_exit_latest", "ich_down_exit_count", "ich_down_exit_latest"];
// CSV 14칸(없으면 빈칸). 가격은 달러, % 는 소수 둘째 자리. ich_vs_*_pct = 마지막 종가 ÷ 구름 윗변 · 아랫변 − 1, ich_thickness_pct = (윗변 − 아랫변) ÷ 종가
function cxpZonIchCsv(x) {
  const out = Array(CXP_ICH_COLS.length).fill(null); if (!cxpIchOk(x)) return out;
  out[0] = cxpIchZ(x.zone); out[1] = x.run; out[2] = cxpR2(x.top); out[3] = cxpR2(x.bot); out[4] = cxpR2(x.toTop); out[5] = cxpR2(x.toBot); out[6] = cxpR2(x.thick);
  out[7] = x.aboveDays; out[8] = x.inDays; out[9] = x.belowDays; out[10] = x.up.idx.length; out[11] = cxpIchLast(x, "up"); out[12] = x.down.idx.length; out[13] = cxpIchLast(x, "down");
  return out;
}
function cxpZonIchWhy(x) { return x && !cxpIchOk(x) ? cxpZonIchLine(x).trim() : ""; }
// 2027-01-02 17:31 개발 작업: "zon" 내보내기에 하이킨아시 봉 — 차트 탭 "하이킨아시 봉 색이 바뀐 날 뒤" 칸(hazone.js)과 같은 셈 hakTable(rows, span) 을 그대로 부른다. 새 계산 없음.
// 색 · 며칠째는 저장된 기록 전체에서(osccmp.js 다섯째 칸 하이킨과 같음), 꼬리 없는 봉 며칠째 · 초록 · 빨강 날 수 · 바뀐 날 횟수는 RSI 표의 1년 · 전체(o.zon.span) 기준(처음 10거래일은 안 셈).
// "가장 최근"(oscLast)에는 넣지 않는다(osccmp.js 다섯째 칸 하이킨과 같은 뜻). hazone.js 가 없거나 실패하면 null → 이 줄 · 칸만 빔.
function cxpZonHakOf(rows, span) {
  if (typeof hakTable !== "function" || !Array.isArray(rows)) return null;
  try { return hakTable(rows, span); } catch (e) { return null; }
}
const cxpHakK = k => (k === 1 ? "초록" : k === -1 ? "빨강" : k === 0 ? "색 없음" : "");   // osccmp.js 표와 같은 말(0 은 HA 종가 = HA 시가)
const cxpHakLast = (x, s) => { const a = x[s]; return a && a.last != null ? x.R[a.last].d : null; };
const cxpHakOk = x => !!(x && x.ok && x.ha && (x.k === 1 || x.k === -1 || x.k === 0) && isFinite(x.ha.o) && isFinite(x.ha.c));
// 글 한 줄(셀 수 없으면 까닭). x = hakTable 결과 또는 없음
function cxpZonHakLine(x) {
  if (!x) return null;
  if (!x.ok) return "   하이킨아시 셀 수 없음(시가 · 고가 · 저가 · 종가가 있는 저장 일봉 " + x.n + "일, " + x.need + "일부터)";
  if (!cxpHakOk(x)) return "   하이킨아시 셀 수 없음(값 없음)";
  const u = cxpHakLast(x, "up"), d = cxpHakLast(x, "down"), aft = a => (a.after != null ? ", 뒤 " + cxpOscS(a.after) + "%" : "");
  return "   하이킨아시 " + cxpHakK(x.k) + " " + x.run + "일째" + (x.noTail ? "(꼬리 없는 " + cxpHakK(x.k) + " 봉 " + x.tailRun + "일째)" : "") + "(HA 시가 " + x.ha.o.toFixed(2) + " · HA 종가 " + x.ha.c.toFixed(2) + ")"
    + " · 초록 " + x.greenDays + "일, 빨강 " + x.redDays + "일"
    + " · 초록으로 바뀐 날 " + x.up.idx.length + "번" + (u ? "(가장 최근 " + u + aft(x.up) + ")" : "") + " · 빨강으로 바뀐 날 " + x.down.idx.length + "번" + (d ? "(가장 최근 " + d + aft(x.down) + ")" : "");
}
const CXP_HAK_COLS = ["hak_color", "hak_color_days", "hak_no_tail", "hak_no_tail_days", "hak_ha_open", "hak_ha_close", "hak_days_green", "hak_days_red", "hak_to_green_count", "hak_to_green_latest", "hak_to_red_count", "hak_to_red_latest"];
// CSV 12칸(없으면 빈칸). HA 값은 달러(소수 둘째 자리, 실제로 거래된 가격 아님). hak_no_tail = Y | N, 꼬리 없는 날 수는 Y 일 때만
function cxpZonHakCsv(x) {
  const out = Array(CXP_HAK_COLS.length).fill(null); if (!cxpHakOk(x)) return out;
  out[0] = cxpHakK(x.k); out[1] = x.run; out[2] = x.noTail ? "Y" : "N"; out[3] = x.noTail ? x.tailRun : null; out[4] = cxpR2(x.ha.o); out[5] = cxpR2(x.ha.c);
  out[6] = x.greenDays; out[7] = x.redDays; out[8] = x.up.idx.length; out[9] = cxpHakLast(x, "up"); out[10] = x.down.idx.length; out[11] = cxpHakLast(x, "down");
  return out;
}
function cxpZonHakWhy(x) { return x && !cxpHakOk(x) ? cxpZonHakLine(x).trim() : ""; }
// 2027-01-02 18:50 개발 작업: "zon" 내보내기에 슈퍼트렌드 — 차트 탭 "슈퍼트렌드 선이 뒤집힌 날 뒤" 칸(sptzone.js)과 같은 셈 sptTable(rows, span) 을 그대로 부른다. 새 계산 없음.
// 방향 며칠째는 ATR 이 처음 나온 날부터 저장된 기록 전체에서(osccmp.js 다섯째 칸 슈퍼트렌드와 같음), 위쪽 · 아래쪽 날 수 · 뒤집힌 날 횟수는 RSI 표의 1년 · 전체(o.zon.span) 기준(ATR 처음 뒤 20거래일은 안 셈).
// "가장 최근"(oscLast)에는 넣지 않는다(osccmp.js 다섯째 칸 슈퍼트렌드와 같은 뜻). sptzone.js 가 없거나 실패하면 null → 이 줄 · 칸만 빔.
function cxpZonSptOf(rows, span) {
  if (typeof sptTable !== "function" || !Array.isArray(rows)) return null;
  try { return sptTable(rows, span); } catch (e) { return null; }
}
const cxpSptK = k => (k === 1 ? "위쪽" : k === -1 ? "아래쪽" : "");   // osccmp.js 표 · sptzone.js 칸과 같은 말(위쪽 = 선이 종가 아래)
const cxpSptLast = (x, s) => { const a = x[s]; return a && a.last != null ? x.R[a.last].d : null; };
const cxpSptOk = x => !!(x && x.ok && (x.k === 1 || x.k === -1) && [x.line, x.gap, x.c].every(v => isFinite(v)));
// 글 한 줄(셀 수 없으면 까닭). x = sptTable 결과 또는 없음
function cxpZonSptLine(x) {
  if (!x) return null;
  if (!x.ok) return "   슈퍼트렌드 셀 수 없음(고가 · 저가 · 종가가 있는 저장 일봉 " + x.n + "일, " + x.need + "일부터)";
  if (!cxpSptOk(x)) return "   슈퍼트렌드 셀 수 없음(값 없음)";
  const u = cxpSptLast(x, "up"), d = cxpSptLast(x, "down"), aft = a => (a.after != null ? ", 뒤 " + cxpOscS(a.after) + "%" : "");
  return "   슈퍼트렌드 " + cxpSptK(x.k) + " " + x.run + "일째(선 " + x.line.toFixed(2) + " · 종가 " + x.c.toFixed(2) + " → 선에서 " + cxpOscS(x.gap) + "%" + (isFinite(x.gapAtr) ? " · ATR 10 의 " + cxpOscS(x.gapAtr) + "배" : "") + ")"
    + " · 위쪽 " + x.upDays + "일, 아래쪽 " + x.downDays + "일"
    + " · 위쪽으로 뒤집힌 날 " + x.up.idx.length + "번" + (u ? "(가장 최근 " + u + aft(x.up) + ")" : "") + " · 아래쪽으로 뒤집힌 날 " + x.down.idx.length + "번" + (d ? "(가장 최근 " + d + aft(x.down) + ")" : "");
}
const CXP_SPT_COLS = ["spt_direction", "spt_direction_days", "spt_line", "spt_close_vs_line_pct", "spt_gap_atr", "spt_atr10", "spt_days_up", "spt_days_down", "spt_to_up_count", "spt_to_up_latest", "spt_to_down_count", "spt_to_down_latest"];
// CSV 12칸(없으면 빈칸). 선 · ATR 은 달러(소수 둘째 자리), spt_close_vs_line_pct = 종가 ÷ 선 − 1(%), spt_gap_atr = (종가 − 선) ÷ ATR 10
function cxpZonSptCsv(x) {
  const out = Array(CXP_SPT_COLS.length).fill(null); if (!cxpSptOk(x)) return out;
  out[0] = cxpSptK(x.k); out[1] = x.run; out[2] = cxpR2(x.line); out[3] = cxpR2(x.gap); out[4] = cxpR2(x.gapAtr); out[5] = cxpR2(x.atr);
  out[6] = x.upDays; out[7] = x.downDays; out[8] = x.up.idx.length; out[9] = cxpSptLast(x, "up"); out[10] = x.down.idx.length; out[11] = cxpSptLast(x, "down");
  return out;
}
function cxpZonSptWhy(x) { return x && !cxpSptOk(x) ? cxpZonSptLine(x).trim() : ""; }
// 2027-01-02 20:10 개발 작업: "zon" 내보내기에 돈치안 채널 — 차트 탭 "돈치안 채널을 뚫은 날 뒤" 칸(dchzone.js)과 같은 셈 dchTable(rows, span) 을 그대로 부른다. 새 계산 없음.
// 선 · 자리 · 폭은 마지막 날 선(그날 넣은 20거래일 최고 고가 · 최저 저가) 기준, 나감 며칠째는 저장된 기록 전체(osccmp.js 다섯째 칸 돈치안과 같음), 선 밖 날 수 · 뚫은 첫날 횟수는 RSI 표의 1년 · 전체(o.zon.span) 기준.
// "가장 최근"(oscLast)에는 넣지 않는다(osccmp.js 다섯째 칸 돈치안과 같은 뜻). dchzone.js 가 없거나 실패하면 null → 이 줄 · 칸만 빔.
function cxpZonDchOf(rows, span) {
  if (typeof dchTable !== "function" || !Array.isArray(rows)) return null;
  try { return dchTable(rows, span); } catch (e) { return null; }
}
const cxpDchZ = o => (o === 1 ? "위로 나감" : o === -1 ? "아래로 나감" : "채널 안");   // osccmp.js 표 · dchzone.js 칸과 같은 말(나감 = 종가가 전날 선 밖)
const cxpDchLast = (x, s) => { const a = x[s]; return a && a.last != null ? x.R[a.last].d : null; };
const cxpDchOk = x => !!(x && x.ok && [x.u, x.d, x.m, x.c, x.width].every(v => isFinite(v)));
// 글 한 줄(셀 수 없으면 까닭). x = dchTable 결과 또는 없음
function cxpZonDchLine(x) {
  if (!x) return null;
  if (!x.ok) return "   돈치안 셀 수 없음(고가 · 저가 · 종가가 있는 저장 일봉 " + x.n + "일, " + x.need + "일부터)";
  if (!cxpDchOk(x)) return "   돈치안 셀 수 없음(값 없음)";
  const u = cxpDchLast(x, "up"), d = cxpDchLast(x, "down"), aft = a => (a.after != null ? ", 뒤 " + cxpOscS(a.after) + "%" : "");
  return "   돈치안 20 " + cxpDchZ(x.out) + (x.out ? " " + x.run + "일째" : "") + "(위 선 " + x.u.toFixed(2) + " · 아래 선 " + x.d.toFixed(2) + " · 종가 " + x.c.toFixed(2)
    + (x.pos == null ? "" : " → 채널 안 " + Math.round(x.pos) + "% 자리") + " · 위 선까지 " + cxpOscS(x.toU) + "% · 아래 선까지 " + cxpOscS(x.toD) + "% · 폭 " + x.width.toFixed(1) + "%)"
    + " · 위로 나가 있던 날 " + x.inUp + "일, 아래로 " + x.inDown + "일"
    + " · 위로 뚫은 날 " + x.up.idx.length + "번" + (u ? "(가장 최근 " + u + aft(x.up) + ")" : "") + " · 아래로 뚫은 날 " + x.down.idx.length + "번" + (d ? "(가장 최근 " + d + aft(x.down) + ")" : "");
}
const CXP_DCH_COLS = ["dch_zone", "dch_zone_days", "dch_upper", "dch_lower", "dch_middle", "dch_position_pct", "dch_width_pct", "dch_to_upper_pct", "dch_to_lower_pct", "dch_days_above", "dch_days_below", "dch_up_break_count", "dch_up_break_latest", "dch_down_break_count", "dch_down_break_latest"];
// CSV 15칸(없으면 빈칸). 선은 달러(소수 둘째 자리), dch_position_pct = (종가 − 아래) ÷ (위 − 아래)(0~100, 선 밖은 0 밑 · 100 위), dch_width_pct = (위 − 아래) ÷ 가운데, dch_to_*_pct = 선 ÷ 종가 − 1
function cxpZonDchCsv(x) {
  const out = Array(CXP_DCH_COLS.length).fill(null); if (!cxpDchOk(x)) return out;
  out[0] = x.out === 1 ? "up" : x.out === -1 ? "down" : "in"; out[1] = x.out ? x.run : null; out[2] = cxpR2(x.u); out[3] = cxpR2(x.d); out[4] = cxpR2(x.m); out[5] = cxpR2(x.pos); out[6] = cxpR2(x.width);
  out[7] = cxpR2(x.toU); out[8] = cxpR2(x.toD); out[9] = x.inUp; out[10] = x.inDown; out[11] = x.up.idx.length; out[12] = cxpDchLast(x, "up"); out[13] = x.down.idx.length; out[14] = cxpDchLast(x, "down");
  return out;
}
function cxpZonDchWhy(x) { return x && !cxpDchOk(x) ? cxpZonDchLine(x).trim() : ""; }
// 2027-01-02 21:31 개발 작업: "zon" 내보내기에 보텍스 VI+ · VI− — 차트 탭 "보텍스 VI+ · VI− 가 엇갈린 날 뒤" 칸(vtxzone.js)과 같은 셈 vtxTable(rows, span) 을 그대로 부른다. 새 계산 없음.
// 두 값 · 어느 쪽이 위 · 며칠째는 마지막 날과 저장된 기록 전체(osccmp.js 다섯째 칸 보텍스와 같음), 위인 날 수 · 올라선 날 횟수는 RSI 표의 1년 · 전체(o.zon.span) 기준.
// "가장 최근"(oscLast)에는 넣지 않는다(osccmp.js 다섯째 칸 보텍스와 같은 뜻). vtxzone.js 가 없거나 실패하면 null → 이 줄 · 칸만 빔.
function cxpZonVtxOf(rows, span) {
  if (typeof vtxTable !== "function" || !Array.isArray(rows)) return null;
  try { return vtxTable(rows, span); } catch (e) { return null; }
}
const cxpVtxZ = t => (t === 1 ? "VI+ 위" : t === -1 ? "VI− 위" : "두 선 같음");   // osccmp.js 표 · vtxzone.js 칸과 같은 말
const cxpVtxR3 = v => (cxpNum(v) ? Number(v.toFixed(3)) + 0 : null);   // VI 값은 차트 칸처럼 소수 셋째 자리
const cxpVtxS3 = v => (v > 0 ? "+" : v < 0 ? "\u2212" : "") + Math.abs(v).toFixed(3);
const cxpVtxLast = (x, s) => { const a = x[s]; return a && a.last != null ? x.R[a.last].d : null; };
const cxpVtxOk = x => !!(x && x.ok && [x.p, x.m, x.gap, x.c].every(v => isFinite(v)));
// 글 한 줄(셀 수 없으면 까닭). x = vtxTable 결과 또는 없음
function cxpZonVtxLine(x) {
  if (!x) return null;
  if (!x.ok) return x.flat ? "   보텍스 셀 수 없음(최근 14거래일 진짜 범위 합이 0)" : "   보텍스 셀 수 없음(고가 · 저가 · 종가가 있는 저장 일봉 " + x.n + "일, " + x.need + "일부터)";
  if (!cxpVtxOk(x)) return "   보텍스 셀 수 없음(값 없음)";
  const u = cxpVtxLast(x, "up"), d = cxpVtxLast(x, "down"), aft = a => (a.after != null ? ", 뒤 " + cxpOscS(a.after) + "%" : "");
  return "   보텍스 14 " + cxpVtxZ(x.top) + (x.top ? " " + x.run + "일째" : "") + "(VI+ " + x.p.toFixed(3) + " · VI− " + x.m.toFixed(3) + " · 차이 " + cxpVtxS3(x.gap) + ")"
    + " · VI+ 위인 날 " + x.inP + "일, VI− 위 " + x.inM + "일"
    + " · VI+ 가 올라선 날 " + x.up.idx.length + "번" + (u ? "(가장 최근 " + u + aft(x.up) + ")" : "") + " · VI− 가 올라선 날 " + x.down.idx.length + "번" + (d ? "(가장 최근 " + d + aft(x.down) + ")" : "");
}
const CXP_VTX_COLS = ["vtx_top", "vtx_top_days", "vtx_plus", "vtx_minus", "vtx_gap", "vtx_days_plus_top", "vtx_days_minus_top", "vtx_plus_cross_count", "vtx_plus_cross_latest", "vtx_minus_cross_count", "vtx_minus_cross_latest"];
// CSV 11칸(없으면 빈칸). vtx_top = plus(VI+ 위) · minus(VI− 위) · same, vtx_gap = VI+ − VI−(소수 셋째 자리)
function cxpZonVtxCsv(x) {
  const out = Array(CXP_VTX_COLS.length).fill(null); if (!cxpVtxOk(x)) return out;
  out[0] = x.top === 1 ? "plus" : x.top === -1 ? "minus" : "same"; out[1] = x.top ? x.run : null; out[2] = cxpVtxR3(x.p); out[3] = cxpVtxR3(x.m); out[4] = cxpVtxR3(x.gap);
  out[5] = x.inP; out[6] = x.inM; out[7] = x.up.idx.length; out[8] = cxpVtxLast(x, "up"); out[9] = x.down.idx.length; out[10] = cxpVtxLast(x, "down");
  return out;
}
function cxpZonVtxWhy(x) { return x && !cxpVtxOk(x) ? cxpZonVtxLine(x).trim() : ""; }
// 2027-01-02 22:50 개발 작업: "zon" 내보내기에 초피니스 지수 — 차트 탭 "초피니스 지수가 선을 넘은 날 뒤" 칸(chopzone.js)과 같은 셈 chzTable(rows, span) 을 그대로 부른다. 새 계산 없음.
// 지금 값 · 전날 값 · 자리 · 며칠째는 마지막 날과 저장된 기록 전체(osccmp.js 다섯째 칸 초피니스와 같음), 자리별 날 수 · 넘은 날 횟수는 RSI 표의 1년 · 전체(o.zon.span) 기준.
// 방향 없는 지표라 오름 · 내림은 말하지 않는다. "가장 최근"(oscLast)에는 넣지 않는다(osccmp.js 다섯째 칸과 같은 뜻). chopzone.js 가 없거나 실패하면 null → 이 줄 · 칸만 빔.
function cxpZonChpOf(rows, span) {
  if (typeof chzTable !== "function" || !Array.isArray(rows)) return null;
  try { return chzTable(rows, span); } catch (e) { return null; }
}
const cxpChpZ = z => (z === 1 ? "61.8 위" : z === -1 ? "38.2 아래" : "사이");   // osccmp.js 표 · chopzone.js 칸과 같은 말
const cxpChpR2 = v => (cxpNum(v) ? Number(v.toFixed(2)) + 0 : null);
const cxpChpLast = (x, s) => { const a = x[s]; return a && a.last != null ? x.R[a.last].d : null; };
const cxpChpOk = x => !!(x && x.ok && isFinite(x.v) && isFinite(x.c) && x.zone != null);
// 글 한 줄(셀 수 없으면 까닭). x = chzTable 결과 또는 없음
function cxpZonChpLine(x) {
  if (!x) return null;
  if (!x.ok) return x.flat ? "   초피니스 셀 수 없음(최근 14거래일 가장 높은 고가 \u2212 가장 낮은 저가가 0)" : "   초피니스 셀 수 없음(고가 · 저가 · 종가가 있는 저장 일봉 " + x.n + "일, " + x.need + "일부터)";
  if (!cxpChpOk(x)) return "   초피니스 셀 수 없음(값 없음)";
  const l = cxpChpLast(x, "lo"), h = cxpChpLast(x, "hi"), aft = a => (a.after != null ? ", 뒤 " + cxpOscS(a.after) + "%" : "");
  return "   초피니스 14 " + x.v.toFixed(1) + "(" + cxpChpZ(x.zone) + " " + x.run + "일째" + (x.prev == null ? "" : " · 전날 " + x.prev.toFixed(1)) + ")"
    + " · 61.8 위인 날 " + x.inHi + "일, 38.2 아래 " + x.inLo + "일"
    + " · 38.2 아래로 내려간 날 " + x.lo.idx.length + "번" + (l ? "(가장 최근 " + l + aft(x.lo) + ")" : "") + " · 61.8 위로 올라간 날 " + x.hi.idx.length + "번" + (h ? "(가장 최근 " + h + aft(x.hi) + ")" : "");
}
const CXP_CHP_COLS = ["chop_zone", "chop_zone_days", "chop14", "chop_prev", "chop_days_above_618", "chop_days_below_382", "chop_to_low_count", "chop_to_low_latest", "chop_to_high_count", "chop_to_high_latest"];
// CSV 10칸(없으면 빈칸). chop_zone = hi(61.8 위) · lo(38.2 아래) · mid(사이)
function cxpZonChpCsv(x) {
  const out = Array(CXP_CHP_COLS.length).fill(null); if (!cxpChpOk(x)) return out;
  out[0] = x.zone === 1 ? "hi" : x.zone === -1 ? "lo" : "mid"; out[1] = x.run; out[2] = cxpChpR2(x.v); out[3] = cxpChpR2(x.prev);
  out[4] = x.inHi; out[5] = x.inLo; out[6] = x.lo.idx.length; out[7] = cxpChpLast(x, "lo"); out[8] = x.hi.idx.length; out[9] = cxpChpLast(x, "hi");
  return out;
}
function cxpZonChpWhy(x) { return x && !cxpChpOk(x) ? cxpZonChpLine(x).trim() : ""; }
// 2027-01-03 00:10 개발 작업: "zon" 내보내기에 TRIX 18 — 차트 탭 "TRIX 가 0 을 넘은 날 뒤" 칸(trixzone.js)과 같은 셈 trxTable(rows, span) 을 그대로 부른다. 새 계산 없음.
// 지금 값 · 전날 값 · 자리 · 며칠째는 마지막 날과 저장된 기록 전체(osccmp.js 다섯째 칸 TRIX 와 같음), 0 위 · 아래 날 수 · 올라선 / 내려선 날 횟수는 RSI 표의 1년 · 전체(o.zon.span) 기준.
// "가장 최근"(oscLast)에는 넣지 않는다(osccmp.js 다섯째 칸과 같은 뜻). trixzone.js 가 없거나 실패하면 null → 이 줄 · 칸만 빔.
function cxpZonTrxOf(rows, span) {
  if (typeof trxTable !== "function" || !Array.isArray(rows)) return null;
  try { return trxTable(rows, span); } catch (e) { return null; }
}
const cxpTrxZ = z => (z === 1 ? "0 위" : z === -1 ? "0 아래" : "정확히 0");   // trixzone.js 칸 · osccmp.js 표와 같은 말
const cxpTrxR3 = v => (cxpNum(v) ? Number(v.toFixed(3)) + 0 : null);
const cxpTrxS2 = v => (v == null ? "–" : (v < 0 ? "\u2212" : v > 0 ? "+" : "") + Math.abs(v).toFixed(2));   // trixzone.js v2 와 같은 자릿수
const cxpTrxLast = (x, s) => { const a = x[s]; return a && a.last != null ? x.R[a.last].d : null; };
const cxpTrxOk = x => !!(x && x.ok && isFinite(x.v) && isFinite(x.c) && x.zone != null);
// 글 한 줄(셀 수 없으면 까닭). x = trxTable 결과 또는 없음
function cxpZonTrxLine(x) {
  if (!x) return null;
  if (!x.ok) return "   TRIX 셀 수 없음(종가가 있는 저장 일봉 " + x.n + "일, " + x.need + "일부터)";
  if (!cxpTrxOk(x)) return "   TRIX 셀 수 없음(값 없음)";
  const u = cxpTrxLast(x, "up"), d = cxpTrxLast(x, "down"), aft = a => (a.after != null ? ", 뒤 " + cxpOscS(a.after) + "%" : "");
  return "   TRIX 18 " + cxpTrxS2(x.v) + "(" + cxpTrxZ(x.zone) + " " + x.run + "일째" + (x.prev == null ? "" : " · 전날 " + cxpTrxS2(x.prev)) + ")"
    + " · 0 위인 날 " + x.inUp + "일, 0 아래 " + x.inDn + "일"
    + " · 0 위로 올라선 날 " + x.up.idx.length + "번" + (u ? "(가장 최근 " + u + aft(x.up) + ")" : "") + " · 0 아래로 내려선 날 " + x.down.idx.length + "번" + (d ? "(가장 최근 " + d + aft(x.down) + ")" : "");
}
const CXP_TRX_COLS = ["trix_zone", "trix_zone_days", "trix18", "trix_prev", "trix_days_above_0", "trix_days_below_0", "trix_up_cross_count", "trix_up_cross_latest", "trix_down_cross_count", "trix_down_cross_latest"];
// CSV 10칸(없으면 빈칸). trix_zone = plus(0 위) · minus(0 아래) · zero, trix18 · trix_prev 는 소수 셋째 자리
function cxpZonTrxCsv(x) {
  const out = Array(CXP_TRX_COLS.length).fill(null); if (!cxpTrxOk(x)) return out;
  out[0] = x.zone === 1 ? "plus" : x.zone === -1 ? "minus" : "zero"; out[1] = x.run; out[2] = cxpTrxR3(x.v); out[3] = cxpTrxR3(x.prev);
  out[4] = x.inUp; out[5] = x.inDn; out[6] = x.up.idx.length; out[7] = cxpTrxLast(x, "up"); out[8] = x.down.idx.length; out[9] = cxpTrxLast(x, "down");
  return out;
}
function cxpZonTrxWhy(x) { return x && !cxpTrxOk(x) ? cxpZonTrxLine(x).trim() : ""; }
// 2027-01-03 01:31 개발 작업: "zon" 내보내기에 얼티밋 오실레이터(UO 7 · 14 · 28) — 차트 탭 "얼티밋 오실레이터가 70 · 30 을 넘은 날 뒤" 칸(uozone.js)과 같은 셈 uozTable(rows, span) 을 그대로 부른다. 새 계산 없음.
// 지금 값 · 전날 값 · 자리 · 며칠째는 마지막 날과 저장된 기록 전체(osccmp.js 다섯째 칸 UO 와 같음), 70 위 · 30 아래 날 수 · 올라선 / 내려선 날 횟수는 RSI 표의 1년 · 전체(o.zon.span) 기준.
// "가장 최근"(oscLast)에는 넣지 않는다(osccmp.js 다섯째 칸과 같은 뜻). uozone.js 가 없거나 실패하면 null → 이 줄 · 칸만 빔.
function cxpZonUozOf(rows, span) {
  if (typeof uozTable !== "function" || !Array.isArray(rows)) return null;
  try { return uozTable(rows, span); } catch (e) { return null; }
}
const cxpUozZ = z => (z === 1 ? "70 위" : z === -1 ? "30 아래" : "30~70 사이");   // uozone.js 칸(where)과 같은 말
const cxpUozR2 = v => (cxpNum(v) ? Number(v.toFixed(2)) + 0 : null);
const cxpUozLast = (x, s) => { const a = x[s]; return a && a.last != null ? x.R[a.last].d : null; };
const cxpUozOk = x => !!(x && x.ok && isFinite(x.v) && isFinite(x.c) && x.zone != null);
// 글 한 줄(셀 수 없으면 까닭). x = uozTable 결과 또는 없음
function cxpZonUozLine(x) {
  if (!x) return null;
  if (!x.ok) return "   UO 셀 수 없음(고가 · 저가 · 종가가 있는 저장 일봉 " + x.n + "일, " + x.need + "일부터)";
  if (!cxpUozOk(x)) return "   UO 셀 수 없음(값 없음)";
  const u = cxpUozLast(x, "up"), d = cxpUozLast(x, "down"), aft = a => (a.after != null ? ", 뒤 " + cxpOscS(a.after) + "%" : "");
  return "   UO 7·14·28 " + x.v.toFixed(1) + "(" + cxpUozZ(x.zone) + " " + x.run + "일째" + (x.prev == null ? "" : " · 전날 " + x.prev.toFixed(1)) + ")"
    + " · 70 위인 날 " + x.inUp + "일, 30 아래 " + x.inDn + "일"
    + " · 70 위로 올라선 날 " + x.up.idx.length + "번" + (u ? "(가장 최근 " + u + aft(x.up) + ")" : "") + " · 30 아래로 내려선 날 " + x.down.idx.length + "번" + (d ? "(가장 최근 " + d + aft(x.down) + ")" : "");
}
const CXP_UOZ_COLS = ["uo_zone", "uo_zone_days", "uo", "uo_prev", "uo_days_above_70", "uo_days_below_30", "uo_up_cross_count", "uo_up_cross_latest", "uo_down_cross_count", "uo_down_cross_latest"];
// CSV 10칸(없으면 빈칸). uo_zone = hi(70 위) · lo(30 아래) · mid(사이), uo · uo_prev 는 소수 둘째 자리
function cxpZonUozCsv(x) {
  const out = Array(CXP_UOZ_COLS.length).fill(null); if (!cxpUozOk(x)) return out;
  out[0] = x.zone === 1 ? "hi" : x.zone === -1 ? "lo" : "mid"; out[1] = x.run; out[2] = cxpUozR2(x.v); out[3] = cxpUozR2(x.prev);
  out[4] = x.inUp; out[5] = x.inDn; out[6] = x.up.idx.length; out[7] = cxpUozLast(x, "up"); out[8] = x.down.idx.length; out[9] = cxpUozLast(x, "down");
  return out;
}
function cxpZonUozWhy(x) { return x && !cxpUozOk(x) ? cxpZonUozLine(x).trim() : ""; }
function cxpZonLines(rows, o) {
  const m = o.zon, last = cxpLastD(rows), L = [], p0 = v => (v == null ? "–" : Math.round(v) + "%").replace("-", "\u2212");
  L.push(o.scope + " RSI · 볼린저 밴드", rows.length + "종목 · " + o.sort + (last ? " · " + last + " 정규장 종가 기준" : "") + " · 실시간 아님", "");
  rows.forEach((r, i) => {
    L.push((i + 1) + ". " + r.sym + (r.name ? " " + r.name : "") + (r.date && r.date !== last ? " (" + r.date + " 종가)" : ""));
    if (r.rsi != null) L.push("   RSI " + r.rsi.toFixed(1) + "(" + cxpZ(r.zone, m.hi, m.lo) + cxpZonRun(r.zrun) + ")" + (r.wk == null ? "" : " · 주봉 " + r.wk.toFixed(1) + "(" + cxpZ(r.wkZone, m.hi, m.lo) + cxpZonWk(r.wkRun, r.wkWhole) + ")") + " · " + m.hi + " 이상 " + r.nHi + "일, " + m.lo + " 이하 " + r.nLo + "일");
    if (r.bzone != null) {
      L.push("   밴드 위치 " + p0(r.pb) + "(" + cxpB(r.bzone) + cxpZonRun(r.brun) + ")" + (r.bwZone == null ? "" : " · 주봉 " + p0(r.bw) + "(" + cxpB(r.bwZone) + cxpZonWk(r.bwRun, r.bwWhole) + ")") + " · 상단 위 " + r.nUp + "일, 하단 아래 " + r.nDn + "일");
      L.push("   밴드 폭 " + r.w.toFixed(1) + "%(가운데 값 " + r.wMed.toFixed(1) + "%" + (r.wRank == null ? "" : ", 더 좁았던 날 " + p0(r.wRank)) + ")");
    }
    const mf = cxpZonMfcLine(r.mfc); if (mf) L.push(mf);
    const os = cxpZonOscLine(r.osc); if (os) L.push(os);   // 2027-01-02 07:51: 스토캐스틱 · CCI · SAR(osccmp.js 작은 표와 같은 셈)
    const kl = cxpZonKltLine(r.klt); if (kl) L.push(kl);   // 2027-01-02 09:50: 켈트너 채널(keltzone.js 칸과 같은 셈)
    const cf = cxpZonCmfLine(r.cmf); if (cf) L.push(cf);   // 2027-01-02 11:50: 차이킨 자금 흐름 CMF 20(cmfzone.js 칸과 같은 셈)
    const ob = cxpZonObvLine(r.obv); if (ob) L.push(ob);   // 2027-01-02 13:31: 거래량 누적 OBV(obvzone.js 칸과 같은 셈)
    const rc = cxpZonRocLine(r.roc); if (rc) L.push(rc);   // 2027-01-02 14:50: 가격 변화율 ROC 12(roczone.js 칸과 같은 셈)
    const ic = cxpZonIchLine(r.ich); if (ic) L.push(ic);   // 2027-01-02 16:10: 일목 구름(ichzone.js 칸과 같은 셈)
    const hk = cxpZonHakLine(r.hak); if (hk) L.push(hk);   // 2027-01-02 17:31: 하이킨아시 봉(hazone.js 칸과 같은 셈)
    const sp = cxpZonSptLine(r.spt); if (sp) L.push(sp);   // 2027-01-02 18:50: 슈퍼트렌드(sptzone.js 칸과 같은 셈)
    const dc = cxpZonDchLine(r.dch); if (dc) L.push(dc);   // 2027-01-02 20:10: 돈치안 채널(dchzone.js 칸과 같은 셈)
    const vx = cxpZonVtxLine(r.vtx); if (vx) L.push(vx);   // 2027-01-02 21:31: 보텍스 VI+ · VI−(vtxzone.js 칸과 같은 셈)
    const cp = cxpZonChpLine(r.chp); if (cp) L.push(cp);   // 2027-01-02 22:50: 초피니스 지수(chopzone.js 칸과 같은 셈)
    const tx = cxpZonTrxLine(r.trx); if (tx) L.push(tx);   // 2027-01-03 00:10: TRIX 18(trixzone.js 칸과 같은 셈)
    const uo = cxpZonUozLine(r.uoz); if (uo) L.push(uo);   // 2027-01-03 01:31: 얼티밋 오실레이터 UO(uozone.js 칸과 같은 셈)
    const n = cxpZonNote(r, o); if (n) L.push("   * " + n);
  });
  L.push("", "RSI = 14일(Wilder 방식). 밴드 = 20일 평균 ± 표준편차의 2배, 위치는 하단 0% · 상단 100%. 밴드 폭 = (상단 \u2212 하단) ÷ 20일 평균. 날 수와 가운데 값은 " + cxpSpanT(m.span) + " 기준.",
    "주봉은 월~금 한 주의 마지막 종가로 같은 셈을 한 값" + (rows.some(r => r.wkPart || r.bwPart) ? "(마지막 주가 덜 끝나 있으면 주가 끝날 때 바뀔 수 있음)" : "") + ". " + m.hi + " · " + m.lo + ", 20일 · 2배는 널리 쓰는 관습값.",
    "지금 위치를 잰 것일 뿐 신호나 앞으로의 방향 · 확률이 아님. 종목끼리 함께 움직여 서로 독립이 아님.");
  if (rows.some(r => r.mfc)) L.splice(L.length - 1, 0, "MFI = 14일 자금 흐름 지수(대표 가격 (고가 + 저가 + 종가) ÷ 3 × 거래량, 오른 날 흐름 ÷ (오른 날 + 내린 날 흐름) × 100). 더 낮았던 날 = " + cxpSpanT(m.span) + " 가운데 지금보다 MFI 가 낮았던 날의 몫, " + cxpMfcHi() + " · " + cxpMfcLo() + " 은 관습값. \"같은 쪽 · 구간 다름\" = 같은 날 RSI(" + m.hi + " · " + m.lo + ")와 같은 쪽 구간인지 — MFI 와 RSI 는 같은 가격 기록에서 나와 서로 겹치므로 따로 센 근거가 아님.");
  if (rows.some(r => r.osc)) L.splice(L.length - 1, 0, "%K = 스토캐스틱 슬로우 14 · 3 · 3(0~100, 80 · 20 관습값). CCI 20 = 대표 가격이 20일 평균에서 떨어진 정도 ÷ (평균 편차 × 0.015), ±100 관습값. SAR = 파라볼릭 SAR(와일더, 0.02 · 최대 0.2) — 오름은 점이 가격 아래, \"다음\"은 다음 거래일 SAR 이 마지막 종가에서 떨어진 거리(\u2212는 아래). 아룬 25 = 최근 25거래일 안 가장 높은 고가 · 가장 낮은 저가가 얼마나 가까운 날에 나왔는지(위 선 · 아래 선, 0~100). \"가장 최근\" = " + cxpSpanT(m.span) + " 안에서 %K 가 20 · 80, CCI 가 ±100 을 되돌아 넘은 날, SAR 이 뒤집힌 날과 아룬 두 선이 엇갈린 날 가운데 가장 늦은 하나, \"뒤\"는 그날 종가에서 마지막 종가까지 등락(배당 미반영). 이 지표들과 RSI · MFI 는 같은 가격 기록에서 나와 서로 겹치므로 따로 센 근거가 아님.");
  if (rows.some(r => r.klt && r.klt.ok)) L.splice(L.length - 1, 0, "켈트너 = 20일 지수 이동평균(EMA) ± 2 × ATR 10(와일더) — 차트 탭 \"켈트너\" 칸과 같은 셈. 채널 안 자리 = 아래 선 0% · 위 선 100%(밖이면 0% 밑 · 100% 위). 넘은 날 = 전날 종가가 위 선 이하였다가 그날 종가가 위 선 위로 간 날(뚫은 날은 아래 선 반대), 횟수는 " + cxpSpanT(m.span) + " 기준. 20 · 2배 · 10 은 관습값이고 신호가 아님.");
  if (rows.some(r => r.cmf && r.cmf.ok && r.cmf.cmf != null)) L.splice(L.length - 1, 0, "CMF 20 = 차이킨 자금 흐름 — 날마다 자리 값 ((종가 \u2212 저가) \u2212 (고가 \u2212 종가)) ÷ (고가 \u2212 저가)(종가가 고가면 +1, 저가면 \u22121, 고가 = 저가인 날은 0)에 거래량을 곱해 최근 20거래일 합을 거래량 합으로 나눈 값(\u22121 ~ +1) — 차트 탭 \"CMF\" 칸과 같은 셈. 0 위 · 밑 날 수와 넘은 · 내려간 날 횟수는 " + cxpSpanT(m.span) + " 기준, 며칠째는 저장된 기록 전체에서 셈. 밤사이 갭은 반영하지 않음. 20 · 0 은 관습값이고 신호가 아님. CMF 와 MFI 는 둘 다 가격 · 거래량에서 나와 서로 겹침.");
  if (rows.some(r => r.obv && r.obv.ok && r.obv.gap != null)) L.splice(L.length - 1, 0, "OBV = 거래량 누적 — 첫날 0 에서 종가가 전날보다 오른 날은 그날 거래량을 더하고 내린 날은 빼고 같은 날은 그대로 둔 값, 평균선 = 그 20거래일 단순 평균 — 차트 탭 \"OBV\" 칸과 같은 셈. OBV 크기는 어디서부터 셌는지에 따라 달라지므로 평균선과의 거리를 같은 20거래일 평균 거래량으로 나눠 \"날치\"로 적음. 넘은 날 = 전날 OBV 가 평균선 이하였다가 그날 위로 간 날(내려간 날은 반대), 위 · 밑 날 수와 횟수는 " + cxpSpanT(m.span) + " 기준, 며칠째는 저장된 기록 전체에서 셈. \"엇갈림\" = 최근 20거래일 가격과 OBV 가 반대쪽으로 움직였다는 사실일 뿐 예측이 아님. 조금 오른 날과 많이 오른 날을 구분하지 않음. 20 은 관습값. OBV · CMF · MFI 는 같은 가격 · 거래량 기록에서 나와 서로 겹침.");   // 2027-01-02 13:31
  if (rows.some(r => r.roc && r.roc.ok && r.roc.roc != null)) L.splice(L.length - 1, 0, "ROC 12 = 가격 변화율 — 마지막 종가 ÷ 12거래일 전 종가 \u2212 1(%), 차트 탭 \"ROC\" 칸과 같은 셈. 0 위 = 12거래일 전보다 높음. 넘은 날 = 전날 ROC 가 0 이하였다가 그날 0 위로 간 날(내려간 날은 반대), \"뒤\"는 그날 종가에서 마지막 종가까지 등락(배당 미반영). 0 위 · 밑 날 수 · 횟수 · \"지금보다 낮았던 날\" · 범위는 " + cxpSpanT(m.span) + " 기준, 며칠째는 저장된 기록 전체에서 셈. 12 는 관습값이고 신호가 아님. ROC 는 RSI · MACD · 스토캐스틱과 같은 종가 기록에서 나와 서로 겹치며, \"가장 최근\"에는 넣지 않음(0 을 자주 넘나들어 다른 사건을 가림 — 비교 탭 작은 표와 같음).");   // 2027-01-02 14:50
  if (rows.some(r => cxpIchOk(r.ich))) L.splice(L.length - 1, 0, "일목 = 일목균형표 구름 — 전환선 9 · 기준선 26 · 선행스팬 B 52 = 그 기간 (최고가 + 최저가) ÷ 2, 선행스팬 A = (전환선 + 기준선) ÷ 2, 두 선행스팬을 25거래일 밀어 그린 사이가 구름(윗변 = 둘 중 높은 값) — 차트 탭 \"일목\" 칸과 같은 셈. 위 = 종가가 윗변 위, 아래 = 아랫변 밑, 나간 날 = 전날 그쪽이 아니었다가 그날 그쪽이 된 날, \"뒤\"는 그날 종가에서 마지막 종가까지 등락(배당 미반영). 위 · 안 · 아래 날 수와 횟수는 " + cxpSpanT(m.span) + " 기준, 며칠째는 저장된 기록 전체에서 셈. 후행스팬 · 전환선과 기준선의 엇갈림은 세지 않음. 9 · 26 · 52 는 관습값이고 신호가 아님. 일목은 이동평균 · 켈트너 · 신고가와 같은 가격 기록에서 나와 서로 겹치며, \"가장 최근\"에는 넣지 않음(비교 탭 작은 표와 같음).");   // 2027-01-02 16:10
  if (rows.some(r => cxpHakOk(r.hak))) L.splice(L.length - 1, 0, "하이킨아시 = 평균 낸 봉 — HA 종가 = (시가 + 고가 + 저가 + 종가) ÷ 4, HA 시가 = (전날 HA 시가 + 전날 HA 종가) ÷ 2(저장된 첫날은 (시가 + 종가) ÷ 2), HA 종가가 HA 시가보다 높으면 초록 · 낮으면 빨강 — 차트 탭 \"하이킨아시\" 칸과 같은 셈. HA 값은 실제로 거래된 가격이 아님. 꼬리 없는 봉 = 초록인데 HA 저가 = HA 시가(빨강은 HA 고가 = HA 시가). 바뀐 날 = 전날 반대 색이었다가 그날 그 색이 된 날(색 없는 날이 끼면 안 셈), \"뒤\"는 그날 실제 종가에서 마지막 종가까지 등락(배당 미반영). 초록 · 빨강 날 수 · 꼬리 없는 봉 며칠째 · 횟수는 " + cxpSpanT(m.span) + " 기준(저장된 첫날 영향을 줄이려고 처음 10거래일은 안 셈), 색 며칠째는 저장된 기록 전체에서 셈. 하이킨아시는 이동평균 · 캔들 모양 · SAR 과 같은 가격 기록에서 나와 서로 겹치며, \"가장 최근\"에는 넣지 않음(비교 탭 작은 표와 같음). 색이 바뀌었다고 그 뒤 방향이 정해지지는 않음.");   // 2027-01-02 17:31
  if (rows.some(r => cxpSptOk(r.spt))) L.splice(L.length - 1, 0, "슈퍼트렌드 = ATR 10(Wilder 방식) · 배수 3 · 가운데값 (고가 + 저가) ÷ 2 로 만든 선(트레이딩뷰 기본값) — 아래 띠 = 가운데값 \u2212 3 × ATR, 위 띠 = 가운데값 + 3 × ATR 을 전날 띠와 이어 받고, 위쪽이던 날 종가가 전날 아래 띠 밑이면 아래쪽, 아래쪽이던 날 종가가 전날 위 띠 위면 위쪽으로 뒤집힘. 선 = 위쪽이면 아래 띠(종가 밑), 아래쪽이면 위 띠(종가 위) — 차트 탭 \"슈퍼트렌드\" 칸과 같은 셈. \"선에서 %\" = 마지막 종가 ÷ 선 \u2212 1, \"ATR 의 N배\" = (종가 \u2212 선) ÷ ATR 10. \"뒤\"는 뒤집힌 날 종가에서 마지막 종가까지 등락(배당 미반영). 위쪽 · 아래쪽 날 수와 횟수는 " + cxpSpanT(m.span) + " 기준(ATR 이 처음 나온 뒤 20거래일은 안 셈), 며칠째는 저장된 기록 전체에서 셈. 10 · 3 은 관습값이고 손절선 · 신호가 아님. 슈퍼트렌드는 ATR · 켈트너 · SAR · 이동평균과 같은 가격 기록에서 나와 서로 겹치며, \"가장 최근\"에는 넣지 않음(비교 탭 작은 표와 같음). 선이 뒤집혔다고 그 뒤 방향이 정해지지는 않음.");   // 2027-01-02 18:50
  if (rows.some(r => cxpDchOk(r.dch))) L.splice(L.length - 1, 0, "돈치안 20 = 돈치안 채널(트레이딩뷰 기본 길이 20) — 위 선 = 그날을 넣은 최근 20거래일 가장 높은 고가, 아래 선 = 가장 낮은 저가, 가운데 = 둘의 평균 — 차트 탭 \"돈치안\" 칸과 같은 셈. 채널 안 자리 = (종가 \u2212 아래 선) ÷ (위 선 \u2212 아래 선)(아래 0% · 위 100%), 폭 = (위 선 \u2212 아래 선) ÷ 가운데. 나감 = 그날 종가가 전날 위 선 위(또는 아래 선 밑), 뚫은 날 = 그렇게 나간 첫날, \"뒤\"는 그날 종가에서 마지막 종가까지 등락(배당 미반영). 나가 있던 날 수와 뚫은 날 횟수는 " + cxpSpanT(m.span) + " 기준, 며칠째는 저장된 기록 전체에서 셈. 20 은 관습값이고 신호가 아님. 돈치안은 신고가 · 켈트너 · 볼린저 밴드와 같은 가격 기록에서 나와 서로 겹치며, \"가장 최근\"에는 넣지 않음(비교 탭 작은 표와 같음).");   // 2027-01-02 20:10
  if (rows.some(r => cxpVtxOk(r.vtx))) L.splice(L.length - 1, 0, "보텍스 14 = 보텍스 지표(트레이딩뷰 기본 길이 14) — 날마다 VM+ = |고가 \u2212 전날 저가|, VM\u2212 = |저가 \u2212 전날 고가|, 진짜 범위 TR = 고가 \u2212 저가 · |고가 \u2212 전날 종가| · |저가 \u2212 전날 종가| 가운데 가장 큰 값, VI+ = 최근 14거래일 VM+ 합 ÷ TR 합, VI\u2212 = VM\u2212 합 ÷ TR 합 — 차트 탭 \"보텍스\" 칸과 같은 셈. 차이 = VI+ \u2212 VI\u2212. 올라선 날 = 그날 그 선이 다른 선보다 크고 전날은 크지 않았던 날, \"뒤\"는 그날 종가에서 마지막 종가까지 등락(배당 미반영). 위인 날 수와 올라선 날 횟수는 " + cxpSpanT(m.span) + " 기준, 며칠째는 저장된 기록 전체에서 셈. 14 는 관습값이고 신호가 아님. 보텍스는 ADX(+DI · \u2212DI) · 아룬과 같은 가격 기록에서 나와 서로 겹치며, \"가장 최근\"에는 넣지 않음(비교 탭 작은 표와 같음). 선이 엇갈렸다고 그 뒤 방향이 정해지지는 않음.");   // 2027-01-02 21:31
  if (rows.some(r => cxpChpOk(r.chp))) L.splice(L.length - 1, 0, "초피니스 14 = 초피니스 지수(Choppiness, 트레이딩뷰 기본 길이 14 · 선 61.8 · 38.2) — 진짜 범위 TR = 고가 \u2212 저가 · |고가 \u2212 전날 종가| · |저가 \u2212 전날 종가| 가운데 가장 큰 값, CHOP = 100 × log10(최근 14거래일 TR 합 ÷ (14거래일 가장 높은 고가 \u2212 가장 낮은 저가)) ÷ log10(14)(0~100) — 차트 탭 \"초피니스\" 칸과 같은 셈. 61.8 위 = 좁은 범위에서 오락가락한 쪽, 38.2 아래 = 한쪽으로 길게 움직인 쪽 — 어느 쪽으로 움직였는지(오름 · 내림)는 말하지 않음. 내려간 날 · 올라간 날 = 그날 그 선을 넘고 전날은 그쪽이 아니었던 날, \"뒤\"는 그날 종가에서 마지막 종가까지 등락(배당 미반영). 자리별 날 수와 넘은 날 횟수는 " + cxpSpanT(m.span) + " 기준, 며칠째는 저장된 기록 전체에서 셈. 14 · 61.8 · 38.2 는 관습값이고 신호가 아님. 초피니스는 ADX · 볼린저 밴드 폭 · ATR 과 같은 가격 기록에서 나와 서로 겹치며, \"가장 최근\"에는 넣지 않음(비교 탭 작은 표와 같음).");   // 2027-01-02 22:50
  if (rows.some(r => cxpTrxOk(r.trx))) L.splice(L.length - 1, 0, "TRIX 18 = 트레이딩뷰 기본 길이 18 — 로그 종가를 18일 지수 이동평균(EMA, 첫 값 = 앞 18개 단순 평균)으로 세 번 거듭 고르게 한 선의 하루 변화 × 10000(대략 하루 0.01% 단위 기울기) — 차트 탭 \"TRIX\" 칸과 같은 셈. 0 위 = 고르게 한 선이 오르는 중, 0 아래 = 내리는 중. 올라선 날 = 그날 0 위이고 전날 0 이하였던 날(내려선 날은 반대), \"뒤\"는 그날 종가에서 마지막 종가까지 등락(배당 미반영). 0 위 · 아래 날 수와 횟수는 " + cxpSpanT(m.span) + " 기준, 며칠째는 저장된 기록 전체에서 셈. 기록 맨 앞은 EMA 시작점 때문에 트레이딩뷰 값과 조금 다를 수 있음. 18 · 0 은 관습값이고 신호가 아님. TRIX 는 MACD · ROC · 이동평균과 같은 종가 기록에서 나와 서로 겹치며, \"가장 최근\"에는 넣지 않음(비교 탭 작은 표와 같음).");   // 2027-01-03 00:10
  if (rows.some(r => cxpUozOk(r.uoz))) L.splice(L.length - 1, 0, "UO 7·14·28 = 얼티밋 오실레이터(트레이딩뷰 기본 7 · 14 · 28) — BP = 종가 \u2212 min(저가, 전날 종가), TR = max(고가, 전날 종가) \u2212 min(저가, 전날 종가), 7 · 14 · 28거래일 창마다 BP 합 ÷ TR 합을 4 : 2 : 1 로 섞어 100 을 곱한 값(0~100) — 차트 탭 \"UO\" 칸과 같은 셈. 70 위 = 최근 종가가 그날 범위의 위쪽에서 끝난 날이 많았던 쪽, 30 아래 = 아래쪽. 올라선 날 = 그날 70 위이고 전날 70 이하였던 날, 내려선 날 = 그날 30 아래이고 전날 30 이상이었던 날, \"뒤\"는 그날 종가에서 마지막 종가까지 등락(배당 미반영). 날 수와 횟수는 " + cxpSpanT(m.span) + " 기준, 며칠째는 저장된 기록 전체에서 셈. 70 · 30 은 관습값이고 신호가 아니며 다이버전스 규칙은 세지 않음. UO 는 RSI · 스토캐스틱 · CCI · MFI 와 같은 고가 · 저가 · 종가 기록에서 나와 서로 겹치며, \"가장 최근\"에는 넣지 않음(비교 탭 작은 표와 같음).");   // 2027-01-03 01:31
  if (rows.some(r => r.osc && r.osc.lastAll)) L.splice(L.length - 1, 0, "\"켈트너 · CMF · OBV 까지 보면 가장 최근\" = 위 \"가장 최근\"에 켈트너 위 선 넘은 날 · 아래 선 뚫은 날, CMF 가 0 을 넘나든 날과 OBV 가 20일 평균선을 넘나든 날까지 견줘 가장 늦은 하나(비교 탭 작은 표의 \"가장 최근\"과 같음, 같은 날이면 %K → CCI → SAR → 아룬 → 켈트너 → CMF → OBV 차례). 위와 같은 사건이면 글에는 적지 않고, CSV latest_any_* 에는 늘 적음. latest_cross_* 는 전과 같이 %K · CCI · SAR · 아룬만.");   // 2027-01-02 12:10
  return L;
}
// ── "다음 종가가 얼마면 지표가 바뀌나" 표 (2026-12-25 12:14 회차에 더함) ──
// 새 계산 없음 — flipcmp.js flcRow · flcWeekRow 의 줄을 옮겨 적고 반올림만 한다(글: 화면과 같은 자릿수, CSV: 소수 둘째 자리).
// o.flp = {wk 주봉인지, view "near" | 고른 경계의 k, title 경계 이름, end 셈하는 주의 마지막 거래일, left 남은 거래일 수, live 안 끝난 주인지, old 오래된 종가 안내 글, min 날 수를 세는 데 필요한 등락 수, need 셈하는 데 필요한 일봉 · 주봉 수}
// "가장 가까운 것"의 글은 화면과 같은 위 · 아래 하나씩, CSV 는 종목 × 경계마다 한 줄로 전부(nearest 칸이 화면에 보이는 것).
const cxpFlpUsd = v => (cxpNum(v) ? "$" + v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "–");
const cxpFlpPct = v => (Math.abs(v) < 0.05 ? "0.0%" : cxpPct(v, 1));
const cxpFlpNow = e => e.now || (e.k === "yhi" ? "1년 최고 종가 아래" : e.k === "ylo" ? "1년 최저 종가 위" : "");
const cxpFlpIf = e => (e.kind === "keep" ? (e.rise ? "넘지 못하면" : "밑돌지 않으면") : e.rise ? "넘으면" : "밑돌면");
function cxpFlpNote(r, o) {
  const f = o.flp, u = f.wk ? "끝난 주 " + r.n + "개" : "저장 일봉 " + r.n + "일"; if (!r.ok) return "표본 부족(" + u + ", " + f.need + (f.wk ? "개" : "일") + "부터 셈)";
  const a = [], one = f.view === "near" ? null : r.K.find(e => e.k === f.view);
  if (f.view !== "near") { if (!one) a.push(f.title + ": " + (r.far.includes(f.title) ? (f.wk ? "한 주" : "하루") + " 만에는 닿을 수 없음" : "모자람(" + u + ")")); }
  else { if (r.miss.length) a.push("모자라 뺀 지표: " + r.miss.join(" · ") + "(" + u + ")"); if (r.far.length) a.push((f.wk ? "한 주" : "하루") + " 만에는 닿을 수 없음: " + r.far.join(" · ")); }
  return a.join(" / ");
}
function cxpFlpCsv(rows, o) {
  const f = o.flp, out = [["ticker", "name", "type", "basis", "price_date", "close"].concat(f.wk ? ["week_last_trading_day", "trading_days_left"] : [], ["edge", f.live ? "state_if_unchanged" : "state_now", "edge_price", "move_pct", "condition", "state_after", "changes_even_if_unchanged"], f.wk ? ["differs_from_prev_week"] : [], ["nearest", f.wk ? "bigger_moves_weeks" : "bigger_moves_days", f.wk ? "weeks_counted" : "days_counted", "note"])];
  rows.forEach(r => {
    const head = [r.sym, r.name || null, r.etf ? "ETF" : "주식", f.wk ? "주봉" : "일봉", r.date, cxpR2(r.last)].concat(f.wk ? [r.ok ? r.end : null, r.ok ? r.left : null] : []), note = cxpFlpNote(r, o) || null;
    const K = r.ok ? r.K.filter(e => f.view === "near" || e.k === f.view) : [];
    if (!K.length) { out.push(head.concat(Array(out[0].length - head.length - 1).fill(null), [note])); return; }
    K.forEach(e => { const few = e.often.n < f.min; out.push(head.concat([e.name, cxpFlpNow(e), cxpR2(e.x), cxpR2(e.p), cxpFlpIf(e), e.word, e.kind === "keep" ? "Y" : "N"], f.wk ? [r.chg.includes(e) ? "Y" : "N"] : [], [e === r.up ? "위로" : e === r.dn ? "아래로" : null, few ? null : e.often.k, e.often.n, [note, few ? (f.wk ? "센 주가" : "센 날이") + " 모자라 표본 부족" : ""].filter(Boolean).join(" / ") || null])); });
  });
  return out;
}
function cxpFlpLines(rows, o) {
  const f = o.flp, u = f.wk ? "주" : "일", last = cxpLastD(rows.filter(r => r.ok)), L = [], word = f.wk ? "그 주 마지막 종가" : "다음 거래일 종가";
  const often = e => (e.often.n < f.min ? "표본 부족" : "더 움직인 " + (f.wk ? "주 " : "날 ") + e.often.n + u + " 중 " + e.often.k + u);
  L.push(o.scope + " " + (f.wk ? "한 주 마지막 종가가" : "다음 종가가") + " 얼마면 지표가 바뀌나 — " + f.title, rows.length + "종목 · " + (f.wk ? "주봉" : "일봉") + " · " + o.sort + (last ? " · " + last + " 정규장 종가 기준" : "") + " · 실시간 아님");
  if (f.wk && f.end) L.push(f.end + "에 끝나는 주" + (f.live ? "(남은 " + f.left + "거래일, 아직 안 끝난 주)" : "") + "의 마지막 종가로 봄");
  if (f.old) L.push("* " + f.old);
  L.push("");
  rows.forEach((r, i) => {
    L.push((i + 1) + ". " + r.sym + (r.name ? " " + r.name : "") + (r.last == null ? "" : " — " + cxpFlpUsd(r.last)) + (r.ok && r.date !== last ? " (" + r.date + " 종가)" : ""));
    if (r.ok && f.view === "near") {
      [["아래로", r.dn], ["위로", r.up]].forEach(([t, e]) => L.push("   " + t + " " + (e ? cxpFlpUsd(e.x) + "(" + cxpFlpPct(e.p) + ") → " + e.word + " · " + often(e) : "없음")));
      if (r.keep.length) L.push("   그대로(0%)여도 바뀜: " + r.keep.map(e => e.word).join(" · "));
      if (f.wk && r.chg.length) L.push("   이대로 끝나면 앞 주와 달라짐: " + r.chg.map(e => e.now).join(" · "));
    } else if (r.ok) {
      const e = r.K.find(k => k.k === f.view);
      if (e) L.push("   " + (f.live ? "이대로면 " : "지금 ") + cxpFlpNow(e) + (f.wk && r.chg.includes(e) ? "(앞 주와 달라짐)" : "") + " · 경계 " + cxpFlpUsd(e.x) + "(" + cxpFlpPct(e.p) + ")", "   " + (e.kind === "keep" ? "그대로여도 바뀜 — " : "") + cxpFlpIf(e) + " " + e.word + " · " + often(e));
    }
    const n = cxpFlpNote(r, o); if (n) L.push("   * " + n);
  });
  L.push("", "경계 = " + word + "가 그 값을 넘거나 밑돌면 지표의 상태가 바뀌는 가격. 괄호는 마지막 종가에서의 거리. 예측이 아니라 거꾸로 셈한 산수이고, 목표가가 아님.",
    f.wk ? "더 움직인 주 = 지난 52주에서 " + (f.live ? "남은 거래일이 같은 구간에" : "한 주에") + " 같은 방향으로 이보다 더 움직인 주(지난 기록일 뿐 확률이 아님). 주봉은 월~금 한 주의 마지막 종가." : "더 움직인 날 = 최근 252거래일에서 하루에 같은 방향으로 이보다 더 움직인 날(지난 기록일 뿐 확률이 아님).");
  if (f.live) L.push("안 끝난 주라 주봉 상태는 아직 정해지지 않음. \"이대로\"는 마지막 종가 그대로 그 주가 끝난다고 본 것.");
  return L;
}
// ── "고점에서 떨어지면 팔았다면" 표 (2026-12-25 18:40 회차에 더함) ──
// 새 계산 없음 — trailcmp.js 가 화면에 그린 줄(trailview.js trlCalc · trlNow · trlMine · trlWide 결과)을 옮겨 적고 반올림만 한다(글: 화면과 같은 자릿수, CSV: 소수 둘째 자리).
// o.trl = {view "past" | "now" | "mine", w 폭 %, h 기간 거래일, hn 기간 이름, live 지금 가격으로 보는지, warn 화면의 노란 글}
// rows: past {sym, date, T}, now · mine {sym, date 마지막 저장일, few 모자란 거래일 수 | null, top, topD, line, v(trailcmp.js seen 결과), x 하루 폭 배수, own {d 처음 산 날, g 평균 단가와 %, hit} | null}
const cxpTrlBasis = v => (v.live ? (v.hogi ? "실시간 참고 호가" : "15분 늦은 체결가") : "종가");
const cxpTrlNote = r => (r.T ? (r.T.ok ? (r.T.apart.ci ? "" : "표본 부족(겹치지 않는 기간 " + r.T.apart.n + "번)") : "표본 부족(저장 일봉 " + r.T.len + "거래일)") : r.few != null ? "저장된 날이 모자람(" + r.few + "거래일)" : r.v.bad ? (r.v.tag === "종가" ? "지금 가격이 없어 종가로 셈" : "분할 확인 필요, 종가로 셈") : "");
const cxpTrlUsd = v => (cxpNum(v) ? cxpR2(v * (1 + 1e-12)) : null);   // 13.815 처럼 딱 반인 값이 글(13.82)과 표(13.81)에서 갈리지 않게
function cxpTrlCsv(rows, o) {
  const f = o.trl, type = r => (r.etf ? "ETF" : "주식"), head = r => [r.sym, r.name || null, type(r), f.w], pc = (a, n) => cxpR2(a / n * 100);
  if (f.view === "past") {
    const out = [["ticker", "name", "type", "drop_pct", "hold_trading_days", "from", "last_buy_date", "to", "buy_days", "rule_median_pct", "rule_worst_pct", "hold_median_pct", "hold_worst_pct", "sold_days_pct", "median_days_to_sell", "avoided_pct", "missed_pct", "non_overlapping_n", "note"]];
    rows.forEach(r => { const T = r.T, a = head(r).concat([f.h]); out.push(T.ok ? a.concat([T.from, T.buyTo, T.last, T.n, cxpR2(T.rule.med), cxpR2(T.rule.low), cxpR2(T.hold.med), cxpR2(T.hold.low), pc(T.sold, T.n), T.sold ? cxpR2(T.days) : null, pc(T.less, T.n), pc(T.miss, T.n), T.apart.n, cxpTrlNote(r) || null]) : a.concat(Array(13).fill(null), [cxpTrlNote(r)])); });
    return out;
  }
  const own = f.view === "mine", out = [["ticker", "name", "type", "drop_pct"].concat(own ? ["held_since"] : ["peak_window_trading_days"], ["peak_date", "peak_close", "trigger_price"], own ? ["trigger_vs_my_avg_pct"] : [], ["price", "price_basis", "price_date", "price_time_kst", "from_peak_pct", "to_trigger_pct", "already_below", "drop_in_daily_ranges", "trigger_if_closes_here"], own ? ["first_hit_date", "first_hit_price"] : [], ["note"])];
  rows.forEach(r => {
    const a = head(r).concat([own ? r.own.d : f.h]); if (r.few != null) { out.push(a.concat(Array(out[0].length - a.length - 1).fill(null), [cxpTrlNote(r)])); return; }
    const v = r.v; out.push(a.concat([r.topD, cxpTrlUsd(r.top), cxpTrlUsd(r.line)], own ? [cxpR2(r.own.g)] : [], [cxpTrlUsd(v.px), cxpTrlBasis(v), v.live ? null : r.date, v.live ? cxpKst(v.at) : null, cxpR2(v.gap), v.under ? null : cxpR2(v.room), v.under ? "Y" : "N", cxpR2(r.x), cxpTrlUsd(v.next)], own ? [r.own.hit ? r.own.hit.d : null, r.own.hit ? cxpTrlUsd(r.own.hit.px) : null] : [], [cxpTrlNote(r) || null]));
  });
  return out;
}
function cxpTrlLines(rows, o) {
  const f = o.trl, L = [], DN = "\u2212" + f.w + "%", per = (a, n) => Math.round(a / n * 100) + "%", past = f.view === "past", own = f.view === "mine", last = rows.map(r => r.date).filter(Boolean).sort().pop() || "", live = rows.some(r => r.v && r.v.live);
  L.push(o.scope + " 고점에서 " + f.w + "% 떨어지면 팔았다면 — " + (past ? "지난 기록, 산 뒤 " + f.hn + "(" + f.h + "거래일)" : own ? "내가 산 날부터의 고점" : "최근 " + f.h + "거래일 고점"),
    rows.length + "종목 · " + o.sort + (last ? " · 저장 종가 " + last + "까지" : "") + (live ? " · 지금 가격은 마감 전 값(줄마다 시각을 적음)" : " · 정규장 종가 기준 · 실시간 아님"));
  if (own) L.push("내가 적은 산 기록에서 나온 값(처음 산 날 · 평균 단가와의 거리)이 들어 있음");
  if (f.warn) L.push("* " + f.warn.replace("(위 셈에서 뺌)", "").replace("은 위 셈에서 뺐습니다", "이 섞여 있습니다"));
  L.push("");
  rows.forEach((r, i) => {
    L.push((i + 1) + ". " + r.sym + (r.name ? " " + r.name : "") + (r.date && r.date !== last ? " (" + r.date + " 종가까지)" : "")); const T = r.T, v = r.v, n = cxpTrlNote(r);
    if (past && T.ok) L.push("   팔았다면 " + cxpFlpPct(T.rule.med) + "(최악 " + cxpFlpPct(T.rule.low) + ") · 그대로 " + cxpFlpPct(T.hold.med) + "(최악 " + cxpFlpPct(T.hold.low) + ")",
      "   산 날 " + T.n + "일(" + T.from + "부터) 중 팔린 날 " + per(T.sold, T.n) + (T.sold ? "(걸린 거래일 " + +T.days.toFixed(1) + "일)" : "") + " · 피함 " + per(T.less, T.n) + " · 놓침 " + per(T.miss, T.n));
    else if (!past && r.few == null) {
      L.push("   " + (own ? r.own.d + "부터, 산 뒤 고점 " : "최근 고점 ") + cxpFlpUsd(r.top) + "(" + r.topD + ") → " + DN + " 가격 " + cxpFlpUsd(r.line) + (own ? "(평균 단가와 " + cxpFlpPct(r.own.g) + ")" : "") + (cxpNum(r.x) ? " · 폭은 하루 폭의 " + r.x.toFixed(1) + "배" : ""),
        "   " + (v.live ? "지금 " + cxpFlpUsd(v.px) + "(" + cxpKst(v.at) + " 한국시간 " + cxpTrlBasis(v) + ")" : "종가 " + cxpFlpUsd(v.px)) + " · 고점에서 " + cxpFlpPct(v.gap) + " · " + (v.under ? "이미 그 가격 아래" : "그 가격까지 " + cxpFlpPct(v.room)));
      if (v.next) L.push("   고점보다 위라, 이대로 마감하면 " + DN + " 가격은 " + cxpFlpUsd(v.next));
      if (own) L.push("   이 규칙에 처음 닿은 날 " + (r.own.hit ? r.own.hit.d + "(" + cxpFlpUsd(r.own.hit.px) + ")" : "없음"));
    }
    if (n) L.push("   * " + n);
  });
  if (past) L.push("", "저장된 날마다 그날 종가에 샀다고 놓고, 전날까지의 가장 높은 종가에서 " + f.w + "% 아래에 닿으면 판 것으로 셈함(시가가 이미 그 아래면 시가에, 판 뒤에는 현금). 큰 숫자는 가운데 값, 최악은 가장 나빴던 산 날. 피함 = 기간 끝이 판 가격보다 낮았던 날, 놓침 = 더 높았던 날(모두 산 날 전체 가운데).",
    "산 날끼리 기간이 겹치고 종목끼리도 함께 움직여 서로 독립이 아님. 수수료 · 세금 · 환율은 넣지 않음. 이 표로 종목이나 폭을 고를 수는 없음.");
  else L.push("", (own ? "산 뒤 고점 = 지금 들고 있는 것을 처음 산 날부터의 가장 높은 종가. 평균 단가와의 거리에 수수료 · 환전 비용은 넣지 않음." : "최근 고점 = 저장된 최근 " + f.h + "거래일의 가장 높은 종가이며, 내가 산 날부터의 고점이 아님.") + " 하루 폭의 배수 = " + f.w + "% ÷ 요즘 하루 폭(ATR 14 ÷ 마지막 종가), 작을수록 평소 움직임만으로도 닿기 쉬움(좋고 나쁨이 아님).",
    "이 가격은 목표가도 손절 권유도 아님." + (live ? " 지금 가격 출처: Stock Relay 커넥터의 Alpaca." : ""));
  return L;
}
// ── "실적 발표 때 움직임" · "그날부터 거래된 평균 가격" · "같은 날 함께 내린 정도" 표 (2026-12-25 23:17 회차에 더함) ──
// 새 계산 없음 — earncmp.js(emcRow · emcFlow) · avgcmp.js(avxRow) · togcmp.js(tgdCalc)가 화면에 그린 줄을 옮겨 적고 반올림만 한다(글: 화면과 같은 자릿수, CSV: 소수 둘째 자리).
// o.emv = {view "day" | "flow", n 앞뒤 거래일, net QQQ 를 뺐는지, recent 최근 발표만 보는지, none 표에 없는 종목, at 발표일을 확인한 시각}. rows: day = emcRow, flow = emcFlow 결과 + date 마지막 저장일
const cxpEmvNote = r => [!r.n ? "저장된 일봉 기간 안에 견줄 발표 없음" : r.n < 10 ? "표본 부족(발표 " + r.n + "번)" : "", r.wait ? "발표 " + r.wait + " 은 뒤 첫 종가가 없어 뺌" : ""].filter(Boolean).join(" / ");
function cxpEmvCsv(rows, o) {
  const f = o.emv, head = r => [r.sym, r.name || null, r.etf ? "ETF" : "주식"];
  if (f.view === "day") {
    const out = [["ticker", "name", "type", "events", "up_events", "down_events", "median_abs_move_pct", "usual_abs_move_pct", "times_usual", "last_event_date", "last_move_pct", "largest_event_date", "largest_move_pct", "note"]];
    rows.forEach(r => out.push(head(r).concat([r.n], r.n ? [r.up, r.down, cxpR2(r.med), cxpR2(r.usual), cxpR2(r.times), r.last.d, cxpR2(r.last.move), r.top.d, cxpR2(r.top.move)] : Array(9).fill(null), [cxpEmvNote(r) || null])));
    return out;
  }
  const K = [["pre", "before"], ["move", "first_day"], ["post", "after"]], out = [["ticker", "name", "type", "window_trading_days", "minus_qqq", "events"].concat(...K.map(k => [k[1] + "_median_pct", k[1] + "_up", k[1] + "_n"]), ["last_event_date", "last_before_pct", "last_first_day_pct", "last_after_pct", "last_after_so_far_pct", "last_after_so_far_days", "note"])];
  rows.forEach(r => { const l = r.last; out.push(head(r).concat([f.n, f.net ? "Y" : "N", r.n], ...K.map(k => (r.n ? [cxpR2(r.V[k[0]].v), r.V[k[0]].up, r.V[k[0]].m] : [null, null, null])), l ? [l.d, cxpR2(l.pre), cxpR2(l.move), cxpR2(l.post), cxpR2(l.so), l.post == null ? l.days : null] : Array(6).fill(null), [cxpEmvNote(r) || null])); });
  return out;
}
function cxpEmvLines(rows, o) {
  const f = o.emv, L = [], flow = f.view === "flow", last = rows.map(r => r.date).filter(Boolean).sort().pop() || "", up = f.net ? "앞섬 " : "오름 ";
  L.push(o.scope + " 실적 발표 때 움직임 — " + (flow ? "발표 앞뒤 " + f.n + "거래일, " + (f.recent ? "가장 최근 발표" : "지난 발표들의 가운데 값") + (f.net ? ", QQQ 를 뺀 값" : "") : "발표 직후 하루"), rows.length + "종목 · " + o.sort + (last ? " · 저장 종가 " + last + "까지" : "") + " · 정규장 종가 기준 · 실시간 아님", "");
  rows.forEach((r, i) => {
    L.push((i + 1) + ". " + r.sym + (r.name ? " " + r.name : "") + (r.n ? (flow && f.recent ? " (" + r.last.d + " 발표)" : " (발표 " + r.n + "번)") : "") + (r.date && r.date !== last ? " (" + r.date + " 종가까지)" : ""));
    if (!r.n) { L.push("   " + cxpEmvNote(r)); return; }
    if (!flow) L.push("   보통 ±" + r.med.toFixed(1) + "%" + (r.times == null ? " · 평소와 견줄 표본 부족" : " · 평소 하루(±" + r.usual.toFixed(1) + "%)의 " + r.times.toFixed(1) + "배") + " · 오름 " + r.up + " · 내림 " + r.down, "   최근 " + cxpPct(r.last.move, 1) + "(" + r.last.d + ") · 가장 큰 움직임 " + cxpPct(r.top.move, 1) + "(" + r.top.d + ")");
    else {
      const l = r.last, one = k => (f.recent ? (k === "post" && l.post == null ? (l.days ? cxpPct(l.so, 1) + "(아직 " + l.days + "일치)" : "아직 없음") : l[k] == null ? "–(일봉 모자람)" : cxpPct(l[k], 1)) : r.V[k].m ? cxpPct(r.V[k].v, 1) + "(" + up + r.V[k].up + "/" + r.V[k].m + ")" : "–(일봉 모자람)");
      L.push("   앞 " + f.n + "일 " + one("pre") + " · 직후 하루 " + one("move") + " · 뒤 " + f.n + "일 " + one("post"));
    }
    if (r.wait) L.push("   * 발표 " + r.wait + " 은 발표 뒤 첫 종가가 아직 없어 뺌");
  });
  L.push("");
  if (f.none.length) L.push("표에 없는 종목(ETF 이거나 발표일을 아직 모으지 않음): " + f.none.join("·"));
  if (!flow) L.push("움직임 = 발표 직전 정규장 종가에서 발표 뒤 첫 정규장 종가까지. 보통 = 오름 · 내림 구분 없는 크기의 가운데 값, 평소 = 최근 1년에서 발표 직후 날을 뺀 하루 등락 크기의 가운데 값.");
  else L.push("앞 = " + f.n + "거래일 전 종가에서 발표 직전 종가까지, 직후 하루 = 발표 직전 종가에서 발표 뒤 첫 종가까지, 뒤 = 그 첫 종가에서 " + f.n + "거래일 뒤 종가까지." + (f.net ? " QQQ 를 뺀 값은 같은 두 날짜의 등락률 차이." : ""));
  if (flow && f.recent) L.push("발표 한 번의 기록이라 버릇이라고 말할 수 없음."); else if (rows.some(r => r.n && r.n < 10)) L.push("종목마다 발표가 10번이 안 되면 표본 부족이라 버릇이라고 말할 수 없음.");
  L.push("발표일: SEC 8-K 접수 시각(" + (f.at || "시각 미확인") + " 한국시간 확인), 날짜는 미국 동부.");
  return L;
}
// o.avx = {view "gap" | "avg" | "run", kinds [[열쇠, 이름]], age 거래일(이보다 짧으면 "N일치뿐"), warn 화면의 노란 글}. rows: avxRow + date + why{시작 날: 비어 있는 까닭}
function cxpAvxCsv(rows, o) {
  const f = o.avx, out = [["ticker", "name", "type", "close_date", "close", "start_kind", "start_date", "trading_days", "avg_price", "close_vs_avg_pct", "side", "days_on_side", "note"]];
  rows.forEach(r => f.kinds.forEach(([k, n]) => { const x = r.c[k], note = !x ? (r.ok ? r.why[k] : "저장 일봉이 모자람") : [x.n < f.age ? x.n + "일치뿐" : "", k === "earn" && r.wait ? "새 발표 " + r.wait + " 은 아직 반영 안 됨" : ""].filter(Boolean).join(" / ");
    out.push([r.sym, r.name || null, r.etf ? "ETF" : "주식", r.date || null, cxpR2(r.last), n].concat(x ? [x.d, x.n, cxpR2(x.avg), cxpR2(x.gap), x.side > 0 ? "위" : x.side < 0 ? "아래" : "같음", x.side ? x.run : null] : Array(6).fill(null), [note || null])); }));
  return out;
}
function cxpAvxLines(rows, o) {
  const f = o.avx, L = [], last = rows.map(r => r.date).filter(Boolean).sort().pop() || "", vn = { gap: "종가까지 거리", avg: "평균 가격", run: "며칠째" }[f.view];
  L.push(o.scope + " 그날부터 거래된 평균 가격(앵커드 VWAP) — " + vn, rows.length + "종목 · " + o.sort + (last ? " · 저장 종가 " + last + " 기준" : "") + " · 실시간 아님"); if (f.warn) L.push("* " + f.warn); L.push("");
  rows.forEach((r, i) => {
    L.push((i + 1) + ". " + r.sym + (r.name ? " " + r.name : "") + (r.last == null ? "" : " — 종가 " + cxpFlpUsd(r.last)) + (r.date && r.date !== last ? " (" + r.date + ")" : "")); if (!r.ok) { L.push("   저장 일봉이 모자람"); return; }
    f.kinds.forEach(([k, n]) => { const x = r.c[k]; L.push("   " + n + (x ? "(" + x.d + ") " + (f.view === "gap" ? cxpPct(x.gap, 1) : f.view === "avg" ? cxpFlpUsd(x.avg) : x.side ? (x.side > 0 ? "위 " : "아래 ") + x.run + "일째" : "같음") + (x.n < f.age ? " · " + x.n + "일치뿐" : "") : " – (" + r.why[k] + ")")); });
  });
  L.push("", "그날부터 마지막 저장 일봉까지 거래된 가격을 거래량으로 가중한 평균. " + (f.view === "gap" ? "거리 = 마지막 종가가 그 평균보다 몇 % 위(+) · 아래(\u2212)인지. " : f.view === "run" ? "며칠째 = 종가가 그날까지의 평균보다 위 · 아래에서 이어진 거래일 수. " : "") + "괄호 안 날짜는 셈을 시작한 날. 1년 = 지난 252거래일(저장된 기간이 더 짧으면 그만큼). 하루 (고가 + 저가 + 종가) ÷ 3 으로 셈한 어림.",
    "이 가격 가까이에서 주가가 멈추는지는 지난 기록으로 확인했고, 차이가 있다고 말할 수 없었음(2026-12-25 셈). 지금 들고 있는 사람들의 평균 단가가 아님.");
  return L;
}
// o.tgd = {C tgdCalc 결과, no 나머지 가운데 "거의 모두"의 개수, few 표본 부족 기준}. rows: C.rows 의 {sym, k, dn, up, med} + fell(모든 날 중 내린 비율) + date
const cxpTgdNote = (r, f) => (r.k < f.few ? "표본 부족(" + r.k + "일)" : "");
function cxpTgdCsv(rows, o) {
  const f = o.tgd, C = f.C, out = [["ticker", "name", "type", "from", "to", "trading_days", "days_others_mostly_fell", "fell_with_them_days", "fell_with_them_pct", "rose_those_days", "median_move_those_days_pct", "fell_all_days_pct", "note"]];
  rows.forEach(r => out.push([r.sym, r.name || null, r.etf ? "ETF" : "주식", C.days[0].d, r.date, C.n, r.k, r.dn, r.k ? cxpR2(r.dn / r.k * 100) : null, r.up, cxpR2(r.med), cxpR2(r.fell * 100), cxpTgdNote(r, f) || null]));
  return out;
}
function cxpTgdLines(rows, o) {
  const f = o.tgd, C = f.C, m = C.used.length, L = [], p0 = v => Math.round(v * 100) + "%", x1 = v => (v < 0.05 ? "0.1일 미만" : v.toFixed(1) + "일"), D = C.days.filter(x => x.z === "dn").slice(-5).reverse();
  L.push(o.scope + " 같은 날 함께 내린 정도 — 지난 " + C.n + "거래일", m + "종목 · " + o.sort + " · " + C.days[0].d + " ~ " + C.days[C.n - 1].d + " · 정규장 종가 기준 · 실시간 아님"); if (C.short.length) L.push("* 저장 일봉이 이 기간을 다 채우지 못해 뺀 종목: " + C.short.join("·"));
  L.push("", m + "개 가운데 " + C.need + "개 이상이 함께 내린 날 " + C.cnt.dn + "일(" + p0(C.cnt.dn / C.n) + "), 서로 관계없이 움직였다면 약 " + x1(C.exp.dn), "함께 오른 날 " + C.cnt.up + "일(" + p0(C.cnt.up / C.n) + "), 관계없었다면 약 " + x1(C.exp.up), "", "나머지 " + (m - 1) + "개 중 " + f.no + "개 이상이 내린 날, 종목마다");
  rows.forEach((r, i) => L.push((i + 1) + ". " + r.sym + (r.name ? " " + r.name : ""), "   " + (r.k ? "함께 내림 " + p0(r.dn / r.k) + "(" + r.k + "일 중 " + r.dn + "일) · 오른 날 " + r.up + "일 · 그런 날 보통 " + cxpPct(r.med, 1) : "그런 날이 없었음") + " · 모든 날 내림 " + p0(r.fell) + (cxpTgdNote(r, f) ? " · " + cxpTgdNote(r, f) : "")));
  L.push("", "최근 거의 모두 내린 날"); if (!D.length) L.push("- 이 기간에는 없었음"); D.forEach(x => L.push("- " + x.d + ": " + m + "개 중 " + x.dn + "개 내림, 가운데 값 " + cxpPct(x.med, 1) + (x.rose.length ? ", 오른 종목 " + x.rose.join("·") : ", 오른 종목 없음")));
  L.push("", "보통 = 그날들 등락률의 가운데 값. \"관계없이 움직였다면\"은 종목마다 내린(오른) 날의 비율만 두고 셈한 견줌 값이며 예측이 아님. ETF(QQQ·SOXL 등)는 다른 관심종목을 담고 있어 함께 움직이는 것이 당연함. 어느 종목을 넣느냐에 따라 값이 달라짐.");
  return L;
}
// ── ADX 추세 세기 표 (2026-12-27 17:50 개발 작업, 17:31 메모의 다음 후보) — "adx" (adxcmp.js 가 그린 줄 그대로) ──
// 새 계산 없음 — adxcmp.js adcRow · adcCount(= adxzone.js 셈)가 낸 값을 옮겨 적고 반올림만 한다(글: 화면과 같은 소수 첫째, CSV: 소수 둘째 자리).
// o.adx = {span 252 | 0, spanName "1년" | "전체", C adcCount 결과, hi 25, lo 20}. rows: adcRow 결과 + date(= to)
const CXP_ADX_ZN = { up: "강한 오름", dn: "강한 내림", weak: "추세 약함", mid: "그 사이" }, CXP_ADX_CH = { up: "세짐", dn: "약해짐", flat: "그대로" };
const cxpAdx1 = v => (!cxpNum(v) ? "–" : (Math.abs(v) < 0.05 ? "0.0" : (v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(1)));
const cxpAdxRun = r => (r.run == null ? "" : r.run === 1 ? "그날 바뀜" : r.run + "거래일째" + (r.cut ? "+" : ""));
const cxpAdxNote = (r, k) => (!r.ok ? "저장된 일봉이 " + r.n + "거래일뿐이라 세지 않음(" + r.need + "거래일 이상일 때)" : [r.to !== k ? "마지막 거래일이 다름" : "", !r.full ? "기록이 고른 기간보다 짧음(" + r.n + "일)" : "", r.wkPart ? "마지막 주가 덜 끝남" : ""].filter(Boolean).join(" / "));
function cxpAdxCsv(rows, o) {
  const f = o.adx, k = f.C ? f.C.k : null, out = [["ticker", "name", "type", "price_date", "close", "adx14", "zone", "days_in_zone", "plus_di", "minus_di", "di_diff", "adx_5d_ago", "adx_change_5d", "change", "weekly_adx14", "weekly_zone", "weeks_in_zone", "daily_weekly_differ", "span", "counted_days", "strong_trend_days_pct", "strong_up_days", "strong_down_days", "weak_days", "mid_days", "note"]];
  rows.forEach(r => out.push([r.sym, r.name || null, r.etf ? "ETF" : "주식", r.ok ? r.to : null, r.ok ? cxpR2(r.c) : null, cxpR2(r.adx), r.zone ? CXP_ADX_ZN[r.zone] : null, r.run == null ? null : r.run + (r.cut ? "+" : ""),
    cxpR2(r.pdi), cxpR2(r.mdi), cxpR2(r.di), cxpR2(r.prev5), cxpR2(r.ch), r.chK ? CXP_ADX_CH[r.chK] : null,
    cxpR2(r.wk), r.wkZone ? CXP_ADX_ZN[r.wkZone] : null, r.wkRun == null ? null : r.wkRun + (r.wkPart ? "*" : ""), r.wkZone != null && r.zone != null ? (r.wkDiff ? "Y" : "N") : null,
    f.spanName, r.ok ? r.total : r.n, cxpR2(r.strong), r.ok ? r.nUp : null, r.ok ? r.nDn : null, r.ok ? r.nWeak : null, r.ok ? r.nMid : null, cxpAdxNote(r, k) || null]));
  return out;
}
function cxpAdxLines(rows, o) {
  const f = o.adx, C = f.C || { n: 0, up: [], dn: [], weak: [], mid: [], fresh: [], chUp: [], chDn: [], wkDiff: [], odd: [], few: [] }, L = [], nm = a => (a.length ? "(" + a.join("·") + ")" : "");
  const per = v => (cxpNum(v) ? Math.round(v) + "%" : "–");
  L.push(o.scope + " ADX 추세 세기 — 강한 추세 날 몫은 " + f.spanName + (f.span ? "(최근 " + f.span + "거래일)" : "(셀 수 있는 날 전부)") + " 기준",
    rows.length + "종목 · " + o.sort + (C.k ? " · 마지막 거래일 " + C.k : "") + " · 저장된 확정 일봉 · 실시간 아님", "");
  if (C.n) L.push("마지막 거래일 기준 강한 오름 " + C.up.length + "개" + nm(C.up) + " · 강한 내림 " + C.dn.length + "개" + nm(C.dn) + " · 추세 약함 " + C.weak.length + "개" + nm(C.weak) + " · 그 사이 " + C.mid.length + "개" + nm(C.mid) + " / " + C.day + "개",
    "그날 구간이 바뀐 종목: " + (C.fresh.length ? C.fresh.join("·") : "없음") + " · 5거래일 전보다 ADX 세짐 " + C.chUp.length + "개" + nm(C.chUp) + " · 약해짐 " + C.chDn.length + "개" + nm(C.chDn)
    + (C.wkDiff.length ? " · 일봉과 주봉 구간이 다른 종목: " + C.wkDiff.join("·") : "") + (C.odd.length ? " · 마지막 거래일이 달라 요약에서 뺀 종목: " + C.odd.join("·") : ""), "");
  rows.forEach((r, i) => {
    L.push((i + 1) + ". " + r.sym + (r.name ? " " + r.name : "") + (r.ok && r.to !== C.k ? " (" + r.to + ")" : ""));
    if (!r.ok) { L.push("   " + cxpAdxNote(r, C.k)); return; }
    L.push("   ADX " + r.adx.toFixed(1) + " " + (CXP_ADX_ZN[r.zone] || "–") + " · " + cxpAdxRun(r) + " · DI 차이 " + cxpAdx1(r.di) + "(" + (Math.abs(r.di) < 0.05 ? "두 DI 같음" : r.di > 0 ? "오름 쪽 위" : "내림 쪽 위") + ") · 5일 전보다 " + (r.ch == null ? "– (5일 전 값 없음)" : cxpAdx1(r.ch) + "(" + CXP_ADX_CH[r.chK] + ")"),
      "   주봉 ADX " + (r.wk == null ? "–" : r.wk.toFixed(1)) + ((r.wkSub || []).length ? " " + r.wkSub.join(" ") : "") + (r.wkDiff ? " · 일봉과 다름" : "") + " · 강한 추세 날 " + per(r.strong) + "(" + r.total + "일 중 오름 " + r.nUp + " · 내림 " + r.nDn + " · 약함 " + r.nWeak + " · 사이 " + r.nMid + ")" + (!r.full ? " · 기록이 고른 기간보다 짧음" : ""));
  });
  L.push("", "ADX 14 = 고가 · 저가 · 종가로 센 추세의 세기(Wilder 방식, 방향은 따지지 않음). 강한 오름 = ADX " + f.hi + " 이상 · +DI 가 위, 강한 내림 = ADX " + f.hi + " 이상 · −DI 가 위, 추세 약함 = ADX " + f.lo + " 이하, 그 사이 = 나머지(관습값 고정). "
    + "\"N거래일째\" = 지금 구간에 이어 머문 날 수(\"+\" = 센 기간 첫날부터 줄곧). 5일 전보다 = 지금 ADX − 5거래일 전 ADX(세기의 변화이며 방향이 아님). 주봉 \"*\" = 마지막 주가 덜 끝나 바뀔 수 있음. "
    + "차트 탭 \"ADX\" 칸과 같은 셈. 지난 가격으로 센 지금 상태일 뿐 앞으로의 방향을 뜻하지 않습니다.");
  return L;
}
// ── 캔들 모양 견주기 표 (2026-12-28 01:50 개발 작업, 01:31 메모의 다음 후보) — "cdl" (cmpcdl.js give 가 넘긴 줄 그대로) ──
// 2026-12-28 03:31 회차: 줄마다 r.wk = cmpcdl.js cdcWkGive(candle.js cdlWeek 그대로) {ok, partial, d0, d, days, pats[], on} | {ok:false, why, n} | null 를 글 · CSV 에 옮김(새 기준 없음). o.cdl.wkNow = 주봉이 고른 모양인 종목.
// 새 계산 없음 — cmpcdl.js cdcRow · cdcCount(= candle.js cdlTable 셈)가 낸 값을 옮겨 적고 반올림만 한다(글: 화면과 같은 소수 첫째 · 비율은 정수 %, CSV: 소수 둘째 자리).
// o.cdl = {kind, kindName, span 252 | 0, spanName, h, nmin, last, tot, hi, lo, same, cn, enough, now}. rows[{sym, date, have, ok, n, wait, med, mean, upR, spN, allMed, allUp, allN, gap, apN, apUp, ci[2] | null, lastN[], lastDay, ago}]
// 2026-12-28 04:50 회차: o.cdl.tf === "w"(비교 탭 캔들 표 "주봉(끝난 주)" 고르기)이면 글은 cxpCdlWkTxt 로 "일 · 거래일 · 날"을 "주"로 바꿔 적고 머리 · 정의에 주봉 설명 한 줄, CSV 는 맨 끝(weekly_patterns 뒤)에 bar_unit(daily · weekly_finished) 칸.
//   값은 cmpcdl.js cdcWkTable(끝난 주만, candle.js cdlWkFwd 와 같은 셈) 그대로 — 새 계산 없음.
const cxpCdlWkTxt = t => String(t).replace(/(\d+)거래일 뒤/g, "$1주 뒤").replace(/(\d+)거래일 전/g, "$1주 전").replace(/(\d+)거래일 안 지남/g, "$1주 안 지남").replace(/(\d+)일 뒤/g, "$1주 뒤").replace(/\((\d+)거래일\)/g, "($1주)")
  .replace(/거래일 이상 떨어진 날/g, "주 이상 떨어진 주").replace(/모든 날/g, "모든 끝난 주").replace(/겹치지 않는 날이/g, "겹치지 않는 주가").replace(/겹치지 않는 날/g, "겹치지 않는 주").replace(/겹침 없는 날/g, "겹침 없는 주").replace(/마지막 봉이/g, "마지막 끝난 주가").replace(/마지막 봉/g, "마지막 끝난 주").replace(/\(마지막 끝난 주\)/g, "(마지막 끝난 주)");
const cxpCdlPer = v => (cxpNum(v) ? Math.round(v * 100) + "%" : "–");
const cxpCdlP100 = v => (cxpNum(v) ? cxpR2(v * 100) : null);
const cxpCdlWk = w => (!w ? "" : !w.ok ? (w.why === "nofn" ? "주봉 계산을 불러오지 못함" : "저장된 주가 " + w.n + "주뿐이라 주봉 모양을 셀 수 없음")
  : (w.partial ? "이번 주(아직 안 끝남) " : "마지막 주 ") + w.d0 + "~" + w.d + " · " + w.days + "거래일 " + (w.pats.length ? w.pats.join(" · ") : "정해 둔 다섯 모양 아님"));
const cxpCdlNote = (r, f) => (!r.ok ? "시가 · 고가 · 저가 · 종가가 모두 있는 저장 일봉이 " + r.have + "일뿐이라 세지 않음" : [r.date && f.last && r.date !== f.last ? "마지막 거래일이 다름" : "", r.n && r.med == null ? "아직 " + f.h + "거래일 안 지남" : "", r.spN && r.apN < f.nmin ? "표본 부족" : ""].filter(Boolean).join(" / "));
function cxpCdlCsv(rows, o) {
  const f = o.cdl, out = [["ticker", "name", "type", "price_date", "pattern", "span", "days_after", "saved_bars", "times", "waiting", "after_median_pct", "after_mean_pct", "after_up_ratio_pct", "after_count",
    "all_days_median_pct", "all_days_up_ratio_pct", "all_days_count", "gap_pct_p", "apart_count", "apart_up_ratio_pct", "wilson95_low_pct", "wilson95_high_pct", "last_bar_patterns", "pattern_last_date", "pattern_trading_days_ago", "note",
    "weekly_last_week_start", "weekly_last_week_end", "weekly_trading_days", "weekly_unfinished", "weekly_patterns", "bar_unit"]];
  rows.forEach(r => out.push([r.sym, r.name || null, r.etf ? "ETF" : "주식", r.date || null, f.kindName, f.spanName, f.h, r.have, r.ok ? r.n : null, r.ok ? r.wait : null,
    cxpR2(r.med), cxpR2(r.mean), cxpCdlP100(r.upR), r.ok ? r.spN : null, cxpR2(r.allMed), cxpCdlP100(r.allUp), r.ok ? r.allN : null, cxpR2(r.gap),
    r.ok ? r.apN : null, cxpCdlP100(r.apUp), r.ci ? cxpCdlP100(r.ci[0]) : null, r.ci ? cxpCdlP100(r.ci[1]) : null,
    r.ok ? (r.lastN.length ? r.lastN.join(" · ") : "없음") : null, r.ok && r.lastDay ? r.lastDay : null, r.ok && r.lastDay ? r.ago : null, cxpCdlNote(r, f) || null,
    ...(r.wk && r.wk.ok ? [r.wk.d0, r.wk.d, r.wk.days, r.wk.partial ? "yes" : "no", r.wk.pats.length ? r.wk.pats.join(" · ") : "없음"] : [null, null, null, null, null]), f.tf === "w" ? "weekly_finished" : "daily"]));
  return out;
}
function cxpCdlLines(rows, o) {
  if (o && o.cdl && o.cdl.tf === "w") {   // 주봉(끝난 주) 기준 — 같은 글을 만든 뒤 낱말만 바꾸고(주봉: 줄 · 정의 앞부분은 그대로) 설명 한 줄을 붙인다
    const D = cxpCdlLines(rows, Object.assign({}, o, { cdl: Object.assign({}, o.cdl, { tf: "d" }) })), last = D.length - 1, h = o.cdl.h;
    const out = D.map((t, i) => (i === last || /^ {3}주봉:/.test(t) ? t : cxpCdlWkTxt(t)));
    out[0] = out[0].replace(" 캔들 모양 견주기 — ", " 캔들 모양 견주기(주봉 · 끝난 주) — ");
    out[0] = out[0].replace("최근 52주(52주)", "최근 52주"); if (out[1]) out[1] = out[1].replace("저장된 확정 일봉 ", "저장된 확정 일봉을 묶은 끝난 주 · 마지막 끝난 주 ");
    out[last] = "주봉(끝난 주) 기준: 저장된 일봉을 월~금 한 주로 묶어 끝난 주만 셈 — 모양도, 뒤 등락의 끝 주도 다 끝난 주이고 덜 끝난 이번 주는 넣지 않음(차트 탭 캔들 칸 \"주봉 모양이 나온 주 뒤 1 · 4주\" 표와 같은 셈). 아래 정의의 \"그날 · 전날 · 하루 폭\"은 \"그 주 · 전 주 · 한 주 폭\"으로, \""
      + h + "일 · 거래일\"은 \"" + h + "주\"로 읽음. " + h + "주 뒤 = 그 주 마지막 종가에서 " + h + "주 뒤 주의 마지막 종가까지. 날짜 = 그 주의 마지막 거래일.\n" + out[last];
    return out;
  }
  const f = o.cdl, L = [], nm = a => (a.length ? "(" + a.join("·") + ")" : ""), kn = f.kindName, h = f.h;
  const ds = [...new Set(rows.map(r => r.date).filter(Boolean))].sort(), one = ds.length <= 1;
  L.push(o.scope + " 캔들 모양 견주기 — " + kn + " · " + f.spanName + (f.span ? "(" + f.span + "거래일)" : "") + " · " + h + "거래일 뒤",
    rows.length + "종목 · " + o.sort + " · 저장된 확정 일봉" + (f.last ? " " + f.last + "까지" : "") + (one ? "" : "(마지막 거래일이 다른 종목은 줄에 적음)") + " · 실시간 아님", "");
  L.push(kn + " 모두 " + f.tot + "번. " + (!f.cn ? h + "거래일 뒤를 셀 수 있는 " + kn + "이 나온 종목 없음."
    : h + "거래일 뒤 가운데 값이 모든 날보다 높았던 종목 " + f.hi.length + "개" + nm(f.hi) + " · 낮았던 종목 " + f.lo.length + "개" + nm(f.lo) + " · 거의 같았던 종목 " + f.same.length + "개" + nm(f.same) + " / " + f.cn + "개. "
      + "서로 겹치지 않는 날이 " + f.nmin + "번 이상인 종목 " + f.enough.length + "개" + nm(f.enough) + " — 차이는 우연일 수 있음.")
    + (f.now.length ? " 마지막 봉이 " + kn + "인 종목: " + f.now.join("·") + "." : "")
    + (f.wkNow && f.wkNow.length ? " 저장된 마지막 주의 주봉이 " + kn + "인 종목: " + f.wkNow.join("·") + "." : ""), "");
  rows.forEach((r, i) => {
    L.push((i + 1) + ". " + r.sym + (r.name ? " " + r.name : "") + (r.date && f.last && r.date !== f.last ? " (" + r.date + "까지)" : ""));
    if (!r.ok) { L.push("   " + cxpCdlNote(r, f)); return; }
    L.push("   " + kn + " " + r.n + "번" + (r.wait ? "(대기 " + r.wait + ")" : "") + " · " + h + "일 뒤 그 모양 뒤 가운데 " + (r.med == null ? "–" + (r.n ? "(아직 " + h + "거래일 안 지남)" : "") : cxpPct(r.med, 1) + "(오른 " + cxpCdlPer(r.upR) + " · 평균 " + cxpPct(r.mean, 1) + ")")
      + " · 모든 날 " + cxpPct(r.allMed, 1) + "(오른 " + cxpCdlPer(r.allUp) + ")" + (r.gap == null ? "" : " · 차이 " + (Math.abs(r.gap) < 0.05 ? "0.0" : (r.gap < 0 ? "\u2212" : "+") + Math.abs(r.gap).toFixed(1)) + "%p"),
      "   " + (r.spN ? (r.apN >= f.nmin && r.ci ? "겹침 없이 " + r.apN + "번 오른 " + cxpCdlPer(r.apUp) + "(95% " + cxpCdlPer(r.ci[0]) + "~" + cxpCdlPer(r.ci[1]) + ")" : "겹침 없는 날 " + r.apN + "번 — 표본 부족") + " · " : "")
      + "마지막 봉 " + (r.lastN.length ? r.lastN.join(" · ") : "정해 둔 다섯 모양 아님") + " · " + kn + " 최근 " + (r.lastDay ? r.lastDay + (r.ago ? "(" + r.ago + "거래일 전)" : "(마지막 봉)") : "센 기간에 없음"));
    if (r.wk) L.push("   주봉: " + cxpCdlWk(r.wk));
  });
  L.push("", "모양 정의(차트 탭 \"캔들 모양이 이랬던 날 뒤\" 칸과 같음, 그날 봉만 · 장악형은 전날 봉까지 · 앞뒤 흐름은 안 따짐): 도지 = 몸통 ≤ 하루 폭의 10%, 긴 아래꼬리 = 아래꼬리 ≥ 몸통의 2배 · 위꼬리 ≤ 몸통, 긴 위꼬리 = 그 반대, 상승 · 하락 장악형 = 전날과 반대 색 봉의 몸통을 감쌈. "
    + h + "일 뒤 = 그날 종가에서 " + h + "거래일 뒤 종가까지 등락의 가운데 값, 모든 날 = 같은 기간 모든 날의 같은 값(견줄 기준). 대기 = 아직 " + h + "거래일이 안 지난 날. 주봉 = 일봉을 월~금 한 주로 묶은 저장된 마지막 주 봉의 모양(같은 다섯 기준, \"아직 안 끝남\" = 주말까지 바뀔 수 있음 — 차트 탭 캔들 칸의 주봉 줄과 같은 셈). 95% 구간(윌슨) = 서로 " + h + "거래일 이상 떨어진 날이 " + f.nmin + "번 이상일 때만. "
    + "시가 · 고가 · 저가는 공급자 기준이라 다른 곳의 캔들과 조금 다를 수 있고, 종목끼리 같이 움직여 서로 독립인 셈이 아님. 지난 기록을 센 것일 뿐 앞으로의 방향이나 확률이 아닙니다.");
  return L;
}
// ── ETF 종류 (2026-12-26 22:31 회차에 더함) — "ret" · "day" 줄의 r.kind = compare.js cmpEtfKind 결과 {id, short, full} | null ──
// 나눔은 explore.js etfCat(펀드 이름의 낱말) 그대로이며 여기서 새로 나누지 않는다. 운용사 공식 분류가 아니므로 글에 늘 그렇게 적는다. 못 나누면 비운다(지어내지 않음).
const cxpKindFull = r => (r && r.kind && r.kind.full ? String(r.kind.full) : "");
const cxpKindTag = r => (cxpKindFull(r) ? " [" + cxpKindFull(r) + "]" : "");
const cxpKindCsvOn = rows => (rows || []).some(r => !!cxpKindFull(r));
function cxpKindNote(rows) {
  const lev = (rows || []).some(r => r.kind && r.kind.id === "lev");
  return "[ ] 안은 ETF 종류 — 펀드 이름의 낱말로 나눔 · 운용사 공식 분류 아님." + (lev ? " 레버리지 · 인버스 ETF 는 며칠 넘게 들고 있으면 수익률이 '기초 지수 등락 × 배수'와 달라질 수 있음." : "");
}
// ── ETF 종류를 다른 표에도 (2026-12-27 00:10 회차에 더함) — "ret" · "day" 말고 나머지 표(낙폭 · 월별 · 시장·섹터 · MACD · RSI 등)의 내보내기 ──
// fill 이 모든 표의 줄에 r.etk = compare.js cmpEtfKind 결과({id, short, full} | null)를 붙인다(r.kind 는 "ret" · "day" 의 예전 이름 그대로 둠).
// CSV: 첫 칸이 ticker 인 표면, 나눈 ETF 가 하나라도 있을 때만 맨 끝에 etf_kind_by_fund_name 칸(앞 칸 순서 그대로, 한 종목이 여러 줄이면 줄마다 같은 값). 주식 · 못 나눔은 빈칸.
// 글: 끝에 "ETF 종류(펀드 이름의 낱말로 나눔 · 운용사 공식 분류 아님): QQQ 미국 주식 · 나스닥 100 / …" 한 줄(+ 레버리지 주의 한 줄). 새 계산 없음.
const cxpEtkFull = r => (r && r.etk && r.etk.full ? String(r.etk.full) : "");
function cxpEtkMap(rows) { const m = {}; (rows || []).forEach(r => { const f = cxpEtkFull(r); if (f && r.sym) m[r.sym] = f; }); return m; }
function cxpEtkCsv(arr, rows) {
  const m = cxpEtkMap(rows);
  if (!Array.isArray(arr) || !arr.length || !Array.isArray(arr[0]) || arr[0][0] !== "ticker" || arr[0].includes("etf_kind_by_fund_name") || !Object.keys(m).length) return arr;
  return arr.map((a, i) => i === 0 ? a.concat(["etf_kind_by_fund_name"]) : a.concat([Array.isArray(a) && m[a[0]] ? m[a[0]] : null]));
}
const cxpCsvJoin = (arr, rows) => cxpEtkCsv(arr, rows).map(a => a.map(watchCsvCell).join(",")).join("\n");
// ── 24시간 등락 표 (2026-12-29 02:31 개발 작업, 후보 8 의 다음 걸음) ──
// compare.js cmp24Render 가 받은 줄을 "h24" 로 넘긴다. rows[{sym, name, etf, miss("now"|"ref"|""), price, at, ref, refAt, pct, far, odd}], o.h24 = {T(기준 시각 ms), at(받은 시각 ms), calls}
// 새 계산은 없다 — cmp24Rows 가 낸 값을 옮겨 적고 반올림만 한다(글: 화면과 같은 소수 둘째 자리, CSV: 소수 둘째 자리 · 가격은 화면과 같은 자릿수). 시각은 한국시간.
function cxpH24Kst(ms, withDay) {
  if (!cxpNum(ms)) return "";
  const k = new Date(ms + 9 * 3600000), p = n => String(n).padStart(2, "0");
  return (withDay === "full" ? k.getUTCFullYear() + "-" + p(k.getUTCMonth() + 1) + "-" + p(k.getUTCDate()) + " " : withDay ? p(k.getUTCMonth() + 1) + "/" + p(k.getUTCDate()) + " " : "") + p(k.getUTCHours()) + ":" + p(k.getUTCMinutes());
}
const cxpH24Money = v => (cxpNum(v) ? "$" + v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: v < 10 ? 3 : 2 }) : "–");
const cxpH24Px = v => (cxpNum(v) ? Number(v.toFixed(v < 10 ? 3 : 2)) + 0 : null);
const CXP_H24_DAY = 24 * 3600000;
function cxpH24Lines(rows, o) {
  const m = o.h24 || {}, L = [], got = rows.filter(r => !r.miss);
  L.push(o.scope + " 24시간 등락 — 기준 시각 " + cxpH24Kst(m.T, true) + " 한국시간", rows.length + "종목 · " + o.sort + " · 계산 " + got.length + "개 · 15분 늦은 체결가(프리·정규·애프터·야간 포함) · 실시간 아님", "");
  rows.forEach((r, i) => {
    const head = (i + 1) + ". " + r.sym + (r.name ? " " + r.name : "");
    if (r.miss === "now") { L.push(head + " — 지금 가격이 오지 않음"); return; }
    if (r.miss === "ref") { L.push(head + " — 24시간 전 값 없음", "   지금 " + cxpH24Money(r.price) + " (" + cxpH24Kst(r.at, true) + " 체결)"); return; }
    L.push(head + " — " + cxpPct(r.pct, 2), "   지금 " + cxpH24Money(r.price) + " (" + cxpH24Kst(r.at, true) + " 체결) · 24시간 전 " + cxpH24Money(r.ref) + " (" + cxpH24Kst(r.refAt, true) + " 까지 5분봉 종가)");
    if (r.far) L.push("   * 24시간 전 무렵 거래가 없어 3시간 넘게 앞선 마지막 값으로 견줌(주말·휴장·거래 드문 종목)");
    if (r.odd) L.push("   * ±40% 이상 — 주식 분할이나 자료 오류일 수 있어 확인이 필요함");
  });
  L.push("", "24시간 등락 = 지금 가격(마지막 체결가) ÷ 기준 시각 24시간 전(" + cxpH24Kst(cxpNum(m.T) ? m.T - CXP_H24_DAY : null, true) + ")까지 끝난 마지막 5분봉 종가 − 1. 기준 시각 = 받은 종목 가운데 가장 늦은 체결. 비교 탭 등락률 표의 \"1일\"(저장된 종가끼리)과 다른 값입니다.");
  L.push("출처: Stock Relay 커넥터의 Alpaca 무료 자료(SIP, 15분 지연) · " + cxpH24Kst(m.at, true) + " 한국시간에 받음. 지난 기록이며 순서는 고른 정렬일 뿐 추천 순위가 아닙니다.");
  L.push(XEX_FOOT);
  return L;
}
function cxpH24Csv(rows, o) {
  const m = o.h24 || {};
  return [["ticker", "name", "type", "as_of_kst", "last_trade_kst", "price", "ref_until_kst", "ref_close", "change_24h_pct", "note"]]
    .concat(rows.map(r => [r.sym, r.name || null, r.etf ? "ETF" : "주식", cxpH24Kst(m.T, "full") || null, r.miss === "now" ? null : cxpH24Kst(r.at, "full") || null, r.miss === "now" ? null : cxpH24Px(r.price),
      r.miss ? null : cxpH24Kst(r.refAt, "full") || null, r.miss ? null : cxpH24Px(r.ref), r.miss ? null : cxpR2(r.pct),
      [r.miss === "now" ? "지금 가격 없음" : r.miss === "ref" ? "24시간 전 값 없음" : "", r.far ? "3시간 넘게 앞선 값으로 견줌" : "", r.odd ? "±40% 이상(분할·오류 가능)" : ""].filter(Boolean).join(" / ") || null]));
}
function cxpEtkNote(rows) {
  const seen = new Set(), parts = []; let lev = false;
  (rows || []).forEach(r => { const f = cxpEtkFull(r); if (!f || seen.has(r.sym)) return; seen.add(r.sym); parts.push(r.sym + " " + f); if (r.etk.id === "lev") lev = true; });
  if (!parts.length) return "";
  return "ETF 종류(펀드 이름의 낱말로 나눔 · 운용사 공식 분류 아님): " + parts.join(" / ") + "." + (lev ? " 레버리지 · 인버스 ETF 는 며칠 넘게 들고 있으면 수익률이 '기초 지수 등락 × 배수'와 달라질 수 있음." : "");
}
// ── 등락률 표 내보내기에 ETF 총보수 (2026-12-27 04:30 개발 작업, 04:10 메모의 다음 후보) ──
// fill 이 "ret" 표의 ETF 줄에 r.fee = explore.js xFeeOf(sym).er(%, etfkind.js EKF 그대로 — 새 수집 없음) | null 을, o.feeState = EKF.state 를 붙인다.
// CSV: 확인된 총보수가 있는 ETF 가 하나라도 있을 때만 맨 끝(etf_kind_by_fund_name 뒤)에 expense_ratio_pct 칸. 미수집 ETF · 주식은 빈칸(0 으로 쓰지 않음).
// 글: 끝에 총보수 한 줄(확인 개수 · 출처 · "대조 전" · "등락률에 이미 들어 있음"). 읽는 중 · 읽기 실패는 그렇다고만 적는다.
const cxpFeeVal = v => (typeof v === "number" && isFinite(v) && v >= 0 ? Math.round(v * 100) / 100 : null);
const cxpFeeCsvOn = rows => (rows || []).some(r => r && r.etf && cxpFeeVal(r.fee) != null);
const CXP_FEE_SRC = "출처 Bigdata.com ETF 요약(원자료 FMP) · 운용사 공식 공시와 대조 전 · 기준일 출처에 없음 · 총보수는 매일 조금씩 가격에서 빠지므로 등락률에 이미 들어 있음(따로 빼지 않음).";
// csv = true 면 CSV 안내용(칸 이름을 밝힘), 아니면 글 끝 한 줄. ETF 가 없으면 "".
function cxpFeeLine(rows, state, csv) {
  const etf = [], seen = new Set();
  (rows || []).forEach(r => { if (r && r.etf && !seen.has(r.sym)) { seen.add(r.sym); etf.push(r); } });
  if (!etf.length) return "";
  if (state === "failed") return csv ? "총보수 파일을 읽지 못해 expense_ratio_pct 칸이 빠졌습니다." : "총보수: 파일을 읽지 못해 글에 넣지 못했습니다.";
  if (state !== "ok") return csv ? "총보수 파일을 읽는 중이라 expense_ratio_pct 칸이 아직 빠졌습니다(다 읽으면 글이 다시 채워짐)." : "총보수: 파일을 읽는 중이라 아직 빠졌습니다(다 읽으면 글이 다시 채워짐).";
  const k = etf.filter(r => cxpFeeVal(r.fee) != null), miss = etf.length - k.length;
  if (!k.length) return csv ? "ETF " + etf.length + "개 모두 총보수 미수집이라 expense_ratio_pct 칸을 넣지 않았습니다." : "총보수(1년): ETF " + etf.length + "개 모두 미수집.";
  const cnt = "ETF " + etf.length + "개 가운데 " + k.length + "개 확인" + (miss ? " · " + (csv ? "빈칸 " : "나머지 ") + miss + "개는 미수집" : "");
  if (csv) return "맨 끝 expense_ratio_pct 칸 = 총보수(1년, %) — " + k.map(r => r.sym + " " + cxpFeeVal(r.fee)).join(" · ") + " (" + cnt + "). " + CXP_FEE_SRC;
  return "총보수(1년): " + k.map(r => { const v = cxpFeeVal(r.fee), c = Math.round(v * 100 * 100) / 100; return r.sym + " " + v.toFixed(2) + "%(1만 달러당 1년 약 " + (c >= 10 || Number.isInteger(c) ? String(Math.round(c)) : c.toFixed(1)) + "달러)"; }).join(" · ") + " (" + cnt + "). " + CXP_FEE_SRC;
}
// ── 크게 오른 날 · 내린 날 뒤 견주기 표 (2026-12-29 14:31 개발 작업, 14:10 메모의 남은 일 "내보내기 연결") — "bmv" (bigcmp.js give 가 넘긴 줄 그대로) ──
// 새 계산 없음 — bigcmp.js bgcRow · bgcCount(= bigmove.js bmvTable 셈)가 낸 값을 옮겨 적고 반올림만 한다(글: 화면과 같은 소수 첫째 · 비율은 정수 %, CSV: 소수 둘째 자리).
// o.bmv = {side "dn"|"up", sideName, span 252|0, spanName, h, w 60, k 2, nmin, ex "in"|"ex", exState, skipped[], noRec[], last, tot, hi, lo, same, cn, enough, now, odd["SYM 날짜"], short["SYM 거래일수"]}
// rows[{sym, ok, have, date, total, z, r, sd, cnt, cut, lastDay, ago, med, mean, upR, spN, wait, allMed, allUp, allN, gap, apN, apUp, ci[2]|null, now}]
const cxpBmvPer = v => (cxpNum(v) ? Math.round(v * 100) + "%" : "–");
const cxpBmvP100 = v => (cxpNum(v) ? cxpR2(v * 100) : null);
const cxpBmvX = v => (cxpNum(v) ? (v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(1) + "배" : "–");
const cxpBmvEx = f => (f.ex !== "ex" ? "발표 날 포함" : f.exState === "ok" ? "발표 날 뺌" : f.exState === "failed" ? "발표 날 빼기 실패(포함한 값)" : "발표 날 읽는 중(포함한 값)");
// 2026-12-29 15:10: f.tf === "w"(bigcmp.js 주봉 · 끝난 주)이면 글자의 "일 · 거래일 · 날"을 "주"로, CSV 맨 끝에 timeframe 칸(daily · weekly). 셈은 그대로 옮김.
const cxpBmvU = f => (f.tf === "w" ? { w: true, u: "주", t: "주", bar: "주", last: "마지막 끝난 주", lastT: "마지막 끝난 주", ga: "가" } : { w: false, u: "일", t: "거래일", bar: "날", last: "마지막 날", lastT: "마지막 거래일", ga: "이" });   // ga = 받침에 맞춘 "이 · 가"
const cxpBmvNote = (r, f) => (!r.ok ? (f.tf === "w" ? "끝난 주가 " + r.have + "주뿐이라 평소 흔들림(직전 " + f.w + "주)을 셀 수 없음" : "저장 일봉이 " + r.have + "일뿐이라 평소 흔들림(직전 " + f.w + "거래일)을 셀 수 없음")
  : [r.date && f.last && r.date !== f.last ? cxpBmvU(f).lastT + cxpBmvU(f).ga + " 다름" : "", r.cnt && r.med == null ? "아직 " + f.h + cxpBmvU(f).t + " 안 지남" : "", r.spN && r.apN < f.nmin ? "표본 부족" : "", f.span && r.total < f.span ? "기록이 1년보다 짧음(" + r.total + "거래일)" : ""].filter(Boolean).join(" / "));
function cxpBmvCsv(rows, o) {
  const f = o.bmv, out = [["ticker", "name", "type", "price_date", "side", "span", "days_after", "earnings_days", "counted_trading_days", "last_day_pct", "usual_move_sd_pct", "last_day_times_usual", "last_day_is_side",
    "times", "earnings_days_removed", "side_last_date", "side_trading_days_ago", "waiting", "after_median_pct", "after_mean_pct", "after_up_ratio_pct", "after_count",
    "all_days_median_pct", "all_days_up_ratio_pct", "all_days_count", "gap_pct_p", "apart_count", "apart_up_ratio_pct", "wilson95_low_pct", "wilson95_high_pct", "note", "timeframe"]];
  rows.forEach(r => out.push([r.sym, r.name || null, r.etf ? "ETF" : "주식", r.date || null, f.sideName, f.spanName, f.h, f.tf === "w" ? "발표 낀 주 포함(주봉은 빼지 않음)" : cxpBmvEx(f), r.ok ? r.total : null,
    cxpR2(r.r), cxpR2(r.sd), cxpR2(r.z), r.ok ? (r.now ? "yes" : "no") : null,
    r.ok ? r.cnt : null, r.ok ? r.cut || 0 : null, r.ok && r.lastDay ? r.lastDay : null, r.ok && r.lastDay ? r.ago : null, r.ok ? r.wait : null,
    cxpR2(r.med), cxpR2(r.mean), cxpBmvP100(r.upR), r.ok ? r.spN : null, cxpR2(r.allMed), cxpBmvP100(r.allUp), r.ok ? r.allN : null, cxpR2(r.gap),
    r.ok ? r.apN : null, cxpBmvP100(r.apUp), r.ci ? cxpBmvP100(r.ci[0]) : null, r.ci ? cxpBmvP100(r.ci[1]) : null, cxpBmvNote(r, f) || null, f.tf === "w" ? "weekly(일 · 거래일 칸의 단위는 끝난 주)" : "daily"]));
  return out;
}
function cxpBmvLines(rows, o) {
  const f = o.bmv, L = [], nm = a => (a.length ? "(" + a.join("·") + ")" : ""), sn = f.sideName, h = f.h, U = cxpBmvU(f), ago = (r) => (r.ago ? "(" + r.ago + U.t + " 전)" : "(" + U.lastT + ")");
  L.push(o.scope + " 크게 오른 날 · 내린 날 뒤 견주기 — " + (U.w ? "주봉(끝난 주) · " : "") + sn + " · " + f.spanName + (f.span ? "(" + f.span + "거래일)" : "") + " · " + h + U.t + " 뒤" + (U.w ? "" : " · " + cxpBmvEx(f)),
    rows.length + "종목 · " + o.sort + " · 저장된 확정 일봉" + (U.w ? "을 주로 묶음" : "") + (f.last ? " " + f.last + (U.w ? "에 끝난 주" : "") + "까지" : "") + (f.odd && f.odd.length ? "(" + U.lastT + U.ga + " 다른 종목은 줄에 적음)" : "") + " · 실시간 아님", "");
  L.push(sn + " 모두 " + f.tot + U.u + (f.ex === "ex" && f.exState === "ok" ? "(실적 발표 날 뺌)" : "") + ". " + (!f.cn ? h + U.t + " 뒤를 셀 수 있는 " + sn + U.ga + " 있는 종목 없음."
    : h + U.t + " 뒤 가운데 값이 모든 " + U.bar + "보다 높았던 종목 " + f.hi.length + "개" + nm(f.hi) + " · 낮았던 종목 " + f.lo.length + "개" + nm(f.lo) + " · 거의 같았던 종목 " + f.same.length + "개" + nm(f.same) + " / " + f.cn + "개. "
      + "서로 겹치지 않는 " + U.bar + U.ga + " " + f.nmin + "번 이상인 종목 " + f.enough.length + "개" + nm(f.enough) + " — 차이는 우연일 수 있음.")
    + (f.now.length ? " " + U.lastT + U.ga + " " + sn + "인 종목: " + f.now.join("·") + "." : ""), "");
  if (U.w && f.cutW) L.push("아직 덜 끝난 마지막 주(" + f.cutW.from + "~" + f.cutW.to + ", " + f.cutW.days + "거래일)는 빼고 끝난 주만 셈.", "");
  if (!U.w && f.ex === "ex") L.push(f.exState === "ok" ? "실적 발표에 처음 반응한 날(장 마감 뒤 발표는 다음 거래일)을 " + sn + "에서 뺌" + (f.skipped.length ? ": " + rows.filter(r => r.ok && f.skipped.indexOf(r.sym) >= 0).map(r => r.sym + " " + (r.cut || 0) + "일").join(" · ") + " 빠짐." : ".")
    + (f.noRec.length ? " 발표일 기록이 없어 그대로 센 종목: " + f.noRec.join(" · ") + "." : "") + " 발표 기록은 2025-05 무렵부터라 그 전 발표 날은 빼지 못함."
    : "실적 발표일 파일을 " + (f.exState === "failed" ? "읽지 못해" : "아직 읽는 중이라") + " 발표 날을 포함한 값임.", "");
  rows.forEach((r, i) => {
    L.push((i + 1) + ". " + r.sym + (r.name ? " " + r.name : "") + (r.ok && r.date && f.last && r.date !== f.last ? " (" + r.date + (U.w ? "에 끝난 주" : "") + "까지)" : ""));
    if (!r.ok) { L.push("   " + cxpBmvNote(r, f)); return; }
    L.push("   " + U.last + " " + cxpBmvX(r.z) + "(" + (U.w ? "그 주 " : "하루 ") + cxpPct(r.r, 1) + " · 평소 ±" + (cxpNum(r.sd) ? r.sd.toFixed(1) : "–") + "%)" + (r.now ? (U.w ? "(그 주가 " : "(그날이 ") + sn + ")" : "") + " · " + sn + " " + r.cnt + U.u + (r.cut ? "(발표 날 " + r.cut + "일 뺌)" : "")
      + (r.lastDay ? " · 최근 " + r.lastDay + (U.w ? "에 끝난 주" : "") + ago(r) : " · 센 기간에 없음") + (f.span && r.total < f.span ? " · 기록 " + r.total + "거래일" : ""),
      "   " + h + U.u + " 뒤 그런 " + U.bar + " 뒤 가운데 " + (r.med == null ? "–" + (r.cnt ? "(아직 " + h + U.t + " 안 지남)" : "") : cxpPct(r.med, 1) + "(오른 " + cxpBmvPer(r.upR) + " · 평균 " + cxpPct(r.mean, 1) + " · " + r.spN + "번" + (r.wait ? ", 대기 " + r.wait : "") + ")")
      + " · 모든 " + U.bar + " " + cxpPct(r.allMed, 1) + "(오른 " + cxpBmvPer(r.allUp) + ")" + (r.gap == null ? "" : " · 차이 " + (Math.abs(r.gap) < 0.05 ? "0.0" : (r.gap < 0 ? "\u2212" : "+") + Math.abs(r.gap).toFixed(1)) + "%p")
      + (r.spN ? " · " + (r.apN >= f.nmin && r.ci ? "겹침 없이 " + r.apN + "번 오른 " + cxpBmvPer(r.apUp) + "(95% " + cxpBmvPer(r.ci[0]) + "~" + cxpBmvPer(r.ci[1]) + ")" : "겹침 없는 " + U.bar + " " + r.apN + "번 — 표본 부족") : ""));
  });
  if (U.w) L.push("", "주봉 = 월~금 한 주로 묶은 봉, 주 등락 = 전 주 마지막 종가 → 그 주 마지막 종가. 평소 흔들림 = 그 주를 뺀 직전 " + f.w + "주 주간 등락률의 표준편차, 주 등락이 그 " + f.k + "배 이상이면 크게 오른 · 내린 주(" + f.w + "주 · " + f.k + "배는 관습값으로 고정, 종목에 맞춰 고른 값 아님 — 차트 탭 \"크게 오른 날 · 내린 날 뒤\" 칸의 \"주봉으로 보면\"과 같은 셈). "
    + h + "주 뒤 = 그 주 마지막 종가에서 " + h + "주 뒤 마지막 종가까지 등락의 가운데 값, 모든 주 = 저장된 끝난 주 전체의 같은 값(견줄 기준). 대기 = 아직 " + h + "주가 안 지난 주. 95% 구간(윌슨) = 서로 " + h + "주 이상 떨어진 주가 " + f.nmin + "번 이상일 때만. "
    + "주봉은 1년 · 전체 고르기와 실적 발표 날 빼기를 쓰지 않음(발표가 낀 주도 셈). 크게 움직인 주는 시장 전체 급변과 겹쳐 몰려 나오고 종목끼리 같이 움직여 서로 독립인 셈이 아님. 지난 기록을 센 것일 뿐 앞으로의 방향이나 확률이 아닙니다.");
  else L.push("", "평소 흔들림 = 그날을 뺀 직전 " + f.w + "거래일 하루 등락률의 표준편차, 하루 등락이 그 " + f.k + "배 이상이면 크게 오른 · 내린 날(" + f.w + "일 · " + f.k + "배는 관습값으로 고정, 종목에 맞춰 고른 값 아님 — 차트 탭 \"크게 오른 날 · 내린 날 뒤\" 칸과 같은 셈). "
    + h + "일 뒤 = 그날 종가에서 " + h + "거래일 뒤 종가까지 등락의 가운데 값, 모든 날 = 같은 기간 모든 날의 같은 값(견줄 기준). 대기 = 아직 " + h + "거래일이 안 지난 날. 95% 구간(윌슨) = 서로 " + h + "거래일 이상 떨어진 날이 " + f.nmin + "번 이상일 때만. "
    + "크게 움직인 날은 실적 발표 · 시장 전체 급변과 겹쳐 몰려 나오고 종목끼리 같이 움직여 서로 독립인 셈이 아님. 지난 기록을 센 것일 뿐 앞으로의 방향이나 확률이 아닙니다.");
  return L;
}
// ── 다음 날 이어짐 · 되돌림 견주기 표 (2026-12-29 22:50 개발 작업, 21:31 메모의 남은 일 "요약 복사") — "nxd" (nxdcmp.js give 가 넘긴 줄 그대로) ──
// 새 계산 없음 — nxdcmp.js nxcRow · nxcCount(= nextday.js nxdCond · nxdAcf · nxdVr · nxdCondReg 셈)가 낸 값을 옮겨 적고 반올림만 한다(글: 화면과 같은 자릿수, CSV: 소수 둘째 · 넷째 자리).
// rows[{sym, ok, days, from, to, rho, se, word, vr, vz, na, up{n, up, ratio, lo, hi}, down{…}, all{n, up, ratio}}]
// o.nxd = {span 252|0, spanName, reg "all"|"hi"|"lo"|"vhi"|"vlo", regName, rSym, min, z 1.96, wmin, last, cn, cont[], rev[], none[], vrOut[]}
const cxpNxdPer = v => (cxpNum(v) ? v.toFixed(0) + "%" : "–");
const cxpNxdSg = v => (cxpNum(v) ? (v < 0 ? "\u2212" : v > 0 ? "+" : "") + Math.abs(v).toFixed(2) : "–");
const cxpNxdWord = w => ({ "이어지는 쪽": "이어짐", "되돌아가는 쪽": "되돌림", "0 과 구분 안 됨": "구분 안 됨" }[w] || (w || "셀 수 없음"));
// 오른 날 · 내린 날 다음 날 칸 하나 → "45%(120번, 95% 38~52%)" · 기준선 밖이면 끝에 " · 기준선 밖"
function cxpNxdCell(c, all) {
  if (!c || !c.n) return "없음";
  const ci = cxpNum(c.lo) && cxpNum(c.hi), out = ci && cxpNum(all) && !(c.lo <= all && all <= c.hi);
  return cxpNxdPer(c.ratio) + "(" + c.n + "번" + (ci ? ", 95% " + c.lo.toFixed(0) + "~" + c.hi.toFixed(0) + "%" : " — 구간 내기엔 부족") + ")" + (out ? " · 기준선 밖" : "");
}
function cxpNxdNote(r, f) {
  if (!r.ok) return "표본 부족: 센 거래일 " + r.days + "일(" + f.min + "일 이상이어야 셈)";
  return [f.last && r.to && r.to !== f.last ? "마지막 거래일이 다름(" + r.to + ")" : "", f.span && r.days < f.span ? "시세가 짧아 " + r.days + "거래일만 셈" : "", f.reg !== "all" && r.na ? "국면을 몰라 빠진 짝 " + r.na + "번" : ""].filter(Boolean).join(" / ");
}
function cxpNxdCsv(rows, o) {
  const f = o.nxd, P = v => (cxpNum(v) ? Number(v.toFixed(4)) + 0 : null);
  const out = [["ticker", "name", "type", "from", "to", "span", "regime", "regime_ref", "counted_trading_days", "autocorr_lag1", "autocorr_se", "autocorr_band_pm", "autocorr_read",
    "after_up_n", "after_up_rose", "after_up_pct", "after_up_ci95_lo_pct", "after_up_ci95_hi_pct", "after_down_n", "after_down_rose", "after_down_pct", "after_down_ci95_lo_pct", "after_down_ci95_hi_pct",
    "baseline_n", "baseline_rose", "baseline_pct", "variance_ratio_5d", "variance_ratio_z", "regime_missing_pairs", "note"]];
  const c = x => x || {};
  rows.forEach(r => out.push([r.sym, r.name || null, r.etf ? "ETF" : "주식", r.from || null, r.to || null, f.spanName, f.regName, f.reg === "all" ? null : f.rSym || null, r.days,
    r.ok ? P(r.rho) : null, r.ok ? P(r.se) : null, r.ok && cxpNum(r.se) ? P(f.z * r.se) : null, r.ok ? cxpNxdWord(r.word) : null,
    r.ok ? c(r.up).n : null, r.ok ? c(r.up).up : null, r.ok ? cxpR2(c(r.up).ratio) : null, r.ok ? cxpR2(c(r.up).lo) : null, r.ok ? cxpR2(c(r.up).hi) : null,
    r.ok ? c(r.down).n : null, r.ok ? c(r.down).up : null, r.ok ? cxpR2(c(r.down).ratio) : null, r.ok ? cxpR2(c(r.down).lo) : null, r.ok ? cxpR2(c(r.down).hi) : null,
    r.ok ? c(r.all).n : null, r.ok ? c(r.all).up : null, r.ok ? cxpR2(c(r.all).ratio) : null, r.ok ? P(r.vr) : null, r.ok ? P(r.vz) : null, f.reg !== "all" && r.ok ? r.na || 0 : null, cxpNxdNote(r, f) || null]));
  return out;
}
function cxpNxdLines(rows, o) {
  const f = o.nxd, L = [], part = (l, w) => w + " " + l.length + "개" + (l.length ? "(" + l.join(", ") + ")" : ""), isV = f.reg === "vhi" || f.reg === "vlo";
  L.push(o.scope + " 다음 날 이어짐 · 되돌림 견주기 — " + f.spanName + (f.span ? "(" + f.span + "거래일)" : "") + " · " + (f.reg === "all" ? "시장 국면 나누지 않음" : "전날 " + f.rSym + " " + f.regName + "인 날만") + " · " + o.sort,
    rows.length + "종목" + (f.last ? " · " + f.last + " 종가까지" : "") + " · 저장된 확정 일봉 · 실시간 아님", "");
  if (f.cn) L.push("1거래일 자기상관: " + part(f.cont, "이어지는 쪽") + ", " + part(f.rev, "되돌아가는 쪽") + ", " + part(f.none, "0 과 구분 안 됨") + ".",
    f.vrOut.length ? "5거래일 분산비가 1 과 구분된 종목: " + f.vrOut.join(", ") + "." : "5거래일 분산비는 모든 종목에서 1 과 구분되지 않음.", "");
  rows.forEach((r, i) => {
    L.push((i + 1) + ". " + r.sym + (r.name ? " " + r.name : "") + cxpKindTag(r));
    if (!r.ok) { L.push("   " + cxpNxdNote(r, f)); return; }
    L.push("   자기상관 " + cxpNxdSg(r.rho) + "(" + cxpNxdWord(r.word) + (cxpNum(r.se) ? ", ±" + (f.z * r.se).toFixed(2) + " 안이면 구분 안 됨" : "") + ")" + (f.reg === "all" ? "" : "[기간 전체]")
      + " · 분산비 " + (cxpNum(r.vr) ? r.vr.toFixed(2) : "–") + (cxpNum(r.vz) ? "(검정 " + cxpNxdSg(r.vz) + ")" : "") + (f.reg === "all" ? "" : "[기간 전체]"),
      "   다음 날 오른 비율 — 오른 날 뒤 " + cxpNxdCell(r.up, r.all && r.all.ratio) + " · 내린 날 뒤 " + cxpNxdCell(r.down, r.all && r.all.ratio) + " · " + (f.reg === "all" ? "모든 날" : "그 국면 모든 날") + " " + cxpNxdPer(r.all && r.all.ratio) + "(" + ((r.all && r.all.n) || 0) + "번)");
    const n = cxpNxdNote(r, f); if (n) L.push("   " + n);
  });
  L.push("", "하루 등락 = 전일 종가 → 그날 종가. 자기상관 = 하루 등락(기간 평균을 뺀 값)이 바로 전 거래일 등락과 같은 쪽이었던 정도(+ 이어짐 · − 되돌림), ±" + f.z + " × 이분산 강건 표준오차 안이면 \"구분 안 됨\". "
    + "오른 날 · 내린 날 뒤 = 그 다음 날 오른 비율과 센 번수, 95% 구간(윌슨)은 " + f.wmin + "번 이상일 때만, \"기준선 밖\" = 그 구간에 모든 날 비율이 들지 않음. "
    + "분산비 = 겹치는 5거래일 등락의 분산 ÷ (5 × 하루 등락의 분산), 1 보다 크면 이어짐 · 작으면 되돌림 쪽, 검정값 절댓값 " + f.z + " 미만이면 1 과 구분 안 됨. 최소 " + f.min + "거래일, 기간 · " + f.z + " 은 관습값으로 고정.");
  if (f.reg !== "all") L.push(isV ? "흔들림 국면 = 조건이 된 전날까지 " + f.rSym + " 최근 20거래일 하루 등락의 표준편차가 그날까지 1년(252거래일) 중앙값보다 크면 \"흔들림 큼\", 아니면 \"흔들림 작음\" — 그날까지의 값만 씀. 200일선 국면과 겹치는 날이 많아 서로 독립된 근거가 아님."
    : "시장 국면 = 조건이 된 전날 " + f.rSym + " 종가가 그날까지 200거래일 평균보다 위 · 아래 — 그날까지의 값만 씀.", "국면을 고르면 다음 날 오른 비율 세 칸만 그 국면 값이고(\"기준선\"도 그 국면 안), 자기상관 · 분산비는 이어진 거래일이 필요해 기간 전체 값. 국면을 나누면 표본이 줄어 범위가 넓어지고 차이가 우연일 수 있음.");
  L.push("셈은 차트 탭 \"오른 날 · 내린 날 다음 날\" 칸과 같음. 종목이 많으면 아무 경향이 없어도 몇 개는 우연히 범위를 넘을 수 있고(20개 중 1개꼴) 종목끼리 같이 움직여 서로 독립이 아님. 지난 기록을 센 것일 뿐 다음 날의 방향이나 확률이 아닙니다.");
  return L;
}
// ── 등락 분포 견주기 표 (2026-12-30 04:50 개발 작업, 04:31 메모의 이어 할 후보 "비교 탭 내보내기에 치우침 · 꼬리 두께") — "dst" (distcmp.js give 가 넘긴 줄 그대로) ──
// 새 계산 없음 — distcmp.js dscRow · dscCount(= retdist.js rtdStats · rtdPlace · rtdShape 셈)가 낸 값을 옮겨 적고 반올림만 한다(글: 화면과 같은 자릿수, CSV: 소수 둘째 · 넷째 자리).
// rows[{sym, ok, n, full, from, to, q5, q25, q50, q75, q95, mid, wide, last, lastFrom, place, below, above, out, t2, t2dn, e2, sd, mean, skew, kurt, ses, sek, far, skewX, kurtX, flip, esLo, esHi, esNLo, esNHi, esBoot, esBLoA, esBLoB, esBHiA, esBHiB}]
// 2026-12-30 06:50 개발 작업(06:31 메모의 이어 할 후보): 끝 5% 평균(esLo · esHi · 개수)을 글 · CSV 에 더함. 경계와의 차이는 q5 · q95 로 뺄셈만(cxpDstEs). 값이 없으면 "표본 부족"(개수는 있음) · "–"(개수도 없음).
// o.dst = {span 252|0, spanName, h 1|5|20, hName, min, k, day, n, narrow{sym, mid}, broad{…}, lo[], hi[], odd[], few[], part[], shaped, fat[], flip[]}
const cxpDstF2 = v => (cxpNum(v) ? (Math.abs(v) < 0.005 ? "" : v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(2) : "–");
const cxpDstSg = v => (cxpNum(v) ? (Math.abs(v) < 0.05 ? "" : v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(1) : "–");
// 화면(distcmp.js)과 같은 자리 반올림: 위로 더 큰 값이 있으면 100 대신 99, 아래로 더 작은 값이 있으면 0 대신 1
const cxpDstPlace = r => (!cxpNum(r.place) ? null : r.above > 0 && r.place >= 99.5 ? 99 : r.below > 0 && r.place < 0.5 ? 1 : Math.round(r.place));
// 끝 5% 평균 한쪽: {v 평균 | null, n 개수 | null, gap 경계와 차이(%p) | null}
function cxpDstEs(r, lo) {
  const v = lo ? r.esLo : r.esHi, n = lo ? r.esNLo : r.esNHi, q = lo ? r.q5 : r.q95;
  return { v: cxpNum(v) ? v : null, n: cxpNum(n) ? n : null, gap: cxpNum(v) && cxpNum(q) ? v - q : null };
}
// 2026-12-30 14:11 개발 작업(13:50 메모의 이어 할 후보): 끝 5% 평균의 묶어 다시 뽑은 범위(distcmp.js 가 넘긴 esBoot · esBLoA/B · esBHiA/B 그대로 — 새 계산 없음)
// 한쪽: {on 셌나(esBoot), a, b(가운데 95% 아래 · 위 끝) | null} — 끝 평균 자체가 없는 쪽은 on false
function cxpDstBoot(r, lo) {
  const v = lo ? r.esLo : r.esHi, a = lo ? r.esBLoA : r.esBHiA, b = lo ? r.esBLoB : r.esBHiB;
  if (!r.esBoot || !cxpNum(v)) return { on: false, a: null, b: null };
  return cxpNum(a) && cxpNum(b) ? { on: true, a, b } : { on: true, a: null, b: null };
}
// 글에 붙일 꼬리: "" (셀 수 없음) · ", 범위 못 셈" · ", 다시 뽑은 범위 −13.14% ~ −8.27%"
function cxpDstBootTxt(r, lo) {
  const B = cxpDstBoot(r, lo);
  return !B.on ? "" : B.a == null ? ", 범위 못 셈" : ", 다시 뽑은 범위 " + cxpPct(B.a, 2) + " ~ " + cxpPct(B.b, 2);
}
function cxpDstNote(r, f) {
  if (!r.ok) return "표본 부족: " + f.hName + " 등락을 " + r.n + "개밖에 셀 수 없음(" + f.min + "개 이상일 때 셈)";
  return [f.span && !r.full ? "기록이 고른 기간보다 짧아 " + r.n + "개만 셈" : "", f.k && r.to && r.to !== f.k ? "마지막 거래일이 다름(" + r.to + ") — 요약 셈에서 뺌" : ""].filter(Boolean).join(" / ");
}
function cxpDstCsv(rows, o) {
  const f = o.dst, P = v => (cxpNum(v) ? Number(v.toFixed(4)) + 0 : null);
  const out = [["ticker", "name", "type", "from", "to", "span", "horizon_trading_days", "count", "q5_pct", "q25_pct", "median_pct", "q75_pct", "q95_pct", "mid50_width_pp", "mid90_width_pp",
    "last_pct", "last_from", "last_place_pct", "last_outside", "mean_pct", "sd_pp", "beyond_2sd", "beyond_2sd_down", "expected_2sd_if_normal",
    "skew", "excess_kurtosis", "skew_se", "kurtosis_se", "farthest_pct", "skew_without_farthest", "kurtosis_without_farthest", "skew_sign_flips",
    "tail5_low_mean_pct", "tail5_low_count", "tail5_low_beyond_q5_pp", "tail5_high_mean_pct", "tail5_high_count", "tail5_high_beyond_q95_pp",
    "tail5_low_boot95_from_pct", "tail5_low_boot95_to_pct", "tail5_high_boot95_from_pct", "tail5_high_boot95_to_pct", "note"]];
  rows.forEach(r => { const k = r.ok && cxpNum(r.skew), el = cxpDstEs(r, true), eh = cxpDstEs(r, false), bl = cxpDstBoot(r, true), bh = cxpDstBoot(r, false);
    out.push([r.sym, r.name || null, r.etf ? "ETF" : "주식", r.ok ? r.from : null, r.ok ? r.to : null, f.spanName, f.h, r.n,
      r.ok ? cxpR2(r.q5) : null, r.ok ? cxpR2(r.q25) : null, r.ok ? cxpR2(r.q50) : null, r.ok ? cxpR2(r.q75) : null, r.ok ? cxpR2(r.q95) : null, r.ok ? cxpR2(r.mid) : null, r.ok ? cxpR2(r.wide) : null,
      r.ok ? cxpR2(r.last) : null, r.ok && f.h > 1 ? r.lastFrom || null : null, r.ok ? cxpDstPlace(r) : null, r.ok ? (r.out === "lo" ? "below_q5" : r.out === "hi" ? "above_q95" : "inside") : null,
      r.ok ? P(r.mean) : null, r.ok ? P(r.sd) : null, r.ok ? r.t2 : null, r.ok ? r.t2dn : null, r.ok ? cxpR2(r.e2) : null,
      k ? P(r.skew) : null, k ? P(r.kurt) : null, k ? P(r.ses) : null, k ? P(r.sek) : null, k ? cxpR2(r.far) : null, k ? P(r.skewX) : null, k ? P(r.kurtX) : null, k ? (r.flip ? "Y" : "N") : null,
      r.ok ? P(el.v) : null, r.ok ? el.n : null, r.ok ? P(el.gap) : null, r.ok ? P(eh.v) : null, r.ok ? eh.n : null, r.ok ? P(eh.gap) : null,
      r.ok ? P(bl.a) : null, r.ok ? P(bl.b) : null, r.ok ? P(bh.a) : null, r.ok ? P(bh.b) : null,
      cxpDstNote(r, f) || null]); });
  return out;
}
// 종목마다 끝 5% 평균 한 줄(화면 distcmp.js 칸과 같은 값, 글은 소수 둘째 자리)
function cxpDstEsLine(r) {
  const one = (e, lo) => (e.v == null ? (e.n == null ? "–" : "표본 부족(" + e.n + "개)") : cxpPct(e.v, 2) + "(" + e.n + "개" + (e.gap == null ? "" : " · 경계보다 " + Math.abs(e.gap).toFixed(2) + "%p 더 " + (lo ? "내림" : "오름")) + cxpDstBootTxt(r, lo) + ")");
  return "   끝 5% 평균 내림 쪽 " + one(cxpDstEs(r, true), true) + " · 오름 쪽 " + one(cxpDstEs(r, false), false);
}
function cxpDstLines(rows, o) {
  const f = o.dst, L = [], nm = a => (a && a.length ? "(" + a.join("·") + ")" : ""), many = f.h > 1;
  L.push(o.scope + " 등락 분포 견주기 — " + f.hName + " 등락 · " + f.spanName + (f.span ? "(등락 최근 " + f.span + "개)" : "(등락 전부)") + " · " + o.sort,
    rows.length + "종목" + (f.k ? " · " + f.k + " 종가까지" : "") + " · 저장된 확정 일봉 · 실시간 아님", "");
  if (f.n) {
    L.push("가운데 절반이 든 폭: " + (f.narrow.sym === f.broad.sym ? f.narrow.sym + " " + f.narrow.mid.toFixed(1) + "%p" : f.narrow.sym + " " + f.narrow.mid.toFixed(1) + "%p(가장 좁음) ~ " + f.broad.sym + " " + f.broad.mid.toFixed(1) + "%p(가장 넓음)") + ".");
    if (f.day) L.push("마지막 등락이 자기 기록의 아래 5% 밖 " + f.lo.length + "개" + nm(f.lo) + " · 위 5% 밖 " + f.hi.length + "개" + nm(f.hi) + " / " + f.day + "개.");
    if (f.shaped && !many) L.push("꼬리 두께가 표준오차의 2배를 넘는(종 모양보다 양 끝이 두꺼운) 종목 " + f.fat.length + "개 / " + f.shaped + "개.");
    if (f.flip.length) L.push("평균에서 가장 먼 " + (many ? "구간" : "날") + " 1개만 빼도 치우침 방향이 바뀌는 종목: " + f.flip.join("·") + "(그 하나에 끌린 숫자).");
    L.push("");
  }
  rows.forEach((r, i) => {
    L.push((i + 1) + ". " + r.sym + (r.name ? " " + r.name : "") + cxpKindTag(r) + " — " + r.n + "개");
    if (!r.ok) { L.push("   " + cxpDstNote(r, f)); return; }
    const p = cxpDstPlace(r);
    L.push("   절반의 폭 " + r.mid.toFixed(1) + "%p(" + cxpDstSg(r.q25) + " ~ " + cxpDstSg(r.q75) + "%) · 아홉의 폭 " + r.wide.toFixed(1) + "%p(" + cxpDstSg(r.q5) + " ~ " + cxpDstSg(r.q95) + "%)",
      "   마지막 " + (many && r.lastFrom ? r.lastFrom + " → " : "") + r.to + " " + cxpPct(r.last, 2) + "(" + p + "% 자리" + (r.out === "lo" ? " · 아래 5% 밖" : r.out === "hi" ? " · 위 5% 밖" : "") + ") · 2배 밖 " + r.t2 + "개(내림 쪽 " + r.t2dn + ", 종 모양이면 " + r.e2.toFixed(1) + ")",
      cxpNum(r.skew) ? "   치우침 " + cxpDstF2(r.skew) + " · 꼬리 두께 " + cxpDstF2(r.kurt) + "(표준오차 " + r.ses.toFixed(2) + " · " + r.sek.toFixed(2) + ") · 가장 먼 값 " + cxpPct(r.far, 2) + " 을 빼면 " + cxpDstF2(r.skewX) + " · " + cxpDstF2(r.kurtX) + (r.flip ? " — 치우침 방향이 바뀜" : "") : "   치우침 · 꼬리 두께 –",
      cxpDstEsLine(r));
    const n = cxpDstNote(r, f); if (n) L.push("   " + n);
  });
  L.push("", (many ? f.hName + " 등락 = " + f.h + "거래일 전 종가 대비 그날 종가. " : "하루 등락 = 전일 종가 대비 그날 종가(정규장 종가끼리). ")
    + "절반의 폭 = 아래 25% 자리 값과 위 25% 자리 값 사이 너비(괄호 = 그 범위), 아홉의 폭 = 아래 5% 와 위 5% 자리 사이. 자리 = 마지막 등락이 같은 종목의 다른 값들 가운데 아래에서 몇 % 인지(0% = 가장 크게 내린 쪽). "
    + "2배 밖 = 평균에서 표준편차의 2배 넘게 벗어난 개수(종 모양이면 전체의 4.55%). 치우침(왜도) = 0 이면 좌우 대칭, 음수면 내린 쪽 꼬리가 긺 · 꼬리 두께(초과 첨도) = 종 모양이면 0, 클수록 아주 큰 움직임이 잦았음(둘 다 표본 보정값). 큰 값 하나에 크게 흔들려 가장 먼 값 1개를 뺀 값을 함께 적음. "
    + "끝 5% 평균 = 아래 5% 자리 값 이하였던 값들(위 쪽은 위 5% 자리 이상)의 평균 — 경계 너머로 갔을 때 평균 얼마나 더 갔나(끝 값이 10개 미만이면 표본 부족). 최소 " + f.min + "개.");
  const bt = rows.filter(r => r.ok && (cxpDstBoot(r, true).on || cxpDstBoot(r, false).on)).length;
  if (bt) L.push("다시 뽑은 범위 = 등락을 이어진 묶음(" + Math.max(20, 2 * f.h) + "개)으로 1,000번 다시 뽑아 끝 5% 평균을 다시 잰 가운데 95%(" + bt + "종목). 끝에 든 값이 적어 한두 " + (many ? "구간" : "날")
    + "에 크게 흔들리는 만큼을 보일 뿐, 지난 한 시기를 다시 뽑은 것이라 겪지 않은 장세는 담지 못하고 종목 사이 차이의 범위는 세지 않았습니다. \"범위 못 셈\" = 다시 뽑은 벌 가운데 끝 값이 10개를 못 채운 벌이 많음. 셈은 차트 탭 · 비교 탭 표와 같은 값.");
  if (many) L.push(f.hName + " 등락은 하루씩 옮겨 가며 센 것이라 서로 겹칩니다(겹치지 않게 세면 개수의 약 1/" + f.h + "). 그래서 표준오차를 믿기 어려워 \"두껍다\"는 판단은 적지 않았습니다.");
  L.push("셈은 차트 탭 \"분포\" 칸과 같음. 종목끼리 같이 움직여 \"N개\"는 서로 독립인 셈이 아님. 지난 기록을 센 것일 뿐 앞으로의 등락 범위나 확률이 아닙니다.");
  return L;
}
// ── 올해 들어 · 분기별 표 (2026-12-30 17:10 개발 작업) ──
// ytdcmp.js paint 가 "ytd" 로 넘긴다. o.ytd = {view "y"|"q", yKey("2026"), yl("올해"|"26년"), now, last(마지막 시세일), base(견주는 종목 이름), B({r, baseD, d}|null), qKeys, sum(화면 요약 글)}
// rows[{sym, date, ok, isBase, r, whole, diff, mdd, fromHi, y{base, baseD, c, d, d0, mddA, mddB, hiC, hiD}|null, q[{r, whole, last, base, baseD, c, d, d0, days}|null]}]
// 새 계산은 없다 — ytcRow · ytvCalc 가 낸 값을 옮겨 적고 반올림만 한다(글: 화면과 같은 소수 첫째 자리, CSV: 소수 둘째 자리 · 가격은 달러 소수 둘째 자리).
const cxpYtdQn = k => k.slice(2, 4) + "년 " + k.slice(6) + "분기";
const cxpYtdPp = v => (!cxpNum(v) ? "–" : Math.abs(v) < 0.05 ? "같음" : (v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(1) + "%p");
// 분기 칸 하나의 모양: full(온전한 석 달) · from_mid(기록이 분기 중간에 시작) · to_last(저장된 마지막 분기, 끝났는지 모름)
const cxpYtdSpan = p => (!p ? null : !p.whole ? "from_mid" : p.last ? "to_last" : "full");
function cxpYtdNote(r, f) {
  if (!r.ok) return "저장 일봉이 2일 미만이라 셀 수 없음";
  if (f.view === "q") { const a = []; (r.q || []).forEach((p, i) => { if (!p) a.push(cxpYtdQn(f.qKeys[i]) + " 기록 없음"); else if (!p.whole) a.push(cxpYtdQn(f.qKeys[i]) + "는 " + p.d0 + " 부터"); }); return a.join(" · "); }
  if (r.r == null) return f.yKey + "년 시세가 저장돼 있지 않음(마지막 시세일 " + r.date + ")";
  const a = []; if (!r.whole) a.push("기록이 " + r.y.d0 + " 부터라 온전한 " + f.yl + " 값 아님"); if (f.B && !r.isBase && r.diff == null) a.push(f.base + " 와 기준일 · 마지막 날이 달라 견주지 않음"); return a.join(" · ");
}
function cxpYtdCsv(rows, o) {
  const f = o.ytd, P = v => (cxpNum(v) ? Number(v.toFixed(2)) + 0 : null);
  if (f.view === "q") {
    const out = [["ticker", "name", "type"].concat(...f.qKeys.map(k => [k + "_pct", k + "_from_close_date", k + "_to_close_date", k + "_span"]), ["note"])];
    rows.forEach(r => out.push([r.sym, r.name || null, r.etf ? "ETF" : "주식"].concat(...f.qKeys.map((k, i) => { const p = r.ok ? r.q[i] : null; return p ? [cxpR2(p.r), p.baseD, p.d, cxpYtdSpan(p)] : [null, null, null, null]; }), [cxpYtdNote(r, f) || null])));
    return out;
  }
  const out = [["ticker", "name", "type", "base_date", "base_close", "last_date", "last_close", "ytd_pct", "whole_year"].concat(f.B ? ["vs_" + f.base + "_pp"] : [], ["year_max_drawdown_pct", "mdd_peak_date", "mdd_trough_date", "year_high_close", "year_high_date", "from_year_high_pct", "note"])];
  rows.forEach(r => { const y = r.ok && r.r != null ? r.y : null;
    out.push([r.sym, r.name || null, r.etf ? "ETF" : "주식"].concat(y ? [y.baseD, P(y.base), y.d, P(y.c), cxpR2(r.r), r.whole ? "yes" : "no"] : [null, null, r.date || null, null, null, null],
      f.B ? [r.isBase ? 0 : y ? cxpR2(r.diff) : null] : [], y ? [y.mddA ? cxpR2(r.mdd) : 0, y.mddA || null, y.mddB || null, P(y.hiC), y.hiD, cxpR2(r.fromHi)] : [null, null, null, null, null, null], [cxpYtdNote(r, f) || null])); });
  return out;
}
function cxpYtdLines(rows, o) {
  const f = o.ytd, L = [], ymd = d => d.slice(2).replace(/-/g, "/"), md = d => +d.slice(5, 7) + "/" + +d.slice(8, 10), usd = v => "$" + v.toFixed(2), pl = f.now ? "작년" : "앞 해";
  if (f.view === "q") {
    L.push(o.scope + " 분기별 등락 — " + o.sort, rows.length + "종목 · " + cxpYtdQn(f.qKeys[0]) + " ~ " + cxpYtdQn(f.qKeys[f.qKeys.length - 1]) + "(" + f.last + " 종가까지) · 저장된 확정 일봉 종가 · 실시간 아님", "", f.sum, "");
    rows.forEach((r, i) => { L.push((i + 1) + ". " + r.sym + (r.name ? " " + r.name : ""));
      if (!r.ok) { L.push("   저장 일봉이 2일 미만이라 셀 수 없음"); return; }
      L.push("   " + f.qKeys.map((k, j) => { const p = r.q[j]; if (!p) return k.slice(6) + "분기 기록 없음"; const e = [p.whole ? "" : md(p.d0) + " 부터", p.last && p.d !== f.last ? md(p.d) + " 까지" : ""].filter(Boolean).join(" · "); return k.slice(6) + "분기 " + cxpPct(p.r, 1) + (e ? "(" + e + ")" : ""); }).join(" · ")); });
    L.push("", "분기 = 1~3월 · 4~6월 · 7~9월 · 10~12월, 분기 등락 = 앞 분기 마지막 거래일 종가에서 그 분기 마지막 종가까지. 맨 끝 분기(" + cxpYtdQn(f.qKeys[f.qKeys.length - 1]) + ")는 끝났는지 알 수 없어 " + f.last + " 종가까지 값. \"부터\" = 기록이 분기 중간에 시작돼 온전한 석 달이 아님. 분기가 몇 개뿐이라 표본이 매우 적고, 종목끼리 같이 움직여 \"N개\"는 서로 독립인 셈이 아님. 셈은 비교 탭 · 차트 탭 \"올해\" 칸과 같음. 지난 기록일 뿐 다음 분기의 방향을 뜻하지 않음.");
    return L;
  }
  L.push(o.scope + " " + f.yl + " 들어 등락 — " + o.sort, rows.length + "종목 · " + f.last + " 종가까지 · 저장된 확정 일봉 종가 · 실시간 아님");
  if (f.B) L.push("견주는 쪽: " + f.base + " " + f.yl + " 들어 " + cxpPct(f.B.r, 1) + "(" + f.B.baseD + " 종가 → " + f.B.d + " 종가)");
  L.push("", f.sum, "");
  rows.forEach((r, i) => { L.push((i + 1) + ". " + r.sym + (r.name ? " " + r.name : ""));
    if (!r.ok || r.r == null) { L.push("   " + cxpYtdNote(r, f)); return; }
    const y = r.y;
    L.push("   " + f.yl + " 들어 " + cxpPct(r.r, 1) + "(" + (r.whole ? ymd(y.baseD) + " 종가 " : md(y.d0) + " 부터, " + ymd(y.baseD) + " 종가 ") + usd(y.base) + " → " + ymd(y.d) + " " + usd(y.c) + ")"
      + (f.B ? (r.isBase ? " · 견주는 기준" : " · " + f.base + " 대비 " + (r.diff == null ? "– (기준일 다름)" : cxpYtdPp(r.diff))) : ""),
      "   " + f.yl + " 낙폭 " + (y.mddA ? cxpPct(r.mdd, 1) + "(" + ymd(y.mddA) + " → " + ymd(y.mddB) + ")" : "없음") + " · 지금 " + f.yl + " 고점에서 " + cxpPct(r.fromHi, 1) + "(고점 종가 " + usd(y.hiC) + " " + ymd(y.hiD) + ")");
    const n = cxpYtdNote(r, f); if (n) L.push("   " + n); });
  L.push("", f.yl + " 들어 = " + pl + " 마지막 거래일 종가에서 저장된 마지막 종가까지의 등락(흔히 YTD 라고 부르는 값). "
    + (f.B ? f.base + " 대비 = 그 종목 등락 − " + f.base + " 등락(뺄셈, %p) — 기준일과 마지막 날이 " + f.base + " 와 같은 종목만. " : "")
    + f.yl + " 낙폭 = " + f.yl + " 안에서 종가가 그때까지 가장 높은 값(시작 기준 종가 포함)에서 가장 많이 내려온 폭, 고점에서 = 마지막 종가가 " + f.yl + " 가장 높은 종가보다 얼마나 아래인지(장중 고가 · 저가는 쓰지 않음). "
    + "레버리지 ETF 는 따라가는 지수보다 크게 나옴. 종목끼리 같이 움직여 \"N개\"는 서로 독립인 셈이 아님. 셈은 비교 탭 · 차트 탭 \"올해\" 칸과 같음. 지난 기록일 뿐 남은 기간의 방향을 뜻하지 않음.");
  return L;
}
// ── 거래량 많았던 날 뒤 움직임 견주기 표 (2026-12-30 17:31 개발 작업, 17:10 메모의 다음 후보 "내보내기가 없는 비교 탭 표") — "vsp" (volcmp.js give 가 넘긴 줄 그대로) ──
// 새 계산 없음 — volcmp.js vscRow · vscPack(= volspike.js vspTable 셈)이 낸 값을 옮겨 적고 반올림만 한다(글: 화면과 같은 자릿수, CSV: 소수 둘째 자리 · 배수 넷째 자리).
// rows[{sym, date, have, few, n, up, down, h, med, mean, spN, ratio, wait, allMed, allN, allRatio, gap, apN, apRatio, ci[lo, hi](0~1)|null, lastD, lastX, lastR, ago}]
// o.vsp = {span 252|0, spanName, h 1|5|20, nmin, avg 20, times 2, last, sum(화면 요약 글 그대로)}
const cxpVspPct = v => (cxpNum(v) ? (Math.abs(v) < 0.05 ? "" : v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(1) + "%" : "–");
const cxpVspPer = v => (cxpNum(v) ? Math.round(v * 100) + "%" : "–");
const cxpVspPp = v => (cxpNum(v) ? (Math.abs(v) < 0.05 ? "" : v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(1) + "%p" : "–");
function cxpVspNote(r, f) {
  if (r.few) return "저장 일봉이 " + r.have + "일뿐이라 직전 " + f.avg + "일 평균을 아직 못 셈";
  if (!r.n) return "센 기간에 거래량 많았던 날 없음";
  return [f.last && r.date && r.date !== f.last ? "마지막 거래일이 다름(" + r.date + ")" : "", r.spN && r.apN < f.nmin ? "표본 부족(겹치지 않는 날 " + r.apN + "번)" : "", !r.spN ? f.h + "거래일 뒤가 아직 안 지남" : "",
    r.wait ? f.h + "거래일 뒤를 기다리는 날 " + r.wait + "번은 뺌" : ""].filter(Boolean).join(" / ");
}
function cxpVspCsv(rows, o) {
  const f = o.vsp, X = v => (cxpNum(v) ? Number(v.toFixed(4)) + 0 : null), P = v => (cxpNum(v) ? cxpR2(v * 100) : null), ok = r => !r.few && r.n > 0;
  const out = [["ticker", "name", "type", "last_date", "span", "days_ahead", "high_volume_days", "hv_days_up", "hv_days_down",
    "after_hv_n", "after_hv_median_pct", "after_hv_mean_pct", "after_hv_rose_pct", "after_hv_waiting", "all_days_n", "all_days_median_pct", "all_days_rose_pct", "median_gap_pp",
    "apart_n", "apart_rose_pct", "apart_ci95_lo_pct", "apart_ci95_hi_pct", "latest_hv_date", "latest_hv_x_avg", "latest_hv_day_pct", "latest_hv_trading_days_ago", "note"]];
  rows.forEach(r => out.push([r.sym, r.name || null, r.etf ? "ETF" : "주식", r.date || null, f.spanName, f.h, r.few ? null : r.n, ok(r) ? r.up : null, ok(r) ? r.down : null,
    ok(r) ? r.spN : null, ok(r) ? cxpR2(r.med) : null, ok(r) ? cxpR2(r.mean) : null, ok(r) ? P(r.ratio) : null, ok(r) ? r.wait : null,
    ok(r) ? r.allN : null, ok(r) ? cxpR2(r.allMed) : null, ok(r) ? P(r.allRatio) : null, ok(r) ? cxpR2(r.gap) : null,
    ok(r) ? r.apN : null, ok(r) ? P(r.apRatio) : null, ok(r) && r.ci ? P(r.ci[0]) : null, ok(r) && r.ci ? P(r.ci[1]) : null,
    ok(r) ? r.lastD : null, ok(r) ? X(r.lastX) : null, ok(r) ? cxpR2(r.lastR) : null, ok(r) ? r.ago : null, cxpVspNote(r, f) || null]));
  return out;
}
function cxpVspLines(rows, o) {
  const f = o.vsp, L = [];
  L.push(o.scope + " 거래량 많았던 날 뒤 움직임 견주기 — " + f.spanName + (f.span ? "(" + f.span + "거래일)" : "") + " · " + f.h + "거래일 뒤 · " + o.sort,
    rows.length + "종목" + (f.last ? " · " + f.last + " 종가까지" : "") + " · 저장된 확정 일봉 · 실시간 아님", "");
  if (f.sum) L.push(f.sum, "");
  rows.forEach((r, i) => {
    L.push((i + 1) + ". " + r.sym + (r.name ? " " + r.name : "") + cxpKindTag(r));
    if (r.few || !r.n) { L.push("   " + cxpVspNote(r, f)); return; }
    L.push("   많은 날 " + r.n + "번(그날 오름 " + r.up + " · 내림 " + r.down + ") · 최근 " + r.lastD + " 평소의 " + (cxpNum(r.lastX) ? r.lastX.toFixed(1) : "–") + "배, 그날 " + cxpVspPct(r.lastR) + (r.ago != null ? ", 그 뒤 " + r.ago + "거래일" : ""),
      "   " + f.h + "거래일 뒤 가운데 값 — 많은 날 뒤 " + (r.spN ? cxpVspPct(r.med) + "(" + r.spN + "번, 오른 " + cxpVspPer(r.ratio) + ", 평균 " + cxpVspPct(r.mean) + ")" : "아직") + " · 모든 날 " + cxpVspPct(r.allMed) + "(" + r.allN + "번, 오른 " + cxpVspPer(r.allRatio) + ")"
        + (cxpNum(r.gap) ? " · 차이 " + cxpVspPp(r.gap) : ""),
      "   서로 " + f.h + "거래일 이상 떨어진 날 " + r.apN + "번" + (r.ci ? " · 오른 " + cxpVspPer(r.apRatio) + "(95% " + cxpVspPer(r.ci[0]) + "~" + cxpVspPer(r.ci[1]) + ")" : " — 구간 계산 안 함(" + f.nmin + "번 미만)"));
    const n = cxpVspNote(r, f); if (n) L.push("   " + n);
  });
  L.push("", "거래량 많았던 날 = 그날 거래량이 그날을 뺀 직전 " + f.avg + "거래일 평균의 " + f.times + "배 이상. " + f.h + "거래일 뒤 = 그날 종가에서 " + f.h + "거래일 뒤 종가까지 등락의 가운데 값, 모든 날 = 같은 기간 모든 날의 같은 값(견줄 기준), 차이 = 많은 날 뒤 − 모든 날. "
    + "95% 구간(윌슨)은 서로 겹치지 않는 날이 " + f.nmin + "번 이상일 때만. 거래량 많은 날은 몰려 나오고 종목끼리 같이 움직여 서로 독립이 아님. 셈은 차트 탭 \"거래량 많았던 날 뒤 움직임\" 칸과 같음. 지난 기록을 센 것일 뿐 앞으로의 방향이나 확률이 아닙니다.");
  return L;
}
// ── 신고가 · 신저가 견주기 표 (2026-12-30 18:50 개발 작업, 18:31 메모의 다음 후보 "내보내기가 없는 비교 탭 표" 중 hilocmp) — "hlc" (hilocmp.js give 가 넘긴 줄 그대로) ──
// 새 계산 없음 — hilocmp.js hlcRow · hlcPack(= hilo.js hilTable 셈)이 낸 값을 옮겨 적고 반올림만 한다(글: 화면과 같은 자릿수, CSV: 소수 둘째 자리).
// rows[{sym, date, have, ready, h, k, total, fromHi, fromLo, hi, hiD, lo, loD, c, nHi, nLo, cnt, lastD, ago, med, mean, spN, ratio, wait, allMed, allN, allRatio, gap, apN, apRatio, ci[lo, hi](0~1)|null}]
// o.hlc = {span 63|252, spanName "3개월"|"1년", h 1|5|20, k 1|-1, kw "신고가"|"신저가", nmin, last, sum(화면 요약 글 그대로)}
const cxpHlcPct = v => (cxpNum(v) ? (Math.abs(v) < 0.05 ? "" : v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(1) + "%" : "–");
const cxpHlcPer = v => (cxpNum(v) ? Math.round(v * 100) + "%" : "–");
const cxpHlcPp = v => (cxpNum(v) ? (Math.abs(v) < 0.05 ? "" : v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(1) + "%p" : "–");
const cxpHlcUsd = v => (cxpNum(v) ? "$" + v.toFixed(2) : "–");
function cxpHlcNote(r, f) {
  if (!r.ready) return "저장 일봉이 " + r.have + "거래일뿐이라 직전 " + f.span + "거래일(" + f.spanName + ") 최고·최저 종가를 아직 셀 수 없음";
  if (!r.cnt) return "센 기간에 " + f.kw + " 날 없음";
  return [f.last && r.date && r.date !== f.last ? "마지막 거래일이 다름(" + r.date + ")" : "", r.spN && r.apN < f.nmin ? "표본 부족(겹치지 않는 날 " + r.apN + "번)" : "", !r.spN ? f.h + "거래일 뒤가 아직 안 지남" : "",
    r.wait ? f.h + "거래일 뒤를 기다리는 날 " + r.wait + "번은 뺌" : ""].filter(Boolean).join(" / ");
}
function cxpHlcCsv(rows, o) {
  const f = o.hlc, P = v => (cxpNum(v) ? cxpR2(v * 100) : null), ok = r => r.ready, hv = r => r.ready && r.cnt > 0;
  const out = [["ticker", "name", "type", "last_date", "span", "span_trading_days", "after_kind", "days_ahead", "last_close", "span_high_close", "span_high_date", "from_high_pct", "span_low_close", "span_low_date", "from_low_pct",
    "counted_days", "new_high_days", "new_low_days", "kind_days", "latest_kind_date", "latest_kind_trading_days_ago",
    "after_kind_n", "after_kind_median_pct", "after_kind_mean_pct", "after_kind_rose_pct", "after_kind_waiting", "all_days_n", "all_days_median_pct", "all_days_rose_pct", "median_gap_pp",
    "apart_n", "apart_rose_pct", "apart_ci95_lo_pct", "apart_ci95_hi_pct", "note"]];
  rows.forEach(r => out.push([r.sym, r.name || null, r.etf ? "ETF" : "주식", r.date || null, f.spanName, f.span, f.k > 0 ? "new_high" : "new_low", f.h,
    ok(r) ? cxpR2(r.c) : null, ok(r) ? cxpR2(r.hi) : null, ok(r) ? r.hiD : null, ok(r) ? cxpR2(r.fromHi) : null, ok(r) ? cxpR2(r.lo) : null, ok(r) ? r.loD : null, ok(r) ? cxpR2(r.fromLo) : null,
    ok(r) ? r.total : null, ok(r) ? r.nHi : null, ok(r) ? r.nLo : null, ok(r) ? r.cnt : null, hv(r) ? r.lastD : null, hv(r) ? r.ago : null,
    hv(r) ? r.spN : null, hv(r) ? cxpR2(r.med) : null, hv(r) ? cxpR2(r.mean) : null, hv(r) ? P(r.ratio) : null, hv(r) ? r.wait : null,
    ok(r) ? r.allN : null, ok(r) ? cxpR2(r.allMed) : null, ok(r) ? P(r.allRatio) : null, hv(r) ? cxpR2(r.gap) : null,
    hv(r) ? r.apN : null, hv(r) ? P(r.apRatio) : null, hv(r) && r.ci ? P(r.ci[0]) : null, hv(r) && r.ci ? P(r.ci[1]) : null, cxpHlcNote(r, f) || null]));
  return out;
}
function cxpHlcLines(rows, o) {
  const f = o.hlc, L = [];
  L.push(o.scope + " 신고가 · 신저가 견주기 — " + f.spanName + "(" + f.span + "거래일) 최고·최저 · " + f.kw + " 날 뒤 · " + f.h + "거래일 뒤 · " + o.sort,
    rows.length + "종목" + (f.last ? " · " + f.last + " 종가까지" : "") + " · 저장된 확정 일봉 · 실시간 아님", "");
  if (f.sum) L.push(f.sum, "");
  rows.forEach((r, i) => {
    L.push((i + 1) + ". " + r.sym + (r.name ? " " + r.name : "") + cxpKindTag(r));
    if (!r.ready) { L.push("   " + cxpHlcNote(r, f)); return; }
    L.push("   마지막 " + cxpHlcUsd(r.c) + " · 최고 " + cxpHlcUsd(r.hi) + "(" + r.hiD + ")에서 " + cxpHlcPct(r.fromHi) + " · 최저 " + cxpHlcUsd(r.lo) + "(" + r.loD + ")에서 " + cxpHlcPct(r.fromLo),
      "   센 " + r.total + "거래일 중 신고가 " + r.nHi + "번 · 신저가 " + r.nLo + "번" + (r.cnt ? " · 마지막 " + f.kw + " " + r.lastD + (r.ago ? "(" + r.ago + "거래일 전)" : "(마지막 날)") : ""));
    if (!r.cnt) { L.push("   " + cxpHlcNote(r, f) + " · 모든 날 " + f.h + "거래일 뒤 가운데 값 " + cxpHlcPct(r.allMed) + "(" + r.allN + "번, 오른 " + cxpHlcPer(r.allRatio) + ")"); return; }
    L.push("   " + f.h + "거래일 뒤 가운데 값 — " + f.kw + " 날 뒤 " + (r.spN ? cxpHlcPct(r.med) + "(" + r.spN + "번, 오른 " + cxpHlcPer(r.ratio) + ", 평균 " + cxpHlcPct(r.mean) + ")" : "아직") + " · 모든 날 " + cxpHlcPct(r.allMed) + "(" + r.allN + "번, 오른 " + cxpHlcPer(r.allRatio) + ")"
        + (cxpNum(r.gap) ? " · 차이 " + cxpHlcPp(r.gap) : ""),
      "   서로 " + f.h + "거래일 이상 떨어진 날 " + r.apN + "번" + (r.ci ? " · 오른 " + cxpHlcPer(r.apRatio) + "(95% " + cxpHlcPer(r.ci[0]) + "~" + cxpHlcPer(r.ci[1]) + ")" : " — 구간 계산 안 함(" + f.nmin + "번 미만)"));
    const n = cxpHlcNote(r, f); if (n) L.push("   " + n);
  });
  L.push("", "최고 · 최저 = 마지막 날을 포함한 최근 " + f.span + "거래일(" + f.spanName + ")의 가장 높은 · 낮은 종가(장중 고가 · 저가가 아님). 신고가 날 = 그날 종가가 그날을 뺀 직전 " + f.span + "거래일의 가장 높은 종가보다 높았던 날, 신저가 날 = 가장 낮은 종가보다 낮았던 날. "
    + f.h + "거래일 뒤 = 그날 종가에서 " + f.h + "거래일 뒤 종가까지 등락의 가운데 값, 모든 날 = 직전 " + f.span + "거래일이 모인 뒤 모든 날의 같은 값(견줄 기준), 차이 = " + f.kw + " 날 뒤 − 모든 날. "
    + "95% 구간(윌슨)은 서로 겹치지 않는 날이 " + f.nmin + "번 이상일 때만. 신고가 · 신저가는 몰려 나오고 종목끼리 같이 움직여 서로 독립이 아님. 셈은 차트 탭 \"신고가 · 신저가 뒤 움직임\" 칸과 같음. 지난 기록을 센 것일 뿐 앞으로의 방향이나 확률이 아닙니다.");
  return L;
}
// ── 원화로 보면 표 (2026-12-30 20:50 개발 작업, 20:31 메모의 다음 후보 "내보내기가 없는 비교 탭 표" 중 krwcmp) — "krc" (krwcmp.js give 가 넘긴 줄)
// 새 계산 없음 — krwcmp.js krcRow · krcPack(= krwview.js krwAlign · krwSplit 셈)이 낸 값을 옮겨 적고 반올림만 한다(글: 등락 소수 둘째 · 환율 소수 첫째 · 원은 정수, CSV: 소수 둘째 자리).
// rows[{sym, ok, days, last, f, usd, won, from, to, stock, fx, krw, diff, f0, f1, odd, late}]
// o.krc = {n 22|63|126|252, spanName, base {from,to,f0,f1,fx}|null, fxLast, fxSource, fxAt, down[], up[], sum(화면 요약 글 그대로)}
const cxpKrcPct = (v, p) => (cxpNum(v) ? (v > 0 ? "+" : v < 0 ? "\u2212" : "") + Math.abs(v).toFixed(2) + (p ? "%p" : "%") : "–");
const cxpKrcRate = v => (cxpNum(v) ? v.toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + "원" : "–");
const cxpKrcWon = v => (cxpNum(v) ? Math.round(v).toLocaleString("en-US") + "원" : "–");
function cxpKrcNote(r, f) {
  if (!r.ok) return r.days ? "환율과 날짜가 맞는 시세가 " + r.days + "거래일뿐이라 " + f.spanName + " 등락을 셀 수 없음" : "날짜가 맞는 환율 없음";
  const L = [];
  if (r.odd) L.push("기간이 다름(" + r.from + " → " + r.to + ")");
  if (r.late) L.push("환율 자료가 " + f.fxLast + "까지라 그 뒤 시세는 빼고 셈");
  return L.join(" · ");
}
function cxpKrcCsv(rows, o) {
  const f = o.krc || { n: null, spanName: "", fxLast: null }, P = v => (cxpNum(v) ? cxpR2(v) : null), yn = v => (v == null ? null : v ? "yes" : "no");
  const out = [["ticker", "name", "type", "span_days", "span_label", "aligned_days", "from", "to", "usd_change_pct", "fx_change_pct", "krw_change_pct", "diff_pp",
    "usdkrw_from", "usdkrw_to", "last_date", "last_close_usd", "last_usdkrw", "one_share_krw", "same_period_as_most", "fx_data_ends_early", "note"]];
  rows.forEach(r => out.push([r.sym, r.name || null, r.etf ? "ETF" : "주식", f.n, f.spanName, r.days, r.from, r.to, P(r.stock), P(r.fx), P(r.krw), P(r.diff),
    P(r.f0), P(r.f1), r.last, P(r.usd), P(r.f), cxpNum(r.won) ? Math.round(r.won) : null, r.ok ? yn(!r.odd) : null, yn(r.late), cxpKrcNote(r, f) || null]));
  return out;
}
function cxpKrcLines(rows, o) {
  const f = o.krc, L = [];
  if (!f) return [o.scope + " 원화로 보면 — 셀 수 있는 종목이 없습니다."];
  const B = f.base;
  L.push(o.scope + " 원화로 보면 — 최근 " + f.spanName + "(" + f.n + "거래일 전 종가와 견줌) · " + o.sort,
    rows.length + "종목" + (B ? " · " + B.from + " → " + B.to + " · 1달러 " + cxpKrcRate(B.f0) + " → " + cxpKrcRate(B.f1) + "(환율만 " + cxpKrcPct(B.fx) + ")" : "") + " · 저장된 확정 일봉 · 실시간 아님", "");
  if (f.sum) L.push(f.sum, "");
  if (f.down && f.down.length) L.push("달러로는 올랐지만 원화로는 내린 종목: " + f.down.join(", "));
  if (f.up && f.up.length) L.push("달러로는 내렸지만 원화로는 오른 종목: " + f.up.join(", "));
  if ((f.down && f.down.length) || (f.up && f.up.length)) L.push("");
  rows.forEach((r, i) => {
    L.push((i + 1) + ". " + r.sym + (r.name ? " " + r.name : "") + cxpKindTag(r));
    if (r.ok) L.push("   주가(달러) " + cxpKrcPct(r.stock) + " · 원화 기준 " + cxpKrcPct(r.krw) + " · 차이(환율 때문) " + cxpKrcPct(r.diff, true) + " · 환율 " + cxpKrcPct(r.fx) + "(" + cxpKrcRate(r.f0) + " → " + cxpKrcRate(r.f1) + ")");
    if (cxpNum(r.won)) L.push("   1주 " + cxpKrcWon(r.won) + " = " + r.last + " 종가 $" + r.usd.toFixed(2) + " × " + cxpKrcRate(r.f) + (r.ok ? " · 기간 " + r.from + " → " + r.to : ""));
    const n = cxpKrcNote(r, f); if (n) L.push("   " + n);
  });
  L.push("", "원화 기준 = (1 + 주가 등락률) × (1 + 환율 변화) − 1. 차이 = 원화 기준 − 주가(많이 오른 종목일수록 같은 환율에도 %p 차이가 커짐). 1주 = 마지막 저장 종가 × 그날 환율(지금 가격 아님). "
    + "환율은 시세 날짜와 같은 날(없으면 앞 4일 안) 값을 씀. 셈은 차트 탭 \"원화로 보면\" 칸 · 비교 탭 표와 같음. 환전 수수료 · 세금 · 배당은 넣지 않음.",
    "환율: " + (f.fxSource || "출처 미확인") + "(" + (f.fxAt || "시각 미확인") + " 한국시간 저장, " + (f.fxLast || "?") + "까지). 지난 기록을 셈한 것일 뿐 환율 · 주가 예측이나 환전 시점 · 매수 · 매도 추천이 아닙니다.");
  return L;
}
// ── 섞어 담았다면 표 (2026-12-30 21:10 개발 작업, 20:50 메모의 다음 후보 "내보내기가 없는 비교 탭 표" 마지막 mixcmp) — "mxc" (mixcmp.js give 가 넘긴 줄)
// 새 계산 없음 — mixcmp.js mxcCalc · mxcPack 이 낸 값을 옮겨 적고 반올림만 한다(글: 비중 정수 · 등락 소수 둘째, CSV: 소수 둘째 자리).
// rows[{sym, w, on, short, ok, w0, w1, r, mdd, vol, add}] (화면 표 순서 = 관심종목 순서)
// o.mxc = {n 63|126|252, spanName, ok, why, short[], from, to, r, mdd {pct,peakD,troughD,rec}|null, vol, mddAvg, volAvg, base {sym,r,mdd,vol}|null, saved, sum(화면 요약 글 그대로)}
const cxpMxcPct = (v, p) => (cxpNum(v) ? (v > 0 ? "+" : v < 0 ? "\u2212" : "") + Math.abs(v).toFixed(2) + (p ? "%p" : "%") : "–");
function cxpMxcNote(r) {
  if (!r.on) return "몫 0 — 섞지 않음";
  if (r.short) return "저장 일봉이 짧아 빼고 셈";
  if (!r.ok) return "셀 수 없음";
  return "";
}
function cxpMxcCsv(rows, o) {
  const f = o.mxc || { n: null, spanName: "" }, P = v => (cxpNum(v) ? cxpR2(v) : null), B = f.base, M = f.mdd;
  const out = [["ticker", "name", "type", "span_days", "span_label", "from", "to", "shares", "weight_start_pct", "weight_end_pct", "alone_change_pct", "alone_max_drawdown_pct", "alone_volatility_pct", "contribution_pp",
    "mix_change_pct", "mix_max_drawdown_pct", "mix_volatility_pct", "avg_alone_drawdown_pct", "avg_alone_volatility_pct", "base_ticker", "base_change_pct", "base_max_drawdown_pct", "base_volatility_pct", "note"]];
  rows.forEach(r => out.push([r.sym, r.name || null, r.etf ? "ETF" : "주식", f.n, f.spanName, f.ok ? f.from : null, f.ok ? f.to : null, r.w, P(r.w0), P(r.w1), P(r.r), P(r.mdd), P(r.vol), P(r.add),
    f.ok ? P(f.r) : null, f.ok ? P(M ? M.pct : 0) : null, f.ok ? P(f.vol) : null, P(f.mddAvg), P(f.volAvg), B ? B.sym : null, B ? P(B.r) : null, B ? P(B.mdd) : null, B ? P(B.vol) : null, cxpMxcNote(r) || null]));
  return out;
}
function cxpMxcLines(rows, o) {
  const f = o.mxc, L = [];
  if (!f) return [o.scope + " 섞어 담았다면 — 셀 수 있는 종목이 없습니다."];
  const on = rows.filter(r => r.on);
  L.push(o.scope + " 섞어 담았다면 — " + f.spanName + "(" + f.n + "거래일) 들고 있었다면 · " + o.sort,
    on.length + "종목에 몫" + (f.short && f.short.length ? "(그중 " + f.short.join(", ") + " 은(는) 저장 일봉이 짧아 빠짐)" : "") + (f.ok ? " · " + f.from + " → " + f.to : "") + " · 저장된 확정 일봉 · 실시간 아님" + (f.saved ? "" : " · 몫을 정한 적이 없어 모두 1몫"), "");
  if (f.sum) L.push(f.sum, "");
  if (f.ok) {
    const M = f.mdd;
    L.push("섞은 것: 등락 " + cxpMxcPct(f.r) + " · 최대 낙폭 " + cxpMxcPct(M ? M.pct : 0) + (M ? "(" + M.peakD + " 고점 → " + M.troughD + " 바닥" + (M.rec ? ", " + M.rec + " 되찾음" : ", 아직 못 되찾음") + ")" : "") + " · 변동성 " + cxpNumT(f.vol) + "%",
      "종목별 평균(처음 비중으로): 낙폭 " + cxpMxcPct(f.mddAvg) + " · 변동성 " + cxpNumT(f.volAvg) + "%");
    if (f.base) L.push("같은 날 산 " + f.base.sym + ": 등락 " + cxpMxcPct(f.base.r) + " · 최대 낙폭 " + cxpMxcPct(f.base.mdd) + " · 변동성 " + cxpNumT(f.base.vol) + "%");
    L.push("");
  }
  rows.forEach((r, i) => {
    L.push((i + 1) + ". " + r.sym + (r.name ? " " + r.name : "") + cxpKindTag(r) + " — " + r.w + "몫");
    if (r.ok) L.push("   비중 " + Math.round(r.w0) + "% → " + Math.round(r.w1) + "% · 혼자 등락 " + cxpMxcPct(r.r) + " · 혼자 낙폭 " + cxpMxcPct(r.mdd) + " · 혼자 변동성 " + cxpNumT(r.vol) + "% · 보탠 몫 " + cxpMxcPct(r.add, true));
    const n = cxpMxcNote(r); if (n) L.push("   " + n);
  });
  L.push("", "몫 = 처음 산 돈을 나누는 비율. 기간 첫날 종가에 한 번에 사서 다시 맞추지 않고 그대로 들고 있었다고 놓은 값이라 많이 오른 종목은 끝 비중이 커짐. 보탠 몫 = 처음 비중 × 그 종목 등락(모두 더하면 섞은 등락). "
    + "최대 낙폭 = 기간 안 가장 높았던 종가에서 가장 깊이 내려간 폭, 변동성 = 하루 등락의 흔들림을 1년으로 바꾼 값. 고른 종목이 모두 가진 날만 씀. 셈은 비교 탭 \"섞어 담았다면\" 칸과 같음. 수수료 · 환율 · 세금 · 배당은 넣지 않음.",
    "지금 관심종목은 이미 알려진 결과를 보고 고른 것일 수 있어 지난 등락이 좋게 보이기 쉬움. 지난 기록을 셈한 것일 뿐 비중을 권하거나 앞으로를 예측하는 것이 아니며 매수 · 매도 추천이 아닙니다.");
  return L;
}
// ── 들고 있었다면 표 (2026-12-30 20:31 개발 작업, 20:10 메모의 다음 후보 "내보내기가 없는 비교 탭 표" 중 holdcmp) — "hdc" (holdcmp.js give 가 넘긴 줄)
// 새 계산 없음 — holdcmp.js hdcRow · hdcPack(= holdview.js hdvTable 셈)이 낸 값을 옮겨 적고 반올림만 한다(글: 등락은 소수 둘째, 비율은 정수 %, CSV: 소수 둘째 자리).
// rows[{sym, ok, len, n, from, to, med, up, ratio, apN, apUp, ciLo, ciHi, q10, q90, worstD, worstR, bestD, bestR, dipMed, dipWorst, dipWorstD, isBase, beat, baseMed, baseN, odd}]
// o.hdc = {h 21|63|126, lab, base {from,to}|null, q "QQQ", nmin 10, sum(화면 요약 글 그대로)}
const cxpHdcPct = v => (cxpNum(v) ? (v > 0 ? "+" : v < 0 ? "\u2212" : "") + Math.abs(v).toFixed(2) + "%" : "–");
const cxpHdcPer = v => (cxpNum(v) ? Math.round(v * 100) + "%" : "–");
function cxpHdcNote(r, f) {
  if (!r.ok) return "저장 일봉이 " + r.len + "거래일뿐이라 " + f.lab + " 들고 있은 결과를 아직 셀 수 없음";
  const L = [];
  if (r.odd) L.push("기간이 다름(" + r.from + " → " + r.to + ", 요약에서 빠짐)");
  if (r.ciLo == null) L.push("겹치지 않는 기간 " + r.apN + "번(" + f.nmin + "번 미만) — 표본 부족");
  if (!r.isBase && r.beat == null) L.push(f.q + " 와 견줄 값 없음");
  return L.join(" · ");
}
function cxpHdcCsv(rows, o) {
  const f = o.hdc || { h: null, lab: "" }, ok = r => r.ok, P = v => (cxpNum(v) ? cxpR2(v) : null), Q = v => (cxpNum(v) ? cxpR2(v * 100) : null), yn = v => (v == null ? null : v ? "yes" : "no");
  const out = [["ticker", "name", "type", "hold_days", "hold_label", "stored_days", "buy_days", "first_buy", "last_sell", "median_pct", "up_days", "up_ratio_pct", "apart_n", "apart_up", "ci95_lo_pct", "ci95_hi_pct",
    "p10_pct", "p90_pct", "worst_buy_date", "worst_pct", "best_buy_date", "best_pct", "dip_median_pct", "dip_worst_pct", "dip_worst_buy_date",
    "vs_" + (f.q || "QQQ").toLowerCase() + "_beat_pct", "vs_base_median_pct", "vs_base_days", "same_period_as_most", "note"]];
  rows.forEach(r => out.push([r.sym, r.name || null, r.etf ? "ETF" : "주식", f.h, f.lab, r.len, ok(r) ? r.n : null, r.from, r.to, ok(r) ? P(r.med) : null, ok(r) ? r.up : null, ok(r) ? Q(r.ratio) : null,
    ok(r) ? r.apN : null, ok(r) ? r.apUp : null, Q(r.ciLo), Q(r.ciHi), ok(r) ? P(r.q10) : null, ok(r) ? P(r.q90) : null, ok(r) ? r.worstD : null, ok(r) ? P(r.worstR) : null, ok(r) ? r.bestD : null, ok(r) ? P(r.bestR) : null,
    ok(r) ? P(r.dipMed) : null, ok(r) ? P(r.dipWorst) : null, ok(r) ? r.dipWorstD : null, Q(r.beat), P(r.baseMed), r.baseN, ok(r) ? yn(!r.odd) : null, cxpHdcNote(r, f) || null]));
  return out;
}
function cxpHdcLines(rows, o) {
  const f = o.hdc, L = [];
  if (!f) return [o.scope + " 들고 있었다면 — 셀 수 있는 종목이 없습니다."];
  L.push(o.scope + " 들고 있었다면 — " + f.lab + "(" + f.h + "거래일) 들고 있은 경우 · " + o.sort,
    rows.length + "종목" + (f.base ? " · 산 날 " + f.base.from + " ~ 판 날 " + f.base.to : "") + " · 저장된 확정 일봉 종가 · 실시간 아님", "");
  if (f.sum) L.push(f.sum, "");
  rows.forEach((r, i) => {
    L.push((i + 1) + ". " + r.sym + (r.name ? " " + r.name : "") + cxpKindTag(r));
    if (!r.ok) { L.push("   " + cxpHdcNote(r, f)); return; }
    L.push("   가운데 값 " + cxpHdcPct(r.med) + " · 올라서 끝난 산 날 " + r.up + "/" + r.n + "일(" + cxpHdcPer(r.ratio) + ") · 겹치지 않게 " + r.apUp + "/" + r.apN + "번" + (r.ciLo != null ? "(95% " + cxpHdcPer(r.ciLo) + "~" + cxpHdcPer(r.ciHi) + ")" : ""),
      "   나쁜 쪽 10% " + cxpHdcPct(r.q10) + " · 좋은 쪽 10% " + cxpHdcPct(r.q90) + " · 가장 나빴던 산 날 " + r.worstD + " " + cxpHdcPct(r.worstR) + " · 가장 좋았던 산 날 " + r.bestD + " " + cxpHdcPct(r.bestR),
      "   도중 하락 가운데 값 " + cxpHdcPct(r.dipMed) + " · 가장 컸던 값 " + cxpHdcPct(r.dipWorst) + "(" + r.dipWorstD + "에 산 날)"
        + (r.isBase ? " · " + f.q + " = 견줄 기준" : r.beat != null ? " · " + f.q + "보다 높았던 날 " + cxpHdcPer(r.beat) + "(" + r.baseN + "일, " + f.q + " 가운데 값 " + cxpHdcPct(r.baseMed) + ")" : ""),
      "   저장 일봉 " + r.len + "거래일 · 산 날 " + r.from + " ~ 판 날 " + r.to);
    const n = cxpHdcNote(r, f); if (n) L.push("   " + n);
  });
  L.push("", "저장된 날마다 그날 종가에 사서 " + f.h + "거래일(" + f.lab + ") 뒤 종가까지 들고 있었다고 놓고 센 값(차트 탭 \"보유\" 칸 · 비교 탭 표와 같은 셈). 가운데 값 = 산 날의 절반이 이보다 높았던 등락. "
    + "나쁜 쪽 · 좋은 쪽 10% = 산 날 열에 하나는 이보다 낮았던 · 높았던 값. 도중 하락 = 들고 있는 동안 산 가격보다 가장 낮아진 종가(산 가격 아래로 안 갔으면 0%). "
    + f.q + "보다 = 같은 날 " + f.q + "를 사서 같은 날까지 들고 있은 것보다 높았던 산 날 비율. 95% 구간은 겹치지 않는 기간이 " + f.nmin + "번 이상일 때만(윌슨). "
    + "하루 차이로 산 날끼리는 기간이 거의 겹치고 종목끼리도 같이 움직여 서로 독립이 아님. 수수료 · 환율 · 세금 · 배당은 넣지 않음. 지난 기록을 센 것일 뿐 앞으로 오를 확률이나 매수 · 매도 추천이 아닙니다.");
  return L;
}
// ── 연속 오른 날 · 내린 날 표 (2026-12-30 20:10 개발 작업, 19:50 메모의 다음 후보 "내보내기가 없는 비교 탭 표" 중 stkcmp) — "stc" (stkcmp.js give 가 넘긴 줄)
// 새 계산 없음 — stkcmp.js stcRow · stcPack(= streak.js stkRuns · stkStats 셈)이 낸 값을 옮겨 적고 반올림만 한다(글: 화면과 같은 자릿수, CSV: 소수 둘째 자리).
// rows[{sym, ok, days, from, cut, to, dir, n, nowFrom, cum, ge, total, lastGeTo, lastGeN, upN, upFrom, upTo, upCum, upLive, downN, downFrom, downTo, downCum, downLive, nUp, nDown, flat, odd}]
// o.stc = {n 252|0, spanName, min 60, last(가장 늦은 마지막 거래일), sum(화면 요약 글 그대로)}
const cxpStcPct = v => (cxpNum(v) ? (v > 0 ? "+" : v < 0 ? "\u2212" : "") + Math.abs(v).toFixed(2) + "%" : "–");
const cxpStcDir = d => (d > 0 ? "up" : d < 0 ? "down" : d === 0 ? "flat" : null);
function cxpStcNote(r, f) {
  if (!r.ok) return "표본 부족: 센 거래일 " + r.days + "일(" + f.min + "일 이상이어야 셈)";
  const L = [];
  if (r.odd) L.push("마지막 거래일이 다름(" + r.to + ")");
  if (f.n && r.days < f.n) L.push("시세가 짧아 " + r.days + "거래일만 셈");
  if (r.dir && r.ge === 0) L.push("지금 연속이 센 기간 안에서 가장 긺");
  return L.join(" · ");
}
function cxpStcCsv(rows, o) {
  const f = o.stc, ok = r => r.ok, P = v => (cxpNum(v) ? cxpR2(v) : null), yn = v => (v == null ? null : v ? "yes" : "no");
  const out = [["ticker", "name", "type", "span", "counted_days", "from", "last_date", "now_direction", "now_days", "now_start", "now_cum_pct", "same_dir_runs_ge_now", "same_dir_runs_total",
    "last_ge_end", "last_ge_days", "longest_up_days", "longest_up_start", "longest_up_end", "longest_up_cum_pct", "longest_up_is_now", "longest_down_days", "longest_down_start", "longest_down_end", "longest_down_cum_pct", "longest_down_is_now",
    "up_runs_done", "down_runs_done", "flat_days_done", "same_last_date_as_most", "note"]];
  rows.forEach(r => out.push([r.sym, r.name || null, r.etf ? "ETF" : "주식", f.spanName, r.days, r.from, ok(r) ? r.to : null, ok(r) ? cxpStcDir(r.dir) : null, ok(r) ? r.n : null, ok(r) ? r.nowFrom : null, ok(r) ? P(r.cum) : null,
    ok(r) ? r.ge : null, ok(r) ? r.total : null, ok(r) ? r.lastGeTo : null, ok(r) ? r.lastGeN : null,
    ok(r) ? r.upN : null, ok(r) ? r.upFrom : null, ok(r) ? r.upTo : null, ok(r) ? P(r.upCum) : null, ok(r) && r.upN != null ? yn(r.upLive) : null,
    ok(r) ? r.downN : null, ok(r) ? r.downFrom : null, ok(r) ? r.downTo : null, ok(r) ? P(r.downCum) : null, ok(r) && r.downN != null ? yn(r.downLive) : null,
    ok(r) ? r.nUp : null, ok(r) ? r.nDown : null, ok(r) ? r.flat : null, ok(r) ? yn(!r.odd) : null, cxpStcNote(r, f) || null]));
  return out;
}
function cxpStcLines(rows, o) {
  const f = o.stc, L = [];
  L.push(o.scope + " 연속 오른 날 · 내린 날 — 센 기간 " + f.spanName + " · " + o.sort,
    rows.length + "종목" + (f.last ? " · " + f.last + " 종가까지" : "") + " · 저장된 확정 일봉 · 실시간 아님", "");
  if (f.sum) L.push(f.sum, "");
  const lg = (n, a, b, c, live) => (n == null ? "없음" : n + "일(" + (live ? "진행 중" : a + " ~ " + b) + ", " + cxpStcPct(c) + ")");
  rows.forEach((r, i) => {
    L.push((i + 1) + ". " + r.sym + (r.name ? " " + r.name : "") + cxpKindTag(r));
    if (!r.ok) { L.push("   " + cxpStcNote(r, f)); return; }
    L.push("   지금 " + (r.dir ? r.n + "일 연속 " + (r.dir > 0 ? "오름" : "내림") + "(" + r.nowFrom + " ~ " + r.to + ", 누적 " + cxpStcPct(r.cum) + ")" : "보합(" + r.to + ")")
        + (r.dir ? " · 그 이상 이어진 적 " + r.ge + "/" + r.total + "번" + (r.ge ? "(최근 " + r.lastGeTo + "에 끝남, " + r.lastGeN + "일)" : "(이 기간 가장 긺)") : ""),
      "   가장 긴 연속 오름 " + lg(r.upN, r.upFrom, r.upTo, r.upCum, r.upLive) + " · 내림 " + lg(r.downN, r.downFrom, r.downTo, r.downCum, r.downLive),
      "   센 거래일 " + r.days + "일(" + r.from + "부터) · 끝난 연속 오름 " + r.nUp + "번 · 내림 " + r.nDown + "번 · 보합 " + r.flat + "일");
    const n = cxpStcNote(r, f); if (n) L.push("   " + n);
  });
  L.push("", "하루 = 전일 종가 대비 그날 종가(정규장 종가끼리), 같은 방향이 이어진 날 수를 한 묶음으로 세고 보합(0.00%)인 날은 연속을 끊음. 지금 = 마지막 거래일까지 이어지는 연속(누적 = 그동안 등락률을 곱해 이은 값). "
    + "그 이상 이어진 적 = 이 기간에 끝난 같은 방향 연속 중 지금 길이 이상 이어진 횟수/전체 횟수(지금 것은 아직 끝나지 않아 빼고 셈). 센 기간의 첫 묶음은 그 앞에서 이어졌을 수 있음. "
    + f.min + "거래일 미만이면 세지 않음. 종목끼리 같이 움직여 서로 독립이 아님. 셈은 차트 탭 \"연속 오른 날 · 내린 날\" 칸과 같음. 지난 기록을 센 것일 뿐 다음 날의 방향 · 확률이나 매수 · 매도 추천이 아닙니다.");
  return L;
}
// ── 요즘 흔들림 표 (2026-12-30 19:50 개발 작업, 19:31 메모의 다음 후보 "내보내기가 없는 비교 탭 표" 중 vrlcmp) — "vrc" (vrlcmp.js give 가 넘긴 줄)
// 새 계산 없음 — vrlcmp.js vrcRow · vrcPack(= volroll.js vrlCalc 셈)이 낸 값을 옮겨 적고 반올림만 한다(글: 화면과 같은 자릿수, CSV: 소수 둘째 자리).
// rows[{sym, ok, n, days, full, from, to, now, day, med, times, below, others, lowPct, agoV, agoD, diff, hiV, hiD, loV, loD, atHi, atLo, odd}]
// o.vrc = {win 20|60, span 126|252|0, spanName, min 20, ago 21, big 1.05, small 0.95, k(가장 늦은 마지막 거래일), sum(화면 요약 글 그대로)}
const cxpVrcPp = v => (cxpNum(v) ? (Math.abs(v) < 0.5 ? "같음" : (v < 0 ? "\u2212" : "+") + Math.round(Math.abs(v)) + "%p") : "–");
const cxpVrcSize = (r, f) => (!r.ok || !cxpNum(r.times) ? null : r.times >= f.big ? "big" : r.times <= f.small ? "small" : "same");
function cxpVrcNote(r, f) {
  if (!r.ok) return "저장된 일봉이 " + r.days + "거래일이라 " + f.win + "일 변동성을 잰 날이 " + r.n + "일뿐(" + f.min + "일 이상일 때 견줌)";
  const L = [];
  if (r.odd) L.push("마지막 거래일이 다름(" + r.to + ") — 화면 요약의 큰 · 작은 셈에서 빠짐");
  if (!r.full) L.push("기록이 고른 기간보다 짧음(잰 날 " + r.n + "일, " + r.from + "부터)");
  if (r.agoV == null) L.push("한 달 전 값 없음");
  return L.join(" · ");
}
function cxpVrcCsv(rows, o) {
  const f = o.vrc, ok = r => r.ok, P = v => (cxpNum(v) ? cxpR2(v) : null);
  const out = [["ticker", "name", "type", "window_days", "compare_span", "measured_days", "from", "last_date", "vol_now_annual_pct", "vol_now_daily_pct", "span_median_annual_pct", "times_median",
    "size_vs_usual", "days_lower_than_now", "days_compared", "lower_pct", "vol_month_ago_pct", "month_ago_date", "diff_pp", "span_high_pct", "span_high_date", "span_low_pct", "span_low_date",
    "now_is_span_high", "now_is_span_low", "same_last_date_as_most", "full_span", "note"]];
  const yn = v => (v == null ? null : v ? "yes" : "no");
  rows.forEach(r => out.push([r.sym, r.name || null, r.etf ? "ETF" : "주식", f.win, f.spanName, r.n, ok(r) ? r.from : null, ok(r) ? r.to : null,
    ok(r) ? P(r.now) : null, ok(r) ? P(r.day) : null, ok(r) ? P(r.med) : null, ok(r) ? P(r.times) : null, cxpVrcSize(r, f),
    ok(r) ? r.below : null, ok(r) ? r.others : null, ok(r) ? P(r.lowPct) : null, ok(r) ? P(r.agoV) : null, ok(r) ? r.agoD : null, ok(r) ? P(r.diff) : null,
    ok(r) ? P(r.hiV) : null, ok(r) ? r.hiD : null, ok(r) ? P(r.loV) : null, ok(r) ? r.loD : null, yn(r.atHi), yn(r.atLo), ok(r) ? yn(!r.odd) : null, yn(r.full), cxpVrcNote(r, f) || null]));
  return out;
}
function cxpVrcLines(rows, o) {
  const f = o.vrc, L = [], n0 = v => Math.round(v) + "%", sz = { big: "평소보다 큼", small: "평소보다 작음", same: "평소와 비슷" };
  L.push(o.scope + " 요즘 흔들림 — 최근 " + f.win + "일로 잼 · 견줄 기간 " + f.spanName + " · " + o.sort,
    rows.length + "종목" + (f.k ? " · " + f.k + " 종가까지" : "") + " · 저장된 확정 일봉 · 실시간 아님", "");
  if (f.sum) L.push(f.sum, "");
  rows.forEach((r, i) => {
    L.push((i + 1) + ". " + r.sym + (r.name ? " " + r.name : "") + cxpKindTag(r));
    if (!r.ok) { L.push("   " + cxpVrcNote(r, f)); return; }
    const s = cxpVrcSize(r, f);
    L.push("   지금 연 " + n0(r.now) + "(하루 ±" + r.day.toFixed(1) + "%, " + r.to + "까지) · 평소의 " + (cxpNum(r.times) ? r.times.toFixed(1) + "배" : "–") + "(가운데 " + n0(r.med) + (s ? ", " + sz[s] : "") + ")"
        + (r.atHi ? " · 기간 최고" : r.atLo ? " · 기간 최저" : ""),
      "   지금보다 낮았던 날 " + (cxpNum(r.lowPct) ? Math.round(r.lowPct) + "%" : "–") + "(" + r.below + "/" + r.others + "일) · 한 달 전보다 " + cxpVrcPp(r.diff) + (r.agoV == null ? "" : "(그때 " + n0(r.agoV) + ", " + r.agoD + ")"),
      "   기간(" + r.from + " ~ " + r.to + ") 가장 높음 " + n0(r.hiV) + "(" + r.hiD + ") · 가장 낮음 " + n0(r.loV) + "(" + r.loD + ")");
    const n = cxpVrcNote(r, f); if (n) L.push("   " + n);
  });
  L.push("", "지금 = 마지막 거래일까지 최근 " + f.win + "거래일 하루 등락(종가 ÷ 전날 종가 − 1)의 표준편차 × √252(연환산), 하루 = 그 표준편차. 평소의 몇 배 = 지금 ÷ 고른 기간에 날마다 같은 방법으로 잰 값의 가운데 값("
    + f.big + "배 이상 = 큼, " + f.small + "배 이하 = 작음). 지금보다 낮았던 날 = 마지막 날을 뺀 날 가운데 값이 더 낮았던 비율 — 이웃한 날의 값은 같은 날들을 대부분 함께 써서 서로 독립이 아니므로 확률로 읽지 않음. "
    + "한 달 전보다 = 지금 − " + f.ago + "거래일 전 값(%p, 0.5%p 미만은 같음). 변동성은 출렁인 크기일 뿐 방향이 없고 종가만 봐 장중 움직임은 빠짐. 레버리지 ETF 는 값이 크게 나옴. 종목끼리 같이 움직여 서로 독립이 아님. "
    + "셈은 차트 탭 \"요즘 흔들림, 예전과 견주면\" 칸과 같음. 지난 기록을 다시 잰 것일 뿐 앞으로 얼마나 출렁일지에 대한 예측이나 매수 · 매도 추천이 아닙니다.");
  return L;
}
// ── 매달 나눠 샀다면 표 (2026-12-30 19:31 개발 작업, 19:10 메모의 다음 후보 "내보내기가 없는 비교 탭 표" 중 dcacmp) — "dcc" (dcacmp.js give 가 넘긴 줄)
// 새 계산 없음 — dcacmp.js dccRow · dccPack(= dcaview.js dcaPlan 셈)이 낸 값을 옮겨 적고 반올림만 한다(글: 화면과 같은 자릿수, CSV: 소수 둘째 자리).
// rows[{sym, have, ok, n, from, to, last, avg, first, dca, one, diff, low, lowD, oneLow, oneLowD, odd}]
// o.dcc = {n 6|12|0, spanName "6번"|"12번"|"저장 전체", min 3, base {from, to, n}|null, sum(화면 요약 글 그대로)}
const cxpDccPc = v => (cxpNum(v) ? (Math.abs(v) < 0.05 ? "" : v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(1) + "%" : "–");
const cxpDccUsd = v => (cxpNum(v) ? "$" + v.toFixed(2) : "–");
function cxpDccNote(r, f) {
  if (!r.ok) return "달 첫 거래일이 " + r.have + "번뿐이라 계산 못 함(" + (f.n ? f.n + "번" : f.min + "번 이상") + " 필요)";
  return r.odd ? "기간이 다름(" + r.from + " → " + r.to + ", " + r.n + "번) — 화면 요약에서 빠짐" : "";
}
function cxpDccCsv(rows, o) {
  const f = o.dcc, ok = r => r.ok, P = v => (cxpNum(v) ? cxpR2(v) : null);
  const out = [["ticker", "name", "type", "plan", "buys", "first_buy_date", "last_date", "month_first_days_saved", "monthly_pct", "monthly_avg_price", "lump_pct", "lump_price",
    "diff_pp", "last_close", "monthly_low_pct", "monthly_low_date", "lump_low_pct", "lump_low_date", "same_period_as_most", "note"]];
  rows.forEach(r => out.push([r.sym, r.name || null, r.etf ? "ETF" : "주식", f.spanName, ok(r) ? r.n : null, ok(r) ? r.from : null, ok(r) ? r.to : null, r.have,
    ok(r) ? P(r.dca) : null, ok(r) ? P(r.avg) : null, ok(r) ? P(r.one) : null, ok(r) ? P(r.first) : null, ok(r) ? P(r.diff) : null, ok(r) ? P(r.last) : null,
    ok(r) ? P(r.low) : null, ok(r) ? r.lowD : null, ok(r) ? P(r.oneLow) : null, ok(r) ? r.oneLowD : null, ok(r) ? (r.odd ? "no" : "yes") : null, cxpDccNote(r, f) || null]));
  return out;
}
function cxpDccLines(rows, o) {
  const f = o.dcc, L = [];
  L.push(o.scope + " 매달 나눠 샀다면 — " + f.spanName + (f.n ? "(최근 " + f.n + "번)" : "(저장된 달 첫 거래일 모두)") + " · " + o.sort,
    rows.length + "종목" + (f.base ? " · " + f.base.from + "부터 " + f.base.to + " 종가까지" : "") + " · 저장된 확정 일봉 · 실시간 아님", "");
  if (f.sum) L.push(f.sum, "");
  rows.forEach((r, i) => {
    L.push((i + 1) + ". " + r.sym + (r.name ? " " + r.name : "") + cxpKindTag(r));
    if (!r.ok) { L.push("   " + cxpDccNote(r, f)); return; }
    L.push("   매달 나눠 샀다면 " + cxpDccPc(r.dca) + "(평균 단가 " + cxpDccUsd(r.avg) + ", " + r.n + "번) · 첫날 한 번에 " + cxpDccPc(r.one) + "(" + r.from + " 종가 " + cxpDccUsd(r.first) + ")",
      "   차이(나눠 − 한 번) " + cxpDccPc(r.diff).replace("%", "%p") + " · 마지막 종가 " + cxpDccUsd(r.last) + "(" + r.to + ")",
      "   가장 낮던 날 나눠 " + cxpDccPc(r.low) + "(" + r.lowD + ") · 한 번에 " + cxpDccPc(r.oneLow) + "(" + r.oneLowD + ")");
    const n = cxpDccNote(r, f); if (n) L.push("   " + n);
  });
  L.push("", "모두 넣은 돈 대비 등락률. 나눠 = 달마다 첫 거래일 종가에 같은 돈을 넣은 것(평균 단가 = 산 횟수 ÷ 산 주식 수의 합), 한 번에 = 같은 돈 전부를 첫 산 날 종가에 넣은 것. "
    + "가장 낮던 날 = 기간 중 종가 기준으로 넣은 돈 대비 가장 낮았던 값. 아직 넣지 않은 돈의 이자 · 수수료 · 환율 · 세금 · 배당은 넣지 않았고 소수점 주식을 살 수 있다고 봄. "
    + "오르기만 한 기간에는 한 번에, 내렸다가 오른 기간에는 나눠 산 쪽이 높게 나오기 쉬워 횟수를 바꾸면 결과도 달라짐. 종목끼리 같이 움직여 서로 독립이 아님. 셈은 차트 탭 \"매달 나눠 샀다면\" 칸과 같음. 지난 기록을 셈한 것일 뿐 어느 방법 · 종목이 낫다는 추천이나 예측이 아닙니다.");
  return L;
}
// ── 하루 폭 견주기 표 (2026-12-30 19:10 개발 작업, 18:50 메모의 다음 후보 "내보내기가 없는 비교 탭 표" 중 daycmp) — "dpc" (daycmp.js give 가 넘긴 줄)
// 새 계산 없음 — daycmp.js dpcRow · dpcPack(= dayrange.js drgCalc · indicators.js atrOf 셈)이 낸 값을 옮겨 적고 반올림만 한다(글: 화면과 같은 자릿수, CSV: 소수 둘째 자리).
// rows[{sym, ok, n, full, to, med, lastW, times, move, ratio, up, upN, downN, posN, down, lo, hi, c, pos, atr, atrUsd, atrD, atrN}]
// o.dpc = {span 126|252|0, spanName "6개월"|"1년"|"전체", big 2, small 0.5, atrN 14, min 20, last(가장 늦은 마지막 거래일), sum(화면 요약 글 그대로)}
const cxpDpcPc = v => (cxpNum(v) ? v.toFixed(1) + "%" : "–");
const cxpDpcX = v => (cxpNum(v) ? v.toFixed(1) + "배" : "–");
const cxpDpcUsd = v => (cxpNum(v) ? "$" + v.toFixed(2) : "–");
function cxpDpcNote(r, f) {
  if (!r.ok) return "저장 일봉이 " + r.n + "거래일뿐이라 세지 않음(" + f.min + "거래일 이상일 때 셈)";
  return [f.last && r.to && r.to !== f.last ? "마지막 거래일이 다름(" + r.to + ")" : "", f.span > 0 && !r.full ? "기록이 고른 기간보다 짧음(" + r.n + "거래일)" : "",
    !cxpNum(r.atrUsd) ? "ATR 은 일봉 " + (f.atrN + 1) + "개부터" : "", r.posN ? "" : "마감 위치를 셀 날 없음"].filter(Boolean).join(" / ");
}
function cxpDpcCsv(rows, o) {
  const f = o.dpc, ok = r => r.ok, P = v => (cxpNum(v) ? cxpR2(v) : null);
  const out = [["ticker", "name", "type", "last_date", "span", "span_trading_days", "counted_days", "usual_range_median_pct", "last_day_range_pct", "last_vs_usual_times",
    "last_low", "last_high", "last_close", "last_close_position_pct", "close_move_median_pct", "range_to_move_times",
    "atr" + f.atrN + "_date", "atr" + f.atrN + "_usd", "atr" + f.atrN + "_pct_of_close", "atr_bars_used", "position_days", "upper_third_days", "upper_third_pct", "lower_third_days", "lower_third_pct", "note"]];
  rows.forEach(r => out.push([r.sym, r.name || null, r.etf ? "ETF" : "주식", ok(r) ? r.to : null, f.spanName, f.span || null, r.n,
    ok(r) ? P(r.med) : null, ok(r) ? P(r.lastW) : null, ok(r) ? P(r.times) : null, ok(r) ? P(r.lo) : null, ok(r) ? P(r.hi) : null, ok(r) ? P(r.c) : null, ok(r) ? P(r.pos) : null,
    ok(r) ? P(r.move) : null, ok(r) ? P(r.ratio) : null, ok(r) ? r.atrD : null, ok(r) ? P(r.atrUsd) : null, ok(r) ? P(r.atr) : null, ok(r) && cxpNum(r.atrUsd) ? r.atrN : null,
    ok(r) ? r.posN : null, ok(r) ? r.upN : null, ok(r) ? P(r.up) : null, ok(r) ? r.downN : null, ok(r) ? P(r.down) : null, cxpDpcNote(r, f) || null]));
  return out;
}
function cxpDpcLines(rows, o) {
  const f = o.dpc, L = [];
  L.push(o.scope + " 하루 폭 견주기 — " + f.spanName + (f.span ? "(" + f.span + "거래일)" : "(저장된 기록 전체)") + " · " + o.sort,
    rows.length + "종목" + (f.last ? " · " + f.last + " 종가까지" : "") + " · 저장된 확정 일봉 · 실시간 아님", "");
  if (f.sum) L.push(f.sum, "");
  rows.forEach((r, i) => {
    L.push((i + 1) + ". " + r.sym + (r.name ? " " + r.name : "") + cxpKindTag(r));
    if (!r.ok) { L.push("   " + cxpDpcNote(r, f)); return; }
    L.push("   평소 폭(가운데 값) " + cxpDpcPc(r.med) + " · 마지막 날(" + r.to + ") 폭 " + cxpDpcPc(r.lastW) + " = 평소의 " + cxpDpcX(r.times) + (cxpNum(r.times) && r.times >= f.big ? " (" + f.big + "배 이상)" : cxpNum(r.times) && r.times <= f.small ? " (절반 이하)" : ""),
      "   그날 저가 " + cxpDpcUsd(r.lo) + " · 고가 " + cxpDpcUsd(r.hi) + " · 종가 " + cxpDpcUsd(r.c) + (cxpNum(r.pos) ? "(저가에서 " + Math.round(r.pos) + "% 지점)" : ""),
      "   종가 등락(가운데 값) " + cxpDpcPc(r.move) + (cxpNum(r.ratio) ? " · 폭은 그 " + r.ratio.toFixed(1) + "배" : "")
        + " · ATR " + f.atrN + " " + (cxpNum(r.atrUsd) ? cxpDpcPc(r.atr) + "(" + cxpDpcUsd(r.atrUsd) + ", " + r.atrD + ")" : "–"),
      "   위쪽 ⅓ 마감 " + (r.posN ? Math.round(r.up) + "%(" + r.upN + "일) · 아래쪽 ⅓ " + Math.round(r.down) + "%(" + r.downN + "일) / " + r.posN + "일" : "셀 날 없음") + " · 센 날 " + r.n + "일");
    const n = cxpDpcNote(r, f); if (n) L.push("   " + n);
  });
  L.push("", "하루 폭 = (그날 고가 ÷ 그날 저가 − 1) × 100. 평소 폭 = 고른 기간 하루 폭의 가운데 값, 몇 배 = 마지막 거래일 폭 ÷ 평소 폭. 종가 등락 = 전날 종가 대비 등락 크기(오름 · 내림 구분 없음)의 가운데 값, 폭은 그 N배 = 평소 폭 ÷ 종가 등락. "
    + "ATR " + f.atrN + " = 하루 변동폭(TR, 전날 종가에서 벌어진 갭 포함)의 와일더 " + f.atrN + "일 평균 — 고른 기간과 상관없이 마지막 거래일 기준 한 값, % 는 ATR ÷ 그날 종가(손절 폭 · 목표 폭을 권하는 값이 아님). "
    + "위쪽 · 아래쪽 ⅓ = 종가가 그날 폭의 위쪽 · 아래쪽 3분의 1에서 끝난 날의 비율(고가 = 저가인 날은 뺌, 확률이 아님). 정규장 일봉의 고가 · 저가만 봄(시간외 가격 없음). 종목끼리 같이 움직여 서로 독립이 아님. 셈은 차트 탭 \"하루 폭\" 칸과 같음. 지난 기록을 센 것일 뿐 앞으로 하루에 얼마나 움직일지를 뜻하지 않습니다.");
  return L;
}
// ── 밤사이 · 장중 견주기 표 (2026-12-30 17:51 개발 작업, 17:31 메모의 다음 후보 "내보내기가 없는 비교 탭 표" 중 gapcmp) — "gpc" (gapcmp.js give 가 넘긴 줄 그대로) ──
// 새 계산 없음 — gapcmp.js gpcRow · gpcPack(= gap.js gpsStats 셈)이 낸 값을 옮겨 적고 반올림만 한다(글: 화면과 같은 자릿수, CSV: 소수 둘째 자리).
// rows[{sym, date, from, days, few, night, inday, total(%), bu/bd{n, fill, ratio 0~1, ci[lo, hi]|null}|null, upN, downN, flat, medAbs(%)}]
// o.gpc = {span 252|0, spanName, big 1, nmin 10, min 60, last, sum(화면 요약 글 그대로)}
const cxpGpcPct = v => (cxpNum(v) ? (Math.abs(v) < 0.05 ? "" : v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(1) + "%" : "–");
const cxpGpcPer = v => (cxpNum(v) ? Math.round(v * 100) + "%" : "–");
// 2026-12-31 16:51 개발 작업: 비교 탭에서 "큰 갭 메움을 셀 날"(장세)을 골랐을 때 내보내기에도 그 장세 · 뺀 갭 날 수를 적는다(gapcmp.js 가 넘긴 값 그대로, 계산 없음)
const cxpGpcRegOn = f => !!(f && (f.reg === "hi" || f.reg === "lo") && f.mkSym);
const cxpGpcReg = f => (cxpGpcRegOn(f) ? f.mkSym + "_" + (f.reg === "hi" ? "above" : "below") + "_200dma" : "all_days");
function cxpGpcRegLine(f) {
  if (!cxpGpcRegOn(f)) return "";
  return "장세 = 갭이 난 날의 앞 거래일 " + (f.mkSym === "SPY" ? "SPY(S&P 500 추종 ETF, 저장 일봉)" : f.mkSym + "(SPY 저장 일봉을 못 읽어 대신 씀)") + " 종가가 그날까지 200거래일 평균보다 "
    + (f.reg === "hi" ? "위" : "아래(같음 포함)") + "인 갭 날만 두 \"그날 메움\" 값에 셈(밤사이 · 장중 · 전체 몫과 갭 상승 · 하락 날 수는 모든 날). "
    + (cxpNum(f.regNone) && f.regNone ? "200거래일이 안 돼 장세를 정할 수 없던 갭 날(모든 종목 합쳐 " + f.regNone + "일)은 뺌. " : "") + "장세로 나누면 날 수가 줄어 표본 부족이 늘 수 있음.";
}
function cxpGpcNote(r, f) {
  if (r.few) return "표본 부족: 센 거래일 " + r.days + "일(" + f.min + "일 이상이어야 셈)";
  const few = [["갭 상승", r.bu], ["갭 하락", r.bd]].filter(([, g]) => g && g.n && !g.ci).map(([w, g]) => w + " " + g.n + "일");
  return [f.last && r.date && r.date !== f.last ? "마지막 거래일이 다름(" + r.date + ")" : "", f.span && r.days < f.span ? "시세가 짧아 " + r.days + "일만 셈" : "",
    few.length ? "표본 부족(" + few.join(" · ") + ", " + f.nmin + "일 미만)" : ""].filter(Boolean).join(" / ");
}
function cxpGpcCsv(rows, o) {
  const f = o.gpc, P = v => (cxpNum(v) ? cxpR2(v * 100) : null), ok = r => !r.few;
  const g = (r, k) => { const x = ok(r) ? r[k] : null; return x ? [x.n, x.fill, x.n ? P(x.ratio) : null, x.ci ? P(x.ci[0]) : null, x.ci ? P(x.ci[1]) : null] : [null, null, null, null, null]; };
  const out = [["ticker", "name", "type", "from_date", "last_date", "span", "days_counted", "overnight_pct", "intraday_pct", "total_pct",
    "gap_up_days", "gap_down_days", "no_gap_days", "median_abs_gap_pct",
    "big_gap_up_days", "big_gap_up_filled", "big_gap_up_fill_pct", "big_gap_up_ci95_lo_pct", "big_gap_up_ci95_hi_pct",
    "big_gap_down_days", "big_gap_down_filled", "big_gap_down_fill_pct", "big_gap_down_ci95_lo_pct", "big_gap_down_ci95_hi_pct", "big_gap_threshold_pct",
    "big_gap_regime", "regime_undecided_gap_days", "note"]];
  rows.forEach(r => out.push([r.sym, r.name || null, r.etf ? "ETF" : "주식", r.from || null, r.date || null, f.spanName, r.days,
    ok(r) ? cxpR2(r.night) : null, ok(r) ? cxpR2(r.inday) : null, ok(r) ? cxpR2(r.total) : null,
    ok(r) ? r.upN : null, ok(r) ? r.downN : null, ok(r) ? r.flat : null, ok(r) ? cxpR2(r.medAbs) : null].concat(g(r, "bu"), g(r, "bd"), [f.big, cxpGpcReg(f), cxpGpcRegOn(f) && !r.few ? (cxpNum(r.regNone) ? r.regNone : 0) : null, cxpGpcNote(r, f) || null])));
  return out;
}
function cxpGpcLines(rows, o) {
  const f = o.gpc, L = [];
  L.push(o.scope + " 밤사이 · 장중 견주기 — " + f.spanName + (f.span ? "(" + f.span + "거래일)" : "") + " · " + o.sort,
    rows.length + "종목" + (f.last ? " · " + f.last + " 종가까지" : "") + " · 저장된 확정 일봉 · 실시간 아님", "");
  if (f.sum) L.push(f.sum, "");
  const big = (w, x) => w + " " + (x && x.n ? x.fill + "/" + x.n + "일 메움(" + cxpGpcPer(x.ratio) + (x.ci ? ", 95% " + cxpGpcPer(x.ci[0]) + "~" + cxpGpcPer(x.ci[1]) : ", 표본 부족") + ")" : "없음");
  rows.forEach((r, i) => {
    L.push((i + 1) + ". " + r.sym + (r.name ? " " + r.name : "") + cxpKindTag(r));
    if (r.few) { L.push("   " + cxpGpcNote(r, f)); return; }
    L.push("   밤사이 " + cxpGpcPct(r.night) + " · 장중 " + cxpGpcPct(r.inday) + " · 전체 " + cxpGpcPct(r.total) + " (" + r.days + "거래일" + (r.from ? ", " + r.from + "부터" : "") + ")",
      "   " + big(f.big + "%↑ 갭", r.bu) + " · " + big(f.big + "%↓ 갭", r.bd),
      "   갭 상승 " + r.upN + "일 · 갭 하락 " + r.downN + "일" + (r.flat ? " · 갭 없음 " + r.flat + "일" : "") + " · 갭 크기 가운데 값 " + (cxpNum(r.medAbs) ? r.medAbs.toFixed(2) + "%" : "–"));
    if (cxpGpcRegOn(f) && cxpNum(r.regNone) && r.regNone) L.push("   장세를 정할 수 없어 메움 셈에서 뺀 갭 날 " + r.regNone + "일");
    const n = cxpGpcNote(r, f); if (n) L.push("   " + n);
  });
  if (cxpGpcRegOn(f)) L.push("", cxpGpcRegLine(f));
  L.push("", "밤사이 몫 = 날마다 전일 정규장 종가 → 그날 시가만 이어 붙인 누적, 장중 몫 = 시가 → 종가만 이어 붙인 누적, (1+밤사이)×(1+장중) = 1+전체. "
    + f.big + "%↑·↓ 갭 = 시가가 전일 종가보다 " + f.big + "% 이상 높게·낮게 시작한 날, 그날 메움 = 그날 일봉 저가(갭 상승)·고가(갭 하락)가 전일 종가에 닿은 비율. 95% 구간(윌슨)은 그런 날이 " + f.nmin + "일 이상일 때만. "
    + "배당락일의 밤사이 몫은 배당만큼 낮게 나옴. 종목끼리 같이 움직여 서로 독립이 아님. 셈은 차트 탭 \"밤사이 갭 · 갭 메움\" 칸과 같음. 지난 기록을 나눠 센 것일 뿐 다음 날 갭·메움의 확률이 아닙니다.");
  return L;
}
// kind "ret": rows[{sym, name, etf, date, close, live, base, d1, d5, m1, m3, kind, fee}]
// kind "day": rows[{sym, name, etf, date, base, med, sum, cells[{d, r}]}], o.days = 날짜들(오래된 날이 앞)
// o = {sort 정렬 이름, scope 종목 범위 이름, source}
// ── 요일별 하루 등락 표 (2026-12-30 18:10 개발 작업, 17:51 메모의 다음 후보 "내보내기가 없는 비교 탭 표" 중 wkdcmp) — "wkc" (wkdcmp.js give 가 넘긴 줄 그대로) ──
// 새 계산 없음 — wkdcmp.js wkcRow · wkcPack(= weekday.js wkdStats · wkdVerdict 셈)이 낸 값을 옮겨 적고 반올림만 한다(글: 화면과 같은 자릿수, CSV: 소수 둘째 자리).
// rows[{sym, date, from, days, few, wd[월~금 {n, up, ratio 0~1, mean %, ci[lo, hi]|null, v "same"|"diff"|"few"}]|null, all{n, up, ratio, mean}|null}]
// o.wkc = {span 252|0, spanName, nmin 10, min 60, last, sum(화면 요약 글 그대로)}
const CXP_WKC_DAYS = ["월", "화", "수", "목", "금"], CXP_WKC_EN = ["mon", "tue", "wed", "thu", "fri"];
const cxpWkcPct = v => (cxpNum(v) ? (Math.abs(v) < 0.005 ? "" : v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(2) + "%" : "–");
const cxpWkcPer = v => (cxpNum(v) ? (v * 100).toFixed(0) + "%" : "–");
function cxpWkcNote(r, f) {
  if (r.few) return "표본 부족: 센 거래일 " + r.days + "일(" + f.min + "일 이상이어야 셈)";
  const few = (r.wd || []).map((d, i) => (d.v === "few" ? CXP_WKC_DAYS[i] + " " + d.n + "일" : "")).filter(Boolean);
  return [f.last && r.date && r.date !== f.last ? "마지막 거래일이 다름(" + r.date + ")" : "", f.span && r.days < f.span ? "시세가 짧아 " + r.days + "일만 셈" : "",
    few.length ? "표본 부족(" + few.join(" · ") + ", " + f.nmin + "일 미만)" : ""].filter(Boolean).join(" / ");
}
function cxpWkcCsv(rows, o) {
  const f = o.wkc, P = v => (cxpNum(v) ? cxpR2(v * 100) : null), head = ["ticker", "name", "type", "from_date", "last_date", "span", "days_counted"];
  CXP_WKC_EN.forEach(w => head.push(w + "_days", w + "_up_days", w + "_up_pct", w + "_ci95_lo_pct", w + "_ci95_hi_pct", w + "_mean_pct", w + "_vs_all"));
  head.push("all_days", "all_up_pct", "all_mean_pct", "note");
  const out = [head];
  rows.forEach(r => {
    const a = [r.sym, r.name || null, r.etf ? "ETF" : "주식", r.from || null, r.date || null, f.spanName, r.days];
    for (let i = 0; i < 5; i++) { const d = r.wd ? r.wd[i] : null; a.push(d ? d.n : null, d ? d.up : null, d && d.n ? P(d.ratio) : null, d && d.ci ? P(d.ci[0]) : null, d && d.ci ? P(d.ci[1]) : null, d && d.n ? cxpR2(d.mean) : null, d ? d.v : null); }
    a.push(r.all ? r.all.n : null, r.all ? P(r.all.ratio) : null, r.all ? cxpR2(r.all.mean) : null, cxpWkcNote(r, f) || null);
    out.push(a);
  });
  return out;
}
function cxpWkcLines(rows, o) {
  const f = o.wkc, L = [];
  L.push(o.scope + " 요일별 하루 등락 — " + f.spanName + (f.span ? "(" + f.span + "거래일)" : "") + " · " + o.sort,
    rows.length + "종목" + (f.last ? " · " + f.last + " 종가까지" : "") + " · 저장된 확정 일봉 · 실시간 아님", "");
  if (f.sum) L.push(f.sum, "");
  rows.forEach((r, i) => {
    L.push((i + 1) + ". " + r.sym + (r.name ? " " + r.name : "") + cxpKindTag(r));
    if (r.few) { L.push("   " + cxpWkcNote(r, f)); return; }
    L.push("   전체 오른 날 " + cxpWkcPer(r.all.ratio) + " · 하루 평균 " + cxpWkcPct(r.all.mean) + " (" + r.all.n + "거래일" + (r.from ? ", " + r.from + "부터" : "") + ")");
    L.push("   " + r.wd.map((d, k) => CXP_WKC_DAYS[k] + " " + (d.n ? cxpWkcPer(d.ratio) + "(" + cxpWkcPct(d.mean) + ", " + d.n + "일" + (d.v === "diff" ? ", 구간 밖" : d.v === "few" ? ", 표본 부족" : "") + ")" : "–")).join(" · "));
    const n = cxpWkcNote(r, f); if (n) L.push("   " + n);
  });
  L.push("", "요일 칸 = 그 요일에 오른 날 비율(0.00% 보다 오른 날, 보합은 오르지 않은 날로 셈)과 그 요일 하루 평균 등락률, 날 수. \"구간 밖\" = 그 요일 오른 날 비율의 95% 윌슨 구간에 그 종목 전체 비율이 들어가지 않음(화면의 노란 칸, 요일 칸이 " + f.nmin + "일 미만이면 표본 부족). "
    + "칸이 여럿이면 차이가 없어도 우연히 5%쯤은 구간 밖으로 나옴. 하루 = 전일 종가 대비 그날 종가, 요일 = 미국 날짜라 월요일은 주말을 지난 등락. 종목끼리 같이 움직여 서로 독립이 아님. 셈은 차트 탭 \"요일별 하루 등락\" 칸과 같음. 지난 기록을 요일로 나눠 센 것일 뿐 다음 요일의 방향·확률이 아닙니다.");
  return L;
}
// ── 한 주 단위 표 (2026-12-30 18:31 개발 작업, 18:10 메모의 다음 후보 "내보내기가 없는 비교 탭 표" 중 weekcmp) — "wyc" (weekcmp.js give 가 넘긴 줄 그대로) ──
// 새 계산 없음 — weekcmp.js wycRow · wycPack(= weekret.js wkyWeeks · wkyCalc 셈)이 낸 값을 옮겨 적고 반올림만 한다(글: 화면과 같은 소수 첫째 자리, CSV: 소수 둘째 자리).
// rows[{sym, date, ok, w[{k, d0, d, r %|null, done, days}|null], u, n, last %, lastW{k, d0, d, days}, amed %, times, upN, downN, run, dir}]
// o.wyc = {view "w"|"u", keys(볼 주의 월요일), live(맨 오른쪽 주가 진행 중), last(가장 늦은 마지막 시세일), k(마지막 끝난 주), span 52, big 2, min 8, sum(화면 요약 글), eps 0.05}
const cxpWycMd = d => +d.slice(5, 7) + "/" + +d.slice(8, 10);
const cxpWycPct = (v, e) => (cxpNum(v) ? (Math.abs(v) < e ? "" : v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(1) + "%" : "–");
const cxpWycWk = w => cxpWycMd(w.d0) + "~" + cxpWycMd(w.d);
function cxpWycNote(r, f) {
  if (!r.ok) return "저장 일봉이 없어 셀 수 없음";
  if (f.view === "u" && !r.u) return "끝난 주가 " + r.n + "주뿐이라 세지 않음(" + f.min + "주 이상일 때 셈)";
  return [f.last && r.date && r.date !== f.last ? "마지막 거래일이 다름(" + r.date + ")" : "", f.view === "u" && r.lastW && f.k && r.lastW.k !== f.k ? "마지막 끝난 주가 다름(" + r.lastW.d0 + "~" + r.lastW.d + ")" : "",
    f.view === "u" && r.u && r.n < f.span ? "기록이 1년보다 짧음(끝난 주 " + r.n + "개)" : ""].filter(Boolean).join(" / ");
}
function cxpWycCsv(rows, o) {
  const f = o.wyc, out = [];
  if (f.view === "w") {
    const head = ["ticker", "name", "type", "last_date"];
    f.keys.forEach(k => head.push("week_" + k + "_pct", "week_" + k + "_end_date", "week_" + k + "_done", "week_" + k + "_trading_days"));
    out.push(head.concat(["note"]));
    rows.forEach(r => { const a = [r.sym, r.name || null, r.etf ? "ETF" : "주식", r.date || null];
      f.keys.forEach((k, i) => { const p = r.w[i]; a.push(p ? cxpR2(p.r) : null, p ? p.d : null, p ? (p.done ? "yes" : "no") : null, p ? p.days : null); });
      a.push(cxpWycNote(r, f) || null); out.push(a); });
    return out;
  }
  out.push(["ticker", "name", "type", "last_date", "last_week_start", "last_week_end", "last_week_pct", "streak_weeks", "streak_dir", "usual_abs_week_pct", "times_usual", "up_weeks", "down_weeks", "weeks_counted", "span_weeks_max", "note"]);
  rows.forEach(r => { const L = r.u ? r.lastW : null;
    out.push([r.sym, r.name || null, r.etf ? "ETF" : "주식", r.date || null, L ? L.d0 : null, L ? L.d : null, r.u ? cxpR2(r.last) : null, r.u ? r.run : null, r.u ? (r.dir > 0 ? "up" : r.dir < 0 ? "down" : "flat") : null,
      r.u ? cxpR2(r.amed) : null, r.u && cxpNum(r.times) ? cxpR2(r.times) : null, r.u ? r.upN : null, r.u ? r.downN : null, r.n, f.span, cxpWycNote(r, f) || null]); });
  return out;
}
function cxpWycLines(rows, o) {
  const f = o.wyc, e = f.eps || 0.05, L = [];
  L.push(o.scope + " 한 주 단위 — " + (f.view === "w" ? "주마다(최근 " + f.keys.length + "주)" : "평소와 견주면(최근 1년)") + " · " + o.sort,
    rows.length + "종목" + (f.last ? " · " + f.last + " 종가까지" : "") + " · 저장된 확정 일봉 · 실시간 아님", "");
  if (f.sum) L.push(f.sum, "");
  rows.forEach((r, i) => {
    L.push((i + 1) + ". " + r.sym + (r.name ? " " + r.name : "") + cxpKindTag(r));
    const n = cxpWycNote(r, f);
    if (!r.ok || (f.view === "u" && !r.u)) { L.push("   " + n); return; }
    if (f.view === "w") L.push("   " + f.keys.map((k, j) => { const p = r.w[j];
      return cxpWycMd(k) + " 주 " + (!p ? "– (기록 없음)" : p.r == null ? "– (앞 주 없음)" : cxpWycPct(p.r, e) + (!p.done ? "(" + cxpWycMd(p.d) + " 까지, 진행 중)" : p.days < 5 ? "(거래일 " + p.days + "일)" : "")); }).join(" · "));
    else {
      L.push("   마지막 끝난 주(" + cxpWycWk(r.lastW) + ") " + cxpWycPct(r.last, e) + " · " + (r.dir ? r.run + "주째 " + (r.dir > 0 ? "오름" : "내림") : "제자리"));
      L.push("   평소 한 주 ±" + (cxpNum(r.amed) ? r.amed.toFixed(1) : "–") + "% · 마지막 주는 " + (cxpNum(r.times) ? r.times.toFixed(1) + "배" : "–") + " · 오른 주 " + r.upN + " · 내린 주 " + r.downN + " / " + r.n + "주");
    }
    if (n) L.push("   " + n);
  });
  L.push("", f.view === "w"
    ? "한 주 = 달력의 월~금, 주 이름 = 그 주 월요일. 한 주 등락 = 그 주 마지막 거래일 종가 ÷ 바로 앞 주 마지막 거래일 종가 − 1. \"진행 중\"은 금요일 종가가 아직 저장되지 않은 주라 한 주가 다 지난 값이 아님. \"거래일 N일\"은 휴장이 낀 주. 주가 " + f.keys.length + "개뿐이라 표본이 매우 적음."
    : "평소 한 주 = 최근 1년(끝난 주 " + f.span + "개까지) 한 주 등락의 크기(오름 · 내림 구분 없음) 가운데 값, \"몇 배\" = 마지막 끝난 주 크기 ÷ 평소 한 주, \"N주째\" = 마지막 끝난 주와 같은 방향으로 이어진 주 수. 끝난 주가 " + f.min + "개 미만이면 세지 않음. 오른 주 · 내린 주 수는 그 기간의 흐름을 따라가며 확률이 아님.");
  L.push("종목끼리 같이 움직여 서로 독립이 아님. 레버리지 ETF 는 따라가는 지수보다 크게 나옴. 셈은 차트 탭 \"한 주 단위로 보면\" 칸과 같음. 지난 기록을 센 것일 뿐 다음 주의 방향 · 확률이 아닙니다.");
  return L;
}
// ── 나스닥이 내린 날 · 오른 날 표 (2026-12-31 06:10 개발 작업 — 내보내기가 없던 비교 탭 표 updown.js) — "udc" (updown.js give 가 넘긴 줄)
// 새 계산 없음 — updown.js cmpUdPair · cmpUdPack 이 낸 값을 옮겨 적고 반올림만 한다(글: 평균 소수 둘째 · 오차 폭 소수 첫째 · 버틴 날 정수 %, CSV: 소수 둘째 자리).
// rows[{sym, isB, days, from, to, short, nDown, nUp, nBig, flat, down{m,err}, up, held, heldN, big|null, downB, upB, bigB, odd}] — 첫 줄은 기준 QQQ(화면과 같은 차례)
// o.udc = {n 126|252|0, spanName, days, from, to, base "QQQ", min 20, big −2, bigMin 10, sum(화면 요약 글 그대로)}
const cxpUdcPct = v => (cxpNum(v) ? (v > 0 ? "+" : v < 0 ? "\u2212" : "") + Math.abs(v).toFixed(2) + "%" : "–");
const cxpUdcErr = m => (m && cxpNum(m.err) ? "±" + m.err.toFixed(1) + "%p" : "");
function cxpUdcNote(r, f) {
  if (r.short) return "표본 부족(" + f.base + " 가 내린 날 " + r.nDown + "일 · 오른 날 " + r.nUp + "일 — 각각 " + f.min + "일 이상이어야 셈)";
  const L = [];
  if (r.isB) L.push("기준 줄");
  if (r.odd) L.push("시세가 짧아 가진 " + r.days + "거래일만 씀(" + r.from + " ~ " + r.to + ") — 다른 줄과 기간이 달라 바로 견주기 어려움");
  if (!r.big) L.push("크게 내린 날 " + r.nBig + "일뿐(" + f.bigMin + "일 미만이라 평균을 내지 않음)");
  return L.join(" · ");
}
function cxpUdcCsv(rows, o) {
  const f = o.udc || { spanName: "", base: "QQQ", min: 20, bigMin: 10 }, P = v => (cxpNum(v) ? cxpR2(v) : null), M = m => (m ? P(m.m) : null), E = m => (m ? P(m.err) : null), yn = v => (v == null ? null : v ? "yes" : "no");
  const out = [["ticker", "name", "type", "is_base", "span_label", "return_days", "from", "to", "qqq_down_days", "qqq_up_days", "qqq_flat_days",
    "down_day_mean_pct", "down_day_err95_pp", "up_day_mean_pct", "up_day_err95_pp", "held_on_down_days_pct", "held_days", "qqq_big_down_days", "big_down_day_mean_pct", "big_down_day_err95_pp",
    "qqq_down_day_mean_pct", "qqq_up_day_mean_pct", "qqq_big_down_day_mean_pct", "same_period_as_base", "note"]];
  rows.forEach(r => out.push([r.sym, r.name || null, r.etf ? "ETF" : "주식", yn(r.isB), f.spanName, r.days || null, r.from, r.to, r.nDown, r.nUp, r.short ? null : r.flat,
    M(r.down), E(r.down), M(r.up), E(r.up), cxpNum(r.held) ? Math.round(r.held) : null, cxpNum(r.heldN) ? r.heldN : null, r.nBig, M(r.big), E(r.big),
    P(r.downB), P(r.upB), P(r.bigB), r.short || r.isB ? null : yn(!r.odd), cxpUdcNote(r, f) || null]));
  return out;
}
function cxpUdcLines(rows, o) {
  const f = o.udc, L = [];
  if (!f) return [o.scope + " 나스닥이 내린 날 · 오른 날 — 셀 수 있는 종목이 없습니다."];
  L.push(o.scope + " 나스닥이 내린 날 · 오른 날 — " + f.spanName + "(" + f.days + "거래일, " + f.from + " ~ " + f.to + ") · " + o.sort,
    rows.length + "줄(기준 " + f.base + " 포함) · 저장된 확정 일봉 · 실시간 아님", "");
  if (f.sum) L.push(f.sum, "");
  rows.forEach((r, i) => {
    L.push((i + 1) + ". " + r.sym + (r.name ? " " + r.name : "") + cxpKindTag(r) + (r.isB ? " — 기준" : ""));
    if (!r.short) {
      L.push("   내린 날 평균 " + cxpUdcPct(r.down && r.down.m) + "(" + [cxpUdcErr(r.down), r.nDown + "일"].filter(Boolean).join(", ") + ") · 오른 날 평균 " + cxpUdcPct(r.up && r.up.m) + "(" + [cxpUdcErr(r.up), r.nUp + "일"].filter(Boolean).join(", ") + ")");
      const b = r.big ? "크게 내린 날 평균 " + cxpUdcPct(r.big.m) + "(" + [cxpUdcErr(r.big), r.nBig + "일"].filter(Boolean).join(", ") + ")" : "";
      const h = !r.isB && cxpNum(r.held) ? "버틴 날 " + Math.round(r.held) + "%(" + r.heldN + "/" + r.nDown + "일)" : "";
      if (h || b) L.push("   " + [h, b].filter(Boolean).join(" · "));
    }
    const n = cxpUdcNote(r, f); if (n && !(r.isB && n === "기준 줄")) L.push("   " + n.replace(/^기준 줄 · /, ""));
  });
  L.push("", "내린 날 · 오른 날 = " + f.base + " 종가가 전날보다 내린 날 · 오른 날(정확히 0% 인 날은 어느 쪽에도 넣지 않음), 숫자는 그날 그 종목 등락률의 평균. 버틴 날 = " + f.base + " 가 내린 날 중 이 종목은 내리지 않은(0% 이상) 날의 비율. 크게 내린 날 = " + f.base + " 가 "
    + cxpUdcPct(f.big).replace(".00", "") + " 이하로 내린 날(" + f.bigMin + "일 미만이면 평균을 내지 않음). ±는 평균의 대략적인 95% 오차 폭(1.96 × 표준편차 ÷ √날 수, %p)으로, 두 종목 차이가 이보다 작으면 다르다고 보기 어려움. "
    + "실적 발표처럼 종목만의 사건이 있던 날도 들어 있고, 같은 날 함께 움직인 정도일 뿐 원인이 아님. 레버리지 ETF 는 하루 움직임이 원래 크게 설계돼 있음. 셈은 비교 탭 표 · 차트 탭 \"나스닥이 내린 날 · 오른 날\" 칸과 같음. 지난 기간의 집계이며 앞으로도 같다는 뜻이 아님.");
  return L;
}
// ── 고점에서 떨어진 뒤 표 (2026-12-31 06:50 개발 작업 — 내보내기가 없던 비교 탭 표 dfpcmp.js) — "dfc" (dfpcmp.js give 가 넘긴 줄)
// 새 계산 없음 — dfpcmp.js dfcRow · dfcPack 이 낸 값(계산은 dropfrom.js dfpCalc)을 옮겨 적고 반올림만 한다(글: 화면과 같은 소수 첫째, CSV: 소수 둘째 자리).
// rows[{sym, ok, len, from, to, peakD, now, n, done, down, worst, back, backMax, f21, f21n, f21up, f21base, open{d, wait, fall}|null}] — 화면 정렬 그대로
// o.dfc = {cut 5|10|15|20|30, nmin 10, h 21, last, diffLen, sum(화면 요약 글 그대로)}
const cxpDfcPct = v => (cxpNum(v) ? (Math.abs(v) < 0.05 ? "0.0%" : (v > 0 ? "+" : "\u2212") + Math.abs(v).toFixed(1) + "%") : "–");
const cxpDfcDay = v => (cxpNum(v) ? (v % 1 ? v.toFixed(1) : String(v)) + "일" : "–");
function cxpDfcNote(r, f) {
  if (!r.ok) return "셀 수 없음(저장된 확정 일봉 " + r.len + "일)";
  const L = [];
  if (!r.n) L.push("저장된 기록 안에서 \u2212" + f.cut + "%만큼 떨어진 적 없음");
  else if (r.n < f.nmin) L.push("표본 부족(" + r.n + "번 — " + f.nmin + "번 미만)");
  if (r.n && r.done < r.n) L.push("아직 못 되찾은 하락 " + (r.n - r.done) + "번은 되찾기 가운데 값에 들어가지 않음");
  if (f.last && r.to !== f.last) L.push("마지막 거래일 " + r.to + "(다른 종목과 다름)");
  return L.join(" · ");
}
function cxpDfcCsv(rows, o) {
  const f = o.dfc || { cut: 10, nmin: 10, h: 21 }, P = v => (cxpNum(v) ? cxpR2(v) : null), yn = v => (v ? "yes" : "no");
  const out = [["ticker", "name", "type", "cut_pct", "days_stored", "from", "to", "peak_date", "now_from_peak_pct", "at_peak", "open_drop_date", "open_drop_days", "drops", "recovered", "thin_sample",
    "further_down_median_pct", "further_down_worst_pct", "recover_days_median", "recover_days_max", "after_" + f.h + "d_median_pct", "after_" + f.h + "d_count", "after_" + f.h + "d_up_count", "any_day_" + f.h + "d_median_pct", "note"]];
  rows.forEach(r => {
    if (!r.ok) { out.push([r.sym, r.name || null, r.etf ? "ETF" : "주식", f.cut, r.len || null].concat(Array(18).fill(null), [cxpDfcNote(r, f) || null])); return; }
    out.push([r.sym, r.name || null, r.etf ? "ETF" : "주식", f.cut, r.len, r.from, r.to, r.peakD, P(r.now), yn(r.now > -0.05), r.open ? r.open.d : null, r.open ? r.open.wait : null, r.n, r.done, yn(r.n > 0 && r.n < f.nmin),
      r.n ? P(r.down) : null, r.n ? P(r.worst) : null, r.done ? P(r.back) : null, r.done ? r.backMax : null, r.f21n ? P(r.f21) : null, r.n ? r.f21n : null, r.f21n ? r.f21up : null, P(r.f21base), cxpDfcNote(r, f) || null]);
  });
  return out;
}
function cxpDfcLines(rows, o) {
  const f = o.dfc, L = [];
  if (!f) return [o.scope + " 고점에서 떨어진 뒤 — 셀 수 있는 종목이 없습니다."];
  const X = "\u2212" + f.cut + "%";
  L.push(o.scope + " 고점에서 떨어진 뒤 — " + X + " · " + o.sort, rows.length + "종목 · 저장된 확정 일봉 종가" + (f.last ? "(" + f.last + " 까지)" : "") + " · 실시간 아님", "");
  if (f.sum) L.push(f.sum, "");
  rows.forEach((r, i) => {
    L.push((i + 1) + ". " + r.sym + (r.name ? " " + r.name : "") + cxpKindTag(r));
    if (!r.ok) { L.push("   " + cxpDfcNote(r, f)); return; }
    L.push("   지금 " + (r.now > -0.05 ? "고점(" + r.to + " 종가)" : "고점 대비 " + cxpDfcPct(r.now) + "(고점 " + r.peakD + ")") + (r.open ? " · 못 되찾음 " + r.open.wait + "일째(" + r.open.d + " 부터)" : ""));
    if (!r.n) { L.push("   " + X + " 이상 떨어진 횟수 0번"); }
    else {
      L.push("   " + X + " 이상 떨어진 횟수 " + r.n + "번(되찾음 " + r.done + "번)"
        + " · 그 뒤 더 하락 가운데 " + (r.down > -0.05 ? "없음" : cxpDfcPct(r.down)) + "(최대 " + cxpDfcPct(r.worst) + ")");
      L.push("   되찾기까지 " + (r.done ? "가운데 " + cxpDfcDay(r.back) + "(최대 " + cxpDfcDay(r.backMax) + ")" : "아직 없음")
        + " · 1개월 뒤 " + (r.f21n ? "가운데 " + cxpDfcPct(r.f21) + "(" + r.f21n + "번 중 " + r.f21up + "번 오름, 아무 날 " + cxpDfcPct(r.f21base) + ")" : "아직 셀 수 없음"));
    }
    const n = cxpDfcNote(r, f); if (n) L.push("   " + n);
  });
  L.push("", "고점 = 그날까지 저장된 종가 가운데 가장 높은 값(저장된 기록 첫날 무렵부터라 그 전 고점은 모름). 떨어진 날 = 종가가 고점에서 처음으로 " + f.cut + "% 이상 낮아진 날이며, 종가로 고점을 되찾은 뒤에야 다음 번을 셈. "
    + "그 뒤 더 하락 = 떨어진 날 종가에서 되찾기 전 가장 낮은 종가까지, 되찾기 = 떨어진 날에서 종가가 고점 이상이 된 날까지 거래일(이미 되찾은 것만 센 가운데 값이라 못 되찾은 하락이 있으면 실제보다 짧게 보임), "
    + "1개월 뒤 = 떨어진 날 종가에서 " + f.h + "거래일 뒤 종가까지 등락의 가운데 값(아무 날 = 기록 안 모든 날에서 " + f.h + "거래일 뒤의 가운데 값). " + f.nmin + "번 미만은 표본 부족. "
    + (f.diffLen ? "저장된 기록 길이가 종목마다 달라 지나온 시기가 다르므로 그대로 견주기 어려움. " : "")
    + "셈은 비교 탭 표 · 차트 탭 \"고점에서 떨어진 뒤\" 칸과 같음. 지난 기록을 센 것이며 앞으로도 되찾는다는 뜻이 아님.");
  return L;
}
function cmpExpText(kind, rows, fmt, o) {
  if (!rows || !rows.length) return "";
  if (kind === "h24") return fmt === "csv" ? cxpCsvJoin(cxpH24Csv(rows, o), rows) : cxpH24Lines(rows, o).join("\n");
  if (kind === "fin") return fmt === "csv" ? cxpFinCsv(rows, o).map(a => a.map(watchCsvCell).join(",")).join("\n") : cxpFinLines(rows, o).join("\n");
  if (kind === "corr" && fmt !== "text") return (fmt === "pairs" ? cxpCorrPairCsv(o, rows) : cxpCorrCsv(o)).map(a => a.map(watchCsvCell).join(",")).join("\n");
  const day = kind === "day", type = r => (r.etf ? "ETF" : "주식");
  if (fmt === "csv" && (kind === "dd" || kind === "mon")) return cxpCsvJoin((kind === "dd" ? cxpDdCsv(rows) : cxpMonCsv(rows, o)), rows);
  if (fmt === "csv" && kind === "mav") return cxpCsvJoin(cxpMavCsv(rows, o), rows);
  if (fmt === "csv" && (kind === "mcx" || kind === "zon")) return cxpCsvJoin((kind === "mcx" ? cxpMcxCsv(rows, o) : cxpZonCsv(rows, o)), rows);
  if (fmt === "csv" && kind === "flp") return cxpCsvJoin(cxpFlpCsv(rows, o), rows);
  if (fmt === "csv" && (kind === "emv" || kind === "avx" || kind === "tgd")) return cxpCsvJoin((kind === "emv" ? cxpEmvCsv : kind === "avx" ? cxpAvxCsv : cxpTgdCsv)(rows, o), rows);
  if (fmt === "csv" && kind === "adx") return cxpCsvJoin(cxpAdxCsv(rows, o), rows);
  if (fmt === "csv" && kind === "cdl") return cxpCsvJoin(cxpCdlCsv(rows, o), rows);
  if (fmt === "csv" && kind === "bmv") return cxpCsvJoin(cxpBmvCsv(rows, o), rows);
  if (fmt === "csv" && kind === "nxd") return cxpCsvJoin(cxpNxdCsv(rows, o), rows);
  if (fmt === "csv" && kind === "dst") return cxpCsvJoin(cxpDstCsv(rows, o), rows);
  if (fmt === "csv" && kind === "ytd") return cxpCsvJoin(cxpYtdCsv(rows, o), rows);
  if (fmt === "csv" && kind === "vsp") return cxpCsvJoin(cxpVspCsv(rows, o), rows);
  if (fmt === "csv" && kind === "hlc") return cxpCsvJoin(cxpHlcCsv(rows, o), rows);
  if (fmt === "csv" && kind === "dpc") return cxpCsvJoin(cxpDpcCsv(rows, o), rows);
  if (fmt === "csv" && kind === "dcc") return cxpCsvJoin(cxpDccCsv(rows, o), rows);
  if (fmt === "csv" && kind === "vrc") return cxpCsvJoin(cxpVrcCsv(rows, o), rows);
  if (fmt === "csv" && kind === "stc") return cxpCsvJoin(cxpStcCsv(rows, o), rows);
  if (fmt === "csv" && kind === "hdc") return cxpCsvJoin(cxpHdcCsv(rows, o), rows);
  if (fmt === "csv" && kind === "krc") return cxpCsvJoin(cxpKrcCsv(rows, o), rows);
  if (fmt === "csv" && kind === "mxc") return cxpCsvJoin(cxpMxcCsv(rows, o), rows);
  if (fmt === "csv" && kind === "gpc") return cxpCsvJoin(cxpGpcCsv(rows, o), rows);
  if (fmt === "csv" && kind === "wkc") return cxpCsvJoin(cxpWkcCsv(rows, o), rows);
  if (fmt === "csv" && kind === "wyc") return cxpCsvJoin(cxpWycCsv(rows, o), rows);
  if (fmt === "csv" && kind === "udc") return cxpCsvJoin(cxpUdcCsv(rows, o), rows);
  if (fmt === "csv" && kind === "dfc") return cxpCsvJoin(cxpDfcCsv(rows, o), rows);
  if (fmt === "csv" && kind === "trl") return cxpCsvJoin(cxpTrlCsv(rows, o), rows);
  if (fmt === "csv" && kind === "mvp") return cxpCsvJoin(cxpMvpCsv(rows, o), rows);
  if (fmt === "csv" && (kind === "rel" || kind === "rkr")) return cxpCsvJoin((kind === "rel" ? cxpRelCsv(rows, o) : cxpRkrCsv(rows)), rows);
  if (fmt === "csv") {
    const kd = cxpKindCsvOn(rows);   // ETF 종류를 나눈 줄이 하나라도 있으면 맨 끝에 칸 하나(앞 칸 순서는 그대로)
    const fe = kind === "ret" && cxpFeeCsvOn(rows);   // 확인된 총보수가 있는 ETF 가 있으면 그 뒤에 한 칸 더(04:30)
    const out = [(day ? ["ticker", "name", "type"].concat(o.days.map(d => d + "_pct"), ["total_" + o.days.length + "d_pct", "usual_abs_move_pct"])
      : ["ticker", "name", "type", "price_date", "price", "d1_pct", "d5_pct", "d22_pct", "d63_pct", "note"]).concat(kd ? ["etf_kind_by_fund_name"] : [], fe ? ["expense_ratio_pct"] : [])];
    rows.forEach(r => out.push([r.sym, r.name || null, type(r)].concat(day ? r.cells.map(c => cxpR2(c.r)).concat([cxpR2(r.sum), cxpR2(r.med)])
      : [r.date, cxpR2(r.close)].concat(CXP_SPANS.map(s => cxpR2(r[s[0]])), [r.live ? "장중 값(미확정)" : null]), kd ? [cxpKindFull(r) || null] : [], fe ? [r.etf ? cxpFeeVal(r.fee) : null] : [])));
    return out.map(a => a.map(watchCsvCell).join(",")).join("\n");
  }
  const L = [], ds = [...new Set(rows.map(r => r.date))].sort(), one = ds.length === 1, live = !day && rows.some(r => r.live);
  if (kind === "dd") L.push(...cxpDdLines(rows, o));
  else if (kind === "mon") L.push(...cxpMonLines(rows, o));
  else if (kind === "rel") L.push(...cxpRelLines(rows, o));
  else if (kind === "rkr") L.push(...cxpRkrLines(rows, o));
  else if (kind === "mvp") L.push(...cxpMvpLines(rows, o));
  else if (kind === "mav") L.push(...cxpMavLines(rows, o));
  else if (kind === "mcx") L.push(...cxpMcxLines(rows, o));
  else if (kind === "zon") L.push(...cxpZonLines(rows, o));
  else if (kind === "flp") L.push(...cxpFlpLines(rows, o));
  else if (kind === "trl") L.push(...cxpTrlLines(rows, o));
  else if (kind === "emv") L.push(...cxpEmvLines(rows, o));
  else if (kind === "avx") L.push(...cxpAvxLines(rows, o));
  else if (kind === "tgd") L.push(...cxpTgdLines(rows, o));
  else if (kind === "adx") L.push(...cxpAdxLines(rows, o));
  else if (kind === "cdl") L.push(...cxpCdlLines(rows, o));
  else if (kind === "bmv") L.push(...cxpBmvLines(rows, o));
  else if (kind === "nxd") L.push(...cxpNxdLines(rows, o));
  else if (kind === "dst") L.push(...cxpDstLines(rows, o));
  else if (kind === "ytd") L.push(...cxpYtdLines(rows, o));
  else if (kind === "vsp") L.push(...cxpVspLines(rows, o));
  else if (kind === "hlc") L.push(...cxpHlcLines(rows, o));
  else if (kind === "dpc") L.push(...cxpDpcLines(rows, o));
  else if (kind === "dcc") L.push(...cxpDccLines(rows, o));
  else if (kind === "vrc") L.push(...cxpVrcLines(rows, o));
  else if (kind === "stc") L.push(...cxpStcLines(rows, o));
  else if (kind === "hdc") L.push(...cxpHdcLines(rows, o));
  else if (kind === "krc") L.push(...cxpKrcLines(rows, o));
  else if (kind === "mxc") L.push(...cxpMxcLines(rows, o));
  else if (kind === "gpc") L.push(...cxpGpcLines(rows, o));
  else if (kind === "wkc") L.push(...cxpWkcLines(rows, o));
  else if (kind === "wyc") L.push(...cxpWycLines(rows, o));
  else if (kind === "udc") L.push(...cxpUdcLines(rows, o));
  else if (kind === "dfc") L.push(...cxpDfcLines(rows, o));
  else if (kind === "corr") L.push(...cxpCorrLines(rows, o));
  else if (day) {
    L.push(o.scope + " 날마다 등락 — " + o.days[0] + " ~ " + o.days[o.days.length - 1], rows.length + "종목 · " + o.sort + " · 정규장 종가 기준 · 실시간 아님", "");
    const md = d => +d.slice(5, 7) + "/" + +d.slice(8);
    rows.forEach((r, i) => L.push((i + 1) + ". " + r.sym + cxpKindTag(r) + " — " + o.days.length + "일 전체 " + cxpPct(r.sum, 1), "   " + r.cells.map(c => md(c.d) + " " + cxpPct(c.r, 1)).join(" · ")));
    L.push("", "하루 = 그날 종가 ÷ 전날 종가, 전체 = 마지막 날 종가 ÷ 첫날의 전날 종가. 값이 없는 날이 있으면 전체를 비움(–). 날짜는 미국 거래일.");
  } else {
    L.push(o.scope + " 기간 등락률 — " + o.sort, rows.length + "종목 · " + (one ? ds[0] + (live ? " 기준" : " 종가 기준") : "기준일이 종목마다 다름(줄마다 적음)") + (live ? " · 장중 값(미확정)이 섞여 있음" : " · 실시간 아님"), "");
    rows.forEach((r, i) => L.push((i + 1) + ". " + r.sym + (r.name ? " " + r.name : "") + (one && !r.live ? "" : " (" + r.date + (r.live ? " 장중, 미확정" : "") + ")") + cxpKindTag(r), "   " + CXP_SPANS.map(s => s[1] + " " + cxpPct(r[s[0]], 2)).join(" · ")));
    L.push("", "1개월 = 22거래일, 3개월 = 63거래일 전 종가 대비. 시세가 모자란 칸은 비움(–).");
  }
  if ((kind === "ret" || day) && cxpKindCsvOn(rows)) L.push(cxpKindNote(rows));
  if (kind === "ret") { const fl = cxpFeeLine(rows, o.feeState, false); if (fl) L.push(fl); }
  else if (kind !== "ret" && !day) { const en = cxpEtkNote(rows); if (en) L.push(en); }
  L.push("가격 기준: 분할 조정, 배당 미반영. 지난 기록이며 순서는 고른 정렬일 뿐 추천 순위가 아닙니다.");
  const f = cxpFill(rows); if (f) L.push(f);
  if (o.source) L.push("출처: " + o.source);
  L.push(XEX_FOOT);
  return L.join("\n");
}
// index.json 의 segments 에서 이 종목들의 일봉 출처 이름만(겹침 없음)
function cxpSource(metas, syms) {
  const s = new Set(); (metas || []).forEach(t => { if (syms.includes(t.sym)) (t.segments || []).forEach(x => { if (x && x.source) s.add(x.source); }); });
  return [...s].join(" · ");
}
// 2027-01-02 00:50 개발 작업: 비교 탭 "… 표 내보내기" 칸마다 "앱으로 보내기"(휴대폰 공유 창). 공유 창 제목 — "등락률 표 · NVDA · QQQ · SPY 외 2종목" / 종목 없으면 표 이름만 / 표 이름도 없으면 "비교 표"
function cxpShareTitle(label, syms) {
  const L = String(label == null ? "" : label).replace(/\s+/g, " ").trim() || "비교 표";
  const S = (Array.isArray(syms) ? syms : []).map(x => String(x == null ? "" : x).trim()).filter(Boolean);
  if (!S.length) return L;
  return L + " · " + S.slice(0, 3).join(" · ") + (S.length > 3 ? " 외 " + (S.length - 3) + "종목" : "");
}
// 공유 결과: err 없으면 "ok" · AbortError(공유 창 닫음) "cancel" · 그 밖(막힌 곳 · 공유 기능 없음) "copy". symcopy.js sycShareOutcome 과 같은 규칙(그 파일이 없어도 돌게 따로 둠)
function cxpShareOutcome(err) {
  if (err == null) return "ok";
  const n = typeof err === "string" ? err : err && err.name;
  return n === "AbortError" ? "cancel" : "copy";
}
if (typeof module !== "undefined") module.exports = { cxpZonUozOf, cxpZonUozLine, cxpZonUozCsv, cxpZonUozWhy, CXP_UOZ_COLS, cxpZonTrxOf, cxpZonTrxLine, cxpZonTrxCsv, cxpZonTrxWhy, CXP_TRX_COLS, cxpShareTitle, cxpShareOutcome, cxpDfcCsv, cxpDfcLines, cxpDfcNote, cxpDfcPct, cxpUdcCsv, cxpUdcLines, cxpUdcNote, cxpUdcPct, cxpMxcCsv, cxpMxcLines, cxpMxcNote, cxpMxcPct, cxpKrcCsv, cxpKrcLines, cxpKrcNote, cxpKrcPct, cxpHdcCsv, cxpHdcLines, cxpHdcNote, cxpHdcPct, cxpStcCsv, cxpStcLines, cxpStcNote, cxpStcPct, cxpVrcCsv, cxpVrcLines, cxpVrcNote, cxpVrcSize, cxpDccCsv, cxpDccLines, cxpDccNote, cxpDpcCsv, cxpDpcLines, cxpDpcNote, cxpHlcCsv, cxpHlcLines, cxpHlcNote, cxpWycCsv, cxpWycLines, cxpWycNote, cxpWkcCsv, cxpWkcLines, cxpWkcNote, cxpGpcCsv, cxpGpcLines, cxpGpcNote, cxpVspCsv, cxpVspLines, cxpVspNote, cxpYtdCsv, cxpYtdLines, cxpYtdNote, cxpYtdSpan, cxpRkrMartinBootCsv, cxpDstBoot, cxpDstBootTxt, cxpDstEs, cxpDstEsLine, cxpH24Kst, cxpH24Lines, cxpH24Csv, CXP_FMTS, cxpFeeVal, cxpFeeCsvOn, cxpFeeLine, cxpCorrPairCsv, cxpCorrKindNote, cxpEtkFull, cxpEtkMap, cxpEtkCsv, cxpCsvJoin, cxpEtkNote, cxpKindFull, cxpKindTag, cxpKindCsvOn, cxpKindNote, cxpPct, cxpR2, cxpFill, cxpSource, cxpFinCsv, cxpFinLines, cxpFinNote, cxpRelCsv, cxpRelLines, cxpRelNote, cxpRkrCsv, cxpRkrLines, cxpRkrNote, cxpCorrPairs, cxpCorrCsv, cxpCorrPairCsv, cxpCorrLines, cxpMvpNote, cxpMvpCsv, cxpMvpLines, cxpMavNote, cxpMavCsv, cxpMavLines, cxpMcxNote, cxpMcxCsv, cxpMcxLines, cxpZonNote, cxpZonCsv, cxpZonLines, cxpZonMfcOf, cxpZonMfcLine, cxpZonMfcCsv, cxpZonOscOf, cxpZonOscLine, cxpZonOscCsv, cxpZonKltOf, cxpZonCmfOf, cxpZonCmfLine, cxpZonCmfCsv, cxpZonOscAllCsv, cxpOscAllDiff, CXP_OSC_ALL_COLS, CXP_CMF_COLS, cxpZonKltLine, cxpZonKltCsv, CXP_KLT_COLS, cxpFlpNote, cxpFlpCsv, cxpFlpLines, cxpTrlNote, cxpTrlCsv, cxpTrlLines, cxpEmvNote, cxpEmvCsv, cxpEmvLines, cxpAvxCsv, cxpAvxLines, cxpTgdCsv, cxpTgdLines, cxpAdxCsv, cxpAdxLines, cxpAdxNote, cxpCdlCsv, cxpCdlLines, cxpCdlNote, cxpBmvCsv, cxpBmvLines, cxpBmvNote, cxpNxdCell, cxpNxdNote, cxpNxdCsv, cxpNxdLines, cxpDstPlace, cxpDstNote, cxpDstCsv, cxpDstLines, cmpExpText, cxpZonObvOf, cxpZonObvLine, cxpZonObvCsv, cxpZonObvWhy, CXP_OBV_COLS, cxpZonIchOf, cxpZonIchLine, cxpZonIchCsv, cxpZonIchWhy, cxpZonHakOf, cxpZonHakLine, cxpZonHakCsv, cxpZonHakWhy, CXP_HAK_COLS, cxpZonSptOf, cxpZonSptLine, cxpZonSptCsv, cxpZonSptWhy, CXP_SPT_COLS, cxpZonDchOf, cxpZonDchLine, cxpZonDchCsv, cxpZonDchWhy, cxpZonVtxOf, cxpZonVtxLine, cxpZonVtxCsv, cxpZonVtxWhy, CXP_VTX_COLS, cxpZonChpOf, cxpZonChpLine, cxpZonChpCsv, cxpZonChpWhy, CXP_CHP_COLS, CXP_DCH_COLS, CXP_ICH_COLS };

let cmpExpGive = () => {};
if (typeof document !== "undefined") (() => {
  const mk = (tag, id, cls, text) => { const e = document.createElement(tag); if (id) e.id = id; if (cls) e.className = cls; if (text != null) e.textContent = text; if (tag === "button") e.type = "button"; return e; };
  // 앞부분은 watch.js 내보내기 칸과 같은 모양 — 그 규칙은 관심종목 탭을 연 뒤에야 생겨서, 먼저 여는 비교 · 시장 탐색 탭의 내보내기 칸이 깨져 보이던 것을 여기서 처음부터 넣는다
  const css = mk("style"); css.textContent = ".wxbox{display:flex;flex-direction:column;gap:8px}.wxbox>.wbtn{align-self:flex-start}.wxpanel{display:flex;flex-direction:column;gap:8px;background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:12px}.wxpanel[hidden]{display:none}.wxpanel .seg{align-self:flex-start;flex-wrap:wrap}.wxpanel .seg button{min-height:36px}.wxpanel textarea{font-family:var(--num);font-size:13px;line-height:1.45;color:var(--ink);background:var(--bg);border:1px solid var(--line);border-radius:10px;padding:9px 10px;width:100%;min-width:0;resize:vertical;white-space:pre;overflow:auto}.wxbox[hidden]{display:none}"
    + ".cxpbox{min-width:0}.cxpbox .wbtn{min-height:44px}.cxpbox .seg{align-self:flex-start}.cxpbox .seg button{min-height:44px}.cxpbox .cxpa{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px}.cxpbox p{margin:0;overflow-wrap:anywhere}"; document.head.appendChild(css);
  // id 앞글자 · 표 이름 · 놓을 자리(그 칸 바로 앞)
  const make = (kind, id, label, spot) => {
    const box = mk("section", id + "Box", "wxbox cxpbox"), btn = mk("button", id + "Btn", "wbtn", label + " 내보내기 ▾"), panel = mk("div", id + "Panel", "wxpanel");
    box.setAttribute("aria-label", label + " 내보내기"); panel.hidden = true; btn.setAttribute("aria-expanded", "false"); btn.setAttribute("aria-controls", panel.id);
    let fmt = "text", now = null;
    const say = mk("span", id + "State", "wqstate"); say.setAttribute("role", "status");
    const seg = mk("div", "", "seg"); seg.setAttribute("role", "group"); seg.setAttribute("aria-label", "내보낼 모양");
    (kind === "corr" ? CXP_FMTS.concat([["pairs", "쌍 목록(CSV)"]]) : CXP_FMTS).forEach(([v, w]) => { const b = mk("button", "", "", w); b.dataset.cxpf = v; b.setAttribute("aria-pressed", String(v === fmt)); b.addEventListener("click", () => { fmt = v; [...seg.children].forEach(c => c.setAttribute("aria-pressed", String(c === b))); fill(); }); seg.appendChild(b); });
    const ta = mk("textarea", id + "Text"); ta.readOnly = true; ta.rows = 9; ta.spellcheck = false; ta.setAttribute("aria-label", "내보낼 글");
    const acts = mk("div", "", "cxpa"), copy = mk("button", id + "Copy", "wbtn on", "복사"), share = mk("button", id + "Share", "wbtn", "앱으로 보내기"), note = mk("p", id + "Note", "wqnote");
    share.hidden = typeof navigator === "undefined" || typeof navigator.share !== "function";   // 공유 기능이 없는 브라우저(대개 PC)에서는 숨김
    acts.append(copy, share, say); panel.append(seg, ta, acts, note); box.append(btn, panel);
    function fill() {
      if (panel.hidden || !now) return;
      const metas = (typeof indexInfo !== "undefined" && indexInfo && indexInfo.tickers) || [], basis = typeof window.dyfBaseDay === "function" ? window.dyfBaseDay : () => null;
      const rows = now.rows.map(r => { const m = metas.find(t => t.sym === r.sym), b = books[r.sym]; let kd = null, ek = null; if (typeof cmpEtfKind === "function") { try { ek = cmpEtfKind(r.sym, b); } catch (e) { ek = null; } } if (kind === "ret" || kind === "day") kd = ek;
        let fee = null; if (kind === "ret" && b && b.type === "etf" && typeof xFeeOf === "function") { try { const f = xFeeOf(r.sym); fee = f ? f.er : null; } catch (e) { fee = null; } }
        const o = Object.assign({ name: m ? m.name : "", etf: !!b && b.type === "etf", base: basis(r.sym), kind: kd, etk: ek, fee }, r);
        if (kind === "zon" && b && now.zon) o.mfc = cxpZonMfcOf(b.rows, now.zon.span);   // 2026-12-30 23:31: MFI 14(mfzcmp.js 작은 표와 같은 셈)
        if (kind === "zon" && b && now.zon) o.osc = cxpZonOscOf(b.rows, now.zon.span);   // 2027-01-02 07:51: 스토캐스틱 · CCI · SAR(osccmp.js 작은 표와 같은 셈)
        if (kind === "zon" && b && now.zon) o.klt = cxpZonKltOf(b.rows, now.zon.span);   // 2027-01-02 09:50: 켈트너 채널(keltzone.js 칸과 같은 셈)
        if (kind === "zon" && b && now.zon) o.cmf = cxpZonCmfOf(b.rows, now.zon.span);   // 2027-01-02 11:50: 차이킨 자금 흐름 CMF 20(cmfzone.js 칸과 같은 셈)
        if (kind === "zon" && b && now.zon) o.obv = cxpZonObvOf(b.rows, now.zon.span);   // 2027-01-02 13:31: 거래량 누적 OBV(obvzone.js 칸과 같은 셈)
        if (kind === "zon" && b && now.zon) o.roc = cxpZonRocOf(b.rows, now.zon.span);   // 2027-01-02 14:50: 가격 변화율 ROC 12(roczone.js 칸과 같은 셈)
        if (kind === "zon" && b && now.zon) o.ich = cxpZonIchOf(b.rows, now.zon.span);   // 2027-01-02 16:10: 일목 구름(ichzone.js 칸과 같은 셈)
        if (kind === "zon" && b && now.zon) o.hak = cxpZonHakOf(b.rows, now.zon.span);   // 2027-01-02 17:31: 하이킨아시 봉(hazone.js 칸과 같은 셈)
        if (kind === "zon" && b && now.zon) o.spt = cxpZonSptOf(b.rows, now.zon.span);   // 2027-01-02 18:50: 슈퍼트렌드(sptzone.js 칸과 같은 셈)
        if (kind === "zon" && b && now.zon) o.dch = cxpZonDchOf(b.rows, now.zon.span);   // 2027-01-02 20:10: 돈치안 채널(dchzone.js 칸과 같은 셈)
        if (kind === "zon" && b && now.zon) o.vtx = cxpZonVtxOf(b.rows, now.zon.span);   // 2027-01-02 21:31: 보텍스 VI+ · VI−(vtxzone.js 칸과 같은 셈)
        if (kind === "zon" && b && now.zon) o.chp = cxpZonChpOf(b.rows, now.zon.span);   // 2027-01-02 22:50: 초피니스 지수(chopzone.js 칸과 같은 셈)
        if (kind === "zon" && b && now.zon) o.trx = cxpZonTrxOf(b.rows, now.zon.span);   // 2027-01-03 00:10: TRIX 18(trixzone.js 칸과 같은 셈)
        if (kind === "zon" && b && now.zon) o.uoz = cxpZonUozOf(b.rows, now.zon.span);   // 2027-01-03 01:31: 얼티밋 오실레이터 UO(uozone.js 칸과 같은 셈)
        return o; });
      const feeState = typeof EKF !== "undefined" && EKF ? EKF.state : "failed";
      const t = cmpExpText(kind, rows, fmt, { sort: now.sort, scope: now.scope, days: now.days, span: now.span, months: now.months, med: now.med, view: now.view, got: now.got, left: now.left, n: now.n, ref: now.ref, sec: now.sec, mode: now.mode, corr: now.corr, mv: now.mv, mav: now.mav, mcx: now.mcx, zon: now.zon, flp: now.flp, trl: now.trl, emv: now.emv, avx: now.avx, tgd: now.tgd, adx: now.adx, cdl: now.cdl, bmv: now.bmv, nxd: now.nxd, dst: now.dst, ytd: now.ytd, vsp: now.vsp, hlc: now.hlc, dpc: now.dpc, dcc: now.dcc, vrc: now.vrc, stc: now.stc, hdc: now.hdc, krc: now.krc, mxc: now.mxc, gpc: now.gpc, wkc: now.wkc, wyc: now.wyc, udc: now.udc, dfc: now.dfc, h24: now.h24, feeState, source: cxpSource(metas, rows.map(r => r.sym)) });
      if (ta.value !== t) { ta.value = t; ta.scrollTop = 0; say.textContent = ""; }
      ta.style.whiteSpace = fmt !== "text" ? "pre" : "pre-wrap";
      if (kind === "corr") note.textContent = "고른 " + rows.length + "종목" + (fmt === "text" ? " · 보고 있는 보기 그대로, 기간 · 출처가 글에 함께 들어감" : fmt === "csv" ? " · 화면과 같은 종목 × 종목 표, 없는 값은 빈칸" : " · 쌍마다 한 줄, 지금 · 직전 · 달라진 만큼을 모두 담음" + (typeof cxpCorrKindNote === "function" ? cxpCorrKindNote(rows) : ""));
      else if (kind === "flp" && fmt === "csv") note.textContent = "지금 정렬 그대로 " + rows.length + "종목 · " + (now.flp.view === "near" ? "종목마다 경계 전부를 한 줄씩, 화면에 보이는 것은 nearest 칸에 표시" : "종목마다 한 줄") + " · 가격은 달러, 거리는 %, 없는 값은 빈칸";
      else if (kind === "trl") note.textContent = "화면에 고른 보기 그대로 " + rows.length + "종목" + (now.trl.view === "mine" ? " · 내 산 기록에서 나온 값이 들어 있음" : "") + (fmt === "csv" ? " · 가격은 달러, 등락과 거리는 %, 없는 값은 빈칸" : " · 기준일 · 출처가 글에 함께 들어감");
      else if (kind === "adx") note.textContent = "화면에 고른 기간 · 정렬 그대로 " + rows.length + "종목" + (fmt === "csv" ? " · 종목마다 한 줄, 일봉 · 주봉 ADX · DI · 구간별 날 수를 모두 담음 · 몫은 %, 없는 값은 빈칸" : " · 기준일 · 출처가 글에 함께 들어감");
      else if (kind === "cdl") note.textContent = "화면에 고른 모양 · 기간 · 며칠 뒤 · 정렬 그대로 " + rows.length + "종목" + (fmt === "csv" ? " · 종목마다 한 줄, 나온 날 · 그 모양 뒤 · 모든 날 · 겹침 없는 날 · 95% 구간 · 마지막 봉 · 주봉(마지막 주)을 모두 담음 · 등락은 %, 차이는 %p, 없는 값은 빈칸" : " · 기준일 · 출처가 글에 함께 들어감");
      else if (kind === "bmv") note.textContent = "화면에 고른 일봉 · 주봉 · 쪽 · 기간 · 며칠 뒤 · 발표 날 · 정렬 그대로 " + rows.length + "종목" + (fmt === "csv" ? " · 종목마다 한 줄, 마지막 날 · 그런 날 수 · 그런 날 뒤 · 모든 날 · 겹침 없는 날 · 95% 구간을 모두 담음 · 등락은 %, 차이는 %p, 없는 값은 빈칸" : " · 기준일 · 출처가 글에 함께 들어감");
      else if (kind === "nxd") note.textContent = "화면에 고른 기간 · 국면 · 정렬 · 범위 그대로 " + rows.length + "종목" + (fmt === "csv" ? " · 종목마다 한 줄, 자기상관 · 오른 날 · 내린 날 · 모든 날(번수 · 오른 번 · 95% 구간) · 분산비를 모두 담음 · 비율은 %, 없는 값은 빈칸" : " · 기준일 · 출처가 글에 함께 들어감");
      else if (kind === "dst") note.textContent = "화면에 고른 길이 · 기간 · 정렬 · 범위 그대로 " + rows.length + "종목" + (fmt === "csv" ? " · 종목마다 한 줄, 분위수 · 폭 · 마지막 등락 자리 · 2배 밖 개수 · 치우침 · 꼬리 두께(표준오차 · 가장 먼 1개를 뺀 값) · 끝 5% 평균(개수 · 경계와 차이 · 묶어 다시 뽑은 가운데 95% 범위)을 모두 담음 · 등락은 %, 폭은 %p, 없는 값은 빈칸" : " · 기준일 · 출처가 글에 함께 들어감");
      else if (kind === "ytd") note.textContent = "화면에 고른 보기(" + (now.ytd.view === "q" ? "분기마다" : now.ytd.yl) + ") · 정렬 · 범위 그대로 " + rows.length + "종목" + (fmt === "csv" ? " · 종목마다 한 줄, " + (now.ytd.view === "q" ? "분기마다 등락 · 시작 · 끝 날 · 온전한 분기인지" : "기준일 · 기준 종가 · 마지막 종가 · 등락 · " + (now.ytd.B ? now.ytd.base + " 대비 · " : "") + "낙폭 · 고점 날 · 고점에서") + "를 모두 담음 · 등락은 %, 차이는 %p, 가격은 달러, 없는 값은 빈칸" : " · 기준일 · 출처가 글에 함께 들어감");
      else if (kind === "vsp") note.textContent = "화면에 고른 기간 · 며칠 뒤 · 정렬 · 범위 그대로 " + rows.length + "종목" + (fmt === "csv" ? " · 종목마다 한 줄, 많은 날 수 · 많은 날 뒤 · 모든 날 · 차이 · 겹침 없는 날 · 95% 구간 · 최근 많은 날을 모두 담음 · 등락과 비율은 %, 차이는 %p, 없는 값은 빈칸" : " · 기준일 · 출처가 글에 함께 들어감");
      else if (kind === "hlc") note.textContent = "화면에 고른 기간 · 어느 날 뒤 · 며칠 뒤 · 정렬 · 범위 그대로 " + rows.length + "종목" + (fmt === "csv" ? " · 종목마다 한 줄, 최고 · 최저 종가와 날짜 · 신고가 · 신저가 날 수 · 그날 뒤 · 모든 날 · 차이 · 겹침 없는 날 · 95% 구간을 모두 담음 · 가격은 달러, 등락과 비율은 %, 차이는 %p, 없는 값은 빈칸" : " · 기준일 · 출처가 글에 함께 들어감");
      else if (kind === "dpc") note.textContent = "화면에 고른 기간 · 정렬 · 범위 그대로 " + rows.length + "종목" + (fmt === "csv" ? " · 종목마다 한 줄, 평소 폭 · 마지막 날 폭과 저가 · 고가 · 종가 · 종가 등락 · ATR · 위쪽 · 아래쪽 ⅓ 마감 날 수를 모두 담음 · 가격은 달러, 폭과 비율은 %, 없는 값은 빈칸" : " · 기준일 · 출처가 글에 함께 들어감");
      else if (kind === "dcc") note.textContent = "화면에 고른 횟수 · 정렬 · 범위 그대로 " + rows.length + "종목" + (fmt === "csv" ? " · 종목마다 한 줄, 나눠 산 결과와 평균 단가 · 한 번에 산 결과와 첫날 종가 · 차이 · 가장 낮던 날(값 · 날짜) · 기간이 같은지를 모두 담음 · 등락은 %, 차이는 %p, 가격은 달러, 없는 값은 빈칸" : " · 기준일 · 출처가 글에 함께 들어감");
      else if (kind === "vrc") note.textContent = "화면에 고른 날 수 · 견줄 기간 · 정렬 · 범위 그대로 " + rows.length + "종목" + (fmt === "csv" ? " · 종목마다 한 줄, 지금 변동성(연 · 하루) · 기간 가운데 값과 몇 배 · 낮았던 날 · 한 달 전 값과 차이 · 기간 최고 · 최저(값 · 날짜)를 모두 담음 · 변동성과 비율은 %, 차이는 %p, 없는 값은 빈칸" : " · 기준일 · 출처가 글에 함께 들어감");
      else if (kind === "stc") note.textContent = "화면에 고른 기간 · 정렬 · 범위 그대로 " + rows.length + "종목" + (fmt === "csv" ? " · 종목마다 한 줄, 지금 연속(방향 · 날 수 · 시작일 · 누적) · 그 이상 이어진 횟수 · 가장 긴 연속 오름 · 내림(날 수 · 기간 · 누적) · 끝난 연속 수를 모두 담음 · 누적은 %, 없는 값은 빈칸" : " · 기준일 · 출처가 글에 함께 들어감");
      else if (kind === "krc") note.textContent = "화면에 고른 기간 · 정렬 · 범위 그대로 " + rows.length + "종목" + (fmt === "csv" ? " · 종목마다 한 줄, 주가(달러) · 환율 · 원화 기준 등락 · 차이 · 시작 · 끝 환율 · 마지막 종가와 그날 환율 · 1주 원화 값 · 기간이 같은지를 모두 담음 · 등락은 %, 차이는 %p, 환율은 1달러당 원, 없는 값은 빈칸" : " · 기준일 · 환율 출처가 글에 함께 들어감");
      else if (kind === "mxc") note.textContent = "화면에 고른 기간 · 정한 몫 그대로 " + rows.length + "종목" + (fmt === "csv" ? " · 종목마다 한 줄, 몫 · 처음 · 끝 비중 · 혼자 등락 · 낙폭 · 변동성 · 보탠 몫과 섞은 값 · QQQ 값(줄마다 같음)을 모두 담음 · 등락과 비중은 %, 보탠 몫은 %p, 없는 값은 빈칸" : " · 기준일 · 출처가 글에 함께 들어감");
      else if (kind === "hdc") note.textContent = "화면에 고른 보유 기간 · 정렬 · 범위 그대로 " + rows.length + "종목" + (fmt === "csv" ? " · 종목마다 한 줄, 가운데 값 · 오른 비율 · 겹치지 않는 횟수와 95% 구간 · 나쁜 쪽 · 좋은 쪽 10% · 가장 나빴던 · 좋았던 산 날 · 도중 하락 · QQQ 와 견준 값을 모두 담음 · 등락과 비율은 %, 없는 값은 빈칸" : " · 기준일 · 출처가 글에 함께 들어감");
      else if (kind === "gpc") note.textContent = "화면에 고른 기간 · 정렬 · 범위 그대로 " + rows.length + "종목" + (fmt === "csv" ? " · 종목마다 한 줄, 밤사이 · 장중 · 전체 몫 · 갭 날 수 · 큰 갭 메움(날 수 · 비율 · 95% 구간)을 모두 담음 · 등락과 비율은 %, 없는 값은 빈칸" : " · 기준일 · 출처가 글에 함께 들어감");
      else if (kind === "wkc") note.textContent = "화면에 고른 기간 · 정렬 · 범위 그대로 " + rows.length + "종목" + (fmt === "csv" ? " · 종목마다 한 줄, 월~금마다 날 수 · 오른 날 · 비율 · 95% 구간 · 하루 평균 · 전체와 구분되는지(same · diff · few)를 모두 담음 · 비율과 등락은 %, 없는 값은 빈칸" : " · 기준일 · 출처가 글에 함께 들어감");
      else if (kind === "wyc") note.textContent = "화면에 고른 보기(" + (now.wyc.view === "w" ? "주마다" : "평소와 견주면") + ") · 정렬 · 범위 그대로 " + rows.length + "종목" + (fmt === "csv" ? (now.wyc.view === "w" ? " · 종목마다 한 줄, 주마다 등락 · 끝난 날 · 끝난 주인지 · 거래일 수를 모두 담음" : " · 종목마다 한 줄, 마지막 끝난 주 · 이어진 주 · 평소 한 주 · 몇 배 · 오른 주 · 내린 주를 모두 담음") + " · 등락은 %, 없는 값은 빈칸" : " · 기준일 · 출처가 글에 함께 들어감");
      else if (kind === "udc") note.textContent = "화면에 고른 기간 · 정렬 · 범위 그대로 " + rows.length + "줄(기준 QQQ 포함)" + (fmt === "csv" ? " · 종목마다 한 줄, 내린 날 · 오른 날 · 크게 내린 날 평균과 95% 오차 폭 · 날 수 · 버틴 날 · 같은 날 QQQ 평균 · 기간이 같은지를 모두 담음 · 등락과 비율은 %, 오차 폭은 %p, 없는 값은 빈칸" : " · 기준일 · 출처가 글에 함께 들어감");
      else if (kind === "dfc") note.textContent = "화면에 고른 폭 · 정렬 · 범위 그대로 " + rows.length + "종목" + (fmt === "csv" ? " · 종목마다 한 줄, 지금 고점 대비 · 못 되찾은 하락 · 떨어진 횟수 · 되찾은 횟수 · 그 뒤 더 하락 · 되찾기까지 거래일 · 1개월 뒤 등락(아무 날 포함)을 모두 담음 · 등락은 %, 없는 값은 빈칸" : " · 기준일 · 출처가 글에 함께 들어감");
      else if (kind === "emv" || kind === "avx" || kind === "tgd") note.textContent = "화면에 고른 보기와 정렬 그대로 " + rows.length + "종목" + (fmt !== "csv" ? " · 기준일 · 출처가 글에 함께 들어감" : (kind === "avx" ? " · 종목과 시작 날마다 한 줄, 거리 · 평균 가격 · 며칠째를 모두 담음" : kind === "emv" && now.emv.view === "flow" ? " · 종목마다 한 줄, 보통과 최근 발표를 모두 담음" : " · 종목마다 한 줄") + " · 등락과 비율은 %, 없는 값은 빈칸");
      else note.textContent = "지금 정렬 그대로 " + rows.length + "종목" + (fmt === "csv" ? " · 표 프로그램에 붙여 넣을 때. " + (kind === "fin" ? "돈은 백만 달러, 비율은 %" : kind === "rel" ? "섹터 대비는 %p" : "등락률은 %") + ", 없는 값은 빈칸" + (kind === "ret" ? (() => { const fl = cxpFeeLine(rows, feeState, true); return fl ? ". " + fl : ""; })() : "") : " · 기준일 · 출처가 글에 함께 들어감");
    }
    btn.addEventListener("click", () => { panel.hidden = !panel.hidden; btn.setAttribute("aria-expanded", String(!panel.hidden)); btn.textContent = panel.hidden ? label + " 내보내기 ▾" : label + " 내보내기 접기 ▴"; say.textContent = ""; fill(); });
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
    // 앱으로 보내기(2027-01-02 00:50): 글상자와 같은 글(고른 모양 그대로)을 휴대폰 공유 창으로. 닫으면 취소 알림만, 막히면 같은 글을 대신 복사
    share.addEventListener("click", async () => {
      const t = ta.value; if (!t) { say.textContent = "보낼 글이 없습니다."; say.className = "wqstate warn"; return; }
      let err = null;
      try { if (typeof navigator.share !== "function") throw new Error("no share"); await navigator.share({ title: cxpShareTitle(label, now ? now.rows.map(r => r.sym) : []), text: t }); } catch (x) { err = x || new Error("share failed"); }
      const r = cxpShareOutcome(err);
      if (r === "ok") { say.textContent = "공유 창으로 보냈습니다(고른 앱에서 확인해 주세요)."; say.className = "wqstate ok"; return; }
      if (r === "cancel") { say.textContent = "보내기를 취소했습니다."; say.className = "wqstate"; return; }
      const ok = await copyText(t);
      say.textContent = ok ? "이 화면에서는 앱으로 보내기가 막혀 대신 복사했습니다. 붙여 넣으면 됩니다." : "앱으로 보내기와 자동 복사가 모두 막혔습니다. 글상자를 길게 눌러 ‘전체 선택 → 복사’ 해 주세요."; say.className = "wqstate " + (ok ? "ok" : "warn");
    });
    return info => { now = info; const at = document.getElementById(spot); if (at && box.nextElementSibling !== at) at.before(box); box.hidden = !info.rows.length; fill(); };
  };
  const put = { ret: make("ret", "cxpRet", "등락률 표", "cmpFoot"), day: make("day", "cxpDay", "날마다 등락 표", "cmpDgrFoot"), dd: make("dd", "cxpDd", "낙폭·변동성 표", "cmpDdFoot"), mon: make("mon", "cxpMon", "월별 수익률 표", "cmpMonFoot"), fin: make("fin", "cxpFin", "실적 · 주가 배수 표", "cmpFinFoot"),
    rel: make("rel", "cxpRel", "시장·섹터와 견주기 표", "cmpRelFoot"), rkr: make("rkr", "cxpRkr", "수익과 흔들림 표", "cmpRkrPair"), corr: make("corr", "cxpCorr", "상관계수 표", "cmpCorrFoot"), mvp: make("mvp", "cxpMvp", "시장 몫 · 종목 몫 표", "cmpMpcFoot"),
    mav: make("mav", "cxpMav", "평균선 표", "cmpMavFoot"), mcx: make("mcx", "cxpMcx", "MACD 표", "cmpMcxFoot"), zon: make("zon", "cxpZon", "RSI · 밴드 표", "cmpZonFoot"), flp: make("flp", "cxpFlp", "바뀔 값 표", "cmpFlpFoot"), trl: make("trl", "cxpTrl", "따라 팔기 표", "cmpTrlFoot"),
    emv: make("emv", "cxpEmv", "실적 발표 표", "cmpEmFoot"), avx: make("avx", "cxpAvx", "그날부터 평균 표", "cmpAvxFoot"), tgd: make("tgd", "cxpTgd", "함께 내림 표", "cmpTgdFoot"),
    adx: make("adx", "cxpAdx", "ADX 표", "cmpAdxFoot"), cdl: make("cdl", "cxpCdl", "캔들 표", "cmpCdlFoot"), bmv: make("bmv", "cxpBmv", "큰 등락 표", "cmpBmvFoot"), nxd: make("nxd", "cxpNxd", "다음 날 표", "cmpNxdFoot"), dst: make("dst", "cxpDst", "분포 표", "cmpRtdFoot"),
    h24: make("h24", "cxpH24", "24시간 등락 표", "cmp24Foot"), ytd: make("ytd", "cxpYtd", "올해 · 분기 표", "cmpYtdFoot"), vsp: make("vsp", "cxpVsp", "거래량 많은 날 표", "cmpVspFoot"),
    hlc: make("hlc", "cxpHlc", "신고가 · 신저가 표", "cmpHilFoot"),
    dpc: make("dpc", "cxpDpc", "하루 폭 표", "cmpDrgFoot"),
    dcc: make("dcc", "cxpDcc", "매달 나눠 샀다면 표", "cmpDcaFoot"),
    vrc: make("vrc", "cxpVrc", "요즘 흔들림 표", "cmpVrlFoot"),
    stc: make("stc", "cxpStc", "연속 오른 날 · 내린 날 표", "cmpStkFoot"),
    hdc: make("hdc", "cxpHdc", "들고 있었다면 표", "cmpHoldFoot"),
    krc: make("krc", "cxpKrc", "원화로 보면 표", "cmpKrwFoot"),
    mxc: make("mxc", "cxpMxc", "섞어 담았다면 표", "cmpMixFoot"),
    gpc: make("gpc", "cxpGpc", "밤사이 · 장중 표", "cmpGapFoot"), wkc: make("wkc", "cxpWkc", "요일별 하루 등락 표", "cmpWkdFoot"),
    wyc: make("wyc", "cxpWyc", "한 주 단위 표", "cmpWkyFoot"),
    udc: make("udc", "cxpUdc", "나스닥이 내린 날 · 오른 날 표", "cmpUdFoot"),
    dfc: make("dfc", "cxpDfc", "고점에서 떨어진 뒤 표", "cmpDfpFoot") };
  cmpExpGive = (kind, info) => put[kind](info);
  if (typeof cmp !== "undefined" && cmp.ready) renderCompare();   // 표가 이 파일보다 먼저 그려졌을 때
})();
