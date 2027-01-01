// mybackup.js — 관심종목 탭 "적어 둔 값 백업 · 되살리기" 칸 (2026-12-22 개발 작업).
// 2026-12-23: 화면 꾸밈(ui) — 즐겨찾기(favbar.js "ui-favs")·차트 탭 감춘 칸(charthide.js "chart-hide-v1")·비교 탭 감춘 표(cmphide.js "cmp-hide-v1")도 함께 들어간다. 골라 둔 것이 있을 때만 넣는다(예전 백업과의 "바뀜" 비교가 그대로 맞게).
// 2026-12-23 08:3x: 칸 접힘(ui.fold) — cardfold.js "ui-card-fold" 의 {칸 id: 1 펼침 | 0 접힘}. 눌러서 정해 둔 칸이 있을 때만 넣는다. 합칠 때는 칸마다(글에 있는 칸만 글의 것으로). 접힘은 자주 바뀌므로 "백업한 뒤 바뀜" 판정(bakNoFold)에서는 뺀다.
// 2026-12-23 11:5x: 칸마다 고른 값(ui.pick) — 차트·비교 탭의 칸이 기기에 기억하는 "기간 · 길이 · 보기"(BAK_PICKS 의 저장 이름 51개 → 12:1x 부터 61개: 차트·비교 탭 밖의 고른 값 10개 더함, 16:5x 부터 64개(그 사이 "함께 움직인 정도" 1개): 뉴스·시장 탐색 보기 2개 더함)를 {저장 이름: 저장된 글자 그대로}로 넣는다. 고른 적이 있는 칸만 넣는다. 합칠 때는 이름마다(글에 있는 것만 글의 것으로). 자주 바뀌므로 칸 접힘처럼 "백업한 뒤 바뀜" 판정에서는 뺀다. 각 칸은 화면을 열 때 한 번만 읽으므로 되살린 값은 화면을 다시 열어야 보인다(각 칸이 읽을 때 스스로 값을 검사한다 — 모르는 값이면 처음 값).
// 2026-12-23 13:0x: 관심종목 탭 카드 펼침(ui.wopen) — 모아보기 · 내 보유 · 1년 · 배당 · 세금 · 일부 팔기 · 판 기록 · 속 보기 · 목표 카드가 기기에 기억하는 펼침("watch-…-open" = "1"/"0", BAK_WOPEN 9개)을 {저장 이름: 1 펼침 | 0 접힘}으로 넣는다. 눌러서 정해 둔 카드만 넣는다. 합칠 때는 카드마다(글에 있는 것만 글의 것으로). "백업한 뒤 바뀜" 판정에서는 뺀다. 되살리면 화면에 보이는 카드는 머리 버튼을 대신 눌러 바로 접고 편다(다시 열 필요 없음).
// 2026-12-23 19:1x: 시장 탐색 탭 "저장한 조건"(ui.saved) — xsaved.js "explore-saved" 의 [{name, c}] 를 그 파일의 xsvRead 로 거른 모양 그대로 넣는다(저장한 것이 있을 때만). 합칠 때는 조건마다: 지금 것 먼저, 같은 조건이면 이름만 글의 것으로, 모두 XSV_MAX 개까지. 사람이 이름 붙여 둔 값이라 "백업한 뒤 바뀜" 판정에 넣는다. 되살리면 바로 보인다(xsaved.js 가 "storage" 이벤트를 듣는다).
// 평균 단가·주식 수, 내 가격선, 세금 칸, 섞기 몫, 목표 비중, 판 기록(selllog.js)은 이 기기(localStorage)에만 있어 브라우저 자료가 지워지거나 휴대폰을 바꾸면 사라진다.
// 2026-12-24: 산 기록(buylog.js "buy-log-v1")도 buy 로 함께 넣는다(적었을 때만, 합칠 때는 판 기록처럼 id 마다). 카드 펼침 "watch-buylog-open" 도.
// 2026-12-24 15:5x: 직접 적은 값 가운데 빠져 있던 셋을 더함(있을 때만 넣어 예전 백업과의 비교는 그대로).
//   chk = "이대로 맞음"(pricecheck.js "price-check-ok")의 글자 [id|날짜|가격] — 지금 담는 산 기록 · 판 기록에 있는 것만. 합칠 때는 더한다.
//   sell = "일부만 판다면"에 적은 {티커: {q, p}}(holdsell.js "hold-sell-v1"), each = "종목마다 따로 적기" {q, b, m}(holdwhat.js "hold-what-each"). 합칠 때는 종목마다. 이 둘은 셈해 보는 값이라 "백업한 뒤 바뀜" 판정에서 뺀다.
// 그 값을 글 한 덩어리로 복사해 두었다가 붙여 넣어 되살린다. 되살리기 전에 무엇이 바뀌는지 먼저 보이고, 되살린 뒤 한 번 되돌릴 수 있다.
// 2026-12-24 16:3x: 렌즈 탭에 적은 값(lens)과 비교 차트에 고른 종목(cmp)을 더함(처음 값과 다를 때만 넣어 예전 백업과의 비교는 그대로).
//   lens = {size: ⑤ 크기(lens.js "lens-size"), sell: ⑯ 옵션 매도(lens2.js "l2-sell"), tax: ⑰ 세후로 보기("l2-tax"), type: 기업 유형 {티커: 유형}("l2-type")}. 처음 값(BAK_LENS)과 같은 칸은 뺀다 — 렌즈 탭은 열기만 해도 처음 값을 적어 두기 때문이다.
//   합칠 때: 순자산 · 리스크 % · 세금 칸은 칸마다, 기업 유형은 종목마다, 가격 4칸(진입 · 손절 · 목표 · 피봇)과 옵션 매도 칸은 한 벌로(한 종목 것끼리라 섞으면 뜻이 달라진다). 지난해 만든 글이면 "올해 …" 칸(BAK_LENS_Y)은 넣지 않는다.
//   cmp = ["AVGO", …](compare.js "cmp-picked"). 글에 있으면 통째로 글의 것. 가격 4칸 · 옵션 매도 · cmp 는 셈해 보는 값이라 "백업한 뒤 바뀜" 판정에서 뺀다. 매매 기록(⑮, db lens_trades)은 저장소에 있어 넣지 않는다.
// 2026-12-24 19:0x: taxOld = 렌즈 ⑰ 의 "지난해에 적은 값"(lens2.js "l2-tax-prev" {연도: {칸: 값}}, 최근 3개 해)과 렌즈 탭 카드 펼침(ui.lopen, lens.js "lens-open")을 더함(있을 때만).
//   해가 바뀌었는데 아직 옮기지 않은 지난해 값도 taxOld 로 담는다. 지난해 만든 글의 "올해 …" 칸은 버리지 않고 그 해의 taxOld 로 넣는다. 합칠 때는 해마다 · 칸마다 글의 것으로.
//   lopen 은 펼친 카드만 적혀 있어(lens.js) 글에 있으면 통째로 글의 것. 자주 바뀌므로 "백업한 뒤 바뀜" 판정에서 뺀다.
// 되살리기 = 합치기: 글에 있는 값은 글의 것으로, 글에 없는 값은 지금 것 그대로(지우지 않는다). 가격선은 두 쪽을 합치되 종목마다 PL_MAX 개까지(지금 것 먼저).
// 관심종목 목록·메모·묶음은 저장소(db)에 있어 넣지 않는다(watch.js 의 목록 내보내기·가져오기). db·커넥터·외부로 아무것도 보내지 않는다. 글자는 textContent 로만.
// 2026-12-24 19:1x: taxDone = 세금 카드의 지난해들 확정 손익(holdtax.js "hold-tax-prev" {연도: "만 원 글자"}, 있을 때만). 지난해 만든 글의 "올해 확정 손익"도 버리지 않고 그 해의 taxDone 으로 넣는다. 합칠 때는 해마다 글의 것으로.
// 값을 읽고 쓰는 길: avgcalc.js avcMap·avcSet, pricelines.js·mixcmp.js 는 localStorage + "storage" 이벤트, holdtax.js 는 입력칸. watchjump.js·cardfold.js 앞, holdgoal.js 다음에 불러온다.
// bakRead·bakMerge·bakDiff·bakText·bakParse·bakCount·bakSig 는 node 로 테스트할 수 있다(avcClean·plClean·mxcParse·hgoClean·slgClean 을 전역으로 둘 것).
const BAK_APP = "us-stock-chart-backup", BAK_V = 1, BAK_MAX = 200000, BAK_AT = "my-backup-at", BAK_F = { avg: "평균 단가", qty: "주식 수", buy: "더 살 가격", add: "더 살 주식 수", goal: "원하는 평균 단가" };
const BAK_UI_ID = /^[A-Za-z][\w-]{0,40}$/, BAK_UI_KEYS = [["favs", "즐겨찾기", "개"], ["chartHide", "차트 탭 감춘 칸", "칸"], ["cmpHide", "비교 탭 감춘 표", "개"]], BAK_FOLD_MAX = 120;
// 칸마다 고른 값: [기기 저장 이름, 화면에 보일 칸 이름]. 그 칸 파일이 쓰는 이름과 글자까지 같아야 한다(칸을 새로 만들면 여기에 한 줄 더한다). 감춘 칸·접힘·섞기 몫·비교 그래프에 고른 종목은 다른 갈래라 넣지 않는다
const BAK_PICKS = [["text-size", "글자 크기"], ["top-fold", "맨 위 장 시간 · 데이터 상태 접힘"], ["chart-top-fold", "차트 종목 이름 아래 시세 기준 접힘"], ["cmp-row-slim", "비교 표를 한 종목 한 줄로"], ["explore-cond-fold", "시장 탐색 거르기 칸 접힘"], ["mvp-base", "시장 몫 · 종목 몫을 나눌 기준"], ["chart-bdz", "차트 볼린저 밴드"], ["chart-mytrades", "차트 산 날 · 판 날 보이기"], ["chart-mytrades-avg", "차트 내 평균 단가 선"], ["chart-mytrades-even", "차트 비용까지 본전 선"], ["chart-events", "차트 실적 · 배당 · 분할 보이기"], ["chart-bst", "차트 크게 오른 날을 놓쳤다면"], ["trade-cost-v1", "차트 사고팔 때 드는 비용"], ["avg-calc-fee", "차트 평균 단가 계산기 비용 넣기"], ["avg-calc-cash", "차트 평균 단가 계산기 쓸 돈"], ["watch-holdcal-mode", "관심종목 손익 달력 보기"], ["watch-holdcal-unit", "관심종목 손익 달력 달러 · 원화"], ["chart-buyplan", "차트 여러 번 나눠 산다면"], ["chart-trail", "차트 고점에서 떨어지면 팔았다면"], ["chart-vsd", "차트 거래량은 어느 쪽에 실렸나"], ["chart-sqz", "차트 잠잠했던 뒤, 크게 움직였나"], ["chart-stz", "차트 여러 번 멈췄던 가격대"], ["chart-dvw", "차트 가격과 RSI 가 엇갈린 뒤"], ["chart-dvw-kind", "차트 다이버전스 일반 · 히든"], ["chart-avf", "차트 그날부터 거래된 평균 가격"], ["chart-adx", "차트 추세가 강했던 날 · 약했던 날 뒤 (ADX)"], ["cmp-adx-span", "비교 ADX 추세 세기 기간"], ["chart-stopband", "실시간 차트 멈췄던 가격대 띠"], ["chart-avgline", "실시간 차트 그날부터 평균 가격 선"], ["hold-what", "관심종목 주가와 환율이 바뀐다면"], ["hold-sell-fee", "관심종목 일부만 판다면 비용 빼기"], ["hold-sell-want", "관심종목 일부만 판다면 받고 싶은 돈"], ["hold-sell-swap", "관심종목 일부만 판다면 대신 살 종목"], ["hold-tax-fee", "관심종목 모두 판다면 비용 빼기"], ["sold-log-fee", "관심종목 판 기록 비용 빼기"], ["sell-log-vs", "관심종목 판 기록에서 견줄 종목"], ["sell-log-swap", "관심종목 판 기록에서 다시 산 것으로 볼 기간"], ["sym-sum-fee", "관심종목 모두 합치면 비용 빼기"], ["buy-log-how", "관심종목 산 기록 셈법"], ["buy-log-krw", "관심종목 산 기록 원화 손익 보기"], ["buy-log-fee", "관심종목 산 기록 비용 빼기"], ["buy-bench-sym", "관심종목 같은 돈으로 견줄 종목"], ["chart-btr", "차트 QQQ 와 함께 움직인 정도"], ["chart-day-span", "차트 날짜 골라 보기"], ["chart-dca-n", "차트 적립식"], ["chart-dfp-cut", "차트 고점에서 떨어진 뒤"], ["chart-econ-kind", "차트 경제 발표 날"], ["chart-gap-n", "차트 밤사이 갭"], ["chart-hil-n", "차트 신고가 · 신저가"], ["chart-hold-h", "차트 들고 있었다면"], ["chart-lev-n", "차트 레버리지"], ["chart-mav-n", "차트 이동평균선과의 거리"], ["chart-mcx", "차트 MACD"], ["chart-mv-n", "차트 평소와 견주면"], ["chart-reach-v1", "차트 먼저 닿았나"], ["chart-rkr-n", "차트 수익과 흔들림"], ["chart-rsl", "차트 다른 종목과 나란히"], ["chart-rsz", "차트 RSI"], ["chart-rtd-h", "차트 등락 분포 길이"], ["chart-rtd-n", "차트 등락 분포 기간"], ["chart-stk-n", "차트 연속"], ["chart-vrl", "차트 요즘 흔들림"], ["chart-vsp-n", "차트 거래량 많았던 날"], ["chart-wkd-n", "차트 요일별"], ["chart-wky", "차트 한 주 단위"],
  ["cmp-corr-view", "비교 상관계수 표 보기"], ["cmp-dca-n", "비교 적립식"], ["cmp-dd-basis", "비교 낙폭 기준"], ["cmp-dd-n", "비교 낙폭 기간"], ["cmp-dgr-n", "비교 날마다 등락 거래일 수"], ["cmp-drg-span", "비교 하루 폭"], ["cmp-fin-view", "비교 실적 · 주가 배수"], ["cmp-gap-n", "비교 밤사이 · 장중"], ["cmp-hil-h", "비교 신고가 뒤 길이"], ["cmp-hil-k", "비교 신고가 · 신저가 고르기"], ["cmp-hil-n", "비교 신고가 기간"], ["cmp-hold-h", "비교 들고 있었다면"], ["cmp-mav-view", "비교 이동평균선 보기"], ["cmp-mcx-span", "비교 MACD"], ["cmp-mix-n", "비교 섞어 담았다면 기간"], ["cmp-mon-k", "비교 월별"], ["cmp-rel-n", "비교 시장·섹터와 견주기"], ["cmp-rkr", "비교 수익과 흔들림 기간"], ["cmp-rkr-m", "비교 수익과 흔들림 보기"], ["cmp-rtd", "비교 등락 분포"], ["cmp-stk-n", "비교 연속"], ["cmp-tbl-scope", "비교 표 범위"], ["cmp-ud-n", "비교 나스닥이 내린 날"], ["cmp-vrl", "비교 요즘 흔들림"], ["cmp-vsp-h", "비교 거래량 뒤 길이"], ["cmp-vsp-n", "비교 거래량 기간"], ["cmp-wkd-n", "비교 요일별"], ["cmp-wky-view", "비교 한 주 단위"], ["cmp-ytd-view", "비교 올해 들어"], ["cmp-zon-n", "비교 RSI · 볼린저 밴드"],
  /* 2026-12-23 12:1x: 차트·비교 탭 밖의 고른 값 10개(하루 폭 · 원화 · 한눈에 보기 · 내 가격선 · 실시간 차트 · 관심종목 줄 세우기 · 일정 보기) */ ["chart-drg","차트 하루 폭"], ["krw-n","차트 원화로 보면"], ["krwcmp-n","비교 원화로 보면"], ["glance-shut","차트 한눈에 보기 접힘"], ["my-price-lines-show","차트 내 가격선 보이기"], ["rt-iv","실시간 차트 봉 길이"], ["rt-mode","실시간 차트 시간대"], ["rt-lines","실시간 차트 선 고르기"], ["watch-sort","관심종목 줄 세우기"], ["cal-view","일정 목록 · 달력"],
  /* 2026-12-23 16:5x: 목록 "넓게 · 촘촘하게" 2개 */ ["news-view","뉴스 넓게 · 촘촘하게"], ["explore-view","시장 탐색 넓게 · 촘촘하게"]];
