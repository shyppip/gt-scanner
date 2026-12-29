// 비교 탭: 고른 종목의 종가를 시작일 = 0% 로 맞춰 한 차트에 그리고, 1일·5일·1개월·3개월 등락률 표를 보여 준다.
// 과거 시세의 단순 비교일 뿐이며 예측이나 추천이 아니다.
const CMP_COLORS = ["#7FB2FF", "#F2B84B", "#C89BFF", "#5FD4E0", "#FF9EC4", "#B8E06A", "#FFA26B", "#E0E6F0", "#8FA0FF", "#D6C28A"];
const CMP_SPANS = { d1: 1, d5: 5, m1: 22, m3: 63 };   // 거래일 수
const cmp = { n: 22, picked: null, sortKey: "order", sortDir: -1, hover: -1, ready: false };

// 종가 배열에서 n 거래일 전 대비 등락률(%). 시세가 모자라면 null.
function changeOver(rows, n) {
  if (rows.length <= n) return null;
  return (rows[rows.length - 1].c / rows[rows.length - 1 - n].c - 1) * 100;
}
// 고른 종목들이 모두 가진 날짜만 추려, 마지막 n+1 일(시작일 포함)을 시작일 = 0% 로 바꾼다. n = 0 이면 전체 기간.
function compareSeries(bookMap, syms, n) {
  if (!syms.length) return { dates: [], lines: {} };
  let dates = bookMap[syms[0]].rows.map(r => r.d);
  syms.slice(1).forEach(s => { const have = new Set(bookMap[s].rows.map(r => r.d)); dates = dates.filter(d => have.has(d)); });
  if (n && dates.length > n + 1) dates = dates.slice(-(n + 1));
  const lines = {};
  syms.forEach(s => {
    const close = {}; bookMap[s].rows.forEach(r => { close[r.d] = r.c; });
    const base = close[dates[0]];
    lines[s] = dates.map(d => (close[d] / base - 1) * 100);
  });
  return { dates, lines };
}
const cmpColor = sym => CMP_COLORS[order.indexOf(sym) % CMP_COLORS.length];
const pctText = v => (v == null ? "–" : signed(v));
const pctTone = v => (v == null ? "" : v < 0 ? "down" : "up");

function loadPicked() {
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem("cmp-picked") || "null"); } catch (e) { /* 저장소를 못 쓰는 환경이면 기본값 */ }
  const list = Array.isArray(saved) ? saved.filter(s => books[s]) : [];
  // 처음에는 시세가 한참 늦은 종목을 빼 둔다(같이 넣으면 겹치는 날이 그 종목의 마지막 날에서 끊긴다). 버튼을 누르면 넣을 수 있다.
  const lastDay = s => books[s].rows[books[s].rows.length - 1].d;
  const usual = typeof commonLastDay === "function" ? commonLastDay(order.map(s => ({ sym: s, last: lastDay(s) }))) : null;
  const fresh = usual ? order.filter(s => lastDay(s) >= usual) : order;
  cmp.picked = new Set(list.length ? list : fresh.length ? fresh : order);
}
function savePicked() { try { localStorage.setItem("cmp-picked", JSON.stringify([...cmp.picked])); } catch (e) { /* 저장 못 해도 화면은 그대로 동작 */ } }

