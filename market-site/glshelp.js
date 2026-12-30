// 칸 제목 옆 "?" 버튼 — 그 칸에 나오는 말만 골라 "용어" 풀이를 연다.
// 어느 칸에 어떤 말이 나오는지는 따로 적지 않고 glossary.js 의 "쓰이는 곳"(GLS_TERMS 의 gos)을 거꾸로 읽어 만든다.
// "쓰이는 곳"은 말마다 3곳까지라 빠지는 칸이 있어, 그런 칸만 GH_MORE 에 보탠다(말 이름은 GLS_TERMS 의 것과 글자까지 같아야 한다 — ghCheck 가 본다).
// 버튼에는 글자를 넣지 않는다("?" 는 CSS 로 그린다) → 제목의 textContent 가 그대로라 제목 글을 읽는 다른 파일(quickfind.js byTitle 등)에 영향이 없다.
// 2026-12-27 22:10: 시장 탐색 "섹터 비교" 보기의 칸 4개(시장 폭 · 섹터 · 테마별 폭 · 섹터 흐름 · 시장 지도 — QF_LIST 의 "x:" 칸)에도 "?" 를 단다. 찾는 법은 GH_X(칸 → 제목 선택자).
// 2026-12-27 22:31: 섹터별 · 테마별 · ETF 종류별 보기(x:sector · x:theme · x:etfkind)에도 단다 — 제목 줄이 없어 보기 맨 위 안내 줄(.xsort)의 첫 글(span) 끝에 붙인다.
// 2026-12-27 22:50: "종목 목록" 보기(x:list)에도 단다 — 목록 위 안내 줄(#xListView > .xsort)의 "찾은 종목 N개" 글(span#xCount) 끝에 붙인다.
// 2026-12-27 23:10: "등락 흐름으로 종목 거르기"(x:flow — 제목 p#xFlowHead 글 끝) · "저장한 조건"(x:saved — 머리 줄 .xsvh 의 "지우기" 단추 바로 왼쪽)에도 단다.
// 2026-12-27 23:33: "찾은 종목 목록 내보내기"(x:export) · "섹터 · 테마 비교 표 내보내기"(x:secexport)에도 단다 — 펼친 칸의 "복사" 단추 바로 오른쪽(GH_AFTER). 접혀 있으면 안 보인다.
// 2026-12-27 23:50: 비교 탭 표 내보내기 칸 17곳(x:cmpexport · x:ddexport … — cmpexport.js 의 #cxp…Panel)에도 단다 — 펼친 칸 "복사" 바로 오른쪽(GH_AFTER, 시장 탐색 내보내기와 같은 자리).
// 2026-12-28 00:31: 관심종목 탭 "목록 내보내기"(QF_LIST 의 "s:#wxBox")에도 단다 — ghWhere 가 "s:" 종류를 GH_S 에 적힌 칸만 알아본다. 펼친 칸 "복사" 바로 오른쪽(GH_AFTER). "목록 가져오기"(s:#wiBox)는 용어 풀이에 있는 말이 나오지 않아 달지 않는다.
// 2026-12-28 00:10: 관심종목 탭 내보내기 칸 5곳(x:hcalexport · x:boughtexport · x:benchexport · x:soldexport · x:sumexport)과 일정 탭 "일정 내보내기"(x:calexport)에도 단다 — 펼친 칸 "복사" 바로 오른쪽(GH_WXP → GH_X · GH_AFTER). "목록 내보내기"(s:#wxBox)는 찾는 법 종류(s:)가 달라 달지 않는다.
// 2026-12-28 01:31: 차트 탭 "캔들 모양이 이랬던 날 뒤"(j:캔들|#chartCdl) · 비교 탭 "캔들 모양 견주기"(c:캔들|cmpCdlBox)에도 단다 — 새 용어 "캔들 모양"의 쓰이는 곳 + GH_MORE 두 칸. 찾는 법은 예전 j: · c: 그대로.
// 2026-12-28 06:10: 차트 탭 "한눈에 보기" 안 "이 종목 요약 복사"(x:symcopy)에도 단다 — 펼친 칸의 "복사" 단추 바로 오른쪽(#sycPanel > .cxpa, GH_AFTER). 말은 symcopy.js sycText · sycOpt · sycCdl 등이 글에 실제로 쓰는 것만(GH_MORE).
// 2026-12-29 22:31: 차트 탭 "뉴스 분위기" 카드(o:뉴스 분위기)에도 단다 — glossary.js 새 말 "뉴스 분위기 (기사 어조 점수)"의 쓰이는 곳(카드 · 신호 모아보기 · 이 종목 요약 복사). 제목이 길어 "?" 는 오른쪽 위로 띄움(GH_ODDS_FL).
// 2026-12-29 22:10: 차트 탭 "크게 오른 날 · 내린 날 뒤"(j:큰 등락|#chartBmv) · 비교 탭 "크게 오른 날 · 내린 날 견주기"(c:큰 등락|cmpBmvBox)에도 단다 — GH_MORE 두 칸만 더함(찾는 법은 예전 j: · c: 그대로).
// 2026-12-29 23:50: 관심종목 탭 "관심종목 한 번에 요약"(x:watchcopy)에도 단다 — 펼친 칸의 "복사" 단추 바로 오른쪽(#wacPanel > .cxpa, GH_AFTER). 말은 watchcopy.js 글을 만드는 줄(주석 아닌 줄)에 실제로 나오는 것만(GH_MORE).
// 2026-12-30 00:10: 관심종목 탭 카드(QF_LIST 의 "w:이름|id" — 내 보유 한눈에 · 1년에 대 보면 · 모아보기 · 바뀐다면 · 배당 · 세금 · 산 기록 · 판 기록 · 모두 합치면 · 목표 비중 등)에도 단다.
//   카드 제목은 펼치기 단추(section 의 첫 자식 button, aria-expanded 있음)라 그 안에 단추를 넣을 수 없다 → "?" 는 제목 단추 바로 뒤 형제로 두고 카드 오른쪽 위에 띄운다(ghwc · ghwh · ghw).
//   한 카드를 여러 칸 이름이 가리키면(w:1년|hrk 4곳) 첫 이름 하나로 모으고 말은 합친다(ghMap 의 "wcard" 합치기).
// 2026-12-30 00:31: 말이 0개라 "?" 가 없던 관심종목 카드 일곱(다음 실적 · 경제 발표 날 · 몇 주 팔까 · 손익 달력 · 같은 돈이면 · 마지막 매도일 · 속을 열어 보면)에 GH_MORE 만 더함(찾는 법 · 화면 코드는 그대로).
// 2026-12-30 00:50: 말이 1~2개뿐이던 관심종목 카드 일곱(바뀐다면 · 배당 · 세금 · 산 기록 · 판 기록 · 모두 합치면 · 목표 비중) + 속을 열어 보면에 GH_MORE 만 더함(찾는 법 · 화면 코드는 그대로).
// 2026-12-30 09:31: "이 종목 요약 복사" 칸 GH_MORE 에 "낙폭 · 최대 낙폭 (MDD)" · "울서 지수 (낙폭 깊이 · 길이)" 보탬(symcopy.js sycRkr 새 묶음). 찾는 법 · 화면 코드는 그대로.
// 2026-12-30 07:31: 새 말 "끝 5% 평균 (기대 손실)"을 "이 종목 요약 복사" 칸 GH_MORE 에만 보탬(symcopy.js sycRtdTail 줄). 차트 · 비교 탭 "등락 분포" 칸은 glossary.js 의 가는 곳으로 자동.
// 2026-12-30 05:51: "이 종목 요약 복사"(symcopy.js sycRtd) · "관심종목 한 번에 요약"(watchcopy.js wacRtd)에 새로 생긴 등락 분포 글의 말(분위수 · 표준편차 · 정규분포 · 치우침 · 꼬리 두께)을 GH_MORE 두 칸에 보탬만(찾는 법 · 화면 코드는 그대로).
// 2026-12-30 09:10: 새 말 "울서 지수 (낙폭 깊이 · 길이)"를 "수익과 흔들림 표 내보내기" 칸 GH_MORE 에만 보탬(cmpexport.js cxpRkrUwLine 줄). 차트 · 비교 탭 "수익과 흔들림" 칸은 glossary.js 의 가는 곳으로 자동.
// 2026-12-30 11:31: "관심종목 한 번에 요약" 칸 GH_MORE 에 "마틴 비율 (낙폭 깊이 1 만큼에)" 보탬(watchcopy.js wacRkrMartinTxt). 찾는 법 · 화면 코드는 그대로.
// 2026-12-30 11:10: "이 종목 요약 복사" 칸 GH_MORE 에 "마틴 비율 (낙폭 깊이 1 만큼에)" 보탬(symcopy.js sycRkrMartin 줄). 찾는 법 · 화면 코드는 그대로.
// 2026-12-31 01:31: 말이 2개뿐이던 차트 탭 칸 여섯(평균 단가 계산기 · 이동평균선과의 거리 · 레버리지, 오래 들면 · QQQ 와 함께 · 사고팔 때 드는 비용 · 볼린저 밴드 밖)에 GH_MORE 만 더함(찾는 법 · 화면 코드는 그대로).
// 2026-12-31 01:50: 말이 1개뿐이던 비교 탭 칸 여섯(같은 날 함께 내린 정도 · 그날부터 평균 가격 · 시장 몫 · 나스닥이 내린 날 · 실적 발표 · 매달 나눠 샀다면)에 GH_MORE 만 더함(찾는 법 · 화면 코드는 그대로).
// 2026-12-30 10:50: 새 말 "마틴 비율 (낙폭 깊이 1 만큼에)"를 "수익과 흔들림 표 내보내기" 칸 GH_MORE 에만 보탬(cmpexport.js cxpRkrMartinLine 줄). 찾는 법 · 화면 코드는 그대로.
// glossary.js · quickfind.js 다음(맨 끝)에 불러온다. 이 파일을 빼면 "?" 버튼만 사라지고 나머지는 예전 그대로.
const GH_MORE = {
  // 2026-12-31 01:50: 말이 1개뿐이던 비교 탭 칸 여섯(togcmp.js cmpTgdBox · avgcmp.js cmpAvxBox · mvpcmp.js cmpMpcBox · updown.js cmpUdBox · earncmp.js cmpEmBox · dcacmp.js cmpDcaBox)에
  //   각 파일 화면 글(주석 아닌 줄)에 실제로 나오는 말만 보탬(grep 으로 하나씩 확인. 원래 있던 상관계수 · 앵커드 VWAP · 시장 몫 · 표본 부족 · 실적 서프라이즈 · 적립식은 glossary.js 가는 곳으로 그대로 나옴).
  "compare:같은 날 함께 내린 정도": ["종가", "거래일", "등락률", "가운데 값 (중앙값)", "기준선 · 모든 날", "표본 부족", "일봉 · 주봉 (캔들)", "ETF", "분할 조정", "배당 미반영", "지난 기록"],
  "compare:그날부터 거래된 평균 가격 견주기": ["VWAP", "종가", "시가 · 고가 · 저가", "거래량 · 거래대금", "거래일", "평균 단가 (평단)", "일봉 · 주봉 (캔들)", "ETF", "분할 조정", "배당 미반영", "지난 기록"],
  "compare:시장 몫 · 종목 몫 견주기": ["베타", "종가", "거래일", "등락률", "가운데 값 (중앙값)", "겹치지 않는 표본", "표본 부족", "레버리지 ETF", "일봉 · 주봉 (캔들)", "분할 조정", "배당 미반영", "지난 기록"],
  "compare:나스닥이 내린 날 · 오른 날 견주기": ["표본 부족", "종가", "거래일", "등락률", "95% 구간", "%p (퍼센트포인트)", "레버리지 ETF", "일봉 · 주봉 (캔들)", "분할 조정", "배당 미반영"],
  "compare:실적 발표 때 움직임 견주기": ["정규장 · 프리장 · 애프터장", "종가", "거래일", "등락률", "가운데 값 (중앙값)", "표본 부족", "일봉 · 주봉 (캔들)", "ETF", "분할 조정", "배당 미반영", "지난 기록"],
  "compare:매달 나눠 샀다면 견주기": ["평균 단가 (평단)", "매수 후 보유 (들고 있었다면)", "%p (퍼센트포인트)", "종가", "거래일", "등락률", "일봉 · 주봉 (캔들)", "분할 조정", "배당 미반영", "지난 기록"],
  // 2026-12-30 22:10: 차트 탭 "MFI(거래량 넣은 RSI)…" 칸(mfizone.js) — 화면 글(주석 아닌 줄)에 실제로 나오는 말만: RSI 14 · 고가 · 저가 · 종가 · 거래량 · 거래일 · 가운데 값 · 모든 날 · 겹침 없이 · 95% 윌슨 구간 · 표본 부족 · 지난 기록.
  // 2026-12-31 00:10: 차트 탭 "RSI 가 높았던 날 · 낮았던 날 뒤" 칸(rsizone.js #chartRsz) — "쓰이는 곳" 3곳이 차서 RSI · 주봉 지표 · 지난 기록 3개만 나오던 것에
  //   화면 글(주석 아닌 줄)에 실제로 나오는 말만 보탬: 종가 · 거래일 · 가운데 값 · 모든 날(견줄 기준) · 겹침 없이 / 서로 겹치지 않는 날 · 95% 윌슨 구간 · 표본 부족 · 분할 조정 · 배당 미반영.
  "chart:RSI 가 높았던 날 · 낮았던 날 뒤": ["종가", "거래일", "가운데 값 (중앙값)", "기준선 · 모든 날", "겹치지 않는 표본", "95% 구간", "표본 부족", "분할 조정", "배당 미반영"],
  // 2026-12-31 00:31: 말이 1개뿐이던 차트 탭 칸 다섯(divview.js #chartDvw · sqzview.js #chartSqz · stopzone.js #chartStz · avgfrom.js #chartAvf · gap.js #chartGap)에
  //   각 파일 화면 글(주석 아닌 줄)에 실제로 나오는 말만 보탬(grep 으로 하나씩 확인. 원래 있던 다이버전스 · 볼린저 밴드 · 지지선 · 저항선 · 앵커드 VWAP · 갭 · 갭 메움은 glossary.js 가는 곳으로 그대로 나옴).
  "chart:가격과 RSI 가 엇갈린 뒤(다이버전스)": ["RSI", "종가", "시가 · 고가 · 저가", "거래일", "가운데 값 (중앙값)", "기준선 · 모든 날", "겹치지 않는 표본", "95% 구간", "표본 부족", "%p (퍼센트포인트)", "분할 조정", "배당 미반영", "지난 기록"],
  "chart:잠잠했던 뒤, 크게 움직였나": ["표준편차 · 2배 밖", "종가", "거래일", "가운데 값 (중앙값)", "기준선 · 모든 날", "겹치지 않는 표본", "95% 구간", "표본 부족", "%p (퍼센트포인트)", "분할 조정", "배당 미반영", "지난 기록"],
  "chart:여러 번 멈췄던 가격대": ["종가", "시가 · 고가 · 저가", "ATR", "거래일", "가운데 값 (중앙값)", "기준선 · 모든 날", "겹치지 않는 표본", "95% 구간", "표본 부족", "%p (퍼센트포인트)", "분할 조정", "배당 미반영"],
  "chart:그날부터 거래된 평균 가격": ["VWAP", "종가", "시가 · 고가 · 저가", "거래량 · 거래대금", "ATR", "거래일", "가운데 값 (중앙값)", "기준선 · 모든 날", "겹치지 않는 표본", "95% 구간", "표본 부족", "%p (퍼센트포인트)", "분할 조정", "배당 미반영", "지난 기록"],
  "chart:밤사이 갭 · 갭 메움": ["정규장 · 프리장 · 애프터장", "종가", "시가 · 고가 · 저가", "거래일", "가운데 값 (중앙값)", "겹치지 않는 표본", "95% 구간", "표본 부족", "분할 조정", "배당 미반영", "지난 기록"],
  // 2026-12-31 00:50: 말이 1개뿐이던 차트 탭 칸 다섯 더(streak.js #chartStk · dropfrom.js #chartDfp · earnmove.js #chartEm · weekret.js #chartWky · ytdview.js #chartYtd)에
  //   각 파일 화면 글(주석 아닌 줄)에 실제로 나오는 말만 보탬(grep 으로 하나씩 확인). 원래 있던 말은 glossary.js 가는 곳으로 그대로. "월별 수익률"(#chartMon)은 제목이 details > summary 라(.cfhead 없음) "?" 가 달리지 않아 넣지 않음.
  "chart:올해 들어 · 분기별로 보면": ["종가", "시가 · 고가 · 저가", "거래일", "낙폭 · 최대 낙폭 (MDD)", "레버리지 ETF", "일봉 · 주봉 (캔들)", "분할 조정", "배당 미반영", "지난 기록"],
  "chart:연속 오른 날 · 내린 날": ["종가", "정규장 · 프리장 · 애프터장", "거래일", "일봉 · 주봉 (캔들)", "표본 부족", "분할 조정", "배당 미반영", "지난 기록"],
  "chart:고점에서 떨어진 뒤": ["종가", "거래일", "가운데 값 (중앙값)", "일봉 · 주봉 (캔들)", "표본 부족", "분할 조정", "배당 미반영", "지난 기록"],
  "chart:실적 발표 때 움직임": ["종가", "시가 · 고가 · 저가", "정규장 · 프리장 · 애프터장", "거래일", "가운데 값 (중앙값)", "일봉 · 주봉 (캔들)", "표본 부족", "분할 조정", "배당 미반영", "지난 기록"],
  "chart:한 주 단위로 보면": ["종가", "거래일", "가운데 값 (중앙값)", "휴장 · 조기 폐장", "일봉 · 주봉 (캔들)", "분할 조정", "배당 미반영", "지난 기록"],
  // 2026-12-31 01:10: 말이 1개뿐이던 차트 탭 칸 다섯 더(krwview.js #chartKrw · dcaview.js #chartDca · bestdays.js #chartBst · relline.js #chartRsl · volroll.js #chartVrl) + "나스닥이 내린 날"(updown.js #chartUd, 아래 줄)에
  //   각 파일 화면 글(주석 아닌 줄)에 실제로 나오는 말만 보탬(grep 으로 하나씩 확인). "가운데"가 "~ 가운데(중에서)" 뜻으로만 쓰인 bestdays · relline 에는 가운데 값을 넣지 않음.
  "chart:원화로 보면": ["종가", "실시간 · 15분 지연", "호가 · 참고 호가", "등락률", "거래일", "%p (퍼센트포인트)", "낙폭 · 최대 낙폭 (MDD)", "일봉 · 주봉 (캔들)", "분할 조정", "배당 미반영", "지난 기록"],
  "chart:매달 나눠 샀다면": ["종가", "평균 단가 (평단)", "환율 · 환차익", "등락률", "거래일", "%p (퍼센트포인트)", "일봉 · 주봉 (캔들)", "분할 조정", "배당 미반영", "지난 기록"],
  "chart:크게 오른 날을 놓쳤다면": ["종가", "거래일", "%p (퍼센트포인트)", "일봉 · 주봉 (캔들)", "분할 조정", "배당 미반영", "지난 기록"],
  "chart:다른 종목과 나란히 놓으면": ["종가", "등락률", "거래일", "%p (퍼센트포인트)", "ETF", "레버리지 ETF", "일봉 · 주봉 (캔들)", "분할 조정", "배당 미반영", "지난 기록"],
  "chart:요즘 흔들림, 예전과 견주면": ["표준편차 · 2배 밖", "종가", "거래일", "가운데 값 (중앙값)", "%p (퍼센트포인트)", "레버리지 ETF", "일봉 · 주봉 (캔들)", "분할 조정", "배당 미반영", "지난 기록"],
  // 2026-12-31 01:31: 말이 2개뿐이던 차트 탭 칸 넷 더(avgcalc.js #chartAvc · mav.js #chartMav · levview.js #chartLev · betaroll.js #chartBtr) + "사고팔 때 드는 비용"(tradecost.js) · "볼린저 밴드 밖"(bandzone.js) 두 줄 늘림 —
  //   각 파일 화면 글(주석 아닌 줄)에 실제로 나오는 말만(grep 으로 하나씩 확인). "세금은 넣지 않았다"뿐인 곳엔 양도소득세를, "상관없이"뿐인 bandzone 엔 상관계수를 넣지 않음.
  "chart:평균 단가 계산기": ["종가", "정규장 · 프리장 · 애프터장", "환율 · 환차익", "평가 손익 · 확정 손익", "거래일", "일봉 · 주봉 (캔들)", "표준편차 · 2배 밖", "상관계수", "표본 부족", "분할 조정", "배당 미반영", "지난 기록"],
  "chart:이동평균선과의 거리": ["종가", "거래일", "일봉 · 주봉 (캔들)", "가운데 값 (중앙값)", "기준선 · 모든 날", "겹치지 않는 표본", "95% 구간", "표본 부족", "분할 조정", "배당 미반영", "지난 기록"],
  "chart:레버리지, 오래 들면": ["종가", "거래일", "%p (퍼센트포인트)", "일봉 · 주봉 (캔들)", "분할 조정", "배당 미반영", "지난 기록"],
  "chart:QQQ 와 함께 움직인 정도, 예전과 견주면": ["종가", "거래일", "ETF", "레버리지 ETF", "가운데 값 (중앙값)", "일봉 · 주봉 (캔들)", "표본 부족", "분할 조정", "배당 미반영", "지난 기록"],
  "chart:MFI(거래량 넣은 RSI)가 높았던 날 · 낮았던 날 뒤": ["RSI", "종가", "시가 · 고가 · 저가", "거래량 · 거래대금", "거래일", "가운데 값 (중앙값)", "기준선 · 모든 날", "겹치지 않는 표본", "95% 구간", "표본 부족", "지난 기록"],
  // 2026-12-30 00:10: 관심종목 탭 카드 셋 — holdsum.js · holdrisk.js · watchsum.js 화면 글(주석 아닌 줄)에 실제로 나오는 말만(grep 으로 하나씩 확인).
  // 내 보유 한눈에: 정규장 종가 · 시간외 움직임 · 15분 늦은 체결가 · 실시간 참고 호가 · 환율(환차손익 빠짐) · 평균 단가 · 손익
  "watch:내 보유 한눈에": ["종가", "정규장 · 프리장 · 애프터장", "실시간 · 15분 지연", "환율 · 환차익", "평균 단가 (평단)"],
  // 1년에 대 보면: 종가 · 등락률 · 거래일 · 일봉 · 분할 조정 · 배당·환율 미반영 · 하루 흔들림(표준편차) · 최대 낙폭 · 함께 움직인 정도(corr) · 나쁜 쪽 10% 선 · 가운데 · 표본 부족 · 겹치지 않는 기간 · %p · 지난 기록
  "watch:내 보유를 지난 1년에 대 보면": ["종가", "등락률", "거래일", "일봉 · 주봉 (캔들)", "분할 조정", "배당 미반영", "환율 · 환차익", "표준편차 · 2배 밖", "낙폭 · 최대 낙폭 (MDD)", "상관계수", "분위수 (아래 5% · 위 25%)", "가운데 값 (중앙값)", "표본 부족", "겹치지 않는 표본", "%p (퍼센트포인트)", "지난 기록"],
  // 모아보기: 정규장 종가 · 시간외 · 15분 늦은 체결가 · 실시간 참고 호가 · 등락률 · 거래일 일봉 · 분할 조정 · 배당락 · 실적 · 표본이 적어
  "watch:관심종목 모아보기": ["종가", "정규장 · 프리장 · 애프터장", "실시간 · 15분 지연", "등락률", "거래일", "일봉 · 주봉 (캔들)", "분할 조정", "배당락일 · 지급일", "표본 부족"],
  // 2026-12-30 00:31: 말이 0개라 "?" 가 없던 관심종목 카드 일곱 — hearn.js · hecon.js · holdsell.js · holdcal.js · buybench.js · settleday.js · holdmix.js 화면 글(주석 아닌 줄)에 실제로 나오는 말만(grep 으로 하나씩 확인).
  //   뺀 것: "연속"(오름 · 내림 번 수일 뿐) · "시장 국면"(흔들림 = 하루 금액 표준편차 뜻) · "기준선 · 모든 날"(손익 달력은 "모든 날을 더하면" 뜻) · "실적 서프라이즈"(다음 실적 카드는 날짜 · 발표 직후 하루 크기만).
  // 다음 실적: 발표 직후 하루 크기의 가운데 값 · 보유 ETF 속 회사 · 원화 환율 · 확정 일봉(분할 조정, 배당 미반영)
  "watch:내 보유의 다음 실적": ["종가", "일봉 · 주봉 (캔들)", "분할 조정", "배당 미반영", "환율 · 환차익", "가운데 값 (중앙값)", "ETF"],
  // 경제 발표 날: 물가(CPI) · 고용 · 연준(FOMC) · 물가(PCE)(ecomove.js ECM_KINDS 이름이 화면에 나옴) · 전 거래일 종가 → 발표 날 종가 · 가운데 값 · 표본 부족
  "watch:경제 발표 날, 내 보유": ["CPI · PCE (물가)", "고용 보고서", "FOMC", "종가", "거래일", "일봉 · 주봉 (캔들)", "분할 조정", "배당 미반영", "환율 · 환차익", "가운데 값 (중앙값)", "표본 부족", "지난 기록"],
  // 몇 주 팔까 · 일부만 판다면 · 팔고 나면 흔들림은: 평단 · 확정되는 손익 · 흔들림(하루 금액 변화의 표준편차) · 하루 등락 상관계수 · 확정 종가까지의 지난 기록
  "watch:받고 싶은 돈으로 몇 주 팔까": ["평균 단가 (평단)", "평가 손익 · 확정 손익", "표준편차 · 2배 밖", "상관계수", "종가", "거래일", "일봉 · 주봉 (캔들)", "분할 조정", "환율 · 환차익", "지난 기록"],
  // 손익 달력: 휴장 · 배당락일 표시 · 산 가격이 그날 저가~고가 밖 · 평소 하루 등락 크기(가운데 값)
  "watch:내 보유 손익 달력": ["종가", "시가 · 고가 · 저가", "거래일", "휴장 · 조기 폐장", "배당락일 · 지급일", "가운데 값 (중앙값)", "일봉 · 주봉 (캔들)", "분할 조정", "환율 · 환차익", "지난 기록"],
  // 같은 돈으로 다른 종목을 샀다면: 최대 낙폭 · %p · 레버리지 ETF 흔들림 안내 · 저가~고가 밖 알림 · 평균 단가
  "watch:같은 돈으로 다른 종목을 샀다면": ["종가", "시가 · 고가 · 저가", "거래일", "낙폭 · 최대 낙폭 (MDD)", "%p (퍼센트포인트)", "ETF", "레버리지 ETF", "평균 단가 (평단)", "일봉 · 주봉 (캔들)", "분할 조정", "환율 · 환차익", "지난 기록"],
  // 마지막 매도일: 한국시간 정규장 · 남은 거래일 · 미국 휴장일 · 조기 폐장 · 몇 년 세금에 들어가는지
  "watch:올해 세금에 들어가는 마지막 매도일": ["정규장 · 프리장 · 애프터장", "거래일", "휴장 · 조기 폐장", "양도소득세"],
  // 속을 열어 보면: ETF 구성 자료 · 산업 분류(반도체 테마와 같은 산업)
  "watch:내 보유, 속을 열어 보면": ["ETF", "섹터 · 산업 · 테마", "레버리지 ETF"],
  // 2026-12-30 00:50: 말이 1~2개뿐이던 관심종목 카드 일곱 — 각 js 화면 글(주석 아닌 줄)에 실제로 나오는 말만 보탬(grep 으로 하나씩 확인). 뺀 것: "상관없이" · "그 가운데" 처럼 낱말만 같은 것, 주석에만 있는 말.
  // 바뀐다면(holdwhat.js): Alpaca 일봉 종가 · 배당 미반영 · 252거래일 · 환율 · 베타 · 상관 · 레버리지 ETF · 평균 단가로 본 손익
  "watch:주가와 환율이 바뀐다면": ["종가", "거래일", "일봉 · 주봉 (캔들)", "배당 미반영", "환율 · 환차익", "상관계수", "ETF", "레버리지 ETF", "평균 단가 (평단)"],
  // 배당(holddiv.js): 배당락일 전 거래일 · 1년 안에 주식 분할 · 일봉이 짧아 · 원화 환율
  "watch:내 보유로 받는 배당": ["거래일", "분할 조정", "일봉 · 주봉 (캔들)", "환율 · 환차익"],
  // 세금(holdtax.js): 살 때 평균 환율 · 평단 · 올해 확정 손익
  "watch:지금 모두 판다면 세금은": ["환율 · 환차익", "평균 단가 (평단)", "평가 손익 · 확정 손익"],
  // 산 기록(buylog.js): 종가 · 그 뒤의 주식 분할을 반영 · 살 때 환율 · 환율 몫
  "watch:산 기록 · 평균 단가": ["종가", "분할 조정", "환율 · 환차익"],
  // 판 기록(selllog.js): 종가 · 거래일 · 분할 반영 · 살 때·판 날 환율 · 나스닥 100 ETF · 레버리지 ETF · 산 평균 단가
  "watch:판 기록 · 확정 손익": ["종가", "거래일", "분할 조정", "환율 · 환차익", "ETF", "레버리지 ETF", "평균 단가 (평단)"],
  // 모두 합치면(symsum.js): 종가 · 살 때와 팔 때 환율 · 평균 단가 · 지난 기록의 셈
  "watch:판 것과 남은 것, 모두 합치면": ["종가", "환율 · 환차익", "평균 단가 (평단)", "지난 기록"],
  // 목표 비중(holdgoal.js): 확정 종가 · 하루 등락률의 표준편차 · N거래일 · 분할 조정 · 배당·환율 미반영 · 일봉 · %p · 지난 기록 · 양도소득세
  "watch:내가 정한 비중에 맞추려면": ["종가", "등락률", "거래일", "일봉 · 주봉 (캔들)", "분할 조정", "배당 미반영", "환율 · 환차익", "표준편차 · 2배 밖", "%p (퍼센트포인트)", "지난 기록", "양도소득세"],
  // 2026-12-29 22:10: "크게 오른 날 · 내린 날 뒤" 칸(bigmove.js #chartBmv) · 비교 탭 견주기 표(bigcmp.js cmpBmvBox) — 전에는 "?" 가 없었음(쓰이는 곳에 잡힌 말 0개).
  // 두 파일 화면 글(주석 아닌 줄)에 실제로 나오는 말만: 종가 · 등락률 · 평소 흔들림(표준편차의 2배) · 가운데 값 · 95%(윌슨) · 겹침 없이 · 모든 날 · 표본 부족 · 거래일 · 주봉(끝난 주) · 지난 기록 · 분할 조정 · 배당 미반영 · ETF(bigmove.js 만)
  "chart:크게 오른 날 · 내린 날 뒤": ["종가", "등락률", "표준편차 · 2배 밖", "가운데 값 (중앙값)", "95% 구간", "겹치지 않는 표본", "기준선 · 모든 날", "표본 부족", "거래일", "일봉 · 주봉 (캔들)", "지난 기록", "분할 조정", "배당 미반영", "ETF"],
  "compare:크게 오른 날 · 내린 날 견주기": ["종가", "등락률", "표준편차 · 2배 밖", "가운데 값 (중앙값)", "95% 구간", "겹치지 않는 표본", "기준선 · 모든 날", "표본 부족", "거래일", "일봉 · 주봉 (캔들)", "지난 기록", "분할 조정", "배당 미반영"],
  // 2026-12-29 21:52: "다음 날" 칸 · 표 — 새 말 셋(자기상관 · 분산비 · 시장 국면)은 "쓰이는 곳"으로 잡히고, nextday.js · nxdcmp.js 화면 글(주석 아닌 줄)에 실제로 나오는 말을 보탠다
  "chart:오른 날 · 내린 날 다음 날": ["종가", "등락률", "95% 구간", "기준선 · 모든 날", "이동평균선", "변동성", "가운데 값 (중앙값)", "표준편차 · 2배 밖", "표본 부족", "거래일", "지난 기록", "분할 조정", "배당 미반영", "ETF"],
  "compare:다음 날 이어짐 · 되돌림 견주기": ["종가", "등락률", "95% 구간", "기준선 · 모든 날", "이동평균선", "변동성", "가운데 값 (중앙값)", "표준편차 · 2배 밖", "표본 부족", "거래일", "지난 기록", "분할 조정", "배당 미반영", "ETF"],
  "chart:거래량은 어느 쪽에 실렸나": ["거래량 · 거래대금", "종가", "등락률"],
  "chart:고점에서 떨어지면 팔았다면": ["종가", "낙폭 · 최대 낙폭 (MDD)", "가운데 값 (중앙값)"],
  "compare:고점에서 떨어지면 팔았다면 견주기": ["종가", "낙폭 · 최대 낙폭 (MDD)", "가운데 값 (중앙값)", "표본 부족"],
  "chart:다음 종가가 얼마면 지표가 바뀌나": ["종가", "RSI", "MACD", "볼린저 밴드", "이동평균선"],
  "compare:다음 종가가 얼마면 지표가 바뀌나 견주기": ["종가", "RSI", "MACD", "볼린저 밴드", "이동평균선"],
  "chart:사고팔 때 드는 비용": ["환율 · 환차익", "가운데 값 (중앙값)", "거래일", "일봉 · 주봉 (캔들)", "분할 조정", "배당 미반영"],
  "chart:날마다 등락 달력": ["등락률", "가운데 값 (중앙값)", "거래량 · 거래대금"],
  "compare:날마다 등락 견주기": ["등락률", "가운데 값 (중앙값)", "거래량 · 거래대금"],
  "chart:수익과 흔들림을 함께 보면": ["변동성", "낙폭 · 최대 낙폭 (MDD)"],
  "compare:수익과 흔들림 견주기": ["변동성", "낙폭 · 최대 낙폭 (MDD)"],
  "compare:낙폭·변동성 견주기": ["변동성"],
  "chart:볼린저 밴드 밖에서 끝난 날 뒤": ["표준편차 · 2배 밖", "종가", "거래일", "일봉 · 주봉 (캔들)", "가운데 값 (중앙값)", "기준선 · 모든 날", "겹치지 않는 표본", "95% 구간", "표본 부족", "분할 조정", "배당 미반영", "지난 기록"],
  "chart:신호 모아보기": ["RSI", "이동평균선", "매물대", "위험중립 확률", "FOMC"],
  "chart:오를 가능성": ["RSI", "이동평균선"],
  "chart:오늘 움직임, 평소와 견주면": ["등락률", "가운데 값 (중앙값)"],
  "chart:날짜 골라 보기": ["등락률", "낙폭 · 최대 낙폭 (MDD)", "환율 · 환차익"],
  "chart:나스닥이 내린 날 · 오른 날": ["표본 부족", "종가", "등락률", "거래일", "ETF", "95% 구간", "%p (퍼센트포인트)", "일봉 · 주봉 (캔들)", "분할 조정", "배당 미반영"],   // 2026-12-31 01:10: updown.js paintChartUd 화면 글(주석 아닌 줄)에 나오는 말 보탬
  "chart:들고 있었다면": ["가운데 값 (중앙값)", "겹치지 않는 표본", "95% 구간"],
  "chart:위·아래, 어디에 먼저 닿았나": ["겹치지 않는 표본", "95% 구간"],
  "chart:요일별 하루 등락": ["95% 구간", "표본 부족"],
  "chart:월말 · 만기 주 · 휴장 앞뒤": ["만기 주 · 분기 만기", "95% 구간", "표본 부족"],
  // 2026-12-27 17:10: ADX 칸 — "쓰이는 곳"으로는 "ADX · DMI" 하나만 잡혀, 칸에 실제로 나오는 말(고가·저가로 셈, 주봉 ADX, 모든 날과 견줌, 가운데 값, 겹침 없는 표본, 윌슨 95% 구간, 표본 부족)을 보탠다
  "chart:추세가 강했던 날 · 약했던 날 뒤 (ADX)": ["시가 · 고가 · 저가", "주봉 지표", "기준선 · 모든 날", "가운데 값 (중앙값)", "겹치지 않는 표본", "95% 구간", "표본 부족"],
  // 2026-12-27 18:31: 비교 탭 "ADX 추세 세기" 표 — "쓰이는 곳"에 이 표가 없어 "?" 가 안 달렸다. 표에 실제로 나오는 말(ADX · +DI · −DI, 주봉 ADX, 고가·저가로 셈, 종가)을 단다
  "compare:ADX 추세 세기 견주기": ["ADX · DMI", "주봉 지표", "시가 · 고가 · 저가", "종가"],
  // 2026-12-28 01:31: 캔들 모양 칸 · 표 — "쓰이는 곳"으로는 새 말 "캔들 모양 (도지 · 망치 · 장악형)" 하나만 잡혀, 화면 글(candle.js · cmpcdl.js 주석 아닌 줄)에 실제로 나오는 말을 보탠다
  // ("시가 · 고가 · 저가 · 종가" · "모든 날" · "가운데" · "겹침 없이" · "95% (윌슨)" · "표본 부족" · "분할 조정, 배당 미반영" · "N거래일 뒤" · "지난 기록", 봉 · 몸통 · 꼬리 → 일봉 · 주봉 (캔들))
  "chart:캔들 모양이 이랬던 날 뒤": ["일봉 · 주봉 (캔들)", "시가 · 고가 · 저가", "기준선 · 모든 날", "가운데 값 (중앙값)", "겹치지 않는 표본", "95% 구간", "표본 부족", "거래일", "분할 조정", "배당 미반영", "지난 기록"],
  "compare:캔들 모양 견주기": ["일봉 · 주봉 (캔들)", "시가 · 고가 · 저가", "기준선 · 모든 날", "가운데 값 (중앙값)", "겹치지 않는 표본", "95% 구간", "표본 부족", "거래일", "분할 조정", "배당 미반영", "지난 기록"],
  "compare:섞어 담았다면": ["매수 후 보유 (들고 있었다면)", "낙폭 · 최대 낙폭 (MDD)", "변동성"],
  "compare:등락률 그래프": ["등락률"],
  "compare:24시간 등락": ["정규장 · 프리장 · 애프터장", "실시간 · 15분 지연"],
  // 2026-12-27 22:10: 시장 탐색 칸 4개 — 칸 파일의 화면 글(주석 아닌 줄)에 그 말이 있는 것만(breadth.js "50일 평균선" · "종가 기준", secturn.js "시총 가중" · "가운데 값" · "등락률" · "%p" 등)
  "explore:시장 폭": ["이동평균선", "종가"],
  "explore:섹터 · 테마별 폭": ["시장 폭", "섹터 · 산업 · 테마", "이동평균선", "%p (퍼센트포인트)", "종가"],
  "explore:섹터 흐름": ["섹터 · 산업 · 테마", "등락률", "시가총액", "가운데 값 (중앙값)", "%p (퍼센트포인트)", "종가"],
  "explore:시장 지도": ["가운데 값 (중앙값)", "종가"],
  // 2026-12-27 22:31: 섹터별 · 테마별 · ETF 종류별 보기 — sectors.js · etfkind.js 화면 글에 있는 말만("'가운데'는 … 가운데 값", "분할 조정, 배당(분배금) 미반영", "%p", "종가 기준")
  "explore:섹터 비교": ["가운데 값 (중앙값)", "등락률", "종가", "분할 조정", "배당 미반영"],
  "explore:테마별 비교": ["시가총액", "가운데 값 (중앙값)", "%p (퍼센트포인트)", "등락률", "종가", "분할 조정", "배당 미반영"],
  "explore:ETF 종류별 비교": ["가운데 값 (중앙값)", "%p (퍼센트포인트)", "등락률", "종가", "분할 조정", "배당수익률 · 분배금"],
  // 2026-12-27 22:50: 종목 목록 보기 — explore.js · xstat.js · xfresh.js 화면 글에 있는 말만("5거래일 등락률", "거래대금", "섹터 · 산업", "가운데 값", "%p", "분할 조정 · 배당 미반영", ETF 줄). 시가총액 · 총보수는 "쓰이는 곳"으로 이미 잡힘
  "explore:종목 찾기": ["섹터 · 산업 · 테마", "ETF", "종가", "등락률", "거래량 · 거래대금", "가운데 값 (중앙값)", "%p (퍼센트포인트)", "분할 조정", "배당 미반영"],
  // 2026-12-27 23:10: 등락 흐름 칸(explore.js paintFlowBar · EXPLORE_FLOWS 의 화면 글 "종가 기준" · "5거래일 · 21거래일 등락률") · 저장한 조건 칸(xsaved.js 화면 글 "시가총액 큰 순" · 섹터 · 산업 · 테마 · "거래대금 …" · "거래량 …" · "ETF 만")
  "explore:등락 흐름으로 종목 거르기": ["등락률", "종가", "거래일"],
  "explore:저장한 조건으로 종목 거르기": ["섹터 · 산업 · 테마", "시가총액", "거래량 · 거래대금", "ETF"],
  // 2026-12-27 23:33: 내보내기 두 칸 — xexport.js(+ 글에 함께 들어가는 xstat.js 줄) · secexport.js 의 화면 글(주석 아닌 줄)에 그 말이 있는 것만
  // (xexport "종가 기준" · "5일·21일은 거래일 기준" · 거래량 · 거래대금 · 시가총액 · 운용자산 · 총보수 · 섹터(또는 산업) · ETF · xstat 가운데 값 / secexport "50일선 · 200일선" · "ad_line = 등락선" · 시장 폭 · "%p" · "분할 조정 · 배당 미반영")
  "explore:찾은 종목 목록 내보내기": ["종가", "등락률", "거래일", "거래량 · 거래대금", "시가총액", "총보수 · 운용자산", "섹터 · 산업 · 테마", "ETF", "가운데 값 (중앙값)"],
  "explore:섹터 · 테마 비교 표 내보내기": ["종가", "거래일", "시가총액", "섹터 · 산업 · 테마", "가운데 값 (중앙값)", "%p (퍼센트포인트)", "이동평균선", "시장 폭", "등락선", "분할 조정", "배당 미반영"],
  // 2026-12-27 23:50: 비교 탭 표 내보내기 17칸 — cmpexport.js 의 그 표 글을 만드는 함수(cxpDd… · cxpMav… 등, 주석 아닌 줄)에 그 말이 있는 것만.
  // 글 모양(text)은 실적 · 주가 배수(fin)를 빼고 모두 cmpExpText 끝에서 "가격 기준: 분할 조정, 배당 미반영. 지난 기록이며 …" 줄을 붙인다 → 그 셋은 GH_CXP_FOOT 로 아래에서 함께 보탠다
  "compare:비교 탭 등락률 표 내보내기": ["종가", "등락률", "거래일", "ETF", "총보수 · 운용자산"],
  "compare:날마다 등락 표 내보내기": ["종가", "등락률", "거래일", "ETF"],
  "compare:낙폭 · 변동성 표 내보내기": ["종가", "낙폭 · 최대 낙폭 (MDD)", "변동성", "표본 부족", "ETF"],
  "compare:월별 수익률 표 내보내기": ["종가", "가운데 값 (중앙값)", "월별 수익률 · 계절성", "ETF"],
  "compare:시장 · 섹터와 견주기 표 내보내기": ["종가", "등락률", "가운데 값 (중앙값)", "베타", "상관계수", "표본 부족", "95% 구간", "%p (퍼센트포인트)", "거래일", "섹터 · 산업 · 테마", "ETF"],
  "compare:상관계수 표 내보내기": ["종가", "상관계수", "95% 구간", "ETF"],
  "compare:수익과 흔들림 표 내보내기": ["종가", "등락률", "가운데 값 (중앙값)", "낙폭 · 최대 낙폭 (MDD)", "울서 지수 (낙폭 깊이 · 길이)", "마틴 비율 (낙폭 깊이 1 만큼에)", "변동성", "표본 부족", "95% 구간", "샤프 비율 방식 · 소르티노 방식", "거래일", "ETF"],
  "compare:실적 · 주가 배수 표 내보내기": ["종가", "매출 · 영업이익 · 순이익", "PER · PSR", "TTM (최근 4분기 합)", "%p (퍼센트포인트)", "분할 조정", "배당 미반영"],
  "compare:평균선 표 내보내기": ["종가", "가운데 값 (중앙값)", "이동평균선", "표본 부족", "거래일", "ETF"],
  "compare:MACD 표 내보내기": ["종가", "이동평균선", "MACD", "신호선 · 골든크로스 · 데드크로스", "주봉 지표", "표본 부족", "거래일", "ETF"],
  // 2026-12-30 23:50: 23:31 에 글 · CSV 에 MFI 14 줄이 생겨(cmpexport.js cxpZonMfcLine · 끝 설명 줄 — 대표 가격 (고가 + 저가 + 종가) × 거래량) MFI · 거래량 · 고가 · 저가 말을 보탬.
  "compare:RSI · 밴드 표 내보내기": ["종가", "가운데 값 (중앙값)", "RSI", "볼린저 밴드", "주봉 지표", "표본 부족", "ETF", "MFI (자금 흐름 지수)", "거래량 · 거래대금", "시가 · 고가 · 저가"],
  // 2026-12-30 23:50: 비교 탭 "RSI · 볼린저 밴드" 칸(zonecmp.js 표 + 그 아래 mfzcmp.js "MFI 14" 작은 표 — 둘 다 #cmpZonBox 안). 말마다 "쓰이는 곳" 3곳이 차서 RSI · 주봉 지표 2개만 나오던 것에
  //   두 파일 화면 글(주석 아닌 줄)에 실제로 나오는 말만 보탬: 볼린저 밴드 · 밴드 폭 · 표준편차의 2배(zonecmp) · 종가 · 가운데 값 · 거래일 · 분할 조정 · 배당 미반영(둘 다) · MFI · 고가 · 저가 · 거래량(mfzcmp).
  "compare:RSI · 볼린저 밴드 견주기": ["볼린저 밴드", "표준편차 · 2배 밖", "MFI (자금 흐름 지수)", "종가", "시가 · 고가 · 저가", "거래량 · 거래대금", "거래일", "가운데 값 (중앙값)", "분할 조정", "배당 미반영"],
  "compare:바뀔 값 표 내보내기": ["종가", "주봉 지표", "표본 부족", "거래일", "ETF"],
  "compare:실적 발표 표 내보내기": ["종가", "등락률", "가운데 값 (중앙값)", "표본 부족", "거래일", "ETF"],
  "compare:그날부터 평균 표 내보내기": ["종가", "거래량 · 거래대금", "앵커드 VWAP", "시가 · 고가 · 저가", "표본 부족", "거래일", "ETF"],
  "compare:함께 내림 표 내보내기": ["종가", "등락률", "가운데 값 (중앙값)", "표본 부족", "거래일", "ETF"],
  "compare:따라 팔기 표 내보내기": ["종가", "가운데 값 (중앙값)", "표본 부족", "거래일", "ETF"],
  // 2026-12-28 01:50: 캔들 표 내보내기(cmpexport.js cxpCdlCsv · cxpCdlLines 주석 아닌 줄에 그 말이 있는 것만 — 캔들 모양 정의 · "모든 날" · 가운데 값 · 윌슨 95% · 겹치지 않는 날 · 표본 부족 · "%p" · 거래일 · 시가 · 고가 · 저가 · 종가 · ETF)
  "compare:캔들 표 내보내기": ["캔들 모양 (도지 · 망치 · 장악형)", "일봉 · 주봉 (캔들)", "시가 · 고가 · 저가", "종가", "기준선 · 모든 날", "가운데 값 (중앙값)", "겹치지 않는 표본", "95% 구간", "표본 부족", "%p (퍼센트포인트)", "거래일", "ETF"],
  "compare:시장 몫 · 종목 몫 표 내보내기": ["종가", "등락률", "가운데 값 (중앙값)", "베타", "시장 몫 · 종목 몫", "표본 부족", "거래일", "ETF"],
  // 2026-12-28 00:10: 관심종목 · 일정 탭 내보내기 6칸 — 각 파일(hcalexport · buyexport · bvsexport · sellexport · sumexport · calexport)의 글을 만드는 줄(주석 아닌 줄)에 그 말이 있는 것만.
  // (hcalexport "확정 종가(분할 조정 …)" · 환율 · "배당락" · 시장 몫 · 종목 몫 · "60거래일로 잰 베타" · "반도체 ETF" · "지난 기록" / buyexport "평균 단가" · 환율 · 종가 / bvsexport "%p" · "레버리지 ETF" · "저장 일봉(분할 조정)" · 평균 단가 · "지난 기록"
  //  / sellexport "확정 손익" · "양도" · "레버리지 ETF" · 환율 / sumexport "지급일" · "배당락" · 평균 단가 · 환율 · "지난 기록" / calexport "지급일" · "휴장" + 글에 그대로 들어가는 data/events.json 일정 이름의 FOMC · CPI · PCE · 고용)
  "watch:손익 달력 내보내기": ["종가", "거래일", "분할 조정", "환율 · 환차익", "배당락일 · 지급일", "시장 몫 · 종목 몫", "베타", "ETF", "지난 기록"],
  "watch:산 기록 내보내기": ["종가", "환율 · 환차익", "평균 단가 (평단)"],
  "watch:같은 돈 비교 내보내기": ["종가", "거래일", "분할 조정", "환율 · 환차익", "평균 단가 (평단)", "%p (퍼센트포인트)", "ETF", "레버리지 ETF", "지난 기록"],
  "watch:판 기록 내보내기": ["종가", "거래일", "환율 · 환차익", "평가 손익 · 확정 손익", "양도소득세", "ETF", "레버리지 ETF"],
  "watch:모두 합친 손익 내보내기": ["환율 · 환차익", "평균 단가 (평단)", "배당락일 · 지급일", "지난 기록"],
  "calendar:일정 내보내기": ["배당락일 · 지급일", "휴장 · 조기 폐장", "FOMC", "CPI · PCE (물가)", "고용 보고서"],
  // 2026-12-28 06:10: 이 종목 요약 복사(symcopy.js 글을 만드는 줄 — 주석 아닌 줄에 그 말이 있는 것만, 나오는 차례대로)
  // 머리("실시간 아님" · "15분 늦은 체결가" · "실시간 참고 호가") · ETF 줄(ETF 종류 · 레버리지 · 총보수) · [기간 등락](등락 · 거래일 · "%p" · 장중 범위 = 고가 · 저가) · [이동평균선 · 지표](20·50·200일선 · RSI · MACD 신호선 · 볼린저 · ATR · 변동성 · 거래량)
  // · [캔들 모양](시가 · 고가 · 저가 · 종가, 다섯 모양, 주봉, 가운데, 겹침 없는, 95% 구간, 표본 부족, 모든 끝난 주, "지난 기록") · [실적](매출 · 순이익 · EPS · "최근 4분기 합") · [다음 일정](배당락 · FOMC)
  // · [옵션 시장](sycOpt: 만기 · 콜옵션 · 기준가 · 위험중립 확률 · IV · 스큐 · 호가 범위 · RV) · 끝 줄("분할 조정, 배당 미반영 · 지표는 정규장 종가로 셈")
  "chart:이 종목 요약 복사": ["종가", "실시간 · 15분 지연", "ETF", "레버리지 ETF", "총보수 · 운용자산", "등락률", "거래일", "%p (퍼센트포인트)", "시가 · 고가 · 저가",
    "이동평균선", "RSI", "MACD", "신호선 · 골든크로스 · 데드크로스", "볼린저 밴드", "ATR", "변동성", "거래량 · 거래대금",
    "캔들 모양 (도지 · 망치 · 장악형)", "일봉 · 주봉 (캔들)", "가운데 값 (중앙값)", "겹치지 않는 표본", "95% 구간", "표본 부족", "기준선 · 모든 날", "지난 기록",
    "자기상관 (이어짐 · 되돌림)", "분산비 (5거래일)", "시장 국면 (200일선 · 흔들림)",   // 2026-12-29 23:11: [오른 날 · 내린 날 다음 날] 칸(sycNxd)
    "끝 5% 평균 (기대 손실)",   // 2026-12-30 07:31: [등락 분포] 칸의 끝 5% 평균 줄(sycRtdTail "끝 5% 평균(기대 손실)")
    "낙폭 · 최대 낙폭 (MDD)", "울서 지수 (낙폭 깊이 · 길이)", "마틴 비율 (낙폭 깊이 1 만큼에)",   // 2026-12-30 09:31: [수익과 흔들림(지난 기록)] 칸(sycRkr — 최대 낙폭 · 울서 지수 · 고점 아래 머문 날)
    "분위수 (아래 5% · 위 25%)", "표준편차 · 2배 밖", "정규분포 (종 모양)", "치우침 · 꼬리 두께 (왜도 · 첨도)",   // 2026-12-30 05:51: [등락 분포(지난 기록)] 칸(sycRtd — 절반 · 열에 아홉 · 아래 1% · 표준편차 2배 · 종 모양(정규분포) · 치우침(왜도) · 꼬리 두께(초과 첨도))
    "매출 · 영업이익 · 순이익", "EPS (주당순이익)", "TTM (최근 4분기 합)", "배당락일 · 지급일", "FOMC",
    "옵션 · 콜 · 풋", "행사가 · 만기", "위험중립 확률", "내재변동성 (IV)", "스큐", "호가 · 참고 호가", "실현변동성 (RV)",
    "분할 조정", "배당 미반영", "정규장 · 프리장 · 애프터장"],
  // 2026-12-29 23:50: 관심종목 한 번에 요약(watchcopy.js 글을 만드는 줄 — 주석 아닌 줄에 그 말이 있는 것만, 나오는 차례대로)
  // 머리("확정 종가 · 실시간 아님" · "15분 늦은 체결가" · "실시간 참고 호가") · 등락("5거래일 · 1개월 · 3개월 · 1년", "분할 조정, 배당 미반영") · 1년 범위("장중 최저가 0% ~ 최고가 100%")
  // · "20/50/200일선" · "RSI 14" · "MACD 는 신호선" · "거래량은 앞 20거래일 평균의" · 크게 오른 날(wacBig "표준편차") · 다음 날(wacNxd "자기상관" · "모든 날" · "표본 부족" · "지난 기록")
  // · ETF 종류(레버리지 · 인버스 ETF) · 총보수 · 테마 ETF 차이("%p") · 다음 일정("배당락" · "FOMC")
  "watch:관심종목 한 번에 요약": ["종가", "실시간 · 15분 지연", "등락률", "거래일", "분할 조정", "배당 미반영", "시가 · 고가 · 저가", "이동평균선", "RSI", "MACD",
    "신호선 · 골든크로스 · 데드크로스", "거래량 · 거래대금", "표준편차 · 2배 밖", "자기상관 (이어짐 · 되돌림)", "기준선 · 모든 날", "표본 부족", "지난 기록",
    "분위수 (아래 5% · 위 25%)", "정규분포 (종 모양)", "치우침 · 꼬리 두께 (왜도 · 첨도)", "끝 5% 평균 (기대 손실)", "낙폭 · 최대 낙폭 (MDD)", "울서 지수 (낙폭 깊이 · 길이)", "마틴 비율 (낙폭 깊이 1 만큼에)", "MFI (자금 흐름 지수)",   // 2026-12-30 22:50: MFI 한 마디(watchcopy.js wacMfz) · 2026-12-30 11:31: 마틴 비율 한 마디(watchcopy.js wacRkrMartinTxt) · 2026-12-30 09:50: 낙폭 한 마디(watchcopy.js wacRkr) · 2026-12-30 07:50: 끝 5% 평균(watchcopy.js wacRtdTailPart) · 2026-12-30 05:51: 등락 분포 한 마디(wacRtd — 열에 아홉 · 아래에서 n% 자리 · 종 모양 · 치우침(왜도) · 꼬리 두께(초과 첨도))
    "ETF", "레버리지 ETF", "총보수 · 운용자산", "%p (퍼센트포인트)", "배당락일 · 지급일", "FOMC"],
  // 관심종목 탭 "목록 내보내기"(watch.js watchExportText · wxNote): 표 칸 close · change_pct_1d · sector · type(ETF) · etf_kind(레버리지 안내) · expense_ratio_pct, 안내 글 "종가 기준(분할 조정·배당 미조정)" · "실시간 아님"
  "watch:목록 내보내기": ["종가", "등락률", "분할 조정", "배당 미반영", "실시간 · 15분 지연", "섹터 · 산업 · 테마", "ETF", "레버리지 ETF", "총보수 · 운용자산"]
};
// 비교 탭 내보내기 칸 이름(QF_LIST 의 x: 뒤) → cmpexport.js 가 만드는 칸 id 앞글자. 글 끝 공통 줄의 말(GH_CXP_FOOT)은 fin 을 뺀 칸에 보탠다
const GH_CXP = { cmpexport: "cxpRet", dayexport: "cxpDay", ddexport: "cxpDd", monexport: "cxpMon", relexport: "cxpRel", correxport: "cxpCorr", rkrexport: "cxpRkr", finexport: "cxpFin",
  mavexport: "cxpMav", mcxexport: "cxpMcx", zonexport: "cxpZon", flpexport: "cxpFlp", emvexport: "cxpEmv", avxexport: "cxpAvx", tgdexport: "cxpTgd", trlexport: "cxpTrl", mvpexport: "cxpMvp", cdlexport: "cxpCdl" };
