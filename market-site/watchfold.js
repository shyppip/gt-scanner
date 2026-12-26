// watchfold.js — 관심종목 탭 "간단히 · 자세히" 보기 스위치 (2026-12-22 03:50 개발 작업, 03:35 회차 남은 일).
// "간단히"를 고르면 종목마다 지금 가격·평소의 N배·1년 범위 위치를 한 묶음으로 줄여 보이고, 긴 칸(거래량·RSI 줄, 지금 가격 줄, 1년 범위 막대, 평소와 견주면, 내 가격선)은 숨긴다. 줄마다 "자세히 ▾"로 그 종목만 펼칠 수 있다.
// 값은 새로 계산하지 않는다: watchNowGet(watchnow.js)·watchMoveGet(watchmove.js)·watchRangeGet(wrange.js)·lagOf(status.js)를 읽기만 한다. 커넥터를 새로 부르지 않는다.
// 점수·순위·예측·매수·매도 판단이 아니다(고정 규칙 1-6, 8절). 글자는 모두 textContent. 기본은 "자세히"(예전 화면 그대로), 고른 것은 이 기기에 기억한다(localStorage "watch-fold").
// watchmove.js 다음, status.js 앞에서 불러온다. 계산만 하는 wfoldParts 는 node 로 테스트할 수 있다.
// g = {price, at, live, pct, basis} 또는 null, M = watchMoveGet 값, R = watchRangeGet 값, x = { session, closeDay, lag, now(ms) }
// 돌려주는 값: { now: null 또는 {tag, price, pct, basis}, facts: [글자], src: 기준 글자, warn: 경고 글자 }
function wfoldParts(g, M, R, x) {
  const p2 = n => String(n).padStart(2, "0"), md = d => (+d.slice(5, 7)) + "/" + (+d.slice(8, 10));
  const kst = ms => { const k = new Date(ms + 9 * 3600000), t = p2(k.getUTCHours()) + ":" + p2(k.getUTCMinutes()); return x.now - ms > 12 * 3600000 ? (k.getUTCMonth() + 1) + "/" + k.getUTCDate() + " " + t : t; };
  const has = !!(g && g.price > 0 && g.at > 0), facts = [];
  if (M && !M.short && M.times != null) {
    if (M.now && !M.whole) facts.push("평소와 견주기 어려움(시간외 몫만)");
    else if (M.bar) facts.push(md(M.d) + " 하루는 평소의 " + M.times.toFixed(1) + "배");   // 받아 둔 마지막 거래일(정규장 종가끼리)
    else if (M.now === has) facts.push("평소의 " + M.times.toFixed(1) + "배" + (M.open ? "(장중)" : ""));   // 지금 가격이 오래돼(6시간 넘음) 마지막 거래일로 센 값이면 섞지 않는다
  } else if (M && M.short) facts.push("평소의 N배: 표본 부족");
  if (R) {
    const nm = R.full ? "1년" : "저장 " + R.span + "일";
    if (R.side === "above") facts.push(nm + " 최고가보다 위"); else if (R.side === "below") facts.push(nm + " 최저가보다 아래");
    else if (R.pos != null) facts.push(nm + " 범위 위치 " + Math.round(R.pos) + "%");
  }
  const close = x.closeDay ? md(x.closeDay) + " 종가" : "";
  return { now: has ? { tag: x.now - g.at > 6 * 3600000 ? "마지막 체결가" : x.session || "지금", price: g.price, pct: g.pct != null && isFinite(g.pct) ? g.pct : null, basis: g.basis || "" } : null, facts,
    src: has ? kst(g.at) + " 한국시간 " + (x.now - g.at > 6 * 3600000 ? "값(그 뒤 거래 없음)" : g.live ? "실시간 참고 호가" : "15분 늦은 체결가") + (close ? " · 위 숫자는 " + close : "") : close ? close + " 기준" : "",
    warn: x.lag > 0 ? "저장 종가 " + x.lag + "거래일 늦음" : "" };
}
if (typeof module !== "undefined") module.exports = { wfoldParts };