// 차트 아래 안내: 비교 기간과, 고른 종목의 마지막 시세일이 서로 다를 때 어느 날까지만 겹치는지
function cmpNoteText(data, syms) {
  if (data.dates.length < 2) return "고른 종목이 함께 가진 거래일이 부족합니다. 시세 기간이 다른 종목을 빼 보세요.";
  const end = data.dates[data.dates.length - 1], lasts = syms.map(s => ({ s, d: books[s].rows[books[s].rows.length - 1].d }));
  const early = lasts.filter(x => x.d === lasts.map(y => y.d).sort()[0]), mixed = lasts.some(x => x.d !== lasts[0].d);
  return data.dates[0] + " 종가를 0% 로 맞춘 " + (data.dates.length - 1) + "거래일 비교 · " + day(end) + " 종가 기준"
    + (mixed ? " · 종목마다 마지막 시세일이 달라 모두 가진 날까지만 그렸습니다(가장 이른 종목: " + early.map(x => x.s).slice(0, 3).join("·") + (early.length > 3 ? " 등" : "") + " " + day(early[0].d) + ")" : "");
}
// 분할 반영 표시(2026-12-19 개발 작업, 고정 규칙 3·4절): 비교 차트·표의 등락률이 분할 조정 가격으로 계산됐음을 한 줄로 알린다.
//  app.js 의 splitInfoOf(종목별 분할 기록 읽기)를 그대로 쓴다. metas = index.json 의 tickers, syms = 차트에 고른 종목, dates = 차트에 그린 날짜들.
//  돌려주는 값: { kind: "split"|"none"|"unchecked"|"", text } — 화면에는 textContent 로만 넣는다.
function cmpSplitNote(metas, bookMap, syms, dates) {
  const spans = [["1일", 1], ["5일", 5], ["1개월", 22], ["3개월", 63]], hits = [], unchecked = [], clean = [];
  let when = "";
  (syms || []).forEach(s => {
    const b = bookMap[s]; if (!b || !b.rows || !b.rows.length) return;
    const meta = (metas || []).find(t => t.sym === s) || null, si = splitInfoOf(meta, b.rows), rows = b.rows;
    if (meta && meta.last_check && meta.last_check.at_kst && !when) when = meta.last_check.at_kst.slice(5).replace("-", "/");
    if (si.kind === "unchecked") { unchecked.push(s); return; }
    if (si.kind === "none") { clean.push(s); return; }
    si.splits.forEach(x => {
      const inChart = dates && dates.length > 1 && x.date > dates[0] && x.date <= dates[dates.length - 1];
      const cols = spans.filter(([, n]) => rows.length > n && x.date > rows[rows.length - 1 - n].d).map(([k]) => k);   // 그 칸의 시작일 뒤에 분할이 있으면 그 칸 계산에 걸친다
      hits.push({ s, date: x.date, label: x.label + (x.ratio >= 1 ? " 분할" : " 병합"), inChart, cols });
    });
  });
  if (!hits.length && !unchecked.length && !clean.length) return { kind: "", text: "" };
  const parts = [];
  if (hits.length) parts.push(hits.map(h => h.s + " " + h.date + " " + h.label + " — "
    + (h.inChart || h.cols.length ? (h.inChart ? "이 비교 기간 안" : "") + (h.inChart && h.cols.length ? " · " : "") + (h.cols.length ? "표 " + h.cols.join("·") + " 칸 안" : "") + "에 있지만 분할 조정 가격으로 계산해 분할 때문에 크게 떨어진(오른) 것처럼 보이지 않습니다"
      : "이 비교 기간·표 칸 밖이라 등락률에 영향 없음")).join(" / "));
  if (clean.length) parts.push((hits.length || unchecked.length ? clean.join("·") + " " : "고른 " + clean.length + "종목 모두 ") + "저장 기간에 분할 없음" + (when ? "(" + when + " 대조)" : ""));
  if (unchecked.length) parts.push(unchecked.join("·") + " 분할 여부 확인 안 됨 — 분할이 있었다면 그 전 가격이 섞여 등락률이 틀릴 수 있습니다");
  parts.push("가격 기준: 분할 조정 · 배당 미조정(배당금은 등락률에 들어 있지 않음)");
  return { kind: unchecked.length ? "unchecked" : hits.length ? "split" : "none", text: parts.join(" · ") };
}
function cmpSplitBox() {
  let p = $("cmpSplit"); if (p) return p;
  const note = $("cmpNote"); if (!note) return null;
  p = document.createElement("p"); p.id = "cmpSplit"; p.className = "splitnote"; note.after(p); return p;
}
// ── 기간 등락률 표의 ETF 종류 글 (2026-12-26 21:31 개발 작업 추가) ──
// explore.js 의 etfCat(펀드 정식 이름의 낱말로 나눔, 운용사 공식 분류 아님)을 그대로 쓴다. 나눔 규칙은 explore.js 한 곳에만 둔다.
// 표 칸이 좁아 종류 이름은 짧게(CMP_ETF_SHORT), 세부 글(나스닥 100 · 하루 움직임의 배수 등)은 표 아래 글과 title 에만.
const CMP_ETF_SHORT = { lev: "레버리지", crypto: "가상자산", gold: "금·원자재", income: "옵션 인컴", bond: "채권", intl: "해외 주식", sector: "섹터", div: "배당", us: "미국 주식" };
// sym 의 ETF 종류: { id, short, full } 또는 null(주식 · etfCat 없음 · 이름으로 못 나눔). 시장 탐색 목록에 있으면 그 이름, 없으면 저장 시세 묶음 이름.
function cmpEtfKind(sym, b) {
  if (!b || b.type !== "etf" || typeof etfCat !== "function") return null;
  let x = null;
  try { x = typeof X !== "undefined" && X.data && Array.isArray(X.data.items) ? X.data.items.find(v => v.sym === sym && v.type === "etf") : null; } catch (e) { x = null; }
  let c = null;
  try { c = etfCat(x || { type: "etf", name: b.name || "" }); } catch (e) { c = null; }
  if (!c || c.id === "none" || !CMP_ETF_SHORT[c.id]) return null;
  return { id: c.id, short: CMP_ETF_SHORT[c.id], full: c.label + (c.detail ? " · " + c.detail : "") };
}
// 표 아래 한 줄: "ETF 종류(펀드 이름 기준, 운용사 공식 분류 아님): QQQ 미국 주식 · 나스닥 100 / RAM …" — 나눈 ETF 가 없으면 ""
function cmpEtfKindNote(syms, bookMap) {
  const parts = (syms || []).map(s => { const k = cmpEtfKind(s, bookMap[s]); return k ? s + " " + k.full : ""; }).filter(Boolean);
  return parts.length ? " ETF 종류(펀드 이름 기준, 운용사 공식 분류 아님): " + parts.join(" / ") + "." : "";
}
function cmpKEsc(t) { return String(t).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
// 기간 등락률 표 첫 칸의 작은 글 "미국 주식 · 보수 0.18%" (2026-12-28 23:50 개발 작업, 로드맵 J).
// 예전에는 한 줄(nowrap)이라 390px 에서도 칸(약 97px)보다 길어(약 137px) 옆 등락률 칸 밑으로 삐져나갔다.
// 이제 종류 · 보수를 따로 끊기지 않는 덩어리로 감싸, 칸이 좁으면 두 덩어리 사이에서만 줄을 바꾼다(넓으면 예전처럼 한 줄). 글자는 그대로.
function cmpKindHtml(kind, fee) {
  const k = String(kind || "").trim(), f = String(fee || "").trim();
  if (!k && !f) return "";
  if (!k || !f) return "<span>" + cmpKEsc(k || f) + "</span>";
  return "<span>" + cmpKEsc(k) + " ·</span> <span>" + cmpKEsc(f) + "</span>";
}
// ── 비교 탭 표 종목 단추의 누르는 칸 넓히기 (2026-12-29 01:58 개발 작업, 로드맵 J · 후보 9) ──
// 11개 표(재무 · 고점 대비 · MACD · 요즘 흔들림 · 한 달 · 위험 대비 · 많이 움직인 날 · 방향 바뀜 · 고점 대비 따라가기 · 평균 · ADX)는
// 종목 단추 아래에 작은 글(표본 일수 등)이 붙어 단추 높이가 27~28px 였다(손가락으로 누르기 작음). 화면 배치는 그대로 두고,
// 단추에 투명한 덧칸(::before, 위 4px · 아래 12px)을 붙여 누르는 높이만 40px 넘게 한다(단추 바로 뒤에 small 이 있는 줄 머리).
// 좁은 화면(379px 이하)에서 35px 가 되는 다른 표 단추도 위아래 4px 씩 넓힌다(이웃 줄 · 같은 칸의 다른 단추는 가리지 않음 — 헤드리스로 확인).
function cmpGoHitCss() {
  if (document.getElementById("cmpGoHitCss")) return;
  const st = document.createElement("style"); st.id = "cmpGoHitCss";
  st.textContent = "#view-compare table tbody th>.go{position:relative}#view-compare table tbody th>.go::before{content:\"\";position:absolute;left:0;right:0;top:-4px;bottom:-4px}#view-compare table tbody th>.go:has(+small)::before{bottom:-12px}";
  document.head.appendChild(st);
}
// ── 비교 탭 표 5글자 이상 티커가 첫 칸 밖으로 나가지 않게 (2026-12-29 04:10 개발 작업, 로드맵 J · 후보 9, 03:50 메모의 다음 후보) ──
// 표 첫 칸 너비는 4글자 티커(CRWD 등)에 맞춰져 있어, GOOGL 같은 5글자 티커는 390px 에서 15개 표 첫 칸을 1~5px 넘었다.
// 표마다 CSS 를 고치지 않고 한 곳에서: 비교 탭 tbody th>.go 단추의 티커 글(자식 글 노드, <em>ETF</em> 제외) 길이를 보고
// 5글자면 class "golong", 6글자 이상이면 "golong6" 을 붙여 글자를 조금 작게 · 촘촘하게, 점과 글 사이를 7 → 4(3)px 로 줄인다(왼쪽 여백 · 아래 작은 글 위치는 그대로).
// 표는 각 js 가 따로 다시 그리므로 #view-compare 의 바뀜을 지켜보다가(MutationObserver, 화면 한 번에 한 번만) 새 단추에 붙인다.
function cmpGoLongClass(tick) {
  const n = String(tick == null ? "" : tick).trim().length;
  return n >= 6 ? "golong6" : n === 5 ? "golong" : "";
}
function cmpGoTick(go) {   // 단추 바로 아래 글 노드만 이어 붙임(<i> 점 · <em>ETF</em> 제외)
  let t = ""; for (const n of go.childNodes) if (n.nodeType === 3) t += n.textContent; return t.trim();
}
function cmpGoLongFit() {
  const view = document.getElementById("view-compare"); if (!view) return;
  if (!document.getElementById("cmpGoLongCss")) {
    const st = document.createElement("style"); st.id = "cmpGoLongCss";
    st.textContent = "#view-compare table tbody th>.go.golong{font-size:12px;letter-spacing:-.03em;gap:4px}#view-compare table tbody th>.go.golong6{font-size:11px;letter-spacing:-.04em;gap:3px}@media (max-width:379px){#view-compare table tbody th>.go.golong{font-size:11.5px;letter-spacing:-.04em}#view-compare table tbody th>.go.golong6{font-size:10.5px}#view-compare #cmpZonTable tbody th>.go.golong{letter-spacing:-.07em}}";
    document.head.appendChild(st);
  }
  const tag = () => {
    view.querySelectorAll("table tbody th>.go").forEach(go => {
      const c = cmpGoLongClass(cmpGoTick(go));
      if (go.classList.contains("golong") !== (c === "golong")) go.classList.toggle("golong", c === "golong");
      if (go.classList.contains("golong6") !== (c === "golong6")) go.classList.toggle("golong6", c === "golong6");
    });
  };
  tag();
  if (cmpGoLongFit.mo || typeof MutationObserver !== "function") return;
  let wait = false;
  cmpGoLongFit.mo = new MutationObserver(() => {   // class 바꿈(attributes)은 지켜보지 않으므로 스스로 다시 부르지 않음
    if (wait) return; wait = true;
    (window.requestAnimationFrame || setTimeout)(() => { wait = false; try { tag(); } catch (e) {} });
  });
  cmpGoLongFit.mo.observe(view, { childList: true, subtree: true, characterData: true });
}
const CMP_NARROW_T = ["Gap", "Mav", "Vsp", "Hil", "Drg", "Dgr", "Adx", "Cdl", "Mpc", "Mix"];   // 339px 이하 첫 칸 여백을 줄이는 비교 탭 표(2026-12-29 07:10)
function cmpEtfKindCss() {
  if (document.getElementById("cmpKindCss")) return;
  const st = document.createElement("style"); st.id = "cmpKindCss";
  st.textContent = "#cmpTable th small.cmpkind{display:block;margin:-6px 0 4px 30px;font-size:11px;font-weight:400;color:var(--soft);white-space:normal;line-height:1.2;text-align:left}#cmpTable th small.cmpkind>span{white-space:nowrap}@media (max-width:379px){#cmpTable th small.cmpkind{margin-left:22px}}";
  // 2026-12-29 06:50 개발 작업: 339px 이하에서 등락률 숫자(+20.58% 등)가 칸 오른쪽을 2~4px 넘던 것 — 숫자 칸 좌우 여백 · 글자(13 → 12px, 자간 조금 좁게)만 줄임(머리 줄 단추 여백도 같이 맞춤), ETF 표시 조금 작게. 340px 이상 그대로
  st.textContent += "@media (max-width:339.98px){#cmpTable td{padding-left:1px;padding-right:3px;font-size:12px;letter-spacing:-.04em}#cmpTable thead th:not(:first-child) button{padding-left:1px;padding-right:3px}#cmpTable .go em{font-size:9.5px;padding:1px 3px}}";
  // 2026-12-29 07:10 개발 작업: 339px 이하에서 비교 탭 다른 표 10개 첫 칸 종목 단추(CRWD 2.5px) · 아래 작은 글("베타 -0.09" 2.9px) · 섞어 담았다면 · 고점 대비 갭 · 오른 날 내린 날 표 숫자("+269.8%" 3.2px 등)가 칸 밖으로 나가던 것 — 첫 칸 왼쪽 여백 8 → 4px(아래 작은 글 들여쓰기 22 → 18px), 세 표 숫자 칸 오른쪽 여백 · 자간만 줄임. 340px 이상 그대로
  st.textContent += "@media (max-width:339.98px){" + CMP_NARROW_T.map(t => "#view-compare #cmp" + t + "Table tbody th .go").join(",") + "{padding-left:4px}" + CMP_NARROW_T.map(t => "#view-compare #cmp" + t + "Table thead th:first-child button").join(",") + "{padding-left:4px}" + ["Drg", "Adx", "Mpc"].map(t => "#view-compare #cmp" + t + "Table tbody th small").join(",") + "{padding-left:18px}" + ["Mix", "Gap", "Ud"].map(t => "#view-compare #cmp" + t + "Table td").join(",") + "{padding-right:3px;letter-spacing:-.04em}}";
  // 2026-12-29 12:10 개발 작업: 등락률 표 ETF 줄 첫 칸 "ETF" 표시가 칸 오른쪽(옆 1일 숫자 칸)으로 나가던 것(SOXL 320px 6.4px · 340px 4.0px · 345~350px 1~3px · 380px 3.2px, QQQ · RAM 320px 2px) —
  // 399px 이하 ETF 표시 앞 간격 · 좌우 여백만 2 · 1px 줄이고, 354px 이하는 표 첫 칸 왼쪽 여백 8 → 4px(모든 줄 같이, 아래 작은 글 들여쓰기 22 → 18px · 머리 줄 "종목" 단추도), ETF 표시 여백 3 → 2px. 400px 이상 그대로
  st.textContent += "@media (max-width:399.98px){#cmpTable tbody th .go>em{margin-left:-2px;padding:1px 3px}}@media (max-width:354.98px){#cmpTable tbody th .go{padding-left:4px}#cmpTable thead th:first-child button{padding-left:4px}#cmpTable th small.cmpkind{margin-left:18px}#cmpTable tbody th .go>em{padding:1px 2px}}";
  document.head.appendChild(st);
}
// ── 기간 등락률 표의 ETF 총보수 (2026-12-27 03:31 개발 작업, 03:10 메모의 다음 후보 "비교 탭 ETF 줄에 총보수") ──
// 값은 etfkind.js 의 EKF(ekfLoad — data/etf_fees.json + data/etf/<티커>.json 의 expense_ratio, 확인된 출처만)를 explore.js 의 xFeeOf 로 그대로 쓴다(새 수집 없음).
// 값이 없는 ETF 는 줄에 아무것도 붙이지 않고 표 아래 글에 "미수집"으로 적는다(지어내지 않음). 총보수는 등락률에 이미 들어 있다(따로 빼지 않음).
const CMP_FEE = { wait: false };
// sym 의 총보수 {er, cost} 또는 null. m 을 주면 그것으로(시험용).
function cmpFeeOf(sym, m) {
  if (typeof xFeeOf !== "function") return null;
  try { return xFeeOf(sym, m); } catch (e) { return null; }
}
const cmpFeePct = v => (Math.round(v * 100) / 100).toFixed(2) + "%";
// 표 아래 글: ETF 가 없으면 "". state = EKF.state(시험 때 직접 줌).
function cmpFeeNote(syms, bookMap, m, state) {
  const etfs = (syms || []).filter(s => bookMap[s] && bookMap[s].type === "etf"); if (!etfs.length) return "";
  if (state === "idle" || state === "loading") return " 총보수: 파일을 읽는 중이라 잠시 뒤 표에 붙습니다.";
  if (state !== "ok") return " 총보수: 파일을 읽지 못해 표에 붙이지 못했습니다.";
  const known = [], miss = [];
  etfs.forEach(s => { const f = cmpFeeOf(s, m); if (f) known.push({ s, f }); else miss.push(s); });
  if (!known.length) return " 총보수(1년): " + miss.join("·") + " 미수집.";
  const cost = c => (c >= 10 || Number.isInteger(c) ? String(Math.round(c)) : c.toFixed(1));
  return " 총보수(1년, 확인된 출처 값만 — Bigdata.com ETF 요약 · 원자료 FMP, 운용사 공시와 대조 전, 기준일 출처에 없음): "
    + known.map(k => k.s + " " + cmpFeePct(k.f.er) + "(1만 달러당 1년 약 " + cost(k.f.cost) + "달러)").join(" · ")
    + (miss.length ? " · " + miss.join("·") + " 미수집" : "") + ". 총보수는 매일 조금씩 가격에서 빠지므로 표의 등락률에 이미 들어 있습니다(따로 빼지 않음).";
}
// 줄 안 짧은 글("보수 0.18%"). 값이 없으면 "".
function cmpFeeShort(sym, m) { const f = cmpFeeOf(sym, m); return f ? "보수 " + cmpFeePct(f.er) : ""; }
// 표에 ETF 가 있을 때 한 번만 총보수 파일을 읽게 하고, 다 읽으면 표를 다시 그린다.
function cmpFeeEnsure(syms, bookMap) {
  if (CMP_FEE.wait || typeof EKF === "undefined" || typeof ekfLoad !== "function") return;
  if (EKF.state !== "idle" && EKF.state !== "loading") return;
  if (!(syms || []).some(s => bookMap[s] && bookMap[s].type === "etf")) return;
  CMP_FEE.wait = true;
  (async () => {
    try { if (EKF.state === "idle") await ekfLoad(); let n = 0; while (EKF.state === "loading" && n++ < 100) await new Promise(r => setTimeout(r, 200)); } catch (e) { /* 총보수 글만 빠짐 */ }
    CMP_FEE.wait = false; try { renderCompare(); } catch (e) {}
  })();
}
if (typeof module !== "undefined" && module.exports) Object.assign(module.exports, { cmpFeeNote, cmpFeeShort });
if (typeof module !== "undefined" && module.exports) Object.assign(module.exports, { cmpGoLongClass });

function renderCompare() {
  if (!cmp.ready) return;
  const syms = order.filter(s => cmp.picked.has(s)), data = compareSeries(books, syms, cmp.n);
  cmp.data = data; cmp.syms = syms;
  // 종목 고르기 버튼 (누르면 차트에서 넣고 뺀다)
  $("cmpPick").innerHTML = order.map(s => {
    const on = cmp.picked.has(s), line = data.lines[s], v = on && line ? line[line.length - 1] : null;
    return `<button type="button" class="pick" data-s="${s}" aria-pressed="${on}"><i style="background:${cmpColor(s)}"></i><b>${s}</b>` +
      (on ? `<span class="num ${pctTone(v)}">${pctText(v)}</span>` : `<span class="off">빼둠</span>`) + `</button>`;
  }).join("");
  $("cmpNote").textContent = syms.length
    ? cmpNoteText(data, syms)
    : "비교할 종목을 하나 이상 골라 주세요.";
  try {   // 분할 반영 표시 — 실패해도 차트·표는 그대로 그린다
    const sb = cmpSplitBox();
    if (sb) { const si = cmpSplitNote(typeof indexInfo !== "undefined" && indexInfo ? indexInfo.tickers : [], books, syms, data.dates);
      sb.classList.remove("split", "none", "unchecked"); if (si.kind) sb.classList.add(si.kind); sb.textContent = "";   // ui.js 가 붙이는 접기(uifold·uiopen) 상태는 그대로 둔다
      if (si.kind === "split") { const tag = document.createElement("b"); tag.textContent = "분할 반영됨"; sb.appendChild(tag); }
      sb.appendChild(document.createTextNode(si.text)); }
  } catch (e) {}
  // 등락률 표
  const rowsOf = order.map((s, i) => { const r = books[s].rows; return { s, i, d1: changeOver(r, 1), d5: changeOver(r, 5), m1: changeOver(r, 22), m3: changeOver(r, 63), days: r.length }; });
  const k = cmp.sortKey;
  rowsOf.sort((a, b) => {
    if (k === "order") return a.i - b.i;
    if (a[k] == null || b[k] == null) return a[k] == null ? (b[k] == null ? a.i - b.i : 1) : -1;   // 값 없는 줄은 항상 아래
    return (a[k] - b[k]) * cmp.sortDir;
  });
  const head = (key, label) => `<th scope="col" aria-sort="${k === key ? (cmp.sortDir < 0 ? "descending" : "ascending") : "none"}"><button type="button" data-sort="${key}">${label}${k === key ? (cmp.sortDir < 0 ? " ▼" : " ▲") : ""}</button></th>`;
  $("cmpTable").innerHTML = `<thead><tr><th scope="col"><button type="button" data-sort="order">종목</button></th>${head("d1", "1일")}${head("d5", "5일")}${head("m1", "1개월")}${head("m3", "3개월")}</tr></thead><tbody>` +
    rowsOf.map(r => `<tr><th scope="row"><button type="button" class="go" data-open="${r.s}"><i style="background:${cmpColor(r.s)}"></i>${r.s}${books[r.s].type === "etf" ? "<em>ETF</em>" : ""}</button>${((k2, fs) => k2 || fs ? `<small class="cmpkind" title="${cmpKEsc((k2 ? k2.full + " (펀드 이름 기준, 운용사 공식 분류 아님)" : "") + (k2 && fs ? " · " : "") + (fs ? "총보수(1년) — Bigdata.com ETF 요약(원자료 FMP), 운용사 공시와 대조 전, 등락률에 이미 들어 있음" : ""))}">${cmpKindHtml(k2 ? k2.short : "", fs)}</small>` : "")(cmpEtfKind(r.s, books[r.s]), books[r.s].type === "etf" ? cmpFeeShort(r.s) : "")}</th>` +
      ["d1", "d5", "m1", "m3"].map(key => `<td class="num ${pctTone(r[key])}">${pctText(r[key])}</td>`).join("") + `</tr>`).join("") + `</tbody>`;
  const short = rowsOf.filter(r => r.m3 == null).length, least = Math.min(...rowsOf.map(r => r.days));
  $("cmpFoot").textContent = "1개월 = 22거래일, 3개월 = 63거래일 전 종가 대비." + (short ? " 3개월 칸은 시세가 64거래일 이상 쌓이면 표시됩니다(지금 가장 짧은 종목 " + least + "거래일)." : "") + " 표의 등락률은 종목마다 자기 마지막 시세일 기준입니다(기준일은 맨 위 \"데이터 상태\"에서 확인)." + cmpEtfKindNote(rowsOf.map(r => r.s), books) + (() => { try { return cmpFeeNote(rowsOf.map(r => r.s), books, null, typeof EKF !== "undefined" ? EKF.state : "none"); } catch (e) { return ""; } })() + " 과거 시세의 단순 비교이며, 과거 수익률이 미래 성과를 보장하지 않습니다.";
  try { cmpEtfKindCss(); } catch (e) {}
  try { cmpGoHitCss(); } catch (e) {}
  try { cmpGoLongFit(); } catch (e) { /* 5글자 티커 글만 그대로 */ }
  try { cmpFeeEnsure(rowsOf.map(r => r.s), books); } catch (e) { /* 총보수 글만 빠짐 */ }
  try {   // 표 내보내기(cmpexport.js) — 방금 그린 줄을 그대로 넘긴다
    if (typeof cmpExpGive === "function") cmpExpGive("ret", { scope: "관심종목", sort: k === "order" ? "내 순서" : ({ d1: "1일", d5: "5일", m1: "1개월", m3: "3개월" })[k] + " 등락률 " + (cmp.sortDir < 0 ? "높은" : "낮은") + " 순",
      rows: rowsOf.map(r => { const z = books[r.s].rows[books[r.s].rows.length - 1]; return { sym: r.s, date: z.d, close: z.c, live: !!z.live, d1: r.d1, d5: r.d5, m1: r.m1, m3: r.m3 }; }) });
  } catch (e) { /* 내보내기 칸이 실패해도 표는 그대로 둔다 */ }
  drawCompare();
  try { cmpRelRender(); } catch (e) { /* 아래 "시장·섹터와 견주기" 칸이 실패해도 위의 차트·표는 그대로 둔다 */ }
  try { cmp24Render(); } catch (e) { /* "24시간 등락" 칸이 실패해도 위의 차트·표는 그대로 둔다 */ }
  try { cmpDdRender(); } catch (e) { /* "낙폭·변동성" 칸이 실패해도 위의 차트·표는 그대로 둔다 */ }
  try { if (typeof cmpMonRender === "function") cmpMonRender(); } catch (e) { /* "월별 수익률 견주기" 칸(monthly.js)이 실패해도 위의 차트·표는 그대로 둔다 */ }
}

function drawCompare() {
  const cv = $("cmpCv"), W = cv.clientWidth; if (!W || !cmp.data) return;
  const { dates, lines } = cmp.data, syms = cmp.syms, n = dates.length;
  const H = Math.max(220, Math.min(320, Math.round(W * 0.66))), tz = window.tszK || 1, hAxis = Math.round(20 * tz), dpr = Math.min(devicePixelRatio || 1, 3);
  cv.style.height = H + "px"; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  const g = cv.getContext("2d"); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
  const C = { line: css("--line"), soft: css("--soft"), muted: css("--muted"), bg: css("--panel") };
  g.font = 11 * tz + 'px "IBM Plex Mono", ui-monospace, monospace'; g.textBaseline = "middle";
  if (n < 2) { g.fillStyle = C.muted; g.textAlign = "center"; g.fillText(syms.length ? "겹치는 거래일이 부족합니다" : "종목을 골라 주세요", W / 2, H / 2); $("cmpRead").innerHTML = ""; cv._geo = null; return; }
  const axisW = Math.round(54 * tz), plotW = W - axisW, x = i => 6 + (plotW - 12) * i / (n - 1), top = 10, bottom = H - hAxis - 6;
  let hi = 0, lo = 0; syms.forEach(s => lines[s].forEach(v => { hi = Math.max(hi, v); lo = Math.min(lo, v); }));
  const pad = (hi - lo) * 0.08 || 1; hi += pad; lo -= pad;
  const y = v => top + (bottom - top) * (1 - (v - lo) / (hi - lo));
  for (let k = 0; k <= 4; k++) { const v = lo + (hi - lo) * k / 4, yy = y(v); g.strokeStyle = C.line; g.lineWidth = 1; g.beginPath(); g.moveTo(0, yy); g.lineTo(plotW, yy); g.stroke(); g.fillStyle = C.muted; g.textAlign = "left"; g.fillText((v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(0) + "%", plotW + 6, yy); }
  g.strokeStyle = C.soft; g.lineWidth = 1; g.setLineDash([4, 4]); g.beginPath(); g.moveTo(0, y(0)); g.lineTo(plotW, y(0)); g.stroke(); g.setLineDash([]);   // 시작일 기준선(0%)
  syms.forEach(s => { const col = cmpColor(s), line = lines[s]; g.strokeStyle = col; g.lineWidth = 2; g.lineJoin = "round"; g.beginPath(); line.forEach((v, i) => (i ? g.lineTo(x(i), y(v)) : g.moveTo(x(i), y(v)))); g.stroke();
    g.fillStyle = col; g.beginPath(); g.arc(x(n - 1), y(line[n - 1]), 3, 0, Math.PI * 2); g.fill(); });
  g.fillStyle = C.muted; g.textAlign = "center"; const marks = Math.min(4, n); for (let k = 0; k < marks; k++) { const i = Math.round((n - 1) * (k + 0.5) / marks); g.fillText(day(dates[i]), Math.max(18 * tz, Math.min(plotW - 18 * tz, x(i))), H - hAxis / 2); }
  const live = cmp.hover >= 0 && cmp.hover < n, at = live ? cmp.hover : n - 1;
  if (live) { g.strokeStyle = C.soft; g.lineWidth = 1; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(x(at), 0); g.lineTo(x(at), H - hAxis); g.stroke(); g.setLineDash([]);
    syms.forEach(s => { g.fillStyle = cmpColor(s); g.strokeStyle = C.bg; g.lineWidth = 2; g.beginPath(); g.arc(x(at), y(lines[s][at]), 4, 0, Math.PI * 2); g.fill(); g.stroke(); }); }
  $("cmpRead").innerHTML = `<span><b>${dates[at]}</b></span>` + syms.map(s => `<span><i style="background:${cmpColor(s)}"></i>${s} <b>${pctText(lines[s][at])}</b></span>`).join("");
  cv._geo = { n, x0: 6, w: plotW - 12, plotW };
}

// ── 시장·섹터와 견주기 + 함께 움직인 정도 (2026-12-19 개발 작업 추가) ──
// 저장된 일별 종가만으로 계산한다(새 호출 없음). 지난 값의 계산일 뿐 예측·추천이 아니다. 배당은 반영하지 않은 종가 기준이다.
//  · 베타 = 지난 60거래일 일간 수익률에서 cov(종목, QQQ) ÷ var(QQQ). QQQ 가 하루 1% 움직인 날 이 종목이 평균 몇 % 움직였는지.
//  · 상관계수 = cov ÷ (표준편차 × 표준편차). +1 늘 같은 방향, 0 관계 없음, −1 반대 방향.
//  · 섹터 대비 = 그 종목의 5·21거래일 등락률 − 같은 섹터 회사들의 시가총액 가중 등락률(sectors.js 의 sectorReturn, %p).
// 계산만 하는 함수(cmpCommonDates, cmpRetsOn, cmpStatsOf, cmpPairStats, cmpCorrMatrix, cmpCorrNoise, cmpSectorRel)는 화면을 건드리지 않는다.
const CMP_REL_N = 60, CMP_REL_MIN = 20, CMP_REL_BASE = "QQQ";   // 쓰는 일간 수익률 개수, 이보다 적으면 "표본 부족", 시장 기준 종목
const cmpRel = { state: "idle", uni: null, snap: null, n: CMP_REL_N, corrView: "now", corrRead: false, sortKey: "order", sortDir: -1 };   // 섹터 자료(data/universe.json, data/market_snapshot.json) + 고른 계산 기간·표 1 정렬
// 2026-12-19 06:30 개발 작업: 계산 기간 고르기(일간 수익률 20·60·120개)와 표 1 정렬. 기본은 60 그대로.
const CMP_REL_CHOICES = [20, 60, 120];
// 계산 기간으로 쓸 수 있는 값만 돌려준다(아니면 기본 60)
function cmpRelPickN(v) { const n = Number(v); return CMP_REL_CHOICES.indexOf(n) >= 0 ? n : CMP_REL_N; }
// 표 1 줄 정렬: list 는 [{ sym, beta, corr, r5, r21 }] (내 순서). key 가 "order" 면 그대로, 아니면 그 값으로 정렬(dir −1 = 큰 값이 위, +1 = 작은 값이 위).
// 값이 없는 줄(기준 종목·표본 부족·ETF 의 섹터 칸)은 방향과 상관없이 맨 아래에 내 순서대로 둔다. 값이 같으면 내 순서.
function cmpRelSort(list, key, dir) {
  const rows = list.map((r, i) => ({ r, i }));
  if (key === "order" || ["beta", "corr", "r5", "r21"].indexOf(key) < 0) return rows.map(x => x.r);
  const ok = v => v != null && isFinite(v), d = dir > 0 ? 1 : -1;
  return rows.sort((a, b) => { const x = a.r[key], y = b.r[key];
    if (ok(x) && ok(y)) return x === y ? a.i - b.i : (x - y) * d;
    if (ok(x)) return -1; if (ok(y)) return 1; return a.i - b.i; }).map(x => x.r);
}

// 여러 종목이 모두 가진 날짜(오래된 날이 앞)
function cmpCommonDates(rowsList) {
  if (!rowsList.length) return [];
  let dates = rowsList[0].map(r => r.d);
  rowsList.slice(1).forEach(rows => { const have = new Set(rows.map(r => r.d)); dates = dates.filter(d => have.has(d)); });
  return dates;
}
// 주어진 날짜들(연속한 공통 거래일) 사이의 일간 수익률. 날짜가 k 개면 k−1 개
function cmpRetsOn(rows, dates) {
  const close = {}; rows.forEach(r => { close[r.d] = r.c; });
  const out = [];
  for (let i = 1; i < dates.length; i++) out.push(close[dates[i]] / close[dates[i - 1]] - 1);
  return out;
}
// 두 수익률 배열의 상관계수와 베타(a 를 b 에 대해). 분산이 0 이면 null
function cmpStatsOf(a, b) {
  const n = Math.min(a.length, b.length); if (n < 2) return { n, corr: null, beta: null };
  let ma = 0, mb = 0; for (let i = 0; i < n; i++) { ma += a[i]; mb += b[i]; } ma /= n; mb /= n;
  let sab = 0, saa = 0, sbb = 0; for (let i = 0; i < n; i++) { const x = a[i] - ma, y = b[i] - mb; sab += x * y; saa += x * x; sbb += y * y; }
  return { n, corr: saa > 0 && sbb > 0 ? sab / Math.sqrt(saa * sbb) : null, beta: sbb > 0 ? sab / sbb : null };
}
// 두 종목이 함께 가진 마지막 n+1 거래일로 { n, corr, beta, from, to }. 수익률이 min 개보다 적으면 { n, short: true }
function cmpPairStats(rowsA, rowsB, n = CMP_REL_N, min = CMP_REL_MIN) {
  let dates = cmpCommonDates([rowsA, rowsB]); if (dates.length > n + 1) dates = dates.slice(-(n + 1));
  const k = Math.max(0, dates.length - 1);
  if (k < min) return { n: k, short: true };
  const s = cmpStatsOf(cmpRetsOn(rowsA, dates), cmpRetsOn(rowsB, dates));
  return { n: s.n, corr: s.corr, beta: s.beta, from: dates[0], to: dates[dates.length - 1] };
}
// 고른 종목 모두가 함께 가진 마지막 n+1 거래일로 상관계수 표. m[i][j] (대각선은 1), 수익률이 min 개보다 적으면 short
function cmpCorrMatrix(bookMap, syms, n = CMP_REL_N, min = CMP_REL_MIN) {
  let dates = cmpCommonDates(syms.map(s => bookMap[s].rows)); if (dates.length > n + 1) dates = dates.slice(-(n + 1));
  const k = Math.max(0, dates.length - 1);
  if (syms.length < 2 || k < min) return { syms, n: k, short: true };
  const rets = syms.map(s => cmpRetsOn(bookMap[s].rows, dates));
  const m = syms.map((_, i) => syms.map((__, j) => (i === j ? 1 : cmpStatsOf(rets[i], rets[j]).corr)));
  let hi = null, lo = null;
  for (let i = 0; i < syms.length; i++) for (let j = i + 1; j < syms.length; j++) { const v = m[i][j]; if (v == null) continue;
    if (!hi || v > hi.v) hi = { a: syms[i], b: syms[j], v }; if (!lo || v < lo.v) lo = { a: syms[i], b: syms[j], v }; }
  return { syms, n: k, m, hi, lo, from: dates[0], to: dates[dates.length - 1] };
}
// 2026-12-23 22:50 개발 작업: 상관계수 표를 "직전 같은 길이 기간"과 견준다. cm = 지금 표(cmpCorrMatrix 결과, short 아님).
// 직전 기간 = cm.from 에서 끝나는, 수익률 cm.n 개짜리 구간(가격 날짜 하나만 겹치고 수익률은 겹치지 않는다). 그만큼 앞 시세가 없는 종목은 no 로 빼고 그 칸은 null.
// flag = 두 상관계수를 피셔 z 로 바꾼 차이가 1.96 × √(2 ÷ (n − 3)) 를 넘는 칸(어림 눈금). 쌍이 많으면 아무 변화가 없어도 100쌍에 5쌍쯤 넘는다.
// → { n, from, to, no, prev[i][j], diff[i][j](지금 − 직전), flag[i][j], pairs, marks, avgNow, avgPrev, up{a,b,p,v,d} | null, down } 또는 { none: true, no }
function cmpCorrPrev(bookMap, cm) {
  const n = cm.n, syms = cm.syms, no = [], ok = [];
  syms.forEach(s => { (bookMap[s].rows.filter(r => r.d <= cm.from).length >= n + 1 ? ok : no).push(s); });
  if (ok.length < 2) return { none: true, no };
  const dates = cmpCommonDates(ok.map(s => bookMap[s].rows)).filter(d => d <= cm.from).slice(-(n + 1));
  if (dates.length < n + 1) return { none: true, no };
  const rets = {}; ok.forEach(s => { rets[s] = cmpRetsOn(bookMap[s].rows, dates); });
  const grid = () => syms.map(() => syms.map(() => null)), prev = grid(), diff = grid(), flag = grid(), lim = 1.96 * Math.sqrt(2 / (n - 3));
  let pairs = 0, marks = 0, a1 = 0, a0 = 0, up = null, down = null;
  for (let i = 0; i < syms.length; i++) for (let j = i + 1; j < syms.length; j++) {
    if (!rets[syms[i]] || !rets[syms[j]]) continue;
    const v = cm.m[i][j], p = cmpStatsOf(rets[syms[i]], rets[syms[j]]).corr; if (v == null || p == null) continue;
    const d = v - p, f = Math.abs(cmpFisherZ(v) - cmpFisherZ(p)) > lim, x = { a: syms[i], b: syms[j], p, v, d };
    prev[i][j] = prev[j][i] = p; diff[i][j] = diff[j][i] = d; flag[i][j] = flag[j][i] = f;
    pairs++; if (f) marks++; a1 += v; a0 += p;
    if (d > 0 && (!up || d > up.d)) up = x; if (d < 0 && (!down || d < down.d)) down = x;
  }
  return pairs ? { n, from: dates[0], to: dates[dates.length - 1], no, prev, diff, flag, pairs, marks, avgNow: a1 / pairs, avgPrev: a0 / pairs, up, down } : { none: true, no };
}
const cmpFisherZ = r => { const c = Math.max(-0.999999, Math.min(0.999999, r)); return 0.5 * Math.log((1 + c) / (1 - c)); };
const CMP_CORR_VIEWS = [["now", "지금"], ["prev", "직전 기간"], ["diff", "달라진 만큼"]], CMP_CORR_KEY = "cmp-corr-view";
// 기기에 적힌 글자 → 아는 보기면 그대로, 아니면 "now" (2026-12-23 23:11 회차: 고른 보기를 기억)
const cmpCorrPickView = v => (CMP_CORR_VIEWS.some(o => o[0] === v) ? v : "now");
// 2026-12-23 14:55 개발 작업: 표 1 의 베타·상관계수에 "묶어 다시 뽑은 범위"(블록 부트스트랩, 고정 규칙 7-6).
// 셈은 betaroll.js 의 btrPair·btrStat·btrBootOf 를 그대로 쓴다(차트 탭 "함께 움직인 정도" 칸과 같은 씨앗·같은 묶음 5거래일·1,000번 → 같은 기간이면 두 화면 값이 같다).
// p = cmpPairStats 결과. betaroll.js 가 없거나, 그 파일로 다시 잰 베타·상관계수가 p 와 다르면(쓰는 날짜가 어긋난 경우) 범위를 보이지 않는다(null).
// → { bLo, bHi, cLo, cHi, block, B, n } 또는 null
function cmpRelBootOf(rowsA, rowsB, p) {
  if (!p || p.short || p.beta == null || p.corr == null) return null;
  if (typeof btrPair !== "function" || typeof btrStat !== "function" || typeof btrBootOf !== "function") return null;
  const P = btrPair(rowsA, rowsB), n = p.n; if (!(n >= 2) || P.length < n) return null;
  const st = btrStat(P, P.length - n, P.length);
  if (st.beta == null || st.corr == null || Math.abs(st.beta - p.beta) > 1e-9 || Math.abs(st.corr - p.corr) > 1e-9) return null;
  if (P[P.length - 1].d !== p.to) return null;
  const v = btrBootOf(P, n); if (!v || ![v.bLo, v.bHi, v.cLo, v.cHi].every(x => x != null && isFinite(x))) return null;
  return { bLo: v.bLo, bHi: v.bHi, cLo: v.cLo, cHi: v.cHi, block: v.block, B: v.B, n };
}
// 범위 목록 [{ sym, bt }] → { all 범위를 센 종목 수, b1 베타 범위에 1 이 들지 않은 종목들, c0 상관계수 범위에 0 이 든 종목들 } (bt 가 없는 줄은 세지 않는다)
function cmpRelBootCount(list) {
  const out = { all: 0, b1: [], c0: [] };
  (list || []).forEach(x => { const t = x && x.bt; if (!t) return; out.all++;
    if (t.bLo > 1 || t.bHi < 1) out.b1.push(x.sym);
    if (t.cLo <= 0 && t.cHi >= 0) out.c0.push(x.sym); });
  return out;
}
// 수익률 n 개일 때 "0 과 구분하기 어려운" 상관계수 크기(약 95%, 2 ÷ √n 어림). 통계적으로 엄밀한 검정이 아니라 읽을 때의 눈금이다.
const cmpCorrNoise = n => (n > 0 ? 2 / Math.sqrt(n) : null);
// 섹터 대비: { sector 섹터 코드, r5, r21 (종목 − 섹터 가중값, %p), sec5, sec21 (섹터 가중값), n 섹터 회사 수 } 또는 { why }
// own = 목록 밖 내 종목 { sector, r: { r5, r21 } | null }. 저장 일봉의 같은 날짜 종가로 센 등락률을 쓰고 out: true 를 단다. 그 종목은 섹터 값에 들어 있지 않다
function cmpSectorRel(sym, uniItems, snapItems, sectorFn, own) {
  const x = (uniItems || []).find(v => v.sym === sym);
  const out = !x && !!own;
  if (!x && !out) return { why: "분류 없음" };
  if (out && !own.r) return { sector: own.sector, why: "같은 날짜 일봉 없음 — 맨 위 이어 보기로 채움" };
  if (x && x.type === "etf") return { why: "ETF" };
  if (x && !x.sector) return { why: "분류 미확인" };
  const me = out ? own.r : snapItems ? snapItems[sym] : null, sec = out ? own.sector : x.sector;
  if (!me || me.check) return { sector: sec, why: "시세 요약 없음" };
  const peers = uniItems.filter(v => v.type !== "etf" && v.sector === sec);
  const a = sectorFn(peers, snapItems, "r5"), b = sectorFn(peers, snapItems, "r21");
  const diff = (v, s) => (v != null && isFinite(v) && s && s.wavg != null ? v - s.wavg : null);
  const o = { sector: sec, r5: diff(me.r5, a), r21: diff(me.r21, b), sec5: a ? a.wavg : null, sec21: b ? b.wavg : null, n: a ? a.n : 0 };
  if (out) o.out = true;
  return o;
}
// 목록 밖이지만 섹터를 확인해 둔 내 종목(universe.json 의 own)의 재료. 등락률은 xstat.js 의 xstOwn 과 같은 셈(요약과 같은 날짜의 저장 일봉). 해당 없으면 null
function cmpRelOwn(sym) {
  const c = typeof clsOwnOf === "function" ? clsOwnOf(cmpRel.uni, sym) : null; if (!c || typeof xstOwn !== "function" || !books[sym]) return null;
  const it = cmpRel.snap.items, ref = it.SPY || it.QQQ;
  return { sector: c.sector, r: xstOwn(books[sym].rows, cmpRel.snap.as_of, ref && ref.r21_from).r };
}

async function cmpRelLoad() {
  if (cmpRel.state !== "idle") return;
  cmpRel.state = "loading";
  try {
    const [u, s] = await Promise.all(["data/universe.json", "data/market_snapshot.json"].map(async f => { const res = await fetch(f); if (!res.ok) throw new Error("no file"); return res.json(); }));
    if (!u || !Array.isArray(u.items) || !s || typeof s.items !== "object" || !s.items) throw new Error("bad file");
    cmpRel.uni = u; cmpRel.snap = s; cmpRel.state = "ok";
  } catch (e) { cmpRel.state = "failed"; }
  if (cmp.ready && currentTab === "compare") { try { cmpRelRender(); } catch (e) {} }
}
// 비교 탭 맨 아래(#cmpFoot 다음)에 칸을 한 번 만든다. index.html 은 그대로 둔다.
function cmpRelBox() {
  let box = $("cmpRelBox"); if (box) return box;
  const foot = $("cmpFoot"); if (!foot) return null;
  try { cmpRel.n = cmpRelPickN(localStorage.getItem("cmp-rel-n")); } catch (e) { cmpRel.n = CMP_REL_N; }   // 이 기기에 남겨 둔 계산 기간
  const st = document.createElement("style");
  st.textContent = "#cmpRelSpan{align-self:flex-start}#cmpRelSpan button{min-height:36px}#cmpRelSpanNote{margin-top:-4px}"
    + "#cmpRelTable thead th.srt{padding:0}#cmpRelTable thead th.srt button{width:100%;padding:9px 8px 9px 2px;font-size:11.5px;line-height:1.3;text-align:right;color:var(--soft);white-space:normal;min-height:44px}"
    + "#cmpRelTable thead th.srt:first-child button{text-align:left;padding-left:12px}#cmpRelTable thead th[aria-sort] button span{color:var(--ink);font-weight:600}"
    + "#cmpRelBox{display:flex;flex-direction:column;gap:10px}#cmpRelBox .dsh{margin:8px 0 -2px;font-size:15px}"
    + "#cmpRelTable th,#cmpRelTable td{white-space:nowrap}#cmpRelTable thead th{padding:9px 8px 9px 2px;font-size:11.5px;line-height:1.3;color:var(--soft);white-space:normal;vertical-align:bottom}"
    + "#cmpRelTable thead th:first-child{padding-left:12px;width:25%}#cmpRelTable thead th span,#cmpRelTable thead th small{display:block;white-space:nowrap}#cmpRelTable thead th small{font-size:10.5px;font-weight:400;color:var(--muted)}#cmpRelTable tbody th{padding:9px 4px 9px 12px;text-align:left}#cmpRelTable tbody th b{display:block;font-weight:600}"
    + "#cmpRelTable tbody th small{display:block;font-size:11px;font-weight:400;color:var(--muted);overflow:hidden;text-overflow:ellipsis}#cmpRelTable td.soft{color:var(--muted);font-family:var(--body);font-size:12px}"
    + "#cmpRelTable td small.crb{display:block;margin-top:1px;font-family:var(--body);font-size:10px;font-weight:400;letter-spacing:-.3px;color:var(--muted)}"
    // 폭 379px 이하(360px 휴대폰): 첫 칸을 줄이고 칸 사이 틈을 고르게(2026-12-26 17:10 개발 작업 — 범위 글자끼리 2.5px 까지 붙던 것)
    + "@media (max-width:379px){#cmpRelTable thead th:first-child{width:20%}#cmpRelTable tbody th{padding:9px 2px 9px 8px}#cmpRelTable thead th.srt:first-child button{padding-left:8px}"
    + "#cmpRelTable td{padding:10px 6px 10px 0;font-size:12px}#cmpRelTable thead th.srt button{padding-right:6px;font-size:11px}#cmpRelTable tbody td:last-child,#cmpRelTable thead th:last-child button{padding-right:9px}"
    + "#cmpRelTable td small.crb{font-size:9.5px;letter-spacing:-.45px}}"
    // 폭 379px 이하: 첫 칸 섹터 이름("커뮤니케이션")이 "커뮤니케…"로 잘리지 않게 왼쪽 여백 · 글자를 조금 줄임(2026-12-29 05:50 개발 작업)
    + "@media (max-width:379.98px){#cmpRelTable tbody th{padding-left:5px}#cmpRelTable thead th.srt:first-child button{padding-left:5px}#cmpRelTable tbody th small{font-size:10.5px;letter-spacing:-.03em}}"
    + "@media (max-width:339.98px){#cmpRelTable tbody th small{font-size:10px;letter-spacing:-.06em}}"
    + "#cmpCorrWrap{overflow-x:auto;-webkit-overflow-scrolling:touch}#cmpCorrTable{width:max-content;min-width:100%;table-layout:auto}"
    + "#cmpCorrTable th,#cmpCorrTable td{padding:9px 6px;text-align:center;min-width:46px;font-size:12.5px;white-space:nowrap;border-right:1px solid var(--line)}"
    + "#cmpCorrTable th{color:var(--soft);font-size:12px;font-weight:600}#cmpCorrTable th:first-child{position:sticky;left:0;background:var(--panel);text-align:left;padding-left:12px;width:auto;z-index:1}"
    + "#cmpCorrView{align-self:flex-start}#cmpCorrView button{min-height:40px}#cmpCorrTable td.mk{box-shadow:inset 0 0 0 2px var(--ink);font-weight:700}"
    + "#cmpCorrTable td.self{color:var(--muted)}#cmpCorrSum{margin:0;font-size:13px;color:var(--soft)}#cmpCorrSum b{color:var(--ink);font-weight:600}";
  box = document.createElement("section"); box.id = "cmpRelBox"; box.setAttribute("aria-label", "시장·섹터와 견주기");
  const add = (tag, id, cls, text) => { const x = document.createElement(tag); if (id) x.id = id; if (cls) x.className = cls; if (text != null) x.textContent = text; box.appendChild(x); return x; };
  box.appendChild(st);
  add("h2", "", "dsh", "시장·섹터와 견주기");
  const seg = add("div", "cmpRelSpan", "seg"); seg.setAttribute("role", "group"); seg.setAttribute("aria-label", "베타·상관계수 계산 기간");
  CMP_REL_CHOICES.forEach(n => { const b = document.createElement("button"); b.type = "button"; b.dataset.reln = String(n); b.textContent = "최근 " + n + "일"; b.setAttribute("aria-pressed", String(n === cmpRel.n)); seg.appendChild(b); });
  add("p", "cmpRelSpanNote", "foot");
  add("div", "", "tbl").appendChild(Object.assign(document.createElement("table"), { id: "cmpRelTable" })).setAttribute("aria-label", "종목별 베타·QQQ 상관계수·섹터 대비 등락률");
  add("p", "cmpRelFoot", "foot");
  add("h2", "", "dsh", "함께 움직인 정도 (상관계수)");
  if (!cmpRel.corrRead) { cmpRel.corrRead = true; try { cmpRel.corrView = cmpCorrPickView(localStorage.getItem(CMP_CORR_KEY)); } catch (e) { /* 못 읽으면 "지금" */ } }
  const cv = add("div", "cmpCorrView", "seg"); cv.setAttribute("role", "group"); cv.setAttribute("aria-label", "상관계수 표에서 볼 것");
  CMP_CORR_VIEWS.forEach(o => { const b = document.createElement("button"); b.type = "button"; b.dataset.corrv = o[0]; b.textContent = o[1]; b.setAttribute("aria-pressed", String(o[0] === cmpRel.corrView)); cv.appendChild(b); });
  add("p", "cmpCorrSum", "");
  add("div", "cmpCorrWrap", "tbl").appendChild(Object.assign(document.createElement("table"), { id: "cmpCorrTable" })).setAttribute("aria-label", "고른 종목끼리의 상관계수 표");
  add("p", "cmpCorrFoot", "foot");
  foot.parentNode.insertBefore(box, foot.nextSibling);
  return box;
}
const cmpNum = (v, d = 2) => (v == null || !isFinite(v) ? "–" : (v < 0 ? "\u2212" : "") + Math.abs(v).toFixed(d));
const cmpPp = v => (v == null || !isFinite(v) ? "–" : (v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(1) + "%p");
function cmpRelRender() {
  if (!cmp.ready || !cmpRelBox()) return;
  if (cmpRel.state === "idle") cmpRelLoad();
  const cell = (tag, text, cls) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; return x; };
  const base = books[CMP_REL_BASE], secOk = cmpRel.state === "ok" && typeof sectorReturn === "function";
  const secNames = secOk && cmpRel.uni.sectors ? cmpRel.uni.sectors : {};

  // ── 표 1: 종목마다 베타 · QQQ 상관 · 섹터 대비 5일·21일 (머리글을 누르면 그 값으로 정렬, "종목"을 누르면 내 순서) ──
  const N = cmpRel.n, t1 = $("cmpRelTable"); t1.textContent = "";
  document.querySelectorAll("#cmpRelSpan button").forEach(b => b.setAttribute("aria-pressed", String(+b.dataset.reln === N)));
  const hr = document.createElement("tr");
  [["order", "종목", ""], ["beta", "베타", CMP_REL_BASE + " 대비"], ["corr", "상관계수", CMP_REL_BASE + " 와"], ["r5", "섹터 대비", "5거래일"], ["r21", "섹터 대비", "21거래일"]].forEach(h => {
    const th = cell("th", null, "srt"), bt = cell("button"), on = cmpRel.sortKey === h[0] && h[0] !== "order"; th.scope = "col"; bt.type = "button"; bt.dataset.rsort = h[0];
    bt.appendChild(cell("span", h[1] + (on ? (cmpRel.sortDir > 0 ? " ▲" : " ▼") : ""))); if (h[2]) bt.appendChild(cell("small", h[2]));
    bt.setAttribute("aria-label", h[0] === "order" ? "내 순서로 되돌리기" : h[1] + " " + h[2] + " 순으로 정렬");
    if (on) th.setAttribute("aria-sort", cmpRel.sortDir > 0 ? "ascending" : "descending");
    th.appendChild(bt); hr.appendChild(th); });
  t1.appendChild(document.createElement("thead")).appendChild(hr);
  const tb = t1.appendChild(document.createElement("tbody"));
  const periods = {}, shorts = [], whys = {}; let relShown = 0;
  const list = order.map(s => {
    const rel = secOk ? cmpSectorRel(s, cmpRel.uni.items, cmpRel.snap.items, sectorReturn, cmpRelOwn(s)) : null;
    const p = base && s !== CMP_REL_BASE ? cmpPairStats(books[s].rows, base.rows, N) : null;
    const bt = p && !p.short ? cmpRelBootOf(books[s].rows, base.rows, p) : null;
    return { sym: s, rel, p, bt, beta: p && !p.short ? p.beta : null, corr: p && !p.short ? p.corr : null, r5: rel && !rel.why ? rel.r5 : null, r21: rel && !rel.why ? rel.r21 : null };
  });
  cmpRelSort(list, cmpRel.sortKey, cmpRel.sortDir).forEach(row => {
    const s = row.sym, rel = row.rel, p = row.p;
    const tr = document.createElement("tr"), th = document.createElement("th"); th.scope = "row";
    th.appendChild(cell("b", s));
    th.appendChild(cell("small", books[s].type === "etf" ? "ETF" : rel && rel.sector ? (secNames[rel.sector] || rel.sector) : rel ? rel.why : ""));
    tr.appendChild(th);
    if (!base) { tr.appendChild(cell("td", "–", "num")); tr.appendChild(cell("td", "–", "num")); }
    else if (s === CMP_REL_BASE) { tr.appendChild(cell("td", "기준", "soft")); tr.appendChild(cell("td", "기준", "soft")); }
    else if (p.short) { shorts.push(s + " " + p.n + "일"); tr.appendChild(cell("td", "표본 부족", "soft")); tr.appendChild(cell("td", "표본 부족", "soft")); }
    else { const k = p.from + " ~ " + p.to + " · 수익률 " + p.n + "개"; (periods[k] = periods[k] || []).push(s);
      const tdB = cell("td", cmpNum(p.beta), "num"), tdC = cell("td", cmpNum(p.corr), "num"), bt = row.bt;
      if (bt) { tdB.appendChild(cell("small", cmpNum(bt.bLo) + " ~ " + cmpNum(bt.bHi), "crb")); tdC.appendChild(cell("small", cmpNum(bt.cLo) + " ~ " + cmpNum(bt.cHi), "crb")); }
      tr.appendChild(tdB); tr.appendChild(tdC); }
    ["r5", "r21"].forEach(key => {
      const v = row[key];
      if (v != null) relShown++;
      else if (rel && rel.why && books[s].type !== "etf") (whys[rel.why] = whys[rel.why] || new Set()).add(s);
      tr.appendChild(cell("td", cmpPp(v), "num " + (v == null ? "" : v < 0 ? "down" : "up")));
    });
    tb.appendChild(tr);
  });
  const sn0 = $("cmpRelSpanNote"); if (sn0) { const nz = cmpCorrNoise(N);
    sn0.textContent = "베타·상관계수를 최근 일간 수익률 " + N + "개로 계산합니다(아래 상관계수 표도 같은 기간). "
      + (N === 20 ? "20개는 표본이 적어 하루 이틀의 큰 움직임에 값이 크게 바뀝니다 — 상관계수 크기 약 " + nz.toFixed(2) + " 이하는 0 과 구분하기 어렵습니다(어림 눈금). "
        : N === 120 ? "120개는 반년쯤의 평균이라 최근 달라진 움직임이 덜 드러납니다. 시세가 그보다 짧은 종목은 가진 만큼만 씁니다(아래에 종목별 기간 표시). "
        : "기본값입니다. ")
      + "섹터 대비 두 칸은 이 버튼과 상관없이 5·21거래일 그대로입니다. 표 머리글(베타·상관계수·섹터 대비)을 누르면 그 값 순서로 줄을 세우고, 한 번 더 누르면 거꾸로, '종목'을 누르면 내 순서로 돌아갑니다. 줄 세우기는 값을 견주기 쉽게 한 것일 뿐 좋고 나쁨의 순위가 아닙니다."; }
  const pk = Object.keys(periods);
  let f1 = !base ? "시장 기준으로 쓰는 " + CMP_REL_BASE + " 시세가 저장돼 있지 않아 베타·상관계수를 계산하지 못했습니다. "
    : "베타·상관계수: 저장된 일별 종가(배당 미반영)의 일간 수익률, " + (pk.length === 1 ? pk[0] : pk.length ? pk.map(k => periods[k].join("·") + " " + k).join(" / ") : "계산된 종목 없음")
      + ". 베타 1.5 는 그 기간에 " + CMP_REL_BASE + " 가 하루 1% 움직인 날 이 종목이 평균 1.5% 같은 쪽으로 움직였다는 뜻입니다. "
      + (shorts.length ? "수익률이 " + CMP_REL_MIN + "개보다 적어 뺀 종목: " + shorts.join(", ") + ". " : "");
  if (base) { const bc = cmpRelBootCount(list), calc = list.filter(x => x.p && !x.p.short).length;
    if (bc.all) f1 += "값 아래 작은 글씨는 묶어 다시 뽑은 범위입니다 — 그 기간의 하루 등락을 5거래일씩 묶어 두 종목의 같은 날을 함께 1,000번 다시 뽑았을 때 값의 가운데 95%(차트 탭 '베타' 칸과 같은 셈). "
      + "범위를 센 " + bc.all + "종목 가운데 베타 범위에 1 이 들지 않은 종목 " + bc.b1.length + "개" + (bc.b1.length ? "(" + bc.b1.join("·") + ")" : "")
      + ", 상관계수 범위에 0 이 든 종목 " + bc.c0.length + "개" + (bc.c0.length ? "(" + bc.c0.join("·") + ")" : "") + ". "
      + (N === 20 ? "20일은 묶음이 4개뿐이라 범위가 거칩니다. " : "")
      + (bc.all < calc ? "범위를 세지 못한 종목은 값만 보입니다. " : "")
      + "범위는 이 기간의 값이 얼마나 흔들릴 수 있었는지를 잰 것일 뿐 앞으로의 범위가 아닙니다. ";
    else if (calc) f1 += "묶어 다시 뽑은 범위는 세지 못해 값만 보입니다. "; }
  if (cmpRel.state === "ok" && secOk) {
    const sn = cmpRel.snap, un = cmpRel.uni;
    f1 += "섹터 대비 = 그 종목의 5·21거래일 등락률 − 같은 섹터 회사들의 시가총액 가중 등락률(%p, 그 종목도 섹터 값에 들어 있음). 기준 " + (sn.as_of || "–") + " 종가(" + (sn.source ? String(sn.source).split(" — ")[0] : "–") + "), 섹터 분류·시가총액 가중치는 " + (un.as_of || "–") + " 저장본(수집된 S&P 500·나스닥 100 종목 안에서만 계산). "
      + (list.some(x => x.rel && x.rel.out) ? "수집 목록에 없는 " + list.filter(x => x.rel && x.rel.out).map(x => x.sym).join("·") + " 은(는) 섹터만 따로 확인해 저장 일봉의 같은 날짜 종가로 견줬고, 그 종목은 섹터 값에 들어 있지 않습니다. " : "")
      + "ETF 는 섹터 값이 없어 비웁니다. " + Object.keys(whys).map(w => (w === "분류 없음" ? "수집된 목록에 없어 섹터 분류가 없는 종목" : w) + ": " + [...whys[w]].join("·") + ". ").join("");
  } else f1 += cmpRel.state === "failed" ? "섹터 자료(종목 목록·시세 요약 파일)를 읽지 못해 섹터 대비 칸은 비어 있습니다. " : cmpRel.state === "ok" ? "섹터 계산 도구를 불러오지 못해 섹터 대비 칸은 비어 있습니다. " : "섹터 자료를 불러오는 중… ";
  $("cmpRelFoot").textContent = f1 + "지난 값을 계산한 것일 뿐이며 앞으로도 같다는 뜻이 아니고, 매수·매도 추천이 아닙니다.";

  try {   // 표 내보내기(cmpexport.js) — 방금 그린 줄을 그대로 넘긴다
    if (typeof cmpExpGive === "function") cmpExpGive("rel", { scope: "관심종목", n: N, ref: base ? CMP_REL_BASE : null,
      sort: cmpRel.sortKey === "order" ? "내 순서" : ({ beta: "베타", corr: "상관계수", r5: "섹터 대비 5일", r21: "섹터 대비 21일" })[cmpRel.sortKey] + (cmpRel.sortDir < 0 ? " 높은" : " 낮은") + " 순",
      sec: secOk ? { state: "ok", asOf: cmpRel.snap.as_of || null, source: cmpRel.snap.source ? String(cmpRel.snap.source).split(" — ")[0] : "", uniAsOf: cmpRel.uni.as_of || null } : { state: cmpRel.state === "ok" || cmpRel.state === "failed" ? "failed" : "loading" },
      rows: cmpRelSort(list, cmpRel.sortKey, cmpRel.sortDir).map(x => ({ sym: x.sym, p: x.p, bt: x.bt, rel: x.rel, secName: x.rel && x.rel.sector ? secNames[x.rel.sector] || x.rel.sector : "" })) });
  } catch (e) { /* 내보내기 칸이 실패해도 표는 그대로 둔다 */ }

  // ── 표 2: 위에서 고른 종목끼리의 상관계수 ──
  const syms = order.filter(s => cmp.picked.has(s)), t2 = $("cmpCorrTable"), sum = $("cmpCorrSum"), f2 = $("cmpCorrFoot");
  t2.textContent = ""; sum.textContent = ""; $("cmpCorrWrap").hidden = false;
  const vw = cmpRel.corrView, vbar = $("cmpCorrView"); vbar.hidden = true;
  vbar.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.corrv === vw)));
  // 표 내보내기(cmpexport.js kind "corr") — 표를 못 그린 때는 빈 줄을 넘겨 단추를 숨긴다. 직전 기간은 "지금" 보기에서도 쌍 목록 CSV 에 쓰려고 함께 넘긴다
  const give = (c, p) => { try { if (typeof cmpExpGive === "function") cmpExpGive("corr", { scope: "고른 종목", sort: "내 순서", rows: c ? c.syms.map(s => ({ sym: s })) : [], corr: c ? { view: vw, cm: c, pv: p && !p.none ? p : null, noise: cmpCorrNoise(c.n) } : null }); } catch (e) { /* 내보내기 칸이 실패해도 표는 그대로 둔다 */ } };
  if (syms.length < 2) { give(null); $("cmpCorrWrap").hidden = true; sum.textContent = "위에서 종목을 둘 이상 고르면 서로 얼마나 같이 움직였는지 보여 줍니다."; f2.textContent = ""; return; }
  const cm = cmpCorrMatrix(books, syms, N);
  if (cm.short) { give(null); $("cmpCorrWrap").hidden = true; sum.textContent = "고른 종목이 함께 가진 거래일이 " + (cm.n + 1) + "일뿐이라 계산하지 않았습니다(일간 수익률 " + CMP_REL_MIN + "개 이상 필요). 시세 기간이 짧은 종목을 빼 보세요."; f2.textContent = ""; return; }
  vbar.hidden = false;
  const pv = vw === "now" ? null : cmpCorrPrev(books, cm), M = !pv || pv.none ? cm.m : vw === "prev" ? pv.prev : pv.diff;
  if (pv && pv.none) { give(null); $("cmpCorrWrap").hidden = true; sum.textContent = "직전 기간과 견줄 수 있는 종목이 둘이 안 됩니다 — 지금 기간(" + cm.from + " ~ " + cm.to + ") 앞에 수익률 " + cm.n + "개가 더 있어야 합니다. 위의 계산 기간을 줄이거나 종목을 더 골라 보세요."; f2.textContent = ""; return; }
  give(cm, pv || cmpCorrPrev(books, cm));
  const h2 = document.createElement("tr"); h2.appendChild(cell("th", "")); syms.forEach(s => { const th = cell("th", s); th.scope = "col"; h2.appendChild(th); });
  t2.appendChild(document.createElement("thead")).appendChild(h2);
  const b2 = t2.appendChild(document.createElement("tbody"));
  syms.forEach((s, i) => {
    const tr = document.createElement("tr"), th = cell("th", s); th.scope = "row"; tr.appendChild(th);
    syms.forEach((_, j) => {
      if (i === j) { tr.appendChild(cell("td", "–", "self")); return; }
      const v = M[i][j], df = vw === "diff", mk = df && pv.flag[i][j], td = cell("td", df && v != null && +v.toFixed(2) > 0 ? "+" + cmpNum(v) : v != null && +v.toFixed(2) === 0 ? "0.00" : cmpNum(v), "num" + (mk ? " mk" : ""));
      if (df && v != null) td.title = s + "·" + syms[j] + " 직전 " + cmpNum(pv.prev[i][j]) + " → 지금 " + cmpNum(cm.m[i][j]) + (mk ? " (눈금보다 큰 변화)" : "");
      if (v != null) td.style.background = (v >= 0 ? "rgba(127,178,255," : "rgba(242,184,75,") + (Math.min(1, Math.abs(v)) * 0.38).toFixed(3) + ")";   // 파랑 = 같은 방향, 노랑 = 반대 방향, 진할수록 강함
      tr.appendChild(td);
    });
    b2.appendChild(tr);
  });
  const pair = (label, p) => { sum.appendChild(document.createTextNode(label + " ")); sum.appendChild(cell("b", p.a + "·" + p.b + " " + cmpNum(p.v))); };
  if (pv) {
    const ch = (label, x) => { sum.appendChild(document.createTextNode(label + " ")); sum.appendChild(cell("b", x.a + "·" + x.b + " " + cmpNum(x.p) + " → " + cmpNum(x.v))); };
    sum.appendChild(document.createTextNode(pv.pairs === 1 ? "직전 → 지금 " : pv.pairs + "쌍 평균 ")); sum.appendChild(cell("b", cmpNum(pv.avgPrev) + " → " + cmpNum(pv.avgNow)));
    if (pv.pairs > 1) { if (pv.up) { sum.appendChild(document.createTextNode(" · ")); ch("가장 많이 높아진 쌍", pv.up); } if (pv.down) { sum.appendChild(document.createTextNode(" · ")); ch("가장 많이 낮아진 쌍", pv.down); } }
    f2.textContent = (vw === "prev" ? "직전 기간의 상관계수입니다. 파랑이 진할수록 같이, 노랑이 진할수록 반대로 움직였습니다. "
        : "파랑(+) = 전보다 더 같이, 노랑(−) = 전보다 덜 같이. 테두리 = 변화가 큰 칸(" + pv.pairs + "쌍 중 " + pv.marks + "쌍). 숫자는 지금 상관계수 − 직전 상관계수이고, 테두리는 약 95% 어림 눈금을 넘은 곳입니다 — 달라진 것이 없어도 100쌍에 5쌍쯤은 넘고, 크게 출렁인 며칠만으로도 넘을 수 있습니다. ")
      + "직전 기간 " + pv.from + " ~ " + pv.to + " · 지금 기간 " + cm.from + " ~ " + cm.to + ", 일간 수익률 " + cm.n + "개씩(서로 겹치지 않음, 배당 미반영 종가). "
      + (pv.no.length ? pv.no.join("·") + " 은(는) 앞 시세가 모자라 비웠습니다. " : "")
      + "지난 기간의 계산값이며 앞으로도 같다는 뜻이 아니고, 매수·매도 추천이 아닙니다.";
    return;
  }
  if (cm.hi && cm.lo && syms.length > 2) { pair("가장 비슷하게 움직인 쌍", cm.hi); sum.appendChild(document.createTextNode(" · ")); pair("가장 다르게 움직인 쌍", cm.lo); }
  else if (cm.hi) pair("두 종목의 상관계수", cm.hi);
  const noise = cmpCorrNoise(cm.n);
  f2.textContent = "고른 종목이 모두 가진 " + cm.from + " ~ " + cm.to + " 의 일간 수익률 " + cm.n + "개로 계산(배당 미반영 종가). +1 = 늘 같은 방향, 0 = 관계 없음, −1 = 반대 방향. 파랑이 진할수록 같이, 노랑이 진할수록 반대로 움직였습니다. "
    + "표본이 " + cm.n + "개뿐이라 크기가 약 " + noise.toFixed(2) + " 이하인 값은 0 과 구분하기 어렵습니다(어림 눈금). 레버리지 ETF 는 따르는 지수와 거의 같이 움직여 값이 높게 나옵니다. "
    + (syms.length > 6 ? "표가 넓으면 옆으로 밀어 보세요. " : "") + "지난 기간의 계산값이며 앞으로도 같다는 뜻이 아닙니다.";
}

