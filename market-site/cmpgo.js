// cmpgo.js — 비교 탭 표의 종목 이름을 누르면 차트 탭 맨 위가 아니라 그 표와 짝인 차트 칸으로 간다 (2026-12-28 06:52 개발 작업).
// 06:37 회차가 캔들 표(cmpcdl.js)에서 한 "짝 칸으로 보내기"를 나머지 표 19곳에 한 번에 넣는다. 각 표 파일은 고치지 않는다.
// 방식: 문서 click(capture)에서 아래 표(CGO_MAP)의 종목 단추(button[data-…])를 누른 것을 잡아, 표 자신의 click(openChart → 차트 탭 맨 위)까지 가지 않게 멈추고
//   quickfind.js 의 qfGo("티커>chart:칸 이름")로 보낸다(그 칸이 화면 위에 오고 2초 테두리, 감춘 칸 · 접힌 칸도 이번에만 보임).
// 짝 칸 이름은 모두 quickfind.js QF_LIST 의 차트 탭 이름과 같아야 한다(cgoCheck 로 시험). 짝이 둘인 표(RSI · 밴드 zonecmp)와
//   누를 때 다른 일도 하는 표(바뀔 값 flipcmp — 일봉 · 주봉 맞춤), 짝 칸이 없는 표(재무 · 섞기)는 넣지 않는다 → 예전처럼 차트 탭 맨 위.
// qfGo 가 없거나 그 종목 시세가 아직 없으면 잡지 않는다(표 자신의 openChart 그대로). "← 비교 탭"(tabback.js)은 문서 capture 의 같은 자리에서 그대로 적힌다
//   (stopPropagation 만 쓰고 stopImmediatePropagation 은 쓰지 않음). 새 계산 없음 · 커넥터 부르지 않음. index.html 에서 quickfind.js · tabback.js 다음에 둔다.
// 2026-12-28 08:33: CGO_PRE — 표에서 고른 기간 · 기준을 짝 칸에도 맞추는 표(ADX · MACD). qfGo 바로 앞에서 표 파일이 내놓은 window[이름](sym) 을 부른다
//   (adxcmp.js adcGoPre → adxzone.js adzSetSpan, macdcmp.js mccGoPre → macdx.js mcxSetPick — 표 아래 "차트 탭에서 자세히" 단추와 같은 맞춤). 없거나 실패하면 맞춤만 빠지고 예전처럼 감.
const CGO_MAP = [
  ["adco", "추세가 강했던 날 · 약했던 날 뒤 (ADX)"], ["dpco", "하루 안에서 얼마나 움직였나"], ["dcco", "매달 나눠 샀다면"],
  ["dsco", "등락 분포 — 어디까지가 흔했나"], ["emopen", "실적 발표 때 움직임"], ["gpco", "밤사이 갭 · 갭 메움"],
  ["hlco", "신고가 · 신저가 뒤 움직임"], ["hdco", "들고 있었다면"], ["krco", "원화로 보면"],
  ["mcco", "MACD 가 신호선을 넘은 날 뒤"], ["mvco", "이동평균선과의 거리"], ["mpco", "오늘 움직임, 시장 몫과 종목 몫"],
  ["rkco", "수익과 흔들림을 함께 보면"], ["stco", "연속 오른 날 · 내린 날"], ["vsco", "거래량 많았던 날 뒤 움직임"],
  ["vrco", "요즘 흔들림, 예전과 견주면"], ["wyco", "한 주 단위로 보면"], ["wkco", "요일별 하루 등락"], ["ytco", "올해 들어 · 분기별로 보면"],
  ["dfco", "고점에서 떨어진 뒤"]   // 2026-12-31 07:31 추가(dfpcmp.js 표)
];
// 2026-12-28 08:50: 갭 · 신고가 · 거래량 표도 — gapcmp.js gpcGoPre → gap.js gapSetSpan, hilocmp.js hlcGoPre → hilo.js hilSetLook, volcmp.js vscGoPre → volspike.js vspSetSpan.
// 2026-12-28 09:11: 하루 폭 · 분포 · 연속 · 요일 표도 — daycmp.js dpcGoPre → dayrange.js drgSetSpan, distcmp.js dscGoPre → retdist.js rtdSetPick(기간 · 며칠 뒤),
//   stkcmp.js stcGoPre → streak.js stkSetSpan, wkdcmp.js wkcGoPre → weekday.js wkdSetSpan.
// 2026-12-28 09:31: 적립 · 보유 · 흔들림 · 수익·흔들림 표도 — dcacmp.js dccGoPre → dcaview.js dcaSetSpan, holdcmp.js hdcGoPre → holdview.js hdvSetHold,
//   vrlcmp.js vrcGoPre → volroll.js vrlSetPick(창 · 기간), rkrcmp.js rkcGoPre → riskret.js rkrSetSpan. 표의 다른 고르기(수익·흔들림 표의 견주는 방식 등)는 차트 칸에 없어 맞추지 않음.
// 2026-12-28 09:51: 한 주 · 평균선 표도 — weekcmp.js wycGoPre → weekret.js wkySetSpan(1년), mavcmp.js mvcGoPre → mav.js mavSetPick("선을 넘은 횟수" 보기일 때만 기간 · 선 · 쪽).
// 2026-12-28 10:12: 원화 · 실적 표도 — krwcmp.js krcGoPre → krwview.js krwSetSpan(1 · 3 · 6개월 · 1년), earncmp.js emcGoPre → earnpath.js epaSetPick("앞뒤 흐름" 보기일 때만 거래일 · QQQ 빼기).
//   시장 몫 mpco(표의 날짜 고르기)와 올해 ytco(올해 · 분기마다 보기)는 짝 칸(movesize.js · ytdview.js)에 같은 고르기가 없어 맞추지 않음.
const CGO_PRE = { adco: "adcGoPre", mcco: "mccGoPre", gpco: "gpcGoPre", hlco: "hlcGoPre", vsco: "vscGoPre",
  dpco: "dpcGoPre", dsco: "dscGoPre", stco: "stcGoPre", wkco: "wkcGoPre",
  dcco: "dccGoPre", hdco: "hdcGoPre", vrco: "vrcGoPre", rkco: "rkcGoPre",
  wyco: "wycGoPre", mvco: "mvcGoPre", krco: "krcGoPre", emopen: "emcGoPre",
  dfco: "dfcGoPre" };
