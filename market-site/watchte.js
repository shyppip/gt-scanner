// 관심종목 탭 종목 줄: 내 브리핑에 있는 종목이면 같은 테마 ETF 가 브리핑 뒤 얼마나 움직였는지 한 줄 (2026-12-28 16:12 개발 작업)
// 셈은 glance.js 의 glThemeEtf · glTeShort(차트 탭 "한눈에 보기" "내 브리핑" 줄과 같은 값). 값은 보고서 탭 "테마 ETF 움직임 받기"로 이미 받은 것
// (rptetf.js 의 window.rteGot — 이 기기에 저장해 둔 값 포함)만 쓴다. 새로 부르는 일 없음. 브리핑 글을 옮길 뿐 새 점수 · 해석을 만들지 않는다.
// 16:51 개발 작업: 관심종목 "간단히" 보기(watchfold.js)에서는 이 줄을 숨김 — 그 종목 "자세히"로 펼치면 보임.
// watch.js 는 고치지 않는다: #watchList 가 다시 그려질 때(MutationObserver) 종목 줄마다 .wte 한 줄을 끼운다.

// T: glThemeEtf 값, sym, shortFn: glTeShort, briefDay: report.json date_kst
// → null(브리핑 종목이 아니거나 테마 ETF 를 못 찾음) | {kind:"need", text} | {kind:"why", text} | {kind:"ok", parts:[[글, 숫자|null], …], tail}
function wteLine(T, sym, shortFn, briefDay) {
  if (!T || !T.etf) return null;
  const head = briefDay ? briefDay.slice(5).replace("-", "/").replace(/^0/, "").replace("/0", "/") + " 브리핑 · " : "";
  if (T.need) return { kind: "need", text: head + "같은 테마 ETF " + T.etf + " 움직임은 보고서 탭 \"테마 ETF 움직임 받기\" 뒤에 보임" };
  if (T.why) return { kind: "why", text: head + "같은 테마 ETF " + T.etf + (T.why === "rows" ? ": 받은 일봉에 없음" : ": 브리핑 기준일 일봉이 없어 셈하지 않음") };
  const S = typeof shortFn === "function" ? shortFn(T, sym) : null;
  if (!S || !S.length) return null;
  const parts = S.slice(); parts[0] = [head + String(parts[0][0]), null];
  return { kind: "ok", parts, tail: " · 종가 기준 · 보고서 탭에서 받은 Stock Relay 일봉" };
}
// 브리핑 종목 찾기: R.data.stocks 에서 ticker 가 같은 것
function wteStockOf(stocks, sym) { return Array.isArray(stocks) ? stocks.find(x => x && x.ticker === sym) || null : null; }
if (typeof module !== "undefined") module.exports = { wteLine, wteStockOf };

(function () {
  if (typeof document === "undefined") return;
  const list = document.getElementById("watchList"); if (!list) return;
  const css = document.createElement("style");
  css.textContent = ".wte{padding:8px 14px 9px;border-top:1px dashed var(--line);font-size:12.5px;color:var(--soft);overflow-wrap:anywhere;font-variant-numeric:tabular-nums;line-height:1.45}"
    + ".wte b{font-weight:600;color:var(--ink)}.wte b.up{color:var(--up)}.wte b.down{color:var(--down)}.wte small{font-size:11.5px}"
    + ".wte i{font-style:normal;font-size:11px;font-weight:600;color:var(--bg);background:var(--soft);border-radius:999px;padding:1px 8px;margin-right:6px}"
    + ".wte button{margin-left:6px;min-height:32px;padding:2px 10px;font-size:12px}"
    + "li.wfon .wte{display:none}";   // 16:51 개발 작업: "간단히" 보기(watchfold.js 가 li 에 wfon)에서는 숨김 — 줄마다 "자세히"로 펼치면 보임
  document.head.appendChild(css);
  const pct = v => (v > 0 ? "+" : v < 0 ? "\u2212" : "") + Math.abs(v * 100).toFixed(1) + "%";
  const tone = v => (v > 0 ? "up" : v < 0 ? "down" : "");
  function build(sym) {
    if (typeof R === "undefined" || R.state !== "ok" || !R.data || typeof glThemeEtf !== "function" || typeof books === "undefined") return null;
    const s = wteStockOf(R.data.stocks, sym), b = books[sym]; if (!s || !b || !b.rows) return null;
    let T = null;
    try { T = glThemeEtf(s, R.data.themes, typeof window.rteGot === "function" ? window.rteGot() : null, window.RTE || null, sym, b.rows, Date.now()); } catch (e) { return null; }
    const L = wteLine(T, sym, typeof glTeShort === "function" ? glTeShort : null, "");   // 날짜는 앞 꼬리표에
    if (!L) return null;   // 2026-12-28 16:31: 이 검사가 주석 안에 들어가 있어 L 이 null 이면 오류로 뒤 종목 줄까지 빠지던 것 고침
    const d = document.createElement("div"); d.className = "wte"; d.dataset.wte = sym;
    const k = document.createElement("i"); k.textContent = "내 브리핑" + (typeof R.data.date_kst === "string" && /^\d{4}-\d{2}-\d{2}$/.test(R.data.date_kst) ? " " + (+R.data.date_kst.slice(5, 7)) + "/" + (+R.data.date_kst.slice(8, 10)) : ""); d.appendChild(k);
    if (L.kind === "ok") {
      L.parts.forEach(([t, v]) => { if (typeof t === "number") { const e = document.createElement("b"); e.className = tone(v); e.textContent = pct(t); d.appendChild(e); } else d.appendChild(document.createTextNode(t)); });
      const sm = document.createElement("small"); sm.textContent = L.tail; d.appendChild(sm);
    } else {
      d.appendChild(document.createTextNode(L.text));
      if (L.kind === "need" && typeof showTab === "function") { const bt = document.createElement("button"); bt.type = "button"; bt.className = "wbtn"; bt.dataset.wtego = "1"; bt.textContent = "보고서 탭"; d.appendChild(bt); }
    }
    return d;
  }
  let busy = false;
  function paintWte() {
    if (busy) return; busy = true;
    try {
      list.querySelectorAll(".wlive[data-wq]").forEach(w => {
        const sym = w.dataset.wq, old = w.parentNode.querySelector(":scope > .wte");
        const n = build(sym);
        if (old) old.remove();
        if (n) w.parentNode.insertBefore(n, w);
      });
    } catch (e) { /* 이 줄만 빠짐 */ }
    busy = false;
  }
  window.paintWte = paintWte;
  new MutationObserver(() => paintWte()).observe(list, { childList: true });   // 줄(li) 안에 끼우는 것은 바로 아래 자식이 아니라 다시 불리지 않음
  list.addEventListener("click", e => { if (e.target.closest("button[data-wtego]")) { e.stopPropagation(); showTab("report"); } }, true);
  // 브리핑(report.json)이 관심종목 줄보다 늦게 읽히면 한 번 더 그림(최대 60초 기다림)
  let tries = 0; const t = setInterval(() => { tries++; if (typeof R !== "undefined" && R.state !== "loading") { clearInterval(t); paintWte(); } else if (tries > 60) clearInterval(t); }, 1000);
})();