// ───── 24시간 등락 (2026-12-19 개발 작업, 후보 8) ─────
// 버튼을 누를 때만 Stock Relay 커넥터를 부른다: ① 스냅샷(모든 종목의 15분 늦은 마지막 체결가 — 프리·애프터·야간 포함) ② 24시간 전까지의 마지막 5분봉 종가.
// "24시간 등락" = 마지막 체결가 ÷ (기준 시각 − 24시간)까지의 마지막 5분봉 종가 − 1. 기준 시각 T = 받은 종목들의 마지막 체결 시각 중 가장 늦은 것.
// 계산만 하는 cmp24Inner·cmp24Now·cmp24Window·cmp24Bars·cmp24Rows 는 node 로 테스트할 수 있다(이 구역만 잘라서). 예측·추천은 만들지 않는다.
const CMP24_BAR_MS = 5 * 60000, CMP24_DAY_MS = 24 * 3600000, CMP24_FAR_MIN = 180, CMP24_ODD_PCT = 40, CMP24_CHUNK = 15, CMP24_KEEP_MS = 60000;
const cmp24 = { state: "idle", busy: false, rows: null, T: 0, at: 0, calls: 0, msg: "", sort: null };
// 커넥터가 돌려준 값({ok,status,body:"…"} 또는 글자)에서 Alpaca 본문을 꺼낸다. 읽지 못하면 null
function cmp24Inner(payload) {
  const js = v => { if (v && typeof v === "object") return v; try { return JSON.parse(String(v)); } catch (e) { return null; } };
  const o = js(payload); if (!o || o.ok === false) return null;
  if (o.body !== undefined) { if (o.status !== 200) return null; return js(o.body); }
  return o;
}
// 스냅샷 → { 티커: { price, at(ms) } } (마지막 체결가). 하나도 못 읽으면 null
function cmp24Now(payload) {
  const snap = cmp24Inner(payload); if (!snap || typeof snap !== "object") return null;
  const out = {};
  Object.keys(snap).forEach(sym => { const tr = snap[sym] && snap[sym].latestTrade, p = tr ? +tr.p : 0, at = tr ? Date.parse(tr.t) : NaN; if (p > 0 && isFinite(at)) out[sym] = { price: p, at }; });
  return Object.keys(out).length ? out : null;
}
// 기준 시각 T → 24시간 전 봉을 찾을 범위. end = (T − 24시간)까지 끝난 마지막 5분봉의 시작 시각, start = 그 1시간 전, wide = 그 7일 전(주말·휴장용)
function cmp24Window(T) {
  if (!isFinite(T) || T <= 0) return null;
  const endMs = Math.floor((T - CMP24_DAY_MS) / CMP24_BAR_MS) * CMP24_BAR_MS - CMP24_BAR_MS, iso = ms => new Date(ms).toISOString().slice(0, 19) + "Z";
  return { endMs, end: iso(endMs), start: iso(endMs - 3600000), wide: iso(endMs - 7 * CMP24_DAY_MS) };
}
// 봉 응답 → { 티커: { c, t(ms, 봉 시작) } } — 종목마다 가장 늦은 봉 하나. endMs 보다 늦은 봉은 버린다
function cmp24Bars(payload, endMs) {
  const o = cmp24Inner(payload), out = {}; if (!o || !o.bars || typeof o.bars !== "object") return out;
  Object.keys(o.bars).forEach(sym => { (Array.isArray(o.bars[sym]) ? o.bars[sym] : []).forEach(b => { const t = b ? Date.parse(b.t) : NaN, c = b ? +b.c : 0;
    if (!(c > 0) || !isFinite(t) || (endMs != null && t > endMs)) return; if (!out[sym] || t > out[sym].t) out[sym] = { c, t }; }); });
  return out;
}
// 표의 줄. now = cmp24Now 결과, refs = cmp24Bars 결과를 모은 것, T = 기준 시각
// miss: "now"(지금 가격 없음) | "ref"(24시간 전 값 없음) | "" · far: 24시간 전 시각보다 3시간 넘게 앞선 값으로 견줌 · odd: 등락이 ±40% 이상(분할·오류 가능)
function cmp24Rows(syms, now, refs, T) {
  return (syms || []).map(sym => {
    const n = now && now[sym], r = refs && refs[sym];
    if (!n) return { sym, miss: "now", price: null, at: null, ref: null, refAt: null, pct: null, far: false, odd: false };
    if (!r) return { sym, miss: "ref", price: n.price, at: n.at, ref: null, refAt: null, pct: null, far: false, odd: false };
    const refAt = r.t + CMP24_BAR_MS, pct = (n.price / r.c - 1) * 100, gapMin = (T - CMP24_DAY_MS - refAt) / 60000;
    return { sym, miss: "", price: n.price, at: n.at, ref: r.c, refAt, pct, gapMin, far: gapMin > CMP24_FAR_MIN, odd: Math.abs(pct) >= CMP24_ODD_PCT };
  });
}
// 24시간 등락 표 정렬(2026-12-29 02:50 개발 작업): "mine" 내 순서(관심종목 순서 그대로) · "desc" 등락 높은 순 · "asc" 등락 낮은 순.
// 값(pct)이 없는 줄(지금 가격·24시간 전 값 없음)은 늘 맨 뒤에 원래 순서대로, 등락이 같으면 원래 순서. 원래 배열은 바꾸지 않는다. 순위·점수·예측이 아니다
const CMP24_SORTS = [["mine", "내 순서"], ["desc", "오른 순"], ["asc", "내린 순"]], CMP24_SORT_KEY = "cmp-24-sort";
function cmp24SortPick(v) { return CMP24_SORTS.some(o => o[0] === v) ? v : "mine"; }
function cmp24SortRows(rows, mode) {
  const list = (rows || []).map((r, i) => ({ r, i })), m = cmp24SortPick(mode);
  if (m === "mine") return list.map(x => x.r);
  const has = x => x.r && typeof x.r.pct === "number" && isFinite(x.r.pct), dir = m === "asc" ? 1 : -1;
  return list.filter(has).sort((a, b) => (a.r.pct - b.r.pct) * dir || a.i - b.i).concat(list.filter(x => !has(x))).map(x => x.r);
}
function cmp24SortLabel(mode) { const m = cmp24SortPick(mode); return m === "desc" ? "24시간 등락 높은 순" : m === "asc" ? "24시간 등락 낮은 순" : "내 순서"; }
if (typeof module !== "undefined") module.exports = Object.assign(module.exports || {}, { cmp24Inner, cmp24Now, cmp24Window, cmp24Bars, cmp24Rows, cmp24SortPick, cmp24SortRows, cmp24SortLabel, CMP24_SORTS });
// ── 여기까지 계산 함수(화면 없음) ──
const cmp24Kst = (ms, withDay) => { const k = new Date(ms + 9 * 3600000), p = n => String(n).padStart(2, "0"); return (withDay ? p(k.getUTCMonth() + 1) + "/" + p(k.getUTCDate()) + " " : "") + p(k.getUTCHours()) + ":" + p(k.getUTCMinutes()); };
const cmp24Money = v => "$" + v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: v < 10 ? 3 : 2 });
// 비교 탭 등락률 표 아래(#cmpFoot 바로 다음)에 칸을 한 번 만든다. index.html 은 그대로 둔다.
function cmp24Box() {
  const foot = $("cmpFoot"); if (!foot) return null;
  let box = $("cmp24Box");
  if (!box) {
    box = document.createElement("section"); box.id = "cmp24Box"; box.setAttribute("aria-label", "24시간 등락");
    const st = document.createElement("style");
    st.textContent = "#cmp24Box{display:flex;flex-direction:column;gap:10px}#cmp24Box .dsh{margin:8px 0 -2px;font-size:15px}#cmp24Bar{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px}"
      + "#cmp24State{font-size:13px;color:var(--soft);flex:1 1 160px;min-width:0}#cmp24State.warn{color:var(--ma5)}#cmp24State:empty{display:none}#cmp24Wrap[hidden]{display:none}"
      + "#cmp24Table th,#cmp24Table td{white-space:nowrap}#cmp24Table thead th{padding:9px 8px 9px 2px;font-size:11.5px;line-height:1.3;color:var(--soft);vertical-align:bottom}#cmp24Table thead th:first-child{padding-left:12px;width:27%}"
      + "#cmp24Table thead th small,#cmp24Table td small,#cmp24Table tbody th small{display:block;font-family:var(--body);font-size:10.5px;font-weight:400;color:var(--muted);overflow:hidden;text-overflow:ellipsis}"
      + "#cmp24Table td{padding:9px 8px 9px 2px;font-size:12.5px}#cmp24Table td.pct{font-size:13.5px;font-weight:600}#cmp24Table td small.warn{color:var(--ma5)}#cmp24Table td.soft{color:var(--muted);font-family:var(--body);font-size:12px}"
      + "#cmp24Table tbody th .go{padding:9px 4px 9px 12px;flex-wrap:wrap;row-gap:0}#cmp24Table tbody th .go small{flex-basis:100%;padding-left:17px;text-align:left}"
      + "#cmp24Sort{align-self:flex-start;flex-wrap:wrap}#cmp24Sort[hidden]{display:none}#cmp24Sort button{min-height:40px}";
    box.appendChild(st);
    const add = (tag, id, cls, text) => { const x = document.createElement(tag); if (id) x.id = id; if (cls) x.className = cls; if (text != null) x.textContent = text; box.appendChild(x); return x; };
    add("h2", "", "dsh", "24시간 등락");
    const bar = add("div", "cmp24Bar", ""), btn = document.createElement("button"); btn.type = "button"; btn.id = "cmp24Btn"; btn.className = "wbtn on"; btn.textContent = "24시간 등락 받기"; bar.appendChild(btn);
    const stt = document.createElement("span"); stt.id = "cmp24State"; stt.setAttribute("role", "status"); bar.appendChild(stt);
    const srt = add("div", "cmp24Sort", "seg"); srt.hidden = true; srt.setAttribute("role", "group"); srt.setAttribute("aria-label", "24시간 등락 표 순서");
    CMP24_SORTS.forEach(o => { const b = document.createElement("button"); b.type = "button"; b.dataset.c24s = o[0]; b.textContent = o[1]; b.setAttribute("aria-pressed", "false"); srt.appendChild(b); });
    const wrap = add("div", "cmp24Wrap", "tbl"); wrap.hidden = true; wrap.appendChild(Object.assign(document.createElement("table"), { id: "cmp24Table" })).setAttribute("aria-label", "종목별 24시간 등락");
    add("p", "cmp24Foot", "foot");
  }
  // 늘 등락률 표 설명 바로 아래(시장·섹터와 견주기 위). ui.js 가 설명 뒤에 붙이는 "자세히" 버튼(.uimore)이 있으면 그 버튼 다음 — 설명과 버튼 사이에 끼어들지 않는다
  const nx = foot.nextElementSibling, anchor = nx && nx.classList.contains("uimore") ? nx : foot;
  if (box.previousElementSibling !== anchor) anchor.after(box);
  return box;
}
function cmp24Render() {
  if (!cmp.ready || !cmp24Box()) return;
  const cell = (tag, text, cls) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; return x; };
  const btn = $("cmp24Btn"), stt = $("cmp24State"), wrap = $("cmp24Wrap"), tb = $("cmp24Table"), foot = $("cmp24Foot"), srt = $("cmp24Sort");
  if (cmp24.sort == null) { cmp24.sort = "mine"; try { cmp24.sort = cmp24SortPick(localStorage.getItem(CMP24_SORT_KEY)); } catch (e) { /* 저장소를 못 쓰면 내 순서 */ } }
  if (srt) { srt.hidden = !cmp24.rows; srt.querySelectorAll("button[data-c24s]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.c24s === cmp24.sort))); }
  btn.disabled = cmp24.busy; btn.textContent = cmp24.busy ? "받는 중…" : cmp24.rows ? "다시 받기" : "24시간 등락 받기";
  stt.className = cmp24.state === "failed" ? "warn" : "";
  if (cmp24.state === "failed" && typeof tpbPut === "function") { const kept = "아래는 앞서 받은 값입니다."; tpbPut(stt, [cmp24.msg.replace(" " + kept, ""), cmp24.rows ? kept : ""], "다시 눌러 주세요"); } else stt.textContent = cmp24.msg;   // 짧은 안내 + "까닭 보기"(topbar.js)
  const base = "프리마켓·정규장·애프터마켓·야간 거래를 모두 넣어, 지금 가격(15분 늦은 마지막 체결가)을 24시간 전 가격과 견줍니다. 위 표의 \"1일\"(저장된 종가끼리 비교)과 다른 값입니다. 누를 때만 받습니다.";
  // "24시간 등락 표 내보내기"(cmpexport.js "h24", 2026-12-29 02:31 개발 작업): 받은 줄을 그대로 넘긴다. 받기 전에는 빈 줄 → 단추가 숨는다
  const give = rows => { try { if (typeof cmpExpGive === "function") cmpExpGive("h24", { scope: "관심종목", sort: cmp24SortLabel(cmp24.sort), rows: rows || [], h24: { T: cmp24.T, at: cmp24.at, calls: cmp24.calls } }); } catch (e) { /* 내보내기가 실패해도 표는 그대로 */ } };
  if (!cmp24.rows) { wrap.hidden = true; foot.textContent = base + " 매수·매도 추천이 아닙니다."; give(null); return; }
  wrap.hidden = false; tb.textContent = "";
  const hr = document.createElement("tr");
  [["종목", ""], ["지금", "15분 늦음"], ["24시간 전", "5분봉 종가"], ["등락", "24시간"]].forEach(h => { const th = cell("th", h[0]); th.scope = "col"; if (h[1]) th.appendChild(cell("small", h[1])); hr.appendChild(th); });
  tb.appendChild(document.createElement("thead")).appendChild(hr);
  const body = tb.appendChild(document.createElement("tbody"));
  const shown = cmp24SortRows(cmp24.rows, cmp24.sort);   // 고른 순서(내 순서 · 오른 순 · 내린 순). 값 없는 줄은 맨 뒤
  shown.forEach(r => {
    const tr = document.createElement("tr"), th = document.createElement("th"), go = cell("button", null, "go"); th.scope = "row"; go.type = "button"; go.dataset.open = r.sym;
    const dot = document.createElement("i"); dot.style.background = cmpColor(r.sym); go.appendChild(dot); go.appendChild(document.createTextNode(r.sym));
    if (r.at) { const oldDay = cmp24.T - r.at > 12 * 3600000, ses = typeof rtSession === "function" ? (rtSession(r.at) || "").replace("마켓", "").replace("정규장", "정규") : "";   // 좁은 칸이라 짧게: 프리·정규·애프터·야간
      go.appendChild(cell("small", cmp24Kst(r.at, oldDay) + (oldDay || !ses ? "" : " " + ses))); }
    th.appendChild(go); tr.appendChild(th);
    if (r.miss === "now") { const td = cell("td", "지금 가격이 오지 않았습니다", "soft"); td.colSpan = 3; tr.appendChild(td); body.appendChild(tr); return; }
    tr.appendChild(cell("td", cmp24Money(r.price), "num"));
    if (r.miss === "ref") { const td = cell("td", "24시간 전 값 없음", "soft"); td.colSpan = 2; tr.appendChild(td); body.appendChild(tr); return; }
    const ref = cell("td", cmp24Money(r.ref), "num"); if (r.far) ref.appendChild(cell("small", cmp24Kst(r.refAt, true) + " 값", "warn")); tr.appendChild(ref);
    const pc = cell("td", pctText(r.pct), "num pct " + pctTone(r.pct)); if (r.odd) pc.appendChild(cell("small", "분할·오류 가능", "warn")); tr.appendChild(pc);
    body.appendChild(tr);
  });
  const got = cmp24.rows.filter(r => !r.miss), far = got.filter(r => r.far), odd = got.filter(r => r.odd), noNow = cmp24.rows.filter(r => r.miss === "now"), old = got.filter(r => cmp24.T - r.at > 30 * 60000);
  const quiet = cmp24.at - cmp24.T > 60 * 60000;
  foot.textContent = "기준 시각 " + cmp24Kst(cmp24.T, true) + " 한국시간(받은 종목 중 가장 늦은 체결, 15분 늦은 자료)" + (quiet ? " — 그 뒤로 거래가 없어 마지막 거래 시점 기준입니다(장이 닫힌 시간)" : "") + ". "
    + "24시간 전 = " + cmp24Kst(cmp24.T - CMP24_DAY_MS, true) + " 까지 끝난 마지막 5분봉의 종가. 종목 아래 작은 글씨는 마지막 체결의 한국시간과 시간대(프리·정규·애프터·야간)."
    + (far.length ? " 노란 글씨(" + far.map(r => r.sym).join("·") + "): 24시간 전 무렵 거래가 없어 그보다 3시간 넘게 앞선 마지막 값으로 견줬습니다(주말·휴장·거래 드문 종목)." : "")
    + (old.length ? " 마지막 체결이 기준 시각보다 30분 넘게 이른 종목: " + old.map(r => r.sym).join("·") + "." : "")
    + (odd.length ? " ±40% 이상(" + odd.map(r => r.sym).join("·") + ")은 주식 분할이나 자료 오류일 수 있어 확인이 필요합니다(이 표는 분할 미조정 값)." : "")
    + (noNow.length ? " 값이 오지 않은 종목: " + noNow.map(r => r.sym).join("·") + "." : "")
    + (cmp24.sort !== "mine" ? " 줄 순서: " + cmp24SortLabel(cmp24.sort) + "(값이 없는 종목은 맨 뒤, 같으면 내 순서) — 보기 순서일 뿐 순위·점수·예측이 아닙니다." : "")
    + " 출처: Stock Relay 커넥터의 Alpaca 무료 자료(SIP, 15분 지연) · " + cmp24Kst(cmp24.at) + " 에 받음 · 호출 " + cmp24.calls + "번. " + base + " 계산값일 뿐 매수·매도 추천이 아닙니다.";
  give(shown.map(r => Object.assign({}, r)));
}
async function cmp24Load() {
  if (cmp24.busy || !cmp.ready) return;
  if (cmp24.rows && Date.now() - cmp24.at < CMP24_KEEP_MS) { cmp24.msg = "방금 받았습니다(1분 안에는 다시 부르지 않음)."; cmp24Render(); return; }
  const syms = order.filter(s => /^[A-Z][A-Z0-9.\-]{0,9}$/.test(s)).slice(0, 40); if (!syms.length) return;
  cmp24.busy = true; cmp24.state = "loading"; cmp24.msg = "지금 가격을 받는 중…"; cmp24Render();
  let calls = 0;
  try {
    const mcp = window.claude && window.claude.use ? await window.claude.use("mcp") : null;
    if (!mcp) { cmp24.state = "failed"; cmp24.msg = typeof connNone === "function" ? connNone("Stock Relay", "24시간 등락을 받습니다") : "Claude 앱에서 이 화면을 열면 받을 수 있습니다(이 화면에서는 커넥터를 쓸 수 없음)."; return; }
    const pay = r => (r && typeof r.payload === "string" && r.payload ? r.payload : r && Array.isArray(r.content) ? (r.content.filter(c => c && typeof c.text === "string").map(c => c.text).join("\n") || r.payload) : r && r.payload !== undefined ? r.payload : r);
    const call = async path => { calls++; return pay(await mcp.callTool("Stock Relay", "alpaca_probe", { symbol: path })); };
    const q = list => list.map(encodeURIComponent).join(",");
    const a = await call("/v2/stocks/snapshots?symbols=" + q(syms) + "&feed=delayed_sip"), now = cmp24Now(a);
    if (!now) { cmp24.state = "failed"; cmp24.msg = typeof connBad === "function" ? connBad("Stock Relay", a, { what: "지금 가격", again: "'24시간 등락 받기'를 누르면" }) : "지금 가격을 받았지만 읽지 못했습니다. 진단: " + String(typeof a === "string" ? a : JSON.stringify(a)).replace(/\s+/g, " ").slice(0, 80); return; }
    const T = Math.max.apply(null, Object.keys(now).map(s => now[s].at)), w = cmp24Window(T), have = syms.filter(s => now[s]), refs = {};
    cmp24.msg = "24시간 전 가격을 받는 중…"; cmp24Render();
    for (let i = 0; i < have.length; i += CMP24_CHUNK) {   // ① 24시간 전 직전 1시간의 5분봉을 여러 종목 한 번에
      try { Object.assign(refs, cmp24Bars(await call("/v2/stocks/bars?symbols=" + q(have.slice(i, i + CMP24_CHUNK)) + "&timeframe=5Min&adjustment=split&feed=sip&limit=1000&sort=desc&start=" + w.start + "&end=" + w.end), w.endMs)); } catch (e) { if (e && /consent|denied|cancel|not_granted|policy|not_connected|reauth/.test(String(e.code || ""))) throw e; }
    }
    const left = have.filter(s => !refs[s]).slice(0, 16);   // ② 그 1시간에 거래가 없던 종목(주말·휴장·거래 드문 종목)은 종목마다 그 앞 마지막 봉 1개
    for (let i = 0; i < left.length; i += 4) await Promise.all(left.slice(i, i + 4).map(async s => {
      try { Object.assign(refs, cmp24Bars(await call("/v2/stocks/bars?symbols=" + encodeURIComponent(s) + "&timeframe=5Min&adjustment=split&feed=sip&limit=1&sort=desc&start=" + w.wide + "&end=" + w.end), w.endMs)); } catch (e) {}
    }));
    cmp24.rows = cmp24Rows(syms, now, refs, T); cmp24.T = T; cmp24.at = Date.now(); cmp24.calls = calls; cmp24.state = "ok";
    const n = cmp24.rows.filter(r => !r.miss).length;
    cmp24.msg = cmp24Kst(cmp24.at) + " 한국시간에 받음 · " + syms.length + "개 중 " + n + "개 계산";
  } catch (e) {
    const c = e && e.code ? String(e.code) : ""; cmp24.state = "failed";
    cmp24.msg = typeof connWhy === "function" && c ? connWhy("Stock Relay", e, { again: "다시 누르면", tail: cmp24.rows ? "아래는 앞서 받은 값입니다." : "" }) : c === "server_not_connected" ? "Stock Relay 커넥터가 연결돼 있지 않아 받지 못했습니다." : c === "needs_reauth" ? "Stock Relay 연결이 만료됐습니다. Claude 의 커넥터 설정에서 다시 연결해 주세요." : /consent|denied|cancel|not_granted/.test(c) ? "허용하지 않아 받지 않았습니다. 다시 누르면 또 물어봅니다." : "받지 못했습니다 (" + (c || "코드 없음") + "). 잠시 뒤 다시 눌러 주세요." + (cmp24.rows ? " 아래는 앞서 받은 값입니다." : "");
  } finally { cmp24.busy = false; try { cmp24Render(); } catch (e) {} }
}

// ───── 낙폭·변동성 (2026-12-19 22:12 개발 작업) ─────
// 저장된 확정 일봉 종가(분할 조정·배당 미반영)로 종목마다 ① 기간 최고 종가 대비 지금 위치 ② 기간 안 최대 낙폭(고점 → 저점, 회복 여부)
// ③ 일간 수익률 변동성(연환산) ④ 가장 크게 내린 날·오른 날을 계산한다. 지난 기간의 계산값일 뿐 예측·추천이 아니다.
// 계산만 하는 cmpDdRows·cmpDrawdown·cmpDdSort 는 node 로 테스트할 수 있다(이 구역만 잘라서).
const CMP_DD_CHOICES = [63, 126, 252, 0], CMP_DD_N = 252, CMP_DD_MIN = 20;   // 거래일 수(0 = 저장된 전체), 일간 수익률이 이보다 적으면 "표본 부족"
const cmpDd = { n: CMP_DD_N, sortKey: "order", sortDir: -1 };
function cmpDdPickN(v) { const n = Number(v); return v !== null && v !== "" && CMP_DD_CHOICES.indexOf(n) >= 0 ? n : CMP_DD_N; }
// 확정된 줄만: 버튼으로 붙인 장중 봉(live)·종가가 없거나 0 이하인 줄은 뺀다. rows 는 오래된 날이 앞
function cmpDdRows(rows) { return (Array.isArray(rows) ? rows : []).filter(r => r && !r.live && typeof r.d === "string" && isFinite(r.c) && r.c > 0); }
// 마지막 n+1 일(n = 0 이면 전체)의 종가로 계산. 값은 % 단위
function cmpDrawdown(rows, n, min = CMP_DD_MIN) {
  let R = cmpDdRows(rows);
  if (n && R.length > n + 1) R = R.slice(-(n + 1));
  const nRet = Math.max(0, R.length - 1);
  if (nRet < min) return { short: true, n: nRet, from: R.length ? R[0].d : null, to: R.length ? R[R.length - 1].d : null };
  let peak = R[0], runPeak = R[0], ddMin = 0, ddPeak = R[0], ddTrough = R[0];
  const rets = [];
  let worst = null, up = null;
  for (let i = 1; i < R.length; i++) {
    const ret = R[i].c / R[i - 1].c - 1; rets.push(ret);
    if (!worst || ret < worst.r) worst = { r: ret, d: R[i].d };
    if (!up || ret > up.r) up = { r: ret, d: R[i].d };
    if (R[i].c > runPeak.c) runPeak = R[i];
    const dd = R[i].c / runPeak.c - 1;
    if (dd < ddMin) { ddMin = dd; ddPeak = runPeak; ddTrough = R[i]; }
    if (R[i].c >= peak.c) peak = R[i];
  }
  let rec = null;   // 최대 낙폭 뒤 그 고점 종가를 처음 다시 넘긴(같거나 높은) 날
  if (ddMin < 0) { const k = R.indexOf(ddTrough); for (let i = k + 1; i < R.length; i++) if (R[i].c >= ddPeak.c) { rec = R[i].d; break; } }
  const mean = rets.reduce((a, x) => a + x, 0) / rets.length;
  const sd = Math.sqrt(rets.reduce((a, x) => a + (x - mean) * (x - mean), 0) / (rets.length - 1));
  const last = R[R.length - 1];
  return { short: false, n: nRet, from: R[0].d, to: last.d, last: last.c,
    peak: { d: peak.d, c: peak.c }, fromPeak: (last.c / peak.c - 1) * 100,
    mdd: ddMin < 0 ? { pct: ddMin * 100, peakD: ddPeak.d, peakC: ddPeak.c, troughD: ddTrough.d, troughC: ddTrough.c, rec, need: rec ? null : (ddPeak.c / last.c - 1) * 100 } : null,
    vol: sd * Math.sqrt(252) * 100, worst: { d: worst.d, pct: worst.r * 100 }, best: { d: up.d, pct: up.r * 100 } };
}
// x.fp 가 있으면 "고점 대비"는 그 값(지금 가격 기준, cddBasisRow)으로 견준다.
// 줄 세우기: key = order(내 순서) | fromPeak | mdd | vol | worst. 값이 없는 줄은 항상 아래. dir −1 = 큰 값이 위
function cmpDdSort(list, key, dir) {
  const val = x => !x.dd || x.dd.short ? null : key === "fromPeak" ? (x.fp != null ? x.fp : x.dd.fromPeak) : key === "mdd" ? (x.dd.mdd ? x.dd.mdd.pct : 0) : key === "vol" ? x.dd.vol : key === "worst" ? x.dd.worst.pct : null;
  return list.map((x, i) => ({ x, i })).sort((a, b) => {
    if (key === "order") return a.i - b.i;
    const va = val(a.x), vb = val(b.x);
    if (va == null || vb == null) return va == null ? (vb == null ? a.i - b.i : 1) : -1;
    return (va - vb) * dir || a.i - b.i;
  }).map(o => o.x);
}
if (typeof module !== "undefined") module.exports = Object.assign(module.exports || {}, { cmpDdPickN, cmpDdRows, cmpDrawdown, cmpDdSort });

// ───── 아래 두 표(낙폭·변동성 · 월별 수익률 견주기)의 종목 범위 (2026-12-20 00:10 개발 작업, 23:50 회차 남은 일 ③) ─────
// "관심종목 전체"(예전 그대로) 또는 "위에서 고른 종목"(비교 차트 위 종목 버튼으로 고른 것). 두 표가 같은 값을 쓰고, 이 기기에 기억한다(localStorage "cmp-tbl-scope").
// 계산만 하는 cmpScopePick·cmpScopeSyms 는 node 로 require 해서 테스트할 수 있다.
const CMP_SCOPE_KEY = "cmp-tbl-scope";
let cmpScope = "all";
function cmpScopePick(v) { return v === "picked" ? "picked" : "all"; }
// ord: 내 순서, picked: Set|배열|null, scope: "all"|"picked", has(sym): 시세가 있는지 → 보일 종목(내 순서 그대로)
function cmpScopeSyms(ord, picked, scope, has) {
  const ok = typeof has === "function" ? has : () => true, set = picked instanceof Set ? picked : new Set(Array.isArray(picked) ? picked : []);
  const base = (Array.isArray(ord) ? ord : []).filter(s => ok(s));
  return cmpScopePick(scope) === "picked" ? base.filter(s => set.has(s)) : base;
}
if (typeof module !== "undefined") module.exports = Object.assign(module.exports || {}, { cmpScopePick, cmpScopeSyms });
// 화면용: 지금 범위의 종목 · 범위 이름 · 범위 고르기 버튼 줄 · 비었을 때 안내
const cmpScopeNow = () => cmpScopeSyms(order, cmp.picked, cmpScope, s => books[s] && books[s].rows);
const cmpScopeName = () => cmpScope === "picked" ? "위에서 고른 종목" : "관심종목";
const CMP_SCOPE_EMPTY = "위에서 고른 종목이 없습니다. 비교 차트 위 종목 버튼을 눌러 고르거나 '관심종목 전체'를 누르세요.";
function cmpScopeSeg(id, label) {
  const seg = document.createElement("div"); seg.id = id; seg.className = "seg cmpscope"; seg.setAttribute("role", "group"); seg.setAttribute("aria-label", label + " 표에 보일 종목");
  [["all", "관심종목 전체"], ["picked", "위에서 고른 종목"]].forEach(o => { const b = document.createElement("button"); b.type = "button"; b.dataset.cscope = o[0]; b.dataset.label = o[1]; b.textContent = o[1]; seg.appendChild(b); });
  if (!document.getElementById("cmpScopeCss")) { const st = document.createElement("style"); st.id = "cmpScopeCss";
    st.textContent = ".seg.cmpscope{align-self:flex-start;flex-wrap:wrap;max-width:100%}.seg.cmpscope button{min-height:36px}.seg.cmpscope button small{font-size:11px;margin-left:4px;opacity:.75}"; document.head.appendChild(st); }
  return seg;
}
function cmpScopePaint() {   // 두 표의 범위 버튼을 지금 값·종목 수로 맞춘다(값은 textContent)
  const all = cmpScopeSyms(order, cmp.picked, "all", s => books[s] && books[s].rows).length, pk = cmpScopeSyms(order, cmp.picked, "picked", s => books[s] && books[s].rows).length;
  document.querySelectorAll("[data-cscope]").forEach(b => { const n = b.dataset.cscope === "picked" ? pk : all; b.setAttribute("aria-pressed", String(b.dataset.cscope === cmpScope));
    b.textContent = b.dataset.label; const sm = document.createElement("small"); sm.textContent = n + "개"; b.appendChild(sm); });
}
try { cmpScope = cmpScopePick(localStorage.getItem(CMP_SCOPE_KEY)); } catch (e) { cmpScope = "all"; }
if (typeof document !== "undefined") document.addEventListener("click", e => {
  const b = e.target.closest("[data-cscope]"); if (!b) return;
  cmpScope = cmpScopePick(b.dataset.cscope); try { localStorage.setItem(CMP_SCOPE_KEY, cmpScope); } catch (e2) { /* 기억 못 해도 동작 */ }
  try { cmpDdRender(); } catch (e2) {} try { if (typeof cmpMonRender === "function") cmpMonRender(); } catch (e2) {} try { cmpScopePaint(); } catch (e2) {}
});
// ── 여기까지 계산 함수(화면 없음) ──
// 날짜: 마지막 날과 같은 해면 MM/DD, 다르면 YY/MM/DD
const cmpDdDay = (d, ref) => !d ? "–" : d.slice(0, 4) === String(ref || "").slice(0, 4) ? d.slice(5).replace("-", "/") : d.slice(2).replace(/-/g, "/");
const cmpDdPct = (v, d = 1) => v == null || !isFinite(v) ? "–" : (v < 0 ? "\u2212" : v > 0 ? "+" : "") + Math.abs(v).toFixed(d) + "%";
const cmpDdSpanName = n => n === 63 ? "3개월" : n === 126 ? "6개월" : n === 252 ? "1년" : "전체";
// 비교 탭 맨 아래("시장·섹터와 견주기" 다음)에 칸을 한 번 만든다. index.html 은 그대로 둔다.
function cmpDdBox() {
  const foot = $("cmpFoot"); if (!foot) return null;
  let box = $("cmpDdBox");
  if (!box) {
    try { cmpDd.n = cmpDdPickN(localStorage.getItem("cmp-dd-n")); } catch (e) { cmpDd.n = CMP_DD_N; }   // 이 기기에 남겨 둔 기간
    box = document.createElement("section"); box.id = "cmpDdBox"; box.setAttribute("aria-label", "낙폭·변동성");
    const st = document.createElement("style");
    st.textContent = "@media (max-width:379px){#cmpTable .go{padding-left:8px;gap:4px}#cmpDdBox #cmpDdTable td small.cddc{white-space:normal;margin-left:0}}#cmpDdBox{display:flex;flex-direction:column;gap:10px}#cmpDdBox .dsh{margin:8px 0 -2px;font-size:15px}#cmpDdSpan,#cmpDdBasis{align-self:flex-start}#cmpDdNow{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px}#cmpDdNow[hidden]{display:none}#cmpDdNow span{font-size:13px;color:var(--soft);flex:1 1 170px;min-width:0;overflow-wrap:anywhere}#cmpDdNow span.warn{color:var(--ma5)}#cmpDdNow .tpbfs{color:inherit}#cmpDdNow:has(>.tpbfold){align-items:flex-start}#cmpDdNow span .tpbfl{flex:1 1 100%;font-size:12px}#cmpDdNow button{min-height:40px}#cmpDdSpan button,#cmpDdBasis button{min-height:36px}"
      + "#cmpDdTable th,#cmpDdTable td{white-space:nowrap}#cmpDdTable thead th{padding:0;vertical-align:bottom}#cmpDdTable thead th button{width:100%;padding:9px 6px 9px 2px;font-size:11.5px;line-height:1.3;text-align:right;color:var(--soft);white-space:normal;min-height:44px}"
      + "#cmpDdTable thead th:first-child{width:22%}#cmpDdTable thead th:first-child button{text-align:left;padding-left:12px}#cmpDdTable thead th button span{display:block}#cmpDdTable thead th button small{display:block;font-size:10.5px;font-weight:400;color:var(--muted)}"
      + "#cmpDdTable thead th[aria-sort] button span{color:var(--ink);font-weight:600}#cmpDdTable tbody th .go{padding:9px 2px 9px 12px;flex-wrap:wrap;row-gap:0}#cmpDdTable tbody th .go small{flex-basis:100%;padding-left:17px;text-align:left;font-size:10.5px;font-weight:400;color:var(--muted)}"
      + "#cmpDdTable td{padding:9px 6px 9px 2px;font-size:13px;vertical-align:top}#cmpDdTable td small{display:block;font-family:var(--body);font-size:10.5px;font-weight:400;color:var(--muted);white-space:normal;line-height:1.3}"
      + "#cmpDdTable td small.warn{color:var(--ma5)}#cmpDdTable td small.cddn{color:var(--ma20);white-space:nowrap;margin-left:-14px}#cmpDdTable td small.cddc{white-space:nowrap;margin-left:-14px}#cmpDdTable td.soft{color:var(--muted);font-family:var(--body);font-size:12px;white-space:normal}";
    box.appendChild(st);
    const add = (tag, id, cls, text) => { const x = document.createElement(tag); if (id) x.id = id; if (cls) x.className = cls; if (text != null) x.textContent = text; box.appendChild(x); return x; };
    add("h2", "", "dsh", "낙폭·변동성 (지난 기간)");
    const seg = add("div", "cmpDdSpan", "seg"); seg.setAttribute("role", "group"); seg.setAttribute("aria-label", "낙폭·변동성 계산 기간");
    CMP_DD_CHOICES.forEach(n => { const b = document.createElement("button"); b.type = "button"; b.dataset.ddn = String(n); b.textContent = cmpDdSpanName(n); seg.appendChild(b); });
    box.appendChild(cmpScopeSeg("cmpDdScope", "낙폭·변동성"));
    try { cddBasis = cddBasisPick(localStorage.getItem(CDD_BASIS_KEY)); } catch (e) { cddBasis = "close"; }
    const bs = add("div", "cmpDdBasis", "seg"); bs.setAttribute("role", "group"); bs.setAttribute("aria-label", "고점 대비를 무엇으로 셀지");
    [["close", "마지막 종가로"], ["now", "지금 가격으로"]].forEach(x => { const b = document.createElement("button"); b.type = "button"; b.dataset.ddb = x[0]; b.textContent = x[1]; bs.appendChild(b); });
    const nb = add("div", "cmpDdNow"), nbtn = document.createElement("button"); nb.hidden = true; nbtn.type = "button"; nbtn.id = "cmpDdNowBtn"; nbtn.className = "wbtn"; nbtn.textContent = "지금 새로 받기"; nb.appendChild(nbtn);
    const nst = document.createElement("span"); nst.id = "cmpDdNowState"; nst.setAttribute("role", "status"); nb.appendChild(nst);
    add("p", "cmpDdSum", "foot");
    add("div", "cmpDdWrap", "tbl").appendChild(Object.assign(document.createElement("table"), { id: "cmpDdTable" })).setAttribute("aria-label", "종목별 고점 대비·최대 낙폭·변동성·가장 크게 내린 날");
    add("p", "cmpDdFoot", "foot");
  }
  const rel = $("cmpRelBox"), anchor = rel || $("cmp24Box") || foot;   // 늘 맨 아래 칸 다음
  if (box.previousElementSibling !== anchor) anchor.after(box);
  return box;
}
function cmpDdRender() {
  if (!cmp.ready || !cmpDdBox()) return;
  const cell = (tag, text, cls) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; return x; };
  const N = cmpDd.n, t = $("cmpDdTable"); t.textContent = "";
  document.querySelectorAll("#cmpDdSpan button").forEach(b => b.setAttribute("aria-pressed", String(+b.dataset.ddn === N)));
  const hr = document.createElement("tr");
  [["order", "종목", ""], ["fromPeak", "고점 대비", cddBasis === "now" ? "지금 가격" : "마지막 종가"], ["mdd", "최대 낙폭", "고점→저점"], ["vol", "변동성", "연환산"], ["worst", "최악의 하루", "종가 기준"]].forEach(h => {
    const th = cell("th"), bt = cell("button"), on = cmpDd.sortKey === h[0] && h[0] !== "order"; th.scope = "col"; bt.type = "button"; bt.dataset.dsort = h[0];
    bt.appendChild(cell("span", h[1] + (on ? (cmpDd.sortDir > 0 ? " ▲" : " ▼") : ""))); if (h[2]) bt.appendChild(cell("small", h[2]));
    bt.setAttribute("aria-label", h[0] === "order" ? "내 순서로 되돌리기" : h[1] + " 순으로 정렬");
    if (on) th.setAttribute("aria-sort", cmpDd.sortDir > 0 ? "ascending" : "descending");
    th.appendChild(bt); hr.appendChild(th); });
  t.appendChild(document.createElement("thead")).appendChild(hr);
  const tb = t.appendChild(document.createElement("tbody"));
  const at = Date.now(), list = cmpScopeNow().map(s => cddBasisRow(s, cmpDrawdown(books[s].rows, N), cddNowGet(s), at, cddBasis));
  document.querySelectorAll("#cmpDdBasis button").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.ddb === cddBasis)));
  cddTblKey = cddTblKeyOf(); cddBarPaint();
  try { cmpScopePaint(); } catch (e) { /* 범위 버튼 글자만 못 맞춤 */ }
  const shorts = [], shorter = [], periods = {}, nows = [], jumps = [], noNow = [];
  cmpDdSort(list, cmpDd.sortKey, cmpDd.sortDir).forEach(row => {
    const s = row.sym, d = row.dd, tr = document.createElement("tr"), th = document.createElement("th"); th.scope = "row";
    const go = cell("button", null, "go"); go.type = "button"; go.dataset.open = s;
    const dot = document.createElement("i"); dot.style.background = cmpColor(s); go.appendChild(dot); go.appendChild(document.createTextNode(s));
    if (books[s].type === "etf") go.appendChild(cell("em", "ETF"));
    if (!d.short) go.appendChild(cell("small", d.n + "일"));
    th.appendChild(go); tr.appendChild(th);
    if (d.short) { shorts.push(s + " " + d.n + "개"); const td = cell("td", "표본 부족(일간 수익률 " + d.n + "개)", "soft"); td.colSpan = 4; tr.appendChild(td); tb.appendChild(tr); return; }
    if (N && d.n < N) shorter.push(s + " " + d.n + "일");
    const k = d.from + " ~ " + d.to; (periods[k] = periods[k] || []).push(s);
    const nw = row.nw, byNow = row.fp != null, main = byNow ? row.fp : d.fromPeak;   // byNow: 큰 글자가 지금 가격 기준
    const td1 = cell("td", cmpDdPct(main), "num " + (main < 0 ? "down" : "")); td1.appendChild(cell("small", main < 0 ? "고점 " + cmpDdDay(d.peak.d, d.to) : byNow ? "고점 이상" : "기간 최고 종가", main < 0 && d.peak.d.slice(0, 4) !== d.to.slice(0, 4) ? "cddc" : ""));   // 해가 붙은 긴 날짜는 한 줄로
    if (nw && nw.jump) jumps.push(s); else if (nw) { nows.push(nw); td1.appendChild(cell("small", byNow ? "종가 " + cmpDdPct(d.fromPeak) : "지금 " + cmpDdPct(nw.fromPeak), byNow ? "cddc" : "cddn")); }
    if (cddBasis === "now" && !byNow) { noNow.push(s); td1.appendChild(cell("small", "종가 기준", "warn")); }
    const m = d.mdd, td2 = cell("td", m ? cmpDdPct(m.pct) : "0.0%", "num " + (m ? "down" : ""));
    if (m) { td2.appendChild(cell("small", cmpDdDay(m.peakD, d.to) + "→\u200b" + cmpDdDay(m.troughD, d.to))); td2.appendChild(cell("small", m.rec ? "회복 " + cmpDdDay(m.rec, d.to) : "회복 전", m.rec ? "" : "warn")); if (byNow && nw.deeper) td2.appendChild(cell("small", "지금 더 깊음", "warn")); }
    else td2.appendChild(cell("small", "내린 적 없음"));
    const td3 = cell("td", d.vol.toFixed(0) + "%", "num");
    const td4 = cell("td", cmpDdPct(d.worst.pct), "num down"); td4.appendChild(cell("small", cmpDdDay(d.worst.d, d.to)));
    [td1, td2, td3, td4].forEach(x => tr.appendChild(x)); tb.appendChild(tr);
  });
  const ok = list.filter(x => !x.dd.short), sum = $("cmpDdSum");
  if (ok.length) {
    const deep = ok.slice().sort((a, b) => (a.dd.mdd ? a.dd.mdd.pct : 0) - (b.dd.mdd ? b.dd.mdd.pct : 0))[0], calm = ok.slice().sort((a, b) => a.dd.vol - b.dd.vol)[0], open = ok.filter(x => x.dd.mdd && !x.dd.mdd.rec);
    sum.textContent = cmpScopeName() + " " + ok.length + "개 · 최근 " + cmpDdSpanName(N) + (N ? "(" + N + "거래일)" : "") + " · 가장 깊었던 낙폭 " + deep.sym + " " + cmpDdPct(deep.dd.mdd ? deep.dd.mdd.pct : 0) + " · 가장 덜 출렁인 종목 " + calm.sym + " 연 " + calm.dd.vol.toFixed(0) + "%"
      + (open.length ? " · 최대 낙폭에서 아직 회복 전: " + open.map(x => x.sym + "(고점까지 +" + x.dd.mdd.need.toFixed(1) + "%)").join(", ") : " · 모든 종목이 최대 낙폭에서 회복함");
    if (cddBasis === "now") sum.textContent = (nows.length ? "\"고점 대비\"는 지금 가격 기준 " + nows.length + "개" + (noNow.length ? (jumps.length ? ", 지금 가격이 없거나 종가와 " + CDD_NOW_JUMP + "% 넘게 달라 종가 기준 " : ", 지금 가격이 없어 종가 기준 ") + noNow.length + "개(" + noNow.join(", ") + ")" : "") : "쓸 수 있는 지금 가격이 없어 \"고점 대비\"도 모두 마지막 종가 기준") + " · " + sum.textContent;
  } else sum.textContent = cmpScope === "picked" && !list.length ? CMP_SCOPE_EMPTY : "계산할 수 있는 종목이 없습니다.";
  const ddWrap = $("cmpDdWrap"); if (ddWrap) ddWrap.hidden = !list.length;   // 보일 종목이 없으면 머리글만 남은 빈 표를 숨김
  try {   // 표 내보내기(cmpexport.js) — 방금 그린 줄을 그대로 넘긴다
    if (typeof cmpExpGive === "function") cmpExpGive("dd", { scope: cmpScopeName(), span: cmpDdSpanName(N) + (N ? "(" + N + "거래일)" : ""),
      sort: cmpDd.sortKey === "order" ? "내 순서" : ({ fromPeak: "고점 대비", mdd: "최대 낙폭", vol: "변동성", worst: "최악의 하루" })[cmpDd.sortKey] + (cmpDd.sortKey === "vol" ? (cmpDd.sortDir < 0 ? " 높은" : " 낮은") : cmpDd.sortDir < 0 ? " 덜 내린" : " 많이 내린") + " 순",
      rows: cmpDdSort(list, cmpDd.sortKey, cmpDd.sortDir).map(x => ({ sym: x.sym, date: x.dd.to, dd: x.dd, nw: x.nw, byNow: x.fp != null })) });
  } catch (e) { /* 내보내기 칸이 실패해도 표는 그대로 둔다 */ }
  const pk = Object.keys(periods);
  $("cmpDdFoot").textContent = "저장된 확정 일봉 종가(분할 조정, 배당 미반영)로 계산. " + (pk.length ? "기간: " + (pk.length === 1 ? pk[0] : pk.map(k => periods[k].join("·") + " " + k).join(" / ")) + ". " : "")
    + (shorter.length ? "시세가 고른 기간보다 짧아 가진 만큼만 쓴 종목: " + shorter.join(", ") + ". " : "") + (shorts.length ? "일간 수익률이 " + CMP_DD_MIN + "개보다 적어 뺀 종목: " + shorts.join(", ") + ". " : "")
    + (nows.length ? (cddBasis === "now" ? "'고점 대비' 큰 숫자" : "파란 '지금'") + " = 받아 둔 지금 가격 ÷ 기간 최고 종가 − 1(" + nows.length + "개 종목, " + cddHm(Math.min(...nows.map(x => x.at))) + "~" + cddHm(Math.max(...nows.map(x => x.at))) + " 한국시간 값, " + (nows.every(x => x.live) ? "실시간 참고 호가" : nows.some(x => x.live) ? "15분 늦은 체결가·실시간 참고 호가 섞임" : "15분 늦은 체결가") + "). 지금 가격은 차트·관심종목 탭, 그리고 여기서 '지금 가격으로'를 골랐을 때 1분마다 새로 받고, 마감 전 값이라 바뀝니다. '고점 대비' 정렬은 " + (cddBasis === "now" ? "지금 가격 기준(없는 종목은 마지막 종가)" : "마지막 종가 기준") + ". " : "")
    + (jumps.length ? "지금 가격이 마지막 종가와 " + CDD_NOW_JUMP + "% 넘게 달라(분할 여부 미확인) '지금'을 뺀 종목: " + jumps.join(", ") + ". " : "")
    + (cddBasis === "now" ? "종가 기준 " : "") + "고점 대비 = 마지막 종가 ÷ 기간 최고 종가 − 1. 최대 낙폭 = 기간 안에서 앞선 최고 종가부터 그 뒤 가장 낮은 종가까지 내린 비율(가장 큰 것 하나), '회복'은 그 뒤 처음으로 그 고점 종가 이상으로 마감한 날. "
    + "변동성 = 일간 수익률 표준편차 × √252(1년 거래일 수) — 40% 면 1년에 위아래로 약 40% 안팎 출렁이는 정도였다는 뜻의 어림값. 최악의 하루 = 전일 종가 대비 가장 크게 내린 날. "
    + "장중 고가·저가가 아니라 종가만 보므로 장중 낙폭은 더 클 수 있습니다. 레버리지 ETF 는 따르는 지수보다 크게 나옵니다. 머리글을 누르면 그 값 순서로 줄을 세웁니다(좋고 나쁨의 순위가 아님). 지난 기간의 계산값이며 앞으로도 같다는 뜻이 아니고, 매수·매도 추천이 아닙니다.";
}

