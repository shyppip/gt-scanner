// 미국 증시 차트: data/index.json 이 종목 목록을, data/<종목>.csv 가 일별 시세(date,open,high,low,close,volume)를 담는다.
// 추가 지표 계산(스토캐스틱·ATR·평균 거래량·기간 최고/최저)은 indicators.js 에, 주봉 만들기와 확대·이동 구간 계산은 timeframe.js 에 있다.
// 시세를 새로 넣으려면 CSV 파일만 바꾸면 된다. 주소 끝의 #AVGO 처럼 종목을 바로 열 수 있다.
const $ = id => document.getElementById(id);
const css = k => getComputedStyle(document.documentElement).getPropertyValue(k).trim();
const state = { sym: null, n: 22, ma5: true, ma20: true, vol: true, rsi: true, bb: false, macd: true, stoch: false, atr: false, hl: true, brief: true, hover: -1, tf: "d", off: 0, pan: false };
// state.tf: "d" 일봉 | "w" 주봉. state.n: 한 화면에 보이는 봉 수(0 = 전부). state.off: 최신에서 과거 쪽으로 옮긴 봉 수. state.pan: 끌어서 이동 켬
const SPANS = { d: [{ n: 22, t: "1개월" }, { n: 0, t: "전체" }], w: [{ n: 13, t: "3개월" }, { n: 0, t: "전체" }] }, HOME_N = { d: 22, w: 0 };
const books = {};   // sym -> { name, rows: [{d,o,h,l,c,v}] oldest first, ma5, ma20, rsi, …, w: 같은 모양의 주봉 묶음 }
let order = [], source = "", indexInfo = null;   // indexInfo: data/index.json 전체 (status.js 가 확인 시각·출처 저장본을 읽는다)
const briefBase = {};   // sym -> { price, when, date } 내 브리핑에 적힌 기준가. report.js 가 채운다