const BAK_PICK_LEN = 80, BAK_PICK_NAME = {}; BAK_PICKS.forEach(x => { BAK_PICK_NAME[x[0]] = x[1]; });
// 칸마다 고른 값: 아무 모양의 값 → {저장 이름: 글자} BAK_PICKS 에 있는 이름만, 이름 가나다순. 글자가 아니거나 비었거나 80자를 넘거나 줄바꿈 같은 제어 글자가 든 값은 버린다
function bakPick(x) { const o = x && typeof x === "object" && !Array.isArray(x) ? x : {}, r = {}; BAK_PICKS.map(k => k[0]).sort().forEach(k => { const v = Object.prototype.hasOwnProperty.call(o, k) ? o[k] : null; if (typeof v === "string" && v.length > 0 && v.length <= BAK_PICK_LEN && !/[\u0000-\u001f]/.test(v)) r[k] = v; }); return r; }
// 관심종목 탭 카드 펼침: [기기 저장 이름, 카드 id, 화면에 보일 카드 이름]. watchjump.js WATCH_JUMPS 의 접힘 저장 이름과 글자까지 같아야 한다(카드를 새로 만들면 여기에도 한 줄). 이 백업 칸 자신은 펼침을 기억하지 않으므로 없다
const BAK_WOPEN = [["watch-sum-open", "wsum", "모아보기"], ["watch-hold-open", "hsm", "내 보유"], ["watch-risk-open", "hrk", "1년"], ["watch-holdcal-open", "hcal", "손익 달력"], ["watch-what-open", "hwi", "바뀐다면"], ["watch-earn-open", "hern", "실적"], ["watch-econ-open", "hecn", "경제 발표"], ["watch-div-open", "hdvd", "배당"], ["watch-tax-open", "htx", "세금"], ["watch-sell-open", "hsell", "일부 팔기"], ["watch-buylog-open", "hblog", "산 기록"], ["watch-buybench-open", "hbvs", "같은 돈이면"], ["watch-soldlog-open", "hslog", "판 기록"], ["watch-symsum-open", "htsm", "모두 합치면"], ["watch-settle-open", "hstl", "마지막 매도일"], ["watch-mix-open", "hmx", "속 보기"], ["watch-goal-open", "hgo", "목표"]];
const BAK_WOPEN_NAME = {}; BAK_WOPEN.forEach(x => { BAK_WOPEN_NAME[x[0]] = x[2]; });
// 아무 모양의 값 → {저장 이름: 1(펼침)|0(접힘)} BAK_WOPEN 에 있는 이름만, 이름 가나다순. 값이 0·1 이 아니면 버린다
function bakWopen(x) { const o = x && typeof x === "object" && !Array.isArray(x) ? x : {}, r = {}; BAK_WOPEN.map(k => k[0]).sort().forEach(k => { const v = Object.prototype.hasOwnProperty.call(o, k) ? o[k] : null; if (v === 0 || v === 1) r[k] = v; }); return r; }
// 기기에 적힌 글자("1"/"0") → {저장 이름: 1|0}. read(이름) 이 "1"·"0" 이 아닌 것을 주면 그 카드는 뺀다(카드가 읽을 때도 "1" 이 아니면 접힘이지만, 모르는 글자를 백업에 옮기지 않는다)
function bakWopenOf(read) { const o = {}; BAK_WOPEN.forEach(x => { let v = null; try { v = read(x[0]); } catch (e) { v = null; } if (v === "1" || v === "0") o[x[0]] = v === "1" ? 1 : 0; }); return bakWopen(o); }
// 카드 하나를 어떻게 할지: want(1 펼침 · 0 접힘 · 그 밖은 처음 모습) · wide(넓은 화면이면 처음 모습이 펼침) · shown(지금 화면의 aria-expanded 글자, 카드가 안 보이면 null) → {open: 되어야 할 모습, click: 머리 버튼을 눌러야 하는지}
function bakWopenPlan(want, wide, shown) { const open = want === 1 ? true : want === 0 ? false : !!wide; return { open, click: (shown === "true" || shown === "false") && (shown === "true") !== open }; }
// 시장 탐색 "저장한 조건": 아무 모양의 값 → [{name, c}]. 거르는 규칙은 xsaved.js 의 xsvRead 하나만 쓴다(모르는 값이 든 조건은 통째로 버림). 그 파일이 없으면 빈 목록
function bakSaved(x) { if (!Array.isArray(x) || typeof xsvRead !== "function") return []; try { return xsvRead(JSON.stringify(x)); } catch (e) { return []; } }
// 지금 목록 a 에 백업 목록 b 를 합친다 → {list, full: [꽉 차 못 넣은 이름]}
function bakSavedJoin(a, b, max) { const list = a.map(x => ({ name: x.name, c: x.c })), full = []; b.forEach(x => { const s = list.find(y => xsvSame(y.c, x.c)); if (s) s.name = x.name; else if (list.length < max) list.push(x); else full.push(x.name); }); return { list, full }; }
// 칸 접힘: 아무 모양의 값 → {칸 id: 1(펼침)|0(접힘)} id 가나다순, 120칸까지. 값이 0·1 이 아니거나 id 모양이 아닌 것은 버린다
function bakFold(x) { const o = x && typeof x === "object" && !Array.isArray(x) ? x : {}, r = {}; Object.keys(o).filter(k => BAK_UI_ID.test(k) && (o[k] === 0 || o[k] === 1)).sort().slice(0, BAK_FOLD_MAX).forEach(k => { r[k] = o[k]; }); return r; }
// "백업한 뒤 바뀜"을 볼 때 쓰는 모양: 칸 접힘을 뺀다(접힘만 남은 ui 는 통째로 뺀다 → 접힘이 없던 때의 글과 표시가 같다)
function bakNoFold(s0) { let s = s0; if (s && (s.sell || s.each || s.cmp || s.lens)) { s = Object.assign({}, s); delete s.sell; delete s.each; delete s.cmp; if (s.lens) { const z = Object.assign({}, s.lens.size); BAK_LENS_SET.forEach(k => { delete z[k]; }); const l = bakLens({ size: z, tax: s.lens.tax, type: s.lens.type }); if (l) s.lens = l; else delete s.lens; } } if (!s || !s.ui || (!s.ui.fold && !s.ui.pick && !s.ui.wopen && !s.ui.lopen)) return s; const u = Object.assign({}, s.ui), r = Object.assign({}, s); delete u.fold; delete u.pick; delete u.wopen; delete u.lopen; /* 관심종목 카드 펼침도 */ /* 칸마다 고른 값도 자주 바뀌므로 함께 뺀다 */ if (BAK_UI_KEYS.some(k => (u[k[0]] || []).length > 0) || (u.saved || []).length > 0) r.ui = u; else delete r.ui; return r; }
// 화면 꾸밈: 아무 모양의 값 → {favs: 즐겨찾기 글자(순서 그대로, 12개까지), chartHide·cmpHide: 감춘 칸 id(가나다순, 80개까지), fold: 눌러 정한 칸 접힘(있을 때만)}. 모양이 다른 것·겹친 것은 버린다
function bakUi(x) {
  const u = x && typeof x === "object" && !Array.isArray(x) ? x : {}, uniq = L => L.filter((v, i) => L.indexOf(v) === i), arr = v => (Array.isArray(v) ? v : []);
  const ids = v => uniq(arr(v).filter(s => typeof s === "string" && BAK_UI_ID.test(s))).sort().slice(0, 80);
  const fold = bakFold(u.fold), pick = bakPick(u.pick), wopen = bakWopen(u.wopen), saved = bakSaved(u.saved), lopen = bakLopen(u.lopen);
  return { favs: uniq(arr(u.favs).filter(s => typeof s === "string" && s.length > 0 && s.length <= 80 && !/[\u0000-\u001f]/.test(s))).slice(0, 12), chartHide: ids(u.chartHide), cmpHide: ids(u.cmpHide), ...(Object.keys(fold).length ? { fold } : {}), ...(Object.keys(pick).length ? { pick } : {}), ...(Object.keys(wopen).length ? { wopen } : {}), ...(saved.length ? { saved } : {}), ...(Object.keys(lopen).length ? { lopen } : {}) };
}
const bakUiAny = u => !!u && (BAK_UI_KEYS.some(k => u[k[0]].length > 0) || (!!u.fold && Object.keys(u.fold).length > 0) || (!!u.pick && Object.keys(u.pick).length > 0) || (!!u.wopen && Object.keys(u.wopen).length > 0) || (!!u.saved && u.saved.length > 0) || (!!u.lopen && Object.keys(u.lopen).length > 0));
const bakSort = o => { const r = {}; Object.keys(o).sort().forEach(k => { r[k] = o[k]; }); return r; };
// 산 기록 · 판 기록마다 "이대로 맞음"의 글자(pricecheck.js pckSig 와 같은 모양) → Map(글자 → 읽을 이름). buylog.js · selllog.js 가 pckScan 에 주는 날짜 · 가격과 맞춘다
function bakSigs(sold, buy) { const m = new Map(); (buy || []).forEach(x => m.set(x.id + "|" + x.d + "|" + x.p, "산 기록 " + x.sym + " " + x.d)); (sold || []).forEach(x => m.set(x.id + "|" + (x.t || x.d) + "|" + x.s, "판 기록 " + x.sym + " " + (x.t || x.d))); return m; }
function bakChk(x, sold, buy) { const ok = bakSigs(sold, buy); return [...new Set((Array.isArray(x) ? x : []).filter(k => typeof k === "string" && ok.has(k)))].sort(); }
// "종목마다 따로 적기" → {q, b, m} 또는 null(처음 값 그대로이고 적은 종목이 없음)
function bakEach(x) { if (!x || typeof x !== "object" || typeof hwiEach !== "function") return null; const o = hwiEach(JSON.stringify(x)), z = hwiEach(null); return Object.keys(o.m).length || o.q !== z.q || o.b !== z.b ? { q: o.q, b: o.b, m: bakSort(o.m) } : null; }
// 렌즈 탭 칸: [칸 이름, 화면 이름, 처음 값]. lens.js 의 S, lens2.js 의 Z · T 와 이름 · 처음 값이 같아야 한다. 유형 이름은 lens2.js L2_TYPES 와 같다
const BAK_LENS = { size: [["equity", "계좌 순자산($)", ""], ["risk", "1회 리스크(%)", "2"], ["entry", "진입가", ""], ["stop", "손절가", ""], ["target", "목표가", ""], ["pivot", "피봇가", ""]],
  sell: [["kind", "전략", "pcs"], ["contracts", "계약 수", "1"], ["short", "매도 행사가", ""], ["long", "매수 행사가", ""], ["credit", "받는 프리미엄", ""], ["dte", "만기까지 일수", "30"], ["iv", "IV(%)", ""]],
  tax: [["dividend", "올해 받을 배당", ""], ["otherFin", "그 밖의 이자·배당", ""], ["balance", "배당 자산 평가액", ""], ["cost", "배당 자산 매입액", ""], ["gain", "올해 실현 차익", ""], ["isaPaid", "올해 ISA 납입", ""], ["pensionPaid", "올해 연금 납입", ""]] };