if (typeof document !== "undefined") (function () {
  const ul = document.getElementById("watchList"); if (!ul || typeof books === "undefined") return;
  const KEY = "watch-fold", open = new Set(); let fold = false; try { fold = localStorage.getItem(KEY) === "1"; } catch (e) {}
  const st = document.createElement("style");
  st.textContent = "#wfBar{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px;font-size:12px;color:var(--soft)}#wfBar .seg button{min-height:36px}"
    + ".wfs{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:4px 10px;align-items:center;padding:0 14px 10px;font-size:13px;color:var(--soft)}.wfs[hidden]{display:none}"
    + ".wfs .wfl{display:flex;flex-wrap:wrap;align-items:baseline;gap:2px 8px;min-width:0}.wfs .wfk{font-size:11px;font-weight:600;color:var(--bg);background:var(--ma20);border-radius:999px;padding:1px 8px;align-self:center}"
    + ".wfs b{font-size:15px;font-weight:600;color:var(--ink)}.wfs .up{color:var(--up)}.wfs .down{color:var(--down)}.wfs .wff{flex-basis:100%;color:var(--ink);font-size:12.5px}.wfs .wfc{flex-basis:100%;font-size:11.5px;color:var(--muted)}.wfs .wfw{color:var(--ma5)}"
    + ".wfs button{min-height:40px;padding:6px 12px;border:1px solid var(--line);border-radius:999px;font-size:12.5px;color:var(--soft);white-space:nowrap}"
    + "li.wfon .wrow{padding-bottom:8px}li.wfon .wmeta,li.wfon .wrg,li.wfon .wmv,li.wfon .wpl,li.wfon .wlive[data-wa]{display:none}"
    + "li.wfon .wmemo{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}";
  document.head.appendChild(st);
  const el = (tag, cls, text) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; return x; };
  const money = v => "$" + v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: v < 10 ? 3 : 2 }), pct = v => (v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(2) + "%";
  const ask = (fn, sym) => { try { return typeof window[fn] === "function" ? window[fn](sym) : null; } catch (e) { return null; } };
  const bar = el("div"); bar.id = "wfBar";
  const seg = el("div", "seg"); seg.setAttribute("role", "group"); seg.setAttribute("aria-label", "종목 줄 보기 방식");
  [["1", "간단히"], ["0", "자세히"]].forEach(o => { const b = el("button", "", o[1]); b.type = "button"; b.dataset.wf = o[0]; seg.appendChild(b); });
  bar.appendChild(seg); const hint = el("span"); bar.appendChild(hint);
  seg.addEventListener("click", e => { const b = e.target.closest("button[data-wf]"); if (!b) return; fold = b.dataset.wf === "1"; open.clear(); try { localStorage.setItem(KEY, fold ? "1" : "0"); } catch (x) {} paint(); });
  function paint() {
    if (ul.previousElementSibling !== bar) ul.parentNode.insertBefore(bar, ul);   // 찾기·정렬·묶음 줄이 나중에 만들어져도 늘 목록 바로 위
    seg.querySelectorAll("button").forEach(b => { const v = String((b.dataset.wf === "1") === fold); if (b.getAttribute("aria-pressed") !== v) b.setAttribute("aria-pressed", v); });
    const h = fold ? "줄마다 ‘자세히’를 누르면 그 종목만 펼쳐집니다" : ""; if (hint.textContent !== h) hint.textContent = h;
    ul.querySelectorAll(".wlive[data-wq]").forEach(cell => {
      const sym = cell.dataset.wq, li = cell.parentNode, b = books[sym]; let row = li.querySelector(".wfs");
      if (!fold || !b || !b.rows || !b.rows.length) { li.classList.remove("wfon"); if (row) row.hidden = true; return; }   // 시세 없는 종목은 이유 글이 보이게 그대로
      const up = open.has(sym); li.classList.toggle("wfon", !up);
      const g = ask("watchNowGet", sym), rows = b.rows.filter(r => !r.live), last = rows[rows.length - 1]; let lag = 0; try { lag = typeof lagOf === "function" ? lagOf(sym) || 0 : 0; } catch (e) {}
      const P = wfoldParts(g, ask("watchMoveGet", sym), ask("watchRangeGet", sym), { now: Date.now(), session: g && typeof rtSession === "function" ? rtSession(g.at) : "", closeDay: last ? last.d : "", lag });
      const key = JSON.stringify([P, up]); if (row && row.dataset.k === key && !row.hidden) return;
      if (!row) { row = el("div", "wfs"); const l = el("div", "wfl"), t = el("button"); t.type = "button"; t.dataset.wft = sym; row.appendChild(l); row.appendChild(t); const head = li.firstElementChild; li.insertBefore(row, head.nextSibling); }
      row.dataset.k = key; row.hidden = false;
      const line = row.firstElementChild, t = row.lastElementChild; line.textContent = "";
      if (!up) {
        if (P.now) { line.appendChild(el("span", "wfk", P.now.tag)); line.appendChild(el("b", "num", money(P.now.price))); if (P.now.pct != null) line.appendChild(el("span", "num " + (P.now.pct < 0 ? "down" : P.now.pct > 0 ? "up" : ""), pct(P.now.pct) + " " + P.now.basis)); }
        if (P.facts.length) line.appendChild(el("span", "wff", P.facts.join(" · ")));
        if (P.src) line.appendChild(el("span", "wfc", P.src));
        if (P.warn) line.appendChild(el("span", "wfc wfw", P.warn));
      }
      t.textContent = up ? "접기 ▴" : "자세히 ▾"; t.setAttribute("aria-expanded", String(up)); t.setAttribute("aria-label", sym + (up ? " 접기" : " 자세히 보기"));
    });
  }
  ul.addEventListener("click", e => { const t = e.target.closest("button[data-wft]"); if (!t) return; const s = t.dataset.wft; if (open.has(s)) open.delete(s); else open.add(s); paint(); });
  window.paintWatchFold = paint;
  if (typeof renderWatch === "function") { const w0 = renderWatch; renderWatch = function () { const v = w0.apply(this, arguments); try { paint(); } catch (e) {} return v; }; }
  if (typeof MutationObserver !== "undefined") new MutationObserver(() => { try { paint(); } catch (e) {} }).observe(ul, { childList: true });
  setInterval(() => { try { if (!document.hidden && typeof currentTab !== "undefined" && currentTab === "watch") paint(); } catch (e) {} }, 2000);
  document.addEventListener("books-ready", () => { try { paint(); } catch (e) {} });
  try { paint(); } catch (e) {}
})();