const GH_CXP_FOOT = ["분할 조정", "배당 미반영", "지난 기록"];
Object.keys(GH_MORE).forEach(id => { if (id.startsWith("compare:") && id.endsWith(" 내보내기") && id !== "compare:실적 · 주가 배수 표 내보내기") GH_CXP_FOOT.forEach(n => { if (!GH_MORE[id].includes(n)) GH_MORE[id].push(n); }); });
// "x:" 칸 중 제목 줄이 늘 같은 모양인 것만 — 칸 이름(QF_LIST 의 x: 뒤) → 제목 줄 선택자
const GH_X = { breadth: "#brdBox > .brdt", secbreadth: "#sbwBox > .sbwt", secturn: "#sctBox > .sctt", mktmap: "#mktMap > .mkmtop",
  // 제목 줄이 없는 세 보기는 맨 위 안내 줄(.xsort) — dress 가 그 안 첫 span 끝에 붙인다
  sector: "#xSecView > .xsort", theme: "#tSortRow", etfkind: "#ekSortRow",
  // 종목 목록 보기: 목록 위 안내 줄(첫 span = #xCount "찾은 종목 N개"). 정렬 칸은 xfold.js 가 휴대폰에서 옮기지만 #xCount 는 제자리
  list: "#xListView > .xsort",
  // 등락 흐름: 제목 p(한 줄)라 띄우지 않고 글 끝에 붙인다(GH_TAIL). 저장한 조건: 머리 줄(flex)의 "지우기"(.wbtn) 바로 왼쪽 — 시장 지도와 같은 자리 고르기
  flow: "#xFlowHead", saved: "#xsvBox > .xsvh",
  // 내보내기 두 칸: 펼친 칸의 단추 줄(복사 · 알림 글). 단추(.wbtn = "복사") 바로 오른쪽에 붙인다(GH_AFTER)
  export: "#xexPanel > .xexa", secexport: "#sexPanel > .sexa",
  // 차트 탭 "이 종목 요약 복사"(symcopy.js): 펼친 칸의 단추 줄(.cxpa = 복사 · 알림 글) — "복사" 바로 오른쪽(GH_AFTER)
  symcopy: "#sycPanel > .cxpa",
  // 2026-12-29 23:50: 관심종목 탭 "관심종목 한 번에 요약"(watchcopy.js): 펼친 칸의 단추 줄(.cxpa = 복사 · 알림 글, 한 번만 만듦) — "복사" 바로 오른쪽(GH_AFTER)
  watchcopy: "#wacPanel > .cxpa" };