const BAK_LENS_KEY = { size: "lens-size", sell: "l2-sell", tax: "l2-tax" }, BAK_LENS_NAME = { size: "렌즈 ⑤ 크기", sell: "렌즈 ⑯ 옵션 매도", tax: "렌즈 ⑰ 세후로 보기" }, BAK_LENS_SET = ["entry", "stop", "target", "pivot"], BAK_LENS_Y = ["dividend", "otherFin", "gain", "isaPaid", "pensionPaid"];
const BAK_KINDS = { cc: "커버드콜", csp: "현금담보 풋매도", pcs: "풋 크레딧 스프레드", ccs: "콜 크레딧 스프레드", np: "네이키드 풋", nc: "네이키드 콜" }, BAK_TYPES = ["고성장 기술주", "퀄리티 복리기업", "경기민감·순환주", "배당·인컴형", "턴어라운드"], BAK_SYM = /^[A-Z][A-Z0-9.\-]{0,9}$/;
const bakLensDef = g => { const o = {}; BAK_LENS[g].forEach(x => { o[x[0]] = x[2]; }); return o; };
// 아무 모양의 값 → {size, sell, tax, type} 가운데 처음 값과 다른 칸만. 숫자가 아닌 글자 · 모르는 전략 · 모르는 유형은 버린다. 남는 것이 없으면 null
function bakLens(x) {
  const o = x && typeof x === "object" ? x : {}, r = {}, obj = v => (v && typeof v === "object" && !Array.isArray(v) ? v : {});
  Object.keys(BAK_LENS).forEach(g => { const v = obj(o[g]), t = {}; BAK_LENS[g].forEach(([k, , d]) => { const y = v[k]; if (typeof y !== "string" || y === d) return; if (k === "kind" ? Object.prototype.hasOwnProperty.call(BAK_KINDS, y) : y.length <= 24 && /^-?(\d+(\.\d+)?|\.\d+)(e[+-]?\d{1,2})?$/i.test(y)) t[k] = y; }); if (Object.keys(t).length) r[g] = t; });
  const ty = obj(o.type), T = {}; Object.keys(ty).filter(s => BAK_SYM.test(s) && BAK_TYPES.includes(ty[s])).sort().slice(0, 200).forEach(s => { T[s] = ty[s]; }); if (Object.keys(T).length) r.type = T;
  return Object.keys(r).length ? r : null;
}
// 지난해들에 적은 ⑰ 값: 아무 모양의 값 → {연도: {칸: 값}} 숫자인 칸만, 빈 해는 빼고 최근 BAK_OLD_MAX 개 해(lens2.js l2TaxRoll 과 같은 수)
const BAK_OLD_MAX = 3, BAK_NUM = /^-?(\d+(\.\d+)?|\.\d+)(e[+-]?\d{1,2})?$/i, bakYName = k => BAK_LENS.tax.find(x => x[0] === k)[1].replace(/^올해 /, "");
function bakTaxOld(x) {
  const o = x && typeof x === "object" && !Array.isArray(x) ? x : {}, r = {};
  Object.keys(o).filter(y => /^20\d{2}$/.test(y)).sort().forEach(y => { const v = o[y] && typeof o[y] === "object" ? o[y] : {}, t = {}; BAK_LENS_Y.forEach(k => { const z = typeof v[k] === "string" ? v[k].trim() : ""; if (z && z.length <= 24 && BAK_NUM.test(z)) t[k] = z; }); if (Object.keys(t).length) r[y] = t; });
  Object.keys(r).slice(0, -BAK_OLD_MAX).forEach(y => { delete r[y]; }); return r;
}
// 지금 a 에 백업 b 를 합친다. carry = 지난해 만든 글의 "올해 …" 칸 {연도: {칸: 값}} → {old, lost: [자리가 없어 못 넣은 해]}
function bakTaxOldJoin(a, b, carry) {
  const all = {}; [a, b, carry].forEach(x => { const o = bakTaxOld(x); Object.keys(o).forEach(y => { all[y] = Object.assign({}, all[y], o[y]); }); });
  const old = bakTaxOld(all); return { old, lost: Object.keys(all).filter(y => !old[y]) };
}
// 렌즈 탭 카드 펼침: 아무 모양의 값 → {카드 제목: 1} 펼친 것만, 40개까지
function bakLopen(x) { const o = x && typeof x === "object" && !Array.isArray(x) ? x : {}, r = {}; Object.keys(o).filter(k => o[k] === 1 && k.length > 0 && k.length <= 60 && !/[\u0000-\u001f]/.test(k)).sort().slice(0, 40).forEach(k => { r[k] = 1; }); return r; }
// 비교 차트에 고른 종목 → 티커 가나다순(고른 순서는 화면에 쓰이지 않는다), 60개까지
function bakCmp(x) { return [...new Set((Array.isArray(x) ? x : []).filter(s => typeof s === "string" && BAK_SYM.test(s)))].sort().slice(0, 60); }
// 렌즈 값 합치기: a 지금, b 백업 글, old 지난해 글인지 → {lens, dropped: 지난해 것이라 뺀 칸 이름}
function bakLensJoin(a0, b0, old) {
  const a = bakLens(a0) || {}, b = bakLens(b0) || {}, dropped = [], tax = Object.assign({}, b.tax), size = Object.assign({}, a.size), bs = b.size || {};
  if (old) BAK_LENS_Y.forEach(k => { if (tax[k] != null) { dropped.push(BAK_LENS.tax.find(x => x[0] === k)[1]); delete tax[k]; } });
  if (BAK_LENS_SET.some(k => bs[k] != null)) BAK_LENS_SET.forEach(k => { delete size[k]; });   // 가격 4칸은 한 벌
  return { lens: bakLens({ size: Object.assign(size, bs), sell: b.sell || a.sell, tax: Object.assign({}, a.tax, tax), type: Object.assign({}, a.type, b.type) }), dropped };
}
// 세금 카드의 지난해들 확정 손익. 지금 a 에 백업 b 를 해마다 합친다(carry = 지난해 만든 글의 "올해" 값) → {old, lost: [자리가 없어 못 넣은 해]}
const bakDone = x => (typeof htxOld === "function" ? htxOld(x) : {});
function bakDoneJoin(a, b, carry) { const all = Object.assign({}, bakDone(a), bakDone(b), bakDone(carry)), old = bakDone(all); return { old, lost: Object.keys(all).filter(y => old[y] == null) }; }
// 아무 모양의 값 → 이 화면이 쓰는 모양만 남긴다 {hold, lines, tax:{year,done,fx}, mix 또는 null}
function bakRead(j) {
  const x = j && typeof j === "object" ? j : {}, t = x.tax && typeof x.tax === "object" ? x.tax : {}, s = (v, n) => (typeof v === "string" ? v.trim().slice(0, n) : "");
  const hold = bakSort(avcClean(JSON.stringify(x.hold || {}))), lines = bakSort(plClean(x.lines)), done = s(t.done, 14), mix = mxcParse(JSON.stringify(x.mix || {})), g = hgoClean(x.goal), sold = slgClean(x.sold), buy = typeof bylClean === "function" ? bylClean(x.buy) : [], ui = bakUi(x.ui), chk = bakChk(x.chk, sold, buy), sell = typeof slpClean === "function" ? bakSort(slpClean(JSON.stringify(x.sell || {}))) : {}, each = bakEach(x.each), lens = bakLens(x.lens), taxOld = bakTaxOld(x.taxOld), taxDone = bakDone(x.taxDone), cp = bakCmp(x.cmp);
  return { hold, lines, tax: { year: done && Number.isInteger(t.year) ? t.year : 0, done, fx: s(t.fx, 12) }, mix: mix ? bakSort(mix) : null, ...(g.cash || Object.keys(g.goals).length ? { goal: { goals: g.goals, cash: g.cash } } : {}), ...(sold.length ? { sold } : {}), ...(buy.length ? { buy } : {}), ...(chk.length ? { chk } : {}), ...(Object.keys(sell).length ? { sell } : {}), ...(each ? { each } : {}), ...(lens ? { lens } : {}), ...(Object.keys(taxOld).length ? { taxOld } : {}), ...(Object.keys(taxDone).length ? { taxDone } : {}), ...(cp.length ? { cmp: cp } : {}), ...(bakUiAny(ui) ? { ui } : {}) };   // goal·sold·ui 는 적었을 때만 넣는다 — 예전 백업과의 "바뀜" 비교(bakSig)가 그대로 맞게
}
// incYear: 백업 글을 만든 해(모르면 비움 — 올해로 본다). lensOld: 지난해 글이라 뺀 렌즈 칸 이름
// cur(지금)에 inc(백업 글)를 합친다 → {state, full: [선이 꽉 차 못 넣은 {sym, p}], oldYear: 지난해 확정 손익이라 뺐는지}
function bakMerge(cur, inc, year, max, incYear) {
  const hold = {}, lines = {}, full = [];
  Object.keys(Object.assign({}, cur.hold, inc.hold)).forEach(s => { hold[s] = Object.assign({}, cur.hold[s], inc.hold[s]); });
  Object.keys(Object.assign({}, cur.lines, inc.lines)).forEach(s => {
    const L = (cur.lines[s] || []).map(x => Object.assign({}, x));
    (inc.lines[s] || []).forEach(x => { const same = L.find(y => y.p === x.p); if (same) { if (x.t) same.t = x.t; } else if (L.length < max) L.push(x); else full.push({ sym: s, p: x.p }); });
    lines[s] = L;
  });
  const notNow = !!inc.tax.done && inc.tax.year !== year, dj = bakDoneJoin(cur.taxDone, inc.taxDone, notNow && inc.tax.year < year ? { [inc.tax.year]: inc.tax.done } : null), doneTo = notNow && dj.old[inc.tax.year] === inc.tax.done ? inc.tax.year : 0, oldYear = notNow && !doneTo, tax = { year, done: inc.tax.done && !notNow ? inc.tax.done : cur.tax.done, fx: inc.tax.fx || cur.tax.fx };
  if (!tax.done) tax.year = 0;
  const cu = bakUi(cur.ui), iu = bakUi(inc.ui), ui = {}; BAK_UI_KEYS.forEach(([k]) => { ui[k] = iu[k].length ? iu[k] : cu[k]; });   // 화면 꾸밈: 백업 글에 골라 둔 것이 있는 갈래만 글의 것으로 바꾼다(빈 갈래는 지금 것 그대로)
  ui.fold = Object.assign({}, cu.fold, iu.fold);   // 칸 접힘은 칸마다: 글에 있는 칸만 글의 것으로, 나머지 칸은 지금 것 그대로
  ui.pick = Object.assign({}, cu.pick, iu.pick);   // 칸마다 고른 값도 이름마다: 글에 있는 것만 글의 것으로
  ui.wopen = Object.assign({}, cu.wopen, iu.wopen);   // 관심종목 탭 카드 펼침도 카드마다: 글에 있는 카드만 글의 것으로
  const sv = bakSavedJoin(cu.saved || [], iu.saved || [], typeof XSV_MAX === "number" ? XSV_MAX : 12); ui.saved = sv.list;
  ui.lopen = iu.lopen || cu.lopen;   // 렌즈 탭 카드 펼침은 통째로
  const past = !!incYear && incYear < year, lj = bakLensJoin(cur.lens, inc.lens, past), to = bakTaxOldJoin(cur.taxOld, inc.taxOld, past ? { [incYear]: (inc.lens || {}).tax } : null);   // 지난해 글의 "올해 …" 칸은 그 해 값으로 넣는다
  return { state: bakRead({ hold, lines, tax, mix: inc.mix ? Object.assign({}, cur.mix, inc.mix) : cur.mix, goal: { goals: Object.assign({}, (cur.goal || {}).goals, (inc.goal || {}).goals), cash: (inc.goal || {}).cash || (cur.goal || {}).cash }, sold: (inc.sold || []).concat(cur.sold || []), buy: (inc.buy || []).concat(cur.buy || []), chk: (cur.chk || []).concat(inc.chk || []), sell: Object.assign({}, cur.sell, inc.sell), each: inc.each ? Object.assign({}, inc.each, { m: Object.assign({}, (cur.each || {}).m, inc.each.m) }) : cur.each, lens: lj.lens, taxOld: to.old, taxDone: dj.old, cmp: (inc.cmp || []).length ? inc.cmp : cur.cmp, ui }), full, oldYear, savedFull: sv.full, lensOld: lj.dropped, taxLost: to.lost, doneTo, doneLost: dj.lost };
}
// a → b 로 바뀌는 것만 글 줄로. nameOf(갈래, 글자) 를 주면 화면 꾸밈 줄에 그 이름을 쓴다(없으면 글자 그대로)
function bakDiff(a, b, nameOf) {
  const out = [], put = (name, x, y) => (x === y ? "" : name + " " + (x ? x + " → " + (y || "지움") : y + " (새로)"));
  const keys = (x, y) => Object.keys(Object.assign({}, x, y)).sort();
  keys(a.hold, b.hold).forEach(s => { const p = a.hold[s] || {}, q = b.hold[s] || {}, L = Object.keys(BAK_F).map(k => put(BAK_F[k], p[k], q[k])).filter(Boolean); if (L.length) out.push(s + ": " + L.join(", ")); });
  keys(a.lines, b.lines).forEach(s => { const p = a.lines[s] || [], q = b.lines[s] || [], nm = x => "$" + x.p + (x.t ? " " + x.t : ""), L = q.filter(x => !p.some(y => y.p === x.p)).map(x => nm(x) + " (새로)").concat(q.filter(x => p.some(y => y.p === x.p && y.t !== x.t)).map(x => nm(x) + " (이름 바뀜)")); if (L.length) out.push(s + " 가격선: " + L.join(", ")); });
  const T = [put("올해 확정 손익(만 원)", a.tax.done, b.tax.done), put("살 때 환율", a.tax.fx, b.tax.fx)].filter(Boolean); if (T.length) out.push("세금 칸: " + T.join(", "));
  const da = a.taxDone || {}, db = b.taxDone || {}, DD = keys(da, db).map(y => put(y + "년", da[y], db[y])).filter(Boolean); if (DD.length) out.push("세금 카드의 지난해 확정 손익(만 원): " + DD.join(", "));
  if (JSON.stringify(a.mix) !== JSON.stringify(b.mix)) { const p = a.mix, q = b.mix || {}, L = p ? keys(p, q).filter(s => (p[s] || 0) !== (q[s] || 0)).map(s => s + " " + (p[s] || 0) + " → " + (q[s] || 0)) : Object.keys(q).map(s => s + " " + q[s]); out.push("섞기 몫: " + (L.length ? L.join(", ") : "그대로(0몫 표시만 더해짐)")); }
  const p = a.goal || { goals: {}, cash: "" }, q = b.goal || { goals: {}, cash: "" }, Q = keys(p.goals, q.goals).map(s => put(s + "(%)", p.goals[s], q.goals[s])).concat(put("더 넣을 돈(만 원)", p.cash, q.cash)).filter(Boolean); if (Q.length) out.push("목표 비중: " + Q.join(", "));
  [["sold", "판 기록 "], ["buy", "산 기록 "]].forEach(([f, name]) => { const m = L => new Map((L || []).map(x => [x.id, x])), A = m(a[f]), Z = m(b[f]), nm = x => x.sym + " " + x.d + " " + x.q + "주", S = [...Z.values()].filter(x => JSON.stringify(x) !== JSON.stringify(A.get(x.id))).map(x => nm(x) + (A.has(x.id) ? " (바뀜)" : " (새로)")).concat([...A.values()].filter(x => !Z.has(x.id)).map(x => nm(x) + " (빠짐)")); if (S.length) out.push(name + S.length + "건: " + S.slice(0, 5).join(", ") + (S.length > 5 ? " 외 " + (S.length - 5) + "건" : "")); });
  const na = bakSigs(a.sold, a.buy), nb = bakSigs(b.sold, b.buy), ca = a.chk || [], cb = b.chk || [], C = cb.filter(k => !ca.includes(k)).map(k => nb.get(k) + " (새로)").concat(ca.filter(k => !cb.includes(k)).map(k => na.get(k) + " (빠짐)"));
  if (C.length) out.push("가격 확인에서 \"이대로 맞음\": " + ca.length + "건 → " + cb.length + "건 (" + C.slice(0, 4).join(", ") + (C.length > 4 ? " 외 " + (C.length - 4) + "건" : "") + ")");
  const sa = a.sell || {}, sb = b.sell || {}, SL = keys(sa, sb).map(s => { const x = sa[s] || {}, y = sb[s] || {}, L = [put("팔 주 수", x.q, y.q), put("팔 가격", x.p, y.p)].filter(Boolean); return L.length ? s + " " + L.join(", ") : ""; }).filter(Boolean); if (SL.length) out.push("일부만 판다면: " + SL.join(" · "));
  const ea = a.each || { m: {} }, eb = b.each || { m: {} }, E = [put("기준", ea.b, eb.b), put("기준의 움직임(%)", ea.q, eb.q)].concat(keys(ea.m, eb.m).map(s => put(s + "(%)", ea.m[s], eb.m[s]))).filter(Boolean); if (E.length) out.push("종목마다 따로 적기: " + E.join(", "));
  const la = a.lens || {}, lb = b.lens || {}, kn = (k, v) => (k === "kind" ? BAK_KINDS[v] : /^\d{4,}$/.test(v) ? v.replace(/\B(?=(\d{3})+$)/g, ",") : v);
  Object.keys(BAK_LENS).forEach(g => { const D = bakLensDef(g), x = Object.assign({}, D, la[g]), y = Object.assign({}, D, lb[g]), L = BAK_LENS[g].map(([k, name]) => put(name, kn(k, x[k]), kn(k, y[k]))).filter(Boolean); if (L.length) out.push(BAK_LENS_NAME[g] + ": " + L.join(", ")); });
  const TY = keys(la.type, lb.type).map(s => put(s, (la.type || {})[s], (lb.type || {})[s])).filter(Boolean); if (TY.length) out.push("렌즈 기업 유형: " + TY.slice(0, 5).join(", ") + (TY.length > 5 ? " 외 " + (TY.length - 5) + "종목" : ""));
  const oa = a.taxOld || {}, ob = b.taxOld || {}; keys(oa, ob).forEach(y => { const L = BAK_LENS_Y.map(k => put(bakYName(k), kn(k, (oa[y] || {})[k] || ""), kn(k, (ob[y] || {})[k] || ""))).filter(Boolean); if (L.length) out.push("렌즈 ⑰ " + y + "년에 적은 값: " + L.join(", ")); });
  const cp = a.cmp || [], cq = b.cmp || []; if (JSON.stringify(cp) !== JSON.stringify(cq)) out.push("비교 차트에 고른 종목: " + (cp.length ? cp.join("·") : "처음 모습") + " → " + (cq.length ? cq.join("·") : "처음 모습"));
  const ua = bakUi(a.ui), ub = bakUi(b.ui), say = (k, v) => { let t = ""; try { t = nameOf ? nameOf(k, v) : ""; } catch (e) { t = ""; } return typeof t === "string" && t ? t : v; };
  BAK_UI_KEYS.forEach(([k, name, w]) => { const x = ua[k], y = ub[k]; if (JSON.stringify(x) === JSON.stringify(y)) return;
    out.push(name + ": " + (x.length === y.length ? y.length + w + " 그대로, 내용·순서만 바뀜" : x.length + w + " → " + y.length + w) + (y.length ? " (" + y.slice(0, 4).map(v => say(k, v)).join(", ") + (y.length > 4 ? " 외 " + (y.length - 4) + w : "") + ")" : "")); });
  const fa = ua.fold || {}, fb = ub.fold || {}, F = keys(fa, fb).filter(id => fa[id] !== fb[id]), fs = id => say("fold", id) + " " + (fb[id] === 1 ? "펼침" : fb[id] === 0 ? "접힘" : "처음 모습으로");
  if (F.length) out.push("칸 접힘: " + F.length + "칸 바뀜 (" + F.slice(0, 4).map(fs).join(", ") + (F.length > 4 ? " 외 " + (F.length - 4) + "칸" : "") + ")");
  const pa = ua.pick || {}, pb = ub.pick || {}, P = keys(pa, pb).filter(k => pa[k] !== pb[k]), ps = k => (BAK_PICK_NAME[k] || k) + (pb[k] == null ? " (처음 값으로)" : "");
  if (P.length) out.push("칸마다 고른 기간·보기: " + P.length + "개 바뀜 (" + P.slice(0, 4).map(ps).join(", ") + (P.length > 4 ? " 외 " + (P.length - 4) + "개" : "") + ") — 화면을 다시 열면 보입니다");
  const wa = ua.wopen || {}, wb = ub.wopen || {}, W = BAK_WOPEN.map(x => x[0]).filter(k => wa[k] !== wb[k]), ws = k => BAK_WOPEN_NAME[k] + " " + (wb[k] === 1 ? "펼침" : wb[k] === 0 ? "접힘" : "처음 모습으로");   // 화면 순서대로
  if (W.length) out.push("관심종목 탭 카드: " + W.length + "개 바뀜 (" + W.slice(0, 4).map(ws).join(", ") + (W.length > 4 ? " 외 " + (W.length - 4) + "개" : "") + ")");
  const oa1 = Object.keys(ua.lopen || {}), ob1 = Object.keys(ub.lopen || {}), LO = ob1.filter(k => !oa1.includes(k)).map(k => k + " 펼침").concat(oa1.filter(k => !ob1.includes(k)).map(k => k + " 접힘"));
  if (LO.length) out.push("렌즈 탭 카드: " + LO.length + "개 바뀜 (" + LO.slice(0, 4).join(", ") + (LO.length > 4 ? " 외 " + (LO.length - 4) + "개" : "") + ")");
  const va = ua.saved || [], vb = ub.saved || [], V = vb.map(x => { const o = va.find(y => xsvSame(y.c, x.c)); return !o ? x.name + " (새로)" : o.name !== x.name ? o.name + " → " + x.name + " (이름 바뀜)" : ""; }).concat(va.filter(x => !vb.some(y => xsvSame(y.c, x.c))).map(x => x.name + " (빠짐)")).filter(Boolean);
  if (V.length) out.push("시장 탐색 저장한 조건: " + va.length + "개 → " + vb.length + "개 (" + V.slice(0, 4).join(", ") + (V.length > 4 ? " 외 " + (V.length - 4) + "개" : "") + ")");
  return out;
}
function bakCount(s) { return { hold: Object.keys(s.hold).length, lines: Object.keys(s.lines).reduce((n, k) => n + s.lines[k].length, 0), tax: !!(s.tax.done || s.tax.fx), mix: !!s.mix, goal: !!s.goal, sold: (s.sold || []).length, buy: (s.buy || []).length, chk: (s.chk || []).length, sell: Object.keys(s.sell || {}).length, each: s.each ? Object.keys(s.each.m).length || 1 : 0, lens: s.lens ? Object.keys(s.lens).length : 0, taxOld: Object.keys(s.taxOld || {}), taxDone: Object.keys(s.taxDone || {}), cmp: (s.cmp || []).length, favs: s.ui ? s.ui.favs.length : 0, hide: s.ui ? s.ui.chartHide.length + s.ui.cmpHide.length : 0, fold: s.ui && s.ui.fold ? Object.keys(s.ui.fold).length : 0, pick: s.ui && s.ui.pick ? Object.keys(s.ui.pick).length : 0, wopen: s.ui && s.ui.wopen ? Object.keys(s.ui.wopen).length : 0, saved: s.ui && s.ui.saved ? s.ui.saved.length : 0, lopen: s.ui && s.ui.lopen ? Object.keys(s.ui.lopen).length : 0 }; }
function bakSay(c) { return [c.hold ? "단가·주식 수 " + c.hold + "종목" : "", c.lines ? "가격선 " + c.lines + "개" : "", c.tax ? "세금 칸" : "", c.mix ? "섞기 몫" : "", c.goal ? "목표 비중" : "", c.buy ? "산 기록 " + c.buy + "건" : "", c.sold ? "판 기록 " + c.sold + "건" : "", c.chk ? "이대로 맞음 " + c.chk + "건" : "", c.sell ? "일부만 판다면 " + c.sell + "종목" : "", c.each ? "종목마다 따로 적기" : "", c.lens ? "렌즈 탭 값" : "", c.taxOld.length ? "세후로 보기 " + c.taxOld.join("·") + "년 값" : "", c.taxDone.length ? "세금 카드 " + c.taxDone.join("·") + "년 확정 손익" : "", c.cmp ? "비교 차트 종목 " + c.cmp + "개" : "", c.favs ? "즐겨찾기 " + c.favs + "개" : "", c.hide ? "감춘 칸·표 " + c.hide + "개" : "", c.fold ? "칸 접힘 " + c.fold + "칸" : "", c.pick ? "고른 기간·보기 " + c.pick + "개" : "", c.wopen ? "관심종목 카드 펼침 " + c.wopen + "개" : "", c.saved ? "저장한 조건 " + c.saved + "개" : "", c.lopen ? "렌즈 카드 펼침 " + c.lopen + "개" : ""].filter(Boolean).join(" · "); }
// 값이 바뀌었는지 보는 짧은 표시(내용이 같으면 같다)
function bakSig(s) { const t = JSON.stringify(s); let h = 5381; for (let i = 0; i < t.length; i++) h = (h * 33 ^ t.charCodeAt(i)) >>> 0; return h.toString(36) + "-" + t.length; }
// 2027-01-02 05:51 개발 작업: "앱으로 보내기"(휴대폰 공유 창). 제목은 날짜만 — 단가 · 주식 수 같은 값은 제목에 넣지 않는다(본문 글만 보냄)
//  "미국 증시 차트 백업 · 2027-01-02 05:51" / 날짜 형식이 아니면 "미국 증시 차트 백업"
function bakShareTitle(at) { return "미국 증시 차트 백업" + (typeof at === "string" && /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(at) ? " · " + at : ""); }
// 공유 결과: err 없으면 "ok" · AbortError(공유 창 닫음) "cancel" · 그 밖(막힌 곳 · 공유 기능 없음) "copy". watch.js wxShareOutcome 과 같은 규칙(그 파일이 없어도 돌게 따로 둠)
function bakShareOutcome(err) { if (err == null) return "ok"; const n = typeof err === "string" ? err : err && err.name; return n === "AbortError" ? "cancel" : "copy"; }
function bakText(s, kst) { return "미국 증시 차트 백업 " + kst + " (이 글 전체를 그대로 보관)\n" + JSON.stringify(Object.assign({ app: BAK_APP, v: BAK_V, at: kst }, s)); }
// 붙여 넣은 글 → {ok, state, at} 또는 {ok:false, why: "empty"|"big"|"cut"|"other"|"new"|"none"}. 앞뒤에 다른 글이 붙어 있어도 된다
function bakParse(text) {
  const t = String(text == null ? "" : text); if (!t.trim()) return { ok: false, why: "empty" }; if (t.length > BAK_MAX) return { ok: false, why: "big" };
  const mark = t.indexOf(BAK_APP), a = t.indexOf("{"), z = t.lastIndexOf("}"); if (mark < 0 || a < 0) return { ok: false, why: /백업/.test(t) && a >= 0 ? "cut" : "other" };
  let j = null; for (const u of [t.slice(a, z + 1), t.slice(a, z + 1).replace(/[\u201C\u201D]/g, "\"").replace(/[\r\n]+/g, "")]) { try { j = JSON.parse(u); break; } catch (e) { /* 다음 방법 */ } }
  if (!j) return { ok: false, why: "cut" }; if (j.app !== BAK_APP) return { ok: false, why: "other" }; if (!(j.v <= BAK_V)) return { ok: false, why: "new" };
  const state = bakRead(j), c = bakCount(state), rs = j.ui && Array.isArray(j.ui.saved) ? j.ui.saved.length : 0; if (!bakSay(c)) return { ok: false, why: "none" };
  return { ok: true, state, at: typeof j.at === "string" ? j.at.slice(0, 16) : "", savedDrop: Math.max(0, rs - c.saved) };   // savedDrop: 이 화면이 모르는 값이 들어 있어 뺀 조건 수
}
if (typeof module !== "undefined") module.exports = { BAK_PICKS, BAK_WOPEN, bakPick, bakWopen, bakWopenOf, bakWopenPlan, bakUi, bakFold, bakSaved, bakSavedJoin, bakNoFold, bakSigs, bakChk, bakEach, bakLens, bakLensJoin, bakTaxOld, bakTaxOldJoin, bakDoneJoin, bakLopen, bakCmp, BAK_LENS, BAK_TYPES, bakRead, bakMerge, bakDiff, bakCount, bakSay, bakSig, bakText, bakParse };

