// watchmove.js — 관심종목 탭 줄마다 "평소의 N배" 한 줄 (2026-12-22 개발 작업, 03:14 회차 "새로 할 만한 것").
// 그 종목의 이번 등락률이 자기 평소 하루(최근 1년 하루 등락률 크기의 가운데 값)의 몇 배인지, 이만큼 이상 움직인 날이 며칠이었는지 보인다.
// 계산은 movesize.js(mvReturns·mvSubject·mvSize)를 그대로 쓴다 — 차트 탭 "오늘 움직임, 평소와 견주면"의 "1년"과 같은 값. 이번 움직임 = watchnow.js 가 받아 둔 지금 가격(6시간 안), 없으면 저장된 마지막 거래일.
// 커넥터를 새로 부르지 않는다. 지난 기록을 세기만 한다 — 방향·확률·예측·점수·매수·매도 판단이 아니다(고정 규칙 1-6, 8절). 글자는 모두 textContent.
// movesize.js·watch.js·watchnow.js·wrange.js 다음, status.js 앞에서 불러온다. 계산만 하는 wmvOf 는 node 로 테스트할 수 있다.
const WMV_N = 252;   // 견줄 기간 = 최근 1년(252거래일, 모자라면 저장된 전체)
// rets = mvReturns 결과, g = watchNowGet 값 또는 null, now = 지금 ms, day = g.at 의 미국 날짜, session = 장 구분
// 돌려주는 값: null(움직임을 모름) 또는 { r, times(모르면 null), med, ge, days, short, now, whole, open, at, d, live }
function wmvOf(rets, g, now, day, session, fn) {
  const F = fn || { mvSubject, mvSize }, S = F.mvSubject(rets || [], g, now, day, session); if (!S) return null;
  const Z = F.mvSize(S.past, S.r, WMV_N);
  return { r: S.r, times: Z.short || Z.times == null ? null : Z.times, med: Z.short ? null : Z.med, ge: Z.short ? null : Z.ge, days: Z.days, short: !!Z.short,
    now: S.now, whole: S.whole, open: S.open, at: S.at || 0, d: S.d || "", live: !!S.live };
}
if (typeof module !== "undefined") module.exports = { WMV_N, wmvOf };

if (typeof document !== "undefined") (function () {
  const ul = document.getElementById("watchList"); if (!ul || typeof books === "undefined" || typeof mvSize !== "function") return;
  const st = document.createElement("style");
  st.textContent = ".wmv{display:flex;flex-wrap:wrap;align-items:baseline;gap:2px 8px;padding:8px 14px 9px;border-top:1px dashed var(--line);font-size:12.5px;color:var(--soft)}.wmv[hidden]{display:none}"
    + ".wmv .wmvk{font-size:11px;font-weight:600;color:var(--bg);background:var(--soft);border-radius:999px;padding:1px 8px;align-self:center}.wmv b{font-weight:600;color:var(--ink)}"
    + ".wmv .up{color:var(--up)}.wmv .down{color:var(--down)}.wmv .wmvf{flex-basis:100%;font-size:11.5px;color:var(--muted)}.wmv .wmvw{color:var(--ma5)}";
  document.head.appendChild(st);
  const el = (tag, cls, text) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; return x; };
  const pct = v => (v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(2) + "%", kept = new WeakMap();
  const hm = ms => { const k = new Date(ms + 9 * 3600000), p = n => String(n).padStart(2, "0"); return p(k.getUTCHours()) + ":" + p(k.getUTCMinutes()); };
  const etDay = ms => { try { return new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(ms)); } catch (e) { return ""; } };
  const retsOf = rows => { let r = kept.get(rows); if (!r) { r = mvReturns(rows); kept.set(rows, r); } return r; };   // 같은 일봉이면 다시 세지 않는다
  function get(sym) {
    const b = books[sym]; if (!b || !b.rows) return null;
    let g = null; try { g = typeof window.watchNowGet === "function" ? window.watchNowGet(sym) : null; } catch (e) { g = null; }
    return wmvOf(retsOf(b.rows), g, Date.now(), g ? etDay(g.at) : "", g && typeof rtSession === "function" ? rtSession(g.at) : "");
  }
  function paintWatchMove() {
    ul.querySelectorAll(".wlive[data-wq]").forEach(cell => {
      const sym = cell.dataset.wq, li = cell.parentNode; let row = li.querySelector('.wmv[data-wm="' + sym + '"]');
      const M = get(sym); if (!M) { if (row) row.hidden = true; return; }
      const key = JSON.stringify(M); if (row && row.dataset.k === key && !row.hidden) return;
      if (!row) { row = el("div", "wmv"); row.dataset.wm = sym; const rg = li.querySelector(".wrg"), head = rg || li.firstElementChild; li.insertBefore(row, head ? head.nextSibling : li.firstChild); }
      row.dataset.k = key; row.hidden = false; row.textContent = "";
      const what = M.now ? (M.whole ? "오늘" : "시간외") : M.d.slice(5).replace("-", "/");
      row.appendChild(el("span", "wmvk", "평소와 견주면"));
      const s = el("span", "", what + " "); s.appendChild(el("b", "num " + (M.r < 0 ? "down" : M.r > 0 ? "up" : ""), pct(M.r)));
      if (M.times != null) { s.appendChild(document.createTextNode(" = 평소 하루의 ")); s.appendChild(el("b", "", M.times.toFixed(1) + "배")); }
      row.appendChild(s);
      if (M.short) row.appendChild(el("span", "wmvw", "표본 부족: 견줄 지난 거래일이 " + M.days + "일뿐"));
      else row.appendChild(el("span", "wmvf", "평소 하루 ±" + M.med.toFixed(2) + "% · 이만큼 이상 움직인 날 " + M.ge + "/" + M.days + "일" + (M.now ? " · " + hm(M.at) + " " + (M.live ? "실시간 참고 호가" : "15분 늦은 체결가") : " · 저장된 종가")));
      if (M.now && !M.whole) row.appendChild(el("span", "wmvf wmvw", "정규장 종가 뒤의 시간외 몫만이라 하루 전체인 평소와 바로 견주기 어렵습니다"));
      else if (M.open) row.appendChild(el("span", "wmvf", "장중 값이라 마감 때 달라질 수 있습니다"));
    });
  }
  window.paintWatchMove = paintWatchMove;
  window.watchMoveGet = get;   // 읽기 전용 — watch.js 의 "평소보다 크게 움직인 순" 정렬이 쓴다
  if (typeof renderWatch === "function") { const w0 = renderWatch; renderWatch = function () { const v = w0.apply(this, arguments); try { paintWatchMove(); } catch (e) {} return v; }; }
  // 목록이 다른 경로로 새로 만들어져도 바로 붙도록(줄 안에 넣는 칸은 감시 대상 아님 → 되풀이 없음)
  if (typeof MutationObserver !== "undefined") new MutationObserver(() => { try { paintWatchMove(); } catch (e) {} }).observe(ul, { childList: true });
  setInterval(() => { try { if (!document.hidden && typeof currentTab !== "undefined" && currentTab === "watch") { paintWatchMove(); if (typeof watchMvSortTick === "function") watchMvSortTick(); } } catch (e) {} }, 3000);
  document.addEventListener("books-ready", () => { try { if (typeof W !== "undefined" && watchSortIsMv(W.sort)) renderWatch(); else paintWatchMove(); } catch (e) {} });
  try { if (typeof W !== "undefined" && watchSortIsMv(W.sort)) renderWatch(); else paintWatchMove(); } catch (e) {}
})();
