// glossary.js — 어느 탭에서나 여는 "용어 풀이" (2026-12-22 개발 작업, 로드맵 J).
// 화면에 종가·낙폭·가운데 값·표본 부족·위험중립 확률 같은 말이 많이 나온다. 맨 위 오른쪽 "용어"를 누르면 이 화면에 나오는 말의 뜻을 쉬운 말로 찾아 읽고,
// 그 말이 쓰이는 칸으로 바로 갈 수 있다. "찾기"에 용어를 적어도 뜻이 함께 나온다(quickfind.js 가 window.glsHits 를 부른다).
// 뜻풀이는 이 화면의 계산 방식(고정 규칙·각 파일 머리 설명)에 맞춰 적은 고정 글이다. 값을 계산하지 않고 커넥터·db 도 부르지 않는다. 글자는 textContent 로만 넣는다.
// 말의 뜻을 풀 뿐 — 어떤 값이 좋다·나쁘다, 사라·팔라는 말을 넣지 않는다(고정 규칙 1-6). 세율처럼 바뀌는 숫자는 적지 않고 그 값이 적힌 칸을 알려 준다.
// 새 말을 더하면 GLS_TERMS 에 [묶음, 말, 다른 말(찾을 때 쓸 낱말), 뜻, 가는 곳(quickfind.js QF_LIST 의 id, 없으면 "". 여러 곳이면 ["id", "id"] 3개까지 — 2026-12-23 09:33 회차)] 을 넣는다. 계산 방식을 바꾸면 여기 뜻도 함께 고친다.
// 2026-12-27 16:31: "ADX · DMI" 용어 추가(차트 탭 adxzone.js 칸 · 렌즈 탭 ④ 강도층의 ADX).
// 2026-12-27 20:50: "이 말이 쓰이는 곳"이 없거나 모자랐던 5개에 칸을 이음 — 시가 · 고가 · 저가(하루 폭 칸 · 비교 표), 등락률(+등락률 그래프), 분할 조정 · 배당 미반영(실적 · 배당 · 분할 표시, 배당 미반영은 +받은 배당까지 더한 손익), ADX · DMI(+비교 탭 ADX 표). 뜻풀이 글은 그대로.
// 2026-12-27 21:10: "이 말이 쓰이는 곳"이 하나도 없던 11개에 칸을 이음 — 거래일 · 일봉 · 주봉 · 가운데 값 · 표본 부족 · 95% 구간 · 겹치지 않는 표본 · 기준선 · %p · 지난 기록 · ETF · 총보수(각 칸 파일이 그 말을 화면 글로 보이는 곳만 골랐음).
// 2026-12-27 21:33: "이 말이 쓰이는 곳"이 1~2개뿐이던 18개에 칸을 보탬 — 종가 · 정규장 · 실시간 · 시가총액 · 분할 조정 · VWAP · 앵커드 VWAP · 매출 · EPS · PER · TTM · 배당락일 · 평균 단가 · 평가 손익 · 양도소득세 · FOMC · CPI · 고용(그 칸 파일의 화면 글에 그 말이 있는 곳만).
// 2026-12-27 21:51: quickfind.js 에 "ETF 종류별 비교" 칸(explore:ETF 종류별 비교)을 새로 만들어 ETF(섹터 비교 → ETF 종류별 비교로 바꿈) · 레버리지 ETF · 총보수 · 운용자산에 이음.
// 2026-12-28 01:31: "캔들 모양 (도지 · 망치 · 장악형)" 용어 추가(차트 탭 candle.js 칸 · 비교 탭 cmpcdl.js 표, 모양 기준은 candle.js 머리 설명과 같게).
// 2026-12-28 05:51: "캔들 모양"에 주봉 기준(월~금 묶음 · 장악형은 전 주와 · 덜 끝난 주 판정과 * 표시 · 끝난 주만 셈 — candle.js cdlWeek · cdlWkFwd 와 같게)과 찾을 낱말(주봉 모양 · 끝난 주 · 덜 끝난 주 …), 쓰이는 곳 "캔들 표 내보내기"를 보탬. "일봉 · 주봉 (캔들)"에 주봉 만드는 법(timeframe.js weeklyOf 와 같게) 한 문장.
// favbar.js 다음(맨 끝)에 불러온다. glsNorm·glsFind·glsCheck 는 node 로 테스트할 수 있다.
// 가는 곳 한 개("탭:칸") 또는 여러 개(["탭:칸", …]) → 겹치지 않는 목록(GLS_GO_MAX 개까지, 적힌 순서 그대로). 빈 값·글자가 아닌 값은 버린다
const GLS_GO_MAX = 3;
function glsGos(v) { const out = []; (Array.isArray(v) ? v : [v]).forEach(s => { if (typeof s === "string" && s && !out.includes(s) && out.length < GLS_GO_MAX) out.push(s); }); return out; }
const GLS_GROUPS = [["price", "가격 · 시세"], ["chart", "차트 · 지표"], ["stat", "숫자 읽는 말"], ["option", "옵션 · 확률"], ["firm", "기업 · 실적"], ["etf", "ETF · 배당"], ["mine", "내 보유 · 세금"], ["event", "일정 · 시장"]];
const GLS_TERMS = [
  ["price", "종가", "close 마감 가격 종가 기준", "정규장(미국 동부시간 9:30~16:00)이 끝났을 때의 마지막 가격입니다. 이 화면의 기록 칸은 대부분 날마다의 종가로 셈합니다. \"MM/DD 종가\"라고 적힌 값은 그날 장이 끝난 뒤 굳은 값이라 지금 가격과 다를 수 있습니다.", [":데이터 상태", "chart:날짜 골라 보기"]],
  ["price", "시가 · 고가 · 저가", "open high low 시초가 장중 고가 장중 저가", "시가는 그날 정규장의 첫 가격, 고가는 장중 가장 높았던 가격, 저가는 가장 낮았던 가격입니다. 종가와 함께 하루를 나타내는 네 가격입니다.", ["chart:하루 안에서 얼마나 움직였나", "compare:하루 폭 견주기"]],
  ["price", "정규장 · 프리장 · 애프터장", "프리마켓 애프터마켓 시간외 장전 장후 개장 마감 본장", "정규장은 미국 동부시간 9:30~16:00 입니다. 한국시간으로는 23:30~다음 날 06:00, 미국이 서머타임(3월~11월 초)일 때는 22:30~05:00 입니다. 그 앞을 프리장, 뒤를 애프터장이라 하며 거래가 적어 가격이 크게 튈 수 있습니다.", ["chart:실시간 차트", ":장 시간표", "compare:24시간 등락"]],
  ["price", "실시간 · 15분 지연", "iex sip 지연 시세 늦은 가격 실시간 아님", "이 화면에서 \"실시간\"은 IEX 거래소 한 곳이나 Twelve Data 가 주는 지금 값에만 씁니다. IEX 는 미국 거래의 일부만 담아 전체 시장 가격과 조금 다를 수 있습니다. 미국 거래소를 모두 합친 값(SIP)은 15분 늦게 옵니다. 값 옆에 출처와 받은 시각이 적혀 있습니다.", [":데이터 상태", "compare:24시간 등락"]],
  ["price", "등락률", "수익률 변동률 몇 퍼센트 상승률 하락률", "기준 가격에서 몇 % 오르거나 내렸는지입니다. (나중 가격 ÷ 기준 가격 − 1) × 100 으로 셈합니다. 50% 내린 뒤 본전이 되려면 100% 올라야 하는 것처럼, 내린 %와 되찾는 데 필요한 %는 같지 않습니다.", ["compare:기간 등락률 표", "compare:등락률 그래프"]],
  ["price", "거래일", "영업일 21거래일 63거래일 252거래일 1개월 1년", "장이 열린 날만 센 날수입니다. 주말과 미국 휴장일은 빠집니다. 이 화면에서 1개월은 21거래일, 3개월은 63거래일, 1년은 252거래일로 셉니다.", ["chart:날짜 골라 보기", ":빠진 거래일 이어 보기", "chart:들고 있었다면"]],
  ["price", "거래량 · 거래대금", "volume 거래량 배수 평균 거래량", "거래량은 그날 사고팔린 주식 수, 거래대금은 그 주식 수에 가격을 곱한 금액입니다. \"거래량 배수\"는 그날 거래량을 직전 20거래일 평균으로 나눈 값입니다.", ["chart:거래량 많았던 날 뒤 움직임", "compare:거래량 많았던 날 견주기"]],
  ["price", "시가총액", "시총 market cap 회사 크기", "주가에 발행된 주식 수를 곱한 값으로, 회사 전체를 지금 가격으로 친 크기입니다. 주가가 높다고 큰 회사인 것은 아닙니다.", ["explore:종목 찾기", "explore:시장 지도", "explore:섹터 비교"]],
  ["price", "분할 조정", "주식 분할 액면분할 split 분할 반영됨 수정주가", "주식 분할(예: 1주를 4주로 나눔)이 있으면 주가가 그 비율만큼 낮아집니다. 분할 전 가격도 같은 비율로 나눠 앞뒤가 이어지게 맞춘 것을 분할 조정이라 합니다. 이 화면의 일봉은 분할 조정된 값이며, 분할이 있었던 종목에는 \"분할 반영됨\" 표시가 붙습니다.", ["chart:실적 · 배당 · 분할 표시", "watch:가격 · 날짜 확인할 기록"]],
  ["price", "배당 미반영", "배당 조정 총수익 배당 재투자", "받은 배당금을 등락률에 더하지 않았다는 뜻입니다. 배당을 주는 종목은 실제로 얻은 수익이 화면의 등락률보다 그만큼 높습니다. 이 화면의 일봉과 등락률은 모두 배당 미반영입니다.", ["chart:실적 · 배당 · 분할 표시", "watch:받은 배당까지 더한 손익"]],
  ["price", "갭 · 갭 메움", "갭상승 갭하락 시가 갭 밤사이", "갭은 오늘 시가가 어제 종가와 떨어져서 시작한 것입니다(밤사이 소식이 반영됨). 갭 메움은 장중에 가격이 어제 종가까지 되돌아간 것을 말합니다.", ["chart:밤사이 갭 · 갭 메움", "compare:밤사이 · 장중 견주기"]],
  ["price", "신고가 · 신저가", "52주 최고가 최저가 1년 최고 돌파", "이 화면에서는 그날 종가가 직전 기간(3개월 또는 1년)의 가장 높은 종가보다 높으면 신고가, 가장 낮은 종가보다 낮으면 신저가로 셉니다. 장중 고가·저가가 아니라 종가 기준입니다.", ["chart:신고가 · 신저가 뒤 움직임", "compare:신고가 · 신저가 견주기"]],
  ["price", "환율 · 환차익", "원달러 달러 원화 환차손 환전", "미국 주식은 달러로 사고팔기 때문에, 원화로 본 손익은 주가 등락과 원/달러 환율 변화가 함께 정합니다. 주가가 그대로여도 환율이 오르면 원화로는 이익(환차익), 내리면 손실(환차손)입니다.", ["chart:원화로 보면", "compare:원화로 보면 견주기"]],

  ["price", "올해 들어 (YTD) · 분기", "ytd 연초 대비 연초 이후 올해 수익률 1분기 2분기 3분기 4분기 q1 q2 q3 q4", "\"올해 들어\"는 작년 마지막 거래일 종가에서 지금까지 몇 % 움직였는지입니다(영어로 YTD). 분기는 한 해를 석 달씩 넷으로 나눈 것으로 1분기는 1~3월, 4분기는 10~12월이며, 분기 등락은 앞 분기 마지막 종가에서 잽니다. 저장된 기록이 그 해·분기 도중에 시작하면 값 옆에 그 시작 날짜를 \"MM/DD 부터\"로 적습니다.", ["chart:올해 들어 · 분기별로 보면", "compare:올해 들어 · 분기별 견주기"]],

  ["chart", "일봉 · 주봉 (캔들)", "캔들 봉 차트 양봉 음봉 몸통 꼬리", "하루(일봉)나 한 주(주봉)의 시가·고가·저가·종가를 막대 하나로 그린 것입니다. 굵은 몸통은 시가와 종가 사이, 위아래 가는 선(꼬리)은 고가와 저가입니다. 종가가 시가보다 높으면 오른 봉, 낮으면 내린 봉입니다. 주봉은 저장된 일봉을 월~금 한 주로 묶어 만듭니다 — 그 주 첫 거래일의 시가, 가장 높은 고가, 가장 낮은 저가, 마지막 거래일의 종가, 거래량은 합. 휴장이 끼었거나 아직 안 끝난 주는 거래일이 5일보다 적습니다.", "chart:실시간 차트"],
  ["chart", "캔들 모양 (도지 · 망치 · 장악형)", "캔들 모양 캔들 패턴 봉 모양 도지 doji 망치 망치형 해머 hammer 유성 유성형 shooting star 장악형 engulfing 상승 장악형 하락 장악형 긴 아래꼬리 긴 위꼬리 주봉 모양 주봉 캔들 주봉 패턴 주간 캔들 끝난 주 덜 끝난 주 이번 주 아직 안 끝남 별표 * 주봉 뒤 움직임 몇 주 뒤", "봉(캔들) 하나의 몸통과 꼬리 생김새에 붙인 이름입니다. 이 화면은 다섯 가지를 고정된 기준으로 찾습니다. 도지는 몸통(시가와 종가의 차이)이 하루 폭(고가 − 저가)의 10% 이하인 봉, 긴 아래꼬리(망치 모양)는 아래꼬리가 몸통의 2배 이상이고 위꼬리는 몸통 이하인 봉, 긴 위꼬리(유성 모양)는 그 반대입니다. 상승 장악형은 전날 음봉의 몸통을 그날 양봉의 몸통이 감싼 경우, 하락 장악형은 전날 양봉의 몸통을 그날 음봉의 몸통이 감싼 경우입니다. 앞뒤 흐름(내린 뒤에 나왔는지 등)은 따지지 않아서 \"망치형\"이 아니라 \"망치 모양\"이라 부릅니다. 모양에 이름이 붙었다고 그 뒤 방향이 정해지지는 않으며, 이 화면은 그런 날 뒤에 실제로 어땠는지 지난 기록을 셀 뿐입니다. 렌즈 탭의 \"반응 캔들\"은 가격 구간 · 거래량 조건이 더 붙은 다른 정의라 같은 날 결과가 다를 수 있습니다. 주봉에서도 같은 다섯 기준을 그대로 씁니다. 주봉은 월~금 한 주의 첫 시가 · 그 주 가장 높은 고가 · 가장 낮은 저가 · 마지막 종가로 만든 봉이고, 장악형은 \"전날\" 대신 \"전 주\" 봉과 견줍니다. 거래일이 5일보다 적고 마지막 거래일이 금요일 전인 주는 아직 안 끝났을 수 있어 \"이번 주(아직 안 끝남)\" 또는 * 표시로 따로 적고, 모양이 몇 번 나왔나 · 몇 주 뒤 등락을 셀 때는 끝난 주만 씁니다(휴장이 낀 주는 금요일까지 갔으면 끝난 주로 봅니다).", ["chart:캔들 모양이 이랬던 날 뒤", "compare:캔들 모양 견주기", "compare:캔들 표 내보내기"]],
  ["chart", "이동평균선", "이평선 5일선 20일선 50일선 200일선 ma 평균선", "최근 N일 종가의 평균을 날마다 이어 그린 선입니다. 5일선은 최근 5일, 20일선은 최근 20일 평균입니다. 가격이 선 위에 있으면 최근 평균보다 비싸게 거래된다는 뜻일 뿐, 앞으로의 방향을 알려 주지는 않습니다.", ["chart:이동평균선과의 거리", "compare:이동평균선과의 거리 견주기"]],
  ["chart", "VWAP", "브이왑 거래량 가중 평균 가격", "그날 장 시작부터 거래된 가격을 거래량으로 가중해 평균한 값입니다. 그날 거래한 사람들의 평균 매매 가격에 가깝습니다. 이 화면의 VWAP 은 받은 분봉으로 셈한 근사값입니다.", ["chart:실시간 차트", "chart:실시간 차트에 그날부터 평균 가격 선"]],
  ["chart", "RSI", "상대강도지수 과매수 과매도 rsi 14", "최근 14일 동안 오른 폭과 내린 폭을 견줘 0~100 으로 나타낸 값입니다. 높을수록 최근에 오른 날의 힘이 컸다는 뜻입니다. 흔히 70 이상을 과열, 30 이하를 침체라 부르지만 그 뒤 방향을 정해 주지는 않습니다.", ["chart:지표 숫자", "chart:RSI 가 높았던 날 · 낮았던 날 뒤", "compare:RSI · 볼린저 밴드 견주기"]],
  ["chart", "ADX · DMI", "adx dmi +di -di 디엠아이 방향성 지수 추세 강도 추세 세기 횡보 25 20 wilder 와일더", "추세가 얼마나 센지만 0~100 으로 나타낸 값이 ADX(14일, Wilder 방식)입니다. 오르든 내리든 한쪽으로 꾸준히 움직이면 높아지고, 이리저리 오가면 낮아집니다. 방향은 +DI(오름 쪽 움직임의 세기)와 −DI(내림 쪽 움직임의 세기) 가운데 큰 쪽으로 봅니다. 이 셋을 묶어 DMI 라 부릅니다. 흔히 25 이상을 추세가 강함, 20 이하를 추세가 약함이라 하지만 그 뒤 방향을 정해 주지는 않습니다. 주봉 ADX 는 같은 셈을 한 주 단위로 한 값입니다.", ["chart:추세가 강했던 날 · 약했던 날 뒤 (ADX)", "compare:ADX 추세 세기 견주기", "lens:렌즈 점검표"]],
  ["chart", "MACD", "맥디 시그널 12 26 9", "짧은 기간(12일) 평균에서 긴 기간(26일) 평균을 뺀 값입니다(최근 날에 더 무게를 두는 지수 평균 사용). 0 보다 크면 최근 가격이 더 긴 평균보다 위에 있다는 뜻이고, 시그널선은 MACD 의 9일 평균입니다.", ["chart:지표 숫자", "chart:MACD 가 신호선을 넘은 날 뒤", "compare:MACD 견주기"]],
  ["chart", "볼린저 밴드", "bollinger 밴드 상단 하단 표준편차 밴드 폭 스퀴즈 squeeze", "20일 평균선 위아래로 표준편차의 2배만큼 그린 띠입니다. 가격이 크게 출렁이면 띠가 넓어지고 잠잠하면 좁아집니다. 띠의 폭을 평균으로 나눈 것이 \"밴드 폭\"입니다.", ["chart:지표 숫자", "chart:볼린저 밴드 밖에서 끝난 날 뒤", "chart:잠잠했던 뒤, 크게 움직였나", "compare:RSI · 볼린저 밴드 견주기"]],
  ["chart", "스토캐스틱", "stochastic %k %d 슬로우", "최근 14일의 가장 높은 값과 가장 낮은 값 사이에서 지금 종가가 어디쯤인지를 0~100 으로 나타낸 값입니다. 100 에 가까우면 최근 범위의 꼭대기 쪽, 0 에 가까우면 바닥 쪽입니다. 이 화면은 슬로우 14·3·3 을 씁니다.", "chart:지표 숫자"],
  ["chart", "ATR", "평균 변동폭 average true range 하루 변동폭", "최근 14일 동안 하루에 움직인 폭(고가 − 저가, 밤사이 갭 포함)의 평균으로, 달러 단위입니다. \"요즘 하루에 보통 이만큼 움직인다\"를 알려 줍니다.", ["chart:지표 숫자", "chart:하루 안에서 얼마나 움직였나", "compare:하루 폭 견주기"]],
  ["chart", "변동성", "volatility 표준편차 출렁임 연환산", "가격이 얼마나 크게 오르내렸는지입니다. 이 화면은 하루 등락률의 표준편차에 √252 를 곱해 1년 치로 바꾼 값을 씁니다. 40% 면 1년에 위아래로 40% 안팎 출렁이는 정도라는 뜻이며 방향은 담겨 있지 않습니다.", ["chart:낙폭·변동성", "chart:요즘 흔들림, 예전과 견주면", "compare:요즘 흔들림 견주기"]],
  ["chart", "샤프 비율 방식 · 소르티노 방식", "sharpe sortino 샤프지수 위험 대비 수익 위험 조정 수익 흔들림 1 만큼에 내린 쪽 흔들림 하방 변동성 어림 범위 블록 부트스트랩 bootstrap 묶어 뽑으면 묶음 범위", "등락을 흔들림으로 나눈 값입니다. 이 화면의 \"흔들림 1 만큼에\"는 하루 평균 등락을 1년 치로 바꾼 값을 변동성으로 나눈 것이고(샤프 비율 방식, 무위험 금리는 0% 로 둠), \"내린 쪽 1 만큼에\"는 같은 값을 내린 날만으로 잰 흔들림으로 나눈 것입니다(소르티노 방식). 1년 남짓한 기록으로는 오차가 커서 값 옆에 어림 범위를 함께 적으며, 그 범위에 0 이 들면 0 과 구분되지 않는다는 뜻입니다. 범위는 두 가지로 적습니다 — 식으로 어림한 범위와, 하루 등락을 20거래일씩 묶어 1,000번 다시 뽑아 잰 범위(블록 부트스트랩, \"묶어 뽑으면\"). 소르티노 방식은 식으로 어림한 범위가 없어 다시 뽑아 잰 범위만 적고, 비교 탭 표에서는 \"내린 쪽 1에\" 버튼으로 바꿔 봅니다. 지난 기록을 센 값일 뿐 앞으로의 수익을 말해 주지 않습니다.", ["chart:수익과 흔들림을 함께 보면", "compare:수익과 흔들림 견주기"]],
  ["chart", "낙폭 · 최대 낙폭 (MDD)", "mdd 고점 대비 하락 drawdown 조정", "낙폭은 그때까지의 가장 높은 값(고점)에서 얼마나 떨어져 있는지입니다. 최대 낙폭은 기간 중 낙폭이 가장 컸을 때의 값으로, 그 기간에 가장 나쁜 때 사서 가장 나쁜 때까지 들고 있었을 때의 손실입니다.", ["chart:낙폭·변동성", "chart:고점에서 떨어진 뒤", "compare:낙폭·변동성 견주기"]],
  ["chart", "베타", "beta 민감도 시장 대비", "시장이 1% 움직인 날 이 종목이 평균 몇 % 움직였는지입니다. 이 화면은 나스닥 100 ETF(QQQ)를 시장으로 놓고 지난 60거래일로 셈합니다(관심종목 탭 '주가와 환율이 바뀐다면'은 지난 1년이고 기준도 고를 수 있음). 베타 1.5 는 QQQ 보다 1.5배 크게 움직였다는 뜻입니다.", ["compare:시장·섹터와 견주기", "chart:QQQ 와 함께 움직인 정도, 예전과 견주면", "watch:주가와 환율이 바뀐다면"]],
  ["chart", "시장 몫 · 종목 몫", "나스닥 때문 초과 등락 알파 잔차 나머지", "하루 등락률을 둘로 나눈 값입니다. 시장 몫은 그날 QQQ 등락률에 베타를 곱한 값이고, 종목 몫은 거기서 남은 나머지입니다. 업종 전체가 움직인 몫도 종목 몫에 들어갑니다. 기준을 반도체 ETF(SOXX)로 바꾸면 시장 몫 대신 반도체 몫으로 나눕니다. '셋으로'를 고르면 종목 몫에서 반도체가 나스닥과 따로 움직인 몫(반도체만의 몫)을 한 번 더 떼어 냅니다. 산수로 나눈 것일 뿐 움직인 원인을 밝힌 것은 아닙니다.", ["chart:오늘 움직임, 평소와 견주면", "compare:시장 몫 · 종목 몫 견주기", "watch:내 손익, 시장 몫과 종목 몫"]],
  ["chart", "상관계수", "correlation 같이 움직임 상관", "두 종목이 같은 방향으로 움직인 정도를 −1 에서 +1 사이로 나타낸 값입니다. +1 은 늘 같은 방향, 0 은 관계 없음, −1 은 늘 반대 방향입니다. 얼마나 크게 움직였는지는 담겨 있지 않습니다.", ["compare:시장·섹터와 견주기", "chart:QQQ 와 함께 움직인 정도, 예전과 견주면", "compare:같은 날 함께 내린 정도"]],
  ["chart", "상대강도", "섹터 대비 시장 대비 아웃퍼폼", "같은 기간에 시장이나 같은 섹터보다 더 올랐는지(덜 내렸는지)입니다. 이 화면은 종목 등락률에서 섹터 등락률을 뺀 값으로 보입니다. RSI(상대강도지수)와는 다른 말입니다.", ["compare:시장·섹터와 견주기", "chart:다른 종목과 나란히 놓으면"]],
  ["chart", "신호선 · 골든크로스 · 데드크로스", "시그널선 signal 교차 크로스 골든 크로스 데드 크로스 선 넘기 돌파", "신호선은 MACD 의 9일 평균입니다. 한 선이 다른 선을 아래에서 위로 넘은 것을 골든크로스, 위에서 아래로 넘은 것을 데드크로스라 부르며, 이 화면에서는 MACD 와 신호선, 이동평균선끼리에 이 말을 씁니다. 넘은 날과 그 뒤 실제 등락을 세어 보일 뿐, 넘었다는 것이 그 뒤 방향을 정해 주지는 않습니다.", ["chart:MACD 가 신호선을 넘은 날 뒤", "compare:MACD 견주기", "chart:이동평균선과의 거리"]],
  ["chart", "주봉 지표", "주봉 rsi 주봉 macd 주봉 밴드 주간 지표 일봉과 다름 몇 주째", "RSI·MACD·볼린저 밴드를 하루 대신 한 주 단위(그 주 마지막 거래일 종가)로 셈한 값입니다. 주봉 RSI 14 는 최근 14주, 주봉 볼린저 밴드는 20주를 봅니다. 일봉보다 천천히 바뀌고, 일봉과 구간이 다르면 \"일봉과 다름\"이라고 적습니다. 주봉 수가 모자라면 값 대신 몇 주부터 셀 수 있는지를 보입니다.", ["chart:RSI 가 높았던 날 · 낮았던 날 뒤", "chart:MACD 가 신호선을 넘은 날 뒤", "compare:RSI · 볼린저 밴드 견주기"]],
  ["chart", "하루 폭 · 마감 위치", "일중 변동폭 장중 변동폭 고가 저가 차이 윗꼬리 아랫꼬리 종가 위치", "하루 폭은 그날 저가에서 고가까지의 거리로 (고가 ÷ 저가 − 1) × 100 으로 셈합니다. 전날 종가에서 벌어진 갭은 들어 있지 않습니다(갭까지 넣은 것이 ATR). 마감 위치는 종가가 그 폭의 어디에서 끝났는지로, 저가면 0%, 고가면 100% 입니다.", ["chart:하루 안에서 얼마나 움직였나", "compare:하루 폭 견주기"]],
  ["chart", "연속 (며칠째 오름 · 내림)", "연속 상승 연속 하락 며칠째 이어짐 연일 streak 누적 보합", "하루 등락(전날 종가 대비)이 같은 방향으로 며칠 이어졌는지입니다. 오른 날이 사흘 이어지면 \"3일 연속 오름\"이고, 그동안의 누적 등락도 함께 보입니다. 이 화면에서는 종가가 전날과 똑같은 날(보합)이 끼면 연속이 끊긴 것으로 셉니다. 이어졌다는 사실을 센 것일 뿐 다음 날 방향을 알려 주지는 않습니다.", ["chart:연속 오른 날 · 내린 날", "compare:연속 오른 날 · 내린 날 견주기"]],
  ["chart", "월별 수익률 · 계절성", "월간 수익률 달별 몇 월 계절성 seasonality 연간 수익률 해 수익률 1월 효과", "달 수익률은 그 달 마지막 종가를 앞 달 마지막 종가로 나눠 셈한 등락이고, 해 수익률도 같은 방식입니다. 계절성은 \"몇 월에는 대체로 올랐다\"처럼 달에 따라 되풀이되는 듯한 흐름을 가리키는 말인데, 한 종목의 같은 달은 한 해에 한 번뿐이라 센 횟수가 매우 적습니다. 시세가 시작된 첫 달과 아직 끝나지 않은 달은 한 달을 다 채우지 못한 값입니다.", ["chart:월별 수익률", "compare:월별 수익률 견주기"]],
  ["chart", "주간 등락 (한 주 단위)", "주간 수익률 이번 주 지난주 한 주 weekly 진행 중인 주 끝난 주", "한 주 등락은 그 주 마지막 거래일 종가를 바로 앞 주 마지막 거래일 종가로 나눠 셈합니다. 한 주는 달력의 월~금이며, 휴장으로 목요일에 끝난 주도 한 주로 셉니다. 저장된 마지막 주가 아직 금요일까지 오지 않았으면 \"진행 중인 주\"로 따로 적고 가운데 값 같은 셈에는 넣지 않습니다.", ["chart:한 주 단위로 보면", "compare:한 주 단위 견주기"]],
  ["chart", "먼저 닿기 (위 · 아래 폭)", "먼저 도달 위로 몇 % 아래로 몇 % 닿은 날 터치 같은 날 둘 다", "산 가격에서 위로 정한 폭과 아래로 정한 폭 가운데 어느 쪽 가격에 먼저 이르렀는지입니다. 이 화면은 산 다음 날부터의 장중 고가·저가로 셉니다. 하루 안의 순서는 일봉으로 알 수 없어, 같은 날 두 쪽에 모두 닿았으면 \"같은 날 둘 다\"로 따로 셉니다. 폭을 다르게 잡으면 먼저 닿는 쪽의 몫부터 달라지므로 치우침이 없을 때의 기준 값과 나란히 보입니다.", "chart:위·아래, 어디에 먼저 닿았나"],
  ["chart", "앵커드 VWAP", "anchored vwap avwap 그날부터 거래된 평균 가격 브이왑 거래량 가중", "고른 날부터 지금까지 거래된 가격을 거래량으로 가중해 평균한 값입니다. 실적 발표 날이나 최고가 날처럼 뜻있는 날을 시작으로 잡습니다. 거래된 가격의 평균일 뿐, 지금 들고 있는 사람들의 평균 단가는 아닙니다. 이 화면은 일봉의 (고가 + 저가 + 종가) ÷ 3 으로 셈한 어림값을 보입니다.", ["chart:그날부터 거래된 평균 가격", "compare:그날부터 거래된 평균 가격 견주기"]],
  ["chart", "다이버전스", "divergence 엇갈림 rsi 상승 다이버전스 하락 다이버전스 히든 반전", "주가와 지표가 서로 다른 쪽으로 간 것을 말합니다. 주가 저점은 더 낮아졌는데 RSI 저점은 높아지면 상승 다이버전스, 주가 고점은 더 높아졌는데 RSI 고점은 낮아지면 하락 다이버전스라 부릅니다. 흔히 방향이 바뀔 신호라고 합니다. 반대로 주가 저점은 높아졌는데 RSI 저점은 낮아지거나, 주가 고점은 낮아졌는데 RSI 고점은 높아지면 히든 다이버전스라 하고 흔히 가던 방향이 이어진다고 합니다. 어느 쪽도 정해진 것은 아니며, 이 화면은 지난 기록에서 실제로 달랐는지 함께 보입니다.", "chart:가격과 RSI 가 엇갈린 뒤(다이버전스)"],
  ["chart", "지지선 · 저항선", "support resistance 멈춘 가격 고점 저점 바닥 천장 박스권", "주가가 내려오다 여러 번 돌아선 가격을 지지선, 오르다 여러 번 꺾인 가격을 저항선이라 부릅니다. 지난 가격을 보고 그은 것이라 다음에도 멈춘다는 보장은 없습니다. 이 화면은 지난 1년에 두 번 이상 멈춘 가격대를 찾고, 그 뒤가 실제로 달랐는지 함께 보입니다.", "chart:여러 번 멈췄던 가격대"],
  ["chart", "매물대", "가격대별 거래량 지지 저항 물린", "과거에 거래가 많이 이뤄진 가격대입니다. 그 가격에 산 사람이 많다는 뜻입니다. 이 화면의 \"매물대 수익 분포\"는 거래량을 가격대에 나눠 어림한 것이며 실제 사람들의 평균 단가가 아닙니다.", "chart:매물대 수익 분포"],

  ["stat", "가운데 값 (중앙값)", "중앙값 median 중간값 평균과 차이", "값을 크기 순으로 줄 세웠을 때 한가운데 있는 값입니다. 평균은 한두 번의 아주 큰 값에 끌려가지만 가운데 값은 덜 흔들려서, 이 화면은 \"보통 어땠나\"를 볼 때 가운데 값을 많이 씁니다.", ["chart:등락 분포 — 어디까지가 흔했나", "chart:거래량 많았던 날 뒤 움직임", "chart:오를 가능성"]],
  ["stat", "분위수 (아래 5% · 위 25%)", "퍼센타일 백분위 사분위 percentile quantile 절반의 폭 아홉의 폭 몇 % 자리 아래 5% 밖 위 5% 밖", "값을 작은 것부터 줄 세웠을 때 아래에서 몇 % 자리에 있는 값인지입니다. \"아래 25%\"는 전체의 4분의 1이 그보다 작았다는 뜻입니다. 아래 25% 와 위 25% 사이에 전체의 절반이 들어 있고(절반의 폭), 아래 5% 와 위 5% 사이에 열에 아홉이 들어 있습니다(아홉의 폭). 가운데 값은 50% 자리의 값입니다.", ["chart:등락 분포 — 어디까지가 흔했나", "compare:등락 분포 견주기"]],
  ["stat", "표준편차 · 2배 밖", "standard deviation sd 시그마 sigma 2시그마 3배 밖 흩어진 정도", "값들이 평균에서 보통 얼마나 떨어져 있는지를 숫자 하나로 나타낸 것입니다. 클수록 값이 들쭉날쭉했다는 뜻입니다. \"2배 밖\"은 평균에서 표준편차의 2배 넘게 벗어난 것의 개수입니다. 변동성과 볼린저 밴드도 표준편차로 셈합니다.", ["chart:등락 분포 — 어디까지가 흔했나", "compare:등락 분포 견주기"]],
  ["stat", "정규분포 (종 모양)", "normal 가우스 종 모양 꼬리 팻테일 fat tail 드문 날", "값이 평균 가까이에 가장 많이 몰리고 멀어질수록 드물어지는 종 모양의 분포입니다. 값이 이 모양을 따른다면 평균에서 표준편차의 2배 밖은 약 4.6%, 3배 밖은 약 0.27% 만 나옵니다. 이 화면은 실제로 센 개수와 종 모양이라면 나왔을 개수를 나란히 보여, 크게 움직인 날이 그보다 얼마나 잦았는지 견줄 수 있게 합니다.", ["chart:등락 분포 — 어디까지가 흔했나", "compare:등락 분포 견주기"]],
  ["event", "만기 주 · 분기 만기", "옵션 만기일 네 마녀의 날 세 마녀 셋째 금요일 opex quad witching 월말 효과", "미국의 월간 옵션은 보통 매달 셋째 금요일에 끝나며, 이 화면은 그 금요일이 든 월~금을 만기 주라고 부릅니다. 3 · 6 · 9 · 12월에는 지수 선물도 함께 끝나 분기 만기라고 하고 거래량이 늘곤 합니다. 만기 주라고 주가가 정해진 쪽으로 움직인다는 뜻은 아닙니다. 이 종목이 만기 주에 정말 더 흔들리거나 거래량이 늘었는지는 차트 탭 칸에서 \"흔들림\" · \"거래량\"을 눌러 볼 수 있습니다.", "chart:월말 · 만기 주 · 휴장 앞뒤"],
  ["stat", "요일 효과", "요일별 월요일 금요일 요일 차이 weekday 무슨 요일", "요일에 따라 등락이 달랐는지를 가리키는 말입니다. 이 화면은 하루 등락(전날 종가 대비)을 그날의 요일로 나눠 평균·가운데 값·오른 날 비율을 셉니다. 요일은 미국 거래일 날짜 기준이라 한국에서는 다음 날 새벽에 끝나는 장입니다(미국 월요일 장은 한국 화요일 새벽에 끝남). 요일 칸마다 날 수가 적어 차이가 우연일 수 있으니 95% 구간을 함께 보세요.", ["chart:요일별 하루 등락", "compare:요일별 하루 등락 견주기"]],
  ["stat", "표본 부족", "표본 샘플 횟수 적음 우연", "센 횟수가 너무 적어 결과가 우연일 수 있다는 표시입니다. 이 화면은 서로 겹치지 않는 경우가 10번 미만이면 이 표시를 붙이고 비율의 구간을 계산하지 않습니다. 이 표시가 붙은 값은 참고로만 보세요.", ["chart:거래량 많았던 날 뒤 움직임", "chart:신고가 · 신저가 뒤 움직임", "chart:오를 가능성"]],
  ["stat", "95% 구간", "신뢰구간 윌슨 구간 오차 범위", "센 비율이 우연 때문에 흔들릴 수 있는 범위입니다. 예를 들어 \"오른 비율 60% (95% 40~77%)\"라면 실제 성향은 40%일 수도 77%일 수도 있다는 뜻입니다. 구간 안에 50% 가 들어 있으면 한쪽이 더 많았다고 말하기 어렵습니다.", ["chart:거래량 많았던 날 뒤 움직임", "chart:신고가 · 신저가 뒤 움직임", "chart:오를 가능성"]],
  ["stat", "겹치지 않는 표본", "겹침 독립 비중첩 중복", "\"5일 뒤 등락\"을 날마다 세면 이웃한 날끼리 4일이 겹쳐 같은 움직임을 여러 번 센 셈이 됩니다. 그래서 기간만큼 서로 떨어진 날만 따로 센 것을 겹치지 않는 표본이라 하고, 구간 계산에는 이것만 씁니다.", ["chart:거래량 많았던 날 뒤 움직임", "chart:신고가 · 신저가 뒤 움직임", "chart:오를 가능성"]],
  ["stat", "기준선 · 모든 날", "베이스라인 견줄 기준 아무 날", "어떤 날(예: 거래량이 많았던 날) 뒤의 결과가 특별한지 보려면 견줄 대상이 필요합니다. 이 화면은 같은 종목의 \"모든 날\" 또는 \"아무 날이나 골랐을 때\"의 값을 나란히 보여 줍니다. 차이가 작으면 그날이 특별하지 않았다는 뜻입니다.", ["chart:거래량 많았던 날 뒤 움직임", "chart:신고가 · 신저가 뒤 움직임", "chart:오를 가능성"]],
  ["stat", "%p (퍼센트포인트)", "퍼센트 포인트 %p 차이", "두 % 값의 차이를 말할 때 쓰는 단위입니다. 40% 에서 50% 가 되면 10%p 늘어난 것이고, 비율로는 25% 늘어난 것입니다.", ["chart:오를 가능성", "compare:원화로 보면 견주기", "explore:시장 폭"]],
  ["stat", "브라이어 점수", "brier 적중률 검증 보정", "\"오를 가능성 60%\" 같은 확률이 실제 결과와 얼마나 가까웠는지 재는 점수입니다. 0 에 가까울수록 잘 맞은 것이고, 늘 50% 라고만 말하면 0.25 가 나옵니다. 이 화면은 기준선의 점수와 나란히 보입니다.", "chart:오를 가능성"],
  ["stat", "지난 기록", "과거 성과 백테스트 예측 아님", "이 화면의 \"~한 날 뒤 움직임\" 칸은 저장된 기간에 실제로 있었던 일을 센 것입니다. 그 기간의 시장 흐름이 그대로 담겨 있어, 앞으로도 같다는 뜻이 아니며 확률이나 예측이 아닙니다.", ["chart:거래량 많았던 날 뒤 움직임", "chart:RSI 가 높았던 날 · 낮았던 날 뒤", "chart:들고 있었다면"]],

  ["option", "옵션 · 콜 · 풋", "call put 옵션이란 권리", "옵션은 정해진 날(만기)까지 정해진 가격(행사가)에 주식을 사거나 팔 수 있는 권리입니다. 살 권리를 콜, 팔 권리를 풋이라 합니다. 이 화면은 옵션을 거래하지 않고 옵션 가격에 담긴 정보만 읽습니다.", "chart:옵션 시장이 본 확률"],
  ["option", "행사가 · 만기", "strike 만기일 expiry", "행사가는 옵션으로 주식을 사거나 팔기로 정한 가격, 만기는 그 권리가 끝나는 날입니다.", "chart:옵션 시장이 본 확률"],
  ["option", "내재변동성 (IV)", "iv implied volatility 옵션 비싼가", "옵션 가격에서 거꾸로 셈한 변동성으로, 시장이 만기까지 가격이 얼마나 출렁일 것으로 보고 값을 매겼는지를 나타냅니다. 실적 발표 같은 큰 일정을 앞두면 높아지는 일이 많습니다.", "chart:옵션 시장이 본 확률"],
  ["option", "실현변동성 (RV)", "rv realized 실제 변동성 20일", "지난 가격에서 실제로 잰 변동성입니다. 이 화면은 최근 20일 값을 IV 와 나란히 보입니다. IV 는 앞으로에 대한 시장의 값매김, RV 는 이미 지나간 움직임입니다.", "chart:옵션 시장이 본 확률"],
  ["option", "위험중립 확률", "옵션 확률 n(d2) 디지털 시장이 본 확률", "옵션 가격에서 거꾸로 셈한 \"시장 가격에 담긴 확률\"입니다. 옵션을 사고파는 사람들이 위험에 값을 더 치르기 때문에 실제로 일어날 확률과 다를 수 있고, 표본에서 센 값이 아니라 통계적 신뢰구간도 없습니다.", "chart:옵션 시장이 본 확률"],
  ["option", "스큐", "skew 변동성 스마일 풋 스큐", "행사가에 따라 내재변동성이 다른 것을 말합니다. 주식은 보통 지금 가격보다 낮은 행사가(풋 쪽)의 IV 가 더 높습니다. 그래서 IV 하나로 셈한 확률과 행사가별 IV 로 셈한 확률이 달라집니다.", "chart:옵션 시장이 본 확률"],
  ["option", "호가 · 참고 호가", "bid ask 매수호가 매도호가 스프레드 indicative 중간가", "매수 호가(bid)는 사려는 쪽이 부른 가장 높은 값, 매도 호가(ask)는 팔려는 쪽이 부른 가장 낮은 값, 중간가는 둘의 가운데입니다. 이 화면의 옵션 호가는 실제 체결용이 아닌 \"참고 호가(indicative)\"라, 호가를 어디로 잡느냐에 따른 값의 범위를 함께 보입니다.", "chart:옵션 시장이 본 확률"],

  ["firm", "매출 · 영업이익 · 순이익", "revenue 영업익 net income 이익률 실적", "매출은 물건·서비스를 판 금액, 영업이익은 거기서 원가와 운영 비용을 뺀 본업의 이익, 순이익은 이자·세금까지 다 뺀 뒤 남은 이익입니다. 이익률은 이익을 매출로 나눈 값입니다.", ["compare:실적 · 주가 배수 견주기", "lens:렌즈 — 이익이 늘고 있나"]],
  ["firm", "EPS (주당순이익)", "eps 주당 순이익 earnings per share", "순이익을 주식 수로 나눈 값으로, 주식 1주가 번 이익입니다. 실적 발표 때 가장 많이 견주는 숫자입니다.", ["compare:실적 · 주가 배수 견주기", "lens:렌즈 — 이익이 늘고 있나", "lens:렌즈 — 배수와 유형"]],
  ["firm", "PER · PSR", "per pe psr 주가수익비율 밸류에이션 배수 멀티플", "PER 은 주가를 EPS 로 나눈 값으로, 지금 이익의 몇 배 값에 거래되는지입니다. PSR 은 시가총액을 매출로 나눈 값입니다. 이익이 적자면 PER 은 셈할 수 없습니다. 업종과 성장 속도에 따라 보통 수준이 크게 다릅니다.", ["compare:실적 · 주가 배수 견주기", "lens:렌즈 — 배수와 유형"]],
  ["firm", "TTM (최근 4분기 합)", "ttm trailing 최근 12개월 연환산", "가장 최근 네 분기의 값을 더한 것입니다. 회계연도가 끝나기를 기다리지 않고 최근 1년 치를 볼 때 씁니다.", ["compare:실적 · 주가 배수 견주기", "lens:렌즈 — 배수와 유형"]],
  ["firm", "실적 서프라이즈", "어닝 서프라이즈 쇼크 컨센서스 예상치 가이던스", "발표된 이익(EPS)이 증권가 예상치보다 얼마나 높거나 낮았는지입니다. 예상보다 좋아도 앞으로의 전망(가이던스)이 기대에 못 미치면 주가가 내리는 일도 있습니다.", ["chart:실적 발표 때 움직임", "compare:실적 발표 때 움직임 견주기"]],
  ["firm", "섹터 · 산업 · 테마", "업종 gics 분류", "섹터는 회사를 11개 큰 업종으로 나눈 것(기술·금융·헬스케어 등), 산업은 그 안의 더 작은 분류입니다. 테마는 반도체·전력처럼 이 화면이 산업을 묶어 만든 묶음입니다.", ["explore:섹터 비교", "explore:시장 지도", "explore:테마별 비교"]],

  ["etf", "ETF", "상장지수펀드 qqq spy 지수 추종", "여러 종목을 한 바구니에 담아 주식처럼 사고팔 수 있게 만든 펀드입니다. QQQ 는 나스닥 100, SPY 는 S&P 500 을 따라갑니다.", ["chart:한눈에 보기", "explore:ETF 종류별 비교", "chart:레버리지, 오래 들면"]],
  ["etf", "레버리지 ETF", "3배 2배 soxl 음의 복리 변동성 잠식 녹는다", "지수의 하루 등락률의 2배·3배를 따라가도록 만든 ETF 입니다. 배수는 하루 단위로만 맞추기 때문에, 오르내림이 반복되면 오래 들었을 때 결과가 \"지수 등락의 3배\"보다 낮아질 수 있습니다(음의 복리).", ["chart:레버리지, 오래 들면", "explore:ETF 종류별 비교"]],
  ["etf", "총보수 · 운용자산", "expense ratio aum 수수료 보수", "총보수는 ETF 를 들고 있는 동안 해마다 자산에서 떼어 가는 운용 비용의 비율입니다. 따로 내는 돈이 아니라 가격에 이미 반영됩니다. 운용자산(AUM)은 그 ETF 에 들어 있는 돈의 크기입니다.", ["chart:한눈에 보기", "explore:종목 찾기", "explore:ETF 종류별 비교"]],
  ["etf", "배당락일 · 지급일", "배당 기준일 ex-dividend 언제 사야 배당", "배당락일은 이날부터 산 사람은 이번 배당을 받지 못하는 날입니다. 배당을 받으려면 배당락일 전날까지 사서 들고 있어야 합니다. 지급일은 배당금이 실제로 들어오는 날입니다. 배당락일에는 주가가 배당만큼 낮게 시작하는 일이 많습니다.", ["calendar:다가오는 일정", "watch:내 보유로 받는 배당", "chart:실적 · 배당 · 분할 표시"]],
  ["etf", "배당수익률 · 분배금", "배당률 시가배당률 yield", "배당수익률은 1년 동안 받는 주당 배당금을 주가로 나눈 값입니다. ETF 가 주는 배당은 분배금이라 부릅니다. 이 화면의 배당수익률은 지난 1년에 실제로 준 금액 기준입니다.", "watch:내 보유로 받는 배당"],

  ["mine", "평균 단가 (평단)", "평단 매입가 원가 본전", "여러 번 나눠 산 주식의 1주당 평균 매입 가격입니다. (산 금액의 합 ÷ 가진 주식 수)로 셈하며, 지금 가격이 이보다 높으면 평가 이익입니다.", ["chart:평균 단가 계산기", "watch:산 기록 · 평균 단가", "chart:여러 번 나눠 산다면"]],
  ["mine", "물타기 · 불타기", "추가 매수 평단 낮추기", "물타기는 산 값보다 내렸을 때 더 사서 평균 단가를 낮추는 것, 불타기는 올랐을 때 더 사는 것입니다. 물타기는 평균 단가를 낮추지만 그 종목에 걸린 돈은 늘어납니다.", "chart:평균 단가 계산기"],
  ["mine", "평가 손익 · 확정 손익", "실현 손익 미실현 평가금액 수익금", "평가 손익은 아직 팔지 않은 주식을 지금 가격으로 쳤을 때의 손익이라 가격에 따라 계속 바뀝니다. 확정(실현) 손익은 실제로 팔아서 굳은 손익이며, 세금은 확정 손익에 매깁니다.", ["watch:판 기록 · 확정 손익", "watch:내 보유 한눈에"]],
  ["mine", "양도소득세", "양도세 해외주식 세금 기본공제 신고", "해외 주식을 팔아 실제로 남긴 이익에 내는 세금입니다. 한 해 동안의 이익과 손실을 합친 뒤 기본공제를 뺀 나머지에 세율을 곱합니다. 세율과 공제 금액은 법이 바뀔 수 있어 이 화면이 쓰는 값과 확인한 날짜는 세금 카드에 적어 두었습니다. 이 화면은 어림셈이며 세무 자문이 아닙니다.", ["watch:지금 모두 판다면 세금은", "lens:렌즈 — 세후로 보기"]],
  ["mine", "리밸런싱", "비중 조절 목표 비중 재조정", "가격이 변해 달라진 종목별 비중을 처음 정한 비중으로 되돌리는 것입니다. 많이 오른 것을 덜고 적게 오른 것을 더하게 됩니다.", "watch:내가 정한 비중에 맞추려면"],
  ["mine", "매수 후 보유 (들고 있었다면)", "바이 앤 홀드 buy and hold 장기 보유 계속 들고 산 날 보유 기간 그대로 들고", "한 번 산 뒤 중간에 사고팔지 않고 그대로 들고 있는 것입니다. 이 화면의 \"들고 있었다면\" 칸은 저장된 모든 날을 \"그날 종가에 산 날\"로 놓고 1·3·6개월(21·63·126거래일) 뒤 등락이 얼마나 갈렸는지 셉니다. 하루 차이로 산 날끼리는 기간이 거의 겹쳐 서로 독립이 아니어서, 겹치지 않는 날만 따로 센 값을 함께 보입니다.", ["chart:들고 있었다면", "compare:들고 있었다면 견주기", "chart:크게 오른 날을 놓쳤다면"]],
  ["mine", "적립식 (나눠 사기)", "dca 분할매수 정기 매수 매달", "한 번에 사지 않고 일정한 금액을 정해진 간격(예: 매달)으로 나눠 사는 방법입니다. 산 시점에 따른 운의 영향을 줄이지만, 한 번에 샀을 때보다 결과가 늘 좋은 것은 아닙니다.", ["chart:매달 나눠 샀다면", "compare:매달 나눠 샀다면 견주기"]],

  ["event", "FOMC", "연준 기준금리 금리 결정 파월 점도표", "미국 중앙은행(연준)이 기준금리를 정하는 회의로 1년에 8번 열립니다. 결과는 한국시간 새벽에 나오며, 금리 방향에 대한 기대가 바뀌면 주식시장 전체가 크게 움직이는 일이 많습니다.", ["calendar:다가오는 일정", "chart:경제 발표 날 움직임"]],
  ["event", "CPI · PCE (물가)", "소비자물가 인플레이션 근원 물가 발표", "CPI 는 소비자물가지수, PCE 는 개인소비지출 물가로 둘 다 물가가 얼마나 올랐는지 재는 지표입니다. 연준이 금리를 정할 때 보는 숫자라, 예상과 다르게 나오면 시장이 크게 움직일 수 있습니다.", ["chart:경제 발표 날 움직임", "calendar:다가오는 일정"]],
  ["event", "고용 보고서", "비농업 고용 nfp 실업률 고용지표", "미국에서 한 달 동안 일자리가 얼마나 늘었는지와 실업률을 알리는 발표로, 보통 매달 첫 금요일에 나옵니다. 물가와 함께 연준의 금리 판단에 쓰입니다.", ["chart:경제 발표 날 움직임", "calendar:다가오는 일정"]],
  ["event", "국채 금리", "10년물 2년물 미국채 금리 수익률", "미국 정부가 돈을 빌릴 때의 이자율로, 시장에서 날마다 바뀝니다. 10년물 금리가 오르면 먼 미래의 이익에 값을 덜 쳐주게 되어 성장주가 흔들리는 일이 많습니다.", "lens:렌즈 — 금리 국면"],
  ["event", "시장 폭", "breadth 등락 종목 수 오른 종목 비율 50일선 위 비율 쏠림 지수와 엇갈림", "지수가 얼마나 올랐는지가 아니라 몇 종목이 함께 올랐는지를 보는 값입니다. 이 화면은 날마다 오른 종목 비율과, 종가가 자기 50일 평균선보다 높은 종목 비율 두 가지를 셉니다. 큰 회사 몇 곳이 크게 오르면 지수는 올라도 내린 종목이 더 많을 수 있습니다. 지금 지수에 든 종목으로 지난날까지 세기 때문에 지난 비율이 실제보다 높게 나올 수 있습니다.", ["explore:시장 폭", "explore:시장 지도"]],
  ["event", "등락선", "누적 등락선 등락주선 advance decline line ad line 오른 종목 빼기 내린 종목", "날마다 오른 종목 수에서 내린 종목 수를 빼고, 그 값을 계속 더해 이은 선입니다. 지수는 큰 회사에 무게를 더 두지만 등락선은 모든 종목을 한 표씩 셉니다. 그래서 지수가 새로 최고를 썼는데 등락선은 못 쓴 날이면 적은 수의 큰 회사가 지수를 끌었을 수 있습니다. 그 뒤 주가가 어떻게 되는지를 뜻하지는 않습니다.", ["explore:시장 폭"]],
  ["event", "시장 지도 · 가중 등락", "히트맵 heatmap 트리맵 지도 칸 크기 칸 색 시가총액 가중 평균", "시장 지도는 회사를 섹터나 테마로 묶어 한 장에 그린 그림입니다. 칸 크기는 시가총액, 칸 색은 등락(또는 거래량 배수)입니다. 가중 등락은 회사마다의 등락을 시가총액 크기만큼 무게를 두어 평균한 값이라 큰 회사의 움직임이 더 많이 반영됩니다. 그래서 오른 회사 수가 더 많아도 가중 등락은 내릴 수 있습니다.", ["explore:시장 지도", "explore:섹터 비교"]],
  ["event", "휴장 · 조기 폐장", "휴장일 미국 공휴일 반장", "미국 증시가 쉬는 날이 휴장일이고, 추수감사절 다음 날처럼 평소보다 일찍(미국 동부시간 13:00) 끝나는 날이 조기 폐장입니다. 휴장일에는 그날 일봉이 생기지 않습니다.", [":장 시간표", "calendar:다가오는 일정"]]
].map((x, i) => { const gos = glsGos(x[4]); return { i, g: x[0], t: x[1], a: x[2] || "", x: x[3], go: gos[0] || "", gos }; });
const glsNorm = t => String(t == null ? "" : t).normalize("NFC").toLowerCase().replace(/[·,()'"“”\/]/g, " ").replace(/\s+/g, " ").trim();
// 낱말이 모두 들어 있는지(붙여 쓴 것도 찾는다: "가운데값" → "가운데 값")
// 영문·숫자 낱말은 낱말의 앞머리부터 맞아야 한다("iv" 가 "indicative" 속 글자에 걸리지 않게)
const glsHas = (hay, words) => { const h = glsNorm(hay), j = h.replace(/ /g, ""), P = h.split(" "); return words.every(w => (/^[\x00-\x7f]+$/.test(w) ? P.some(p => p.startsWith(w)) : h.includes(w) || j.includes(w))); };
// 용어 찾기 → 잘 맞는 순(0 말이 그 글자로 시작, 1 말에 들어 있음, 2 다른 말에 들어 있음, 3 뜻풀이에 들어 있음). deep 이 false 면 뜻풀이는 찾지 않는다. 묶음 g 를 주면 그 안에서만
function glsFind(list, q, deep, g) {
  const L = g ? list.filter(x => x.g === g) : list, n = glsNorm(q), w = n.split(" ").filter(Boolean); if (!w.length) return L.slice();
  const j = n.replace(/ /g, ""), rank = x => { const parts = glsNorm(x.t).split(" ");
    if (parts.some(p => p.startsWith(j)) || glsNorm(x.t).replace(/ /g, "").startsWith(j)) return 0; if (glsHas(x.t, w)) return 1; if (glsHas(x.a, w)) return 2; return deep && glsHas(x.t + " " + x.a + " " + x.x, w) ? 3 : -1; };
  return L.map(x => ({ x, r: rank(x) })).filter(o => o.r >= 0).sort((a, b) => a.r - b.r || a.x.i - b.x.i).map(o => o.x);
}
// 목록 점검: 빈 칸·겹친 말·모르는 묶음·없는 "가는 곳"(ids = quickfind.js QF_LIST 의 id 목록) → 문제 글 목록(없으면 [])
function glsCheck(list, ids) {
  const bad = [], seen = new Set(), G = GLS_GROUPS.map(x => x[0]);
  list.forEach(x => { if (!x.t || !x.x) bad.push("빈 칸: " + x.i); if (seen.has(x.t)) bad.push("겹친 말: " + x.t); seen.add(x.t); if (!G.includes(x.g)) bad.push("모르는 묶음: " + x.t); (Array.isArray(x.gos) ? x.gos : x.go ? [x.go] : []).forEach(go => { if (ids && !ids.includes(go)) bad.push("없는 곳: " + x.t + " → " + go); }); });
  return bad;
}
// 이름 묶음으로 용어 고르기: 준 순서대로, 없는 말·겹친 말은 뺀다(glshelp.js 의 "?" 버튼이 그 칸의 말만 보일 때 쓴다)
function glsPick(list, names) { const out = []; (Array.isArray(names) ? names : []).forEach(n => { const x = typeof n === "string" ? list.find(o => o.t === n) : null; if (x && !out.includes(x)) out.push(x); }); return out; }
if (typeof module !== "undefined") module.exports = { GLS_GROUPS, GLS_TERMS, GLS_GO_MAX, glsGos, glsNorm, glsFind, glsCheck, glsPick };

if (typeof document !== "undefined" && typeof window !== "undefined") (function () {
  const head = document.querySelector(".top"); if (!head) return;
  const mk = (to, tag, text, cls) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; if (to) to.appendChild(x); return x; };
  const st = document.createElement("style");
  st.textContent = ".glsopen{min-height:40px;padding:6px 14px;border-radius:999px;border:1px solid var(--line);font-size:13px;font-weight:600;color:var(--soft);margin:-6px 0 -6px auto}.top .glsopen+.qfopen{margin-left:0}.top:has(.glsopen){gap:8px}"
    + "#glsBox{position:fixed;inset:0;width:100%;height:100%;height:100dvh;max-width:none;max-height:none;margin:0;padding:0;border:0;background:var(--bg);color:var(--ink)}#glsBox[open]{display:flex;flex-direction:column}#glsBox::backdrop{background:rgba(0,0,0,.6)}"
    + "#glsForm{display:flex;gap:8px;padding:12px 16px 8px;flex:0 0 auto}#glsIn{flex:1 1 auto;min-width:0;font:inherit;font-size:16px;color:var(--ink);background:var(--panel);border:1px solid var(--line);border-radius:12px;padding:10px 12px;min-height:44px}#glsIn::placeholder{color:var(--muted)}#glsIn:focus-visible{outline:2px solid var(--ma20);outline-offset:1px}#glsForm .wbtn{min-height:44px;flex:0 0 auto}"
    + "#glsGroups{display:flex;gap:6px;overflow-x:auto;scrollbar-width:none;padding:0 16px 10px;border-bottom:1px solid var(--line);flex:0 0 auto}#glsGroups::-webkit-scrollbar{display:none}#glsGroups button{flex:0 0 auto;min-height:40px;padding:6px 12px;border-radius:999px;border:1px solid var(--line);font-size:13px;color:var(--soft)}#glsGroups button[aria-pressed=true]{background:var(--ink);color:var(--bg);border-color:var(--ink);font-weight:600}"
    + "#glsOut{flex:1 1 auto;overflow-y:auto;overscroll-behavior:contain;padding:4px 16px 32px}#glsOut h2{margin:18px 0 2px;font-size:13px;font-weight:600;color:var(--soft)}#glsOut>p{margin:12px 0 0;font-size:13px;color:var(--soft)}"
    + ".glsitem{padding:12px 0;border-bottom:1px solid var(--line);display:flex;flex-direction:column;align-items:flex-start;gap:6px}.glsitem h3{margin:0;font-size:15.5px;font-weight:600;color:var(--ink)}.glsitem p{margin:0;font-size:14px;line-height:1.6;color:var(--soft);overflow-wrap:anywhere}.glsgos{display:flex;flex-direction:column;align-items:flex-start;gap:6px;max-width:100%}.glsitem .wbtn{white-space:normal;text-align:left}.glsitem.glson h3{color:var(--ma5)}"
    + "#qfOut li.glsli{display:block;padding:10px 0}#qfOut li.glsli b{display:block;font-size:14.5px;font-weight:600}#qfOut li.glsli span{display:block;margin-top:2px;font-size:13px;line-height:1.55;color:var(--soft);overflow-wrap:anywhere}#qfOut .glsmore{margin-top:8px}#glsOut .glsall{margin-top:14px}"
    + "@media (min-width:700px){#glsBox{inset:6vh auto auto 50%;transform:translateX(-50%);width:640px;height:80vh;border:1px solid var(--line);border-radius:16px}}";
  document.head.appendChild(st);
  const open = mk(null, "button", "용어", "glsopen"); open.type = "button"; open.setAttribute("aria-haspopup", "dialog"); open.setAttribute("aria-label", "용어 풀이 열기");
  const qf = head.querySelector(".qfopen"); if (qf) head.insertBefore(open, qf); else head.appendChild(open);
  const box = mk(document.body, "dialog"); box.id = "glsBox"; box.setAttribute("aria-label", "용어 풀이");
  const form = mk(box, "form"), inp = mk(form, "input"), shut = mk(form, "button", "닫기", "wbtn"), groups = mk(box, "div"), out = mk(box, "div"); form.id = "glsForm"; groups.id = "glsGroups"; out.id = "glsOut"; form.autocomplete = "off";
  inp.id = "glsIn"; inp.type = "search"; inp.maxLength = 30; inp.placeholder = "예: 종가, 낙폭, 분위수"; inp.enterKeyHint = "search"; inp.spellcheck = false; inp.setAttribute("aria-label", "찾을 용어"); shut.type = "button";
  groups.setAttribute("role", "group"); groups.setAttribute("aria-label", "용어 묶음");
  let grp = "", mark = "", only = null, onlyOf = "";   // only = "?" 버튼으로 왔을 때 보일 말 묶음(glsPick 결과), onlyOf = 그 칸 이름
  [["", "전체"]].concat(GLS_GROUPS).forEach(([k, name]) => { const b = mk(groups, "button", name); b.type = "button"; b.dataset.glsg = k; });
  const featName = id => { const k = id.indexOf(":"), tab = id.slice(0, k), tabs = typeof QF_TABS !== "undefined" ? QF_TABS : {}; return (tabs[tab] ? tabs[tab] + " 탭 · " : "") + id.slice(k + 1); };
  function item(to, x) {
    const a = mk(to, "article", null, "glsitem" + (x.t === mark ? " glson" : "")); mk(a, "h3", x.t); mk(a, "p", x.x);
    if (x.gos.length && typeof window.qfGo === "function") {   // 가는 곳이 여럿이면 버튼을 그만큼(첫 버튼에만 "이 말이 쓰이는 곳" 머리말)
      const row = x.gos.length > 1 ? mk(a, "div", null, "glsgos") : a;
      x.gos.forEach((go, k) => { const b = mk(row, "button", (k ? "" : "이 말이 쓰이는 곳: ") + featName(go), "wbtn"); b.type = "button"; b.addEventListener("click", () => { done(); window.qfGo(go); }); });
    }
    return a;
  }
  function paint() {
    const q = inp.value, L = glsFind(GLS_TERMS, q, true, grp); out.textContent = ""; out.scrollTop = 0;
    [...groups.children].forEach(b => b.setAttribute("aria-pressed", String(b.dataset.glsg === grp)));
    if (only && only.length && !glsNorm(q) && !grp) {   // 한 칸의 "?" 로 왔을 때: 그 칸에 나오는 말만. 글자를 치거나 묶음을 고르면 평소 화면으로
      mk(out, "h2", (onlyOf ? "“" + onlyOf + "” 칸에 나오는 말" : "이 칸에 나오는 말") + " · " + only.length + "개"); only.forEach(x => item(out, x));
      const all = mk(out, "button", "용어 " + GLS_TERMS.length + "개 모두 보기", "wbtn glsall"); all.type = "button"; all.addEventListener("click", () => { only = null; onlyOf = ""; paint(); });
      mk(out, "p", "이 화면에 나오는 말을 쉬운 말로 풀어 쓴 것입니다. 뜻을 알려 줄 뿐 어떤 값이 좋다·나쁘다거나 매수·매도를 권하는 내용이 아닙니다."); return;
    }
    if (!L.length) { mk(out, "p", "“" + q.trim() + "” 에 맞는 용어가 없습니다. 짧은 낱말로 바꾸거나 묶음을 \"전체\"로 바꿔 보세요."); return; }
    if (glsNorm(q)) { mk(out, "h2", "찾은 용어 · " + L.length + "개"); L.forEach(x => item(out, x)); }
    else GLS_GROUPS.forEach(([k, name]) => { const G = L.filter(x => x.g === k); if (!G.length) return; mk(out, "h2", name + " · " + G.length + "개"); G.forEach(x => item(out, x)); });
    mk(out, "p", "이 화면에 나오는 말을 쉬운 말로 풀어 쓴 것입니다. 뜻을 알려 줄 뿐 어떤 값이 좋다·나쁘다거나 매수·매도를 권하는 내용이 아닙니다.");
  }
  // term = 처음에 보일 말(있으면 그 말을 맨 위로 맞추고 제목을 노랗게)
  // term 이 이름 묶음이면 그 말들만 보인다(둘째 값 = 그 칸 이름). 묶음에 아는 말이 하나도 없으면 평소처럼 전체
  function show(term, of) {
    only = Array.isArray(term) ? glsPick(GLS_TERMS, term) : null; if (only && !only.length) only = null; onlyOf = only && typeof of === "string" ? of : "";
    mark = typeof term === "string" ? term : ""; grp = ""; inp.value = "";
    if (!box.open) { if (typeof box.showModal === "function") box.showModal(); else box.setAttribute("open", ""); }
    paint();
    const hit = mark ? out.querySelector(".glson") : null; if (hit) out.scrollTop = hit.offsetTop - out.offsetTop - 8;
    (hit || only ? shut : inp).focus({ preventScroll: true });   // 한 말을 보러 왔을 때는 자판이 올라와 가리지 않게
  }
  function done() { if (box.open) { if (typeof box.close === "function") box.close(); else box.removeAttribute("open"); } }
  open.addEventListener("click", () => show("")); shut.addEventListener("click", done); inp.addEventListener("input", () => { mark = ""; only = null; onlyOf = ""; paint(); });
  form.addEventListener("submit", e => { e.preventDefault(); inp.blur(); });
  groups.addEventListener("click", e => { const b = e.target.closest("button[data-glsg]"); if (!b) return; grp = b.dataset.glsg; only = null; onlyOf = ""; paint(); });
  box.addEventListener("click", e => { if (e.target === box) done(); });   // 넓은 화면에서 바깥 어두운 곳을 누르면 닫힘
  window.glsOpen = show;
  // "찾기"(quickfind.js) 결과에 용어 뜻을 함께 보인다. 말·다른 말이 맞는 것만(뜻풀이 속 낱말까지 찾으면 너무 많이 나온다). 보인 개수를 돌려준다
  window.glsHits = function (to, q, close) {
    const n = glsNorm(q); if (n.replace(/ /g, "").length < 2) return 0;
    const L = glsFind(GLS_TERMS, q, false, ""); if (!L.length) return 0;
    mk(to, "h2", "용어 풀이 · " + L.length + "개"); const ul = mk(to, "ul");
    L.slice(0, 3).forEach(x => { const li = mk(ul, "li", null, "glsli"); mk(li, "b", x.t); mk(li, "span", x.x); });
    const b = mk(to, "button", L.length > 3 ? "용어 풀이에서 " + L.length + "개 모두 보기" : "용어 풀이 열기", "wbtn glsmore"); b.type = "button";
    b.addEventListener("click", () => { if (typeof close === "function") close(); if (L.length === 1) { show(L[0].t); return; } show(""); inp.value = q.trim().slice(0, 30); paint(); shut.focus({ preventScroll: true }); });
    return L.length;
  };
})();
