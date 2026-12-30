// mfzcmp.js — 비교 탭 "RSI · 볼린저 밴드" 칸 안에 붙는 작은 표 "MFI 14 (거래량 넣은 RSI)" (2026-12-30 23:10 개발 작업, 21:31 mfizone.js ★ 메모의 다음 후보 ②).
// zonecmp.js 표는 390px 에서 칸이 꽉 차 있어(표 폭 358 = 칸 358) 칸을 더하지 않고, 같은 칸 안 표 바로 아래에 따로 작은 표를 둔다(zonecmp.js 는 고치지 않음).
// 관심종목(또는 위에서 고른 종목)마다 지금 MFI 14 · 구간(80 이상 · 20 이하 · 사이, 며칠째인지), 고른 기간(위 RSI 표의 1년 · 전체 단추 그대로) 안에서 지금보다 MFI 가 낮았던 날의 몫 · 가운데 값,
// 그 기간에 80 이상 · 20 이하였던 날 수, 같은 날 RSI 14 와 같은 쪽 구간인지를 한 줄에 보인다.
// 셈은 차트 탭 "MFI(거래량 넣은 RSI)가 높았던 날 · 낮았던 날 뒤" 칸(mfizone.js mfzTable)과 같은 함수, RSI 는 rsizone.js rszRows · rszRsi 그대로 — 두 화면 값이 늘 같다.
// 줄 차례는 바로 위 RSI · 밴드 표에 지금 보이는 차례를 따른다(그 표의 머리글로 세운 차례 — 값 순일 뿐 순위가 아님). 그 표가 없으면 내 순서.
// 가격은 저장된 확정 일봉. 커넥터 · db 는 부르지 않는다. 80 · 20 은 관습값 고정(고정 규칙 7-9). MFI 와 RSI 는 같은 가격 기록에서 나와 서로 겹친다(고정 규칙 8) — 따로 센 근거가 아니다.
// 지금 위치를 잰 것일 뿐 — 신호 · 확률 · 예측 · 점수 · 순위 · 매수 · 매도 판단을 만들지 않는다. 글자는 textContent 로만 넣는다.
// mfizone.js · rsizone.js · zonecmp.js · compare.js(cmpScope* · cmpColor) 다음에 불러온다. mfcTail · mfcSame · mfcRow · mfcOrder · mfcCount 는 node 로 테스트할 수 있다.
const MFC_HI = 80, MFC_LO = 20, MFC_RHI = 70, MFC_RLO = 30, MFC_CARD = "MFI(거래량 넣은 RSI)가 높았던 날 · 낮았던 날 뒤";
// 묶음 목록의 마지막 묶음이 마지막 날(L)까지 이어지면 {n, cut(센 기간 첫날부터 이어져 그 앞은 모름)}, 아니면 null (zonecmp.js zncTail 과 같은 규칙)
function mfcTail(runs, L, from) { const u = runs && runs.length ? runs[runs.length - 1] : null; return u && u.b === L ? { n: u.n, cut: u.a === from } : null; }
// MFI 구간(hi · lo · mid)과 같은 날 RSI 값이 같은 쪽인지(mfizone.js 칸과 같은 셈). 어느 하나라도 없으면 null
function mfcSame(zone, rsi) {
  if (zone == null || rsi == null || !isFinite(rsi)) return null;
  return (zone === "hi" && rsi >= MFC_RHI) || (zone === "lo" && rsi <= MFC_RLO) || (zone === "mid" && rsi > MFC_RLO && rsi < MFC_RHI);
}
// T = mfzTable(rows, span) 결과, rsi = 같은 날 RSI 14(그날 RSI 가 없거나 마지막 날이 다르면 null) → 표 한 줄
function mfcRow(sym, T, rsi) {
  const r = { sym, ok: !!(T && T.ok), have: T && T.n != null ? T.n : (T && T.R ? T.R.length : 0), need: T && T.need != null ? T.need : null, flat: !!(T && T.flat),
    mfi: null, zone: null, run: null, below: null, total: null, pct: null, med: null, nHi: null, nLo: null, from: null, date: null, rsi: null, rzone: null, same: null };
  if (!r.ok) return r;
  const L = T.R.length - 1; r.have = T.R.length; r.mfi = T.now; r.zone = T.zone; r.below = T.below; r.total = T.total; r.med = T.med;
  r.pct = T.total > 1 ? T.below / (T.total - 1) * 100 : null; r.nHi = T.hi.idx.length; r.nLo = T.lo.idx.length; r.from = T.R[T.from].d; r.date = T.R[L].d;
  r.run = T.zone === "hi" ? mfcTail(T.hi.runs, L, T.from) : T.zone === "lo" ? mfcTail(T.lo.runs, L, T.from) : null;
  if (rsi != null && isFinite(rsi)) { r.rsi = rsi; r.rzone = rsi >= MFC_RHI ? "hi" : rsi <= MFC_RLO ? "lo" : "mid"; r.same = mfcSame(r.zone, rsi); }
  return r;
}
// 줄 차례: want(위 표의 차례, 티커 목록)에 있는 것은 그 차례, 없는 것은 원래 차례로 뒤에. 입력은 바꾸지 않는다
function mfcOrder(rows, want) {
  const w = Array.isArray(want) ? want : [], at = s => { const i = w.indexOf(s); return i < 0 ? Infinity : i; };
  return rows.map((x, i) => ({ x, i, k: at(x.sym) })).sort((a, b) => (a.k === b.k ? 0 : a.k < b.k ? -1 : 1) || a.i - b.i).map(o => o.x);
}
// 센 종목 수, 80 이상 · 20 이하 종목, RSI 와 다른 쪽 구간인 종목, 셀 수 없는 종목
function mfcCount(rows) {
  const A = rows.filter(x => x.mfi != null), pick = v => A.filter(x => x.zone === v).map(x => x.sym);
  return { n: A.length, hi: pick("hi"), lo: pick("lo"), nr: A.filter(x => x.same != null).length, diff: A.filter(x => x.same === false).map(x => x.sym), no: rows.filter(x => x.mfi == null).map(x => x.sym) };
}
if (typeof module !== "undefined") module.exports = { MFC_HI, MFC_LO, MFC_CARD, mfcTail, mfcSame, mfcRow, mfcOrder, mfcCount };

