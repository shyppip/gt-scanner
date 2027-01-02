// osccmp.js — 비교 탭 "RSI · 볼린저 밴드" 칸 안, "MFI 14" 작은 표(mfzcmp.js) 바로 아래에 붙는 작은 표 "스토캐스틱 · CCI · SAR · 같은 종목" (2027-01-02 07:32 개발 작업).
// 07:15 회차 기록의 남은 일 "stochzone · sarzone · ccizone 은 비교 탭 견주기 칸이 아직 없음"을 끝낸다. zonecmp.js · mfzcmp.js · 세 차트 칸 js 는 고치지 않는다.
// 관심종목(또는 위에서 고른 종목)마다 지금 스토캐스틱 %K(14·3·3) · CCI 20 · 파라볼릭 SAR 방향을 한 줄에 놓고, 각 구간(또는 방향)이 며칠째인지,
// 고른 기간(위 RSI 표의 1년 · 전체 단추 그대로) 안에서 세 지표의 "되돌아 넘은 날 · 뒤집힌 날" 가운데 가장 최근 것이 무엇이고 며칠 전인지를 보인다.
// 셈은 차트 탭 세 칸(stochzone.js skzTable · ccizone.js cczTable · sarzone.js pszTable)을 그대로 부른다 — 두 화면 값이 늘 같다. 새 셈 없음.
// 줄 차례는 바로 위 RSI · 밴드 표에 지금 보이는 차례(값 순일 뿐 순위가 아님). 그 표가 없으면 내 순서.
// 가격은 저장된 확정 일봉. 커넥터 · db 는 부르지 않는다. 14·3·3 · 20·80 · CCI 20 · ±100 · SAR 0.02/0.2 는 관습값 고정(고정 규칙 7-9).
// 세 지표는 같은 가격 기록에서 나와 서로 겹친다(고정 규칙 8) — 따로 센 근거가 아니며 합산 점수 · 순위를 만들지 않는다. 지금 위치를 잰 것일 뿐 신호 · 확률 · 예측 · 매수 · 매도 판단이 아니다.
// 2027-01-02 08:32 개발 작업: 차트 탭 아룬 칸(aroonzone.js aroTable)을 넷째 칸으로 더함 — 지금 위 · 아래 선 · 어느 쪽이 위 · 며칠째, "가장 최근"에 아룬 엇갈린 날도 견줌. oscRow · oscLast 의 다섯째 인자(A)는 없어도 됨(전과 같은 결과 — cmpexport.js 는 4개로 부름).
// 2027-01-02 10:10 개발 작업: 차트 탭 켈트너 칸(keltzone.js kltTable)을 여섯째 표로 더함 — 390px 에 칸이 꽉 차 있어 일곱째 칸을 늘리지 않고, 표 위 "다섯째 칸" 단추(아룬 25 / 켈트너)로
//   그 칸만 바꿔 보인다(고른 것은 localStorage "cmp-osc5", 기본 아룬 — 전과 같은 화면). 켈트너 칸 = 채널 안 자리 %(아래 선 0 · 위 선 100) · 위 선 위 / 안 / 아래 선 밑 · 며칠째.
//   "가장 최근"에는 어느 단추를 골라도 켈트너 위 선 넘은 날 · 아래 선 뚫은 날도 견준다. oscRow · oscLast 의 여섯째 인자(X)는 없어도 됨(cmpexport.js 는 5개로 부름 — 그 결과는 전과 같음).
// 2027-01-02 11:31 개발 작업: 차트 탭 CMF 칸(cmfzone.js cmfTable)을 일곱째 표로 더함 — "다섯째 칸" 단추가 아룬 25 / 켈트너 / CMF 셋이 되고(localStorage "cmp-osc5" 값 "m"),
//   CMF 칸 = 지금 CMF 20(−1 ~ +1) · 0 위 / 밑 · 며칠째. "가장 최근"에는 어느 단추를 골라도 CMF 가 0 을 위로 넘은 날 · 밑으로 내려간 날도 견준다(같은 날이면 k→c→s→a→x→m 차례).
//   oscRow · oscLast 의 일곱째 인자(M)는 없어도 됨(cmpexport.js 는 4개로 부름 — 그 결과는 전과 같음).
// 2027-01-02 13:10 개발 작업: 차트 탭 OBV 칸(obvzone.js obvTable)을 여덟째 표로 더함 — "다섯째 칸" 단추가 아룬 25 / 켈트너 / CMF / OBV 넷이 되고(localStorage "cmp-osc5" 값 "o"),
//   OBV 칸 = 평균선(OBV 20일 단순 평균)과 거리 ÷ 20일 평균 거래량("날치", + 는 위) · 평균선 위 / 밑 · 며칠째, 최근 20거래일 가격과 OBV 가 반대로 움직였으면 "엇갈림"(사실만).
//   "가장 최근"에는 어느 단추를 골라도 OBV 가 평균선을 위로 넘은 날 · 밑으로 내려간 날도 견준다(같은 날이면 k→c→s→a→x→m→o 차례).
//   oscRow · oscLast 의 여덟째 인자(O)는 없어도 됨(cmpexport.js 는 4 · 6개로 부름 — 그 결과는 전과 같음).
// 2027-01-02 14:31 개발 작업: 차트 탭 ROC 칸(roczone.js rocTable)을 아홉째 표로 더함 — "다섯째 칸" 단추가 아룬 25 / 켈트너 / CMF / OBV / ROC 다섯이 되고(localStorage "cmp-osc5" 값 "r"),
//   ROC 칸 = 지금 ROC 12(%, 12거래일 전 종가와 견줌) · 0 위 / 밑 · 며칠째 · 센 기간 안 자리(그보다 낮았던 날의 몫). oscRow 의 아홉째 인자(Q)는 없어도 됨.
//   ROC 는 "가장 최근"(oscLast)에 넣지 않는다 — 0 을 자주 넘나들어 다른 사건을 가리고, 비교 탭 내보내기(cmpexport.js "가장 최근")와 뜻이 달라지지 않게(oscLast 는 그대로).
// 2027-01-02 15:50 개발 작업: 차트 탭 일목 칸(ichzone.js ichTable)을 열째 표로 더함 — "다섯째 칸" 단추가 아룬 25 / 켈트너 / CMF / OBV / ROC / 일목 여섯이 되고(localStorage "cmp-osc5" 값 "i"),
//   일목 칸 = 지금 종가가 구름 위 / 안 / 아래 · 며칠째 · 구름 윗변(위일 때) 또는 아랫변(아래일 때)에서 떨어진 %, 안이면 윗변까지 % · 구름 두께. oscRow 의 열째 인자(I)는 없어도 됨.
//   일목은 ROC 처럼 "가장 최근"(oscLast)에 넣지 않는다 — 비교 탭 내보내기(cmpexport.js "가장 최근")와 뜻이 달라지지 않게(oscLast 는 그대로). 새 셈 없음(ichTable 그대로).
// 2027-01-02 17:11 개발 작업: 차트 탭 하이킨아시 칸(hazone.js hakTable)을 열한째 표로 더함 — "다섯째 칸" 단추가 아룬 25 / 켈트너 / CMF / OBV / ROC / 일목 / 하이킨 일곱이 되고(localStorage "cmp-osc5" 값 "h"),
//   하이킨 칸 = 마지막 날 하이킨아시 봉 색(초록 / 빨강 / 색 없음) · 며칠째 · 꼬리 없는 봉인지(며칠째) · 고른 기간 안 초록 날 몫. oscRow 의 열한째 인자(H)는 없어도 됨.
//   하이킨아시도 ROC · 일목처럼 "가장 최근"(oscLast)에 넣지 않는다 — 비교 탭 내보내기(cmpexport.js "가장 최근")와 뜻이 달라지지 않게(oscLast 는 그대로). 새 셈 없음(hakTable 그대로).
// 2027-01-02 18:31 개발 작업: 차트 탭 슈퍼트렌드 칸(sptzone.js sptTable)을 열두째 표로 더함 — "다섯째 칸" 단추가 아룬 25 / 켈트너 / CMF / OBV / ROC / 일목 / 하이킨 / 슈퍼트렌드 여덟이 되고(localStorage "cmp-osc5" 값 "t"),
//   슈퍼트렌드 칸 = 마지막 종가가 슈퍼트렌드 선(ATR 10 · 배수 3)에서 떨어진 % · 위쪽 / 아래쪽 · 며칠째 · 그 거리가 ATR 몇 배. oscRow 의 열두째 인자(P)는 없어도 됨.
//   슈퍼트렌드도 ROC · 일목 · 하이킨아시처럼 "가장 최근"(oscLast)에 넣지 않는다 — 비교 탭 내보내기(cmpexport.js "가장 최근")와 뜻이 달라지지 않게(oscLast 는 그대로). 새 셈 없음(sptTable 그대로).
// 2027-01-02 19:51 개발 작업: 차트 탭 돈치안 칸(dchzone.js dchTable)을 열셋째 표로 더함 — "다섯째 칸" 단추가 아룬 25 / 켈트너 / CMF / OBV / ROC / 일목 / 하이킨 / 슈퍼트렌드 / 돈치안 아홉이 되고(localStorage "cmp-osc5" 값 "d"),
//   돈치안 칸 = 마지막 종가가 20일 돈치안 채널 안 어디쯤인지(아래 선 0% ~ 위 선 100%, 오늘 선 기준) · 전날 선 밖으로 나가 있으면 "위로 / 아래로 나감 N일째" · 채널 폭 %. oscRow 의 열셋째 인자(D)는 없어도 됨.
//   돈치안도 ROC · 일목 · 하이킨아시 · 슈퍼트렌드처럼 "가장 최근"(oscLast)에 넣지 않는다 — 비교 탭 내보내기(cmpexport.js "가장 최근")와 뜻이 달라지지 않게(oscLast 는 그대로). 새 셈 없음(dchTable 그대로).
// 2027-01-02 21:10 개발 작업: 차트 탭 보텍스 칸(vtxzone.js vtxTable)을 열넷째 표로 더함 — "다섯째 칸" 단추가 아룬 25 / 켈트너 / CMF / OBV / ROC / 일목 / 하이킨 / 슈퍼트렌드 / 돈치안 / 보텍스 열이 되고(localStorage "cmp-osc5" 값 "v"),
//   보텍스 칸 = 마지막 날 VI+ · VI−(길이 14) 두 값 · 어느 쪽이 위 · 며칠째 · 차이(VI+ − VI−). oscRow 의 열넷째 인자(V)는 없어도 됨.
//   보텍스도 ROC · 일목 · 하이킨아시 · 슈퍼트렌드 · 돈치안처럼 "가장 최근"(oscLast)에 넣지 않는다 — 비교 탭 내보내기(cmpexport.js "가장 최근")와 뜻이 달라지지 않게(oscLast 는 그대로). 새 셈 없음(vtxTable 그대로).
// 2027-01-02 22:31 개발 작업: 차트 탭 초피니스 칸(chopzone.js chzTable)을 열다섯째 표로 더함 — "다섯째 칸" 단추에 초피니스(localStorage "cmp-osc5" 값 "q"),
//   초피니스 칸 = 마지막 날 CHOP 14 값 · 61.8 위 / 38.2 아래 / 사이 며칠째 · 전날 값. oscRow 의 열다섯째 인자(Z)는 없어도 됨. 방향(오름 · 내림)은 말하지 않는다.
//   초피니스도 보텍스처럼 "가장 최근"(oscLast)에 넣지 않는다 — 비교 탭 내보내기(cmpexport.js "가장 최근")와 뜻이 달라지지 않게(oscLast 는 그대로). 새 셈 없음(chzTable 그대로).
// 2027-01-02 23:50 개발 작업: 차트 탭 TRIX 칸(trixzone.js trxTable)을 열여섯째 표로 더함 — "다섯째 칸" 단추에 TRIX(localStorage "cmp-osc5" 값 "u"),
//   TRIX 칸 = 마지막 날 TRIX 18 값 · 0 위 / 아래 며칠째 · 전날 값. oscRow 의 열여섯째 인자(U)는 없어도 됨. 앞으로의 방향은 말하지 않는다.
//   TRIX 도 초피니스처럼 "가장 최근"(oscLast)에 넣지 않는다(oscLast 는 그대로). 새 셈 없음(trxTable 그대로).
// 2027-01-03 01:10 개발 작업: 차트 탭 얼티밋 오실레이터 칸(uozone.js uozTable)을 열일곱째 표로 더함 — "다섯째 칸" 단추에 UO(localStorage "cmp-osc5" 값 "w"),
//   UO 칸 = 마지막 날 UO 7 · 14 · 28 값 · 70 위 / 30 아래 / 사이 며칠째 · 전날 값. oscRow 의 열일곱째 인자(W)는 없어도 됨. 앞으로의 방향은 말하지 않는다.
//   UO 도 TRIX 처럼 "가장 최근"(oscLast)에 넣지 않는다(oscLast 는 그대로). 새 셈 없음(uozTable 그대로).
// 2027-01-03 02:31 개발 작업: 차트 탭 윌리엄스 %R 칸(wrzone.js wrzTable)을 열여덟째 표로 더함 — "다섯째 칸" 단추에 %R(localStorage "cmp-osc5" 값 "y"),
//   %R 칸 = 마지막 날 윌리엄스 %R 14 값(0 ~ −100) · −20 위 / −80 아래 / 사이 며칠째 · 전날 값. oscRow 의 열여덟째 인자(Y)는 없어도 됨. 앞으로의 방향은 말하지 않는다.
//   %R 도 UO 처럼 "가장 최근"(oscLast)에 넣지 않는다(oscLast 는 그대로). 새 셈 없음(wrzTable 그대로).
// 글자는 textContent 로만 넣는다. stochzone.js · ccizone.js · sarzone.js · zonecmp.js · mfzcmp.js · compare.js 다음에 불러온다. oscRow · oscLast · oscOrder · oscCount 는 node 로 테스트할 수 있다.
const OSC_CARDS = { k: "스토캐스틱이 20 · 80 을 벗어난 날 뒤", c: "CCI 가 ±100 을 되돌아 넘은 날 뒤", s: "파라볼릭 SAR 이 뒤집힌 날 뒤", a: "아룬 위 · 아래 선이 엇갈린 날 뒤", x: "켈트너 채널 밖으로 나간 날 뒤", m: "차이킨 자금 흐름이 0 을 넘나든 날 뒤", o: "거래량 누적이 평균선을 넘나든 날 뒤" };
const OSC_EVT = { kup: "%K 20 위로", kdown: "%K 80 아래로", cup: "CCI −100 위로", cdown: "CCI +100 아래로", sup: "SAR 오름 전환", sdown: "SAR 내림 전환", aup: "아룬 위 선이 위로", adown: "아룬 아래 선이 위로", xup: "켈트너 위 선 넘음", xdown: "켈트너 아래 선 뚫음", mup: "CMF 0 위로", mdown: "CMF 0 밑으로", oup: "OBV 평균선 위로", odown: "OBV 평균선 밑으로" };
const OSC_ROC_CARD = "가격 변화율이 0 을 넘나든 날 뒤";   // 차트 탭 roczone.js 칸(찾기 이름). "가장 최근"에는 안 들어가므로 OSC_CARDS 와 따로 둠
const OSC_ICH_CARD = "일목 구름 위 · 아래로 나간 날 뒤";   // 차트 탭 ichzone.js 칸(찾기 이름). ROC 처럼 "가장 최근"에는 안 들어감
const OSC_HAK_CARD = "하이킨아시 봉 색이 바뀐 날 뒤";   // 차트 탭 hazone.js 칸(찾기 이름). ROC · 일목처럼 "가장 최근"에는 안 들어감
const OSC_SPT_CARD = "슈퍼트렌드 선이 뒤집힌 날 뒤";   // 차트 탭 sptzone.js 칸(찾기 이름). ROC · 일목 · 하이킨아시처럼 "가장 최근"에는 안 들어감
const OSC_DCH_CARD = "돈치안 채널을 뚫은 날 뒤";   // 차트 탭 dchzone.js 칸(찾기 이름). 슈퍼트렌드처럼 "가장 최근"에는 안 들어감
const OSC_VTX_CARD = "보텍스 VI+ · VI− 가 엇갈린 날 뒤";   // 차트 탭 vtxzone.js 칸(찾기 이름). 돈치안처럼 "가장 최근"에는 안 들어감
const OSC_CHP_CARD = "초피니스 지수가 선을 넘은 날 뒤";   // 차트 탭 chopzone.js 칸(찾기 이름). 보텍스처럼 "가장 최근"에는 안 들어감
const OSC_TRX_CARD = "TRIX 가 0 을 넘은 날 뒤";   // 차트 탭 trixzone.js 칸(찾기 이름). 초피니스처럼 "가장 최근"에는 안 들어감
const OSC_UOZ_CARD = "얼티밋 오실레이터가 70 · 30 을 넘은 날 뒤";   // 차트 탭 uozone.js 칸(찾기 이름). TRIX 처럼 "가장 최근"에는 안 들어감
const OSC_WRZ_CARD = "윌리엄스 %R 이 −20 · −80 을 넘은 날 뒤";   // 차트 탭 wrzone.js 칸(찾기 이름). UO 처럼 "가장 최근"에는 안 들어감
// 일곱 표(T = skzTable · cczTable · pszTable · aroTable · kltTable · cmfTable · obvTable 결과)에서 가장 최근 사건 하나. 같은 날이면 k → c → s → a → x → m → o 차례. 없으면 null
function oscLast(K, C, S, A, X, M, O) {
  const L = [["k", K], ["c", C], ["s", S], ["a", A], ["x", X], ["m", M], ["o", O]], out = [];
  L.forEach(([p, T]) => { if (!T || !T.ok) return; ["up", "down"].forEach(w => { const x = T[w]; if (x && x.last != null) out.push({ id: p + w, i: x.last, since: x.since, d: T.R[x.last].d, after: x.after }); }); });
  if (!out.length) return null;
  const ord = ["kup", "kdown", "cup", "cdown", "sup", "sdown", "aup", "adown", "xup", "xdown", "mup", "mdown", "oup", "odown"];
  out.sort((a, b) => b.i - a.i || ord.indexOf(a.id) - ord.indexOf(b.id));
  return out[0];
}
// 한 종목 한 줄. 세 표 가운데 셀 수 없는 것은 그 칸만 null(다른 칸은 그대로)
function oscRow(sym, K, C, S, A, X, M, O, Q, I, H, P, D, V, Z, U, W, Y) {
  const r = { sym, k: null, kd: null, kz: null, krun: null, c: null, cz: null, crun: null, dir: null, srun: null, next: null, gap: null, date: null, from: null, total: null, last: null,
    have: 0, need: null, kDate: null, cDate: null, sDate: null, au: null, ad: null, az: null, arun: null, aDate: null,
    xp: null, xz: null, xrun: null, xu: null, xd: null, xtu: null, xtd: null, xDate: null, mv: null, mz: null, mrun: null, mmfm: null, mDate: null,
    og: null, oz: null, orun: null, osplit: null, opx: null, oov: null, oDate: null, rv: null, rz: null, rrun: null, rrank: null, rbase: null, rbaseD: null, rc: null, rDate: null,
    iz: null, irun: null, itop: null, ibot: null, itoTop: null, itoBot: null, ithick: null, ic: null, iDate: null,
    hz: null, hrun: null, hnt: null, htail: null, hg: null, hr: null, htot: null, hha: null, hc: null, hDate: null,
    tz: null, trun: null, tline: null, tgap: null, tatrx: null, tatr: null, tupd: null, tdnd: null, tc: null, tDate: null,
    dz: null, drun: null, dpos: null, dwidth: null, du: null, dd: null, dm: null, dtoU: null, dtoD: null, dc: null, dupN: null, ddnN: null, dlast: null, dlastD: null, dlastSince: null, dDate: null,
    vz: null, vrun: null, vp: null, vm: null, vgap: null, vc: null, vupN: null, vdnN: null, vlast: null, vlastD: null, vlastSince: null, vDate: null,
    qz: null, qrun: null, qv: null, qprev: null, qc: null, qinHi: null, qinLo: null, qtot: null, qhiN: null, qloN: null, qlast: null, qlastD: null, qlastSince: null, qDate: null,
    uz: null, urun: null, uv: null, uprev: null, uc: null, uinUp: null, uinDn: null, utot: null, uupN: null, udnN: null, ulast: null, ulastD: null, ulastSince: null, uDate: null,
    wz: null, wrun: null, wv: null, wprev: null, wc: null, winHi: null, winLo: null, wtot: null, whiN: null, wloN: null, wlast: null, wlastD: null, wlastSince: null, wDate: null,
    yz: null, yrun: null, yv: null, yprev: null, yc: null, yinHi: null, yinLo: null, ytot: null, yhiN: null, yloN: null, ylast: null, ylastD: null, ylastSince: null, yDate: null };
  const ld = T => (T && T.ok ? T.R[T.R.length - 1].d : null);
  [K, C, S, A, X, M, O, Q, I, H, P, D, V, Z, U, W, Y].forEach(T => { if (T && T.R && T.R.length > r.have) r.have = T.R.length; if (T && !T.ok && T.need != null) r.need = Math.max(r.need || 0, T.need); });
  if (K && K.ok && K.k != null) { r.k = K.k; r.kd = K.d; r.kz = K.zone; r.krun = K.run; r.kDate = ld(K); }
  if (C && C.ok && C.v != null) { r.c = C.v; r.cz = C.zone; r.crun = C.run; r.cDate = ld(C); }
  if (S && S.ok && S.dir) { r.dir = S.dir; r.srun = S.run; r.next = S.next; r.gap = S.gap; r.sDate = ld(S); }
  if (A && A.ok && A.u != null && A.dn != null) { r.au = A.u; r.ad = A.dn; r.az = A.zone; r.arun = A.run; r.aDate = ld(A); }
  if (X && X.ok && X.zone && X.u != null && X.d != null) { r.xp = X.pos; r.xz = X.zone; r.xrun = X.run; r.xu = X.u; r.xd = X.d; r.xtu = X.toUp; r.xtd = X.toDn; r.xDate = ld(X); }
  if (M && M.ok && M.cmf != null && M.zone) { r.mv = M.cmf; r.mz = M.zone; r.mrun = M.run; r.mmfm = M.mfm; r.mDate = ld(M); }
  if (O && O.ok && O.gap != null && O.zone) { r.og = O.gap; r.oz = O.zone; r.orun = O.run; r.osplit = O.split || ""; r.opx = O.px; r.oov = O.ov; r.oDate = ld(O); }
  if (Q && Q.ok && Q.roc != null && Q.zone) { r.rv = Q.roc; r.rz = Q.zone; r.rrun = Q.run; r.rrank = Q.rank; r.rbase = Q.base12; r.rbaseD = Q.baseD; r.rc = Q.c; r.rDate = ld(Q); }
  if (I && I.ok && I.zone && isFinite(I.top) && isFinite(I.bot)) { r.iz = I.zone; r.irun = I.run; r.itop = I.top; r.ibot = I.bot; r.itoTop = I.toTop; r.itoBot = I.toBot; r.ithick = I.thick; r.ic = I.c; r.iDate = ld(I); }
  if (H && H.ok && H.ha && H.color) { r.hz = H.color; r.hrun = H.run; r.hnt = !!H.noTail; r.htail = H.tailRun; r.hg = H.greenDays; r.hr = H.redDays; r.htot = H.total; r.hha = H.ha; r.hc = H.c; r.hDate = ld(H); }
  if (P && P.ok && (P.k === 1 || P.k === -1) && isFinite(P.line) && isFinite(P.gap)) { r.tz = P.k === 1 ? "up" : "down"; r.trun = P.run; r.tline = P.line; r.tgap = P.gap; r.tatrx = P.gapAtr; r.tatr = P.atr; r.tupd = P.upDays; r.tdnd = P.downDays; r.tc = P.c; r.tDate = ld(P); }
  if (D && D.ok && isFinite(D.u) && isFinite(D.d) && isFinite(D.width)) { r.dz = D.out === 1 ? "up" : D.out === -1 ? "down" : "in"; r.drun = D.out ? D.run : null; r.dpos = D.pos; r.dwidth = D.width; r.du = D.u; r.dd = D.d; r.dm = D.m; r.dtoU = D.toU; r.dtoD = D.toD; r.dc = D.c;
    r.dupN = D.up ? D.up.idx.length : null; r.ddnN = D.down ? D.down.idx.length : null; const lu = D.up && D.up.last != null ? D.up.last : -1, lw = D.down && D.down.last != null ? D.down.last : -1;
    if (lu >= 0 || lw >= 0) { r.dlast = lu >= lw ? "up" : "down"; const li = Math.max(lu, lw); r.dlastD = D.R[li].d; r.dlastSince = D.R.length - 1 - li; } r.dDate = ld(D); }
  if (V && V.ok && isFinite(V.p) && isFinite(V.m) && (V.top === 1 || V.top === -1 || V.top === 0)) { r.vz = V.top === 1 ? "up" : V.top === -1 ? "down" : "same"; r.vrun = V.top ? V.run : null; r.vp = V.p; r.vm = V.m; r.vgap = V.gap; r.vc = V.c;
    r.vupN = V.up ? V.up.idx.length : null; r.vdnN = V.down ? V.down.idx.length : null; const lu = V.up && V.up.last != null ? V.up.last : -1, lw = V.down && V.down.last != null ? V.down.last : -1;
    if (lu >= 0 || lw >= 0) { r.vlast = lu >= lw ? "up" : "down"; const li = Math.max(lu, lw); r.vlastD = V.R[li].d; r.vlastSince = V.R.length - 1 - li; } r.vDate = ld(V); }
  if (Z && Z.ok && isFinite(Z.v) && (Z.zone === 1 || Z.zone === -1 || Z.zone === 0)) { r.qz = Z.zone === 1 ? "hi" : Z.zone === -1 ? "lo" : "mid"; r.qrun = Z.run; r.qv = Z.v; r.qprev = isFinite(Z.prev) ? Z.prev : null; r.qc = Z.c;
    r.qinHi = Z.inHi; r.qinLo = Z.inLo; r.qtot = Z.total; r.qhiN = Z.hi ? Z.hi.idx.length : null; r.qloN = Z.lo ? Z.lo.idx.length : null; const lu = Z.hi && Z.hi.last != null ? Z.hi.last : -1, lw = Z.lo && Z.lo.last != null ? Z.lo.last : -1;
    if (lu >= 0 || lw >= 0) { r.qlast = lu >= lw ? "hi" : "lo"; const li = Math.max(lu, lw); r.qlastD = Z.R[li].d; r.qlastSince = Z.R.length - 1 - li; } r.qDate = ld(Z); }
  if (U && U.ok && isFinite(U.v) && (U.zone === 1 || U.zone === -1 || U.zone === 0)) { r.uz = U.zone === 1 ? "plus" : U.zone === -1 ? "minus" : "zero"; r.urun = U.run; r.uv = U.v; r.uprev = isFinite(U.prev) ? U.prev : null; r.uc = U.c;
    r.uinUp = U.inUp; r.uinDn = U.inDn; r.utot = U.total; r.uupN = U.up ? U.up.idx.length : null; r.udnN = U.down ? U.down.idx.length : null; const lu = U.up && U.up.last != null ? U.up.last : -1, lw = U.down && U.down.last != null ? U.down.last : -1;
    if (lu >= 0 || lw >= 0) { r.ulast = lu >= lw ? "up" : "down"; const li = Math.max(lu, lw); r.ulastD = U.R[li].d; r.ulastSince = U.R.length - 1 - li; } r.uDate = ld(U); }
  if (W && W.ok && isFinite(W.v) && (W.zone === 1 || W.zone === -1 || W.zone === 0)) { r.wz = W.zone === 1 ? "hi" : W.zone === -1 ? "lo" : "mid"; r.wrun = W.run; r.wv = W.v; r.wprev = isFinite(W.prev) ? W.prev : null; r.wc = W.c;
    r.winHi = W.inUp; r.winLo = W.inDn; r.wtot = W.total; r.whiN = W.up ? W.up.idx.length : null; r.wloN = W.down ? W.down.idx.length : null; const lu = W.up && W.up.last != null ? W.up.last : -1, lw = W.down && W.down.last != null ? W.down.last : -1;
    if (lu >= 0 || lw >= 0) { r.wlast = lu >= lw ? "hi" : "lo"; const li = Math.max(lu, lw); r.wlastD = W.R[li].d; r.wlastSince = W.R.length - 1 - li; } r.wDate = ld(W); }
  if (Y && Y.ok && isFinite(Y.v) && (Y.zone === 1 || Y.zone === -1 || Y.zone === 0)) { r.yz = Y.zone === 1 ? "hi" : Y.zone === -1 ? "lo" : "mid"; r.yrun = Y.run; r.yv = Y.v; r.yprev = isFinite(Y.prev) ? Y.prev : null; r.yc = Y.c;
    r.yinHi = Y.inUp; r.yinLo = Y.inDn; r.ytot = Y.total; r.yhiN = Y.up ? Y.up.idx.length : null; r.yloN = Y.down ? Y.down.idx.length : null; const lu = Y.up && Y.up.last != null ? Y.up.last : -1, lw = Y.down && Y.down.last != null ? Y.down.last : -1;
    if (lu >= 0 || lw >= 0) { r.ylast = lu >= lw ? "hi" : "lo"; const li = Math.max(lu, lw); r.ylastD = Y.R[li].d; r.ylastSince = Y.R.length - 1 - li; } r.yDate = ld(Y); }
  const T0 = [K, C, S, A, X, M, O, Q, I, H, P, D, V, Z, U, W, Y].find(T => T && T.ok); if (T0) { r.date = ld(T0); r.from = T0.R[T0.from].d; r.total = T0.total; }
  r.last = oscLast(K, C, S, A, X, M, O);
  return r;
}
// 줄 차례: want(위 표의 차례, 티커 목록)에 있는 것은 그 차례, 없는 것은 원래 차례로 뒤에. 입력은 바꾸지 않는다
function oscOrder(rows, want) {
  const w = Array.isArray(want) ? want : [], at = s => { const i = w.indexOf(s); return i < 0 ? Infinity : i; };
  return rows.map((x, i) => ({ x, i, k: at(x.sym) })).sort((a, b) => (a.k === b.k ? 0 : a.k < b.k ? -1 : 1) || a.i - b.i).map(o => o.x);
}
// 구간마다 종목 목록(센 종목만). 합산 · 점수 없음
function oscCount(rows) {
  const pick = (f) => rows.filter(f).map(x => x.sym);
  return { nk: rows.filter(x => x.k != null).length, kHi: pick(x => x.kz === "hi"), kLo: pick(x => x.kz === "lo"),
    nc: rows.filter(x => x.c != null).length, cHi: pick(x => x.cz === "hi"), cLo: pick(x => x.cz === "lo"),
    ns: rows.filter(x => x.dir != null).length, sUp: pick(x => x.dir === 1), sDn: pick(x => x.dir === -1),
    na: rows.filter(x => x.au != null).length, aUp: pick(x => x.az === "up"), aDn: pick(x => x.az === "down"), aEq: pick(x => x.az === "same"),
    nx: rows.filter(x => x.xz != null).length, xAb: pick(x => x.xz === "above"), xBe: pick(x => x.xz === "below"),
    nm: rows.filter(x => x.mz != null).length, mPl: pick(x => x.mz === "plus"), mMi: pick(x => x.mz === "minus"),
    nob: rows.filter(x => x.oz != null).length, oPl: pick(x => x.oz === "plus"), oMi: pick(x => x.oz === "minus"), oAp: pick(x => x.osplit === "apart"),
    nr: rows.filter(x => x.rz != null).length, rPl: pick(x => x.rz === "plus"), rMi: pick(x => x.rz === "minus"),
    ni: rows.filter(x => x.iz != null).length, iAb: pick(x => x.iz === "above"), iIn: pick(x => x.iz === "in"), iBe: pick(x => x.iz === "below"),
    nh: rows.filter(x => x.hz != null).length, hGr: pick(x => x.hz === "green"), hRd: pick(x => x.hz === "red"), hFl: pick(x => x.hz === "flat"), hNt: pick(x => x.hz != null && x.hnt),
    nt: rows.filter(x => x.tz != null).length, tUp: pick(x => x.tz === "up"), tDn: pick(x => x.tz === "down"),
    nd: rows.filter(x => x.dz != null).length, dUp: pick(x => x.dz === "up"), dDn: pick(x => x.dz === "down"), dIn: pick(x => x.dz === "in"),
    nv: rows.filter(x => x.vz != null).length, vUp: pick(x => x.vz === "up"), vDn: pick(x => x.vz === "down"), vEq: pick(x => x.vz === "same"),
    nq: rows.filter(x => x.qz != null).length, qHi: pick(x => x.qz === "hi"), qLo: pick(x => x.qz === "lo"), qMid: pick(x => x.qz === "mid"),
    nu: rows.filter(x => x.uz != null).length, uPl: pick(x => x.uz === "plus"), uMi: pick(x => x.uz === "minus"), uZe: pick(x => x.uz === "zero"),
    nw: rows.filter(x => x.wz != null).length, wHi: pick(x => x.wz === "hi"), wLo: pick(x => x.wz === "lo"), wMid: pick(x => x.wz === "mid"),
    ny: rows.filter(x => x.yz != null).length, yHi: pick(x => x.yz === "hi"), yLo: pick(x => x.yz === "lo"), yMid: pick(x => x.yz === "mid"),
    no: pick(x => x.k == null && x.c == null && x.dir == null && x.au == null && x.xz == null && x.mz == null && x.oz == null && x.rz == null && x.iz == null && x.hz == null && x.tz == null && x.dz == null && x.vz == null && x.qz == null && x.uz == null && x.wz == null && x.yz == null) };
}
if (typeof module !== "undefined") module.exports = { OSC_CARDS, OSC_EVT, OSC_ROC_CARD, OSC_ICH_CARD, OSC_HAK_CARD, OSC_SPT_CARD, OSC_DCH_CARD, OSC_VTX_CARD, OSC_CHP_CARD, OSC_TRX_CARD, OSC_UOZ_CARD, OSC_WRZ_CARD, oscLast, oscRow, oscOrder, oscCount };