const money = v => "$" + v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const signed = v => (v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(2) + "%";
const vol = v => (v >= 1e6 ? (v / 1e6).toFixed(1) + "M" : v >= 1e3 ? (v / 1e3).toFixed(0) + "K" : String(v));
const day = d => d.slice(5).replace("-", "/");

function parse(text) {
  return text.trim().split(/\r?\n/).slice(1).map(line => { const p = line.split(","); return { d: p[0], o: +p[1], h: +p[2], l: +p[3], c: +p[4], v: +p[5] }; })
    .filter(r => r.d && r.c > 0).sort((a, b) => (a.d < b.d ? -1 : 1));
}
function average(rows, n) { return rows.map((r, i) => (i < n - 1 ? null : rows.slice(i - n + 1, i + 1).reduce((s, x) => s + x.c, 0) / n)); }
function rsi14(rows) {   // Wilder
  const out = rows.map(() => null); if (rows.length < 16) return out; let g = 0, l = 0;
  for (let i = 1; i <= 14; i++) { const d = rows[i].c - rows[i - 1].c; d > 0 ? (g += d) : (l -= d); } g /= 14; l /= 14;
  out[14] = l === 0 ? 100 : 100 - 100 / (1 + g / l);
  for (let i = 15; i < rows.length; i++) { const d = rows[i].c - rows[i - 1].c; g = (g * 13 + Math.max(d, 0)) / 14; l = (l * 13 + Math.max(-d, 0)) / 14; out[i] = l === 0 ? 100 : 100 - 100 / (1 + g / l); }
  return out;
}
function bands(rows, n = 20, k = 2) {   // 볼린저 밴드: 20일 평균 ± 2 표준편차
  const up = rows.map(() => null), dn = rows.map(() => null);
  for (let i = n - 1; i < rows.length; i++) { const w = rows.slice(i - n + 1, i + 1).map(r => r.c), m = w.reduce((s, v) => s + v, 0) / n, sd = Math.sqrt(w.reduce((s, v) => s + (v - m) ** 2, 0) / n); up[i] = m + k * sd; dn[i] = m - k * sd; }
  return { up, dn };
}
function ema(values, n) { const out = values.map(() => null), a = 2 / (n + 1); let first = values.findIndex(v => v != null); if (first < 0 || values.length - first < n) return out;
  let e = values.slice(first, first + n).reduce((s, v) => s + v, 0) / n; out[first + n - 1] = e; for (let i = first + n; i < values.length; i++) { e = values[i] * a + e * (1 - a); out[i] = e; } return out; }
function macdOf(rows) {   // MACD 12·26·9
  const c = rows.map(r => r.c), fast = ema(c, 12), slow = ema(c, 26), line = c.map((_, i) => (fast[i] == null || slow[i] == null ? null : fast[i] - slow[i])), sig = ema(line, 9);
  return { line, sig, hist: line.map((v, i) => (v == null || sig[i] == null ? null : v - sig[i])) };
}

// 봉 배열 하나(일봉 또는 주봉)에 대한 지표 묶음
function seriesOf(rows) { return { rows, ma5: average(rows, 5), ma20: average(rows, 20), rsi: rsi14(rows), bb: bands(rows), macd: macdOf(rows), stoch: stochOf(rows), atr: atrOf(rows), vavg: volAvgOf(rows) }; }
const seriesNow = () => { const b = books[state.sym]; return state.tf === "w" ? b.w : b; };   // 지금 차트에 그리는 묶음
const windowNow = () => windowOf(seriesNow().rows.length, state.n, state.off);
// 보이는 구간을 바꾼다: size 개를 최신에서 off 개 과거로 옮겨서
function setWindow(size, off) {
  const total = seriesNow().rows.length, n = clampNum(Math.round(size) || total, Math.min(MIN_BARS, total), total), w = windowOf(total, n, off);
  if ((n >= total ? 0 : n) === state.n && w.off === state.off) return;
  state.n = n >= total ? 0 : n; state.off = w.off; state.hover = -1; renderView();
}
// 일봉·주봉, 기간 버튼, 확대·이동 버튼을 지금 상태에 맞춘다 (더 갈 곳이 없는 버튼은 눌리지 않게)
function syncTools() {
  const total = seriesNow().rows.length, w = windowNow(), unit = state.tf === "w" ? "주" : "일";
  document.querySelectorAll("#tf button").forEach(x => x.setAttribute("aria-pressed", String(x.dataset.tf === state.tf)));
  $("span").innerHTML = SPANS[state.tf].filter(p => !p.n || p.n < total).map(p => `<button type="button" data-n="${p.n}" aria-pressed="${state.off === 0 && state.n === p.n}">${p.t}</button>`).join("");
  document.querySelector('.tog[data-k="ma5"]').lastChild.textContent = "5" + unit + "선"; document.querySelector('.tog[data-k="ma20"]').lastChild.textContent = "20" + unit + "선";
  const able = { older: w.start > 0, newer: w.off > 0, zin: w.size > Math.min(MIN_BARS, total), zout: w.size < total, home: !(state.off === 0 && state.n === (HOME_N[state.tf] && HOME_N[state.tf] < total ? HOME_N[state.tf] : 0)) };
  document.querySelectorAll("#znav button[data-z]").forEach(x => { x.disabled = !able[x.dataset.z]; });
  const rows = seriesNow().rows, first = rows[w.start], last = rows[w.end - 1];
  $("winNote").textContent = "보이는 기간 " + (first.d0 || first.d) + " ~ " + last.d + " · " + (state.tf === "w" ? "주봉 " : "일봉 ") + w.size + "개 (저장된 " + total + "개 중)" + (w.off ? " · 최신보다 " + w.off + "개 이전" : "")
    + ".";
  $("panNote").textContent = state.pan ? "끌어서 이동 켜짐 — 좌우로 끌면 기간 이동, 살짝 누르면 그 봉의 값 · 두 손가락으로 확대·축소" : "차트를 누르거나 끌면 그 봉의 값 · 두 손가락으로 확대·축소";
  $("cv").setAttribute("aria-label", (state.tf === "w" ? "주봉" : "일봉") + " 캔들 차트");
}
// 분할 반영 표시(고정 규칙 3·4절, 2026-12-19 개발 작업): data/index.json 의 splits·last_check 를 읽어
//  그 종목의 저장 일봉이 분할을 반영했는지, 분할이 없음을 확인했는지, 확인하지 못했는지를 한 줄로 만든다. 계산만 하므로 node 로 따로 테스트한다.
//  meta = index.json 의 그 종목 줄, rows = 오래된 날이 앞인 일봉. 돌려주는 값: { kind: "split"|"none"|"unchecked", splits:[{date,ratio,prev,label,adj}], text }
function splitInfoOf(meta, rows) {
  const r2 = x => String(Math.round(x * 100) / 100), lab = q => (q >= 1 ? r2(q) + ":1" : "1:" + r2(1 / q));
  const first = rows && rows.length ? rows[0].d : null, last = rows && rows.length ? rows[rows.length - 1].d : null;
  const chk = meta && meta.last_check, when = chk && chk.at_kst ? chk.at_kst.slice(5).replace("-", "/") : null;
  const by = chk && chk.compared_with ? chk.compared_with : "", checked = !!(chk && chk.split_check === "raw÷split 확인");
  const basis = meta && meta.basis === "split-adjusted, dividends not adjusted" ? "분할 조정 · 배당 미조정" : "가격 기준 기록 없음";
  const sp = ((meta && meta.splits) || []).filter(x => x && x.date && +x.ratio > 0 && first && x.date > first && x.date <= last)
    .sort((a, b) => (a.date < b.date ? -1 : 1)).map(x => {
      const q = +x.ratio, i = rows.findIndex(r => r.d >= x.date);
      return { date: x.date, ratio: q, prev: i > 0 ? rows[i - 1].d : null, label: lab(q),
        adj: q >= 1 ? "가격 ÷" + r2(q) + " · 거래량 ×" + r2(q) : "가격 ×" + r2(1 / q) + " · 거래량 ÷" + r2(1 / q) };
    });
  if (sp.length) return { kind: "split", splits: sp,
    text: sp.map(x => x.date + " " + x.label + (x.ratio >= 1 ? " 분할" : " 병합(역분할)") + " — " + (x.prev ? x.prev + " 까지의" : "그 전") + " 일봉은 " + x.adj + " 로 고친 값").join(" / ")
      + " · " + basis + (when ? " · 분할 대조 " + when + (by ? "(" + by + ")" : "") : "") };
  if (checked && first) return { kind: "none", splits: [], text: (basis === "가격 기준 기록 없음" ? basis : "가격 기준: " + basis) + " · 저장 기간(" + first + " ~ " + last + ")에 분할 없음" + (when ? " — " + when + " 대조" + (by ? "(" + by + ")" : "") : "") };
  return { kind: "unchecked", splits: [], text: "가격 기준: 분할 여부 확인 안 됨 — 저장 기간에 분할이 있었다면 그 전 가격이 섞여 보일 수 있습니다" };
}
async function boot() {
  try {
    const index = await (await fetch("data/index.json")).json(); source = index.source || ""; indexInfo = index;
    await Promise.all(index.tickers.map(async t => { const rows = parse(await (await fetch(t.file)).text()); if (rows.length > 1) books[t.sym] = Object.assign({ name: t.name, type: t.type || "stock", w: seriesOf(weeklyOf(rows)) }, seriesOf(rows)); }));
    order = index.tickers.map(t => t.sym).filter(s => books[s]);
  } catch (e) { $("who").textContent = "시세 파일을 읽지 못했습니다. 페이지를 다시 열어 주세요."; document.dispatchEvent(new Event("books-failed")); return; }
  if (!order.length) { $("who").textContent = "저장된 시세가 없습니다."; document.dispatchEvent(new Event("books-failed")); return; }
  route(); addEventListener("hashchange", route); addEventListener("resize", draw);
  document.dispatchEvent(new Event("books-ready"));   // 비교·관심종목 탭(compare.js, watch.js)이 이 신호를 받고 그린다
}
// 차트 탭 맨 위 종목 줄은 관심종목 탭의 목록(뺀 종목 제외, 내가 정한 순서)을 따른다. 관심종목을 아직 못 읽었으면 기본 순서
let stripPicked = false;
function stripOrder() {
  try { if (typeof watchItems === "function" && typeof W !== "undefined" && (W.store === "local" || W.loaded)) { const l = watchItems(order, W.docs).map(x => x.sym).filter(s => books[s]); if (l.length) return l; } } catch (e) {}
  return order;
}
// 관심종목이 바뀌면 watch.js 가 부른다. 사용자가 종목을 직접 고르지 않았거나 보던 종목을 목록에서 뺐으면 목록의 첫 종목으로 옮긴다
let stripKey = "";
function stripRefresh() {
  if (!order.length || !state.sym) return; const l = stripOrder(), key = l.join(","); let moved = false;
  if ((!stripPicked || !l.includes(state.sym)) && l[0] && state.sym !== l[0]) { state.sym = l[0]; state.off = 0; state.hover = -1; moved = true; if (location.hash.slice(1)) history.replaceState(null, "", location.pathname + location.search); }
  if (moved || key !== stripKey) { stripKey = key; render(); }
}
function route() {
  const want = decodeURIComponent(location.hash.slice(1)).toUpperCase();
  $("notice").textContent = want && !books[want] ? want + " 시세는 아직 이 화면에 없습니다. 저장된 종목만 볼 수 있습니다." : "";
  if (books[want]) stripPicked = true;
  const next = books[want] ? want : state.sym || stripOrder()[0]; if (next !== state.sym) state.off = 0;   // 종목을 바꾸면 최신 구간으로
  state.sym = next; state.hover = -1; render();
}
function render() {
  const b = books[state.sym], rows = b.rows, last = rows[rows.length - 1], prev = rows[rows.length - 2], pct = (last.c / prev.c - 1) * 100;
  $("basis").textContent = day(last.d) + " 종가 기준 · 실시간 아님";
  $("list").innerHTML = stripOrder().map(s => { const r = books[s].rows, a = r[r.length - 1], p = (a.c / r[r.length - 2].c - 1) * 100;
    return `<button type="button" class="chip" data-s="${s}" aria-pressed="${s === state.sym}"><b>${s}</b><span class="num">${money(a.c)}</span><span class="num ${p < 0 ? "down" : "up"}">${signed(p)}</span></button>`; }).join("");
  const strip = $("list"), on = strip.querySelector('[aria-pressed="true"]');   // 고른 종목이 줄 밖에 있으면 가로로만 밀어 보이게 한다
  if (on) { const left = on.offsetLeft - strip.offsetLeft, right = left + on.offsetWidth; if (left < strip.scrollLeft) strip.scrollLeft = left; else if (right > strip.scrollLeft + strip.clientWidth) strip.scrollLeft = right - strip.clientWidth; }
  $("who").textContent = state.sym + " · " + b.name;
  $("price").textContent = money(last.c);
  $("chg").className = "chg num " + (pct < 0 ? "down" : "up");
  $("chg").innerHTML = (last.c - prev.c < 0 ? "\u2212" : "+") + Math.abs(last.c - prev.c).toFixed(2) + " (" + signed(pct) + ")<small>전일 대비</small>";
  const five = rows.length > 5 ? (last.c / rows[rows.length - 6].c - 1) * 100 : null, m20 = b.ma20[rows.length - 1], r = b.rsi[rows.length - 1];
  const sw = seriesNow().rows, win = windowNow(), from = sw[win.start].d0 || sw[win.start].d, to = sw[win.end - 1].d;   // 보이는 구간의 첫날 ~ 마지막 날
  const view = rows.filter(x => x.d >= from && x.d <= to), ext = extremesOf(view), top = view[ext.hi], bot = view[ext.lo], px = v => v.toFixed(v >= 100 ? 0 : 2);
  const li = rows.length - 1, sk = b.stoch.k[li], at = b.atr[li], va = b.vavg[li], homeSpan = SPANS[state.tf].find(p => p.n === state.n), span = win.size === sw.length ? "전체" : state.off === 0 && homeSpan ? homeSpan.t : "구간";
  const cell = (k, v, tone = "") => `<div><dt>${k}</dt><dd class="num ${tone}">${v}</dd></div>`;
  $("stats").innerHTML = cell("시가", money(last.o)) + cell("거래량", vol(last.v)) + cell("고가", money(last.h)) + cell("저가", money(last.l))
    + cell("5일 등락", five == null ? "–" : signed(five), five == null ? "" : five < 0 ? "down" : "up")
    + cell("20일선", m20 ? money(m20) + (last.c >= m20 ? " 위" : " 아래") : "–")
    + cell("RSI 14", r == null ? "–" : Math.round(r) + (r >= 70 ? " 과매수" : r <= 30 ? " 과매도" : " 중립"))
    + cell("스토캐스틱", sk == null ? "–" : Math.round(sk) + (sk >= 80 ? " 과매수" : sk <= 20 ? " 과매도" : " 중립"))
    + cell("ATR 14", at == null ? "–" : at.toFixed(2) + " (" + (at / last.c * 100).toFixed(1) + "%)")
    + cell("거래량 배수", va == null ? "–" : (last.v / va).toFixed(1) + "배")
    + cell(span + " 최고", px(top.h) + " · " + day(top.d))
    + cell(span + " 최저", px(bot.l) + " · " + day(bot.d));
  $("statNote").textContent = "스토캐스틱은 슬로우 14·3·3 의 %K. ATR 14 는 최근 14일의 하루 평균 변동폭(달러)이고 괄호는 종가 대비 비율. 거래량 배수는 마지막 날 거래량 ÷ 직전 20거래일 평균. " + span + " 최고·최저는 지금 차트에 보이는 기간(" + from + " ~ " + to + ")의 장중 고가·저가와 그 날짜. 위 숫자는 일봉·주봉 어느 쪽을 봐도 일별 시세로 계산한 값.";
  $("foot").textContent = "출처: " + source + ". 숫자는 저장된 일별 시세(" + rows[0].d + " ~ " + last.d + ")이며 실시간이 아닙니다. 지표는 계산값을 보여 줄 뿐 매수·매도 판단이 아닙니다.";
  const base = briefBase[state.sym];   // 브리핑에 이 종목의 기준가가 있을 때만 버튼과 설명을 보인다
  $("briefTog").hidden = !base;
  $("briefNote").textContent = base && state.brief ? "점선 = 브리핑 기준가 " + money(base.price) + " · " + base.when + " · 내 브리핑(" + base.date + ")에 적힌 값을 옮긴 것" : "";
  syncTools();
  if (typeof paintChartMemo === "function") paintChartMemo();   // 이 종목에 적어 둔 메모(watch.js)
  if (typeof paintChartNews === "function") paintChartNews();   // 이 종목 관련 뉴스 3줄(news.js)
  if (typeof paintLag === "function") paintLag();   // 이 종목 시세가 최신 확정 거래일보다 늦으면 알림(status.js)
  const sbox = $("splitNote");   // 분할 반영 표시(splitInfoOf) — 값은 textContent 로만 넣는다
  if (sbox) { const meta = indexInfo && indexInfo.tickers ? indexInfo.tickers.find(t => t.sym === state.sym) : null, si = splitInfoOf(meta, rows);
    sbox.className = "splitnote " + si.kind; sbox.textContent = "";
    if (si.kind === "split") { const tag = document.createElement("b"); tag.textContent = "분할 반영됨"; sbox.appendChild(tag); }
    sbox.appendChild(document.createTextNode(si.text)); }
  if (typeof paintChartDd === "function") { try { paintChartDd(); } catch (e) { /* 낙폭·변동성 칸(compare.js)이 실패해도 차트는 그린다 */ } }
  draw();
  paintCards();
}
// 차트 아래 기록 칸(monthly.js 의 monSteps — 칸마다 한 걸음)은 셈이 많다. 그래서 차트와 가격을 먼저 화면에 보이고 나서 채운다(2026-12-25 · 12-26 속도 개선).
// 한 번에 다 그리면 그동안 화면이 멈추므로 CARDS_MS 만큼씩 끊어 그리고, 화면에 보이는 칸부터 그린다. 아직 앞 종목 값인 칸은 흐리게(data-cardwait) 둔다.
// 그리는 사이 종목이나 자료가 바뀌면 그만두고 지금 종목으로 처음부터 다시 그린다.
// cardsStep: 0 아직 · 1 기다리거나 그리는 중 · 2 다 그렸음 — quickfind.js 가 1 이면 칸을 찾기 전에 기다린다. cardsSym: 그리는 중이거나 다 그린 종목
const CARDS_MS = 40;
let cardsStep = 0, cardsView = false, cardsSym = "", cardsJob = 0, cardsGo = false, cardsDone = "";
const cardsEl = s => s.ids.map(id => document.getElementById(id)).filter(Boolean);
function cardsOrder() {   // 처음 한 바퀴는 칸이 생기는 차례가 곧 자리이므로 그대로. 그다음부터는 화면에 보이는 칸을 앞으로(같은 칸을 그리는 걸음끼리의 차례는 지킨다)
  if (!cardsDone) return monSteps.slice();
  const near = s => cardsEl(s).some(n => { const r = n.getBoundingClientRect(); return r.height > 0 && r.bottom > 0 && r.top < innerHeight; }), first = monSteps.filter(near);
  return first.concat(monSteps.filter(s => !first.includes(s)));
}
function cardsOne(s) {   // 한 걸음을 그린다. 어느 칸을 그리는 걸음인지 아직 모르면 바뀐 곳을 보고 적어 둔다
  let mo = null; const view = $("view-chart");
  if (!s.ids.length && view) { mo = new MutationObserver(() => {}); mo.observe(view, { childList: true, subtree: true }); }
  monStep(s);
  if (mo) { mo.takeRecords().forEach(r => { let list = [r.target]; if (r.target === view) list = [...r.addedNodes];
    list.forEach(n => { while (n && n.parentNode && n.parentNode !== view) n = n.parentNode; if (n && n.id && /^chart/.test(n.id) && !s.ids.includes(n.id)) s.ids.push(n.id); }); }); mo.disconnect(); }
}
function paintCards() {
  if (typeof monSteps === "undefined" || cardsStep === 1 && !cardsGo) return;   // 기다리는 중이면 곧 지금 종목으로 그린다
  if (cardsView && cardsStep && cardsSym === state.sym) return;   // 보이는 기간만 바뀌었다 → 칸의 값은 그대로다
  const me = ++cardsJob; cardsStep = 1; cardsGo = false;
  if (cardsDone && cardsDone !== state.sym) { if (!$("cardWaitStyle")) { const st = document.createElement("style"); st.id = "cardWaitStyle"; st.textContent = "[data-cardwait]{opacity:.4}"; document.head.appendChild(st); }
    monSteps.forEach(s => cardsEl(s).forEach(n => n.setAttribute("data-cardwait", ""))); }
  const start = () => { if (me !== cardsJob || cardsGo) return; cardsGo = true; cardsSym = state.sym; const q = cardsOrder(); let i = 0;
    const work = () => { if (me !== cardsJob) return; const t = performance.now();
      do { const s = q[i++]; cardsOne(s); cardsEl(s).forEach(n => { if (!q.slice(i).some(x => x.ids.includes(n.id))) n.removeAttribute("data-cardwait"); }); } while (i < q.length && (document.hidden || performance.now() - t < CARDS_MS));
      if (i < q.length) { setTimeout(work, 0); return; }
      cardsStep = 2; cardsGo = false; cardsDone = cardsSym; document.querySelectorAll("[data-cardwait]").forEach(n => n.removeAttribute("data-cardwait")); };
    work(); };
  requestAnimationFrame(() => setTimeout(start, 0)); setTimeout(start, 500);   // 화면이 가려져 있어 그림 신호가 안 오면 0.5초 뒤에
}
// 기간 · 일봉/주봉 · 확대 · 이동 · 기준가 점선처럼 "차트에 보이는 모습"만 바뀔 때. 기록 칸은 저장 일봉 전체로 셈하고 보이는 기간을 쓰지 않으므로 다시 셈하지 않는다
// (기록 칸이 state 에서 읽는 것은 sym 뿐이다. 새 칸이 state.n · off · tf 를 읽게 하려면 여기를 함께 고칠 것)
function renderView() { cardsView = true; try { render(); } finally { cardsView = false; } }

function draw() {
  const b = books[state.sym]; if (!b) return;
  const cv = $("cv"), W = cv.clientWidth; if (!W) return;   // 차트 탭이 숨겨져 있으면 그리지 않는다
  const sr = state.tf === "w" ? b.w : b, week = state.tf === "w", unit = week ? "주" : "일", win = windowOf(sr.rows.length, state.n, state.off), start = win.start, rows = sr.rows.slice(win.start, win.end), n = rows.length;
  const hMain = Math.max(220, Math.min(340, Math.round(W * 0.62))), hVol = state.vol ? 70 : 0, hRsi = state.rsi ? 86 : 0, hMacd = state.macd ? 86 : 0, hStoch = state.stoch ? 86 : 0, hAtr = state.atr ? 70 : 0, gapY = 14, hAxis = 20;
  const H = hMain + (hVol ? hVol + gapY : 0) + (hRsi ? hRsi + gapY : 0) + (hMacd ? hMacd + gapY : 0) + (hStoch ? hStoch + gapY : 0) + (hAtr ? hAtr + gapY : 0) + hAxis, dpr = Math.min(devicePixelRatio || 1, 3);
  cv.style.height = H + "px"; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  const g = cv.getContext("2d"); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
  const C = { up: css("--up"), down: css("--down"), line: css("--line"), soft: css("--soft"), muted: css("--muted"), ink: css("--ink"), ma5: css("--ma5"), ma20: css("--ma20") };
  const axisW = 54, plotW = W - axisW, step = plotW / n, bar = Math.max(2, Math.min(14, step * 0.64)), x = i => step * (i + 0.5);
  g.font = '11px "IBM Plex Mono", ui-monospace, monospace'; g.textBaseline = "middle";
  const lack = (series, need) => (series.slice(start, start + n).some(v => v != null) ? "" : " · " + (week ? "주봉이 " : "시세가 ") + need + unit + " 이상 쌓이면 표시 (지금 " + sr.rows.length + unit + ")");   // 값이 하나도 없는 칸에 붙이는 안내
  // price pane
  let hi = Math.max(...rows.map(r => r.h)), lo = Math.min(...rows.map(r => r.l));
  if (state.bb) for (let i = 0; i < n; i++) { const u = sr.bb.up[start + i], d = sr.bb.dn[start + i]; if (u != null) { hi = Math.max(hi, u); lo = Math.min(lo, d); } }
  const base = state.brief ? briefBase[state.sym] : null;
  if (base) { hi = Math.max(hi, base.price); lo = Math.min(lo, base.price); }
  const pad = (hi - lo) * 0.06 || 1; hi += pad; lo -= pad;
  const y = v => 8 + (hMain - 12) * (1 - (v - lo) / (hi - lo));
  for (let k = 0; k <= 4; k++) { const v = lo + (hi - lo) * k / 4, yy = y(v); g.strokeStyle = C.line; g.lineWidth = 1; g.beginPath(); g.moveTo(0, yy); g.lineTo(plotW, yy); g.stroke(); g.fillStyle = C.muted; g.textAlign = "left"; g.fillText(v.toFixed(v >= 1000 ? 0 : 1), plotW + 6, yy); }
  rows.forEach((r, i) => { const col = r.c >= r.o ? C.up : C.down, top = y(Math.max(r.o, r.c)), bot = y(Math.min(r.o, r.c)); g.strokeStyle = col; g.fillStyle = col; g.lineWidth = 1.2;
    g.beginPath(); g.moveTo(x(i), y(r.h)); g.lineTo(x(i), y(r.l)); g.stroke(); g.fillRect(x(i) - bar / 2, top, bar, Math.max(1.5, bot - top)); });
  const path = (series, col) => { g.strokeStyle = col; g.lineWidth = 1.6; g.beginPath(); let on = false; for (let i = 0; i < n; i++) { const v = series[start + i]; if (v == null) continue; on ? g.lineTo(x(i), y(v)) : g.moveTo(x(i), y(v)); on = true; } g.stroke(); };
  if (state.bb) { g.globalAlpha = 0.7; g.setLineDash([5, 4]); path(sr.bb.up, C.soft); path(sr.bb.dn, C.soft); g.setLineDash([]); g.globalAlpha = 1; }
  if (state.ma20) path(sr.ma20, C.ma20); if (state.ma5) path(sr.ma5, C.ma5);
  if (base) {   // 브리핑 기준가 점선과 이름표
    const by = y(base.price), label = "브리핑 기준가 " + base.price.toFixed(2); g.strokeStyle = C.ink; g.lineWidth = 1; g.setLineDash([2, 4]); g.beginPath(); g.moveTo(0, by); g.lineTo(plotW, by); g.stroke(); g.setLineDash([]);
    const tw = g.measureText(label).width + 10, ty = by < 26 ? by + 11 : by - 11; g.fillStyle = css("--bg"); g.globalAlpha = 0.85; g.fillRect(2, ty - 8, tw, 16); g.globalAlpha = 1; g.fillStyle = C.ink; g.textAlign = "left"; g.fillText(label, 7, ty); }
  if (state.hl && n > 1) {   // 보이는 기간의 최고가·최저가 표시 (장중 고가·저가 기준)
    const ext = extremesOf(rows), tag = (i, v, text, up) => { const tw = g.measureText(text).width + 8, tx = Math.max(2, Math.min(plotW - tw - 2, x(i) - tw / 2)), ty = up ? Math.max(9, y(v) - 10) : Math.min(hMain - 9, y(v) + 10);
      g.fillStyle = css("--bg"); g.globalAlpha = 0.85; g.fillRect(tx, ty - 8, tw, 16); g.globalAlpha = 1; g.fillStyle = C.soft; g.textAlign = "left"; g.fillText(text, tx + 4, ty); };
    tag(ext.hi, rows[ext.hi].h, "최고 " + rows[ext.hi].h.toFixed(2), true); tag(ext.lo, rows[ext.lo].l, "최저 " + rows[ext.lo].l.toFixed(2), false); }
  if (indexInfo && indexInfo.tickers) {   // 분할일 세로 점선 + "4:1 분할" 이름표 (보이는 기간 안에 있을 때만)
    const meta = indexInfo.tickers.find(t => t.sym === state.sym), si = splitInfoOf(meta, b.rows);
    si.splits.forEach(sp => { const j = rows.findIndex(r => (r.d0 || r.d) <= sp.date && sp.date <= r.d); if (j < 0) return; const sx = x(j) - step / 2;   // 일봉은 분할 첫날 왼쪽, 주봉은 분할이 든 주의 왼쪽
      g.strokeStyle = C.ma5; g.lineWidth = 1; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(sx, 0); g.lineTo(sx, hMain); g.stroke(); g.setLineDash([]);
      const label = sp.label + (sp.ratio >= 1 ? " 분할" : " 병합"), tw = g.measureText(label).width + 8, tx = Math.max(2, Math.min(plotW - tw - 2, sx + 3));
      g.fillStyle = css("--bg"); g.globalAlpha = 0.85; g.fillRect(tx, hMain - 20, tw, 16); g.globalAlpha = 1; g.fillStyle = C.ma5; g.textAlign = "left"; g.fillText(label, tx + 4, hMain - 12); });
  }
  let top = hMain + gapY;
  // volume pane
  if (hVol) { const avgs = rows.map((_, i) => sr.vavg[start + i]), most = Math.max(...rows.map(r => r.v), ...avgs.filter(v => v != null)), vy = v => top + hVol - Math.max(1, (hVol - 8) * v / most);
    g.fillStyle = C.muted; g.textAlign = "left"; g.fillText(vol(most), plotW + 6, top + 8);
    rows.forEach((r, i) => { const spike = volSpike(sr.rows, sr.vavg, start + i); g.fillStyle = r.c >= r.o ? C.up : C.down; g.globalAlpha = spike ? 1 : 0.6; g.fillRect(x(i) - bar / 2, vy(r.v), bar, top + hVol - vy(r.v));
      if (spike) { g.globalAlpha = 1; g.fillStyle = C.ma5; g.beginPath(); g.arc(x(i), vy(r.v) - 4, 2.5, 0, Math.PI * 2); g.fill(); } }); g.globalAlpha = 1;
    g.strokeStyle = C.ma20; g.lineWidth = 1.4; g.beginPath(); let von = false; avgs.forEach((v, i) => { if (v == null) return; von ? g.lineTo(x(i), vy(v)) : g.moveTo(x(i), vy(v)); von = true; }); g.stroke();   // 직전 20일 평균 거래량 선
    g.strokeStyle = C.line; g.lineWidth = 1; g.beginPath(); g.moveTo(0, top + hVol); g.lineTo(plotW, top + hVol); g.stroke(); top += hVol + gapY; }
  // RSI pane
  if (hRsi) { const ry = v => top + 4 + (hRsi - 8) * (1 - v / 100); [70, 30].forEach(v => { g.strokeStyle = C.line; g.setLineDash([4, 4]); g.beginPath(); g.moveTo(0, ry(v)); g.lineTo(plotW, ry(v)); g.stroke(); g.setLineDash([]); g.fillStyle = C.muted; g.textAlign = "left"; g.fillText(String(v), plotW + 6, ry(v)); });
    g.strokeStyle = C.ink; g.lineWidth = 1.6; g.beginPath(); let on = false; for (let i = 0; i < n; i++) { const v = sr.rsi[start + i]; if (v == null) continue; on ? g.lineTo(x(i), ry(v)) : g.moveTo(x(i), ry(v)); on = true; } g.stroke();
    g.fillStyle = C.soft; g.fillText("RSI 14" + lack(sr.rsi, 15), 2, top + 8); top += hRsi + gapY; }
  // MACD pane: bars are the gap between the MACD line (white) and its signal line (yellow)
  if (hMacd) { const m = sr.macd, vals = []; for (let i = 0; i < n; i++) [m.line, m.sig, m.hist].forEach(s => { const v = s[start + i]; if (v != null) vals.push(Math.abs(v)); });
    const most = Math.max(...vals, 0.01), my = v => top + hMacd / 2 - (hMacd / 2 - 6) * v / most;
    g.strokeStyle = C.line; g.lineWidth = 1; g.beginPath(); g.moveTo(0, my(0)); g.lineTo(plotW, my(0)); g.stroke(); g.fillStyle = C.muted; g.textAlign = "left"; g.fillText("0", plotW + 6, my(0));
    for (let i = 0; i < n; i++) { const v = m.hist[start + i]; if (v == null) continue; g.fillStyle = v >= 0 ? C.up : C.down; g.globalAlpha = 0.75; g.fillRect(x(i) - bar / 2, Math.min(my(0), my(v)), bar, Math.max(1, Math.abs(my(v) - my(0)))); } g.globalAlpha = 1;
    const run = (series, col) => { g.strokeStyle = col; g.lineWidth = 1.6; g.beginPath(); let on = false; for (let i = 0; i < n; i++) { const v = series[start + i]; if (v == null) continue; on ? g.lineTo(x(i), my(v)) : g.moveTo(x(i), my(v)); on = true; } g.stroke(); };
    run(m.sig, C.ma5); run(m.line, C.ink); g.fillStyle = C.soft; g.textAlign = "left"; g.fillText("MACD 12·26·9" + lack(m.line, 26), 2, top + 8); top += hMacd + gapY; }
  // 스토캐스틱 슬로우 14·3·3: 흰 선 %K, 노란 선 %D, 점선은 80·20
  if (hStoch) { const sy = v => top + 4 + (hStoch - 8) * (1 - v / 100); [80, 20].forEach(v => { g.strokeStyle = C.line; g.lineWidth = 1; g.setLineDash([4, 4]); g.beginPath(); g.moveTo(0, sy(v)); g.lineTo(plotW, sy(v)); g.stroke(); g.setLineDash([]); g.fillStyle = C.muted; g.textAlign = "left"; g.fillText(String(v), plotW + 6, sy(v)); });
    const run = (series, col) => { g.strokeStyle = col; g.lineWidth = 1.6; g.beginPath(); let on = false; for (let i = 0; i < n; i++) { const v = series[start + i]; if (v == null) continue; on ? g.lineTo(x(i), sy(v)) : g.moveTo(x(i), sy(v)); on = true; } g.stroke(); };
    run(sr.stoch.d, C.ma5); run(sr.stoch.k, C.ink); g.fillStyle = C.soft; g.textAlign = "left"; g.fillText("스토캐스틱 14·3·3" + lack(sr.stoch.k, 16), 2, top + 8); top += hStoch + gapY; }
  // ATR 14: 하루 평균 변동폭(달러)
  if (hAtr) { const vals = []; for (let i = 0; i < n; i++) { const v = sr.atr[start + i]; if (v != null) vals.push(v); }
    if (vals.length) { let ah = Math.max(...vals), al = Math.min(...vals); const p = (ah - al) * 0.15 || ah * 0.1 || 1; ah += p; al = Math.max(0, al - p); const ay = v => top + 14 + (hAtr - 18) * (1 - (v - al) / (ah - al));
      g.fillStyle = C.muted; g.textAlign = "left"; g.fillText(ah.toFixed(ah >= 100 ? 0 : 1), plotW + 6, top + 14); g.fillText(al.toFixed(ah >= 100 ? 0 : 1), plotW + 6, top + hAtr - 4);
      g.strokeStyle = C.ma20; g.lineWidth = 1.6; g.beginPath(); let on = false; for (let i = 0; i < n; i++) { const v = sr.atr[start + i]; if (v == null) continue; on ? g.lineTo(x(i), ay(v)) : g.moveTo(x(i), ay(v)); on = true; } g.stroke(); }
    g.strokeStyle = C.line; g.lineWidth = 1; g.beginPath(); g.moveTo(0, top + hAtr); g.lineTo(plotW, top + hAtr); g.stroke();
    g.fillStyle = C.soft; g.textAlign = "left"; g.fillText("ATR 14" + lack(sr.atr, 15), 2, top + 6); top += hAtr + gapY; }
  // dates
  g.fillStyle = C.muted; g.textAlign = "center"; const marks = Math.min(4, n); for (let k = 0; k < marks; k++) { const i = Math.round((n - 1) * (k + 0.5) / marks); g.fillText(day(rows[i].d), Math.max(18, Math.min(plotW - 18, x(i))), H - hAxis / 2); }
  // crosshair and the read-out line
  const at = state.hover >= 0 && state.hover < n ? state.hover : n - 1, r = rows[at];
  if (state.hover >= 0 && state.hover < n) { g.strokeStyle = C.soft; g.lineWidth = 1; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(x(at), 0); g.lineTo(x(at), H - hAxis); g.stroke(); g.setLineDash([]); }
  const part = (k, v) => `<span>${k} <b>${v}</b></span>`, rs = sr.rsi[start + at];
  $("read").innerHTML = part("", week ? r.d0 + " ~ " + day(r.d) + " 주 (" + r.days + "거래일)" : r.d) + part("시", r.o.toFixed(2)) + part("고", r.h.toFixed(2)) + part("저", r.l.toFixed(2)) + part("종", r.c.toFixed(2)) + part("거래량", vol(r.v)) + (rs == null ? "" : part("RSI", Math.round(rs)))
    + (state.stoch && sr.stoch.k[start + at] != null ? part("%K", Math.round(sr.stoch.k[start + at])) + (sr.stoch.d[start + at] == null ? "" : part("%D", Math.round(sr.stoch.d[start + at]))) : "")
    + (state.atr && sr.atr[start + at] != null ? part("ATR", sr.atr[start + at].toFixed(2)) : "")
    + (volSpike(sr.rows, sr.vavg, start + at) ? part("", "거래량 " + (r.v / sr.vavg[start + at]).toFixed(1) + "배") : "");
  $("volNote").textContent = state.vol ? "거래량 칸: 파란 선 = 직전 20" + (week ? "주" : "거래일") + " 평균 거래량, 노란 점 = 평균의 2배 이상인 " + (week ? "주" : "날") + (rows.some((_, i) => volSpike(sr.rows, sr.vavg, start + i)) ? "" : " (이 기간에는 없음)") + (sr.rows.length <= 20 ? " · " + (week ? "주봉이 21" : "시세가 21") + unit + " 이상 쌓이면 표시" : "") : "";
  const missing = week ? [["20주선·볼린저 밴드", 20], ["RSI", 15], ["MACD", 26], ["스토캐스틱", 16], ["ATR", 15]].filter(x => sr.rows.length < x[1]).map(x => x[0] + "(" + x[1] + "주)") : [];
  $("tfNote").textContent = week ? "주봉: 한 주의 첫 시가·가장 높은 고가·가장 낮은 저가·마지막 종가·거래량 합. 저장된 일별 시세로 만든 주봉 " + sr.rows.length + "개" + (sr.rows[sr.rows.length - 1].days < 5 ? " (마지막 주는 " + sr.rows[sr.rows.length - 1].d + " 까지 " + sr.rows[sr.rows.length - 1].days + "거래일만 들어 있음)" : "") + "." + (missing.length ? " 아직 계산할 수 없는 것: " + missing.join(", ") + " — 주봉이 그만큼 쌓이면 표시됩니다." : "") : "";
  cv._geo = { step, n, plotW };
}

document.addEventListener("click", e => {
  const chip = e.target.closest(".chip"); if (chip) { if (location.hash.slice(1) === chip.dataset.s) route(); else location.hash = chip.dataset.s; return; }
  const tf = e.target.closest("#tf button"); if (tf) { if (tf.dataset.tf !== state.tf) { state.tf = tf.dataset.tf; const total = seriesNow().rows.length; state.n = HOME_N[state.tf] && HOME_N[state.tf] < total ? HOME_N[state.tf] : 0; state.off = 0; state.hover = -1; renderView(); } return; }   // 일봉 ↔ 주봉: 그 봉의 기본 구간으로
  const seg = e.target.closest("#span button"); if (seg) { state.n = +seg.dataset.n; state.off = 0; state.hover = -1; renderView(); return; }
  const z = e.target.closest("#znav button[data-z]"); if (z) { const w = windowNow(), total = seriesNow().rows.length, k = z.dataset.z;
    if (k === "older") setWindow(w.size, w.off + panSize(w.size)); else if (k === "newer") setWindow(w.size, w.off - panSize(w.size));
    else if (k === "zin") setWindow(zoomSize(total, w.size, 1), w.off); else if (k === "zout") setWindow(zoomSize(total, w.size, -1), w.off);
    else if (k === "home") setWindow(HOME_N[state.tf], 0);
    return; }
  const tog = e.target.closest(".tog[data-k]"); if (tog) { /* data-k 가 있는 지표 버튼만(실시간 차트·뉴스·일정의 .tog 버튼을 건드리지 않게, 2026-12-18) */ const k = tog.dataset.k; state[k] = !state[k]; tog.setAttribute("aria-pressed", String(state[k])); k === "brief" || k === "pan" ? renderView() : draw(); }
});
// 차트 위 손가락·마우스: 한 손가락은 그날 값 보기(끌어서 이동을 켜면 좌우 이동), 두 손가락은 확대·축소. 위아래로 미는 것은 브라우저가 화면 스크롤로 처리한다(touch-action: pan-y).
const point = e => { const cv = $("cv"), geo = cv._geo; if (!geo) return; const px = e.clientX - cv.getBoundingClientRect().left; state.hover = px > geo.plotW ? -1 : Math.max(0, Math.min(geo.n - 1, Math.floor(px / geo.step))); draw(); };
const fingers = new Map(); let dragFrom = null, pinchFrom = null;
const spread = () => { const p = [...fingers.values()]; return Math.abs(p[0] - p[1]) || 1; };
$("cv").addEventListener("pointerdown", e => {
  fingers.set(e.pointerId, e.clientX); const w = windowNow();
  if (fingers.size === 2) { pinchFrom = { gap: spread(), size: w.size, off: w.off }; dragFrom = null; state.hover = -1; draw(); }
  else if (state.pan) dragFrom = { x: e.clientX, off: w.off, size: w.size, moved: false };
  else point(e);
});
$("cv").addEventListener("pointermove", e => {
  if (!fingers.has(e.pointerId)) { if (e.pointerType === "mouse" && !state.pan) point(e); return; }
  fingers.set(e.pointerId, e.clientX);
  if (pinchFrom && fingers.size === 2) { setWindow(pinchFrom.size * pinchFrom.gap / spread(), pinchFrom.off); return; }   // 벌리면 봉 수가 줄어 확대
  if (dragFrom) { const dx = e.clientX - dragFrom.x; if (Math.abs(dx) > 4) dragFrom.moved = true; if (dragFrom.moved) setWindow(dragFrom.size, dragFrom.off + Math.round(dx / $("cv")._geo.step)); return; }   // 오른쪽으로 끌면 과거가 보인다
  if (e.pointerType === "mouse" || e.buttons) point(e);
});
const lift = e => { if (dragFrom && !dragFrom.moved && e.type === "pointerup") point(e); fingers.delete(e.pointerId); if (fingers.size < 2) pinchFrom = null; if (!fingers.size) dragFrom = null; };
$("cv").addEventListener("pointerup", lift); $("cv").addEventListener("pointercancel", lift);
$("cv").addEventListener("pointerleave", e => { lift(e); if (e.pointerType === "mouse") { state.hover = -1; draw(); } });
boot();