if (typeof document !== "undefined" && typeof window !== "undefined") (function () {
  const view = document.getElementById("view-watch"); if (!view || typeof window.avcMap !== "function" || typeof plClean !== "function" || typeof mxcParse !== "function" || typeof hgoClean !== "function" || typeof slgClean !== "function") return;
  const TAX = "hold-tax-v1", get = k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
  const kst = ms => new Date(ms + 9 * 3600000).toISOString().slice(0, 16).replace("T", " "), yearNow = () => +kst(Date.now()).slice(0, 4);
  const UIK = { favs: "ui-favs", chartHide: "chart-hide-v1", cmpHide: "cmp-hide-v1", fold: "ui-card-fold", lopen: "lens-open" };   // favbar.js · charthide.js · cmphide.js · cardfold.js 가 쓰는 기기 저장 이름
  // 이 화면에 지금 있는 즐겨찾기·칸만 남긴다(없어진 칸의 글자는 그 파일들이 읽을 때 버리므로, 여기서도 똑같이 버려야 "다 저장됐는지" 비교가 맞는다). 그 파일이 없으면 그대로 둔다
  const fit = u => { const r = bakUi(u);
    try { if (typeof favClean === "function" && typeof QF_LIST !== "undefined") r.favs = favClean(JSON.stringify(r.favs), QF_LIST); } catch (e) { /* 그대로 */ }
    try { if (typeof cthItems === "function" && typeof CF_CHART !== "undefined") { const ok = cthItems(CF_CHART).map(x => x.id); r.chartHide = r.chartHide.filter(id => ok.includes(id)); } } catch (e) { /* 그대로 */ }
    try { if (typeof cmhItems === "function" && typeof CMP_JUMPS !== "undefined") { const ok = cmhItems(CMP_JUMPS).map(x => x.id); r.cmpHide = r.cmpHide.filter(id => ok.includes(id)); } } catch (e) { /* 그대로 */ }
    try { if (r.fold && typeof cfParse === "function") { const f = bakFold(cfParse(JSON.stringify(r.fold))); if (Object.keys(f).length) r.fold = f; else delete r.fold; } } catch (e) { /* 그대로 */ }   // 지금 화면에 없는 칸의 접힘은 뺀다(cardfold.js 가 읽을 때 버리는 것과 같게)
    return r; };
  const raw = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const pickNow = () => { const o = {}; BAK_PICKS.forEach(x => { const v = raw(x[0]); if (v != null) o[x[0]] = v; }); return o; };   // 칸들이 적어 둔 글자 그대로(JSON 으로 읽지 않는다)
  const EACH = "hold-what-each", chkNow = () => { const o = typeof pckOk === "function" ? pckOk() : {}; return Object.keys(o).filter(k => o[k] === 1); };
  const CMPK = "cmp-picked", lensNow = () => { const o = { type: get("l2-type") }; Object.keys(BAK_LENS_KEY).forEach(g => { o[g] = get(BAK_LENS_KEY[g]); });
    if (o.tax && typeof l2TaxYear === "function" && l2TaxYear(o.tax, yearNow()).stale) { o.tax = Object.assign({}, o.tax); BAK_LENS_Y.forEach(k => { delete o.tax[k]; }); } return o; };   // ⑰ 의 지난해 값은 올해 값인 것처럼 담지 않는다(lens2.js 의 연도 구분)
  // ⑰ 의 지난해들 값: 옮겨 둔 것 + 해가 바뀌었는데 아직 "올해" 칸에 남아 있는 것(lens2.js 의 "새로 적기"를 누른 것과 같은 모양)
  const oldNow = () => bakTaxOld(typeof l2TaxRoll === "function" ? l2TaxRoll(get(BAK_LENS_KEY.tax), get(L2_TAX_PREV), yearNow()).prev : null);
  const doneNow = () => (typeof htxRoll === "function" ? htxRoll(get(TAX), get(HTX_PREV), yearNow()).prev : null);   // 세금 카드의 지난해 확정 손익(아직 옮기지 않은 것까지)
  const uiNow = () => fit({ favs: get(UIK.favs), chartHide: get(UIK.chartHide), cmpHide: get(UIK.cmpHide), fold: get(UIK.fold), pick: pickNow(), wopen: bakWopenOf(raw), lopen: get(UIK.lopen), saved: typeof XSV_KEY === "string" ? get(XSV_KEY) : null });
  // 화면 꾸밈 줄에 쓸 이름: 즐겨찾기는 버튼 이름, 감춘 칸·표는 긴 이름
  const uiName = (k, v) => { if (k === "favs") { const n = typeof favLabel === "function" && typeof QF_LIST !== "undefined" && typeof QF_TABS !== "undefined" ? favLabel(v, QF_LIST, QF_TABS) : null; return n ? n.short : v; }
    if (k === "fold") { const C = typeof CTH_NAMES !== "undefined" ? CTH_NAMES : {}, M = typeof CMH_NAMES !== "undefined" ? CMH_NAMES : {}, has = (o, x) => Object.prototype.hasOwnProperty.call(o, x); return has(C, v) ? "차트 " + C[v] : has(M, v) ? "비교 " + M[v] : v === "cmpRelBox" ? "비교 시장·섹터와 견주기" : v; }
    const N = k === "chartHide" ? (typeof CTH_NAMES !== "undefined" ? CTH_NAMES : null) : (typeof CMH_NAMES !== "undefined" ? CMH_NAMES : null); return N && Object.prototype.hasOwnProperty.call(N, v) ? N[v] : v; };
  const now = () => { const s = bakRead({ hold: window.avcMap(), lines: get(PL_KEY), tax: get(TAX), mix: get(MXC_KEY), goal: get(HGO_KEY), sold: get(SLG_KEY), buy: typeof BYL_KEY === "string" ? get(BYL_KEY) : null, chk: chkNow(), sell: typeof SLP_KEY === "string" ? get(SLP_KEY) : null, each: get(EACH), lens: lensNow(), taxOld: oldNow(), taxDone: doneNow(), cmp: get(CMPK), ui: uiNow() }); if (s.tax.done && s.tax.year !== yearNow()) { s.tax.done = ""; s.tax.year = 0; } return s; };
  const el = (to, tag, cls, text) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; to.appendChild(x); return x; };
  const st = document.createElement("style"), B = "#bakBox";
  st.textContent = B + "{background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:6px 14px 12px;display:flex;flex-direction:column;gap:8px}" + B + " [hidden]{display:none!important}"
    + B + " .bkh{display:flex;align-items:center;justify-content:space-between;gap:10px;min-height:40px;width:100%;padding:0;text-align:left;font-size:15px;font-weight:600}" + B + " .bkh i{flex:0 0 auto;font-style:normal;font-size:12px;font-weight:400;color:var(--soft);border:1px solid var(--line);border-radius:999px;padding:4px 11px}"
    + B + " .bkin{display:flex;flex-direction:column;gap:8px}" + B + " h3{margin:6px 0 0;font-size:13.5px;font-weight:600}" + B + " p{margin:0;font-size:13px;color:var(--soft);overflow-wrap:anywhere}" + B + " .bkw{color:var(--ma5)}" + B + " .bkok{color:var(--up)}" + B + " .bkf{font-size:11.5px;color:var(--muted)}"
    + B + " textarea{font-family:var(--num);font-size:16px;line-height:1.4;color:var(--ink);background:var(--bg);border:1px solid var(--line);border-radius:10px;padding:9px 10px;width:100%;min-width:0;resize:vertical;overflow-wrap:anywhere}" + B + " #bakOut{font-size:12px}" + B + " textarea::placeholder{color:var(--muted);font-family:var(--body)}" + B + " textarea:focus-visible{outline:2px solid var(--ma20);outline-offset:1px}"
    + B + " ul{margin:0;padding-left:18px;font-size:13px;color:var(--ink);display:flex;flex-direction:column;gap:4px;overflow-wrap:anywhere}" + B + " .bkr{display:flex;flex-wrap:wrap;gap:8px}";
  document.head.appendChild(st);
  const box = document.createElement("section"); box.id = "bakBox"; box.setAttribute("aria-label", "적어 둔 값 백업과 되살리기");
  const head = el(box, "button", "bkh", "적어 둔 값 백업 · 되살리기"), arrow = el(head, "i", "", "펼치기"), sum = el(box, "p"), inn = el(box, "div", "bkin"); head.type = "button"; head.setAttribute("aria-expanded", "false"); inn.id = "bakIn"; head.setAttribute("aria-controls", "bakIn"); inn.hidden = true;
  el(inn, "h3", "", "1. 백업하기"); const out = el(inn, "textarea"); out.id = "bakOut"; out.readOnly = true; out.rows = 4; out.spellcheck = false; out.setAttribute("aria-label", "백업 글");
  const bkrow = el(inn, "div", "bkr"), copy = el(bkrow, "button", "wbtn on", "백업 글 복사"), share = el(bkrow, "button", "wbtn", "앱으로 보내기"), said = el(inn, "p"); copy.type = "button"; copy.id = "bakCopy"; share.type = "button"; share.id = "bakShare"; share.hidden = typeof navigator.share !== "function";   // 공유 기능이 없는 브라우저에서는 숨김 said.setAttribute("role", "status");
  el(inn, "p", "", "복사한 글을 메모장이나 나에게 보내는 카톡에 붙여 두세요. \"앱으로 보내기\"로 메모 앱이나 카톡 \"나와의 채팅\"에 바로 보내도 됩니다. 단가와 주식 수가 그대로 들어 있으니 다른 사람에게는 보내지 마세요.");
  el(inn, "h3", "", "2. 되살리기"); const inp = el(inn, "textarea"); inp.id = "bakPaste"; inp.rows = 3; inp.spellcheck = false; inp.placeholder = "보관해 둔 백업 글을 통째로 붙여 넣으세요"; inp.setAttribute("aria-label", "되살릴 백업 글");
  const pre = el(inn, "div", "bkin"), act = el(inn, "div", "bkr"), go = el(act, "button", "wbtn on", "이대로 되살리기"), undo = el(act, "button", "wbtn", "방금 되살린 것 되돌리기"), res = el(inn, "p"); pre.setAttribute("aria-live", "polite"); go.type = undo.type = "button"; go.id = "bakGo"; undo.id = "bakUndo"; go.hidden = undo.hidden = true; res.setAttribute("role", "status");
  el(inn, "p", "bkf", "들어가는 값: 평균 단가 계산기·내 보유에 적은 값, 차트의 내 가격선, 세금 칸, 비교 탭 섞기 몫, 목표 비중, 산 기록과 판 기록(\"이대로 맞음\" 표시도), \"일부만 판다면\"의 팔 주 수·가격, \"종목마다 따로 적기\"의 %, 렌즈 탭에 적은 값(⑤ 크기 · ⑯ 옵션 매도 · ⑰ 세후로 보기와 그 카드의 지난해 값 · 기업 유형), 비교 차트에 고른 종목, 그리고 화면 꾸밈(탭 위 즐겨찾기 · 차트 탭에서 감춘 칸 · 비교 탭에서 감춘 표 · 차트·비교 탭에서 눌러 접거나 펼쳐 둔 칸 · 차트·비교 탭 칸마다 고른 기간·길이·보기 · 실시간 차트의 봉 길이·시간대·선 · 관심종목 줄 세우기 · 일정 탭 목록/달력 · 뉴스와 시장 탐색 탭 넓게/촘촘하게 · 관심종목 탭에서 눌러 접거나 펼쳐 둔 카드 · 렌즈 탭에서 펼쳐 둔 카드), 시장 탐색 탭의 저장한 조건. 저장한 조건은 지금 것을 지우지 않고 백업에 있는 것을 더하며, 같은 조건이면 이름만 백업의 것으로 바뀝니다. 렌즈 ⑤ 의 진입가·손절가·목표가·피봇가와 ⑯ 옵션 매도 칸은 섞이지 않게 한 벌로 바뀝니다. 지난해에 만든 백업의 \"올해 …\" 세금 값은 올해 칸이 아니라 그 해 값으로 들어갑니다. 화면 꾸밈은 백업 글에 골라 둔 것이 있는 갈래만 그 글의 것으로 바뀌고, 칸 접힘 · 고른 기간·보기 · 관심종목 카드 펼침은 글에 있는 것만 바뀝니다. 고른 기간·보기는 되살린 뒤 화면을 다시 열어야 그 값으로 보입니다. 칸을 접거나 펴는 것, 기간을 바꿔 보는 것만으로는 \"백업한 뒤 바뀜\"으로 치지 않습니다. 관심종목 목록과 메모, 렌즈 탭 매매 기록은 저장소에 따로 남아 있어 넣지 않습니다(목록은 위 \"목록 내보내기\"). 이 글은 이 화면 안에서만 만들어지며 어디로도 보내지 않습니다.");
  let open = false, plan = null, planAt = "", before = null, seen = "";
  function paint() {
    const wi = document.getElementById("wiBox"), a = wi || document.getElementById("watchList"); if (a && box.previousElementSibling !== a) a.after(box);
    const s = now(), say = bakSay(bakCount(s)), sig = bakSig(bakNoFold(s)), last = get(BAK_AT), was = last && last.at > 0 ? kst(last.at).slice(5).replace("-", "/") : "";
    const key = [sig, bakSig(s), was, last && last.sig, open].join("|"); if (key === seen) return; seen = key;
    const core = bakSay(bakCount(bakNoFold(s))), stale = !!core && (!was || last.sig !== sig);   // 칸 접힘 · 고른 기간만 있을 때는 노란 경고를 띄우지 않는다(잃어도 다시 누르면 되는 값)
    sum.className = stale ? "bkw" : ""; sum.textContent = !say ? "이 기기에 적어 둔 값이 없습니다. 백업해 둔 글이 있으면 펼쳐서 되살릴 수 있습니다."
      : say + ". " + (!was ? (core ? "아직 백업한 적이 없습니다. 이 기기에만 있어 브라우저 자료를 지우면 사라집니다." : "적어 둔 값은 없고 화면 모습만 있습니다. 백업해 두면 다른 기기에서도 같은 모습으로 볼 수 있습니다.") : last.sig === sig ? was + "에 백업한 뒤 바뀐 값이 없습니다." : was + "에 백업한 뒤 값이 바뀌었습니다.");
    head.setAttribute("aria-expanded", String(open)); arrow.textContent = open ? "접기" : "펼치기"; inn.hidden = !open; if (!open) return;
    const t = say ? bakText(s, kst(Date.now())) : ""; out.value = t; out.placeholder = "적어 둔 값이 없습니다"; copy.disabled = share.disabled = !t; check();
  }
  const WHY = { big: "글이 너무 깁니다. 백업 글만 붙여 넣어 주세요.", cut: "백업 글이 중간에 잘렸거나 글자가 바뀌었습니다. 처음부터 끝까지 다시 복사해 주세요.", other: "이 화면에서 만든 백업 글이 아닙니다.", "new": "더 새로운 화면에서 만든 백업 글이라 읽을 수 없습니다. 화면을 다시 열어 주세요.", none: "백업 글 안에 되살릴 값이 없습니다." };
  function check() {
    pre.textContent = ""; plan = null; go.hidden = true; const r = bakParse(inp.value); if (!r.ok) { if (r.why !== "empty") el(pre, "p", "bkw", WHY[r.why]); return; }
    if (r.state.ui) { const u = fit(r.state.ui); if (bakUiAny(u)) r.state.ui = u; else delete r.state.ui; }   // 이 화면에 없는 칸·즐겨찾기는 뺀다
    const cur = now(), m = bakMerge(cur, r.state, yearNow(), PL_MAX, +r.at.slice(0, 4) || 0), L = bakDiff(cur, m.state, uiName);
    el(pre, "p", "", (r.at ? r.at + "에 만든 백업: " : "백업: ") + bakSay(bakCount(r.state)) + ".");
    if (L.length) { el(pre, "p", "", "되살리면 이렇게 바뀝니다. 백업에 없는 값은 그대로 둡니다."); const u = el(pre, "ul"); L.forEach(x => el(u, "li", "", x)); plan = m.state; planAt = r.at; go.hidden = false; } else el(pre, "p", "bkok", "지금 값과 같아 바꿀 것이 없습니다.");
    if (m.full.length) el(pre, "p", "bkw", "가격선은 종목마다 " + PL_MAX + "개까지라 넣지 못하는 선: " + m.full.map(x => x.sym + " $" + x.p).join(", "));
    if (m.savedFull.length) el(pre, "p", "bkw", "저장한 조건은 " + XSV_MAX + "개까지라 넣지 못하는 조건: " + m.savedFull.join(", "));
    if (r.savedDrop) el(pre, "p", "bkw", "저장한 조건 " + r.savedDrop + "개는 이 화면이 모르는 값이 들어 있거나 겹쳐서 뺐습니다.");
    if (m.lensOld.length) { const y = r.at.slice(0, 4), kept = !!(m.state.taxOld || {})[y], same = kept && JSON.stringify((cur.taxOld || {})[y]) === JSON.stringify(m.state.taxOld[y]); el(pre, "p", kept ? "" : "bkw", "렌즈 ⑰ 세후로 보기의 " + m.lensOld.join(", ") + " 칸은 " + y + "년에 만든 백업이라 올해 칸에 넣지 않습니다." + (same ? " " + y + "년 값은 이 기기에 이미 같은 값으로 있습니다." : kept ? " 대신 그 카드 맨 아래 \"" + y + "년에 적은 값 보기\"에 넣습니다." : "")); }
    if (m.taxLost.length) el(pre, "p", "bkw", "세후로 보기의 지난 값은 최근 " + BAK_OLD_MAX + "개 해까지라 넣지 못하는 해: " + m.taxLost.join(", ") + "년");
    if (m.doneTo) el(pre, "p", "", "백업의 확정 손익은 " + m.doneTo + "년 것이라 올해 칸이 아니라 세금 카드의 \"지난해 확정 손익\"에 넣습니다." + ((cur.taxDone || {})[m.doneTo] === m.state.taxDone[m.doneTo] ? " 이 기기에 이미 같은 값으로 있습니다." : ""));
    if (m.doneLost.length) el(pre, "p", "bkw", "지난해 확정 손익은 최근 " + HTX_OLD_MAX + "개 해까지라 넣지 못하는 해: " + m.doneLost.join(", ") + "년");
    if (m.oldYear) el(pre, "p", "bkw", "백업의 확정 손익은 " + (r.state.tax.year || "다른 해") + "년 것이라 넣지 않습니다.");
  }
  // 이 화면의 값을 s 와 똑같이 만든다 → 다 저장됐는지
  function put(s) {
    const cur = window.avcMap(); Object.keys(Object.assign({}, cur, s.hold)).forEach(sym => Object.keys(BAK_F).forEach(k => { const v = (s.hold[sym] || {})[k] || ""; if (((window.avcMap()[sym] || {})[k] || "") !== v) window.avcSet(sym, k, v); }));
    document.querySelectorAll("#hsm [data-hss]").forEach(i => { i.value = (window.avcMap()[i.dataset.hss] || {})[i.dataset.hsf] || ""; });   // 펼쳐 둔 "보유 적기" 칸도 맞춘다
    const set = (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) { return; } window.dispatchEvent(new StorageEvent("storage", { key: k })); };
    // "이대로 맞음": 산 기록 · 판 기록을 바꾸기 전에 적는다(카드가 기록을 다시 읽어 그릴 때 함께 보이게). 지금 · 되살릴 기록의 것만 맞추고, 지운 기록의 것은 그대로 둔다
    if (typeof pckOk === "function") { const O = pckOk(), was = JSON.stringify(O), W = now(), on = s.chk || []; [...bakSigs(W.sold, W.buy).keys(), ...bakSigs(s.sold, s.buy).keys()].forEach(k => { if (!on.includes(k)) delete O[k]; }); on.forEach(k => { delete O[k]; O[k] = 1; }); const K = Object.keys(O); K.slice(0, Math.max(0, K.length - PCK_MAX)).forEach(k => delete O[k]); if (JSON.stringify(O) !== was) set(PCK_KEY, K.length ? O : null); }
    set(PL_KEY, s.lines); set(SLG_KEY, s.sold || null); if (typeof BYL_KEY === "string") set(BYL_KEY, s.buy || null); set(MXC_KEY, s.mix); set(HGO_KEY, Object.assign(hgoClean(get(HGO_KEY)), s.goal || { goals: {}, cash: "" }));   // 맞추는 방법·1주 단위는 화면 설정이라 그대로 둔다
    if (typeof SLP_KEY === "string" && JSON.stringify(bakSort(slpClean(JSON.stringify(get(SLP_KEY) || {})))) !== JSON.stringify(s.sell || {})) set(SLP_KEY, s.sell || null);   // holdsell.js 가 "storage" 이벤트를 듣고 칸을 다시 채운다
    // 렌즈 탭: 바뀐 묶음만 처음 값까지 채워 적는다. 렌즈 화면은 다시 그릴 때 저장된 값으로 칸을 만드므로, 이미 그려 둔 화면이 있으면 바로 다시 그린다(옛 칸이 남아 저장값을 덮어쓰지 않게)
    const L0 = bakLens(lensNow()) || {}, L1 = s.lens || {}; let lensHit = false;
    Object.keys(BAK_LENS_KEY).concat("type").forEach(g => { if (JSON.stringify(L0[g] || {}) === JSON.stringify(L1[g] || {})) return; lensHit = true;
      if (g === "tax" && typeof l2TaxRoll === "function") { const r = l2TaxRoll(get(BAK_LENS_KEY.tax), get(L2_TAX_PREV), yearNow()); if (Object.keys(r.prev).length) set(L2_TAX_PREV, r.prev); set(BAK_LENS_KEY.tax, Object.assign(bakLensDef(g), L1[g], { year: yearNow() })); return; }   // 지난해 값이 남아 있었으면 지우지 않고 옮겨 둔다
      if (g === "type") set("l2-type", L1.type || null); else set(BAK_LENS_KEY[g], L1[g] ? Object.assign(bakLensDef(g), L1[g]) : null); });
    // ⑰ 의 지난해들 값: 지난해 값이 아직 "올해" 칸에 남아 있으면, 백업과 다를 때만 그 칸을 비우고 따로 옮긴 모습으로 맞춘다
    if (typeof l2TaxRoll === "function" && JSON.stringify(oldNow()) !== JSON.stringify(s.taxOld || {})) { lensHit = true;
      const T0 = get(BAK_LENS_KEY.tax), w = l2TaxYear(T0, yearNow()), P = Object.assign({}, s.taxOld), mine = w.stale ? bakTaxOld(l2TaxRoll(T0, null, yearNow()).prev) : {};
      if (w.stale && JSON.stringify(mine[w.year] || null) === JSON.stringify(P[w.year] || null)) delete P[w.year];   // 같으면 칸은 그대로 두고 두 번 적지 않는다
      set(L2_TAX_PREV, Object.keys(P).length ? P : null); if (w.stale && P[w.year]) set(BAK_LENS_KEY.tax, l2TaxRoll(T0, null, yearNow()).tax); }
    const O0 = bakLopen(get(UIK.lopen)), O1 = (s.ui || {}).lopen || {}; if (JSON.stringify(O0) !== JSON.stringify(O1)) { set(UIK.lopen, Object.keys(O1).length ? O1 : null); lensHit = true; }
    if (lensHit) { try { if (window.LENS && window.LENS.L.daily) window.LENS.render(); } catch (e) { /* 렌즈 탭을 열 때 다시 그린다 */ } }
    // 비교 차트에 고른 종목: 적은 뒤 compare.js 가 다시 읽게 한다(그 화면을 열 때 새로 그린다)
    if (JSON.stringify(bakCmp(get(CMPK))) !== JSON.stringify(s.cmp || [])) { set(CMPK, s.cmp || null); try { if (typeof loadPicked === "function" && cmp.ready) loadPicked(); } catch (e) { /* 다음에 화면을 열 때 읽는다 */ } }
    if (typeof window.htxRollNow === "function") window.htxRollNow();
    const T = ["done", "fx"].map(k => [k, document.querySelector('#htx [data-htx="' + k + '"]')]);
    if (T.every(x => x[1])) T.forEach(([k, i]) => { if (i.value !== s.tax[k]) { i.value = s.tax[k]; i.dispatchEvent(new Event("input", { bubbles: true })); } }); else set(TAX, { year: yearNow(), done: s.tax.done, fx: s.tax.fx });
    if (typeof HTX_PREV === "string" && JSON.stringify(doneNow()) !== JSON.stringify(s.taxDone || {})) set(HTX_PREV, Object.keys(s.taxDone || {}).length ? s.taxDone : null);   // holdtax.js 가 "storage" 이벤트를 듣고 다시 그린다
    const U = bakUi(s.ui), C = uiNow(); BAK_UI_KEYS.forEach(([k]) => { if (JSON.stringify(C[k]) !== JSON.stringify(U[k])) set(UIK[k], U[k].length ? U[k] : null); });
    if (JSON.stringify(C.fold || {}) !== JSON.stringify(U.fold || {})) set(UIK.fold, U.fold || null);   // cardfold.js 가 "storage" 이벤트를 듣고 바로 다시 접고 편다   // 즐겨찾기 줄·감춘 칸은 "storage" 이벤트를 듣고 바로 다시 그린다
    if (typeof XSV_KEY === "string" && JSON.stringify(C.saved || []) !== JSON.stringify(U.saved || [])) set(XSV_KEY, U.saved || null);   // 저장한 조건: xsaved.js 가 "storage" 이벤트를 듣고 단추를 바로 다시 그린다
    const P0 = C.pick || {}, P1 = U.pick || {}; BAK_PICKS.forEach(([k]) => { if (P0[k] === P1[k]) return; try { if (P1[k] == null) localStorage.removeItem(k); else localStorage.setItem(k, P1[k]); } catch (e) { /* 아래 비교에서 드러난다 */ } });   // 칸마다 고른 값: 글자 그대로 적는다. 각 칸은 화면을 열 때 읽으므로 다시 열어야 보인다
    if (JSON.stringify(bakEach(get(EACH))) !== JSON.stringify(s.each || null) || P0["hold-what"] !== P1["hold-what"]) set(EACH, s.each || null);   // holdwhat.js 가 "storage" 이벤트를 듣고 "hold-what" 까지 다시 읽는다(위에서 적은 뒤라야 한다)
    // 관심종목 탭 카드 펼침: 화면에 보이는 카드는 머리 버튼을 대신 눌러 바로 접고 편 뒤(카드가 스스로 다시 그린다), 기기에 적힌 글자를 백업과 똑같이 맞춘다. 안 보이는 카드(보유를 안 적었을 때 등)는 글자만 적어 둔다 — 그 카드는 다음에 화면을 열 때 읽는다
    const W0 = C.wopen || {}, W1 = U.wopen || {}; BAK_WOPEN.forEach(([k, id]) => { if (W0[k] === W1[k]) return;
      try { const c = document.getElementById(id), h = c && c.offsetHeight ? c.querySelector("button[aria-expanded]") : null; if (h && bakWopenPlan(W1[k], window.innerWidth >= 820, h.getAttribute("aria-expanded")).click) h.click(); } catch (e) { /* 글자는 아래에서 적는다 */ }
      try { if (W1[k] == null) localStorage.removeItem(k); else localStorage.setItem(k, W1[k] === 1 ? "1" : "0"); } catch (e) { /* 아래 비교에서 드러난다 */ } });
    try { if (typeof renderWatch === "function") renderWatch(); } catch (e) { /* 값은 이미 들어갔다 */ }
    return bakSig(now()) === bakSig(s);
  }
  // 되살린 보유 값은 백업을 만든 날의 것이다. 그 뒤에 주식 분할이 있었는지 splithold.js 가 확인하도록 날짜를 알려 준다(한국 날짜라 하루 앞으로)
  function holdStamp(a, b) { const t = Date.parse(String(planAt).slice(0, 10) + "T00:00:00Z"); if (!(t > 0) || typeof window.sphStamp !== "function") return false; const f = (x, s) => JSON.stringify([((x.hold || {})[s] || {}).avg || "", ((x.hold || {})[s] || {}).qty || ""]); window.sphStamp(Object.keys(b.hold || {}).filter(s => f(a, s) !== f(b, s)), new Date(t - 86400000).toISOString().slice(0, 10)); return true; }
  const tell = (p, ok, t) => { p.className = ok ? "bkok" : "bkw"; p.textContent = t; };
  head.addEventListener("click", () => { open = !open; if (!open) { said.textContent = ""; res.textContent = ""; } paint(); });
  inp.addEventListener("input", () => { res.textContent = ""; check(); });
  go.addEventListener("click", () => { if (!plan) return; const s = plan, old = now(), ok = put(s), pk = JSON.stringify((old.ui || {}).pick || {}) !== JSON.stringify((s.ui || {}).pick || {}); holdStamp(old, s); before = old; undo.hidden = false; inp.value = ""; seen = ""; paint(); check(); tell(res, ok, ok ? "되살렸습니다. 잘못 넣었으면 화면을 닫기 전에 되돌릴 수 있습니다." + (pk ? " 칸마다 고른 기간·보기는 화면을 다시 열면 보입니다." : "") : "일부 값을 이 기기에 저장하지 못했습니다. 브라우저 저장 공간이 막혀 있을 수 있습니다."); });
  undo.addEventListener("click", () => { if (!before) return; const ok = put(before); before = null; undo.hidden = true; seen = ""; paint(); tell(res, ok, ok ? "되살리기 전 값으로 되돌렸습니다." : "일부 값을 되돌리지 못했습니다."); });
  const copyRaw = async t => {   // 클립보드 → 안 되면 글상자 선택 후 execCommand (복사 · 앱으로 보내기가 함께 씀)
    let ok = false;
    try { if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(t); ok = true; } } catch (e) { ok = false; }
    if (!ok) { try { out.focus({ preventScroll: true }); out.select(); out.setSelectionRange(0, t.length); ok = !!document.execCommand("copy"); } catch (e) { ok = false; } }
    return ok;
  };
  const stamp = sig => { try { localStorage.setItem(BAK_AT, JSON.stringify({ at: Date.now(), sig })); } catch (e) { /* 날짜만 못 적음 */ } paint(); };
  copy.addEventListener("click", async () => {
    seen = ""; paint(); const t = out.value, sig = bakSig(bakNoFold(now())); if (!t) return;
    const ok = await copyRaw(t);
    if (ok) stamp(sig);
    tell(said, ok, ok ? "복사했습니다. 메모장이나 카톡에 붙여 넣어야 백업이 끝납니다." : "자동 복사가 막혔습니다. 위 글상자를 길게 눌러 전체 선택한 뒤 복사해 주세요.");
  });
  // 앱으로 보내기(2027-01-02 05:51): 글상자와 같은 백업 글을 휴대폰 공유 창으로. 보내면 "백업한 날"을 적고, 닫으면 취소 알림만(날짜 안 적음), 막히면 같은 글을 대신 복사
  share.addEventListener("click", async () => {
    seen = ""; paint(); const t = out.value, sig = bakSig(bakNoFold(now())); if (!t) { tell(said, false, "보낼 백업 글이 없습니다."); return; }
    const at = (/^미국 증시 차트 백업 (\d{4}-\d{2}-\d{2} \d{2}:\d{2}) /.exec(t) || [])[1] || "";
    let err = null;
    try { if (typeof navigator.share !== "function") throw new Error("no share"); await navigator.share({ title: bakShareTitle(at), text: t }); } catch (x) { err = x || new Error("share failed"); }
    const r = bakShareOutcome(err);
    if (r === "ok") { stamp(sig); tell(said, true, "공유 창으로 보냈습니다. 고른 앱에 백업 글이 그대로 들어갔는지 확인해 주세요."); return; }
    if (r === "cancel") { said.className = ""; said.textContent = "보내기를 취소했습니다. 백업한 날은 바뀌지 않았습니다."; return; }
    const ok = await copyRaw(t);
    if (ok) stamp(sig);
    tell(said, ok, ok ? "이 화면에서는 앱으로 보내기가 막혀 대신 복사했습니다. 메모장이나 카톡에 붙여 넣어야 백업이 끝납니다." : "앱으로 보내기와 자동 복사가 모두 막혔습니다. 위 글상자를 길게 눌러 전체 선택한 뒤 복사해 주세요.");
  });
  const safe = () => { try { paint(); } catch (e) { /* 이 칸이 실패해도 목록은 그대로 */ } };
  view.appendChild(box);
  if (typeof renderWatch === "function") { const w0 = renderWatch; renderWatch = function () { const v = w0.apply(this, arguments); safe(); return v; }; }
  const prev = onShow.watch; onShow.watch = function () { if (prev) prev(); safe(); };
  setInterval(() => { if (!document.hidden && currentTab === "watch" && document.activeElement !== out) safe(); }, 3000);
  safe(); if (document.readyState !== "complete") addEventListener("load", safe);   // xsaved.js 는 이 파일보다 늦게 불러오므로 저장한 조건은 다 불러온 뒤 한 번 더 센다
})();
