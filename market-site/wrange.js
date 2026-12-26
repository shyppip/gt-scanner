// wrange.js — 관심종목 탭 줄마다 "1년 범위 안 위치" 막대 (2026-12-20 03:36 개발 작업).
// 저장된 일봉의 최근 1년(252거래일, 모자라면 저장된 전체) 장중 최저가~최고가를 가로 막대로 그리고,
// 기준가(watchnow.js 가 받은 지금 가격 → 없으면 저장된 마지막 확정 종가)가 그 사이 어디쯤인지(0% = 최저, 100% = 최고)와
// 최고가 대비·최저가 대비 %를 한 줄로 보인다. 기준가가 범위 밖(지금 가격이 1년 최고가 위·최저가 아래)이면 막대 끝에 붙이고 "범위 위/아래"라고 적는다.
// 커넥터를 새로 부르지 않는다. 숫자는 저장 일봉·이미 받은 가격으로 나눗셈만 한다. 예측·신호·추천·점수가 아니다(고정 규칙 1-6, 8절). 글자는 모두 textContent.
// 분할 조정·배당 미반영 일봉 기준(고정 규칙 3-1). 계산만 하는 wrRange·wrPos 는 node 로 require 해서 테스트할 수 있다.
// watch.js·watchnow.js·pricelines.js 다음, status.js 앞에서 불러온다(index.html 의 <script src="wrange.js"> 한 줄).
const WR_N = 252;   // 1년 = 252거래일 (glance.js GL_N.y1 과 같은 기준)

// rows = 오래된 날이 앞인 일봉 [{d,o,h,l,c,v,live?}]. 버튼으로 붙인 확정 전 봉(live)은 뺀다.
// 돌려주는 값: 최저가·그날, 최고가·그날(같은 값이면 더 최근 날), 쓴 거래일 수, 1년을 다 채웠는지, 마지막 확정 종가·그날
function wrRange(rows, n) {
  const N = n || WR_N, rs = Array.isArray(rows) ? rows.filter(r => r && !r.live && r.h > 0 && r.l > 0 && r.c > 0) : [];
  if (rs.length < 2) return null;
  const from = Math.max(0, rs.length - N);
  let hi = rs[from], lo = rs[from];
  for (let i = from; i < rs.length; i++) { if (rs[i].h >= hi.h) hi = rs[i]; if (rs[i].l <= lo.l) lo = rs[i]; }
  const last = rs[rs.length - 1];
  return { lo: lo.l, loDay: lo.d, hi: hi.h, hiDay: hi.d, span: rs.length - from, full: rs.length - from >= N, last: last.c, lastDay: last.d };
}
// 기준가 ref 의 범위 안 위치. pos = (ref − 최저) ÷ (최고 − 최저) × 100 (범위 밖이면 0~100 밖 값 그대로, 막대는 bar 로 0~100 에 자름)
function wrPos(R, ref) {
  if (!R || !(ref > 0) || !(R.hi > 0) || !(R.lo > 0)) return null;
  const w = R.hi - R.lo, pos = w > 0 ? (ref - R.lo) / w * 100 : null;
  return { pos, bar: pos == null ? 50 : Math.max(0, Math.min(100, pos)), fromHi: (ref / R.hi - 1) * 100, fromLo: (ref / R.lo - 1) * 100,
    side: ref > R.hi ? "above" : ref < R.lo ? "below" : "in" };
}
if (typeof module !== "undefined") module.exports = { WR_N, wrRange, wrPos };