if (typeof document !== "undefined" && typeof onShow !== "undefined") (function () {
  const make = (tag, text, cls) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; return x; };
  const $id = id => document.getElementById(id), ymd = d => d.slice(2).replace(/-/g, "/");
  const zk = z => (z === "hi" ? "80 이상" : z === "lo" ? "20 이하" : "20~80"), zc = z => (z === "hi" ? "+100 이상" : z === "lo" ? "−100 이하" : "±100 안");
  const sgn = v => (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(v).toFixed(1);
  const oscWr = (v, d) => (v < 0 && Math.abs(v).toFixed(d) !== (0).toFixed(d) ? "−" : "") + Math.abs(v).toFixed(d);   // 윌리엄스 %R(0 ~ −100) — 빼기표는 "−"
  const FIVE_KEY = "cmp-osc5", zx = z => (z === "above" ? "위 선 위" : z === "below" ? "아래 선 밑" : "채널 안");
  const cm = v => (v < 0 ? "−" : v > 0 ? "+" : "") + Math.abs(v).toFixed(2), zm = z => (z === "plus" ? "0 위" : z === "minus" ? "0 밑" : "딱 0");
  const zo = z => (z === "plus" ? "평균선 위" : z === "minus" ? "평균선 밑" : "평균선과 같음"), og = v => (Math.abs(v) < 0.05 ? "0.0" : (v < 0 ? "−" : "+") + Math.abs(v).toFixed(1)) + "날치";
  const FIVE_OK = v => v === "x" || v === "m" || v === "o" || v === "r" || v === "i" || v === "h" || v === "t" || v === "d" || v === "v" || v === "q" || v === "u" || v === "w" || v === "y", zi = z => (z === "above" ? "구름 위" : z === "below" ? "구름 아래" : "구름 안"), zr = z => (z === "plus" ? "0 위" : z === "minus" ? "0 밑" : "딱 0"), zh = z => (z === "green" ? "초록" : z === "red" ? "빨강" : "색 없음");
  let five = "a"; try { const v5 = localStorage.getItem(FIVE_KEY); if (FIVE_OK(v5)) five = v5; } catch (e) { /* 기본 아룬 */ }
  // RSI · 밴드 칸(#cmpZonBox) 안, MFI 작은 표(#cmpZonMfi, 없으면 #cmpZonWrap) 바로 아래에 한 번 만든다. 그 칸이 아직 없으면 null
  function box() {
    const zb = $id("cmpZonBox"), wrap = $id("cmpZonWrap"); if (!zb || !wrap) return null;
    let b = $id("cmpZonOsc");
    if (!b) {
      b = make("div"); b.id = "cmpZonOsc"; b.setAttribute("role", "region"); b.setAttribute("aria-label", "스토캐스틱 · CCI · SAR · 아룬 · 켈트너 · CMF · OBV · ROC · 일목 · 하이킨아시 · 슈퍼트렌드 · 돈치안 · 보텍스 · 초피니스 · TRIX · 얼티밋 · 윌리엄스 %R 견주기");
      const st = make("style"), T = "#cmpOscTable";
      st.textContent = "#cmpZonOsc{display:flex;flex-direction:column;gap:8px}#cmpZonOsc[hidden]{display:none}#cmpZonOsc h3{margin:6px 0 0;font-size:14px;color:var(--ink)}"
        + T + "{width:100%;table-layout:fixed}" + T + " th," + T + " td{white-space:nowrap}" + T + " thead th{font-size:11.5px;line-height:1.3;color:var(--soft);font-weight:500;text-align:right;padding:8px 6px 8px 0;vertical-align:bottom;white-space:normal;word-break:keep-all}"
        + T + " thead th small{display:block;font-size:10.5px;color:var(--muted);font-weight:400}" + T + " thead th:first-child{width:17%;text-align:left;padding-left:8px}" + T + " thead th:nth-child(2){width:13%}" + T + " thead th:nth-child(3){width:14%}" + T + " thead th:nth-child(4){width:17%}" + T + " thead th:nth-child(5){width:16%}"
        + T + " tbody th{vertical-align:top}" + T + " tbody th .go{padding:9px 2px 9px 6px;gap:4px}" + T + " td{padding:9px 6px 9px 0;font-size:13px;vertical-align:top;text-align:right}" + T + " td.osccon{font-weight:700}"
        + T + " td small{display:block;font-family:var(--body);font-size:10.5px;font-weight:400;color:var(--muted);line-height:1.4;white-space:normal;word-break:keep-all}" + T + " td small.osczone{color:var(--soft)}" + T + " td.osccon small.osczone{color:var(--ma5);font-weight:600}"
        + T + " td.num{padding-left:2px}" + T + " td.oscaro{font-size:12px;letter-spacing:-.2px}"
        + T + " td.osclast{text-align:left;font-family:var(--body);font-size:12px;white-space:normal;word-break:keep-all;line-height:1.35}"
        + T + " td.soft{color:var(--muted);font-family:var(--body);font-size:12px;white-space:normal;text-align:left}"
        + "#cmpOscGo{display:flex;flex-wrap:wrap;gap:6px}#cmpOscFive{display:flex;align-items:center;flex-wrap:wrap;gap:6px 8px;font-size:12px;color:var(--soft)}#cmpOscFive .seg{flex-wrap:wrap}#cmpOscFive .seg button{min-height:40px;padding:6px 11px;white-space:nowrap;word-break:keep-all}"
        + "@media (max-width:379px){" + T + " tbody th .go{padding-left:3px;font-size:12px}" + T + " td{font-size:12px;padding-right:4px}" + T + " td small{font-size:10px}" + T + " thead th{padding-right:4px}}";
      b.appendChild(st);
      b.appendChild(make("h3", "스토캐스틱 · CCI · SAR · 아룬 · 켈트너 · CMF · OBV · ROC · 일목 · 하이킨아시 · 슈퍼트렌드 · 돈치안 · 보텍스 · 초피니스 · TRIX · 얼티밋 · 윌리엄스 %R · 같은 종목"));
      const sum = make("p", null, "foot"); sum.id = "cmpOscSum"; sum.setAttribute("role", "status"); b.appendChild(sum);
      const fv = make("div"); fv.id = "cmpOscFive"; fv.appendChild(make("span", "다섯째 칸"));
      const sg = make("div", null, "seg"); sg.setAttribute("role", "group"); sg.setAttribute("aria-label", "표 다섯째 칸에 보일 지표");
      [["a", "아룬 25"], ["x", "켈트너"], ["m", "CMF"], ["o", "OBV"], ["r", "ROC"], ["i", "일목"], ["h", "하이킨"], ["t", "슈퍼트렌드"], ["d", "돈치안"], ["v", "보텍스"], ["q", "초피니스"], ["u", "TRIX"], ["w", "UO"], ["y", "%R"]].forEach(([k, t2]) => { const bt = make("button", t2); bt.type = "button"; bt.dataset.osc5 = k; sg.appendChild(bt); });
      fv.appendChild(sg); b.appendChild(fv);
      const w = make("div", null, "tbl"); w.id = "cmpOscWrap"; const t = make("table"); t.id = "cmpOscTable";
      t.setAttribute("aria-label", "종목별 지금 스토캐스틱 %K · CCI 20 · 파라볼릭 SAR 방향 · 아룬 25 위 · 아래 선 또는 켈트너 채널 안 자리 또는 CMF 20 또는 OBV 와 평균선 거리 또는 ROC 12 또는 일목 구름 위 · 안 · 아래 또는 하이킨아시 봉 색 또는 슈퍼트렌드 선에서 거리 또는 돈치안 채널 안 자리와 며칠째인지 또는 보텍스 VI+ · VI− 와 어느 쪽이 위인지 또는 초피니스 지수와 61.8 · 38.2 선 자리 또는 TRIX 18 과 0 위 · 아래 자리 또는 얼티밋 오실레이터와 70 · 30 선 자리 또는 윌리엄스 %R 과 −20 · −80 선 자리, 기간 안 가장 최근에 되돌아 넘은 날 · 뒤집힌 날 · 엇갈린 날 · 채널 밖으로 나간 날 · CMF 가 0 을 넘나든 날 · OBV 가 평균선을 넘나든 날"); w.appendChild(t); b.appendChild(w);
      const go = make("div"); go.id = "cmpOscGo"; b.appendChild(go);
      const ft = make("p", null, "foot"); ft.id = "cmpOscFoot"; b.appendChild(ft);
      b.addEventListener("click", e => {
        const f = e.target.closest("button[data-osc5]");
        if (f) { five = FIVE_OK(f.dataset.osc5) ? f.dataset.osc5 : "a"; try { localStorage.setItem(FIVE_KEY, five); } catch (x) { /* 기억만 못 함 */ } try { paint(); } catch (x) { /* 표만 그대로 */ } const g = b.querySelector('button[data-osc5="' + five + '"]'); if (g) g.focus({ preventScroll: true }); return; }
        const o = e.target.closest("button[data-oscgo]"); if (o) goRow(o.dataset.oscgo, o.dataset.osck || "k"); });
    }
    const anchor = $id("cmpZonMfi") && $id("cmpZonMfi").parentNode === zb ? $id("cmpZonMfi") : wrap;
    if (b.parentNode !== zb || b.previousElementSibling !== anchor) anchor.after(b);
    return b;
  }
  // 그 종목 차트 탭의 칸(k 스토캐스틱 · c CCI · s SAR · a 아룬 · x 켈트너 · m CMF · o OBV · r ROC · i 일목 · h 하이킨아시 · t 슈퍼트렌드 · d 돈치안 · v 보텍스 · q 초피니스 · u TRIX · w 얼티밋 · y 윌리엄스 %R)으로. 찾기 길이 없으면 차트 탭만 연다
  function goRow(sym, k) {
    if (!sym) return;
    if (typeof window.qfGo !== "function" || (typeof books !== "undefined" && !books[sym])) { openChart(sym); return; }
    try { window.qfGo(sym + ">chart:" + (k === "r" ? OSC_ROC_CARD : k === "i" ? OSC_ICH_CARD : k === "h" ? OSC_HAK_CARD : k === "t" ? OSC_SPT_CARD : k === "d" ? OSC_DCH_CARD : k === "v" ? OSC_VTX_CARD : k === "q" ? OSC_CHP_CARD : k === "u" ? OSC_TRX_CARD : k === "w" ? OSC_UOZ_CARD : k === "y" ? OSC_WRZ_CARD : OSC_CARDS[k] || OSC_CARDS.k)); } catch (e) { openChart(sym); }
  }
  function spanNow() { const p = document.querySelector("#cmpZonSpan button[aria-pressed='true']"); const v = p ? +p.dataset.zncn : 252; return v === 0 || v === 252 ? v : 252; }
  function orderNow() { return [].map.call(document.querySelectorAll("#cmpZonTable tbody button[data-znco]"), x => x.dataset.znco); }
  const safe = (f, rows, n) => { try { return typeof f === "function" ? f(rows, n) : null; } catch (e) { return null; } };
  function paint() {
    if (typeof cmp === "undefined" || !cmp.ready || (typeof skzTable !== "function" && typeof cczTable !== "function" && typeof pszTable !== "function" && typeof aroTable !== "function" && typeof kltTable !== "function" && typeof cmfTable !== "function" && typeof obvTable !== "function" && typeof rocTable !== "function" && typeof ichTable !== "function" && typeof hakTable !== "function" && typeof sptTable !== "function" && typeof dchTable !== "function" && typeof vtxTable !== "function" && typeof chzTable !== "function" && typeof trxTable !== "function" && typeof uozTable !== "function" && typeof wrzTable !== "function")) return;
    const b = box(); if (!b) return;
    const t = $id("cmpOscTable"), sum = $id("cmpOscSum"), foot = $id("cmpOscFoot"), gobar = $id("cmpOscGo"); t.textContent = ""; foot.textContent = ""; gobar.textContent = "";
    const syms = cmpScopeNow(); if (!syms.length) { b.hidden = true; return; }
    b.hidden = false;
    b.querySelectorAll("button[data-osc5]").forEach(x => x.setAttribute("aria-pressed", String(x.dataset.osc5 === five)));
    const n = spanNow(), lab = n ? "최근 1년" : "저장된 전체";
    const rows = oscOrder(syms.map(s => { const R = books[s].rows; return oscRow(s, safe(typeof skzTable === "function" ? skzTable : null, R, n), safe(typeof cczTable === "function" ? cczTable : null, R, n), safe(typeof pszTable === "function" ? pszTable : null, R, n), safe(typeof aroTable === "function" ? aroTable : null, R, n), safe(typeof kltTable === "function" ? kltTable : null, R, n), safe(typeof cmfTable === "function" ? cmfTable : null, R, n), safe(typeof obvTable === "function" ? obvTable : null, R, n), safe(typeof rocTable === "function" ? rocTable : null, R, n), safe(typeof ichTable === "function" ? ichTable : null, R, n), safe(typeof hakTable === "function" ? hakTable : null, R, n), safe(typeof sptTable === "function" ? sptTable : null, R, n), safe(typeof dchTable === "function" ? dchTable : null, R, n), safe(typeof vtxTable === "function" ? vtxTable : null, R, n), safe(typeof chzTable === "function" ? chzTable : null, R, n), safe(typeof trxTable === "function" ? trxTable : null, R, n), safe(typeof uozTable === "function" ? uozTable : null, R, n), safe(typeof wrzTable === "function" ? wrzTable : null, R, n)); }), orderNow());
    const hr = make("tr");
    [["종목", ""], ["%K", "지금 · 구간"], ["CCI 20", "지금 · 구간"], ["SAR", "방향 · 다음 자리"], five === "x" ? ["켈트너", "채널 안 자리"] : five === "m" ? ["CMF 20", "지금 · 0 위 / 밑"] : five === "o" ? ["OBV", "평균선과 거리"] : five === "r" ? ["ROC 12", "12거래일 전 대비"] : five === "i" ? ["일목 구름", "구름 변에서 거리"] : five === "h" ? ["하이킨아시", "봉 색 · 며칠째"] : five === "t" ? ["슈퍼트렌드", "선에서 거리"] : five === "d" ? ["돈치안 20", "채널 안 자리"] : five === "v" ? ["보텍스 14", "차 · VI+ · VI−"] : five === "q" ? ["초피니스 14", "지금 · 선 자리"] : five === "u" ? ["TRIX 18", "지금 · 0 위 / 아래"] : five === "w" ? ["UO 7·14·28", "지금 · 선 자리"] : five === "y" ? ["%R 14", "지금 · 선 자리"] : ["아룬 25", "위 · 아래 선"], ["가장 최근", "넘은 · 뒤집힌 날"]].forEach(h => {
      const th = make("th"); th.scope = "col"; th.appendChild(document.createTextNode(h[0])); if (h[1]) th.appendChild(make("small", h[1])); hr.appendChild(th); });
    t.appendChild(make("thead")).appendChild(hr); const tb = t.appendChild(make("tbody"));
    rows.forEach(x => {
      const tr = make("tr"), th = make("th"), go = make("button", null, "go"); th.scope = "row"; go.type = "button"; go.dataset.oscgo = x.sym; go.dataset.osck = x.last ? x.last.id[0] : "k";
      go.title = x.sym + " 차트 탭 " + (x.last ? OSC_CARDS[x.last.id[0]] : OSC_CARDS.k) + " 칸에서 보기"; go.setAttribute("aria-label", go.title);
      const dot = make("i"); dot.style.background = cmpColor(x.sym); go.appendChild(dot); go.appendChild(document.createTextNode(x.sym)); th.appendChild(go); tr.appendChild(th); tb.appendChild(tr);
      if (x.k == null && x.c == null && x.dir == null && x.au == null && x.xz == null && x.mz == null && x.oz == null && x.rz == null && x.iz == null && x.hz == null && x.tz == null && x.dz == null && x.vz == null && x.qz == null && x.uz == null && x.wz == null && x.yz == null) { const td = make("td", "고가 · 저가가 있는 저장 일봉이 " + x.have + "일뿐이라 아직 셀 수 없음" + (x.need ? "(" + x.need + "일부터)" : ""), "soft"); td.colSpan = 5; tr.appendChild(td); return; }
      if (x.k == null) tr.appendChild(make("td", "–", "num")); else {
        const on = x.kz !== "mid", td = make("td", x.k.toFixed(1), "num" + (on ? " osccon" : "")); td.appendChild(make("small", zk(x.kz) + " " + x.krun + "일째", "osczone"));
        td.title = "스토캐스틱 슬로우 %K " + x.k.toFixed(2) + (x.kd != null ? " · %D " + x.kd.toFixed(2) : "") + " (" + ymd(x.kDate) + ")"; tr.appendChild(td); }
      if (x.c == null) tr.appendChild(make("td", "–", "num")); else {
        const on = x.cz !== "mid", td = make("td", sgn(x.c), "num" + (on ? " osccon" : "")); td.appendChild(make("small", zc(x.cz) + " " + x.crun + "일째", "osczone"));
        td.title = "CCI 20 " + x.c.toFixed(2) + " (" + ymd(x.cDate) + ")"; tr.appendChild(td); }
      if (x.dir == null) tr.appendChild(make("td", "–", "num")); else {
        const td = make("td", (x.dir === 1 ? "오름" : "내림") + " " + x.srun + "일", "num"); td.appendChild(make("small", "다음 " + (x.gap >= 0 ? "−" : "+") + Math.abs(x.gap).toFixed(1) + "%", "osczone"));
        td.title = "다음 거래일 SAR " + x.next.toFixed(2) + " · 마지막 종가에서 " + (x.gap >= 0 ? "아래 " : "위 ") + Math.abs(x.gap).toFixed(1) + "% (" + ymd(x.sDate) + ")"; tr.appendChild(td); }
      if (five === "x") { if (x.xz == null) tr.appendChild(make("td", "–", "num")); else {
        const on = x.xz !== "in", td = make("td", x.xp == null ? "–" : (Math.round(x.xp) < 0 ? "−" : "") + Math.abs(Math.round(x.xp)) + "%", "num" + (on ? " osccon" : "")); td.appendChild(make("small", zx(x.xz) + " " + x.xrun + "일째", "osczone"));
        td.title = "켈트너 위 선 " + x.xu.toFixed(2) + " · 아래 선 " + x.xd.toFixed(2) + " · 마지막 종가에서 위 선까지 " + sgn(x.xtu) + "% · 아래 선까지 " + sgn(x.xtd) + "% (" + ymd(x.xDate) + ")"; tr.appendChild(td); } }
      else if (five === "m") { if (x.mz == null) tr.appendChild(make("td", "–", "num")); else {
        const td = make("td", cm(x.mv), "num"); td.appendChild(make("small", zm(x.mz) + " " + x.mrun + "일째", "osczone"));
        td.title = "차이킨 자금 흐름 CMF 20 " + x.mv.toFixed(3) + " · 그날 자리 값 " + cm(x.mmfm) + "(+1 = 고가, −1 = 저가) (" + ymd(x.mDate) + ")"; tr.appendChild(td); } }
      else if (five === "o") { if (x.oz == null) tr.appendChild(make("td", "–", "num")); else {
        const td = make("td", og(x.og).replace("날치", ""), "num"); td.appendChild(make("small", "날치 · " + zo(x.oz) + " " + x.orun + "일째" + (x.osplit === "apart" ? " · 엇갈림" : ""), "osczone"));
        td.title = "OBV 와 20일 평균선의 거리 = 최근 20거래일 평균 거래량의 " + og(x.og) + (x.opx != null && x.oov != null ? " · 최근 20거래일 가격 " + sgn(x.opx) + "% · OBV 변화 " + og(x.oov) + (x.osplit === "apart" ? "(서로 반대 — 엇갈림)" : "") : "") + " (" + ymd(x.oDate) + ")"; tr.appendChild(td); } }
      else if (five === "r") { if (x.rz == null) tr.appendChild(make("td", "–", "num")); else {
        const td = make("td", sgn(x.rv) + "%", "num"); td.appendChild(make("small", zr(x.rz) + " " + x.rrun + "일째" + (x.rrank != null ? " · 아래 " + Math.round(x.rrank * 100) + "%" : ""), "osczone"));
        td.title = "ROC 12 = 마지막 종가 " + x.rc.toFixed(2) + " ÷ 12거래일 전(" + ymd(x.rbaseD) + ") 종가 " + x.rbase.toFixed(2) + " − 1 = " + sgn(x.rv) + "%" + (x.rrank != null ? " · " + lab + " 날 가운데 지금보다 ROC 가 낮았던 날 " + Math.round(x.rrank * 100) + "%" : "") + " (" + ymd(x.rDate) + ")"; tr.appendChild(td); } }
      else if (five === "i") { if (x.iz == null) tr.appendChild(make("td", "–", "num")); else {
        const v = x.iz === "below" ? x.itoBot : x.itoTop, on = x.iz !== "in", td = make("td", sgn(v) + "%", "num" + (on ? " osccon" : ""));
        td.appendChild(make("small", zi(x.iz) + " " + x.irun + "일째" + " · 두께 " + x.ithick.toFixed(1) + "%", "osczone"));
        td.title = "마지막 종가 " + x.ic.toFixed(2) + " · 구름 윗변 " + x.itop.toFixed(2) + " · 아랫변 " + x.ibot.toFixed(2) + " → " + (x.iz === "below" ? "아랫변 대비 " + sgn(x.itoBot) : "윗변 대비 " + sgn(x.itoTop) + (x.iz === "in" ? " · 아랫변 대비 " + sgn(x.itoBot) : "")) + "% · 두께(윗변 − 아랫변) ÷ 종가 " + x.ithick.toFixed(1) + "% (" + ymd(x.iDate) + ")"; tr.appendChild(td); } }
      else if (five === "h") { if (x.hz == null) tr.appendChild(make("td", "–", "num")); else {
        const td = make("td", zh(x.hz), "num" + (x.hnt ? " osccon" : ""));
        td.appendChild(make("small", x.hrun + "일째" + (x.hnt ? " · 꼬리 없음" : "") + (x.htot ? " · 초록 날 " + Math.round(x.hg / x.htot * 100) + "%" : ""), "osczone"));
        td.title = "마지막 날 하이킨아시 봉 시 " + x.hha.o.toFixed(2) + " · 고 " + x.hha.h.toFixed(2) + " · 저 " + x.hha.l.toFixed(2) + " · 종 " + x.hha.c.toFixed(2) + " → " + zh(x.hz) + " " + x.hrun + "일째"
          + (x.hnt ? " · " + (x.hz === "green" ? "아래" : "위") + " 꼬리 없음 " + x.htail + "일째(HA " + (x.hz === "green" ? "저가" : "고가") + " = HA 시가)" : "") + " · 실제 종가 " + x.hc.toFixed(2) + " · " + lab + " " + x.htot + "일 가운데 초록 " + x.hg + "일 · 빨강 " + x.hr + "일 (" + ymd(x.hDate) + ")"; tr.appendChild(td); } }
      else if (five === "t") { if (x.tz == null) tr.appendChild(make("td", "–", "num")); else {
        const td = make("td", sgn(x.tgap) + "%", "num");
        td.appendChild(make("small", (x.tz === "up" ? "위쪽" : "아래쪽") + " " + x.trun + "일째" + (isFinite(x.tatrx) ? " · ATR " + Math.abs(x.tatrx).toFixed(1) + "배" : ""), "osczone"));
        td.title = "마지막 종가 " + x.tc.toFixed(2) + " · 슈퍼트렌드 선 " + x.tline.toFixed(2) + "(" + (x.tz === "up" ? "위쪽 — 선이 종가 아래" : "아래쪽 — 선이 종가 위") + ", " + x.trun + "일째) → 종가가 선에서 " + sgn(x.tgap) + "% · ATR 10 " + x.tatr.toFixed(2) + " 의 " + (isFinite(x.tatrx) ? Math.abs(x.tatrx).toFixed(2) : "–") + "배 · " + lab + " 안 위쪽 " + x.tupd + "일 · 아래쪽 " + x.tdnd + "일 (" + ymd(x.tDate) + ")"; tr.appendChild(td); } }
      else if (five === "d") { if (x.dz == null) tr.appendChild(make("td", "–", "num")); else {
        const on = x.dz !== "in", td = make("td", x.dpos == null ? "–" : Math.round(x.dpos) + "%", "num" + (on ? " osccon" : ""));
        td.appendChild(make("small", x.dz === "up" ? "위로 나감 " + x.drun + "일째" : x.dz === "down" ? "아래로 나감 " + x.drun + "일째" : "채널 안", "osczone")); td.appendChild(make("small", "폭 " + x.dwidth.toFixed(1) + "%"));
        td.title = "마지막 종가 " + x.dc.toFixed(2) + " · 돈치안 20 위 선 " + x.du.toFixed(2) + " · 아래 선 " + x.dd.toFixed(2) + " · 가운데 " + x.dm.toFixed(2) + " → 채널 안 " + (x.dpos == null ? "–" : Math.round(x.dpos) + "%") + " 자리 · 위 선까지 " + sgn(x.dtoU) + "% · 아래 선까지 " + sgn(x.dtoD) + "% · 폭 " + x.dwidth.toFixed(1) + "%"
          + " · " + lab + " 안 위로 뚫은 날 " + x.dupN + "번 · 아래로 뚫은 날 " + x.ddnN + "번" + (x.dlastD ? " · 가장 최근 " + (x.dlast === "up" ? "위로" : "아래로") + " " + ymd(x.dlastD) + (x.dlastSince ? "(" + x.dlastSince + "거래일 전)" : "(마지막 날)") : "") + " (" + ymd(x.dDate) + ")"; tr.appendChild(td); } }
      else if (five === "v") { if (x.vz == null) tr.appendChild(make("td", "–", "num")); else {
        const td = make("td", (x.vgap < 0 ? "−" : x.vgap > 0 ? "+" : "") + Math.abs(x.vgap).toFixed(2), "num");   // 큰 글자 = 차이(VI+ − VI−), 두 값은 아래 작은 글자(좁은 칸에서 넘치지 않게)
        td.appendChild(make("small", x.vz === "up" ? "VI+ 위 " + x.vrun + "일째" : x.vz === "down" ? "VI− 위 " + x.vrun + "일째" : "두 선 같음", "osczone")); td.appendChild(make("small", x.vp.toFixed(2) + " · " + x.vm.toFixed(2)));
        td.title = "마지막 날 보텍스 14 VI+ " + x.vp.toFixed(3) + " · VI− " + x.vm.toFixed(3) + " → " + (x.vz === "up" ? "VI+ 가 위 " + x.vrun + "일째" : x.vz === "down" ? "VI− 가 위 " + x.vrun + "일째" : "두 선이 같음") + " · 차이(VI+ − VI−) " + (x.vgap < 0 ? "−" : x.vgap > 0 ? "+" : "") + Math.abs(x.vgap).toFixed(3) + " · 마지막 종가 " + x.vc.toFixed(2)
          + " · " + lab + " 안 VI+ 가 올라선 날 " + x.vupN + "번 · VI− 가 올라선 날 " + x.vdnN + "번" + (x.vlastD ? " · 가장 최근 " + (x.vlast === "up" ? "VI+" : "VI−") + " 가 올라선 날 " + ymd(x.vlastD) + (x.vlastSince ? "(" + x.vlastSince + "거래일 전)" : "(마지막 날)") : "") + " (" + ymd(x.vDate) + ")"; tr.appendChild(td); } }
      else if (five === "q") { if (x.qz == null) tr.appendChild(make("td", "–", "num")); else {
        const zq = x.qz === "hi" ? "61.8 위" : x.qz === "lo" ? "38.2 아래" : "사이", td = make("td", x.qv.toFixed(1), "num");   // 큰 글자 = 지금 CHOP, 작은 글자 = 선 자리 · 며칠째 / 전날 값
        td.appendChild(make("small", zq + " " + x.qrun + "일째", "osczone")); td.appendChild(make("small", x.qprev == null ? "전날 –" : "전날 " + x.qprev.toFixed(1)));
        td.title = "마지막 날 초피니스 14 = " + x.qv.toFixed(2) + (x.qprev == null ? "" : " · 전날 " + x.qprev.toFixed(2)) + " → " + (x.qz === "hi" ? "61.8 위(좁은 범위에서 오락가락한 쪽)" : x.qz === "lo" ? "38.2 아래(한쪽으로 길게 움직인 쪽, 방향은 모름)" : "38.2 ~ 61.8 사이") + " " + x.qrun + "일째 · 마지막 종가 " + x.qc.toFixed(2)
          + " · " + lab + " " + x.qtot + "일 가운데 61.8 위 " + x.qinHi + "일 · 38.2 아래 " + x.qinLo + "일 · 61.8 위로 올라간 날 " + x.qhiN + "번 · 38.2 아래로 내려간 날 " + x.qloN + "번" + (x.qlastD ? " · 가장 최근 " + (x.qlast === "hi" ? "61.8 위로" : "38.2 아래로") + " " + ymd(x.qlastD) + (x.qlastSince ? "(" + x.qlastSince + "거래일 전)" : "(마지막 날)") : "") + " (" + ymd(x.qDate) + ")"; tr.appendChild(td); } }
      else if (five === "u") { if (x.uz == null) tr.appendChild(make("td", "–", "num")); else {
        const zu = x.uz === "plus" ? "0 위" : x.uz === "minus" ? "0 아래" : "딱 0", td = make("td", (x.uv > 0 ? "+" : x.uv < 0 ? "−" : "") + Math.abs(x.uv).toFixed(1), "num");   // 큰 글자 = 지금 TRIX, 작은 글자 = 0 위 · 아래 며칠째 / 전날 값
        td.appendChild(make("small", zu + " " + x.urun + "일째", "osczone")); td.appendChild(make("small", x.uprev == null ? "전날 –" : "전날 " + (x.uprev > 0 ? "+" : x.uprev < 0 ? "−" : "") + Math.abs(x.uprev).toFixed(1)));
        td.title = "마지막 날 TRIX 18 = " + x.uv.toFixed(2) + (x.uprev == null ? "" : " · 전날 " + x.uprev.toFixed(2)) + " → " + zu + " " + x.urun + "일째 · 마지막 종가 " + x.uc.toFixed(2)
          + " · " + lab + " " + x.utot + "일 가운데 0 위 " + x.uinUp + "일 · 0 아래 " + x.uinDn + "일 · 0 위로 올라선 날 " + x.uupN + "번 · 0 아래로 내려선 날 " + x.udnN + "번" + (x.ulastD ? " · 가장 최근 " + (x.ulast === "up" ? "0 위로" : "0 아래로") + " " + ymd(x.ulastD) + (x.ulastSince ? "(" + x.ulastSince + "거래일 전)" : "(마지막 날)") : "") + " (" + ymd(x.uDate) + ")"; tr.appendChild(td); } }
      else if (five === "w") { if (x.wz == null) tr.appendChild(make("td", "–", "num")); else {
        const zw = x.wz === "hi" ? "70 위" : x.wz === "lo" ? "30 아래" : "사이", td = make("td", x.wv.toFixed(1), "num");   // 큰 글자 = 지금 UO, 작은 글자 = 선 자리 · 며칠째 / 전날 값
        td.appendChild(make("small", zw + " " + x.wrun + "일째", "osczone")); td.appendChild(make("small", x.wprev == null ? "전날 –" : "전날 " + x.wprev.toFixed(1)));
        td.title = "마지막 날 얼티밋 오실레이터 7 · 14 · 28 = " + x.wv.toFixed(2) + (x.wprev == null ? "" : " · 전날 " + x.wprev.toFixed(2)) + " → " + (x.wz === "hi" ? "70 위(최근 종가가 범위 위쪽에 몰림)" : x.wz === "lo" ? "30 아래(최근 종가가 범위 아래쪽에 몰림)" : "30 ~ 70 사이") + " " + x.wrun + "일째 · 마지막 종가 " + x.wc.toFixed(2)
          + " · " + lab + " " + x.wtot + "일 가운데 70 위 " + x.winHi + "일 · 30 아래 " + x.winLo + "일 · 70 위로 올라선 날 " + x.whiN + "번 · 30 아래로 내려선 날 " + x.wloN + "번" + (x.wlastD ? " · 가장 최근 " + (x.wlast === "hi" ? "70 위로" : "30 아래로") + " " + ymd(x.wlastD) + (x.wlastSince ? "(" + x.wlastSince + "거래일 전)" : "(마지막 날)") : "") + " (" + ymd(x.wDate) + ")"; tr.appendChild(td); } }
      else if (five === "y") { if (x.yz == null) tr.appendChild(make("td", "–", "num")); else {
        const zy = x.yz === "hi" ? "−20 위" : x.yz === "lo" ? "−80 아래" : "사이", td = make("td", oscWr(x.yv, 1), "num");   // 큰 글자 = 지금 %R, 작은 글자 = 선 자리 · 며칠째 / 전날 값
        td.appendChild(make("small", zy + " " + x.yrun + "일째", "osczone")); td.appendChild(make("small", x.yprev == null ? "전날 –" : "전날 " + oscWr(x.yprev, 1)));
        td.title = "마지막 날 윌리엄스 %R 14 = " + oscWr(x.yv, 2) + (x.yprev == null ? "" : " · 전날 " + oscWr(x.yprev, 2)) + " → " + (x.yz === "hi" ? "−20 위(종가가 최근 14거래일 범위 맨 위쪽에서 끝남)" : x.yz === "lo" ? "−80 아래(종가가 최근 14거래일 범위 맨 아래쪽에서 끝남)" : "−80 ~ −20 사이") + " " + x.yrun + "일째 · 마지막 종가 " + x.yc.toFixed(2)
          + " · " + lab + " " + x.ytot + "일 가운데 −20 위 " + x.yinHi + "일 · −80 아래 " + x.yinLo + "일 · −20 위로 올라선 날 " + x.yhiN + "번 · −80 아래로 내려선 날 " + x.yloN + "번" + (x.ylastD ? " · 가장 최근 " + (x.ylast === "hi" ? "−20 위로" : "−80 아래로") + " " + ymd(x.ylastD) + (x.ylastSince ? "(" + x.ylastSince + "거래일 전)" : "(마지막 날)") : "") + " (" + ymd(x.yDate) + ")"; tr.appendChild(td); } }
      else if (x.au == null) tr.appendChild(make("td", "–", "num")); else {
        const td = make("td", Math.round(x.au) + "·" + Math.round(x.ad), "num oscaro"); td.appendChild(make("small", (x.az === "up" ? "위 선 위" : x.az === "down" ? "아래 선 위" : "같음") + " " + x.arun + "일째", "osczone"));
        td.title = "아룬 25 위 선 " + x.au.toFixed(0) + " · 아래 선 " + x.ad.toFixed(0) + " (" + ymd(x.aDate) + ")"; tr.appendChild(td); }
      const tl = make("td", null, "osclast");
      if (!x.last) tl.textContent = lab + " 안 없음"; else {
        tl.textContent = OSC_EVT[x.last.id]; tl.appendChild(make("small", x.last.since === 0 ? ymd(x.last.d) + " · 마지막 날" : ymd(x.last.d) + " · " + x.last.since + "거래일 전" + (x.last.after != null ? " · 뒤 " + sgn(x.last.after) + "%" : "")));
        tl.title = ymd(x.last.d) + " " + OSC_EVT[x.last.id] + (x.last.after != null ? " — 그날 종가에서 마지막 종가까지 " + sgn(x.last.after) + "%" : ""); }
      tr.appendChild(tl);
    });
    const C = oscCount(rows), last = rows.map(x => x.date).filter(Boolean).sort().pop(), names = L => (L.length ? "(" + L.join("·") + ")" : "");
    sum.textContent = !(C.nk || C.nc || C.ns || C.na || C.nx || C.nm || C.nob || C.nr || C.ni || C.nh || C.nt || C.nd || C.nv || C.nq || C.nu || C.nw || C.ny) ? "열여덟 지표를 셀 수 있는 종목이 없습니다." : (last ? ymd(last) + " 일봉 기준 " : "")
      + "%K 80 이상 " + C.kHi.length + "개" + names(C.kHi) + " · 20 이하 " + C.kLo.length + "개" + names(C.kLo) + " / " + C.nk + "개. "
      + "CCI +100 이상 " + C.cHi.length + "개" + names(C.cHi) + " · −100 이하 " + C.cLo.length + "개" + names(C.cLo) + " / " + C.nc + "개. "
      + "SAR 오름 쪽 " + C.sUp.length + "개 · 내림 쪽 " + C.sDn.length + "개" + names(C.sDn) + " / " + C.ns + "개. "
      + "아룬 위 선이 위 " + C.aUp.length + "개 · 아래 선이 위 " + C.aDn.length + "개" + names(C.aDn) + (C.aEq.length ? " · 같음 " + C.aEq.length + "개" + names(C.aEq) : "") + " / " + C.na + "개. "
      + "켈트너 위 선 위 " + C.xAb.length + "개" + names(C.xAb) + " · 아래 선 밑 " + C.xBe.length + "개" + names(C.xBe) + " / " + C.nx + "개. "
      + "CMF 0 위 " + C.mPl.length + "개 · 0 밑 " + C.mMi.length + "개" + names(C.mMi) + " / " + C.nm + "개."
      + (C.nob ? " OBV 평균선 위 " + C.oPl.length + "개 · 밑 " + C.oMi.length + "개" + names(C.oMi) + (C.oAp.length ? " · 최근 20일 가격과 엇갈림 " + C.oAp.length + "개" + names(C.oAp) : "") + " / " + C.nob + "개." : "")
      + (C.nr ? " ROC 12 0 위 " + C.rPl.length + "개 · 0 밑 " + C.rMi.length + "개" + names(C.rMi) + " / " + C.nr + "개." : "")
      + (C.ni ? " 일목 구름 위 " + C.iAb.length + "개 · 안 " + C.iIn.length + "개" + names(C.iIn) + " · 아래 " + C.iBe.length + "개" + names(C.iBe) + " / " + C.ni + "개." : "")
      + (C.nh ? " 하이킨아시 초록 " + C.hGr.length + "개 · 빨강 " + C.hRd.length + "개" + names(C.hRd) + (C.hFl.length ? " · 색 없음 " + C.hFl.length + "개" + names(C.hFl) : "") + (C.hNt.length ? " · 꼬리 없는 봉 " + C.hNt.length + "개" + (C.hNt.length < C.nh ? names(C.hNt) : "") : "") + " / " + C.nh + "개." : "")
      + (C.nt ? " 슈퍼트렌드 위쪽 " + C.tUp.length + "개 · 아래쪽 " + C.tDn.length + "개" + names(C.tDn) + " / " + C.nt + "개." : "")
      + (C.nd ? " 돈치안 위로 나감 " + C.dUp.length + "개" + names(C.dUp) + " · 아래로 나감 " + C.dDn.length + "개" + names(C.dDn) + " · 채널 안 " + C.dIn.length + "개 / " + C.nd + "개." : "")
      + (C.nv ? " 보텍스 VI+ 위 " + C.vUp.length + "개 · VI− 위 " + C.vDn.length + "개" + names(C.vDn) + (C.vEq.length ? " · 같음 " + C.vEq.length + "개" + names(C.vEq) : "") + " / " + C.nv + "개." : "")
      + (C.nq ? " 초피니스 61.8 위 " + C.qHi.length + "개" + names(C.qHi) + " · 38.2 아래 " + C.qLo.length + "개" + names(C.qLo) + " · 사이 " + C.qMid.length + "개 / " + C.nq + "개." : "")
      + (C.nu ? " TRIX 0 위 " + C.uPl.length + "개 · 0 아래 " + C.uMi.length + "개" + names(C.uMi) + (C.uZe.length ? " · 딱 0 " + C.uZe.length + "개" + names(C.uZe) : "") + " / " + C.nu + "개." : "")
      + (C.nw ? " UO 70 위 " + C.wHi.length + "개" + names(C.wHi) + " · 30 아래 " + C.wLo.length + "개" + names(C.wLo) + " · 사이 " + C.wMid.length + "개 / " + C.nw + "개." : "")
      + (C.ny ? " %R −20 위 " + C.yHi.length + "개" + names(C.yHi) + " · −80 아래 " + C.yLo.length + "개" + names(C.yLo) + " · 사이 " + C.yMid.length + "개 / " + C.ny + "개." : "");
    // 칸 바로가기: 지금 보는 종목(없으면 첫 줄) 차트 탭 열여덟 칸
    const first = rows.find(x => x.k != null || x.c != null || x.dir != null || x.au != null || x.xz != null || x.mz != null || x.oz != null || x.rz != null || x.iz != null || x.hz != null || x.tz != null || x.dz != null || x.vz != null || x.qz != null || x.uz != null || x.wz != null || x.yz != null);
    if (first) [["k", "스토캐스틱 칸"], ["c", "CCI 칸"], ["s", "SAR 칸"], ["a", "아룬 칸"], ["x", "켈트너 칸"], ["m", "CMF 칸"], ["o", "OBV 칸"], ["r", "ROC 칸"], ["i", "일목 칸"], ["h", "하이킨 칸"], ["t", "슈퍼트렌드 칸"], ["d", "돈치안 칸"], ["v", "보텍스 칸"], ["q", "초피니스 칸"], ["u", "TRIX 칸"], ["w", "UO 칸"], ["y", "%R 칸"]].forEach(([k, t2]) => {
      const bt = make("button", first.sym + " " + t2, "wbtn"); bt.type = "button"; bt.dataset.oscgo = first.sym; bt.dataset.osck = k; bt.title = first.sym + " 차트 탭 \"" + (k === "r" ? OSC_ROC_CARD : k === "i" ? OSC_ICH_CARD : k === "h" ? OSC_HAK_CARD : k === "t" ? OSC_SPT_CARD : k === "d" ? OSC_DCH_CARD : k === "v" ? OSC_VTX_CARD : k === "q" ? OSC_CHP_CARD : k === "u" ? OSC_TRX_CARD : k === "w" ? OSC_UOZ_CARD : k === "y" ? OSC_WRZ_CARD : OSC_CARDS[k]) + "\" 칸으로"; gobar.appendChild(bt); });
    const odd = rows.filter(x => x.date && last && x.date !== last), short = rows.filter(x => x.total != null && n && x.total < n);
    foot.textContent = (odd.length ? "마지막 거래일이 다른 종목: " + odd.map(x => x.sym + " " + ymd(x.date)).join(", ") + ". " : "")
      + (short.length ? "기록이 1년보다 짧아 저장된 날만 센 종목: " + short.map(x => x.sym + " " + x.total + "일").join(", ") + ". " : "")
      + "%K = 스토캐스틱 슬로우 14 · 3 · 3(최근 14거래일 고가 · 저가 범위 안 종가 자리를 3일 평균, 0~100). CCI 20 = 대표 가격((고가 + 저가 + 종가) ÷ 3)이 20일 평균에서 떨어진 정도를 평균 편차 × 0.015 로 나눈 값. "
      + "SAR = 파라볼릭 SAR(와일더, 0.02 · 최대 0.2) — \"오름\"은 점이 가격 아래, \"내림\"은 위에 있다는 뜻, \"다음\"은 다음 거래일 SAR 이 마지막 종가에서 떨어진 거리(−는 아래). 아룬 25 = 그날 포함 최근 26거래일 안에서 위 선 = (25 − 가장 높은 고가 뒤 지난 날 수) ÷ 25 × 100, 아래 선 = 가장 낮은 저가 기준(0~100, 표의 앞 숫자가 위 선). 켈트너 = 20일 지수 이동평균 ± 2 × ATR 10 — \"채널 안 자리\"는 마지막 종가가 아래 선(0%)과 위 선(100%) 사이 어디인지(100% 넘으면 위 선 위, 0% 밑이면 아래 선 밑). CMF 20 = 차이킨 자금 흐름 — 날마다 자리 값((종가 − 저가) − (고가 − 종가)) ÷ (고가 − 저가)(고가 = 저가면 0)에 거래량을 곱해 20거래일 더한 것 ÷ 같은 20거래일 거래량 합(−1 ~ +1, 0 위 = 종가가 폭 위쪽에서 끝난 거래량이 많았다는 뜻, 전날 대비 갭은 반영 안 함). OBV = 거래량 누적(첫날 0, 종가가 오른 날 +거래량 · 내린 날 −거래량 · 같은 날 0) — 표에는 크기 대신 20일 평균선과의 거리를 최근 20거래일 평균 거래량으로 나눈 \"날치\"(+ 는 평균선 위, 시작점과 무관)를 보이고, 최근 20거래일 가격 등락과 OBV 변화가 반대 방향이면 \"엇갈림\"이라고 적습니다(지난 기록의 사실일 뿐). ROC 12 = 가격 변화율 — 마지막 종가 ÷ 12거래일 전 종가 − 1(%, 0 위 = 12거래일 전보다 높음), \"아래 N%\" 는 고른 기간 날 가운데 ROC 가 지금보다 낮았던 날의 몫(자리일 뿐 순위 · 점수가 아님). 두 날 종가만 견주므로 그 사이 움직임은 담기지 않고, 0 을 자주 넘나들어 \"가장 최근\"에는 넣지 않았습니다(차트 탭 ROC 칸에서 봄). 일목 구름 = 일목균형표 선행스팬 A((전환선 9 + 기준선 26) ÷ 2)와 B(52거래일 (최고가 + 최저가) ÷ 2)를 25거래일 밀어 그린 띠 — 그날 구름은 25거래일 전까지의 고가 · 저가로 정해지고, 종가가 윗변 위면 \"구름 위\"(표 숫자 = 윗변에서 떨어진 %), 아랫변 밑이면 \"구름 아래\"(아랫변에서 떨어진 %), 그 사이면 \"구름 안\"(윗변까지 %), \"두께\" = (윗변 − 아랫변) ÷ 종가. 일목도 \"가장 최근\"에는 넣지 않았습니다(차트 탭 일목 칸에서 봄). 하이킨아시 = 평균 낸 봉 — HA 종가 = (시가 + 고가 + 저가 + 종가) ÷ 4, HA 시가 = (전날 HA 시가 + 전날 HA 종가) ÷ 2, HA 종가가 HA 시가보다 높으면 \"초록\", 낮으면 \"빨강\", \"꼬리 없음\" = 초록 봉의 HA 저가(빨강 봉은 HA 고가)가 HA 시가와 같음, \"초록 날\" = 고른 기간 안에서 초록 봉이었던 날의 몫(처음 10거래일은 시작값 영향 때문에 빼고 셈, 순위 · 점수가 아님). 하이킨아시도 \"가장 최근\"에는 넣지 않았습니다(차트 탭 하이킨아시 칸에서 봄). 슈퍼트렌드 = ATR 10(와일더) × 3 폭의 띠 — 가운데값((고가 + 저가) ÷ 2) ± 3 × ATR 로 띠를 잡고, 아래 띠는 종가가 깨지 않는 동안 내려가지 않고 위 띠는 올라가지 않으며, 종가가 전날 아래 띠 밑으로 내려가면 \"아래쪽\"(선 = 위 띠, 종가 위), 전날 위 띠 위로 올라가면 \"위쪽\"(선 = 아래 띠, 종가 아래)으로 바뀝니다. 표 숫자 = 마지막 종가가 그 선에서 떨어진 %(위쪽이면 +, 아래쪽이면 −), \"ATR N배\" = 그 거리가 ATR 10 의 몇 배인지(트레이딩뷰 기본값 10 · 3, 셈 시작 뒤 처음 20거래일은 뒤집힌 날로 세지 않음). 슈퍼트렌드도 \"가장 최근\"에는 넣지 않았습니다(차트 탭 슈퍼트렌드 칸에서 봄). 돈치안 20 = 그날을 넣은 최근 20거래일 가장 높은 고가(위 선)와 가장 낮은 저가(아래 선)로 그린 띠(트레이딩뷰 기본값 길이 20) — 표 숫자 = 마지막 종가가 오늘 선 기준 아래 선(0%) ~ 위 선(100%) 사이 어디인지, \"위로 나감\" = 종가가 전날 위 선(그날을 뺀 직전 20거래일 가장 높은 고가)보다 높음(\"아래로 나감\"은 반대, N일째 = 이어진 거래일 수), \"폭\" = (위 선 − 아래 선) ÷ 가운데 선. 켈트너 · 신고가 칸과 겹치며, 돈치안도 \"가장 최근\"에는 넣지 않았습니다(차트 탭 돈치안 칸에서 봄). 보텍스 14 = VM+ = |고가 − 전날 저가| · VM− = |저가 − 전날 고가| 를 14거래일 더해 같은 14거래일 진짜 범위(TR = max(고가 − 저가, |고가 − 전날 종가|, |저가 − 전날 종가|)) 합으로 나눈 VI+ · VI−(트레이딩뷰 기본값 길이 14) — 표 큰 숫자 = 마지막 날 차이(VI+ − VI−, + 면 VI+ 가 위), 아래 작은 두 숫자 = VI+ · VI−(앞이 VI+), \"VI+ 위 N일째\" = VI+ 가 VI− 보다 큰 날이 이어진 거래일 수(\"VI− 위\"는 반대). ADX(+DI · −DI) · 아룬 칸과 생각이 비슷해 겹치며, 보텍스도 \"가장 최근\"에는 넣지 않았습니다(차트 탭 보텍스 칸에서 봄). 초피니스 14 = 100 × log10(최근 14거래일 TR 합 ÷ (14거래일 최고 고가 − 최저 저가)) ÷ log10(14)(트레이딩뷰 기본값 14 · 61.8 · 38.2, 0~100) — 표 큰 숫자 = 마지막 날 값, \"61.8 위\" = 좁은 범위에서 오락가락한 쪽, \"38.2 아래\" = 한쪽으로 길게 움직인 쪽(오름 · 내림 방향은 말해 주지 않음), N일째 = 같은 자리가 이어진 거래일 수. ADX · 볼린저 밴드 폭 칸과 생각이 비슷해 겹치며, 초피니스도 \"가장 최근\"에는 넣지 않았습니다(차트 탭 초피니스 칸에서 봄). TRIX 18 = 종가의 자연로그를 18일 지수 이동평균으로 세 번 거듭 고르게 한 선(E3)의 하루 변화 × 10000(트레이딩뷰 기본값 길이 18) — 표 큰 숫자 = 마지막 날 값, \"0 위\" = 고르게 한 선이 그날 올랐다는 뜻, \"0 아래\" = 내렸다는 뜻, N일째 = 같은 자리가 이어진 거래일 수. MACD · ROC · 이동평균 칸과 생각이 비슷해 겹치며, TRIX 도 \"가장 최근\"에는 넣지 않았습니다(차트 탭 TRIX 칸에서 봄). UO 7·14·28 = 얼티밋 오실레이터(래리 윌리엄스, 트레이딩뷰 기본값 7 · 14 · 28) — 날마다 BP = 종가 − min(저가, 전날 종가), TR = max(고가, 전날 종가) − min(저가, 전날 종가)를 재고 7 · 14 · 28거래일마다 BP 합 ÷ TR 합을 4 : 2 : 1 로 섞은 0~100 값. 표 큰 숫자 = 마지막 날 값, \"70 위\" = 최근 종가가 범위 위쪽에 몰렸다는 뜻, \"30 아래\" = 아래쪽에 몰렸다는 뜻(70 · 30 과 같은 날은 \"사이\"), N일째 = 같은 자리가 이어진 거래일 수. RSI · 스토캐스틱 · CCI · MFI 칸과 생각이 비슷해 겹치며, UO 도 \"가장 최근\"에는 넣지 않았습니다(차트 탭 UO 칸에서 봄). %R 14 = 윌리엄스 %R(트레이딩뷰 기본값 14) — 100 × (종가 − 최근 14거래일 최고 고가) ÷ (최고 고가 − 최저 저가), 0 ~ −100 값(0 = 14일 최고가에서 끝남, −100 = 최저가에서 끝남, 빠른 스토캐스틱 %K(14) − 100 과 같음). 표 큰 숫자 = 마지막 날 값, \"−20 위\" = 종가가 범위 맨 위쪽에서 끝났다는 뜻, \"−80 아래\" = 맨 아래쪽에서 끝났다는 뜻(−20 · −80 과 같은 날은 \"사이\"), N일째 = 같은 자리가 이어진 거래일 수. 위 %K(슬로우, 3일 평균) · RSI · CCI · UO 칸과 생각이 비슷해 겹치며, %R 도 \"가장 최근\"에는 넣지 않았습니다(차트 탭 %R 칸에서 봄). 다섯째 칸은 위 \"다섯째 칸\" 단추로 아룬 · 켈트너 · CMF · OBV · ROC · 일목 · 하이킨 · 슈퍼트렌드 · 돈치안 · 보텍스 · 초피니스 · TRIX · UO · %R 가운데 하나를 고릅니다. \"일째\" = 마지막 거래일까지 같은 구간(방향)이 이어진 거래일 수. "
      + "\"가장 최근\" = " + lab + "(위 RSI 표의 1년 · 전체 단추와 같은 기간) 안에서 %K 가 20 · 80 을 되돌아 넘은 날, CCI 가 ±100 을 되돌아 넘은 날, SAR 이 뒤집힌 날, 아룬 두 선이 엇갈린 날, 종가가 켈트너 위 선을 넘은 날 · 아래 선을 뚫은 날, CMF 가 0 을 위로 넘은 날 · 밑으로 내려간 날, OBV 가 평균선을 위로 넘은 날 · 밑으로 내려간 날 가운데 가장 늦은 하나와 그날 종가에서 마지막 종가까지 등락(배당 미반영). "
      + "셈은 차트 탭 열여덟 칸과 같은 함수이고, 그날 뒤 5 · 10 · 20거래일 움직임 표는 종목 이름(가장 최근 사건의 칸으로) 또는 아래 단추로 가서 봅니다. 줄 차례는 위 RSI · 밴드 표에 지금 보이는 차례(값 순일 뿐 순위가 아님). "
      + "열여덟 지표와 RSI · MFI · 볼린저 밴드는 모두 같은 가격 기록에서 나와 서로 겹치므로 따로 센 근거가 아니며, 종목끼리도 같이 움직여 \"N개\"는 서로 독립인 셈이 아닙니다. 기준값은 널리 쓰는 관습값으로 고정했습니다. "
      + "가격: 저장된 확정 일봉(분할 조정, 배당 미반영). 지금 위치를 잰 것일 뿐 앞으로의 방향이나 확률이 아니며 매수 · 매도 추천이 아닙니다.";
  }
  const later = () => { if (currentTab === "compare") { try { paint(); } catch (e) { /* 이 표가 실패해도 위 표들은 그대로 */ } } };
  const prev = onShow.compare; onShow.compare = function () { if (prev) prev(); later(); };
  document.addEventListener("click", e => { if (!e.target.closest) return; if (e.target.closest("[data-cscope],#cmpPick,#cmpZonSpan button,#cmpZonTable thead button")) setTimeout(later, 0); });
  document.addEventListener("books-ready", () => setTimeout(later, 0));
})();