// 제목이 p 여도 오른쪽으로 띄우지 않고 글 끝에 붙일 자리(띄우면 아래 단추 줄이 밀린다)
const GH_TAIL = ["#xFlowHead"];
// 단추(.wbtn) 왼쪽이 아니라 바로 오른쪽에 붙일 자리 — 내보내기 칸의 "복사" 단추 줄(왼쪽부터 복사 · "?" · 알림 글)
const GH_AFTER = ["#xexPanel > .xexa", "#sexPanel > .sexa", "#sycPanel > .cxpa", "#wacPanel > .cxpa"];
// 비교 탭 내보내기 칸: 단추 줄(.cxpa = 복사 · 알림 글) — 시장 탐색 내보내기와 같이 "복사" 바로 오른쪽
Object.keys(GH_CXP).forEach(k => { const sel = "#" + GH_CXP[k] + "Panel > .cxpa"; GH_X[k] = sel; GH_AFTER.push(sel); });
// 관심종목 · 일정 탭 내보내기 칸: 칸 이름(QF_LIST 의 x: 뒤) → 단추 줄 선택자. 여섯 파일 모두 [복사 · 알림 글] 줄을 한 번만 만들고 다시 그리지 않는다
const GH_WXP = { hcalexport: "#hcxPanel > .hcxa", boughtexport: "#bxpPanel > .bxpa", benchexport: "#bxvPanel > .bxva", soldexport: "#slxPanel > .slxa", sumexport: "#sxpPanel > .sxpa", calexport: "#calexPanel > .calexa" };
Object.keys(GH_WXP).forEach(k => { if (!Object.prototype.hasOwnProperty.call(GH_X, k)) { GH_X[k] = GH_WXP[k]; GH_AFTER.push(GH_WXP[k]); } });
// "s:" 칸(QF_LIST 의 "s:#상자 id") 중 "?" 를 달 곳 → 단추 줄 선택자. 지금은 관심종목 "목록 내보내기"(watch.js 가 [복사 · 알림 글] 줄을 한 번만 만듦)만 — "복사" 바로 오른쪽
const GH_S = { "#wxBox": "#wxPanel > .wqbar" };
Object.keys(GH_S).forEach(k => { if (!GH_AFTER.includes(GH_S[k])) GH_AFTER.push(GH_S[k]); });
// 2026-12-29 22:31: 가능성 카드 중 제목이 한 줄을 다 채우는 카드(뉴스 분위기 — "뉴스 분위기는 지금 강한 부정이에요 (−0.40)")는 끝에 붙이면 "?" 혼자 다음 줄로 떨어진다 → 시장 탐색 p 제목처럼 맨 앞에 넣어 오른쪽 위로 띄운다(글이 그 옆을 돌아 흐름)
const GH_ODDS_FL = ["뉴스 분위기"];
// 칸 찾는 법: quickfind.js QF_LIST 의 "가는 법" — "j:이름|#id"(차트 탭 칸) · "c:이름|id"(비교 탭 표) · "o:제목"(가능성 카드) · "s:#상자"(GH_S 에 있는 칸만) · "x:이름"(GH_X 에 있는 시장 탐색 칸만). 다른 종류는 제목 모양이 달라 달지 않는다
function ghWhere(go) {
  const kind = String(go || "").slice(0, 2), parts = String(go || "").slice(2).split("|"), arg = parts[0] || "", sel = parts[1] || "";
  if (kind === "j:" && /^#[A-Za-z][\w-]*$/.test(sel)) return { kind: "id", key: sel.slice(1) };
  if (kind === "c:" && /^[A-Za-z][\w-]*$/.test(sel)) return { kind: "id", key: sel };
  if (kind === "o:" && arg) return { kind: "odds", key: arg };
  if (kind === "x:" && Object.prototype.hasOwnProperty.call(GH_X, arg)) return { kind: "sel", key: GH_X[arg] };
  if (kind === "s:" && Object.prototype.hasOwnProperty.call(GH_S, arg)) return { kind: "sel", key: GH_S[arg] };
  if (kind === "w:" && /^[A-Za-z][\w-]*$/.test(sel)) return { kind: "wcard", key: sel };   // 2026-12-30: 관심종목 탭 카드(section id)
  return null;
}
// 말 목록(terms: {t, gos}) × 칸 목록(feats: {id, name, go}) → [{id, name, kind, key, terms: [말 이름…]}] — 말이 하나도 없는 칸·찾는 법을 모르는 칸은 뺀다
function ghMap(terms, feats, more) {
  const out = [], M = more || {};
  (feats || []).forEach(f => {
    const w = ghWhere(f.go); if (!w) return;
    const names = (terms || []).filter(t => Array.isArray(t.gos) && t.gos.includes(f.id)).map(t => t.t);
    (M[f.id] || []).forEach(n => { if ((terms || []).some(t => t.t === n) && !names.includes(n)) names.push(n); });
    if (!names.length) return;
    // 관심종목 카드는 여러 칸 이름이 한 카드를 가리킨다 → 먼저 나온 이름(카드 제목) 하나에 말을 합친다
    const same = w.kind === "wcard" ? out.find(m => m.kind === "wcard" && m.key === w.key) : null;
    if (same) { names.forEach(n => { if (!same.terms.includes(n)) same.terms.push(n); }); return; }
    // 카드 이름은 그 카드를 가리키는 첫 칸(= 카드 제목, 말이 없어도)의 것
    const f0 = w.kind === "wcard" ? (feats || []).find(x => { const v = ghWhere(x.go); return v && v.kind === "wcard" && v.key === w.key; }) || f : f;
    out.push({ id: f0.id, name: f0.name, kind: w.kind, key: w.key, terms: names });
  });
  return out;
}
// 점검: GH_MORE 의 칸 이름·말 이름이 실제로 있는지, 같은 칸(key)을 두 번 가리키지 않는지 → 문제 글 목록(없으면 [])
function ghCheck(terms, feats, more) {
  const bad = [], seen = {};
  Object.keys(more || {}).forEach(id => { if (!(feats || []).some(f => f.id === id)) bad.push("없는 칸: " + id); (more[id] || []).forEach(n => { if (!(terms || []).some(t => t.t === n)) bad.push("없는 말: " + id + " → " + n); }); });
  ghMap(terms, feats, more).forEach(m => { const k = m.kind + ":" + m.key; if (seen[k]) bad.push("겹친 칸: " + m.id + " = " + seen[k]); seen[k] = m.id; });
  return bad;
}
function ghLabel(name, n) { return "“" + name + "” 칸에 나오는 용어 " + n + "개 풀이 열기"; }
if (typeof module !== "undefined") module.exports = { GH_ODDS_FL, GH_MORE, GH_X, GH_TAIL, GH_AFTER, GH_CXP, GH_CXP_FOOT, GH_WXP, GH_S, ghWhere, ghMap, ghCheck, ghLabel };

if (typeof document !== "undefined" && typeof window !== "undefined") (function () {
  if (typeof GLS_TERMS === "undefined" || typeof QF_LIST === "undefined" || typeof window.glsOpen !== "function") return;
  let MAP = []; try { MAP = ghMap(GLS_TERMS, QF_LIST, GH_MORE); } catch (e) { return; }
  if (!MAP.length) return;
  const st = document.createElement("style");
  // 누르는 자리는 40×40, 보이는 동그라미는 24. 제목 줄(.cfhead)에서는 "접기" 알약 바로 왼쪽에 붙는다
  st.textContent = ".ghq{flex:0 0 auto;width:40px;height:40px;padding:0;margin:0;border:0;background:none;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;-webkit-tap-highlight-color:transparent;vertical-align:middle}"
    + ".ghq::before{content:\"?\";width:24px;height:24px;border-radius:50%;border:1px solid var(--line);color:var(--soft);font-size:13px;font-weight:600;line-height:22px;text-align:center;box-sizing:border-box}"
    + ".ghq:focus-visible{outline:none}.ghq:focus-visible::before{outline:2px solid var(--ma20);outline-offset:2px}"
    + ".cfhead>.ghq{margin:-4px -4px -4px auto}.odds h3>.ghq{margin:-10px 0 -8px 2px}.odds h3>.ghq.ghr{float:right;margin:-8px -8px -8px 4px}"
    // 시장 탐색 칸: 제목(p, 아래 small 은 줄 바꿈)에는 맨 앞에 넣어 오른쪽 위로 띄우고, 시장 지도 제목 줄(flex)에는 "접기" 단추 바로 왼쪽에
    + ".ghq.ghr{float:right;margin:-8px -8px 0 4px}.mkmtop>.ghq{margin:-4px -6px -4px auto}"
    // 섹터별 · 테마별 · ETF 종류별 보기: 안내 줄 첫 글 끝에 글줄 높이를 늘리지 않게
    + ".xsort>span>.ghq{margin:-10px -8px -10px 0}"
    // 등락 흐름 제목 글 끝 · 저장한 조건 머리 줄("지우기" 왼쪽, 제목은 왼쪽 끝 그대로)
    + "#xFlowHead>.ghq{margin:-10px -8px -10px 0}.xsvh>.ghq{margin:-4px -6px -4px auto}"
    // 내보내기 칸 "복사" 단추 오른쪽(줄 사이 간격 12px 를 줄여 알림 글이 밀리지 않게)
    // 관심종목 탭 카드: 제목 단추(첫 자식) 오른쪽 끝을 40px 비우고 "?" 를 카드 오른쪽 위(제목 줄 높이 40px)에 띄운다. top · right 는 넣을 때 카드 안쪽 여백으로 맞춘다
    + "section.ghwc{position:relative}section.ghwc>.ghwh{padding-right:40px!important;box-sizing:border-box}.ghq.ghw{position:absolute;z-index:1;margin:0}"
    + ".xexa>.ghq,.sexa>.ghq,.cxpa>.ghq,.hcxa>.ghq,.bxpa>.ghq,.bxva>.ghq,.slxa>.ghq,.sxpa>.ghq,.calexa>.ghq,#wxPanel>.wqbar>.ghq{margin:-4px -8px}"
    // 2026-12-30 01:11 개발 작업: 음수 여백으로 줄 높이를 늘리지 않게 한 "?" 는 바로 다음 글(p · span)이 뒤에 그려져 아래쪽 4~8px 를 덮었다
    // (390px 에서 89개 중 48개, 누르는 자리의 5~20% — 그 자리를 누르면 풀이가 안 열림). 위에 그려지게만 한다(보이는 자리 · 크기는 그대로).
    // 바로 아래가 누르는 단추인 곳(시장 탐색 "종목 찾기" 줄 — 아래 시장 요약 단추, "등락 흐름" 제목 — 820px 에서 아래 "모두 오름" 단추)은 그 단추 몫을 뺏지 않게 그대로 둔다.
    + ".ghq:not(.ghw){position:relative;z-index:1}#xCount>.ghq,#xFlowHead>.ghq{position:static;z-index:auto}";
  document.head.appendChild(st);

  function headOf(m) {
    if (m.kind === "sel") return document.querySelector(m.key);
    if (m.kind === "wcard") { const box = document.getElementById(m.key), h = box && box.tagName === "SECTION" ? box.firstElementChild : null; return h && h.tagName === "BUTTON" && h.hasAttribute("aria-expanded") ? h : null; }   // 펼치기 단추가 제목인 카드만
    if (m.kind === "id") { const box = document.getElementById(m.key); return box ? [...box.children].find(x => x.classList.contains("cfhead")) || null : null; }   // cardfold.js 가 입힌 제목 줄만(제목 모양이 다른 칸은 달지 않는다)
    const card = [...document.querySelectorAll("#odds > .odds")].find(x => x.getAttribute("aria-label") === m.key || (!x.getAttribute("aria-label") && x.textContent.trim().startsWith(m.key)));
    return card ? card.querySelector("h3") : null;
  }
  // 안내 줄(.xsort)이면 그 안 첫 span 이 붙일 자리(끝에 붙임). 아니면 제목 그대로
  function hostOf(h) { return h && h.classList.contains("xsort") ? [...h.children].find(x => x.tagName === "SPAN") || null : h; }
  // 관심종목 카드: 제목 단추 바로 뒤에 "?" (단추 안에 단추를 넣지 않는다)
  function dressW(m, h) {
    const box = h.parentElement, nx = h.nextElementSibling;
    if (nx && nx.classList.contains("ghq") && nx.dataset.gh === m.id && box.classList.contains("ghwc") && h.classList.contains("ghwh")) return;
    [...box.children].filter(x => x.classList.contains("ghq")).forEach(x => x.remove());
    box.classList.add("ghwc"); h.classList.add("ghwh");
    const b = document.createElement("button"); b.type = "button"; b.className = "ghq ghw"; b.dataset.gh = m.id; b.setAttribute("aria-label", ghLabel(m.name, m.terms.length)); b.title = "이 칸의 용어 풀이";
    let cs = null; try { cs = getComputedStyle(box); } catch (e) { /* 기본 자리 */ }
    const pt = cs ? parseFloat(cs.paddingTop) || 0 : 6, pr = cs ? parseFloat(cs.paddingRight) || 0 : 14;
    b.style.top = pt + "px"; b.style.right = Math.max(0, pr - 4) + "px";   // 단추(40px) 안 동그라미(24px)가 카드 안쪽 끝과 맞게
    h.after(b);
  }
  function dress(m) {
    if (m.kind === "wcard") { const hw = headOf(m); if (hw) dressW(m, hw); return; }
    const h = hostOf(headOf(m)); if (!h) return;
    // 자리: 보통은 맨 끝. 시장 탐색 p 제목은 맨 앞(오른쪽으로 띄움), 시장 지도 제목 줄은 "접기" 단추(.wbtn) 바로 앞
    const fl = (m.kind === "sel" && h.tagName === "P" && !GH_TAIL.includes(m.key)) || (m.kind === "odds" && GH_ODDS_FL.includes(m.key)), wb = m.kind === "sel" && !fl ? [...h.children].find(x => x.classList.contains("wbtn")) || null : null;
    const af = !!wb && GH_AFTER.includes(m.key);   // 내보내기 칸: "복사" 바로 오른쪽
    const old = [...h.children].filter(x => x.classList.contains("ghq")), spot = fl ? h.firstElementChild : af ? wb.nextElementSibling : wb ? (wb.previousElementSibling) : h.lastElementChild;
    if (old.length === 1 && old[0] === spot && old[0].dataset.gh === m.id) return;
    old.forEach(x => x.remove());
    const b = document.createElement("button"); b.type = "button"; b.className = "ghq" + (fl ? " ghr" : ""); b.dataset.gh = m.id; b.setAttribute("aria-label", ghLabel(m.name, m.terms.length)); b.title = "이 칸의 용어 풀이";
    if (fl) h.insertBefore(b, h.firstChild); else if (af) h.insertBefore(b, wb.nextSibling); else if (wb) h.insertBefore(b, wb); else h.appendChild(b);
  }
  function paint() { MAP.forEach(m => { try { dress(m); } catch (e) { /* 이 칸은 버튼 없이 */ } }); }
  // 제목 줄을 누르면 칸이 접히고 펴지므로(cardfold.js 가 document 에서 듣는다) "?" 를 누른 것은 위로 올려 보내지 않는다
  document.addEventListener("click", e => {
    const b = e.target.closest && e.target.closest(".ghq"); if (!b) return;
    e.preventDefault(); e.stopPropagation();
    const m = MAP.find(x => x.id === b.dataset.gh); if (m) window.glsOpen(m.terms, m.name);
  }, true);
  // 칸은 종목·기간을 바꾸거나 가격이 올 때 다시 그려진다 → 다시 단다(한 프레임에 한 번만)
  let due = false; const later = () => { if (due) return; due = true; const run = () => { due = false; paint(); }; if (typeof requestAnimationFrame === "function" && !document.hidden) requestAnimationFrame(run); else setTimeout(run, 50); };
  new MutationObserver(later).observe(document.body, { childList: true, subtree: true });
  paint();
})();