if (typeof document !== "undefined") (function () {
  const ul = document.getElementById("watchList"); if (!ul || typeof books === "undefined") return;
  const st = document.createElement("style");
  st.textContent = ".wrg{display:flex;flex-direction:column;gap:5px;padding:8px 14px 10px;border-top:1px dashed var(--line);font-size:12.5px;color:var(--soft)}"
    + ".wrg[hidden]{display:none}.wrg .wrgt{display:flex;flex-wrap:wrap;align-items:baseline;gap:2px 8px}"
    + ".wrg .wrgk{font-size:11px;font-weight:600;color:var(--bg);background:var(--soft);border-radius:999px;padding:1px 8px;align-self:center}"
    + ".wrg b{font-weight:600;color:var(--ink)}.wrg .up{color:var(--up)}.wrg .down{color:var(--down)}.wrg .wrgw{color:var(--ma5)}"
    + ".wrg .wrgbar{position:relative;height:6px;border-radius:3px;background:var(--bg);margin:6px 6px 2px}"
    + ".wrg .wrgbar i{position:absolute;left:0;top:0;bottom:0;border-radius:3px;background:var(--line)}"
    + ".wrg .wrgbar em{position:absolute;top:50%;width:12px;height:12px;margin:-6px 0 0 -6px;border-radius:50%;background:var(--ink);border:2px solid var(--bg)}"
    + ".wrg .wrgends{display:flex;justify-content:space-between;gap:8px;font-size:11.5px;color:var(--muted)}"
    + ".wrg .wrgends span:last-child{text-align:right}.wrg .wrgf{font-size:11.5px;color:var(--muted)}";
  document.head.appendChild(st);
  const el = (tag, cls, text) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; return x; };
  const money = v => "$" + v.toLocaleString("en-US", { minimumFractionDigits: v < 1 ? 4 : 2, maximumFractionDigits: v < 1 ? 4 : 2 });
  const pct = v => (v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(1) + "%";
  const md = d => (+d.slice(5, 7)) + "/" + (+d.slice(8, 10));
  const ymd = d => d.slice(2, 4) + "." + (+d.slice(5, 7)) + "." + (+d.slice(8, 10));
  const kst = ms => { const k = new Date(ms + 9 * 3600000), p2 = n => String(n).padStart(2, "0"); return p2(k.getUTCHours()) + ":" + p2(k.getUTCMinutes()); };
  function refOf(sym, R) {
    let g = null; try { g = typeof window.watchNowGet === "function" ? window.watchNowGet(sym) : null; } catch (e) { g = null; }
    if (g && g.price > 0 && g.at && typeof wnOld === "function" && wnOld(g.at, Date.now())) return { ref: g.price, old: true, text: "마지막 체결가 " + wnDay(g.at) + " 한국시간(그 뒤 거래 없음)" };   // 주말 · 휴장: 지금 가격이라고 적지 않는다(watchnow.js, 2026-12-26)
    if (g && g.price > 0 && g.at) return { ref: g.price, live: true, text: "지금 가격 " + kst(g.at) + " 한국시간(" + (g.live ? "실시간 참고 호가" : "15분 늦은 체결가") + ")" };
    return { ref: R.last, text: md(R.lastDay) + " 종가" };
  }
  function paintWatchRange() {
    ul.querySelectorAll(".wlive[data-wq]").forEach(cell => {
      const sym = cell.dataset.wq, li = cell.parentNode, b = books[sym];
      let row = li.querySelector('.wrg[data-wr="' + sym + '"]');
      const R = b && b.rows ? wrRange(b.rows) : null;
      if (!R) { if (row) row.hidden = true; return; }
      const F = refOf(sym, R), P = wrPos(R, F.ref);
      const key = JSON.stringify([R, F]); if (row && row.dataset.k === key && !row.hidden) return;
      if (!row) { row = el("div", "wrg"); row.dataset.wr = sym; const head = li.firstElementChild; li.insertBefore(row, head ? head.nextSibling : li.firstChild); }
      row.dataset.k = key; row.hidden = false; row.textContent = "";
      const t = el("div", "wrgt"); t.appendChild(el("span", "wrgk", R.full ? "1년 범위" : "저장 " + R.span + "거래일 범위"));
      if (!P) { t.appendChild(el("span", "", "기준가가 없어 위치를 계산하지 못했습니다.")); row.appendChild(t); return; }
      const s1 = el("span");
      if (P.side === "above") { s1.appendChild(el("b", "wrgw", "범위 위")); s1.appendChild(document.createTextNode(" — 기준가가 이 기간 최고가보다 " + pct(P.fromHi) + " 높음")); }
      else if (P.side === "below") { s1.appendChild(el("b", "wrgw", "범위 아래")); s1.appendChild(document.createTextNode(" — 기준가가 이 기간 최저가보다 " + pct(P.fromLo) + " 낮음")); }
      else if (P.pos == null) s1.appendChild(document.createTextNode("최고가와 최저가가 같아 위치를 나눌 수 없습니다"));
      else { s1.appendChild(document.createTextNode("위치 ")); s1.appendChild(el("b", "", Math.round(P.pos) + "%")); s1.appendChild(document.createTextNode(" (0% 최저 · 100% 최고)")); }
      t.appendChild(s1);
      const s2 = el("span"); s2.appendChild(document.createTextNode("최고가 대비 ")); s2.appendChild(el("b", P.fromHi < 0 ? "down" : P.fromHi > 0 ? "up" : "", pct(P.fromHi)));
      s2.appendChild(document.createTextNode(" · 최저가 대비 ")); s2.appendChild(el("b", P.fromLo < 0 ? "down" : P.fromLo > 0 ? "up" : "", pct(P.fromLo))); t.appendChild(s2);
      row.appendChild(t);
      const bar = el("div", "wrgbar"); bar.setAttribute("role", "img");
      bar.setAttribute("aria-label", sym + " 기준가 " + money(F.ref) + " · 범위 " + money(R.lo) + "~" + money(R.hi) + (P.pos == null ? "" : " · 위치 " + Math.round(P.pos) + "%"));
      const fill = el("i"); fill.style.width = P.bar + "%"; bar.appendChild(fill);
      const dot = el("em"); dot.style.left = P.bar + "%"; bar.appendChild(dot); row.appendChild(bar);
      const ends = el("div", "wrgends num"); ends.appendChild(el("span", "", "최저 " + money(R.lo) + " (" + ymd(R.loDay) + ")")); ends.appendChild(el("span", "", "최고 " + money(R.hi) + " (" + ymd(R.hiDay) + ")")); row.appendChild(ends);
      row.appendChild(el("span", "wrgf", "기준: " + F.text + " " + money(F.ref) + " · 저장 일봉 장중 고가·저가(분할 조정, 배당 미반영)" + (R.full ? "" : " · 1년이 안 되는 저장 기간") + " · 예측 아님"));
    });
  }
  window.paintWatchRange = paintWatchRange;
  window.watchRangeGet = sym => { const b = books[sym], R = b && b.rows ? wrRange(b.rows) : null; if (!R) return null; const F = refOf(sym, R), P = wrPos(R, F.ref); return P ? Object.assign({ ref: F.ref, refLive: !!F.live, refOld: !!F.old }, R, P) : null; };   // 읽기 전용(refLive = 지금 가격 기준인지 — watch.js 의 범위 위치 정렬 안내가 씀)
  if (typeof renderWatch === "function") { const w0 = renderWatch; renderWatch = function () { const v = w0.apply(this, arguments); try { paintWatchRange(); } catch (e) {} return v; }; }
  // 줄이 다른 경로로 새로 만들어져도 바로 붙도록: 목록(ul)의 바로 아래 자식이 바뀔 때만(줄 안에 넣는 칸은 감시 대상 아님 → 되풀이 없음)
  if (typeof MutationObserver !== "undefined") new MutationObserver(() => { try { paintWatchRange(); } catch (e) {} }).observe(ul, { childList: true });
  setInterval(() => { try { if (!document.hidden && typeof currentTab !== "undefined" && currentTab === "watch") { paintWatchRange(); if (typeof watchRngSortTick === "function") watchRngSortTick(); } } catch (e) {} }, 3000);   // 04:12 회차: "1년 범위 위치" 정렬도 3초마다 다시 줄 세움(watch.js)
  document.addEventListener("books-ready", () => { try { paintWatchRange(); } catch (e) {} });
  try { paintWatchRange(); } catch (e) {}
})();