// 2026-12-31 07:31: 고점에서 떨어진 뒤 표도 — dfpcmp.js dfcGoPre → dropfrom.js dfpSetCut(−5 · −10 · −15 · −20 · −30%). 범위(관심종목 · 고른 종목)는 차트 칸에 없어 맞추지 않음.
// 누른 단추의 dataset → {sym, card, k} | null (k = 맞은 속성 이름, 2026-12-28 08:33 추가). 앞에서부터 처음 맞는 속성 하나만 본다. 티커 모양(영문 대문자 · 숫자 · . -, 1~10자)이 아니면 null
function cgoPick(ds, map) {
  if (!ds) return null;
  for (const [k, card] of map || CGO_MAP) {
    const v = ds[k]; if (v == null) continue;
    const sym = String(v).trim().toUpperCase();
    return /^[A-Z0-9][A-Z0-9.\-]{0,9}$/.test(sym) ? { sym, card, k } : null;
  }
  return null;
}
// 시험용: 짝 칸 이름이 QF_LIST(차트 탭)에 모두 있는지 · 속성이 겹치지 않는지 → 문제 목록(빈 배열이면 통과)
function cgoCheck(list, map) {
  const names = new Set((list || []).filter(x => x.tab === "chart").map(x => x.name)), seen = new Set(), bad = [];
  (map || CGO_MAP).forEach(([k, card]) => { if (seen.has(k)) bad.push("겹친 속성 " + k); seen.add(k); if (!names.has(card)) bad.push("없는 칸 " + card); });
  return bad;
}
// 2026-12-28 08:33: 짝 칸으로 가기 전에 부를 맞춤 함수 → 함수 | null (p = cgoPick 결과, w = window 같은 것)
function cgoPreFn(p, w, pre) {
  const n = p && (pre || CGO_PRE)[p.k], f = n && w ? w[n] : null;
  return typeof f === "function" ? f : null;
}
if (typeof module !== "undefined") module.exports = { CGO_MAP, CGO_PRE, cgoPick, cgoCheck, cgoPreFn };

if (typeof document !== "undefined") (function () {
  const sel = CGO_MAP.map(([k]) => "button[data-" + k + "]").join(",");
  document.addEventListener("click", e => {
    if (e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    const b = e.target && e.target.closest ? e.target.closest(sel) : null; if (!b) return;
    const view = document.getElementById("view-compare"); if (!view || !view.contains(b)) return;
    const p = cgoPick(b.dataset); if (!p || typeof window.qfGo !== "function") return;
    if (typeof books !== "undefined" && !books[p.sym]) return;   // 시세가 아직 없으면 표 자신의 길(openChart)
    e.stopPropagation(); e.preventDefault();
    const pre = cgoPreFn(p, window); if (pre) { try { pre(p.sym); } catch (x) { /* 기간 · 기준 맞춤만 빠짐 */ } }
    try { window.qfGo(p.sym + ">chart:" + p.card); } catch (x) { openChart(p.sym); }
  }, true);
  // 종목 단추에 읽기 글 한 줄(화면 읽기 · 길게 누르기): 표가 다시 그려질 때마다 붙인다
  const tag = () => { document.querySelectorAll("#view-compare " + sel.split(",").join(":not([data-cgo]),#view-compare ") + ":not([data-cgo])").forEach(b => { const p = cgoPick(b.dataset); if (!p) return; b.dataset.cgo = "1"; if (!b.title) b.title = p.sym + " 차트 탭 “" + p.card + "” 칸에서 보기" + (CGO_PRE[p.k] ? "(표와 같은 기간)" : ""); }); };
  const view = document.getElementById("view-compare");
  if (view && typeof MutationObserver !== "undefined") { let t = 0; new MutationObserver(() => { clearTimeout(t); t = setTimeout(tag, 150); }).observe(view, { childList: true, subtree: true }); tag(); }
})();