if (typeof document !== "undefined" && typeof onShow !== "undefined") (function () {
  const make = (tag, text, cls) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; return x; };
  const $id = id => document.getElementById(id), ymd = d => d.slice(2).replace(/-/g, "/");
  const days = t => (t ? " " + t.n + (t.cut ? "일+" : "일째") : "");
  const two = (a, b) => a.replace(/ /g, "\u00a0") + "\u00a0· " + b.replace(/ /g, "\u00a0");
  // RSI · 밴드 칸(#cmpZonBox) 안, 표(#cmpZonWrap) 바로 아래에 한 번 만든다. 그 칸이 아직 없으면 null
  function box() {
    const zb = $id("cmpZonBox"), wrap = $id("cmpZonWrap"); if (!zb || !wrap) return null;
    let b = $id("cmpZonMfi");
    if (!b) {
      b = make("div"); b.id = "cmpZonMfi"; b.setAttribute("role", "region"); b.setAttribute("aria-label", "MFI 14 견주기");
      const st = make("style"), T = "#cmpMfcTable";
      st.textContent = "#cmpZonMfi{display:flex;flex-direction:column;gap:8px}#cmpZonMfi[hidden]{display:none}#cmpZonMfi h3{margin:6px 0 0;font-size:14px;color:var(--ink)}"
        + T + "{width:100%;table-layout:fixed}" + T + " th," + T + " td{white-space:nowrap}" + T + " thead th{font-size:11.5px;line-height:1.3;color:var(--soft);font-weight:500;text-align:right;padding:8px 6px 8px 0;vertical-align:bottom;white-space:normal;word-break:keep-all}"
        + T + " thead th small{display:block;font-size:10.5px;color:var(--muted);font-weight:400}" + T + " thead th:first-child{width:17%;text-align:left;padding-left:8px}" + T + " thead th:nth-child(2){width:22%}" + T + " thead th:nth-child(3){width:22%}" + T + " thead th:nth-child(4){width:19%}"
        + T + " tbody th{vertical-align:top}" + T + " tbody th .go{padding:9px 2px 9px 6px;gap:4px}" + T + " td{padding:9px 6px 9px 0;font-size:13px;vertical-align:top;text-align:right}" + T + " td.mfcon{font-weight:700}"
        + T + " td small{display:block;font-family:var(--body);font-size:10.5px;font-weight:400;color:var(--muted);line-height:1.4;white-space:normal;word-break:keep-all}" + T + " td small.mfczone{color:var(--soft)}" + T + " td.mfcon small.mfczone{color:var(--ma5);font-weight:600}"
        + T + " td.soft{color:var(--muted);font-family:var(--body);font-size:12px;white-space:normal;text-align:left}"
        + "@media (max-width:379px){" + T + " tbody th .go{padding-left:3px;font-size:12px}" + T + " td{font-size:12px;padding-right:4px}" + T + " td small{font-size:10px}" + T + " thead th{padding-right:4px}}";
      b.appendChild(st);
      b.appendChild(make("h3", "MFI 14 (거래량 넣은 RSI) · 같은 종목"));
      const sum = make("p", null, "foot"); sum.id = "cmpMfcSum"; sum.setAttribute("role", "status"); b.appendChild(sum);
      const w = make("div", null, "tbl"); w.id = "cmpMfcWrap"; const t = make("table"); t.id = "cmpMfcTable"; t.setAttribute("aria-label", "종목별 지금 MFI 14 와 구간, 기간 안 위치, 80 이상 · 20 이하였던 날 수, 같은 날 RSI 14"); w.appendChild(t); b.appendChild(w);
      const ft = make("p", null, "foot"); ft.id = "cmpMfcFoot"; b.appendChild(ft);
      b.addEventListener("click", e => { const o = e.target.closest("button[data-mfco]"); if (o) goRow(o.dataset.mfco); });
    }
    if (b.parentNode !== zb || b.previousElementSibling !== wrap) wrap.after(b);
    return b;
  }
  function goRow(sym) {
    if (!sym) return;
    if (typeof window.qfGo !== "function" || (typeof books !== "undefined" && !books[sym])) { openChart(sym); return; }
    try { window.qfGo(sym + ">chart:" + MFC_CARD); } catch (e) { openChart(sym); }
  }
  // 위 RSI 표에서 지금 고른 기간(1년 = 252 · 전체 = 0). 못 읽으면 1년
  function spanNow() { const p = document.querySelector("#cmpZonSpan button[aria-pressed='true']"); const v = p ? +p.dataset.zncn : 252; return v === 0 || v === 252 ? v : 252; }
  // 위 RSI 표에 지금 보이는 줄 차례(티커)
  function orderNow() { return [].map.call(document.querySelectorAll("#cmpZonTable tbody button[data-znco]"), x => x.dataset.znco); }
  function rsiOf(s, d) {
    try { if (typeof rszRows !== "function" || typeof rszRsi !== "function") return null; const RR = rszRows(books[s].rows); if (!RR.length || RR[RR.length - 1].d !== d) return null; const v = rszRsi(RR)[RR.length - 1]; return v == null ? null : v; } catch (e) { return null; }
  }
  function paint() {
    if (typeof cmp === "undefined" || !cmp.ready || typeof mfzTable !== "function") return;
    const b = box(); if (!b) return;
    const t = $id("cmpMfcTable"), sum = $id("cmpMfcSum"), foot = $id("cmpMfcFoot"), wrap = $id("cmpMfcWrap"); t.textContent = ""; foot.textContent = "";
    const syms = cmpScopeNow(); if (!syms.length) { b.hidden = true; return; }
    b.hidden = false; wrap.hidden = false;
    const n = spanNow(), lab = n ? "최근 1년" : "저장된 전체";
    const rows = mfcOrder(syms.map(s => { const T = mfzTable(books[s].rows, n); return mfcRow(s, T, T && T.ok ? rsiOf(s, T.R[T.R.length - 1].d) : null); }), orderNow());
    const hr = make("tr");
    [["종목", ""], ["MFI " + MFZ_N, "지금 · 구간"], ["기간 안 위치", "더 낮았던 날"], [MFC_HI + "↑ · " + MFC_LO + "↓", "있었던 날"], ["RSI " + MFZ_N, "같은 날"]].forEach(h => {
      const th = make("th"); th.scope = "col"; th.appendChild(document.createTextNode(h[0])); if (h[1]) th.appendChild(make("small", h[1])); hr.appendChild(th); });
    t.appendChild(make("thead")).appendChild(hr); const tb = t.appendChild(make("tbody"));
    rows.forEach(x => {
      const tr = make("tr"), th = make("th"), go = make("button", null, "go"); th.scope = "row"; go.type = "button"; go.dataset.mfco = x.sym;
      go.title = x.sym + " 차트 탭 MFI 칸에서 보기"; go.setAttribute("aria-label", x.sym + " 차트 탭 MFI 칸 열기");
      const dot = make("i"); dot.style.background = cmpColor(x.sym); go.appendChild(dot); go.appendChild(document.createTextNode(x.sym)); th.appendChild(go); tr.appendChild(th); tb.appendChild(tr);
      if (x.mfi == null) { const td = make("td", x.flat ? "최근 " + MFZ_N + "거래일 동안 대표 가격이 오르거나 내린 날이 없어 셀 수 없음" : "고가 · 저가 · 거래량이 있는 저장 일봉이 " + x.have + "일뿐이라 MFI 를 아직 셀 수 없음(" + (x.need || MFZ_N + 2) + "일부터)", "soft"); td.colSpan = 4; tr.appendChild(td); return; }
      const on = x.zone !== "mid", tm = make("td", x.mfi.toFixed(1), "num" + (on ? " mfcon" : ""));
      tm.appendChild(make("small", x.zone === "hi" ? MFC_HI + " 이상" + days(x.run) : x.zone === "lo" ? MFC_LO + " 이하" + days(x.run) : MFC_LO + "~" + MFC_HI + " 사이", "mfczone")); tr.appendChild(tm);
      const tp = make("td", x.pct == null ? "–" : Math.round(x.pct) + "%", "num"); tp.appendChild(make("small", "가운데 " + x.med.toFixed(1)));
      tp.title = ymd(x.from) + " ~ " + ymd(x.date) + " " + x.total + "거래일 가운데 지금보다 MFI 가 낮았던 날 " + x.below + "/" + (x.total - 1) + "일"; tr.appendChild(tp);
      const tn = make("td", x.nHi + " · " + x.nLo, "num"); tn.appendChild(make("small", "일")); tn.title = "MFI " + MFC_HI + " 이상 " + x.nHi + "일 · " + MFC_LO + " 이하 " + x.nLo + "일"; tr.appendChild(tn);
      if (x.rsi == null) { tr.appendChild(make("td", "–", "num")); return; }
      const tr2 = make("td", x.rsi.toFixed(1), "num"); tr2.appendChild(make("small", x.same ? "같은 쪽" : "구간 다름", x.same ? null : "mfczone")); tr2.title = "같은 날 RSI 14 · " + (x.rzone === "hi" ? MFC_RHI + " 이상" : x.rzone === "lo" ? MFC_RLO + " 이하" : MFC_RLO + "~" + MFC_RHI + " 사이"); tr.appendChild(tr2);
    });
    const C = mfcCount(rows), last = rows.map(x => x.date).filter(Boolean).sort().pop(), names = L => (L.length ? "(" + L.join("·") + ")" : "");
    sum.textContent = !C.n ? "MFI 를 셀 수 있는 종목이 없습니다." : (last ? ymd(last) + " 일봉 기준 " : "") + "MFI " + MFC_HI + " 이상 " + C.hi.length + "개" + names(C.hi) + " · " + MFC_LO + " 이하 " + C.lo.length + "개" + names(C.lo) + " / " + C.n + "개."
      + (C.nr ? " 같은 날 RSI 14 와 구간이 다른 종목 " + C.diff.length + "개" + names(C.diff) + " / " + C.nr + "개." : "");
    const odd = rows.filter(x => x.date && last && x.date !== last), short = rows.filter(x => x.total != null && n && x.total < n);
    foot.textContent = (odd.length ? "마지막 거래일이 다른 종목: " + odd.map(x => x.sym + " " + ymd(x.date)).join(", ") + ". " : "")
      + (short.length ? "기록이 1년보다 짧아 저장된 날만 센 종목: " + short.map(x => x.sym + " " + x.total + "일").join(", ") + ". " : "")
      + "MFI " + MFZ_N + " = 대표 가격((고가 + 저가 + 종가) ÷ 3) × 거래량을 \"돈의 흐름\"으로 보고, 최근 " + MFZ_N + "거래일 동안 대표 가격이 오른 날 흐름 합과 내린 날 흐름 합을 견준 0~100 값(차트 탭 \"MFI\" 칸과 같은 셈). "
      + "\"기간 안 위치\" = " + lab + "(위 RSI 표의 1년 · 전체 단추와 같은 기간) 가운데 지금보다 MFI 가 낮았던 날의 몫, 가운데 = 그 기간 MFI 의 가운데 값. \"" + MFC_HI + "↑ · " + MFC_LO + "↓\" = 그 기간에 MFI 가 " + MFC_HI + " 이상 · " + MFC_LO + " 이하였던 날 수. \"일째\" = 마지막 거래일까지 끊기지 않고 이어진 거래일 수(\"일+\"는 센 기간 첫날부터). "
      + "\"RSI " + MFZ_N + "\" = 같은 날 RSI(" + MFC_RHI + " · " + MFC_RLO + " 기준)와 MFI(" + MFC_HI + " · " + MFC_LO + " 기준)가 같은 쪽 구간인지 — \"구간 다름\"은 거래량이 실린 날의 방향이 종가만 본 흐름과 달랐다는 사실 표시일 뿐 신호가 아닙니다. 둘 다 같은 가격 기록에서 나와 서로 겹치므로 따로 센 근거가 아닙니다. "
      + MFC_HI + " · " + MFC_LO + " 는 널리 쓰는 관습값으로 고정했습니다. 줄 차례는 위 RSI · 밴드 표에 지금 보이는 차례를 따릅니다(값 순일 뿐 순위가 아님). 종목 이름을 누르면 그 종목 차트 탭 \"MFI\" 칸(그날 뒤 5 · 10 · 20거래일 움직임)으로 갑니다. "
      + "가격: 저장된 확정 일봉(분할 조정, 배당 미반영). 종목끼리 같이 움직여 \"N개\"는 서로 독립인 셈이 아닙니다. 지금 위치를 잰 것일 뿐 앞으로의 방향이나 확률이 아니며 매수 · 매도 추천이 아닙니다.";
  }
  const later = () => { if (currentTab === "compare") { try { paint(); } catch (e) { /* 이 표가 실패해도 위 RSI 표는 그대로 */ } } };
  const prev = onShow.compare; onShow.compare = function () { if (prev) prev(); later(); };
  document.addEventListener("click", e => { if (!e.target.closest) return; if (e.target.closest("[data-cscope],#cmpPick,#cmpZonSpan button,#cmpZonTable thead button")) setTimeout(later, 0); });
  document.addEventListener("books-ready", () => setTimeout(later, 0));
})();