// ───── 차트 탭: 지금 보는 종목의 낙폭·변동성 한 칸 (2026-12-19 22:31 개발 작업, 22:12 회차 남은 일 ①) ─────
// 비교 탭 표와 같은 계산(cmpDrawdown)·같은 기간(비교 탭에서 고른 기간, 이 기기에 기억)을 쓴다. 차트 탭 지표 표(#stats) 설명 아래에 칸을 만든다.
// 같은 기간 QQQ(나스닥 100 추종 ETF) 값이 있으면 견줌 줄을 붙인다. 값은 모두 textContent 로. 지난 기간 계산값일 뿐 예측·추천이 아니다.
// 계산만 하는 cddText 는 node 로 테스트할 수 있다: (종목, 계산 결과, 기간 n, 견줄 QQQ 결과 또는 null) → {head, lines[], warn}
const cddMoney = v => "$" + Number(v).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
function cddText(sym, d, n, ref) {
  const span = cmpDdSpanName(n) + (n ? "(" + n + "거래일)" : "");
  if (!d || d.short) return { head: "낙폭·변동성 · 최근 " + span, lines: ["표본 부족 — 일간 수익률 " + (d ? d.n : 0) + "개(" + CMP_DD_MIN + "개 이상이어야 계산)"], warn: false };
  const day = x => cmpDdDay(x, d.to), m = d.mdd, lines = [];
  lines.push("고점 대비 " + cmpDdPct(d.fromPeak) + (d.fromPeak < 0 ? " — 기간 최고 종가 " + cddMoney(d.peak.c) + "(" + day(d.peak.d) + ") 대비 " + day(d.to) + " 종가 " + cddMoney(d.last) : " — " + day(d.to) + " 종가가 기간 최고 종가"));
  lines.push(m ? "최대 낙폭 " + cmpDdPct(m.pct) + " — " + day(m.peakD) + " " + cddMoney(m.peakC) + " → " + day(m.troughD) + " " + cddMoney(m.troughC) + (m.rec ? ", " + day(m.rec) + "에 회복" : ", 회복 전(그 고점까지 +" + m.need.toFixed(1) + "%)") : "최대 낙폭 없음 — 기간 안에 앞선 최고 종가 아래로 마감한 날이 없음");
  lines.push("변동성 연 " + d.vol.toFixed(0) + "% · 최악의 하루 " + cmpDdPct(d.worst.pct) + "(" + day(d.worst.d) + ") · 최고의 하루 " + cmpDdPct(d.best.pct) + "(" + day(d.best.d) + ")");
  if (ref && !ref.short && sym !== "QQQ") lines.push("같은 기간 QQQ: 고점 대비 " + cmpDdPct(ref.fromPeak) + " · 최대 낙폭 " + cmpDdPct(ref.mdd ? ref.mdd.pct : 0) + " · 변동성 연 " + ref.vol.toFixed(0) + "%" + (ref.vol > 0 ? " (이 종목 변동성은 QQQ 의 " + (d.vol / ref.vol).toFixed(1) + "배)" : "") + (ref.from !== d.from || ref.to !== d.to ? " · QQQ 기간 " + ref.from + " ~ " + ref.to : ""));
  return { head: "낙폭·변동성 · 최근 " + span + " · " + d.from + " ~ " + d.to + "(" + d.n + "일)", lines, warn: !!(m && !m.rec) };
}
if (typeof module !== "undefined") module.exports = Object.assign(module.exports || {}, { cddText });
// 지금 가격 기준 고점 대비 (2026-12-22 개발 작업): watchnow.js 가 이미 받아 둔 지금 가격 g({price, at, live})를 같은 기간 최고 종가와 견준다. 커넥터를 새로 부르지 않는다.
// d = cmpDrawdown 결과. 값이 없거나 6시간 넘게 묵었으면 null(종가 줄만 보임). 마지막 종가와 40% 넘게 다르면(분할일 수 있음, 고정 규칙 3-5) 계산하지 않고 jump 만 알린다.
// → {ref, at, live, jump} 또는 {…, fromPeak(%), diff(종가 기준과의 차이 %p), need(고점까지 필요한 % | null), fromLow(최대 낙폭 저점 종가 대비 % | null), deeper(기간 최대 낙폭보다 깊은지)}
const CDD_NOW_KEEP = 6 * 3600000, CDD_NOW_JUMP = 40;
function cddNow(d, g, now) {
  if (!d || d.short || !g || !(g.price > 0) || !isFinite(g.price) || !(g.at > 0) || now - g.at > CDD_NOW_KEEP) return null;
  const out = { ref: g.price, at: g.at, live: !!g.live, jump: Math.abs(g.price / d.last - 1) * 100 > CDD_NOW_JUMP };
  if (out.jump) return out;
  out.fromPeak = (g.price / d.peak.c - 1) * 100; out.diff = out.fromPeak - d.fromPeak;
  out.need = g.price < d.peak.c ? (d.peak.c / g.price - 1) * 100 : null;
  out.fromLow = d.mdd ? (g.price / d.mdd.troughC - 1) * 100 : null;
  out.deeper = out.fromPeak < (d.mdd ? d.mdd.pct : 0);
  return out;
}
const cddHm = ms => { const k = new Date(ms + 9 * 3600000), p = v => String(v).padStart(2, "0"); return p(k.getUTCHours()) + ":" + p(k.getUTCMinutes()); };
function cddNowText(r) {   // 차트 탭 칸의 "지금" 한 줄
  if (!r) return "";
  const when = cddHm(r.at) + " 한국시간 " + (r.live ? "실시간 참고 호가" : "15분 늦은 체결가");
  if (r.jump) return "지금 " + cddMoney(r.ref) + "(" + when + ")는 마지막 종가와 " + CDD_NOW_JUMP + "% 넘게 달라 고점 대비를 계산하지 않음 — 주식 분할 때문인지 확인되지 않음";
  const pp = (r.diff < 0 ? "\u2212" : "+") + Math.abs(r.diff).toFixed(1) + "%p";
  return "지금 " + cddMoney(r.ref) + " 기준 고점 대비 " + cmpDdPct(r.fromPeak) + (r.need == null ? " — 기간 최고 종가 이상(마감 전 값)" : " · 고점까지 +" + r.need.toFixed(1) + "%") + " · 종가 기준보다 " + pp
    + (r.fromLow == null ? "" : " · 최대 낙폭 저점 대비 " + cmpDdPct(r.fromLow)) + (r.deeper ? " · 기간 최대 낙폭보다 깊음" : "") + " (" + when + ")";
}
const cddNowGet = sym => { try { return typeof window !== "undefined" && typeof window.watchNowGet === "function" ? window.watchNowGet(sym) : null; } catch (e) { return null; } };
let cddNowKey = "";   // 차트 탭 칸에 마지막으로 그린 종목·지금 가격
const cddKeyOf = sym => { const g = cddNowGet(sym); return sym + "|" + (g && g.price > 0 ? g.at + "|" + g.price : ""); };
if (typeof module !== "undefined") module.exports = Object.assign(module.exports || {}, { cddNow, cddNowText });
// 비교 탭 표의 "고점 대비" 기준 고르기 (2026-12-22 개발 작업): "close" = 마지막 종가(처음 값) · "now" = 받아 둔 지금 가격. 이 기기에만 기억한다.
// cddBasisRow → {sym, dd, nw(cddNow 결과), fp(지금 가격 기준 고점 대비 % | null)}. fp 는 now 를 골랐고 쓸 수 있는 지금 가격이 있을 때만 있다(없거나 6시간 넘음·40% 넘게 다름 → null, 종가로 셈).
const CDD_BASIS_KEY = "cmp-dd-basis";
let cddBasis = "close", cddTblKey = "";
function cddBasisPick(v) { return v === "now" ? "now" : "close"; }
function cddBasisRow(sym, dd, g, now, basis) {
  const nw = cddNow(dd, g, now);
  return { sym, dd, nw, fp: basis === "now" && nw && !nw.jump ? nw.fromPeak : null };
}
const cddTblKeyOf = () => { try { return cmpScopeNow().map(cddKeyOf).join(","); } catch (e) { return ""; } };
if (typeof module !== "undefined") module.exports = Object.assign(module.exports || {}, { cddBasisPick, cddBasisRow });
// "지금 가격으로"를 골랐을 때만 보이는 줄(2026-12-22 개발 작업): 받은 시각·받는 중·실패 이유 + "지금 새로 받기". 받는 일은 watchnow.js 가 한다(이 탭 + "지금 가격으로"일 때만 1분마다).
// 계산만 하는 cddNowBar(st, now) — st = watchNowState() 결과 {at, busy, msg} 또는 null → {text, warn}. 3분 넘게 새로 못 받았으면 몇 분 전 값인지 함께 적는다.
function cddNowBar(st, now) {
  if (!st) return { text: "이 화면에서는 지금 가격을 받을 수 없습니다. 마지막 종가로 보입니다.", warn: true };
  const min = st.at > 0 ? Math.floor((now - st.at) / 60000) : -1, had = st.at > 0 ? cddHm(st.at) + " 한국시간에 받음" + (min >= 3 ? "(" + min + "분 전)" : "") : "";
  if (st.busy) return { text: "지금 가격을 받는 중" + (had ? " · 표는 " + had : ""), warn: false };
  if (st.msg) { const kept = had ? "표는 " + had + " 값입니다." : "표는 마지막 종가입니다."; return { text: st.msg + " " + kept, warn: true, why: [st.msg, "표는 " + (had ? cddHm(st.at) + " 한국시간 값" : "마지막 종가")] }; }   // 몇 분 전인지는 넣지 않는다(글이 1분마다 바뀌면 펼친 까닭이 접힘). why = 짧은 안내로 접을 토막(cddBarWrite)
  return had ? { text: had + " · 여기를 보는 동안 1분마다 자동", warn: min >= 3 } : { text: "곧 지금 가격을 받습니다(10초 안).", warn: false };
}
// 받은 시각 줄을 쓴다(2026-12-26 개발 작업). 실패(r.why)는 다른 칸과 같은 짧은 안내 + "까닭 보기"(topbar.js tpbPut), 다시 받기는 옆 단추가 한다. 쓰는 곳: 이 파일의 "낙폭·변동성", trailcmp.js 의 "고점에서 몇 % 내려온 자리"
//  실패 안내가 보이는 채로 1분마다 다시 받는 동안에는 글을 그대로 둔다(펼쳐 읽던 까닭이 접히지 않게). 받는 중인 것은 단추가 알린다.
function cddBarWrite(el, btn, r, st) {
  const busy = !!(st && st.busy), fold = !!(el.tpbF && el.tpbF.say.parentNode === el);
  if (r.why && typeof tpbPut === "function") tpbPut(el, r.why, "단추를 누르면 다시 받습니다");
  else if (!(busy && fold)) { if (fold) { el.classList.remove("tpbfold", "uierr"); el.tpbF = null; } if (el.textContent !== r.text) el.textContent = r.text; }
  el.classList.toggle("warn", r.warn || (busy && fold)); btn.disabled = !st || busy;
  const t = busy ? "받는 중…" : +btn.dataset.wait > Date.now() ? "10초 뒤에 눌러 주세요" : "지금 새로 받기"; if (btn.textContent !== t) btn.textContent = t;
}
// 단추를 눌렀을 때: 10초 안에 다시 누르면 받지 않고 단추 글자로 알린다(예전에는 실패한 뒤에도 "방금 받았습니다"라고 나왔다)
function cddBarAsk(btn, paint) {
  let ok = false; try { ok = window.watchNowLoad(); } catch (e) { ok = false; }
  btn.dataset.wait = ok ? "0" : String(Date.now() + 2500); if (!ok) setTimeout(paint, 2600); paint();
}
function cddBarPaint() {
  const bar = $("cmpDdNow"); if (!bar) return;
  bar.hidden = cddBasis !== "now"; if (bar.hidden) return;
  let st = null; try { st = typeof window.watchNowState === "function" ? window.watchNowState() : null; } catch (e) { st = null; }
  const r = cddNowBar(st, Date.now()), s = $("cmpDdNowState"), b = $("cmpDdNowBtn");
  cddBarWrite(s, b, r, st);
}
if (typeof window !== "undefined") window.cddWantNow = () => cddBasis === "now" && !!$("cmpDdTable");
if (typeof module !== "undefined") module.exports = Object.assign(module.exports || {}, { cddNowBar });
// "비교 탭에서 관심종목 전체와 보기" → 비교 탭 "낙폭·변동성" 표 머리에 맞춰 멈춘다(2026-12-19 22:50 개발 작업).
// 넓은 화면(2단)에서는 비교 탭 그림·표가 스크롤한 뒤에 다시 그려지며 페이지 높이가 바뀌어(3951→2674px) 표 머리가 화면 위로 174~224px 지나쳐 멈췄다.
// 그래서 2초 동안(또는 위치가 0.5초 그대로일 때까지) 표 머리가 화면 맨 위(±2px)에 오도록 다시 맞춘다. 사람이 그사이 화면을 만지면(끌기·휠·키) 바로 멈춘다.
function cddGoTo(id = "cmpDdBox") {   // id: 멈출 칸(updown.js 는 "cmpUdBox")
  const t0 = Date.now(); let still = 0, stop = false;
  const quit = () => { stop = true; };
  const ev = ["wheel", "touchstart", "keydown", "pointerdown"];
  ev.forEach(n => addEventListener(n, quit, { passive: true, once: true }));
  const done = () => ev.forEach(n => removeEventListener(n, quit));
  const step = () => {
    const t = $(id);
    if (stop || typeof currentTab !== "undefined" && currentTab !== "compare" || Date.now() - t0 > 2000) { done(); return; }
    if (t) {
      const jb = $("cmpJump"), top = t.getBoundingClientRect().top - (jb && !jb.hidden ? jb.offsetHeight + 4 : 0);   // 따라오는 바로가기 줄(cmpjump.js)에 표 머리가 가리지 않게
      if (Math.abs(top) > 2) { scrollBy(0, top); still = Date.now(); }
      else if (!still) still = Date.now();
      else if (Date.now() - still > 500) { done(); return; }
    }
    setTimeout(step, 50);
  };
  setTimeout(step, 30);
}
function paintChartDd() {
  if (typeof document === "undefined" || typeof books === "undefined" || typeof state === "undefined") return;
  const note = $("statNote"); if (!note) return;
  let box = $("chartDd");
  if (!box) {
    const st = document.createElement("style");
    st.textContent = ".cdd{background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:12px 14px;display:flex;flex-direction:column;align-items:flex-start;gap:5px;font-size:13px}.cdd[hidden]{display:none}"
      + ".cdd b{font-size:13.5px;font-weight:600}.cdd p{margin:0;color:var(--soft);overflow-wrap:anywhere}.cdd p.cddw{color:var(--ma5)}.cdd p.cddn{color:var(--ma20)}.cdd p.cddq{color:var(--muted);font-size:12.5px}.cdd small{font-size:11.5px;color:var(--muted)}.cdd .wbtn{margin-top:4px}";
    document.head.appendChild(st);
    box = document.createElement("section"); box.id = "chartDd"; box.className = "cdd"; box.setAttribute("aria-label", "이 종목의 낙폭·변동성");
    box.addEventListener("click", e => { if (!e.target.closest("#chartDdGo")) return; showTab("compare"); cddGoTo(); });
  }
  const foot = $("foot");   // 지표 설명(과 ui.js 가 붙이는 "더 보기" 버튼) 다음, 출처 줄(#foot) 바로 앞에 둔다
  if (foot && foot.parentNode === note.parentNode) { if (box.parentNode !== foot.parentNode) foot.before(box); } else if (!box.parentNode) note.after(box);   // 한 번만 놓는다: 지금 가격이 올 때마다 옮기면 뒤의 월별·나스닥 칸과 순서가 뒤바뀐다
  const b = state.sym ? books[state.sym] : null;
  if (!b || !b.rows) { box.hidden = true; return; }
  let n = cmpDd.n; try { if (!$("cmpDdBox")) n = cmpDdPickN(localStorage.getItem("cmp-dd-n")); } catch (e) { /* 저장소를 못 쓰면 비교 탭 기본(1년) */ }
  const d = cmpDrawdown(b.rows, n), q = state.sym !== "QQQ" && books.QQQ && books.QQQ.rows ? cmpDrawdown(books.QQQ.rows, n) : null, t = cddText(state.sym, d, n, q);
  box.textContent = ""; box.hidden = false;
  const add = (tag, text, cls) => { const x = document.createElement(tag); if (cls) x.className = cls; x.textContent = text; box.appendChild(x); return x; };
  add("b", t.head);
  cddNowKey = cddKeyOf(state.sym);
  const nowLine = cddNowText(cddNow(d, cddNowGet(state.sym), Date.now()));
  t.lines.forEach((l, i) => { add("p", l, i === 1 && t.warn ? "cddw" : l.indexOf("같은 기간 QQQ") === 0 ? "cddq" : ""); if (i === 0 && nowLine) add("p", nowLine, "cddn"); });
  add("small", (nowLine ? "파란 줄 = 관심종목·차트 탭을 보는 동안 1분마다 받는 지금 가격 기준(마감 전 값), 나머지 줄 = 마지막 종가 기준. " : "") + "저장된 확정 일봉 종가(분할 조정, 배당 미반영) 기준. 장중 고가·저가를 보지 않아 장중 낙폭은 더 클 수 있습니다. 변동성 = 일간 수익률 표준편차 × √252. 기간은 비교 탭 '낙폭·변동성'에서 고른 것을 따릅니다. 지난 기간의 계산값이며 앞으로도 같다는 뜻이 아니고, 매수·매도 추천이 아닙니다.");
  const go = add("button", "비교 탭에서 관심종목 전체와 보기", "wbtn"); go.type = "button"; go.id = "chartDdGo";
}
if (typeof document !== "undefined") {
  try { paintChartDd(); } catch (e) {}
  setInterval(() => {   // 차트 탭을 보는 동안 지금 가격이 새로 오면 이 칸만 다시 그린다(커넥터 호출 없음)
    if (document.hidden || typeof currentTab === "undefined" || currentTab !== "chart" || typeof state === "undefined" || !state.sym || !$("chartDd") || $("chartDd").hidden) return;
    if (cddKeyOf(state.sym) !== cddNowKey) { try { paintChartDd(); } catch (e) { cddNowKey = cddKeyOf(state.sym); } }
  }, 3000);
  setInterval(() => {   // 비교 탭을 보는 동안 받아 둔 지금 가격이 바뀌면 낙폭·변동성 표만 다시 그린다(여기서는 커넥터를 부르지 않음 — 받는 일은 watchnow.js)
    if (document.hidden || typeof currentTab === "undefined" || currentTab !== "compare" || !cmp.ready || !$("cmpDdTable")) return;
    cddBarPaint();
    const k = cddTblKeyOf(); if (k !== cddTblKey) { cddTblKey = k; try { cmpDdRender(); } catch (e) {} }
  }, 3000);
}

