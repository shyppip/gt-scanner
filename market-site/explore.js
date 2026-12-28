// 시장 탐색 탭: 관심종목에 없는 미국 주식을 티커·회사명으로 찾고, 섹터·산업·지수와 시가총액으로 거르고 정렬한다.
// "섹터 비교" 보기(sectors.js)는 같은 목록을 섹터별로 묶어 보여 준다. X.mode 가 "list" 면 종목 목록, "sector" 면 섹터 비교, "company" 면 한 종목의 기업 정보(company.js).
// 종목 목록은 data/universe.json (자동 업데이트가 공개 목록 페이지에서 확인한 것만 한 묶음씩 채운다).
// 여기 보이는 것은 "수집된 종목"뿐이며 미국 시장 전체가 아니다. 정렬은 시가총액·티커 같은 객관적인 값으로만 한다(추천 순위가 아니다).
// 섹터·산업은 universe.json 의 sector(코드)·industry(출처 영문 표기)를 그대로 보여 준다. 분류가 없는 종목은 "분류 미확인".
// 계산만 하는 함수(capText, exploreFilter, sectorCounts, industryCounts)는 화면을 건드리지 않아 node 로 따로 테스트할 수 있다.
const EXPLORE_PAGE = 30;
const CAP_BANDS = [   // 시가총액 구간 (단위: 10억 달러). 1조 달러 = 1000, 1,000억 달러 = 100
  { id: "all", label: "전체", min: 0, max: Infinity },
  { id: "t1", label: "1조 달러 이상", min: 1000, max: Infinity },
  { id: "b200", label: "2,000억~1조", min: 200, max: 1000 },
  { id: "b100", label: "1,000억~2,000억", min: 100, max: 200 },
  { id: "low", label: "1,000억 미만", min: 0, max: 100 }
];
const X = { data: null, failed: false, loading: false, q: "", band: "all", sector: "all", ind: "all", idx: "all", mode: "list", sort: "cap-desc", shown: EXPLORE_PAGE, msg: "",
  snap: null, snapState: "idle", price: "all", dv: "all", vr: "all", amv: "all", flow: "all",
  theme: null };   // theme = 섹터 비교 "테마별"에서 고른 테마 {id, name, industries} — 종목 목록을 그 산업들로 거른다(2026-12-19 13:30 개발 작업)   // snap = data/market_snapshot.json (같은 거래일의 종가·거래량 요약)

