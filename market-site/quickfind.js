// quickfind.js — 어느 탭에서나 쓰는 "찾기" (2026-12-22 개발 작업, 로드맵 J).
// 탭 8개에 칸이 60개 넘게 생겨 "그 기능이 어디 있더라"를 찾기 어려웠다. 맨 위 오른쪽 "찾기"를 누르면 종목(티커·영문 이름·자주 쓰는 한글 이름)과 기능 칸을 한 곳에서 찾아 바로 간다.
// 아무것도 적지 않으면 최근에 간 곳과 탭별 기능 목록(이 화면 안내도)이 보인다. "MU 낙폭"처럼 종목과 기능을 함께 적으면 그 종목으로 바꾸고 그 칸으로 간다.
// 값을 계산하거나 바꾸지 않고 커넥터·db 도 부르지 않는다. 최근 간 곳만 이 기기에 남는다("quick-find-recent"). 글자는 textContent 로만 넣는다.
// 용어를 적으면 그 뜻도 함께 보인다(glossary.js 의 window.glsHits — 그 파일이 없으면 이 부분만 빠진다).
// 새 칸을 더하면 QF_LIST 에 [이름, 탭, 가는 법, 찾을 때 쓸 다른 말, 안 보일 때 안내] 를 넣는다. cardfold.js 다음(맨 끝)에 불러온다.
// 가는 법: "j:이름|선택자" 차트 탭 바로가기 줄 버튼, "c:이름|id" 비교 탭 줄, "w:이름|id" 관심종목 탭 줄, "o:이름" 차트 탭 분석 카드, "l:기호" 렌즈 카드, "x:이름" 아래 QF_ACT, "s:선택자" 그 자리로만, "" 탭 맨 위.
// 2026-12-31 08:10: 비교 탭 표 내보내기 20칸(ADX · 큰 등락 · 다음 날 · 분포 · 24시간 · 올해 · 거래량 · 신고가 · 하루 폭 · 적립 · 흔들림 · 연속 · 보유 · 원화 · 섞기 · 갭 · 요일 · 주간 · 나스닥 · 고점 뒤 — x:<kind>export, 표 안 cmpexport.js 단추를 펼친다).
// 2026-12-28 01:50: "캔들 표 내보내기" 칸(x:cdlexport — 비교 탭 "캔들 모양 견주기" 표 아래 cmpexport.js 단추를 펼친다).
// 2026-12-27 21:51: "ETF 종류별 비교" 칸(x:etfkind — 시장 탐색 → 섹터 비교 → ETF 종류별 단추를 눌러 #ekBox 로 간다).
// 2026-12-28 10:50: "실적 발표 앞뒤 흐름"으로 가면 칸 맨 위가 아니라 그 안 "발표 앞뒤 흐름"까지 내려간다(QF_AFTER → earncmp.js emcLandFlow).
// 2026-12-28 11:10: 칸 안 아래쪽 부분이 따로 있는 찾기 항목 5개(시장 몫과 종목 몫 · 쓸 돈으로 몇 주 · 더 사면/새로 사면 흔들림 · 함께 움직인 정도)도 그 부분까지 내려간다(QF_INNER). 그 부분이 아직 없으면 칸 테두리 + 안내 글.
// 2026-12-29 21:52: 비교 탭 "다음 날 이어짐 · 되돌림 견주기"(c:다음 날|cmpNxdBox — nxdcmp.js 표) 칸 추가. 찾기 · "?" 용어 풀이(glshelp.js)가 이 표를 알아본다.
// 2026-12-28 11:31: 관심종목 탭 "받고 싶은 돈으로 몇 주 팔까" · "판 돈으로 다른 종목을 산다면"도 "일부만 판다면" 카드 안 그 부분까지 내려간다(QF_INNER 를 "w:" · "c:" 칸에도, "안<바깥" 선택자 → qfPart).
// qfNorm·qfSyms·qfFeats·qfAsk·qfRecent·qfAfterCheck·qfInnerCheck·qfLandAt 는 node 로 테스트할 수 있다.
const QF_TABS = { chart: "차트", compare: "비교", watch: "관심종목", explore: "시장 탐색", news: "뉴스", lens: "렌즈", calendar: "일정", report: "보고서" };
const QF_HOLD = "평균 단가와 주식 수를 적은 종목이 있어야 보이는 칸입니다. 차트 탭 '평균 단가 계산기'나 관심종목 탭 '내 보유'에 적어 주세요.";
const QF_LIST = [
  ["한눈에 보기", "chart", "j:요약|#glance", "요약 기간 등락 1년 범위"], ["이 종목 요약 복사", "chart", "x:symcopy", "종목 요약 글로 복사 내보내기 메모 claude 클로드에게 물어보기 질문 붙이기 분석 자료 한 번에 rsi macd 실적 일정 옵션 확률 뉴스 분위기 공유"], ["실시간 차트", "chart", "j:차트|#rtBox", "분봉 24시간 프리장 애프터 야간 vwap 지금 가격 현재가 캔들 분할 병합 날 등락률"], ["실적 · 배당 · 분할 표시", "chart", "s:#evtBox", "실적 발표일 배당락일 액면분할 차트에 표시 어닝 이벤트", "지금 고른 종목은 모아 둔 실적 발표일 · 배당 · 분할 기록이 없어 이 칸이 보이지 않습니다."], ["내 가격선", "chart", "s:#plBox", "평단선 목표 선 긋기 점선 분할 뒤 가격선 고치기 액면분할 병합 가격선 반영 적은 뒤 닿았나 그 가격 왔었나 도달 알림 지나간 가격 지금 가격이 선을 넘었나 오늘 닿았나 장중"], ["내가 산 날 · 판 날", "chart", "s:#tmkBox", "내 평균 단가 선 평단 선 본전 선 비용까지 본전 수수료 넣은 본전 가격 손익분기 계단 매매 표시 산 자리 판 자리 매수 매도 타점 화살표 세모 차트에 표시 산 기록 판 기록", "지금 고른 종목의 산 기록이나 판 기록이 있어야 보이는 칸입니다. 관심종목 탭 \"산 기록\" · \"판 기록\"에 적어 주세요."],
  ["이 종목 관련 뉴스", "chart", "j:뉴스|#chartNews", "기사", "지금 고른 종목은 저장된 관련 기사가 없어 이 칸이 보이지 않습니다."], ["신호 모아보기", "chart", "o:신호 모아보기", "rsi 추세 수급 시그널"], ["매물대 수익 분포", "chart", "o:매물대 수익 분포", "거래량 매물 물린 지지 저항"],
  ["오를 가능성", "chart", "o:오를 가능성", "과거 비슷한 날 확률 검증 적중률"], ["옵션 시장이 본 확률", "chart", "o:옵션 시장이 본 확률", "옵션 iv 내재변동성 꼬리 확률 콜 풋 만기"], ["뉴스 분위기", "chart", "o:뉴스 분위기", "감성 심리"], ["지표 숫자", "chart", "j:지표|#stats", "rsi macd atr 스토캐스틱 볼린저 최고 최저"],
  ["실시간 차트에 그날부터 평균 가격 선", "chart", "s:#avlBox", "앵커드 vwap avwap 선 긋기 차트에 표시 겹쳐 보기 실적 발표 뒤 평균 가격 올해 평균 지금 가격 거리"],
  ["실시간 차트에 멈췄던 가격대 띠", "chart", "s:#stbBox", "지지선 저항선 지지 저항 선 긋기 차트에 표시 지금 가격 바로 위 아래 가격대 띠"],
  ["그날부터 거래된 평균 가격", "chart", "j:그날부터|#chartAvf", "앵커드 vwap anchored vwap avwap 브이왑 거래량 가중 평균 실적 발표 뒤 평균 가격 올해 평균 매매 가격 최고가 최저가 날부터 산 사람들 평균 단가 지지 저항 근처에서 멈추나 검증 실적 발표 빼고 발표 빼면"],
  ["가격과 RSI 가 엇갈린 뒤(다이버전스)", "chart", "j:엇갈림|#chartDvw", "다이버전스 divergence rsi 상승 다이버전스 하락 다이버전스 저점 고점 엇갈림 반전 신호 검증 히든 다이버전스 hidden 추세 지속 실적 발표 빼고"],
  ["여러 번 멈췄던 가격대", "chart", "j:멈춘 가격|#chartStz", "지지선 저항선 지지 저항 support resistance 고점 저점 돌아선 가격 꺾인 가격 바닥 천장 박스권 실적 발표 빼고 제외"],
  ["잠잠했던 뒤, 크게 움직였나", "chart", "j:잠잠|#chartSqz", "볼린저 밴드 폭 좁아짐 좁아지면 스퀴즈 squeeze bandwidth 밴드폭 수축 확장 횡보 뒤 급등 급락 변동성 수축 조용 잠잠 실적 발표 빼고 제외"],
  ["거래량은 어느 쪽에 실렸나", "chart", "j:거래 쏠림|#chartVsd", "오른 날 거래량 내린 날 거래량 상승일 하락일 거래량 비율 수급 매집 분산 obv 업다운 볼륨 거래량 몫 거래량 쏠림 뒤 주가 검증 실적 발표 빼고 제외"],
  ["고점에서 떨어지면 팔았다면", "chart", "j:따라 팔기|#chartTrl", "트레일링 스탑 trailing stop 추적 손절 따라가는 손절 익절 고점 대비 몇 % 하락하면 매도 규칙 팔고 나서 도로 오른 날 놓친 그대로 들고 있었다면 내가 산 날부터 고점 산 뒤 최고가 지금 가격 장중 고점에서 거리 하루 폭의 몇 배 ATR 배수 변동성 폭이 좁은지 넓은지 산 종목마다 폭 견주기"],
  ["다음 종가가 얼마면 지표가 바뀌나", "chart", "j:바뀔 값|#chartFlp", "경계 가격 거꾸로 셈 역산 내일 종가 얼마 되면 rsi 70 되는 가격 rsi 30 20일선 50일선 200일선 회복 이탈 macd 신호선 골든크로스 데드크로스 볼린저 밴드 신고가 가격 넣어 보기 내 평균 단가 본전까지 몇 % 내 가격선 평가 손익 주봉으로 본 경계 이번 주 종가 주봉 rsi 20주선 50주선 주봉 macd 주봉 볼린저 밴드"], ["사고팔 때 드는 비용", "chart", "j:비용|#chartFee", "수수료 환전 환율 우대 스프레드 본전 매매 비용 손익분기"], ["평균 단가 계산기", "chart", "j:평단|#chartAvc", "물타기 불타기 평단 본전 추가 매수 원가 수수료 환전 비용"], ["쓸 돈으로 몇 주 살 수 있나", "chart", "j:평단|#chartAvc", "예산 금액 원화 만 원 백만 원 달러 주식 수 몇 주 소수점 매수 얼마어치 투자금", "평균 단가 계산기의 \"쓸 돈으로 몇 주?\" 칸에 적으세요."], ["여러 번 나눠 산다면", "chart", "x:buyplan", "분할매수 분할 매수 나눠 사기 물타기 계획 내려갈 때마다 몇 번에 나눠 평단 평균 단가 떨어지면 추가 매수 수수료 환전 비용 본전"], ["더 사면 보유 전체의 흔들림은", "chart", "j:평단|#chartAvc", "추가 매수 물타기 위험 변동성 커지나 전후 비교 최악의 날 기여도 비중", "평균 단가 · 가진 주식 수 · 더 살 주식 수를 적으면 이 칸 아래쪽에 나옵니다."], ["살 종목이 지금 보유와 함께 움직인 정도", "chart", "j:평단|#chartAvc", "상관계수 상관관계 분산 겹침 같이 내리나 같이 움직이나 신규 추가 매수", "더 살 주식 수를 적으면 이 칸 아래쪽에 나옵니다. 다른 종목 보유가 적혀 있어야 합니다."], ["새로 사면 보유 전체의 흔들림은", "chart", "j:평단|#chartAvc", "안 가진 종목 신규 매수 처음 살 때 비중 분산 변동성 위험 편입", "아직 안 가진 종목을 연 뒤 더 살 주식 수만 적으면 나옵니다(평균 단가 · 가진 주식 수는 비워 두기)."], ["낙폭·변동성", "chart", "j:낙폭|#chartDd", "mdd 고점 대비 하락 최대낙폭 회복"], ["월별 수익률", "chart", "j:월별|#chartMon", "달별 계절성 시즌"], ["나스닥이 내린 날 · 오른 날", "chart", "j:나스닥|#chartUd", "qqq 지수 하락일 방어", "QQQ 자신이거나 기록이 짧은 종목은 이 칸이 보이지 않습니다."],
  ["오늘 움직임, 평소와 견주면", "chart", "j:평소|#chartMv", "하루 등락 몇 배 급등 급락"], ["오늘 움직임, 시장 몫과 종목 몫", "chart", "j:평소|#chartMv", "나스닥 때문 시장 탓 종목 탓 반도체 때문 반도체 탓 반도체 몫 반도체만의 몫 셋으로 세 갈래 업종 soxx 왜 올랐나 왜 내렸나 qqq 베타 나머지 초과 등락 알파", "'오늘 움직임, 평소와 견주면' 칸의 '시장 몫과 종목 몫'에 있습니다. QQQ 를 볼 때는 나오지 않습니다."], ["실적 발표 때 움직임", "chart", "j:실적|#chartEm", "어닝 earnings 실적발표", "ETF 이거나 발표일을 모으지 않은 종목은 이 칸이 보이지 않습니다."], ["실적 발표 앞뒤 흐름", "chart", "j:실적|#chartEm", "발표 전 발표 후 어닝 earnings 드리프트 앞뒤 5일 10일 20일", "'실적 발표 때 움직임' 칸 아래쪽에 있습니다. ETF 이거나 발표일을 모으지 않은 종목은 보이지 않습니다."], ["원화로 보면", "chart", "j:원화|#chartKrw", "환율 달러 환차익 원달러"], ["매달 나눠 샀다면", "chart", "j:적립|#chartDca", "적립식 분할매수 dca 정기"],
  ["연속 오른 날 · 내린 날", "chart", "j:연속|#chartStk", "연속 상승 하락 며칠째"], ["요일별 하루 등락", "chart", "j:요일|#chartWkd", "월요일 금요일"], ["월말 · 만기 주 · 휴장 앞뒤", "chart", "j:월말·만기|#chartMtn", "월초 달의 끝 옵션 만기일 네 마녀의 날 셋째 금요일 연휴 휴일 전날 연말 산타 랠리 turn of month opex 만기 주 변동성 흔들림 변동폭 거래량 조기 폐장 일찍 끝나는 날 빼고 반장"], ["밤사이 갭 · 갭 메움", "chart", "j:갭|#chartGap", "시가 갭상승 갭하락"], ["이동평균선과의 거리", "chart", "j:평균선|#chartMav", "20일선 50일선 200일선 이평선 골든크로스 선을 넘은 날 뒤 돌파 이탈"],
  ["거래량 많았던 날 뒤 움직임", "chart", "j:거래량|#chartVsp", "거래량 급증 폭증"], ["신고가 · 신저가 뒤 움직임", "chart", "j:신고가|#chartHil", "52주 최고가 최저가 돌파"], ["들고 있었다면", "chart", "j:보유|#chartHold", "보유 기간 1개월 3개월 6개월 수익"], ["레버리지, 오래 들면", "chart", "j:레버리지|#chartLev", "3배 2배 soxl ram soxx 음의 복리 잠식 횡보 손실 녹는다 etf", "SOXL·RAM 같은 레버리지 ETF 를 골랐을 때만 보이는 칸입니다. 위 종목 줄에서 SOXL 이나 RAM 을 눌러 주세요."], ["날짜 골라 보기", "chart", "j:날짜|#chartDsp", "기간 직접 고르기 시작일 언제부터 언제까지 고점부터 저점부터 올해 ytd 특정 날짜 구간"], ["위·아래, 어디에 먼저 닿았나", "chart", "j:닿기|#chartRch", "목표 손절 익절 먼저 도달 며칠 걸림 손익비 갭 하락"], ["경제 발표 날 움직임", "chart", "j:경제|#chartEcm", "cpi pce 물가 소비자물가 개인소비지출 고용보고서 고용 실업률 fomc 연준 금리 결정 지표 발표일"], ["고점에서 떨어진 뒤", "chart", "j:하락|#chartDfp", "조정 급락 폭락 저점 회복 되찾기 며칠 고점 대비 본전까지 mdd"], ["크게 오른 날을 놓쳤다면", "chart", "j:큰 날|#chartBst", "최고의 날 가장 많이 오른 날 내린 날 급등 급락 며칠 빼면 놓치면 장기 보유 타이밍 best days"], ["다른 종목과 나란히 놓으면", "chart", "j:상대|#chartRsl", "상대 강도 비율 선 나눈 값 qqq 나스닥 대비 시장보다 더 올랐나 덜 올랐나 견주기 아웃퍼폼 relative strength"], ["요즘 흔들림, 예전과 견주면", "chart", "j:흔들림|#chartVrl", "변동성 변화 추이 요즘 출렁임 잠잠 커졌나 작아졌나 20일 60일 실현변동성 rv 롤링 rolling volatility"], ["하루 안에서 얼마나 움직였나", "chart", "j:하루 폭|#chartDrg", "하루 폭 고가 저가 장중 변동폭 진폭 일중 범위 고저 마감 위치 윗꼬리 아랫꼬리 day range high low atr"], ["한 주 단위로 보면", "chart", "j:주간|#chartWky", "주간 등락 주별 수익률 이번 주 지난주 한 주 일주일 주봉 오른 주 내린 주 weekly return week"], ["RSI 가 높았던 날 · 낮았던 날 뒤", "chart", "j:RSI|#chartRsz", "rsi 과매수 과매도 70 30 상대강도지수 과열 침체 overbought oversold"], ["추세가 강했던 날 · 약했던 날 뒤 (ADX)", "chart", "j:ADX|#chartAdx", "adx dmi +di -di 추세 강도 추세 세기 방향성 지수 횡보 25 20 trend strength directional"], ["캔들 모양이 이랬던 날 뒤", "chart", "j:캔들|#chartCdl", "캔들 봉 모양 도지 망치 망치형 유성 유성형 장악형 꼬리 위꼬리 아래꼬리 양봉 음봉 candle doji hammer engulfing shooting star"], ["크게 오른 날 · 내린 날 뒤", "chart", "j:큰 등락|#chartBmv", "급등 급락 폭락 폭등 큰 하락 큰 상승 표준편차 되돌림 반등 big move"], ["오른 날 · 내린 날 다음 날", "chart", "j:다음 날|#chartNxd", "자기상관 모멘텀 평균회귀 되돌림 이어짐 분산비 다음날 autocorrelation variance ratio"], ["MFI(거래량 넣은 RSI)가 높았던 날 · 낮았던 날 뒤", "chart", "j:MFI|#chartMfz", "mfi 자금 흐름 지수 money flow index 거래량 rsi 과매수 과매도 80 20 과열 침체"], ["파라볼릭 SAR 이 뒤집힌 날 뒤", "chart", "j:SAR|#chartPsr", "파라볼릭 sar parabolic 추세 전환 뒤집힘 stop and reverse 와일더 추세 추종 점"], ["스토캐스틱이 20 · 80 을 벗어난 날 뒤", "chart", "j:스토캐스틱|#chartSkz", "스토캐스틱 stochastic %k %d 14 3 3 과매수 과매도 80 20 벗어남 올라옴 내려옴 오실레이터"], ["아룬 위 · 아래 선이 엇갈린 날 뒤", "chart", "j:아룬|#chartAro", "aroon 아룬 에어룬 찬드 chande aroon up down 교차 엇갈림 고가 저가 25일 추세 시작"], ["켈트너 채널 밖으로 나간 날 뒤", "chart", "j:켈트너|#chartKlt", "keltner 켈트너 켈트너채널 channel atr 채널 돌파 이탈 위 선 아래 선 20일 지수이동평균 ema 2배 밴드"], ["차이킨 자금 흐름이 0 을 넘나든 날 뒤", "chart", "j:CMF|#chartCmf", "cmf chaikin money flow 차이킨 차이킨머니플로우 자금 흐름 자금흐름 매집 분산 거래량 20일 0 선"], ["거래량 누적이 평균선을 넘나든 날 뒤", "chart", "j:OBV|#chartObv", "obv on balance volume 온밸런스 거래량 누적 누적 거래량 평균선 20일 엇갈림 다이버전스 매집 분산"], ["가격 변화율이 0 을 넘나든 날 뒤", "chart", "j:ROC|#chartRoc", "roc rate of change 가격 변화율 변화율 모멘텀 momentum 12일 12거래일 전 0 선"], ["일목 구름 위 · 아래로 나간 날 뒤", "chart", "j:일목|#chartIch", "일목균형표 일목 구름 구름대 ichimoku cloud 전환선 기준선 선행스팬 9 26 52"], ["하이킨아시 봉 색이 바뀐 날 뒤", "chart", "j:하이킨|#chartHak", "하이킨아시 하이킨 아시 heikin ashi heikin-ashi ha 평균 봉 캔들 색 초록 빨강 꼬리"], ["슈퍼트렌드 선이 뒤집힌 날 뒤", "chart", "j:슈퍼트렌드|#chartSpt", "슈퍼트렌드 슈퍼 트렌드 supertrend super trend atr 10 3 추세선 위쪽 아래쪽 뒤집힘 전환"], ["돈치안 채널을 뚫은 날 뒤", "chart", "j:돈치안|#chartDch", "돈치안 donchian 돈키언 던치안 채널 channel 20일 최고가 최저가 고가 저가 돌파 이탈 터틀 turtle 브레이크아웃 breakout 가운데 선"], ["보텍스 VI+ · VI− 가 엇갈린 날 뒤", "chart", "j:보텍스|#chartVtx", "보텍스 볼텍스 vortex vi+ vi- vi 14 엇갈림 교차 크로스 cross 진짜 범위 tr 추세 방향"], ["CCI 가 ±100 을 되돌아 넘은 날 뒤", "chart", "j:CCI|#chartCcz", "cci commodity channel index 램버트 lambert 100 -100 과매수 과매도 대표 가격 평균 편차 오실레이터"], ["볼린저 밴드 밖에서 끝난 날 뒤", "chart", "j:밴드|#chartBdz", "볼린저 bollinger 밴드 상단 하단 돌파 이탈 밴드 폭 스퀴즈 squeeze 표준편차 %b"], ["MACD 가 신호선을 넘은 날 뒤", "chart", "j:MACD|#chartMcx", "macd 맥디 신호선 시그널 교차 골든크로스 데드크로스 크로스 히스토그램 추세 전환 0선 제로선 중심선 zero"], ["올해 들어 · 분기별로 보면", "chart", "j:올해|#chartYtd", "ytd 연초 대비 올해 수익률 연간 연도별 해마다 분기 분기별 1분기 2분기 3분기 4분기 올해 고점 올해 낙폭 year to date quarter"], ["등락 분포 — 어디까지가 흔했나", "chart", "j:분포|#chartRtd", "분포 히스토그램 분위수 백분위 상위 하위 5% 꼬리 표준편차 정규분포 흔한 범위 하루 등락 5일 20일 distribution histogram percentile"], ["수익과 흔들림을 함께 보면", "chart", "j:수익·흔들림|#chartRkr", "샤프 비율 소르티노 위험 대비 수익 변동성 최대 낙폭 mdd 하방 위험 조정 수익 연 환산 sharpe sortino risk"], ["QQQ 와 함께 움직인 정도, 예전과 견주면", "chart", "j:베타|#chartBtr", "베타 상관계수 시장 민감도 나스닥 따라 움직임 오른 날 내린 날 몇 배 rolling beta correlation capture"], ["날마다 등락 견주기", "compare", "c:날마다|cmpDgrBox", "일별 등락 하루하루 같은 날 누가 올랐나 최근 5일 5거래일 10일 10거래일 2주 히트맵 날짜별 색 견주기"], ["같은 날 함께 내린 정도", "compare", "c:함께 내림|cmpTgdBox", "동반 하락 함께 하락 한꺼번에 내린 날 다 같이 떨어진 날 분산 투자 분산 효과 쏠림 같이 움직임 상관 버틴 종목 하락일"], ["ADX 추세 세기 견주기", "compare", "c:ADX|cmpAdxBox", "adx dmi +di -di 추세 강도 추세 세기 강한 추세 횡보 주봉 adx"], ["캔들 모양 견주기", "compare", "c:캔들|cmpCdlBox", "캔들 도지 망치 유성 장악형 꼬리 봉 모양 양봉 음봉"], ["크게 오른 날 · 내린 날 견주기", "compare", "c:큰 등락|cmpBmvBox", "급등 급락 폭락 폭등 큰 하락 큰 상승 표준편차 되돌림 반등 관심종목 big move"], ["다음 날 이어짐 · 되돌림 견주기", "compare", "c:다음 날|cmpNxdBox", "다음날 자기상관 분산비 모멘텀 평균회귀 이어짐 되돌림 오른 날 다음 날 내린 날 다음 날 200일선 국면 흔들림 국면 관심종목 전체 autocorrelation variance ratio"], ["고점에서 떨어진 뒤 견주기", "compare", "c:고점 뒤|cmpDfpBox", "조정 급락 폭락 저점 회복 되찾기 며칠 고점 대비 본전까지 mdd 관심종목 전체 더 하락 1개월 뒤"], ["그날부터 거래된 평균 가격 견주기", "compare", "c:그날부터|cmpAvxBox", "앵커드 anchored vwap avwap 브이왑 관심종목 전체 올해 첫날 지난 실적 1년 최고가 최저가 거래량 최대 시작 날 며칠째 위 아래"], ["고점에서 떨어지면 팔았다면 견주기", "compare", "c:따라 팔기|cmpTrlBox", "트레일링 스탑 trailing stop 추적 손절 관심종목 전체 고점 대비 몇 % 하락 매도 규칙 종목마다 최근 고점에서 지금 얼마나 내려왔나 놓친 피한 내가 산 날부터 고점 산 뒤 최고가 보유 종목"], ["다음 종가가 얼마면 지표가 바뀌나 견주기", "compare", "c:바뀔 값|cmpFlpBox", "경계 가격 관심종목 전체 역산 내일 종가 rsi 70 까지 rsi 30 까지 200일선까지 50일선까지 20일선까지 몇 퍼센트 macd 신호선 볼린저 밴드 신고가까지 가장 가까운 주봉으로 견주기 이번 주 종가 20주선까지 50주선까지 주봉 rsi 주봉 macd"], ["시장 몫 · 종목 몫 견주기", "compare", "c:시장 몫|cmpMpcBox", "나스닥 때문 시장 탓 종목 탓 반도체 때문 반도체 탓 반도체 몫 반도체만의 몫 셋으로 세 갈래 업종 soxx 왜 올랐나 왜 내렸나 qqq 베타 나머지 초과 등락 알파 누가 따로 움직였나 5일 합 일주일 한 주 동안"], ["평균선 표 내보내기", "compare", "x:mavexport", "이동평균선 20일선 50일선 200일선 거리 넘은 횟수 되돌아간 횟수 복사 글로 복사 csv 엑셀 표"], ["MACD 표 내보내기", "compare", "x:mcxexport", "macd 맥디 신호선 0선 며칠째 넘은 횟수 주봉 복사 글로 복사 csv 엑셀 표"], ["RSI · 밴드 표 내보내기", "compare", "x:zonexport", "rsi 볼린저 밴드 위치 밴드 폭 주봉 복사 글로 복사 csv 엑셀 표"], ["바뀔 값 표 내보내기", "compare", "x:flpexport", "다음 종가가 얼마면 지표가 바뀌나 경계 가격 전부 일봉 주봉 20일선 200일선 rsi macd 볼린저 복사 글로 복사 csv 엑셀 표"], ["실적 발표 표 내보내기", "compare", "x:emvexport", "실적 발표 때 움직임 직후 하루 앞뒤 흐름 어닝 복사 글로 복사 csv 엑셀 표"], ["그날부터 평균 표 내보내기", "compare", "x:avxexport", "그날부터 거래된 평균 가격 앵커드 vwap 복사 글로 복사 csv 엑셀 표"], ["함께 내림 표 내보내기", "compare", "x:tgdexport", "같은 날 함께 내린 정도 동반 하락 복사 글로 복사 csv 엑셀 표"], ["따라 팔기 표 내보내기", "compare", "x:trlexport", "고점에서 떨어지면 팔았다면 트레일링 스탑 최근 고점 내가 산 날부터 지난 기록 복사 글로 복사 csv 엑셀 표"], ["시장 몫 · 종목 몫 표 내보내기", "compare", "x:mvpexport", "나스닥 때문 복사 글로 복사 csv 엑셀 표 베타 5일 합"], ["캔들 표 내보내기", "compare", "x:cdlexport", "캔들 모양 견주기 도지 망치 유성 장악형 꼬리 복사 글로 복사 csv 엑셀 표"], ["날마다 등락 달력", "chart", "j:달력|#chartDcl", "일별 등락 하루하루 달력 캘린더 그날 며칠 색 히트맵 날짜별 거래량"],
  ["등락률 그래프", "compare", "c:그래프|cmpPick", "종목 비교 차트"], ["기간 등락률 표", "compare", "c:등락률|cmpTable", "수익률"], ["24시간 등락", "compare", "c:24시간|cmp24Box", "프리장 애프터 야간"], ["시장·섹터와 견주기", "compare", "c:섹터|cmpRelBox", "베타 상관계수 상대강도 섹터 대비 최신 거래일 종가로 보기 섹터보다 더 오른 종목 업종 대비"], ["낙폭·변동성 견주기", "compare", "c:낙폭|cmpDdBox", "mdd 고점 대비"], ["월별 수익률 견주기", "compare", "c:월별|cmpMonBox", "달별"],
  ["나스닥이 내린 날 · 오른 날 견주기", "compare", "c:나스닥|cmpUdBox", "qqq 지수"], ["실적 발표 때 움직임 견주기", "compare", "c:실적|cmpEmBox", "어닝"], ["실적 발표 앞뒤 흐름 견주기", "compare", "c:실적|cmpEmBox", "발표 전 발표 후 발표 앞뒤 어닝 5일 10일 20일 최근 발표", "표 위의 '앞뒤 흐름'을 누르면 보입니다."], ["원화로 보면 견주기", "compare", "c:원화|cmpKrwBox", "환율 달러"], ["매달 나눠 샀다면 견주기", "compare", "c:적립|cmpDcaBox", "적립식 분할매수"], ["연속 오른 날 · 내린 날 견주기", "compare", "c:연속|cmpStkBox", "연속 상승 하락"], ["요일별 하루 등락 견주기", "compare", "c:요일|cmpWkdBox", "월요일"],
  ["밤사이 · 장중 견주기", "compare", "c:갭|cmpGapBox", "갭상승 갭하락"], ["이동평균선과의 거리 견주기", "compare", "c:평균선|cmpMavBox", "20일선 50일선 200일선 이평선 선을 넘은 횟수 돌파 이탈 되돌아간 횟수"], ["거래량 많았던 날 견주기", "compare", "c:거래량|cmpVspBox", "거래량 급증"], ["신고가 · 신저가 견주기", "compare", "c:신고가|cmpHilBox", "52주 최고가 최저가"], ["들고 있었다면 견주기", "compare", "c:보유|cmpHoldBox", "보유 기간"], ["섞어 담았다면", "compare", "c:섞기|cmpMixBox", "포트폴리오 비중 몫 분산"], ["실적 · 주가 배수 견주기", "compare", "c:재무|cmpFinBox", "per psr pe 밸류에이션 매출 영업이익률 순이익 eps 성장률 이익률 재무제표 고평가 저평가 분기별 흐름 매출 증가율 분기 성장 둔화 빨라짐"], ["RSI · 볼린저 밴드 견주기", "compare", "c:RSI·밴드|cmpZonBox", "rsi 과매수 과매도 과열 침체 볼린저 밴드 상단 하단 밴드 폭 스퀴즈"], ["올해 들어 · 분기별 견주기", "compare", "c:올해|cmpYtdBox", "ytd 연초 대비 올해 수익률 올해 누가 올랐나 qqq 대비 나스닥 대비 분기 분기별 1분기 2분기 3분기 4분기 올해 낙폭 year to date quarter"], ["한 주 단위 견주기", "compare", "c:주간|cmpWkyBox", "주간 등락 견주기 주별 수익률 이번 주 지난주 한 주 일주일 누가 올랐나 평소 한 주 몇 배 오른 주 내린 주 weekly return week"], ["하루 폭 견주기", "compare", "c:하루 폭|cmpDrgBox", "하루 폭 견주기 고가 저가 장중 변동폭 일중 변동 하루 안에서 얼마나 움직였나 평소 폭 몇 배 마감 위치 누가 많이 흔들리나 daily range high low intraday"], ["MACD 견주기", "compare", "c:MACD|cmpMcxBox", "macd 견주기 맥디 신호선 시그널 위 아래 며칠째 교차 골든크로스 데드크로스 크로스 넘은 횟수 히스토그램 누가 신호선 위인가 0선 제로선 중심선 zero 0선 위 0선 아래 며칠째"], ["비교 탭에서 볼 표 고르기", "compare", "s:#cmhBar", "표 감추기 숨기기 줄이기 정리 안 보는 표"], ["차트 탭에서 볼 칸 고르기", "chart", "s:#cthBar", "칸 감추기 숨기기 줄이기 정리 안 보는 칸 기록 칸 묶음"], ["등락 분포 견주기", "compare", "c:분포|cmpRtdBox", "분포 견주기 등락 분포 히스토그램 분위수 가운데 절반 열에 아홉 폭 범위 마지막 등락 자리 드문 움직임 표준편차 2배 꼬리 정규분포 누가 폭이 넓나 quantile distribution"], ["수익과 흔들림 견주기", "compare", "c:수익·흔들림|cmpRkrBox", "샤프 비율 소르티노 위험 대비 수익 변동성 최대 낙폭 mdd 하방 위험 조정 수익 어림 범위 sharpe sortino risk 견주기"], ["요즘 흔들림 견주기", "compare", "c:흔들림|cmpVrlBox", "흔들림 견주기 변동성 견주기 요즘 출렁임 잠잠 커졌나 작아졌나 평소의 몇 배 한 달 전보다 20일 60일 실현변동성 rv 누가 많이 출렁이나 rolling volatility"],
  ["관심종목 모아보기", "watch", "w:모아보기|wsum", "크게 움직인 종목 다가오는 일정"], ["관심종목 한 번에 요약", "watch", "x:watchcopy", "여러 종목 요약 글로 복사 한꺼번에 전체 정리 내보내기 메모 claude 클로드에게 물어보기 질문 붙이기 묶음 등락 이동평균선 rsi 실적 일정 공유"], ["내 보유 한눈에", "watch", "w:내 보유|hsm", "포트폴리오 평가 금액 손익 잔고 보유 적기 주식 분할 병합 액면분할 반영 평균 단가 주식 수 바로잡기"], ["내 보유를 지난 1년에 대 보면", "watch", "w:1년|hrk", "위험 최악의 날 손실", QF_HOLD], ["보유 전체의 고점 대비 낙폭", "watch", "w:1년|hrk", "1년 전부터 그대로 들고 있었다면 내 보유 최대 낙폭 mdd 고점에서 얼마나 떨어졌나 회복 되찾기까지 며칠 내 계좌 그래프 포트폴리오 선 그림 qqq 와 비교", "'내 보유를 지난 1년에 대 보면' 카드를 펼치면 가운데에 나옵니다. " + QF_HOLD], ["관심종목이 함께 내린 날, 내 보유는", "watch", "w:1년|hrk", "동반 하락 함께 하락 한꺼번에 내린 날 다 같이 떨어진 날 내 계좌 얼마나 잃나 분산 효과 버틴 종목 하락장 방어 포트폴리오", "'내 보유를 지난 1년에 대 보면' 카드를 펼치면 아래쪽에 나옵니다. " + QF_HOLD], ["흔들림을 어느 종목이 만드나", "watch", "w:1년|hrk", "위험 몫 비중 변동성 기여도 쏠림 분산 효과 나눠 담기 상관관계 함께 움직이는 종목 포트폴리오 표준편차", QF_HOLD], ["주가와 환율이 바뀐다면", "watch", "w:바뀐다면|hwi", "만약 가정 시나리오 떨어지면 오르면 내리면 폭락 환율 오르면 내리면 환차손 환차익 원화 손익 본전 회복 몇 퍼센트 올라야", QF_HOLD], ["종목마다 다른 %로 넣어 보기 (QQQ · 반도체 베타로 채우기)", "watch", "w:바뀐다면|hwi", "나스닥이 내리면 QQQ 떨어지면 베타 민감도 시장 급락 내 보유 얼마 종목마다 따로 시나리오 베타 범위 오차 신뢰구간 기준 종목 고르기 soxx 반도체가 내리면 엔비디아가 떨어지면 holdeach", QF_HOLD], ["베타 어림이 지난 기록에서 맞았나", "watch", "w:바뀐다면|hwi", "베타 검증 정확도 맞았는지 빗나간 어긋남 백테스트 오른 때 내린 때 나눠 하락장 상승장 치우침 holdcheck", QF_HOLD], ["내 보유의 다음 실적", "watch", "w:실적|hern", "실적 발표일 예정일 어닝 earnings 언제 발표 때 얼마 움직이나 보유 금액 며칠 뒤 실적 시즌 etf 속 회사 발표 soxl qqq 구성 종목 실적", QF_HOLD], ["경제 발표 날, 내 보유", "watch", "w:경제 발표|hecn", "CPI PCE 물가 고용 FOMC 연준 금리 발표 날 내 보유 얼마 움직이나 다음 발표 언제", QF_HOLD], ["내 보유로 받는 배당", "watch", "w:배당|hdvd", "배당금 분배금", QF_HOLD], ["지금 모두 판다면 세금은", "watch", "w:세금|htx", "양도소득세 양도세 250만 공제 세후 수수료 환전 비용 본전 주가 지난해 확정 손익 작년 양도 차익 5월 신고 판 기록 합계 넣기 렌즈 값과 다름 세후로 보기와 맞추기", QF_HOLD],
  ["받고 싶은 돈으로 몇 주 팔까", "watch", "w:일부 팔기|hsell", "필요한 돈 현금 마련 원화 만 원 백만 원 몇 주 팔아야 매도 금액 세후 받는 돈 목표 금액", "'일부만 판다면' 카드의 '받고 싶은 돈으로 몇 주?'에 적습니다. " + QF_HOLD],
  ["판 돈으로 다른 종목을 산다면", "watch", "w:일부 팔기|hsell", "갈아타면 갈아타기 전에 미리 보기 종목 바꾸기 교체 매매 팔고 사면 몇 주 살 수 있나 세금 떼고 수수료 얼마나 올라야 본전 같아지려면 흔들림 상관", "'일부만 판다면' 카드에 팔 주 수를 적으면 아래에 나옵니다. " + QF_HOLD],
  ["일부만 판다면", "watch", "w:일부 팔기|hsell", "매도 분할매도 익절 손절 몇 주 팔기 확정 손익 실현 세후 양도세 250만 공제 수수료 환전 비용", QF_HOLD], ["내 보유 손익 달력", "watch", "w:손익 달력|hcal", "날마다 손익 하루 손익 일별 손익 월별 손익 달마다 번 돈 잃은 돈 수익 달력 매매일지 어제 얼마 벌었나 이번 달 수익 캘린더 원화 손익 달력 환율 몫 환차익 환차손 이 달 종목마다 어느 종목이 벌었나", QF_HOLD], ["내 손익, 시장 몫과 종목 몫", "watch", "x:hcalpart", "내 계좌 시장 때문 나스닥 때문 반도체 때문 종목 때문 왜 벌었나 왜 잃었나 반도체만의 몫 셋으로 손익 나누기 손익 달력 베타 qqq soxx", QF_HOLD], ["배당락이 있던 날 내 손익", "watch", "x:hcaldiv", "배당락일 배당 받을 배당 배당까지 더하면 배당 넣은 손익 배당금 손익 달력 분배금", QF_HOLD], ["큰 일정이 있던 날 내 손익", "watch", "x:hcalevt", "실적 발표 날 손익 물가 cpi pce 고용 연준 fomc 발표 있던 날 얼마 벌었나 이벤트 일정 손익 달력", QF_HOLD], ["손익 달력 내보내기", "watch", "x:hcalexport", "달마다 손익 월별 손익 일별 손익 종목별 손익 복사 글로 복사 csv 엑셀 표 매매일지 정리 원화 시장 몫 종목 몫 반도체만의 몫 내보내기", QF_HOLD], ["산 기록 · 평균 단가", "watch", "w:산 기록|hblog", "매수 기록 매매일지 물타기 평단 평균 단가 분할매수 추가 매수 산 날 살 때 환율 평균 환율 이동평균 선입선출 fifo 먼저 산 것부터 셈법 보유에 넣기"], ["산 것마다 손익", "watch", "x:boughteach", "매수 기록 하나씩 남은 주 수 묶음 로트 lot 먼저 산 것부터 다 판 것 빼고 산 지 며칠 보유 기간 손익 오른 것 내린 것 원화 손익 환차익 환차손 환율 몫 주가 몫 종목 하나만 골라 보기 볼 종목 수수료 환전 비용 빼기 본전 가격 원화 본전 본전 환율", "산 기록을 한 건 이상 적어야 보이는 칸입니다."], ["가격 · 날짜 확인할 기록", "watch", "x:pricecheck", "잘못 적은 기록 오타 가격 틀림 날짜 틀림 저가 고가 그날 가격 범위 소수점 휴장일 한국 날짜 검사 점검", "산 기록이나 판 기록에 그날 가격 범위를 벗어난 것이 없으면 이 칸이 보이지 않습니다."], ["산 기록 여러 건 붙여 넣기", "watch", "x:boughtpaste", "매수 기록 한꺼번에 한 번에 넣기 가져오기 불러오기 csv 엑셀 표 거래내역 매매일지 평단"], ["산 기록 내보내기", "watch", "x:boughtexport", "매수 기록 매매일지 복사 글로 복사 csv 엑셀 표 평균 단가 평단 산 돈 정리 지금 손익 넣기 본전 가격 비용 뺀 손익 원화 손익 원화 본전", "산 기록을 한 건 이상 적어야 보이는 칸입니다."], ["같은 돈으로 다른 종목을 샀다면", "watch", "w:같은 돈이면|hbvs", "QQQ 였다면 견줄 종목 고르기 나스닥 100 지수 대비 수익률 비교 벤치마크 시장보다 산 기록 내 성적 손익 그림", "산 기록을 한 건 이상 적어야 보이는 칸입니다."], ["산 기록대로 본 내 보유의 낙폭", "watch", "x:buypath", "넣고 뺀 돈을 지우고 보면 시간가중 수익률 내 계좌 최대 낙폭 mdd 고점 대비 회복 되찾기 보유 금액 그래프 들어가 있는 돈 더 산 돈 빼고", "산 기록이 있고 첫 산 날부터 5거래일이 지나야 보이는 칸입니다."], ["같은 돈 비교 내보내기", "watch", "x:benchexport", "QQQ 견줄 종목 벤치마크 손익 복사 글로 복사 csv 엑셀 표 날마다 손익", "산 기록을 한 건 이상 적어야 보이는 칸입니다."], ["판 기록 · 확정 손익", "watch", "w:판 기록|hslog", "매도 기록 매매일지 실현손익 산 기록으로 채우기 산 단가 맞추기 다른 단가 셈법 평균 단가 살 때 환율 결제일로 바꾸기 판 날 판 뒤 팔고 난 뒤 그대로 뒀다면 QQQ 와 견주기 견줄 종목 고르기 다른 종목을 샀다면 갈아탔다면 나스닥 100 대비 올해 번 돈 양도세 신고 수수료 환전 비용 빼기 지난해 합계 세금 카드에 넣기 작년 합계"], ["판 것, 종목 하나만 보기", "watch", "x:soldpick", "매도 기록 종목별 실현손익 확정 손익 볼 종목 골라 보기 산 돈 대비 수익률 해마다 이 종목으로 번 돈", "판 기록에 그 해에 판 종목이 둘 이상 있어야 보이는 칸입니다."], ["번 매도와 잃은 매도 (승률 · 손익비)", "watch", "x:soldstat", "승률 손익비 기대값 평균 이익 평균 손실 매매 성적 매매 습관 복기 돌아보기 이긴 매매 진 매매 익절 손절 보유 기간 들고 있던 날 누적 확정 손익 낙폭 안 판 것까지 넣은 승률 미실현 손익 물린 종목 비용 뺀 승률", "그 해의 판 기록을 한 건 이상 적어야 보이는 칸입니다."], ["판 돈으로 다시 산 것과 견주기", "watch", "x:soldswap", "갈아타기 갈아탄 결과 갈아탔다면 종목 교체 바꿔 탄 것 판 돈으로 산 종목 재매수 다시 삼 팔지 말걸 그대로 뒀다면", "그 해의 판 기록과 산 기록을 한 건 이상씩 적어야 보이는 칸입니다."], ["판 기록 여러 건 붙여 넣기", "watch", "x:soldpaste", "매도 기록 한꺼번에 한 번에 넣기 가져오기 불러오기 csv 엑셀 표 거래내역 매매일지 실현손익 확정 손익"], ["판 기록 내보내기", "watch", "x:soldexport", "매매일지 복사 글로 복사 csv 엑셀 표 양도세 신고 정리 확정 손익 팔고 난 뒤 지금까지 넣기 판 뒤 차이", "판 기록을 한 건 이상 적어야 보이는 칸입니다."], ["판 것과 남은 것, 모두 합치면", "watch", "w:모두 합치면|htsm", "종목별 총손익 전체 손익 누적 손익 실현손익 평가손익 미실현 지금까지 번 돈 잃은 돈 합산 원화 손익 매매일지", "산 기록이나 판 기록을 한 건 이상 적어야 보이는 칸입니다."], ["받은 배당까지 더한 손익", "watch", "w:모두 합치면|htsm", "배당 포함 총손익 지금까지 받은 배당금 배당 기록 세후 배당 입금 배당락 지급일 총수익", "산 기록을 한 건 이상 적어야 보이는 칸입니다."], ["받은 배당, 해마다 나눠 보기", "watch", "x:divyear", "연도별 배당 배당금 올해 받은 배당 작년 배당 해별 세전 세후 미국 세금 15% 원천징수 금융소득", "받은 배당이 있어야 보이는 칸입니다."], ["모두 합친 손익에서 수수료 · 환전 비용 빼기", "watch", "x:symcost", "총손익 순손익 실제 남은 돈 수수료 빼고 비용 뺀 손익 매매수수료 환전 비용 환전 수수료 누적 비용 달러로 두고 다시 사기 재매수 판 돈으로 다시 삼 환전 한 번만", "산 기록이나 판 기록을 한 건 이상 적어야 보이는 칸입니다."], ["모두 합친 손익 내보내기", "watch", "x:sumexport", "총손익 누적 손익 받은 배당 배당금 내역 연도별 배당 복사 글로 복사 csv 엑셀 표 매매일지 정리", "산 기록이나 판 기록을 한 건 이상 적어야 보이는 칸입니다."], ["올해 세금에 들어가는 마지막 매도일", "watch", "w:마지막 날|hstl", "연말 결제일 양도세 언제까지 12월 마감 귀속 t+1 손익통산 거래일", "12월 1일 ~ 1월 10일에, 또는 보유를 적어 두었을 때 보이는 칸입니다."], ["내 보유, 속을 열어 보면", "watch", "w:속 보기|hmx", "etf 겹침 레버리지 반도체 비중 soxl 속 종목 회사마다 하루 움직임 크기 노출 soxx 한 회사 쏠림", "보유에 ETF 를 하나 이상 적어야 보이는 칸입니다."], ["내가 정한 비중에 맞추려면", "watch", "w:목표|hgo", "리밸런싱 목표 비중 맞추기 추가 투자금 몇 주", QF_HOLD], ["팔고 나면 흔들림은", "watch", "w:일부 팔기|hsell", "일부 팔면 위험 변동성 줄이기 매도 전후 비교 판 뒤 최악의 날 기여도 현금", QF_HOLD], ["비중을 맞추면 흔들림은", "watch", "w:목표|hgo", "비중 바꾸면 위험 변동성 줄이기 리밸런싱 전후 비교 최악의 날 기여도", QF_HOLD], ["관심종목 추가", "watch", "w:추가|watchForm", "티커 넣기 등록"], ["관심종목 목록", "watch", "w:목록|wfBar", "정렬 묶음 메모 간단히 자세히"], ["적어 둔 값 백업 · 되살리기", "watch", "w:백업|bakBox", "복원 휴대폰 바꾸기 지난해 세금 값 작년 배당 양도 차익 해 바뀜 렌즈 카드 펼침 저장 이대로 맞음 옮기기 렌즈 순자산 비교 종목"], ["목록 내보내기", "watch", "s:#wxBox", "csv 엑셀 복사"], ["목록 가져오기", "watch", "s:#wiBox", "붙여넣기 한꺼번에"],
  ["종목 찾기", "explore", "x:list", "최신 거래일 종가로 보기 시장 탐색 새로 받기 최신 종가 받기 s&p 500 나스닥 100 시가총액 거르기 스크리너 찾은 종목 한눈에 오른 종목 수 내린 종목 수 가운데 값 등락 분포 막대 spy 보다 더 오른 종목 시장보다 강한 종목 지수 대비 차이 qqq 나스닥보다 강한 종목 soxx 반도체보다 더 오른 종목 견줄 기준 어느 섹터에 많나 어느 산업에 많나 섹터별 찾은 종목 수 비율 거래량까지 함께 보면 거래량 늘며 오른 종목 거래량 많이 실린 상승 하락 거래량 평소보다 많은 종목 흐름이 이어졌나 바뀌었나 흐름 바뀐 종목 내리다 오른 종목 오르다 내린 종목 계속 오른 종목 계속 내린 종목 반등 어느 회사가 끌었나 끌어올린 회사 끌어내린 회사 시가총액 가중 평균 기여도 대형주 빼면 내 관심종목은 어디쯤 내 종목 위치 같은 섹터에서 몇 번째 같은 산업 가운데 자리 목록에 없는 내 종목 자리 soxl ram net 어디쯤"], ["등락 흐름으로 종목 거르기", "explore", "x:flow", "모두 오른 종목 모두 내린 종목 5일 21일 등락률 반등 눌림 스크리너"], ["저장한 조건으로 종목 거르기", "explore", "x:saved", "내 조건 거르기 묶음 즐겨 쓰는 조건 스크리너 저장"], ["찾은 종목 목록 내보내기", "explore", "x:export", "목록 복사 글로 복사 csv 엑셀 표 티커 복사 스크리너 결과"], ["섹터 비교", "explore", "x:sector", "업종 산업"], ["상관계수, 직전 기간과 견주기", "compare", "x:corrview", "함께 움직인 정도 상관계수 표 달라진 만큼 같이 움직임 분산 correlation 변화"], ["비교 탭 등락률 표 내보내기", "compare", "x:cmpexport", "관심종목 수익률 복사 글로 복사 csv 엑셀 표 1일 5일 1개월 3개월"], ["낙폭 · 변동성 표 내보내기", "compare", "x:ddexport", "고점 대비 최대 낙폭 변동성 복사 글로 복사 csv 엑셀 표"], ["월별 수익률 표 내보내기", "compare", "x:monexport", "달마다 등락 월별 복사 글로 복사 csv 엑셀 표"], ["시장 · 섹터와 견주기 표 내보내기", "compare", "x:relexport", "베타 상관계수 섹터 대비 qqq 복사 글로 복사 csv 엑셀 표"], ["상관계수 표 내보내기", "compare", "x:correxport", "함께 움직인 정도 상관계수 쌍 목록 달라진 만큼 복사 글로 복사 csv 엑셀 표"], ["수익과 흔들림 표 내보내기", "compare", "x:rkrexport", "샤프 소르티노 변동성 최대 낙폭 기간 등락 복사 글로 복사 csv 엑셀 표"], ["실적 · 주가 배수 표 내보내기", "compare", "x:finexport", "재무 매출 순이익 이익률 per psr 분기별 흐름 복사 글로 복사 csv 엑셀 표"], ["날마다 등락 표 내보내기", "compare", "x:dayexport", "5거래일 등락 복사 글로 복사 csv 엑셀 표"], ["ADX 표 내보내기", "compare", "x:adxexport", "adx 추세 세기 dmi di 일봉 주봉 복사 글로 복사 csv 엑셀 표"], ["큰 등락 표 내보내기", "compare", "x:bmvexport", "크게 오른 날 크게 내린 날 급등 급락 뒤 복사 글로 복사 csv 엑셀 표"], ["다음 날 표 내보내기", "compare", "x:nxdexport", "다음 날 이어짐 되돌림 자기상관 분산비 복사 글로 복사 csv 엑셀 표"], ["분포 표 내보내기", "compare", "x:dstexport", "등락 분포 분위수 왜도 첨도 꼬리 기대 손실 복사 글로 복사 csv 엑셀 표"], ["24시간 등락 표 내보내기", "compare", "x:h24export", "24시간 등락 프리장 애프터 야간 복사 글로 복사 csv 엑셀 표", "비교 탭 \"24시간 등락\" 표에 실시간 시세가 들어와야 이 내보내기 단추가 보입니다. 그 표의 \"24시간 등락 받기\"를 먼저 눌러 주세요."], ["올해 · 분기 표 내보내기", "compare", "x:ytdexport", "올해 들어 ytd 분기별 등락 복사 글로 복사 csv 엑셀 표"], ["거래량 많은 날 표 내보내기", "compare", "x:vspexport", "거래량 많았던 날 급증 폭증 뒤 복사 글로 복사 csv 엑셀 표"], ["신고가 · 신저가 표 내보내기", "compare", "x:hlcexport", "신고가 신저가 52주 최고가 최저가 뒤 복사 글로 복사 csv 엑셀 표"], ["하루 폭 표 내보내기", "compare", "x:dpcexport", "하루 폭 고가 저가 마감 위치 atr 복사 글로 복사 csv 엑셀 표"], ["매달 나눠 샀다면 표 내보내기", "compare", "x:dccexport", "적립식 매달 나눠 사기 평균 단가 복사 글로 복사 csv 엑셀 표"], ["요즘 흔들림 표 내보내기", "compare", "x:vrcexport", "요즘 흔들림 변동성 몇 배 복사 글로 복사 csv 엑셀 표"], ["연속 오른 날 · 내린 날 표 내보내기", "compare", "x:stcexport", "연속 오른 날 내린 날 며칠째 복사 글로 복사 csv 엑셀 표"], ["들고 있었다면 표 내보내기", "compare", "x:hdcexport", "들고 있었다면 보유 기간 복사 글로 복사 csv 엑셀 표"], ["원화로 보면 표 내보내기", "compare", "x:krcexport", "원화 환율 환차익 복사 글로 복사 csv 엑셀 표"], ["섞어 담았다면 표 내보내기", "compare", "x:mxcexport", "섞어 담기 비중 포트폴리오 복사 글로 복사 csv 엑셀 표"], ["밤사이 · 장중 표 내보내기", "compare", "x:gpcexport", "밤사이 장중 갭 갭 메움 복사 글로 복사 csv 엑셀 표"], ["요일별 하루 등락 표 내보내기", "compare", "x:wkcexport", "요일별 월요일 금요일 하루 등락 복사 글로 복사 csv 엑셀 표"], ["한 주 단위 표 내보내기", "compare", "x:wycexport", "한 주 단위 주간 등락 복사 글로 복사 csv 엑셀 표"], ["나스닥이 내린 날 · 오른 날 표 내보내기", "compare", "x:udcexport", "나스닥 qqq 내린 날 오른 날 하락장 버틴 날 복사 글로 복사 csv 엑셀 표"], ["고점에서 떨어진 뒤 표 내보내기", "compare", "x:dfcexport", "고점 대비 하락 낙폭 되찾기 회복 복사 글로 복사 csv 엑셀 표"], ["섹터 · 테마 비교 표 내보내기", "explore", "x:secexport", "섹터 복사 테마 복사 글로 복사 csv 엑셀 표 업종 수익률 시장 폭 내보내기 날짜별 등락선 표 50일선 위 비율 복사 섹터별 폭 내보내기 테마별 폭 내보내기 섹터별 폭 날짜별 테마별 폭 날짜별 200일선 위 비율 복사"], ["시장 폭", "explore", "x:breadth", "몇 종목이 올랐나 오른 종목 비율 내린 종목 수 50일선 위 종목 비율 50일 평균선 위 섹터별 50일선 spy 와 엇갈린 날 지수만 오른 날 쏠림 breadth 등락 종목 수 등락선 누적 등락선 등락주선 ad 선 advance decline line spy 새 최고 함께 오른 종목"], ["섹터 · 테마별 폭", "explore", "x:secbreadth", "섹터별 50일선 위 비율 섹터별 200일선 위 비율 테마별 50일선 위 비율 테마별 200일선 200일 평균선 위 종목 비율 섹터 폭 테마 폭 어느 섹터가 넓게 버티나 반도체 폭 섹터별 시장 폭 섹터 폭 잇기 섹터 폭 최신 종가까지 새로 받기"], ["섹터 흐름", "explore", "x:secturn", "섹터 안의 회사 흐름 테마 안의 회사 그림 같은 섹터 회사 견주기 섹터보다 높은 회사 섹터 순환 섹터 로테이션 rotation 테마 흐름 앞 16거래일 최근 5거래일 전체보다 높은 섹터 낮다가 높아진 섹터 높다가 낮아진 섹터 돈이 옮겨간 섹터 점 그림 점 번호 가운데 넓혀 보기 점이 몰릴 때 확대 섹터 흐름 내보내기 복사 섹터 안의 회사 값 내보내기 회사별 등락 표 csv 복사"], ["시장 지도", "explore", "x:mktmap", "히트맵 트리맵 지도 한눈에 오른 종목 내린 종목 수 색 테마별 지도 테마 지도 거래량 지도 거래량 배수 거래 많은 종목"], ["테마별 비교", "explore", "x:theme", "반도체 소프트웨어 전력 테마"], ["ETF 종류별 비교", "explore", "x:etfkind", "etf 종류 상장지수펀드 레버리지 인버스 2배 3배 곱버스 채권 금 원자재 배당 etf 지수 추종 운용자산 aum 총보수 보수 수수료 같은 지수 한 번만 5거래일 21거래일 종류별 등락"],
  ["뉴스 목록", "news", "", "기사 속보"],
  ["렌즈 점검표", "lens", "", "규칙 다섯 렌즈"], ["렌즈 — 이익이 늘고 있나", "lens", "l:⓪", "기업 실적 eps"], ["렌즈 — 얼마나 걸 것인가", "lens", "l:⑤", "크기 비중 손절 포지션 수량"], ["렌즈 — 금리 국면", "lens", "l:⑦", "거시 국채 연준"], ["렌즈 — 변동성 환경", "lens", "l:⑧", "vix 옵션 싼가 비싼가"], ["렌즈 — 배수와 유형", "lens", "l:⑪", "per 밸류에이션 pe"], ["렌즈 — 매매 기록", "lens", "l:⑮", "매매일지 일지"], ["렌즈 — 세후로 보기", "lens", "l:⑰", "세금 양도세 종합과세 계좌 지난해 값 작년 해가 바뀌면 올해 새로 적기 판 기록에서 가져오기 올해 실현 차익 채우기 확정 손익 넣기 올해 받을 배당 채우기 산 기록에서 배당 가져오기 배당 자산 평가액 매입액 채우기 내 보유에서 가져오기 배당률 yoc 세금 카드와 다름 두 값 맞추기"],
  ["다가오는 일정", "calendar", "x:callist", "경제 지표 cpi fomc 연준 실적 발표일 휴장 배당락"], ["달력으로 보기", "calendar", "x:calmonth", "월간 캘린더"], ["일정 내보내기", "calendar", "x:calexport", "일정 복사 글로 복사 csv 엑셀 표 메모 이번 주 일정 실적 발표일 목록"],
  ["내 브리핑 요약", "report", "", "테마 순위 종목 후보 브리핑"],
  ["글자 크기 바꾸기", "", "x:textsize", "글씨 크게 키우기 작아요 안 보여요 폰트 글꼴 확대 보통 더 크게 차트 숫자 날짜"],
  ["장 시간표", "", "x:mktclock", "개장 시간 폐장 마감 시간 언제 열리나 몇 시 정규장 프리마켓 애프터마켓 휴장일 쉬는 날 조기 폐장 서머타임 한국시간 남은 시간 이번 주 큰 일정 발표 시각 cpi 고용보고서 fomc 몇 시 발표"], ["데이터 상태", "", "x:status", "시세 기준일 늦음 출처 장 상태"], ["빠진 거래일 이어 보기", "", "x:dayfill", "저장 일봉 늦음 최신 종가 채우기 멈춤 이어 붙이기"], ["용어 풀이", "", "x:gloss", "용어 뜻 사전 도움말 무슨 말 설명 단어 초보"]
].map((x, i) => ({ id: x[1] + ":" + x[0], name: x[0], tab: x[1], go: x[2], kw: x[3] || "", none: x[4] || "", i }));
// 자주 찾는 종목의 한글 이름(띄어쓰기 없이). 저장된 종목과 시장 탐색 목록에 있는 티커에만 쓰인다
const QF_KO = { NVDA: "엔비디아", TSLA: "테슬라", AAPL: "애플", MSFT: "마이크로소프트 마소", AMZN: "아마존", GOOGL: "구글 알파벳", GOOG: "구글 알파벳", META: "메타 페이스북", AVGO: "브로드컴", MU: "마이크론", ORCL: "오라클", CRWD: "크라우드스트라이크", NET: "클라우드플레어", LEN: "레나", RAM: "램 디램", SOXL: "속슬 반도체3배", QQQ: "큐큐큐 나스닥100", SPY: "스파이", NFLX: "넷플릭스", AMD: "에이엠디 암드", INTC: "인텔", QCOM: "퀄컴", PLTR: "팔란티어", ARM: "암홀딩스", ASML: "에이에스엠엘", LRCX: "램리서치", AMAT: "어플라이드머티어리얼즈", MRVL: "마벨", SMCI: "슈퍼마이크로", DELL: "델", IBM: "아이비엠", CRM: "세일즈포스", ADBE: "어도비", PANW: "팔로알토", COIN: "코인베이스", HOOD: "로빈후드", MSTR: "스트래티지 마이크로스트래티지", PYPL: "페이팔", UBER: "우버", ABNB: "에어비앤비", COST: "코스트코", WMT: "월마트", KO: "코카콜라", PEP: "펩시", MCD: "맥도날드", SBUX: "스타벅스", NKE: "나이키", DIS: "디즈니", JPM: "제이피모건", BAC: "뱅크오브아메리카", V: "비자", MA: "마스터카드", "BRK.B": "버크셔해서웨이", LLY: "일라이릴리", JNJ: "존슨앤드존슨", PFE: "화이자", UNH: "유나이티드헬스", XOM: "엑슨모빌", BA: "보잉", GE: "지이", CAT: "캐터필러", HD: "홈디포" };
const qfNorm = t => String(t == null ? "" : t).normalize("NFC").toLowerCase().replace(/[·,()'"“”]/g, " ").replace(/\s+/g, " ").trim();
// 낱말이 모두 들어 있는지(붙여 쓴 것도 찾는다: "평균단가" → "평균 단가")
const qfHas = (hay, words) => { const h = qfNorm(hay), j = h.replace(/ /g, ""); return words.every(w => h.includes(w) || j.includes(w)); };
// 종목 찾기. all = [{sym, name, saved}] → 잘 맞는 순. 점수 순위가 아니라 글자가 맞는 정도일 뿐이다
function qfSyms(all, q) {
  const n = qfNorm(q), j = n.replace(/ /g, ""), w = n.split(" "); if (!n) return [];
  const rank = x => { const s = x.sym.toLowerCase(), ko = (QF_KO[x.sym] || "").split(" ").filter(Boolean), nm = qfNorm(x.name);
    if (s === j || ko.includes(j)) return 0; if (s.startsWith(j)) return 1; if (ko.some(k => k.startsWith(j)) || nm.startsWith(n)) return 2;
    return j.length > 1 && (nm.split(" ").some(p => p.startsWith(w[0])) && w.every(k => nm.includes(k)) || ko.some(k => k.includes(j))) ? 3 : -1; };
  return all.map((x, i) => ({ x, i, r: rank(x) })).filter(o => o.r >= 0).sort((a, b) => a.r - b.r || (b.x.saved ? 1 : 0) - (a.x.saved ? 1 : 0) || a.i - b.i).map(o => o.x);
}
// 기능 찾기: 이름이 맞는 것이 먼저, 다른 말·탭 이름으로 맞는 것이 다음
function qfFeats(list, q) {
  const w = qfNorm(q).split(" ").filter(Boolean); if (!w.length) return [];
  return list.map(f => { const j = qfNorm(f.name).replace(/ /g, ""), r = j.startsWith(w.join("")) ? 0 : qfHas(f.name, w) ? 1 : qfHas(f.name + " " + f.kw + " " + (QF_TABS[f.tab] || "") + " 탭", w) ? 2 : -1; return { f, r }; })
    .filter(o => o.r >= 0).sort((a, b) => a.r - b.r || a.f.i - b.f.i).map(o => o.f);
}
// 적은 글 전체 → {syms, feats, sym}. 낱말 하나가 저장된 종목과 정확히 맞고 나머지가 차트 탭 기능과 맞으면 sym 에 그 종목
function qfAsk(all, list, q) {
  const w = qfNorm(q).split(" ").filter(Boolean), out = { syms: qfSyms(all, q), feats: qfFeats(list, q), sym: "" };
  if (w.length < 2) return out;
  for (let i = 0; i < w.length; i++) {
    const hit = all.find(x => x.saved && (x.sym.toLowerCase() === w[i] || (QF_KO[x.sym] || "").split(" ").includes(w[i]))); if (!hit) continue;
    const f = qfFeats(list.filter(x => x.tab === "chart"), w.filter((_, k) => k !== i).join(" "));
    if (f.length) return { syms: out.syms.length ? out.syms : [hit], feats: f, sym: hit.sym };
  }
  return out;
}
// 최근 간 곳: 맨 앞에 넣고 겹침은 없애고 6개까지
function qfRecent(list, id) { return [id].concat((Array.isArray(list) ? list : []).filter(x => typeof x === "string" && x !== id)).slice(0, 6); }
// 2026-12-28 10:50: 바로가기 줄 버튼을 누른 뒤 그 칸 안 아래쪽 부분까지 더 내려가야 하는 칸 → 그 일을 맡는 window 함수 이름(sym 을 받아 자리 맞춤 · 테두리를 하고, 그 부분이 없으면 false).
// 함수가 없거나 false 면 예전처럼 칸 맨 위 + 칸 테두리. 지금은 "실적 발표 앞뒤 흐름" → earncmp.js emcLandFlow(칸 #chartEm 안 #chartEpa)
const QF_AFTER = { "chart:실적 발표 앞뒤 흐름": "emcLandFlow" };
// 시험용: QF_AFTER 의 id 가 QF_LIST 에 있고 바로가기 줄("j:") 칸인지 → 문제 목록(빈 배열이면 통과)
function qfAfterCheck(list, after) {
  return Object.keys(after || {}).filter(id => { const f = (list || []).find(x => x.id === id); return !f || f.go.slice(0, 2) !== "j:" || typeof after[id] !== "string" || !after[id]; });
}
// 2026-12-28 11:10: 칸 안 아래쪽 부분 → 그 칸(바로가기 줄 "j:" 의 선택자) 안에서 찾을 선택자. 다른 파일을 고치지 않고 이 파일 안에서 자리 맞춤 · 테두리를 한다(QF_AFTER 와 겹치면 QF_AFTER 가 먼저)
const QF_INNER = {
  "chart:오늘 움직임, 시장 몫과 종목 몫": "p.mvh",          // movesize.js part() 의 첫 줄 "… 움직임, 나스닥(QQQ)과 종목 몫"
  "chart:쓸 돈으로 몇 주 살 수 있나": ".avbud",            // avgcalc.js "쓸 돈으로 몇 주?" 상자
  "chart:더 사면 보유 전체의 흔들림은": "#avcShake",        // avgcalc.js 흔들림 부분(더 살 주식 수를 적었을 때만)
  "chart:새로 사면 보유 전체의 흔들림은": "#avcShake",
  "chart:살 종목이 지금 보유와 함께 움직인 정도": "#avcMate", // avgcalc.js "…와 얼마나 함께 움직였나"
  // 2026-12-28 11:31: 관심종목 탭 "일부만 판다면"(#hsell, holdsell.js) 안 두 부분. "안<바깥" = 안 선택자를 찾아 그것을 감싼 바깥 선택자(qfPart)
  "watch:받고 싶은 돈으로 몇 주 팔까": "#slpWant<.slwt",     // "받고 싶은 돈으로 몇 주?" 입력칸과 결과(div.slwt)
  "watch:판 돈으로 다른 종목을 산다면": "#slpSwap<.slwt"      // "판 돈으로 다른 종목을 산다면?" 고르기와 결과 — 팔 주 수를 적어야 보인다
};
// 시험용: QF_INNER 의 id 가 QF_LIST 의 "j:" 칸이고, 선택자가 비지 않았고 그 칸 자신과 다르고, QF_AFTER 와 겹치지 않는지 → 문제 목록(빈 배열이면 통과)
// 2026-12-28 11:31: "j:" 말고 비교 탭 "c:" · 관심종목 탭 "w:" 칸도 된다(그 칸 선택자는 "#" + id). "안<바깥" 은 양쪽이 다 비지 않아야 한다
function qfInnerCheck(list, inner, after) {
  return Object.keys(inner || {}).filter(id => { const f = (list || []).find(x => x.id === id), v = (inner || {})[id], k = f ? f.go.slice(0, 2) : "";
    if (!f || !["j:", "c:", "w:"].includes(k) || typeof v !== "string" || !v.trim() || Object.prototype.hasOwnProperty.call(after || {}, id)) return true;
    const card = qfCardSel(f.go), p = v.split("<").map(x => x.trim());
    return !card || p.length > 2 || p.some(x => !x) || p.includes(card); });
}
// 찾기 항목의 가는 법(go) → 그 칸의 선택자("j:이름|#칸" → "#칸", "c:이름|id" · "w:이름|id" → "#id"), 다른 가는 법이면 ""
function qfCardSel(go) {
  const k = String(go || "").slice(0, 2), sel = (String(go || "").split("|")[1] || "").trim(); if (!sel) return "";
  return k === "j:" ? sel : k === "c:" || k === "w:" ? "#" + sel : "";
}
// 칸(card 요소) 안의 그 부분 → 요소 | null. "안<바깥" 이면 안 선택자로 찾은 것을 감싼 바깥 선택자(칸 안에 있을 때만). 선택자가 틀려도 null
function qfPart(card, inSel) {
  if (!card || typeof card.querySelector !== "function" || typeof inSel !== "string") return null;
  const p = inSel.split("<").map(x => x.trim());
  try {
    const x = card.querySelector(p[0]); if (!x || p.length < 2) return x || null;
    const o = typeof x.closest === "function" ? x.closest(p[1]) : null;
    return o && (o === card || (typeof card.contains === "function" && card.contains(o))) ? o : null;
  } catch (e) { return null; }
}
// 그 부분의 윗변(top, 화면 기준)을 따라오는 줄(bar 높이) 바로 아래 6px 에 놓을 스크롤 값 → 숫자 | null(이미 거기면 · 값이 이상하면). 0 ~ max 로 자른다
function qfLandAt(top, bar, y, max) {
  if (![top, bar, y, max].every(v => typeof v === "number" && isFinite(v))) return null;
  const to = Math.max(0, Math.min(Math.max(0, max), Math.round(y + top - bar - 6)));
  return Math.abs(to - y) < 4 ? null : to;
}
if (typeof module !== "undefined") module.exports = { QF_LIST, QF_KO, QF_TABS, QF_AFTER, QF_INNER, qfNorm, qfSyms, qfFeats, qfAsk, qfRecent, qfAfterCheck, qfInnerCheck, qfLandAt, qfCardSel, qfPart };

if (typeof document !== "undefined" && typeof showTab === "function") (function () {
  const KEY = "quick-find-recent", MAXS = 6, $id = id => document.getElementById(id);
  const mk = (to, tag, text, cls) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; if (to) to.appendChild(x); return x; };
  const recent = () => { try { const j = JSON.parse(localStorage.getItem(KEY)); return Array.isArray(j) ? j.filter(x => typeof x === "string") : []; } catch (e) { return []; } };
  const keep = id => { try { localStorage.setItem(KEY, JSON.stringify(qfRecent(recent(), id))); } catch (e) { /* 기억만 못 함 */ } };
  const head = document.querySelector(".top"); if (!head) return;
  const st = document.createElement("style");
  st.textContent = ".qfopen{min-height:40px;padding:6px 16px;border-radius:999px;border:1px solid var(--soft);font-size:13px;font-weight:600;margin-left:auto}.top .qfopen{margin-top:-6px;margin-bottom:-6px}"
    + "#qfFloat{position:fixed;bottom:calc(16px + env(safe-area-inset-bottom,0px));z-index:40;min-height:44px;background:var(--panel);margin:0}#qfFloat[hidden]{display:none}"
    + "#qfBox{position:fixed;inset:0;width:100%;height:100%;height:100dvh;max-width:none;max-height:none;margin:0;padding:0;border:0;background:var(--bg);color:var(--ink)}#qfBox[open]{display:flex;flex-direction:column}#qfBox::backdrop{background:rgba(0,0,0,.6)}"
    + "#qfForm{display:flex;gap:8px;padding:12px 16px;border-bottom:1px solid var(--line);flex:0 0 auto}#qfIn{flex:1 1 auto;min-width:0;font:inherit;font-size:16px;color:var(--ink);background:var(--panel);border:1px solid var(--line);border-radius:12px;padding:10px 12px;min-height:44px}#qfIn::placeholder{color:var(--muted)}#qfIn:focus-visible{outline:2px solid var(--ma20);outline-offset:1px}#qfForm .wbtn{min-height:44px;flex:0 0 auto}"
    + "#qfOut{flex:1 1 auto;overflow-y:auto;overscroll-behavior:contain;padding:4px 16px 32px}#qfOut h2{margin:16px 0 4px;font-size:13px;font-weight:600;color:var(--soft)}#qfOut p{margin:12px 0 0;font-size:13px;color:var(--soft)}#qfOut ul{list-style:none;margin:0;padding:0}#qfOut li{display:flex;align-items:center;gap:8px;border-bottom:1px solid var(--line)}"
    + ".qfgo{flex:1 1 auto;min-width:0;min-height:46px;padding:8px 0;display:flex;align-items:center;justify-content:space-between;gap:10px;text-align:left;font-size:14.5px}.qfgo span{min-width:0;overflow-wrap:anywhere}.qfgo b{font-weight:600;margin-right:6px}.qfgo small{flex:0 0 auto;font-size:12px;color:var(--muted)}.qfmap{display:flex;flex-wrap:wrap;gap:8px;padding-top:4px}.qfmap .wbtn{white-space:normal;text-align:left}.qfgo:active{background:var(--panel)}#qfOut li .wbtn{flex:0 0 auto}"
    + "#qfSay{position:fixed;left:16px;right:16px;bottom:calc(72px + env(safe-area-inset-bottom,0px));z-index:45;max-width:560px;margin:0 auto;background:var(--panel);border:1px solid var(--ma5);border-radius:14px;padding:12px 14px;font-size:13.5px}#qfSay[hidden]{display:none}"
    + ".qfhit{outline:2px solid var(--ma20)!important;outline-offset:3px}@media (min-width:700px){#qfBox{inset:6vh auto auto 50%;transform:translateX(-50%);width:640px;height:80vh;border:1px solid var(--line);border-radius:16px}}";
  document.head.appendChild(st);
  const open = mk(head, "button", "찾기", "qfopen"); open.type = "button"; open.setAttribute("aria-haspopup", "dialog"); open.setAttribute("aria-label", "종목·기능 찾기");
  const box = mk(document.body, "dialog"); box.id = "qfBox"; box.setAttribute("aria-label", "종목·기능 찾기");
  const form = mk(box, "form"), inp = mk(form, "input"), shut = mk(form, "button", "닫기", "wbtn"), out = mk(box, "div"); form.id = "qfForm"; out.id = "qfOut"; form.autocomplete = "off";
  inp.id = "qfIn"; inp.type = "search"; inp.maxLength = 40; inp.placeholder = "예: 세금, 마이크론, MU 낙폭"; inp.enterKeyHint = "go"; inp.spellcheck = false; inp.setAttribute("aria-label", "찾을 종목이나 기능"); shut.type = "button";
  const say = mk(document.body, "div"); say.id = "qfSay"; say.hidden = true; say.setAttribute("role", "status");
  let first = null, sayT = 0, run = 0;
  // 찾을 종목: 저장된 시세가 있는 종목(내 순서) + 시장 탐색 목록(explore.js 가 읽어 둔 것)
  function symsAll() {
    const has = typeof books !== "undefined" ? books : {}, mine = typeof stripOrder === "function" ? stripOrder() : [], seen = new Set(), L = [], uni = typeof X !== "undefined" && X.data ? X.data.items : [];
    const add = (sym, name, saved) => { if (seen.has(sym)) return; seen.add(sym); L.push({ sym, name: name || "", saved }); };
    mine.concat(Object.keys(has)).forEach(s => { if (has[s]) add(s, has[s].name, true); }); uni.forEach(x => add(x.sym, x.name, false)); return L;
  }
  const none = f => f.none || (f.tab === "lens" ? "렌즈 탭 자료를 받지 못해 이 카드가 아직 없습니다. 렌즈 탭 안내를 확인해 주세요." : "지금은 이 칸이 보이지 않습니다. 자료가 아직 안 읽혔거나 이 종목에는 없는 칸입니다.");
  function row(ul, f, sym) {
    const li = mk(ul, "li"), b = mk(li, "button", null, "qfgo"); b.type = "button"; const t = mk(b, "span"); if (sym) mk(t, "b", sym); t.appendChild(document.createTextNode(f.name)); mk(b, "small", f.tab ? QF_TABS[f.tab] + " 탭" : "맨 위");
    const act = () => goFeat(f, sym); b.addEventListener("click", act); if (!first) first = act;
    if (window.favStar) window.favStar(li, (sym ? sym + ">" : "") + f.id, paint);   // 즐겨찾기 ☆ (favbar.js)
  }
  function symRow(ul, x) {
    const li = mk(ul, "li"), b = mk(li, "button", null, "qfgo"); b.type = "button"; const t = mk(b, "span"); mk(t, "b", x.sym, "num"); t.appendChild(document.createTextNode(x.name)); mk(b, "small", x.saved ? "차트" : "기업 정보");
    const act = () => goSym(x.sym, x.saved ? "chart" : "co"); b.addEventListener("click", act); if (!first) first = act;
    if (x.saved) { const c = mk(li, "button", "기업 정보", "wbtn"); c.type = "button"; c.addEventListener("click", () => goSym(x.sym, "co")); if (window.favStar) window.favStar(li, "sym:" + x.sym, paint); }
  }
  const sec = title => { mk(out, "h2", title); return mk(out, "ul"); };
  function paint() {
    const q = inp.value; out.textContent = ""; first = null; out.scrollTop = 0;
    if (!qfNorm(q)) {
      if (window.favPanel) window.favPanel(out, paint, symsAll().filter(x => x.saved).map(x => x.sym));   // 맨 위 "즐겨찾기" (favbar.js)
      const all = symsAll(), R = recent().map(id => (id.startsWith("sym:") ? { s: all.find(x => x.sym === id.slice(4)) } : { f: QF_LIST.find(f => f.id === id) })).filter(x => x.s || x.f);
      if (R.length) { const ul = sec("최근에 간 곳"); R.forEach(x => (x.s ? symRow(ul, x.s) : row(ul, x.f, ""))); }
      Object.keys(QF_TABS).concat("").forEach(t => { const L = QF_LIST.filter(f => f.tab === t); if (!L.length) return;
        mk(out, "h2", !t ? "모든 탭" : QF_TABS[t] + " 탭" + (t === "chart" && state.sym ? " · 지금 종목 " + state.sym : "")); const d = mk(out, "div", null, "qfmap"); L.forEach(f => { const b = mk(d, "button", f.name, "wbtn"); b.type = "button"; if (!(window.favChip && window.favChip(b, f.id, paint))) b.addEventListener("click", () => goFeat(f, "")); }); });
      first = null; return;   // 빈 칸에서 Enter 를 눌러도 아무 데도 가지 않는다
    }
    const A = qfAsk(symsAll(), QF_LIST, q);
    const syms = () => { if (!A.syms.length) return; const ul = sec("종목" + (A.syms.length > MAXS ? " · " + A.syms.length + "개 중 " + MAXS + "개" : "")); A.syms.slice(0, MAXS).forEach(x => symRow(ul, x));
      if (A.syms.length > MAXS) { const li = mk(ul, "li"), b = mk(li, "button", null, "qfgo"); b.type = "button"; mk(b, "span", "시장 탐색 탭에서 모두 보기"); b.addEventListener("click", () => { done(); showTab("explore"); exploreMode("list"); const i = $id("xQuery"); i.value = q; i.dispatchEvent(new Event("input", { bubbles: true })); scrollTo({ top: 0 }); }); } };
    const feats = () => { if (!A.feats.length) return; const ul = sec(A.sym ? A.sym + " 차트 탭에서" : "기능 · " + A.feats.length + "개"); A.feats.forEach(f => row(ul, f, A.sym)); };
    if (A.sym) { feats(); syms(); } else { syms(); feats(); }
    let gl = 0; try { gl = typeof window.glsHits === "function" ? window.glsHits(out, q, done) : 0; } catch (e) { /* 용어 뜻만 못 보임 */ }   // 용어 풀이(glossary.js)
    if (!A.syms.length && !A.feats.length && !gl) { mk(out, "p", "“" + q.trim() + "” 에 맞는 종목이나 기능이 없습니다. 짧은 낱말로 바꿔 보세요(예: 배당, 환율, 낙폭)."); mk(out, "p", "종목은 저장된 종목과 시장 탐색 목록(S&P 500·나스닥 100·큰 ETF) 안에서만 찾습니다."); }
    else if (typeof X !== "undefined" && !X.data) mk(out, "p", X.failed ? "시장 탐색 목록을 읽지 못해 저장된 종목만 찾았습니다." : "시장 탐색 목록을 읽는 중 — 곧 더 많은 종목이 나옵니다.");
  }
  function show(pick) {   // pick === true 면 즐겨찾기 고르는 모습으로(자판이 올라와 목록을 가리지 않게 입력칸에 초점을 두지 않는다)
    if (box.open) return; if (window.favPick) window.favPick(pick === true); say.hidden = true; inp.value = ""; paint(); if (typeof box.showModal === "function") box.showModal(); else box.setAttribute("open", ""); (pick === true ? shut : inp).focus();
    if (typeof X !== "undefined" && !X.data && typeof loadUniverse === "function") loadUniverse().then(() => { if (box.open && qfNorm(inp.value)) paint(); }).catch(() => {});
  }
  function done() { if (box.open) { if (typeof box.close === "function") box.close(); else box.removeAttribute("open"); } }
  function tell(t) { (box.open ? box : document.body).appendChild(say); say.textContent = t; say.hidden = false; clearTimeout(sayT); sayT = setTimeout(() => { say.hidden = true; }, 7000); }
  function goSym(sym, how) { keep("sym:" + sym); done(); run++; if (how === "chart") openChart(sym); else openCompany(sym); }

  const byTitle = (sel, t) => [...document.querySelectorAll(sel)].find(x => x.offsetHeight && (x.getAttribute("aria-label") === t || x.textContent.trim().startsWith(t))) || null;
  const seen = q => { const x = document.querySelector(q); return x && x.offsetHeight ? x : null; };
  const press = b => { if (b) b.click(); return !!b; };
  const openExp = id => { const b = $id(id); if (!b || b.closest("[hidden]")) return null; if (b.getAttribute("aria-expanded") === "false") b.click(); return b; };   // cmpexport.js 의 단추
  const expIn = (box, btn) => { ["cmhReveal", "cfReveal"].forEach(n => { if (typeof window[n] === "function") try { window[n](box); } catch (e) { /* 감춘 표 · 접힌 표를 이번에만 보이게 */ } }); const b = $id(btn); return b && b.offsetHeight ? openExp(btn) : null; };   // 표 안에 든 내보내기 단추. 아직 안 보이면 null → 잠시 뒤 다시
  const ACT = {
    list: () => { exploreMode("list"); return $id("xForm"); }, saved: () => { exploreMode("list"); const b = $id("xsvBox"); return b && !b.hidden ? b : $id("xForm"); }, export: () => { exploreMode("list"); const b = $id("xexBtn"); if (b && !b.closest("[hidden]") && b.getAttribute("aria-expanded") === "false") b.click(); return b && !b.closest("[hidden]") ? b : $id("xForm"); }, flow: () => { exploreMode("list"); if (window.xfdReveal) window.xfdReveal(); return $id("xFlowBox") || $id("xForm"); }, secexport: () => { exploreMode("sector"); const b = $id("sexBtn"); if (b && !b.closest("[hidden]") && b.getAttribute("aria-expanded") === "false") b.click(); return b && !b.closest("[hidden]") ? b : $id("xSecView"); }, cmpexport: () => openExp("cxpRetBtn"), calexport: () => openExp("calexBtn"), divyear: () => { const h = document.querySelector("#htsm .tsh"); if (h && h.getAttribute("aria-expanded") === "false") h.click(); const y = $id("htsmDivY"); if (y) y.open = true; return y || $id("htsm"); }, symcost: () => { const h = document.querySelector("#htsm .tsh"); if (h && h.getAttribute("aria-expanded") === "false") h.click(); const y = $id("scfRow"); return y && y.isConnected ? y : $id("htsm"); }, sumexport: () => { const h = document.querySelector("#htsm .tsh"); if (h && h.getAttribute("aria-expanded") === "false") h.click(); return openExp("sxpBtn"); }, boughteach: () => { const h = document.querySelector("#hblog .byh"); if (h && h.getAttribute("aria-expanded") === "false") h.click(); return $id("hblEach"); }, boughtpaste: () => { const h = document.querySelector("#hblog .byh"); if (h && h.getAttribute("aria-expanded") === "false") h.click(); return openExp("bimBtn"); }, boughtexport: () => { const h = document.querySelector("#hblog .byh"); if (h && h.getAttribute("aria-expanded") === "false") h.click(); return openExp("bxpBtn"); }, hcalpart: () => { const h = document.querySelector("#hcal .cah"); if (h && h.getAttribute("aria-expanded") === "false") h.click(); const b = $id("hcpBox"); return b && b.dataset.ready && !b.closest("[hidden]") ? b : null; }, hcaldiv: () => { const h = document.querySelector("#hcal .cah"); if (h && h.getAttribute("aria-expanded") === "false") h.click(); const b = $id("hcdBox"); return b && b.dataset.ready && !b.closest("[hidden]") ? b : null; }, hcalevt: () => { const h = document.querySelector("#hcal .cah"); if (h && h.getAttribute("aria-expanded") === "false") h.click(); const b = $id("hceBox"); return b && b.dataset.ready && !b.closest("[hidden]") ? b : null; }, hcalexport: () => { const h = document.querySelector("#hcal .cah"); if (h && h.getAttribute("aria-expanded") === "false") h.click(); return openExp("hcxBtn"); }, benchexport: () => { const h = document.querySelector("#hbvs .bvh"); if (h && h.getAttribute("aria-expanded") === "false") h.click(); return openExp("bxvBtn"); }, soldpick: () => { const h = document.querySelector("#hslog .sgh"); if (h && h.getAttribute("aria-expanded") === "false") h.click(); return $id("hslPick"); }, pricecheck: () => { [".byh", ".sgh"].forEach(q => { const h = document.querySelector((q === ".byh" ? "#hblog " : "#hslog ") + q); if (h && h.getAttribute("aria-expanded") === "false" && /확인할 기록/.test(h.parentNode.textContent)) h.click(); }); return $id("pck-buy") || $id("pck-sell"); }, soldstat: () => { const h = document.querySelector("#hslog .sgh"); if (h && h.getAttribute("aria-expanded") === "false") h.click(); return $id("slsHead"); }, soldswap: () => { const h = document.querySelector("#hslog .sgh"); if (h && h.getAttribute("aria-expanded") === "false") h.click(); return $id("swpHead"); }, soldpaste: () => { const h = document.querySelector("#hslog .sgh"); if (h && h.getAttribute("aria-expanded") === "false") h.click(); return openExp("smpBtn"); }, soldexport: () => { const h = document.querySelector("#hslog .sgh"); if (h && h.getAttribute("aria-expanded") === "false") h.click(); return openExp("slxBtn"); }, dayexport: () => expIn("cmpDgrBox", "cxpDayBtn"), ddexport: () => expIn("cmpDdBox", "cxpDdBtn"), corrview: () => { expIn("cmpRelBox", ""); const b = $id("cmpCorrView"); return b && b.offsetHeight ? b : null; }, relexport: () => expIn("cmpRelBox", "cxpRelBtn"), correxport: () => expIn("cmpRelBox", "cxpCorrBtn"), rkrexport: () => expIn("cmpRkrBox", "cxpRkrBtn"), mvpexport: () => expIn("cmpMpcBox", "cxpMvpBtn"), cdlexport: () => expIn("cmpCdlBox", "cxpCdlBtn"), mavexport: () => expIn("cmpMavBox", "cxpMavBtn"), mcxexport: () => expIn("cmpMcxBox", "cxpMcxBtn"), zonexport: () => expIn("cmpZonBox", "cxpZonBtn"), flpexport: () => expIn("cmpFlpBox", "cxpFlpBtn"), emvexport: () => expIn("cmpEmBox", "cxpEmvBtn"), avxexport: () => expIn("cmpAvxBox", "cxpAvxBtn"), tgdexport: () => expIn("cmpTgdBox", "cxpTgdBtn"), trlexport: () => expIn("cmpTrlBox", "cxpTrlBtn"), finexport: () => expIn("cmpFinBox", "cxpFinBtn"), monexport: () => expIn("cmpMonBox", "cxpMonBtn"),
    // 2026-12-31 08:10: 비교 탭 표 내보내기 20칸(cmpexport.js put 의 adx … dfc) — 찾기에 없던 것. 표 안 단추를 펼친다
    adxexport: () => expIn("cmpAdxBox", "cxpAdxBtn"), bmvexport: () => expIn("cmpBmvBox", "cxpBmvBtn"), nxdexport: () => expIn("cmpNxdBox", "cxpNxdBtn"), dstexport: () => expIn("cmpRtdBox", "cxpDstBtn"), h24export: () => expIn("cmp24Box", "cxpH24Btn"), ytdexport: () => expIn("cmpYtdBox", "cxpYtdBtn"), vspexport: () => expIn("cmpVspBox", "cxpVspBtn"), hlcexport: () => expIn("cmpHilBox", "cxpHlcBtn"), dpcexport: () => expIn("cmpDrgBox", "cxpDpcBtn"), dccexport: () => expIn("cmpDcaBox", "cxpDccBtn"), vrcexport: () => expIn("cmpVrlBox", "cxpVrcBtn"), stcexport: () => expIn("cmpStkBox", "cxpStcBtn"), hdcexport: () => expIn("cmpHoldBox", "cxpHdcBtn"), krcexport: () => expIn("cmpKrwBox", "cxpKrcBtn"), mxcexport: () => expIn("cmpMixBox", "cxpMxcBtn"), gpcexport: () => expIn("cmpGapBox", "cxpGpcBtn"), wkcexport: () => expIn("cmpWkdBox", "cxpWkcBtn"), wycexport: () => expIn("cmpWkyBox", "cxpWycBtn"), udcexport: () => expIn("cmpUdBox", "cxpUdcBtn"), dfcexport: () => expIn("cmpDfpBox", "cxpDfcBtn"), breadth: () => { exploreMode("sector"); return $id("brdBox") || $id("xSecView"); }, secbreadth: () => { exploreMode("sector"); return $id("sbwBox") || $id("xSecView"); }, secturn: () => { exploreMode("sector"); return $id("sctBox") || $id("xSecView"); }, mktmap: () => { exploreMode("sector"); return $id("mktMap") || $id("xSecView"); }, sector: () => { exploreMode("sector"); const b = $id("sView"); if (b) press(b.querySelector('[data-sview="sector"]')); return $id("xSecView"); },
    theme: () => { exploreMode("sector"); const b = $id("sView"); if (!b) return null; press(b.querySelector('[data-sview="theme"]')); return $id("tBox"); },
    etfkind: () => { exploreMode("sector"); const v = $id("sView"), b = v && v.querySelector('[data-sview="etf"]'); if (!b) return null; press(b); const k = $id("ekBox"); return k && !k.hidden ? k : null; },   // etfkind.js — "섹터 비교" 보기의 셋째 단추(2026-12-27 21:51)
    callist: () => (press(document.querySelector('#calBody [data-calview="list"]')) ? $id("calBody") : null), calmonth: () => (press(document.querySelector('#calBody [data-calview="month"]')) ? $id("calBody") : null),
    status: () => { if (window.tpbReveal) window.tpbReveal(); const b = $id("dsBtn"); if (!b || b.hidden) return null; if (b.getAttribute("aria-expanded") !== "true") b.click(); return b; },
    buyplan: () => { ["cthReveal", "cfReveal"].forEach(n => { if (typeof window[n] === "function") try { window[n]("chartAvc"); } catch (e) { /* 접힌 칸을 이번에만 펼친다 */ } }); if (window.bplPaint) window.bplPaint(); const b = $id("avcPlan"); return b && b.offsetHeight ? b : null; },   // buyplan.js
    buypath: () => { const h = document.querySelector("#hbvs .bvh"); if (h && h.offsetHeight && h.getAttribute("aria-expanded") === "false") h.click(); const b = $id("hbvsPath"); return b && b.offsetHeight ? b : null; },   // buybench.js
    symcopy: () => (typeof window.sycOpen === "function" ? window.sycOpen() : null),   // symcopy.js
    watchcopy: () => (typeof window.wacOpen === "function" ? window.wacOpen() : null),   // watchcopy.js
    textsize: () => $id("tszBtn"),   // textsize.js
    mktclock: () => { if (window.tpbReveal) window.tpbReveal(); const b = $id("mkcBtn"); if (!b || b.hidden) return null; if (b.getAttribute("aria-expanded") !== "true") b.click(); return b; },   // mktclock.js
    dayfill: () => { if (window.tpbReveal) window.tpbReveal(); const b = $id("dyfBar"); return b && !b.hidden ? b : null; },   // dayfill.js — 빠진 날이 없으면 칸이 없다
    gloss: () => { if (typeof window.glsOpen !== "function") return null; window.glsOpen(""); return head; }   // 용어 풀이(glossary.js) — 화면 위에 뜨는 창이라 자리를 옮기지 않는다
  };
  // 칸이 그려질 때까지 최대 5초 기다렸다가 간다. 그사이 사람이 화면을 만지면 그만둔다
  function goFeat(f, sym) {
    keep(f.id); done(); const me = ++run, t0 = Date.now(); let halt = false;
    if (sym && state.sym !== sym) openChart(sym); if (f.tab && currentTab !== f.tab) showTab(f.tab);
    const kind = f.go.slice(0, 2), [arg, sel] = f.go.slice(2).split("|"), ev = ["wheel", "touchstart", "pointerdown"], quit = () => { halt = true; }, off = () => ev.forEach(n => removeEventListener(n, quit));
    ev.forEach(n => addEventListener(n, quit, { passive: true }));
    if (!f.go) { off(); scrollTo({ top: 0 }); return; }
    if (kind === "j:" && sel && sel.charAt(0) === "#" && typeof window.cthReveal === "function") { try { window.cthReveal(sel.slice(1)); } catch (e) { /* charthide.js 가 감춘 차트 칸을 이번에만 보이게 */ } }
    if (kind === "c:" && typeof window.cmhReveal === "function") { try { window.cmhReveal(sel); } catch (e) { /* cmphide.js 가 감춘 표를 이번에만 보이게 */ } }
    const find = () => (kind === "j:" ? seen(sel) : kind === "c:" || kind === "w:" ? seen("#" + sel) : kind === "s:" ? seen(arg) : kind === "o:" ? byTitle("#odds > .odds", arg) : kind === "l:" ? byTitle("#lensBody .lcard", arg) : null);
    const wait = () => {
      if (me !== run || halt || f.tab && currentTab !== f.tab) return off();
      let el = null; try { if (!(sym && state.sym !== sym) && !(typeof cardsStep !== "undefined" && cardsStep === 1)) el = kind === "x:" ? ACT[arg]() : find(); } catch (e) { /* 아직 안 그려짐 */ }
      if (!el) { if (Date.now() - t0 > 5000) { off(); tell(f.name + " — " + none(f)); } else setTimeout(wait, 120); return; }
      off();
      if (kind === "x:" && arg === "gloss") return;
      // 바로가기 줄이 있는 칸은 그 버튼을 대신 누른다 → 접힌 칸 펼치기·자리 맞춤·표시를 그 줄이 하던 대로 한다
      const bar = kind === "j:" ? "#uiJump [data-jump=\"" : kind === "c:" ? "#cmpJump [data-cjump=\"" : kind === "w:" ? "#watchJump [data-wjump=\"" : "";
      if (bar && press(document.querySelector(bar + arg + "\"]"))) {
        const af = QF_AFTER[f.id] && window[QF_AFTER[f.id]]; let landed = false;
        if (typeof af === "function") { try { landed = af(state.sym) === true; } catch (e) { /* 맡은 파일이 실패하면 칸 맨 위 그대로 */ } }
        else if (QF_INNER[f.id] && qfCardSel(f.go)) { landIn(f, qfCardSel(f.go), QF_INNER[f.id]); return; }
        if (!landed) flash(find); return;
      }
      if (kind === "l:") unfoldLens(find, me);
      if (kind === "x:" && arg === "textsize") { scrollTo({ top: 0 }); return flash(() => el); }
      if (kind === "x:") { const top = arg === "status" || arg === "mktclock" ? () => box : null; if (top || !el) { scrollTo({ top: 0 }); return flash(() => el); } }
      aim(() => (kind === "x:" ? el : find()), me); flash(kind === "x:" ? () => null : find);
    };
    wait();
  }
  // 2026-12-28 11:10: 칸 안 아래쪽 부분(QF_INNER)으로. 바로가기 줄이 칸을 화면 위로 맞추는 동안(ui.js jumpAim — 0.6초 제자리 · 3초에 끝남) 기다렸다가,
  // 칸 윗변이 0.9초 그대로이거나 3.5초가 지나면 그 부분을 따라오는 줄 바로 아래로 한 번 옮기고 2.4초 테두리(flash). 그때 그 부분이 없거나 감춰져 있으면 칸 테두리 + 안내 글(none).
  // 사람이 화면을 만지면(wheel · touchstart · keydown · pointerdown) 그만둔다. 칸은 자료가 올 때 다시 그려지므로 그 부분은 매번 다시 찾는다
  function landIn(f, card, inSel) {
    const me = run, t0 = Date.now(), ev = ["wheel", "touchstart", "keydown", "pointerdown"]; let top = null, still = t0, stop = false;
    const quit = () => { stop = true; }, end = () => ev.forEach(n => removeEventListener(n, quit)); ev.forEach(n => addEventListener(n, quit, { passive: true }));
    const cardEl = () => seen(card), part = () => { const x = qfPart(document.querySelector(card), inSel); return x && x.offsetHeight ? x : null; };
    const step = () => {
      if (me !== run || stop || f.tab && currentTab !== f.tab) return end();
      const c = document.querySelector(card); if (!c) { end(); return tell(f.name + " — " + none(f)); }
      const now = Date.now(), y = c.getBoundingClientRect().top; if (top === null || Math.abs(y - top) > 1) { top = y; still = now; }
      if (now - still < 900 && now - t0 < 3500) return setTimeout(step, 100);
      end(); const x = part();
      if (!x) { flash(cardEl); return tell(f.name + " — " + none(f)); }
      const bar = ["uiJump", "cmpJump", "watchJump"].map($id).find(b => b && b.offsetHeight), to = qfLandAt(x.getBoundingClientRect().top, bar ? bar.offsetHeight : 0, scrollY, document.documentElement.scrollHeight - innerHeight);
      if (to != null) scrollTo({ top: to, behavior: "auto" });
      flash(part);
    };
    setTimeout(step, 100);
  }
  // 렌즈 카드는 접힌 채 시작한다 → 제목을 대신 눌러 펼친다. 렌즈 탭은 자료가 올 때마다 통째로 다시 그려 도로 접히므로, 직접 누른 것처럼 펼침이 기억되게 둔다
  // 카드가 그려진 뒤에야 접기 표시가 붙으므로 붙을 때까지(최대 2초) 기다린다. 한 번만 누른다
  function unfoldLens(find, me) {
    const t0 = Date.now(), step = () => { const c = find(), h = c && c.querySelector("h3[role=button]"); if (me !== run) return;
      if (h) { if (c.classList.contains("shut")) h.click(); } else if (Date.now() - t0 < 2000) setTimeout(step, 100); }; step();
  }
  // 바로가기 줄이 없는 칸: 따라오는 줄에 가리지 않는 자리에 0.5초 머물 때까지 맞춘다(최대 2.5초)
  function aim(find, me) {
    const t0 = Date.now(), tab = currentTab, ev = ["wheel", "touchstart", "keydown", "pointerdown"]; let okAt = 0, stop = false;
    const quit = () => { stop = true; }, end = () => ev.forEach(n => removeEventListener(n, quit)); ev.forEach(n => addEventListener(n, quit, { passive: true }));
    const step = () => {
      const x = find(); if (stop || me !== run || currentTab !== tab || !x || Date.now() - t0 > 2500) return end();
      const bar = ["uiJump", "cmpJump", "watchJump"].map($id).find(b => b && b.offsetHeight), a = uiJumpAim(x.getBoundingClientRect().top - (bar ? bar.offsetHeight : 0) - 6, scrollY, document.documentElement.scrollHeight - innerHeight, false);
      if (a.act === "fix") { scrollTo({ top: a.to, behavior: "auto" }); okAt = 0; } else if (!okAt) okAt = Date.now(); else if (Date.now() - okAt > 500) return end();
      setTimeout(step, 60);
    };
    step();
  }
  // 찾아온 칸에 2초쯤 테두리를 둔다(다시 그려져도 같은 칸을 찾아 붙인다)
  function flash(find) { const t0 = Date.now(), me = run, tick = () => { const on = me === run && Date.now() - t0 < 2400, el = on ? find() : null; document.querySelectorAll(".qfhit").forEach(x => { if (x !== el) x.classList.remove("qfhit"); }); if (el && !el.classList.contains("qfhit")) el.classList.add("qfhit"); if (on) setTimeout(tick, 200); }; tick(); }

  // favbar.js 가 쓰는 길. id = "탭:칸 이름" | "sym:MU" | "MU>chart:칸 이름"
  window.qfOpen = show;
  window.qfTell = tell;   // 찾기 화면이 열려 있으면 그 위에 보인다
  window.qfGo = id => {
    const k = id.startsWith("sym:") ? id.length : id.indexOf(">"), sym = id.startsWith("sym:") ? id.slice(4) : k > 0 ? id.slice(0, k) : "", f = id.startsWith("sym:") ? null : QF_LIST.find(x => x.id === (k > 0 ? id.slice(k + 1) : id));
    if (sym && (typeof books === "undefined" || !books[sym])) { done(); tell(sym + " — 저장된 시세가 아직 없거나 불러오는 중입니다. 잠시 뒤 다시 눌러 주세요."); return; }
    if (f) goFeat(f, sym); else if (sym) goSym(sym, "chart");
  };

  open.addEventListener("click", show); shut.addEventListener("click", done); inp.addEventListener("input", paint);
  form.addEventListener("submit", e => { e.preventDefault(); if (first) first(); });
  box.addEventListener("click", e => { if (e.target === box) done(); });   // 넓은 화면에서 바깥 어두운 곳을 누르면 닫힘
  addEventListener("keydown", e => { if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey || box.open || /^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName || "")) return; e.preventDefault(); show(); });
  // 화면을 내렸을 때: "▲ 탭 목록"(ui.js #uiTop) 왼쪽에 같은 때 나타난다
  // ui.js 가 그 버튼을 조금 늦게 만들므로 생길 때까지 기다린다(최대 20초)
  let tries = 0;
  (function floatBtn() {
    const top = $id("uiTop"); if (!top) { if (++tries < 40) setTimeout(floatBtn, 500); return; }
    const fl = mk(document.body, "button", "찾기", "qfopen"); fl.type = "button"; fl.id = "qfFloat"; fl.setAttribute("aria-label", "종목·기능 찾기"); fl.addEventListener("click", show);
    const sync = () => { fl.hidden = top.hidden; if (!top.hidden) fl.style.right = document.documentElement.clientWidth - top.getBoundingClientRect().left + 8 + "px"; };
    new MutationObserver(sync).observe(top, { attributes: true, attributeFilter: ["hidden"] }); addEventListener("resize", sync); sync();
  })();
})();