document.addEventListener("click", e => {
  const bb = e.target.closest("#cmpDdBasis button[data-ddb]");
  if (e.target.closest("#cmpDdNowBtn")) { try { cddBarAsk($("cmpDdNowBtn"), cddBarPaint); } catch (e2) {} return; }
  if (bb) { cddBasis = cddBasisPick(bb.dataset.ddb); try { localStorage.setItem(CDD_BASIS_KEY, cddBasis); } catch (e2) { /* 저장 못 해도 화면은 그대로 동작 */ } try { cmpDdRender(); } catch (e2) {} if (cddBasis === "now") { try { window.watchNowTick(); cddBarPaint(); } catch (e2) {} } return; }
  const b = e.target.closest("#cmpDdSpan button[data-ddn]");
  if (b) { cmpDd.n = cmpDdPickN(b.dataset.ddn); try { localStorage.setItem("cmp-dd-n", String(cmpDd.n)); } catch (e2) { /* 저장 못 해도 화면은 그대로 동작 */ } try { cmpDdRender(); } catch (e2) {} try { paintChartDd(); } catch (e2) {} return; }
  const s = e.target.closest("#cmpDdTable [data-dsort]");
  if (s) { const key = s.dataset.dsort; if (key === "order") cmpDd.sortKey = "order"; else if (cmpDd.sortKey === key) cmpDd.sortDir *= -1; else { cmpDd.sortKey = key; cmpDd.sortDir = -1; } try { cmpDdRender(); } catch (e2) {} }
});