// ── 시세 요약(data/market_snapshot.json)으로 거르고 정렬하기 ──
// 자동 업데이트가 하루 한 번 수집된 종목 전체의 같은 거래일 확정 일봉을 Alpaca(Stock Relay)에서 받아 계산해 둔다.
// 종목 값: c 종가, pc 전일 종가, chg 전일 대비 %, v 거래량, dv_m 거래대금(종가×거래량, 백만 달러), v20 직전 20거래일 평균 거래량,
//          vr 거래량 배수(v÷v20), r5 5거래일 등락률 %, r21 21거래일 등락률 %. 값이 없는 종목은 거르기에서 빠지고 정렬에서는 맨 뒤.
const PRICE_BANDS = [
  { id: "all", label: "전체 주가", min: 0, max: Infinity },
  { id: "p10", label: "10달러 미만", min: 0, max: 10 },
  { id: "p50", label: "10~50달러", min: 10, max: 50 },
  { id: "p200", label: "50~200달러", min: 50, max: 200 },
  { id: "p1000", label: "200~1,000달러", min: 200, max: 1000 },
  { id: "pbig", label: "1,000달러 이상", min: 1000, max: Infinity }
];
const DV_MINS = [   // 그날 거래대금 최소값 (백만 달러)
  { id: "all", label: "거래대금 전체", min: 0 },
  { id: "d100", label: "1억 달러 이상", min: 100 },
  { id: "d500", label: "5억 달러 이상", min: 500 },
  { id: "d1000", label: "10억 달러 이상", min: 1000 },
  { id: "d5000", label: "50억 달러 이상", min: 5000 }
];
const VR_MINS = [   // 거래량 배수(그날 거래량 ÷ 직전 20거래일 평균) 최소값
  { id: "all", label: "거래량 변화 전체", min: 0 },
  { id: "v15", label: "평균의 1.5배 이상", min: 1.5 },
  { id: "v2", label: "평균의 2배 이상", min: 2 },
  { id: "v3", label: "평균의 3배 이상", min: 3 }
];
// 그날 움직임 크기(전일 대비 등락률의 절댓값) 최소값 — 오른 종목 · 내린 종목을 함께 고른다 (2026-12-27 개발 작업). 방향은 "등락 흐름"이나 정렬로 나눈다
const MOVE_MINS = [
  { id: "all", label: "움직임 크기 전체", min: 0 },
  { id: "m2", label: "±2% 이상", min: 2 },
  { id: "m3", label: "±3% 이상", min: 3 },
  { id: "m5", label: "±5% 이상", min: 5 },
  { id: "m10", label: "±10% 이상", min: 10 },
  // 5 · 21거래일 움직임 크기도 같은 상자에서 (2026-12-27 07:10 개발 작업). key: 시세 요약에서 볼 값(없으면 chg = 전일 대비). word: 저장 조건 · 접힌 줄에 붙는 앞 말
  { id: "w5", label: "5거래일 ±5% 이상", min: 5, key: "r5", word: "5거래일 움직임" },
  { id: "w10", label: "5거래일 ±10% 이상", min: 10, key: "r5", word: "5거래일 움직임" },
  { id: "w20", label: "5거래일 ±20% 이상", min: 20, key: "r5", word: "5거래일 움직임" },
  { id: "n10", label: "21거래일 ±10% 이상", min: 10, key: "r21", word: "21거래일 움직임" },
  { id: "n20", label: "21거래일 ±20% 이상", min: 20, key: "r21", word: "21거래일 움직임" },
  { id: "n30", label: "21거래일 ±30% 이상", min: 30, key: "r21", word: "21거래일 움직임" }
];
const SNAP_SORTS = [   // 시세 요약이 있어야 쓸 수 있는 정렬 (객관적인 숫자 순서일 뿐 추천 순위가 아니다)
  { id: "chg-desc", label: "전일 대비 많이 오른 순", key: "chg", dir: -1 },
  { id: "chg-asc", label: "전일 대비 많이 내린 순", key: "chg", dir: 1 },
  // 오름 · 내림을 함께 — 전일 대비 등락률의 크기(절댓값)가 큰 순 (2026-12-27 06:31 개발 작업, "그날 움직임 크기" 거르기의 짝). abs: 견주기 전에 절댓값
  { id: "amv-desc", label: "크게 움직인 순 (오름·내림)", key: "chg", dir: -1, abs: true },
  { id: "vr-desc", label: "거래량 배수 큰 순", key: "vr", dir: -1 },
  { id: "dv-desc", label: "거래대금 큰 순", key: "dv_m", dir: -1 },
  { id: "v-desc", label: "거래량 많은 순", key: "v", dir: -1 },
  { id: "r5-desc", label: "5거래일 등락률 높은 순", key: "r5", dir: -1 },
  { id: "r5-asc", label: "5거래일 등락률 낮은 순", key: "r5", dir: 1 },
  // 5 · 21거래일도 오름 · 내림을 함께 — 등락률의 크기(절댓값)가 큰 순 (2026-12-27 06:50 개발 작업, amv-desc 의 짝)
  { id: "amv5-desc", label: "5거래일 크게 움직인 순", key: "r5", dir: -1, abs: true },
  { id: "r21-desc", label: "21거래일 등락률 높은 순", key: "r21", dir: -1 },
  { id: "r21-asc", label: "21거래일 등락률 낮은 순", key: "r21", dir: 1 },
  { id: "amv21-desc", label: "21거래일 크게 움직인 순", key: "r21", dir: -1, abs: true }
];
// 한 종목이 주가·거래대금·거래량 배수 조건을 모두 만족하는지. 조건이 모두 "all" 이면 시세 요약이 없어도 통과.
function snapPass(r, f) {
  if (!f) return true;
  const pb = PRICE_BANDS.find(b => b.id === f.price) || PRICE_BANDS[0];
  const dm = DV_MINS.find(b => b.id === f.dv) || DV_MINS[0];
  const vm = VR_MINS.find(b => b.id === f.vr) || VR_MINS[0];
  const mm = MOVE_MINS.find(b => b.id === f.amv) || MOVE_MINS[0];
  if (pb.id === "all" && dm.id === "all" && vm.id === "all" && mm.id === "all") return true;
  if (!r || !isFinite(r.c)) return false;
  if (pb.id !== "all" && (r.c < pb.min || r.c >= pb.max)) return false;
  if (dm.id !== "all" && !(isFinite(r.dv_m) && r.dv_m >= dm.min)) return false;
  if (vm.id !== "all" && !(isFinite(r.vr) && r.vr >= vm.min)) return false;
  if (mm.id !== "all") { const mv = r[mm.key || "chg"]; if (!(typeof mv === "number" && isFinite(mv) && Math.abs(mv) >= mm.min)) return false; }   // 값이 없으면 뺀다(0 으로 치지 않음). key: 전일 대비 chg · 5거래일 r5 · 21거래일 r21
  return true;
}
// 시세 요약 정렬 비교 함수 (값이 없거나 따로 확인이 필요한 종목(check)은 맨 뒤). 시세 요약 정렬이 아니면 null.
function snapCompare(sortId, items) {
  const s = SNAP_SORTS.find(v => v.id === sortId); if (!s) return null;
  const val = sym => { const r = items && items[sym]; const v = r && !r.check ? r[s.key] : null; return v == null || !isFinite(v) ? null : s.abs ? Math.abs(v) : v; };
  return (a, b) => { const x = val(a.sym), y = val(b.sym); if (x == null || y == null) return (x == null) - (y == null); return (x - y) * s.dir; };
}
// 숫자 글자: 등락률 "+7.24%", 거래대금 "454억 달러"·"1.2조 달러"·"3,500만 달러", 거래량 "5,281만 주"
function snapPct(v) { return v == null || !isFinite(v) ? "–" : (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(v).toFixed(2) + "%"; }
function snapDv(m) {
  if (m == null || !isFinite(m)) return "–";
  if (m >= 1e6) return (m / 1e6).toFixed(2) + "조 달러";
  if (m >= 100) return Math.round(m / 100).toLocaleString("en-US") + "억 달러";
  return Math.round(m * 100).toLocaleString("en-US") + "만 달러";
}
function snapVol(v) {
  if (v == null || !isFinite(v)) return "–";
  if (v >= 1e8) return (v / 1e8).toFixed(2) + "억 주";
  if (v >= 1e4) return Math.round(v / 1e4).toLocaleString("en-US") + "만 주";
  return Math.round(v).toLocaleString("en-US") + "주";
}

// 시가총액(10억 달러 단위 숫자)을 "5.00조 달러", "8,221억 달러"처럼 적는다
function capText(capB) {
  if (capB == null || !isFinite(capB)) return "–";
  if (capB >= 1000) return (capB / 1000).toFixed(2) + "조 달러";
  return Math.round(capB * 10).toLocaleString("en-US") + "억 달러";
}
// 검색어·시가총액 구간·정렬을 적용한 목록을 돌려준다. 검색은 티커 앞부분 일치를 먼저, 그다음 회사명에 들어 있는 것.
// sector: "all" | 섹터 코드 | "none"(분류 미확인), ind: "all" | 산업 이름. names: {코드: 한글 섹터 이름} (한글로도 찾을 수 있게)
// idx: "all" | "stock"(주식만) | "etf"(ETF 만) | "sp500" | "ndx" (종류 또는 속한 지수)
// ETF 는 섹터·산업 분류가 없으므로 섹터를 고르면(분류 미확인 포함) 빠진다.
const isEtf = x => !!x && x.type === "etf";
// ── ETF 종류 (2026-12-26 20:31 개발 작업, 로드맵 K "ETF 의 종류") ──
// universe.json 의 ETF 100개에는 종류가 없다(출처 etfdb 목록이 적지 않음). 그래서 출처에 적힌 펀드 정식 이름에 든 낱말로만 나눈다.
// 운용사 · 거래소의 공식 분류가 아니므로 화면에 "펀드 이름 기준"이라고 적는다. 이름으로 못 나누면 "이름으로 못 나눔"(지어내지 않는다).
// 순서가 중요하다(앞에서 걸리면 끝): 레버리지 → 가상자산 → 금 · 원자재 → 옵션 인컴 → 채권 → 해외 주식 → 섹터 → 배당 → 미국 주식.
//   예: "ProShares UltraPro QQQ" 는 QQQ 가 들어도 레버리지, "Total International Bond" 는 International 이 들어도 채권, "Dow Jones Industrial Average" 는 섹터가 아니라 미국 주식.
const ETF_CATS = [
  { id: "lev", label: "레버리지 · 인버스", re: /\bUltraPro\b|\bUltraShort\b|\bUltra\b(?!-)|\bShort (QQQ|S&P|Dow|Russell)|\b[23]x\b|\b(Bull|Bear|Inverse)\b/i },
  { id: "crypto", label: "가상자산", re: /\b(Bitcoin|Ether|Ethereum|Crypto)\b/i },
  { id: "gold", label: "금 · 원자재", re: /\b(Gold|Silver|Commodity|Commodities|Oil)\b/i },
  { id: "income", label: "주식 + 옵션 인컴", re: /\bPremium Income\b|\bCovered Call\b|\bBuy-?Write\b/i },
  { id: "bond", label: "채권", re: /\b(Bond|Treasury|T-Bill|Muni|Tax-Exempt|Corporate|CLO|MBS|Aggregate)\b|\bUltra-Short\b/i },
  { id: "intl", label: "해외 주식", re: /\b(International|Developed|Emerging|EAFE|ex-US|Europe|World|ACWI|All-World)\b/i },
  { id: "sector", label: "섹터", re: /\b(Technology|Semiconductor|Financial|Health Care|Energy|Industrial(?! Average)|Real Estate|Utilities|Materials|Consumer|Communication)\b/i },
  { id: "div", label: "배당", re: /\bDividend\b/i },
  { id: "us", label: "미국 주식", re: /S&P|\bTotal Stock\b|\bRussell\b|\bDow Jones\b|\bNASDAQ\b|\bQQQ\b|\bLarge-?Cap\b|\bMid-?Cap\b|\bMidcap\b|\bSmall[- ]?Cap\b|\bMega Cap\b|\bGrowth\b|\bValue\b|\bQuality\b|\bFactor\b|\bEqual Weight\b|\bU\.S\.|\bUS\b|\bBroad Market\b|\bExtended Market\b/i }
];
const ETF_CAT_NONE = { id: "none", label: "이름으로 못 나눔" };
// 종류 안의 짧은 설명(이름에 그 낱말이 있을 때만). 없으면 ""
function etfCatDetail(id, n) {
  const has = re => re.test(n);
  if (id === "bond") {
    const what = has(/T-Bill|\b[0-3]-3 Month\b|Ultra-Short/i) ? "초단기 · 현금에 가까움" : has(/Muni|Tax-Exempt/i) ? "지방채" : has(/High Yield/i) ? "하이일드 회사채"
      : has(/Corporate|Investment Grade/i) ? "회사채" : has(/Treasury/i) ? "국채" : has(/\bMBS\b/i) ? "주택저당증권(MBS)" : has(/\bCLO\b/i) ? "대출채권담보부증권(CLO)"
      : has(/International/i) ? "미국 밖 채권" : "여러 채권 종합";
    const term = /^초단기/.test(what) ? "" : has(/Short-Term|\b1-3 Year\b/i) ? "단기" : has(/Intermediate|\b[3-9]-10 Year\b/i) ? "중기" : has(/\b20\+ Year\b|Long-Term|Extended Duration/i) ? "장기" : "";
    return term ? what + " · " + term : what;
  }
  if (id === "intl") return has(/ACWI|Total World/i) ? "세계 전체(미국 포함)" : has(/Emerging/i) ? "신흥국" : has(/Europe/i) ? "유럽" : "미국 밖 선진국 중심";
  if (id === "sector") {
    const m = [["반도체", /Semiconductor/i], ["기술", /Technology/i], ["금융", /Financial/i], ["헬스케어", /Health Care/i], ["에너지", /Energy/i], ["산업재", /Industrial/i], ["부동산", /Real Estate/i], ["유틸리티", /Utilities/i], ["소재", /Materials/i], ["소비재", /Consumer/i], ["커뮤니케이션", /Communication/i]].find(([, re]) => re.test(n));
    return m ? m[0] : "";
  }
  if (id === "lev") return has(/QQQ|NASDAQ/i) ? "나스닥 100 · 하루 움직임의 배수" : "하루 움직임의 배수";
  if (id === "us") {
    const size = has(/Extended Market/i) ? "S&P 500 밖 중 · 소형주" : has(/Mega Cap/i) ? "초대형주" : has(/Small[- ]?Cap|Russell 2000/i) ? "소형주" : has(/Mid-?Cap|Midcap/i) ? "중형주" : "";
    const style = has(/Growth/i) ? "성장" : has(/Value/i) ? "가치" : "";
    const sp = has(/Equal Weight/i) ? "동일 비중" : has(/Factor|Quality/i) ? "팩터" : has(/NASDAQ|QQQ/i) ? "나스닥 100" : has(/Dow Jones/i) ? "다우 30" : has(/Fundamental/i) ? "재무 지표 가중" : "";
    const t = [sp, size ? (style ? size.replace("주", "") + " " + style + "주" : size) : style ? style + "주" : ""].filter(Boolean).join(" · ");
    return t || "시장 전체 · 대형주 중심";
  }
  return "";
}
// ETF 한 개의 종류: {id, label, detail}. 주식이면 null
function etfCat(x) {
  if (!isEtf(x)) return null;
  const n = String(x.name || ""), c = ETF_CATS.find(k => k.re.test(n)) || ETF_CAT_NONE;
  return { id: c.id, label: c.label, detail: etfCatDetail(c.id, n) };
}
// 종목 줄 · 기업 정보에 쓰는 글: "채권 · 국채 · 단기"
function etfCatText(x) { const c = etfCat(x); return c ? c.label + (c.detail ? " · " + c.detail : "") : ""; }
// 종류별 개수: [{id, label, n}] — ETF_CATS 순서, 0개는 뺌(못 나눈 것은 맨 뒤)
function etfCatCounts(items) {
  const n = {}; (items || []).forEach(x => { const c = etfCat(x); if (c) n[c.id] = (n[c.id] || 0) + 1; });
  return ETF_CATS.concat([ETF_CAT_NONE]).filter(c => n[c.id]).map(c => ({ id: c.id, label: c.label, n: n[c.id] }));
}
// 고르기 값 "etf:bond" → 종류 이름. 아니면 ""
function etfCatName(v) { const m = /^etf:(\w+)$/.exec(String(v || "")); if (!m) return ""; const c = ETF_CATS.concat([ETF_CAT_NONE]).find(k => k.id === m[1]); return c ? c.label : ""; }
const stocksOf = items => items.filter(x => !isEtf(x));
// snap(선택): {items: 시세 요약의 종목별 값, price, dv, vr, amv} — 주가·거래대금·거래량 배수·움직임 크기 거르기와 시세 요약 정렬에 쓴다
function exploreFilter(items, q, bandId, sort, sector, ind, names, idx, snap) {
  const band = CAP_BANDS.find(b => b.id === bandId) || CAP_BANDS[0], key = String(q || "").trim().toUpperCase();
  const out = items.filter(x => {
    if (band.id !== "all" && (x.cap_b == null || x.cap_b < band.min || x.cap_b >= band.max)) return false;
    if (sector && sector !== "all" && (isEtf(x) || (sector === "none" ? !!x.sector : x.sector !== sector))) return false;
    if (ind && ind !== "all" && x.industry !== ind) return false;
    if (/^etf:/.test(idx || "") ? !(isEtf(x) && etfCat(x).id === idx.slice(4)) : idx === "etf" ? !isEtf(x) : idx === "stock" ? isEtf(x) : idx && idx !== "all" && !(x.idx || []).includes(idx)) return false;   // "etf:bond" = ETF 가운데 그 종류만(펀드 이름 기준)
    if (snap && !snapPass(snap.items && snap.items[x.sym], snap)) return false;
    if (!key) return true;
    const h = exploreHay(x, names);   // 대문자로 바꿔 둔 찾기용 글자(종목마다 한 번만 만든다 — 로드맵 U)
    return h.sym.includes(key) || h.name.includes(key) || h.ind.includes(key) || h.sec.includes(key);
  });
  const rank = x => { if (!key) return 0; const u = exploreHay(x, names).sym; return u === key ? 0 : u.startsWith(key) ? 1 : 2; };
  const cap = x => (x.cap_b == null ? -1 : x.cap_b);
  const bySnap = snapCompare(sort, snap && snap.items), byFee = bySnap ? null : xFeeCompare(sort);   // byFee: "총보수 낮은 순"(값 없는 줄은 시가총액 큰 순으로 뒤)
  return out.sort((a, b) => rank(a) - rank(b)
    || (bySnap ? bySnap(a, b) : byFee ? byFee(a, b) || cap(b) - cap(a) : sort === "cap-asc" ? cap(a) - cap(b) : sort === "sym" ? 0 : cap(b) - cap(a))
    || (a.sym < b.sym ? -1 : a.sym > b.sym ? 1 : 0));
}
// ── 로드맵 U 시장 검색 속도 개선 (2026-12-19 20:50 개발 작업) ──
// 찾기용 대문자 글자를 종목 객체마다 한 번만 만들어 둔다(WeakMap — 목록 파일을 다시 읽으면 새 객체라 저절로 새로 만든다).
// 섹터 이름표(names)가 바뀌면 그 종목의 sec 만 다시 만든다. 결과는 예전 식(매번 toUpperCase)과 같다 — node 로 대조함.
const EXPLORE_HAY = typeof WeakMap !== "undefined" ? new WeakMap() : null;
function exploreHay(x, names) {
  const secName = String((names && names[x.sector]) || "");
  let h = EXPLORE_HAY && EXPLORE_HAY.get(x);
  if (!h) { h = { sym: String(x.sym || "").toUpperCase(), name: String(x.name || "").toUpperCase(), ind: String(x.industry || (isEtf(x) ? etfCatText(x) : "")).toUpperCase(), secName: null, sec: "" }; if (EXPLORE_HAY) EXPLORE_HAY.set(x, h); }
  if (h.secName !== secName) { h.secName = secName; h.sec = secName.toUpperCase(); }
  return h;
}
// 종목 줄 다시 쓰기: 종목마다 만든 줄(li)을 기억해 두고, 글자가 같은 줄은 새로 만들지 않고 그대로 옮겨 쓴다.
// 찾는 글자를 한 자씩 칠 때 매번 30줄을 통째로 다시 만들던 것을 바뀐 줄만 만들게 한다. 순서·내용은 예전 innerHTML 결과와 같다.
// 반환: {made: 새로 만든 줄 수, kept: 다시 쓴 줄 수}
const xRowKeep = new Map();   // sym -> {html, el}
function xPaintRows(box, rows) {   // rows: [{sym, html}]
  const want = [], out = { made: 0, kept: 0 };
  rows.forEach(r => {
    let k = xRowKeep.get(r.sym);
    if (!k || k.html !== r.html) {
      const t = document.createElement("template"); t.innerHTML = r.html.trim();
      const el = t.content.firstElementChild; if (!el) return;
      el.dataset.xsym = r.sym; k = { html: r.html, el }; xRowKeep.set(r.sym, k); out.made++;
    } else out.kept++;
    want.push(k.el);
  });
  [...box.children].forEach(c => { if (!c.dataset || !c.dataset.xsym || want.indexOf(c) < 0) c.remove(); });   // 빈 결과 안내 줄·이번에 빠진 줄
  want.forEach((el, i) => { if (box.children[i] !== el) box.insertBefore(el, box.children[i] || null); });
  if (xRowKeep.size > 400) xRowKeep.forEach((k, sym) => { if (!k.el.isConnected) xRowKeep.delete(sym); });   // 너무 쌓이면 화면에 없는 줄은 잊는다
  return out;
}
// 글자가 같으면 다시 쓰지 않는다(쓰면 화면 전체 점검이 다시 돈다)
function xSetText(el, text) { if (el && el.textContent !== text) el.textContent = text; }
function xHide(el, v) { if (el && el.hidden !== !!v) el.hidden = !!v; }
// 테마 거르기: 이미 거른 목록(list)에서 industry 가 테마의 산업 목록(industries)에 든 종목만 남긴다. 순서는 그대로.
// industries 가 비었거나 배열이 아니면 아무것도 거르지 않는다(원래 목록). ETF 는 industry 가 없어 빠진다 — 테마 카드의 종목 수와 같은 기준.
function exploreThemeFilter(list, industries) {
  if (!Array.isArray(industries) || !industries.length) return list.slice();
  const set = new Set(industries.filter(k => typeof k === "string" && k));
  return list.filter(x => !!x && typeof x.industry === "string" && set.has(x.industry));
}
// ── 등락 흐름으로 거르기 (2026-12-23 18시 개발 작업) ──
// 저장된 하루(chg)·5거래일(r5)·21거래일(r21) 등락률의 방향(+/−)만 본다. 새 계산·예측·신호가 아니라 지난 움직임을 묶은 것이다.
// 세 값 가운데 하나라도 없거나 확인 중(check)인 종목은 어느 묶음에도 넣지 않는다. 정확히 0%는 오름도 내림도 아니다.
const EXPLORE_FLOWS = [
  { id: "all", label: "전체", why: "" },
  { id: "up3", label: "모두 오름", why: "하루 · 5거래일 · 21거래일 등락률이 모두 + 인 종목", ok: r => r.chg > 0 && r.r5 > 0 && r.r21 > 0 },
  { id: "dn3", label: "모두 내림", why: "하루 · 5거래일 · 21거래일 등락률이 모두 − 인 종목", ok: r => r.chg < 0 && r.r5 < 0 && r.r21 < 0 },
  { id: "dnup", label: "21일 내림 · 5일 오름", why: "21거래일로는 내렸지만 최근 5거래일은 오른 종목(하루 등락은 보지 않음)", ok: r => r.r21 < 0 && r.r5 > 0 },
  { id: "updn", label: "21일 오름 · 5일 내림", why: "21거래일로는 올랐지만 최근 5거래일은 내린 종목(하루 등락은 보지 않음)", ok: r => r.r21 > 0 && r.r5 < 0 }
];
function exploreFlowOk(r, id) {
  if (!id || id === "all") return true;
  const f = EXPLORE_FLOWS.find(v => v.id === id); if (!f || !f.ok) return true;
  return !!r && !r.check && [r.chg, r.r5, r.r21].every(v => typeof v === "number" && isFinite(v)) && f.ok(r);
}
// 이미 거른 목록에서 흐름별 종목 수 {all, up3, dn3, dnup, updn, miss}. miss = 값이 모자라 견줄 수 없는 종목 수
function exploreFlowCounts(list, items) {
  const out = { miss: 0 }; EXPLORE_FLOWS.forEach(f => { out[f.id] = 0; });
  list.forEach(x => { const r = items && items[x.sym]; out.all++;
    if (!r || r.check || ![r.chg, r.r5, r.r21].every(v => typeof v === "number" && isFinite(v))) { out.miss++; return; }
    EXPLORE_FLOWS.forEach(f => { if (f.ok && f.ok(r)) out[f.id]++; }); });
  return out;
}
// 섹터별 종목 수: [{id, n}] — 종목 많은 순, 분류 미확인("none")은 맨 끝
function sectorCounts(items) {
  const m = {}; items.forEach(x => { const k = x.sector || "none"; m[k] = (m[k] || 0) + 1; });
  return Object.keys(m).map(id => ({ id, n: m[id] })).sort((a, b) => (a.id === "none") - (b.id === "none") || b.n - a.n || (a.id < b.id ? -1 : 1));
}
// 한 섹터 안의 산업별 종목 수: [{id, n}] — 종목 많은 순
function industryCounts(items, sector) {
  const m = {}; items.forEach(x => { if (x.sector === sector && x.industry) m[x.industry] = (m[x.industry] || 0) + 1; });
  return Object.keys(m).map(id => ({ id, n: m[id] })).sort((a, b) => b.n - a.n || (a.id < b.id ? -1 : 1));
}
// 기준일 글자: 종목마다 기준일이 다르면 "2026-12-10 ~ 12-11 (종목마다 다름)"
function asOfText(u) {
  const a = u.as_of_from || u.as_of, b = u.as_of_to || u.as_of;
  if (!a) return "미확인";
  return a === b || !b ? a : a + " ~ " + (b.slice(0, 5) === a.slice(0, 5) ? b.slice(5) : b) + " (종목마다 다름)";
}
// 지수별 종목 수: {sp500: 503, ndx: 101}
function indexCounts(items) {
  const m = {}; items.forEach(x => (x.idx || []).forEach(k => { m[k] = (m[k] || 0) + 1; }));
  return m;
}
// 시세 요약 파일이 쓸 만한지 확인하고 정리한다: 형식이 틀리거나 숫자가 아닌 값은 그 칸만 버린다(짐작해 채우지 않는다).
function cleanSnapshot(s) {
  if (!s || typeof s !== "object" || !s.items || typeof s.items !== "object" || !/^\d{4}-\d\d-\d\d$/.test(String(s.as_of || ""))) return null;
  const items = {};
  Object.keys(s.items).forEach(sym => {
    const r = s.items[sym]; if (!r || !isFinite(r.c) || r.c <= 0) return;
    const o = {};
    ["c", "pc", "chg", "v", "dv_m", "v20", "vr", "r5", "r21"].forEach(k => { if (r[k] != null && isFinite(r[k])) o[k] = +r[k]; });
    if (r.check) o.check = true;
    if (typeof r.r21_from === "string") o.r21_from = r.r21_from;
    items[sym] = o;
  });
  return Object.assign({}, s, { items, n: Object.keys(items).length });
}
// 목록에는 없지만 섹터·산업을 확인해 둔 내 종목(universe.json 의 own). 없으면 null. 목록·종목 수·섹터 값에는 넣지 않는다
const clsOwnOf = (u, sym) => (u && Array.isArray(u.own) && u.own.find(v => v && v.sym === sym && v.sector)) || null;
if (typeof module !== "undefined") module.exports = { ETF_CATS, etfCat, etfCatText, etfCatCounts, etfCatName, capText, exploreFilter, exploreThemeFilter, sectorCounts, industryCounts, asOfText, indexCounts, CAP_BANDS, isEtf, stocksOf,
  PRICE_BANDS, DV_MINS, VR_MINS, MOVE_MINS, SNAP_SORTS, snapPass, snapCompare, snapPct, snapDv, snapVol, cleanSnapshot, clsOwnOf, exploreHay, EXPLORE_FLOWS, exploreFlowOk, exploreFlowCounts };

// 종목의 섹터·산업을 글로: "정보기술 · Semiconductors". 목록에 없거나 분류가 없으면 빈 글자.
const sectorName = code => (X.data && X.data.sectors && X.data.sectors[code]) || "";
function sectorText(sym, withIndustry) {
  if (!X.data) return "";
  const x = X.data.items.find(v => v.sym === sym) || clsOwnOf(X.data, sym); if (!x || !x.sector) return "";
  return sectorName(x.sector) + (withIndustry && x.industry ? " · " + x.industry : "");
}

// 시세 요약(data/market_snapshot.json)을 한 번 읽는다. 없거나 읽지 못하면 시세 조건·정렬만 숨기고 목록은 그대로 쓴다.
async function loadSnapshot() {
  if (X.snapState !== "idle") return;
  X.snapState = "loading";
  try {
    const res = await fetch("data/market_snapshot.json"); if (!res.ok) throw new Error("no file");
    X.snap = cleanSnapshot(await res.json()); X.snapState = X.snap && X.snap.n ? "ok" : "failed";
  } catch (e) { X.snapState = "failed"; X.snap = null; }
  fillSnapPick(); paintExplore();
  if (typeof paintStatus === "function") try { paintStatus(); } catch (e) {}
}
// 데이터 상태 패널(status.js)의 "다른 자료" 줄
function snapStatusText() {
  if (X.snapState === "ok") return "종목 " + X.snap.n + "개 · " + X.snap.as_of + " 종가 기준 · 계산 " + (X.snap.collected_at_kst || "–") + " (한국시간) · 출처 " + (X.snap.source || "–");
  if (X.snapState === "failed") return "시세 요약 파일을 읽지 못했습니다";
  return X.snapState === "loading" ? "읽는 중…" : "시장 탐색 탭을 열면 읽습니다";
}
// 기준일이 최신 확정 거래일보다 며칠 늦은지 (status.js 가 있을 때만)
function snapLag() {
  try { return X.snap && typeof marketNow === "function" && typeof tradingDaysBetween === "function" ? tradingDaysBetween(X.snap.as_of, marketNow().target) : null; } catch (e) { return null; }
}
// 주가·거래대금·거래량 배수 고르기 상자를 섹터 고르기 칸 안에 만들고, 시세 요약 정렬을 정렬 상자에 더한다 (index.html 은 그대로)
function fillSnapPick() {
  const box = document.querySelector("#xListView .xsec"); if (!box) return;
  const ok = X.snapState === "ok";
  const opt = (v, t) => `<option value="${esc(v)}">${esc(t)}</option>`;
  [["xPrice", "주가 (" + (ok ? X.snap.as_of.slice(5).replace("-", "/") + " 종가" : "시세 요약 없음") + ")", PRICE_BANDS, "price"],
   ["xDv", "그날 거래대금", DV_MINS, "dv"], ["xVr", "거래량 변화 (직전 20거래일 평균 대비)", VR_MINS, "vr"],
   ["xAmv", "움직임 크기 (전일 대비 · 5 · 21거래일, 오름 · 내림 모두)", MOVE_MINS, "amv"]].forEach(([id, label, list, key]) => {
    let sel = $(id);
    if (!sel) {
      const lab = document.createElement("label"); lab.htmlFor = id; lab.id = id + "Wrap";
      lab.appendChild(document.createTextNode(label + " "));
      sel = document.createElement("select"); sel.id = id; lab.appendChild(sel); box.appendChild(lab);
      sel.addEventListener("change", e => { X[key] = e.target.value; X.shown = EXPLORE_PAGE; X.msg = ""; paintExplore(); });
    } else sel.parentNode.firstChild.textContent = label + " ";
    sel.innerHTML = list.map(b => opt(b.id, b.label)).join(""); sel.value = X[key];
    sel.parentNode.hidden = !ok;
  });
  const sort = $("xSort");
  if (sort) {
    sort.querySelectorAll("option[data-snap]").forEach(o => o.remove());
    if (ok) SNAP_SORTS.forEach(v => { const o = document.createElement("option"); o.value = v.id; o.textContent = v.label; o.dataset.snap = "1"; sort.appendChild(o); });
    if (!ok && SNAP_SORTS.some(v => v.id === X.sort)) X.sort = "cap-desc";
    sort.value = X.sort;
  }
}
const snapArg = () => (X.snapState === "ok" ? { items: X.snap.items, price: X.price, dv: X.dv, vr: X.vr, amv: X.amv } : null);

async function loadUniverse() {
  if (X.data || X.loading) return;
  X.loading = true; X.failed = false; paintExplore();
  loadSnapshot();   // 기다리지 않는다 — 다 읽히면 다시 그린다
  try {
    const res = await fetch("data/universe.json"); if (!res.ok) throw new Error("no file");
    const u = await res.json(); if (!u || !Array.isArray(u.items)) throw new Error("bad file");
    u.items = u.items.filter(x => x && typeof x.sym === "string" && x.sym);
    X.data = u; fillSectorPick();
  } catch (e) { X.failed = true; }
  X.loading = false; paintExplore();
  if (currentTab === "watch") renderWatch();   // 관심종목 탭의 섹터 표시를 채운다
}
// 섹터 고르기 상자와, 섹터를 골랐을 때만 보이는 산업 고르기 상자를 채운다
function fillSectorPick() {
  const u = X.data; if (!u) return;
  const opt = (v, t) => `<option value="${esc(v)}">${esc(t)}</option>`;
  const stocks = stocksOf(u.items), nEtf = u.items.length - stocks.length;   // 섹터 분류는 주식에만 있다
  $("xSector").innerHTML = opt("all", "전체 섹터 (주식 " + stocks.length + ")")
    + sectorCounts(stocks).map(c => opt(c.id, (c.id === "none" ? "분류 미확인" : sectorName(c.id) || c.id) + " (" + c.n + ")")).join("");
  $("xSector").value = X.sector;
  const inds = X.sector === "all" || X.sector === "none" ? [] : industryCounts(u.items, X.sector);
  $("xIndWrap").hidden = !inds.length;
  $("xInd").innerHTML = opt("all", "전체 산업") + inds.map(c => opt(c.id, c.id + " (" + c.n + ")")).join("");
  $("xInd").value = X.ind;
  const ic = indexCounts(u.items), inames = u.indexes || {};
  $("xIdxWrap").hidden = Object.keys(ic).length < 2 && !nEtf;
  if (nEtf && $("xIdxWrap").firstChild && $("xIdxWrap").firstChild.nodeType === 3) $("xIdxWrap").firstChild.textContent = "종류 · 속한 지수 ";
  $("xIdx").innerHTML = opt("all", "전체 (" + u.items.length + ")")
    + (nEtf ? opt("stock", "주식만 (" + stocks.length + ")") + opt("etf", "ETF 만 (" + nEtf + ")") + etfCatCounts(u.items).map(c => opt("etf:" + c.id, "ETF · " + c.label + " (" + c.n + ")")).join("") : "") + Object.keys(inames).filter(k => ic[k]).map(k => opt(k, inames[k] + " (" + ic[k] + ")")).join("");
  $("xIdx").value = X.idx;
}
// 종목이 속한 지수 이름: "S&P 500 · 나스닥 100"
function indexText(x) {
  const names = (X.data && X.data.indexes) || {};
  return (x.idx || []).map(k => names[k] || k).join(" · ");
}
// 목록 보기 / 섹터 비교 보기 전환
function exploreMode(mode) {
  X.mode = mode === "sector" ? "sector" : mode === "company" ? "company" : "list";   // "company" = 기업 정보 화면(company.js)
  document.querySelectorAll("#xMode button").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.mode === X.mode)));
  $("xListView").hidden = X.mode !== "list"; $("xSecView").hidden = X.mode !== "sector"; $("xCoView").hidden = X.mode !== "company";
  $("xScope").hidden = X.mode === "company"; $("xMode").hidden = X.mode === "company" || !X.data;
  if (X.mode === "sector") paintSectors(); else paintExplore();
}
// 섹터 비교에서 섹터·산업을 누르면 그 조건으로 종목 목록을 보여 준다
function exploreShow(sector, ind) {
  X.theme = null; X.q = ""; $("xQuery").value = ""; X.band = "all"; X.idx = "all"; X.sector = sector; X.ind = ind || "all"; X.price = "all"; X.dv = "all"; X.vr = "all"; X.amv = "all"; X.flow = "all"; X.shown = EXPLORE_PAGE; X.msg = "";
  fillSectorPick(); fillSnapPick(); exploreMode("list");
  $("xMode").scrollIntoView({ block: "start" });
}
// 테마 카드(sectors.js)의 "이 테마 종목 목록에서 보기": 다른 조건을 모두 지우고 그 테마의 산업들로 거른 종목 목록을 연다
function exploreShowTheme(theme) {
  if (!theme || !Array.isArray(theme.industries) || !theme.industries.length) return;
  exploreShow("all", "all");
  X.theme = { id: String(theme.id || ""), name: String(theme.name || ""), industries: theme.industries.slice() };
  X.sort = "cap-desc"; if ($("xSort")) $("xSort").value = X.sort;
  paintExplore();
  $("xMode").scrollIntoView({ block: "start" });
}
// 목록 위 "테마로 거름" 줄 (칸은 처음 그릴 때 #xReset 이 든 줄 바로 앞에 만든다. index.html 은 그대로)
function paintThemeBar(n) {
  let bar = $("xThemeBar");
  if (!bar) {
    const at = $("xsvActs") || $("xReset"); if (!at) return;   // #xsvActs = 지우기 · 저장 단추 줄(xsaved.js)
    bar = document.createElement("div"); bar.id = "xThemeBar"; bar.className = "xtbar"; bar.setAttribute("role", "status");
    bar.innerHTML = `<p class="xtline"><b class="xttag">테마</b><span id="xThemeTxt"></span></p><div class="xacts xtacts">`
      + `<button type="button" class="wbtn" id="xThemeBack">테마 보기로 돌아가기</button><button type="button" class="wbtn" id="xThemeOff">테마 거르기 끄기</button></div>`;
    at.parentNode.insertBefore(bar, at);
    $("xThemeOff").addEventListener("click", () => { X.theme = null; X.shown = EXPLORE_PAGE; X.msg = ""; paintExplore(); });
    $("xThemeBack").addEventListener("click", () => { if (typeof THEME !== "undefined") THEME.view = "theme"; exploreMode("sector"); $("xMode").scrollIntoView({ block: "start" }); });
  }
  if (typeof xHide === "function") xHide(bar, !X.theme); else bar.hidden = !X.theme;
  if (!X.theme) return;
  xSetText($("xThemeTxt"), X.theme.name + " — 산업 " + X.theme.industries.length + "개(" + X.theme.industries.join(" · ") + ")에 든 주식만 보입니다"
    + (n != null ? " · 이 조건에서 " + n + "개" : "") + ". 테마 묶음은 이 화면이 정한 것이며 공식 분류가 아닙니다. 다른 조건(섹터·시가총액 구간·찾기)과 함께 걸립니다.");
}
// 등락 흐름 단추 줄 (칸은 처음 그릴 때 시가총액 단추 #xBand 바로 다음에 만든다). list = 흐름만 뺀 나머지 조건으로 거른 목록
function paintFlowBar(list) {
  let box = $("xFlowBox"); const ok = X.snapState === "ok";
  if (!box) {
    if (!ok) return;
    box = document.createElement("div"); box.id = "xFlowBox";
    const h = document.createElement("p"); h.id = "xFlowHead"; const row = document.createElement("div"); row.id = "xFlow"; row.className = "picks"; row.setAttribute("role", "group"); row.setAttribute("aria-labelledby", "xFlowHead");
    EXPLORE_FLOWS.forEach(f => { const b = document.createElement("button"); b.type = "button"; b.className = "pick"; b.dataset.flow = f.id; row.appendChild(b); });
    const w = document.createElement("p"); w.id = "xFlowWhy"; w.setAttribute("role", "status");
    box.append(h, row, w); $("xBand").after(box);
    row.addEventListener("click", e => { const b = e.target.closest("button[data-flow]"); if (!b) return; X.flow = b.dataset.flow; X.shown = EXPLORE_PAGE; X.msg = ""; paintExplore(); });
  }
  xHide(box, !ok); if (!ok) return;
  const n = exploreFlowCounts(list, X.snap.items), cur = EXPLORE_FLOWS.find(f => f.id === X.flow) || EXPLORE_FLOWS[0];
  xSetText($("xFlowHead"), "등락 흐름 · " + X.snap.as_of.slice(5).replace("-", "/") + " 종가 기준");
  $("xFlow").querySelectorAll("button").forEach(b => { const f = EXPLORE_FLOWS.find(v => v.id === b.dataset.flow); xSetText(b, f.label + " " + n[f.id]); b.setAttribute("aria-pressed", String(f.id === cur.id)); });
  xHide($("xFlowWhy"), cur.id === "all");
  xSetText($("xFlowWhy"), cur.id === "all" ? "" : cur.why + "입니다. 지난 등락을 방향으로 묶은 것일 뿐 앞으로의 방향을 뜻하지 않습니다." + (n.miss ? " 값이 모자라 견주지 못한 종목 " + n.miss + "개는 뺐습니다." : ""));
}
// 종목 줄의 시세 한 줄을 " · " 자리에서 토막(이름 + 값)으로 나눠 토막마다 span.xqs 로 감싼다(2026-12-26 18:50 개발 작업, 로드맵 J).
// 휴대폰에서 "전일 대비 / +0.66%", "21거래일 / −6.59%" 처럼 값만 다음 줄로 떨어지던 것을 막는다. 줄은 토막 사이 " · " 의 "·" 뒤에서만 바뀐다.
// 글자(textContent)는 하나도 바뀌지 않는다(나눈 토막과 " · " 를 이어 붙이면 원래 글). 값 글 안에 " · " 를 넣지 말 것.
function xQuoteSegs(text) {
  return String(text == null ? "" : text).split(" · ");
}
(function () {   // 토막 안에서는 줄을 바꾸지 않는다(토막은 20자 안팎이라 360px 에서도 한 줄에 든다)
  if (typeof document === "undefined" || !document.head) return;
  const st = document.createElement("style"); st.id = "xqsCss";
  // 시세 줄(.xquote)은 2026-12-28 20:10 개발 작업부터 이름 칸(.wname) 밖, .xhead 격자의 둘째 줄 전체 폭(오른쪽 시가총액 칸 밑까지)에 놓는다.
  // 390px 에서 이름 칸 폭(236px)에 갇혀 한 줄에 한 토막씩 4~5줄로 끊기던 것을 줄인다. 글자·색·크기는 예전 .wname small.xcls 와 같게.
  st.textContent = "#xList .wname small.xcls .xqs,#xList .xquote .xqs{white-space:nowrap}"
    + "#xList .xhead>.xquote{grid-column:1/-1;display:block;margin-top:-4px;font-size:11.5px;color:var(--muted);white-space:normal;overflow:visible;overflow-wrap:anywhere;min-width:0}";
  document.head.appendChild(st);
})();
function xQuoteHtml(text) {
  const segs = xQuoteSegs(text);
  // " ·" 는 앞 토막 span 안에 넣는다 — 줄 맨 앞에 "·" 가 홀로 오지 않게(줄은 "·" 뒤 띄어쓰기에서만 바뀜)
  return segs.map((t, i) => `<span class="xqs">${esc(t)}${i < segs.length - 1 ? " ·" : ""}</span>`).join(" ");
}
// 시장 탐색 맨 위 상태 글(#xState)과 설명 글(#xScope · 휴대폰 접힌 화면의 #xfdScope)에서 값이 앞 낱말과 떨어져 홀로 다음 줄로 가지 않게 묶는다(2026-12-26 19:31 개발 작업, 로드맵 J).
// 예: "요약 / 618개(2026-12-17 종가" → "요약 618개(2026-12-17" 한 덩어리, "기준일 / 2026-12-10" → "기준일 2026-12-10". 글자(textContent)는 하나도 바뀌지 않는다.
// 묶는 것: 짧은 낱말(한글 · 영문 1~6자) + 띄어쓰기 + 값(+ − $ 숫자로 시작해 띄어쓰기 전까지 20자 이하, 뒤에 " HH:MM" · " UTC" 가 붙으면 함께).
const X_GLUE = /(^|[\s(·])([가-힣A-Za-z]{1,6} [+−\-$]?\d[^\s]{0,19}(?: \d{1,2}:\d{2})?(?: UTC)?)/g;
function xGlueSplit(text) {   // 글을 [{t, glue}] 토막으로 나눈다. 이어 붙이면 원래 글.
  const s = String(text == null ? "" : text), out = []; let last = 0, m;
  X_GLUE.lastIndex = 0;
  while ((m = X_GLUE.exec(s))) {
    const at = m.index + m[1].length;
    if (at > last) out.push({ t: s.slice(last, at), glue: false });
    out.push({ t: m[2], glue: true }); last = at + m[2].length;
  }
  if (last < s.length) out.push({ t: s.slice(last), glue: false });
  return out;
}
function xGlue(el) {   // el 바로 아래 글 마디만 감싼다(안쪽 요소는 건드리지 않음). 감쌀 것이 없으면 아무것도 바꾸지 않는다.
  if (!el || typeof document === "undefined") return;
  Array.from(el.childNodes).forEach(n => {
    if (n.nodeType !== 3) return;
    const parts = xGlueSplit(n.data); if (!parts.some(q => q.glue)) return;
    const f = document.createDocumentFragment();
    parts.forEach(q => { if (!q.glue) { f.appendChild(document.createTextNode(q.t)); return; } const sp = document.createElement("span"); sp.className = "xnb"; sp.textContent = q.t; f.appendChild(sp); });
    el.replaceChild(f, n);
  });
}
(function () {   // 어느 파일이 글을 다시 써도(textContent) 다시 묶는다 — 묶은 뒤에는 바로 아래 글 마디에 묶을 것이 남지 않아 되풀이되지 않는다
  if (typeof document === "undefined" || !document.head || typeof MutationObserver !== "function") return;
  const st = document.createElement("style"); st.id = "xnbCss";
  st.textContent = "#xState .xnb,#xScope .xnb,#xfdScope .xnb{white-space:nowrap}";
  document.head.appendChild(st);
  const seen = new WeakSet(), mo = new MutationObserver(recs => recs.forEach(r => xGlue(r.target)));
  const hook = () => ["xState", "xScope", "xfdScope"].forEach(id => { const el = document.getElementById(id); if (el && !seen.has(el)) { seen.add(el); xGlue(el); mo.observe(el, { childList: true }); } });
  hook();   // #xfdScope 는 뒤에 읽는 xfold.js 가 만든다 — 모든 파일을 읽은 뒤 한 번 더
  document.addEventListener("DOMContentLoaded", hook); window.addEventListener("load", hook);
})();
// ── 같은 지수 ETF 표시 (2026-12-26 23:31 개발 작업) ──
// 펀드 정식 이름의 낱말로 같은 지수(또는 금 · 비트코인 현물)를 따르는 ETF 를 묶는다 — 규칙은 etfkind.js 의 ekIdxKey(EKD_RULES) 그대로.
// "ETF 종류별" 보기의 "같은 지수 ETF 한 번만 세기"와 같은 묶음이 되도록 같은 종류(etfCat id) 안에서만 묶는다. 2개 이상일 때만.
// 결과: { sym: {key, label, peers: [sym…](운용자산 큰 순, 자기 자신 빼고), n} }. ekIdxKey 가 없으면 빈 묶음(지어내지 않음).
const X_SAME = { src: null, map: null };
function xSameIdx(items, keyFn) {
  const kf = keyFn || (typeof ekIdxKey === "function" ? ekIdxKey : null);
  if (!kf || !Array.isArray(items)) return {};
  if (!keyFn && X_SAME.src === items && X_SAME.map) return X_SAME.map;
  const by = {}, map = {};
  items.forEach(x => {
    if (!isEtf(x)) return;
    const k = kf(x); if (!k) return;
    const c = etfCat(x), id = (c ? c.id : "none") + "|" + k.key;
    (by[id] = by[id] || { key: k.key, label: k.label, xs: [] }).xs.push(x);
  });
  Object.keys(by).forEach(id => {
    const g = by[id]; if (g.xs.length < 2) return;
    g.xs.sort((a, b) => (b.cap_b == null ? -1 : b.cap_b) - (a.cap_b == null ? -1 : a.cap_b) || (a.sym < b.sym ? -1 : 1));
    g.xs.forEach(x => { map[x.sym] = { key: g.key, label: g.label, peers: g.xs.filter(y => y !== x).map(y => y.sym), n: g.xs.length }; });
  });
  if (!keyFn) { X_SAME.src = items; X_SAME.map = map; }
  return map;
}
function xSameText(m) {   // 내보내기 · 시험용 글(화면은 xSameHtml)
  return m && m.peers && m.peers.length ? "같은 지수(" + m.label + ") ETF: " + m.peers.join(" · ") + " — 펀드 이름 기준 · 실제 추종 지수와 다를 수 있음" : "";
}
function xSameHtml(m) {
  if (!m || !m.peers || !m.peers.length) return "";
  // 2026-12-27 05:50 개발 작업(로드맵 J): 티커 단추가 24px 높이로 작고 " · " 사이에서 줄이 갈라져 누르기 어려웠다 → 단추만 따로 한 줄(xsamer, 넘치면 다음 줄)로 모으고 높이 36px 이상.
  return `<small class="xcls xsame">같은 지수(${esc(m.label)}) 다른 ETF ${m.peers.length}개<span class="xsamer" role="group" aria-label="같은 지수 ETF 종목 정보 열기">${m.peers.map(p => `<button type="button" class="xsameb" data-xco="${esc(p)}" title="${esc(p)} 종목 정보">${esc(p)}</button>`).join("")}</span><span class="xsamen">펀드 이름 기준 · 실제 추종 지수와 다를 수 있음</span></small>`;
}
if (typeof module !== "undefined") Object.assign(module.exports, { xSameIdx, xSameText });
// ── ETF 줄 총보수 (2026-12-27 02:31 개발 작업, 02:10 메모의 다음 후보 "시장 탐색 종목 목록 ETF 줄에 총보수") ──
// 값은 etfkind.js 의 EKF(ekfLoad — data/etf_fees.json + data/etf/<티커>.json 의 expense_ratio, 확인된 출처만)를 그대로 쓴다.
// 확인된 값이 있는 ETF 줄에만 한 줄을 붙인다(값이 없으면 아무것도 붙이지 않음 — 지어내지 않음). 1만 달러당 1년 비용 = 10000 × 총보수% ÷ 100.
const X_FEE = { wait: false };
function xFeeOf(sym, m) {   // → {er, cost} | null. m 을 주면 그것으로(시험용), 아니면 EKF.m(다 읽었을 때만)
  const src = m || (typeof EKF !== "undefined" && EKF && EKF.state === "ok" ? EKF.m : null);
  const v = src && src[sym]; if (!v || typeof v.er !== "number" || !isFinite(v.er) || v.er < 0) return null;
  return { er: v.er, cost: Math.round(v.er * 100 * 100) / 100 };   // 10000 × er ÷ 100, 센트까지
}
function xFeeText(f) {
  if (!f) return "";
  const pct = (Math.round(f.er * 100) / 100).toFixed(2) + "%";
  const cost = f.cost >= 10 || Number.isInteger(f.cost) ? String(Math.round(f.cost)) : f.cost.toFixed(1);
  return "총보수(1년) " + pct + " · 1만 달러를 1년 들고 있으면 약 " + cost + "달러 · 등락률에 이미 들어 있음";
}
function xFeeHtml(sym) {
  const t = xFeeText(xFeeOf(sym)); if (!t) return "";
  return `<small class="xcls xfee" title="출처: Bigdata.com ETF 요약(원자료 FMP) · 운용사 공식 공시와 대조 전 · 기준일 출처에 없음">${esc(t)}</small>`;
}
// 목록에 ETF 가 보일 때 한 번만 총보수 파일을 읽게 하고, 다 읽으면 목록을 다시 그린다(바뀐 줄만 새로 만듦 — xPaintRows).
function xFeeEnsure() {
  if (X_FEE.wait || typeof EKF === "undefined" || typeof ekfLoad !== "function") return;
  if (EKF.state !== "idle" && EKF.state !== "loading") return;
  X_FEE.wait = true;
  (async () => {
    try { if (EKF.state === "idle") await ekfLoad(); let n = 0; while (EKF.state === "loading" && n++ < 100) await new Promise(r => setTimeout(r, 200)); } catch (e) { /* 총보수 줄만 빠짐 */ }
    X_FEE.wait = false; if (EKF.state === "ok") paintExplore();
  })();
}
if (typeof module !== "undefined") Object.assign(module.exports, { xFeeOf, xFeeText });
// ── 정렬 "총보수 낮은 순" (2026-12-27 02:50 개발 작업, 02:31 메모의 다음 후보) ──
// 총보수가 확인된 ETF(EKF — 위 xFeeOf 와 같은 값)를 낮은 순으로 먼저, 나머지(주식 · 총보수 미수집 ETF)는 뒤에 시가총액(운용자산) 큰 순.
// 같은 총보수끼리도 시가총액(운용자산) 큰 순 → 티커 순. 숫자 순서일 뿐 추천 순위가 아니다. 값을 새로 모으지 않는다.
const X_FEE_SORTS = [{ id: "fee-asc", label: "총보수 낮은 순 (ETF)" }];
function xFeeCompare(sort, m) {   // sort 가 "fee-asc" 가 아니면 null. m 을 주면 그것으로(시험용)
  if (sort !== "fee-asc") return null;
  const er = x => { const f = isEtf(x) ? xFeeOf(x.sym, m) : null; return f ? f.er : null; };
  return (a, b) => { const p = er(a), q = er(b); if (p == null || q == null) return (p == null) - (q == null); return p - q; };
}
// 찾은 종목 수 옆 안내 한 줄. state: EKF.state, list: 거른 목록
function xFeeSortNote(list, state, m) {
  if (state === "failed") return "총보수 파일을 읽지 못해 시가총액 큰 순으로 보입니다";
  if (state !== "ok") return "총보수 파일을 읽는 중…";
  const k = list.filter(x => isEtf(x) && xFeeOf(x.sym, m)).length, rest = list.length - k;
  if (!k) return "이 조건 안에는 총보수가 확인된 ETF 가 없어 시가총액 큰 순으로 보입니다";
  return "총보수가 확인된 ETF " + k + "개가 낮은 순으로 먼저" + (rest ? " · 나머지 " + rest + "개(주식 · 총보수 미수집 ETF)는 시가총액 큰 순으로 뒤" : "") + " · 총보수는 등락률에 이미 들어 있음 · 추천 순위 아님";
}
if (typeof module !== "undefined") Object.assign(module.exports, { X_FEE_SORTS, xFeeCompare, xFeeSortNote });
function exploreRow(x, inWatch) {
  const has = !!books[x.sym], listed = inWatch.has(x.sym), s = esc(x.sym);
  const kind = x.type === "etf" ? "<em>ETF</em>" : "";
  const etf = isEtf(x);
  const cls = etf ? "상장지수펀드 · " + esc(etfCatText(x)) + " (펀드 이름 기준)" : x.sector ? esc(sectorName(x.sector) || x.sector) + (x.industry ? " · " + esc(x.industry) : "") : "분류 미확인";
  const idx = indexText(x), day = x.asof ? " · " + x.asof.slice(5).replace("-", "/") : etf ? " · 기준일 미표시" : "";
  const act = listed ? `<span class="xin">관심종목에 있음</span>`
    : `<button type="button" class="wbtn" data-xadd="${s}"${canEdit() && !W.busy ? "" : " disabled"}>관심종목에 추가</button>`;
  const open = has ? `<button type="button" class="wbtn" data-xopen="${s}">차트 열기</button>` : "";
  const r = X.snapState === "ok" ? X.snap.items[x.sym] : null;
  const quote = r ? X.snap.as_of.slice(5).replace("-", "/") + " 종가 $" + r.c.toFixed(2) + " · 전일 대비 " + snapPct(r.chg)
      + (r.r5 != null ? " · 5거래일 " + snapPct(r.r5) : "") + (r.r21 != null ? " · 21거래일 " + snapPct(r.r21) : "") + " · 거래대금 " + snapDv(r.dv_m)
      + (r.vr != null ? " · 거래량 평균의 " + r.vr.toFixed(2) + "배" : "") + (r.check ? " · 큰 변동이라 확인 중" : "")
    : X.snapState === "ok" ? "시세 요약 없음" : "";
  return `<li class="xitem"><div class="xhead"><span class="wname"><b>${s}</b>${kind}<small>${esc(x.name || "")}</small><small class="xcls">${cls}</small>${idx ? `<small class="xcls">${esc(idx)}</small>` : ""}${etf && X.data ? xSameHtml(xSameIdx(X.data.items)[x.sym]) : ""}${etf ? xFeeHtml(x.sym) : ""}</span>
    <span class="xcap num"><b>${capText(x.cap_b)}</b><small>${etf ? "운용자산" : "시가총액"}${day}</small></span>${quote ? `<small class="xcls num xquote">${xQuoteHtml(quote)}</small>` : ""}</div>
    <div class="xacts"><button type="button" class="wbtn" data-xco="${s}">${etf ? "종목 정보" : "기업 정보"}</button>${open}${act}</div></li>`;
}
function paintExplore() {
  const box = $("xList"); if (!box) return;
  const st = $("xState"), u = X.data;
  if (X.mode === "company") paintCompany();   // 기업 정보 화면은 목록을 다 읽기 전에도 아는 만큼 먼저 그린다
  if (X.loading) { st.textContent = "종목 목록을 불러오는 중…"; st.className = "xstate"; box.innerHTML = ""; $("xMore").hidden = true; $("xCount").textContent = ""; return; }
  if (X.failed) { st.textContent = "종목 목록 파일을 읽지 못했습니다. 탭을 다시 눌러 주세요."; st.className = "xstate warn"; box.innerHTML = ""; $("xMore").hidden = true; $("xCount").textContent = ""; return; }
  if (!u) return;
  if (!u.items.length) { st.textContent = "수집된 종목 0개 · 아직 보여 줄 목록이 없습니다."; st.className = "xstate warn"; box.innerHTML = ""; $("xMore").hidden = true; return; }
  if (st.className !== "xstate") st.className = "xstate";
  const nEtf = u.items.length - stocksOf(u.items).length;
  const lag = snapLag();
  xSetText(st, "수집된 종목 " + u.items.length + "개 기준" + (nEtf ? "(주식 " + (u.items.length - nEtf) + " · ETF " + nEtf + ", 주식 기준일 " : "(기준일 ") + asOfText(u) + ") · 실시간 아님"
    + (X.snapState === "ok" ? " · 주가·거래량 요약 " + X.snap.n + "개(" + X.snap.as_of + " 종가" + (lag > 0 ? ", 최신 확정 거래일보다 " + lag + "거래일 전" : "") + ")" : ""));
  xSetText($("xScope"), (u.scope || "") + " 시가총액은 출처 페이지 저장본에 적힌 값이며 종목 줄마다 기준일을 적었습니다."
    + (nEtf ? " ETF 는 시가총액 대신 운용자산을 적었고, 아래 시가총액 구간과 정렬에서는 그 운용자산으로 견줍니다." : "")
    + (u.sector_as_of ? " 섹터·산업 분류 기준일은 " + u.sector_as_of + " 입니다." : ""));
  xHide($("xMode"), X.mode === "company");
  if (X.mode === "company") return;
  if (X.mode === "sector") { paintSectors(); return; }
  document.querySelectorAll("#xBand button").forEach(b => { const v = String(b.dataset.band === X.band); if (b.getAttribute("aria-pressed") !== v) b.setAttribute("aria-pressed", v); });
  let list = exploreFilter(u.items, X.q, X.band, X.sort, X.sector, X.ind, u.sectors, X.idx, snapArg());
  if (X.theme) list = exploreThemeFilter(list, X.theme.industries);
  paintFlowBar(list);
  if (X.flow !== "all" && X.snapState === "ok") list = list.filter(x => exploreFlowOk(X.snap.items[x.sym], X.flow));
  paintThemeBar(list.length);
  const inWatch = new Set(watchItems(order, W.docs).map(v => v.sym));
  const feeSort = X.sort === "fee-asc", feeSt = typeof EKF !== "undefined" ? EKF.state : "failed";
  if (feeSort) xFeeEnsure();   // 총보수 정렬을 고르면 ETF 줄이 안 보여도 파일을 읽는다(다 읽으면 다시 그림)
  xSetText($("xCount"), list.length ? "찾은 종목 " + list.length + "개" + (list.length > X.shown ? " · 위에서 " + X.shown + "개 표시" : "") + (feeSort ? " · " + xFeeSortNote(list, feeSt) : "") : "");
  xSetText($("xMsg"), X.msg);
  xHide($("xReset"), !(X.q.trim() || X.band !== "all" || X.sector !== "all" || X.ind !== "all" || X.idx !== "all" || X.price !== "all" || X.dv !== "all" || X.vr !== "all" || X.amv !== "all" || X.flow !== "all" || !!X.theme));
  if (typeof xsvPaint === "function") xsvPaint();   // 저장한 조건(xsaved.js)
  if (typeof xexPaint === "function") xexPaint(list);   // 목록 내보내기(xexport.js)
  if (typeof xstPaint === "function") xstPaint(list);   // 찾은 종목 한눈에(xstat.js)
  if (list.length && list.slice(0, X.shown).some(isEtf)) xFeeEnsure();   // ETF 줄이 보일 때만 총보수 파일을 읽는다
  if (list.length) xPaintRows(box, list.slice(0, X.shown).map(x => ({ sym: x.sym, html: exploreRow(x, inWatch) })));
  else box.innerHTML = `<li class="xitem wempty">${X.idx === "etf" && X.sector !== "all" ? "ETF 는 섹터 분류가 없어 섹터를 고르면 나오지 않습니다. 섹터를 \"전체 섹터\"로 바꿔 주세요. " : ""}조건에 맞는 종목이 수집된 ${u.items.length}개 안에 없습니다. 아직 수집하지 않은 종목일 수 있습니다. 관심종목 탭에서 티커를 직접 넣으면 자동 업데이트가 시세를 찾아봅니다.</li>`;
  xHide($("xMore"), list.length <= X.shown);
  xSetText($("xFoot"), "출처: " + (u.source || "") + ". " + (u.sector_source ? "섹터·산업 출처: " + u.sector_source + ". " + (u.sector_note || "") + " " : "") + (u.as_of_note ? "시가총액 기준 시점: " + u.as_of_note + " " : "") + (u.etf_source ? "ETF 출처: " + u.etf_source + ". " + (u.etf_note || "") + " " : "") + (u.not_covered || "") + (X.snapState === "ok" ? " 주가·거래량 요약 출처: " + (X.snap.source || "") + ". " + (X.snap.as_of_note || "") + " " + (X.snap.note || "") : "")
    + " 목록의 순서는 고른 정렬 기준(시가총액·티커·등락률·거래량 같은 숫자)일 뿐 추천 순위가 아니며, 과거 등락률은 앞으로의 성과를 뜻하지 않습니다.");
}

if (typeof document !== "undefined") {   // 아래는 화면에 연결하는 부분 (node 테스트에서는 건너뜀)
  $("xBand").innerHTML = CAP_BANDS.map(b => `<button type="button" class="pick" data-band="${b.id}" aria-pressed="${b.id === X.band}">${b.label}</button>`).join("");
  let xQueryRaf = 0;   // 빠르게 칠 때는 한 화면 그리기(프레임)에 한 번만 다시 그린다 — 마지막 글자는 늘 반영(로드맵 U)
  $("xQuery").addEventListener("input", e => { X.q = e.target.value; X.shown = EXPLORE_PAGE; X.msg = "";
    if (xQueryRaf) return; const go = () => { xQueryRaf = 0; paintExplore(); };
    xQueryRaf = typeof requestAnimationFrame === "function" ? requestAnimationFrame(go) : setTimeout(go, 16); });
  $("xForm").addEventListener("submit", e => { e.preventDefault(); $("xQuery").blur(); });
  $("xSector").addEventListener("change", e => { X.sector = e.target.value; X.ind = "all"; X.shown = EXPLORE_PAGE; X.msg = ""; fillSectorPick(); paintExplore(); });
  $("xInd").addEventListener("change", e => { X.ind = e.target.value; X.shown = EXPLORE_PAGE; X.msg = ""; paintExplore(); });
  $("xReset").addEventListener("click", () => { X.theme = null; X.q = ""; X.band = "all"; X.sector = "all"; X.ind = "all"; X.idx = "all"; X.price = "all"; X.dv = "all"; X.vr = "all"; X.amv = "all"; X.flow = "all"; X.shown = EXPLORE_PAGE; X.msg = ""; $("xQuery").value = ""; fillSectorPick(); fillSnapPick(); paintExplore(); });
  $("xIdx").addEventListener("change", e => { X.idx = e.target.value; X.shown = EXPLORE_PAGE; X.msg = ""; paintExplore(); });
  $("xMode").addEventListener("click", e => { const b = e.target.closest("button[data-mode]"); if (b && X.data) exploreMode(b.dataset.mode); });
  X_FEE_SORTS.forEach(v => { const o = document.createElement("option"); o.value = v.id; o.textContent = v.label; o.dataset.fee = "1"; $("xSort").appendChild(o); });   // 총보수 정렬(시세 요약이 없어도 씀)
  $("xSort").addEventListener("change", e => { X.sort = e.target.value; X.shown = EXPLORE_PAGE; paintExplore(); });
  $("xBand").addEventListener("click", e => { const b = e.target.closest("button[data-band]"); if (!b) return; X.band = b.dataset.band; X.shown = EXPLORE_PAGE; X.msg = ""; paintExplore(); });
  $("xMore").addEventListener("click", () => { X.shown += EXPLORE_PAGE; paintExplore(); });
  $("xList").addEventListener("click", e => {
    const open = e.target.closest("button[data-xopen]"); if (open) { openChart(open.dataset.xopen); return; }
    const co = e.target.closest("button[data-xco]"); if (co) { X.msg = ""; openCompany(co.dataset.xco); return; }
    const add = e.target.closest("button[data-xadd]"); if (!add) return;
    if (!canEdit()) { X.msg = "관심종목 저장소가 아직 준비되지 않았습니다. 잠시 뒤 다시 눌러 주세요."; paintExplore(); return; }
    const keep = $("watchAdd").value;   // 관심종목 탭에 쓰던 입력은 건드리지 않는다
    Promise.resolve(watchAdd(add.dataset.xadd)).then(() => { $("watchAdd").value = keep; X.msg = W.msg; paintExplore(); });
  });
  { const st = document.createElement("style");   // 테마 거르기 줄
    st.textContent = "#xList>.xitem{content-visibility:auto;contain-intrinsic-size:auto 150px}"   // 화면 밖 종목 줄은 배치 계산을 미룬다(로드맵 U — 휴대폰에서 찾기 빠르게)
      + ".xtbar{background:var(--panel);border:1px solid var(--line);border-left:3px solid var(--ma20);border-radius:14px;padding:10px 14px;display:flex;flex-direction:column;gap:8px}.xtbar[hidden]{display:none}"
      + ".xtline{margin:0;font-size:13px;color:var(--soft);overflow-wrap:anywhere}.xttag{display:inline-block;margin-right:6px;font-size:11px;font-weight:600;color:var(--bg);background:var(--ma20);border-radius:999px;padding:1px 8px}"
      + ".xtbar .xtacts{padding:0;justify-content:flex-start}"
      + ".xitem small.xsame{white-space:normal;overflow:visible;text-overflow:clip;word-break:keep-all;overflow-wrap:anywhere;line-height:1.7}.xsamer{display:flex;flex-wrap:wrap;gap:6px;margin:4px 0 4px}.xsameb{font:inherit;font-weight:600;color:var(--ma20);background:none;border:1px solid var(--line);border-radius:8px;padding:4px 12px;margin:0;min-height:36px;min-width:52px;display:inline-flex;align-items:center;justify-content:center;line-height:1.2;cursor:pointer}.xsamen{display:block;color:var(--muted);font-size:11px;line-height:1.4}.xitem small.xfee{white-space:normal;overflow:visible;text-overflow:clip;word-break:keep-all;overflow-wrap:anywhere;line-height:1.5}"
      + "#xFlowBox{display:flex;flex-direction:column;gap:6px}#xFlowBox[hidden]{display:none}#xFlowBox p{margin:0;font-size:12.5px;color:var(--muted);overflow-wrap:anywhere}#xFlowBox p[hidden]{display:none}";
    document.head.appendChild(st); }
  onShow.explore = () => { if (!X.data) loadUniverse(); else paintExplore(); };
  const showWatch = onShow.watch;   // 관심종목 탭도 섹터를 보여 주므로, 그 탭을 열 때 종목 목록을 읽어 둔다
  onShow.watch = () => { if (!X.data && !X.loading && !X.failed) loadUniverse(); showWatch(); };
}