document.addEventListener("click", e => {
  const pick = e.target.closest("#cmpPick .pick");
  if (pick) { const s = pick.dataset.s; cmp.picked.has(s) ? cmp.picked.delete(s) : cmp.picked.add(s); cmp.hover = -1; savePicked(); renderCompare(); return; }
  const span = e.target.closest("#cmpSpan button");
  if (span) { cmp.n = +span.dataset.n; cmp.hover = -1; document.querySelectorAll("#cmpSpan button").forEach(b => b.setAttribute("aria-pressed", String(b === span))); renderCompare(); return; }
  const sort = e.target.closest("#cmpTable [data-sort]");
  if (sort) { const key = sort.dataset.sort; if (key === "order") cmp.sortKey = "order"; else if (cmp.sortKey === key) cmp.sortDir *= -1; else { cmp.sortKey = key; cmp.sortDir = -1; } renderCompare(); return; }
  const crv = e.target.closest("#cmpCorrView button[data-corrv]");
  if (crv) { cmpRel.corrView = cmpCorrPickView(crv.dataset.corrv); try { localStorage.setItem(CMP_CORR_KEY, cmpRel.corrView); } catch (e2) { /* 저장 못 해도 화면은 그대로 동작 */ } try { cmpRelRender(); } catch (e2) {} return; }
  const reln = e.target.closest("#cmpRelSpan button[data-reln]");
  if (reln) { cmpRel.n = cmpRelPickN(reln.dataset.reln); try { localStorage.setItem("cmp-rel-n", String(cmpRel.n)); } catch (e2) { /* 저장 못 해도 화면은 그대로 동작 */ } try { cmpRelRender(); } catch (e2) {} return; }
  const rs = e.target.closest("#cmpRelTable [data-rsort]");
  if (rs) { const key = rs.dataset.rsort; if (key === "order") cmpRel.sortKey = "order"; else if (cmpRel.sortKey === key) cmpRel.sortDir *= -1; else { cmpRel.sortKey = key; cmpRel.sortDir = -1; } try { cmpRelRender(); } catch (e2) {} return; }
  if (e.target.closest("#cmp24Btn")) { cmp24Load(); return; }
  const c24s = e.target.closest("#cmp24Sort button[data-c24s]");
  if (c24s) { cmp24.sort = cmp24SortPick(c24s.dataset.c24s); try { localStorage.setItem(CMP24_SORT_KEY, cmp24.sort); } catch (e2) { /* 기억 못 해도 동작 */ } try { cmp24Render(); } catch (e2) {} return; }
  const open = e.target.closest("[data-open]"); if (open) openChart(open.dataset.open);
});
const cmpPoint = e => { const cv = $("cmpCv"), geo = cv._geo; if (!geo) return; const px = e.clientX - cv.getBoundingClientRect().left;
  cmp.hover = px > geo.plotW ? -1 : Math.max(0, Math.min(geo.n - 1, Math.round((px - geo.x0) / geo.w * (geo.n - 1)))); drawCompare(); };
$("cmpCv").addEventListener("pointerdown", cmpPoint);
$("cmpCv").addEventListener("pointermove", e => { if (e.pointerType === "mouse" || e.buttons) cmpPoint(e); });
$("cmpCv").addEventListener("pointerleave", () => { cmp.hover = -1; drawCompare(); });

onShow.compare = renderCompare;
document.addEventListener("books-ready", () => { cmp.ready = true; loadPicked(); if (currentTab === "compare") renderCompare(); });
document.addEventListener("books-failed", () => { $("cmpNote").textContent = "시세 파일을 읽지 못했습니다. 페이지를 다시 열어 주세요."; });
